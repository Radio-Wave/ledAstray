const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phoneQuery = matchMedia('(max-width:760px)'), isPhone = () => phoneQuery.matches;
let still = CALM; // everything that moves by itself checks this; the Pause buttons flip it

/* ---------- Three lamps ----------
   Everything on the stage is a block of straight-edged polygons. Each lamp fills the page with its
   colour, minus the exact shadow of every block. The three layers are added together like real light. */

// The colours sum past white, so where all three lamps reach the page it is plain white.
const LAMPS = ['rgb(255,60,0)', 'rgb(0,190,60)', 'rgb(0,30,255)'];

// Letters on a 5 x 7 grid
const s = 1.35, b = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const GLYPH = {
  L: [b(0, 0, s, 7), b(0, 7 - s, 4.6, s)],
  E: [b(0, 0, s, 7), b(0, 0, 4.6, s), b(0, 3.5 - s / 2, 4, s), b(0, 7 - s, 4.6, s)],
  D: [b(0, 0, s, 7), [[0, 0], [3.3, 0], [5, 1.7], [5 - s, 2.2], [2.8, s], [0, s]], b(5 - s, 1.7, s, 3.6), [[0, 7], [3.3, 7], [5, 5.3], [5 - s, 4.8], [2.8, 7 - s], [0, 7 - s]]],
  A: [[[1.75, 0], [3.25, 0], [1.42, 7], [0, 7]], [[1.75, 0], [3.25, 0], [5, 7], [3.58, 7]], b(1, 4.3, 3, 1.15)],
  S: [b(0, 0, 4.8, s), b(0, 0, s, 4.1), b(0, 3.5 - s / 2, 4.8, s), b(4.8 - s, 3.5 - s / 2, s, 4.1), b(0, 7 - s, 4.8, s)],
  T: [b(0, 0, 5, s), b(2.5 - s / 2, 0, s, 7)],
  R: [b(0, 0, s, 7), b(0, 0, 4.7, s), b(4.7 - s, 0, s, 4.1), b(0, 4.1 - s, 4.7, s), [[1.9, 4], [3.45, 4], [5, 7], [3.4, 7]]],
  Y: [[[0, 0], [1.55, 0], [3.2, 3.7], [1.8, 3.7]], [[3.45, 0], [5, 0], [3.2, 3.7], [1.8, 3.7]], b(2.5 - s / 2, 3.4, s, 3.6)],
};

// Sketch plans in a 100 x 60 space: [centre x, centre y, width, height, angle].
// cue: where the red, green and blue lamps go, in the same space.
const PIECES = {
  peckham: { // two long walls, people between them, floodlights in a line down the middle
    plan: [[50, 7, 92, 4, 0], [50, 53, 92, 4, 0], [22, 26, 5, 3, 20], [37, 37, 5, 3, -15], [52, 22, 5, 3, 8], [59, 38, 5, 3, -20], [80, 24, 5, 3, 30]],
    cue: [[10, 30], [47, 30], [90, 30]] },
  stairs: { // treads around a square well, fabric in the middle, mirrors in the corners
    plan: [[14, 14, 3, 18, 0], [21, 14, 3, 18, 0], [28, 14, 3, 18, 0], [72, 46, 3, 18, 0], [79, 46, 3, 18, 0], [86, 46, 3, 18, 0], [46, 25, 20, 2, 24], [56, 33, 20, 2, -18], [48, 39, 14, 2, 8], [38, 7, 6, 1.5, 40], [63, 54, 6, 1.5, 40]],
    cue: [[6, 54], [50, 4], [95, 12]] },
  rc: { // the wall of panels, DJ and booth, then the floor
    plan: [[35, 6, 9, 2.5, 0], [45, 6, 9, 2.5, 0], [55, 6, 9, 2.5, 0], [65, 6, 9, 2.5, 0], [50, 15, 6, 3, 0], [50, 24, 32, 5, 0], [22, 14, 4, 20, 0], [78, 14, 4, 20, 0], [30, 44, 5, 3, 25], [43, 40, 5, 3, -12], [55, 47, 5, 3, 8], [68, 41, 5, 3, -30], [80, 50, 5, 3, 15]],
    cue: [[8, 40], [50, 33], [93, 38]] },
};

const layer = document.createElement('canvas'), lc = layer.getContext('2d');
const wind = p => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1] }); return a < 0 ? [...p].reverse() : p };
const trace = (c, p) => { p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath() };

