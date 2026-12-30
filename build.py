#!/usr/bin/env python3
"""Builds www/index.html (Android app + web/iPhone version) from src/app.html.
src/app.html is the single source; it also runs unchanged as the claude.ai artifact."""
import hashlib, json, pathlib, re
root = pathlib.Path(__file__).parent
# közös étlap: src/menu.js → a két forrásfájl /*@menu*/ … /*@menu-vége*/ része (így a két oldal ára mindig egyezik)
menu = "\n".join(l for l in (root / "src/menu.js").read_text(encoding="utf-8").strip().split("\n") if not l.startswith("//"))
for name in ["src/app.html", "src/rendeles.html"]:
    f = root / name; t = f.read_text(encoding="utf-8")
    n, k = re.subn(r"/\*@menu\*/.*?/\*@menu-vége\*/", lambda m: "/*@menu*/\n" + menu + "\n/*@menu-vége*/", t, flags=re.S)
    if k != 1: raise SystemExit(f"{name}: hiányzik a /*@menu*/ … /*@menu-vége*/ jelölés")
    if n != t: f.write_text(n, encoding="utf-8"); print("étlap frissítve:", name)
# extrás termékfotók listája (www/img/<tétel>_<kulcs>….jpg) → src/rendeles.html IMG_X
f = root / "src/rendeles.html"; t = f.read_text(encoding="utf-8")
xs = sorted(x.stem for x in (root / "www/img").glob("*_*.jpg"))
n, k = re.subn(r"/\*@kepek\*/.*?/\*@kepek-vége\*/", lambda m: "/*@kepek*/" + json.dumps(xs) + "/*@kepek-vége*/", t, flags=re.S)
if k != 1: raise SystemExit("src/rendeles.html: hiányzik a /*@kepek*/ … /*@kepek-vége*/ jelölés")
if n != t: f.write_text(n, encoding="utf-8"); print("extrás fotók:", ", ".join(xs) or "nincs")
# címkefotók listája (www/img/cimke-<tétel>-<kulcs>.jpg) → src/rendeles.html IMG_F
t = f.read_text(encoding="utf-8")
cs = sorted(x.stem[len("cimke-"):] for x in (root / "www/img").glob("cimke-*.jpg"))
n, k = re.subn(r"/\*@cimkek\*/.*?/\*@cimkek-vége\*/", lambda m: "/*@cimkek*/" + json.dumps(cs) + "/*@cimkek-vége*/", t, flags=re.S)
if k != 1: raise SystemExit("src/rendeles.html: hiányzik a /*@cimkek*/ … /*@cimkek-vége*/ jelölés")
if n != t: f.write_text(n, encoding="utf-8"); print("címkefotók:", ", ".join(cs) or "nincs")
src = (root / "src/app.html").read_text(encoding="utf-8")
ver = hashlib.sha1(src.encode()).hexdigest()[:10]
import datetime
try:
    import zoneinfo; _tz = zoneinfo.ZoneInfo("Europe/Budapest")
except Exception:
    _tz = datetime.timezone(datetime.timedelta(hours=1))
built = datetime.datetime.now(_tz).strftime("%Y.%m.%d. %H:%M")  # kiadás ideje – a Több menü alján látszik
head = f'''<!doctype html>
<html lang="hu"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#ffffff">
<meta name="robots" content="noindex, nofollow">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Piac Büfé">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" href="icon-192.png">
<script src="firebase-app-compat.js"></script>
<script src="firebase-auth-compat.js"></script>
<script src="firebase-firestore-compat.js"></script>
<script src="firebase-config.js"></script>
<script>window.APP_VERSION = "{ver}"; window.APP_BUILT = "{built}";
if ("serviceWorker" in navigator && location.protocol === "https:" && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()))
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js?v={ver}").catch(() => {{}}));
</script>
</head><body>
'''
# celebration music lives in Firestore (assets/audio_*) in the app build, not in the public code
src_app = src
for f in ["firebase-app-compat.js", "firebase-auth-compat.js", "firebase-firestore-compat.js"]:
    (root / "www" / f).write_bytes((root / "node_modules/firebase" / f).read_bytes())
out = head + src_app + "\n</body></html>\n"
(root / "www/index.html").write_text(out, encoding="utf-8")
for f, src in [("qrcode.js", "node_modules/qrcode-generator/qrcode.js"), ("jsQR.js", "node_modules/jsqr/dist/jsQR.js")]:
    (root / "www" / f).write_bytes((root / src).read_bytes())
(root / "www/rendeles.html").write_text((root / "src/rendeles.html").read_text(encoding="utf-8"), encoding="utf-8")
sw = (root / "sw.template.js").read_text(encoding="utf-8").replace("__VERSION__", ver)
(root / "www/sw.js").write_text(sw, encoding="utf-8")
(root / "www/version.json").write_text(json.dumps({"v": ver}), encoding="utf-8")
(root / "www/offline.html").write_text((root / "offline.html").read_text(encoding="utf-8"), encoding="utf-8")
print("built www/index.html", ver, len(out)//1024, "KB")
