// A büfé étlapja és a tételek ára/opciói – EGYETLEN forrás.
// A build.py ezt másolja be a src/rendeles.html és a src/app.html /*@menu*/ … /*@menu-vége*/ közé.
// Árat, tételt CSAK itt kell módosítani, utána: python3 build.py
const SZ = [{k:"psajt",n:"Plusz sajt",p:200},{k:"lhagyma",n:"Lila hagyma",p:100}];
const MENU = [
  {id:"mh",cat:"Melegszendvics",name:"Húsos melegszendvics",sub:"friss, ropogósra sütve",price:950,kind:"sandwich",extras:SZ,hot:1},
  {id:"mg",cat:"Melegszendvics",name:"Gombás melegszendvics",sub:"friss, ropogósra sütve",price:900,kind:"sandwich",extras:SZ,hot:1},
  {id:"ms",cat:"Melegszendvics",name:"Sajtos melegszendvics",sub:"friss, ropogósra sütve",price:850,kind:"sandwich",extras:SZ,hot:1},
  {id:"hb",cat:"Hamburger, hot dog, virsli",name:"Hamburger",sub:"sima vagy sajtos",kind:"burger",varTitle:"Fajta",vars:[{k:"sima",n:"Sima",p:1500},{k:"sajtos",n:"Sajtos",p:1700}],extras:[{k:"psajt",n:"Plusz sajt",nv:{sajtos:"Dupla sajt"},p:200},{k:"dhus",n:"Dupla hús",p:650}],ingr:["Ketchup","Mustár","Majonéz","Vegyes vágott savanyúság","Lila hagyma"],hot:1},
  {id:"hd",cat:"Hamburger, hot dog, virsli",name:"Hot dog",sub:"szósszal, kiegészítőkkel",price:1200,kind:"hotdog",sauce:1,extraTitle:"Éhes vagyok, extrával kérem",extras:[{k:"sajt",n:"Sajt",p:200},{k:"phagyma",n:"Pirított hagyma",p:100},{k:"dvirsli",n:"Dupla virsli",p:600}],hot:1},
  {id:"pv",cat:"Hamburger, hot dog, virsli",name:"Pár virsli",sub:"kenyérrel, mustárral",price:1400,kind:"hotdog",extras:[{k:"pvirsli",n:"Plusz 1 virsli",p:650}],hot:1},
  {id:"kv",cat:"Kávé",name:"Kávé",nameVar:"",sub:"fekete, tejes, cappuccino, forró csoki",kind:"cup",varTitle:"Milyet kérsz?",grid:2,vars:[{k:"f",n:"Kávé",p:350},{k:"tej",n:"Kávé tejjel",p:400},{k:"tsz",n:"Kávé tejszínnel",p:400},{k:"hab",n:"Kávé habbal",p:400},{k:"cap",n:"Cappuccino",p:400},{k:"fcs",n:"Forró csoki",p:400}]},
  {id:"tea",cat:"Tea, üdítő, víz",name:"Tea",sub:"2 dl · 3 dl · 0,5 l · 1 l · 1,5 l",kind:"cup",varTitle:"Kiszerelés",vars:[{k:"2dl",n:"2 dl",p:150},{k:"3dl",n:"3 dl",p:200},{k:"05",n:"0,5 l",p:300},{k:"1",n:"1 l",p:600},{k:"15",n:"1,5 l",p:900}]},
  {id:"ud",cat:"Tea, üdítő, víz",name:"Üdítő",sub:"2 dl · 3 dl · 0,5 l palack",kind:"bottle",varTitle:"Méret",vars:[{k:"2dl",n:"2 dl",p:300},{k:"3dl",n:"3 dl",p:450},{k:"05",n:"0,5 l palack",p:650}],flavTitle:"Fajta",flav:[{k:"cc",n:"Coca-Cola"},{k:"ccz",n:"Coca-Cola Zero",s:"Cola Zero"},{k:"fa",n:"Fanta"}],note:"0,5 l palack: 600 Ft + 50 Ft palack"},
  {id:"av",cat:"Tea, üdítő, víz",name:"Ásványvíz 0,5 l",sub:"300 Ft + 50 Ft palack",kind:"bottle",varTitle:"Melyiket kéred?",grid:2,vars:[{k:"sz",n:"Szénsavas",p:350},{k:"sm",n:"Szénsavmentes",p:350}],note:"300 Ft + 50 Ft palack"}
];
const HOT = ["Nem csípős","csípős","közepesen csípős","nagyon csípős"];          // így kerül a rendelésbe / bonra
const HOT_SHORT = ["Nem csípős","Kicsit","Közepesen","Nagyon"];                  // gombfelirat
const SAUCES = ["Ketchup","Mustár","Majonéz"], NO_SAUCE = "Szósz nélkül";
// extra neve a választott fajtánál (pl. sajtos hamburgernél a „Plusz sajt” = „Dupla sajt”)
const exN = (e, s) => (e.nv && e.nv[s.v]) || e.n;
function newSel(it){ return {v: it.vars ? it.vars[0].k : null, f: it.flav ? it.flav[0].k : null, extras:{}, cheese:"none", sauces:{}, without:{}, note:"", hot:0}; }
function unit(it, s){ let p = it.vars ? it.vars.find(x=>x.k===s.v).p : it.price;
  (it.extras||[]).forEach(e => { if(s.extras[e.k]) p += e.p; }); if(it.cheese) p += it.cheese.find(c=>c.k===s.cheese).p; return p; }
