// frame-time profile during combat + gun fire
export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const stats = await page.evaluate(async () => {
    window.__tele(50, 33);
    window.__brTest(4);
    const times = [];
    let last = performance.now();
    const t0 = last;
    await new Promise(res => {
      let n = 0;
      const tick = (now) => {
        times.push(now - last); last = now;
        if (window.__gunState().held === null) {
          // fire continuously to stress bullets/particles
          window.__keys[' '] = true;
        }
        if (now - t0 < 6000) requestAnimationFrame(tick); else res();
      };
      requestAnimationFrame(tick);
    });
    const s = [...times].sort((a, b) => a - b);
    const big = times.filter(t => t > 40).length;
    return { n: times.length, p50: +s[Math.floor(s.length * .5)].toFixed(1), p95: +s[Math.floor(s.length * .95)].toFixed(1), max: +s[s.length - 1].toFixed(1), spikes40ms: big, parts: window.__FX ? window.__FX.parts.length : -1 };
  });
  console.log('PERF:', JSON.stringify(stats));
}
