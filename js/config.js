'use strict';
/* Erzhammer – Konfiguration, Karte, Spielstand */
(function () {
  var G = window.G = {};

  // ---------- Balancing ----------
  var C = G.CFG = {
    VIEW_W: 420,
    START_MONEY: 400,
    SAVE_KEY: 'erzhammer.save.v1',
    ITEMS: ['Erz', 'Barren', 'Zahnräder', 'Motoren'],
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
      }
    ],
    BELT_RATES: [0, 3, 6, 10, 16],
    AREA_COSTS: [300, 2500],
    HELPER_COSTS: [400, 1000, 2500, 6000],
    HELPER_CAPS: [20, 30, 45, 60],
    HELPER_SPEED: 120,
    TIP: 0.25
  };

  // ---------- Hammerwerk-Ausbauten (Karten) ----------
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
      id: 'grade', name: 'Erzgehalt', costs: [500, 2500],
      info: function (l) { return (2 + l) + ' Erz/Schlag'; }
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
    if (it.inf) return it.cost(l);
    return l < it.costs.length ? it.costs[l] : null;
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
    for (i = 0; i < 420; i++) {
      M.specks.push({ x: r() * 1300 - 30, y: 56 + r() * 880, r: 1 + r() * 2.2, c: r() < 0.5 ? 0 : 1 });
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
    for (x = 30; x < 1300; x += 60 + r() * 70) {
      if (x > 215 && x < 425) continue;
      M.decor.push({ t: r() < 0.6 ? 'cactus' : 'rock', x: x, y: 6 + r() * 16, s: 0.8 + r() * 0.5, v: Math.floor(r() * 4) });
    }
    for (x = 680; x < 1300; x += 70 + r() * 80) {
      M.decor.push({ t: r() < 0.5 ? 'cactus' : 'rock', x: x, y: 90 + r() * 260, s: 0.9 + r() * 0.6, v: Math.floor(r() * 4) });
    }
  })();

  // ---------- Spielstand ----------
  G.newState = function () {
    return {
      v: 1,
      money: C.START_MONEY,
      view: 'mill',
      seenYard: false,
      mill: { hammers: 0, speed: 0, power: 0, grade: 0, density: 0, yard: 0 },
      yard: { stock: 0 },
      bridgeLvl: 0,
      areas: 1,
      mach: [
        { built: true, lvl: 0, input: 0, output: 0 },
        { built: false, lvl: 0, input: 0, output: 0 },
        { built: false, lvl: 0, input: 0, output: 0 }
      ],
      belt: [0, 0, 0],
      helpers: 0,
      pads: {},
      bays: [
        { n: 0, cash: 0, order: 0, remaining: null, patience: 0, patienceMax: 1, angry: false },
        { n: 0, cash: 0, order: 0, remaining: null, patience: 0, patienceMax: 1, angry: false },
        { n: 0, cash: 0, order: 0, remaining: null, patience: 0, patienceMax: 1, angry: false }
      ],
      shop: { shoes: 0, pack: 0, hands: 0, price: 0, tip: 0, patience: 0, courier: 0, brand: 0, hcap: 0, hspeed: 0 },
      hats: { owned: ['y'], cur: 'y' },
      player: { x: 320, y: 368, load: [0, 0, 0, 0] },
      stats: { crushed: 0, scrap: 0, lost: 0, sold: [0, 0, 0], earned: 0, trucks: 0, time: 0 },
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
      if (def.length && typeof def[0] === 'number' && src.length === def.length) return src.slice();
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
          for (var i = 0; i < 3; i++) {
            if (data.bays && data.bays[i] && data.bays[i].remaining === null) S.bays[i].remaining = null;
          }
        }
      }
    } catch (e) { /* kein Speicher verfügbar */ }
    return S;
  };

  G.save = function () {
    try { window.localStorage.setItem(C.SAVE_KEY, JSON.stringify(G.S)); } catch (e) { /* ignorieren */ }
  };

  G.wipe = function () {
    try { window.localStorage.removeItem(C.SAVE_KEY); } catch (e) { /* ignorieren */ }
  };
})();
