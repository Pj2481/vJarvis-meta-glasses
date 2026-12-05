const byId = id => document.getElementById(id);
const status = byId('status');
const feedback = byId('feedback');
const primary = byId('primary');
const fallback = byId('fallback');
const send = byId('send');
const message = byId('message');
const transcript = byId('transcript');
const video = byId('video');
const camera = byId('camera');
const capture = byId('capture');
const mic = byId('mic');
const speak = byId('speak');
const stop = byId('stop');
let token = '';
let stream;
let attachment;
let active;
let listening;
let speaking = false;
let ready = false;
let history = [];

async function api(path, options = {}) {
  const response = await fetch('/api/' + path, {
    ...options,
    headers: { ...options.headers, ...(token && { Authorization: 'Bearer ' + token }) },
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}

function updateControls() {
  send.disabled = !ready || Boolean(active || listening);
  mic.disabled = !Recognition || Boolean(active);
  stop.disabled = !(active || listening || speaking);
}

async function connect() {
  status.textContent = 'Connecting';
  ready = false;
  primary.disabled = fallback.disabled = true;
  updateControls();
  try {
    const { providers } = await api('providers');
    primary.replaceChildren();
    fallback.replaceChildren(new Option('Off', ''));
    for (const { id: provider, models } of providers) {
      for (const { id: model, capabilities } of models) {
        const option = new Option(`${provider} / ${model} · ${capabilities.join(', ')}`,
          JSON.stringify({ provider, model }));
        primary.add(option);
        fallback.add(option.cloneNode(true));
      }
    }
    ready = true;
    primary.disabled = fallback.disabled = false;
    byId('unlock').hidden = true;
    byId('retry').hidden = true;
    feedback.textContent = '';
    status.textContent = 'Connected';
  } catch (error) {
    status.textContent = error.status === 401 ? 'Locked' : 'Disconnected';
    byId('unlock').hidden = error.status !== 401;
    byId('retry').hidden = error.status === 401;
    feedback.textContent = error.message;
  }
  updateControls();
}

function addTurn(role, text) {
  byId('empty').hidden = true;
  const turn = document.createElement('article');
  turn.className = 'turn ' + role;
  const name = document.createElement('strong');
  name.textContent = role === 'user' ? 'You' : 'VisionCore';
  const body = document.createElement('p');
  body.textContent = text;
  turn.append(name, body);
  transcript.append(turn);
  transcript.scrollTop = transcript.scrollHeight;
}

function stopSpeech() {
  if (speaking) window.speechSynthesis.cancel();
  speaking = false;
  updateControls();
}

function say(text) {
  if (!speak.checked || !window.speechSynthesis) return;
  const utterance = new SpeechSynthesisUtterance(text);
  speaking = true;
  utterance.onend = utterance.onerror = () => {
    speaking = false;
    updateControls();
  };
  window.speechSynthesis.speak(utterance);
}

function removeFrame() {
  attachment = undefined;
  byId('thumbnail').removeAttribute('src');
  byId('attachment').hidden = true;
}

byId('chat').addEventListener('submit', async event => {
  event.preventDefault();
  const text = message.value.trim();
  if (!text || !ready || active || listening) return;
  stopSpeech();
  active = new AbortController();
  updateControls();
  feedback.textContent = 'Waiting for a reply…';
  const image = attachment;
  try {
    const reply = await api('chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-VisionCore-Request': '1' },
      signal: active.signal,
      body: JSON.stringify({
        text, image, history, primary: JSON.parse(primary.value),
        fallback: fallback.value ? JSON.parse(fallback.value) : null,
      }),
    });
    history = [...history, { role: 'user', content: text },
      { role: 'assistant', content: reply.text.slice(0, 8000) }].slice(-12);
    addTurn('user', text + (image ? ' [camera frame attached]' : ''));
    addTurn('assistant', reply.text);
    const usage = reply.usage
      ? ` · ${reply.usage.inputTokens} input / ${reply.usage.outputTokens} output tokens` : '';
    byId('route-info').textContent = `${reply.provider} / ${reply.model} · ${reply.latencyMs} ms${usage}`;
    if (message.value.trim() === text) message.value = '';
    if (attachment === image) removeFrame();
    feedback.textContent = '';
    say(reply.text);
  } catch (error) {
    feedback.textContent = error.name === 'AbortError' ? 'Request stopped.' : error.message;
    if (error.status === 401) await connect();
  } finally {
    active = undefined;
    updateControls();
  }
});

function stopCamera() {
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = undefined;
  video.srcObject = null;
  video.hidden = byId('camera-live').hidden = true;
  byId('camera-placeholder').hidden = false;
  camera.textContent = 'Start camera';
  capture.disabled = true;
}

camera.addEventListener('click', async () => {
  if (stream) return stopCamera();
  camera.disabled = true;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera requires HTTPS or localhost.');
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
    });
    for (const track of stream.getTracks()) track.addEventListener('ended', stopCamera);
    video.srcObject = stream;
    video.hidden = byId('camera-live').hidden = false;
    byId('camera-placeholder').hidden = true;
    await video.play();
    camera.textContent = 'Stop camera';
    capture.disabled = !stream;
    feedback.textContent = '';
  } catch (error) {
    stopCamera();
    feedback.textContent = error.message;
  } finally {
    camera.disabled = false;
  }
});

capture.addEventListener('click', () => {
  if (!video.videoWidth) return;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(video.videoWidth, 960);
  canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  attachment = canvas.toDataURL('image/jpeg', 0.8);
  byId('thumbnail').src = attachment;
  byId('attachment').hidden = false;
});
byId('remove').addEventListener('click', removeFrame);

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
speak.disabled = !window.speechSynthesis;
if (!Recognition) mic.title = 'Speech recognition is unavailable in this browser.';
mic.addEventListener('click', () => {
  if (listening) return listening.stop();
  stopSpeech();
  const recognition = new Recognition();
  recognition.lang = navigator.language;
  recognition.onresult = event => {
    const dictated = event.results[event.resultIndex][0].transcript;
    message.value = [message.value.trim(), dictated.trim()].filter(Boolean).join(' ').slice(0, 4000);
    feedback.textContent = 'Review your dictation before sending.';
  };
  recognition.onerror = event => {
    if (event.error !== 'aborted') feedback.textContent = 'Dictation failed: ' + event.error;
  };
  recognition.onend = () => {
    listening = undefined;
    mic.textContent = 'Dictate';
    if (feedback.textContent === 'Microphone listening…') feedback.textContent = '';
    updateControls();
  };
  try {
    recognition.start();
    listening = recognition;
    mic.textContent = 'Finish dictation';
    feedback.textContent = 'Microphone listening…';
    updateControls();
  } catch (error) {
    feedback.textContent = error.message;
  }
});

stop.addEventListener('click', () => {
  active?.abort();
  listening?.abort();
  stopSpeech();
});
speak.addEventListener('change', () => { if (!speak.checked) stopSpeech(); });
byId('clear').addEventListener('click', () => {
  stop.click();
  history = [];
  message.value = '';
  removeFrame();
  for (const turn of transcript.querySelectorAll('.turn')) turn.remove();
  byId('empty').hidden = false;
  byId('route-info').textContent = 'Conversation cleared.';
});
byId('unlock').addEventListener('submit', event => {
  event.preventDefault();
  token = byId('token').value;
  byId('token').value = '';
  void connect();
});
byId('retry').addEventListener('click', connect);
window.addEventListener('pagehide', () => {
  stopCamera();
  listening?.abort();
  active?.abort();
  stopSpeech();
});
void connect();
