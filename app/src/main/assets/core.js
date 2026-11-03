// Core: storage, sounds, screens, random level sequence and the stage runner.
// Every stage lives in stages/*.js and registers itself with App.register({...}).
(function (global) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var STORE = 'randomlevels.v1';

  // ---------------- storage ----------------
  function loadStore() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE));
      if (s && s.level) {
        s.stars = s.stars || {};
        s.types = s.types || {};
        s.bag = s.bag || [];
        if (s.sound === undefined) s.sound = true;
        if (!s.lang) s.lang = 'ar';
        return s;
      }
    } catch (e) { /* ignore */ }
    return { level: 1, stars: {}, types: {}, bag: [], sound: true, lang: 'ar' };
  }
  var store = loadStore();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) { /* ignore */ } }

  function tr(ar, en) { return store.lang === 'en' ? en : ar; }
  function T(o) { return o == null ? '' : typeof o === 'string' ? o : (store.lang === 'en' ? o.en : o.ar); }

  // ---------------- helpers ----------------
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randi(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  // ---------------- sounds ----------------
  var actx = null, noiseBuf = null;
  function ac() {
    if (!store.sound) return null;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { return null; }
    return actx;
  }
  function tone(freqs, dur, type, vol, gap) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime;
    freqs.forEach(function (f, i) {
      var o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine';
      o.frequency.value = f;
      var st = t0 + i * (gap || dur * 0.8);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(vol || 0.18, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
      o.connect(g); g.connect(a.destination);
      o.start(st); o.stop(st + dur + 0.02);
    });
  }
  function noise(dur, vol, freq) {
    var a = ac(); if (!a) return;
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate * 0.6, a.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    s.buffer = noiseBuf;
    f.type = 'lowpass'; f.frequency.value = freq || 900;
    var t0 = a.currentTime;
    g.gain.setValueAtTime(vol || 0.3, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(a.destination);
    s.start(t0); s.stop(t0 + dur);
  }
  var NOTES = [262, 330, 392, 523, 440, 294, 349, 494, 587];
  var lastShot = 0;
  var SFX = {
    click: function () { tone([520], 0.04, 'sine', 0.12); },
    good: function () { tone([660, 880], 0.07, 'triangle'); },
    bad: function () { tone([220, 150], 0.16, 'square', 0.1); },
    pop: function () { tone([700 + Math.random() * 300], 0.05, 'triangle', 0.14); },
    flip: function () { tone([440], 0.04, 'triangle', 0.1); },
    coin: function () { tone([988, 1319], 0.08, 'square', 0.07, 0.06); },
    win: function () { tone([523, 659, 784, 1046, 1318], 0.12, 'triangle'); },
    lose: function () { tone([392, 330, 262], 0.2, 'sawtooth', 0.12); },
    note: function (i) { tone([NOTES[i % NOTES.length]], 0.3, 'triangle', 0.2); },
    shoot: function () {
      var now = Date.now(); if (now - lastShot < 70) return; lastShot = now;
      tone([1200, 800], 0.03, 'square', 0.035, 0.02);
    },
    boom: function () { noise(0.35, 0.35, 700); },
    hit: function () { noise(0.12, 0.2, 2000); },
    scratch: function () { noise(0.05, 0.05, 3000); }
  };

  // ---------------- stages registry ----------------
  var stageList = [], stageMap = {};
  function register(def) { stageList.push(def); stageMap[def.id] = def; }

  // level -> stage type: a shuffled "bag" so every type shows up regularly,
  // never the same type twice in a row.
  function fillTypes(upto) {
    var ids = stageList.map(function (s) { return s.id; });
    var bag = (store.bag || []).filter(function (id) { return stageMap[id]; });
    for (var L = 1; L <= upto; L++) {
      if (store.types[L] && stageMap[store.types[L]]) continue;
      if (!bag.length) bag = shuffle(ids.slice());
      var prev = store.types[L - 1];
      if (bag[0] === prev && bag.length > 1) {
        var j = randi(1, bag.length - 1), t = bag[0]; bag[0] = bag[j]; bag[j] = t;
      }
      store.types[L] = bag.shift();
    }
    store.bag = bag;
    save();
  }
  function typeFor(level) {
    if (!store.types[level] || !stageMap[store.types[level]]) fillTypes(level + 20);
    return store.types[level];
  }
  // 0 at level 1, grows smoothly towards 1
  function difficulty(level) { return clamp(1 - Math.exp(-(level - 1) / 28), 0, 1); }
  function diffLabel(d) {
    if (d < 0.2) return tr('سهل', 'Easy');
    if (d < 0.45) return tr('متوسط', 'Medium');
    if (d < 0.7) return tr('صعب', 'Hard');
    return tr('خبير', 'Expert');
  }

  // ---------------- screens ----------------
  var curScreen = 'home';
  function show(id) {
    curScreen = id;
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === id); });
    if (id === 'home') renderHome();
    if (id === 'map') renderMap();
    if (id === 'types') renderTypes();
  }

  var toastTimer = null;
  function toast(msg, ms) {
    var t = $('toast');
    t.innerHTML = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 1800);
  }

  function starsHTML(n) {
    var s = '';
    for (var i = 0; i < 3; i++) s += i < n ? '⭐' : '<span class="off">⭐</span>';
    return s;
  }

  // ---------------- modal ----------------
  var modalCancel = null;
  function showModal(o) {
    $('mEmoji').textContent = o.emoji || '';
    $('mTitle').textContent = o.title || '';
    $('mStars').innerHTML = o.stars != null ? starsHTML(o.stars) : '';
    $('mText').innerHTML = o.html || '';
    var box = $('mBtns');
    box.innerHTML = '';
    (o.buttons || []).forEach(function (bt) {
      var b = document.createElement('button');
      b.className = 'btn' + (bt.primary ? ' primary' : '');
      b.innerHTML = bt.label;
      b.onclick = function () { SFX.click(); closeModal(); bt.fn(); };
      box.appendChild(b);
    });
    modalCancel = o.cancel || null;
    $('modal').classList.add('show');
  }
  function closeModal() { $('modal').classList.remove('show'); modalCancel = null; }
  function modalOpen() { return $('modal').classList.contains('show'); }

  // ---------------- home / map / types ----------------
  function renderHome() {
    document.documentElement.lang = store.lang;
    document.documentElement.dir = store.lang === 'ar' ? 'rtl' : 'ltr';
    $('appTitle').textContent = tr('مراحل عشوائية', 'Random Levels');
    $('appTag').textContent = tr('كل مرحلة لعبة مختلفة… والصعوبة تزداد!', 'Every level is a different game… and it gets harder!');
    $('homeLevel').innerHTML = tr('المرحلة', 'Level') + ' <b>' + store.level + '</b> · ' + totalStars() + ' ⭐';
    $('btnPlay').textContent = '▶ ' + tr('العب', 'Play');
    $('btnMap').textContent = '🗺️ ' + tr('خريطة المراحل', 'Level map');
    $('btnTypes').textContent = '🎲 ' + tr('أنواع المراحل (تدريب)', 'Stage types (practice)');
    $('btnSound').textContent = store.sound ? '🔊 ' + tr('الصوت: يعمل', 'Sound: on') : '🔇 ' + tr('الصوت: مغلق', 'Sound: off');
    $('btnLang').textContent = '🌐 ' + (store.lang === 'ar' ? 'English' : 'العربية');
    $('mapTitle').textContent = tr('خريطة المراحل', 'Level map');
    $('typesTitle').textContent = tr('أنواع المراحل', 'Stage types');
    var icons = $('logoIcons');
    icons.innerHTML = '';
    stageList.forEach(function (s, i) {
      var sp = document.createElement('span');
      sp.textContent = s.icon;
      sp.style.animationDelay = (i * 0.05) + 's';
      icons.appendChild(sp);
    });
  }
  function totalStars() {
    var n = 0;
    for (var k in store.stars) n += store.stars[k];
    return n;
  }

  function renderMap() {
    var g = $('mapGrid');
    g.innerHTML = '';
    var max = Math.max(store.level + 15, 30);
    fillTypes(max);
    var cur = null;
    for (var L = 1; L <= max; L++) {
      var b = document.createElement('button');
      var locked = L > store.level;
      b.className = 'lv' + (locked ? ' locked' : '') + (L === store.level ? ' current' : '');
      var st = store.stars[L] || 0;
      var icon = locked ? '❔' : stageMap[store.types[L]].icon;
      b.innerHTML = '<span class="ic">' + icon + '</span><b>' + L + '</b><small>' + (st ? '⭐'.repeat(st) : '') + '</small>';
      (function (lv, lk) {
        b.onclick = function () {
          SFX.click();
          if (lk) { toast('🔒 ' + tr('أكمل المراحل السابقة أولاً', 'Finish the previous levels first')); return; }
          startLevel(lv);
        };
      })(L, locked);
      g.appendChild(b);
      if (L === store.level) cur = b;
    }
    if (cur) setTimeout(function () { cur.scrollIntoView({ block: 'center' }); }, 30);
  }

  function renderTypes() {
    var box = $('typesList');
    box.innerHTML = '';
    stageList.forEach(function (s) {
      var row = document.createElement('div');
      row.className = 'type-row';
      row.innerHTML = '<span class="ic">' + s.icon + '</span><div class="tx"><b>' + T(s.name) + '</b><small>' + T(s.short) + '</small></div>';
      var b = document.createElement('button');
      b.className = 'btn small';
      b.textContent = tr('جرّب', 'Try');
      b.onclick = function () { SFX.click(); startLevel(store.level, { practice: s.id }); };
      row.appendChild(b);
      box.appendChild(row);
    });
  }

  // ---------------- the stage runner ----------------
  var run = null;      // {level, type, d, practice, fails}
  var inst = null;     // running stage context
  var paused = false;
  var frames = [], loopOn = false, lastT = 0;

  function frame(t) {
    if (!frames.length) { loopOn = false; return; }
    var dt = Math.min(0.05, (t - lastT) / 1000 || 0);
    lastT = t;
    if (!paused) {
      var fs = frames.slice();
      for (var i = 0; i < fs.length; i++) fs[i](dt);
    }
    requestAnimationFrame(frame);
  }
  function ensureLoop() {
    if (loopOn) return;
    loopOn = true;
    requestAnimationFrame(function (t) { lastT = t; requestAnimationFrame(frame); });
  }

  function startLevel(level, opts) {
    opts = opts || {};
    var type = opts.practice || typeFor(level);
    var same = run && run.level === level && run.type === type && !!run.practice === !!opts.practice;
    run = { level: level, type: type, d: difficulty(level), practice: opts.practice || null, fails: same ? run.fails : 0 };
    var def = stageMap[type];
    destroyStage();
    show('game');
    $('lvTag').textContent = opts.practice ? '🎯' : level;
    $('stName').textContent = def.icon + ' ' + T(def.name);
    $('hud').innerHTML = '';
    $('stage').innerHTML = '<div class="stage-intro">' + def.icon + '</div>';
    if (opts.skipIntro) { mount(); return; }
    showModal({
      emoji: def.icon,
      title: T(def.name),
      html: '<div class="chips"><span class="chip">' + (opts.practice ? '🎯 ' + tr('تدريب', 'Practice') : '🎲 ' + tr('المرحلة', 'Level') + ' ' + level) +
        '</span><span class="chip d">' + diffLabel(run.d) + '</span></div><div class="help">' + T(def.help) + '</div>',
      buttons: [
        { label: '▶ ' + tr('ابدأ', 'Start'), primary: true, fn: mount },
        { label: '🗺️ ' + tr('الخريطة', 'Map'), fn: function () { show(run.practice ? 'types' : 'map'); } }
      ],
      cancel: function () { closeModal(); show(run.practice ? 'types' : 'map'); }
    });
  }

  function mount() {
    destroyStage();
    paused = false;
    var stageEl = $('stage');
    stageEl.innerHTML = '';
    stageEl.className = 'stage st-' + run.type;
    $('hud').innerHTML = '';
    var def = stageMap[run.type];
    var c = makeCtx(run, stageEl);
    inst = c;
    try { c.api = def.create(c) || {}; } catch (e) { console.error(e); toast('⚠️ ' + e.message, 4000); }
  }

  function destroyStage() {
    if (!inst) return;
    var c = inst;
    inst = null;
    c._kill();
    try { if (c.api && c.api.destroy) c.api.destroy(); } catch (e) { console.error(e); }
  }

  function makeCtx(r, stageEl) {
    var alive = true, finished = false, cleanups = [], myFrames = [];
    var ctx = {
      el: stageEl,
      d: r.d,
      level: r.level,
      tr: tr, T: T, sfx: SFX, toast: toast,
      shuffle: shuffle, rand: rand, randi: randi, pick: pick, clamp: clamp,
      // value that grows with difficulty: dv(easy, hard)
      dv: function (a, b) { return a + (b - a) * r.d; },
      di: function (a, b) { return Math.round(a + (b - a) * r.d); },
      alive: function () { return alive && !finished; },
      isPaused: function () { return paused; },
      hud: function (items) {
        if (!alive) return;
        $('hud').innerHTML = (Array.isArray(items) ? items : [items]).map(function (x) { return '<span class="hi">' + x + '</span>'; }).join('');
      },
      hearts: function (n, max) {
        var s = '';
        for (var i = 0; i < max; i++) s += i < n ? '❤️' : '<span class="off">🤍</span>';
        return '<span class="hearts">' + s + '</span>';
      },
      starsBy: function (mistakes, a, b) { return mistakes <= a ? 3 : mistakes <= b ? 2 : 1; },
      on: function (t, ev, fn, o) {
        t.addEventListener(ev, fn, o);
        cleanups.push(function () { t.removeEventListener(ev, fn, o); });
      },
      timeout: function (fn, ms) {
        var id = setTimeout(function () { if (alive) fn(); }, ms);
        cleanups.push(function () { clearTimeout(id); });
        return id;
      },
      wait: function (ms) { return new Promise(function (res) { ctx.timeout(res, ms); }); },
      loop: function (fn) {
        if (!alive) return fn;
        myFrames.push(fn);
        frames.push(fn);
        ensureLoop();
        return fn;
      },
      loopAdd: function (fn) { return ctx.loop(fn); },
      loopRemove: function (fn) {
        var i = frames.indexOf(fn); if (i >= 0) frames.splice(i, 1);
        i = myFrames.indexOf(fn); if (i >= 0) myFrames.splice(i, 1);
      },
      size: function () { return { w: stageEl.clientWidth, h: stageEl.clientHeight }; },
      div: function (cls, parent, html) {
        var e = document.createElement('div');
        if (cls) e.className = cls;
        if (html != null) e.innerHTML = html;
        (parent || stageEl).appendChild(e);
        return e;
      },
      canvas: function (w, h, parent) {
        var c = document.createElement('canvas');
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
        c.style.width = w + 'px'; c.style.height = h + 'px';
        var g = c.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (parent !== false) (parent || stageEl).appendChild(c);
        return { c: c, g: g, w: w, h: h, dpr: dpr };
      },
      // pointer drag helper: h.start(e) -> false to ignore, h.move(e, dx, dy, moved), h.end(e, dx, dy, moved)
      drag: function (el, h) {
        el.style.touchAction = 'none';
        ctx.on(el, 'pointerdown', function (e) {
          if (!ctx.alive() || paused) return;
          if (e.button > 0) return;
          if (h.start && h.start(e) === false) return;
          e.preventDefault();
          var id = e.pointerId, sx = e.clientX, sy = e.clientY, moved = false;
          try { el.setPointerCapture(id); } catch (_) { /* ignore */ }
          function mv(ev) {
            if (ev.pointerId !== id) return;
            var dx = ev.clientX - sx, dy = ev.clientY - sy;
            if (!moved && dx * dx + dy * dy > 36) moved = true;
            if (h.move && ctx.alive()) h.move(ev, dx, dy, moved);
          }
          function up(ev) {
            if (ev.pointerId !== id) return;
            el.removeEventListener('pointermove', mv);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
            if (h.end && ctx.alive()) h.end(ev, ev.clientX - sx, ev.clientY - sy, moved);
          }
          el.addEventListener('pointermove', mv);
          el.addEventListener('pointerup', up);
          el.addEventListener('pointercancel', up);
        });
      },
      // answer boxes + on-screen keyboard ('alpha' or 'digits'). onSubmit(str) -> true if correct
      answerPad: function (parent, len, mode, onSubmit) {
        var box = ctx.div('answer-pad', parent);
        var boxes = ctx.div('code-boxes', box);
        var val = '';
        var spans = [];
        for (var i = 0; i < len; i++) spans.push(ctx.div('', boxes));
        if (len > 9) boxes.classList.add('many');
        function render() {
          spans.forEach(function (s, i) { s.textContent = val[i] || ''; s.className = i === val.length ? 'cur' : ''; });
        }
        render();
        var rows = mode === 'digits' ? ['1234567890', '<>'] : ['QWERTYUIOP', 'ASDFGHJKL', '<ZXCVBNM>'];
        var kb = ctx.div('kbd ' + mode, box);
        var locked = false;
        rows.forEach(function (row) {
          var rr = ctx.div('kbd-row', kb);
          Array.from(row).forEach(function (ch) {
            var b = document.createElement('button');
            if (ch === '<') { b.textContent = '⌫'; b.className = 'wide del'; }
            else if (ch === '>') { b.textContent = '✔'; b.className = 'wide ok'; }
            else b.textContent = ch;
            ctx.on(b, 'click', function () {
              if (locked || !ctx.alive() || paused) return;
              ctx.sfx.click();
              if (ch === '<') val = val.slice(0, -1);
              else if (ch === '>') {
                if (val.length < len) { boxes.classList.remove('wrong'); void boxes.offsetWidth; boxes.classList.add('wrong'); return; }
                var okv = onSubmit(val);
                if (okv) { boxes.classList.add('right'); locked = true; }
                else {
                  boxes.classList.remove('wrong'); void boxes.offsetWidth; boxes.classList.add('wrong');
                  val = '';
                }
              } else if (val.length < len) val += ch;
              render();
            });
            rr.appendChild(b);
          });
        });
        return { el: box, clear: function () { val = ''; render(); } };
      },
      // finish the stage: {win, stars, msg}
      done: function (res) {
        if (!alive || finished) return;
        finished = true;
        myFrames.forEach(function (f) { var i = frames.indexOf(f); if (i >= 0) frames.splice(i, 1); });
        setTimeout(function () { if (inst === ctx) result(res); }, res.delay != null ? res.delay : 800);
      },
      _kill: function () {
        alive = false;
        myFrames.forEach(function (f) { var i = frames.indexOf(f); if (i >= 0) frames.splice(i, 1); });
        cleanups.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
        cleanups = [];
      }
    };
    return ctx;
  }

  function result(res) {
    var r = run;
    if (res.win) {
      SFX.win();
      var stars = clamp(res.stars || 1, 1, 3);
      var btns = [];
      if (!r.practice) {
        store.stars[r.level] = Math.max(store.stars[r.level] || 0, stars);
        if (r.level >= store.level) store.level = r.level + 1;
        save();
        btns.push({ label: '▶ ' + tr('المرحلة التالية', 'Next level'), primary: true, fn: function () { startLevel(r.level + 1); } });
        btns.push({ label: '🔁 ' + tr('أعد المرحلة', 'Replay'), fn: function () { startLevel(r.level, { skipIntro: true }); } });
        btns.push({ label: '🗺️ ' + tr('الخريطة', 'Map'), fn: function () { show('map'); } });
      } else {
        btns.push({ label: '🔁 ' + tr('مرة أخرى', 'Again'), primary: true, fn: function () { startLevel(r.level, { practice: r.practice, skipIntro: true }); } });
        btns.push({ label: '🎲 ' + tr('أنواع المراحل', 'Stage types'), fn: function () { show('types'); } });
      }
      showModal({
        emoji: pick(['🏆', '🎉', '🥳', '🌟']),
        title: tr('أحسنت!', 'Well done!'),
        stars: stars,
        html: res.msg || '',
        buttons: btns,
        cancel: function () { closeModal(); show(r.practice ? 'types' : 'map'); }
      });
    } else {
      SFX.lose();
      r.fails++;
      var b2 = [{ label: '🔁 ' + tr('حاول مجدداً', 'Try again'), primary: true, fn: function () { startLevel(r.level, { practice: r.practice, skipIntro: true }); } }];
      if (!r.practice && r.fails >= 3 && r.level === store.level) {
        b2.push({
          label: '⏭️ ' + tr('تخطَّ هذه المرحلة', 'Skip this level'),
          fn: function () { store.stars[r.level] = store.stars[r.level] || 0; store.level = r.level + 1; save(); startLevel(r.level + 1); }
        });
      }
      b2.push({ label: '🗺️ ' + tr('الخريطة', 'Map'), fn: function () { show(r.practice ? 'types' : 'map'); } });
      showModal({
        emoji: pick(['😵', '💥', '😢']),
        title: tr('لم تنجح هذه المرة', 'Not this time'),
        html: (res.msg || '') + (r.fails >= 2 ? '<div class="small-note">' + tr('كل محاولة تعطيك لغزاً جديداً', 'Every try gives you a new puzzle') + '</div>' : ''),
        buttons: b2,
        cancel: function () { closeModal(); show(r.practice ? 'types' : 'map'); }
      });
    }
  }

  function openMenu() {
    if (!inst) return;
    paused = true;
    showModal({
      emoji: '⏸️',
      title: tr('إيقاف مؤقت', 'Paused'),
      buttons: [
        { label: '▶ ' + tr('تابع', 'Resume'), primary: true, fn: function () { paused = false; } },
        { label: '🔁 ' + tr('لغز جديد', 'New puzzle'), fn: function () { startLevel(run.level, { practice: run.practice, skipIntro: true }); } },
        { label: '🗺️ ' + tr('الخريطة', 'Map'), fn: function () { destroyStage(); show(run.practice ? 'types' : 'map'); } },
        { label: '🏠 ' + tr('الرئيسية', 'Home'), fn: function () { destroyStage(); show('home'); } }
      ],
      cancel: function () { closeModal(); paused = false; }
    });
  }
  function openHelp() {
    if (!run) return;
    var def = stageMap[run.type];
    paused = true;
    showModal({
      emoji: def.icon,
      title: T(def.name),
      html: '<div class="help">' + T(def.help) + '</div>',
      buttons: [{ label: '👍 ' + tr('فهمت', 'Got it'), primary: true, fn: function () { paused = false; } }],
      cancel: function () { closeModal(); paused = false; }
    });
  }

  // Android back button (called from MainActivity)
  global.androidBack = function () {
    if (modalOpen()) {
      if (modalCancel) modalCancel(); else closeModal();
      return true;
    }
    if (curScreen === 'game') { if (inst) openMenu(); else show('map'); return true; }
    if (curScreen !== 'home') { show('home'); return true; }
    return false;
  };

  function boot() {
    $('btnPlay').onclick = function () { SFX.click(); startLevel(store.level); };
    $('btnMap').onclick = function () { SFX.click(); show('map'); };
    $('btnTypes').onclick = function () { SFX.click(); show('types'); };
    $('btnSound').onclick = function () { store.sound = !store.sound; save(); renderHome(); SFX.click(); };
    $('btnLang').onclick = function () { store.lang = store.lang === 'ar' ? 'en' : 'ar'; save(); SFX.click(); renderHome(); };
    $('btnMenu').onclick = function () { SFX.click(); openMenu(); };
    $('btnHelp').onclick = function () { SFX.click(); openHelp(); };
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.onclick = function () { SFX.click(); show('home'); };
    });
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // debug / testing: index.html?stage=arrows&d=0.5
    var q = {};
    location.search.replace(/^\?/, '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[p[0]] = decodeURIComponent(p[1] || ''); });
    if (q.lang) store.lang = q.lang;
    show('home');
    if (q.stage && stageMap[q.stage]) {
      run = { level: 1, type: q.stage, d: q.d ? parseFloat(q.d) : 0, practice: q.stage, fails: 0 };
      show('game');
      $('lvTag').textContent = '🎯';
      $('stName').textContent = stageMap[q.stage].icon + ' ' + T(stageMap[q.stage].name);
      mount();
    }
  }

  global.App = {
    register: register, boot: boot, store: store, tr: tr, T: T, SFX: SFX,
    stages: stageList, difficulty: difficulty,
    _ctx: function () { return inst; }
  };
})(this);
