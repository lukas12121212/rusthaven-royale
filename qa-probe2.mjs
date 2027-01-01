export default async function run(page, ui) {
  await page.waitForTimeout(2500);
  const result = await page.evaluate(() => {
    const out = {};
    const I = window.__imgs || {};
    for (const k of ['char-magnet-run-side-1', 'char-magnet-run-back-1', 'char-magnet', 'char-magnet-side', 'char-magnet-back', 'player-run-side-1']) {
      const i = I[k];
      if (!i) { out[k] = 'MISSING'; continue; }
      if (i.tagName === 'CANVAS') out[k] = `canvas ${i.width}x${i.height}`;
      else out[k] = `IMG src=${i.src ? i.src.split('/').pop() : 'none'} complete=${i.complete} nw=${i.naturalWidth}`;
    }
    // sample the tinted source frames too
    return out;
  });
  return result;
}
