import { runPython } from './python.mjs';
import { setupWriter } from './writer.mjs';

try {
  setupWriter(JSON.parse(await runPython('glyphs')));
} catch (error) {
  const sheet = document.getElementById('write-sheet');
  sheet.removeAttribute('aria-busy');
  sheet.textContent = error.message;
}
