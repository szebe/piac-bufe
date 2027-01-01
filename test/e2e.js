// End-to-end test against the real Firestore + Auth emulators (runs in GitHub Actions).
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const PROJECT = "demo-bufe", FS = "http://127.0.0.1:8080", AUTH = "http://127.0.0.1:9099";
const EMAIL = (fs.readFileSync(path.join(__dirname, "../firestore.rules"), "utf8").match(/token\.email == "([^"]+)"/) || [])[1];
const PASS = "teszt-jelszo-123";
let failed = 0; const ok = (c, m) => { console.log((c ? "✔ " : "✘ ") + m); if (!c){ failed++; if(process.env.CI) console.log("::error::" + String(m).replace(/\n/g," ").slice(0,400)); } };
const toFs = v => v === null ? {nullValue: null} : typeof v === "boolean" ? {booleanValue: v} : typeof v === "number" ? (Number.isInteger(v) ? {integerValue: String(v)} : {doubleValue: v}) : typeof v === "string" ? {stringValue: v} : Array.isArray(v) ? {arrayValue: {values: v.map(toFs)}} : {mapValue: {fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toFs(x)]))}};
const fromFs = f => "nullValue" in f ? null : "booleanValue" in f ? f.booleanValue : "integerValue" in f ? +f.integerValue : "doubleValue" in f ? f.doubleValue : "stringValue" in f ? f.stringValue : "arrayValue" in f ? (f.arrayValue.values || []).map(fromFs) : Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, x]) => [k, fromFs(x)]));
const docUrl = p => `${FS}/v1/projects/${PROJECT}/databases/(default)/documents/${p}`;
const admin = {Authorization: "Bearer owner", "Content-Type": "application/json"};
async function put(p, obj){ const r = await fetch(docUrl(p), {method: "PATCH", headers: admin, body: JSON.stringify({fields: toFs(obj).mapValue.fields})}); if(!r.ok) throw new Error(await r.text()); }
async function get(p){ const r = await fetch(docUrl(p), {headers: admin}); if(r.status === 404) return null; const j = await r.json(); return fromFs({mapValue: {fields: j.fields || {}}}); }
async function list(c){ const r = await fetch(docUrl(c) + "?pageSize=300", {headers: admin}); const j = await r.json(); return (j.documents || []).map(d => fromFs({mapValue: {fields: d.fields || {}}})); }
async function signIn(email, password){ const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({email, password, returnSecureToken: true})}); return r.json(); }
async function oob(){ const r = await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`); return (await r.json()).oobCodes || []; }
const usedOob = new Set();
async function verifyAll(){ for(const o of await oob()){ if(o.requestType === "VERIFY_EMAIL" && !usedOob.has(o.oobCode)){ usedOob.add(o.oobCode); await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:update?key=fake`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({oobCode: o.oobCode})}); } } }
async function signUp(email, password){ const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({email, password, returnSecureToken: true})}); return r.json(); }

