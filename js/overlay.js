'use strict';
/* Erzhammer – Beschriftungen über der 3D-Szene: Gewichte, Sprechblasen, Preise, Hinweise, Joystick */
(function () {
  var G = window.G, C = G.CFG, M = G.MAP, D = G.D;
  var O = G.Overlay = {};
  var CREAM = '#fff4d6', UI = '#1d2b45', DARK = 'rgba(30,20,10,.85)';

  function pr(x, h, z) { return G.R3.project(x, h, z); }

  function truckTag(ctx, s) {
    var t = G.rt.trucks[s], b = G.S.bays[s];
    if (t.state !== 'waiting' || !(b.remaining > 0)) return;
    var p = pr(t.x - 20, 66, t.y), x = p.x, y = p.y - 16 + Math.sin(G.rt.time * 3 + s) * 2;
    var frac = G.clamp(b.patience / b.patienceMax, 0, 1);
    D.fillRR(ctx, x - 40, y - 17, 80, 38, 10, 'rgba(40,25,10,.25)');
    D.fillRR(ctx, x - 40, y - 19, 80, 38, 10, b.angry ? '#ffd9d4' : '#fff');
    ctx.fillStyle = b.angry ? '#ffd9d4' : '#fff';
    ctx.beginPath(); ctx.moveTo(x - 7, y + 18); ctx.lineTo(x + 7, y + 18); ctx.lineTo(x, y + 27); ctx.closePath(); ctx.fill();
    D.item(ctx, s + 1, x - 24, y - 4, 1);
    D.text(ctx, '× ' + b.remaining, x + 8, y - 4.5, 15, '#27324a');
    D.fillRR(ctx, x - 32, y + 8, 64, 6, 3, '#d7dbe2');
    if (!b.angry) D.fillRR(ctx, x - 32, y + 8, Math.max(6, 64 * frac), 6, 3, frac > 0.5 ? '#4cc777' : (frac > 0.22 ? '#f2a93b' : '#e2453a'));
    if (b.angry) {
      var ax = x + 40, ay = y - 20;
      ctx.fillStyle = '#e2453a'; ctx.beginPath(); ctx.arc(ax, ay, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a1410'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax - 7, ay - 5); ctx.lineTo(ax - 2, ay - 2); ctx.moveTo(ax + 7, ay - 5); ctx.lineTo(ax + 2, ay - 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(ax, ay + 7, 4.5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#5a1410';
      ctx.beginPath(); ctx.arc(ax - 4, ay, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ax + 4, ay, 1.4, 0, Math.PI * 2); ctx.fill();
    }
  }

  function machineBubble(ctx, s) {
    var S = G.S, mc = S.mach[s], st = C.STAGES[s], m = M.mach(s), hp = M.hopper(s), t = G.rt.time;
    var p = pr(hp.x, m.h + 30, hp.y), x = p.x, y = p.y - 26;
    if (mc.input < st.need && mc.output === 0) {
      y += Math.sin(t * 5) * 3;
      D.fillRR(ctx, x - 24, y - 17, 48, 32, 9, '#fff');
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 6, y + 14); ctx.lineTo(x + 6, y + 14); ctx.lineTo(x, y + 22); ctx.closePath(); ctx.fill();
      D.item(ctx, s, x - 8, y, 1);
      D.text(ctx, '!', x + 12, y - 1, 20, '#e2453a');
    } else if (mc.input > 0) {
      D.fillRR(ctx, x - 22, y - 2, 44, 18, 9, 'rgba(29,43,69,.88)');
      D.item(ctx, s, x - 11, y + 8, 1);
      D.text(ctx, String(mc.input), x + 7, y + 7.5, 11, '#fff');
    }
    if (mc.output >= C.OUT_CAP) {
      var pf = M.plat(s), q = pr(pf.x + pf.w / 2, 22, pf.y + pf.d / 2);
      D.text(ctx, 'Voll!', q.x, q.y + Math.sin(t * 5) * 2, 14, '#ffe27a', DARK);
    }
  }

  function world(ctx) {
    var S = G.S, rt = G.rt, Wd = G.World, P = S.player, t = rt.time, s, i, p;

    // Lagerschild
    var Y = M.yard, cap = G.Mill.yardCap(), full = S.yard.stock >= cap;
    p = pr(Y.x - 26, 0, Y.y + Y.d * 0.62);
    D.fillRR(ctx, p.x - 56, p.y - 11, 112, 22, 11, full ? '#b23a2e' : UI);
    D.item(ctx, 0, p.x - 42, p.y, 1);
    D.text(ctx, G.fmt(S.yard.stock) + ' / ' + G.fmt(cap) + ' kg', p.x + 8, p.y + 0.5, 11.5, CREAM);

    // Bauplätze
    for (s = 1; s < C.NS; s++) {
      if (S.areas > s && !S.mach[s].built) {
        var m = M.mach(s);
        p = pr(m.x + m.w / 2, 0, m.y + 36);
        D.text(ctx, 'Bauplatz: ' + C.STAGES[s].name, p.x, p.y - 8, 12, CREAM, 'rgba(90,55,20,.85)');
        D.text(ctx, C.ITEMS[s] + ' → ' + C.ITEMS[s + 1], p.x, p.y + 8, 11, '#ffe27a', 'rgba(90,55,20,.85)');
      }
    }

    // Namen der Ausbau-Felder
    for (i = 0; i < Wd.pads.length; i++) {
      var pad = Wd.pads[i];
      if (!Wd.padVisible(pad)) continue;
      p = pr(pad.x, 0, pad.y);
      if (p.x < -40 || p.x > G.view.w + 40 || p.y < -40 || p.y > G.view.h + 40) continue;
      // steht der Arbeiter auf dem Feld, verdeckt die Gewichtsanzeige sonst den Namen
      if (Math.abs(P.x - pad.x) < 34 && Math.abs(P.y - pad.y) < 34) continue;
      D.text(ctx, Wd.padLabel(pad), p.x, p.y - 34, 11.5, CREAM, 'rgba(40,25,10,.8)');
    }

    for (s = 0; s < C.NS; s++) {
      if (S.areas > s && S.mach[s].built) machineBubble(ctx, s);
      if (Wd.bayActive(s)) {
        truckTag(ctx, s);
        if (S.bays[s].cash > 0) {
          var cp = M.cashPad(s);
          p = pr(cp.x, 16, cp.y);
          D.text(ctx, '+' + G.fmt(S.bays[s].cash), p.x, p.y - 14, 14, '#ffe27a', DARK);
        }
      }
    }

    // schwebende Texte
    for (i = 0; i < rt.texts.length; i++) {
      var tx = rt.texts[i], kk = tx.t / tx.dur;
      p = pr(tx.x, tx.h, tx.y);
      ctx.globalAlpha = kk > 0.7 ? (1 - kk) / 0.3 : 1;
      var pop = kk < 0.12 ? 0.6 + kk / 0.12 * 0.4 : 1;
      D.text(ctx, tx.txt, G.clamp(p.x, 70, G.view.w - 70), p.y - kk * 34, tx.size * pop, tx.col, DARK);
      ctx.globalAlpha = 1;
    }

    // Gewicht über dem Stapel
    var tot = Wd.total(P.load);
    var pp = pr(P.x, 0, P.y);
    if (tot) {
      var lim = Wd.bridgeLimit(), pc = Wd.cap();
      var over = tot > lim && P.y < 520 && P.load[0] > 0;
      p = pr(P.x, Math.max(58, 30 + Math.min(tot, 26) * 4.4), P.y);
      var col = over ? '#ff6b5e' : (rt.limitOk > 0 ? '#7dffa0' : (tot >= pc ? '#ffe27a' : '#fff'));
      var txt = tot + ' kg' + (rt.limitOk > 0 && !over ? ' ✓' : (tot >= pc ? ' MAX' : ''));
      D.text(ctx, txt, p.x, p.y - 12, over ? 18 : 16, col, DARK);
    }

    // Wegweiser zum nächsten Ziel
    var pos = rt.hint && rt.hint.pos;
    if (pos) {
      var b = Math.abs(Math.sin(t * 4)) * 8;
      var q = pr(pos.x, 0, pos.y);
      ctx.fillStyle = '#ffcb3d'; ctx.strokeStyle = 'rgba(40,25,10,.8)'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
      if (q.x > 10 && q.x < G.view.w - 10 && q.y > 120 && q.y < G.view.h - 10) {
        var gx = q.x, gy = q.y - 46 - b;
        ctx.beginPath(); ctx.moveTo(gx - 10, gy - 12); ctx.lineTo(gx + 10, gy - 12); ctx.lineTo(gx, gy + 4); ctx.closePath(); ctx.stroke(); ctx.fill();
      }
      var dx = q.x - pp.x, dy = q.y - pp.y, d = Math.hypot(dx, dy);
      if (d > 120) {
        var a = Math.atan2(dy, dx), r = 48 + b * 0.5;
        ctx.save();
        ctx.translate(pp.x + Math.cos(a) * r, pp.y - 18 + Math.sin(a) * r);
        ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -9); ctx.lineTo(-2, 0); ctx.lineTo(-7, 9); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.restore();
      }
    }

    // Joystick
    var j = G.input.joy;
    if (j) {
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(j.ox, j.oy, 46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.arc(j.kx, j.ky, 20, 0, Math.PI * 2); ctx.fill();
    }
  }

  function mill(ctx) {
    var m = G.rt.mill, v = G.view, MC = C.MILL, p;
    p = pr(MC.BELT_END + 60, 34, 58);
    D.text(ctx, 'LAGER', p.x, p.y, 12, CREAM, 'rgba(30,40,55,.8)');
    if (m.blocked) {
      p = pr(170, 0, 110);
      var by = p.y + Math.sin(G.rt.time * 5) * 2;
      D.fillRR(ctx, v.w / 2 - 100, by - 16, 200, 32, 16, '#b23a2e');
      D.text(ctx, 'Lager voll – Band steht!', v.w / 2, by + 0.5, 14, '#fff');
    }
  }

  O.draw = function (ctx) {
    var v = G.view, k = v.s * v.dpr;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    if (G.S.view === 'mill') mill(ctx); else world(ctx);
  };
})();
