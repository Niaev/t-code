import { setupChrome } from './chrome.mjs';
import { setupHologram } from './hologram.mjs';

setupChrome();
const tile = document.getElementById('title-hologram');
setupHologram(tile).catch(error => {
  tile.disabled = true;
  tile.title = error.message;
  const icon = new Image(32, 32);
  icon.alt = '';
  icon.src = './assets/t-code.svg';
  tile.replaceChildren(icon);
});

const page = document.documentElement.dataset.page;
if (page === 'alphabet') await import('./alphabet.mjs');
if (page === 'docs') await import('./docs.mjs');
if (page === 'workshop') await import('./workshop.mjs');
