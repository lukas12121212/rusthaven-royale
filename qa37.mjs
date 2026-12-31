export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1800);
  // pick royale mode
  await page.click('#mode-royale');
  await page.waitForTimeout(200);
  const sel = await page.evaluate(() => document.getElementById('mode-royale').classList.contains('sel'));
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  const graceState = await page.evaluate(() => ({
    tracker: document.getElementById('tracker').innerText.slice(0, 120),
  }));
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\br1_grace.png' });
  // skip grace for testing: force phase to fight + spawn zone
  await page.evaluate(() => { window.__brSkip && window.__brSkip(); });
  await page.waitForTimeout(1000);
  const fightState = await page.evaluate(() => ({
    tracker: document.getElementById('tracker').innerText.slice(0, 150),
  }));
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\br2_fight.png' });
  return { sel, graceState, fightState, errors };
}
