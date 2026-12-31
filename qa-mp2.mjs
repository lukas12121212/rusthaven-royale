// two "players" join the queue simultaneously — like real users
const ctxA = {}; // this is a single-page test; we simulate by queueing twice from two pages
export default async function run(page, ui) {
  await page.addInitScript(() => {
    window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  });
  await page.waitForTimeout(3000);
  // player 1 (this page): queue online
  await page.click('#mpBtn');
  await page.waitForTimeout(2500);
  const q1 = await page.evaluate(() => ({
    text: document.getElementById('mpQText')?.textContent,
    wsState: window.__mpState || 'n/a',
  }));
  await page.screenshot({ path: 'qa-queue1.png' });

  // player 2: open a second page in the same browser context
  const page2 = await page.context().newPage();
  await page2.addInitScript(() => {
    window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  });
  await page2.goto('https://lukas12121212.github.io/rusthaven-royale/');
  await page2.waitForTimeout(3000);
  await page2.click('#mpBtn');
  await page2.waitForTimeout(2500);

  // both should now be in a match (server starts at 2+)
  await page.waitForTimeout(3000);
  const r1 = await page.evaluate(() => ({
    qText: document.getElementById('mpQText')?.textContent,
    intro: document.getElementById('intro')?.style.display,
  }));
  const r2 = await page2.evaluate(() => ({
    qText: document.getElementById('mpQText')?.textContent,
    intro: document.getElementById('intro')?.style.display,
  }));
  await page.screenshot({ path: 'qa-mp2-a.png' });
  await page2.screenshot({ path: 'qa-mp2-b.png' });
  await page2.close();
  return { q1, r1, r2 };
}
