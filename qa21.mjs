export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1500);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const stats = n => {
      const i = window.__imgs[n];
      if (!i) return 'missing';
      const c = document.createElement('canvas');
      c.width = i.naturalWidth || i.width; c.height = i.naturalHeight || i.height;
      const g = c.getContext('2d');
      g.drawImage(i, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let opaque = 0, total = 0;
      for (let k = 3; k < d.length; k += 4) { total++; if (d[k] > 128) opaque++; }
      return { opaque, total, pct: Math.round(opaque / total * 100) };
    };
    return { player: stats('player'), enemy: stats('enemy2-1'), ally: stats('ally2-1'), idle: stats('player-idle-1') };
  });
  return r;
}
