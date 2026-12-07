// Riged · Run share-card engine. Every style draws on a canvas so it can be saved as a PNG or recorded as a video.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = t => 1 - Math.pow(1 - clamp(t), 3);

export const FONTS = [['Anton', '400'], ['Bebas Neue', '400'], ['Archivo Black', '400'], ['Instrument Serif', '400'], ['Instrument Serif', 'italic 400'], ['Press Start 2P', '400'], ['Space Grotesk', '700'], ['Oswald', '700'], ['DM Serif Display', '400'], ['Permanent Marker', '400'], ['VT323', '400'], ['Geist', '400'], ['Geist', '600'], ['Geist', '700'], ['Geist Mono', '500']];

export const FORMATS = { story: { W: 1080, H: 1920, label: 'Story 9:16' }, post: { W: 1080, H: 1350, label: 'Post 4:5' }, square: { W: 1080, H: 1080, label: 'Square 1:1' } };

/* ---------- helpers ---------- */
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hexA(h, a) { if (!h || h[0] !== '#') return h; let s = h.slice(1); if (s.length === 3) s = s.split('').map(x => x + x).join(''); const n = parseInt(s, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
function font(c, o) { c.font = `${o.i ? 'italic ' : ''}${o.w || 400} ${Math.max(1, o.s)}px ${o.f ? `"${o.f}"` : '"Geist"'}, system-ui, sans-serif`; if ('letterSpacing' in c) c.letterSpacing = (o.ls || 0) + 'px'; }
function tw(c, s, o) { c.save(); font(c, o); const w = c.measureText(String(s)).width; c.restore(); return w; }
function tx(c, s, x, y, o = {}) {
  s = String(s); if (!s) return 0; c.save(); let oo = o; font(c, oo);
  if (o.mw) { let sz = o.s; while (sz > 6 && c.measureText(s).width > o.mw) { sz *= 0.95; oo = { ...o, s: sz }; font(c, oo); } }
  c.fillStyle = o.c || '#fff'; c.textAlign = o.a || 'left'; c.textBaseline = o.b || 'alphabetic';
  if (o.al != null) c.globalAlpha *= o.al;
  if (o.sh) { c.shadowColor = o.sh; c.shadowBlur = o.sb || 20; }
  if (o.stroke) { c.lineWidth = o.lw || 2; c.strokeStyle = o.stroke; c.lineJoin = 'round'; c.strokeText(s, x, y); } else c.fillText(s, x, y);
  const w = c.measureText(s).width; c.restore(); return w;
}
function vu(c, v, un, x, y, o) {
  const us = o.us || o.s * 0.38, uo = { ...o, s: us, f: o.uf || o.f, w: o.uw || o.w, ls: 0 };
  let big = o; const w0 = tw(c, v, o) + (un ? tw(c, ' ' + un, uo) : 0);
  if (o.mw && w0 > o.mw) { const k = o.mw / w0; big = { ...o, s: o.s * k }; uo.s = us * k; }
  const w1 = tw(c, v, big), w2 = un ? tw(c, ' ' + un, uo) : 0, W = w1 + w2;
  const sx = o.a === 'center' ? x - W / 2 : o.a === 'right' ? x - W : x;
  tx(c, v, sx, y, { ...big, a: 'left', mw: 0 }); if (un) tx(c, ' ' + un, sx + w1, y, { ...uo, a: 'left', c: o.uc || o.c });
  return W;
}
function rr(c, x, y, w, h, r) { c.beginPath(); r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function box(c, x, y, w, h, r, f, s, lw) { rr(c, x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.lineWidth = lw || 2; c.strokeStyle = s; c.stroke(); } }
function lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function fillAll(c, T, f) { c.fillStyle = f; c.fillRect(0, 0, T.W, T.H); }
function line(c, x0, y0, x1, y1, col, lw, dash) { c.save(); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = col; c.lineWidth = lw || 2; if (dash) c.setLineDash(dash); c.stroke(); c.restore(); }
function dot(c, x, y, r, f, s) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = f; c.fill(); if (s) { c.lineWidth = Math.max(1, r * 0.45); c.strokeStyle = s; c.stroke(); } }
function blob(c, x, y, r, col) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
function cover(c, img, x, y, w, h) { const r = Math.max(w / img.width, h / img.height), iw = img.width * r, ih = img.height * r; c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
function wrap(c, text, x, y, mw, lh, o) { const words = String(text).split(' '); let ln = '', yy = y; words.forEach(w => { const t = ln ? ln + ' ' + w : w; if (tw(c, t, o) > mw && ln) { tx(c, ln, x, yy, o); ln = w; yy += lh; } else ln = t; }); tx(c, ln, x, yy, o); return yy + lh; }
function fitPts(pts, x, y, w, h) { let mx = 1e9, my = 1e9, Mx = -1e9, My = -1e9; for (const p of pts) { mx = Math.min(mx, p[0]); my = Math.min(my, p[1]); Mx = Math.max(Mx, p[0]); My = Math.max(My, p[1]); } const sw = (Mx - mx) || 1, sh = (My - my) || 1, k = Math.min(w / sw, h / sh), ox = x + (w - sw * k) / 2, oy = y + (h - sh * k) / 2; return pts.map(p => [ox + (p[0] - mx) * k, oy + (p[1] - my) * k]); }
function pathTo(c, P, q) { const f = clamp(q) * (P.length - 1), n = Math.floor(f); c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let i = 1; i <= n; i++) c.lineTo(P[i][0], P[i][1]); let end = P[n]; if (n < P.length - 1) { const a = P[n], b = P[n + 1], t = f - n; end = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; c.lineTo(end[0], end[1]); } return end; }
function route(c, pts, x, y, w, h, o = {}) {
  if (!pts || pts.length < 2 || w <= 0 || h <= 0) return;
  const P = fitPts(pts, x, y, w, h), q = o.q == null ? 1 : o.q, lw = o.lw || 6;
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  if (o.ghost) { pathTo(c, P, 1); c.strokeStyle = o.ghost; c.lineWidth = lw; c.stroke(); }
  if (o.under) { pathTo(c, P, q); c.strokeStyle = o.under; c.lineWidth = lw + (o.uw || lw); c.stroke(); }
  if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = o.gb || 30; }
  if (o.dash) c.setLineDash(o.dash);
  const end = pathTo(c, P, q); c.strokeStyle = o.c || '#fff'; c.lineWidth = lw; c.stroke();
  c.setLineDash([]); c.shadowBlur = 0;
  if (o.dots !== false) { dot(c, P[0][0], P[0][1], lw * 1.05, o.sd || '#fff', o.c); dot(c, end[0], end[1], lw * (q < 1 ? 1.5 : 1.05), o.c, o.ed || '#fff'); }
  c.restore(); return P;
}
function area(c, arr, x, y, w, h, o = {}) {
  if (!arr || arr.length < 2) return; const n = arr.length, q = o.q == null ? 1 : o.q, mn = Math.min(...arr), mx = Math.max(...arr), r = (mx - mn) || 1;
  const X = i => x + i / (n - 1) * w, Y = v => y + h - ((v - mn) / r) * h * (o.k || 0.9) - h * (o.b || 0.05), m = Math.max(2, Math.ceil(n * clamp(q)));
  c.save(); c.beginPath(); c.moveTo(X(0), y + h); for (let i = 0; i < m; i++) c.lineTo(X(i), Y(arr[i])); c.lineTo(X(m - 1), y + h); c.closePath();
  if (o.fill) { c.fillStyle = o.fill; c.fill(); }
  c.beginPath(); for (let i = 0; i < m; i++) i ? c.lineTo(X(i), Y(arr[i])) : c.moveTo(X(i), Y(arr[i]));
  if (o.c) { c.strokeStyle = o.c; c.lineWidth = o.lw || 4; c.lineJoin = 'round'; c.lineCap = 'round'; if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = 24; } c.stroke(); }
  c.restore();
}
function bars(c, vals, x, y, w, h, o = {}) {
  const n = vals.length; if (!n) return; const g = o.gap ?? 0.28, slot = w / n, bw = slot * (1 - g), mx = Math.max(...vals), mn = o.min ?? Math.min(...vals) * 0.85, q = o.q ?? 1;
  vals.forEach((v, i) => { const k = clamp(q * n * 1.2 - i); const bh = Math.max(6, ((v - mn) / ((mx - mn) || 1)) * h) * k; const bx = x + i * slot + (slot - bw) / 2; const col = o.cf ? o.cf(i, v) : o.c; box(c, bx, y + h - bh, bw, bh, o.r ? Math.min(o.r, bw / 2) : 0, col); });
}
function arcText(c, s, cx, cy, r, mid, o, inside) {
  s = String(s); c.save(); font(c, o); c.fillStyle = o.c; c.textAlign = 'center'; c.textBaseline = 'middle';
  const ws = [...s].map(ch => c.measureText(ch).width), tot = ws.reduce((a, b) => a + b, 0), span = tot / r; let a = inside ? mid + span / 2 : mid - span / 2;
  [...s].forEach((ch, i) => { const half = ws[i] / r / 2; a += inside ? -half : half; c.save(); c.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.rotate(a + (inside ? -Math.PI / 2 : Math.PI / 2)); c.fillText(ch, 0, 0); c.restore(); a += inside ? -half : half; });
  c.restore();
}
function heart(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s / 32, s / 32); c.beginPath(); c.moveTo(16, 29); c.bezierCurveTo(-6, 15, 2, -2, 16, 8); c.bezierCurveTo(30, -2, 38, 15, 16, 29); c.fillStyle = col; c.fill(); c.restore(); }
function mark(c, x, y, s, col, a = 'left') { tx(c, 'RIGED', x, y, { s, w: 700, c: col, ls: s * 0.18, a }); }
function pick(A, keys) { const m = {}; A.list.forEach(x => m[x.k] = x); const out = keys.map(k => m[k]).filter(Boolean); return out.length ? out : A.list.slice(0, keys.length); }
function first(A, n) { return A.list.slice(0, n); }
function stat(A, k) { return A.list.find(x => x.k === k); }
function distVal(A) { return A.show.dist ? A.dist : (A.list[0] ? A.list[0].v : A.dist); }
function distUnit(A) { return A.show.dist ? A.unit : (A.list[0] ? A.list[0].u : A.unit); }

