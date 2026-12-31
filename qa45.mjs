export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  // hold S (run down) and screenshot mid-run
  await page.keyboard.down('s');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br45_rundown.png' });
  await page.keyboard.up('s');
  await page.waitForTimeout(300);
  // punch and screenshot at ~0.1s into the 0.22s anim
  await page.keyboard.press('j');
  await page.waitForTimeout(110);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br45_punch.png' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br45_idle.png' });
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
