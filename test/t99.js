// Sürgős gomb a Készlet tételénél → a Főoldalon pirosan a „Rendelni kell” alatt; beérkezéskor (minimum elérésekor) magától lekerül
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t99.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:860}, deviceScaleFactor:2}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.evaluate(async()=>{ const fs=firebase.firestore();
 for(const [id,name,stock,min] of [['u1','Liszt',1,2],['u2','Tejszín',0,3],['u3','Szalvéta',5,0],['u4','Kávé',9,2]]) await fs.doc('items/'+id).set({id,name,unit:'karton',stock,min,partial:id==='u1'}); });
await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; S.snooze[CASH_ID()]=Date.now()+1e7; renderAlarm(); });
const tab = async t => { await p.click(`[data-act=nav][data-tab=${t}]`); await p.waitForTimeout(200); };
const open = async id => { if(!(await p.$(`#qs_${id}`))) await p.click(`.item[data-iid=${id}] .head`); await p.waitForTimeout(150); };
const note = () => p.evaluate(()=>{ const n = [...document.querySelectorAll('.note.w')].find(e=>/Rendelni kell/.test(e.textContent)); if(!n) return null; const u = n.querySelector('.urgline'); return {all:n.innerText.replace(/\s+/g,' ').trim(), urg:u?u.innerText.trim():'', bg:u?getComputedStyle(u).backgroundColor:'', below:u?u.getBoundingClientRect().top > n.getBoundingClientRect().top + 15:false}; });
const store = id => p.evaluate(i => window.__store.get('items/'+i), id);
await tab('home'); const n0 = await note(); ok(n0 && !n0.urg && /Liszt/.test(n0.all), 'alapból nincs sürgős sor: ' + (n0||{}).all);
await tab('stock'); await open('u1');
ok(await p.isVisible('.item.open [data-act=urgToggle]'), 'van Sürgős gomb');
const g = await p.evaluate(()=>{ const q=document.querySelector('.item.open .qsel').getBoundingClientRect(), u=document.querySelector('.item.open .urgbtn').getBoundingClientRect(), l=document.querySelector('.item.open .itinfo .grow').getBoundingClientRect(); return u.top>=q.bottom && u.left>=l.right && u.right<=q.right+1 && document.documentElement.scrollWidth<=innerWidth; });
ok(g, 'a gomb a mennyiség alatt, jobb oldalon van, nem lóg ki');
if(process.env.SHOT) await p.screenshot({path:process.env.SHOT+'-ki.png'});
await p.click('.item.open [data-act=urgToggle]'); await p.waitForTimeout(250);
ok(await p.getAttribute('.item.open [data-act=urgToggle]','aria-pressed') === 'true' && !!(await store('u1')).urgent.at, 'megnyomva: bekapcsolva és mentve, a tétel nyitva marad');
if(process.env.SHOT) await p.screenshot({path:process.env.SHOT+'-be.png'});
await p.click('.item[data-iid=u1] .head'); await p.waitForTimeout(150); ok(/sürgős/.test(await p.innerText('.item[data-iid=u1] .head')), 'becsukva a listában is „sürgős” jelzés');
await tab('home'); const n1 = await note();
ok(n1.urg === 'Sürgős: Liszt' && n1.bg === 'rgb(179, 38, 30)' && n1.below, 'Főoldal: pirosan, a „Rendelni kell” alatt: ' + n1.all);
ok((n1.all.match(/Liszt/g)||[]).length === 1 && /Rendelni kell: .*Tejszín/.test(n1.all), 'a sürgős tétel csak egyszer szerepel');
if(process.env.SHOT){ await p.evaluate(()=>[...document.querySelectorAll('.note.w')].find(e=>/Rendelni kell/.test(e.textContent)).scrollIntoView({block:'center'})); await p.waitForTimeout(100); await p.screenshot({path:process.env.SHOT+'-fo.png'}); }
// részleges beérkezés nem veszi le, a minimum elérése igen
await p.evaluate(()=>{ S.items.find(i=>i.id==='u1').min = 3; }); await tab('stock'); await open('u1');
await p.selectOption('#qs_u1','2'); await p.waitForTimeout(250); ok(!!(await store('u1')).urgent, 'részleges beérkezés (minimum alatt): sürgős marad');
await p.evaluate(()=>{ S.items.find(i=>i.id==='u1').min = 3; }); await open('u1');
await p.selectOption('#qs_u1','4'); await p.waitForTimeout(250); ok(!(await store('u1')).urgent, 'minimum elérésekor magától lekerül');
await tab('home'); ok(!(await note()).urg, 'Főoldalon sincs már');
// minimum nélküli tétel is jelölhető, kézzel levehető
await tab('stock'); await open('u3'); await p.click('.item.open [data-act=urgToggle]'); await p.waitForTimeout(200); await tab('home');
ok((await note()).urg === 'Sürgős: Szalvéta', 'minimum nélküli tétel is lehet sürgős');
await tab('stock'); await open('u3'); await p.click('.item.open [data-act=urgToggle]'); await p.waitForTimeout(200);
ok(!(await store('u3')).urgent, 'újabb koppintás leveszi'); await tab('home'); ok(!(await note()).urg, 'Főoldalról is lekerül');
// leltár: ha a megszámolt mennyiség eléri a minimumot
await p.evaluate(async()=>{ const it = S.items.find(i=>i.id==='u2'); await A.urgToggle({id:'u2'}); await countItem(it, 1); }); ok(!!(await store('u2')).urgent, 'leltár minimum alatt: marad');
await p.evaluate(async()=>{ await countItem(S.items.find(i=>i.id==='u2'), 3); }); ok(!(await store('u2')).urgent, 'leltár a minimumon: lekerül');
// olvasó nem látja a gombot
await p.evaluate(()=>{ document.body.classList.add('ro'); }); await tab('stock'); await p.evaluate(()=>{ S.openItem='u1'; render(); document.body.classList.add('ro'); });
ok(!(await p.isVisible('.item.open [data-act=urgToggle]')), 'olvasó nézetben nincs gomb');
await b.close(); console.log(fail ? `${fail} HIBA` : 'MIND OK'); process.exit(fail?1:0); })();
