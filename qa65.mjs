export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2400);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br65_field.png' });
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
