const motion = matchMedia('(prefers-reduced-motion: reduce)');
const flashes = new WeakMap();

export function flash(element) {
  if (!element || motion.matches) return;
  clearTimeout(flashes.get(element));
  element.classList.remove('signal-flash');
  element.getBoundingClientRect();
  element.classList.add('signal-flash');
  flashes.set(element, setTimeout(() => element.classList.remove('signal-flash'), 550));
}

export function flickerOccasionally(element, active = () => true) {
  if (!element) return;
  function tick() {
    if (!document.hidden && active() && element.getClientRects().length) flash(element);
    setTimeout(tick, 4500 + Math.random() * 5500);
  }
  setTimeout(tick, 4500 + Math.random() * 5500);
}

function setupVhs() {
  const toggle = document.getElementById('vhs');
  if (!toggle) return;
  const root = document.documentElement;
  const key = 't-code:vhs';
  function apply(enabled) {
    root.dataset.vhs = enabled ? 'on' : 'off';
    toggle.setAttribute('aria-pressed', String(enabled));
  }
  try {
    apply(localStorage.getItem(key) === 'on');
  } catch {
    apply(false);
  }
  toggle.addEventListener('click', () => {
    apply(root.dataset.vhs !== 'on');
    try {
      localStorage.setItem(key, root.dataset.vhs);
    } catch {
      // File URLs and private windows may disallow persistent preferences.
    }
  });
}

function setupMenu() {
  const menu = document.getElementById('menu');
  const nav = document.getElementById('navigation');
  if (!menu || !nav) return;
  const close = () => menu.setAttribute('aria-expanded', 'false');
  menu.hidden = false;
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    if (open) nav.querySelector('a').focus({ preventScroll: true });
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) close();
  });
  document.addEventListener('focusin', event => {
    if (!nav.contains(event.target) && event.target !== menu) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      close();
      menu.focus();
    }
  });
}

export function setupChrome() {
  setupVhs();
  setupMenu();
  const download = document.getElementById('install-dialog');
  document.getElementById('install-open').addEventListener('click', () => download.showModal());
  setupFooter();
  flickerOccasionally(document.querySelector('[data-heading="workshop"] h1'));
  const fullText = document.getElementById('read-complete');
  flickerOccasionally(fullText, () => Boolean(fullText.value));
}

const tapeGlyphs = '0123456789ABCDEF#?%░▓';

function tapeFrame(from, to, progress) {
  const noise = () => tapeGlyphs[Math.floor(Math.random() * tapeGlyphs.length)];
  // The portfolio's teaser seeks through the tape, then locks in from left to right.
  if (progress < .3) {
    const seek = progress / .3;
    const length = Math.round(from.length + (to.length - from.length) * seek);
    return Array.from({ length }, (_, index) =>
      Math.random() > .25 + seek * .72 ? from[index] ?? noise() : noise()).join('');
  }
  const locked = Math.floor((progress - .3) / .7 * to.length);
  return Array.from(to, (char, index) => index < locked || char === ' ' ? char : noise()).join('');
}

function playTape(changes) {
  const tracks = changes.map(([element, target]) => [element, element.textContent, target]);
  const start = performance.now();
  for (const [element] of tracks) flash(element);

  function frame(now) {
    const progress = Math.max(0, (now - start) / 520);
    for (const [element, from, target] of tracks) {
      element.textContent = progress >= 1 || motion.matches ? target : tapeFrame(from, target, progress);
    }
    if (progress < 1 && !motion.matches) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function setupFooter() {
  const credit = document.getElementById('footer-credit');
  if (!credit) return;
  document.getElementById('back-to-top').addEventListener('click', event => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: motion.matches ? 'instant' : 'smooth' });
    document.getElementById('home').focus({ preventScroll: true });
  });
  const prefix = document.getElementById('credit-prefix');
  const site = document.getElementById('credit-site');
  setInterval(() => {
    if (motion.matches || document.hidden || credit.matches(':focus-within')) return;
    const box = credit.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return;
    flash(credit);
    playTape([[prefix, 'developed by '], [site, 'tiag0nes.com']]);
  }, 5500);
}