// A lamp at height L throws the top of a block of height h outwards by h / (L - h), here "reach".
// The shadow is the area swept between the block's base and that thrown outline.
// Lights off, the blocks become holes in a stencil instead: black everywhere, with each lamp's colour thrown through them.
const dark = () => document.documentElement.dataset.theme === 'dark';
function cast(cv, shapes, lamps, W, H, D, reach) {
  const g = cv.getContext('2d'), w = Math.round(W * D), h = Math.round(H * D);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  lamps.forEach((l, n) => {
    lc.setTransform(D, 0, 0, D, 0, 0); lc.fillStyle = dark() ? '#000' : LAMPS[n]; lc.fillRect(0, 0, W + 1, H + 1);
    lc.fillStyle = dark() ? LAMPS[n] : '#000'; lc.beginPath();
    for (const p of shapes) {
      const f = p.map(([x, y]) => [x + (x - l.x) * reach, y + (y - l.y) * reach]);
      trace(lc, wind(f));
      p.forEach((q, i) => { const j = (i + 1) % p.length; trace(lc, wind([q, p[j], f[j], f[i]])) });
    }
    lc.fill(); g.globalCompositeOperation = 'lighter'; g.drawImage(layer, 0, 0);
  });
  // The tops of the blocks face every lamp, so they match the page. Only shadow, or light, draws them.
  g.globalCompositeOperation = 'source-over'; g.setTransform(D, 0, 0, D, 0, 0);
  g.fillStyle = g.strokeStyle = dark() ? '#000' : '#fff'; g.lineWidth = 1; g.beginPath(); shapes.forEach(p => trace(g, wind(p))); g.fill(); g.stroke();
}
const placed = (id, k, ox, oy) => PIECES[id].plan.map(([x, y, w, h, a]) => {
  const c = Math.cos(a * Math.PI / 180), q = Math.sin(a * Math.PI / 180);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => [ox + (x + u * c - v * q) * k, oy + (y + u * q + v * c) * k]);
});

const stage = $('#stage'), cv = $('#c'), lampEls = $$('.lamp'), info = $('#info'), cap = $('#cap');
let W = 0, H = 0, D = 1, shapes = [], piece = '', touched = false, drag = -1, dirty = true, heroSeen = true;
const HOME = isPhone() ? [[.14, .16], [.5, .52], [.88, .2]] : [[.1, .16], [.5, .5], [.92, .24]];
const lamps = HOME.map(([x, y]) => ({ x, y, tx: x, ty: y }));

function word() {
  const phone = isPhone(), gap = phone ? 1.1 : 1.5, row = 30 + 5 * gap, k = Math.min(W * (phone ? .8 : .74) / row, H * (phone ? .3 : .39) / 7);
  const x0 = (W - row * k) / 2, lead = (phone ? 3.2 : 2.3) * k, y0 = (H - 14 * k - lead) / 2, out = [];
  ['LED', 'ASTRAY'].forEach((str, n) => [...str].forEach((c, i) => GLYPH[c].forEach(p => out.push(p.map(([x, y]) => [x0 + (i * (5 + gap) + x) * k, y0 + n * (7 * k + lead) + y * k])))));
  return out;
}
function planBox() { // the part of the stage the photograph leaves free
  const phone = isPhone(), w = phone ? W : W * .46, h = phone ? H * .46 : H, top = phone ? 26 : 0, k = Math.min(w * .92 / 100, (h - top) * (phone ? .76 : .9) / 60);
  return { k, ox: (w - 100 * k) / 2, oy: top + (h - top - 60 * k) / 2 };
}
function layout() {
  W = stage.clientWidth; H = stage.clientHeight; D = Math.min(devicePixelRatio || 1, 2);
  if (piece) { const { k, ox, oy } = planBox(); shapes = placed(piece, k, ox, oy); if (!touched) PIECES[piece].cue.forEach(([x, y], n) => { lamps[n].tx = (ox + x * k) / W; lamps[n].ty = (oy + y * k) / H }) }
  else { shapes = word(); if (!touched) HOME.forEach(([x, y], n) => { lamps[n].tx = x; lamps[n].ty = y }) }
  if (touched) lamps.forEach(l => { l.tx = limX(l.tx); l.ty = limY(l.ty) }); // keep moved lamps clear of the photograph after a resize
  dirty = true;
}
const WORDMARK = cv.getAttribute('aria-label');
function choose(id) {
  piece = id; touched = false; info.hidden = cap.hidden = !id; info.replaceChildren();
  cv.setAttribute('aria-label', id ? $(`#${id} .plan`).getAttribute('aria-label') : WORDMARK);
  if (id) {
    info.href = '#' + id; info.setAttribute('aria-label', 'Go to ' + $(`#${id} h2`).textContent);
    const m = $(`#${id} .main`).cloneNode(); m.removeAttribute('class'); m.loading = 'eager'; if (id === 'rc') m.style.objectPosition = '78% 50%'; info.append(m);
  }
  $$('#list button').forEach(e => e.setAttribute('aria-pressed', e.dataset.i === id));
  layout();
}
$('#list').onclick = e => { const t = e.target.closest('button'); if (t) choose(t.dataset.i) };

