'use strict';
/* Erzhammer – Konfiguration, Karte, Spielstand */
(function () {
  var G = window.G = {};

  // ---------- Balancing ----------
  var C = G.CFG = {
    VIEW_W: 420,
    START_MONEY: 400,
    SAVE_KEY: 'erzhammer.save.v1',
    ITEMS: ['Erz', 'Barren', 'Zahnräder', 'Motoren', 'Traktoren'],
    MILL: {
      START_HAMMERS: 2,
      BELT_START: -50, BELT_END: 392,
      BELT_SPEED: 42, PERIOD: 1.5,
      GAPS: [150, 125, 105],
      HAMMER_X0: 62, HAMMER_DX: 56,
      BOULDER_HP: 6, HEAD_HALF: 17
    },
    YARD_CAPS: [400, 700, 1100, 1600],
    PILE_SLOTS: 200,
    BRIDGE_LIMITS: [10, 30],
    PLAYER_SPEED: 170,
    CAPS: [40, 60, 80, 110, 150, 200],
    PICK_ORE: 6, PICK_RATE: 14, DROP_RATE: 16, LIMIT_PAUSE: 0.9,
    HOPPER_CAP: 80, OUT_CAP: 96,
    STAGES: [
      {
        name: 'Schmelzofen', need: 1, rates: [1.6, 2.6, 4, 6.5, 10, 16],
        speedCosts: [200, 450, 900, 2000, 5000], buildCost: 0,
        beltCosts: [150, 400, 1000, 2500],
        price: 7, orders: [30, 50, 60, 80, 100, 120, 150], orderCap: 500, patience: 2.2
      },
      {
        name: 'Zahnradpresse', need: 2, rates: [0.8, 1.3, 2, 3.2, 5, 8],
        speedCosts: [600, 1400, 3000, 6500, 15000], buildCost: 600,
        beltCosts: [900, 1200, 3000, 7000],
        price: 22, orders: [20, 30, 40, 50, 60, 80], orderCap: 300, patience: 5
      },
      {
        name: 'Motorenwerk', need: 2, rates: [0.4, 0.65, 1, 1.6, 2.5, 4],
        speedCosts: [1600, 3600, 8000, 18000, 40000], buildCost: 4000,
        beltCosts: [4500, 5000, 12000, 28000],
        price: 70, orders: [10, 15, 20, 30, 40], orderCap: 150, patience: 10
      },
      {
        name: 'Traktorenwerk', need: 2, rates: [0.2, 0.33, 0.5, 0.8, 1.25, 2],
        speedCosts: [4000, 8000, 16000, 30000, 55000], buildCost: 12000,
        beltCosts: [9000, 11000, 22000, 40000],
        price: 220, orders: [5, 8, 10, 15, 20], orderCap: 75, patience: 20
      }
    ],
    BELT_RATES: [0, 3, 6, 10, 16],
    AREA_COSTS: [300, 2500, 10000],
    HELPER_COSTS: [400, 1000, 2500, 6000],
    HELPER_CAPS: [20, 30, 45, 60],
    HELPER_SPEED: 120,
    TIP: 0.25
  };

  // ---------- Hammerwerk-Ausbauten (Karten) ----------
  // Abwesenheit: so viele Stunden arbeitet die Mine höchstens weiter (Laden: Nachtschicht)
  C.OFFLINE_H = [2, 4, 6, 8];
  // ... und mit diesem Anteil der normalen Leistung (sonst wäre Wegbleiben lohnender als Spielen)
  C.OFFLINE_EFF = 0.1;
  // Kostenkurve: Käufe bis 300 kosten wie angegeben, teurere werden zunehmend gestreckt (längere Mine)
  C.STRETCH = 1500;
  // Jede weitere Mine: Kosten ×6, Warenpreise ×4 – sie dauert also länger als die vorige
  C.MINE_COST = 6;
  C.MINE_PRICE = 4;
  // Zahl der Verarbeitungsstufen (Maschinen); Waren gibt es eine mehr (Rohstoff + je ein Erzeugnis)
  C.NS = C.STAGES.length;

  // ---------- Minen ----------
  // Reihenfolge der Minen; nach der letzten geht es mit der ersten in tieferer Lage weiter (II, III, ...).
  G.PAL = {
    plat: '#efd5a2', rough: '#e2c08c', cliff: '#bb8450', water: '#41b3c2', yard: '#d9b780', yardB: '#b8905c',
    road: '#8c8580', roadL: '#efe6d2', mesa: '#d2a366', mesaF: '#ad7743', sky: '#e9cc98'
  };
  var SLATE = [{ h: 205, s: 0.42, l: 0.97 }], VEIN = [{ from: [8, 48], minS: 0.5, h: 268 }];
  var EARTH = [{ h: -10, s: 0.95, l: 0.78 }], STONE = [{ h: 60, s: 0.3, l: 0.92 }], MALACHITE = [{ from: [8, 48], minS: 0.5, h: 135 }];
  G.MINES = [
    {
      id: 'erz', name: 'Erzmine', rawThe: 'das Erz',
      items: ['Erz', 'Barren', 'Zahnräder', 'Motoren', 'Traktoren'],
      itemsDat: ['Erz', 'Barren', 'Zahnrädern', 'Motoren', 'Traktoren'],
      machines: ['Schmelzofen', 'Zahnradpresse', 'Motorenwerk', 'Traktorenwerk'],
      models: ['ore', 'ingot', 'gear', 'motor', 'tractor']
    },
    {
      id: 'kristall', name: 'Kristallmine', rawThe: 'die Kristalle',
      items: ['Kristalle', 'Edelsteine', 'Ringe', 'Kronen', 'Schatztruhen'],
      itemsDat: ['Kristallen', 'Edelsteinen', 'Ringen', 'Kronen', 'Schatztruhen'],
      machines: ['Schleiferei', 'Goldschmiede', 'Kronenwerkstatt', 'Schatzkammer'],
      models: ['crystal', 'gem', 'ring', 'crown', 'chest'],
      pal: {
        plat: '#d9dcef', rough: '#c3c7df', cliff: '#7f87a8', water: '#3fd3c6', yard: '#bcc1dc', yardB: '#8d93b5',
        mesa: '#b1b6d3', mesaF: '#8a90b0', sky: '#cdd1e8'
      },
      // Umfärben der Blender-Modelle: Farbton verschieben (h in Grad), Sättigung/Helligkeit anpassen
      recolor: {
        kiln: [{ from: [0, 45], h: 252, s: 0.85 }], press: [{ from: [185, 235], h: -38 }], engine: [{ from: [95, 175], h: -92 }],
        assembly: [{ from: [20, 60], minS: 0.3, h: -72, s: 0.8 }],
        cliff_a: SLATE, cliff_b: SLATE, rock_a: SLATE, rock_b: SLATE, rock_c: SLATE, pebbles: SLATE, grass: [{ h: 125, s: 0.55 }],
        boulder0: VEIN, boulder1: VEIN, boulder2: VEIN, boulder3: VEIN, mill_feeder: VEIN
      },
      decor: { cactus_a: 'crystal_a', cactus_b: 'crystal_b' },
      mach: [
        { top: '#8b78d0', dark: '#4b3a8a', lamp: '#e0b0ff' },
        { top: '#7fb9bf', dark: '#2f6f78', lamp: '#8bfff0' },
        { top: '#c9a94e', dark: '#8a6a1c', lamp: '#ffe27a' },
        { top: '#d0789a', dark: '#8a3a5c', lamp: '#ffb0d0' }
      ]
    },
    {
      id: 'dschungel', name: 'Dschungelmine', rawThe: 'das Kupfererz',
      items: ['Kupfererz', 'Drahtrollen', 'Platinen', 'Radios', 'Roboter'],
      itemsDat: ['Kupfererz', 'Drahtrollen', 'Platinen', 'Radios', 'Robotern'],
      machines: ['Drahtzieherei', 'Platinenwerk', 'Radiowerk', 'Roboterfabrik'],
      models: ['ore', 'spool', 'board', 'radio', 'robot'],
      pal: {
        plat: '#a9d184', rough: '#8fc06c', cliff: '#8a5a3c', water: '#3aa3e0', yard: '#d2bd93', yardB: '#a48a5e',
        mesa: '#9ac777', mesaF: '#7d5236', sky: '#bfe0b4'
      },
      recolor: {
        kiln: [{ from: [0, 45], h: 200, s: 0.8 }], press: [{ from: [185, 235], h: -165, s: 1.15 }], engine: [{ from: [95, 175], h: 140, s: 0.9 }],
        assembly: [{ from: [20, 60], minS: 0.3, h: -38, s: 1.05 }],
        cliff_a: EARTH, cliff_b: EARTH, rock_a: STONE, rock_b: STONE, rock_c: STONE, pebbles: STONE, grass: [{ h: 62, s: 1.2, l: 0.72 }],
        ore: MALACHITE, boulder0: MALACHITE, boulder1: MALACHITE, boulder2: MALACHITE, boulder3: MALACHITE, mill_feeder: MALACHITE
      },
      decor: { cactus_a: 'palm_a', cactus_b: 'palm_b' },
      mach: [
        { top: '#6f95d8', dark: '#35548f', lamp: '#9fd0ff' },
        { top: '#e0c04a', dark: '#8f741a', lamp: '#fff08a' },
        { top: '#a57fd0', dark: '#5f3f8f', lamp: '#e0b0ff' },
        { top: '#d96a5a', dark: '#8f3328', lamp: '#ffb0a0' }
      ]
    }
  ];
  var ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'], mineCache = null;
  G.mineAt = function (k) {
    var def = G.MINES[k % G.MINES.length], round = Math.floor(k / G.MINES.length);
    return { k: k, def: def, name: def.name + (round < ROMAN.length ? ROMAN[round] : ' ' + (round + 1)), cost: Math.pow(C.MINE_COST, k), price: Math.pow(C.MINE_PRICE, k) };
  };
  G.mine = function () {
    var k = G.S ? G.S.stars : 0;
    if (!mineCache || mineCache.k !== k) mineCache = G.mineAt(k);
    return mineCache;
  };
  G.pal = function () {
    var out = {}, k, own = G.mine().def.pal || {};
    for (k in G.PAL) out[k] = own[k] || G.PAL[k];
    return out;
  };
  // Namen der laufenden Mine in die Spielregeln eintragen (vor dem Aufbau der Welt aufrufen)
  G.applyMine = function () {
    var def = G.mine().def;
    C.ITEMS = def.items;
    for (var i = 0; i < C.NS; i++) C.STAGES[i].name = def.machines[i];
  };
  // tatsächlicher Preis eines Kaufs: Grundpreis, gestreckt und mit dem Faktor der Mine, auf zwei Stellen gerundet
  G.cost = function (base, plain) {
    if (base === null || base === undefined) return null;
    var c = base * (plain ? 1 : Math.pow(1 + Math.max(0, base - 300) / C.STRETCH, 0.75)) * G.mine().cost;
    var mag = Math.pow(10, Math.max(1, Math.floor(Math.log(c) / Math.LN10 + 1e-9) - 1));
    return Math.round(c / mag) * mag;
  };

  G.MILLUP = [
    {
      id: 'hammers', name: 'Hammer +', costs: [100, 100, 250, 600],
      info: function (l) { return (C.MILL.START_HAMMERS + l) + ' Hämmer'; }
    },
    {
      id: 'speed', name: 'Tempo', costs: [100, 100, 150, 250, 400, 650, 1000, 1500],
      info: function (l) { return '×' + (1 + 0.25 * l).toFixed(2).replace('.', ','); }
    },
    {
      id: 'power', name: 'Schlagkraft', costs: [300, 1500],
      info: function (l) { return 'Stärke ' + (l + 1); }
    },
    {
      id: 'grade', name: 'Ausbeute', costs: [500, 2500],
      info: function (l) { return (2 + l) + ' kg/Schlag'; }
    },
    {
      id: 'density', name: 'Mehr Brocken', costs: [600, 3000],
      info: function (l) { return '+' + Math.round((150 / C.MILL.GAPS[l] - 1) * 100) + ' %'; }
    },
    {
      id: 'yard', name: 'Lager', costs: [200, 600, 1800],
      info: function (l) { return C.YARD_CAPS[l] + ' kg'; }
    }
  ];

  // ---------- Laden ----------
  G.SHOP = [
    { sec: 'Arbeiter' },
    {
      id: 'shoes', icon: '👟', name: 'Laufschuhe', costs: [150, 400, 900, 2000, 4500],
      info: function (l) { return 'Lauftempo +' + (l * 12) + ' %'; }
    },
    {
      id: 'pack', icon: '🎒', name: 'Tragegestell', costs: [200, 500, 1200, 3000, 7000],
      info: function (l) { return 'Tragkraft ' + C.CAPS[l] + ' kg'; }
    },
    {
      id: 'hands', icon: '🧤', name: 'Flinke Hände', costs: [250, 700, 1800],
      info: function (l) { return 'Auf- und Abladen +' + (l * 30) + ' %'; }
    },
    { sec: 'Handel' },
    {
      id: 'price', icon: '🤝', name: 'Verhandlungsgeschick',
      costs: [300, 600, 1200, 2400, 4500, 8000, 14000, 25000],
      info: function (l) { return 'Verkaufspreise +' + (l * 10) + ' %'; }
    },
    {
      id: 'tip', icon: '💰', name: 'Großzügige Kunden', costs: [250, 800, 2000, 5000],
      info: function (l) { return 'Trinkgeld ' + (25 + l * 10) + ' %'; }
    },
    {
      id: 'patience', icon: '⏳', name: 'Geduldige Fahrer', costs: [200, 600, 1500],
      info: function (l) { return 'Wartezeit +' + (l * 25) + ' %'; }
    },
    {
      id: 'courier', icon: '🧾', name: 'Geldbote', costs: [2500],
      info: function (l) { return l ? 'Einnahmen kommen automatisch' : 'Geld selbst einsammeln'; }
    },
    {
      id: 'night', icon: '🌙', name: 'Nachtschicht', costs: [3000, 12000, 40000],
      info: function (l) { return 'Ertrag in Abwesenheit bis ' + C.OFFLINE_H[l] + ' Std.'; }
    },
    {
      id: 'brand', icon: '📣', name: 'Werbung', inf: true,
      cost: function (l) { return Math.round(15000 * Math.pow(1.5, l) / 500) * 500; },
      info: function (l) { return 'Zusätzlich +' + (l * 5) + ' % auf alle Preise'; }
    },
    { sec: 'Helfer' },
    {
      id: 'hcap', icon: '📦', name: 'Helfer-Kiepen', costs: [400, 1200, 3500],
      info: function (l) { return 'Helfer tragen ' + C.HELPER_CAPS[l] + ' Stück'; }
    },
    {
      id: 'hspeed', icon: '⚡', name: 'Helfer-Tempo', costs: [400, 1200, 3500],
      info: function (l) { return 'Helfer-Tempo +' + (l * 20) + ' %'; }
    }
  ];

  // Preis der nächsten Stufe eines Laden-Artikels (null = ausgebaut)
  G.shopCost = function (it) {
    var l = G.S.shop[it.id];
    if (it.inf) return G.cost(it.cost(l), true);
    return l < it.costs.length ? G.cost(it.costs[l]) : null;
  };

  G.HATS = [
    { id: 'y', name: 'Gelb', col: '#ffd23f', cost: 0 },
    { id: 'r', name: 'Rot', col: '#ef476f', cost: 100 },
    { id: 'b', name: 'Blau', col: '#3a86ff', cost: 100 },
    { id: 'g', name: 'Grün', col: '#52b788', cost: 100 },
    { id: 'w', name: 'Weiß', col: '#f4f4f4', cost: 250 },
    { id: 'p', name: 'Pink', col: '#ff70c0', cost: 250 },
    { id: 'v', name: 'Violett', col: '#9b5de5', cost: 500 },
    { id: 'k', name: 'Gold', col: '#ffb703', cost: 5000 }
  ];

  // ---------- Hilfsfunktionen ----------
  G.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  G.lerp = function (a, b, t) { return a + (b - a) * t; };
  G.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  G.fmt = function (n) {
    n = Math.floor(n);
    var s = String(Math.abs(n)), out = '';
    while (s.length > 3) { out = '.' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (n < 0 ? '-' : '') + s + out;
  };
  G.fmtShort = function (n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.', ',') + ' Mio';
    if (n >= 10000) return (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1).replace('.', ',') + 'k';
    return G.fmt(n);
  };

  // ---------- Karte ----------
  var M = G.MAP = {
    H: 1060,
    north: { x0: 40, y0: 60, x1: 600, y1: 392 },
    gorge: { y0: 400, y1: 528 },
    bridge: { x0: 286, x1: 354, y0: 388, y1: 534 },
    southY0: 528, southY1: 924,
    millB: { x: 232, y: 22, w: 176, d: 84, h: 52 },
    chute: { x: 320, y: 128 },
    yard: { x: 172, y: 118, w: 296, d: 230 },
    road: { y0: 938, y1: 1052, parkY: 978, laneY: 1026 },
    mach: function (s) { return { x: 430 + 300 * s, y: 590, w: 160, d: 90, h: 56 }; },
    inMark: function (s) { return { x: 392 + 300 * s, y: 642 }; },
    hopper: function (s) { return { x: 458 + 300 * s, y: 608, z: 62 }; },
    plat: function (s) { return { x: 430 + 300 * s, y: 696, w: 150, d: 104 }; },
    bayX: function (s) { return s === 0 ? 250 : 770 + 300 * (s - 1); },
    mark: function (s) { return { x: M.bayX(s), y: 897 }; },
    cashPad: function (s) { return s === 0 ? { x: 112, y: 888 } : { x: M.bayX(s) - 132, y: 888 }; },
    worldW: function (areas) { return 640 + 300 * (areas - 1); },
    // Förderband-Verlauf für Stufe s
    beltPath: function (s) {
      if (s === 0) return [{ x: 470, y: 340 }, { x: 470, y: 600 }];
      var px = 584 + 300 * (s - 1);
      return [{ x: px, y: 748 }, { x: px + 68, y: 748 }, { x: px + 68, y: 612 }, { x: px + 68 + 86, y: 612 }];
    }
  };

  (function buildMap() {
    var r = G.rng(1337), i, x, y;
    // Erzhaufen: Plätze nach Entfernung zur Schütte sortiert
    var slots = [];
    for (y = 136; y <= 340; y += 14.6) {
      for (x = 186; x <= 456; x += 16.6) {
        var sx = x + (r() - 0.5) * 9, sy = y + (r() - 0.5) * 8;
        slots.push({ x: sx, y: sy, v: Math.floor(r() * 4), d: Math.hypot(sx - M.chute.x, (sy - M.chute.y) * 1.15) });
      }
    }
    slots.sort(function (a, b) { return a.d - b.d; });
    M.pile = slots.slice(0, C.PILE_SLOTS);
    // Ablageplätze auf den Plattformen (relativ)
    M.platSlots = [];
    for (i = 0; i < C.OUT_CAP; i++) {
      var layer = Math.floor(i / 48), idx = i % 48, col = idx % 8, row = Math.floor(idx / 8);
      M.platSlots.push({
        x: 16 + col * 17 + (r() - 0.5) * 4, y: 17 + row * 14.6 + (r() - 0.5) * 3,
        z: layer * 6, v: Math.floor(r() * 4)
      });
    }
    // Bodensprenkel
    M.specks = [];
    for (i = 0; i < 520; i++) {
      M.specks.push({ x: r() * 1620 - 30, y: 56 + r() * 880, r: 1 + r() * 2.2, c: r() < 0.5 ? 0 : 1 });
    }
    // Randfelsen & Kakteen (nur außerhalb der Lauffläche)
    M.decor = [];
    for (y = 70; y < 930; y += 38 + r() * 26) {
      if (y > 380 && y < 540) continue;
      M.decor.push({ t: r() < 0.25 ? 'cactus' : 'rock', x: 8 + r() * 16, y: y, s: 0.8 + r() * 0.6, v: Math.floor(r() * 4) });
    }
    for (y = 70; y < 390; y += 40 + r() * 30) {
      M.decor.push({ t: r() < 0.3 ? 'cactus' : 'rock', x: 618 + r() * 22, y: y, s: 0.8 + r() * 0.6, v: Math.floor(r() * 4) });
    }
    for (x = 30; x < 1620; x += 60 + r() * 70) {
      if (x > 215 && x < 425) continue;
      M.decor.push({ t: r() < 0.6 ? 'cactus' : 'rock', x: x, y: 6 + r() * 16, s: 0.8 + r() * 0.5, v: Math.floor(r() * 4) });
    }
    for (x = 680; x < 1620; x += 70 + r() * 80) {
      M.decor.push({ t: r() < 0.5 ? 'cactus' : 'rock', x: x, y: 90 + r() * 260, s: 0.9 + r() * 0.6, v: Math.floor(r() * 4) });
    }
  })();

  // ---------- Ziele ----------
  // Werden der Reihe nach abgearbeitet; cur(S) liefert den Fortschritt, r die Belohnung.
  // Jede Mine hat ihre eigene Zielkette: gezählt wird ab dem Start der laufenden Mine (S.base).
  function shopLevels(S) { var n = 0; for (var k in S.shop) if (k !== 'night') n += S.shop[k]; return n; }
  function crushed(S) { return S.stats.crushed - S.base.crushed; }
  function sold(i) { return function (S) { return S.stats.sold[i] - S.base.sold[i]; }; }
  function trucks(S) { return S.stats.trucks - S.base.trucks; }
  function earned(S) { return S.stats.earned - S.base.earned; }
  G.GOALS = [
    { t: 'Kaufe einen dritten Hammer', need: 1, r: 50, cur: function (S) { return S.mill.hammers; } },
    { t: 'Erhöhe das Tempo im Hammerwerk', need: 1, r: 50, cur: function (S) { return S.mill.speed; } },
    { t: function (m) { return 'Zerschlage 200 kg ' + m.items[0]; }, need: 200, r: 100, cur: crushed },
    { t: function (m) { return 'Verkaufe 30 ' + m.items[1]; }, need: 30, r: 100, cur: sold(0) },
    { t: 'Baue die Brücke aus', need: 1, r: 150, cur: function (S) { return S.bridgeLvl; } },
    { t: 'Belade 3 LKW', need: 3, r: 200, cur: trucks },
    { t: 'Baue das erste Förderband', need: 1, r: 200, cur: function (S) { return S.belt[0]; } },
    { t: 'Kaufe etwas im Laden', need: 1, r: 150, cur: shopLevels },
    { t: function (m) { return 'Verkaufe 300 ' + m.items[1]; }, need: 300, r: 300, cur: sold(0) },
    { t: 'Erschließe neues Gelände', need: 2, r: 400, cur: function (S) { return S.areas; } },
    { t: function (m) { return 'Baue: ' + m.machines[1]; }, need: 1, r: 500, cur: function (S) { return S.mach[1].built ? 1 : 0; } },
    { t: function (m) { return 'Verkaufe 100 ' + m.items[2]; }, need: 100, r: 600, cur: sold(1) },
    { t: 'Stelle einen Helfer ein', need: 1, r: 500, cur: function (S) { return S.helpers; } },
    { t: 'Betreibe 5 Hämmer', need: 3, r: 600, cur: function (S) { return S.mill.hammers; } },
    { t: 'Belade 25 LKW', need: 25, r: 800, cur: trucks },
    { earn: 25000, r: 1000 },
    { t: 'Erschließe das dritte Gelände', need: 3, r: 1500, cur: function (S) { return S.areas; } },
    { t: function (m) { return 'Baue: ' + m.machines[2]; }, need: 1, r: 2500, cur: function (S) { return S.mach[2].built ? 1 : 0; } },
    { t: function (m) { return 'Verkaufe 100 ' + m.items[3]; }, need: 100, r: 3000, cur: sold(2) },
    { t: 'Stelle 4 Helfer ein', need: 4, r: 3000, cur: function (S) { return S.helpers; } },
    { t: 'Kaufe den Geldboten', need: 1, r: 2000, cur: function (S) { return S.shop.courier; } },
    { t: 'Erschließe das vierte Gelände', need: 4, r: 4000, cur: function (S) { return S.areas; } },
    { t: function (m) { return 'Baue: ' + m.machines[3]; }, need: 1, r: 6000, cur: function (S) { return S.mach[3].built ? 1 : 0; } },
    { t: function (m) { return 'Verkaufe 50 ' + m.items[4]; }, need: 50, r: 8000, cur: sold(3) },
    { earn: 250000, r: 8000 },
    { t: 'Bringe alle Förderbänder auf Stufe 4', need: 4, r: 10000, cur: function (S) { return Math.min.apply(null, S.belt); } },
    { t: function (m) { return 'Verkaufe 1.000 ' + m.items[3]; }, need: 1000, r: 15000, cur: sold(2) },
    { t: function (m) { return 'Verkaufe 500 ' + m.items[4]; }, need: 500, r: 20000, cur: sold(3) },
    { earn: 2000000, r: 25000 },
    { t: 'Baue den Hof fertig aus – dann wartet die nächste Mine', need: -1, r: 30000, cur: function () { return G.World.progress()[0]; } }
  ];
  // Liefert das Ziel fertig für die laufende Mine: Einnahme-Ziele wachsen mit den Warenpreisen,
  // Belohnungen mit den Kosten. Nach der Liste geht es endlos mit Einnahme-Zielen weiter.
  G.goalAt = function (i) {
    var m = G.mine(), n = G.GOALS.length, g, need;
    if (i < n) {
      g = G.GOALS[i];
      need = g.earn ? g.earn * m.price : (g.need < 0 ? G.World.progress()[1] : g.need);
      return {
        t: g.earn ? 'Nimm ' + G.fmtShort(need) + ' ein' : (typeof g.t === 'function' ? g.t(m.def) : g.t),
        need: need, r: Math.round(g.r * m.cost), cur: g.earn ? earned : g.cur
      };
    }
    need = 500000 * Math.pow(2, i - n);
    return { t: 'Nimm ' + G.fmtShort(need * m.price) + ' ein', need: need * m.price, r: Math.round(need * 0.04 * m.cost), cur: earned };
  };
  G.goalText = function (g) { return g.t; };
  G.goalReward = function (g) { return g.r; };

  // ---------- Spielstand ----------
  G.newState = function () {
    return {
      v: 1,
      money: C.START_MONEY,
      goal: 0,          // Nummer des aktuellen Ziels
      stars: 0,         // erschlossene Minen (Dauerbonus)
      base: { crushed: 0, sold: [0, 0, 0, 0], trucks: 0, earned: 0 },   // Zählerstände beim Start der laufenden Mine
      last: 0,          // Zeitpunkt des letzten Speicherns
      view: 'mill',
      seenYard: false,
      mill: { hammers: 0, speed: 0, power: 0, grade: 0, density: 0, yard: 0 },
      yard: { stock: 0 },
      bridgeLvl: 0,
      areas: 1,
      mach: [
        { built: true, lvl: 0, input: 0, output: 0 },
        { built: false, lvl: 0, input: 0, output: 0 },
        { built: false, lvl: 0, input: 0, output: 0 },
        { built: false, lvl: 0, input: 0, output: 0 }
      ],
      belt: [0, 0, 0, 0],
      helpers: 0,
      pads: {},
      bays: [
        { n: 0, cash: 0, order: 0, remaining: null, patience: 0, patienceMax: 1, angry: false },
        { n: 0, cash: 0, order: 0, remaining: null, patience: 0, patienceMax: 1, angry: false },
        { n: 0, cash: 0, order: 0, remaining: null, patience: 0, patienceMax: 1, angry: false },
        { n: 0, cash: 0, order: 0, remaining: null, patience: 0, patienceMax: 1, angry: false }
      ],
      shop: { shoes: 0, pack: 0, hands: 0, price: 0, tip: 0, patience: 0, courier: 0, night: 0, brand: 0, hcap: 0, hspeed: 0 },
      hats: { owned: ['y'], cur: 'y' },
      player: { x: 320, y: 368, load: [0, 0, 0, 0, 0] },
      stats: { crushed: 0, scrap: 0, lost: 0, sold: [0, 0, 0, 0], earned: 0, trucks: 0, time: 0 },
      sound: true
    };
  };

  function merge(def, src) {
    if (Array.isArray(def)) {
      if (!Array.isArray(src)) return def;
      // Listen fester Länge elementweise zusammenführen, freie Listen übernehmen
      if (def.length && typeof def[0] === 'object') {
        return def.map(function (d, i) { return merge(d, src[i]); });
      }
      // Zahlenlisten aus älteren Spielständen können kürzer sein (z. B. drei statt vier Stufen): auffüllen
      if (def.length && typeof def[0] === 'number' && src.length < def.length) return src.concat(def.slice(src.length));
      return src.slice();
    }
    if (def && typeof def === 'object') {
      var out = {}, k;
      if (!src || typeof src !== 'object') src = {};
      for (k in def) out[k] = merge(def[k], src[k]);
      for (k in src) if (!(k in out)) out[k] = src[k];
      return out;
    }
    return (src === undefined || src === null) ? def : src;
  }

  G.load = function () {
    var S = G.newState();
    try {
      var raw = window.localStorage.getItem(C.SAVE_KEY);
      if (raw) {
        var data = JSON.parse(raw);
        if (data && data.v === 1) {
          // "remaining: null" ist ein gültiger Wert und darf nicht überschrieben werden
          S = merge(S, data);
          for (var i = 0; i < S.bays.length; i++) {
            if (data.bays && data.bays[i] && data.bays[i].remaining === null) S.bays[i].remaining = null;
          }
        }
      }
    } catch (e) { /* kein Speicher verfügbar */ }
    return S;
  };

  // Teststände (G.nosave) überschreiben nie den echten Spielstand
  G.save = function () {
    if (G.nosave) return;
    G.S.last = Date.now();
    try { window.localStorage.setItem(C.SAVE_KEY, JSON.stringify(G.S)); } catch (e) { /* ignorieren */ }
  };

  G.wipe = function () {
    try { window.localStorage.removeItem(C.SAVE_KEY); } catch (e) { /* ignorieren */ }
  };
})();
