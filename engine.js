/* Motor del draft del Cubonoventas: bots, armado de mazos y registro.
   Sin DOM: lo usan la página (window.Engine) y las simulaciones en Node. */
(function (root) {
  'use strict';
  var VERSION = '1.42';
  var CARDS = (typeof CUBE_CARDS !== 'undefined') ? CUBE_CARDS : require('./data.js');
  var ORD = 'WUBRG';
  var OPTS = ['WU', 'UB', 'BR', 'RG', 'GW', 'WB', 'UR', 'BG', 'RW', 'UG', 'W', 'U', 'B', 'R', 'G'];
  var AGGRO = { RW: 1, W: 1, R: 1, RG: 1, G: 1, GW: 1 };
  var CONTROL = { WU: 1, UB: 1, U: 1 };
  var BASIC = { W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest' };
  var COLNAME = { W: 'blanco', U: 'azul', B: 'negro', R: 'rojo', G: 'verde' };
  var OPTNAME = {
    WU: 'Blanco/azul: control con voladoras', UB: 'Azul/negro: control con descarte', BR: 'Negro/rojo: sacrificio',
    RG: 'Rojo/verde: rampeo y pegadores', GW: 'Verde/blanco: auras', WB: 'Blanco/negro: fichas',
    UR: 'Azul/rojo: contrahechizos y daño directo', BG: 'Negro/verde: The Rock (Midrange)', RW: 'Rojo/blanco: weenie con daño directo',
    UG: 'Verde/azul: madness y cementerio', W: 'Mono blanco: weenie', U: 'Mono azul: control', B: 'Mono negro: control',
    R: 'Mono rojo: agresivo', G: 'Mono verde: rampeo'
  };
  // parámetros afinados con simulaciones
  var P = { T0: 46, T1: 30, lam: 0.25, gamma: 1, sig: 5, noise: 2.0, bias: 10, arch: 3.5, mono: 3.5, Tend: 0.35, fit: 0.1, rel: 0, Tstart: 22, crowd: 0, pref: 60, negN: 8, flatN: 3, flatMin: 0.5, lane: 0, laneCal: 1, laneMono: 1, laneLate: 0.6, oneSrc: 8, swCr: 14, cost: 6, eff: 3, tri: 5, accN: 4, v2: 0, sigFix: 1, relFloor: 0.9, relN: 12, v2m: 1, favB: 8, favEnd: 30, sigCal: 0, prefEnd: 0, planW: 40, planCap: 35, planK: 2.2, planNoCore: 0.7, planStart: 3, planFull: 22, sacW: 25, dom: 2, weakEng: 0.35, wheel: 1, deckFix: 1, wfArtLo: 0, thinPen: 25, planDeckB: 80, sacDeck: 0, swSmall: 0, feedFit: 0.5, needF: 3, spec: 1, specEnd: 30, plsW: 0.15, plsCap: 1.5, prefMin: 0, favIn: 3, favLo: 0, wfQuake: 1, wfDisk: 1, swOwn: 1, swOwnT: 4, swOwnK: 2.5, swOwnCap: 12, splN: 2, pingW: 35, pingK: 2, pingCr: 1, pingCap: 0, pingDeck: 1, geddW: 25, geddN: 6, geddFeed: 0.4, geddBig: 0.5, poxD: 22, wfTok: 1, aurW: 20, aurK: 5, madW: 30, madK: 3, antW: 25, swFlex: 0.5, discW: 25, discK: 4, discDeck: 0.5, haloGW: 10, pDeckB: 0, deedRec: 1, antK: 3, pFeed: 0.4, pDeck: 1, spl2: 80, fit2: 0, sig2: 3, sigMin: 0.2, sigN: 30, sigCap: 60, pcap1: 0.4, pcap2: 0.7, d0: 0.1, d1: 0.75, dN: 25, laneEnd: 9, laneR: [1, 0.6, 0.3], gs: 2, gsArch: 0.25, gsSyn: 0.25, wfRockMin: 3 };
  // calibrados con simulaciones para que los colores y los pares salgan parejos (11 dic 2026)
  var COLADJ = { W: 0.1, U: 0.79, B: -0.85, R: -1.1, G: 1.05 }, OPTADJ = {};
  OPTS.forEach(function (o) { OPTADJ[o] = 0; });
  var OA = { WU: 4, UB: -3.1, BR: -9.9, RG: 4.2, GW: 9.2, WB: -5.7, UR: 0.9, BG: 1.5, RW: -2.8, UG: 1.4 };
  for (var oa in OA) OPTADJ[oa] = OA[oa];
  void 0;

  var byName = {};
  CARDS.forEach(function (c, i) { c.i = i; if (c.cr) { var tp = String(c.pt || '').split('/')[1]; c.tough = /^\d+$/.test(tp || '') ? +tp : 3; } byName[c.n] = i; c.tgs = {}; (c.tg || []).forEach(function (t) { c.tgs[t] = 1; }); c.a = c.a || {}; });
  var PAIRS = [
    ['Cho-Manno, Revolutionary', 'Pariah', 14], ['Commander Eesha', 'Pariah', 6],
    ['Survival of the Fittest', 'Squee, Goblin Nabob', 8], ['Survival of the Fittest', 'Genesis', 8],
    ['Goblin Trenches', 'Armageddon', 5], ['Siege-Gang Commander', 'Goblin Bombardment', 5],
    ['Braids, Cabal Minion', 'Breeding Pit', 5], ['Volrath the Fallen', 'Merfolk Looter', 3],
    ['Dark Ritual', 'Hypnotic Specter', 3], ['Dark Ritual', 'Abyssal Specter', 2], ['Dark Ritual', 'Braids, Cabal Minion', 3],
    ['Fires of Yavimaya', 'Blastoderm', 4], ['Fires of Yavimaya', 'Saproling Burst', 5], ['Fires of Yavimaya', 'Shivan Wurm', 3],
    ['Parallax Wave', "Nevinyrral's Disk", 3], ['Timmy, Power Gamer', 'Verdant Force', 4],
    ['Stampeding Wildebeests', 'Wall of Blossoms', 3], ['Stampeding Wildebeests', 'Wood Elves', 3], ['Stampeding Wildebeests', 'Yavimaya Granger', 4], ['Stampeding Wildebeests', 'Uktabi Orangutan', 2], ['Stampeding Wildebeests', 'Deranged Hermit', 3], ['Stampeding Wildebeests', 'Blastoderm', 2], ['Stampeding Wildebeests', 'Thornscape Battlemage', 3], ['Stampeding Wildebeests', 'Mystic Snake', 2], ['Stampeding Wildebeests', 'Shivan Wurm', 2], ['Mother of Runes', 'Armadillo Cloak', 2],
    ['Genesis', 'Wild Mongrel', 2], ['Wonder', 'Wild Mongrel', 2], ['Anger', 'Stormbind', 3]
  ];
  var PAIRMAP = {};
  PAIRS.forEach(function (p) {
    var a = byName[p[0]], b = byName[p[1]];
    if (a === undefined || b === undefined) return; // la lista del cubo puede cambiar
    (PAIRMAP[a] = PAIRMAP[a] || []).push([b, p[2]]); (PAIRMAP[b] = PAIRMAP[b] || []).push([a, p[2]]);
  });

  function rng32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash() { var h = 2166136261; for (var i = 0; i < arguments.length; i++) { h ^= arguments[i] | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return h >>> 0; }
  function gauss(r) { var u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function within(cols, o) { for (var i = 0; i < cols.length; i++) if (o.indexOf(cols[i]) < 0) return false; return true; }
  function any(cols, o) { for (var i = 0; i < cols.length; i++) if (o.indexOf(cols[i]) >= 0) return true; return false; }

  function castable(c, o) {
    if (c.lc) { if (c.lc.length === 5) return o.length === 2; return o.length === 2 && within(c.lc, o); }
    if (!c.k) return true;
    if (c.either) return any(c.k, o);
    return within(c.k, o);
  }

  // colores que una tierra aporta como fuente propia. Reflecting Pool solo copia lo que ya dan las otras tierras: no suma fuentes.
  function landSrc(d) { if (d.n === 'Reflecting Pool') return ''; return d.lc ? d.lc : (d.n === "Volrath's Stronghold" ? '' : (d.k || '')); }
  // coste "real" de cartas que casi nunca se pagan completas (morph, madness, ciclo, gratis)
  var EFFM = { 'Exalted Angel': 3, 'Fireblast': 1, 'Glory': 3, 'Krosan Tusker': 3, 'Arrogant Wurm': 4, 'Roar of the Wurm': 4, 'Avatar of Woe': 4, 'Contagion': 1, 'Beast Attack': 4 };
  function effM(c) { return EFFM[c.n] !== undefined ? EFFM[c.n] : c.m; }
  var CHEAT = { 'Coffin Queen': 1, 'Timmy, Power Gamer': 1 };
  // contexto de un pool para una opción de colores
  function context(pool, o) {
    var t = {}, list = [], lands = [], enc = 0, leg = 0, art = 0, cr = 0, has = {}, small = 0, smallFly = 0, pingN = 0, aurC = 0, aurP = 0, madC = 0, madP = 0, antC = 0, antP = 0, wcr = 0, hi5 = 0, bigcr = 0, cheat = 0, sacC = 0, sacF = 0;
    for (var j = 0; j < pool.length; j++) {
      var c = CARDS[pool[j]];
      if (!castable(c, o)) continue;
      has[c.i] = 1;
      for (var g in c.tgs) t[g] = (t[g] || 0) + 1;
      if (c.land) { lands.push(c); continue; }
      list.push(c);
      if (c.enc) enc++; if (c.leg) leg++; if (c.art) art++; if (c.cr) cr++;
      pingN += pingW(c);
      if (c.tgs.ench || c.tgs.aurapay) aurC++; else if (c.tgs.aura) aurP++; else if (c.enc) aurP += 0.5;
      if (MADOUT[c.n]) madC++; if (c.tgs.mad) madP++;
      if (c.tgs.anthem) antC++; if (c.tgs.tok) antP++;
      if ((c.cr && c.tough <= 2 && !c.tgs.small) || c.tgs.tok) { small++; if (FLY[c.n]) smallFly++; }
      if (c.m >= 5) hi5++;
      if (c.cr && effM(c) >= 5) bigcr++;
      if (CHEAT[c.n]) cheat++;
      if (isSacCore(c)) sacC++; if (isSacFeed(c)) sacF++;
      if (c.k && c.k.indexOf('W') >= 0 && (c.cr || c.tgs.tok)) wcr++;
    }
    return { o: o, t: t, list: list, lands: lands, enc: enc, leg: leg, art: art, cr: cr, has: has, small: small, smallFly: smallFly, pingN: pingN, aurC: aurC, aurP: aurP, madC: madC, madP: madP, antC: antC, antP: antP, wcr: wcr, hi5: hi5, bigcr: bigcr, cheat: cheat, sacC: sacC, sacF: sacF };
  }

  // ---- planes ----
  // Wildfire (rojo y artefactos): núcleo = efectos tipo Wildfire; habilitadores = piedras; compatibles = amenazas que sobreviven 4 de daño o no son criaturas.
  var LANDSAC = { 'Fireblast': 1 };
  function planGate(n) { if (n === null) return 1; if (n < P.planStart) return 0; return Math.min(1, (n - P.planStart + 1) / (P.planFull - P.planStart + 1)); }
  // criaturas con vuelo (texto oracle del cubo): Earthquake no las toca
  var FLY = {}; ["Abyssal Specter", "Birds of Paradise", "Bone Shredder", "Cheatyface", "Cloudskate", "Commander Eesha", "Covetous Dragon", "Diving Griffin", "Doomsday Specter", "Exalted Angel", "Fallen Angel", "Frenetic Efreet", "Glory", "Hypnotic Specter", "Lieutenant Kirtar", "Mahamoti Djinn", "Miss Demeanor", "Nicol Bolas", "Pegasus Charger", "Poultrygeist", "Radiant, Archangel", "Rainbow Efreet", "Rorix Bladewing", "Serendib Efreet", "Serra Angel", "Shard Phoenix", "Shivan Dragon", "Silent Specter", "Silver Drake", "Sky Spirit", "Spiketail Hatchling", "Thieving Magpie", "Tradewind Rider", "Wonder"].forEach(function (n) { FLY[n] = 1; });
  function wfFit(c) {
    var tg = c.tgs;
    if (tg.wf) return 1;
    if (tg.rock) return 0.6;
    if (tg.wfc) return 0.8;
    if (P.wfDisk && c.n === "Nevinyrral's Disk") return -1; // se lleva las piedras propias y deja sin artefactos a Covetous Dragon
    if (P.wfQuake && tg.sweep && tg.small && c.k === 'R') return 0.8; // Earthquake: barrido que no toca artefactos
    if (c.cr) { if (c.tough >= 5) return 0.6; return c.m <= 2 ? -1 : -0.8; }
    if (P.wfTok && tg.anthem) return -0.8; // anthems: las criaturas que potencian mueren con el barrido
    if (P.wfTok && tg.tok) return -0.6; // fichas chicas (Mesa, Trenches, Screech...) mueren con los 4 de daño
    if (LANDSAC[c.n]) return -0.6;
    if (c.art && !tg.rock) return c.pw >= 60 ? 1 : P.wfArtLo; // amenaza que no es criatura: sobrevive al barrido (las de utilidad, poco)
    return 0;
  }
  function planTerm(c, ctx, inPool) {
    if (ctx.o.indexOf('R') < 0) return 0;
    var tg = c.tgs; function T(g) { return (ctx.t[g] || 0) - ((inPool && tg[g]) ? 1 : 0); }
    var core = T('wf'), raw = Math.min(2, core) + 0.35 * T('rock') + 0.2 * T('wfc');
    var cm = Math.min(1, raw / P.planK);
    var n = CURN;
    if (!core) { cm = Math.min(cm, P.planNoCore); if (n !== null && n >= 36) cm *= Math.max(0, 1 - (n - 36) / 8); if (n === null) cm = 0; }
    var f = wfFit(c);
    if (f < 0 && !core) return 0; // sin la carta clave todavía no se evita nada
    var d = P.planW * cm * planGate(n) * f;
    return Math.max(-P.planCap, Math.min(P.planCap, d));
  }
  // Plan de motor (formato general, dos lados): el motor sube con sus piezas en el pool, las piezas suben si ya está el motor.
  // Puertas de entrada: valor especulativo del motor (sus piezas existen en el cubo: información pública) y señal de carril
  // (piezas del plan que llegan tarde en los sobres propios).
  // Sacrificio: motores = salidas y cartas que cobran por cada muerte (sac, sacpay, stax); piezas = fichas y criaturas que vuelven (tok, rec).
  // motores de sacrificio validados (doc "Motores y poder bruto" de Pablo); otras cartas con texto de sacrificio cuentan como motor débil
  var SACENG = { 'Goblin Bombardment': 1, 'Goblin Sharpshooter': 1, 'Mayhem Devil': 1, 'Braids, Cabal Minion': 1, 'Smokestack': 1, 'Pyre Zombie': 1, 'Carrion Feeder': 1, 'Skirk Prospector': 1, 'Teysa, Orzhov Scion': 1, 'Field of Souls': 1, 'Pox': 1, 'Smallpox': 1 };
  function isSacCore(c) { var t = c.tgs; return !!(t.sac || t.sacpay || t.stax); }
  function isSacFeed(c) { var t = c.tgs; return !!(t.tok || t.rec); }
  function engineTerm(c, isCore, isFeed, nCore, nFeed, sigKey) {
    var n = CURN, g = planGate(n), d = 0;
    if (!g || (n === null && !P.sacDeck)) return 0; // al armar el mazo mandan las sinergias de siempre
    if (isCore) {
      var spec = 0;
      if (n !== null) { spec = P.spec * Math.max(0, 1 - n / P.specEnd); if (CURBOT && CURBOT.pls) spec += Math.min(P.plsCap, CURBOT.pls[sigKey] || 0); }
      d += P.sacW * g * (SACENG[c.n] ? 1 : P.weakEng) * Math.min(1, (nFeed + spec) / P.needF);
    }
    if (isFeed) {
      var cs = 0; if (n !== null && CURBOT && CURBOT.pls) cs = Math.min(0.5, (CURBOT.pls[sigKey] || 0) / 3);
      d += P.sacW * P.feedFit * g * Math.min(1, nCore + cs);
    }
    return Math.min(P.planCap, d);
  }
  function sacTerm(c, ctx, inPool) {
    if (ctx.o.indexOf('B') < 0 && ctx.o.indexOf('R') < 0) return 0;
    var co = isSacCore(c), fe = isSacFeed(c);
    if (!co && !fe) return 0;
    var nC = ctx.sacC - (inPool && co ? 1 : 0), nF = ctx.sacF - (inPool && fe ? 1 : 0);
    return engineTerm(c, co, fe, nC, nF, 'sac');
  }
  // Plan UR auras de daño (doc de Pablo): auras que disparan (ping), criaturas que se enderezan (untap) y criaturas que disparan (pinger).
  // Cada pieza sube según las demás piezas del pool; Morphling y otras de mucho poder pesan poco como pieza (ya se toman solas).
  function pingW(c) { var t = c.tgs; if (t.ping) return 1; if (t.untap) return c.pw > 80 ? 0.3 : 1; if (t.pinger) return P.pingCr; return 0; }
  function pingTerm(c, ctx, inPool) {
    if (ctx.o !== 'UR' || !P.pingW) return 0;
    var f = pingW(c); if (!f) return 0;
    var n = CURN, g = planGate(n); if (!g || (n === null && !P.pingDeck)) return 0;
    var cnt = ctx.pingN - (inPool ? f : 0);
    return Math.min(P.pingCap || P.planCap, P.pingW * g * f * Math.min(1, cnt / P.pingK));
  }
  // Plan blanco con Armageddon: el motor (geddon) sube con criaturas baratas (weenie); las criaturas suben si ya está Armageddon;
  // con Armageddon en el pool, lo caro (5+ que no es piedra) choca.
  function geddTerm(c, ctx, inPool) {
    if (ctx.o.indexOf('W') < 0 || !P.geddW) return 0;
    var n = CURN, g = planGate(n); if (!g || n === null) return 0;
    var t = c.tgs, core = (ctx.t.geddon || 0) - (inPool && t.geddon ? 1 : 0), wee = (ctx.t.weenie || 0) - (inPool && t.weenie ? 1 : 0);
    if (t.geddon) return Math.min(P.planCap, P.geddW * g * Math.min(1, wee / P.geddN));
    if (!core) return 0;
    if (t.weenie) return P.geddW * P.geddFeed * g;
    if (!c.land && effM(c) >= 5 && !t.rock) return -P.geddW * P.geddBig * g;
    return 0;
  }
  // Planes de la 2ª tanda (13 dic, hilo de análisis): formato motor + piezas. El motor sube con las piezas del pool;
  // las piezas suben (pFeed) si ya hay motor. Aplican en los picks (con la compuerta de siempre) y, con pDeck, al armar.
  var MADOUT = { 'Wild Mongrel': 1, 'Aquamoeba': 1, 'Merfolk Looter': 1, 'Cephalid Looter': 1, 'Survival of the Fittest': 1, 'Stormbind': 1 };
  // barridos con X a elección: se puede elegir un X que deje vivo lo propio caro (Deed) o pegar solo a un costo (Keg)
  var SWFLEX = { 'Pernicious Deed': 1, 'Powder Keg': 1 };
  var MADREAL = { 'Basking Rootwalla': 1, 'Arrogant Wurm': 1, 'Circular Logic': 1, 'Fiery Temper': 1, 'Blast from the Past': 1 };
  CARDS.forEach(function (c) { if (MADOUT[c.n]) c.tgs.madout = 1; if (MADREAL[c.n]) c.tgs.madr = 1; });
  function madOk(t) { return (t.madout || 0) >= 1 && (t.mad || 0) >= 3; } // "madness" = salida de descarte + 3 cartas de cementerio (madness, flashback, threshold, Wonder, Genesis...)
  function pairPlan(isCore, isPiece, nCore, nPiece, W, K) {
    var n = CURN, g = planGate(n); if (!g || (n === null && !P.pDeck)) return 0;
    var d = 0;
    if (isCore) d += W * g * Math.min(1, nPiece / K);
    if (isPiece) d += W * P.pFeed * g * Math.min(1, nCore);
    return Math.min(P.planCap, d);
  }
  // Descarte UB: The Rack y Disrupting Scepter (motores) rinden con descarte (Hymn, Rats, Specters, Stupor...); también al armar (discDeck)
  function discTerm(c, ctx, inPool) {
    if (!P.discW || ctx.o.indexOf('B') < 0) return 0;
    var t = c.tgs, ip = inPool ? 1 : 0, dco = !!t.rack, dpi = !!t.disc && !dco;
    if (!dco && !dpi) return 0;
    return (NOPLAN ? P.discDeck : 1) * pairPlan(dco, dpi, (ctx.t.rack || 0) - (dco ? ip : 0), (ctx.t.disc || 0) - (t.disc ? ip : 0), P.discW, P.discK);
  }
  function plans2(c, ctx, inPool) {
    if (c.land) return 0;
    var t = c.tgs, d = 0, ip = inPool ? 1 : 0;
    if (P.aurW && (ctx.o.indexOf('G') >= 0 || ctx.o.indexOf('W') >= 0)) {
      var co = !!(t.ench || t.aurapay), pi = !!t.aura && !co;
      if (co || pi) {
        var nC = ctx.aurC - (co ? ip : 0), nP = ctx.aurP - (pi ? ip : 0);
        d += pairPlan(co, pi, nC, nP, P.aurW, P.aurK);
      }
    }
    if (P.madW) {
      var mo = !!MADOUT[c.n], mp = !!t.mad;
      if (mo || mp) d += pairPlan(mo, mp, ctx.madC - (mo ? ip : 0), ctx.madP - (mp ? ip : 0), P.madW, P.madK);
    }
    if (P.antW) {
      var ao = !!t.anthem, ap = !!t.tok;
      if (ao || ap) d += pairPlan(ao, ap, ctx.antC - (ao ? ip : 0), ctx.antP - (ap ? ip : 0), P.antW, P.antK);
    }
    return d;
  }
  function wfCm(ctx) { if (ctx.o.indexOf('R') < 0) return 0; var core = ctx.t.wf || 0; var cm = Math.min(1, (Math.min(2, core) + 0.35 * (ctx.t.rock || 0) + 0.2 * (ctx.t.wfc || 0)) / P.planK); return core ? cm : Math.min(cm, P.planNoCore); }
  function sacCm(ctx) { if (ctx.o.indexOf('B') < 0 && ctx.o.indexOf('R') < 0) return 0; return Math.min(1, (Math.min(2, ctx.sacC) + 0.35 * ctx.sacF) / P.planK); }
  // personalidad del bot que está evaluando: peso del arquetipo y de las sinergias (1 = normal; good stuff ≈ 0,25)
  var PERS = { arch: 1, syn: 1 }, CURN = null, CURBOT = null, NOPLAN = false;
  // valor de una carta en una opción, dado el contexto (inPool: la carta ya está contada en el contexto)
  function value(c, ctx, inPool) {
    var o = ctx.o, v = c.pw, s = 0, tg = c.tgs;
    function T(g) { return (ctx.t[g] || 0) - ((inPool && tg[g]) ? 1 : 0); }
    if (c.lc) return c.pw;
    if (c.either && !within(c.k, o)) v -= 18; // carta partida con una sola mitad jugable
    if (c.k) { var ca = 0; for (var qq = 0; qq < c.k.length; qq++) ca += COLADJ[c.k[qq]]; v += ca / c.k.length; }
    v += P.arch * PERS.arch * (c.a[o] || 0);
    var fodder = T('tok') + T('rec');
    if (tg.sac) s += Math.min(8, 1.5 * fodder);
    if (tg.tok || tg.rec) s += Math.min(5, 1.2 * (T('sac') + T('stax')));
    if (tg.tok) s += Math.min(6, 2 * T('anthem')) + (T('overrun') ? 2 : 0);
    if (tg.stax) s += Math.min(12, 2.2 * fodder) - (fodder === 0 ? 4 : 0);
    if (tg.sacpay) s += Math.min(8, T('sac') + T('tok'));
    if (tg.anthem) { var wc = ctx.wcr - (inPool && c.k.indexOf('W') >= 0 && (c.cr || tg.tok) ? 1 : 0); s += Math.min(10, 2 * T('tok') + 0.8 * T('weenie')) - (wc < 8 ? 2 * (8 - wc) : 0); }
    if (tg.weenie) s += Math.min(4, 1.5 * T('anthem') + 1.5 * T('geddon'));
    if (tg.ench) s += Math.min(16, 2.5 * T('aura') + 0.8 * Math.max(0, ctx.enc - (inPool && c.enc ? 1 : 0) - T('aura')));
    if (tg.aura) s += Math.min(7, 3 * T('ench')) + Math.min(3, 1.5 * T('aurapay')) + (T('windsaura') ? 1.5 : 0);
    if (tg.aurapay) s += Math.min(12, 2.2 * T('aura'));
    if (tg.windsaura) s += Math.min(10, 2 * T('aura'));
    if (tg.mad) s += Math.min(9, 3 * T('out'));
    if (tg.out) s += Math.min(8, 1.5 * T('mad')) + (T('squee') ? 3 : 0);
    if (tg.surv) s += Math.min(8, 0.5 * ctx.cr) - (ctx.cr < 6 ? 4 : 0);
    if (tg.squee) s += Math.min(14, 3.5 * T('out'));
    if (tg.wf) s += Math.min(18, 3.5 * T('rock')) + Math.min(6, 1.5 * T('wfc')) - (T('rock') < 3 ? 8 : 0);
    if (tg.rock && c.pw >= 60) s += Math.min(5, 1.5 * Math.max(0, (ctx.hi5 || 0) - 2)); // curva alta: una o dos piedras buenas
    if (tg.rock) s += Math.min(10, 5 * T('wf')) + Math.min(5, 1.2 * T('big')) + (T('covet') ? 3 : 0) + (T('timmy') ? 1 : 0);
    if (tg.wfc) s += Math.min(4, 2.5 * T('wf'));
    if (tg.covet) { var na = ctx.art - (inPool && c.art ? 1 : 0); s += Math.min(14, 3 * na) - (na < 6 ? 7 * (6 - na) : 0); }
    var accel = T('ramp') + T('rock');
    // costo efectivo: lo barato y eficiente vale más; lo caro vale menos salvo que haya rampeo o trampas para bajarlo
    if (P.cost && !c.land) {
      var em = effM(c), mp = 0; for (var pq in c.pips) if (c.pips[pq] > mp) mp = c.pips[pq];
      if (em <= 2 && c.pw >= 60 && !tg.rock) v += P.eff * (3 - Math.max(1, em)) * Math.min(1, (c.pw - 60) / 25);
      if (em >= 5 && !tg.wf) {
        var pen = P.cost * (em - 4) + (mp >= 3 ? P.tri : 0);
        var ch = c.cr ? ctx.cheat - (inPool && CHEAT[c.n] ? 1 : 0) : 0;
        var red = Math.min(1, accel / P.accN) + (ch > 0 ? 1 : 0);
        v -= pen * Math.max(0, 1 - red);
        if (red > 1 || accel > P.accN) v += Math.min(P.cost * (em - 4), (Math.max(0, accel - P.accN) + (ch > 0 ? 2 : 0)) * 1.5);
      }
      if (CHEAT[c.n]) { var nb2 = (ctx.bigcr || 0) - (inPool && c.cr && effM(c) >= 5 ? 1 : 0); s += Math.min(12, 3 * nb2); }
    }
    if (tg.big) s += Math.min(9, 1.5 * accel) - (accel === 0 ? 6 : 0);
    if (tg.ramp) s += Math.min(5, 1.2 * T('big'));
    if (tg.timmy) s += Math.min(10, 2.5 * T('big'));
    if (tg.rack) s += Math.min(12, 2.5 * T('disc'));
    if (tg.ping) s += Math.min(12, 8 * T('untap'));
    if (tg.untap) s += (c.pw > 80) ? Math.min(4, 2 * T('ping')) : Math.min(14, 7 * T('ping'));
    if (tg.sisay) s += Math.min(10, 1.5 * (ctx.leg - (inPool ? 1 : 0)));
    if (tg.geddon) s += Math.min(10, 1.2 * T('weenie'));
    if (tg.overrun) s += Math.min(8, 1.5 * T('tok') + 0.4 * ctx.cr);
    if (tg.stax && o.indexOf('B') < 0) s -= 10;
    if (P.haloGW && c.n === 'Brilliant Halo') s += o === 'GW' ? P.haloGW : -2 * P.haloGW; // Pablo: Halo solo en GW auras
    if (P.poxD && (c.n === 'Pox' || c.n === 'Smallpox' || (P.deedRec && c.n === 'Pernicious Deed'))) s += P.poxD * Math.min(1, T('rec') / 3); // Pox rinde con permanentes que vuelven (doc de Pablo)
    if (tg.small) {
      if (P.swOwn) { var own = ctx.small - (c.n === 'Earthquake' ? ctx.smallFly : 0); s -= Math.min(P.swOwnCap, Math.max(0, own - P.swOwnT) * P.swOwnK); } // según cuántas criaturas propias castiga
      else s -= Math.max(0, ctx.small - 3) * 3.5;
    }
    if (tg.big) s -= Math.max(0, ctx.cr - 9) * 1.2;
    var agg = T('weenie') + T('anthem'), ctl = T('ctr') + T('draw') + T('sweep');
    if ((tg.weenie || tg.anthem) && ctl > agg + 3) s -= Math.min(8, 1.5 * (ctl - agg - 3));
    if ((tg.ctr || tg.draw) && agg > ctl + 3) s -= Math.min(6, 1.2 * (agg - ctl - 3));
    if (tg.sweep && AGGRO[o] && c.k && !tg.rem) s -= 6;
    // barridos que se llevan lo propio: castigar según cuánto depende el mazo de su mesa (criaturas, fichas, auras, anthems)
    if (tg.sweep && !tg.small && !tg.windsaura) { var bd = ctx.cr - (inPool && c.cr ? 1 : 0) + T('tok') + 1.5 * (T('aura') + T('anthem')); var bth = (o === 'WU') ? 8 : 10; if (bd > bth) s -= Math.min(22, 1.6 * (bd - bth)) * (SWFLEX[c.n] ? P.swFlex : 1); }
    if (tg.stax && o !== 'BR' && o !== 'B') s -= 5; // desde v1.30 stax vive en mono negro y BR; BG es The Rock
    if (P.wfDisk && c.n === "Nevinyrral's Disk") s -= Math.min(25, 4 * T('rock') + 12 * T('covet')); // se lleva las piedras propias y a Covetous Dragon
    var pm = PAIRMAP[c.i];
    if (pm) for (var q = 0; q < pm.length; q++) if (ctx.has[pm[q][0]]) s += pm[q][1];
    // rendimientos decrecientes
    var n;
    if (tg.ctr && (n = T('ctr')) >= 3) s -= 3 * (n - 2);
    if (tg.rock) { var lim = (T('wf') || T('big') >= 3 || T('covet')) ? 5 : 2; n = T('rock'); if (n >= lim) s -= 4 * (n - lim + 1); }
    if (tg.sweep && (n = T('sweep')) >= 2) s -= 3 * (n - 1);
    if (tg.anthem && (n = T('anthem')) >= 2) s -= 4 * (n - 1);
    if (tg.aura && (n = T('aura')) >= 5) s -= 3 * (n - 4);
    if (tg.ramp && !tg.rock && (n = T('ramp')) >= 5) s -= 3 * (n - 4);
    if (tg.out && (n = T('out')) >= 4) s -= 2 * (n - 3);
    if (tg.draw && (n = T('draw')) >= 4) s -= 2.5 * (n - 3);
    if (tg.disc && (n = T('disc')) >= 5) s -= 2 * (n - 4);
    // planes dentro del par (ficha "otros arquetipos"): compromiso según el pool propio, piezas suben, lo que choca baja
    if (!c.land && (P.planW || P.sacW) && !NOPLAN) {
      var pw1 = P.planW ? planTerm(c, ctx, inPool) : 0, pw2 = P.sacW ? sacTerm(c, ctx, inPool) : 0;
      if (P.dom && pw1 && pw2) { // dos planes a la vez: manda el más armado (un humano elige un plan)
        var c1 = wfCm(ctx), c2 = sacCm(ctx), cx = Math.max(c1, c2, 1e-6);
        if (pw1 > 0) pw1 *= Math.pow(c1 / cx, P.dom); if (pw2 > 0) pw2 *= Math.pow(c2 / cx, P.dom);
      }
      v += pw1 + pw2;
    }
    if (!c.land) v += discTerm(c, ctx, inPool);
    if (!c.land && (!NOPLAN || P.pDeckB)) v += (NOPLAN ? P.pDeckB : 1) * (pingTerm(c, ctx, inPool) + geddTerm(c, ctx, inPool) + plans2(c, ctx, inPool)); // planes de motor+piezas: también al armar (pDeckB)
    if (s < 0 && CURN !== null && P.negN) s *= Math.min(1, CURN / P.negN); // al principio no se castiga lo que todavía no hay
    v += (s > 0 ? s * PERS.syn : s);
    if (!c.land && c.k) {
      if (o.length === 2) { if (c.pip >= 3) v -= 6; else if (c.pip === 2 && c.m <= 2) v -= 2; if (c.either && !within(c.k, o)) v -= 6; }
      else v += P.mono;
    }
    return v;
  }

  // evaluación de una opción: valores, fuerza del mazo posible y nivel de reemplazo
  function evalOption(pool, o) {
    var ctx = context(pool, o), vals = [], i;
    for (i = 0; i < ctx.list.length; i++) vals.push(value(ctx.list[i], ctx, true));
    var sorted = vals.slice().sort(function (a, b) { return b - a; });
    var S = 0;
    for (i = 0; i < sorted.length && i < 23; i++) S += Math.max(0, sorted[i] - 45);
    for (i = 0; i < ctx.lands.length; i++) S += 0.5 * Math.max(0, value(ctx.lands[i], ctx, true) - 48);
    var repl = sorted.length >= 23 ? Math.max(45, sorted[22]) : 45;
    var play = 0, cr = 0, hi = 0, lo = 0;
    for (i = 0; i < ctx.list.length; i++) if (vals[i] >= 50) { play++; var c = ctx.list[i]; if (c.cr) cr++; if (c.m >= 5) hi++; if (c.m <= 2) lo++; }
    return { ctx: ctx, S: S, repl: repl, play: play, pcr: cr, hi: hi, lo: lo };
  }

  function needAdj(c, ev, n) {
    if (c.land) return 0;
    var o = ev.ctx.o, adj = 0;
    var target = AGGRO[o] ? 15 : (CONTROL[o] ? 9 : 13), exp = target * n / 45;
    if (c.cr) { if (ev.pcr < exp - 1) adj += Math.min(6, 1.5 * (exp - ev.pcr)); }
    else if (n >= 20 && ev.pcr < exp - 3) adj -= 3;
    if (c.m >= 5 && ev.hi >= 4) adj -= Math.min(12, 4 * (ev.hi - 3));
    if (n >= 22 && c.m <= 2 && ev.lo < 5) adj += 3;
    return adj;
  }

  function newBot(seed, seat) {
    var r = rng32(hash(seed, 7777, seat)), bias = {};
    OPTS.forEach(function (o) { bias[o] = gauss(r) * P.bias; });
    return { bias: bias, sig: { W: 0, U: 0, B: 0, R: 0, G: 0 }, sd: [{ W: 0, U: 0, B: 0, R: 0, G: 0 }, { W: 0, U: 0, B: 0, R: 0, G: 0 }] };
  }

  // señales: qué colores siguen llegando. Se mide relativo a los otros colores (si un color viene seco, baja)
  // y por separado según la dirección del sobre, porque el vecino que corta cambia en el sobre 2.
  var BASESH = (function () { var b = { W: 0, U: 0, B: 0, R: 0, G: 0 }, t = 0; CARDS.forEach(function (c) { if (c.land || !c.k || c.k.length !== 1) return; var v = Math.max(0, c.pw - 55); b[c.k] += v; t += v; }); for (var k in b) b[k] /= t; return b; })();
  // lo que "normalmente" se ve de cada color en un sobre de tal tamaño si nadie hubiera cortado nada (Monte Carlo fijo sobre el cubo)
  function obsOf(pack) {
    var best = { W: [], U: [], B: [], R: [], G: [] }, obs = {}, k;
    for (var j = 0; j < pack.length; j++) { var c = CARDS[pack[j]]; if (c.land || c.k.length !== 1) continue; best[c.k].push(Math.max(0, c.pw - 58)); }
    for (k in best) { var b = best[k].sort(function (a, b) { return b - a; }); obs[k] = Math.min(30, (b[0] || 0) + 0.5 * (b[1] || 0)); }
    return obs;
  }
  // lo que un drafteador con experiencia espera ver de cada color en cada pick (medido en 300 drafts de bots v1.11)
  // pick típico de cada carta (posición en el sobre, 0 = primera), medido en 400 drafts de bots v1.11: la "experiencia" del bot
  var ADP = [9.5,2,3.7,10.8,2.8,5,4.1,3.8,3.3,8.1,1.8,1.2,9.4,1.2,10.5,8.8,5.5,8.1,9.5,6.7,2.5,9.7,2.3,7.3,4.8,3.4,1.7,7.4,9.2,2.4,10.1,7.7,3.3,8.8,11.2,2.2,3.3,5.1,2.6,4.6,3,1.8,4.2,10.8,5.7,1,1.9,8.9,10.3,11.7,10.4,2.2,6.9,3.9,5.3,6.2,5.5,6.5,3.4,5.2,3.6,7.1,1.5,10.2,5.5,6.9,6.5,8.4,8.4,10.4,7.8,7.8,1.9,1.2,7.9,5.9,6.5,4.2,8.9,8,1.5,2.3,3.7,3.5,5.6,1.6,1.8,4.6,2.2,7.8,10.8,9.5,6.9,4,2.5,3.2,2.5,8.8,9.7,6,3.1,5.5,2.2,10.9,11.5,7.1,9.1,8.9,6.3,10.9,2.1,6,9.1,5.2,6.9,10.1,8.6,5.6,7.7,6.4,9.7,8.4,6.2,5.3,1.3,3.9,11.7,11.6,10.7,6.6,1.6,8.2,3.2,2.5,2.6,1.2,3.3,1.7,11.4,5.6,4.7,1.5,6.6,3.3,2.8,2.7,11.4,7.9,4.4,11.5,4.5,6.8,1.9,3.1,3.3,9.8,11.4,5.5,2.8,7.8,6.2,2.1,7.3,6.5,7.4,1.9,2.7,3,4.1,1.4,8.4,6.9,9.1,11.3,10.9,7.5,10.1,2,5.7,6.2,8.6,2.2,1.4,4.2,2.9,7.3,8.1,7.8,9.5,7.1,8.1,8.4,8.8,8.3,6.7,11.9,6.4,9.8,4.5,7.7,11,8.3,6.1,8.2,9.5,12.2,8,10.3,10.8,12.9,9.7,1.4,0,6.1,3,0.9,0.3,11.1,5.9,3.2,3.7,5.7,6.1,2.2,3,2.1,3.5,9.1,5.2,10.7,10.6,10.7,11,10.9,11,10.7,10.8,10.6,10.5,10.8,10.6,10.4,10.2,10.7,10.7,10.9,10.6,10.6,10.9,11.9,7.9,9.5,6.8,12,7.9,7.4,7.9,11.9,2.9,12,7.7,8,11.7,8.4,7.9,4.5,9.2,8,8.8,4.1,9.6,6.5,10.1,10.2,4.3,11.4,10.7,5.8,11.3,6.3,10.3,6.2,10.3,12.5,11.8,8.4,12.3,8.5,9.9,9.1,10.2,8.8,4.4,9.8,9.9,10.2,8.7,9.2,4.3,10.1,5.1,5.4,9.3,7.9,10.3,1.3,6.3,6.2,2.1,3.9,5.5,6.1,11.5,11.3,11.7,3.1,11.1,6.9,3.6,4.4,10.7,9.5,8.7,10,5.1,5.1,8.6,6.7,5.3,11.6,3.1,9.3,9.7,5.8,5.1,5.6,9.2,10.3,11.4,7.5,10.1,10,10.1,10.2,10.7,9.5,8.8,8.7,10.2,10.3,11.4,9.7,11.7,6.1,8.2,10.9,5.6,6,12.1,6.7];
  var EXPCAL = [{"W":13.42,"U":13.64,"B":13.97,"R":15.48,"G":11.93},{"W":10.89,"U":11.18,"B":11.88,"R":13.01,"G":9.81},{"W":8.56,"U":8.84,"B":9.7,"R":10.73,"G":7.82},{"W":6.59,"U":6.63,"B":7.82,"R":8.69,"G":6.09},{"W":4.98,"U":4.96,"B":6.2,"R":6.83,"G":4.66},{"W":3.59,"U":3.56,"B":4.76,"R":5.35,"G":3.4},{"W":2.57,"U":2.5,"B":3.54,"R":4.11,"G":2.43},{"W":1.8,"U":1.69,"B":2.56,"R":3.05,"G":1.74},{"W":1.22,"U":1.14,"B":1.83,"R":2.26,"G":1.19},{"W":0.85,"U":0.77,"B":1.32,"R":1.72,"G":0.86},{"W":0.57,"U":0.52,"B":0.91,"R":1.22,"G":0.59},{"W":0.37,"U":0.33,"B":0.61,"R":0.9,"G":0.41},{"W":0.22,"U":0.19,"B":0.42,"R":0.6,"G":0.26},{"W":0.13,"U":0.1,"B":0.27,"R":0.35,"G":0.13},{"W":0.05,"U":0.03,"B":0.12,"R":0.15,"G":0.04}];
  var EXPOBS = (function () {
    var r = rng32(424242), out = [], idx = CARDS.map(function (_, i) { return i; });
    for (var sz = 0; sz <= 15; sz++) {
      var acc = { W: 0, U: 0, B: 0, R: 0, G: 0 }, N = 300;
      for (var t = 0; t < N; t++) {
        for (var a = 0; a < sz; a++) { var b = a + Math.floor(r() * (idx.length - a)), tmp = idx[a]; idx[a] = idx[b]; idx[b] = tmp; }
        var o = obsOf(idx.slice(0, sz)); for (var k in acc) acc[k] += o[k] / N;
      }
      out.push(acc);
    }
    return out;
  })();
  function observe(bot, pack, pickNo, round) {
    if (pickNo < 1) return;
    var best = { W: [], U: [], B: [], R: [], G: [] }, obs = {}, mean = 0, k;
    for (var j = 0; j < pack.length; j++) { var c = CARDS[pack[j]]; if (c.land || c.k.length !== 1) continue; best[c.k].push(Math.max(0, c.pw - 58)); }
    for (k in best) { var b = best[k].sort(function (a, b) { return b - a; }); obs[k] = Math.min(30, (b[0] || 0) + 0.5 * (b[1] || 0)); mean += obs[k] / 5; }
    var wt = pickNo / 14, mid = (pickNo >= 2 && pickNo <= 9) ? 1 : 0.5;
    if (!bot.sd) bot.sd = [{ W: 0, U: 0, B: 0, R: 0, G: 0 }, { W: 0, U: 0, B: 0, R: 0, G: 0 }];
    var d = (round || 0) % 2;
    // lectura de cortes: qué parte del poder que queda en el sobre es de cada color, comparado con lo normal del cubo.
    // Si un color aparece menos de lo esperado, alguien antes lo está tomando.
    var sh = { W: 0, U: 0, B: 0, R: 0, G: 0 }, tot = 0;
    for (j = 0; j < pack.length; j++) { var cc = CARDS[pack[j]]; if (cc.land || cc.k.length !== 1) continue; var vv = Math.max(0, cc.pw - 55); sh[cc.k] += vv; tot += vv; }
    for (k in obs) {
      bot.sig[k] += (obs[k] - (P.sigCal ? P.sigCal * EXPCAL[Math.min(14, pickNo)][k] : 0)) * wt;
      if (tot > 0 && pickNo <= 10) bot.sd[d][k] += P.rel * 100 * (sh[k] / tot - BASESH[k]) * mid;
    }
    // carril: qué colores llegan mejor de lo esperado para este punto del sobre (relativo a los otros colores).
    // Un color que sigue trayendo cartas buenas tarde está abierto río arriba.
    if (P.sacW && pickNo >= 1 && pickNo <= 10) {
      if (!bot.pls) bot.pls = { sac: 0 };
      for (j = 0; j < pack.length; j++) { var pc2 = CARDS[pack[j]]; if (pc2.land || !(isSacCore(pc2) || isSacFeed(pc2))) continue; var lt2 = pickNo - ADP[pack[j]]; if (lt2 > 0) bot.pls.sac += P.plsW * Math.min(4, lt2) / 4; }
    }
    if ((P.lane || P.laneLate) && pickNo <= P.laneEnd) {
      if (P.laneLate) {
        // señal humana: una carta buena que llega más tarde de lo que suele salir dice que su color está abierto río arriba
        var lt = { W: 0, U: 0, B: 0, R: 0, G: 0 }, lm = 0, rw2 = P.laneR[round || 0] || 0;
        for (j = 0; j < pack.length; j++) { var lc = CARDS[pack[j]]; if (lc.land || lc.k.length !== 1 || lc.pw < 58) continue; var late = pickNo - ADP[pack[j]]; if (late > 0) lt[lc.k] += Math.min(4, late) * (lc.pw - 55) / 10; }
        for (k in lt) lm += lt[k] / 5;
        if (!bot.ln) bot.ln = { W: 0, U: 0, B: 0, R: 0, G: 0 };
        for (k in lt) bot.ln[k] += P.laneLate * rw2 * (lt[k] - lm);
      }
      var ex = (P.laneCal ? EXPCAL[Math.min(14, pickNo)] : EXPOBS[Math.min(15, pack.length)]), dv = {}, dm = 0, rw = P.laneR[round || 0] || 0;
      for (k in obs) { dv[k] = obs[k] - ex[k]; dm += dv[k] / 5; }
      if (!bot.ln) bot.ln = { W: 0, U: 0, B: 0, R: 0, G: 0 };
      if (P.lane) for (k in obs) bot.ln[k] += P.lane * rw * (dv[k] - dm);
    }
  }
  function sigOf(bot, k, round) {
    var d = (round || 0) % 2, sd = bot.sd || [{}, {}];
    return bot.sig[k] + (sd[d][k] || 0) + 0.5 * (sd[1 - d][k] || 0);
  }

  // puntajes del bot para cada carta del sobre; devuelve también el detalle para depurar
  function botScores(bot, pool, pack, n, r) {
    var evs = [], w = [], i, mx = -1e9;
    var T = Math.max(P.T1, P.T0 - (P.T0 - P.T1) * n / 30);
    if (n >= P.Tstart) T *= Math.max(P.Tend, 1 - (n - P.Tstart) / 12);
    for (i = 0; i < OPTS.length; i++) {
      var o = OPTS[i], ev = evalOption(pool, o); evs.push(ev);
      var sg = 0; for (var q = 0; q < o.length; q++) sg += sigOf(bot, o[q], Math.floor(n / 15)); sg /= o.length;
      if (bot.ln) for (q = 0; q < o.length; q++) sg += bot.ln[o[q]] * (o.length === 1 ? P.laneMono : 1);
      var cp = (P.crowd && bot.crowd && n >= 4) ? P.crowd * crowdPen(o, bot.crowd) * Math.min(1, (n - 3) / 8) : 0;
      if (P.v2 || P.sigFix) sg = sigV2(bot, o, n);
      var x = (ev.S + ((P.v2 || P.sigFix) ? sg : P.sig * sg) + bot.bias[o] - (P.prefEnd && bot.pb ? bot.pb[o] * (1 - Math.max(P.prefMin, 1 - n / P.prefEnd)) : 0) + OPTADJ[o] - cp) / T; w.push(x); if (x > mx) mx = x;
    }
    var tot = 0; for (i = 0; i < w.length; i++) { w[i] = Math.exp(w[i] - mx); tot += w[i]; }
    for (i = 0; i < w.length; i++) w[i] /= tot;
    var wmax = 0; for (i = 0; i < w.length; i++) if (w[i] > wmax) wmax = w[i];
    for (i = 0; i < w.length; i++) if (w[i] === wmax) bot.lead = OPTS[i];
    if (P.v2) return scoresV2(bot, pool, pack, n, r, evs, w);
    var out = [];
    for (var j = 0; j < pack.length; j++) {
      var c = CARDS[pack[j]], best = 0, sum = 0, fit = 0;
      for (i = 0; i < OPTS.length; i++) {
        var rel = Math.pow(w[i] / wmax, P.gamma * (P.flatN ? P.flatMin + (1 - P.flatMin) * Math.min(1, n / P.flatN) : 1));
        if (P.relFloor && n < P.relN) rel = Math.max(rel, P.relFloor * (1 - n / P.relN));
        if (rel < 0.004 || !castable(c, OPTS[i])) continue;
        var ev2 = evs[i], v = value(c, ev2.ctx, false);
        fit += w[i] * v;
        var m = c.land ? (v - 48) : (v - ev2.repl + needAdj(c, ev2, n));
        if (m > 0) { m *= rel; sum += m; if (m > best) best = m; }
      }
      var fb1 = 0;
      if (P.favB && !P.v2 && !c.land && c.k) { var fv = null, fbb = -1e9; for (var o3 in bot.bias) if (o3.length === 2 && bot.bias[o3] > fbb) { fbb = bot.bias[o3]; fv = o3; } if (fv) { if (castable(c, fv)) fb1 = P.favB; else for (var q3 = 0; q3 < c.k.length; q3++) if (fv.indexOf(c.k[q3]) >= 0) { fb1 = 0.4 * P.favB; break; } } fb1 *= Math.max(0, 1 - n / P.favEnd) * (P.favIn ? Math.min(1, P.favLo + (1 - P.favLo) * n / P.favIn) : 1); }
      var sc = best + P.lam * sum / OPTS.length + P.fit * fit + fb1 + (r ? gauss(r) * P.noise : 0);
      out.push({ i: pack[j], s: sc });
    }
    return { scores: out, w: w };
  }

  // v2: señal relativa (centrada entre colores), igual para mono y pares, con tope y que pierde peso a medida que crece el pool
  function sigV2(bot, o, n) {
    var m = 0, k, cs = {}; for (k in bot.sig) m += bot.sig[k] / 5;
    for (k in bot.sig) cs[k] = bot.sig[k] - m + (bot.ln ? bot.ln[k] : 0);
    var v = 0; for (var q = 0; q < o.length; q++) v += cs[o[q]]; v /= o.length;
    v *= P.sig2 * Math.max(P.sigMin, 1 - n / P.sigN);
    return Math.max(-P.sigCap, Math.min(P.sigCap, v));
  }
  // v2: el color descuenta con tope (no multiplica el margen) y ninguna opción se da por segura antes de tiempo
  function capProbs(w, cap) {
    for (var it = 0; it < 10; it++) {
      var over = 0, freeT = 0, i;
      for (i = 0; i < w.length; i++) { if (w[i] > cap) { over += w[i] - cap; w[i] = cap; } else if (w[i] < cap) freeT += w[i]; }
      if (over < 1e-9 || freeT <= 0) break;
      for (i = 0; i < w.length; i++) if (w[i] < cap) w[i] += over * w[i] / freeT;
    }
    return w;
  }
  function scoresV2(bot, pool, pack, n, r, evs, w) {
    var cap = n < 15 ? P.pcap1 : (n < 30 ? P.pcap2 : 1);
    if (n >= 1 && cap < 1) w = capProbs(w.slice(), cap);
    var dmax = P.d0 + (P.d1 - P.d0) * Math.min(1, n / P.dN);
    var fav = null, fb = -1e9; for (var oo in bot.bias) if (oo.length === 2 && bot.bias[oo] > fb) { fb = bot.bias[oo]; fav = oo; }
    var out = [];
    for (var j = 0; j < pack.length; j++) {
      var c = CARDS[pack[j]], pc = 0, ev = 0, need = 0, bestV = -1e9, raw = 0;
      for (var i = 0; i < OPTS.length; i++) {
        if (!castable(c, OPTS[i])) continue;
        var e2 = evs[i], v = value(c, e2.ctx, false);
        raw += w[i] * v;
        v = c.land ? (v - 48) : (P.v2m ? v - e2.repl + needAdj(c, e2, n) : v + needAdj(c, e2, n));
        if (P.v2m) v = Math.max(0, v);
        pc += w[i]; ev += w[i] * v; if (v > bestV) bestV = v;
      }
      var V = pc > 1e-9 ? ev / pc : (bestV > -1e9 ? bestV : 0);
      if (c.land && !P.v2m) V = V + 40; // escala de valor (sin margen)
      var fbn = 0;
      if (P.favB && fav && !c.land && c.k) { if (castable(c, fav)) fbn = P.favB; else { for (var q2 = 0; q2 < c.k.length; q2++) if (fav.indexOf(c.k[q2]) >= 0) { fbn = 0.4 * P.favB; break; } } fbn *= Math.max(0, 1 - n / 30); }
      var sc = V * (1 - dmax * (1 - Math.min(1, pc))) + fbn + (pc > 1e-9 ? P.fit2 * Math.min(1, n / 15) * raw / pc : 0) + (r ? gauss(r) * P.noise : 0);
      out.push({ i: pack[j], s: sc });
    }
    return { scores: out, w: w };
  }
  // cuánto se pisa una opción con lo que juegan los vecinos que le pasan cartas (como un jugador que lee la mesa)
  function overlap(o, l) { if (!l) return 0; if (o === l) return 1; var sh = 0; for (var q = 0; q < o.length; q++) if (l.indexOf(o[q]) >= 0) sh++; return sh / Math.max(o.length, l.length) * 0.6; }
  function crowdPen(o, cr) { return overlap(o, cr.up1) + 0.5 * overlap(o, cr.up2) + 0.5 * overlap(o, cr.nx); }
  function leadOf(pool) { if (pool.length < 3) return null; var b = null, bs = -1e9; for (var i = 0; i < OPTS.length; i++) { var sc = evalOption(pool, OPTS[i]).S; if (sc > bs) { bs = sc; b = OPTS[i]; } } return b; }
  // Apostar a que una carta dé la vuelta: probabilidad de que vuelva (8 picks después) según tipo (mono/dorada/incolora),
  // poder y pick dentro del sobre; medida en drafts simulados (lo que un drafter aprende de experiencia, no información del draft).
  var WHEEL = [[[0.92,0.85,0.75,0.64,0.51,0.35,0.18],[0.83,0.76,0.67,0.55,0.42,0.28,0.14],[0.61,0.51,0.42,0.33,0.24,0.15,0.07],[0.31,0.25,0.2,0.16,0.12,0.08,0.04],[0.12,0.1,0.1,0.09,0.08,0.07,0.04],[0.02,0.02,0.02,0.02,0.02,0.01,0],[0,0,0,0,0,0.01,0]],[[0.99,0.98,0.97,0.92,0.84,0.71,0.46],[0.92,0.88,0.82,0.75,0.64,0.48,0.28],[0.86,0.8,0.73,0.66,0.55,0.42,0.23],[0.69,0.62,0.56,0.5,0.43,0.33,0.2],[0.5,0.46,0.42,0.39,0.36,0.3,0.21],[0.31,0.32,0.32,0.33,0.34,0.29,0.2],[0.31,0.32,0.32,0.33,0.34,0.29,0.2]],[[0.89,0.84,0.78,0.68,0.56,0.37,0.15],[0.75,0.66,0.56,0.44,0.31,0.18,0.06],[0.34,0.23,0.13,0.06,0.03,0.02,0],[0.1,0.06,0.04,0.02,0.01,0,0],[0.03,0.02,0.01,0,0,0,0],[0,0.02,0.01,0,0,0,0],[0,0.02,0.01,0,0,0,0]]];
  function wheelP(c, p) { if (c.land || p > 6) return 0; var ty = !c.k ? 2 : (c.k.length >= 2 ? 1 : 0), b = Math.max(3, Math.min(9, Math.floor(c.pw / 10))) - 3; return WHEEL[ty][b][p] || 0; }
  function wheelAdj(res, pack, n) {
    if (!P.wheel || pack.length < 9 || n < P.planStart) return res;
    var p = n % 15, sc = res.scores, i, j;
    var adj = sc.map(function (x) { var best = 0; for (j = 0; j < sc.length; j++) if (sc[j] !== x) { var v = wheelP(CARDS[sc[j].i], p) * Math.max(0, sc[j].s); if (v > best) best = v; } return x.s + P.wheel * best; });
    for (i = 0; i < sc.length; i++) sc[i] = { i: sc[i].i, s: adj[i], s0: sc[i].s };
    return res;
  }
  function botScoresN(bot, pool, pack, n, r) { var kp = PERS, kn = CURN, kb = CURBOT; PERS = bot.pers || { arch: 1, syn: 1 }; CURN = n; CURBOT = bot; try { return wheelAdj(botScores(bot, pool, pack, n, r), pack, n); } finally { PERS = kp; CURN = kn; CURBOT = kb; } }
  function botPick(bot, pool, pack, n, r) {
    var keep = PERS; PERS = bot.pers || { arch: 1, syn: 1 };
    var res; CURN = n; CURBOT = bot; try { res = wheelAdj(botScores(bot, pool, pack, n, r), pack, n); } finally { PERS = keep; CURN = null; CURBOT = null; }
    var best = res.scores[0];
    for (var j = 1; j < res.scores.length; j++) if (res.scores[j].s > best.s) best = res.scores[j];
    return best.i;
  }

  /* ---------- armado de mazo ---------- */
  var GFIX = { 'Birds of Paradise': 1, 'Fertile Ground': 1, 'Yavimaya Granger': 1, 'Rampant Growth': 1, 'Wood Elves': 1, 'Yavimaya Elder': 1, 'Fellwar Stone': 1, 'Star Compass': 1, 'Phyrexian Lens': 1 };
  var DIAMOND = { W: 'Marble Diamond', U: 'Sky Diamond', B: 'Charcoal Diamond', R: 'Fire Diamond', G: 'Moss Diamond' };

  function buildDeck(pool, o, pen, depth) {
    pen = pen || {}; depth = depth || 0;
    var ctx = context(pool, o), cand = [], i, c;
    for (i = 0; i < ctx.list.length; i++) cand.push({ c: ctx.list[i], v: value(ctx.list[i], ctx, true) });
    function applyPen() { cand.forEach(function (x) { if (pen[x.c.i]) x.v -= pen[x.c.i]; }); }
    applyPen();
    cand.sort(function (a, b) { return b.v - a.v; });
    function select(N) {
      var chosen = [], used = {}, cr = 0, h5 = 0, h6 = 0;
      var cmin = AGGRO[o] ? 13 : (CONTROL[o] ? 7 : 11);
      for (var s = 0; s < N; s++) {
        var best = null, bv = -1e9, left = N - s, force = (cmin - cr) >= left;
        for (var j = 0; j < cand.length; j++) {
          if (used[j]) continue; var x = cand[j], adj = 0;
          if (force && !x.c.cr) adj -= 30;
          if (x.c.m >= 5) adj -= 5 * Math.max(0, h5 - 3);
          if (x.c.m >= 6) adj -= 6 * Math.max(0, h6 - 1);
          if (x.v + adj > bv) { bv = x.v + adj; best = j; }
        }
        if (best === null) break;
        used[best] = 1; var b = cand[best]; chosen.push(b);
        if (b.c.cr) cr++; if (b.c.m >= 5) h5++; if (b.c.m >= 6) h6++;
      }
      return chosen;
    }
    var chosen = select(23);
    // segunda pasada: valorar con el contexto del mazo elegido, no del pool entero
    for (var pass = 0; pass < 2; pass++) {
      var ids = chosen.map(function (x) { return x.c.i; }).concat(ctx.lands.map(function (l) { return l.i; }));
      var dctx = context(ids, o), inD = {};
      ids.forEach(function (ix) { inD[ix] = 1; });
      cand.forEach(function (x) { x.v = value(x.c, dctx, !!inD[x.c.i]); });
      applyPen();
      cand.sort(function (a, b) { return b.v - a.v; });
      chosen = select(23);
    }
    if (o.length === 2) {
      var pp = {}; pp[o[0]] = 0; pp[o[1]] = 0;
      chosen.forEach(function (x) { for (var q in x.c.pips) if (pp[q] !== undefined) pp[q] += x.c.pips[q]; });
      var tp = pp[o[0]] + pp[o[1]];
      if (tp > 0) {
        cand.forEach(function (x) {
          for (var q in x.c.pips) if (pp[q] !== undefined && x.c.pips[q] >= 2) {
            var sh = pp[q] / tp, th = x.c.pips[q] >= 3 ? 0.5 : 0.4; if (sh < th) x.v -= (th - sh) * (x.c.pips[q] >= 3 ? 60 : 30) * (x.c.m <= 3 ? 1.3 : 1);
          }
        });
        cand.sort(function (a, b) { return b.v - a.v; });
        chosen = select(23);
      }
    }
    var sum = 0, accel = 0;
    chosen.forEach(function (x) { sum += x.c.m; if (x.c.tgs.ramp || x.c.tgs.rock) accel++; });
    var avg = chosen.length ? sum / chosen.length : 3;
    var L = (avg < 2.75 || accel >= 3) ? 16 : 17;
    if (L === 16) chosen = select(24);
    var N = 40 - L;
    // toque de un tercer color
    var splash = '', inMain = {};
    chosen.forEach(function (x) { inMain[x.c.i] = 1; });
    if (o.length <= 2) {
      var byCol = {};
      pool.forEach(function (ix) {
        var d = CARDS[ix]; if (d.land || castable(d, o) || d.pw < 80 || d.either) return;
        var off = ''; for (var q = 0; q < d.k.length; q++) if (o.indexOf(d.k[q]) < 0) off += d.k[q];
        if (off.length !== 1 || (d.pips[off] || 0) !== 1) return;
        (byCol[off] = byCol[off] || []).push(d);
      });
      var bestS = null;
      for (var s in byCol) {
        var fix = 0;
        pool.forEach(function (ix) {
          var d = CARDS[ix];
          if (d.lc && d.n !== 'Reflecting Pool' && d.lc.indexOf(s) >= 0 && (d.lc.length === 5 || any(d.lc, o))) fix++;
          else if ((GFIX[d.n] && inMain[ix]) || d.n === DIAMOND[s]) fix++;
        });
        var cards = byCol[s].sort(function (a, b) { return b.pw - a.pw; }).slice(0, 2);
        // toque: hacen falta splN cartas fuertes (la segunda con poder >= spl2), no una sola
        if (P.splN && (cards.length < P.splN || cards[P.splN - 1].pw < P.spl2)) continue;
        if (fix >= 2) {
          var gain = cards.reduce(function (a, d) { return a + d.pw; }, 0);
          if (!bestS || gain > bestS.gain) bestS = { s: s, cards: cards, gain: gain, fix: fix };
        }
      }
      if (bestS && chosen.length === N) {
        var trial = chosen.slice(), put = 0;
        bestS.cards.forEach(function (d) {
          var worst = trial.length - 1;
          for (var j = 0; j < trial.length; j++) if (trial[j].v < trial[worst].v) worst = j;
          if (d.pw - 9 > trial[worst].v) { trial[worst] = { c: d, v: d.pw - 9 }; put++; }
        });
        if (put > 0 && put >= (P.splN || 1)) { chosen = trial; splash = bestS.s; }
      }
    }
    var colors = o + splash, main = chosen.map(function (x) { return x.c.i; });
    // tierras no básicas
    var nb = [], nColorless = 0, crCount = 0, t = {};
    chosen.forEach(function (x) { if (x.c.cr) crCount++; for (var g in x.c.tgs) t[g] = (t[g] || 0) + 1; });
    pool.forEach(function (ix) {
      var d = CARDS[ix]; if (!d.land) return;
      if (d.lc) {
        if (d.lc.length === 5) { if (colors.length >= 2) nb.push(ix); }
        else if (within(d.lc, colors) && (colors.length >= 2)) nb.push(ix);
        return;
      }
      if (!within(d.k, o)) return;
      if (d.n === 'Wasteland') return;
      if (d.n === 'Cephalid Coliseum' && !((t.mad || 0) >= 2)) return;
      if (d.n === "Volrath's Stronghold" && crCount < 9) return;
      if (d.n === 'Quicksand' && AGGRO[o]) return;
      var colorless = (!d.k || d.n === "Volrath's Stronghold");
      if (colorless) { if (nColorless >= (o.length === 1 ? 3 : 1)) return; nColorless++; }
      nb.push(ix);
    });
    nb.sort(function (a, b) { return CARDS[b].pw - CARDS[a].pw; });
    if (nb.length > 7) nb = nb.slice(0, 7);
    var basics = splitBasics(main, nb, colors, L - nb.length, splash);
    // revisar fuentes: un color con varios costos dobles necesita 8 fuentes, con triples 9; si no alcanza, sacar esas cartas y rearmar
    if (depth < 2) {
      var srcs = {}, need = {}, bad = false;
      for (var qc = 0; qc < colors.length; qc++) srcs[colors[qc]] = basics[colors[qc]] || 0;
      nb.forEach(function (ix) { var cs = landSrc(CARDS[ix]); for (var q = 0; q < cs.length; q++) if (srcs[cs[q]] !== undefined) srcs[cs[q]]++; });
      var dblN = {};
      chosen.forEach(function (x) { for (var q in x.c.pips) if (x.c.pips[q] >= 2) dblN[q] = (dblN[q] || 0) + 1; });
      chosen.forEach(function (x) {
        for (var q in x.c.pips) {
          if (srcs[q] === undefined || q === splash) continue;
          var pq = x.c.pips[q];
          if ((pq >= 3 && srcs[q] < 9) || (pq === 2 && dblN[q] >= 2 && srcs[q] < 8)) { pen[x.c.i] = (pen[x.c.i] || 0) + (pq >= 3 ? 25 : 12); bad = true; }
        }
      });
      if (bad) return buildDeck(pool, o, pen, depth + 1);
    }
    // barridos simétricos fuera de mazos con muchas criaturas propias (también después de rearmar por fuentes: antes en la 3.ª vuelta se colaba Wrath)
    if (depth < 4) {
      var crN = 0, swBad = false; chosen.forEach(function (x) { if (x.c.cr || x.c.tgs.tok) crN++; });
      if (P.swCr && crN >= P.swCr) chosen.forEach(function (x) { var g = x.c.tgs; if (g.sweep && !g.windsaura && !(P.swSmall && g.small) && !(depth >= 2 && SWFLEX[x.c.n])) { pen[x.c.i] = (pen[x.c.i] || 0) + 30 * (SWFLEX[x.c.n] ? P.swFlex : 1); swBad = true; } });
      if (swBad) return buildDeck(pool, o, pen, depth + 1);
    }
    var score = 0;
    chosen.forEach(function (x) { score += Math.max(0, x.v - 40); });
    nb.forEach(function (ix) { score += 0.5 * Math.max(0, CARDS[ix].pw - 48); });
    if (o.length === 2) { var nd = 0; nb.forEach(function (ix) { if (CARDS[ix].lc) nd++; }); score -= 12 - 3 * Math.min(3, nd); }
    if (chosen.length < N) score -= 40 * (N - chosen.length);
    var usedSet = {}; main.forEach(function (ix) { usedSet[ix] = 1; }); nb.forEach(function (ix) { usedSet[ix] = 1; });
    var side = pool.filter(function (ix) { return !usedSet[ix]; });
    return { o: o, splash: splash, main: main, lands: nb, basics: basics, side: side, score: score, short: N - chosen.length, label: label(o, splash, t) };
  }


  // nombre corto para guardar y descargar: colores + arquetipo (p. ej. "UG Madness", "Mono Red", "GW Auras (splash R)")
  var ENCOL = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
  var ARCHN = { WU: 'Flyers', UB: 'Control', BR: 'Sacrifice', RG: 'Ramp', GW: 'Auras', WB: 'Tokens', UR: 'Tempo', BG: 'Rock', RW: 'Weenie', UG: 'Madness', W: 'Weenie', U: 'Control', B: '', R: 'Aggro', G: 'Ramp' };
  // tríos: fragmentos (Alara) y cuñas (Khans)
  var TRIN = { WUG: 'Bant', WUB: 'Esper', UBR: 'Grixis', BRG: 'Jund', WRG: 'Naya', WBG: 'Abzan', WUR: 'Jeskai', UBG: 'Sultai', WBR: 'Mardu', URG: 'Temur' };
  function shortName(main, basics) {
    basics = basics || {};
    var cnt = {}, t = {}, n = 0;
    main.forEach(function (ix) {
      var d = CARDS[ix]; if (!d || d.land) return; n++;
      for (var g in d.tgs) t[g] = (t[g] || 0) + 1;
      if (d.either) return; for (var q in d.pips) cnt[q] = (cnt[q] || 0) + 1;
    });
    if (!n) return '';
    var cols = 'WUBRG'.split('').filter(function (k) { return cnt[k]; }).sort(function (a, b) { return cnt[b] - cnt[a]; });
    if (!cols.length) return 'Artifacts';
    var main2 = cols.filter(function (k, i) { return i < 2 && (i === 0 || cnt[k] >= 4 || (cnt[k] >= 2 && (basics[k] || 0) >= 5)); });
    if (!main2.length) main2 = [cols[0]];
    // tercer color de verdad (no toque): 4+ cartas, o 3 con 4+ básicas
    var third = main2.length === 2 && cols[2] && (cnt[cols[2]] >= 4 || (cnt[cols[2]] >= 3 && (basics[cols[2]] || 0) >= 4)) ? cols[2] : '';
    var spl = cols.filter(function (k) { return main2.indexOf(k) < 0 && k !== third; });
    var o = main2.join(''); if (o.length === 2 && !OPTNAME[o]) o = o[1] + o[0];
    if (third) {
      var key = 'WUBRG'.split('').filter(function (k) { return o.indexOf(k) >= 0 || k === third; }).join('');
      var ctl3 = (t.ctr || 0) + (t.draw || 0) + (t.sweep || 0), agg3 = (t.weenie || 0) + (t.anthem || 0);
      var st3 = ctl3 >= 6 && ctl3 > agg3 + 1 ? 'Control' : agg3 >= 5 && agg3 > ctl3 + 1 ? 'Aggro' : 'Midrange';
      if ((t.wf || 0) >= 1 && (t.rock || 0) >= 3 && key.indexOf('R') >= 0) st3 = 'Wildfire';
      return TRIN[key] + ' ' + st3 + (spl.length ? ' (splash ' + spl.join('') + ')' : '');
    }
    var ctl = (t.ctr || 0) + (t.draw || 0) + (t.sweep || 0), agg = (t.weenie || 0) + (t.anthem || 0);
    var style = ctl >= 6 && ctl > agg + 1 ? 'Control' : agg >= 5 && agg > ctl + 1 ? 'Aggro' : 'Midrange';
    var nd = NEED[o], arch = (nd && (t[nd[0]] || 0) >= nd[1]) ? ARCHN[o] : (o.length === 1 && !nd ? ARCHN[o] : style);
    if (o === 'UB' && (t.disc || 0) >= 3) arch = 'Control';
    if (o === 'BG' && (t.stax || 0) < 2) arch = 'Rock';
    if (o === 'BR' && (t.tok || 0) + (t.rec || 0) < 3) arch = style;
    if (o === 'R' && arch === 'Midrange') arch = '';
    if (o === 'B' && !arch && style !== 'Midrange') arch = style;
    if ((t.wf || 0) >= 1 && (t.rock || 0) >= 3 && o.indexOf('R') >= 0) arch = 'Wildfire';
    else if ((t.stax || 0) >= 2 && ((t.tok || 0) + (t.rec || 0)) >= 3 && o.indexOf('B') >= 0) arch = 'Stax';
    else if (o === 'UR' && (t.ping || 0) >= 1 && (t.untap || 0) >= 1) arch = 'Pingers';
    else if (o === 'UG' && (t.mad || 0) < 3 && (t.out || 0) >= 3) arch = 'Graveyard';
    else if (o === 'UG' && arch === 'Madness' && !madOk(t)) arch = (t.out || 0) >= 3 ? 'Graveyard' : style;
    var s = (o.length === 1 ? 'Mono ' + ENCOL[o] : (o === 'UG' ? 'GU' : o)) + (arch ? ' ' + arch : ''); // orden WUBRG: verde-azul se escribe GU
    if (spl.length) s += ' (splash ' + spl.join('') + ')';
    return s;
  }

  function splitBasics(main, nb, colors, nBasics, splash) {
    var pips = {}, dbl = {}, tri = {}, src = {}, res = {}, one = {}, k;
    for (k = 0; k < colors.length; k++) { pips[colors[k]] = 0; dbl[colors[k]] = 0; src[colors[k]] = 0; res[colors[k]] = 0; }
    main.forEach(function (ix) {
      var d = CARDS[ix];
      if (d.either) { for (var q = 0; q < d.k.length; q++) if (pips[d.k[q]] !== undefined) pips[d.k[q]] += 0.5; return; }
      for (var p in d.pips) if (pips[p] !== undefined) { if (d.cr && d.m === 1) one[p] = (one[p] || 0) + 1; pips[p] += d.pips[p] * (d.m <= 2 ? 1.3 : 1); if (d.pips[p] >= 2) dbl[p] += (d.m <= 3 ? 1.5 : 1); if (d.pips[p] >= 3) tri[p] = 1; }
    });
    nb.forEach(function (ix) { var cs = landSrc(CARDS[ix]); for (var q = 0; q < cs.length; q++) if (src[cs[q]] !== undefined) src[cs[q]]++; });
    if (nBasics <= 0) return res;
    var ncard = {}; main.forEach(function (ix) { var d = CARDS[ix]; if (d.land || !d.k) return; for (var q = 0; q < d.k.length; q++) ncard[d.k[q]] = (ncard[d.k[q]] || 0) + 1; });
    function thin(k) { return P.deckFix && colors.length > 1 && (ncard[k] || 0) <= 2; }
    var tot = 0; for (k in pips) tot += pips[k];
    if (tot === 0) { res[colors[0]] = nBasics; return res; }
    var L = nBasics + nb.length, target = {};
    for (k in pips) {
      var mn = (k === splash || thin(k)) ? 4 : tri[k] ? 9 : (dbl[k] >= 2 ? 8 : (dbl[k] > 0 ? 7 : (pips[k] > 0 ? 6 : 0)));
      if (k !== splash && one[k] && mn < P.oneSrc) mn = P.oneSrc; // criaturas de 1 maná: hay que tener el color en el turno 1
      if (colors.length === 1) mn = L;
      target[k] = Math.max(mn, L * pips[k] / tot);
    }
    // primero cubrir los mínimos de cada color, después repartir el resto según la proporción
    var mins = {};
    for (k in pips) mins[k] = (k === splash || thin(k)) ? 4 : tri[k] ? 9 : (dbl[k] >= 2 ? 8 : (dbl[k] > 0 ? 7 : (pips[k] > 0 ? 6 : 0)));
    var left = nBasics;
    if (colors.length > 1) while (left > 0) {
      var bk = null, bg = 0;
      for (k in mins) { var gap = mins[k] - src[k] - res[k]; if (gap > bg) { bg = gap; bk = k; } }
      if (!bk) break; res[bk]++; left--;
    }
    for (var n = 0; n < left; n++) {
      var best = null, bd = -1e9;
      for (k in target) { var def = (target[k] - src[k] - res[k]) / Math.max(1, target[k]); if (def > bd) { bd = def; best = k; } }
      res[best]++;
    }
    return res;
  }

  // el nombre sale de lo que el mazo juega de verdad
  var NEED = { WU: ['fly', 4], UB: ['disc', 3], BR: ['sac', 2], RG: ['ramp', 2], GW: ['aura', 4], WB: ['tok', 3], UR: ['burn', 3], BG: null, RW: ['weenie', 5], UG: ['mad', 3], W: ['weenie', 6], U: ['ctr', 3], B: null, R: ['burn', 3], G: ['ramp', 3] };
  var PLAIN = { WU: 'Blanco/azul: control', UB: 'Azul/negro: control', BR: 'Negro/rojo: remoción y criaturas', RG: 'Rojo/verde: criaturas y daño directo',
    GW: 'Verde/blanco: criaturas grandes', WB: 'Blanco/negro: criaturas y remoción', UR: 'Azul/rojo: tempo', RW: 'Rojo/blanco: criaturas',
    UG: 'Verde/azul: criaturas y contrahechizos', W: 'Mono blanco', U: 'Mono azul: robo y criaturas', R: 'Mono rojo: criaturas', G: 'Mono verde: criaturas grandes' };
  function label(o, splash, t) {
    var s = OPTNAME[o], nd = NEED[o], head = OPTNAME[o].split(':')[0];
    var ctl = (t.ctr || 0) + (t.draw || 0) + (t.sweep || 0), agg = (t.weenie || 0) + (t.anthem || 0);
    var style = (t.disc || 0) >= 3 && ctl >= 4 && agg < ctl ? 'control con descarte' : ctl >= 6 && ctl > agg + 1 ? 'control' : agg >= 5 && agg > ctl + 1 ? 'agresivo' : null;
    if (nd && (t[nd[0]] || 0) < nd[1]) s = style ? head + ': ' + style : PLAIN[o];
    else if (style && style.indexOf('control') === 0 && (o === 'WB' || o === 'RW' || o === 'RG' || o === 'GW')) s = head + ': ' + style;
    else if (style === 'agresivo' && (o === 'WU' || o === 'UB' || o === 'U')) s = head + ': agresivo';
    if (o === 'BR' && (t.tok || 0) + (t.rec || 0) < 3) s = PLAIN.BR;
    if (o === 'UR' && (t.ctr || 0) < 2 && (t.burn || 0) >= 3 && ctl < 6) s = 'Azul/rojo: daño directo y voladoras';
    if ((t.wf || 0) >= 1 && (t.rock || 0) >= 3 && o.indexOf('R') >= 0) s = (o.length === 1 ? 'Mono rojo' : s.split(':')[0]) + ': Wildfire con piedras';
    else if ((t.stax || 0) >= 2 && ((t.tok || 0) + (t.rec || 0)) >= 3 && o.indexOf('B') >= 0) s = (o.length === 1 ? 'Mono negro' : s.split(':')[0]) + ': stax con fichas';
    else if (o === 'UR' && (t.ping || 0) >= 1 && (t.untap || 0) >= 1) s = 'Azul/rojo: auras de daño';
    else if (o === 'UG' && (t.mad || 0) < 3 && (t.out || 0) >= 3) s = 'Verde/azul: descarte y cementerio';
    else if (o === 'UG' && s === OPTNAME.UG && !madOk(t)) s = (t.out || 0) >= 3 ? 'Verde/azul: descarte y cementerio' : (style ? head + ': ' + style : PLAIN.UG);
    if (splash) s += ' (toque ' + COLNAME[splash] + ')';
    return s;
  }

  function bestDeck(pool, pers) {
    var keep = PERS; PERS = pers || { arch: 1, syn: 1 };
    try { return bestDeck0(pool); } finally { PERS = keep; }
  }
  // puntaje de un mazo ya armado, con las sinergias y el plan contados sobre las cartas del mazo (no sobre todo el pool)
  function rescore(d, o, planOn) {
    var keep = NOPLAN; NOPLAN = !planOn;
    try {
      var ctx = context(d.main, o), sc = 0;
      d.main.forEach(function (ix) { var c = CARDS[ix]; if (!c.land) sc += Math.max(0, value(c, ctx, true) - 40); });
      (d.lands || []).forEach(function (ix) { sc += 0.5 * Math.max(0, CARDS[ix].pw - 48); });
      if (o.length === 2) { var nd = 0; (d.lands || []).forEach(function (ix) { if (CARDS[ix].lc) nd++; }); sc -= 12 - 3 * Math.min(3, nd); }
      sc -= 40 * (d.short || 0);
      if (o.length === 2) { var nc = {}; d.main.forEach(function (ix) { var c = CARDS[ix]; if (!c.land && c.k) for (var q = 0; q < c.k.length; q++) nc[c.k[q]] = (nc[c.k[q]] || 0) + 1; }); for (var q2 = 0; q2 < 2; q2++) if ((nc[o[q2]] || 0) <= 2) sc -= P.thinPen; }
      return sc;
    } finally { NOPLAN = keep; }
  }
  function bestDeck0(pool) {
    var best = null;
    for (var i = 0; i < OPTS.length; i++) {
      var o = OPTS[i], d;
      if (!P.deckFix) { d = buildDeck(pool, o); }
      else {
        // el plan (Wildfire) es una decisión del armado: se arma con y sin plan y se compara contando solo lo que entra al mazo
        var keep = NOPLAN; NOPLAN = true; try { d = buildDeck(pool, o); } finally { NOPLAN = keep; }
        d.score = rescore(d, o, false);
        if (P.planW && o.indexOf('R') >= 0 && context(pool, o).t.wf) {
          var d2 = buildDeck(pool, o), c2 = context(d2.main, o); d2.score = rescore(d2, o, false) + P.planDeckB * wfCm(c2);
          // Wildfire entra solo si el mazo de verdad es de Wildfire (piedras), no como carta suelta en un mazo de criaturas
          if (d2.score > d.score && (!P.wfRockMin || (c2.t.rock || 0) >= P.wfRockMin)) d = d2;
        }
      }
      if (!best || d.score > best.score) best = d;
    }
    return best;
  }

  /* ---------- el draft ---------- */
  function newDraft(seed, opt) {
    opt = opt || {};
    var seats = opt.seats || 8, size = opt.size || 15, rounds = opt.rounds || 3;
    var r = rng32(hash(seed, 1)), ids = CARDS.map(function (c, i) { return i; });
    for (var i = ids.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var x = ids[i]; ids[i] = ids[j]; ids[j] = x; }
    var packs = [];
    for (var p = 0; p < seats * rounds; p++) packs.push(ids.slice(p * size, (p + 1) * size));
    var st = { v: VERSION, seed: seed, seats: seats, size: size, rounds: rounds, all: packs, round: 0, pick: 0, cur: [], pools: [], bots: [], log: [], done: false, human: opt.human === undefined ? 0 : opt.human, humans: opt.humans || null };
    // cada bot llega con un arquetipo favorito distinto (como un grupo donde cada uno tiene su mazo preferido); no sabe nada de los demás
    var pairs = OPTS.filter(function (o) { return o.length === 2; }), rp = rng32(hash(seed, 4242));
    for (var pi = pairs.length - 1; pi > 0; pi--) { var pj = Math.floor(rp() * (pi + 1)); var pt = pairs[pi]; pairs[pi] = pairs[pj]; pairs[pj] = pt; }
    for (var s = 0; s < seats; s++) {
      st.pools.push([]); var nbt = newBot(seed, s);
      // personalidades: algunos bots juegan good stuff (sin favorito, arquetipo y sinergias con poco peso)
      var gsSeats = P.gs || 0, gsr = rng32(hash(seed, 5151, s));
      nbt.pers = { arch: 1, syn: 1, tipo: 'arquetipo' };
      if (s !== st.human && gsr() < gsSeats / 7) nbt.pers = { arch: P.gsArch, syn: P.gsSyn, tipo: 'good stuff' };
      if (P.pref) { var fav = pairs[s % pairs.length]; nbt.pb = {}; OPTS.forEach(function (o) { var pv = P.pref * overlap(o, fav) * (o === fav ? 1 : 1 / 0.6 * 0.4); nbt.pb[o] = pv; nbt.bias[o] += pv; }); }
      st.bots.push(nbt); st.cur.push(packs[s].slice());
    }
    return st;
  }

  // avanza un pick. humanPick: índice de carta del asiento st.human, o un objeto {asiento: carta}
  // para varios humanos (st.humans). Los asientos que no son humanos los juega un bot.
  // El estado st es JSON puro: se puede guardar, enviar a otros jugadores o retomar.
  function isHuman(st, s) { return st.humans ? st.humans.indexOf(s) >= 0 : s === st.human; }
  function step(st, humanPick) {
    var hp = (humanPick !== null && typeof humanPick === 'object') ? humanPick : null;
    if (st.done) return;
    var n = st.round * st.size + st.pick, picks = [], before = st.cur.map(function (p) { return p.slice(); });
    if (P.crowd) {
      var lead = [], dir0 = (st.round % 2 === 0) ? 1 : -1, S8 = st.seats;
      for (var ls = 0; ls < S8; ls++) lead.push(isHuman(st, ls) ? leadOf(st.pools[ls]) : (st.bots[ls].lead || null));
      for (ls = 0; ls < S8; ls++) if (!isHuman(st, ls)) st.bots[ls].crowd = { up1: lead[(ls - dir0 + 2 * S8) % S8], up2: lead[(ls - 2 * dir0 + 2 * S8) % S8], nx: lead[(ls + dir0 + S8) % S8] };
    }
    for (var s = 0; s < st.seats; s++) {
      var pack = st.cur[s], pk;
      if (isHuman(st, s)) { pk = hp ? hp[s] : humanPick; if (pack.indexOf(pk) < 0) throw new Error('carta fuera del sobre'); }
      else {
        observe(st.bots[s], pack, st.pick, st.round);
        pk = botPick(st.bots[s], st.pools[s], pack, n, rng32(hash(st.seed, 99, st.round, st.pick, s)));
      }
      picks.push(pk);
    }
    for (s = 0; s < st.seats; s++) { st.cur[s].splice(st.cur[s].indexOf(picks[s]), 1); st.pools[s].push(picks[s]); }
    st.log.push({ r: st.round, p: st.pick, packs: before, picks: picks });
    st.pick++;
    if (st.pick === st.size) {
      st.round++; st.pick = 0;
      if (st.round === st.rounds) { st.done = true; st.cur = []; return; }
      st.cur = []; for (s = 0; s < st.seats; s++) st.cur.push(st.all[st.round * st.seats + s].slice());
    } else {
      var nx = [], dir = (st.round % 2 === 0) ? 1 : -1; // sobres 1 y 3 a la izquierda, sobre 2 a la derecha
      for (s = 0; s < st.seats; s++) nx[(s + dir + st.seats) % st.seats] = st.cur[s];
      st.cur = nx;
    }
  }

  function suggest(st) { // sugerencia para el asiento humano, como si fuera un bot sin ruido
    var n = st.round * st.size + st.pick, bot = { bias: {}, sig: { W: 0, U: 0, B: 0, R: 0, G: 0 } };
    OPTS.forEach(function (o) { bot.bias[o] = 0; });
    return botScores(bot, st.pools[st.human], st.cur[st.human], n, null);
  }

  var api = { obsOf: obsOf, COLADJ: COLADJ, OPTADJ: OPTADJ, VERSION: VERSION, CARDS: CARDS, OPTS: OPTS, OPTNAME: OPTNAME, BASIC: BASIC, COLNAME: COLNAME, P: P, byName: byName,
    castable: castable, context: context, value: value, evalOption: evalOption, botScores: botScores, botScoresN: botScoresN, botPick: botPick,
    buildDeck: buildDeck, bestDeck: bestDeck, rescore: rescore, shortName: shortName, landSrc: landSrc, setNoPlan: function (v) { NOPLAN = v; }, newDraft: newDraft, step: step, suggest: suggest, newBot: newBot, observe: observe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : this);
