export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // capture the kick animation at chamber / snap / impact
  await page.keyboard.press('r');
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/v1.png' }); // chamber
  await page.waitForTimeout(90);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/v2.png' }); // snap
  await page.waitForTimeout(60);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/v3.png' }); // impact flash
  await page.waitForTimeout(400);

  // kill a civilian with the kick and capture the ragdoll mid-flight
  await page.evaluate(() => {
    const f = window.__folk.find(f => f.hp > 0);
    window.__dbg.player.x = f.x;
    window.__dbg.player.y = f.y + 34;
    window.__dbg.player.facing = 'up';
    f.panic = 0;
    window.__dbg.player.kickCd = 0;
    window.__kick();
  });
  await page.waitForTimeout(260); // mid-flight ragdoll
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/v4.png' });
  await page.waitForTimeout(700); // dissolve phase
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/v5.png' });

  // NW outpost scene
  await page.evaluate(() => { window.__tele(41, 15); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/v6.png' });
  const aggro = await page.evaluate(() => window.__dbg.player.flags.outpost_aggro);
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { aggro, err, errors: errors.slice(0, 3) };
}
