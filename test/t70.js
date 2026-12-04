// Konyhai bon + pultos rendelés (álFirebase-zel, álnyomtatóval)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t70.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch();
const p = await b.newPage({viewport:{width:1280,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.addInitScript(()=>{ window.__prints = []; window.__prnFail = false;
  window.__bonPrinter = { print: async o => { if(window.__prnFail) throw new Error('kapcsolódás elutasítva'); window.__prints.push(o); return {ok:true}; } };
  localStorage.setItem('pb.prnOn','1'); localStorage.setItem('pb.wbBig','1'); });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); localStorage.setItem('pb.prnSince', String(Date.now()-1000));
  const c = window.__store.get('config/main'); c.printer = {host:'192.168.1.50', port:9100, cp:18, acc:true}; firebase.firestore().doc('config/main').set(c); });
await p.waitForTimeout(200);
const decode = () => p.evaluate(()=> window.__prints.map(x => { const s = atob(x.data); return {host:x.host, port:x.port, txt: [...s].map(c => { const n = c.charCodeAt(0);
  const back = {0xA0:'á',0x82:'é',0xA1:'í',0xA2:'ó',0x94:'ö',0x8B:'ő',0xA3:'ú',0x81:'ü',0xFB:'ű',0xB5:'Á',0x90:'É',0xD6:'Í',0xE0:'Ó',0x99:'Ö',0x8A:'Ő',0xE9:'Ú',0x9A:'Ü',0xEB:'Ű'};
  return back[n] || (n === 10 || (n >= 32 && n < 127) ? c : ''); }).join('') }; }));

// 1) pultos rendelés felvétele
await p.evaluate(()=>A.pultOpen()); await p.waitForTimeout(200);
ok(await p.isVisible('#app >> text=Új rendelés'), 'pult képernyő megnyílt');
await p.click('[data-act=pultPick][data-id=hb]'); await p.waitForTimeout(100);
await p.click('[data-act=pultVar][data-k=sajtos]'); await p.click('[data-act=pultExtra][data-k=dhus]'); await p.click('[data-act=pultWo][data-k=Ketchup]');
for(let i=0;i<3;i++) await p.click('[data-act=pultHot]');
ok(await p.evaluate(()=>S.pult.sel.hot) === 3, 'csípősség: három koppintással „nagyon csípős”'); await p.fill('#pultNote','jól átsütve'); await p.click('[data-act=pultQty][data-d="1"]');
await p.screenshot({path:'shot70a.png'});
await p.click('[data-act=pultAdd]'); await p.waitForTimeout(100);
await p.click('[data-act=pultPick][data-id=kv]'); await p.click('[data-act=pultVar][data-k=cap]'); await p.click('[data-act=pultAdd]'); await p.waitForTimeout(100);
const cart = await p.evaluate(()=>JSON.stringify(S.pult.cart));
ok(cart.includes('"unit":2350') && cart.includes('"qty":2') && cart.includes('Cappuccino'), 'kosár ára: sajtos hambi + dupla hús = 2350 Ft, 2 db; cappuccino: ' + cart);
await p.click('[data-act=pultSend]', {force:true}); await p.waitForTimeout(150);
ok(await p.evaluate(()=>S.pult.cart.length) === 2, 'helyben/elvitel nélkül nem ment el');
ok(await p.evaluate(()=>{ const b = document.getElementById('pultEatBox'); return b && b.classList.contains('pneed') && document.querySelectorAll('#pultEatBox .pflash').length === 2; }), 'a két gomb (Helyben/Elvitel) pirosan villog');
await p.screenshot({path:'shot70e.png'});
await p.click('[data-act=pultEat][data-k=elvitel]'); await p.fill('#pultName','Kati');
ok(await p.evaluate(()=>!document.querySelector('#pultEatBox.pneed')), 'választás után megszűnik a villogás');
await p.click('[data-act=pultSend]'); await p.waitForTimeout(700);
const docs = await p.evaluate(()=>[...window.__store.entries()].filter(([k])=>k.startsWith('weborders/')).map(([k,v])=>Object.assign({id:k.split('/')[1]},v)));
ok(docs.length === 1 && docs[0].src === 'pult' && docs[0].status === 'accepted' && docs[0].total === 2*2350+400 && docs[0].name === 'Kati', 'rendelés mentve: ' + JSON.stringify(docs[0]).slice(0,200));
ok(!!docs[0].bonAt && docs[0].bonBy, 'bon lefoglalva (bonAt, bonBy)');
let pr = await decode();
ok(pr.length === 1, 'pontosan 1 bon ment ki: ' + pr.length);
console.log('----- BON -----\n' + (pr[0]||{}).txt + '\n---------------');
ok(pr[0] && pr[0].host === '192.168.1.50' && pr[0].port === 9100, 'jó IP-re ment');
ok(pr[0] && /KONYHAI BON - NEM NYUGTA/.test(pr[0].txt) && /ELVITEL/.test(pr[0].txt) && /2x Hamburger/.test(pr[0].txt) && /nagyon csípős/.test(pr[0].txt) && /ketchup nélkül/.test(pr[0].txt) && /dupla hús/.test(pr[0].txt), 'bon tartalma rendben');
// újabb pillanatkép nem nyomtat újra
await p.evaluate(()=>{ bonAuto(); bonAuto(); }); await p.waitForTimeout(400);
ok((await decode()).length === 1, 'ismételt frissítés nem nyomtat duplán');