/* ---------- run data ---------- */
export function parseTime(s) { const p = String(s || '').trim().split(':').map(x => parseFloat(x) || 0); if (!p.length) return 0; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 60; }
export function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`; }
export function fmtPace(sec) { if (!isFinite(sec) || sec <= 0) return '—'; sec = Math.round(sec); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }

function genRoute(seed, shape) {
  const r = rng(seed * 9973 + 17), N = 160;
  if (shape === 'loop') { const h = [1, 2, 3, 4, 5, 6].map(j => [r() * 0.32 / j, r() * TAU]), sx = 0.8 + r() * 0.5; return Array.from({ length: N + 1 }, (_, i) => { const t = i / N * TAU; let rad = 1; h.forEach(([a, ph], j) => rad += a * Math.sin((j + 1) * t + ph)); return [Math.cos(t) * rad * sx, Math.sin(t) * rad]; }); }
  const h = [1, 2, 3, 5].map(j => [(r() - 0.5) * 2.2 / j, r() * TAU]), base = r() * TAU; let x = 0, y = 0; const out = [[0, 0]];
  for (let i = 1; i <= N; i++) { const t = i / N; let ang = base; h.forEach(([a, ph], j) => ang += a * Math.sin((j + 1) * t * TAU + ph)); x += Math.cos(ang); y += Math.sin(ang); out.push([x, y]); }
  if (shape === 'out') { const back = out.slice().reverse().map((p, i, arr) => { const q = arr[Math.min(i + 1, arr.length - 1)], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1; return [p[0] - dy / L * 2.2, p[1] + dx / L * 2.2]; }); return out.concat(back); }
  return out;
}
function oval() { const pts = [], R = 0.37, L = 0.85; for (let i = 0; i <= 120; i++) { const t = i / 120, s = t * (2 * L + 2 * Math.PI * R); let p; if (s < L) p = [-L / 2 + s, R]; else if (s < L + Math.PI * R) { const a = Math.PI / 2 - (s - L) / R; p = [L / 2 + Math.cos(a) * R, Math.sin(a) * R]; } else if (s < 2 * L + Math.PI * R) p = [L / 2 - (s - L - Math.PI * R), -R]; else { const a = -Math.PI / 2 - (s - 2 * L - Math.PI * R) / R; p = [-L / 2 + Math.cos(a) * R, Math.sin(a) * R]; } pts.push(p); } return pts; }

export function buildRun(inp, gpx) {
  const mi = inp.unit === 'mi', distN = Math.max(0, parseFloat(inp.dist) || 0), sec = parseTime(inp.time), r = rng((inp.seed || 1) * 31 + 7);
  const paceAuto = distN > 0 && sec > 0 ? sec / distN : 0, paceSec = inp.pace ? parseTime(inp.pace) : paceAuto;
  const indoor = inp.mode === 'indoor';
  const route = gpx && !indoor ? gpx.pts : indoor ? oval() : genRoute(inp.seed || 1, inp.shape || 'loop');
  let prof;
  if (gpx && gpx.ele && gpx.ele.length > 4 && !indoor) prof = gpx.ele; else if (indoor) prof = Array.from({ length: 80 }, (_, i) => Math.floor(i / 14) % 2 ? 1 + (i % 14 < 7 ? 1 : 0.5) : 0.3); else { const h = [1, 2, 4, 7].map(j => [r() / j, r() * TAU]); prof = Array.from({ length: 90 }, (_, i) => { const t = i / 89; let v = 0; h.forEach(([a, ph], j) => v += a * Math.sin((j + 1) * t * TAU * 0.7 + ph)); return v; }); }
  const ns = Math.max(1, Math.min(30, Math.floor(distN) || 1)); let splits = Array.from({ length: ns }, (_, i) => 1 + 0.035 * Math.sin(i * 1.7 + r() * 6) + 0.025 * (r() - 0.5) - 0.02 * (i / Math.max(1, ns - 1) - 0.5));
  const mean = splits.reduce((a, b) => a + b, 0) / ns; splits = splits.map(s => s / mean * (paceSec || 300));
  const hrN = parseFloat(inp.hr) || 0; let hrs = Array.from({ length: 90 }, (_, i) => 0.86 + 0.14 * (1 - Math.exp(-i / 12)) + 0.025 * Math.sin(i / 4 + r() * 3) + 0.012 * (r() - 0.5));
  const hm = hrs.reduce((a, b) => a + b, 0) / hrs.length; hrs = hrs.map(v => v / hm * (hrN || 150));
  const d = inp.date ? new Date(inp.date + 'T12:00:00') : new Date();
  return {
    mode: inp.mode, indoor, unitSys: inp.unit, distN, sec, paceSec, unit: mi ? 'mi' : 'km', unitL: mi ? (distN === 1 ? 'Mile' : 'Miles') : (distN === 1 ? 'Kilometer' : 'Kilometers'), paceU: mi ? '/mi' : '/km',
    cadN: parseFloat(inp.cad) || 0, hrN, elevN: parseFloat(inp.elev) || 0, elevU: mi ? 'ft' : 'm', calN: parseFloat(inp.cal) || 0,
    title: inp.title || (indoor ? 'Treadmill Run' : 'Morning Run'), place: inp.place || '', dateObj: d,
    date: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
    dateShort: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase(),
    modeL: indoor ? 'Indoor run' : 'Outdoor run', show: inp.show || {}, route, prof, splits, hrs,
    lapsN: Math.round(distN * (mi ? 1.609344 : 1) / 0.4)
  };
}

export function animate(D, p) {
  const n = p >= 1 ? 1 : ease((p - 0.08) / 0.72), q = p >= 1 ? 1 : ease((p - 0.04) / 0.8), al = p >= 1 ? 1 : clamp(p / 0.18);
  const A = { ...D, q, al, n };
  A.dist = (D.distN * n).toFixed(2); A.time = fmtTime(D.sec * n); A.pace = fmtPace(D.paceSec);
  A.cad = D.cadN ? String(Math.round(D.cadN * n)) : ''; A.hr = D.hrN ? String(Math.round(D.hrN * n)) : ''; A.elev = D.elevN ? String(Math.round(D.elevN * n)) : ''; A.cal = D.calN ? Math.round(D.calN * n).toLocaleString('en-US') : '';
  A.laps = String(Math.round(D.lapsN * n));
  const all = [
    { k: 'dist', l: 'Distance', v: A.dist, u: D.unit, ok: D.distN > 0 },
    { k: 'pace', l: 'Avg Pace', v: A.pace, u: D.paceU, ok: D.paceSec > 0 },
    { k: 'time', l: 'Time', v: A.time, u: '', ok: D.sec > 0 },
    { k: 'elev', l: D.indoor ? 'Climb' : 'Elev Gain', v: A.elev, u: D.elevU, ok: D.elevN > 0 },
    { k: 'hr', l: 'Avg HR', v: A.hr, u: 'bpm', ok: D.hrN > 0 },
    { k: 'cad', l: 'Cadence', v: A.cad, u: 'spm', ok: D.cadN > 0 },
    { k: 'cal', l: 'Calories', v: A.cal, u: 'kcal', ok: D.calN > 0 }
  ];
  A.list = all.filter(x => x.ok && D.show[x.k] !== false);
  if (!A.list.length) A.list = [all[0]];
  A.splitStr = D.splits.map(fmtPace);
  return A;
}

/* ---------- render pipeline ---------- */
export function render(c, st, A, T) {
  c.save(); c.clearRect(0, 0, T.W, T.H);
  if (T.bg === 'photo' && T.photo) { cover(c, T.photo, 0, 0, T.W, T.H); (st.scrim || defScrim)(c, T); }
  else if (T.bg !== 'clear') st.bg(c, T);
  c.globalAlpha = A.al; st.draw(c, A, T); c.restore();
}
function defScrim(c, T) { const d = T.inkDark, z = d ? '255,255,255' : '0,0,0'; c.fillStyle = lin(c, 0, 0, 0, T.H, [[0, `rgba(${z},0.38)`], [0.3, `rgba(${z},0)`], [0.55, `rgba(${z},0.04)`], [1, `rgba(${z},0.62)`]]); c.fillRect(0, 0, T.W, T.H); }
function dark(c, T, a, b) { fillAll(c, T, lin(c, 0, 0, T.W * 0.3, T.H, [[0, a], [1, b]])); }

/* ---------- 36 styles ---------- */
export const STYLES = [
  { id: 'classic', name: 'Classic Stack', tags: ['minimal'], acc: '#FF5A1F', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#24272E', '#0B0C0F'),
    draw(c, A, T) { const { W, H, k } = T, L = first(A, 3), bh = 200 * k, rh = Math.min(420 * k, H * 0.24); let y = (H - (rh + 70 * k + L.length * bh)) / 2;
      route(c, A.route, W / 2 - 280 * k, y, 560 * k, rh, { c: T.acc, lw: 11 * k, q: A.q }); y += rh + 70 * k;
      L.forEach(m => { tx(c, m.l, W / 2, y + 40 * k, { s: 36 * k, w: 500, c: T.sub, a: 'center' }); vu(c, m.v, m.u, W / 2, y + 150 * k, { s: 112 * k, w: 700, c: T.ink, a: 'center' }); y += bh; });
      mark(c, W / 2, y + 30 * k, 26 * k, T.sub, 'center'); } },

  { id: 'routehero', name: 'Route Hero', tags: ['minimal', 'data'], acc: '#3B93FF', ink: '#FFFFFF', bg: (c, T) => { dark(c, T, '#0E1A2B', '#050A12'); blob(c, T.W * 0.5, T.H * 0.38, T.W * 0.7, hexA('#2A63C1', 0.35)); },
    draw(c, A, T) { const { W, H, k } = T, m = 90;
      tx(c, A.date.toUpperCase(), m, H * 0.075, { f: 'Geist Mono', s: 28 * k, w: 500, c: T.sub, ls: 3 }); tx(c, A.title, m, H * 0.075 + 76 * k, { s: 64 * k, w: 700, c: T.ink, mw: W - 2 * m });
      route(c, A.route, m, H * 0.17, W - 2 * m, H * 0.52, { c: T.acc, lw: 14 * k, q: A.q, glow: T.acc, gb: 24 * k });
      const L = first(A, 3), cw = (W - 2 * m) / L.length; L.forEach((s, i) => { const x = m + i * cw; tx(c, s.l.toUpperCase(), x, H - 250 * k, { f: 'Geist Mono', s: 26 * k, w: 500, c: T.sub, ls: 2 }); vu(c, s.v, s.u, x, H - 165 * k, { s: 76 * k, w: 700, c: T.ink, mw: cw - 20 }); });
      line(c, m, H - 320 * k, W - m, H - 320 * k, hexA(T.ink === '#FFFFFF' ? '#FFFFFF' : '#000000', 0.2), 2); } },

  { id: 'trio', name: 'Minimal Trio', tags: ['minimal'], acc: '#FFD23F', ink: '#FFFFFF', bg: (c, T) => { dark(c, T, '#3A4A5C', '#141A22'); },
    draw(c, A, T) { const { W, H, k } = T, m = 80, L = first(A, 3), cw = (W - 2 * m) / L.length, y = H - 150 * k;
      route(c, A.route, W * 0.2, H * 0.18, W * 0.6, H * 0.4, { c: T.ink, lw: 7 * k, q: A.q, dots: false });
      tx(c, A.title, m, y - 210 * k, { s: 52 * k, w: 600, c: T.ink, mw: W - 2 * m }); tx(c, [A.date, A.place].filter(Boolean).join(' · '), m, y - 160 * k, { s: 30 * k, c: T.sub });
      L.forEach((s, i) => { const x = m + i * cw; if (i) line(c, x - 20, y - 90 * k, x - 20, y + 10 * k, T.sub, 2); tx(c, s.l, x, y - 60 * k, { s: 28 * k, c: T.sub }); vu(c, s.v, s.u, x, y + 10 * k, { s: 66 * k, w: 700, c: T.ink, mw: cw - 40 }); });
      box(c, m, y + 50 * k, 90 * k, 8 * k, 4, T.acc); } },

  { id: 'bignum', name: 'Big Number', tags: ['bold'], acc: '#D7FF3A', ink: '#FFFFFF', bg: (c, T) => fillAll(c, T, '#111111'),
    draw(c, A, T) { const { W, H, k } = T, m = 70;
      tx(c, A.date, m, 120 * k, { s: 34 * k, w: 500, c: T.sub }); tx(c, A.title, m, 175 * k, { s: 44 * k, w: 600, c: T.ink, mw: W * 0.55 });
      route(c, A.route, W - m - 300 * k, 70 * k, 300 * k, 300 * k, { c: T.acc, lw: 8 * k, q: A.q });
      const y = H - 300 * k; tx(c, distVal(A), m - 8, y, { f: 'Archivo Black', s: 340 * k, c: T.ink, mw: W - 2 * m + 16, ls: -8 });
      tx(c, A.show.dist ? A.unitL : A.list[0].l, m, y + 75 * k, { s: 54 * k, w: 500, c: T.sub });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3), cw = (W - 2 * m) / Math.max(1, L.length);
      L.forEach((s, i) => { vu(c, s.v, s.u === '/km' || s.u === '/mi' ? s.u : '', m + i * cw, y + 190 * k, { s: 56 * k, w: 700, c: T.ink, us: 26 * k, mw: cw - 20 }); tx(c, s.l, m + i * cw, y + 236 * k, { s: 28 * k, c: T.sub }); });} },

  { id: 'condensed', name: 'Condensed', tags: ['bold'], acc: '#FF3D2E', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#1A1A1A', '#000000'),
    draw(c, A, T) { const { W, H, k } = T, cy = H * 0.52;
      tx(c, A.title.toUpperCase(), W / 2, cy - 380 * k, { f: 'Oswald', w: 700, s: 54 * k, c: T.acc, a: 'center', ls: 6, mw: W - 160 });
      tx(c, distVal(A), W / 2, cy + 150 * k, { f: 'Anton', s: 470 * k, c: T.ink, a: 'center', mw: W - 100 });
      tx(c, (A.show.dist ? A.unitL : A.list[0].l).toUpperCase(), W / 2, cy + 240 * k, { f: 'Oswald', w: 700, s: 60 * k, c: T.ink, a: 'center', ls: 18 });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3), cw = (W - 160) / Math.max(1, L.length);
      L.forEach((s, i) => { const x = 80 + cw * i + cw / 2; tx(c, s.v, x, cy + 400 * k, { f: 'Anton', s: 84 * k, c: T.ink, a: 'center', mw: cw - 20 }); tx(c, (s.l + (s.u ? ' ' + s.u : '')).toUpperCase(), x, cy + 450 * k, { f: 'Oswald', w: 700, s: 26 * k, c: T.sub, a: 'center', ls: 3 }); });
      box(c, W / 2 - 60 * k, cy - 330 * k, 120 * k, 10 * k, 5, T.acc); } },

  { id: 'bib', name: 'Race Bib', tags: ['cards', 'playful'], acc: '#E9603A', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#2A63C1', '#173C86'),
    draw(c, A, T) { const { W, H, k } = T, w = 900, h = 760 * k, x = (W - w) / 2, y = (H - h) / 2;
      c.save(); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 40; c.shadowOffsetY = 16; box(c, x, y, w, h, 22, '#FFFFFF'); c.restore();
      c.save(); rr(c, x, y, w, h, 22); c.clip(); c.fillStyle = T.acc; c.fillRect(x, y, w, 150 * k); c.restore();
      [[x + 40, y + 40 * k], [x + w - 40, y + 40 * k], [x + 40, y + h - 40 * k], [x + w - 40, y + h - 40 * k]].forEach(([a, b]) => { dot(c, a, b, 12 * k, '#FFFFFF', '#CFC8C3'); });
      tx(c, A.title.toUpperCase(), W / 2, y + 96 * k, { f: 'Oswald', w: 700, s: 56 * k, c: '#FFFFFF', a: 'center', ls: 4, mw: w - 160 });
      tx(c, distVal(A), W / 2, y + 470 * k, { f: 'Anton', s: 330 * k, c: '#111418', a: 'center', mw: w - 120 });
      tx(c, (A.show.dist ? A.unit : A.list[0].l).toUpperCase(), W / 2, y + 530 * k, { f: 'Oswald', w: 700, s: 40 * k, c: '#5B606B', a: 'center', ls: 14 });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3), cw = (w - 120) / Math.max(1, L.length);
      L.forEach((s, i) => { const cx = x + 60 + cw * i + cw / 2; vu(c, s.v, s.u, cx, y + h - 110 * k, { f: 'Oswald', w: 700, s: 52 * k, c: '#111418', a: 'center', us: 24 * k, mw: cw - 16 }); tx(c, s.l.toUpperCase(), cx, y + h - 70 * k, { f: 'Geist Mono', s: 20 * k, c: '#5B606B', a: 'center', ls: 2 }); });
      tx(c, A.date.toUpperCase(), W / 2, y + h + 70 * k, { f: 'Geist Mono', s: 26 * k, c: T.ink, a: 'center', ls: 3 }); } },

  { id: 'receipt', name: 'Receipt', tags: ['cards', 'playful'], acc: '#111111', ink: '#FFFFFF', bg: (c, T) => fillAll(c, T, '#D9D2C7'),
    draw(c, A, T) { const { W, H, k } = T, rows = A.list.length, w = 700, lh = 62 * k, h = (560 + rows * 62) * k, x = (W - w) / 2, y = (H - h) / 2, M = 'Geist Mono', ink = '#1A1A1A';
      c.save(); c.translate(W / 2, H / 2); c.rotate(-0.03); c.translate(-W / 2, -H / 2);
      c.save(); c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = 30; c.shadowOffsetY = 12; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h); const z = 20; for (let i = 0; i <= w / z; i++) c.lineTo(x + w - i * z, y + h + (i % 2 ? 16 : 0)); c.lineTo(x, y); c.fillStyle = '#FBFAF6'; c.fill(); c.restore();
      let yy = y + 90 * k; tx(c, 'RIGED RUN CLUB', W / 2, yy, { f: M, w: 500, s: 40 * k, c: ink, a: 'center', ls: 4 }); yy += 50 * k;
      tx(c, A.title.toUpperCase(), W / 2, yy, { f: M, s: 28 * k, c: ink, a: 'center', mw: w - 80 }); yy += 40 * k; tx(c, A.date.toUpperCase(), W / 2, yy, { f: M, s: 24 * k, c: '#666', a: 'center' }); yy += 40 * k;
      line(c, x + 40, yy, x + w - 40, yy, ink, 2, [8, 8]); yy += 64 * k;
      A.list.forEach(s => { tx(c, s.l.toUpperCase(), x + 50, yy, { f: M, s: 30 * k, c: ink }); tx(c, (s.v + (s.u ? ' ' + s.u : '')).toUpperCase(), x + w - 50, yy, { f: M, w: 500, s: 30 * k, c: ink, a: 'right' }); yy += lh; });
      line(c, x + 40, yy - 20 * k, x + w - 40, yy - 20 * k, ink, 2, [8, 8]); yy += 40 * k;
      tx(c, 'TOTAL EFFORT', x + 50, yy, { f: M, w: 500, s: 38 * k, c: ink }); tx(c, 'PRICELESS', x + w - 50, yy, { f: M, w: 500, s: 38 * k, c: ink, a: 'right' }); yy += 60 * k;
      const r = rng(A.distN * 100 + 3); let bx = x + 120; while (bx < x + w - 120) { const bw = 2 + Math.floor(r() * 7); c.fillStyle = ink; c.fillRect(bx, yy, bw, 80 * k); bx += bw + 3 + Math.floor(r() * 6); } yy += 120 * k;
      tx(c, 'THANK YOU FOR RUNNING', W / 2, yy, { f: M, s: 24 * k, c: '#666', a: 'center', ls: 3 }); c.restore(); } },

  { id: 'polaroid', name: 'Polaroid', tags: ['cards', 'playful'], acc: '#E9603A', ink: '#FFFFFF', bg: (c, T) => fillAll(c, T, lin(c, 0, 0, 0, T.H, [[0, '#C8D6CF'], [1, '#8FA79B']])),
    draw(c, A, T) { const { W, H, k } = T, w = 820, ih = 740 * k, h = ih + 260 * k, x = (W - w) / 2, y = (H - h) / 2 - 20, iw = w - 70;
      c.save(); c.translate(W / 2, H / 2); c.rotate(0.035); c.translate(-W / 2, -H / 2);
      c.save(); c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = 40; c.shadowOffsetY = 14; c.fillStyle = '#FFFFFF'; c.fillRect(x, y, w, h); c.restore();
      c.save(); c.beginPath(); c.rect(x + 35, y + 35, iw, ih); c.clip(); if (T.photo && T.bg === 'photo') cover(c, T.photo, x + 35, y + 35, iw, ih); else { c.fillStyle = lin(c, x, y, x + iw, y + ih, [[0, '#2B3440'], [1, '#12171E']]); c.fillRect(x + 35, y + 35, iw, ih); }
      route(c, A.route, x + 100, y + 100, iw - 130, ih - 130, { c: T.acc, lw: 10 * k, q: A.q, under: 'rgba(255,255,255,0.9)', uw: 8 * k }); c.restore();
      tx(c, `${distVal(A)} ${distUnit(A)}` + (stat(A, 'time') ? ` in ${A.time}` : ''), W / 2, y + ih + 140 * k, { f: 'Permanent Marker', s: 66 * k, c: '#1F2329', a: 'center', mw: w - 80 });
      tx(c, [A.title, A.date].join(' · '), W / 2, y + ih + 205 * k, { f: 'Permanent Marker', s: 32 * k, c: '#5B606B', a: 'center', mw: w - 80 }); c.restore(); } },

  { id: 'neon', name: 'Neon Night', tags: ['bold', 'retro'], acc: '#00F0FF', ink: '#FFFFFF', bg: (c, T) => { fillAll(c, T, '#07031A'); c.save(); c.strokeStyle = 'rgba(160,90,255,0.12)'; c.lineWidth = 2; for (let x = 0; x < T.W; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, T.H); c.stroke(); } for (let y = 0; y < T.H; y += 60) { c.beginPath(); c.moveTo(0, y); c.lineTo(T.W, y); c.stroke(); } c.restore(); },
    draw(c, A, T) { const { W, H, k } = T, pink = '#FF2E97';
      route(c, A.route, 120, H * 0.1, W - 240, H * 0.42, { c: T.acc, lw: 10 * k, q: A.q, glow: T.acc, gb: 40, under: hexA(pink, 0.5), uw: 14 * k, sd: pink, ed: '#FFFFFF' });
      const y = H * 0.66; tx(c, distVal(A), W / 2, y, { s: 250 * k, w: 700, c: '#FFFFFF', a: 'center', sh: T.acc, sb: 40, mw: W - 120 });
      tx(c, (A.show.dist ? A.unitL : A.list[0].l).toUpperCase(), W / 2, y + 70 * k, { f: 'Geist Mono', s: 34 * k, c: pink, a: 'center', ls: 12, sh: pink, sb: 20 });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3), cw = (W - 160) / Math.max(1, L.length);
      L.forEach((s, i) => { const cx = 80 + cw * i + cw / 2; vu(c, s.v, s.u, cx, y + 230 * k, { s: 60 * k, w: 600, c: '#FFFFFF', a: 'center', sh: T.acc, sb: 18, us: 26 * k, mw: cw - 10 }); tx(c, s.l.toUpperCase(), cx, y + 280 * k, { f: 'Geist Mono', s: 22 * k, c: hexA(T.acc, 0.8), a: 'center', ls: 3 }); }); } },

  { id: 'glass', name: 'Frosted Glass', tags: ['minimal', 'cards'], acc: '#FFFFFF', ink: '#FFFFFF', bg: (c, T) => { fillAll(c, T, '#2B1E4F'); blob(c, T.W * 0.2, T.H * 0.25, 700, '#FF7A59'); blob(c, T.W * 0.9, T.H * 0.55, 700, '#5B6CFF'); blob(c, T.W * 0.3, T.H * 0.9, 600, '#21D4B4'); },
    draw(c, A, T) { const { W, H, k } = T, L = A.list.slice(0, 6), rows = Math.ceil(L.length / 2), h = (230 + rows * 150) * k, x = 60, w = W - 120, y = H - h - 70 * k;
      route(c, A.route, 140, H * 0.08, W - 280, y - H * 0.08 - 60, { c: '#FFFFFF', lw: 9 * k, q: A.q, glow: 'rgba(255,255,255,0.6)', gb: 20 });
      c.save(); rr(c, x, y, w, h, 44); c.clip(); if (T.bg === 'photo' && T.photo) { c.filter = 'blur(28px)'; cover(c, T.photo, 0, 0, W, H); c.filter = 'none'; } c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(x, y, w, h); c.restore(); box(c, x, y, w, h, 44, null, 'rgba(255,255,255,0.45)', 2);
      tx(c, A.title, x + 60, y + 100 * k, { s: 54 * k, w: 600, c: T.ink, mw: w - 120 }); tx(c, A.date, x + 60, y + 150 * k, { s: 28 * k, c: T.sub });
      L.forEach((s, i) => { const cx = x + 60 + (i % 2) * (w - 120) / 2, cy = y + 250 * k + Math.floor(i / 2) * 150 * k; tx(c, s.l, cx, cy, { s: 28 * k, c: T.sub }); vu(c, s.v, s.u, cx, cy + 70 * k, { s: 64 * k, w: 700, c: T.ink, mw: (w - 160) / 2 }); }); } },

  { id: 'grid', name: 'Dashboard', tags: ['data', 'cards'], acc: '#2A63C1', ink: '#14161A', bg: (c, T) => fillAll(c, T, '#F3F1EC'),
    draw(c, A, T) { const { W, H, k } = T, m = 60, gap = 20, L = A.list, rows = Math.ceil(L.length / 2), th = 170 * k, tw2 = (W - 2 * m - gap) / 2;
      const gridH = rows * th + (rows - 1) * gap, head = 150 * k, rh = Math.max(200, H - 2 * m - head - gridH - gap * 2 - 40 * k); let y = (H - (head + rh + gap + gridH)) / 2;
      box(c, m, y, W - 2 * m, head - 20, 28, '#14161A'); tx(c, A.title, m + 40, y + 62 * k, { s: 44 * k, w: 700, c: '#FFFFFF', mw: W - 2 * m - 340 }); tx(c, A.date, m + 40, y + 104 * k, { s: 26 * k, c: 'rgba(255,255,255,0.7)' }); tx(c, A.modeL.toUpperCase(), W - m - 40, y + 70 * k, { f: 'Geist Mono', s: 22 * k, c: T.acc === '#2A63C1' ? '#8FB4F0' : T.acc, a: 'right', ls: 2 }); y += head;
      box(c, m, y, W - 2 * m, rh, 28, '#FFFFFF'); route(c, A.route, m + 50, y + 40, W - 2 * m - 100, rh - 80, { c: T.acc, lw: 9 * k, q: A.q }); y += rh + gap;
      L.forEach((s, i) => { const x = m + (i % 2) * (tw2 + gap), yy = y + Math.floor(i / 2) * (th + gap), full = i === L.length - 1 && L.length % 2, ww = full ? W - 2 * m : tw2; box(c, x, yy, ww, th, 24, i === 0 ? T.acc : '#FFFFFF'); const f = i === 0 ? '#FFFFFF' : '#14161A'; tx(c, s.l.toUpperCase(), x + 32, yy + 50 * k, { f: 'Geist Mono', s: 22 * k, c: i === 0 ? 'rgba(255,255,255,0.8)' : '#5B606B', ls: 2 }); vu(c, s.v, s.u, x + 32, yy + 130 * k, { s: 68 * k, w: 700, c: f, mw: ww - 64 }); }); } },

  { id: 'profile', name: 'Elevation', tags: ['data'], acc: '#F4A259', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#3A506B', '#1B2838'),
    draw(c, A, T) { const { W, H, k } = T, m = 80;
      tx(c, A.title, m, H * 0.1, { s: 58 * k, w: 700, c: T.ink, mw: W - 2 * m }); tx(c, A.date, m, H * 0.1 + 54 * k, { s: 30 * k, c: T.sub });
      const e = stat(A, 'elev'); tx(c, (A.indoor ? 'CLIMB' : 'ELEVATION GAIN'), m, H * 0.33, { f: 'Geist Mono', s: 28 * k, c: T.acc, ls: 4 });
      vu(c, e ? '+' + e.v : distVal(A), e ? e.u : distUnit(A), m, H * 0.33 + 190 * k, { s: 200 * k, w: 700, c: T.ink, us: 70 * k, mw: W - 2 * m });
      const L = A.list.filter(x => x.k !== 'elev').slice(0, 3), cw = (W - 2 * m) / Math.max(1, L.length);
      L.forEach((s, i) => { tx(c, s.l, m + i * cw, H * 0.33 + 280 * k, { s: 26 * k, c: T.sub }); vu(c, s.v, s.u, m + i * cw, H * 0.33 + 340 * k, { s: 48 * k, w: 700, c: T.ink, mw: cw - 16 }); });
      const top = H * 0.62; area(c, A.prof, 0, top, W, H - top, { q: A.q, c: T.acc, lw: 6 * k, fill: lin(c, 0, top, 0, H, [[0, hexA(T.acc, 0.55)], [1, hexA(T.acc, 0.02)]]), k: 0.7, b: 0.12 }); } },

  { id: 'splits', name: 'Splits', tags: ['data'], acc: '#E9603A', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#1F2329', '#0E1013'),
    draw(c, A, T) { const { W, H, k } = T, m = 80, S = A.splits, sp = S.map(s => 1 / s), fast = S.indexOf(Math.min(...S));
      tx(c, 'SPLITS', m, H * 0.09, { f: 'Geist Mono', s: 30 * k, c: T.acc, ls: 6 }); tx(c, A.title, m, H * 0.09 + 70 * k, { s: 60 * k, w: 700, c: T.ink, mw: W - 2 * m });
      const L = first(A, 3), cw = (W - 2 * m) / L.length; L.forEach((s, i) => { tx(c, s.l, m + i * cw, H * 0.09 + 150 * k, { s: 28 * k, c: T.sub }); vu(c, s.v, s.u, m + i * cw, H * 0.09 + 215 * k, { s: 56 * k, w: 700, c: T.ink, mw: cw - 16 }); });
      const top = H * 0.09 + 300 * k, bh = H - top - 160 * k; bars(c, sp, m, top, W - 2 * m, bh, { q: A.q, r: 10, gap: S.length > 15 ? 0.25 : 0.32, cf: i => i === fast ? T.acc : hexA(T.ink, 0.3) });
      if (S.length <= 15) S.forEach((s, i) => { const slot = (W - 2 * m) / S.length, x = m + slot * i + slot / 2; tx(c, String(i + 1), x, H - 110 * k, { f: 'Geist Mono', s: 24 * k, c: T.sub, a: 'center' }); if (S.length <= 10) tx(c, A.splitStr[i], x, H - 70 * k, { f: 'Geist Mono', s: 24 * k, c: i === fast ? T.acc : T.ink, a: 'center' }); });
      else tx(c, 'Fastest split ' + A.splitStr[fast] + ' ' + A.paceU + ' · #' + (fast + 1), m, H - 80 * k, { f: 'Geist Mono', s: 28 * k, c: T.acc }); } },

  { id: 'heart', name: 'Heart Rate', tags: ['data'], acc: '#FF3B5C', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#2A0F17', '#120609'),
    draw(c, A, T) { const { W, H, k } = T, m = 80, hr = stat(A, 'hr');
      tx(c, A.title, m, H * 0.1, { s: 58 * k, w: 700, c: T.ink, mw: W - 2 * m }); tx(c, A.date, m, H * 0.1 + 54 * k, { s: 30 * k, c: T.sub });
      const cy = H * 0.34; heart(c, m, cy - 150 * k, 130 * k * (1 + 0.06 * Math.sin(A.q * 30)), T.acc);
      vu(c, hr ? hr.v : distVal(A), hr ? 'bpm' : distUnit(A), m + 160 * k, cy - 40 * k, { s: 180 * k, w: 700, c: T.ink, us: 54 * k, mw: W - 2 * m - 160 * k });
      tx(c, hr ? 'AVERAGE HEART RATE' : A.list[0].l.toUpperCase(), m, cy + 30 * k, { f: 'Geist Mono', s: 26 * k, c: T.acc, ls: 4 });
      const top = cy + 90 * k, ch = H * 0.3, zones = ['#4C9BE8', '#3FB950', '#F2C94C', '#F2994A', '#FF3B5C'];
      zones.forEach((z, i) => { c.fillStyle = hexA(z, 0.08 + i * 0.02); c.fillRect(m, top + ch - (i + 1) * ch / 5, W - 2 * m, ch / 5); });
      area(c, A.hrs, m, top, W - 2 * m, ch, { q: A.q, c: T.acc, lw: 5 * k, glow: T.acc, k: 0.8, b: 0.1 });
      const L = A.list.filter(x => x.k !== 'hr').slice(0, 3), cw = (W - 2 * m) / Math.max(1, L.length), yy = top + ch + 120 * k;
      L.forEach((s, i) => { tx(c, s.l, m + i * cw, yy, { s: 26 * k, c: T.sub }); vu(c, s.v, s.u, m + i * cw, yy + 64 * k, { s: 54 * k, w: 700, c: T.ink, mw: cw - 16 }); }); } },

  { id: 'watch', name: 'Watch Face', tags: ['data', 'minimal'], acc: '#3FD07F', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#16191E', '#050607'),
    draw(c, A, T) { const { W, H, k } = T, cx = W / 2, cy = H * 0.45, R = Math.min(400 * k, H * 0.3);
      c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.strokeStyle = hexA(T.ink, 0.12); c.lineWidth = 34 * k; c.stroke();
      c.beginPath(); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * A.q); c.strokeStyle = T.acc; c.lineCap = 'round'; c.stroke(); c.restore();
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r1 = R - 50 * k, r2 = R - (i % 5 ? 62 : 80) * k; line(c, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, cx + Math.cos(a) * r2, cy + Math.sin(a) * r2, hexA(T.ink, i % 5 ? 0.25 : 0.6), i % 5 ? 2 : 4); }
      tx(c, distVal(A), cx, cy + 30 * k, { s: 180 * k, w: 700, c: T.ink, a: 'center', mw: R * 1.4 }); tx(c, (A.show.dist ? A.unitL : A.list[0].l).toUpperCase(), cx, cy + 90 * k, { f: 'Geist Mono', s: 30 * k, c: T.acc, a: 'center', ls: 6 });
      const t = stat(A, 'time'); if (t) tx(c, t.v, cx, cy - 140 * k, { f: 'Geist Mono', w: 500, s: 46 * k, c: T.sub, a: 'center' });
      const L = A.list.filter(x => x.k !== 'dist' && x.k !== 'time').slice(0, 3), cw = (W - 160) / Math.max(1, L.length), yy = cy + R + 150 * k;
      L.forEach((s, i) => { const x = 80 + cw * i + cw / 2; vu(c, s.v, s.u, x, yy, { s: 54 * k, w: 700, c: T.ink, a: 'center', us: 24 * k, mw: cw - 10 }); tx(c, s.l.toUpperCase(), x, yy + 46 * k, { f: 'Geist Mono', s: 22 * k, c: T.sub, a: 'center', ls: 2 }); }); } },

  { id: 'magazine', name: 'Cover Story', tags: ['bold', 'playful'], acc: '#FFE14D', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#B0846A', '#3B2A22'),
    draw(c, A, T) { const { W, H, k } = T, m = 60;
      tx(c, 'STRIDE', W / 2, 250 * k, { f: 'Instrument Serif', s: 300 * k, c: T.ink, a: 'center', mw: W - 80, ls: -4 });
      tx(c, A.dateShort + ' · THE RUN ISSUE', W / 2, 300 * k, { f: 'Geist Mono', s: 24 * k, c: T.ink, a: 'center', ls: 5 });
      const y = H * 0.55; tx(c, `${distVal(A)} ${distUnit(A)}`, m, y, { f: 'Instrument Serif', i: 1, s: 170 * k, c: T.acc, mw: W - 2 * m });
      const t = stat(A, 'time'), p = stat(A, 'pace'); tx(c, t ? `The ${t.v} issue` : A.title, m, y + 90 * k, { f: 'Instrument Serif', s: 76 * k, c: T.ink, mw: W - 2 * m });
      tx(c, p ? `Inside a ${p.v} ${p.u} pace, and how it was done` : A.title, m, y + 150 * k, { s: 32 * k, w: 500, c: T.ink, mw: W - 2 * m });
      let yy = y + 260 * k; A.list.filter(x => !['dist', 'time', 'pace'].includes(x.k)).slice(0, 3).forEach(s => { box(c, m, yy - 30 * k, 12 * k, 12 * k, 2, T.acc); tx(c, `${s.v} ${s.u} ${s.l.toLowerCase()}`, m + 34 * k, yy - 14 * k, { s: 34 * k, w: 600, c: T.ink }); yy += 60 * k; });
      const r = rng(7); let bx = W - m - 200; for (let i = 0; i < 40; i++) { const bw = 2 + Math.floor(r() * 5); c.fillStyle = T.ink; c.fillRect(bx, H - 160 * k, bw, 90 * k); bx += bw + 2; if (bx > W - m) break; } tx(c, A.title.toUpperCase(), m, H - 80 * k, { f: 'Geist Mono', s: 24 * k, c: T.ink, ls: 3, mw: W - 320 }); } },

  { id: 'brutal', name: 'Brutalist', tags: ['bold'], acc: '#FFE600', ink: '#111111', bg: (c, T) => fillAll(c, T, '#FFE600'),
    draw(c, A, T) { const { W, H, k } = T, m = 50, L = A.list, rh = 120 * k, B = '#111111';
      tx(c, A.title.toUpperCase(), m, 200 * k, { f: 'Archivo Black', s: 130 * k, c: T.bg === 'style' ? B : T.ink, mw: W - 2 * m, ls: -3 });
      tx(c, (A.date + ' / ' + A.modeL).toUpperCase(), m, 260 * k, { f: 'Geist Mono', w: 500, s: 26 * k, c: T.bg === 'style' ? B : T.ink, ls: 2 });
      let y = H - m - L.length * (rh + 14 * k); L.forEach((s, i) => { box(c, m, y, W - 2 * m, rh, 0, B); tx(c, s.l.toUpperCase(), m + 30, y + rh / 2 + 12 * k, { f: 'Archivo Black', s: 34 * k, c: T.acc }); vu(c, s.v, s.u.toUpperCase(), W - m - 30, y + rh / 2 + 26 * k, { f: 'Archivo Black', s: 76 * k, c: '#FFFFFF', a: 'right', us: 28 * k, mw: W - 2 * m - 360 }); y += rh + 14 * k; });
      const ry = 300 * k, rb = H - m - L.length * (rh + 14 * k) - 40 * k; if (rb - ry > 160) route(c, A.route, m + 40, ry, W - 2 * m - 80, rb - ry, { c: B, lw: 16 * k, q: A.q, sd: T.acc, ed: T.acc }); } },

  { id: 'retro', name: 'Retro Sunset', tags: ['retro', 'playful'], acc: '#FF2E97', ink: '#FFFFFF', bg: (c, T) => { const { W, H } = T, hz = H * 0.66; fillAll(c, T, lin(c, 0, 0, 0, hz, [[0, '#1A0B3D'], [0.55, '#6B1E7A'], [1, '#FF6B4A']])); c.fillStyle = '#12052B'; c.fillRect(0, hz, W, H - hz);
      c.save(); c.beginPath(); c.rect(0, 0, W, hz); c.clip(); const sy = hz - 40, sr = 300; c.fillStyle = lin(c, 0, sy - sr, 0, sy + sr, [[0, '#FFE14D'], [1, '#FF2E97']]); c.beginPath(); c.arc(W / 2, sy, sr, 0, TAU); c.fill(); c.fillStyle = '#6B1E7A'; for (let i = 0; i < 7; i++) c.fillRect(0, sy - 20 + i * 36, W, 6 + i * 3); c.restore();
      c.save(); c.strokeStyle = 'rgba(255,46,151,0.7)'; c.lineWidth = 2; for (let i = 0; i < 14; i++) { const y = hz + Math.pow(i / 13, 2) * (H - hz); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(W / 2 + i * 30, hz); c.lineTo(W / 2 + i * 220, H); c.stroke(); } c.restore(); },
    draw(c, A, T) { const { W, H, k } = T, chrome = lin(c, 0, 120 * k, 0, 440 * k, [[0, '#FFFFFF'], [0.5, '#B9D9FF'], [0.52, '#5A3DA8'], [1, '#FFC2E6']]);
      tx(c, A.title.toUpperCase(), W / 2, 130 * k, { f: 'Bebas Neue', s: 70 * k, c: T.acc, a: 'center', ls: 10, mw: W - 120 });
      tx(c, distVal(A), W / 2, 430 * k, { f: 'Bebas Neue', s: 340 * k, c: T.bg === 'style' ? chrome : T.ink, a: 'center', mw: W - 100, sh: 'rgba(255,46,151,0.6)', sb: 30 });
      tx(c, (A.show.dist ? A.unitL : A.list[0].l).toUpperCase(), W / 2, 500 * k, { f: 'Bebas Neue', s: 60 * k, c: T.ink, a: 'center', ls: 20 });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3), cw = (W - 120) / Math.max(1, L.length), yy = H * 0.66 + (H * 0.34) * 0.55;
      L.forEach((s, i) => { const x = 60 + cw * i + cw / 2; tx(c, s.v, x, yy, { f: 'Bebas Neue', s: 100 * k, c: '#FFE14D', a: 'center', mw: cw - 10, sh: '#FF2E97', sb: 20 }); tx(c, (s.l + (s.u ? ' ' + s.u : '')).toUpperCase(), x, yy + 50 * k, { f: 'Bebas Neue', s: 34 * k, c: T.ink, a: 'center', ls: 4 }); }); } },

  { id: 'topo', name: 'Topo Map', tags: ['minimal', 'data'], acc: '#D9480F', ink: '#1E2A24', bg: (c, T) => { fillAll(c, T, '#ECE6D6'); const r = rng(11); c.save(); c.strokeStyle = 'rgba(70,90,60,0.22)'; c.lineWidth = 2; [[0.25, 0.3], [0.8, 0.7]].forEach(([fx, fy]) => { const h = [1, 2, 3, 5].map(j => [r() * 0.3 / j, r() * TAU]); for (let L = 1; L <= 22; L++) { c.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU; let rad = L * 42; h.forEach(([a, ph], j) => rad *= 1 + a * Math.sin((j + 1) * t + ph + L * 0.05)); const x = T.W * fx + Math.cos(t) * rad, y = T.H * fy + Math.sin(t) * rad; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } }); c.restore(); },
    draw(c, A, T) { const { W, H, k } = T, m = 80;
      route(c, A.route, m + 40, H * 0.12, W - 2 * m - 80, H * 0.5, { c: T.acc, lw: 10 * k, q: A.q, under: T.bg === 'style' ? '#ECE6D6' : 'rgba(255,255,255,0.8)', uw: 10 * k });
      const y0 = H * 0.7; tx(c, A.title.toUpperCase(), m, y0, { f: 'Geist Mono', w: 500, s: 36 * k, c: T.ink, ls: 3, mw: W - 2 * m }); tx(c, [A.date, A.place].filter(Boolean).join(' · ').toUpperCase(), m, y0 + 44 * k, { f: 'Geist Mono', s: 24 * k, c: T.sub, ls: 2 });
      line(c, m, y0 + 80 * k, W - m, y0 + 80 * k, T.sub, 2);
      A.list.slice(0, 6).forEach((s, i) => { const x = m + (i % 3) * (W - 2 * m) / 3, y = y0 + 150 * k + Math.floor(i / 3) * 130 * k; tx(c, s.l.toUpperCase(), x, y, { f: 'Geist Mono', s: 22 * k, c: T.sub, ls: 2 }); vu(c, s.v, s.u, x, y + 60 * k, { s: 54 * k, w: 700, c: T.ink, mw: (W - 2 * m) / 3 - 20 }); }); } },

  { id: 'blueprint', name: 'Blueprint', tags: ['data', 'retro'], acc: '#FFFFFF', ink: '#FFFFFF', bg: (c, T) => { fillAll(c, T, '#1E4E8C'); c.save(); for (let x = 0; x < T.W; x += 40) line(c, x, 0, x, T.H, x % 200 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.2)', 1); for (let y = 0; y < T.H; y += 40) line(c, 0, y, T.W, y, y % 200 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.2)', 1); c.restore(); },
    draw(c, A, T) { const { W, H, k } = T, m = 80, M = 'Geist Mono', ry = H * 0.1, rh = H * 0.45, rw = W - 2 * m - 80;
      const P = route(c, A.route, m + 40, ry, rw, rh, { c: T.acc, lw: 5 * k, q: A.q, dash: [18, 10] });
      line(c, m + 40, ry + rh + 50 * k, m + 40 + rw, ry + rh + 50 * k, T.ink, 2); [m + 40, m + 40 + rw].forEach(x => line(c, x, ry + rh + 30 * k, x, ry + rh + 70 * k, T.ink, 2));
      tx(c, `${distVal(A)} ${distUnit(A)}`.toUpperCase(), W / 2, ry + rh + 40 * k, { f: M, s: 28 * k, c: T.ink, a: 'center' });
      const bx = m, by = H * 0.66, bw = W - 2 * m, rows = [['PROJECT', A.title.toUpperCase()], ['DATE', A.date.toUpperCase()], ...A.list.filter(x => x.k !== 'dist').slice(0, 5).map(s => [s.l.toUpperCase(), (s.v + ' ' + s.u).toUpperCase()])], rh2 = Math.min(80 * k, (H - by - 60) / rows.length);
      box(c, bx, by, bw, rh2 * rows.length, 0, null, T.ink, 3);
      rows.forEach(([a, b], i) => { const y = by + i * rh2; if (i) line(c, bx, y, bx + bw, y, T.ink, 1.5); line(c, bx + 260, y, bx + 260, y + rh2, T.ink, 1.5); tx(c, a, bx + 24, y + rh2 * 0.62, { f: M, s: 22 * k, c: T.sub, ls: 2 }); tx(c, b, bx + 290, y + rh2 * 0.64, { f: M, w: 500, s: 30 * k, c: T.ink, mw: bw - 320 }); }); } },

  { id: 'newspaper', name: 'Front Page', tags: ['cards', 'playful'], acc: '#1A1A1A', ink: '#FFFFFF', bg: (c, T) => fillAll(c, T, '#3F4A55'),
    draw(c, A, T) { const { W, H, k } = T, w = 920, h = Math.min(H - 120, 1260 * k), x = (W - w) / 2, y = (H - h) / 2, ink = '#1A1A1A', S = 'DM Serif Display';
      c.save(); c.translate(W / 2, H / 2); c.rotate(-0.02); c.translate(-W / 2, -H / 2); c.save(); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 40; c.fillStyle = '#F4EEDF'; c.fillRect(x, y, w, h); c.restore();
      tx(c, 'The Daily Stride', W / 2, y + 110 * k, { f: S, s: 84 * k, c: ink, a: 'center', mw: w - 80 }); line(c, x + 40, y + 140 * k, x + w - 40, y + 140 * k, ink, 3); tx(c, A.date.toUpperCase() + ' · LATE EDITION', W / 2, y + 174 * k, { f: 'Geist Mono', s: 20 * k, c: ink, a: 'center', ls: 3 }); line(c, x + 40, y + 192 * k, x + w - 40, y + 192 * k, ink, 1.5);
      const hl = `Local runner logs ${distVal(A)} ${distUnit(A)}`.toUpperCase(); let yy = wrap(c, hl, x + 50, y + 290 * k, w - 100, 92 * k, { f: S, s: 90 * k, c: ink });
      const t = stat(A, 'time'), p = stat(A, 'pace'); tx(c, (t ? `Finishes in ${t.v}` : A.title) + (p ? ` at ${p.v} ${p.u}` : ''), x + 50, yy - 20 * k, { f: S, i: 0, s: 40 * k, c: '#4A4A4A', mw: w - 100 }); yy += 30 * k;
      const ph = y + h - yy - 50; if (ph > 120) { const cw = (w - 130) * 0.55; c.fillStyle = '#DDD5C2'; c.fillRect(x + 50, yy, cw, ph); route(c, A.route, x + 80, yy + 30, cw - 60, ph - 60, { c: ink, lw: 6 * k, q: A.q, sd: '#F4EEDF', ed: '#F4EEDF' });
        let ty = yy + 40 * k; A.list.slice(0, 6).forEach(s => { tx(c, s.l.toUpperCase(), x + 80 + cw, ty, { f: 'Geist Mono', s: 18 * k, c: '#666', ls: 2 }); tx(c, s.v + ' ' + s.u, x + 80 + cw, ty + 46 * k, { f: S, s: 44 * k, c: ink, mw: w - cw - 130 }); ty += Math.min(104 * k, ph / 6); }); }
      c.restore(); } },

  { id: 'pixel', name: '8-Bit', tags: ['retro', 'playful'], acc: '#3FE06F', ink: '#FFFFFF', bg: (c, T) => { fillAll(c, T, '#1B1640'); const r = rng(5); c.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 80; i++) c.fillRect(Math.floor(r() * T.W / 8) * 8, Math.floor(r() * T.H / 8) * 8, 6, 6); },
    draw(c, A, T) { const { W, H, k } = T, P = 'Press Start 2P', g = 22, ry = H * 0.2, rh = H * 0.36, rw = W - 240;
      tx(c, 'LEVEL CLEAR!', W / 2, H * 0.1, { f: P, s: 64 * k, c: '#FFE14D', a: 'center', mw: W - 80 }); tx(c, A.title.toUpperCase(), W / 2, H * 0.1 + 64 * k, { f: P, s: 24 * k, c: T.ink, a: 'center', mw: W - 120 });
      const pts = fitPts(A.route, 120, ry, rw, rh), n = Math.ceil(pts.length * A.q), seen = new Set(); c.fillStyle = T.acc;
      for (let i = 0; i < n; i++) { const gx = Math.round(pts[i][0] / g), gy = Math.round(pts[i][1] / g), key = gx + ',' + gy; if (!seen.has(key)) { seen.add(key); c.fillRect(gx * g, gy * g, g - 3, g - 3); } }
      if (n) { const e = pts[Math.max(0, n - 1)]; c.fillStyle = '#FFE14D'; c.fillRect(Math.round(e[0] / g) * g - 6, Math.round(e[1] / g) * g - 6, g + 9, g + 9); }
      let y = ry + rh + 140 * k; A.list.slice(0, 6).forEach(s => { tx(c, s.l.toUpperCase().replace('AVG ', ''), 120, y, { f: P, s: 30 * k, c: T.acc }); tx(c, (s.v + (s.u ? ' ' + s.u : '')).toUpperCase(), W - 120, y, { f: P, s: 34 * k, c: T.ink, a: 'right', mw: W - 560 }); y += Math.min(80 * k, (H - y - 30) / 4); }); } },

  { id: 'led', name: 'Treadmill LED', tags: ['data', 'retro', 'cards'], acc: '#FF7A00', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#2B2E33', '#0D0E10'),
    draw(c, A, T) { const { W, H, k } = T, L = A.list.slice(0, 6), rows = Math.ceil(L.length / 2), cell = 230 * k, w = 960, h = 150 * k + rows * (cell + 20), x = (W - w) / 2, y = (H - h) / 2;
      box(c, x, y, w, h, 34, '#0A0A0A', '#3A3D42', 4); tx(c, A.modeL.toUpperCase() + ' · ' + A.title.toUpperCase(), W / 2, y + 85 * k, { f: 'Geist Mono', w: 500, s: 28 * k, c: '#BFC3C9', a: 'center', ls: 4, mw: w - 80 });
      L.forEach((s, i) => { const cx = x + 30 + (i % 2) * (w - 60) / 2, cy = y + 130 * k + Math.floor(i / 2) * (cell + 20), cw = (w - 80) / 2; box(c, cx, cy, cw, cell, 16, '#160B02', '#2A1A0A', 2);
        tx(c, s.l.toUpperCase(), cx + 26, cy + 46 * k, { f: 'Geist Mono', s: 22 * k, c: '#8A8F99', ls: 3 }); tx(c, s.v, cx + cw - 26, cy + cell - 36 * k, { f: 'VT323', s: 150 * k, c: T.acc, a: 'right', sh: T.acc, sb: 22, mw: cw - 60 }); tx(c, s.u.toUpperCase(), cx + 26, cy + cell - 36 * k, { f: 'Geist Mono', s: 20 * k, c: hexA(T.acc, 0.7) });
        c.save(); rr(c, cx, cy, cw, cell, 16); c.clip(); c.fillStyle = 'rgba(0,0,0,0.35)'; for (let yy = cy; yy < cy + cell; yy += 6) c.fillRect(cx, yy, cw, 2); c.restore(); }); } },

  { id: 'track', name: 'Track Lanes', tags: ['data', 'playful'], acc: '#FFFFFF', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#2F6B3A', '#1D4426'),
    draw(c, A, T) { const { W, H, k } = T, cx = W / 2, cy = H * 0.42, hw = 300 * k, R = Math.min(330 * k, H * 0.22), lanes = 6, lw = 26 * k;
      const stadium = (r) => { c.beginPath(); c.moveTo(cx - hw, cy - r); c.lineTo(cx + hw, cy - r); c.arc(cx + hw, cy, r, -Math.PI / 2, Math.PI / 2); c.lineTo(cx - hw, cy + r); c.arc(cx - hw, cy, r, Math.PI / 2, Math.PI * 1.5); c.closePath(); };
      stadium(R + lanes * lw); c.fillStyle = '#B7472A'; c.fill(); stadium(R); c.fillStyle = T.bg === 'style' ? '#2F7A3E' : 'rgba(47,122,62,0.85)'; c.fill();
      for (let i = 0; i <= lanes; i++) { stadium(R + i * lw); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.5; c.stroke(); }
      line(c, cx, cy + R, cx, cy + R + lanes * lw, '#FFFFFF', 6);
      const rr2 = R + lw / 2, per = 2 * hw * 2 + 2 * Math.PI * rr2; c.save(); stadium(rr2); c.setLineDash([per * A.q, per]); c.strokeStyle = '#FFE14D'; c.lineWidth = 10 * k; c.lineCap = 'round'; c.stroke(); c.restore();
      tx(c, distVal(A), cx, cy + 40 * k, { s: 150 * k, w: 700, c: '#FFFFFF', a: 'center', mw: (hw + R) * 1.6 }); tx(c, (A.show.dist ? A.unitL : A.list[0].l).toUpperCase() + ' · ' + A.laps + ' LAPS', cx, cy + 100 * k, { f: 'Geist Mono', s: 26 * k, c: 'rgba(255,255,255,0.85)', a: 'center', ls: 3 });
      tx(c, A.title, cx, cy - R - lanes * lw - 60 * k, { s: 56 * k, w: 700, c: T.ink, a: 'center', mw: W - 120 });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3), cw = (W - 160) / Math.max(1, L.length), yy = cy + R + lanes * lw + 160 * k;
      L.forEach((s, i) => { const x = 80 + cw * i + cw / 2; vu(c, s.v, s.u, x, yy, { s: 56 * k, w: 700, c: T.ink, a: 'center', us: 24 * k, mw: cw - 10 }); tx(c, s.l.toUpperCase(), x, yy + 46 * k, { f: 'Geist Mono', s: 22 * k, c: T.sub, a: 'center', ls: 2 }); }); } },

  { id: 'tape', name: 'Label Tape', tags: ['playful'], acc: '#FFD23F', ink: '#FFFFFF', bg: (c, T) => fillAll(c, T, lin(c, 0, 0, 0, T.H, [[0, '#E7E2DA'], [1, '#C9C1B5']])),
    draw(c, A, T) { const { W, H, k } = T, r = rng(21), L = A.list, hh = 108 * k, gap = 34 * k, tot = (L.length + 1) * (hh + gap); let y = (H - tot) / 2;
      const strip = (txt, fill, col, s) => { const w = tw(c, txt, { f: 'Geist Mono', w: 500, s, ls: 4 }) + 90, x = (W - w) / 2 + (r() - 0.5) * 120, ang = (r() - 0.5) * 0.09; c.save(); c.translate(x + w / 2, y + hh / 2); c.rotate(ang); c.shadowColor = 'rgba(0,0,0,0.25)'; c.shadowBlur = 14; c.shadowOffsetY = 6; c.fillStyle = fill; c.fillRect(-w / 2, -hh / 2, w, hh); c.shadowBlur = 0; tx(c, txt, 0, 4, { f: 'Geist Mono', w: 500, s, c: col, a: 'center', b: 'middle', ls: 4 }); c.restore(); y += hh + gap; };
      strip(A.title.toUpperCase(), T.acc, '#111111', 50 * k); L.forEach(s => strip(`${s.l}: ${s.v}${s.u ? ' ' + s.u : ''}`.toUpperCase(), '#111111', '#FFFFFF', 44 * k)); } },

  { id: 'badge', name: 'Sticker Badge', tags: ['playful', 'minimal'], acc: '#E9603A', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#2A63C1', '#173C86'),
    draw(c, A, T) { const { W, H, k } = T, cx = W / 2, cy = H / 2, R = Math.min(430 * k, H * 0.36);
      c.save(); c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = 40; c.shadowOffsetY = 14; dot(c, cx, cy, R + 18, '#FFFFFF'); c.restore(); dot(c, cx, cy, R, T.acc);
      c.save(); c.beginPath(); c.arc(cx, cy, R - 34 * k, 0, TAU); c.setLineDash([12, 10]); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 4; c.stroke(); c.restore();
      arcText(c, A.title.toUpperCase().slice(0, 28), cx, cy, R - 80 * k, -Math.PI / 2, { f: 'Oswald', w: 700, s: 46 * k, c: '#FFFFFF', ls: 2 });
      arcText(c, A.date.toUpperCase(), cx, cy, R - 76 * k, Math.PI / 2, { f: 'Geist Mono', w: 500, s: 28 * k, c: '#FFFFFF' }, true);
      tx(c, distVal(A), cx, cy + 40 * k, { f: 'Anton', s: 200 * k, c: '#FFFFFF', a: 'center', mw: R * 1.3 }); tx(c, (A.show.dist ? A.unitL : A.list[0].l).toUpperCase(), cx, cy + 100 * k, { f: 'Oswald', w: 700, s: 40 * k, c: '#FFFFFF', a: 'center', ls: 10 });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 2); tx(c, L.map(s => s.v + (s.u ? ' ' + s.u : '')).join('  ·  '), cx, cy + 170 * k, { f: 'Geist Mono', w: 500, s: 30 * k, c: '#FFFFFF', a: 'center', mw: R * 1.4 }); } },

  { id: 'sidebar', name: 'Side Rail', tags: ['minimal', 'data'], acc: '#E9603A', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#4A5568', '#1A202C'),
    draw(c, A, T) { const { W, H, k } = T, L = A.list, x = W - 70, rh = Math.min(190 * k, (H - 200) / L.length); let y = (H - L.length * rh) / 2;
      c.save(); c.translate(130 * k, H - 90); c.rotate(-Math.PI / 2); tx(c, A.title.toUpperCase(), 0, 0, { f: 'Anton', s: 150 * k, c: T.ink, mw: H - 180 }); c.restore();
      c.save(); c.translate(190 * k, H - 90); c.rotate(-Math.PI / 2); tx(c, A.date.toUpperCase(), 0, 0, { f: 'Geist Mono', s: 26 * k, c: T.acc, ls: 4 }); c.restore();
      route(c, A.route, 250 * k, H * 0.25, W - 250 * k - 440, H * 0.5, { c: T.acc, lw: 9 * k, q: A.q });
      L.forEach((s, i) => { if (i) line(c, x - 320, y, x, y, T.sub, 1.5); tx(c, s.l.toUpperCase(), x, y + 54 * k, { f: 'Geist Mono', s: 22 * k, c: T.sub, a: 'right', ls: 2 }); vu(c, s.v, s.u, x, y + 130 * k, { s: 62 * k, w: 700, c: T.ink, a: 'right', us: 26 * k, mw: 320 }); y += rh; }); } },

  { id: 'outline', name: 'Outline Type', tags: ['bold'], acc: '#E9603A', ink: '#FFFFFF', bg: (c, T) => fillAll(c, T, '#0F1115'),
    draw(c, A, T) { const { W, H, k } = T, cy = H * 0.5;
      [-1, 0, 1].forEach(j => { if (j === 0) return; tx(c, distVal(A), W / 2, cy + j * 300 * k + 130 * k, { f: 'Anton', s: 420 * k, c: 'transparent', stroke: hexA(T.ink, 0.18), lw: 3, a: 'center', mw: W - 40 }); });
      tx(c, distVal(A), W / 2, cy + 130 * k, { f: 'Anton', s: 420 * k, c: 'transparent', stroke: T.acc, lw: 5, a: 'center', mw: W - 40 });
      tx(c, A.date.toUpperCase(), W / 2, Math.min(H * 0.1, cy - 470 * k), { f: 'Geist Mono', s: 26 * k, c: T.sub, a: 'center', ls: 6 }); tx(c, A.title, W / 2, Math.min(H * 0.1, cy - 470 * k) + 60 * k, { s: 50 * k, w: 700, c: T.ink, a: 'center', mw: W - 120 });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3); tx(c, [(A.show.dist ? A.unitL : A.list[0].l).toUpperCase(), ...L.map(s => (s.v + (s.u ? ' ' + s.u : '')).toUpperCase())].join('  /  '), W / 2, cy + 260 * k, { f: 'Geist Mono', w: 500, s: 30 * k, c: T.ink, a: 'center', mw: W - 100 }); } },

  { id: 'calendar', name: 'Calendar Day', tags: ['cards', 'minimal'], acc: '#E5484D', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#5B6B7A', '#27313B'),
    draw(c, A, T) { const { W, H, k } = T, w = 560, h = 620 * k, x = (W - w) / 2, L = A.list, blk = L.length * 100 * k, y = (H - h - 100 * k - blk) / 2, d = A.dateObj;
      c.save(); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 40; c.shadowOffsetY = 14; box(c, x, y, w, h, 36, '#FFFFFF'); c.restore();
      c.save(); rr(c, x, y, w, h, 36); c.clip(); c.fillStyle = T.acc; c.fillRect(x, y, w, 150 * k); c.restore();
      tx(c, d.toLocaleDateString('en-GB', { month: 'long' }).toUpperCase(), W / 2, y + 100 * k, { f: 'Oswald', w: 700, s: 64 * k, c: '#FFFFFF', a: 'center', ls: 6 });
      tx(c, String(d.getDate()), W / 2, y + 460 * k, { s: 300 * k, w: 700, c: '#111418', a: 'center' }); tx(c, d.toLocaleDateString('en-GB', { weekday: 'long' }), W / 2, y + 550 * k, { s: 40 * k, w: 500, c: '#5B606B', a: 'center' });
      let yy = y + h + 110 * k; tx(c, A.title, W / 2, yy - 20 * k, { s: 44 * k, w: 700, c: T.ink, a: 'center', mw: W - 120 }); yy += 50 * k;
      L.forEach(s => { tx(c, s.l, x - 60, yy + 40 * k, { s: 34 * k, c: T.sub }); vu(c, s.v, s.u, x + w + 60, yy + 40 * k, { s: 46 * k, w: 700, c: T.ink, a: 'right', us: 24 * k }); yy += 86 * k; }); } },

  { id: 'duotone', name: 'Duotone', tags: ['bold'], acc: '#FF4F8B', ink: '#FFFFFF', bg: (c, T) => fillAll(c, T, lin(c, 0, 0, T.W, T.H, [[0, T.acc], [1, '#2B1B6B']])),
    scrim(c, T) { const { W, H } = T; c.save(); c.filter = 'grayscale(1) contrast(1.25)'; cover(c, T.photo, 0, 0, W, H); c.filter = 'none'; c.globalCompositeOperation = 'multiply'; c.fillStyle = T.acc; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'screen'; c.fillStyle = '#2B1B6B'; c.fillRect(0, 0, W, H); c.restore(); },
    draw(c, A, T) { const { W, H, k } = T, cy = H * 0.5;
      tx(c, A.title.toUpperCase(), W / 2, cy - 260 * k, { f: 'Archivo Black', s: 60 * k, c: '#FFFFFF', a: 'center', mw: W - 120 });
      tx(c, distVal(A), W / 2, cy + 90 * k, { f: 'Archivo Black', s: 320 * k, c: '#FFFFFF', a: 'center', mw: W - 80, ls: -6 });
      tx(c, (A.show.dist ? A.unitL : A.list[0].l).toUpperCase(), W / 2, cy + 170 * k, { f: 'Archivo Black', s: 50 * k, c: '#FFFFFF', a: 'center', ls: 8 });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3), cw = (W - 120) / Math.max(1, L.length); L.forEach((s, i) => { const x = 60 + cw * i + cw / 2; tx(c, s.v, x, cy + 330 * k, { f: 'Archivo Black', s: 66 * k, c: '#FFFFFF', a: 'center', mw: cw - 10 }); tx(c, (s.l + (s.u ? ' ' + s.u : '')).toUpperCase(), x, cy + 374 * k, { f: 'Geist Mono', w: 500, s: 22 * k, c: '#FFFFFF', a: 'center', ls: 3 }); }); } },

  { id: 'stamp', name: 'Mini Stamp', tags: ['minimal'], acc: '#FF5A1F', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#30343B', '#121418'),
    draw(c, A, T) { const { W, H, k } = T, cy = H / 2;
      route(c, A.route, W / 2 - 150 * k, cy - 330 * k, 300 * k, 260 * k, { c: T.acc, lw: 8 * k, q: A.q });
      tx(c, A.list.slice(0, 3).map(s => s.v + (s.u ? ' ' + s.u : '')).join('  ·  '), W / 2, cy + 20 * k, { s: 56 * k, w: 600, c: T.ink, a: 'center', mw: W - 120 });
      tx(c, A.list.slice(3, 6).map(s => s.v + (s.u ? ' ' + s.u : '')).join('  ·  '), W / 2, cy + 90 * k, { s: 38 * k, w: 500, c: T.sub, a: 'center', mw: W - 160 });
      tx(c, A.title + ' · ' + A.date, W / 2, cy + 160 * k, { s: 28 * k, c: T.sub, a: 'center', mw: W - 160 }); mark(c, W / 2, cy + 230 * k, 22 * k, T.sub, 'center'); } },

  { id: 'pace', name: 'Pace Gauge', tags: ['data', 'bold'], acc: '#7C5CFF', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#1C1838', '#0A0817'),
    draw(c, A, T) { const { W, H, k } = T, p = stat(A, 'pace'), cy = H * 0.38;
      tx(c, A.title.toUpperCase(), W / 2, cy - 330 * k, { f: 'Geist Mono', w: 500, s: 30 * k, c: T.sub, a: 'center', ls: 6, mw: W - 120 });
      tx(c, p ? p.v : distVal(A), W / 2, cy + 90 * k, { f: 'Anton', s: 380 * k, c: T.ink, a: 'center', mw: W - 100 }); tx(c, p ? 'AVG PACE ' + p.u.toUpperCase() : (A.list[0].l.toUpperCase()), W / 2, cy + 160 * k, { f: 'Geist Mono', w: 500, s: 32 * k, c: T.acc, a: 'center', ls: 6 });
      const gauge = (gx, gy, r, v, max, label, val) => { c.save(); c.lineCap = 'round'; c.lineWidth = 22 * k; c.beginPath(); c.arc(gx, gy, r, Math.PI * 0.8, Math.PI * 2.2); c.strokeStyle = hexA(T.ink, 0.12); c.stroke(); c.beginPath(); c.arc(gx, gy, r, Math.PI * 0.8, Math.PI * 0.8 + Math.PI * 1.4 * clamp(v / max) * A.q); c.strokeStyle = T.acc; c.stroke(); c.restore(); tx(c, val, gx, gy + 20 * k, { s: 64 * k, w: 700, c: T.ink, a: 'center' }); tx(c, label, gx, gy + 70 * k, { f: 'Geist Mono', s: 22 * k, c: T.sub, a: 'center', ls: 2 }); };
      const gy = cy + 420 * k, r = 160 * k, cad = stat(A, 'cad'), hr = stat(A, 'hr');
      if (cad) gauge(W * 0.3, gy, r, A.cadN, 200, 'CADENCE SPM', cad.v); if (hr) gauge(cad ? W * 0.7 : W * 0.5, gy, r, A.hrN, 200, 'AVG HR BPM', hr.v);
      const L = A.list.filter(x => ['dist', 'time', 'elev', 'cal'].includes(x.k)).slice(0, 3); tx(c, L.map(s => s.v + (s.u ? ' ' + s.u : '')).join('  ·  '), W / 2, Math.min(H - 70 * k, gy + 280 * k), { s: 40 * k, w: 600, c: T.ink, a: 'center', mw: W - 120 }); } },

  { id: 'hud', name: 'Camera HUD', tags: ['minimal', 'data'], acc: '#FF3B30', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#3C4148', '#16181C'),
    draw(c, A, T) { const { W, H, k } = T, m = 70, M = 'Geist Mono', b = 90, lw = 5;
      [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => { line(c, x, y, x + sx * b, y, T.ink, lw); line(c, x, y, x, y + sy * b, T.ink, lw); });
      line(c, W / 2 - 50, H / 2, W / 2 + 50, H / 2, T.sub, 2); line(c, W / 2, H / 2 - 50, W / 2, H / 2 + 50, T.sub, 2);
      if (Math.floor((A.q * 8)) % 2 === 0 || A.q >= 1) dot(c, m + 52, m + 76 * k, 14 * k, T.acc);
      tx(c, 'REC', m + 80, m + 88 * k, { f: M, w: 500, s: 34 * k, c: T.ink }); const t = stat(A, 'time'); tx(c, t ? t.v : A.time, m + 180, m + 88 * k, { f: M, s: 34 * k, c: T.ink });
      tx(c, A.dateShort, W - m - 40, m + 88 * k, { f: M, s: 30 * k, c: T.ink, a: 'right' }); tx(c, A.modeL.toUpperCase(), W - m - 40, m + 132 * k, { f: M, s: 22 * k, c: T.sub, a: 'right', ls: 2 });
      tx(c, A.title.toUpperCase(), m + 40, m + 160 * k, { f: M, s: 24 * k, c: T.sub, ls: 2, mw: W / 2 });
      route(c, A.route, W - m - 300 * k, H - m - 640 * k, 260 * k, 220 * k, { c: T.ink, lw: 5 * k, q: A.q, dots: false });
      tx(c, `${distVal(A)} ${distUnit(A)}`.toUpperCase(), m + 40, H - m - 140 * k, { f: M, w: 500, s: 90 * k, c: T.ink, mw: W * 0.55 });
      const p = stat(A, 'pace'); if (p) tx(c, `PACE ${p.v}${p.u}`.toUpperCase(), m + 40, H - m - 70 * k, { f: M, s: 30 * k, c: T.sub });
      let y = H - m - 340 * k; A.list.filter(x => !['dist', 'pace', 'time'].includes(x.k)).slice(0, 4).forEach(s => { tx(c, `${s.l.toUpperCase()} ${s.v}${s.u ? ' ' + s.u.toUpperCase() : ''}`, W - m - 40, y, { f: M, s: 28 * k, c: T.ink, a: 'right' }); y += 60 * k; }); } },

  { id: 'terminal', name: 'Terminal', tags: ['retro', 'data', 'cards'], acc: '#3FB950', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#2A2F3A', '#0B0D12'),
    draw(c, A, T) { const { W, H, k } = T, L = A.list, lh = 62 * k, w = 940, h = (300 + L.length * 62) * k, x = (W - w) / 2, y = (H - h) / 2, M = 'Geist Mono';
      c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 50; c.shadowOffsetY = 16; box(c, x, y, w, h, 24, '#0D1117', '#30363D', 2); c.restore();
      c.save(); rr(c, x, y, w, h, 24); c.clip(); c.fillStyle = '#161B22'; c.fillRect(x, y, w, 70 * k); c.restore(); ['#FF5F56', '#FFBD2E', '#27C93F'].forEach((col, i) => dot(c, x + 44 + i * 36, y + 35 * k, 11 * k, col));
      tx(c, 'run — zsh', x + w / 2, y + 45 * k, { f: M, s: 22 * k, c: '#8B949E', a: 'center' });
      let yy = y + 140 * k; tx(c, '$ riged run --summary', x + 44, yy, { f: M, w: 500, s: 32 * k, c: T.acc }); yy += lh;
      tx(c, `# ${A.title} · ${A.date}`, x + 44, yy, { f: M, s: 26 * k, c: '#8B949E', mw: w - 88 }); yy += lh;
      const shown = Math.ceil(L.length * clamp(A.q * 1.3)); L.slice(0, shown).forEach(s => { tx(c, s.l.toLowerCase().replace(' ', '_').padEnd(11, ' '), x + 44, yy, { f: M, s: 32 * k, c: '#79C0FF' }); tx(c, s.v + (s.u ? ' ' + s.u : ''), x + 300 * k + 44, yy, { f: M, w: 500, s: 32 * k, c: '#E6EDF3' }); yy += lh; });
      tx(c, '✓ run saved', x + 44, yy + 10 * k, { f: M, s: 28 * k, c: T.acc }); c.fillStyle = T.acc; c.fillRect(x + 44 + tw(c, '✓ run saved ', { f: M, s: 28 * k }), yy - 16 * k, 16 * k, 30 * k); } },

  { id: 'medal', name: 'Finisher Medal', tags: ['playful', 'cards'], acc: '#2A63C1', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#22324A', '#0D1522'),
    draw(c, A, T) { const { W, H, k } = T, cx = W / 2, R = Math.min(300 * k, H * 0.2), cy = H * 0.45;
      c.save(); [[-1, T.acc], [1, '#E9603A']].forEach(([s, col]) => { c.beginPath(); c.moveTo(cx + s * 60 - 70, 0); c.lineTo(cx + s * 60 + 70, 0); c.lineTo(cx + s * 30 + 40, cy - R + 20); c.lineTo(cx + s * 30 - 40, cy - R + 20); c.closePath(); c.fillStyle = col; c.fill(); }); c.restore();
      c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 40; c.shadowOffsetY = 16; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fillStyle = lin(c, cx - R, cy - R, cx + R, cy + R, [[0, '#FFE9A6'], [0.45, '#E0B54B'], [1, '#9A7322']]); c.fill(); c.restore();
      c.beginPath(); c.arc(cx, cy, R - 30 * k, 0, TAU); c.strokeStyle = 'rgba(90,60,10,0.5)'; c.lineWidth = 4; c.stroke();
      tx(c, 'FINISHER', cx, cy - 90 * k, { f: 'Oswald', w: 700, s: 36 * k, c: '#5A3C0A', a: 'center', ls: 8 });
      tx(c, distVal(A), cx, cy + 50 * k, { f: 'Anton', s: 150 * k, c: '#4A3008', a: 'center', mw: R * 1.5 }); tx(c, distUnit(A).toUpperCase(), cx, cy + 100 * k, { f: 'Oswald', w: 700, s: 32 * k, c: '#5A3C0A', a: 'center', ls: 6 });
      tx(c, A.title, cx, cy + R + 120 * k, { s: 54 * k, w: 700, c: T.ink, a: 'center', mw: W - 120 }); tx(c, A.date, cx, cy + R + 172 * k, { s: 30 * k, c: T.sub, a: 'center' });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3), cw = (W - 160) / Math.max(1, L.length), yy = cy + R + 300 * k; L.forEach((s, i) => { const x = 80 + cw * i + cw / 2; vu(c, s.v, s.u, x, yy, { s: 54 * k, w: 700, c: T.ink, a: 'center', us: 24 * k, mw: cw - 10 }); tx(c, s.l.toUpperCase(), x, yy + 46 * k, { f: 'Geist Mono', s: 22 * k, c: T.sub, a: 'center', ls: 2 }); }); } },

  { id: 'colorblock', name: 'Color Block', tags: ['bold', 'cards'], acc: '#FFD23F', ink: '#FFFFFF', bg: (c, T) => dark(c, T, '#202631', '#0E1116'),
    draw(c, A, T) { const { W, H, k } = T, bh = H * 0.46, m = 70; c.fillStyle = T.acc; c.fillRect(0, 0, W, bh);
      tx(c, A.date.toUpperCase(), m, 110 * k, { f: 'Geist Mono', w: 500, s: 28 * k, c: '#111111', ls: 3 }); tx(c, A.title, m, 175 * k, { s: 56 * k, w: 700, c: '#111111', mw: W - 2 * m });
      tx(c, distVal(A), m - 10, bh - 70 * k, { f: 'Archivo Black', s: 300 * k, c: '#111111', mw: W - 2 * m - 160, ls: -6 }); tx(c, distUnit(A).toUpperCase(), W - m, bh - 70 * k, { f: 'Archivo Black', s: 70 * k, c: '#111111', a: 'right' });
      route(c, A.route, m + 40, bh + 70 * k, W - 2 * m - 80, H - bh - 400 * k, { c: T.acc, lw: 10 * k, q: A.q });
      const L = A.list.filter(x => x.k !== 'dist').slice(0, 3), cw = (W - 2 * m) / Math.max(1, L.length), yy = H - 120 * k; L.forEach((s, i) => { tx(c, s.l, m + i * cw, yy - 70 * k, { s: 28 * k, c: T.sub }); vu(c, s.v, s.u, m + i * cw, yy, { s: 60 * k, w: 700, c: T.ink, mw: cw - 20 }); }); } }
];

