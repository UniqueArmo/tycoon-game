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
    R.buildIcons();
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
    scene.add(new T.HemisphereLight(0xfff6e8, 0xe6c394, 0.66));
    var sun = new T.DirectionalLight(0xfffaf0, 0.5);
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
  // Farbe heller (f > 1: Anteil Weiß) oder dunkler (f < 1) machen
  R.tone = function (hex, f) {
    var c = new T.Color(hex);
    if (f < 1) c.multiplyScalar(f); else c.lerp(new T.Color(0xffffff), f - 1);
    return '#' + c.getHexString();
  };
  R.sand = function (hex, seed) { return R.groundTex(hex, R.tone(hex, 1.32), R.tone(hex, 0.93), seed); };
  // kachelbare Bodentextur: weiche Flecken und Sprenkel in den angegebenen Farben
  R.groundTex = function (base, light, dark, seed) {
    var N = 512, ct = R.canvasTex(N, N), c = ct.ctx, rnd = G.rng(seed), i, k;
    c.fillStyle = base; c.fillRect(0, 0, N, N);
    function wrap(x, y, r, fn) {
      for (var ox = -N; ox <= N; ox += N) for (var oy = -N; oy <= N; oy += N) {
        if (x + ox + r < 0 || x + ox - r > N || y + oy + r < 0 || y + oy - r > N) continue;
        fn(x + ox, y + oy);
      }
    }
    for (i = 0; i < 46; i++) {
      var r = 40 + rnd() * 90, col = i % 2 ? light : dark, x = rnd() * N, y = rnd() * N;
      wrap(x, y, r, function (px, py) {
        var gr = c.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = 0.2; c.fillStyle = gr; c.fillRect(px - r, py - r, r * 2, r * 2);
      });
    }
    c.globalAlpha = 0.4;
    for (i = 0; i < 200; i++) {
      k = 0.8 + rnd() * 1.6;
      c.fillStyle = i % 3 ? dark : light;
      wrap(rnd() * N, rnd() * N, k, function (px, py) { c.beginPath(); c.arc(px, py, k, 0, Math.PI * 2); c.fill(); });
    }
    c.globalAlpha = 1;
    ct.tex.wrapS = ct.tex.wrapT = T.RepeatWrapping;
    ct.tex.needsUpdate = true;
    return ct.tex;
  };
  // Quader mit gekachelter Textur auf der Oberseite (unit = Welt-Einheiten je Kachel)
  R.texBox = function (parent, w, h, d, tex, unit, x, y, z) {
    var t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(w / unit, d / unit);
    t.offset.set((x - w / 2) / unit % 1, -(z - d / 2) / unit % 1);
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ map: t }));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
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

  // ---------- Waren (Modelle aus Blender) ----------
  R.buildItemGeoms = function () {
    var Mo = G.Models, m = Mo.mat();
    R.itemGeo = G.mine().def.models.concat(['coin']).map(Mo.geo);
    R.COIN = R.itemGeo.length - 1;                 // Nummer der Münze hinter den Waren
    R.itemMat = R.itemGeo.map(function () { return m; });
    // Größe (Basis-Skalierung) und halbe Höhe je Ware
    R.itemScale = [6.2, 1, 1, 1, 1, 1];
    R.itemHalf = [4.6, 2.5, 2, 3.6, 4.1, 1];
  };

  // Symbolbilder der Waren für Sprechblasen und Anzeigen: jedes Modell einmal klein rendern
  R.buildIcons = function () {
    var N = 128, rt = new T.WebGLRenderTarget(N, N), scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 400);
    var buf = new Uint8Array(N * N * 4), sun = new T.DirectionalLight(0xffffff, 0.5);
    scene.add(new T.HemisphereLight(0xffffff, 0xe0d0b8, 0.8));
    sun.position.set(-40, 90, 30);
    scene.add(sun);
    R.renderer.setClearColor(0x000000, 0);
    R.icons = R.itemGeo.map(function (geo) {
      var mesh = new T.Mesh(geo, G.Models.mat()), sp = geo.boundingSphere, r = sp.radius * 1.04, x, y;
      mesh.position.copy(sp.center).multiplyScalar(-1);
      scene.add(mesh);
      cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
      cam.position.set(-100, 122, 100);
      cam.lookAt(0, 0, 0);
      cam.updateProjectionMatrix();
      R.renderer.setRenderTarget(rt);
      R.renderer.clear();
      R.renderer.render(scene, cam);
      R.renderer.readRenderTargetPixels(rt, 0, 0, N, N, buf);
      scene.remove(mesh);
      // Bild steht auf dem Kopf; umdrehen und mit dunklem Rand versehen, damit es auf hellem Grund lesbar bleibt
      var raw = document.createElement('canvas'), rc = raw.getContext('2d'), img = rc.createImageData(N, N);
      raw.width = raw.height = N;
      for (y = 0; y < N; y++) img.data.set(buf.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4);
      rc.putImageData(img, 0, 0);
      var sil = document.createElement('canvas'), sc = sil.getContext('2d');
      sil.width = sil.height = N;
      sc.drawImage(raw, 0, 0);
      sc.globalCompositeOperation = 'source-in';
      sc.fillStyle = 'rgba(38,30,26,.9)';
      sc.fillRect(0, 0, N, N);
      var out = document.createElement('canvas'), oc = out.getContext('2d'), M = N + 16;
      out.width = out.height = M;
      for (x = 0; x < 8; x++) oc.drawImage(sil, 8 + Math.cos(x * Math.PI / 4) * 5, 8 + Math.sin(x * Math.PI / 4) * 5);
      oc.drawImage(raw, 8, 8);
      return out;
    });
    R.renderer.setRenderTarget(null);
    R.renderer.setClearColor(0x000000, 1);
    rt.dispose();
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
    for (var t = 0; t < R.itemGeo.length; t++) {
      var m = new T.InstancedMesh(R.itemGeo[t], R.itemMat[t], caps[t]);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.count = 0; m.cap = caps[t];
      m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
      scene.add(m);
      this.meshes.push(m);
    }
  };
  R.Batch.prototype.begin = function () { for (var t = 0; t < this.meshes.length; t++) this.meshes[t].count = 0; };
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
  R.Batch.prototype.end = function () { for (var t = 0; t < this.meshes.length; t++) this.meshes[t].instanceMatrix.needsUpdate = true; };

  // ---------- Figur ----------
  // kind: 'worker' oder 'helper'. Rumpf, Kopf, Arme und Beine sind einzelne Teile mit Gelenkpunkten.
  R.makePerson = function (parent, kind, hat) {
    var Mo = G.Models, g = new T.Group(), o = { g: g }, pv = Mo.meta(kind + '_torso').pivots;
    o.up = new T.Group();
    g.add(o.up);
    Mo.mesh(o.up, kind + '_torso');
    o.head = new T.Group();
    o.head.position.fromArray(pv.head);
    o.up.add(o.head);
    Mo.mesh(o.head, kind + '_head');
    o.hatMat = Mo.tintMat(hat);
    Mo.mesh(o.head, 'hat', 0, 0, 0, { material: o.hatMat });
    o.armL = Mo.mesh(o.up, kind + '_arm', pv.armL[0], pv.armL[1], pv.armL[2]);
    o.armR = Mo.mesh(o.up, kind + '_arm', pv.armR[0], pv.armR[1], pv.armR[2]);
    o.legL = Mo.mesh(g, kind + '_leg', pv.legL[0], pv.legL[1], pv.legL[2]);
    o.legR = Mo.mesh(g, kind + '_leg', pv.legR[0], pv.legR[1], pv.legR[2]);
    g.scale.set(1.25, 1.25, 1.25);
    if (parent) parent.add(g);
    return o;
  };
  R.posePerson = function (o, x, z, dirX, dirZ, walk, moving, carrying, t) {
    var sw = moving ? Math.sin(walk) : 0;
    o.g.position.set(x, 0, z);
    o.g.rotation.y = Math.atan2(dirX, dirZ);
    o.up.position.y = moving ? Math.abs(Math.cos(walk)) * 1.5 : Math.sin((t || 0) * 2.2) * 0.35;
    o.up.rotation.x = moving ? (carrying ? 0.16 : 0.09) : 0;
    o.legL.rotation.x = sw * 0.8; o.legR.rotation.x = -sw * 0.8;
    if (carrying) {
      // beide Hände an den Gurten
      o.armL.rotation.x = -0.55 + sw * 0.12; o.armR.rotation.x = -0.55 - sw * 0.12;
      o.armL.rotation.z = -0.25; o.armR.rotation.z = 0.25;
    } else {
      o.armL.rotation.x = -sw * 0.75; o.armR.rotation.x = sw * 0.75;
      o.armL.rotation.z = -0.1; o.armR.rotation.z = 0.1;
    }
    o.head.rotation.x = moving ? -0.06 : 0;
  };
  // Stapel auf dem Rücken einer Figur in die Batch schreiben; counts = Stück je Ware
  var COLS = [[0, -12.5], [-10, -14.5], [10, -14.5], [0, -23]], SQUASH = [0.55, 0.86, 1.15, 0.62, 0.54];
  R.addStack = function (batch, x, z, dirX, dirZ, counts) {
    var rot = Math.atan2(dirX, dirZ), c = Math.cos(rot), s = Math.sin(rot), i = 0, t, k;
    for (t = 0; t < counts.length; t++) {
      for (k = 0; k < counts[t]; k++, i++) {
        if (i >= 104) return;
        var col = COLS[Math.floor(i / 26)], row = i % 26;
        var lx = col[0] + ((row * 7) % 3 - 1) * 0.5, lz = col[1];
        batch.add(t, x + (lx * c + lz * s) * 1.25, 18.8 + row * 4.4, z + (-lx * s + lz * c) * 1.25, rot + ((row * 5) % 4) * 0.12, t === 0 ? 0.92 : 1, SQUASH[t]);
      }
    }
  };
})();
