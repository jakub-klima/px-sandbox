'use strict';
/* Kvantová dílna – vykreslování scény, energetických hladin a spektra */
(function () {
  const KL = window.KL;
  const { SP, HC } = KL;
  const TAU = Math.PI * 2;

  // ------------------------------------------------------------ barvy a sprity
  function hexRGB(h) {
    if (h.startsWith('rgb')) return h.match(/[\d.]+/g).slice(0, 3).map(Number);
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  KL.hexRGB = hexRGB;

  const cache = new Map();
  const K = 3; // rozlišení spritů (px na jednotku světa)
  function glowSprite(color, r) {
    const key = 'g' + color + r;
    let c = cache.get(key);
    if (c) return c;
    const S = Math.ceil(r * 2 * K);
    c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const rgb = hexRGB(color);
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, rgba(rgb, 0.9));
    gr.addColorStop(0.25, rgba(rgb, 0.45));
    gr.addColorStop(0.6, rgba(rgb, 0.12));
    gr.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    cache.set(key, c);
    return c;
  }
  function sphereSprite(color, r) {
    const key = 's' + color + r;
    let c = cache.get(key);
    if (c) return c;
    const S = Math.ceil(r * 2 * K) + 2;
    c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const rgb = hexRGB(color);
    const R0 = (r * K);
    const gr = g.createRadialGradient(S / 2 - R0 * 0.35, S / 2 - R0 * 0.4, R0 * 0.05, S / 2, S / 2, R0);
    gr.addColorStop(0, rgba(mix(rgb, [255, 255, 255], 0.75), 1));
    gr.addColorStop(0.35, rgba(mix(rgb, [255, 255, 255], 0.15), 1));
    gr.addColorStop(0.85, rgba(mix(rgb, [0, 0, 0], 0.45), 1));
    gr.addColorStop(1, rgba(mix(rgb, [0, 0, 0], 0.7), 1));
    g.fillStyle = gr;
    g.beginPath();
    g.arc(S / 2, S / 2, R0, 0, TAU);
    g.fill();
    cache.set(key, c);
    return c;
  }
  const lum = (color) => {
    const [r, g, b] = hexRGB(color);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  };

  // ------------------------------------------------------------ scéna
  class Renderer {
    constructor(canvas) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.zoom = 1;
      this.resize();
    }
    resize(ins) {
      if (ins) this.ins = ins;
      const I = this.ins || { l: 0, t: 0, r: 0, b: 0 };
      const r = this.cv.getBoundingClientRect();
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.cw = Math.max(50, r.width);
      this.ch = Math.max(50, r.height);
      this.cv.width = Math.round(this.cw * this.dpr);
      this.cv.height = Math.round(this.ch * this.dpr);
      const vw = Math.max(100, this.cw - I.l - I.r), vh = Math.max(100, this.ch - I.t - I.b);
      if (I.fit) {
        // úzký displej: přiblížit přímo na komoru
        const f = I.fit;
        this.zoom = Math.min(vw / (f.x1 - f.x0), vh / (f.y1 - f.y0), 2.2);
        this.cx = I.l + vw / 2 - ((f.x0 + f.x1) / 2) * this.zoom;
        this.cy = I.t + vh / 2 - ((f.y0 + f.y1) / 2) * this.zoom;
      } else {
        this.zoom = Math.min(vw / 1240, vh / 720);
        this.cx = I.l + vw / 2;
        this.cy = I.t + vh / 2;
      }
      this.view = { x0: -this.cx / this.zoom, y0: -this.cy / this.zoom, x1: (this.cw - this.cx) / this.zoom, y1: (this.ch - this.cy) / this.zoom };
    }
    toWorld(sx, sy) {
      return { x: (sx - this.cx) / this.zoom, y: (sy - this.cy) / this.zoom };
    }
    toScreen(x, y) {
      return { x: x * this.zoom + this.cx, y: y * this.zoom + this.cy };
    }
    worldTransform() {
      const z = this.zoom * this.dpr;
      this.ctx.setTransform(z, 0, 0, z, this.cx * this.dpr, this.cy * this.dpr);
    }
    draw(w, ui) {
      const ctx = this.ctx;
      const t = performance.now() / 1000;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      this.background(w, ui);
      this.worldTransform();
      this.scenery(w, ui, t);
      this.matter(w, ui, t);
      this.leptons(w, ui);
      this.photons(w, ui, t);
      this.effects(w);
      this.overlay(w, ui, t);
    }
    background(w, ui) {
      const ctx = this.ctx;
      const W = this.cv.width, H = this.cv.height;
      const style = ui.bg || 'lab';
      let g;
      if (style === 'sky') {
        g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#02030a');
        g.addColorStop(0.45, '#071433');
        g.addColorStop(0.85, '#123a73');
        g.addColorStop(1, '#2a5a8f');
      } else if (style === 'aurora') {
        g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#010207');
        g.addColorStop(0.6, '#04101c');
        g.addColorStop(1, '#0a2235');
      } else {
        g = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
        g.addColorStop(0, '#0c1424');
        g.addColorStop(1, '#04060c');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (style === 'lab') {
        // jemná mřížka
        this.worldTransform();
        const v = this.view;
        ctx.strokeStyle = 'rgba(120,160,220,0.05)';
        ctx.lineWidth = 1 / this.zoom;
        ctx.beginPath();
        for (let x = Math.ceil(v.x0 / 50) * 50; x < v.x1; x += 50) { ctx.moveTo(x, v.y0); ctx.lineTo(x, v.y1); }
        for (let y = Math.ceil(v.y0 / 50) * 50; y < v.y1; y += 50) { ctx.moveTo(v.x0, y); ctx.lineTo(v.x1, y); }
        ctx.stroke();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
    scenery(w, ui, t) {
      const ctx = this.ctx;
      const z = this.zoom;
      // ohraničení komory
      if (w.bounds) {
        const b = w.bounds, v = this.view;
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath();
        ctx.rect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
        ctx.rect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
        ctx.fill('evenodd');
        ctx.strokeStyle = 'rgba(150,200,255,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
        if (ui.boundsLabel) {
          ctx.fillStyle = 'rgba(170,210,255,0.6)';
          ctx.font = '600 13px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(ui.boundsLabel, b.x0 + 6, b.y0 - 8);
        }
      }
      // vlastní kulisy mise
      if (ui.drawScenery) ui.drawScenery(ctx, w, t, this);
      // kovové desky
      for (const p of w.plates) {
        const met = KL.METALS[p.metal];
        const c = hexRGB(met.color);
        const g = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
        g.addColorStop(0, rgba(mix(c, [255, 255, 255], 0.35), 1));
        g.addColorStop(0.5, rgba(c, 1));
        g.addColorStop(1, rgba(mix(c, [0, 0, 0], 0.45), 1));
        ctx.fillStyle = g;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#e8eef8';
        ctx.font = '600 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.metal + ' · ' + met.name, p.x + p.w / 2, p.y - 24);
        ctx.font = '13px system-ui, sans-serif';
        ctx.fillStyle = '#9fb2c8';
        ctx.fillText('výstupní práce W = ' + KL.num(met.W, 2) + ' eV', p.x + p.w / 2, p.y - 8);
      }
      // zrcadla
      for (const m of w.mirrors) {
        ctx.strokeStyle = m.R >= 1 ? '#e6eef8' : 'rgba(200,225,255,0.75)';
        ctx.lineWidth = m.R >= 1 ? 6 : 4;
        ctx.beginPath();
        ctx.moveTo(m.x1, m.y1);
        ctx.lineTo(m.x2, m.y2);
        ctx.stroke();
        if (m.label) {
          ctx.fillStyle = '#9fb2c8';
          ctx.font = '12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(m.label, (m.x1 + m.x2) / 2, Math.min(m.y1, m.y2) - 8);
        }
      }
      // detektory
      for (const d of w.detectors) {
        const fl = d.flash || 0;
        const col = d.color || '#7fe0c0';
        ctx.lineWidth = 2;
        ctx.strokeStyle = col;
        ctx.fillStyle = `rgba(127,224,192,${0.06 + fl * 0.35})`;
        if (d.shape === 'arc') {
          ctx.beginPath();
          ctx.arc(d.cx, d.cy, d.r2, d.a1, d.a2);
          ctx.arc(d.cx, d.cy, d.r1, d.a2, d.a1, true);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 0.5 + fl * 0.5;
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else {
          ctx.fillRect(d.x, d.y, d.w, d.h);
          ctx.globalAlpha = 0.6 + fl * 0.4;
          ctx.strokeRect(d.x, d.y, d.w, d.h);
          ctx.globalAlpha = 1;
          if (d.label) {
            ctx.fillStyle = col;
            ctx.font = '600 13px system-ui, sans-serif';
            ctx.textAlign = 'center';
            const ly = d.labelBelow ? d.y + d.h + 16 : d.y - 8;
            ctx.fillText(d.label + (d.showHits === false ? '' : ': ' + d.hits), d.x + d.w / 2, ly);
          }
        }
      }
      // zdroje (Slunce)
      for (const em of w.emitters) {
        if (em.draw) em.draw(ctx, w, t, em);
      }
    }
    matter(w, ui, t) {
      const ctx = this.ctx;
      const many = w.mat.length > 260;
      const labels = ui.labels && !many;
      const g = this.mag || 1;
      for (const m of w.mat) {
        const s = SP[m.sp];
        // u řídkých scén kreslíme částice větší, aby byly dobře vidět a dalo se na ně kliknout
        if (g !== 1) { ctx.save(); ctx.translate(m.x, m.y); ctx.scale(g, g); ctx.translate(-m.x, -m.y); }
        if (s.type === 'mol' || (s.type === 'ion' && s.atoms)) this.molecule(m, s, labels, t, ui);
        else this.atom(m, s, labels, t, ui);
        if (g !== 1) ctx.restore();
      }
    }
    atom(m, s, labels, t, ui) {
      const ctx = this.ctx;
      const masked = m.masked && ui.masked;
      const color = masked ? '#9aa6ba' : s.color;
      const ion = s.type === 'ion';
      let ex = 0, rc = s.r * 2;
      if (!ion && m.lv > 0) {
        const L = s.levels[m.lv];
        if (s.key === 'H') rc = s.r * (2 + 0.6 * m.lv);
        else rc = s.r * (2 + 1.8 * (L.E / s.IE));
        ex = 1;
      }
      if (m.hot > 0.05) {
        ctx.globalAlpha = Math.min(0.9, m.hot);
        const gs = glowSprite('#ff8a3a', s.r * 3);
        ctx.drawImage(gs, m.x - s.r * 3, m.y - s.r * 3, s.r * 6, s.r * 6);
      }
      if (!ion) {
        ctx.globalAlpha = Math.min(1, 0.5 + ex * 0.4 + m.flash * 0.4);
        const gs = glowSprite(color, rc);
        ctx.drawImage(gs, m.x - rc, m.y - rc, rc * 2, rc * 2);
      }
      ctx.globalAlpha = 1;
      const cr = ion ? s.r : s.r * 0.9;
      const sp = sphereSprite(color, cr);
      ctx.drawImage(sp, m.x - cr, m.y - cr, cr * 2, cr * 2);
      if (ex) {
        // elektron na vzdálenější „dráze“
        const a = t * (4 - Math.min(3, m.lv * 0.4)) + m.id;
        const rr = rc * 0.72;
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = 'rgba(150,220,255,0.35)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(m.x, m.y, rr, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#9fe8ff';
        ctx.beginPath();
        ctx.arc(m.x + Math.cos(a) * rr, m.y + Math.sin(a) * rr, 2.2, 0, TAU);
        ctx.fill();
      }
      if (ion) {
        ctx.strokeStyle = 'rgba(255,220,120,0.7)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(m.x, m.y, s.r + 4, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (s.radical && !ion && !masked) this.radicalDot(m, s.r, t);
      if (labels || masked) {
        const fs = Math.max(7, cr * 1.05);
        ctx.font = `700 ${fs}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = lum(color) > 150 ? '#0b1020' : '#f4f8ff';
        ctx.fillText(masked ? '?' : s.sym, m.x, m.y + 0.5);
        if (ion) {
          ctx.fillStyle = '#ffd36a';
          ctx.font = `700 ${fs}px system-ui, sans-serif`;
          ctx.fillText('+', m.x + cr + 3, m.y - cr - 1);
        }
        ctx.textBaseline = 'alphabetic';
      }
      if (ui.selected === m) this.selRing(m.x, m.y, Math.max(rc, s.r + 6));
    }
    molecule(m, s, labels, t, ui) {
      const ctx = this.ctx;
      if (m.hot > 0.05) {
        ctx.globalAlpha = Math.min(0.9, m.hot);
        const gs = glowSprite('#ff8a3a', s.r * 2.6);
        ctx.drawImage(gs, m.x - s.r * 2.6, m.y - s.r * 2.6, s.r * 5.2, s.r * 5.2);
        ctx.globalAlpha = 1;
      }
      const c = Math.cos(m.ang), sn = Math.sin(m.ang);
      const parts = s.atoms.map(([el, x, y]) => ({ el, x: m.x + x * c - y * sn, y: m.y + x * sn + y * c, r: KL.ELEMENTS[el].r * 0.8 }));
      parts.sort((a, b) => b.r - a.r);
      for (const p of parts) {
        const sp = sphereSprite(KL.ELEMENTS[p.el].color, p.r);
        ctx.drawImage(sp, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      if (labels) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const p of parts) {
          const col = KL.ELEMENTS[p.el].color;
          ctx.font = `700 ${Math.max(6, p.r * 0.95)}px system-ui, sans-serif`;
          ctx.fillStyle = lum(col) > 150 ? '#0b1020' : '#f4f8ff';
          ctx.fillText(p.el, p.x, p.y + 0.5);
        }
        ctx.textBaseline = 'alphabetic';
      }
      if (s.charge) {
        ctx.fillStyle = '#ffd36a';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.fillText('+', m.x + s.r + 2, m.y - s.r);
        ctx.strokeStyle = 'rgba(255,220,120,0.6)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(m.x, m.y, s.r + 4, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (s.radical) this.radicalDot(m, s.r, t);
      if (ui.selected === m) this.selRing(m.x, m.y, s.r + 6);
    }
    radicalDot(m, r, t) {
      const ctx = this.ctx;
      const a = t * 5 + m.id * 1.7;
      const x = m.x + Math.cos(a) * (r + 3), y = m.y + Math.sin(a) * (r + 3);
      ctx.globalAlpha = 0.9;
      const gs = glowSprite('#ffe14d', 5);
      ctx.drawImage(gs, x - 5, y - 5, 10, 10);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff3a0';
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, TAU);
      ctx.fill();
    }
    selRing(x, y, r) {
      const ctx = this.ctx;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    leptons(w, ui) {
      const ctx = this.ctx;
      const strong = w.B !== 0;
      for (const e of w.lep) {
        const col = e.k === 'e' ? '#4fd2ff' : '#ff5c9d';
        const tr = e.trail;
        if (tr.length > 2) {
          ctx.strokeStyle = col;
          ctx.lineWidth = strong ? 1.6 : 1.2;
          ctx.globalAlpha = strong ? 0.55 : 0.3;
          ctx.beginPath();
          ctx.moveTo(tr[0], tr[1]);
          for (let i = 2; i < tr.length; i += 2) ctx.lineTo(tr[i], tr[i + 1]);
          ctx.lineTo(e.x, e.y);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.globalCompositeOperation = 'lighter';
        const gs = glowSprite(col, 10);
        ctx.drawImage(gs, e.x - 10, e.y - 10, 20, 20);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = e.k === 'e' ? '#d8f6ff' : '#ffd6e6';
        ctx.beginPath();
        ctx.arc(e.x, e.y, 2.8, 0, TAU);
        ctx.fill();
        if (ui.labels && w.lep.length < 30) {
          ctx.fillStyle = col;
          ctx.font = '600 10px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(e.k === 'e' ? 'e⁻' : 'e⁺', e.x + 5, e.y - 5);
        }
        if (ui.selected === e) this.selRing(e.x, e.y, 6);
      }
    }
    photons(w, ui, t) {
      const ctx = this.ctx;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const p of w.ph) {
        const lam = HC / p.E;
        const rgb = KL.lamRGB(lam);
        const col = rgba(rgb, 0.95);
        const wl = Math.max(2.6, Math.min(16, 3 + 3.1 * Math.log10(Math.max(lam, 1e-4))));
        const len = 24, amp = 3.6;
        const nx = -p.dy, ny = p.dx;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        for (let s = 0; s <= len; s += 1.2) {
          const f = 1 - s / len;
          const o = Math.sin((s / wl) * TAU - t * 18 + p.ph0) * amp * f;
          const x = p.x - p.dx * s + nx * o, y = p.y - p.dy * s + ny * o;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const gs = glowSprite(`#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`, 9);
        ctx.globalAlpha = 0.85;
        ctx.drawImage(gs, p.x - 9, p.y - 9, 18, 18);
        ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'butt';
    }
    effects(w) {
      const ctx = this.ctx;
      for (const f of w.fx) {
        const k = f.t / f.life;
        const a = Math.max(0, 1 - k);
        if (f.kind === 'ring') {
          ctx.strokeStyle = f.color;
          ctx.globalAlpha = a;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(f.x, f.y, Math.max(0.5, f.r0 + (f.r1 - f.r0) * k), 0, TAU);
          ctx.stroke();
        } else if (f.kind === 'burst') {
          const r = (f.big ? 70 : 30) * (0.3 + k);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a * 0.9;
          const gs = glowSprite(f.color, 32);
          ctx.drawImage(gs, f.x - r, f.y - r, r * 2, r * 2);
          ctx.globalCompositeOperation = 'source-over';
        } else if (f.kind === 'zap') {
          ctx.strokeStyle = f.color;
          ctx.globalAlpha = a;
          ctx.lineWidth = 2;
          ctx.beginPath();
          const n = 7;
          for (let i = 0; i <= n; i++) {
            const tt = i / n;
            const j = i === 0 || i === n ? 0 : (Math.random() - 0.5) * 9;
            const x = f.x1 + (f.x2 - f.x1) * tt - (f.y2 - f.y1) * 0.0 + j, y = f.y1 + (f.y2 - f.y1) * tt + j;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        } else if (f.kind === 'line') {
          ctx.strokeStyle = f.color;
          ctx.globalAlpha = a * 0.9;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(f.x1, f.y1);
          ctx.lineTo(f.x2, f.y2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (f.kind === 'text') {
          ctx.globalAlpha = a;
          ctx.fillStyle = f.color;
          ctx.font = `700 ${f.big ? 17 : 13}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(0,0,0,0.9)';
          ctx.shadowBlur = 4;
          ctx.fillText(f.text, f.x, f.y - k * 26);
          ctx.shadowBlur = 0;
        }
        ctx.globalAlpha = 1;
      }
    }
    overlay(w, ui, t) {
      const ctx = this.ctx;
      const z = this.zoom;
      const aim = ui.aim;
      // terč pod kurzorem: kam poletí výstřel
      const tg = ui.hover;
      if (tg) {
        const p = tg.m ? { x: tg.m.x, y: tg.m.y, r: SP[tg.m.sp].r * (this.mag || 1) } : { x: tg.pl.x + tg.pl.w / 2, y: tg.y, r: tg.pl.w / 2 };
        const col = ui.hoverColor || '#fff';
        const r = p.r + 8 + Math.sin(t * 6) * 1.5;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2 / z;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a0 = i * (TAU / 4) + 0.35;
          ctx.moveTo(p.x + Math.cos(a0) * r, p.y + Math.sin(a0) * r);
          ctx.arc(p.x, p.y, r, a0, a0 + 0.85);
        }
        ctx.stroke();
        ctx.setLineDash([5 / z, 7 / z]);
        ctx.globalAlpha = 0.45;
        const sd = ui.shotDir || { x: 1, y: 0 };
        ctx.beginPath();
        ctx.moveTo(p.x - sd.x * 190, p.y - sd.y * 190);
        ctx.lineTo(p.x - sd.x * r, p.y - sd.y * r);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      // navádění: na který objekt kliknout
      const ct = ui.coachTarget;
      if (ct && !(ct.dead)) {
        const r0 = (ct.sp && SP[ct.sp] ? SP[ct.sp].r * (this.mag || 1) : 10) + 10;
        const k = (t * 1.2) % 1;
        ctx.strokeStyle = `rgba(255,226,122,${0.9 * (1 - k)})`;
        ctx.lineWidth = 2.5 / z;
        ctx.beginPath();
        ctx.arc(ct.x, ct.y, r0 + k * 26, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,226,122,0.9)';
        ctx.lineWidth = 2 / z;
        ctx.beginPath();
        ctx.arc(ct.x, ct.y, r0, 0, TAU);
        ctx.stroke();
        // šipka shora
        const by = ct.y - r0 - 14 - Math.abs(Math.sin(t * 4)) * 8;
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.moveTo(ct.x, by);
        ctx.lineTo(ct.x - 9, by - 14);
        ctx.lineTo(ct.x + 9, by - 14);
        ctx.closePath();
        ctx.fill();
      }
      if (aim) {
        const dx = aim.x1 - aim.x0, dy = aim.y1 - aim.y0;
        const l = Math.hypot(dx, dy);
        const col = aim.color || '#ffffff';
        // místo výstřelu
        ctx.strokeStyle = col;
        ctx.lineWidth = 2 / z;
        ctx.beginPath();
        ctx.arc(aim.x0, aim.y0, 7, 0, TAU);
        ctx.stroke();
        if (l > 4) {
          const ux = dx / l, uy = dy / l;
          // předpokládaná dráha
          ctx.setLineDash([6 / z, 8 / z]);
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.moveTo(aim.x0, aim.y0);
          ctx.lineTo(aim.x0 + ux * 3000, aim.y0 + uy * 3000);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          ctx.lineWidth = 3 / z;
          ctx.beginPath();
          ctx.moveTo(aim.x0, aim.y0);
          ctx.lineTo(aim.x1, aim.y1);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(aim.x1 + ux * 10, aim.y1 + uy * 10);
          ctx.lineTo(aim.x1 - uy * 7 - ux * 4, aim.y1 + ux * 7 - uy * 4);
          ctx.lineTo(aim.x1 + uy * 7 - ux * 4, aim.y1 - ux * 7 - uy * 4);
          ctx.fill();
        }
        if (aim.label) {
          ctx.font = `600 ${13 / z}px system-ui, sans-serif`;
          ctx.textAlign = 'left';
          ctx.fillStyle = col;
          ctx.shadowColor = '#000';
          ctx.shadowBlur = 4;
          ctx.fillText(aim.label, aim.x0 + 12 / z, aim.y0 - 12 / z);
          ctx.shadowBlur = 0;
        }
      }
      if (ui.ghost) {
        const g = ui.ghost;
        ctx.globalAlpha = 0.45;
        const s = SP[g.sp];
        if (s) {
          const r = s.r;
          const sp = sphereSprite(s.type === 'mol' ? KL.ELEMENTS[s.atoms[0][0]].color : s.color, r);
          ctx.drawImage(sp, g.x - r, g.y - r, r * 2, r * 2);
        }
        ctx.globalAlpha = 1;
      }
      if (ui.eraser) {
        ctx.strokeStyle = 'rgba(255,120,120,0.8)';
        ctx.lineWidth = 1.5 / z;
        ctx.beginPath();
        ctx.arc(ui.eraser.x, ui.eraser.y, ui.eraser.r, 0, TAU);
        ctx.stroke();
      }
    }
  }
  KL.Renderer = Renderer;
  KL.glowSprite = glowSprite;
  KL.sphereSprite = sphereSprite;

  // ------------------------------------------------------------ diagram energetických hladin
  // sloupce Grotrianova diagramu podle termu (multiplicita + orbitální moment)
  function colKey(sp, L) {
    if (sp === 'H') return 'n';
    const lab = L.label;
    const mult = (lab.match(/[¹³⁵]/) || [''])[0];
    const let_ = (lab.match(/[SPDspd]/g) || ['?']).pop().toUpperCase();
    if (sp === 'Ne') return lab === '2p⁶' ? 'P' : let_;
    return mult + let_;
  }
  const COL_ORDER = ['n', 'S', '¹S', 'P', '¹P', 'D', '¹D', '³S', '³P', '³D', '⁵S'];

  KL.drawLevels = function (ctx, W, H, o) {
    ctx.clearRect(0, 0, W, H);
    const s = SP[o.sp];
    ctx.font = '11px system-ui, sans-serif';
    if (!s && !o.masked) {
      ctx.fillStyle = '#6f7f96';
      ctx.textAlign = 'center';
      ctx.fillText('Klikni na atom (nástroj ✋), zobrazí se jeho hladiny.', W / 2, H / 2);
      return;
    }
    if (o.masked) {
      ctx.fillStyle = '#8b98ad';
      ctx.textAlign = 'center';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('Neznámý prvek – hladiny jsou skryté.', W / 2, H / 2 - 8);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('Pozoruj jeho čáry ve spektru.', W / 2, H / 2 + 12);
      return;
    }
    const base = s.type === 'ion' ? SP[s.neutral] : s;
    if (base.type === 'mol') return drawMolInfo(ctx, W, H, base, o);
    const levels = base.levels;
    const IE = base.IE;
    const padT = 16, padB = 16;
    const exc = levels.filter((l) => l.E > 0).map((l) => l.E);
    const minExc = exc.length ? Math.min(...exc) : IE;
    const broken = minExc > 0.45 * IE;
    const top = IE * 1.0 + Math.max(0.35, IE * 0.05);
    let yOf;
    if (broken) {
      const lo = minExc - 0.1 * (top - minExc);
      const gy = H - padB, y0 = H - padB - 34;
      yOf = (E) => (E <= 0 ? gy : E < lo ? gy - (E / lo) * (gy - y0) : y0 - ((E - lo) / (top - lo)) * (y0 - padT));
    } else {
      yOf = (E) => H - padB - (E / top) * (H - padT - padB);
    }
    // sloupce
    const keys = [];
    for (const L of levels) {
      const k = colKey(base.key, L);
      if (!keys.includes(k)) keys.push(k);
    }
    keys.sort((a, b) => (COL_ORDER.indexOf(a) + 99) % 99 - (COL_ORDER.indexOf(b) + 99) % 99);
    const left = 6, right = W - 6;
    const cw = (right - left) / keys.length;
    const colX = (k) => left + cw * (keys.indexOf(k) + 0.5);
    const single = keys.length === 1;
    const segX = (L) => {
      if (single) return [left + 58, right - 52];
      const cx = colX(colKey(base.key, L));
      return [cx - cw / 2 + 5, cx + cw / 2 - 5];
    };
    // kontinuum
    const yIE = yOf(IE);
    const hat = ctx.createLinearGradient(0, padT - 6, 0, yIE);
    hat.addColorStop(0, 'rgba(120,170,255,0.16)');
    hat.addColorStop(1, 'rgba(120,170,255,0.04)');
    ctx.fillStyle = hat;
    ctx.fillRect(left, padT - 6, right - left, yIE - padT + 6);
    ctx.strokeStyle = 'rgba(140,190,255,0.7)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(left, yIE);
    ctx.lineTo(right, yIE);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8fb6ff';
    ctx.textAlign = 'left';
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText('ionizace ' + KL.num(IE, 2) + ' eV', left + 4, yIE - 4);
    if (broken) {
      const yb = H - padB - 20;
      ctx.strokeStyle = 'rgba(160,175,200,0.35)';
      ctx.beginPath();
      for (let x = left; x < right; x += 12) { ctx.moveTo(x, yb - 3); ctx.lineTo(x + 6, yb + 3); }
      ctx.stroke();
    }
    // populace
    const pop = new Array(levels.length).fill(0);
    let ions = 0;
    if (o.world) for (const m of o.world.mat) {
      if (m.masked && o.hideMasked) continue;
      if (m.sp === base.key) pop[m.lv]++;
      else if (m.sp === base.ion) ions++;
    }
    // náhled nástroje (foton / elektron)
    const fromLv = o.fromLv || 0;
    const fromE = levels[fromLv].E;
    let resLine = null;
    if (o.toolE && o.tool === 'photon') {
      for (const ln of base.up[fromLv]) if (Math.abs(o.toolE - ln.E) <= KL.tol(ln.E)) resLine = ln;
      for (const ln of base.down[fromLv]) if (!ln.forbidden && Math.abs(o.toolE - ln.E) <= KL.tol(ln.E)) resLine = ln;
    }
    // hladiny
    const labelsL = [];
    levels.forEach((L, i) => {
      const y = yOf(L.E);
      const [x0, x1] = segX(L);
      const reach = o.tool === 'electron' && o.toolE && L.E - fromE > 0 && L.E - fromE <= o.toolE;
      const hit = resLine && (resLine.u === i || (resLine.l === i && fromLv !== i));
      ctx.strokeStyle = hit ? '#7dffb0' : reach ? '#7fd8ff' : L.meta ? '#d6b26a' : '#c9d3e3';
      ctx.lineWidth = hit ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
      if (pop[i]) {
        const n = Math.min(pop[i], 12);
        ctx.fillStyle = i ? '#ffe680' : '#9fdcff';
        for (let k = 0; k < n; k++) {
          ctx.beginPath();
          ctx.arc(x0 + 6 + k * 6, y - 3.5, 2.2, 0, TAU);
          ctx.fill();
        }
        if (pop[i] > 12) {
          ctx.font = '9px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('+' + (pop[i] - 12), x0 + 6 + 12 * 6, y - 1);
        }
      }
      labelsL.push({ y, x0, x1, L, i });
    });
    // popisky s rozestupy
    const groups = {};
    for (const l of labelsL) (groups[single ? 'n' : colKey(base.key, l.L)] = groups[single ? 'n' : colKey(base.key, l.L)] || []).push(l);
    for (const g of Object.values(groups)) {
      g.sort((a, b) => b.y - a.y);
      let last = 1e9;
      for (const l of g) {
        let ly = l.y + 3.5;
        if (ly > last - 10) ly = last - 10;
        last = ly;
        l.ly = ly;
      }
    }
    ctx.font = '10.5px system-ui, sans-serif';
    for (const l of labelsL) {
      ctx.fillStyle = l.L.meta ? '#d6b26a' : '#aebbd0';
      if (single) {
        ctx.textAlign = 'right';
        ctx.fillText(l.L.label, l.x0 - 5, l.ly);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#6f7f96';
        ctx.fillText(KL.num(l.L.E, 2), l.x1 + 5, l.ly);
        if (Math.abs(l.ly - 3.5 - l.y) > 1) {
          ctx.strokeStyle = 'rgba(150,160,180,0.3)';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(l.x0 - 3, l.ly - 3.5);
          ctx.lineTo(l.x0, l.y);
          ctx.moveTo(l.x1 + 3, l.ly - 3.5);
          ctx.lineTo(l.x1, l.y);
          ctx.stroke();
        }
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(l.L.label, l.x0, l.ly - 8 + (l.ly - 3.5 - l.y));
        ctx.textAlign = 'right';
        ctx.fillStyle = '#6f7f96';
        ctx.fillText(KL.num(l.L.E, 2), l.x1, l.ly - 8 + (l.ly - 3.5 - l.y));
      }
    }
    if (ions) {
      ctx.fillStyle = '#ffd36a';
      ctx.textAlign = 'right';
      ctx.font = '600 10.5px system-ui, sans-serif';
      ctx.fillText('ionty ' + base.sym + '⁺: ' + ions, right - 4, padT + 4);
    }
    // šipky přechodů
    const now = o.now;
    const xMid = (i) => {
      const [a, b] = segX(levels[i]);
      return (a + b) / 2;
    };
    let k = 0;
    const drawnLam = new Set();
    for (const ev of o.history || []) {
      const age = now - ev.t;
      if (age > 3.2) continue;
      const al = Math.max(0, 1 - age / 3.2);
      k++;
      const jitter = single ? ((k * 23) % 140) - 70 : ((k * 7) % 20) - 10;
      let xa, xb, ya, yb;
      if (ev.kind === 'ion') {
        xa = xMid(ev.from) + jitter; xb = xa + 10; ya = yOf(levels[ev.from].E); yb = padT;
      } else if (ev.kind === 'recomb') {
        xb = xMid(ev.to) + jitter; xa = xb - 10; ya = padT; yb = yOf(levels[ev.to].E);
      } else {
        xa = xMid(ev.from) + jitter; xb = xMid(ev.to) + jitter; ya = yOf(levels[ev.from].E); yb = yOf(levels[ev.to].E);
        if (single) xb = xa;
      }
      const col = ev.lam ? KL.lamCSS(ev.lam, al) : `rgba(127,216,255,${al})`;
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 2;
      const wavy = ev.kind === 'emit' || ev.kind === 'stim' || ev.kind === 'recomb';
      if (ev.kind === 'eexc' || ev.kind === 'transfer' || ev.kind === 'thermal') ctx.setLineDash([4, 3]);
      ctx.beginPath();
      const L = Math.hypot(xb - xa, yb - ya) || 1;
      const ux = (xb - xa) / L, uy = (yb - ya) / L;
      if (wavy) {
        for (let s2 = 0; s2 <= L - 6; s2 += 1.5) {
          const o2 = Math.sin(s2 / 3.2) * 3;
          const x = xa + ux * s2 - uy * o2, y = ya + uy * s2 + ux * o2;
          if (s2 === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      } else {
        ctx.moveTo(xa, ya);
        ctx.lineTo(xb - ux * 6, yb - uy * 6);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(xb, yb);
      ctx.lineTo(xb - ux * 7 - uy * 4, yb - uy * 7 + ux * 4);
      ctx.lineTo(xb - ux * 7 + uy * 4, yb - uy * 7 - ux * 4);
      ctx.fill();
      if (ev.lam && (ev.kind === 'emit' || ev.kind === 'abs') && age < 2.5) {
        const lk = Math.round(ev.lam * 10);
        if (!drawnLam.has(lk)) {
          drawnLam.add(lk);
          ctx.font = '600 10px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(KL.fmtL(ev.lam), Math.max(xa, xb) + 5, (ya + yb) / 2);
        }
      }
    }
    // foton / elektron připravený k výstřelu
    if (o.toolE && (o.tool === 'photon' || o.tool === 'electron')) {
      const x = right - 14;
      const y0 = yOf(fromE);
      const Et = fromE + o.toolE;
      const y1 = Et >= top ? padT - 4 : yOf(Et);
      const lam = HC / o.toolE;
      ctx.strokeStyle = o.tool === 'photon' ? KL.lamCSS(lam, 0.95) : '#7fd8ff';
      if (o.tool === 'electron') ctx.setLineDash([4, 3]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x - 5, y1 + 7);
      ctx.lineTo(x, y1);
      ctx.lineTo(x + 5, y1 + 7);
      ctx.stroke();
      ctx.font = '600 10.5px system-ui, sans-serif';
      ctx.textAlign = 'right';
      const fillText0 = ctx.fillText.bind(ctx);
      // popisek s tmavým podkladem, aby se nepřekrýval s hladinami
      const label = (txt, lx, ly) => {
        const st = ctx.fillStyle;
        const wd = ctx.measureText(txt).width;
        ctx.fillStyle = 'rgba(8,12,23,0.88)';
        ctx.fillRect(lx - wd - 4, ly - 10, wd + 8, 14);
        ctx.fillStyle = st;
        fillText0(txt, lx, ly);
      };
      if (o.tool === 'photon') {
        if (resLine) {
          ctx.fillStyle = '#7dffb0';
          const up = resLine.l === fromLv;
          label((up ? 'rezonance ' : 'stimulace ') + levels[resLine.l].label + ' ↔ ' + levels[resLine.u].label, x - 8, Math.max(padT + 22, y1 - 6));
        } else if (Et >= IE) {
          ctx.fillStyle = '#8fb6ff';
          label('ionizuje, Ek = ' + KL.fmtE(Et - IE), x - 8, Math.max(padT + 22, y1 + 14));
        } else {
          ctx.fillStyle = '#7f8ca3';
          label('mimo rezonanci – projde', x - 8, Math.max(padT + 22, y1 - 6));
        }
      } else {
        ctx.fillStyle = '#7fd8ff';
        ctx.fillText(Et >= IE ? 'může i ionizovat' : 'dosáhne na modré hladiny', x - 8, Math.max(padT + 22, y1 + 4));
      }
    }
  };

  function drawMolInfo(ctx, W, H, s, o) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c9d3e3';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(s.formula + ' – ' + s.name, 8, 16);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#93a2b8';
    ctx.fillText('vazebná (disociační) energie: ' + KL.num(s.D, 2) + ' eV  →  ' + KL.fmtL(HC / s.D), 8, 32);
    if (s.radical) {
      ctx.fillStyle = '#ffe680';
      ctx.fillText('radikál – má nepárový elektron, je velmi reaktivní', 8, 47);
    }
    // absorpční křivka
    const x0 = 34, x1 = W - 10, y0 = H - 22, y1 = 62;
    const Emin = 1.5, Emax = 15;
    const xOf = (E) => x0 + (Math.log(E / Emin) / Math.log(Emax / Emin)) * (x1 - x0);
    // viditelný pás
    for (let lam = 380; lam <= 750; lam += 4) {
      const E = HC / lam;
      ctx.fillStyle = KL.lamCSS(lam, 0.18);
      ctx.fillRect(xOf(E), y1, Math.max(1, xOf(HC / (lam - 4)) - xOf(E)), y0 - y1);
    }
    ctx.strokeStyle = 'rgba(160,175,200,0.4)';
    ctx.strokeRect(x0, y1, x1 - x0, y0 - y1);
    ctx.fillStyle = '#7f8ca3';
    ctx.font = '9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const lam of [700, 500, 400, 300, 200, 150, 100]) ctx.fillText(lam + '', xOf(HC / lam), y0 + 11);
    ctx.textAlign = 'right';
    ctx.fillText('nm', x1, y0 + 20);
    ctx.save();
    ctx.translate(12, (y0 + y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('rozštěpení fotonem', 0, 0);
    ctx.restore();
    if (s.photo) {
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      let first = true;
      for (let i = 0; i <= 240; i++) {
        const E = Emin * Math.pow(Emax / Emin, i / 240);
        const p = E >= s.photo.min ? s.photo.p(E) : 0;
        const x = xOf(E), y = y0 - p * (y0 - y1);
        if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (s.photo.note) {
        ctx.fillStyle = '#c7b48a';
        ctx.textAlign = 'left';
        ctx.font = '10.5px system-ui, sans-serif';
        wrap(ctx, s.photo.note, x0 + 4, y1 + 13, x1 - x0 - 8, 12);
      }
    } else {
      ctx.fillStyle = '#8b98ad';
      ctx.textAlign = 'center';
      ctx.fillText(s.note || 'v tomto rozsahu světlo téměř nepohlcuje', (x0 + x1) / 2, (y0 + y1) / 2);
    }
    if (o.toolE && o.tool === 'photon' && o.toolE > Emin && o.toolE < Emax) {
      const x = xOf(o.toolE);
      ctx.strokeStyle = KL.lamCSS(HC / o.toolE, 1);
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x, y1);
      ctx.lineTo(x, y0);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  function wrap(ctx, text, x, y, maxW, lh) {
    const words = text.split(' ');
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) {
        ctx.fillText(line, x, y);
        y += lh;
        line = w;
      } else line = t;
    }
    if (line) ctx.fillText(line, x, y);
  }
  KL.wrapText = wrap;

  // ------------------------------------------------------------ spektrometr
  const E_LO = 0.15, E_MID = 40, E_HI = 3e6;
  KL.specX = (E, W) => {
    const x0 = 8, xm = W * 0.8, x1 = W - 8;
    if (E <= E_MID) return x0 + (Math.log(Math.max(E, E_LO) / E_LO) / Math.log(E_MID / E_LO)) * (xm - x0);
    return xm + 8 + (Math.log(Math.min(E, E_HI) / E_MID) / Math.log(E_HI / E_MID)) * (x1 - xm - 8);
  };
  KL.drawSpectrum = function (ctx, W, H, o) {
    ctx.clearRect(0, 0, W, H);
    const top = 6, bot = H - 26;
    const X = (E) => KL.specX(E, W);
    // pozadí: viditelný pás
    for (let lam = 380; lam < 750; lam += 2) {
      const xa = X(HC / lam), xb = X(HC / (lam + 2));
      ctx.fillStyle = KL.lamCSS(lam, 0.16);
      ctx.fillRect(xb, top, xa - xb + 0.6, bot - top);
    }
    const xm = W * 0.8;
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(xm + 8, top, W - 8 - xm - 8, bot - top);
    ctx.strokeStyle = 'rgba(160,175,200,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, bot);
    ctx.lineTo(xm, bot);
    ctx.moveTo(xm + 8, bot);
    ctx.lineTo(W - 8, bot);
    ctx.stroke();
    // osy
    ctx.fillStyle = '#7f8ca3';
    ctx.font = '9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const lam of [5000, 2000, 1000, 500, 300, 200, 100, 50]) {
      const x = X(HC / lam);
      ctx.fillRect(x, bot, 1, 3);
      ctx.fillText(lam >= 1000 ? lam / 1000 + ' µm' : lam + '', x, bot + 12);
    }
    for (const [E, l] of [[1e3, '1 keV'], [1e6, '1 MeV']]) {
      const x = X(E);
      ctx.fillRect(x, bot, 1, 3);
      ctx.fillText(l, x, bot + 12);
    }
    ctx.fillStyle = '#5d6b80';
    ctx.font = '9px system-ui, sans-serif';
    ctx.fillText('nm', 8 + 6, bot + 22);
    ctx.fillText('IR', X(HC / 1800), top + 9);
    ctx.fillText('viditelné', X(HC / 540), top + 9);
    ctx.fillText('UV', X(HC / 200), top + 9);
    ctx.fillText('RTG / γ', (xm + W) / 2, top + 9);
    // histogram
    const bins = o.bins;
    let max = 1;
    for (const v of bins.values()) max = Math.max(max, v.n);
    for (const [, v] of bins) {
      const x = X(v.E);
      const h = (bot - top - 14) * Math.sqrt(v.n / max);
      ctx.fillStyle = v.E > 1e4 ? '#d6ffd6' : KL.lamCSS(HC / v.E, 1);
      ctx.fillRect(x - 1, bot - h, 2.2, h);
      if (v.flash > 0) {
        ctx.globalAlpha = v.flash;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 1.5, bot - h - 3, 3, 3);
        ctx.globalAlpha = 1;
      }
    }
    // popisky čar
    const labs = [...bins.values()].filter((v) => v.name).sort((a, b) => b.n - a.n).slice(0, 7);
    labs.sort((a, b) => a.E - b.E);
    ctx.font = '600 9.5px system-ui, sans-serif';
    let lastX = -1e9, row = 0;
    for (const v of labs) {
      const x = X(v.E);
      const h = (bot - top - 14) * Math.sqrt(v.n / max);
      row = x - lastX < 60 ? row + 1 : 0;
      lastX = x;
      ctx.fillStyle = v.E > 1e4 ? '#d6ffd6' : KL.lamCSS(HC / v.E, 1);
      ctx.textAlign = 'center';
      ctx.fillText(v.name, Math.min(W - 30, Math.max(30, x)), Math.max(top + 20 + row * 11, bot - h - 4 - row * 11));
    }
    // aktuální energie fotonu
    if (o.toolE) {
      const x = X(o.toolE);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bot);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (!bins.size) {
      ctx.fillStyle = '#5d6b80';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Zatím žádné vyzářené fotony.', W / 2, (top + bot) / 2 + 6);
    }
  };
})();
