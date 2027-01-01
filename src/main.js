import { P } from './palette.js';
import { buildMap, TILE, MAP_W, MAP_H, SOLID, tileColor, buildings, T } from './world.js';
import { NPCS, ARTIFACTS, KARMA } from './npcs.js';
import { SFX } from './sound.js';
import { INTERIORS } from './interiors.js';
import { FX, fxBurst, fxRing, fxFlash, fxStreak, fxLight, fxUpdate, fxDrawWorld, initFx } from './fx.js';
import { BR, brStart, brUpdate, brSpawnFighters, brCreditKill, brPlayerKilledBy, brHudLines } from './br.js';
import { startMenuMusic, startGameMusic, backToMenu, toggleMusic, nextTrack, volumeUp, volumeDown } from './music.js';
import { buildClassFrames } from './avatars.js';
import { connectMp, mpActive, mpUpdate, mpSendShot, mpSendGrenade, mpSendHit, mpCancel, mpResize, getRemotes, myMpId, mpIsQueued } from './mp.js';

// browser autoplay: music may only start inside a user gesture — hook every
// first key/click on the intro screen. ENTER does double duty (start game + music)
let musicPrimed = false;
function firstGestureMusic() {
  if (musicPrimed) return;
  // don't hijack clicks on the mode buttons — SOLO/ONLINE start their own music
  if (event && event.target && event.target.closest && event.target.closest('#soloBtn,#mpBtn,#charcard,.charcard')) return;
  musicPrimed = true;
  if (!started) startMenuMusic();
}
addEventListener('keydown', firstGestureMusic);
addEventListener('click', firstGestureMusic);
window.__musicStartMenu = () => { musicPrimed = true; startMenuMusic(); };
// the MUSIC button: first click starts the menu track, later clicks toggle on/off
window.__musicBtnClick = () => {
  if (!started && !musicPrimed) { window.__musicStartMenu(); return; }
  toggleMusic();
};
window.__musicNext = nextTrack;
window.__musicVolUp = volumeUp;
window.__musicVolDown = volumeDown;
window.__musicToggle = toggleMusic;
window.__musicToGame = startGameMusic;
window.__musicToMenu = backToMenu;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
initFx(ctx);

const SPR = 56;
// keyed canvases are trimmed to the character; record the drawn size per image
// so drawSprite can scale every sprite to the same on-screen height
const sprSize = {}; // name -> {w,h} of source
const imgs = {};

// Chroma-key flat backgrounds out of generated sprites: flood-fill from the
// corners, clearing near-uniform border color so opaque-background generations
// still draw cleanly. Runs once per image after load.
function keyOutBackground(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const px = d.data, W = c.width, H = c.height;
  const at = (x, y) => (y * W + x) * 4;
  // sample the average corner color
  const corners = [at(0, 0), at((W - 1) * 4 % (W * 4), 0), 0, 0];
  corners[1] = at(W - 1, 0); corners[2] = at(0, H - 1); corners[3] = at(W - 1, H - 1);
  let r = 0, gg = 0, b = 0;
  for (const ci of corners) { r += px[ci]; gg += px[ci + 1]; b += px[ci + 2]; }
  r /= 4; gg /= 4; b /= 4;
  const tol = 10; // tight: only the flat background itself, never character colors
  const match = i => Math.abs(px[i] - r) < tol && Math.abs(px[i + 1] - gg) < tol && Math.abs(px[i + 2] - b) < tol;
  // BFS flood fill from all border pixels
  const seen = new Uint8Array(W * H);
  const stack = [];
  for (let x = 0; x < W; x++) { stack.push(x, 0, x, H - 1); }
  for (let y = 0; y < H; y++) { stack.push(0, y, W - 1, y); }
  while (stack.length) {
    const y = stack.pop(), x = stack.pop();
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const idx = y * W + x;
    if (seen[idx]) continue;
    seen[idx] = 1;
    const i = idx * 4;
    if (!match(i)) continue;
    px[i + 3] = 0;
    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }
  // trim to the opaque bounding box so the character fills the sprite box
  let minX = W, minY = H, maxX = 0, maxY = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (px[(y * W + x) * 4 + 3] > 20) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  if (maxX <= minX || maxY <= minY) { g.putImageData(d, 0, 0); return c; }
  const tw = maxX - minX + 1, th = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = tw; out.height = th;
  out.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
  out.__srcName = img.__srcName;
  return out;
}
const IMG_NAMES = ['player', 'player-front', 'player-back', 'ally', 'ally-front', 'enemy', 'enemy-front',
  // class sprites: chosen on the start screen — echo (time), magnet (hook), dash (sprint)
  'char-echo', 'char-echo-back', 'char-magnet', 'char-dash',
  'char-echo-side', 'char-magnet-side', 'char-dash-side',
  'char-magnet-back', 'char-dash-back',
  // PYTHON-GENERATED echo side-run frames (sprites-echo/run_right_00..07.png):
  // copied into assets/ as char-echo-srun-1..8 — a real side run cycle for echo
  'char-echo-srun-1', 'char-echo-srun-2', 'char-echo-srun-3', 'char-echo-srun-4',
  'char-echo-srun-5', 'char-echo-srun-6', 'char-echo-srun-7', 'char-echo-srun-8',
  'char-echo-idle-1', 'char-echo-idle-2', 'char-echo-idle-3', 'char-echo-idle-4',
  // REAL AI-generated run frames for all 3 classes (4 side + 4 back each):
  'char-echo-run-side-1', 'char-echo-run-side-2', 'char-echo-run-side-3', 'char-echo-run-side-4',
  'char-echo-run-back-1', 'char-echo-run-back-2', 'char-echo-run-back-3', 'char-echo-run-back-4',
  'char-magnet-run-side-1', 'char-magnet-run-side-2', 'char-magnet-run-side-3', 'char-magnet-run-side-4',
  'char-magnet-run-back-1', 'char-magnet-run-back-2', 'char-magnet-run-back-3', 'char-magnet-run-back-4',
  'char-dash-run-side-1', 'char-dash-run-side-2', 'char-dash-run-side-3', 'char-dash-run-side-4',
  'char-dash-run-back-1', 'char-dash-run-back-2', 'char-dash-run-back-3', 'char-dash-run-back-4',
  // eslint-disable-next-line
  // per-class front-run frames are derived canvas copies of the class portraits
  'player-walk-front-1', 'player-walk-front-2', 'player-walk-side-1', 'player-walk-side-2', 'player-walk-back-1', 'player-walk-back-2',
  'player-idle-1', 'player-idle-2', 'player-idle-3',
  'player-idle-new-1', 'player-idle-new-2', 'player-idle-new-3',
  'player-punch-1', 'player-punch-2',
  'player-walk3-1', 'player-walk3-2', 'player-walk3-3',
  'player-run-front-1', 'player-run-front-2', 'player-run-front-3', 'player-run-front-4',
  'player-run-back-1', 'player-run-back-2', 'player-run-back-3', 'player-run-back-4',
  'player-run-side-1', 'player-run-side-2', 'player-run-side-3', 'player-run-side-4',
  'enemy2-1', 'enemy2-2', 'ally2-1', 'ally2-2'];
for (const n of IMG_NAMES) {
  imgs[n] = new Image();
  // relative so the game also works when hosted in a GitHub Pages subpath
  imgs[n].src = new URL(`../assets/${n}.png`, import.meta.url).href;
}
const okImg = n => {
  const i = imgs[n];
  if (!i) return false;
  // HTMLImageElement uses .complete/.naturalWidth; keyed canvases are always ready
  if (i.tagName === 'CANVAS') return true;
  return i.complete && i.naturalWidth > 0;
};
// how tall (in px) the *character* is in each sprite source, so all sprites
// draw at a consistent on-screen size regardless of padding in the source file
const SPRITE_H = 78; // logical character height each sprite is scaled to
function drawSpriteScaled(name, x, y, size) {
  const img = imgs[name];
  if (!img) return;
  if (img.tagName !== 'CANVAS' && (!img.complete || !img.naturalWidth)) return;
  const srcW = img.naturalWidth || img.width, srcH = img.naturalHeight || img.height;
  // uniform scale so the tallest axis fills the requested box
  const s = size / Math.max(srcW, srcH);
  const w = srcW * s, h = srcH * s;
  ctx.drawImage(img, x + (size - w) / 2, y + (size - h), w, h);
}
// keyed images get swapped in as canvases once loaded
for (const n of Object.keys(imgs)) {
  imgs[n].addEventListener('load', () => { try { const c = keyOutBackground(imgs[n]); c.__real = true; imgs[n] = c; } catch (e) { /* keep original */ } });
}

