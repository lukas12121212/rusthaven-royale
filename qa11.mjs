export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const key = async (k, ms) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };

  // walk left a moment, then punch mid-walk-left
  await key('a', 300);
  await page.keyboard.press(' ');
  await page.waitForTimeout(110); // mid-extension
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/L1.png' });
  await page.waitForTimeout(400);
  // left kick
  await key('a', 250);
  await page.keyboard.press('r');
  await page.waitForTimeout(300); // snap phase
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/L2.png' });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { err, errors: errors.slice(0, 2) };
}
