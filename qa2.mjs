export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // wall test: punch at a cultist through the compound wall → should NOT hit
  const r = await page.evaluate(() => {
    const c = window.__sect.cultists[0];
    const before = c.hp;
    window.__dbg.player.x = 105 * 32 + 16;   // just outside the west wall
    window.__dbg.player.y = c.y;
    window.__dbg.player.facing = 'right';
    window.__dbg.player.punchCd = 0;
    window.__punch();
    return { before, after: c.hp, hitThroughWall: c.hp < before };
  });
  // control: open ground next to them → SHOULD hit
  const r2 = await page.evaluate(() => {
    const c = window.__sect.cultists[0];
    const before = c.hp;
    window.__dbg.player.x = c.x - 40;
    window.__dbg.player.y = c.y;
    window.__dbg.player.facing = 'right';
    window.__dbg.player.punchCd = 0;
    window.__punch();
    return { before, after: c.hp, hitOpen: c.hp < before };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/w1.png' });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { wall: r, open: r2, err };
}
