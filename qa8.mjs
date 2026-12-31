export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // 1) combo test: pin next to a civilian, jab then kick within 0.2s
  const combo = await page.evaluate(() => {
    const f = window.__folk.find(f => f.hp > 0);
    const st = [];
    window.__dbg.player.x = f.x;
    window.__dbg.player.y = f.y + 34;
    window.__dbg.player.facing = 'up';
    f.panic = 0;
    window.__punch();                                   // jab (combo window opens)
    window.__dbg.player.kickCd = 0;
    window.__kick();                                    // kick within the window → combo
    st.push({ hp: f.hp, comboCount: window.__dbg.player.comboCount });
    // expected: 10 (jab) + 27 (18*1.5) = 37 → down; hp would be -7 → dead
    return { st, dead: f.hp <= 0, fhp: f.hp };
  });

  // 2) jojo combo damage: reset a folk, jab → jojo
  const jojoT = await page.evaluate(() => {
    const f = window.__folk.find(f => f.hp > 0);
    window.__dbg.player.x = f.x;
    window.__dbg.player.y = f.y + 34;
    window.__dbg.player.facing = 'up';
    window.__give(5, 0);
    f.panic = 0;
    window.__punch();
    window.__jojo();
    return { boostActive: !!window.__dbg.jojoBoost };
  });

  // 3) bandit shout: teleport near a bandit
  await page.evaluate(() => {
    const b = window.__bandits[0];
    window.__dbg.player.x = b.x + 60;
    window.__dbg.player.y = b.y;
  });
  await page.waitForTimeout(600);
  const bandit = await page.evaluate(() => {
    const b = window.__bandits[0];
    return { hostile: b.hostile, shout: b.shout };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/n1.png' });

  // 4) clue pickup
  await page.evaluate(() => { window.__tele(96, 52); });
  await page.waitForTimeout(300);
  const clue = await page.evaluate(() => (window.__dbg.player.flags.cluesFound || 0));

  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { combo, jojoT, bandit, clue, err, errors: errors.slice(0, 3) };
}
