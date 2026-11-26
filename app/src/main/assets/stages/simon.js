// Light sequence: watch the pads light up, then repeat the sequence. Each round adds one more.
(function () {
  'use strict';
  var COLORS = ['#ff6b6b', '#4dabf7', '#ffd43b', '#51cf66', '#b47cff', '#ff9f43', '#5ce1e6', '#ff8fd1', '#a3e635'];
  var ICONS = ['★', '●', '▲', '■', '◆', '♥', '♣', '✿', '♠'];

  App.register({
    id: 'simon',
    icon: '💡',
    name: { ar: 'تتابع الأضواء', en: 'Light Sequence' },
    short: { ar: 'احفظ ترتيب الأضواء وأعده', en: 'Remember the light order and repeat it' },
    help: {
      ar: '<p>👀 راقب الأزرار وهي <b>تضيء</b> واحداً بعد الآخر.</p><p>👆 أعد الضغط عليها <b>بنفس الترتيب</b>.</p><p>➕ كل جولة يزيد ضوء جديد. صِل إلى الطول المطلوب للفوز.</p><p>❤️ الخطأ يكلفك قلباً وتُعاد عليك السلسلة.</p>',
      en: '<p>👀 Watch the pads <b>light up</b> one after another.</p><p>👆 Tap them back <b>in the same order</b>.</p><p>➕ Each round adds one more light. Reach the target length to win.</p><p>❤️ A mistake costs a heart and the sequence is shown again.</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var nPads = d < 0.3 ? 4 : d < 0.65 ? 6 : 9;
      var target = ctx.di(5, 11);
      var speed = ctx.dv(620, 360);
      var lives = 3, mistakes = 0;
      var seq = [], input = 0, showing = false;
      var cols = nPads === 4 ? 2 : 3;
      var sz = ctx.size();
      var ps = Math.floor(Math.min((sz.w - 40) / cols, (sz.h - 120) / Math.ceil(nPads / cols), 130));
      var wrap = ctx.div('center');
      var status = ctx.div('sim-status', wrap);
      var grid = ctx.div('sim-grid', wrap);
      grid.style.gridTemplateColumns = 'repeat(' + cols + ',' + ps + 'px)';
      var pads = [];
      for (var i = 0; i < nPads; i++) {
        var p = ctx.div('sim-pad', grid, '<span>' + ICONS[i] + '</span>');
        p.style.width = ps + 'px'; p.style.height = ps + 'px';
        p.style.setProperty('--c', COLORS[i]);
        (function (k) { ctx.on(p, 'pointerdown', function (e) { e.preventDefault(); press(k); }); })(i);
        pads.push(p);
      }
      var bar = ctx.div('sim-bar', wrap);
      function hud() {
        ctx.hud([ctx.hearts(lives, 3), '🔢 ' + seq.length + '/' + target]);
        bar.innerHTML = '';
        for (var k = 0; k < target; k++) ctx.div(k < seq.length - (showing ? 0 : 0) ? (k < input || showing ? 'on' : 'mid') : '', bar);
      }
      function light(k, ms) {
        pads[k].classList.add('lit');
        ctx.sfx.note(k);
        ctx.timeout(function () { pads[k].classList.remove('lit'); }, ms);
      }
      async function play() {
        showing = true;
        grid.classList.add('wait');
        status.textContent = '👀 ' + ctx.tr('راقب…', 'Watch…');
        hud();
        await ctx.wait(700);
        for (var k = 0; k < seq.length; k++) {
          light(seq[k], speed * 0.7);
          await ctx.wait(speed);
        }
        showing = false;
        input = 0;
        grid.classList.remove('wait');
        status.textContent = '👆 ' + ctx.tr('دورك!', 'Your turn!');
        hud();
      }
      function next() {
        seq.push(ctx.randi(0, nPads - 1));
        play();
      }
      function press(k) {
        if (showing || !ctx.alive()) return;
        light(k, 220);
        if (seq[input] === k) {
          ctx.fx.burstAt(pads[k], [COLORS[k], '#ffffff'], 8, 180, 3.5);
          input++;
          hud();
          if (input === seq.length) {
            if (seq.length >= target) {
              status.textContent = '🎉';
              ctx.done({ win: true, stars: ctx.starsBy(mistakes, 0, 1) });
              return;
            }
            showing = true;
            ctx.timeout(next, 500);
          }
        } else {
          ctx.sfx.bad();
          lives--; mistakes++;
          grid.classList.remove('err'); void grid.offsetWidth; grid.classList.add('err');
          hud();
          if (lives <= 0) { ctx.done({ win: false, msg: ctx.tr('انتهت القلوب!', 'Out of hearts!') }); return; }
          showing = true;
          ctx.timeout(play, 700);
        }
      }
      seq.push(ctx.randi(0, nPads - 1));
      if (d > 0.4) seq.push(ctx.randi(0, nPads - 1));
      play();
    }
  });
})();
