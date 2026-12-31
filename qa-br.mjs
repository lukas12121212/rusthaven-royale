export default async function run(page, ui) {
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  const started = await page.evaluate(() => window.__started());
  const dbg = await page.evaluate(() => {
    const d = window.__dbg || {};
    return {
      fighters: (d.fighters || []).length,
      alive: (d.fighters || []).filter(f => f.alive).length,
      sample: (d.fighters || []).slice(0, 3).map(f => ({ n: f.name, x: Math.round(f.x), y: Math.round(f.y) })),
      player: d.player ? { x: Math.round(d.player.x), y: Math.round(d.player.y) } : null,
    };
  });
  await page.screenshot({ path: 'qa-br.png' });
  return { started, dbg };
}
