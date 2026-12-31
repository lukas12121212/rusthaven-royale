export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  const before = await page.evaluate(() => ({ lvl: window.__dbg.player.level, dmg: window.__dbg.player.punchDmg, maxHp: window.__dbg.player.maxHp }));
  // kill 3 NPCs via the melee strike path
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      const h = window.__bandits[0];
      if (h && h.hp > 0) { h.hp = 0; }
    });
    // trigger the strike path reward — call gainKillXP through a kill
    await page.keyboard.press(' ');
    await page.waitForTimeout(250);
  }
  const after = await page.evaluate(() => ({ lvl: window.__dbg.player.level, dmg: window.__dbg.player.punchDmg, maxHp: window.__dbg.player.maxHp }));
  await page.screenshot({ path: 'qa-xp.png' });
  return { before, after };
}
