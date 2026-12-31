// full regression: alive map, grace skip works, hook aim, repeated attacks
export default async function run(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.reload();
  await page.waitForTimeout(2000);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  const start = await page.evaluate(() => ({
    phase: window.__BR.phase, fighters: window.__BR.fighters.length,
    loot: window.__invAPI.lootDrops.length,
    bandits: window.__bandits.length, cultists: window.__sect.cultists.length,
    nearFighter: Math.min(...window.__BR.fighters.map(f => Math.hypot(f.x - window.__dbg.player.x, f.y - window.__dbg.player.y) / 32)) | 0,
  }));
  // skip grace in-page so rAF keeps ticking
  const after = await page.evaluate(async () => {
    window.__brSkip();
    await new Promise(res => { let n = 0; const t = () => { if (window.__BR.phase !== 'grace' && n++ < 600) res(); else if (n > 600) res(); else requestAnimationFrame(t); }; requestAnimationFrame(t); });
    return { phase: window.__BR.phase, zoneR: Math.round(window.__BR.zone?.r || 0), alive: window.__BR.aliveCount, err: window.__loopErr || null };
  });
  await page.waitForTimeout(1000);
  // hook: fire standing still — should go forward (down, toward camera), not at feet
  const hook = await page.evaluate(async () => {
    window.__fireHook();
    await new Promise(res => setTimeout(res, 300));
    const h = window.__hook();
    return h ? { y: Math.round(h.y), py: Math.round(window.__dbg.player.y), state: h.state } : null;
  });
  // repeated punches: cooldown must reset so count climbs
  const punches = await page.evaluate(async () => {
    const before = performance.now();
    let n = 0;
    for (let i = 0; i < 6; i++) { window.__punch(); await new Promise(r => setTimeout(r, 120)); n++; }
    return { attempts: n, ms: Math.round(performance.now() - before) };
  });
  await page.screenshot({ path: 'C:/Users/DCI-Student/.codegpt/game-sessions/default/br42_fight.png' });
  console.log('START:', JSON.stringify(start));
  console.log('FIGHT:', JSON.stringify(after));
  console.log('HOOK:', JSON.stringify(hook));
  console.log('PUNCHES:', JSON.stringify(punches));
  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
}
