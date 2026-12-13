// Üzenőfal: válasz az üzenetre (mindenki látja), amíg nincs lezárva (OK); a főoldalon a válaszok száma
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t86.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:860}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); });
// üzenet közzététele
await p.evaluate(()=>A.msgNew()); await p.fill('#msgText', 'Holnap később jön a pék'); await p.click('[data-act=msgPost]'); await p.waitForTimeout(300);
const id = await p.evaluate(()=>S.msgs.find(m=>m.text==='Holnap később jön a pék').id);
ok(/Koppints a válaszhoz/.test(await p.textContent('.msgcard')), 'főoldal: „Koppints a válaszhoz”');
await p.click(`.msgcard[data-id="${id}"]`); await p.waitForTimeout(200);
ok(await p.isVisible(`#re_${id}`), 'koppintásra az Üzenőfalon ott a válasz mező');
await p.fill(`#re_${id}`, 'Rendben, megvárom'); await p.click(`[data-act=msgReply][data-id="${id}"]`); await p.waitForTimeout(300);
ok(await p.evaluate(id => { const m = window.__store.get('messages/' + id); return m.replies && m.replies.length === 1 && m.replies[0].text === 'Rendben, megvárom' && m.text === 'Holnap később jön a pék'; }, id), 'válasz mentve, az eredeti üzenet megmaradt');
// másik munkatárs válasza (párhuzamos): ne vesszen el
await p.evaluate(async id => { const ref = firebase.firestore().doc('messages/' + id); const s = await ref.get(); await ref.update({replies: [...s.data().replies, {by: 'a', at: Date.now(), text: 'Én is itt leszek'}]}); }, id); await p.waitForTimeout(200);
await p.fill(`#re_${id}`, 'Szuper'); await p.click(`[data-act=msgReply][data-id="${id}"]`); await p.waitForTimeout(300);
ok(await p.evaluate(id => window.__store.get('messages/' + id).replies.map(r => r.text).join('|'), id) === 'Rendben, megvárom|Én is itt leszek|Szuper', 'egymás válaszait nem írják felül (3 válasz)');
ok(/Rendben, megvárom[\s\S]*Én is itt leszek[\s\S]*Szuper/.test(await p.textContent(`#msg_${id}`)), 'a válaszok sorrendben látszanak');
await p.screenshot({path: __dirname + '/../shot86.png', fullPage: true});
await p.evaluate(()=>{ S.tab='home'; S.sub=null; render(); }); await p.waitForTimeout(150);
ok(/💬 3 válasz · .*Szuper/.test(await p.textContent(`.msgcard[data-id="${id}"]`)), 'főoldal: „💬 3 válasz · …: Szuper”');
// lezárás után nem lehet válaszolni
await p.click(`.msgok[data-id="${id}"]`); await p.waitForTimeout(250);
await p.evaluate(()=>{ S.tab='more'; S.sub='msgs'; render(); }); await p.waitForTimeout(150);
ok(!(await p.$(`#re_${id}`)) && /Lezárva/.test(await p.textContent(`#msg_${id}`)), 'lezárás után nincs válasz mező, „Lezárva”');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
