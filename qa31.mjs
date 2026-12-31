export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1800);
  // intro shows Top H/Top T?
  const introText = await page.evaluate(() => document.getElementById('intro').innerText);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  // loot sanity: force a gear drop via the kill of a bandit near player
  const lootTest = await page.evaluate(() => {
    window.__tele(80, 46);
    const b = window.__bandits[2]; // near 80,46
    if (b) { b.hostile = true; b.hp = 1; b.x = window.__tele ? 80 * 32 + 60 : b.x; b.y = 46 * 32; }
    return !!b;
  });
  await page.keyboard.down('Space');
  await page.waitForTimeout(300);
  await page.keyboard.up('Space');
  await page.waitForTimeout(1200);
  const lootState = await page.evaluate(() => ({
    gearAtk: typeof gearAttack === 'function' ? null : undefined,
    hud: document.getElementById('ui').innerText.slice(0, 400),
  }));
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\t1_loot.png' });
  // dialogue with Millie (quest2 NPC)
  await page.evaluate(() => window.__tele(70, 63));
  await page.waitForTimeout(800);
  await page.keyboard.press('e');
  await page.waitForTimeout(500);
  const dialog = await page.evaluate(() => {
    const el = document.querySelector('#dialog .who');
    const txt = document.querySelector('#dialog .text');
    return { who: el ? el.textContent : null, text: txt ? txt.textContent.slice(0, 220) : null,
      display: getComputedStyle(document.getElementById('dialog')).display };
  });
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\t2_millie.png' });
  return { errors, introText: introText.slice(0, 260), lootState, dialog };
}
