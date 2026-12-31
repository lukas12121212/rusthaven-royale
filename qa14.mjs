export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // fire the hook facing right from the town center; verify it sticks and pulls
  await page.evaluate(() => { window.__tele(50, 33); window.__dbg.player.facing = 'right'; });
  await page.waitForTimeout(150);
  await page.keyboard.press('h');
  await page.waitForTimeout(120);   // in flight
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/hook1.png' });
  await page.waitForTimeout(500);   // mid-pull
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/hook2.png' });
  await page.waitForTimeout(700);
  const st = await page.evaluate(() => ({
    x: Math.round(window.__dbg.player.x / 32),
    moved: window.__dbg.player.x > 50 * 32 + 100,
  }));
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { st, err, errors: errors.slice(0, 3) };
}
