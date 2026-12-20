'use strict';
/* Erzhammer – 3D-Darstellung des Hammerwerks: Förderband, Erzbrocken, schwingende Hämmer */
(function () {
  var G = window.G, C = G.CFG, MC = C.MILL, T = window.THREE, R = G.R3, Mo = G.Models;
  var M3 = G.Mill3D = {};
  var scene, cam, sun, batch, o = {};
  var VIEW = 380, GY = -34, HEAD_H = 18;
  var HEADS = ['#b8c3cf', '#6f7b8a', '#f0c24b'];

  M3.init = function () {
    var Mill = G.Mill, i, x;
    scene = new T.Scene();
    var pal = G.pal(), swap = G.mine().def.decor || {};
    scene.background = new T.Color(pal.sky);
    cam = R.makeCam();
    sun = R.makeLights(scene);
    var nc = { noCast: true };

    // Boden, Arbeitsfläche, Tafelberg im Hintergrund
    R.texBox(scene, 5000, 40, 5000, R.sand(pal.plat, 11), 420, 170, GY - 20, 0);
    R.texBox(scene, 5000, 1, 250, R.sand(pal.rough, 12), 420, 170, GY + 0.3, -30);
    R.texBox(scene, 5000, 70, 900, R.sand(pal.mesa, 13), 420, 170, GY + 35, -260 - 450);
    R.box(scene, 5000, 70, 2, pal.mesaF, 170, GY + 35, -259, nc);
    Mo.instances(scene, 'cliff_a', [{ x: -200, y: GY + 70, z: -258 }, { x: 120, y: GY + 70, z: -258 }, { x: 440, y: GY + 70, z: -258 }, { x: 760, y: GY + 70, z: -258 }]);
    Mo.instances(scene, 'cliff_b', [{ x: -40, y: GY + 70, z: -258 }, { x: 280, y: GY + 70, z: -258 }, { x: 600, y: GY + 70, z: -258 }]);
    Mo.instances(scene, swap.cactus_a || 'cactus_a', [{ x: -60, y: GY + 70, z: -300 }, { x: 330, y: GY + 70, z: -292, s: 1.2, ry: 1 }, { x: 700, y: GY + 70, z: -300, ry: 2 }]);
    Mo.instances(scene, swap.cactus_b || 'cactus_b', [{ x: 196, y: GY + 70, z: -286, s: 1.2 }, { x: 60, y: GY, z: -214, s: 1.1, ry: 2 }]);
    Mo.instances(scene, 'rock_a', [{ x: 120, y: GY + 70, z: -330, s: 1.3 }, { x: 250, y: GY, z: -222, s: 1.2, ry: 1 }]);
    Mo.instances(scene, 'rock_c', [{ x: 520, y: GY + 70, z: -320, s: 1.3, ry: 2 }, { x: 150, y: GY, z: -206, s: 0.9, ry: 4 }]);
    Mo.instances(scene, 'grass', [{ x: 20, y: GY, z: -190 }, { x: 110, y: GY, z: -226, ry: 1 }, { x: 300, y: GY, z: -200, ry: 2 }, { x: 360, y: GY, z: -236, ry: 3 }, { x: 210, y: GY, z: 150, ry: 3 }, { x: 60, y: GY, z: 120, ry: 5 }]);

    // Förderband: Gestell aus Blender, die laufende Oberfläche als Textur
    Mo.mesh(scene, 'mill_frame');
    var ct = R.canvasTex(32, 32);
    ct.ctx.fillStyle = '#2b313c'; ct.ctx.fillRect(0, 0, 32, 32);
    ct.ctx.fillStyle = 'rgba(255,255,255,.13)'; ct.ctx.fillRect(0, 0, 5, 32);
    ct.tex.needsUpdate = true;
    ct.tex.wrapS = T.RepeatWrapping; ct.tex.repeat.set(440 / 28, 1);
    o.beltTex = ct.tex;
    var top = new T.Mesh(new T.PlaneGeometry(440, 76), new T.MeshLambertMaterial({ map: ct.tex }));
    top.rotation.x = -Math.PI / 2; top.position.set(182, 0, 0); top.receiveShadow = true;
    scene.add(top);

    // Zuführung (links), Schütte zum Lager (rechts), Gerüst
    Mo.mesh(scene, 'mill_feeder');
    Mo.mesh(scene, 'mill_outlet');
    Mo.mesh(scene, 'mill_gantry');
    var pz = -Mill.PIV_BACK, py = Mill.PIV_H;

    o.headMat = Mo.tintMat(HEADS[0]);
    o.hammers = []; o.ghosts = []; o.rings = [];
    for (i = 0; i < 6; i++) {
      var hx = Mill.hammerX(i), g = new T.Group();
      g.position.set(hx, py, pz);
      Mo.mesh(g, 'hammer_base');
      Mo.mesh(g, 'hammer_head', 0, 0, 0, { material: o.headMat });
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
    o.rockGeo = [];
    for (i = 0; i < 4; i++) o.rockGeo.push(Mo.geo('boulder' + i));
    o.rocks = [];
    for (i = 0; i < 14; i++) {
      var mesh = Mo.mesh(scene, 'boulder' + (i % 4));
      mesh.visible = false;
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
})();
