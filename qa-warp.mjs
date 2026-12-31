export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__brSkip()); // end grace → fight phase
  await page.waitForTimeout(800);
  // warp to nearest bot
  await page.keyboard.press('g');
  await page.waitForTimeout(600);
  const near = await page.evaluate(() => window.__brFighterNear());
  await page.screenshot({ path: 'qa-warp.png' });
  // rifles on the map?
  const loot = await page.evaluate(() => {
    const drops = window.__invAPI ? null : null;
    return null; // we check visually instead
  });
  await page.keyboard.press('t'); // spawn a test bot right beside for a brawl
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'qa-warp2.png' });
  return { near };
}
