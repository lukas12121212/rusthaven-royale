export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1200); // let images load & key
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);

  // town scene with new player idle + civilians
  await page.evaluate(() => { window.__tele(50, 33); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/z1.png' });

  // walk right to see the new walk cycle
  const key = async (k, ms) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };
  await key('d', 300);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/z2.png' });

  // near Mira + a bandit for the new ally/enemy sprites
  await page.evaluate(() => { window.__tele(30, 46); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/z3.png' });

  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 300));
  return { err, errors: errors.slice(0, 3) };
}
