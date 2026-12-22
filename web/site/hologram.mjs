import { logoGeometry } from "./logo.mjs";

// Canvas projection and phosphor rendering from the Niaev portfolio (e1fce5e).
const logoPalette = {
    faceFill: [139, 204, 244],
    innerFill: [180, 230, 255],
    frontEdge: '#e6f6ff',
    frontGlowWide: 'rgba(92, 196, 255, 0.22)',
    frontGlowMid: 'rgba(118, 212, 255, 0.34)',
    backEdge: 'rgba(92, 174, 224, 0.36)',
    innerEdge: 'rgba(139, 204, 244, 0.56)',
    dotEdge: '#f4fbff',
    dotGlowWide: 'rgba(130, 212, 255, 0.30)',
    nodeColor: '#f2fbff',
    scanline: 'rgba(190, 235, 255, 0.14)',
    sweep: 'rgba(220, 246, 255, 0.32)',
    baseRing: 'rgba(139, 204, 244, 0.32)',
    pulseRing: 'rgba(166, 225, 255, 0.85)'
};

const DEFAULT_CAMERA_Z = 3.7;
const DEFAULT_FOV_SCALE = 1.24;

function vecSub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vecCross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function vecLength(v) {
  return Math.hypot(v[0], v[1], v[2]);
}

function vecNormalize(v) {
  const len = vecLength(v);
  if (len < 1e-9) return [0, 0, 1];
  return [v[0] / len, v[1] / len, v[2] / len];
}

function rotatePoint(point, rx, ry, rz) {
  let [x, y, z] = point;

  // Rotate around Y (turntable spin)
  if (ry) {
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    x = x1;
    z = z1;
  }

  // Rotate around X (positive rx tilts the top toward the viewer = up-downwards look angle)
  if (rx) {
    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    const y2 = y * cx - z * sx;
    const z2 = y * sx + z * cx;
    y = y2;
    z = z2;
  }

  // Rotate around Z (roll)
  if (rz) {
    const cz = Math.cos(rz);
    const sz = Math.sin(rz);
    const x3 = x * cz - y * sz;
    const y3 = x * sz + y * cz;
    x = x3;
    y = y3;
  }

  return [x, y, z];
}

function projectPoint(point, width, height, { cameraZ = DEFAULT_CAMERA_Z, fovScale = DEFAULT_FOV_SCALE } = {}) {
  const [x, y, z] = point;
  const denom = Math.max(0.5, cameraZ - z);
  const scale = (Math.min(width, height) * 0.5 * fovScale * cameraZ) / denom;
  return {
    x: width * 0.5 + x * scale * 0.36,
    y: height * 0.5 - y * scale * 0.36,
    z,
    scale: scale / Math.min(width, height)
  };
}

function faceNormal(vertices, indices) {
  const a = vertices[indices[0]];
  const b = vertices[indices[1]];
  const c = vertices[indices[2]];
  return vecNormalize(vecCross(vecSub(b, a), vecSub(c, a)));
}

function packEdgeKey(a, b) {
  return a < b ? (a << 12) | b : (b << 12) | a;
}

function finalizeShape(shape) {
  // Precompute integer edge keys once to avoid string allocations during rendering
  for (const edge of shape.edges) {
    edge.key = packEdgeKey(edge.a, edge.b);
  }
  return shape;
}

// Reusable scratch collections & scanline pattern cache to eliminate per-frame GC stalls
const scratchFrontEdges = new Set();
const scanlinePatterns = new WeakMap();

function getScanlinePattern(ctx, color, pitch) {
  if (typeof document === 'undefined' || typeof ctx.createPattern !== 'function') return null;
  const key = `${color}|${pitch}`;
  let cache = scanlinePatterns.get(ctx);
  if (!cache) {
    cache = new Map();
    scanlinePatterns.set(ctx, cache);
  }
  if (cache.has(key)) return cache.get(key);

  const tile = document.createElement('canvas');
  tile.width = 1;
  tile.height = pitch;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  tctx.fillStyle = color;
  tctx.fillRect(0, 0, 1, 1);
  const pattern = ctx.createPattern(tile, 'repeat');
  cache.set(key, pattern);
  return pattern;
}

