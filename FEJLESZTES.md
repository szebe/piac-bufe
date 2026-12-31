# Piac Büfé app – fejlesztési leírás (átadás új sessionnek)

Utoljára frissítve: 2026-11-28. Ezt a fájlt **minden új fejlesztési session elején el kell olvasni.**
Megrendelő: Szebeni Tamás (Szebe Kft., Cegléd, Piac Büfé). A kommunikáció **magyarul** folyik, közérthetően (nem programozó).

---

## 1. Munkarend – KÖTELEZŐ

- **Semmit nem adunk ki (nem kerül a `main` ágra), amíg Tamás nem írja: „mehet” / „mehet a frissítés”.**
  „Még ne add ki, csak jegyezd meg” = csak feljegyezni vagy előkészíteni.
- Minden változtatás külön ágon készül (pl. `muszak-szinkron`). A teszt workflow (`.github/workflows/test.yml`) minden nem-main ágon lefut.
- A kész, de még ki nem adott változtatásokat a `kovetkezo-frissites` ágba is be kell olvasztani.
- **Kiadás menete:**
  1. `git checkout -B kiadas-<dátum> origin/main`
  2. beolvasztod a kiadandó ágakat
  3. push, megvárod a zöld tesztet
  4. `git checkout main && git merge --ff-only kiadas-<dátum> && git push`
  5. megvárod a build workflow-t: `gh run list -R szebe/piac-bufe -b main`
  6. utána a `main`-t beolvasztod a `kovetkezo-frissites`-be (ütközésnél mindkét oldalt meg kell tartani)
- CI-hiba részletei: check-run annotációk (`gh api repos/szebe/piac-bufe/check-runs/<job>/annotations`) vagy `gh run view <id> --log-failed`.
- Commit-üzenetek magyarul.

## 2. Felépítés

| Rész | Hol |
|---|---|
| Az app teljes forrása (egy fájl) | `src/app.html` |
| Vásárlói rendelőoldal | `src/rendeles.html` |
| **Étlap (árak, opciók) – egyetlen forrás** | `src/menu.js` → a build bemásolja a két HTML `/*@menu*/ … /*@menu-vége*/` részébe. Árat csak itt kell módosítani! |
| Build | `python3 build.py` → `www/index.html`, `www/rendeles.html`, `www/sw.js`, `www/version.json`, `www/offline.html` |
| Adatbázis-szabályok | `firestore.rules`. Kézzel kell bemásolni a Firebase konzolba (Firestore → Rules → Publish)! |
| Google Táblázat-export (kasszazárás) | `google-tablazat.gs` (Apps Script, dátum szerint frissíti a sort) |
| Konyhai bonnyomtató, natív rész | `android/app/src/main/java/hu/piacbufe/crm/BonPrinterPlugin.java` (nyers TCP, 9100-as port) |
| Android | `android/` (Capacitor), ikonok: `resources/` + `android/app/src/main/res/mipmap-*` |
| Build és kiadás | `.github/workflows/build.yml`: teszt, APK, GitHub Pages |

- **Firebase-projekt:** `bufe001-13dbb`. A közös bolti fiók: `szebekft@gmail.com`. Volt egy véletlenül létrehozott második projekt is, azt nem használjuk.
- **Domain:** `piacbufe83.hu` (Forpsi DNS: 4 A-rekord a GitHub Pages felé, www CNAME `szebe.github.io`).
  - `/` = rendelőoldal, `/app` = személyzeti app, `/letoltes` = APK letöltése.
- **Automatikus frissítés:** az androidos app a `https://piacbufe83.hu/app/` címről töltődik be (`capacitor.config.json` → `server.url`). Internet nélkül az `offline.html` jelenik meg.
  - Az app percenként lekéri a `version.json`-t. Új verziónál újratölt, ha senki nem használja (3 perc tétlenség vagy háttér), különben a „Frissítés” sávot mutatja. Végtelen ciklus ellen verziónként egyszer próbál.
  - **Új APK csak natív változásnál kell** (ikon, engedélyek, Capacitor-beállítás). Ilyenkor szólni kell Tamásnak, hogy telepítse a telefonokra.
- Az iPhone-os kolléga a webes változatot használja (`piacbufe83.hu/app`).

## 3. Tesztelés

- **E2E (CI-ben):** `test/e2e.js`, Firestore- és Auth-emulátorral (szabálytesztek, belépés, két eszköz szinkronja, műszak-ütközés).
- **Helyi gyorsteszt álFirebase-zel:**
  ```
  npm ci
  python3 build.py && python3 test/make-mock.py
  PW=$(npm root -g)/playwright node test/t68.js
  ```
  A mock rögzített dátuma: 2026-10-30, péntek. Belépés: `#lgPw` = `titok`, majd `pickMe`.
- Szintaxis-ellenőrzés: a `www/index.html` legnagyobb `<script>` blokkja → `node --check`.
- Playwright: az `aria-disabled` gombokra `{force:true}` kell.
- Időzítő: `test/t71.js`. Rendelés-hang: `test/t72.js`. App-letöltés: `test/t73.js`. Elsötétítés: `test/t74.js`.
- Pultos rendelés + bon: `test/t70.js` (álnyomtató: `window.__bonPrinter`).
- A nem-main ágakon a CI le is fordítja az androidos appot (debug), így a natív hiba még kiadás előtt kiderül.

## 4. Jogosultságok

`ROLES`: `staff` (Dolgozó), `admin` (Adminisztrátor), `readonly` (Csak olvasás / „Olvasó”), `owner` (Admin főfiók).

