// ============================================================
// server.js — Drovik Kings multiplayer server
// WebSocket relay: matches, matchmaking queue, 12 slots.
// Run: node server.cjs  (PORT env, default 8080)
// ============================================================
const http = require('http');
const crypto = require('crypto');

const PORT = process.env.PORT || 8080;
const MAX_PLAYERS = 12;
const LOBBY_WAIT_MS = 6000;    // start when queue has >=2 players after 6s
const TICK_MS = 50;            // 20 snapshots/s

// ---- state ----
let nextId = 1;
const players = new Map();   // id -> {id, ws, x, y, hp, facing, moving, cls, name, alive, matchId, kills}
const queue = [];            // ids waiting for a match
const matches = new Map();   // matchId -> {players:Set, startedAt, state}

// ---- http: health endpoint so Render can ping ----
const server = http.createServer((req, res) => {
  // CORS: the game on GitHub Pages fetches /health from this origin
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (req.url === '/health') {
    const now = Date.now();
    const lobbyCounts = {};
    for (const id of queue) {
      const q = players.get(id); if (!q) continue;
      const key = `${q.wantSize}${q.coop ? 'coop' : 'pvp'}`;
      lobbyCounts[key] = (lobbyCounts[key] || 0) + 1;
    }
    // live-match list for the lobby panel on the start screen:
    // player count, alive count, match age — stale/empty ones are pruned
    const live = [];
    for (const [matchId, m] of matches) {
      const roster = [...m.players].map(id => players.get(id)).filter(Boolean);
      const alive = roster.filter(p => p.hp > 0).length;
      if (!roster.length || (now - m.startedAt > 30 * 60000)) { matches.delete(matchId); continue; }
      const names = roster.filter(p => p.hp > 0).slice(0, 6).map(p => p.name);
      const kls = ['echo', 'magnet', 'dash'];
      const rosterList = roster.slice(0, 8).map(p => ({ name: p.name, cls: kls.includes(p.cls) ? p.cls : 'echo', alive: p.hp > 0 }));
      live.push({ id: matchId.slice(-4), players: roster.length, alive, age: Math.round((now - m.startedAt) / 1000), names, roster: rosterList });
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, players: players.size, matches: matches.size, lobbies: lobbyCounts, live }));
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Drovik Kings multiplayer server');
});

// ---- websocket (no deps: minimal RFC6455 impl) ----
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
server.on('upgrade', (req, socket) => {
  // Render's proxy 301s bare upgrades on '/'; use the dedicated /ws path
  const url = req.url.split('?')[0];
  if (url !== '/ws' && url !== '/ws/') {
    // still accept root for older clients, but send a proper handshake
    try {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
    } catch (e) {}
    return;
  }
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );
  socket.setNoDelay(true);
  const player = {
    id: nextId++, ws: socket, name: 'Player', cls: 'echo',
    x: 50 * 32, y: 33 * 32, hp: 100, facing: 'down', moving: false,
    alive: true, matchId: null, kills: 0, buf: Buffer.alloc(0),
    pid: null, lastSeen: Date.now(),
  };
  players.set(player.id, player);

  socket.on('data', chunk => {
    player.lastSeen = Date.now();
    player.buf = Buffer.concat([player.buf, chunk]);
    let frame;
    while ((frame = readFrame(player.buf))) {
      if (frame.op === 0x8) { socket.destroy(); return; }         // close
      if (frame.op === 0x9) sendFrame(socket, 0xA, frame.payload); // ping->pong
      if (frame.op === 0x1) {
        try { handleMessage(player, JSON.parse(frame.payload.toString())); }
        catch (e) { /* ignore malformed */ }
      }
      player.buf = player.buf.slice(frame.total);
    }
  });

  socket.on('close', () => {
    // tell everyone this player left
    if (player.matchId) {
      const m = matches.get(player.matchId);
      if (m) m.players.delete(player.id);
    }
    const qi = queue.indexOf(player.id);
    if (qi >= 0) queue.splice(qi, 1);
    players.delete(player.id);
    broadcast({ t: 'leave', id: player.id });
  });
});

