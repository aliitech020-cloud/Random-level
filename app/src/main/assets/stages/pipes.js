// Water pipes: tap pipe pieces to rotate them so the water from the tap reaches every pipe.
// The board is a random spanning tree, so it always has a solution with no loose ends.
(function () {
  'use strict';
  // edge bits: 1 = up, 2 = right, 4 = down, 8 = left
  var DR = { 1: -1, 2: 0, 4: 1, 8: 0 }, DC = { 1: 0, 2: 1, 4: 0, 8: -1 }, OPP = { 1: 4, 2: 8, 4: 1, 8: 2 };
  function rot(m, k) { for (var i = 0; i < k; i++) m = ((m << 1) | (m >> 3)) & 15; return m; }

  App.register({
    id: 'pipes',
    icon: '🚰',
    name: { ar: 'توصيل الأنابيب', en: 'Water Pipes' },
    short: { ar: 'دوّر الأنابيب ليصل الماء إلى كل مكان', en: 'Rotate pipes so water reaches everywhere' },
    help: {
      ar: '<p>🚰 الماء يخرج من <b>الصنبور</b>.</p><p>👆 اضغط على أي قطعة أنبوب <b>لتدويرها</b>.</p><p>💧 وصّل كل الأنابيب ببعضها حتى يمتلئ الجميع بالماء — بدون أطراف مفتوحة.</p><p>👣 حاول الحل بأقل عدد من الدورات.</p>',
      en: '<p>🚰 Water comes out of the <b>tap</b>.</p><p>👆 Tap any pipe piece to <b>rotate</b> it.</p><p>💧 Connect all the pipes so every piece fills with water — no open ends.</p><p>👣 Try to solve it with as few turns as possible.</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var n = ctx.di(4, 7);
      var N = n * n, mask = [], r, c, i;
      for (i = 0; i < N; i++) mask.push(0);
      // random spanning tree (randomised Prim) from the centre
      var src = Math.floor(n / 2) * n + Math.floor(n / 2);
      var inTree = {}, frontier = [];
      function addFront(idx) {
        var r = Math.floor(idx / n), c = idx % n;
        [1, 2, 4, 8].forEach(function (b) {
          var rr = r + DR[b], cc = c + DC[b];
          if (rr >= 0 && cc >= 0 && rr < n && cc < n && !inTree[rr * n + cc]) frontier.push([idx, b]);
        });
      }
      inTree[src] = 1; addFront(src);
      while (frontier.length) {
        var fi = Math.floor(Math.random() * frontier.length);
        var f = frontier.splice(fi, 1)[0];
        var a = f[0], b = f[1];
        var to = (Math.floor(a / n) + DR[b]) * n + (a % n + DC[b]);
        if (inTree[to]) continue;
        // avoid too many 4-way crosses
        if ((mask[a] | b) === 15 && frontier.length && Math.random() < 0.8) { frontier.push(f); continue; }
        mask[a] |= b; mask[to] |= OPP[b];
        inTree[to] = 1;
        addFront(to);
      }
      var cur = mask.map(function (m) { var k = Math.floor(Math.random() * 4); return { m: m, k: k, deg: 0 }; });
      // ensure the puzzle does not start solved
      var turns = 0, minTurns = 0;
      cur.forEach(function (t, idx) {
        t.deg = t.k * 90;
        // turns this piece needs to come back (symmetric pieces need fewer)
        var need = 4;
        for (var j2 = 0; j2 < 4; j2++) if (rot(rot(mask[idx], t.k), j2) === mask[idx]) { need = j2; break; }
        minTurns += need;
      });

      var sz = ctx.size();
      var ts = Math.floor(Math.min((sz.w - 20) / n, (sz.h - 70) / n, 80));
      var wrap = ctx.div('center');
      var board = ctx.div('pp-board', wrap);
      board.style.gridTemplateColumns = 'repeat(' + n + ',' + ts + 'px)';
      var SVG = 'http://www.w3.org/2000/svg';
      var els = cur.map(function (t, idx) {
        var e = ctx.div('pp-tile', board);
        e.style.width = ts + 'px'; e.style.height = ts + 'px';
        var svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('viewBox', '0 0 100 100');
        var paths = '';
        [1, 2, 4, 8].forEach(function (b) {
          if (!(mask[idx] & b)) return;
          var x = 50 + DC[b] * 50, y = 50 + DR[b] * 50;
          paths += '<line x1="50" y1="50" x2="' + x + '" y2="' + y + '"/>';
        });
        var deg = [1, 2, 4, 8].filter(function (b) { return mask[idx] & b; }).length;
        svg.innerHTML = '<g class="pipe-o">' + paths + '</g><g class="pipe-i">' + paths + '</g><g class="pipe-w">' + paths + '</g>' +
          (deg === 1 && idx !== src ? '<circle class="pipe-end" cx="50" cy="50" r="17"/>' : '<circle class="pipe-joint" cx="50" cy="50" r="13"/>');
        e.appendChild(svg);
        if (idx === src) ctx.div('pp-src', e, '🚰');
        else if (deg === 1) ctx.div('pp-house', e, ctx.pick(['🌻', '🌷', '🌳', '🏠', '🐟', '🌵']));
        e._svg = svg;
        svg.style.transform = 'rotate(' + t.deg + 'deg)';
        ctx.on(e, 'pointerdown', function (ev) { ev.preventDefault(); spin(idx); });
        return e;
      });

      function connections(idx) { return rot(cur[idx].m, cur[idx].k % 4); }
      function flow() {
        var wet = {}, q = [src];
        wet[src] = 1;
        while (q.length) {
          var a = q.shift(), m = connections(a), ar = Math.floor(a / n), ac = a % n;
          [1, 2, 4, 8].forEach(function (b) {
            if (!(m & b)) return;
            var rr = ar + DR[b], cc = ac + DC[b];
            if (rr < 0 || cc < 0 || rr >= n || cc >= n) return;
            var to = rr * n + cc;
            if (wet[to]) return;
            if (connections(to) & OPP[b]) { wet[to] = 1; q.push(to); }
          });
        }
        return wet;
      }
      function solved(wet) {
        if (Object.keys(wet).length !== N) return false;
        for (var a = 0; a < N; a++) {
          var m = connections(a), ar = Math.floor(a / n), ac = a % n;
          for (var bi = 0; bi < 4; bi++) {
            var b = [1, 2, 4, 8][bi];
            if (!(m & b)) continue;
            var rr = ar + DR[b], cc = ac + DC[b];
            if (rr < 0 || cc < 0 || rr >= n || cc >= n) return false;
            if (!(connections(rr * n + cc) & OPP[b])) return false;
          }
        }
        return true;
      }
      var wasWet = {};
      function render() {
        var wet = flow();
        els.forEach(function (e, idx) {
          e.classList.toggle('wet', !!wet[idx]);
          if (wet[idx] && !wasWet[idx] && e.querySelector('.pp-house') && ctx.alive()) ctx.fx.burstAt(e, ['#2f9bff', '#9fd8ff', '#ffffff'], 8, 150, 3);
        });
        wasWet = wet;
        ctx.hud(['💧 ' + Object.keys(wet).length + '/' + N, '🔄 ' + turns]);
        return wet;
      }
      // if the random start happens to be solved, turn one piece
      if (solved(flow())) {
        for (i = 0; i < N; i++) if (rot(mask[i], 1) !== mask[i]) { cur[i].k++; cur[i].deg += 90; els[i]._svg.style.transform = 'rotate(' + cur[i].deg + 'deg)'; minTurns += 3; break; }
      }
      render();
      function spin(idx) {
        if (!ctx.alive()) return;
        cur[idx].k++;
        cur[idx].deg += 90;
        els[idx]._svg.style.transform = 'rotate(' + cur[idx].deg + 'deg)';
        turns++;
        ctx.sfx.flip();
        var wet = render();
        if (solved(wet)) {
          board.classList.add('done');
          ctx.fx.burstAt(board, ['#2f9bff', '#22d3ee', '#ffffff', '#7c5cff'], 40, 400, 5);
          ctx.done({ win: true, stars: turns <= minTurns * 1.25 + 2 ? 3 : turns <= minTurns * 2 + 4 ? 2 : 1, delay: 1000 });
        }
      }
    }
  });
})();
