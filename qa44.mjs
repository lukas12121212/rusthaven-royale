export default async function run(page) {
  await page.reload();
  await page.waitForTimeout(2200);
  await page.mouse.click(640, 300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  const out = await page.evaluate(async () => {
    const res = [];
    for (const b of window.__bandits.slice(0, 6)) {
      window.__tele((b.x / 32 | 0) + 2, b.y / 32 | 0);
      await new Promise(r => setTimeout(r, 1500));
      res.push({ hp: b.hp > 0, d: Math.round(Math.hypot(b.x - window.__dbg.player.x, b.y - window.__dbg.player.y)), los: window.__los(b), hostile: b.hostile });
    }
    return res;
  });
  console.log('BANDITS:', JSON.stringify(out));
}
