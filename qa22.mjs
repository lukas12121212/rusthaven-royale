export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1600);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  // player + granny
  await page.evaluate(() => { window.__tele(30, 46); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/fx1.png' });
  // bandit nearby (they roam; pick one and stand next to it)
  await page.evaluate(() => {
    const b = window.__bandits.find(b => b.hp > 0);
    window.__dbg.player.x = b.x + 60;
    window.__dbg.player.y = b.y;
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/fx2.png' });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { err };
}