let driftT = 0, driftWas = 0; // a clock that stops on Pause, so the lamps hold where they are
function lampFrame(t) {
  if (!still) driftT += Math.min(t - driftWas, 100); driftWas = t;
  const drift = !touched && !piece;
  lamps.forEach((l, n) => {
    const gx = l.tx + (drift ? Math.sin(driftT / 3100 + n * 2.1) * .07 : 0), gy = l.ty + (drift ? Math.cos(driftT / 2700 + n * 1.7) * .12 : 0);
    const k = drag === n || CALM ? 1 : .08, dx = (gx - l.x) * k, dy = (gy - l.y) * k;
    if (Math.abs(dx) + Math.abs(dy) > 1e-5) { l.x += dx; l.y += dy; dirty = true }
  });
  if (!dirty) return; dirty = false;
  const at = lamps.map(l => ({ x: l.x * W, y: l.y * H }));
  cast(cv, shapes, at, W, H, D, piece ? .28 : .2);
  lampEls.forEach((e, n) => { e.style.left = at[n].x + 'px'; e.style.top = at[n].y + 'px' });
}
const hold = () => { if (!touched) { touched = true; lamps.forEach(l => { l.tx = l.x; l.ty = l.y }) } };
const lim = (v, m = .98) => Math.max(.02, Math.min(m, v));
const limX = v => lim(v, piece && !isPhone() ? .44 : .98), limY = v => lim(v, piece && isPhone() ? .43 : .98);
lampEls.forEach((e, n) => {
  const l = lamps[n];
  e.onpointerdown = ev => { hold(); drag = n; e.setPointerCapture(ev.pointerId) };
  e.onpointermove = ev => { if (drag !== n) return; const r = stage.getBoundingClientRect(); l.tx = limX((ev.clientX - r.left) / W); l.ty = limY((ev.clientY - r.top) / H) };
  e.onpointerup = e.onpointercancel = () => drag = -1;
  e.onkeydown = ev => { const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.03], ArrowDown: [0, .03] }[ev.key]; if (d) { ev.preventDefault(); hold(); l.tx = limX(l.tx + d[0]); l.ty = limY(l.ty + d[1]) } };
});
function plans() {
  $$('.plan').forEach(c => { const w = c.clientWidth, h = c.clientHeight, k = Math.min(w / 100, h / 60), id = c.dataset.i;
    cast(c, placed(id, k, (w - 100 * k) / 2, (h - 60 * k) / 2), PIECES[id].cue.map(([x, y]) => ({ x: x * k, y: y * k })), w, h, 2, .28) });
  dirty = true;
}

const lights = $('#lights'), themeTag = $('meta[name=theme-color]');
function showLights() {
  lights.textContent = dark() ? 'Lights on' : 'Lights off';
  lights.setAttribute('aria-label', dark() ? 'Lights on, switch to light mode' : 'Lights off, switch to dark mode');
  themeTag.content = dark() ? '#000000' : '#ffffff';
}
lights.onclick = () => {
  if (dark()) delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = 'dark';
  try { localStorage.setItem('lights', dark() ? 'off' : 'on') } catch {}
  showLights(); plans();
};
showLights();

/* ---------- 75-RC wall ----------
   The real wall is 256 x 256 LEDs on sixteen panels. Each effect returns a brightness from 0 to 1 for one LED. */
