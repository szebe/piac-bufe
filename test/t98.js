// Napi teendők: admin felveszi a Műszak naptárban (egyszeri / évente); aznap a büfé tabletjén (bonnyomtató-eszköz) felugró ablak; Üzenőfal: Elvégezve; lejárt marad; nem admin nem vehet fel
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t98.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
const login = async (p, who) => { await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
  await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
  await p.click(`[data-act=pickMe][data-id=${who}]`); if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); } await p.waitForTimeout(500);
  await p.evaluate(()=>{ S.snooze[INV_ID()]=Date.now()+1e8; S.snooze[CASH_ID()]=Date.now()+1e8; S.snooze[KREM_ID()]=Date.now()+1e8; S.snooze['bake-'+today()]=Date.now()+1e8; S.alarmFor=null; renderAlarm(); }); };
(async()=>{ const b = await chromium.launch();
const p = await b.newPage({viewport:{width:1280,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await login(p, 'tamas');
const td = await p.evaluate(()=>today()), past = await p.evaluate(()=>ymd(addDays(new Date(), -2))), fut = await p.evaluate(()=>ymd(addDays(new Date(), 3)));
// felvétel a naptárban (UI)
await p.evaluate(()=>{ S.tab='shift'; S.sub=null; render(); }); await p.waitForTimeout(200);
await p.evaluate(()=>{ if(isClosed(today())) S.cfg.openDays = [...(S.cfg.openDays||[]), today()]; render(); });
ok(!(await p.$('.dcard [data-act=todoAdd]')), 'a napkártyákon alapból nincs „+ Teendő”');
await p.click(`[data-act=shiftAdd][data-date="${td}"]`); await p.waitForTimeout(100);
ok((await p.$$('.dcard [data-act=todoAdd]')).length === 1 && !!(await p.$('#sfStaff')), 'a nap + gombja után: beosztás űrlap és alatta egy „+ Teendő”');
await p.click(`.dcard [data-act=todoAdd][data-date="${td}"]`); await p.waitForTimeout(100);
ok(!(await p.$('#sfStaff')) && !!(await p.$('.dcard #tdText')), '„+ Teendő” → a beosztás űrlap helyén a teendő űrlapja');
await p.click(`[data-act=shiftAdd][data-date="${td}"]`); await p.waitForTimeout(100);
ok(!(await p.$('#tdText')) && !!(await p.$('#sfStaff')), 'újra a + → vissza a beosztáshoz (egyszerre csak egy űrlap)');
await p.click(`.dcard [data-act=todoAdd][data-date="${td}"]`); await p.fill('#tdText', 'Hűtő leolvasztása'); await p.click('[data-act=todoSave]'); await p.waitForTimeout(300);
let T = await p.evaluate(()=>[...window.__store.entries()].filter(([k])=>k.startsWith('todos/')).map(([k,v])=>v));
ok(T.length === 1 && T[0].text === 'Hűtő leolvasztása' && T[0].date === td && !T[0].yearly, 'admin felvette mára a naptárban');
ok(/Hűtő leolvasztása/.test(await p.$$eval('.dtodo', els => els.map(e => e.textContent).join(' '))), 'a naptárnapon látszik'); await p.evaluate(()=>{ const c = [...document.querySelectorAll('.dcard')].find(x => /ma/.test((x.querySelector('.today')||{}).textContent||'')); if(c) c.scrollIntoView(); }); await p.screenshot({path: __dirname + '/../shot98.png'});
// jövőbeli, évente; múltbeli (lejárt); később időpontos
await p.evaluate(([fut, past, td])=>{ const f = firebase.firestore();
  f.doc('todos/y1').set({date: fut, text: 'Évi tűzoltókészülék-ellenőrzés', time: '', yearly: true, done: {}, by: 'tamas', at: 1});
  f.doc('todos/p1').set({date: past, text: 'Számla befizetése', time: '', yearly: false, done: {}, by: 'tamas', at: 1});
  f.doc('todos/l1').set({date: td, text: 'Szállító 23:59-kor', time: '23:59', yearly: false, done: {}, by: 'tamas', at: 1}); }, [fut, past, td]);
await p.waitForTimeout(300);
const open = await p.evaluate(()=>todoOpen().map(x => x.t.text + (x.late ? '!' : '')));
ok(open.includes('Hűtő leolvasztása') && open.includes('Számla befizetése!') && open.includes('Szállító 23:59-kor') && !open.includes('Évi tűzoltókészülék-ellenőrzés'), 'nyitott: mai + lejárt; jövőbeli nem (' + open.join(', ') + ')');
// nem büfé-tablet: nincs felugró ablak
await p.evaluate(()=>{ localStorage.removeItem('pb.prnOn'); alarmTick(); }); await p.waitForTimeout(100);
ok(await p.evaluate(()=>!String(S.alarmFor||'').startsWith('todo-')), 'nem a büfé tabletje: nincs felugró ablak');
// büfé tablet
await p.evaluate(()=>{ localStorage.setItem('pb.prnOn','1'); alarmTick(); }); await p.waitForTimeout(150);
ok(await p.evaluate(()=>String(S.alarmFor||'').startsWith('todo-')) && /Fontos teendő mára az üzenőfalon!/.test(await p.textContent('#overlay')), 'büfé tablet: felugró „Fontos teendő mára az üzenőfalon!”');
await p.click('[data-act=todoGo]'); await p.waitForTimeout(200);
ok(await p.evaluate(()=>S.sub === 'msgs' && !S.alarmFor), 'Megnézem → Üzenőfal');
ok(/Mai teendők/.test(await p.textContent('body')) && /Lejárt/.test(await p.textContent('.todocard')), 'Üzenőfal tetején a teendők, lejárt jelöléssel');
// elvégzés
for(const id of await p.$$eval('.todocard [data-act=todoDone]', els => els.map(e => e.dataset.id))) if(id !== 'l1') { await p.click(`.todocard [data-act=todoDone][data-id="${id}"]`); await p.waitForTimeout(250); }
const left = await p.evaluate(()=>todoOpen().map(x => x.t.id));
ok(left.length === 1 && left[0] === 'l1', 'elvégezve: eltűnnek a nyitottak közül (marad: ' + left.join(',') + ')');
ok(await p.evaluate(td => { const v = [...window.__store.entries()].find(([k, v]) => k.startsWith('todos/') && v.text === 'Hűtő leolvasztása')[1]; return v.done[td] && v.done[td].by === 'tamas'; }, td), 'rögzíti, ki és mikor végezte el');
ok(/✓ /.test(await p.textContent('.todocard')), 'elvégzett mai teendő áthúzva, névvel');
// időpont előtt nincs riasztás (l1 23:59)
await p.evaluate(td => { S.snooze['todo-' + td] = 0; alarmTick(); }, td); await p.waitForTimeout(100);
ok(await p.evaluate(()=>!String(S.alarmFor||'').startsWith('todo-')), 'időpontos teendő: az időpont előtt nem jelez');
// évente ismétlődő: következő évben ugyanazon a napon
ok(await p.evaluate(fut => { const t = S.todos.find(x => x.id === 'y1'); const ny = (+fut.slice(0,4) + 1) + fut.slice(4); return todoOn(t, fut) && todoOn(t, ny) && !todoOn(t, (+fut.slice(0,4) - 1) + fut.slice(4)); }, fut), 'évente: minden évben ugyanazon a napon (a felvétel előtt nem)');
// Előre beírt teendők kártya: távoli dátum dátumválasztóval
await p.evaluate(()=>{ S.tab='shift'; S.sub=null; render(); }); await p.waitForTimeout(150);
await p.click('[data-act=todoAdd][data-list="1"]'); await p.waitForTimeout(100);
const far = await p.evaluate(()=>ymd(addDays(new Date(), 120)));
await p.fill('#tdDate', far); await p.fill('#tdText', 'Kéményseprő'); await p.fill('#tdTime', '08:30'); await p.click('[data-act=todoSave]'); await p.waitForTimeout(300);
ok(await p.evaluate(far => [...window.__store.values()].some(v => v.text === 'Kéményseprő' && v.date === far && v.time === '08:30'), far), 'Előre beírt teendők: 120 nappal későbbre is felvehető');
ok(/Kéményseprő/.test(await p.textContent('body')) && /Évi tűzoltókészülék/.test(await p.textContent('body')), 'a listában a közelgő teendők');
// havonta ismétlődő: hónap vége kezelése, előző havi el nem végzett „lejárt”, UI-ból választható
ok(await p.evaluate(()=>{ const t = {date:'2026-01-31', repeat:'monthly'}; return todoOn(t,'2026-01-31') && todoOn(t,'2026-02-28') && todoOn(t,'2026-03-31') && todoOn(t,'2026-04-30') && !todoOn(t,'2026-04-29') && !todoOn(t,'2025-12-31'); }), 'havonta: 31-e → febr. 28., ápr. 30.; a felvétel előtt nem');
ok(await p.evaluate(()=>{ const t = {date:'2024-02-29', repeat:'yearly'}; return todoOn(t,'2025-02-28') && todoOn(t,'2028-02-29') && !todoOn(t,'2028-02-28'); }), 'évente febr. 29.: nem szökőévben febr. 28.');
const mDate = await p.evaluate(()=>{ const d = addDays(new Date(), -40); return ymd(d); });
await p.evaluate(md => firebase.firestore().doc('todos/m1').set({date: md, text: 'Havi zsírfogó-ürítés', time: '', repeat: 'monthly', done: {}, by: 'tamas', at: 1}), mDate); await p.waitForTimeout(200);
const mo = await p.evaluate(()=>todoOpen().filter(x => x.t.id === 'm1').map(x => x.d));
ok(mo.length === 1 && mo[0] > mDate, 'havonta: a legutóbbi (el nem végzett) előfordulás nyitott (' + mo.join(',') + ')');
ok(await p.evaluate(()=>{ const n = todoNext(S.todos.find(x => x.id === 'm1')); return n >= today() && n <= ymd(addDays(new Date(), 31)); }), 'havonta: következő előfordulás egy hónapon belül');
await p.evaluate(()=>{ S.snooze['todo-'+today()]=Date.now()+1e8; S.alarmFor=null; renderAlarm(); S.tab='shift'; S.sub=null; S.todoForm=null; render(); }); await p.waitForTimeout(150);
await p.click('[data-act=todoAdd][data-list="1"]'); await p.waitForTimeout(100);
await p.fill('#tdText', 'Rágcsálóirtás'); await p.selectOption('#tdRep', 'monthly'); await p.click('[data-act=todoSave]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => [...window.__store.values()].some(v => v.text === 'Rágcsálóirtás' && v.repeat === 'monthly' && v.yearly === false)), 'UI: havonta ismétlődő teendő felvehető');
ok(/Rágcsálóirtás[\s\S]*havonta/.test(await p.textContent('body')), 'listában „havonta” jelölés');
// nem admin nem vehet fel
const q = await b.newPage({viewport:{width:1280,height:900}}); await login(q, 'b');
await q.evaluate(()=>{ S.tab='shift'; S.sub=null; render(); }); await q.waitForTimeout(200);
await q.evaluate(()=>{ if(isClosed(today())) S.cfg.openDays = [...(S.cfg.openDays||[]), today()]; render(); });
await q.click(`[data-act=shiftAdd][data-date="${td}"]`); await q.waitForTimeout(100);
ok(!!(await q.$('#sfStaff')) && !(await q.$('[data-act=todoAdd]')), 'nem admin: a + után sincs „+ Teendő”');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
