// Sweet match: swap neighbouring candies to line up 3 or more of the same kind.
// 4 in a row = striped candy (clears a line), L/T shape = wrapped candy (explodes 3x3),
// 5 in a row = colour bomb. Collect the goal candies before the moves run out.
(function () {
  'use strict';
  var CC = ['#ff3b5c', '#ff8a1f', '#ffd21f', '#22d46b', '#2f9bff', '#c14bff'];

  App.register({
    id: 'match3',
    icon: '🍬',
    name: { ar: 'تجميع الحلوى', en: 'Sweet Match' },
    short: { ar: 'بدّل الحلوى وجمّع 3 أو أكثر من نفس النوع', en: 'Swap candies to line up 3 or more alike' },
    help: {
      ar: '<p>👆 اسحب حبة حلوى نحو جارتها لتبديلهما. يجب أن يكوّن التبديل صفاً أو عموداً من <b>3 حبات متشابهة أو أكثر</b>.</p><p>🎯 اجمع العدد المطلوب من الحلوى الظاهرة في الأعلى قبل أن تنتهي <b>الحركات</b>.</p><p>✨ 4 في صف = حلوى مخططة تمسح صفاً كاملاً. شكل L أو T = حلوى ملفوفة تنفجر. 5 في صف = <b>قنبلة ألوان</b>؛ بدّلها مع أي لون لتمسحه كله!</p>',
      en: '<p>👆 Drag a candy towards its neighbour to swap them. The swap must make a line of <b>3 or more alike</b>.</p><p>🎯 Collect the goal candies shown at the top before you run out of <b>moves</b>.</p><p>✨ 4 in a row = striped candy that clears a whole line. L or T shape = wrapped candy that explodes. 5 in a row = <b>colour bomb</b>: swap it with any colour to clear them all!</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var COLS = d < 0.35 ? 7 : 8, ROWS = d < 0.6 ? COLS : COLS + 1;
      var NC = d < 0.3 ? 5 : 6;
      var moves = ctx.di(24, 17);
      var nGoals = d < 0.25 ? 1 : d < 0.6 ? 2 : 3;
      var goalColors = ctx.shuffle([0, 1, 2, 3, 4, 5].slice(0, NC)).slice(0, nGoals);
      var goals = goalColors.map(function (c) { return { color: c, left: Math.round(ctx.dv(14, 26) / Math.sqrt(nGoals) * (nGoals > 1 ? 1.2 : 1)) }; });
      var startMoves = moves;

      var sz = ctx.size();
      var s = Math.floor(Math.min((sz.w - 16) / COLS, (sz.h - 80) / ROWS, 58));
      var wrap = ctx.div('center');
      var goalBar = ctx.div('m3-goals', wrap);
      var board = ctx.div('m3-board', wrap);
      board.style.width = (COLS * s) + 'px'; board.style.height = (ROWS * s) + 'px';
      board.style.setProperty('--s', s + 'px');

      var grid = [], r, c;
      for (r = 0; r < ROWS; r++) { grid.push([]); for (c = 0; c < COLS; c++) grid[r].push(null); }

      function mk(color, sp, row, col, fromRow) {
        var o = { color: color, sp: sp || null, r: row, c: col };
        o.el = ctx.div('m3-c', board, '<i></i>');
        paint(o);
        pos(o, fromRow != null ? fromRow : row);
        return o;
      }
      function paint(o) {
        o.el.className = 'm3-c ' + (o.sp === 'b' ? 'bomb' : 'c' + o.color) + (o.sp && o.sp !== 'b' ? ' sp-' + o.sp : '');
      }
      function pos(o, row) { o.el.style.transform = 'translate(' + (o.c * s) + 'px,' + ((row != null ? row : o.r) * s) + 'px)'; }

      // initial fill with no ready-made matches
      function fresh() {
        for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
          var col, tries = 0;
          do {
            col = ctx.randi(0, NC - 1); tries++;
          } while (tries < 20 && ((c >= 2 && grid[r][c - 1].color === col && grid[r][c - 2].color === col) || (r >= 2 && grid[r - 1][c].color === col && grid[r - 2][c].color === col)));
          if (grid[r][c]) { grid[r][c].color = col; grid[r][c].sp = null; paint(grid[r][c]); }
          else grid[r][c] = mk(col, null, r, c, r - ROWS);
        }
      }
      fresh();
      var guard = 0;
      while (!hasMove() && guard++ < 20) fresh();
      ctx.timeout(function () { eachCell(function (o) { pos(o); }); }, 30);

      function eachCell(fn) { for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (grid[r][c]) fn(grid[r][c], r, c); }
      function colorAt(r, c) { var o = grid[r] && grid[r][c]; return o && o.sp !== 'b' ? o.color : -1; }

      function renderGoals() {
        goalBar.innerHTML = '';
        goals.forEach(function (g) {
          var e = ctx.div('m3-goal' + (g.left <= 0 ? ' ok' : '') + (g.bump ? ' bump' : ''), goalBar, '<span class="m3-mini c' + g.color + '"><i></i></span><b>' + (g.left > 0 ? g.left : '✔') + '</b>');
          g.bump = false;
          return e;
        });
        ctx.hud(['👣 ' + moves]);
      }
      renderGoals();

      // ---- matching ----
      function findGroups() {
        var runs = [], r, c, k;
        for (r = 0; r < ROWS; r++) {
          for (c = 0; c < COLS;) {
            var col = colorAt(r, c), e = c + 1;
            if (col < 0) { c++; continue; }
            while (e < COLS && colorAt(r, e) === col) e++;
            if (e - c >= 3) { var cells = []; for (k = c; k < e; k++) cells.push([r, k]); runs.push({ cells: cells, dir: 'h' }); }
            c = e;
          }
        }
        for (c = 0; c < COLS; c++) {
          for (r = 0; r < ROWS;) {
            var col2 = colorAt(r, c), e2 = r + 1;
            if (col2 < 0) { r++; continue; }
            while (e2 < ROWS && colorAt(e2, c) === col2) e2++;
            if (e2 - r >= 3) { var cells2 = []; for (k = r; k < e2; k++) cells2.push([k, c]); runs.push({ cells: cells2, dir: 'v' }); }
            r = e2;
          }
        }
        // merge runs that share a cell (L / T shapes)
        var groups = [];
        runs.forEach(function (run) {
          var keys = run.cells.map(function (p) { return p[0] + ',' + p[1]; });
          var hit = groups.filter(function (g) { return keys.some(function (k) { return g.keys[k]; }); });
          var g = { keys: {}, runs: [] };
          hit.forEach(function (h) { for (var kk in h.keys) g.keys[kk] = 1; g.runs = g.runs.concat(h.runs); groups.splice(groups.indexOf(h), 1); });
          keys.forEach(function (k) { g.keys[k] = 1; });
          g.runs.push(run);
          groups.push(g);
        });
        return groups;
      }

      function hasMove() {
        for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
          if (grid[r][c] && grid[r][c].sp === 'b') return true;
          var nb = [[r, c + 1], [r + 1, c]];
          for (var i = 0; i < 2; i++) {
            var r2 = nb[i][0], c2 = nb[i][1];
            if (r2 >= ROWS || c2 >= COLS) continue;
            swapData(r, c, r2, c2);
            var ok = findGroups().length > 0;
            swapData(r, c, r2, c2);
            if (ok) return true;
          }
        }
        return false;
      }
      function swapData(r1, c1, r2, c2) {
        var a = grid[r1][c1], b = grid[r2][c2];
        grid[r1][c1] = b; grid[r2][c2] = a;
        if (a) { a.r = r2; a.c = c2; }
        if (b) { b.r = r1; b.c = c1; }
      }

      // ---- clearing ----
      var combo = 0;
      function effectCells(o, out) {
        var r = o.r, c = o.c, k;
        if (o.sp === 'h') for (k = 0; k < COLS; k++) out.push([r, k]);
        else if (o.sp === 'v') for (k = 0; k < ROWS; k++) out.push([k, c]);
        else if (o.sp === 'w') { for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) out.push([r + dr, c + dc]); }
        else if (o.sp === 'b') {
          var col = o.bombColor != null ? o.bombColor : mostCommon();
          eachCell(function (x) { if (x.color === col && x.sp !== 'b') out.push([x.r, x.c]); });
        }
      }
      function mostCommon() {
        var cnt = {}, best = 0, bc = 0;
        eachCell(function (x) { if (x.sp !== 'b') { cnt[x.color] = (cnt[x.color] || 0) + 1; if (cnt[x.color] > best) { best = cnt[x.color]; bc = x.color; } } });
        return bc;
      }
      function clearCells(list, creations) {
        var keep = {};
        creations.forEach(function (cr) { keep[cr.r + ',' + cr.c] = cr; });
        var done = {}, queue = list.slice(), cleared = [];
        while (queue.length) {
          var p = queue.shift(), key = p[0] + ',' + p[1];
          if (p[0] < 0 || p[1] < 0 || p[0] >= ROWS || p[1] >= COLS || done[key]) continue;
          done[key] = 1;
          var o = grid[p[0]][p[1]];
          if (!o) continue;
          if (o.sp) {
            var ex = [];
            effectCells(o, ex);
            if (o.sp === 'h' || o.sp === 'v') flashLine(o);
            queue = queue.concat(ex);
          }
          cleared.push(o);
        }
        var shown = 0;
        cleared.forEach(function (o) {
          if (shown++ < 24) {
            var rb = o.el.getBoundingClientRect();
            ctx.fx.burst(rb.left + rb.width / 2, rb.top + rb.height / 2, [CC[o.color] || '#fff', '#ffffff'], cleared.length > 8 ? 4 : 7, 170, 3.5);
          }
          if (o.sp !== 'b') goals.forEach(function (g) { if (g.color === o.color && g.left > 0) { g.left--; g.bump = true; } });
          grid[o.r][o.c] = null;
          o.el.classList.add('gone');
          ctx.timeout(function () { o.el.remove(); }, 260);
        });
        creations.forEach(function (cr) {
          var n = mk(cr.color, cr.sp, cr.r, cr.c);
          n.el.classList.add('born');
          grid[cr.r][cr.c] = n;
        });
        if (cleared.length) { ctx.sfx.pop(); if (cleared.length > 6) ctx.sfx.coin(); }
        renderGoals();
      }
      function flashLine(o) {
        var f = ctx.div('m3-flash ' + o.sp, board);
        if (o.sp === 'h') { f.style.top = (o.r * s) + 'px'; f.style.height = s + 'px'; }
        else { f.style.left = (o.c * s) + 'px'; f.style.width = s + 'px'; }
        ctx.timeout(function () { f.remove(); }, 400);
      }

      function gravity() {
        for (var c = 0; c < COLS; c++) {
          var write = ROWS - 1;
          for (var r = ROWS - 1; r >= 0; r--) {
            var o = grid[r][c];
            if (o) {
              if (write !== r) { grid[write][c] = o; grid[r][c] = null; o.r = write; pos(o); }
              write--;
            }
          }
          var spawn = 0;
          for (var r2 = write; r2 >= 0; r2--) {
            spawn++;
            var n = mk(ctx.randi(0, NC - 1), null, r2, c, -spawn);
            grid[r2][c] = n;
          }
        }
        // next frame: move the new ones into place
        return new Promise(function (res) {
          requestAnimationFrame(function () { requestAnimationFrame(function () { eachCell(function (o) { pos(o); }); res(); }); });
        });
      }

      async function resolve(swapped) {
        combo = 0;
        for (;;) {
          var groups = findGroups();
          if (!groups.length) break;
          combo++;
          var list = [], creations = [];
          groups.forEach(function (g) {
            var keys = Object.keys(g.keys);
            keys.forEach(function (k) { var p = k.split(','); list.push([+p[0], +p[1]]); });
            var maxRun = 0, hasH = false, hasV = false;
            g.runs.forEach(function (run) { maxRun = Math.max(maxRun, run.cells.length); if (run.dir === 'h') hasH = true; else hasV = true; });
            var sp = null;
            if (maxRun >= 5) sp = 'b';
            else if (hasH && hasV) sp = 'w';
            else if (maxRun === 4) sp = g.runs[0].dir === 'h' ? 'v' : 'h';
            if (sp) {
              var at = null;
              if (swapped) swapped.forEach(function (p) { if (g.keys[p[0] + ',' + p[1]]) at = p; });
              if (!at) { var mid = keys[Math.floor(keys.length / 2)].split(','); at = [+mid[0], +mid[1]]; }
              var col = grid[at[0]][at[1]].color;
              creations.push({ r: at[0], c: at[1], color: col, sp: sp });
            }
          });
          if (combo > 1) { var rcb = board.getBoundingClientRect(); ctx.fx.text(rcb.left + rcb.width / 2, rcb.top + rcb.height / 2, ctx.tr('رائع', 'Sweet') + ' ×' + combo, ['#ffd85a', '#ff4fa3', '#22d3ee', '#2be3a0'][combo % 4], 30 + combo * 3); }
          clearCells(list, creations);
          await ctx.wait(240);
          await gravity();
          await ctx.wait(260);
          swapped = null;
        }
      }

      var busy = false;
      function goalsDone() { return goals.every(function (g) { return g.left <= 0; }); }

      async function afterMove() {
        renderGoals();
        if (goalsDone()) {
          var frac = moves / startMoves;
          ctx.done({ win: true, stars: frac >= 0.3 ? 3 : frac >= 0.12 ? 2 : 1, msg: ctx.tr('تبقّى ', 'Moves left: ') + moves + ctx.tr(' حركة', '') });
          return;
        }
        if (moves <= 0) { ctx.done({ win: false, msg: ctx.tr('انتهت الحركات!', 'Out of moves!') }); return; }
        if (!hasMove()) {
          ctx.toast('🔀 ' + ctx.tr('لا توجد حركات… خلط!', 'No moves… shuffling!'));
          await ctx.wait(600);
          var g2 = 0;
          do {
            eachCell(function (o) { if (!o.sp) { o.color = ctx.randi(0, NC - 1); paint(o); } });
            g2++;
          } while ((findGroups().length || !hasMove()) && g2 < 50);
        }
        busy = false;
      }

      async function trySwap(r1, c1, r2, c2) {
        if (busy || !ctx.alive()) return;
        if (r2 < 0 || c2 < 0 || r2 >= ROWS || c2 >= COLS) return;
        busy = true;
        setSel(null);
        var a = grid[r1][c1], b = grid[r2][c2];
        swapData(r1, c1, r2, c2);
        pos(a); pos(b);
        ctx.sfx.flip();
        await ctx.wait(200);
        // colour bomb or two specials swapped together
        if (a.sp === 'b' || b.sp === 'b' || (a.sp && b.sp)) {
          moves--;
          var list = [];
          if (a.sp === 'b' && b.sp === 'b') { eachCell(function (o) { list.push([o.r, o.c]); }); }
          else if (a.sp === 'b' || b.sp === 'b') {
            var bomb = a.sp === 'b' ? a : b, other = a.sp === 'b' ? b : a;
            bomb.sp = null; // the bomb itself just disappears
            eachCell(function (o) {
              if (o.color === other.color && o !== bomb) {
                if (other.sp && o.sp !== 'b') { o.sp = other.sp === 'w' ? 'w' : (Math.random() < 0.5 ? 'h' : 'v'); paint(o); }
                list.push([o.r, o.c]);
              }
            });
            list.push([bomb.r, bomb.c]);
            bomb.color = -1;
          } else {
            // two striped / wrapped: big cross
            var big = a.sp === 'w' || b.sp === 'w';
            var span = big ? 1 : 0, R = b.r, C = b.c;
            a.sp = null; b.sp = null;
            for (var dr = -span; dr <= span; dr++) for (var k = 0; k < COLS; k++) list.push([R + dr, k]);
            for (var dc = -span; dc <= span; dc++) for (var k2 = 0; k2 < ROWS; k2++) list.push([k2, C + dc]);
            flashLine({ sp: 'h', r: R, c: C }); flashLine({ sp: 'v', r: R, c: C });
          }
          ctx.sfx.boom();
          clearCells(list, []);
          await ctx.wait(260);
          await gravity();
          await ctx.wait(260);
          await resolve(null);
          await afterMove();
          return;
        }
        if (!findGroups().length) {
          ctx.sfx.bad();
          swapData(r1, c1, r2, c2);
          pos(a); pos(b);
          await ctx.wait(200);
          busy = false;
          return;
        }
        moves--;
        renderGoals();
        await resolve([[r1, c1], [r2, c2]]);
        await afterMove();
      }

      // ---- input: swipe, or tap two neighbours ----
      var sel = null, startCell = null, swiped = false;
      function setSel(p) {
        if (sel && grid[sel[0]][sel[1]]) grid[sel[0]][sel[1]].el.classList.remove('sel');
        sel = p;
        if (sel && grid[sel[0]][sel[1]]) grid[sel[0]][sel[1]].el.classList.add('sel');
      }
      function cellAt(e) {
        var rc = board.getBoundingClientRect();
        var c = Math.floor((e.clientX - rc.left) / s), r = Math.floor((e.clientY - rc.top) / s);
        if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return null;
        return [r, c];
      }
      ctx.drag(board, {
        start: function (e) { if (busy) return false; startCell = cellAt(e); swiped = false; },
        move: function (e, dx, dy) {
          if (!startCell || swiped || busy) return;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < s * 0.35) return;
          swiped = true;
          var r2 = startCell[0], c2 = startCell[1];
          if (Math.abs(dx) > Math.abs(dy)) c2 += dx > 0 ? 1 : -1; else r2 += dy > 0 ? 1 : -1;
          trySwap(startCell[0], startCell[1], r2, c2);
        },
        end: function () {
          if (!startCell || swiped || busy) return;
          var p = startCell;
          if (sel && Math.abs(sel[0] - p[0]) + Math.abs(sel[1] - p[1]) === 1) { var q = sel; setSel(null); trySwap(q[0], q[1], p[0], p[1]); }
          else if (sel && sel[0] === p[0] && sel[1] === p[1]) setSel(null);
          else { setSel(p); ctx.sfx.click(); }
        }
      });
    }
  });
})();
