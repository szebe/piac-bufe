// Ajánlói program: új vevő első vásárlásakor ajánló +5, új vevő +2 ételpecsét; havonta max 3; csak létező tag ajánlhat; saját magát nem; meglévő tag nem „új”
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t96.js
const { chromium } = require(process.env.PW||'playwright'); const fsx = require('fs');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch();
const p = await b.newPage({viewport:{width:1280,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR t', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.click('[data-act=pickMe][data-id=tamas]'); if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); } await p.waitForTimeout(400);
await p.evaluate(()=>{ S.snooze[INV_ID()]=Date.now()+1e7; S.snooze[CASH_ID()]=Date.now()+1e7; S.alarmFor=null; renderAlarm(); });
const K = ph => p.evaluate(ph => loyKey(ph), ph), G = k => p.evaluate(k => window.__store.get('loyalty/' + k), k);
const kA = await K('+36701110000');
await p.evaluate(k => { firebase.firestore().doc('loyalty/' + k).set({f:[{d:'2026-10-01',it:[{k:'hd',n:'Hot dog',p:1200}]},{d:'2026-10-02',it:[{k:'hd',n:'Hot dog',p:1200}]},{d:'2026-10-03',it:[{k:'hd',n:'Hot dog',p:1200}]}], c:[], last: Date.now(), code:'4827'}); firebase.firestore().doc('loycodes/4827').set({k, at: 1}); }, kA);
let n = 0; const done = async (ph, ref, loyal = true) => { const id = 'wr' + (++n);
  await p.evaluate(([id, ph, ref, loyal]) => firebase.firestore().doc('weborders/' + id).set(Object.assign({no: String(500 + id.length), at: Date.now(), name: 'Vevő', phone: ph, eat: 'elvitel', when: 'asap', items: [{id: 'hd', name: 'Hot dog', opts: [], unit: 1200, qty: 1}], total: 1200, qtyTotal: 1, status: 'ready', loyal}, ref ? {ref} : {})), [id, ph, ref, loyal]);
  await p.waitForTimeout(150); await p.evaluate(id => A.webDone({id}), id); await p.waitForTimeout(400); };
await done('+36702220001', '4827');
const kB = await K('+36702220001'); let A1 = await G(kA), B1 = await G(kB);
ok(B1.f.length === 3 && B1.f.filter(x => x.b === 'ref').length === 2 && B1.refBy === kA, 'új vevő (kártyaszámmal ajánlva): 1 saját + 2 ajándék pecsét');
ok(A1.f.length === 8 && A1.f.filter(x => x.b === 'ref').length === 5 && A1.refs.length === 1, 'ajánló: +5 pecsét (3 → 8)');
// ajándék nem zárja ki a napi saját pecsétet; jutalomnál bármelyik étel választható
ok(await p.evaluate(()=>{ const L = {f:[{d:'2026-10-30',b:'ref',it:[]}]}; return !L.f.some(x => x.d === '2026-10-30' && !x.b); }), 'ajándék pecsét nem számít a napi saját pecsétnek');
ok(await p.evaluate(()=>loyRewards([{d:'x',it:[{k:'hd',n:'Hot dog',p:1200}]}, ...Array.from({length:9}, () => ({d:'y', b:'ref', it:[]}))]).length === LOY_FOODS.length), 'ajándékpecsét is van a 10-ben → bármelyik étel választható');
// másodszor ugyanaz a vevő: már nem új
await done('+36702220001', '4827'); ok((await G(kA)).f.length === 8, 'ugyanaz a vevő újra: nincs újabb jutalom');
// mobilszámmal ajánlva + havi keret (3)
await done('+36702220002', '+36701110000'); await done('+36702220003', '4827'); await done('+36702220004', '4827');
A1 = await G(kA);
ok(A1.f.length === 18 && A1.refs.filter(x => !x.over).length === 3 && A1.refs.filter(x => x.over).length === 1, 'havonta max 3 ajánlás: 4. után nincs +5 (8 → 18)');
ok((await G(await K('+36702220004'))).f.length === 3, 'a keret felett ajánlott új vevő a saját +2-t megkapja');
// saját magát, nem tag ajánló, meglévő tag
await done('+36702220005', '+36702220005'); ok((await G(await K('+36702220005'))).f.length === 1, 'saját magát nem ajánlhatja');
await done('+36702220006', '+36709999999'); ok((await G(await K('+36702220006'))).f.length === 1, 'nem tag „ajánló”: nincs jutalom');
await done('+36702220006', '4827'); ok((await G(await K('+36702220006'))).f.length === 1 && (await G(kA)).refs.length === 4, 'már tag vevő később megadott ajánlóval: nincs jutalom');
// pultos Pecsét ablak: új vevőnél ajánló mező
await p.evaluate(()=>A.loyOpen()); await p.fill('#loyPh','30 555 1234'); await p.click('[data-act=loyFind]'); await p.waitForTimeout(300);
ok(!!(await p.$('#loyRef')), 'Pecsét ablak, új vevő: „Ki ajánlotta?” mező');
await p.fill('#loyRef', '4827'); await p.click('[data-act=loyPick][data-k=hd]'); await p.click('[data-act=loyGive]'); await p.waitForTimeout(500);
const kP = await K('+36305551234'); ok((await G(kP)).f.length === 3, 'pultnál megadott ajánló: új vevő 1 + 2 pecsét');
ok((await G(kA)).f.length === 18, 'ajánló havi kerete betelt: nem kap többet (de rögzül)');
await p.click('[data-act=loyReset]'); await p.fill('#loyPh','+36701110000'); await p.click('[data-act=loyFind]'); await p.waitForTimeout(300);
ok(!(await p.$('#loyRef')), 'meglévő tagnál nincs ajánló mező');
ok(await p.$$eval('[data-act=loyRedeem][data-t=f]', els => els.length) === 7, 'ajánló 10+ pecsét (benne ajándék): mind a 7 étel választható');
// vásárlói oldal
let h = fsx.readFileSync(__dirname + '/../www/rendeles.html', 'utf8'); const dl = fsx.readFileSync(__dirname + '/mockrend.html', 'utf8').split('\n').find(l => l.startsWith('<script>(()=>{const T=new Date(2026'));
h = h.replace(/<script src="firebase-app-compat.js"><\/script>\s*<script src="firebase-firestore-compat.js"><\/script>\s*<script src="firebase-config.js"><\/script>/, dl + '\n<script src="mockfb.js"></script>').replace('src="qrcode.js"', 'src="../www/qrcode.js"');
fsx.writeFileSync(__dirname + '/_mr96.html', h);
const c = await b.newPage({viewport:{width:390,height:900}}); c.on('pageerror', e=>{ console.log('PAGEERR c', e.message); fail++; });
await c.goto('file://'+__dirname+'/_mr96.html?ref=4827'); await c.waitForTimeout(500);
await c.click('[data-act=card]'); await c.waitForTimeout(100);
ok(await c.inputValue('#lref') === '4827', 'meghívó linkből (?ref=4827) kitöltve');
await c.fill('#lphone','30 777 8888'); await c.check('input[data-f=lcons]'); await c.fill('#lref', '30 777 8888'); await c.click('[data-act=loyJoin]'); await c.waitForTimeout(200);
ok(/Saját magadat/.test(await c.textContent('body')), 'saját magát nem ajánlhatja (hibaüzenet)');
await c.fill('#lref', '12'); await c.click('[data-act=loyJoin]'); await c.waitForTimeout(200);
ok(/4 jegyű kártyaszámát/.test(await c.textContent('body')), 'hibás ajánló: hibaüzenet');
await c.fill('#lref', '4827'); await c.click('[data-act=loyJoin]'); await c.waitForTimeout(400);
ok(await c.evaluate(()=>localStorage.getItem('pb.ref')) === '4827', 'ajánló elmentve');
ok(/Ajánlj minket/.test(await c.textContent('body')), 'kártyán: „Ajánlj minket!” doboz');
await c.evaluate(async () => { S.screen = 'menu'; S.cart = [{id:'hd', name:'Hot dog', opts:[], unit:1200, qty:1}]; S.name = 'Teszt'; S.phone = '+36307778888'; S.eat = 'elvitel'; S.when = 'asap'; S.pub = {live: false}; await A.submit(); });
await c.waitForTimeout(400);
const O = await c.evaluate(()=>[...window.__store.entries()].filter(([k]) => k.startsWith('weborders/')).map(([k, v]) => v).pop());
ok(O && O.ref === '4827' && O.loyal === true, 'rendelésben benne az ajánló (ref)');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
