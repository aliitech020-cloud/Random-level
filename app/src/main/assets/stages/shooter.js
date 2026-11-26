// Star fighter: classic arcade space shooter. Your ship fires on its own; slide your finger
// to move. Destroy every wave of alien ships (and the mothership on hard levels).
(function () {
  'use strict';

  App.register({
    id: 'shooter',
    icon: '🚀',
    name: { ar: 'المركبة الفضائية', en: 'Star Fighter' },
    short: { ar: 'دمّر أسراب الكائنات الفضائية بمركبتك', en: 'Blast the alien fleets with your ship' },
    help: {
      ar: '<p>🚀 مركبتك <b>تطلق النار تلقائياً</b>. حرّك إصبعك على الشاشة لتحريكها.</p><p>👾 دمّر كل أسراب الكائنات. بعضها ينقضّ عليك وبعضها يطلق النار، وفي المراحل الصعبة تظهر <b>السفينة الأم</b>!</p><p>🎁 التقط الهدايا: <b>⚡</b> سلاح أقوى، <b>🛡️</b> درع، <b>❤️</b> حياة إضافية.</p><p>❤️ لديك 3 أرواح.</p>',
      en: '<p>🚀 Your ship <b>fires automatically</b>. Slide your finger anywhere to move it.</p><p>👾 Destroy every alien wave. Some dive at you, some shoot back, and on hard levels the <b>mothership</b> shows up!</p><p>🎁 Grab power-ups: <b>⚡</b> stronger gun, <b>🛡️</b> shield, <b>❤️</b> extra life.</p><p>❤️ You have 3 lives.</p>'
    },
    create: function (ctx) {
      var d = ctx.d;
      var sz = ctx.size();
      var W = sz.w, H = sz.h;
      var cv = ctx.canvas(W, H), g = cv.g;
      cv.c.classList.add('sh-canvas');

      var nWaves = ctx.di(2, 5);
      var hasBoss = d >= 0.3;
      var totalWaves = nWaves + (hasBoss ? 1 : 0);
      var wave = -1, waveBanner = 0, between = 1.2;
      var lives = 3, maxLives = 3, lost = 0;
      var ship = { x: W / 2, y: H - 70, inv: 2, shield: 0, gun: 1, fire: 0 };
      var bullets = [], ebullets = [], enemies = [], parts = [], powers = [];
      var t = 0, formX = 0, formY = 0, formAmp = 20;
      var diveRate = ctx.dv(0.25, 1.1), eFire = ctx.dv(0.35, 1.3), eSpeed = ctx.dv(150, 290);
      // pre-rendered nebula background (scrolls slowly)
      var bgc = document.createElement('canvas');
      bgc.width = Math.round(W); bgc.height = Math.round(H);
      (function () {
        var b = bgc.getContext('2d');
        var lg = b.createLinearGradient(0, 0, 0, H);
        lg.addColorStop(0, '#0b0626'); lg.addColorStop(0.6, '#120a35'); lg.addColorStop(1, '#05030f');
        b.fillStyle = lg; b.fillRect(0, 0, W, H);
        var neb = [['124,92,255', 0.35], ['255,79,163', 0.22], ['34,211,238', 0.2], ['255,138,61', 0.12]];
        for (var k = 0; k < 7; k++) {
          var c = neb[k % neb.length], x = Math.random() * W, y = Math.random() * H, r = 80 + Math.random() * W * 0.5;
          var rg = b.createRadialGradient(x, y, 0, x, y, r);
          rg.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ')'); rg.addColorStop(1, 'rgba(' + c[0] + ',0)');
          b.fillStyle = rg; b.fillRect(0, 0, W, H);
        }
        for (var q = 0; q < 160; q++) { b.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.5 + ')'; b.fillRect(Math.random() * W, Math.random() * H, 1, 1); }
      })();
      var shake = 0, trail = [];
      var stars = [];
      for (var i = 0; i < 90; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * 0.8 + 0.2 });

      function hud() { ctx.hud([ctx.hearts(lives, maxLives), '👾 ' + Math.max(1, wave + 1) + '/' + totalWaves]); }
      hud();

      function spawnWave() {
        wave++;
        hud();
        waveBanner = 1.6;
        if (hasBoss && wave === totalWaves - 1) {
          var hp = ctx.di(45, 140);
          enemies.push({ boss: true, x: W / 2, y: -90, hp: hp, max: hp, r: 44, t: 0, fire: 1.5, entering: true });
          return;
        }
        var cols = Math.max(4, Math.min(7, Math.floor((W - 30) / 50)));
        var rows = Math.min(5, 2 + Math.floor(wave * 0.6 + d * 2));
        var gap = Math.min(50, (W - 40) / cols);
        formAmp = Math.max(6, (W - (cols - 1) * gap) / 2 - 26);
        for (var rr = 0; rr < rows; rr++) {
          for (var cc = 0; cc < cols; cc++) {
            var type = 'a';
            if (rr === 0 && d > 0.25) type = 'b';
            else if (Math.random() < ctx.dv(0.1, 0.35)) type = 'c';
            enemies.push({
              type: type, hp: type === 'b' ? (d > 0.6 ? 3 : 2) : 1, r: 16,
              sx: (cc - (cols - 1) / 2) * gap, sy: 60 + rr * 42,
              x: W / 2 + (cc - (cols - 1) / 2) * gap * 2.2, y: -40 - rr * 50,
              entering: true, delay: (rr * cols + cc) * 0.05, diving: false, flash: 0, ph: Math.random() * 6
            });
          }
        }
      }

      function boom(x, y, color, n) {
        parts.push({ x: x, y: y, vx: 0, vy: 0, life: 0.45, color: color, ring: n > 30 ? 90 : 34 });
        for (var k = 0; k < n; k++) {
          var a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 200;
          parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4 + Math.random() * 0.5, color: color });
        }
      }

      function hitPlayer() {
        if (ship.inv > 0) return;
        if (ship.shield > 0) { ship.shield = 0; ship.inv = 1; ctx.sfx.hit(); return; }
        lives--; lost++;
        shake = 0.45;
        ctx.sfx.boom();
        boom(ship.x, ship.y, '#5ce1e6', 40);
        ship.inv = 2.2;
        ship.gun = Math.max(1, ship.gun - 1);
        hud();
        if (lives <= 0) { ship.dead = true; ctx.done({ win: false, msg: ctx.tr('تحطمت مركبتك!', 'Your ship was destroyed!'), delay: 1200 }); }
      }

      // input: relative drag
      var sx0, sy0;
      ctx.drag(cv.c, {
        start: function () { sx0 = ship.x; sy0 = ship.y; },
        move: function (e, dx, dy) {
          ship.x = ctx.clamp(sx0 + dx * 1.25, 18, W - 18);
          ship.y = ctx.clamp(sy0 + dy * 1.1, H * 0.5, H - 30);
        }
      });

      function enemyShoot(e, aimed) {
        var vx = 0, vy = eSpeed;
        if (aimed) {
          var dx = ship.x - e.x, dy = ship.y - e.y, L = Math.hypot(dx, dy) || 1;
          vx = dx / L * eSpeed; vy = dy / L * eSpeed;
        }
        ebullets.push({ x: e.x, y: e.y + 10, vx: vx, vy: vy });
      }

      ctx.loop(function (dt) {
        t += dt;
        // ---- update ----
        stars.forEach(function (s) { s.y += (30 + 120 * s.z) * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } });
        if (ship.inv > 0) ship.inv -= dt;
        if (ship.shield > 0) ship.shield -= dt;
        if (!enemies.length && !ship.dead) {
          if (wave >= totalWaves - 1 && wave >= 0) {
            ship.dead = true;
            ctx.done({ win: true, stars: lost === 0 ? 3 : lost === 1 ? 2 : 1, msg: ctx.tr('دمّرت كل الأسراب! 🚀', 'All fleets destroyed! 🚀'), delay: 900 });
          } else {
            between -= dt;
            if (between <= 0) { spawnWave(); between = 1.4; }
          }
        }
        if (waveBanner > 0) waveBanner -= dt;

        // ship fire
        if (!ship.dead) {
          ship.fire -= dt;
          if (ship.fire <= 0) {
            ship.fire = 0.2;
            bullets.push({ x: ship.x, y: ship.y - 18, vx: 0 });
            if (ship.gun >= 2) { bullets.push({ x: ship.x - 10, y: ship.y - 10, vx: -40 }); bullets.push({ x: ship.x + 10, y: ship.y - 10, vx: 40 }); }
            if (ship.gun >= 3) { bullets.push({ x: ship.x - 14, y: ship.y - 6, vx: -130 }); bullets.push({ x: ship.x + 14, y: ship.y - 6, vx: 130 }); }
            ctx.sfx.shoot();
          }
        }
        bullets.forEach(function (b) { b.y -= 620 * dt; b.x += b.vx * dt; });
        bullets = bullets.filter(function (b) { return b.y > -20 && !b.hit; });
        ebullets.forEach(function (b) { b.x += b.vx * dt; b.y += b.vy * dt; });
        ebullets = ebullets.filter(function (b) { return b.y < H + 20 && b.y > -20 && b.x > -20 && b.x < W + 20 && !b.hit; });

        formX = Math.sin(t * 0.7) * formAmp;
        formY = Math.min(70, formY + dt * ctx.dv(1, 4));

        var dived = false;
        enemies.forEach(function (e) {
          if (e.flash > 0) e.flash -= dt;
          if (e.boss) {
            e.t += dt;
            if (e.entering) { e.y += 60 * dt; if (e.y >= 100) e.entering = false; }
            e.x = W / 2 + Math.sin(e.t * 0.6) * (W / 2 - 60);
            e.fire -= dt;
            if (e.fire <= 0 && !e.entering) {
              e.fire = ctx.dv(1.6, 0.8);
              var n = ctx.di(5, 9);
              for (var k = 0; k < n; k++) {
                var a = Math.PI / 2 + (k - (n - 1) / 2) * 0.22;
                ebullets.push({ x: e.x, y: e.y + 30, vx: Math.cos(a) * eSpeed * 0.8, vy: Math.sin(a) * eSpeed * 0.8 });
              }
              if (d > 0.6) enemyShoot(e, true);
            }
            return;
          }
          var tx = W / 2 + formX + e.sx, ty = formY + e.sy;
          if (e.entering) {
            if (e.delay > 0) { e.delay -= dt; return; }
            var dx = tx - e.x, dy = ty - e.y, L = Math.hypot(dx, dy);
            var st = 340 * dt;
            if (L < st) { e.x = tx; e.y = ty; e.entering = false; }
            else { e.x += dx / L * st; e.y += dy / L * st; }
          } else if (e.diving) {
            e.vy = Math.min(e.vy + 120 * dt, ctx.dv(220, 360));
            e.x += (e.vx + Math.sin(t * 4 + e.ph) * 90) * dt;
            e.y += e.vy * dt;
            if (Math.random() < eFire * 1.2 * dt) enemyShoot(e, true);
            if (e.y > H + 30) { e.y = -30; e.x = tx; e.diving = false; e.entering = true; e.delay = 0; }
          } else {
            e.x = tx; e.y = ty;
            if (e.type === 'c' && Math.random() < eFire * 0.5 * dt) enemyShoot(e, false);
          }
        });
        if (Math.random() < diveRate * dt) {
          var idle = enemies.filter(function (e) { return !e.boss && !e.entering && !e.diving; });
          if (idle.length) {
            var e2 = ctx.pick(idle);
            e2.diving = true; e2.vy = 40; e2.vx = (ship.x - e2.x) * 0.5; dived = true;
          }
        }

        // collisions: bullets -> enemies
        bullets.forEach(function (b) {
          for (var k = 0; k < enemies.length; k++) {
            var e = enemies[k];
            if (e.dead || (e.entering && e.delay > 0)) continue;
            var dx = b.x - e.x, dy = b.y - e.y;
            if (dx * dx + dy * dy < (e.r + 4) * (e.r + 4)) {
              b.hit = true;
              e.hp--; e.flash = 0.08;
              if (e.hp <= 0) {
                e.dead = true;
                ctx.sfx.boom();
                boom(e.x, e.y, e.boss ? '#ffc83d' : e.type === 'b' ? '#b47cff' : e.type === 'c' ? '#ff6b6b' : '#69db7c', e.boss ? 80 : 18);
                var dropP = e.boss ? 0 : 0.07;
                if (Math.random() < dropP) {
                  var kinds = ['gun', 'gun', 'shield'];
                  if (lives < maxLives) kinds.push('life');
                  powers.push({ x: e.x, y: e.y, kind: ctx.pick(kinds) });
                }
              } else ctx.sfx.hit();
              break;
            }
          }
        });
        enemies = enemies.filter(function (e) { return !e.dead; });

        if (!ship.dead) {
          ebullets.forEach(function (b) {
            var dx = b.x - ship.x, dy = b.y - ship.y;
            if (dx * dx + dy * dy < 13 * 13) { b.hit = true; hitPlayer(); }
          });
          enemies.forEach(function (e) {
            var dx = e.x - ship.x, dy = e.y - ship.y;
            if (dx * dx + dy * dy < (e.r + 12) * (e.r + 12)) {
              hitPlayer();
              if (!e.boss && ship.inv > 2) { e.dead = true; boom(e.x, e.y, '#fff', 14); }
            }
          });
          enemies = enemies.filter(function (e) { return !e.dead; });
          powers.forEach(function (p) {
            p.y += 110 * dt;
            if (Math.abs(p.x - ship.x) < 24 && Math.abs(p.y - ship.y) < 24) {
              p.got = true;
              ctx.sfx.coin();
              if (p.kind === 'gun') ship.gun = Math.min(3, ship.gun + 1);
              else if (p.kind === 'shield') ship.shield = 6;
              else { lives = Math.min(maxLives, lives + 1); hud(); }
            }
          });
          powers = powers.filter(function (p) { return !p.got && p.y < H + 20; });
        }
        parts.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt; });
        parts = parts.filter(function (p) { return p.life > 0; });

        // ---- draw ----
        g.drawImage(bgc, 0, 0, W, H);
        g.save();
        if (shake > 0) { shake -= dt; g.translate((Math.random() - 0.5) * 14 * shake, (Math.random() - 0.5) * 14 * shake); }
        stars.forEach(function (s) {
          var tw = 0.55 + 0.45 * Math.sin(t * 3 + s.x);
          g.fillStyle = 'rgba(' + (s.z > 0.7 ? '200,230,255' : '255,255,255') + ',' + (0.25 + s.z * 0.6 * tw) + ')';
          if (s.z > 0.8) { g.fillRect(s.x, s.y - s.z * 3, 1.5, s.z * 6); } else g.fillRect(s.x, s.y, s.z * 2, s.z * 2);
        });
        // engine trail
        if (!ship.dead) trail.push({ x: ship.x + (Math.random() - 0.5) * 6, y: ship.y + 16, life: 0.35 });
        g.globalCompositeOperation = 'lighter';
        trail.forEach(function (p) {
          p.life -= dt; p.y += 160 * dt;
          var k = Math.max(0, p.life / 0.35);
          g.fillStyle = 'rgba(255,' + Math.round(120 + 100 * k) + ',60,' + (0.5 * k) + ')';
          g.beginPath(); g.arc(p.x, p.y, 2 + 5 * k, 0, Math.PI * 2); g.fill();
        });
        trail = trail.filter(function (p) { return p.life > 0; });
        g.globalCompositeOperation = 'source-over';

        powers.forEach(function (p) {
          g.save(); g.translate(p.x, p.y);
          var pc = p.kind === 'gun' ? '255,200,61' : p.kind === 'shield' ? '77,171,247' : '255,107,107';
          var pg = g.createRadialGradient(0, 0, 4, 0, 0, 24);
          pg.addColorStop(0, 'rgba(' + pc + ',.7)'); pg.addColorStop(1, 'rgba(' + pc + ',0)');
          g.fillStyle = pg; g.beginPath(); g.arc(0, 0, 24, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(' + pc + ',1)'; g.strokeStyle = '#fff'; g.lineWidth = 2;
          g.beginPath(); g.arc(0, 0, 13, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = '#000';
          g.font = '15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(p.kind === 'gun' ? '⚡' : p.kind === 'shield' ? '🛡️' : '❤️', 0, 1);
          g.restore();
        });

        enemies.forEach(function (e) { if (e.entering && e.delay > 0) return; drawEnemy(e); });

        g.globalCompositeOperation = 'lighter';
        bullets.forEach(function (b) {
          g.fillStyle = 'rgba(255,200,80,.35)';
          g.beginPath(); g.ellipse(b.x, b.y - 2, 5, 12, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#fff3b0';
          g.fillRect(b.x - 1.5, b.y - 9, 3, 14);
        });
        ebullets.forEach(function (b) {
          g.fillStyle = 'rgba(255,60,110,.35)';
          g.beginPath(); g.arc(b.x, b.y, 9, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ff4d8d';
          g.beginPath(); g.arc(b.x, b.y, 4.5, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(b.x, b.y, 2, 0, Math.PI * 2); g.fill();
        });
        g.globalCompositeOperation = 'source-over';

        if (!ship.dead && !(ship.inv > 0 && Math.floor(t * 12) % 2)) drawShip();

        g.globalCompositeOperation = 'lighter';
        parts.forEach(function (p) {
          var k = Math.max(0, Math.min(1, p.life * 1.6));
          g.globalAlpha = k;
          g.fillStyle = p.color;
          g.beginPath(); g.arc(p.x, p.y, (p.big ? 4 : 2.5) * (0.5 + k), 0, Math.PI * 2); g.fill();
          if (p.ring) { g.strokeStyle = p.color; g.lineWidth = 3 * k; g.beginPath(); g.arc(p.x, p.y, (1 - k) * p.ring + 4, 0, Math.PI * 2); g.stroke(); }
        });
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        g.restore();

        if (waveBanner > 0) {
          g.globalAlpha = Math.min(1, waveBanner);
          var bg2 = g.createLinearGradient(W / 2 - 120, 0, W / 2 + 120, 0);
          bg2.addColorStop(0, '#ffe17a'); bg2.addColorStop(0.5, '#ff8a3d'); bg2.addColorStop(1, '#ff4fa3');
          g.fillStyle = bg2;
          g.font = '800 36px Baloo, sans-serif';
          g.shadowColor = 'rgba(255,100,120,.8)'; g.shadowBlur = 18;
          g.textAlign = 'center';
          var boss = hasBoss && wave === totalWaves - 1;
          g.fillText(boss ? ctx.tr('⚠️ السفينة الأم!', '⚠️ Mothership!') : ctx.tr('السرب ', 'Wave ') + (wave + 1), W / 2, H * 0.42);
          g.shadowBlur = 0;
          g.globalAlpha = 1;
        }
      });

      function drawShip() {
        g.save();
        g.translate(ship.x, ship.y);
        // flame
        g.fillStyle = Math.floor(t * 20) % 2 ? '#ff9f43' : '#ffd43b';
        g.beginPath(); g.moveTo(-6, 14); g.lineTo(0, 24 + Math.random() * 6); g.lineTo(6, 14); g.fill();
        // wings
        var wg = g.createLinearGradient(0, -6, 0, 16);
        wg.addColorStop(0, '#7c5cff'); wg.addColorStop(1, '#22d3ee');
        g.fillStyle = wg;
        g.beginPath(); g.moveTo(0, -6); g.lineTo(-20, 14); g.lineTo(-8, 12); g.lineTo(0, 16); g.lineTo(8, 12); g.lineTo(20, 14); g.closePath(); g.fill();
        // body
        var sg = g.createLinearGradient(-7, 0, 7, 0);
        sg.addColorStop(0, '#9fb4ff'); sg.addColorStop(0.5, '#ffffff'); sg.addColorStop(1, '#8aa0ee');
        g.fillStyle = sg;
        g.beginPath(); g.moveTo(0, -20); g.lineTo(7, 4); g.lineTo(5, 14); g.lineTo(-5, 14); g.lineTo(-7, 4); g.closePath(); g.fill();
        g.fillStyle = '#5ce1e6';
        g.beginPath(); g.ellipse(0, -4, 3, 6, 0, 0, Math.PI * 2); g.fill();
        if (ship.shield > 0) {
          g.strokeStyle = 'rgba(77,171,247,' + (0.5 + 0.3 * Math.sin(t * 10)) + ')';
          g.lineWidth = 3;
          g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.stroke();
        }
        g.restore();
      }

      function drawEnemy(e) {
        g.save();
        g.translate(e.x, e.y);
        var fl = e.flash > 0;
        var gc = e.boss ? '151,117,250' : e.type === 'a' ? '105,219,124' : e.type === 'b' ? '180,124,255' : '255,107,107';
        var gr = e.boss ? 90 : 30;
        g.globalCompositeOperation = 'lighter';
        var gg = g.createRadialGradient(0, 0, 2, 0, 0, gr);
        gg.addColorStop(0, 'rgba(' + gc + ',.38)'); gg.addColorStop(1, 'rgba(' + gc + ',0)');
        g.fillStyle = gg; g.beginPath(); g.arc(0, 0, gr, 0, Math.PI * 2); g.fill();
        g.globalCompositeOperation = 'source-over';
        function rg(c1, c2, r) { var q = g.createRadialGradient(-r * 0.3, -r * 0.4, 1, 0, 0, r); q.addColorStop(0, c1); q.addColorStop(1, c2); return q; }
        if (e.boss) {
          g.fillStyle = fl ? '#fff' : rg('#b197fc', '#3b1f8f', 50);
          g.beginPath(); g.ellipse(0, 0, 50, 22, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = fl ? '#fff' : '#9775fa';
          g.beginPath(); g.ellipse(0, -10, 24, 18, 0, Math.PI, 0); g.fill();
          g.fillStyle = '#ffc83d';
          for (var k = -2; k <= 2; k++) { g.beginPath(); g.arc(k * 18, 6, 4, 0, Math.PI * 2); g.fill(); }
          g.fillStyle = '#ff4d6d';
          g.fillRect(-30, 20, 8, 10); g.fillRect(22, 20, 8, 10);
          g.restore();
          // hp bar
          g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(20, 10, W - 40, 8);
          g.fillStyle = '#ff6b6b'; g.fillRect(20, 10, (W - 40) * e.hp / e.max, 8);
          return;
        }
        var wob = Math.sin(t * 6 + e.ph) * 3;
        if (e.type === 'a') {
          g.fillStyle = fl ? '#fff' : rg('#d3f9d8', '#2f9e44', 13);
          g.beginPath(); g.ellipse(0, 0, 11, 9, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = fl ? '#fff' : '#2b8a3e';
          g.beginPath(); g.moveTo(-10, -2); g.lineTo(-18, -8 + wob); g.lineTo(-16, 6); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(10, -2); g.lineTo(18, -8 + wob); g.lineTo(16, 6); g.closePath(); g.fill();
          g.strokeStyle = '#69db7c'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(-4, -8); g.lineTo(-7, -14); g.moveTo(4, -8); g.lineTo(7, -14); g.stroke();
        } else if (e.type === 'b') {
          g.fillStyle = fl ? '#fff' : rg('#e5dbff', '#6741d9', 16);
          g.beginPath();
          for (var k2 = 0; k2 < 6; k2++) { var a = k2 * Math.PI / 3 + Math.PI / 6; g.lineTo(Math.cos(a) * 15, Math.sin(a) * 13); }
          g.closePath(); g.fill();
          g.fillStyle = fl ? '#fff' : '#5f3dc4';
          g.fillRect(-7, -4, 14, 8);
          if (e.hp > 1) { g.strokeStyle = '#e5dbff'; g.lineWidth = 2; g.stroke(); }
        } else {
          g.fillStyle = fl ? '#fff' : rg('#ffe3e3', '#e03131', 17);
          g.beginPath(); g.ellipse(0, 3, 17, 7, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = fl ? '#fff' : '#ffc9c9';
          g.beginPath(); g.ellipse(0, -1, 8, 8, 0, Math.PI, 0); g.fill();
          g.fillStyle = '#ffe066';
          g.fillRect(-12, 3, 3, 3); g.fillRect(-1.5, 5, 3, 3); g.fillRect(9, 3, 3, 3);
        }
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(-4, 0, 2.2, 0, Math.PI * 2); g.arc(4, 0, 2.2, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    }
  });
})();
