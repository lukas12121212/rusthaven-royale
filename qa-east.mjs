export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  // teleport toward the first baseball-bat bandit east of the drop point
  // bandit spots: [96,40] is the easternmost one near sect lands
  await page.evaluate(() => {
    const p = window.__dbg.player;
    p.x = 90 * 32; p.y = 40 * 32;
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'qa-east-0.png' });
  // probe which tiles around here are SOLID but look walkable
  const probe = await page.evaluate(() => {
    const m = window.__map;
    const SOLID_T = [7, 9, 6, 16, 18, 19, 20, 22, 24, 27, 29, 30, 32, 34, 36, 37, 38, 40];
    const px = Math.round(window.__dbg.player.x / 32), py = Math.round(window.__dbg.player.y / 32);
    const out = [];
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const t = m[(py + dy) * 128 + (px + dx)];
      if (SOLID_T.includes(t)) out.push(`${px + dx},${py + dy}:t${t}`);
    }
    return { px, py, solidNear: out };
  });
  // walk east for 2s and see if the player gets stuck
  await page.keyboard.down('d');
  await page.waitForTimeout(2000);
  await page.keyboard.up('d');
  const pos1 = await page.evaluate(() => ({ x: Math.round(window.__dbg.player.x / 32), y: Math.round(window.__dbg.player.y / 32) }));
  await page.screenshot({ path: 'qa-east-1.png' });
  return { probe, pos1 };
}
