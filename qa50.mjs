export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2200);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const r = await page.evaluate(async () => {
    window.__tele(50, 33);
    // drop a handgun with its 12-round magazine
    const gun = window.__GUNS()[0];
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun, vx: 0, vy: 0, t: 0.5 });
    await new Promise(r2 => setTimeout(r2, 500));
    const st1 = window.__gunState();
    // fire 12 shots (spread out to respect fire rate)
    for (let i = 0; i < 12; i++) { window.__keys[' '] = true; await new Promise(r2 => setTimeout(r2, 80)); window.__keys[' '] = false; await new Promise(r2 => setTimeout(r2, 400)); }
    const st2 = window.__gunState();
    return { afterPickup: st1, afterEmptying: st2 };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br50_ammo.png' });
  console.log('RESULT:', JSON.stringify(r));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
