// Lights out: tapping a lamp switches it and its four neighbours. Turn every lamp off.
// Boards are made by tapping random lamps on a dark board, so they are always solvable.
(function () {
  'use strict';

  App.register({
    id: 'lights',
    icon: '🔦',
    name: { ar: 'أطفئ الأنوار', en: 'Lights Out' },
    short: { ar: 'أطفئ كل المصابيح بأقل عدد من الضغطات', en: 'Switch every lamp off' },
    help: {
      ar: '<p>💡 الضغط على مصباح <b>يقلب حالته وحالة جيرانه الأربعة</b> (فوق، تحت، يمين، يسار).</p><p>🌑 أطفئ <b>كل</b> المصابيح قبل نفاد الضغطات.</p><p>🧠 فكّر قبل أن تضغط! الضغط على نفس المصباح مرتين يلغي أثره.</p>',
      en: '<p>💡 Tapping a lamp <b>switches it and its four neighbours</b> (up, down, left, right).</p><p>🌑 Turn <b>all</b> lamps off before you run out of taps.</p><p>🧠 Think before you tap! Tapping the same lamp twice cancels out.</p>'
    },
    create: function (ctx) {
      var n = ctx.di(3, 6);
      var k = Math.min(n * n - 1, ctx.di(3, 13));
      var on = [], r, c;
      for (r = 0; r < n; r++) { on.push([]); for (c = 0; c < n; c++) on[r].push(false); }
      function toggle(r, c) {
        [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (p) {
          var rr = r + p[0], cc = c + p[1];
          if (rr >= 0 && cc >= 0 && rr < n && cc < n) on[rr][cc] = !on[rr][cc];
        });
      }
      var cellsList = [];
      for (r = 0; r < n; r++) for (c = 0; c < n; c++) cellsList.push([r, c]);
      var taps;
      do {
        for (r = 0; r < n; r++) for (c = 0; c < n; c++) on[r][c] = false;
        taps = ctx.shuffle(cellsList.slice()).slice(0, k);
        taps.forEach(function (p) { toggle(p[0], p[1]); });
      } while (count() === 0);
      var limit = k * 2 + 4, used = 0;
      function count() { var x = 0; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (on[r][c]) x++; return x; }

      var sz = ctx.size();
      var cs = Math.floor(Math.min((sz.w - 30) / n, (sz.h - 120) / n, 90)) - 8;
      var wrap = ctx.div('center');
      var grid = ctx.div('lo-grid', wrap);
      grid.style.gridTemplateColumns = 'repeat(' + n + ',' + cs + 'px)';
      var els = [];
      for (r = 0; r < n; r++) {
        els.push([]);
        for (c = 0; c < n; c++) {
          var e = ctx.div('lo-cell', grid, '<i></i>');
          e.style.width = cs + 'px'; e.style.height = cs + 'px';
          (function (rr, cc) { ctx.on(e, 'pointerdown', function (ev) { ev.preventDefault(); tap(rr, cc); }); })(r, c);
          els[r].push(e);
        }
      }
      var resetBtn = document.createElement('button');
      resetBtn.className = 'btn small';
      resetBtn.textContent = '↺ ' + ctx.tr('ابدأ من جديد', 'Reset');
      wrap.appendChild(resetBtn);
      resetBtn.style.marginTop = '14px';
      var start = on.map(function (row) { return row.slice(); });
      ctx.on(resetBtn, 'click', function () {
        if (!ctx.alive()) return;
        on = start.map(function (row) { return row.slice(); });
        ctx.sfx.click();
        render();
      });

      function render() {
        for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) els[r][c].classList.toggle('on', on[r][c]);
        ctx.hud(['💡 ' + count(), '👆 ' + (limit - used)]);
      }
      render();
      function tap(r, c) {
        if (!ctx.alive()) return;
        toggle(r, c);
        used++;
        if (on[r][c]) ctx.fx.burstAt(els[r][c], ['#fff6c9', '#ffd56a'], 6, 140, 3);
        ctx.sfx.note((r * n + c) % 9);
        render();
        if (count() === 0) {
          ctx.fx.burstAt(grid, ['#ffd56a', '#ffffff', '#ff8a3d'], 40, 380, 5);
          ctx.done({ win: true, stars: used <= k + 1 ? 3 : used <= Math.round(k * 1.6) + 2 ? 2 : 1 });
        } else if (used >= limit) {
          ctx.done({ win: false, msg: ctx.tr('انتهت الضغطات!', 'Out of taps!') });
        }
      }
    }
  });
})();
