export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  // toggle music with N
  await page.keyboard.press('n');
  await page.waitForTimeout(600);
  const s1 = await page.evaluate(() => ({
    shown: document.getElementById('musicFrame').classList.contains('show'),
    btn: document.getElementById('musicBtn').textContent,
  }));
  // skip with Shift+N
  await page.keyboard.press('Shift+n');
  await page.waitForTimeout(400);
  await page.keyboard.press('n');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br70_music.png' });
  console.log('MUSIC-TOGGLE:', JSON.stringify(s1));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
