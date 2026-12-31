export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__brSkip());
  await page.waitForTimeout(500);
  // stand in the town center where buildings are visible
  await page.evaluate(() => window.__tele(50, 20));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'qa-houses.png' });
  // simulate 4 minutes so we land deep in the late-game zone schedule
  await page.evaluate(() => { window.__BR.zone.targetR = 400; window.__BR.zone.timer = 0.01; });
  await page.waitForTimeout(1500);
  const zone = await page.evaluate(() => {
    const z = window.__BR.zone;
    return { r: Math.round(z.r), targetR: Math.round(z.targetR), alive: window.__BR.aliveCount };
  });
  await page.screenshot({ path: 'qa-late.png' });
  return zone;
}