// 2) online rendelés elfogadása → bon
await p.evaluate(()=> firebase.firestore().doc('weborders/w1').set({no:'512',at:Date.now(),name:'Kovács Anna',phone:'+36301234567',eat:'helyben',when:'asap',items:[{id:'hd',name:'Hot dog',opts:['szósz: ketchup + mustár','sajt','közepesen csípős'],unit:1600,qty:1}],total:1600,qtyTotal:1,status:'new'}));
await p.waitForTimeout(400);
ok((await decode()).length === 1, 'új (el nem fogadott) online rendelés nem nyomtat');
await p.evaluate(()=>{ S.alarmFor=null; renderAlarm(); A.webOpen(); }); await p.waitForTimeout(200);
await p.click('[data-act=webPick][data-id=w1]'); await p.click('[data-act=webAccept][data-id=w1][data-m="10"]'); await p.waitForTimeout(800);
pr = await decode(); ok(pr.length === 2 && /#512 HELYBEN/.test(pr[1].txt) && /kész kb\./.test(pr[1].txt) && /ONLINE RENDELÉS/.test(pr[1].txt) && /Név: Kovács Anna/.test(pr[1].txt), 'elfogadáskor kiment az online bon');
console.log('----- BON 2 -----\n' + (pr[1]||{}).txt + '\n---------------');
ok(await p.evaluate(()=>[...document.querySelectorAll('.wbcard .srctag')].map(e=>e.textContent).sort().join(',')) === 'Online,Pult', 'a kártyákon látszik: Online / Pult címke');
await p.screenshot({path:'shot70b.png', fullPage:true});

// 3) hibás nyomtatás → jelzés, kézi újranyomtatás
await p.evaluate(()=>{ window.__prnFail = true; }); await p.evaluate(()=>A.pultOpen()); await p.waitForTimeout(100);
await p.click('[data-act=pultPick][data-id=ms]'); await p.click('[data-act=pultAdd]'); await p.click('[data-act=pultEat][data-k=helyben]'); await p.click('[data-act=pultSend]'); await p.waitForTimeout(800);
const failed = await p.evaluate(()=>[...window.__store.values()].find(v => v.src==='pult' && v.items[0].id==='ms'));
ok(failed && failed.bonErr && !failed.bonAt, 'sikertelen bon: hiba rögzítve, nincs lefoglalva: ' + (failed && failed.bonErr));
await p.evaluate(()=>{ window.__prnFail = false; A.webOpen(); }); await p.waitForTimeout(200);
ok(await p.isVisible('text=Bon nem jött ki'), 'a táblán látszik: Bon nem jött ki');
const fid = await p.evaluate(()=>S.web.find(o => o.src==='pult' && o.items[0].id==='ms').id);
await p.click(`[data-act=bonRe][data-id="${fid}"]`); await p.waitForTimeout(600);
pr = await decode(); ok(pr.length === 3 && /ÚJRANYOMTATÁS/.test(pr[2].txt), 'kézi újranyomtatás működik');
const fixed = await p.evaluate(id=>window.__store.get('weborders/'+id), fid); ok(fixed.bonAt && !fixed.bonErr, 'újranyomtatás után a hiba törölve');

// 4) beállítások oldal + próbabon, ékezet nélküli mód
await p.evaluate(()=>A.goSub({sub:'bon'})); await p.waitForTimeout(200);
ok(await p.isVisible('text=Ez az eszköz nyomtat bont'), 'beállítás oldal megjelenik');
await p.screenshot({path:'shot70c.png', fullPage:true});
await p.evaluate(()=>{ const c = window.__store.get('config/main'); c.printer.acc = false; firebase.firestore().doc('config/main').set(c); }); await p.waitForTimeout(200); await p.click('[data-act=prnTest]'); await p.waitForTimeout(300);
pr = await decode(); ok(pr.length === 4 && /arvizturo tukorfurogep/.test(pr[3].txt), 'próbabon ékezet nélkül: ' + (pr[3]||{}).txt.split('\n').slice(3,5).join(' | '));
const raw = await p.evaluate(()=>atob(window.__prints[3].data)); ok(![...raw].some(c => c.charCodeAt(0) > 127), 'ékezet nélküli módban nincs 127 feletti bájt');

// 4b) Rendelés fül: egyből a tábla, cím és vissza gomb nélkül; Előrendelések elérhető
await p.setViewportSize({width:1280, height:800}); await p.evaluate(()=>A.nav({tab:'order'})); await p.waitForTimeout(200);
ok(await p.isVisible('[data-act=pultOpen]') && await p.isVisible('.wbgrid'), 'Rendelés fül: egyből a tábla, „Új rendelés” gombbal');
ok(!(await p.isVisible('text=Online rendelések')) && !(await p.isVisible('[data-act=webBack]')), 'nincs „Online rendelések” cím és „Előrendelések” vissza gomb');
ok(!(await p.isVisible('text=Elérhető most')), 'az online beállítások alapból össze vannak csukva');
await p.screenshot({path:'shot70f.png'});
await p.click('[data-act=preOpen]'); await p.waitForTimeout(200); ok(await p.isVisible('text=Előrendelés'), 'Előrendelések gomb működik');
await p.click('[data-act=webBack]'); await p.waitForTimeout(200); ok(await p.isVisible('.wbgrid'), 'vissza a táblára');
await p.click('[data-act=pultOpen]'); await p.click('[data-act=pultPick][data-id=hd]'); await p.waitForTimeout(150);
const fit = await p.evaluate(()=>{ const c = document.querySelector('.pcfg').getBoundingClientRect(), g = [...document.querySelectorAll('.pitem')].pop().getBoundingClientRect(); return {cfgH: Math.round(c.height), lastBottom: Math.round(g.bottom), vh: innerHeight}; });
ok(fit.cfgH < 230 && fit.lastBottom < fit.vh - 60, 'hot dog opciók kompaktan, tabletön görgetés nélkül elfér: ' + JSON.stringify(fit));
await p.screenshot({path:'shot70g.png'});
// 5) telefonos (keskeny) nézet
await p.setViewportSize({width:390, height:844}); await p.evaluate(()=>A.pultOpen()); await p.waitForTimeout(200); await p.screenshot({path:'shot70d.png', fullPage:true});
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
