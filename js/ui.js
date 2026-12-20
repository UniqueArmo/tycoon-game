'use strict';
/* Erzhammer – Bedienoberfläche: Geldanzeige, Hammerwerk-Karten, Laden, Menü */
(function () {
  var G = window.G, C = G.CFG;
  var UI = G.UI = {};
  var el = {}, cards = [], rows = [], hats = [], cache = {};

  function $(id) { return document.getElementById(id); }
  function put(key, val, fn) { if (cache[key] !== val) { cache[key] = val; fn(val); } }

  function ham(extra) {
    return '<svg viewBox="0 0 48 48"><g transform="rotate(38 24 24)"><rect x="21" y="14" width="6" height="30" rx="3" fill="#d7a05c"/>' +
      '<rect x="9" y="6" width="30" height="15" rx="5" fill="#c9d3de"/><rect x="9" y="15" width="30" height="6" rx="3" fill="#8b98aa"/></g>' + extra + '</svg>';
  }
  var ICONS = {
    hammers: ham('<path d="M7 35h14M14 28v14" stroke="#7dffa0" stroke-width="5" stroke-linecap="round"/>'),
    speed: ham('<path d="M3 16h11M1 24h9M4 32h9" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>'),
    power: '<svg viewBox="0 0 48 48"><path d="M24 3l5 12 12-6-5 13 10 6-12 3 2 13-10-8-9 9 1-13-13-2 10-7-6-12 12 5z" fill="#ffcb3d" stroke="#b97a10" stroke-width="2" stroke-linejoin="round"/><circle cx="24" cy="24" r="6" fill="#fff6c9"/></svg>',
    grade: '<svg viewBox="0 0 48 48"><path d="M8 30l6-16 14-6 12 10 2 14-10 10-18-2z" fill="#7b8798"/><path d="M8 30l6-16 14-6-4 16z" fill="#9aa6b6"/>' +
      '<rect x="18" y="24" width="8" height="7" fill="#f2913d"/><rect x="29" y="16" width="6" height="5" fill="#f2913d"/><rect x="26" y="33" width="5" height="4" fill="#f2913d"/>' +
      '<path d="M39 3l1.8 4.2L45 9l-4.2 1.8L39 15l-1.8-4.2L33 9l4.2-1.8z" fill="#fff"/></svg>',
    density: '<svg viewBox="0 0 48 48"><path d="M4 30l4-9 9-3 7 6 1 9-6 5-11-1z" fill="#7b8798"/><path d="M24 20l4-9 9-3 7 6 1 9-6 5-11-1z" fill="#9aa6b6"/>' +
      '<path d="M18 40l3-7 7-2 6 5v6l-5 4-8-1z" fill="#6d7889"/><rect x="11" y="27" width="5" height="4" fill="#f2913d"/><rect x="32" y="16" width="5" height="4" fill="#f2913d"/><rect x="25" y="38" width="4" height="3" fill="#f2913d"/></svg>',
    yard: '<svg viewBox="0 0 48 48"><path d="M6 20l18-12 18 12v20H6z" fill="#c9d3de"/><path d="M5 21l19-13 19 13" fill="none" stroke="#8b98aa" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<rect x="14" y="26" width="20" height="14" rx="2" fill="#f2913d"/><path d="M14 31h20M24 26v14" stroke="#b9621c" stroke-width="2"/></svg>'
  };

  function open(id) { el[id].hidden = false; G.input.clear(); G.audio.play('tap'); }
  function close(id) { el[id].hidden = true; }

  // ---------- Aufbau ----------
  UI.init = function () {
    ['frame', 'moneyVal', 'hint', 'btnMill', 'btnYard', 'btnShop', 'btnSound', 'btnMenu', 'cards', 'stock', 'stockFill', 'stockTxt',
      'shop', 'shopList', 'shopMoney', 'menu', 'stats', 'btnReset', 'goal', 'starsTop', 'away', 'awayTxt', 'awayGain', 'btnAway',
      'mineTxt', 'mineBar', 'btnMine', 'starCnt'].forEach(function (id) { el[id] = $(id); });
    el.goalTxt = el.goal.querySelector('.gt');
    el.goalBar = el.goal.querySelector('.gb i');
    el.goalNum = el.goal.querySelector('.gn');
    el.goalRew = el.goal.querySelector('.gr b');
    el.goal.addEventListener('click', claimGoal);
    el.btnAway.addEventListener('click', function () { G.audio.unlock(); G.audio.play('cash'); close('away'); });
    var mineT = null;
    el.btnMine.addEventListener('click', function () {
      G.audio.unlock();
      var pr = G.World.progress();
      if (pr[0] < pr[1]) { G.audio.play('deny'); return; }
      if (!el.btnMine.classList.contains('arm')) {
        el.btnMine.classList.add('arm');
        el.btnMine.textContent = 'Sicher? Alles beginnt neu – nochmal tippen';
        mineT = setTimeout(fillMine, 3500);
        return;
      }
      clearTimeout(mineT);
      newMine();
    });
    el.millBadge = el.btnMill.querySelector('.badge');
    el.shopBadge = el.btnShop.querySelector('.badge');

    G.MILLUP.forEach(function (up) {
      var b = document.createElement('button');
      b.className = 'card';
      b.innerHTML = '<span class="cn">' + up.name + '</span><span class="ci">' + ICONS[up.id] + '</span><span class="cl"></span>' +
        '<span class="cc"><i class="coin"></i><b></b></span>';
      b.addEventListener('click', function () { G.audio.unlock(); G.Mill.buy(up); });
      el.cards.appendChild(b);
      cards.push({ up: up, el: b, lvl: b.querySelector('.cl'), cost: b.querySelector('.cc b'), key: null });
    });

    G.SHOP.forEach(function (it) {
      if (it.sec) {
        var h = document.createElement('div');
        h.className = 'sec'; h.textContent = it.sec;
        el.shopList.appendChild(h);
        return;
      }
      var r = document.createElement('div');
      r.className = 'row';
      var pips = '';
      for (var i = 0; !it.inf && i < it.costs.length; i++) pips += '<i></i>';
      r.innerHTML = '<span class="ri">' + it.icon + '</span><span class="rt"><b>' + it.name + '</b><small></small><span class="pips">' + pips + '</span></span>' +
        '<button class="buy"><i class="coin"></i><span></span></button>';
      var buy = r.querySelector('.buy');
      buy.addEventListener('click', function () { buyShop(it); });
      el.shopList.appendChild(r);
      rows.push({ it: it, desc: r.querySelector('small'), pips: r.querySelectorAll('.pips i'), buy: buy, txt: buy.querySelector('span'), key: null });
    });
    var hs = document.createElement('div');
    hs.className = 'sec'; hs.textContent = 'Helmfarbe';
    el.shopList.appendChild(hs);
    var grid = document.createElement('div');
    grid.id = 'hats';
    el.shopList.appendChild(grid);
    G.HATS.forEach(function (hat) {
      var b = document.createElement('button');
      b.className = 'hat';
      b.style.setProperty('--c', hat.col);
      b.innerHTML = '<span class="sw"></span><b>' + hat.name + '</b><small></small>';
      b.addEventListener('click', function () { pickHat(hat); });
      grid.appendChild(b);
      hats.push({ hat: hat, el: b, small: b.querySelector('small'), key: null });
    });

    el.btnYard.addEventListener('click', function () { G.audio.unlock(); G.audio.play('tap'); G.setView('yard'); });
    el.btnMill.addEventListener('click', function () { G.audio.unlock(); G.audio.play('tap'); G.setView('mill'); });
    el.btnShop.addEventListener('click', function () { G.audio.unlock(); open('shop'); });
    el.btnMenu.addEventListener('click', function () { G.audio.unlock(); fillStats(); fillMine(); open('menu'); });
    el.btnSound.addEventListener('click', function () {
      G.audio.unlock();
      G.S.sound = !G.S.sound;
      G.audio.setEnabled(G.S.sound);
      G.audio.play('tap');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) {
      b.addEventListener('click', function () { close(b.getAttribute('data-close')); });
    });
    ['shop', 'menu'].forEach(function (id) {
      el[id].addEventListener('click', function (e) { if (e.target === el[id]) close(id); });
    });

    var armT = null;
    el.btnReset.addEventListener('click', function () {
      if (!el.btnReset.classList.contains('arm')) {
        el.btnReset.classList.add('arm');
        el.btnReset.textContent = 'Wirklich alles löschen? Nochmal tippen';
        armT = setTimeout(function () {
          el.btnReset.classList.remove('arm');
          el.btnReset.textContent = 'Spielstand löschen';
        }, 3500);
        return;
      }
      clearTimeout(armT);
      G.nosave = true;
      G.wipe();
      window.location.reload();
    });
  };

  // ---------- Laden ----------
  function buyShop(it) {
    var S = G.S, cost = G.shopCost(it);
    G.audio.unlock();
    if (cost === null) return;
    if (S.money < cost) { G.audio.play('deny'); return; }
    S.money -= cost;
    S.shop[it.id]++;
    G.audio.play('buy');
    G.save();
  }
  function pickHat(hat) {
    var S = G.S, owned = S.hats.owned.indexOf(hat.id) >= 0;
    G.audio.unlock();
    if (!owned) {
      if (S.money < hat.cost) { G.audio.play('deny'); return; }
      S.money -= hat.cost;
      S.hats.owned.push(hat.id);
      G.audio.play('buy');
    } else G.audio.play('tap');
    S.hats.cur = hat.id;
    G.save();
  }
  function shopAffordable() {
    var S = G.S;
    for (var i = 0; i < rows.length; i++) {
      var cost = G.shopCost(rows[i].it);
      if (cost !== null && S.money >= cost) return true;
    }
    return false;
  }

  // ---------- Ziele ----------
  function claimGoal() {
    var S = G.S, g = G.goalAt(S.goal);
    G.audio.unlock();
    if (g.cur(S) < g.need) { G.audio.play('tap'); return; }
    S.money += G.goalReward(g);
    S.goal++;
    G.audio.play('cash');
    G.save();
  }

  // ---------- Neue Mine (Neustart mit Dauerbonus) ----------
  function fillMine() {
    var S = G.S, pr = G.World.progress(), ok = pr[0] >= pr[1], next = G.mineAt(S.stars + 1);
    el.starCnt.textContent = '– ' + G.mine().name;
    el.mineTxt.textContent = 'Ist im Hof alles gebaut und ausgebaut (' + pr[0] + ' von ' + pr[1] + '), geht es weiter in die nächste Mine: ' +
      next.name + ' mit ' + next.def.itemsDat.join(', ') + '. Dort beginnt alles neu – die Waren bringen ×' + C.MINE_PRICE +
      ', der Ausbau kostet ×' + C.MINE_COST + '. Helmfarben und Nachtschicht bleiben erhalten.';
    el.mineBar.style.width = (pr[0] / pr[1] * 100) + '%';
    el.btnMine.className = 'big' + (ok ? '' : ' no');
    el.btnMine.textContent = ok ? 'Auf zur nächsten Mine: ' + next.name : 'Erst den Hof fertig ausbauen';
  }
  function newMine() {
    var S = G.S, N = G.newState();
    N.stars = S.stars + 1;
    N.money = C.START_MONEY * G.mineAt(N.stars).cost;
    N.base = { crushed: S.stats.crushed, sold: S.stats.sold.slice(), trucks: S.stats.trucks, earned: S.stats.earned };
    N.stats = S.stats;
    N.hats = S.hats;
    N.sound = S.sound;
    N.shop.night = S.shop.night;
    N.seenYard = true;
    G.S = N;
    G.save();
    G.nosave = true;           // der neue Stand ist gesichert; beim Neuladen nichts mehr überschreiben
    window.location.reload();
  }

  // ---------- Rückkehr nach einer Pause ----------
  UI.showAway = function (res) {
    var m = Math.floor(res.sec / 60), h = Math.floor(m / 60);
    el.awayTxt.textContent = 'Du warst ' + (h ? h + ' Std. ' : '') + (m % 60) + ' Min. weg – deine Mine hat mit ' + Math.round(C.OFFLINE_EFF * 100) + ' % Leistung weitergearbeitet' +
      (res.capped ? ' (höchstens ' + C.OFFLINE_H[G.S.shop.night] + ' Std., mehr mit der Nachtschicht im Laden).' : '.');
    el.awayGain.querySelector('b').textContent = '+' + G.fmt(res.gain);
    el.away.hidden = false;
  };

  function fillStats() {
    var S = G.S, st = S.stats, t = Math.floor(st.time);
    var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
    var list = [
      ['Spielzeit', (h ? h + ' h ' : '') + m + ' min'],
      ['Mine', G.mine().name],
      ['Gestein zerschlagen', G.fmt(st.crushed) + ' kg'],
      [C.ITEMS[1] + ' verkauft', G.fmt(st.sold[0])],
      [C.ITEMS[2] + ' verkauft', G.fmt(st.sold[1])],
      [C.ITEMS[3] + ' verkauft', G.fmt(st.sold[2])],
      [C.ITEMS[4] + ' verkauft', G.fmt(st.sold[3])],
      ['LKW beladen', G.fmt(st.trucks)],
      ['Einnahmen gesamt', G.fmt(st.earned)],
      ['In die Schlucht gefallen', G.fmt(st.lost) + ' kg'],
      ['Abgeschlossene Minen', G.fmt(S.stars)]
    ];
    el.stats.innerHTML = list.map(function (r) { return '<span>' + r[0] + '</span><b>' + r[1] + '</b>'; }).join('');
  }

  // ---------- laufende Aktualisierung ----------
  function updCard(c) {
    var S = G.S, l = S.mill[c.up.id], cost = G.Mill.upCost(c.up);
    var can = cost !== null && S.money >= cost;
    var key = l + '|' + (cost === null ? 'm' : can);
    if (c.key === key) return;
    c.key = key;
    c.el.className = 'card' + (cost === null ? ' max' : (can ? ' can' : ''));
    c.lvl.textContent = c.up.info(l);
    c.cost.textContent = cost === null ? 'MAX' : G.fmtShort(cost);
  }
  function updRow(r) {
    var S = G.S, it = r.it, l = S.shop[it.id], cost = G.shopCost(it);
    var can = cost !== null && S.money >= cost;
    var key = l + '|' + (cost === null ? 'm' : can);
    if (r.key === key) return;
    r.key = key;
    r.desc.textContent = it.info(l) + (cost !== null ? '  →  ' + it.info(l + 1) : '');
    for (var i = 0; i < r.pips.length; i++) r.pips[i].className = i < l ? 'on' : '';
    r.buy.className = 'buy' + (cost === null ? ' max' : (can ? '' : ' no'));
    r.txt.textContent = cost === null ? 'Max' : G.fmtShort(cost);
  }
  function updHat(h) {
    var S = G.S, owned = S.hats.owned.indexOf(h.hat.id) >= 0, cur = S.hats.cur === h.hat.id;
    var can = owned || S.money >= h.hat.cost;
    var key = (owned ? 1 : 0) + '|' + (cur ? 1 : 0) + '|' + (can ? 1 : 0);
    if (h.key === key) return;
    h.key = key;
    h.el.className = 'hat' + (cur ? ' cur' : '') + (can ? '' : ' no');
    h.small.innerHTML = cur ? 'Aktiv' : (owned ? 'Tragen' : '<i class="coin"></i>' + G.fmtShort(h.hat.cost));
  }

  UI.update = function () {
    var S = G.S, rt = G.rt, i;
    put('money', Math.floor(S.money), function (v) {
      el.moneyVal.textContent = G.fmt(v);
      el.shopMoney.textContent = G.fmt(v);
    });
    put('view', S.view, function (v) { el.frame.setAttribute('data-view', v); });
    put('sound', S.sound, function (v) { el.btnSound.textContent = v ? '🔊' : '🔇'; });
    var h = rt.hint || { txt: '' };
    put('hint', h.txt + '|' + (h.warn ? 1 : 0), function () {
      el.hint.hidden = !h.txt;
      el.hint.textContent = h.txt;
      el.hint.className = h.warn ? 'warn' : '';
    });
    put('stars', S.stars, function (v) { el.starsTop.hidden = !v; el.starsTop.textContent = '★' + v; });
    var g = G.goalAt(S.goal), cur = Math.min(g.need, Math.floor(g.cur(S))), done = cur >= g.need;
    put('goal', S.goal + '|' + cur, function () {
      el.goal.hidden = false;
      el.goal.className = done ? 'done' : '';
      el.goalTxt.textContent = done ? 'Geschafft – Belohnung abholen!' : G.goalText(g);
      el.goalBar.style.width = (cur / g.need * 100) + '%';
      el.goalNum.textContent = g.need > 1 ? G.fmtShort(cur) + '/' + G.fmtShort(g.need) : '';
      el.goalRew.textContent = (done ? '+' : '') + G.fmtShort(G.goalReward(g));
    });
    put('bMill', G.Mill.anyAffordable(), function (v) { el.millBadge.hidden = !v; });
    put('bShop', shopAffordable(), function (v) { el.shopBadge.hidden = !v; });
    if (S.view === 'mill') {
      for (i = 0; i < cards.length; i++) updCard(cards[i]);
      var cap = G.Mill.yardCap();
      put('stock', S.yard.stock + '/' + cap, function () {
        el.stockTxt.textContent = G.fmt(S.yard.stock) + ' / ' + G.fmt(cap) + ' kg';
        el.stockFill.style.width = Math.min(100, S.yard.stock / cap * 100) + '%';
        el.stock.className = S.yard.stock >= cap ? 'full' : '';
      });
    }
    if (!el.shop.hidden) {
      for (i = 0; i < rows.length; i++) updRow(rows[i]);
      for (i = 0; i < hats.length; i++) updHat(hats[i]);
    }
  };

  UI.modalOpen = function () { return !el.shop.hidden || !el.menu.hidden || !el.away.hidden; };
  void C;
})();
