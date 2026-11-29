#!/usr/bin/env node
/* Screenshot helper. Usage:
   node tools/shot.js <out.png> "<query>" [waitMs] [--paths=sol.json:levelIdx] [--size=1280x720] [--clicks=x,y;x,y]
   Needs a static server on :8123 (python3 -m http.server 8123). */
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [out, query = '', wait = '1500'] = process.argv.slice(2);
  const opt = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=');
  const [w, h] = (opt('size') || '1280x720').split('x').map(Number);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await page.goto(`http://localhost:8123/index.html${query}`);
  if (opt('paths')) {
    const [file, li] = opt('paths').split(':');
    const sol = JSON.parse(fs.readFileSync(file, 'utf8'))[li];
    if (sol && sol.paths) await page.evaluate((p) => { window.RR_DEBUG_PATHS = p; }, sol.paths);
  }
  await page.waitForTimeout(+wait);
  if (opt('clicks')) for (const c of opt('clicks').split(';')) { const [x, y] = c.split(',').map(Number); await page.mouse.click(x, y); await page.waitForTimeout(700); }
  await page.screenshot({ path: out });
  if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].join('\n'));
  await browser.close();
})();
