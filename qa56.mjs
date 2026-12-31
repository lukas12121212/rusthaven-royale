export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2400);
  const r = await page.evaluate(() => ({ loopErr: window.__loopErr || null, started: window.__started ? window.__started() : 'no-fn', guns: typeof window.__GUNS }));
  console.log(JSON.stringify(r));
}
