/* Orbitárium – aplikace: výběr prvku a orbitalů, kamera, přechody, panely. */
(function () {
  'use strict';
  const P = window.Prvky, F = window.Fyzika, OR = window.OrbRenderer;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const LZ = 'spdf';
  const fmt = (x, d) => x.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d });
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const sup = (n) => String(n).split('').map((c) => SUP[c]).join('');
  const ease = (t) => t * t * (3 - 2 * t);

  const VYSVETLENI = {
    24: 'Místo 3d⁴ 4s² má chrom 3d⁵ 4s¹ – polozaplněná podslupka d je energeticky výhodnější.',
    29: 'Místo 3d⁹ 4s² má měď 3d¹⁰ 4s¹ – zcela zaplněná podslupka d je stabilnější.',
    41: 'Energie 4d a 5s jsou si velmi blízko, takže jeden elektron 5s přechází do 4d.',
    42: 'Polozaplněná 4d⁵ s jedním elektronem v 5s – stejně jako u chromu.',
    44: 'Energie 4d a 5s jsou si velmi blízko, jeden elektron 5s přechází do 4d.',
    45: 'Energie 4d a 5s jsou si velmi blízko, jeden elektron 5s přechází do 4d.',
    46: 'Palladium má zcela zaplněnou 4d¹⁰ a úplně prázdnou 5s – jako jediný prvek.',
    47: 'Zcela zaplněná 4d¹⁰ a jediný elektron v 5s – stejně jako měď.',
    57: 'Elektron jde do 5d místo do 4f – orbitaly 4f jsou u lanthanu ještě energeticky výš.',
    58: 'Jeden elektron v 4f a jeden v 5d – energie obou podslupek jsou téměř stejné.',
    64: 'Polozaplněná 4f⁷ se zachová a další elektron jde do 5d.',
    78: 'Blízké energie 5d a 6s (a relativistické efekty) vedou ke konfiguraci 5d⁹ 6s¹.',
    79: 'Zcela zaplněná 5d¹⁰ a jeden elektron v 6s – jako měď a stříbro.',
    89: 'Elektron jde do 6d místo do 5f – orbitaly 5f jsou na začátku aktinoidů ještě výš.',
    90: 'Oba elektrony jdou do 6d místo do 5f – 5f orbitaly jsou u thoria ještě výš.',
    91: 'Energie 5f a 6d jsou blízko, jeden elektron zůstává v 6d.',
    92: 'Energie 5f a 6d jsou blízko, jeden elektron zůstává v 6d.',
    93: 'Energie 5f a 6d jsou blízko, jeden elektron zůstává v 6d.',
    96: 'Polozaplněná 5f⁷ se zachová a další elektron jde do 6d (jako u gadolinia).',
    103: 'Relativistické efekty stabilizují 7p, takže poslední elektron jde do 7p místo do 6d.',
  };

  const POPIS = {
    0: 'Kulově symetrický orbital – ze všech směrů vypadá stejně.',
    3: 'Dva laloky podél osy x s opačnou fází, oddělené uzlovou rovinou yz.',
    1: 'Dva laloky podél osy y s opačnou fází, oddělené uzlovou rovinou xz.',
    2: 'Dva laloky podél osy z s opačnou fází, oddělené uzlovou rovinou xy.',
    4: 'Čtyři laloky v rovině xy, mířící mezi osy x a y.',
    7: 'Čtyři laloky v rovině xz, mířící mezi osy x a z.',
    5: 'Čtyři laloky v rovině yz, mířící mezi osy y a z.',
    8: 'Čtyři laloky v rovině xy, mířící přímo podél os x a y.',
    6: 'Dva laloky podél osy z a kolem středu prstenec (torus) s opačnou fází.',
    12: 'Dva laloky podél osy z a dva prstence kolem ní; fáze se střídají.',
    13: 'Šest laloků ležících v rovině xz.',
    11: 'Šest laloků ležících v rovině yz.',
    10: 'Osm laloků mířících do všech osmi oktantů, mezi všechny tři osy.',
    14: 'Osm laloků nad a pod rovinou xy, ve směrech os x a y.',
    15: 'Šest laloků v rovině xy, po 60°; dva z nich leží na ose x.',
    9: 'Šest laloků v rovině xy, po 60°; dva z nich leží na ose y.',
  };

  /* ---------------- stav ---------------- */
  const S = {
    Z: 26,
    vyber: { typ: 'orbitaly', orbs: [{ n: 3, l: 2, code: 6 }] },
    auto: true,
    rezim: 1,
    podil: 0.9,

    pocet: 60000,
    velikost: 1,
    rez: 0,
    sklo: false,
    osy: true,
    rotace: true,
    faze: true,
    pevne: false,
    pevneR: 0,
    soucet: false,
    lab: false,
    hraje: false,
    multi: false,
    tabulka: true,
    zobr: {
      orbitaly: { velicina: 'rho', jadro: false, rozsah: 3, jas: 1 },
      atom: { velicina: 'r2rho', jadro: true, rozsah: 1.5, jas: 1 },
    },
  };
  try {
    const ul = JSON.parse(localStorage.getItem('orbitarium') || '{}');
    ['rezim', 'podil', 'pocet', 'velikost', 'rez', 'sklo', 'osy', 'rotace', 'faze', 'tabulka'].forEach((k) => { if (k in ul) S[k] = ul[k]; });
    if (ul.zobr) for (const t of ['orbitaly', 'atom']) Object.assign(S.zobr[t], ul.zobr[t] || {});
  } catch (e) { /* nic */ }
  if (window.matchMedia('(max-width: 900px)').matches && S.pocet > 80000) S.pocet = 60000;
  const uloz = () => {
    try {
      const o = {};
      ['rezim', 'podil', 'pocet', 'velikost', 'rez', 'sklo', 'osy', 'rotace', 'faze', 'tabulka', 'zobr'].forEach((k) => { o[k] = S[k]; });
      localStorage.setItem('orbitarium', JSON.stringify(o));
    } catch (e) { /* nic */ }
  };

  /** Háčky pro přednášky (prednasky.js). */
  const API = { davka: false, cekaPrestav: false, drz: false, lecH: 0, klavesa: null, rScene: 1, mocnina: 1 };
  const prvek = () => P.PRVKY[S.Z - 1];
  const nmaxPrvku = (p) => p.konf.podslupky.reduce((a, s) => Math.max(a, s.n), 1);
  const orbDef = (l, code) => P.ORBITALY[l].find((o) => o.code === code);
  const orbKlic = (o) => o.n + LZ[o.l] + orbDef(o.l, o.code).id.slice(1);
  const orbHtml = (o) => o.n + orbDef(o.l, o.code).html;
  const orbText = (o) => o.n + LZ[o.l] + (o.l ? orbDef(o.l, o.code).label.replace(/^/, '') : '');

  /** Obsazení konkrétního orbitalu podle Hundova pravidla. */
  function obsazeni(p, n, l, code) {
    const e = p.konf.obs[P.klic(n, l)] || 0;
    const h = P.hund(l, e);
    const i = P.ORBITALY[l].findIndex((o) => o.code === code);
    return h[i] || 0;
  }

  /** Výchozí („valenční“) orbital prvku: poslední zaplňovaná podslupka. */
  function valencni(p) {
    let nl = [1, 0];
    for (const [n, l] of P.MADELUNG) if ((p.konf.obs[P.klic(n, l)] || 0) > 0) nl = [n, l];
    const [n, l] = nl;
    const pref = { 0: [0], 1: [2, 3, 1], 2: [6, 8, 4, 7, 5], 3: [12, 13, 11, 10, 14, 15, 9] }[l];
    const code = pref.find((c) => obsazeni(p, n, l, c) > 0);
    return { n, l, code: code === undefined ? pref[0] : code };
  }

  /** Podslupka a orbital elektronu, který přibyl oproti předchozímu prvku. */
  function posledniElektron(p) {
    const pred = p.Z > 1 ? P.PRVKY[p.Z - 2].konf.obs : {};
    let best = null;
    for (const [n, l] of P.MADELUNG) {
      const k = P.klic(n, l);
      const d = (p.konf.obs[k] || 0) - (pred[k] || 0);
      if (d > 0 && (!best || d >= best.d)) best = { n, l, d };
    }
    const { n, l } = best;
    const e = p.konf.obs[P.klic(n, l)];
    const m = 2 * l + 1;
    const orb = P.ORBITALY[l][(e - 1) % m];
    return { n, l, code: orb.code, e, spin: e <= m ? '↑' : '↓' };
  }
  const rezimEf = () => (S.lab ? S.rezim : 2);
  const pocetEf = () => (S.lab ? S.pocet : (window.matchMedia('(max-width: 900px)').matches ? 50000 : 90000));

  /* ---------------- renderer ---------------- */
  const canvas = $('#gl');
  let R = null;
  try { R = new OR.Renderer(canvas); } catch (e) {
    console.error(e);
    $('#nogl').hidden = false;
  }

  // dist = základní vzdálenost podle volné plochy × zoom uživatele
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    $('#nogl').hidden = false;
    $('#nogl p').textContent = 'Grafický kontext byl ztracen, obnovuji…';
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  const cam = { yaw: 0.52, pitch: 0.36, dist: 4, zoom: 1, fov: 0.62, shiftY: 0, vidno: 1 };
  const VYCHOZI_CAM = { yaw: 0.52, pitch: 0.36, zoom: 1 };
  function zakladniVzdalenost() {
    // aby se koule scény (poloměr 1) vešla do viditelné části nad tabulkou
    const asp = cssW / Math.max(1, cssH);
    const t = Math.tan(cam.fov / 2);
    const k = cssW < 600 ? 1.22 : 1.08;
    const vyska = k / (t * Math.max(0.3, cam.vidno));
    const sirka = k / (t * Math.min(asp, 4));
    return Math.max(vyska, sirka, 2.2);
  }
  const scena = { cur: null, prev: null, t: 1 };
  let akum = 0;
  let dirty = true;
  const invalidate = () => { akum = 0; dirty = true; };

  function fyzVyber() {
    const p = prvek();
    if (S.vyber.typ === 'atom') {
      return {
        typ: 'atom',
        podslupky: p.konf.podslupky.map((s) => Object.assign({}, s, { Zeff: P.slaterZeff(p.Z, p.konf.obs, s.n, s.l) })),
      };
    }
    return {
      typ: 'orbitaly',
      orbs: S.vyber.orbs.map((o) => Object.assign({}, o, { Zeff: P.efektivniNaboj(p.Z, p.konf, o.n, o.l) })),
    };
  }

  function prestav(okamzite) {
    if (API.davka) { API.cekaPrestav = true; return; }
    const f = fyzVyber();
    const zobr = S.zobr[f.typ];
    const volby = { velicina: zobr.velicina, faze: S.faze };
    if (!S.lab && f.typ === 'orbitaly') volby.barvy = F.BARVA_L[f.orbs[0].l];
    const sada = f.typ === 'atom' ? F.sadaAtomu(f.podslupky, volby) : F.sadaOrbitalu(f.orbs, volby);
    const mocnina = zobr.jadro ? 2 : 1;
    let rScene = sada.rScene;
    if (S.pevne) { if (!S.pevneR) S.pevneR = rScene; rScene = S.pevneR; }
    // skupiny pro izoplochu: jednotlivé orbitaly zvlášť (sjednocení ploch), nebo vše dohromady
    const zvlast = f.typ === 'orbitaly' && f.orbs.length > 1 && !S.soucet;
    const skupiny = zvlast ? sada.komponenty.map((c, i) => ({ komp: [i], rozd: null, iso: 1 })) : [{ komp: sada.komponenty.map((c, i) => i), rozd: null, iso: 1 }];
    const novy = { sada, rScene, mocnina, fyz: f, skupiny, body: false, banka: 0 };
    if (!scena.cur || okamzite) {
      novy.banka = scena.cur ? 1 - scena.cur.banka : 0;
      scena.prev = null; scena.cur = novy; scena.t = 1;
    } else if (scena.t < 0.5 && scena.prev) {
      novy.banka = scena.cur.banka;
      scena.cur = novy;
    } else {
      novy.banka = 1 - scena.cur.banka;
      scena.prev = scena.cur; scena.cur = novy; scena.t = 0;
    }
    if (R) R.nahrajBanku(novy.banka, sada);
    zajisti(novy);
    invalidate();
  }

  function zajisti(set) {
    if (!set) return;
    if (rezimEf() === 1) {
      set.skupiny.forEach((g) => {
        if (!g.rozd) {
          const pod = { radky: set.sada.radky, komponenty: g.komp.map((i) => set.sada.komponenty[i]) };
          g.rozd = F.rozdeleniHodnot(pod, set.rScene, set.mocnina, set.skupiny.length > 1 ? 44 : 56);
        }
      });
    }
    set.skupiny.forEach((g) => { if (g.rozd) g.iso = F.prahPro(g.rozd, S.podil); });
    if (rezimEf() === 2 && !set.body && R) {
      R.nahrajBody(set.banka, F.generujBody(zdrojeBodu(set), pocetEf(), set.rScene, set.mocnina, 7 + S.Z));
      set.body = true;
    }
  }

  function zdrojeBodu(set) {
    const f = set.fyz;
    if (f.typ === 'orbitaly') {
      return f.orbs.map((o, i) => {
        const k = set.sada.komponenty[i];
        return { n: o.n, l: o.l, Zeff: o.Zeff, code: o.code, vaha: 1, colA: k.colA, colB: k.colB };
      });
    }
    const out = [];
    f.podslupky.forEach((p) => {
      const h = P.hund(p.l, p.e);
      const barva = F.BARVA_SLUPKY[p.n - 1];
      P.ORBITALY[p.l].forEach((o, i) => {
        if (h[i] > 0) out.push({ n: p.n, l: p.l, Zeff: p.Zeff, code: o.code, vaha: h[i], colA: barva, colB: barva });
      });
    });
    return out;
  }

  function stavSnimku() {
    const e = ease(scena.t);
    const komp = [];
    const add = (set, w) => {
      if (!set || w <= 0.002) return;
      const off = set.banka * OR.BANKA;
      set.skupiny.forEach((g, gi) => {
        for (const i of g.komp) {
          const c = set.sada.komponenty[i];
          komp.push({ row: c.row + off, rmax: c.rmax, ang: c.ang, amp: c.amp * Math.sqrt(w), colA: c.colA, colB: c.colB, grp: set.banka * 100 + gi, invIso: 1 / g.iso });
        }
      });
    };
    const a = scena.prev, b = scena.cur;
    add(a, 1 - e); add(b, e);
    const lerpLog = (x, y) => Math.exp(Math.log(x) * (1 - e) + Math.log(y) * e);
    const rScene = a ? lerpLog(a.rScene, b.rScene) : b.rScene;
    const mocnina = a ? a.mocnina * (1 - e) + b.mocnina * e : b.mocnina;
    return { komp, rScene, mocnina, e };
  }

  /* ---------------- velikost plátna ---------------- */
  let dpr = 1, cssW = 1, cssH = 1;
  function resize() {
    const r = $('#stage').getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    aktualizujDock();
    invalidate();
  }
  new ResizeObserver(resize).observe($('#stage'));

  /* ---------------- ovládání kamery ---------------- */
  const ptrs = new Map();
  let vel = { yaw: 0, pitch: 0 };
  let posledniInterakce = -1e9;
  let pinch0 = 0, dist0 = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.classList.add('drag');
    vel = { yaw: 0, pitch: 0 };
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = cam.zoom;
    }
    posledniInterakce = performance.now();
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) {
      const k = 0.0085;
      cam.yaw -= dx * k;
      cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch + dy * k));
      vel = { yaw: -dx * k, pitch: dy * k };
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0 > 0) cam.zoom = Math.max(0.3, Math.min(2.6, dist0 * pinch0 / d));
    }
    posledniInterakce = performance.now();
    invalidate();
  });
  const konecTahu = (e) => {
    ptrs.delete(e.pointerId);
    if (!ptrs.size) canvas.classList.remove('drag');
    posledniInterakce = performance.now();
  };
  canvas.addEventListener('pointerup', konecTahu);
  canvas.addEventListener('pointercancel', konecTahu);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.zoom = Math.max(0.3, Math.min(2.6, cam.zoom * Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0012))));
    posledniInterakce = performance.now();
    invalidate();
  }, { passive: false });
  canvas.addEventListener('dblclick', () => resetKamery());
  let resetAnim = null;
  function resetKamery() {
    const z = { yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom };
    // nejkratší cesta v úhlu
    let cil = VYCHOZI_CAM.yaw;
    while (cil - z.yaw > Math.PI) cil -= 2 * Math.PI;
    while (z.yaw - cil > Math.PI) cil += 2 * Math.PI;
    resetAnim = { t: 0, z, k: { yaw: cil, pitch: VYCHOZI_CAM.pitch, zoom: VYCHOZI_CAM.zoom } };
    vel = { yaw: 0, pitch: 0 };
  }

  /* ---------------- smyčka ---------------- */
  let skala = 0.6;
  let ema = 16;
  let posl = performance.now();
  let pocitadlo = 0;
  let shiftCil = 0, vidnoCil = 1;
  let dalsiKrok = 0;
  function smycka(now) {
    const dt = Math.min(0.1, (now - posl) / 1000);
    const frameMs = now - posl;
    posl = now;
    let pohyb = ptrs.size > 0;

    if (!ptrs.size && (Math.abs(vel.yaw) > 1e-4 || Math.abs(vel.pitch) > 1e-4)) {
      cam.yaw += vel.yaw; cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch + vel.pitch));
      const k = Math.pow(0.9, dt * 60);
      vel.yaw *= k; vel.pitch *= k;
      pohyb = true;
    }
    if (resetAnim) {
      resetAnim.t = Math.min(1, resetAnim.t + dt / 0.6);
      const e = ease(resetAnim.t);
      for (const k of ['yaw', 'pitch', 'zoom']) cam[k] = resetAnim.z[k] + (resetAnim.k[k] - resetAnim.z[k]) * e;
      if (resetAnim.t >= 1) resetAnim = null;
      pohyb = true;
    }
    if ((S.rotace || !S.lab) && !API.drz && !ptrs.size && now - posledniInterakce > 3500) {
      cam.yaw += dt * (S.lab ? 0.16 : 0.22);
      pohyb = true;
    }
    if (Math.abs(cam.shiftY - shiftCil) > 1e-4 || Math.abs(cam.vidno - vidnoCil) > 1e-4) {
      const k = Math.min(1, dt * 7);
      cam.shiftY += (shiftCil - cam.shiftY) * k;
      cam.vidno += (vidnoCil - cam.vidno) * k;
      if (Math.abs(cam.shiftY - shiftCil) < 1e-3) cam.shiftY = shiftCil;
      if (Math.abs(cam.vidno - vidnoCil) < 1e-3) cam.vidno = vidnoCil;
      pohyb = true;
    }
    cam.dist = zakladniVzdalenost() * cam.zoom;
    if (scena.t < 1) {
      scena.t = Math.min(1, scena.t + dt / 0.75);
      if (scena.t >= 1) scena.prev = null;
      pohyb = true;
    }

    if (!S.lab) {
      if (S.hraje && now >= dalsiKrok) { krok(1); dalsiKrok = now + 2100; }
      pohyb = true; // třpytící se body se kreslí pořád
    }
    if (pohyb) akum = 0;
    const AKUM = S.rezim === 0 ? 48 : 24;
    const potreba = R && scena.cur && (pohyb || dirty || (rezimEf() !== 2 && akum < AKUM));
    if (potreba) {
      // dynamické rozlišení: v pohybu podle výkonu, v klidu plné (omezené počtem pixelů)
      if (pohyb) {
        ema = ema * 0.85 + frameMs * 0.15;
        if (++pocitadlo % 8 === 0) {
          if (ema > 26) skala = Math.max(0.28, skala * 0.88);
          else if (ema < 17.5) skala = Math.min(1, skala * 1.06);
        }
      }
      const W = canvas.width, H = canvas.height;
      const sk = pohyb ? skala : Math.min(1, Math.sqrt(2.6e6 / (W * H)));
      const st = stavSnimku();
      API.rScene = st.rScene; API.mocnina = st.mocnina;
      const zb = S.zobr[S.vyber.typ];
      const atomovy = S.vyber.typ === 'atom';
      const yaw = cam.yaw;
      const f = [Math.cos(yaw), Math.sin(yaw)];
      const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
      const res = R.vykresli({
        cam, dpr,
        komponenty: st.komp, rScene: st.rScene, mocnina: st.mocnina,
        rezim: rezimEf(),
        tema: S.lab ? OR.TEMA_LAB : OR.TEMA_NOC,
        cas: now / 1000, trpyt: S.lab ? 0 : 1, jadro: S.lab ? 0 : 1,
        gain: (atomovy ? 2.6 : 5) * zb.jas, range: zb.rozsah, expozice: 1.3,
        absorb: atomovy ? 0.25 : 0.6, hot: atomovy ? 0.2 : 0.3, lit: atomovy ? 0 : 1,
        rez: S.lab ? S.rez : 0, cutA: rot(f, Math.PI / 4), cutB: rot(f, -Math.PI / 4),
        sklo: S.sklo, osy: S.lab && S.osy,
        skala: sk, akumulace: akum,
        steps: S.rezim === 0 ? (pohyb ? 140 : 190) : (pohyb ? 170 : 240),
        // body obou sad se při přechodu plynule přeškálují – je vidět, jak orbital roste nebo se zmenšuje
        body: [{ i: scena.cur.banka, alpha: st.e, scale: scena.cur.rScene / st.rScene }].concat(scena.prev ? [{ i: scena.prev.banka, alpha: 1 - st.e, scale: scena.prev.rScene / st.rScene }] : []),
        velikostBodu: S.lab ? S.velikost * Math.pow(60000 / S.pocet, 0.25) * (cssW < 600 ? 1.25 : 1) : 0.85 * (cssW < 600 ? 1.3 : 1),
        jasBodu: S.lab ? 0.3 * Math.sqrt(60000 / S.pocet) * (atomovy ? 0.7 : 1 / Math.sqrt(S.vyber.orbs.length)) : 0.075 * Math.sqrt(90000 / pocetEf()),
      });
      if (!S.lab) kresliFx(now);
      if (res.akumulovano) akum = res.reset ? 1 : akum + 1;
      dirty = false;
      aktualizujPopisky(st);
    }
    requestAnimationFrame(smycka);
  }

  /* ---------------- popisky os, měřítko ---------------- */
  const labs = $$('#labels b');
  function aktualizujPopisky(st) {
    const tips = [[1.5, 0, 0], [0, 1.5, 0], [0, 0, 1.5]];
    labs.forEach((el, i) => {
      const p = S.osy ? R.promitni(tips[i], cssW, cssH) : null;
      if (!p) { el.style.display = 'none'; return; }
      el.style.display = '';
      el.style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -50%)`;
    });
    // měřítko v pikometrech (jen v lineárním zobrazení)
    const sb = $('#scalebar');
    if (st.mocnina > 1.02) { sb.style.opacity = 0; return; }
    const o = R.promitni([0, 0, 0], cssW, cssH);
    const K = R.posledniKamera;
    const q = R.promitni(K.camR, cssW, cssH);
    if (!o || !q) return;
    const pxNaJednotku = Math.hypot(q[0] - o[0], q[1] - o[1]);
    const pmNaJednotku = st.rScene * F.A0_PM;
    const pxNaPm = pxNaJednotku / pmNaJednotku;
    const cil = 110 / pxNaPm;
    const exp = Math.pow(10, Math.floor(Math.log10(cil)));
    let L = exp;
    for (const m of [1, 2, 5, 10]) if (m * exp <= cil * 1.3) L = m * exp;
    sb.style.opacity = 1;
    $('i', sb).style.width = (L * pxNaPm).toFixed(1) + 'px';
    $('span', sb).textContent = (L >= 1 ? fmt(L, 0) : fmt(L, L >= 0.1 ? 1 : 2)) + ' pm';
  }

  /* ---------------- periodická tabulka ---------------- */
  const ptable = $('#ptable');
  function postavTabulku() {
    const frag = document.createDocumentFragment();
    const key = document.createElement('div');
    key.className = 'ptkey';
    key.innerHTML = '<span><i style="background:var(--b-s)"></i>blok s</span><span><i style="background:var(--b-p)"></i>blok p</span>' +
      '<span><i style="background:var(--b-d)"></i>blok d</span><span><i style="background:var(--b-f)"></i>blok f</span>' +
      '<span class="k-hint">Blok určuje, do které podslupky přibývá poslední elektron.</span>';
    frag.appendChild(key);
    for (const p of P.PRVKY) {
      const b = document.createElement('button');
      b.className = 'cell';
      b.dataset.z = p.Z;
      b.dataset.b = p.blok;
      b.style.gridRow = p.poloha.r;
      b.style.gridColumn = p.poloha.s;
      b.innerHTML = `<span class="zz">${p.Z}</span><span class="ss">${p.sym}</span><span class="bar"></span>`;
      b.setAttribute('aria-label', `${p.nazev}, ${p.Z}`);
      frag.appendChild(b);
    }
    for (const [r, t] of [[9, 'lanthanoidy'], [10, 'aktinoidy']]) {
      const d = document.createElement('div');
      d.className = 'ptlabel';
      d.style.gridRow = r; d.style.gridColumn = '1 / 4';
      d.textContent = t;
      frag.appendChild(d);
    }
    ptable.appendChild(frag);
    ptable.addEventListener('click', (e) => {
      const c = e.target.closest('.cell');
      if (c) vyberPrvek(+c.dataset.z);
    });
    const tip = $('#tip');
    ptable.addEventListener('pointerover', (e) => {
      const c = e.target.closest('.cell');
      if (!c || e.pointerType === 'touch') return;
      const p = P.PRVKY[c.dataset.z - 1];
      tip.innerHTML = `<b>${p.nazev}</b> &nbsp;${p.Z}<div class="m">${konfText(p)}</div>`;
      const r = c.getBoundingClientRect();
      tip.classList.add('on');
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.max(8, Math.min(window.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2)) + 'px';
      tip.style.top = Math.max(8, r.top - th - 8) + 'px';
    });
    ptable.addEventListener('pointerout', (e) => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.cell')) tip.classList.remove('on'); });
  }

  function konfText(p) {
    const k = P.kratkyZapis(p.Z, p.konf);
    return (k.jadro ? '[' + k.jadro + '] ' : '') + k.podslupky.map((s) => s.n + LZ[s.l] + sup(s.e)).join(' ');
  }
  function konfHtml(p) {
    const k = P.kratkyZapis(p.Z, p.konf);
    return (k.jadro ? `<span class="core">[${k.jadro}]</span> ` : '') + k.podslupky.map((s) => `${s.n}${LZ[s.l]}<sup>${s.e}</sup>`).join(' ');
  }

  /* tabulka uvnitř scény (desktop) nebo v panelu (mobil) */
  const mq = window.matchMedia('(max-width: 900px)');
  function umistiDock() {
    const dock = $('#dock');
    if (mq.matches) $('#prvekCard').after(dock);
    else $('#stage').appendChild(dock);
    aktualizujDock();
  }
  mq.addEventListener('change', umistiDock);
  function aktualizujDock() {
    if (!S.lab) {
      requestAnimationFrame(() => {
        const st = $('#stage').getBoundingClientRect();
        const yt = $('#jedn .j-top').getBoundingClientRect().bottom - st.top;
        const yb = $('#jedn .j-bottom').getBoundingClientRect().top - st.top;
        const H = Math.max(1, st.height);
        vidnoCil = Math.max(0.2, (yb - yt) / H);
        shiftCil = 1 - (yt + yb) / H;
      });
      return;
    }
    const dock = $('#dock');
    dock.classList.toggle('collapsed', !S.tabulka);
    $('#toggleLab').textContent = S.tabulka ? 'Skrýt tabulku' : 'Tabulka prvků';
    if (mq.matches) {
      $('#stage').style.setProperty('--dock-h', '0px');
      const k = API.lecH / Math.max(1, $('#stage').getBoundingClientRect().height);
      shiftCil = k; vidnoCil = 1 - k;
      return;
    }
    // výška tabulky podle šířky scény
    const st = $('#stage').getBoundingClientRect();
    const cellW = (st.width - 24 - 24 - 17 * 3) / 18;
    const cellH = Math.max(24, Math.min(36, cellW * 0.74, (st.height * 0.36 - 60) / 9.4));
    ptable.style.setProperty('--cell-h', cellH.toFixed(1) + 'px');
    requestAnimationFrame(() => {
      const h = S.tabulka ? dock.querySelector('.dock-head').offsetHeight + ptable.scrollHeight : dock.querySelector('.dock-head').offsetHeight;
      $('#stage').style.setProperty('--dock-h', (h + 12) + 'px');
      // posunout atom nahoru, aby nebyl schovaný za tabulkou, a zmenšit ho do volné plochy
      const kryto = (h + 12 + API.lecH) / Math.max(1, st.height);
      shiftCil = kryto;
      vidnoCil = 1 - kryto;
    });
  }

  /* ---------------- vyhledávání ---------------- */
  const bezDiakritiky = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function najdi(q) {
    q = q.trim();
    if (!q) return [];
    if (/^\d+$/.test(q)) { const z = +q; return z >= 1 && z <= 118 ? [P.PRVKY[z - 1]] : []; }
    const nq = bezDiakritiky(q);
    const presne = P.PRVKY.filter((p) => p.sym.toLowerCase() === nq);
    const zac = P.PRVKY.filter((p) => !presne.includes(p) && (bezDiakritiky(p.nazev).startsWith(nq) || p.sym.toLowerCase().startsWith(nq)));
    const obs = P.PRVKY.filter((p) => !presne.includes(p) && !zac.includes(p) && bezDiakritiky(p.nazev).includes(nq));
    return presne.concat(zac, obs);
  }
  const hledat = $('#hledat');
  hledat.addEventListener('input', () => {
    const m = najdi(hledat.value);
    const set = new Set(m.map((p) => p.Z));
    $$('.cell', ptable).forEach((c) => c.classList.toggle('dim', hledat.value.trim() !== '' && !set.has(+c.dataset.z)));
  });
  hledat.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const m = najdi(hledat.value);
      if (m.length) { vyberPrvek(m[0].Z); hledat.value = ''; hledat.dispatchEvent(new Event('input')); hledat.blur(); }
    } else if (e.key === 'Escape') { hledat.value = ''; hledat.dispatchEvent(new Event('input')); hledat.blur(); }
    e.stopPropagation();
  });

  /* ---------------- výběr ---------------- */
  function vyberPrvek(Z, bezHistorie) {
    Z = Math.max(1, Math.min(118, Z));
    const p = P.PRVKY[Z - 1];
    S.Z = Z;
    if (!S.lab) {
      const o = posledniElektron(p);
      S.vyber = { typ: 'orbitaly', orbs: [{ n: o.n, l: o.l, code: o.code }] };
      S.auto = true;
    } else if (S.vyber.typ === 'orbitaly') {
      const nmax = nmaxPrvku(p);
      const platne = !S.auto && S.vyber.orbs.every((o) => o.n <= nmax || S.volny);
      if (!platne) { S.vyber = { typ: 'orbitaly', orbs: [valencni(p)] }; S.auto = true; S.volny = false; }
    }
    prestav();
    vykresliUI();
    if (!bezHistorie) zapisHash();
  }

  function vyberOrbitaly(orbs, opts) {
    opts = opts || {};
    S.vyber = { typ: 'orbitaly', orbs };
    S.auto = !!opts.auto;
    S.volny = !!opts.volny;
    prestav();
    vykresliUI();
    zapisHash();
  }
  function vyberAtom() {
    S.vyber = { typ: 'atom' };
    prestav();
    vykresliUI();
    zapisHash();
  }

  /** Všechny orbitaly zobrazené v diagramu (pro šipky ↑ ↓). */
  function seznamOrbitalu(p) {
    const out = [];
    const nmax = nmaxPrvku(p);
    for (let n = 1; n <= nmax; n++) for (let l = 0; l < Math.min(n, 4); l++) for (const o of P.ORBITALY[l]) out.push({ n, l, code: o.code });
    return out;
  }
  function posunOrbital(d) {
    const p = prvek();
    const sez = seznamOrbitalu(p);
    let i = -1;
    if (S.vyber.typ === 'orbitaly') {
      const o = S.vyber.orbs[S.vyber.orbs.length - 1];
      i = sez.findIndex((x) => x.n === o.n && x.l === o.l && x.code === o.code);
    }
    if (i < 0) i = d > 0 ? -1 : sez.length;
    const j = Math.max(0, Math.min(sez.length - 1, i + d));
    vyberOrbitaly([sez[j]]);
  }

  /* ---------------- URL ---------------- */
  function zapisHash() {
    const p = prvek();
    if (!S.lab) {
      if (location.hash !== '#' + p.sym) history.replaceState(null, '', '#' + p.sym);
      return;
    }
    let s = p.sym + '/';
    if (S.vyber.typ === 'atom') s += 'atom';
    else s += S.vyber.orbs.map(orbKlic).join('+');
    const h = '#' + s;
    if (location.hash !== h) history.replaceState(null, '', h);
  }
  function ctiHash() {
    const h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (!h) return false;
    const [sym, sel] = h.split('/');
    const p = P.PRVKY.find((x) => x.sym.toLowerCase() === (sym || '').toLowerCase()) || P.PRVKY[(+sym || 0) - 1];
    if (!p) return false;
    S.Z = p.Z;
    S.lab = sel !== undefined;
    if (!S.lab) { const o = posledniElektron(p); S.vyber = { typ: 'orbitaly', orbs: [{ n: o.n, l: o.l, code: o.code }] }; return true; }
    if (sel === 'atom') { S.vyber = { typ: 'atom' }; return true; }
    const orbs = [];
    (sel || '').split('+').forEach((k) => {
      const m = /^(\d)([spdf])(.*)$/.exec(k);
      if (!m) return;
      const n = +m[1], l = LZ.indexOf(m[2]);
      if (l >= n || n > 7) return;
      if (m[3] === '' && l > 0) P.ORBITALY[l].forEach((o) => orbs.push({ n, l, code: o.code }));
      else {
        const o = P.ORBITALY[l].find((x) => x.id === m[2] + m[3]);
        if (o) orbs.push({ n, l, code: o.code });
      }
    });
    if (orbs.length) {
      S.vyber = { typ: 'orbitaly', orbs: orbs.slice(0, 16) };
      S.auto = false;
      S.volny = orbs.some((o) => o.n > nmaxPrvku(p));
    } else {
      S.vyber = { typ: 'orbitaly', orbs: [valencni(p)] };
      S.auto = true;
    }
    return true;
  }
  window.addEventListener('hashchange', () => { const lab = S.lab; if (ctiHash()) { if (lab !== S.lab) nastavLab(S.lab, true); else { prestav(); vykresliUI(); } } });

  /* ---------------- UI: vykreslení panelů ---------------- */
  function vykresliUI() {
    const p = prvek();
    jednoduchyUI(p);
    document.title = `${p.nazev} – Orbitárium`;
    // tabulka
    $$('.cell', ptable).forEach((c) => c.classList.toggle('sel', +c.dataset.z === p.Z));
    $('#dockCur').innerHTML = `<b>${p.sym}</b><span>${p.Z} · ${p.nazev}</span>`;
    kartaPrvku(p);
    diagram(p);
    info(p);
    hud(p);
    legenda();
    ovladace();
    explorer(p);
    graf();
  }

  function kartaPrvku(p) {
    const blokNazev = { s: 's', p: 'p', d: 'd', f: 'f' }[p.blok];
    const pol = p.poloha;
    const perioda = pol.f ? pol.r - 3 : pol.r;
    const skup = pol.f ? (perioda === 6 ? 'lanthanoid' : 'aktinoid') : pol.s + '. skupina';
    const full = p.konf.podslupky.slice().sort((a, b) => a.n - b.n || a.l - b.l).map((s) => s.n + LZ[s.l] + sup(s.e)).join(' ');
    const vyj = VYSVETLENI[p.Z];
    $('#prvekCard').innerHTML = `
      <div class="el">
        <div class="el-tile" style="--bc:var(--b-${p.blok})"><span class="z">${p.Z}</span><span class="sym">${p.sym}</span><span class="bl">${blokNazev}</span></div>
        <div>
          <div class="el-name">${p.nazev}</div>
          <div class="el-conf">${konfHtml(p)}</div>
          <div class="el-full">${full}</div>
          <div class="tags">
            <span class="tag">${perioda}. perioda</span><span class="tag">${skup}</span><span class="tag">blok ${blokNazev}</span>
            ${vyj ? '<span class="tag warn">výjimka z pravidla</span>' : ''}
            ${p.Z >= 104 ? '<span class="tag">předpověď</span>' : ''}
          </div>
        </div>
      </div>
      ${vyj ? `<p class="vyj">${vyj}</p>` : ''}`;
  }

  function jeVybran(n, l, code) {
    return S.vyber.typ === 'orbitaly' && S.vyber.orbs.some((o) => o.n === n && o.l === l && o.code === code);
  }

  function sipky(e) {
    if (e === 2) return '<span class="up">↑</span><span class="dn">↓</span>';
    if (e === 1) return '<span class="up">↑</span>';
    return '';
  }

  function diagram(p) {
    const nmax = nmaxPrvku(p);
    let h = '<span></span>' + [0, 1, 2, 3].map((l) => `<span class="hd">${l < nmax ? LZ[l] : ''}</span>`).join('');
    for (let n = 1; n <= nmax; n++) {
      h += `<span class="nn">${n}<br><i>${P.SLUPKY[n - 1]}</i></span>`;
      for (let l = 0; l < 4; l++) {
        if (l >= n) { h += '<span></span>'; continue; }
        const e = p.konf.obs[P.klic(n, l)] || 0;
        const hd = P.hund(l, e);
        const celaVybrana = P.ORBITALY[l].every((o) => jeVybran(n, l, o.code));
        h += `<div class="sub${e ? '' : ' empty'}"><button class="sub-lab${celaVybrana && l > 0 ? ' on' : ''}" data-n="${n}" data-l="${l}" title="Celá podslupka ${n}${LZ[l]}">${n}${LZ[l]}${e ? '<sup>' + e + '</sup>' : ''}</button><div class="boxes">`;
        P.ORBITALY[l].forEach((o, i) => {
          h += `<button class="box${jeVybran(n, l, o.code) ? ' on' : ''}" data-n="${n}" data-l="${l}" data-c="${o.code}" aria-label="${n}${LZ[l]}${o.label}">${sipky(hd[i])}</button>`;
        });
        h += '</div></div>';
      }
    }
    $('#diagram').innerHTML = h;
    $$('#segVyber button').forEach((b) => b.classList.toggle('on', b.dataset.v === S.vyber.typ));
  }

  $('#diagram').addEventListener('click', (e) => {
    const box = e.target.closest('.box');
    const lab = e.target.closest('.sub-lab');
    if (box) {
      const o = { n: +box.dataset.n, l: +box.dataset.l, code: +box.dataset.c };
      const pridat = e.shiftKey || e.ctrlKey || e.metaKey || S.multi;
      if (pridat && S.vyber.typ === 'orbitaly') {
        let orbs = S.vyber.orbs.filter((x) => !(x.n === o.n && x.l === o.l && x.code === o.code));
        if (orbs.length === S.vyber.orbs.length) orbs.push(o);
        if (!orbs.length) orbs = [o];
        vyberOrbitaly(orbs.slice(-16));
      } else vyberOrbitaly([o]);
    } else if (lab) {
      const n = +lab.dataset.n, l = +lab.dataset.l;
      vyberOrbitaly(P.ORBITALY[l].map((o) => ({ n, l, code: o.code })));
    }
  });
  $('#diagram').addEventListener('pointerover', (e) => {
    const box = e.target.closest('.box');
    const lab = e.target.closest('.sub-lab');
    const hint = $('#diagHint');
    const p = prvek();
    if (box) {
      const o = { n: +box.dataset.n, l: +box.dataset.l, code: +box.dataset.c };
      const e2 = obsazeni(p, o.n, o.l, o.code);
      hint.innerHTML = `<b>${orbHtml(o)}</b> · ${e2 ? e2 + (e2 === 1 ? ' elektron' : ' elektrony') : 'neobsazený'} · klik = zobrazit, Shift + klik = přidat`;
    } else if (lab) {
      const n = +lab.dataset.n, l = +lab.dataset.l;
      const e2 = p.konf.obs[P.klic(n, l)] || 0;
      hint.innerHTML = `<b>${n}${LZ[l]}</b> · ${2 * l + 1} ${l === 0 ? 'orbital' : 'orbitalů'}, ${e2} z ${2 * (2 * l + 1)} elektronů · klik = celá podslupka`;
    }
  });
  $('#diagram').addEventListener('pointerleave', () => { $('#diagHint').innerHTML = vychoziHint(); });
  const vychoziHint = () => 'Klikni na políčko orbitalu, nebo na název podslupky pro všechny její orbitaly.';

  $$('#segVyber button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.v === 'atom') vyberAtom();
    else if (S.vyber.typ !== 'orbitaly') vyberOrbitaly([valencni(prvek())], { auto: true });
  }));

  function explorer(p) {
    const exN = $('#exN'), exL = $('#exL'), exM = $('#exM');
    const o = S.vyber.typ === 'orbitaly' ? S.vyber.orbs[S.vyber.orbs.length - 1] : valencni(p);
    exN.innerHTML = [1, 2, 3, 4, 5, 6, 7].map((n) => `<option value="${n}"${n === o.n ? ' selected' : ''}>n = ${n}</option>`).join('');
    exL.innerHTML = [0, 1, 2, 3].filter((l) => l < o.n).map((l) => `<option value="${l}"${l === o.l ? ' selected' : ''}>${LZ[l]}</option>`).join('');
    exM.innerHTML = P.ORBITALY[o.l].map((x) => `<option value="${x.code}"${x.code === o.code ? ' selected' : ''}>${LZ[o.l]}${x.label ? ' ' + x.label : ''}</option>`).join('');
    exM.disabled = o.l === 0;
  }
  function zExploreru(zdroj) {
    const n = +$('#exN').value;
    let l = Math.min(+$('#exL').value, n - 1, 3);
    let code = +$('#exM').value;
    if (zdroj !== 'm' || !P.ORBITALY[l].some((o) => o.code === code)) {
      const pref = { 0: 0, 1: 2, 2: 6, 3: 12 }[l];
      if (!P.ORBITALY[l].some((o) => o.code === code)) code = pref;
    }
    vyberOrbitaly([{ n, l, code }], { volny: n > nmaxPrvku(prvek()) });
  }
  $('#exN').addEventListener('change', () => zExploreru('n'));
  $('#exL').addEventListener('change', () => zExploreru('l'));
  $('#exM').addEventListener('change', () => zExploreru('m'));
  $('#multi').addEventListener('change', (e) => { S.multi = e.target.checked; });

  function info(p) {
    const el = $('#infoCard');
    const f = fyzVyber();
    if (f.typ === 'atom') {
      const slupky = [];
      for (const s of p.konf.podslupky) slupky[s.n - 1] = (slupky[s.n - 1] || 0) + s.e;
      const sh = slupky.map((e, i) => `<div style="--sc:rgb(${F.BARVA_SLUPKY[i].map((v) => Math.round(v * 255)).join(',')})"><b>${e || 0}</b><span>${P.SLUPKY[i]} · n=${i + 1}</span></div>`).join('');
      const zobr = S.zobr.atom;
      el.innerHTML = `
        <header><h2>Celý atom</h2></header>
        <div class="oi-title"><h3>${p.sym}</h3><span class="occ"><b>${p.Z}</b> ${p.Z === 1 ? 'elektron' : p.Z < 5 ? 'elektrony' : 'elektronů'} v ${p.konf.podslupky.length} ${p.konf.podslupky.length === 1 ? 'podslupce' : 'podslupkách'}</span></div>
        <p class="oi-desc">Součet hustot všech obsazených orbitalů. Plně obsazené podslupky jsou kulově symetrické (Unsöldův teorém); nesymetrické zůstávají jen částečně zaplněné podslupky, kreslené podle Hundova pravidla.
        ${zobr.velicina === 'r2rho' ? 'Veličina r²|ψ|² zvýrazní jednotlivé slupky jako soustředné vrstvy.' : ''}
        ${zobr.jadro ? 'Nelineární měřítko zvětšuje okolí jádra, aby byly vidět i vnitřní slupky.' : ''}</p>
        <div class="shells">${sh}</div>`;
      return;
    }
    const orbs = f.orbs;
    if (orbs.length === 1) {
      const o = orbs[0];
      const Zr = F.zMeritko(o.n, o.l, o.Zeff);
      const ri = F.radialInfo(o.n, o.l, Zr);
      const e = obsazeni(p, o.n, o.l, o.code);
      const ns = P.N_HVEZDA[o.n];
      const E = -13.6057 * Math.pow(o.Zeff / ns, 2);
      const m = o.code - o.l * o.l - o.l;
      const radUzly = o.n - o.l - 1;
      const uzlyPm = ri.uzly.map((r) => fmtPm(r)).join(', ');
      const popis = POPIS[o.code] + (radUzly > 0 ? ` Navíc ${radUzly === 1 ? 'má jednu kulovou uzlovou plochu' : 'má ' + radUzly + ' kulové uzlové plochy'}, na které se fáze obrací – zapni řez a uvidíš vnitřní slupky.` : '');
      const occTxt = e === 2 ? '<b>↑↓</b> 2 elektrony' : e === 1 ? '<b>↑</b> 1 elektron' : 'neobsazený';
      el.innerHTML = `
        <header><h2>Orbital</h2><span class="cap" style="margin:0">${p.sym} · Z = ${p.Z}</span></header>
        <div class="oi-title"><h3>${orbHtml(o)}</h3><span class="occ">${occTxt}</span></div>
        <p class="oi-desc">${popis}</p>
        <dl class="facts">
          <div><dt>Kvantová čísla</dt><dd>n=${o.n} · l=${o.l} · ${o.l === 0 ? 'm=0' : m === 0 ? 'm=0' : 'm=±' + Math.abs(m)}</dd></div>
          <div><dt>Z<sub>eff</sub> (Slater)</dt><dd>${fmt(o.Zeff, 2)} <small>z ${p.Z}</small></dd></div>
          <div><dt>Nejpravděpodobnější r</dt><dd>${fmtPm(ri.rPeak)}</dd></div>
          <div><dt>Střední ⟨r⟩</dt><dd>${fmtPm(ri.rStred)}</dd></div>
          <div><dt>Radiální uzly</dt><dd>${radUzly}${radUzly ? ' <small>v ' + uzlyPm + '</small>' : ''}</dd></div>
          <div><dt>Energie (odhad)</dt><dd>${E > -1000 ? fmt(E, 1) : fmt(E / 1000, 2) + ' k'} eV</dd></div>
          <div class="w"><dt>Úhlové uzly: ${o.l}</dt><dd><small>${P.UHLOVE_UZLY[o.code]}</small></dd></div>
        </dl>`;
      return;
    }
    // více orbitalů
    const sady = new Set(orbs.map((o) => o.n + LZ[o.l]));
    const celaPodslupka = sady.size === 1 && orbs.length === 2 * orbs[0].l + 1;
    const set = scena.cur && scena.cur.sada;
    const chips = orbs.map((o, i) => {
      const c = set && set.komponenty[i] ? set.komponenty[i].colA : [1, 1, 1];
      const e = obsazeni(p, o.n, o.l, o.code);
      return `<span class="chip"><i style="background:rgb(${c.map((v) => Math.round(v * 255)).join(',')})"></i>${orbHtml(o)}<small style="color:var(--dim)">${e ? ' ' + e + 'e⁻' : ''}</small></span>`;
    }).join('');
    const eSum = orbs.reduce((a, o) => a + obsazeni(p, o.n, o.l, o.code), 0);
    el.innerHTML = `
      <header><h2>Výběr orbitalů</h2><span class="cap" style="margin:0">${p.sym} · Z = ${p.Z}</span></header>
      <div class="oi-title"><h3>${celaPodslupka ? orbs[0].n + LZ[orbs[0].l] : orbs.length + ' orbitaly'}</h3><span class="occ"><b>${eSum}</b> ${eSum === 1 ? 'elektron' : eSum >= 2 && eSum <= 4 ? 'elektrony' : 'elektronů'}</span></div>
      <div class="chips">${chips}</div>
      <p class="oi-desc">${celaPodslupka
        ? 'Všechny orbitaly podslupky dohromady, každý svou barvou (tmavší odstín = záporná fáze). Zkus zapnout <em>součet hustot</em>: zaplněná podslupka je přesně kulově symetrická (Unsöldův teorém), i když jednotlivé orbitaly nejsou.'
        : 'Každý orbital má svou barvu, tmavší odstín značí zápornou fázi. Shift + klik v diagramu přidává a odebírá orbitaly.'}</p>
      <div class="row" style="padding-bottom:0">
        <label for="soucet">Součet hustot<small>jedna plocha pro celkovou hustotu místo ploch jednotlivých orbitalů</small></label>
        <span class="sw"><input type="checkbox" id="soucet"${S.soucet ? ' checked' : ''}><span></span></span>
      </div>`;
    $('#soucet').addEventListener('change', (e) => { S.soucet = e.target.checked; prestav(); if (S.rezim !== 1) nastavRezim(1); });
  }
  const fmtPm = (r) => {
    const pm = r * F.A0_PM;
    return (pm >= 100 ? fmt(pm, 0) : pm >= 10 ? fmt(pm, 1) : fmt(pm, 2)) + ' pm';
  };

  function hud(p) {
    const f = fyzVyber();
    let t, sub;
    if (f.typ === 'atom') {
      t = `${p.sym} <span class="hel">celý atom</span>`;
      sub = `${p.nazev} · Z = ${p.Z} · ${konfText(p)}`;
    } else if (f.orbs.length === 1) {
      const o = f.orbs[0];
      const e = obsazeni(p, o.n, o.l, o.code);
      t = `<span class="hel">${p.sym}</span> ${orbHtml(o)}`;
      sub = `${p.nazev} · Z = ${p.Z} · ${e ? e + (e === 1 ? ' elektron' : ' elektrony') : 'neobsazený orbital'} · Z<sub>eff</sub> ≈ ${fmt(o.Zeff, 2)}`;
    } else {
      const sady = [...new Set(f.orbs.map((o) => o.n + LZ[o.l]))];
      t = `<span class="hel">${p.sym}</span> ${sady.length === 1 && f.orbs.length === 2 * f.orbs[0].l + 1 ? sady[0] : f.orbs.length + ' orbitaly'}`;
      sub = `${p.nazev} · Z = ${p.Z} · ${f.orbs.map(orbHtml).join(', ')}`;
    }
    $('#hudTitle').innerHTML = t;
    $('#hudSub').innerHTML = sub;
  }

  function legenda() {
    const f = fyzVyber();
    const rgb = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
    let h = '';
    if (f.typ === 'atom') {
      const ns = [...new Set(f.podslupky.map((s) => s.n))];
      h = ns.map((n) => `<span style="color:${rgb(F.BARVA_SLUPKY[n - 1])}"><i style="background:currentColor"></i><b style="color:var(--muted);font-weight:500">${P.SLUPKY[n - 1]}</b></span>`).join('');
    } else if (f.orbs.length === 1) {
      h = S.faze
        ? `<span style="color:${rgb(F.FAZE_PLUS)}"><i style="background:currentColor"></i><b style="color:var(--muted);font-weight:400">ψ &gt; 0</b></span><span style="color:${rgb(F.FAZE_MINUS)}"><i style="background:currentColor"></i><b style="color:var(--muted);font-weight:400">ψ &lt; 0</b></span>`
        : '';
    } else {
      const set = scena.cur && scena.cur.sada;
      h = f.orbs.map((o, i) => `<span style="color:${rgb(set && set.komponenty[i] ? set.komponenty[i].colA : F.FAZE_PLUS)}"><i style="background:currentColor"></i><b style="color:var(--muted);font-weight:400">${orbHtml(o)}</b></span>`).join('');
    }
    $('#legend').innerHTML = h;
  }

  function ovladace() {
    document.body.dataset.rezim = S.rezim;
    $$('#segRezim button').forEach((b) => b.classList.toggle('on', +b.dataset.v === S.rezim));
    $$('#segRez button').forEach((b) => b.classList.toggle('on', +b.dataset.v === S.rez));
    $('#btnRez').classList.toggle('on', S.rez > 0);
    $('#btnRot').classList.toggle('on', S.rotace);
    const z = S.zobr[S.vyber.typ];
    $$('#segVelicina button').forEach((b) => b.classList.toggle('on', b.dataset.v === z.velicina));
    $('#velicinaHint').textContent = z.velicina === 'rho' ? 'hustota pravděpodobnosti' : 'zvýrazní slupky a radiální uzly';
    $('#jadro').checked = z.jadro;
    $('#pevne').checked = S.pevne;
    $('#faze').checked = S.faze;
    $('#osy').checked = S.osy;
    $('#sklo').checked = S.sklo;
    $('#podil').value = Math.round(S.podil * 100);
    $('#podilVal').textContent = Math.round(S.podil * 100) + ' %';
    $('#rozsah').value = z.rozsah;
    $('#rozsahVal').innerHTML = '10<sup>' + fmt(z.rozsah, 1) + '</sup>';
    $('#jas').value = z.jas;
    $('#jasVal').textContent = fmt(z.jas, 1) + '×';
    $('#pocet').value = S.pocet;
    $('#pocetVal').textContent = Math.round(S.pocet / 1000) + ' k';
    $('#velikost').value = S.velikost;
    $('#velikostVal').textContent = fmt(S.velikost, 1) + '×';
  }

  /* ---------------- radiální graf ---------------- */
  const plot = $('#plot');
  let grafData = null;
  function graf() {
    const p = prvek();
    const f = fyzVyber();
    const atom = f.typ === 'atom';
    const nelin = S.zobr[f.typ].jadro;
    const krivky = [];
    let xmax = 0;
    if (atom) {
      f.podslupky.forEach((s) => {
        const Zr = F.zMeritko(s.n, s.l, s.Zeff);
        const ri = F.radialInfo(s.n, s.l, Zr);
        xmax = Math.max(xmax, ri.r99 * 1.05);
        krivky.push({ n: s.n, l: s.l, Zr, w: s.e, barva: F.BARVA_SLUPKY[s.n - 1], hlavni: true, nazev: s.n + LZ[s.l] });
      });
    } else {
      const vybrane = new Map();
      f.orbs.forEach((o, i) => {
        const k = o.n + ',' + o.l;
        if (vybrane.has(k)) return;
        const Zr = F.zMeritko(o.n, o.l, o.Zeff);
        const ri = F.radialInfo(o.n, o.l, Zr);
        xmax = Math.max(xmax, ri.r99 * 1.12);
        const set = scena.cur && scena.cur.sada;
        const barva = f.orbs.length === 1 ? F.FAZE_PLUS : (set && set.komponenty[i] ? set.komponenty[i].colA : F.FAZE_PLUS);
        vybrane.set(k, true);
        krivky.push({ n: o.n, l: o.l, Zr, w: 1, barva, hlavni: true, nazev: o.n + LZ[o.l], uzly: ri.uzly });
      });
      // kontext: ostatní obsazené podslupky prvku
      p.konf.podslupky.forEach((s) => {
        if (vybrane.has(s.n + ',' + s.l)) return;
        const Zr = F.zMeritko(s.n, s.l, P.slaterZeff(p.Z, p.konf.obs, s.n, s.l));
        krivky.push({ n: s.n, l: s.l, Zr, w: 1, barva: [0.62, 0.6, 0.55], hlavni: false, nazev: s.n + LZ[s.l] });
      });
    }
    grafData = { krivky, xmax, atom, nelin };
    kresliGraf();
    $('#plotCap').innerHTML = atom
      ? 'Pravděpodobnost, že elektron najdeš ve vzdálenosti r od jádra, pro každou podslupku (× počet elektronů). Bílá křivka je součet – jeho vrcholy jsou slupky K, L, M…'
      : 'P(r) = r²R²(r): pravděpodobnost výskytu ve vzdálenosti r od jádra. Šedě ostatní obsazené podslupky prvku' + (krivky.some((k) => k.uzly && k.uzly.length) ? ', svislé čárky jsou radiální uzly.' : '.');
    $('#plotUnit').textContent = nelin ? 'osa r: odmocninové měřítko' : 'osa r: pm';
  }

  function kresliGraf(hoverX) {
    if (!grafData) return;
    const { krivky, xmax, atom, nelin } = grafData;
    const w = plot.clientWidth, h = plot.clientHeight;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (plot.width !== Math.round(w * d)) { plot.width = Math.round(w * d); plot.height = Math.round(h * d); }
    const g = plot.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    const L = 6, Rr = 6, T = 8, B = 22;
    const pw = w - L - Rr, ph = h - T - B;
    const toX = (r) => L + (nelin ? Math.sqrt(r / xmax) : r / xmax) * pw;
    const fromX = (x) => { const u = Math.max(0, (x - L) / pw); return nelin ? u * u * xmax : u * xmax; };
    const N = Math.max(120, Math.round(pw));
    const vals = krivky.map((k) => {
      const a = new Float64Array(N + 1);
      let mx = 0;
      for (let i = 0; i <= N; i++) {
        const r = fromX(L + pw * i / N);
        const R = F.radialR(k.n, k.l, k.Zr, r);
        a[i] = r * r * R * R * k.w;
        if (a[i] > mx) mx = a[i];
      }
      return { a, mx };
    });
    let tot = null;
    let ymax = 0;
    if (atom) {
      tot = new Float64Array(N + 1);
      vals.forEach((v) => { for (let i = 0; i <= N; i++) tot[i] += v.a[i]; });
      // v nelineárním měřítku převedeme na hustotu na jednotku zobrazené osy
      if (nelin) {
        const jac = (i) => { const u = i / N; return 2 * u * xmax; };
        vals.forEach((v) => { v.mx = 0; for (let i = 0; i <= N; i++) { v.a[i] *= jac(i); v.mx = Math.max(v.mx, v.a[i]); } });
        for (let i = 0; i <= N; i++) tot[i] *= jac(i);
      }
      for (let i = 0; i <= N; i++) ymax = Math.max(ymax, tot[i]);
    }
    // mřížka a osa
    g.strokeStyle = 'rgba(237,226,206,0.08)';
    g.lineWidth = 1;
    g.font = '10.5px "IBM Plex Mono", monospace';
    g.fillStyle = 'rgba(163,155,139,0.9)';
    const pmMax = xmax * F.A0_PM;
    const tick = (() => {
      const cil = pmMax / 4.5;
      const e = Math.pow(10, Math.floor(Math.log10(cil)));
      for (const m of [1, 2, 5, 10]) if (m * e >= cil) return m * e;
      return e * 10;
    })();
    const ticks = [];
    if (nelin) {
      const cand = [];
      for (let e = -2; e <= 4; e++) for (const m of [1, 2, 5]) cand.push(m * Math.pow(10, e));
      let lastX = -1e9;
      for (const v of cand) {
        if (v > pmMax) break;
        const x = toX(v / F.A0_PM);
        if (x - lastX >= 34 && x - L > 14) { ticks.push(v); lastX = x; }
      }
    } else for (let v = tick; v <= pmMax * 1.001; v += tick) ticks.push(v);
    g.textAlign = 'center';
    for (const v of ticks) {
      const x = toX(v / F.A0_PM);
      g.beginPath(); g.moveTo(x + 0.5, T); g.lineTo(x + 0.5, T + ph); g.stroke();
      g.fillText(v >= 1 ? fmt(v, 0) : fmt(v, v >= 0.1 ? 1 : 2), x, h - 6);
    }
    g.strokeStyle = 'rgba(237,226,206,0.22)';
    g.beginPath(); g.moveTo(L, T + ph + 0.5); g.lineTo(L + pw, T + ph + 0.5); g.stroke();

    const rgb = (c, a) => `rgba(${c.map((v) => Math.round(v * 255)).join(',')},${a})`;
    const kresli = (a, mx, barva, alfa, sirka, vypln) => {
      if (mx <= 0) return;
      g.beginPath();
      for (let i = 0; i <= N; i++) {
        const x = L + pw * i / N, y = T + ph - a[i] / mx * ph * 0.92;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      if (vypln) {
        g.lineTo(L + pw, T + ph); g.lineTo(L, T + ph); g.closePath();
        const gr = g.createLinearGradient(0, T, 0, T + ph);
        gr.addColorStop(0, rgb(barva, vypln)); gr.addColorStop(1, rgb(barva, 0));
        g.fillStyle = gr; g.fill();
        g.beginPath();
        for (let i = 0; i <= N; i++) {
          const x = L + pw * i / N, y = T + ph - a[i] / mx * ph * 0.92;
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
        }
      }
      g.strokeStyle = rgb(barva, alfa);
      g.lineWidth = sirka;
      g.stroke();
    };
    if (atom) {
      vals.forEach((v, i) => kresli(v.a, ymax, krivky[i].barva, 0.85, 1.3, 0.10));
      kresli(tot, ymax, [0.94, 0.91, 0.85], 0.95, 1.6, 0);
    } else {
      vals.forEach((v, i) => { if (!krivky[i].hlavni) kresli(v.a, v.mx, krivky[i].barva, 0.28, 1, 0); });
      vals.forEach((v, i) => { if (krivky[i].hlavni) kresli(v.a, v.mx, krivky[i].barva, 1, 1.8, 0.22); });
      // radiální uzly
      krivky.forEach((k) => {
        if (!k.hlavni || !k.uzly) return;
        g.strokeStyle = rgb(k.barva, 0.9);
        g.lineWidth = 1.5;
        k.uzly.forEach((r) => { const x = toX(r); g.beginPath(); g.moveTo(x, T + ph - 7); g.lineTo(x, T + ph + 3); g.stroke(); });
      });
    }
    // popisky vrcholů hlavních křivek
    g.textAlign = 'center';
    g.font = '500 11px "IBM Plex Mono", monospace';
    vals.forEach((v, i) => {
      const k = krivky[i];
      if (!k.hlavni) return;
      let im = 0;
      for (let j = 0; j <= N; j++) if (v.a[j] > v.a[im]) im = j;
      const mx = atom ? ymax : v.mx;
      const x = L + pw * im / N, y = T + ph - v.a[im] / mx * ph * 0.92;
      if (atom && v.a[im] / ymax < 0.12) return;
      g.fillStyle = rgb(k.barva, 1);
      g.fillText(k.nazev, Math.max(L + 12, Math.min(L + pw - 12, x)), Math.max(T + 9, y - 6));
    });
    if (hoverX != null && hoverX >= L && hoverX <= L + pw) {
      const r = fromX(hoverX);
      g.strokeStyle = 'rgba(237,226,206,0.5)';
      g.lineWidth = 1;
      g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(hoverX + 0.5, T); g.lineTo(hoverX + 0.5, T + ph); g.stroke();
      g.setLineDash([]);
      const txt = 'r = ' + fmtPm(r);
      g.font = '500 11px "IBM Plex Mono", monospace';
      const tw = g.measureText(txt).width + 12;
      const bx = Math.min(L + pw - tw, Math.max(L, hoverX + 6));
      g.fillStyle = 'rgba(244,237,224,0.95)';
      g.fillRect(bx, T, tw, 18);
      g.fillStyle = '#17171c';
      g.textAlign = 'left';
      g.fillText(txt, bx + 6, T + 13);
    }
  }
  plot.addEventListener('pointermove', (e) => { const r = plot.getBoundingClientRect(); kresliGraf(e.clientX - r.left); });
  plot.addEventListener('pointerleave', () => kresliGraf());
  new ResizeObserver(() => kresliGraf()).observe(plot);

  /* ---------------- ovládací prvky ---------------- */
  function nastavRezim(r) {
    S.rezim = r;
    zajisti(scena.cur); zajisti(scena.prev);
    ovladace(); uloz(); invalidate();
  }
  $$('#segRezim button').forEach((b) => b.addEventListener('click', () => nastavRezim(+b.dataset.v)));
  const nastavRez = (v) => { S.rez = v; ovladace(); uloz(); invalidate(); };
  $$('#segRez button').forEach((b) => b.addEventListener('click', () => nastavRez(+b.dataset.v)));
  $('#btnRez').addEventListener('click', () => nastavRez(S.rez ? 0 : 1));
  $('#btnRot').addEventListener('click', () => { S.rotace = !S.rotace; posledniInterakce = -1e9; ovladace(); uloz(); });
  $('#btnReset').addEventListener('click', resetKamery);
  $$('#segVelicina button').forEach((b) => b.addEventListener('click', () => {
    S.zobr[S.vyber.typ].velicina = b.dataset.v; uloz(); prestav(); vykresliUI();
  }));
  $('#jadro').addEventListener('change', (e) => { S.zobr[S.vyber.typ].jadro = e.target.checked; uloz(); prestav(); vykresliUI(); });
  $('#pevne').addEventListener('change', (e) => {
    S.pevne = e.target.checked;
    S.pevneR = S.pevne && scena.cur ? scena.cur.rScene : 0;
    prestav(); vykresliUI();
  });
  $('#faze').addEventListener('change', (e) => { S.faze = e.target.checked; uloz(); prestav(); vykresliUI(); });
  $('#osy').addEventListener('change', (e) => { S.osy = e.target.checked; uloz(); invalidate(); });
  $('#sklo').addEventListener('change', (e) => { S.sklo = e.target.checked; uloz(); invalidate(); });
  $('#podil').addEventListener('input', (e) => {
    S.podil = +e.target.value / 100;
    zajisti(scena.cur); zajisti(scena.prev);
    $('#podilVal').textContent = e.target.value + ' %';
    invalidate();
  });
  $('#podil').addEventListener('change', uloz);
  $('#rozsah').addEventListener('input', (e) => { const z = S.zobr[S.vyber.typ]; z.rozsah = +e.target.value; $('#rozsahVal').innerHTML = '10<sup>' + fmt(z.rozsah, 1) + '</sup>'; invalidate(); });
  $('#rozsah').addEventListener('change', uloz);
  $('#jas').addEventListener('input', (e) => { const z = S.zobr[S.vyber.typ]; z.jas = +e.target.value; $('#jasVal').textContent = fmt(z.jas, 1) + '×'; invalidate(); });
  $('#jas').addEventListener('change', uloz);
  let bodyTimer = 0;
  $('#pocet').addEventListener('input', (e) => {
    S.pocet = +e.target.value;
    $('#pocetVal').textContent = Math.round(S.pocet / 1000) + ' k';
    clearTimeout(bodyTimer);
    bodyTimer = setTimeout(() => { if (scena.cur) { scena.cur.body = false; if (scena.prev) scena.prev.body = false; zajisti(scena.cur); zajisti(scena.prev); invalidate(); } uloz(); }, 120);
  });
  $('#velikost').addEventListener('input', (e) => { S.velikost = +e.target.value; $('#velikostVal').textContent = fmt(S.velikost, 1) + '×'; invalidate(); });
  $('#velikost').addEventListener('change', uloz);

  $('#prevEl').addEventListener('click', () => vyberPrvek(S.Z - 1));
  $('#nextEl').addEventListener('click', () => vyberPrvek(S.Z + 1));
  $('#toggleTable').addEventListener('click', () => { S.tabulka = !S.tabulka; uloz(); aktualizujDock(); });

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' && t.type !== 'checkbox' && t.type !== 'range' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (API.klavesa && API.klavesa(e)) return;
    const k = e.key;
    if (t && t.type === 'range' && (k.startsWith('Arrow'))) return;
    if (!S.lab) {
      if (k === 'ArrowRight') { zastav(); krok(1); e.preventDefault(); }
      else if (k === 'ArrowLeft') { zastav(); krok(-1); e.preventDefault(); }
      else if (k === ' ') { prehraj(); e.preventDefault(); }
      else if (k === 'l' || k === 'L') nastavLab(true);
      return;
    }
    if (k === 'ArrowRight') { vyberPrvek(S.Z + 1); e.preventDefault(); }
    else if (k === 'ArrowLeft') { vyberPrvek(S.Z - 1); e.preventDefault(); }
    else if (k === 'ArrowDown') { posunOrbital(1); e.preventDefault(); }
    else if (k === 'ArrowUp') { posunOrbital(-1); e.preventDefault(); }
    else if (k === 'a' || k === 'A') { if (S.vyber.typ === 'atom') vyberOrbitaly([valencni(prvek())], { auto: true }); else vyberAtom(); }
    else if (k === '1' || k === '2' || k === '3') nastavRezim(+k - 1);
    else if (k === 'c' || k === 'C') nastavRez((S.rez + 1) % 3);
    else if (k === 'r' || k === 'R') $('#btnRot').click();
    else if (k === 't' || k === 'T') $('#toggleTable').click();
    else if (k === '/') { hledat.focus(); e.preventDefault(); }
  });

  /* ================= jednoduchý pohled ================= */
  const BL_CSS = { s: '255,189,92', p: '255,107,158', d: '107,173,255', f: '189,143,255' };
  const jTable = $('#jTable');
  function postavMiniTabulku() {
    const frag = document.createDocumentFragment();
    for (const p of P.PRVKY) {
      const b = document.createElement('button');
      b.className = 'jc';
      b.dataset.z = p.Z;
      b.dataset.b = p.blok;
      b.style.gridRow = p.poloha.r;
      b.style.gridColumn = p.poloha.s;
      b.textContent = p.sym;
      b.title = `${p.Z} ${p.nazev}`;
      frag.appendChild(b);
    }
    jTable.appendChild(frag);
    jTable.addEventListener('click', (e) => {
      const c = e.target.closest('.jc');
      if (!c) return;
      zastav();
      const z = +c.dataset.z;
      if (z === S.Z + 1) krok(1); else { zrusKometu(); vyberPrvek(z); }
    });
  }

  function jednoduchyUI(p) {
    const o = posledniElektron(p);
    const kap = 2 * (2 * o.l + 1);
    const jedn = $('#jedn');
    jedn.style.setProperty('--ac', BL_CSS[LZ[o.l]]);
    const swap = (el, html) => {
      if (el.innerHTML === html) return;
      el.innerHTML = html;
      el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
    };
    swap($('#jZ'), String(p.Z));
    swap($('#jSym'), p.sym);
    swap($('#jName'), p.nazev);
    swap($('#jOrb'), `${o.n}${LZ[o.l]}<sup>${o.e}</sup>`);
    const vyj = VYSVETLENI[p.Z];
    $('#jSubTxt').innerHTML = `podslupka ${LZ[o.l]}: ${o.e} z ${kap} elektronů<br><span>orbital ${orbHtml(o)} · spin ${o.spin}</span>` +
      (vyj ? `<br><span class="j-vyj">výjimka: ${konfText(p)}</span>` : '');
    const Zeff = P.efektivniNaboj(p.Z, p.konf, o.n, o.l);
    const ri = F.radialInfo(o.n, o.l, F.zMeritko(o.n, o.l, Zeff));
    const pm = ri.rPeak * F.A0_PM;
    $('#jPm').textContent = (pm >= 10 ? fmt(pm, 0) : fmt(pm, 1)) + ' pm';
    // logaritmická osa 10 – 1000 pm
    const x = Math.max(0, Math.min(1, (Math.log10(pm) - 1) / 2));
    $('#jDot').style.left = (x * 100).toFixed(2) + '%';
    $$('.jc', jTable).forEach((c) => {
      const z = +c.dataset.z;
      c.classList.toggle('on', z <= p.Z);
      c.classList.toggle('cur', z === p.Z);
    });
    $('#jPlay').classList.toggle('on', S.hraje);
    $('#jPlay').setAttribute('aria-label', S.hraje ? 'Pozastavit' : 'Přehrát');
  }

  /* kometa – přilétající elektron */
  const fx = $('#fx');
  const g2 = fx.getContext('2d');
  let kometa = null;
  const zablesky = [];
  function zrusKometu() {
    if (kometa) { const k = kometa; kometa = null; k.priletu(); }
  }
  function krok(d) {
    const Z = S.Z + d;
    if (Z < 1 || Z > 118) { zastav(); return; }
    if (d !== 1) { zrusKometu(); vyberPrvek(Z); return; }
    zrusKometu();
    // text se změní hned, oblak až po příletu elektronu
    S.Z = Z;
    jednoduchyUI(prvek());
    document.title = `${prvek().nazev} – Orbitárium`;
    zapisHash();
    const W = fx.clientWidth, H = fx.clientHeight;
    const a = -Math.PI / 2 + (Math.random() * 0.9 + 0.25) * (Math.random() < 0.5 ? -1 : 1);
    const L = Math.hypot(W, H) * 0.6;
    const o = R ? R.promitni([0, 0, 0], cssW, cssH) : [W / 2, H / 2];
    const from = [o[0] + Math.cos(a) * L, o[1] + Math.sin(a) * L];
    const strana = Math.random() < 0.5 ? -1 : 1;
    const ctrl = [(from[0] + o[0]) / 2 - Math.sin(a) * L * 0.35 * strana, (from[1] + o[1]) / 2 + Math.cos(a) * L * 0.35 * strana];
    const barva = $('#jedn').style.getPropertyValue('--ac') || '255,255,255';
    kometa = {
      t0: performance.now(), dur: S.kometaMs || 1050, from, ctrl, barva,
      priletu: () => {
        vyberPrvek(Z, true);
        zablesky.push({ t0: performance.now(), barva });
      },
    };
  }
  function kresliFx(now) {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const W = fx.clientWidth, H = fx.clientHeight;
    if (fx.width !== Math.round(W * d) || fx.height !== Math.round(H * d)) { fx.width = Math.round(W * d); fx.height = Math.round(H * d); }
    g2.setTransform(d, 0, 0, d, 0, 0);
    g2.clearRect(0, 0, W, H);
    g2.globalCompositeOperation = 'lighter';
    const o = R.promitni([0, 0, 0], cssW, cssH) || [W / 2, H / 2];
    if (kometa) {
      const k = kometa;
      const t = Math.max(0, Math.min(1, (now - k.t0) / k.dur));
      const bez = (u) => {
        const v = 1 - u;
        return [v * v * k.from[0] + 2 * v * u * k.ctrl[0] + u * u * o[0], v * v * k.from[1] + 2 * v * u * k.ctrl[1] + u * u * o[1]];
      };
      const e = (u) => { u = Math.max(0, u); return u * u * (1.6 - 0.6 * u); };
      const N = 44;
      g2.lineCap = 'round';
      for (const [sirka, alfa] of [[14, 0.10], [5, 0.55], [1.6, 0.9]]) {
        for (let i = 0; i < N; i++) {
          const u0 = e(t - 0.42 * (i + 1) / N), u1 = e(t - 0.42 * i / N);
          if (u1 <= 0) break;
          const a = bez(u0), b = bez(u1);
          const f = 1 - i / N;
          g2.strokeStyle = alfa > 0.8 ? `rgba(255,255,255,${alfa * f * f})` : `rgba(${k.barva},${alfa * f * f})`;
          g2.lineWidth = 0.4 + sirka * f;
          g2.beginPath(); g2.moveTo(a[0], a[1]); g2.lineTo(b[0], b[1]); g2.stroke();
        }
      }
      const h = bez(e(t));
      const gr = g2.createRadialGradient(h[0], h[1], 0, h[0], h[1], 22);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.18, `rgba(${k.barva},0.9)`);
      gr.addColorStop(1, `rgba(${k.barva},0)`);
      g2.fillStyle = gr;
      g2.beginPath(); g2.arc(h[0], h[1], 22, 0, Math.PI * 2); g2.fill();
      if (t >= 1) { kometa = null; k.priletu(); }
    }
    for (let i = zablesky.length - 1; i >= 0; i--) {
      const z = zablesky[i];
      const t = Math.max(0, (now - z.t0) / 700);
      if (t >= 1) { zablesky.splice(i, 1); continue; }
      const r = 10 + 150 * (1 - Math.pow(1 - t, 3));
      g2.strokeStyle = `rgba(${z.barva},${0.7 * (1 - t)})`;
      g2.lineWidth = 2.5 * (1 - t) + 0.5;
      g2.beginPath(); g2.arc(o[0], o[1], r, 0, Math.PI * 2); g2.stroke();
      const gr = g2.createRadialGradient(o[0], o[1], 0, o[0], o[1], 90);
      gr.addColorStop(0, `rgba(255,255,255,${0.5 * (1 - t)})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g2.fillStyle = gr;
      g2.beginPath(); g2.arc(o[0], o[1], 90, 0, Math.PI * 2); g2.fill();
    }
    g2.globalCompositeOperation = 'source-over';
  }

  function prehraj() {
    if (S.hraje) { zastav(); return; }
    S.hraje = true;
    if (S.Z >= 118) { zrusKometu(); vyberPrvek(1); dalsiKrok = performance.now() + 1400; }
    else dalsiKrok = performance.now();
    jednoduchyUI(prvek());
  }
  function zastav() {
    if (!S.hraje) return;
    S.hraje = false;
    jednoduchyUI(prvek());
  }
  $('#jPlay').addEventListener('click', prehraj);
  $('#jPrev').addEventListener('click', () => { zastav(); krok(-1); });
  $('#jNext').addEventListener('click', () => { zastav(); krok(1); });

  function nastavLab(lab, zHashe) {
    zastav();
    zrusKometu();
    S.lab = lab;
    document.body.classList.toggle('jedn', !lab);
    if (!lab) {
      const o = posledniElektron(prvek());
      S.vyber = { typ: 'orbitaly', orbs: [{ n: o.n, l: o.l, code: o.code }] };
    } else if (!zHashe) {
      S.vyber = { typ: 'orbitaly', orbs: S.vyber.orbs ? S.vyber.orbs : [valencni(prvek())] };
    }
    umistiDock();
    resize();
    prestav(true);
    vykresliUI();
    zapisHash();
  }
  $('#jLab').addEventListener('click', () => nastavLab(true));
  $('#btnJedn').addEventListener('click', () => nastavLab(false));

  /* ---------------- start ---------------- */
  postavTabulku();
  postavMiniTabulku();
  if (!ctiHash()) {
    S.Z = 26;
    S.lab = false;
    const o = posledniElektron(prvek());
    S.vyber = { typ: 'orbitaly', orbs: [{ n: o.n, l: o.l, code: o.code }] };
    S.auto = true;
  }
  document.body.classList.toggle('jedn', !S.lab);
  umistiDock();
  $('#diagHint').innerHTML = vychoziHint();
  resize();
  prestav(true);
  vykresliUI();
  zapisHash();
  if (R) requestAnimationFrame(smycka);

  // pro ladění a snímky
  Object.assign(API, {
    S, cam, VYCHOZI_CAM, R, P, F,
    prestav, vykresliUI, invalidate, nastavLab, vyberPrvek, zrusKometu, zastav, prehraj, uloz, aktualizujDock,
    posledniElektron, zrusFx: () => { zablesky.length = 0; }, kometaLeti: () => !!kometa,
    promitni: (p) => (R ? R.promitni(p, cssW, cssH) : null),
    stage: () => ({ w: cssW, h: cssH }),
    rPeakPm: (Z, n, l) => {
      const p = P.PRVKY[Z - 1];
      const Zeff = P.efektivniNaboj(p.Z, p.konf, n, l);
      return F.radialInfo(n, l, F.zMeritko(n, l, Zeff)).rPeak * F.A0_PM;
    },
    uzlyPm: (Z, n, l) => {
      const p = P.PRVKY[Z - 1];
      const Zeff = P.efektivniNaboj(p.Z, p.konf, n, l);
      return F.radialInfo(n, l, F.zMeritko(n, l, Zeff)).uzly.map((r) => r * F.A0_PM);
    },
  });
  window.Orbitarium = { S, scena, cam, vyberPrvek, vyberOrbitaly, vyberAtom, nastavRezim, nastavRez, invalidate, nastavLab, krok, prehraj, zastav, api: API };
})();
