export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  const field = await page.evaluate(() => ({
    fightersNear: window.__BR.fighters.filter(f => Math.hypot(f.x - window.__dbg.player.x, f.y - window.__dbg.player.y) < 15 * 32).length,
    total: window.__BR.fighters.length,
  }));
  // shoot a calm bandit with F
  const shoot = await page.evaluate(async () => {
    const b = window.__bandits.find(x => x.hp > 0);
    window.__dbg.player.x = b.x + 80; window.__dbg.player.y = b.y;
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun: window.__GUNS()[0], vx: 0, vy: 0, t: 0.5 });
    return b.hp;
  });
  await page.waitForTimeout(500);
  await page.keyboard.press('f');
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => {
    const b = window.__bandits.find(x => x.hp < 20 && x.hp > 0);
    return { hurt: !!b, hp: b ? b.hp : null, hostile: b ? b.hostile : null };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br66_shoot.png' });
  console.log('FIELD:', JSON.stringify(field));
  console.log('SHOOT-CALM-BANDIT:', JSON.stringify(after));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
