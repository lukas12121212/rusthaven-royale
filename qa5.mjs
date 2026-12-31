export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);

  const enterAndExit = async (tx, ty, name) => {
    await page.evaluate(arg => { window.__tele(arg.tx, arg.ty); }, { tx, ty });
    await page.waitForTimeout(150);
    await page.keyboard.press('e');
    await page.waitForTimeout(1300);
    const inName = await page.evaluate(() => window.__inside);
    await page.screenshot({ path: `C:/Users/DCI-Student/.codegpt/game-sessions/default/room-${name}.png` });
    // walk down to exit mat
    await page.keyboard.down('s'); await page.waitForTimeout(900); await page.keyboard.up('s');
    await page.waitForTimeout(900);
    const out = await page.evaluate(() => window.__inside);
    return { name, inName, out };
  };

  const results = [];
  results.push(await enterAndExit(13, 13, 'bakery'));
  results.push(await enterAndExit(16, 28, 'bar'));
  results.push(await enterAndExit(43, 13, 'clinic'));
  results.push(await enterAndExit(45, 46, 'flat'));
  results.push(await enterAndExit(59, 13, 'mayor'));
  results.push(await enterAndExit(73, 11, 'diner'));
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { results, err, errors: errors.slice(0, 3) };
}
