export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1600);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // hook a civilian: stand left of one, face right, fire, watch them get pulled
  await page.evaluate(() => {
    const f = window.__folk.find(f => f.hp > 0);
    window.__dbg.player.x = f.x - 140;
    window.__dbg.player.y = f.y;
    window.__dbg.player.facing = 'right';
  });
  await page.waitForTimeout(100);
  await page.keyboard.press('h');
  await page.waitForTimeout(250);   // in flight / latch
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/fr1.png' });
  await page.waitForTimeout(500);   // mid-pull (them toward you)
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/fr2.png' });
  const st = await page.evaluate(() => {
    // nearest folk to player
    let best = null, bd = 1e9;
    for (const f of window.__folk) { if (f.hp <= 0) continue; const d = Math.hypot(f.x - window.__dbg.player.x, f.y - window.__dbg.player.y); if (d < bd) { bd = d; best = f; } }
    return { dist: Math.round(bd), hookState: window.__hookState };
  });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { st, err };
}
