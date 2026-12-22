import { flash } from './chrome.mjs';
import { glyphIcon } from './drawing.mjs';
import { runPython } from './python.mjs';

const columns = [
  { name: 'East', arrow: '→', chars: ' abcdef' },
  { name: 'South', arrow: '↓', chars: 'ghijklm' },
  { name: 'North', arrow: '↑', chars: 'nopqrst' },
  { name: 'West', arrow: '←', chars: 'uvwxyz.' },
];
const clockwise = [0, 1, 3, 2];
const patterns = [
  '1 · Center', '2 · Horizontal', '2 · Vertical', '3 · Top point',
  '3 · Bottom point', '4 · Corners', '4 · Diamond',
];
const printable = char => ({ ' ': '␣', '.': '.' }[char] ?? char);
const name = char => ({ ' ': 'Space', '.': 'Period' }[char] ?? char);
const get = id => document.getElementById(id);

function heading(text, scope) {
  const cell = document.createElement('th');
  cell.scope = scope;
  cell.textContent = text;
  return cell;
}

function setup(paths) {
  const table = get('alphabet-chart');
  const search = get('glyph-search');
  const toggle = get('experiment-toggle');
  const dialog = get('glyph-dialog');
  const entries = [];
  let original;
  let column = 0;
  let row = 0;

  function update() {
    const { chars, arrow, name: direction } = columns[column];
    const char = chars[row];
    get('glyph-shape').replaceChildren(glyphIcon(paths[char]));
    get('glyph-character').textContent = name(char);
    get('glyph-direction').textContent = `${arrow} ${direction}`;
    get('glyph-dots').textContent = patterns[row];
    get('dots-previous').disabled = row === 0;
    get('dots-next').disabled = row === patterns.length - 1;
    flash(get('glyph-shape'));
    flash(get('glyph-properties'));
  }

  function edit(enabled) {
    toggle.setAttribute('aria-checked', String(enabled));
    get('experiment').hidden = !enabled;
  }

  function inspect(newColumn, newRow) {
    column = newColumn;
    row = newRow;
    original = [column, row];
    edit(false);
    update();
    dialog.showModal();
  }

  function rotate(amount) {
    column = clockwise[(clockwise.indexOf(column) + amount + clockwise.length) % clockwise.length];
    update();
  }

  const header = table.tHead.insertRow();
  header.append(heading('Dots', 'col'));
  columns.forEach(({ arrow, name: direction }) => header.append(heading(`${arrow} ${direction}`, 'col')));
  patterns.forEach((pattern, y) => {
    const line = table.tBodies[0].insertRow();
    line.append(heading(pattern, 'row'));
    columns.forEach(({ chars, arrow, name: direction }, x) => {
      const char = chars[y];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'glyph';
      button.setAttribute('aria-label', `${name(char)}, ${direction}, ${pattern}`);
      const label = document.createElement('span');
      label.textContent = printable(char);
      button.append(glyphIcon(paths[char]), label);
      button.addEventListener('click', () => inspect(x, y));
      line.insertCell().append(button);
      entries.push({ button, char, terms: [name(char), direction, arrow, pattern].join(' ').toLowerCase() });
    });
  });

  search.addEventListener('input', () => {
    const query = search.value === ' ' ? ' ' : search.value.trim().toLowerCase();
    let matches = 0;
    for (const { button, char, terms } of entries) {
      const match = !query || char === query || printable(char) === query ||
        (!/^[a-z]$/.test(query) && terms.includes(query));
      button.classList.toggle('dimmed', !match);
      button.tabIndex = match ? 0 : -1;
      matches += Number(match);
    }
    get('match-count').textContent = query ? `${matches} of 28 glyphs` : '28 glyphs';
  });
  toggle.addEventListener('click', () => edit(toggle.getAttribute('aria-checked') !== 'true'));
  get('rotate-left').addEventListener('click', () => rotate(-1));
  get('rotate-right').addEventListener('click', () => rotate(1));
  get('dots-previous').addEventListener('click', () => { row--; update(); });
  get('dots-next').addEventListener('click', () => { row++; update(); });
  get('restore-glyph').addEventListener('click', () => { [column, row] = original; update(); });
  get('match-count').textContent = '28 glyphs';
  search.disabled = false;
  const scroller = table.closest('.chart-scroll');
  scroller.parentElement.querySelector('.glyph-loader').remove();
  scroller.hidden = false;
}

try {
  setup(JSON.parse(await runPython('glyphs')));
} catch (error) {
  const loader = document.querySelector('.glyph-loader');
  loader.className = 'panel-bar error';
  loader.textContent = error.message;
}
