import { drawing } from './drawing.mjs';
import { runPython } from './python.mjs';

export function setupWriter(paths, onChange) {
  const message = document.getElementById('message');
  const errorLine = document.getElementById('write-error');
  const normalized = document.getElementById('normalized');
  const countLine = document.getElementById('glyph-count');
  const grid = drawing(document.getElementById('write-sheet'), paths);
  let timer;
  let sequence = 0;

  function render(delay = 0) {
    const version = ++sequence;
    clearTimeout(timer);
    onChange?.(null);
    timer = setTimeout(async () => {
      const text = message.value;
      let sheet = null;
      let error = '';
      try {
        sheet = JSON.parse(await runPython('encode', text));
        if (!sheet && text) error = 'No T Code symbols in the message.';
      } catch (failure) {
        error = failure.message;
      }
      if (version !== sequence) return;
      errorLine.textContent = error;
      if (normalized) normalized.textContent = sheet?.text ?? '';
      const count = sheet?.cells.length ?? 0;
      countLine.textContent = count ? `${count} ${count === 1 ? 'glyph' : 'glyphs'}` : '';
      grid.draw(sheet);
      onChange?.(sheet);
    }, delay);
  }

  message.addEventListener('input', () => render(120));
  document.querySelectorAll('[data-example]').forEach(button => {
    button.addEventListener('click', () => {
      message.value = button.dataset.example;
      render();
    });
  });
  render();
}
