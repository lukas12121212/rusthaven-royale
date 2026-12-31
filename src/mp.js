// ============================================================
// mp.js — multiplayer client: matchmaking queue + state sync
// Connects to the WebSocket server (Render in prod, localhost in dev),
// sends the player state at 20Hz, applies remote players as fighters.
// ============================================================

const MP_SERVERS = [
  // tried in order; first that answers wins (dev + prod)
  (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'ws://localhost:8080'
    : 'wss://rusthaven-royale.onrender.com',
  'wss://rusthaven-royale.onrender.com',
];

let ws = null, myId = null, mpReady = false;
const remotes = new Map();   // id -> {name, cls, x, y, hp, facing, moving, kills, lastSeen}
let onEvent = null;          // callback into main.js
let snapAccum = 0;

export function mpActive() { return mpReady; }
export function getRemotes() { return [...remotes.values()]; }
export function myMpId() { return myId; }

export function connectMp(cls, name, cb, size = 6, coop = false) {
  onEvent = cb;
  wantSize = size;
  wantCoop = coop;
  tryConnect(cls, name, 0);
}
let wantSize = 6;
let wantCoop = false;

function tryConnect(cls, name, idx) {
  if (idx >= MP_SERVERS.length) {
    if (onEvent) onEvent({ t: 'offline' });
    return;
  }
  try { ws = new WebSocket(MP_SERVERS[idx] + '/ws'); } catch (e) { return tryConnect(cls, name, idx + 1); }
  ws.onopen = () => {
    ws.send(JSON.stringify({ t: 'hello', cls, name, size: wantSize, coop: wantCoop }));
    mpReady = true;
  };
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    switch (m.t) {
      case 'queued': if (onEvent) onEvent(m); break;
      case 'start':
        myId = m.yourId;
        remotes.clear();
        for (const p of m.players) if (p.id !== myId) remotes.set(p.id, p);
        if (onEvent) onEvent(m);
        break;
      case 'snap':
        for (const p of m.players) {
          if (p.id === myId) continue;
          const r = remotes.get(p.id) || {};
          Object.assign(r, p, { lastSeen: performance.now() });
          remotes.set(p.id, r);
        }
        break;
      case 'shot': case 'nade': case 'kill': case 'hurt': case 'leave':
        if (onEvent) onEvent(m);
        break;
    }
  };
  ws.onclose = () => { mpReady = false; if (onEvent) onEvent({ t: 'dropped' }); setTimeout(() => tryConnect(cls, name, idx), 2000); };
  ws.onerror = () => { if (!mpReady) tryConnect(cls, name, idx + 1); };
}

// called from the game loop every frame: push my state, interpolate remotes
export function mpUpdate(dt, me) {
  if (!mpReady || !ws) return;
  // send my state at ~20Hz
  snapAccum += dt;
  if (snapAccum > 0.05) {
    snapAccum = 0;
    ws.send(JSON.stringify({ t: 'state', x: me.x, y: me.y, hp: me.hp, facing: me.facing, moving: me.moving, alive: me.hp > 0, kills: me.brKills || 0 }));
  }
  // interpolate remote players toward their latest snapshot
  for (const r of remotes.values()) {
    if (r.tx != null) {
      r.x += (r.tx - r.x) * Math.min(1, dt * 12);
      r.y += (r.ty - r.y) * Math.min(1, dt * 12);
    }
  }
}
// cancel + resize support (resize = cancel + requeue at the new size)
export function mpCancel() {
  if (mpReady && ws) ws.send(JSON.stringify({ t: 'cancel' }));
  mpReady = false;
  try { ws && ws.close(); } catch (e) {}
  ws = null;
}
export function mpResize(cls, name, size, coop) {
  // requeue: cancel the old slot, reconnect fresh at the new size
  mpCancel();
  setTimeout(() => connectMp(cls, name, onEvent, size, coop), 300);
}
export function mpSendShot(x, y, vx, vy, dmg) { if (mpReady) ws.send(JSON.stringify({ t: 'gunshot', x, y, vx, vy, dmg })); }
export function mpSendGrenade(x, y, vx, vy, dmg) { if (mpReady) ws.send(JSON.stringify({ t: 'grenade', x, y, vx, vy, dmg })); }
export function mpSendHit(targetId, dmg) { if (mpReady) ws.send(JSON.stringify({ t: 'hit', target: targetId, dmg })); }
