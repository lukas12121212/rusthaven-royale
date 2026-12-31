// SoundCloud music controller — two players:
//  - menu player: single track, plays on the intro screen
//  - game player: shuffled rotation of the game tracks, plays during the match
const SC_API = 'https://w.soundcloud.com/player/?url=';

const MENU_TRACK =
  'https://soundcloud.com/achtball_official/laidbackluke-1000bpm-achtballsremix';

const GAME_TRACKS = [
  'https://soundcloud.com/achtball_official/flashbacks',
  'https://soundcloud.com/achtball_official/divide-conquer',
  'https://soundcloud.com/achtball_official/housewife-remix-contest-2025',
  'https://soundcloud.com/achtball_official/achtball-our-lungs',
];

const P_OPTS =
  '&color=%23c9862b&auto_play=true&hide_related=true&show_comments=false' +
  '&show_user=false&show_reposts=false&visual=false';

function playerUrl(track) {
  return SC_API + encodeURIComponent(track) + P_OPTS;
}

let menuW = null, gameW = null;
let menuIframe = null, gameIframe = null;
let gameOrder = [], gameIdx = 0;
let lastGameFirst = null; // opener of the previous shuffle — never repeat it
let mode = 'off'; // off | menu | game
let on = false;   // master switch (music button)
let volume = 30;      // keep it background-level so it doesn't drown the game sounds
let gameVolume = 20;  // in-match: even quieter so punches/shouts stay audible

function applyVolume() {
  const v = mode === 'game' ? gameVolume : volume;
  for (const w of [menuW, gameW]) {
    if (w) { try { w.setVolume(v); } catch (e) { } }
  }
}

// the widget sometimes ignores setVolume right after creation/play — retry a
// few times until it sticks
function setVolumeSticky(w, v) {
  if (!w) return;
  let tries = 0;
  const tick = () => {
    try { w.setVolume(v); w.getVolume?.(cur => { if (cur !== v && tries++ < 5) setTimeout(tick, 500); }); }
    catch (e) { }
  };
  tick();
  setTimeout(tick, 600); setTimeout(tick, 1500); setTimeout(tick, 3000);
}

function mkWidget(iframe) {
  if (window.SC && window.SC.Widget) return window.SC.Widget(iframe);
  return null;
}

function ensureMenuPlayer() {
  if (menuIframe) return;
  menuIframe = document.createElement('iframe');
  menuIframe.id = 'menuMusic';
  menuIframe.width = '300'; menuIframe.height = '166';
  menuIframe.scrolling = 'no'; menuIframe.frameBorder = 'no';
  menuIframe.allow = 'autoplay';
  menuIframe.style.cssText =
    'position:fixed;bottom:52px;left:12px;z-index:19;display:none;border-radius:12px;overflow:hidden;box-shadow:0 6px 24px #000a';
  menuIframe.src = playerUrl(MENU_TRACK);
  document.body.appendChild(menuIframe);
}

function ensureGamePlayer() {
  if (gameIframe) return;
  // shuffle once per match, then advance through the list on track end.
  // avoid repeating the last track of the previous session as the opener:
  // Fisher-Yates reshuffles until the first pick differs from lastFirst
  gameOrder = GAME_TRACKS.slice();
  for (let i = gameOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [gameOrder[i], gameOrder[j]] = [gameOrder[j], gameOrder[i]];
  }
  if (gameOrder.length > 1 && lastGameFirst && gameOrder[0] === lastGameFirst) {
    [gameOrder[0], gameOrder[gameOrder.length - 1]] = [gameOrder[gameOrder.length - 1], gameOrder[0]];
  }
  lastGameFirst = gameOrder[0];
  gameIdx = 0;
  gameIframe = document.createElement('iframe');
  gameIframe.id = 'gameMusic';
  gameIframe.width = '300'; gameIframe.height = '166';
  gameIframe.scrolling = 'no'; gameIframe.frameBorder = 'no';
  gameIframe.allow = 'autoplay';
  gameIframe.style.cssText =
    'position:fixed;bottom:52px;left:12px;z-index:19;display:none;border-radius:12px;overflow:hidden;box-shadow:0 6px 24px #000a';
  gameIframe.src = playerUrl(gameOrder[0]);
  document.body.appendChild(gameIframe);
  gameW = mkWidget(gameIframe);
  // when a track finishes, load the next one into the same player
  try {
    gameW.bind(window.SC.Widget.Events.FINISH, advanceGameTrack);
  } catch (e) { }
}

