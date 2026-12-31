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
      if (i.tagName === 'CANVAS') return 'canvas-ok';
      return i.complete ? (i.naturalWidth > 0 ? 'img-ok' : 'naturalWidth=0') : 'not-complete';
    };
    return {
      player: check('player'),
      idle1: check('player-idle-1'),
      walkA: check('player-walk3-1'),
      enemy: check('enemy2-1'),
      ally: check('ally2-1'),
    };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/fix1.png' });
  const err = await page.evaluate(() => (window.__dbg.loopErr || '').slice(0, 400));
  return { r, err };
}
