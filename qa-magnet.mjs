export default async function run(page, ui) {
  await page.waitForTimeout(1200);
  await page.keyboard.press('2'); // magnet
  await page.waitForTimeout(300);
  const sel = await page.evaluate(() => window.__selectedChar);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  // drop a gun nearby and hold G — it should fly in
  await page.evaluate(() => {
    const api = window.__invAPI;
    api.pushDrop({ x: window.__dbg.player.x + 120, y: window.__dbg.player.y, type: 'gun', gun: api.GEAR ? null : null, vx: 0, vy: 0, t: 0, gun: { id: 'ak47', name: 'AK-47', ammo: 30, dmg: 10, rate: .5, speed: 640, spread: .12, burst: 12, color: '#7a5a34', len: 13, rifle: true } });
  });
  await page.keyboard.down('g');
  await page.waitForTimeout(1200); // hold the beam
  const after = await page.evaluate(() => window.__gunState());
  await page.screenshot({ path: 'qa-magnet.png' });
  await page.keyboard.up('g');
  return { sel, after };
}
