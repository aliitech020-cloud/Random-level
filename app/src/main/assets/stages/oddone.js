// Odd one out: everything in the grid looks the same except one. Find it before time runs out.
(function () {
  'use strict';
  var EASY = [['🐶', '🐱'], ['🍋', '🍌'], ['🚗', '🚕'], ['🍎', '🍅'], ['🌲', '🌴'], ['🐻', '🐼'], ['⚽', '🏀'], ['🌙', '⭐'], ['🐸', '🐢'], ['🍩', '🍪'], ['🐝', '🐞'], ['🎈', '🎀']];
  var HARD = [['😀', '😃'], ['😐', '😑'], ['😮', '😯'], ['🕐', '🕑'], ['😄', '😆'], ['🐭', '🐹'], ['🌑', '🌚'], ['😺', '😸'], ['🍏', '🍐'], ['🙂', '😊'], ['💙', '💜'], ['🐟', '🐠'], ['😗', '😙'], ['🌕', '🌝'], ['🔶', '🔸']];
  var MIRROR = ['🐟', '🚗', '🦆', '🐌', '🚲', '🐕', '🦒', '🐎', '✈️', '🛵', '🦖', '🐊'];

  App.register({
    id: 'oddone',
    icon: '🔍',
    name: { ar: 'جد المختلف', en: 'Odd One Out' },
    short: { ar: 'جد الشكل المختلف بسرعة', en: 'Spot the one that is different, fast' },
    help: {
      ar: '<p>🔍 كل الأشكال متشابهة <b>ما عدا واحداً</b>: لون مختلف قليلاً، أو وجه مختلف، أو صورة معكوسة.</p><p>👆 اضغط عليه قبل انتهاء الوقت.</p><p>❤️ الضغط الخاطئ أو انتهاء الوقت يكلفك قلباً. أكمل كل الجولات للفوز.</p>',
      en: '<p>🔍 Everything looks the same <b>except one</b>: a slightly different colour, a different face, or a mirrored picture.</p><p>👆 Tap it before time runs out.</p><p>❤️ A wrong tap or running out of time costs a heart. Finish all rounds to win.</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var rounds = ctx.di(5, 9), round = 0;
      var lives = 3, mistakes = 0;
      var perRound = ctx.dv(11, 6), timeLeft = 0, active = false;
      var sz = ctx.size();
      var wrap = ctx.div('center');
      var timeBar = ctx.div('od-time', wrap, '<i></i>');
      var grid = ctx.div('od-grid', wrap);
      var odd = -1;

      function hud() { ctx.hud([ctx.hearts(lives, 3), '🔍 ' + Math.min(round + 1, rounds) + '/' + rounds]); }

      function newRound() {
        hud();
        var p = (round + d * rounds) / (rounds * 2); // 0..1 within this stage
        var n = Math.min(8, 3 + Math.floor(round * 0.5 + d * 4));
        var cs = Math.floor(Math.min((sz.w - 24) / n, (sz.h - 60) / n, 80)) - 6;
        grid.innerHTML = '';
        grid.style.gridTemplateColumns = 'repeat(' + n + ',' + cs + 'px)';
        odd = ctx.randi(0, n * n - 1);
        var modes = ['color', 'emoji'];
        if (d > 0.3) modes.push('mirror');
        var mode = ctx.pick(modes);
        var a, b, hue, sat, lig, delta, mir;
        if (mode === 'color') {
          hue = ctx.randi(0, 359); sat = ctx.randi(55, 80); lig = ctx.randi(45, 60);
          delta = Math.max(3.5, 20 - p * 26 - d * 6);
        } else if (mode === 'emoji') {
          var pair = ctx.pick(Math.random() < d + p * 0.5 ? HARD : EASY);
          if (Math.random() < 0.5) pair = [pair[1], pair[0]];
          a = pair[0]; b = pair[1];
        } else {
          mir = ctx.pick(MIRROR);
        }
        for (var i = 0; i < n * n; i++) {
          var e = ctx.div('od-cell', grid);
          e.style.width = cs + 'px'; e.style.height = cs + 'px';
          if (mode === 'color') {
            e.classList.add('dot');
            var l = i === odd ? lig + (Math.random() < 0.5 ? -delta : delta) : lig;
            e.style.background = 'hsl(' + hue + ',' + sat + '%,' + l + '%)';
          } else {
            e.style.fontSize = Math.round(cs * 0.7) + 'px';
            e.textContent = mode === 'emoji' ? (i === odd ? b : a) : mir;
            if (mode === 'mirror' && i === odd) e.style.transform = 'scaleX(-1)';
          }
          (function (k, el) { ctx.on(el, 'pointerdown', function (ev) { ev.preventDefault(); tap(k, el); }); })(i, e);
        }
        timeLeft = perRound;
        active = true;
      }
      function tap(k, el) {
        if (!active || !ctx.alive()) return;
        if (k === odd) {
          ctx.sfx.good();
          el.classList.add('right');
          ctx.fx.burstAt(el, ['#2be3a0', '#22d3ee', '#ffffff'], 16, 240, 4);
          active = false;
          round++;
          if (round >= rounds) { ctx.done({ win: true, stars: ctx.starsBy(mistakes, 0, 1) }); return; }
          ctx.timeout(newRound, 450);
        } else {
          miss(el);
        }
      }
      function miss(el) {
        ctx.sfx.bad();
        lives--; mistakes++;
        hud();
        if (el) { el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong'); }
        if (lives <= 0) {
          active = false;
          grid.children[odd].classList.add('right');
          ctx.done({ win: false, msg: ctx.tr('انتهت القلوب!', 'Out of hearts!'), delay: 1200 });
        }
      }
      ctx.loop(function (dt) {
        if (!active) return;
        timeLeft -= dt;
        timeBar.firstChild.style.width = Math.max(0, timeLeft / perRound * 100) + '%';
        timeBar.classList.toggle('low', timeLeft < perRound * 0.3);
        if (timeLeft <= 0) {
          active = false;
          grid.children[odd].classList.add('right');
          miss(null);
          if (lives > 0) {
            round++;
            if (round >= rounds) { ctx.done({ win: true, stars: 1 }); return; }
            ctx.timeout(newRound, 900);
          }
        }
      });
      newRound();
    }
  });
})();
