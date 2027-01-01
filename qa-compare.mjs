export default async function run(page, ui) {
  await page.waitForTimeout(2000);
  // Load the REAL PNG from assets and compare its pixels to the canvas the
  // game put in __imgs — if they differ badly, the tint/fallback overwrote it.
  const result = await page.evaluate(async () => {
    const load = (src) => new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    });
    const sig = (srcOrCanvas) => {
      const c = document.createElement('canvas');
      c.width = 32; c.height = 32;
      const g = c.getContext('2d');
      g.drawImage(srcOrCanvas, 0, 0, 32, 32);
      const d = g.getImageData(0, 0, 32, 32).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
      return sum;
    };
    const out = {};
    for (const dir of ['side', 'back', 'front']) {
      for (let f = 1; f <= 4; f++) {
        const k = `char-magnet-run-${dir}-${f}`;
        const real = await load(`assets/${k}.png`);
        const game = (window.__imgs || {})[k];
        if (!real) { out[k] = 'PNG-MISSING'; continue; }
        if (!game) { out[k] = 'GAME-MISSING'; continue; }
        const s1 = sig(real), s2 = sig(game);
        const diff = Math.abs(s1 - s2) / Math.max(s1, 1);
        out[k] = diff < 0.12 ? 'MATCHES-REAL' : `DIFFERENT (real=${s1}, game=${s2}, ${(diff * 100).toFixed(0)}%)`;
      }
    }
    return out;
  });
  return result;
}
