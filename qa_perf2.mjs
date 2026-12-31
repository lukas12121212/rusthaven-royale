export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1800);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    window.__tele(80, 46);
    for (const b of window.__bandits) { b.hostile = true; b.hp = 99999; b.maxHp = 99999; }
  });
  // in-page rAF loop measurement (accurate): punch continuously for 3s
  const stats = await page.evaluate(() => new Promise(resolve => {
    const times = [];
    let frames = 0;
    let last = performance.now();
    const start = performance.now();
    function tick(now) {
      const dt = now - last; last = now;
      if (frames > 3) times.push(dt);
      frames++;
      // punch every ~200ms via key event
      if (Math.floor((now - start) / 200) !== Math.floor((now - start - dt) / 200)) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
        setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' })), 30);
      }
      if (now - start < 3000) requestAnimationFrame(tick);
      else {
        times.sort((a, b) => a - b);
        resolve({ n: times.length, avg: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(1),
          p95: +times[Math.floor(times.length * .95)].toFixed(1), max: +times[times.length - 1].toFixed(1) });
      }
    }
    requestAnimationFrame(tick);
  }));
  const fxCounts = await page.evaluate(() => {
    // FX module is internal; approximate via error-free loop
    return { loopErr: window.__loopErr || null };
  });
  return { stats, fxCounts };
}
