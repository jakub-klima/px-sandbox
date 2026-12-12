'use strict';
/* Kvantová dílna – simulace částic
   Fotony letí „rychlostí světla“ (600 j/s), elektrony a pozitrony rychlostí odvozenou z kinetické
   energie (relativisticky nasycenou pod c), atomy a molekuly tepelným pohybem.
   Interakce: rezonanční absorpce, spontánní a stimulovaná emise, fotoionizace, rekombinace,
   srážková excitace a ionizace, Comptonův rozptyl, tvorba párů, anihilace, fotoefekt,
   fotodisociace, chemické reakce s aktivační energií, přenos energie a zhášení. */
(function () {
  const KL = window.KL;
  const { HC, KB, ME, SP } = KL;
  const C = 600;
  KL.C_LIGHT = C;
  const R = Math.random;
  const TAU = Math.PI * 2;
  const expRand = (m) => -m * Math.log(1 - R());
  const gaussRand = () => {
    let u = 0, v = 0;
    while (!u) u = R();
    while (!v) v = R();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  };
  KL.gaussRand = gaussRand;

  // rychlost elektronu na obrazovce: roste s √Ek, ale nikdy nedosáhne c
  KL.eSpeed = (KE) => C * Math.tanh(Math.sqrt(Math.max(KE, 0) / 8) / 2.2);
  // tepelná rychlost na obrazovce (stlačená závislost na hmotnosti a teplotě)
  KL.vth = (m, T) => 55 * Math.pow(30 / m, 0.3) * Math.pow(Math.max(T, 1) / 300, 0.3);
  KL.Tof = (m, v) => 300 * Math.pow(v / (55 * Math.pow(30 / m, 0.3)), 1 / 0.3);
  // skutečná rychlost (m/s) z kinetické energie a klidové energie (eV)
  KL.realSpeed = (KE, rest) => {
    const g = 1 + KE / rest;
    return 299792458 * Math.sqrt(1 - 1 / (g * g));
  };
  // tolerance rezonance (eV) – herní „šířka čáry“
  KL.tol = (E) => Math.max(0.006, E * 0.0025);
  // Klein–Nishina: celkový účinný průřez relativně k Thomsonovu
  KL.kn = (E) => {
    const k = E / ME;
    if (k < 1e-3) return 1;
    const l = Math.log(1 + 2 * k);
    return 0.75 * ((1 + k) / (k * k * k) * ((2 * k * (1 + k)) / (1 + 2 * k) - l) + l / (2 * k) - (1 + 3 * k) / ((1 + 2 * k) ** 2));
  };

  KL.HARPOON = {};
  for (const r of KL.REACTIONS) if (r.harpoon) {
    KL.HARPOON[r.a + '|' + r.b] = r.harpoon;
    KL.HARPOON[r.b + '|' + r.a] = r.harpoon;
  }

  const CS = 40; // velikost buňky mřížky

  class World {
    constructor() {
      this.handlers = [];
      this.view = { x0: -800, y0: -450, x1: 800, y1: 450 };
      this.reset();
    }
    on(fn) { this.handlers.push(fn); }
    emit(type, d = {}) {
      d.type = type;
      d.t = this.time;
      for (const h of this.handlers) h(d);
      return d;
    }
    reset() {
      this.ph = []; this.lep = []; this.mat = []; this.fx = [];
      this.mirrors = []; this.plates = []; this.detectors = []; this.emitters = []; this.queue = [];
      this.nid = 1; this.time = 0; this.T = 300; this.B = 0; this.g = 0; this.thermo = 0.35;
      this.F = KL.F_TH;
      this.bounds = null;
      this.lepWallAbsorb = true;
      this.transposed = false;
      this.stats = { photons: 0, electrons: 0, positrons: 0, placed: 0 };
      this.pairHits = new Map();
      this.textBudget = 0;
      this.grid = new Map();
      this.ions = [];
      this.lorentzSeen = false;
    }
    b() { return this.bounds || this.view; }

    // změna tvaru komory při zachování plochy (a tedy hustoty plynu) – komora se přizpůsobí displeji
    reshape(aspect) {
      const b = this.bounds;
      if (!b) return false;
      const w = b.x1 - b.x0, h = b.y1 - b.y0, A = w * h;
      aspect = Math.max(0.45, Math.min(2.4, aspect));
      if (Math.abs(Math.log(aspect / (w / h))) < 0.06) return false;
      const nw = Math.sqrt(A * aspect), nh = A / nw;
      const sx = nw / w, sy = nh / h;
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      const f = (o, kx = 'x', ky = 'y') => { o[kx] = cx + (o[kx] - cx) * sx; o[ky] = cy + (o[ky] - cy) * sy; };
      for (const m of this.mat) f(m);
      for (const p of this.ph) f(p);
      for (const e of this.lep) {
        f(e);
        const tr = e.trail;
        for (let i = 0; i + 1 < tr.length; i += 2) { tr[i] = cx + (tr[i] - cx) * sx; tr[i + 1] = cy + (tr[i + 1] - cy) * sy; }
      }
      for (const fx of this.fx) {
        if (fx.x !== undefined) f(fx);
        if (fx.x1 !== undefined) { f(fx, 'x1', 'y1'); f(fx, 'x2', 'y2'); }
      }
      this.bounds = { x0: cx - nw / 2, y0: cy - nh / 2, x1: cx + nw / 2, y1: cy + nh / 2 };
      return true;
    }
    // prohození os x ↔ y (zrcadlení podle úhlopříčky): scéna na šířku se postaví na výšku,
    // aby na telefonu vyplnila displej. Fyzika se tím nemění.
    transpose() {
      const sw = (o, a = 'x', b = 'y') => { const t = o[a]; o[a] = o[b]; o[b] = t; };
      const swTrail = (tr) => { if (tr) for (let i = 0; i + 1 < tr.length; i += 2) { const t = tr[i]; tr[i] = tr[i + 1]; tr[i + 1] = t; } };
      for (const m of this.mat) { sw(m); sw(m, 'vx', 'vy'); m.ang = Math.PI / 2 - m.ang; }
      for (const p of this.ph) { sw(p); sw(p, 'dx', 'dy'); }
      for (const e of this.lep) { sw(e); sw(e, 'dx', 'dy'); swTrail(e.trail); }
      for (const f of this.fx) {
        if (f.x !== undefined) sw(f);
        if (f.x1 !== undefined) { sw(f, 'x1', 'y1'); sw(f, 'x2', 'y2'); }
      }
      if (this.bounds) { const b = this.bounds; this.bounds = { x0: b.y0, y0: b.x0, x1: b.y1, y1: b.x1 }; }
      for (const p of this.plates) { sw(p); sw(p, 'w', 'h'); }
      for (const d of this.detectors) {
        if (d.shape === 'arc') { sw(d, 'cx', 'cy'); const a1 = d.a1; d.a1 = Math.PI / 2 - d.a2; d.a2 = Math.PI / 2 - a1; }
        else { sw(d); sw(d, 'w', 'h'); }
      }
      for (const m of this.mirrors) { sw(m, 'x1', 'y1'); sw(m, 'x2', 'y2'); sw(m, 'nx', 'ny'); }
      for (const em of this.emitters) if (em.transpose) em.transpose();
      this.transposed = !this.transposed;
    }

    // ------------------------------------------------------------ tvorba částic
    addMatter(sp, x, y, o = {}) {
      const s = SP[sp];
      if (!s) throw new Error('Neznámý druh ' + sp);
      const m = {
        id: this.nid++, k: 'm', sp, x, y, vx: 0, vy: 0, lv: 0, tExc: 0, hot: 0, flash: 0,
        ang: R() * TAU, av: (R() - 0.5) * 1.6, fixed: !!o.fixed, masked: !!o.masked, born: this.time,
      };
      if (o.vx !== undefined) { m.vx = o.vx; m.vy = o.vy; } else if (!m.fixed) this.thermalize(m, o.T || this.T);
      if (o.lv) { m.lv = o.lv; m.tExc = o.tExc !== undefined ? o.tExc : expRand(s.levels[o.lv].tau || 1); }
      this.mat.push(m);
      return m;
    }
    thermalize(m, T) {
      const Ti = (T * (expRand(1) + expRand(1))) / 2;
      const v = KL.vth(SP[m.sp].mass, Ti);
      const a = R() * TAU;
      m.vx = Math.cos(a) * v;
      m.vy = Math.sin(a) * v;
    }
    firePhoton(x, y, dx, dy, E, src = 'laser', o = {}) {
      const p = { id: this.nid++, k: 'ph', x, y, dx, dy, E, src, tested: new Set(o.skip ? [o.skip] : []), age: 0, pair: o.pair || 0, ph0: R() * TAU };
      if (o.tested) for (const id of o.tested) p.tested.add(id);
      this.ph.push(p);
      if (src === 'laser') this.stats.photons++;
      return p;
    }
    fireLepton(kind, x, y, dx, dy, KE, src = 'gun') {
      const l = Math.hypot(dx, dy) || 1;
      const e = {
        id: this.nid++, k: kind, x, y, dx: dx / l, dy: dy / l, KE: Math.max(0.01, KE), src, trail: [], tt: 0,
        hitId: 0, hitT: -9, inside: this.inBounds(x, y, 0), age: 0,
      };
      this.lep.push(e);
      if (src === 'gun') { if (kind === 'e') this.stats.electrons++; else this.stats.positrons++; }
      return e;
    }
    // foton vzniklý v hmotě (zaznamená ho spektrometr)
    emitPhoton(x, y, dx, dy, E, meta) {
      const p = this.firePhoton(x, y, dx, dy, E, meta.how || 'emise', { skip: meta.skip, pair: meta.pair, tested: meta.tested });
      meta.E = E;
      meta.x = x; meta.y = y;
      this.emit('emit', meta);
      return p;
    }
    inBounds(x, y, pad) {
      const b = this.b();
      return x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad;
    }
    count(sp) {
      let n = 0;
      for (const m of this.mat) if (!m.dead && m.sp === sp) n++;
      return n;
    }
    later(dt, fn) { this.queue.push({ t: this.time + dt, fn }); }

    addFx(f) {
      f.t = 0;
      if (this.fx.length < 400) this.fx.push(f);
    }
    addText(x, y, text, color, big) {
      if (this.textBudget > 7) return;
      this.textBudget++;
      this.addFx({ kind: 'text', x, y, text, color, life: big ? 2.4 : 1.7, big });
    }

    // ------------------------------------------------------------ krok simulace
    step(dt) {
      const n = Math.max(1, Math.ceil(dt / 0.011));
      const h = dt / n;
      for (let i = 0; i < n; i++) this.sub(h);
    }
    sub(dt) {
      this.time += dt;
      this.textBudget = Math.max(0, this.textBudget - dt * 2.5);
      if (this.queue.length) {
        const due = this.queue.filter((q) => q.t <= this.time);
        if (due.length) {
          this.queue = this.queue.filter((q) => q.t > this.time);
          for (const q of due) q.fn(this);
        }
      }
      for (const em of this.emitters) {
        if (!em.active) continue;
        em.acc = (em.acc || 0) + em.rate * dt;
        while (em.acc >= 1) { em.acc -= 1; em.fire(this, em); }
      }
      this.moveMatter(dt);
      this.buildGrid();
      this.collide();
      this.stepPhotons(dt);
      this.stepLeptons(dt);
      for (const f of this.fx) f.t += dt;
      for (const d of this.detectors) d.flash = Math.max(0, (d.flash || 0) - dt * 2);
      this.compact();
    }
    compact() {
      const alive = (a) => a.filter((x) => !x.dead);
      if (this.ph.some((x) => x.dead)) this.ph = alive(this.ph);
      if (this.lep.some((x) => x.dead)) this.lep = alive(this.lep);
      if (this.mat.some((x) => x.dead)) this.mat = alive(this.mat);
      if (this.fx.length) this.fx = this.fx.filter((f) => f.t < f.life);
      if (this.ph.length > 900) this.ph.splice(0, this.ph.length - 900);
    }

    // ------------------------------------------------------------ hmota
    moveMatter(dt) {
      const b = this.b();
      const vmax = 420;
      for (const m of this.mat) {
        if (m.dead) continue;
        const s = SP[m.sp];
        m.flash = Math.max(0, m.flash - dt * 2.2);
        if (m.hot) m.hot = m.hot < 0.02 ? 0 : m.hot * Math.exp(-dt / 1.6);
        m.ang += m.av * dt;
        if (m.lv > 0) {
          m.tExc -= dt;
          if (m.tExc <= 0) this.decay(m);
        }
        if (m.fixed) {
          // pevný vodivý terč: chybějící elektron se z okolí rychle doplní
          if (s.type === 'ion' && s.neutral && SP[s.neutral].type === 'atom') {
            m.neutT = (m.neutT || 0) + dt;
            if (m.neutT > 1.2) { m.sp = s.neutral; m.neutT = 0; }
          }
          continue;
        }
        if (this.g) m.vy += this.g * dt;
        const sp2 = m.vx * m.vx + m.vy * m.vy;
        if (sp2 > vmax * vmax) {
          const f = vmax / Math.sqrt(sp2);
          m.vx *= f; m.vy *= f;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const r = s.r;
        if (m.x - r < b.x0) { m.x = b.x0 + r; m.vx = Math.abs(m.vx); }
        if (m.x + r > b.x1) { m.x = b.x1 - r; m.vx = -Math.abs(m.vx); }
        if (m.y - r < b.y0) { m.y = b.y0 + r; m.vy = Math.abs(m.vy); }
        if (m.y + r > b.y1) { m.y = b.y1 - r; m.vy = -Math.abs(m.vy); }
        for (const pl of this.plates) {
          if (m.x > pl.x - r && m.x < pl.x + pl.w + r && m.y > pl.y - r && m.y < pl.y + pl.h + r) {
            const dl = m.x - (pl.x - r), dr = pl.x + pl.w + r - m.x, dtp = m.y - (pl.y - r), db = pl.y + pl.h + r - m.y;
            const mn = Math.min(dl, dr, dtp, db);
            if (mn === dl) { m.x = pl.x - r; m.vx = -Math.abs(m.vx); }
            else if (mn === dr) { m.x = pl.x + pl.w + r; m.vx = Math.abs(m.vx); }
            else if (mn === dtp) { m.y = pl.y - r; m.vy = -Math.abs(m.vy); }
            else { m.y = pl.y + pl.h + r; m.vy = Math.abs(m.vy); }
          }
        }
        if (this.thermo && R() < this.thermo * dt) {
          // Andersenův termostat: srážka s „lázní“ (stěny, okolní plyn)
          if (this.g) {
            const a = R() * TAU, v = KL.vth(s.mass, (this.T * (expRand(1) + expRand(1))) / 2);
            m.vx = Math.cos(a) * v; m.vy = Math.sin(a) * v;
          } else this.thermalize(m, this.T);
        }
      }
    }
    buildGrid() {
      const g = this.grid;
      g.clear();
      this.ions.length = 0;
      for (const m of this.mat) {
        if (m.dead) continue;
        const key = (Math.floor(m.x / CS) + 4000) * 8192 + (Math.floor(m.y / CS) + 4000);
        let c = g.get(key);
        if (!c) g.set(key, (c = []));
        c.push(m);
        if (SP[m.sp].charge) this.ions.push(m);
      }
    }
    near(x, y, r, fn) {
      const x0 = Math.floor((x - r) / CS), x1 = Math.floor((x + r) / CS);
      const y0 = Math.floor((y - r) / CS), y1 = Math.floor((y + r) / CS);
      for (let cx = x0; cx <= x1; cx++)
        for (let cy = y0; cy <= y1; cy++) {
          const c = this.grid.get((cx + 4000) * 8192 + (cy + 4000));
          if (!c) continue;
          for (const m of c) if (!m.dead && fn(m) === false) return;
        }
    }
    tempOf(m) {
      if (m.fixed) return this.T;
      return KL.Tof(SP[m.sp].mass, Math.hypot(m.vx, m.vy));
    }
    collide() {
      for (const a of this.mat) {
        if (a.dead) continue;
        const sa = SP[a.sp];
        this.near(a.x, a.y, sa.r + 40, (b) => {
          if (b.id <= a.id || b.dead || a.dead) return;
          const sb = SP[b.sp];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.01;
          const base = (sa.r + sb.r) * 0.92;
          const hf = KL.HARPOON[a.sp + '|' + b.sp];
          if (d >= base) {
            if (hf && d < base * hf) {
              const nx = dx / d, ny = dy / d;
              const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (rel < 0 && !(a.harpT > this.time) && !(b.harpT > this.time)) {
                a.harpT = b.harpT = this.time + 0.6;
                this.chem(a, b, true, d);
              }
            }
            return;
          }
          if (a.fixed && b.fixed) return;
          const nx = dx / d, ny = dy / d;
          const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          const ma = a.fixed ? 1e9 : sa.mass, mb = b.fixed ? 1e9 : sb.mass;
          const ov = base - d;
          const fa = mb / (ma + mb), fb = ma / (ma + mb);
          if (!a.fixed) { a.x -= nx * ov * fa; a.y -= ny * ov * fa; }
          if (!b.fixed) { b.x += nx * ov * fb; b.y += ny * ov * fb; }
          if (rel >= 0) return;
          const J = (-2 * rel) / (1 / ma + 1 / mb);
          if (!a.fixed) { a.vx -= (J * nx) / ma; a.vy -= (J * ny) / ma; }
          if (!b.fixed) { b.vx += (J * nx) / mb; b.vy += (J * ny) / mb; }
          this.chem(a, b, false, d);
        });
      }
    }

    // ------------------------------------------------------------ chemie a srážkové děje
    chem(a, b, harpoonOnly, dist) {
      const Tc = (this.tempOf(a) + this.tempOf(b)) / 2;
      const kTF = KB * Tc * this.F;
      const sa = SP[a.sp], sb = SP[b.sp];
      // 1) reakce
      const list = KL.REACT_MAP[a.sp + '|' + b.sp];
      if (list) {
        for (const ent of list) {
          if (harpoonOnly && !ent.r.harpoon) continue;
          if (a.lv > 0 || b.lv > 0) { /* vybuzené atomy reagují stejně */ }
          const p = ent.r.s * Math.exp(-ent.r.Ea / kTF);
          if (R() < p) {
            this.react(a, b, ent, Tc, harpoonOnly);
            return;
          }
        }
      }
      if (harpoonOnly) return;
      // 2) rezonanční přenos excitace
      if (this.transfer(a, b) || this.transfer(b, a)) return;
      // 3) zhášení metastabilních hladin srážkou s molekulou
      if (this.quench(a, b) || this.quench(b, a)) return;
      // 4) tepelné děje – řídí je teplota okolního plynu; jednotlivý rychlý fragment
      //    po rozštěpení molekuly nemá dost energie, aby srážkou ionizoval atom
      const Tb = Math.min(Tc, this.T * 1.6 + 150), kTB = KB * Tb * this.F;
      this.thermal(a, kTB, Tb);
      if (!b.dead) this.thermal(b, kTB, Tb);
    }
    transfer(x, y) {
      if (!(x.lv > 0) || y.lv !== 0) return false;
      const sx = SP[x.sp], sy = SP[y.sp];
      if (sx.type !== 'atom' || sy.type !== 'atom' || !sy.hasLevels || x.sp === y.sp) return false;
      // energii předávají hlavně dlouho žijící (metastabilní) atomy – tak „pumpuje“ helium neon
      if (!sx.levels[x.lv].meta) return false;
      const Ex = sx.levels[x.lv].E;
      let best = -1, bd = 0.13;
      for (let j = 1; j < sy.levels.length; j++) {
        const d = Math.abs(sy.levels[j].E - Ex);
        if (d < bd) { bd = d; best = j; }
      }
      if (best < 0 || R() > 0.75) return false;
      const from = x.lv;
      x.lv = 0; x.tExc = 0;
      this.excite(y, best, 'transfer');
      this.emit('transfer', { from: x.sp, to: y.sp, lvFrom: sx.levels[from].label, lvTo: sy.levels[best].label, E: Ex, dE: sy.levels[best].E - Ex, x: y.x, y: y.y });
      this.addFx({ kind: 'zap', x1: x.x, y1: x.y, x2: y.x, y2: y.y, color: '#ffe27a', life: 0.5 });
      return true;
    }
    quench(x, y) {
      if (!(x.lv > 0)) return false;
      const sx = SP[x.sp];
      if (sx.type !== 'atom') return false;
      const L = sx.levels[x.lv];
      if (!L.q || SP[y.sp].type !== 'mol') return false;
      if (R() > L.q) return false;
      x.lv = 0; x.tExc = 0;
      this.emit('quench', { sp: x.sp, level: L.label, E: L.E, by: y.sp, x: x.x, y: x.y });
      this.addFx({ kind: 'ring', x: x.x, y: x.y, color: '#8899aa', r0: 4, r1: 18, life: 0.4 });
      return true;
    }
    thermal(m, kTF, Tc) {
      const s = SP[m.sp];
      if (s.type === 'mol') {
        const p = 0.5 * Math.exp(-s.D / kTF);
        if (p > 1e-9 && R() < p) this.dissociate(m, 'thermal', 0, 0);
        return;
      }
      if (s.type !== 'atom') return;
      if (s.hasLevels && m.lv === 0 && Math.exp(-s.levels[1].E / kTF) > 1e-7) {
        for (let j = 1; j < s.levels.length; j++) {
          if (R() < 0.4 * Math.exp(-s.levels[j].E / kTF)) {
            this.excite(m, j, 'thermal');
            this.emit('thermexc', { sp: m.sp, to: j, level: s.levels[j].label, T: Tc });
            return;
          }
        }
      }
      const pi = 0.25 * Math.exp(-(s.IE - s.levels[m.lv].E) / kTF);
      if (pi > 1e-9 && R() < pi) {
        const a = R() * TAU;
        this.ionizeAtom(m, Math.cos(a), Math.sin(a), Math.max(0.05, KB * Tc * 2), 'thermal');
      }
    }
    react(a, b, ent, Tc, harpoon) {
      const r = ent.r;
      const [A, B] = ent.swap ? [b, a] : [a, b];
      const sa = SP[a.sp], sb = SP[b.sp];
      const ma = sa.mass, mb = sb.mass;
      const cx = (a.x * ma + b.x * mb) / (ma + mb), cy = (a.y * ma + b.y * mb) / (ma + mb);
      const avx = a.fixed ? 0 : a.vx, avy = a.fixed ? 0 : a.vy, bvx = b.fixed ? 0 : b.vx, bvy = b.fixed ? 0 : b.vy;
      const cvx = (avx * ma + bvx * mb) / (ma + mb), cvy = (avy * ma + bvy * mb) / (ma + mb);
      a.dead = b.dead = true;
      const Tp = r.dH < 0 ? Tc + (-r.dH * 0.12) / KB : Math.max(60, Tc - (r.dH * 0.12) / KB);
      const hot = Math.max(0, Math.min(1, -r.dH / 2.2));
      const prods = [];
      if (r.p.length === 1) {
        const m = this.addMatter(r.p[0], cx, cy, { vx: cvx, vy: cvy });
        m.hot = hot;
        prods.push(m);
      } else {
        const ang = R() * TAU, ux = Math.cos(ang), uy = Math.sin(ang);
        r.p.forEach((sp, i) => {
          const s = SP[sp], sg = i ? 1 : -1;
          const v = KL.vth(s.mass, Tp) * 0.8;
          const m = this.addMatter(sp, cx + sg * ux * (s.r + 1), cy + sg * uy * (s.r + 1), { vx: cvx + sg * ux * v, vy: cvy + sg * uy * v });
          m.hot = hot;
          prods.push(m);
        });
      }
      if (harpoon) this.addFx({ kind: 'zap', x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: '#ffe066', life: 0.45 });
      this.addFx({ kind: 'ring', x: cx, y: cy, color: r.dH < 0 ? '#ffb347' : '#88aaff', r0: 4, r1: 26, life: 0.5 });
      this.emit('react', { r, a: A.sp, b: B.sp, x: cx, y: cy, harpoon, prods: prods.map((m) => m.sp), T: Tc });
    }
    dissociate(m, by, excess, Eph) {
      const s = SP[m.sp];
      if (!s.frag) return;
      m.dead = true;
      const T = this.tempOf(m) + (Math.max(0, excess) * 0.12) / KB;
      const ang = R() * TAU, ux = Math.cos(ang), uy = Math.sin(ang);
      const frags = s.frag.map((sp, i) => {
        const fs = SP[sp], sg = i ? 1 : -1;
        const v = KL.vth(fs.mass, T) * 0.8;
        const f = this.addMatter(sp, m.x + sg * ux * (fs.r * 0.8 + 1), m.y + sg * uy * (fs.r * 0.8 + 1), {
          vx: (m.fixed ? 0 : m.vx) + sg * ux * v, vy: (m.fixed ? 0 : m.vy) + sg * uy * v,
        });
        f.hot = Math.max(0, Math.min(1, excess / 2));
        return f;
      });
      this.addFx({ kind: 'burst', x: m.x, y: m.y, color: '#ffd27a', life: 0.5 });
      this.emit('dissociate', { sp: s.key, by, E: Eph, excess, frags: s.frag.slice(), x: m.x, y: m.y });
      return frags;
    }

    // ------------------------------------------------------------ atomové hladiny
    excite(m, lv, by, ln) {
      const s = SP[m.sp];
      const from = m.lv;
      m.lv = lv;
      m.tExc = expRand(s.levels[lv].tau || 1);
      m.flash = 1;
      this.emit('excite', { sp: m.sp, from, to: lv, by, level: s.levels[lv].label, E: s.levels[lv].E - s.levels[from].E, line: ln, x: m.x, y: m.y, meta: s.levels[lv].meta, masked: m.masked });
    }
    decay(m) {
      const s = SP[m.sp];
      const opts = s.down[m.lv];
      const from = m.lv;
      if (!opts || !opts.length) {
        // metastabilní hladina: energie odejde nezářivě (srážka se stěnou)
        m.lv = 0; m.tExc = 0;
        this.emit('relax', { sp: m.sp, level: s.levels[from].label });
        return;
      }
      let tot = 0;
      for (const o of opts) tot += o.A;
      let r = R() * tot, ln = opts[0];
      for (const o of opts) { r -= o.A; if (r <= 0) { ln = o; break; } }
      const a = R() * TAU, dx = Math.cos(a), dy = Math.sin(a);
      const res = m.absLine && m.absLine === ln;
      m.absLine = null;
      m.lv = ln.l;
      if (m.lv > 0) m.tExc = expRand(s.levels[m.lv].tau || 1);
      this.emitPhoton(m.x + dx * (s.r + 2), m.y + dy * (s.r + 2), dx, dy, ln.E, {
        how: 'spont', sp: m.sp, line: ln, from, to: ln.l, skip: m.id, masked: m.masked, resonance: res,
      });
      this.addFx({ kind: 'ring', x: m.x, y: m.y, color: KL.lamCSS(ln.lam, 0.9), r0: s.r, r1: s.r + 22, life: 0.6 });
      if (ln.lam >= 380 && ln.lam <= 750 && !m.masked) this.addText(m.x, m.y - s.r - 8, KL.num(ln.lam, 1) + ' nm', KL.lamCSS(ln.lam));
    }
    stimulate(p, m, ln) {
      const s = SP[m.sp];
      const from = m.lv;
      m.lv = ln.l;
      m.absLine = null;
      if (m.lv > 0) m.tExc = expRand(s.levels[m.lv].tau || 1);
      const off = gaussRand() * 2.5;
      const np = this.emitPhoton(p.x - p.dy * off, p.y + p.dx * off, p.dx, p.dy, p.E, {
        how: 'stim', sp: m.sp, line: ln, from, to: ln.l, skip: m.id, tested: p.tested,
      });
      np.ph0 = p.ph0;
      this.addFx({ kind: 'ring', x: m.x, y: m.y, color: KL.lamCSS(ln.lam, 1), r0: 3, r1: 16, life: 0.35 });
      this.emit('stimulated', { sp: m.sp, line: ln, x: m.x, y: m.y });
    }

    // ------------------------------------------------------------ fotony
    stepPhotons(dt) {
      const v = C * dt;
      const vw = this.view;
      for (const p of this.ph) {
        if (p.dead) continue;
        const ox = p.x, oy = p.y;
        p.x += p.dx * v;
        p.y += p.dy * v;
        p.age += dt;
        for (const mr of this.mirrors) {
          const t = segX(ox, oy, p.x, p.y, mr.x1, mr.y1, mr.x2, mr.y2);
          if (t < 0) continue;
          const ix = ox + (p.x - ox) * t, iy = oy + (p.y - oy) * t;
          if (R() < mr.R) {
            const d = p.dx * mr.nx + p.dy * mr.ny;
            p.dx -= 2 * d * mr.nx;
            p.dy -= 2 * d * mr.ny;
            p.x = ix + p.dx * 0.6;
            p.y = iy + p.dy * 0.6;
            p.tested.clear();
          } else {
            this.emit('mirror-pass', { E: p.E, mirror: mr });
          }
          break;
        }
        for (const pl of this.plates) {
          if (p.x >= pl.x && p.x <= pl.x + pl.w && p.y >= pl.y && p.y <= pl.y + pl.h) {
            this.photoEffect(p, pl, ox, oy);
            break;
          }
        }
        if (p.dead) continue;
        for (const d of this.detectors) {
          if (!d.photons || !hitDet(d, p.x, p.y)) continue;
          if (d.filter && !d.filter(p)) continue;
          p.dead = true;
          d.hits = (d.hits || 0) + 1;
          d.flash = 1;
          d.lastE = p.E;
          this.emit('detect', { det: d, E: p.E, src: p.src, x: p.x, y: p.y, pair: p.pair });
          if (p.pair) {
            const h = this.pairHits.get(p.pair) || [];
            h.push({ x: p.x, y: p.y, det: d });
            this.pairHits.set(p.pair, h);
            if (h.length === 2) this.emit('coincidence', { a: h[0], b: h[1] });
          }
          break;
        }
        if (p.dead) continue;
        if (p.x < vw.x0 - 260 || p.x > vw.x1 + 260 || p.y < vw.y0 - 260 || p.y > vw.y1 + 260) {
          p.dead = true;
          continue;
        }
        // hmota
        this.near(p.x, p.y, 40, (m) => {
          if (p.tested.has(m.id)) return;
          const s = SP[m.sp];
          const dx = m.x - p.x, dy = m.y - p.y;
          if (dx * dx + dy * dy > s.rInt * s.rInt) return;
          p.tested.add(m.id);
          this.photonMatter(p, m);
          if (p.dead) return false;
        });
        if (p.dead || p.E < 1000) continue;
        // Comptonův rozptyl na volných elektronech
        for (const e of this.lep) {
          if (e.dead || e.k !== 'e' || p.tested.has(e.id)) continue;
          const dx = e.x - p.x, dy = e.y - p.y;
          if (dx * dx + dy * dy > 100) continue;
          p.tested.add(e.id);
          if (R() < 0.5 * KL.kn(p.E)) { this.compton(p, e.x, e.y, 0, null, e); break; }
        }
      }
    }
    photonMatter(p, m) {
      const s = SP[m.sp], E = p.E;
      if (s.type === 'atom') {
        if (s.hasLevels) {
          for (const ln of s.down[m.lv]) {
            if (!ln.forbidden && Math.abs(E - ln.E) <= KL.tol(ln.E)) {
              if (R() < 0.85) this.stimulate(p, m, ln);
              return;
            }
          }
          for (const ln of s.up[m.lv]) {
            if (Math.abs(E - ln.E) <= KL.tol(ln.E)) {
              if (R() < 0.92) {
                p.dead = true;
                this.excite(m, ln.u, 'photon', ln);
                m.absLine = ln;
                this.emit('absorb', { sp: m.sp, line: ln, from: ln.l, to: ln.u, E, x: m.x, y: m.y, masked: m.masked });
                this.addFx({ kind: 'ring', x: m.x, y: m.y, color: KL.lamCSS(ln.lam, 1), r0: s.r + 16, r1: s.r, life: 0.4 });
              }
              return;
            }
          }
        }
        const Ib = s.IE - s.levels[m.lv].E;
        if (E >= Ib) this.highEnergy(p, m, s, Ib);
        else this.emit('pass', { sp: m.sp, E });
        return;
      }
      if (s.type === 'ion') {
        // u těžkých prvků vnitřní slupky na chybějícím valenčním elektronu nezávisí
        if (E >= 2000) this.highEnergy(p, m, s, s.Z > 20 && s.IE ? s.IE : Infinity);
        return;
      }
      // molekuly
      if (s.photo && E >= s.photo.min && E < 5000 && R() < s.photo.p(E)) {
        p.dead = true;
        this.dissociate(m, 'photon', E - s.D, E);
        return;
      }
      if (s.ion && E >= s.IE && E < 2000 && R() < 0.5) {
        p.dead = true;
        this.ionizeMol(m, E - s.IE, 'photon', p.dx, p.dy);
        return;
      }
      if (E >= 2000) this.highEnergy(p, m, s, s.IE || 12);
      else this.emit('pass', { sp: m.sp, E });
    }
    highEnergy(p, m, s, Ib) {
      const E = p.E, Z = s.Z;
      let pPE = 0;
      if (Ib !== Infinity && E >= Ib && (s.type === 'atom' || (s.type === 'ion' && s.Z > 20))) {
        pPE = Math.min(0.92, (1.6 * Ib) / E);
        // fotoionizace z vybuzené hladiny má mnohem menší účinný průřez než rezonanční děje
        if (m.lv > 0) pPE *= 0.08;
        if (Z > 40 && E > 1000) pPE += 0.5 * Math.pow(Z / 82, 4) * Math.min(1.5, Math.pow(KL.PB_K_EDGE / E, 3)) * (E >= KL.PB_K_EDGE || m.sp !== 'Pb' ? 1 : 0.25);
      }
      const pC = E >= 2000 ? 0.32 * Math.min(1.2, Math.sqrt(Z / 6)) * KL.kn(E) : 0;
      const pPair = E > 2 * ME ? 0.6 * (Z / 82) ** 2 * Math.pow(1 - (2 * ME) / E, 0.7) : 0;
      let tot = pPE + pC + pPair;
      const sc = tot > 0.97 ? 0.97 / tot : 1;
      const r = R();
      if (r < pPE * sc) this.photoionize(p, m, s, Ib);
      else if (r < (pPE + pC) * sc) this.compton(p, m.x, m.y, Ib === Infinity ? 0 : Ib, m, null);
      else if (r < (pPE + pC + pPair) * sc) this.pairProduce(p, m);
      else this.emit('pass', { sp: m.sp, E });
    }
    photoionize(p, m, s, Ib) {
      p.dead = true;
      let KE = p.E - Ib, xrf = false;
      const isPb = m.sp === 'Pb' || m.sp === 'Pb+';
      if (isPb && p.E >= KL.PB_K_EDGE) { KE = p.E - KL.PB_K_EDGE; xrf = R() < 0.9; }
      let dx, dy;
      if (p.E < 1000) { const a = R() * TAU; dx = Math.cos(a); dy = Math.sin(a); }
      else { const a = Math.atan2(p.dy, p.dx) + gaussRand() * 0.6; dx = Math.cos(a); dy = Math.sin(a); }
      if (s.type === 'ion') {
        const e = this.fireLepton('e', m.x + dx * (s.r + 3), m.y + dy * (s.r + 3), dx, dy, KE, 'ion');
        e.hitId = m.id; e.hitT = this.time;
        this.addFx({ kind: 'burst', x: m.x, y: m.y, color: '#7fdcff', life: 0.45 });
      } else {
        const from = s.levels[m.lv].label;
        this.ionizeAtom(m, dx, dy, KE, 'photon', { E: p.E, Ib, from });
      }
      if (xrf) {
        const a = R() * TAU;
        this.emitPhoton(m.x, m.y, Math.cos(a), Math.sin(a), 74969, { how: 'xrf', sp: 'Pb', skip: m.id });
        this.emit('xrf', { x: m.x, y: m.y });
      }
    }
    ionizeAtom(m, dx, dy, KE, by, extra = {}) {
      const s = SP[m.sp];
      if (!s.ion || !SP[s.ion]) return;
      const fromLv = m.lv;
      m.sp = s.ion; m.lv = 0; m.tExc = 0; m.flash = 1;
      const e = this.fireLepton('e', m.x + dx * (s.r + 3), m.y + dy * (s.r + 3), dx, dy, KE, 'ion');
      e.hitId = m.id; e.hitT = this.time;
      this.addFx({ kind: 'burst', x: m.x, y: m.y, color: '#7fdcff', life: 0.45 });
      this.emit('ionize', Object.assign({ sp: s.key, by, KE, x: m.x, y: m.y, fromLv, masked: m.masked }, extra));
      return e;
    }
    ionizeMol(m, KE, by, dx, dy) {
      const s = SP[m.sp];
      m.sp = s.ion; m.flash = 1;
      const a = Math.atan2(dy || 0, dx || 1) + (R() - 0.5) * 3;
      const e = this.fireLepton('e', m.x + Math.cos(a) * (s.r + 3), m.y + Math.sin(a) * (s.r + 3), Math.cos(a), Math.sin(a), Math.max(0.05, KE), 'ion');
      e.hitId = m.id; e.hitT = this.time;
      this.emit('ionize', { sp: s.key, by, KE, x: m.x, y: m.y });
      return e;
    }
    compton(p, x, y, Ib, m, freeE) {
      const E = p.E, k = E / ME;
      let ct, ratio;
      for (let i = 0; i < 200; i++) {
        ct = 2 * R() - 1;
        ratio = 1 / (1 + k * (1 - ct));
        const f = (ratio * ratio * (ratio + 1 / ratio - (1 - ct * ct))) / 2;
        if (R() < f) break;
      }
      const th = Math.acos(ct) * (R() < 0.5 ? 1 : -1);
      const E2 = E * ratio;
      const c = Math.cos(th), sn = Math.sin(th);
      const ndx = p.dx * c - p.dy * sn, ndy = p.dx * sn + p.dy * c;
      // hybnost elektronu = p_γ − p_γ'
      const pex = E * p.dx - E2 * ndx, pey = E * p.dy - E2 * ndy;
      const ox = p.dx, oy = p.dy;
      p.dx = ndx; p.dy = ndy; p.E = E2;
      p.src = 'compton';
      const KEe = E - E2 - (Ib || 0);
      if (freeE) {
        freeE.KE += E - E2;
        const l = Math.hypot(pex, pey) || 1;
        freeE.dx = pex / l; freeE.dy = pey / l;
      } else if (m && KEe > 0) {
        const s = SP[m.sp];
        const l = Math.hypot(pex, pey) || 1;
        if (s.type === 'atom') this.ionizeAtom(m, pex / l, pey / l, KEe, 'compton');
        else this.fireLepton('e', x + (pex / l) * 8, y + (pey / l) * 8, pex, pey, KEe, 'compton');
      }
      if (m) p.tested.add(m.id);
      this.emit('emit', { how: 'compton', E: E2, sp: m ? m.sp : 'e⁻', x, y });
      this.emit('compton', { E, E2, theta: Math.abs((th * 180) / Math.PI), dLam: HC / E2 - HC / E, x, y, sp: m ? m.sp : 'e⁻', in: [ox, oy] });
      this.addFx({ kind: 'ring', x, y, color: '#aee6ff', r0: 3, r1: 20, life: 0.4 });
    }
    pairProduce(p, m) {
      p.dead = true;
      const KEt = p.E - 2 * ME;
      const f = 0.2 + 0.6 * R();
      const base = Math.atan2(p.dy, p.dx);
      const spread = Math.min(0.9, (ME / p.E) * 1.6);
      const a1 = base + spread * (0.4 + R()), a2 = base - spread * (0.4 + R());
      this.fireLepton('e', m.x, m.y, Math.cos(a1), Math.sin(a1), KEt * f, 'pair');
      this.fireLepton('p', m.x, m.y, Math.cos(a2), Math.sin(a2), KEt * (1 - f), 'pair');
      this.addFx({ kind: 'burst', x: m.x, y: m.y, color: '#ffffff', life: 0.7, big: true });
      this.emit('pair', { E: p.E, KEe: KEt * f, KEp: KEt * (1 - f), x: m.x, y: m.y, sp: m.sp, B: this.B });
    }
    photoEffect(p, pl, ox, oy) {
      p.dead = true;
      const met = KL.METALS[pl.metal];
      if (p.E >= met.W) {
        let nx = 0, ny = 0;
        if (ox < pl.x) nx = -1;
        else if (ox > pl.x + pl.w) nx = 1;
        else if (oy < pl.y) ny = -1;
        else ny = 1;
        const KEmax = p.E - met.W;
        const KE = Math.max(0.01, KEmax * (1 - 0.7 * R() * R()));
        const a = Math.atan2(ny, nx) + (R() - 0.5) * 2;
        const ex = Math.min(Math.max(p.x, pl.x), pl.x + pl.w) + nx * 6, ey = Math.min(Math.max(p.y, pl.y), pl.y + pl.h) + ny * 6;
        const e = this.fireLepton('e', ex, ey, Math.cos(a), Math.sin(a), KE, 'photoeffect');
        e.fromPlate = pl;
        this.addFx({ kind: 'ring', x: ex, y: ey, color: '#7fdcff', r0: 2, r1: 14, life: 0.35 });
        this.emit('photoeffect', { metal: pl.metal, W: met.W, E: p.E, KE, KEmax, plate: pl });
      } else {
        this.addFx({ kind: 'ring', x: p.x, y: p.y, color: 'rgba(255,140,90,0.8)', r0: 2, r1: 9, life: 0.3 });
        this.emit('photoeffect-fail', { metal: pl.metal, W: met.W, E: p.E, plate: pl });
      }
    }

    // ------------------------------------------------------------ elektrony a pozitrony
    stepLeptons(dt) {
      const B = this.B;
      for (const e of this.lep) {
        if (e.dead) continue;
        e.age += dt;
        const q = e.k === 'e' ? -1 : 1;
        const v = KL.eSpeed(e.KE);
        if (B) {
          const pm = Math.sqrt(e.KE * e.KE + 2 * e.KE * ME);
          const rad = (70 * Math.pow(Math.max(pm, 50) / 5000, 0.35)) / Math.abs(B);
          rot(e, ((-q * Math.sign(B) * v) / rad) * dt);
          if (!this.lorentzSeen && e.age > 0.5) { this.lorentzSeen = true; this.emit('lorentz', {}); }
          // ionizační ztráty v plynu komory: dráha se stáčí do spirály (jako v bublinové komoře)
          if (e.age > 1) {
            e.KE *= Math.exp(-dt / 2.5);
            if (e.KE < 2) {
              e.dead = true;
              if (q > 0) this.annihilate(e, null, e.x, e.y, 'atom', null);
              else this.addFx({ kind: 'ring', x: e.x, y: e.y, color: '#7fdcff', r0: 2, r1: 9, life: 0.4 });
              continue;
            }
          }
        }
        // coulombovské přitahování (elektron → kladné ionty, pozitron → elektrony)
        if (q < 0) {
          for (const m of this.ions) this.steer(e, m.x, m.y, dt);
        } else {
          for (const o of this.lep) if (o.k === 'e' && !o.dead) this.steer(e, o.x, o.y, dt);
        }
        const ox = e.x, oy = e.y;
        e.x += e.dx * v * dt;
        e.y += e.dy * v * dt;
        e.tt += dt;
        if (e.tt > 0.025) {
          e.tt = 0;
          e.trail.push(e.x, e.y);
          const max = B ? 260 : 44;
          if (e.trail.length > max) e.trail.splice(0, e.trail.length - max);
        }
        // překážky
        for (const pl of this.plates) {
          if (e.x >= pl.x && e.x <= pl.x + pl.w && e.y >= pl.y && e.y <= pl.y + pl.h) {
            e.dead = true;
            this.emit('plate-hit', { plate: pl, KE: e.KE, k: e.k });
            break;
          }
        }
        for (const mr of this.mirrors) if (segX(ox, oy, e.x, e.y, mr.x1, mr.y1, mr.x2, mr.y2) >= 0) e.dead = true;
        for (const d of this.detectors) {
          if (d.leptons && hitDet(d, e.x, e.y)) {
            e.dead = true;
            d.hits = (d.hits || 0) + 1;
            d.flash = 1;
            this.emit('detect-lepton', { det: d, KE: e.KE, k: e.k });
          }
        }
        if (e.dead) continue;
        const inside = this.inBounds(e.x, e.y, 0);
        if (e.inside && !inside && this.lepWallAbsorb) { e.dead = true; this.emit('wall', { k: e.k, KE: e.KE }); continue; }
        if (inside) e.inside = true;
        const vw = this.view;
        if (e.x < vw.x0 - 120 || e.x > vw.x1 + 120 || e.y < vw.y0 - 120 || e.y > vw.y1 + 120) { e.dead = true; continue; }
        // srážky s hmotou
        this.near(e.x, e.y, 30, (m) => {
          const s = SP[m.sp];
          const dx = m.x - e.x, dy = m.y - e.y, rr = s.r + 4;
          if (dx * dx + dy * dy > rr * rr) return;
          if (e.hitId === m.id && this.time - e.hitT < 0.5) return;
          e.hitId = m.id; e.hitT = this.time;
          this.leptonMatter(e, m);
          if (e.dead) return false;
        });
        if (e.dead) continue;
        if (q > 0) {
          for (const o of this.lep) {
            if (o.dead || o.k !== 'e') continue;
            const dx = o.x - e.x, dy = o.y - e.y;
            if (dx * dx + dy * dy < 100) { this.annihilate(e, o, (e.x + o.x) / 2, (e.y + o.y) / 2, 'electron'); break; }
          }
        }
      }
    }
    steer(e, tx, ty, dt) {
      const dx = tx - e.x, dy = ty - e.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 14000 || d2 < 1) return;
      const d = Math.sqrt(d2);
      const cr = e.dx * dy - e.dy * dx; // znaménko určuje stranu
      const ang = Math.min(0.2, (180 * dt) / ((d + 10) * (e.KE + 0.5)));
      rot(e, cr > 0 ? ang : -ang);
    }
    scatter(e, spread) {
      rot(e, gaussRand() * spread);
    }
    leptonMatter(e, m) {
      const s = SP[m.sp];
      const KE = e.KE;
      const pos = e.k === 'p';
      if (pos && s.type !== 'ion' && KE < 80 && R() < 0.45) {
        // pozitron anihiluje s elektronem obalu
        if (s.type === 'atom' && s.ion && SP[s.ion]) { m.sp = s.ion; m.lv = 0; m.tExc = 0; }
        this.annihilate(e, null, e.x, e.y, 'atom', s.key);
        return;
      }
      if (s.type === 'ion') {
        if (!pos && KE < 6 && R() < 0.65 / (1 + KE * 0.35)) { this.recombine(e, m); return; }
        this.scatter(e, pos ? 1.4 : 0.9);
        return;
      }
      if (s.type === 'atom') {
        const cur = m.lv, Ec = s.levels[cur].E, Ib = s.IE - Ec;
        const opts = [];
        for (let j = cur + 1; j < s.levels.length; j++) {
          const dE = s.levels[j].E - Ec;
          // účinný průřez je největší kousek nad prahem – energie elektronu se dá „ladit“
          if (dE > 0 && dE <= KE) opts.push({ j, dE, w: 0.3 + Math.exp(3 * (dE / KE - 1)) });
        }
        if (KE >= Ib) opts.push({ ion: true, w: 0.7 });
        // vybuzených atomů je ve skutečném plynu málo, další srážkový krok je proto vzácnější
        if (opts.length && R() < (cur > 0 ? 0.2 : 0.72)) {
          let tot = 0;
          for (const o of opts) tot += o.w;
          let r = R() * tot, ch = opts[0];
          for (const o of opts) { r -= o.w; if (r <= 0) { ch = o; break; } }
          if (ch.ion) {
            const rem = KE - Ib, sec = rem * R() * 0.45;
            e.KE = Math.max(0.02, rem - sec);
            this.scatter(e, 0.8);
            const a = R() * TAU;
            this.ionizeAtom(m, Math.cos(a), Math.sin(a), Math.max(0.05, sec), pos ? 'positron' : 'electron', { KEin: KE });
          } else {
            e.KE = Math.max(0.02, KE - ch.dE);
            this.scatter(e, 0.9);
            this.excite(m, ch.j, pos ? 'positron' : 'electron');
            this.emit('eexcite', { sp: m.sp, to: ch.j, level: s.levels[ch.j].label, dE: ch.dE, KEin: KE, KEout: e.KE, meta: s.levels[ch.j].meta, x: m.x, y: m.y, masked: m.masked });
            this.addFx({ kind: 'ring', x: m.x, y: m.y, color: '#6fd8ff', r0: 3, r1: s.r + 10, life: 0.35 });
          }
          return;
        }
        this.scatter(e, 1.1);
        this.emit('elastic', { sp: m.sp, KE, k: e.k, below: !opts.length, x: m.x, y: m.y });
        return;
      }
      // molekuly
      if (s.ion && KE >= s.IE && R() < 0.5) {
        let loss = s.IE, light = null;
        if (KE >= 18.75 && R() < 0.75) {
          light = R() < 0.62 ? 391.44 : 427.81;
          loss = 18.75;
        }
        const rem = KE - loss, sec = rem * R() * 0.4;
        e.KE = Math.max(0.02, rem - sec);
        this.scatter(e, 0.8);
        this.ionizeMol(m, sec, pos ? 'positron' : 'electron', e.dx, e.dy);
        if (light) {
          const a = R() * TAU;
          this.emitPhoton(m.x, m.y, Math.cos(a), Math.sin(a), HC / light, { how: 'n2', sp: 'N2+', skip: m.id });
          this.addFx({ kind: 'ring', x: m.x, y: m.y, color: KL.lamCSS(light, 0.9), r0: 6, r1: 26, life: 0.6 });
          this.addText(m.x, m.y - 14, KL.num(light, 1) + ' nm', KL.lamCSS(light));
        }
        return;
      }
      if (s.eThr && KE >= s.eThr && s.frag && R() < 0.35) {
        e.KE = Math.max(0.02, KE - s.eThr);
        this.scatter(e, 0.9);
        this.dissociate(m, pos ? 'positron' : 'electron', 0.5, 0);
        return;
      }
      this.scatter(e, 1.1);
      this.emit('elastic', { sp: m.sp, KE, k: e.k, below: true, x: m.x, y: m.y });
    }
    recombine(e, m) {
      const ion = SP[m.sp];
      const base = SP[ion.neutral];
      e.dead = true;
      let lv = 0;
      if (base.type === 'atom' && base.hasLevels) {
        if (base.recomb) {
          let r = R(), i = 0;
          for (; i < base.recomb.length - 1; i++) { r -= base.recomb[i]; if (r <= 0) break; }
          lv = Math.min(i, base.levels.length - 1);
        } else if (R() > 0.4) {
          lv = 1 + Math.floor(R() * (base.levels.length - 1));
        }
      }
      const Eb = base.type === 'atom' ? base.IE - base.levels[lv].E : base.IE || 10;
      const E = e.KE + Eb;
      m.sp = ion.neutral;
      m.lv = lv;
      m.flash = 1;
      if (lv > 0) m.tExc = expRand(base.levels[lv].tau || 1);
      const a = R() * TAU;
      this.emitPhoton(m.x + Math.cos(a) * (base.r + 2), m.y + Math.sin(a) * (base.r + 2), Math.cos(a), Math.sin(a), E, {
        how: 'recomb', sp: base.key, skip: m.id, toLv: lv, level: base.levels ? base.levels[lv].label : '',
      });
      this.addFx({ kind: 'ring', x: m.x, y: m.y, color: '#ffffff', r0: 22, r1: 4, life: 0.45 });
      this.emit('recombine', { sp: base.key, KE: e.KE, E, lv, level: base.levels ? base.levels[lv].label : '', x: m.x, y: m.y, masked: m.masked });
    }
    annihilate(pos, el, x, y, withWhat, sp) {
      pos.dead = true;
      if (el) el.dead = true;
      const E = ME + (pos.KE + (el ? el.KE : 0)) / 2;
      const a = R() * TAU, dx = Math.cos(a), dy = Math.sin(a);
      const pair = this.nid++;
      this.emitPhoton(x, y, dx, dy, E, { how: 'annih', sp: 'e⁺e⁻', pair });
      this.emitPhoton(x, y, -dx, -dy, E, { how: 'annih', sp: 'e⁺e⁻', pair });
      this.addFx({ kind: 'burst', x, y, color: '#ff9bf0', life: 0.8, big: true });
      this.emit('annihilate', { x, y, with: withWhat, sp, E });
    }

    // ------------------------------------------------------------ pomocné
    pick(x, y, r) {
      let best = null, bd = Infinity;
      for (const m of this.mat) {
        const d = Math.hypot(m.x - x, m.y - y) - SP[m.sp].r;
        if (d < r && d < bd) { bd = d; best = m; }
      }
      for (const e of this.lep) {
        const d = Math.hypot(e.x - x, e.y - y) - 3;
        if (d < r && d < bd) { bd = d; best = e; }
      }
      return best;
    }
    erase(x, y, r) {
      let n = 0;
      for (const arr of [this.mat, this.lep, this.ph]) for (const o of arr) {
        if ((o.x - x) ** 2 + (o.y - y) ** 2 < r * r && !o.fixedScene) { o.dead = true; n++; }
      }
      return n;
    }
    addMirror(x1, y1, x2, y2, Rf, label) {
      const l = Math.hypot(x2 - x1, y2 - y1);
      const m = { x1, y1, x2, y2, R: Rf, nx: -(y2 - y1) / l, ny: (x2 - x1) / l, label };
      this.mirrors.push(m);
      return m;
    }
    addPlate(metal, x, y, w, h) {
      const p = { metal, x, y, w, h };
      this.plates.push(p);
      return p;
    }
    addDetector(o) {
      const d = Object.assign({ id: this.nid++, hits: 0, photons: true, shape: 'rect' }, o);
      this.detectors.push(d);
      return d;
    }
  }

  function rot(e, a) {
    const c = Math.cos(a), s = Math.sin(a);
    const dx = e.dx * c - e.dy * s, dy = e.dx * s + e.dy * c;
    const l = Math.hypot(dx, dy) || 1;
    e.dx = dx / l; e.dy = dy / l;
  }
  // průsečík úseček; vrací parametr t na první úsečce nebo −1
  function segX(ax, ay, bx, by, cx, cy, dx, dy) {
    const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-9) return -1;
    const t = ((cx - ax) * sy - (cy - ay) * sx) / den;
    const u = ((cx - ax) * ry - (cy - ay) * rx) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
  }
  function hitDet(d, x, y) {
    if (d.shape === 'arc') {
      const dx = x - d.cx, dy = y - d.cy, r = Math.hypot(dx, dy);
      if (r < d.r1 || r > d.r2) return false;
      let a = Math.atan2(dy, dx) - d.a1;
      a = ((a % TAU) + TAU) % TAU;
      return a <= d.a2 - d.a1;
    }
    return x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h;
  }
  KL.hitDet = hitDet;
  KL.World = World;
})();
