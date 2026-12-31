// ============================================================
// br.js — "Rusthaven Royale" battle-royale mode
// 12 fighters (you + 11 AI). 5-minute grace: nobody can attack,
// everyone farms levels/gear. Then the zone shrinks; outside it
// you burn. Gear decides the endgame. Last one standing wins.
// ============================================================
import { TILE, MAP_W, MAP_H } from './world.js';

export const BR = {
  active: false,
  phase: 'idle',       // idle | grace | fight | won | lost
  fighters: [],        // AI braves: {x,y,hp,maxHp,level,gearAtk,gearArm,name,color,alive,state,target,nextThink,hitFlash}
  graceT: 0,           // countdown remaining in grace phase
  GRACE_LEN: 300,      // 5 minutes
  zone: { cx: 0, cy: 0, r: 0, targetR: 0, tx: 0, ty: 0 }, // in px, shrinking
  aliveCount: 12,
  killFeed: [],        // {text, t}
  rank: 0,             // player placement on death/win
  dmgCooldown: 0,
};

const NAMES = ['Duke', 'Rex', 'Moss', 'Vex', 'Bram', 'Cain', 'Otto', 'Rook', 'Silas', 'Gunn', 'Hale', 'Bode', 'Kane', 'Ivo'];
const COLORS = ['#d05050', '#5db6e5', '#8be26a', '#e8c04a', '#a06ad8', '#c96a8a', '#6e8aa0', '#8a6a4a', '#4a9a8a', '#c9862b', '#9a9aa0', '#7a5aa0'];

// clear a tile coordinate: probe tiles for walkable ground
function isWalkable(map, tx, ty, SOLID) {
  if (tx < 1 || ty < 1 || tx >= MAP_W - 1 || ty >= MAP_H - 1) return false;
  return !SOLID.has(map[ty * MAP_W + tx]);
}

// scatter fighters on walkable tiles around the map edges/town
function scatter(map, SOLID) {
  const spots = [];
  // six fighters cluster near the drop point (50,33) so the looting phase has
  // visible rivals you can walk to and test fights; the rest ring the map
  const ring = [[46, 30], [55, 36], [50, 40], [44, 36], [56, 30], [52, 28], [20, 20], [40, 18], [60, 22], [80, 18], [100, 22], [30, 40], [70, 40], [90, 44], [26, 58], [56, 60], [82, 58], [112, 52]];
  for (const [tx, ty] of ring) {
    if (isWalkable(map, tx, ty, SOLID)) spots.push([tx, ty]);
    else {
      // nudge search
      outer: for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        if (isWalkable(map, tx + dx, ty + dy, SOLID)) { spots.push([tx + dx, ty + dy]); break outer; }
      }
    }
  }
  return spots;
}

export function brStart() {
  BR.active = true;
  BR.phase = 'grace';
  BR.graceT = BR.GRACE_LEN;
  BR.killFeed = [];
  BR.rank = 0;
  BR.aliveCount = 12;
  // the zone exists from the drop so you can always SEE where it will close
  // during the looting phase (it only starts shrinking once grace ends)
  BR.zone = { cx: MAP_W * TILE / 2, cy: MAP_H * TILE / 2, r: 1500, targetR: 1500, tx: MAP_W * TILE / 2, ty: MAP_H * TILE / 2, timer: 45 };
  // NOTE: fighters are created in main.js on brStart (needs SOLID/map)
  return BR;
}

// main.js injects map/SOLID + the shared helpers it already has
export function brInit(map, SOLID, spawnFns) {
  BR.map = map; BR.SOLID = SOLID;
  BR.spawnFns = spawnFns;
}

