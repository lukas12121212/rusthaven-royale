export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(700);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const tryDoor = async (tx, ty) => {
    await page.evaluate(a => { window.__tele(a.tx, a.ty); }, { tx, ty });
    await page.waitForTimeout(150);
    await page.keyboard.press('e');
    await page.waitForTimeout(1300);
    return await page.evaluate(() => window.__inside);
  };
  const clinic = await tryDoor(43, 13);
  await page.keyboard.down('s'); await page.waitForTimeout(900); await page.keyboard.up('s');
  await page.waitForTimeout(900);
  const flat = await tryDoor(45, 46);
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 200));
  return { clinic, flat, err };
}
