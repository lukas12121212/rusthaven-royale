export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1500);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    const check = n => {
      const i = window.__imgs[n];
      if (!i) return 'missing';
      return i.complete ? (i.naturalWidth > 0 ? (i.tagName === 'CANVAS' ? 'canvas-ok' : 'img') : 'naturalWidth=0') : 'not-complete';
    };
    return {
      player: check('player'),
      idle1: check('player-idle-1'),
      walkA: check('player-walk3-1'),
      enemy: check('enemy2-1'),
      ally: check('ally2-1'),
      oldSide: check('player'),
    };
  });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 400));
  return { r, err };
}
