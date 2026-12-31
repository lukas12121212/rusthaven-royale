export default async function run(page, ui) {
  await page.waitForTimeout(800);
  // press a key → menu music should start (valid URL now)
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(2500);
  const menu = await page.evaluate(() => {
    const f = document.getElementById('menuMusic');
    return f ? f.src.slice(0, 120) : null;
  });
  const btn1 = await page.evaluate(() => document.getElementById('musicBtn').textContent);
  // ENTER → game + game music
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2500);
  const game = await page.evaluate(() => {
    const f = document.getElementById('gameMusic');
    const menu = document.getElementById('menuMusic');
    return { game: f ? f.src.slice(0, 110) : null,
             menuHidden: getComputedStyle(menu).display === 'none' };
  });
  // volume down twice → 15%, button label should show it
  await page.keyboard.press('-');
  await page.keyboard.press('-');
  await page.waitForTimeout(300);
  const btn2 = await page.evaluate(() => document.getElementById('musicBtn').textContent);
  await page.screenshot({ path: 'qa-music2-game.png' });
  return { menu, btn1, game, btn2 };
}
