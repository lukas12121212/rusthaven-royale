export default async function run(page, ui) {
  await page.waitForTimeout(1200);
  await page.keyboard.press('3');
  await page.waitForTimeout(500);
  const sel3 = await page.evaluate(() => window.__selectedChar);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  const selArrow = await page.evaluate(() => window.__selectedChar);
  await page.screenshot({ path: 'qa-char2.png' });
  // start the game with dash selected and dash via H
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  await page.keyboard.down('d');
  await page.keyboard.press('h');
  await page.waitForTimeout(350);
  const dash = await page.evaluate(() => ({ selected: window.__selectedChar, dashT: window.__dashT() }));
  await page.screenshot({ path: 'qa-dash2.png' });
  await page.keyboard.up('d');
  return { sel3, selArrow, dash };
}
