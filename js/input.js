'use strict';
/* Erzhammer – Steuerung: Daumen-Joystick (überall auf dem Spielfeld ansetzen) und Tastatur */
(function () {
  var G = window.G;
  var inp = G.input = { dx: 0, dy: 0, joy: null, keys: {}, bot: false };
  var R = 46;

  function pos(canvas, e) {
    var r = canvas.getBoundingClientRect(), s = G.view.s;
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }

  inp.init = function (canvas) {
    canvas.addEventListener('pointerdown', function (e) {
      G.audio.unlock();
      if (G.S.view !== 'yard' || inp.joy) return;
      var p = pos(canvas, e);
      inp.joy = { id: e.pointerId, ox: p.x, oy: p.y, kx: p.x, ky: p.y };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      var j = inp.joy;
      if (!j || j.id !== e.pointerId) return;
      var p = pos(canvas, e), dx = p.x - j.ox, dy = p.y - j.oy, d = Math.hypot(dx, dy);
      if (d > R) {
        // Mittelpunkt wandert mit, damit der Daumen nie "am Anschlag" hängt
        j.ox += dx / d * (d - R); j.oy += dy / d * (d - R);
        dx = p.x - j.ox; dy = p.y - j.oy;
      }
      j.kx = j.ox + dx; j.ky = j.oy + dy;
      e.preventDefault();
    });
    function end(e) {
      if (inp.joy && inp.joy.id === e.pointerId) inp.joy = null;
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('lostpointercapture', end);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    window.addEventListener('keydown', function (e) { inp.keys[e.code] = true; });
    window.addEventListener('keyup', function (e) { inp.keys[e.code] = false; });
    window.addEventListener('blur', function () { inp.keys = {}; inp.joy = null; });
  };

  inp.clear = function () { inp.joy = null; inp.dx = 0; inp.dy = 0; };

  inp.update = function () {
    if (inp.bot) return;
    var j = inp.joy, k = inp.keys, dx = 0, dy = 0;
    if (j) {
      var vx = (j.kx - j.ox) / R, vy = (j.ky - j.oy) / R, mag = Math.hypot(vx, vy);
      if (mag > 0.14) {
        var f = Math.min(1, (mag - 0.14) / 0.45 + 0.25);
        dx = vx / mag * f; dy = vy / mag * f;
      }
    } else {
      if (k.ArrowLeft || k.KeyA) dx -= 1;
      if (k.ArrowRight || k.KeyD) dx += 1;
      if (k.ArrowUp || k.KeyW) dy -= 1;
      if (k.ArrowDown || k.KeyS) dy += 1;
      var m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
    }
    // Bildschirmrichtung in Weltrichtung drehen (Kamera schaut schräg aus Südwesten)
    inp.dx = (dx - dy) * 0.7071; inp.dy = (dx + dy) * 0.7071;
  };
})();
