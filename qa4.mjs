export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // stuck test: cultist chases player across a wall — should slide along it, not grind
  const r = await page.evaluate(async () => {
    const c = window.__sect.cultists[6];
    // player outside the wall to the west; cultist inside
    window.__dbg.player.x = 102 * 32;
    window.__dbg.player.y = c.y;
    for (const cc of window.__sect.cultists) cc.hostile = true;
    const startX = c.x, startY = c.y;
    await new Promise(res => setTimeout(res, 1500)); // let it chase 1.5s
    return {
      moved: Math.hypot(c.x - startX, c.y - startY) > 20,
      distToPlayer: Math.round(Math.hypot(playerDist(), c.y) - 0), // placeholder
      px: window.__dbg.player.x,
      cx: Math.round(c.x / 32), cy: Math.round(c.y / 32),
    };
    function playerDist() { return window.__dbg.player.x - c.x; }
  });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { r, err };
}
