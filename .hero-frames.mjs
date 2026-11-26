import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
await p.goto('http://localhost:4173/', { waitUntil: 'domcontentloaded' });
for (let i = 0; i < 6; i++) { await new Promise(r => setTimeout(r, 450)); await p.screenshot({ path: `/home/claude/tools/hf_${i}.png`, clip: { x: 640, y: 60, width: 800, height: 840 } }); }
await b.close();
