export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__brTest());
  await page.waitForTimeout(6000); // let a GL spawn (5s timer)
  const gl = await page.evaluate(() => {
    // find gl state via a debug hook we add — fall back to canvas check
    return typeof window.__glInfo === 'function' ? window.__glInfo() : 'noinfo';
  });
  await page.screenshot({ path: 'qa-gl.png' });
  return { gl };
}