// ---- minimal websocket frame reader/writer ----
function readFrame(buf) {
  if (buf.length < 2) return null;
  const op = buf[0] & 0x0f;
  const masked = (buf[1] & 0x80) !== 0;
  let len = buf[1] & 0x7f, off = 2;
  if (len === 126) { if (buf.length < 4) return null; len = buf.readUInt16BE(2); off = 4; }
  else if (len === 127) { if (buf.length < 10) return null; len = Number(buf.readBigUInt64BE(2)); off = 10; }
  if (buf.length < off + len + (masked ? 4 : 0)) return null;
  let payload;
  if (masked) {
    const mask = buf.slice(off, off + 4);
    payload = buf.slice(off + 4, off + 4 + len);
    for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
  } else payload = buf.slice(off, off + len);
  return { op, payload, total: off + (masked ? 4 : 0) + len };
}
function sendFrame(socket, op, payload) {
  if (socket.destroyed) return;
  const len = payload.length;
  let header;
  if (len < 126) header = Buffer.from([0x80 | op, len]);
  else if (len < 65536) { header = Buffer.alloc(4); header[0] = 0x80 | op; header[1] = 126; header.writeUInt16BE(len, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x80 | op; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2); }
  try { socket.write(Buffer.concat([header, payload])); } catch (e) { }
}
function send(ws, obj) { sendFrame(ws, 0x1, Buffer.from(JSON.stringify(obj))); }
function broadcast(obj) { const s = Buffer.from(JSON.stringify(obj)); for (const p of players.values()) sendFrame(p.ws, 0x1, s); }
function sendToMatch(matchId, obj) {
  const m = matches.get(matchId); if (!m) return;
  const s = Buffer.from(JSON.stringify(obj));
  for (const id of m.players) { const p = players.get(id); if (p) sendFrame(p.ws, 0x1, s); }
}

// ---- message handling ----
function handleMessage(p, m) {
  switch (m.t) {
    case 'hello': {
      p.name = (m.name || 'Player').slice(0, 12);
      p.cls = ['echo', 'magnet', 'dash'].includes(m.cls) ? m.cls : 'echo';
      p.wantSize = Math.max(2, Math.min(MAX_PLAYERS, +m.size || 6));
      p.coop = !!m.coop;   // co-op queue: teammates grouped together
      p.lastSeen = Date.now();
      // IDENTITY DEDUPE: a page reconnect (cancel → requeue, resize, refresh)
      // keeps the same client pid — kill every ghost of that pid so a lobby
      // never counts the same human twice. This was the "instant start with
      // a fake full lobby" bug.
      p.pid = String(m.pid || p.id);
      for (const o of [...players.values()]) {
        if (o === p || o.pid !== p.pid) continue;
        const qi = queue.indexOf(o.id); if (qi >= 0) queue.splice(qi, 1);
        if (o.matchId) { const om = matches.get(o.matchId); if (om) om.players.delete(o.id); }
        try { o.ws.destroy(); } catch (e) {}
        players.delete(o.id);
      }
      // join the matchmaking queue — matches group players by wanted size,
      // a lobby fills with anyone willing (their lobby size may be adjusted up)
      p.joinT = Date.now();
      // DEDUPE: a player clicking 🌐 twice (or reconnecting) must not enter
      // the queue twice — that spawned phantom slots and split lobbies
      const existing = queue.indexOf(p.id);
      if (existing >= 0) queue.splice(existing, 1);
      queue.push(p.id);
      send(p.ws, { t: 'queued', pos: queue.length, size: p.wantSize, need: Math.max(1, p.wantSize - queue.length) });
      break;
    }
    case 'cancel': {
      p.lastSeen = Date.now();
      // leave the queue — clears the slot so a lobby resize doesn't ghost
      const qi = queue.indexOf(p.id);
      if (qi >= 0) queue.splice(qi, 1);
      send(p.ws, { t: 'cancelled' });
      break;
    }
    case 'ping':
      // heartbeat from a queued client — proves this tab is still alive
      p.lastSeen = Date.now();
      break;
    case 'state':
      // authoritative-ish client state (like many indie games): trust x/y/hp
      p.lastSeen = Date.now();
      p.x = +m.x || p.x; p.y = +m.y || p.y; p.hp = +m.hp;
      p.facing = m.facing || p.facing; p.moving = !!m.moving;
      if (m.alive === false && p.alive) { p.alive = false; }
      if (m.alive === true) p.alive = true;
      if (m.kills != null) p.kills = m.kills;
      break;
    case 'hit':
      // player reports hitting another player: apply damage server-side
      // 30s grace: no damage until the match is 30s old (looting phase)
      const match = matches.get(p.matchId);
      if (match && (Date.now() - match.startedAt) < 30000) break;
      const target = players.get(m.target);
      if (target && target.alive && p.matchId === target.matchId) {
        target.hp -= (m.dmg || 10);
        send(target.ws, { t: 'hurt', dmg: m.dmg || 10, by: p.id, byName: p.name });
        if (target.hp <= 0) {
          target.alive = false;
          p.kills = (p.kills || 0) + 1;
          sendToMatch(p.matchId, { t: 'kill', victim: target.id, victimName: target.name, by: p.id, byName: p.name });
        }
      }
      break;
    case 'gunshot':
      // relay bullet spawns so everyone renders them
      if (p.matchId) sendToMatch(p.matchId, { t: 'shot', id: p.id, x: m.x, y: m.y, vx: m.vx, vy: m.vy, dmg: m.dmg || 9 });
      break;
    case 'grenade':
      if (p.matchId) sendToMatch(p.matchId, { t: 'nade', id: p.id, x: m.x, y: m.y, vx: m.vx, vy: m.vy, dmg: m.dmg || 55 });
      break;
  }
}

