// Pékáru a Főoldalon: rendelést akkor is kér, ha a mai érkezés nincs beírva; mai érkezés és holnapi rendelés utólag módosítható
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t80.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:800,height:1100}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
// tegnap NEM volt rendelés (kimaradt) → ma nincs automatikus érkezés
await p.evaluate(async()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); if(isClosed(today())) await toggleClosed(today()); await bakeMerge(ymd(addDays(new Date(),-1)), {arrived:{kifli:10,zsemle:10,kenyer:2}}); S.tab='home'; render(); });
await p.waitForTimeout(300);
const card = () => p.textContent('.bakehome');
ok(await p.isVisible('.bakehome'), 'a pékáru kártya akkor is látszik, ha a mai érkezés nincs beírva');
ok(/Ma érkezett[\s\S]*még nincs beírva/.test(await card()) && /rendelve[\s\S]*még nincs beírva/.test(await card()), 'mindkét sor: még nincs beírva');
// holnapi rendelés beírása
await p.click('[data-act=bakeHomeEdit][data-k=ord]'); await p.waitForTimeout(150);
await p.selectOption('#bh_kifli','20'); await p.selectOption('#bh_zsemle','15'); await p.selectOption('#bh_kenyer','3');
await p.click('[data-act=bakeHomeSave]'); await p.waitForTimeout(300);
ok(await p.evaluate(()=>JSON.stringify(bakeDoc(today()).ordered)) === '{"kifli":20,"zsemle":15,"kenyer":3}', 'holnapi rendelés mentve');
ok(!/rendelve/.test(await card()) && /Ma érkezett/.test(await card()), 'kitöltés után a Főoldalról eltűnik a holnapi sor, a még üres mai sor marad');
// módosítás: Több → Pékáru
await p.evaluate(()=>{ S.tab='more'; S.sub='bakery'; render(); }); await p.waitForTimeout(200);
ok(/Mai pékáru[\s\S]*Ma érkezett[\s\S]*rendelve/.test(await p.textContent('.bakehome')), 'Több → Pékáru: mindkét sor látszik');
await p.click('[data-act=bakeHomeEdit][data-k=ord]'); await p.waitForTimeout(150);
ok(await p.inputValue('#bh_kifli') === '20', 'módosításnál az eddigi mennyiség van előtöltve');
await p.selectOption('#bh_kifli','25'); await p.click('[data-act=bakeHomeSave]'); await p.waitForTimeout(300);
const d = await p.evaluate(()=>bakeDoc(today()));
ok(d.ordered.kifli === 25 && d.orderEdits.length === 1 && d.orderEdits[0].before.kifli === 20, 'holnapi rendelés módosítva, naplózva');
ok(/módosítva/.test(await p.textContent('.bakehome')), 'Több → Pékáru: módosítva jelölés');
await p.evaluate(()=>{ S.tab='home'; S.sub=null; render(); }); await p.waitForTimeout(200);
// mai érkezés beírása utólag (Főoldal)
await p.click('[data-act=bakeHomeEdit][data-k=arr]'); await p.waitForTimeout(150);
await p.selectOption('#bh_kifli','12'); await p.selectOption('#bh_zsemle','8'); await p.selectOption('#bh_kenyer','1');
await p.click('[data-act=bakeHomeSave]'); await p.waitForTimeout(300);
ok(await p.evaluate(()=>bArr(bakeDoc(today()),'kifli') === 12 && buffetCount('kifli') >= 12), 'mai érkezés mentve, bekerült a készletbe');
ok(!(await p.$('.bakehome')), 'mindkettő kitöltve: a Főoldalon nincs pékáru rendelés kártya');
await p.evaluate(()=>{ S.tab='more'; S.sub='bakery'; render(); }); await p.waitForTimeout(200);
// mégse
await p.click('[data-act=bakeHomeEdit][data-k=arr]'); await p.selectOption('#bh_kifli','40'); await p.click('[data-act=bakeHomeCancel]'); await p.waitForTimeout(150);
ok(await p.evaluate(()=>bArr(bakeDoc(today()),'kifli')) === 12, 'Mégse: nem változik');
// zárt napok után a következő nyitvatartási nap helyes raggal („Vasárnapra”, „Hétfőre”, „Szerdára”…)
const ragok = await p.evaluate(()=>{ const old = S.cfg, out = {}; S.cfg = {...old, openDays:[], closedDays:[]};
  for(let n = 1; n <= 7; n++){ S.cfg.closedDays.push(ymd(addDays(new Date(), n))); const nx = addDays(new Date(), n + 1); S.cfg.openDays = [ymd(nx)];
    const m = bakeRows(false).match(/>([^<>]+) rendelve</); out[nx.getDay()] = m && m[1]; } S.cfg = old; return out; });
ok(JSON.stringify(ragok) === JSON.stringify({0:"Vasárnapra",1:"Hétfőre",2:"Keddre",3:"Szerdára",4:"Csütörtökre",5:"Péntekre",6:"Szombatra"}), 'napnevek ragja: ' + Object.values(ragok).join(', '));
await p.screenshot({path: __dirname + '/../shot80.png', fullPage: true});
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
