// Főoldali időzítő + fagyasztó a lap alján (álFirebase)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t71.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch();
const p = await b.newPage({viewport:{width:400,height:880}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); S.tab='home'; render(); });
const order = await p.evaluate(()=>[...document.querySelectorAll('#app .stack > *')].map(e => e.getAttribute('aria-label') || '').filter(Boolean));
ok(order[0] === 'Időzítő', 'az időzítő van fent a fagyasztó helyén: ' + order.join(', '));
ok(order[order.length-1] === 'Fagyasztó', 'a fagyasztó a lap legalján');
await p.screenshot({path:'shot71a.png'});
await p.click('[data-act=tmrSet][data-s="90"]'); await p.waitForTimeout(1300);
let t = await p.textContent('#tmrClock'); ok(/^1:(29|28)$/.test(t), 'másfél perc indul és számol vissza: ' + t);
await p.click('[data-act=tmrAdd]'); await p.waitForTimeout(400);
t = await p.textContent('#tmrClock'); ok(/^2:2\d$/.test(t), '+1 perc hozzáadva: ' + t);
await p.screenshot({path:'shot71b.png'});
ok(await p.evaluate(()=>updBusy()), 'futó időzítő alatt nincs automatikus app-frissítés (újratöltés)');
// lejárat: előre tekerjük – egyszer szól, nem kell leállítani, magától visszaáll
await p.evaluate(()=>{ unlockSound(); window.__tmrPlayed = 0; tmr.end = Date.now() + 300; }); await p.waitForTimeout(700);
ok(await p.isVisible('text=Lejárt!'), 'lejáratkor kiírja: Lejárt!');
ok(!(await p.isVisible('text=Kész – leállítom')), 'nincs kötelező leállítás gomb');
ok(await p.evaluate(()=>window.__tmrPlayed) === 1, 'a hang pontosan egyszer szólt');
ok(await p.evaluate(()=>!!tmrBuf), 'a 2×4 pittyenés hangfájl betöltődött (nem a tartalék sípolás szól)');
await p.screenshot({path:'shot71c.png'});
await p.waitForTimeout(1000); ok(await p.isVisible('text=Lejárt!'), 'a hang alatt (kb. 1,5 mp-nél) még látszik a Lejárt!');
await p.waitForTimeout(1200);
ok(!(await p.isVisible('text=Lejárt!')) && await p.evaluate(()=>!tmr.end && !localStorage.getItem('pb.tmrEnd')), 'a hang végén (kb. 2 mp) eltűnik, alaphelyzet');
await p.waitForTimeout(1500); ok(await p.evaluate(()=>window.__tmrPlayed) === 1, 'nem ismétli a hangot');
// újraindítás után is megmarad
await p.click('[data-act=tmrSet][data-s="120"]'); await p.waitForTimeout(200);
await p.reload(); await p.waitForTimeout(500);
ok(await p.evaluate(()=>tmr.end > Date.now() + 100000), 'az app újratöltése után is fut tovább');
// tétlen +1 perc = 1 perc indul
await p.evaluate(()=>A.tmrStop()); await p.evaluate(()=>A.tmrAdd());
ok(await p.evaluate(()=>tmr.total === 60), 'állásból a +1 perc 1 percet indít');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
