// Pult: a felvett tétel utólagos szerkesztése (✎ Szerk.) – új rendelésnél és a Készül szerkesztésénél is
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t81.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:800}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); A.pultOpen(); }); await p.waitForTimeout(300);
// oda-vissza alakítás minden tételre, sok véletlen választással
const rt = await p.evaluate(()=>{ let bad = []; for(const it of MENU){ for(let n = 0; n < 40; n++){ const s = newSel(it);
  if(it.vars) s.v = it.vars[n % it.vars.length].k; if(it.flav) s.f = it.flav[(n >> 1) % it.flav.length].k;
  if(it.sauce){ if(n % 5 === 0) s.sauces[NO_SAUCE] = true; else SAUCES.forEach((k, j) => { if((n >> j) & 1) s.sauces[k] = true; }); }
  if(it.cheese) s.cheese = it.cheese[n % it.cheese.length].k; (it.extras||[]).forEach((e, j) => { if((n >> (j+1)) & 1) s.extras[e.k] = true; });
  (it.ingr||[]).forEach((g, j) => { if((n >> (j+2)) & 1) s.without[g] = true; }); if(it.hot) s.hot = n % 4; if(n % 3 === 0) s.note = "jól átsütve";
  const nm = itemName(it, s), o = opts(it, s), s2 = selFromLine(it, nm, o);
  if(itemName(it, s2) !== nm || JSON.stringify(opts(it, s2)) !== JSON.stringify(o) || unit(it, s2) !== unit(it, s)) bad.push(it.id + ":" + nm + ":" + o.join("|")); } } return bad; });
ok(rt.length === 0, 'minden tétel oda-vissza alakítható (név, opciók, ár) ' + rt.slice(0, 3).join(' ; '));
// új rendelés: hamburger felvétele, majd szerkesztése
await p.click('[data-act=pultPick][data-id=hb]'); await p.waitForTimeout(100);
await p.evaluate(()=>{ const s = pultS().sel; s.v = MENU.find(m=>m.id==='hb').vars[1].k; }); await p.click('[data-act=pultQty][data-d="1"]'); await p.click('[data-act=pultAdd]'); await p.waitForTimeout(100);
const before = await p.evaluate(()=>JSON.stringify(pultS().cart[0]));
await p.click('[data-act=pultPick][data-id=kv]'); await p.click('[data-act=pultAdd]'); await p.waitForTimeout(100);
ok(await p.isVisible('[data-act=pultEditLine][data-i="0"]'), 'a felvett tétel mellett ott a ✎ Szerk. gomb');
await p.click('[data-act=pultEditLine][data-i="0"]'); await p.waitForTimeout(150);
ok(await p.evaluate(()=>pultS().cur === 'hb' && pultS().qty === 2 && pultS().editIdx === 0), 'a tétel betöltődik a választóba (mennyiséggel)');
ok(/Módosít/.test(await p.textContent('[data-act=pultAdd]')), 'a gomb: Módosít');
await p.click('[data-act=pultPickNo]'); await p.waitForTimeout(100);
ok(await p.evaluate(()=>JSON.stringify(pultS().cart[0])) === before, 'Mégse: a tétel változatlan marad');
await p.click('[data-act=pultEditLine][data-i="0"]'); await p.waitForTimeout(100);
await p.click('[data-act=pultQty][data-d="-1"]'); await p.evaluate(()=>{ const it = MENU.find(m=>m.id==='hb'); if(it.ingr) pultS().sel.without[it.ingr[0]] = true; }); await p.click('[data-act=pultAdd]'); await p.waitForTimeout(150);
const c = await p.evaluate(()=>pultS().cart);
ok(c.length === 2 && c[0].id === 'hb' && c[0].qty === 1 && /nélkül/.test(c[0].opts.join(" ")) && c[1].id === 'kv', 'Módosít: a tétel a helyén módosult, nem lett új sor');
await p.screenshot({path: __dirname + '/../shot81.png'});
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
