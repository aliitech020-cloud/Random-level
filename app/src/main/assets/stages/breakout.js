// Brick breaker: move the paddle, keep the ball bouncing and smash every brick.
(function () {
  'use strict';
  var COLORS = ['#ff6b6b', '#ff9f43', '#ffd43b', '#51cf66', '#4dabf7', '#b47cff', '#ff8fd1'];

  App.register({
    id: 'breakout',
    icon: '🧱',
    name: { ar: 'كسر الطوب', en: 'Brick Breaker' },
    short: { ar: 'حرّك المضرب واكسر كل الطوب بالكرة', en: 'Move the paddle and smash all the bricks' },
    help: {
      ar: '<p>🏓 حرّك إصبعك لتحريك <b>المضرب</b>، واضغط لإطلاق الكرة.</p><p>🧱 اكسر <b>كل الطوب</b>. الطوب اللامع يحتاج عدة ضربات، والطوب الرمادي المعدني لا ينكسر.</p><p>🎁 التقط الهدايا: <b>↔️</b> مضرب أعرض، <b>⚪</b> كرات إضافية، <b>🐢</b> كرة أبطأ، <b>❤️</b> حياة.</p><p>❤️ لا تدع الكرة تسقط!</p>',
      en: '<p>🏓 Slide your finger to move the <b>paddle</b>, tap to launch the ball.</p><p>🧱 Smash <b>every brick</b>. Shiny bricks need several hits; grey steel bricks never break.</p><p>🎁 Catch power-ups: <b>↔️</b> wider paddle, <b>⚪</b> extra balls, <b>🐢</b> slower ball, <b>❤️</b> life.</p><p>❤️ Don\'t let the ball fall!</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var sz = ctx.size();
      var W = sz.w, H = sz.h;
      var cv = ctx.canvas(W, H), g = cv.g;
      var lives = 3, lost = 0;
      var baseSpeed = ctx.dv(300, 450), speedUp = 1;
      var pad = { x: W / 2, y: H - 46, w: ctx.dv(96, 64), h: 12, wide: 0 };
      var balls = [], powers = [], parts = [];
      var rows = ctx.di(4, 8), cols = Math.max(6, Math.min(10, Math.floor((W - 16) / 42)));
      var bw = (W - 16 - (cols - 1) * 4) / cols, bh = 18, top = 54;
      var bricks = [];
      // symmetric random pattern
      var holes = ctx.dv(0.05, 0.22);
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < Math.ceil(cols / 2); c++) {
          if (Math.random() < holes) continue;
          var hp = Math.random() < ctx.dv(0, 0.4) ? ctx.randi(2, 3) : 1;
          var steel = d > 0.5 && r > 0 && Math.random() < ctx.dv(0, 0.12);
          [c, cols - 1 - c].forEach(function (cc, i) {
            if (i === 1 && cc === c) return;
            bricks.push({ x: 8 + cc * (bw + 4), y: top + r * (bh + 4), w: bw, h: bh, hp: steel ? 99 : hp, steel: steel, color: COLORS[r % COLORS.length] });
          });
        }
      }
      if (!bricks.some(function (b) { return !b.steel; })) bricks.push({ x: W / 2 - bw / 2, y: top, w: bw, h: bh, hp: 1, steel: false, color: COLORS[0] });

      function newBall(stuck) { return { x: pad.x, y: pad.y - 10, vx: 0, vy: 0, r: 7, stuck: stuck }; }
      balls.push(newBall(true));
      function hud() {
        var left = bricks.filter(function (b) { return !b.steel; }).length;
        ctx.hud([ctx.hearts(lives, 3), '🧱 ' + left]);
      }
      hud();

      var px0;
      ctx.drag(cv.c, {
        start: function () { px0 = pad.x; },
        move: function (e, dx) { pad.x = ctx.clamp(px0 + dx * 1.3, curW() / 2, W - curW() / 2); },
        end: function () {
          balls.forEach(function (b) {
            if (!b.stuck) return;
            b.stuck = false;
            var a = -Math.PI / 2 + ctx.rand(-0.4, 0.4);
            b.vx = Math.cos(a) * baseSpeed; b.vy = Math.sin(a) * baseSpeed;
          });
        }
      });
      function curW() { return pad.wide > 0 ? pad.w * 1.6 : pad.w; }

      function breakBrick(br, b) {
        if (br.steel) { ctx.sfx.flip(); return; }
        br.hp--;
        if (br.hp > 0) { ctx.sfx.hit(); return; }
        br.dead = true;
        ctx.sfx.pop();
        for (var k = 0; k < 16; k++) parts.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, vx: ctx.rand(-180, 180), vy: ctx.rand(-180, 120), life: 0.55, color: br.color });
        if (Math.random() < 0.12) {
          var kinds = ['wide', 'multi', 'slow'];
          if (lives < 3) kinds.push('life');
          powers.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, kind: ctx.pick(kinds) });
        }
        hud();
      }

      function step(b, dt) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
        if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y < b.r + 30) { b.y = b.r + 30; b.vy = Math.abs(b.vy); }
        // paddle
        var pw = curW();
        if (b.vy > 0 && b.y + b.r >= pad.y - pad.h / 2 && b.y - b.r <= pad.y + pad.h / 2 && Math.abs(b.x - pad.x) <= pw / 2 + b.r) {
          var hit = ctx.clamp((b.x - pad.x) / (pw / 2), -1, 1);
          var a = -Math.PI / 2 + hit * 1.05;
          var sp = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
          b.y = pad.y - pad.h / 2 - b.r;
          ctx.sfx.click();
        }
        // bricks
        for (var i = 0; i < bricks.length; i++) {
          var br = bricks[i];
          if (br.dead) continue;
          var cx = ctx.clamp(b.x, br.x, br.x + br.w), cy = ctx.clamp(b.y, br.y, br.y + br.h);
          var dx = b.x - cx, dy = b.y - cy;
          if (dx * dx + dy * dy <= b.r * b.r) {
            var ox = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
            var oy = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
            if (ox < oy) { b.vx = b.x < br.x + br.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); }
            else { b.vy = b.y < br.y + br.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); }
            breakBrick(br, b);
            break;
          }
        }
      }

      function shade(hex, f) {
        var n = parseInt(hex.slice(1), 16), r = n >> 16, g2 = (n >> 8) & 255, b = n & 255;
        function m(c) { return Math.round(f > 0 ? c + (255 - c) * f : c * (1 + f)); }
        return 'rgb(' + m(r) + ',' + m(g2) + ',' + m(b) + ')';
      }
      var bgc = document.createElement('canvas');
      bgc.width = Math.round(W); bgc.height = Math.round(H);
      (function () {
        var b = bgc.getContext('2d');
        var lg = b.createLinearGradient(0, 0, 0, H);
        lg.addColorStop(0, '#1d1350'); lg.addColorStop(1, '#07051a');
        b.fillStyle = lg; b.fillRect(0, 0, W, H);
        b.strokeStyle = 'rgba(124,92,255,.12)'; b.lineWidth = 1;
        for (var x = 0; x <= W; x += 32) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x, H); b.stroke(); }
        for (var y = 0; y <= H; y += 32) { b.beginPath(); b.moveTo(0, y); b.lineTo(W, y); b.stroke(); }
        var rg = b.createRadialGradient(W / 2, H * 0.3, 10, W / 2, H * 0.3, H * 0.7);
        rg.addColorStop(0, 'rgba(255,79,163,.18)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        b.fillStyle = rg; b.fillRect(0, 0, W, H);
        b.fillStyle = 'rgba(255,255,255,.1)'; b.fillRect(0, 30, W, 2);
      })();
      var t = 0;
      ctx.loop(function (dt) {
        t += dt;
        if (pad.wide > 0) pad.wide -= dt;
        speedUp = Math.min(1.35, speedUp + dt * 0.004);
        balls.forEach(function (b) {
          if (b.stuck) { b.x = pad.x; b.y = pad.y - pad.h / 2 - b.r; return; }
          var sp = Math.hypot(b.vx, b.vy), want = baseSpeed * speedUp * (b.slow > 0 ? 0.65 : 1);
          if (b.slow > 0) b.slow -= dt;
          if (sp > 0) { b.vx *= want / sp; b.vy *= want / sp; }
          // keep the ball from going too flat
          if (Math.abs(b.vy) < want * 0.25) { b.vy = (b.vy < 0 ? -1 : 1) * want * 0.25; }
          var steps = Math.ceil(want * dt / 4);
          for (var k = 0; k < steps; k++) step(b, dt / steps);
          if (b.y > H + 20) b.out = true;
        });
        balls = balls.filter(function (b) { return !b.out; });
        bricks = bricks.filter(function (b) { return !b.dead; });
        if (!balls.length && ctx.alive()) {
          lives--; lost++;
          ctx.sfx.bad();
          hud();
          if (lives <= 0) { ctx.done({ win: false, msg: ctx.tr('سقطت الكرة!', 'The ball fell!') }); return; }
          balls.push(newBall(true));
        }
        if (!bricks.some(function (b) { return !b.steel; }) && ctx.alive()) {
          ctx.done({ win: true, stars: lost === 0 ? 3 : lost === 1 ? 2 : 1 });
        }
        powers.forEach(function (p) {
          p.y += 140 * dt;
          if (Math.abs(p.y - pad.y) < 14 && Math.abs(p.x - pad.x) < curW() / 2 + 10) {
            p.got = true;
            ctx.sfx.coin();
            if (p.kind === 'wide') pad.wide = 12;
            else if (p.kind === 'slow') balls.forEach(function (b) { b.slow = 8; });
            else if (p.kind === 'life') { lives = Math.min(3, lives + 1); hud(); }
            else {
              var src = balls.filter(function (b) { return !b.stuck; })[0] || balls[0];
              for (var k = 0; k < 2; k++) {
                var nb = { x: src.x, y: src.y, r: 7, stuck: false };
                var a = -Math.PI / 2 + ctx.rand(-0.8, 0.8);
                nb.vx = Math.cos(a) * baseSpeed; nb.vy = Math.sin(a) * baseSpeed;
                balls.push(nb);
              }
            }
          }
        });
        powers = powers.filter(function (p) { return !p.got && p.y < H + 20; });
        parts.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
        parts = parts.filter(function (p) { return p.life > 0; });

        // draw
        g.drawImage(bgc, 0, 0, W, H);
        function rr(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
        bricks.forEach(function (b) {
          if (b.steel) {
            var sgr = g.createLinearGradient(0, b.y, 0, b.y + b.h);
            sgr.addColorStop(0, '#dee2e6'); sgr.addColorStop(0.5, '#868e96'); sgr.addColorStop(1, '#495057');
            g.fillStyle = sgr; rr(b.x, b.y, b.w, b.h, 5); g.fill();
            g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(b.x + 4, b.y + 3, b.w - 8, 2);
            return;
          }
          var bg2 = g.createLinearGradient(0, b.y, 0, b.y + b.h);
          bg2.addColorStop(0, shade(b.color, 0.45)); bg2.addColorStop(0.5, b.color); bg2.addColorStop(1, shade(b.color, -0.35));
          g.fillStyle = bg2; rr(b.x, b.y, b.w, b.h, 6); g.fill();
          g.fillStyle = 'rgba(255,255,255,.45)'; rr(b.x + 4, b.y + 2, b.w - 8, 4, 2); g.fill();
          if (b.hp > 1) {
            g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; rr(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3, 5); g.stroke();
            if (b.hp > 2) { g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x + b.w / 2, b.y + b.h / 2 + 1, 2.5, 0, Math.PI * 2); g.fill(); }
          }
        });
        powers.forEach(function (p) {
          var pgr = g.createRadialGradient(p.x, p.y, 3, p.x, p.y, 22);
          pgr.addColorStop(0, 'rgba(255,255,255,.6)'); pgr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = pgr; g.beginPath(); g.arc(p.x, p.y, 22, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(255,255,255,.95)';
          g.beginPath(); g.arc(p.x, p.y, 12, 0, Math.PI * 2); g.fill();
          g.font = '14px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(p.kind === 'wide' ? '↔️' : p.kind === 'multi' ? '⚪' : p.kind === 'slow' ? '🐢' : '❤️', p.x, p.y + 1);
        });
        var pw = curW();
        g.globalCompositeOperation = 'lighter';
        var pglow = g.createRadialGradient(pad.x, pad.y, 4, pad.x, pad.y, pw * 0.7);
        pglow.addColorStop(0, 'rgba(34,211,238,.35)'); pglow.addColorStop(1, 'rgba(34,211,238,0)');
        g.fillStyle = pglow; g.fillRect(pad.x - pw, pad.y - pw * 0.6, pw * 2, pw * 1.2);
        g.globalCompositeOperation = 'source-over';
        var pg = g.createLinearGradient(0, pad.y - 6, 0, pad.y + 6);
        pg.addColorStop(0, '#d0fbff'); pg.addColorStop(0.5, '#22d3ee'); pg.addColorStop(1, '#5b3fe0');
        g.fillStyle = pg;
        rr(pad.x - pw / 2, pad.y - pad.h / 2, pw, pad.h, 6);
        g.fill();
        // ball trails + glow
        g.globalCompositeOperation = 'lighter';
        balls.forEach(function (b) {
          b.trail = b.trail || [];
          b.trail.push([b.x, b.y]);
          if (b.trail.length > 10) b.trail.shift();
          b.trail.forEach(function (q, i) {
            var k = i / b.trail.length;
            g.fillStyle = 'rgba(124,180,255,' + (0.25 * k) + ')';
            g.beginPath(); g.arc(q[0], q[1], b.r * (0.4 + 0.6 * k), 0, Math.PI * 2); g.fill();
          });
          var bgl = g.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r * 3);
          bgl.addColorStop(0, 'rgba(160,210,255,.6)'); bgl.addColorStop(1, 'rgba(160,210,255,0)');
          g.fillStyle = bgl; g.beginPath(); g.arc(b.x, b.y, b.r * 3, 0, Math.PI * 2); g.fill();
        });
        g.globalCompositeOperation = 'source-over';
        balls.forEach(function (b) {
          var bb = g.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, b.r);
          bb.addColorStop(0, '#ffffff'); bb.addColorStop(1, '#a5c8ff');
          g.fillStyle = bb;
          g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
        });
        g.globalCompositeOperation = 'lighter';
        parts.forEach(function (p) { g.globalAlpha = Math.max(0, p.life * 2); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, 2.5, 0, Math.PI * 2); g.fill(); });
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        if (balls.some(function (b) { return b.stuck; })) {
          g.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.4 * Math.sin(t * 5)) + ')';
          g.font = '800 19px Baloo, sans-serif'; g.textAlign = 'center';
          g.fillText(ctx.tr('👆 اضغط لإطلاق الكرة', '👆 Tap to launch'), W / 2, H * 0.62);
        }
      });
    }
  });
})();
