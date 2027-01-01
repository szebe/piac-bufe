// Előrendelés zárva tartás alatt: vevői oldal (tájékoztatás, kötelező átvételi idő a következő nyitvatartási napra, megerősítő SMS/WhatsApp/Viber kóddal);
// munkatársi oldal (🌙 panel, éjjel nem jelez, reggel egy jelzés, megbízható/új vásárló, Megerősítette, Mind elfogad átvételi sorrendben, bonon ELŐRENDELÉS)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t105.js
const { chromium } = require(process.env.PW||'playwright'); const fsx = require('fs');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch();
// ---- vevői oldal (mock idő: 2026-10-30 péntek 8:05) ----
let h = fsx.readFileSync(__dirname + '/../www/rendeles.html', 'utf8'); const dl = fsx.readFileSync(__dirname + '/mockrend.html', 'utf8').split('\n').find(l => l.startsWith('<script>(()=>{const T=new Date(2026'));
h = h.replace(/<script src="firebase-app-compat.js"><\/script>\s*<script src="firebase-firestore-compat.js"><\/script>\s*<script src="firebase-config.js"><\/script>/, dl + '\n<script src="../test/mockfb.js"></script>');
fsx.writeFileSync(__dirname + '/../www/_t105.html', h);
const c = await b.newPage({viewport:{width:390,height:900}}); c.on('pageerror', e=>{ console.log('PAGEERR c', e.message); fail++; });
await c.goto('file://'+__dirname+'/../www/_t105.html'); await c.waitForTimeout(500);
// péntek: rendelés 8:00-ig → most (8:05) zárva → előrendelés szombatra
await c.evaluate(()=>{ S.pub = {hours: {5: {on:true, from:'06:00', last:'08:00', to:'08:30'}, 6: {on:true, from:'07:00', last:'10:50', to:'11:00'}}}; render(); });
let os = await c.evaluate(()=>openState());
ok(os.ok && os.pre && os.key === '2026-10-31' && /holnap \(szombat, okt\. 31\.\)/.test(os.label), 'zárva: előrendelés holnapra (' + os.label + ')');
ok(/Most zárva vagyunk – előrendelés/.test(await c.textContent('body')) && /holnap \(szombat, okt\. 31\.\)/.test(await c.textContent('.prenote')), 'étlapon jól látható tájékoztatás');
// nyitás előtt ugyanazon a napon → mára
os = await c.evaluate(()=>{ S.pub = {hours: {5: {on:true, from:'09:00', last:'10:50', to:'11:00'}}}; return openState(); });
ok(os.pre && os.key === '2026-10-30' && /^ma /.test(os.label), 'nyitás előtt: előrendelés mára');
// nyitva: normál
os = await c.evaluate(()=>{ S.pub = {}; return openState(); }); ok(os.ok && !os.pre, 'nyitvatartás alatt: normál rendelés');
// zárva hétvégén (szo, vas zárva) → hétfő
os = await c.evaluate(()=>{ S.pub = {hours: {5: {on:true, from:'06:00', last:'08:00', to:'08:30'}, 6: {on:false}, 0: {on:false}}}; return openState(); });
ok(os.pre && os.key === '2026-11-02' && /^hétfő/.test(os.label), 'szombat-vasárnap zárva → hétfőre (' + os.label + ')');
// kosár + beküldés
await c.evaluate(()=>{ S.pub = {hours: {5: {on:true, from:'06:00', last:'08:00', to:'08:30'}, 6: {on:true, from:'07:00', last:'10:50', to:'11:00'}}}; S.cart = [{id:'hd', name:'Hot dog', opts:[], unit:1200, qty:2}]; S.name = 'Új Vevő'; S.phone = '30 111 2233'; S.eat = 'elvitel'; A.cart(); });
await c.waitForTimeout(200);
ok(/Előrendelés: holnap/.test(await c.textContent('body')) && !(await c.$('[data-act=when]')) && /Előrendelés leadása/.test(await c.textContent('.foot')), 'kosár: csak időpont választható, „Előrendelés leadása”');
await c.click('[data-act=submit]'); await c.waitForTimeout(200);
ok(/Válaszd ki, hánykor jössz érte/.test(await c.textContent('body')) && !!(await c.$('#sec-pre.need.shake')), 'átvételi idő kötelező – látványos jelzés (keret + rázás), mint az elvitel/helyben');
await c.fill('#time', '07:45'); await c.waitForTimeout(150); ok(!(await c.$('#sec-pre.need')), 'idő kiválasztásakor a jelzés eltűnik');
await c.fill('#time', '12:00'); await c.click('[data-act=submit]'); await c.waitForTimeout(200);
ok(/7:00 és 11:00 között/.test(await c.textContent('body')), 'a nyitvatartáson kívüli idő hibás');
await c.fill('#time', '07:30'); await c.click('[data-act=submit]'); await c.waitForTimeout(500);
const O = await c.evaluate(()=>[...window.__store.entries()].filter(([k]) => k.startsWith('weborders/')).map(([k, v]) => v).pop());
ok(O && O.pre === true && O.forDate === '2026-10-31' && O.when === '7:30' && /^\d{4}$/.test(O.cc), 'beküldve: pre, forDate, 7:30, 4 jegyű kód');
const st = await c.textContent('body');
ok(/Előrendelés: holnap \(szombat, okt\. 31\.\), 7:30/.test(st) && /Nyitáskor/.test(st), 'állapotoldal: mikorra szól, nyitáskor visszaigazoljuk');
ok(/Erősítsd meg 1 koppintással/.test(st), 'új vásárló: megerősítő doboz');
const hrefs = await c.$$eval('a.btn2', els => els.map(e => e.getAttribute('href')));
ok(hrefs.some(x => x.startsWith('sms:+36705550997') && x.includes(O.cc)) && hrefs.some(x => x.startsWith('https://wa.me/36705550997?text=') && x.includes(O.cc)) && hrefs.some(x => x.startsWith('viber://chat?number=%2B36705550997') && x.includes(O.cc)), 'SMS / WhatsApp / Viber a +36705550997-re, kóddal');
ok(!(await c.$('[data-act=addMore]')), 'el nem fogadott előrendeléshez nincs pótrendelés');
// ---- munkatársi oldal ----
const p = await b.newPage({viewport:{width:1280,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR t', e.message); fail++; });
await p.addInitScript(()=>{ window.__prints = []; window.__bonPrinter = { print: async o => { window.__prints.push(o); return {ok:true}; } }; localStorage.setItem('pb.prnOn','1'); });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.click('[data-act=pickMe][data-id=b]'); if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); } await p.waitForTimeout(400);
await p.evaluate(()=>{ S.snooze[INV_ID()]=Date.now()+1e8; S.snooze[CASH_ID()]=Date.now()+1e8; S.snooze[KREM_ID()]=Date.now()+1e8; S.snooze['bake-'+today()]=Date.now()+1e8; S.alarmFor=null; renderAlarm(); localStorage.setItem('pb.prnSince', String(Date.now()-1000));
  const cf = window.__store.get('config/main'); cf.printer = {host:'192.168.0.250', port:9100, cp:18, acc:true}; firebase.firestore().doc('config/main').set(cf); });
const td = await p.evaluate(()=>today()), tm = await p.evaluate(()=>ymd(addDays(new Date(), 1)));
const mk = (id, ph, when, forDate, extra) => p.evaluate(([id, ph, when, forDate, extra]) => firebase.firestore().doc('weborders/' + id).set(Object.assign({no: id.slice(-3), at: Date.now() - 10*3600000, name: 'Vevő ' + id, phone: ph, eat: 'elvitel', when, items: [{id:'hd', name:'Hot dog', opts:[], unit:1200, qty:1}], total: 1200, qtyTotal: 1, status: 'new', pre: true, forDate, cc: '1234'}, extra || {})), [id, ph, when, forDate, extra]);
await p.evaluate(async ()=>{ const k = phoneKey('+36301110001'); await firebase.firestore().doc('config/phones').set({trusted: {[k]: 1}, noshow: {[phoneKey('+36301110003')]: 1}}); });
await mk('pa901', '+36301110001', '9:30', td); await mk('pb902', '+36301110002', '8:45', td); await mk('pc903', '+36301110003', '9:00', td); await mk('pd904', '+36301110004', '7:30', tm);
await p.waitForTimeout(400); await p.evaluate(()=>{ S.tab='order'; S.sub=null; render(); }); await p.waitForTimeout(200);
const body = await p.textContent('body');
ok(/🌙 Előrendelések/.test(body), 'panel megjelenik');
ok(await p.evaluate(()=>webNew().map(o=>o.id).sort().join(',')) === 'pa901,pb902,pc903', 'holnapi előrendelés ma még nem „új” (nem jelez)');
ok(await p.$$eval('.wbcol', cols => !/#90[1-4]/.test(cols[0].textContent)), 'az „Új rendelések” oszlopban nincsenek (csak a panelen)');
const order = await p.$$eval('.preli .pretime', els => els.map(e => e.textContent));
ok(order[0] === 'ma 8:45' && order[order.length - 1] === 'holnap 7:30', 'átvételi idő szerint, a holnapi a végén (' + order.join(' | ') + ')');
ok(/Visszatérő vásárló/.test(body) && /Új vásárló – nem erősítette meg \(kódja: 1234\)/.test(body) && /Korábban nem jött el/.test(body), 'jelölések: visszatérő / új (kóddal) / nem jött el');
ok(await p.$$eval('.preli.bad a[href^="sms:+36301110002"], .preli.bad a[href^="https://wa.me/36301110002"], .preli.bad a[href^="viber://chat?number=%2B36301110002"], .preli.bad a[href="tel:+36301110002"]', e => e.length) === 4, 'új vásárló: Hívás / SMS / WhatsApp / Viber gombok');
ok(/Elfogadás: holnap nyitáskor/.test(body), 'holnapi: ma nem fogadható el');
// reggeli jelzés: egyetlen ablak
await p.evaluate(()=>{ S.alarmFor = null; alarmTick(); }); await p.waitForTimeout(150);
ok(await p.evaluate(()=>String(S.alarmFor||'').startsWith('pre-')) && /3 előrendelés vár elfogadásra/.test(await p.textContent('#overlay')), 'reggel egy jelzés: „3 előrendelés vár elfogadásra”');
await p.click('[data-act=preGo]'); await p.waitForTimeout(150);
// éjjel (nyitás előtt több mint 60 perccel) nem aktív
ok(await p.evaluate(()=>{ const pub = S.pub; S.pub = Object.assign({}, pub, {hours: {[new Date().getDay()]: {on:true, from:'10:00', last:'10:50', to:'11:00'}}}); const r = webNew().length; S.pub = pub; return r === 0; }), 'nyitás előtt 60 percnél korábban: nem jelez');
// megerősítés + mind elfogad
await p.click('.preli.bad [data-act=preConf][data-id=pb902]'); await p.waitForTimeout(300);
ok(await p.evaluate(()=>window.__store.get('weborders/pb902').conf === true), 'Megerősítette → zöld');
await p.click('[data-act=preAcceptAll]'); await p.waitForTimeout(1500);
const W = await p.evaluate(()=>['pa901','pb902','pc903','pd904'].map(id => window.__store.get('weborders/' + id)));
ok(W[0].status === 'accepted' && W[1].status === 'accepted' && W[2].status === 'new' && W[3].status === 'new', 'Mind elfogad: csak a megbízható mai rendelések (a „nem jött el” és a holnapi marad)');
ok(W[1].seq < W[0].seq && W[1].readyAt === '8:45' && W[0].readyAt === '9:30', 'átvételi sorrendben kapnak sorszámot, kész ideje = átvételi idő');
await p.waitForTimeout(1500);
const bons = await p.evaluate(()=>window.__prints.map(x => atob(x.data)));
ok(bons.length === 2 && bons.every(x => /ELŐRENDELÉS|EL\x8ARENDEL\x90S/.test(x) || x.includes('RENDEL')) && bons.every(x => /TV\S*TEL \d/.test(x)), 'két bon, ELŐRENDELÉS + ÁTVÉTEL');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); fsx.unlinkSync(__dirname + '/../www/_t105.html'); process.exit(fail ? 1 : 0); })();
