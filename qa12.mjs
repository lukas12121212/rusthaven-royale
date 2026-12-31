export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // enter the Town Square Stalls (door 39,60)
  await page.evaluate(a => { window.__tele(a.tx, a.ty); }, { tx: 39, ty: 61 });
  await page.waitForTimeout(150);
  await page.keyboard.press('e');
  await page.waitForTimeout(900);
  const inside = await page.evaluate(() => window.__inside);
  // exit via the mat
  await page.keyboard.down('s'); await page.waitForTimeout(800); await page.keyboard.up('s');
  await page.waitForTimeout(800);
  const out = await page.evaluate(() => ({
    inside: window.__inside,
    tile: [Math.floor(window.__dbg.player.x / 32), Math.floor(window.__dbg.player.y / 32)],
  }));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/s1.png' });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { inside, out, err };
}
