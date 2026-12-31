export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1800);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  // stress: spawn 12 hostiles around the player, hold punch, measure frame times
  const setup = await page.evaluate(() => {
    window.__tele(80, 46);
    for (const b of window.__bandits) { b.hostile = true; b.x = window.__dbg.player.x + (Math.random() - .5) * 300; b.y = window.__dbg.player.y + (Math.random() - .5) * 300; b.hp = 99999; b.maxHp = 99999; }
    return window.__bandits.length;
  });
  // measure frame times over 3 seconds while punching
  const stats = await page.evaluate(async () => {
    const times = [];
    let punching = true;
    const punch = () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' })); };
    const t0 = performance.now();
    while (performance.now() - t0 < 3000) {
      punch();
      const f0 = performance.now();
      await new Promise(r => requestAnimationFrame(r));
      times.push(performance.now() - f0);
    }
    times.sort((a, b) => a - b);
    return {
      n: times.length,
      avg: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(1),
      p95: +times[Math.floor(times.length * .95)].toFixed(1),
      max: +times[times.length - 1].toFixed(1),
    };
  });
  // count entities and fx objects
  const counts = await page.evaluate(() => ({
    bandits: window.__bandits.length,
    particles: window.__dbg.player ? (typeof particles !== 'undefined' ? particles.length : -1) : -1,
    loopErr: window.__loopErr || null,
  }));
  return { setup, stats, counts };
}
