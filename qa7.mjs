export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(800);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  // press E near the clinic door (43,12) from below
  await page.evaluate(a => { window.__tele(a.tx, a.ty); }, { tx: 43, ty: 14 });
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => ({ x: window.__dbg.player.x, y: window.__dbg.player.y }));
  await page.keyboard.press('e');
  await page.waitForTimeout(1400);
  const inside = await page.evaluate(() => window.__inside);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/j1.png' });
  return { before, inside };
}
