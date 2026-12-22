import { loadPyodide } from './runtime/pyodide.mjs';

async function loadCode() {
  const runtime = new URL('./runtime/', import.meta.url);
  const python = await loadPyodide({ indexURL: runtime.href });
  const bundle = await fetch(new URL('t-code.zip', runtime));
  if (!bundle.ok) throw new Error('The Python files could not be loaded.');
  python.unpackArchive(await bundle.arrayBuffer(), 'zip');
  await python.loadPackage('pillow');
  return { python, bridge: python.pyimport('tcode_web') };
}

const ready = loadCode();

self.addEventListener('message', async ({ data: { id, action, value } }) => {
  try {
    const { python, bridge } = await ready;
    let result;
    if (action === 'read') {
      const path = '/tmp/t-code-input.png';
      python.FS.writeFile(path, new Uint8Array(value));
      try {
        result = bridge.read_png(path);
      } finally {
        python.FS.unlink(path);
      }
    } else if (action === 'encode') {
      result = bridge.encode(value);
    } else if (action === 'png') {
      result = bridge.save_png(value);
    } else if (action === 'glyphs') {
      result = bridge.glyph_paths();
    }
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error.message.trim().split('\n').at(-1) });
  }
});
