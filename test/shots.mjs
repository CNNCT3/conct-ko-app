import puppeteer from 'puppeteer-core';
const out = process.argv[2], base = 'http://localhost:5180/';
const runs = [['ceo','dashboard'],['ceo','team'],['employee','dashboard'],['employee','properties'],['landlord','home'],['landlord','statements'],['none',''],['out','']];
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', args:['--no-sandbox']});
for (const [as, h] of runs){
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.setViewport({width:1100, height:900});
  await p.goto(base + '?as=' + as + (h ? '#' + h : ''), {waitUntil:'networkidle0'}); await new Promise(r => setTimeout(r, 600));
  const nav = await p.$$eval('#nav a', a => a.map(x => x.textContent));
  const hero = await p.$eval('#hero', e => e.innerText.replace(/\s+/g,' ').slice(0,160));
  console.log(as, h, '| nav:', nav.join(','), '| hero:', hero, errs.length ? '| ERR ' + errs.join(' ; ') : '');
  await p.screenshot({path:`${out}/${as}-${h||'gate'}.png`, fullPage:false}); await p.close();
}
await b.close();
