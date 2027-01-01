// ============================================================
// br.js — "Drovik Kings" battle-royale mode
// 12 fighters (you + 11 AI). 5-minute grace: nobody can attack,
// everyone farms levels/gear. Then the zone shrinks; outside it
// you burn. Gear decides the endgame. Last one standing wins.
// ============================================================
import { TILE, MAP_W, MAP_H } from './world.js';

export const BR = {
  active: false,
  mode: 'solo',        // solo | coop — coop: last TEAM wins, allies share victory
  phase: 'idle',       // idle | grace | fight | won | lost
  fighters: [],        // AI braves: {x,y,hp,maxHp,level,gearAtk,gearArm,name,color,alive,state,target,nextThink,hitFlash}
  graceT: 0,           // countdown remaining in grace phase
  GRACE_LEN: 30,       // back to 30 seconds — 90 felt way too long to wait for the fight
  zone: { cx: 0, cy: 0, r: 0, targetR: 0, tx: 0, ty: 0 }, // in px, shrinking
  aliveCount: 12,
  killFeed: [],        // {text, t}
  rank: 0,             // player placement on death/win
  spectating: false,   // true after death: ghost camera follows the survivors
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
  BR.spectating = false;   // fresh match: you're a fighter again, not a ghost
  BR.aliveCount = 12;
  // the zone exists from the drop so you can always SEE where it will close
  // during the looting phase (it only starts shrinking once grace ends)
  // bigger starting zone + slower shrink = longer matches. Early circles give
  // 70s to loot the whole map, late ones 18s so the endgame still tightens up.
  BR.zone = { cx: MAP_W * TILE / 2, cy: MAP_H * TILE / 2, r: 2600, targetR: 2600, tx: MAP_W * TILE / 2, ty: MAP_H * TILE / 2, timer: 70 };
  // NOTE: fighters are created in main.js on brStart (needs SOLID/map)
  return BR;
}

// main.js injects map/SOLID + the shared helpers it already has
export function brInit(map, SOLID, spawnFns) {
  BR.map = map; BR.SOLID = SOLID;
  BR.spawnFns = spawnFns;
}

