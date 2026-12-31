export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // 1) ambient scene at night lamps: teleport to a lamp-lit street
  await page.evaluate(() => { window.__tele(25, 17); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/m1.png' });

  // 2) punch impact FX on a civilian
  await page.evaluate(() => {
    const f = window.__folk.find(f => f.hp > 0);
    window.__dbg.player.x = f.x; window.__dbg.player.y = f.y + 34;
    window.__dbg.player.facing = 'up';
    f.panic = 0;
    window.__punch();
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/m2.png' });

  // 3) kick snap FX
  await page.evaluate(() => { window.__dbg.player.kickCd = 0; window.__kick(); });
  await page.waitForTimeout(240);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/m3.png' });

  // 4) compound campfire glow
  await page.evaluate(() => { window.__tele(112, 12); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/m4.png' });

  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { err, errors: errors.slice(0, 3) };
}
