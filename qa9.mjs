export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // the exact reported scenario: punch a civilian right at the bakery door, then enter
  await page.evaluate(() => {
    const b = window.__dbg.buildings.find(b => b.label === 'DUSTY LOAF BAKERY');
    const dx = b.door[0] * 32 + 16, dy = b.door[1] * 32 + 16;
    window.__dbg.player.x = dx;
    window.__dbg.player.y = dy + 20;
    window.__dbg.player.facing = 'down';
    window.__dbg.player.punchCd = 0;
    window.__punch();       // civilian panics; a folk may now be near the door
  });
  await page.waitForTimeout(200);
  await page.keyboard.press('e');   // should open the door, not talk to the panicking civ
  await page.waitForTimeout(1400);
  const inside = await page.evaluate(() => window.__inside);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/p2.png' });
  // exit again
  await page.keyboard.down('s'); await page.waitForTimeout(700); await page.keyboard.up('s');
  await page.waitForTimeout(800);
  const out = await page.evaluate(() => window.__inside);
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { inside, out, err };
}
