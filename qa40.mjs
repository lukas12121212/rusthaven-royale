export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2000);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const result = await page.evaluate(async () => {
    window.__brSkip();
    // wait in-page so rAF keeps running
    await new Promise(res => {
      let n = 0;
      const tick = () => { if (window.__BR.phase !== 'grace' || n++ > 300) res(); else requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    return {
      phase: window.__BR.phase, alive: window.__BR.aliveCount,
      zoneR: Math.round(window.__BR.zone?.r || 0),
      loot: window.__invAPI.lootDrops.length,
    };
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br40_fight.png' });
  console.log('FIGHT:', JSON.stringify(result));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