export const TAGS = [['all', 'All'], ['minimal', 'Minimal'], ['bold', 'Bold'], ['data', 'Data'], ['cards', 'Cards'], ['playful', 'Playful'], ['retro', 'Retro']];
export const ACCENTS = ['#E9603A', '#FF5A1F', '#FFD23F', '#D7FF3A', '#3FD07F', '#00F0FF', '#3B93FF', '#7C5CFF', '#FF2E97', '#FFFFFF'];

/* ---------- GPX ---------- */
export function parseGPX(text, unit) {
  const doc = new DOMParser().parseFromString(text, 'application/xml'); const nodes = [...doc.getElementsByTagName('trkpt'), ...doc.getElementsByTagName('rtept')];
  if (nodes.length < 2) throw new Error('No track points found in this file');
  const raw = nodes.map(n => ({ lat: parseFloat(n.getAttribute('lat')), lon: parseFloat(n.getAttribute('lon')), ele: parseFloat((n.getElementsByTagName('ele')[0] || {}).textContent), t: Date.parse((n.getElementsByTagName('time')[0] || {}).textContent) })).filter(p => isFinite(p.lat) && isFinite(p.lon));
  const R = 6371e3, rad = Math.PI / 180; let dist = 0, gain = 0;
  for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], dl = (b.lat - a.lat) * rad, dn = (b.lon - a.lon) * rad, h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dn / 2) ** 2; dist += 2 * R * Math.asin(Math.sqrt(h)); }
  const eles = raw.map(p => p.ele).filter(isFinite), sm = eles.map((_, i) => { const w = eles.slice(Math.max(0, i - 3), i + 4); return w.reduce((a, b) => a + b, 0) / w.length; }); for (let i = 1; i < sm.length; i++) if (sm[i] > sm[i - 1]) gain += sm[i] - sm[i - 1];
  const lat0 = raw[0].lat * rad, step = Math.max(1, Math.floor(raw.length / 400)), pts = raw.filter((_, i) => i % step === 0).map(p => [p.lon * Math.cos(lat0), -p.lat]);
  const es = Math.max(1, Math.floor(sm.length / 120)), ele = sm.filter((_, i) => i % es === 0);
  const times = raw.map(p => p.t).filter(isFinite), sec = times.length > 1 ? (times[times.length - 1] - times[0]) / 1000 : 0;
  const mi = unit === 'mi'; return { pts, ele, dist: mi ? dist / 1609.344 : dist / 1000, sec, gain: mi ? gain * 3.28084 : gain, date: times.length ? new Date(times[0]).toISOString().slice(0, 10) : '' };
}
