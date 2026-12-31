export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2200);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  // skip grace, then kill player via hp=0 (like bandits knocking you out)
  const r = await page.evaluate(async () => {
    window.__brSkip();
    await new Promise(res => { let n = 0; const t = () => { if (window.__BR.phase !== 'grace' || n++ > 400) res(); else requestAnimationFrame(t); }; requestAnimationFrame(t); });
    window.__dbg.player.hp = 0;
    await new Promise(res => setTimeout(res, 600));
    return { phase: window.__BR.phase, rank: window.__BR.rank, hp: Math.round(window.__dbg.player.hp) };
  });
  // press R to restart and confirm a fresh match
  await page.keyboard.press('r');
  await page.waitForTimeout(1200);
  const r2 = await page.evaluate(() => ({ phase: window.__BR.phase, graceT: Math.round(window.__BR.graceT), alive: window.__BR.aliveCount, loot: window.__invAPI.lootDrops.length }));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br52_death.png' });
  console.log('DEATH:', JSON.stringify(r));
  console.log('RESTART:', JSON.stringify(r2));
}
