export default async function run(page, ui) {
  await page.addInitScript(() => {
    window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  });
  await page.waitForTimeout(3000);
  const before = await page.evaluate(() => ({
    soloBtn: !!document.getElementById('soloBtn'),
    status: document.getElementById('mpStatus')?.textContent,
  }));
  // click SOLO
  await page.click('#soloBtn');
  await page.waitForTimeout(2000);
  const afterSolo = await page.evaluate(() => ({
    intro: document.getElementById('intro').style.display,
    started: window.__dbg && window.__dbg.player ? 'yes' : 'no',
  }));
  await page.screenshot({ path: 'qa-solo-live.png' });
  // errors?
  const err = await page.evaluate(() => window.__dbg?.loopErr || 'none');
  return { before, afterSolo, err };
}
