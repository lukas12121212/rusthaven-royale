export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  // press T to spawn a test fighter, then Y to down it
  await page.keyboard.press('t');
  await page.waitForTimeout(800);
  const s1 = await page.evaluate(() => ({ alive: window.__BR.aliveCount, phase: window.__BR.phase, near: window.__brFighterNear() }));
  await page.keyboard.press('y');
  await page.waitForTimeout(600);
  const s2 = await page.evaluate(() => ({ alive: window.__BR.aliveCount, feed: document.getElementById('tracker').innerText.split('\n').slice(0, 3) }));
  // gun kills in 2 bursts: verify on a bandit
  const gun = await page.evaluate(() => {
    const b = window.__bandits.find(x => x.hp > 0);
    window.__dbg.player.x = b.x + 80; window.__dbg.player.y = b.y;
    window.__dbg.player.facing = 'left'; // aim at the bandit
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun: window.__GUNS()[0], vx: 0, vy: 0, t: 0.5 });
    return b.hp;
  });
  await page.waitForTimeout(400);
  await page.keyboard.press('f');
  await page.waitForTimeout(500);
  await page.keyboard.press('f');
  await page.waitForTimeout(600);
  const s3 = await page.evaluate(() => {
    const b = window.__bandits.find(x => x.hp <= 0);
    return { dead: !!b };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br67_test.png' });
  console.log('T-SPAWN:', JSON.stringify(s1));
  console.log('Y-DOWN:', JSON.stringify(s2));
  console.log('BANDIT-2-BURSTS:', JSON.stringify(s3), '(hp was', gun + ')');
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
