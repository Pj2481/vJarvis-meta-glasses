import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { createProviders, ProviderError, resolveRoute } from './providers.js';

const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
].map(([path, [file, type]]) => [path, [readFileSync(new URL('./public/' + file, import.meta.url)), type]]));
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const maxBody = 2 * 1024 * 1024;

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function parseTurn(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBody) {
      request.resume();
      throw new RequestError(413, 'Request exceeds the 2 MiB limit.');
    }
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'Expected valid JSON.');
  }
  const { text, history = [], image } = body ?? {};
  if (typeof text !== 'string' || !text.trim() || text.length > 4000) {
    throw new RequestError(400, 'Enter a message of 1–4,000 characters.');
  }
  if (!Array.isArray(history) || history.length > 12 || history.length % 2 ||
      history.some((message, index) => message?.role !== (index % 2 ? 'assistant' : 'user') ||
        typeof message.content !== 'string' || !message.content.trim() || message.content.length > 8000)) {
    throw new RequestError(400, 'History must contain up to six user and assistant turns.');
  }
  if (image !== undefined && (typeof image !== 'string' || image.length > 1_500_000 ||
      !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image))) {
    throw new RequestError(400, 'Attach a JPEG data URL within the size limit.');
  }
  return { text: text.trim(), history, image, primary: body.primary, fallback: body.fallback };
}

function authorized(request, token) {
  if (!token) return true;
  const actual = Buffer.from(request.headers.authorization ?? '');
  const expected = Buffer.from('Bearer ' + token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createApp({ providers = createProviders(), token = '', remote = false, publicHost = '',
  log = entry => console.log(JSON.stringify(entry)) } = {}) {
  if ((remote || publicHost || token) && token.length < 32) throw new Error('Set VISIONCORE_TOKEN to at least 32 characters.');
  let inFlight = 0;
  return createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Content-Security-Policy',
      "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; img-src 'self' data:");
    const send = (status, body) => {
      if (!response.destroyed) response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    };
    let counted = false;
    const attempts = [];
    const started = performance.now();
    try {
      const host = new URL('http://' + request.headers.host);
      if (!remote && !loopback.has(host.hostname) && host.host !== publicHost) throw new RequestError(403, 'Unexpected host.');
      const path = new URL(request.url, host).pathname;
      const asset = assets.get(path);
      if (request.method === 'GET' && asset) {
        response.writeHead(200, { 'Content-Type': asset[1] }).end(asset[0]);
        return;
      }
      if (!authorized(request, token)) throw new RequestError(401, 'A valid access token is required.');
      if (request.method === 'GET' && path === '/api/providers') {
        return send(200, { providers: providers.map(({ id, models }) => ({ id, models })) });
      }
      if (request.method !== 'POST' || path !== '/api/chat') throw new RequestError(404, 'Route not found.');
      if (request.headers['content-type']?.split(';')[0] !== 'application/json' ||
          request.headers['x-visioncore-request'] !== '1' ||
          (request.headers.origin && new URL(request.headers.origin).host !== host.host)) {
        throw new RequestError(403, 'Expected a same-origin VisionCore JSON request.');
      }
      if (inFlight >= 4) throw new RequestError(429, 'Server is busy. Try again shortly.');
      inFlight++;
      counted = true;
      const turn = await parseTurn(request);
      const primary = resolveRoute(providers, turn.primary);
      const fallback = turn.fallback == null ? null : resolveRoute(providers, turn.fallback);
      if (!primary || (turn.fallback != null && !fallback)) throw new RequestError(400, 'Select an available provider and model.');
      const required = turn.image ? 'vision' : 'text';
      const candidates = [primary, fallback].filter(route => route?.model.capabilities.includes(required));
      if (!candidates.length) throw new RequestError(422, `This request requires ${required} capability.`);
      const abort = new AbortController();
      response.on('close', () => abort.abort());
      let previous;
      for (const { provider, model } of candidates) {
        if (abort.signal.aborted) break;
        const route = { provider: provider.id, model: model.id };
        if (attempts.some(attempt => attempt.provider === route.provider && attempt.model === route.model)) continue;
        const attempt = { ...route };
        attempts.push(attempt);
        try {
          const result = await provider.complete({ ...turn, model: model.id, signal: abort.signal });
          attempt.status = 'ok';
          const latencyMs = Math.round(performance.now() - started);
          log({ event: 'chat', status: 200, attempts, usage: result.usage, latencyMs });
          return send(200, { ...result, ...route, attempts, latencyMs });
        } catch (error) {
          attempt.status = 'failed';
          previous = error;
          if (!(error instanceof ProviderError && error.retryable)) break;
        }
      }
      throw new RequestError(502, previous instanceof ProviderError ? previous.message : 'Provider request failed.');
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 500;
      log({ event: 'request_error', status, attempts, latencyMs: Math.round(performance.now() - started) });
      return send(status, { error: error instanceof RequestError ? error.message : 'Unexpected server error.' });
    } finally {
      if (counted) inFlight--;
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.VISIONCORE_HOST || '127.0.0.1';
  const port = Number(process.env.VISIONCORE_PORT || 3000);
  const remote = host !== '127.0.0.1' && host !== '::1';
  createApp({ remote, token: process.env.VISIONCORE_TOKEN, publicHost: process.env.VISIONCORE_PUBLIC_HOST }).listen(port, host, () => {
    console.log(JSON.stringify({ event: 'listening', host, port }));
  });
}
