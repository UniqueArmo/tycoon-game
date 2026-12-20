'use strict';
/* Erzhammer – Logik des Hofs: Arbeiter, Brücke, Maschinen, Förderbänder, LKW, Ausbau-Felder, Helfer */
(function () {
  var G = window.G, C = G.CFG, M = G.MAP;
  var W = G.World = {};

  var NS = C.NS;
  function total(l) { var n = 0; for (var i = 0; i < l.length; i++) n += l[i]; return n; }
  function zeros(n) { var a = []; while (a.length < n) a.push(0); return a; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function smooth(t) { t = G.clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  W.total = total;

  // ---------- abgeleitete Werte ----------
  W.cap = function () { return C.CAPS[G.S.shop.pack]; };
  W.bridgeLimit = function () { return C.BRIDGE_LIMITS[G.S.bridgeLvl]; };
  W.playerSpeed = function () { return C.PLAYER_SPEED * (1 + 0.12 * G.S.shop.shoes); };
  W.handMult = function () { return 1 + 0.3 * G.S.shop.hands; };
  W.priceMult = function () { return (1 + 0.1 * G.S.shop.price) * (1 + 0.05 * G.S.shop.brand) * G.mine().price; };
  W.tipRate = function () { return C.TIP + 0.1 * G.S.shop.tip; };
  W.patienceMult = function () { return 1 + 0.25 * G.S.shop.patience; };
  W.helperCap = function () { return C.HELPER_CAPS[G.S.shop.hcap]; };
  W.helperSpeed = function () { return C.HELPER_SPEED * (1 + 0.2 * G.S.shop.hspeed); };
  W.worldW = function () { return M.worldW(G.S.areas); };
  W.bayActive = function (s) { return s === 0 ? G.S.seenYard : G.S.mach[s].built; };
  W.pileCount = function () {
    var per = G.Mill.yardCap() / C.PILE_SLOTS;
    return Math.min(M.pile.length, Math.ceil(G.S.yard.stock / per));
  };

  // ---------- Lauffläche ----------
  G.walkable = function (x, y) {
    var S = G.S, s, m;
    if (x >= 294 && x <= 346 && y >= 380 && y <= 540) return true;       // Brücke
    if (y <= 392) {                                                      // Nordseite
      if (x < 40 || x > 600 || y < 60) return false;
      var b = M.millB;
      if (x > b.x - 12 && x < b.x + b.w + 12 && y < b.y + b.d + 12) return false;
      return true;
    }
    if (y >= 528) {                                                      // Südseite
      if (x < 40 || x > W.worldW() - 34 || y > M.southY1) return false;
      for (s = 0; s < NS; s++) {
        if (!S.mach[s].built) continue;
        m = M.mach(s);
        if (x > m.x - 12 && x < m.x + m.w + 12 && y > m.y - 8 && y < m.y + m.d + 4) return false;
      }
      return true;
    }
    return false;
  };

  // ---------- Effekte ----------
  function fly(item, x0, y0, z0, x1, y1, z1, toPlayer) {
    var rt = G.rt;
    if (rt.silent || rt.fx.length > 110) return;
    rt.fx.push({
      kind: 'fly', item: item, x0: x0, y0: y0, z0: z0, x1: x1, y1: y1, z1: z1,
      tp: !!toPlayer, t: 0, dur: 0.24 + Math.random() * 0.1, arc: 22 + Math.random() * 14
    });
  }
  function popText(x, y, h, txt, col, size) {
    var rt = G.rt;
    if (rt.silent) return;
    rt.texts.push({ x: x, y: y, h: h, txt: txt, col: col || '#fff', size: size || 15, t: 0, dur: 1.3 });
  }
  W.popText = popText;
  W.stackTop = function () {
    var P = G.S.player, pl = G.rt.pl, n = Math.min(total(P.load), 26);
    return { x: P.x - pl.fx * 14, y: P.y - pl.fy * 14, z: 20 + n * 4.4 };
  };
  function take(key, rate, dt, max) {
    var acc = G.rt.acc;
    if (max <= 0) { acc[key] = 0; return 0; }
    var a = (acc[key] || 0) + rate * dt, n = Math.floor(a);
    if (n > max) { n = max; a = n; }
    acc[key] = a - n;
    return n;
  }

  // ---------- Ausbau-Felder ----------
  function mkPads() {
    var pads = [];
    pads.push({
      id: 'bridge', icon: 'bridge', name: 'Brücke', x: 214, y: 582, costs: [200],
      vis: function () { return true; },
      lvl: function () { return G.S.bridgeLvl; },
      apply: function () { G.S.bridgeLvl++; }
    });
    pads.push({
      id: 'area', icon: 'expand', name: 'Gelände', x: 572, y: 860, costs: C.AREA_COSTS,
      vis: function () { return true; },
      lvl: function () { return G.S.areas - 1; },
      apply: function () { G.S.areas++; }
    });
    C.STAGES.forEach(function (st, s) {
      if (s > 0) {
        pads.push({
          id: 'build' + s, icon: 'build', name: st.name, x: 505 + 300 * s, y: 748, costs: [st.buildCost],
          vis: function () { return G.S.areas > s; },
          lvl: function () { return G.S.mach[s].built ? 1 : 0; },
          apply: function () { G.S.mach[s].built = true; }
        });
      }
      pads.push({
        id: 'speed' + s, icon: 'speed', name: 'Tempo', x: 376 + 300 * s, y: 792, costs: st.speedCosts,
        vis: function () { return G.S.mach[s].built && (s > 0 || G.S.bridgeLvl >= 1); },
        lvl: function () { return G.S.mach[s].lvl; },
        apply: function () { G.S.mach[s].lvl++; }
      });
      pads.push({
        id: 'belt' + s, icon: 'belt', name: 'Förderband', x: 392 + 300 * s, y: 566, costs: st.beltCosts,
        vis: function () { return G.S.mach[s].built && (s > 0 || G.S.bridgeLvl >= 1); },
        lvl: function () { return G.S.belt[s]; },
        apply: function () { G.S.belt[s]++; }
      });
    });
    pads.push({
      id: 'helper', icon: 'helper', name: 'Helfer', x: 120, y: 700, costs: C.HELPER_COSTS,
      vis: function () { return G.S.stats.trucks >= 1; },
      lvl: function () { return G.S.helpers; },
      apply: function () { G.S.helpers++; addHelper(); }
    });
    return pads;
  }
  W.padCost = function (p) {
    var l = p.lvl();
    return l < p.costs.length ? G.cost(p.costs[l]) : null;
  };
  // Ausbaustand des Hofs: [gekaufte Stufen, alle Stufen] – ist alles gebaut, geht es in die nächste Mine
  W.progress = function () {
    var a = 0, b = 0;
    for (var i = 0; i < W.pads.length; i++) { a += Math.min(W.pads[i].lvl(), W.pads[i].costs.length); b += W.pads[i].costs.length; }
    return [a, b];
  };
  W.padVisible = function (p) { return p.vis() && W.padCost(p) !== null; };
  W.padRemaining = function (p) { return W.padCost(p) - (G.S.pads[p.id] || 0); };
  W.padLabel = function (p) {
    if (p.id.indexOf('belt') === 0) return p.lvl() > 0 ? 'Band-Tempo' : 'Förderband';
    return p.name;
  };

  // ---------- Helfer ----------
  function addHelper() {
    var i = G.rt.helpers.length;
    G.rt.helpers.push({
      i: i, x: 170 + i * 30, y: 822, load: 0, stage: 0, state: 'idle',
      walk: 0, moving: false, fx: 0, fy: 1, wait: 0, acc: 0
    });
  }

  // ---------- Start ----------
  W.init = function () {
    var S = G.S, rt = G.rt, s;
    rt.acc = {}; rt.fx = []; rt.texts = []; rt.smoke = [];
    rt.shake = 0; rt.wobble = 0; rt.time = 0;
    rt.activePad = null; rt.padDwell = 0; rt.limitPause = 0; rt.limitOk = 0;
    rt.pl = { walk: 0, moving: false, fx: 0, fy: 1 };
    if (!G.walkable(S.player.x, S.player.y)) { S.player.x = 320; S.player.y = 368; }
    rt.cam = { x: S.player.x, y: S.player.y };
    rt.trucks = [];
    for (s = 0; s < NS; s++) {
      var t = { state: 'gone', t: 0.5, x: -300, y: M.road.laneY, load: 0 };
      if (W.bayActive(s) && S.bays[s].remaining > 0) {
        t.state = 'waiting'; t.x = M.bayX(s); t.y = M.road.parkY;
        t.load = 1 - S.bays[s].remaining / S.bays[s].order;
      }
      rt.trucks.push(t);
    }
    rt.helpers = [];
    for (s = 0; s < S.helpers; s++) addHelper();
    rt.mach = C.STAGES.map(function () { return { active: 0, anim: 0 }; });
    rt.beltMove = zeros(NS); rt.beltPhase = zeros(NS);
    rt.hint = { txt: '', pos: null }; rt.hintT = 0;
    W.pads = mkPads();
  };

  // ---------- LKW ----------
  function orderSize(s, n) {
    var st = C.STAGES[s], o = st.orders;
    if (n < o.length) return o[n];
    var v = o[o.length - 1] * Math.pow(1.2, n - o.length + 1);
    return Math.min(st.orderCap, Math.round(v / 10) * 10);
  }
  function newOrder(s) {
    var b = G.S.bays[s], st = C.STAGES[s];
    b.order = orderSize(s, b.n);
    b.remaining = b.order;
    b.patienceMax = (50 + b.order * st.patience) * W.patienceMult();
    b.patience = b.patienceMax;
    b.angry = false;
  }
  function complete(s) {
    var S = G.S, b = S.bays[s], st = C.STAGES[s], t = G.rt.trucks[s];
    var base = b.order * st.price * W.priceMult();
    var tip = b.angry ? 0 : base * W.tipRate();
    var pay = Math.round(base + tip);
    b.cash += pay;
    b.n++;
    b.remaining = null;
    S.stats.trucks++;
    S.stats.earned += pay;
    t.state = 'leaving'; t.t = 0; t.load = 1;
    popText(t.x, t.y, 70, '+' + G.fmt(pay) + (tip > 0 ? '  (Trinkgeld!)' : ''), '#ffe27a', 17);
    G.audio.play('cash');
    G.save();
  }
  function deliver(s, n, x, y, z) {
    var S = G.S, b = S.bays[s], t = G.rt.trucks[s];
    if (n <= 0) return;
    b.remaining -= n;
    S.stats.sold[s] += n;
    fly(s + 1, x, y, z, t.x - 26 + (Math.random() - 0.5) * 50, t.y - 4, 22, false);
    if (b.remaining <= 0) complete(s);
  }
  function truckWaiting(s) {
    return W.bayActive(s) && G.rt.trucks[s].state === 'waiting' && G.S.bays[s].remaining > 0;
  }
  W.truckWaiting = truckWaiting;

  function updTrucks(dt) {
    var S = G.S, rt = G.rt, R = M.road;
    for (var s = 0; s < NS; s++) {
      if (!W.bayActive(s)) continue;
      var t = rt.trucks[s], b = S.bays[s], bx = M.bayX(s);
      if (t.state === 'gone') {
        t.t -= dt;
        if (t.t <= 0) {
          if (!(b.remaining > 0)) newOrder(s);
          t.state = 'arriving'; t.t = 0; t.load = 0;
          if (S.view === 'yard') G.audio.play('truck');
        }
      } else if (t.state === 'arriving') {
        t.t += dt / (1.4 + (bx + 220) / 900);
        var e = 1 - Math.pow(1 - Math.min(1, t.t), 3);
        t.x = G.lerp(-220, bx, e);
        t.y = G.lerp(R.laneY, R.parkY, smooth((t.t - 0.5) / 0.5));
        if (t.t >= 1) { t.state = 'waiting'; t.x = bx; t.y = R.parkY; }
      } else if (t.state === 'waiting') {
        b.patience -= dt;
        if (b.patience <= 0 && !b.angry) {
          b.angry = true;
          if (S.view === 'yard') G.audio.play('angry');
        }
        t.load = 1 - b.remaining / b.order;
      } else if (t.state === 'leaving') {
        t.t += dt / 2.4;
        t.x = G.lerp(bx, W.worldW() + 280, t.t * t.t);
        t.y = G.lerp(R.parkY, R.laneY, smooth(t.t / 0.35));
        if (t.t >= 1) { t.state = 'gone'; t.t = 0.5; }
      }
    }
  }

  // ---------- Arbeiter ----------
  function movePlayer(dt) {
    var P = G.S.player, pl = G.rt.pl, inp = G.input;
    var dx = inp.dx, dy = inp.dy, mag = Math.hypot(dx, dy);
    pl.moving = mag > 0.05;
    if (!pl.moving) return;
    if (mag > 1) { dx /= mag; dy /= mag; mag = 1; }
    var sp = W.playerSpeed() * dt, nx = P.x + dx * sp, ny = P.y + dy * sp;
    if (G.walkable(nx, ny)) { P.x = nx; P.y = ny; }
    else if (G.walkable(nx, P.y)) { P.x = nx; }
    else if (G.walkable(P.x, ny)) { P.y = ny; }
    pl.fx = dx / mag; pl.fy = dy / mag;
    pl.walk += dt * 13 * mag;
  }

  function spill() {
    var S = G.S, P = S.player, L = P.load, rt = G.rt, n = total(L), i, k = 0;
    if (!rt.silent) {
      for (i = 0; i < L.length; i++) {
        for (var j = 0; j < Math.min(L[i], 14) && k < 26; j++, k++) {
          var side = Math.random() < 0.5 ? -1 : 1;
          rt.fx.push({
            kind: 'fall', item: i, x: P.x, y: P.y, z: 18 + Math.random() * 30,
            vx: side * (50 + Math.random() * 110), vy: (Math.random() - 0.5) * 60, vz: 90 + Math.random() * 120,
            t: 0, dur: 1.1
          });
        }
      }
    }
    S.stats.lost += n;
    P.load = zeros(NS + 1);
    rt.shake = 1; rt.wobble = 1;
    popText(P.x, P.y, 70, 'Zu schwer!', '#ff6b5e', 21);
    G.audio.play('fail');
  }

  function inPile(P, k) {
    var Y = M.yard;
    if (P.x < Y.x - 24 || P.x > Y.x + Y.w + 24 || P.y < Y.y - 10 || P.y > Y.y + Y.d + 26) return false;
    return Math.hypot(P.x - M.chute.x, (P.y - M.chute.y) * 1.15) <= M.pile[k - 1].d + 26;
  }

  function interact(dt) {
    var S = G.S, P = S.player, L = P.load, rt = G.rt, s, n;
    var hm = W.handMult(), cap = W.cap(), limit = W.bridgeLimit(), tot = total(L);

    // Brücke: zu viel Gewicht -> alles fällt in die Schlucht
    if (P.y > 408 && P.y < 512 && tot > limit) { spill(); L = P.load; tot = 0; }

    // Erz vom Haufen aufnehmen
    var k = W.pileCount();
    if (P.y <= 392 && k > 0 && tot < cap && inPile(P, k)) {
      if (rt.limitPause > 0) { rt.limitPause -= dt; rt.acc.pile = 0; }
      else {
        n = take('pile', C.PICK_ORE * hm, dt, Math.min(S.yard.stock, cap - tot));
        if (n > 0) {
          // genau am Brückenlimit kurz innehalten, damit man rechtzeitig weggehen kann
          if (tot < limit && tot + n >= limit && limit < cap) {
            n = limit - tot; rt.limitPause = C.LIMIT_PAUSE; rt.limitOk = 1.2; rt.acc.pile = 0;
            G.audio.play('ding');
          } else G.audio.play('pick');
          var src = M.pile[k - 1];
          S.yard.stock -= n; L[0] += n; tot += n;
          fly(0, src.x, src.y, 4, 0, 0, 0, true);
        }
      }
    } else { rt.acc.pile = 0; if (P.y > 392 || k === 0 || !inPile(P, Math.max(1, k))) rt.limitPause = 0; }

    for (s = 0; s < NS; s++) {
      if (S.areas <= s) break;
      var mc = S.mach[s];
      if (mc.built) {
        // in den Trichter werfen
        var im = M.inMark(s), hp = M.hopper(s);
        if (L[s] > 0 && dist(P, im) < 30) {
          n = take('hop' + s, C.DROP_RATE * hm, dt, Math.min(L[s], C.HOPPER_CAP - mc.input));
          if (n > 0) {
            L[s] -= n; mc.input += n; tot -= n;
            var st0 = W.stackTop();
            fly(s, st0.x, st0.y, st0.z, hp.x, hp.y, hp.z, false);
            G.audio.play('drop');
          }
        } else rt.acc['hop' + s] = 0;
        // fertige Ware von der Plattform nehmen
        var pf = M.plat(s);
        if (mc.output > 0 && tot < cap && P.x > pf.x - 18 && P.x < pf.x + pf.w + 18 && P.y > pf.y - 12 && P.y < pf.y + pf.d + 18) {
          n = take('plat' + s, C.PICK_RATE * hm, dt, Math.min(mc.output, cap - tot));
          if (n > 0) {
            var sl = M.platSlots[Math.min(mc.output, C.OUT_CAP) - 1];
            mc.output -= n; L[s + 1] += n; tot += n;
            fly(s + 1, pf.x + sl.x, pf.y + sl.y, sl.z + 4, 0, 0, 0, true);
            G.audio.play('pick');
          }
        } else rt.acc['plat' + s] = 0;
      }
      if (W.bayActive(s)) {
        // LKW beladen
        var mk = M.mark(s);
        if (L[s + 1] > 0 && truckWaiting(s) && dist(P, mk) < 32) {
          n = take('truck' + s, C.DROP_RATE * hm, dt, Math.min(L[s + 1], S.bays[s].remaining));
          if (n > 0) {
            L[s + 1] -= n; tot -= n;
            var st1 = W.stackTop();
            deliver(s, n, st1.x, st1.y, st1.z);
            G.audio.play('drop');
          }
        } else rt.acc['truck' + s] = 0;
        // Einnahmen einsammeln
        var b = S.bays[s], cp = M.cashPad(s);
        if (b.cash > 0) {
          var near = Math.abs(P.x - cp.x) < 46 && Math.abs(P.y - cp.y) < 38;
          if (near || S.shop.courier) {
            n = take('cash' + s, Math.max(260, b.cash * 3), dt, b.cash);
            if (n > 0) {
              b.cash -= n; S.money += n;
              if (near) {
                fly(9, cp.x + (Math.random() - 0.5) * 40, cp.y + (Math.random() - 0.5) * 24, 6, 0, 0, 0, true);
                G.audio.play('coin');
              }
            }
          }
        }
      }
    }

    // Ausbau-Felder bezahlen
    var pad = null;
    for (var i = 0; i < W.pads.length; i++) {
      var p = W.pads[i];
      if (p.id === 'area') p.x = 572 + 300 * (S.areas - 1);
      if (W.padVisible(p) && dist(P, p) < 30) { pad = p; break; }
    }
    if (pad !== rt.activePad) { rt.activePad = pad; rt.padDwell = 0; rt.acc.pad = 0; }
    if (pad) {
      rt.padDwell += dt;
      if (rt.padDwell > 0.35 && S.money > 0) {
        var cost = W.padCost(pad), paid = S.pads[pad.id] || 0;
        n = take('pad', Math.max(170, cost * 0.9), dt, Math.min(S.money, cost - paid));
        if (n > 0) {
          S.money -= n; paid += n;
          fly(9, P.x, P.y, 26, pad.x, pad.y, 2, false);
          G.audio.play('pay');
          if (paid >= cost) {
            S.pads[pad.id] = 0;
            pad.apply();
            rt.padDwell = -0.8;
            popText(pad.x, pad.y, 40, W.padLabel(pad) + ' ausgebaut!', '#9af0c0', 16);
            G.audio.play('build');
            rt.shake = Math.max(rt.shake, 0.35);
            G.save();
          } else S.pads[pad.id] = paid;
        }
      }
    }
  }

  // ---------- Maschinen & Bänder ----------
  function updMachines(dt) {
    var S = G.S, rt = G.rt, s, n;
    for (s = 0; s < NS; s++) {
      var mc = S.mach[s], rm = rt.mach[s], st = C.STAGES[s];
      if (!mc.built) continue;
      // Förderband speist die Maschine
      if (S.belt[s] > 0) {
        var source = s === 0 ? S.yard.stock : S.mach[s - 1].output;
        n = take('belt' + s, C.BELT_RATES[S.belt[s]], dt, Math.min(source, C.HOPPER_CAP - mc.input));
        if (n > 0) {
          if (s === 0) S.yard.stock -= n; else S.mach[s - 1].output -= n;
          mc.input += n;
          rt.beltMove[s] = 0.6;
        }
        if (rt.beltMove[s] > 0) { rt.beltMove[s] -= dt; rt.beltPhase[s] += dt * (30 + 10 * S.belt[s]); }
      }
      // Verarbeitung
      n = take('mach' + s, st.rates[mc.lvl], dt, Math.min(Math.floor(mc.input / st.need), C.OUT_CAP - mc.output));
      if (n > 0) { mc.input -= n * st.need; mc.output += n; rm.active = 0.7; }
      if (rm.active > 0) {
        rm.active -= dt; rm.anim += dt;
        if (s === 0 && !rt.silent && S.view === 'yard' && Math.random() < dt * 5 && rt.smoke.length < 8) {
          var m = M.mach(0);
          rt.smoke.push({ x: m.x + m.w - 30 + (Math.random() - 0.5) * 6, y: m.y + 26, z: m.h + 52, t: 0, dur: 1.4 + Math.random() * 0.6, r: 5 + Math.random() * 4 });
        }
      }
    }
  }

  // ---------- Helfer ----------
  function pickJob() {
    var S = G.S, best = -1, bv = 0;
    for (var s = 0; s < NS; s++) {
      if (!truckWaiting(s) || S.mach[s].output <= 0) continue;
      var val = Math.min(S.bays[s].remaining, S.mach[s].output) * C.STAGES[s].price;
      if (val > bv) { bv = val; best = s; }
    }
    return best;
  }
  function updHelper(h, dt) {
    var S = G.S, n;
    function moveTo(tx, ty) {
      var dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy), st = W.helperSpeed() * dt;
      if (d <= st || d < 0.5) { h.x = tx; h.y = ty; return true; }
      h.x += dx / d * st; h.y += dy / d * st;
      h.fx = dx / d; h.fy = dy / d; h.walk += dt * 12; h.moving = true;
      return false;
    }
    h.moving = false;
    var hcap = W.helperCap();
    if (h.state === 'idle') {
      if (h.load > 0) {
        if (truckWaiting(h.stage)) h.state = 'toBay';
        else moveTo(170 + h.i * 30 + 300 * h.stage, 836);
      } else {
        var job = pickJob();
        if (job >= 0) { h.stage = job; h.state = 'toPlat'; }
        else moveTo(170 + h.i * 30, 836);
      }
    } else if (h.state === 'toPlat') {
      var pf = M.plat(h.stage);
      if (moveTo(pf.x + 34 + h.i * 26, pf.y + pf.d + 12)) { h.state = 'load'; h.wait = 0; h.acc = 0; }
    } else if (h.state === 'load') {
      var mc = S.mach[h.stage], want = Math.min(hcap, truckWaiting(h.stage) ? S.bays[h.stage].remaining : hcap);
      var a = h.acc + C.PICK_RATE * dt;
      n = Math.min(Math.floor(a), mc.output, Math.max(0, want - h.load));
      h.acc = a - Math.floor(a);
      if (n > 0) {
        var pf2 = M.plat(h.stage), sl = M.platSlots[Math.min(mc.output, C.OUT_CAP) - 1];
        mc.output -= n; h.load += n;
        fly(h.stage + 1, pf2.x + sl.x, pf2.y + sl.y, sl.z + 4, h.x, h.y, 24, false);
      }
      if (h.load >= want) h.state = h.load > 0 ? 'toBay' : 'idle';
      else if (mc.output <= 0) {
        h.wait += dt;
        if (h.wait > 1) h.state = h.load > 0 ? 'toBay' : 'idle';
      }
    } else if (h.state === 'toBay') {
      if (!truckWaiting(h.stage)) { h.state = 'idle'; return; }
      var mk = M.mark(h.stage);
      if (moveTo(mk.x + 30 + h.i * 14, mk.y - 2)) { h.state = 'unload'; h.acc = 0; }
    } else if (h.state === 'unload') {
      if (!truckWaiting(h.stage) || h.load <= 0) { h.state = 'idle'; return; }
      var a2 = h.acc + C.DROP_RATE * dt;
      n = Math.min(Math.floor(a2), h.load, S.bays[h.stage].remaining);
      h.acc = a2 - Math.floor(a2);
      if (n > 0) { h.load -= n; deliver(h.stage, n, h.x, h.y, 24); }
      if (h.load <= 0) h.state = 'idle';
    }
  }

  // ---------- Hinweise ----------
  function computeHint() {
    var S = G.S, P = S.player, L = P.load, lim = W.bridgeLimit(), s, i;
    if (S.view === 'mill') {
      if (!S.seenYard) {
        if (G.Mill.anyAffordable()) return { txt: 'Kaufe Hämmer und Tempo – mehr Schläge bringen mehr ' + C.ITEMS[0] };
        return { txt: 'Tippe unten auf »Zum Hof« und bring ' + G.mine().def.rawThe + ' weg' };
      }
      if (G.rt.mill.blocked) return { txt: 'Das Lager ist voll – räum im Hof ' + C.ITEMS[0] + ' weg' };
      return { txt: '' };
    }
    if (!S.shop.courier) {
      for (s = 0; s < NS; s++) if (W.bayActive(s) && S.bays[s].cash > 0) return { txt: 'Sammle deine Einnahmen ein', pos: M.cashPad(s) };
    }
    if (total(L) > lim && P.y < 400) return { txt: 'Zu schwer für die Brücke – höchstens ' + lim + ' kg!', pos: null, warn: true };
    for (s = NS - 1; s >= 0; s--) {
      if (L[s + 1] > 0) {
        if (s < NS - 1 && S.mach[s + 1].built && S.mach[s + 1].input < C.STAGES[s + 1].need * 4 && !truckWaiting(s)) {
          return { txt: 'Wirf ' + C.ITEMS[s + 1] + ' in: ' + C.STAGES[s + 1].name, pos: M.inMark(s + 1) };
        }
        if (W.bayActive(s)) return { txt: 'Belade den LKW mit ' + G.mine().def.itemsDat[s + 1], pos: M.mark(s) };
      }
    }
    if (L[0] > 0) {
      if (P.y < 400) return { txt: 'Trag ' + G.mine().def.rawThe + ' über die Brücke – höchstens ' + lim + ' kg!', pos: { x: 320, y: 540 } };
      return { txt: 'Wirf ' + G.mine().def.rawThe + ' in: ' + C.STAGES[0].name, pos: M.inMark(0) };
    }
    for (i = 0; i < W.pads.length; i++) {
      var p = W.pads[i];
      if (W.padVisible(p) && S.money >= W.padRemaining(p)) return { txt: 'Stell dich auf das Feld »' + W.padLabel(p) + '«', pos: { x: p.x, y: p.y } };
    }
    for (s = NS - 1; s >= 0; s--) {
      if (S.mach[s].built && S.mach[s].output > 0) {
        var pf = M.plat(s);
        return { txt: 'Hol die ' + C.ITEMS[s + 1] + ' ab', pos: { x: pf.x + pf.w / 2, y: pf.y + pf.d / 2 } };
      }
    }
    if (S.belt[0] === 0 && S.yard.stock > 0) return { txt: 'Hol ' + C.ITEMS[0] + ' vom Lager – höchstens ' + lim + ' kg über die Brücke', pos: { x: M.chute.x, y: M.chute.y + 40 } };
    if (G.Mill.anyAffordable()) return { txt: 'Im Hammerwerk warten neue Ausbauten' };
    return { txt: '' };
  }
  W.computeHint = computeHint;

  // ---------- Hauptschritt ----------
  W.update = function (dt) {
    var S = G.S, rt = G.rt, i;
    rt.time += dt;
    S.stats.time += dt;

    if (S.view === 'yard') movePlayer(dt); else rt.pl.moving = false;
    if (!rt.offline) interact(dt);     // in Abwesenheit steht der Arbeiter still
    updMachines(dt);
    updTrucks(dt);
    for (i = 0; i < rt.helpers.length; i++) updHelper(rt.helpers[i], dt);

    // Effekte
    for (i = rt.fx.length - 1; i >= 0; i--) {
      var f = rt.fx[i];
      if (f.kind === 'fly') { f.t += dt / f.dur; if (f.t >= 1) rt.fx.splice(i, 1); }
      else {
        f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vz -= 420 * dt;
        if (f.t >= f.dur) rt.fx.splice(i, 1);
      }
    }
    for (i = rt.texts.length - 1; i >= 0; i--) { rt.texts[i].t += dt; if (rt.texts[i].t >= rt.texts[i].dur) rt.texts.splice(i, 1); }
    for (i = rt.smoke.length - 1; i >= 0; i--) { rt.smoke[i].t += dt; if (rt.smoke[i].t >= rt.smoke[i].dur) rt.smoke.splice(i, 1); }
    if (rt.shake > 0) rt.shake = Math.max(0, rt.shake - dt * 3);
    if (rt.wobble > 0) rt.wobble = Math.max(0, rt.wobble - dt * 1.5);
    if (rt.limitOk > 0) rt.limitOk -= dt;

    // Kamera
    var cam = rt.cam, P = S.player, k = Math.min(1, dt * 7);
    cam.x += (P.x - cam.x) * k;
    cam.y += (P.y - cam.y) * k;

    rt.hintT -= dt;
    if (rt.hintT <= 0) { rt.hint = computeHint(); rt.hintT = 0.25; }
  };
})();
