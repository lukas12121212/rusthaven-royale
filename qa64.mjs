export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun: window.__GUNS()[0], vx: 0, vy: 0, t: 0.5 });
  });
  await page.waitForTimeout(500);
  await page.keyboard.press(' '); // punch — should NOT fire
  await page.waitForTimeout(300);
  const noFire = await page.evaluate(() => window.__gunState());
  await page.keyboard.press('f'); // fire — should shoot 3
  await page.waitForTimeout(400);
  const fired = await page.evaluate(() => window.__gunState());
  console.log('AFTER-PUNCH:', JSON.stringify(noFire));
  console.log('AFTER-F:', JSON.stringify(fired));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
