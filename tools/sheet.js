#!/usr/bin/env node
/* Contact sheet of levels with optional solver paths.
   node tools/sheet.js out.png [first-last] [sol.json] */
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [out, range = '1-24', solFile] = process.argv.slice(2);
  const [a, b] = range.split('-').map(Number);
  const sol = solFile && fs.existsSync(solFile) ? JSON.parse(fs.readFileSync(solFile, 'utf8')) : {};
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.5 });
  const shots = [];
  for (let i = a; i <= b; i++) {
    await page.goto(`http://localhost:8123/index.html?level=${i}&unlock=1`);
    const s = sol[i - 1];
    await page.evaluate((p) => { window.RR_DEBUG_PATHS = p; }, s && s.paths ? s.paths : null);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const h = document.getElementById('hint'); if (h) h.hidden = true; });
    const label = `${i}. ${s ? s.verdict + ' min=' + s.minShots + ' par=' + s.par : ''}`;
    await page.evaluate((t) => { let d = document.getElementById('dbg'); if (!d) { d = document.createElement('div'); d.id = 'dbg'; d.style.cssText = 'position:absolute;left:50%;top:70px;transform:translateX(-50%);font:900 40px Nunito;color:#fff;background:#000a;padding:4px 14px;border-radius:10px;z-index:99'; document.body.appendChild(d); } d.textContent = t; }, label);
    shots.push(await page.screenshot());
  }
  await browser.close();
  // stitch with a second page (canvas)
  const b2 = await chromium.launch();
  const p2 = await b2.newPage();
  const cols = 3, w = 640, h = 360;
  const rows = Math.ceil(shots.length / cols);
  const data = shots.map((s) => 'data:image/png;base64,' + s.toString('base64'));
  const png = await p2.evaluate(async ({ data, cols, w, h, rows }) => {
    const c = document.createElement('canvas'); c.width = cols * w; c.height = rows * h; const x = c.getContext('2d');
    for (let i = 0; i < data.length; i++) { const im = new Image(); im.src = data[i]; await im.decode(); x.drawImage(im, (i % cols) * w, ((i / cols) | 0) * h, w, h); }
    return c.toDataURL('image/png');
  }, { data, cols, w, h, rows });
  fs.writeFileSync(out, Buffer.from(png.split(',')[1], 'base64'));
  await b2.close();
})();