// called by main.js to build the AI roster
export function brSpawnFighters(map, SOLID, mkFighter) {
  const spots = scatter(map, SOLID);
  BR.fighters = [];
  const names = [...NAMES].sort(() => Math.random() - .5);
  for (let i = 0; i < 11; i++) {
    const [tx, ty] = spots[i % spots.length];
    BR.fighters.push(mkFighter({
      name: names[i], color: COLORS[i % COLORS.length],
      x: tx * TILE + 16, y: ty * TILE + 16, level: 1,
    }));
  }
  BR.aliveCount = 12;
}
// ---- AI ----
export function brUpdate(dt, api) {
  if (!BR.active) return;
  // match over: freeze the simulation — no more zone burn or AI brawls
  if (BR.phase !== 'grace' && BR.phase !== 'fight') return;
  const t = api.now();
  // zone state machine
  if (BR.phase === 'grace') {
    BR.graceT -= dt;
    if (BR.graceT <= 0) BR.phase = 'fight'; // zone already exists from brStart
    // no fighting during grace, but fighters ROAM: loot phase feels alive
    for (const f of BR.fighters) {
      if (!f.alive) continue;
      f.hitFlash = Math.max(0, f.hitFlash - dt);
      if (f.nextThink > 0) f.nextThink -= dt;
      else {
        f.nextThink = 2 + Math.random() * 3;
        const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 260;
        f.wander = { x: f.x + Math.cos(ang) * dist, y: f.y + Math.sin(ang) * dist };
      }
      if (f.wander) {
        const d = Math.hypot(f.wander.x - f.x, f.wander.y - f.y);
        if (d > 20) api.moveFighter(f, (f.wander.x - f.x) / d, (f.wander.y - f.y) / d, dt);
      }
      f.level += dt * 0.02; // they level up during the grace too
    }
    return;
  }

  // zone shrink schedule: every 45s a new smaller circle
  const z = BR.zone;
  z.timer = (z.timer ?? 45) - dt;
  if (z.timer <= 0 && z.targetR > 180) {
    z.timer = 45;
    z.targetR = Math.max(180, z.targetR * 0.72);
    // new center biased inside the old circle
    const ang = Math.random() * Math.PI * 2;
    const off = (z.r - z.targetR) * 0.5 * Math.random();
    z.tx = z.cx + Math.cos(ang) * off; z.ty = z.cy + Math.sin(ang) * off;
  }
  // ease current circle toward target
  if (z.r > z.targetR) {
    const k = Math.min(1, dt * 0.35);
    z.r += (z.targetR - z.r) * k;
    z.cx += (z.tx - z.cx) * k; z.cy += (z.ty - z.cy) * k;
  }

  // AI fighters think + fight
  for (const f of BR.fighters) {
    if (!f.alive) continue;
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    // zone burn
    const dz = Math.hypot(f.x - z.cx, f.y - z.cy);
    if (dz > z.r) {
      f.hp -= 6 * dt * (1 + (BR.aliveCount < 6 ? 1 : 0));
      if (Math.random() < dt * 6) api.fx(f.x, f.y - 20, '#e8a13a');
      if (f.hp <= 0) killFighter(f, api, 'the zone');
    }
    // pick target: nearest living fighter (incl. player)
    if (f.nextThink > 0) f.nextThink -= dt;
    else {
      f.nextThink = 0.6 + Math.random() * 0.5;
      const cands = [{ x: api.player.x, y: api.player.y, isPlayer: true }, ...BR.fighters.filter(o => o.alive && o !== f)];
      let best = null, bd = 1e9;
      for (const c of cands) { const d = Math.hypot(c.x - f.x, c.y - f.y); if (d < bd && d > 1) { bd = d; best = c; } }
      f.target = bd < 420 ? best : null;
      if (!f.target) {
        // drift toward zone center
        f.wander = { x: z.cx + (Math.random() - .5) * z.r * .8, y: z.cy + (Math.random() - .5) * z.r * .8 };
      }
    }
    const tgt = f.target;
    let mx = 0, my = 0;
    if (tgt) {
      const d = Math.hypot(tgt.x - f.x, tgt.y - f.y) || 1;
      if (d > 34) { mx = (tgt.x - f.x) / d; my = (tgt.y - f.y) / d; }
      else if (tgt.isPlayer) api.tryHitPlayer(f);
      else {
        // AI vs AI brawl
        tgt.hp -= 8 * dt * (1 + f.level * .12) * (1 - Math.min(.6, tgt.gearArm * .05));
        tgt.hitFlash = .15;
        if (tgt.hp <= 0) killFighter(tgt, api, f.name);
      }
    } else if (f.wander) {
      const d = Math.hypot(f.wander.x - f.x, f.wander.y - f.y);
      if (d > 20) { mx = (f.wander.x - f.x) / d; my = (f.wander.y - f.y) / d; }
    }
    api.moveFighter(f, mx, my, dt);
    // level-up drip: fighters get stronger over time like the player farming
    f.level += dt * 0.02;
  }

  // player zone burn handled in main.js (shared hurtPlayer path)
}

function killFighter(f, api, by) {
  if (!f.alive) return;
  f.alive = false;
  BR.aliveCount--;
  BR.killFeed.unshift({ text: `${by} downed ${f.name}`, t: 0 });
  BR.killFeed = BR.killFeed.slice(0, 5);
  api.onKill(f, by);
  // ANY death can end the match — AI-vs-AI, zone burn, or your bullets.
  // Only the player can win: aliveCount includes the player, so 1 = just you.
  if (BR.aliveCount <= 1 && BR.phase === 'fight') { BR.phase = 'won'; api.onWin(); }
}

export function brPlayerKilledBy(api, by) {
  BR.rank = BR.aliveCount; // current alive count = your placement
  BR.phase = 'lost';
  api.onPlayerDeath(by);
}

// player kills an AI — the win check lives in killFighter now
export function brCreditKill(api, f, byName) {
  killFighter(f, api, byName);
}

// HUD text for main.js to render
export function brHudLines() {
  if (!BR.active) return [];
  const lines = [];
  if (BR.phase === 'grace') lines.push(`GRACE: ${Math.ceil(BR.graceT)}s — no attacks allowed`);
  if (BR.phase === 'fight') lines.push(`ALIVE: ${BR.aliveCount} · ZONE shrinking`);
  for (const k of BR.killFeed) lines.push(k.text);
  return lines;
}
