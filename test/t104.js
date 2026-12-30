// Üdítő fajtaválasztó címkefotóval: kép + kis név + pipa a sarokban; kép nélkül (vagy hibás képnél) szöveges gomb; a tétel neve változatlan
// Futtatás: python3 build.py && PW=$(npm root -g)/playwright node test/t104.js   (SHOT=mappa → képernyőképek)
const { chromium } = require(process.env.PW||'playwright'), fsx = require('fs'), W = __dirname + '/../www/';
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const F = W + '_mr104.html', made = [], h = fsx.readFileSync(W + 'rendeles.html', 'utf8'), dl = fsx.readFileSync(__dirname + '/mockrend.html', 'utf8').split('\n').find(l => l.startsWith('<script>(()=>{const T=new Date(2026'));
const page = L => fsx.writeFileSync(F, h.replace(/<script src="firebase[^"]*"><\/script>/g, '').replace('<head>', '<head>\n' + dl + '\n<script src="../test/mockfb.js"></script>').replace(/\/\*@cimkek\*\/.*?\/\*@cimkek-vége\*\//, JSON.stringify(L)));
const ALL = ['ud-cc','ud-ccz','ud-fa']; ALL.forEach(x => { const f = W + 'img/cimke-' + x + '.jpg'; if(!fsx.existsSync(f)){ fsx.copyFileSync(process.env.PH || W + 'img/kv-k.jpg', f); made.push(f); } });
const b = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {}); try{
const open = async (w, dark) => { const p = await b.newPage({viewport:{width:w,height:800}, deviceScaleFactor:2, colorScheme: dark ? 'dark' : 'light'}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
  await p.goto('file://' + F); await p.waitForTimeout(600); await p.click('[data-act=open][data-id=ud]'); await p.waitForTimeout(500); return p; };
const btn = p => p.$$eval('[data-act=flav]', els => els.map(e => ({t: e.innerText.replace(/\s+/g,' ').trim(), img: !!e.querySelector('img') && e.querySelector('img').naturalWidth > 0, tick: !!e.querySelector('.tick'), on: e.getAttribute('aria-pressed'), al: e.getAttribute('aria-label')})));
page(ALL); let p = await open(396, true), r = await btn(p);
ok(r.map(x => x.t).join('|') === 'Coca-Cola|Cola Zero|Fanta' && r.every(x => x.img), 'címkefotó + kis név mindhárom gombon');
ok(r[1].al === 'Coca-Cola Zero', 'felolvasónak a teljes név');
await p.click('[data-act=flav][data-k=ccz]'); await p.waitForTimeout(200); r = await btn(p);
ok(r.map(x => x.on + x.tick).join() === 'falsefalse,truetrue,falsefalse', 'pipa csak a kiválasztotton');
ok(await p.evaluate(() => itemName(MENU.find(i => i.id === 'ud'), S.sel)) === 'Coca-Cola Zero 2 dl', 'a tétel (bon) neve a teljes név marad');
if(process.env.SHOT) await p.screenshot({path: process.env.SHOT + '/sotet.png'});
for(const w of [320, 360]){ const q = await open(w, false), hs = await q.$$eval('[data-act=flav]', els => els.map(e => Math.round(e.getBoundingClientRect().height)));
  ok(new Set(hs).size === 1 && await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ' px: egyforma gombok, nem lóg ki (' + hs + ')'); if(process.env.SHOT) await q.screenshot({path: process.env.SHOT + '/vilagos' + w + '.png'}); }
page([]); p = await open(396, true); r = await btn(p); ok(r.map(x => x.t).join('|') === 'Coca-Cola|Coca-Cola Zero|Fanta' && r.every(x => !x.img), 'kép nélkül a régi szöveges gombok');
page(['ud-cc','ud-ccz','ud-fa']); fsx.renameSync(W + 'img/cimke-ud-fa.jpg', W + 'img/_x.jpg'); p = await open(396, true); r = await btn(p); fsx.renameSync(W + 'img/_x.jpg', W + 'img/cimke-ud-fa.jpg');
ok(r[2].t === 'Fanta' && !r[2].img, 'hibás képnél a név marad');
} finally { await b.close(); fsx.rmSync(F, {force:true}); made.forEach(f => fsx.rmSync(f, {force:true})); }
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); process.exit(fail ? 1 : 0); })();
