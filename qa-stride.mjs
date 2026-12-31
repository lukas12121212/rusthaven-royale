export default async function run(page, ui) {
  // mute so no test-session audio leaks
  await page.addInitScript(() => {
    window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
    window.HTMLMediaElement.prototype.pause = function () {};
  });
  await page.waitForTimeout(2500);
  await page.keyboard.press('1'); // echo
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  // run right and capture 4 stride phases
  await page.keyboard.down('d');
  const shots = [];
  for (let i = 0; i < 4; i++) {
    const p = `qa-stride-${i}.png`;
    await page.screenshot({ path: p });
    shots.push(p);
    await page.waitForTimeout(125); // ~1 stride phase each
  }
  await page.keyboard.up('d');
  return shots;
}
