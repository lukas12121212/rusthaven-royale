// ============================================================
// avatars.js — procedural pixel-art character sprites
// Draws every class (echo/magnet/dash) in every animation frame
// (idle, run 4-dir ×4, punch ×2, back) onto offscreen canvases
// at load time. One consistent body shape, class-specific
// colors + gear. No image assets needed — all code-drawn.
// ============================================================

// body proportions (in a 24x32 grid, scaled up x4 at draw time)
const GW = 24, GH = 32;

const CLASS_LOOK = {
  echo: {
    skin: '#d8a878', hair: '#2a2430',
    body: '#2e3a56', bodyHi: '#465a80',   // navy coat
    legs: '#232a3c', shoes: '#1a1e2c',
    gear: '#50c8e6',                       // glowing chronometer on chest
  },
  magnet: {
    skin: '#c89868', hair: '#4a3424',      // beardish
    body: '#7a5230', bodyHi: '#9a6c40',    // leather coat
    legs: '#3e3226', shoes: '#2a2118',
    gear: '#c8a050',                       // brass hook buckle
  },
  dash: {
    skin: '#e0b088', hair: '#6a3a1a',
    body: '#e8a030', bodyHi: '#ffc858',    // track jacket yellow
    legs: '#e8e8ec', shoes: '#ffffff',     // white sneakers
    gear: '#ffffff',                       // cap highlight
  },
};

// draw one frame into a canvas
// pose: 'idle' | 'run1'.. | 'punch1'.. | facing: down|up|side
function drawFrame(g, cls, pose, facing) {
  const L = CLASS_LOOK[cls];
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x * 4, y * 4, w * 4, h * 4); };

  // leg swing offsets per run frame
  const runF = { run1: -1, run2: 0, run3: 1, run4: 0 }[pose] ?? 0;
  const armF = { run1: 1, run2: 0, run3: -1, run4: 0 }[pose] ?? 0;
  const punching = pose === 'punch1' || pose === 'punch2';
  const punchExt = pose === 'punch1' ? 5 : 2;

  const bobY = pose.startsWith('run') ? Math.abs(runF) : 0;

  // --- legs ---
  const legY = 22 - bobY;
  if (facing === 'side') {
    // side view: legs stride
    px(10, legY, 3, 6 - Math.max(0, runF), L.legs);
    px(12, legY, 3, 6 - Math.max(0, -runF), L.legs);
    px(9 + Math.max(0, runF), legY + 6, 4, 2, L.shoes);
    px(12 + Math.max(0, -runF), legY + 6, 4, 2, L.shoes);
  } else {
    // front/back: alternating stride
    px(8, legY, 3, 6 - Math.max(0, runF), L.legs);
    px(13, legY, 3, 6 - Math.max(0, -runF), L.legs);
    px(7, legY + 6 - Math.max(0, runF), 4, 2, L.shoes);
    px(13, legY + 6 - Math.max(0, -runF), 4, 2, L.shoes);
  }

  // --- torso ---
  const topY = 12 - bobY;
  px(7, topY, 10, 10, L.body);
  px(7, topY, 10, 3, L.bodyHi);           // collar light
  if (facing !== 'up') {
    // chest gear only visible from the front
    px(10, topY + 4, 4, 3, L.gear);
  }

  // --- arms ---
  const armY = topY + 2;
  if (punching) {
    // punching arm extended toward facing, other arm chambered
    if (facing === 'side') {
      px(17 + punchExt, armY + 1, 5 - punchExt + 4, 3, L.bodyHi);
      px(8, armY + 1, 3, 5, L.body);
    } else {
      const a = facing === 'down' ? 1 : -1;
      px(12, armY + 1 + (punchExt - 2), 3, 6 - punchExt, L.bodyHi);
      px(9 - (a > 0 ? 2 : 0), armY + 2, 3, 5, L.body);
    }
  } else if (facing === 'side') {
    px(10 + armF, armY, 3, 6, L.body);      // far arm swings
    px(14 - armF, armY, 3, 6, L.bodyHi);    // near arm
  } else {
    px(5 + armF, armY, 3, 6, L.body);
    px(16 - armF, armY, 3, 6, L.bodyHi);
  }

  // --- head ---
  const headY = 4 - bobY;
  px(8, headY, 8, 8, L.skin);
  if (facing === 'up') {
    // back of the head: all hair, no face
    px(8, headY, 8, 8, L.hair);
    px(8, headY + 6, 8, 2, L.body);         // collar
  } else {
    px(8, headY, 8, 3, L.hair);             // hair top
    // face
    px(9, headY + 3, 2, 2, '#1a1410');      // eyes
    px(13, headY + 3, 2, 2, '#1a1410');
    if (cls === 'echo') px(8, headY + 1, 8, 1, '#50c8e6');  // goggles strap
    if (cls === 'dash') px(8, headY - 1, 8, 3, '#ffffff');  // cap brim
    if (cls === 'magnet') px(8, headY + 5, 8, 3, L.hair);   // beard
  }

  // --- class gear silhouettes ---
  if (cls === 'magnet') {
    // hook on the belt
    px(16, topY + 7, 2, 3, '#8a8a94');
    px(17, topY + 9, 2, 2, '#6a6a74');
  }
  if (cls === 'echo') {
    // chronometer glow on the chest (front only)
    if (facing !== 'up') {
      px(11, topY + 4, 2, 1, '#aef0ff');
    }
  }
}

// build all frames for a class and register them in the imgs table
export function buildClassFrames(imgs, keyOut) {
  for (const cls of ['echo', 'magnet', 'dash']) {
    const poses = [
      // front (down-facing)
      ...[1, 2, 3, 4].map(f => ({ name: `char-${cls}-run-front-${f}`, pose: 'run' + f, facing: 'down' })),
      // back (up-facing)
      ...[1, 2, 3, 4].map(f => ({ name: `char-${cls}-run-back-${f}`, pose: 'run' + f, facing: 'up' })),
      // side (left/right — draw flipped by the game for left)
      ...[1, 2, 3, 4].map(f => ({ name: `char-${cls}-run-side-${f}`, pose: 'run' + f, facing: 'side' })),
      // punch
      { name: `char-${cls}-punch-1`, pose: 'punch1', facing: 'side' },
      { name: `char-${cls}-punch-2`, pose: 'punch2', facing: 'side' },
      // dedicated idle
      { name: `char-${cls}-idle-1`, pose: 'idle', facing: 'down' },
      { name: `char-${cls}-idle-2`, pose: 'idle', facing: 'down' },
    ];
    for (const p of poses) {
      const c = document.createElement('canvas');
      c.width = GW * 4; c.height = GH * 4;
      const g = c.getContext('2d');
      drawFrame(g, cls, p.pose, p.facing);
      c.__srcName = p.name;
      imgs[p.name] = c;
    }
  }
}
