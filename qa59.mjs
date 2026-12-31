export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2400);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => ({
    started: window.__started(),
    guns: typeof window.__GUNS,
    phase: window.__BR ? window.__BR.phase : '?',
    loopErr: (window.__loopErr || '').slice(0, 400),
  }));
  console.log('STATE:', JSON.stringify(r));
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br59_enter.png' });
}
