'use strict';
/* Erzhammer – 3D-Darstellung des Hammerwerks: Förderband, Erzbrocken, schwingende Hämmer */
(function () {
  var G = window.G, C = G.CFG, MC = C.MILL, T = window.THREE, R = G.R3, D = G.D;
  var M3 = G.Mill3D = {};
  var scene, cam, sun, batch, o = {};
  var VIEW = 380, GY = -34, HEAD_H = 18;
  var HEADS = ['#b8c3cf', '#6f7b8a', '#f0c24b'];

  M3.init = function () {
    var Mill = G.Mill, i, x;
    scene = new T.Scene();
    scene.background = new T.Color('#e9cc98');
    cam = R.makeCam();
    sun = R.makeLights(scene);
    var nc = { noCast: true };

    // Boden, Arbeitsfläche, Tafelberg im Hintergrund
    R.box(scene, 5000, 40, 5000, '#efd5a2', 170, GY - 20, 0, nc);
    R.box(scene, 5000, 1, 250, '#e2c18a', 170, GY + 0.3, -30, nc);
    R.box(scene, 5000, 70, 900, '#d2a366', 170, GY + 35, -260 - 450, nc);
    R.box(scene, 5000, 70, 2, '#ad7743', 170, GY + 35, -259, nc);
    var dm = new T.Object3D(), green = R.mat('#3f9463');
    [[-60, -300], [120, -330], [330, -290], [520, -340], [700, -300]].forEach(function (p, k) {
      if (k % 2) {
        var rk = new T.Mesh(R.rockGeo(0, 30 + k, 0.4), R.mat('#c59665'));
        rk.scale.set(16, 12, 16); rk.position.set(p[0], GY + 76, p[1]); rk.castShadow = true; scene.add(rk);
      } else {
        R.cyl(scene, 5, 6, 38, 8, '#3f9463', p[0], GY + 89, p[1], { material: green });
        R.box(scene, 5, 15, 5, '#3f9463', p[0] - 12, GY + 94, p[1], { material: green });
        R.box(scene, 10, 5, 5, '#3f9463', p[0] - 8, GY + 88, p[1], { material: green });
        R.box(scene, 5, 15, 5, '#3f9463', p[0] + 12, GY + 99, p[1], { material: green });
        R.box(scene, 10, 5, 5, '#3f9463', p[0] + 8, GY + 93, p[1], { material: green });
      }
    });
    void dm;

    // Förderband
    R.box(scene, 1100, 14, 86, '#3a4250', 170, -7.2, 0);
    var ct = R.canvasTex(32, 32);
    ct.ctx.fillStyle = '#2b313c'; ct.ctx.fillRect(0, 0, 32, 32);
    ct.ctx.fillStyle = 'rgba(255,255,255,.13)'; ct.ctx.fillRect(0, 0, 5, 32);
    ct.tex.needsUpdate = true;
    ct.tex.wrapS = T.RepeatWrapping; ct.tex.repeat.set(1100 / 28, 1);
    o.beltTex = ct.tex;
    var top = new T.Mesh(new T.PlaneGeometry(1100, 76), new T.MeshLambertMaterial({ map: ct.tex }));
    top.rotation.x = -Math.PI / 2; top.position.set(170, 0, 0); top.receiveShadow = true;
    scene.add(top);
    R.box(scene, 1100, 7, 6, '#8492a3', 170, 1.5, 41);
    R.box(scene, 1100, 7, 6, '#8492a3', 170, 1.5, -41);
    for (x = -260; x <= 620; x += 110) {
      R.box(scene, 10, 20, 10, '#4a5563', x, GY + 10, 34);
      R.box(scene, 10, 20, 10, '#4a5563', x, GY + 10, -34);
    }

    // Zuführung (links) und Schütte zum Lager (rechts)
    R.box(scene, 190, 74, 116, '#5d7890', -119, GY + 37, 0);
    R.box(scene, 190, 6, 120, '#44596d', -119, GY + 3, 0);
    R.box(scene, 2, 46, 74, '#1f2630', -23.4, 22, 0, nc);
    R.box(scene, 200, 66, 116, '#5d7890', MC.BELT_END + 96, GY + 33, 0);
    R.box(scene, 200, 6, 120, '#44596d', MC.BELT_END + 96, GY + 3, 0);
    R.box(scene, 2, 40, 74, '#1f2630', MC.BELT_END - 4.6, 18, 0, nc);
    R.box(scene, 200.6, 8, 1, '#ffcb3d', MC.BELT_END + 96, GY + 62, 58.4, nc);

    // Gerüst mit Gelenken
    var pz = -Mill.PIV_BACK, py = Mill.PIV_H;
    [16, 388].forEach(function (px) {
      R.box(scene, 12, py - GY + 8, 12, '#4a5563', px, (py + GY + 8) / 2, pz);
      R.box(scene, 22, 5, 22, '#3a4250', px, GY + 2.5, pz);
    });
    R.cyl(scene, 6.5, 6.5, 392, 12, '#7f8c9c', 202, py, pz).rotation.z = Math.PI / 2;

    o.headMat = new T.MeshLambertMaterial({ color: new T.Color(HEADS[0]) });
    o.bandMat = new T.MeshLambertMaterial({ color: new T.Color('#55606e') });
    o.hammers = []; o.ghosts = []; o.rings = [];
    for (i = 0; i < 6; i++) {
      var hx = Mill.hammerX(i), g = new T.Group();
      g.position.set(hx, py, pz);
      R.cyl(g, 11.5, 11.5, 17, 16, '#e76f51', 0, 0, 0).rotation.z = Math.PI / 2;
      R.cyl(g, 4.8, 4.8, Mill.ARM, 10, '#d7a05c', 0, 0, Mill.ARM / 2).rotation.x = Math.PI / 2;
      R.cyl(g, 17, 17, HEAD_H * 2, 18, '#b8c3cf', 0, 0, Mill.ARM, { material: o.headMat });
      R.cyl(g, 17.7, 17.7, 9, 18, '#55606e', 0, 0, Mill.ARM, { material: o.bandMat });
      scene.add(g);
      o.hammers.push(g);
      var gh = R.cyl(scene, 11.5, 11.5, 17, 16, '#fff', hx, py, pz, {
        noCast: true, noRecv: true, material: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 })
      });
      gh.rotation.z = Math.PI / 2;
      o.ghosts.push(gh);
      var ring = new T.Mesh(new T.RingGeometry(20, 27, 24), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(hx, 1, 4);
      scene.add(ring);
      o.rings.push(ring);
    }

    // Erzbrocken (Vorrat an Körpern in vier Formen)
    var rockMat = new T.MeshLambertMaterial({ vertexColors: true });
    o.rockGeo = [];
    for (i = 0; i < 4; i++) o.rockGeo.push(R.faceColors(R.rockGeo(1, 100 + i * 17, 0.3), '#8793a5', '#f2913d', 0.16, 300 + i));
    o.rocks = [];
    for (i = 0; i < 14; i++) {
      var mesh = new T.Mesh(o.rockGeo[i % 4], rockMat);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.visible = false;
      scene.add(mesh);
      o.rocks.push(mesh);
    }
    batch = new R.Batch(scene, [520, 1, 1, 1, 1]);
    M3.cam = cam;
  };

  M3.draw = function () {
    var S = G.S, m = G.rt.mill, Mill = G.Mill, i, k;
    o.beltTex.offset.x = -m.travel / 28;

    // Hämmer
    var n = Mill.hammerCount();
    o.headMat.color.set(HEADS[S.mill.power]);
    for (i = 0; i < 6; i++) {
      var g = o.hammers[i];
      g.visible = i < n;
      o.ghosts[i].visible = i >= n;
      var ring = o.rings[i], fl = m.flash[i];
      if (i >= n) { ring.material.opacity = 0; continue; }
      var phi = Mill.phi(m.phases[i]), b = Mill.under(i);
      var zmin = (b ? 1.86 * Mill.radius(b) * (1 - b.hit * 0.14) : 0) + HEAD_H;
      var phiMin = Math.asin(G.clamp((zmin - Mill.PIV_H) / Mill.ARM, -1, 1));
      if (phi < phiMin) phi = phiMin;
      g.rotation.x = -phi;
      ring.material.opacity = fl * 0.85;
      if (fl > 0) {
        var sc = 1 + (1 - fl) * 0.9;
        ring.scale.set(sc, sc, sc);
        ring.position.y = zmin - HEAD_H + 1.2;
      }
    }

    // Brocken
    for (i = 0; i < o.rocks.length; i++) {
      var mesh = o.rocks[i], bo = m.boulders[i];
      if (!bo) { mesh.visible = false; continue; }
      var r = Mill.radius(bo), sq = 1 - bo.hit * 0.14, wd = r * (1 + bo.hit * 0.08);
      mesh.visible = true;
      mesh.geometry = o.rockGeo[bo.seed % 4];
      mesh.scale.set(wd, r * 0.95 * sq, wd);
      mesh.position.set(bo.x, r * 0.9 * sq, 0);
      mesh.rotation.set(0, bo.seed * 1.7, 0);
    }

    // Erzstücke auf dem Band und Splitter
    batch.begin();
    for (i = 0; i < m.bits.length; i++) {
      var bt = m.bits[i], rnd = G.rng(bt.seed * 31 + 7), cnt = Math.min(8, 2 + Math.ceil(bt.units / 2));
      for (k = 0; k < cnt; k++) batch.add(0, bt.x + (rnd() - 0.5) * 26, 4.4, bt.off + (rnd() - 0.5) * 18, rnd() * 6, 0.85 + rnd() * 0.35);
    }
    for (i = 0; i < m.parts.length; i++) {
      var p = m.parts[i];
      batch.add(0, p.x, p.z, p.y, p.t * 11 + i, 0.25 + p.s * 0.07);
    }
    batch.end();

    var shx = 0, shy = 0;
    if (m.shake > 0) { shx = (Math.random() - 0.5) * m.shake * 5; shy = (Math.random() - 0.5) * m.shake * 5; }
    R.setCam(cam, 172 + shx, -118 + shy, -22, VIEW);
    R.aimSun(sun, 170, 0);
    R.renderer.render(scene, cam);
  };
  void D;
})();
