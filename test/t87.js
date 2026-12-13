// Főoldal: az üzenetre koppintva lenyílik (válaszok, válaszmező, Küldés, piros Lezárás); újra koppintva összecsukódik
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t87.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:860}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); });
await p.evaluate(()=>A.msgNew()); await p.fill('#msgText', 'Jó a gépi mosogatószer?'); await p.click('[data-act=msgPost]'); await p.waitForTimeout(300);
const id = await p.evaluate(()=>S.msgs.find(m=>m.text==='Jó a gépi mosogatószer?').id);
ok(!(await p.$(`#hm_${id}`)), 'alapból össze van csukva');
await p.click(`.msgcard[data-id="${id}"]`); await p.waitForTimeout(200);
ok(await p.evaluate(()=>S.tab) === 'home', 'koppintásra a főoldalon marad');
ok(await p.isVisible(`#hm_${id} #re_${id}`), 'lenyílt: válaszmező a főoldalon');
ok(await p.isVisible(`#hm_${id} [data-act=msgOk]`) && /Lezárás/.test(await p.textContent(`#hm_${id} [data-act=msgOk]`)), 'Lezárás gomb látszik');
ok(await p.evaluate(id => getComputedStyle(document.querySelector(`#hm_${id} .btn.close`)).backgroundColor, id) === 'rgb(127, 22, 16)', 'a Lezárás gomb (sötét)piros');
ok(/összecsukáshoz/.test(await p.textContent(`.msgcard[data-id="${id}"]`)), 'a kártyán: „Koppints az összecsukáshoz”');
await p.fill(`#re_${id}`, 'Igen, jól old'); await p.click(`#hm_${id} [data-act=msgReply]`); await p.waitForTimeout(300);
ok(await p.evaluate(id => (window.__store.get('messages/' + id).replies||[]).map(r=>r.text).join('|'), id) === 'Igen, jól old', 'válasz mentve a főoldalról');
ok(/Igen, jól old/.test(await p.textContent(`#hm_${id}`)) && await p.inputValue(`#re_${id}`) === '', 'a válasz látszik, a mező kiürült, nyitva maradt');
for(const th of ['light','dark']){ await p.evaluate(th=>{ document.documentElement.dataset.theme=th; document.getElementById('hm_'+Object.keys({})[0]); }, th); await p.evaluate(id=>document.getElementById('hm_'+id).scrollIntoView({block:'center'}), id); await p.waitForTimeout(150); await p.screenshot({path: __dirname + '/../shot87-'+th+'.png'}); } await p.evaluate(()=>{ delete document.documentElement.dataset.theme; });
await p.click(`.msgcard[data-id="${id}"]`); await p.waitForTimeout(150);
ok(!(await p.$(`#hm_${id}`)), 'újabb koppintásra összecsukódik');
ok(/💬 1 válasz/.test(await p.textContent(`.msgcard[data-id="${id}"]`)), 'összecsukva: „💬 1 válasz”');
await p.click(`.msgcard[data-id="${id}"]`); await p.waitForTimeout(150);
await p.click(`#hm_${id} [data-act=msgOk]`); await p.waitForTimeout(250);
ok(!(await p.$(`.msgcard[data-id="${id}"]`)) , 'Lezárás után eltűnt a főoldalról');
ok(await p.evaluate(id => Object.keys(window.__store.get('messages/' + id).okBy||{}).length === 1, id), 'lezárva mentve');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
