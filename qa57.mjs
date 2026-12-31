export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  const r = await page.evaluate(async () => {
    const gun = window.__GUNS()[0];
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun, vx: 0, vy: 0, t: 0.5 });
    await new Promise(r2 => setTimeout(r2, 500));
    const afterPickup = window.__gunState();
    // aim right and fire one burst
    window.__dbg.player.facing = 'right';
    window.__keys[' '] = true;
    await new Promise(r2 => setTimeout(r2, 100));
    window.__keys[' '] = false;
    await new Promise(r2 => setTimeout(r2, 300));
    const afterShot = window.__gunState();
    return { afterPickup, afterShot, loopErr: window.__loopErr || null };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br57_burst.png' });
  console.log('BURST:', JSON.stringify(r));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
