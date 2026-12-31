export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1600);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  // 1) Agatha on a doorstep: teleport next to her, press E → must open DIALOG, not the door
  await page.evaluate(() => { window.__tele(26, 41); window.__dbg.player.facing = 'up'; });
  await page.waitForTimeout(200);
  await page.keyboard.press('e');
  await page.waitForTimeout(300);
  const dialog = await page.evaluate(() => ({
    open: document.getElementById('dialog').style.display === 'block',
    who: document.querySelector('#dialog .who').textContent,
    inside: window.__inside,
  }));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/q1.png' });
  // accept the epic quest
  await page.keyboard.press('e');
  await page.waitForTimeout(300);
  const accepted = await page.evaluate(() => Object.keys(window.__dbg.player.quests));
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { dialog, accepted, err };
}
