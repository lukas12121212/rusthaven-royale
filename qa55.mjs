export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const r = await page.evaluate(async () => {
    // drop a handgun, pick up, shoot a nearby bandit
    const gun = window.__GUNS()[0];
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun, vx: 0, vy: 0, t: 0.5 });
    await new Promise(r2 => setTimeout(r2, 500));
    const st = window.__gunState();
    const b = window.__bandits.find(x => x.hp > 0);
    window.__dbg.player.x = b.x + 90; window.__dbg.player.y = b.y; // within range
    const hp0 = b.hp;
    // fire 3 shots toward it (aim: hold no keys → facing fallback → right? set facing)
    window.__dbg.player.facing = 'right';
    if (b.x < window.__dbg.player.x) window.__dbg.player.facing = 'left';
    for (let i = 0; i < 3; i++) { window.__keys[' '] = true; await new Promise(r2 => setTimeout(r2, 60)); window.__keys[' '] = false; await new Promise(r2 => setTimeout(r2, 500)); }
    return { st, hp0, hp1: b.hp, hostile: b.hostile, gs: window.__gunState() };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br55_shoot.png' });
  console.log('SHOOT:', JSON.stringify(r));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
