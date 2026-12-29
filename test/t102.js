// Rendelőoldal: a böngésző felső sávjának színe (theme-color) egyezik a fejléc bordójával, világos és sötét módban, átkapcsoláskor is
// Futtatás: python3 build.py && PW=$(npm root -g)/playwright node test/t102.js
const { chromium } = require(process.env.PW||'playwright'), fsx = require('fs'), W = __dirname + '/../www/';
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const F = W + '_mr102.html'; let h = fsx.readFileSync(W + 'rendeles.html', 'utf8'); const dl = fsx.readFileSync(__dirname + '/mockrend.html', 'utf8').split('\n').find(l => l.startsWith('<script>(()=>{const T=new Date(2026'));
fsx.writeFileSync(F, h.replace(/<script src="firebase[^"]*"><\/script>/g, '').replace('<head>', '<head>\n' + dl + '\n<script src="../test/mockfb.js"></script>'));
const b = await chromium.launch(); try{ for(const m of ['light','dark']){ const p = await b.newPage({viewport:{width:400,height:868}, colorScheme:m}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
  await p.goto('file://' + F); await p.waitForTimeout(600);
  const get = () => p.evaluate(() => [document.querySelector('meta[name=theme-color]').content.toUpperCase(), getComputedStyle(document.documentElement).getPropertyValue('--burg').trim().toUpperCase()]);
  let r = await get(); ok(r[0] === r[1] && r[0] === (m === 'dark' ? '#5E1414' : '#7C1D1D'), m + ': a sáv színe = fejléc (' + r + ')');
  await p.emulateMedia({colorScheme: m === 'dark' ? 'light' : 'dark'}); await p.waitForTimeout(200); r = await get(); ok(r[0] === r[1] && r[0] === (m === 'dark' ? '#7C1D1D' : '#5E1414'), 'átkapcsolás után is (' + r + ')'); await p.close(); }
} finally { await b.close(); fsx.rmSync(F, {force:true}); } console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); process.exit(fail ? 1 : 0); })();