- **E-mailes belépés (kiadva 2026-11-18):** mindenki saját e-mail címmel és jelszóval lép be (Firebase Auth), regisztráció + e-mail-megerősítés + elfelejtett jelszó. Az admin a Beállítások → Kollégák listában írja be a kolléga e-mail címét; a `config/main.emails` lista ebből készül, a Firestore-szabályok ez alapján engednek (megerősített cím kell).
- **Átmenet:** a közös bolti fiókkal (`szebekft@gmail.com`, `FB_EMAIL`) továbbra is a régi módon lehet belépni: névválasztás + saját jelszó (`staff[].pinHash`, SHA-256). Ilyenkor NEM lesz automatikusan Admin. A névválasztó alján „Kilépés a közös fiókból”. Saját fióknál a névre kétszer koppintva lehet kilépni.
- Régi (közös fiókos) jelszó: **Több → Jelszó módosítása**; törölni csak az **Admin (főfiók)** tudja. Ha az Admin jelszava veszik el: Firebase konzol → Firestore → `config/main` → `staff` → az Admin elemnél a `pinHash` törlése.

## 5. Funkciók és üzleti szabályok

- **Kassza:**
  - Kasszazárás oldal, kiadás és pénzkivét (a Főoldalon egymás mellett).
  - **Zárás után** csak az Admin (főfiók) vehet ki pénzt (`wdAfter`). Ez a következő napi nyitóból vonódik le, a mai forgalmat nem módosítja.
  - **Nincs** felugró vagy telefonos kasszazárás-emlékeztető.
- **Pékáru (hot dog kifli, hambi zsemle, kenyér):**
  - Az érkezést az app **automatikusan beírja az előző (nyitvatartási) napi rendelésből** (`autoArrive`). A Főoldalon nincs érkezés-kártya.
  - **Eltérés javítása:** Készlet → Leltár fül → „Ma érkezett pékáru” → „Eltért? Javítás”. Naplózva (`edits`), az automatikus beírás nem írja felül.
  - 11 órakor pékáru-leltár, utána a Főoldalon látszik a „Holnap érkezik” sáv.
  - A holnapi rendelés akkor is mentődik, ha aznap nem jött pékáru.
  - **„Pékáru rendelés” (2026-12-06):** két sor (`bakeRows`): „Ma érkezett (mára rendelt)” és „Holnapra / <nap>ra/re rendelve” (ragozott napnevek: `DAYS_RA`), **Beírás / Módosítás** gombbal (`bakeHomeEdit/Save`, `S.bh`). **Főoldal:** csak a még ki nem töltött sor(ok) látszanak (piros keretes kártya), kitöltés után eltűnnek. **Módosítás: Több → Pékáru** („Mai pékáru” kártya, mindkét sor). A mai érkezés módosítása naplózva (`edits`), a készlet igazodik; nap végi leltár után csak admin. A rendelés módosítása naplózva (`orderEdits`). **Javított hiba:** korábban, ha a mai érkezés nem volt beírva (mert előző nap kimaradt a rendelés), a Főoldal pékárus része el sem jelent meg, így a holnapi rendelést sem kérte. Teszt: `test/t80.js`.
- **Műszak:**
  - Napi dokumentum: `shifts/<dátum>`.
  - Mentéskor **személyenként** kerül a szerverre: `shifts/<dátum>.p.<staffId> = {staffId,start,end}` (set merge, törlés `FieldValue.delete()`). Így két egyszerre mentő telefon, és a net nélkül mentő telefon sem írja felül a másik beírását (2026-11-28 javítva; előtte a teljes lista visszaírása miatt elveszhetett beírás).
  - Régi formátum: `entries` tömb. Olvasáskor `shiftEntries()` mindkettőt kezeli; az első mentés átállítja a napot `p`-re és törli az `entries`-t.
  - A fel nem töltött napnál ⏳ jelzés látszik.
- **Olvasó nézet, Főoldal:** heti forgalom hétfőtől vasárnapig, a mai nap kiemelt. Lapozás ujjkövető animációval és nyilakkal, pöttyjelző.
- **Online rendelés (`weborders`):**
  - Nyitvatartás 6:00–11:00, utolsó rendelés 10:45.
  - Helyben vagy elvitel kötelező. Csíp-fokozat, pótrendelés, visszavonás elfogadás előtt.
  - A tableten Új / Készül / Kész oszlopok.
  - Tesztüzem-felirat, amíg nincs élesítve (`public/menu.live`).
- **Törzsvásárlói program:**
  - 10 pecsét, egy jutalom. Naponta 1 étel-pecsét (500 Ft felett, kiegészítők nélkül), külön 1 kávé-pecsét.
  - Jutalomnak csak olyan étel választható, amit korábban fogyasztott, alapáron. A pecsétek 6 hónap után lejárnak.
  - QR: `PIACBUFE:<telefonszám>`, beolvasás a tableten.
  - Átvételkor 10 különböző köszönőüzenet jelenik meg.
- **Italok:**
  - Ásványvíz: szénsavas / szénsavmentes, „300 Ft + 50 Ft palack”. Fotó (2026-12-31, még nincs kiadva, ág: `asvanyviz-kep`): `av.jpg` (1080×720, szénsavas + szénsavmentes Mizse) és listakép `av-k.jpg`.
  - Üdítő (2026-12-06): **méret** (2 dl 300 / 3 dl 450 / 0,5 l palack 650 – „600 Ft + 50 Ft palack”) + **fajta** (Coca-Cola, Coca-Cola Zero, Fanta). Menüben `flav`/`flavTitle` (második, egyválasztós sor, `sel.f`); a tétel neve `itemName()`: „Fanta 3 dl”. Pulton és a vásárlói oldalon is két sor.
  - **Üdítő címkefotók és főkép a rendelőoldalon (kiadva 2026-12-31):** a Fajta gombokon címkefotó + kis név, pipa a sarokban (`flavBtn`). Kép: `www/img/cimke-<tétel>-<kulcs>.jpg` (`cimke-ud-cc.jpg`, `cimke-ud-ccz.jpg`, `cimke-ud-fa.jpg`; 2:1 arány, kb. 480×240), a listát a `build.py` tölti ki (`IMG_F`). Amíg nincs kép, a szöveges gomb marad. Rövid név a menüben: `flav[].s` („Cola Zero”); a tétel és a bon neve változatlan. Üdítő főkép: `ud.jpg` (1080×720, a három palack egymás mellett) és listakép `ud-k.jpg`. A képeket Tamás adta, közlése szerint van rá engedélye (2026-12-31). A pulton marad a szöveges gomb. Teszt: `test/t104.js`.
  - Tea: 2 dl 150 · 3 dl 200 · 0,5 l 300 · 1 l 600 · 1,5 l 900. **Tea fotó (2026-12-31, még nincs kiadva, ág: `tea-kep`):** `tea.jpg` (1080×720) és listakép `tea-k.jpg`, Tamás saját (ChatGPT-vel készült) képe.
