// Új online rendelés hangja: marimba, rendelésenként egyszer (álFirebase)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t72.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:880}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ unlockSound(); window.__ordPlayed = 0; S.snooze[INV_ID()]=Date.now()+1e7; });
const add = (id, no) => p.evaluate(([id, no]) => firebase.firestore().doc('weborders/'+id).set({no, at:Date.now(), name:'Teszt', phone:'+36301112233', eat:'elvitel', when:'asap', items:[{id:'hb',name:'Hamburger',opts:[],unit:1800,qty:1}], total:1800, qtyTotal:1, status:'new'}), [id, no]);
await add('n1','321'); await p.waitForTimeout(800);
ok(await p.evaluate(()=>window.__ordPlayed) === 1, 'új rendelésnél egyszer szól');
ok(await p.evaluate(()=>!!sndCache.ord), 'a marimba hangfájl szól (nem a tartalék sípolás)');
ok(await p.isVisible('text=Megnyitom'), 'a rendelés-ablak megjelenik, mint eddig');
await p.evaluate(()=>{ for(let i=0;i<5;i++) alarmTick(); lastBeep['web-n1'] = Date.now() - 6*60000; alarmTick(); }); await p.waitForTimeout(300);
ok(await p.evaluate(()=>window.__ordPlayed) === 1, 'nem ismétli (5 perc múlva sem)');
await add('n2','322'); await p.waitForTimeout(800);
ok(await p.evaluate(()=>window.__ordPlayed) === 2, 'a következő új rendelésnél újra egyszer szól');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
