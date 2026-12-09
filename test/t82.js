// Voucherek: felvétel (szabad szöveg + gyorsgombok, opcionális telefon), névsor / felvételi sorrend, keresés, szerkesztés, beváltás, visszaállítás, törlés
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t82.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:860}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); A.nav({tab:'order'}); }); await p.waitForTimeout(300);
ok(await p.isVisible('[data-act=vchOpen]'), 'Rendelés fül: ott a 🎟 Voucher gomb');
await p.click('[data-act=vchOpen]'); await p.waitForTimeout(200);
const add = async (name, what, phone, quick) => { await p.click('[data-act=vchNew]'); await p.fill('#vchName', name); if(what) await p.fill('#vchWhat', what);
  if(quick) for(const q of quick) await p.click(`[data-act=vchQuick][data-t="${q}"]`); if(phone) await p.fill('#vchPhone', phone); await p.click('[data-act=vchSave]'); await p.waitForTimeout(250); };
await add('Zoltán', '', '', ['1 ingyen étel', '1 ingyen kávé']);
await add('Ábel', 'ingyen ebéd a születésnapján', '30 123 4567');
await add('Kati', '2 ingyen kávé', '');
const openV = async id => { if(await p.$(`.vchmini[data-id="${id}"]`)) await p.click(`.vchmini[data-id="${id}"]`); await p.waitForTimeout(80); };
const names = async () => p.$$eval('section.card .vchmn', els => els.map(e => e.textContent));
ok(await p.locator('.vchmini').count() === 3 && await p.evaluate(()=>S.vouchers.length) === 3, 'minden voucher csak egyszer látszik (nem duplán)');
ok(JSON.stringify(await p.evaluate(()=>S.vouchers.find(v=>v.name==='Zoltán').what)) === '"1 ingyen étel + 1 ingyen kávé"', 'gyorsgombok összefűzik a szöveget');
await p.click('[data-act=vchSortSet][data-k=time]'); await p.waitForTimeout(100);
ok(JSON.stringify(await names()) === '["Zoltán","Ábel","Kati"]', 'felvételi sorrend');
await p.click('[data-act=vchSortSet][data-k=abc]'); await p.waitForTimeout(100);
ok(JSON.stringify(await names()) === '["Ábel","Kati","Zoltán"]', 'névsor (magyar ábécé szerint)');
ok(/30 123 4567/.test(await p.textContent('.vchmini >> nth=0')), 'kis kártyán: név, mit kap, telefon');
ok(!(await p.$('#vchQ')), 'nincs keresőmező');
const aid = await p.evaluate(()=>S.vouchers.find(v=>v.name==='Ábel').id);
await p.click(`.vchmini[data-id="${aid}"]`); await p.waitForTimeout(100);
ok(await p.isVisible('.vchopen [data-act=vchUse]') && await p.locator('.vchopen a[href="tel:301234567"]').count() === 1, 'koppintásra kinyílik: Beváltás, Szerk., törlés, hívható telefon');
await p.screenshot({path: __dirname + '/../shot82.png', fullPage: true});
await p.click('[data-act=vchClose]'); await p.waitForTimeout(100);
// valódi Firestore-sorrend: a helyi pillanatkép már a mentés közben megérkezik → nem lehet dupla
await p.evaluate(()=>{ const ow = window.write; window.write = async (path, fn) => { await ow(path, fn); const id = path.split('/')[1]; if(!S.vouchers.some(v=>v.id===id)) S.vouchers = [...S.vouchers, {id, name:'Dóra', what:'1 ingyen tea', phone:'', used:false, by:S.me, at:Date.now()}]; }; });
const dn = await p.evaluate(async()=>{ Object.assign(S.f, {vchEdit:'new', vchName:'Dóra', vchWhat:'1 ingyen tea', vchPhone:''}); await A.vchSave(); return [S.vouchers.filter(v=>v.name==='Dóra').length, document.querySelectorAll('.vchmini').length - [...document.querySelectorAll('.vchmn')].filter(e=>e.textContent!=='Dóra').length]; });
ok(dn[0] === 1 && dn[1] === 1, 'ha a felhőfrissítés előbb ér ide, akkor is csak egyszer látszik');
await p.waitForTimeout(200);
await p.evaluate(async()=>{ const v = S.vouchers.find(v=>v.name==='Dóra'); S.f.vchDelSure = v.id; await A.vchDel({id: v.id}); S.f.vchEdit = null; render(); });
// üres név nem menthető
await p.click('[data-act=vchNew]'); await p.click('[data-act=vchSave]'); await p.waitForTimeout(100);
ok(await p.evaluate(()=>S.vouchers.length) === 3 && await p.isVisible('.vchform'), 'üres név: nem menti');
await p.click('[data-act=vchCancel]');
// szerkesztés
const kid = await p.evaluate(()=>S.vouchers.find(v=>v.name==='Kati').id);
await p.click(`.vchmini[data-id="${kid}"]`); await p.click(`[data-act=vchEditOpen][data-id="${kid}"]`); await p.fill('#vchWhat', '3 ingyen kávé'); await p.click('[data-act=vchSave]'); await p.waitForTimeout(200);
ok(await p.evaluate(id => window.__store.get('vouchers/' + id).what, kid) === '3 ingyen kávé', 'szerkesztés mentve');
// beváltás (két koppintás)
await openV(kid); await p.click(`[data-act=vchUse][data-id="${kid}"]`); await p.waitForTimeout(100);
ok(await p.evaluate(id => !window.__store.get('vouchers/' + id).used, kid), 'első koppintásra még nem váltja be');
await p.click(`[data-act=vchUse][data-id="${kid}"]`); await p.waitForTimeout(200);
ok(await p.evaluate(id => window.__store.get('vouchers/' + id).used === true, kid) && JSON.stringify(await names()) === '["Ábel","Zoltán"]', 'beváltva: kikerül az érvényesek közül');
ok(/Beváltott/.test(await p.textContent('details')), 'a beváltottak külön, összecsukva');
ok(await p.evaluate(id => { const v = window.__store.get('vouchers/' + id); return v.name === 'Kati' && v.what === '3 ingyen kávé' && v.phone === '' && v.by; }, kid), 'beváltás után a név, a szöveg és a felvevő megmarad az adatbázisban');
await p.click('details summary'); await p.waitForTimeout(100); await openV(kid); await p.click(`[data-act=vchUndo][data-id="${kid}"]`); await p.waitForTimeout(200);
ok(await p.evaluate(id => window.__store.get('vouchers/' + id).used === false, kid), 'visszaállítás: újra érvényes');
// törlés (két koppintás)
const zid = await p.evaluate(()=>S.vouchers.find(v=>v.name==='Zoltán').id);
await openV(zid); await p.click(`[data-act=vchDel][data-id="${zid}"]`); await p.click(`[data-act=vchDel][data-id="${zid}"]`); await p.waitForTimeout(200);
ok(await p.evaluate(id => !window.__store.get('vouchers/' + id), zid), 'törlés');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
