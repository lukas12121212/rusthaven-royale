export default async function run(page, ui) {
  // intro screen first
  await page.waitForTimeout(800);
  const shot1 = 'qa-music-intro.png';
  await page.screenshot({ path: shot1 });
  const introVisible = await page.evaluate(() =>
    getComputedStyle(document.getElementById('intro')).display !== 'none');

  // press a key on the intro → menu track should start
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(2500);
  const menuPlayer = await page.evaluate(() => {
    const f = document.getElementById('menuMusic');
    if (!f) return null;
    try { const w = window.SC.Widget(f); return { ready: true, src: f.src.slice(0, 90) }; }
    catch (e) { return { err: String(e) }; }
  });

  // ENTER → game starts, game player should appear, menu hidden
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => {
    const menu = document.getElementById('menuMusic');
    const game = document.getElementById('gameMusic');
    const show = el => el ? getComputedStyle(el).display : 'absent';
    return { intro: getComputedStyle(document.getElementById('intro')).display,
             menu: show(menu), game: show(game),
             gameSrc: game ? game.src.slice(0, 120) : null };
  });
  const shot2 = 'qa-music-game.png';
  await page.screenshot({ path: shot2 });
  return { introVisible, menuPlayer, after };
}