function advanceGameTrack() {
  if (mode !== 'game') return;
  gameIdx = (gameIdx + 1) % gameOrder.length;
  try {
    gameW.load(playerUrl(gameOrder[gameIdx]), { auto_play: true });
    // load() resets the widget: re-apply volume once it's ready
    gameW.bind(window.SC.Widget.Events.READY, () => {
      try { gameW.setVolume(gameVolume); } catch (e) { }
      setVolumeSticky(gameW, gameVolume);
    });
  } catch (e) {
    gameIframe.src = playerUrl(gameOrder[gameIdx]); // fallback
  }
}

export function startMenuMusic() {
  // must be called from a user gesture (keydown/click) or the browser blocks autoplay
  on = true;
  if (mode === 'menu') return;
  mode = 'menu';
  ensureMenuPlayer();
  menuIframe.style.display = 'block';
  menuIframe.style.left = '12px';
  if (nowEl) nowEl.style.display = 'none';
  if (!menuW) menuW = mkWidget(menuIframe);
  if (menuW) { try { menuW.setVolume(volume); menuW.play(); } catch (e) { } }
  setVolumeSticky(menuW, volume);
  updateBtn();
}

export function startGameMusic() {
  if (mode === 'game') return;
  mode = 'game';
  // switch players: stop menu, start shuffled game rotation
  if (menuW) { try { menuW.pause(); } catch (e) { } }
  if (menuIframe) menuIframe.style.display = 'none';
  ensureGamePlayer();
  // in-game: park the widget offscreen (keeps playing) and show a slim
  // "artist — track" label instead of the big embed
  gameIframe.style.left = '-1200px';
  ensureNowEl();
  gameW = mkWidget(gameIframe);
  if (gameW) {
    try {
      gameW.setVolume(gameVolume); gameW.play();
      gameW.bind(window.SC.Widget.Events.READY, () => readTrack(gameW));
      gameW.bind(window.SC.Widget.Events.PLAY, () => readTrack(gameW));
    } catch (e) { }
  }
  setVolumeSticky(gameW, gameVolume);
  startTrackPolling();
  updateBtn();
}

export function backToMenu() {
  if (mode === 'menu') return;
  mode = 'menu';
  if (gameW) { try { gameW.pause(); } catch (e) { } }
  if (gameIframe) gameIframe.remove();
  if (nowEl) nowEl.style.display = 'none';
  stopTrackPolling();
  gameW = null; gameIframe = null; // fresh shuffle next match
  if (on) { ensureMenuPlayer(); menuIframe.style.display = 'block'; }
  if (menuW) { try { menuW.play(); } catch (e) { } }
  updateBtn();
}

export function toggleMusic() {
  on = !on;
  const w = mode === 'game' ? gameW : menuW;
  if (w) { try { on ? w.play() : w.pause(); } catch (e) { } }
  if (on && !w) { // first enable — load the right player
    if (mode === 'game') { ensureGamePlayer(); gameW = mkWidget(gameIframe); gameIframe.style.display = 'block'; }
    else { ensureMenuPlayer(); menuW = mkWidget(menuIframe); menuIframe.style.display = 'block'; }
    const nw = mode === 'game' ? gameW : menuW;
    if (nw) { try { nw.play(); } catch (e) { } }
  }
  if (!on) {
    if (menuIframe) menuIframe.style.display = 'none';
    if (gameIframe) gameIframe.style.display = 'none';
  } else {
    if (menuIframe) menuIframe.style.display = mode === 'menu' ? 'block' : 'none';
    if (gameIframe) gameIframe.style.display = mode === 'game' ? 'block' : 'none';
  }
  updateBtn();
}

