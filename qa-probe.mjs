export default async function run(page, ui) {
  await page.waitForTimeout(1500);
  await page.locator('.charcard[data-char="magnet"]').click({ timeout: 3000 });
  await page.locator('#soloBtn').click({ timeout: 3000 });
  await page.waitForTimeout(2000);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(800);
  const probe = await page.evaluate(() => {
    const res = { selected: window.__selectedChar, keys: {} };
    // check every run frame's readiness exactly like okImg does
    for (let f = 1; f <= 4; f++) {
      for (const dir of ['front', 'side', 'back']) {
        const k = `char-magnet-run-${dir}-${f}`;
        const i = (window.__imgs || {})[k];
        res.keys[k] = !i ? 'MISSING'
          : (i.tagName === 'CANVAS' ? 'canvas' : (i.complete && i.naturalWidth > 0 ? 'img-ok' : 'img-not-loaded'));
      }
    }
    return res;
  });
  await page.keyboard.up('ArrowRight');
  return probe;
}
