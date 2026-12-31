export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1600);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const key = async (k, ms) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };

  // 1) regen: hurt the player, wait 3.5s untouched, check HP rose
  await page.evaluate(() => { window.__tele(50, 33); window.__dbg.player.hp = 40; });
  await page.waitForTimeout(4000);
  const hpAfter = await page.evaluate(() => window.__dbg.player.hp);

  // 2) fire damage: teleport onto a campfire in the compound
  await page.evaluate(() => { window.__tele(112, 12); window.__dbg.player.hp = 100; window.__dbg.player.flags.burn_warn = true; });
  await page.waitForTimeout(1000);
  const fireHp = await page.evaluate(() => ({ hp: window.__dbg.player.hp, onFireTile: window.__onFire || 'n/a' }));

  // 3) sprite sizing check
  await page.evaluate(() => { window.__tele(30, 46); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/g1.png' });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { hpAfter, fireHp, err };
}
