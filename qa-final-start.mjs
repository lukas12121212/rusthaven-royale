export default async function run(page, ui) {
  await page.addInitScript(() => {
    window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
    window.HTMLMediaElement.prototype.pause = function () {};
  });
  await page.waitForTimeout(4000);
  const before = await page.evaluate(() => ({
    engine: document.getElementById('engineStatus')?.textContent || 'MISSING',
    hasSolo: typeof window.__startSolo,
  }));
  await page.click('#soloBtn');
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({
    intro: getComputedStyle(document.getElementById('intro')).display,
    tracker: document.getElementById('tracker').textContent.slice(0, 30),
  }));
  await page.screenshot({ path: 'qa-solo-live2.png' });
  return { before, after };
}
