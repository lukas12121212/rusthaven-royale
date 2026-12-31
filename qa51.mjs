export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2200);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const s = await page.evaluate(() => ({
    graceZoneR: Math.round(window.__BR.zone.r),
    phase: window.__BR.phase,
    guns: window.__invAPI.lootDrops.filter(l => l.type === 'gun').length,
    totalLoot: window.__invAPI.lootDrops.length,
  }));
  // die to PvE: set hp to 1 and let a bandit hit — or directly call death path
  const death = await page.evaluate(() => {
    window.__dbg.player.hp = 0.5;
    return 'hp set low';
  });
  await page.waitForTimeout(1500);
  const s2 = await page.evaluate(() => ({ phase: window.__BR.phase, rank: window.__BR.rank, hp: Math.round(window.__dbg.player.hp), pos: { x: Math.round(window.__dbg.player.x / 32), y: Math.round(window.__dbg.player.y / 32) } }));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br51_zone.png' });
  console.log('START:', JSON.stringify(s));
  console.log('AFTER-DEATH:', JSON.stringify(s2));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
