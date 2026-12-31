export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2200);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const s1 = await page.evaluate(() => {
    window.__tele(50, 33);
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun: window.__GUNS()[0], vx: 0, vy: 0, t: 0.4 });
    return window.__gunState();
  });
  await page.waitForTimeout(600);
  const s2 = await page.evaluate(() => window.__gunState());
  // fire three shots
  for (let i = 0; i < 3; i++) { await page.keyboard.press(' '); await page.waitForTimeout(350); }
  const s3 = await page.evaluate(() => window.__gunState());
  await page.waitForTimeout(11000);
  const s4 = await page.evaluate(() => window.__gunState());
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br48_gun.png' });
  console.log('PICKUP:', JSON.stringify(s1), '->', JSON.stringify(s2));
  console.log('FIRED:', JSON.stringify(s3));
  console.log('EXPIRED:', JSON.stringify(s4));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
