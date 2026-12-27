'use strict'; // keeps the functions in this block from replacing the ones in site.js that share a name
/* ---------- Stairs ----------
   A small 3D model of the installation, drawn as flat shaded faces sorted back to front.
   Lighting follows the footage: the lasers hold steady, warm light breaks through the fabric in
   irregular bursts, and between bursts everything falls back to blue. Uses $, CALM, still and TAU from site.js. */
{
const cv = $('#well'), g = cv.getContext('2d'), box = $('#wellbox'), TOP = 6.4;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l) };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mid = p => p.reduce((s, q) => add(s, q, 1 / p.length), [0, 0, 0]);
const spin = (x, z, s) => [[x, z], [z, -x], [-x, -z], [-z, x]][s % 4]; // quarter turns round the well

// Staircase: flights of seven steps round a square well, with a landing on every corner
const solid = [], rails = [];
{
  const IN = 1, OUT = 1.85, RISE = .78, N = 7, P = (x, y, z, s) => { const [a, b] = spin(x, z, s); return [a, y, b] };
  for (let s = 0; s < 8; s++) {
    const y0 = s * RISE;
    for (let i = 0; i < N; i++) {
      const x0 = -IN + i * 2 * IN / N, x1 = x0 + 2 * IN / N, y = y0 + (i + 1) * RISE / N, yb = y - RISE / N;
      solid.push([P(x0, y, IN, s), P(x1, y, IN, s), P(x1, y, OUT, s), P(x0, y, OUT, s)], [P(x0, yb, IN, s), P(x0, y, IN, s), P(x0, y, OUT, s), P(x0, yb, OUT, s)]);
      const xm = (x0 + x1) / 2; rails.push([P(xm, y, IN, s), P(xm, y + .42, IN, s), 1]);
    }
    const y = y0 + RISE; solid.push([P(IN, y, IN, s), P(OUT, y, IN, s), P(OUT, y, OUT, s), P(IN, y, OUT, s)]);
    for (let i = 0; i < 4; i++) { const f = i / 4, h = f + .25; rails.push([P(-IN + 2 * f, y0 + f * RISE + .48, IN, s), P(-IN + 2 * h, y0 + h * RISE + .48, IN, s), 3]) }
  }
}
// Fabric: a gathered column down the middle, and swags pulled out to the banister
const COLS = 48, ROWS = 24;
function cloth(t) {
  const out = [], sway = t;
  const col = (i, j) => { const a = i / COLS * TAU, f = j / ROWS, y = TOP - f * 5.7, r = .1 + .24 * Math.sin(f * 2.2) + .2 * f * f + (.03 + .07 * f) * Math.sin(a * 7 + f * 2.4) + .03 * Math.sin(a * 13 - f * 5);
    return [Math.cos(a) * r + Math.sin(y + sway * .7) * .05, y + Math.sin(a * 3 + 1) * .3 * f * f, Math.sin(a) * r + Math.cos(y * 1.3 + sway * .6) * .05] };
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) out.push([col(i, j), col(i + 1, j), col(i + 1, j + 1), col(i, j + 1)]);
  [[.75, 6.3, 4.1], [2.4, 6.1, 3.3], [3.9, 6.3, 2.5], [5.5, 5.4, 1.9], [1.6, 4.2, 1.2], [4.7, 3.6, .9]].forEach(([a, y0, y1], n) => {
    const S = 20, B = 9, side = [-Math.sin(a), 0, Math.cos(a)];
    const p = (i, j) => { const f = i / S, w = j / B - .5, r = .1 + f * .95 + Math.sin(j * 2.1 + f * 2) * .045; return add([Math.cos(a) * r, y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * (.75 + w * .7) + Math.sin(f * 5 + sway * .8 + n) * .03, Math.sin(a) * r], side, w * (.3 + Math.sin(f * 2.6) * .75)) };
    for (let i = 0; i < S; i++) for (let j = 0; j < B; j++) out.push([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]);
  });
  return out;
}

// Laser: from a fitting at the top, then mirror to mirror down the well
const START = { a: .35, y: 6.5 }, REACH = 2.7;
const mirrors = [{ a: 3.3, y: 5.5 }, { a: .1, y: 4.3 }, { a: 2.75, y: 3.3 }, { a: 5.9, y: 2.2 }, { a: 3.5, y: 1.1 }];
const where = m => [Math.cos(m.a) * REACH, m.y, Math.sin(m.a) * REACH];

