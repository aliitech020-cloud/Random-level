// Picture tiles: a picture is cut into squares and mixed up. Drag a square onto another
// to swap them until the picture is whole. Harder levels: more squares, rotated squares
// (tap to turn) and a time limit.
(function () {
  'use strict';

  var EMOJIS = ['🦁', '🐼', '🦊', '🐸', '🐙', '🦄', '🐳', '🦋', '🌻', '🍉', '🚀', '🏰', '🎈', '🐢', '🦜', '🍄', '⛵', '🎸', '🐝', '🌵'];

  function drawScene(g, S) {
    var type = Math.floor(Math.random() * 3);
    var hue = Math.floor(Math.random() * 360);
    var i;
    if (type === 0) {
      // landscape
      var sky = g.createLinearGradient(0, 0, 0, S);
      sky.addColorStop(0, 'hsl(' + hue + ',70%,62%)');
      sky.addColorStop(0.6, 'hsl(' + ((hue + 30) % 360) + ',80%,78%)');
      sky.addColorStop(1, 'hsl(' + ((hue + 50) % 360) + ',85%,85%)');
      g.fillStyle = sky; g.fillRect(0, 0, S, S);
      var sx = S * (0.2 + Math.random() * 0.6), sy = S * (0.18 + Math.random() * 0.15);
      var glow = g.createRadialGradient(sx, sy, 0, sx, sy, S * 0.25);
      glow.addColorStop(0, 'rgba(255,250,200,.9)'); glow.addColorStop(1, 'rgba(255,250,200,0)');
      g.fillStyle = glow; g.fillRect(0, 0, S, S);
      g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(sx, sy, S * 0.08, 0, Math.PI * 2); g.fill();
      for (i = 0; i < 4; i++) {
        var cx = Math.random() * S, cy = S * (0.1 + Math.random() * 0.25);
        g.fillStyle = 'rgba(255,255,255,.85)';
        g.beginPath(); g.ellipse(cx, cy, S * 0.09, S * 0.03, 0, 0, Math.PI * 2); g.ellipse(cx + S * 0.05, cy - S * 0.02, S * 0.06, S * 0.03, 0, 0, Math.PI * 2); g.fill();
      }
      for (var layer = 0; layer < 3; layer++) {
        var base = S * (0.5 + layer * 0.13);
        g.fillStyle = 'hsl(' + ((hue + 180 + layer * 20) % 360) + ',' + (35 + layer * 10) + '%,' + (45 - layer * 12) + '%)';
        g.beginPath(); g.moveTo(0, S);
        var x = 0;
        g.lineTo(0, base);
        while (x < S) { x += S * (0.08 + Math.random() * 0.15); g.lineTo(x, base - Math.random() * S * (0.25 - layer * 0.05)); }
        g.lineTo(S, S); g.closePath(); g.fill();
      }
      for (i = 0; i < 9; i++) {
        var tx = Math.random() * S, ty = S * (0.82 + Math.random() * 0.15), th = S * (0.08 + Math.random() * 0.06);
        g.fillStyle = '#5c3d2e'; g.fillRect(tx - 2, ty - th * 0.2, 4, th * 0.3);
        g.fillStyle = 'hsl(' + (110 + Math.random() * 40) + ',55%,' + (25 + Math.random() * 15) + '%)';
        g.beginPath(); g.moveTo(tx, ty - th); g.lineTo(tx - th * 0.35, ty - th * 0.1); g.lineTo(tx + th * 0.35, ty - th * 0.1); g.closePath(); g.fill();
      }
      g.strokeStyle = 'rgba(40,30,60,.7)'; g.lineWidth = 2;
      for (i = 0; i < 4; i++) {
        var bx = Math.random() * S, by = S * (0.15 + Math.random() * 0.25), bw = S * 0.025;
        g.beginPath(); g.moveTo(bx - bw, by); g.quadraticCurveTo(bx - bw / 2, by - bw * 0.7, bx, by); g.quadraticCurveTo(bx + bw / 2, by - bw * 0.7, bx + bw, by); g.stroke();
      }
    } else if (type === 1) {
      // emoji poster
      var rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.75);
      rg.addColorStop(0, 'hsl(' + hue + ',90%,80%)'); rg.addColorStop(1, 'hsl(' + ((hue + 60) % 360) + ',70%,45%)');
      g.fillStyle = rg; g.fillRect(0, 0, S, S);
      for (i = 0; i < 16; i++) {
        g.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.05)';
        g.beginPath(); g.moveTo(S / 2, S / 2);
        g.arc(S / 2, S / 2, S, i * Math.PI / 8, (i + 1) * Math.PI / 8); g.closePath(); g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = S * 0.012;
      for (i = 1; i <= 3; i++) { g.beginPath(); g.arc(S / 2, S / 2, S * 0.12 * i + S * 0.1, 0, Math.PI * 2); g.stroke(); }
      var main = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#000';
      g.font = Math.round(S * 0.42) + 'px sans-serif';
      g.fillText(main, S / 2, S / 2 + S * 0.02);
      g.font = Math.round(S * 0.11) + 'px sans-serif';
      for (i = 0; i < 8; i++) {
        var a = i * Math.PI / 4 + Math.PI / 8;
        g.fillText(EMOJIS[Math.floor(Math.random() * EMOJIS.length)], S / 2 + Math.cos(a) * S * 0.39, S / 2 + Math.sin(a) * S * 0.39);
      }
    } else {
      // night city
      var ng = g.createLinearGradient(0, 0, 0, S);
      ng.addColorStop(0, 'hsl(' + (220 + Math.random() * 60) + ',60%,12%)'); ng.addColorStop(1, 'hsl(' + (260 + Math.random() * 60) + ',55%,35%)');
      g.fillStyle = ng; g.fillRect(0, 0, S, S);
      for (i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,' + Math.random() + ')'; g.fillRect(Math.random() * S, Math.random() * S * 0.6, 2, 2); }
      var mx = S * (0.15 + Math.random() * 0.7);
      g.fillStyle = '#fff6d5'; g.beginPath(); g.arc(mx, S * 0.2, S * 0.08, 0, Math.PI * 2); g.fill();
      g.fillStyle = ng; g.beginPath(); g.arc(mx + S * 0.035, S * 0.18, S * 0.07, 0, Math.PI * 2); g.fill();
      for (var row = 0; row < 2; row++) {
        var x2 = -10;
        while (x2 < S) {
          var bw2 = S * (0.07 + Math.random() * 0.1), bh = S * (0.2 + Math.random() * 0.35) * (row ? 0.75 : 1);
          g.fillStyle = row ? 'hsl(' + hue + ',30%,14%)' : 'hsl(' + hue + ',25%,24%)';
          g.fillRect(x2, S - bh, bw2, bh);
          g.fillStyle = 'hsl(' + (40 + Math.random() * 20) + ',100%,' + (60 + Math.random() * 20) + '%)';
          for (var wy = S - bh + 8; wy < S - 8; wy += 12) for (var wx = x2 + 5; wx < x2 + bw2 - 6; wx += 10) if (Math.random() < 0.45) g.fillRect(wx, wy, 5, 6);
          x2 += bw2 + 2;
        }
      }
    }
    // frame
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 4; g.strokeRect(2, 2, S - 4, S - 4);
  }

  App.register({
    id: 'tiles',
    icon: '🖼️',
    name: { ar: 'الصورة المبعثرة', en: 'Scrambled Picture' },
    short: { ar: 'رتّب مربعات الصورة بالسحب', en: 'Drag the squares to fix the picture' },
    help: {
      ar: '<p>🖼️ صورة مقطّعة إلى مربعات مبعثرة.</p><p>✋ <b>اسحب</b> مربعاً وأفلته فوق مربع آخر لتبديل مكانيهما، حتى تكتمل الصورة.</p><p>🔄 في المراحل الصعبة بعض المربعات <b>مُدارة</b>: اضغط عليها لتدويرها.</p><p>👁️ زر "انظر" يريك الصورة الأصلية لثوانٍ.</p>',
      en: '<p>🖼️ A picture is cut into mixed-up squares.</p><p>✋ <b>Drag</b> a square onto another to swap them, until the picture is whole.</p><p>🔄 On hard levels some squares are <b>rotated</b>: tap them to turn.</p><p>👁️ The "Peek" button shows the original picture for a moment.</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var n = ctx.di(3, 6);
      var rotMode = d >= 0.5;
      var showOk = d < 0.4;
      var peeks = d < 0.3 ? 3 : d < 0.7 ? 2 : 1;
      var timeLimit = d >= 0.45 ? Math.round(n * n * ctx.dv(14, 7)) : 0, timeLeft = timeLimit;
      var sz = ctx.size();
      var S = Math.floor(Math.min(sz.w - 20, sz.h - 110, 500) / n) * n;
      var T = S / n;

      var src = ctx.canvas(S, S, false);
      drawScene(src.g, S);
      var url = src.c.toDataURL('image/png');

      var wrap = ctx.div('center');
      var boardEl = ctx.div('tl-board', wrap);
      boardEl.style.width = S + 'px'; boardEl.style.height = S + 'px';
      var bar = ctx.div('tl-bar', wrap);
      var peekBtn = document.createElement('button');
      peekBtn.className = 'btn small';
      bar.appendChild(peekBtn);
      function peekLabel() { peekBtn.innerHTML = '👁️ ' + ctx.tr('انظر', 'Peek') + ' <b>(' + peeks + ')</b>'; peekBtn.disabled = peeks <= 0; }
      peekLabel();
      var overlay = ctx.div('tl-peek', boardEl);
      overlay.style.backgroundImage = 'url(' + url + ')';

      var N = n * n, tiles = [], slots = [];
      for (var i = 0; i < N; i++) {
        var t = { home: i, rot: 0 };
        t.el = ctx.div('tl-tile', boardEl);
        t.el.style.width = T + 'px'; t.el.style.height = T + 'px';
        t.el.style.backgroundImage = 'url(' + url + ')';
        t.el.style.backgroundSize = S + 'px ' + S + 'px';
        t.el.style.backgroundPosition = (-(i % n) * T) + 'px ' + (-Math.floor(i / n) * T) + 'px';
        tiles.push(t);
      }
      var order;
      do {
        order = ctx.shuffle(tiles.map(function (t, i) { return i; }));
      } while (order.filter(function (v, i) { return v === i; }).length > Math.max(1, N * 0.15));
      order.forEach(function (ti, si) { slots[si] = tiles[ti]; tiles[ti].slot = si; });
      if (rotMode) tiles.forEach(function (t) { if (Math.random() < ctx.dv(0.3, 0.7)) t.rot = 90 * ctx.randi(1, 3); });

      // minimum swaps = N - number of cycles
      var seen = {}, cycles = 0;
      for (i = 0; i < N; i++) {
        if (seen[i]) continue;
        cycles++;
        var j = i;
        while (!seen[j]) { seen[j] = 1; j = order[j]; }
      }
      var optimal = N - cycles, swaps = 0, turns = 0;

      function place(t, x, y) {
        var sx = x != null ? x : (t.slot % n) * T, sy = y != null ? y : Math.floor(t.slot / n) * T;
        t.el.style.transform = 'translate(' + sx + 'px,' + sy + 'px) rotate(' + t.rot + 'deg)';
        t.el.classList.toggle('ok', showOk && t.slot === t.home && t.rot % 360 === 0);
      }
      tiles.forEach(function (t) { place(t); });
      var z = 5;
      tiles.forEach(function (t) {
        var bx, by;
        ctx.drag(t.el, {
          start: function () { bx = (t.slot % n) * T; by = Math.floor(t.slot / n) * T; t.el.style.zIndex = ++z; t.el.classList.add('drag'); },
          move: function (e, dx, dy, moved) { if (moved) place(t, bx + dx, by + dy); },
          end: function (e, dx, dy, moved) {
            t.el.classList.remove('drag');
            if (!moved) {
              if (rotMode) { t.rot += 90; turns++; ctx.sfx.flip(); place(t); check(); }
              return;
            }
            var cx = bx + dx + T / 2, cy = by + dy + T / 2;
            var c = Math.floor(cx / T), r = Math.floor(cy / T);
            if (r >= 0 && c >= 0 && r < n && c < n && r * n + c !== t.slot) {
              var other = slots[r * n + c], a = t.slot;
              slots[a] = other; other.slot = a;
              slots[r * n + c] = t; t.slot = r * n + c;
              other.el.style.zIndex = ++z;
              place(other);
              swaps++;
              ctx.sfx.pop();
              if (t.slot === t.home && t.rot % 360 === 0) ctx.timeout(function () { ctx.fx.burstAt(t.el, ['#2be3a0', '#ffffff'], 6, 120, 3); }, 230);
            }
            place(t);
            check();
          }
        });
      });

      ctx.on(peekBtn, 'click', function () {
        if (peeks <= 0 || !ctx.alive()) return;
        peeks--; peekLabel();
        overlay.classList.add('show');
        ctx.timeout(function () { overlay.classList.remove('show'); }, 1600);
      });

      function hud() {
        var items = ['🔀 ' + swaps];
        if (timeLimit) items.unshift('⏱️ ' + Math.max(0, Math.ceil(timeLeft)));
        ctx.hud(items);
      }
      hud();
      if (timeLimit) {
        var lastShown = -1;
        ctx.loop(function (dt) {
          timeLeft -= dt;
          var s = Math.ceil(timeLeft);
          if (s !== lastShown) { lastShown = s; hud(); if (s <= 5 && s > 0) ctx.sfx.click(); }
          if (timeLeft <= 0) ctx.done({ win: false, msg: ctx.tr('انتهى الوقت!', 'Time is up!') });
        });
      }

      function check() {
        hud();
        var ok = tiles.every(function (t) { return t.slot === t.home && t.rot % 360 === 0; });
        if (!ok) return;
        boardEl.classList.add('solved');
        ctx.fx.burstAt(boardEl, null, 50, 420, 5);
        var extra = swaps - optimal + (rotMode ? Math.max(0, turns - tiles.length) : 0);
        ctx.done({ win: true, stars: extra <= Math.max(2, optimal * 0.3) ? 3 : extra <= optimal ? 2 : 1, delay: 1200 });
      }
    }
  });
})();
