export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  // robustness: force-start via dispatched keydown if the flake hit, then wait
  await page.evaluate(() => { if (!window.__started()) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); });
  await page.waitForFunction(() => window.__BR && window.__BR.active, null, { timeout: 5000 });
  // open inventory (used to drone) and check no errors
  await page.keyboard.press('i');
  await page.waitForTimeout(800);
  const inv = await page.evaluate(() => ({ noErr: !window.__loopErr }));
  await page.keyboard.press('i');
  // T/Y test fighter flow
  await page.keyboard.press('t');
  await page.waitForTimeout(700);
  const t = await page.evaluate(() => ({ alive: window.__BR.aliveCount, near: window.__brFighterNear() }));
  await page.keyboard.press('y');
  await page.waitForTimeout(500);
  const y = await page.evaluate(() => window.__BR.aliveCount);
  // 2-burst bandit kill
  const kill = await page.evaluate(() => {
    const b = window.__bandits.find(x => x.hp > 0);
    window.__dbg.player.x = b.x + 80; window.__dbg.player.y = b.y;
    window.__dbg.player.facing = 'left';
    window.__invAPI.lootDrops.push({ x: window.__dbg.player.x, y: window.__dbg.player.y, type: 'gun', gun: window.__GUNS()[0], vx: 0, vy: 0, t: 0.5 });
    return b.hp;
  });
  await page.waitForTimeout(400);
  await page.keyboard.press('f');
  await page.waitForTimeout(500);
  await page.keyboard.press('f');
  await page.waitForTimeout(600);
  const dead = await page.evaluate(() => !!window.__bandits.find(x => x.hp <= 0));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br68_final.png' });
  console.log('INV-NO-DRONE:', JSON.stringify(inv));
  console.log('T-SPAWN:', JSON.stringify(t), '→ Y-DOWN alive:', y);
  console.log('BANDIT hp', kill, '→ 2 bursts dead:', dead);
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
