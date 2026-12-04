// Bejövő hívás jelzése az app felett (álFirebase, ál-hívás és ál-fényerő bővítmény)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t77.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:800}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.addInitScript(()=>{ window.__bright = []; window.__screenPlug = { setBrightness: async o => { window.__bright.push(o.value); } };
  window.__calls = []; window.__granted = false;
  window.__callPlug = {
    addListener(ev, fn){ window.__fire = fn; },
    status: async () => ({ sim: true, granted: window.__granted, canAnswer: window.__granted, state: 'idle' }),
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
await p.screenshot({path: __dirname + '/../shot77.png'});
await p.click('#callLayer [data-call=answer]'); await p.waitForTimeout(200);
ok(await p.evaluate(()=>window.__calls.includes('answer') && window.__calls.includes('screen')), 'Fogadás: fogadja és megnyitja a hívásképernyőt');
await p.evaluate(()=>window.__fire({state:'offhook'})); await p.waitForTimeout(200);
ok(!(await p.$('#callLayer')), 'felvétel után eltűnik az ablak');
ok(await p.evaluate(()=>updBusy()), 'hívás közben nem frissít újratöltéssel');
await p.evaluate(()=>{ dim.last = Date.now() - 120000; }); await p.waitForTimeout(1300);
ok(await p.evaluate(()=>!dim.dark), 'hívás közben nem sötétül el');
await p.evaluate(()=>window.__fire({state:'idle'})); await p.evaluate(()=>window.__fire({state:'ringing'})); await p.waitForTimeout(200);
await p.click('#callLayer [data-call=reject]'); await p.waitForTimeout(200);
ok(await p.evaluate(()=>window.__calls.includes('reject')), 'Elutasítás működik');
await p.evaluate(()=>window.__fire({state:'idle'})); await p.waitForTimeout(200);
ok(!(await p.$('#callLayer')), 'hívás vége után nincs ablak');
await p.evaluate(()=>A.nav({tab:'more'})); await p.waitForTimeout(300);
ok(/Hívásjelzés az app felett/.test(await p.textContent('body')), 'Több menüben ott a Hívásjelzés');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
