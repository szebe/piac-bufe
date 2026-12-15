// Készlet → Büfé: nincs „Legutóbbi” rendezés, mindig ABC (kitűzöttek felül); keresőmező gépelés közben szűr (ékezet nélkül is)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t88.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:860}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.evaluate(async()=>{ const fs=firebase.firestore();
 for(const [id,n] of [['a1','Ásványvíz'],['a2','Kóla'],['a3','Zsemle'],['a4','Tej'],['a5','Kenyér'],['a6','Kávé']]) await fs.doc('items/'+id).set({id,name:n,unit:'db',stock:5}); });
await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(async()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; S.snooze[CASH_ID()]=Date.now()+1e7; await saveCfg({pinned:['a3']}); renderAlarm(); });
await p.click('[data-act=nav][data-tab=stock]'); await p.waitForTimeout(300);
const names = () => p.evaluate(()=>[...document.querySelectorAll('#itemList .item .head .grow b')].map(e=>e.innerText.trim()));
ok(!(await p.$('[data-act=sortMode]')), 'nincs Legutóbbi / ABC kapcsoló');
ok(await p.isVisible('#invQ'), 'van keresőmező');
const all = await names(); const rest = all.slice(1);
ok(all[0] === 'Zsemle', 'a kitűzött tétel felül: ' + all[0]);
ok(JSON.stringify(rest) === JSON.stringify([...rest].sort((a,b)=>a.localeCompare(b,'hu'))), 'a többi ABC-ben: ' + rest.join(', '));
await p.click('#invQ'); await p.keyboard.type('ke', {delay:40}); await p.waitForTimeout(200);
ok(JSON.stringify(await names()) === JSON.stringify(['Kenyér']), 'gépelés közben szűr („ke” → Kenyér)');
ok(await p.evaluate(()=>document.activeElement && document.activeElement.id) === 'invQ', 'a fókusz a mezőben marad');
await p.keyboard.press('Backspace'); await p.waitForTimeout(150);
ok((await names()).join(',') === 'Kávé,Kenyér,Kóla', 'egy betű törlése után bővül: ' + (await names()).join(','));
await p.fill('#invQ', 'asvany'); await p.waitForTimeout(150);
ok(JSON.stringify(await names()) === JSON.stringify(['Ásványvíz']), 'ékezet nélkül is talál (asvany → Ásványvíz)');
await p.fill('#invQ', 'xyz'); await p.waitForTimeout(150);
ok((await names()).length === 0 && /Nincs találat/.test(await p.textContent('#app')), 'nincs találat üzenet');
await p.click('[data-act=invQClear]'); await p.waitForTimeout(150);
ok((await names()).length === all.length && await p.inputValue('#invQ') === '', '✕ törli a keresést');
await p.fill('#invQ', 'tej'); await p.waitForTimeout(150);
await p.click('[data-act=nav][data-tab=home]'); await p.waitForTimeout(150); await p.click('[data-act=nav][data-tab=stock]'); await p.waitForTimeout(150);
ok((await names()).length === all.length, 'másik fülre lépve a keresés törlődik');
await b.close(); console.log(fail ? `${fail} HIBA` : 'MIND OK'); process.exit(fail?1:0); })();
