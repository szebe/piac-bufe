// APK letöltés védelme: titkosítás (tools/apk-encrypt.js) + kibontás belépve (álFirebase, helyi webszerver)
// Futtatás: python3 build.py && python3 test/make-mock.py && PW=$(npm root -g)/playwright node test/t73.js
const { chromium } = require(process.env.PW||'playwright');
const { execFileSync, spawn } = require('child_process'); const fs = require('fs'), path = require('path'), crypto = require('crypto');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{
const dir = fs.mkdtempSync('/tmp/apkt-');
const fake = crypto.randomBytes(300000); fs.writeFileSync(path.join(dir,'orig.apk'), fake);
const b = await chromium.launch(); const ctx = await b.newContext({acceptDownloads: true, viewport:{width:400,height:880}}); const p = await ctx.newPage();
p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
// a „szerveren lévő” fájlok: a teszt mappájából adjuk vissza a fetch-nek (file:// alatt nincs webszerver)
await p.exposeFunction('__srvFile', n => { const f = path.join(dir, n); return fs.existsSync(f) ? fs.readFileSync(f).toString('base64') : null; });
await p.addInitScript(() => { const of = window.fetch; window.fetch = async (u, o) => { const n = String(u).split('/').pop(); if(/^PiacBufe\.apk\./.test(n)){ const b = await window.__srvFile(n); if(b == null) return new Response('nincs', {status: 404}); return new Response(Uint8Array.from(atob(b), c => c.charCodeAt(0)), {status: 200}); } return of(u, o); }; });
await p.goto('file://'+__dirname+'/mockyr.html'); await p.waitForTimeout(400);
await p.fill('#lgPw','titok'); await p.click('[data-act=fbLogin]'); await p.waitForTimeout(400); await p.click('[data-act=pickMe][data-id=b]'); await p.waitForTimeout(300);
if(await p.$('#pinA')){ await p.fill('#pinA','1111'); await p.fill('#pinB','1111'); await p.click('[data-act=pinCreate]'); await p.waitForTimeout(400); }
await p.evaluate(()=>{ S.alarmFor=null; S.snooze[INV_ID()]=Date.now()+1e7; renderAlarm(); S.isOwner = true; A.goSub({sub:'apk'}); }); await p.waitForTimeout(500);
ok(await p.isVisible('text=Még nincs letöltési kulcs'), 'admin: még nincs kulcs');
// még nincs feltöltött fájl → érthető hiba
await p.click('[data-act=apkDl]'); await p.waitForTimeout(600);
ok(/Még nincs feltöltve/.test(await p.textContent('#toast')), 'nincs feltöltött app: érthető üzenet');
await p.click('[data-act=apkKeyNew]'); await p.waitForTimeout(400);
const key = await p.evaluate(()=>window.__store.get('config/apk').key);
ok(key && Buffer.from(key,'base64').length === 32, 'admin kulcsot készített (32 bájt), config/apk-ban');
ok(await p.isVisible('#apkKey') && await p.isVisible('text=APK_KEY'), 'kulcs és GitHub-útmutató megjelenik');
await p.screenshot({path:'shot73a.png', fullPage:true});
// kiadás: titkosítás a kulccsal
execFileSync('node', [path.join(__dirname,'..','tools','apk-encrypt.js'), path.join(dir,'orig.apk'), dir], {env: {...process.env, APK_KEY: key}});
const enc = fs.readFileSync(path.join(dir,'PiacBufe.apk.enc'));
ok(enc.slice(0,6).toString() === 'PBAPK1' && enc.indexOf(fake.slice(1000,1064)) === -1, 'a nyilvános fájl titkosított (eredeti tartalom nem olvasható benne)');
// letöltés munkatársként
await p.evaluate(()=>{ S.isOwner = false; S.apk = null; render(); }); await p.waitForTimeout(400);
ok(!(await p.isVisible('text=Letöltési kulcs (csak admin)')), 'nem admin nem látja a kulcsot');
const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('[data-act=apkDl]')]);
const got = fs.readFileSync(await dl.path()); ok(dl.suggestedFilename() === 'PiacBufe.apk' && got.equals(fake), 'letöltött PiacBufe.apk bájtra azonos az eredetivel');
// rossz kulcs → érthető hiba
const k2 = crypto.randomBytes(32).toString('base64'); execFileSync('node', [path.join(__dirname,'..','tools','apk-encrypt.js'), path.join(dir,'orig.apk'), dir], {env: {...process.env, APK_KEY: k2}});
await p.click('[data-act=apkDl]'); await p.waitForTimeout(800);
ok(/más kulccsal készült/.test(await p.textContent('#toast')), 'más kulccsal készült app: érthető hiba, nincs letöltés');
// kijelentkezve nem érhető el a kulcs (álFirebase: a valódi szabály a config/* -ot csak munkatársnak engedi)
ok(fs.readFileSync(path.join(__dirname,'..','firestore.rules'),'utf8').includes('match /{document=**} {\n      allow read, write: if staff();'), 'szabály: a config/apk csak bejelentkezett munkatársnak olvasható');
await p.screenshot({path:'shot73b.png', fullPage:true});
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); await b.close(); process.exit(fail ? 1 : 0); })();
