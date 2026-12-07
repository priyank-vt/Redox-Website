const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; };
const rng = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

function skyline(r, OW, H, d) {
  const yH = H * 0.5, base = yH + d * H * 0.34, maxH = H * (0.08 + d * 0.46);
  const cf = x => { const u = Math.min(1, Math.abs(x / OW - 0.5) * 2.1); return 0.14 + 0.86 * Math.pow(u, 1.25); };
  let x = 0, y = base - maxH * cf(0) * 0.6;
  const pts = [[0, H], [0, y]];
  while (x < OW) {
    if (d > 0.3 && d < 0.9 && r() < 0.07 && cf(x) > 0.35) {
      const sw = OW * (0.03 + r() * 0.025) * (0.6 + d * 0.5), sh = Math.min(y - H * 0.1, maxH * (0.2 + r() * 0.25)), ty = y - sh;
      pts.push([x + sw * 0.12, y - sh * 0.45], [x + sw * 0.24, ty + sh * 0.16], [x - sw * 0.06, ty + sh * 0.09], [x + sw * 0.02, ty + sh * 0.02], [x + sw * 0.5, ty], [x + sw * 0.98, ty + sh * 0.02], [x + sw * 1.06, ty + sh * 0.09], [x + sw * 0.76, ty + sh * 0.16], [x + sw * 0.88, y - sh * 0.45], [x + sw, y]);
      x += sw; continue;
    }
    const pw = OW * (0.02 + r() * 0.08) * (1 - d * 0.3);
    const ny = base - maxH * cf(x + pw / 2) * (0.25 + 0.75 * r());
    const cw = OW * (0.003 + r() * 0.012);
    pts.push([x + cw * 0.5, (y + ny) / 2 + (r() - 0.5) * maxH * 0.05], [x + cw, ny]);
    x += cw;
    const steps = Math.max(2, Math.floor(pw / (OW * 0.01)));
    for (let s = 1; s <= steps; s++) pts.push([x + pw * s / steps, ny + (r() - 0.5) * maxH * 0.025]);
    x += pw; y = ny;
  }
  pts.push([OW, y], [OW, H]);
  return { pts, base, maxH };
}

function paintLayer(L, d, OW, H, dpr, r) {
  const c = document.createElement('canvas'); c.width = OW; c.height = H;
  const ctx = c.getContext('2d');
  const t = Math.pow(1 - d, 1.6) * 0.9, haze = '#AFC3EC';
  const lit = mix('#EE7A4E', haze, t), hi = mix('#FDE8E0', '#D3DEF5', t * 0.8), sh = mix('#2E4FA3', '#9DB4E6', t * 0.9), deep = mix('#CF5A36', '#A3B8E8', t), ground = mix('#FBE1D7', '#C9D7F2', t * 0.7);
  const p = new Path2D(); L.pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath();
  ctx.save(); ctx.clip(p);
  ctx.fillStyle = sh; ctx.fillRect(0, 0, OW, H);
  const k = (3 + d * 14) * dpr;
  const g = ctx.createLinearGradient(0, L.base - L.maxH, 0, L.base + H * 0.06);
  g.addColorStop(0, lit); g.addColorStop(0.55, deep); g.addColorStop(0.85, ground); g.addColorStop(1, ground);
  const rim = (1.5 + d * 4) * dpr;
  ctx.save(); ctx.translate(-k, 0); ctx.fillStyle = hi; ctx.fill(p); ctx.translate(0, rim); ctx.fillStyle = g; ctx.fill(p); ctx.restore();
  for (let j = 0; j < 10; j++) {
    const y = L.base - r() * L.maxH;
    ctx.fillStyle = r() < 0.5 ? 'rgba(255,236,228,0.16)' : 'rgba(120,40,40,0.08)';
    ctx.fillRect(0, y, OW, (1 + r() * 3) * dpr);
  }
  ctx.fillStyle = ground;
  for (let j = 0; j < 8; j++) {
    ctx.beginPath();
    ctx.ellipse(r() * OW, L.base - r() * L.maxH * 0.2, OW * (0.04 + r() * 0.1), (2 + r() * 6) * dpr * (0.5 + d), (r() - 0.5) * 0.12, 0, Math.PI * 2);
    ctx.globalAlpha = 0.35 + r() * 0.35; ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  return c;
}

export function mountHero(canvas) {
  const ctx = canvas.getContext('2d');
  let layers = [], W = 0, H = 0, OW = 0, dpr = 1, mx = 0, tmx = 0, raf, t0 = performance.now(), timer;
  const N = 7;
  const build = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.width = Math.max(1, canvas.clientWidth * dpr);
    H = canvas.height = Math.max(1, canvas.clientHeight * dpr);
    OW = Math.round(W * 1.12);
    const r = rng(11);
    layers = Array.from({ length: N }, (_, i) => { const d = i / (N - 1); return paintLayer(skyline(r, OW, H, d), d, OW, H, dpr, r); });
  };
  let frame = now => {
    mx += (tmx - mx) * 0.05;
    const sy = Math.min(window.scrollY, H / dpr);
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.7);
    sky.addColorStop(0, '#2457B5'); sky.addColorStop(0.75, '#3470CF'); sky.addColorStop(1, '#86ABE8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    layers.forEach((L, i) => {
      const d = i / (N - 1);
      const e = ease((now - t0 - i * 110) / 1500);
      const oy = sy * dpr * (0.5 - d * 0.42) + (1 - e) * H * 0.22 * (0.3 + d);
      const ox = -(OW - W) / 2 + mx * (8 + d * 36) * dpr;
      ctx.drawImage(L, ox, oy);
    });
    raf = requestAnimationFrame(frame);
  };
  const onMove = e => { tmx = (e.clientX / window.innerWidth - 0.5) * -2; };
  const onResize = () => { clearTimeout(timer); timer = setTimeout(build, 200); };
  build(); raf = requestAnimationFrame(frame);
  let ran = false; const f0 = frame; frame = now => { ran = true; f0(now); };
  setTimeout(() => { if (!ran) { cancelAnimationFrame(raf); t0 = -1e5; f0(performance.now()); cancelAnimationFrame(raf); } }, 400);
  window.addEventListener('pointermove', onMove); window.addEventListener('resize', onResize);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); window.removeEventListener('resize', onResize); };
}

