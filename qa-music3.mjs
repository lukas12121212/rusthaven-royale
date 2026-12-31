export default async function run(page, ui) {
  await page.waitForTimeout(800);
  await page.keyboard.press('ArrowDown'); // prime menu music
  await page.waitForTimeout(2000);
  await page.keyboard.press('Enter');     // start game
  await page.waitForTimeout(2000);
  const state = await page.evaluate(() => ({
    musicboxVisible: getComputedStyle(document.getElementById('musicbox')).display,
    btn: document.getElementById('musicBtn').textContent,
    gamePlayer: !!document.getElementById('gameMusic'),
  }));
  // volume down twice → game volume should go 20 → 0
  await page.keyboard.press('-');
  await page.keyboard.press('-');
  await page.waitForTimeout(300);
  const afterDown = await page.evaluate(() => document.getElementById('musicBtn').textContent);
  await page.keyboard.press('+');
  await page.waitForTimeout(300);
  const afterUp = await page.evaluate(() => document.getElementById('musicBtn').textContent);
  // volume button click works too (mouse)
  await page.click('#musicVolDown');
  await page.waitForTimeout(300);
  const afterClick = await page.evaluate(() => document.getElementById('musicBtn').textContent);
  await page.screenshot({ path: 'qa-music3.png' });
  return { state, afterDown, afterUp, afterClick };
}
