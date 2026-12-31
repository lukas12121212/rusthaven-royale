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
let mode = 'off'; // off | menu | game
let on = false;   // master switch (music button)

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
  menuIframe.src = playerUrl([MENU_TRACK]);
  document.body.appendChild(menuIframe);
}

function ensureGamePlayer() {
  if (gameIframe) return;
  // shuffle once per match, then advance through the list on track end
  gameOrder = GAME_TRACKS.slice();
  for (let i = gameOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [gameOrder[i], gameOrder[j]] = [gameOrder[j], gameOrder[i]];
  }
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
  if (!menuW) menuW = mkWidget(menuIframe);
  if (menuW) { try { menuW.play(); } catch (e) { } }
  updateBtn();
}

export function startGameMusic() {
  if (mode === 'game') return;
  mode = 'game';
  // switch players: stop menu, start shuffled game rotation
  if (menuW) { try { menuW.pause(); } catch (e) { } }
  if (menuIframe) menuIframe.style.display = 'none';
  ensureGamePlayer();
  gameIframe.style.display = 'block';
  gameW = mkWidget(gameIframe);
  if (gameW) { try { gameW.play(); } catch (e) { } }
  updateBtn();
}

export function backToMenu() {
  if (mode === 'menu') return;
  mode = 'menu';
  if (gameW) { try { gameW.pause(); } catch (e) { } }
  if (gameIframe) gameIframe.style.display = 'none';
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

function updateBtn() {
  const btn = document.getElementById('musicBtn');
  if (btn) btn.textContent = on ? '🎵 MUSIC: on' : '🎵 MUSIC: off';
}
