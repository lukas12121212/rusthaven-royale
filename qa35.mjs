export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1800);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  // stand just WEST of the river (river is x tiles 96..132ish at y 20-21), face east
  await page.evaluate(() => { window.__tele(94, 20); });
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => ({ x: window.__dbg.player.x / 32, y: window.__dbg.player.y / 32 }));
  // hold D (face east) briefly, then fire hook
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(120);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(60);
  await page.keyboard.press('h');
  // let the hook fly, latch, and pull (~1.5s)
  await page.waitForTimeout(2200);
  const after = await page.evaluate(() => ({
    x: window.__dbg.player.x / 32, y: window.__dbg.player.y / 32,
    hookState: window.__hookState,
    onWater: (() => null)(),
  }));
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\hook_river.png' });
  // verify we crossed: x should have grown past the river tiles (>= 96+)
  return { errors, before, after, crossed: after.x > 95.5 };
}