(async () => {
  ok(!!EMAIL, "rules email: " + EMAIL);
  // static server for www/
  const www = path.join(__dirname, "../www");
  const srv = http.createServer((q, s) => { let f = path.join(www, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, {"Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream"}); s.end(d); }); }).listen(5173);
  await signUp(EMAIL, PASS);
  const intruder = await signUp("idegen@example.com", "idegen-123456");
  await put("config/main", {staff: [{id: "tamas", name: "Tamás", active: true, admin: true, role: "owner", email: "tamas@example.com"}, {id: "b", name: "Böbe", active: true, admin: false, email: "bobe@example.com"}, {id: "c", name: "Cili", active: true, admin: false}], emails: ["tamas@example.com", "bobe@example.com"], adminPin: "", allTime: {amount: 242500, date: null}, closedDays: [], openDays: [], fridges: [], itemOrder: []});
  await put("items/i1", {id: "i1", name: "Szalvéta", unit: "karton", stock: 4, min: 2, wasteable: true});
  await put("messages/m1", {text: "Teszt üzenet", by: "b", at: Date.now(), readBy: {b: 1}});

  // security rules
  const anon = await fetch(docUrl("config/main"));
  ok(anon.status === 403, "rules: unauthenticated read denied (" + anon.status + ")");
  const intr = await fetch(docUrl("config/main"), {headers: {Authorization: "Bearer " + intruder.idToken}});
  ok(intr.status === 403, "rules: other account denied (" + intr.status + ")");
  const unv = await signUp("tamas@example.com", "tamas-123456");
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=fake`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({requestType: "VERIFY_EMAIL", idToken: unv.idToken})});
  const unvR = await fetch(docUrl("config/main"), {headers: {Authorization: "Bearer " + unv.idToken}});
  ok(unvR.status === 403, "rules: listed but unverified email denied (" + unvR.status + ")");
  await verifyAll();
  const ver = await signIn("tamas@example.com", "tamas-123456");
  const verR = await fetch(docUrl("config/main"), {headers: {Authorization: "Bearer " + ver.idToken}});
  ok(verR.status === 200, "rules: listed + verified email allowed (" + verR.status + ")");

  // public ordering page rules
  const order = {no: "123", at: Date.now(), name: "Vevő Vera", phone: "+36301234567", eat: "elvitel", when: "asap", items: [{id: "hd", name: "Hot dog", opts: ["szósz: ketchup"], unit: 1200, qty: 1}], total: 1200, qtyTotal: 1, status: "new"};
  const mkOrder = async (id, o, auth) => fetch(docUrl("weborders") + "?documentId=" + id, {method: "POST", headers: Object.assign({"Content-Type": "application/json"}, auth ? {Authorization: "Bearer " + auth} : {}), body: JSON.stringify({fields: toFs(o).mapValue.fields})});
  ok((await mkOrder("w_ok", order)).status === 200, "rules: anonymous valid web order allowed");
  ok((await fetch(docUrl("weborders/w_ok"))).status === 200, "rules: anonymous can read own order by id");
  ok((await mkOrder("w_bad1", Object.assign({}, order, {status: "accepted"}))).status === 403, "rules: web order with non-new status denied");
  ok((await mkOrder("w_bad2", Object.assign({}, order, {phone: "+3611234567"}))).status === 403, "rules: web order with landline denied");
  ok((await mkOrder("w_bad3", Object.assign({}, order, {qtyTotal: 11}))).status === 403, "rules: web order over 10 items denied");
  ok((await mkOrder("w_bad4", Object.assign({}, order, {hack: 1}))).status === 403, "rules: web order with extra field denied");
  ok((await mkOrder("w_ref1", Object.assign({}, order, {at: Date.now(), loyal: true, ref: "4827"}))).status === 200, "rules: web order with referrer card number allowed");
  ok((await mkOrder("w_ref2", Object.assign({}, order, {at: Date.now(), loyal: true, ref: "+36701112222"}))).status === 200, "rules: web order with referrer phone allowed");
  ok((await mkOrder("w_ref3", Object.assign({}, order, {at: Date.now(), loyal: true, ref: "hello world"}))).status === 403, "rules: web order with malformed referrer denied");
  ok((await mkOrder("w_pre1", Object.assign({}, order, {at: Date.now(), pre: true, forDate: "2027-01-04", cc: "4821", when: "7:30"}))).status === 200, "rules: preorder (pre, forDate, cc) allowed");
  ok((await mkOrder("w_pre2", Object.assign({}, order, {at: Date.now(), pre: true, forDate: "holnap", cc: "4821"}))).status === 403, "rules: malformed forDate denied");
  ok((await mkOrder("w_pre3", Object.assign({}, order, {at: Date.now(), pre: true, forDate: "2027-01-04", cc: "12"}))).status === 403, "rules: malformed confirm code denied");
  ok((await fetch(docUrl("weborders"))).status === 403, "rules: anonymous cannot list web orders");
  const patchAnon = (id, fields, mask) => fetch(docUrl("weborders/" + id) + "?" + mask.map(m => "updateMask.fieldPaths=" + m).join("&"), {method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify({fields: toFs(fields).mapValue.fields})});
  await mkOrder("w_c1", order); await mkOrder("w_c2", order);
  ok((await patchAnon("w_c1", {status: "cancelled", cancelledAt: Date.now()}, ["status", "cancelledAt"])).status === 200, "rules: customer can cancel a new order");
  ok((await patchAnon("w_c2", {status: "cancelled", total: 1}, ["status", "total"])).status === 403, "rules: cancel that changes other fields denied");
  await put("weborders/w_c2", Object.assign({}, order, {status: "accepted"}));
  ok((await patchAnon("w_c2", {status: "cancelled"}, ["status"])).status === 403, "rules: accepted order cannot be cancelled by customer");
  await put("weborders/w_c2", Object.assign({}, order, {status: "done"}));
  ok((await fetch(docUrl("weborders/w_ok") + "?updateMask.fieldPaths=status", {method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify({fields: {status: {stringValue: "done"}}})})).status === 403, "rules: anonymous cannot update web order");
  ok((await mkOrder("w_add", Object.assign({}, order, {parent: "w_ok", total: 400}))).status === 200, "rules: add-on to open order allowed");
  ok((await mkOrder("w_add2", Object.assign({}, order, {parent: "w_ok", phone: "+36309999999"}))).status === 403, "rules: add-on with other phone denied");
  ok((await mkOrder("w_add3", Object.assign({}, order, {parent: "w_add"}))).status === 403, "rules: add-on to an add-on denied");
  ok((await mkOrder("w_add4", Object.assign({}, order, {parent: "nincs"}))).status === 403, "rules: add-on to missing order denied");
  // pecsétgyűjtés leadás után: a vásárló a nyitott rendelésén csak a loyal jelzőt állíthatja true-ra
  await put("weborders/w_l1", Object.assign({}, order, {status: "accepted", loyal: false}));
  ok((await patchAnon("w_l1", {loyal: true}, ["loyal"])).status === 200, "rules: customer can set loyal=true on open order");
  ok((await patchAnon("w_l1", {loyal: false}, ["loyal"])).status === 403, "rules: customer cannot set loyal=false");
  ok((await patchAnon("w_l1", {loyal: true, ref: "4827"}, ["loyal", "ref"])).status === 200, "rules: customer can add referrer when joining after order");
  ok((await patchAnon("w_l1", {loyal: true, ref: "x"}, ["loyal", "ref"])).status === 403, "rules: malformed referrer denied on update");
  ok((await patchAnon("w_l1", {loyal: true, total: 1}, ["loyal", "total"])).status === 403, "rules: customer cannot change other fields with loyal");
  await put("weborders/w_l2", Object.assign({}, order, {status: "done", loyal: false}));
  ok((await patchAnon("w_l2", {loyal: true}, ["loyal"])).status === 403, "rules: loyal cannot be set on a closed order");
  await put("weborders/w_ok", Object.assign({}, order, {status: "done"})); // web order closed for UI tests (no alarm)
  await put("weborders/w_add", Object.assign({}, order, {parent: "w_ok", status: "done"}));
  ok((await mkOrder("w_add5", Object.assign({}, order, {parent: "w_ok"}))).status === 403, "rules: add-on to finished order denied");
  ok((await mkOrder("w_loy", Object.assign({}, order, {loyal: true}))).status === 200, "rules: order with loyalty flag allowed");
  ok((await mkOrder("w_loy2", Object.assign({}, order, {loyal: "igen"}))).status === 403, "rules: non-bool loyalty flag denied");
  await put("weborders/w_loy", Object.assign({}, order, {status: "done"}));
  await put("loyalty/abc", {f: [], c: [], last: 1});
  ok((await fetch(docUrl("loyalty/abc"))).status === 200, "rules: loyalty card readable by id");
  ok((await fetch(docUrl("loyalty"))).status === 403, "rules: loyalty cards cannot be listed");
  ok((await fetch(docUrl("loyalty/abc") + "?updateMask.fieldPaths=last", {method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify({fields: {last: {integerValue: "5"}}})})).status === 403, "rules: customer cannot change loyalty card");
  await put("public/menu", {soldOut: {mg: true}, paused: false, closed: []});
  ok((await fetch(docUrl("public/menu"))).status === 200, "rules: public menu readable");
  ok((await fetch(docUrl("public/menu") + "?updateMask.fieldPaths=paused", {method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify({fields: {paused: {booleanValue: true}}})})).status === 403, "rules: anonymous cannot change public menu");

  const b = await chromium.launch(); const p = await b.newPage({viewport: {width: 400, height: 850}});
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  const NOALARM = pg => pg.addInitScript(() => { const iv = setInterval(() => { if(window.alarmTick && !window.__na){ window.__na = 1; window.alarmTick = () => {}; } if(window.S){ S.alarmFor = null; const o = document.getElementById("overlay"); if(o && !S.close) o.innerHTML = ""; } }, 100); });
  await NOALARM(p);
  const cfgJs = `window.FB_CONFIG={apiKey:"fake",authDomain:"${PROJECT}.firebaseapp.com",projectId:"${PROJECT}"};window.FB_EMAIL=${JSON.stringify(EMAIL)};window.FB_EMULATOR=true;`;
  await p.route("**/firebase-config.js", r => r.fulfill({contentType: "text/javascript", body: cfgJs}));
  await p.goto("http://127.0.0.1:5173/"); await p.waitForSelector("#lgPw", {timeout: 15000});
  ok(true, "login screen shown");
  await p.fill("#lgEm", EMAIL); await p.fill("#lgPw", "rossz-jelszo"); await p.click("[data-act=fbLogin]"); await p.waitForSelector(".note.d", {timeout: 10000});
  ok(/Hibás/.test(await p.textContent(".note.d")), "wrong password rejected");
  await p.fill("#lgPw", PASS); await p.click("[data-act=fbLogin]");
  // közös bolti fiók: átmenetileg a régi mód (név + saját jelszó), nem lesz automatikusan Admin
  await p.waitForSelector("[data-act=pickMe][data-id=tamas]", {timeout: 15000}); ok(await p.evaluate(() => !S.me && !isAdmin()), "shop account: name picker, not admin automatically");
  ok(!!(await p.$("[data-act=fbLogout]")), "shop account: logout button on picker");
  await p.click("[data-act=pickMe][data-id=tamas]"); await p.waitForSelector("#pinA", {timeout: 5000});
  await p.fill("#pinA", "tamas1"); await p.fill("#pinB", "tamas1"); await p.click("[data-act=pinCreate]");
  await p.waitForFunction(() => S.dbOk && S.me === "tamas" && unlocked(), null, {timeout: 15000}); ok(true, "shop account: Tamás logged in with his own password");
  ok(await p.evaluate(() => isAdmin() && canCash()), "Tamás is admin");
  // owner gives Cili an email address
  await p.evaluate(() => { S.tab = "more"; S.sub = "settings"; render(); }); await p.waitForSelector("#em_c", {timeout: 5000});
  await p.fill("#em_c", "Cili@Example.com"); await p.click("[data-act=staffEmail][data-id=c]"); await p.waitForTimeout(1200);
  const cfg = await get("config/main"); ok(cfg.staff.some(x => x.id === "c" && x.email === "cili@example.com") && cfg.emails.includes("cili@example.com") && cfg.emails.length === 3, "staff email saved + emails list: " + JSON.stringify(cfg.emails));
  await p.evaluate(() => { S.sub = null; S.tab = "home"; render(); });
  // nested update merge (readBy)
  await p.evaluate(() => { S.sub = "msgs"; render(); return markRead(); }); await p.waitForTimeout(1500);
  const m1 = await get("messages/m1"); ok(m1 && m1.readBy && m1.readBy.b === 1 && m1.readBy.tamas > 0, "nested update merges readBy: " + JSON.stringify(m1 && m1.readBy));
  // waste (selejt) flow
  await p.evaluate(() => { S.sub = null; S.tab = "stock"; S.openItem = "i1"; render(); }); await p.waitForTimeout(500);
  await p.selectOption("#ws_i1", "1"); await p.waitForTimeout(2000);
  const i1 = await get("items/i1"); ok(i1 && i1.stock === 3 && i1.wasteSince === 1 && i1.unit === "karton", "selejt updated item: " + JSON.stringify(i1));
  const mv = (await list("moves")).filter(x => x.type === "selejt"); ok(mv.length === 1 && mv[0].ym && mv[0].by === "tamas", "selejt move logged with ym");
  ok(await p.evaluate(() => S.wasteLog.length === 1), "waste log listener sees it");
  // order create via app state + write()
  await p.evaluate(async () => { const id = uid(); const o = {id, date: ymd(addDays(new Date(), 1)), time: "11:30", name: "Teszt Elek", items: "5 kifli", remindMin: 30, status: "nyitott", by: S.me, at: Date.now(), extra: undefined}; S.orders = [...S.orders, o]; await write("orders/" + id, r => r.set(o)); });
  await p.waitForTimeout(1500);
  const os = await list("orders"); ok(os.length === 1 && os[0].name === "Teszt Elek" && !("extra" in os[0]), "order written (undefined fields ignored)");
  ok(await p.evaluate(() => S.orders.length === 1), "orders listener (where date>= orderBy date) works");
  // import
  const imp = {collections: {cash: {"2026-10-01": {date: "2026-10-01", total: 100000}}, assets: {audio_week: {d: "data:audio/mpeg;base64,AAAA"}}}};
  await p.evaluate(async j => { await importData(new File([JSON.stringify(j)], "x.json")); }, imp); await p.waitForTimeout(1500);
  ok((await get("cash/2026-10-01")) !== null, "import wrote cash doc");
  ok(await p.evaluate(() => CELEB_AUDIO.week === "data:audio/mpeg;base64,AAAA"), "celebration audio loaded from Firestore");
  // second device sees same data (realtime)
  const p2 = await (await b.newContext()).newPage({viewport: {width: 400, height: 850}}); await NOALARM(p2);
  await p2.route("**/firebase-config.js", r => r.fulfill({contentType: "text/javascript", body: cfgJs}));
  await p2.goto("http://127.0.0.1:5173/"); await p2.waitForSelector("#lgPw");
  await p2.click("[data-act=lgMode][data-m=reg]"); await p2.fill("#lgEm", "bobe@example.com"); await p2.fill("#lgPw", "bobe-123456"); await p2.fill("#lgPw2", "bobe-123456"); await p2.click("[data-act=fbRegister]");
  await p2.waitForSelector("[data-act=fbVerified]", {timeout: 10000}); ok(true, "registration → verify screen");
  await p2.click("[data-act=fbVerified]"); await p2.waitForSelector(".note.d", {timeout: 5000}); ok(/Még nincs/.test(await p2.textContent(".note.d")), "unverified cannot continue");
  ok((await oob()).some(o => o.email === "bobe@example.com" && o.requestType === "VERIFY_EMAIL"), "verification email sent");
  await verifyAll(); await p2.click("[data-act=fbVerified]");
  await p2.waitForFunction(() => S.dbOk && S.me === "b", null, {timeout: 15000}); ok(true, "Böbe logged in with own account after verifying");
  // forgot password
  const p3 = await (await b.newContext()).newPage({viewport: {width: 400, height: 850}}); await NOALARM(p3);
  await p3.route("**/firebase-config.js", r => r.fulfill({contentType: "text/javascript", body: cfgJs}));
  await p3.goto("http://127.0.0.1:5173/"); await p3.waitForSelector("#lgPw");
  await p3.click("[data-act=lgMode][data-m=forgot]"); await p3.fill("#lgEm", "bobe@example.com"); await p3.click("[data-act=fbReset]"); await p3.waitForSelector(".note.ok", {timeout: 10000});
  ok((await oob()).some(o => o.email === "bobe@example.com" && o.requestType === "PASSWORD_RESET"), "password reset email sent");
  // verified but not listed → no access
  await p3.click("[data-act=lgMode][data-m=in]"); await p3.click("[data-act=lgMode][data-m=reg]"); await p3.fill("#lgEm", "kulso@example.com"); await p3.fill("#lgPw", "kulso-123456"); await p3.fill("#lgPw2", "kulso-123456"); await p3.click("[data-act=fbRegister]");
  await p3.waitForSelector("[data-act=fbVerified]", {timeout: 10000}); await verifyAll(); await p3.click("[data-act=fbVerified]");
  await p3.waitForSelector("[data-act=fbRetry]", {timeout: 15000}); ok(true, "unlisted account sees 'no access'");
  ok(await p2.evaluate(() => !isAdmin()), "Böbe is not admin");
  await p.evaluate(async () => { const it = S.items.find(i => i.id === "i1"); await write("items/i1", r => r.update({stock: 9})); });
  await p2.waitForTimeout(1500); ok(await p2.evaluate(() => S.items.find(i => i.id === "i1").stock === 9), "realtime sync to second device");
  const ents = s => !s ? [] : s.p ? Object.values(s.p).filter(Boolean) : (s.entries || []);
  // műszak: két telefon egyszerre ír ugyanarra a napra – egyik sem törli a másikét
  if(await p2.$("#pinA")){ await p2.fill("#pinA", "1111"); await p2.fill("#pinB", "1111"); await p2.click("[data-act=pinCreate]"); await p2.waitForTimeout(1200); }
  ok(await p2.evaluate(() => S.me === "b"), "Böbe logged in on second device: " + await p2.evaluate(() => S.me));
  const SD = await p.evaluate(() => ymd(addDays(new Date(), 3)));
  await p.evaluate(d => setShift(d, [{staffId: "tamas", start: "06:00", end: "11:30"}]), SD);
  await p2.evaluate(d => { delete S.shifts[d]; return setShift(d, [{staffId: "b", start: "07:00", end: "11:30"}]); }, SD);
  await p.waitForTimeout(1500);
  let sh = await get("shifts/" + SD); ok(ents(sh).length === 2 && ents(sh).some(e => e.staffId === "tamas") && ents(sh).some(e => e.staffId === "b"), "shift: concurrent edits merged, nothing lost: " + JSON.stringify(ents(sh)));
  ok(await p.evaluate(d => shiftOf(d).length === 2, SD) && await p2.evaluate(d => shiftOf(d).length === 2, SD), "shift: both devices see both entries");
  await p.evaluate(d => setShift(d, shiftOf(d).filter(e => e.staffId !== "tamas")), SD); await p.waitForTimeout(1200);
  sh = await get("shifts/" + SD); ok(ents(sh).length === 1 && ents(sh)[0].staffId === "b", "shift: delete removes only that person");
  await p2.evaluate(d => { S.shifts[d] = {date: d, entries: []}; return setShift(d, [{staffId: "erika", start: "08:00", end: "11:00"}]); }, SD); await p.waitForTimeout(1200);
  sh = await get("shifts/" + SD); ok(ents(sh).length === 2 && ents(sh).some(e => e.staffId === "b"), "shift: stale device does not wipe others: " + JSON.stringify(ents(sh)));
  // műszak: valóban egyszerre mentő két telefon (régen itt veszett el az egyik beírás)
  { let lost = 0;
    for(let i = 0; i < 6; i++){ const D = await p.evaluate(k => ymd(addDays(new Date(), 10 + k)), i);
      await Promise.all([p.evaluate(d => setShift(d, [{staffId: "tamas", start: "06:00", end: "11:30"}]), D), p2.evaluate(d => setShift(d, [{staffId: "b", start: "07:00", end: "11:30"}]), D)]);
      await p.waitForTimeout(700); if(ents(await get("shifts/" + D)).length !== 2) lost++; }
    ok(lost === 0, "shift: truly simultaneous saves keep both entries (" + lost + "/6 lost)"); }
  // műszak: net nélküli telefon visszakapcsoláskor nem írja felül a közben mentett beírást
  { const DO = await p.evaluate(() => ymd(addDays(new Date(), 30)));
    await p.evaluate(d => setShift(d, [{staffId: "c", start: "06:00", end: "09:00"}]), DO); await p.waitForTimeout(1500);
    await p2.context().setOffline(true); await p2.waitForTimeout(500);
    const offRes = await p2.evaluate(d => setShift(d, [...shiftOf(d), {staffId: "b", start: "07:00", end: "11:30"}]), DO);
    ok(offRes === false, "shift: offline save reports offline");
    await p.evaluate(d => setShift(d, [...shiftOf(d), {staffId: "tamas", start: "06:00", end: "11:30"}]), DO); await p.waitForTimeout(1500);
    await p2.context().setOffline(false); await p2.waitForTimeout(6000);
    const so = ents(await get("shifts/" + DO)).map(e => e.staffId).sort().join(",");
    ok(so === "b,c,tamas", "shift: offline device does not overwrite others after reconnect: " + so); }
  // műszak: régi formátumú (entries tömbös) nap átállítása az első mentéskor, semmi nem vész el
  { const DL = await p.evaluate(() => ymd(addDays(new Date(), 40)));
    await put("shifts/" + DL, {date: DL, entries: [{staffId: "c", start: "06:00", end: "09:00"}, {staffId: "b", start: "07:00", end: "11:00"}], by: "tamas", at: Date.now()});
    await p.waitForTimeout(1500);
    ok(await p.evaluate(d => shiftOf(d).length === 2, DL), "shift: legacy day readable");
    await p.evaluate(d => setShift(d, [...shiftOf(d).filter(e => e.staffId !== "b"), {staffId: "tamas", start: "06:00", end: "11:30"}]), DL); await p.waitForTimeout(1500);
    const sl = await get("shifts/" + DL), ids = ents(sl).map(e => e.staffId).sort().join(",");
    ok(ids === "c,tamas" && !("entries" in sl), "shift: legacy day migrated, delete + add applied: " + ids + " " + JSON.stringify(sl).slice(0, 200)); }
  // konyhai bon: automatikus nyomtatás valódi tranzakcióval (pultos felvétel + online elfogadás)
  { await p.evaluate(() => { window.__prints = []; window.__bonPrinter = { print: async o => { window.__prints.push(o); return {ok: true}; } };
      localStorage.setItem("pb.prnOn", "1"); localStorage.setItem("pb.prnSince", String(Date.now() - 1000)); });
    await p.evaluate(() => write("config/main", r => r.merge({printer: {host: "192.168.0.250", port: 9100, cp: 18, acc: true}}))); await p.waitForTimeout(1500);
    await p.evaluate(() => { S.sub = null; S.tab = "web"; render(); }); await p.waitForTimeout(500);
    await p.evaluate(() => A.pultOpen()); await p.waitForTimeout(400);
    await p.click("[data-act=pultPick][data-id=hd]"); await p.click("[data-act=pultAdd]"); await p.click("[data-act=pultEat][data-k=elvitel]"); await p.click("[data-act=pultSend]");
    await p.waitForFunction(() => window.__prints.length >= 1, null, {timeout: 20000}).catch(() => {});
    const pultN = await p.evaluate(() => window.__prints.length);
    const pultDocs = (await list("weborders")).filter(o => o.src === "pult");
    ok(pultN === 1 && pultDocs.length === 1 && pultDocs[0].bonAt > 0 && pultDocs[0].seq === 1, "bon: pult order printed automatically (" + pultN + ") " + JSON.stringify(pultDocs.map(o => ({bonAt: o.bonAt, bonErr: o.bonErr, seq: o.seq}))));
    await put("weborders/wb1", {no: "318", at: Date.now(), name: "Online Olga", phone: "+36301112233", eat: "helyben", when: "asap", items: [{id: "hb", name: "Hamburger", opts: [], unit: 2000, qty: 1}], total: 2000, qtyTotal: 1, status: "new"});
    await p.waitForFunction(() => (S.web || []).some(o => o.id === "wb1"), null, {timeout: 10000}).catch(() => {});
    await p.evaluate(() => A.webAccept({id: "wb1", m: "10"}));
    await p.waitForFunction(() => window.__prints.length >= 2, null, {timeout: 20000}).catch(() => {});
    const w = await get("weborders/wb1"), n2 = await p.evaluate(() => window.__prints.length);
    ok(n2 === 2 && w.status === "accepted" && w.bonAt > 0 && w.seq === 2, "bon: online order printed automatically after accept (" + n2 + ") " + JSON.stringify({status: w.status, bonAt: w.bonAt, bonErr: w.bonErr, seq: w.seq}));
    await p.waitForTimeout(3000); ok(await p.evaluate(() => window.__prints.length) === 2, "bon: no duplicate prints"); }
  await p.screenshot({path: path.join(__dirname, "e2e.png")});
  ok(errs.length === 0, "no page errors " + errs.join(" | "));
  await b.close(); srv.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED"); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); if(process.env.CI) console.log("::error::CRASH " + String(e && (e.stack||e.message) || e).replace(/\n/g," | ").slice(0,900)); process.exit(1); });
