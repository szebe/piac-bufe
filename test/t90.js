// Beállítások → Kollégák: az Admin (főfiók) két koppintással törölheti egy kolléga elfelejtett (közös fiókos) jelszavát
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t90.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:860}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
ok(await p.evaluate(()=>!!S.cfg.staff.find(s=>s.id==='b').pinHash), 'Böbének van jelszava');
await p.evaluate(()=>{ S.isOwner = true; S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; S.snooze[CASH_ID()]=Date.now()+1e7; renderAlarm(); S.tab='more'; S.sub='settings'; render(); }); await p.waitForTimeout(200);
const btn = '[data-act=staffPinAsk][data-id=b]';
ok(await p.isVisible(btn), 'látszik az „Elfelejtett jelszó törlése” gomb');
await p.click(btn); await p.waitForTimeout(150);
ok(/Biztosan/.test(await p.textContent(btn)) && await p.evaluate(()=>!!S.cfg.staff.find(s=>s.id==='b').pinHash), 'első koppintás csak rákérdez');
await p.click(btn); await p.waitForTimeout(300);
ok(await p.evaluate(()=>!S.cfg.staff.find(s=>s.id==='b').pinHash), 'második koppintás törli a jelszót');
ok(!(await p.$(btn)), 'a gomb eltűnik');
await p.evaluate(()=>{ S.isOwner = false; render(); }); 
ok(!(await p.$('[data-act=staffPinAsk]')), 'nem főfióknak nem látszik');
await b.close(); console.log(fail ? `${fail} HIBA` : 'MIND OK'); process.exit(fail?1:0); })();
