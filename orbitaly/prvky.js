/* Orbitárium – data prvků a elektronové konfigurace.
 * Konfigurace vznikají výstavbovým (Madelungovým) principem a následně se
 * opravují o experimentálně známé výjimky. Efektivní náboj jádra pro každou
 * podslupku se odhaduje Slaterovými pravidly. */
(function (global) {
  'use strict';

  const SEZNAM = (
    'H Vodík|He Helium|Li Lithium|Be Beryllium|B Bor|C Uhlík|N Dusík|O Kyslík|F Fluor|Ne Neon|' +
    'Na Sodík|Mg Hořčík|Al Hliník|Si Křemík|P Fosfor|S Síra|Cl Chlor|Ar Argon|K Draslík|Ca Vápník|' +
    'Sc Skandium|Ti Titan|V Vanad|Cr Chrom|Mn Mangan|Fe Železo|Co Kobalt|Ni Nikl|Cu Měď|Zn Zinek|' +
    'Ga Gallium|Ge Germanium|As Arsen|Se Selen|Br Brom|Kr Krypton|Rb Rubidium|Sr Stroncium|Y Yttrium|Zr Zirkonium|' +
    'Nb Niob|Mo Molybden|Tc Technecium|Ru Ruthenium|Rh Rhodium|Pd Palladium|Ag Stříbro|Cd Kadmium|In Indium|Sn Cín|' +
    'Sb Antimon|Te Tellur|I Jod|Xe Xenon|Cs Cesium|Ba Baryum|La Lanthan|Ce Cer|Pr Praseodym|Nd Neodym|' +
    'Pm Promethium|Sm Samarium|Eu Europium|Gd Gadolinium|Tb Terbium|Dy Dysprosium|Ho Holmium|Er Erbium|Tm Thulium|Yb Ytterbium|' +
    'Lu Lutecium|Hf Hafnium|Ta Tantal|W Wolfram|Re Rhenium|Os Osmium|Ir Iridium|Pt Platina|Au Zlato|Hg Rtuť|' +
    'Tl Thallium|Pb Olovo|Bi Bismut|Po Polonium|At Astat|Rn Radon|Fr Francium|Ra Radium|Ac Aktinium|Th Thorium|' +
    'Pa Protaktinium|U Uran|Np Neptunium|Pu Plutonium|Am Americium|Cm Curium|Bk Berkelium|Cf Kalifornium|Es Einsteinium|Fm Fermium|' +
    'Md Mendelevium|No Nobelium|Lr Lawrencium|Rf Rutherfordium|Db Dubnium|Sg Seaborgium|Bh Bohrium|Hs Hassium|Mt Meitnerium|Ds Darmstadtium|' +
    'Rg Roentgenium|Cn Kopernicium|Nh Nihonium|Fl Flerovium|Mc Moscovium|Lv Livermorium|Ts Tennessin|Og Oganesson'
  ).split('|');

  const L_ZNAK = 'spdf';
  const KAPACITA = [2, 6, 10, 14];
  const VZACNE = [2, 10, 18, 36, 54, 86, 118];
  const SLUPKY = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];

  // Madelungovo pořadí zaplňování (n + l, pak n)
  const MADELUNG = [];
  for (let n = 1; n <= 7; n++) for (let l = 0; l < Math.min(n, 4); l++) MADELUNG.push([n, l]);
  MADELUNG.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[0] - b[0]);

  // Experimentálně (u nejtěžších teoreticky) známé odchylky od výstavbového principu
  const VYJIMKY = {
    24: { '3d': 5, '4s': 1 },
    29: { '3d': 10, '4s': 1 },
    41: { '4d': 4, '5s': 1 },
    42: { '4d': 5, '5s': 1 },
    44: { '4d': 7, '5s': 1 },
    45: { '4d': 8, '5s': 1 },
    46: { '4d': 10, '5s': 0 },
    47: { '4d': 10, '5s': 1 },
    57: { '4f': 0, '5d': 1 },
    58: { '4f': 1, '5d': 1 },
    64: { '4f': 7, '5d': 1 },
    78: { '5d': 9, '6s': 1 },
    79: { '5d': 10, '6s': 1 },
    89: { '5f': 0, '6d': 1 },
    90: { '5f': 0, '6d': 2 },
    91: { '5f': 2, '6d': 1 },
    92: { '5f': 3, '6d': 1 },
    93: { '5f': 4, '6d': 1 },
    96: { '5f': 7, '6d': 1 },
    103: { '6d': 0, '7p': 1 },
  };

  const klic = (n, l) => n + L_ZNAK[l];

  /** Reálné orbitaly podslupky v pořadí, v jakém je ukazujeme i zaplňujeme (Hundovo pravidlo). */
  const ORBITALY = [
    [{ code: 0, id: 's', label: '', html: 's' }],
    [
      { code: 3, id: 'px', label: 'x', html: 'p<sub>x</sub>' },
      { code: 1, id: 'py', label: 'y', html: 'p<sub>y</sub>' },
      { code: 2, id: 'pz', label: 'z', html: 'p<sub>z</sub>' },
    ],
    [
      { code: 4, id: 'dxy', label: 'xy', html: 'd<sub>xy</sub>' },
      { code: 5, id: 'dyz', label: 'yz', html: 'd<sub>yz</sub>' },
      { code: 6, id: 'dz2', label: 'z²', html: 'd<sub>z²</sub>' },
      { code: 7, id: 'dxz', label: 'xz', html: 'd<sub>xz</sub>' },
      { code: 8, id: 'dx2y2', label: 'x²−y²', html: 'd<sub>x²−y²</sub>' },
    ],
    [
      { code: 9, id: 'fy3x2y2', label: 'y(3x²−y²)', html: 'f<sub>y(3x²−y²)</sub>' },
      { code: 10, id: 'fxyz', label: 'xyz', html: 'f<sub>xyz</sub>' },
      { code: 11, id: 'fyz2', label: 'yz²', html: 'f<sub>yz²</sub>' },
      { code: 12, id: 'fz3', label: 'z³', html: 'f<sub>z³</sub>' },
      { code: 13, id: 'fxz2', label: 'xz²', html: 'f<sub>xz²</sub>' },
      { code: 14, id: 'fzx2y2', label: 'z(x²−y²)', html: 'f<sub>z(x²−y²)</sub>' },
      { code: 15, id: 'fxx23y2', label: 'x(x²−3y²)', html: 'f<sub>x(x²−3y²)</sub>' },
    ],
  ];

  const UHLOVE_UZLY = {
    0: 'žádné – kulově symetrický',
    3: 'rovina yz', 1: 'rovina xz', 2: 'rovina xy',
    4: 'roviny xz a yz', 7: 'roviny xy a yz', 5: 'roviny xy a xz',
    8: 'roviny x = y a x = −y', 6: 'dva kužely (θ ≈ 54,7° a 125,3°)',
    12: 'rovina xy + dva kužely (θ ≈ 39,2° a 140,8°)',
    13: 'rovina yz + dva kužely (θ ≈ 63,4° a 116,6°)',
    11: 'rovina xz + dva kužely (θ ≈ 63,4° a 116,6°)',
    10: 'roviny xy, xz a yz',
    14: 'rovina xy + roviny x = ±y',
    15: 'tři roviny: x = 0 a x = ±√3·y',
    9: 'tři roviny: y = 0 a y = ±√3·x',
  };

  // Efektivní hlavní kvantové číslo podle Slatera
  const N_HVEZDA = [0, 1, 2, 3, 3.7, 4.0, 4.2, 4.3];

  function poloha(Z) {
    // vrací {radek, sloupec} v mřížce 18 sloupců; f-blok v řádcích 9 a 10
    if (Z === 1) return { r: 1, s: 1 };
    if (Z === 2) return { r: 1, s: 18 };
    const zacatky = [3, 11, 19, 37, 55, 87];
    let perioda = 2;
    for (let i = zacatky.length - 1; i >= 0; i--) if (Z >= zacatky[i]) { perioda = i + 2; break; }
    const z0 = zacatky[perioda - 2];
    const i = Z - z0;
    if (perioda <= 3) return { r: perioda, s: i < 2 ? i + 1 : i + 11 };
    if (perioda <= 5) return { r: perioda, s: i + 1 };
    // periody 6 a 7: La/Ac ve 3. skupině, Ce–Lu a Th–Lr v samostatných řádcích
    if (i < 3) return { r: perioda, s: i + 1 };
    if (i < 17) return { r: perioda + 3, s: i + 1, f: true };
    return { r: perioda, s: i - 13 };
  }

  function blok(Z) {
    const p = poloha(Z);
    if (p.f) return 'f';
    if (Z === 2 || p.s <= 2) return 's';
    if (p.s >= 13) return 'p';
    return 'd';
  }

  function konfigurace(Z) {
    const obs = {};
    let zbyva = Z;
    for (const [n, l] of MADELUNG) {
      const k = Math.min(zbyva, KAPACITA[l]);
      obs[klic(n, l)] = k;
      zbyva -= k;
    }
    const vyj = VYJIMKY[Z];
    if (vyj) for (const k in vyj) obs[k] = vyj[k];
    let soucet = 0;
    for (const k in obs) soucet += obs[k];
    if (soucet !== Z) throw new Error('Konfigurace ' + Z + ' nesedí: ' + soucet);
    const podslupky = [];
    for (let n = 1; n <= 7; n++) for (let l = 0; l < Math.min(n, 4); l++) {
      const e = obs[klic(n, l)] || 0;
      if (e > 0) podslupky.push({ n, l, e });
    }
    return { obs, podslupky, vyjimka: !!vyj };
  }

  /** Slaterův stínicí součet pro elektron v podslupce (n, l) při daném obsazení. */
  function slaterZeff(Z, obs, n, l) {
    const skupina = (nn, ll) => nn * 10 + (ll <= 1 ? 0 : ll);
    const G = skupina(n, l);
    let S = 0;
    let vlastni = true;
    for (const k in obs) {
      const e = obs[k];
      if (!e) continue;
      const nn = +k[0];
      const ll = L_ZNAK.indexOf(k[1]);
      const g = skupina(nn, ll);
      if (g === G) {
        // ostatní elektrony ve stejné Slaterově skupině (bez stíněného elektronu)
        let pocet = e;
        if (vlastni && nn === n && ll === l) { pocet -= 1; vlastni = false; }
        S += pocet * (n === 1 ? 0.30 : 0.35);
      } else if (g < G) {
        if (l >= 2) S += e;
        else if (nn === n - 1) S += 0.85 * e;
        else if (nn <= n - 2) S += e;
        // stejné n a menší index skupiny pro s,p nenastane
      }
    }
    return Z - S;
  }

  /** Efektivní náboj pro libovolnou (i neobsazenou) podslupku. U neobsazené
   *  se jeden elektron z nejvyšší obsazené podslupky přesune do (n, l). */
  function efektivniNaboj(Z, konf, n, l) {
    const k = klic(n, l);
    let obs = konf.obs;
    if (!obs[k]) {
      obs = Object.assign({}, obs);
      // nejvýše energetická obsazená podslupka podle Madelunga (poslední zaplňovaná)
      for (let i = MADELUNG.length - 1; i >= 0; i--) {
        const kk = klic(MADELUNG[i][0], MADELUNG[i][1]);
        if (obs[kk] > 0) { obs[kk] -= 1; break; }
      }
      obs[k] = 1;
    }
    return slaterZeff(Z, obs, n, l);
  }

  /** Rozdělení elektronů podslupky do jednotlivých orbitalů (Hundovo pravidlo). */
  function hund(l, e) {
    const m = 2 * l + 1;
    const obs = new Array(m).fill(0);
    for (let i = 0; i < e; i++) obs[i % m] += 1;
    return obs;
  }

  function kratkyZapis(Z, konf) {
    let jadro = 0;
    for (const v of VZACNE) if (v < Z) jadro = v;
    const zbytek = [];
    let jadroKonf = jadro ? konfigurace(jadro).obs : {};
    // jádro použijeme jen tehdy, když je jeho konfigurace podmnožinou (vždy pro neutrální atomy)
    for (const p of konf.podslupky) {
      const vJadru = jadroKonf[klic(p.n, p.l)] || 0;
      if (p.e > vJadru) zbytek.push({ n: p.n, l: p.l, e: p.e });
      else if (p.e < vJadru) { jadro = 0; break; }
    }
    if (!jadro) return { jadro: null, podslupky: konf.podslupky.slice() };
    return { jadro: PRVKY[jadro - 1].sym, podslupky: zbytek };
  }

  const PRVKY = SEZNAM.map((s, i) => {
    const [sym, nazev] = s.split(' ');
    return { Z: i + 1, sym, nazev };
  });
  for (const p of PRVKY) {
    p.poloha = poloha(p.Z);
    p.blok = blok(p.Z);
    p.konf = konfigurace(p.Z);
  }

  global.Prvky = {
    PRVKY, ORBITALY, UHLOVE_UZLY, SLUPKY, L_ZNAK, KAPACITA, N_HVEZDA, MADELUNG,
    klic, konfigurace, slaterZeff, efektivniNaboj, hund, kratkyZapis,
  };
})(typeof window !== 'undefined' ? window : globalThis);
