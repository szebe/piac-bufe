// Online rendelési idő naponként: appban állítható (public/menu.hours), a rendelőoldal ez alapján nyit/zár, fejléc, időpont-ellenőrzés
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t95.js
const { chromium } = require(process.env.PW||'playwright'); const fsx = require('fs');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch();
// tablet: beállítás
const p = await b.newPage({viewport:{width:1280,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR t', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.click('[data-act=pickMe][data-id=tamas]'); if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); } await p.waitForTimeout(400);
await p.evaluate(()=>{ S.snooze[INV_ID()]=Date.now()+1e7; S.snooze[CASH_ID()]=Date.now()+1e7; S.alarmFor=null; renderAlarm(); S.tab='order'; S.sub=null; S.webCtl=true; render(); }); await p.waitForTimeout(200);
ok(/Rendelési idő:.*Hét 6:30–10:50.*Ked 5:30–10:50.*Sze 6:30–10:50.*Csü 6:30–10:50.*Pén 5:30–10:50.*Szo 5:30–10:50/.test(await p.textContent('body')), 'alapértelmezés: H/Sze/Cs 6:30, többi nap 5:30');
await p.click('[data-act=whHoursEdit]'); await p.waitForTimeout(100);
await p.fill('#wh_from_6', '07:00'); await p.fill('#wh_last_6', '12:30'); await p.fill('#wh_to_6', '13:00');
await p.uncheck('#wh_on_0');
await p.evaluate(()=>render()); await p.waitForTimeout(100); // újrarajzolás közben megmarad
ok(await p.inputValue('#wh_from_6') === '07:00' && !(await p.isChecked('#wh_on_0')), 'szerkesztés közbeni újrarajzolás nem veszíti el a beírtat');
await p.fill('#wh_last_1', '05:00'); await p.click('[data-act=whHoursSave]'); await p.waitForTimeout(200);
ok(!(window => true)() || !(await p.evaluate(()=>(window.__store.get('public/menu')||{}).hours)), 'hibás idő (vége a kezdés előtt): nem ment');
await p.fill('#wh_last_1', '10:50'); await p.click('[data-act=whHoursSave]'); await p.waitForTimeout(300);
const H = await p.evaluate(()=>window.__store.get('public/menu').hours);
ok(H[6].from === '07:00' && H[6].last === '12:30' && H[6].to === '13:00' && H[0].on === false && H[1].on === true && H[5].from === '05:30', 'mentve: szombat 7:00–12:30 (átvétel 13:00), vasárnap zárva');
ok(/Szo 7:00–12:30/.test(await p.textContent('body')) && /Vas zárva/.test(await p.textContent('body')), 'összegző sor frissült');
// vásárlói oldal (mock nap: 2026-10-30 péntek 8:05)
let h = fsx.readFileSync(__dirname + '/../www/rendeles.html', 'utf8'); const dl = fsx.readFileSync(__dirname + '/mockrend.html', 'utf8').split('\n').find(l => l.startsWith('<script>(()=>{const T=new Date(2026'));
h = h.replace(/<script src="firebase-app-compat.js"><\/script>\s*<script src="firebase-firestore-compat.js"><\/script>\s*<script src="firebase-config.js"><\/script>/, dl + '\n<script src="mockfb.js"></script>').replace('src="qrcode.js"', 'src="../www/qrcode.js"');
fsx.writeFileSync(__dirname + '/_mr95.html', h);
const c = await b.newPage({viewport:{width:390,height:900}}); c.on('pageerror', e=>{ console.log('PAGEERR c', e.message); fail++; });
await c.goto('file://'+__dirname+'/_mr95.html'); await c.waitForTimeout(500);
const st = hrs => c.evaluate(hrs => { S.pub = {live: true, hours: hrs}; render(); return openState(); }, hrs);
let o = await st({}); ok(o.ok === true, 'péntek 8:05, alap idő: rendelhető');
ok(/Cegléd • 5:30–11:00/.test(await c.textContent('header')), 'fejléc (péntek, piaci nap): Cegléd • 5:30–11:00');
o = await st({5: {on: true, from: '09:00', last: '10:50', to: '11:00'}}); ok(o.ok && o.pre && o.key === '2026-10-30' && o.from === '09:00', 'péntek 9:00-tól: nyitás előtt előrendelés mára (' + o.msg + ')');
o = await st({5: {on: true, from: '06:00', last: '08:00', to: '08:30'}, 6: {on: true, from: '07:00', last: '12:30', to: '13:00'}}); ok(o.ok && o.pre && o.key === '2026-10-31' && o.from === '07:00', 'péntek rendelés vége 8:00 → előrendelés holnapra 7:00-tól (' + o.msg + ')');
o = await st({5: {on: false}, 6: {on: false}, 0: {on: false}}); ok(o.ok && o.pre && o.key === '2026-11-02', 'péntek–vasárnap zárva → előrendelés hétfőre (' + o.msg + ')');
ok(/Cegléd • Most zárva/.test(await c.textContent('header')), 'fejléc: Cegléd • Most zárva');
ok(await c.evaluate(()=>{ S.pub = {live:true, hours:{5:{on:true, from:'09:00', last:'10:50', to:'11:00'}}}; render(); return /Cegléd • Most zárva/.test(document.querySelector('header').textContent); }), 'nyitás előtt (8:05, nyitás 9:00): Most zárva');
// átvételi idő ellenőrzés a nap záró ideje szerint
await c.evaluate(() => { S.pub = {live: true, hours: {5: {on: true, from: '06:00', last: '10:50', to: '09:30'}}}; render(); });
ok(await c.evaluate(()=>{ S.screen='cart'; S.when='time'; render(); const t = document.getElementById('time'); return t && t.max === '09:30' && t.min === '06:00'; }), 'időválasztó: min/max a mai nap szerint');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