// called by main.js to build the AI roster
export function brSpawnFighters(map, SOLID, mkFighter, realPlayers = [], coop = false) {
  const spots = scatter(map, SOLID);
  BR.fighters = [];
  const names = [...NAMES].sort(() => Math.random() - .5);
  const classes = ['echo', 'magnet', 'dash'];
  // fill the match to 12: real players first (they render via mp.js), then bots
  // co-op: 3 allied bots fight WITH you, the rest are hostiles
  const allyCount = (coop || BR.mode === 'coop') ? 3 : 0;
  const botCount = Math.max(0, 11 - allyCount - realPlayers.length);
  for (let i = 0; i < allyCount; i++) {
    const [tx, ty] = spots[i % spots.length];
    BR.fighters.push(mkFighter({
      name: names[i], color: '#8be26a',        // allies glow green like the karma-good color
      cls: classes[i % 3], ally: true,
      x: (tx + 1) * TILE + 16, y: ty * TILE + 16, level: 1,
    }));
  }
  for (let i = allyCount; i < allyCount + botCount; i++) {
    const [tx, ty] = spots[i % spots.length];
    // bots pick a class too — same roster as the player: echo/magnet/dash
    BR.fighters.push(mkFighter({
      name: names[i], color: COLORS[i % COLORS.length],
      cls: classes[i % 3],
      x: tx * TILE + 16, y: ty * TILE + 16, level: 1,
    }));
  }
  BR.aliveCount = 12;
}
// ---- AI ----
export function brUpdate(dt, api) {
  if (!BR.active) return;
  // match over: freeze the simulation — no more zone burn or AI brawls.
// SPECTATE EXCEPTION: after the player dies ('lost') the match must KEEP
// running — the ghost camera watches the survivors finish the game.
  if (BR.phase !== 'grace' && BR.phase !== 'fight' && !(BR.phase === 'lost' && BR.spectating)) return;
  const t = api.now();
  // TRUTH PASS: aliveCount is always derived from who is actually alive —
  // kills through any path (bullets, fists, GL splash, zone, AI brawl) keep
  // the counter honest. No more "8 alive" with nobody on the map.
  BR.aliveCount = 1 + BR.fighters.filter(f => f.alive).length;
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

  // zone shrink schedule: early circles take their time; the last 5 shrink
  // fast and often so endgames take minutes, not an afternoon
  const z = BR.zone;
  z.timer = (z.timer ?? 45) - dt;
  const shrinkNum = Math.round(Math.log(z.targetR / 180) / Math.log(1 / 0.72)) ; // how deep we are
  const lateGame = z.targetR < 900;                     // ~last 5 circles
  if (z.timer <= 0 && z.targetR > 180) {
    z.timer = lateGame ? 18 : 70;                        // longer circles: matches last, loot matters
    z.targetR = Math.max(180, z.targetR * (lateGame ? 0.68 : 0.78)); // gentler squeeze
    // new center biased inside the old circle
    const ang = Math.random() * Math.PI * 2;
    const off = (z.r - z.targetR) * 0.5 * Math.random();
    z.tx = z.cx + Math.cos(ang) * off; z.ty = z.cy + Math.sin(ang) * off;
  }
  // ease current circle toward target — late game it MOVES faster
  if (z.r > z.targetR) {
    const k = Math.min(1, dt * (lateGame ? 0.9 : 0.35));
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
      continue; // dead this frame — skip AI logic
    }
    // DRIFT BACK TO THE ZONE: fighters far outside circle beeline home so
    // nobody idles out in a corner while the counter says they're alive
    if (dz > z.r * 0.9) {
      const ang = Math.atan2(z.cy - f.y, z.cx - f.x);
      api.moveFighter(f, Math.cos(ang), Math.sin(ang), dt);
      continue;
    }
    // STUCK DETECTION: track each fighter's movement. If they haven't moved
    // meaningfully in 0.8s while trying to go somewhere, they're snagged —
    // pick a fresh wander target ALONG the wall (tangential hop) instead of
    // a random angle that might just grind the same wall again. Escalating:
    // second consecutive unstick hops further (240px) to clear corners.
    const moved = Math.hypot(f.x - (f._lx ?? f.x), f.y - (f._ly ?? f.y));
    f._lx = f.x; f._ly = f.y;
    f._stuckT = (f._stuckT || 0) + dt;
    if (f._stuckT > 0.8) {
      if (moved < 5 && (f.target || f.wander)) {
        const lastAng = f._unstickAng;
        // hop at a fresh angle; if we just unstuck this way, try a different angle
        const ang = lastAng === undefined ? Math.random() * Math.PI * 2 : (lastAng + Math.PI * (0.5 + Math.random() * 0.5));
        const hop = f._justUnstuck ? 240 : 140;
        f.wander = { x: f.x + Math.cos(ang) * hop, y: f.y + Math.sin(ang) * hop };
        f.target = null; f.nextThink = 0.2;
        f._unstickAng = ang;
        f._justUnstuck = true;
      } else {
        f._justUnstuck = false; // moving fine again — reset escalation
      }
      f._stuckT = 0;
    }
    // PICK A FIGHT: instead of only chasing targets within 420px, a bored
    // fighter (no target for a while) head-hunts the nearest living rival
    // anywhere on the map — bots find each other, matches actually end
    if (f.nextThink > 0) f.nextThink -= dt;
    else {
      f.nextThink = 0.6 + Math.random() * 0.5;
      // hunt radius grows as the match drags on — late game, everyone converges.
      // CRITICAL: the PLAYER is weighted double — bots want the human, not
      // just the nearest bot. This is why "no bot ever attacks me" happened:
      // the nearest bot was usually another bot, and the player got ignored.
      // Candidate targets: living fighters only — and NEVER the player once
      // they're dead (spectating ghosts must not be chased or struck).
      const cands = [...BR.fighters.filter(o => o.alive && o !== f)];
      if (!BR.spectating) cands.push({ x: api.player.x, y: api.player.y, isPlayer: true });
      let best = null, bd = 1e9;
      for (const c of cands) {
        let d = Math.hypot(c.x - f.x, c.y - f.y);
        if (c.isPlayer) d *= 0.55;               // the human looks 2x closer
        if (d < bd && d > 1) { bd = d; best = c; }
      }
      const huntR = 500 + Math.max(0, 60 - BR.aliveCount) * 70;
      f.target = bd < huntR ? best : null;
      if (!f.target) {
        // drift toward zone center, biased toward the last known rival so
        // bots cluster into endgame brawls instead of orbiting empty space
        f.wander = {
          x: z.cx + (Math.random() - .5) * z.r * .8 + (best ? (best.x - z.cx) * .25 : 0),
          y: z.cy + (Math.random() - .5) * z.r * .8 + (best ? (best.y - z.cy) * .25 : 0),
        };
      }
    }
    const tgt = f.target;
    let mx = 0, my = 0;
    // ghost safety: if the current target is the (now dead) player, drop it
    if (tgt && tgt.isPlayer && BR.spectating) f.target = null;
    if (tgt && !tgt.isPlayer) {
      const d = Math.hypot(tgt.x - f.x, tgt.y - f.y) || 1;
      if (d > 34) { mx = (tgt.x - f.x) / d; my = (tgt.y - f.y) / d; }
      else if (tgt.isPlayer) {
        api.tryHitPlayer(f);
      } else {
        // AI vs AI brawl: chunky strikes on a cooldown (like the player-vs-AI
        // cadence) instead of a weak per-second drip — brawls resolve fast.
        if (!f.strikeCd) f.strikeCd = 0;
        f.strikeCd -= dt;
        if (f.strikeCd <= 0) {
          f.strikeCd = 0.9;
          const hit = Math.round((8 + f.level * 2 + (f.gearAtk || 0) * 2) * (1 - Math.min(.6, (tgt.gearArm || 0) * .05)));
          tgt.hp -= hit;
          tgt.hitFlash = .15;
          if (api.floatDmg) api.floatDmg(tgt.x, tgt.y - 46, '-' + hit, '#e8a13a');
          if (tgt.hp <= 0) killFighter(tgt, api, f.name);
        }
      }
    } else if (f.wander) {
      const d = Math.hypot(f.wander.x - f.x, f.wander.y - f.y);
      if (d > 20) { mx = (f.wander.x - f.x) / d; my = (f.wander.y - f.y) / d; }
    }
    // LOOTING: during grace, fighters grab nearby guns/gear like players do —
    // arming themselves means the fight phase is a real gunfight, not 12
    // shirtless brawlers slapping each other.
    if (BR.phase === 'grace' && api.grabLoot) {
      f.nextGrab = (f.nextGrab || 0) - dt;
      if (f.nextGrab <= 0) {
        f.nextGrab = 0.4 + Math.random() * 0.4;
        api.grabLoot(f);
      }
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
  // SOLO: only the player can win (aliveCount includes the player, 1 = you).
  // CO-OP: friendly fighters (tagged ally:true) share the victory — if only
  // allies remain, the whole squad wins together.
  if (BR.phase === 'fight') {
    const living = BR.fighters.filter(f => f.alive);
    // the PLAYER counts toward aliveCount while alive; after death we're just
    // spectating, so the win check must be based on the AI roster alone
    const playerAlive = !BR.spectating;
    const humansLeft = playerAlive ? 1 : 0;
    if (BR.mode === 'coop') {
      if (living.length === 0) { BR.phase = 'won'; api.onWin(); }   // squad sweep
    } else if (BR.aliveCount <= humansLeft) {
      // nobody left but (maybe) the player
      BR.phase = 'won';
      if (humansLeft === 1) api.onWin();
      else api.onSpectateEnd(living[0]);   // a bot took the crown
    }
  }
}

export function brPlayerKilledBy(api, by) {
  BR.rank = BR.aliveCount; // current alive count = your placement
  BR.phase = 'lost';
  BR.spectating = true;    // stay in the match as a ghost — watch it end
  trauma = 0;              // kill the screenshake dead, right now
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
  if (BR.phase === 'grace') lines.push(`GRACE: ${Math.ceil(BR.graceT)}s — loot up, no attacks yet`);
  if (BR.phase === 'fight') lines.push(`ALIVE: ${BR.aliveCount} · ZONE shrinking`);
  for (const k of BR.killFeed) lines.push(k.text);
  return lines;
}
