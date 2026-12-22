export async function logoGeometry() {
  const response = await fetch(new URL('./assets/logo.json', import.meta.url));
  if (!response.ok) throw new Error('Could not load the T Code hologram.');
  const rectangles = await response.json();
  const cuts = axis => [...new Set(rectangles.flatMap(rect => [rect[axis], rect[axis] + rect[axis + 2]]))]
    .sort((a, b) => a - b);
  const xs = cuts(0);
  const ys = cuts(1);
  const filled = (x, y) => rectangles.some(([left, top, w, h]) =>
    x >= left && x < left + w && y >= top && y < top + h);
  const vertices = [];
  const faces = [];
  const edges = [];
  const indices = new Map();
  const edgeKeys = new Set();
  function vertex(x, y, depth) {
    const key = [x, y, depth].join(',');
    if (!indices.has(key)) {
      indices.set(key, vertices.length);
      vertices.push([(x - 8) * .135, (8 - y) * .135, depth]);
    }
    return indices.get(key);
  }
  function edge(a, b, group = 'outer') {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ a, b, group });
  }

  // Split the shared icon outline into quads. Extrude only its exposed edges.
  for (let y = 0; y < ys.length - 1; y++) {
    for (let x = 0; x < xs.length - 1; x++) {
      const left = xs[x], right = xs[x + 1], top = ys[y], bottom = ys[y + 1];
      if (!filled(left, top)) continue;
      const corners = [[left, top], [left, bottom], [right, bottom], [right, top]];
      const front = corners.map(([u, v]) => vertex(u, v, .16));
      const back = corners.map(([u, v]) => vertex(u, v, -.16));
      faces.push({ indices: front, group: 'outer' }, { indices: [...back].reverse(), group: 'outer' });
      const neighbors = [[xs[x - 1], top], [left, bottom], [right, top], [left, ys[y - 1]]];
      neighbors.forEach(([u, v], i) => {
        if (filled(u, v)) return;
        const j = (i + 1) % 4;
        faces.push({ indices: [front[j], front[i], back[i], back[j]], group: 'outer' });
        edge(front[i], front[j]);
        edge(back[i], back[j]);
        edge(front[i], back[i], 'inner');
      });
    }
  }
  return { vertices, faces, edges, nodes: [], baseY: -1.35, baseRadius: 1.1 };
}
