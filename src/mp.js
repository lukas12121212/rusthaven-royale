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
let cancelled = false;   // user pressed ✖ cancel — the onclose handler must NOT auto-reconnect
const remotes = new Map();   // id -> {name, cls, x, y, hp, facing, moving, kills, lastSeen}
let onEvent = null;          // callback into main.js
let snapAccum = 0;
let hbAccum = 0;
let gen = 0;                 // connection generation: stale sockets go silent
let queued = false;          // am I currently holding a queue slot?

// persistent per-browser identity so the server can kill ghosts of a
// reconnecting tab (refresh / cancel / requeue) instead of counting it twice
const PID_KEY = 'rusthaven_pid';
let myPid = null;
try {
  myPid = localStorage.getItem(PID_KEY);
  if (!myPid) { myPid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(PID_KEY, myPid); }
} catch (e) { myPid = 'anon' + Math.random().toString(36).slice(2); }

export function mpIsQueued() { return queued; }
export function mpGetPid() { return myPid; }

export function mpActive() { return mpReady; }
export function getRemotes() { return [...remotes.values()]; }
export function myMpId() { return myId; }

export function connectMp(cls, name, cb, size = 6, coop = false) {
  // ONE QUEUE AT A TIME: joining a new lobby while queued is refused at the
  // client — cancel first (✖ cancel queue), then queue for something else
  if (queued) { if (cb) cb({ t: 'alreadyQueued' }); return; }
  cancelled = false;   // fresh queue attempt — re-enable auto-reconnect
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
  const myGen = ++gen;   // any socket from an older generation is obsolete
  try { ws = new WebSocket(MP_SERVERS[idx] + '/ws'); } catch (e) { return tryConnect(cls, name, idx + 1); }
  ws.onopen = () => {
    if (myGen !== gen) return;
    ws.send(JSON.stringify({ t: 'hello', cls, name, size: wantSize, coop: wantCoop, pid: myPid }));
    mpReady = true;
    queued = true;
  };
  ws.onmessage = ev => {
    if (myGen !== gen) return;  // ghost from a cancelled/replaced lobby: ignore
    const m = JSON.parse(ev.data);
    switch (m.t) {
      case 'queued': if (onEvent) onEvent(m); break;
      case 'start':
        myId = m.yourId;
        queued = false;   // left the queue — we are in a match now
        remotes.clear();
        // GHOST SHIELD: never render a fighter that carries MY persistent pid —
        // a raced reconnect can put a ghost of myself in my own roster
        for (const p of m.players) if (p.id !== myId && p.pid !== myPid) remotes.set(p.id, p);
        if (onEvent) onEvent(m);
        break;
      case 'snap':
        for (const p of m.players) {
          if (p.id === myId || p.pid === myPid) continue; // self or self-ghost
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
  ws.onclose = () => {
    if (myGen !== gen) return;  // a cancelled/replaced connection must NOT reconnect
    mpReady = false; queued = false;
    if (cancelled) return;   // user cancelled — stay out of the queue
    if (onEvent) onEvent({ t: 'dropped' }); setTimeout(() => tryConnect(cls, name, idx), 2000);
  };
  ws.onerror = () => { if (myGen === gen && !mpReady) tryConnect(cls, name, idx + 1); };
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
  // heartbeat while queueing: proves the tab is alive so the server never
  // keeps a dead slot (ghost players that "queue like you" and follow you)
  if (queued) {
    hbAccum += dt;
    if (hbAccum > 5) { hbAccum = 0; try { ws.send(JSON.stringify({ t: 'ping' })); } catch (e) {} }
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
  cancelled = true;   // block the onclose auto-reconnect: it used to silently
                      // re-queue you 2s after cancelling (the ghost-queue bug)
  if (mpReady && ws) { try { ws.send(JSON.stringify({ t: 'cancel' })); } catch (e) {} }
  mpReady = false;
  queued = false;
  try { ws && ws.close(); } catch (e) {}
  ws = null;
}
export function mpResize(cls, name, size, coop) {
  // resize = cancel + requeue at the new size (leave old lobby fully first)
  mpCancel();
  setTimeout(() => connectMp(cls, name, onEvent, size, coop), 600);
}
export function mpSendShot(x, y, vx, vy, dmg) { if (mpReady) ws.send(JSON.stringify({ t: 'gunshot', x, y, vx, vy, dmg })); }
export function mpSendGrenade(x, y, vx, vy, dmg) { if (mpReady) ws.send(JSON.stringify({ t: 'grenade', x, y, vx, vy, dmg })); }
export function mpSendHit(targetId, dmg) { if (mpReady) ws.send(JSON.stringify({ t: 'hit', target: targetId, dmg })); }
