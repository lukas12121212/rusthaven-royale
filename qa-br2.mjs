export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  const res = await page.evaluate(() => {
    const BR = window.__BR;
    return {
      active: BR && BR.active, phase: BR && BR.phase,
      fighters: BR ? BR.fighters.length : -1,
      alive: BR ? BR.fighters.filter(f => f.alive).length : -1,
      spots: BR && BR.fighters.length ? BR.fighters.slice(0, 4).map(f => `${f.name}@${Math.round(f.x / 32)},${Math.round(f.y / 32)}`) : [],
      player: window.__dbg ? { x: Math.round(window.__dbg.player.x / 32), y: Math.round(window.__dbg.player.y / 32) } : null,
    };
  });
  await page.screenshot({ path: 'qa-br2.png' });
  // fast-forward to fight phase and see bots fight
  await page.evaluate(() => { window.__brTest(); });
  await page.waitForTimeout(3000);
  const after = await page.evaluate(() => {
    const BR = window.__BR;
    return { phase: BR.phase, alive: BR.aliveCount, feed: BR.killFeed.slice(0, 3).map(k => k.text) };
  });
  await page.screenshot({ path: 'qa-br2-fight.png' });
  return { res, after };
}