function renderHologramFrame(ctx, width, height, shape, state) {
  const {
    rx,
    ry,
    rz = 0,
    time = 0,
    vhs = false,
    reducedMotion = false,
    pulse = 0,
    hovered = false,
    showBase = true,
    glitchOffset = 0,
    fovScale = DEFAULT_FOV_SCALE
  } = state;

  const palette = logoPalette;
  const minDim = Math.min(width, height);
  const compact = minDim <= 90;
  const bob = (reducedMotion) ? 0 : Math.sin(time * 2.1) * 0.04;

  ctx.clearRect(0, 0, width, height);
  ctx.save();

  if (showBase && !compact) {
    const ringSegments = 24;
    const ringTilt = rx * 0.45 + 0.16;
    const ringSpin = ry * 0.25;
    ctx.beginPath();
    for (let i = 0; i < ringSegments; i++) {
      const theta = (i / ringSegments) * Math.PI * 2;
      const rp = rotatePoint([
        Math.cos(theta) * shape.baseRadius,
        shape.baseY,
        Math.sin(theta) * shape.baseRadius
      ], ringTilt, ringSpin, 0);
      const pt = projectPoint(rp, width, height, { fovScale });
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.strokeStyle = palette.baseRing;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    const centerBase = projectPoint(rotatePoint([0, shape.baseY, 0], ringTilt, 0, 0), width, height, { fovScale });
    const grad = ctx.createRadialGradient(
      centerBase.x, centerBase.y, 2,
      centerBase.x, centerBase.y - height * 0.18, width * 0.42
    );
    grad.addColorStop(0, 'rgba(110, 198, 248, 0.18)');
    grad.addColorStop(1, 'rgba(110, 198, 248, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // Transform & project all vertices once, tracking tight 2D bounding box
  const verts = shape.vertices;
  const vLen = verts.length;
  const transformed = new Array(vLen);
  const projected = new Array(vLen);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cz = rz ? Math.cos(rz) : 1;
  const sz = rz ? Math.sin(rz) : 0;
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const baseProj = minDim * 0.5 * fovScale * DEFAULT_CAMERA_Z * 0.36;

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < vLen; i++) {
    const v = verts[i];
    const vx = v[0];
    const vy = v[1] + bob;
    const vz = v[2];

    const x1 = vx * cy + vz * sy;
    const z1 = -vx * sy + vz * cy;
    const y2 = vy * cx - z1 * sx;
    const z2 = vy * sx + z1 * cx;
    const x3 = rz ? (x1 * cz - y2 * sz) : x1;
    const y3 = rz ? (x1 * sz + y2 * cz) : y2;

    transformed[i] = [x3, y3, z2];
    const denom = DEFAULT_CAMERA_Z - z2 > 0.5 ? DEFAULT_CAMERA_Z - z2 : 0.5;
    const s = baseProj / denom;
    const px = halfW + x3 * s + glitchOffset;
    const py = halfH - y3 * s;
    projected[i] = { x: px, y: py, z: z2 };

    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }

  // Classify faces back-to-front and mark front-facing edges via packed integer keys
  const shapeFaces = shape.faces;
  const fLen = shapeFaces.length;
  const preparedFaces = new Array(fLen);
  scratchFrontEdges.clear();

  for (let i = 0; i < fLen; i++) {
    const face = shapeFaces[i];
    const ids = face.indices;
    const n = faceNormal(transformed, ids);
    let zSum = 0;
    for (let k = 0; k < ids.length; k++) zSum += transformed[ids[k]][2];
    preparedFaces[i] = {
      indices: ids,
      group: face.group,
      normalZ: n[2],
      depth: zSum / ids.length
    };
    if (n[2] >= -0.05) {
      for (let k = 0; k < ids.length; k++) {
        const a = ids[k];
        const b = ids[(k + 1) % ids.length];
        scratchFrontEdges.add(a < b ? (a << 12) | b : (b << 12) | a);
      }
    }
  }
  preparedFaces.sort((a, b) => a.depth - b.depth);

  // 1. Translucent Fresnel holographic faces
  const hoverBoost = hovered ? 0.06 : 0;
  const pulseBoost = pulse * 0.16;
  for (let i = 0; i < fLen; i++) {
    const face = preparedFaces[i];
    const isInner = face.group === 'inner';
    const isDot = face.group === 'dot';
    const front = face.normalZ > 0;
    const fresnel = 1 - Math.min(1, Math.abs(face.normalZ));
    const baseAlpha = isInner
      ? (front ? 0.10 : 0.04)
      : (front ? 0.11 + fresnel * 0.13 : 0.045 + fresnel * 0.05);
    const alpha = Math.min(0.45, baseAlpha + hoverBoost + pulseBoost + (isDot && front ? 0.08 : 0));
    const rgb = isInner ? palette.innerFill : palette.faceFill;
    const ids = face.indices;

    ctx.beginPath();
    ctx.moveTo(projected[ids[0]].x, projected[ids[0]].y);
    for (let k = 1; k < ids.length; k++) {
      ctx.lineTo(projected[ids[k]].x, projected[ids[k]].y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
    ctx.fill();
  }

  // 2. Clipped holographic scanlines + shimmer sweep (only on larger canvases, using cached pattern)
  if (!compact && maxX > minX && maxY > minY) {
    const bx = Math.max(0, Math.floor(minX));
    const by = Math.max(0, Math.floor(minY));
    const bw = Math.min(width - bx, Math.ceil(maxX - bx));
    const bh = Math.min(height - by, Math.ceil(maxY - by));

    if (bw > 2 && bh > 2) {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < fLen; i++) {
        const face = preparedFaces[i];
        if (face.group === 'inner') continue;
        const ids = face.indices;
        ctx.moveTo(projected[ids[0]].x, projected[ids[0]].y);
        for (let k = 1; k < ids.length; k++) {
          ctx.lineTo(projected[ids[k]].x, projected[ids[k]].y);
        }
        ctx.closePath();
      }
      ctx.clip();

      const pattern = getScanlinePattern(ctx, palette.scanline, 4);
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(bx, by, bw, bh);
      } else {
        ctx.fillStyle = palette.scanline;
        for (let y = by; y < by + bh; y += 4) {
          ctx.fillRect(bx, y, bw, 1);
        }
      }

      if (!reducedMotion) {
        const sweepProgress = (time * 0.38) % 1;
        const sweepY = by + bh * (1.15 - sweepProgress * 1.3);
        const bandH = Math.max(8, bh * 0.14);
        const sweepGrad = ctx.createLinearGradient(0, sweepY - bandH, 0, sweepY + bandH);
        sweepGrad.addColorStop(0, 'rgba(220, 246, 255, 0)');
        sweepGrad.addColorStop(0.5, palette.sweep);
        sweepGrad.addColorStop(1, 'rgba(220, 246, 255, 0)');
        ctx.fillStyle = sweepGrad;
        ctx.fillRect(bx, sweepY - bandH, bw, bandH * 2);
      }
      ctx.restore();
    }
  }

  // Batch the edge strokes by paint style.
  const baseStroke = compact ? 1.25 : Math.max(1.35, minDim * 0.0105);
  const shapeEdges = shape.edges;
  const eLen = shapeEdges.length;

  const innerList = [];
  const backList = [];
  const frontOuterList = [];
  const frontDotList = [];

  for (let i = 0; i < eLen; i++) {
    const edge = shapeEdges[i];
    if (edge.group === 'inner') {
      innerList.push(edge);
      continue;
    }
    const key = edge.key !== undefined ? edge.key : packEdgeKey(edge.a, edge.b);
    const isFront = scratchFrontEdges.has(key) || (transformed[edge.a][2] + transformed[edge.b][2]) > 0;
    if (!isFront) {
      backList.push(edge);
    } else if (edge.group === 'dot') {
      frontDotList.push(edge);
    } else {
      frontOuterList.push(edge);
    }
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const traceEdges = (list, dx = 0) => {
    ctx.beginPath();
    for (let i = 0; i < list.length; i++) {
      const pa = projected[list[i].a];
      const pb = projected[list[i].b];
      ctx.moveTo(pa.x + dx, pa.y);
      ctx.lineTo(pb.x + dx, pb.y);
    }
    ctx.stroke();
  };

  // Pass A: Rear occluded dashed edges
  if (backList.length) {
    ctx.setLineDash(compact ? [2, 3] : [4, 4]);
    ctx.lineWidth = Math.max(0.85, baseStroke * 0.72);
    ctx.strokeStyle = palette.backEdge;
    traceEdges(backList);
  }

  // Pass B: Inner structural dashed edges
  if (innerList.length) {
    ctx.setLineDash(compact ? [2, 2] : [3, 3]);
    ctx.lineWidth = Math.max(0.85, baseStroke * 0.72);
    ctx.strokeStyle = palette.innerEdge;
    traceEdges(innerList);
  }

  ctx.setLineDash([]);

  // Pass C: CRT chromatic split when VHS is enabled
  if (vhs && (frontOuterList.length || frontDotList.length)) {
    const split = compact ? 1.15 : 1.7;
    ctx.lineWidth = Math.max(1, baseStroke * 0.85);
    ctx.strokeStyle = 'rgba(66, 219, 255, 0.42)';
    ctx.beginPath();
    for (let i = 0; i < frontOuterList.length; i++) {
      const pa = projected[frontOuterList[i].a];
      const pb = projected[frontOuterList[i].b];
      ctx.moveTo(pa.x - split, pa.y);
      ctx.lineTo(pb.x - split, pb.y);
    }
    for (let i = 0; i < frontDotList.length; i++) {
      const pa = projected[frontDotList[i].a];
      const pb = projected[frontDotList[i].b];
      ctx.moveTo(pa.x - split, pa.y);
      ctx.lineTo(pb.x - split, pb.y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 79, 66, 0.36)';
    ctx.beginPath();
    for (let i = 0; i < frontOuterList.length; i++) {
      const pa = projected[frontOuterList[i].a];
      const pb = projected[frontOuterList[i].b];
      ctx.moveTo(pa.x + split, pa.y);
      ctx.lineTo(pb.x + split, pb.y);
    }
    for (let i = 0; i < frontDotList.length; i++) {
      const pa = projected[frontDotList[i].a];
      const pb = projected[frontDotList[i].b];
      ctx.moveTo(pa.x + split, pa.y);
      ctx.lineTo(pb.x + split, pb.y);
    }
    ctx.stroke();
  }

  // Pass D & E: Batched soft phosphor glow + crisp incandescent front edges
  const strokeBoost = (hovered ? 0.25 : 0) + pulse * 0.45;
  if (frontOuterList.length) {
    ctx.lineWidth = (baseStroke + strokeBoost) * (compact ? 2.6 : 3.2);
    ctx.strokeStyle = palette.frontGlowWide;
    traceEdges(frontOuterList);

    if (!compact) {
      ctx.lineWidth = (baseStroke + strokeBoost) * 1.85;
      ctx.strokeStyle = palette.frontGlowMid;
      traceEdges(frontOuterList);
    }

    ctx.lineWidth = baseStroke + strokeBoost;
    ctx.strokeStyle = palette.frontEdge;
    traceEdges(frontOuterList);
  }

  if (frontDotList.length) {
    ctx.lineWidth = (baseStroke + strokeBoost) * (compact ? 2.7 : 3.3);
    ctx.strokeStyle = palette.dotGlowWide;
    traceEdges(frontDotList);

    ctx.lineWidth = baseStroke + strokeBoost;
    ctx.strokeStyle = palette.dotEdge;
    traceEdges(frontDotList);
  }

  // 4. Crisp technical vertex nodes on front-facing primary vertices
  const nodeRadius = compact ? 1.15 : 1.75;
  ctx.fillStyle = palette.nodeColor;
  ctx.beginPath();
  for (let i = 0; i < shape.nodes.length; i++) {
    const idx = shape.nodes[i];
    if (transformed[idx][2] < -0.15) continue;
    const pt = projected[idx];
    ctx.moveTo(pt.x + nodeRadius, pt.y);
    ctx.arc(pt.x, pt.y, nodeRadius, 0, Math.PI * 2);
  }
  ctx.fill();

  // 5. Click interaction ripple pulse
  if (pulse > 0.01) {
    const progress = 1 - pulse;
    const radius = minDim * (0.18 + progress * 0.32);
    ctx.beginPath();
    ctx.arc(halfW, halfH, radius, 0, Math.PI * 2);
    ctx.strokeStyle = palette.pulseRing;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = compact ? 1.25 : 1.75;
    ctx.stroke();
  }

  ctx.restore();
}


function animateHologram(canvas, shape, { interactive = false, scale = DEFAULT_FOV_SCALE } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const dialog = canvas.closest('dialog');
  const hoverTarget = canvas.closest('button, .holo-stage');
  let frame = 0;
  let previous = 0;
  let elapsed = 0;
  let pulse = 0;
  let spinBoost = 0;
  let glitchUntil = 0;
  let nextGlitchAt = 3.5 + Math.random() * 4.5;
  let inView = true;
  let hovered = false;
  let pointer = null;
  let rx = .24;
  let ry = .3;
  let rz = 0;

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    const activeDialog = document.querySelector('dialog[open]');
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height || document.hidden || activeDialog !== dialog) {
      previous = 0;
      return;
    }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const dt = previous ? Math.min((now - previous) / 1000, .05) : 0;
    previous = now;
    const vhs = root.dataset.vhs === 'on';
    if (!motion.matches) {
      elapsed += dt;
      if (!pointer) {
        ry += dt * (1.3 + spinBoost);
        rx += (.24 - rx) * Math.min(1, dt * 2.2);
        rz = Math.sin(elapsed * .9) * .04;
      }
      spinBoost = Math.max(0, spinBoost - dt * 3.8);
      if (vhs && elapsed >= nextGlitchAt) {
        glitchUntil = elapsed + .11;
        nextGlitchAt = elapsed + 4.2 + Math.random() * 5.2;
      }
    }
    pulse = Math.max(0, pulse - dt * 1.9);
    const burst = !motion.matches && vhs && elapsed < glitchUntil;
    renderHologramFrame(ctx, width, height, shape, {
      rx, ry, rz: motion.matches ? 0 : rz,
      time: elapsed, vhs, reducedMotion: motion.matches, pulse, hovered, showBase: interactive,
      glitchOffset: burst ? Math.sign(Math.sin(elapsed * 115)) * (width <= 90 ? 1.4 : 2.5) : 0,
      fovScale: scale,
    });
    if (inView && (!motion.matches || pulse > .01 || pointer)) schedule();
    else previous = 0;
  }

  if (interactive) {
    canvas.addEventListener('pointerdown', event => {
      pointer = event;
      canvas.setPointerCapture(event.pointerId);
      schedule();
    });
    canvas.addEventListener('pointermove', event => {
      if (pointer?.pointerId !== event.pointerId) return;
      ry += (event.clientX - pointer.clientX) * .015;
      rx = Math.max(-1.25, Math.min(1.25, rx + (event.clientY - pointer.clientY) * .015));
      pointer = event;
      schedule();
    });
    canvas.addEventListener('lostpointercapture', event => {
      if (pointer?.pointerId === event.pointerId) pointer = null;
      schedule();
    });
    dialog.addEventListener('close', () => { pointer = null; });
  }
  hoverTarget.addEventListener('pointerenter', () => { hovered = true; schedule(); });
  hoverTarget.addEventListener('pointerleave', () => { hovered = false; schedule(); });
  new ResizeObserver(schedule).observe(canvas);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) schedule();
  }).observe(canvas);
  const stateObserver = new MutationObserver(schedule);
  for (const modal of document.querySelectorAll('dialog')) {
    stateObserver.observe(modal, { attributeFilter: ['open'] });
  }
  stateObserver.observe(root, { attributeFilter: ['data-vhs'] });
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', schedule);
  schedule();
  return {
    ping() {
      pulse = 1;
      spinBoost = 3.4;
      glitchUntil = elapsed + .16;
      schedule();
    },
    reset() {
      rx = .24;
      ry = .3;
      rz = 0;
      schedule();
    },
  };
}

export async function setupHologram(button) {
  if (!button) return;
  const shape = finalizeShape(await logoGeometry());
  const dialog = document.getElementById('holo-dialog');
  const tile = animateHologram(button.querySelector('canvas'), shape, { scale: 1.45 });
  const inspector = animateHologram(dialog.querySelector('canvas'), shape, { interactive: true });

  button.addEventListener('click', () => {
    tile?.ping();
    dialog.showModal();
    inspector?.reset();
    inspector?.ping();
  });
  dialog.querySelector('#holo-dialog-ping').addEventListener('click', () => inspector?.ping());
  dialog.querySelector('#holo-dialog-reset').addEventListener('click', () => inspector?.reset());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}
