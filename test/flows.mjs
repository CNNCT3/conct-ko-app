import puppeteer from 'puppeteer-core';
const base = 'http://localhost:5180/', out = process.argv[2];
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', args:['--no-sandbox']});
const wait = ms => new Promise(r => setTimeout(r, ms));
async function page(as, h){ const p = await b.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.setViewport({width:1000,height:900}); await p.goto(base + '?as=' + as + '#' + h, {waitUntil:'networkidle0'}); await wait(500); return p; }
const txt = (p, s) => p.$eval(s, e => e.innerText.replace(/\s+/g,' '));
// employee: property detail hides landlord + money, no delete
let p = await page('employee', 'properties');
await p.click('[data-open][data-id="p1"]'); await wait(300);
let t = await txt(p, '.sheet'); console.log('EMP detail landlord?', /Landlord|Nightly/.test(t), '| delete?', /Delete/.test(t), '| money section?', /Money/.test(t));
await p.click('[data-act="edit"]'); await wait(300);
console.log('EMP form fields:', await p.$$eval('#frm .fld span', a => a.map(x => x.textContent).join(',')));
await p.click('[data-act="close"]'); await wait(200); await p.keyboard.press('Escape');
await p.goto(base + '?as=employee#maintenance', {waitUntil:'networkidle0'}); await wait(400);
await p.click('.hact [data-act="new"]'); await wait(300);
await p.type('#f_title', 'Fix door lock'); await p.select('#f_propertyId', 'p2'); await p.click('#fsave'); await wait(500);
console.log('EMP job added:', (await txt(p, '#body')).includes('Fix door lock'), p.errs);
// landlord: report an issue
p = await page('landlord', 'home');
await p.click('.hact [data-act="new"]'); await wait(300);
console.log('LL form:', await txt(p, '#frm .sh'), '|', await p.$$eval('#frm .fld span', a => a.map(x => x.textContent).join(',')), '| props:', await p.$$eval('#f_propertyId option', a => a.map(x => x.textContent).join('/')));
await p.type('#f_title', 'Dripping tap'); await p.select('#f_propertyId', 'p1'); await p.click('#fsave'); await wait(500);
console.log('LL toast:', await txt(p, '#toast'), '| listed:', (await txt(p, '#body')).includes('Dripping tap'));
await p.click('[data-open][data-c="bookings"]'); await wait(300); t = await txt(p, '.sheet');
console.log('LL booking sheet edit?', /Edit|Delete|Clean/.test(t), '| guest name shown?', /Lena/.test(t));
await p.screenshot({path: out + '/ll-booking.png'});
// CEO: preview landlord, then back
p = await page('ceo', 'team');
await p.select('#pvl', 'l2'); await p.click('[data-act="preview"][data-r="landlord"]'); await wait(400);
console.log('CEO preview:', await txt(p, '#note'), '| nav', await p.$$eval('#nav a', a => a.map(x => x.textContent).join(',')), '| props', await txt(p, '#body').then(s => s.slice(0, 120)));
await p.screenshot({path: out + '/ceo-preview.png'});
await p.click('[data-act="endpreview"]'); await wait(300); console.log('back:', await p.$$eval('#nav a', a => a.length));
// CEO approve pending person as employee
await p.select('[data-acc="role"][data-id="u-new"]', 'employee'); await wait(500);
console.log('pending after:', await txt(p, '.figs'), p.errs);
// mobile
p = await page('employee', 'dashboard'); await p.setViewport({width:390, height:844}); await wait(300); await p.screenshot({path: out + '/emp-mobile.png'});
p = await page('out', ''); await p.setViewport({width:390, height:844}); await p.type('#lemail', 'kosi@example.com'); await p.click('#lgo'); await wait(300); console.log('login step2:', await txt(p, '#main')); await p.screenshot({path: out + '/login-mobile.png'});
await b.close();
