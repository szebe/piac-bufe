// Képernyő ébren tartása alapból BE; gombbal kikapcsolva megjegyzi (pb.wakeOff), újraindítás után is ki marad; visszakapcsolható
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t97.js
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1280,height:900}});
await ctx.addInitScript(()=>{ window.__wl = 0; Object.defineProperty(navigator, 'wakeLock', {value: {request: async () => { window.__wl++; const ls = []; return {released:false, addEventListener:(e,f)=>ls.push(f), release: async () => { ls.forEach(f=>f()); }}; }}}); });
const p = await ctx.newPage(); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400);
await p.click('[data-act=pickMe][data-id=b]'); if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); } await p.waitForTimeout(800);
ok(await p.evaluate(()=>!!S.wake && window.__wl >= 1), 'indításkor magától ébren tartja');
await p.evaluate(()=>A.wake()); await p.waitForTimeout(200);
ok(await p.evaluate(()=>!S.wake && localStorage.getItem('pb.wakeOff') === '1'), 'gombbal kikapcsolva, megjegyzi');
await p.mouse.click(5, 5); await p.waitForTimeout(200);
ok(await p.evaluate(()=>!S.wake), 'kikapcsolva koppintásra sem kapcsol vissza');
await p.reload(); await p.waitForTimeout(1200);
ok(await p.evaluate(()=>!S.wake), 'újraindítás után is ki marad');
await p.evaluate(()=>A.wake()); await p.waitForTimeout(200);
ok(await p.evaluate(()=>!!S.wake && localStorage.getItem('pb.wakeOff') === null), 'visszakapcsolható');
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
