// Bejövő hívás jelzése az app felett (álFirebase, ál-hívás és ál-fényerő bővítmény)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t77.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:800}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.addInitScript(()=>{ window.__bright = []; window.__screenPlug = { setBrightness: async o => { window.__bright.push(o.value); } };
  window.__calls = []; window.__granted = false;
  window.__callPlug = {
    addListener(ev, fn){ window.__fire = fn; },
    status: async () => ({ sim: true, granted: window.__granted, canAnswer: window.__granted, state: window.__st || 'idle', front: !!window.__front, autoSpeaker: window.__auto !== false, speaker: !!window.__spk }),
    speaker: async o => { window.__calls.push('spk' + o.on); window.__spk = o.on; return { on: o.on }; },
    setAutoSpeaker: async o => { window.__auto = o.on; return { sim: true, granted: true, canAnswer: true, state: 'idle', front: !!window.__front, autoSpeaker: o.on, speaker: false }; },
    openFrontSettings: async () => { window.__calls.push('front'); window.__front = true; },
    enable: async () => { window.__calls.push('enable'); window.__granted = true; return { sim: true, granted: true, canAnswer: true, state: 'idle' }; },
    answer: async () => { window.__calls.push('answer'); }, reject: async () => { window.__calls.push('reject'); },
    showCallScreen: async () => { window.__calls.push('screen'); } }; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.waitForTimeout(1500);
ok(await p.evaluate(()=>window.__calls[0] === 'enable' && localStorage.getItem('pb.callAsked') === '1'), 'SIM-kártyás eszközön egyszer magától engedélyt kér');
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); A.nav({tab:'order'}); dim.last = Date.now() - 61000; }); await p.waitForTimeout(1300);
ok(await p.evaluate(()=>dim.dark), 'tétlenül elsötétült');
await p.evaluate(()=>window.__fire({state:'ringing'})); await p.waitForTimeout(300);
ok(await p.isVisible('#callLayer [data-call=answer]') && await p.isVisible('#callLayer [data-call=reject]'), 'csörgéskor nagy ablak Fogadás / Elutasítás gombbal');
ok(await p.evaluate(()=>!dim.dark && window.__bright[window.__bright.length-1] === -1), 'csörgéskor kivilágosodik');
ok(await p.evaluate(()=>S.tab === 'order' && S.sub === 'pult'), 'csörgéskor megnyílik az Új rendelés');
await p.click('#callLayer [data-call=answer]'); await p.waitForTimeout(200);
ok(await p.evaluate(()=>window.__calls.includes('answer') && !window.__calls.includes('screen')), 'Fogadás: fogadja, a rendszer hívásképernyőjét nem nyitja meg');
await p.evaluate(()=>window.__fire({state:'offhook'})); await p.waitForTimeout(1200);
ok(!(await p.$('#callLayer')), 'felvétel után eltűnik az ablak');
ok(await p.isVisible('#callBar [data-call=reject]') && /Hívás folyamatban/.test(await p.textContent('#callBar')), 'hívás közben felül hívássáv Bontás gombbal');
ok(await p.evaluate(()=>S.sub === 'pult'), 'hívás közben az Új rendelés látszik');
ok(/Hangszóró BE/.test(await p.textContent('#callBar')), 'felvételkor rögtön kihangosítva (Hangszóró BE)');
await p.click('#callBar [data-call=speaker]'); await p.waitForTimeout(200);
ok(/Hangszóró KI/.test(await p.textContent('#callBar')) && await p.evaluate(()=>window.__calls.includes('spkfalse')), 'Hangszóró gomb kikapcsolja');
await p.click('#callBar [data-call=speaker]'); await p.waitForTimeout(200);
ok(/Hangszóró BE/.test(await p.textContent('#callBar')), 'Hangszóró gomb visszakapcsolja');
await p.click('[data-act=pultPick]'); await p.waitForTimeout(200);
await p.screenshot({path: __dirname + '/../shot77b.png', clip:{x:0,y:0,width:1280,height:60}});
ok(await p.evaluate(()=>updBusy()), 'hívás közben nem frissít újratöltéssel');
await p.evaluate(()=>{ dim.last = Date.now() - 120000; }); await p.waitForTimeout(1300);
ok(await p.evaluate(()=>!dim.dark), 'hívás közben nem sötétül el');
await p.evaluate(()=>window.__fire({state:'idle'})); await p.waitForTimeout(200);
ok(!(await p.$('#callBar')) && await p.evaluate(()=>S.sub === 'pult'), 'hívás vége: sáv eltűnik, a megkezdett rendelés marad');
// elutasított hívás: üres rendelésnél vissza oda, ahol volt
await p.evaluate(()=>{ S.pult = null; A.nav({tab:'home'}); }); await p.waitForTimeout(200);
await p.evaluate(()=>window.__fire({state:'ringing'})); await p.waitForTimeout(200);
await p.click('#callLayer [data-call=reject]'); await p.waitForTimeout(200);
ok(await p.evaluate(()=>window.__calls.includes('reject')), 'Elutasítás működik');
await p.evaluate(()=>window.__fire({state:'idle'})); await p.waitForTimeout(200);
ok(!(await p.$('#callLayer')) && await p.evaluate(()=>S.tab === 'home'), 'elutasítás után nincs ablak, visszaáll a Főoldal');
await p.evaluate(()=>A.nav({tab:'more'})); await p.waitForTimeout(300);
ok(/Hívásjelzés az app felett/.test(await p.textContent('body')), 'Több menüben ott a Hívásjelzés');
ok(/Rendelő app hívás közben.*KI/.test(await p.textContent('body')), 'Több menüben ott a „Rendelő app hívás közben” (KI)');
await p.click('[data-act=callFront]'); await p.waitForTimeout(200);
ok(await p.evaluate(()=>window.__calls.includes('front')), 'megnyitja a „Megjelenítés más alkalmazások felett” beállítást');
ok(/Hívás felvétele kihangosítva.*BE/.test(await p.textContent('body')), 'Több: Hívás felvétele kihangosítva – alapból BE');
await p.click('[data-act=callAutoSpk]'); await p.waitForTimeout(200);
ok(await p.evaluate(()=>window.__auto === false) && /Hívás felvétele kihangosítva.*KI/.test(await p.textContent('body')), 'kikapcsolható');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