export async function mountGlobe(canvas, races, { onFeature, onPick }) {
  const [d3, topo, world] = await Promise.all([
    import('https://cdn.jsdelivr.net/npm/d3-geo@3/+esm'),
    import('https://cdn.jsdelivr.net/npm/topojson-client@3/+esm'),
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/land-110m.json').then(r => r.json())
  ]);
  const land = topo.feature(world, world.objects.land);
  const grat = d3.geoGraticule10();
  const pts = races.filter(r => r.lat != null);
  const today = new Date().toISOString().slice(0, 10);
  const up = pts.filter(r => r.date && r.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const rest = pts.filter(r => !up.includes(r)); const rr = rng(5);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const tour = up.concat(rest);
  const ctx = canvas.getContext('2d');
  const proj = d3.geoOrthographic().clipAngle(90).precision(0.6);
  const path = d3.geoPath(proj, ctx);
  let w = 0, dpr = 1, rot = [-tour[0].lon + 40, -20], drag = null, idleUntil = 0, hover = null, fi = 0, fAt = performance.now(), raf;
  const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); w = canvas.clientWidth; canvas.width = w * dpr; canvas.height = w * dpr; };
  const vis = r => d3.geoDistance([r.lon, r.lat], [-rot[0], -rot[1]]) < 1.52;
  const daysTo = s => Math.round((new Date(s + 'T00:00:00') - new Date(today + 'T00:00:00')) / 864e5);
  const sub = r => [r.city.split(',')[0], r.date && r.date >= today ? daysTo(r.date) + ' days' : r.window].filter(Boolean).join(' · ');
  const label = (x, y, title, s, big) => {
    const tf = (big ? '600 15px' : '600 13px') + ' Geist, system-ui, sans-serif', sf = '400 12px Geist, system-ui, sans-serif';
    ctx.font = tf; const t1 = ctx.measureText(title).width; ctx.font = sf; const t2 = ctx.measureText(s).width;
    const bw = Math.max(t1, t2) + 24, bh = big ? 50 : 44, left = x > w * 0.58;
    const bx = left ? x - 30 - bw : x + 30, by = Math.max(8, y - 34 - bh);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(left ? bx + bw : bx, by + bh); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill();
    ctx.fillStyle = '#1F2329'; ctx.font = tf; ctx.fillText(title, bx + 12, by + (big ? 21 : 19));
    ctx.fillStyle = '#5B606B'; ctx.font = sf; ctx.fillText(s, bx + 12, by + (big ? 38 : 34));
  };
  let frame = now => {
    if (!drag) {
      if (now > idleUntil) {
        if (now - fAt > 4200) { fi = (fi + 1) % tour.length; fAt = now; onFeature(tour[fi].id); }
        const f = tour[fi]; const tx = -f.lon + 25 - (now - fAt) * 0.004, ty = -f.lat * 0.65;
        let dx = ((tx - rot[0]) % 360 + 540) % 360 - 180;
        rot[0] += dx * 0.045; rot[1] += (ty - rot[1]) * 0.045;
      } else rot[0] += 0.08;
    }
    const R = w * 0.43, c = w / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, w);
    proj.rotate(rot).scale(R).translate([c, c]);
    const halo = ctx.createRadialGradient(c, c, R * 0.9, c, c, R * 1.22);
    halo.addColorStop(0, 'rgba(160,200,255,0.35)'); halo.addColorStop(1, 'rgba(160,200,255,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, w, w);
    const sg = ctx.createRadialGradient(c - R * 0.35, c - R * 0.4, 0, c, c, R * 1.05);
    sg.addColorStop(0, '#5A96EC'); sg.addColorStop(0.55, '#2C66C4'); sg.addColorStop(1, '#173C86');
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = sg; ctx.fill();
    ctx.beginPath(); path(grat); ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); path(land); ctx.fillStyle = '#F8DCD1'; ctx.fill(); ctx.strokeStyle = 'rgba(233,120,78,0.7)'; ctx.lineWidth = 0.7; ctx.stroke();
    const limb = ctx.createRadialGradient(c - R * 0.2, c - R * 0.25, R * 0.5, c, c, R);
    limb.addColorStop(0, 'rgba(20,40,100,0)'); limb.addColorStop(1, 'rgba(20,40,100,0.38)');
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = limb; ctx.fill();
    const f = tour[fi];
    pts.forEach(r => {
      if (!vis(r) || r === f) return;
      const [x, y] = proj([r.lon, r.lat]);
      ctx.beginPath(); ctx.arc(x, y, r === hover ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = '#E9603A'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
    });
    if (vis(f)) {
      const [x, y] = proj([f.lon, f.lat]);
      for (let k = 0; k < 2; k++) {
        const ph = ((now + k * 800) % 1600) / 1600;
        ctx.beginPath(); ctx.arc(x, y, 5 + ph * 22, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - ph)})`; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fillStyle = '#E9603A'; ctx.fill();
      if (now - fAt > 500) label(x, y, f.name, sub(f), true);
    }
    if (hover && hover !== f && vis(hover)) { const [x, y] = proj([hover.lon, hover.lat]); label(x, y, hover.name, sub(hover)); }
    raf = requestAnimationFrame(frame);
  };
  const pos = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const nearest = (x, y) => { let best = null, bd = 14; pts.forEach(r => { if (!vis(r)) return; const [px, py] = proj([r.lon, r.lat]); const dd = Math.hypot(px - x, py - y); if (dd < bd) { bd = dd; best = r; } }); return best; };
  const down = e => { const [x, y] = pos(e); drag = { x, y, sx: x, sy: y }; canvas.setPointerCapture(e.pointerId); };
  const move = e => {
    const [x, y] = pos(e);
    if (drag) { rot[0] += (x - drag.x) * 0.35; rot[1] = Math.max(-60, Math.min(60, rot[1] - (y - drag.y) * 0.35)); drag.x = x; drag.y = y; return; }
    hover = nearest(x, y); canvas.style.cursor = hover ? 'pointer' : 'grab';
    if (hover) idleUntil = performance.now() + 2500;
  };
  const upE = e => {
    if (!drag) return; const [x, y] = pos(e);
    const moved = Math.hypot(x - drag.sx, y - drag.sy) > 4; drag = null; idleUntil = performance.now() + 6000;
    if (!moved) { const n = nearest(x, y); if (n) onPick(n.id); }
  };
  const leave = () => { hover = null; };
  size(); onFeature(tour[0].id); raf = requestAnimationFrame(frame);
  let ran = false; const f0 = frame; frame = now => { ran = true; f0(now); };
  setTimeout(() => { if (!ran) { cancelAnimationFrame(raf); fAt = performance.now() - 1000; f0(performance.now()); cancelAnimationFrame(raf); } }, 400);
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', upE); canvas.addEventListener('pointerleave', leave);
  window.addEventListener('resize', size);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', size); };
}
