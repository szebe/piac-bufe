// Kijelző elsötétítése tétlenségkor (álFirebase, ál-fényerő bővítmény)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t74.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:800}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.addInitScript(()=>{ window.__bright = []; window.__screenPlug = { setBrightness: async o => { window.__bright.push(o.value); } }; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); A.nav({tab:'order'}); });
const last = () => p.evaluate(()=>window.__bright[window.__bright.length-1]);
await p.evaluate(()=>{ dim.last = Date.now() - 61000; }); await p.waitForTimeout(1300);
ok(await last() === 0.01 && await p.evaluate(()=>dim.dark), '1 perc érintés nélkül minimális fényerő');
// első érintés csak felébreszt, nem nyom meg semmit
await p.click('[data-act=pultOpen]'); await p.waitForTimeout(300);
ok(await last() === -1, 'érintésre visszaáll a fényerő');
ok(await p.evaluate(()=>S.sub !== 'pult'), 'az ébresztő érintés nem nyomott meg gombot');
await p.click('[data-act=pultOpen]'); await p.waitForTimeout(200); ok(await p.evaluate(()=>S.sub === 'pult'), 'a következő érintés már rendesen működik');
// értesítés alatt nem sötétül el, és új rendelésre kivilágosodik
await p.evaluate(()=>{ A.pultBack(); dim.last = Date.now() - 61000; }); await p.waitForTimeout(1300); ok(await p.evaluate(()=>dim.dark), 'újra elsötétült');
await p.evaluate(()=> firebase.firestore().doc('weborders/z1').set({no:'901',at:Date.now(),name:'Teszt',phone:'+36301112233',eat:'elvitel',when:'asap',items:[{id:'hb',name:'Hamburger',opts:[],unit:1500,qty:1}],total:1500,qtyTotal:1,status:'new'}));
await p.waitForTimeout(1500);
ok(await p.evaluate(()=>!dim.dark) && await last() === -1, 'új online rendelésre kivilágosodik');
await p.evaluate(()=>{ dim.last = Date.now() - 120000; }); await p.waitForTimeout(1300);
ok(await p.evaluate(()=>!dim.dark), 'amíg el nem fogadják, világos marad');
// kikapcsolható
await p.evaluate(()=>{ localStorage.setItem('pb.dim','0'); dim.last = Date.now() - 120000; firebase.firestore().doc('weborders/z1').update({status:'accepted'}); }); await p.waitForTimeout(1500);
ok(await p.evaluate(()=>!dim.dark), 'kikapcsolva nem sötétül el');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
