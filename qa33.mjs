export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(1800);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    const api = window.__invAPI;
    window.__tele(50, 33);
    const p = window.__dbg.player;
    api.pushDrop({ x: p.x, y: p.y, type: 'gear', gear: api.GEAR[1], vx: 0, vy: 0, t: 0 }); // knuckles
    api.pushDrop({ x: p.x, y: p.y, type: 'gear', gear: api.GEAR[3], vx: 0, vy: 0, t: 0 }); // chainmail
    api.pushDrop({ x: p.x, y: p.y, type: 'gear', gear: api.GEAR[0], vx: 0, vy: 0, t: 0 }); // bandana (2nd attack)
  });
  await page.waitForTimeout(1500);
  const picked = await page.evaluate(() => {
    const api = window.__invAPI;
    return { dropsLeft: api.lootDrops.length, gear: api.playerGear, stashLen: api.stash().length };
  });
  // open inventory
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const inv = await page.evaluate(() => ({
    display: getComputedStyle(document.getElementById('inv')).display,
    attack: document.getElementById('inv_attack').innerText.replace(/\n/g, ' '),
    armor: document.getElementById('inv_armor').innerText.replace(/\n/g, ' '),
    list: document.getElementById('invlist').innerText,
    totals: document.getElementById('invtotals').innerText,
  }));
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\inv2_filled.png' });
  // click the backpack item (bandana) to swap it in
  await page.evaluate(() => { document.querySelector('#invlist li[data-i]').click(); });
  await page.waitForTimeout(300);
  const afterSwap = await page.evaluate(() => ({
    attack: document.getElementById('inv_attack').innerText.replace(/\n/g, ' '),
    list: document.getElementById('invlist').innerText,
    totals: document.getElementById('invtotals').innerText,
  }));
  await page.screenshot({ path: 'C:\\Users\\DCI-Student\\.codegpt\\game-sessions\\default\\inv3_swapped.png' });
  // close with I
  await page.keyboard.press('i');
  await page.waitForTimeout(300);
  const closed = await page.evaluate(() => getComputedStyle(document.getElementById('inv')).display);
  return { picked, inv, afterSwap, closed };
}
