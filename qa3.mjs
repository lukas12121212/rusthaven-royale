export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  // definitive wall test: cultist behind the compound wall, punch from outside
  const wall = await page.evaluate(() => {
    const c = window.__sect.cultists.find(c => c.x < 107 * 32); // one near the west wall, inside
    const before = c.hp;
    window.__dbg.player.x = 104 * 32 + 16;  // clearly outside the wall (wall col = 106)
    window.__dbg.player.y = c.y;
    window.__dbg.player.facing = 'right';
    window.__dbg.player.punchCd = 0;
    const los = window.__los(c);
    window.__punch();
    return { los, before, after: c.hp, blocked: c.hp === before };
  });
  return wall;
}