const N = 256, TAU = Math.PI * 2;
const src = document.createElement('canvas'); src.width = src.height = N;
const sx = src.getContext('2d'), px = sx.createImageData(N, N), trail = new Float32Array(N * N);
for (let i = 3; i < px.data.length; i += 4) px.data[i] = 255;
const hash = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v) };
const step = v => v > .66 ? 1 : v > .4 ? .55 : v > .16 ? .25 : 0; // flat steps, like the panels' own artwork
const FX = {
  'Lava': (x, y, t) => step(.5 + .5 * Math.sin(x / 34 + Math.sin(y / 41 + t * .5) * 2.2 + t * .3) * Math.cos(y / 52 - Math.sin(x / 47 - t * .4) * 1.8)),
  'Lines': (x, y, t, k) => ((x + Math.floor(y / 64) * 16 + t * 26) % 32) < 5 + k * 9 ? 1 : 0,
  'Squares': (x, y, t, k) => { const d = Math.max(Math.abs(x % 64 - 31.5), Math.abs(y % 64 - 31.5)); return (d + 96 - (t * 12) % 16) % 16 < 5 + k * 4 ? 1 : 0 },
  'Beat pulse': (x, y, t, k, ph) => { const d = Math.hypot(x - 127.5, y - 127.5) - ph * 200; return d < 0 && d > -46 ? 1 - ph * .5 : .07 },
  'Ripple': (x, y, t) => step(.5 + .5 * Math.sin(Math.hypot(x - 90, y - 190) / 7 - t * 3.4)),
  'Floating island': (x, y, t) => { const cx = 128 + Math.sin(t * .5) * 50, cy = 128 + Math.cos(t * .37) * 44, a = Math.atan2(y - cy, x - cx), d = Math.hypot(x - cx, y - cy) + Math.sin(a * 3 + t) * 9 + Math.sin(a * 7 - t * .7) * 5; return d < 40 ? 1 : d < 58 ? .5 : d < 72 ? .2 : 0 },
  'Rain': (x, y, t) => { const c = x >> 2, v = 60 + hash(c) * 130, p = (y - t * v - hash(c + 9) * 512) % 320, q = (p + 320) % 320; return q > 280 ? ((q - 280) / 40) ** 2 : 0 },
  'Solid': (x, y, t, k) => .35 + k * .65,
};
const TRAILS = {
  'Sparkle': k => { for (let i = 0; i < 160 + k * 500; i++) { const p = Math.random() * N * (N - 1) | 0; trail[p] = trail[p + 1] = trail[p + N] = trail[p + N + 1] = 1 } return .9 },
  'Comets': (k, t) => { for (let c = 0; c < 14; c++) { const a = hash(c) * TAU, v = 50 + hash(c + 40) * 70, X = hash(c + 80) * N + Math.cos(a) * v * t, Y = hash(c + 120) * N + Math.sin(a) * v * t; for (let j = 0; j < 12; j++) { const xx = ((X - Math.cos(a) * j * .3 + (j % 4)) % N + N) % N | 0, yy = ((Y - Math.sin(a) * j * .3 + (j >> 2)) % N + N) % N | 0; trail[yy * N + xx] = 1 } } return .94 },
};
const NAMES = ['Lava', 'Lines', 'Squares', 'Beat pulse', 'Sparkle', 'Rain', 'Ripple', 'Comets', 'Floating island', 'Solid'];
let fx = 'Lava', bpm = 120, beat0 = performance.now(), taps = [], wallSeen = false, wallSoon = true, last = 0;
$('#fx').innerHTML = NAMES.map(n => `<button aria-pressed="${n === fx}">${n}</button>`).join('');
$('#fx').onclick = e => { const t = e.target.closest('button'); if (!t) return; fx = t.textContent; trail.fill(0); wallSoon = true; $$('#fx button').forEach(q => q.setAttribute('aria-pressed', q === t)) };
$('#tap').onclick = () => {
  const n = performance.now(); if (taps.length && n - taps.at(-1) > 2000) taps = [];
  taps.push(n); taps = taps.slice(-6); beat0 = n; wallSoon = true;
  // Capped at 160, so whole-wall pulses stay under three a second
  if (taps.length > 1) { bpm = Math.max(50, Math.min(160, Math.round(60000 * (taps.length - 1) / (n - taps[0])))); $('#rate').textContent = bpm + ' BPM' }
};
// Full brightness burns towards white, as it does on the real panels
const tint = (i, v) => { const hot = v ** 6, d = px.data; d[i] = v * 255; d[i + 1] = v * 40 + hot * 48; d[i + 2] = v * 28 + hot * 14 };
function wallPixels(now) {
  const t = now / 1000, ph = ((now - beat0) / (60000 / bpm) % 1 + 1) % 1, k = still ? .4 : (1 - ph) ** 2, f = FX[fx], tr = TRAILS[fx];
  if (tr) { const fade = tr(k, t); for (let i = 0; i < trail.length; i++) { tint(i * 4, trail[i]); trail[i] = trail[i] < .03 ? 0 : trail[i] * fade } }
  else for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) { const v = f(x, y, t, k, ph); tint(i, v) }
  sx.putImageData(px, 0, 0);
}
// As built: panels spaced out on the wall, each under a clear ribbed cover held by four bolts
const GAP = 22, EDGE = 14, SPAN = N + GAP * 3 + EDGE * 2, at = i => EDGE + i * (64 + GAP);
const masks = {};
function mask(c) { // everything that sits in front of the LEDs, c pixels to an LED
  if (masks[c]) return masks[c];
  const m = document.createElement('canvas'); m.width = m.height = SPAN * c; const g = m.getContext('2d');
  g.fillStyle = '#0d0202'; g.fillRect(0, 0, m.width, m.height);
  const o = c > 2 ? 1 : 0, h = c - (c > 5 ? 2 : c > 1 ? 1 : 0);
  for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
    const X = at(q), Y = at(r), upright = hash(r * 4 + q + 3) > .5;
    g.fillStyle = '#250807'; g.fillRect((X - 7) * c, (Y - 7) * c, 78 * c, 78 * c);
    g.clearRect(X * c, Y * c, 64 * c, 64 * c); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(X * c, Y * c, 64 * c, 64 * c);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) g.clearRect((X + x) * c + o, (Y + y) * c + o, h, h);
    for (let k = -7; k < 71; k += 4) { // ribs
      const bar = (from, wide, fill) => { g.fillStyle = fill; upright ? g.fillRect((X + k + from) * c, (Y - 7) * c, wide * c, 78 * c) : g.fillRect((X - 7) * c, (Y + k + from) * c, 78 * c, wide * c) };
      bar(0, 1, 'rgba(0,0,0,.42)'); bar(2, .5, 'rgba(255,120,100,.10)');
    }
    for (const [u, v] of [[-3, -3], [67, -3], [-3, 67], [67, 67]]) { g.beginPath(); g.arc((X + u) * c, (Y + v) * c, 2.6 * c, 0, TAU); g.fillStyle = '#8d4a45'; g.fill(); g.beginPath(); g.arc((X + u) * c, (Y + v) * c, 1.1 * c, 0, TAU); g.fillStyle = '#1a0504'; g.fill() }
  }
  return masks[c] = m;
}
function wallDraw(c) {
  const st = getComputedStyle(c), w = Math.min(c.clientWidth - parseFloat(st.paddingLeft) * 2, c.clientHeight - parseFloat(st.paddingTop) * 2); if (w < 10) return;
  const cell = Math.max(2, Math.min(6, Math.round(w * Math.min(devicePixelRatio || 1, 2) / SPAN))), size = SPAN * cell;
  if (c.width !== size) c.width = c.height = size;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#1c0a09'; g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'lighter';
  for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) g.drawImage(src, q * 64, r * 64, 64, 64, at(q) * cell, at(r) * cell, 64 * cell, 64 * cell);
  g.globalCompositeOperation = 'source-over'; g.drawImage(mask(cell), 0, 0);
}

