/* Orbitárium – přednášky.
 * Průvodce, který sám proklikává aplikaci (viditelným kurzorem), ukazuje
 * na místa ve 3D scéně a vypráví – nahlas přes Web Speech API, nebo jen
 * titulky, když prohlížeč nemá český hlas.
 *
 * Každý krok (kapitola) je seznam položek: věta k vyslovení, nebo akce
 * (klik, kamera, značky…). Skok na libovolnou kapitolu se dělá tak, že se
 * obnoví výchozí stav a akce předchozích kapitol se bleskově přehrají. */
(function () {
  'use strict';
  const O = window.Orbitarium && window.Orbitarium.api;
  if (!O) return;
  const S = O.S;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));

  /* ================= pomocníci pro scénář ================= */
  const jc = (z) => `#jTable .jc[data-z="${z}"]`;
  const box = (n, l, c) => `#diagram .box[data-n="${n}"][data-l="${l}"][data-c="${c}"]`;
  const podslupka = (n, l) => `#diagram .sub-lab[data-n="${n}"][data-l="${l}"]`;
  const rezim = (v) => `#segRezim button[data-v="${v}"]`;
  const vyber = (v) => `#segVyber button[data-v="${v}"]`;
  const perioda = (p) => (p.poloha.f ? p.poloha.r - 3 : p.poloha.r);
  const klik = (sel, extra) => Object.assign({ klik: sel }, extra || {});
  const hledej = (text, Z) => ({ hledej: text, Z });
  const pk = (n, l) => () => O.rPeakPm(S.Z, n, l);
  // směr na stěně výseku (řez se natáčí s kamerou, takže popisky drží místo na obrazovce)
  const stena = (uhel, elev) => (cam) => {
    const e = elev || 0;
    return [Math.cos(cam.yaw + uhel) * Math.cos(e), Math.sin(cam.yaw + uhel) * Math.cos(e), Math.sin(e)];
  };
  // směr v rovině obrazovky (0 = doprava, kladný úhel = nahoru)
  const obrazovka = (uhel) => (cam) => {
    const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    const c = Math.cos(uhel), s = Math.sin(uhel);
    return [-sy * c - sp * cy * s, cy * c - sp * sy * s, cp * s];
  };

  /* ================= scénáře ================= */
  const PREDNASKY = [
    {
      id: 1,
      nazev: 'Co je orbital',
      popis: 'Pravděpodobnost místo drah, tvary s, p, d a f, fáze vlnové funkce, uzlové plochy a proč je zaplněná podslupka kulatá.',
      barva: '120,200,255',
      miniTabulka: false,
      start: { lab: false, Z: 1 },
      kroky: [
        {
          nadpis: 'Jeden proton, jeden elektron',
          s: [
            'Vítej u první přednášky. Za pár minut zjistíme, co je to vlastně orbital a proč vypadá tak, jak vypadá.',
            { znacky: [{ d: [0, 0, 0], r: 0, t: 'jádro – jeden proton' }] },
            'Začneme u nejjednoduššího atomu, u vodíku. V jádře je jediný proton a kolem něj jediný elektron.',
            'Jenže ten elektron neobíhá po dráze jako planeta kolem Slunce. Žádnou dráhu nemá.',
          ],
        },
        {
          nadpis: 'Mrak pravděpodobnosti',
          s: [
            'Kvantová mechanika umí říct jen to, s jakou pravděpodobností elektron kde najdeme.',
            'Každý svítící bod je jedno myšlené měření jeho polohy. Kde jsou body nahusto, tam se elektron vyskytuje nejčastěji.',
            { glow: '#jedn .j-rad' },
            { t: 'Oblak nemá ostrou hranici, jen pozvolna řídne. Nejpravděpodobnější vzdálenost od jádra je 53 pm – takzvaný Bohrův poloměr.', r: 'Oblak nemá ostrou hranici, jen pozvolna řídne. Nejpravděpodobnější vzdálenost od jádra je třiapadesát pikometrů – takzvaný Bohrův poloměr.' },
            { glow: null },
            'Právě tomuhle oblaku pravděpodobnosti se říká orbital. Ten vodíkový se jmenuje 1s.',
          ],
        },
        {
          nadpis: 'Tři pohledy na totéž',
          s: [
            'Abychom viděli víc, přepneme do laboratoře.',
            klik('#jLab', { po: 900 }),
            klik(rezim(2)),
            'Orbital tu můžeme kreslit třemi způsoby. Body už známe.',
            klik(rezim(0)),
            'Oblak ukazuje hustotu pravděpodobnosti jako svítící mlhu.',
            klik(rezim(1)),
            { t: 'A plocha obepíná oblast, ve které elektron najdeme s pravděpodobností 90 %. Tak se orbitaly kreslí v učebnicích.', r: 'A plocha obepíná oblast, ve které elektron najdeme s pravděpodobností devadesát procent. Tak se orbitaly kreslí v učebnicích.' },
          ],
        },
        {
          nadpis: 'Orbital p a jeho fáze',
          s: [
            'Vodík má jen jeden orbital, a ten je kulatý. Pro zajímavější tvary přejdeme k uhlíku.',
            hledej('uhlík', 6),
            klik(box(2, 1, 2), { po: 300 }),
            { kamera: { pitch: 0.12, zoom: 0.95 }, ms: 1400, tah: true },
            'Tohle je orbital 2p<sub>z</sub>. Má dva laloky, nad jádrem a pod ním.',
            { znacky: [
              { d: [0, 0, 1], r: pk(2, 1), t: 'ψ > 0', s: 'r' },
              { d: [0, 0, -1], r: pk(2, 1), t: 'ψ < 0', s: 'r' },
            ] },
            { t: 'Barva ukazuje znaménko vlnové funkce ψ: oranžový lalok je kladný, modrý záporný. Samotná pravděpodobnost je ale v obou stejná.', r: 'Barva ukazuje znaménko vlnové funkce psí: oranžový lalok je kladný, modrý záporný. Samotná pravděpodobnost je ale v obou stejná.' },
            { znacky: [{ d: [0, 0, 0], r: 0, t: 'uzlová rovina', s: 'r' }] },
            'Mezi laloky leží uzlová rovina. Na ní je pravděpodobnost výskytu přesně nulová – a přesto elektron patří oběma lalokům zároveň.',
          ],
        },
        {
          nadpis: 'Tři orbitaly p a kulatý součet',
          s: [
            { znacky: null },
            'Podslupka p má tři orbitaly, natočené podél os x, y a z.',
            klik(podslupka(2, 1)),
            { kamera: { pitch: 0.42, zoom: 1 }, ms: 1200 },
            'Každý má tady svou barvu. Dohromady tvoří trojici navzájem kolmých činek.',
            'A teď sečtu jejich hustoty.',
            klik('#soucet', { po: 900 }),
            'Vyjde dokonalá koule! Tomu se říká Unsöldův teorém.',
            'Proto je každá zcela zaplněná podslupka kulově souměrná. Celý atom neonu je kulatý, přestože jeho jednotlivé orbitaly kulaté nejsou.',
            klik('#soucet'),
          ],
        },
        {
          nadpis: 'Orbitaly d a f',
          s: [
            hledej('železo', 26),
            klik(box(3, 2, 4)),
            'U železa se plní orbitaly 3d. Čtyři z pěti vypadají jako čtyřlístek – tady 3d<sub>xy</sub>.',
            klik(box(3, 2, 6)),
            { kamera: { pitch: 0.2 }, ms: 1000 },
            'Pátý, 3d<sub>z²</sub>, má dva laloky a kolem pasu prstenec s opačnou fází.',
            hledej('neodym', 60),
            klik(box(4, 3, 10)),
            { kamera: { pitch: 0.5 }, ms: 1000 },
            'U neodymu se plní orbitaly 4f. Tenhle má osm laloků, které míří do rohů pomyslné krychle.',
            { t: 'Platí jednoduché pravidlo: číslo l říká, kolik uzlových ploch prochází jádrem. Orbital s nemá žádnou, p jednu, d dvě a f tři.', r: 'Platí jednoduché pravidlo: vedlejší kvantové číslo el říká, kolik uzlových ploch prochází jádrem. Orbital es nemá žádnou, pé jednu, dé dvě a ef tři.' },
          ],
        },
        {
          nadpis: 'Kulové uzly',
          s: [
            'Uzly ale nemusí být jen roviny.',
            hledej('sodík', 11),
            { kamera: { pitch: 0.3, zoom: 0.95 }, ms: 900 },
            'Orbital 3s sodíku vypadá zvenku jako obyčejná koule. Když ho ale rozříznu…',
            klik('#btnRez', { po: 900 }),
            { znacky: [
              { d: stena(Math.PI / 4, -0.45), r: () => O.uzlyPm(S.Z, 3, 0)[0], t: '1. uzel', s: 'r' },
              { d: stena(Math.PI / 4, 0.35), r: () => O.uzlyPm(S.Z, 3, 0)[1], t: '2. uzel', s: 'r' },
            ] },
            '…je uvnitř vrstvený jako cibule. Dvě kulové uzlové plochy oddělují tři slupky a na každé z nich se fáze obrátí.',
            { t: 'Počet kulových uzlů je n − l − 1. Pro orbital 3s to vychází na dva.', r: 'Počet kulových uzlů je en minus el minus jedna. Pro orbital tři es to vychází na dva.' },
          ],
        },
        {
          nadpis: 'Celý atom',
          s: [
            { znacky: null },
            'Co když teď sečteme všechny elektrony atomu?',
            hledej('krypton', 36),
            klik(vyber('atom'), { po: 500 }),
            klik(rezim(0), { po: 900 }),
            { znacky: [
              { d: obrazovka(Math.PI + 0.55), r: () => O.rPeakPm(36, 1, 0), t: 'K · 2 e⁻', s: 'l' },
              { d: obrazovka(-0.55), r: () => O.rPeakPm(36, 2, 1), t: 'L · 8 e⁻', s: 'r' },
              { d: obrazovka(0.12), r: () => O.rPeakPm(36, 3, 1), t: 'M · 18 e⁻', s: 'r' },
              { d: obrazovka(0.55), r: () => O.rPeakPm(36, 4, 1), t: 'N · 8 e⁻', s: 'r' },
            ] },
            'Tohle je krypton, všech třicet šest elektronů najednou. Okolí jádra je tu zvětšené, aby byly vidět i vnitřní vrstvy.',
            'Je to osmnáct orbitalů naskládaných přes sebe. A protože jsou všechny podslupky kryptonu plné, je výsledek kulatý.',
            'Elektrony tvoří soustředné slupky K, L, M a N. Právě ty dávají tvar periodické tabulce – o tom je druhá přednáška.',
          ],
        },
        {
          nadpis: 'Shrnutí',
          s: [
            { znacky: null },
            'Takže: orbital je oblak pravděpodobnosti, ne dráha.',
            { t: 'Hlavní kvantové číslo n určuje jeho velikost, vedlejší číslo l tvar a počet uzlových rovin a magnetické číslo m natočení v prostoru.', r: 'Hlavní kvantové číslo en určuje jeho velikost, vedlejší číslo el tvar a počet uzlových rovin a magnetické číslo em natočení v prostoru.' },
            'Teď je to na tobě. Klikni na libovolný prvek a jeho orbitaly a zkoumej.',
          ],
        },
      ],
    },
    {
      id: 2,
      nazev: 'Tabulka poskládaná z elektronů',
      popis: 'Výstavbový princip, Pauliho a Hundovo pravidlo, proč 4s předbíhá 3d, bloky s, p, d a f, výjimky, lanthanoidy a velikost atomů.',
      barva: '255,180,96',
      start: { lab: false, Z: 1 },
      kroky: [
        {
          nadpis: 'Stavebnice z elektronů',
          s: [
            'Periodická tabulka není jen seznam prvků. Její tvar přesně kopíruje to, jak se elektrony skládají do orbitalů.',
            'Postavíme si ji elektron po elektronu. Začínáme u vodíku s jediným elektronem v orbitalu 1s.',
          ],
        },
        {
          nadpis: 'Pauliho princip',
          s: [
            klik('#jNext'),
            { kometa: true },
            'Helium přidá druhý elektron do stejného orbitalu, jen s opačným spinem.',
            'Víc se tam nevejde. Podle Pauliho principu pojme každý orbital nejvýš dva elektrony. První perioda je hotová a má jen dva prvky.',
            { glow: '#jedn .j-rad' },
            'A všimni si: helium je dokonce menší než vodík. Dvojnásobný náboj jádra si elektrony přitáhne blíž.',
            { glow: null },
          ],
        },
        {
          nadpis: 'Nová slupka, nový řádek',
          s: [
            klik('#jNext'),
            { kometa: true },
            'Lithium už musí otevřít novou slupku – orbital 2s.',
            { glow: '#jedn .j-rad' },
            'Ten je téměř šestkrát větší než orbital helia. Proto lithium začíná nový řádek tabulky.',
            { glow: null },
            klik('#jNext'),
            { kometa: true },
            'Berylium orbital 2s zaplní.',
          ],
        },
        {
          nadpis: 'Hundovo pravidlo',
          s: [
            klik('#jNext'),
            { kometa: true },
            'U boru začíná podslupka 2p a s ní pravá část tabulky.',
            klik('#jNext'),
            { kometa: true },
            klik('#jNext'),
            { kometa: true },
            'Uhlík a dusík ukazují Hundovo pravidlo: elektrony obsazují tři orbitaly p nejdřív po jednom, se stejným spinem.',
            'Jako cestující v autobuse, kteří si nejdřív sedají každý na samostatné dvojsedadlo.',
            klik('#jNext'),
            { kometa: true },
            'Teprve u kyslíku se začnou tvořit páry. Čtvrtý elektron má opačný spin.',
          ],
        },
        {
          nadpis: 'Periody',
          s: [
            klik(jc(10)),
            'Neon podslupku 2p zaplní. Druhá slupka má osm elektronů a druhá perioda končí.',
            klik('#jNext'),
            { kometa: true },
            'Sodík zase otevírá novou slupku, 3s. Má stejný typ posledního elektronu jako lithium, proto se oba chovají podobně a stojí ve stejném sloupci.',
            'Délky jednotlivých period jsou:',
            { spot: (p) => perioda(p) === 1 }, { t: '2,', r: 'dva,', ms: 900 },
            { spot: (p) => perioda(p) === 2 }, { t: '8,', r: 'osm,', ms: 900 },
            { spot: (p) => perioda(p) === 3 }, { t: '8,', r: 'osm,', ms: 900 },
            { spot: (p) => perioda(p) === 4 }, { t: '18,', r: 'osmnáct,', ms: 900 },
            { spot: (p) => perioda(p) === 5 }, { t: '18,', r: 'osmnáct,', ms: 900 },
            { spot: (p) => perioda(p) === 6 }, { t: '32', r: 'třicet dva', ms: 900 },
            { spot: (p) => perioda(p) === 7 }, { t: 'a 32.', r: 'a třicet dva.', ms: 1100 },
            { spot: null },
            'A ta čísla nejsou náhoda.',
          ],
        },
        {
          nadpis: 'Bloky s, p, d, f',
          s: [
            { spot: (p) => p.blok === 's' },
            'Podslupka s má jediný orbital, a pojme tedy dva elektrony.',
            { spot: (p) => p.blok === 'p' },
            'Podslupka p má tři orbitaly a šest elektronů.',
            { spot: (p) => p.blok === 'd' },
            'Podslupka d pět orbitalů a deset elektronů.',
            { spot: (p) => p.blok === 'f' },
            'A podslupka f sedm orbitalů a čtrnáct elektronů.',
            { spot: null },
            { t: 'Šířky bloků v tabulce jsou přesně tyhle počty: 2, 6, 10 a 14. Délky period pak dostaneme jejich sčítáním – třeba 2 + 6 + 10 = 18.', r: 'Šířky bloků v tabulce jsou přesně tyhle počty: dva, šest, deset a čtrnáct. Délky period pak dostaneme jejich sčítáním – třeba dva plus šest plus deset je osmnáct.' },
          ],
        },
        {
          nadpis: 'Proč 4s předbíhá 3d',
          s: [
            klik(jc(18)),
            'U argonu je zaplněné 3s i 3p. Ve třetí slupce ale zbývá ještě podslupka 3d.',
            klik('#jNext'),
            { kometa: true },
            'Přesto draslík dá svůj elektron do 4s, a ne do 3d.',
            'Orbital 4s je sice velký, ale část jeho hustoty pronikne až k jádru, kde ji ostatní elektrony tolik nestíní. Proto má nižší energii.',
            klik('#jNext'),
            { kometa: true },
            klik('#jNext'),
            { kometa: true },
            'Teprve od skandia se začnou plnit orbitaly 3d. Tak vzniká blok d – přechodné kovy.',
            { glow: '#jedn .j-rad' },
            'A podívej: orbital 3d je mnohem menší než 4s. Leží schovaný uvnitř atomu.',
            { glow: null },
          ],
        },
        {
          nadpis: 'Výjimky',
          s: [
            klik(jc(24)),
            { glow: '#jSubTxt .j-vyj' },
            'Pravidla mají výjimky. Chrom by podle nich měl mít 3d<sup>4</sup> 4s<sup>2</sup>, ve skutečnosti má 3d<sup>5</sup> 4s<sup>1</sup>.',
            'Napůl zaplněná podslupka d je totiž výhodnější, a tak se jeden elektron přestěhuje ze 4s do 3d.',
            klik(jc(29)),
            { glow: '#jSubTxt .j-vyj' },
            'Podobně měď dává přednost úplně plné podslupce 3d<sup>10</sup>.',
            { glow: null },
          ],
        },
        {
          nadpis: 'Lanthanoidy',
          s: [
            klik(jc(58)),
            'V šesté periodě přicházejí na řadu orbitaly 4f. Od ceru se plní jeden po druhém.',
            klik(jc(60)),
            { glow: '#jedn .j-rad' },
            { t: 'Orbitaly 4f jsou ale drobné, tady jen asi 56 pm. Jsou menší než plně obsazené 5s a 5p a leží hluboko pod valenčním 6s, které sahá přes 400 pm.', r: 'Orbitaly čtyři ef jsou ale drobné, tady jen asi šestapadesát pikometrů. Jsou menší než plně obsazené pět es a pět pé a leží hluboko pod valenčním šest es, které sahá přes čtyři sta pikometrů.' },
            { glow: null },
            { spot: (p) => p.blok === 'f' },
            'Elektrony 4f jsou tak dobře schované, že se lanthanoidy chemicky skoro neliší. Proto je odkládáme do zvláštního řádku pod tabulkou.',
            { spot: null },
          ],
        },
        {
          nadpis: 'Velikost atomů',
          s: [
            'Nakonec velikost. Přepnu do laboratoře, kde se dají orbitaly porovnat v pevném měřítku.',
            klik('#jLab', { po: 900 }),
            hledej('draslík', 19),
            'Tohle je orbital 4s draslíku. Zapnu pevné měřítko…',
            klik('#pevne'),
            hledej('sodík', 11),
            '…a sodík o řádek výš je menší, má o slupku méně.',
            hledej('lithium', 3),
            'Lithium ještě menší.',
            hledej('fluor', 9),
            'Když ale půjdeme po řádku doprava, roste náboj jádra a orbitaly se smršťují. Valenční orbital fluoru je proti lithiu drobný.',
            'Odtud pochází známé pravidlo: atomy rostou směrem dolů a zmenšují se směrem doprava.',
          ],
        },
        {
          nadpis: 'Finále',
          s: [
            klik('#pevne'),
            klik('#btnJedn', { po: 900 }),
            'Tvar tabulky je tedy mapa orbitalů. Řádky jsou slupky, bloky jsou podslupky s, p, d a f a ve sloupcích stojí prvky se stejným typem posledních elektronů.',
            klik(jc(1), { po: 700 }),
            klik('#jPlay'),
            'Teď už se jen dívej, jak se tabulka skládá – od vodíku až po oganesson.',
          ],
        },
      ],
    },
  ];

  /* ================= převod textu pro hlas ================= */
  const CISLA = ['nula', 'jedna', 'dvě', 'tři', 'čtyři', 'pět', 'šest', 'sedm', 'osm', 'devět', 'deset', 'jedenáct', 'dvanáct', 'třináct', 'čtrnáct'];
  const PISMENA = { s: 'es', p: 'pé', d: 'dé', f: 'ef' };
  const SUBY = { x: 'iks', y: 'ypsilon', z: 'zet', '²': 'na druhou', '³': 'na třetí', '−': 'minus', '-': 'minus', '(': '', ')': '' };
  const slovo = (n) => CISLA[+n] || n;
  const tmp = document.createElement('div');
  function proHlas(t) {
    t = t
      .replace(/(\d)([spdf])<sub>(.*?)<\/sub>/g, (m, n, l, sub) => `${slovo(n)} ${PISMENA[l]} ${sub.split('').map((c) => SUBY[c] !== undefined ? SUBY[c] : c).join(' ')}`)
      .replace(/(\d)([spdf])<sup>(\d+)<\/sup>(\s+(?=\d[spdf]))?/g, (m, n, l, e, mez) => `${slovo(n)} ${PISMENA[l]} ${slovo(e)}${mez ? ', ' : ''}`)
      .replace(/\b(\d)([spdf])\b/g, (m, n, l) => `${slovo(n)} ${PISMENA[l]}`)
      .replace(/(\d+)\s*pm\b/g, '$1 pikometrů')
      .replace(/ψ/g, 'psí')
      // samostatná písmena podslupek a os (pozor: „s“ a „z“ jsou i předložky)
      .replace(/\bs, p, d a f\b/g, 'es, pé, dé a ef')
      .replace(/\bx, y a z\b/g, 'iks, ypsilon a zet')
      .replace(/(^|[^\p{L}])(podslupk\p{L}*|orbital\p{L}*|blok\p{L}*) ([spdf])(?![\p{L}\d])/giu, (m, a, w, l) => `${a}${w} ${PISMENA[l]}`)
      .replace(/(^|[\s(])([pdf])(?=[\s,.;:)]|$)/g, (m, a, l) => `${a}${PISMENA[l]}`);
    tmp.innerHTML = t;
    return tmp.textContent.replace(/\s+/g, ' ').trim();
  }
  const jeVeta = (it) => typeof it === 'string' || (it && typeof it.t === 'string');
  const zobrazText = (it) => (typeof it === 'string' ? it : it.t);
  const hlasText = (it) => (typeof it === 'string' ? proHlas(it) : (it.r || proHlas(it.t)));
  const delkaCteni = (it) => (it.ms || Math.max(1500, 700 + zobrazText(it).replace(/<[^>]+>/g, '').length * 56));

  /* ================= hlas ================= */
  const Hlas = {
    ok: 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
    hlas: null,
    selhani: 0,
    najdi() {
      if (!this.ok) return null;
      const vs = speechSynthesis.getVoices().filter((v) => /^cs([-_]|$)/i.test(v.lang));
      const skore = (v) => (/natural|online|neural|premium|enhanced|wavenet/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);
      vs.sort((a, b) => skore(b) - skore(a));
      this.hlas = vs[0] || null;
      return this.hlas;
    },
    mluv(text, rychlost) {
      return new Promise((res) => {
        const u = new SpeechSynthesisUtterance(text);
        u.voice = this.hlas; u.lang = this.hlas.lang; u.rate = rychlost; u.pitch = 1;
        let zacal = false, konec = false;
        const fin = (r) => { if (konec) return; konec = true; clearTimeout(t1); clearTimeout(t2); res(r); };
        u.onstart = () => { zacal = true; };
        u.onend = () => fin('ok');
        u.onerror = (e) => fin(e.error === 'interrupted' || e.error === 'canceled' ? 'zrus' : 'chyba');
        const t1 = setTimeout(() => { if (!zacal) fin('nezacal'); }, 3000);
        const t2 = setTimeout(() => fin('ok'), (1500 + text.length * 90) / rychlost + 4000);
        this.posledni = u; // Chrome umí utterance uklidit dřív, než dohraje
        speechSynthesis.speak(u);
      });
    },
    ticho() { if (this.ok) try { speechSynthesis.cancel(); } catch (e) { /* nic */ } },
  };
  if (Hlas.ok) {
    Hlas.najdi();
    speechSynthesis.addEventListener ? speechSynthesis.addEventListener('voiceschanged', () => { Hlas.najdi(); vykresliVyber(); }) : (speechSynthesis.onvoiceschanged = () => { Hlas.najdi(); vykresliVyber(); });
  }

  /* ================= stav přednášky ================= */
  const L = {
    def: null, k: 0, efekt: -1, hotovych: 0, token: 0, pauza: false, konec: false,
    hlas: true, rychlost: 1, prerus: null, budik: [], zacatekKroku: 0,
    znacky: [], ulozene: null,
  };
  try { const u = JSON.parse(localStorage.getItem('orbitarium-prednasky') || '{}'); if ('hlas' in u) L.hlas = u.hlas; if (u.rychlost) L.rychlost = u.rychlost; } catch (e) { /* nic */ }
  const ulozVolby = () => { try { localStorage.setItem('orbitarium-prednasky', JSON.stringify({ hlas: L.hlas, rychlost: L.rychlost, videl: true })); } catch (e) { /* nic */ } };
  const mluvi = () => L.hlas && !!Hlas.hlas;

  const spi = (ms, tok) => new Promise((res) => {
    const t0 = performance.now();
    const tik = () => {
      if (tok !== L.token) return res();
      if (L.pauza) { setTimeout(tik, 100); return; }
      if (performance.now() - t0 >= ms) return res();
      setTimeout(tik, Math.min(60, ms));
    };
    tik();
  });
  const cekejPauzu = (tok) => new Promise((res) => {
    const tik = () => { if (tok !== L.token || !L.pauza) res(); else setTimeout(tik, 80); };
    tik();
  });
  const snimek = () => new Promise((res) => requestAnimationFrame(res));

  /* ================= kurzor ================= */
  const kur = { el: $('#kurzor'), x: 0, y: 0, skryt: 0 };
  function kurzorNastav(x, y) { kur.x = x; kur.y = y; kur.el.style.transform = `translate(${x}px, ${y}px)`; }
  function kurzorUkaz() {
    clearTimeout(kur.skryt);
    if (!kur.el.classList.contains('on')) {
      if (!kur.x && !kur.y) kurzorNastav(window.innerWidth * 0.5, window.innerHeight * 0.62);
      kur.el.classList.add('on');
    }
  }
  function kurzorPozdejiSkryj() { clearTimeout(kur.skryt); kur.skryt = setTimeout(() => kur.el.classList.remove('on'), 2400); }
  function kurzorNa(x, y, tok, ms) {
    kurzorUkaz();
    const x0 = kur.x, y0 = kur.y;
    const d = Math.hypot(x - x0, y - y0);
    if (d < 2) return Promise.resolve();
    const T = ms || Math.max(380, Math.min(950, 260 + d * 0.75));
    // mírný oblouk jako u ruky s myší
    const nx = -(y - y0) / d, ny = (x - x0) / d;
    const ob = Math.min(70, d * 0.12) * (x > x0 ? 1 : -1);
    const t0 = performance.now();
    return new Promise((res) => {
      const krok = (now) => {
        if (tok !== L.token) { kurzorNastav(x, y); return res(); }
        const u = Math.min(1, (now - t0) / T);
        const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        const o = Math.sin(Math.PI * e) * ob;
        kurzorNastav(x0 + (x - x0) * e + nx * o, y0 + (y - y0) * e + ny * o);
        if (u < 1) requestAnimationFrame(krok); else res();
      };
      requestAnimationFrame(krok);
    });
  }
  function kurzorKlik() {
    kur.el.classList.remove('stisk'); void kur.el.offsetWidth; kur.el.classList.add('stisk');
    const v = document.createElement('div');
    v.className = 'kr-vlna';
    v.style.left = kur.x + 'px'; v.style.top = kur.y + 'px';
    document.body.appendChild(v);
    setTimeout(() => v.remove(), 700);
  }

  /** Zajistí, aby byl prvek vidět (posune panel nebo stránku) a nic ho nezakrývalo. */
  async function ukazPrvek(el, tok) {
    const vidim = () => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return false;
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
      const h = document.elementFromPoint(x, y);
      return !!h && (h === el || el.contains(h) || h.contains(el));
    };
    if (vidim()) return;
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    await spi(650, tok);
  }
  function stredPrvku(el) {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }

  /* ================= značky ve scéně ================= */
  const vrstvaZnacek = $('#znacky');
  function nastavZnacky(seznam) {
    vrstvaZnacek.innerHTML = '';
    L.znacky = (seznam || []).map((z) => {
      const el = document.createElement('div');
      el.className = 'zn ' + (z.s === 'l' ? 'l' : 'r');
      el.innerHTML = `<i></i><b>${z.t}</b>`;
      vrstvaZnacek.appendChild(el);
      return Object.assign({ el }, z);
    });
  }
  function aktualizujZnacky() {
    if (!L.znacky.length) return;
    for (const z of L.znacky) {
      const d = typeof z.d === 'function' ? z.d(O.cam) : z.d;
      const rpm = typeof z.r === 'function' ? z.r() : z.r;
      const delka = Math.hypot(d[0], d[1], d[2]) || 1;
      const rb = (rpm || 0) / O.F.A0_PM;
      const s = rb > 0 ? Math.pow(rb / O.rScene, 1 / O.mocnina) : 0;
      const p = O.promitni([d[0] / delka * s, d[1] / delka * s, d[2] / delka * s]);
      if (!p) { z.el.style.opacity = 0; continue; }
      z.el.style.opacity = '';
      // u okraje plátna popisek překlopit na druhou stranu
      const sw = O.stage().w;
      const sirka = (z.sirka = z.sirka || z.el.querySelector('b').offsetWidth + 52);
      const vlevo = z.s === 'l' ? p[0] - sirka > 4 : p[0] + sirka > sw - 4;
      z.el.classList.toggle('l', vlevo);
      z.el.classList.toggle('r', !vlevo);
      z.el.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`;
    }
  }

  /* ================= zvýraznění ================= */
  function nastavGlow(sel) {
    $$('.lec-glow').forEach((e) => e.classList.remove('lec-glow'));
    if (sel) $$(sel).forEach((e) => e.classList.add('lec-glow'));
  }
  function nastavSpot(fn) {
    for (const t of [$('#jTable'), $('#ptable')]) t.classList.toggle('spot', !!fn);
    $$('#jTable .jc, #ptable .cell').forEach((c) => {
      c.classList.toggle('sp', !!fn && fn(O.P.PRVKY[c.dataset.z - 1]));
    });
  }

  /* ================= provedení položky ================= */
  function najdi(sel) { return typeof sel === 'function' ? sel() : $(sel); }

  async function proved(it, idx, tok, okamzite) {
    const hotovo = () => { if (!okamzite) L.efekt = idx; };
    if (jeVeta(it)) {
      hotovo();
      if (!okamzite) await rekni(it, idx, tok);
      return;
    }
    if (it.klik) {
      const el = najdi(it.klik);
      if (!el) { console.warn('Přednáška: nenalezen prvek', it.klik); hotovo(); return; }
      if (!okamzite) {
        await ukazPrvek(el, tok);
        if (tok !== L.token) return;
        const [x, y] = stredPrvku(el);
        await kurzorNa(x, y, tok);
        if (tok !== L.token) return;
        await spi(90, tok);
        if (tok !== L.token) return;
        kurzorKlik();
      }
      el.click();
      if (okamzite) O.zrusKometu();
      hotovo();
      if (!okamzite) { await spi(it.po !== undefined ? it.po : 500, tok); kurzorPozdejiSkryj(); }
      return;
    }
    if (it.hledej) {
      // napíše název prvku do hledání v laboratoři a potvrdí Enterem
      const inp = $('#hledat');
      const uklid = () => { inp.value = ''; inp.dispatchEvent(new Event('input')); inp.classList.remove('lec-focus'); };
      if (okamzite) { uklid(); O.vyberPrvek(it.Z); hotovo(); return; }
      await ukazPrvek(inp, tok);
      if (tok !== L.token) return;
      const r = inp.getBoundingClientRect();
      await kurzorNa(r.left + Math.min(70, r.width * 0.4), r.top + r.height / 2, tok);
      if (tok !== L.token) return;
      kurzorKlik();
      inp.classList.add('lec-focus');
      inp.value = '';
      for (const ch of it.hledej) {
        await spi(70 + Math.random() * 60, tok);
        if (tok !== L.token) { uklid(); return; }
        inp.value += ch;
        inp.dispatchEvent(new Event('input'));
      }
      await spi(380, tok);
      if (tok !== L.token) { uklid(); return; }
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      uklid();
      hotovo();
      kurzorPozdejiSkryj();
      await spi(it.po !== undefined ? it.po : 450, tok);
      return;
    }
    if (it.kamera) {
      const cil = Object.assign({ yaw: O.cam.yaw, pitch: O.cam.pitch, zoom: O.cam.zoom }, it.kamera);
      if (!okamzite) await animujKameru(cil, it.ms || 1000, tok, it.tah);
      if (tok !== L.token && !okamzite) return;
      Object.assign(O.cam, { pitch: cil.pitch, zoom: cil.zoom });
      if (it.kamera.yaw !== undefined) O.cam.yaw = cil.yaw;
      O.invalidate();
      hotovo();
      return;
    }
    if ('znacky' in it) { nastavZnacky(it.znacky); hotovo(); return; }
    if ('spot' in it) { nastavSpot(it.spot); hotovo(); return; }
    if ('glow' in it) { nastavGlow(it.glow); hotovo(); return; }
    if ('rotace' in it) { O.drz = !it.rotace; hotovo(); return; }
    if (it.akce) { it.akce(); hotovo(); return; }
    if (it.kometa) {
      if (okamzite) { O.zrusKometu(); hotovo(); return; }
      while (O.kometaLeti() && tok === L.token) await snimek();
      hotovo();
      if (tok === L.token) await spi(250, tok);
      return;
    }
    if (it.cekej) { hotovo(); if (!okamzite) await spi(it.cekej, tok); }
  }

  async function animujKameru(cil, ms, tok, tah) {
    const z = { yaw: O.cam.yaw, pitch: O.cam.pitch, zoom: O.cam.zoom };
    let yaw = cil.yaw;
    while (yaw - z.yaw > Math.PI) yaw -= 2 * Math.PI;
    while (z.yaw - yaw > Math.PI) yaw += 2 * Math.PI;
    cil.yaw = yaw;
    const drz = O.drz;
    O.drz = true;
    let x0 = 0, y0 = 0;
    if (tah) {
      // kurzor „chytne“ atom a pootočí jím
      const st = $('#stage').getBoundingClientRect();
      x0 = st.left + st.width * 0.62; y0 = st.top + st.height * 0.42;
      await kurzorNa(x0, y0, tok);
      if (tok !== L.token) { O.drz = drz; return; }
      kur.el.classList.add('drzi');
    }
    const t0 = performance.now();
    await new Promise((res) => {
      const krok = (now) => {
        if (tok !== L.token) return res();
        const u = Math.min(1, (now - t0) / ms);
        const e = u * u * (3 - 2 * u);
        for (const k of ['yaw', 'pitch', 'zoom']) O.cam[k] = z[k] + (cil[k] - z[k]) * e;
        if (tah) kurzorNastav(x0 - (O.cam.yaw - z.yaw) / 0.0085, y0 + (O.cam.pitch - z.pitch) / 0.0085);
        O.invalidate();
        if (u < 1) requestAnimationFrame(krok); else res();
      };
      requestAnimationFrame(krok);
    });
    kur.el.classList.remove('drzi');
    if (tah) kurzorPozdejiSkryj();
    O.drz = drz;
  }

  /* ================= věty ================= */
  function hrajVetu(it, tok) {
    return new Promise((res) => {
      let hotovo = false;
      const fin = (r) => { if (hotovo) return; hotovo = true; if (L.prerus === preruseni) L.prerus = null; res(r); };
      const preruseni = () => fin('prerus');
      L.prerus = preruseni;
      const textovy = () => {
        const ms = delkaCteni(it) / L.rychlost;
        spustPostup(ms);
        setTimeout(() => fin('ok'), ms);
      };
      if (mluvi()) {
        spustPostup((1200 + hlasText(it).length * 70) / L.rychlost);
        Hlas.mluv(hlasText(it), L.rychlost).then((r) => {
          if (hotovo) return;
          if (r === 'ok') { setTimeout(() => fin('ok'), 160); return; }
          if (r === 'zrus') { fin('prerus'); return; }
          if (r === 'nezacal') {
            Hlas.ticho();
            if (++Hlas.selhani >= 2) { L.hlas = false; oznameni('Hlas se nepodařilo spustit, pokračuji s titulky.'); vykresliOvladani(); }
          }
          textovy();
        });
      } else textovy();
    });
  }
  async function rekni(it, idx, tok) {
    for (;;) {
      await cekejPauzu(tok);
      if (tok !== L.token) return;
      oznacVetu(idx);
      const r = await hrajVetu(it, tok);
      if (tok !== L.token) return;
      if (r === 'ok') { oznacVetu(idx, true); return; }
    }
  }

  /* ================= běh přednášky ================= */
  function davka(fn) {
    O.davka = true; O.cekaPrestav = false;
    try { fn(); } catch (e) { console.error(e); }
    O.davka = false;
    O.zrusKometu(); O.zrusFx();
    if (O.cekaPrestav) { O.cekaPrestav = false; O.prestav(true); }
    O.vykresliUI();
    O.invalidate();
    O.aktualizujDock();
  }

  const ZALOHA = ['rezim', 'podil', 'pocet', 'velikost', 'rez', 'sklo', 'osy', 'rotace', 'faze', 'tabulka', 'pevne', 'pevneR', 'soucet', 'multi'];
  function vychoziStav(def) {
    O.zastav(); O.zrusKometu(); O.zrusFx();
    Object.assign(S, { rezim: 1, podil: 0.9, rez: 0, sklo: false, osy: true, rotace: true, faze: true, tabulka: false, pevne: false, pevneR: 0, soucet: false, multi: false, volny: false });
    Object.assign(S.zobr.orbitaly, { velicina: 'rho', jadro: false, rozsah: 3, jas: 1 });
    Object.assign(S.zobr.atom, { velicina: 'r2rho', jadro: true, rozsah: 1.5, jas: 1 });
    const m = $('#multi'); if (m) m.checked = false;
    if (S.lab !== def.start.lab) O.nastavLab(def.start.lab);
    S.auto = true;
    O.vyberPrvek(def.start.Z, true);
    Object.assign(O.cam, { yaw: O.VYCHOZI_CAM.yaw, pitch: O.VYCHOZI_CAM.pitch, zoom: O.VYCHOZI_CAM.zoom });
    O.drz = false;
    nastavZnacky(null); nastavSpot(null); nastavGlow(null);
    const panel = $('#panel'); if (panel) panel.scrollTop = 0;
  }

  function spust(def) {
    zavriVyber();
    if (L.def) ukonci(true);
    L.ulozene = { S: {}, zobr: JSON.parse(JSON.stringify(S.zobr)) };
    ZALOHA.forEach((k) => { L.ulozene.S[k] = S[k]; });
    L.def = def;
    L.konec = false; L.pauza = false;
    document.body.classList.add('lec');
    document.body.classList.toggle('lec-bez-tab', def.miniTabulka === false);
    lecBar.hidden = false;
    lecBar.style.setProperty('--lc', def.barva);
    kur.el.style.setProperty('--lc', def.barva);
    vrstvaZnacek.style.setProperty('--lc', def.barva);
    document.documentElement.style.setProperty('--lc', def.barva);
    $('#lbTag').textContent = `Přednáška ${def.id} · ${def.nazev}`;
    postavPostup();
    vykresliOvladani();
    premer();
    Hlas.selhani = 0;
    ulozVolby();
    smyckaZnacek();
    skocNa(0);
  }

  function skocNa(k) {
    const tok = ++L.token;
    zastavMluveni();
    L.konec = false;
    lecBar.classList.remove('konec');
    davka(() => {
      vychoziStav(L.def);
      for (let j = 0; j < k; j++) L.def.kroky[j].s.forEach((it, i) => { proved(it, i, tok, true); });
    });
    // značky a zvýraznění patří jen k jedné kapitole
    nastavZnacky(null); nastavSpot(null); nastavGlow(null); O.drz = false;
    hrajOd(k, tok);
  }

  async function hrajOd(k, tok) {
    const kroky = L.def.kroky;
    for (let kk = k; kk < kroky.length; kk++) {
      zacniKrok(kk);
      const items = kroky[kk].s;
      for (let i = 0; i < items.length; i++) {
        await cekejPauzu(tok);
        if (tok !== L.token) return;
        await proved(items[i], i, tok, false);
        if (tok !== L.token) return;
        L.hotovych = i + 1;
        aktualizujPostup();
      }
      await spi(900, tok);
      if (tok !== L.token) return;
    }
    dokonceno();
  }

  function zacniKrok(k) {
    L.k = k; L.efekt = -1; L.hotovych = 0; L.zacatekKroku = performance.now();
    if (postupAnim) { postupAnim.cancel(); postupAnim = null; }
    nastavZnacky(null); nastavSpot(null); nastavGlow(null); O.drz = false;
    const krok = L.def.kroky[k];
    $('#lbTitle').textContent = krok.nadpis;
    $('#lbCount').textContent = `${k + 1} / ${L.def.kroky.length}`;
    // titulky: celý text kapitoly, aktuální věta se rozsvítí
    const txt = $('#lbText');
    txt.innerHTML = '';
    const p = document.createElement('p');
    krok.s.forEach((it, i) => {
      if (!jeVeta(it)) return;
      const sp = document.createElement('span');
      sp.className = 'v';
      sp.dataset.i = i;
      sp.innerHTML = zobrazText(it);
      p.appendChild(sp);
      p.appendChild(document.createTextNode(' '));
    });
    txt.appendChild(p);
    txt.scrollTop = 0;
    aktualizujPostup();
  }

  function oznacVetu(i, hotova) {
    const sp = $(`#lbText .v[data-i="${i}"]`);
    if (!sp) return;
    if (hotova) { sp.classList.remove('ted'); sp.classList.add('bylo'); return; }
    $$('#lbText .v.ted').forEach((e) => { e.classList.remove('ted'); e.classList.add('bylo'); });
    sp.classList.add('ted');
    // posunout titulky tak, aby aktuální věta byla vidět
    const box = $('#lbText');
    const top = sp.offsetTop;
    const cil = Math.max(0, top - box.clientHeight * 0.18);
    if (Math.abs(box.scrollTop - cil) > 4 && (top < box.scrollTop || top + sp.offsetHeight > box.scrollTop + box.clientHeight)) box.scrollTo({ top: cil, behavior: 'smooth' });
  }

  function zastavMluveni() {
    if (L.prerus) L.prerus();
    Hlas.ticho();
  }

  function dalsi() {
    if (!L.def) return;
    if (L.konec) return;
    const k = L.k;
    const items = L.def.kroky[k].s;
    const od = L.efekt + 1;
    const tok = ++L.token;
    zastavMluveni();
    L.pauza = false;
    davka(() => { for (let i = od; i < items.length; i++) proved(items[i], i, tok, true); });
    if (k + 1 >= L.def.kroky.length) { dokonceno(); return; }
    nastavZnacky(null); nastavSpot(null); nastavGlow(null); O.drz = false;
    vykresliOvladani();
    hrajOd(k + 1, tok);
  }
  function predchozi() {
    if (!L.def) return;
    L.pauza = false;
    const zpet = !L.konec && performance.now() - L.zacatekKroku < 2500 && L.k > 0;
    skocNa(L.konec ? L.def.kroky.length - 1 : (zpet ? L.k - 1 : L.k));
    vykresliOvladani();
  }
  function pauza(p) {
    if (!L.def || L.konec) return;
    L.pauza = p === undefined ? !L.pauza : p;
    if (L.pauza) { zastavMluveni(); zastavPostup(); }
    vykresliOvladani();
  }

  function dokonceno() {
    L.konec = true;
    L.k = L.def.kroky.length - 1;
    L.hotovych = L.def.kroky[L.k].s.length;
    aktualizujPostup();
    kurzorPozdejiSkryj();
    lecBar.classList.add('konec');
    const jina = PREDNASKY.find((p) => p !== L.def);
    $('#lbTitle').textContent = 'Konec přednášky';
    $('#lbCount').textContent = '';
    $('#lbText').innerHTML = `<div class="lb-end">
      <button data-a="znovu">↺ Pustit znovu</button>
      <button data-a="jina" class="hl">${jina.id}. přednáška: ${jina.nazev} →</button>
      <button data-a="zavrit">Zavřít a zkoumat sám</button></div>`;
    vykresliOvladani();
  }

  function ukonci(tiche) {
    if (!L.def) return;
    ++L.token;
    zastavMluveni();
    L.def = null; L.pauza = false; L.konec = false;
    nastavZnacky(null); nastavSpot(null); nastavGlow(null);
    O.drz = false;
    kur.el.classList.remove('on', 'drzi');
    lecBar.hidden = true;
    lecBar.classList.remove('konec');
    document.body.classList.remove('lec', 'lec-bez-tab');
    O.lecH = 0;
    $('#stage').style.setProperty('--lec-h', '0px');
    // obnovit uživatelova nastavení (přednáška si nastavovala vlastní)
    if (L.ulozene) {
      Object.assign(S, L.ulozene.S);
      for (const t of ['orbitaly', 'atom']) Object.assign(S.zobr[t], L.ulozene.zobr[t]);
      const m = $('#multi'); if (m) m.checked = S.multi;
      L.ulozene = null;
      O.uloz();
      if (!tiche) { O.prestav(); O.vykresliUI(); }
    }
    O.aktualizujDock();
  }

  /* ================= postup (pruh dole) ================= */
  let postupAnim = null;
  function postavPostup() {
    const pr = $('#lbProg');
    pr.innerHTML = L.def.kroky.map((k, i) => `<button data-k="${i}" title="${i + 1}. ${k.nadpis}"><i></i></button>`).join('');
  }
  function aktualizujPostup() {
    if (!L.def) return;
    const n = L.def.kroky[L.k].s.length || 1;
    $$('#lbProg button').forEach((b, i) => {
      b.classList.toggle('hotovo', i < L.k || (L.konec && i <= L.k));
      b.classList.toggle('ted', i === L.k && !L.konec);
      if (i === L.k && !L.konec) b.querySelector('i').style.width = (100 * L.hotovych / n).toFixed(1) + '%';
      else b.querySelector('i').style.width = '';
    });
  }
  function spustPostup(ms) {
    // plynulé dobíhání během věty, ať pruh „žije“
    const b = $(`#lbProg button[data-k="${L.k}"] i`);
    if (!b) return;
    const n = L.def.kroky[L.k].s.length || 1;
    const od = 100 * L.hotovych / n, kam = 100 * (L.hotovych + 1) / n;
    if (postupAnim) postupAnim.cancel();
    postupAnim = b.animate([{ width: od + '%' }, { width: kam + '%' }], { duration: Math.max(200, ms), easing: 'linear', fill: 'forwards' });
  }
  function zastavPostup() { if (postupAnim) postupAnim.pause(); }

  /* ================= ovládání ================= */
  const lecBar = $('#lecBar');
  function vykresliOvladani() {
    $('#lbPlay').classList.toggle('on', !L.pauza);
    $('#lbPlay').setAttribute('aria-label', L.pauza ? 'Pokračovat' : 'Pozastavit');
    $('#lbPlay').disabled = L.konec;
    $('#lbNext').disabled = L.konec;
    const m = $('#lbMute');
    m.classList.toggle('off', !mluvi());
    m.disabled = !Hlas.hlas;
    m.title = !Hlas.hlas ? 'Prohlížeč nemá český hlas – jen titulky' : (L.hlas ? 'Ztlumit předčítání (M)' : 'Zapnout předčítání (M)');
    $('#lbSpeed').textContent = String(L.rychlost).replace('.', ',') + '×';
  }
  function vyskaPruhu() {
    const fixed = getComputedStyle(lecBar).position === 'fixed';
    return lecBar.hidden || fixed ? 0 : lecBar.offsetHeight + 16;
  }
  function premer() {
    requestAnimationFrame(() => {
      const h = vyskaPruhu();
      O.lecH = h;
      $('#stage').style.setProperty('--lec-h', h + 'px');
      O.aktualizujDock();
    });
  }
  new ResizeObserver(() => { if (L.def) premer(); }).observe(lecBar);
  window.addEventListener('resize', () => { if (L.def) premer(); });

  let oznT = 0;
  function oznameni(t) {
    const el = $('#lbNote');
    el.textContent = t;
    el.classList.add('on');
    clearTimeout(oznT);
    oznT = setTimeout(() => el.classList.remove('on'), 4200);
  }

  $('#lbPlay').addEventListener('click', () => pauza());
  $('#lbNext').addEventListener('click', dalsi);
  $('#lbPrev').addEventListener('click', predchozi);
  $('#lbClose').addEventListener('click', () => ukonci());
  $('#lbMute').addEventListener('click', () => {
    L.hlas = !L.hlas;
    ulozVolby();
    if (L.prerus) { L.prerus(); Hlas.ticho(); } // věta se zopakuje v novém režimu
    vykresliOvladani();
  });
  $('#lbSpeed').addEventListener('click', () => {
    const r = [0.85, 1, 1.15, 1.3];
    L.rychlost = r[(r.indexOf(L.rychlost) + 1) % r.length];
    ulozVolby();
    vykresliOvladani();
    oznameni(`Rychlost ${String(L.rychlost).replace('.', ',')}× – projeví se od další věty.`);
  });
  $('#lbProg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !L.def) return;
    L.pauza = false;
    skocNa(+b.dataset.k);
    vykresliOvladani();
  });
  $('#lbText').addEventListener('click', (e) => {
    const b = e.target.closest('.lb-end button');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'znovu') { const d = L.def; spust(d); }
    else if (a === 'jina') { const d = PREDNASKY.find((p) => p !== L.def); spust(d); }
    else ukonci();
  });

  O.klavesa = (e) => {
    if (!L.def) {
      if (e.key === 'p' || e.key === 'P') { otevriVyber(); return true; }
      return false;
    }
    const k = e.key;
    if (k === ' ') { if (L.konec) return true; pauza(); e.preventDefault(); return true; }
    if (k === 'ArrowRight') { dalsi(); e.preventDefault(); return true; }
    if (k === 'ArrowLeft') { predchozi(); e.preventDefault(); return true; }
    if (k === 'Escape') { ukonci(); return true; }
    if (k === 'm' || k === 'M') { $('#lbMute').click(); return true; }
    return false;
  };
  document.addEventListener('keydown', (e) => {
    // Escape i mimo plátno zavře výběr přednášek
    if (e.key === 'Escape' && !$('#lecPick').hidden) zavriVyber();
  });

  /* smyčka pro značky (běží jen během přednášky) */
  let snimkyZnacek = 0;
  function smyckaZnacek() {
    if (!L.def) return;
    aktualizujZnacky();
    // přepnutí jednoduchý pohled ↔ laboratoř mění umístění pruhu (na mobilu je v laboratoři pevně dole)
    if (++snimkyZnacek % 12 === 0 && vyskaPruhu() !== O.lecH) premer();
    requestAnimationFrame(smyckaZnacek);
  }

  /* ================= výběr přednášky ================= */
  const pick = $('#lecPick');
  const IKONY = {
    1: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="18" rx="9" ry="13" fill="currentColor" opacity=".95"/><ellipse cx="32" cy="46" rx="9" ry="13" fill="currentColor" opacity=".45"/><ellipse cx="32" cy="32" rx="25" ry="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".6"/><circle cx="32" cy="32" r="2.6" fill="#fff"/></svg>',
    2: '<svg viewBox="0 0 64 64">' + (() => {
      let s = '';
      const radky = [[1, 18], [2, 13, 18], [2, 13, 18], [18], [18]];
      for (let r = 0; r < 5; r++) {
        for (let c = 1; c <= 18; c++) {
          const rd = radky[r];
          const ok = rd.length === 1 ? c <= rd[0] : rd.length === 2 ? (c === 1 || c === 18) : (c <= 2 || c >= 13);
          if (!ok) continue;
          const op = c <= 2 ? 1 : c >= 13 ? 0.75 : 0.45;
          s += `<rect x="${2 + (c - 1) * 3.35}" y="${12 + r * 7.6}" width="2.7" height="6.2" rx=".6" fill="currentColor" opacity="${op}"/>`;
        }
      }
      return s;
    })() + '</svg>',
  };
  function odhadMinut(def) {
    let ms = 0;
    def.kroky.forEach((k) => k.s.forEach((it) => {
      if (jeVeta(it)) ms += Math.max(it.ms || 0, 900 + hlasText(it).length * 68);
      else if (it.klik) ms += 1400;
      else if (it.kamera) ms += it.ms || 1000;
      else if (it.kometa) ms += 1100;
    }));
    return Math.max(1, Math.round(ms / 60000));
  }
  function vykresliVyber() {
    $('#lpCards').innerHTML = PREDNASKY.map((d) => `
      <button class="lp-card" data-id="${d.id}" style="--lc:${d.barva}">
        <span class="lp-ico">${IKONY[d.id]}</span>
        <span class="lp-num">${String(d.id).padStart(2, '0')}</span>
        <span class="lp-name">${d.nazev}</span>
        <span class="lp-desc">${d.popis}</span>
        <span class="lp-ch">${d.kroky.map((k, i) => `<i>${i + 1}</i>${k.nadpis}`).join('<br>')}</span>
        <span class="lp-meta">${d.kroky.length} kapitol · asi ${odhadMinut(d)} min <b>Spustit ▶</b></span>
      </button>`).join('');
    const v = $('#lpVoice');
    if (Hlas.hlas) {
      v.innerHTML = `<label class="lp-sw"><input type="checkbox" id="lpHlas"${L.hlas ? ' checked' : ''}><span></span></label>
        <div><b>Předčítat nahlas</b><small>hlas ${Hlas.hlas.name.replace(/\s*\(.*\)$/, '')} · titulky běží vždy</small></div>`;
      $('#lpHlas').addEventListener('change', (e) => { L.hlas = e.target.checked; ulozVolby(); });
    } else {
      v.innerHTML = `<div><b>Jen titulky</b><small>${Hlas.ok ? 'Prohlížeč nemá český hlas pro předčítání' : 'Prohlížeč neumí předčítat'} – text poběží sám a kdykoli ho můžeš posunout šipkami.</small></div>`;
    }
  }
  function otevriVyber(zvyrazni) {
    vykresliVyber();
    pick.hidden = false;
    requestAnimationFrame(() => pick.classList.add('on'));
    O.zastav();
    if (zvyrazni) { const c = $(`.lp-card[data-id="${zvyrazni}"]`); if (c) c.focus(); }
    else { const c = $('.lp-card'); if (c) c.focus({ preventScroll: true }); }
    $$('.lec-open').forEach((b) => b.classList.remove('novy'));
    ulozVolby();
  }
  function zavriVyber() {
    pick.classList.remove('on');
    pick.hidden = true;
  }
  pick.addEventListener('click', (e) => {
    const c = e.target.closest('.lp-card');
    if (c) { spust(PREDNASKY.find((d) => d.id === +c.dataset.id)); return; }
    if (e.target === pick || e.target.closest('#lpX')) zavriVyber();
  });
  $$('.lec-open').forEach((b) => b.addEventListener('click', () => otevriVyber()));
  try { if (!JSON.parse(localStorage.getItem('orbitarium-prednasky') || '{}').videl) $$('.lec-open').forEach((b) => b.classList.add('novy')); } catch (e) { /* nic */ }

  const q = new URLSearchParams(location.search).get('prednaska');
  if (q && PREDNASKY.some((d) => d.id === +q)) otevriVyber(+q);

  // pro ladění
  window.Orbitarium.prednasky = { PREDNASKY, L, spust, skocNa, dalsi, predchozi, pauza, ukonci, otevriVyber, proHlas, Hlas };
})();
