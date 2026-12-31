export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1600);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // 1) NPC off-doorstep check: Agatha now at (21,37), the Wash House door is (13,44)
  const npcPos = await page.evaluate(() => {
    const n = window.__npcs ? window.__npcs : null;
    return 'npcs-not-exposed';
  });

  // 2) room-invader: aggro a bandit right outside the bakery door, then enter
  const r = await page.evaluate(() => {
    const b = window.__dbg.buildings.find(b => b.label === 'DUSTY LOAF BAKERY');
    const bandit = window.__bandits.find(b => b.hp > 0);
    // put a bandit right outside the bakery door, hostile
    bandit.x = b.door[0] * 32 + 16;
    bandit.y = (b.door[1] + 1) * 32 + 16;
    bandit.hostile = true;
    // player stands beside the door (not next to the bandit)
    window.__dbg.player.x = b.door[0] * 32 + 16;
    window.__dbg.player.y = (b.door[1] + 3) * 32 + 16;
    window.__dbg.player.facing = 'up';
    return { door: b.door, banditNear: Math.hypot(bandit.x - window.__dbg.player.x, bandit.y - window.__dbg.player.y) < 90 };
  });
  await page.keyboard.press('e');   // enter the bakery (door wins: no NPC nearby)
  await page.waitForTimeout(1200);
  const inside = await page.evaluate(() => window.__inside);
  const invader = await page.evaluate(() => window.__invader);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/inv1.png' });
  // fight it: face it and punch
  await page.evaluate(() => { window.__dbg.player.facing = 'up'; window.__dbg.player.punchCd = 0; });
  await page.keyboard.press(' ');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => ({ invaderHp: window.__invader ? window.__invader.hp : null, playerHp: window.__dbg.player.hp }));
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { r, inside, invader, after, err };
}
