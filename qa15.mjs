export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // hook onto a fleeing bandit: place player near bandit 0, face it, fire
  await page.evaluate(() => {
    const b = window.__bandits[0];
    window.__dbg.player.x = b.x - 180;
    window.__dbg.player.y = b.y;
    window.__dbg.player.facing = 'right';
  });
  await page.waitForTimeout(150);
  await page.keyboard.press('h');
  await page.waitForTimeout(200);   // in flight / latch
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/hook3.png' });
  await page.waitForTimeout(400);   // mid-pull toward the enemy
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/hook4.png' });
  const st = await page.evaluate(() => {
    const b = window.__bandits[0];
    const p = window.__dbg.player;
    return {
      distToBandit: Math.round(Math.hypot(b.x - p.x, b.y - p.y)),
      banditHp: b.hp,
      banditStunned: b.stunned > 0,
    };
  });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { st, err };
}
