// verify: bandits aggro during grace + 4-frame run cycle renders
export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2200);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  // teleport next to a bandit during GRACE — it should aggro and approach
  const aggro = await page.evaluate(async () => {
    const b = window.__bandits.find(x => x.hp > 0);
    window.__tele((b.x / 32 | 0) + 3, b.y / 32 | 0);
    await new Promise(res => setTimeout(res, 1200));
    return { hostile: b.hostile, dist: Math.round(Math.hypot(b.x - window.__dbg.player.x, b.y - window.__dbg.player.y)) };
  });
  // run anim: hold a direction key, sample the sprite key twice
  const anim = await page.evaluate(async () => {
    window.__keys['d'] = true;
    await new Promise(r => setTimeout(r, 400));
    const k1 = window.__spriteKey ? window.__spriteKey() : (window.__lastSprite || null);
    await new Promise(r => setTimeout(r, 250));
    const k2 = window.__spriteKey ? window.__spriteKey() : (window.__lastSprite || null);
    window.__keys['d'] = false;
    return { k1, k2 };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br43_run.png' });
  console.log('AGGRO:', JSON.stringify(aggro));
  console.log('ANIM:', JSON.stringify(anim));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
