export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  // measure: fighters on screen near player, counter honesty
  const pre = await page.evaluate(() => {
    const BR = window.__BR;
    return { counter: BR.aliveCount, real: BR.fighters.filter(f => f.alive).length + 1, grace: Math.round(BR.graceT) };
  });
  await page.evaluate(() => window.__brSkip()); // force 30s grace → fight now
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'qa-fight.png' });
  // let bots brawl for 20s, check the feed + zone
  await page.waitForTimeout(15000);
  const mid = await page.evaluate(() => {
    const BR = window.__BR;
    return { counter: BR.aliveCount, real: BR.fighters.filter(f => f.alive).length + 1,
             feed: BR.killFeed.slice(0, 4).map(k => k.text), phase: BR.phase };
  });
  await page.screenshot({ path: 'qa-fight2.png' });
  return { pre, mid };
}
