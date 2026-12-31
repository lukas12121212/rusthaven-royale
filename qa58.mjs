export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  // Enter via real key like qa51 did (dispatch on document worked before)
  await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })));
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => ({
    started: window.__started ? window.__started() : '?',
    guns: typeof window.__GUNS,
    phase: window.__BR ? window.__BR.phase : '?',
    loopErr: (window.__loopErr || '').slice(0, 300),
  }));
  console.log('STATE:', JSON.stringify(r));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br58_gray.png' });
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
