export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1800);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3500); // let ambient life accumulate
  // teleport to the town plaza
  await page.evaluate(() => window.__tele(50, 33));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\v1_town.png' });
  // wander a bit to see characters
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\v2_walk.png' });
  // forest area
  await page.evaluate(() => window.__tele(100, 40));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\v3_forest.png' });
  return { errors, loopErr: await page.evaluate(() => window.__loopErr || null) };
}
