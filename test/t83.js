// Vegán Malac bevételek: Több menü → tételek → lezárás → felugró ablak (szundi) → Beütöttem → aznapi kasszazárásnál külön sor, hozzáadva a pénztárgép szerinti forgalomhoz
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t83.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:800,height:1000}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(async()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; S.snooze[KREM_ID()]=Date.now()+1e7; S.snooze['bake-'+today()]=Date.now()+1e7; S.snooze[CASH_ID()]=Date.now()+1e7; renderAlarm();
  if(isClosed(today())) await toggleClosed(today()); S.isOwner = true; });
const role = await p.evaluate(()=>roleOf(meStaff()));
// tegnapi kassza (előző záró) + mai kassza, hogy legyen forgalom
await p.evaluate(async()=>{ const y = ymd(addDays(new Date(), -1)), t = today();
  await write('cash/' + y, r => r.set({date:y, close:50000, card:0, exp:[], wd:[], wdAfter:[], by:S.me, at:Date.now()}));
  await write('cash/' + t, r => r.set({date:t, close:80000, card:20000, exp:[], wd:[], wdAfter:[], by:S.me, at:Date.now()})); });
await p.waitForTimeout(300);
await p.evaluate(()=>{ S.tab='more'; S.sub=null; render(); }); await p.waitForTimeout(150);
ok(/Vegán Malac bevételek/.test(await p.textContent('#app')), 'Több menüben ott a Vegán Malac bevételek');
await p.click('[data-act=goSub][data-sub=vegan]'); await p.waitForTimeout(200);
const y2 = await p.evaluate(()=>ymd(addDays(new Date(), -2)));
await p.fill('#vmDate', y2); await p.waitForTimeout(150);
ok(!(await p.$('#vmn_0')) && !(await p.$('[data-act=vmAdd]')), 'nincs megnevezés mező és ＋ Tétel gomb, csak összeg');
await p.click('#vma_0'); await p.keyboard.type('12000'); await p.waitForTimeout(150);
ok(await p.isVisible('#vma_1') && await p.evaluate(()=>document.activeElement && document.activeElement.id) === 'vma_0', 'összeg beírása után magától megjelenik az újabb mező (a kurzor marad)');
await p.keyboard.press('Enter'); await p.waitForTimeout(80);
ok(await p.evaluate(()=>document.activeElement && document.activeElement.id) === 'vma_1', 'Enter: a következő összeg mezőre ugrik');
await p.keyboard.type('3000'); await p.waitForTimeout(150);
ok(await p.isVisible('#vma_2'), 'újabb üres mező jön');
ok(/15\s?000 Ft/.test(await p.textContent('#vmSum')), 'összesen: 15 000 Ft');
await p.click('[data-act=vmSaveDraft]'); await p.waitForTimeout(250);
ok(await p.evaluate(d => { const v = window.__store.get('vegan/' + d); return v && v.items.length === 2 && v.items[0].amt === 12000 && v.items[1].amt === 3000 && !v.closed; }, y2), 'mentés lezárás nélkül');
ok(!(await p.$('#overlay .vmbox')), 'lezárás előtt nem ugrik fel');
await p.click('[data-act=vmClose]'); await p.waitForTimeout(100);
ok(await p.evaluate(d => !window.__store.get('vegan/' + d).closed, y2), 'lezárás: első koppintásra még megerősítést kér');
await p.click('[data-act=vmClose]'); await p.waitForTimeout(250);
ok(await p.evaluate(d => window.__store.get('vegan/' + d).closed === true, y2) && await p.$('#vma_0[disabled]') && !(await p.$('#vma_2')), 'lezárva: az összegek már nem szerkeszthetők, üres mező nincs');
// felugró ablak (a piaci telefonon vagy a ma beosztottnál)
await p.evaluate(()=>{ if(!vmHere()){ const t = today(); S.shifts[t] = {p:{[S.me]:{staffId:S.me, start:'06:00', end:'12:00'}}}; } alarmTick(); }); await p.waitForTimeout(200);
ok(/12\s?000 Ft[\s\S]*3000 Ft[\s\S]*15\s?000 Ft/.test(await p.textContent('#overlay')) && await p.isVisible('#overlay .vmbox') && /üssétek be a pénztárgépbe/.test(await p.textContent('#overlay')) && /Csak akkor nyomd meg, ha kész/.test(await p.textContent('#overlay')), 'felugrik: tételek, összeg, „Kérlek, üssétek be…”');
await p.screenshot({path: __dirname + '/../shot83a.png'});
await p.click('#overlay [data-act=snooze][data-min="15"]'); await p.waitForTimeout(150); await p.evaluate(()=>alarmTick()); await p.waitForTimeout(100);
ok(!(await p.$('#overlay .vmbox')), 'szundi: eltűnik');
await p.evaluate(()=>{ Object.keys(S.snooze).forEach(k => { if(k.startsWith('vm-')) S.snooze[k] = 0; }); alarmTick(); }); await p.waitForTimeout(150);
ok(await p.isVisible('#overlay .vmbox'), 'szundi lejárta után újra felugrik');
await p.click('#overlay [data-act=vmEntered]'); await p.waitForTimeout(250); await p.evaluate(()=>alarmTick()); await p.waitForTimeout(100);
const v = await p.evaluate(d => window.__store.get('vegan/' + d), y2);
ok(v.entered === true && v.enteredDay === await p.evaluate(()=>today()) && !(await p.$('#overlay .vmbox')), 'Beütöttem: rögzítve (mai nap), az ablak eltűnik');
// kasszazárás
await p.evaluate(()=>{ S.cashDate = today(); A.goSub({sub:'cash'}); }); await p.waitForTimeout(250);
const ct = await p.textContent('.cashtbl');
ok(/Piac Büfé napi forgalma\s*50\s?000 Ft/.test(ct), 'Piac Büfé napi forgalma = készpénz + kártya: 50 000 Ft (a VM nem vonódik le)');
ok(/Vegán Malac bevétel \(beütve\)[\s\S]*\+\s?15\s?000 Ft/.test(ct), 'külön sor: Vegán Malac bevétel + 15 000 Ft');
ok(/Teljes napi forgalom \(pénztárgép\)\s*65\s?000 Ft/.test(ct), 'pénztárgép szerinti forgalom: 65 000 Ft');
ok(await p.evaluate(()=>cashTotal(S.cash.find(c=>c.date===today()))) === 50000, 'statisztikák/rangsor a büfé forgalmával számol');
ok(await p.evaluate(()=>{ const r = driveRow(S.cash.find(c=>c.date===today())); return r.vm === 15000 && r.buffe === 50000 && r.total === 65000; }), 'táblázat-export: vm és buffe mező');
await p.screenshot({path: __dirname + '/../shot83b.png', fullPage: true});
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
