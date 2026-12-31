export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const key = async (k, ms) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };

  // diagonal: hold W+D, fire H, screenshot mid-flight
  await page.evaluate(() => { window.__tele(50, 33); });
  await page.keyboard.down('w'); await page.keyboard.down('d');
  await page.waitForTimeout(50);
  await page.keyboard.press('h');
  await page.keyboard.up('w'); await page.keyboard.up('d');
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/kb1.png' });
  // verify no mouse influence: move mouse far away, fire facing down-left without keys
  await page.waitForTimeout(800);
  await page.evaluate(() => { window.__tele(50, 33); window.__dbg.player.facing = 'left'; });
  await page.mouse.move(1200, 100); // mouse far away — must be ignored now
  await page.keyboard.press('h');
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/kb2.png' });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { err };
}
