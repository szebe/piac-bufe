// Hamburger „Plusz sajt” (+200 Ft): sajtosnál „Dupla sajt”; ár, bon szövege, tétel visszaalakítása, fotóválasztás (rendelőoldal)
// Futtatás: python3 build.py && PW=$(npm root -g)/playwright node test/t103.js
const { chromium } = require(process.env.PW||'playwright'), fsx = require('fs'), W = __dirname + '/../www/';
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const F = W + '_mr103.html', made = []; let h = fsx.readFileSync(W + 'rendeles.html', 'utf8'); const dl = fsx.readFileSync(__dirname + '/mockrend.html', 'utf8').split('\n').find(l => l.startsWith('<script>(()=>{const T=new Date(2026'));
const L = ['hb_sajtos','hb_psajt_sajtos','hb_dhus','hb_dhus_sajtos']; L.forEach(x => { const f = W + 'img/' + x + '.jpg'; if(!fsx.existsSync(f)){ fsx.copyFileSync(W + 'img/hb.jpg', f); made.push(f); } });
fsx.writeFileSync(F, h.replace(/<script src="firebase[^"]*"><\/script>/g, '').replace('<head>', '<head>\n' + dl + '\n<script src="../test/mockfb.js"></script>').replace(/\/\*@kepek\*\/.*?\/\*@kepek-vége\*\//, JSON.stringify(L)));
const b = await chromium.launch(); try{ const p = await b.newPage({viewport:{width:360,height:780}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://' + F); await p.waitForTimeout(600); await p.click('[data-act=open][data-id=hb]'); await p.waitForTimeout(400);
const lab = () => p.$eval('[data-act=extra][data-k=psajt]', e => e.innerText.replace(/\s+/g, ' ').trim()), st = () => p.evaluate(() => { const it = MENU.find(i => i.id === 'hb'); return {u: unit(it, S.sel), o: opts(it, S.sel).join(', '), im: S.imgSrc.replace('img/','').replace('.jpg','')}; });
const tap = async (a, k) => { await p.click(`[data-act=${a}][data-k=${k}]`); await p.waitForTimeout(750); };
ok(await lab() === 'Plusz sajt +200', 'simánál: ' + await lab());
await tap('extra','psajt'); let r = await st(); ok(r.u === 1700 && r.o === 'sima, plusz sajt' && r.im === 'hb_sajtos', 'sima + plusz sajt: ' + JSON.stringify(r));
await tap('var','sajtos'); r = await st(); ok(await lab() === 'Dupla sajt +200' && r.u === 1900 && r.o === 'sajtos, dupla sajt' && r.im === 'hb_psajt_sajtos', 'sajtos + plusz sajt = ' + JSON.stringify(r));
await tap('extra','dhus'); r = await st(); ok(r.u === 2550 && r.o === 'sajtos, dupla sajt, dupla hús', 'és dupla hús: ' + JSON.stringify(r));
await tap('extra','psajt'); r = await st(); ok(r.u === 2350 && r.im === 'hb_dhus_sajtos', 'dupla sajt levéve: ' + JSON.stringify(r));
const back = await p.evaluate(() => { const it = MENU.find(i => i.id === 'hb'); return [['sajtos','dupla sajt'],['sima','plusz sajt'],['sajtos','plusz sajt'],['sajtos','dupla hús']].map(o => { const s = selFromLine(it, 'Hamburger', o); return s.v + ':' + Object.keys(s.extras).join('+'); }).join(' '); });
ok(back === 'sajtos:psajt sima:psajt sajtos:psajt sajtos:dhus', 'felvett tétel visszaalakítása: ' + back);
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '360 px széles telefonon sem lóg ki');
} finally { await b.close(); fsx.rmSync(F, {force:true}); made.forEach(f => fsx.rmSync(f, {force:true})); }
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); process.exit(fail ? 1 : 0); })();
