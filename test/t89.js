// Műszak-értesítés: ha más (pl. admin) írja be / módosítja / törli valaki műszakját, a kolléga Főoldalán „Változott a műszakod” kártya, amíg „Láttam”
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t89.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:860}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; S.snooze[CASH_ID()]=Date.now()+1e7; renderAlarm(); });
const d1 = await p.evaluate(()=>ymd(addDays(new Date(),2))), d2 = await p.evaluate(()=>ymd(addDays(new Date(),3)));
ok(!(await p.$('.snote')), 'alapból nincs értesítés');
// saját beírás: nincs értesítés
await p.evaluate(async d => { await setShift(d, [{staffId:'b', start:'06:00', end:'11:00'}]); }, d1); await p.waitForTimeout(200);
await p.click('[data-act=nav][data-tab=home]'); await p.waitForTimeout(200);
ok(!(await p.$('.snote')), 'a saját beírásról nem kap értesítést');
// Tamás (admin) módosítja Böbe műszakját és beosztja egy másik napra
await p.evaluate(async ([a, c]) => { const me = S.me; S.me = 'tamas';
  await setShift(a, [{staffId:'b', start:'07:00', end:'12:00'}]); await setShift(c, [{staffId:'b', start:'06:00', end:'11:30'}, {staffId:'tamas', start:'06:00', end:'11:30'}]);
  S.me = me; S.pinFor = null; render(); }, [d1, d2]); await p.waitForTimeout(300);
ok(await p.isVisible('.snote'), 'Böbe Főoldalán megjelenik a „Változott a műszakod” kártya');
const txt = await p.textContent('.snote');
ok(/Tamás/.test(txt) && /06:00–11:00 → 07:00–12:00/.test(txt), 'módosítás látszik: ' + txt.replace(/\s+/g,' ').slice(0,160));
ok(/beosztott: 06:00–11:30/.test(txt), 'új beosztás látszik');
ok(await p.evaluate(()=>window.__store ? [...window.__store.keys()].filter(k=>k.startsWith('shiftnotes/')).length : -1) === 2, 'két értesítés a felhőben (Tamás saját magáról nem kap)');
// törlés
await p.evaluate(async c => { const me = S.me; S.me = 'tamas'; await setShift(c, [{staffId:'tamas', start:'06:00', end:'11:30'}]); S.me = me; S.pinFor = null; render(); }, d2); await p.waitForTimeout(300);
ok(/kivett a műszakból/.test(await p.textContent('.snote')), 'törlés is látszik');
// újratöltés után is megmarad (felhőben van) – szimuláljuk: a lista a felhőből jön
ok(await p.evaluate(()=>myShiftNotes().length) === 3, 'három olvasatlan értesítés');
await p.click('[data-act=shiftNotesOk]'); await p.waitForTimeout(300);
ok(!(await p.$('.snote')), '„Láttam” után eltűnik');
ok(await p.evaluate(()=>[...window.__store.keys()].filter(k=>k.startsWith('shiftnotes/')).every(k=>window.__store.get(k).seen===true)), 'a felhőben láttamozva (más eszközön sem jelenik meg újra)');
await b.close(); console.log(fail ? `${fail} HIBA` : 'MIND OK'); process.exit(fail?1:0); })();
