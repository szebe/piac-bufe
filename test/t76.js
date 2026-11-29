// Pecsét: 4 jegyű kártyaszám + pecsét a pultos rendelésből + beváltás csak QR/teljes számmal (álFirebase)
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:800}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); });
const store = () => p.evaluate(()=>Object.fromEntries([...window.__store.entries()].filter(([k])=>/^loy/.test(k))));
// 1) Pecsét oldal, mobilszámmal, első pecsét → kártyaszám
await p.evaluate(()=>A.loyOpen()); await p.waitForTimeout(200);
await p.fill('#loyPh','30 123 4567'); await p.click('[data-act=loyFind]'); await p.waitForTimeout(400);
await p.click('[data-act=loyPick][data-k=hd]'); await p.click('[data-act=loyGive]'); await p.waitForTimeout(600);
let st = await store(); const doc1 = Object.entries(st).find(([k,v])=>k.startsWith('loyalty/') && v.f && v.f.length)[1];
ok(/^\d{4}$/.test(doc1.code), 'első pecsétnél 4 jegyű kártyaszámot kapott: ' + doc1.code);
ok(st['loycodes/' + doc1.code] && st['loycodes/' + doc1.code].k, 'kártyaszám → vásárló összerendelés elmentve');
ok(await p.isVisible('text=Kártyaszám: ' + doc1.code), 'a pecsét oldalon látszik a kártyaszám');
// 2) 10 pecsét → kártyaszámmal NEM, telefonszámmal igen váltható be
await p.evaluate(code => { const e = Object.entries(Object.fromEntries(window.__store)).find(([k,v])=>v.code===code); const v = e[1]; v.f = Array.from({length:10},(_, i)=>({d:'2026-10-'+String(10+i), it:[{k:'hd',n:'Hot dog',p:1200}]})); firebase.firestore().doc(e[0]).set(v); }, doc1.code);
await p.click('[data-act=loyReset]'); await p.waitForTimeout(200);
await p.fill('#loyPh', doc1.code); await p.click('[data-act=loyFind]'); await p.waitForTimeout(400);
ok(await p.isVisible('text=Kártya ' + doc1.code), 'kártyaszámmal megtalálta');
ok(!(await p.$('[data-act=loyRedeem]')) && await p.isVisible('text=kártyaszámmal nem váltható be'), 'kártyaszámmal az ajándék nem váltható be, figyelmeztet');
await p.screenshot({path:'shot76a.png'});
await p.click('[data-act=loyReset]'); await p.fill('#loyPh','06301234567'); await p.click('[data-act=loyFind]'); await p.waitForTimeout(400);
ok(!!(await p.$('[data-act=loyRedeem]')), 'teljes mobilszámmal beváltható');
// 3) ismeretlen kártyaszám
await p.click('[data-act=loyReset]'); await p.fill('#loyPh','0999'); await p.click('[data-act=loyFind]'); await p.waitForTimeout(300);
ok(await p.isVisible('text=Írd be a 4 jegyű') || await p.isVisible('text=Nincs ilyen kártyaszám'), 'hibás azonosító: érthető üzenet');
// 4) pultos rendelés pecséttel (új vásárló, mobilszám) → étel + kávépecsét, kártyaszám
await p.evaluate(()=>A.pultOpen()); await p.waitForTimeout(200);
await p.click('[data-act=pultPick][data-id=hd]'); await p.click('[data-act=pultAdd]');
await p.click('[data-act=pultPick][data-id=kv]'); await p.click('[data-act=pultAdd]');
await p.click('[data-act=pultEat][data-k=helyben]');
await p.fill('#pultLoyIn','70 555 1234'); await p.click('[data-act=pultLoyFind]'); await p.waitForTimeout(400);
ok(await p.isVisible('.ploy.on'), 'pultos rendelésnél azonosítva a vásárló');
await p.screenshot({path:'shot76b.png'});
await p.click('[data-act=pultSend]'); await p.waitForTimeout(900);
const t1 = await p.textContent('#toast'); ok(/ételpecsét \+ kávépecsét jóváírva \(kártyaszám \d{4}\)/.test(t1), 'rendelés után jóváírva: ' + t1);
// 5) ugyanaz kártyaszámmal még egyszer ma → nem kap újat
const code2 = (t1.match(/kártyaszám (\d{4})/)||[])[1];
await p.click('[data-act=pultPick][data-id=hd]'); await p.click('[data-act=pultAdd]'); await p.click('[data-act=pultEat][data-k=elvitel]');
await p.fill('#pultLoyIn', code2); await p.click('[data-act=pultLoyFind]'); await p.waitForTimeout(400);
await p.click('[data-act=pultSend]'); await p.waitForTimeout(900);
ok(/Ma már kapott pecsétet/.test(await p.textContent('#toast')), 'naponta egy pecsét – kártyaszámmal is');
// 6) QR a pultnál (kamera nélkül szimulálva)
await p.evaluate(()=>{ window.loyScanStart = () => {}; });
await p.evaluate(async ()=>{ A.pultLoyScan(); await loyScanCb('+36201234567'); }); await p.waitForTimeout(400);
ok(await p.evaluate(()=>S.pult.loy && S.pult.loy.via === 'qr'), 'QR-beolvasás a pultos rendelésnél is működik');
// 7) régi tag kártyaszám nélkül → azonosításkor kap
await p.evaluate(async ()=>{ const k = await loyKey('+36309998877'); await firebase.firestore().doc('loyalty/'+k).set({f:[{d:'2026-10-01',it:[{k:'hd',n:'Hot dog',p:1200}]}], c:[], last: Date.now()}); });
await p.evaluate(()=>A.loyOpen()); await p.fill('#loyPh','30 999 8877'); await p.click('[data-act=loyFind]'); await p.waitForTimeout(700);
ok(await p.evaluate(()=>/^\d{4}$/.test(S.loy.L.code||'')), 'régi tag azonosításkor kártyaszámot kap: ' + await p.evaluate(()=>S.loy.L.code));
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
