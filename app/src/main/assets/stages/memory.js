// Memory cards: flip two cards at a time and find all the matching pairs before
// running out of tries.
(function () {
  'use strict';
  var FACES = ['🐶', '🐱', '🦁', '🐸', '🐵', '🐼', '🐨', '🐯', '🦊', '🐷', '🐮', '🐰', '🐙', '🦄', '🐝', '🐢', '🦋', '🐳', '🍎', '🍌', '🍇', '🍓', '🍒', '🍕', '🍩', '⚽', '🎈', '🚗', '⭐', '🌈', '🎁', '🔔'];

  App.register({
    id: 'memory',
    icon: '🃏',
    name: { ar: 'بطاقات الذاكرة', en: 'Memory Cards' },
    short: { ar: 'اقلب البطاقات وجد الأزواج المتطابقة', en: 'Flip cards and find the matching pairs' },
    help: {
      ar: '<p>🃏 اقلب بطاقتين في كل مرة.</p><p>✅ إذا كانتا متطابقتين تبقيان مكشوفتين، وإلا تنقلبان من جديد — <b>احفظ أماكنها</b>!</p><p>👣 لديك عدد محدود من المحاولات. جد كل الأزواج للفوز.</p>',
      en: '<p>🃏 Flip two cards at a time.</p><p>✅ If they match they stay face up, otherwise they flip back — <b>remember where they are</b>!</p><p>👣 You have a limited number of tries. Find all pairs to win.</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var layouts = [[3, 4], [4, 4], [4, 5], [4, 6], [5, 6]];
      var L = layouts[Math.min(layouts.length - 1, Math.round(d * (layouts.length - 1)))];
      var cols = L[0], rows = L[1], pairs = cols * rows / 2;
      var tries = Math.round(pairs * ctx.dv(2.6, 1.75)), used = 0;
      var faces = ctx.shuffle(FACES.slice()).slice(0, pairs);
      var deck = ctx.shuffle(faces.concat(faces));
      var sz = ctx.size();
      var cw = Math.floor(Math.min((sz.w - 20 - (cols - 1) * 8) / cols, (sz.h - 40 - (rows - 1) * 8) / rows * 0.8, 90));
      var ch = Math.round(cw * 1.25);
      var wrap = ctx.div('center');
      var grid = ctx.div('mem-grid', wrap);
      grid.style.gridTemplateColumns = 'repeat(' + cols + ',' + cw + 'px)';
      var open = [], found = 0, lock = false;
      var cards = deck.map(function (f) {
        var c = { face: f };
        c.el = ctx.div('mem-card', grid, '<div class="in"><div class="b"></div><div class="f">' + f + '</div></div>');
        c.el.style.width = cw + 'px'; c.el.style.height = ch + 'px';
        c.el.style.fontSize = Math.round(cw * 0.55) + 'px';
        ctx.on(c.el, 'click', function () { flip(c); });
        return c;
      });
      // short preview at the start on easy levels
      var preview = d < 0.35 ? 1600 : 0;
      if (preview) {
        lock = true;
        cards.forEach(function (c) { c.el.classList.add('up'); });
        ctx.timeout(function () { cards.forEach(function (c) { c.el.classList.remove('up'); }); lock = false; }, preview);
      }
      function hud() { ctx.hud(['👣 ' + (tries - used), '✅ ' + found + '/' + pairs]); }
      hud();
      function flip(c) {
        if (lock || c.up || !ctx.alive()) return;
        c.up = true;
        c.el.classList.add('up');
        ctx.sfx.flip();
        open.push(c);
        if (open.length < 2) return;
        used++;
        var a = open[0], b = open[1];
        open = [];
        if (a.face === b.face) {
          found++;
          ctx.sfx.good();
          a.el.classList.add('match'); b.el.classList.add('match');
          ctx.fx.burstAt(a.el, null, 12, 200, 4); ctx.fx.burstAt(b.el, null, 12, 200, 4);
          hud();
          if (found === pairs) ctx.done({ win: true, stars: (tries - used) >= tries * 0.35 ? 3 : (tries - used) >= tries * 0.15 ? 2 : 1 });
          else if (used >= tries) ctx.done({ win: false, msg: ctx.tr('انتهت المحاولات!', 'Out of tries!') });
        } else {
          lock = true;
          hud();
          ctx.timeout(function () {
            a.up = b.up = false;
            a.el.classList.remove('up'); b.el.classList.remove('up');
            lock = false;
            if (used >= tries) ctx.done({ win: false, msg: ctx.tr('انتهت المحاولات!', 'Out of tries!') });
          }, 800);
        }
      }
    }
  });
})();
