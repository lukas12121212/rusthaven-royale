// BR-only playtest: Enter starts a royale, loot scattered, story actors gone
export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2000);
  // no mode buttons needed — press Enter directly
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  const s1 = await page.evaluate(() => {
    const BR = window.__BR;
    return {
      phase: BR.phase, graceT: Math.round(BR.graceT), fighters: BR.fighters.length,
      loot: window.__invAPI.lootDrops.length,
      npcVisible: !!window.__npcs && !BR.active ? true : 'hidden',
    };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br40_start.png' });
  // skip grace, check zone + a kill path
  await page.evaluate(() => window.__brSkip());
  await page.waitForTimeout(1500);
  const s2 = await page.evaluate(() => ({
    phase: window.__BR.phase, alive: window.__BR.aliveCount,
    zoneR: Math.round(window.__BR.zone.r),
  }));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br40_fight.png' });
  console.log('START:', JSON.stringify(s1));
  console.log('FIGHT:', JSON.stringify(s2));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
