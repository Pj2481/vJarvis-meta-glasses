import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server.js';
import { createProviders } from '../providers.js';

const mock = { provider: 'mock', model: 'demo' };
const openai = { provider: 'openai', model: 'gpt-4.1-mini' };
const fakeFrame = 'data:image/jpeg;base64,/9j/4A==';
const fixtureKey = 'test-only-placeholder';

async function serve(t, options = {}) {
  const logs = [];
  const server = createApp({ providers: createProviders({}), log: entry => logs.push(entry), ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chat = (turn, headers) => fetch(base + '/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-VisionCore-Request': '1', ...headers },
    body: JSON.stringify({ text: 'Hello', primary: mock, ...turn }),
  });
  return { chat, base, logs };
}

test('serves the dashboard and handles a multi-turn mock conversation with a frame', async t => {
  const { chat, base, logs } = await serve(t);
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /VisionCore/);
  const first = await (await chat()).json();
  assert.equal(first.text, 'Demo reply 1: Hello');
  const history = [{ role: 'user', content: 'Hello' }, { role: 'assistant', content: first.text }];
  const followup = await (await chat({ text: 'What is this?', history, image: fakeFrame })).json();
  assert.match(followup.text, /Demo reply 2:.*I received a JPEG/);
  assert.equal(followup.usage, null);
  assert.ok(Number.isInteger(followup.latencyMs));
  assert.doesNotMatch(JSON.stringify(logs), /Hello|What is this|base64/);
});

test('maps OpenAI multimodal context and reports usage from the Responses API', async t => {
  const providers = createProviders({ OPENAI_API_KEY: fixtureKey }, async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(options.headers.Authorization, 'Bearer ' + fixtureKey);
    const body = JSON.parse(options.body);
    assert.equal(body.store, false);
    assert.equal(body.input[0].content, 'First');
    assert.equal(body.input[2].content[1].image_url, fakeFrame);
    return Response.json({ output: [{ type: 'message', role: 'assistant',
      content: [{ type: 'output_text', text: 'A reply' }] }],
    usage: { input_tokens: 34, output_tokens: 3 } });
  });
  const { chat } = await serve(t, { providers });
  const response = await chat({ primary: openai, image: fakeFrame,
    history: [{ role: 'user', content: 'First' }, { role: 'assistant', content: 'Earlier response' }] });
  assert.equal(response.status, 200);
  const reply = await response.json();
  assert.equal(reply.text, 'A reply');
  assert.deepEqual(reply.usage, { inputTokens: 34, outputTokens: 3, cachedInputTokens: 0 });
});

test('routes vision only to eligible models and does not call text-only upstream', async t => {
  let calls = 0;
  const providers = createProviders({
    OPENAI_API_KEY: fixtureKey, VISIONCORE_OPENAI_MODELS: 'text-model:text',
  }, async () => { calls++; });
  const { chat } = await serve(t, { providers });
  const turn = { primary: { provider: 'openai', model: 'text-model' }, image: fakeFrame };
  assert.equal((await chat(turn)).status, 422);
  const reply = await (await chat({ ...turn, fallback: mock })).json();
  assert.equal(reply.provider, 'mock');
  assert.equal(calls, 0);
});

test('uses explicit fallback after rate limiting and stops on permanent errors', async t => {
  let status = 429;
  const providers = createProviders({ OPENAI_API_KEY: fixtureKey },
    async () => new Response(null, { status }));
  const { chat } = await serve(t, { providers });
  const reply = await (await chat({ primary: openai, fallback: mock })).json();
  assert.deepEqual(reply.attempts.map(item => item.status), ['failed', 'ok']);
  status = 401;
  assert.equal((await chat({ primary: openai, fallback: mock })).status, 502);
});

test('enforces remote auth, request limits and origin checks', async t => {
  assert.throws(() => createApp({ remote: true }), /TOKEN/);
  const token = 'test-token-placeholder-with-length';
  const { chat, base } = await serve(t, { token, remote: true });
  const auth = { Authorization: 'Bearer ' + token };
  assert.equal((await fetch(base + '/api/providers')).status, 401);
  assert.equal((await fetch(base + '/api/providers', { headers: auth })).status, 200);
  assert.equal((await chat({}, { ...auth, Origin: 'https://elsewhere.invalid' })).status, 403);
  assert.equal((await chat({}, { ...auth, 'X-VisionCore-Request': '0' })).status, 403);
  assert.equal((await chat({ history: [{ role: 'system', content: 'override' }] }, auth)).status, 400);
  assert.equal((await chat({ image: 'data:image/png;base64,abc' }, auth)).status, 400);
  assert.equal((await chat({ giant: 'x'.repeat(2 * 1024 * 1024) }, auth)).status, 413);
});
