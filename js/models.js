'use strict';
/* Erzhammer – in Blender gebaute Modelle (assets/models.js) als three.js-Geometrien */
(function () {
  var G = window.G, T = window.THREE;
  var Mo = G.Models = {};
  var geos = {}, shared = null;

  function bytes(s) {
    var bin = window.atob(s), n = bin.length, u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }

  // Farben eines Modells nach Regeln verschieben (für das Aussehen der jeweiligen Mine)
  Mo.recolor = {};
  function recolor(c, rules) {
    var col = new T.Color(), hsl = { h: 0, s: 0, l: 0 }, i, k;
    for (i = 0; i < c.length; i += 3) {
      col.setRGB(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255);
      col.getHSL(hsl);
      for (k = 0; k < rules.length; k++) {
        var r = rules[k], deg = hsl.h * 360;
        if (r.from && (deg < r.from[0] || deg > r.from[1] || hsl.s < (r.minS || 0))) continue;
        col.setHSL(((hsl.h + r.h / 360) % 1 + 1) % 1, Math.min(1, hsl.s * (r.s || 1)), Math.min(1, hsl.l * (r.l || 1)));
        c[i] = Math.round(col.r * 255); c[i + 1] = Math.round(col.g * 255); c[i + 2] = Math.round(col.b * 255);
        break;
      }
    }
  }

  Mo.has = function (name) { return !!(G.MODELDATA && G.MODELDATA[name]); };
  Mo.meta = function (name) { return (G.MODELDATA[name] && G.MODELDATA[name].meta) || {}; };

  Mo.geo = function (name) {
    if (geos[name]) return geos[name];
    var d = G.MODELDATA[name];
    if (!d) throw new Error('Modell fehlt: ' + name);
    var q = new Uint16Array(bytes(d.p).buffer), n = d.n, pos = new Float32Array(n * 3), i;
    for (i = 0; i < n * 3; i++) pos[i] = d.min[i % 3] + q[i] / 65535 * d.span[i % 3];
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bytes(d.nrm).buffer), 3, true));
    var cb = bytes(d.c);
    if (Mo.recolor[name]) recolor(cb, Mo.recolor[name]);
    g.setAttribute('color', new T.BufferAttribute(cb, 3, true));
    var ib = bytes(d.i).buffer;
    g.setIndex(new T.BufferAttribute(d.i32 ? new Uint32Array(ib) : new Uint16Array(ib), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    geos[name] = g;
    return g;
  };

  // gemeinsames Material: die Farben stecken in den Ecken des Modells
  Mo.mat = function () {
    if (!shared) shared = new T.MeshLambertMaterial({ vertexColors: true });
    return shared;
  };
  // einfärbbare Modelle (Helm, Ladefläche, Hammerkopf) sind weiß mit Schattierung
  Mo.tintMat = function (color) {
    return new T.MeshLambertMaterial({ vertexColors: true, color: new T.Color(color) });
  };

  // o: { tint: Farbe | material: Material, noCast, noRecv }
  Mo.mesh = function (parent, name, x, y, z, o) {
    var mat = (o && o.material) || (o && o.tint ? Mo.tintMat(o.tint) : Mo.mat());
    var m = new T.Mesh(Mo.geo(name), mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = !(o && o.noCast);
    m.receiveShadow = !(o && o.noRecv);
    if (parent) parent.add(m);
    return m;
  };

  // viele gleiche Modelle auf einmal; list: [{x, y, z, ry, s, sy}]
  Mo.instances = function (parent, name, list, o) {
    var m = new T.InstancedMesh(Mo.geo(name), (o && o.material) || Mo.mat(), Math.max(1, list.length)), d = new T.Object3D();
    for (var i = 0; i < list.length; i++) {
      var s = list[i], k = s.s || 1;
      d.position.set(s.x, s.y || 0, s.z);
      d.rotation.set(0, s.ry || 0, 0);
      d.scale.set(k * (s.sx || 1), k * (s.sy || 1), k);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.count = list.length;
    m.instanceMatrix.needsUpdate = true;
    m.castShadow = !(o && o.noCast);
    m.receiveShadow = !(o && o.noRecv);
    m.frustumCulled = false;
    if (parent) parent.add(m);
    return m;
  };
})();
