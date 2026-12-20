'use strict';
/* Erzhammer – Zeichenhelfer (alles wird mit Canvas-Formen gezeichnet, keine Bilddateien) */
(function () {
  var G = window.G;
  var D = G.D = {};
  D.FONT = '"Baloo 2","Nunito","Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif';

  D.rr = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };
  D.fillRR = function (ctx, x, y, w, h, r, col) { ctx.fillStyle = col; D.rr(ctx, x, y, w, h, r); ctx.fill(); };

  // Quader: Grundfläche (x,y,w,d) am Boden, Höhe h. Vorderseite + Deckfläche.
  D.box = function (ctx, x, y, w, d, h, top, front, r) {
    r = r || 0;
    ctx.fillStyle = front;
    if (r) { D.rr(ctx, x, y + d - h - r, w, h + r, r); ctx.fill(); } else ctx.fillRect(x, y + d - h, w, h);
    ctx.fillStyle = top;
    if (r) { D.rr(ctx, x, y - h, w, d, r); ctx.fill(); } else ctx.fillRect(x, y - h, w, d);
  };

  D.shadow = function (ctx, x, y, rx, ry, a) {
    ctx.fillStyle = 'rgba(40,25,10,' + (a || 0.2) + ')';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  };

  D.text = function (ctx, str, x, y, size, fill, stroke, align, weight) {
    ctx.font = (weight || 800) + ' ' + size + 'px ' + D.FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    if (stroke) {
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2.5, size * 0.26); ctx.strokeStyle = stroke;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(str, x, y);
  };

  // ---------- Waren ----------
  var STONES = [
    [-6, 1, -4, -4, 1, -5, 6, -2, 5, 3, -1, 5, -5, 4],
    [-6, -1, -2, -5, 4, -4, 6, 0, 3, 4, -3, 5],
    [-5, 2, -5, -3, 0, -5, 5, -3, 6, 2, 1, 5],
    [-6, 0, -3, -4, 3, -5, 6, -1, 4, 4, -2, 4]
  ];
  function poly(ctx, p, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x + p[0] * s, y + p[1] * s);
    for (var i = 2; i < p.length; i += 2) ctx.lineTo(x + p[i] * s, y + p[i + 1] * s);
    ctx.closePath();
  }
  D.ore = function (ctx, x, y, v, s) {
    s = s || 1; v = v & 3;
    var p = STONES[v];
    ctx.fillStyle = '#4b5563'; poly(ctx, p, x, y + 1.6 * s, s); ctx.fill();
    ctx.fillStyle = v % 2 ? '#7b8798' : '#6d7889'; poly(ctx, p, x, y, s); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.moveTo(x + p[0] * s, y + p[1] * s); ctx.lineTo(x + p[2] * s, y + p[3] * s); ctx.lineTo(x + p[4] * s, y + p[5] * s); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2913d';
    ctx.fillRect(x - 1.5 * s + v, y + 0.5 * s, 2.2 * s, 2 * s);
    ctx.fillRect(x + 2 * s - v * 0.6, y - 2.5 * s, 1.6 * s, 1.6 * s);
  };
  D.ingot = function (ctx, x, y) {
    ctx.fillStyle = '#7d8a9b';
    ctx.beginPath(); ctx.moveTo(x - 7, y + 4); ctx.lineTo(x + 7, y + 4); ctx.lineTo(x + 6, y - 1); ctx.lineTo(x - 6, y - 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9e2ec';
    ctx.beginPath(); ctx.moveTo(x - 6, y - 1); ctx.lineTo(x + 6, y - 1); ctx.lineTo(x + 4.5, y - 4.5); ctx.lineTo(x - 4.5, y - 4.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(x - 3.5, y - 3.8, 4, 1.2);
  };
  D.gear = function (ctx, x, y) {
    ctx.fillStyle = '#8a5418';
    ctx.beginPath(); ctx.ellipse(x, y + 1.5, 6.5, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cf8532';
    ctx.beginPath();
    for (var i = 0; i < 16; i++) {
      var a = i / 16 * Math.PI * 2, r = i % 2 ? 6.6 : 4.9;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.78);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5e3a10';
    ctx.beginPath(); ctx.ellipse(x, y, 1.9, 1.5, 0, 0, Math.PI * 2); ctx.fill();
  };
  D.motor = function (ctx, x, y) {
    D.fillRR(ctx, x - 7, y - 2, 14, 7, 2, '#9c2f2f');
    D.fillRR(ctx, x - 7, y - 6, 14, 8, 2, '#e25555');
    ctx.fillStyle = '#cfd8e3'; ctx.fillRect(x - 4, y - 8, 3, 4); ctx.fillRect(x + 1, y - 8, 3, 4);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - 5.5, y - 4.5, 11, 1.4);
  };
  D.coin = function (ctx, x, y, r) {
    r = r || 5;
    ctx.fillStyle = '#b97a10';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.3, r, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffcb3d';
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0a6';
    ctx.beginPath(); ctx.ellipse(x - r * 0.2, y - r * 0.15, r * 0.45, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  };
  // Waren der Kristallmine
  function tri(ctx, a, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[2], a[3]); ctx.lineTo(a[4], a[5]); ctx.closePath(); ctx.fill(); }
  D.crystal = function (ctx, x, y) {
    tri(ctx, [x - 7, y + 5, x - 3.5, y - 6, x - 0.5, y + 5], '#b44fd0');
    tri(ctx, [x - 2, y + 5, x + 2.5, y - 8.5, x + 6, y + 5], '#e27af0');
    tri(ctx, [x + 2.5, y - 8.5, x + 6, y + 5, x + 3.4, y + 5], '#a03fc0');
    tri(ctx, [x + 3, y + 5, x + 6.5, y - 2.5, x + 8.5, y + 5], '#57d7ea');
  };
  D.gem = function (ctx, x, y) {
    ctx.fillStyle = '#2aa9c4'; ctx.beginPath(); ctx.moveTo(x - 7, y - 2); ctx.lineTo(x, y + 6.5); ctx.lineTo(x + 7, y - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6fe3f2'; ctx.beginPath(); ctx.moveTo(x - 7, y - 2); ctx.lineTo(x - 4, y - 6); ctx.lineTo(x + 4, y - 6); ctx.lineTo(x + 7, y - 2); ctx.closePath(); ctx.fill();
    tri(ctx, [x - 2.5, y - 2, x, y - 6, x + 2.5, y - 2], '#c9f7fc');
  };
  D.ring = function (ctx, x, y) {
    ctx.strokeStyle = '#e8ae2c'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x, y + 1.5, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#fff0a6'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y + 1.5, 5, 3.6, 4.9); ctx.stroke();
    ctx.fillStyle = '#e27af0'; ctx.beginPath(); ctx.moveTo(x - 3, y - 4.5); ctx.lineTo(x, y - 8); ctx.lineTo(x + 3, y - 4.5); ctx.lineTo(x, y - 2.2); ctx.closePath(); ctx.fill();
  };
  D.crown = function (ctx, x, y) {
    ctx.fillStyle = '#e8ae2c';
    ctx.beginPath(); ctx.moveTo(x - 7.5, y + 5); ctx.lineTo(x - 7.5, y - 5); ctx.lineTo(x - 3.6, y - 0.5); ctx.lineTo(x, y - 7); ctx.lineTo(x + 3.6, y - 0.5);
    ctx.lineTo(x + 7.5, y - 5); ctx.lineTo(x + 7.5, y + 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b97f14'; ctx.fillRect(x - 7.5, y + 2.4, 15, 2.6);
    ctx.fillStyle = '#e2453a'; ctx.beginPath(); ctx.arc(x, y + 0.4, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#57d7ea'; ctx.beginPath(); ctx.arc(x - 4.6, y + 0.9, 1.1, 0, Math.PI * 2); ctx.arc(x + 4.6, y + 0.9, 1.1, 0, Math.PI * 2); ctx.fill();
  };
  var ALT = [D.crystal, D.gem, D.ring, D.crown];
  D.item = function (ctx, type, x, y, v) {
    if (type < 4 && G.mine().def.icons) { ALT[type](ctx, x, y); return; }
    if (type === 0) D.ore(ctx, x, y, v || 0, 1);
    else if (type === 1) D.ingot(ctx, x, y);
    else if (type === 2) D.gear(ctx, x, y);
    else if (type === 3) D.motor(ctx, x, y);
    else D.coin(ctx, x, y, 5);
  };
  var SLAB = [['#7a8696', '#566170'], ['#d5dee8', '#8f9dae'], ['#e8ae2c', '#a8761a'], ['#e25555', '#9c2f2f']];
  D.slab = function (ctx, type, x, y) {
    var c = SLAB[type];
    D.fillRR(ctx, x - 7.5, y - 2, 15, 5.6, 2, c[1]);
    D.fillRR(ctx, x - 7.5, y - 3.4, 15, 4.4, 2, c[0]);
    if (type === 0) { ctx.fillStyle = '#f2913d'; ctx.fillRect(x - 3, y - 2.4, 2.4, 1.8); ctx.fillRect(x + 2, y - 2.8, 1.8, 1.6); }
  };
  // Stapel auf dem Rücken: counts = [erz, barren, zahnrad, motor]
  D.stack = function (ctx, x, y, counts) {
    var i = 0, t, k, perCol = 26;
    for (t = 0; t < 4; t++) {
      for (k = 0; k < counts[t]; k++, i++) {
        if (i >= perCol * 4) return;
        var col = Math.floor(i / perCol), row = i % perCol;
        var cx = x + (col === 0 ? 0 : (col === 1 ? -13 : (col === 2 ? 13 : 0)));
        var cy = y + (col === 3 ? -9 : 0);
        D.slab(ctx, t, cx + ((row * 7) % 3 - 1) * 0.6, cy - 14 - row * 3.4);
      }
    }
  };

  // ---------- Figuren ----------
  D.person = function (ctx, x, y, o) {
    var bob = o.moving ? Math.abs(Math.sin(o.walk)) * 2.2 : 0;
    var sw = o.moving ? Math.sin(o.walk) * 3.2 : 0;
    D.shadow(ctx, x, y + 1, 11, 4.5, 0.24);
    // Beine
    ctx.fillStyle = '#39405a';
    D.rr(ctx, x - 6.5, y - 9 + Math.max(0, sw) * 0.6, 5.5, 9 - Math.max(0, sw) * 0.6, 2); ctx.fill();
    D.rr(ctx, x + 1, y - 9 + Math.max(0, -sw) * 0.6, 5.5, 9 - Math.max(0, -sw) * 0.6, 2); ctx.fill();
    // Körper
    var by = y - 27 - bob;
    D.fillRR(ctx, x - 9.5, by, 19, 20, 7, o.body);
    ctx.fillStyle = 'rgba(0,0,0,.14)'; D.rr(ctx, x - 9.5, by + 12, 19, 8, 6); ctx.fill();
    ctx.fillStyle = o.strap; ctx.fillRect(x - 6, by + 2, 2.6, 12); ctx.fillRect(x + 3.4, by + 2, 2.6, 12);
    // Arme
    ctx.fillStyle = o.skin;
    ctx.beginPath(); ctx.arc(x - 10.5, by + 10 + sw * 0.5, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 10.5, by + 10 - sw * 0.5, 3.2, 0, Math.PI * 2); ctx.fill();
    // Kopf
    var hy = by - 5;
    ctx.fillStyle = o.skin;
    ctx.beginPath(); ctx.arc(x, hy, 8.2, 0, Math.PI * 2); ctx.fill();
    if (o.fy > -0.35) {
      ctx.fillStyle = '#2b2b3a';
      ctx.beginPath(); ctx.arc(x - 3 + o.fx * 3, hy + 1, 1.25, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 3 + o.fx * 3, hy + 1, 1.25, 0, Math.PI * 2); ctx.fill();
    }
    // Helm
    ctx.fillStyle = o.hat;
    ctx.beginPath(); ctx.arc(x, hy - 2, 9, Math.PI, 0); ctx.closePath(); ctx.fill();
    D.fillRR(ctx, x - 11, hy - 3.2, 22, 3.6, 1.8, o.hat);
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.ellipse(x - 3, hy - 7, 3, 1.6, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x - 11, hy - 0.6, 22, 1);
  };

  // ---------- Symbole für Ausbau-Felder ----------
  D.icon = function (ctx, name, x, y, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var i;
    if (name === 'bridge') {
      ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(12, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-12, 4); ctx.quadraticCurveTo(0, -12, 12, 4); ctx.stroke();
      ctx.lineWidth = 1.8;
      for (i = -6; i <= 6; i += 6) { ctx.beginPath(); ctx.moveTo(i, 4); ctx.lineTo(i, i === 0 ? -4 : -1); ctx.stroke(); }
    } else if (name === 'expand') {
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (i = 0; i < 4; i++) {
        var dx = dirs[i][0], dy = dirs[i][1];
        ctx.beginPath(); ctx.moveTo(dx * 3, dy * 3); ctx.lineTo(dx * 11, dy * 11); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dx * 12, dy * 12); ctx.lineTo(dx * 7 - dy * 4, dy * 7 - dx * 4); ctx.lineTo(dx * 7 + dy * 4, dy * 7 + dx * 4); ctx.closePath(); ctx.fill();
      }
    } else if (name === 'build') {
      ctx.rotate(-0.6);
      ctx.fillRect(-1.6, -6, 3.2, 17);
      D.rr(ctx, -8, -12, 16, 8, 2); ctx.fill();
    } else if (name === 'speed') {
      for (i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-7, 3 + i * 6); ctx.lineTo(0, -3 + i * 6); ctx.lineTo(7, 3 + i * 6); ctx.stroke(); }
    } else if (name === 'belt') {
      D.rr(ctx, -12, -5, 24, 10, 5); ctx.stroke();
      for (i = -6; i <= 6; i += 6) { ctx.beginPath(); ctx.arc(i, 0, 1.6, 0, Math.PI * 2); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-4, -10); ctx.lineTo(4, -10); ctx.lineTo(1, -13); ctx.moveTo(4, -10); ctx.lineTo(1, -7.5); ctx.lineWidth = 1.8; ctx.stroke();
    } else if (name === 'helper') {
      ctx.beginPath(); ctx.arc(-2, -5, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-2, 11, 9, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(9, -8); ctx.lineTo(9, 0); ctx.moveTo(5, -4); ctx.lineTo(13, -4); ctx.stroke();
    }
    ctx.restore();
  };

  // ---------- Deko ----------
  D.cactus = function (ctx, x, y, s) {
    D.shadow(ctx, x, y + 1, 9 * s, 3.5 * s, 0.18);
    ctx.fillStyle = '#3f9463';
    D.rr(ctx, x - 4.5 * s, y - 30 * s, 9 * s, 30 * s, 4.5 * s); ctx.fill();
    D.rr(ctx, x - 12 * s, y - 20 * s, 5 * s, 11 * s, 2.5 * s); ctx.fill();
    ctx.fillRect(x - 12 * s, y - 13 * s, 9 * s, 4 * s);
    D.rr(ctx, x + 7 * s, y - 25 * s, 5 * s, 12 * s, 2.5 * s); ctx.fill();
    ctx.fillRect(x + 3 * s, y - 17 * s, 9 * s, 4 * s);
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(x - 2.6 * s, y - 27 * s, 1.8 * s, 22 * s);
  };
  D.rock = function (ctx, x, y, s, v) {
    D.shadow(ctx, x, y + 2, 12 * s, 4 * s, 0.16);
    var p = STONES[v & 3];
    ctx.fillStyle = '#b08458'; poly(ctx, p, x, y - 4 * s, 2 * s); ctx.fill();
    ctx.fillStyle = '#c99c6b'; poly(ctx, p, x - 1 * s, y - 6.5 * s, 1.75 * s); ctx.fill();
  };
})();
