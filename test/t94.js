// Pecsét online rendelésre: leadás UTÁN csatlakozva a nyitott rendelés is megjelölődik; tag (van kártyája) akkor is kap pecsétet átadáskor, ha nem jelölte
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t94.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch();
// A) vásárlói oldal
const c = await b.newPage({viewport:{width:390,height:900}}); c.on('pageerror', e=>{ console.log('PAGEERR c', e.message); fail++; });
const fsx = require('fs'); { let h = fsx.readFileSync(__dirname + '/../www/rendeles.html', 'utf8'); const dl = fsx.readFileSync(__dirname + '/mockrend.html', 'utf8').split('\n').find(l => l.startsWith('<script>(()=>{const T=new Date(2026'));
  h = h.replace(/<script src="firebase-app-compat.js"><\/script>\s*<script src="firebase-firestore-compat.js"><\/script>\s*<script src="firebase-config.js"><\/script>/, dl + '\n<script src="mockfb.js"></script>').replace('src="qrcode.js"', 'src="../www/qrcode.js"');
  fsx.writeFileSync(__dirname + '/_mr94.html', h); }
await c.goto('file://'+__dirname+'/_mr94.html'); await c.waitForTimeout(500);
await c.evaluate(async()=>{ const o = {no:'318',at:Date.now(),name:'Teszt Tamás',phone:'+36704082276',eat:'elvitel',when:'asap',items:[{id:'hb',name:'Hamburger',opts:[],unit:2000,qty:1}],total:2000,qtyTotal:1,status:'accepted',loyal:false};
  await firebase.firestore().doc('weborders/w9').set(o); S.order = Object.assign({}, o); S.orderId = 'w9'; });
ok(await c.evaluate(()=>/nem kell/.test(document.body.innerText) === false), 'kiinduló állapot');
await c.click('[data-act=card]'); await c.fill('#lphone','70 408 2276'); await c.check('input[data-f=lcons]'); await c.click('[data-act=loyJoin]'); await c.waitForTimeout(500);
ok(await c.evaluate(()=>window.__store.get('weborders/w9').loyal) === true, 'leadás után csatlakozva a nyitott rendelés loyal = true');
ok(/Online rendelésnél nem kell/.test(await c.textContent('body')), 'kártyán: online rendelésnél nem kell QR');
// másik számról csatlakozva nem jelöli
await c.evaluate(async()=>{ await firebase.firestore().doc('weborders/w8').set({no:'319',at:Date.now(),name:'Más',phone:'+36301111111',eat:'elvitel',when:'asap',items:[],total:100,qtyTotal:1,status:'accepted',loyal:false}); S.order = window.__store.get('weborders/w8'); S.orderId = 'w8'; S.lphone = '+36704082276'; S.lcons = true; await A.loyJoin(); });
ok(await c.evaluate(()=>window.__store.get('weborders/w8').loyal) === false, 'más számú rendelést nem jelöl meg');
// B) tablet: átadáskor
const p = await b.newPage({viewport:{width:1280,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR t', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.click('[data-act=pickMe][data-id=tamas]'); if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); } await p.waitForTimeout(400);
await p.evaluate(()=>{ S.snooze[INV_ID()]=Date.now()+1e7; S.snooze[CASH_ID()]=Date.now()+1e7; S.alarmFor=null; renderAlarm(); });
const mk = (id, ph, loyal) => p.evaluate(([id, ph, loyal])=>firebase.firestore().doc('weborders/'+id).set({no:id.slice(-3),at:Date.now(),name:'Vevő',phone:ph,eat:'elvitel',when:'asap',items:[{id:'hb',name:'Hamburger',opts:[],unit:2000,qty:1}],total:2000,qtyTotal:1,status:'ready',loyal}), [id, ph, loyal]);
const kA = await p.evaluate(async()=>await loyKey('+36701112222')), kB = await p.evaluate(async()=>await loyKey('+36703334444'));
await p.evaluate(k=>firebase.firestore().doc('loyalty/'+k).set({f:[{d:'2026-01-05',it:[]}], c:[], last:Date.now()}), kA); // régi tag
await mk('wa001', '+36701112222', false); await mk('wb002', '+36703334444', false); await p.waitForTimeout(300);
await p.evaluate(()=>A.webDone({id:'wa001'})); await p.evaluate(()=>A.webDone({id:'wb002'})); await p.waitForTimeout(800);
ok(await p.evaluate(k=>window.__store.get('loyalty/'+k).f.length, kA) === 2, 'tag (van kártyája), nem jelölte: átadáskor mégis kap pecsétet');
ok(!(await p.evaluate(k=>window.__store.get('loyalty/'+k), kB)), 'nem tag, nem jelölte: nincs pecsét, nem jön létre kártya');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
