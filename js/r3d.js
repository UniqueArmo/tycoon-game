'use strict';
/* Erzhammer – 3D-Grundlagen: Renderer, isometrische Kamera, Bausteine, Waren-Stapel als Instanzen */
(function () {
  var G = window.G, T = window.THREE;
  var R = G.R3 = { ok: false };
  var mats = {};
  var CAM_OFF = null, tmpV = null;

  R.init = function (canvas) {
    if (!T) return false;
    try {
      R.renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    R.renderer.shadowMap.enabled = true;
    R.renderer.shadowMap.type = T.PCFSoftShadowMap;
    CAM_OFF = new T.Vector3(-1, 1.22, 1).normalize().multiplyScalar(2200);
    tmpV = new T.Vector3();
    R.ok = true;
    R.buildItemGeoms();
    return true;
  };

  R.resize = function (cssW, cssH, dpr) {
    if (!R.ok) return;
    R.renderer.setPixelRatio(dpr);
    R.renderer.setSize(cssW, cssH, false);
  };

  // ---------- Kamera ----------
  R.makeCam = function () { return new T.OrthographicCamera(-1, 1, 1, -1, 10, 7000); };
  R.setCam = function (cam, tx, ty, tz, viewW) {
    var asp = G.view.h / G.view.w;
    cam.left = -viewW / 2; cam.right = viewW / 2; cam.top = viewW * asp / 2; cam.bottom = -viewW * asp / 2;
    cam.position.set(tx + CAM_OFF.x, ty + CAM_OFF.y, tz + CAM_OFF.z);
    cam.lookAt(tx, ty, tz);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    R.cam = cam;
  };
  // Weltpunkt -> Bildschirm (in Spiel-Einheiten, 420 breit)
  R.project = function (x, y, z) {
    tmpV.set(x, y, z).project(R.cam);
    return { x: (tmpV.x + 1) / 2 * G.view.w, y: (1 - tmpV.y) / 2 * G.view.h };
  };

  R.makeLights = function (scene) {
    scene.add(new T.AmbientLight(0xffffff, 0.64));
    var sun = new T.DirectionalLight(0xffffff, 0.52);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    var sc = sun.shadow.camera;
    sc.left = -620; sc.right = 620; sc.top = 620; sc.bottom = -620; sc.near = 50; sc.far = 2600;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.6;
    scene.add(sun); scene.add(sun.target);
    return sun;
  };
  R.aimSun = function (sun, x, z) {
    sun.position.set(x - 420, 900, z - 300);
    sun.target.position.set(x, 0, z);
    sun.target.updateMatrixWorld();
  };

  // ---------- Bausteine ----------
  R.mat = function (color, extra) {
    if (extra) {
      var p = { color: new T.Color(color) };
      for (var k in extra) p[k] = extra[k];
      return new T.MeshLambertMaterial(p);
    }
    if (!mats[color]) mats[color] = new T.MeshLambertMaterial({ color: new T.Color(color) });
    return mats[color];
  };
  function place(parent, mesh, x, y, z, o) {
    mesh.position.set(x, y, z);
    mesh.castShadow = !(o && o.noCast);
    mesh.receiveShadow = !(o && o.noRecv);
    if (parent) parent.add(mesh);
    return mesh;
  }
  R.box = function (parent, w, h, d, color, x, y, z, o) {
    return place(parent, new T.Mesh(new T.BoxGeometry(w, h, d), (o && o.material) || R.mat(color, o && o.mat)), x, y, z, o);
  };
  R.cyl = function (parent, rTop, rBot, h, seg, color, x, y, z, o) {
    return place(parent, new T.Mesh(new T.CylinderGeometry(rTop, rBot, h, seg, 1, !!(o && o.open)), (o && o.material) || R.mat(color, o && o.mat)), x, y, z, o);
  };
  R.sphere = function (parent, r, color, x, y, z, o) {
    return place(parent, new T.Mesh(new T.SphereGeometry(r, 14, 10), (o && o.material) || R.mat(color, o && o.mat)), x, y, z, o);
  };
  // Leinwand als Textur (für Schilder und Bodenmarkierungen)
  R.canvasTex = function (w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var tex = new T.CanvasTexture(c);
    tex.anisotropy = 4;
    return { canvas: c, ctx: c.getContext('2d'), tex: tex };
  };
  // flach auf dem Boden liegendes Bild, so gedreht, dass "oben" im Bild auch auf dem Bildschirm oben ist
  R.decal = function (parent, size, ct, x, y, z) {
    var g = new T.Group();
    var m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: ct.tex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    g.add(m);
    g.rotation.y = -Math.PI / 4;
    g.position.set(x, y, z);
    if (parent) parent.add(g);
    g.userData.mesh = m;
    return g;
  };
  // senkrechtes Schild, das zur Kamera zeigt
  R.billboard = function (parent, w, h, ct, x, y, z) {
    var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: ct.tex, transparent: true }));
    m.rotation.y = -Math.PI / 4;
    m.position.set(x, y, z);
    if (parent) parent.add(m);
    return m;
  };

  // ---------- Geometrien der Waren ----------
  function faceColors(geo, base, alt, share, seed) {
    if (geo.index) geo = geo.toNonIndexed();
    geo.computeVertexNormals();
    var n = geo.attributes.position.count, arr = new Float32Array(n * 3), rnd = G.rng(seed);
    var cb = new T.Color(base), ca = new T.Color(alt), cl = new T.Color(base).multiplyScalar(1.18);
    for (var f = 0; f < n; f += 3) {
      var r = rnd(), c = r < share ? ca : (r < share + 0.3 ? cl : cb);
      for (var k = 0; k < 3; k++) { arr[(f + k) * 3] = c.r; arr[(f + k) * 3 + 1] = c.g; arr[(f + k) * 3 + 2] = c.b; }
    }
    geo.setAttribute('color', new T.BufferAttribute(arr, 3));
    return geo;
  }
  R.faceColors = faceColors;
  R.rockGeo = function (detail, seed, rough) {
    var geo = new T.IcosahedronGeometry(1, detail);
    if (geo.index) geo = geo.toNonIndexed();
    var pos = geo.attributes.position, rnd = G.rng(seed), map = {};
    for (var i = 0; i < pos.count; i++) {
      var key = pos.getX(i).toFixed(3) + '|' + pos.getY(i).toFixed(3) + '|' + pos.getZ(i).toFixed(3);
      if (map[key] === undefined) map[key] = 1 - rough / 2 + rnd() * rough;
      var s = map[key];
      pos.setXYZ(i, pos.getX(i) * s, pos.getY(i) * s, pos.getZ(i) * s);
    }
    return geo;
  };

  function gearGeo() {
    var sh = new T.Shape(), n = 8, i;
    for (i = 0; i < n * 4; i++) {
      var a = (i - 0.5) / (n * 4) * Math.PI * 2, r = (i % 4 < 2) ? 7 : 5;
      if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    sh.closePath();
    var hole = new T.Path();
    hole.absarc(0, 0, 2, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    var g = new T.ExtrudeGeometry(sh, { depth: 3.6, bevelEnabled: false, curveSegments: 8 });
    g.rotateX(Math.PI / 2);
    g.translate(0, 1.8, 0);
    return g;
  }

  R.buildItemGeoms = function () {
    var ore = faceColors(R.rockGeo(0, 77, 0.35), '#7d899b', '#f2913d', 0.2, 5);
    var ingot = new T.BoxGeometry(13, 5, 7.5);
    var p = ingot.attributes.position;
    for (var i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * 0.8, p.getY(i), p.getZ(i) * 0.72);
    ingot.computeVertexNormals();
    R.itemGeo = [
      ore,
      ingot,
      gearGeo(),
      new T.BoxGeometry(12, 7, 9),
      new T.CylinderGeometry(5, 5, 2, 14)
    ];
    R.itemMat = [
      new T.MeshLambertMaterial({ vertexColors: true }),
      new T.MeshLambertMaterial({ color: new T.Color('#d3dce7') }),
      new T.MeshLambertMaterial({ color: new T.Color('#cf8532') }),
      new T.MeshLambertMaterial({ color: new T.Color('#e25555') }),
      new T.MeshLambertMaterial({ color: new T.Color('#ffcb3d') })
    ];
    // Größe (Basis-Skalierung) und halbe Höhe je Ware
    R.itemScale = [6.2, 1, 1, 1, 1];
    R.itemHalf = [4.6, 2.5, 1.8, 3.5, 1];
  };

  // feste Instanzgruppe (z. B. Erzhaufen): alle Plätze vorab gesetzt, sichtbar ist nur "count"
  R.staticItems = function (parent, type, list) {
    var m = new T.InstancedMesh(R.itemGeo[type], R.itemMat[type], Math.max(1, list.length));
    var d = new T.Object3D();
    for (var i = 0; i < list.length; i++) {
      var s = list[i], sc = R.itemScale[type] * (s.s || 1);
      d.position.set(s.x, s.y, s.z);
      d.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0);
      d.scale.set(sc, sc * (s.sy || 1), sc);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    m.count = 0;
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    if (parent) parent.add(m);
    return m;
  };

  // bewegliche Waren (getragene Stapel, fliegende Teile, Bandware): jedes Bild neu befüllt
  R.Batch = function (scene, caps) {
    this.meshes = [];
    for (var t = 0; t < 5; t++) {
      var m = new T.InstancedMesh(R.itemGeo[t], R.itemMat[t], caps[t]);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.count = 0; m.cap = caps[t];
      m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
      scene.add(m);
      this.meshes.push(m);
    }
  };
  R.Batch.prototype.begin = function () { for (var t = 0; t < 5; t++) this.meshes[t].count = 0; };
  R.Batch.prototype.add = function (t, x, y, z, rot, s, sy) {
    var m = this.meshes[t], i = m.count;
    if (i >= m.cap) return;
    var k = R.itemScale[t] * (s || 1), ky = k * (sy || 1);
    var a = m.instanceMatrix.array, o = i * 16, c = Math.cos(rot || 0) * k, sn = Math.sin(rot || 0) * k;
    a[o] = c; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0;
    a[o + 4] = 0; a[o + 5] = ky; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0;
    a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    m.count = i + 1;
  };
  R.Batch.prototype.end = function () { for (var t = 0; t < 5; t++) this.meshes[t].instanceMatrix.needsUpdate = true; };

  // ---------- Figur ----------
  R.makePerson = function (parent, body, hat, strap, skin) {
    var g = new T.Group(), o = { g: g };
    o.legL = R.box(g, 5.4, 10, 6.4, '#39405a', -4, 5, 0);
    o.legR = R.box(g, 5.4, 10, 6.4, '#39405a', 4, 5, 0);
    o.body = R.cyl(g, 8.6, 9.8, 19, 12, body, 0, 19, 0);
    R.box(g, 3, 13, 20.4, strap, -5.4, 21, 0, { noCast: true });
    R.box(g, 3, 13, 20.4, strap, 5.4, 21, 0, { noCast: true });
    o.armL = R.sphere(g, 3.6, skin, -11.6, 19, 1);
    o.armR = R.sphere(g, 3.6, skin, 11.6, 19, 1);
    o.head = R.sphere(g, 8.2, skin, 0, 35, 0);
    R.sphere(g, 1.3, '#2b2b3a', -3.1, 35.5, 7.5, { noCast: true });
    R.sphere(g, 1.3, '#2b2b3a', 3.1, 35.5, 7.5, { noCast: true });
    o.hatMat = new T.MeshLambertMaterial({ color: new T.Color(hat) });
    var dome = new T.Mesh(new T.SphereGeometry(9.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), o.hatMat);
    dome.position.set(0, 37, 0); dome.castShadow = true; g.add(dome);
    var brim = new T.Mesh(new T.CylinderGeometry(11.4, 11.4, 1.8, 16), o.hatMat);
    brim.position.set(0, 37.4, 1.5); brim.castShadow = true; g.add(brim);
    o.top = [o.body, o.armL, o.armR, o.head, dome, brim];
    g.scale.set(1.12, 1.12, 1.12);
    if (parent) parent.add(g);
    return o;
  };
  R.posePerson = function (o, x, z, dirX, dirZ, walk, moving) {
    var sw = moving ? Math.sin(walk) : 0, bob = moving ? Math.abs(Math.sin(walk)) * 1.8 : 0;
    o.g.position.set(x, bob, z);
    o.g.rotation.y = Math.atan2(dirX, dirZ);
    o.legL.position.z = sw * 4.5; o.legR.position.z = -sw * 4.5;
    o.legL.position.y = 5 + Math.max(0, sw) * 1.5; o.legR.position.y = 5 + Math.max(0, -sw) * 1.5;
    o.armL.position.z = 1 - sw * 4; o.armR.position.z = 1 + sw * 4;
  };
  // Stapel auf dem Rücken einer Figur in die Batch schreiben; counts = Stück je Ware
  var COLS = [[0, -12.5], [-10, -14.5], [10, -14.5], [0, -23]];
  R.addStack = function (batch, x, z, dirX, dirZ, counts) {
    var rot = Math.atan2(dirX, dirZ), c = Math.cos(rot), s = Math.sin(rot), i = 0, t, k;
    for (t = 0; t < 4; t++) {
      for (k = 0; k < counts[t]; k++, i++) {
        if (i >= 104) return;
        var col = COLS[Math.floor(i / 26)], row = i % 26;
        var lx = col[0] + ((row * 7) % 3 - 1) * 0.5, lz = col[1];
        batch.add(t, x + (lx * c + lz * s) * 1.12, 17 + row * 4.4, z + (-lx * s + lz * c) * 1.12, rot + ((row * 5) % 4) * 0.12, t === 0 ? 0.92 : 1, t === 0 ? 0.55 : (t === 3 ? 0.62 : (t === 1 ? 0.86 : 1.15)));
      }
    }
  };
})();
