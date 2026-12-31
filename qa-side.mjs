export default async function run(page, ui) {
  // mute: prevent any audio from test sessions leaking into the user's room
  await page.addInitScript(() => {
    window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
    window.HTMLMediaElement.prototype.pause = function () {};
  });
  await page.waitForTimeout(800);
  // hold 'd' (right) and take screenshots over time — arms-only means the
  // side-run frames aren't selected. log the sprite each 150ms
  await page.keyboard.down('d');
  const sprites = [];
  for (let i = 0; i < 5; i++) {
    sprites.push(await page.evaluate(() => window.__sprite(true)));
    await page.waitForTimeout(150);
  }
  await page.screenshot({ path: 'qa-side.png' });
  await page.keyboard.up('d');
  // also check the facing flag
  const facing = await page.evaluate(() => window.__dbg.player.facing);
  return { sprites, facing };
}
