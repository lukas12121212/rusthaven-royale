export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1600);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  // enter the bar and inspect ambush state directly
  await page.evaluate(() => { window.__tele(16, 29); });
  await page.waitForTimeout(200);
  await page.keyboard.press('e');
  await page.waitForTimeout(1000);
  const r = await page.evaluate(() => ({
    inside: window.__inside,
    pending: window.__pending || null,
    ambush: window.__ambush ? window.__ambush.length : 'null',
    clue: window.__clueTaken,
    loopErr: (window.__dbg.loopErr || '').slice(0, 400),
  }));
  return r;
}
