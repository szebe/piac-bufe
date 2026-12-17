// Több → „Kérdezz a szabálykönyvtől”: AI-s kérdezés a szabálykönyv szövege alapján (itt álválasz), megválaszolatlan kérdések naplója, admin szabálykönyv-szerkesztő
// Futtatás: python3 build.py && python3 test/make-mock.py && node test/t91.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:420,height:900}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
let apiReq = null, apiBody = null, mode = 'ok', calls = 0;
await p.route('https://api.anthropic.com/**', async r => { apiReq = r.request(); apiBody = JSON.parse(apiReq.postData()); calls++;
  const h = {'access-control-allow-origin':'*','access-control-allow-headers':'*'};
  if(apiReq.method() === 'OPTIONS') return r.fulfill({status:204, headers:h});
  if(mode === '401') return r.fulfill({status:401, contentType:'application/json', headers:h, body: JSON.stringify({error:{message:'bad key'}})});
  const text = mode === 'miss' ? 'A fagyasztóról annyit tudok, hogy a pékárut zacskóban kell betenni.\n\n[HIÁNYZIK] Ezt nem találom a szabálykönyvben, kérdezd meg Tamást!' : 'Áramkimaradásnál a konyhán lévő párolóedényben főzd a virslit.';
  await r.fulfill({status:200, contentType:'application/json', headers:h, body: JSON.stringify({content:[{type:'text', text}]})}); });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; S.isOwner=false; S.tab='more'; S.sub=null; render(); renderAlarm(); }); await p.waitForTimeout(150);
const txt = async () => await p.textContent('#app');

// munkatárs: látja a menüpontot, de a szabálykönyv még nincs feltöltve
ok(/Kérdezz a szabálykönyvtől/.test(await txt()), 'Több: van „Kérdezz a szabálykönyvtől”');
await p.click('[data-act=goSub][data-sub=ask]'); await p.waitForTimeout(150);
ok(/még nincs feltöltve, szólj Tamásnak/.test(await txt()), 'üres szabálykönyvnél szól, hogy nincs feltöltve');
ok(await p.isDisabled('[data-act=askSend]'), 'a Küldés le van tiltva');
ok(!(await p.$('#rbText')), 'munkatárs nem látja a szabálykönyv-szerkesztőt');
ok(!/Amire nem volt válasz/.test(await txt()), 'munkatárs nem látja a megválaszolatlan kérdéseket');

// szabálykönyv + kulcs bekerül (csak az AI-kulcs hiányzik még)
await p.evaluate(async()=>{ await firebase.firestore().doc('config/rulebook').set({text:'Áramkimaradás esetén, ha virslit kell főzni, a konyhán található párolóedényt kell használni.\nA kenyeret zacskóban kell fagyasztani.', at:Date.now(), by:'a'}); }); await p.waitForTimeout(250);
ok(/Még nincs beállítva az AI-kulcs, szólj Tamásnak/.test(await txt()), 'kulcs nélkül szól (munkatársnak: szólj Tamásnak)');
await p.evaluate(async()=>{ await firebase.firestore().doc('config/ai').set({key:'sk-ant-teszt1234', model:'claude-sonnet-5-5'}); }); await p.waitForTimeout(250);
ok(!(await p.isDisabled('[data-act=askSend]')), 'szabálykönyv + kulcs után a Küldés él');
ok(await p.locator('.askex button').count() === 3, 'példakérdések látszanak');

// kérdés
await p.fill('#askQ', 'Mit csinálok, ha nincs áram és virslit kell főzni?'); await p.click('[data-act=askSend]'); await p.waitForTimeout(500);
ok(apiReq && apiReq.headers()['x-api-key'] === 'sk-ant-teszt1234' && apiReq.headers()['anthropic-dangerous-direct-browser-access'] === 'true', 'a kérdés a Claude API-nak megy a kulccsal');
ok(apiBody.model === 'claude-haiku-5-5', 'alapból az olcsó modellt használja: ' + apiBody.model);
ok(JSON.stringify(apiBody.system).includes('párolóedényt') && JSON.stringify(apiBody.system).includes('szabalykonyv'), 'a szabálykönyv szövege a rendszerüzenetben van');
ok(apiBody.messages.length === 1 && apiBody.messages[0].role === 'user' && /nincs áram/.test(apiBody.messages[0].content), 'a felhasználó kérdése megy el');
ok(/párolóedényben főzd a virslit/.test(await txt()), 'a válasz megjelenik');
ok((await p.inputValue('#askQ')) === '', 'a mező kiürül küldés után');
ok(await p.locator('.askm.miss').count() === 0, 'talált válasznál nincs figyelmeztető keret');
let lg = await p.evaluate(()=>[...window.__store.entries()].filter(([k])=>k.startsWith('asklog/')).map(([,v])=>v));
ok(lg.length === 1 && lg[0].found === true && /virsli/.test(lg[0].q) && lg[0].by === 'b', 'a kérdés naplózva (found: true)');

// második kérdés: a beszélgetés előzménye is megy
mode = 'miss';
await p.fill('#askQ', 'És a fagyasztóban hogy tároljam?'); await p.click('[data-act=askSend]'); await p.waitForTimeout(500);
ok(apiBody.messages.length === 3 && apiBody.messages.map(m=>m.role).join() === 'user,assistant,user', 'előzmény: user, assistant, user');
ok(await p.locator('.askm.miss').count() === 1, 'hiányzó válasznál kiemelt keret');
ok(!/\[HIÁNYZIK\]/.test(await txt()) && /kérdezd meg Tamást/.test(await txt()), 'a [HIÁNYZIK] jelölés nem látszik, a „kérdezd meg Tamást” igen');
lg = await p.evaluate(()=>[...window.__store.entries()].filter(([k])=>k.startsWith('asklog/')).map(([,v])=>v));
ok(lg.length === 2 && lg.filter(x=>x.found === false).length === 1, 'a megválaszolatlan kérdés found: false-szal naplózva');

