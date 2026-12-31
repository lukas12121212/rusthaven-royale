export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // fire the kick and grab frames across the swing (45ms total anim, ~450ms)
  await page.keyboard.press('r');
  await page.waitForTimeout(80);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/r1.png' }); // chamber
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/r2.png' }); // sweep start
  await page.waitForTimeout(80);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/r3.png' }); // extension
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/r4.png' }); // retract
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { err };
}
