 export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(1800);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  // 1) open the inventory panel with TAB
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const invOpen1 = await page.evaluate(() => {
    const el = document.getElementById('inv');
    return { display: getComputedStyle(el).display, attack: document.getElementById('inv_attack').innerText,
      armor: document.getElementById('inv_armor').innerText, totals: document.getElementById('invtotals').innerText };
  });
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\inv1_empty.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // 2) simulate two gear pickups (one auto-equips, one goes to stash)
  await page.evaluate(() => {
    window.__tele(50, 33);
    const api = window.__invAPI;
    const px = window.__dbg.player.x, py = window.__dbg.player.y;
    api.lootDrops.push({ x: px, y: py, type: 'gear', gear: api.GEAR[1], vx: 0, vy: 0, t: 0 }); // Iron Knuckles (attack)
    api.lootDrops.push({ x: px, y: py, type: 'gear', gear: api.GEAR[3], vx: 0, vy: 0, t: 0 }); // Chainmail (armor)
    api.lootDrops.push({ x: px, y: py, type: 'gear', gear: api.GEAR[0], vx: 0, vy: 0, t: 0 }); // Studded Bandana (attack, 2nd)
  });
  await page.waitForTimeout(900);
  // 3) reopen — expect both slots filled + one item in backpack
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const invOpen2 = await page.evaluate(() => ({
    display: getComputedStyle(document.getElementById('inv')).display,
    attack: document.getElementById('inv_attack').innerText.replace(/\n/g, ' | '),
    armor: document.getElementById('inv_armor').innerText.replace(/\n/g, ' | '),
    list: document.getElementById('invlist').innerText,
    totals: document.getElementById('invtotals').innerText,
  }));
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\inv2_filled.png' });
  // 4) click the backpack item to equip it (swap)
  await page.evaluate(() => { document.querySelector('#invlist li[data-i]').click(); });
  await page.waitForTimeout(300);
  const afterSwap = await page.evaluate(() => ({
    attack: document.getElementById('inv_attack').innerText.replace(/\n/g, ' | '),
    list: document.getElementById('invlist').innerText,
    totals: document.getElementById('invtotals').innerText,
  }));
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\inv3_swapped.png' });
  // 5) close with I
  await page.keyboard.press('i');
  await page.waitForTimeout(300);
  const closed = await page.evaluate(() => getComputedStyle(document.getElementById('inv')).display);
  return { errors, invOpen1, invOpen2, afterSwap, closed };
}
