export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  // capture a wide look at the terrain — check for solid yellow/pink squares
  await page.screenshot({ path: 'qa-floor.png' });
  // walk the player around to feel for invisible walls — sample SOLID tiles vs rendered look
  const solidReport = await page.evaluate(() => {
    const m = window.__map; const T = { GRASS:1, ROAD:0, FLOWER:13, WHEAT:22, FENCE:16, ROCK:24, BONES:25, CACTUS:26 };
    // count a few tile types around the map
    const counts = {};
    for (let i = 0; i < m.length; i++) { counts[m[i]] = (counts[m[i]] || 0) + 1; }
    return counts;
  });
  return solidReport;
}
