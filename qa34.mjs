export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1800);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  // walk around a bit
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(700); await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\perf_town.png' });
  // toggle the map overlay (drawMinimap path)
  await page.keyboard.press('m');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\perf_map.png' });
  await page.keyboard.press('m');
  // open inventory (inv path still fine)
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  const invOk = await page.evaluate(() => getComputedStyle(document.getElementById('inv')).display);
  await page.keyboard.press('Escape');
  return { errors, invOk, loopErr: await page.evaluate(() => window.__loopErr || null) };
}
