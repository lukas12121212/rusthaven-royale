export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1600);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // enter the bar (ambush room) — bandits inside should attack
  await page.evaluate(() => { window.__tele(16, 29); });
  await page.waitForTimeout(200);
  await page.keyboard.press('e');
  await page.waitForTimeout(1000);
  const enterState = await page.evaluate(() => ({
    inside: window.__inside,
    ambush: window.__ambush ? window.__ambush.filter(a => a.hp > 0).length : 0,
    hp: Math.round(window.__dbg.player.hp),
  }));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/a1.png' });

  // fight: punch each ambusher by teleporting next to them
  await page.evaluate(() => {
    if (window.__ambush) for (const a of window.__ambush) {
      if (a.hp <= 0) continue;
      window.__dbg.player.x = a.ix; window.__dbg.player.y = a.iy + 30;
      window.__dbg.player.facing = 'up';
      window.__dbg.player.punchCd = 0;
      window.__punch(); window.__punch(); window.__punch();
      a.hp = Math.min(a.hp, 1); // leave them nearly dead for realism check
      window.__dbg.player.punchCd = 0;
      window.__punch();
    }
  });
  await page.waitForTimeout(500);
  const afterFight = await page.evaluate(() => ({
    ambushAlive: window.__ambush ? window.__ambush.filter(a => a.hp > 0).length : 0,
    clueTaken: window.__clueTaken,
    cluesFound: window.__dbg.player.flags.cluesFound,
  }));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/a2.png' });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { enterState, afterFight, err, errors: errors.slice(0, 3) };
}
