export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2000);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  console.log('pre-skip:', JSON.stringify(await page.evaluate(() => ({ g: window.__BR.graceT, ph: window.__BR.phase, err: window.__loopErr || null }))));
  await page.evaluate(() => window.__brSkip());
  await page.waitForTimeout(2000);
  const post = await page.evaluate(() => ({ g: window.__BR.graceT, ph: window.__BR.phase, alive: window.__BR.aliveCount, err: window.__loopErr || null }));
  console.log('post-skip:', JSON.stringify(post));
  if (post.ph === 'fight') {
    await page.waitForTimeout(1500);
    console.log('fight:', JSON.stringify(await page.evaluate(() => ({ alive: window.__BR.aliveCount, zoneR: Math.round(window.__BR.zone.r) }))));
    await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br41_fight.png' });
  }
}
