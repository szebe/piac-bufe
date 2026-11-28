// Az APK titkosítása kiadáskor (AES-256-GCM). Kulcs: APK_KEY környezeti változó (base64, 32 bájt) = GitHub secret.
// Kimenet: PiacBufe.apk.enc = "PBAPK1" + iv(12) + titkosított adat + tag(16); PiacBufe.apk.json = {kid, size, at}
// Kibontani csak az appba belépve lehet (Több → Android app letöltése), a kulcs a config/apk dokumentumban van.
// Használat: APK_KEY=... node tools/apk-encrypt.js PiacBufe.apk kimeneti-mappa
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const [src, outDir = "."] = process.argv.slice(2);
const key = Buffer.from(String(process.env.APK_KEY || "").trim(), "base64");
if(key.length !== 32){ console.error("Hibás vagy hiányzó APK_KEY (32 bájtos base64 kulcs kell)."); process.exit(2); }
const data = fs.readFileSync(src), iv = crypto.randomBytes(12);
const c = crypto.createCipheriv("aes-256-gcm", key, iv);
const out = Buffer.concat([Buffer.from("PBAPK1"), iv, c.update(data), c.final(), c.getAuthTag()]);
const kid = crypto.createHash("sha256").update(key).digest("hex").slice(0, 8);
fs.writeFileSync(path.join(outDir, "PiacBufe.apk.enc"), out);
fs.writeFileSync(path.join(outDir, "PiacBufe.apk.json"), JSON.stringify({kid, size: data.length, at: Date.now()}));
console.log(`Titkosítva: ${data.length} bájt, kulcs-azonosító ${kid}`);
