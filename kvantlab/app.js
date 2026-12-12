'use strict';
/* Kvantová dílna – ovládání, mise, deník a panely */
(function () {
  const KL = window.KL;
  const { SP, HC, ME } = KL;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = KL.num;
  const R = Math.random;

  // ------------------------------------------------------------ uložený postup
  const SAVE_KEY = 'kvantlab-v1';
  const save = { stars: {}, disc: {}, sound: true, labels: true, voice: true, side: true };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { /* nic */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* nic */ } };

  // ------------------------------------------------------------ zvuk
  const Sound = {
    ctx: null, last: 0, n: 0,
    ensure() {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* bez zvuku */ } }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    blip(freq, dur = 0.12, type = 'sine', vol = 0.05, slide = 0) {
      if (!save.sound || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.last < 0.035) { if (++this.n > 2) return; } else { this.n = 0; this.last = now; }
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, now);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(now);
      o.stop(now + dur + 0.03);
    },
    photon(E) { this.blip(Math.min(2400, Math.max(150, 260 * Math.pow(E / 2, 0.55))), 0.16, 'sine', 0.04); },
    chime() { this.blip(880, 0.25, 'triangle', 0.06); setTimeout(() => this.blip(1320, 0.35, 'triangle', 0.05), 110); },
  };

  // ------------------------------------------------------------ namlouvání (syntéza řeči prohlížeče)
  const Voice = {
    ok: 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
    voice: null,
    speaking: false,
    pick() {
      if (!this.ok) return null;
      const vs = speechSynthesis.getVoices().filter((v) => /^cs/i.test(v.lang));
      // přirozené (online) hlasy znějí nejlépe
      vs.sort((a, b) => (/natural|online|neural/i.test(b.name) ? 1 : 0) - (/natural|online|neural/i.test(a.name) ? 1 : 0));
      this.voice = vs[0] || null;
      return this.voice;
    },
    has() { return !!(this.voice || this.pick()); },
    // úprava textu, aby ho hlas přečetl srozumitelně
    prep(html) {
      const d = document.createElement('div');
      const subL = { k: ' ká', n: ' en', C: ' cé' };
      d.innerHTML = html.replace(/<sub>([knC])<\/sub>/g, (x, c) => subL[c]).replace(/<li>/g, '<li>. ').replace(/<\/(p|li|div|ul|h2)>/g, '. ');
      let t = d.textContent;
      const sub = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', 'ₖ': ' ká' };
      const sup = { '⁰': '0', '¹': '1', '²': '2', '³': '3' };
      t = t
        .replace(/E\s?=\s?mc²/g, 'E rovná se m c na druhou')
        .replace(/n²/g, 'n na druhou')
        .replace(/e⁻/g, 'elektron').replace(/e⁺/g, 'pozitron')
        .replace(/([A-Za-z])⁺/g, '$1 plus').replace(/([A-Za-z])⁻/g, '$1 minus')
        .replace(/(\d+(?:,\d+)?)\s*(MeV|keV|eV|nm|pm|µm|km|K|s|%)(?![\wáéíóúůýčďěňřšťž])/g, (x, n, u) => n + ' ' + unitWord(n, u))
        .replace(/\bE\s?=\s?/g, 'E rovná se ').replace(/\s=\s/g, ' rovná se ').replace(/\s\/\s/g, ' lomeno ')
        .replace(/∞/g, 'nekonečno').replace(/\s\+\s/g, ' plus ').replace(/(\d)\s?–\s?(\d)/g, '$1 až $2')
        .replace(/\bhf\b/g, 'há ef')
        .replace(/Δλ/g, 'delta lambda').replace(/λ/g, 'lambda').replace(/θ/g, 'théta')
        .replace(/[₀₁₂₃₄ₖ]/g, (c) => sub[c]).replace(/[⁰¹²³]/g, (c) => sup[c])
        .replace(/→|↔/g, ' na ').replace(/≤/g, ' nejvýš ').replace(/≥/g, ' aspoň ').replace(/×/g, ' krát ')
        .replace(/−/g, 'minus ').replace(/[„“"🎯📘👉☀️⚡⚛🌡∞]/g, '')
        .replace(/:\s*\./g, '.').replace(/\s+([.,])/g, '$1').replace(/(\.\s*){2,}/g, '. ').replace(/\s+/g, ' ');
      return t.trim();
    },
    say(html) {
      if (!this.ok) return false;
      this.stop();
      const v = this.voice || this.pick();
      const text = this.prep(html);
      // po větách – dlouhé promluvy některé prohlížeče utnou
      const parts = text.match(/[^.!?]+[.!?]*/g) || [text];
      let left = parts.length;
      this.speaking = true;
      syncVoiceBtn();
      for (const part of parts) {
        if (!part.trim()) { left--; continue; }
        const u = new SpeechSynthesisUtterance(part.trim());
        u.lang = 'cs-CZ';
        try { if (v) u.voice = v; } catch (e) { /* jen jazyk */ }
        u.rate = 1.02;
        u.onend = u.onerror = () => { if (--left <= 0) { this.speaking = false; syncVoiceBtn(); } };
        speechSynthesis.speak(u);
      }
      return true;
    },
    stop() {
      if (!this.ok) return;
      speechSynthesis.cancel();
      this.speaking = false;
      syncVoiceBtn();
    },
  };
  // české tvary jednotek: 1 nanometr, 2 nanometry, 5 nanometrů, 1,5 nanometru
  const UNITS = {
    MeV: ['megaelektronvolt', 'megaelektronvolty', 'megaelektronvoltů', 'megaelektronvoltu'],
    keV: ['kiloelektronvolt', 'kiloelektronvolty', 'kiloelektronvoltů', 'kiloelektronvoltu'],
    eV: ['elektronvolt', 'elektronvolty', 'elektronvoltů', 'elektronvoltu'],
    nm: ['nanometr', 'nanometry', 'nanometrů', 'nanometru'],
    pm: ['pikometr', 'pikometry', 'pikometrů', 'pikometru'],
    'µm': ['mikrometr', 'mikrometry', 'mikrometrů', 'mikrometru'],
    km: ['kilometr', 'kilometry', 'kilometrů', 'kilometru'],
    K: ['kelvin', 'kelviny', 'kelvinů', 'kelvinu'],
    s: ['sekunda', 'sekundy', 'sekund', 'sekundy'],
    '%': ['procento', 'procenta', 'procent', 'procenta'],
  };
  function unitWord(n, u) {
    const f = UNITS[u];
    if (n.includes(',')) return f[3];
    const v = parseInt(n, 10);
    return v === 1 ? f[0] : v >= 2 && v <= 4 ? f[1] : f[2];
  }
  if (Voice.ok) {
    Voice.pick();
    // hlasy se načítají až chvíli po startu – úvod, který už je otevřený, přečteme dodatečně
    speechSynthesis.onvoiceschanged = () => {
      if (!Voice.pick()) return;
      const note = document.getElementById('voiceNote');
      if (note) note.remove();
      if (app.pendingBrief && !$('#modal').hidden && save.voice && !Voice.speaking) narrateBrief(app.pendingBrief);
      app.pendingBrief = null;
    };
  }
  function syncVoiceBtn() {
    const b = document.getElementById('bVoice');
    if (b) {
      b.textContent = save.voice ? '🗣' : '🤐';
      b.classList.toggle('on', Voice.speaking);
      b.title = save.voice ? 'Namlouvání úvodů misí: zapnuto (klikni pro vypnutí)' : 'Namlouvání úvodů misí: vypnuto';
    }
    const rb = document.querySelector('#modalCard [data-a="read"]');
    if (rb) rb.textContent = Voice.speaking ? '⏹ Zastavit čtení' : '🔊 Přečíst nahlas';
  }
  function narrateBrief(m) {
    return Voice.say(`${m.title}. ${m.short}. ${m.brief} ${m.how ? 'Jak na to: ' + m.how : ''}`);
  }

  // ------------------------------------------------------------ stav
  const W = new KL.World();
  const rend = new KL.Renderer($('#cv'));
  const app = {
    mode: 'menu', mission: null, ms: null, scene: null, started: false,
    tool: 'photon', burst: 1, speed: 1, paused: false,
    photonE: 1.9, electronKE: 5, positronKE: 20, atomSp: 'H',
    ranges: {}, allowed: [], env: {}, masked: false, atoms: null,
    focus: 'H', selected: null, history: [], bins: new Map(), specN: 0,
    aim: null, ghost: null, eraser: null, hover: null, coach: null, lastDir: { x: 1, y: 0 },
  };
  const TOOLS = {
    photon: { icon: '∿', label: 'Foton', key: '1' },
    electron: { icon: 'e⁻', label: 'Elektron', key: '2' },
    positron: { icon: 'e⁺', label: 'Pozitron', key: '3' },
    atom: { icon: '⚛', label: 'Atom', key: '4' },
    hand: { icon: '✋', label: 'Ruka', key: '5' },
    eraser: { icon: '⌫', label: 'Guma', key: '6' },
  };
  const isGun = (t) => t === 'photon' || t === 'electron' || t === 'positron';
  const ALL_TOOLS = Object.keys(TOOLS);

  // ------------------------------------------------------------ pomocné výpisy
  const spLabel = (sp, masked) => (masked ? 'neznámý atom' : SP[sp] ? SP[sp].formula : sp);
  const lvLabel = (sp, i) => (SP[sp] && SP[sp].levels ? SP[sp].levels[i].label : '');
  const fmtE = KL.fmtE, fmtL = KL.fmtL;
  const fmtV = (v) => (v >= 0.05 * 299792458 ? num(v / 299792458, 3) + ' c' : Math.round(v / 1000).toLocaleString('cs-CZ') + ' km/s');
  const photonDesc = (E) => fmtL(HC / E) + ' (' + fmtE(E) + ')';

  // ------------------------------------------------------------ toasty a modální okna
  function toast(html, kind = '', ms = 4200) {
    const box = $('#toasts');
    const d = document.createElement('div');
    d.className = 'toast ' + kind;
    d.innerHTML = html;
    box.appendChild(d);
    while (box.children.length > 2) box.firstChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, ms);
    d.onclick = () => d.remove();
  }
  const ui = { toast: (t, k) => toast(esc(t), k) };
  let modalClose = null;
  function showModal(html, opt = {}) {
    const m = $('#modal');
    m.classList.toggle('wide', !!opt.wide);
    $('#modalCard').innerHTML = html;
    m.hidden = false;
    modalClose = opt.onClose || null;
    m.onclick = (e) => { if (e.target === m && opt.dismiss !== false) closeModal(); };
  }
  function closeModal() {
    const m = $('#modal');
    if (m.hidden) return;
    m.hidden = true;
    const f = modalClose;
    modalClose = null;
    if (f) f();
  }
  const modalOpen = () => !$('#modal').hidden;

  // ------------------------------------------------------------ deník objevů
  function discover(key) {
    if (save.disc[key]) return;
    const d = KL.DISCOVERIES.find((x) => x.key === key);
    if (!d) return;
    save.disc[key] = true;
    persist();
    // jen první věta – celý text je v deníku objevů
    const first = d.text.split(/(?<=[.!?])\s+(?=[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ])/)[0];
    toast(`<div class="tt">${d.icon} Nový objev: ${esc(d.title)}</div><div class="tx">${esc(first)}</div>`, 'disc', 6500);
    Sound.chime();
  }

  // ------------------------------------------------------------ záznam dějů
  const logEl = $('#log');
  let recent = [];
  function addLog(key, icon, html, cls = '') {
    const now = W.time;
    const r = recent.find((x) => x.key === key && now - x.t < 6);
    if (r) {
      r.n++;
      r.t = now;
      r.nEl.textContent = '×' + r.n;
      if (logEl.firstChild !== r.el) logEl.prepend(r.el);
      return;
    }
    const d = document.createElement('div');
    d.className = 'ev ' + cls;
    d.innerHTML = `<span class="ic">${icon}</span><span class="tx">${html}</span><span class="n"></span>`;
    logEl.prepend(d);
    recent.unshift({ key, t: now, n: 1, el: d, nEl: d.querySelector('.n') });
    if (recent.length > 10) recent.length = 10;
    while (logEl.children.length > 90) logEl.lastChild.remove();
  }
  function clearLog() { logEl.innerHTML = ''; recent = []; }

  function describe(e) {
    const mk = e.masked && app.masked;
    const S = (sp) => spLabel(sp, mk);
    switch (e.type) {
      case 'absorb':
        return ['abs' + e.sp + e.to, '⤴', `${S(e.sp)} pohltil foton ${photonDesc(e.E)}: ${mk ? 'skok na vyšší hladinu' : lvLabel(e.sp, e.from) + ' → ' + lvLabel(e.sp, e.to)}`, 'light'];
      case 'emit':
        if (e.how === 'spont' && e.line) {
          return ['em' + e.line.name, '✷', mk ? `${S(e.sp)} vyzářil foton ${fmtL(e.line.lam)}` : `${S(e.sp)} ${lvLabel(e.sp, e.from)} → ${lvLabel(e.sp, e.to)}: foton <b>${fmtL(e.line.lam)}</b> · ${esc(e.line.name)}${e.resonance ? ' (rezonanční fluorescence)' : ''}`, 'light'];
        }
        if (e.how === 'stim') return ['stim' + e.line.name, '⇉', `Stimulovaná emise ${fmtL(e.line.lam)}: vznikl dvojník fotonu se stejným směrem`, 'light'];
        if (e.how === 'n2') return ['n2' + Math.round(HC / e.E), '✷', `N₂⁺ vyzářil foton <b>${fmtL(HC / e.E)}</b> (srážková ionizace dusíku)`, 'light'];
        return null;
      case 'pass':
        if (W.lep.length > 20 || SP[e.sp].type !== 'atom' || e.E >= SP[e.sp].IE) return null;
        return ['pass' + e.sp + Math.round(e.E * 100), '·', `Foton ${photonDesc(e.E)} prošel kolem ${S(e.sp)} – neodpovídá žádnému přechodu`, 'neg'];
      case 'ionize': {
        const by = { photon: 'Fotoionizace', electron: 'Srážková ionizace', positron: 'Ionizace pozitronem', thermal: 'Tepelná ionizace', compton: 'Comptonův elektron vyražen z' }[e.by] || 'Ionizace';
        if (e.by === 'photon' && e.Ib) return ['ion' + e.sp + Math.round(e.KE * 10), '⇗', `${by} ${S(e.sp)}: foton ${fmtE(e.E)} − vazba ${fmtE(e.Ib)} → elektron Eₖ = <b>${fmtE(e.KE)}</b>`];
        return ['ion' + e.sp + e.by, '⇗', `${by} ${S(e.sp)}`];
      }
      case 'recombine':
        return ['rec' + e.sp + e.lv, '⇘', `${mk ? 'Iont' : S(e.sp) + '⁺'} zachytil elektron (Eₖ ${fmtE(e.KE)})${mk ? '' : ' na hladinu ' + esc(e.level)} → foton ${fmtL(HC / e.E)}`, 'light'];
      case 'eexcite':
        return ['ee' + e.sp + e.to, '⚡', mk ? `Elektron vybudil ${S(e.sp)} a ztratil ${fmtE(e.dE)}` : `Elektron ${fmtE(e.KEin)} vybudil ${S(e.sp)} na ${esc(e.level)} a ztratil přesně ${fmtE(e.dE)}${e.meta ? ' – <i>metastabilní hladina, svítit nebude</i>' : ''}`];
      case 'elastic':
        if (e.k !== 'e') return null;
        return ['el' + e.sp, '↺', `Pružný odraz elektronu od ${S(e.sp)}${e.below && SP[e.sp].type === 'atom' ? ' – na excitaci nemá dost energie' : ''}`, 'neg'];
      case 'transfer':
        return ['tr' + e.from + e.to, '⇄', `${e.from}* (${esc(e.lvFrom)}) předal energii srážkou: ${e.to} → ${esc(e.lvTo)} (rozdíl jen ${fmtE(Math.abs(e.dE))})`];
      case 'quench':
        return ['q' + e.sp + e.level, '✕', `Zhášení: ${S(e.sp)} (${esc(e.level)}) odevzdal energii srážkou s ${SP[e.by].formula} – bez světla`, 'neg'];
      case 'relax':
        return ['rl' + e.sp + e.level, '⌛', `Metastabilní ${S(e.sp)} ${esc(e.level)} se vrátil nezářivě (srážkou se stěnou)`, 'neg'];
      case 'thermexc':
        return ['th' + e.sp + e.to, '♨', `Tepelná srážka vybudila ${S(e.sp)} na ${esc(e.level)}`];
      case 'dissociate': {
        const f = e.frags.map((x) => SP[x].formula).join(' + ');
        if (e.by === 'photon') return ['dp' + e.sp, '✂', `Foton ${photonDesc(e.E)} rozštěpil ${SP[e.sp].formula} → ${f}`, 'react'];
        if (e.by === 'thermal') return ['dt' + e.sp, '♨', `Tepelný rozklad ${SP[e.sp].formula} → ${f}`, 'react'];
        return ['de' + e.sp, '✂', `Elektron rozbil ${SP[e.sp].formula} → ${f}`, 'react'];
      }
      case 'react': {
        const r = e.r;
        const txt = `${SP[e.a].formula} + ${SP[e.b].formula} → ${r.p.map((x) => SP[x].formula).join(' + ')}`;
        const dh = r.dH < 0 ? `uvolní ${num(-r.dH, 2)} eV` : `spotřebuje ${num(r.dH, 2)} eV`;
        return ['rx' + txt, r.tag === 'harpoon' ? '⇢' : '⚗', `${txt} <span style="color:var(--dim)">(${dh})</span>`, 'react'];
      }
      case 'photoeffect':
        return ['pe' + e.metal + Math.round(e.E * 10), '⊡', `Fotoefekt ${e.metal}: ${fmtE(e.E)} − W ${num(e.W, 2)} eV → Eₖ až <b>${fmtE(e.KEmax)}</b>`];
      case 'photoeffect-fail':
        return ['pf' + e.metal + Math.round(e.E * 10), '⊘', `Foton ${photonDesc(e.E)} má méně než W = ${num(e.W, 2)} eV (${e.metal}): žádný elektron`, 'neg'];
      case 'compton':
        return ['co' + Math.round(e.theta / 10), '↯', `Comptonův rozptyl o ${Math.round(e.theta)}°: ${fmtE(e.E)} → <b>${fmtE(e.E2)}</b>, Δλ = ${fmtL(e.dLam)}`];
      case 'pair':
        return ['pair', '⚭', `Tvorba páru: γ ${fmtE(e.E)} → e⁻ (${fmtE(e.KEe)}) + e⁺ (${fmtE(e.KEp)}) – 1,022 MeV šlo na hmotnost`];
      case 'annihilate':
        return ['an', '✺', `Anihilace e⁺ + e⁻ → 2 fotony γ po ${fmtE(e.E)} opačnými směry`];
      case 'coincidence':
        return ['coin', '⟷', `Koincidence: dva protilehlé detektory zachytily pár 511 keV`];
      case 'xrf':
        return ['xrf', '✦', `Rentgenová fluorescence olova: Kα 75,0 keV`];
      case 'lorentz':
        return ['lor', '↻', `Magnetické pole stáčí nabité částice – elektrony a pozitrony na opačné strany`];
      case 'plate-hit':
        return null;
      default:
        return null;
    }
  }

  // ------------------------------------------------------------ objevy podle událostí
  function discoveriesFor(e) {
    const mk = e.masked && app.masked;
    switch (e.type) {
      case 'absorb': discover('absorpce'); break;
      case 'emit':
        if (e.how === 'spont') {
          discover('emise');
          if (mk || !e.line) break;
          const n = e.line.name;
          if (/^Lyman/.test(n)) discover('lyman');
          if (/^H[αβγδ]/.test(n)) discover('balmer');
          if (/^(Paschen|Brackett|Pfund)/.test(n)) discover('paschen');
          if (e.line.forbidden) discover('zakazana');
          if (e.resonance) discover('rezonance');
        }
        if (e.how === 'stim') discover('stimulovana');
        break;
      case 'ionize':
        if (e.by === 'photon') discover('fotoionizace');
        if (e.by === 'thermal') discover('plazma');
        break;
      case 'recombine': discover('rekombinace'); break;
      case 'eexcite': discover('srazka'); if (e.meta) discover('metastabilni'); break;
      case 'excite': if (e.meta) discover('metastabilni'); break;
      case 'elastic': if (e.k === 'e' && SP[e.sp].type === 'atom') discover('pruzna'); break;
      case 'transfer': discover('prenos'); break;
      case 'photoeffect': discover('fotoefekt'); break;
      case 'photoeffect-fail': discover('prah'); break;
      case 'thermexc': discover('tepelna'); break;
      case 'quench': discover('zhaseni'); break;
      case 'dissociate':
        if (e.by === 'photon') { discover('fotodisociace'); if (e.sp === 'O3') discover('stit'); }
        if (e.by === 'thermal') discover('rozklad');
        break;
      case 'react': {
        const t = e.r.tag;
        if (t === 'chain') discover('retez');
        if (t === 'branch' && e.a === 'H') discover('vetveni');
        if (t === 'ozone') discover('ozon');
        if (t === 'cl-ozone' || t === 'cl-cycle') discover('katalyza');
        if (t === 'harpoon') discover('harpuna');
        if (t === 'water' && e.r.p.includes('H2O')) discover('voda');
        break;
      }
      case 'compton': discover('compton'); break;
      case 'annihilate': discover('anihilace'); break;
      case 'pair': discover('par'); break;
      case 'lorentz': discover('lorentz'); break;
      case 'xrf': discover('xrf'); break;
    }
  }

  // ------------------------------------------------------------ spektrometr
  function binKey(E) {
    if (E <= 40) return Math.round((Math.log(E / 0.15) / Math.log(40 / 0.15)) * 520);
    return 1000 + Math.round((Math.log(E / 40) / Math.log(3e6 / 40)) * 110);
  }
  function specAdd(e) {
    const k = binKey(e.E);
    let b = app.bins.get(k);
    if (!b) {
      let name = null;
      if (app.masked) { if (e.how !== 'compton') name = fmtL(HC / e.E); }
      else if (e.line) name = e.line.name;
      else if (e.how !== 'compton') { const l = KL.findLine(e.E); if (l) name = l.name; }
      b = { E: e.E, n: 0, name, flash: 0 };
      app.bins.set(k, b);
    }
    b.n++;
    b.flash = 1;
    app.specN++;
  }

  // ------------------------------------------------------------ historie přechodů (diagram hladin)
  function histAdd(e) {
    let h = null;
    if (e.type === 'absorb') h = { sp: e.sp, kind: 'abs', from: e.from, to: e.to, lam: e.line.lam };
    else if (e.type === 'emit' && (e.how === 'spont' || e.how === 'stim') && e.line) h = { sp: e.sp, kind: e.how === 'stim' ? 'stim' : 'emit', from: e.from, to: e.to, lam: e.line.lam };
    else if (e.type === 'excite' && e.by !== 'photon') h = { sp: e.sp, kind: e.by === 'thermal' ? 'thermal' : e.by === 'transfer' ? 'transfer' : 'eexc', from: e.from, to: e.to };
    else if (e.type === 'ionize' && e.fromLv !== undefined && SP[e.sp] && SP[e.sp].type === 'atom') h = { sp: e.sp, kind: 'ion', from: e.fromLv };
    else if (e.type === 'recombine' && SP[e.sp].type === 'atom') h = { sp: e.sp, kind: 'recomb', to: e.lv };
    if (!h) return;
    h.t = W.time;
    app.history.push(h);
    if (app.history.length > 80) app.history.splice(0, app.history.length - 80);
  }

  let buzzT = 0;
  function buzz(ms) {
    if (!save.sound || !navigator.vibrate || !isCompact()) return;
    const now = performance.now();
    if (now - buzzT < 250) return;
    buzzT = now;
    try { navigator.vibrate(ms); } catch (e) { /* nic */ }
  }
  // ------------------------------------------------------------ zpracování událostí
  function onEvent(e) {
    if (app.demo) return;
    const d = describe(e);
    if (d) addLog(d[0], d[1], d[2], d[3]);
    discoveriesFor(e);
    if (e.type === 'emit') specAdd(e);
    histAdd(e);
    if (e.type === 'coincidence') W.addFx({ kind: 'line', x1: e.a.x, y1: e.a.y, x2: e.b.x, y2: e.b.y, color: '#ff9bf0', life: 2.6 });
    if (app.ms && app.mode === 'mission') { const c = app.ms.evc || (app.ms.evc = {}); c[e.type] = (c[e.type] || 0) + 1; }
    goalEvent(e);
    switch (e.type) {
      case 'emit': Sound.photon(e.E); break;
      case 'absorb': Sound.blip(300, 0.1, 'sine', 0.04, 2.2); buzz(12); break;
      case 'ionize': Sound.blip(500, 0.18, 'triangle', 0.035, 0.4); if (e.by !== 'thermal') buzz(18); break;
      case 'annihilate': Sound.blip(110, 0.5, 'sine', 0.09, 0.5); break;
      case 'pair': Sound.blip(180, 0.3, 'triangle', 0.06, 3); buzz(30); break;
      case 'react': Sound.blip(160 + R() * 60, 0.08, 'square', 0.012); break;
      case 'photoeffect': Sound.blip(1200, 0.05, 'square', 0.02); break;
    }
  }
  W.on(onEvent);

  // ------------------------------------------------------------ cíle mise
  function goalEvent(e) {
    const m = app.mission, ms = app.ms;
    if (!m || !ms || ms.done || ms.failed) return;
    let ch = false;
    m.goals.forEach((g, i) => {
      if (g.ev !== e.type || ms.counts[i] >= (g.need || 1)) return;
      if (g.test(e, W, ms)) {
        ms.counts[i]++;
        ch = true;
        if (ms.counts[i] >= (g.need || 1)) goalDone(g, i);
      }
    });
    if (ch) { renderGoals(); checkComplete(); }
  }
  function goalDone(g, i) {
    app.ms.just = i;
    app.ms.justT = performance.now();
    if ($('#goals').classList.contains('min')) toast('✓ ' + esc(g.text), 'good', 2600);
    Sound.blip(660, 0.15, 'triangle', 0.05, 1.5);
  }
  function goalCheck() {
    const m = app.mission, ms = app.ms;
    if (!m || !ms || ms.done || ms.failed) return;
    let ch = false;
    m.goals.forEach((g, i) => {
      if (!g.check) return;
      const need = g.need || 1;
      if (ms.counts[i] >= need) return;
      const v = Math.min(need, g.check(W, ms));
      if (v !== ms.counts[i]) {
        ms.counts[i] = v;
        ch = true;
        if (v >= need) goalDone(g, i);
      }
    });
    if (ch) { renderGoals(); checkComplete(); }
    if (m.fail) {
      const why = m.fail(W, ms);
      if (why) {
        ms.failed = true;
        setTimeout(() => { if (app.ms === ms) showFail(why); }, 600);
      }
    }
  }
  function checkComplete() {
    const m = app.mission, ms = app.ms;
    if (ms.done) return;
    if (m.goals.every((g, i) => ms.counts[i] >= (g.need || 1))) {
      ms.done = true;
      const st = calcStars(m, ms);
      ms.stars = st;
      if ((save.stars[m.id] || 0) < st) { save.stars[m.id] = st; persist(); }
      if (m.masked) {
        for (const x of W.mat) x.masked = false;
        app.masked = false;
        app.bins.forEach((b) => { if (b.name) { const l = KL.findLine(b.E); if (l) b.name = l.name; } });
      }
      Sound.chime();
      setTimeout(() => { if (app.ms === ms) showSuccess(m, ms); }, 1100);
    }
  }
  function calcStars(m, ms) {
    if (m.stars.fn) return m.stars.fn(ms, W);
    const v = statValue(m.stars.stat, ms);
    const [a, b] = m.stars.t;
    return v <= a ? 3 : v <= b ? 2 : 1;
  }
  const STAT_NAMES = { photons: 'Vystřelených fotonů', electrons: 'Vystřelených elektronů', positrons: 'Vystřelených pozitronů', placed: 'Přidaných atomů', time: 'Čas' };
  function statValue(stat, ms) { return stat === 'time' ? ms.t : W.stats[stat]; }
  function statText(stat, v) { return stat === 'time' ? Math.round(v) + ' s' : String(v); }
  const starStr = (n) => '★'.repeat(n) + `<span class="e">${'★'.repeat(3 - n)}</span>`;

  // ------------------------------------------------------------ panel úkolů
  function renderGoals() {
    const el = $('#goals');
    if (app.mode === 'sandbox') return renderSandboxPanel();
    const m = app.mission, ms = app.ms;
    if (!m) { el.hidden = true; return; }
    el.hidden = false;
    const nOk = m.goals.filter((g, i) => ms.counts[i] >= (g.need || 1)).length;
    const cmp = isCompact();
    const minLbl = cmp ? (el.classList.contains('expand') ? '▴' : '▾') : el.classList.contains('min') ? '+' : '–';
    let h = `<h4><span>${esc(m.icon)} Úkoly <span class="gcount">${nOk}/${m.goals.length}</span></span><span class="sp"></span><button class="btn sm" id="gBrief">Zadání</button><button class="btn sm" id="gMin" title="${cmp ? 'Ukázat všechny úkoly' : 'Sbalit'}">${minLbl}</button></h4><div class="gbody"><div class="coach" id="coachBox" hidden></div>`;
    m.goals.forEach((g, i) => {
      const need = g.need || 1, c = ms.counts[i], ok = c >= need;
      const just = ms.just === i && performance.now() - ms.justT < 1500;
      h += `<div class="goal ${ok ? 'ok' : ''} ${just ? 'just' : ''}"><span class="ck">${ok ? '✓' : ''}</span><span class="gt">${esc(g.text)}</span>${need > 1 ? `<span class="pr">${c}/${need}</span>` : ''}</div>`;
    });
    if (m.actions) {
      h += '<div class="gbtns">';
      for (const a of m.actions) h += `<button class="btn ${ms.act && ms.act[a.id] ? 'on' : ''}" data-act="${a.id}">${esc((ms.actLabel && ms.actLabel[a.id]) || a.label)}</button>`;
      h += '</div>';
    }
    if (m.quiz && !ms.done) {
      h += '<div class="quiz">';
      for (const sp of m.quiz.options) {
        const s = SP[sp];
        const bars = s.lines.filter((l) => l.lam >= 380 && l.lam <= 750).map((l) => `<i style="left:${(((l.lam - 380) / 370) * 100).toFixed(1)}%;background:${KL.lamCSS(l.lam)}"></i>`).join('');
        h += `<button data-quiz="${sp}"><div class="nm">${sp} · ${esc(s.name)}</div><div class="refsp">${bars}</div></button>`;
      }
      h += '</div>';
    }
    if (m.stars && m.stars.stat) h += `<div class="lbl" id="gStat" style="margin-top:8px"></div>`;
    h += `<div class="gbtns hintrow"><button class="btn sm" id="gHint">💡 Nápověda</button></div><div class="hint" id="gHintBox" hidden></div></div>`;
    el.innerHTML = h;
    $('#gBrief').onclick = () => showBrief(m, true);
    $('#gMin').onclick = () => { el.classList.toggle(isCompact() ? 'expand' : 'min'); renderGoals(); };
    $('#gHint').onclick = () => {
      const box = $('#gHintBox');
      box.hidden = false;
      box.textContent = m.hints[ms.hint % m.hints.length];
      ms.hint++;
    };
    el.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = () => {
        const a = m.actions.find((x) => x.id === b.dataset.act);
        ms.act = ms.act || {};
        ms.actLabel = ms.actLabel || {};
        ms.act[a.id] = a.toggle ? !ms.act[a.id] : true;
        const lab = a.run(W, ms, ms.act[a.id]);
        if (lab) ms.actLabel[a.id] = lab;
        renderGoals();
      };
    });
    el.querySelectorAll('[data-quiz]').forEach((b) => {
      b.onclick = () => {
        const sp = b.dataset.quiz;
        if (sp === ms.secret) {
          W.emit('quiz', { ok: true });
          toast(`Správně! Byl to <b>${esc(SP[sp].name)}</b>.`, 'good');
        } else {
          ms.wrong++;
          b.classList.add('bad');
          toast('Tohle to není. Porovnej čáry ještě jednou.', 'warn', 2500);
        }
      };
    });
    updateStatLine();
    coachKey = null;
    updateCoach();
  }

  // ------------------------------------------------------------ navádění („co teď udělat“)
  let coachKey = null;
  function updateCoach() {
    const m = app.mission, ms = app.ms;
    let c = null;
    if (app.mode === 'mission' && m && ms && !ms.done && !ms.failed) {
      if (m.coach) c = m.coach(W, ms, app) || null;
      if (!c && m.how) c = { text: m.how };
    }
    app.coach = c;
    const key = c ? c.text + '|' + (c.ui || '') : '';
    const box = $('#coachBox');
    if (box && key !== coachKey) {
      const fresh = coachKey !== null && key;
      coachKey = key;
      box.hidden = !c;
      if (c) {
        box.innerHTML = `<span class="ci">${c.done ? '✓' : '👉'}</span><span>${c.text}</span>`;
        box.classList.toggle('ok', !!c.done);
        if (fresh) { box.classList.remove('new'); void box.offsetWidth; box.classList.add('new'); }
      }
    }
    document.querySelectorAll('.pulse').forEach((x) => x.classList.remove('pulse'));
    if (c && c.ui) document.querySelectorAll(c.ui).forEach((x) => x.classList.add('pulse'));
  }
  function updateStatLine() {
    const el = $('#gStat');
    if (!el || !app.mission) return;
    const st = app.mission.stars;
    const v = statValue(st.stat, app.ms);
    el.innerHTML = `${STAT_NAMES[st.stat]}: <b>${statText(st.stat, v)}</b> · ★★★ do ${statText(st.stat, st.t[0])}, ★★ do ${statText(st.stat, st.t[1])}`;
  }
  function renderSandboxPanel() {
    const el = $('#goals');
    el.hidden = false;
    let opts = KL.SCENES.map((s) => `<option value="${s.id}" ${app.scene === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
    el.innerHTML = `<h4><span>🧪 Volná laboratoř</span><span class="sp"></span><button class="btn sm" id="gMin">${el.classList.contains('min') ? '+' : '–'}</button></h4>
      <div class="gbody"><div class="scene-row"><select id="sceneSel">${opts}</select><button class="btn sm" id="sceneLoad">Načíst</button></div>
      <p class="tip" style="margin:8px 0 0">Všechny nástroje jsou odemčené. Přidávej atomy, střílej fotony i částice, měň teplotu a magnetické pole. Každý nový jev se zapíše do deníku objevů.</p>
      <div class="gbtns"><button class="btn sm" id="sbEmpty">Vyprázdnit komoru</button><button class="btn sm" id="sbBounds">${W.bounds ? 'Zrušit stěny komory' : 'Menší komora'}</button></div></div>`;
    $('#gMin').onclick = () => { el.classList.toggle('min'); renderSandboxPanel(); };
    $('#sceneLoad').onclick = () => loadScene($('#sceneSel').value);
    $('#sbEmpty').onclick = () => { W.mat = []; W.lep = []; W.ph = []; W.plates = []; app.selected = null; };
    $('#sbBounds').onclick = () => {
      W.bounds = W.bounds ? null : { x0: -500, y0: -300, x1: 500, y1: 300 };
      renderSandboxPanel();
    };
  }

  // ------------------------------------------------------------ nástroje
  function renderTools() {
    const el = $('#tools');
    el.innerHTML = '';
    for (const t of app.allowed) {
      const T = TOOLS[t];
      const b = document.createElement('button');
      b.className = app.tool === t ? 'on' : '';
      b.title = T.label + ' (' + T.key + ')';
      b.innerHTML = `<b class="tico">${T.icon}</b><span>${T.label}</span><kbd>${T.key}</kbd>`;
      b.onclick = () => setTool(t);
      el.appendChild(b);
    }
  }
  function setTool(t) {
    if (!app.allowed.includes(t)) return;
    app.tool = t;
    app.aim = null;
    app.ghost = null;
    app.eraser = null;
    $('#cv').className = t === 'hand' ? 'hand' : '';
    renderTools();
    renderDock();
  }
  const curE = () => (app.tool === 'photon' ? app.photonE : app.tool === 'electron' ? app.electronKE : app.positronKE);
  function setCurE(E) {
    const [lo, hi] = app.ranges[app.tool];
    E = Math.min(hi, Math.max(lo, E));
    if (app.tool === 'photon') app.photonE = E;
    else if (app.tool === 'electron') app.electronKE = E;
    else app.positronKE = E;
    updateReadout();
    ebarDirty = true;
  }

  function renderDock() {
    const el = $('#dockTool');
    const t = app.tool;
    if (isGun(t)) {
      el.innerHTML = `<div class="drow">
        <div class="readout"><b id="rdMain"></b><span id="rdSub"></span><span class="reg" id="rdReg"></span></div>
        <div style="flex:1"></div>
        <div class="fine"><button class="btn" data-f="0.99" title="−1 %">−1%</button><button class="btn" data-f="0.999" title="−0,1 %">−.1</button><button class="btn" data-f="1.001" title="+0,1 %">+.1</button><button class="btn" data-f="1.01" title="+1 %">+1%</button></div>
        <input type="text" id="ein" placeholder="${t === 'photon' ? '121,6 nm' : '5 eV'}" title="${t === 'photon' ? 'Zadej energii (eV, keV, MeV) nebo vlnovou délku (nm, µm, pm) a Enter' : 'Zadej kinetickou energii (eV, keV, MeV) a Enter'}">
        <div class="burst"><span>dávka</span>${[1, 5, 20, '∞'].map((n) => `<button class="btn ${app.burst === n ? 'on' : ''}" data-b="${n}">${n}</button>`).join('')}</div>
      </div><div class="qchips" id="qchips"></div><canvas class="ebar" id="ebar"></canvas>`;
      el.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => setCurE(curE() * parseFloat(b.dataset.f))));
      el.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { app.burst = b.dataset.b === '∞' ? '∞' : +b.dataset.b; renderDock(); }));
      const inp = $('#ein');
      inp.onkeydown = (ev) => {
        if (ev.key === 'Enter') {
          const v = parseEnergy(inp.value, t);
          if (v) { setCurE(v); inp.value = ''; inp.blur(); } else inp.style.borderColor = 'var(--bad)';
        }
        ev.stopPropagation();
      };
      inp.oninput = () => (inp.style.borderColor = '');
      bindEbar($('#ebar'));
      chipKey = '';
      renderQChips();
      updateReadout();
      ebarDirty = true;
    } else if (t === 'atom') {
      const list = app.atoms ? app.atoms.list : KL.SANDBOX_SPECIES;
      if (!list.includes(app.atomSp)) app.atomSp = list[0];
      el.innerHTML = `<div class="drow"><span class="lbl">Klikni do komory, tahem nasypeš víc:</span>${app.atoms && app.atoms.limit ? `<span class="lbl" id="limLbl"></span>` : ''}</div>
        <div class="chips" style="margin-top:6px">${list.map((sp) => {
          const s = SP[sp];
          const col = s.type === 'mol' ? KL.ELEMENTS[s.atoms[0][0]].color : s.color;
          return `<button class="chip ${app.atomSp === sp ? 'on' : ''}" data-sp="${sp}" title="${esc(s.name)}"><i style="background:${col}"></i>${s.formula}</button>`;
        }).join('')}</div>`;
      el.querySelectorAll('[data-sp]').forEach((b) => (b.onclick = () => { app.atomSp = b.dataset.sp; renderDock(); }));
      updateLimit();
    } else if (t === 'hand') {
      el.innerHTML = `<div class="tip"><b>✋ Ruka:</b> klikni na částici – uvidíš její stav a v pravém panelu hladiny jejího druhu. Táhnutím ji přesuneš, švihnutím hodíš.</div>`;
    } else if (t === 'eraser') {
      el.innerHTML = `<div class="tip"><b>⌫ Guma:</b> táhni přes částice, které chceš z komory odstranit.</div>`;
    }
    renderEnv();
  }
  // rychlá volba: přechody ze základního stavu a prahy přítomných částic
  let chipKey = '';
  function chipList() {
    const t = app.tool, out = [];
    if (app.masked || !isGun(t) || t === 'positron') return out;
    const [lo, hi] = app.ranges[t];
    const sps = [...new Set(W.mat.map((m) => m.sp))];
    const short = (l) => l.replace('n = ', '');
    for (const sp of sps) {
      const s = SP[sp];
      if (t === 'photon') {
        if (s.type === 'atom' && s.hasLevels) {
          for (const ln of s.up[0]) out.push({ E: ln.E, sp, lam: ln.lam, sub: `${sp} ${short(s.levels[0].label)}→${short(s.levels[ln.u].label)}` });
          out.push({ E: s.IE, sp, sub: `ionizace ${sp}`, thr: true });
        } else if (s.type === 'atom' && s.IE) out.push({ E: s.IE, sp, sub: `ionizace ${sp}`, thr: true });
        else if (s.type === 'mol' && s.photo) {
          // nejsilnější absorpce v pásu
          let bE = s.photo.min, bp = 0;
          for (let E = s.photo.min; E < Math.min(hi, 15); E *= 1.01) { const p = s.photo.p(E); if (p > bp + 1e-3) { bp = p; bE = E; } }
          out.push({ E: bE, sp, sub: `rozbije ${s.formula}`, lam: HC / bE });
        }
      } else if (s.type === 'atom') {
        if (s.hasLevels) for (let i = 1; i < Math.min(s.levels.length, 7); i++) out.push({ E: s.levels[i].E, sp, sub: `${sp} → ${short(s.levels[i].label)}` });
        out.push({ E: s.IE, sp, sub: `ionizace ${sp}`, thr: true });
      } else if (s.type === 'mol' && s.eThr && s.eThr < 50) out.push({ E: s.eThr, sp, sub: `rozbije ${s.formula}`, thr: true });
    }
    if (t === 'photon') for (const p of W.plates) if (!out.some((o) => o.metal === p.metal)) out.push({ E: KL.METALS[p.metal].W, metal: p.metal, sub: `práh ${p.metal}`, thr: true });
    if (t === 'electron' && W.mat.some((m) => SP[m.sp].type === 'ion' && !SP[m.sp].atoms)) out.push({ E: 0.5, sub: 'pomalý elektron' });
    if (t === 'photon' && W.mat.some((m) => m.sp === 'Pb')) out.push({ E: KL.PB_K_EDGE * 1.4, sub: 'nad hranou K olova', thr: true });
    if (t === 'photon' && W.mat.some((m) => SP[m.sp].Z >= 50)) out.push({ E: 2 * ME, sub: 'práh tvorby páru', thr: true }, { E: 3e6, sub: 'tvrdé gama 3 MeV' });
    if (t === 'photon' && W.mat.some((m) => m.sp === 'C')) out.push({ E: 20000, sub: 'měkký rentgen' }, { E: 500000, sub: 'gama 500 keV' });
    const seen = new Set();
    return out.filter((o) => o.E >= lo && o.E <= hi && !seen.has(o.sub) && seen.add(o.sub)).sort((a, b) => a.E - b.E).slice(0, 14);
  }
  function renderQChips() {
    const el = $('#qchips');
    if (!el) return;
    const list = chipList();
    const key = app.tool + list.map((o) => o.sub).join('|');
    if (key === chipKey) return markQChips();
    chipKey = key;
    el.hidden = !list.length;
    el.innerHTML = list.map((o, i) => {
      const lam = o.lam || (app.tool === 'photon' ? HC / o.E : 0);
      const col = lam && lam >= 380 && lam <= 750 ? KL.lamCSS(lam) : lam && lam < 380 ? '#b48cff' : lam ? '#ff7070' : app.tool === 'electron' ? '#4fd2ff' : '#ccc';
      const main = app.tool === 'photon' && o.E < 1000 ? fmtL(HC / o.E) : fmtE(o.E);
      return `<button class="qchip ${o.thr ? 'thr' : ''}" data-i="${i}" data-sub="${esc(o.sub)}" title="${esc(o.sub)} · ${esc(fmtE(o.E))}"><i style="background:${col}"></i><b>${esc(main)}</b><small>${esc(o.sub)}</small></button>`;
    }).join('');
    el.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { setCurE(list[+b.dataset.i].E); Sound.blip(700, 0.04, 'triangle', 0.02); }));
    el._list = list;
    markQChips();
    updateCoach();
  }
  function markQChips() {
    const el = $('#qchips');
    if (!el || !el._list) return;
    const E = curE();
    el.querySelectorAll('[data-i]').forEach((b) => {
      const o = el._list[+b.dataset.i];
      b.classList.toggle('on', Math.abs(o.E - E) <= KL.tol(o.E) * 0.5);
    });
  }
  function updateLimit() {
    const el = $('#limLbl');
    if (el && app.atoms) el.textContent = `přidáno ${W.stats.placed} / ${app.atoms.limit}`;
  }
  function updateReadout() {
    const t = app.tool;
    if (!isGun(t) || !$('#rdMain')) return;
    markQChips();
    const E = curE();
    const tk = nearestTick(E);
    if (t === 'photon') {
      const lam = HC / E;
      $('#rdMain').textContent = fmtL(lam);
      $('#rdMain').style.color = lam >= 380 && lam <= 750 ? KL.lamCSS(lam) : '#fff';
      $('#rdSub').textContent = fmtE(E);
      const cn = KL.colorName(lam);
      $('#rdReg').textContent = (tk ? '🎯 ' + tk.label + ' · ' : '') + KL.region(E) + (cn ? ' · ' + cn : '');
    } else {
      $('#rdMain').textContent = 'Eₖ = ' + fmtE(E);
      $('#rdMain').style.color = t === 'electron' ? '#9fe8ff' : '#ffb3cf';
      $('#rdSub').textContent = 'v = ' + fmtV(KL.realSpeed(E, ME));
      $('#rdReg').textContent = tk ? '🎯 ' + tk.label : '';
    }
  }
  function parseEnergy(str, kind) {
    const s = str.trim().replace(/\s+/g, '').replace(',', '.');
    const m = s.match(/^([0-9]*\.?[0-9]+(?:e[+-]?\d+)?)([a-zA-Zµ]*)$/);
    if (!m) return null;
    const v = parseFloat(m[1]);
    let u = m[2];
    if (!u) u = kind === 'photon' && v > 30 ? 'nm' : 'eV';
    const map = { eV: 1, ev: 1, EV: 1, keV: 1e3, kev: 1e3, KeV: 1e3, MeV: 1e6, mev: 1e6, Mev: 1e6, GeV: 1e9, meV: 1e-3 };
    if (map[u]) return v * map[u];
    if (kind !== 'photon') return null;
    const lm = { nm: 1, NM: 1, µm: 1e3, um: 1e3, pm: 1e-3, fm: 1e-6, mm: 1e6, A: 0.1, Å: 0.1 };
    if (lm[u]) return HC / (v * lm[u]);
    return null;
  }

  // ------------------------------------------------------------ energetický pruh se značkami rezonancí
  let ebarDirty = true, ebarT = 0, ticksCache = [];
  function computeTicks() {
    const t = app.tool;
    const out = [];
    if (app.masked) return out;
    const present = new Map();
    for (const m of W.mat) {
      const s = SP[m.sp];
      if (!present.has(m.sp)) present.set(m.sp, new Set());
      present.get(m.sp).add(m.lv);
    }
    const seen = new Set();
    for (const [sp, lvs] of present) {
      const s = SP[sp];
      if (t === 'photon') {
        if (s.type === 'atom' && s.hasLevels) {
          for (const lv of lvs) {
            for (const ln of s.up[lv]) if (!seen.has(ln)) { seen.add(ln); out.push({ E: ln.E, color: s.color, label: `${sp} ${s.levels[ln.l].label}→${s.levels[ln.u].label}` }); }
            for (const ln of s.down[lv]) if (!ln.forbidden && !seen.has(ln)) { seen.add(ln); out.push({ E: ln.E, color: '#7dffb0', label: `stimulace ${ln.name}` }); }
          }
          out.push({ E: s.IE, color: s.color, label: `ionizace ${sp}`, dash: true });
        } else if (s.type === 'atom') out.push({ E: s.IE, color: s.color, label: `ionizace ${sp}`, dash: true });
        else if (s.type === 'mol' && s.photo) out.push({ E: s.photo.min, color: '#ffd27a', label: `rozštěpení ${s.formula} (práh)`, dash: true, band: s });
      } else if (s.type === 'atom') {
        if (s.hasLevels) for (let i = 1; i < s.levels.length; i++) out.push({ E: s.levels[i].E, color: s.color, label: `${sp} → ${s.levels[i].label}` });
        out.push({ E: s.IE, color: s.color, label: `ionizace ${sp}`, dash: true });
      } else if (s.type === 'mol') {
        if (s.eThr && s.eThr < 50) out.push({ E: s.eThr, color: '#ffd27a', label: `rozbití ${s.formula}`, dash: true });
        if (s.IE) out.push({ E: s.IE, color: s.color, label: `ionizace ${s.formula}`, dash: true });
      }
    }
    if (t === 'photon') for (const p of W.plates) out.push({ E: KL.METALS[p.metal].W, color: KL.METALS[p.metal].color, label: `výstupní práce ${p.metal}`, dash: true });
    if (t === 'photon' && W.mat.some((m) => SP[m.sp].Z >= 50)) out.push({ E: 2 * ME, color: '#d6ffd6', label: 'práh tvorby páru 1,022 MeV', dash: true });
    if (t === 'electron' && W.mat.some((m) => SP[m.sp].type === 'ion' && !SP[m.sp].atoms)) out.push({ E: 0.5, sub: 'pomalý elektron' });
    if (t === 'photon' && W.mat.some((m) => m.sp === 'Pb')) out.push({ E: KL.PB_K_EDGE, color: '#a8c8ff', label: 'hrana K olova 88 keV', dash: true });
    return out;
  }
  function nearestTick(E) {
    let best = null;
    for (const tk of ticksCache) if (Math.abs(tk.E - E) <= KL.tol(tk.E) * 0.8) { if (!best || Math.abs(tk.E - E) < Math.abs(best.E - E)) best = tk; }
    return best;
  }
  function ebarX(E, w) {
    const [lo, hi] = app.ranges[app.tool];
    return (Math.log(E / lo) / Math.log(hi / lo)) * w;
  }
  function ebarE(x, w) {
    const [lo, hi] = app.ranges[app.tool];
    return lo * Math.pow(hi / lo, Math.min(1, Math.max(0, x / w)));
  }
  function drawEbar() {
    const c = $('#ebar');
    if (!c) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight;
    if (!w) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = app.tool;
    for (let x = 0; x < w; x += 2) {
      const E = ebarE(x, w);
      let col;
      if (t === 'photon') {
        const l = HC / E;
        if (l >= 380 && l <= 750) col = KL.lamCSS(l, 0.85);
        else if (l > 750) col = `rgba(${Math.round(110 - Math.min(80, (l - 750) / 40))},18,30,0.9)`;
        else if (l >= 10) col = `rgba(${Math.round(60 + 50 * (l / 380))},40,${Math.round(110 + 40 * (l / 380))},0.9)`;
        else if (E < 1e5) col = 'rgba(25,70,95,0.9)';
        else col = 'rgba(25,80,45,0.9)';
      } else {
        const f = x / w;
        col = t === 'electron' ? `rgba(${20 + 30 * f},${50 + 80 * f},${90 + 110 * f},0.9)` : `rgba(${90 + 110 * f},${30 + 40 * f},${60 + 60 * f},0.9)`;
      }
      g.fillStyle = col;
      g.fillRect(x, 0, 2.5, h);
    }
    // oblasti
    g.font = '10px system-ui, sans-serif';
    g.textBaseline = 'top';
    if (t === 'photon') {
      const bounds = [[0, 'IR'], [HC / 750, 'viditelné'], [HC / 380, 'UV'], [HC / 10, 'RTG'], [1e5, 'gama'], [1e12, '']];
      for (let i = 0; i < bounds.length - 1; i++) {
        const xa = Math.max(0, bounds[i][0] ? ebarX(bounds[i][0], w) : 0), xb = Math.min(w, ebarX(bounds[i + 1][0], w));
        if (xb - xa > 34) {
          g.fillStyle = 'rgba(255,255,255,0.75)';
          g.textAlign = 'center';
          g.fillText(bounds[i][1], (xa + xb) / 2, 2);
        }
        if (xa > 0 && xa < w) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(xa, 0, 1, h); }
      }
    }
    // pásy absorpce molekul
    for (const tk of ticksCache) {
      if (!tk.band) continue;
      const s = tk.band;
      g.fillStyle = 'rgba(255,210,122,0.35)';
      for (let x = 0; x < w; x += 2) {
        const E = ebarE(x, w);
        if (E >= s.photo.min) {
          const p = s.photo.p(E);
          if (p > 0.05) g.fillRect(x, h - 10 * p - 2, 2, 10 * p);
        }
      }
    }
    // značky
    for (const tk of ticksCache) {
      const x = ebarX(tk.E, w);
      if (x < 0 || x > w) continue;
      g.strokeStyle = tk.color;
      g.lineWidth = 1.5;
      if (tk.dash) g.setLineDash([3, 3]);
      g.beginPath();
      g.moveTo(x, 12);
      g.lineTo(x, h);
      g.stroke();
      g.setLineDash([]);
    }
    // aktuální hodnota
    const x = ebarX(curE(), w);
    g.fillStyle = '#fff';
    g.strokeStyle = '#000';
    g.lineWidth = 1;
    g.fillRect(x - 1, 0, 2, h);
    g.beginPath();
    g.moveTo(x - 6, h);
    g.lineTo(x + 6, h);
    g.lineTo(x, h - 8);
    g.closePath();
    g.fill();
    g.stroke();
    // popisky stupnice
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    const [lo, hi] = app.ranges[t];
    g.fillText(fmtE(lo), 3, h - 1);
    g.textAlign = 'right';
    g.fillText(fmtE(hi), w - 3, h - 1);
  }
  function bindEbar(c) {
    let down = false;
    const set = (ev) => {
      const r = c.getBoundingClientRect();
      const x = ev.clientX - r.left;
      let E = ebarE(x, r.width);
      // přichycení k nejbližší značce
      let best = null, bd = 7;
      for (const tk of ticksCache) {
        const d = Math.abs(ebarX(tk.E, r.width) - x);
        if (d < bd) { bd = d; best = tk; }
      }
      if (best) E = best.E;
      setCurE(E);
    };
    c.onpointerdown = (ev) => { down = true; c.setPointerCapture(ev.pointerId); set(ev); };
    c.onpointermove = (ev) => { if (down) set(ev); };
    c.onpointerup = () => (down = false);
  }

  // ------------------------------------------------------------ prostředí (teplota, mag. pole)
  function renderEnv() {
    const el = $('#dockEnv');
    let h = '';
    const env = app.env;
    if (env.T) {
      h += `<div class="env" title="Teplota plynu"><span>🌡</span><input type="range" id="envT" min="0" max="1000"><output id="envTo"></output></div>`;
    }
    if (env.B) {
      h += `<div class="env" title="Magnetické pole kolmo k obrazovce"><span>B</span><input type="range" id="envB" min="-100" max="100"><output id="envBo"></output></div>`;
    }
    el.innerHTML = h;
    if (env.T) {
      const [a, b] = env.T;
      const s = $('#envT');
      s.value = Math.round((Math.log(W.T / a) / Math.log(b / a)) * 1000);
      s.oninput = () => { W.T = a * Math.pow(b / a, s.value / 1000); envOut(); };
    }
    if (env.B) {
      const s = $('#envB');
      s.value = Math.round(W.B * 100);
      s.oninput = () => { W.B = Math.abs(s.value) < 3 ? 0 : s.value / 100; envOut(); };
    }
    envOut();
  }
  function envOut() {
    const t = $('#envTo');
    if (t) t.textContent = Math.round(W.T) + ' K';
    const b = $('#envBo');
    if (b) b.textContent = W.B === 0 ? 'vypnuto' : (W.B > 0 ? '⊗ ' : '⊙ ') + num(Math.abs(W.B), 2) + ' T';
  }

  // ------------------------------------------------------------ boční panel
  const cvL = $('#cvLevels'), cvS = $('#cvSpec');
  function sizeCanvas(c) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [g, w, h];
  }
  function drawSide() {
    const [gl, wl, hl] = sizeCanvas(cvL);
    let fromLv = 0;
    const sel = app.selected;
    if (sel && !sel.dead && sel.k === 'm' && sel.sp === app.focus) fromLv = sel.lv;
    const base = SP[app.focus] && SP[app.focus].type === 'ion' ? SP[app.focus].neutral : app.focus;
    KL.drawLevels(gl, wl, hl, {
      sp: app.focus, world: W, now: W.time, history: app.history.filter((h) => h.sp === base), tool: app.tool,
      toolE: isGun(app.tool) && app.tool !== 'positron' ? curE() : 0, fromLv, masked: app.masked && W.mat.some((m) => m.masked),
    });
    const [gs, ws, hs] = sizeCanvas(cvS);
    KL.drawSpectrum(gs, ws, hs, { bins: app.bins, toolE: app.tool === 'photon' ? app.photonE : 0 });
    for (const b of app.bins.values()) b.flash = Math.max(0, b.flash - 0.08);
  }
  let focusKeys = '';
  function updateFocusSel() {
    const set = new Set();
    for (const m of W.mat) {
      if (m.masked && app.masked) continue;
      const s = SP[m.sp];
      set.add(s.type === 'ion' && s.neutral && SP[s.neutral].type === 'atom' ? s.neutral : m.sp);
    }
    if (app.focus) set.add(app.focus);
    const keys = [...set].join(',');
    if (keys === focusKeys) return;
    focusKeys = keys;
    const sel = $('#focusSel');
    sel.innerHTML = [...set].map((sp) => `<option value="${sp}" ${sp === app.focus ? 'selected' : ''}>${SP[sp].formula} – ${esc(SP[sp].name)}</option>`).join('');
    sel.onchange = () => { app.focus = sel.value; };
  }
  function setFocus(sp) {
    const s = SP[sp];
    if (!s) return;
    app.focus = s.type === 'ion' && SP[s.neutral].type === 'atom' ? s.neutral : sp;
    focusKeys = '';
    updateFocusSel();
  }

  // ------------------------------------------------------------ informace o vybrané částici
  function infoHTML(o) {
    if (o.k === 'e' || o.k === 'p') {
      const v = KL.realSpeed(o.KE, ME);
      return `<h5>${o.k === 'e' ? 'Elektron e⁻' : 'Pozitron e⁺'}<button class="x">×</button></h5><div class="kv">
        <span>Eₖ</span><span>${fmtE(o.KE)}</span><span>rychlost</span><span>${fmtV(v)}</span><span>náboj</span><span>${o.k === 'e' ? '−1 e' : '+1 e'}</span><span>klidová energie</span><span>511 keV</span></div>
        <p>${o.k === 'p' ? 'Antičástice elektronu. Při setkání s elektronem anihiluje na dva fotony gama.' : 'Pomalý elektron může zachytit kladný iont (rekombinace). Rychlý může atom vybudit nebo ionizovat.'}</p>`;
    }
    const s = SP[o.sp];
    if (o.masked && app.masked) return `<h5>Neznámý atom<button class="x">×</button></h5><p>Hladiny tohoto prvku jsou skryté. Prozradí ho jen jeho spektrum.</p>`;
    const T = W.tempOf(o);
    let h = `<h5><span style="color:${s.color}">●</span> ${s.formula} – ${esc(s.name)}<button class="x">×</button></h5><div class="kv">`;
    if (s.type === 'atom') {
      const L = s.levels[o.lv];
      h += `<span>stav</span><span>${esc(L.label)}${o.lv ? ' (+' + num(L.E, 2) + ' eV)' : ' – základní'}</span>`;
      if (o.lv) h += `<span></span><span>${L.meta ? '<b style="color:#d6b26a">metastabilní</b> – dovolený přechod dolů nevede' : s.down[o.lv].length ? 'vyzáří za ~' + num(Math.max(0, o.tExc), 1) + ' s (náhodně)' : ''}</span>`;
      h += `<span>ionizace</span><span>${num(s.IE - L.E, 2)} eV</span>`;
      if (s.Z) h += `<span>protonové č.</span><span>${s.Z}</span>`;
    } else if (s.type === 'ion') {
      h += `<span>náboj</span><span>+1 e (chybí elektron)</span><span>vazba e⁻</span><span>${num(s.IE, 2)} eV</span>`;
    } else {
      h += `<span>vazba</span><span>${num(s.D, 2)} eV (${fmtL(HC / s.D)})</span>`;
      if (s.IE) h += `<span>ionizace</span><span>${num(s.IE, 2)} eV</span>`;
    }
    if (!o.fixed) h += `<span>teplota</span><span>≈ ${Math.round(T)} K</span>`;
    h += '</div>';
    if (s.radical) h += `<p>Radikál: má nepárový elektron, proto je velmi reaktivní.</p>`;
    if (s.type === 'ion') h += `<p>Zachytí pomalý elektron (pod ~6 eV) a vyzáří foton.</p>`;
    if (s.photo && s.photo.note) h += `<p>Světlo: ${esc(s.photo.note)}.</p>`;
    return h;
  }
  let infoT = 0;
  function updateInfo(force) {
    const el = $('#info');
    const o = app.selected;
    if (!o || o.dead) {
      if (!el.hidden) el.hidden = true;
      if (o && o.dead) app.selected = null;
      return;
    }
    if (!force && performance.now() - infoT < 250) return;
    infoT = performance.now();
    el.hidden = false;
    el.innerHTML = infoHTML(o);
    el.querySelector('.x').onclick = () => { app.selected = null; updateInfo(true); };
  }

  // ------------------------------------------------------------ ovládání myší / dotykem
  const cv = $('#cv');
  let ptr = null;
  function aimLabel() {
    const t = app.tool;
    if (t === 'photon') return fmtL(HC / app.photonE) + ' · ' + fmtE(app.photonE);
    return (t === 'electron' ? 'e⁻ ' : 'e⁺ ') + fmtE(curE());
  }
  function aimColor() {
    if (app.tool === 'photon') {
      const l = HC / app.photonE;
      return l >= 380 && l <= 750 ? KL.lamCSS(l) : l < 380 ? '#c9a8ff' : '#ff8080';
    }
    return app.tool === 'electron' ? '#4fd2ff' : '#ff5c9d';
  }
  function snapAim(a) {
    if (!(app.mission && app.mission.id === 'laser')) return;
    const dx = a.x1 - a.x0, dy = a.y1 - a.y0;
    const ang = Math.atan2(dy, dx);
    const l = Math.hypot(dx, dy);
    for (const t of W.transposed ? [Math.PI / 2, -Math.PI / 2] : [0, Math.PI, -Math.PI]) {
      if (Math.abs(ang - t) < 0.07) { a.x1 = a.x0 + Math.cos(t) * l; a.y1 = a.y0 + Math.sin(t) * l; }
    }
  }
  function shootDir() {
    const a = app.aim;
    let dx = a.x1 - a.x0, dy = a.y1 - a.y0;
    const l = Math.hypot(dx, dy);
    if (l * rend.zoom < 10) return app.lastDir;
    dx /= l; dy /= l;
    app.lastDir = { x: dx, y: dy };
    return app.lastDir;
  }
  function shoot(tool, E, x, y, d) {
    if (tool === 'photon') W.firePhoton(x, y, d.x, d.y, E, 'laser');
    else W.fireLepton(tool === 'electron' ? 'e' : 'p', x, y, d.x, d.y, E, 'gun');
  }
  function fireAim() {
    const a = app.aim;
    const d = shootDir();
    const n = app.burst === '∞' ? 1 : app.burst;
    const tool = app.tool, E = curE();
    for (let i = 0; i < n; i++) W.later(i * 0.09, () => shoot(tool, E, a.x0, a.y0, d));
    Sound.blip(tool === 'photon' ? 520 : 300, 0.06, 'triangle', 0.03);
  }
  // terč pod kurzorem: atom/molekula nebo kovová destička
  function targetAt(x, y) {
    let best = null, bd = 26 / rend.zoom;
    for (const m of W.mat) {
      const d = Math.hypot(m.x - x, m.y - y) - SP[m.sp].r * (rend.mag || 1);
      if (d < bd) { bd = d; best = m; }
    }
    if (best) return { m: best };
    for (const pl of W.plates) if (x >= pl.x - 8 && x <= pl.x + pl.w + 8 && y >= pl.y && y <= pl.y + pl.h) return { pl, y };
    return null;
  }
  const tgtPos = (t) => (t.m ? { x: t.m.x, y: t.m.y, r: SP[t.m.sp].r } : { x: t.pl.x + t.pl.w / 2, y: t.y, r: t.pl.w / 2 });
  // výstřel na terč: částice přiletí zleva a míří tam, kde terč bude
  function shootAt(t, tool, E) {
    const p = tgtPos(t);
    const d = shotDir();
    const room = d.x ? p.x - W.view.x0 - 20 : p.y - W.view.y0 - 20;
    const D = Math.max(40, Math.min(190, room));
    const sp = tool === 'photon' ? 600 : Math.max(30, KL.eSpeed(E));
    const T = D / sp;
    const vx = t.m && !t.m.fixed ? t.m.vx || 0 : 0, vy = t.m && !t.m.fixed ? t.m.vy || 0 : 0;
    const tx = p.x + vx * T, ty = p.y + vy * T;
    shoot(tool, E, tx - d.x * D, ty - d.y * D, d);
  }
  // „zleva“ – ve scéně postavené na výšku tedy „shora“
  const shotDir = () => (W.transposed ? { x: 0, y: 1 } : { x: 1, y: 0 });
  function fireAt(t) {
    const n = app.burst === '∞' ? 1 : app.burst;
    const tool = app.tool, E = curE();
    for (let i = 0; i < n; i++) W.later(i * 0.09, () => shootAt(t, tool, E));
    Sound.blip(tool === 'photon' ? 520 : 300, 0.06, 'triangle', 0.03);
  }
  function placeAtom(p) {
    if (app.atoms && app.atoms.limit && W.stats.placed >= app.atoms.limit) {
      toast('Limit atomů vyčerpán.', 'warn', 1800);
      return false;
    }
    const b = W.b();
    const s = SP[app.atomSp];
    const x = Math.min(b.x1 - s.r, Math.max(b.x0 + s.r, p.x)), y = Math.min(b.y1 - s.r, Math.max(b.y0 + s.r, p.y));
    W.addMatter(app.atomSp, x, y);
    W.stats.placed++;
    updateLimit();
    return true;
  }
  const evPos = (ev) => {
    const r = cv.getBoundingClientRect();
    return rend.toWorld(ev.clientX - r.left, ev.clientY - r.top);
  };
  cv.addEventListener('pointerdown', (ev) => {
    if (app.mode === 'menu') return;
    Sound.ensure();
    cv.setPointerCapture(ev.pointerId);
    const p = evPos(ev);
    ptr = { x0: p.x, y0: p.y, x: p.x, y: p.y, cx: ev.clientX, cy: ev.clientY, moved: false, lastPlace: p, lastPlaceT: performance.now(), hist: [] };
    const t = app.tool;
    if (isGun(t)) {
      app.aim = { x0: p.x, y0: p.y, x1: p.x, y1: p.y, color: aimColor(), label: aimLabel() };
      ptr.holdT = 0;
      ptr.tgt = targetAt(p.x, p.y);
    } else if (t === 'atom') {
      placeAtom(p);
    } else if (t === 'hand') {
      const o = W.pick(p.x, p.y, 14 / rend.zoom);
      ptr.target = o;
      if (o && o.k === 'm' && !o.fixed) cv.classList.add('drag');
    } else if (t === 'eraser') {
      W.erase(p.x, p.y, 28);
      app.eraser = { x: p.x, y: p.y, r: 28 };
    }
  });
  cv.addEventListener('pointermove', (ev) => {
    const p = evPos(ev);
    const t = app.tool;
    if (!ptr) {
      if (app.mode === 'menu') return;
      app.ghost = t === 'atom' ? { sp: app.atomSp, x: p.x, y: p.y } : null;
      app.eraser = t === 'eraser' ? { x: p.x, y: p.y, r: 28 } : null;
      app.hover = isGun(t) ? targetAt(p.x, p.y) : null;
      cv.style.cursor = app.hover ? 'crosshair' : '';
      return;
    }
    if (Math.hypot(ev.clientX - ptr.cx, ev.clientY - ptr.cy) > 5) ptr.moved = true;
    ptr.x = p.x; ptr.y = p.y;
    if (isGun(t) && app.aim) {
      if (ptr.moved) app.hover = null;
      app.aim.x1 = p.x; app.aim.y1 = p.y;
      snapAim(app.aim);
      app.aim.label = aimLabel();
    } else if (t === 'atom') {
      app.ghost = { sp: app.atomSp, x: p.x, y: p.y };
      const now = performance.now();
      if (Math.hypot(p.x - ptr.lastPlace.x, p.y - ptr.lastPlace.y) > 24 && now - ptr.lastPlaceT > 80) {
        if (placeAtom(p)) { ptr.lastPlace = p; ptr.lastPlaceT = now; }
      }
    } else if (t === 'hand' && ptr.target && ptr.target.k === 'm' && !ptr.target.fixed) {
      const o = ptr.target;
      o.x = p.x; o.y = p.y; o.vx = 0; o.vy = 0;
      ptr.hist.push({ x: p.x, y: p.y, t: performance.now() });
      if (ptr.hist.length > 6) ptr.hist.shift();
    } else if (t === 'eraser') {
      W.erase(p.x, p.y, 28);
      app.eraser = { x: p.x, y: p.y, r: 28 };
    }
  });
  const endPtr = () => {
    if (!ptr) return;
    const t = app.tool;
    if (isGun(t) && app.aim) {
      const a = app.aim;
      const short = Math.hypot(a.x1 - a.x0, a.y1 - a.y0) * rend.zoom < 10;
      if (short && ptr.tgt) { if (ptr.holdT === 0) fireAt(ptr.tgt); }
      else if (app.burst !== '∞' || ptr.holdT === 0) fireAim();
      app.aim = null;
    } else if (t === 'hand') {
      const o = ptr.target;
      if (o && !ptr.moved) {
        app.selected = o;
        if (o.k === 'm' && !(o.masked && app.masked)) setFocus(o.sp);
        updateInfo(true);
      } else if (o && o.k === 'm' && ptr.hist.length > 1) {
        const a = ptr.hist[0], b = ptr.hist[ptr.hist.length - 1];
        const dt = Math.max(0.016, (b.t - a.t) / 1000);
        o.vx = Math.max(-300, Math.min(300, (b.x - a.x) / dt));
        o.vy = Math.max(-300, Math.min(300, (b.y - a.y) / dt));
      } else if (!o) { app.selected = null; updateInfo(true); }
      cv.classList.remove('drag');
    }
    ptr = null;
  };
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);
  cv.addEventListener('pointerleave', () => { if (!ptr) { app.ghost = null; app.eraser = null; app.hover = null; } });

  window.addEventListener('keydown', (ev) => {
    if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT') return;
    if (ev.key === 'Escape') {
      if (modalOpen()) closeModal();
      else if (app.mode !== 'menu') showMenu();
      else if (app.started) hideMenu();
      return;
    }
    if (app.mode === 'menu' || modalOpen()) return;
    if (ev.key === ' ') { ev.preventDefault(); togglePause(); }
    const t = ALL_TOOLS.find((k) => TOOLS[k].key === ev.key);
    if (t) setTool(t);
    if (isGun(app.tool)) {
      if (ev.key === '[') setCurE(curE() * 0.999);
      if (ev.key === ']') setCurE(curE() * 1.001);
      if (ev.key === '{') setCurE(curE() * 0.99);
      if (ev.key === '}') setCurE(curE() * 1.01);
    }
  });

  // ------------------------------------------------------------ horní lišta
  function togglePause() {
    app.paused = !app.paused;
    $('#bPause').textContent = app.paused ? '▶' : '⏸';
    $('#bPause').classList.toggle('on', app.paused);
  }
  $('#bPause').onclick = togglePause;
  const SPEEDS = [0.25, 0.5, 1, 2, 4];
  $('#bSpeed').onclick = () => {
    app.speed = SPEEDS[(SPEEDS.indexOf(app.speed) + 1) % SPEEDS.length];
    $('#bSpeed').textContent = (app.speed < 1 ? num(app.speed, 2).replace(/0$/, '') : app.speed) + '×';
  };
  $('#bRestart').onclick = () => {
    if (app.mode === 'mission') startMission(app.mission, true);
    else if (app.mode === 'sandbox') loadScene(app.scene || 'prazdna');
  };
  const syncTop = () => {
    $('#bLabels').classList.toggle('on', save.labels);
    $('#bSound').textContent = save.sound ? '🔊' : '🔇';
  };
  $('#bLabels').onclick = () => { save.labels = !save.labels; persist(); syncTop(); };
  $('#bSound').onclick = () => { save.sound = !save.sound; persist(); Sound.ensure(); syncTop(); };
  $('#bVoice').onclick = () => {
    if (Voice.speaking) { Voice.stop(); return; }
    save.voice = !save.voice;
    persist();
    if (!save.voice) Voice.stop();
    else if (!Voice.has()) toast(Voice.ok ? 'Prohlížeč nemá český hlas. Zkus Microsoft Edge, nebo doinstaluj češtinu do hlasů systému.' : 'Tento prohlížeč neumí syntézu řeči.', 'warn', 6000);
    else toast('🗣 Úvody misí se budou číst nahlas.', 'good', 2500);
    syncVoiceBtn();
  };
  if (!Voice.ok) $('#bVoice').hidden = true;
  syncVoiceBtn();
  $('#bHelp').onclick = () => showHelp();
  $('#bMenu').onclick = () => showMenu();
  $('#bSide').onclick = () => {
    if (window.innerWidth <= 820) { $('#side').classList.toggle('open'); return; }
    save.side = !save.side;
    persist();
    syncSide();
  };
  function syncSide() {
    $('#app').classList.toggle('noside', !save.side);
    $('#bSide').classList.toggle('on', save.side);
    placeGoals();
    requestAnimationFrame(onResize);
  }
  $('#bSpecClear').onclick = () => { app.bins.clear(); app.specN = 0; };
  $('#bLogClear').onclick = clearLog;
  document.querySelectorAll('#side header h3').forEach((h) => (h.onclick = () => { h.closest('section').classList.toggle('closed'); }));
  syncTop();

  // ------------------------------------------------------------ mise a laboratoř
  function baseReset() {
    app.demo = false;
    W.reset();
    W.view = rend.view;
    app.history = [];
    app.bins.clear();
    app.specN = 0;
    app.selected = null;
    app.aim = null;
    clearLog();
    focusKeys = '';
    updateInfo(true);
  }
  // obdélník, který má být vidět: komora, destičky, zrcadla, detektory, zdroje a počáteční částice
  function contentRect(cfg) {
    if (cfg.view) return cfg.view;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (ax, ay, bx = ax, by = ay) => { x0 = Math.min(x0, ax, bx); y0 = Math.min(y0, ay, by); x1 = Math.max(x1, ax, bx); y1 = Math.max(y1, ay, by); };
    const b = W.bounds;
    if (b) add(b.x0, b.y0, b.x1, b.y1);
    for (const p of W.plates) add(p.x, p.y, p.x + p.w, p.y + p.h);
    for (const m of W.mirrors) add(m.x1, m.y1, m.x2, m.y2);
    for (const d of W.detectors) {
      if (d.shape === 'arc') add(d.cx - d.r2, d.cy - d.r2, d.cx + d.r2, d.cy + d.r2);
      else add(d.x, d.y, d.x + d.w, d.y + d.h + (d.labelBelow ? 24 : 0));
    }
    for (const e of W.emitters) if (e.x0 !== undefined && e.y !== undefined) add(e.x0, e.y - 70, e.x1, e.y);
    for (const m of W.mat) add(m.x - 30, m.y - 30, m.x + 30, m.y + 30);
    if (!isFinite(x0)) return null;
    const pad = isCompact() ? 18 : 64;
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    // příliš malý výřez nepřibližujeme donekonečna
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const w = Math.max(640, x1 - x0), h = Math.max(400, y1 - y0);
    return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
  }
  function autoMag(cfg) {
    if (cfg.mag) return cfg.mag;
    const n = W.mat.length;
    if (!n || W.mat.some((m) => m.fixed)) return 1;
    return n <= 12 ? 1.8 : n <= 20 ? 1.5 : n <= 32 ? 1.25 : 1;
  }
  function applyConfig(cfg) {
    app.baseMag = autoMag(cfg);
    syncOrientation();
    app.fit = contentRect(cfg);
    app.allowed = cfg.tools;
    if (!app.allowed.includes(app.tool)) app.tool = app.allowed[0];
    app.ranges = {
      photon: cfg.photon ? [cfg.photon.min, cfg.photon.max] : [0.1, 1e7],
      electron: cfg.electron ? [cfg.electron.min, cfg.electron.max] : [0.01, 1e6],
      positron: cfg.positron ? [cfg.positron.min, cfg.positron.max] : [0.01, 1e6],
    };
    if (cfg.photon) app.photonE = cfg.photon.E;
    if (cfg.electron) app.electronKE = cfg.electron.KE;
    if (cfg.positron) app.positronKE = cfg.positron.KE;
    app.env = cfg.env || {};
    app.atoms = cfg.atoms || null;
    if (cfg.atoms) app.atomSp = cfg.atoms.list[0];
    app.burst = 1;
    $('#cv').className = app.tool === 'hand' ? 'hand' : '';
    renderTools();
    renderDock();
    onResize();
  }
  function startMission(m, quick) {
    Voice.stop();
    hideMenu();
    app.mode = 'mission';
    app.started = true;
    app.mission = m;
    app.scene = null;
    baseReset();
    app.ms = { t: 0, counts: m.goals.map(() => 0), done: false, failed: false, hint: 0, wrong: 0 };
    m.setup(W, app.ms);
    W.stats = { photons: 0, electrons: 0, positrons: 0, placed: 0 };
    app.masked = !!m.masked;
    app.focus = m.masked ? null : m.focus || (W.mat[0] ? W.mat[0].sp : 'H');
    $('#tIcon').textContent = m.icon;
    $('#tName').innerHTML = `${esc(m.title)} <small>· ${esc(KL.CHAPTERS[m.ch])}</small>`;
    $('#goals').classList.remove('min');
    // první kapitola: méně ovládacích prvků a sbalený záznam dějů
    $('#app').classList.toggle('simple', m.ch === 0);
    $('#secLog').classList.toggle('closed', m.ch === 0);
    applyConfig(m);
    renderGoals();
    if (!quick) showBrief(m);
  }
  function startSandbox() {
    hideMenu();
    app.mode = 'sandbox';
    app.started = true;
    app.mission = null;
    app.ms = null;
    app.masked = false;
    $('#tIcon').textContent = '🧪';
    $('#tName').textContent = 'Volná laboratoř';
    $('#app').classList.remove('simple');
    $('#secLog').classList.remove('closed');
    loadScene(app.scene || 'vodik');
  }
  function loadScene(id) {
    const sc = KL.SCENES.find((s) => s.id === id) || KL.SCENES[0];
    app.scene = sc.id;
    baseReset();
    sc.setup(W);
    W.stats = { photons: 0, electrons: 0, positrons: 0, placed: 0 };
    const first = W.mat.find((m) => SP[m.sp].type !== 'ion');
    app.focus = first ? first.sp : 'H';
    applyConfig({ tools: ALL_TOOLS, env: { T: [10, 20000], B: [-1, 1] } });
    renderGoals();
  }
  function showBrief(m, again) {
    const wasPaused = app.paused;
    showModal(`<div class="chapn">Kapitola ${['I', 'II', 'III', 'IV', 'V'][m.ch]} · ${esc(KL.CHAPTERS[m.ch])}</div>
      <h2>${esc(m.icon)} ${esc(m.title)}</h2><p>${esc(m.short)}</p>
      ${m.how ? `<div class="howbox">🎯 <b>Jak na to:</b> ${m.how}</div>` : ''}
      <div class="glist">${m.goals.map((g) => `<div>${esc(g.text)}</div>`).join('')}</div>
      <details ${m.ch === 0 && !again ? '' : 'open'}><summary>📘 Co se tu děje (fyzika)</summary>${m.brief}</details>
      ${Voice.ok && !Voice.has() ? '<p class="lbl" id="voiceNote">🗣 Pro namlouvání chybí v prohlížeči český hlas. Nejlépe funguje Microsoft Edge (hlasy Vlasta a Antonín); ve Windows lze češtinu doinstalovat v Nastavení → Čas a jazyk → Řeč, na Macu hlas Zuzana.</p>' : ''}
      <div class="acts">${Voice.ok ? '<button class="btn" data-a="read">🔊 Přečíst nahlas</button><span style="flex:1"></span>' : ''}${again ? '' : '<button class="btn" data-a="menu">Zpět do menu</button>'}<button class="btn big pri" data-a="go">${again ? 'Pokračovat' : 'Začít'}</button></div>`, { onClose: () => { app.paused = wasPaused; } });
    $('#modalCard [data-a="go"]').onclick = closeModal;
    const mb = $('#modalCard [data-a="menu"]');
    if (mb) mb.onclick = () => { Voice.stop(); closeModal(); showMenu(); };
    const rb = $('#modalCard [data-a="read"]');
    if (rb) rb.onclick = () => { if (Voice.speaking) Voice.stop(); else narrateBrief(m); };
    app.pendingBrief = null;
    if (!again && save.voice) { if (Voice.has()) narrateBrief(m); else app.pendingBrief = m; }
    syncVoiceBtn();
  }
  function showSuccess(m, ms) {
    const idx = KL.MISSIONS.indexOf(m);
    const next = KL.MISSIONS[idx + 1];
    const st = m.stars;
    let stat = '';
    if (st.stat) stat = `<p class="lbl" style="text-align:center">${STAT_NAMES[st.stat]}: <b>${statText(st.stat, statValue(st.stat, ms))}</b></p>`;
    showModal(`<div class="chapn">Mise splněna</div><h2>${esc(m.icon)} ${esc(m.title)}</h2>
      <div class="stars">${starStr(ms.stars)}</div>${stat}<p>${esc(m.done)}</p>
      <div class="acts"><button class="btn" data-a="stay">Zůstat v laboratoři</button><button class="btn" data-a="menu">Menu</button>${next ? `<button class="btn big pri" data-a="next">Další: ${esc(next.title)} ▶</button>` : ''}</div>`);
    $('#modalCard [data-a="stay"]').onclick = closeModal;
    $('#modalCard [data-a="menu"]').onclick = () => { closeModal(); showMenu(); };
    if (save.voice && Voice.has()) Voice.say('Mise splněna. ' + m.done);
    const nb = $('#modalCard [data-a="next"]');
    if (nb) nb.onclick = () => { closeModal(); startMission(next); };
  }
  function showFail(why) {
    showModal(`<div class="chapn">Nevyšlo to</div><h2>✗ ${esc(app.mission.title)}</h2><p>${esc(why)}</p>
      <div class="acts"><button class="btn" data-a="menu">Menu</button><button class="btn big pri" data-a="again">Zkusit znovu</button></div>`, { dismiss: false });
    $('#modalCard [data-a="again"]').onclick = () => { closeModal(); startMission(app.mission, true); };
    $('#modalCard [data-a="menu"]').onclick = () => { closeModal(); showMenu(); };
  }
  function showHelp() {
    showModal(`<h2>❔ Jak hrát</h2>
      <p>Jsi v laboratoři, kde vidíš jednotlivé fotony, elektrony, atomy i molekuly. Všechny děje se řídí skutečnou fyzikou: energie hladin a spektrálních čar odpovídají tabulkám, jen časy a rychlosti jsou zpomalené, aby šly sledovat.</p>
      <div class="help-grid">
        <b>∿ Foton</b><span><b>Klikni na atom</b> a foton do něj přiletí zleva. Energii vybereš tlačítky nad barevným pruhem (každé odpovídá jednomu přechodu přítomných atomů), nebo posunem po pruhu. Chceš-li střílet jiným směrem, táhni od místa výstřelu a pusť.</span>
        <b>e⁻ Elektron</b><span>Stejně jako foton, jen nastavuješ pohybovou energii. Elektron předá atomu jen přesně tolik energie, kolik je mezi hladinami.</span>
        <b>e⁺ Pozitron</b><span>Antičástice elektronu – při setkání s elektronem anihiluje.</span>
        <b>⚛ Atom</b><span>Klikáním přidáváš atomy či molekuly, tahem jich nasypeš víc.</span>
        <b>✋ Ruka</b><span>Klikni na částici a uvidíš její stav; táhnutím ji přesuneš.</span>
        <b>Dávka</b><span>1, 5 nebo 20 částic za sebou. Režim ∞ střílí, dokud držíš tlačítko myši.</span>
        <b>🗣 Namlouvání</b><span>Úvod každé mise se přečte nahlas (potřebuje český hlas v prohlížeči – nejlépe Microsoft Edge). Tlačítkem 🗣 v liště čtení zastavíš nebo vypneš.</span>
        <b>📊 Panel</b><span>Skryje pravý panel s úkoly, hladinami a spektrem – herní plocha se roztáhne přes celou šířku.</span>
        <b>👉 Žlutý rámeček</b><span>V panelu úkolů vždy stojí, co udělat teď. Žlutě pulzující tlačítko nebo kroužek ukazuje, kam kliknout.</span>
        <b>Přesné ladění</b><span>Tlačítka ±1 % / ±0,1 % a pole pro zápis energie (třeba <kbd>656,3 nm</kbd> či <kbd>10,2 eV</kbd>) se ukážou od druhé kapitoly.</span>
        <b>Klávesy</b><span><kbd>1</kbd>–<kbd>6</kbd> nástroje, <kbd>mezerník</kbd> pauza, <kbd>[</kbd> <kbd>]</kbd> energie ±0,1 %, <kbd>{</kbd> <kbd>}</kbd> ±1 %, <kbd>Esc</kbd> menu.</span>
      </div>
      <p><b>Vpravo</b> je diagram energetických hladin (tečky = kolik atomů je v které hladině, šipky = právě proběhlé přechody), spektrometr se všemi vyzářenými fotony a záznam dějů s vysvětlením.</p>
      <p><b>Žlutě blikající tečka</b> u částice = radikál (nepárový elektron). <b>Oranžová záře</b> = horký produkt reakce. <b>Přerušovaný kroužek</b> = kladný iont.</p>
      <div class="acts"><button class="btn big pri" data-a="ok">Rozumím</button></div>`);
    $('#modalCard [data-a="ok"]').onclick = closeModal;
  }
  function showDiscoveries() {
    const n = KL.DISCOVERIES.filter((d) => save.disc[d.key]).length;
    showModal(`<h2>📖 Deník objevů <small style="color:var(--muted);font-size:14px;font-weight:400">${n} / ${KL.DISCOVERIES.length}</small></h2>
      <p class="lbl">Každý jev, který v laboratoři poprvé uvidíš, se sem zapíše.</p>
      <div class="disc-grid">${KL.DISCOVERIES.map((d) => save.disc[d.key]
        ? `<div class="disc"><div class="dt"><i>${d.icon}</i>${esc(d.title)}</div><p>${esc(d.text)}</p></div>`
        : `<div class="disc lock"><div class="dt"><i>?</i>???</div><p>Zatím neobjeveno.</p></div>`).join('')}</div>
      <div class="acts"><button class="btn big pri" data-a="ok">Zavřít</button></div>`, { wide: true });
    $('#modalCard [data-a="ok"]').onclick = closeModal;
  }

  // ------------------------------------------------------------ hlavní menu
  function showMenu() {
    Voice.stop();
    if (app.mode !== 'menu') { app.prevMode = app.mode; app.mode = 'menu'; }
    const el = $('#menu');
    el.hidden = false;
    const total = KL.MISSIONS.reduce((a, m) => a + (save.stars[m.id] || 0), 0);
    const nd = KL.DISCOVERIES.filter((d) => save.disc[d.key]).length;
    const nextM = KL.MISSIONS.find((m) => !save.stars[m.id]) || KL.MISSIONS[0];
    let h = `<div class="menu-wrap"><a class="back" href="../index.html">← PxSandbox</a>
      <div class="hero"><h1>Kvantová dílna</h1><p>Střílej fotony a elektrony do atomů a molekul. Sleduj kvantové skoky, spektrální čáry, fotoefekt, laser, řetězové reakce, ozonovou vrstvu i zrod antihmoty – podle skutečných fyzikálních dat.</p>
      <div class="menu-btns">${app.started ? '<button class="btn big pri" id="mCont">▶ Pokračovat</button>' : ''}<button class="btn big ${app.started ? '' : 'pri'}" id="mPlay">${nextM === KL.MISSIONS[0] ? '▶ Začít hrát' : '▶ Další mise: ' + esc(nextM.title)}</button><button class="btn big" id="mSand">🧪 Volná laboratoř</button><button class="btn big" id="mDisc">📖 Deník objevů ${nd}/${KL.DISCOVERIES.length}</button><button class="btn big" id="mHelp">❔ Jak hrát</button></div>
      <div class="totals">Hvězdy z misí: ★ ${total} / ${KL.MISSIONS.length * 3}</div></div>`;
    KL.CHAPTERS.forEach((ch, ci) => {
      h += `<div class="chap"><h2>Kapitola ${['I', 'II', 'III', 'IV', 'V'][ci]} · ${esc(ch)}</h2><div class="mgrid">`;
      for (const m of KL.MISSIONS.filter((x) => x.ch === ci)) {
        const s = save.stars[m.id] || 0;
        h += `<button class="mcard ${m === nextM ? 'next' : ''}" data-m="${m.id}"><div class="mi">${m.icon}</div><div><div class="mt">${esc(m.title)}${m === nextM ? '<span class="badge">další</span>' : ''}</div><div class="ms">${esc(m.short)}</div><div class="st">${s ? starStr(s) : '<span class="e">☆☆☆</span>'}</div></div></button>`;
      }
      h += '</div></div>';
    });
    h += '</div>';
    el.innerHTML = h;
    el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { Sound.ensure(); startMission(KL.MISSIONS.find((m) => m.id === b.dataset.m)); }));
    $('#mSand').onclick = () => { Sound.ensure(); startSandbox(); };
    $('#mPlay').onclick = () => { Sound.ensure(); startMission(nextM); };
    $('#mDisc').onclick = showDiscoveries;
    $('#mHelp').onclick = showHelp;
    const c = $('#mCont');
    if (c) c.onclick = hideMenu;
  }
  function hideMenu() {
    $('#menu').hidden = true;
    if (app.mode === 'menu' && app.prevMode) app.mode = app.prevMode;
    app.prevMode = null;
  }

  // ukázková scéna za menu
  function demoScene() {
    baseReset();
    app.baseMag = 1.3;
    rend.mag = 1.3;
    app.demo = true;
    W.T = 60;
    W.thermo = 0;
    const v = rend.view;
    const box = { x0: v.x0 * 0.85, y0: v.y0 * 0.8, x1: v.x1 * 0.85, y1: v.y1 * 0.8 };
    KL.gas(W, 'H', 10, box, { slow: 12 });
    KL.gas(W, 'Na', 7, box, { slow: 10 });
    KL.gas(W, 'Hg', 7, box, { slow: 8 });
    KL.gas(W, 'Ne', 7, box, { slow: 10 });
    W.emitters.push({
      active: true, rate: 3.2,
      fire(w) {
        const atoms = w.mat.filter((m) => SP[m.sp].hasLevels);
        if (!atoms.length) return;
        const m = atoms[Math.floor(R() * atoms.length)];
        const s = SP[m.sp];
        const vw = w.view;
        const side = Math.floor(R() * 4);
        const x = side === 0 ? vw.x0 : side === 1 ? vw.x1 : vw.x0 + R() * (vw.x1 - vw.x0);
        const y = side === 2 ? vw.y0 : side === 3 ? vw.y1 : vw.y0 + R() * (vw.y1 - vw.y0);
        const dx = m.x - x, dy = m.y - y, l = Math.hypot(dx, dy);
        if (R() < 0.18) {
          w.fireLepton('e', x, y, dx / l, dy / l, 12 + R() * 15, 'demo');
          return;
        }
        const ups = s.up[m.lv];
        if (!ups.length) return;
        const ln = ups[Math.floor(R() * ups.length)];
        w.firePhoton(x, y, dx / l, dy / l, ln.E, 'demo');
      },
    });
  }

  // ------------------------------------------------------------ hlavní smyčka
  let last = performance.now(), sideT = 0, goalT = 0, frame = 0, holdAcc = 0;
  function tick(now) {
    const dtReal = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame++;
    const running = app.mode === 'menu' ? app.demo : !app.paused && !modalOpen();
    if (running) {
      const dt = dtReal * (app.mode === 'menu' ? 1 : app.speed);
      W.step(dt);
      if (app.ms && !app.ms.done && app.mode === 'mission') app.ms.t += dt;
      if (app.mission && app.mode === 'mission' && app.mission.update) app.mission.update(W, dt, app.ms, ui);
      // držená palba (dávka ∞)
      if (ptr && app.aim && app.burst === '∞' && isGun(app.tool) && app.mode !== 'menu') {
        holdAcc += dt;
        const a = app.aim;
        const far = Math.hypot(a.x1 - a.x0, a.y1 - a.y0) * rend.zoom > 10;
        if ((far || ptr.tgt) && holdAcc > 0.08) {
          holdAcc = 0;
          ptr.holdT = (ptr.holdT || 0) + 1;
          if (far) shoot(app.tool, curE(), a.x0, a.y0, shootDir());
          else if (ptr.tgt.m && ptr.tgt.m.dead) ptr.tgt = null;
          else shootAt(ptr.tgt, app.tool, curE());
        }
      }
    }
    const m = app.mode === 'menu' ? null : app.mission;
    rend.draw(W, {
      bg: m && m.bg ? m.bg : 'lab', labels: save.labels && app.mode !== 'menu', aim: app.aim, ghost: app.ghost, eraser: app.eraser,
      selected: app.selected, masked: app.masked, hover: app.mode !== 'menu' && !app.aim ? app.hover : null, hoverColor: aimColor(), shotDir: shotDir(),
      coachTarget: app.mode !== 'menu' && app.coach ? app.coach.target : null, boundsLabel: m ? m.boundsLabel : '', drawScenery: m ? m.drawScenery : null,
    });
    if (app.mode !== 'menu') {
      if (now - sideT > 33) { sideT = now; drawSide(); }
      if (now - goalT > 250) {
        goalT = now;
        goalCheck();
        updateStatLine();
        updateFocusSel();
        updateLimit();
        $('#timeBox').textContent = 't = ' + num(W.time, 1) + ' s';
        $('#specCount').textContent = app.specN ? app.specN + ' fotonů' : '';
        const tk = computeTicks();
        if (JSON.stringify(tk.map((x) => x.E)) !== JSON.stringify(ticksCache.map((x) => x.E))) { ticksCache = tk; ebarDirty = true; updateReadout(); }
        renderQChips();
        updateCoach();
        envOut();
      }
      if (ebarDirty) { ebarDirty = false; drawEbar(); }
      updateInfo();
    }
    requestAnimationFrame(tick);
  }

  function insets() {
    const st = $('#stage').getBoundingClientRect();
    const tools = $('#tools').getBoundingClientRect();
    const dock = $('#dock').getBoundingClientRect();
    const narrow = isCompact();
    const goals = $('#goals');
    const gr = goals.hidden ? null : goals.getBoundingClientRect();
    const b = W.bounds;
    const land = narrow && st.width > st.height;
    if (narrow) {
      // telefon: scéna vyplní vše kromě proužku navádění a spodní lišty (na šířku vedle úkolů)
      const hasG = gr && gr.height;
      return {
        l: land && hasG ? gr.right - st.left + 4 : 0,
        t: !land && hasG ? gr.bottom - st.top + 2 : 42,
        r: land && tools.width ? st.right - tools.left + 4 : 0,
        b: dock.height ? st.bottom - dock.top + 2 : 0,
        fit: app.fit || null,
      };
    }
    return {
      l: !tools.width ? 0 : gr && gr.height && !goals.classList.contains('docked') && st.width > 1000 ? gr.right - st.left + 8 : tools.right - st.left + 6,
      t: 52,
      r: 0,
      b: dock.height ? st.bottom - dock.top + 6 : 0,
      fit: app.fit || null,
    };
  }
  // telefon / malé okno: kompaktní ovládání; na výšku se scéna postaví (prohodí osy)
  const isCompact = () => window.innerWidth <= 820 || window.innerHeight <= 520;
  // jen komora s plynem (bez zrcadel, destiček, detektorů a zdrojů) – lze ji libovolně přetvarovat
  const reshapable = () => !!W.bounds && !W.plates.length && !W.mirrors.length && !W.detectors.length && !W.emitters.length && !W.g
    && !(app.mission && app.mission.portrait === false) && !W.mat.some((m) => m.fixed);
  function syncOrientation() {
    const cmp = isCompact();
    document.documentElement.classList.toggle('compact', cmp);
    if (app.mode !== 'mission' && app.mode !== 'sandbox') return false;
    if (reshapable()) return false;
    const canT = app.mode === 'sandbox' || !(app.mission && app.mission.portrait === false);
    const want = cmp && canT && window.innerHeight > window.innerWidth * 1.08;
    if (W.transposed !== want) {
      W.transpose();
      app.fit = contentRect(app.mission || {});
      return true;
    }
    return false;
  }
  // úkoly: na širokém displeji v pravém panelu (nepřekrývají scénu), na úzkém nad scénou
  function placeGoals() {
    const g = $('#goals');
    const docked = !isCompact() && save.side;
    const parent = docked ? $('#side') : $('#stage');
    if (g.parentElement !== parent) {
      if (docked) parent.prepend(g);
      else parent.insertBefore(g, $('#dock'));
      g.classList.toggle('docked', docked);
      g.classList.toggle('glass', !docked);
    }
  }
  let lastCompact = null;
  function onResize() {
    const cmp = isCompact();
    if (syncOrientation() || cmp !== lastCompact) {
      lastCompact = cmp;
      if (app.mode === 'mission' || app.mode === 'sandbox') { renderGoals(); app.fit = contentRect(app.mission || {}); }
    }
    // komora s plynem se přizpůsobí tvaru volné plochy
    if ((app.mode === 'mission' || app.mode === 'sandbox') && reshapable()) {
      const r = $('#stage').getBoundingClientRect(), I = insets();
      const vw = r.width - I.l - I.r, vh = r.height - I.t - I.b;
      if (vw > 50 && vh > 50 && W.reshape(vw / vh)) app.fit = contentRect(app.mission || {});
    }
    rend.resize(app.mode === 'menu' && app.demo ? { l: 0, t: 0, r: 0, b: 0 } : insets());
    W.view = rend.view;
    // na malém displeji částice ještě trochu zvětšíme
    rend.mag = (app.baseMag || 1) * (rend.zoom < 0.7 && (app.baseMag || 1) > 1 ? 1.3 : 1);
    placeGoals();
    const dk = $('#dock').getBoundingClientRect();
    document.documentElement.style.setProperty('--dockH', Math.round(dk.height || 0) + 'px');
    ebarDirty = true;
  }
  window.addEventListener('resize', onResize);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => onResize());
    ro.observe($('#stage'));
    ro.observe($('#dock'));
    ro.observe($('#goals'));
  }

  // ------------------------------------------------------------ start
  syncSide();
  onResize();
  demoScene();
  showMenu();
  app.mode = 'menu';
  app.prevMode = null;
  requestAnimationFrame(tick);

  // ladicí přístup z konzole
  window.KLapp = { app, W, rend, startMission, startSandbox, loadScene, goalCheck, closeModal, save, Voice };
})();
