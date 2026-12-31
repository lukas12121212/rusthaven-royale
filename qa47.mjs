export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const out = await page.evaluate(() => {
    const keys = [];
    keys.push({ state: 'idle', sprite: window.__sprite(false) });
    keys.push({ state: 'run', sprite: window.__sprite(true) });
    playerRef: {
      // simulate punchAnim like doPunch sets it
      const p = window.__dbg.player;
      p.punchAnim = .2;
      keys.push({ state: 'punch-early', sprite: window.__sprite(false) });
      p.punchAnim = .1;
      keys.push({ state: 'punch-late', sprite: window.__sprite(false) });
      p.punchAnim = 0;
    }
    // facing transitions during movement (the 'turning shows old char' bug)
    const p2 = window.__dbg.player;
    p2.punchAnim = 0;
    for (const f of ['up', 'down', 'left', 'right']) {
      p2.facing = f;
      keys.push({ state: 'run-facing-' + f, sprite: window.__sprite(true) });
    }
    return keys;
  });
  console.log('SPRITES:', JSON.stringify(out));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
