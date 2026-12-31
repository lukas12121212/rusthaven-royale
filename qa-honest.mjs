export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__brSkip()); // fight phase
  await page.waitForTimeout(500);
  // warp around 3 times to different bots and confirm counter honesty
  const reports = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('g'); // warp to nearest
    await page.waitForTimeout(700);
    const r = await page.evaluate(() => {
      const BR = window.__BR;
      const alive = BR.fighters.filter(f => f.alive);
      return { counter: BR.aliveCount, real: alive.length + 1, phase: BR.phase };
    });
    reports.push(r);
  }
  await page.screenshot({ path: 'qa-honest.png' });
  return reports;
}
