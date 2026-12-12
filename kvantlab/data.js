'use strict';
/* Kvantová dílna – fyzikální data
   Energie v eV, vlnové délky v nm (ve viditelné oblasti vzduchové hodnoty, jak je znají tabulky).
   Hladiny a čáry podle NIST ASD (zaokrouhleno). Časy života jsou herní (sekundy), ale zachovávají
   pořadí: rezonanční hladiny žijí krátce, metastabilní dlouho. */
(function () {
  const KL = (window.KL = window.KL || {});
  const HC = 1239.84198; // eV·nm
  const KB = 8.617333e-5; // eV/K
  const ME = 510998.95; // klidová energie elektronu v eV
  KL.HC = HC;
  KL.KB = KB;
  KL.ME = ME;
  KL.F_TH = 5; // herní „urychlení“ tepelných dějů (kT se násobí tímto faktorem)

  // ---------------------------------------------------------------- prvky
  // levels: [klíč, popisek, energie eV, herní doba života s, {meta, q}]
  //   meta – metastabilní (nemá dovolený zářivý přechod), q – pravděpodobnost zhášení srážkou s molekulou
  // lines: [horní, dolní, λ nm, relativní A (Einsteinův koef. ×10⁶ s⁻¹), název, {forbidden}]
  const ELEMENTS = {
    H: {
      name: 'vodík', Z: 1, mass: 1.008, color: '#dfe8ff', r: 8, IE: 13.598,
      levels: [
        ['1', 'n = 1', 0],
        ['2', 'n = 2', 10.199, 0.55],
        ['3', 'n = 3', 12.088, 0.9],
        ['4', 'n = 4', 12.749, 1.3],
        ['5', 'n = 5', 13.054, 1.7],
        ['6', 'n = 6', 13.220, 2.2],
      ],
      lines: [
        ['2', '1', 121.567, 470, 'Lyman α'],
        ['3', '1', 102.572, 55.7, 'Lyman β'],
        ['3', '2', 656.28, 44.1, 'Hα'],
        ['4', '1', 97.254, 12.8, 'Lyman γ'],
        ['4', '2', 486.13, 8.42, 'Hβ'],
        ['4', '3', 1875.1, 8.99, 'Paschen α'],
        ['5', '1', 94.974, 4.12, 'Lyman δ'],
        ['5', '2', 434.05, 2.53, 'Hγ'],
        ['5', '3', 1281.8, 2.2, 'Paschen β'],
        ['5', '4', 4051.2, 2.7, 'Brackett α'],
        ['6', '1', 93.78, 1.64, 'Lyman ε'],
        ['6', '2', 410.17, 0.973, 'Hδ'],
        ['6', '3', 1093.8, 0.778, 'Paschen γ'],
        ['6', '4', 2625.2, 0.771, 'Brackett β'],
        ['6', '5', 7457.8, 1.02, 'Pfund α'],
      ],
      recomb: [0.25, 0.15, 0.18, 0.16, 0.13, 0.13],
    },
    He: {
      name: 'helium', Z: 2, mass: 4.003, color: '#7ff3ff', r: 7, IE: 24.587,
      levels: [
        ['g', '1¹S', 0],
        ['23S', '2³S', 19.82, 16, { meta: true }],
        ['21S', '2¹S', 20.616, 14, { meta: true }],
        ['23P', '2³P', 20.964, 0.9],
        ['21P', '2¹P', 21.218, 0.5],
        ['33S', '3³S', 22.718, 1.1],
        ['31S', '3¹S', 22.92, 1.1],
        ['33D', '3³D', 23.074, 1.1],
        ['31D', '3¹D', 23.074, 1.1],
        ['31P', '3¹P', 23.087, 0.8],
      ],
      lines: [
        ['23P', '23S', 1083.0, 10.2, 'He 1083 nm'],
        ['21P', 'g', 58.433, 1799, 'He 58,4 nm'],
        ['21P', '21S', 2058.1, 1.98, 'He 2058 nm'],
        ['33S', '23P', 706.52, 27.9, 'He 706,5 nm'],
        ['31S', '21P', 728.13, 18.1, 'He 728,1 nm'],
        ['33D', '23P', 587.56, 70.7, 'He D₃ 587,6 nm'],
        ['31D', '21P', 667.82, 63.8, 'He 667,8 nm'],
        ['31P', 'g', 53.703, 566, 'He 53,7 nm'],
        ['31P', '21S', 501.57, 13.4, 'He 501,6 nm'],
      ],
    },
    Li: {
      name: 'lithium', Z: 3, mass: 6.94, color: '#d07cff', r: 12, IE: 5.392,
      levels: [
        ['2s', '2s', 0],
        ['2p', '2p', 1.848, 0.6],
        ['3s', '3s', 3.373, 1.0],
        ['3p', '3p', 3.834, 1.2],
        ['3d', '3d', 3.879, 1.0],
      ],
      lines: [
        ['2p', '2s', 670.78, 37, 'Li 670,8 nm'],
        ['3s', '2p', 812.6, 35, 'Li 812,6 nm'],
        ['3p', '2s', 323.27, 1.0, 'Li 323,3 nm'],
        ['3p', '3s', 2688, 2.4, 'Li 2688 nm'],
        ['3d', '2p', 610.36, 72, 'Li 610,4 nm'],
      ],
    },
    Na: {
      name: 'sodík', Z: 11, mass: 22.99, color: '#b77bff', r: 13, IE: 5.139,
      levels: [
        ['3s', '3s', 0],
        ['3p', '3p', 2.104, 0.6],
        ['4s', '4s', 3.191, 1.0],
        ['3d', '3d', 3.617, 1.0],
        ['4p', '4p', 3.753, 1.2],
        ['5s', '5s', 4.116, 1.3],
        ['4d', '4d', 4.284, 1.3],
      ],
      lines: [
        ['3p', '3s', 589.3, 62, 'Na D 589 nm'],
        ['4s', '3p', 1139.3, 17.6, 'Na 1139 nm'],
        ['3d', '3p', 818.9, 51, 'Na 819 nm'],
        ['4p', '3s', 330.3, 2.8, 'Na 330,3 nm'],
        ['4p', '4s', 2206.2, 3.0, 'Na 2206 nm'],
        ['5s', '3p', 615.8, 7.0, 'Na 615,8 nm'],
        ['4d', '3p', 568.5, 12, 'Na 568,5 nm'],
      ],
    },
    K: {
      name: 'draslík', Z: 19, mass: 39.1, color: '#9a5cf0', r: 15, IE: 4.341,
      levels: [
        ['4s', '4s', 0],
        ['4p', '4p', 1.614, 0.6],
        ['5s', '5s', 2.607, 1.0],
        ['3d', '3d', 2.67, 1.0],
        ['5p', '5p', 3.064, 1.2],
      ],
      lines: [
        ['4p', '4s', 767.7, 38, 'K 767,7 nm'],
        ['5s', '4p', 1250.0, 12, 'K 1250 nm'],
        ['3d', '4p', 1172.6, 20, 'K 1173 nm'],
        ['5p', '4s', 404.5, 1.2, 'K 404,5 nm'],
        ['5p', '5s', 2713, 1.5, 'K 2713 nm'],
        ['5p', '3d', 3147, 1.0, 'K 3147 nm'],
      ],
    },
    Ne: {
      name: 'neon', Z: 10, mass: 20.18, color: '#ff8f4a', r: 8, IE: 21.565,
      levels: [
        ['g', '2p⁶', 0],
        ['1s5', '1s₅', 16.619, 14, { meta: true }],
        ['1s4', '1s₄', 16.671, 0.5],
        ['1s2', '1s₂', 16.848, 0.5],
        ['2p9', '2p₉', 18.555, 0.7],
        ['2p4', '2p₄', 18.704, 0.3],
        ['2p1', '2p₁', 18.966, 0.7],
        ['2s2', '2s₂', 19.78, 3],
        ['3s2', '3s₂', 20.663, 10],
      ],
      lines: [
        ['1s4', 'g', 74.372, 50, 'Ne 74,4 nm'],
        ['1s2', 'g', 73.59, 60, 'Ne 73,6 nm'],
        ['2p9', '1s5', 640.22, 51, 'Ne 640,2 nm'],
        ['2p4', '1s4', 609.62, 18, 'Ne 609,6 nm'],
        ['2p4', '1s5', 594.48, 11, 'Ne 594,5 nm'],
        ['2p1', '1s2', 585.25, 68, 'Ne 585,2 nm'],
        ['2s2', '2p4', 1152.3, 10, 'Ne 1152 nm'],
        ['3s2', '2p4', 632.82, 3.4, 'He-Ne 632,8 nm'],
      ],
    },
    Hg: {
      name: 'rtuť', Z: 80, mass: 200.59, color: '#c3cde0', r: 12, IE: 10.438,
      levels: [
        ['g', '6¹S₀', 0],
        ['3P0', '6³P₀', 4.667, 13, { meta: true }],
        ['3P1', '6³P₁', 4.886, 0.8],
        ['3P2', '6³P₂', 5.461, 13, { meta: true }],
        ['1P1', '6¹P₁', 6.704, 0.5],
        ['7S1', '7³S₁', 7.73, 1.0],
        ['1D2', '6¹D₂', 8.844, 1.2],
        ['3D3', '6³D₃', 8.856, 1.2],
      ],
      lines: [
        ['3P1', 'g', 253.65, 8.0, 'Hg 253,7 nm'],
        ['1P1', 'g', 184.95, 75, 'Hg 184,9 nm'],
        ['7S1', '3P0', 404.66, 21, 'Hg 404,7 nm'],
        ['7S1', '3P1', 435.83, 56, 'Hg 435,8 nm'],
        ['7S1', '3P2', 546.07, 49, 'Hg 546,1 nm'],
        ['1D2', '1P1', 579.07, 24, 'Hg 579,1 nm'],
        ['3D3', '3P2', 365.02, 30, 'Hg 365,0 nm'],
      ],
    },
    O: {
      name: 'kyslík', Z: 8, mass: 16.0, color: '#ff5a5a', r: 9, IE: 13.618,
      levels: [
        ['3P', '³P', 0],
        ['1D', '¹D', 1.967, 7, { q: 0.85 }],
        ['1S', '¹S', 4.19, 2.2, { q: 0.45 }],
        ['5S', '⁵S°', 9.146, 0.8],
        ['3S', '³S°', 9.521, 0.5],
      ],
      lines: [
        ['1D', '3P', 630.03, 1, 'O 630,0 nm', { forbidden: true }],
        ['1S', '1D', 557.73, 19, 'O 557,7 nm', { forbidden: true }],
        ['1S', '3P', 297.23, 1, 'O 297,2 nm', { forbidden: true }],
        ['5S', '3P', 135.6, 5, 'O 135,6 nm'],
        ['3S', '3P', 130.4, 60, 'O 130,4 nm'],
      ],
    },
    C: { name: 'uhlík', Z: 6, mass: 12.011, color: '#9aa4b1', r: 10, IE: 11.26 },
    N: { name: 'dusík', Z: 7, mass: 14.007, color: '#5b86ff', r: 9, IE: 14.534 },
    Cl: { name: 'chlor', Z: 17, mass: 35.45, color: '#44ec7e', r: 11, IE: 12.968 },
    Pb: { name: 'olovo', Z: 82, mass: 207.2, color: '#7b8496', r: 14, IE: 7.417 },
  };
  KL.ELEMENTS = ELEMENTS;

  // ---------------------------------------------------------------- molekuly
  const gauss = (E, c, w) => Math.exp(-(((E - c) / w) ** 2));
  const MOLECULES = {
    H2: {
      name: 'molekula vodíku', formula: 'H₂', atoms: [['H', -5.5, 0], ['H', 5.5, 0]], D: 4.52, frag: ['H', 'H'],
      photo: { min: 11.2, p: () => 0.5, note: 'pohlcuje až vzdálené UV pod 111 nm' }, eThr: 8.8,
    },
    O2: {
      name: 'molekula kyslíku', formula: 'O₂', atoms: [['O', -6.5, 0], ['O', 6.5, 0]], D: 5.12, frag: ['O', 'O'],
      photo: { min: 5.12, p: (E) => (E >= 7.05 ? 0.9 : 0.25), note: 'UV-C pod 242 nm ji rozštěpí, silně pod 175 nm' }, eThr: 6.0,
    },
    O3: {
      name: 'ozon', formula: 'O₃', atoms: [['O', -10, 4], ['O', 0, -3.5], ['O', 10, 4]], D: 1.05, frag: ['O2', 'O'],
      photo: {
        min: 1.05,
        p: (E) => Math.min(0.97, 0.97 * gauss(E, 4.86, 0.8) + (E > 3.4 && E < 4.1 ? 0.12 : 0) + (E > 1.8 && E < 2.6 ? 0.03 : 0)),
        note: 'Hartleyho pás 200–310 nm (UV-C i UV-B), slabě i viditelné světlo',
      },
      eThr: 2.0,
    },
    Cl2: {
      name: 'molekula chloru', formula: 'Cl₂', atoms: [['Cl', -7, 0], ['Cl', 7, 0]], D: 2.48, frag: ['Cl', 'Cl'],
      photo: { min: 2.48, p: (E) => 0.95 * gauss(E, 3.75, 0.75), note: 'pohlcuje fialovou a blízké UV (max. 330 nm) – proto je žlutozelený' },
      eThr: 3.0,
    },
    HCl: {
      name: 'chlorovodík', formula: 'HCl', atoms: [['Cl', 4, 0], ['H', -10, 0]], D: 4.43, frag: ['H', 'Cl'],
      photo: { min: 5.6, p: () => 0.6, note: 'pohlcuje UV pod 220 nm' }, eThr: 6,
    },
    OH: {
      name: 'hydroxylový radikál', formula: 'OH', atoms: [['O', -3, 0], ['H', 8.5, 0]], D: 4.41, frag: ['O', 'H'], radical: true, eThr: 6,
    },
    H2O: {
      name: 'voda', formula: 'H₂O', atoms: [['O', 0, -2.5], ['H', -8, 5], ['H', 8, 5]], D: 5.1, frag: ['H', 'OH'],
      photo: { min: 6.4, p: () => 0.6, note: 'pohlcuje UV pod 195 nm' }, eThr: 7,
    },
    NaCl: {
      name: 'chlorid sodný (plyn)', formula: 'NaCl', atoms: [['Na', -7, 0], ['Cl', 8, 0]], D: 4.27, frag: ['Na', 'Cl'],
      photo: { min: 4.6, p: () => 0.3, note: 'pohlcuje UV pod 270 nm' }, eThr: 5,
    },
    N2: {
      name: 'molekula dusíku', formula: 'N₂', atoms: [['N', -5.5, 0], ['N', 5.5, 0]], D: 9.76, frag: ['N', 'N'], IE: 15.58,
      ion: 'N2+', note: 'velmi pevná trojná vazba, ionizuje až při 15,6 eV',
    },
    ClO: {
      name: 'oxid chlornatý (radikál)', formula: 'ClO', atoms: [['Cl', -4, 0], ['O', 8.5, 0]], D: 2.75, frag: ['Cl', 'O'], radical: true,
      photo: { min: 3.6, p: () => 0.3 }, eThr: 4,
    },
  };
  KL.MOLECULES = MOLECULES;

  // ---------------------------------------------------------------- reakce
  // dH < 0 = exotermní. Ea = aktivační energie. s = sterický faktor (hra). tag = druh objevu.
  KL.REACTIONS = [
    { a: 'H', b: 'Cl2', p: ['HCl', 'Cl'], dH: -2.0, Ea: 0.08, s: 0.9, tag: 'chain' },
    { a: 'Cl', b: 'H2', p: ['HCl', 'H'], dH: 0.04, Ea: 0.23, s: 0.85, tag: 'chain' },
    { a: 'H', b: 'HCl', p: ['H2', 'Cl'], dH: -0.04, Ea: 0.16, s: 0.15, tag: 'chain' },
    { a: 'H2', b: 'Cl2', p: ['HCl', 'HCl'], dH: -1.92, Ea: 1.7, s: 0.3, tag: 'direct' },
    { a: 'Cl', b: 'Cl', p: ['Cl2'], dH: -2.48, Ea: 0, s: 0.08, tag: 'term' },
    { a: 'H', b: 'H', p: ['H2'], dH: -4.52, Ea: 0, s: 0.08, tag: 'term' },
    { a: 'H', b: 'Cl', p: ['HCl'], dH: -4.47, Ea: 0, s: 0.08, tag: 'term' },
    { a: 'O', b: 'O2', p: ['O3'], dH: -1.05, Ea: 0, s: 0.8, tag: 'ozone' },
    { a: 'O', b: 'O3', p: ['O2', 'O2'], dH: -4.06, Ea: 0.18, s: 0.3, tag: 'ozone-loss' },
    { a: 'O', b: 'O', p: ['O2'], dH: -5.12, Ea: 0, s: 0.1, tag: 'term' },
    { a: 'Cl', b: 'O3', p: ['ClO', 'O2'], dH: -1.68, Ea: 0.02, s: 0.9, tag: 'cl-ozone' },
    { a: 'ClO', b: 'O', p: ['Cl', 'O2'], dH: -2.37, Ea: 0, s: 0.9, tag: 'cl-cycle' },
    { a: 'Na', b: 'Cl2', p: ['NaCl', 'Cl'], dH: -1.79, Ea: 0, s: 1.0, tag: 'harpoon', harpoon: 2.4 },
    { a: 'Na', b: 'Cl', p: ['NaCl'], dH: -4.27, Ea: 0, s: 0.45, tag: 'ionic', harpoon: 1.6 },
    { a: 'H2', b: 'O2', p: ['OH', 'OH'], dH: 0.81, Ea: 2.0, s: 0.5, tag: 'init' },
    { a: 'H', b: 'O2', p: ['OH', 'O'], dH: 0.73, Ea: 0.73, s: 0.8, tag: 'branch' },
    { a: 'O', b: 'H2', p: ['OH', 'H'], dH: 0.08, Ea: 0.4, s: 0.8, tag: 'branch' },
    { a: 'OH', b: 'H2', p: ['H2O', 'H'], dH: -0.65, Ea: 0.22, s: 0.8, tag: 'water' },
    { a: 'OH', b: 'OH', p: ['H2O', 'O'], dH: -0.73, Ea: 0.02, s: 0.3, tag: 'water' },
    { a: 'H', b: 'OH', p: ['H2O'], dH: -5.1, Ea: 0, s: 0.15, tag: 'water' },
  ];

  // ---------------------------------------------------------------- kovy (fotoefekt)
  KL.METALS = {
    Cs: { name: 'cesium', W: 2.14, color: '#d8c178' },
    K: { name: 'draslík', W: 2.29, color: '#c7b7e6' },
    Na: { name: 'sodík', W: 2.36, color: '#d9d2ea' },
    Zn: { name: 'zinek', W: 4.33, color: '#a9b6c6' },
    Cu: { name: 'měď', W: 4.65, color: '#dd8c5c' },
    Pt: { name: 'platina', W: 5.65, color: '#dfe3ea' },
  };

  // spektrální čáry, které nevznikají v atomech z tabulky
  KL.EXTRA_LINES = [
    { lam: 391.44, name: 'N₂⁺ 391,4 nm', sp: 'N2+' },
    { lam: 427.81, name: 'N₂⁺ 427,8 nm', sp: 'N2+' },
    { E: 510998.95, name: 'anihilace 511 keV', sp: 'e⁺e⁻' },
    { E: 74969, name: 'Pb Kα 75,0 keV', sp: 'Pb' },
  ];

  // ---------------------------------------------------------------- registr druhů
  const SP = {};
  KL.SP = SP;
  const PB_K_EDGE = 88004;
  KL.PB_K_EDGE = PB_K_EDGE;

  for (const [key, el] of Object.entries(ELEMENTS)) {
    const levels = (el.levels || [['g', 'základní', 0]]).map((l) => ({
      key: l[0], label: l[1], E: l[2], tau: l[3] || 0, meta: !!(l[4] && l[4].meta), q: (l[4] && l[4].q) || 0,
    }));
    const idx = {};
    levels.forEach((l, i) => (idx[l.key] = i));
    const lines = (el.lines || []).map((ln) => ({
      u: idx[ln[0]], l: idx[ln[1]], lam: ln[2], E: HC / ln[2], A: ln[3], name: ln[4], forbidden: !!(ln[5] && ln[5].forbidden), sp: key,
    }));
    const down = levels.map(() => []);
    const up = levels.map(() => []);
    for (const ln of lines) {
      down[ln.u].push(ln);
      if (!ln.forbidden) up[ln.l].push(ln);
    }
    SP[key] = {
      key, type: 'atom', sym: key, formula: key, name: el.name, Z: el.Z, mass: el.mass, color: el.color, r: el.r,
      IE: el.IE, levels, lines, down, up, recomb: el.recomb, ion: key + '+', radical: ['H', 'O', 'Cl', 'N'].includes(key),
      hasLevels: levels.length > 1,
    };
    SP[key + '+'] = {
      key: key + '+', type: 'ion', sym: key, formula: key + '⁺', name: 'iont ' + el.name + (key === 'H' ? 'u (proton)' : 'u'),
      Z: el.Z, mass: el.mass, color: el.color, r: key === 'H' ? 4 : Math.max(5, el.r * 0.72), IE: el.IE, charge: 1, neutral: key,
    };
  }
  SP['H+'].name = 'proton (H⁺)';

  for (const [key, m] of Object.entries(MOLECULES)) {
    let mass = 0, Z = 0, rmax = 0;
    for (const [e, x, y] of m.atoms) {
      mass += ELEMENTS[e].mass;
      Z += ELEMENTS[e].Z;
      rmax = Math.max(rmax, Math.hypot(x, y) + ELEMENTS[e].r * 0.8);
    }
    SP[key] = Object.assign({ key, type: 'mol', mass, Z, r: rmax, color: ELEMENTS[m.atoms[0][0]].color }, m);
  }
  SP['N2+'] = Object.assign({}, SP.N2, { key: 'N2+', type: 'ion', formula: 'N₂⁺', name: 'iont dusíku N₂⁺', charge: 1, neutral: 'N2', ion: null, IE: 15.58 });

  // poloměr, ve kterém foton „zasáhne“ částici
  for (const s of Object.values(SP)) s.rInt = Math.max(13, s.r + 6);
  // ozon má v Hartleyho pásu obří účinný průřez (~1e-17 cm²) – foton ho zasáhne i z větší dálky
  SP.O3.rInt *= 1.5;

  // rychlé vyhledání reakcí
  KL.REACT_MAP = {};
  for (const r of KL.REACTIONS) {
    (KL.REACT_MAP[r.a + '|' + r.b] = KL.REACT_MAP[r.a + '|' + r.b] || []).push({ r, swap: false });
    if (r.a !== r.b) (KL.REACT_MAP[r.b + '|' + r.a] = KL.REACT_MAP[r.b + '|' + r.a] || []).push({ r, swap: true });
  }

  // ---------------------------------------------------------------- pomocné funkce
  KL.lam = (E) => HC / E; // nm
  KL.energy = (lam) => HC / lam;

  const num = (v, d) => {
    const s = v.toFixed(d);
    return s.replace('-', '−').replace('.', ',');
  };
  KL.num = num;
  KL.sig = (v, n = 3) => {
    if (v === 0) return '0';
    const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(v))));
    return num(v, Math.min(d, 4));
  };
  KL.fmtE = (E) => {
    if (E >= 1e6) return KL.sig(E / 1e6, 3) + ' MeV';
    if (E >= 1e3) return KL.sig(E / 1e3, 3) + ' keV';
    if (E >= 100) return num(E, 0) + ' eV';
    if (E >= 0.01) return num(E, 2) + ' eV';
    return num(E * 1000, 1) + ' meV';
  };
  KL.fmtL = (nm) => {
    if (nm >= 1e6) return KL.sig(nm / 1e6, 3) + ' mm';
    if (nm >= 1000) return KL.sig(nm / 1000, 3) + ' µm';
    if (nm >= 10) return num(nm, 1) + ' nm';
    if (nm >= 1) return num(nm, 2) + ' nm';
    if (nm >= 1e-3) return KL.sig(nm * 1000, 3) + ' pm';
    return KL.sig(nm * 1e6, 3) + ' fm';
  };
  KL.region = (E) => {
    const l = HC / E;
    if (l > 750) return 'infračervené';
    if (l >= 380) return 'viditelné';
    if (l >= 315) return 'UV-A';
    if (l >= 280) return 'UV-B';
    if (l >= 100) return 'UV-C';
    if (l >= 10) return 'extrémní UV';
    if (E < 100e3) return 'rentgenové';
    return 'gama';
  };
  KL.colorName = (nm) => {
    if (nm < 380 || nm > 750) return '';
    if (nm < 450) return 'fialová';
    if (nm < 485) return 'modrá';
    if (nm < 500) return 'azurová';
    if (nm < 565) return 'zelená';
    if (nm < 590) return 'žlutá';
    if (nm < 625) return 'oranžová';
    return 'červená';
  };

  // barva fotonu podle vlnové délky → [r,g,b]
  KL.lamRGB = (nm) => {
    if (nm < 0.01) return [200, 255, 200]; // gama
    if (nm < 10) return [170, 225, 255]; // rentgen
    if (nm < 380) {
      // UV: od fialové k levandulově bílé
      const t = Math.min(1, (380 - nm) / 300);
      return [Math.round(150 + 60 * t), Math.round(90 + 110 * t), 255];
    }
    if (nm > 750) {
      const t = Math.min(1, (nm - 750) / 3000);
      return [Math.round(200 - 90 * t), Math.round(30 - 20 * t), Math.round(40 - 20 * t)];
    }
    let r = 0, g = 0, b = 0;
    if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
    else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
    else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
    else { r = 1; }
    let f = 1;
    if (nm < 420) f = 0.45 + (0.55 * (nm - 380)) / 40;
    else if (nm > 700) f = 0.45 + (0.55 * (750 - nm)) / 50;
    const c = (v) => Math.round(255 * Math.pow(v * f, 0.8));
    return [Math.max(c(r), 40), c(g), c(b)];
  };
  KL.lamCSS = (nm, a = 1) => {
    const [r, g, b] = KL.lamRGB(nm);
    return `rgba(${r},${g},${b},${a})`;
  };

  // všechny pojmenované čáry (pro popisky spektra)
  KL.ALL_LINES = [];
  for (const s of Object.values(SP)) if (s.type === 'atom') for (const ln of s.lines) KL.ALL_LINES.push({ E: ln.E, lam: ln.lam, name: ln.name, sp: s.key });
  for (const x of KL.EXTRA_LINES) KL.ALL_LINES.push({ E: x.E || HC / x.lam, lam: x.lam || HC / x.E, name: x.name, sp: x.sp });
  KL.findLine = (E) => {
    let best = null, bd = 1e9;
    for (const ln of KL.ALL_LINES) {
      const d = Math.abs(ln.E - E) / ln.E;
      if (d < bd) { bd = d; best = ln; }
    }
    return bd < 0.0015 ? best : null;
  };

  // ---------------------------------------------------------------- objevy
  KL.DISCOVERIES = [
    ['absorpce', '⤴', 'Kvantový skok', 'Atom pohltil foton jen proto, že jeho energie přesně odpovídala rozdílu dvou hladin. Foton s jinou energií projde, jako by atom nebyl. Proto má každý plyn své absorpční čáry.'],
    ['emise', '✷', 'Spontánní emise', 'Vybuzený atom se po chvíli sám vrátí níž a vyzáří foton o energii rovné rozdílu hladin. Okamžik ani směr nejde předpovědět – jen pravděpodobnost (doba života).'],
    ['lyman', 'Ⅼ', 'Lymanova série', 'Přechody vodíku na hladinu n = 1 vyzařují ultrafialové fotony (121,6 nm a kratší). Theodore Lyman je objevil v roce 1906.'],
    ['balmer', 'Ⅱ', 'Balmerova série', 'Přechody vodíku na hladinu n = 2 dávají viditelné čáry Hα 656 nm, Hβ 486 nm, Hγ 434 nm, Hδ 410 nm. Johann Balmer pro ně v roce 1885 uhodl vzorec – o 28 let dřív, než ho Bohr vysvětlil.'],
    ['paschen', 'Ⅲ', 'Infračervené série', 'Přechody vodíku na n = 3, 4, 5 (Paschen, Brackett, Pfund) leží v infračervené oblasti – oko je nevidí, teploměr ano.'],
    ['fotoionizace', '⇗', 'Fotoionizace', 'Foton s energií vyšší než ionizační energie elektron z atomu úplně vytrhne. Přebytek energie si elektron odnese jako kinetickou energii: Ek = hf − Ei.'],
    ['rekombinace', '⇘', 'Rekombinace', 'Iont zachytí volný elektron a vyzáří foton o energii Ek + vazebná energie. Takhle se před 380 000 lety vesmír stal průhledným – odtud reliktní záření.'],
    ['srazka', '⚡', 'Excitace srážkou', 'I elektron umí atom vybudit, ale předá jen přesně tolik energie, kolik je mezi hladinami. Franck a Hertz to v roce 1914 změřili na rtuti (Nobelova cena 1925).'],
    ['pruzna', '↺', 'Pružná srážka', 'Elektron s energií pod první excitační hladinou se od atomu jen odrazí a téměř nic neztratí – atom je pro něj tvrdá kulečníková koule.'],
    ['metastabilni', '⌛', 'Metastabilní stav', 'Z některých hladin nevede dovolený zářivý přechod dolů. Atom v nich vydrží tisíce až miliardykrát déle – energii odevzdá až srážkou. Toho využívají lasery.'],
    ['stimulovana', '⇉', 'Stimulovaná emise', 'Foton prolétající kolem vybuzeného atomu ho přiměje vyzářit dvojče: stejná energie, směr i fáze. Einstein ji předpověděl v roce 1917 – je to „SE“ ve slově LASER.'],
    ['prenos', '⇄', 'Rezonanční přenos energie', 'Vybuzený atom může energii předat jinému atomu srážkou, pokud má ten hladinu skoro stejně vysoko. Takhle helium „pumpuje“ neon v laseru He–Ne.'],
    ['fotoefekt', '⊡', 'Fotoelektrický jev', 'Foton vyrazí elektron z kovu, jen když má energii aspoň rovnou výstupní práci. Rozhoduje barva (frekvence), ne jas. Einstein za vysvětlení dostal Nobelovu cenu (1921).'],
    ['prah', '⊘', 'Pod prahem nic', 'Foton s energií pod výstupní prací elektron nevyrazí, i kdyby jich bylo milion. Klasická vlnová teorie tohle vysvětlit neuměla.'],
    ['tepelna', '♨', 'Tepelná excitace', 'Při vysoké teplotě se atomy navzájem vybuzují srážkami a pak svítí svými čarami – sodík žlutě, lithium červeně, draslík fialově. Základ plamenových zkoušek a ohňostrojů.'],
    ['plazma', '☄', 'Tepelná ionizace', 'Při dost vysoké teplotě srážky elektrony z atomů vyrážejí. Vzniká plazma – směs iontů a volných elektronů, ze které je Slunce.'],
    ['zakazana', '◎', 'Zakázaná čára', 'Zelená 557,7 nm a červená 630,0 nm kyslíku vznikají z hladin, které žijí desetiny sekundy až minuty. V hustém vzduchu je srážky zhasnou dřív – proto je polární záře vysoko v řídké atmosféře.'],
    ['zhaseni', '✕', 'Srážkové zhášení', 'Vybuzený atom předal energii molekule při srážce, místo aby vyzářil foton. Čím hustší plyn, tím častěji.'],
    ['fotodisociace', '✂', 'Fotodisociace', 'Foton s dostatečnou energií rozštěpí molekulu na atomy (často radikály). Přebytek energie se změní v pohyb úlomků.'],
    ['retez', '⛓', 'Řetězová reakce', 'Radikál zreaguje, vznikne produkt a nový radikál, který pokračuje. Jeden foton tak může spustit tisíce reakcí – směs H₂ + Cl₂ na světle vybuchne.'],
    ['vetveni', '⑂', 'Větvení řetězce', 'H + O₂ → OH + O: z jednoho radikálu vzniknou dva. Počet radikálů roste geometricky – to je podstata výbuchu.'],
    ['ozon', 'O₃', 'Vznik ozonu', 'Atom kyslíku (z rozštěpení O₂ UV zářením) se spojí s O₂ na ozon O₃ – Chapmanův cyklus, který ve stratosféře běží celý den.'],
    ['stit', '⛨', 'Ozonový štít', 'Ozon pohltí UV foton a rozpadne se na O₂ + O – ty se brzy znovu spojí. Ozon se tedy nespotřebuje, jen mění nebezpečné UV na teplo.'],
    ['katalyza', '♻', 'Chlor ničí ozon', 'Cl + O₃ → ClO + O₂ a ClO + O → Cl + O₂: atom chloru vyjde z cyklu nezměněný a může zničit desítky tisíc molekul ozonu. Proto Montrealský protokol (1987) zakázal freony.'],
    ['harpuna', '⇢', 'Harpunový mechanismus', 'Sodík „hodí“ svůj elektron na molekulu Cl₂ už z velké vzdálenosti a vzniklé ionty se k sobě přitáhnou. Reakce proto proběhne mnohem snáz, než by odpovídalo velikosti molekul.'],
    ['voda', 'H₂O', 'Vznik vody', 'OH + H₂ → H₂O + H. Hoření vodíku je řetězová reakce radikálů H, O a OH – a uvolní 2,5 eV na každou molekulu vody.'],
    ['compton', '↯', 'Comptonův rozptyl', 'Rentgenový nebo gama foton se srazí s elektronem jako kulečníková koule a ztratí část energie: Δλ = λC (1 − cos θ), kde λC = 2,43 pm. Důkaz, že foton nese hybnost (Compton, 1923).'],
    ['anihilace', '✺', 'Anihilace', 'Elektron a pozitron se navzájem zničí a jejich hmotnost se změní ve dva fotony po 511 keV letící opačným směrem (E = mc²). Na tom stojí PET.'],
    ['par', '⚭', 'Tvorba páru', 'Foton gama s energií nad 1,022 MeV se u těžkého jádra může změnit v elektron a pozitron. Světlo se mění v hmotu – Anderson tak v roce 1932 objevil antihmotu.'],
    ['lorentz', '↻', 'Lorentzova síla', 'Magnetické pole stáčí nabité částice do kruhu, náboje opačných znamének na opačné strany. Pomalejší a lehčí částice zatáčejí ostřeji. Fotony a neutrální atomy letí rovně.'],
    ['xrf', '✦', 'Rentgenová fluorescence', 'Foton vyrazil elektron z nejvnitřnější slupky olova. Mezeru zaplní elektron z vyšší slupky a vyzáří charakteristický rentgenový foton Kα 75 keV – otisk prvku.'],
    ['rozklad', '♨', 'Tepelný rozklad', 'Při dost prudké srážce se molekula rozpadne. Slabé vazby (O₃, Cl₂) praskají dřív než pevné (N₂).'],
    ['rezonance', '◉', 'Rezonanční fluorescence', 'Atom pohltí foton a hned vyzáří stejný, jen do jiného směru. Sodíková pára osvícená žlutým světlem proto září do všech stran.'],
  ].map(([key, icon, title, text]) => ({ key, icon, title, text }));
})();
