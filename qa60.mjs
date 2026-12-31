export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2400);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  const r = await page.evaluate(() => {
    const out = { dbg: typeof window.__dbg, keys: typeof window.__keys };
    // try calling things manually to surface the real error
    try { window.__tele && window.__tele(50, 33); } catch (e) { out.teleErr = String(e); }
    // is rAF running? sample a counter
    return out;
  });
  console.log('PROBE:', JSON.stringify(r));
  // capture any error by re-running a frame manually is not possible; instead check console via CDP not available — check __dbg after longer wait
  await page.waitForTimeout(2000);
  const r2 = await page.evaluate(() => ({ dbg: typeof window.__dbg, loopErr: window.__loopErr === undefined ? 'undefined' : window.__loopErr }));
  console.log('PROBE2:', JSON.stringify(r2));
}