// ---- matchmaking: multiple PARALLEL lobbies ----
// Every distinct (size, coop) combination forms its own lobby — several
// matches can run at once, and late joiners fill whichever lobby fits.
// A lobby starts when: its OWN group reaches its OWN size, or after 25s (min 2).
// (The old logic only honored the FIRST waiter's size — picking "2" behind a
// "6" queuer meant you waited for HIS lobby. That was the bug.)
setInterval(() => {
  const now = Date.now();
  // drop stale entries: gone without a close frame, socket dead, or no
  // heartbeat for 25s — dead tabs must never hold a queue slot (ghost
  // players that "queue like you" and then follow you in-game)
  for (let i = queue.length - 1; i >= 0; i--) {
    const q = players.get(queue[i]);
    if (!q || q.ws.destroyed || now - (q.lastSeen || 0) > 25000) queue.splice(i, 1);
  }
  if (!queue.length) return;

  // GHOST SHIELD: the same human can briefly hold several queue slots (cancel
  // → requeue races). Only the NEWEST connection per pid may queue — an older
  // ghost of the same pid is skipped, so a lobby can never match you WITH
  // yourself (the "two Top Gs standing in the match" bug).
  const newestByPid = new Map();
  for (const id of queue) {
    const q = players.get(id); if (!q) continue;
    const prev = newestByPid.get(q.pid);
    if (!prev || (players.get(prev)?.joinT || 0) < (q.joinT || 0)) newestByPid.set(q.pid, id);
  }
  // group the queue into lobbies by (size, coop)
  const lobbies = new Map(); // key -> [ids]
  for (const id of queue) {
    const q = players.get(id); if (!q) continue;
    if (newestByPid.get(q.pid) !== id) continue; // older ghost of the same human
    const key = `${q.wantSize}:${q.coop ? 'coop' : 'pvp'}`;
    if (!lobbies.has(key)) lobbies.set(key, []);
    lobbies.get(key).push(id);
  }

  const started = [];
  for (const [key, ids] of lobbies) {
    const [szStr, mode] = key.split(':');
    const size = parseInt(szStr, 10);
    // a lobby starts when it reaches its OWN size, or its oldest member
    // waited 25s and there are at least 2 — no cross-lobby blocking
    const oldest = Math.min(...ids.map(id => players.get(id)?.joinT || now));
    const aged = ids.length >= 2 && (now - oldest > 25000);
    if (ids.length >= size || aged) {
      const take = Math.min(ids.length >= size ? size : ids.length, MAX_PLAYERS);
      const rosterIds = ids.slice(0, take);
      for (const id of rosterIds) { const qi = queue.indexOf(id); if (qi >= 0) queue.splice(qi, 1); }
      started.push([rosterIds, mode === 'coop']);
    }
  }

  for (const [rosterIds, coop] of started) {
    const matchId = 'm' + Date.now() + Math.floor(Math.random() * 999);
    const roster = new Set(rosterIds);
    matches.set(matchId, { players: roster, startedAt: now, state: 'live' });
    let i = 0;
    for (const id of roster) {
      const p = players.get(id);
      if (!p) continue;
      const a = (i / roster.size) * Math.PI * 2;
      p.x = Math.round(50 * 32 + Math.cos(a) * 260); p.y = Math.round(33 * 32 + Math.sin(a) * 200);
      p.hp = 100; p.alive = true; p.matchId = matchId;
      send(p.ws, { t: 'start', matchId, yourId: p.id, cls: p.cls, name: p.name, coop,
        players: [...roster].map(oid => { const o = players.get(oid); return { id: o.id, pid: o.pid, name: o.name, cls: o.cls, x: o.x, y: o.y, coop }; }) });
      i++;
    }
  }

  // queue position updates per lobby
  for (const [key, ids] of lobbies) {
    const [szStr, mode] = key.split(':');
    const size = parseInt(szStr, 10);
    ids.forEach((id, idx) => {
      const p = players.get(id); if (!p) return;
      if (started.some(([rids]) => rids.includes(id))) return;
      send(p.ws, { t: 'queued', pos: idx + 1, size, need: Math.max(0, size - ids.length) });
    });
  }
}, 1000);

// ---- snapshot loop: everyone in a match gets everyone else's state ----
setInterval(() => {
  const byMatch = new Map();
  for (const p of players.values()) {
    if (!p.matchId || !p.alive && p.hp <= 0) continue;
    if (!byMatch.has(p.matchId)) byMatch.set(p.matchId, []);
    byMatch.get(p.matchId).push({ id: p.id, pid: p.pid, name: p.name, cls: p.cls, x: Math.round(p.x), y: Math.round(p.y), hp: Math.round(p.hp), facing: p.facing, moving: p.moving, kills: p.kills || 0 });
  }
  for (const [matchId, list] of byMatch) {
    // include dead players as spectators count
    sendToMatch(matchId, { t: 'snap', players: list, alive: list.filter(p => p.hp > 0).length });
  }
}, TICK_MS);

server.listen(PORT, () => console.log(`Drovik Kings server on :${PORT}`));
