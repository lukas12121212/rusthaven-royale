export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2600);
  const r = await page.evaluate(() => ({
    started: typeof window.__started,
    br: typeof window.__BR,
    keys: typeof window.__keys,
    modStage: window.__modStage || 'none',
  }));
  console.log('PROBE:', JSON.stringify(r));
}