// Storm: three warm lights inside the fabric. Bursts are kept at least 0.4s apart, to stay under three flashes a second.
const lights = [{ y: .9, v: .45, q: [] }, { y: 2.9, v: .3, q: [] }, { y: 4.9, v: .2, q: [] }], REST = [.42, .14, .06];
let next = 0, lastBurst = -1e4;
function burst(now, climb) {
  if (now - lastBurst < 400) return false;
  lastBurst = climb ? now + 1000 : now; // a climb is three flashes, so nothing else may start until it is over
  if (climb) lights.forEach((l, i) => l.q.push([now + i * 340, 1.25]));
  else { const i = Math.random() * 3 | 0; lights[i].q.push([now, .6 + Math.random() * .6]); if (Math.random() < .5) lights[(i + 1) % 3].q.push([now + 60, .5]) }
  return true;
}
function storm(now, dt) {
  if (!still && now > next) { burst(now); next = now + (Math.random() < .55 ? 420 + Math.random() * 500 : 1300 + Math.random() * 2200) }
  lights.forEach((l, i) => {
    let up = 0; l.q = l.q.filter(([at, v]) => at > now || (up = Math.max(up, v), false));
    l.v = up ? Math.max(l.v, up) : REST[i] + (l.v - REST[i]) * Math.exp(-dt / 260);
  });
}

let W = 0, H = 0, D = 1, S = 100, turn = .5, aim = .5, touched = false, seen = false, dirty = true, was = 0, clock = 0; // clock stops on Pause, so the cloth holds its shape
const TILT = .42, ct = Math.cos(TILT), st = Math.sin(TILT);
let cr = 1, sr = 0;
function view(p) { // world to screen, z is distance from the eye
  const x = p[0] * cr - p[2] * sr, z = p[0] * sr + p[2] * cr, y = p[1] - 3.25, v = y * ct - z * st, d = -(z * ct + y * st), k = 15 / (15 + d);
  return [W / 2 + x * S * k, H / 2 - v * S * k, d];
}
function size() {
  W = cv.clientWidth; H = cv.clientHeight; D = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * D; cv.height = H * D; S = Math.min(W / 5.9, H / 6.9); dirty = true;
}
function shade(p, fabric, path) {
  const c = mid(p), n = unit(cross(sub(p[1], p[0]), sub(p[3], p[0])));
  let warm = 0, violet = 0;
  for (const l of lights) { const to = [-c[0], l.y - c[1], -c[2]], d2 = dot(to, to), f = Math.abs(dot(n, unit(to))); warm += l.v * (fabric ? (.35 + .65 * f) * .95 / (.3 + d2 * .8) : (.12 + .88 * f) * .85 / (.4 + d2)) }
  for (let i = 1; i < path.length; i++) { const a = path[i - 1], ab = sub(path[i], a), k = Math.max(0, Math.min(1, dot(sub(c, a), ab) / dot(ab, ab))); violet += (fabric ? .02 : .04) / (.1 + len(sub(c, add(a, ab, k))) ** 2) }
  const sky = .35 + .65 * Math.abs(n[0] * .5 + n[1] * .7 + n[2] * .5), b = fabric ? 1 : .42;
  return `rgb(${16 * sky * b + 262 * warm + 80 * violet * b | 0},${22 * sky * b + 150 * warm + 60 * violet * b | 0},${112 * sky * b + 44 * warm + 210 * violet * b | 0})`;
}
function draw(t) {
  cr = Math.cos(turn); sr = Math.sin(turn);
  const path = [where(START), ...mirrors.map(where)], items = [];
  const face = (p, fabric) => { const q = p.map(view); items.push([q.reduce((s, v) => s + v[2], 0) / q.length, 0, q, shade(p, fabric, path)]) };
  solid.forEach(p => face(p, false)); cloth(t).forEach(p => face(p, true));
  for (const [a, b, w] of rails) { const p = view(a), q = view(b), m = mid([a, b]); let v = 0; for (const l of lights) v += l.v / (.5 + dot(sub(m, [0, l.y, 0]), sub(m, [0, l.y, 0]))); items.push([(p[2] + q[2]) / 2 - .02, 1, [p, q], `rgb(${34 + 230 * v | 0},${30 + 140 * v | 0},${70 + 50 * v | 0})`, w]) }
  for (let i = 1; i < path.length; i++) for (let k = 0; k < 22; k++) { const p = view(add(path[i - 1], sub(path[i], path[i - 1]), k / 22)), q = view(add(path[i - 1], sub(path[i], path[i - 1]), (k + 1) / 22)); items.push([(p[2] + q[2]) / 2, 2, [p, q], 1 - (i - 1) * .11]) }
  mirrors.forEach((m, i) => { // each mirror faces halfway between the beam coming in and the beam going out
    const c = path[i + 1], n = unit(add(unit(sub(path[i], c)), i + 2 < path.length ? unit(sub(path[i + 2], c)) : [0, 1, 0])), u = unit(cross(n, [0, 1, .01])), v = cross(n, u);
    const q = [[-.2, -.16], [.05, -.24], [.24, -.08], [.17, .2], [-.1, .22]].map(([a, b]) => view(add(add(c, u, a), v, b))); items.push([view(c)[2] + .1, 3, q, '#8fa4ff']);
  });
  { const [x, y, z] = path[0], r = .16; [[[0, 1], [1, 1]], [[1, 1], [1, 0]], [[1, 0], [0, 0]], [[0, 0], [0, 1]]].forEach(([p, q]) => { const c = ([u, v], h) => [x + (u - .5) * r * 2, y + h, z + (v - .5) * r * 2]; face([c(p, -r), c(q, -r), c(q, r), c(p, r)], false) }) }
  items.sort((a, b) => b[0] - a[0]);

  g.setTransform(D, 0, 0, D, 0, 0); g.globalCompositeOperation = 'source-over';
  const haze = g.createRadialGradient(W / 2, H * .4, 0, W / 2, H * .4, Math.max(W, H) * .7); haze.addColorStop(0, '#0b0d3a'); haze.addColorStop(1, '#020208'); g.fillStyle = haze; g.fillRect(0, 0, W, H);
  g.lineJoin = 'round';
  const px = S / 100, line = (q, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(q[0][0], q[0][1]); g.lineTo(q[1][0], q[1][1]); g.stroke() };
  for (const [, kind, q, c, w] of items) {
    if (kind === 1) { g.lineCap = 'butt'; line(q, c, w * px) }
    else if (kind === 2) { g.globalCompositeOperation = 'lighter'; g.lineCap = 'butt'; line(q, `rgba(70,60,255,${.3 * c})`, 13 * px); line(q, `rgba(130,110,255,${.7 * c})`, 5 * px); line(q, `rgba(255,250,255,${c})`, 1.8 * px); g.globalCompositeOperation = 'source-over' }
    else { g.fillStyle = g.strokeStyle = c; g.lineWidth = .7; g.beginPath(); q.forEach((v, i) => i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])); g.closePath(); g.fill(); g.stroke() }
  }
  // Light in the haze, over everything
  g.globalCompositeOperation = 'lighter';
  const glow = (p, r, c, a) => { const [x, y] = view(p), h = g.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, `rgba(${c},${a})`); h.addColorStop(1, `rgba(${c},0)`); g.fillStyle = h; g.fillRect(x - r, y - r, r * 2, r * 2) };
  lights.forEach(l => glow([0, l.y, 0], S * 2.1, '255,150,50', Math.min(.34, l.v * .24)));
  path.forEach((p, i) => glow(p, S * (i ? .5 : .8), '110,90,255', .75));
  handles.forEach((e, i) => { const [x, y] = view(path[i + 1]); e.style.transform = `translate(${x}px,${y}px)` });
}

