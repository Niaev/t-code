const SVG = 'http://www.w3.org/2000/svg';
const cell = 44;
const tile = 16;

function node(name, attributes = {}) {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

export function glyphIcon(path) {
  const icon = node('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', class: 'glyph-icon' });
  icon.append(node('path', { d: path, fill: 'currentColor' }));
  return icon;
}

function appendGlyphs(svg, sheet, paths, scale) {
  sheet.cells.forEach(([x, y, char], index) => {
    const d = paths[char] + (index === 0 ? paths.border : '');
    svg.append(node('path', {
      d, transform: `translate(${x * scale} ${y * scale}) scale(${scale / tile})`,
      fill: 'currentColor',
    }));
  });
}

export function standardSvg(sheet, paths) {
  const width = sheet.width * tile;
  const height = sheet.height * tile;
  const svg = node('svg', { width, height, viewBox: `0 0 ${width} ${height}`, color: 'black' });
  svg.append(node('rect', { width, height, fill: 'white' }));
  appendGlyphs(svg, sheet, paths, tile);
  return new XMLSerializer().serializeToString(svg);
}

export function save(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function saveSvg(svg, filename) {
  save(new Blob([svg], { type: 'image/svg+xml' }), filename);
}

export function drawing(element, paths) {
  const embedded = Boolean(element.closest('.embed'));
  const patternId = `${element.id}-grid`;
  const markerId = `${element.id}-arrow`;
  const center = coordinate => coordinate * cell + cell / 2;
  const rect = (x, y, attributes) => node('rect', {
    x: x * cell, y: y * cell, width: cell, height: cell, ...attributes,
  });
  let resize = () => {};
  new ResizeObserver(() => resize()).observe(element);

  function draw(sheet = null, step = null) {
    const current = step ? sheet.cells[step - 1] : null;
    const next = step === null ? null : sheet.cells[step] ?? sheet.end;
    const minX = Math.min(0, next?.[0] ?? 0);
    const minY = Math.min(0, next?.[1] ?? 0);
    const maxX = Math.max((sheet?.width ?? 1) - 1, next?.[0] ?? 0);
    const maxY = Math.max((sheet?.height ?? 1) - 1, next?.[1] ?? 0);
    const columns = Math.max(7, maxX - minX + 3);
    const rows = Math.max(5, maxY - minY + 3);
    const left = minX - Math.floor((columns - (maxX - minX)) / 2);
    const top = minY - Math.floor((rows - (maxY - minY)) / 2);
    const svg = node('svg', {
      viewBox: [left * cell, top * cell, columns * cell, rows * cell].join(' '),
      role: 'img', 'aria-label': `T Code grid, ${sheet?.cells.length ?? 0} glyphs`,
    });
    const defs = node('defs');
    const pattern = node('pattern', { id: patternId, width: cell, height: cell, patternUnits: 'userSpaceOnUse' });
    pattern.append(node('path', { d: `M${cell} 0H0V${cell}`, class: 'grid-line' }));
    const marker = node('marker', { id: markerId, markerWidth: 6, markerHeight: 6, refX: 5, refY: 3, orient: 'auto' });
    marker.append(node('path', { d: 'M0 0L6 3L0 6Z', fill: '#8bccf4' }));
    defs.append(pattern, marker);
    svg.append(defs, rect(left, top, { width: columns * cell, height: rows * cell, fill: `url(#${patternId})` }));
    if (next) svg.append(rect(next[0], next[1], { class: 'next-cell' }));
    if (step) {
      for (const [x, y] of sheet.cells.slice(0, step - 1)) svg.append(rect(x, y, { class: 'seen-cell' }));
      svg.append(rect(current[0], current[1], { class: 'current-cell' }));
    }
    if (sheet) appendGlyphs(svg, sheet, paths, cell);
    if (current && next) {
      const [x, y] = current;
      const [nx, ny] = next;
      const dx = Math.sign(nx - x), dy = Math.sign(ny - y);
      for (let sx = x + dx, sy = y + dy; sx !== nx || sy !== ny; sx += dx, sy += dy) {
        svg.append(rect(sx, sy, { class: 'skipped-cell' }));
      }
      svg.append(node('line', {
        x1: center(x) + dx * 17, y1: center(y) + dy * 17,
        x2: center(nx) - dx * 17, y2: center(ny) - dy * 17,
        class: 'step-path', 'marker-end': `url(#${markerId})`,
      }));
    }
    element.replaceChildren(svg);
    element.removeAttribute('aria-busy');
    let unit;
    resize = () => {
      if (!element.clientWidth) return;
      const minHeight = embedded ? 144 : 244;
      const maxHeight = Math.max(minHeight, Math.min(embedded ? 340 : 780, innerHeight * (embedded ? .62 : .85)));
      const maxUnit = embedded ? 36 : 52;
      unit = Math.max(embedded ? 18 : 22, Math.floor(Math.min(maxUnit, element.clientWidth / columns, (maxHeight - 2) / rows)));
      svg.setAttribute('width', columns * unit);
      svg.setAttribute('height', rows * unit);
      const height = Math.max(minHeight, Math.min(Math.floor(maxHeight), rows * unit + 2));
      element.style.setProperty('--sheet-height', `${height}px`);
    };
    resize();
    if (current && unit) {
      const grid = svg.getBoundingClientRect();
      const pane = element.getBoundingClientRect();
      const px = grid.left + (current[0] - left + .5) * unit;
      const py = grid.top + (current[1] - top + .5) * unit;
      if (px < pane.left + unit || px > pane.right - unit) element.scrollLeft += px - pane.left - pane.width / 2;
      if (py < pane.top + unit || py > pane.bottom - unit) element.scrollTop += py - pane.top - pane.height / 2;
    }
  }

  function exportSvg(title) {
    const original = element.querySelector('svg');
    const copy = original.cloneNode(true);
    const paint = getComputedStyle(element);
    copy.setAttribute('color', paint.color);
    const [x, y, width, height] = copy.getAttribute('viewBox').split(' ');
    copy.querySelector('defs').after(node('rect', { x, y, width, height, fill: paint.backgroundColor }));
    const label = node('title');
    label.textContent = title;
    copy.prepend(label);
    const styled = copy.querySelectorAll('[class]');
    original.querySelectorAll('[class]').forEach((item, i) => {
      const style = getComputedStyle(item);
      for (const property of ['fill', 'stroke', 'stroke-width', 'stroke-dasharray']) {
        styled[i].setAttribute(property, style.getPropertyValue(property));
      }
      styled[i].removeAttribute('class');
    });
    return new XMLSerializer().serializeToString(copy);
  }
  return { draw, exportSvg };
}
