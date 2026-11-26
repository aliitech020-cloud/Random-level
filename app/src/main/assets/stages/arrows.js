// Tangled arrows: tap an arrow to slide it out of the board in the direction of its head.
// It can only leave if nothing is in its way. Boards are built in reverse removal order,
// so every board can always be cleared.
(function () {
  'use strict';
  var DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // right, down, left, up (dr, dc)
  var COLORS = ['#ff6b6b', '#ffc83d', '#2ccf96', '#4dabf7', '#b47cff', '#ff8fd1', '#ff9f43', '#5ce1e6', '#a3e635'];
  var SVGNS = 'http://www.w3.org/2000/svg';

  function generate(n, maxLen, bendP, fill, rnd) {
    var occ = [], r, c;
    for (r = 0; r < n; r++) { occ.push([]); for (c = 0; c < n; c++) occ[r].push(-1); }
    var arrows = [], filled = 0, target = Math.floor(n * n * fill);
    function inB(r, c) { return r >= 0 && c >= 0 && r < n && c < n; }
    for (var tries = 0; tries < 4000 && filled < target; tries++) {
      var sr = Math.floor(rnd() * n), sc = Math.floor(rnd() * n);
      if (occ[sr][sc] >= 0) continue;
      var len = 2 + Math.floor(rnd() * (maxLen - 1));
      var cells = [[sr, sc]], own = {}, dir = Math.floor(rnd() * 4);
      own[sr + ',' + sc] = 1;
      for (var k = 1; k < len; k++) {
        var opts = [];
        if (rnd() < bendP) opts = rnd() < 0.5 ? [(dir + 1) % 4, (dir + 3) % 4, dir] : [(dir + 3) % 4, (dir + 1) % 4, dir];
        else opts = rnd() < 0.5 ? [dir, (dir + 1) % 4, (dir + 3) % 4] : [dir, (dir + 3) % 4, (dir + 1) % 4];
        var ok = false;
        for (var o = 0; o < opts.length; o++) {
          var nd = opts[o], last = cells[cells.length - 1];
          var nr = last[0] + DIRS[nd][0], nc = last[1] + DIRS[nd][1];
          if (inB(nr, nc) && occ[nr][nc] < 0 && !own[nr + ',' + nc]) {
            cells.push([nr, nc]); own[nr + ',' + nc] = 1; dir = nd; ok = true; break;
          }
        }
        if (!ok) break;
      }
      if (cells.length < 2) continue;
      // the head's way out must be clear right now (it will be removed before all older arrows)
      var h = cells[cells.length - 1], rr = h[0] + DIRS[dir][0], cc = h[1] + DIRS[dir][1], clear = true;
      while (inB(rr, cc)) {
        if (occ[rr][cc] >= 0 || own[rr + ',' + cc]) { clear = false; break; }
        rr += DIRS[dir][0]; cc += DIRS[dir][1];
      }
      if (!clear) continue;
      var id = arrows.length;
      cells.forEach(function (p) { occ[p[0]][p[1]] = id; });
      arrows.push({ id: id, cells: cells, dir: dir });
      filled += cells.length;
    }
    return { arrows: arrows, occ: occ };
  }

  App.register({
    id: 'arrows',
    _gen: generate,
    icon: '🏹',
    name: { ar: 'الأسهم المتشابكة', en: 'Tangled Arrows' },
    short: { ar: 'حرّر كل الأسهم من اللوحة دون أن تصطدم', en: 'Free every arrow without crashing' },
    help: {
      ar: '<p>🏹 كل سهم يتحرك <b>فقط باتجاه رأسه</b>.</p><p>👆 اضغط على سهم ليخرج من اللوحة، بشرط ألا يعترضه سهم آخر في طريقه.</p><p>❤️ إذا ضغطت سهماً طريقه مسدود تخسر قلباً.</p><p>🏆 حرّر كل الأسهم للفوز. كلما تقدمت تزداد الأسهم وتتشابك أكثر.</p>',
      en: '<p>🏹 Each arrow moves <b>only in the direction of its head</b>.</p><p>👆 Tap an arrow to slide it off the board — only if no other arrow is in its way.</p><p>❤️ Tapping a blocked arrow costs a heart.</p><p>🏆 Free all arrows to win. Later boards have more, longer, twistier arrows.</p>'
    },
    create: function (ctx) {
      var n = ctx.di(5, 9), maxLen = ctx.di(3, 8), bendP = ctx.dv(0.15, 0.65), fill = ctx.dv(0.55, 0.9);
      var gen = null;
      for (var i = 0; i < 6; i++) {
        var g = generate(n, maxLen, bendP, fill, Math.random);
        if (!gen || g.arrows.length > gen.arrows.length) gen = g;
      }
      var arrows = gen.arrows, occ = gen.occ;
      var lives = 3, mistakes = 0, left = arrows.length, busy = 0;

      var wrap = ctx.div('center');
      var sz = ctx.size();
      var S = Math.floor(Math.min(sz.w - 20, sz.h - 70, 520));
      var svg = document.createElementNS(SVGNS, 'svg');
      svg.setAttribute('viewBox', '-0.1 -0.1 ' + (n + 0.2) + ' ' + (n + 0.2));
      svg.style.width = S + 'px'; svg.style.height = S + 'px';
      svg.style.overflow = 'visible';
      svg.classList.add('arrows-svg');
      wrap.appendChild(svg);
      ctx.div('label', wrap, ctx.tr('اضغط السهم الذي طريقه <b>مفتوح</b>', 'Tap an arrow whose way is <b>open</b>'));

      function el(tag, attrs, parent) {
        var e = document.createElementNS(SVGNS, tag);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        (parent || svg).appendChild(e);
        return e;
      }
      var defs = el('defs', {});
      defs.innerHTML = '<linearGradient id="arBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2170"/><stop offset="1" stop-color="#140f3a"/></linearGradient>';
      el('rect', { x: -0.1, y: -0.1, width: n + 0.2, height: n + 0.2, rx: 0.35, fill: 'url(#arBg)', stroke: 'rgba(255,255,255,0.16)', 'stroke-width': 0.04 });
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) el('circle', { cx: c + 0.5, cy: r + 0.5, r: 0.055, fill: 'rgba(180,170,255,0.3)' });

      function hud() { ctx.hud([ctx.hearts(lives, 3), '🏹 ' + left]); }
      hud();

      // full path = own cells + straight run off the board
      function fullPath(a) {
        var pts = a.cells.map(function (p) { return [p[1] + 0.5, p[0] + 0.5]; });
        var h = pts[pts.length - 1], d = DIRS[a.dir];
        for (var k = 1; k <= n + a.cells.length + 2; k++) pts.push([h[0] + d[1] * k, h[1] + d[0] * k]);
        return pts;
      }
      function at(pts, s) {
        var i = Math.floor(s), f = s - i;
        if (i >= pts.length - 1) return pts[pts.length - 1];
        var p = pts[i], q = pts[i + 1];
        return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      }
      function sub(pts, a, b) {
        var out = [at(pts, a)];
        for (var i = Math.floor(a) + 1; i < b; i++) out.push(pts[i]);
        out.push(at(pts, b));
        return out;
      }
      function headPoly(x, y, dir) {
        var d = DIRS[dir], fx = d[1], fy = d[0], px = -fy, py = fx;
        var tip = [x + fx * 0.36, y + fy * 0.36], b1 = [x - fx * 0.04 + px * 0.24, y - fy * 0.04 + py * 0.24], b2 = [x - fx * 0.04 - px * 0.24, y - fy * 0.04 - py * 0.24];
        return [tip, b1, b2].map(function (p) { return p[0].toFixed(3) + ',' + p[1].toFixed(3); }).join(' ');
      }
      function draw(a, off) {
        var L = a.cells.length - 1;
        var pts = sub(a.path, off, off + L);
        var ps = pts.map(function (p) { return p[0].toFixed(3) + ',' + p[1].toFixed(3); }).join(' ');
        a.line.setAttribute('points', ps);
        a.glow.setAttribute('points', ps);
        var h = at(a.path, off + L);
        a.head.setAttribute('points', headPoly(h[0], h[1], a.dir));
      }

      arrows.forEach(function (a, i) {
        a.path = fullPath(a);
        a.g = el('g', { 'class': 'arrow' });
        a.color = COLORS[i % COLORS.length];
        a.hit = el('polyline', { fill: 'none', stroke: 'rgba(0,0,0,0)', 'stroke-width': 0.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, a.g);
        a.hit.setAttribute('points', a.cells.map(function (p) { return (p[1] + 0.5) + ',' + (p[0] + 0.5); }).join(' '));
        a.glow = el('polyline', { 'class': 'glow', fill: 'none', stroke: a.color, 'stroke-width': 0.42, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, a.g);
        a.line = el('polyline', { 'class': 'line', fill: 'none', stroke: a.color, 'stroke-width': 0.19, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, a.g);
        a.head = el('polygon', { fill: a.color, stroke: a.color, 'stroke-width': 0.05, 'stroke-linejoin': 'round' }, a.g);
        draw(a, 0);
        ctx.on(a.g, 'click', function () { tap(a); });
      });

      function blockerOf(a) {
        var h = a.cells[a.cells.length - 1], d = DIRS[a.dir], r = h[0] + d[0], c = h[1] + d[1], k = 1;
        while (r >= 0 && c >= 0 && r < n && c < n) {
          if (occ[r][c] >= 0 && occ[r][c] !== a.id) return { id: occ[r][c], dist: k };
          r += d[0]; c += d[1]; k++;
        }
        return null;
      }

      function animate(a, fromOff, toOff, speed, then) {
        var off = fromOff, dirn = toOff > fromOff ? 1 : -1;
        var fn = function (dt) {
          off += dirn * speed * dt;
          if ((dirn > 0 && off >= toOff) || (dirn < 0 && off <= toOff)) {
            off = toOff;
            draw(a, off);
            ctx.loopRemove(fn);
            if (then) then();
            return;
          }
          draw(a, off);
        };
        ctx.loopAdd(fn);
      }

      function tap(a) {
        if (a.gone || a.moving || !ctx.alive()) return;
        var b = blockerOf(a);
        if (!b) {
          ctx.sfx.pop();
          var rc = svg.getBoundingClientRect(), k = rc.width / (n + 0.2), hd = a.cells[a.cells.length - 1];
          ctx.fx.burst(rc.left + (hd[1] + 0.6) * k, rc.top + (hd[0] + 0.6) * k, [a.color, '#ffffff'], 12, 200, 4);
          a.gone = true; a.moving = true; busy++;
          a.cells.forEach(function (p) { occ[p[0]][p[1]] = -1; });
          left--;
          hud();
          a.g.style.pointerEvents = 'none';
          animate(a, 0, n + a.cells.length + 1, 16, function () {
            a.g.remove(); busy--;
            if (left === 0) ctx.done({ win: true, stars: ctx.starsBy(mistakes, 0, 1), delay: 300 });
          });
        } else {
          ctx.sfx.bad();
          lives--; mistakes++;
          hud();
          a.moving = true;
          var blk = arrows[b.id];
          blk.g.classList.add('blocker');
          a.g.classList.add('stuck');
          var dist = Math.max(0.15, b.dist - 0.75);
          animate(a, 0, dist, 10, function () {
            animate(a, dist, 0, 6, function () {
              a.moving = false;
              a.g.classList.remove('stuck');
              blk.g.classList.remove('blocker');
              if (lives <= 0) ctx.done({ win: false, msg: ctx.tr('انتهت القلوب!', 'Out of hearts!') });
            });
          });
        }
      }
    }
  });
})();
