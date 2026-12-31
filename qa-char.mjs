export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  // select dash with key "3"
  await page.keyboard.press('3');
  await page.waitForTimeout(300);
  const sel = await page.evaluate(() => window.__selectedChar);
  await page.screenshot({ path: 'qa-char.png' });
  // start game, run, use the dash
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await page.keyboard.down('d');
  await page.waitForTimeout(300);
  await page.keyboard.press('g'); // dash!
  await page.waitForTimeout(400);
  const dashState = await page.evaluate(() => ({ dash: window.__dashT(), cd: !!window.__dbg.player }));
  await page.screenshot({ path: 'qa-dash.png' });
  await page.keyboard.up('d');
  return { sel, dashState };
}
