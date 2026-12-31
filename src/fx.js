// ============================================================
// fx.js — modern 2D RPG effects layer
// Additive glow particles, ring shockwaves, spark streaks,
// soft radial lights and hit flashes. Canvas2D 'lighter' blending.
// ============================================================

// ---- particle pool ----
export const FX = {
  parts: [],   // {x,y,vx,vy,life,maxLife,size,color,glow,drag,grav,fade}
  rings: [],   // {x,y,r,vr,maxR,color,width,alpha}
  flashes: [], // {x,y,r,color,t,maxT}
  streaks: [], // {x1,y1,x2,y2,t,maxT,color,width}
  addParts: [], // one-shot additive bursts
};

export function fxBurst(x, y, opts = {}) {
  let n = opts.n ?? 14;
  // hard caps: unbounded growth during big fights was causing frame hitches
  if (FX.parts.length > 350) n = Math.min(n, 4);
  if (FX.parts.length > 500) return; // drop new bursts entirely when flooded
  const col = opts.color ?? '#ffb84a';
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (opts.speed ?? 120) * (0.3 + Math.random() * 0.9);
    FX.parts.push({
      x: x + (Math.random() - .5) * (opts.spread ?? 6),
      y: y + (Math.random() - .5) * (opts.spread ?? 6),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up ?? 30),
      life: 0, maxLife: (opts.life ?? .5) * (0.6 + Math.random() * 0.7),
      size: (opts.size ?? 3) * (0.5 + Math.random()),
      color: col, glow: opts.glow ?? 2,
      drag: opts.drag ?? 0.92, grav: opts.grav ?? 60,
    });
  }
}
export function fxRing(x, y, opts = {}) {
  if (FX.rings.length > 40) return; // ring flood guard
  FX.rings.push({
    x, y, r: opts.r0 ?? 6, vr: opts.vr ?? 420, maxR: opts.maxR ?? 90,
    color: opts.color ?? '#ffd980', width: opts.width ?? 5,
    alpha: opts.alpha ?? 0.9, squash: opts.squash ?? 1,
  });
}
export function fxFlash(x, y, opts = {}) {
  if (FX.flashes.length > 24) return; // flash flood guard
  FX.flashes.push({ x, y, r: opts.r ?? 20, color: opts.color ?? '#fff8e0', t: 0, maxT: opts.maxT ?? .18 });
}
export function fxStreak(x1, y1, x2, y2, opts = {}) {
  if (FX.streaks.length > 60) return; // streak flood guard
  FX.streaks.push({ x1, y1, x2, y2, t: 0, maxT: opts.maxT ?? .22, color: opts.color ?? '#ffe9a8', width: opts.width ?? 3 });
}
// soft radial light (ambient halos, lamp glow, fire glow) — pooled per-frame.
// Capped: each light costs a fresh gradient per frame, so overflow is dropped.
const lights = [];
export function fxLight(x, y, r, color, alpha = .3) { if (lights.length < 14) lights.push({ x, y, r, color, alpha }); }

// ================= update =================
export function fxUpdate(dt) {
  for (const p of FX.parts) {
    p.life += dt;
    p.vx *= Math.pow(p.drag, dt * 60);
    p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  FX.parts = FX.parts.filter(p => p.life < p.maxLife);
  for (const r of FX.rings) { r.r += r.vr * dt; r.alpha *= Math.pow(.05, dt); }
  if (FX.rings.length > 24) FX.rings.length = 24; // hard trim
  FX.rings = FX.rings.filter(r => r.r < r.maxR && r.alpha > .02);
  for (const f of FX.flashes) f.t += dt;
  FX.flashes = FX.flashes.filter(f => f.t < f.maxT);
  for (const s of FX.streaks) s.t += dt;
  FX.streaks = FX.streaks.filter(s => s.t < s.maxT);
  lights.length = 0;
}

// ================= draw (world-space) =================
export function fxDrawWorld() {
  // soft lights first (under everything dynamic) — gradient cached per light
  // slot so we don't allocate dozens of gradients every frame (frame hitches)
  ctx2.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    if (!l.cache || l.r !== l.cacheR) { // rebuild only when radius changes
      const g = ctx2.createRadialGradient(0, 0, 0, 0, 0, l.r);
      g.addColorStop(0, withAlpha(l.color, 1));
      g.addColorStop(1, withAlpha(l.color, 0));
      l.cache = g; l.cacheR = l.r;
    }
    ctx2.save();
    ctx2.translate(l.x, l.y);
    ctx2.globalAlpha = l.alpha;
    ctx2.fillStyle = l.cache;
    ctx2.fillRect(-l.r, -l.r, l.r * 2, l.r * 2);
    ctx2.restore();
  }
  // flashes: two-stop cached-gradient look via simple alpha circles (cheap)
  for (const f of FX.flashes) {
    const k = 1 - f.t / f.maxT;
    ctx2.globalAlpha = .5 * k;
    ctx2.fillStyle = f.color;
    ctx2.beginPath(); ctx2.arc(f.x, f.y, f.r * (1.4 - k * .4) * .6, 0, 7); ctx2.fill();
    ctx2.globalAlpha = .25 * k;
    ctx2.beginPath(); ctx2.arc(f.x, f.y, f.r * (1.4 - k * .4), 0, 7); ctx2.fill();
  }
  // streaks
  for (const s of FX.streaks) {
    const k = 1 - s.t / s.maxT;
    ctx2.globalAlpha = k * .8;
    ctx2.strokeStyle = s.color; ctx2.lineWidth = s.width * k;
    ctx2.beginPath(); ctx2.moveTo(s.x1, s.y1); ctx2.lineTo(s.x2, s.y2); ctx2.stroke();
  }
  ctx2.globalAlpha = 1;
  // particles (additive glow)
  for (const p of FX.parts) {
    const k = 1 - p.life / p.maxLife;
    const a = k * k;
    // glow core: bigger, translucent
    ctx2.globalAlpha = a * .5;
    ctx2.fillStyle = p.color;
    ctx2.beginPath(); ctx2.arc(p.x, p.y, p.size * 2.6 * p.glow, 0, 7); ctx2.fill();
    // hot core
    ctx2.globalAlpha = a;
    ctx2.beginPath(); ctx2.arc(p.x, p.y, p.size, 0, 7); ctx2.fill();
  }
  ctx2.globalAlpha = 1;
  // shockwave rings: elliptical (perspective-flattened), with inner echo
  for (const r of FX.rings) {
    ctx2.globalAlpha = r.alpha;
    ctx2.strokeStyle = r.color; ctx2.lineWidth = r.width;
    ctx2.beginPath(); ctx2.ellipse(r.x, r.y, r.r, r.r * r.squash, 0, 0, 7); ctx2.stroke();
    if (r.r > 14) {
      ctx2.globalAlpha = r.alpha * .4;
      ctx2.lineWidth = r.width * .5;
      ctx2.beginPath(); ctx2.ellipse(r.x, r.y, r.r * .72, r.r * .72 * r.squash, 0, 0, 7); ctx2.stroke();
    }
  }
  ctx2.globalAlpha = 1;
  ctx2.globalCompositeOperation = 'source-over';
}

// world ctx gets injected once
let ctx2 = null;
export function initFx(c) { ctx2 = c; }

function withAlpha(hex, a) {
  const h = hex.replace('#', '');
  const n = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
