// Secret code under the dust: scratch the dust away with your finger to find the digits of the
// code. Numbered badges show each digit's position. Harder levels: thicker dust, smaller finger,
// more decoy digits and little sums you must work out.
(function () {
  'use strict';

  App.register({
    id: 'scratch',
    icon: '🧽',
    name: { ar: 'الرقم السري تحت الغبار', en: 'Code Under the Dust' },
    short: { ar: 'امسح الغبار واكتشف الرقم السري', en: 'Wipe away the dust and find the secret code' },
    help: {
      ar: '<p>🧽 امسح <b>الغبار</b> بإصبعك لتكشف ما تحته.</p><p>🔢 أرقام الرمز السري عليها <b>شارة ذهبية</b> برقم يدل على ترتيبها (①②③…). الأرقام بدون شارة هي للتمويه!</p><p>➕ في المراحل الصعبة قد تجد عملية حسابية مثل <b>3+4</b> بدل الرقم، احسبها.</p><p>⌨️ اكتب الرمز بالترتيب ثم اضغط ✔. الإجابة الخاطئة تكلفك قلباً.</p>',
      en: '<p>🧽 Rub the <b>dust</b> with your finger to uncover what is underneath.</p><p>🔢 The digits of the code have a <b>gold badge</b> with their position (①②③…). Digits without a badge are decoys!</p><p>➕ On hard levels you may find a sum like <b>3+4</b> instead of a digit — work it out.</p><p>⌨️ Type the code in order and press ✔. A wrong answer costs a heart.</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var sz = ctx.size();
      var padH = 150;
      var W = Math.min(sz.w - 20, 420), H = Math.max(220, sz.h - padH - 20);
      var k = ctx.di(3, 6);
      var decoys = ctx.di(1, 9);
      var sumP = d < 0.45 ? 0 : ctx.dv(0, 0.7);
      var lives = 3, wrong = 0;

      var code = '';
      for (var i = 0; i < k; i++) code += ctx.randi(0, 9);

      var box = ctx.div('sc-box');
      box.style.width = W + 'px'; box.style.height = H + 'px';
      box.style.left = ((sz.w - W) / 2) + 'px';

      // the hidden scene
      var under = ctx.canvas(W, H, box);
      var g = under.g;
      var grad = g.createLinearGradient(0, 0, W, H);
      var hue = ctx.randi(0, 360);
      grad.addColorStop(0, 'hsl(' + hue + ',45%,82%)');
      grad.addColorStop(1, 'hsl(' + ((hue + 40) % 360) + ',50%,70%)');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      // tiles pattern
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.lineWidth = 1;
      for (var x = 0; x < W; x += 28) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (var y = 0; y < H; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

      var fs = ctx.dv(44, 30);
      var items = [];
      function freeSpot(rw, rh) {
        for (var t = 0; t < 400; t++) {
          var px = ctx.rand(8 + rw / 2, W - 8 - rw / 2), py = ctx.rand(8 + rh / 2, H - 8 - rh / 2);
          var ok = items.every(function (it) { return Math.abs(it.x - px) > (it.w + rw) / 2 + 8 || Math.abs(it.y - py) > (it.h + rh) / 2 + 8; });
          if (ok) return [px, py];
        }
        return null;
      }
      function addItem(txt, badge, size) {
        g.font = '900 ' + size + 'px "Arial Black", Impact, sans-serif';
        var tw = g.measureText(txt).width + 14, th = size * 1.1 + 6;
        var p = freeSpot(tw + (badge ? 34 : 0), th + (badge ? 30 : 0));
        if (!p) return false;
        items.push({ x: p[0], y: p[1], w: tw + (badge ? 34 : 0), h: th + (badge ? 30 : 0) });
        g.save();
        g.translate(p[0], p[1]);
        g.rotate(ctx.rand(-0.25, 0.25));
        g.fillStyle = 'rgba(255,255,255,.75)';
        roundRect(g, -tw / 2, -th / 2, tw, th, 10); g.fill();
        g.fillStyle = badge ? '#3b2a8a' : 'hsl(' + ctx.randi(0, 360) + ',40%,35%)';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(txt, 0, 2);
        if (badge) {
          g.fillStyle = '#ffc83d';
          g.beginPath(); g.arc(-tw / 2, -th / 2, 12, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#a06b00'; g.lineWidth = 2; g.stroke();
          g.fillStyle = '#3b2500';
          g.font = '900 14px sans-serif';
          g.fillText(badge, -tw / 2, -th / 2 + 1);
        }
        g.restore();
        return true;
      }
      function roundRect(g, x, y, w, h, r) {
        g.beginPath();
        g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
        g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
        g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
        g.closePath();
      }
      for (i = 0; i < k; i++) {
        var dg = parseInt(code[i], 10), txt = String(dg);
        if (Math.random() < sumP) {
          if (Math.random() < 0.5 || dg === 0) { var a = ctx.randi(0, dg); txt = a + '+' + (dg - a); }
          else { var b = ctx.randi(1, 9 - dg); txt = (dg + b) + '−' + b; }
        }
        var size = txt.length > 1 ? fs * 0.8 : fs;
        while (!addItem(txt, String(i + 1), size) && size > 12) size *= 0.85;
      }
      var symbols = ['★', '♣', '♥', '♦', '▲', '●', '■', '?', '#'];
      for (i = 0; i < decoys; i++) addItem(Math.random() < 0.75 ? String(ctx.randi(0, 9)) : ctx.pick(symbols), null, fs * ctx.rand(0.75, 1));

      // the dust layer
      var dust = ctx.canvas(W, H, box);
      dust.c.classList.add('sc-dust');
      var dg2 = dust.g;
      var dgrad = dg2.createLinearGradient(0, 0, W, H);
      dgrad.addColorStop(0, '#a8977a'); dgrad.addColorStop(0.5, '#8d7c62'); dgrad.addColorStop(1, '#6f604b');
      dg2.fillStyle = dgrad; dg2.fillRect(0, 0, W, H);
      // soft blotches
      for (i = 0; i < 40; i++) {
        var bx = Math.random() * W, by = Math.random() * H, br = ctx.rand(20, 80);
        var bgr = dg2.createRadialGradient(bx, by, 0, bx, by, br);
        var light = Math.random() < 0.5;
        bgr.addColorStop(0, light ? 'rgba(230,215,185,.22)' : 'rgba(60,45,30,.2)');
        bgr.addColorStop(1, 'rgba(0,0,0,0)');
        dg2.fillStyle = bgr; dg2.beginPath(); dg2.arc(bx, by, br, 0, Math.PI * 2); dg2.fill();
      }
      // grains
      for (i = 0; i < W * H / 30; i++) {
        dg2.fillStyle = Math.random() < 0.5 ? 'rgba(255,245,220,.13)' : 'rgba(40,30,20,.16)';
        dg2.fillRect(Math.random() * W, Math.random() * H, ctx.rand(0.8, 2.6), ctx.rand(0.8, 2.6));
      }
      // fine scratches
      dg2.strokeStyle = 'rgba(255,240,210,.08)'; dg2.lineWidth = 1;
      for (i = 0; i < 25; i++) {
        var sx2 = Math.random() * W, sy2 = Math.random() * H, an = Math.random() * Math.PI;
        dg2.beginPath(); dg2.moveTo(sx2, sy2); dg2.lineTo(sx2 + Math.cos(an) * 40, sy2 + Math.sin(an) * 40); dg2.stroke();
      }
      dg2.fillStyle = 'rgba(255,250,235,.55)';
      dg2.font = '800 20px Baloo, sans-serif';
      dg2.textAlign = 'center';
      dg2.fillText('👆 ' + ctx.tr('امسح هنا', 'Scratch here'), W / 2, H / 2);

      var radius = ctx.dv(26, 14), strength = ctx.dv(0.9, 0.3);
      var last = null, scratchT = 0;
      function rub(px, py) {
        dg2.globalCompositeOperation = 'destination-out';
        var steps = 1, sx = px, sy = py;
        if (last) { var dist = Math.hypot(px - last[0], py - last[1]); steps = Math.max(1, Math.ceil(dist / (radius / 3))); sx = last[0]; sy = last[1]; }
        for (var s = 1; s <= steps; s++) {
          var cx = sx + (px - sx) * s / steps, cy = sy + (py - sy) * s / steps;
          var rg = dg2.createRadialGradient(cx, cy, 0, cx, cy, radius);
          rg.addColorStop(0, 'rgba(0,0,0,' + (strength / 2) + ')');
          rg.addColorStop(0.6, 'rgba(0,0,0,' + (strength / 3) + ')');
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          dg2.fillStyle = rg;
          dg2.beginPath(); dg2.arc(cx, cy, radius, 0, Math.PI * 2); dg2.fill();
        }
        dg2.globalCompositeOperation = 'source-over';
        last = [px, py];
        var now = Date.now();
        if (now - scratchT > 90) {
          scratchT = now; ctx.sfx.scratch();
          var rb = dust.c.getBoundingClientRect();
          ctx.fx.burst(rb.left + px, rb.top + py, ['#b9a585', '#8c7a5e', '#d9c9a8'], 4, 90, 2.5);
        }
      }
      function local(e) { var r = dust.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
      ctx.drag(dust.c, {
        start: function (e) { last = null; var p = local(e); rub(p[0], p[1]); },
        move: function (e) { var p = local(e); rub(p[0], p[1]); },
        end: function () { last = null; }
      });

      function hud() { ctx.hud([ctx.hearts(lives, 3), '🔢 ' + k]); }
      hud();

      var bottom = ctx.div('sc-bottom');
      bottom.style.height = padH + 'px';
      ctx.answerPad(bottom, k, 'digits', function (v) {
        if (v === code) {
          ctx.sfx.good();
          dust.c.style.transition = 'opacity .8s'; dust.c.style.opacity = '0';
          ctx.fx.burstAt(box, ['#ffd85a', '#2be3a0', '#ffffff'], 40, 380, 5);
          ctx.done({ win: true, stars: ctx.starsBy(wrong, 0, 1), msg: ctx.tr('الرمز: ', 'Code: ') + '<b>' + code + '</b>', delay: 1300 });
          return true;
        }
        ctx.sfx.bad();
        lives--; wrong++;
        hud();
        if (lives <= 0) {
          dust.c.style.transition = 'opacity .8s'; dust.c.style.opacity = '0';
          ctx.done({ win: false, msg: ctx.tr('الرمز كان: ', 'The code was: ') + '<b>' + code + '</b>', delay: 1500 });
        } else ctx.toast('❌ ' + ctx.tr('رمز خاطئ!', 'Wrong code!'));
        return false;
      });
    }
  });
})();
