// Rendelőoldal: termékfotók (lista: kis kivágás, termékoldal: teljes kép 3:2) és a hamburger Sima/Sajtos gombjainak olvashatósága
// Futtatás: python3 build.py && PW=$(npm root -g)/playwright node test/t100.js
const { chromium } = require(process.env.PW||'playwright'), fsx = require('fs');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const F = __dirname + '/../www/_mr100.html';
let h = fsx.readFileSync(__dirname + '/../www/rendeles.html', 'utf8'); const dl = fsx.readFileSync(__dirname + '/mockrend.html', 'utf8').split('\n').find(l => l.startsWith('<script>(()=>{const T=new Date(2026'));
h = h.replace(/<script src="firebase[^"]*"><\/script>/g, '').replace('<head>', '<head>\n' + dl + '\n<script src="../test/mockfb.js"></script>'); fsx.writeFileSync(F, h);
const b = await chromium.launch(); const p = await b.newPage({viewport:{width:400,height:868}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://' + F); await p.waitForTimeout(700);
const ids = ['mh','mg','ms','hb','hd','pv','kv'];
for(const id of ids){ const i = await p.evaluate(id => MENU.findIndex(x => x.id === id), id);
  const src = await p.evaluate(id => IMG_K[id], id); const el = await p.$(`.mi .ph img[src="${src}"]`); if(el) await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(150);
  ok(i >= 0 && !!el && await el.evaluate(e => e.complete && e.naturalWidth === 312), id + ': kis kép a listában betölt'); }
for(const id of ids){ await p.evaluate(id => { S.cur = id; S.sel = newSel(MENU.find(i => i.id === id)); S.screen = 'item'; render(); }, id); await p.waitForTimeout(250);
  const r = await p.evaluate(id => { const e = document.querySelector(`img[src="${IMG[id]}"]`); if(!e) return null; const q = e.getBoundingClientRect(); return [e.naturalWidth, Math.round(q.width / q.height * 100), document.documentElement.scrollWidth <= innerWidth]; }, id);
  ok(r && r[0] === 1080 && r[1] === 150 && r[2], id + ': nagy kép a termékoldalon, 3:2, nem lóg ki (' + r + ')'); }
// olvashatóság: a gomb szövege és háttere közti kontraszt mindkét állapotban legalább 4,5
const con = () => p.$$eval('.barvars .pill', els => els.map(x => { const L = c => { const v = c.match(/[\d.]+/g).slice(0,3).map(n => { n /= 255; return n <= .03928 ? n/12.92 : ((n+.055)/1.055)**2.4; }); return .2126*v[0]+.7152*v[1]+.0722*v[2]; };
  const a = L(getComputedStyle(x.querySelector('b')).color), z = L(getComputedStyle(x).backgroundColor); return (Math.max(a,z)+.05)/(Math.min(a,z)+.05); }));
await p.evaluate(() => { S.cur = 'hb'; S.sel = newSel(MENU.find(i => i.id === 'hb')); S.screen = 'item'; render(); }); await p.waitForTimeout(200);
let c = await con(); ok(c.length === 2 && c.every(x => x >= 4.5), 'Sima kiválasztva: mindkét gomb olvasható (' + c.map(x => x.toFixed(1)) + ')');
await p.click('.barvars .pill:nth-child(2)'); await p.waitForTimeout(200); c = await con(); ok(c.every(x => x >= 4.5), 'Sajtos kiválasztva: mindkét gomb olvasható (' + c.map(x => x.toFixed(1)) + ')');
await b.close(); fsx.rmSync(F, {force:true}); console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); process.exit(fail ? 1 : 0); })();