// tétel neve: fajta + méret (üdítő: „Coca-Cola 3 dl”), vagy fajta + utótag (nameVar), különben a név
function itemName(it, s){ if(it.flav){ const f = it.flav.find(x=>x.k===s.f) || it.flav[0], v = it.vars.find(x=>x.k===s.v); return f.n + " " + v.n; } return it.nameVar !== undefined ? it.vars.find(x=>x.k===s.v).n + it.nameVar : it.name; }
// felvett tétel visszaalakítása választássá (név + opciók alapján) – a felvett tétel utólagos szerkesztéséhez
function selFromLine(it, name, o){ const s = newSel(it), lo = (o||[]).map(x => String(x));
  if(it.flav){ const f = it.flav.filter(f => String(name).startsWith(f.n + " ")).sort((a, b) => b.n.length - a.n.length)[0]; if(f) s.f = f.k; const v = it.vars.find(v => String(name).endsWith(" " + v.n)); if(v) s.v = v.k; }
  else if(it.vars && it.nameVar !== undefined){ const v = it.vars.find(v => v.n + it.nameVar === name); if(v) s.v = v.k; }
  else if(it.vars){ const v = it.vars.find(v => lo.includes(v.n) || lo.includes(v.n.toLowerCase())); if(v) s.v = v.k; }
  lo.forEach(x => {
    if(x === "szósz nélkül"){ s.sauces[NO_SAUCE] = true; return; }
    if(x.startsWith("szósz: ")){ x.slice(7).split(" + ").forEach(n => { const k = SAUCES.find(k => k.toLowerCase() === n); if(k) s.sauces[k] = true; }); return; }
    if(it.cheese){ const c = it.cheese.find(c => c.n.toLowerCase() === x); if(c){ s.cheese = c.k; return; } }
    const e = (it.extras||[]).find(e => e.n.toLowerCase() === x || Object.values(e.nv||{}).some(n => n.toLowerCase() === x)); if(e){ s.extras[e.k] = true; return; }
    if(x.startsWith("„") && x.endsWith("”")){ s.note = x.slice(1, -1); return; }
    const h = HOT.indexOf(x); if(h > 0){ s.hot = h; return; }
    if(it.ingr && x.endsWith(" nélkül")) x.slice(0, -7).split(", ").forEach(n => { const g = it.ingr.find(g => g.toLowerCase() === n); if(g) s.without[g] = true; });
  });
  return s; }
function opts(it, s){ const o = [];
  if(it.vars && it.nameVar === undefined && !it.flav){ const n = it.vars.find(x=>x.k===s.v).n; o.push(it.keep ? n : n.toLowerCase()); }
  if(it.sauce){ if(s.sauces[NO_SAUCE]) o.push("szósz nélkül"); else { const x = SAUCES.filter(k=>s.sauces[k]); if(x.length) o.push("szósz: " + x.join(" + ").toLowerCase()); } }
  if(it.cheese && s.cheese!=="none") o.push(it.cheese.find(c=>c.k===s.cheese).n.toLowerCase());
  (it.extras||[]).forEach(e => { if(s.extras[e.k]) o.push(exN(e, s).toLowerCase()); });
  if(it.ingr){ const w = it.ingr.filter(x=>s.without[x]); if(w.length) o.push(w.map(x=>x.toLowerCase()).join(", ") + " nélkül"); }
  if(s.note && s.note.trim()) o.push("„" + s.note.trim().slice(0,80) + "”");
  if(s.hot) o.push(HOT[s.hot]);
  return o; }
