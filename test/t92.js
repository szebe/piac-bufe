// Bon: ha a lefoglalás elsőre nem látja a még úton lévő mentést, pár mp-en belül újrapróbálja (pult, szerkesztés); ha másik eszköz vitte, nem nyomtat
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t92.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch();
const p = await b.newPage({viewport:{width:1280,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.addInitScript(()=>{ window.__prints = [];
  window.__bonPrinter = { print: async o => { window.__prints.push(o); return {ok:true}; } };
  localStorage.setItem('pb.prnOn','1'); });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); localStorage.setItem('pb.prnSince', String(Date.now()-1000));
  const c = window.__store.get('config/main'); c.printer = {host:'192.168.0.250', port:9100, cp:18, acc:true}; firebase.firestore().doc('config/main').set(c);
  // a szerver elsőre még nem látja a mentést: az első 2 lefoglalás üres
  const real = window.bonClaim; window.__miss = 2; window.__claims = 0;
  window.bonClaim = async id => { window.__claims++; if(window.__miss > 0){ window.__miss--; return null; } return real(id); }; });
await p.waitForTimeout(200);
const order = async (id, eat) => { await p.evaluate(()=>A.pultOpen()); await p.waitForTimeout(150);
  await p.click(`[data-act=pultPick][data-id=${id}]`); await p.click('[data-act=pultAdd]'); await p.click(`[data-act=pultEat][data-k=${eat}]`);
  await p.click('[data-act=pultSend]'); };
await order('hd', 'elvitel'); await p.waitForTimeout(600);
ok(await p.evaluate(()=>window.__prints.length) === 0, 'elsőre még nem ment ki (szerver nem látta)');
await p.waitForTimeout(3500);
ok(await p.evaluate(()=>window.__prints.length) === 1, 'újrapróbálás után a bon kiment');
const id1 = await p.evaluate(()=>S.web.find(o=>o.items[0].id==='hd').id);
ok(await p.evaluate(id => window.__store.get('weborders/' + id).bonAt > 0, id1), 'bonAt beírva');
await p.waitForTimeout(2000);
ok(await p.evaluate(()=>window.__prints.length) === 1, 'nem nyomtat duplán');
// szerkesztés: ugyanez
await p.click('[data-act=pultBack]').catch(()=>{}); await p.waitForTimeout(150);
await p.evaluate(()=>{ window.__miss = 2; });
await p.click(`.wbmini[data-id="${id1}"]`).catch(()=>{}); await p.waitForTimeout(150);
await p.click('.wbopen [data-act=webEdit], .wbcard [data-act=webEdit]'); await p.waitForTimeout(200);
await p.click('[data-act=pultPick][data-id=kv]'); await p.click('[data-act=pultAdd]'); await p.click('[data-act=pultSend]');
await p.waitForTimeout(4500);
ok(await p.evaluate(()=>window.__prints.length) === 2, 'szerkesztés után is kiment az új bon (újrapróbálással)');
// másik eszköz vitte el: nem nyomtat, és hamar abbahagyja
await p.evaluate(()=>{ window.__miss = 99; window.__claims = 0; });
await order('ms', 'helyben'); await p.waitForTimeout(500);
const id2 = await p.evaluate(()=>S.web.find(o=>o.items[0].id==='ms').id);
await p.evaluate(id => firebase.firestore().doc('weborders/' + id).update({bonAt: Date.now(), bonBy: 'másik tablet'}), id2);
await p.waitForTimeout(4000);
ok(await p.evaluate(()=>window.__prints.length) === 2, 'másik eszköz nyomtatta: ez nem nyomtat');
ok(await p.evaluate(()=>window.__claims) <= 3, 'és abbahagyja a próbálkozást');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