// hibás kulcs: a kérdés visszakerül a mezőbe, nincs üres buborék
mode = '401'; const n0 = lg.length;
await p.fill('#askQ', 'Mikor kell kitenni a kukát?'); await p.click('[data-act=askSend]'); await p.waitForTimeout(500);
ok(/Hibás az AI-kulcs/.test(await txt()), '401-nél érthető hibaüzenet');
ok((await p.inputValue('#askQ')) === 'Mikor kell kitenni a kukát?', 'hibánál a kérdés visszakerül a mezőbe');
ok(await p.locator('.askm.u').count() === 2, 'a hibás kérdés nem marad a beszélgetésben');
lg = await p.evaluate(()=>[...window.__store.entries()].filter(([k])=>k.startsWith('asklog/')).length);
ok(lg === n0, 'hibás hívás nem kerül a naplóba');

// napi keret
mode = 'ok'; const c0 = calls;
await p.evaluate(()=>localStorage.setItem('pb.askN', JSON.stringify({d: today(), n: 40})));
await p.click('[data-act=askSend]'); await p.waitForTimeout(300);
ok(/elfogyott a kérdéskeret/.test(await txt()) && calls === c0, 'napi 40 kérdés után nem hív API-t');
await p.evaluate(()=>localStorage.removeItem('pb.askN'));
ok(await p.evaluate(()=>askUsed()) === 0, 'másnap (törölt számláló) újra 0');

// Új beszélgetés
await p.click('[data-act=askClear]'); await p.waitForTimeout(150);
ok(await p.locator('.askm').count() === 0, 'Új beszélgetés törli az üzeneteket');

// példakérdésre koppintva azonnal küld
mode = 'ok'; const c1 = calls;
await p.click('.askex button >> nth=0'); await p.waitForTimeout(500);
ok(calls === c1 + 1 && /Mit csinálok, ha nincs áram/.test(apiBody.messages[apiBody.messages.length-1].content), 'példakérdésre koppintva elküldi');

// olvasó is kérdezhet (gépelhet)
await p.evaluate(()=>{ meStaff().role = 'readonly'; render(); }); await p.waitForTimeout(100);
await p.click('[data-act=askClear]'); await p.waitForTimeout(100);
await p.click('#askQ'); await p.keyboard.type('Tesztkérdés', {delay:20}); await p.waitForTimeout(100);
ok((await p.inputValue('#askQ')) === 'Tesztkérdés' && await p.evaluate(()=>S.f.askQ) === 'Tesztkérdés', 'csak olvasó jogosultsággal is lehet kérdezni (gépel)');
await p.click('[data-act=askSend]'); await p.waitForTimeout(500);
ok(await p.locator('.askm.a').count() >= 1 && /virslit/.test(await txt()), 'olvasó is kap választ');
await p.evaluate(()=>{ meStaff().role = 'staff'; S.f.askQ = ''; render(); });

// admin: látja a megválaszolatlan kérdést és a szerkesztőt
await p.evaluate(()=>{ S.isOwner = true; render(); }); await p.waitForTimeout(150);
ok(/Amire nem volt válasz \(1\)/.test(await txt()) && /És a fagyasztóban hogy tároljam/.test(await txt()), 'admin: 1 megválaszolatlan kérdés látszik');
ok(await p.isVisible('#rbText') && (await p.inputValue('#rbText')).includes('párolóedényt'), 'admin: a szerkesztő a mentett szabálykönyvet mutatja');
await p.click('[data-act=askDone]'); await p.waitForTimeout(300);
ok(/Amire nem volt válasz/.test(await txt()) && /Nincs ilyen kérdés/.test(await txt()), 'a „Kész” gomb után eltűnik a listáról');
ok(await p.evaluate(()=>[...window.__store.entries()].some(([k,v])=>k.startsWith('asklog/') && v.found === false && v.done === true)), 'a naplóban done: true');

// admin: szabálykönyv mentése
await p.fill('#rbText', 'Új szabály: a tejszínt télen is hűtőben tartjuk.'); await p.click('[data-act=rbSave]'); await p.waitForTimeout(300);
ok(await p.evaluate(()=>window.__store.get('config/rulebook').text) === 'Új szabály: a tejszínt télen is hűtőben tartjuk.', 'a szabálykönyv elmentve a config/rulebook-ba');
mode = 'ok'; await p.click('[data-act=askClear]').catch(()=>{});
await p.fill('#askQ', 'Hűtőben tartsam a tejszínt?'); await p.click('[data-act=askSend]'); await p.waitForTimeout(500);
ok(JSON.stringify(apiBody.system).includes('tejszínt télen is hűtőben'), 'az új szöveggel dolgozik, nem kell új appverzió');
// túl hosszú
await p.evaluate(()=>{ S.f.rbText = 'x'.repeat(60001); render(); }); await p.waitForTimeout(100);
await p.click('[data-act=rbSave]'); await p.waitForTimeout(200);
ok(/Túl hosszú/.test(await p.textContent('#toast')) && await p.evaluate(()=>window.__store.get('config/rulebook').text.length) < 100, 'túl hosszú szöveget nem ment');
// munkatárs nem tud menteni
await p.evaluate(()=>{ S.isOwner = false; S.f.rbText = 'hack'; });
await p.evaluate(()=>A.rbSave());
ok(await p.evaluate(()=>window.__store.get('config/rulebook').text) !== 'hack', 'munkatárs nem módosíthatja a szabálykönyvet');

await b.close(); console.log(fail ? `${fail} HIBA` : 'MIND OK'); process.exit(fail?1:0); })();
