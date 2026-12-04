// Időzítő a Rendelés fül felső sávjában (ugyanaz, mint a Főoldalon)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t78.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:800}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); A.nav({tab:'order'}); }); await p.waitForTimeout(300);

await p.click('.tmrin [data-act=tmrSet][data-s="90"]'); await p.waitForTimeout(1300);

ok(/1:2\d/.test(await p.textContent('.tmrin')), 'Rendelés fülön fut az időzítő');
await p.evaluate(()=>{ tmr.end = Date.now()+300; }); await p.waitForTimeout(800);
ok(!!(await p.$('.tmrin.ring')), 'lejártkor pirosan villog a Rendelés fülön is');
await p.setViewportSize({width:800,height:1200}); await p.evaluate(()=>{tmr.ring=false;tmr.end=Date.now()+60000;tmr.total=60;render();}); await p.waitForTimeout(400);

await p.evaluate(()=>A.nav({tab:'home'})); await p.waitForTimeout(300); ok(await p.isVisible('.tmrbox') && /0:5\d|1:00/.test(await p.textContent('.tmrbox')), 'a Főoldalon ugyanaz az időzítő fut');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