export function nextTrack() {
  if (mode === 'game' && gameW && gameOrder.length) {
    advanceGameTrack();
    return;
  }
  const w = menuW;
  if (w) { try { w.next(); if (on) w.play(); } catch (e) { } }
}

export function volumeUp() {
  if (mode === 'game') gameVolume = Math.min(100, gameVolume + 10);
  else volume = Math.min(100, volume + 10);
  applyVolume();
  updateBtn();
}

export function volumeDown() {
  if (mode === 'game') gameVolume = Math.max(0, gameVolume - 10);
  else volume = Math.max(0, volume - 10);
  applyVolume();
  updateBtn();
}

// ---- now-playing label (visible in the corner while the widget is hidden) ----
let nowEl = null, pollTimer = null;
function ensureNowEl() {
  if (nowEl) return;
  nowEl = document.createElement('div');
  nowEl.id = 'nowPlaying';
  nowEl.style.cssText =
    'position:fixed;bottom:46px;left:12px;z-index:21;color:#ffe28a;font-size:12px;' +
    'text-shadow:1px 1px 0 #000;background:rgba(20,14,8,.8);border:1px solid #6a5535;' +
    'border-radius:8px;padding:6px 12px;display:none;max-width:320px;white-space:nowrap;' +
    'overflow:hidden;text-overflow:ellipsis;font-family:Consolas,monospace';
  document.body.appendChild(nowEl);
}
function readTrack(w) {
  if (!w || !w.getCurrentSound) return;
  try {
    w.getCurrentSound(s => {
      if (!s || !nowEl) return;
      const title = s.title || '';
      const artist = (s.user && s.user.username) || '';
      nowEl.textContent = `🎵 ${artist} — ${title}`;
      nowEl.style.display = 'block';
    });
  } catch (e) { }
}
function startTrackPolling() {
  stopTrackPolling();
  pollTimer = setInterval(() => {
    if (mode === 'game' && on) readTrack(gameW);
    else if (mode === 'menu') readTrack(menuW);
  }, 4000);
}
function stopTrackPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

function updateBtn() {
  const btn = document.getElementById('musicBtn');
  const v = mode === 'game' ? gameVolume : volume;
  if (btn) btn.textContent = on ? `🎵 MUSIC: on (${v}%)` : '🎵 MUSIC: off';
}

// stop the music when the page is hidden or closed — the SoundCloud iframes
// keep playing in the background otherwise. HARDEST approach: on pagehide/
// beforeunload we REMOVE the iframes from the DOM entirely — a removed iframe
// cannot play, period. On tab-switch (visibilitychange) we just pause, and
// resume when you come back.
let wasOnBeforeHide = false;
function killPlayers() {
  const w = mode === 'game' ? gameW : menuW;
  if (w) { try { w.pause(); } catch (e) { } }
  // nuke both iframes — belt and suspenders
  for (const f of [menuIframe, gameIframe]) {
    if (f && f.parentNode) f.parentNode.removeChild(f);
  }
  menuIframe = null; gameIframe = null; menuW = null; gameW = null;
  on = false;
  mode = 'off';
  updateBtn();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    wasOnBeforeHide = on;
    const w = mode === 'game' ? gameW : menuW;
    if (w) { try { w.pause(); } catch (e) { } }
  } else if (wasOnBeforeHide && on) {
    const w = mode === 'game' ? gameW : menuW;
    if (w) { try { w.play(); } catch (e) { } }
  }
});
addEventListener('pagehide', killPlayers);
addEventListener('beforeunload', killPlayers);
