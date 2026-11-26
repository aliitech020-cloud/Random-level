// Hidden password: the secret word (or number) is cut into fragments spread over several
// transparent cards. Drag the cards on top of each other inside the frame until the
// password shows, then type it on the keyboard below.
(function () {
  'use strict';

  App.register({
    id: 'layers',
    icon: '🔐',
    name: { ar: 'كلمة السر المخفية', en: 'Hidden Password' },
    short: { ar: 'ضع البطاقات الشفافة فوق بعضها لتظهر كلمة السر', en: 'Stack see-through cards to reveal the password' },
    help: {
      ar: '<p>🃏 كلمة السر مخفية داخل عدة <b>بطاقات سحرية</b>؛ كل بطاقة وحدها تبدو مثل تشويش عشوائي.</p><p>✋ اسحب البطاقات إلى <b>الإطار</b> في الأعلى لتتراكب فوق بعضها. عندما تجتمع البطاقات الصحيحة يختفي التشويش وتظهر كلمة السر!</p><p>🔄 بطاقة مقلوبة؟ <b>اضغطها</b> لتدويرها.</p><p>⚠️ في المراحل الصعبة توجد بطاقة <b>مزيّفة</b> لا تنتمي للكلمة، أخرجها من الإطار!</p><p>⌨️ اكتب كلمة السر في الأسفل واضغط ✔. الإجابة الخاطئة تكلفك قلباً.</p>',
      en: '<p>🃏 The password is hidden inside several <b>magic cards</b>; each card alone looks like random static.</p><p>✋ Drag the cards into the <b>frame</b> at the top so they stack. When the right cards come together the static disappears and the password shows!</p><p>🔄 Card upside down? <b>Tap</b> it to turn it.</p><p>⚠️ On hard levels there is a <b>fake</b> card that does not belong — keep it out of the frame!</p><p>⌨️ Type the password below and press ✔. A wrong answer costs a heart.</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var numberMode = Math.random() < 0.3;
      var answer;
      if (numberMode) {
        answer = '';
        var nl = ctx.di(4, 7);
        for (var i = 0; i < nl; i++) answer += ctx.randi(i === 0 ? 1 : 0, 9);
      } else {
        var minL = ctx.di(3, 5), maxL = ctx.di(5, 8), maxT = d < 0.25 ? 1 : d < 0.55 ? 2 : 3;
        var pool = WORD_DATA.filter(function (w) { return w.l.length >= minL && w.l.length <= maxL && w.t <= maxT && /^[A-Z]+$/.test(w.w); });
        answer = ctx.pick(pool).w;
      }
      var K = ctx.di(2, 4);
      var useFlip = d >= 0.3;
      var decoy = d >= 0.55;

      var sz = ctx.size();
      var W = Math.min(sz.w - 24, 380), H = Math.round(W * 0.4);
      var kbH = numberMode ? 150 : 190;
      var frameX = (sz.w - W) / 2, frameY = 10;
      var lives = 3, wrong = 0;

      var area = ctx.div('ly-area');
      area.style.height = (sz.h - kbH) + 'px';
      var frame = ctx.div('ly-frame', area, '<span>' + ctx.tr('ضع البطاقات هنا', 'Put cards here') + '</span>');
      frame.style.left = frameX + 'px'; frame.style.top = frameY + 'px';
      frame.style.width = W + 'px'; frame.style.height = H + 'px';

      // draw the text on an offscreen canvas
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      function textCanvas(txt) {
        var c = document.createElement('canvas');
        c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
        var g = c.getContext('2d');
        g.scale(dpr, dpr);
        var fs = H * 0.72;
        g.font = '900 ' + fs + 'px "Arial Black", Impact, sans-serif';
        var spacing = txt.length > 6 ? 0.04 : 0.1;
        var tw = g.measureText(txt).width * (1 + spacing);
        if (tw > W * 0.9) { fs *= W * 0.9 / tw; g.font = '900 ' + fs + 'px "Arial Black", Impact, sans-serif'; }
        g.fillStyle = '#000';
        g.textBaseline = 'middle';
        g.textAlign = 'center';
        // letters spread out a bit and jittered so each card looks like random scraps
        var total = 0, ws = [];
        Array.from(txt).forEach(function (ch) { var w = g.measureText(ch).width * (1 + spacing); ws.push(w); total += w; });
        var x = W / 2 - total / 2;
        Array.from(txt).forEach(function (ch, i) {
          g.save();
          g.translate(x + ws[i] / 2, H / 2 + (Math.random() - 0.5) * H * 0.08);
          g.rotate((Math.random() - 0.5) * 0.18);
          g.fillText(ch, 0, 0);
          g.restore();
          x += ws[i];
        });
        return c;
      }
      // Visual cryptography: the text becomes a grid of on/off blocks. Every card but one is
      // pure random noise; the last card is the text XOR all the noise. Stacked with the
      // "difference" blend mode the noise cancels out and only the password is left.
      // Any card on its own (or any wrong set of cards) looks like random static.
      function bitsOf(src, cs) {
        var g = src.getContext('2d');
        var data = g.getImageData(0, 0, src.width, src.height).data;
        var cols = Math.ceil(W / cs), rows = Math.ceil(H / cs), bits = [];
        for (var by = 0; by < rows; by++) {
          for (var bx = 0; bx < cols; bx++) {
            var ink = 0, tot = 0;
            for (var yy = Math.floor(by * cs * dpr); yy < Math.min((by + 1) * cs * dpr, src.height); yy += 2) {
              for (var xx = Math.floor(bx * cs * dpr); xx < Math.min((bx + 1) * cs * dpr, src.width); xx += 2) {
                tot++;
                if (data[(yy * src.width + xx) * 4 + 3] > 100) ink++;
              }
            }
            bits.push(tot && ink / tot > 0.4 ? 1 : 0);
          }
        }
        return { bits: bits, cols: cols, rows: rows };
      }
      function noiseBits(len) { var b = []; for (var i = 0; i < len; i++) b.push(Math.random() < 0.5 ? 1 : 0); return b; }
      function cardCanvas(bits, cols, rows, cs, color) {
        var c = document.createElement('canvas');
        c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
        var g = c.getContext('2d');
        g.fillStyle = '#000';
        g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = color;
        var px = cs * dpr;
        for (var by = 0; by < rows; by++) for (var bx = 0; bx < cols; bx++) {
          if (bits[by * cols + bx]) g.fillRect(Math.round(bx * px), Math.round(by * px), Math.round((bx + 1) * px) - Math.round(bx * px), Math.round((by + 1) * px) - Math.round(by * px));
        }
        c.style.width = W + 'px'; c.style.height = H + 'px';
        return c;
      }

      var src = textCanvas(answer);
      var cs = Math.max(4, Math.min(9, Math.round(H / ctx.dv(15, 22))));
      var tb = bitsOf(src, cs);
      var INK = '#ffc83d';
      var cards = [], acc = tb.bits.slice();
      for (var k = 0; k < K - 1; k++) {
        var nb = noiseBits(acc.length);
        for (var q = 0; q < acc.length; q++) acc[q] ^= nb[q];
        cards.push({ bits: nb, real: true });
      }
      cards.push({ bits: acc, real: true });
      if (decoy) cards.push({ bits: noiseBits(acc.length), real: false });
      cards.forEach(function (cd) { cd.cv = cardCanvas(cd.bits, tb.cols, tb.rows, cs, INK); });
      ctx.shuffle(cards);
      if (useFlip) ctx.shuffle(cards.slice()).slice(0, d > 0.7 ? 2 : 1).forEach(function (c) { c.flip = true; });

      // tray layout
      var trayTop = frameY + H + 26, trayH = sz.h - kbH - trayTop - 6;
      var SC = Math.min(0.62, (trayH / Math.ceil(cards.length / 2)) / H * 0.98, ((sz.w - 16) / 2) / W);
      var z = 10;
      var fx = frameX + W / 2, fy = frameY + H / 2;
      cards.forEach(function (cd, i) {
        var col = i % 2, row = Math.floor(i / 2), rows = Math.ceil(cards.length / 2);
        var slotH = trayH / rows;
        cd.x = sz.w / 2 + (col === 0 ? -1 : 1) * (W * SC / 2 + 4) + ctx.rand(-6, 6);
        cd.y = trayTop + slotH * row + slotH / 2 + ctx.rand(-6, 6);
        cd.homeX = cd.x; cd.homeY = cd.y;
        cd.rot = cd.flip ? 180 : 0;
        cd.tilt = ctx.rand(-5, 5);
        cd.inFrame = false;
        cd.el = ctx.div('ly-card', area);
        cd.el.style.width = W + 'px'; cd.el.style.height = H + 'px';
        cd.el.appendChild(cd.cv);
        ctx.div('ly-tab', cd.el, '▲');
        cd.el.style.zIndex = z++;
        place(cd, false);
        var sx, sy;
        ctx.drag(cd.el, {
          start: function () { sx = cd.x; sy = cd.y; cd.el.style.zIndex = z++; cd.el.classList.add('drag'); },
          move: function (e, dx, dy, moved) {
            if (!moved) return;
            cd.x = sx + dx; cd.y = sy + dy;
            cd.inFrame = near(cd);
            place(cd, true);
          },
          end: function (e, dx, dy, moved) {
            cd.el.classList.remove('drag');
            if (!moved) {
              if (useFlip) { cd.rot += 180; ctx.sfx.flip(); }
              place(cd, false);
              return;
            }
            if (near(cd)) { cd.x = fx; cd.y = fy; cd.inFrame = true; ctx.sfx.good(); ctx.fx.burstAt(frame, ['#ffd85a', '#ffffff'], 10, 220, 3); }
            else {
              cd.inFrame = false;
              cd.x = ctx.clamp(cd.x, W * SC / 2, sz.w - W * SC / 2);
              cd.y = ctx.clamp(cd.y, trayTop + H * SC / 2 - 10, sz.h - kbH - H * SC / 2);
            }
            place(cd, false);
          }
        });
      });
      function near(cd) { return Math.abs(cd.x - fx) < W * 0.35 && Math.abs(cd.y - fy) < H * 0.75; }
      function place(cd, dragging) {
        var s = cd.inFrame ? 1 : SC;
        var t = cd.inFrame && !dragging ? 0 : cd.tilt;
        cd.el.style.transform = 'translate(' + (cd.x - W / 2) + 'px,' + (cd.y - H / 2) + 'px) scale(' + s + ') rotate(' + (cd.rot + t) + 'deg)';
        cd.el.classList.toggle('in', cd.inFrame);
        frame.classList.toggle('has', cards.some(function (c) { return c.inFrame; }));
      }

      function hud() { ctx.hud([ctx.hearts(lives, 3), '🃏 ' + cards.length]); }
      hud();

      var bottom = ctx.div('ly-bottom');
      bottom.style.height = kbH + 'px';
      ctx.answerPad(bottom, answer.length, numberMode ? 'digits' : 'alpha', function (v) {
        if (v === answer) {
          ctx.sfx.good();
          cards.forEach(function (c) { if (c.real) { c.x = fx; c.y = fy; c.inFrame = true; c.rot = 0; } else c.el.style.opacity = '0'; place(c, false); });
          ctx.fx.burstAt(frame, ['#ffd85a', '#ff8a3d', '#ffffff'], 40, 380, 5);
          ctx.done({ win: true, stars: ctx.starsBy(wrong, 0, 1), msg: ctx.tr('كلمة السر: ', 'Password: ') + '<b>' + answer + '</b>', delay: 1200 });
          return true;
        }
        ctx.sfx.bad();
        lives--; wrong++;
        hud();
        if (lives <= 0) ctx.done({ win: false, msg: ctx.tr('كلمة السر كانت: ', 'The password was: ') + '<b>' + answer + '</b>' });
        else ctx.toast('❌ ' + ctx.tr('خطأ! جرّب مرة أخرى', 'Wrong! Try again'));
        return false;
      });
    }
  });
})();
