export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  // pickup handgun
  await page.evaluate(() => {
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun: window.__GUNS()[0], vx: 0, vy: 0, t: 0.5 });
  });
  await page.waitForTimeout(500);
  const p1 = await page.evaluate(() => window.__gunState());
  await page.keyboard.press(' ');  // one burst = 3 rounds
  await page.waitForTimeout(400);
  const p2 = await page.evaluate(() => window.__gunState());
  // swap to uzi
  await page.evaluate(() => {
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun: window.__GUNS()[1], vx: 0, vy: 0, t: 0.5 });
  });
  await page.waitForTimeout(500);
  const p3 = await page.evaluate(() => window.__gunState());
  await page.keyboard.press(' ');  // one burst = 6 rounds
  await page.waitForTimeout(400);
  const p4 = await page.evaluate(() => window.__gunState());
  console.log('PICKUP:', JSON.stringify(p1));
  console.log('HANDGUN-BURST(3):', JSON.stringify(p2));
  console.log('UZI-PICKUP:', JSON.stringify(p3));
  console.log('UZI-BURST(6):', JSON.stringify(p4));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
