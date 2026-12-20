'use strict';
/* Erzhammer – Logik des Hammerwerks: Brocken laufen übers Band, Hämmer zerschlagen sie zu Erz */
(function () {
  var G = window.G, C = G.CFG, MC = C.MILL;
  var Mill = G.Mill = {};

  var PHI_LO = -0.443;   // Hammer liegt auf dem Band
  var PHI_HI = 1.309;    // Hammer ganz oben
  Mill.PIV_BACK = 88; Mill.PIV_H = 58; Mill.ARM = 98;

  Mill.hammerCount = function () { return MC.START_HAMMERS + G.S.mill.hammers; };
  Mill.speedMult = function () { return 1 + 0.25 * G.S.mill.speed; };
  Mill.power = function () { return 1 + G.S.mill.power; };
  Mill.grade = function () { return 2 + G.S.mill.grade; };
  Mill.gap = function () { return MC.GAPS[G.S.mill.density]; };
  Mill.yardCap = function () { return C.YARD_CAPS[G.S.mill.yard]; };
  Mill.hammerX = function (i) { return MC.HAMMER_X0 + i * MC.HAMMER_DX; };
  Mill.radius = function (b) { return 14 + 2 * b.hp; };

  // Winkel des Hammerstiels abhängig von der Phase (0..1): heben, halten, zuschlagen
  Mill.phi = function (p) {
    if (p < 0.58) {
      var t = p / 0.58;
      t = 1 - Math.pow(1 - t, 3);
      return PHI_LO + (PHI_HI - PHI_LO) * t;
    }
    if (p < 0.8) return PHI_HI + 0.05 * Math.sin((p - 0.58) / 0.22 * Math.PI);
    var t2 = (p - 0.8) / 0.2;
    return PHI_HI + (PHI_LO - PHI_HI) * t2 * t2;
  };

  // Brocken, der gerade unter Hammer i liegt
  Mill.under = function (i) {
    var m = G.rt.mill, hx = Mill.hammerX(i), best = null, bd = 1e9;
    for (var k = 0; k < m.boulders.length; k++) {
      var b = m.boulders[k], d = Math.abs(b.x - hx);
      if (d <= Mill.radius(b) + MC.HEAD_HALF && d < bd) { best = b; bd = d; }
    }
    return best;
  };

  var seedCounter = 1;
  function newBoulder(x) {
    return { x: x, hp: MC.BOULDER_HP, seed: seedCounter++, hit: 0 };
  }

  Mill.init = function () {
    var m = G.rt.mill = {
      boulders: [], bits: [], phases: [], flash: [], parts: [],
      sinceSpawn: 0, travel: 0, blocked: false, shake: 0, chutePuff: 0
    };
    for (var i = 0; i < 6; i++) { m.phases.push((i * 0.37) % 1); m.flash.push(0); }
    for (var x = MC.BELT_START; x < MC.BELT_END - 80; x += Mill.gap()) m.boulders.push(newBoulder(x));
  };

  function burst(x, n, big) {
    var m = G.rt.mill;
    if (G.rt.silent || G.S.view !== 'mill') return;
    for (var i = 0; i < n && m.parts.length < 140; i++) {
      var a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * (big ? 120 : 80);
      m.parts.push({
        x: x + (Math.random() - 0.5) * 16, y: (Math.random() - 0.5) * 24, z: 18 + Math.random() * 18,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.4, vz: 60 + Math.random() * 140,
        life: 0.5 + Math.random() * 0.4, t: 0,
        c: Math.random() < 0.3 ? 1 : 0, s: 2 + Math.random() * 3
      });
    }
  }

  function strike(i) {
    var m = G.rt.mill, S = G.S;
    var b = Mill.under(i);
    m.flash[i] = 1;
    if (!b) { if (S.view === 'mill') G.audio.play('clank'); return; }
    var dmg = Math.min(b.hp, Mill.power());
    b.hp -= dmg;
    b.hit = 1;
    m.bits.push({ x: b.x + (Math.random() * 14 - 4), units: dmg * Mill.grade(), seed: seedCounter++, off: (Math.random() - 0.5) * 30 });
    burst(b.x, 5 + dmg * 3, b.hp <= 0);
    if (S.view === 'mill') { G.audio.play('thud'); m.shake = Math.min(1, m.shake + 0.5); }
    if (b.hp <= 0) m.boulders.splice(m.boulders.indexOf(b), 1);
  }

  Mill.update = function (dt) {
    var S = G.S, m = G.rt.mill, i;

    // Effekte laufen immer weiter
    for (i = m.parts.length - 1; i >= 0; i--) {
      var p = m.parts[i];
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 520 * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.5; p.vy *= 0.5; }
      if (p.t >= p.life) m.parts.splice(i, 1);
    }
    for (i = 0; i < 6; i++) if (m.flash[i] > 0) m.flash[i] = Math.max(0, m.flash[i] - dt * 5);
    if (m.shake > 0) m.shake = Math.max(0, m.shake - dt * 4);
    if (m.chutePuff > 0) m.chutePuff = Math.max(0, m.chutePuff - dt * 3);
    for (i = 0; i < m.boulders.length; i++) if (m.boulders[i].hit > 0) m.boulders[i].hit = Math.max(0, m.boulders[i].hit - dt * 6);

    // Volles Lager hält die ganze Anlage an
    var cap = Mill.yardCap();
    m.blocked = S.yard.stock >= cap;
    if (m.blocked) return;

    var sm = Mill.speedMult(), dx = MC.BELT_SPEED * sm * dt;
    m.travel += dx;

    for (i = m.boulders.length - 1; i >= 0; i--) {
      var b = m.boulders[i];
      b.x += dx;
      if (b.x - Mill.radius(b) > MC.BELT_END + 6) {
        S.stats.scrap += b.hp * Mill.grade();
        m.boulders.splice(i, 1);
      }
    }
    for (i = m.bits.length - 1; i >= 0; i--) {
      var bit = m.bits[i];
      bit.x += dx;
      if (bit.x >= MC.BELT_END) {
        S.yard.stock = Math.min(cap, S.yard.stock + bit.units);
        S.stats.crushed += bit.units;
        m.chutePuff = 1;
        m.bits.splice(i, 1);
      }
    }

    m.sinceSpawn += dx;
    var gap = Mill.gap();
    if (m.sinceSpawn >= gap) {
      m.sinceSpawn -= gap;
      m.boulders.push(newBoulder(MC.BELT_START + m.sinceSpawn));
    }

    var n = Mill.hammerCount();
    for (i = 0; i < n; i++) {
      m.phases[i] += dt * sm / MC.PERIOD;
      if (m.phases[i] >= 1) { m.phases[i] -= 1; strike(i); }
    }
  };

  // ---------- Ausbauten ----------
  Mill.upLevel = function (id) { return G.S.mill[id]; };
  Mill.upCost = function (up) {
    var l = G.S.mill[up.id];
    return l < up.costs.length ? G.cost(up.costs[l]) : null;
  };
  Mill.buy = function (up) {
    var S = G.S, cost = Mill.upCost(up);
    if (cost === null || S.money < cost) { G.audio.play('deny'); return false; }
    S.money -= cost;
    S.mill[up.id]++;
    G.audio.play('buy');
    G.save();
    return true;
  };
  Mill.anyAffordable = function () {
    for (var i = 0; i < G.MILLUP.length; i++) {
      var c = Mill.upCost(G.MILLUP[i]);
      if (c !== null && G.S.money >= c) return true;
    }
    return false;
  };
})();
