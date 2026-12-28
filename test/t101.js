// Rendelőoldal: extra kiválasztásakor az extrás fotó jobbról beúszik, levételkor balról vissza; hiányzó fotónál marad a régi
// Futtatás: python3 build.py && PW=$(npm root -g)/playwright node test/t101.js   (próbafotókat használ, valódi fotó nem kell hozzá)
const { chromium } = require(process.env.PW||'playwright'), fsx = require('fs'), W = __dirname + '/../www/';
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if(!c) fail++; };
(async()=>{ const F = W + '_mr101.html';
let h = fsx.readFileSync(W + 'rendeles.html', 'utf8'); const dl = fsx.readFileSync(__dirname + '/mockrend.html', 'utf8').split('\n').find(l => l.startsWith('<script>(()=>{const T=new Date(2026'));
// próbalista: mh: két egyes + a páros; ms: csak egyesek; hd: hiányzó fájl
const L = ['mh_lhagyma','mh_psajt','mh_lhagyma_psajt','ms_lhagyma','ms_psajt','hb_sajtos','hb_dhus_sajtos','hd_sajt'], made = [];
L.filter(x => x !== 'hd_sajt').forEach(x => { const f = W + 'img/' + x + '.jpg'; if(!fsx.existsSync(f)){ fsx.copyFileSync(W + 'img/' + x.split('_')[0] + '.jpg', f); made.push(f); } });
h = h.replace(/<script src="firebase[^"]*"><\/script>/g, '').replace('<head>', '<head>\n' + dl + '\n<script src="../test/mockfb.js"></script>').replace(/\/\*@kepek\*\/.*?\/\*@kepek-vége\*\//, JSON.stringify(L)); fsx.writeFileSync(F, h);
const b = await chromium.launch(); try{
const p = await b.newPage({viewport:{width:400,height:868}}); p.on('pageerror', e=>{ console.log('PAGEERR', e.message); fail++; });
await p.goto('file://' + F); await p.waitForTimeout(700);
const src = () => p.$$eval('#pimg img', e => e.map(x => x.getAttribute('src').replace('img/','').replace('.jpg','')).join('|')), cls = () => p.$$eval('#pimg img', e => e.map(x => x.className).join('|'));
const open = async id => { await p.evaluate(id => A_open(id), id); await p.waitForTimeout(500); };
await p.evaluate(() => { window.A_open = id => { if(S.screen !== 'menu'){ S.screen = 'menu'; render(); } document.querySelector('[data-act=open][data-id="' + id + '"]').click(); }; });
const tap = (act, k) => p.click(`[data-act=${act}][data-k="${k}"]`);
await open('mh'); ok(await src() === 'mh', 'megnyitáskor az alapkép');
await tap('extra','lhagyma'); await p.waitForTimeout(150); ok(await src() === 'mh|mh_lhagyma' && await cls() === 'outl|inr', 'lila hagyma: az új jobbról be, a régi balra ki');
await p.waitForTimeout(700); ok(await src() === 'mh_lhagyma' && await cls() === '', 'a végén csak az új kép marad');
await p.click('[data-act=qty][data-d="1"]'); await p.waitForTimeout(100); ok(await src() === 'mh_lhagyma', 'darabszám állításakor nem ugrik vissza');
await tap('extra','psajt'); await p.waitForTimeout(800); ok(await src() === 'mh_lhagyma_psajt', 'mindkettő: a közös fotó');
await tap('extra','lhagyma'); await p.waitForTimeout(150); ok(await cls() === 'outr|inl', 'levétel: balról vissza'); await p.waitForTimeout(700); ok(await src() === 'mh_psajt', 'levétel után a megmaradt extra képe');
await tap('extra','psajt'); await p.waitForTimeout(800); ok(await src() === 'mh', 'extra nélkül újra az alapkép');
await open('ms'); await tap('extra','lhagyma'); await p.waitForTimeout(800); await tap('extra','psajt'); await p.waitForTimeout(800); ok(await src() === 'ms_psajt', 'nincs közös fotó: az utoljára koppintott extráé');
await open('hb'); ok(await src() === 'hb', 'hamburger: alapkép'); await tap('var','sajtos'); await p.waitForTimeout(800); ok(await src() === 'hb_sajtos', 'hamburger Sajtos: sajtos kép');
await tap('extra','dhus'); await p.waitForTimeout(800); ok(await src() === 'hb_dhus_sajtos', 'sajtos + dupla hús: közös fotó'); await tap('extra','dhus'); await tap('extra','dhus'); await tap('extra','dhus'); await p.waitForTimeout(900); ok(await src() === 'hb_sajtos', 'gyors oda-vissza koppintás után is a helyes kép');
await open('mg'); await tap('extra','psajt'); await p.waitForTimeout(500); ok(await src() === 'mg', 'nincs extrás fotó: marad az alapkép');
await open('hd'); await tap('extra','sajt'); await p.waitForTimeout(600); ok(await src() === 'hd', 'hiányzó képfájl: marad az alapkép, nem üres');
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nem lóg ki oldalra');
} finally { await b.close(); fsx.rmSync(F, {force:true}); made.forEach(f => fsx.rmSync(f, {force:true})); }
console.log(fail ? `\n${fail} HIBA` : '\nMINDEN OK'); process.exit(fail ? 1 : 0); })();
