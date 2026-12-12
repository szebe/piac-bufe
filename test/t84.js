// Beszerzés: számla beolvasása (Claude API, itt álválasz), tételek Büfé / Vegán Malac megosztása, készlet növelése, kasszás kiadás megbontva, árnapló, szerkesztés és törlés visszaállítással
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t84.js
const { chromium } = require(process.env.PW||'playwright');
const path = require('path'), fs = require('fs');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:900,height:1000}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
let apiReq = null;
await p.route('https://api.anthropic.com/**', async r => { apiReq = r.request(); const body = JSON.parse(apiReq.postData());
  const isPdf = body.messages[0].content[0].type === 'document';
  await r.fulfill({status:200, contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body: JSON.stringify({content:[{type:'text', text: 'Itt a JSON:\n' + JSON.stringify({supplier:'METRO Cegléd', invNo:'B-123', date:'', total: isPdf ? 9999 : 10600,
    items:[{name:'Szalvéta', qty:2, unit:'karton', price:2500, total:5000},{name:'Zabtej 1 l', qty:4, unit:'db', price:900, total:3600},{name:'Ketchup', qty:2, unit:'db', price:1000, total:2000}]})}]}) }); });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); });
// nem admin: nem látja
await p.evaluate(()=>{ S.isOwner = false; S.tab='more'; S.sub=null; render(); }); await p.waitForTimeout(100);
const adm = await p.evaluate(()=>isAdmin());
ok(adm || !/Beszerzés és árak/.test(await p.textContent('#app')), 'munkatárs nem látja a Beszerzést');
await p.evaluate(()=>{ S.isOwner = true; render(); }); await p.waitForTimeout(100);
ok(/Beszerzés és árak/.test(await p.textContent('#app')), 'admin: Több → Beszerzés és árak');
await p.click('[data-act=goSub][data-sub=purch]'); await p.waitForTimeout(150);
ok(/API-kulcsot/.test(await p.textContent('#app')), 'kulcs nélkül figyelmeztet');
await p.click('[data-act=pTab][data-k=set]'); await p.fill('#aiKey', 'sk-ant-teszt1234'); await p.click('[data-act=aiSave]'); await p.waitForTimeout(200);
ok(await p.evaluate(()=>window.__store.get('config/ai').key === 'sk-ant-teszt1234'), 'API-kulcs mentve');
await p.click('[data-act=pTab][data-k=list]'); await p.waitForTimeout(100);
const stock0 = await p.evaluate(()=>S.items.find(i=>i.name==='Szalvéta').stock);
await p.setInputFiles('#pFile', '/tmp/blokk.jpg'); await p.waitForTimeout(1500);
ok(apiReq && apiReq.headers()['x-api-key'] === 'sk-ant-teszt1234' && apiReq.headers()['anthropic-dangerous-direct-browser-access'] === 'true', 'a fotót a Claude API-nak küldi a kulccsal');
ok(await p.evaluate(()=>S.pe && S.pe.supplier === 'METRO Cegléd' && S.pe.items.length === 3 && S.pe.invNo === 'B-123'), 'tételek kitöltve a válaszból');
ok(await p.evaluate(()=>S.pe.items[0].itemId === S.items.find(i=>i.name==='Szalvéta').id), 'a Szalvéta magától a Készlet-termékhez kötve');
await p.click('[data-act=pOwn][data-i="1"][data-k=v]'); await p.waitForTimeout(100);
ok(/5000|5\s?000/.test(await p.textContent('#pSumB')) || /7\s?000/.test(await p.textContent('#pSumB')), 'büfé részösszeg'); 
ok(/3\s?600/.test(await p.textContent('#pSumV')) && /10\s?600/.test(await p.textContent('#pSumT')), 'VM: 3600, összesen 10 600');
await p.screenshot({path: __dirname + '/../shot84a.png', fullPage: true});
await p.click('[data-act=pSave]'); await p.waitForTimeout(500);
const pid = await p.evaluate(()=>S.purch[0] && S.purch[0].id);
const pd = await p.evaluate(id => window.__store.get('purchases/' + id), pid);
ok(pd && pd.total === 10600 && pd.bufe === 7000 && pd.vm === 3600 && pd.pay === 'kassza', 'mentve: 10 600 (büfé 7000, VM 3600), kasszából');
ok(await p.evaluate(()=>S.items.find(i=>i.name==='Szalvéta').stock) === stock0 + 2, 'Készlet: Szalvéta +2 karton');
ok(await p.evaluate(()=>{ const it = S.items.find(i=>i.name==='Szalvéta'); return it.cost === 2500 && it.costSrc === 'METRO Cegléd'; }), 'Készlet-ár: Szalvéta 2500 Ft/karton (METRO Cegléd)');
const t = await p.evaluate(()=>today());
const cd = await p.evaluate(d => window.__store.get('cash/' + d), t);
ok(cd && cd.exp.some(e => e.pid === pid && e.amt === 10600 && e.vm === 3600), 'kasszazárás: kiadás 10 600 (VM 3600) bekerült');
await p.evaluate(()=>{ S.cashDate = today(); A.goSub({sub:'cash'}); }); await p.waitForTimeout(200);
ok(/ebből 🌱 Vegán Malac beszerzés:\s*3\s?600/.test(await p.textContent('.cashtbl')), 'kasszazárásnál megbontva: ebből Vegán Malac beszerzés 3600');
// kasszazárás mentése megtartja a pid/vm mezőt
await p.evaluate(async()=>{ await saveCashDraft(); }); await p.waitForTimeout(150);
ok(await p.evaluate(d => window.__store.get('cash/' + d).exp.some(e => e.pid && e.vm === 3600), t), 'a kasszazárás mentése nem veszíti el a megbontást');
// árnapló + második vásárlás drágább áron
await p.evaluate(()=>{ A.goSub({sub:'purch'}); }); await p.waitForTimeout(100);
await p.click('[data-act=pNew]'); await p.fill('#pSup', 'Lidl'); await p.fill('#pn_0', 'Szalvéta'); await p.fill('#pq_0', '1'); await p.fill('#pu_0', 'karton'); await p.fill('#pp_0', '2750');
await p.click('#pn_0'); await p.evaluate(()=>render()); await p.waitForTimeout(100); ok(await p.isVisible('[data-act=pLink][data-i="0"]'), 'hasonló névnél felajánlja a Készlet-terméket'); await p.click('[data-act=pLink][data-i="0"]'); await p.waitForTimeout(100);
ok(/Készlet-ár: 2\s?750 Ft\/karton[\s\S]*eddig 2\s?500/.test(await p.textContent('.pit')), 'előnézet: Készlet-ár 2750 (eddig 2500)');
await p.click('[data-act=pPay][data-k=kartya]'); await p.click('[data-act=pSave]'); await p.waitForTimeout(400);
ok(await p.evaluate(d => window.__store.get('cash/' + d).exp.length, t) === 1, 'kártyás fizetés nem kerül a kasszába');
ok(await p.evaluate(()=>{ const it = S.items.find(i=>i.name==='Szalvéta'); return it.cost === 2750 && it.costSrc === 'Lidl' && it.costLog.length === 2; }), 'új beszerzés felülírja a Készlet-árat (2750), az előzmény megmarad');
// régebbi dátumú beszerzés nem írja felül
await p.click('[data-act=pTab][data-k=list]'); await p.click('[data-act=pNew]'); await p.fill('#pDate', '2026-01-05'); await p.fill('#pSup', 'Régi'); await p.fill('#pn_0', 'Szalvéta'); await p.fill('#pq_0', '1'); await p.fill('#pu_0', 'karton'); await p.fill('#pp_0', '1900');
await p.evaluate(()=>{ S.pe.items[0].itemId = S.items.find(i=>i.name==='Szalvéta').id; S.pe.items[0].stockQty = ''; S.pe.pay = 'utalas'; render(); });
await p.click('[data-act=pSave]'); await p.waitForTimeout(400);
ok(await p.evaluate(()=>S.items.find(i=>i.name==='Szalvéta').cost) === 2750, 'régebbi beszerzés nem írja felül az újabb árat');
const oldId = await p.evaluate(()=>S.purch.find(x=>x.supplier==='Régi').id); await p.click(`[data-act=pOpen][data-id="${oldId}"]`); await p.click('[data-act=pDel]'); await p.click('[data-act=pDel]'); await p.waitForTimeout(400);
// kézi ár a Készletben
await p.evaluate(()=>{ const it = S.items.find(i=>i.name==='Szalvéta'); S.tab='stock'; S.invTab='stock'; S.sub=null; S.openItem = it.id; render(); }); await p.waitForTimeout(150);
const sid = await p.evaluate(()=>S.items.find(i=>i.name==='Szalvéta').id);
ok(await p.isVisible(`[id="e_${sid}.cost"]`) && /Lidl/.test(await p.textContent('.item.open')), 'Készlet: ár mező, „Utoljára: Lidl”');
await p.fill(`[id="e_${sid}.cost"]`, '2600'); await p.click(`[data-act=itemUpdate][data-id="${sid}"]`); await p.waitForTimeout(300);
ok(await p.evaluate(id => { const v = window.__store.get('items/' + id); return v.cost === 2600 && v.costSrc === 'kézzel' && v.costLog[0].p === 2600; }, sid), 'kézi ár mentve, naplózva');
ok(/2600 Ft\/karton|2\s?600 Ft\/karton/.test(await p.textContent('#itemList')), 'a listában az admin látja az árat');
await p.evaluate(()=>{ S.tab='more'; A.goSub({sub:'purch'}); });
await p.click('[data-act=pTab][data-k=price]'); await p.waitForTimeout(100);
ok(/Szalvéta[\s\S]*2750|Szalvéta[\s\S]*2\s?750/.test(await p.textContent('#app')) && /▲ \+10%/.test(await p.textContent('#app')), 'Árak: Szalvéta 2750/karton, ▲ +10%');
await p.click('[data-act=pPriceOpen]'); await p.waitForTimeout(100);
await p.screenshot({path: __dirname + '/../shot84b.png', fullPage: true});
// szerkesztés: szalvéta 2 → 3 karton
await p.click('[data-act=pTab][data-k=list]'); await p.click(`[data-act=pOpen][data-id="${pid}"]`); await p.waitForTimeout(100);
await p.fill('#psq_0', '3'); await p.fill('#pq_0', '3'); await p.click('[data-act=pSave]'); await p.waitForTimeout(400);
ok(await p.evaluate(()=>S.items.find(i=>i.name==='Szalvéta').stock) === stock0 + 4, 'szerkesztés: a készlet csak a különbséggel nő (+1)');
ok(await p.evaluate(()=>S.items.find(i=>i.name==='Szalvéta').cost) === 2600, 'a korábbi beszerzés javítása nem írja felül a későbbi (kézi) árat');
// törlés: készlet és kassza vissza
await p.click(`[data-act=pOpen][data-id="${pid}"]`); await p.click('[data-act=pDel]'); await p.click('[data-act=pDel]'); await p.waitForTimeout(500);
ok(await p.evaluate(()=>S.items.find(i=>i.name==='Szalvéta').stock) === stock0 + 1 && !(await p.evaluate(id => window.__store.get('purchases/' + id), pid)), 'törlés: készlet visszaáll, beszerzés törölve');
ok(await p.evaluate(d => window.__store.get('cash/' + d).exp.filter(e => e.pid).length, t) === 0, 'törlés: a kasszás kiadás is kikerül');
// PDF
await p.click('[data-act=pTab][data-k=list]').catch(()=>{}); fs.writeFileSync('/tmp/szla.pdf', '%PDF-1.4 teszt');
await p.setInputFiles('#pFile', '/tmp/szla.pdf'); await p.waitForTimeout(1000);
ok(JSON.parse(apiReq.postData()).messages[0].content[0].source.media_type === 'application/pdf' && /eltér a számla végösszegétől/.test(await p.textContent('#app')), 'PDF is megy; eltérő végösszegnél figyelmeztet');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