// ---- class run frames derived FROM the AI portraits ----
// no recoloring, no alien body: we slice the class's own portrait into
// direction variants so every frame is unmistakably the same character
const CLASS_DIRS = {
  echo: { base: 'char-echo', back: 'char-echo-back', side: 'char-echo-side' },
  magnet: { base: 'char-magnet', back: 'char-magnet-back', side: 'char-magnet-side' },
  dash: { base: 'char-dash', back: 'char-dash-back', side: 'char-dash-side' },
};
function buildClassDirectionFrames() {
  for (const [cls, d] of Object.entries(CLASS_DIRS)) {
    const base = imgs[d.base];
    if (!base || !base.complete || !base.naturalWidth) { setTimeout(buildClassDirectionFrames, 400); return; }
    const src = keyOutBackground(base);
    const W = src.naturalWidth || src.width, H = src.naturalHeight || src.height;
    const mk = (transform) => {
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      transform(g);
      return c;
    };
    // CLASS TINT: recolor the proven player-run frames (the original blue
    // character's 12-frame set) so every class runs with the SAME good
    // animation, only in its own color — no squash hacks, no AI frames
    const TINT = { echo: '#a97fe0', magnet: '#e0963a', dash: '#4fb7e8' }[cls] || null;
    const tinted = (frameName) => {
      const im = imgs[frameName];
      if (!im || !im.complete || !im.naturalWidth) return null;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
      const s = Math.min(W / iw, H / ih);
      g.drawImage(im, (W - iw * s) / 2, (H - ih * s), iw * s, ih * s);
      if (TINT) {
        g.globalCompositeOperation = 'source-atop';
        g.globalAlpha = 0.38;
        g.fillStyle = TINT;
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
      return c;
    };
    // run frames per direction: real directional sprites when available
    // (side profile, back view) with per-frame stride, else derived variants
    const sideImg = (d.side && imgs[d.side] && imgs[d.side].complete) ? keyOutBackground(imgs[d.side]) : null;
    const backImg = (d.back && imgs[d.back] && imgs[d.back].complete) ? keyOutBackground(imgs[d.back]) : null;
    // a real frame is a generated PNG (char-<cls>-run-side/back-<f>); if it loaded,
    // NEVER overwrite it with a squash-derived copy — that killed the run cycle
    const realFrame = (dir, f) => {
      const im = imgs[`char-${cls}-run-${dir}-${f}`];
      if (!im) return null;
      // A canvas counts as real ONLY if flagged real (set by the keyed swap of
      // a real PNG, or when we insert a real frame); unflagged = fallback.
      if (im.tagName === 'CANVAS') return (im.__real && im.width && im.height) ? im : null;
      return (im.complete && im.naturalWidth) ? im : null;
    };
    for (let f = 1; f <= 4; f++) {
      const stride = f % 2 === 1 ? 0.04 : -0.04;   // subtle per-frame squash
      const strideShift = (f === 1 || f === 3) ? 2 : -1;  // leg offset per frame
      // ALL-OR-NOTHING per direction: if ANY of the 4 frames in a direction is
      // a derived canvas (different padding/size than the real PNGs), the
      // REAL frames must not be used either — mixing them makes the character
      // visibly pump bigger/smaller every other frame (echo's grow/shrink bug).
      const allReal = dir => [1, 2, 3, 4].every(g => realFrame(dir, g));
      const useRealFront = allReal('front');
      const useRealBack = allReal('back');
      const useRealSide = allReal('side');
      const realFront = useRealFront ? realFrame('front', f) : null;
      if (realFront) { imgs[`char-${cls}-run-front-${f}`] = realFront; imgs[`char-${cls}-fb-run-front-${f}`] = realFront; }
      // NEVER derive from the generic player frames (the old blue avatar) —
      // always from the class's OWN portrait, with stride squash
      imgs[`char-${cls}-fb-run-front-${f}`] = mk(g => {
        g.translate(W / 2, H); g.scale(1 + stride, 1 - stride); g.translate(-W / 2, -H); g.drawImage(src, 0, 0);
      });
      // the generated 'back' sets alternate true back views (even frames)
      // with 3/4 side views (odd frames) — for the up-cycle use ONLY the
      // real back views so running north never shows a turned character
      // REAL generated frames win, always. Tinted generic frames are only a
      // fallback while the real PNGs load. (Overwriting real frames with
      // tinted copies was the "works, then breaks again" bug.)
      // FALLBACKS live under their own '-fb' keys and NEVER overwrite the
      // real frame's Image element — overwriting it killed its load-listener,
      // so the real PNG never swapped in (the reload lottery bug).
      const rf = useRealBack ? realFrame('back', f) : null;
      if (rf) { imgs[`char-${cls}-run-back-${f}`] = rf; imgs[`char-${cls}-fb-run-back-${f}`] = rf; }
      imgs[`char-${cls}-fb-run-back-${f}`] = mk(g => {
        if (backImg) {
          // real back sprite, scaled into the front box + stride bob
          const bw = backImg.naturalWidth || backImg.width, bh = backImg.naturalHeight || backImg.height;
          const s = Math.min(W / bw, H / bh);
          g.drawImage(backImg, (W - bw * s) / 2, (H - bh * s) + strideShift, bw * s, bh * s);
        } else { g.translate(W, 0); g.scale(-1, 1); g.filter = 'brightness(0.75) contrast(1.1)'; g.drawImage(src, 0, 0); }
      });
      const rfS = useRealSide ? realFrame('side', f) : null;
      if (rfS) { imgs[`char-${cls}-run-side-${f}`] = rfS; imgs[`char-${cls}-fb-run-side-${f}`] = rfS; }
      else imgs[`char-${cls}-fb-run-side-${f}`] = mk(g => {
        if (sideImg) {
          // REAL side profile from its own sprite + per-frame stride offset
          const sw = sideImg.naturalWidth || sideImg.width, sh = sideImg.naturalHeight || sideImg.height;
          const s = Math.min(W / sw, H / sh);
          g.drawImage(sideImg, (W - sw * s) / 2, (H - sh * s) + (f % 2 ? strideShift : -strideShift * .5), sw * s, sh * s);
        } else {
          // fallback: class portrait squashed to 72% — reads as profile-ish
          g.translate(W / 2, 0); g.scale(0.72, 1); g.translate(-W / 2, 0); g.drawImage(src, 0, 0);
        }
      });
    }
    // punch frames: the class's own side portrait lunging (real profile punch)
    const punchSrc = sideImg || src;
    const pW = sideImg ? (sideImg.naturalWidth || sideImg.width) : W;
    const pH = sideImg ? (sideImg.naturalHeight || sideImg.height) : H;
    imgs[`char-${cls}-punch-1`] = mk(g => {
      g.translate(W / 2, H); g.rotate(-0.12); g.scale(1.06, 0.98); g.translate(-W / 2, -H);
      g.drawImage(punchSrc, (W - pW) / 2, H - pH, pW, pH);
    });
    imgs[`char-${cls}-punch-2`] = mk(g => {
      g.translate(W / 2, H); g.rotate(0.1); g.scale(0.96, 1.03); g.translate(-W / 2, -H);
      g.drawImage(punchSrc, (W - pW) / 2, H - pH, pW, pH);
    });
  }
}
let dirTries = 0;
function dirRetry() {
  buildClassDirectionFrames();
  const need = !imgs['char-dash-run-front-4'] || !imgs['char-magnet-run-side-4'] || !imgs['char-echo-run-back-4'];
  if (need && dirTries++ < 120) setTimeout(dirRetry, 120);  // faster retries, more of them
}
dirRetry();
// REAL PNG frames arrive asynchronously — rebuild the class frame sets when
// each lands, otherwise the derived-canvas fallback sticks until reload
// (that was the "generic blue tracksuit while running" bug)
for (const cls of ['echo', 'magnet', 'dash']) {
  for (let f = 1; f <= 4; f++) {
    for (const dir of ['side', 'back']) {
      const n = `char-${cls}-run-${dir}-${f}`;
      imgs[n].addEventListener('load', () => { try { buildClassDirectionFrames(); } catch (e) {} });
    }
  }
}
// THE PERMANENT FIX for "works, then breaks again": poll until every real
// class run frame has actually been swapped into imgs. The load-listeners
// above can miss rebuilds (keyed canvas swap replaces the element they hang
// on), and one missed rebuild leaves an identical-standstill fallback in all
// 4 frames — the frozen-front-run bug. Polling makes the swap deterministic.
let realFramePolls = 0;
function pollRealFrames() {
  let allReal = true;
  for (const cls of ['echo', 'magnet', 'dash']) {
    for (let f = 1; f <= 4; f++) {
      for (const dir of ['side', 'back']) {
        const n = `char-${cls}-run-${dir}-${f}`;
        const im = imgs[n];
        const isReal = im && (im.tagName === 'CANVAS'
          ? !!im.__real
          : (im.complete && im.naturalWidth > 0));
        if (!isReal) allReal = false;
      }
    }
  }
  if (!allReal && realFramePolls++ < 200) {
    try { buildClassDirectionFrames(); } catch (e) {}
    setTimeout(pollRealFrames, 300);
  }
}
pollRealFrames();
// Once ALL real frames have landed, stop rebuilding: from this point the real
// entries in imgs are only ever read, never overwritten by fallbacks, so the
// animation can't regress after a reload (the 'works then breaks again' bug).

// pick a sprite key: idle directional, or a 2-frame walk cycle when moving
// walkT accumulates while moving; frame = 0/1 alternating
function spriteFor(base, facing, moving, walkT) {
  // redesigned 3-frame cycles take priority when available
  if (base === 'player') {
    // ONE AVATAR ONLY: the player is always the proven original character
    // (the 'player-*' frame set that always animated correctly). The skill
    // chosen in the menu changes the ABILITY, never the body — no class
    // sprites, no reload lottery.
    if (player && player.punchAnim > 0) {
      const pk = `player-punch-${player.punchAnim > .11 ? 1 : 2}`;
      if (okImg(pk)) return pk;
    }
    const f3 = (Math.floor((moving ? walkT : performance.now() / 1000) * 6) % 3) + 1; // 6 fps
    if (moving) {
      // 4-frame run cycles at 10fps — much livelier than the old 2-frame walk
      const f4 = (Math.floor(walkT * 10) % 4) + 1;
      const runKey = facing === 'down' ? `player-run-front-${f4}`
        : facing === 'up' ? `player-run-back-${f4}`
        : `player-run-side-${f4}`;
      if (okImg(runKey)) return runKey; // left-facing flips the whole player draw
      const key = facing === 'down' ? `player-walk-front-${(Math.floor(walkT * 7) % 2) + 1}`
        : facing === 'up' ? `player-walk-back-${(Math.floor(walkT * 7) % 2) + 1}`
        : `player-walk3-${f3}`;
      if (okImg(key)) return key;
      const old = facing === 'down' ? `player-walk-front-${(Math.floor(walkT * 7) % 2) + 1}`
        : facing === 'up' ? `player-walk-back-${(Math.floor(walkT * 7) % 2) + 1}`
        : `player-walk-side-${(Math.floor(walkT * 7) % 2) + 1}`;
      if (okImg(old)) return old;
    } else {
      // new-style idle: 3-frame breathing loop (falls back to the old idle)
      const fk = 'player-idle-new-' + ((Math.floor(performance.now() / 350) % 3) + 1);
      if (okImg(fk)) return fk;
      if (okImg('player-idle-' + f3)) return 'player-idle-' + f3;
    }
  }
  if (base === 'enemy') {
    const f2 = (Math.floor(performance.now() / 500) % 2) + 1;
    if (okImg('enemy2-' + f2)) return 'enemy2-' + f2;
  }
  if (base === 'ally') {
    const f2 = (Math.floor(performance.now() / 700) % 2) + 1;
    if (okImg('ally2-' + f2)) return 'ally2-' + f2;
  }
  if (facing === 'down') return okImg(base + '-front') ? base + '-front' : base;
  if (facing === 'up') return okImg(base + '-back') ? base + '-back' : base;
  return base;
}

const map = buildMap();
let started = false;
// inline-fallback bridge: the SOLO button may have hidden the intro before
// this module finished loading (slow/cached network). If so, start the match
// now instead of leaving the player staring at a hidden screen.
if (window.__inlineSoloStarted && !started) {
  started = true;
  brStartRoyale();
  startGameMusic();
}
// Battle Royale is the only mode now — story content stays dormant.

// ================= BATTLE ROYALE (Drovik Kings) =================
// 12 fighters, 5-min grace to level up, then the zone shrinks and the
// last one standing wins. AI opponents for now; online PvP can layer on.
function brMkFighter(o) {
  return { ...o, hp: 100, maxHp: 100, gearAtk: 2, gearArm: 1, alive: true, hitFlash: 0, target: null, nextThink: 0, wander: null, w: 20, h2: 30 };
}
// live reference — BR.fighters gets REPLACED by brSpawnFighters(), so a
// captured array would go stale (that was the invisible-bots bug)
const brFighters = () => BR.fighters;
const BR_NEAR_SPAWNS = [[46, 30], [55, 36], [50, 40]];
function brFighterSpot(i, spots) {
  if (i < BR_NEAR_SPAWNS.length) {
    const [tx, ty] = BR_NEAR_SPAWNS[i];
    if (isBrTileFree(tx, ty)) return [tx, ty];
  }
  return spots[i % spots.length];
}
function isBrTileFree(tx, ty) {
  if (tx < 1 || ty < 1 || tx >= MAP_W - 1 || ty >= MAP_H - 1) return false;
  return !SOLID.has(map[ty * MAP_W + tx]);
}
function brApi() {
  return {
    now: () => performance.now(),
    player: { get x() { return player.x; }, get y() { return player.y; } },
    fx: (x, y, c) => fxBurst(x, y, { n: 2, color: c, speed: 60, size: 2.5, glow: 2, life: .4 }),
    moveFighter: (f, mx, my, dt) => moveEntity(f, mx * 110 * dt, my * 110 * dt),
    // bots arm themselves: grab a gun or a better armor piece off the ground
    grabLoot: (f) => {
      let best = null, bd = 60; // only pickups right under their feet
      for (const l of lootDrops) {
        const d = Math.hypot(l.x - f.x, l.y - f.y);
        if (d < bd) { bd = d; best = l; }
      }
      if (!best) return;
      if (best.type === 'gear' && best.gear) {
        const g = best.gear;
        if (g.slot === 'attack' && (g.val || 0) > (f.gearAtk || 0)) { f.gearAtk = g.val; f.gearArm = f.gearArm || 0; }
        else if (g.slot !== 'attack' && (g.val || 0) > (f.gearArm || 0)) { f.gearArm = g.val; f.gearAtk = f.gearAtk || 0; }
        else return; // worse than what they carry — leave it for someone else
        lootDrops.splice(lootDrops.indexOf(best), 1);
        fxBurst(f.x, f.y - 20, { n: 4, color: g.color, speed: 60, size: 2, life: .3 });
      } else if (best.type === 'coin') {
        lootDrops.splice(lootDrops.indexOf(best), 1);
      }
    },
    tryHitPlayer: (f) => {
      // AI strike on the player, throttled by the attacker's own cooldown
      if (!f.strikeCd) f.strikeCd = 0;
      f.strikeCd -= 1/60;
      if (f.strikeCd <= 0) {
        f.strikeCd = 0.9;
        hurtPlayer(6 + f.level * 2 + f.gearAtk * 2, f.x - player.x, f.y - player.y);
      }
    },
    onKill: (f, by) => {
      spawnCorpse(f.x, f.y - 10, 'folk', f.color, f.x - player.x, f.y - player.y);
      dropLoot(f.x, f.y - 10, f); // winners scavenge
      SFX.down();
    },
    onPlayerDeath: (by) => {
      qtoast(`☠ DOWNED by ${by} — rank #${BR.rank} of 12. SPECTATING — watch the match end, or press R to restart.`, 'ambush');
    },
    // spectator mode: the match kept going after you died — this fires when
    // the last two AIs finish the job and a bot takes the crown
    onSpectateEnd: (winner) => {
      qtoast(`🏆 ${winner ? winner.name : 'A bot'} wins the royale — you placed #${BR.rank}. Press R for a rematch.`, 'ambush');
      SFX.down();
    },
    onWin: () => {
      qtoast('👑 #1 VICTORY ROYALE — DROVIK IS YOURS!', 'artifact');
      SFX.quest();
      window.__victory();
    },
  };
}
// ================= MULTIPLAYER =================
// "PLAY WITH PLAYERS" on the start screen joins the matchmaking queue. When
// the server starts a match, real players replace the bots — everyone runs
// the same battle royale. Solo stays available; bots fill in any open slots.
let mpWaiting = false, mpMode = false;
const mpQText = () => document.getElementById('mpQText');
const mpQEl = () => document.getElementById('mpQueue');

window.__mpQueue = () => {
  // ONE QUEUE AT A TIME: clicking the other mode while queued does nothing
  if (mpIsQueued()) { mpQText().textContent = 'Already in queue — ✖ cancel first, then join a new lobby.'; return; }
  mpMode = true;
  mpQEl().style.display = 'block';
  document.getElementById('mpCancel').style.display = 'inline-block';
  document.getElementById('mpBtn').style.display = 'none';
  const size = parseInt(document.getElementById('mpSize')?.value || '6', 10);
  mpQText().textContent = `Connecting… (lobby of ${size})`;
  document.getElementById('mpStatus').textContent = '';
  connectMp(charSel, 'Top G', mpEvent, size, false);
  startMenuMusic(); // keep the menu track while queueing
};

// cancel: leave the queue, show the join button again
window.__mpCancel = () => {
  mpCancel();
  mpWaiting = false;
  mpQEl().style.display = 'none';
  document.getElementById('mpCancel').style.display = 'none';
  document.getElementById('mpBtn').style.display = 'inline-block';
  mpQText().textContent = 'Connecting…';
};

// resize while queued: leave the old lobby, requeue at the new size
window.__mpResize = () => {
  if (!mpWaiting) return; // not queued — nothing to do
  const size = parseInt(document.getElementById('mpSize')?.value || '6', 10);
  mpQText().textContent = `Re-queueing at ${size}…`;
  mpResize(charSel, 'Top G', size, false);
};

// SOLO: always works, no server needed — the classic bot royale
window.__startSolo = () => {
  started = true;
  document.getElementById('intro').style.display = 'none';
  document.body.classList.add('playing');
  BR.mode = 'solo';
  brStartRoyale();
  startGameMusic();
};

// CO-OP: queue online with a friend — you join as ALLIES vs a bot squad
window.__startCoop = () => {
  // ONE QUEUE AT A TIME: clicking the other mode while queued does nothing
  if (mpIsQueued()) { mpQText().textContent = 'Already in queue — ✖ cancel first, then join a new lobby.'; return; }
  mpMode = true;
  mpQEl().style.display = 'block';
  const size = parseInt(document.getElementById('coopSize')?.value || '4', 10);
  mpQText().textContent = `Connecting… (co-op squad of ${size})`;
  connectMp(charSel, 'Top G', mpEvent, size, true);
  startMenuMusic();
};

// server status probe on load: tell players if online play is up
(async () => {
  // engine heartbeat: proves main.js is loaded and handlers are wired —
  // if this line stays "loading…" on someone's screen, their browser ran an
  // old cached copy of the game
  const eng = () => document.getElementById('engineStatus');
  if (eng()) { eng().textContent = '✓ engine loaded — pick a fighter, then click a mode'; eng().style.color = '#8be26a'; }
  const el = () => document.getElementById('mpStatus');
  const servers = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? ['http://localhost:8080/health']
    : ['https://rusthaven-royale.onrender.com/health'];
  // LIVE LOBBY PANEL: refreshes every 5s while the menu is open. Shows each
  // actively-playing match (players / still alive / match age) and the queue.
  function renderLobbyPanel(j) {
    const list = document.getElementById('lobbyList');
    if (!list) return;
    const live = j.live || [];
    const queueBits = Object.entries(j.lobbies || {}).map(([k, v]) => {
      const label = k.includes('coop') ? 'co-op' : 'PvP';
      const size = k.replace('coop', '').replace('pvp', '');
      return `<div style="color:#c8a0f0">⏳ ${v} in queue · ${label} ${size}</div>`;
    }).join('');
    const matchBits = live.map(m => {
      const heads = (m.roster || []).map(r =>
        `<span style="display:inline-block;margin:1px 2px;padding:1px 5px;border-radius:6px;font-size:10.5px;` +
        (r.alive ? 'background:#1d2a14;color:#8be26a' : 'background:#2a1414;color:#a06a6a;text-decoration:line-through') +
        `">${r.cls === 'magnet' ? '🪝' : r.cls === 'dash' ? '💨' : '⏪'} ${r.name}</span>`
      ).join('');
      return `<div style="margin:6px 0;padding:6px 8px;background:rgba(20,14,8,0.7);border:1px solid #4a3a24;border-radius:9px">` +
        `<div style="color:#e8c04a;font-weight:bold">⚔ match #${m.id} — ${m.players} in · ${m.alive} alive · ${m.age < 90 ? m.age + 's' : Math.floor(m.age / 60) + 'm'} old</div>` +
        `<div style="margin-top:4px;line-height:1.7">${heads}</div></div>`;
    }).join('');
    list.innerHTML =
      (live.length
        ? matchBits
        : '<div style="color:#6a6055">no matches running right now</div>') +
      (queueBits || '') +
      `<div style="margin-top:6px;color:#6a6055;font-size:11px">online fighters: ${j.players}</div>`;
  }
  async function pollLobbyPanel() {
    for (const s of servers) {
      try {
        const r = await fetch(s, { cache: 'no-store' });
        const j = await r.json();
        renderLobbyPanel(j);
        statusLine(j);
        return;
      } catch (e) { }
    }
    const list = document.getElementById('lobbyList');
    if (list) list.innerHTML = '<div style="color:#d05050">arena offline — solo still works</div>';
  }
  function statusLine(j) {
    let lobbyTxt = '';
    if (j.lobbies && Object.keys(j.lobbies).length) {
      lobbyTxt = ' · ' + Object.entries(j.lobbies).map(([k, v]) => {
        const label = k.includes('coop') ? 'co-op' : 'pvp';
        return `${v} waiting (${label})`;
      }).join(' · ');
    }
    el().innerHTML = `<span style="color:#8be26a">● arena online</span> — ${j.matches} live match${j.matches === 1 ? '' : 'es'}${lobbyTxt}`;
  }
  pollLobbyPanel();
  setInterval(() => {
    if (!started) pollLobbyPanel();
  }, 5000);
})();

function mpEvent(m) {
  if (m.t === 'alreadyQueued') {
    mpQText().textContent = 'Already in queue — ✖ cancel first, then join a new lobby.';
    return;
  }
  if (m.t === 'cancelled') {
    mpWaiting = false;
    return;
  }
  if (m.t === 'queued') {
    mpWaiting = true;
    mpQText().textContent = `In queue (${m.size} lobby) — position ${m.pos}. Waiting for ${m.need} more fighter${m.need === 1 ? '' : 's'}…`;
  } else if (m.t === 'start') {
    mpWaiting = false;
    mpQEl().style.display = 'none';
    started = true;
    document.getElementById('intro').style.display = 'none';
    document.body.classList.add('playing');
    player.hp = player.maxHp;
    player.x = 50 * TILE; player.y = 33 * TILE;
    BR.mode = m.coop ? 'coop' : 'pvp';
    brStart();
    // fill remaining slots with bots; in coop, allied bots fight WITH you
    brSpawnFighters(map, SOLID, brMkFighter, getRemotes(), !!m.coop);
    brScatterLoot();
    startGameMusic();
    toast(m.coop ? `🤝 CO-OP MATCH: ${m.players.length} fighters — bots out there, allies beside you!`
                 : `🌐 ONLINE MATCH: ${m.players.length} real fighters joined!`);
  } else if (m.t === 'offline') {
    mpQText().textContent = '⚔ Arena offline — the server is waking up. Try again in 5 min.';
    mpQText().style.color = '#d05050';
    mpWaiting = false;
    setTimeout(() => { mpQEl().style.display = 'none'; mpQText().style.color = '#9ad0e8'; }, 4000);
  } else if (m.t === 'dropped') {
    mpQText().textContent = 'Connection lost — reconnecting…';
  } else if (m.t === 'shot') {
    // remote bullet: spawn a visual + apply nothing (server reports hits)
    gunBullets.push({ x: m.x, y: m.y, vx: m.vx, vy: m.vy, life: .9, dmg: 0, remote: true });
  } else if (m.t === 'nade') {
    glBullets.push({ x: m.x, y: m.y, vx: m.vx, vy: m.vy, fuse: 1.1, dmg: 0, remote: true });
  } else if (m.t === 'kill') {
    addFloat(player.x, player.y - 70, `${m.byName} downed ${m.victimName}!`, '#ff9a6a');
  } else if (m.t === 'hurt') {
    hurtPlayer(m.dmg, 0, 0);
    addFloat(player.x, player.y - 66, `-${m.dmg} by ${m.byName}`, '#d05050');
  }
}

function brStartRoyale() {
  // reset player to fresh for the match
  player.hp = player.maxHp;
  player.x = 50 * TILE; player.y = 33 * TILE;
  brStart();
  brSpawnFighters(map, SOLID, brMkFighter);
  brScatterLoot();
  qtoast('🪂 ROYALE: 12 fighters dropped. 0:30 grace — loot fast, no attacking yet!', 'quest');
}
// hex color helper: lighten (+amt) or darken (-amt) a #rrggbb color
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
  // loot phase: gear (with ARMOR heavily weighted) + guns + coins. 200 drops
  // over the map — people should come out of the grace actually geared.
function brScatterLoot() {
  lootDrops.length = 0;
  let placed = 0, tries = 0;
  while (placed < 200 && tries < 12000) {
    tries++;
    const tx = 2 + (Math.random() * (MAP_W - 4) | 0), ty = 2 + (Math.random() * (MAP_H - 4) | 0);
    if (SOLID.has(map[ty * MAP_W + tx])) continue;
    const x = tx * TILE + 16, y = ty * TILE + 16;
    if (Math.random() < .5) {
      // gear drop from the non-cult pool, weighted: armor pieces spawn more
      // than attack trinkets so fights last longer (armor = damage reduction)
      const pool = [];
      for (const g of GEAR) if (!g.cult) { const w = g.slot === 'attack' ? 1 : 3; for (let i = 0; i < w; i++) pool.push(g); }
      const g = pool[(Math.random() * pool.length) | 0];
      lootDrops.push({ x, y, type: 'gear', gear: g, vx: 0, vy: 0, t: 0 });
    } else if (Math.random() < .68) {
      // ammo gun drop: 9mm (12 rds) or Uzi (25 rds) — guns are the fun loot
      const gun = GUNS[(Math.random() * GUNS.length) | 0];
      lootDrops.push({ x, y, type: 'gun', gun, vx: 0, vy: 0, t: 0 });
    } else {
      lootDrops.push({ x, y, type: 'coin', amt: 4 + (Math.random() * 8 | 0), vx: 0, vy: 0, t: 0 });
    }
    placed++;
  }
}
function brCheckPlayerKillAI(ai) {
  if (BR.active && BR.phase === 'fight' && brFighters().includes(ai)) {
    brCreditKill(brApi(), ai, 'Top G');
  }
}
// THE shared player-damage funnel. Every hit on the player goes through here
// so armor applies uniformly (it used to only apply at some damage sites —
// part of why fights were over so fast and gear felt pointless).
// dmg: raw incoming damage · dx/dy: knockback direction (0 = none)
function hurtPlayer(dmg, dx = 0, dy = 0) {
  const reduced = Math.max(1, Math.round(dmg - gearArmor() * 0.5));
  player.hp -= reduced;
  player.lastHurt = 0;
  addFloat(player.x, player.y - 52, `-${reduced}`, '#ff6a6a');
  if (reduced >= 8) trauma = Math.min(1, trauma + .25);
  SFX.hurt();
  // SWARM PRESSURE: multiple attackers hitting you at once should HURT — each
  // extra hit landing within 0.8s adds +30% of its damage on top. Solo hits
  // stay normal; a 3-bot pack mauling you is deadly, like it should be.
  const nowS = performance.now() / 1000;
  if (nowS - (player.lastSwingHit || 0) < 0.8) {
    const extra = Math.round(reduced * 0.3);
    if (extra > 0) {
      player.hp -= extra;
      addFloat(player.x, player.y - 66, `-${extra} swarm!`, '#ff9a6a');
    }
  }
  player.lastSwingHit = nowS;
}
function brZoneHurtPlayer(dt) {
  if (!BR.active || BR.phase !== 'fight') return; // grace = safe, zone is preview only
  if (BR.spectating) return; // ghosts don't burn — no more screen shake after death
  const z = BR.zone;
  const d = Math.hypot(player.x - z.cx, player.y - z.cy);
  if (d > z.r) {
    player.hp -= 7 * dt * (BR.aliveCount < 6 ? 2 : 1);
    player.lastHurt = 0;
    if (Math.random() < dt * 8) fxBurst(player.x, player.y - 20, { n: 2, color: '#e8a13a', speed: 70, size: 2.5, glow: 2.2, life: .4 });
    if (player.hp <= 0 && BR.phase === 'fight') brPlayerKilledBy(brApi(), 'the zone');
  }
}
function brDrawZone() {
  if (!BR.active || (BR.phase !== 'fight' && BR.phase !== 'grace')) return;
  const z = BR.zone;
  // darken everything outside the circle: big overlay with a hole
  ctx.save();
  ctx.beginPath();
  ctx.rect(-100, -100, W + 200, H + 200);
  ctx.arc(z.cx, z.cy, z.r, 0, Math.PI * 2, true); // reverse winding = hole
  ctx.fillStyle = 'rgba(140,40,60,0.28)';
  ctx.fill();
  // zone wall glow
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(232,120,90,0.55)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(z.cx, z.cy, z.r, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,120,90,0.2)'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(z.cx, z.cy, z.r, 0, 7); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}
function brDrawFighters() {
  if (!BR.active) return;
  // REAL remote players first — they fight alongside/against the bots
  if (mpMode) for (const r of getRemotes()) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(r.x, r.y + 4, 11, 5, 0, 0, 7); ctx.fill();
    const clsKey = r.cls === 'magnet' ? 'char-magnet' : r.cls === 'dash' ? 'char-dash' : 'char-echo';
    drawSpriteScaled(clsKey, r.x - 28, r.y - 28, 56);
    ctx.font = '9px Consolas'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(r.x - 26, r.y - 46, 52, 10);
    ctx.fillStyle = '#9ad0e8'; ctx.fillText(`🌐 ${r.name}`, r.x, r.y - 38);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#000a'; ctx.fillRect(r.x - 20, r.y - 33, 40, 4);
    ctx.fillStyle = r.hp > 40 ? '#6ab04a' : '#d05050';
    ctx.fillRect(r.x - 19, r.y - 32, 38 * Math.max(0, r.hp / 100), 2);
  }
  for (const f of brFighters()) {
    if (!f.alive) continue;
    // shadow + body + nameplate + hp bar
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 4, 11, 5, 0, 0, 7); ctx.fill();
    // bots run with their class's frames, facing their actual movement
    // direction (they used to stare at the camera forever)
    if (f.cls) {
      // direction from last movement: br.js stores wander/chase deltas via
      // moveFighter, so infer facing from position history (cheap + robust)
      const mdx = f.x - (f._px ?? f.x), mdy = f.y - (f._py ?? f.y);
      f._px = f.x; f._py = f.y;
      let dir = 'front';
      if (Math.abs(mdx) > Math.abs(mdy)) dir = 'side';
      else if (mdy < -0.05) dir = 'back';
      else if (mdy > 0.05) dir = 'front';
      else if (dir === 'front' && f._dir) dir = f._dir;
      f._dir = dir;
      const moving = Math.hypot(mdx, mdy) > 0.02;
      const f4 = (Math.floor(performance.now() / (moving ? 100 : 220)) % 4) + 1;
      const runKey = `char-${f.cls}-run-${dir}-${f4}`;
      const idleKey = `char-${f.cls}-idle-${dir}-${(Math.floor(performance.now() / 350) % 4) + 1}`;
      // side frames only exist facing right — heading left we mirror.
      // drawSpriteScaled centers on x, so mirroring around 2*f.x keeps it aligned.
      const flip = dir === 'side' && mdx < 0;
      if (flip) { ctx.save(); ctx.translate(Math.round(2 * f.x), 0); ctx.scale(-1, 1); }
      if (moving && okImg(runKey)) drawSpriteScaled(runKey, f.x - 28, f.y - 28, 56);
      else if (okImg(idleKey)) drawSpriteScaled(idleKey, f.x - 28, f.y - 28, 56);
      else if (okImg(runKey)) drawSpriteScaled(runKey, f.x - 28, f.y - 28, 56);
      else drawSpriteScaled('char-' + f.cls, f.x - 28, f.y - 28, 56);
      if (flip) ctx.restore();
    } else drawSpriteScaled('enemy', f.x - 28, f.y - 28, 56);
    if (f.hitFlash > 0) {
      ctx.globalAlpha = Math.min(1, f.hitFlash * 6);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(f.x, f.y - 18, 10, 16, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // nameplate
    ctx.font = '9px Consolas'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(f.x - 26, f.y - 46, 52, 10);
    ctx.fillStyle = f.color; ctx.fillText(f.name, f.x, f.y - 38);
    ctx.textAlign = 'left';
    // hp bar
    ctx.fillStyle = '#000a'; ctx.fillRect(f.x - 20, f.y - 33, 40, 4);
    ctx.fillStyle = f.hp / f.maxHp > .4 ? '#6ab04a' : '#d05050';
    ctx.fillRect(f.x - 19, f.y - 32, 38 * Math.max(0, f.hp / f.maxHp), 2);
  }
}
// off-screen enemy indicators: small arrows at the screen edge pointing at
// living fighters you can't see — no more hunting an invisible "ALIVE 4"
function brDrawEnemyArrows() {
  if (!BR.active || BR.phase !== 'fight') return;
  const cw = canvas.width / scale, ch = canvas.height / scale;
  const camL = player.x - cw / 2, camT = player.y - ch / 2;
  const M = 26; // margin from the screen edge
  for (const f of brFighters()) {
    if (!f.alive) continue;
    const sx = f.x - camL, sy = f.y - camT;
    if (sx > 30 && sx < cw - 30 && sy > 30 && sy < ch - 30) continue; // on-screen
    // clamp to the screen edge along the direction to the fighter
    const dx = sx - cw / 2, dy = sy - ch / 2;
    const ang = Math.atan2(dy, dx);
    // scale the direction to hit the edge rectangle
    const ex = (cw / 2 - M) / Math.max(Math.abs(Math.cos(ang)), 1e-6);
    const ey = (ch / 2 - M) / Math.max(Math.abs(Math.sin(ang)), 1e-6);
    const r = Math.min(ex, ey);
    const ax = cw / 2 + Math.cos(ang) * r, ay = ch / 2 + Math.sin(ang) * r;
    ctx.save();
    ctx.translate(camL + ax, camT + ay);
    ctx.rotate(ang);
    ctx.fillStyle = f.color;
    ctx.globalAlpha = .85;
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
    // distance label
    ctx.font = '9px Consolas'; ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${Math.round(Math.hypot(f.x - player.x, f.y - player.y) / TILE)}m`, camL + ax - Math.cos(ang) * 18, camT + ay - Math.sin(ang) * 18 + 3);
    ctx.textAlign = 'left';
  }
}
function brHudUpdate() {
  if (!BR.active) return;
  let html = trackerEl.innerHTML;
  const lines = brHudLines();
  if (BR.phase === 'grace') {
    const m = Math.floor(BR.graceT / 60), s = Math.floor(BR.graceT % 60);
    html = `<div style="color:#ffe28a;font-weight:bold">🪂 ROYALE — GRACE ${m}:${String(s).padStart(2,'0')} — NO ATTACKS</div>`;
  } else if (BR.phase === 'fight') {
    html = `<div style="color:#e87a5a;font-weight:bold">☠ ALIVE ${BR.aliveCount} — ZONE CLOSING</div>`;
  } else if (BR.phase === 'won') {
    html = `<div style="color:#8be26a;font-weight:bold">👑 #1 VICTORY!</div>`;
  } else if (BR.phase === 'lost') {
    html = `<div style="color:#d05050;font-weight:bold">☠ DOWNED — rank #${BR.rank} · press R to restart match</div>`;
  }
  for (const k of BR.killFeed) html += `<div style="color:#9a8a6a;font-size:11px">${k.text}</div>`;
  trackerEl.innerHTML = html;
}
const keys = {};
window.__keys = keys;
// intro mode-select buttons
// (mode select removed — the game is strictly battle royale now)
window.__started = () => started;

// which building maps to which interior id
const DOOR_INTERIORS = {
  'DUSTY LOAF BAKERY': 'bakery',
  'COPPER CUP DINER': 'diner',
  'THE RUSTY NAIL BAR': 'bar',
  'DROVIK CLINIC': 'clinic',
  'OLD MINING MUSEUM': 'museum',
  "TOP T'S FLAT": 'flat',
  'IRONHIDE GARAGE': 'garage',
  'MAYOR HALL': 'mayor',
  'CITY GATE CHAPEL': 'chapel',
  'SHERIFF OFFICE': 'sheriff',
  'WASH HOUSE': 'wash',
  'PAWN SHOP': 'pawn',
  'WAREHOUSE 9': 'warehouse',
  'BLACKSMITH': 'smith',
  'RAILWAY DEPOT': 'depot',
  'GREEN HOUSE': 'green',
  'TOWN SQUARE STALLS': 'stalls',
};

// interior state
let inside = null;        // INTERIORS entry or null
let pendingLoad = null;   // { id, enterAt } — loading screen timer
let loadTimer = 0;
let loadMsg = '';
let returnPos = null;     // where to drop you back outside
let roomInvader = null;   // a hostile that chased you through the door

// interior ambushes: some buildings have bandits WAITING inside. They attack
// on entry. Defeating them can reveal a brother-clue.
const AMBUSH_ROOMS = {
  bar:      { n: 2, clue: 'A tavern glass with a napkin sketch: a spiral and the word DUSK. Top T drew this — the Dusk Kings meet at dusk.' },
  warehouse:{ n: 3, clue: 'A shipping manifest in the crates: THREE CRATES, SEALED, DEST: EAST TERMINAL. Someone paid for silence.' },
  smith:    { n: 2, clue: 'A half-forged shackle on the anvil. Green thread caught in the links — from a military jacket.' },
  depot:    { n: 2, clue: 'A departure board, freshly chalked: LAST TRAIN EAST — PLATFORM 9 — MIDNIGHT. The chalk is still white.' },
  chapel:   { n: 1, clue: 'A prayer candle burns for “M. — given, not taken.” The wax is fresh. Someone lights it nightly.' },
  stalls:   { n: 2, clue: 'Under a stall counter: a torn piece of green jacket and a button. He was HERE, and he did not go willingly.' },
};
let roomAmbush = [];   // active in-room ambushers
let roomClue = null;   // {text, taken}
const W = MAP_W * TILE, H = MAP_H * TILE;
const VIEW = 960;
let scale = 1;

// ================= SKILLS =================
const SKILLS = {
  light: [
    { id: 'l1', name: 'Radiant Jab',    cost: 2, desc: 'Punches glow. +6 damage.' },
    { id: 'l2', name: "Healer's Palm",  cost: 3, desc: 'Near townsfolk, you slowly heal.' },
    { id: 'l3', name: 'Dawn Nova',      cost: 5, desc: 'Special [F]: golden shockwave, 25 dmg around you.' },
  ],
  dark: [
    { id: 'd1', name: 'Void Knuckles',  cost: 2, desc: 'Punches drip void. +6 damage.' },
    { id: 'd2', name: 'Fear Aura',      cost: 3, desc: 'Civilians flee from you on sight.' },
    { id: 'd3', name: 'Dark Matter Bolt', cost: 5, desc: 'Special [F]: pierces a line of enemies (costs 3 DM).' },
  ],
};

const player = {
  x: 50 * TILE, y: 33 * TILE, w: 26, h: 18, h2: 34,
  facing: 'down', speed: 200,
  karma: 0, coins: 20, artifacts: [], quests: {}, flags: {},
  hp: 100, maxHp: 100,
  lightPts: 0, darkPts: 0,
  lightSkills: {}, darkSkills: {},
  punchCd: 0, punchAnim: 0, specialCd: 0, punchDmg: 10,
  kickCd: 0, kickAnim: 0, kickDmg: 18,
  comboCount: 0, comboTimer: 0, // chaining jab → kick/J within 0.2s builds a combo
  lastHurt: 0, regenRate: 5,    // HP regen: 5/s after 3s without damage
  // kill-fueled growth: every NPC kill (bandits, cultists, folk, sledge) grants
  // XP. Levels add punch damage + max HP so farming the town pre-zone makes
  // the endgame fight winnable — the whole point of the loot phase.
  xp: 0, level: 1, xpNext: 3,
};
const has = (tree, id) => !!player[tree + 'Skills'][id];

// ================= entities =================
const npcs = NPCS.map(n => ({ ...n, fx: n.x * TILE + 16, fy: n.y * TILE + 16, bob: Math.random() * 6 }));

const folk = [];
const FOLK_SPOTS = [[26, 20],[30, 20],[27, 33],[45, 33],[60, 20],[55, 33],[72, 20],[74, 33],
  [26, 46],[45, 50],[60, 50],[75, 50],[35, 55],[70, 62],[33, 25],[65, 15],[43, 20],[28, 55],[58, 55],[79, 20]];
for (let i = 0; i < FOLK_SPOTS.length; i++) {
  const [tx, ty] = FOLK_SPOTS[i];
  folk.push({
    x: tx * TILE + 16, y: ty * TILE + 16, dir: 1, t: Math.random() * 3, speed: 40 + Math.random() * 30,
    c: ['#8a7f6e', '#9c6a5a', '#6e8aa0', '#8a9a6a'][i % 4],
    hair: ['#4a3828', '#2b2b2b', '#8a6a4a', '#b8b0a0', '#6a3a28'][i % 5],
    hp: 30, maxHp: 30, panic: 0, dm: 1 + Math.floor(Math.random() * 3),
    hitFlash: 0, w: 20, h2: 30,
  });
}

const cat = { x: 40 * TILE, y: 62 * TILE, t: 0 };

// ================= SECT LANDS =================
// Cultists patrol the compound. Father Ash is the boss. Top T is at the altar.
const cultists = [];
const CULTIST_SPOTS = [[110, 6],[114, 8],[108, 12],[119, 14],[112, 17],[122, 10],[108, 5],[124, 13],[110, 15],[120, 5],
  [37, 6],[41, 9],[44, 13],[36, 11],[46, 7],[39, 14],[43, 5],[47, 11], // NW outpost
  [122, 100],[126, 104],[120, 108],[130, 99],[124, 107],[133, 103],    // Dusk Kings (SE)
  [12, 9],[17, 12],[10, 16],[20, 8],[15, 17],[22, 10]];               // Gray Syndicate (NW)
for (const [cx3, cy3] of CULTIST_SPOTS) {
  cultists.push({
    x: cx3 * TILE, y: cy3 * TILE, hp: 45, maxHp: 45, hitFlash: 0, w: 20, h2: 30,
    vx: (Math.random() < .5 ? -1 : 1) * 50, vy: 0, hostile: false, dm: 3, stunned: 0,
  });
}
const ash = { x: 116 * TILE, y: 8 * TILE, hp: 220, maxHp: 220, hitFlash: 0, hostile: false, speed: 80, stunned: 0, w: 24, h2: 40 };
const franco = { x: 116 * TILE, y: 10 * TILE, saved: false, fled: false };
let ashDefeated = false;

// frost herbs for Fen's quest (along the east path)
const herbs = [];
const HERB_SPOTS = [[99, 46],[103, 38],[108, 29],[113, 19],[106, 42],[110, 34]];
for (const [hx, hy] of HERB_SPOTS) herbs.push({ x: hx * TILE + 16, y: hy * TILE + 16, taken: false });
const goons = [
  { x: 37 * TILE, y: 56 * TILE, vx: 60, vy: 0, hp: 40, maxHp: 40, hostile: false, hitFlash: 0, w: 20, h2: 30 },
  { x: 43 * TILE, y: 60 * TILE, vx: 0, vy: -60, hp: 40, maxHp: 40, hostile: false, hitFlash: 0, w: 20, h2: 30 },
];
const sledge = { x: 39 * TILE, y: 58 * TILE, hp: 60, maxHp: 60, hostile: false, speed: 70, hitFlash: 0, stunned: 0, w: 24, h2: 40 };
let sledgeDefeated = false, sledgePaid = false;

// roaming bandits — they shout when they spot you and jump you
window.__modStage = 'bandits';
const bandits = [];
const BANDIT_SPOTS = [[14, 60],[16, 44],[80, 46],[10, 26],[86, 8],[30, 63],[96, 40],[70, 61],[20, 20],[92, 30]];
const BANDIT_SHOUTS = ['Your purse or your teeth!', 'Fresh meat, stranger!', 'Drovik tax! Pay up!', 'Wrong alley, friend.', 'Oy! Wallet. NOW.'];
const TAUNTS = ['Is that all?!', 'You hit like my granny!', 'Come closer, coward!', 'I barely felt that!'];
for (let i = 0; i < BANDIT_SPOTS.length; i++) {
  const [bx, by] = BANDIT_SPOTS[i];
  bandits.push({
    // two gun hits down them (handgun burst 27 dmg, single hit 9-14)
    x: bx * TILE, y: by * TILE, hp: 25, maxHp: 25, hostile: false, hitFlash: 0,
    vx: (Math.random() < .5 ? -1 : 1) * 45, vy: 0, w: 20, h2: 30,
    coins: 8 + Math.floor(Math.random() * 10), dm: 1 + Math.floor(Math.random() * 2),
    shout: null, shoutT: 0, looted: false,
  });
}

// brother clues — findable sparkles that trace Top T's path east
const clues = [
  { id: 'jacket', x: 96 * TILE + 16, y: 52 * TILE + 16, text: 'A scrap of green military jacket by a cold campfire on the east road. Torn recently.' },
  { id: 'ticket', x: 72 * TILE + 16, y: 62 * TILE + 16, text: "A bus stub by the depot: ONE WAY — EAST TERMINAL. Top T's handwriting on the back." },
  { id: 'chalk', x: 83 * TILE + 16, y: 46 * TILE + 16, text: 'A chalk spiral on the chapel wall — the Veiled ones mark their safehouses.' },
  { id: 'whisper', x: 33 * TILE + 16, y: 63 * TILE + 16, text: "When the wind dies, the pond whispers a name. His." },
];

const hostiles = [...goons, sledge, ...bandits];

// ================= LOOT & GEAR =================
// kills drop coins, gear and sometimes artifacts-on-the-ground. Walk over
// them to pick up. Gear gives passive stats: armor (dmg reduction) and attack.
window.__modStage = 'gear';
const GEAR = [
  // ARMOR SETS: 3 slots (head/body/legs). Wearing all 3 of one set = set
  // bonus on top of the sum of pieces. Full best set = 27 armor + 5 bonus.
  // --- SCRAPS set (common starter) ---
  { id: 'scrap_helm',  name: 'Scrap Helm',        slot: 'head', val: 2, color: '#7a7266', kind: 'cap',   drop: 1.0,  set: 'scrap' },
  { id: 'scrap_vest',  name: 'Scrap Vest',        slot: 'body', val: 2, color: '#8a8276', kind: 'shirt', drop: 1.0,  set: 'scrap' },
  { id: 'scrap_boots', name: 'Scrap Greaves',     slot: 'legs', val: 2, color: '#6e665a', kind: 'shirt', drop: 1.0,  set: 'scrap' },
  // --- LEATHER set ---
  { id: 'leather_cap', name: 'Trapper Cap',       slot: 'head', val: 3, color: '#8a6a4a', kind: 'cap',   drop: 0.7,  set: 'leather' },
  { id: 'leather',     name: 'Leather Jerkin',    slot: 'body', val: 3, color: '#8a6a4a', kind: 'shirt', drop: 0.7,  set: 'leather' },
  { id: 'leather_boots', name: 'Trail Boots',     slot: 'legs', val: 3, color: '#6e5640', kind: 'shirt', drop: 0.7,  set: 'leather' },
  // --- CHAIN set ---
  { id: 'chain_helm',  name: 'Chain Coif',        slot: 'head', val: 6, color: '#7a8296', kind: 'cap',   drop: 0.3,  set: 'chain' },
  { id: 'chainmail',   name: 'Chainmail Shirt',   slot: 'body', val: 6, color: '#7a8296', kind: 'shirt', drop: 0.3,  set: 'chain' },
  { id: 'chain_boots', name: 'Iron Sabatons',     slot: 'legs', val: 6, color: '#6a7286', kind: 'shirt', drop: 0.3,  set: 'chain' },
  // --- PLATE set (best) ---
  { id: 'plate_helm',  name: 'Plate Helm',        slot: 'head', val: 9, color: '#c8b868', kind: 'cap',   drop: 0.12, set: 'plate' },
  { id: 'plate',       name: 'Plate Cuirass',     slot: 'body', val: 9, color: '#c8b868', kind: 'shirt', drop: 0.12, set: 'plate' },
  { id: 'plate_boots', name: 'Plate Greaves',     slot: 'legs', val: 9, color: '#b0a050', kind: 'shirt', drop: 0.12, set: 'plate' },
  // --- CULT set (hostile drops only, never ground loot) ---
  { id: 'cult_shroud', name: 'Cultist Shroud',    slot: 'body', val: 4, color: '#3a3340', kind: 'shirt', drop: 0.4, cult: true, set: 'cult' },
  { id: 'cult_hood',   name: 'Cultist Hood',      slot: 'head', val: 4, color: '#3a3340', kind: 'cap',   drop: 0.4, cult: true, set: 'cult' },
  { id: 'ash_pommel',  name: 'Ashen Pommel',      slot: 'attack', val: 4, color: '#8a5a6a', kind: 'gem',  drop: 0.25, cult: true },
  // --- standalone attack gear ---
  { id: 'bandana',    name: 'Studded Bandana',  slot: 'attack', val: 2, color: '#d05050', kind: 'cap',  drop: 1.0 },
  { id: 'knuckles',   name: 'Iron Knuckles',    slot: 'attack', val: 3, color: '#8a8a94', kind: 'gem',  drop: 0.55 },
];
// SET BONUSES: wearing all 3 pieces of a set grants extra armor
const ARMOR_SETS = {
  scrap:   { name: 'Scraps',       bonus: 2 },
  leather: { name: 'Leatherhide',  bonus: 3 },
  chain:   { name: 'Ironbound',    bonus: 5 },
  plate:   { name: 'Drovik Plate', bonus: 8 },
  cult:    { name: 'Ashen',        bonus: 4 },
};
function activeArmorSet() {
  const worn = ['head', 'body', 'legs'].map(s => playerGear[s][0]).filter(Boolean);
  if (worn.length < 3) return null;
  const setId = worn[0].set;
  if (!setId) return null;
  return worn.every(g => g.set === setId) ? { id: setId, ...ARMOR_SETS[setId] } : null;
}
function gearArmor() {
  const base = ['head', 'body', 'legs'].reduce((s, sl) => s + (playerGear[sl][0]?.val || 0), 0);
  const set = activeArmorSet();
  return base + (set ? set.bonus : 0);
}
let lootDrops = []; // {x,y,type:'coin'|'gear'|'gun',gear?,gun?,amt,vx,vy,t}
// ---- ammo guns: random ground drops. Pickup loads a magazine; when the
// rounds run out you're back to fists until you find another mag.
window.__modStage = 'guns';
const GUNS = [
  // full-auto rifles stream one bullet at a time while F is held (rate = the
  // gap between rounds); handgun is a slower semi-auto; shotgun still sprays
  { id: 'handgun', name: '9mm Handgun', ammo: 14, dmg: 11, rate: 0.42, speed: 520, spread: 0.07, burst: 3, color: '#c0c8d4', len: 7 },
  { id: 'uzi',     name: 'Uzi',         ammo: 36, dmg: 6,  rate: 0.16, speed: 560, spread: 0.22, burst: 8, color: '#4a4a55', len: 9,  auto: true },
  { id: 'ak47',    name: 'AK-47',       ammo: 30, dmg: 12, rate: 0.18, speed: 640, spread: 0.10, burst: 10, color: '#7a5a34', len: 13, rifle: true, auto: true },
  { id: 'm5',      name: 'M5 Carbine',  ammo: 24, dmg: 8,  rate: 0.20, speed: 700, spread: 0.13, burst: 10, color: '#3e4a32', len: 14, rifle: true, auto: true },
  { id: 'shotgun', name: 'Shotgun',     ammo: 8,  dmg: 7,  rate: 1.0,  speed: 480, spread: 0.38, burst: 6, color: '#6e4a2a', len: 15, rifle: true, shotgun: true },
];
let heldGun = null;     // {gun, ammo} — rounds remaining
let gunBullets = [];    // {x,y,vx,vy,life,dmg}
let gunCd = 0;

// ---- grenade launcher: its own spawn economy. One launcher on the map at
// a time; a fresh one spawns every 5s if none is down, and 5s after pickup.
const GLgun = { id: 'gl', name: 'Grenade Launcher', ammo: 3, dmg: 75, rate: 0.9, speed: 300, spread: 0.02, burst: 1, color: '#5a6e46', len: 12 };
let glDrops = [];          // launchers on the ground [{x,y,t}] — several spawn at once
let glSpawnT = 0;         // countdown to next spawn
let heldGL = null;        // {ammo} while the player carries it
let glBullets = [];       // {x,y,vx,vy,fuse,dmg}
let glBlasts = [];        // explosion visuals
function glSpawn() {
  let tries = 0;
  while (tries++ < 500) {
    const tx = 8 + (Math.random() * (MAP_W - 16) | 0), ty = 8 + (Math.random() * (MAP_H - 16) | 0);
    if (SOLID.has(map[ty * MAP_W + tx])) continue;
    glDrops.push({ x: tx * TILE + 16, y: ty * TILE + 16, t: 0 });
    return;
  }
}
function fireGL() {
  if (glCdFire > 0 || !heldGL || heldGL.ammo <= 0) return;
  glCdFire = GLgun.rate;
  heldGL.ammo--;
  const f = facingVec();
  glBullets.push({ x: player.x + f.x * 14, y: player.y - 20 + f.y * 14, vx: f.x * GLgun.speed, vy: f.y * GLgun.speed, fuse: 1.1, dmg: GLgun.dmg });
  SFX.bolt();
  trauma = Math.min(1, trauma + .18);
  if (heldGL.ammo <= 0) { heldGL = null; addFloat(player.x, player.y - 60, 'LAUNCHER EMPTY', '#d05050'); }
}
let glCdFire = 0;
function updateGL(dt) {
  glCdFire = Math.max(0, glCdFire - dt);
  // spawn economy: keep 5 launchers on the map while none is held — every 4s
  // top the ground count back up to 5 (loot phase = everyone can find one)
  if (!heldGL) {
    glSpawnT -= dt;
    if (glSpawnT <= 0) {
      while (glDrops.length < 5) glSpawn();
      glSpawnT = 4;
    }
  }
  // pickup: nearest launcher under the player
  let pick = null, pd = 26;
  for (const d of glDrops) {
    const dd = Math.hypot(d.x - player.x, d.y - player.y);
    if (!heldGL && dd < pd) { pick = d; pd = dd; }
  }
  if (pick) {
    heldGL = { ammo: GLgun.ammo };
    addFloat(player.x, player.y - 64, 'GRENADE LAUNCHER! [F] to fire', '#a0e060');
    toast('💥 Grenade Launcher! Press F to fire — 3 grenades.');
    glDrops = glDrops.filter(d => d !== pick);
    glSpawnT = 4; // refill back to 5 four seconds from pickup
  }
  for (const d of glDrops) d.t += dt;
  // grenades fly, bounce-free, fuse-timed
  for (const gr of glBullets) {
    gr.x += gr.vx * dt; gr.y += gr.vy * dt; gr.fuse -= dt;
    gr.vx *= (1 - dt * 0.8); gr.vy *= (1 - dt * 0.8); // drag so it arcs down
    if (solidAt(gr.x, gr.y)) gr.fuse = 0;             // wall hit = detonate
  }
  glBullets = glBullets.filter(gr => {
    if (gr.fuse > 0) return true;
    // BOOM: radial damage to fighters, hostiles, folk + screenshake
    glBlasts.push({ x: gr.x, y: gr.y, t: 0 });
    fxBurst(gr.x, gr.y, { n: 26, color: '#ff9a3a', speed: 240, size: 4, glow: 3, life: .5, grav: 60 });
    fxFlash(gr.x, gr.y, { r: 60, color: '#ffd980', maxT: .25 });
    fxRing(gr.x, gr.y, { r0: 10, vr: 700, maxR: 150, width: 8, color: '#ffb84a' });
    trauma = Math.min(1, trauma + .5);
    SFX.kick();
    // generous blast: 150px radius, damage falls off from the center
    const R = 150;
    for (const f of BR.fighters) {
      if (!f.alive || (BR.active && BR.phase !== 'fight')) continue; // no grenade damage in grace
      const d = Math.hypot(f.x - gr.x, f.y - gr.y);
      if (d < R) {
        const fall = 1 - (d / R) * 0.55;                     // edge still hits for ~45%
        f.hp -= gr.dmg * fall; f.hitFlash = .3;
        addFloat(f.x, f.y - 46, `-${Math.round(gr.dmg * fall)}`, '#ff9a3a');
        if (f.hp <= 0) brCheckPlayerKillAI(f);
      }
    }
    for (const h of hostiles) {
      if (h.hp <= 0) continue;
      const d = Math.hypot(h.x - gr.x, h.y - gr.y);
      if (d < R) { h.hostile = true; h.hp -= gr.dmg * (1 - (d / R) * 0.55); h.hitFlash = .3; if (h.hp <= 0) { dropLoot(h.x, h.y - 10, h); spawnCorpse(h.x, h.y - 10, 'folk', '#5a2a2a', h.x - gr.x, h.y - gr.y); gainKillXP('armed'); } }
    }
    for (const fo of folk) {
      if (fo.hp <= 0) continue;
      const d = Math.hypot(fo.x - gr.x, fo.y - gr.y);
      if (d < R) { fo.hp = (fo.hp ?? 25) - gr.dmg * (1 - d / R); fo.panic = 8; if (fo.hp <= 0) { spawnCorpse(fo.x, fo.y - 10, 'folk', fo.color || '#8a6a4a', fo.x - gr.x, fo.y - gr.y); gainKillXP('folk'); } }
    }
    // player takes splash too — mind the close range
    const pd = Math.hypot(player.x - gr.x, player.y - gr.y);
    if (pd < R * 0.7) hurtPlayer(Math.round(14 * (1 - pd / (R * 0.7))), gr.x - player.x, gr.y - player.y);
    return false;
  });
  for (const bl of glBlasts) bl.t += dt;
  glBlasts = glBlasts.filter(bl => bl.t < .5);
}
function drawGL() {
  // ground launchers: chunky tube with a green glow so it reads special
  for (const d of glDrops) {
    const bob = Math.sin(performance.now() / 240 + d.x) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(d.x, d.y + 2, 10, 4, 0, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(d.x, d.y - 5 + bob);
    ctx.rotate(Math.sin(performance.now() / 500 + d.y) * .2 - .3);
    ctx.fillStyle = '#5a6e46'; ctx.fillRect(-10, -3, 20, 6);      // tube
    ctx.fillStyle = '#2e3a24'; ctx.fillRect(-10, -3, 20, 2);      // top ridge
    ctx.fillStyle = '#3e4a32'; ctx.fillRect(-2, 3, 5, 6);         // grip
    ctx.fillStyle = '#a0e060'; ctx.beginPath(); ctx.arc(10, 0, 2.5, 0, 7); ctx.fill(); // muzzle glow
    ctx.restore();
    fxLight(d.x, d.y - 4, 22, '#a0e060', .16);
  }
  // grenades in flight: little spinning bombs
  for (const gr of glBullets) {
    ctx.save();
    ctx.translate(gr.x, gr.y);
    ctx.rotate(performance.now() / 90);
    ctx.fillStyle = '#3e4a32';
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff9a3a';
    ctx.fillRect(-1, -6.5, 2, 3); // fuse spark
    ctx.restore();
  }
  // explosion: expanding fireball + smoke
  for (const bl of glBlasts) {
    const p = bl.t / .5;
    ctx.globalAlpha = 1 - p;
    ctx.fillStyle = p < .4 ? '#ffd980' : '#ff9a3a';
    ctx.beginPath(); ctx.arc(bl.x, bl.y, 16 + p * 60, 0, 7); ctx.fill();
    ctx.globalAlpha = (1 - p) * .5;
    ctx.fillStyle = '#555';
    ctx.beginPath(); ctx.arc(bl.x, bl.y - p * 10, 20 + p * 70, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
}
function fireGun() {
  const g = heldGun.gun;
  if (gunCd > 0) return;
  if (heldGun.ammo <= 0) return;
  const f = facingVec();
  // 8-way: prefer held direction keys, else facing
  let ax = f.x, ay = f.y;
  const kx = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  const ky = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
  if (kx || ky) { const d = Math.hypot(kx, ky); ax = kx / d; ay = ky / d; }
  const base = Math.atan2(ay, ax);
  // one trigger pull = ONE bullet down the barrel — EXCEPT the shotgun, which
  // throws a wide spray of pellets in one blast (that's what a shotgun IS).
  // Full-auto guns keep firing while F is held; the handgun taps single shots.
  const shots = g.shotgun ? Math.min(g.burst, heldGun.ammo) : 1;
  heldGun.ammo -= shots;
  for (let i = 0; i < shots; i++) {
    // shotgun: pellets fan evenly across the spread cone (+ a little jitter);
    // normal guns: single round with a random jitter inside the cone
    const fan = g.shotgun ? (i / (shots - 1) - .5) * 2 * g.spread + (Math.random() - .5) * .04
                          : (Math.random() - .5) * 2 * g.spread;
    const a = base + fan;
    gunBullets.push({ x: player.x + ax * 14, y: player.y - 20 + ay * 14, vx: Math.cos(a) * g.speed, vy: Math.sin(a) * g.speed, life: .9, dmg: g.dmg });
  }
  if (heldGun.ammo <= 0) addFloat(player.x, player.y - 60, 'OUT OF AMMO!', '#d05050');
  fxBurst(player.x + ax * 16, player.y - 20 + ay * 16, { n: 3, color: '#ffe28a', speed: 90, size: 2, glow: 2.5, life: .12 });
  trauma = Math.min(1, trauma + (g.rifle ? .06 : .04));
  SFX.bolt();
  gunCd = g.rate;
}
function updateGuns(dt) {
  gunCd = Math.max(0, gunCd - dt);
  // empty magazine: drop back to fists (you must find another gun)
  if (heldGun && heldGun.ammo <= 0) heldGun = null;
  for (const b of gunBullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    // hit BR fighters (never during the 30s grace — looting phase is peaceful)
    for (const f of BR.fighters) {
      if (!f.alive || (BR.active && BR.phase !== 'fight')) continue;
      if (Math.hypot(f.x - b.x, (f.y - 18) - b.y) < 20) {
        f.hp -= b.dmg; f.hitFlash = .15;
        addFloat(f.x, f.y - 46, `-${Math.round(b.dmg)}`, '#ffe28a');
        b.life = 0;
        if (f.hp <= 0) brCheckPlayerKillAI(f);
        break;
      }
    }
    // hit anyone: bandits (even calm ones — shooting one wakes it), goons, sledge
    if (b.life > 0) for (const h of hostiles) {
      if (h.hp <= 0) continue;
      if (Math.hypot(h.x - b.x, (h.y - 16) - b.y) < 20) {
        if (!h.hostile) { h.hostile = true; } // shooting wakes them up
        h.hp -= b.dmg; h.hitFlash = .15;
        addFloat(h.x, h.y - 46, `-${Math.round(b.dmg)}`, '#ffe28a');
        b.life = 0;
        if (h.hp <= 0) { h.cultLoot = false; dropLoot(h.x, h.y - 10, h); spawnCorpse(h.x, h.y - 10, 'folk', '#5a2a2a', h.x - b.x, (h.y - 16) - b.y); gainKillXP(h.hostileBoss || h.armed ? 'boss' : 'armed'); }
        break;
      }
    }
    // shoot the townfolk too (they're soft: 2 hits)
    if (b.life > 0) for (const f of folk) {
      if (f.hp <= 0) continue;
      if (Math.hypot(f.x - b.x, (f.y - 16) - b.y) < 20) {
        f.hp = (f.hp ?? 25) - b.dmg; f.hitFlash = .15; // 2 hits to down a civilian
        addFloat(f.x, f.y - 46, `-${Math.round(b.dmg)}`, '#ffe28a');
        b.life = 0;
        if (f.hp <= 0) { spawnCorpse(f.x, f.y - 10, 'folk', f.color || '#8a6a4a', b.vx, b.vy); gainKillXP('folk'); }
        break;
      }
    }
    if (b.life > 0 && solidAt(b.x, b.y)) { b.life = 0; fxBurst(b.x, b.y, { n: 4, color: '#c0c8d4', speed: 60, size: 2, life: .2 }); }
  }
  gunBullets = gunBullets.filter(b => b.life > 0);
}
function dropLoot(x, y, e) {
  const isCult = e.cultLoot || false;
  // coins: 1-3 little stacks that scatter
  const stacks = 1 + (Math.random() * 2 | 0);
  for (let i = 0; i < stacks; i++) {
    const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 60;
    lootDrops.push({ x, y, type: 'coin', amt: 3 + (Math.random() * 5 | 0), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0 });
  }
  // gear: weighted by killer type — cultists drop shrouds/pommels, thugs drop jerkins/knuckles
  const pool = GEAR.filter(g => isCult ? g.cult : !g.cult);
  const roll = Math.random();
  const chance = isCult ? 0.55 : 0.38;
  if (roll < chance) {
    // bias toward the cheaper gear more often
    const weighted = pool.flatMap(g => Array(g.drop * 10 | 0 || 1).fill(g));
    const g = weighted[Math.random() * weighted.length | 0];
    const a = Math.random() * Math.PI * 2, sp = 50 + Math.random() * 50;
    lootDrops.push({ x, y, type: 'gear', gear: g, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0 });
  }
}
const playerGear = { attack: [], head: [], body: [], legs: [] }; // equipped by slot: 1 attack + 3 armor slots
function gearAttack() { return playerGear.attack.reduce((s, g) => s + g.val, 0); }
function totalAttack() { return player.punchDmg + gearAttack(); }
function updateLoot(dt) {
  for (const l of lootDrops) {
    l.t += dt;
    l.x += l.vx * dt; l.y += l.vy * dt;
    l.vx *= 0.88; l.vy *= 0.88;
    // GHOSTS CAN'T LOOT: a spectator has no body — nothing gets magnetized,
    // nothing gets picked up. Loot just sits there untouched.
    if (BR.spectating) continue;
    // magnet pickup
    const d = Math.hypot(player.x - l.x, player.y - l.y);
    if (d < 60) { l.x += (player.x - l.x) * 6 * dt; l.y += (player.y - l.y) * 6 * dt; }
    if (d < 18 && l.t > 0.25) {
      l.taken = true;
      if (l.type === 'coin') {
        player.coins += l.amt;
        addFloat(l.x, l.y - 10, `+${l.amt} coins`, '#e8c04a');
        SFX.dmPickup(); // 'coin' never existed in the synth — it threw
      } else if (l.type === 'gun') {
        // same gun again = fresh magazine; switching guns swaps it
        heldGun = { gun: l.gun, ammo: l.gun.ammo };
        gunBullets.length = 0;
        addFloat(l.x, l.y - 14, `${l.gun.name} · ${l.gun.ammo} rds`, '#ffe28a');
        qtoast(`🔫 ${l.gun.name} — ${l.gun.ammo} rounds. SPACE to fire. Shoot 'em dry and you're back to fists!`, 'artifact');
        SFX.dmPickup();
        burst(l.x, l.y - 10, '#ffe28a');
      } else {
        const g = l.gear;
        const stat = g.slot === 'attack' ? `+${g.val} attack` : `+${g.val} armor`;
        addFloat(l.x, l.y - 14, g.name, g.slot === 'attack' ? '#e8a13a' : '#9ad0e8');
        addFloat(l.x, l.y - 28, stat, '#8be26a');
        if (!playerGear[g.slot].length) {
          // auto-equip when the slot is bare - instant power-up feel
          playerGear[g.slot] = [g];
          qtoast(`GEAR UP: ` + g.name + ` - ` + stat + `! (equipped - total: ATK ` + totalAttack() + ` / ARM ` + gearArmor() + `)`, 'artifact');
        } else {
          stash.push(g);
          qtoast(`GEAR UP: ` + g.name + ` - ` + stat + `! (sent to backpack - press TAB)`, 'artifact');
        }
        SFX.dmPickup();
        burst(l.x, l.y - 10, g.color);
      }
    }
  }
  lootDrops = lootDrops.filter(l => !l.taken);
}
function drawLoot() {
  for (const l of lootDrops) {
    const bob = Math.sin(performance.now() / 240 + l.x) * 2;
    // soft ground shadow under every drop so items sit IN the world
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(l.x, l.y + 2, 7, 3, 0, 0, 7); ctx.fill();
    if (l.type === 'coin') {
      // spinning coin: a flat ellipse whose width oscillates = 3D flip
      const flip = Math.abs(Math.sin(performance.now() / 300 + l.y));
      ctx.fillStyle = '#e8c04a';
      ctx.beginPath(); ctx.ellipse(l.x, l.y - 3 + bob, 2 + flip * 2.5, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff0b0'; ctx.fillRect(l.x - 1 + flip, l.y - 6 + bob, 1.5, 4);
    } else if (l.type === 'gun') {
      const rifle = l.gun.rifle;
      const L = rifle ? 26 : 16;                            // rifles longer
      ctx.save();
      ctx.translate(l.x, l.y - 4 + bob);
      ctx.rotate(Math.sin(performance.now() / 600 + l.y) * (rifle ? .1 : .15));
      ctx.fillStyle = l.gun.color;                          // body + barrel
      ctx.fillRect(-L / 2, -4, L, 4);
      if (rifle) {
        // curved mag + wooden/long stock for the rifle look
        ctx.fillStyle = '#23232a';
        ctx.save(); ctx.translate(0, 0); ctx.rotate(.35); ctx.fillRect(-2, 0, 4, 9); ctx.restore(); // mag
        ctx.fillStyle = l.gun.color;
        ctx.fillRect(-L / 2 - 5, -3, 5, 3);                 // stock
        ctx.fillStyle = '#1d2616';
        ctx.fillRect(L / 2 - 3, -3, 3, 2);                  // front sight
        if (l.gun.shotgun) {
          // double barrel: second tube + pump grip
          ctx.fillStyle = '#4a4a55';
          ctx.fillRect(-L / 2, -7, L - 4, 2.5);
          ctx.fillStyle = '#6e4a2a';
          ctx.fillRect(2, 0, 6, 3);                          // pump
        }
      } else {
        ctx.fillStyle = '#23232a';                          // grip
        ctx.fillRect(-1, 0, 4, 7);
        ctx.strokeStyle = '#23232a'; ctx.lineWidth = 1.6;   // trigger guard
        ctx.beginPath(); ctx.arc(-1.5, 2, 3, 0, Math.PI * .9); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.4)';              // top highlight
      ctx.fillRect(-L / 2, -4, L, 1.2);
      ctx.restore();
      // faint steel glint so guns read as valuable — rifles shine more
      fxLight(l.x, l.y - 4, rifle ? 20 : 14, '#aebcd8', rifle ? .14 : .10);
    } else {
      const g = l.gear;
      ctx.save();
      ctx.translate(l.x, l.y - 4 + bob);
      ctx.rotate(Math.sin(performance.now() / 500 + l.y) * .3);
      if (g.kind === 'shirt') {
        // tee with sleeves (not a plain square)
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.moveTo(-5, -6); ctx.lineTo(5, -6); ctx.lineTo(8, -2); ctx.lineTo(5, 0);
        ctx.lineTo(5, 6); ctx.lineTo(-5, 6); ctx.lineTo(-5, 0); ctx.lineTo(-8, -2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-4, -6, 8, 1.6);
      } else if (g.kind === 'cap') {
        ctx.fillStyle = g.color;
        ctx.beginPath(); ctx.arc(0, 0, 5, Math.PI, 0); ctx.fill();
        ctx.fillRect(-5, 0, 10, 2);
      } else { // gem: faceted diamond with sparkle, softer alpha
        ctx.globalAlpha = .85;
        ctx.fillStyle = g.color;
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, 0); ctx.lineTo(0, 6); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(2.5, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // subtle ground glow (dimmed — was washing the field in neon)
      fxLight(l.x, l.y - 4, 18, g.slot === 'attack' ? '#b8863a' : '#5a86a8', .12);
    }
  }
}

let floats = [], particles = [], shockwaves = [], bolts = [];

// ================= AMBIENT LIFE =================
// drifting clouds overhead, birds crossing the sky, leaves on the wind,
// chimney smoke — the layer that makes a map feel like a living place
const ambient = { clouds: [], birds: [], leaves: [], smoke: [], weather: 'clear' };
(function initAmbient() {
  for (let i = 0; i < 7; i++) ambient.clouds.push({
    x: Math.random() * W, y: Math.random() * H * 0.5,
    w: 160 + Math.random() * 240, h: 34 + Math.random() * 26, s: 6 + Math.random() * 10,
    a: 0.05 + Math.random() * 0.07, puffs: Array.from({ length: 4 + (Math.random() * 3 | 0) },
      () => ({ dx: (Math.random() - .5) * 140, dy: (Math.random() - .5) * 16, r: 20 + Math.random() * 30 })),
  });
  for (let i = 0; i < 5; i++) spawnBird(true);
  for (let i = 0; i < 26; i++) ambient.leaves.push({
    x: player.x + (Math.random() - .5) * 1200, y: player.y + (Math.random() - .5) * 900,
    vx: 18 + Math.random() * 30, ph: Math.random() * 7, t: Math.random() * 7,
    c: ['#c8a850', '#a8783a', '#8a9a4a', '#c96a3a'][i % 4],
  });
})();
function spawnBird(quiet) {
  const dir = Math.random() < .5 ? 1 : -1;
  ambient.birds.push({
    x: dir > 0 ? player.x - 900 : player.x + 900, y: player.y - 220 - Math.random() * 180,
    vx: dir * (60 + Math.random() * 50), t: quiet ? Math.random() * 9 : 0,
    flap: Math.random() * 7,
  });
}
window.__modStage = 'ambient';
function updateAmbient(dt) {
  for (const c of ambient.clouds) { c.x += c.s * dt; if (c.x - c.w > player.x + 1200) c.x = player.x - 1400; }
  for (const b of ambient.birds) {
    b.x += b.vx * dt; b.t += dt; b.flap += dt * 10;
    if (Math.random() < dt * 0.15) b.vx = -b.vx; // occasionally turn back
    if (Math.abs(b.x - player.x) > 1100) b.dead = true;
  }
  ambient.birds = ambient.birds.filter(b => !b.dead);
  if (ambient.birds.length < 5 && Math.random() < dt * 0.4) spawnBird(false);
  for (const l of ambient.leaves) {
    l.t += dt; l.x += (l.vx + Math.sin(l.t * 2 + l.ph) * 22) * dt; l.y += (10 + Math.cos(l.t * 1.6 + l.ph) * 14) * dt;
    if (Math.hypot(l.x - player.x, l.y - player.y) > 950) {
      const a = Math.random() * Math.PI * 2;
      l.x = player.x + Math.cos(a) * 700; l.y = player.y + Math.sin(a) * 500;
    }
  }
  // chimney smoke: seeded from building rooftops near the player
  if (Math.random() < dt * 8) {
    for (const b of buildings) {
      const bx = (b.x + b.w / 2) * TILE, by = b.y * TILE;
      if (Math.abs(bx - player.x) < 700 && Math.abs(by - player.y) < 600 && Math.random() < 0.3) {
        ambient.smoke.push({ x: bx + (Math.random() - .5) * b.w * TILE * .6, y: by + 6, t: 0, dr: (Math.random() - .5) * 8 });
        break;
      }
    }
  }
  for (const s of ambient.smoke) { s.t += dt; s.x += (s.dr + 6) * dt; s.y -= 14 * dt; }
  ambient.smoke = ambient.smoke.filter(s => s.t < 3.2);
}
function drawAmbientBack() {
  // animated campfire flames over the baked ember beds (visible-area scan)
  const cw = canvas.width / scale, ch = canvas.height / scale;
  const camL = Math.max(0, player.x - cw / 2 - 40), camT = Math.max(0, player.y - ch / 2 - 40);
  const camR = Math.min(W, player.x + cw / 2 + 40), camB = Math.min(H, player.y + ch / 2 + 40);
  const tx0 = Math.floor(camL / TILE), ty0 = Math.floor(camT / TILE);
  const tx1 = Math.ceil(camR / TILE), ty1 = Math.ceil(camB / TILE);
  const now = performance.now();
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (map[ty * MAP_W + tx] !== T.CAMPFIRE) continue;
    const fx = tx * TILE + TILE / 2, fy = ty * TILE + TILE / 2;
    for (let i = 0; i < 2; i++) {
      const sway = Math.sin(now / 120 + i * 2.4 + tx) * 2.5;
      const fh = 10 + Math.sin(now / 90 + i * 1.7) * 3;
      const grd = ctx.createLinearGradient(fx + sway, fy - fh, fx, fy);
      grd.addColorStop(0, 'rgba(255,220,120,0.95)');
      grd.addColorStop(.5, 'rgba(255,140,50,0.8)');
      grd.addColorStop(1, 'rgba(200,60,20,0.15)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(fx - 4 + sway * .3, fy);
      ctx.quadraticCurveTo(fx - 2 + sway, fy - fh * .7, fx + sway, fy - fh);
      ctx.quadraticCurveTo(fx + 2 + sway, fy - fh * .7, fx + 4 + sway * .3, fy);
      ctx.closePath(); ctx.fill();
    }
    if (Math.random() < 0.25) {
      particles.push({ x: fx + (Math.random() - .5) * 8, y: fy - 4, vx: (Math.random() - .5) * 20, vy: -40 - Math.random() * 30, life: .6, color: '#ffb84a' });
    }
  }
  // soft clouds overhead (world-space, above buildings, under lighting)
  for (const c of ambient.clouds) {
    if (Math.abs(c.x - player.x) > 1300) continue;
    ctx.fillStyle = `rgba(255,250,240,${c.a})`;
    for (const p of c.puffs) {
      ctx.beginPath(); ctx.ellipse(c.x + p.dx, c.y + p.dy, p.r, p.r * 0.42, 0, 0, 7); ctx.fill();
    }
  }
}
// camera helpers for ambient spawns (used inside drawAmbientFront)
function camX0() { return Math.max(0, Math.min(W - canvas.width / scale, player.x - canvas.width / scale / 2)); }
function camY0() { return Math.max(0, Math.min(H - canvas.height / scale, player.y - canvas.height / scale / 2)); }
function drawAmbientFront() {
  // birds: small flocks crossing the sky high above the rooftops — the town
  // feels watched-over and alive. 1-3 birds at a time, drifting across.
  if (!ambient.birds) ambient.birds = [];
  if (ambient.birds.length < 3 && Math.random() < 0.006) {
    const fromLeft = Math.random() < 0.5;
    ambient.birds.push({
      x: fromLeft ? camX0() - 30 : camX0() + canvas.width / scale + 30,
      y: camY0() + 40 + Math.random() * (canvas.height / scale * 0.4),
      vx: (fromLeft ? 1 : -1) * (40 + Math.random() * 30),
      vy: (Math.random() - 0.5) * 12,
      ph: Math.random() * 7,
    });
  }
  for (const b of ambient.birds) {
    b.x += b.vx * 0.016; b.y += b.vy * 0.016;
    const flap = Math.sin(performance.now() / 90 + b.ph);
    ctx.strokeStyle = 'rgba(40,32,24,0.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(b.x - 5, b.y - flap * 3);
    ctx.lineTo(b.x, b.y + 1);
    ctx.lineTo(b.x + 5, b.y - flap * 3);
    ctx.stroke();
  }
  ambient.birds = ambient.birds.filter(b => b.x > camX0() - 80 && b.x < camX0() + canvas.width / scale + 80);
  // leaves swirling on the wind
  for (const l of ambient.leaves) {
    ctx.save();
    ctx.translate(l.x, l.y + Math.sin(l.t * 3 + l.ph) * 3);
    ctx.rotate(Math.sin(l.t * 2.2 + l.ph) * 1.2);
    ctx.fillStyle = l.c;
    ctx.fillRect(-2.5, -1.5, 5, 3);
    ctx.restore();
  }
  // chimney smoke wisps
  for (const s of ambient.smoke) {
    const a = Math.max(0, .22 - s.t * .07);
    ctx.fillStyle = `rgba(200,196,190,${a})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, 5 + s.t * 9, 0, 7); ctx.fill();
  }
  // birds
  for (const b of ambient.birds) {
    const w = Math.sin(b.flap) * 4;
    ctx.strokeStyle = 'rgba(30,26,22,0.65)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - 5, b.y - w); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x + 5, b.y - w);
    ctx.stroke();
  }
  ctx.lineWidth = 1; ctx.lineCap = 'butt';
}
// kill animations: dying entities fly back, tumble, land, dissolve
let corpses = []; // {x,y,vx,vy,rot,vr,kind,color,t,phase} phase: fly→land→dissolve

// grappling hook: fires toward facing, sticks to walls/trees, yanks you over
let hook = null; // {x,y,vx,vy,state:'fly'|'stuck'|'pull', len}
let hookCd = 0;
let trauma = 0;

// spawn a kill animation when something dies (dir = knockback direction)
// ================= KILL GROWTH =================
// XP from NPC kills (NOT the BR bots — those are the actual match). Each level:
// +3 punch damage, +10 max HP (healed by the same amount), +0.5/s regen.
// DARK/BOOST: every dark point earned also grants a small permanent boost —
// killing NPCs makes you visibly stronger, quest points stay the big payout.
// every dark point permanently boosts the fighter: +0.4 punch dmg, +2 maxHP
// (and heals the new HP immediately — the boost is felt, not stored)
function applyDarkBoost(pts) {
  if (pts <= 0) return;
  player.punchDmg += pts * 0.4;
  const hpUp = Math.round(pts * 2);
  player.maxHp += hpUp; player.hp = Math.min(player.maxHp, player.hp + hpUp);
  player.regenRate += pts * 0.05;
  // a small dark shimmer so the player SEES the boost land
  if (pts >= 1) {
    fxBurst(player.x, player.y - 24, { n: 6, color: '#b090e0', speed: 70, size: 2.2, glow: 2, life: .35 });
  }
}

function gainKillXP(kind) {
  const xp = kind === 'boss' ? 3 : kind === 'armed' ? 2 : 1;
  player.xp += xp;
  // the avatar boost: 0.5 punch dmg + 1.5 maxHP per dark point this kill granted
  const dmGain = kind === 'boss' ? 2 : kind === 'armed' ? 1 : 0.5;
  applyDarkBoost(dmGain);
  while (player.xp >= player.xpNext) {
    player.xp -= player.xpNext;
    player.level++;
    player.xpNext = Math.round(player.xpNext * 1.5);
    player.punchDmg += 3;
    player.kickDmg += 5;
    player.maxHp += 10; player.hp = Math.min(player.maxHp, player.hp + 10);
    player.regenRate += 0.5;
    fxBurst(player.x, player.y - 30, { n: 24, color: '#8be26a', speed: 180, glow: 3, life: .7, grav: -60 });
    fxRing(player.x, player.y - 20, { r0: 8, vr: 420, maxR: 90, width: 5, color: '#8be26a' });
    addFloat(player.x, player.y - 72, `⭐ LEVEL ${player.level}! +dmg +hp`, '#8be26a');
    SFX.quest();
  }
}

function spawnCorpse(x, y, kind, color, dx, dy) {
  const d = Math.hypot(dx, dy) || 1;
  corpses.push({
    x, y, vx: dx / d * 180, vy: dy / d * 180 - 120,
    rot: 0, vr: (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 6),
    kind, color, t: 0, phase: 0,
  });
}
function updateCorpses(dt) {
  for (const c of corpses) {
    c.t += dt;
    if (c.phase === 0) {        // fly: ballistic arc
      c.x += c.vx * dt; c.y += c.vy * dt;
      c.vy += 500 * dt; c.rot += c.vr * dt;
      if (c.t > 0.55) { c.phase = 1; c.t = 0; burst(c.x, c.y - 6, 'rgba(160,138,95,0.8)'); trauma = Math.min(1, trauma + .1); }
    } else if (c.phase === 1) { // landed: brief squash + modern impact FX
      if (c.t > 0.25) { c.phase = 2; c.t = 0; }
    } else {                    // dissolve: modern glow particles rise
      if (Math.random() < .6) fxBurst(c.x + (Math.random() - .5) * 14, c.y - Math.random() * 12, { n: 1, color: c.kind === 'cultist' ? '#c05a8a' : '#a06ad8', speed: 30, size: 2.5, glow: 2.6, grav: -30, life: .8, drag: .98 });
      if (c.t < 0.15) fxLight(c.x, c.y - 8, 34, c.kind === 'cultist' ? '#c05a8a' : '#a06ad8', .35);
      if (c.t > 1.1) c.done = true;
    }
  }
  corpses = corpses.filter(c => !c.done);
}
function drawCorpses() {
  for (const c of corpses) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.phase === 0 ? c.rot : (c.phase === 1 ? Math.round(c.rot / Math.PI) * Math.PI : 0)); // land flat
    if (c.phase === 1) ctx.scale(1.25, 0.8);      // squash on landing
    const alpha = c.phase === 2 ? Math.max(0, 1 - c.t / 1.1) : 1;
    ctx.globalAlpha = alpha;
    if (c.kind === 'cultist') {
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(-11, 4); ctx.lineTo(11, 4); ctx.fill();
      ctx.fillStyle = '#241f28'; ctx.beginPath(); ctx.arc(0, -10, 5, 0, 7); ctx.fill();
    } else { // folk / bandit: body lying down
      ctx.fillStyle = c.color;
      ctx.fillRect(-13, -5, 26, 8);
      ctx.fillStyle = '#d8b090'; ctx.fillRect(9, -4, 7, 7);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

// ================= UI =================
const ui = document.getElementById('ui');
const trackerEl = document.getElementById('tracker');
const invEl = document.getElementById('inv');
const invListEl = document.getElementById('invlist');
const invTotalsEl = document.getElementById('invtotals');
let invOpen = false;

// ================= INVENTORY / LOADOUT =================
// gear lives in `stash` (backpack); equipping moves it into playerGear slots.
// All equipped gear applies its stat; the panel shows exactly what Top G wears.
let stash = []; // unequipped gear items
function toggleInv(force) {
  // ghosts can't fiddle with gear — spectator stays pure
  if (BR.spectating) { invOpen = false; invEl.style.display = 'none'; return; }
  invOpen = force !== undefined ? force : !invOpen;
  if (invOpen && dialogOpen) closeDialog();
  if (dialogOpen && invOpen) { invOpen = false; }
  invEl.style.display = invOpen ? 'block' : 'none';
  if (invOpen) renderInv(); // (a per-frame SFX.talk() here was droning 60/sec)
}
function renderInv() {
  const fillSlot = (id, slot) => {
    const el = document.getElementById(id);
    const g = playerGear[slot][0];
    el.classList.toggle('empty', !g);
    el.querySelector('.gearname').textContent = g ? g.name : '— empty —';
    el.querySelector('.stat').textContent = g ? `+${g.val} armor` : '';
  };
  fillSlot('inv_attack', 'attack');
  fillSlot('inv_head', 'head');
  fillSlot('inv_body', 'body');
  fillSlot('inv_legs', 'legs');
  // set progress: which armor sets are you closest to completing?
  const setBits = Object.entries(ARMOR_SETS).map(([id, s]) => {
    const owned = ['head', 'body', 'legs'].filter(sl => playerGear[sl][0]?.set === id).length;
    const full = owned === 3;
    const active = activeArmorSet()?.id === id;
    return `<span style="display:inline-block;margin:2px 4px 2px 0;padding:2px 7px;border-radius:7px;font-size:10.5px;` +
      (active ? 'background:#1d2a14;color:#8be26a;border:1px solid #8be26a' : full ? 'background:#2a2a14;color:#e8c04a' : 'background:#241d12;color:#8a7a5a') +
      `">${s.name} ${owned}/3${active ? ' ACTIVE' : ''}</span>`;
  }).join('');
  // backpack list: click to equip (moves into the matching slot, swapping)
  invListEl.innerHTML = stash.length ? stash.map((g, i) =>
    `<li data-i="${i}"><span class="nm">${g.name}</span><span class="st">+${g.val} ${g.slot === 'attack' ? 'attack' : 'armor · ' + g.slot}</span></li>`
  ).join('') : '<li style="justify-content:center;color:#6a6055">backpack empty — beat on crews, they drop gear</li>' +
    `<div style="margin-top:8px;font-size:11px;color:#9ad0e8">${setBits}</div>`;
  invListEl.querySelectorAll('li[data-i]').forEach(li => {
    li.onclick = () => { equipStash(parseInt(li.dataset.i, 10)); };
  });
  // equipped items are also clickable to unequip back to the stash
  ['inv_attack', 'inv_head', 'inv_body', 'inv_legs'].forEach(id => {
    const slot = id === 'inv_attack' ? 'attack' : id === 'inv_head' ? 'head' : id === 'inv_body' ? 'body' : 'legs';
    const el = document.getElementById(id);
    el.style.cursor = playerGear[slot].length ? 'pointer' : 'default';
    el.onclick = () => { if (playerGear[slot].length) unequipSlot(slot); };
  });
  const set = activeArmorSet();
  invTotalsEl.innerHTML = `⚔ Attack <b style="color:#e8a13a">${totalAttack()}</b> &nbsp;·&nbsp; 🛡 Armor <b style="color:#9ad0e8">${gearArmor()}</b>${set ? ` &nbsp;·&nbsp; <span style="color:#8be26a">SET BONUS +${set.bonus} (${set.name})</span>` : ''} &nbsp;·&nbsp; 💰 ${player.coins} coin`;
}
function equipStash(i) {
  const g = stash[i];
  if (!g) return;
  stash.splice(i, 1);
  const prev = playerGear[g.slot][0];
  playerGear[g.slot] = [g];
  if (prev) stash.push(prev);
  SFX.dmPickup();
  addFloat(player.x, player.y - 60, `EQUIPPED ${g.name}`, '#8be26a');
  burst(player.x, player.y - 30, g.color);
  renderInv();
}
function unequipSlot(slot) {
  const g = playerGear[slot][0];
  if (!g) return;
  playerGear[slot] = [];
  stash.push(g);
  SFX.dmPickup();
  addFloat(player.x, player.y - 60, `STOWED ${g.name}`, '#9a8a6a');
  renderInv();
}
const toastEl = document.getElementById('toast');
const dialogEl = document.getElementById('dialog');
let dialogOpen = false, dialogNpc = null, dialogMode = 'main';
let toastTimer = 0;

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.style.display = 'block';
  toastTimer = 3.5;
}
function qtoast(msg, sfx) {
  toast(msg);
  // sounds disabled: looping one-shot stingers piled up into a drone.
  // Set SFX_ENABLED true to bring them back.
  if (sfx && SFX_ENABLED && SFX[sfx]) SFX[sfx]();
}
function addFloat(x, y, text, color) { floats.push({ x, y, text, color, life: 1 }); }
// master switch for the stinger sounds (quest/ambush/chant/etc.)
const SFX_ENABLED = false;

function karmaTitle() {
  const k = player.karma;
  if (k >= 0) return KARMA.goodTitle[Math.min(4, Math.floor(k / 3))];
  return KARMA.badTitle[Math.min(4, Math.floor(-k / 3))];
}

// UI DOM writes are expensive — throttle to ~10 Hz instead of every frame.
// This was the combat stutter: innerHTML rebuilds 60x/sec during fights.
let uiTimer = 0;
function updateUI() {
  uiTimer -= 1/60;
  if (uiTimer > 0) return;
  uiTimer = 0.1;
  const arts = player.artifacts.length ? player.artifacts.map(a => ARTIFACTS[a].name).join(' · ') : '';
  const kc = player.karma >= 0 ? 'karma-good' : 'karma-bad';
  const hpPct = Math.max(0, player.hp / player.maxHp) * 100;
  const lpPct = Math.min(100, player.lightPts / 10 * 100);
  const dmPct = Math.min(100, player.darkPts / 10 * 100);
  const combo = player.comboTimer > 0 ? `<div style="color:#e8a13a; font-weight:bold">COMBO WINDOW!</div>` : '';
  ui.innerHTML =
    `<div class="bar hp"><i style="width:${hpPct}%"></i><span>HP ${Math.max(0, Math.round(player.hp))}/${player.maxHp}</span></div>` +
    `<div class="bar lp"><i style="width:${lpPct}%"></i><span>✦ Light ${player.lightPts}</span></div>` +
    `<div class="bar dm"><i style="width:${dmPct}%"></i><span>◈ Dark Matter ${Math.floor(player.darkPts)}</span></div>` +
    `<div>💰 ${player.coins} coin</div>` +
    (BR.active ? `<div style="color:#8be26a; font-weight:bold">⭐ LVL ${player.level} · XP ${player.xp}/${player.xpNext} — kills make you stronger</div>` : '') +
    (player.darkPts > 0 ? `<div style="color:#b090e0; font-size:12px">◈ DM ${Math.floor(player.darkPts)} · +${(player.darkPts * 0.4).toFixed(1)} ATK · +${Math.round(player.darkPts * 2)} HP</div>` : '') +
    combo +
    (heldGun ? `<div style="color:#ffe28a; font-weight:bold">🔫 ${heldGun.gun.name} · ${heldGun.ammo} rds</div>` : '') +
    (BR.active ? '' : `<div style="color:#c9862b; font-size:12px">Searching for: Top T</div>`) +
    (gearAttack() || gearArmor() ? `<div style="color:#9ad0e8; font-size:12px">⚔ ATK ${totalAttack()} · 🛡 ARM ${gearArmor()}</div>` : '') +
    (arts ? `<div style="color:#b090e0; font-size:12px; max-width:220px">🜂 ${arts}</div>` : '');
}

function openDialog(npc, mode = 'main') {
  dialogOpen = true; dialogNpc = npc; dialogMode = mode;
  // quest2 tracking: pick whichever of quest/quest2 is pending
  if (mode === 'main') {
    const q2 = npc.quest2;
    if (q2 && !player.quests[q2.id] && !player.flags['done_' + q2.id]) { mode = 'quest2'; dialogMode = mode; }
  }
  const who = dialogEl.querySelector('.who');
  const text = dialogEl.querySelector('.text');
  who.textContent = npc.name;
  if (mode === 'quest') {
    text.innerHTML = `${npc.quest.desc}<br><span class="key">[E]</span> Accept · <span class="key">[ESC]</span> walk away`;
  } else if (mode === 'quest2') {
    const q = npc.quest2;
    const prog = quest2Progress(q);
    text.innerHTML = `${q.desc}${prog}<br><span class="key">[E]</span> Accept · <span class="key">[ESC]</span> walk away`;
  } else if (mode === 'turnin') {
    text.innerHTML = `"You actually did it. Here — take these points, and this." <span class="key">[E]</span> collect`;
  } else if (mode === 'sledge_choice') {
    text.innerHTML = `"Pay 50 coin and walk, or swing and see."` +
      `<br><span class="key">[1]</span> Pay 50 coin (stays clean) · <span class="key">[2]</span> Fight him (Reckless path)`;
  } else if (mode === 'sheriff_reward') {
    text.innerHTML = `"Take the Iron Sigil, kid. Wear it proud." <span class="key">[E]</span> accept`;
  } else if (mode === 'skills') {
    const l = SKILLS.light.map((s, i) => {
      const owned = has('light', s.id);
      const can = !owned && player.lightPts >= s.cost;
      const col = owned ? '#8be26a' : can ? '#e8d06a' : '#888';
      return `<div style="color:${col}">[${i + 1}] ${owned ? '✔' : ''} ${s.name} (${s.cost}✦) — ${s.desc}</div>`;
    }).join('');
    const d = SKILLS.dark.map((s, i) => {
      const owned = has('dark', s.id);
      const can = !owned && player.darkPts >= s.cost;
      const col = owned ? '#b090e0' : can ? '#e8d06a' : '#888';
      const key = ['8', '9', '0'][i];
      return `<div style="color:${col}">[${key}] ${owned ? '✔' : ''} ${s.name} (${s.cost}◈) — ${s.desc}</div>`;
    }).join('');
    text.innerHTML =
      `<div style="color:#8be26a">✦ LIGHT PATH — ${player.lightPts} pts</div>${l}<br>` +
      `<div style="color:#b090e0">◈ DARK PATH — ${Math.floor(player.darkPts)} dark matter</div>${d}<br>` +
      `<span class="key">[ESC]</span> close`;
  } else {
    text.innerHTML = `"${npc.greet}"` + (npc.quest && !player.quests[npc.quest.id] && !player.flags['done_' + npc.quest.id]
      ? `<br><br><span class="key">[E]</span> hear more…` : '');
  }
  dialogEl.style.display = 'block';
}
function closeDialog() { dialogOpen = false; dialogEl.style.display = 'none'; dialogNpc = null; }
// progress readout for the Top-T-clue quests
function quest2Progress(q) {
  if (q.id === 'gert_coins') {
    const n = Math.min(4, player.flags['cult_kills'] || 0);
    return `<br><span style="color:#8be26a">Medallions: ${n}/4</span>`;
  }
  if (q.id === 'millie_manifest') return `<br><span style="color:#8be26a">Syndicate crew felled: ${Math.min(4, player.flags['cult_kills'] || 0)}/4</span>`;
  if (q.id === 'widow_vengeance') return `<br><span style="color:#8be26a">Dusk Kings cultists felled: ${Math.min(5, player.flags['cult_kills'] || 0)}/5</span>`;
  if (q.id === 'pip_witness') return `<br><span style="color:#8be26a">Coins for sweets: have ${player.coins}/3</span>`;
  if (q.id === 'scrapbook') {
    const f = ['scrap_bakery', 'scrap_pawn', 'scrap_depot'].filter(w => player.flags[w]).length;
    return `<br><span style="color:#8be26a">Scrapbook pieces: ${f}/3 (visit the marked doors)</span>`;
  }
  return '';
}

// ================= input =================
window.__modStage = 'keydown';
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (!started) {
    // on the start screen: 1/2/3 or ←/→ pick the fighter — swallowed so the
    // game keys don't fire. STARTING happens only via the SOLO / ONLINE buttons
    // (mouse or tap) — ENTER no longer force-starts solo, players choose a mode
    if (['1', '2', '3', 'arrowleft', 'arrowright'].includes(k) && window.__charSelectKey) {
      if (window.__charSelectKey(k)) { e.preventDefault(); return; }
    }
    return;
  }
  if (invOpen) {
    if (k === 'tab' || k === 'i' || k === 'escape') { e.preventDefault(); toggleInv(false); }
    return; // the loadout panel swallows game keys while open
  }
  keys[k] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();

  if (dialogOpen) {
    const npc = dialogNpc;
    if (k === 'escape') { closeDialog(); return; }
    if (dialogMode === 'skills') {
      const li = ['1', '2', '3'].indexOf(k);
      const di = ['8', '9', '0'].indexOf(k);
      if (li >= 0) buySkill('light', li);
      if (di >= 0) buySkill('dark', di);
      return;
    }
    if (k === '1' && dialogMode === 'sledge_choice') {
      if (player.coins >= 50) { player.coins -= 50; sledgePaid = true; toast('Sledge pockets the coin and steps aside.'); closeDialog(); }
      else toast("You don't have 50 coin. He laughs.");
      return;
    }
    if (k === '2' && dialogMode === 'sledge_choice') { startSledgeFight(); closeDialog(); return; }
    if (k === 'e') {
      if (dialogMode === 'quest') {
        player.quests[npc.quest.id] = { npc: npc.id, done: false };
        qtoast(`Quest accepted: ${npc.quest.title}`, 'quest');
        if (npc.give) grantArtifact(npc.give.artifact, npc);
        closeDialog();
      } else if (dialogMode === 'quest2') {
        player.quests[npc.quest2.id] = { npc: npc.id, done: false, q2: true };
        qtoast(`Quest accepted: ${npc.quest2.title}`, 'quest');
        closeDialog();
      } else if (dialogMode === 'turnin') {
        const q = npc.quest;
        player.flags['done_' + q.id] = true;
        player.karma += q.reward;
        player.lightPts += q.reward;
        if (q.id === 'pip_food') player.coins += 5;
        if (npc.give) grantArtifact(npc.give.artifact, npc);
        toast(`+${q.reward} Good Samaritan and +${q.reward} light points!`); SFX.quest();
        if (npc.id === 'doc') player.flags['sledge_quest'] = true;
        closeDialog();
      } else if (dialogMode === 'sheriff_reward') {
        grantArtifact('iron_sigil', npc); closeDialog();
      } else if (npc.quest && npc.quest.id === 'sledge' && !sledgeDefeated && !sledgePaid) {
        openDialog(npc, 'sledge_choice');
      } else if (npc.quest && !player.quests[npc.quest.id] && !player.flags['done_' + npc.quest.id]) {
        openDialog(npc, 'quest');
      } else { closeDialog(); }
      return;
    }
    return;
  }

  if (k === 'e') {
    SFX.talk();
    // priority: a person standing very close to you beats a door — but a door
    // you're clearly standing on still wins over a distant NPC
    const door = nearestDoor();
    const doorDist = door ? Math.hypot(door.door[0] * TILE + 16 - player.x, door.door[1] * TILE + 16 - player.y) : 999;
    const n = nearestNPC();
    const nDist = n ? Math.hypot(n.fx - player.x, n.fy - player.y) : 999;
    if (n && nDist < 40) tryInteract();                          // right next to a person
    else if (door && doorDist < 30) enterBuilding(door);         // standing on the doorstep
    else if (n && nDist < doorDist) tryInteract();
    else if (door) enterBuilding(door);
    else if (n) tryInteract();
  }
  if (k === ' ') { e.preventDefault(); doPunch(); }
  // F is the only fire button: grenade launcher > held gun > special skill
  if (k === 'f') { e.preventDefault(); if (heldGL) fireGL(); else if (heldGun) fireGun(); else doSpecial(); }
 // TESTING helpers: T drops a rival fighter beside you (works even in grace),
 // Y downs the nearest one. Remove before hosting if you like.
 if (k === 't' && BR.active) { e.preventDefault(); window.__brTest(1); qtoast('🧪 TEST fighter spawned beside you (fight phase forced)', 'ambush'); }
 if (k === 'y' && BR.active) { e.preventDefault(); window.__brHurt(0, 999); }
 if (k === 'v') { hook ? releaseHook() : fireHook(); }   // grapple hook (moved off G)
 if (k === 'n' && e.shiftKey) {
   e.preventDefault();
   document.getElementById('musicSkip').click(); // next track
 } else if (k === 'n') {
   e.preventDefault();
   document.getElementById('musicBtn').click(); // toggle music
 }
  if (k === 'r') doKick();
  if (k === 'j') doJojo();
  if (k === 'g') { e.preventDefault(); doCharAbility(); }     // G: fighter ability (echo/magnet/dash) — the ONLY ability of your pick
  if (k === 'h') { e.preventDefault(); doCharAbility(); }   // H also works
  if (k === 'k') {
    const n = nearestNPC();
    if (n) openDialog(n, 'skills');
    else toast('Stand near someone to train.');
  }
  if (k === 'm') {
    const m = document.getElementById('map');
    m.style.display = m.style.display === 'block' ? 'none' : 'block';
  }
  if (k === 'tab' || k === 'i') { e.preventDefault(); toggleInv(); }
  if (k === 'r' && BR.active && BR.phase === 'lost') { brStartRoyale(); }
  if (k === 'n' && e.shiftKey) { nextTrack(); }
  if (k === '+' || k === '=') { volumeUp(); }
  if (k === '-') { volumeDown(); }
  if (k === 'q') {
    const qs = Object.entries(player.quests).filter(([, v]) => !v.done);
    if (qs.length) toast('Quests: ' + qs.map(([, v]) => NPCS.find(n => n.id === v.npc).quest.title).join(' | '));
    else toast('No active quests. Talk to people (E).');
  }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

function buySkill(tree, i) {
  const s = SKILLS[tree][i];
  if (!s) return;
  if (has(tree, s.id)) { toast('Already learned.'); return; }
  const pts = tree === 'light' ? player.lightPts : player.darkPts;
  if (pts < s.cost) { toast(`Not enough ${tree === 'light' ? 'light points ✦' : 'dark matter ◈'} (need ${s.cost}).`); return; }
  if (tree === 'light') player.lightPts -= s.cost; else player.darkPts -= s.cost;
  player[tree + 'Skills'][s.id] = true;
  if (s.id === 'l1' || s.id === 'd1') player.punchDmg += 6;
  toast(`✦ Learned ${s.name}!`); SFX.skill();
  burst(player.x, player.y - 30, tree === 'light' ? '#ffe28a' : '#a06ad8');
  if (dialogNpc) openDialog(dialogNpc, 'skills');
}

// ================= artifacts / fx =================
function grantArtifact(id, npc) {
  if (player.artifacts.includes(id)) return;
  player.artifacts.push(id);
  qtoast(`✦ Artifact received: ${ARTIFACTS[id].name}!`, 'artifact');
  burst(npc.fx, npc.fy - 30, P.purple);
}
function burst(x, y, color) {
  // legacy bursts route through the modern FX layer
  fxBurst(x, y, { color, n: 16, speed: 150, life: .55, up: 40, glow: 2.2 });
}

// ================= interaction =================
function nearestDoor() {
  let best = null, bd = 60;
  for (const b of buildings) {
    const [dx, dy] = b.door;
    const d = Math.hypot(dx * TILE + 16 - player.x, dy * TILE + 16 - player.y);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

// find the nearest non-solid tile to (tx,ty), scanning outward in a spiral —
// guarantees the exit point of a building is always walkable (pond/props move!)
function walkableNear(tx, ty) {
  const check = (x, y) => {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return null;
    if (!SOLID.has(map[y * MAP_W + x])) return { x: x * TILE + 16, y: y * TILE + 20 };
    return null;
  };
  if (check(tx, ty)) return check(tx, ty);
  for (let r = 1; r < 8; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; // ring only
      const hit = check(tx + dx, ty + dy);
      if (hit) return hit;
    }
  }
  return { x: tx * TILE + 16, y: ty * TILE + 20 }; // last resort
}

function enterBuilding(b) {
  const id = DOOR_INTERIORS[b.label];
  if (!id || !INTERIORS[id]) { toast('The door is locked. (' + b.label + ')'); SFX.door(); return; }
  // remember where we came from: 2 tiles below the door, resolved to walkable ground
  returnPos = walkableNear(b.door[0], b.door[1] + 2);
  loadMsg = b.label.toLowerCase();
  pendingLoad = id; loadTimer = 0.2;   // quick 0.2s door-swing fade
  SFX.door();
}
function exitInterior() {
  const p = returnPos || { x: player.x, y: player.y };
  inside = null;
  roomInvader = null;   // the invader stays behind (its overworld self resumes)
  roomAmbush = [];
  roomClue = null;
  player.x = p.x; player.y = p.y;
  loadMsg = '';
  pendingLoad = '__exit__'; loadTimer = 0.2;
  SFX.door();
}

function nearestNPC() {
  if (BR.active) return null; // no story NPCs during a royale match
  let best = null, bd = 70;
  for (const n of npcs) {
    const d = Math.hypot(n.fx - player.x, n.fy - player.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
function tryInteract() {
  const n = nearestNPC();
  if (!n) return;
  // ---- story NPCs ----
  if (n.id === 'agatha') {
    const q = n.quest;
    if (q && !player.quests[q.id] && !player.flags['done_' + q.id]) {
      openDialog(n, 'quest'); return;
    }
    if (player.quests[q.id] && !player.quests[q.id].done) {
      const found = ['w_diner', 'w_bar', 'w_sheriff'].filter(w => player.flags[w]).length;
      if (found >= 3) {
        player.quests[q.id].done = true;
        player.flags['done_' + q.id] = true;
        player.karma += q.reward; player.lightPts += q.reward;
        grantArtifact('witness_ledger', n);
        qtoast('EPIC COMPLETE! Agatha closes the ledger. "Three crews. One ring. The Dusk Kings takes at dusk, the Gray Syndicate the grieving, and the Ash Mob... they took YOUR brother first. The ledger shows the way, child. +8 Good and light points."', 'artifact');
        player.flags['ring_revealed'] = true;
        return;
      }
      toast(`Agatha waits on witnesses. (${found}/3 — visit the marked doors)`);
      return;
    }
    openDialog(n); return;
  }
  if (n.id === 'hermit') {
    const q = n.quest;
    if (q && !player.quests[q.id] && !player.flags['done_' + q.id]) {
      openDialog(n, 'quest'); return;
    }
    if (player.quests[q.id] && !player.quests[q.id].done) {
      if ((player.flags['herbs'] || 0) >= 3) {
        player.quests[q.id].done = true;
        player.flags['done_' + q.id] = true;
        player.karma += q.reward; player.lightPts += q.reward;
        grantArtifact('veil_key', n);
        toast(`+${q.reward} Good Samaritan and light points! The forest hums approvingly.`); SFX.quest();
        return;
      }
      toast(`Fen waits for his herbs. (${player.flags['herbs'] || 0}/3)`); return;
    }
    openDialog(n); return;
  }
  if (n.id === 'ash') {
    if (ashDefeated) { toast('Father Ash kneels, whispering to nothing. The veil is broken.'); return; }
    openDialog(n);
    if (!ash.hostile) {
      ash.hostile = true;
      for (const c of cultists) c.hostile = true;
      qtoast('Father Ash raises his arms. "Then GIVE, little brother. GIVE IT ALL!"', 'sectChant');
    }
    return;
  }
  if (n.id === 'franco') {
    if (franco.fled) { toast('He is already gone. Only bootprints in the darkstone remain.'); return; }
    if (ashDefeated && !franco.saved) {
      franco.saved = true;
      player.karma += 5; player.lightPts += 5;
      qtoast('TOP T IS FREE! +5 Good Samaritan and light points!', 'quest');
      burst(franco.x, franco.y - 30, '#8be26a');
      setTimeout(() => {
        franco.fled = true;
        qtoast('Top T wrenches away. "Don\'t follow me. I mean it." He runs south, into the pines.', 'down');
      }, 2500);
      return;
    }
    openDialog(n); return;
  }
  if (n.id === 'sledge') {
    if (sledgeDefeated) { toast(`"Go on then. Square's yours."`); return; }
    if (sledgePaid) { toast('"Pleasure doing business."'); return; }
    openDialog(n, 'sledge_choice'); return;
  }
  if (n.id === 'sheriff') {
    if (sledgeDefeated && !player.flags['sheriff_reward']) {
      player.flags['sheriff_reward'] = true; player.karma += 3; player.lightPts += 3;
      openDialog(n, 'sheriff_reward');
      toast('+3 Good Samaritan and +3 light points!');
      return;
    }
    openDialog(n); return;
  }
  const q = n.quest;
  if (q && player.quests[q.id] && !player.quests[q.id].done) {
    let done = false;
    if (q.id === 'lost_cat' && player.flags['cat_found']) done = true;
    if (q.id === 'pip_food' && player.flags['pip_fed']) done = true;
    if (done) { player.quests[q.id].done = true; openDialog(n, 'turnin'); return; }
  }
  // ---- Top-T-clue quests (quest2) ----
  const q2 = n.quest2;
  if (q2) {
    const st = player.quests[q2.id];
    if (st && !st.done) {
      let done = false;
      if (q2.id === 'gert_coins' && (player.flags['cult_kills'] || 0) >= 4) done = true;
      if (q2.id === 'millie_manifest' && (player.flags['cult_kills'] || 0) >= 4) done = true;
      if (q2.id === 'widow_vengeance' && (player.flags['cult_kills'] || 0) >= 5) done = true;
      if (q2.id === 'pip_witness' && player.coins >= 3) done = true;
      if (q2.id === 'scrapbook') {
        const f = ['scrap_bakery', 'scrap_pawn', 'scrap_depot'].filter(w => player.flags[w]).length;
        if (f >= 3) done = true;
      }
      if (done) {
        st.done = true;
        player.flags['done_' + q2.id] = true;
        player.karma += q2.reward; player.lightPts += q2.reward;
        if (q2.id === 'pip_witness') {
          player.coins -= 3;
          player.flags['pip_witness_done'] = true;
          qtoast('Pip, mouth full: "He went EAST, mister. With the hooded ones. The depot man saw it. +3 Good and light points!"', 'quest');
        } else if (q2.id === 'scrapbook') {
          grantArtifact('ashen_ledger', n);
          qtoast('EPIC CLUE! Agatha binds the scrapbook. "Every mark points east through the darkstone camps, child. He is ALIVE." +6 Good and light points!', 'artifact');
        } else if (q2.id === 'gert_coins') {
          qtoast('Gert reads the mint-marks. "Ash Mob coin, struck this year, east mine mark. Top T was taken EAST. +4 Good and light points!"', 'quest');
        } else if (q2.id === 'millie_manifest') {
          qtoast('Millie remembers! "Three crates, sealed, EAST TERMINAL. And your Top T asked for a second ticket — he wanted someone to follow him. +5 Good and light points!"', 'quest');
        } else if (q2.id === 'widow_vengeance') {
          qtoast('The Widow weeps and nods. "My boy breathes. Top T bought him that. +5 Good and light points!"', 'quest');
        }
        SFX.quest();
        return;
      }
      openDialog(n, 'quest2'); return;
    }
    if (!st && !player.flags['done_' + q2.id]) { openDialog(n, 'quest2'); return; }
  }
  if (q && player.quests[q.id]) { closeDialog(); return; }
  if (q && player.flags['done_' + q.id]) { openDialog(n); return; }
  openDialog(n, q ? 'quest' : 'main');
}

function startSledgeFight() {
  toast('Sledge and his goons lunge at you!');
  for (const h of hostiles) h.hostile = true;
}

// ================= combat =================
function facingVec() {
  return {
    x: player.facing === 'left' ? -1 : player.facing === 'right' ? 1 : 0,
    y: player.facing === 'up' ? -1 : player.facing === 'down' ? 1 : 0,
  };
}

// ================= grappling hook (H) =================
// Fires a claw toward your facing direction (or toward the mouse-adjacent
// nearest enemy). Sticks to walls/trees/buildings and YANKS you toward it —
// great for chasing runners or crossing the map fast.
// character voice lines: floating text above the player
const TAUNT_LINES = { hook: ['Get over here!', "You're not going anywhere!", 'Come here, coward!', "Rope's got you now."],
  friendly: ['Come over here!', 'Just a second, friend.', "Don't struggle — it's easier.", 'Talk to me up close.'] };
function hookTaunt(lines) {
  addFloat(player.x, player.y - 66, lines[Math.floor(Math.random() * lines.length)], '#bfe8ff');
}

function releaseHook() {
  if (!hook) return;
  hook = null; hookCd = .3;
  fxBurst(player.x, player.y - 24, { color: '#9ad0e8', n: 8, speed: 90, glow: 2 });
  SFX.door(); // reuse soft click
}

function fireHook() {
  if (hook || hookCd > 0) return;
  // pure keyboard aiming: fire in the direction the character is moving/pointing
  // right now — 8-way (diagonals included), falling back to last facing
  let ax = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  let ay = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
  if (!ax && !ay) { const f = facingVec(); ax = f.x; ay = f.y; }
  // still nothing? fire forward (toward the camera) so a standing shot never
  // dives into the ground at your feet when facing is stale/'down'
  if (!ax && !ay) { ax = 0; ay = 1; }
  const d = Math.hypot(ax, ay);
  if (!d) return;
  hook = { x: player.x, y: player.y - 24, vx: ax / d * 640, vy: ay / d * 640, state: 'fly', stuckT: 0, overWater: false };
  SFX.bolt();
  trauma = Math.min(1, trauma + .08);
  // aim reticle feedback
  fxFlash(player.x + ax / d * 40, player.y - 24 + ay / d * 40, { r: 8, color: '#bfe8ff', maxT: .2 });
}
// tile lookup for the hook's special water behavior (water tile = 6)
function hookTileAt(x, y) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return -1;
  return map[ty * MAP_W + tx];
}
function hookTick(dt) {
  hookCd = Math.max(0, hookCd - dt);
  if (!hook) return;
  if (hook.state === 'fly') {
    hook.x += hook.vx * dt; hook.y += hook.vy * dt;
    // trail sparks
    if (Math.random() < .5) fxBurst(hook.x, hook.y, { n: 1, color: '#9ad0e8', speed: 20, size: 2, glow: 2, life: .25, grav: 0 });
    // WATER CROSSING: the claw skips over water (tile 6) — it only latches on
    // the far shore, so you can fire across the river and zip over the water
    if (hookTileAt(hook.x, hook.y) === 6) {
      if (!hook.overWater) {
        hook.overWater = true;
        fxRing(hook.x, hook.y, { r0: 4, vr: 200, maxR: 30, width: 3, color: '#bfe8ff', squash: .5 });
        fxBurst(hook.x, hook.y, { color: '#9ad0e8', n: 6, speed: 60, glow: 2, life: .3, grav: 0 });
      }
    } else hook.overWater = false;
    // while over water the hook doesn't latch anything and can't max range out
    // latch: the claw bites any hostile it touches — chase tool. Friendly NPCs
    // and civilians can be hooked too, but the rope PULLS THEM to you gently
    // (no damage, no slam) instead of dragging you to them.
    const grabE = [...hostiles, ...cultists].find(e => e.hp > 0 && Math.hypot(e.x - hook.x, (e.y - 16) - hook.y) < 20);
    const grabN = grabE ? null : [...npcs, ...folk].find(e => (!e.hp || e.hp > 0) && Math.hypot(e.fx !== undefined ? e.fx - hook.x : e.x - hook.x, (e.fy !== undefined ? e.fy - 16 : e.y - 16) - hook.y) < 20);
    const hit = solidAt(hook.x, hook.y) && !hook.overWater; // skips water: latches only the far shore
    const tooFar = !hook.overWater && Math.hypot(hook.x - player.x, hook.y - player.y) > 520;
    if (grabE) {
      hook.state = 'stuck'; hook.stuckT = .1; hook.target = grabE; hook.friendly = false;
      SFX.hitHard();
      fxFlash(grabE.x, grabE.y - 16, { r: 16, color: '#bfe8ff', maxT: .2 });
      fxBurst(grabE.x, grabE.y - 16, { color: '#bfe8ff', n: 8, speed: 100, glow: 2 });
      hookTaunt(['Get over here!', "You're not going anywhere!", 'Come here, coward!', 'Rope\'s got you now.']);
    } else if (grabN) {
      hook.state = 'stuck'; hook.stuckT = .1; hook.target = grabN; hook.friendly = true;
      SFX.talk();
      hookTaunt(['Come over here!', 'Just a second, friend.', "Don't struggle — it's easier.", 'Talk to me up close.']);
      const nx = grabN.fx !== undefined ? grabN.fx : grabN.x, ny = grabN.fy !== undefined ? grabN.fy : grabN.y;
      fxFlash(nx, ny - 16, { r: 14, color: '#bfe8ff', maxT: .2 });
      fxBurst(nx, ny - 16, { color: '#bfe8ff', n: 6, speed: 70, glow: 1.6 });
    } else if (hit) {
      hook.state = 'stuck'; hook.stuckT = .12;   // brief bite before the pull
      SFX.hitHard();
      fxFlash(hook.x, hook.y, { r: 14, color: '#bfe8ff', maxT: .2 });
      fxRing(hook.x, hook.y, { r0: 3, vr: 260, maxR: 26, width: 2, color: '#bfe8ff', squash: .6 });
    } else if (tooFar) {
      hook.state = 'retract';
    }
  } else if (hook.state === 'stuck') {
    hook.stuckT -= dt;
    // a latched target stays hooked — the anchor follows it
    if (hook.target && (!hook.target.hp || hook.target.hp > 0)) {
      hook.x = hook.target.fx !== undefined ? hook.target.fx : hook.target.x;
      hook.y = (hook.target.fy !== undefined ? hook.target.fy : hook.target.y) - 16;
    }
    if (hook.stuckT <= 0) hook.state = 'pull';
  } else if (hook.state === 'pull') {
    // a live target keeps trying to flee — the rope follows it
    if (hook.target && (!hook.target.hp || hook.target.hp > 0)) {
      hook.x = hook.target.fx !== undefined ? hook.target.fx : hook.target.x;
      hook.y = (hook.target.fy !== undefined ? hook.target.fy : hook.target.y) - 16;
    }
    // reel the player in fast
    const dx = hook.x - player.x, dy = (hook.y + 16) - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 40 && hook.target) {
      // slam into the target: small impact + stagger
      hook.target.hp -= 8; hook.target.hitFlash = .3;
      hook.target.stunned = (hook.target.stunned || 0) + .8;
      addFloat(hook.target.x, hook.target.y - 46, '-8', '#bfe8ff');
      SFX.hitHard();
      fxBurst(hook.target.x, hook.target.y - 20, { color: '#bfe8ff', n: 12, speed: 150, glow: 2.2 });
      fxRing(hook.target.x, hook.target.y - 14, { r0: 4, vr: 380, maxR: 44, width: 4, color: '#bfe8ff', squash: .55 });
      trauma = Math.min(1, trauma + .2);
      hook = null; hookCd = .8;
      return;
    }
    if (!hook) return;
    // FRIENDLY target: the rope hauls THEM to you, not you to them
    if (hook.friendly) {
      const t = hook.target;
      const tx = t.fx !== undefined ? t.fx : t.x, ty = t.fy !== undefined ? t.fy : t.y;
      const ddx = player.x - tx, ddy = player.y - ty;
      const dd = Math.hypot(ddx, ddy) || 1;
      if (dd < 40) {
        // they arrive: stumble, mildly annoyed; talking NPCs remember it
        hook = null; hookCd = .6;
        if (t.hp !== undefined) { t.panic = 4; } // civilians panic a bit
        fxBurst(tx, ty - 14, { color: '#bfe8ff', n: 8, speed: 90, glow: 1.8 });
        addFloat(tx, ty - 40, 'Hey!!', '#bfe8ff');
        if (t.hp !== undefined && t.dm !== undefined) {
          // yanking a civilian around costs a little goodwill
          player.karma = Math.min(player.karma, player.karma - 0) ; // visual fun, no penalty
        }
        return;
      }
      const sp = 260;
      // civilians/NPCs are light: drag them with simple movement (no solid check so they can cross roads)
      t.x = (t.x ?? tx) + ddx / dd * sp * dt;
      if (t.fy !== undefined) t.fy += ddy / dd * sp * dt; else t.y += ddy / dd * sp * dt;
      if (Math.random() < .3) fxBurst(tx, ty - 16, { n: 1, color: '#9ad0e8', speed: 25, size: 2, glow: 2, life: .25, grav: 0 });
      return;
    }
    if (d < 26) {
      // arrived at a wall anchor: hop off next to it
      hook = null; hookCd = .8;
      fxBurst(player.x, player.y - 16, { color: '#bfe8ff', n: 10, speed: 120, glow: 2 });
      fxRing(player.x, player.y - 12, { r0: 6, vr: 320, maxR: 40, width: 3, color: '#bfe8ff', squash: .5 });
      trauma = Math.min(1, trauma + .12);
      return;
    }
    const pullSpeed = 560;
    // move along the rope; use moveEntity so you slide around corners rather
    // than jamming into the wall the claw bit into
    const before = { x: player.x, y: player.y };
    moveEntity(player, dx / d * pullSpeed * dt, dy / d * pullSpeed * dt);
    if (Math.hypot(player.x - before.x, player.y - before.y) < pullSpeed * dt * 0.2) {
      // player blocked mid-pull — but if the block is just WATER (you're crossing
      // on the rope), push straight through: the rope carries you over the river
      const midX = player.x + dx / d * 12, midY = player.y + dy / d * 12;
      if (hookTileAt(midX, midY) === 6 || hookTileAt(player.x, player.y) === 6) {
        player.x += dx / d * pullSpeed * dt;
        player.y += dy / d * pullSpeed * dt;
        if (Math.random() < .5) fxBurst(player.x, player.y - 10, { n: 1, color: '#bfe8ff', speed: 40, size: 2.5, glow: 2.2, life: .35, grav: -20 });
      } else {
        // genuinely walled off: release the hook
        hook = null; hookCd = .5;
        return;
      }
    }
    // water crossing splash trail
    if (hook.overWater && Math.random() < .6) {
      fxBurst(player.x, player.y - 8, { n: 1, color: '#9ad0e8', speed: 50, size: 2.5, glow: 2, life: .3, grav: 40 });
    }
    if (Math.random() < .4) fxBurst(player.x, player.y - 20, { n: 1, color: '#9ad0e8', speed: 30, size: 2, glow: 2, life: .3, grav: 0 });
  } else if (hook.state === 'retract') {
    hook.x += (player.x - hook.x) * 10 * dt;
    hook.y += (player.y - 24 - hook.y) * 10 * dt;
    if (Math.hypot(hook.x - player.x, hook.y - (player.y - 24)) < 24) { hook = null; hookCd = .4; }
  }
}
function drawHook() {
  if (!hook) return;
  // rope: slight sag via quadratic curve
  const mx = (player.x + hook.x) / 2, my = (player.y - 24 + hook.y) / 2 + 6;
  ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(player.x, player.y - 24); ctx.quadraticCurveTo(mx, my, hook.x, hook.y); ctx.stroke();
  // claw head
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath(); ctx.arc(hook.x, hook.y, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a828c';
  ctx.beginPath(); ctx.arc(hook.x, hook.y, 2.5, 0, 7); ctx.fill();
  if (hook.state === 'stuck' || hook.state === 'pull') {
    fxLight(hook.x, hook.y, 26, '#9ad0e8', .3);
  }
}

window.__modStage = 'dopunch';
function doPunch() {
  if (player.punchCd > 0) return;
  player.punchCd = .38; player.punchAnim = .22;
  // starting a fresh chain: a jab opens the combo window
  player.comboTimer = .2; player.comboCount = 0;
  strikeTargets(totalAttack(), facingVec(), 44, 34);
  strikeBRFighters(totalAttack(), facingVec(), 44, 34);
  trauma = Math.min(1, trauma + .1);
}

// ---- JOJO ATTACK (J): a rapid barrage of spirit-fists with speed lines ----
let jojo = null; // { t, hits } active barrage state
function doJojo() {
  if (jojo) return;
  const costDark = player.darkPts >= 2;
  const costLight = player.lightPts >= 2;
  if (!costDark && !costLight) { toast('Not enough energy (2 ✦ or 2 ◈).'); return; }
  if (costDark && (!costLight || player.karma < 0)) player.darkPts -= 2; else player.lightPts -= 2;
  // COMBO: jab → J within 0.2s = +25% barrage damage & longer flurry
  // (was +50% — the ORA-ORA rush deleted people, crit stays but tamer)
  const comboing = player.comboTimer > 0;
  if (comboing) {
    player.comboTimer = 0; player.comboCount = 1;
    addFloat(player.x, player.y - 64, 'COMBO RUSH!', '#e8a13a');
  }
  jojo = { t: comboing ? 1.0 : .8, hits: 0, boost: comboing ? 1.25 : 1 };
  trauma = Math.min(1, trauma + .35);
  toast(comboing ? (player.karma < 0 ? 'VOID RUSH — ORA ORA ORA!' : 'RADIANT RUSH — ORA ORA ORA!')
    : (player.karma < 0 ? 'VOID RUSH!' : 'RADIANT RUSH!'));
}
function jojoTick(dt) {
  if (!jojo) return;
  jojo.t -= dt;
  const fv = facingVec();
  if (Math.floor(jojo.t * 14) !== Math.floor((jojo.t + dt) * 14)) {
    const fx = player.x + fv.x * 46 + (Math.random() - .5) * 22;
    const fy = player.y - 20 + fv.y * 46 + (Math.random() - .5) * 22;
    const dark = player.karma < 0;
    const dmg = Math.round((dark ? 9 : 7) * (jojo.boost || 1)) + Math.min(6, gearAttack());
    let landed = false;
    for (const h of hostiles) {
      if (h.hp <= 0 || !h.hostile) continue;
      if (Math.hypot(h.x - fx, (h.y - 20) - fy) < 40 && clearLine(player.x, player.y - 20, h.x, h.y - 20)) {
        h.hp -= dmg; h.hitFlash = .2; landed = true;
        addFloat(fx, fy - 10, '!', dark ? '#b090e0' : '#ffe28a');
        if (h.hp <= 0 && h === sledge && !sledgeDefeated) {
          sledgeDefeated = true; sledge.hostile = false;
          for (const g of goons) g.hostile = false;
          qtoast('Sledge crumples under the rush! Sheriff Boone will want to talk.', 'quest');
        }
      }
    }
    for (const c of cultists) {
      if (c.hp <= 0) continue;
      if (Math.hypot(c.x - fx, (c.y - 16) - fy) < 40 && clearLine(player.x, player.y - 16, c.x, c.y - 16)) {
        c.hp -= dmg; c.hitFlash = .2; landed = true;
        addFloat(fx, fy - 10, '!', dark ? '#b090e0' : '#ffe28a');
        if (c.hp <= 0) { player.darkPts += c.dm; c.cultLoot = true; dropLoot(c.x, c.y - 10, c); player.flags['cult_kills'] = (player.flags['cult_kills'] || 0) + 1; addFloat(c.x, c.y - 52, `+${c.dm} ◈`, '#b090e0'); spawnCorpse(c.x, c.y - 10, 'cultist', '#3a3340', c.x - b.x, (c.y - 16) - b.y); }
      }
    }
    for (const f of folk) {
      if (f.hp <= 0) continue;
      if (Math.hypot(f.x - fx, (f.y - 16) - fy) < 40 && clearLine(player.x, player.y - 16, f.x, f.y - 16)) {
        f.hp -= dmg; f.hitFlash = .2; f.panic = 8; landed = true;
        if (f.hp <= 0 && f.dm > 0) { player.darkPts += f.dm; player.karma -= 2; addFloat(f.x, f.y - 52, `+${f.dm} ◈`, '#b090e0'); spawnCorpse(f.x, f.y - 10, 'folk', f.c, b.x - player.x, b.y - player.y); f.dm = 0; }
      }
    }
    if (landed) {
      jojo.hits++;
      burst(fx, fy, dark ? '#a06ad8' : '#ffe28a');
      SFX.hitHard();
      if (jojo.hits === 5) addFloat(player.x + fv.x * 30, player.y - 60, 'ORA ORA ORA!', dark ? '#b090e0' : '#ffe28a');
      if (jojo.hits === 8) addFloat(player.x + fv.x * 30, player.y - 70, 'WRYYY!', dark ? '#b090e0' : '#ffe28a');
    }
  }
  if (Math.random() < .8) {
    const a = Math.random() * Math.PI * 2;
    particles.push({ x: player.x + Math.cos(a) * 30, y: player.y - 20 + Math.sin(a) * 30, vx: -Math.cos(a) * 200, vy: -Math.sin(a) * 200, life: .2, color: player.karma < 0 ? '#a06ad8' : '#ffe28a' });
  }
  if (jojo.t <= 0) jojo = null;
}

function doKick() {
  if (player.kickCd > 0) return;
  player.kickCd = .95; player.kickAnim = .65;
  SFX.kick();
  // COMBO: jab → kick within 0.2s = combo x1.25 damage + bigger launch
  // (was 1.5x — one-shotting geared fighters made combos feel broken)
  const comboing = player.comboTimer > 0;
  if (comboing) {
    player.comboTimer = 0; player.comboCount = 1;
    addFloat(player.x, player.y - 64, 'COMBO!', '#e8a13a');
    trauma = Math.min(1, trauma + .15);
  }
  const fv = facingVec();
  // roundhouse: hits a wide arc around the player — everything within 70px, front-biased
  const dmg = Math.round((player.kickDmg + gearAttack() + (has('light', 'l1') || has('dark', 'd1') ? 8 : 0)) * (comboing ? 1.25 : 1));
  strikeBRFighters(dmg, facingVec(), 54, 40);
  let hitAny = false;
  const allTargets = [...folk.filter(f => f.hp > 0).map(f => ({ e: f, ox: 16, hostile: false, civ: true })),
    ...hostiles.filter(h => h.hp > 0 && h.hostile).map(h => ({ e: h, ox: 20, hostile: true })),
    ...cultists.filter(c => c.hp > 0).map(c => ({ e: c, ox: 16, hostile: true })),
    ...(!ashDefeated ? [{ e: ash, ox: 20, hostile: true }] : [])];
  for (const t of allTargets) {
    const dx = t.e.x - player.x, dy = (t.e.y - t.ox) - (player.y - 20);
    const dist = Math.hypot(dx, dy);
    if (dist > 78) continue;
    // roundhouse: TRUE 360° sweep — everything in reach gets kicked. The old
    // 270° arc quietly missed people behind you, which felt broken.
    // line of sight: no kicking through walls
    if (!clearLine(player.x, player.y - 20, t.e.x, t.e.y - t.ox)) continue;
    hitAny = true;
    t.e.hp -= dmg; t.e.hitFlash = .3;
    // combo kick launches harder
    const kb2 = (t.hostile ? 60 : 130) * (comboing ? 1.8 : 1);
    t.e.x += dx / (dist || 1) * kb2 * .3;
    t.e.y += dy / (dist || 1) * kb2 * .3;
    if (t.civ) t.e.panic = 8;
    addFloat(t.e.x, t.e.y - 46, `-${dmg}`, t.civ ? '#ff6a6a' : '#e0a030');
    burst(t.e.x, t.e.y - 28, '#e0a030');
    if (t.civ && t.e.hp <= 0) {
      player.darkPts += t.e.dm; player.karma -= 2;
      SFX.down(); setTimeout(() => SFX.dmPickup(), 220);
      addFloat(t.e.x, t.e.y - 52, `+${t.e.dm} ◈`, '#b090e0');
      toast(`The kick lays them flat. +${t.e.dm} dark matter (-2 Good).`);
      spawnCorpse(t.e.x, t.e.y - 10, 'folk', t.e.c, dx, dy);
    }
    if (t.e.hp <= 0 && !t.civ && (cultists.includes(t.e) || hostiles.includes(t.e))) {
      if (cultists.includes(t.e)) { t.e.cultLoot = true; player.flags['cult_kills'] = (player.flags['cult_kills'] || 0) + 1; }
      dropLoot(t.e.x, t.e.y - 10, t.e);
    }
    if (t.e === sledge && t.e.hp <= 0 && !sledgeDefeated) {
      sledgeDefeated = true; sledge.hostile = false;
      for (const g of goons) g.hostile = false;
      spawnCorpse(sledge.x, sledge.y - 16, 'folk', '#5a2a2a', dx, dy);
      qtoast('Sledge goes down to a roundhouse! Sheriff Boone will want to talk.', 'quest');
    }
    if (t.e === ash && t.e.hp <= 0) defeatAsh();
  }
  // shockwave ring visual for the kick arc (bigger when comboed)
  shockwaves.push({ x: player.x, y: player.y - 16, r: 14, max: comboing ? 110 : 80, color: comboing ? '#ffb84a' : '#e0a030' });
  trauma = Math.min(1, trauma + .22);
}

// chase with wall-sliding: try direct, then slide along whichever axis is free
// (fixes enemies grinding into walls when the player is on the far side)
function chaseMove(e, tx, ty, speed, dt, h2) {
  const dx = tx - e.x, dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const mx = dx / d * speed * dt, my = dy / d * speed * dt;
  const bx = e.x, by = e.y;
  const step = speed * dt * 0.25;
  moveEntity(e, mx, my, h2);
  if (Math.hypot(e.x - bx, e.y - by) > step) return true; // moved fine
  // blocked: try sliding along each axis separately
  e.x = bx; e.y = by;
  moveEntity(e, mx, 0, h2);
  const slidX = Math.hypot(e.x - bx, e.y - by) > step;
  if (slidX) { e.y = by + my * 0; return true; }
  e.x = bx; e.y = by;
  moveEntity(e, 0, my, h2);
  const slidY = Math.hypot(e.x - bx, e.y - by) > step;
  if (slidY) { e.x = bx + mx * 0; return true; }
  // fully stuck: nudge perpendicular to break the deadlock
  e.x = bx; e.y = by;
  const perp = Math.random() < .5 ? 1 : -1;
  moveEntity(e, -my * perp, mx * perp, h2);
  return false;
}

// line of sight: sample along the line from (x1,y1) to (x2,y2) — blocked by walls
function clearLine(x1, y1, x2, y2) {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(2, Math.ceil(d / 10));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (solidAt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
  }
  return true;
}

// shared damage application for punches
// battle-royale fighters get hit by player strikes too
function strikeBRFighters(dmg, fv, range, radius) {
  if (!BR.active || BR.phase !== 'fight') return 0;
  const fx = player.x + fv.x * range, fy = player.y - 20 + fv.y * range;
  let hitAny = false;
  for (const f of brFighters()) {
    if (!f.alive) continue;
    if (Math.hypot(f.x - fx, (f.y - 16) - fy) < radius) {
      f.hp -= dmg; f.hitFlash = .25;
      addFloat(f.x, f.y - 46, '-' + dmg, '#e8a13a');
      burst(f.x, f.y - 20, '#e8a13a');
      SFX.hitHard();
      hitAny = true;
      if (f.hp <= 0) brCheckPlayerKillAI(f);
    }
  }
  return hitAny;
}
window.__modStage = 'strike';
function strikeTargets(dmg, fv, range, radius) {
  const fx = player.x + fv.x * range;
  const fy = player.y - 20 + fv.y * range;
  let hitAny = false;
  SFX.punch();
  // ambushers (interior fight)
  for (const a of roomAmbush) {
    if (a.hp <= 0) continue;
    if (Math.hypot(a.ix - fx, (a.iy - 16) - fy) < 36) {
      hitAny = true;
      SFX.hitHard();
      a.hp -= player.punchDmg; a.hitFlash = .25;
      addFloat(a.ix, a.iy - 46, `-${player.punchDmg}`, '#e0a030');
      fxBurst(a.ix, a.iy - 22, { color: '#ffb84a', n: 10, speed: 120 });
      fxFlash(a.ix, a.iy - 20, { r: 14, color: '#ffdf9a', maxT: .16 });
      if (a.hp <= 0) {
        spawnCorpse(a.ix, a.iy - 10, 'folk', '#4a4448', fv.x, fv.y);
        dropLoot(a.ix, a.iy - 10, a);
        player.darkPts += a.dm; player.karma -= 1;
        SFX.dmPickup();
      }
    }
  }
  // room invader (interior fight) — nearest-thing rules apply
  if (roomInvader && roomInvader.hp > 0) {
    if (Math.hypot(roomInvader.ix - fx, (roomInvader.iy - 16) - fy) < 36) {
      hitAny = true;
      SFX.hitHard();
      roomInvader.hp -= player.punchDmg; roomInvader.hitFlash = .25;
      addFloat(roomInvader.ix, roomInvader.iy - 46, `-${player.punchDmg}`, '#e0a030');
      fxBurst(roomInvader.ix, roomInvader.iy - 22, { color: '#ffb84a', n: 10, speed: 120 });
      fxFlash(roomInvader.ix, roomInvader.iy - 20, { r: 14, color: '#ffdf9a', maxT: .16 });
      if (roomInvader.hp <= 0) {
        spawnCorpse(roomInvader.ix, roomInvader.iy - 10, 'folk', '#4a4448', fv.x, fv.y);
        addFloat(roomInvader.ix, roomInvader.iy - 52, `+${roomInvader.coins || 8} coins`, '#e8c04a');
        player.coins += roomInvader.coins || 8;
        SFX.dmPickup();
        roomInvader = null;
      }
    }
  }
  for (const f of folk) {
    if (f.hp <= 0) continue;
    if (Math.hypot(f.x - fx, (f.y - 16) - fy) < 34 && clearLine(player.x, player.y - 16, f.x, f.y - 16)) {
      hitAny = true;
      SFX.hitHard();
      f.hp -= player.punchDmg; f.hitFlash = .25; f.panic = 6;
      addFloat(f.x, f.y - 40, `-${player.punchDmg}`, '#ff6a6a');
      // modern impact: flash + spark streak + small ring
      fxFlash(f.x, f.y - 20, { r: 16, color: '#ffe9c0', maxT: .16 });
      fxStreak(player.x, player.y - 20, f.x, f.y - 20, { color: '#ffd980', width: 3 });
      fxBurst(f.x, f.y - 20, { color: '#a06ad8', n: 10, speed: 110, size: 2.5, glow: 2 });
      fxRing(f.x, f.y - 12, { r0: 4, vr: 260, maxR: 34, width: 3, color: '#c8a0f0', squash: .55 });
      if (f.hp <= 0) {
        player.darkPts += f.dm;
        player.karma -= 2;
        SFX.down(); setTimeout(() => SFX.dmPickup(), 220);
        addFloat(f.x, f.y - 52, `+${f.dm} ◈`, '#b090e0');
        toast(`They go down. +${f.dm} dark matter — but the town saw it. (-2 Good)`);
        spawnCorpse(f.x, f.y - 10, 'folk', f.c, fx - player.x, (f.y - 16) - fy);
        burst(f.x, f.y - 30, '#7a4a9c');
      }
    }
  }
  for (const h of hostiles) {
    if (h.hp <= 0) continue;
    // hit them even when calm — and hitting a calm bandit WAKES it (retaliate)
    if (Math.hypot(h.x - fx, (h.y - 20) - fy) < 40 && clearLine(player.x, player.y - 20, h.x, h.y - 20)) {
      if (!h.hostile && h !== sledge) { h.hostile = true; h.shout = 'You wanna dance?!'; h.shoutT = 3; }
      hitAny = true;
      SFX.hitHard();
      h.hp -= player.punchDmg; h.hitFlash = .25;
      addFloat(h.x, h.y - 46, `-${player.punchDmg}`, '#e0a030');
      fxFlash(h.x, h.y - 24, { r: 18, color: '#ffdf9a', maxT: .16 });
      fxStreak(player.x, player.y - 20, h.x, h.y - 24, { color: '#ffcf6a', width: 3 });
      fxBurst(h.x, h.y - 26, { color: '#ffb84a', n: 12, speed: 130, size: 2.5, glow: 2.2 });
      fxRing(h.x, h.y - 14, { r0: 4, vr: 280, maxR: 38, width: 3, color: '#ffd980', squash: .55 });
      if (h.hp <= 0 && h === sledge) {
        sledgeDefeated = true; sledge.hostile = false;
        spawnCorpse(sledge.x, sledge.y - 16, 'folk', '#5a2a2a', fx - player.x, (sledge.y - 20) - fy);
        burst(sledge.x, sledge.y - 30, '#d05050');
        gainKillXP('boss');
        qtoast('Sledge goes down! The square is free. Sheriff Boone will want to talk.', 'quest');
      } else if (h.hp <= 0 && !sledgeDefeated && h !== sledge) {
        // goon or bandit death: loot + corpse
        if (!h.looted) {
          h.looted = true;
          dropLoot(h.x, h.y - 10, h);
          if (h.dm) player.darkPts += h.dm;
          SFX.dmPickup();
          spawnCorpse(h.x, h.y - 10, 'folk', '#4a4448', fx - player.x, (h.y - 20) - fy);
          gainKillXP('armed');
        }
      }
    }
  }
  // Ash takes punches too
  if (!ashDefeated && Math.hypot(ash.x - fx, (ash.y - 20) - fy) < 44 && clearLine(player.x, player.y - 20, ash.x, ash.y - 20)) {
    hitAny = true;
    SFX.hitHard();
    ash.hp -= player.punchDmg; ash.hitFlash = .25;
    addFloat(ash.x, ash.y - 60, `-${player.punchDmg}`, '#c05a8a');
    burst(ash.x, ash.y - 40, '#c05a8a');
    if (ash.hp <= 0) defeatAsh();
  }
  // cultists (they always fight back once you enter the compound)
  for (const c of cultists) {
    if (c.hp <= 0) continue;
    if (Math.hypot(c.x - fx, (c.y - 16) - fy) < 40 && clearLine(player.x, player.y - 16, c.x, c.y - 16)) {
      hitAny = true;
      SFX.hitHard();
      c.hp -= player.punchDmg; c.hitFlash = .25;
      addFloat(c.x, c.y - 46, `-${player.punchDmg}`, '#c05a8a');
      burst(c.x, c.y - 30, '#c05a8a');
      if (c.hp <= 0) {
        player.darkPts += c.dm;
        SFX.down();
        addFloat(c.x, c.y - 52, `+${c.dm} ◈`, '#b090e0');
        c.cultLoot = true;
        dropLoot(c.x, c.y - 10, c);
        player.flags['cult_kills'] = (player.flags['cult_kills'] || 0) + 1;
        spawnCorpse(c.x, c.y - 10, 'cultist', '#3a3340', fx - player.x, (c.y - 16) - fy);
        burst(c.x, c.y - 30, '#6a4a7c');
      }
    }
  }
  trauma = Math.min(1, trauma + (hitAny ? .18 : .06));
}

function defeatAsh() {
  if (ashDefeated) return;
  ashDefeated = true; ash.hostile = false;
  gainKillXP('boss');
  for (const c of cultists) { c.hostile = false; c.stunned = 3; }
  burst(ash.x, ash.y - 40, '#c05a8a');
  burst(ash.x, ash.y - 40, '#ffe28a');
  trauma = 1;
  qtoast('Father Ash crumbles. "We only ever... gave..." The compound falls silent. Top T is at the altar.', 'nova');
}

// ================= FIGHTER ABILITIES (chosen on the start screen) =================
// echo: rewind 1s of movement · magnet: pull ground loot to you · dash: 1s sprint
// each on its own cooldown; [H] triggers the chosen one in-game
window.__selectedChar = localStorage.getItem('rusthaven_char') || 'echo';
// character select wiring: click on the cards, or 1/2/3 / ←→ on the start screen
let charSel = window.__selectedChar;
// a skill clicked before this async module loaded was stored inline — honor it
if (window.__pendingChar && ['echo','magnet','dash'].includes(window.__pendingChar)) charSel = window.__pendingChar;
function applyCharSel() {
  document.querySelectorAll('.charcard').forEach(c => c.classList.toggle('sel', c.dataset.char === charSel));
  window.__selectedChar = charSel;
  localStorage.setItem('rusthaven_char', charSel);
}
function charSelectKey(key) {
  // visual tree order: 1=HOOK(magnet) 2=TELEPORT(echo) 3=SPEED(dash)
  const order = ['magnet', 'echo', 'dash'];
  const i = order.indexOf(charSel);
  if (key === '1') charSel = 'magnet';
  else if (key === '2') charSel = 'echo';
  else if (key === '3') charSel = 'dash';
  else if (key === 'arrowleft') charSel = order[(i + 2) % 3];
  else if (key === 'arrowright') charSel = order[(i + 1) % 3];
  else return false;
  applyCharSel();
  return true;
}
// card wiring: the module is injected ASYNC by the cache-buster, so
// DOMContentLoaded has usually ALREADY fired by now — wiring must run
// immediately (that stale listener was the "clicking a skill does nothing,
// in-game is always speed" bug)
function wireCharCards() {
  document.querySelectorAll('.charcard').forEach(c => c.onclick = () => { charSel = c.dataset.char; applyCharSel(); });
  applyCharSel();
}
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', wireCharCards);
else wireCharCards();
window.__charSelectKey = charSelectKey;   // used by the start-screen keydown branch
let echoTrail = [];       // ring buffer of {x,y,t} for the rewind
let charCd = 0;           // ability cooldown
let dashT = 0;            // remaining dash time

export function charAbilityUpdate(dt) {
  charCd = Math.max(0, charCd - dt);
  dashT = Math.max(0, dashT - dt);
  echoTrail.push({ x: player.x, y: player.y, t: performance.now() });
  while (echoTrail.length && performance.now() - echoTrail[0].t > 2100) echoTrail.shift();
}

function doCharAbility() {
  // the ONE ability of the chosen fighter — nothing else. read BOTH sources
  // (charSel is the module truth; __selectedChar is the persisted pick) —
  // they can drift in edge cases, prefer whichever is a real fighter
  const valid = ['echo', 'magnet', 'dash'];
  const ch = valid.includes(charSel) ? charSel : (valid.includes(window.__selectedChar) ? window.__selectedChar : 'echo');
  if (ch === 'echo') {
    if (charCd > 0) { addFloat(player.x, player.y - 60, `not ready (${Math.ceil(charCd)}s)`, '#d05050'); return; }
    // rewind: find the trail point ~2s ago
    const target = echoTrail.find(p => performance.now() - p.t >= 1950);
    if (target) {
      fxBurst(player.x, player.y - 20, { n: 14, color: '#8be2e0', speed: 140, glow: 2.5, life: .4 });
      player.x = target.x; player.y = target.y;
      fxBurst(player.x, player.y - 20, { n: 14, color: '#8be2e0', speed: 140, glow: 2.5, life: .4 });
      addFloat(player.x, player.y - 60, '⏪ REWIND', '#8be2e0');
      SFX.bolt();
      charCd = 2.3;                                 // 2.3s cooldown (was 2)
    } else addFloat(player.x, player.y - 60, 'no trail yet', '#bfb4a0');
  } else if (ch === 'magnet') {
    // MAGNET = the GRAPPLE HOOK. G fires/releases the hook exactly like the
    // original mechanic — pull yourself to ledges/props, grab loot with it.
    // No cooldown: the hook IS his specialty. (Other fighters get it on V.)
    hook ? releaseHook() : fireHook();
  } else if (ch === 'dash') {
    if (charCd > 0) { addFloat(player.x, player.y - 60, `not ready (${Math.ceil(charCd)}s)`, '#d05050'); return; }
    // sprint burst: 0.6s at 3x speed + dust trail — short, punchy, 2s cd
    dashT = 0.6;
    fxBurst(player.x, player.y - 20, { n: 12, color: '#ffe28a', speed: 100, life: .3 });
    addFloat(player.x, player.y - 60, '💨 SPRINT!', '#ffe28a');
    SFX.bolt();
    charCd = 3.5;                                    // 3.5s cooldown (was 3, user: +0.5)
  }
}
window.__dashT = () => dashT;
window.__doCharAbility = doCharAbility;

function doSpecial() {
  if (player.specialCd > 0) { toast('Special not ready yet.'); return; }
  const darkOK = has('dark', 'd3') && player.darkPts >= 3;
  const lightOK = has('light', 'l3');
  if (darkOK) {
    player.darkPts -= 3; player.specialCd = 2.5;
    const fv = facingVec();
    const v = fv.x || fv.y ? fv : { x: 0, y: 1 };
    bolts.push({ x: player.x, y: player.y - 20, vx: v.x * 420, vy: v.y * 420, life: .9 });
    trauma = Math.min(1, trauma + .3);
    // modern cast FX: charge flash + cast ring + recoil sparks
    fxFlash(player.x + v.x * 20, player.y - 20 + v.y * 20, { r: 24, color: '#c8a0f0', maxT: .25 });
    fxRing(player.x, player.y - 20, { r0: 4, vr: 420, maxR: 60, width: 5, color: '#a06ad8', squash: .6 });
    fxBurst(player.x + v.x * 26, player.y - 20 + v.y * 26, { color: '#c8a0f0', n: 14, speed: 170, glow: 2.4 });
    toast('Dark Matter Bolt!'); SFX.bolt();
    return;
  }
  if (lightOK) {
    player.specialCd = 2.5;
    shockwaves.push({ x: player.x, y: player.y - 16, r: 10, max: 190, color: '#ffe28a' });
    for (const h of hostiles) {
      if (h.hp <= 0 || !h.hostile) continue;
      if (Math.hypot(h.x - player.x, (h.y - 20) - (player.y - 16)) < 190) {
        h.hp -= 25; h.hitFlash = .3; h.stunned = 2;
        addFloat(h.x, h.y - 46, '-25', '#ffe28a');
      }
    }
    // nova hits cultists and Ash
    for (const c of cultists) {
      if (c.hp <= 0) continue;
      if (Math.hypot(c.x - player.x, (c.y - 16) - (player.y - 16)) < 190) {
        c.hp -= 25; c.hitFlash = .3; c.stunned = 2;
        addFloat(c.x, c.y - 46, '-25', '#ffe28a');
      }
    }
    if (!ashDefeated && Math.hypot(ash.x - player.x, (ash.y - 20) - (player.y - 16)) < 190) {
      ash.hp -= 25; ash.hitFlash = .3; ash.stunned = 1.5;
      addFloat(ash.x, ash.y - 60, '-25', '#ffe28a');
      if (ash.hp <= 0) defeatAsh();
    }
    trauma = Math.min(1, trauma + .25);
    toast('Dawn Nova!'); SFX.nova();
    return;
  }
  toast(has('light', 'l3') || has('dark', 'd3')
    ? 'Need 3◈ of dark matter for the bolt.'
    : 'Learn Dawn Nova (light) or Dark Matter Bolt (dark) first — press K near an NPC.');
}

// ================= collision =================
function solidAt(px, py) {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
  return SOLID.has(map[ty * MAP_W + tx]);
}
function moveEntity(e, dx, dy, h2) {
  const h = h2 ?? e.h2 ?? e.h;
  const top = e.y - h + 4, foot = e.y - 4;
  // ANTI-STUCK: if somehow inside a solid tile (spawn overlap, zone push,
  // teleported into a prop), slide out toward the nearest free tile first —
  // otherwise every axis test fails and the entity is stuck forever
  if (solidAt(e.x - e.w / 2, foot) || solidAt(e.x + e.w / 2, foot) ||
      solidAt(e.x - e.w / 2, top) || solidAt(e.x + e.w / 2, top)) {
    // spiral search for the nearest walkable spot
    let freed = false;
    outer:
    for (let r = 6; r <= 48; r += 6) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
        const nx = e.x + Math.cos(a) * r, ny = e.y + Math.sin(a) * r;
        if (!solidAt(nx - e.w / 2, ny - 4) && !solidAt(nx + e.w / 2, ny - 4) &&
            !solidAt(nx - e.w / 2, ny - h + 4) && !solidAt(nx + e.w / 2, ny - h + 4)) {
          e.x = nx; e.y = ny; freed = true; break outer;
        }
      }
    }
    if (freed) return; // pushed out this frame, skip normal movement
  }
  const startX = e.x, startY = e.y;
  const testX = e.x + dx;
  if (!solidAt(testX - e.w / 2, foot) && !solidAt(testX + e.w / 2, foot) &&
      !solidAt(testX - e.w / 2, top) && !solidAt(testX + e.w / 2, top)) e.x = testX;
  const testY = e.y + dy;
  if (!solidAt(e.x - e.w / 2, testY - 4) && !solidAt(e.x + e.w / 2, testY - 4) &&
      !solidAt(e.x - e.w / 2, testY - h + 4) && !solidAt(e.x + e.w / 2, testY - h + 4)) e.y = testY;
  // WALL SLIDE: if the entity wanted to move diagonally but got blocked on
  // BOTH axes (dead center against a wall/corner), slide it along the wall
  // instead of letting it grind. Try both directions, take the free one.
  const xBlocked = Math.abs(e.x - startX) < Math.abs(dx) * 0.5;
  const yBlocked = Math.abs(e.y - startY) < Math.abs(dy) * 0.5;
  if (xBlocked && yBlocked) {
    const slide = Math.max(Math.abs(dx), Math.abs(dy)) * 0.6;
    for (const dir of [1, -1]) {
      const px = e.x + dir * slide;
      if (!solidAt(px - e.w / 2, e.y - 4) && !solidAt(px + e.w / 2, e.y - 4) &&
          !solidAt(px - e.w / 2, e.y - h + 4) && !solidAt(px + e.w / 2, e.y - h + 4)) {
        e.x = px; break;
      }
    }
  }
}

// ================= update =================
let last = performance.now();
function update(dt) {
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) toastEl.style.display = 'none'; }
  if (pendingLoad) {
    loadTimer -= dt;
    if (loadTimer <= 0) {
      if (pendingLoad === '__exit__') {
        pendingLoad = null;
      } else {
        inside = INTERIORS[pendingLoad];
        pendingLoad = null;
        // place player just inside the room's entrance, well clear of the exit mat
        player.x = Math.floor(inside.w / 2) * TILE + 16;
        player.y = (inside.h - 2.6) * TILE;
        player.exitLock = 0.8; // seconds before the exit can trigger
        // room invader: if a hostile was chasing you right at the door, it FOLLOWS
        // you inside — placed opposite the entrance, coming for you
        const pursuer = [...hostiles, ...cultists].find(e => e.hp > 0 && e.hostile && Math.hypot(e.x - returnPos.x, e.y - returnPos.y) < 90);
        if (pursuer) {
          roomInvader = pursuer;
          pursuer.ix = Math.floor(inside.w / 2) * TILE + 16 + (Math.random() < .5 ? -60 : 60);
          pursuer.iy = TILE * 2.2;
          qtoast('It followed you in!', 'sectChant');
        } else roomInvader = null;
        // pre-planned ambush: bandits waiting INSIDE (story only)
        roomAmbush = [];
        roomClue = null;
        const amb = BR.active ? null : AMBUSH_ROOMS[pendingLoad];
        if (amb && !player.flags['ambush_' + pendingLoad]) {
          for (let i = 0; i < amb.n; i++) {
            roomAmbush.push({
              hp: 40, maxHp: 40, hitFlash: 0,
              ix: (2 + i * 2.2) * TILE + 16,
              iy: (2 + (i % 2) * 1.2) * TILE,
              w: 20, h2: 30, coins: 10 + i * 5, dm: 2,
            });
          }
          roomClue = { text: amb.clue, taken: false, x: Math.floor(inside.w / 2) * TILE, y: TILE * 2.6 };
          qtoast('Ambush! "Wrong room, wanderer."', 'ambush');
        }
        if (inside.label) toast(inside.label);
      }
    }
    return;
  }
  if (inside) {
    // interior movement, clamped to the room
    let idx = 0, idy = 0;
    if (keys['w'] || keys['arrowup']) idy = -1;
    if (keys['s'] || keys['arrowdown']) idy = 1;
    if (keys['a'] || keys['arrowleft']) idx = -1;
    if (keys['d'] || keys['arrowright']) idx = 1;
    if (idx && idy) { idx *= .707; idy *= .707; }
    if (idx > 0) player.facing = 'right'; else if (idx < 0) player.facing = 'left';
    else if (idy > 0) player.facing = 'down'; else if (idy < 0) player.facing = 'up';
    player.moving = !!(idx || idy);
    if (player.moving) player.walkT = (player.walkT || 0) + dt; else player.walkT = 0;
    player.x += idx * player.speed * dt;
    player.y += idy * player.speed * dt;
    const minX = 24, maxX = inside.w * TILE - 24, minY = inside.h * 0.62 * TILE, maxY = inside.h * TILE - 20;
    player.x = Math.max(minX, Math.min(maxX, player.x));
    player.y = Math.max(minY, Math.min(maxY, player.y));
    player.punchCd = Math.max(0, player.punchCd - dt);
    player.punchAnim = Math.max(0, player.punchAnim - dt);
    player.kickCd = Math.max(0, player.kickCd - dt);
    player.kickAnim = Math.max(0, player.kickAnim - dt);
    player.specialCd = Math.max(0, player.specialCd - dt);
    player.comboTimer = Math.max(0, player.comboTimer - dt);
    // room invader fight: it chases and swings, you can punch it back
    if (roomInvader && roomInvader.hp > 0) {
      const d = Math.hypot(player.x - roomInvader.ix, player.y - roomInvader.iy);
      if (d > 30) {
        const s = 95 * dt;
        roomInvader.ix += (player.x - roomInvader.ix) / d * s;
        roomInvader.iy += (player.y - roomInvader.iy) / d * s;
      } else if (player.flags['atkCd'] <= 0) {
        player.flags['atkCd'] = 1;
        const dmg = (player.karma >= 0 && player.artifacts.includes('iron_sigil')) ? 5 : 11;
        player.hp -= Math.max(1, dmg - gearArmor()); player.lastHurt = 0;
        addFloat(player.x, player.y - 52, `-${dmg}`, '#ff6a6a');
        SFX.hurt();
        trauma = Math.min(1, trauma + .2);
      }
    } else if (roomInvader) roomInvader = null;
    // ambushers: same fight, many of them
    player.flags['atkCd'] = (player.flags['atkCd'] || 0);
    for (const a of roomAmbush) {
      if (a.hp <= 0) continue;
      a.hitFlash = Math.max(0, a.hitFlash - dt);
      const d = Math.hypot(player.x - a.ix, player.y - a.iy);
      if (d > 28) {
        const s = 85 * dt;
        a.ix += (player.x - a.ix) / d * s;
        a.iy += (player.y - a.iy) / d * s;
      } else if (player.flags['atkCd'] <= 0) {
        player.flags['atkCd'] = .9;
        const dmg = (player.karma >= 0 && player.artifacts.includes('iron_sigil')) ? 5 : 10;
        player.hp -= Math.max(1, dmg - gearArmor()); player.lastHurt = 0;
        addFloat(player.x, player.y - 52, `-${dmg}`, '#ff6a6a');
        SFX.hurt();
        trauma = Math.min(1, trauma + .18);
      }
    }
    // ambush cleared → the clue is yours
    if (roomAmbush.length && roomAmbush.every(a => a.hp <= 0) && roomClue && !roomClue.taken) {
      roomClue.taken = true;
      player.flags['cluesFound'] = (player.flags['cluesFound'] || 0) + 1;
      qtoast(`CLUE (${player.flags['cluesFound']}/8): ${roomClue.text}`, 'clue');
      burst(player.x, player.y - 30, '#8be26a');
    }
    // exit mat check: bottom-center of room (locked briefly after entering)
    player.exitLock = Math.max(0, (player.exitLock || 0) - dt);
    const exX = Math.floor(inside.w / 2) * TILE + TILE / 2;
    const exY = inside.h * TILE - TILE / 2;
    if (player.exitLock <= 0 && Math.hypot(player.x - exX, player.y - exY) < 30) {
      exitInterior();
      return;
    }
    for (const p of particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; }
    particles = particles.filter(p => p.life > 0);
    for (const f of floats) { f.life -= dt; f.y -= 30 * dt; }
    floats = floats.filter(f => f.life > 0);
    trauma = Math.max(0, trauma - dt * 1.6);
    updateUI();
    return;
  }
  if (dialogOpen) return;

  // SPECTATOR: after dying in the royale you're a ghost — no moving, no
  // attacking, no picking up loot. Your avatar is gone from the world; the
  // camera stays where YOU left it and you pan around freely with WASD,
  // just like when you were alive — only without a body on the map.
  // IMPORTANT: the BR sim (brUpdate) must KEEP RUNNING while you spectate —
  // it's ticked further down; this block only freezes YOUR actions.
  const spectate = BR.spectating;
  if (spectate) {
    trauma = 0; // ghost = zero shake, always — nothing may re-raise it
    let sx = 0, sy = 0;
    if (keys['w'] || keys['arrowup']) sy = -1;
    if (keys['s'] || keys['arrowdown']) sy = 1;
    if (keys['a'] || keys['arrowleft']) sx = -1;
    if (keys['d'] || keys['arrowright']) sx = 1;
    const l = Math.hypot(sx, sy);
    if (l > 0) {
      const SPEED = 260; // a bit faster than a fighter — spectators fly
      player.x += (sx / l) * SPEED * dt;
      player.y += (sy / l) * SPEED * dt;
      // keep the camera inside the map
      const cw = canvas.width / scale, ch = canvas.height / scale;
      player.x = Math.max(cw / 2, Math.min(W - cw / 2, player.x));
      player.y = Math.max(ch / 2, Math.min(H - ch / 2, player.y));
      player.moving = true; player.walkT = (player.walkT || 0) + dt;
    } else {
      player.moving = false; player.walkT = 0;
    }
  }

  if (!spectate) {
  player.punchCd = Math.max(0, player.punchCd - dt);
  player.punchAnim = Math.max(0, player.punchAnim - dt);
  player.kickCd = Math.max(0, player.kickCd - dt);
  player.kickAnim = Math.max(0, player.kickAnim - dt);
  player.specialCd = Math.max(0, player.specialCd - dt);
  player.comboTimer = Math.max(0, player.comboTimer - dt);
  trauma = Math.max(0, trauma - dt * 1.6);
  jojoTick(dt);

  let dx = 0, dy = 0;
  if (keys['w'] || keys['arrowup']) dy = -1;
  if (keys['s'] || keys['arrowdown']) dy = 1;
  if (keys['a'] || keys['arrowleft']) dx = -1;
  if (keys['d'] || keys['arrowright']) dx = 1;
  if (dx && dy) { dx *= .707; dy *= .707; }
  if (dx > 0) player.facing = 'right'; else if (dx < 0) player.facing = 'left';
  else if (dy > 0) player.facing = 'down'; else if (dy < 0) player.facing = 'up';
  player.moving = !!(dx || dy);
  if (player.moving) player.walkT = (player.walkT || 0) + dt; else player.walkT = 0;
  // DASH ability: 3x speed while the burst lasts + dust behind
  const spMult = (window.__selectedChar === 'dash' && dashT > 0 && player.moving) ? 3 : 1;
  if (spMult > 1 && Math.random() < 0.7) {
    fxBurst(player.x - dx * 12, player.y - 6, { n: 2, color: '#ffe28a', speed: 40, size: 2, life: .3 });
  }
  moveEntity(player, dx * player.speed * spMult * dt, dy * player.speed * spMult * dt);

  // fire damage: standing in a campfire tile burns 5 HP/s (skipped as a ghost)
  if (!BR.spectating) {
    const ftx = Math.floor(player.x / TILE), fty = Math.floor((player.y - 8) / TILE);
    if (map[fty * MAP_W + ftx] === 28) {
      player.hp -= 5 * dt;
      player.lastHurt = 0;
      trauma = Math.min(1, trauma + dt * 2);
      if (Math.random() < dt * 8) fxBurst(player.x + (Math.random() - .5) * 14, player.y - 10, { n: 1, color: '#ff9a4a', speed: 40, size: 2.5, glow: 2.4, grav: -60, life: .5 });
      if (!player.flags['burn_warn']) {
        player.flags['burn_warn'] = true;
        toast('You are standing IN the fire! Move out! (5 HP/s)');
      }
    }
  }

  // HP regeneration: +5/s after 3 seconds without taking damage
  player.lastHurt += dt;
  if (player.hp < player.maxHp && player.lastHurt > 3 && !inside) {
    const before = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + player.regenRate * dt);
    if (Math.floor(before / 10) !== Math.floor(player.hp / 10) && Math.random() < .3) {
      addFloat(player.x, player.y - 56, '+', '#8be26a');
    }
  }

  // light passive: healer's palm
  if (has('light', 'l2') && player.hp < player.maxHp) {
    for (const f of folk) {
      if (f.hp > 0 && Math.hypot(f.x - player.x, f.y - player.y) < 90) {
        player.hp = Math.min(player.maxHp, player.hp + 4 * dt);
        break;
      }
    }
  }
  // dark passive: fear aura
  if (has('dark', 'd2')) {
    for (const f of folk) {
      if (f.hp > 0 && Math.hypot(f.x - player.x, f.y - player.y) < 120) f.panic = Math.max(f.panic, 2);
    }
  }

  // civilians
  for (const f of folk) {
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    if (f.hp <= 0) continue;
    if (f.panic > 0) {
      f.panic -= dt;
      const d = Math.hypot(f.x - player.x, f.y - player.y) || 1;
      moveEntity(f, (f.x - player.x) / d * 130 * dt, (f.y - player.y) / d * 130 * dt, 30);
      continue;
    }
    f.t -= dt;
    if (f.t <= 0) { f.t = 1.5 + Math.random() * 2.5; f.dir = Math.floor(Math.random() * 4); }
    const v = f.speed * dt;
    let mx = 0, my = 0;
    if (f.dir === 0) my = -v; else if (f.dir === 1) my = v; else if (f.dir === 2) mx = -v; else mx = v;
    moveEntity(f, mx, my, 30);
  }

  // ---- roaming bandits ----
  player.flags['atkCd'] = (player.flags['atkCd'] || 0) - dt;
  for (const b of bandits) {
    b.hitFlash = Math.max(0, b.hitFlash - dt);
    if (b.hp <= 0) continue;
    b.shoutT = Math.max(0, b.shoutT - dt);
    const d = Math.hypot(player.x - b.x, player.y - b.y);
    // grace = everyone loots in peace: PvE enemies only aggro once the
    // zone starts closing (fight phase). They still roam the map meanwhile.
    if (!b.hostile && d < 150 && clearLine(b.x, b.y - 16, player.x, player.y - 16) && (!BR.active || BR.phase === 'fight')) {
      b.hostile = true;
      b.shout = BANDIT_SHOUTS[Math.floor(Math.random() * BANDIT_SHOUTS.length)];
      b.shoutT = 3;
      // (sectChant sound removed — it re-triggered on every re-aggro and droned)
    }
    if (b.hostile) {
      if (d > 30 && clearLine(b.x, b.y - 16, player.x, player.y - 16)) {
        chaseMove(b, player.x, player.y, 85, dt, 30);
      } else if (d <= 34 && player.flags['atkCd'] <= 0) {
        player.flags['atkCd'] = 1;
        const dmg = (player.karma >= 0 && player.artifacts.includes('iron_sigil')) ? 6 : 12;
        player.hp -= Math.max(1, dmg - gearArmor()); player.lastHurt = 0;
        addFloat(player.x, player.y - 52, `-${dmg}`, '#ff6a6a');
        SFX.hurt();
        trauma = Math.min(1, trauma + .2);
        // taunt occasionally
        if (Math.random() < .4) { b.shout = TAUNTS[Math.floor(Math.random() * TAUNTS.length)]; b.shoutT = 2; }
      } else if (d > 30) {
        // no LOS: probe sideways like cultists
        const probe = 40;
        for (const [ux, uy] of [[1,0],[0,1],[0,-1],[-1,0]]) {
          const bx = b.x, by = b.y;
          moveEntity(b, ux * probe * dt * 3, uy * probe * dt * 3, 30);
          if (Math.hypot(b.x - bx, b.y - by) > probe * dt * 3 * .3) break;
          b.x = bx; b.y = by;
        }
      }
      // give up if the player gets far away
      if (d > 420) { b.hostile = false; }
    } else {
      // idle wander
      const nx = b.x + b.vx * dt;
      if (solidAt(nx, b.y) || solidAt(nx + Math.sign(b.vx) * 10, b.y)) b.vx *= -1; else b.x = nx;
    }
  }

  // ---- brother clues: glowing pickup sparkles (story only) ----
  if (BR.active) { /* royale: story systems dormant */ } else
  for (const c of clues) {
    if (c.found) continue;
    if (Math.hypot(c.x - player.x, c.y - player.y) < 34) {
      c.found = true;
      player.flags['clue_' + c.id] = true;
      player.flags['cluesFound'] = (player.flags['cluesFound'] || 0) + 1;
      burst(c.x, c.y - 20, '#8be26a');
      qtoast(`CLUE (${player.flags['cluesFound']}/4): ${c.text}`, 'quest');
    }
  }

  // ---- sect lands ----
  // Veil Gate: solid wall unless you carry the Veil Key
  const gx = Math.floor(player.x / TILE), gy = Math.floor(player.y / TILE);
  if (gy >= 8 && gy <= 10 && gx >= 113 && gx <= 118) {
    if (!player.artifacts.includes('veil_key')) {
      // push player back south of the gate
      player.y = Math.max(player.y, 11 * TILE);
      if (!player.flags['gate_warned']) {
        player.flags['gate_warned'] = true;
        toast('The Veil Gate hums and slides you back. Something old sealed this road. (An old hermit by the shrine might know.)');
      }
    } else if (!player.flags['gate_open']) {
      player.flags['gate_open'] = true;
      qtoast('The Veil Key burns cold in your pocket. The gate flickers... and lets you through.', 'dark');
    }
  }

  // herbs pickup (story only)
  if (!BR.active) for (const h of herbs) {
    if (h.taken) continue;
    if (Math.hypot(h.x - player.x, h.y - player.y) < 30) {
      h.taken = true;
      player.flags['herbs'] = (player.flags['herbs'] || 0) + 1;
      SFX.dmPickup();
      toast(`Frost herb gathered (${player.flags['herbs']}/3).`);
    }
  }

  // ---- story enemies (cultists, sects, sledge, bolts): skipped during a royale
  // match, but the shared systems below (bolts cleanup, corpses, loot, hook,
  // fx, UI) MUST keep running — an early return here froze attack cooldowns,
  // the hook and the whole BR tick.
  // story enemies (cultists, sledge, goons) are live in royale too, but the
  // grace keeps them calm — they aggro only when the fight phase begins
  // peaceful cultist roam during grace, then skip the story combat below
  if (BR.active && BR.phase === 'grace') {
    for (const c of cultists) {
      c.hitFlash = Math.max(0, c.hitFlash - dt);
      if (c.hp <= 0) continue;
      const nx = c.x + c.vx * dt;
      if (solidAt(nx, c.y) || solidAt(nx + 10, c.y)) c.vx *= -1; else c.x = nx;
    }
  } else {
  const inCompound = gx >= 105 && gy <= 19;   // main compound
  const inOutpost = gx >= 33 && gx <= 48 && gy <= 17;  // NW outpost
  const inHollow = gx >= 117 && gy >= 95;              // Dusk Kings (SE)
  const inVeil = gx <= 24 && gy <= 20;                 // Gray Syndicate (NW)
  for (const c of cultists) {
    c.hitFlash = Math.max(0, c.hitFlash - dt);
    if (c.hp <= 0) continue;
    if (c.hostile) {   // chase wherever the player went — not just while inside the compound
      const d = Math.hypot(player.x - c.x, player.y - c.y);
      if (c.stunned > 0) { c.stunned -= dt; continue; }
      if (d > 30 && clearLine(c.x, c.y - 16, player.x, player.y - 16)) {
        chaseMove(c, player.x, player.y, 100, dt, 30);
      } else if (d > 30) {
        // no direct sight: probe sideways so they round the wall instead of grinding it
        const probe = 34;
        const tries = [[c.vx >= 0 ? 1 : -1, 0], [0, 1], [0, -1], [c.vx >= 0 ? -1 : 1, 0]];
        let slid = false;
        for (const [ux, uy] of tries) {
          const bx = c.x, by = c.y;
          moveEntity(c, ux * probe * dt * 4, uy * probe * dt * 4, 30);
          if (Math.hypot(c.x - bx, c.y - by) > probe * dt * 4 * 0.3) { slid = true; break; }
          c.x = bx; c.y = by;
        }
        if (!slid) { /* pinned: wait, don't grind */ }
      } else if (player.flags['atkCd'] <= 0) {
        player.flags['atkCd'] = .8;
        const dmg = (player.karma >= 0 && player.artifacts.includes('iron_sigil')) ? 5 : 11;
        player.hp -= Math.max(1, dmg - gearArmor()); player.lastHurt = 0;
        addFloat(player.x, player.y - 52, `-${dmg}`, '#c05a8a');
        SFX.hurt();
        trauma = Math.min(1, trauma + .2);
      }
    } else {
      const nx = c.x + c.vx * dt;
      if (solidAt(nx, c.y) || solidAt(nx + 10, c.y)) c.vx *= -1; else c.x = nx;
    }
  }
  if (inCompound && !ash.hostile && !ashDefeated && Math.hypot(player.x - ash.x, player.y - ash.y) < 300) {
    ash.hostile = true;
    for (const c of cultists) c.hostile = true;
    qtoast('The chant rises. "He came to GIVE!" — Father Ash and his flock turn on you.', 'sectChant');
  }
  // outpost aggro: cultists there swarm when you enter their ground
  if (inOutpost && !player.flags['outpost_aggro'] && Math.hypot(player.x - 41 * TILE, player.y - 9 * TILE) < 260) {
    player.flags['outpost_aggro'] = true;
    for (const c of cultists) if (c.x < 60 * TILE) c.hostile = true;
    qtoast('The outpost chant stops mid-word. All eyes on you. "An UNWILLING one."', 'sectChant');
  }
  // Dusk Kings (SE sky-worshippers): swarm at their gate
  if (inHollow && !player.flags['hollow_aggro']) {
    player.flags['hollow_aggro'] = true;
    for (const c of cultists) if (c.x > 100 * TILE && c.y > 60 * TILE) c.hostile = true;
    qtoast('A bell tolls once. "DUSK COMES EARLY FOR YOU, STRANGER." — the Dusk Kings rise.', 'sectChant');
  }
  // Gray Syndicate (NW monks): they do not shout — they simply turn, all at once
  if (inVeil && !player.flags['veil_aggro']) {
    player.flags['veil_aggro'] = true;
    for (const c of cultists) if (c.x < 30 * TILE && c.y < 30 * TILE) c.hostile = true;
    qtoast('Not one word. Twenty hooded heads turn to you in perfect silence. They begin to walk.', 'sectChant');
  }

  // Father Ash boss
  ash.hitFlash = Math.max(0, ash.hitFlash - dt);
  if (ash.hostile && !ashDefeated) {
    if (ash.stunned > 0) ash.stunned -= dt;
    else {
      const d = Math.hypot(player.x - ash.x, player.y - ash.y);
      if (d > 40) moveEntity(ash, (player.x - ash.x) / d * ash.speed * dt, (player.y - ash.y) / d * ash.speed * dt, 40);
      else if (player.flags['atkCd'] <= 0) {
        player.flags['atkCd'] = .7;
        const dmg = (player.karma >= 0 && player.artifacts.includes('iron_sigil')) ? 8 : 16;
        player.hp -= Math.max(1, dmg - gearArmor()); player.lastHurt = 0;
        addFloat(player.x, player.y - 52, `-${dmg}`, '#c05a8a');
        SFX.hurt();
        trauma = Math.min(1, trauma + .3);
        // Ash periodically drains light points from good players — flavor of the sect
        if (player.lightPts > 0 && Math.random() < .25) {
          const stolen = Math.min(2, player.lightPts);
          player.lightPts -= stolen;
          addFloat(ash.x, ash.y - 60, `+${stolen}✦ stolen`, '#c05a8a');
        }
      }
    }
  }

  // cat
  cat.t -= dt;
  if (cat.t <= 0 && !player.flags['cat_found']) {
    cat.t = 2 + Math.random() * 2;
    cat.tx = cat.x + (Math.random() - .5) * 200;
    cat.ty = cat.y + (Math.random() - .5) * 160;
  }
  if (cat.tx && !player.flags['cat_found']) {
    const d = Math.hypot(cat.tx - cat.x, cat.ty - cat.y);
    if (d > 4) { const s = 40 * dt; cat.x += (cat.tx - cat.x) / d * s; cat.y += (cat.ty - cat.y) / d * s; }
  }
  if (!player.flags['cat_found'] && Math.hypot(cat.x - player.x, cat.y - player.y) < 40) {
    player.flags['cat_found'] = true;
    burst(cat.x, cat.y - 20, '#e8c04a');
    toast('You found Buttons! Take him to Mira at the pawn shop.');
  }

  // pip fed check
  if (player.quests['pip_food'] && !player.quests['pip_food'].done && !player.flags['pip_fed']) {
    const [dx2, dy2] = buildings.find(b => b.label.includes('COPPER CUP')).door;
    if (Math.hypot(dx2 * TILE - player.x, dy2 * TILE - player.y) < 50) {
      player.flags['pip_fed'] = true;
      toast('You bought Pip a hot meal at the Copper Cup. Tell him the good news.');
    }
  }

  // hostiles
  player.flags['atkCd'] = (player.flags['atkCd'] || 0) - dt;
  for (const g of goons) {
    g.hitFlash = Math.max(0, (g.hitFlash || 0) - dt);
    if (g.hp <= 0) continue;
    if (g.hostile) {
      const d = Math.hypot(player.x - g.x, player.y - g.y);
      if (d > 32) chaseMove(g, player.x, player.y, 90, dt, 30);
      else if (player.flags['atkCd'] <= 0) {
        player.flags['atkCd'] = .9;
        const dmg = (player.karma >= 0 && player.artifacts.includes('iron_sigil')) ? 4 : 10;
        player.hp -= Math.max(1, dmg - gearArmor()); player.lastHurt = 0;
        addFloat(player.x, player.y - 52, `-${dmg}`, '#ff6a6a');
        trauma = Math.min(1, trauma + .2);
      }
    } else {
      const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt;
      if (solidAt(nx, ny)) g.vx *= -1; else g.x = nx;
      if (solidAt(g.x, ny)) g.vy *= -1; else g.y = ny;
    }
  }
  sledge.hitFlash = Math.max(0, sledge.hitFlash - dt);
  if (sledge.hostile && !sledgeDefeated) {
    if (sledge.stunned > 0) sledge.stunned -= dt;
    else {
      const d = Math.hypot(player.x - sledge.x, player.y - sledge.y);
      if (d > 36) chaseMove(sledge, player.x, player.y, sledge.speed, dt, 40);
      else if (player.flags['atkCd'] <= 0) {
        player.flags['atkCd'] = 1;
        const dmg = (player.karma >= 0 && player.artifacts.includes('iron_sigil')) ? 5 : 14;
        player.hp -= Math.max(1, dmg - gearArmor()); player.lastHurt = 0;
        addFloat(player.x, player.y - 52, `-${dmg}`, '#ff6a6a');
        trauma = Math.min(1, trauma + .25);
      }
    }
  }
  if (player.hp <= 0) {
    // royale: HP 0 = you're downed for good — SPECTATOR mode, no respawn.
    // You drift above the map and watch the rest of the match; R restarts.
    if (BR.active) {
      player.hp = 1; // keep positive so this only fires once
      brPlayerKilledBy(brApi(), 'your wounds');
    } else {
      player.hp = player.maxHp; player.x = 50 * TILE; player.y = 33 * TILE;
      for (const h of hostiles) h.hostile = false;
      toast('You wake up outside the clinic, patched up.');
    }
  }

  // bolts
  for (const b of bolts) {
    b.life -= dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (Math.random() < .6) particles.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: .3, color: '#a06ad8' });
    for (const h of hostiles) {
      if (h.hp <= 0 || !h.hostile) continue;
      if (Math.hypot(h.x - b.x, (h.y - 20) - b.y) < 30) {
        h.hp -= 30; h.hitFlash = .25;
        addFloat(h.x, h.y - 46, '-30', '#b090e0');
        burst(b.x, b.y, '#a06ad8');
        if (h.hp <= 0 && h === sledge) {
          sledgeDefeated = true; sledge.hostile = false;
          for (const g of goons) g.hostile = false;
          toast('Sledge goes down! The square is free. Sheriff Boone will want to talk.');
        }
      }
    }
    // bolts hit cultists and Ash too
    for (const c of cultists) {
      if (c.hp <= 0) continue;
      if (Math.hypot(c.x - b.x, (c.y - 16) - b.y) < 30) {
        c.hp -= 30; c.hitFlash = .25;
        addFloat(c.x, c.y - 46, '-30', '#b090e0');
        burst(b.x, b.y, '#a06ad8');
        if (c.hp <= 0) { player.darkPts += c.dm; c.cultLoot = true; dropLoot(c.x, c.y - 10, c); player.flags['cult_kills'] = (player.flags['cult_kills'] || 0) + 1; addFloat(c.x, c.y - 52, `+${c.dm} ◈`, '#b090e0'); spawnCorpse(c.x, c.y - 10, 'cultist', '#3a3340', c.x - b.x, (c.y - 16) - b.y); }
      }
    }
    if (!ashDefeated && Math.hypot(ash.x - b.x, (ash.y - 20) - b.y) < 32) {
      ash.hp -= 30; ash.hitFlash = .25;
      addFloat(ash.x, ash.y - 60, '-30', '#b090e0');
      burst(b.x, b.y, '#a06ad8');
      if (ash.hp <= 0) defeatAsh();
    }
    for (const f of folk) {
      if (f.hp <= 0) continue;
      if (Math.hypot(f.x - b.x, (f.y - 16) - b.y) < 28) {
        f.hp -= 30; f.panic = 8; player.karma -= 1;
        addFloat(f.x, f.y - 40, '-30', '#b090e0');
        if (f.hp <= 0 && f.dm > 0) {
          player.darkPts += f.dm;
          addFloat(f.x, f.y - 52, `+${f.dm} ◈`, '#b090e0');
          f.dm = 0;
        }
      }
    }
  }
  bolts = bolts.filter(b => b.life > 0);
  } // end story-only block - shared systems below run every frame
  } // end if (!spectate) — below: systems that must keep running while you watch

  for (const s of shockwaves) s.r += 480 * dt;
  shockwaves = shockwaves.filter(s => s.r < s.max);
  updateCorpses(dt);
  updateLoot(dt);
  updateGuns(dt);
  updateGL(dt);
  hookTick(dt);
  fxUpdate(dt);

  for (const p of particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; }
  particles = particles.filter(p => p.life > 0);
  // lag guard: legacy particles are unbounded — hard cap them (big brawls,
  // grenade chains and campfires could pile thousands and stall the frame)
  if (particles.length > 400) particles.splice(0, particles.length - 400);
  for (const f of floats) { f.life -= dt; f.y -= 30 * dt; }
  floats = floats.filter(f => f.life > 0);

  updateUI();
  updateTracker();
  // battle-royale: AI ticks, zone, HUD (story mode skips all of it)
  if (BR.active) {
    brUpdate(dt, brApi());
    brZoneHurtPlayer(dt);
    brHudUpdate();
  }
  if (started) charAbilityUpdate(dt);
  // multiplayer: push my state, interpolate remotes
  if (mpMode && started) mpUpdate(dt, player);
  // AUTO-FIRE: holding F keeps firing the held weapon (all guns full-auto now)
  // (skipped while spectating — ghosts don't shoot)
  if (started && !spectate && keys['f']) {
    if (heldGL) fireGL();
    else if (heldGun) fireGun();
  }
}

// live quest tracker at the top of the screen
function updateTracker() {
  if (BR.active) return; // royale HUD owns the tracker strip
  const active = Object.entries(player.quests).filter(([, v]) => !v.done);
  if (!active.length) { trackerEl.innerHTML = '<span style="opacity:.65">No active quest — talk to people (E)</span>'; return; }
  const lines = active.slice(0, 2).map(([id, v]) => {
    const npc = NPCS.find(n => n.id === v.npc);
    let progress = '';
    if (id === 'fen_herbs') progress = ` (${Math.min(3, player.flags['herbs'] || 0)}/3 herbs)`;
    if (id === 'abductions') progress = ` (${'w_diner w_bar w_sheriff'.split(' ').filter(w => player.flags[w]).length}/3 witnesses)`;
    return `<div class="qt">◆ ${npc.quest.title}</div><div style="opacity:.85">${npc.quest.desc.split('.')[0]}.${progress}</div>`;
  });
  trackerEl.innerHTML = lines.join('');
}

// ================= draw =================
// ================= terrain bake =================
// the procedural per-tile detail (flecks, grass blades, shading) rendered once
// into an offscreen canvas — then every frame is a single GPU blit. This was
// the 2-second startup hitch and the big per-frame cost under load.
let terrainBake = null;
window.__modStage = 'bake';
function ensureTerrainBake() {
  if (terrainBake) return;
  terrainBake = document.createElement('canvas');
  terrainBake.width = MAP_W * TILE; terrainBake.height = MAP_H * TILE;
  const g = terrainBake.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
    const t = map[ty * MAP_W + tx];
    const X = tx * TILE, Y = ty * TILE;
    g.fillStyle = tileColor(t, tx, ty) || tileColor(T.SIDEWALK, tx, ty);
    g.fillRect(X, Y, TILE, TILE);
    const hsh = (tx * 73856093 ^ ty * 19349663) >>> 0;
    g.fillStyle = 'rgba(0,0,0,0.07)';
    g.fillRect(X + (hsh % 24) + 3, Y + ((hsh >> 8) % 22) + 4, 3, 2);
    g.fillRect(X + ((hsh >> 16) % 24) + 3, Y + ((hsh >> 3) % 22) + 6, 2, 2);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(X + ((hsh >> 5) % 24) + 4, Y + ((hsh >> 11) % 22) + 3, 2, 2);
    if (t === T.FLOWER) {
      // little blossom cluster on grass — NOT a solid colored square
      const fl = (hsh & 1) ? '#d87898' : '#e8d06a';
      for (let i = 0; i < 3; i++) {
        const px = X + 4 + ((hsh >> (i * 5)) % 22), py = Y + 4 + ((hsh >> (i * 7 + 3)) % 22);
        g.fillStyle = fl;
        g.beginPath(); g.arc(px, py, 1.6, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.fillRect(px - 0.5, py - 0.5, 1, 1); // petal sparkle
      }
    }
    // grass tufts: little blade clusters on plain grass — depth without noise
    if (t === T.GRASS || t === T.GRASS_TUFT) {
      g.strokeStyle = 'rgba(58,74,26,0.35)'; g.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        const gx = X + 5 + ((hsh >> (i * 6)) % 18), gy = Y + 6 + ((hsh >> (i * 9 + 4)) % 18);
        g.beginPath();
        g.moveTo(gx, gy + 3); g.lineTo(gx + 1, gy); g.moveTo(gx + 2.5, gy + 3); g.lineTo(gx + 2, gy + 1);
        g.stroke();
      }
      // occasional tiny wildflower dot for a meadow feel (1 in ~9 grass tiles)
      if ((hsh % 9) === 0) {
        g.fillStyle = (hsh & 2) ? 'rgba(240,220,120,0.5)' : 'rgba(230,150,190,0.45)';
        g.beginPath(); g.arc(X + 6 + ((hsh >> 4) % 14), Y + 5 + ((hsh >> 9) % 14), 1.3, 0, 7); g.fill();
      }
    }
    // wheat: golden stalks with ears
    if (t === T.WHEAT) {
      for (let i = 0; i < 4; i++) {
        const wx = X + 4 + i * 7, wy = Y + 6 + ((hsh >> i) % 8);
        g.strokeStyle = '#c8a850'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(wx, Y + TILE - 3); g.lineTo(wx + 1, wy); g.stroke();
        g.fillStyle = '#e8c860';
        g.beginPath(); g.ellipse(wx + 1.5, wy, 2.2, 3, 0, 0, 7); g.fill();
      }
    }
    // road wear: oil stains for a lived-in street
    if (t === T.ROAD || t === T.ROADLINE) {
      if ((hsh % 13) === 0) {
        g.fillStyle = 'rgba(30,25,20,0.16)';
        g.beginPath(); g.ellipse(X + 8 + (hsh % 12), Y + 8 + ((hsh >> 4) % 12), 6 + (hsh % 5), 4 + (hsh % 3), 0, 0, 7); g.fill();
      }
    }
    // sidewalk slabs: subtle seams
    if (t === T.SIDEWALK) {
      g.strokeStyle = 'rgba(60,52,42,0.25)'; g.lineWidth = 1;
      g.strokeRect(X + 0.5, Y + 0.5, TILE - 1, TILE - 1);
    }
    // dirt/path: scattered pebbles
    if (t === T.DIRT || t === T.PATH) {
      for (let i = 0; i < 2; i++) {
        const dx2 = X + 5 + ((hsh >> (i * 5)) % 18), dy2 = Y + 5 + ((hsh >> (i * 8 + 2)) % 18);
        g.fillStyle = i ? 'rgba(120,100,70,0.5)' : 'rgba(90,74,52,0.55)';
        g.beginPath(); g.arc(dx2, dy2, 1.6 + (hsh % 2), 0, 7); g.fill();
      }
    }
    // water: layered wave lines
    if (t === T.WATER) {
      g.strokeStyle = 'rgba(190,220,235,0.22)'; g.lineWidth = 1.2;
      for (let i = 0; i < 2; i++) {
        const wy2 = Y + 8 + i * 12 + (hsh % 5);
        g.beginPath(); g.moveTo(X + 3, wy2); g.bezierCurveTo(X + 10, wy2 - 3, X + 20, wy2 + 3, X + TILE - 3, wy2); g.stroke();
      }
    }
    if (t === 2 || t === 4 || t === 13) {
      g.fillStyle = 'rgba(0,0,0,0.045)';
      g.beginPath(); g.moveTo(X, Y + TILE); g.lineTo(X + TILE, Y); g.lineTo(X + TILE, Y + TILE); g.fill();
      g.fillStyle = 'rgba(255,255,220,0.10)';
      g.fillRect(X + (hsh % 20) + 4, Y + ((hsh >> 6) % 20) + 4, 1.6, 4);
      g.fillRect(X + ((hsh >> 12) % 20) + 4, Y + ((hsh >> 18) % 20) + 4, 1.6, 3);
    }
  }
  // draw actual visible props on every SOLID tile so barriers are never
  // invisible — rocks as boulders, fences as posts, rubble as debris
  for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
    const tt = map[ty * MAP_W + tx];
    if (!SOLID.has(tt)) continue;
    const X = tx * TILE, Y = ty * TILE;
    const cx2 = X + TILE / 2, cy2 = Y + TILE / 2;
    if (tt === T.ROCK) {
      // boulder: shaded gray blob with a highlight — clearly an obstacle
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.beginPath(); g.ellipse(cx2, Y + TILE - 4, 13, 5, 0, 0, 7); g.fill();
      g.fillStyle = '#8d8478';
      g.beginPath(); g.ellipse(cx2, cy2, 14, 11, 0, 0, 7); g.fill();
      g.fillStyle = '#a29a8c';
      g.beginPath(); g.ellipse(cx2 - 3, cy2 - 3, 8, 6, 0, 0, 7); g.fill();
      g.strokeStyle = '#3a342c'; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(cx2, cy2, 14, 11, 0, 0, 7); g.stroke();
    } else if (tt === T.FENCE) {
      // fence posts + rails: thin but obviously blocking
      g.fillStyle = '#6e5640';
      g.fillRect(cx2 - 2.5, Y + 4, 5, TILE - 8);           // post
      g.fillRect(X, cy2 - 1.5, TILE, 3);                    // rail
      g.fillStyle = '#574331';
      g.fillRect(cx2 - 2.5, Y + 4, 5, 3);                   // post cap
      g.strokeStyle = '#3a2e22'; g.lineWidth = 1;
      g.strokeRect(cx2 - 2.5, Y + 4, 5, TILE - 8);
    } else if (tt === T.RUBBLE) {
      // debris pile: several small stones — visually cluttered = blocked
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.beginPath(); g.ellipse(cx2, Y + TILE - 3, 12, 4, 0, 0, 7); g.fill();
      const stones = [[-6, 2, 5], [3, -2, 6], [-1, 6, 4], [7, 5, 3.5]];
      for (const [ox2, oy2, r2] of stones) {
        g.fillStyle = '#948a7a';
        g.beginPath(); g.arc(cx2 + ox2, cy2 + oy2, r2, 0, 7); g.fill();
        g.fillStyle = '#a89e8e';
        g.beginPath(); g.arc(cx2 + ox2 - 1, cy2 + oy2 - 1.5, r2 * 0.55, 0, 7); g.fill();
      }
    } else if (tt === T.CACTUS) {
      // saguaro: green column with arms
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.beginPath(); g.ellipse(cx2, Y + TILE - 3, 10, 4, 0, 0, 7); g.fill();
      g.fillStyle = '#4f7034';
      g.fillRect(cx2 - 3, Y + 8, 6, TILE - 12);
      g.fillRect(cx2 - 10, Y + 14, 7, 4); g.fillRect(cx2 - 10, Y + 10, 4, 8);
      g.fillRect(cx2 + 3, Y + 18, 7, 4); g.fillRect(cx2 + 6, Y + 12, 4, 10);
      g.fillStyle = '#628a44'; g.fillRect(cx2 - 2, Y + 8, 2, TILE - 12);
    } else if (tt === T.TENT) {
      // canvas tent: triangle with a dark entrance
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.beginPath(); g.ellipse(cx2, Y + TILE - 3, 14, 4, 0, 0, 7); g.fill();
      g.fillStyle = '#6a5a7a';
      g.beginPath(); g.moveTo(X + 2, Y + TILE - 4); g.lineTo(cx2, Y + 6); g.lineTo(X + TILE - 2, Y + TILE - 4); g.closePath(); g.fill();
      g.fillStyle = '#4f4460';
      g.beginPath(); g.moveTo(cx2 - 5, Y + TILE - 4); g.lineTo(cx2, Y + TILE - 14); g.lineTo(cx2 + 5, Y + TILE - 4); g.closePath(); g.fill();
      g.strokeStyle = '#2e2838'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(X + 2, Y + TILE - 4); g.lineTo(cx2, Y + 6); g.lineTo(X + TILE - 2, Y + TILE - 4); g.stroke();
    } else if (tt === T.PINE || tt === T.TREE || tt === T.DEEPTREE) {
      // pine: layered green triangles — much more visible than a flat tile
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.beginPath(); g.ellipse(cx2, Y + TILE - 2, 11, 4, 0, 0, 7); g.fill();
      g.fillStyle = '#5a4632'; g.fillRect(cx2 - 2.5, Y + TILE - 10, 5, 9);
      for (let li = 0; li < 4; li++) {
        const ly = Y + li * 6, lw = 15 - li * 3.2;
        g.fillStyle = li === 0 ? '#33401e' : li === 1 ? '#3d4a24' : li === 2 ? '#48582c' : '#556836';
        g.beginPath(); g.moveTo(cx2 - lw, ly + 9); g.lineTo(cx2, ly); g.lineTo(cx2 + lw, ly + 9); g.closePath(); g.fill();
      }
      // moonlight/sun side highlight: lit left edge
      g.fillStyle = 'rgba(255,235,170,0.10)';
      g.beginPath(); g.moveTo(cx2 - 7, Y + 8); g.lineTo(cx2 - 2, Y + 2); g.lineTo(cx2 - 2, Y + 20); g.closePath(); g.fill();
    } else if (tt === T.BUSH) {
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.beginPath(); g.ellipse(cx2, Y + TILE - 3, 11, 4, 0, 0, 7); g.fill();
      for (const [ox2, oy2, r2] of [[-4, 1, 6], [4, 0, 5.5], [0, -3, 6.5]]) {
        g.fillStyle = '#66753c';
        g.beginPath(); g.arc(cx2 + ox2, cy2 + oy2, r2, 0, 7); g.fill();
      }
      g.fillStyle = '#77874a';
      for (const [ox2, oy2] of [[-5, -2], [2, -5], [6, 1]]) { g.beginPath(); g.arc(cx2 + ox2, cy2 + oy2, 2, 0, 7); g.fill(); }
    } else if (tt === T.CAMPFIRE) {
      // campfire: stone ring, logs, and a warm ember glow baked into terrain
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.beginPath(); g.ellipse(cx2, Y + TILE - 4, 13, 5, 0, 0, 7); g.fill();
      // stone ring
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillStyle = i % 2 ? '#8d8478' : '#7a7266';
        g.beginPath(); g.arc(cx2 + Math.cos(a) * 12, cy2 + Math.sin(a) * 8, 2.6, 0, 7); g.fill();
      }
      // logs (crossed)
      g.strokeStyle = '#5a4632'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx2 - 6, cy2 + 4); g.lineTo(cx2 + 6, cy2 - 3); g.stroke();
      g.beginPath(); g.moveTo(cx2 - 6, cy2 - 3); g.lineTo(cx2 + 6, cy2 + 4); g.stroke();
      // ember bed
      g.fillStyle = 'rgba(232,120,60,0.5)';
      g.beginPath(); g.ellipse(cx2, cy2, 7, 4.5, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,180,80,0.65)';
      g.beginPath(); g.ellipse(cx2, cy2, 4, 2.5, 0, 0, 7); g.fill();
      // warm ground glow around it
      g.fillStyle = 'rgba(232,140,50,0.10)';
      g.beginPath(); g.ellipse(cx2, cy2, 20, 15, 0, 0, 7); g.fill();
    }
    // subtle outline for every solid tile so the boundary is always readable
    g.strokeStyle = 'rgba(30,20,10,0.35)'; g.lineWidth = 1.5;
    g.strokeRect(X + 0.75, Y + 0.75, TILE - 1.5, TILE - 1.5);
  }
}

