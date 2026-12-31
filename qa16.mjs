export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // 1) diagonal hook via movement keys (W+D = up-right)
  await page.evaluate(() => { window.__tele(50, 33); });
  const key = async (k, ms) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };
  await page.keyboard.down('w'); await page.keyboard.down('d');
  await page.waitForTimeout(60);
  await page.keyboard.press('h');
  await page.keyboard.up('w'); await page.keyboard.up('d');
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/diag1.png' });

  // 2) release mid-pull: fire again after landing, then H to release
  await page.waitForTimeout(900);
  await page.keyboard.press('h'); // fire
  await page.waitForTimeout(250);
  await page.keyboard.press('h'); // release
  await page.waitForTimeout(200);
  const released = await page.evaluate(() => window.__hookState === null);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/diag2.png' });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { released, err };
}
