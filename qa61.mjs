export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2400);
  const r = await page.evaluate(() => ({ stage: window.__modStage || 'never' }));
  console.log('STAGE:', JSON.stringify(r));
}