// Mirrors are real buttons laid over the drawing, so they work by mouse, touch and keyboard
const handles = mirrors.map((m, i) => {
  const e = document.createElement('button'); e.className = 'mirror'; e.setAttribute('aria-label', `Mirror ${i + 1} of ${mirrors.length}. Drag, or use the arrow keys`); box.append(e);
  const move = (dx, dy) => { // screen distance to a slide round the wall and up or down it
    const a = m.a + turn; let k = -Math.sin(a) * REACH * S; if (Math.abs(k) < S) k = k < 0 ? -S : S;
    m.a += dx / k; m.y = Math.max(.2, Math.min(6.4, m.y - dy / (S * ct))); touched = true; aim = turn; dirty = true };
  let on = null;
  e.onpointerdown = v => { on = [v.clientX, v.clientY]; e.setPointerCapture(v.pointerId) };
  e.onpointermove = v => { if (on) { move(v.clientX - on[0], v.clientY - on[1]); on = [v.clientX, v.clientY] } };
  e.onpointerup = e.onpointercancel = () => on = null;
  e.onkeydown = v => { const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[v.key]; if (d) { v.preventDefault(); move(...d) } };
  return e;
});
let grab = null;
cv.onpointerdown = e => { grab = e.clientX; cv.setPointerCapture(e.pointerId) };
cv.onpointermove = e => { if (grab === null) return; aim -= (e.clientX - grab) / 170; grab = e.clientX; touched = true; dirty = true };
cv.onpointerup = cv.onpointercancel = () => grab = null;
$$('#walk button[data-turn]').forEach(e => e.onclick = () => { aim += +e.dataset.turn; touched = true; dirty = true });
$('#climb').onclick = () => { const now = performance.now(); if (burst(now, true)) next = now + 1800; dirty = true };

function frame(now) {
  requestAnimationFrame(frame);
  const dt = now - was; if (!seen || dt < 30) return; was = now;
  if (!still) clock += Math.min(dt, 100);
  if (!touched && !still) aim = .5 + Math.sin(clock / 7000) * .3;
  const gap = aim - turn; turn = CALM || Math.abs(gap) < .001 ? aim : turn + gap * .16;
  const busy = lights.some((l, i) => l.q.length || Math.abs(l.v - REST[i]) > .01);
  storm(now, Math.min(dt, 100));
  if (still && !dirty && !busy && gap === 0) return; // paused: only redraw when someone does something
  dirty = false; draw(clock / 1000);
}
new IntersectionObserver(e => { seen = e[0].isIntersecting; dirty = true }).observe(cv);
new ResizeObserver(size).observe(cv); size(); requestAnimationFrame(frame);
}
