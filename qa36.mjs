export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1800);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  const info = await page.evaluate(() => {
    const map = window.__map;
    const MW = Math.sqrt(map.length) | 0;
    for (let y = 0; y < MW; y++) {
      let run = 0, startX = -1;
      for (let x = 0; x < MW; x++) {
        if (map[y * MW + x] === 6) { if (run === 0) startX = x; run++; }
        else { if (run >= 4) return { y, x0: startX, x1: x - 1 }; run = 0; }
      }
      if (run >= 4) return { y, x0: startX, x1: MW - 1 };
    }
    return null;
  });
  if (!info) return { error: 'no water run found' };
  const sx = info.x0 - 2, sy = info.y;
  await page.evaluate(([x, y]) => window.__tele(x, y), [sx, sy]);
  await page.waitForTimeout(500);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(130);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(80);
  await page.keyboard.press('h');
  await page.waitForTimeout(2400);
  const after = await page.evaluate(([x0, x1, y, MW]) => {
    const tx = Math.round(window.__dbg.player.x / 32), ty = Math.round(window.__dbg.player.y / 32);
    return { x: window.__dbg.player.x / 32, y: window.__dbg.player.y / 32, tile: window.__map[ty * MW + tx] };
  }, [info.x0, info.x1, info.y, Math.sqrt((await page.evaluate(() => window.__map.length))) | 0]);
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\hook_river2.png' });
  const crossed = after.x > info.x1;
  return { info, after, crossed, errors };
}
