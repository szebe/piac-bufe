// Napi konyhai sorszám: pult + online közös számsor, bon jobb alsó sarkában, Készül kártyán, rendezés; új napon 1-ről indul; tételsorok dupla szélesek
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t93.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch();
const p = await b.newPage({viewport:{width:1280,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.addInitScript(()=>{ window.__prints = []; window.__bonPrinter = { print: async o => { window.__prints.push(o); return {ok:true}; } }; localStorage.setItem('pb.prnOn','1'); });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); localStorage.setItem('pb.prnSince', String(Date.now()-1000));
  const c = window.__store.get('config/main'); c.printer = {host:'192.168.0.250', port:9100, cp:18, acc:true}; firebase.firestore().doc('config/main').set(c);
  firebase.firestore().doc('config/queue').set({day:'2020-01-01', n:57}); });
await p.waitForTimeout(200);
const raw = i => p.evaluate(i => atob(window.__prints[i].data), i);
const order = async (id, eat) => { await p.evaluate(()=>A.pultOpen()); await p.waitForTimeout(150);
  await p.click(`[data-act=pultPick][data-id=${id}]`); await p.click('[data-act=pultAdd]'); await p.click(`[data-act=pultEat][data-k=${eat}]`);
  await p.click('[data-act=pultSend]'); await p.waitForTimeout(500); };
await order('hd', 'elvitel');
const today = await p.evaluate(()=>ymd(new Date()));
let q = await p.evaluate(()=>window.__store.get('config/queue'));
ok(q.day === today && q.n === 1, 'új napon 1-ről indul (tegnapi 57 nem számít)');
await order('ms', 'helyben');
// online rendelés elfogadása
await p.evaluate(()=> firebase.firestore().doc('weborders/w1').set({no:'318',at:Date.now(),name:'Kovács Anna',phone:'+36301234567',eat:'helyben',when:'14:30',items:[{id:'hb',name:'Hamburger',opts:[],unit:2000,qty:2}],total:4000,qtyTotal:2,status:'new'}));
await p.waitForTimeout(300); await p.evaluate(()=>{ S.tab = 'web'; S.sub = null; render(); }).catch(()=>{});
await p.evaluate(()=>A.webAccept({id:'w1', m:'10'})); await p.waitForTimeout(800);
const W = await p.evaluate(()=>[...window.__store.entries()].filter(([k])=>k.startsWith('weborders/')).map(([k,v])=>v).sort((a,b)=>a.seq-b.seq));
ok(W.map(o=>o.seq).join(',') === '1,2,3' && W.every(o=>o.seqDay === today), 'pult, pult, online: közös számsor 1, 2, 3');
ok(W[2].no === '318', 'az online rendelés kapta a 3-ast (elfogadáskor)');
ok(await p.evaluate(()=>window.__prints.length) === 3, 'három bon kiment');
const r0 = await raw(0), r2 = await raw(2);
ok(/\x1ba\x02\x1d!"\x1bE\x011\n/.test(r0), 'bon 1: jobb alsó sarok, nagy betű, „1”');
ok(r0.lastIndexOf('1\n') > r0.indexOf('Nyomtatva'), 'a sorszám a bon alján, a Nyomtatva sor után');
ok(!/SOR/.test(r0), 'nincs „SOR” felirat');
ok(/\x1d!\x11\x1bE\x011x Hot dog/.test(r0), 'tételsor dupla széles + dupla magas');
ok(/ÁTVÉTEL 14:30|\x90TV\x90TEL 14:30/.test(r2) || r2.includes('TEL 14:30'), 'online, későbbi átvétel: „ÁTVÉTEL 14:30” a bonon');
// Készül kártyák: badge + sorrend
await p.evaluate(()=>A.pultOpen()); await p.waitForTimeout(100); await p.click('[data-act=pultBack]').catch(()=>{}); await p.waitForTimeout(200);
const badges = await p.$$eval('.wbmini .seqb, .wbcard .seqb', els => els.map(e => e.textContent));
ok(badges.join(',') === '1,2,3', 'Készül: sorszám a kártyán, sorszám szerinti sorrendben (' + badges.join(',') + ')');
await p.screenshot({path: __dirname + '/../shot93.png'});
// szerkesztés megtartja a sorszámot
const id1 = await p.evaluate(()=>S.web.find(o=>o.seq===1).id);
await p.click(`.wbmini[data-id="${id1}"]`); await p.waitForTimeout(150); await p.click('.wbopen [data-act=webEdit]'); await p.waitForTimeout(150);
await p.click('[data-act=pultPick][data-id=kv]'); await p.click('[data-act=pultAdd]'); await p.click('[data-act=pultSend]'); await p.waitForTimeout(600);
ok(await p.evaluate(id => window.__store.get('weborders/' + id).seq, id1) === 1, 'szerkesztés után is 1-es marad');
ok(await p.evaluate(()=>window.__store.get('config/queue').n) === 3, 'szerkesztés nem lépteti a számlálót');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
