'use strict';
/* Erzhammer – 3D-Darstellung des Hofs */
(function () {
  var G = window.G, C = G.CFG, M = G.MAP, T = window.THREE, R = G.R3, D = G.D, Mo = G.Models;
  var W3 = G.World3D = {};
  var scene, cam, sun, batch, o = {};
  var VIEW = 380, NS = C.NS;

  var COL = {
    plat: '#efd5a2', rough: '#e2c08c', cliff: '#bb8450', water: '#41b3c2', waterL: '#8fdde4',
    yard: '#d9b780', yardB: '#b8905c', road: '#8c8580', roadL: '#efe6d2', mesa: '#d2a366', mesaF: '#ad7743',
    ui: '#1d2b45', uiL: '#2c4066', cream: '#fff4d6'
  };
  var THEME = [
    { top: '#cf7f5f', dark: '#8a432e', lamp: '#ffb347' },
    { top: '#86a2bd', dark: '#48627c', lamp: '#8be0ff' },
    { top: '#78b98a', dark: '#3b724c', lamp: '#d4ff8a' },
    { top: '#dba63f', dark: '#8f651d', lamp: '#ffe27a' }
  ];
  var TRUCK = ['#3d7ea6', '#7b5ea7', '#c2553f', '#3f9c6b'];
  var BODY = ['kiln', 'press', 'engine', 'assembly'];

  function clear(g) { while (g.children.length) g.remove(g.children[0]); }
  function hatCol() {
    var cur = G.S.hats.cur;
    for (var i = 0; i < G.HATS.length; i++) if (G.HATS[i].id === cur) return G.HATS[i].col;
    return '#ffd23f';
  }

  // ---------- Gelände ----------
  function ground() {
    var nc = { noCast: true }, i, x;
    var sand = R.sand(COL.plat, 11), rough = R.sand(COL.rough, 12), mesa = R.sand(COL.mesa, 13);
    R.texBox(scene, 5000, 120, 1600, sand, 420, 700, -60, -400);          // Nordplateau (z -1200..400)
    R.texBox(scene, 5000, 120, 1700, sand, 420, 700, -60, 1378);          // Südplateau (z 528..2228)
    R.box(scene, 5000, 70, 2, COL.cliff, 700, -35, 401, nc);              // Felswand (hinter den Felsmodellen)
    R.box(scene, 5000, 6, 140, R.tone(COL.water, 0.8), 700, -62.4, 464, nc);           // Flussbett
    // Wasser: zwei gegeneinander laufende Wellenschichten, Schaum an den Ufern
    o.water = [waterTex(1), waterTex(2)];
    for (i = 0; i < 2; i++) {
      o.water[i].repeat.set(5000 / (i ? 330 : 240), 1);
      var wp = new T.Mesh(new T.PlaneGeometry(5000, 140), new T.MeshBasicMaterial({ map: o.water[i], transparent: true, depthWrite: false }));
      wp.rotation.x = -Math.PI / 2;
      wp.position.set(700, -59.2 + i * 0.2, 464);
      scene.add(wp);
    }
    R.texBox(scene, 5000, 46, 900, mesa, 420, 700, 23, -424);             // Tafelberg (z ..26)
    R.box(scene, 5000, 46, 2, COL.mesaF, 700, 23, 27, nc);
    // geschichtete Felswände: am Fluss und an der Kante des Tafelbergs
    var ca = [], cb = [], ma = [], mb = [], k = 0;
    for (x = -560; x < 3000; x += 160, k++) {
      (k % 2 ? cb : ca).push({ x: x, y: 0, z: 400.5 });
      (k % 2 ? ma : mb).push({ x: x + 60, y: 46, z: 27, sy: 46 / 70 });
    }
    Mo.instances(scene, 'cliff_a', ca.concat(ma));
    Mo.instances(scene, 'cliff_b', cb.concat(mb));

    R.texBox(scene, 5000, 1.2, 114, R.groundTex(COL.road, R.tone(COL.road, 1.08), R.tone(COL.road, 0.93), 14), 300, 700, 0.1, 995);   // Straße
    for (i = -8; i < 40; i++) R.box(scene, 30, 0.5, 4, COL.roadL, i * 64, 0.75, 1003, { noCast: true, noRecv: true });
    R.box(scene, 5000, 0.5, 2.6, COL.roadL, 700, 0.75, 943, { noCast: true, noRecv: true });
    R.box(scene, 5000, 0.5, 2.6, COL.roadL, 700, 0.75, 1047, { noCast: true, noRecv: true });
    R.box(scene, 5000, 2.4, 4.5, R.tone(COL.plat, 0.9), 700, 0.6, 936.5, nc);         // Bordstein
    R.texBox(scene, 700, 1, 346, rough, 420, -320, 0.1, 227);
    R.texBox(scene, 700, 1, 410, rough, 420, -320, 0.1, 733);
    R.texBox(scene, 3000, 1, 346, rough, 420, 2110, 0.1, 227);
    o.roughEast = R.texBox(scene, 3000, 1, 410, rough, 420, 0, 0.1, 733);

    // Kiesel und trockenes Gras als Bodenstruktur
    var peb = [], grass = [];
    for (i = 0; i < M.specks.length; i++) {
      var sp = M.specks[i];
      if ((sp.y > 392 && sp.y < 532) || sp.y > 926) continue;
      (i % 6 === 0 ? grass : peb).push({ x: sp.x, y: 0.4, z: sp.y, s: 0.55 + sp.r * 0.28, ry: sp.x });
    }
    Mo.instances(scene, 'pebbles', peb, nc);
    Mo.instances(scene, 'grass', grass);
  }

  function waterTex(seed) {
    var ct = R.canvasTex(256, 128), c = ct.ctx, rnd = G.rng(70 + seed), i;
    if (seed === 1) {
      var g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, R.tone(COL.water, 0.9)); g.addColorStop(0.5, R.tone(COL.water, 1.08)); g.addColorStop(1, R.tone(COL.water, 0.9));
      c.fillStyle = g; c.fillRect(0, 0, 256, 128);
      // Schaum an beiden Ufern
      c.fillStyle = 'rgba(255,255,255,.8)';
      for (i = 0; i < 26; i++) {
        var fx = i * 10 + rnd() * 6, fw = 5 + rnd() * 7;
        c.beginPath(); c.ellipse(fx, 3, fw, 2.5 + rnd() * 2.5, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(fx + 5, 125, fw, 2.5 + rnd() * 2.5, 0, 0, Math.PI * 2); c.fill();
        // dieselben Flecken am Rand wiederholen, damit die Kachel nahtlos bleibt
        c.beginPath(); c.ellipse(fx - 256, 3, fw, 3, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(fx + 5 - 256, 125, fw, 3, 0, 0, Math.PI * 2); c.fill();
      }
    }
    c.strokeStyle = seed === 1 ? 'rgba(190,240,245,.75)' : 'rgba(255,255,255,.5)';
    c.lineWidth = 2.2; c.lineCap = 'round';
    for (i = 0; i < 9; i++) {
      var x = 14 + rnd() * 200, y = 16 + rnd() * 96, w = 12 + rnd() * 22;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 3, x + w, y); c.stroke();
    }
    ct.tex.wrapS = T.RepeatWrapping;
    ct.tex.needsUpdate = true;
    return ct.tex;
  }

  function yard() {
    var Y = M.yard, cx = Y.x + Y.w / 2, cz = Y.y + Y.d / 2, i;
    R.box(scene, Y.w + 12, 3, Y.d + 12, COL.yardB, cx, 0.2, cz, { noCast: true });
    R.texBox(scene, Y.w, 3, Y.d, R.sand(COL.yard, 15), 300, cx, 0.6, cz);
    var rnd = G.rng(4242), list = [];
    for (i = 0; i < M.pile.length; i++) {
      var p = M.pile[i], sc = 1.05 + rnd() * 0.45;
      list.push({ x: p.x, y: 2.1 + sc * 4.4, z: p.y, s: sc, rx: rnd() * 6, ry: rnd() * 6, rz: rnd() * 6 });
    }
    o.pile = R.staticItems(scene, 0, list);
  }

  function millBuilding() {
    var b = M.millB, cx = b.x + b.w / 2, cz = b.y + b.d / 2, fz = b.y + b.d;
    Mo.mesh(scene, 'mill_house', cx, 0, cz);
    var ct = R.canvasTex(512, 72);
    ct.ctx.fillStyle = '#44596d'; ct.ctx.fillRect(0, 0, 512, 72);
    D.text(ct.ctx, 'HAMMERWERK', 256, 38, 50, '#fff4d6');
    ct.tex.needsUpdate = true;
    var sign = new T.Mesh(new T.PlaneGeometry(132, 18.5), new T.MeshBasicMaterial({ map: ct.tex }));
    sign.position.set(cx, 34.5, fz + 1.3);
    scene.add(sign);
    // Zierhammer auf dem Dach
    o.roofHammer = Mo.mesh(scene, 'roof_hammer', cx - 48, b.h + 8, cz);
    o.millLamp = R.sphere(scene, 3.4, '#7dffa0', cx + 72, 30, fz + 2.4, { noCast: true, material: new T.MeshBasicMaterial({ color: 0x7dffa0 }) });
  }

  // ---------- Brücke ----------
  function buildBridge(lvl) {
    clear(o.bridge);
    Mo.mesh(o.bridge, lvl === 0 ? 'bridge_rope' : 'bridge_wood');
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
      Mo.mesh(scene, 'sign_post', p[0], 0, p[1]);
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
    var m = M.mach(s), th = THEME[s], pf = M.plat(s), g = new T.Group(), a = { g: g }, i;
    var cx = m.x + m.w / 2, cz = m.y + m.d / 2, fz = m.y + m.d;
    Mo.mesh(g, 'platform', pf.x + pf.w / 2, 0, pf.y + pf.d / 2, { noCast: true });
    a.body = Mo.mesh(g, BODY[s], cx, 0, cz);
    a.glowMat = new T.MeshBasicMaterial({ color: new T.Color(th.lamp), transparent: true, opacity: 0 });
    R.box(g, 50, 36, 0.6, th.lamp, cx, 18.6, fz + 1.9, { noCast: true, noRecv: true, material: a.glowMat });
    a.lampMat = new T.MeshBasicMaterial({ color: 0xffb347 });
    R.sphere(g, 3.2, '#fff', m.x + 14, 14, fz + 2.4, { noCast: true, material: a.lampMat });
    var sign = new T.Mesh(new T.PlaneGeometry(112, 13.4), new T.MeshBasicMaterial({ map: nameTex(C.STAGES[s].name, th.dark) }));
    sign.position.set(cx, 47.6, fz + 1.3);
    g.add(sign);
    if (s === 0) {
      a.smoke = [];
      for (i = 0; i < 8; i++) {
        var sm = R.sphere(g, 1, '#fff', 0, 0, 0, { noCast: true, noRecv: true, material: new T.MeshBasicMaterial({ color: 0xf7f2ec, transparent: true, opacity: 0.5, depthWrite: false }) });
        sm.visible = false;
        a.smoke.push(sm);
      }
    } else if (s === 1) {
      a.press = Mo.mesh(g, 'press_ram', cx + 38, m.h + 32, cz - 9);
      a.pressY = m.h + 32;
    } else if (s === 2) {
      a.gear = Mo.mesh(g, 'big_gear', cx + 34, m.h + 8.5, cz - 5);
    } else {
      a.arm = Mo.mesh(g, 'robo_arm', cx + 40, m.h + 5, cz + 22);
    }
    // fertige Ware auf der Plattform
    var rnd = G.rng(900 + s), list = [], half = R.itemHalf[s + 1];
    for (i = 0; i < C.OUT_CAP; i++) {
      var sl = M.platSlots[i], layer = Math.floor(i / 48);
      list.push({ x: pf.x + sl.x, y: 4.2 + half + layer * (half * 2 + 0.5), z: pf.y + sl.y, ry: rnd() * 0.8 - 0.4 });
    }
    a.out = R.staticItems(g, s + 1, list);
    // Bauplatz, solange die Maschine noch nicht steht
    a.site = Mo.mesh(null, 'site', cx, 0, (m.y - 10 + pf.y + pf.d + 16) / 2);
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
        else Mo.mesh(g, 'belt_leg', wx, 0, wz).rotation.y = seg.rotation.y;
      }
      g.add(seg);
    }
    Mo.mesh(g, 'belt_drive', pts[0].x, 4, pts[0].y).rotation.y = Math.PI / 2 - Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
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
    for (var s = 0; s < NS; s++) {
      var im = M.inMark(s), mk = M.mark(s);
      o.inMarks.push(R.decal(scene, 60, ct, im.x, 1.5, im.y));
      o.bayMarks.push(R.decal(scene, 62, ct, mk.x, 1.5, mk.y));
    }
  }
  function cash() {
    o.cash = [];
    for (var s = 0; s < NS; s++) {
      var cp = M.cashPad(s), g = new T.Group(), list = [], i;
      Mo.mesh(g, 'pallet', cp.x, 0, cp.y);
      for (i = 0; i < 54; i++) {
        var col = i % 6, row = Math.floor(i / 6) % 3, lay = Math.floor(i / 18);
        list.push({ x: cp.x - 28 + col * 11.2, y: 5.9 + lay * 2.2, z: cp.y - 14 + row * 14 });
      }
      var coins = R.staticItems(g, R.COIN, list);
      scene.add(g);
      o.cash.push({ g: g, coins: coins });
    }
  }

  // ---------- LKW ----------
  function buildTruck(s) {
    var g = new T.Group(), a = { g: g }, i;
    Mo.mesh(g, 'truck_body');
    Mo.mesh(g, 'truck_bed', 0, 0, 0, { tint: TRUCK[s] });
    a.wheels = [];
    [[-52, 18.5], [-30, 18.5], [50, 18.5], [-52, -18.5], [-30, -18.5], [50, -18.5]].forEach(function (w) {
      a.wheels.push(Mo.mesh(g, 'wheel', w[0], 9.6, w[1]));
    });
    var list = [], half = R.itemHalf[s + 1];
    for (i = 0; i < 42; i++) {
      var c = i % 7, r = Math.floor(i / 7) % 3, lay = Math.floor(i / 21);
      list.push({ x: -66 + c * 13.6, y: 23.7 + half + lay * (half * 2 + 0.4), z: -13 + r * 13, ry: (i * 37 % 10) * 0.07 });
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
    var g = o.fence = new T.Group(), posts = [], rails = [];
    for (var z = 540; z <= 930; z += 30) {
      posts.push({ x: 0, z: z });
      if (z < 930) rails.push({ x: 0, z: z });
    }
    Mo.instances(g, 'fence_post', posts);
    Mo.instances(g, 'fence_rail', rails);
    scene.add(g);
  }

  function decor() {
    var lists = { cactus_a: [], cactus_b: [], rock_a: [], rock_b: [], rock_c: [] }, swap = G.mine().def.decor || {}, i, d;
    for (i = 0; i < M.decor.length; i++) {
      d = M.decor[i];
      var name = d.t === 'cactus' ? (d.v === 3 ? 'cactus_b' : 'cactus_a') : ['rock_a', 'rock_b', 'rock_c', 'rock_a'][d.v];
      if (swap[name]) { name = swap[name]; if (!lists[name]) lists[name] = []; }
      // Deko, die auf dem Tafelberg steht, wird angehoben
      lists[name].push({ x: d.x, y: d.y < 26 ? 46 : 0, z: d.y, s: d.s * (d.t === 'cactus' ? 0.95 : 1.05), ry: d.x * 1.7 + d.y });
    }
    for (var n in lists) Mo.instances(scene, n, lists[n]);
  }

  // ---------- Start ----------
  W3.init = function () {
    // Farben und Maschinen-Anstrich der laufenden Mine
    var pal = G.pal(), k;
    for (k in pal) COL[k] = pal[k];
    if (G.mine().def.mach) THEME = G.mine().def.mach;
    scene = new T.Scene();
    scene.background = new T.Color(COL.sky);
    cam = R.makeCam();
    sun = R.makeLights(scene);
    ground(); yard(); millBuilding();
    o.bridge = new T.Group(); o.bridge.position.set(320, 0, 461); scene.add(o.bridge); o.bridgeLvl = -1;
    signs();
    o.mach = []; o.belts = []; o.trucks = [];
    for (k = 0; k < NS; k++) { o.mach.push(buildMachine(k)); o.belts.push(null); }
    pads(); marks(); cash();
    for (k = 0; k < NS; k++) o.trucks.push(buildTruck(k));
    fence(); decor();
    o.player = R.makePerson(scene, 'worker', '#ffd23f');
    o.helpers = [];
    batch = new R.Batch(scene, [460, 460, 460, 460, 460, 80]);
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
    o.water[0].offset.x = -t * 0.05;
    o.water[1].offset.x = -t * 0.085;
    o.roughEast.position.x = ww - 12 + 1500;
    o.fence.position.x = ww - 20;
    o.pile.count = Wd.pileCount();
    o.millLamp.material.color.set(rt.mill.blocked ? 0xff5a4d : 0x7dffa0);
    o.roofHammer.rotation.x = rt.mill.blocked ? -0.9 : -0.9 + Math.abs(Math.sin(t * 3.2 * G.Mill.speedMult())) * 0.86;

    if (o.bridgeLvl !== S.bridgeLvl) { o.bridgeLvl = S.bridgeLvl; buildBridge(S.bridgeLvl); }
    o.bridge.position.x = 320 + (rt.wobble > 0 ? Math.sin(t * 40) * 3 * rt.wobble : 0);
    o.bridge.rotation.z = rt.wobble > 0 ? Math.sin(t * 31) * 0.03 * rt.wobble : 0;

    var lim = Wd.bridgeLimit(), tot = Wd.total(L);
    if (o.signLim !== lim) { o.signLim = lim; o.signTex = [signTex(false), signTex(true)]; }
    var warn = tot > lim && P.y < 400 && Math.floor(t * 5) % 2 === 0;
    for (i = 0; i < o.signs.length; i++) {
      var tx = o.signTex[warn ? 1 : 0];
      if (o.signs[i].material.map !== tx) { o.signs[i].material.map = tx; o.signs[i].material.needsUpdate = true; }
    }

    // Maschinen, Bänder, Marken
    for (s = 0; s < NS; s++) {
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
        if (a.arm) a.arm.rotation.y = Math.sin(rm.anim * 2.4) * 1.05;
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
    for (s = 0; s < NS; s++) {
      var tr = o.trucks[s], st = rt.trucks[s], active = Wd.bayActive(s);
      tr.bay.visible = active;
      o.bayMarks[s].visible = active;
      o.cash[s].g.visible = active;
      tr.g.visible = active && st.state !== 'gone';
      if (active) {
        var moving = st.state === 'arriving' || st.state === 'leaving';
        tr.g.position.set(st.x, moving ? Math.abs(Math.sin(t * 30)) * 0.8 : 0, st.y);
        tr.load.count = Math.ceil(G.clamp(st.load, 0, 1) * 42);
        if (moving) for (i = 0; i < tr.wheels.length; i++) tr.wheels[i].rotation.z = -st.x / 9.6;
        o.cash[s].coins.count = Math.min(54, Math.ceil(S.bays[s].cash / 20));
        var on2 = L[s + 1] > 0 && Wd.truckWaiting(s), sc2 = on2 ? 1 + Math.sin(t * 6) * 0.07 : 1;
        o.bayMarks[s].scale.set(sc2, 1, sc2);
        o.bayMarks[s].userData.mesh.material.opacity = on2 ? 1 : 0.55;
      }
    }

    // Figuren
    var pl = rt.pl;
    o.player.hatMat.color.set(hatCol());
    R.posePerson(o.player, P.x, P.y, pl.fx, pl.fy, pl.walk, pl.moving, tot > 0, t);
    while (o.helpers.length < rt.helpers.length) o.helpers.push(R.makePerson(scene, 'helper', '#f4f4f4'));
    for (i = 0; i < o.helpers.length; i++) {
      var h = rt.helpers[i];
      o.helpers[i].g.visible = !!h;
      if (h) R.posePerson(o.helpers[i], h.x, h.y, h.fx, h.fy, h.walk, h.moving, h.load > 0, t + i);
    }

    // bewegliche Waren
    batch.begin();
    if (tot) R.addStack(batch, P.x, P.y, pl.fx, pl.fy, L);
    for (i = 0; i < rt.helpers.length; i++) {
      var hh = rt.helpers[i];
      if (hh.load > 0) {
        var cnt = [0, 0, 0, 0, 0];
        cnt[hh.stage + 1] = Math.min(hh.load, 52);
        R.addStack(batch, hh.x, hh.y, hh.fx, hh.fy, cnt);
      }
    }
    for (i = 0; i < rt.fx.length; i++) {
      var f = rt.fx[i], type = f.item > NS ? R.COIN : f.item;
      if (f.kind === 'fly') {
        var x1 = f.x1, y1 = f.y1, z1 = f.z1;
        if (f.tp) { var top = Wd.stackTop(); x1 = top.x; y1 = top.y; z1 = top.z; }
        var e = f.t * f.t * (3 - 2 * f.t);
        batch.add(type, G.lerp(f.x0, x1, e), G.lerp(f.z0, z1, e) + Math.sin(f.t * Math.PI) * f.arc * 1.6, G.lerp(f.y0, y1, e), f.t * 7 + i, 1);
      } else batch.add(type, f.x, f.z, f.y, f.t * 9 + i, 1);
    }
    for (s = 0; s < NS; s++) {
      if (!(S.belt[s] > 0 && S.mach[s].built) || rt.beltMove[s] <= 0) continue;
      var pts = M.beltPath(s);
      for (var dd = rt.beltPhase[s] % 30; dd < 2000; dd += 30) {
        var pp = pathAt(pts, dd);
        if (!pp) break;
        batch.add(s, pp.x, 10.4 + R.itemHalf[s], pp.y, dd, s === 0 ? 0.9 : 1);
      }
    }
    // schwebende Symbole über den Abgabestellen
    for (s = 0; s < NS; s++) {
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
