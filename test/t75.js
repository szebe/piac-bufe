// Leltár/pékáru figyelmeztetés csak admin szerepkörű fiókkal belépett eszközön (álFirebase)
const { chromium } = require(process.env.PW||'playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:880}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.addInitScript(()=>{ window.__sched = []; window.Capacitor = { isNativePlatform: () => true, Plugins: { LocalNotifications: {
  requestPermissions: async()=>({}), createChannel: async()=>{}, getPending: async()=>({notifications: []}), cancel: async()=>{}, schedule: async o => { window.__sched = o.notifications; } } } }; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(300);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
const run = role => p.evaluate(async role => { meStaff().role = role; S.snooze = {}; S.alarmFor = null; window.invDue = () => true; nSig = ""; nBusy = false; alarmTick(); await new Promise(r => setTimeout(r, 300));
  return { alarm: S.alarmFor, inv: window.__sched.filter(n => /Leltár|Krémleltár|Pékáru/.test(n.title)).length, isLN: !!LN() }; }, role);
let r = await run('staff'); ok(r.isLN && r.inv === 0 && !(r.alarm||'').startsWith('inv'), 'munkatárs telefonján nincs leltár/pékáru értesítés: ' + JSON.stringify(r));
r = await run('admin'); ok(r.inv === 0, '„Adminisztrátor” személyes fiókon sincs: ' + JSON.stringify(r));
r = await run('owner'); ok(r.inv > 0 && !!r.alarm, '„Admin (főfiók)” – piaci telefon – kapja: ' + JSON.stringify(r));
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
