export default async function run(page, ui) {
  await page.waitForTimeout(900);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  // fast-forward into fight phase so it's the real scene
  await page.evaluate(() => window.__brTest());
  await page.waitForTimeout(500);
  // trigger the kick and capture frames through its 0.45s lifecycle
  await page.evaluate(() => window.__kick());
  const shots = [];
  for (let i = 0; i < 5; i++) {
    const p = `qa-kick-${i}.png`;
    await page.screenshot({ path: p });
    shots.push(p);
    await page.waitForTimeout(90);
  }
  return shots;
}
