export default async function run(page, ui) {
  await page.waitForTimeout(1200);
  await page.keyboard.press('3');       // pick DASH
  await page.waitForTimeout(300);
  const sel3 = await page.evaluate(() => window.__selectedChar);
  await page.keyboard.press('ArrowLeft'); // cycle
  await page.waitForTimeout(300);
  const selL = await page.evaluate(() => window.__selectedChar);
  await page.screenshot({ path: 'qa-sel.png' });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  // hold F with no gun → nothing; then check GUNS list has 5
  const guns = await page.evaluate(() => window.__GUNS().map(g => g.id));
  // hand the player a shotgun and test auto-fire
  await page.evaluate(() => {
    const { GUNS } = window.__invAPI || {};
    // fireGun reads heldGun directly — build it via the loot pickup path
    window.__giveGun = () => { heldGunRef = { gun: window.__GUNS().find(g => g.id === 'shotgun'), ammo: 8 }; };
  });
  return { sel3, selL, guns };
}