/* ---------- Running ---------- */
new IntersectionObserver(e => { heroSeen = e[0].isIntersecting }).observe(stage);
new IntersectionObserver(e => { wallSeen = e[0].isIntersecting; wallSoon = true }).observe($('#wall'));
const film = $('#stairs video');
let filmSeen = false;
function films() {
  const go = (v, on) => on && !still ? v.play().catch(() => { v.controls = true }) : v.pause();
  go(film, filmSeen);
}
new IntersectionObserver(e => { filmSeen = e[0].isIntersecting; films() }).observe(film);
const pauses = $$('.pause'), label = () => pauses.forEach(p => p.textContent = still ? 'Play motion' : 'Pause motion');
pauses.forEach(p => p.onclick = () => { still = !still; wallSoon = true; label(); films() });
label();

function frame(now) {
  requestAnimationFrame(frame);
  if (heroSeen) lampFrame(now);
  // With reduced motion the wall is a still that only changes when someone uses it
  if (wallSeen && (still ? wallSoon : now - last > 32)) { last = now; wallSoon = false; if (still && TRAILS[fx]) for (let i = 0; i < 8; i++) TRAILS[fx](.4, now / 1000 + i / 30); wallPixels(now); wallDraw($('#wall')) }
}
new ResizeObserver(() => { layout(); plans(); wallSoon = true }).observe(stage);
layout(); plans(); requestAnimationFrame(frame);
