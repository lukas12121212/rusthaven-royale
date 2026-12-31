export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  // SPACE = punch. Screenshot mid-anim, zoomed by moving player to empty area first
  await page.evaluate(() => window.__tele(60, 46));
  await page.waitForTimeout(300);
  await page.keyboard.press(' ');
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br46_punch.png', clip: { x: 440, y: 180, width: 400, height: 300 } });
  // also idle for comparison
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br46_idle.png', clip: { x: 440, y: 180, width: 400, height: 300 } });
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
