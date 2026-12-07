/* Orbitárium – vlnové funkce.
 * Vodíku podobné orbitaly ψ = R_nl(r)·Y_lm(θ, φ) s reálnými kulovými funkcemi.
 * Radiální část je škálovaná efektivním nábojem tak, aby střední poloměr
 * odpovídal Slaterovu orbitalu se Slaterovými pravidly (n*, Z_eff). */
(function (global) {
  'use strict';
  const P = global.Prvky;
  const A0_PM = 52.917721;
  const TW = 2048;            // počet vzorků radiální tabulky
  const FACT = [1];
  for (let i = 1; i <= 20; i++) FACT[i] = FACT[i - 1] * i;

  /* ---------- reálné kulové funkce (normované) ---------- */
  function realY(code, x, y, z) {
    switch (code) {
      case 0: return 0.28209479177387814;
      case 1: return 0.4886025119029199 * y;
      case 2: return 0.4886025119029199 * z;
      case 3: return 0.4886025119029199 * x;
      case 4: return 1.0925484305920792 * x * y;
      case 5: return 1.0925484305920792 * y * z;
      case 6: return 0.31539156525252005 * (3 * z * z - 1);
      case 7: return 1.0925484305920792 * x * z;
      case 8: return 0.5462742152960396 * (x * x - y * y);
      case 9: return 0.5900435899266435 * y * (3 * x * x - y * y);
      case 10: return 2.890611442640554 * x * y * z;
      case 11: return 0.4570457994644658 * y * (5 * z * z - 1);
      case 12: return 0.3731763325901154 * z * (5 * z * z - 3);
      case 13: return 0.4570457994644658 * x * (5 * z * z - 1);
      case 14: return 1.445305721320277 * z * (x * x - y * y);
      case 15: return 0.5900435899266435 * x * (x * x - 3 * y * y);
    }
    return 0;
  }

  // maximum |Y| pro každou funkci (numericky, jednou při startu)
  const MAX_Y = new Float64Array(16);
  (function () {
    const NT = 240, NP = 480;
    for (let i = 0; i <= NT; i++) {
      const th = Math.PI * i / NT, st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j < NP; j++) {
        const ph = 2 * Math.PI * j / NP;
        const x = st * Math.cos(ph), y = st * Math.sin(ph);
        for (let c = 0; c < 16; c++) {
          const v = Math.abs(realY(c, x, y, ct));
          if (v > MAX_Y[c]) MAX_Y[c] = v;
        }
      }
    }
  })();

  /* ---------- radiální část ---------- */
  function laguerre(k, a, x) {
    if (k === 0) return 1;
    let L0 = 1, L1 = 1 + a - x;
    for (let i = 1; i < k; i++) {
      const L2 = ((2 * i + 1 + a - x) * L1 - (i + a) * L0) / (i + 1);
      L0 = L1; L1 = L2;
    }
    return L1;
  }

  function radialR(n, l, Z, r) {
    const rho = 2 * Z * r / n;
    const k = n - l - 1;
    const N = Math.sqrt(Math.pow(2 * Z / n, 3) * FACT[k] / (2 * n * FACT[n + l]));
    return N * Math.pow(rho, l) * Math.exp(-rho / 2) * laguerre(k, 2 * l + 1, rho);
  }

  /** Náboj použitý ve vodíkovém orbitalu tak, aby <r> odpovídal Slaterovu orbitalu. */
  function zMeritko(n, l, zeff) {
    const ns = P.N_HVEZDA[n];
    return (3 * n * n - l * (l + 1)) * zeff / ((2 * ns + 1) * ns);
  }

  const cacheRad = new Map();
  /** Radiální informace: kumulativní pravděpodobnost, uzly, maximum, poloměry. */
  function radialInfo(n, l, Z) {
    const key = n + ',' + l + ',' + Z.toFixed(5);
    if (cacheRad.has(key)) return cacheRad.get(key);
    const rStred = (3 * n * n - l * (l + 1)) / (2 * Z);
    const rHor = 5 * rStred + 12 / Z;
    const M = 6000;
    const dr = rHor / M;
    let cum = 0;
    const cumArr = new Float64Array(M + 1);
    let prev = radialR(n, l, Z, 0);
    let pMax = 0, rPeak = 0;
    const uzly = [];
    for (let i = 1; i <= M; i++) {
      const r = i * dr;
      const R = radialR(n, l, Z, r);
      const p = r * r * R * R;
      cum += p * dr;
      cumArr[i] = cum;
      if (p > pMax) { pMax = p; rPeak = r; }
      if (i > 1 && R * prev < 0) uzly.push(r - dr * R / (R - prev));
      prev = R;
    }
    const kvantil = (q) => {
      const cil = q * cum;
      for (let i = 1; i <= M; i++) if (cumArr[i] >= cil) return i * dr;
      return rHor;
    };
    const info = {
      n, l, Z, rStred, rPeak, uzly, rHor,
      r90: kvantil(0.90), r99: kvantil(0.99), r995: kvantil(0.995), r9999: kvantil(0.9999),
      rKonec: kvantil(1 - 1e-7),
    };
    cacheRad.set(key, info);
    return info;
  }

  /* ---------- barvy ---------- */
  const FAZE_PLUS = [1.0, 0.56, 0.20];
  const FAZE_MINUS = [0.20, 0.58, 1.0];
  const PALETA = [
    [1.0, 0.55, 0.22], [0.25, 0.75, 1.0], [0.55, 0.95, 0.45], [1.0, 0.38, 0.55],
    [0.72, 0.52, 1.0], [1.0, 0.86, 0.30], [0.30, 1.0, 0.85],
  ];
  const BARVA_SLUPKY = [
    [1.00, 0.36, 0.30], [1.00, 0.62, 0.22], [0.98, 0.88, 0.30], [0.45, 0.92, 0.45],
    [0.25, 0.85, 0.95], [0.38, 0.55, 1.00], [0.78, 0.45, 1.00],
  ];
  const ztmav = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  /* ---------- sestavení scény pro GPU ----------
   * Sada (set) obsahuje radiální tabulky (řádky RGBA float) a komponenty:
   *   ang >= 0  … ψ_i = R(r)·Y_ang·amp, hustota ψ², barva podle znaménka
   *   ang = -1  … předpočtená kulově symetrická hustota (A) a barva (RGB)
   */
  function radialniRadek(n, l, Z, rmax, vaha, kvadrat) {
    const row = new Float32Array(TW);
    for (let i = 0; i < TW; i++) {
      const u = i / (TW - 1);
      const r = rmax * u * u;
      const R = radialR(n, l, Z, r);
      row[i] = vaha === 'r' ? R * r : R;
    }
    return row;
  }

  /**
   * Jednotlivé orbitaly.
   * orbs: [{n, l, code, Zeff}], volby: {velicina: 'rho' | 'r2rho', faze: bool}
   */
  function sadaOrbitalu(orbs, volby) {
    const r2 = volby.velicina === 'r2rho';
    const radky = [];
    const mapa = new Map();
    const komponenty = [];
    let rScene = 0;
    const vice = orbs.length > 1;
    const podslupky = [];
    orbs.forEach((o) => {
      const Zr = zMeritko(o.n, o.l, o.Zeff);
      const info = radialInfo(o.n, o.l, Zr);
      const key = o.n + ',' + o.l;
      if (!mapa.has(key)) {
        const rmax = info.rKonec * 1.05;
        const data = radialniRadek(o.n, o.l, Zr, rmax, r2 ? 'r' : '');
        let mx = 0;
        for (let i = 0; i < TW; i++) mx = Math.max(mx, Math.abs(data[i]));
        const rgba = new Float32Array(TW * 4);
        for (let i = 0; i < TW; i++) rgba[i * 4] = data[i] / mx;
        mapa.set(key, radky.length);
        radky.push({ rgba, rmax });
        podslupky.push(key);
      }
      rScene = Math.max(rScene, r2 ? info.r99 * 1.08 : info.r995);
    });
    // barvy: jedna podslupka => fáze teplá/studená; více orbitalů => každý svou barvou
    orbs.forEach((o, i) => {
      let A, B;
      if (!vice) { A = FAZE_PLUS; B = FAZE_MINUS; }
      else {
        const c = PALETA[i % PALETA.length];
        A = c; B = volby.faze ? ztmav(c, 0.42) : c;
      }
      if (!volby.faze && !vice) { A = [0.62, 0.86, 1.0]; B = A; }
      if (volby.barvy) { A = volby.barvy[0]; B = volby.barvy[1]; }
      const ri = mapa.get(o.n + ',' + o.l);
      komponenty.push({ row: ri, rmax: radky[ri].rmax, ang: o.code, amp: 1 / MAX_Y[o.code], colA: A, colB: B, w: 1 });
    });
    return { radky, komponenty, rScene, druh: 'orbitaly' };
  }

  /**
   * Celý atom. podslupky: [{n, l, e, Zeff}]
   * Plně (nebo rovnoměrně) obsazená část podslupky je kulově symetrická
   * (Unsöldův teorém); zbylé elektrony se kreslí v konkrétních orbitalech.
   */
  function sadaAtomu(podslupky, volby) {
    const r2 = volby.velicina === 'r2rho';
    let rmax = 0, rScene = 0, vnejsi = 0;
    const casti = podslupky.map((p) => {
      const Zr = zMeritko(p.n, p.l, p.Zeff);
      const info = radialInfo(p.n, p.l, Zr);
      rmax = Math.max(rmax, info.rKonec * 1.05);
      if (info.rStred > vnejsi) { vnejsi = info.rStred; rScene = r2 ? info.r99 * 1.05 : info.r99; }
      const obs = P.hund(p.l, p.e);
      const minObs = Math.min.apply(null, obs);
      const extra = [];
      P.ORBITALY[p.l].forEach((orb, i) => { if (obs[i] > minObs) extra.push({ code: orb.code, e: obs[i] - minObs }); });
      return { p, Zr, info, sfericke: minObs * (2 * p.l + 1), extra, barva: BARVA_SLUPKY[p.n - 1] };
    });
    // radiální hodnoty všech podslupek
    const Rtab = casti.map((c) => radialniRadek(c.p.n, c.p.l, c.Zr, rmax, r2 ? 'r' : ''));
    // v režimu r²|ψ|² má každá slupka (n) vlastní normalizaci, aby byly vidět všechny vrstvy
    const kSlupky = new Float64Array(8).fill(1);
    if (r2) {
      const mx = new Float64Array(8);
      for (let i = 0; i < TW; i++) {
        const sum = new Float64Array(8);
        casti.forEach((c, k) => {
          const R2 = Rtab[k][i] * Rtab[k][i];
          let e = c.sfericke / (4 * Math.PI);
          c.extra.forEach((x) => { e += x.e * MAX_Y[x.code] * MAX_Y[x.code]; });
          sum[c.p.n] += e * R2;
        });
        for (let n = 1; n < 8; n++) if (sum[n] > mx[n]) mx[n] = sum[n];
      }
      // slupky s málo elektrony (typicky vnější s) trochu ztlumit, ať nepřekryjí vnitřek
      const eN = new Float64Array(8);
      casti.forEach((c) => { eN[c.p.n] += c.p.e; });
      const eMax = Math.max.apply(null, eN);
      for (let n = 1; n < 8; n++) if (mx[n] > 0) kSlupky[n] = Math.pow(eN[n] / eMax, 0.35) / mx[n];
    }
    casti.forEach((c, k) => {
      const f = kSlupky[c.p.n];
      if (f !== 1) { const q = Math.sqrt(f); for (let i = 0; i < TW; i++) Rtab[k][i] *= q; }
    });
    const agg = new Float32Array(TW * 4);
    let maxTot = 0;
    for (let i = 0; i < TW; i++) {
      let a = 0, cr = 0, cg = 0, cb = 0, tot = 0;
      casti.forEach((c, k) => {
        const R2 = Rtab[k][i] * Rtab[k][i];
        const d = c.sfericke * R2 / (4 * Math.PI);
        a += d; cr += c.barva[0] * d; cg += c.barva[1] * d; cb += c.barva[2] * d;
        let e = 0;
        c.extra.forEach((x) => { e += x.e * R2 * MAX_Y[x.code] * MAX_Y[x.code]; });
        tot += d + e;
      });
      agg[i * 4] = cr; agg[i * 4 + 1] = cg; agg[i * 4 + 2] = cb; agg[i * 4 + 3] = a;
      if (tot > maxTot) maxTot = tot;
    }
    const K = 1 / maxTot;
    for (let i = 0; i < TW * 4; i++) agg[i] *= K;
    const radky = [{ rgba: agg, rmax }];
    const komponenty = [{ row: 0, rmax, ang: -1, amp: 1, colA: [1, 1, 1], colB: [1, 1, 1], w: 1 }];
    const sK = Math.sqrt(K);
    casti.forEach((c, k) => {
      if (!c.extra.length) return;
      const rgba = new Float32Array(TW * 4);
      for (let i = 0; i < TW; i++) rgba[i * 4] = Rtab[k][i] * sK;
      const ri = radky.length;
      radky.push({ rgba, rmax });
      c.extra.forEach((x) => {
        komponenty.push({ row: ri, rmax, ang: x.code, amp: Math.sqrt(x.e), colA: c.barva, colB: c.barva, w: 1 });
      });
    });
    return { radky, komponenty, rScene, druh: 'atom', casti };
  }

  /* ---------- vyhodnocení pole na CPU (zrcadlí shader) ---------- */
  function pole(sada, rScene, mocnina, x, y, z, out) {
    const s = Math.sqrt(x * x + y * y + z * z);
    if (s >= 1) { if (out) out[0] = out[1] = out[2] = 0; return 0; }
    const r = rScene * Math.pow(s, mocnina);
    const inv = s > 1e-9 ? 1 / s : 0;
    const dx = s > 1e-9 ? x * inv : 0, dy = s > 1e-9 ? y * inv : 0, dz = s > 1e-9 ? z * inv : 1;
    let tot = 0, cr = 0, cg = 0, cb = 0;
    for (const c of sada.komponenty) {
      const row = sada.radky[c.row];
      const u = Math.sqrt(r / row.rmax);
      if (u >= 1) continue;
      const fx = u * (TW - 1);
      const i0 = fx | 0, f = fx - i0, i1 = Math.min(i0 + 1, TW - 1);
      const d = row.rgba;
      if (c.ang >= 0) {
        const v = d[i0 * 4] * (1 - f) + d[i1 * 4] * f;
        const psi = v * realY(c.ang, dx, dy, dz) * c.amp;
        const dd = psi * psi * c.w;
        tot += dd;
        const col = psi >= 0 ? c.colA : c.colB;
        cr += col[0] * dd; cg += col[1] * dd; cb += col[2] * dd;
      } else {
        const a = (d[i0 * 4 + 3] * (1 - f) + d[i1 * 4 + 3] * f) * c.amp * c.amp * c.w;
        tot += a;
        if (out) {
          cr += (d[i0 * 4] * (1 - f) + d[i1 * 4] * f) * c.amp * c.amp * c.w;
          cg += (d[i0 * 4 + 1] * (1 - f) + d[i1 * 4 + 1] * f) * c.amp * c.amp * c.w;
          cb += (d[i0 * 4 + 2] * (1 - f) + d[i1 * 4 + 2] * f) * c.amp * c.amp * c.w;
        }
      }
    }
    const fade = 1 - smooth(0.86, 1.0, s);
    if (out) { out[0] = cr * fade; out[1] = cg * fade; out[2] = cb * fade; }
    return tot * fade;
  }
  function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  /** Seřazené hodnoty pole na mřížce pro rychlé hledání prahu „obsahuje X % pravděpodobnosti“. */
  function rozdeleniHodnot(sada, rScene, mocnina, G) {
    G = G || 56;
    const vals = [];
    for (let i = 0; i < G; i++) {
      const x = -1 + (i + 0.5) * 2 / G;
      for (let j = 0; j < G; j++) {
        const y = -1 + (j + 0.5) * 2 / G;
        for (let k = 0; k < G; k++) {
          const z = -1 + (k + 0.5) * 2 / G;
          if (x * x + y * y + z * z >= 1) continue;
          const v = pole(sada, rScene, mocnina, x, y, z, null);
          if (v > 0) vals.push(v);
        }
      }
    }
    const arr = Float64Array.from(vals).sort().reverse();
    const cum = new Float64Array(arr.length);
    let s = 0;
    for (let i = 0; i < arr.length; i++) { s += arr[i]; cum[i] = s; }
    return { arr, cum, total: s };
  }
  function prahPro(rozd, podil) {
    const cil = rozd.total * podil;
    let lo = 0, hi = rozd.cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (rozd.cum[m] < cil) lo = m + 1; else hi = m; }
    return Math.max(rozd.arr[lo] || 1e-6, 1e-9);
  }

  /* ---------- body (Monte Carlo „fotografie“ elektronu) ---------- */
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  /**
   * zdroje: [{n, l, Zeff, code (nebo -1 pro kouli), vaha, colA, colB}]
   * vrací Float32Array [x, y, z, r, g, b] po bodech v souřadnicích scény
   */
  function generujBody(zdroje, pocet, rScene, mocnina, seed) {
    const rand = rng(seed || 12345);
    const out = [];
    const sumW = zdroje.reduce((a, z) => a + z.vaha, 0);
    for (const zd of zdroje) {
      const N = Math.max(60, Math.round(pocet * zd.vaha / sumW));
      const Zr = zMeritko(zd.n, zd.l, zd.Zeff);
      const info = radialInfo(zd.n, zd.l, Zr);
      const M = 3000, rmax = info.rKonec;
      const cdf = new Float64Array(M + 1);
      const rr = new Float64Array(M + 1);
      for (let i = 1; i <= M; i++) {
        const r = rmax * i / M;
        const R = radialR(zd.n, zd.l, Zr, r);
        rr[i] = r;
        cdf[i] = cdf[i - 1] + r * r * R * R;
      }
      const tot = cdf[M];
      const maxY = zd.code >= 0 ? MAX_Y[zd.code] : 1;
      for (let k = 0; k < N; k++) {
        const q = rand() * tot;
        let lo = 1, hi = M;
        while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < q) lo = m + 1; else hi = m; }
        const f = (q - cdf[lo - 1]) / Math.max(1e-30, cdf[lo] - cdf[lo - 1]);
        const r = rr[lo - 1] + (rr[lo] - rr[lo - 1]) * f;
        let x, y, z, Y = 1;
        for (let t = 0; t < 400; t++) {
          z = 2 * rand() - 1;
          const ph = 2 * Math.PI * rand();
          const st = Math.sqrt(1 - z * z);
          x = st * Math.cos(ph); y = st * Math.sin(ph);
          if (zd.code < 0) break;
          Y = realY(zd.code, x, y, z);
          if (rand() * maxY * maxY <= Y * Y) break;
        }
        const s = Math.pow(r / rScene, 1 / mocnina);
        if (s >= 1) continue;
        const R = radialR(zd.n, zd.l, Zr, r);
        const c = (R * Y >= 0) ? zd.colA : zd.colB;
        out.push(x * s, y * s, z * s, c[0], c[1], c[2]);
      }
    }
    return new Float32Array(out);
  }

  // barvy oblaku podle typu podslupky (kladná / záporná fáze)
  const BARVA_L = [
    [[1.00, 0.74, 0.36], [1.00, 0.46, 0.30]],
    [[1.00, 0.42, 0.62], [0.80, 0.45, 1.00]],
    [[0.42, 0.68, 1.00], [0.36, 0.95, 0.92]],
    [[0.74, 0.56, 1.00], [1.00, 0.55, 0.88]],
  ];

  global.Fyzika = {
    BARVA_L,
    A0_PM, TW, MAX_Y, FAZE_PLUS, FAZE_MINUS, PALETA, BARVA_SLUPKY,
    realY, radialR, zMeritko, radialInfo, sadaOrbitalu, sadaAtomu,
    pole, rozdeleniHodnot, prahPro, generujBody,
  };
})(typeof window !== 'undefined' ? window : globalThis);
