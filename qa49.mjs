// BR end-to-end: spawn test fighters, let AI brawl, player kills one, verify feed/counter/win
export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2200);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  // drop 2 test fighters beside the player and skip grace
  const s1 = await page.evaluate(async () => {
    const n = window.__brTest(2);
    await new Promise(res => { let t = 0; const tick = () => { if (window.__BR.phase === 'fight' || t++ > 400) res(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    return { spawned: n, phase: window.__BR.phase, alive: window.__BR.aliveCount, near: window.__brFighterNear() };
  });
  await page.waitForTimeout(2500); // let the AI brawl / attack the player
  const s2 = await page.evaluate(() => ({ alive: window.__BR.aliveCount, near: window.__brFighterNear(), feed: document.getElementById('tracker').innerText.slice(0, 120) }));
  // player kills the nearest with a gun: give gun + shoot
  const s3 = await page.evaluate(() => {
    const g = window.__GUNS()[0];
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun: g, vx: 0, vy: 0, t: 0.5 });
    return 'gun dropped';
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br49_fight.png' });
  for (let i = 0; i < 8; i++) { await page.keyboard.press(' '); await page.waitForTimeout(300); }
  const s4 = await page.evaluate(() => ({ alive: window.__BR.aliveCount, near: window.__brFighterNear(), gun: window.__gunState(), feed: document.getElementById('tracker').innerText.slice(0, 160) }));
  // now finish the match by hurting everyone remaining
  const s5 = await page.evaluate(async () => {
    for (let i = 0; i < 15; i++) { window.__brHurt(0, 999); await new Promise(r => setTimeout(r, 80)); }
    return { phase: window.__BR.phase, alive: window.__BR.aliveCount, rank: window.__BR.rank };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br49_end.png' });
  console.log('SPAWN:', JSON.stringify(s1));
  console.log('BRAWL:', JSON.stringify(s2));
  console.log('AFTER-GUN:', JSON.stringify(s4));
  console.log('END:', JSON.stringify(s5));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