function draw() {
  if (pendingLoad) { drawLoading(); return; }
  if (inside) { drawInterior(); drawMinimap(); return; }
  const cw = canvas.width / scale, ch = canvas.height / scale;
  let camX = player.x - cw / 2, camY = player.y - ch / 2;
  camX = Math.max(0, Math.min(W - cw, camX));
  camY = Math.max(0, Math.min(H - ch, camY));
  const sh = trauma * trauma * 8;
  const ox = (Math.random() - .5) * sh, oy = (Math.random() - .5) * sh;
  ctx.setTransform(scale, 0, 0, scale, (-camX + ox) * scale, (-camY + oy) * scale);
  ctx.fillStyle = P.dirt;
  ctx.fillRect(camX - 10, camY - 10, cw + 20, ch + 20);

  // tiles — baked once into an offscreen canvas (procedural per-tile detail
  // every frame was the startup hitch and the FX-heavy lag)
  ensureTerrainBake();
  ctx.drawImage(terrainBake, 0, 0);
  // buildings
  for (const b of buildings) {
    const bx = b.x * TILE, by = b.y * TILE, bw = b.w * TILE, bh = b.h * TILE;
    const ROOF_H = bh * 0.5;                       // roof occupies the top half
    // ground shadow to the south-east (sun from north-west)
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(bx + 8, by + bh - 3, bw, 7);
    ctx.fillRect(bx + bw - 3, by + 10, 7, bh);
    // ---- WALL: warm plaster with vertical siding shading + foundation ----
    const wallG = ctx.createLinearGradient(bx, by + ROOF_H, bx, by + bh);
    wallG.addColorStop(0, shade(b.wall, 14));
    wallG.addColorStop(1, shade(b.wall, -18));
    ctx.fillStyle = wallG;
    ctx.fillRect(bx, by + ROOF_H, bw, bh - ROOF_H);
    // wall texture: faint brick courses so plaster walls aren't dead flat
    ctx.strokeStyle = 'rgba(0,0,0,0.05)'; ctx.lineWidth = 1;
    for (let byy = by + ROOF_H + 14; byy < by + bh - 12; byy += 12) {
      ctx.beginPath(); ctx.moveTo(bx + 2, byy); ctx.lineTo(bx + bw - 2, byy); ctx.stroke();
    }
    // siding seams every tile-ish
    ctx.strokeStyle = 'rgba(0,0,0,0.09)'; ctx.lineWidth = 1;
    for (let i = 1; i < b.w * 2; i++) {
      const sx = bx + i * (bw / (b.w * 2));
      ctx.beginPath(); ctx.moveTo(sx, by + ROOF_H + 4); ctx.lineTo(sx, by + bh - 4); ctx.stroke();
    }
    // stone foundation strip
    ctx.fillStyle = 'rgba(60,50,40,0.35)';
    ctx.fillRect(bx, by + bh - 10, bw, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(bx, by + bh - 10, bw, 2);
    // ---- ROOF: overhanging eaves, ridge highlight, two-tone shingles ----
    const EAVE = 6; // roof pokes out past the walls
    // hip-roof shading: vertical gradient (light ridge -> dark eave) so the
    // roof reads as a slanted surface instead of a flat colored slab
    const roofG = ctx.createLinearGradient(0, by - EAVE, 0, by + ROOF_H);
    roofG.addColorStop(0, shade(b.roof, 26));
    roofG.addColorStop(0.45, b.roof);
    roofG.addColorStop(1, shade(b.roof, -30));
    ctx.fillStyle = roofG;
    ctx.fillRect(bx - EAVE, by - EAVE, bw + EAVE * 2, ROOF_H + EAVE);
    // shingle rows: offset per row like real staggered shingles
    for (let ry = by - EAVE + 8, row = 0; ry < by + ROOF_H; ry += 9, row++) {
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      ctx.fillRect(bx - EAVE, ry, bw + EAVE * 2, 2.5);
      // staggered shingle tabs
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let sx3 = bx - EAVE + (row % 2 ? 0 : 7); sx3 < bx + bw + EAVE; sx3 += 14) {
        ctx.fillRect(sx3, ry - 9, 1.5, 9);
      }
    }
    // ridge highlight along the top + warm sun-kissed edge
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(bx - EAVE, by - EAVE, bw + EAVE * 2, 5);
    ctx.fillStyle = 'rgba(255,214,150,0.12)';
    ctx.fillRect(bx - EAVE, by - EAVE + 5, bw + EAVE * 2, 2);
    // eave shadow line on the wall
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(bx, by + ROOF_H, bw, 7);
    // roof edge outline
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
    ctx.strokeRect(bx - EAVE + 1, by - EAVE + 1, bw + EAVE * 2 - 2, ROOF_H + EAVE - 2);
    // ---- DOOR: wooden with frame, step and handle — always at b.door ----
    const dx = b.door[0] * TILE, dy = (b.y + b.h - 1) * TILE;
    ctx.fillStyle = '#3e2c1c';
    ctx.fillRect(dx + 6, dy + 8, TILE - 12, TILE - 8);
    ctx.fillStyle = '#5c4128';
    ctx.fillRect(dx + 9, dy + 11, TILE - 18, TILE - 14);
    ctx.fillStyle = '#e8c04a';
    ctx.fillRect(dx + TILE - 16, dy + TILE / 2, 2.5, 2.5);          // handle
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(dx + 4, dy + TILE - 2, TILE - 8, 3);               // step
    // ---- WINDOWS on the wall row: lit glow, frame, cross muntin.
    // Flicker: each window has a slow warm pulsing, like someone inside —
    // deterministic per building so it never strobes.
    for (let wx = b.x + 1; wx < b.x + b.w - 1; wx++) {
      const isDoorCol = (wx === b.door[0]);
      if ((wx - b.x) % 2 !== 0 || isDoorCol) continue;              // every other tile, skip door
      const px2 = wx * TILE + 6, py2 = by + ROOF_H + 16;
      const flick = 0.30 + Math.sin(performance.now() / 900 + (wx * 7 + b.x) ) * 0.10;
      // window sill: tiny ledge under the frame
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(px2 - 3, py2 + TILE - 24, TILE - 2, 3);
      ctx.fillStyle = '#2b2620';
      ctx.fillRect(px2 - 2, py2 - 2, TILE - 8, TILE - 20);          // frame
      ctx.fillStyle = P.glass;
      ctx.fillRect(px2, py2, TILE - 12, TILE - 24);                 // pane
      // warm interior glow — brighter in the lower half (lamplight pools)
      const wg = ctx.createLinearGradient(0, py2, 0, py2 + (TILE - 24));
      wg.addColorStop(0, `rgba(255,240,180,${flick * 0.55})`);
      wg.addColorStop(1, `rgba(255,220,140,${flick})`);
      ctx.fillStyle = wg;
      ctx.fillRect(px2 + 1, py2 + 1, TILE - 14, TILE - 26);
      // lamplight spilling onto the ground under the window
      ctx.fillStyle = `rgba(255,214,150,${flick * 0.10})`;
      ctx.beginPath(); ctx.ellipse(px2 + (TILE - 12) / 2, py2 + TILE + 2, TILE * 0.55, 6, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 1.5;             // cross muntin
      ctx.beginPath();
      ctx.moveTo(px2 + (TILE - 12) / 2, py2); ctx.lineTo(px2 + (TILE - 12) / 2, py2 + TILE - 24);
      ctx.moveTo(px2, py2 + (TILE - 24) / 2); ctx.lineTo(px2 + TILE - 12, py2 + (TILE - 24) / 2);
      ctx.stroke();
    }
    // ---- SIGN BOARD: dark plaque with the label, warm text ----
    const sw = Math.min(bw - 30, 200);
    const sx2 = bx + bw / 2 - sw / 2, sy2 = by + ROOF_H + 2;
    // ---- CHIMNEY: brick stack on the roof with smoke stain ----
    const chx = bx + bw * 0.72, chy = by - EAVE + 4;
    ctx.fillStyle = '#9c5f43';
    ctx.fillRect(chx, chy, 12, 22);
    ctx.fillStyle = '#7d4a34';
    ctx.fillRect(chx, chy, 12, 4);              // brick cap
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
    ctx.strokeRect(chx + 0.5, chy + 0.5, 11, 21);
    ctx.fillStyle = 'rgba(30,25,20,0.35)';      // soot stain above
    ctx.beginPath(); ctx.ellipse(chx + 6, chy - 6, 5, 4, 0, 0, 7); ctx.fill();
    // ---- SHOP AWNING over the door for commerce buildings ----
    const isShop = /BAKERY|DINER|STORE|PAWN|MOTEL|DEPOT|GARAGE|STALL/.test(b.label);
    if (isShop) {
      const dx0 = b.door[0] * TILE;
      const aw = Math.min(70, bw - 40);
      const ax = Math.max(bx + 6, Math.min(dx0 + TILE / 2 - aw / 2, bx + bw - aw - 6));
      const ay = by + ROOF_H + 24;
      // striped canopy
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#c9564a' : '#e8dcc8';
        ctx.fillRect(ax + i * (aw / 6), ay, aw / 6 + .5, 12);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(ax, ay + 12, aw, 3);
      // awning shadow on the wall
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(ax, ay + 15, aw, 6);
    }
    ctx.fillStyle = 'rgba(30,22,14,0.88)';
    ctx.fillRect(sx2, sy2, sw, 20);
    ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 2;
    ctx.strokeRect(sx2 + 1, sy2 + 1, sw - 2, 18);
    ctx.fillStyle = b.label === 'THE RUSTY NAIL BAR' ? P.neon : '#e8d9b8';
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, bx + bw / 2, sy2 + 14, sw - 10);
    ctx.textAlign = 'left';
  }

  drawAmbientBack();
  // shockwaves
  for (const s of shockwaves) {
    const a = Math.max(0, 1 - s.r / s.max);
    ctx.strokeStyle = s.color; ctx.lineWidth = 7; ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.stroke();
    ctx.lineWidth = 2; ctx.globalAlpha = a * .6;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r * .8, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;

  drawCorpses();
  drawLoot();
  drawGL();
  // gun bullets: bright tracers
  for (const b of gunBullets) {
    ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 2.5;
    const l = Math.hypot(b.vx, b.vy) || 1;
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx / l * 12, b.y - b.vy / l * 12); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,240,180,.5)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }
  brDrawFighters();
  brDrawEnemyArrows();
  brDrawZone();
  drawHook();
  fxDrawWorld();

  // NPCs + civilians + player: depth-sorted by y so nothing gets drawn over
  const near = nearestNPC();
  const drawList = [];
  if (!BR.active) for (const n of npcs) {
    if (n.id === 'ash' && ashDefeated) continue; // drawn separately
    drawList.push({ y: n.fy, kind: 'npc', n });
  }
  // civilians + PvE enemies (cultists, baseball-bat bandits) are match
  // ambience — they roam in royale too and only attack in the fight phase
  for (const f of folk) drawList.push({ y: f.y, kind: 'folk', f });
  for (const c of cultists) { if (c.hp > 0) drawList.push({ y: c.y, kind: 'cultist', c }); }
  for (const b of bandits) { if (b.hp > 0) drawList.push({ y: b.y, kind: 'bandit', b }); }
  drawList.push({ y: player.y, kind: 'player' });
  drawList.sort((a, b) => a.y - b.y);

  for (const d2 of drawList) {
    if (d2.kind === 'npc') {
      const n = d2.n;
      const bob = Math.sin(performance.now() / 400 + n.bob) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(n.fx, n.fy + 4, 14, 6, 0, 0, 7); ctx.fill();
      const base = (n.id === 'sledge' || n.id === 'ash') ? 'enemy' : 'ally';
      // NPCs look at you when you're close, otherwise face the camera
      const dd = Math.hypot(player.x - n.fx, player.y - n.fy);
      const facing = dd < 130 ? (player.y < n.fy ? 'up' : 'down') : 'down';
      drawSprite(spriteFor(base, facing, false, 0), n.fx - SPR / 2, n.fy - SPR + 6 + bob, SPR);
      // warm rim-light on quest NPCs: they pop from the crowd
      if (n.quest) {
        ctx.globalAlpha = 0.25 + Math.sin(performance.now() / 500) * 0.1;
        ctx.fillStyle = '#ffe28a';
        ctx.beginPath(); ctx.ellipse(n.fx, n.fy + 3, 18, 7, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      }
      const my = n.fy - SPR - 12 + bob;
      ctx.fillStyle = n === near ? '#e8d06a' : '#ffffff90';
      ctx.beginPath();
      ctx.moveTo(n.fx, my + 8); ctx.lineTo(n.fx - 6, my); ctx.lineTo(n.fx + 6, my); ctx.fill();
      if (n === near) {
        ctx.fillStyle = '#fff'; ctx.font = '12px Consolas, monospace'; ctx.textAlign = 'center';
        ctx.fillText('[E] talk · [K] train', n.fx, my - 6); ctx.textAlign = 'left';
      }
    } else if (d2.kind === 'folk') {
      const f = d2.f;
      if (f.hp <= 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
window.__modStage = 'q1';
        ctx.beginPath(); ctx.ellipse(f.x, f.y + 3, 13, 5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = f.c; ctx.fillRect(f.x - 13, f.y - 7, 26, 8);
        ctx.fillStyle = '#d8b090'; ctx.fillRect(f.x + 9, f.y - 6, 7, 7);
        continue;
      }
      const fbob = Math.abs(Math.sin(performance.now() / 130 + f.x)) * 2;
      const walkPhase = Math.sin(performance.now() / 140 + f.x);
      const stepL = f.dir >= 0 ? walkPhase * 2 : 0, stepR = -stepL;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(f.x, f.y + 3, 11, 5, 0, 0, 7); ctx.fill();
      // legs: two small boots alternating with the walk
      ctx.fillStyle = '#3a3228';
      ctx.fillRect(f.x - 6, f.y - 4 - Math.max(0, stepL), 5, 4 + Math.max(0, stepL));
      ctx.fillRect(f.x + 1, f.y - 4 - Math.max(0, stepR), 5, 4 + Math.max(0, stepR));
      // body: tunic with a belt and a shoulder shade
      ctx.fillStyle = f.panic > 0 ? '#e8a13a' : f.c;
      ctx.fillRect(f.x - 8, f.y - 26 - fbob, 16, 22);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.fillRect(f.x - 8, f.y - 26 - fbob, 16, 5);              // shoulder shade
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(f.x - 8, f.y - 10 - fbob, 16, 3);              // belt
      ctx.fillStyle = '#c8b088';
      ctx.fillRect(f.x - 2, f.y - 10 - fbob, 4, 3);               // buckle
      // cast shadow under the tunic: a soft dark ellipse so citizens stand ON the ground
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(f.x, f.y + 1, 9, 3, 0, 0, 7); ctx.fill();
      // arms swinging with the walk
      ctx.fillStyle = f.panic > 0 ? '#d8922a' : f.c;
      ctx.fillRect(f.x - 11, f.y - 24 - fbob + walkPhase * 2, 3, 12);
      ctx.fillRect(f.x + 8, f.y - 24 - fbob - walkPhase * 2, 3, 12);
      ctx.fillStyle = '#d8b090';
      ctx.fillRect(f.x - 11, f.y - 13 - fbob + walkPhase * 2, 3, 3);   // hands
      ctx.fillRect(f.x + 8, f.y - 13 - fbob - walkPhase * 2, 3, 3);
      // head: face when heading down/toward camera, hair when away
      const headingDown = f.dir === 1 || f.panic > 0;
      ctx.fillStyle = '#d8b090';
      ctx.fillRect(f.x - 5, f.y - 34 - fbob, 10, 9);
      ctx.fillStyle = f.hair || '#4a3828';
      if (headingDown) {
        ctx.fillRect(f.x - 5, f.y - 34 - fbob, 10, 3);            // fringe
        ctx.fillRect(f.x - 5, f.y - 34 - fbob, 2, 6);             // sideburn L
        ctx.fillRect(f.x + 3, f.y - 34 - fbob, 2, 6);             // sideburn R
        ctx.fillStyle = '#2b2620';
        ctx.fillRect(f.x - 3, f.y - 29 - fbob, 2, 2);             // eyes
        ctx.fillRect(f.x + 1, f.y - 29 - fbob, 2, 2);
        ctx.fillStyle = '#b08868';
        ctx.fillRect(f.x - 1, f.y - 27 - fbob, 2, 1);             // nose hint
      } else {
        ctx.fillRect(f.x - 5, f.y - 34 - fbob, 10, 7);            // back of head
      }
      // some folk carry a bag or basket (deterministic per citizen)
      if (((f.x / 32) | 0) % 3 === 0) {
        ctx.fillStyle = '#8a6a4a';
        ctx.fillRect(f.x + 9, f.y - 14 - fbob - walkPhase * 2, 6, 7);
        ctx.fillStyle = '#6e5640';
        ctx.fillRect(f.x + 9, f.y - 14 - fbob - walkPhase * 2, 6, 2);
      }
      // hats: every 4th citizen wears one (straw hat / cap) — variety in the crowd
      const hatKind = ((f.x / 32) | 0) % 4;
      if (hatKind === 0 && headingDown) {
        // straw hat: wide brim + dome
        ctx.fillStyle = '#d8b860';
        ctx.fillRect(f.x - 8, f.y - 36 - fbob, 16, 2.5);
        ctx.fillRect(f.x - 5, f.y - 40 - fbob, 10, 4.5);
        ctx.fillStyle = '#b89440';
        ctx.fillRect(f.x - 5, f.y - 37 - fbob, 10, 1.5);
      } else if (hatKind === 1 && headingDown) {
        // flat cap
        ctx.fillStyle = '#5a6e46';
        ctx.fillRect(f.x - 6, f.y - 37 - fbob, 12, 3.5);
        ctx.fillRect(f.x + 3, f.y - 35 - fbob, 5, 2);   // brim to the side
      }
      ctx.strokeStyle = P.outline; ctx.lineWidth = 1;
      ctx.strokeRect(f.x - 8, f.y - 26 - fbob, 16, 22);
      if (f.hitFlash > 0) {
        ctx.fillStyle = `rgba(255,80,80,${Math.min(1, f.hitFlash * 3)})`;
        ctx.fillRect(f.x - 8, f.y - 26 - fbob, 16, 26);
      }
      if (f.panic > 0) {
        ctx.fillStyle = '#e8a13a'; ctx.font = 'bold 13px Consolas'; ctx.textAlign = 'center';
        ctx.fillText('!', f.x, f.y - 40 - fbob); ctx.textAlign = 'left';
      }
      if (f.hp < f.maxHp) {
        ctx.fillStyle = '#000'; ctx.fillRect(f.x - 10, f.y - 42, 20, 4);
        ctx.fillStyle = '#8be26a'; ctx.fillRect(f.x - 9, f.y - 41, 18 * (f.hp / f.maxHp), 2);
      }
    } else if (d2.kind === 'cultist') {
      const c = d2.c;
      const cbob = Math.abs(Math.sin(performance.now() / 160 + c.x * .1)) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 4, 11, 5, 0, 0, 7); ctx.fill();
      // robed figure: layered robe with hood and glowing eyes
      ctx.fillStyle = '#3a3340';
      ctx.beginPath(); ctx.moveTo(c.x, c.y - 32 - cbob); ctx.lineTo(c.x - 11, c.y + 2); ctx.lineTo(c.x + 11, c.y + 2); ctx.closePath(); ctx.fill();
      // robe fold highlight
      ctx.strokeStyle = '#4a4254'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(c.x - 2, c.y - 26 - cbob); ctx.lineTo(c.x - 5, c.y - 2); ctx.stroke();
      // hood shadow + eyes
      ctx.fillStyle = '#241f28';
      ctx.beginPath(); ctx.arc(c.x, c.y - 27 - cbob, 5.5, 0, 7); ctx.fill();
      const glow = 0.5 + Math.sin(performance.now() / 400 + c.x) * .5;
      ctx.fillStyle = `rgba(255,120,80,${.5 + glow * .5})`;
      ctx.fillRect(c.x - 3.5, c.y - 28 - cbob, 2, 2);
      ctx.fillRect(c.x + 1.5, c.y - 28 - cbob, 2, 2);
      // sect sigil sash
      ctx.fillStyle = '#c05a8a'; ctx.fillRect(c.x - 3, c.y - 16 - cbob, 6, 2);
      ctx.fillRect(c.x - 1, c.y - 15 - cbob, 2, 5);
      if (c.hitFlash > 0) { ctx.fillStyle = `rgba(255,80,80,${c.hitFlash * 3})`; ctx.fillRect(c.x - 10, c.y - 32 - cbob, 20, 34); }
      if (c.hp < c.maxHp) {
        ctx.fillStyle = '#000'; ctx.fillRect(c.x - 10, c.y - 40 - cbob, 20, 4);
        ctx.fillStyle = '#c05a8a'; ctx.fillRect(c.x - 9, c.y - 39 - cbob, 18 * (c.hp / c.maxHp), 2);
      }
    } else if (d2.kind === 'bandit') {
      const b = d2.b;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, 12, 5, 0, 0, 7); ctx.fill();
      // wandering thug: dark leather, red scarf; drawn with the enemy sprite when close
      const bob2 = Math.abs(Math.sin(performance.now() / 150 + b.x)) * 2;
      drawSprite(spriteFor('enemy', 'down', false, 0), b.x - SPR / 2, b.y - SPR + 6 - bob2, SPR);
      if (b.hitFlash > 0) { ctx.fillStyle = `rgba(255,80,80,${b.hitFlash * 3})`; ctx.fillRect(b.x - 12, b.y - 42, 24, 44); }
      if (b.hp < b.maxHp) {
        ctx.fillStyle = '#000'; ctx.fillRect(b.x - 11, b.y - 46, 22, 4);
        ctx.fillStyle = '#d05050'; ctx.fillRect(b.x - 10, b.y - 45, 20 * (b.hp / b.maxHp), 2);
      }
      if (b.shoutT > 0 && b.shout) {
        ctx.font = 'bold 12px Consolas'; ctx.textAlign = 'center';
        ctx.fillStyle = '#000'; ctx.fillText(b.shout, b.x + 1, b.y - 51);
        ctx.fillStyle = '#ff9a6a'; ctx.fillText(b.shout, b.x, b.y - 52);
        ctx.textAlign = 'left';
      } else if (!b.hostile) {
        // '!' alert marker when spotting
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '11px Consolas'; ctx.textAlign = 'center';
        ctx.fillText('?', b.x, b.y - 50); ctx.textAlign = 'left';
      }
    } else {
      // player
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(player.x, player.y + 4, 14, 6, 0, 0, 7); ctx.fill();
      const flip = player.facing === 'left';
      // facing 'up' shows the character's back: flip the class sprite vertically
      // symmetric look is wrong — instead rotate 180° so the face points away
      const showBack = player.facing === 'up';
      ctx.save();
      if (flip) { ctx.translate(player.x, 0); ctx.scale(-1, 1); ctx.translate(-player.x, 0); }
      // run lean: tilt the class sprite a few degrees into the move direction
      // + a slight squash-stretch bob so running feels alive even with 1 frame
      if (player.moving) {
        // lean tilt only for classes without real side-run frames — echo has
        // the user's python 8-frame side cycle, tilting that looks broken
        const hasRealSide = (player.facing === 'left' || player.facing === 'right');
        const lean = hasRealSide ? 0 : (player.facing === 'left' ? -0.09 : player.facing === 'right' ? 0.09 : 0);
        const runBob = Math.abs(Math.sin(player.walkT * 10)) * 2;
        ctx.translate(player.x, player.y);
        if (lean) ctx.rotate(lean);
        ctx.translate(0, -runBob);
        ctx.translate(-player.x, -player.y);
      }
      let pox = 0, poy = 0;
      if (player.punchAnim > 0) {
        const prog = 1 - player.punchAnim / .22;
        const push = Math.sin(prog * Math.PI) * 10;
        if (player.facing === 'left') pox = -push;
        if (player.facing === 'right') pox = push;
        if (player.facing === 'up') poy = -push;
        if (player.facing === 'down') poy = push;
      }
      const pbob = player.moving ? Math.abs(Math.sin(performance.now() / 120)) * 3 : 0;
      // JOJO RUSH: rapid-fire phantom fists ahead of the player + outline afterimage
      if (jojo) {
        const fvjw = facingVec();
        const fvj = flip ? { x: -fvjw.x, y: fvjw.y } : fvjw;
        const dark = player.karma < 0;
        const col = dark ? '#b090e0' : '#ffe28a';
        // spectral fists: several small circles that flicker ahead
        for (let i = 0; i < 5; i++) {
          const jitter = (i * 137 + performance.now() * (0.02 + i * 0.003)) % 1;
          const fx = player.x + fvj.x * (26 + jitter * 40) + Math.sin(performance.now() / 30 + i * 2.1) * 12;
          const fy = player.y - 22 + fvj.y * (14 + jitter * 40) + Math.cos(performance.now() / 26 + i * 1.7) * 12;
          ctx.globalAlpha = 0.7 - i * 0.12;
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(fx, fy, 5, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(fx, fy, 2, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // radial speed lines
        ctx.strokeStyle = col; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const a = performance.now() / 70 + i * 1.047;
          const r0 = 18, r1 = 30 + (i % 2) * 10;
window.__modStage = 'mid-draw';
          ctx.globalAlpha = .5;
          ctx.beginPath();
          ctx.moveTo(player.x + Math.cos(a) * r0, player.y - 20 + Math.sin(a) * r0);
          ctx.lineTo(player.x + Math.cos(a) * r1, player.y - 20 + Math.sin(a) * r1);
          ctx.stroke();
        }
        ctx.globalAlpha = 1; ctx.lineWidth = 1;
      }
      // ROUNDHOUSE v4 — the Ryu spin with real frame poses:
      // F1 wind-up crouch (body coils) → F2 knee driven up high through the
      // turn (body edge-on, back turned) → F3 leg snaps out horizontal at
      // head height while the body comes around → F4 follow-through landing.
      // The body pivots via horizontal squash (cos curve = a believable 360).
      if (player.kickAnim > 0) {
        const kp = 1 - player.kickAnim / .65;                     // 0→1 (6 frames total now)
        const fv2 = facingVec();
        // phases: 0-0.18 coil, 0.18-0.42 spin (knee driven up),
        // 0.42-0.58 snap (leg whips out), 0.58-0.8 hold, 0.8-1 settle/recover
        const coil = Math.min(1, kp / 0.18);
        const spin = Math.max(0, Math.min(1, (kp - 0.18) / 0.24));
        const snap = Math.max(0, Math.min(1, (kp - 0.42) / 0.16));
        const hold = Math.max(0, Math.min(1, (kp - 0.58) / 0.22));
        const settle = Math.max(0, (kp - 0.8) / 0.2);
        const crouch = Math.sin(coil * Math.PI) * 6 * (1 - spin * 0.8) - hold * 2 - settle * 3;
        const spinSquash = Math.abs(Math.cos(spin * Math.PI));
        const turning = spin > 0.02 && spin < 0.98;
        if (turning && Math.random() < 0.6) {
          ctx.fillStyle = 'rgba(160,138,95,0.55)';
          ctx.beginPath(); ctx.arc(player.x - fv2.x * 8 + (Math.random() - .5) * 12, player.y - Math.random() * 4, 2 + Math.random() * 2.5, 0, 7); ctx.fill();
        }
        ctx.translate(player.x, player.y - 10);
        ctx.scale(Math.max(0.15, spinSquash), 1);
        ctx.translate(-(player.x), -(player.y - 10));
        ctx.translate(0, crouch);
      }
      // ECHO SIDE-RUN: echter Bein-Versatz (user's design) — oberer/unterer
      // Sprite halves drawn separately, lower body strides against the top.
      // No tilting, no squash — looks like real sideways running.
      const isEchoSide = false; // real sprites now, no squash hack
      if (isEchoSide) {
        const stridePhase = Math.floor(player.walkT * 8) % 4;   // 0..3
        const bobY = (stridePhase === 1 || stridePhase === 3) ? -2 : 0;
        const half = SPR / 2;
        const img = imgs[spriteFor('player', player.facing, false, 0)];
        const srcImg = (img && img.tagName !== 'CANVAS' && (!img.complete || !img.naturalWidth)) ? null : (img || null);
        if (srcImg) {
          const sw = srcImg.naturalWidth || srcImg.width, sh = srcImg.naturalHeight || srcImg.height;
          ctx.save();
          ctx.translate(player.x, player.y + 8 + bobY);
          if (player.facing === 'left') ctx.scale(-1, 1);
          // top half: unchanged
          ctx.drawImage(srcImg, 0, 0, sw, sh / 2, -SPR / 2 + pox, -SPR + 8, SPR, half);
          // bottom half: shifted down a few px on stride phases = leg lift
          const legShift = (stridePhase === 1 || stridePhase === 3) ? 3 : 0;
          ctx.drawImage(srcImg, 0, sh / 2, sw, sh / 2, -SPR / 2 + pox, -half + 8 + legShift, SPR, half);
          ctx.restore();
          // stride dust on lift phases
          if (legShift > 0 && Math.random() < 0.4) {
            ctx.fillStyle = 'rgba(160,138,95,0.4)';
            ctx.beginPath(); ctx.arc(player.x + (player.facing === 'right' ? -8 : 8), player.y - 2, 2.5, 0, 7); ctx.fill();
          }
          // skip the normal sprite draw below (we've drawn everything)
          ctx.save(); ctx.restore();
        } else {
          drawSprite(spriteFor('player', player.facing, player.moving && player.kickAnim <= 0, player.walkT), player.x - SPR / 2 + pox, player.y - SPR + 8 + poy - pbob, SPR, showBack);
        }
      } else if (!BR.spectating) {
        // dead = no avatar in the world: the camera floats free instead
        drawSprite(spriteFor('player', player.facing, player.moving && player.kickAnim <= 0, player.walkT), player.x - SPR / 2 + pox, player.y - SPR + 8 + poy - pbob, SPR, showBack);
      }
      if (player.kickAnim > 0) {
        const kp = 1 - player.kickAnim / .65;
        const fvw = facingVec();
        const fv = flip ? { x: -fvw.x, y: fvw.y } : fvw;
        const coil = Math.min(1, kp / 0.18);
        const spin = Math.max(0, Math.min(1, (kp - 0.18) / 0.24));
        const snap = Math.max(0, Math.min(1, (kp - 0.42) / 0.16));
        const hold = Math.max(0, Math.min(1, (kp - 0.58) / 0.22));
        const settle = Math.max(0, (kp - 0.8) / 0.2);
        const rec = settle;                                       // retract during settle
        const hipX = player.x, hipY = player.y - 22;
        // kick direction angle in screen space
        const kickAng = fv.x !== 0 ? (fv.x > 0 ? 0 : Math.PI)
          : fv.y > 0 ? Math.PI / 2 : -Math.PI / 2;
        // POSE FRAMES (sweeps over the TOP of the arc, never under the hips):
        // coil: knee raised high BEHIND/above the body (chambered at head height)
        // spin: leg sweeps over the top toward the target
        // snap: whips down/around into full horizontal extension at hip/head height
        const topOff = (fv.x >= 0 ? -2.6 : 2.6);                 // up-and-behind
        const coilAng = kickAng + topOff;                        // chambered high
        const spinAng = kickAng + topOff * 0.45;                 // coming over the top
        // path: coil (high) → over the top → snap to target. Because topOff
        // sits above the kick angle, interpolating DOWN to kickAng passes
        // through the head-height arc — the classic roundhouse path.
        let curAng, ext;
        if (coil < 1) {
          curAng = coilAng; ext = 0.34 + coil * 0.08;
        } else if (spin < 1) {
          const e = 1 - (1 - spin) * (1 - spin);
          curAng = coilAng + (spinAng - coilAng) * e;
          ext = 0.42 + spin * 0.2;
        } else {
          curAng = spinAng + (kickAng - spinAng) * snap;
          ext = 0.62 + 0.38 * snap;
        }
        ext *= (1 - rec * 0.55);
        const legLen = 46 * ext;
        const kneeLen = legLen * 0.52;
        // vertical kick directions (up/down) must NOT stab at the ground —
        // flatten the arc so the foot lands at waist height like a real
        // roundhouse, whatever the facing
        const vert = fv.x === 0 ? 0.45 : 0.85;
        const kneeX = hipX + Math.cos(curAng) * kneeLen;
        const kneeY = hipY + Math.sin(curAng) * kneeLen * (fv.x === 0 ? 0.4 : 0.75) + 3;
        const footX = hipX + Math.cos(curAng) * legLen;
        const footY = hipY + Math.sin(curAng) * legLen * vert + 2;
        // heavy motion trail: a full sweeping ARC through the spin + snap —
        // reads as the leg carving a circle, not a poke
        if (spin > 0.15 && snap < 1) {
          for (let i = 1; i <= 7; i++) {
            const ta = coilAng + (kickAng - coilAng) * Math.max(0, (spin < 1 ? spin : snap) - i * 0.08);
            ctx.globalAlpha = 0.4 - i * 0.05;
            ctx.strokeStyle = i < 4 ? '#c8d8f0' : '#ffb84a'; ctx.lineWidth = 13 - i;
            ctx.beginPath();
            ctx.moveTo(hipX + Math.cos(ta) * kneeLen * 0.6, hipY + Math.sin(ta) * kneeLen * (fv.x === 0 ? 0.4 : 0.75));
            ctx.lineTo(hipX + Math.cos(ta) * legLen, hipY + Math.sin(ta) * legLen * vert + 2);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        // the leg: thick thigh, tapered shin, proper pants color
        ctx.strokeStyle = '#2f3a22'; ctx.lineWidth = 11; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
        // boot with a sole
        ctx.fillStyle = '#1f1a14';
        ctx.beginPath(); ctx.ellipse(footX, footY, 10, 8, curAng, 0, 7); ctx.fill();
        ctx.fillStyle = has('dark', 'd1') ? '#c8a0f0' : has('light', 'l1') ? '#ffe8a0' : '#a07848';
        ctx.beginPath(); ctx.arc(footX, footY, 4.5, 0, 7); ctx.fill();
        // SNAP impact: crescent slash + flash ring + sparks at contact
        if (snap >= 1 && hold < 0.45) {
          const a = Math.min(1, (0.5 - hold) * 4);
          if (!player.kickHit) {
            player.kickHit = true;
            fxFlash(footX, footY, { r: 26, color: '#fff8e0', maxT: .2 });
            fxRing(footX, footY, { r0: 6, vr: 500, maxR: 72, width: 6, color: '#ffe9a8', squash: .5 });
            fxRing(footX, footY, { r0: 2, vr: 340, maxR: 44, width: 3, color: '#ffffff', squash: .5 });
            fxBurst(footX, footY, { color: '#ffd980', n: 16, speed: 210, size: 3, glow: 2.4, life: .4, grav: 120 });
            for (let i = 0; i < 6; i++) fxStreak(footX, footY, footX + (Math.random() - .5) * 70, footY + (Math.random() - .5) * 50, { color: '#fff4c0', width: 3, maxT: .18 });
            // the crescent: a bright arc slashing through the kick's swing
            const midA = (chamberAng + kickAng) / 2;
            fxStreak(
              hipX + Math.cos(chamberAng) * legLen, hipY + Math.sin(chamberAng) * legLen * .8,
              hipX + Math.cos(kickAng) * legLen, hipY + Math.sin(kickAng) * legLen * .8,
              { color: '#ffefc0', width: 6, maxT: .28 });
          }
          ctx.globalAlpha = a;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(footX, footY, 14, 0, 7); ctx.fill();
          // radial burst spikes
          ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
          for (let i = 0; i < 8; i++) {
            const ba = i * Math.PI / 4 + 0.4;
            ctx.beginPath();
            ctx.moveTo(footX + Math.cos(ba) * 14, footY + Math.sin(ba) * 14);
            ctx.lineTo(footX + Math.cos(ba) * 22, footY + Math.sin(ba) * 22);
            ctx.stroke();
          }
          // ground dust kicked up under the pivot foot
          for (let i = 0; i < 5; i++) {
            ctx.fillStyle = `rgba(160,138,95,${a * 0.7})`;
            ctx.beginPath(); ctx.arc(player.x - fv.x * 8 + (Math.random() - .5) * 20, player.y - 2 - Math.random() * 6, 3 + Math.random() * 3, 0, 7); ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else if (hold >= 0.5) player.kickHit = false;
        ctx.lineCap = 'butt';
      } else {
        player.kickHit = false;
      }
      if (player.punchAnim > 0) {
        const fv = facingVec();
        // inside the mirrored (facing-left) context, x is inverted — un-mirror it
        const fx = flip ? -fv.x : fv.x;
        const pp = 1 - player.punchAnim / .22;
        // jab-cross: arm extends from the shoulder, snaps, retracts; dark = void fist
        const dark = has('dark', 'd1');
        const light = has('light', 'l1');
        const col = dark ? '#a06ad8' : light ? '#ffe28a' : '#d8b090';
        const ext = Math.sin(pp * Math.PI);            // 0→1→0
        const shoulderX = player.x + fv.y * 8, shoulderY = player.y - 30;
        const handX = shoulderX + fx * ext * 44 + fx * 10;
        const handY = shoulderY + fv.y * ext * 44 + fv.y * 10;
        // arm: slim (visual only — hitbox unchanged)
        ctx.strokeStyle = '#3a4a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(shoulderX, shoulderY); ctx.lineTo(handX, handY); ctx.stroke();
        // fist
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(handX, handY, 4.5, 0, 7); ctx.fill();
        ctx.lineCap = 'butt';
        // impact burst at full extension
        if (ext > 0.85) {
          ctx.globalAlpha = 0.7;
          ctx.fillStyle = dark ? '#e0c0ff' : light ? '#fff4c0' : '#ffffff';
          ctx.beginPath(); ctx.arc(handX + fx * 6, handY + fv.y * 6, 9, 0, 7); ctx.fill();
          ctx.globalAlpha = 1;
          // speed streak behind the fist
          ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = .5;
          ctx.beginPath();
          ctx.moveTo(shoulderX + fx * 10, shoulderY + fv.y * 10);
          ctx.lineTo(handX, handY); ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
    }
  }

  // cat
  if (!player.flags['cat_found']) {
    ctx.fillStyle = '#3a3430';
    ctx.fillRect(cat.x - 7, cat.y - 10, 14, 8);
    ctx.fillRect(cat.x + 4, cat.y - 14, 3, 5);
    ctx.fillRect(cat.x - 7, cat.y - 14, 3, 5);
    ctx.fillStyle = '#e8c04a';
    ctx.fillRect(cat.x - 1, cat.y - 7, 2, 2);
    if (Math.hypot(cat.x - player.x, cat.y - player.y) < 160) {
      ctx.fillStyle = '#e8c04a'; ctx.font = '11px Consolas'; ctx.textAlign = 'center';
      ctx.fillText('meow?', cat.x, cat.y - 20); ctx.textAlign = 'left';
    }
  }

  // goons
  for (const g of goons) {
    if (g.hp <= 0) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(g.x, g.y + 4, 12, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = g.hitFlash > 0 ? '#ff9090' : '#4a4448';
    ctx.fillRect(g.x - 9, g.y - 26, 18, 26);
    ctx.fillStyle = '#d05050'; ctx.fillRect(g.x - 9, g.y - 26, 18, 5);
    ctx.fillStyle = '#b08868'; ctx.fillRect(g.x - 5, g.y - 33, 10, 8);
    if (g.hp < g.maxHp) {
      ctx.fillStyle = '#000'; ctx.fillRect(g.x - 10, g.y - 40, 20, 4);
      ctx.fillStyle = '#d05050'; ctx.fillRect(g.x - 9, g.y - 39, 18 * (g.hp / g.maxHp), 2);
    }
  }

  // sledge
  if (!sledgeDefeated) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(sledge.x, sledge.y + 4, 18, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = sledge.hitFlash > 0 ? '#ff9090' : '#5a2a2a';
    ctx.fillRect(sledge.x - 14, sledge.y - 40, 28, 40);
    ctx.fillStyle = '#b08868'; ctx.fillRect(sledge.x - 7, sledge.y - 50, 14, 12);
    ctx.fillStyle = '#d05050'; ctx.fillRect(sledge.x - 7, sledge.y - 50, 14, 4);
    if (sledge.stunned > 0) {
      ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 15px Consolas'; ctx.textAlign = 'center';
      ctx.fillText('✷', sledge.x, sledge.y - 58); ctx.textAlign = 'left';
    }
    ctx.fillStyle = '#000'; ctx.fillRect(sledge.x - 20, sledge.y - 60, 40, 6);
    ctx.fillStyle = '#d05050'; ctx.fillRect(sledge.x - 19, sledge.y - 59, 38 * Math.max(0, sledge.hp / sledge.maxHp), 4);
  }

  // bolts
  for (const b of bolts) {
    const grad = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, 16);
    grad.addColorStop(0, '#f0e0ff');
    grad.addColorStop(.4, 'rgba(160,106,216,.5)');
    grad.addColorStop(1, 'rgba(160,106,216,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(b.x, b.y, 16, 0, 7); ctx.fill();
    fxLight(b.x, b.y, 46, '#a06ad8', .4);
  }

  // sect entities: frost herbs (story only)
  if (!BR.active) for (const h of herbs) {
    if (h.taken) continue;
    ctx.fillStyle = '#9ad0e8';
    ctx.fillRect(h.x - 4, h.y - 12, 8, 10);
    ctx.fillStyle = '#c0ecff';
    ctx.fillRect(h.x - 2, h.y - 16, 4, 5);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(h.x - 1, h.y - 17, 2, 2);
  }
  // brother clues: pulsing green star sparkles (story only)
  if (!BR.active) for (const c of clues) {
    if (c.found) continue;
    const tw = (Math.sin(performance.now() / 300 + c.x) + 1) / 2;
    ctx.globalAlpha = .5 + tw * .5;
    ctx.fillStyle = '#8be26a';
    ctx.save();
    ctx.translate(c.x, c.y - 14 + Math.sin(performance.now() / 500 + c.y) * 3);
    ctx.rotate(performance.now() / 900);
    ctx.fillRect(-2, -9, 4, 18); ctx.fillRect(-9, -2, 18, 4);
    ctx.fillStyle = '#e8ffd0';
    ctx.fillRect(-1.5, -5, 3, 10); ctx.fillRect(-5, -1.5, 10, 3);
    ctx.restore();
    ctx.globalAlpha = 1;
    if (Math.hypot(c.x - player.x, c.y - player.y) < 150) {
      ctx.fillStyle = '#c8ffb0'; ctx.font = '11px Consolas'; ctx.textAlign = 'center';
      ctx.fillText('a clue?', c.x, c.y - 32); ctx.textAlign = 'left';
    }
  }
  // Father Ash (big robed boss, drawn before depth-sorted actors; he's huge)
  const bigBob = Math.sin(performance.now() / 500) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(ash.x, ash.y + 4, 16, 7, 0, 0, 7); ctx.fill();
  ctx.fillStyle = ashDefeated ? '#4a4450' : '#2a2430';
  ctx.beginPath(); ctx.moveTo(ash.x, ash.y - 52 + bigBob); ctx.lineTo(ash.x - 16, ash.y + 4); ctx.lineTo(ash.x + 16, ash.y + 4); ctx.fill();
  if (!ashDefeated) {
    ctx.fillStyle = '#160f18';
    ctx.beginPath(); ctx.arc(ash.x, ash.y - 44 + bigBob, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff6a4a';
    ctx.fillRect(ash.x - 4, ash.y - 46 + bigBob, 3, 2);
    ctx.fillRect(ash.x + 2, ash.y - 46 + bigBob, 3, 2);
    ctx.fillStyle = '#c05a8a'; ctx.fillRect(ash.x - 8, ash.y - 30 + bigBob, 16, 3);
    if (ash.hp < ash.maxHp) {
      ctx.fillStyle = '#000'; ctx.fillRect(ash.x - 22, ash.y - 64, 44, 7);
      ctx.fillStyle = '#c05a8a'; ctx.fillRect(ash.x - 21, ash.y - 63, 42 * (ash.hp / ash.maxHp), 5);
    }
  }
  // Top T at the altar (until he flees) — ally sprite, rope-bound pose,
  // NOT the player sprite (he mirrored the player's punch/kick before)
  if (!franco.fled) {
    const mb = Math.sin(performance.now() / 600) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(franco.x, franco.y + 4, 13, 6, 0, 0, 7); ctx.fill();
    // kneeling pose: ally body squashed low + tilted = hunched at the altar
    ctx.save();
    ctx.translate(franco.x, franco.y);
    ctx.rotate(0.12);                                    // slumped to one side
    ctx.scale(1, 0.82);                                  // kneeling = shorter
    drawSprite(spriteFor('ally', ashDefeated ? 'down' : 'up', false, 0), -SPR / 2, -SPR + 10 + mb, SPR);
    ctx.restore();
    // rope bindings across the chest
    ctx.strokeStyle = '#a8925c'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(franco.x - 11, franco.y - 18 + mb); ctx.lineTo(franco.x + 11, franco.y - 14 + mb);
    ctx.moveTo(franco.x - 11, franco.y - 10 + mb); ctx.lineTo(franco.x + 11, franco.y - 6 + mb);
    ctx.stroke();
    // head band over the eyes (blindfolded captive)
    ctx.fillStyle = '#a8925c';
    ctx.fillRect(franco.x - 8, franco.y - 38 + mb, 16, 4);
    if (ashDefeated && !franco.saved) {
      ctx.fillStyle = '#8be26a'; ctx.font = '12px Consolas'; ctx.textAlign = 'center';
      ctx.fillText('[E] FREE HIM!', franco.x, franco.y - 54); ctx.textAlign = 'left';
    }
  }

  // particles
  for (const p of particles) {
    // soft glow dot, not a hard square
    const a = Math.min(1, p.life * 2);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * .35;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;

  // golden-hour grade, richer: warm wash + sun shafts + soft vignette.
  // Three stacked light layers give the world depth without hurting fps.
  ctx.fillStyle = 'rgba(232,161,58,0.07)';
  ctx.fillRect(camX - 20, camY - 20, cw + 40, ch + 40);
  // sky-tint wash on the very top of the screen (parallax feel)
  const sky = ctx.createLinearGradient(0, camY - 60, 0, camY + ch * 0.3);
  sky.addColorStop(0, 'rgba(255,214,150,0.13)');
  sky.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = sky;
  ctx.fillRect(camX - 20, camY - 60, cw + 40, ch * 0.3 + 60);
  // drifting sun dapples: large soft light blobs that slowly wander — reads
  // as cloud shadows moving over the field, makes the ground feel alive
  ctx.globalCompositeOperation = 'lighter';
  const dapT = performance.now() / 1000;
  for (let i = 0; i < 3; i++) {
    const dx3 = camX + cw * (0.25 + 0.28 * i) + Math.sin(dapT * 0.11 + i * 2.1) * 90;
    const dy3 = camY + ch * (0.3 + 0.22 * ((i + 1) % 2)) + Math.cos(dapT * 0.09 + i) * 70;
    const dap = ctx.createRadialGradient(dx3, dy3, 0, dx3, dy3, 190);
    dap.addColorStop(0, 'rgba(255,220,150,0.05)');
    dap.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = dap;
    ctx.fillRect(dx3 - 190, dy3 - 190, 380, 380);
  }
  ctx.globalCompositeOperation = 'source-over';
  const vg = ctx.createRadialGradient(player.x, player.y, cw * 0.32, player.x, player.y, cw * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.75, 'rgba(20,14,8,0.18)');
  vg.addColorStop(1, 'rgba(20,14,8,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(camX - 20, camY - 20, cw + 40, ch + 40);
  drawAmbientFront();

  // floats
  ctx.font = 'bold 13px Consolas, monospace'; ctx.textAlign = 'center';
  for (const f of floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = '#000'; ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';

  drawMinimap();
}

function drawSprite(name, x, y, size, showBack) {
  // no vertical flip for missing back sprites — upside-down characters look
  // worse than a still-facing-front character; back sprites come per class
  drawSpriteScaled(name, x, y, size);
}

// ---- loading screen: fast dark iris-wipe, opens like a door ----
window.__modStage = 'loading';
function drawLoading() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const total = pendingLoad === '__exit__' ? 0.2 : 0.2;
  const prog = Math.min(1, 1 - loadTimer / total);   // 0→1
  const cx = canvas.width / 2, cy = canvas.height / 2;
  // darkness closing in (or opening when exiting)
  const closing = pendingLoad !== '__exit__';
  const p = closing ? prog : 1 - prog;
  ctx.fillStyle = '#14100c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (p < 1) {
    // circular hole shrinks to nothing (in) / grows from nothing (out)
    const r = Math.hypot(cx, cy) * (1 - p);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);
    ctx.arc(cx, cy, Math.max(0, r), 0, 7, true);
    ctx.clip('evenodd');
    ctx.fillStyle = '#14100c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
  // door label only while mostly dark
  if (p > 0.55) {
    ctx.globalAlpha = (p - 0.55) / 0.45;
    ctx.fillStyle = '#c9862b';
    ctx.font = `bold ${Math.round(20 * scale)}px Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(closing ? 'Entering ' + (loadMsg || '…') : 'Stepping outside…', cx, cy);
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'left';
}

// ---- interior rendering ----
function drawInterior() {
  const R = inside;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const rw = R.w * TILE, rh = R.h * TILE;
  const cw = canvas.width / scale, ch = canvas.height / scale;
  // center the room
  const offX = Math.max(0, (cw - rw) / 2), offY = Math.max(0, (ch - rh) / 2) - 20;
  ctx.translate(offX, offY);
  // walls: top strip
  ctx.fillStyle = R.wall; ctx.fillRect(0, 0, rw, rh * 0.35);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, rh * 0.35 - 8, rw, 8);
  // floor with plank lines
  ctx.fillStyle = R.floor; ctx.fillRect(0, rh * 0.35, rw, rh * 0.65);
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  for (let y = Math.ceil(rh * 0.35); y < rh; y += 16) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(rw, y); ctx.stroke();
  }
  // floor border
  ctx.strokeStyle = P.outline; ctx.lineWidth = 3; ctx.strokeRect(1.5, rh * 0.35 + 1.5, rw - 3, rh * 0.65 - 3);
  // props
  drawProps(R);
  // exit door mat at bottom center
  const ex = Math.floor(R.w / 2) * TILE, ey = rh - TILE;
  ctx.fillStyle = '#c9862b'; ctx.fillRect(ex + 6, ey + 8, TILE - 12, 14);
  ctx.fillStyle = '#14100c';
  ctx.font = '11px Consolas, monospace'; ctx.textAlign = 'center';
  ctx.fillText('EXIT', ex + TILE / 2, ey + 20); ctx.textAlign = 'left';
  // ambushers + clue glow
  for (const a of roomAmbush) {
    if (a.hp <= 0) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(a.ix, a.iy + 4, 12, 5, 0, 0, 7); ctx.fill();
    const bob2 = Math.abs(Math.sin(performance.now() / 150 + a.ix)) * 2;
    drawSprite(spriteFor('enemy', 'down', false, 0), a.ix - SPR / 2, a.iy - SPR + 6 - bob2, SPR);
    if (a.hitFlash > 0) { ctx.fillStyle = `rgba(255,80,80,${a.hitFlash * 3})`; ctx.fillRect(a.ix - 12, a.iy - 42, 24, 44); }
    if (a.hp < a.maxHp) {
      ctx.fillStyle = '#000'; ctx.fillRect(a.ix - 11, a.iy - 46, 22, 4);
      ctx.fillStyle = '#d05050'; ctx.fillRect(a.ix - 10, a.iy - 45, 20 * (a.hp / a.maxHp), 2);
    }
  }
  if (roomClue && !roomClue.taken) {
    const tw2 = (Math.sin(performance.now() / 300) + 1) / 2;
    ctx.globalAlpha = .4 + tw2 * .6;
    ctx.fillStyle = '#8be26a';
    ctx.save();
    ctx.translate(roomClue.x, roomClue.y - 10 + Math.sin(performance.now() / 500) * 3);
    ctx.rotate(performance.now() / 900);
    ctx.fillRect(-2, -7, 4, 14); ctx.fillRect(-7, -2, 14, 4);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#c8ffb0'; ctx.font = '11px Consolas'; ctx.textAlign = 'center';
    ctx.fillText('something here…', roomClue.x, roomClue.y - 24); ctx.textAlign = 'left';
  }
  // room invader
  if (roomInvader && roomInvader.hp > 0) {
    const r = roomInvader;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(r.ix, r.iy + 4, 12, 5, 0, 0, 7); ctx.fill();
    const bob2 = Math.abs(Math.sin(performance.now() / 150 + r.ix)) * 2;
    drawSprite(spriteFor('enemy', 'down', false, 0), r.ix - SPR / 2, r.iy - SPR + 6 - bob2, SPR);
    if (r.hitFlash > 0) { r.hitFlash = Math.max(0, r.hitFlash - .016); ctx.fillStyle = `rgba(255,80,80,${r.hitFlash * 3})`; ctx.fillRect(r.ix - 12, r.iy - 42, 24, 44); }
    if (r.hp < r.maxHp) {
      ctx.fillStyle = '#000'; ctx.fillRect(r.ix - 11, r.iy - 46, 22, 4);
      ctx.fillStyle = '#d05050'; ctx.fillRect(r.ix - 10, r.iy - 45, 20 * (r.hp / r.maxHp), 2);
    }
  }
  // particles/floats in interior space
  for (const p of particles) {
    const a = Math.min(1, p.life * 2);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * .35; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
  // player (interior uses player.x/y directly)
  const px = player.x, py = player.y;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(px, py + 4, 14, 6, 0, 0, 7); ctx.fill();
  drawSprite(spriteFor('player', player.facing, player.moving, player.walkT), px - SPR / 2, py - SPR + 8, SPR);
  // room name banner
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, rw, 30);
  ctx.fillStyle = '#e8d9b8'; ctx.font = 'bold 15px Consolas, monospace'; ctx.textAlign = 'center';
  ctx.fillText(R.name, rw / 2, 20); ctx.textAlign = 'left';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawProps(R) {
  for (const p of R.props) {
    const x = p.x * TILE, y = p.y * TILE;
    switch (p.kind) {
      case 'counter':
        ctx.fillStyle = P.woodDark; ctx.fillRect(x, y, p.w * TILE, TILE - 6);
        ctx.fillStyle = P.wood; ctx.fillRect(x + 3, y + 3, p.w * TILE - 6, TILE - 14);
        break;
      case 'bar':
        ctx.fillStyle = '#5a3a28'; ctx.fillRect(x, y, p.w * TILE, TILE - 4);
        ctx.fillStyle = '#8a5a3a'; ctx.fillRect(x + 3, y + 3, p.w * TILE - 6, TILE - 12);
        break;
      case 'oven':
        ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x + 4, y, TILE - 8, TILE - 8);
        ctx.fillStyle = '#e8722a'; ctx.fillRect(x + 10, y + 8, TILE - 20, 8);
        break;
      case 'stove':
        ctx.fillStyle = '#4a4a4a'; ctx.fillRect(x + 4, y, TILE - 8, TILE - 8);
        ctx.fillStyle = '#6a6a6a'; ctx.fillRect(x + 8, y + 4, TILE - 16, TILE - 18);
        break;
      case 'shelf':
        ctx.fillStyle = P.woodDark; ctx.fillRect(x, y, TILE - 4, TILE - 8);
        ctx.fillStyle = '#8a6a4a'; ctx.fillRect(x + 3, y + 3, TILE - 10, TILE - 16);
        break;
      case 'table':
        ctx.fillStyle = P.wood; ctx.fillRect(x + 4, y + 6, TILE - 8, TILE - 18);
        ctx.fillStyle = P.woodDark; ctx.fillRect(x + 8, y + TILE - 12, TILE - 16, 6);
        break;
      case 'stool':
        ctx.fillStyle = P.woodDark; ctx.beginPath(); ctx.arc(x + TILE / 2, y + TILE / 2, 8, 0, 7); ctx.fill();
        ctx.fillStyle = P.wood; ctx.beginPath(); ctx.arc(x + TILE / 2, y + TILE / 2 - 2, 6, 0, 7); ctx.fill();
        break;
      case 'bed':
        ctx.fillStyle = '#7a8aa0'; ctx.fillRect(x + 4, y, TILE - 8, TILE * 1.4);
        ctx.fillStyle = '#e8e0d0'; ctx.fillRect(x + 8, y + 4, TILE - 16, 14);
        break;
      case 'cabinet':
        ctx.fillStyle = '#e8e0d0'; ctx.fillRect(x + 4, y, TILE - 8, TILE - 10);
        ctx.fillStyle = '#9ad0e8'; ctx.fillRect(x + 8, y + 4, TILE - 16, 6);
        break;
      case 'pedestal':
        ctx.fillStyle = P.sidewalkDk; ctx.fillRect(x + 8, y + 8, TILE - 16, TILE - 14);
        break;
      case 'pickaxe':
        ctx.fillStyle = P.woodDark; ctx.fillRect(x + 14, y - 2, 4, 18);
        ctx.fillStyle = '#8a8a92'; ctx.fillRect(x + 8, y - 6, 16, 4);
        break;
      case 'minecart':
        ctx.fillStyle = '#4a4448'; ctx.fillRect(x, y + 8, TILE, TILE - 14);
        ctx.fillStyle = '#2b2620'; ctx.beginPath(); ctx.arc(x + 8, y + TILE - 4, 4, 0, 7); ctx.arc(x + TILE - 8, y + TILE - 4, 4, 0, 7); ctx.fill();
        break;
      case 'bottle':
        ctx.fillStyle = '#5a8a5a'; ctx.fillRect(x + TILE / 2 - 3, y + 8, 6, 14);
        ctx.fillStyle = '#e8d9b8'; ctx.fillRect(x + TILE / 2 - 3, y + 6, 6, 4);
        break;
      case 'pool':
        ctx.fillStyle = '#2a5a3a'; ctx.fillRect(x, y + 4, TILE * 1.6, TILE * 0.9);
        ctx.fillStyle = '#3a7a4a'; ctx.fillRect(x + 3, y + 7, TILE * 1.6 - 6, TILE * 0.9 - 8);
        break;
      case 'juke':
        ctx.fillStyle = '#8a4a6a'; ctx.fillRect(x + 6, y - 4, TILE - 12, TILE);
        ctx.fillStyle = '#e8c04a'; ctx.beginPath(); ctx.arc(x + TILE / 2, y + 10, 7, 0, 7); ctx.fill();
        break;
      case 'note':
        ctx.fillStyle = '#f0e8c8'; ctx.fillRect(x + 8, y - 4, 14, 12);
        ctx.strokeStyle = '#8a7a5a'; ctx.strokeRect(x + 8.5, y - 3.5, 13, 11);
        break;
      case 'crate2':
        ctx.fillStyle = P.woodDark; ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 8);
        ctx.fillStyle = P.wood; ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 14);
        break;
      case 'barrel2':
        ctx.fillStyle = P.brickDark; ctx.beginPath(); ctx.ellipse(x + TILE / 2, y + TILE / 2 + 2, 9, 11, 0, 0, 7); ctx.fill();
        ctx.fillStyle = P.brick; ctx.beginPath(); ctx.ellipse(x + TILE / 2, y + TILE / 2, 8, 10, 0, 0, 7); ctx.fill();
        break;
    }
  }
  // Top T's note interaction: reading it sets a flag
  if (R.note && !player.flags['read_note']) {
    const nx = 6 * TILE + 16, ny = 3 * TILE + 16;
    if (Math.hypot(player.x - nx, player.y - ny) < 50) {
      player.flags['read_note'] = true;
      toast('The note reads: ' + R.note);
    }
  }
}

const mapC = document.getElementById('map');
const mapCtx = mapC.getContext('2d');
// The map terrain never changes — bake it to an offscreen canvas once and
// blit it per frame. Redrawing MAP_W×MAP_H rects every frame was a major
// hidden cost during combat.
let mapBake = null;
function bakeMap() {
  mapBake = document.createElement('canvas');
  mapBake.width = 220; mapBake.height = 220;
  const g = mapBake.getContext('2d');
  const s = 220 / MAP_W, sy = 220 / MAP_H;
  g.fillStyle = '#14100c'; g.fillRect(0, 0, 220, 220);
  g.globalAlpha = .8;
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const t = map[y * MAP_W + x];
    g.fillStyle =
      t === 0 || t === 1 ? '#7a7060' :
      t === 3 || t === 4 || t === 13 ? '#5a6838' :
      t === 6 ? '#4a7a9c' :
      t === 7 || t === 8 || t === 14 ? '#8a5a3a' :
      t === 9 || t === 24 ? '#3d4a24' :
      t === 25 ? '#8a7650' :
      t === 27 || t === 30 ? '#55465a' :
      t === 26 ? '#4a4448' :
      t === 34 ? '#7a5aa0' : '#6e614c';
    g.fillRect(x * s, y * sy, s + 1, sy + 1);
  }
  g.globalAlpha = 1;
}
function drawMinimap() {
  if (!mapBake) bakeMap();
  const s = 220 / MAP_W, sy = 220 / MAP_H;
  mapCtx.clearRect(0, 0, 220, 220);
  mapCtx.drawImage(mapBake, 0, 0);
  mapCtx.fillStyle = '#8be26a';
  mapCtx.fillRect(player.x / TILE * s - 2, player.y / TILE * sy - 2, 5, 5);
  mapCtx.fillStyle = '#e8c04a';
  if (!BR.active) for (const n of npcs) mapCtx.fillRect(n.fx / TILE * s - 1, n.fy / TILE * sy - 1, 3, 3);
  // Top T ping (only once the shard is held or ash is down)
  if (!franco.fled && (player.artifacts.includes('whisper_shard') || ashDefeated)) {
    mapCtx.fillStyle = '#ff6a8a';
    mapCtx.fillRect(franco.x / TILE * s - 2, franco.y / TILE * sy - 2, 5, 5);
  }
}

// ================= resize / loop =================
function resize() {
  // cap the pixel ratio at 1.5: on 4K/hi-DPI screens the full-res canvas made
  // the GPU choke whenever many effects stacked up (the "lots of FX = lag")
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  scale = Math.min(window.innerWidth / VIEW, window.innerHeight / 540) * dpr;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', resize);
resize();
window.__modStage = 'resized';
// stuck-key guard: a hitch can swallow a keyup and leave the player running
// into a wall — clear all held keys when the window loses focus/visibility
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const k in keys) keys[k] = false; });

// ================= VICTORY OVERLAY + CONFETTI =================
// #1: confetti burst, big sign, then back to the character-select screen
const vicEl = document.getElementById('victory');
const vicStats = document.getElementById('vicStats');
const vicCount = document.getElementById('vicCount');
let vicTimer = null;
const confetti = document.createElement('canvas');
confetti.id = 'confetti';
document.body.appendChild(confetti);
let confBits = [], confRun = false;

function confettiStart() {
  confetti.width = innerWidth; confetti.height = innerHeight;
  confBits = [];
  const COLORS = ['#ffe28a', '#c9862b', '#8be26a', '#e87a5a', '#5db6e5', '#a06ad8', '#ff6a8a', '#fff'];
  for (let i = 0; i < 160; i++) {
    confBits.push({
      x: Math.random() * confetti.width, y: -20 - Math.random() * confetti.height * .5,
      vx: (Math.random() - .5) * 60, vy: 90 + Math.random() * 160,
      w: 5 + Math.random() * 6, h: 8 + Math.random() * 8,
      rot: Math.random() * 7, vr: (Math.random() - .5) * 8,
      color: COLORS[(Math.random() * COLORS.length) | 0],
      sway: Math.random() * 7,
    });
  }
  if (!confRun) { confRun = true; confettiLoop(performance.now()); }
}
function confettiLoop(now) {
  const g = confetti.getContext('2d');
  g.clearRect(0, 0, confetti.width, confetti.height);
  let live = 0;
  for (const b of confBits) {
    if (b.y > confetti.height + 30) continue;
    live++;
    b.x += b.vx * .016 + Math.sin(now / 300 + b.sway) * .8;
    b.y += b.vy * .016; b.rot += b.vr * .016;
    g.save();
    g.translate(b.x, b.y); g.rotate(b.rot);
    g.fillStyle = b.color;
    g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.sin(b.rot)));
    g.restore();
  }
  if (live > 0 && confRun) requestAnimationFrame(confettiLoop);
  else { confRun = false; g.clearRect(0, 0, confetti.width, confetti.height); }
}

window.__victory = () => {
  if (vicTimer) return; // already showing
  vicStats.textContent = `${player.name || 'Top G'} — last of 12. Flawless.`;
  vicEl.classList.add('show');
  confettiStart();
  SFX.quest();
  // 5 seconds of glory, then the character-select screen takes over
  let left = 5;
  vicCount.textContent = left;
  vicTimer = setInterval(() => {
    left--;
    vicCount.textContent = left;
    if (left <= 0) { clearInterval(vicTimer); vicTimer = null; backToStartScreen(); }
  }, 1000);
};

function backToStartScreen() {
  vicEl.classList.remove('show');
  confRun = false;
  // reset match state
  started = false;
  BR.active = false; BR.phase = 'idle'; BR.fighters = []; BR.aliveCount = 12; BR.killFeed = []; BR.rank = 0; BR.spectating = false;
  lootDrops.length = 0; gunBullets = []; glBullets = []; glBlasts = []; glDrops = []; heldGL = null;
  player.hp = player.maxHp;
  // show the intro/character select again + restart the menu track
  document.getElementById('intro').style.display = 'flex';
  document.body.classList.remove('playing');
  backToMenu(); // music.js: stop game tracks, resume menu track
}

// ================= TOUCH CONTROLS (phones/tablets) =================
// left stick = move, right buttons = punch/kick/fire/ability/talk.
// enabled on any touch-capable device
(function setupTouch() {
  if (!('ontouchstart' in window) && !navigator.maxTouchPoints) return;
  document.body.classList.add('touch');
  const stick = document.getElementById('tStick'), knob = document.getElementById('tKnob');
  let sid = null, sc = { x: 0, y: 0 };
  const start = e => {
    const t = e.changedTouches[0]; sid = t.identifier;
    const r = stick.getBoundingClientRect();
    sc = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    e.preventDefault();
  };
  const move = e => {
    for (const t of e.changedTouches) {
      if (t.identifier !== sid) continue;
      let dx = t.clientX - sc.x, dy = t.clientY - sc.y;
      const d = Math.hypot(dx, dy), max = 44;
      if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      // feed the same keys object the keyboard uses
      keys['arrowup'] = dy < -12; keys['arrowdown'] = dy > 12;
      keys['arrowleft'] = dx < -12; keys['arrowright'] = dx > 12;
      e.preventDefault();
    }
  };
  const end = e => {
    for (const t of e.changedTouches) {
      if (t.identifier !== sid) continue;
      sid = null; knob.style.transform = '';
      keys['arrowup'] = keys['arrowdown'] = keys['arrowleft'] = keys['arrowright'] = false;
    }
  };
  stick.addEventListener('touchstart', start, { passive: false });
  stick.addEventListener('touchmove', move, { passive: false });
  stick.addEventListener('touchend', end); stick.addEventListener('touchcancel', end);

  const tap = (id, fn) => {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', e => { e.preventDefault(); fn(); }, { passive: false });
  };
  tap('tPunch', () => doPunch());
  tap('tKick', () => doKick());
  tap('tFire', () => { if (heldGL) fireGL(); else if (heldGun) fireGun(); });
  tap('tAbil', () => doCharAbility());
  tap('tInter', () => {
    const n = nearestNPC();
    if (n) openDialog(n); else if (nearestDoor()) enterBuilding();
  });
})();

window.__modStage = 'loop-def';
function loop(now) {
  try {
    let rawDt = (now - last) / 1000;
    last = now;
    // rubber-band guard: after a big hitch (tab switch, GC pause) skip the
    // frame entirely instead of letting the player jump 5 feet in one go
    if (rawDt > 0.25) { requestAnimationFrame(loop); return; }
    let dt = Math.min(.05, rawDt);
    dt *= (window.__timeScale || 1);  // debug slow-mo
    window.__dbg = {
      player, scale,
      loopErr: window.__loopErr || null,
    };
    window.__tele = (tx, ty) => { player.x = tx * TILE + 16; player.y = ty * TILE + 16; };
    window.__folk = folk;
    window.__kick = doKick;
    window.__punch = doPunch;
    window.__sect = {
      ashHostile: ash.hostile,
      ashDefeated,
      topTSaved: franco.saved,
      topTFled: franco.fled,
      defeatAsh,
      cultists,
    };
    window.__los = (t) => clearLine(player.x, player.y - 16, t.x, t.y - 16);
    window.__give = (light, dark) => { player.lightPts += light; player.darkPts += dark; };
    window.__inside = inside ? inside.name : null;
    window.__kick = doKick;
    window.__jojo = doJojo;
    window.__bandits = bandits;
    window.__dbg.jojoBoost = jojo ? (jojo.boost || 1) : null;
    window.__hookState = hook ? hook.state : null;
    window.__invader = roomInvader;
    window.__npcs = npcs;
    window.__ambush = roomAmbush;
    window.__clueTaken = !!(roomClue && roomClue.taken);
    window.__pending = pendingLoad;
    window.__imgs = imgs;
    window.__invAPI = { get lootDrops() { return lootDrops; }, pushDrop: d => lootDrops.push(d), GEAR, playerGear, stash: () => stash, toggleInv, equipStash, unequipSlot };
    window.__map = map; window.__fireHook = fireHook; window.__hook = () => hook;
    window.__sprite = (moving) => spriteFor('player', player.facing, moving, player.walkT);
    window.__gunState = () => ({ held: heldGun ? { id: heldGun.gun.id, ammo: heldGun.ammo } : null, bullets: gunBullets.length });
    window.__GUNS = () => GUNS;
    window.__FX = FX;
    window.__brSkip = () => { BR.graceT = 0.01; };
    // BR testing helpers: drop fighters next to the player, hurt them, or
    // simulate a full AI-vs-AI kill to watch the feed/counter move
    window.__brTest = (n = 1) => {
      if (!BR.active) brStartRoyale();
      BR.graceT = 0.01; BR.phase = 'fight';
      const names = ['TESTA', 'TESTB', 'TESTC', 'TESTD', 'TESTE'];
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const f = brMkFighter({ name: names[i % names.length], color: '#ff6a6a', x: player.x + Math.cos(a) * 90, y: player.y + Math.sin(a) * 90, level: 1 });
        BR.fighters.push(f);
      }
      BR.aliveCount = 1 + BR.fighters.filter(f => f.alive).length; // player + living AI
      return BR.fighters.length;
    };
    window.__brHurt = (idx = 0, dmg = 150) => {
      const alive = BR.fighters.filter(f => f.alive);
      const f = alive[idx];
      if (f) { f.hp -= dmg; f.hitFlash = .3; if (f.hp <= 0) brCheckPlayerKillAI(f); }
      return f ? f.hp : null;
    };
    window.__brFighterNear = () => {
      const alive = BR.fighters.filter(f => f.alive);
      let best = null, bd = 1e9;
      for (const f of alive) { const d = Math.hypot(f.x - player.x, f.y - player.y); if (d < bd) { bd = d; best = f; } }
      return best ? { name: best.name, hp: Math.round(best.hp), dist: Math.round(bd) } : null;
    };
    window.__BR = BR; window.__brApi = brApi;
    window.__glInfo = () => ({ onGround: glDrops.length, held: !!heldGL, nextIn: Math.round(glSpawnT * 10) / 10, flying: glBullets.length });
    window.__gainXp = gainKillXP;   // test hook: force a level-up
    window.__dbg.buildings = buildings;
    if (started) { updateAmbient(dt); update(dt); draw(); }
  } catch (err) {
    window.__loopErr = (window.__loopErr || '') + String(err && err.stack || err) + '\n';
  }
  requestAnimationFrame(loop);
}
window.__modStage = 'loop-scheduled';
requestAnimationFrame(loop);
