const byId = (id) => document.getElementById(id);
const message = byId('message');
const upload = byId('upload');
const status = byId('status');
const drawing = byId('drawing');
const worker = new Worker(new URL('./python-worker.mjs', import.meta.url), { type: 'module' });
const requests = new Map();
const tileSize = 16;

let requestId = 0;
let workerError;
let glyphs;
let mode = 'write';
let written = null;
let opened = null;
let step = 0;
let writeVersion = 0;
let readVersion = 0;
let timer;
let writing = false;
let writingPng = false;
let writeStatus = '';
let readStatus = '';
let writeError = false;
let readError = false;

worker.addEventListener('message', ({ data: { id, result, error } }) => {
  const request = requests.get(id);
  requests.delete(id);
  if (error) request.reject(new Error(error));
  else request.resolve(result);
});

worker.addEventListener('error', () => {
  workerError = new Error('Python could not start. Reload the page to try again.');
  for (const { reject } of requests.values()) reject(workerError);
  requests.clear();
});

function runPython(action, value) {
  if (workerError) return Promise.reject(workerError);
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    requests.set(id, { resolve, reject });
    worker.postMessage({ id, action, value }, value instanceof ArrayBuffer ? [value] : []);
  });
}

function sheetSvg(sheet, highlighted = -1, exporting = false) {
  const width = sheet.width * tileSize;
  const height = sheet.height * tileSize;
  const tiles = sheet.reading.map(([row, column, char], index) => {
    const x = column * tileSize;
    const y = row * tileSize;
    const active = index === highlighted;
    const fill = active ? '#0e1b23' : 'currentColor';
    const highlight = active
      ? '<rect width="16" height="16" fill="#8bccf4" data-current-tile="true"/>'
      : '';
    return `<g transform="translate(${x} ${y})">${highlight}
      <path fill="${fill}" d="${glyphs[char]}${index === 0 ? glyphs.border : ''}"/>
    </g>`;
  }).join('');
  const background = exporting ? '<rect width="100%" height="100%" fill="white"/>' : '';
  const scale = exporting ? 1 : 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="T Code sheet"
    width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}"
    shape-rendering="crispEdges" color="${exporting ? 'black' : 'inherit'}">
    ${background}${tiles}
  </svg>`;
}

function render() {
  const reading = mode === 'read';
  const sheet = reading ? opened : written;
  byId('writer').hidden = reading;
  byId('reader').hidden = !reading;
  byId('write-mode').setAttribute('aria-pressed', String(!reading));
  byId('read-mode').setAttribute('aria-pressed', String(reading));
  status.textContent = reading ? readStatus : writeStatus;
  status.dataset.error = String(reading ? readError : writeError);

  byId('normalized').textContent = written?.text ?? '';
  byId('read-current').disabled = writing || !written;
  byId('save-png').disabled = writing || writingPng || !written;
  byId('save-svg').disabled = writing || !written;
  byId('reading').hidden = !opened;
  byId('decoded').textContent = opened?.text ?? '';
  if (opened) {
    const char = opened.reading[step][2];
    byId('step').textContent = `Step ${step + 1} of ${opened.reading.length} · ${char === ' ' ? 'Space' : char}`;
    byId('previous').disabled = step === 0;
    byId('next').disabled = step === opened.reading.length - 1;
  }

  if (sheet && glyphs) {
    drawing.innerHTML = sheetSvg(sheet, reading ? step : -1);
  } else {
    const placeholder = document.createElement('p');
    placeholder.textContent = reading ? 'Open a PNG to see its reading order.'
      : writing && !glyphs ? 'Loading Python…' : 'Enter a message to draw its T Code.';
    drawing.replaceChildren(placeholder);
  }
}

async function encode(version) {
  try {
    const result = JSON.parse(await runPython('encode', message.value));
    if (version !== writeVersion) return;
    written = result;
    writeStatus = !result && message.value ? 'No T Code symbols in the message.' : '';
  } catch (error) {
    if (version !== writeVersion) return;
    written = null;
    writeStatus = error.message;
    writeError = true;
  }
  writing = false;
  render();
}

function scheduleEncode(delay) {
  clearTimeout(timer);
  writing = true;
  writeStatus = '';
  writeError = false;
  const version = ++writeVersion;
  render();
  timer = setTimeout(() => encode(version), delay);
}

async function openPng(loadBytes) {
  const version = ++readVersion;
  opened = null;
  readStatus = 'Reading PNG…';
  readError = false;
  render();
  try {
    const bytes = await loadBytes();
    if (version !== readVersion) return;
    const result = JSON.parse(await runPython('read', bytes));
    if (version !== readVersion) return;
    opened = result;
    step = 0;
    readStatus = '';
  } catch (error) {
    if (version !== readVersion) return;
    readStatus = error.message;
    readError = true;
  }
  render();
}

function save(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

byId('write-mode').addEventListener('click', () => { mode = 'write'; render(); });
byId('read-mode').addEventListener('click', () => { mode = 'read'; render(); });
message.addEventListener('input', () => scheduleEncode(120));
byId('read-current').addEventListener('click', () => {
  readVersion++;
  opened = written;
  step = 0;
  readStatus = '';
  readError = false;
  mode = 'read';
  render();
  byId('read-mode').focus();
});
byId('previous').addEventListener('click', () => { step--; render(); });
byId('next').addEventListener('click', () => { step++; render(); });
upload.addEventListener('change', () => {
  const file = upload.files[0];
  if (file) openPng(() => file.arrayBuffer());
  upload.value = '';
});
byId('example').addEventListener('click', () => openPng(async () => {
  const response = await fetch(new URL('./assets/example.png', import.meta.url));
  if (!response.ok) throw new Error('The example could not be loaded.');
  return response.arrayBuffer();
}));
byId('save-svg').addEventListener('click', () => {
  save(new Blob([sheetSvg(written, -1, true)], { type: 'image/svg+xml' }), 't-code.svg');
});
byId('save-png').addEventListener('click', async () => {
  writingPng = true;
  render();
  try {
    const encoded = await runPython('png', written.text);
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    save(new Blob([bytes], { type: 'image/png' }), 't-code.png');
  } catch (error) {
    writeStatus = error.message;
    writeError = true;
  } finally {
    writingPng = false;
    render();
  }
});

writing = true;
try {
  glyphs = JSON.parse(await runPython('glyphs'));
  scheduleEncode(0);
} catch (error) {
  writing = false;
  writeStatus = error.message;
  writeError = true;
  render();
}
