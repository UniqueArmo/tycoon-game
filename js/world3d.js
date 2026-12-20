'use strict';
/* Erzhammer – 3D-Darstellung des Hofs */
(function () {
  var G = window.G, C = G.CFG, M = G.MAP, T = window.THREE, R = G.R3, D = G.D;
  var W3 = G.World3D = {};
  var scene, cam, sun, batch, o = {};
  var VIEW = 380;

  var COL = {
    plat: '#efd5a2', rough: '#e2c08c', cliff: '#bb8450', water: '#41b3c2', waterL: '#8fdde4',
    yard: '#d9b780', yardB: '#b8905c', road: '#a88a66', roadL: '#d2b892', mesa: '#d2a366', mesaF: '#ad7743',
    ui: '#1d2b45', uiL: '#2c4066', cream: '#fff4d6'
  };
  var THEME = [
    { top: '#cf7f5f', dark: '#8a432e', lamp: '#ffb347' },
    { top: '#86a2bd', dark: '#48627c', lamp: '#8be0ff' },
    { top: '#78b98a', dark: '#3b724c', lamp: '#d4ff8a' }
  ];
  var TRUCK = ['#3d7ea6', '#7b5ea7', '#c2553f'];

  function clear(g) { while (g.children.length) g.remove(g.children[0]); }
  function hatCol() {
    var cur = G.S.hats.cur;
    for (var i = 0; i < G.HATS.length; i++) if (G.HATS[i].id === cur) return G.HATS[i].col;
    return '#ffd23f';
  }

  // ---------- Gelände ----------
  function ground() {
    var nc = { noCast: true }, i;
    R.box(scene, 5000, 120, 1600, COL.plat, 700, -60, -400, nc);          // Nordplateau (z -1200..400)
    R.box(scene, 5000, 120, 1700, COL.plat, 700, -60, 1378, nc);          // Südplateau (z 528..2228)
    R.box(scene, 5000, 70, 2, COL.cliff, 700, -35, 401, nc);              // Felswand
    R.box(scene, 5000, 6, 140, COL.water, 700, -62, 464, nc);             // Fluss
    o.ripples = [];
    for (i = 0; i < 14; i++) {
      var rp = R.box(scene, 22, 0.6, 2.6, COL.waterL, i * 130 - 300, -58.6, 425 + (i % 4) * 24, { noCast: true, noRecv: true });
      o.ripples.push(rp);
    }
    R.box(scene, 5000, 46, 900, COL.mesa, 700, 23, -424, nc);             // Tafelberg (z ..26)
    R.box(scene, 5000, 46, 2, COL.mesaF, 700, 23, 27, nc);
    R.box(scene, 5000, 1.2, 114, COL.road, 700, 0.1, 995, nc);            // Straße
    for (i = -8; i < 40; i++) R.box(scene, 30, 0.5, 4, COL.roadL, i * 64, 0.75, 1003, { noCast: true, noRecv: true });
    R.box(scene, 700, 1, 346, COL.rough, -320, 0.1, 227, nc);
    R.box(scene, 700, 1, 410, COL.rough, -320, 0.1, 733, nc);
    R.box(scene, 3000, 1, 346, COL.rough, 2110, 0.1, 227, nc);
    o.roughEast = R.box(scene, 3000, 1, 410, COL.rough, 0, 0.1, 733, nc);

    // Kiesel als Bodenstruktur
    var list = [];
    for (i = 0; i < M.specks.length; i++) {
      var sp = M.specks[i];
      if ((sp.y > 392 && sp.y < 532) || sp.y > 930) continue;
      list.push({ x: sp.x, y: 0.6, z: sp.y, s: 0.16 + sp.r * 0.07, sy: 0.5, ry: sp.x });
    }
    var geo = R.rockGeo(0, 5, 0.3), mesh = new T.InstancedMesh(geo, R.mat('#d7b57f'), list.length), d = new T.Object3D();
    for (i = 0; i < list.length; i++) {
      var s = list[i], k = s.s * 7;
      d.position.set(s.x, s.y, s.z); d.rotation.set(0, s.ry, 0); d.scale.set(k, k * 0.5, k); d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    }
    mesh.receiveShadow = true; mesh.frustumCulled = false;
    scene.add(mesh);
  }

  function yard() {
    var Y = M.yard, cx = Y.x + Y.w / 2, cz = Y.y + Y.d / 2, i;
    R.box(scene, Y.w + 12, 3, Y.d + 12, COL.yardB, cx, 0.2, cz, { noCast: true });
    R.box(scene, Y.w, 3, Y.d, COL.yard, cx, 0.6, cz, { noCast: true });
    var rnd = G.rng(4242), list = [];
    for (i = 0; i < M.pile.length; i++) {
      var p = M.pile[i], sc = 1.05 + rnd() * 0.45;
      list.push({ x: p.x, y: 2.1 + sc * 4.4, z: p.y, s: sc, rx: rnd() * 6, ry: rnd() * 6, rz: rnd() * 6 });
    }
    o.pile = R.staticItems(scene, 0, list);
  }

  function millBuilding() {
    var b = M.millB, cx = b.x + b.w / 2, cz = b.y + b.d / 2, g = new T.Group();
    R.box(g, b.w, b.h, b.d, '#5d7890', cx, b.h / 2, cz);
    R.box(g, b.w + 6, 8, b.d + 6, '#44596d', cx, 4, cz);
    R.box(g, b.w - 14, 3, b.d - 14, '#6d8aa3', cx, b.h + 1.5, cz, { noCast: true });
    R.box(g, b.w + 0.6, 8, 1, '#ffcb3d', cx, b.h - 4, b.y + b.d + 0.4, { noCast: true });
    var ct = R.canvasTex(512, 72);
    ct.ctx.fillStyle = '#44596d'; ct.ctx.fillRect(0, 0, 512, 72);
    D.text(ct.ctx, 'HAMMERWERK', 256, 38, 50, '#fff4d6');
    ct.tex.needsUpdate = true;
    var sign = new T.Mesh(new T.PlaneGeometry(132, 18.5), new T.MeshBasicMaterial({ map: ct.tex }));
    sign.position.set(cx, 26, b.y + b.d + 0.6);
    g.add(sign);
    // Schütte zum Erzhaufen
    var ch = R.box(g, 30, 4, 34, '#8a98a8', 320, 20, b.y + b.d + 12);
    ch.rotation.x = 0.7;
    R.box(g, 34, 14, 6, '#5b6878', 320, 30, b.y + b.d + 2);
    // Zierhammer auf dem Dach
    o.roofHammer = new T.Group();
    o.roofHammer.position.set(b.x + 40, b.h + 8, cz);
    R.cyl(o.roofHammer, 3, 3, 36, 8, '#d7a05c', 0, 0, 18).rotation.x = Math.PI / 2;
    R.cyl(o.roofHammer, 9, 9, 20, 12, '#b8c3cf', 0, 0, 36);
    R.box(g, 10, 10, 10, '#e76f51', b.x + 40, b.h + 5, cz);
    g.add(o.roofHammer);
    o.millLamp = R.sphere(g, 4.5, '#7dffa0', b.x + b.w - 16, 30, b.y + b.d + 1, { noCast: true, material: new T.MeshBasicMaterial({ color: 0x7dffa0 }) });
    scene.add(g);
  }

  // ---------- Brücke ----------
  function buildBridge(lvl) {
    var g = o.bridge, i, z, side;
    clear(g);
    if (lvl === 0) {
      for (i = 0; i < 14; i++) {
        z = 397 + i * 10.2;
        var t = (z - 392) / 138, sag = -6 * Math.sin(Math.PI * t);
        R.box(g, 58, 3, 8.8, i % 2 ? '#c08a52' : '#ad7841', 320 + ((i * 7) % 5 - 2), sag - 1.2, z);
      }
      [289, 351].forEach(function (x) {
        R.box(g, 5, 26, 5, '#8a6238', x, 11, 391);
        R.box(g, 5, 26, 5, '#8a6238', x, 11, 531);
        for (var j = 0; j < 8; j++) {
          var t0 = j / 8, t1 = (j + 1) / 8;
          var y0 = 20 - 12 * Math.sin(Math.PI * t0), y1 = 20 - 12 * Math.sin(Math.PI * t1);
          var z0 = 391 + t0 * 140, z1 = 391 + t1 * 140;
          var seg = R.box(g, 2, 2, Math.hypot(z1 - z0, y1 - y0) + 0.5, '#7b5a36', x, (y0 + y1) / 2, (z0 + z1) / 2, { noCast: true });
          seg.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
        }
      });
    } else {
      R.box(g, 78, 7, 152, '#8f6238', 320, -3, 461);
      for (i = 0; i < 12; i++) R.box(g, 70, 1, 11, i % 2 ? '#d09a5e' : '#c28b50', 320, 0.9, 394 + i * 12.2, { noCast: true });
      for (side = 0; side < 2; side++) {
        var x = side ? 357 : 283;
        R.box(g, 5, 4, 152, '#a57444', x, 17, 461);
        for (i = 0; i < 5; i++) R.box(g, 5, 18, 5, '#7a5230', x, 9, 390 + i * 35.5);
        R.box(g, 9, 62, 9, '#6d4a2a', side ? 348 : 292, -36, 432);
        R.box(g, 9, 62, 9, '#6d4a2a', side ? 348 : 292, -36, 496);
      }
    }
  }

  function signTex(warn) {
    var ct = R.canvasTex(208, 120), c = ct.ctx, lim = G.World.bridgeLimit();
    D.fillRR(c, 4, 4, 200, 112, 22, warn ? '#e2453a' : '#fff4d6');
    c.strokeStyle = warn ? '#8c1c14' : '#7a5230'; c.lineWidth = 9; D.rr(c, 4, 4, 200, 112, 22); c.stroke();
    D.text(c, 'MAX', 104, 36, 32, warn ? '#fff' : '#7a5230');
    D.text(c, lim + ' kg', 104, 80, 50, warn ? '#fff' : '#3a2a18');
    ct.tex.needsUpdate = true;
    return ct.tex;
  }
  function signs() {
    o.signs = [];
    [[376, 384], [262, 548]].forEach(function (p) {
      R.box(scene, 3.4, 30, 3.4, '#7a5230', p[0], 15, p[1]);
      var m = new T.Mesh(new T.PlaneGeometry(52, 30), new T.MeshBasicMaterial({ transparent: true }));
      m.rotation.y = -Math.PI / 4;
      m.position.set(p[0], 42, p[1]);
      scene.add(m);
      o.signs.push(m);
    });
    o.signLim = -1;
  }

  // ---------- Maschinen ----------
  function nameTex(name, bg) {
    var ct = R.canvasTex(512, 64);
    ct.ctx.fillStyle = bg; ct.ctx.fillRect(0, 0, 512, 64);
    D.text(ct.ctx, name.toUpperCase(), 256, 34, 40, 'rgba(255,255,255,.92)');
    ct.tex.needsUpdate = true;
    return ct.tex;
  }
  function buildMachine(s) {
    var m = M.mach(s), th = THEME[s], pf = M.plat(s), hp = M.hopper(s), g = new T.Group(), a = { g: g }, i;
    var cx = m.x + m.w / 2, cz = m.y + m.d / 2, fz = m.y + m.d;
    R.box(g, pf.w + 10, 4, pf.d + 10, '#a79d8b', pf.x + pf.w / 2, 0.4, pf.y + pf.d / 2, { noCast: true });
    R.box(g, pf.w + 4, 4, pf.d + 4, '#ddd5c5', pf.x + pf.w / 2, 1.2, pf.y + pf.d / 2, { noCast: true });
    R.box(g, m.w + 6, 8, m.d + 6, th.dark, cx, 4, cz);
    a.body = R.box(g, m.w, m.h, m.d, th.top, cx, m.h / 2, cz);
    R.box(g, 52, 38, 3, '#261a17', cx, 19, fz + 0.4, { noCast: true });
    a.glowMat = new T.MeshBasicMaterial({ color: new T.Color(th.lamp), transparent: true, opacity: 0 });
    R.box(g, 44, 30, 1, th.lamp, cx, 16, fz + 2.2, { noCast: true, noRecv: true, material: a.glowMat });
    R.box(g, 44, 3, 24, '#8a98a8', cx, 7, fz + 10).rotation.x = 0.38;
    R.cyl(g, 26, 14, 24, 14, '#8a98a8', hp.x, m.h + 12, hp.y);
    R.cyl(g, 22, 22, 1.2, 14, '#1f2630', hp.x, m.h + 24.2, hp.y, { noCast: true });
    a.lampMat = new T.MeshBasicMaterial({ color: 0xffb347 });
    R.sphere(g, 4, '#fff', m.x + 14, 14, fz + 1, { noCast: true, material: a.lampMat });
    var sign = new T.Mesh(new T.PlaneGeometry(112, 14), new T.MeshBasicMaterial({ map: nameTex(C.STAGES[s].name, th.dark) }));
    sign.position.set(cx, 47, fz + 0.5);
    g.add(sign);
    if (s === 0) {
      R.cyl(g, 12, 15, 48, 12, '#93503a', m.x + m.w - 30, m.h + 24, m.y + 26);
      R.cyl(g, 15, 15, 6, 12, '#7a3b2a', m.x + m.w - 30, m.h + 48, m.y + 26);
      a.smoke = [];
      for (i = 0; i < 8; i++) {
        var sm = R.sphere(g, 1, '#fff', 0, 0, 0, { noCast: true, noRecv: true, material: new T.MeshBasicMaterial({ color: 0xf7f2ec, transparent: true, opacity: 0.5, depthWrite: false }) });
        sm.visible = false;
        a.smoke.push(sm);
      }
    } else if (s === 1) {
      var px = m.x + m.w - 42, pz = m.y + 36;
      R.box(g, 6, 46, 6, th.dark, px - 21, m.h + 23, pz);
      R.box(g, 6, 46, 6, th.dark, px + 21, m.h + 23, pz);
      R.box(g, 54, 8, 14, '#5f7b97', px, m.h + 46, pz);
      R.box(g, 40, 5, 28, '#3b5068', px, m.h + 2.5, pz);
      a.press = R.box(g, 30, 20, 22, '#f0c24b', px, m.h + 30, pz);
      a.pressY = m.h + 30;
    } else {
      a.gear = new T.Group();
      a.gear.position.set(m.x + m.w - 46, m.h + 7, m.y + 40);
      R.cyl(a.gear, 20, 20, 8, 16, '#f0c24b', 0, 0, 0);
      R.cyl(a.gear, 7, 7, 11, 10, '#a8761a', 0, 0, 0);
      for (i = 0; i < 8; i++) {
        var tooth = R.box(a.gear, 8, 8, 9, '#f0c24b', Math.cos(i / 8 * Math.PI * 2) * 22, 0, Math.sin(i / 8 * Math.PI * 2) * 22);
        tooth.rotation.y = -i / 8 * Math.PI * 2;
      }
      g.add(a.gear);
      R.cyl(g, 9, 9, 30, 10, '#4f8f63', m.x + 96, m.h + 15, m.y + 22);
    }
    // fertige Ware auf der Plattform
    var rnd = G.rng(900 + s), list = [], half = R.itemHalf[s + 1];
    for (i = 0; i < C.OUT_CAP; i++) {
      var sl = M.platSlots[i], layer = Math.floor(i / 48);
      list.push({ x: pf.x + sl.x, y: 3.4 + half + layer * (half * 2 + 0.5), z: pf.y + sl.y, ry: rnd() * 0.8 - 0.4 });
    }
    a.out = R.staticItems(g, s + 1, list);
    // Bauplatz-Umriss
    a.site = new T.Group();
    var z0 = m.y - 10, z1 = pf.y + pf.d + 16, zc = (z0 + z1) / 2;
    R.box(a.site, m.w, 1.2, 3, '#b98a55', cx, 0.6, z0, { noCast: true });
    R.box(a.site, m.w, 1.2, 3, '#b98a55', cx, 0.6, z1, { noCast: true });
    R.box(a.site, 3, 1.2, z1 - z0, '#b98a55', m.x, 0.6, zc, { noCast: true });
    R.box(a.site, 3, 1.2, z1 - z0, '#b98a55', m.x + m.w, 0.6, zc, { noCast: true });
    scene.add(g); scene.add(a.site);
    return a;
  }

  // ---------- Förderbänder ----------
  function beltStripeTex() {
    var ct = R.canvasTex(32, 32), c = ct.ctx;
    c.fillStyle = '#2f3643'; c.fillRect(0, 0, 32, 32);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(0, 0, 6, 32);
    ct.tex.needsUpdate = true;
    return ct;
  }
  function buildBelt(s) {
    var pts = M.beltPath(s), g = new T.Group(), a = { g: g, tex: [] }, i;
    for (i = 1; i < pts.length; i++) {
      var p0 = pts[i - 1], p1 = pts[i], dx = p1.x - p0.x, dz = p1.y - p0.y, len = Math.hypot(dx, dz);
      var seg = new T.Group();
      seg.position.set((p0.x + p1.x) / 2, 0, (p0.y + p1.y) / 2);
      seg.rotation.y = -Math.atan2(dz, dx);
      R.box(seg, len + 22, 5, 26, '#566273', 0, 7.5, 0);
      R.box(seg, len + 22, 4, 3, '#7f8c9c', 0, 11, 13, { noCast: true });
      R.box(seg, len + 22, 4, 3, '#7f8c9c', 0, 11, -13, { noCast: true });
      var ct = beltStripeTex();
      ct.tex.wrapS = T.RepeatWrapping; ct.tex.repeat.set((len + 20) / 16, 1);
      var top = new T.Mesh(new T.PlaneGeometry(len + 20, 20), new T.MeshLambertMaterial({ map: ct.tex }));
      top.rotation.x = -Math.PI / 2; top.position.y = 10.2; top.receiveShadow = true;
      seg.add(top);
      a.tex.push(ct.tex);
      for (var l = -len / 2 + 14; l < len / 2; l += 46) {
        var wx = seg.position.x + Math.cos(-seg.rotation.y) * l, wz = seg.position.z + Math.sin(-seg.rotation.y) * l;
        var over = wz > 402 && wz < 526;
        if (over) R.box(g, 5, 66, 5, '#4a5563', wx, -28, wz);
        else { R.box(g, 4, 6, 4, '#4a5563', wx - 8, 3, wz, { noCast: true }); R.box(g, 4, 6, 4, '#4a5563', wx + 8, 3, wz, { noCast: true }); }
      }
      g.add(seg);
    }
    R.box(g, 32, 14, 26, '#8a98a8', pts[0].x, 12, pts[0].y);
    scene.add(g);
    return a;
  }

  // ---------- Ausbau-Felder, Marken, Kasse ----------
  function drawPad(a) {
    var p = a.p, S = G.S, cost = G.World.padCost(p), paid = S.pads[p.id] || 0;
    var active = G.rt.activePad === p, afford = S.money >= cost - paid;
    var key = cost + '|' + paid + '|' + afford + '|' + active;
    if (a.key === key) return;
    a.key = key;
    var c = a.ct.ctx;
    c.clearRect(0, 0, 144, 144);
    c.save();
    c.translate(72, 72); c.scale(2.2, 2.2);
    c.fillStyle = 'rgba(40,25,10,.25)'; c.beginPath(); c.arc(0, 1.5, 31, 0, Math.PI * 2); c.fill();
    c.fillStyle = active ? COL.uiL : COL.ui; c.beginPath(); c.arc(0, 0, 30, 0, Math.PI * 2); c.fill();
    c.strokeStyle = afford ? '#ffcb3d' : 'rgba(255,244,214,.4)'; c.lineWidth = 3;
    c.setLineDash([7, 6]); c.beginPath(); c.arc(0, 0, 25.5, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    if (paid > 0) {
      c.strokeStyle = '#7dffa0'; c.lineWidth = 4.5; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, 25.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (paid / cost)); c.stroke();
      c.lineCap = 'butt';
    }
    D.icon(c, p.icon, 0, -8, COL.cream);
    var label = G.fmtShort(cost - paid);
    c.font = '800 13px ' + D.FONT;
    var tw = c.measureText(label).width + 13;
    D.coin(c, -tw / 2 + 4, 13, 4.8);
    D.text(c, label, 6.5, 13.5, 13, afford ? '#9af0c0' : '#fff');
    c.restore();
    a.ct.tex.needsUpdate = true;
  }
  function pads() {
    o.pads = G.World.pads.map(function (p) {
      var ct = R.canvasTex(144, 144);
      var d = R.decal(scene, 78, ct, p.x, 1.6, p.y);
      d.visible = false;
      return { p: p, ct: ct, d: d, key: null };
    });
  }
  function marks() {
    var ct = R.canvasTex(128, 128), c = ct.ctx;
    c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(64, 64, 52, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 8; c.setLineDash([20, 14]);
    c.beginPath(); c.arc(64, 64, 52, 0, Math.PI * 2); c.stroke();
    ct.tex.needsUpdate = true;
    o.inMarks = []; o.bayMarks = [];
    for (var s = 0; s < 3; s++) {
      var im = M.inMark(s), mk = M.mark(s);
      o.inMarks.push(R.decal(scene, 60, ct, im.x, 1.5, im.y));
      o.bayMarks.push(R.decal(scene, 62, ct, mk.x, 1.5, mk.y));
    }
  }
  function cash() {
    o.cash = [];
    for (var s = 0; s < 3; s++) {
      var cp = M.cashPad(s), g = new T.Group(), list = [], i;
      R.box(g, 82, 4, 62, '#8f5f33', cp.x, 0.6, cp.y, { noCast: true });
      R.box(g, 76, 4, 56, '#bd8a55', cp.x, 1.4, cp.y, { noCast: true });
      for (i = 0; i < 54; i++) {
        var col = i % 6, row = Math.floor(i / 6) % 3, lay = Math.floor(i / 18);
        list.push({ x: cp.x - 28 + col * 11.2, y: 4.5 + lay * 2.2, z: cp.y - 14 + row * 14 });
      }
      var coins = R.staticItems(g, 4, list);
      scene.add(g);
      o.cash.push({ g: g, coins: coins });
    }
  }

  // ---------- LKW ----------
  function buildTruck(s) {
    var g = new T.Group(), col = TRUCK[s], a = { g: g }, i;
    R.box(g, 150, 5, 36, '#2b2f3a', -1, 11, 0);
    R.box(g, 102, 3, 44, col, -25, 15, 0);
    R.box(g, 102, 18, 3, col, -25, 24, 21);
    R.box(g, 102, 18, 3, col, -25, 24, -21);
    R.box(g, 3, 18, 44, col, -76, 24, 0);
    R.box(g, 3, 18, 44, col, 26, 24, 0);
    R.box(g, 44, 34, 40, '#f6f0e0', 52, 30, 0);
    R.box(g, 2, 14, 32, '#35506e', 74.2, 36, 0, { noCast: true });
    R.box(g, 18, 13, 41, '#35506e', 62, 36.5, 0, { noCast: true });
    R.box(g, 3, 5, 8, '#ffd86b', 74.4, 19, 13, { noCast: true });
    R.box(g, 3, 5, 8, '#ffd86b', 74.4, 19, -13, { noCast: true });
    a.wheels = [];
    [[-52, 20], [-30, 20], [50, 20], [-52, -20], [-30, -20], [50, -20]].forEach(function (w) {
      var wh = R.cyl(g, 10, 10, 7, 14, '#23252e', w[0], 10, w[1]);
      wh.rotation.x = Math.PI / 2;
      a.wheels.push(wh);
    });
    var list = [], half = R.itemHalf[s + 1];
    for (i = 0; i < 42; i++) {
      var c = i % 7, r = Math.floor(i / 7) % 3, lay = Math.floor(i / 21);
      list.push({ x: -66 + c * 13.6, y: 16.6 + half + lay * (half * 2 + 0.4), z: -13 + r * 13, ry: (i * 37 % 10) * 0.07 });
    }
    a.load = R.staticItems(g, s + 1, list);
    // Parkbucht-Markierung
    a.bay = new T.Group();
    var bx = M.bayX(s), pz = M.road.parkY;
    R.box(a.bay, 170, 0.5, 3, COL.cream, bx, 0.9, pz - 30, { noCast: true, noRecv: true });
    R.box(a.bay, 170, 0.5, 3, COL.cream, bx, 0.9, pz + 28, { noCast: true, noRecv: true });
    R.box(a.bay, 3, 0.5, 58, COL.cream, bx - 85, 0.9, pz - 1, { noCast: true, noRecv: true });
    R.box(a.bay, 3, 0.5, 58, COL.cream, bx + 85, 0.9, pz - 1, { noCast: true, noRecv: true });
    scene.add(g); scene.add(a.bay);
    return a;
  }

  function fence() {
    var g = o.fence = new T.Group();
    for (var z = 540; z <= 930; z += 30) R.box(g, 6, 20, 6, '#8f6238', 0, 10, z);
    R.box(g, 3, 3, 392, '#b98550', 0, 14, 735);
    R.box(g, 3, 3, 392, '#b98550', 0, 7, 735);
    scene.add(g);
  }

  function decor() {
    var cacti = [], rocks = [], i, d;
    for (i = 0; i < M.decor.length; i++) { d = M.decor[i]; (d.t === 'cactus' ? cacti : rocks).push(d); }
    // Deko, die auf dem Tafelberg steht (y < 46), wird angehoben
    function baseY(dd) { return dd.y < 26 ? 46 : 0; }
    var dm = new T.Object3D(), green = R.mat('#3f9463');
    var trunk = new T.InstancedMesh(new T.CylinderGeometry(4.6, 5.2, 32, 8), green, cacti.length);
    var arm = new T.InstancedMesh(new T.BoxGeometry(5, 14, 5), green, cacti.length * 2);
    var bar = new T.InstancedMesh(new T.BoxGeometry(9, 4.5, 4.5), green, cacti.length * 2);
    for (i = 0; i < cacti.length; i++) {
      d = cacti[i];
      var s = d.s, y0 = baseY(d);
      dm.rotation.set(0, 0, 0); dm.scale.set(s, s, s);
      dm.position.set(d.x, y0 + 16 * s, d.y); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix);
      dm.position.set(d.x - 11 * s, y0 + 21 * s, d.y); dm.updateMatrix(); arm.setMatrixAt(i * 2, dm.matrix);
      dm.position.set(d.x + 11 * s, y0 + 25 * s, d.y); dm.updateMatrix(); arm.setMatrixAt(i * 2 + 1, dm.matrix);
      dm.position.set(d.x - 7 * s, y0 + 15 * s, d.y); dm.updateMatrix(); bar.setMatrixAt(i * 2, dm.matrix);
      dm.position.set(d.x + 7 * s, y0 + 19 * s, d.y); dm.updateMatrix(); bar.setMatrixAt(i * 2 + 1, dm.matrix);
    }
    [trunk, arm, bar].forEach(function (m) { m.castShadow = true; m.frustumCulled = false; scene.add(m); });
    var rock = new T.InstancedMesh(R.rockGeo(0, 21, 0.4), R.mat('#c59665'), rocks.length);
    for (i = 0; i < rocks.length; i++) {
      d = rocks[i];
      var k = 11 * d.s;
      dm.position.set(d.x, baseY(d) + k * 0.45, d.y); dm.rotation.set(d.v, d.x, d.v * 2); dm.scale.set(k, k * 0.75, k);
      dm.updateMatrix(); rock.setMatrixAt(i, dm.matrix);
    }
    rock.castShadow = true; rock.receiveShadow = true; rock.frustumCulled = false;
    scene.add(rock);
  }

  // ---------- Start ----------
  W3.init = function () {
    scene = new T.Scene();
    scene.background = new T.Color('#e9cc98');
    cam = R.makeCam();
    sun = R.makeLights(scene);
    ground(); yard(); millBuilding();
    o.bridge = new T.Group(); scene.add(o.bridge); o.bridgeLvl = -1;
    signs();
    o.mach = [buildMachine(0), buildMachine(1), buildMachine(2)];
    o.belts = [null, null, null];
    pads(); marks(); cash();
    o.trucks = [buildTruck(0), buildTruck(1), buildTruck(2)];
    fence(); decor();
    o.player = R.makePerson(scene, '#2a9d8f', '#ffd23f', '#e76f51', '#f2c7a0');
    o.helpers = [];
    batch = new R.Batch(scene, [460, 460, 460, 460, 80]);
    W3.cam = cam;
  };

  function pathAt(pts, d) {
    for (var i = 1; i < pts.length; i++) {
      var seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (d <= seg) return { x: G.lerp(pts[i - 1].x, pts[i].x, d / seg), y: G.lerp(pts[i - 1].y, pts[i].y, d / seg) };
      d -= seg;
    }
    return null;
  }

  // ---------- Bild ----------
  W3.draw = function () {
    var S = G.S, rt = G.rt, Wd = G.World, t = rt.time, s, i;
    var P = S.player, L = P.load, ww = Wd.worldW();

    // Gelände
    for (i = 0; i < o.ripples.length; i++) {
      var rp = o.ripples[i];
      rp.position.x = ((i * 130 + t * (12 + (i % 3) * 5)) % 1800) - 300 + rt.cam.x - 600;
    }
    o.roughEast.position.x = ww - 12 + 1500;
    o.fence.position.x = ww - 20;
    o.pile.count = Wd.pileCount();
    o.millLamp.material.color.set(rt.mill.blocked ? 0xff5a4d : 0x7dffa0);
    o.roofHammer.rotation.x = rt.mill.blocked ? -0.9 : -0.9 + Math.abs(Math.sin(t * 3.2 * G.Mill.speedMult())) * 1.3;

    if (o.bridgeLvl !== S.bridgeLvl) { o.bridgeLvl = S.bridgeLvl; buildBridge(S.bridgeLvl); }
    o.bridge.position.x = rt.wobble > 0 ? Math.sin(t * 40) * 3 * rt.wobble : 0;
    o.bridge.rotation.z = rt.wobble > 0 ? Math.sin(t * 31) * 0.03 * rt.wobble : 0;

    var lim = Wd.bridgeLimit(), tot = Wd.total(L);
    if (o.signLim !== lim) { o.signLim = lim; o.signTex = [signTex(false), signTex(true)]; }
    var warn = tot > lim && P.y < 400 && Math.floor(t * 5) % 2 === 0;
    for (i = 0; i < o.signs.length; i++) {
      var tx = o.signTex[warn ? 1 : 0];
      if (o.signs[i].material.map !== tx) { o.signs[i].material.map = tx; o.signs[i].material.needsUpdate = true; }
    }

    // Maschinen, Bänder, Marken
    for (s = 0; s < 3; s++) {
      var a = o.mach[s], mc = S.mach[s], rm = rt.mach[s], area = S.areas > s, act = rm.active > 0;
      a.g.visible = area && mc.built;
      a.site.visible = area && !mc.built;
      o.inMarks[s].visible = a.g.visible;
      if (a.g.visible) {
        a.out.count = Math.min(mc.output, C.OUT_CAP);
        a.glowMat.opacity = act ? 0.7 + Math.sin(rm.anim * 18) * 0.2 : 0;
        a.lampMat.color.set(act ? 0x7dffa0 : 0xffb347);
        a.body.scale.y = act ? 1 + Math.sin(rm.anim * 26) * 0.012 : 1;
        if (a.press) a.press.position.y = a.pressY - (act ? Math.abs(Math.sin(rm.anim * 9)) * 13 : 0);
        if (a.gear) a.gear.rotation.y = rm.anim * 3;
        if (a.smoke) {
          for (i = 0; i < a.smoke.length; i++) {
            var sm = rt.smoke[i], mesh = a.smoke[i];
            if (!sm) { mesh.visible = false; continue; }
            var k = sm.t / sm.dur;
            mesh.visible = true;
            mesh.position.set(sm.x + k * 12 + Math.sin(sm.t * 3 + i) * 3, sm.z + k * 52, sm.y);
            mesh.scale.setScalar(sm.r + k * 9);
            mesh.material.opacity = 0.55 * (1 - k);
          }
        }
        var on = L[s] > 0, sc = on ? 1 + Math.sin(t * 6) * 0.07 : 1;
        o.inMarks[s].scale.set(sc, 1, sc);
        o.inMarks[s].userData.mesh.material.opacity = on ? 1 : 0.55;
      }
      var hasBelt = S.belt[s] > 0 && mc.built;
      if (hasBelt && !o.belts[s]) o.belts[s] = buildBelt(s);
      if (o.belts[s]) {
        o.belts[s].g.visible = hasBelt;
        for (i = 0; i < o.belts[s].tex.length; i++) o.belts[s].tex[i].offset.x = -rt.beltPhase[s] / 16;
      }
    }

    // Ausbau-Felder
    for (i = 0; i < o.pads.length; i++) {
      var pa = o.pads[i], vis = Wd.padVisible(pa.p);
      pa.d.visible = vis;
      if (!vis) continue;
      pa.d.position.x = pa.p.x; pa.d.position.z = pa.p.y;
      drawPad(pa);
      var aff = S.money >= Wd.padRemaining(pa.p), ps = aff ? 1 + Math.sin(t * 5) * 0.05 : 1;
      pa.d.scale.set(ps, 1, ps);
    }

    // LKW, Kasse
    for (s = 0; s < 3; s++) {
      var tr = o.trucks[s], st = rt.trucks[s], active = Wd.bayActive(s);
      tr.bay.visible = active;
      o.bayMarks[s].visible = active;
      o.cash[s].g.visible = active;
      tr.g.visible = active && st.state !== 'gone';
      if (active) {
        var moving = st.state === 'arriving' || st.state === 'leaving';
        tr.g.position.set(st.x, moving ? Math.abs(Math.sin(t * 30)) * 0.8 : 0, st.y);
        tr.load.count = Math.ceil(G.clamp(st.load, 0, 1) * 42);
        if (moving) for (i = 0; i < tr.wheels.length; i++) tr.wheels[i].rotation.y = -st.x / 10;
        o.cash[s].coins.count = Math.min(54, Math.ceil(S.bays[s].cash / 20));
        var on2 = L[s + 1] > 0 && Wd.truckWaiting(s), sc2 = on2 ? 1 + Math.sin(t * 6) * 0.07 : 1;
        o.bayMarks[s].scale.set(sc2, 1, sc2);
        o.bayMarks[s].userData.mesh.material.opacity = on2 ? 1 : 0.55;
      }
    }

    // Figuren
    var pl = rt.pl;
    o.player.hatMat.color.set(hatCol());
    R.posePerson(o.player, P.x, P.y, pl.fx, pl.fy, pl.walk, pl.moving);
    while (o.helpers.length < rt.helpers.length) o.helpers.push(R.makePerson(scene, '#f4a259', '#f4f4f4', '#5b6878', '#e8b890'));
    for (i = 0; i < o.helpers.length; i++) {
      var h = rt.helpers[i];
      o.helpers[i].g.visible = !!h;
      if (h) R.posePerson(o.helpers[i], h.x, h.y, h.fx, h.fy, h.walk, h.moving);
    }

    // bewegliche Waren
    batch.begin();
    if (tot) R.addStack(batch, P.x, P.y, pl.fx, pl.fy, L);
    for (i = 0; i < rt.helpers.length; i++) {
      var hh = rt.helpers[i];
      if (hh.load > 0) {
        var cnt = [0, 0, 0, 0];
        cnt[hh.stage + 1] = Math.min(hh.load, 52);
        R.addStack(batch, hh.x, hh.y, hh.fx, hh.fy, cnt);
      }
    }
    for (i = 0; i < rt.fx.length; i++) {
      var f = rt.fx[i], type = f.item > 3 ? 4 : f.item;
      if (f.kind === 'fly') {
        var x1 = f.x1, y1 = f.y1, z1 = f.z1;
        if (f.tp) { var top = Wd.stackTop(); x1 = top.x; y1 = top.y; z1 = top.z; }
        var e = f.t * f.t * (3 - 2 * f.t);
        batch.add(type, G.lerp(f.x0, x1, e), G.lerp(f.z0, z1, e) + Math.sin(f.t * Math.PI) * f.arc * 1.6, G.lerp(f.y0, y1, e), f.t * 7 + i, 1);
      } else batch.add(type, f.x, f.z, f.y, f.t * 9 + i, 1);
    }
    for (s = 0; s < 3; s++) {
      if (!(S.belt[s] > 0 && S.mach[s].built) || rt.beltMove[s] <= 0) continue;
      var pts = M.beltPath(s);
      for (var dd = rt.beltPhase[s] % 30; dd < 2000; dd += 30) {
        var pp = pathAt(pts, dd);
        if (!pp) break;
        batch.add(s, pp.x, 10.4 + R.itemHalf[s], pp.y, dd, s === 0 ? 0.9 : 1);
      }
    }
    // schwebende Symbole über den Abgabestellen
    for (s = 0; s < 3; s++) {
      if (o.inMarks[s].visible) { var im = M.inMark(s); batch.add(s, im.x, 13 + Math.sin(t * 3 + s) * 2.5, im.y, t * 1.6, 1.15); }
      if (o.bayMarks[s].visible) { var mk = M.mark(s); batch.add(s + 1, mk.x, 13 + Math.sin(t * 3 + s + 2) * 2.5, mk.y, t * 1.6, 1.15); }
    }
    batch.end();

    // Kamera & Licht
    var shx = 0, shz = 0;
    if (rt.shake > 0) { shx = (Math.random() - 0.5) * rt.shake * 9; shz = (Math.random() - 0.5) * rt.shake * 9; }
    R.setCam(cam, rt.cam.x + shx, 0, rt.cam.y + shz, VIEW);
    R.aimSun(sun, rt.cam.x, rt.cam.y);
    R.renderer.render(scene, cam);
  };
})();
