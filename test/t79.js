// Készül: kis kártyák, kinyitás, utólagos szerkesztés, új teljes bon (álFirebase-zel, álnyomtatóval)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t79.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch();
const p = await b.newPage({viewport:{width:1280,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.addInitScript(()=>{ window.__prints = []; window.__prnFail = false;
  window.__bonPrinter = { print: async o => { if(window.__prnFail) throw new Error('kapcsolódás elutasítva'); window.__prints.push(o); return {ok:true}; } };
  localStorage.setItem('pb.prnOn','1'); });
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

// két pultos rendelés felvétele
const order = async (id, eat) => { await p.evaluate(()=>A.pultOpen()); await p.waitForTimeout(150);
  await p.click(`[data-act=pultPick][data-id=${id}]`); await p.click('[data-act=pultAdd]'); await p.click(`[data-act=pultEat][data-k=${eat}]`);
  await p.click('[data-act=pultSend]'); await p.waitForTimeout(400); };
await order('hd', 'elvitel'); await order('ms', 'helyben');
ok(await p.evaluate(()=>window.__prints.length) === 2, 'két bon kiment');
await p.click('[data-act=pultBack]'); await p.waitForTimeout(150);
ok(await p.locator('.wbmini').count() === 2, 'Készül: két kis kártya');
const no1 = await p.evaluate(()=>S.web.find(o=>o.items[0].id==='hd').no), id1 = await p.evaluate(()=>S.web.find(o=>o.items[0].id==='hd').id);
ok(/Hot dog/.test(await p.textContent('.wbmini >> nth=0')) || /Hot dog/.test(await p.textContent('.wbminis')), 'kis kártyán látszanak a tételek');
await p.screenshot({path: __dirname + '/../shot79a.png'});
await p.click(`.wbmini[data-id="${id1}"]`); await p.waitForTimeout(200);
ok(await p.isVisible('.wbopen [data-act=webEdit]') && await p.isVisible('.wbopen [data-act=webReady]'), 'koppintásra kinyílik: Szerkesztés + Kész');
await p.screenshot({path: __dirname + '/../shot79b.png'});
// szerkesztés: +kávé, helyben
await p.click('.wbopen [data-act=webEdit]'); await p.waitForTimeout(200);
ok(/szerkesztése/.test(await p.textContent('.wbbar')) && await p.evaluate(()=>S.pult.cart.length === 1 && S.pult.eat === 'elvitel'), 'szerkesztés: a rendelés tételei betöltve');
ok(!(await p.$('[data-act=pultLoyScan]')), 'szerkesztésnél nincs pecsét sor (nem jár újra)');
await p.click('[data-act=pultPick][data-id=kv]'); await p.click('[data-act=pultAdd]'); await p.click('[data-act=pultEat][data-k=helyben]');
await p.screenshot({path: __dirname + '/../shot79c.png'});
await p.click('[data-act=pultSend]'); await p.waitForTimeout(500);
const o1 = await p.evaluate(id => window.__store.get('weborders/' + id), id1);
ok(o1.items.length === 2 && o1.eat === 'helyben' && o1.editedAt > 0 && o1.no === no1 && o1.status === 'accepted', 'mentve: tételek, helyben, ugyanaz a szám, Készül marad');
ok(await p.evaluate(()=>window.__prints.length) === 3, 'új bon ment ki');
const t = (await decode())[2].txt;
ok(/MÓDOSÍTVA/.test(t) && /Hot dog/.test(t) && /Kávé/.test(t) && /HELYBEN/.test(t), 'az új bon a teljes rendelés, „MÓDOSÍTVA” jelöléssel');
ok(/módosítva/.test(await p.textContent('.wbopen')), 'kártyán: módosítva jelölés');
// második szerkesztés is új bont ad
await p.click('.wbopen [data-act=webEdit]'); await p.waitForTimeout(150); await p.click('[data-act=pultDel][data-i="1"]'); await p.click('[data-act=pultSend]'); await p.waitForTimeout(500);
ok(await p.evaluate(()=>window.__prints.length) === 4, 'második szerkesztés után is új bon');
// mégse: nem változik semmi, a félkész új rendelés megmarad
await p.evaluate(()=>A.pultOpen()); await p.click('[data-act=pultPick][data-id=ts]').catch(()=>{}); await p.click('[data-act=pultPick][data-id=hb]'); await p.click('[data-act=pultAdd]');
await p.click('[data-act=pultBack]'); await p.waitForTimeout(100);
await p.click('.wbopen [data-act=webEdit]').catch(async()=>{ await p.click(`.wbmini[data-id="${id1}"]`); await p.click('.wbopen [data-act=webEdit]'); }); await p.waitForTimeout(150);
await p.click('[data-act=pultBack]'); await p.waitForTimeout(150);
ok(await p.evaluate(()=>window.__prints.length) === 4, 'Mégse: nincs új bon');
ok(await p.evaluate(()=>S.pult && S.pult.cart.length === 1 && S.pult.cart[0].id === 'hb' && !S.pult.edit), 'a félbehagyott új rendelés megmaradt');
// bonhiba a kis kártyán is látszik
await p.click('[data-act=wbClose]'); await p.evaluate(id => firebase.firestore().doc('weborders/' + id).update({bonErr:'kapcsolódás elutasítva'}), id1); await p.waitForTimeout(200);
ok(/Bon nem jött ki/.test(await p.textContent(`.wbmini[data-id="${id1}"]`)), 'kis kártyán is látszik: Bon nem jött ki');
// nagy nézet kapcsoló
await p.click('[data-act=wbBigT]'); await p.waitForTimeout(150);
ok(await p.locator('.wbmini').count() === 0 && await p.locator('.wbcard [data-act=webEdit]').count() === 2, 'Nagy nézet: teljes kártyák Szerkesztés gombbal');
ok(await p.evaluate(()=>localStorage.getItem('pb.wbBig')) === '1', 'a nézet megmarad (eszközönként)');
await p.click('[data-act=wbBigT]');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