- **Pultos rendelés + konyhai bon (`konyhai-bon` ág):**
  - Nyomtató: **Equip 351004**, Wi-Fi, ESC/POS, 80 mm. Az app a tabletről nyers TCP-n küldi (alapból 9100-as port), ehhez kell a natív `BonPrinter` bővítmény → csak androidos appból nyomtat, böngészőből nem.
  - Beállítás: Több → Konyhai bonnyomtató. IP/port/ékezet közös (`config/main.printer`, csak admin); „Ez az eszköz nyomtat bont” eszközönként (`localStorage pb.prnOn`).
  - Automatikus bon lefoglalása (`bonClaim`, tranzakció): a saját, még szerverre úton lévő mentést a tranzakció nem látja → `bonPrint` 8×1,5 mp-ig újrapróbálja; abbahagyja, ha helyben már van `bonAt` (másik eszköz vitte) vagy nem „accepted”. (2026-12-20, teszt: t92)
  - Éles beállítás (2026-12-20): Equip 351004, büfé Wi-Fi „@router”, fix IP a nyomtatón (STA IP static) **192.168.0.250**, port 9100, CP852 ékezetek jók.
  - **Verzió a Több menü alján** (2026-12-20): `build.py` beírja a kiadás idejét (`window.APP_BUILT`, budapesti idő) és a forrás-hash elejét (`APP_VERSION`); így látszik, friss-e az eszköz.
  - **Előre beírt napi teendők** (2026-12-25, teszt: t98): `todos/{id} = {date, text, time, yearly, done:{[nap]:{by,at}}, deleted}` (a munkatársi wildcard-szabály fedi, nincs rules-változás). Felvétel csak admin: Műszak naptárban a nap **+** gombja → a beosztás űrlapja alatt „📋 + Teendő erre a napra” (kiadva 2026-12-27; a napkártyán állandó „+ Teendő” link már nincs; zárva napon nincs + gomb, oda a lenti kártyáról vehető fel), vagy a Műszak oldal alján „📋 Előre beírt teendők” (dátumválasztó, közelgők listája, szerkesztés/törlés). Ismétlés (`repeat`): egyszeri / havonta (minden hónap ugyanazon napján; ha nincs ilyen nap, a hónap utolsó napján) / évente (febr. 29 → nem szökőévben febr. 28.); a felvétel napjától. Régi `yearly:true` = évente. El nem végzett ismétlődőnél a legutóbbi előfordulás „Lejárt”. Aznap a büfé tabletjén (`todoHere` = `prnDev`, a bonnyomtató-eszköz) felugró ablak „Fontos teendő mára az üzenőfalon!” (időpont esetén attól, 5 percenként hang), „Megnézem” → Üzenőfal (30 perc szundi), „Emlékeztess 1 óra múlva”. Üzenőfal tetején „📋 Mai teendők” + Elvégezve (bárki), rögzíti ki/mikor; el nem végzett teendő „Lejárt” jelöléssel marad.
  - **Képernyő ébren tartása admin belépésnél alapból BE** (2026-12-23, teszt: t97): adminnál indításkor, visszatéréskor és koppintáskor `navigator.wakeLock`; más felhasználónál csak ha a gombbal bekapcsolták (`pb.wakeOn`); gombbal kikapcsolva `pb.wakeOff` = 1, az eszköz megjegyzi.
  - **Bonon a kiszerelés a név mögött** (2026-12-23): ha a tétel első opciója a termék egyik `vars` neve (pl. tea 3 dl), a bon „1x Tea (3 dl)” sort ír, ez az opció nem jön külön sorban. Üdítőnél a méret eleve a névben van.
  - **Bonon a fizetendő összeg** (2026-12-23): az „Összesen: N tétel” alatt dupla széles/magas „Fizetendő: 5 750 Ft” (`o.total`, ha nincs: tételek unit×qty); pótrendelésnél „Pótrendelés: …”.
  - **Tesztüzem megszüntetve** (2026-12-23): a rendelőoldal mindig élesként működik (nincs TESZTÜZEM sáv, a `public/menu.live/test` jelzők nem számítanak). Appban a gomb: „Online rendelés aktív / szünetel”, a Tesztüzem és Élesítés gombok törölve.
  - **Rendelőoldal új arculat** (2026-12-21/22, Tamás design-képe alapján): bordó (#7C1D1D) / krém (#F6EAD6) / narancs (#D9531E), Oswald betű (www/fonts, latin + latin-ext 600/700), logós fejléc kockás csíkkal, „Cegléd • mai nyitvatartás”, „Előrendelés – fizetés a pultnál” címke, nagy fotó (www/img/hero.jpg), termékkártyák fotóval (`IMG` térkép; saját fotó: mh, mg, ms, hb, hd, pv, kv – `IMG_BIG`: a termékoldal tetején is, 3:2 arányban, teljes kép, 1080×720; `IMG_K` = `img/<id>-k.jpg`: közelebbi kis kivágás az étlap listájához, 312×256, logó nélkül; új fotók 2026-12-28), a többinél ikon; **extrás fotók** (kiadva 2026-12-29; eddig a kávéfajtákhoz van kép: kv_tej, kv_tsz, kv_hab – cappuccino, forró csoki és az ételek extrái még hiányoznak): a termékoldalon extra (vagy hamburger Sajtos) kiválasztásakor a kép jobbról beúszik, levételkor balról vissza (`pickImg`, `imgSync`); új kép felvétele: `www/img/<tétel>_<kulcs>[_<kulcs>].jpg` (1080×720, kulcsok ábécérendben: psajt, lhagyma, sajtos, dhus, sajt, phagyma, dvirsli, pvirsli; kávéfajták: tej, tsz, hab, cap, fcs), a listát (`IMG_X`) a build.py magától tölti. Hamburger: Plusz sajt (+200 Ft, kiadva 2026-12-29), Sajtosnál a neve „Dupla sajt” (`nv` a menu.js-ben, `exN`); képek: `hb_sajtos` (a sima + plusz sajté is), `hb_psajt_sajtos` (dupla sajtos), `hb_dhus`, `hb_dhus_sajtos`, `hb_dhus_psajt_sajtos`; teszt: `test/t103.js`; ha nincs közös fotó, az utoljára koppintott extráé, ha az sincs, az alapkép marad; teszt: `test/t101.js`; ☰ menü; nagy Kosár gomb. A Pages build a logót, www/img-t és www/fonts-ot a site gyökerébe is másolja.
  - **Ajánlói program** (2026-12-21, teszt: t96 + e2e): új vevő a csatlakozáskor megadja az ajánló kártyaszámát/mobilszámát (rendelőoldal, `?ref=XXXX` link, vagy pultnál a Pecsét ablakban új kártyánál). Rendelés `ref` mező (szabály: 4 jegy vagy +36 mobil). Jóváírás az új vevő ELSŐ pecsétjénél: új vevő +2 (`REF_NEW`), ajánló +5 (`REF_BONUS`) ételpecsét `{d, b:"ref", it:[]}`; ajánló csak létező tag, nem önmaga; havonta max 3 (`REF_MONTH`). Ajándékpecsét nem számít napi pecsétnek; ha a 10-ben ajándék is van, bármelyik étel választható.
  - **Online rendelési idő naponként** (2026-12-21, teszt: t95): `public/menu.hours[0..6] = {on, from, last, to}` (0 = vasárnap). Appban: Rendelés fül → Online panel → „Rendelési idő … Módosítás” (admin/tulajdonos). Rendelőoldal: rendelni `from`–`last` között, átvételi idő `from`–`to`; zárt napon/után a következő nyitott nap kezdését írja; fejléc „nyitva ma …”. Alap: 6:00–10:50, átvétel 11:00-ig. Ünnep/egyedi zárva tartás továbbra is `public/menu.closed`.
  - **Pecsét online rendelésre leadás utáni csatlakozással** (2026-12-20, teszt: t94 + e2e): ha a vásárló a köszönő oldalon csatlakozik, a még nyitott, azonos számú rendelésén `loyal: true` lesz (új szabály: a vásárló csak ezt az egy mezőt, csak true-ra, csak new/accepted/ready rendelésen írhatja – **firestore.rules-t be kell másolni a konzolba!**). `webDone`: ha `loyal` hamis, de van `loyalty/<hash>` kártya ugyanerről a számról, akkor is jár a pecsét. Kártyán: „Online rendelésnél nem kell: átvételkor magától jóváírjuk.”
  - **Napi konyhai sorszám** (2026-12-20, teszt: t93): `config/queue = {day, n}` tranzakcióval (4 mp időkorlát, hiba/offline esetén a ma látott legnagyobb + 1). Pult: felvételkor, online és pótrendelés: elfogadáskor kap `seq` + `seqDay` mezőt; szerkesztés megtartja. Bonon felirat nélkül, a jobb alsó sarokban (ESC a 2, GS ! 0x22); a #szám marad a vevőnek. Készül kártyán fekete jelvény, a Készül oszlop sorszám szerint rendezett. Online későbbi átvételnél „ÁTVÉTEL hh:mm” sor a bonon. Tételsorok dupla szélesek + magasak (24 karakter/sor), Tamás kérésére jobban olvashatók.
  - Ékezetek: CP852, `ESC t 18` (állítható). Ha hibás, „Ékezet nélkül” mód.
  - Pultos rendelés: Rendelés → Online rendelések → „＋ Pultos rendelés”. A `weborders`-be kerül `src:"pult"`, `status:"accepted"`, telefonszám nélkül, és a táblán a Készül oszlopban jelenik meg.
  - Bon mindig kimegy elfogadott rendelésnél (pult, online, pótrendelés). A nyomtató-tablet „lefoglalja” (`bonAt`/`bonBy`, tranzakció), így két tabletről sem jön ki duplán. Hibánál `bonErr`, a kártyán „Bon nem jött ki” jelzés és „Bon nyomtatása” gomb.
  - A bonon nincs ár, felirata: „KONYHAI BON – NEM NYUGTA”.
- **App letöltése csak belépve (2026-11-28):** a nyilvános oldalon (piacbufe83.hu/app/) csak a titkosított `PiacBufe.apk.enc` (+ `PiacBufe.apk.json`: kulcs-azonosító) van fent, nyers APK sehol (a GitHub építési fájlokban sem). Titkosítás kiadáskor: `tools/apk-encrypt.js`, AES-256-GCM, kulcs a **GitHub secret `APK_KEY`**. Kibontás: appban (böngészőből) **Több → Android app letöltése**, a kulcsot a `config/apk` dokumentumból olvassa (csak bejelentkezett munkatárs). Kulcs létrehozása/cseréje: ugyanott, admin. Ha az `APK_KEY` hiányzik, a kiadás figyelmeztet, és nem kerül fel letölthető app (a weboldal frissül). Az appon belül (Capacitor) nem lehet letölteni – Chrome-ban kell. Teszt: `test/t73.js`.
- **Rendelés fül (2026-11-28):** a Rendelés gomb egyből a rendelések táblájára visz (`webView`, sub üres). Felül egy sor: ＋ Új rendelés (pult), Előrendelések (`sub:"pre"` → `orderView`), ★ Pecsét, Online beállítások (összecsukható: szüneteltetés, tesztüzem, élesítés, elfogyott tételek). Cím és vissza gomb nincs, hogy több férjen ki. Új rendelésnél kompakt opciók: „Kér” sor (szósz, sajt, extrák, csípősség – egy gomb, koppintásonként erősebb), „Nélküle” sor (piros). A kiválasztott Helyben / Elvitel gomb ugyanúgy néz ki, mint a kiválasztott étel: halványzöld háttér, sötétzöld keret (`.seg.peat`). A tábla felső sávjának jobb oldalán ugyanaz a konyhai időzítő, mint a Főoldalon, kompaktan (`tmrInline`: 1′ / 1,5′ / 2′ / +1′, futáskor idő + csík + ✕, lejártkor piros villogás); közös állapot, lejártkor ott is újrarajzol (`tmrShown`). Teszt: `test/t78.js`. **Készül oszlop:** alapból kis kártyák (`webMini`: szám, Pult/Online, Helyben/Elvitel, tételek egy sorban, idő, összeg), koppintásra kinyílik a teljes kártya (`S.f.wbOpen`); „Nagy nézet / Kis nézet” kapcsoló eszközönként (`pb.wbBig`). **Utólagos szerkesztés** (✎ Szerkesztés, csak Készül): a rendelő felület a rendelés tételeivel (`S.pult.edit`), pecsét sor nélkül; mentéskor `items/total/qtyTotal/eat` (+ pultnál név), `editedAt/editedBy/edits`, `bonAt:0` → **új, teljes bon** „*** MÓDOSÍTVA hh:mm ***” fejléccel (`bonAuto` kulcsa `id:editedAt`). Mégse: nem ment, a félbehagyott új rendelés megmarad (`S.pultBak`). Teszt: `test/t79.js`. **Italok gyors felvétele:** kávé, tea, üdítő, ásványvíz kiválasztásakor a kiszerelés + darabszám + Hozzáad doboz közvetlenül az adott kategória csempéi alatt nyílik meg, nem felül (`PULT_INLINE`). **🎟 Voucher (2026-12-08):** a Rendelés fül felső sorában. `vouchers/<id>` = `{name, what (szabad szöveg), phone (nem kötelező), used, usedAt, usedBy, by, at}`; gyorsgombok (1 ingyen étel / ital / kávé …) a szöveghez fűznek. Lista: **kis kártyák** (név, mit kap, telefon; telefonon 2 egymás mellett), koppintásra kinyílik a teljes sor a gombokkal (`S.f.vchOpen`), mint a Készül oszlopban; nincs keresés. **Névsor** (magyar ábécé) vagy **Felvétel sorrend** (eszközönként, `pb.vchSort`); Beváltás (két koppintás) → „Beváltott” összecsukva, Visszaállítás; Szerk.; Törlés (két koppintás). Szabálymódosítás nem kell (munkatárs mindent ír). Felvétel után a helyi lista csak akkor bővül, ha a felhőfrissítés még nem hozta (korábban kétszer látszott), dupla koppintás ellen `vchSaving`. Teszt: `test/t82.js`. **Felvett tétel szerkesztése:** a rendelés listájában minden tétel mellett ✎ Szerk. (új rendelésnél és a Készül szerkesztésénél is): a tétel visszatöltődik a választóba (`selFromLine` a menu.js-ben: név + opciók → választás), „Módosít” után a helyére kerül (`Q.editIdx`), Mégse: változatlan. Teszt: `test/t81.js` (minden tételre oda-vissza ellenőrzés).
- **Pecsét – 4 jegyű kártyaszám (2026-11-29):** `loycodes/<szám>` = `{k}` (k = a telefonszámból képzett azonosító), a `loyalty/<k>` dokumentumban `code`. Kiosztás a pulton (belépve): első pecsétnél (`loyStamp`) vagy régi tag azonosításakor (`loyEnsureCode`). Vásárlói kártyán (rendelőoldal) a QR alatt látszik. Pultnál a Pecsét oldalon és az **Új rendelés** képernyőn (★ Pecsét sor: QR / kártyaszám / mobil) is lehet azonosítani; az új rendelésnél a pecsét a rendelés tartalmából magától jár (`loyFromItems`). **Ajándék beváltása csak QR-ral vagy teljes mobilszámmal** (kártyaszámmal nem). Szabálymódosítás nem kellett (munkatárs mindent írhat). Teszt: `test/t76.js`.
- **„Csak 1 fő beosztva” figyelmeztetés (Főoldal):** dec. 1. – ápr. 15. között hétfőn, szerdán és csütörtökön nem jelez (`soloAllowed`), minden évben.
- **Leltár/krémleltár/pékáru figyelmeztetés** (felugró ablak + telefonos értesítés) csak az **„Admin (főfiók)”** (belső szerepkör: `owner`) fiókkal belépett eszközön szól (`invNotifyHere`; a piaci telefon). „Adminisztrátor” (`admin`), dolgozó és olvasó nem kapja; a Főoldal kártyái mindenkinek látszanak. Előrendelés- és rendelésjelzés változatlan. Teszt: `test/t75.js`.
- **Szerepkörök (vigyázat, a belső név ≠ felirat):** `owner` = „Admin (főfiók)” (közös Admin fiók, mindenhez hozzáfér, jogosultságokat is kezel); `admin` = „Adminisztrátor” (max. 2 személyes fiók: beállítások, kassza); `staff` = „Dolgozó”; `readonly` = „Csak olvasás”.
- **Kijelző elsötétítése:** androidos appban 1 perc érintés nélkül minimális fényerő (`ScreenPlugin`, csak az app ablakára). Értesítés alatt (emlékeztető-ablak, el nem fogadott online rendelés, lejárt időzítő) világos marad; hangjelzéskor kivilágosodik. Elsötétítve az első érintés csak felébreszt. Eszközönként kikapcsolható: Több → Kijelző elsötétítése (`localStorage pb.dim`). Böngészőben nem működik. Teszt: `test/t74.js`.
- **Vásárlói állapot oldal (rendeles.html):** a lépések fölötti sáv: „Rendelésed státuszát itt követheted nyomon. Maradj az oldalon, esetleg gyere vissza később!” (új/elfogadott rendelésnél). Az „Elküldve” lépés alatt visszaigazolás előtt: „Megkaptuk a rendelést, hamarosan visszaigazoljuk.”, utána: „Megkaptuk a rendelést.”
- **🌱 Vegán Malac bevételek (2026-12-09):** a Vegán Malac Kifőzde (ugyanaz a cég) bevételét hetente beütik a büfé pénztárgépébe, de külön kell kezelni. Több → Vegán Malac bevételek (akinek kasszazárás joga van): nap + **csak összegek** (nincs megnevezés; ha az utolsó mezőbe összeg kerül, magától jön egy új üres mező, Enter → következő mező; gépelés közben nincs újrarajzolás, `vmLive`) → „Mentés” vagy „Nap lezárása” (két koppintás) → `vegan/<nap>` = `{date, items, closed, closedBy/At, entered, enteredBy/At, enteredDay}`. Lezárás után **felugró ablak** (nem üzenőfal) a piaci telefonon (Admin főfiók) és annál, aki ma be van osztva: tételek, összeg, „Kérlek, üssétek be a pénztárgépbe! Csak akkor nyomd meg, ha kész a feladat!”, **Beütöttem** / Szundi 15 perc / 1 óra (`vm-<id>` riasztás, 5 percenként csipog). „Beütöttem” → `enteredDay = ma`. **Kasszazárás** azon a napon: „Teljes napi forgalom (pénztárgép)”, „🌱 Ebből Vegán Malac bevétel − X”, „Piac Büfé napi forgalma”. A rangsor/ünneplés (`cashTotal`) és a táblázat-export a büfé forgalmával számol; az exportban új mezők: `vm`, `buffe` (a `google-tablazat.gs`-ben új oszlopok – a régi szkript figyelmen kívül hagyja őket). Lezárás visszavonása (javításhoz) adminnak, amíg nincs beütve. Teszt: `test/t83.js`.
- **🧾 Beszerzés és árak (2026-12-11, csak admin):** Több → Beszerzés és árak. `purchases/<id>` = `{date, supplier, invNo, pay: kassza|kartya|utalas, items:[{name, qty, unit, price (bruttó egységár), total, own: b|v, itemId, stockQty, applied, appliedTo}], total, bufe, vm}`.
  - **Számla beolvasása:** 📷 fotó vagy PDF → közvetlenül a Claude API-nak (`aiRead`, `anthropic-dangerous-direct-browser-access`), a kép előtte 1800 px JPEG-re kicsinyítve; a válasz JSON-ját ellenőrizhető űrlapba tölti; ha a tételek összege eltér a végösszegtől, figyelmeztet. Kulcs és modell: Beszerzés → Beállítás → `config/ai` (`{key, model}`; alap: `claude-sonnet-5-5`, olcsóbb: `claude-haiku-5-5`). A kulcs a közös adatbázisban van → az Anthropic konzolon havi költségkorlát kell.
  - **Megosztás:** tételenként Büfé / 🌱 VM (Vegán Malac); „Mind büfé / Mind VM”.
  - **Készlet:** a büfé tétele Készlet-termékhez köthető (azonos névnél magától, hasonlónál javaslat), „+ <egység>” mennyiséggel → a készlet nő (`moves` type „be”, `pid`). Szerkesztésnél csak a különbség, törlésnél visszavonás.
  - **Kassza:** kasszából fizetve a teljes összeg kiadás az adott nap kasszazárásában (`exp {name, amt, pid, vm}`); a kasszazárásnál „ebből 🌱 Vegán Malac beszerzés: X”. A `saveCashDraft` megtartja a `pid`/`vm` mezőt. Kártyás/átutalásos fizetés nem kerül a kasszába.
  - **Készlet-ár (2026-12-12):** a Készlet tételeinek beszerzési ára (`cost` Ft / készlet-egység, `costDate`, `costAt`, `costPid`, `costSrc`, `costLog` utolsó 12). Admin a tétel Beállításainál kézzel is megadhatja; a listában az admin látja. Beszerzés mentésekor a Készlethez kötött tételnél magától felülírja: sor összege / készletbe tett mennyiség; a beszerzés űrlapon előnézet („Készlet-ár: X (eddig Y)”), mentés után üzenet a változásokról. Régebbi dátumú (vagy ugyanaznap korábban felvitt) beszerzés nem írja felül az újabb árat.
  - **Árak fül:** termék + egység szerinti árnapló (legutóbbi egységár, változás %, koppintásra a teljes előzmény). Teszt: `test/t84.js` (az API-választ a teszt adja).
- **🏬 Raktárak (2026-12-13):** a büfé és a Vegán Malac két közös raktára: **Árpád utcai** és **Nyúl utcai** (`WH`). Készlet → **Raktárak** fül (a régi „Készlet” fül neve most „Büfé”): Árpád u. / Nyúl u. / Összesítő.
  - Adat: `items/<id>.wh = {arpad, nyul}` (a kulcs megléte = szerepel abban a raktárban). Csak raktári tétel: `whOnly: true` (+ `own: "v"` a Vegán Malacé) – a listener külön teszi (`S.whItems`), így a büfé listái, leltára, riasztásai érintetlenek (`S.items` = nem raktári tételek). `allItems()` = mindkettő.
  - Tételenként: mennyiség választóval, mennyiség + „→ Büfébe” (büfé készlete nő, beérkezésként), „→ másik raktár”, „＋ Beérkezett”; 0 mennyiségnél levétel a listáról (raktári tétel törlődik, ha sehol sincs). Mozgások: `type "atvitel"` (`from`, `to`), raktári mozgásoknál `loc`.
  - **Összesítő (2026-12-15):** soronként „Büfé X · Árpád u. Y · Nyúl u. Z” + összesen (telefonon is elfér, táblázat helyett). Koppintásra (`S.f.whSumOpen`) helyenként mennyiség-választó (büfé: `data-qty`, raktár: `data-whq` – nem szereplő raktárba is felvehető); csak raktári tételnél név, egység, Büfé/🌱 VM is módosítható (`whEdSave`).
  - Tétel hozzáadása: meglévő tétel kiválasztása vagy új raktári tétel (név, egység, Büfé/🌱 VM), kezdő mennyiséggel. A büfé tétel nézetében: „Raktárban: Árpád u. X · Nyúl u. Y”. Admin: raktárérték és teljes készletérték beszerzési áron.
  - Beszerzés: a Készlethez kötött tételnél „Hova”: Büfé / Árpád u. / Nyúl u. (raktári tételnél csak raktár); a mennyiség oda kerül (`applied`, `appliedTo`, `appliedLoc`), szerkesztés/törlés helyenként könyvel vissza. VM tétel is köthető raktári tételhez. Teszt: `test/t85.js`.
- **💬 Üzenőfal válaszok (2026-12-13):** a főoldali üzenetkártyára koppintva az Üzenőfalon bárki válaszolhat (mindenki látja), amíg az üzenetsor nincs lezárva (OK / „✓ Lezárás”). `messages/<id>.replies = [{by, at, text}]` – a mentés a friss dokumentumhoz fűz (párhuzamos válaszok nem vesznek el), és a `readBy`-t a válaszolóra állítja (a többieknek újra olvasatlan). Főoldalon: „💬 N válasz · <név>: <utolsó>”. Lezárva: „🔒 Lezárva”, nincs válaszmező. Teszt: `test/t86.js`.
- **💬 Válasz a főoldalon (2026-12-13, még nincs kiadva):** a főoldali üzenetkártyára koppintva helyben lenyílik (`S.homeMsg`, `msgHomePanel`): válaszok, válaszmező, Küldés, sötétpiros **Lezárás** (= `msgOk`), alatta „Megnyitás az Üzenőfalon” (`msgWall`). Újabb koppintás összecsukja. Teszt: `test/t87.js`.
- **🔍 Készlet keresés (2026-12-15, még nincs kiadva):** Készlet → Büfé fül: a „Legutóbbi / ABC” kapcsoló megszűnt, a lista mindig ABC (kitűzöttek felül). Helyette keresőmező (`#invQ`, `S.f.invQ`): gépelés közben azonnal szűr, kis-/nagybetű és ékezet nélkül is (`foldTxt`, több szónál mindegyiknek egyeznie kell); ✕ törli (`invQClear`), másik fülre lépve magától törlődik. Nincs találatnál „Nincs találat” kártya. Teszt: `test/t88.js` (a régi `t4.js`/`t38.js` még a `sortMode`-ra hivatkozik, nincsenek a CI-ben).
- **🔴 Sürgős rendelnivaló (kiadva 2026-12-27):** Készlet → Büfé → megnyitott tételnél a mennyiség alatt, jobbra **Sürgős** gomb (`urgToggle`, bárki megnyomhatja, olvasó nem látja). `items/<id>.urgent = {at, by}` vagy `null`. Főoldalon a „Rendelni kell” dobozban, alatta külön piros sor: „Sürgős: Liszt” (a felső sorban ilyenkor nem ismétlődik). Minimum nélküli vagy minimum feletti tétel is jelölhető (`lowItems()` ezt is számolja, a Készlet fül jelvényében is). Újabb koppintás leveszi; magától lekerül, ha a készlet nő és eléri a minimumot (`urgOff`: kézi beérkezés, beszerzés, raktárból átvitel, leltár). Szabálymódosítás és új APK nem kell. Teszt: `test/t99.js`.
- **Elfelejtett közös fiókos jelszó törlése (2026-12-15, még nincs kiadva):** Beállítások → Kollégák (csak Admin főfiók): akinek van `pinHash`-e, annál „Elfelejtett jelszó törlése” gomb, két koppintással (`staffPinAsk` → `staffPinReset`). A kolléga a következő névválasztós belépéskor új jelszót ad meg. Teszt: `test/t90.js`.
- **💬 Kérdezz a szabálykönyvtől (2026-12-17, még nincs kiadva, ág: `kerdezz-szabalykonyv`):** Több → „Kérdezz a szabálykönyvtől”, mindenkinek (olvasónak is). A munkatárs szabadon kérdez, a Claude CSAK a szabálykönyv szövege alapján válaszol (`askAI`, ugyanaz a közvetlen böngészős API-hívás és ugyanaz a kulcs, mint a számlaolvasásnál: `config/ai`; modell `config/ai.askModel`, alapból `claude-haiku-5-5`). A szabálykönyv szövege: `config/rulebook = {text, at, by}` (admin másolja be a Több → Kérdezz oldal alján, max. 60 000 karakter, appfrissítés nélkül cserélhető; **Tamás kérésére egyelőre ÜRES, még nincs feltöltve** – addig a kérdező oldal ezt írja, és a Küldés le van tiltva). A prompt a rendszerüzenetben megy (a szabálykönyv `cache_control`-lal), az utolsó 7 üzenet előzményként. Ami nincs a szabálykönyvben, ahhoz a modell `[HIÁNYZIK]` jelölést tesz (a felület levágja, a válasz kiemelt keretet kap, „kérdezd meg Tamást”). Minden sikeres kérdés a `asklog/<id>` = `{q, a, found, by, at, done?}` gyűjteménybe kerül (közvetlen `db.doc().set`, hogy az olvasó fiók is naplózhasson); az admin az oldalon látja, mire nem volt válasz („Amire nem volt válasz”), és a „Kész” gombbal lezárja, ha felvette a szabályt. Napi 40 kérdés/eszköz (`localStorage pb.askN`), csak sikeres válasz számít. Szabálymódosítás nem kell (munkatárs mindent írhat). Teszt: `test/t91.js`.
- **Adatbázis-réteg:** részleges mentéshez a `write(path, r => r.merge({...}))` kell; a `r.set(d)` az egész dokumentumot felülírja (2026-12-09-ig a `set(d, {merge:true})` opciót elhagyta – ez a voucher beváltásnál/szerkesztésnél törölte a többi mezőt; javítva, és a `set` már továbbadja az opciót). A tesztek ál-adatbázisa (`test/mockfb.js`) is kezeli a `{merge:true}`-t.
- **Hívásjelzés és telefonos rendelés (SIM-kártyás tablet):** előtérben lévő appnál az Android csak kis sávot mutat a bejövő hívásról, ezért a natív `CallPlugin` (READ_PHONE_STATE, ANSWER_PHONE_CALLS, REORDER_TASKS, SYSTEM_ALERT_WINDOW, MODIFY_AUDIO_SETTINGS) figyeli a hívásállapotot. Csörgéskor visszaállítja a fényerőt, az app **megnyitja az Új rendelést** (pultos felület), és fölötte nagy „Bejövő hívás” ablak: **Fogadás / Elutasítás**. Bejövő hívás felvétele után (app vagy telefon zöld gombja) a bővítmény többször (0,3–4 mp) visszahozza a rendelő appot, ha a telefon-app előrehozta a saját hívásképernyőjét – ehhez az Android a „Megjelenítés más alkalmazások felett” engedélyt kéri (Több → Rendelő app hívás közben → beállítás megnyitása; enélkül a háttérből indítást tiltja). Kimenő hívásnál nem hozza előre. Felül zöld hívássáv: eltelt idő, **🔊 Hangszóró BE/KI**, „Hívásképernyő” (hangszóró stb.), „Bontás”. Hívás közben az app nem ad hangot, nem sötétül el, nem tölt újra. Elutasított/lemaradt hívásnál, ha nem kezdtek rendelést, visszaáll az előző oldalra. SIM-es eszközön az első induláskor egyszer kér engedélyt; utána: Több → Hívásjelzés az app felett. SIM nélkül nem látszik. **Új APK kell.** Teszt: `test/t77.js`. **Kihangosítás:** bejövő hívás felvételekor a bővítmény rögtön a hangszóróra teszi (setCommunicationDevice / setSpeakerphoneOn, többször 0,2–3 mp-ig, mert a telefon-app visszaállíthatja); kikapcsolható: Több → Hívás felvétele kihangosítva. Ha a tablet nem engedi, a gomb szól, és a Hívásképernyőn kapcsolható.
- **Új online rendelés hangja:** marimba (~2,7 mp, `ORD_SND` az app.html-ben), rendelésenként **egyszer** szól (pótrendelésnél is), nem ismétlődik 5 percenként. A rendelés-ablak („Megnyitom”) a régi. A többi emlékeztető hangja (háromhangú `beep()`) változatlan. Csak nyitott appnál szól (nincs push). Teszt: `test/t72.js`.
- **Időzítő a Főoldalon:** a Főoldal tetején, a régi fagyasztó helyén. 1 perc / 1,5 perc / 2 perc / +1 perc (futás közben hozzáad, állásból 1 percet indít). Eszközönként működik (`localStorage pb.tmrEnd`), újratöltés után is fut. Lejáratkor **egyszer** szól a saját hang (2 × 4 pittyenés, ~1,9 mp; `TMR_SND` az app.html-ben, ugyanez `android/app/src/main/res/raw/idozito_pittyeges.mp3`), nem kell leállítani: a „Lejárt!” csak addig látszik, amíg a hang szól (~2 mp). Telefonos értesítés saját csatornán (`idozito`, ugyanezzel a hanggal, azonosító 9001). Ha az app előtérben van, az értesítést lemondja és az app szól, így nem szól kétszer. Futás közben nincs automatikus app-frissítés. A fagyasztó a Főoldal legalján. Teszt: `test/t71.js`.
- **Megjelenés:**
  - Ikon fekete háttérrel, nagy logóval (`resources/logo-hires.png`).
  - Betöltéskor lüktető logó (`www/logo.png`).

## 6. Függő vagy tervezett dolgok

- **E-mailes belépés:** kiadva. Ellenőrizni kell, hogy a `firestore.rules` be van-e másolva a Firebase konzolba. Ha mindenki átállt, a közös fiókos névválasztós belépés kivezethető.
- **Készlet-hiba:** Tamás szerint új termék felvételekor egyes régi tételek „bevitt adata” törlődik. Próbában nem jött elő, még várjuk a választ, melyik adat tűnik el és mikor.
- **Olvasó fiókoknál az üzenőfal elrejtése:** feljegyezve, nincs megépítve.
- **Konyhai bonnyomtató + pultos rendelés:** elkészült a `konyhai-bon` ágon (2026-11-28), még NINCS kiadva. Kiadás után **új APK kell** (natív bővítmény).
- **Adatvédelmi szöveg** (törzsvásárlói program): könyvelővel vagy jogásszal érdemes átnézetni.

## 7. Firestore-gyűjtemények (röviden)

- `config/main` (beállítások, kollégák)
- `items`, `moves` (készlet)
- `bakery/<dátum>`
- `cash/<dátum>`
- `shifts/<dátum>` + `shiftlog`
- `orders` (előrendelések)
- `weborders` (online rendelés, publikus létrehozás)
- `public/menu`
- `loyalty/<sha256("pl:"+telefon)>` (publikus get) + `loyaltylog`
- `messages`, `temps`, `freezer/main`
- `config/drive` (Táblázat-célok)
