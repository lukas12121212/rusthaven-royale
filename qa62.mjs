export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2400);
  const r = await page.evaluate(() => ({ stage: window.__modStage || 'never', keys: typeof window.__keys, sfx: typeof window.__setMode }));
  console.log('MARKERS:', JSON.stringify(r));
}
