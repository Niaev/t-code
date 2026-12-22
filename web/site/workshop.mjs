import { flash } from './chrome.mjs';
import { drawing, save, saveSvg, standardSvg } from './drawing.mjs';
import { runPython } from './python.mjs';

const get = id => document.getElementById(id);
const message = get('message');
const writeError = get('write-error');
const readError = get('read-error');
const fileInput = get('sheet-file');
const tabs = [get('tab-write'), get('tab-read')];

function selectTab(selected, focus = false) {
  tabs.forEach((tab, index) => {
    const active = index === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    get(tab.getAttribute('aria-controls')).hidden = !active;
  });
  if (focus) tabs[selected].focus();
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(index));
  tab.addEventListener('keydown', event => {
    const target = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectTab(target, true);
  });
});

function setup(paths) {
  const writeGrid = drawing(get('write-sheet'), paths);
  const readGrid = drawing(get('read-sheet'), paths);
  let writeVersion = 0;
  let readVersion = 0;
  let pendingWrite = false;
  let savingPng = false;
  let timer;
  let written = null;
  let opened = null;
  let step = 0;

  function updateWriteActions() {
    const unavailable = pendingWrite || !written;
    for (const id of ['read-written', 'read-editor', 'save-svg']) get(id).disabled = unavailable;
    get('save-png').disabled = unavailable || savingPng;
  }

  function scheduleEncode(delay) {
    const version = ++writeVersion;
    clearTimeout(timer);
    pendingWrite = true;
    updateWriteActions();
    timer = setTimeout(async () => {
      const text = message.value;
      writeError.textContent = '';
      try {
        const result = JSON.parse(await runPython('encode', text));
        if (version !== writeVersion) return;
        written = result;
        if (!written && text) writeError.textContent = 'No T Code symbols in the message.';
      } catch (error) {
        if (version !== writeVersion) return;
        written = null;
        writeError.textContent = error.message;
      }
      pendingWrite = false;
      get('normalized').textContent = written?.text ?? '';
      const count = written?.cells.length ?? 0;
      get('glyph-count').textContent = count ? `${count} ${count === 1 ? 'glyph' : 'glyphs'}` : '';
      writeGrid.draw(written);
      updateWriteActions();
    }, delay);
  }

  function showStep(nextStep) {
    step = nextStep;
    const count = opened.cells.length;
    get('step-count').textContent = `${step} / ${count} glyphs read`;
    get('step-back').disabled = step === 0;
    get('step-reset').disabled = step === 0;
    get('step-forward').disabled = step === count;
    let summary = 'The box marks the first glyph.';
    if (step) {
      const [x, y, char] = opened.cells[step - 1];
      const [nx, ny] = opened.cells[step] ?? opened.end;
      const dx = nx - x, dy = ny - y;
      const direction = dx > 0 ? '→ East' : dx < 0 ? '← West' : dy > 0 ? '↓ South' : '↑ North';
      const skipped = Math.abs(dx || dy) - 1;
      summary = `${char === ' ' ? 'Space' : char === '.' ? 'Period' : char} · ${direction}.`;
      if (skipped) summary += ` Skip ${skipped} already read ${skipped === 1 ? 'cell' : 'cells'}.`;
      if (step === count) summary += ' The next unread cell is blank. Reading stops here.';
    }
    get('step-details').textContent = summary;
    get('decoded-text').textContent = opened.text.slice(0, step);
    readGrid.draw(opened, step);
    flash(get('step-details'));
  }

  function showSheet(sheet, label) {
    opened = sheet;
    get('read-complete').value = opened?.text ?? '';
    get('read-source').textContent = label;
    get('reading-controls').hidden = !opened;
    get('download-step').disabled = !opened;
    readError.textContent = '';
    if (opened) showStep(0);
    else readGrid.draw();
  }

  async function openPng(load, label) {
    const version = ++readVersion;
    showSheet(null, 'Reading PNG…');
    try {
      const data = await load();
      if (version !== readVersion) return;
      const sheet = JSON.parse(await runPython('read', data));
      if (version === readVersion) showSheet(sheet, label);
    } catch (error) {
      if (version !== readVersion) return;
      get('read-source').textContent = 'Open an original-size T Code PNG.';
      readError.textContent = error.message;
    }
  }

  function fromWriter() {
    readVersion++;
    showSheet(written, 'Sheet from the writer');
  }

  message.addEventListener('input', () => scheduleEncode(120));
  document.querySelectorAll('[data-example]').forEach(button => {
    button.addEventListener('click', () => {
      message.value = button.dataset.example;
      scheduleEncode(0);
    });
  });
  get('read-written').addEventListener('click', () => {
    selectTab(1, true);
    fromWriter();
  });
  get('read-editor').addEventListener('click', fromWriter);
  get('step-back').addEventListener('click', () => showStep(step - 1));
  get('step-forward').addEventListener('click', () => showStep(step + 1));
  get('step-reset').addEventListener('click', () => showStep(0));
  get('download-step').addEventListener('click', () =>
    saveSvg(readGrid.exportSvg(`T Code reading step ${step}`), `t-code-step-${step}.svg`));
  get('open-sheet').disabled = false;
  get('open-sheet').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (file) openPng(() => file.arrayBuffer(), file.name);
  });
  get('read-example').disabled = false;
  get('read-example').addEventListener('click', () => openPng(async () => {
    const response = await fetch('./imgs/examples/fun.png');
    if (!response.ok) throw new Error('The example could not be loaded.');
    return response.arrayBuffer();
  }, 'Example sheet'));
  get('save-svg').addEventListener('click', () => saveSvg(standardSvg(written, paths), 't-code.svg'));
  get('save-png').addEventListener('click', async () => {
    savingPng = true;
    updateWriteActions();
    try {
      const encoded = await runPython('png', written.text);
      const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
      save(new Blob([bytes], { type: 'image/png' }), 't-code.png');
    } catch (error) {
      writeError.textContent = error.message;
    } finally {
      savingPng = false;
      updateWriteActions();
    }
  });
  readGrid.draw();
  scheduleEncode(0);
}

try {
  setup(JSON.parse(await runPython('glyphs')));
} catch (error) {
  for (const id of ['write-sheet', 'read-sheet']) {
    get(id).removeAttribute('aria-busy');
    get(id).textContent = error.message;
  }
}
