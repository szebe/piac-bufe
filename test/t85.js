// Raktárak (Árpád u., Nyúl u.): tétel hozzáadása (meglévő / új raktári, VM), mennyiség, beérkezés, átvitel a büfébe és a másik raktárba, összesítő, beszerzés raktárba, büfé listák érintetlenek
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t85.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:900,height:1000}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); S.isOwner = true; S.tab='stock'; S.invTab='stock'; render(); }); await p.waitForTimeout(150);
const nBufe = await p.evaluate(()=>S.items.length);
await p.click('[data-act=invTab][data-t=wh]'); await p.waitForTimeout(150);
ok(/Árpád u\./.test(await p.textContent('#app')) && /Nyúl u\./.test(await p.textContent('#app')) && /Összesítő/.test(await p.textContent('#app')), 'Készlet → Raktárak: Árpád u., Nyúl u., Összesítő');
// meglévő büfé-tétel az Árpád u.-ba, 10 karton
const sz = await p.evaluate(()=>S.items.find(i=>i.name==='Szalvéta'));
await p.selectOption('#whAddSel', sz.id); await p.fill('#whAddQ', '10'); await p.click('[data-act=whAdd]'); await p.waitForTimeout(250);
ok(await p.evaluate(id => window.__store.get('items/' + id).wh.arpad, sz.id) === 10, 'Szalvéta: Árpád u. 10');
// új, csak raktári VM tétel a Nyúl u.-ba
await p.click('[data-act=whLoc][data-k=nyul]'); await p.fill('#whNewName', 'Tofu'); await p.selectOption('#whNewUnit', 'kg'); await p.click('[data-act=whNewOwn][data-k=v]'); await p.fill('#whAddQ', '5'); await p.click('[data-act=whAdd]'); await p.waitForTimeout(300);
let tofu = await p.evaluate(()=>(S.whItems||[]).find(i=>i.name==='Tofu'));
ok(tofu && tofu.whOnly && tofu.own === 'v' && tofu.wh.nyul === 5, 'új raktári tétel: Tofu 5 kg (VM), Nyúl u.');
ok(await p.evaluate(n => S.items.length === n && !S.items.some(i=>i.name==='Tofu'), nBufe), 'a raktári tétel nem kerül a büfé listájába, leltárába');
await p.evaluate(()=>{ S.invTab='stock'; render(); }); ok(!/Tofu/.test(await p.textContent('#itemList')), 'büfé Készlet listában nincs Tofu'); await p.evaluate(()=>{ S.invTab='wh'; render(); });
// beérkezés + átvitel
await p.click('[data-act=whLoc][data-k=arpad]'); await p.click(`[data-act=whOpen][data-id="${sz.id}"]`); await p.fill(`#whn_${sz.id}`, '2'); await p.click(`[data-act=whMove][data-id="${sz.id}"][data-to=in]`); await p.waitForTimeout(250);
ok(await p.evaluate(id => window.__store.get('items/' + id).wh.arpad, sz.id) === 12, '＋ Beérkezett: Árpád u. 12');
const st0 = await p.evaluate(id => S.items.find(i=>i.id===id).stock, sz.id);
await p.click(`[data-act=whOpen][data-id="${sz.id}"]`).catch(()=>{}); if(!(await p.$(`#whn_${sz.id}`))) await p.click(`[data-act=whOpen][data-id="${sz.id}"]`);
await p.fill(`#whn_${sz.id}`, '3'); await p.click(`[data-act=whMove][data-id="${sz.id}"][data-to=bufe]`); await p.waitForTimeout(250);
const a = await p.evaluate(id => window.__store.get('items/' + id), sz.id);
ok(a.wh.arpad === 9 && a.stock === st0 + 3, '→ Büfébe: Árpád u. 9, büfé +3');
if(!(await p.$(`#whn_${sz.id}`))) await p.click(`[data-act=whOpen][data-id="${sz.id}"]`);
await p.fill(`#whn_${sz.id}`, '4'); await p.click(`[data-act=whMove][data-id="${sz.id}"][data-to=nyul]`); await p.waitForTimeout(250);
ok(await p.evaluate(id => { const w = window.__store.get('items/' + id).wh; return w.arpad === 5 && w.nyul === 4; }, sz.id), '→ Nyúl u.: Árpád u. 5, Nyúl u. 4');
if(!(await p.$(`#whn_${sz.id}`))) await p.click(`[data-act=whOpen][data-id="${sz.id}"]`);
await p.fill(`#whn_${sz.id}`, '50'); await p.click(`[data-act=whMove][data-id="${sz.id}"][data-to=bufe]`); await p.waitForTimeout(150);
ok(await p.evaluate(id => window.__store.get('items/' + id).wh.arpad, sz.id) === 5, 'többet nem lehet átvinni, mint ami van');
// mennyiség választóval
if(!(await p.$(`#whq_${sz.id}`))) await p.click(`[data-act=whOpen][data-id="${sz.id}"]`);
await p.selectOption(`#whq_${sz.id}`, '6'); await p.waitForTimeout(250);
ok(await p.evaluate(id => window.__store.get('items/' + id).wh.arpad, sz.id) === 6, 'mennyiség módosítása választóval: 6');
// büfé tétel nézetében látszik a raktárkészlet
await p.evaluate(id => { S.invTab='stock'; S.openItem = id; render(); }, sz.id); await p.waitForTimeout(100);
ok(/Raktárban: Árpád u\. 6 karton · Nyúl u\. 4 karton/.test(await p.textContent('.item.open')), 'büfé tétel: „Raktárban: Árpád u. 6 · Nyúl u. 4”');
// összesítő
await p.evaluate(()=>{ S.invTab='wh'; S.whLoc='sum'; render(); }); await p.waitForTimeout(100);
const sum = await p.textContent('#app');
ok(/Szalvéta[\s\S]*Árpád u\. 6 · Nyúl u\. 4/.test(sum) && /Tofu[\s\S]*🌱 VM/.test(sum), 'Összesítő: helyenkénti bontás és összesen');
// összesítő: koppintásra módosítható helyenként
await p.click(`[data-act=whSumOpen][data-id="${sz.id}"]`); await p.waitForTimeout(100);
ok(await p.isVisible(`#sq_bufe_${sz.id}`) && await p.isVisible(`#sq_arpad_${sz.id}`) && await p.isVisible(`#sq_nyul_${sz.id}`), 'Összesítő: koppintásra Büfé / Árpád u. / Nyúl u. mennyiség választó');
const stS = await p.evaluate(id => S.items.find(i=>i.id===id).stock, sz.id);
await p.selectOption(`#sq_arpad_${sz.id}`, '7'); await p.waitForTimeout(250);
ok(await p.evaluate(id => window.__store.get('items/' + id).wh.arpad, sz.id) === 7, 'Összesítőből: Árpád u. → 7');
if(!(await p.$(`#sq_bufe_${sz.id}`))) await p.click(`[data-act=whSumOpen][data-id="${sz.id}"]`);
await p.selectOption(`#sq_bufe_${sz.id}`, String(stS + 1)); await p.waitForTimeout(250);
ok(await p.evaluate(id => window.__store.get('items/' + id).stock, sz.id) === stS + 1, 'Összesítőből: büfé készlet +1');
await p.click(`[data-act=whSumOpen][data-id="${tofu.id}"]`); await p.waitForTimeout(100);
await p.fill(`#whEdName_${tofu.id}`, 'Tofu natúr'); await p.click(`[data-act=whEdSave][data-id="${tofu.id}"]`); await p.waitForTimeout(250);
ok(await p.evaluate(id => window.__store.get('items/' + id).name, tofu.id) === 'Tofu natúr', 'raktári tétel átnevezése az Összesítőből');
await p.evaluate(()=>{ render(); });
await p.screenshot({path: __dirname + '/../shot85a.png', fullPage: true});
await p.setViewportSize({width:400,height:860}); await p.evaluate(()=>{ S.f.whSumOpen = null; render(); }); await p.waitForTimeout(100);
ok(await p.evaluate(()=>document.documentElement.scrollWidth <= 400), 'telefonon nem lóg ki az Összesítő');
await p.screenshot({path: __dirname + '/../shot85b.png', fullPage: true}); await p.setViewportSize({width:900,height:1000});
// mozgások
await p.evaluate(()=>{ S.invTab='moves'; render(); }); await p.waitForTimeout(100);
ok(/átvitel/.test(await p.textContent('#app')) && /Árpád u\. → Büfé/.test(await p.textContent('#app')), 'Mozgások: átvitel Árpád u. → Büfé');
// beszerzés a Nyúl u.-i raktárba (raktári tétel)
await p.evaluate(()=>{ S.tab='more'; S.sub='purch'; S.pe=null; render(); }); await p.waitForTimeout(100);
await p.click('[data-act=pNew]'); await p.fill('#pSup', 'Bio bolt'); await p.fill('#pn_0', 'Tofu'); await p.fill('#pq_0', '3'); await p.fill('#pu_0', 'kg'); await p.fill('#pp_0', '1800');
await p.evaluate(id => { S.pe.items[0].itemId = id; S.pe.items[0].own = 'v'; S.pe.pay = 'kartya'; render(); }, tofu.id); await p.waitForTimeout(100);
ok(await p.inputValue('#pl_0') === 'nyul' && !(await p.$('#pl_0 option[value=bufe]')), 'raktári tételnél a „Hova” a saját raktára, büfé nem választható');
await p.click('[data-act=pSave]'); await p.waitForTimeout(400);
ok(await p.evaluate(id => window.__store.get('items/' + id).wh.nyul, tofu.id) === 8 && await p.evaluate(id => window.__store.get('items/' + id).cost, tofu.id) === 1800, 'beszerzés: Tofu Nyúl u. 5 → 8 kg, ár 1800 Ft/kg');
// büfé tétel beszerzése az Árpád u.-i raktárba
await p.click('[data-act=pNew]'); await p.fill('#pSup', 'Metro'); await p.fill('#pn_0', 'Szalvéta'); await p.fill('#pq_0', '2'); await p.fill('#pu_0', 'karton'); await p.fill('#pp_0', '2500');
await p.evaluate(id => { S.pe.items[0].itemId = id; S.pe.pay = 'kartya'; render(); }, sz.id); await p.waitForTimeout(100);
const stB = await p.evaluate(id => S.items.find(i=>i.id===id).stock, sz.id);
await p.selectOption('#pl_0', 'arpad'); await p.waitForTimeout(100); await p.click('[data-act=pSave]'); await p.waitForTimeout(400);
const s2 = await p.evaluate(id => window.__store.get('items/' + id), sz.id);
ok(s2.wh.arpad === 9 && s2.stock === stB, 'beszerzés az Árpád u.-ba: raktár +2, a büfé készlete nem változik');
const pid = await p.evaluate(()=>S.purch.find(x=>x.supplier==='Metro').id);
await p.click(`[data-act=pOpen][data-id="${pid}"]`); await p.click('[data-act=pDel]'); await p.click('[data-act=pDel]'); await p.waitForTimeout(400);
ok(await p.evaluate(id => window.__store.get('items/' + id).wh.arpad, sz.id) === 7, 'beszerzés törlése: a raktár is visszaáll');
// levétel a listáról (0 mennyiségnél), raktári tétel törlése, ha sehol sincs
await p.evaluate(()=>{ S.tab='stock'; S.sub=null; S.invTab='wh'; S.whLoc='nyul'; render(); }); await p.click(`[data-act=whOpen][data-id="${tofu.id}"]`); await p.selectOption(`#whq_${tofu.id}`, '0'); await p.waitForTimeout(250);
await p.click(`[data-act=whOpen][data-id="${tofu.id}"]`); await p.click(`[data-act=whRemove][data-id="${tofu.id}"]`); await p.click(`[data-act=whRemove][data-id="${tofu.id}"]`); await p.waitForTimeout(300);
ok(!(await p.evaluate(id => window.__store.get('items/' + id), tofu.id)), 'üres raktári tétel levétele: törlődik');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
