'use strict';
/* Erzhammer – Start, Hauptschleife, Ansichtswechsel, Testhelfer */
(function () {
  var G = window.G, C = G.CFG, M = G.MAP;
  var canvas, overlay, octx, frame, params, last = 0, saveT = 0;

  function resize() {
    var r = frame.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5), s = r.width / C.VIEW_W;
    if (dpr > 2) dpr = 2;
    G.view = { w: C.VIEW_W, h: r.height / s, s: s, dpr: dpr };
    G.R3.resize(r.width, r.height, dpr);
    overlay.width = Math.round(r.width * dpr);
    overlay.height = Math.round(r.height * dpr);
    frame.style.setProperty('--u', s + 'px');
  }

  function render() {
    if (!G.R3.ok) return;
    if (G.S.view === 'mill') G.Mill3D.draw(); else G.World3D.draw();
    G.Overlay.draw(octx);
  }

  function step(dt) {
    var n = Math.max(1, Math.ceil(dt / 0.034)), h = dt / n;
    for (var i = 0; i < n; i++) {
      if (G.input.bot) G.bot(h);
      G.Mill.update(h);
      G.World.update(h);
    }
  }

  function tick(ts) {
    var dt = (ts - last) / 1000;
    last = ts;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.12) dt = 0.12;
    G.input.update();
    step(dt);
    render();
    G.UI.update();
    saveT += dt;
    if (saveT > 5) { saveT = 0; if (!G.nosave) G.save(); }
    window.requestAnimationFrame(tick);
  }

  function offline(elapsed) {
    var S = G.S, cap = G.CFG.OFFLINE_H[S.shop.night] * 3600, sec = Math.min(elapsed, cap), simT = Math.min(sec, 300);
    var h = 1 / 15, t, e0 = S.stats.earned, eMid = null, cash0 = S.bays.map(function (b) { return b.cash; }), gain = 0, i;
    G.rt.silent = true; G.rt.offline = true;
    for (t = 0; t < simT; t += h) {
      if (eMid === null && t >= simT / 2) eMid = S.stats.earned;
      G.Mill.update(h); G.World.update(h);
    }
    G.rt.silent = false; G.rt.offline = false;
    // was in der Zwischenzeit auf den Kassen-Paletten gelandet ist, direkt gutschreiben
    for (i = 0; i < cash0.length; i++) {
      var d = S.bays[i].cash - cash0[i];
      if (d > 0) { S.bays[i].cash -= d; gain += d; }
    }
    if (sec > simT && eMid !== null) {
      var extra = Math.floor((S.stats.earned - eMid) / (simT / 2) * (sec - simT) * G.CFG.OFFLINE_EFF);
      S.stats.earned += extra;
      gain += extra;
    }
    gain = Math.floor(gain);
    S.money += gain;
    return { sec: sec, capped: elapsed > cap, gain: gain, earned: S.stats.earned - e0 };
  }

  G.setView = function (v) {
    var S = G.S;
    S.view = v;
    if (v === 'yard') S.seenYard = true;
    G.input.clear();
    if (G.rt) G.rt.hintT = 0;
  };

  // ---------- Testhelfer (nur über URL-Parameter aktiv) ----------
  function pilePoint() {
    var k = G.World.pileCount();
    if (k <= 0) return { x: 320, y: 300 };
    return { x: 320, y: Math.min(336, M.chute.y + M.pile[k - 1].d / 1.15 + 10) };
  }
  function botTarget() {
    var S = G.S, P = S.player, L = P.load, W = G.World, lim = W.bridgeLimit(), cap = W.cap(), s, i, NS = C.NS;
    if (!S.shop.courier) for (s = 0; s < NS; s++) if (W.bayActive(s) && S.bays[s].cash > 0) return M.cashPad(s);
    for (i = 0; i < W.pads.length; i++) {
      var p = W.pads[i];
      if (W.padVisible(p) && S.money >= W.padRemaining(p)) return { x: p.x, y: p.y };
    }
    for (s = NS - 1; s >= 0; s--) {
      if (L[s + 1] > 0) {
        var pfb = M.plat(s), want = Math.min(cap, W.truckWaiting(s) ? S.bays[s].remaining : cap);
        if (S.mach[s].output > 0 && W.total(L) < want && P.x > pfb.x - 18 && P.y > pfb.y - 12 && P.y < pfb.y + pfb.d + 18 && P.x < pfb.x + pfb.w + 18) return { x: pfb.x - 8, y: pfb.y + 60 };
        if (s < NS - 1 && S.mach[s + 1].built && S.belt[s + 1] === 0 && S.mach[s + 1].input < 30) return M.inMark(s + 1);
        if (W.truckWaiting(s)) return M.mark(s);
        if (s < NS - 1 && S.mach[s + 1].built) return M.inMark(s + 1);
        return M.mark(s);
      }
    }
    if (L[0] > 0) {
      if (P.y < 400 && L[0] < Math.min(lim, cap) && S.yard.stock > 0) return pilePoint();
      return M.inMark(0);
    }
    for (s = NS - 1; s >= 0; s--) {
      var mc = S.mach[s];
      if (mc.built && mc.output > 0 && (W.truckWaiting(s) || (s < NS - 1 && S.mach[s + 1].built)) &&
        (mc.input < C.STAGES[s].need || mc.output >= Math.min(cap, 20) || S.belt[s] > 0)) {
        var pf = M.plat(s);
        return { x: pf.x - 8, y: pf.y + 60 };
      }
    }
    if (S.belt[0] === 0 && S.yard.stock > 0) return pilePoint();
    return { x: M.plat(0).x - 8, y: M.plat(0).y + 60 };
  }
  var botT = 0;
  G.bot = function (dt) {
    var S = G.S, P = S.player, inp = G.input, i;
    if (S.view === 'mill') {
      var order = ['hammers', 'speed', 'hammers', 'speed'];
      for (i = 0; i < order.length; i++) {
        for (var j = 0; j < G.MILLUP.length; j++) if (G.MILLUP[j].id === order[i]) G.Mill.buy(G.MILLUP[j]);
      }
      G.setView('yard');
      return;
    }
    // ab und zu im Hammerwerk und im Laden einkaufen, wenn reichlich Geld da ist
    botT += dt;
    if (botT > 2) {
      botT = 0;
      for (i = 0; i < G.MILLUP.length; i++) {
        var c = G.Mill.upCost(G.MILLUP[i]);
        if (c !== null && S.money >= c * 2) { G.Mill.buy(G.MILLUP[i]); break; }
      }
      for (i = 0; i < G.SHOP.length; i++) {
        var it = G.SHOP[i];
        if (it.sec) continue;
        var sc = G.shopCost(it);
        if (sc !== null && S.money >= sc * 2.5) { S.money -= sc; S.shop[it.id]++; break; }
      }
    }
    var t = botTarget(), tx = t.x, ty = t.y, pn = P.y < 396, tn = ty < 396;
    if (pn !== tn) {
      if (pn) { if (Math.abs(P.x - 320) > 10 && P.y < 386) { tx = 320; ty = 384; } else { tx = 320; ty = 545; } }
      else { if (P.y > 534 && Math.abs(P.x - 320) > 10) { tx = 320; ty = 538; } else { tx = 320; ty = 380; } }
    }
    var dx = tx - P.x, dy = ty - P.y, d = Math.hypot(dx, dy);
    if (d < 3) { inp.dx = 0; inp.dy = 0; } else { inp.dx = dx / d; inp.dy = dy / d; }
  };

  function demo(name) {
    var S = G.S;
    S.view = 'yard'; S.seenYard = true; S.yard.stock = 280; S.money = 320;
    S.mill.hammers = 2; S.mill.speed = 2;
    if (name !== 'yard') {
      S.bridgeLvl = 1; S.belt[0] = 1; S.mach[0].input = 30; S.mach[0].output = 44;
      S.stats.trucks = 3; S.bays[0].n = 2; S.bays[0].cash = 350;
      S.player.x = 400; S.player.y = 720; S.player.load = [0, 14, 0, 0, 0];
    }
    if (name === 'late' || name === 'end') {
      S.areas = 3; S.mach[1].built = true; S.mach[2].built = true; S.belt = [2, 1, 1, 0]; S.helpers = 2;
      S.mach[1].input = 20; S.mach[1].output = 30; S.mach[2].input = 10; S.mach[2].output = 12;
      S.money = 5200; S.player.x = 700; S.player.y = 800; S.player.load = [0, 6, 9, 0, 0];
    }
    if (name === 'end') {
      S.areas = 4; S.mach[3].built = true; S.belt = [3, 2, 2, 1]; S.helpers = 3;
      S.mach[2].output = 30; S.mach[3].input = 12; S.mach[3].output = 18; S.bays[3].n = 1;
      S.money = 64000; S.player.x = 1290; S.player.y = 800; S.player.load = [0, 0, 0, 5, 7];
    }
  }

  G.botGoals = function () { var g = G.goalAt(G.S.goal); if (g.cur(G.S) >= g.need) { G.S.money += G.goalReward(g); G.S.goal++; } };

  G.dump = function () {
    var S = G.S;
    return JSON.stringify({
      t: Math.round(S.stats.time), money: Math.floor(S.money), view: S.view, yard: S.yard.stock,
      mill: S.mill, bridge: S.bridgeLvl, areas: S.areas, mach: S.mach, belt: S.belt, helpers: S.helpers,
      bays: S.bays.map(function (b) { return { n: b.n, cash: b.cash, rem: b.remaining, angry: b.angry }; }),
      shop: S.shop, load: S.player.load, pos: [Math.round(S.player.x), Math.round(S.player.y)],
      stats: S.stats, pads: S.pads, goal: S.goal, stars: S.stars, prog: G.World.progress(), doneAt: G.rt.doneAt || 0
    });
  };

  // ---------- Start ----------
  function start() {
    params = new URLSearchParams(window.location.search);
    frame = document.getElementById('frame');
    canvas = document.getElementById('game');
    overlay = document.getElementById('overlay');
    octx = overlay.getContext('2d');

    var testing = params.has('fresh') || params.has('ff') || params.has('demo') || params.has('bot') || params.has('stars');
    G.nosave = testing || params.has('money') || params.has('load') || params.has('px');
    G.S = testing ? G.newState() : G.load();
    if (params.has('stars')) { G.S.stars = parseInt(params.get('stars'), 10) || 0; G.S.money = C.START_MONEY * G.mineAt(G.S.stars).cost; }
    G.applyMine();
    G.Models.recolor = G.mine().def.recolor || {};
    if (!G.R3.init(canvas)) document.getElementById('nogl').hidden = false;
    if (params.has('demo')) demo(params.get('demo'));
    if (params.has('money')) G.S.money = parseInt(params.get('money'), 10) || 0;
    if (params.has('load')) G.S.player.load = [parseInt(params.get('load'), 10) || 0, 0, 0, 0];
    if (params.has('px')) { G.S.player.x = parseFloat(params.get('px')); G.S.player.y = parseFloat(params.get('py')); }

    G.rt = { silent: false };
    resize();
    G.Mill.init();
    G.World.init();
    if (G.R3.ok) { G.Mill3D.init(); G.World3D.init(); }
    G.audio.setEnabled(G.S.sound);
    G.UI.init();
    G.input.init(canvas);

    if (params.has('ff')) {
      var sec = parseFloat(params.get('ff')) || 0, h = 1 / 30;
      G.rt.silent = true;
      G.input.bot = true;
      for (var t = 0; t < sec; t += h) {
        G.bot(h); G.botGoals(); G.Mill.update(h); G.World.update(h);
        if (!G.rt.doneAt && (t % 5) < h) { var pg = G.World.progress(); if (pg[0] >= pg[1]) G.rt.doneAt = Math.round(t); }
      }
      G.rt.silent = false;
      G.input.bot = params.get('bot') === '1';
      G.input.dx = 0; G.input.dy = 0;
    } else if (params.get('bot') === '1') G.input.bot = true;
    // Abwesenheit nachholen: kurz echt weiterrechnen, den Rest aus dem gemessenen Ertrag hochrechnen
    var gone = params.has('away') ? parseFloat(params.get('away')) || 0 : ((testing || !G.S.last) ? 0 : (Date.now() - G.S.last) / 1000);
    if (gone > 90) {
      var res = offline(gone);
      if (res.gain > 0) G.UI.showAway(res);
    }
    if (params.has('view')) G.S.view = params.get('view');
    if (params.has('open')) { var ob = document.getElementById(params.get('open') === 'menu' ? 'btnMenu' : 'btnShop'); if (ob) ob.click(); }
    if (params.has('dbg') || params.has('ff')) {
      var pre = document.createElement('pre');
      pre.id = 'dbg';
      pre.textContent = G.dump();
      if (!params.has('dbg')) pre.style.display = 'none';
      frame.appendChild(pre);
    }

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { G.input.clear(); if (!G.nosave) G.save(); }
      else last = window.performance.now();
    });
    window.addEventListener('pagehide', function () { if (!G.nosave) G.save(); });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

    if ('serviceWorker' in navigator && !testing && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline-Modus nicht verfügbar */ });
    }

    G.rt.hint = G.World.computeHint();
    G.UI.update();
    render();
    last = window.performance.now();
    window.requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
