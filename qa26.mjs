export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1600);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // bandit right outside the bakery door; player right AT the door
  await page.evaluate(() => {
    const b = window.__dbg.buildings.find(b => b.label === 'DUSTY LOAF BAKERY');
    const bandit = window.__bandits.find(b => b.hp > 0);
    bandit.x = b.door[0] * 32 + 16;
    bandit.y = (b.door[1] + 1) * 32 + 16;   // 1 tile below door
    bandit.hostile = true;
    window.__dbg.player.x = b.door[0] * 32 + 16;
    window.__dbg.player.y = (b.door[1] + 2) * 32 + 8;  // ~40px below door... use door tile itself
    window.__dbg.player.x = b.door[0] * 32 + 16;
    window.__dbg.player.y = (b.door[1] + 1) * 32 + 24; // on the doorstep
    window.__dbg.player.facing = 'up';
  });
  await page.keyboard.press('e');   // door is at <30px → enter
  await page.waitForTimeout(1200);
  const inside = await page.evaluate(() => window.__inside);
  const invader = await page.evaluate(() => window.__invader ? { hp: window.__invader.hp } : null);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/inv2.png' });
  // fight: face up, punch
  await page.evaluate(() => { window.__dbg.player.facing = 'up'; window.__dbg.player.punchCd = 0; });
  await page.keyboard.press(' ');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => ({ invaderHp: window.__invader ? window.__invader.hp : null, playerHp: Math.round(window.__dbg.player.hp) }));
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { inside, invader, after, err };
}
