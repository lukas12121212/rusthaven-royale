export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1800);
  await page.click('#mode-royale');
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  // skip grace
  await page.evaluate(() => window.__brSkip());
  await page.waitForTimeout(2500); // let AI think & move a bit
  const state = await page.evaluate(() => {
    const BR = window.__BR;
    const near = BR.fighters.filter(f => f.alive && Math.hypot(f.x - window.__dbg.player.x, f.y - window.__dbg.player.y) < 700).length;
    return {
      phase: BR.phase,
      alive: BR.aliveCount,
      fightersAlive: BR.fighters.filter(f => f.alive).length,
      zone: { r: Math.round(BR.zone.r), cx: Math.round(BR.zone.cx), cy: Math.round(BR.zone.cy) },
      distToZone: Math.round(Math.hypot(window.__dbg.player.x - BR.zone.cx, window.__dbg.player.y - BR.zone.cy)),
      fightersNearPlayer: near,
      sampleFighter: BR.fighters[0] ? { x: Math.round(BR.fighters[0].x), y: Math.round(BR.fighters[0].y), hp: Math.round(BR.fighters[0].hp), target: !!BR.fighters[0].target } : null,
    };
  });
  // walk toward zone center to prove zone burn works: teleport outside zone
  await page.evaluate(() => {
    const BR = window.__BR;
    window.__tele(Math.round((BR.zone.cx + BR.zone.r + 200) / 32), Math.round(BR.zone.cy / 32));
  });
  await page.waitForTimeout(1500);
  const burn = await page.evaluate(() => ({
    hp: Math.round(window.__dbg.player.hp),
    phase: window.__BR.phase,
  }));
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\br3_zone.png' });
  return { state, burn, errors };
}
