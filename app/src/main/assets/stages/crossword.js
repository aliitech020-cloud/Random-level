// English picture crossword (same word list and grid generator as Crossy Words).
// Every row has a clue at its start and every column a clue on top: a picture or a word.
// Drag letters from the rack onto the right squares.
(function () {
  'use strict';

  App.register({
    id: 'crossword',
    icon: '🧩',
    name: { ar: 'كلمات متقاطعة', en: 'Crossword' },
    short: { ar: 'كلمات متقاطعة إنكليزية بالصور والمرادفات', en: 'English crossword with picture and word clues' },
    help: {
      ar: '<p>🧩 فوق كل <b>عمود</b> وفي بداية كل <b>صف</b> يوجد تلميح: <b>صورة</b> أو <b>كلمة</b> (مرادف بالإنكليزية). الرقم الصغير هو عدد الحروف. اضغط التلميح لتظليل كلمته.</p><p>🔤 <b>اسحب</b> الحروف من الأسفل وأفلتها على المربع الصحيح (أو اضغط الحرف ثم المربع).</p><p>❌ الحرف الخاطئ يكلفك قلباً.</p><p>💡 زر المساعدة يكشف حرفاً.</p>',
      en: '<p>🧩 Above every <b>column</b> and at the start of every <b>row</b> there is a clue: a <b>picture</b> or a <b>word</b> (synonym). The small number is the word length. Tap a clue to highlight its word.</p><p>🔤 <b>Drag</b> letters from the rack onto the right squares (or tap a letter, then a square).</p><p>❌ A wrong letter costs a heart.</p><p>💡 The help button reveals a letter.</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var cwLevel = 1 + Math.round(d * 45);
      var pz = Puzzle.generate(cwLevel, WORD_DATA, Math.floor(Math.random() * 1e6));
      var R = pz.rows, C = pz.cols, words = pz.words, cells = pz.cells;
      var maxLives = d < 0.3 ? 4 : 3, lives = maxLives, mistakes = 0, hints = d < 0.5 ? 3 : 2, hintsUsed = 0;
      var distractP = ctx.dv(0.05, 0.3), RACK = 6;
      var rack = [], seq = 0, selTile = null, hlWords = [];

      var wrap = ctx.div('cw-wrap');
      var boardWrap = ctx.div('cw-board-wrap', wrap);
      var board = ctx.div('cw-board', boardWrap);
      var info = ctx.div('cw-info', wrap);
      var rackEl = ctx.div('cw-rack', wrap);
      var actions = ctx.div('cw-actions', wrap);
      var hintBtn = document.createElement('button');
      hintBtn.className = 'btn small';
      actions.appendChild(hintBtn);
      function hintLabel() { hintBtn.innerHTML = '💡 ' + ctx.tr('اكشف حرفاً', 'Reveal a letter') + ' <b>(' + hints + ')</b>'; hintBtn.disabled = hints <= 0; }
      hintLabel();

      var sz = ctx.size();
      var gap = 3;
      var availH = sz.h - 70 - 50 - 30 - 10;
      var s = Math.floor(Math.min((sz.w - 12 - gap * C) / (C + 1), (availH - gap * R) / (R + 1), 54));
      s = Math.max(s, 22);
      board.style.setProperty('--cs', s + 'px');
      board.style.gridTemplateColumns = 'repeat(' + (C + 1) + ', ' + s + 'px)';

      var els = [];
      function clueEl(dir, idx) {
        var e = ctx.div('cw-clue', board);
        var wi = -1;
        words.forEach(function (w, i) { if (w.dir === dir && (dir === 'd' ? w.c : w.r) === idx) wi = i; });
        if (wi < 0) { e.className = 'cw-clue empty'; return; }
        var w = words[wi];
        e.className = 'cw-clue' + (w.mode === 'text' ? ' text' : '');
        var sp = document.createElement('span');
        sp.textContent = w.mode === 'text' ? w.clue : w.emoji;
        e.appendChild(sp);
        var n = document.createElement('span'); n.className = 'n'; n.textContent = w.letters.length; e.appendChild(n);
        ctx.on(e, 'click', function () { ctx.sfx.click(); select(wi); });
        w.el = e;
        if (w.mode === 'text') {
          // shrink the text until it fits its square
          ctx.timeout(function () {
            var size = s * 0.3; sp.style.fontSize = size + 'px';
            while (size > 7 && (sp.scrollWidth > s - 4 || sp.offsetHeight > s - 4)) { size -= 0.5; sp.style.fontSize = size + 'px'; }
          }, 0);
        }
      }
      ctx.div('cw-corner', board, '🧩');
      for (var c = 0; c < C; c++) clueEl('d', c);
      for (var r = 0; r < R; r++) {
        clueEl('a', r);
        els.push([]);
        for (c = 0; c < C; c++) {
          var cell = cells[r][c];
          var e = ctx.div('cw-cell ' + (cell ? 'open' : 'block'), board);
          e.dataset.r = r; e.dataset.c = c;
          if (cell) (function (rr, cc) { ctx.on(e, 'click', function () { onCell(rr, cc); }); })(r, c);
          els[r].push(e);
        }
      }

      function eachCell(fn) { for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) if (cells[r][c]) fn(cells[r][c], r, c); }
      function wordCells(wi) {
        var w = words[wi], out = [];
        for (var k = 0; k < w.letters.length; k++) out.push(w.dir === 'd' ? [w.r + k, w.c] : [w.r, w.c + k]);
        return out;
      }
      function select(wi) {
        hlWords = [wi];
        var w = words[wi];
        info.innerHTML = (w.dir === 'a' ? '➡️ ' : '⬇️ ') + (w.mode === 'text' ? '<b>' + w.clue + '</b>' : w.emoji) + ' · ' + w.letters.length + ctx.tr(' حروف', ' letters');
        render();
      }
      function render() {
        var hl = {};
        hlWords.forEach(function (wi) { wordCells(wi).forEach(function (p) { hl[p[0] + ',' + p[1]] = 1; }); });
        eachCell(function (cell, r, c) {
          var e = els[r][c];
          e.classList.toggle('filled', !!cell.owner);
          e.classList.toggle('hl', !!hl[r + ',' + c] && !cell.owner);
          e.textContent = cell.owner ? cell.letter : '';
        });
        words.forEach(function (w, i) { if (w.el) { w.el.classList.toggle('done', w.done); w.el.classList.toggle('sel', hlWords.indexOf(i) >= 0); } });
      }

      // ---- rack ----
      function needed() {
        var n = {};
        eachCell(function (cell) { if (!cell.owner) n[cell.letter] = (n[cell.letter] || 0) + 1; });
        return n;
      }
      function refill() {
        var need = needed();
        rack.forEach(function (t) { if (need[t.ch]) need[t.ch]--; });
        var pool = [];
        for (var k in need) for (var i = 0; i < need[k]; i++) pool.push(k);
        var remaining = 0;
        eachCell(function (cell) { if (!cell.owner) remaining++; });
        while (rack.length < Math.min(RACK, remaining + 1)) {
          var ch;
          if (pool.length && Math.random() > distractP) ch = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
          else ch = String.fromCharCode(65 + ctx.randi(0, 25));
          rack.push({ ch: ch, id: ++seq });
        }
        // make sure at least one tile is useful
        var need2 = needed();
        if (remaining && !rack.some(function (t) { return need2[t.ch]; })) {
          var keys = Object.keys(need2);
          rack[0] = { ch: ctx.pick(keys), id: ++seq };
        }
        renderRack();
      }
      function renderRack() {
        rackEl.innerHTML = '';
        rack.forEach(function (t) {
          var b = ctx.div('cw-tile' + (selTile === t ? ' sel' : ''), rackEl, t.ch);
          var ghost = null;
          ctx.drag(b, {
            move: function (e, dx, dy, moved) {
              if (!moved) return;
              if (!ghost) { ghost = ctx.div('cw-tile ghost', document.body, t.ch); b.classList.add('dragging'); }
              ghost.style.transform = 'translate(' + (e.clientX - 25) + 'px,' + (e.clientY - 60) + 'px)';
              var tgt = target(e.clientX, e.clientY - 34);
              document.querySelectorAll('.cw-cell.drop').forEach(function (x) { x.classList.remove('drop'); });
              if (tgt) tgt.classList.add('drop');
            },
            end: function (e, dx, dy, moved) {
              document.querySelectorAll('.cw-cell.drop').forEach(function (x) { x.classList.remove('drop'); });
              if (ghost) { ghost.remove(); ghost = null; }
              b.classList.remove('dragging');
              if (!moved) { selTile = selTile === t ? null : t; ctx.sfx.click(); renderRack(); return; }
              var tgt = target(e.clientX, e.clientY - 34);
              if (tgt) place(t, +tgt.dataset.r, +tgt.dataset.c);
            }
          });
        });
      }
      function target(x, y) {
        var el = document.elementFromPoint(x, y);
        if (el && el.classList.contains('cw-cell') && el.classList.contains('open') && !el.classList.contains('filled')) return el;
        return null;
      }
      function onCell(r, c) {
        if (!ctx.alive()) return;
        if (selTile) { place(selTile, r, c); return; }
        var cell = cells[r][c];
        var wi = cell.a >= 0 ? cell.a : cell.d;
        if (hlWords[0] === cell.a && cell.d >= 0) wi = cell.d;
        if (wi >= 0) select(wi);
      }
      function place(t, r, c) {
        if (!ctx.alive()) return;
        var cell = cells[r][c];
        if (!cell || cell.owner) return;
        var e = els[r][c];
        if (cell.letter === t.ch) {
          cell.owner = 'p';
          rack.splice(rack.indexOf(t), 1);
          selTile = null;
          ctx.sfx.good();
          e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
          ctx.fx.burstAt(e, ['#2be3a0', '#ffffff'], 7, 140, 3);
          afterFill();
        } else {
          ctx.sfx.bad();
          lives--; mistakes++;
          e.classList.remove('wrong'); void e.offsetWidth; e.classList.add('wrong');
          e.textContent = t.ch;
          ctx.timeout(function () { e.classList.remove('wrong'); render(); }, 500);
          selTile = null;
          hud();
          renderRack();
          if (lives <= 0) ctx.done({ win: false, msg: ctx.tr('انتهت القلوب!', 'Out of hearts!') });
        }
      }
      function afterFill() {
        words.forEach(function (w, i) {
          if (w.done) return;
          if (wordCells(i).every(function (p) { return cells[p[0]][p[1]].owner; })) {
            w.done = true;
            ctx.sfx.coin();
            ctx.toast('✅ ' + w.text);
            wordCells(i).forEach(function (p) { var e = els[p[0]][p[1]]; e.classList.remove('win'); void e.offsetWidth; e.classList.add('win'); ctx.fx.burstAt(e, ['#ffd85a', '#2be3a0', '#ffffff'], 5, 160, 3); });
            if (w.el) ctx.fx.textAt(w.el, '✓', '#2be3a0', 30);
          }
        });
        var all = true;
        eachCell(function (cell) { if (!cell.owner) all = false; });
        render();
        hud();
        if (all) { ctx.done({ win: true, stars: ctx.starsBy(mistakes + hintsUsed, 0, 2) }); return; }
        refill();
      }
      ctx.on(hintBtn, 'click', function () {
        if (hints <= 0 || !ctx.alive()) return;
        var empty = [];
        eachCell(function (cell, r, c) { if (!cell.owner) empty.push([r, c]); });
        if (!empty.length) return;
        var p = ctx.pick(empty);
        cells[p[0]][p[1]].owner = 'h';
        els[p[0]][p[1]].classList.add('hint');
        hints--; hintsUsed++;
        hintLabel();
        ctx.sfx.coin();
        // drop a rack tile with that letter if it is no longer needed
        var need = needed(), L = cells[p[0]][p[1]].letter, inRack = rack.filter(function (t) { return t.ch === L; }).length;
        if (inRack > (need[L] || 0)) rack.splice(rack.findIndex(function (t) { return t.ch === L; }), 1);
        afterFill();
      });

      function hud() {
        var left = 0;
        eachCell(function (cell) { if (!cell.owner) left++; });
        ctx.hud([ctx.hearts(lives, maxLives), '🔤 ' + left]);
      }
      hud();
      info.textContent = ctx.tr('اضغط على تلميح لترى كلمته', 'Tap a clue to see its word');
      render();
      refill();
      return { destroy: function () { document.querySelectorAll('.cw-tile.ghost').forEach(function (x) { x.remove(); }); } };
    }
  });
})();
