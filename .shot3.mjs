import puppeteer from 'puppeteer-core';
const [url, w, h, ...sels] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: +w, height: +h });
const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.goto(url, { waitUntil: 'networkidle0' }); await new Promise(r=>setTimeout(r,4500));
let i=0;
for (const s of sels) { const [sel, off] = s.split('@'); await p.evaluate((sel, off) => { const el = document.querySelector(sel); scrollTo(0, el.getBoundingClientRect().top + scrollY + (+off||0) * innerHeight); }, sel, off); await new Promise(r => setTimeout(r, 1600)); await p.screenshot({ path: `/home/claude/tools/n_${w}_${i++}.png` }); }
console.log('errors', errs); await b.close();
