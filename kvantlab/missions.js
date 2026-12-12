'use strict';
/* Kvantová dílna – mise a scény laboratoře */
(function () {
  const KL = window.KL;
  const { SP, HC } = KL;
  const R = Math.random;

  // ------------------------------------------------------------ pomocné funkce pro scény
  function gas(w, sp, n, rect, o = {}) {
    const s = SP[sp];
    const out = [];
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0;
      for (let k = 0; k < 40; k++) {
        x = rect.x0 + s.r + R() * (rect.x1 - rect.x0 - 2 * s.r);
        y = rect.y0 + s.r + R() * (rect.y1 - rect.y0 - 2 * s.r);
        if (o.yBias) y = rect.y1 - s.r - Math.pow(R(), o.yBias) * (rect.y1 - rect.y0 - 2 * s.r);
        let ok = true;
        for (const m of w.mat) if (Math.hypot(m.x - x, m.y - y) < s.r + SP[m.sp].r + 3) { ok = false; break; }
        if (ok) break;
      }
      const opt = {};
      if (o.slow !== undefined) {
        const a = R() * Math.PI * 2, v = o.slow * (0.3 + R() * 0.7);
        opt.vx = Math.cos(a) * v; opt.vy = Math.sin(a) * v;
      }
      if (o.fixed) opt.fixed = true;
      if (o.masked) opt.masked = true;
      out.push(w.addMatter(sp, x, y, opt));
    }
    return out;
  }
  function lattice(w, sp, cx, cy, cols, rows, d) {
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const m = w.addMatter(sp, cx + (i - (cols - 1) / 2) * d + (j % 2) * d * 0.5, cy + (j - (rows - 1) / 2) * d * 0.87, { fixed: true });
        m.fixedScene = true;
      }
  }
  function chamber(w, x0, y0, x1, y1) { w.bounds = { x0, y0, x1, y1 }; }
  const vacuum = (w) => { w.T = 20; w.thermo = 0; };
  const isVis = (lam) => lam >= 380 && lam <= 750;
  const lineIs = (name) => (e) => e.line && e.line.name === name;

  // Slunce jako zdroj fotonů
  function sun(w, x0, x1, y, rate, pick) {
    const em = {
      active: true, rate, x0, x1, y,
      fire(w2, em2) {
        const E = em2.pick ? em2.pick() : pick();
        if (!E) return;
        const x = em2.x0 + R() * (em2.x1 - em2.x0);
        const a = Math.PI / 2 + (R() - 0.5) * 0.12;
        w2.firePhoton(x, em2.y, Math.cos(a), Math.sin(a), E, 'sun');
      },
      draw(ctx, w2, t) {
        const cx = (em.x0 + em.x1) / 2;
        const g = ctx.createRadialGradient(cx, em.y - 30, 10, cx, em.y - 30, 170);
        g.addColorStop(0, 'rgba(255,240,180,0.95)');
        g.addColorStop(0.25, 'rgba(255,200,90,0.5)');
        g.addColorStop(1, 'rgba(255,160,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, em.y - 30, 170, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(em.label || 'Slunce', cx, em.y - 40);
      },
    };
    em.pick = pick;
    w.emitters.push(em);
    return em;
  }
  function groundScenery(label) {
    return (ctx, w) => {
      const b = w.bounds;
      const g = ctx.createLinearGradient(0, b.y1, 0, b.y1 + 90);
      g.addColorStop(0, '#2f6b3a');
      g.addColorStop(1, '#1a2f1c');
      ctx.fillStyle = g;
      ctx.fillRect(b.x0 - 300, b.y1, b.x1 - b.x0 + 600, 120);
      ctx.fillStyle = '#cfe8c8';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, (b.x0 + b.x1) / 2, b.y1 + 34);
    };
  }

  // stabilně vybraný atom, na který navádění ukazuje (nejblíž středu komory)
  function tgt(w, ms, sp, pred) {
    let m = ms.tgtM;
    if (!m || m.dead || m.sp !== sp || (pred && !pred(m))) {
      let best = null, bd = Infinity;
      for (const x of w.mat) {
        if (x.sp !== sp || (pred && !pred(x))) continue;
        const d = Math.hypot(x.x - 60, x.y);
        if (d < bd) { bd = d; best = x; }
      }
      ms.tgtM = m = best;
    }
    return m;
  }
  const near = (E, x) => Math.abs(E - x) <= KL.tol(x);
  const chip = (sub) => `.qchip[data-sub="${sub}"]`;

  // ------------------------------------------------------------ mise
  const CH = ['Atom vodíku', 'Spektra prvků', 'Světlo a pevná látka', 'Chemie světla a tepla', 'Vysoké energie a antihmota'];
  KL.CHAPTERS = CH;

  const M = [];
  // ======================================== KAPITOLA I
  M.push({
    id: 'skok', ch: 0, icon: '⤴', title: 'Kvantový skok',
    short: 'Vybuď elektron ve vodíku fotonem přesné energie.',
    brief: `<p>Elektron v atomu vodíku nemůže mít jakoukoli energii – jen hodnoty <b>E<sub>n</sub> = −13,6 eV / n²</b>. Mezi nimi „skáče“ a jinde být nemůže.</p>
<p>Foton svou energii předá <b>celou, nebo vůbec</b>. Aby elektron přeskočil z n = 1 na n = 2, musí foton nést přesně <b>10,20 eV</b> – to je ultrafialové světlo o vlnové délce 121,6 nm.</p>
<p>Zkus nejdřív obyčejné viditelné světlo: projde atomem, jako by tam nebyl. Pak nalaď správnou energii.</p>`,
    how: 'Klikni na atom vodíku – vystřelíš na něj foton. Energii fotonu vybíráš tlačítky dole. Žlutý rámeček v panelu úkolů ti poradí krok za krokem.',
    coach(w, ms, app) {
      const c = ms.counts;
      const H = tgt(w, ms, 'H', (m) => m.lv === 0);
      if (c[0] >= 1) return { text: '<b>Zásah!</b> Elektron vyskočil na 2. hladinu – vpravo v diagramu hladin. Teď jen chvíli čekej: spadne zpět a vyzáří foton.', done: true };
      if (!w.stats.photons) return { text: 'Klikni na atom vodíku označený žlutou šipkou. Vystřelíš na něj foton <b>červeného světla</b>.', target: H };
      if (!near(app.photonE, 10.199)) return { text: 'Foton atomem prolétl, jako by tam nebyl: červené světlo nemá správnou energii. Klikni dole na tlačítko <b>121,6 nm · H 1→2</b>.', ui: chip('H 1→2') };
      return { text: 'Tohle je ultrafialový foton s energií přesně <b>10,2 eV</b> – přesně tolik dělí 1. a 2. hladinu. Teď znovu klikni na atom.', target: H };
    },
    tools: ['photon', 'hand'], photon: { min: 0.5, max: 30, E: 1.9 }, focus: 'H',
    setup(w) {
      vacuum(w);
      chamber(w, -430, -280, 560, 280);
      gas(w, 'H', 6, { x0: -300, y0: -200, x1: 450, y1: 200 }, { slow: 14 });
    },
    boundsLabel: 'vakuová komora · atomární vodík',
    goals: [
      { text: 'Vybuď elektron vodíku z n = 1 na n = 2', ev: 'absorb', test: (e) => e.sp === 'H' && e.from === 0 && e.to === 1 },
      { text: 'Dočkej se, až atom vyzáří foton Lyman α (121,6 nm)', ev: 'emit', test: lineIs('Lyman α') },
    ],
    stars: { stat: 'photons', t: [3, 8] },
    hints: [
      'Vyber nástroj Foton. Energii nastavíš na barevném pruhu dole nebo zadáním „121,6 nm“ do políčka.',
      'Táhni myší od místa, odkud má foton vyletět, směrem k atomu – a pusť. Čím delší tah, tím lépe se míří.',
      'Vpravo v diagramu hladin uvidíš šipku fotonu. Když zezelená, energie sedí na přechod.',
    ],
    done: 'Atom pohltil foton, jen když energie přesně odpovídala rozdílu hladin. Vrátil se zpět vyzářením stejného UV fotonu do náhodného směru. Proto plyn pohlcuje jen určité „čáry“ ze spojitého světla.',
  });
  M.push({
    id: 'balmer', ch: 0, icon: '🌈', title: 'Barvy vodíku',
    short: 'Přiměj vodík svítit viditelnými čarami Balmerovy série.',
    brief: `<p>Vodíková výbojka svítí růžově. Ta barva vzniká, když elektron padá z vyšších hladin na <b>n = 2</b> – rozdíly energií pak padnou do viditelného světla:</p>
<ul><li><b>Hα</b> 656 nm (červená): 3 → 2</li><li><b>Hβ</b> 486 nm (modrozelená): 4 → 2</li><li><b>Hγ</b> 434 nm (fialová): 5 → 2</li></ul>
<p>Atom musíš nejdřív dostat výš ultrafialovým fotonem (z n = 1 na n = 3, 4, 5) a pak čekat, kudy se vrátí. Cest dolů je víc a každá má svou pravděpodobnost.</p>`,
    how: 'Vyber dole přechod <b>H 1→3</b>, <b>1→4</b> nebo <b>1→5</b> a klikej na atomy. Pak sleduj, jakou barvou elektron cestou dolů posvítí.',
    coach(w, ms, app) {
      const c = ms.counts;
      const need = c[0] < 1 ? ['červená Hα', 3, 12.088] : c[1] < 1 ? ['modrozelená Hβ', 4, 12.749] : c[2] < 1 ? ['fialová Hγ', 5, 13.054] : null;
      if (!need) return null;
      const [nm, n, En] = need;
      if (!near(app.photonE, En)) return { text: `Čára ${nm} vzniká, když elektron spadne z ${n}. hladiny na 2. Nejdřív ho tam dostaň: klikni dole na <b>H 1→${n}</b>.`, ui: chip('H 1→' + n) };
      return { text: `Klikej na atomy (klidně dávkou 5). Elektron vyskočí na ${n}. hladinu a pak padá dolů. Zastaví-li se cestou na 2. hladině, vznikne ${nm}. Často ale spadne rovnou na 1. – pak to zkus znovu.`, target: tgt(w, ms, 'H', (m) => m.lv === 0) };
    },
    tools: ['photon', 'hand'], photon: { min: 0.5, max: 30, E: 12.09 }, focus: 'H',
    setup(w) {
      vacuum(w);
      chamber(w, -430, -280, 560, 280);
      gas(w, 'H', 9, { x0: -300, y0: -220, x1: 470, y1: 220 }, { slow: 14 });
    },
    boundsLabel: 'vakuová komora · atomární vodík',
    goals: [
      { text: 'Vyzáření červené čáry Hα (656 nm)', ev: 'emit', test: lineIs('Hα') },
      { text: 'Vyzáření modrozelené čáry Hβ (486 nm)', ev: 'emit', test: lineIs('Hβ') },
      { text: 'Vyzáření fialové čáry Hγ (434 nm)', ev: 'emit', test: lineIs('Hγ') },
    ],
    stars: { stat: 'photons', t: [14, 28] },
    hints: [
      'Na n = 3 vede foton 12,09 eV (102,6 nm), na n = 4 foton 12,75 eV (97,3 nm), na n = 5 foton 13,05 eV (95,0 nm).',
      'Z n = 3 spadne atom přímo na n = 1 asi v polovině případů – pak vyzáří jen UV foton Lyman β. Zkoušej dál.',
      'Dávka „5“ vystřelí pět fotonů za sebou stejným směrem.',
    ],
    done: 'Johann Balmer v roce 1885 uhodl vzorec pro tyhle čáry bez jakékoli teorie. Bohr ho v roce 1913 vysvětlil kvantovými skoky – přesně tím, co sis teď vyzkoušel(a). Hα je i důvod, proč mlhoviny na fotkách září červeně.',
  });
  M.push({
    id: 'ionizace', ch: 0, icon: '⇗', title: 'Vytrhni elektron',
    short: 'Fotoionizace – a s co nejmenší ztrátou energie.',
    brief: `<p>Nad hladinami leží <b>ionizační mez 13,6 eV</b>. Foton s vyšší energií elektron z atomu úplně vytrhne – a tady už neplatí „přesně, nebo vůbec“: projde <b>jakákoli</b> energie nad mezí.</p>
<p>Co přebývá, odnese elektron jako pohybovou energii: <b>E<sub>k</sub> = hf − 13,6 eV</b>. Z atomu zbude holé jádro – proton.</p>
<p>Zkus jednou trefit energii tak, aby elektron odlétal skoro pomalu.</p>`,
    how: 'Nastav foton nad 13,6 eV (tlačítko <b>ionizace H</b>) a klikni na atom.',
    coach(w, ms, app) {
      const c = ms.counts, E = app.photonE;
      const H = tgt(w, ms, 'H', (m) => m.lv === 0);
      if (c[0] < 3) {
        if (E < 13.598) return { text: 'Foton musí mít aspoň <b>13,6 eV</b> – to je hranice ionizace. Klikni dole na <b>ionizace H</b> nebo posuň značku na pruhu víc doprava.', ui: chip('ionizace H') };
        return { text: 'Klikni na atom. Foton elektron úplně vytrhne a zbude holý proton (přerušovaný kroužek). Čím víc energie nad 13,6 eV, tím rychleji elektron uletí.', target: H };
      }
      if (c[1] < 1) {
        if (E > 14.098 || E < 13.598) return { text: 'Teď co nejšetrněji: jen kousek nad 13,6 eV. Klikni na <b>ionizace H</b> – elektronu pak nezbude skoro žádná rychlost.', ui: chip('ionizace H') };
        return { text: 'Klikni na atom a sleduj, jak pomalu elektron odplouvá.', target: H };
      }
      return null;
    },
    tools: ['photon', 'hand'], photon: { min: 1, max: 100, E: 20 }, focus: 'H',
    setup(w) {
      vacuum(w);
      chamber(w, -430, -280, 560, 280);
      gas(w, 'H', 7, { x0: -300, y0: -220, x1: 470, y1: 220 }, { slow: 14 });
    },
    boundsLabel: 'vakuová komora · atomární vodík',
    goals: [
      { text: 'Ionizuj fotony 3 atomy vodíku', ev: 'ionize', test: (e) => e.sp === 'H' && e.by === 'photon', need: 3 },
      { text: 'Jedna ionizace, po které elektron odletí s Eₖ ≤ 0,5 eV', ev: 'ionize', test: (e) => e.sp === 'H' && e.by === 'photon' && e.KE <= 0.5 },
    ],
    stars: { stat: 'photons', t: [5, 10] },
    hints: [
      'Energie fotonu 14,0 eV dá elektronu 0,4 eV. Vlnová délka je pak 88,6 nm.',
      'Rychlost vylétajícího elektronu je vidět – rychlejší elektron = víc energie navíc.',
    ],
    done: 'Na tomhle principu funguje fotoelektronová spektroskopie: změříš rychlost vyletujících elektronů a zjistíš, jak pevně byly vázané. Kosmické UV záření takhle ionizuje plyn v mlhovinách.',
  });
  M.push({
    id: 'rekombinace', ch: 0, icon: '⇘', title: 'Návrat domů',
    short: 'Nech protony zachytit elektrony a sleduj, co vyzáří.',
    brief: `<p>V komoře jsou holé protony (ionty H⁺). Vystřel na ně elektrony. Když elektron proletí dost <b>pomalu</b>, proton ho zachytí – vznikne atom vodíku a vyzáří se foton s energií <b>E<sub>k</sub> + vazebná energie</b>.</p>
<p>Elektron se často zachytí na vyšší hladině a pak sestupuje po schodech – po cestě může vyzářit i viditelné světlo.</p>
<p>Rychlý elektron se jen ohne a letí dál. Protony elektrony trochu přitahují – kladný a záporný náboj.</p>`,
    how: 'Posuň energii elektronu pod 1 eV (pruh dole doleva) a klikej na protony.',
    coach(w, ms, app) {
      const c = ms.counts, E = app.electronKE;
      const P = tgt(w, ms, 'H+');
      if (!P) return { text: 'Protony došly. Vystřel na atom vodíku elektron nad 13,6 eV – vyrazí z něj elektron a vznikne nový proton.' };
      if (E > 2) return { text: 'Rychlý elektron proton jen mine. Zpomal ho: klikni dole na <b>pomalý elektron</b> (nebo posuň značku na pruhu doleva, pod 1 eV).', ui: chip('pomalý elektron') };
      if (c[0] < 3) return { text: 'Klikni na proton označený šipkou. Pomalý elektron se k němu přitáhne, proton ho zachytí a vznikne atom vodíku – přitom se vyzáří foton.', target: P };
      return { text: 'Elektron se často zachytí vysoko a pak sestupuje po hladinách. Zachytávej další, dokud cestou nevznikne <b>viditelné světlo</b> (spektrometr vpravo).', target: P };
    },
    tools: ['electron', 'hand'], electron: { min: 0.05, max: 40, KE: 8 }, focus: 'H',
    setup(w) {
      vacuum(w);
      chamber(w, -430, -280, 560, 280);
      gas(w, 'H+', 14, { x0: -300, y0: -220, x1: 470, y1: 220 }, { slow: 10 });
    },
    boundsLabel: 'vakuová komora · protony (H⁺)',
    goals: [
      { text: 'Rekombinace: 3 protony zachytí elektron', ev: 'recombine', test: (e) => e.sp === 'H', need: 3 },
      { text: 'Při sestupu po hladinách vznikne viditelný foton', ev: 'emit', test: (e) => e.sp === 'H' && e.line && isVis(e.line.lam) },
    ],
    stars: { stat: 'electrons', t: [10, 25] },
    hints: [
      'Elektrony s energií nad ~3 eV se zachytávají špatně. Zkus 0,5–1 eV.',
      'Pomalý elektron míří těžko – mysli na to, že ho proton trochu přitáhne.',
      'Když dojdou protony, rozbij některý atom vodíku elektronem nad 13,6 eV – vznikne nový proton.',
    ],
    done: 'Přesně tohle se stalo 380 000 let po velkém třesku: vesmír vychladl, protony zachytily elektrony a světlo začalo volně letět. To světlo dnes vidíme jako reliktní mikrovlnné záření.',
  });

  // ======================================== KAPITOLA II
  M.push({
    id: 'sodik', ch: 1, icon: '💡', title: 'Sodíková lampa',
    short: 'Rezonanční fluorescence a infračervená kaskáda sodíku.',
    brief: `<p>Oranžové pouliční lampy svítí sodíkem. Jeho nejvýraznější čára má <b>589 nm</b> (2,10 eV) – přechod 3p → 3s.</p>
<p>Posviť do sodíkových par žlutým světlem 589 nm: atomy ho pohltí a hned vyzáří zpět – ale do <b>všech stran</b>. Pára pak svítí, i když jsi mířil(a) jen jedním směrem.</p>
<p>Pak zkus UV foton 330,3 nm (3,75 eV) na hladinu 4p. Odtud vede i cesta přes 4s → 3p, při které vznikne neviditelné <b>infračervené</b> záření.</p>`,
    how: 'Vyber dole čáru <b>589,3 nm</b> a klikej na atomy sodíku. Pro infračervenou kaskádu pak zvol <b>330,3 nm</b>.',
    tools: ['photon', 'hand'], photon: { min: 0.3, max: 8, E: 2.0 }, focus: 'Na',
    setup(w) {
      vacuum(w);
      w.T = 400;
      chamber(w, -430, -280, 560, 280);
      gas(w, 'Na', 11, { x0: -300, y0: -220, x1: 470, y1: 220 }, { slow: 14 });
    },
    boundsLabel: 'sodíková pára',
    goals: [
      { text: 'Atomy sodíku pohltí 3 fotony 589 nm', ev: 'absorb', test: (e) => e.sp === 'Na' && e.line.name === 'Na D 589 nm', need: 3 },
      { text: 'Rezonanční fluorescence: atom vrátí stejný foton jinam', ev: 'emit', test: (e) => e.sp === 'Na' && e.resonance },
      { text: 'Kaskáda: sodík vyzáří infračervený foton (> 1000 nm)', ev: 'emit', test: (e) => e.sp === 'Na' && e.line && e.line.lam > 1000 },
    ],
    stars: { stat: 'photons', t: [9, 20] },
    hints: [
      '589,3 nm = 2,104 eV. Zadej do políčka „589,3“ a jednotku nm.',
      'Hladinu 4p vybudíš fotonem 330,3 nm. Z ní vede přímá cesta dolů i oklika přes 4s (2206 nm) a 3p.',
    ],
    done: 'Sodíkové výbojky jsou tak účinné právě proto, že skoro všechna energie jde do jediné čáry. Stejnou čáru sodíku vidíme i ve spektru Slunce jako tmavou Fraunhoferovu čáru D.',
  });
  M.push({
    id: 'franck', ch: 1, icon: '⚡', title: 'Franck–Hertzův pokus',
    short: 'Ukaž, že i elektron předává energii po kvantech.',
    brief: `<p>V roce 1914 Franck a Hertz posílali elektrony rtuťovými parami. Dokud měly elektrony málo energie, odrážely se od atomů <b>pružně</b> – bez ztráty.</p>
<p>Jakmile překročily <b>4,9 eV</b>, najednou o přesně tolik přišly – a rtuť začala vyzařovat UV světlo <b>253,7 nm</b>. Byl to první přímý důkaz kvantových hladin.</p>
<p>Pozor na zradu: hladina 6³P₀ (4,67 eV) je metastabilní – atom vybudíš, ale svítit nebude.</p>`,
    how: 'Nejdřív klikej na atomy rtuti s elektrony o 2 eV – jen se odrazí. Pak posuň energii na 5–6 eV a sleduj, kdy začnou ztrácet přesně 4,9 eV.',
    tools: ['electron', 'hand'], electron: { min: 0.3, max: 15, KE: 2 }, focus: 'Hg',
    setup(w) {
      vacuum(w);
      chamber(w, -430, -280, 560, 280);
      gas(w, 'Hg', 14, { x0: -300, y0: -220, x1: 470, y1: 220 }, { slow: 8 });
    },
    boundsLabel: 'rtuťové páry',
    goals: [
      { text: '3 pružné srážky elektronu s rtutí (pod 4,67 eV)', ev: 'elastic', test: (e) => e.sp === 'Hg' && e.k === 'e' && e.KE < 4.667, need: 3 },
      { text: 'Srážkou vybuď rtuť tak, aby 2× vyzářila 253,7 nm', ev: 'emit', test: (e) => lineIs('Hg 253,7 nm')(e), need: 2 },
    ],
    stars: { stat: 'electrons', t: [10, 22] },
    hints: [
      'Elektron s 2 eV se jen odrazí. Elektron s 5–6 eV už může atom vybudit.',
      'Mezi 4,67 a 4,89 eV dosáhne elektron jen na metastabilní hladinu – vybuzený atom nevyzáří nic.',
    ],
    done: 'James Franck a Gustav Hertz za tenhle pokus dostali Nobelovu cenu za fyziku 1925. Ukázali, že kvantování energie není jen vlastnost světla, ale samotných atomů.',
  });
  M.push({
    id: 'zarivka', ch: 1, icon: '🟢', title: 'Rtuťová výbojka',
    short: 'Rozsviť zelenou, modrou a fialovou čáru rtuti.',
    brief: `<p>Zářivky a staré pouliční lampy svítí rtutí. Kromě UV vydává rtuť tři výrazné viditelné čáry – všechny vznikají při pádu z hladiny <b>7³S₁ (7,73 eV)</b>:</p>
<ul><li><b>546,1 nm</b> zelená → na 6³P₂</li><li><b>435,8 nm</b> modrá → na 6³P₁</li><li><b>404,7 nm</b> fialová → na 6³P₀</li></ul>
<p>Fotonem z ručního zdroje se na 7³S₁ nedostaneš (přechod ze základního stavu je zakázaný), ale <b>srážkou s elektronem</b> ano.</p>`,
    how: 'Nastav elektronům energii kolem <b>8 eV</b>, zvol dávku 5 a klikej na atomy rtuti.',
    tools: ['electron', 'hand'], electron: { min: 0.3, max: 15, KE: 8 }, focus: 'Hg',
    setup(w) {
      vacuum(w);
      chamber(w, -430, -280, 560, 280);
      gas(w, 'Hg', 18, { x0: -300, y0: -220, x1: 470, y1: 220 }, { slow: 8 });
    },
    boundsLabel: 'rtuťové páry',
    goals: [
      { text: 'Zelená čára 546,1 nm', ev: 'emit', test: lineIs('Hg 546,1 nm') },
      { text: 'Modrá čára 435,8 nm', ev: 'emit', test: lineIs('Hg 435,8 nm') },
      { text: 'Fialová čára 404,7 nm', ev: 'emit', test: lineIs('Hg 404,7 nm') },
    ],
    stars: { stat: 'electrons', t: [25, 45] },
    hints: [
      'Elektron potřebuje aspoň 7,73 eV. Když bude mít víc než 10,44 eV, může rtuť i ionizovat.',
      'Elektron vybudí náhodně některou z dostupných hladin, nejspíš tu těsně pod svou energií. Zkus 7,8–8 eV a dávku 5.',
    ],
    done: 'V zářivce rtuť hlavně vyzařuje UV 253,7 nm. Bílý povlak na skle (luminofor) ho pohltí a vyzáří viditelné světlo – proto zářivka svítí bíle, a ne modrozeleně.',
  });
  M.push({
    id: 'plamen', ch: 1, icon: '🔥', title: 'Plamenová zkouška',
    short: 'Zahřej páry lithia, sodíku a draslíku až zazáří.',
    brief: `<p>Chemici poznávají kovy podle barvy plamene: <b>lithium</b> barví plamen karmínově (670,8 nm), <b>sodík</b> žlutě (589 nm), <b>draslík</b> fialově (767,7 nm a 404,5 nm).</p>
<p>Atomy tu nevybuzuje světlo ani elektron, ale <b>teplo</b>: při vysoké teplotě se srážejí tak prudce, že si navzájem předají energii na excitaci.</p>
<p>Zvyšuj teplotu posuvníkem a sleduj spektrum.</p>`,
    how: 'Posuň teploměr 🌡 dole doprava zhruba na <b>2000 K</b> a sleduj spektrometr vpravo.',
    tools: ['hand'], env: { T: [300, 3000] }, focus: 'Na',
    setup(w) {
      w.T = 300;
      chamber(w, -440, -260, 520, 260);
      gas(w, 'Li', 8, w.bounds);
      gas(w, 'Na', 8, w.bounds);
      gas(w, 'K', 8, w.bounds);
    },
    boundsLabel: 'plamen kahanu · páry Li, Na, K',
    goals: [
      { text: 'Zahřej plyn alespoň na 1500 K', check: (w) => (w.T >= 1500 ? 1 : 0) },
      { text: 'Lithium: 2× červená 670,8 nm', ev: 'emit', test: lineIs('Li 670,8 nm'), need: 2 },
      { text: 'Sodík: 2× žlutá 589 nm', ev: 'emit', test: lineIs('Na D 589 nm'), need: 2 },
      { text: 'Draslík: 2× čára 767,7 nm', ev: 'emit', test: lineIs('K 767,7 nm'), need: 2 },
    ],
    stars: { stat: 'time', t: [40, 90] },
    hints: [
      'Plamen plynového kahanu má asi 1800–2000 K. Teplota je posuvník vlevo dole.',
      'Při 3000 K se začnou atomy draslíku i ionizovat – vzniká plazma.',
    ],
    done: 'Ohňostroje používají přesně tohle: soli lithia a stroncia barví červeně, sodíku žlutě, barya zeleně, mědi modrozeleně. Robert Bunsen a Gustav Kirchhoff tak v letech 1860–61 objevili cesium a rubidium.',
  });
  M.push({
    id: 'detektiv', ch: 1, icon: '🔍', title: 'Spektrální detektiv',
    short: 'Urči neznámý plyn jen podle jeho spektra.',
    brief: `<p>V komoře je neznámý plyn. Jeho atomy vypadají všechny stejně a hladiny máš skryté. Jediné, co můžeš, je bombardovat ho elektrony a dívat se do <b>spektrometru</b>.</p>
<p>Každý prvek má své čáry jako otisk prstu. Porovnej změřené čáry s ukázkovými spektry a vyber správný prvek.</p>
<p>Takhle astronomové zjišťují složení hvězd vzdálených tisíce světelných let.</p>`,
    how: 'Klikej na neznámý plyn elektrony (25 eV, dávka 5). Až se ve spektrometru objeví barevné čáry, porovnej je se vzory v panelu úkolů a vyber prvek.',
    tools: ['electron', 'hand'], electron: { min: 0.3, max: 35, KE: 25 }, masked: true,
    setup(w, ms) {
      vacuum(w);
      const pool = ['H', 'He', 'Ne', 'Na', 'Hg', 'Li', 'K'];
      ms.secret = pool[Math.floor(R() * pool.length)];
      chamber(w, -430, -280, 560, 280);
      gas(w, ms.secret, 16, { x0: -300, y0: -220, x1: 470, y1: 220 }, { slow: 10, masked: true });
      ms.wrong = 0;
    },
    boundsLabel: 'neznámý plyn',
    quiz: { options: ['H', 'He', 'Ne', 'Na', 'Hg', 'Li', 'K'] },
    goals: [
      { text: 'Zaznamenej aspoň 5 viditelných fotonů', ev: 'emit', test: (e) => e.line && isVis(e.line.lam), need: 5 },
      { text: 'Urči prvek (tlačítka níže)', ev: 'quiz', test: (e) => e.ok },
    ],
    stars: { fn: (ms, w) => (ms.wrong === 0 && w.stats.electrons <= 40 ? 3 : ms.wrong <= 1 ? 2 : 1) },
    hints: [
      'Elektron s 25 eV dosáhne na všechny hladiny všech nabízených prvků (u helia jen těsně).',
      'Sodík má jednu silnou žlutou čáru, rtuť zelenou a modrou, vodík červenou Hα, neon spoustu oranžovočervených.',
    ],
    done: 'Helium bylo nalezeno nejdřív ve spektru Slunce (1868, žlutá čára 587,6 nm) a až o 27 let později na Zemi. Proto nese jméno po řeckém Héliovi.',
  });
  M.push({
    id: 'polarni', ch: 1, icon: '🌌', title: 'Polární záře',
    portrait: false,
    short: 'Elektrony ze Slunce rozsvítí kyslík a dusík vysoko nad Zemí.',
    brief: `<p>Elektrony slunečního větru vnikají do horní atmosféry a narážejí do atomů kyslíku a molekul dusíku:</p>
<ul><li><b>zelená 557,7 nm</b> – kyslík z hladiny ¹S (žije v přírodě ~0,7 s)</li><li><b>červená 630,0 nm</b> – kyslík z hladiny ¹D (žije ~2 minuty!)</li><li><b>modrá 427,8 nm</b> – ionizovaný dusík N₂⁺</li></ul>
<p>Kyslíkové čáry jsou „zakázané“: atom na vyzáření čeká tak dlouho, že ho v hustém vzduchu dřív <b>zhasne srážka</b>. Proto svítí jen vysoko, kde je vzduch řídký. Gravitace tu drží těžší N₂ níž.</p>`,
    how: 'Zvol dávku <b>∞</b> a podrž tlačítko myši na atomu – proud elektronů slunečního větru rozsvítí atmosféru.',
    tools: ['electron', 'hand'], electron: { min: 1, max: 100, KE: 30 }, focus: 'O', bg: 'aurora',
    setup(w) {
      w.T = 600;
      w.g = 9;
      chamber(w, -480, -330, 480, 255);
      gas(w, 'N2', 100, w.bounds, { yBias: 1.7 });
      gas(w, 'O', 46, w.bounds, { yBias: 1.3 });
    },
    boundsLabel: 'horní atmosféra',
    drawScenery: (ctx, w) => {
      groundScenery('Země')(ctx, w);
      const b = w.bounds;
      ctx.fillStyle = 'rgba(160,190,230,0.55)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'right';
      [['300 km', 0], ['200 km', 0.33], ['120 km', 0.66], ['90 km', 0.95]].forEach(([l, f]) => ctx.fillText(l, b.x0 - 10, b.y0 + 12 + f * (b.y1 - b.y0 - 20)));
    },
    goals: [
      { text: '3× zelená čára kyslíku 557,7 nm', ev: 'emit', test: lineIs('O 557,7 nm'), need: 3 },
      { text: '2× červená čára kyslíku 630,0 nm', ev: 'emit', test: lineIs('O 630,0 nm'), need: 2 },
      { text: 'Modrá nebo fialová čára N₂⁺', ev: 'emit', test: (e) => e.how === 'n2' },
    ],
    stars: { stat: 'electrons', t: [60, 120] },
    hints: [
      'Na N₂⁺ s vyzářením potřebuje elektron aspoň 18,75 eV.',
      'Sleduj, kde atomy kyslíku zhasínají srážkou (šedý kroužek) a kde stihnou vyzářit.',
      'Elektrony střílej shora (ze Slunce) dolů. Dávka 20 šetří klikání.',
    ],
    done: 'Skutečné elektrony polární záře mají tisíce eV a rozsvítí cestou stovky atomů. Červená záře je nejvýš (nad 200 km), zelená níž (100–200 km) a modrofialový lem dusíku nejníž – přesně podle toho, kde přežijí jednotlivé hladiny.',
  });

  // ======================================== KAPITOLA III
  M.push({
    id: 'fotoefekt', ch: 2, icon: '⊡', title: 'Fotoelektrický jev',
    short: 'Vyraz elektrony z kovu – a zjisti, že rozhoduje barva, ne jas.',
    brief: `<p>Světlo dopadající na kov z něj může vyrážet elektrony. Ale jen když má foton energii aspoň rovnou <b>výstupní práci W</b> kovu. Pod ní se nestane nic, i kdyby fotonů byly miliony.</p>
<p>Elektron pak odlétá s energií nejvýš <b>E<sub>k</sub> = hf − W</b>. Zinek má W = 4,33 eV (potřebuje UV), cesium jen 2,14 eV (stačí viditelné světlo).</p>`,
    how: 'Klikni na zinkovou destičku nejdřív viditelným světlem, pak UV (tlačítko <b>práh Zn</b> nebo víc). Nakonec posviť viditelným světlem na cesium.',
    tools: ['photon'], photon: { min: 0.5, max: 10, E: 1.9 },
    setup(w) {
      vacuum(w);
      w.addPlate('Zn', -330, -150, 70, 300);
      w.addPlate('Cs', 300, -150, 70, 300);
    },
    goals: [
      { text: 'Posviť na zinek viditelným světlem (nic se nestane)', ev: 'photoeffect-fail', test: (e) => e.metal === 'Zn' && e.E < 3.26 },
      { text: 'Vyraz ze zinku 3 elektrony', ev: 'photoeffect', test: (e) => e.metal === 'Zn', need: 3 },
      { text: 'Vyraz z cesia elektron viditelným světlem', ev: 'photoeffect', test: (e) => e.metal === 'Cs' && isVis(HC / e.E) },
    ],
    stars: { stat: 'photons', t: [7, 15] },
    hints: [
      'Pro zinek potřebuješ vlnovou délku kratší než 286 nm (UV-C).',
      'Cesium vyrazí elektron už žluté světlo pod 579 nm.',
    ],
    done: 'Einstein v roce 1905 navrhl, že světlo přichází v kvantech o energii hf. Klasická fyzika čekala, že silnější světlo vyrazí elektrony vždycky – nestalo se. Za vysvětlení dostal Einstein Nobelovu cenu (1921). Na fotoefektu stojí fotonásobiče i noční vidění.',
  });
  M.push({
    id: 'laser', ch: 2, icon: '🔴', title: 'Laser He–Ne',
    short: 'Postav laser: výboj, přenos energie, inverze a stimulovaná emise.',
    brief: `<p>Klasický červený laser má v trubici směs helia a neonu:</p>
<ol><li><b>Výboj</b> – elektrony vybudí helium, které se často zasekne v metastabilní hladině 2¹S (20,62 eV).</li>
<li><b>Přenos</b> – helium při srážce předá energii neonu, který má hladinu 3s₂ skoro stejně vysoko (20,66 eV).</li>
<li><b>Inverze</b> – hladina 3s₂ žije dlouho, spodní 2p₄ se rychle vyprazdňuje. Nahoře je víc atomů než dole.</li>
<li><b>Stimulovaná emise</b> – foton 632,8 nm proletí kolem vybuzeného neonu a vznikne jeho dvojče. Zrcadla je posílají tam a zpět, foton se násobí.</li></ol>
<p>Zapni výboj a pak pošli podél trubice „semínko“ – foton 632,8 nm (vodorovně!).</p>`,
    how: 'Klikni v úkolech na <b>⚡ Zapnout výboj</b> a chvíli počkej, až se neon nabudí. Pak klikni na atom v trubici – foton 632,8 nm poletí podél ní.',
    tools: ['photon', 'electron', 'hand'], photon: { min: 0.5, max: 5, E: 1.96 }, electron: { min: 5, max: 60, KE: 30 }, focus: 'Ne',
    setup(w, ms) {
      w.T = 300;
      w.thermo = 0.3;
      chamber(w, -470, -45, 470, 45);
      w.addMirror(-500, -68, -500, 68, 1, 'zrcadlo 100 %');
      w.addMirror(500, -68, 500, 68, 0.85, 'výstupní zrcadlo 85 %');
      ms.det = w.addDetector({ x: 535, y: -55, w: 70, h: 110, label: 'měřič 632,8 nm', filter: (p) => Math.abs(p.E - HC / 632.82) < 0.01, labelBelow: true });
      gas(w, 'He', 44, w.bounds);
      gas(w, 'Ne', 20, w.bounds);
      ms.discharge = {
        active: false, rate: 10, tr: false,
        transpose() { this.tr = !this.tr; },
        fire(w2) {
          // elektrony výboje letí podél trubice od katody, s energií pod ionizací helia
          const a = (R() - 0.5) * 0.5;
          const x = -462, y = (R() - 0.5) * 70, dx = Math.cos(a), dy = Math.sin(a);
          if (this.tr) w2.fireLepton('e', y, x, dy, dx, 20.8 + R() * 2.4, 'discharge');
          else w2.fireLepton('e', x, y, dx, dy, 20.8 + R() * 2.4, 'discharge');
        },
        draw(ctx) {
          ctx.fillStyle = ms.discharge.active ? 'rgba(120,200,255,0.9)' : 'rgba(120,140,170,0.6)';
          if (this.tr) ctx.fillRect(-30, -474, 60, 6);
          else ctx.fillRect(-474, -30, 6, 60);
          ctx.font = '11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          if (this.tr) ctx.fillText('katoda', 0, -484);
          else ctx.fillText('katoda', -471, 44 + 14);
        },
      };
      w.emitters.push(ms.discharge);
    },
    actions: [
      {
        id: 'vyboj', label: '⚡ Zapnout výboj', toggle: true,
        run(w, ms, on) { ms.discharge.active = on; return on ? '⚡ Vypnout výboj' : '⚡ Zapnout výboj'; },
      },
    ],
    boundsLabel: 'trubice: helium + neon',
    goals: [
      { text: 'Helium předá energii neonu (2×)', ev: 'transfer', test: (e) => e.from === 'He' && e.to === 'Ne', need: 2 },
      { text: '5× stimulovaná emise 632,8 nm', ev: 'stimulated', test: (e) => e.line.name === 'He-Ne 632,8 nm', need: 5 },
      { text: 'Měřič zachytí 8 fotonů laserového paprsku', ev: 'detect', test: (e, w, ms) => e.det === ms.det, need: 8 },
    ],
    stars: { stat: 'time', t: [70, 140] },
    hints: [
      'Nejdřív nech výboj chvíli běžet a sleduj populaci hladin neonu vpravo. Hladina 3s₂ se musí zaplnit.',
      'Semínko: foton 632,8 nm vystřel vodorovně zevnitř trubice. Při míření se úhel u vodorovného směru přichytí.',
      'Fotony, které neletí přesně podél osy, z trubice utečou – i skutečný laser zesiluje jen paprsek mezi zrcadly.',
    ],
    done: 'První He–Ne laser sestrojil Ali Javan v roce 1960. Ty samé kroky – čerpání, inverze, stimulovaná emise a rezonátor ze zrcadel – má každý laser, od čtečky čárových kódů po LIGO.',
  });

  // ======================================== KAPITOLA IV
  M.push({
    id: 'chlor', ch: 3, icon: '⛓', title: 'Jeden foton, mnoho molekul',
    short: 'Rozštěp chlor světlem a spusť řetězovou reakci.',
    brief: `<p>Směs vodíku a chloru je ve tmě klidná. Molekuly H₂ a Cl₂ spolu přímo skoro nereagují – bránila by tomu vysoká aktivační energie.</p>
<p>Chlor je ale žlutozelený, protože pohlcuje <b>fialové a blízké UV světlo</b>. Takový foton molekulu rozštěpí na dva <b>radikály Cl·</b> a ty spustí řetěz:</p>
<p><b>Cl + H₂ → HCl + H</b>, &nbsp; <b>H + Cl₂ → HCl + Cl</b>, &nbsp; a znovu…</p>
<p>Zkus vyrobit co nejvíc HCl co nejmenším počtem fotonů.</p>`,
    how: 'Vyber dole tlačítko <b>rozbije Cl₂</b> a klikni na jednu molekulu chloru. Pak už jen sleduj řetězovou reakci.',
    tools: ['photon', 'hand'], photon: { min: 0.5, max: 8, E: 2.0 }, focus: 'Cl2',
    setup(w) {
      w.T = 300;
      chamber(w, -520, -320, 520, 320);
      gas(w, 'H2', 46, w.bounds);
      gas(w, 'Cl2', 46, w.bounds);
    },
    boundsLabel: 'baňka: H₂ + Cl₂ ve tmě',
    goals: [
      { text: 'Fotodisociace molekuly Cl₂', ev: 'dissociate', test: (e) => e.sp === 'Cl2' && e.by === 'photon' },
      { text: 'V baňce je 25 molekul HCl', check: (w) => w.count('HCl'), need: 25 },
    ],
    stars: { stat: 'photons', t: [1, 3] },
    hints: [
      'Cl₂ pohlcuje nejvíc kolem 330 nm (3,75 eV). Červené ani zelené světlo ho nerozštěpí.',
      'Radikály (s blikající žlutou tečkou) jsou nositelé řetězu. Když se dva potkají, řetěz končí.',
      'Zrychlení simulace (⏩) pomůže, řetěz potřebuje čas.',
    ],
    done: 'Kvantový výtěžek této reakce může být až milion molekul HCl na jeden foton – směs H₂ + Cl₂ na přímém slunci vybuchne. Max Bodenstein a Walther Nernst ji použili k objevu řetězových reakcí (1913–1918).',
  });
  M.push({
    id: 'harpuna', ch: 3, icon: '⇢', title: 'Harpuna',
    short: 'Sodík loví chlor elektronem – vyrob kuchyňskou sůl.',
    brief: `<p>Sodík má jediný vnější elektron a drží ho slabě (5,1 eV). Chlor po elektronu „touží“. Když se atom Na přiblíží k molekule Cl₂ na <b>několik průměrů</b>, elektron k ní přeskočí jako vymrštěná harpuna.</p>
<p>Vzniklé ionty Na⁺ a Cl₂⁻ se silně přitáhnou a vznikne <b>NaCl + Cl</b>. Uvolněný atom Cl pak s dalším sodíkem vytvoří další NaCl.</p>
<p>Přidávej atomy sodíku do komory s chlorem.</p>`,
    how: 'Nástrojem <b>⚛ Atom</b> klikej do komory a přidávej atomy sodíku mezi molekuly chloru.',
    tools: ['atom', 'hand'], atoms: { list: ['Na'], limit: 16 }, focus: 'NaCl',
    setup(w) {
      w.T = 450;
      chamber(w, -480, -300, 480, 300);
      gas(w, 'Cl2', 26, w.bounds);
    },
    boundsLabel: 'komora s plynným chlorem',
    goals: [
      { text: 'Harpunová reakce Na + Cl₂', ev: 'react', test: (e) => e.r.tag === 'harpoon' },
      { text: 'V komoře je 10 molekul NaCl', check: (w) => w.count('NaCl'), need: 10 },
    ],
    stars: { stat: 'placed', t: [11, 13] },
    hints: [
      'Atom sodíku přidáš kliknutím. Táhnutím jich nasypeš víc najednou – pozor na limit.',
      'Každý sodík dá nejvýš jednu NaCl. Atomy Cl, které zbudou, je dobré „dochytat“ dalším sodíkem.',
    ],
    done: 'Harpunový mechanismus vysvětlil Michael Polanyi a v molekulových paprscích ho změřili Dudley Herschbach a Yuan T. Lee (Nobelova cena za chemii 1986). Účinný průřez je asi 10× větší, než by odpovídalo velikosti atomů.',
  });
  M.push({
    id: 'voda', ch: 3, icon: '💧', title: 'Třaskavý plyn',
    short: 'Zapal směs vodíku a kyslíku a vyrob vodu.',
    brief: `<p>Směs 2 H₂ + O₂ může při pokojové teplotě stát roky. Hoření je řetězová reakce radikálů H, O a OH – a ty nejdřív musí vzniknout.</p>
<ul><li><b>O + H₂ → OH + H</b></li><li><b>OH + H₂ → H₂O + H</b></li><li><b>H + O₂ → OH + O</b> – <i>větvení</i>: z jednoho radikálu jsou dva! Má ale vysokou aktivační energii, takže funguje až za tepla.</li></ul>
<p>Můžeš rozštěpit O₂ UV fotonem (pod 242 nm) nebo směs zahřát. Zkus obojí – a najdi cestu, jak to zvládnout skoro bez fotonů.</p>`,
    how: 'Posuň teploměr 🌡 doprava, asi na 1000 K – nebo směs zapal UV fotonem do molekuly O₂.',
    tools: ['photon', 'hand'], photon: { min: 0.5, max: 10, E: 6.5 }, env: { T: [300, 1500] }, focus: 'O2',
    setup(w) {
      w.T = 300;
      chamber(w, -480, -300, 480, 300);
      gas(w, 'H2', 44, w.bounds);
      gas(w, 'O2', 22, w.bounds);
    },
    boundsLabel: 'baňka: 2 H₂ + O₂',
    goals: [
      { text: 'Větvení řetězce: H + O₂ → OH + O', ev: 'react', test: (e) => e.r.tag === 'branch' && e.a === 'H' },
      { text: 'V baňce je 14 molekul vody', check: (w) => w.count('H2O'), need: 14 },
    ],
    stars: { stat: 'photons', t: [0, 3] },
    hints: [
      'Za pokojové teploty radikály vodu tvoří, ale řetěz se nevětví – každý foton dá jen pár molekul.',
      'Zápalná teplota směsi je kolem 850 K. Nad ní se větvení rozjede samo.',
    ],
    done: 'Vodíkové motory raketoplánu i Saturnu V pálily přesně tuhle reakci. A nebezpečí vodíku je právě ve větvení: když se radikálů začne množit víc, než jich zaniká, je z hoření výbuch.',
  });
  M.push({
    id: 'ozon', ch: 3, icon: '🛡', title: 'Ozonový štít',
    portrait: false,
    short: 'Vytvoř ozonovou vrstvu dřív, než přijde UV-B bouře.',
    brief: `<p>Slunce posílá kromě viditelného světla i ultrafialové. Nejtvrdší <b>UV-C</b> rozštěpí molekulu O₂ na atomy, ty se přidají k dalším O₂ a vznikne <b>ozon O₃</b>.</p>
<p>Ozon zase pohlcuje <b>UV-B</b> (280–315 nm), které by jinak poškozovalo DNA. Rozpadne se na O₂ + O – a ty se brzy spojí zpět. Ozon se tak nespotřebuje.</p>
<p>Za <b>35 s</b> přijde dávka 30 fotonů UV-B. Do té doby pomoz Slunci postavit co nejhustší štít – vystřel vlastní UV-C pod 175 nm. Na zem smí dopadnout nejvýš <b>10</b> fotonů UV-B.</p>`,
    how: 'Do 35 s nastřílej co nejvíc UV-C: tlačítko <b>rozbije O₂</b>, dávka <b>∞</b> a podrž myš na molekule. Vzniklé atomy O se spojí s O₂ na ozon.',
    tools: ['photon', 'hand'], photon: { min: 0.5, max: 10, E: 7.3 }, focus: 'O3', bg: 'sky',
    setup(w, ms) {
      w.T = 240;
      w.g = 2.6;
      chamber(w, -330, -330, 330, 250);
      gas(w, 'O2', 100, w.bounds);
      ms.phase = 0;
      ms.uvbSent = 0;
      ms.uvbHit = 0;
      ms.sun = sun(w, -320, 320, -330, 1, () => (R() < 0.5 ? 7.3 : 2.3));
      ms.ground = w.addDetector({ x: -330, y: 250, w: 660, h: 60, label: 'UV-B na zemi', color: '#ff9b6a', filter: (p) => p.src === 'sun' && p.E > 3.9 && p.E < 4.44, labelBelow: true, showHits: true });
    },
    drawScenery: groundScenery(''),
    update(w, dt, ms, ui) {
      if (ms.phase === 0) ms.o3Max = Math.max(ms.o3Max || 0, w.count('O3'));
      if (ms.phase === 0) ms.sun.label = 'Slunce · UV-B bouře za ' + Math.max(0, Math.ceil(35 - w.time)) + ' s';
      if (ms.phase === 0 && w.time >= 35) {
        ms.phase = 1;
        ms.sun.pick = () => {
          if (ms.uvbSent >= 30) return 0;
          ms.uvbSent++;
          return 4.43;
        };
        ms.sun.rate = 2.2;
        ms.o3AtStorm = Math.min(30, ms.o3Max);
        ms.sun.label = 'Slunce – UV-B bouře!';
        ui.toast('☀️ Začíná UV-B bouře: 30 fotonů 280 nm', 'warn');
      }
      if (ms.phase === 1 && ms.uvbSent >= 30) ms.phase = 2, (ms.endT = w.time + 2.5);
      if (ms.phase === 2 && w.time > ms.endT) ms.phase = 3;
    },
    fail(w, ms) {
      if (ms.phase >= 1 && ms.o3AtStorm < 30) return 'Bouře přišla a ve stratosféře bylo nejvýš ' + ms.o3AtStorm + ' molekul ozonu. Vystřel víc UV-C dřív, než vyprší čas.';
      if (ms.ground.hits > 10) return 'Na zem dopadlo ' + ms.ground.hits + ' fotonů UV-B. Ozonu bylo málo – zkus nejdřív postavit hustší vrstvu.';
      return null;
    },
    boundsLabel: 'stratosféra',
    goals: [
      { text: 'Před bouří je ve stratosféře 30 molekul ozonu', check: (w, ms) => (ms.phase >= 1 ? ms.o3AtStorm || 0 : Math.max(ms.o3Max || 0, w.count('O3'))), need: 30 },
      { text: 'Bouře přečkána: na zem dopadne nejvýš 10 UV-B', check: (w, ms) => (ms.phase === 3 && ms.ground.hits <= 10 ? 1 : 0) },
    ],
    stars: { fn: (ms) => (ms.ground.hits <= 4 ? 3 : ms.ground.hits <= 7 ? 2 : 1) },
    hints: [
      'O₂ silně pohlcuje pod 175 nm (nad 7,05 eV). Vystřel dávku 20 fotonů vodorovně přes horní vrstvu.',
      'Čím víc ozonu před bouří vznikne, tím lépe. Pod 30 molekulami štít skoro jistě propustí příliš mnoho UV-B.',
    ],
    done: 'Ozonová vrstva ve výšce 15–35 km pohltí přes 97 % slunečního UV-B a UV-C. Bez ní by život na souši nevznikl – a mechanismus, který sis teď vyzkoušel(a), popsal Sydney Chapman už v roce 1930.',
  });
  M.push({
    id: 'freony', ch: 3, icon: '♻', title: 'Ozonová díra',
    portrait: false,
    short: 'Jediný atom chloru jako katalyzátor ničí ozon.',
    brief: `<p>Freony jsou stabilní, ve stratosféře je ale UV rozbije a uvolní se <b>atom chloru</b>. Ten rozjede katalytický cyklus:</p>
<p><b>Cl + O₃ → ClO + O₂</b><br><b>ClO + O → Cl + O₂</b></p>
<p>Chlor z cyklu vyjde nezměněný a může pokračovat. Přidej do stratosféry jediný atom Cl a sleduj, kolik ozonu zničí.</p>`,
    how: 'Nástrojem <b>⚛ Atom</b> klikni jednou do stratosféry – přidáš jediný atom chloru. Pak sleduj.',
    tools: ['atom', 'hand'], atoms: { list: ['Cl'], limit: 1 }, focus: 'O3', bg: 'sky',
    setup(w, ms) {
      w.T = 240;
      w.g = 2.6;
      chamber(w, -330, -330, 330, 250);
      gas(w, 'O2', 45, w.bounds);
      gas(w, 'O3', 40, w.bounds);
      ms.sun = sun(w, -320, 320, -330, 4, () => (R() < 0.6 ? 7.3 : 4.6));
    },
    drawScenery: groundScenery(''),
    boundsLabel: 'stratosféra',
    goals: [
      { text: 'Chlor zničí 10 molekul ozonu (Cl + O₃)', ev: 'react', test: (e) => e.r.tag === 'cl-ozone', need: 10 },
      { text: 'ClO se 3× vrátí zpět na Cl (ClO + O)', ev: 'react', test: (e) => e.r.tag === 'cl-cycle', need: 3 },
    ],
    stars: { stat: 'time', t: [60, 120] },
    hints: ['Atom chloru přidáš nástrojem Atom kliknutím do stratosféry. Máš jen jeden.', 'Volné atomy O vznikají, když UV rozštěpí O₂ nebo O₃.'],
    done: 'Ve skutečnosti jeden atom chloru zničí až 100 000 molekul ozonu, než se zachytí do stabilní sloučeniny. Paul Crutzen, Mario Molina a Sherwood Rowland za objev dostali Nobelovu cenu (1995) a Montrealský protokol (1987) freony zakázal. Ozonová díra se pomalu zacelí kolem roku 2066.',
  });

  // ======================================== KAPITOLA V
  M.push({
    id: 'compton', ch: 4, icon: '↯', title: 'Comptonův rozptyl',
    short: 'Odraz rentgenový foton od elektronu jako kulečníkovou kouli.',
    brief: `<p>Fotony nesou i <b>hybnost</b>. Když rentgenový nebo gama foton narazí do elektronu, odrazí se jako kulečníková koule – a část energie předá elektronu. Rozptýlený foton má delší vlnovou délku:</p>
<p style="text-align:center"><b>Δλ = λ<sub>C</sub> (1 − cos θ)</b>, &nbsp; λ<sub>C</sub> = 2,43 pm</p>
<p>U měkkého rentgenu je ztráta malá, u tvrdého gama záření může foton přijít o většinu energie. Terčem je kus grafitu (uhlík).</p>`,
    how: 'Klikej gama fotony na grafitový terč. Pak zkus měkký rentgen pod 30 keV a porovnej, o kolik energie foton přijde.',
    tools: ['photon'], photon: { min: 1000, max: 3e6, E: 100000 },
    setup(w) {
      vacuum(w);
      lattice(w, 'C', 60, 0, 7, 8, 22);
    },
    goals: [
      { text: 'Comptonův rozptyl na grafitu', ev: 'compton', test: () => true },
      { text: 'Zpětný rozptyl: foton se odrazí o víc než 120°', ev: 'compton', test: (e) => e.theta > 120 },
      { text: 'Gama foton při rozptylu ztratí aspoň polovinu energie', ev: 'compton', test: (e) => e.E2 <= e.E * 0.5 },
      { text: 'Měkký rentgen (pod 30 keV) se rozptýlí a ztratí méně než 5 %', ev: 'compton', test: (e) => e.E < 30000 && e.E2 >= e.E * 0.95 },
    ],
    stars: { stat: 'photons', t: [8, 20] },
    hints: [
      'Polovinu energie může ztratit jen foton nad 256 keV – a to jen při velkém úhlu.',
      'Měkký rentgenový foton (třeba 20 keV) skoro nic neztratí, ani když se odrazí zpět: Δλ je nejvýš 4,9 pm, a to je proti jeho 62 pm málo.',
      'Rozptýlený foton má jinou barvu (energii) – sleduj spektrometr.',
    ],
    done: 'Arthur Compton tímto pokusem v roce 1923 přesvědčil i skeptiky, že světlo se chová jako částice s hybností. Nobelova cena přišla hned v roce 1927.',
  });
  M.push({
    id: 'pet', ch: 4, icon: '✺', title: 'Anihilace a PET',
    short: 'Zachyť dvojice fotonů 511 keV jako skener PET.',
    brief: `<p>Pozitron je antičástice elektronu: stejná hmotnost, opačný náboj. Když se setkají, <b>anihilují</b> – celá jejich hmotnost se změní ve dva fotony gama po <b>511 keV</b> (E = mc²), které letí přesně opačnými směry.</p>
<p>Skener PET je prstenec detektorů kolem pacienta. Když dva protilehlé detektory zachytí foton ve stejný okamžik (<b>koincidence</b>), místo anihilace leží na spojnici mezi nimi.</p>
<p>Vystřel pozitrony do vzorku vody uprostřed.</p>`,
    how: 'Klikni na vodu uprostřed – vystřelíš do ní pozitron. Sleduj dva fotony letící opačnými směry k prstenci detektorů.',
    tools: ['positron'], positron: { min: 1, max: 300, KE: 20 },
    setup(w, ms) {
      vacuum(w);
      for (let i = 0; i < 28; i++) {
        const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 85;
        const m = w.addMatter('H2O', Math.cos(a) * r, Math.sin(a) * r, { fixed: true });
        m.fixedScene = true;
      }
      const n = 18;
      for (let i = 0; i < n; i++) {
        const a1 = (i / n) * Math.PI * 2 + 0.02, a2 = ((i + 1) / n) * Math.PI * 2 - 0.02;
        w.addDetector({ shape: 'arc', cx: 0, cy: 0, r1: 290, r2: 322, a1, a2, color: '#7fe0c0' });
      }
    },
    boundsLabel: '',
    goals: [
      { text: '3 anihilace pozitronu', ev: 'annihilate', test: () => true, need: 3 },
      { text: 'Prstenec zachytí 2 koincidence', ev: 'coincidence', test: () => true, need: 2 },
    ],
    stars: { stat: 'positrons', t: [4, 10] },
    hints: ['Pozitron s velkou energií vzorkem proletí. Zkus pod 50 eV.', 'Detektory jsou kolem dokola, foton jim neuteče – míř hlavně na vzorek.'],
    done: 'V nemocnici pozitrony nevystřelují zvenku – pacient dostane glukózu s radioaktivním fluorem ¹⁸F, které je samo vyzařuje. Nejvíc glukózy spotřebují nádory a mozek, takže tam svítí nejvíc anihilací.',
  });
  M.push({
    id: 'pary', ch: 4, icon: '⚭', title: 'Hmota ze světla',
    short: 'Proměň foton gama v elektron a pozitron.',
    brief: `<p>Když má foton gama energii aspoň <b>2 × 511 keV = 1,022 MeV</b>, může se u těžkého jádra změnit v <b>pár elektron + pozitron</b>. Co mu přebývá nad 1,022 MeV, dostanou obě částice jako pohybovou energii.</p>
<p>V magnetickém poli se stočí na <b>opačné strany</b> – tak Carl Anderson v roce 1932 v mlžné komoře poprvé uviděl antihmotu.</p>
<p>Pomalejší částice zatáčejí ostřeji. Pole můžeš měnit posuvníkem B.</p>`,
    how: 'Klikej na olověný terč fotony nad <b>1,022 MeV</b> (zkus 3 MeV). Pro fluorescenci olova zkus foton kolem 100–150 keV.',
    tools: ['photon'], photon: { min: 20000, max: 1e7, E: 500000 }, env: { B: [-1, 1] }, focus: 'Pb',
    setup(w) {
      vacuum(w);
      w.B = 0.6;
      lattice(w, 'Pb', -150, 0, 4, 5, 30);
    },
    goals: [
      { text: 'Vytvoř 2 páry elektron–pozitron', ev: 'pair', test: () => true, need: 2 },
      { text: 'Pár, který dostane přes 1 MeV pohybové energie', ev: 'pair', test: (e) => e.KEe + e.KEp > 1e6 },
      { text: 'Rentgenová fluorescence olova (Kα 75 keV)', ev: 'xrf', test: () => true },
    ],
    stars: { stat: 'photons', t: [7, 16] },
    hints: [
      'Pod 1,022 MeV pár vzniknout nemůže – energie by nestačila ani na hmotnost.',
      'Fluorescenci vyvolá foton nad hranou K olova (88 keV), třeba 100–200 keV.',
    ],
    done: 'Tvorba párů je hlavní způsob, jak gama záření nad 10 MeV ztrácí energii v olovu. A obráceně: v urychlovačích ze srážek vzniká hmota, která tam předtím nebyla – vždy v páru částice a antičástice.',
  });
  KL.MISSIONS = M;

  // ------------------------------------------------------------ scény volné laboratoře
  KL.SCENES = [
    { id: 'prazdna', name: 'Prázdná komora', setup(w) { w.T = 300; } },
    { id: 'vodik', name: 'Vodíková výbojka', setup(w) { vacuum(w); chamber(w, -450, -300, 550, 300); gas(w, 'H', 14, w.bounds, { slow: 14 }); } },
    { id: 'rtut', name: 'Rtuťová výbojka', setup(w) { vacuum(w); chamber(w, -450, -300, 550, 300); gas(w, 'Hg', 16, w.bounds, { slow: 10 }); } },
    { id: 'neon', name: 'Neonová trubice', setup(w) { vacuum(w); chamber(w, -450, -150, 550, 150); gas(w, 'Ne', 18, w.bounds, { slow: 10 }); } },
    { id: 'plamen', name: 'Plamen (Li, Na, K)', setup(w) { w.T = 2000; chamber(w, -450, -280, 520, 280); gas(w, 'Li', 8, w.bounds); gas(w, 'Na', 8, w.bounds); gas(w, 'K', 8, w.bounds); } },
    { id: 'hcl', name: 'Směs H₂ + Cl₂', setup(w) { w.T = 300; chamber(w, -500, -300, 500, 300); gas(w, 'H2', 40, w.bounds); gas(w, 'Cl2', 40, w.bounds); } },
    { id: 'traskavy', name: 'Třaskavý plyn 2 H₂ + O₂', setup(w) { w.T = 300; chamber(w, -480, -300, 480, 300); gas(w, 'H2', 44, w.bounds); gas(w, 'O2', 22, w.bounds); } },
    { id: 'vzduch', name: 'Vzduch s ozonem', setup(w) { w.T = 250; chamber(w, -500, -300, 500, 300); gas(w, 'N2', 50, w.bounds); gas(w, 'O2', 20, w.bounds); gas(w, 'O3', 10, w.bounds); } },
    { id: 'plazma', name: 'Vodíková plazma', setup(w) { w.T = 15000; chamber(w, -450, -300, 550, 300); gas(w, 'H', 30, w.bounds); } },
    { id: 'kovy', name: 'Fotonka (kovové desky)', setup(w) { vacuum(w); ['Cs', 'Na', 'Zn', 'Pt'].forEach((m, i) => w.addPlate(m, -420 + i * 270, -120, 50, 240)); } },
    { id: 'olovo', name: 'Olověný terč + mag. pole', setup(w) { vacuum(w); w.B = 0.6; lattice(w, 'Pb', -150, 0, 4, 5, 30); } },
  ];
  KL.gas = gas;
  KL.lattice = lattice;
  KL.SANDBOX_SPECIES =['H', 'He', 'Li', 'Na', 'K', 'Ne', 'Hg', 'O', 'C', 'Cl', 'Pb', 'H+', 'H2', 'O2', 'O3', 'N2', 'Cl2', 'HCl', 'H2O', 'NaCl'];
})();
