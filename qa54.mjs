// profile the first seconds after match start + punch diagnostic
export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  const t = await page.evaluate(async () => {
    const t0 = performance.now();
    // press Enter by dispatching keydown
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await new Promise(res => setTimeout(res, 3000));
    return { ms: Math.round(performance.now() - t0) };
  });
  console.log('START-3s:', JSON.stringify(t));
  // punch diagnostic: walk bandit into melee range and check clearLine
  const d = await page.evaluate(async () => {
    const b = window.__bandits.find(x => x.hp > 0);
    // place player directly adjacent (32px)
    window.__dbg.player.x = b.x + 30; window.__dbg.player.y = b.y;
    const los = window.__los(b);
    window.__punch();
    await new Promise(r => setTimeout(r, 200));
    return { los, hp: b.hp, hostile: b.hostile, dist: Math.round(Math.hypot(b.x - window.__dbg.player.x, b.y - window.__dbg.player.y)) };
  });
  console.log('PUNCH:', JSON.stringify(d));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
