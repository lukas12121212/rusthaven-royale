// verify: 9 extra BR enemies near player, gun counts, bandit 2-hit + aggro-on-hit
export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2200);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const s = await page.evaluate(() => ({
    fighters: window.__BR.fighters.length,
    nearFighters: window.__BR.fighters.filter(f => Math.hypot(f.x - window.__dbg.player.x, f.y - window.__dbg.player.y) < 20 * 32).length,
    guns: window.__invAPI.lootDrops.filter(l => l.type === 'gun').length,
    uzi: window.__invAPI.lootDrops.filter(l => l.type === 'gun' && l.gun.id === 'uzi').length,
    loot: window.__invAPI.lootDrops.length,
    banditHp: window.__bandits[0].hp,
  }));
  // walk into a bandit and punch twice
  const fight = await page.evaluate(async () => {
    const b = window.__bandits.find(x => x.hp > 0);
    window.__tele((b.x / 32 | 0) + 2, b.y / 32 | 0);
    await new Promise(r => setTimeout(r, 400));
    const hp0 = b.hp;
    window.__punch();
    await new Promise(r => setTimeout(r, 150));
    const hp1 = b.hp, woke = b.hostile;
    await new Promise(r => setTimeout(r, 700));
    return { hp0, hp1, woke, chasing: Math.round(Math.hypot(b.x - window.__dbg.player.x, b.y - window.__dbg.player.y)) };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br53_test.png' });
  console.log('FIELD:', JSON.stringify(s));
  console.log('BANDIT-FIGHT:', JSON.stringify(fight));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
