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
    if (id !== 'game') setTheme(null);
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
    for (var i = 0; i < 3; i++) s += '<span' + (i < n ? '' : ' class="off"') + '>⭐</span>';
    return s;
  }

  // colours used for each stage type (map nodes, cards, headers)
  var THEME = {
    arrows: ['#ff5f6d', '#ffb347'], layers: ['#f7971e', '#ffd200'], scratch: ['#b7834f', '#e8b67a'],
    match3: ['#ff4fa3', '#ffb86b'], shooter: ['#3b82f6', '#22d3ee'], crossword: ['#10b981', '#6ee7b7'],
    tiles: ['#f857a6', '#ff9a5a'], memory: ['#8b5cf6', '#e0a3ff'], simon: ['#ec4899', '#a855f7'],
    lights: ['#f59e0b', '#fde047'], pipes: ['#0ea5e9', '#6366f1'], breakout: ['#f97316', '#ef4444'],
    oddone: ['#14b8a6', '#84cc16']
  };
  function theme(id) { return THEME[id] || ['#7c5cff', '#22d3ee']; }
  function setTheme(id) {
    var t = theme(id);
    document.documentElement.style.setProperty('--t1', t[0]);
    document.documentElement.style.setProperty('--t2', t[1]);
  }

  // ---------------- modal ----------------
  var modalCancel = null;
  function showModal(o) {
    $('mEmoji').textContent = o.emoji || '';
    $('mTitle').textContent = o.title || '';
    $('mStars').innerHTML = o.stars != null ? starsHTML(o.stars) : '';
    $('mText').innerHTML = o.html || '';
    var card = document.querySelector('#modal .card');
    card.className = 'card' + (o.emoji ? '' : ' no-emoji') + (o.cls ? ' ' + o.cls : '');
    void card.offsetWidth;
    var box = $('mBtns');
    box.innerHTML = '';
    (o.buttons || []).forEach(function (bt) {
      var b = document.createElement('button');
      b.className = 'btn' + (bt.primary ? ' primary shine' : '');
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
    setTheme(null);
    $('appTitle').textContent = tr('مراحل عشوائية', 'Random Levels');
    $('appTag').textContent = tr('كل مرحلة لعبة مختلفة… والصعوبة تزداد!', 'Every level is a different game… and it gets harder!');
    $('lcLevel').innerHTML = tr('المرحلة', 'Level') + ' <em>' + store.level + '</em>';
    $('lcStars').textContent = '⭐ ' + totalStars();
    var inTen = (store.level - 1) % 10, next = store.level - inTen + 9;
    $('lcProg').style.width = (inTen / 10 * 100) + '%';
    $('lcNext').textContent = '🏆 ' + tr('الكأس التالية في المرحلة ', 'Next trophy at level ') + (next + 1);
    $('btnPlay').textContent = '▶  ' + tr('العب', 'Play');
    $('btnMap').innerHTML = '<span class="ic">🗺️</span>' + tr('خريطة المراحل', 'Level map');
    $('btnTypes').innerHTML = '<span class="ic">🎮</span>' + tr('تدريب على الأنواع', 'Practice stages');
    $('btnSound').textContent = store.sound ? '🔊 ' + tr('الصوت: يعمل', 'Sound: on') : '🔇 ' + tr('الصوت: مغلق', 'Sound: off');
    $('btnLang').textContent = '🌐 ' + (store.lang === 'ar' ? 'English' : 'العربية');
    $('mapTitle').textContent = tr('خريطة المراحل', 'Level map');
    $('typesTitle').textContent = tr('أنواع المراحل', 'Stage types');
    var orbit = $('orbit');
    if (!orbit.childNodes.length) {
      var R = 100;
      stageList.forEach(function (s, i) {
        var a = i / stageList.length * Math.PI * 2;
        var sp = document.createElement('span');
        sp.style.transform = 'translate(' + (Math.sin(a) * R).toFixed(1) + 'px,' + (-Math.cos(a) * R).toFixed(1) + 'px)';
        sp.innerHTML = '<b>' + s.icon + '</b>';
        orbit.appendChild(sp);
      });
    }
    var small = window.innerHeight <= 700;
    Array.prototype.forEach.call(orbit.childNodes, function (sp, i) {
      var a = i / stageList.length * Math.PI * 2, R = small ? 78 : 100;
      sp.style.transform = 'translate(' + (Math.sin(a) * R).toFixed(1) + 'px,' + (-Math.cos(a) * R).toFixed(1) + 'px)';
    });
  }
  function totalStars() {
    var n = 0;
    for (var k in store.stars) n += store.stars[k];
    return n;
  }

  // winding path map: level 1 at the bottom, going up
  function renderMap() {
    var box = $('mapGrid'), inner = $('mapInner');
    inner.innerHTML = '';
    var max = Math.max(store.level + 12, 30);
    fillTypes(max);
    var W = box.clientWidth || window.innerWidth, sp = 100, pad = 80;
    var amp = Math.min(120, (W - 130) / 2);
    var H = pad * 2 + (max - 1) * sp;
    inner.style.height = H + 'px';
    function pos(L) { return [W / 2 + Math.sin((L - 1) * 0.9) * amp, H - pad - (L - 1) * sp]; }
    function path(from, to) {
      var p = pos(from), d = 'M' + p[0].toFixed(1) + ',' + p[1].toFixed(1);
      for (var L = from + 1; L <= to; L++) {
        var q = pos(L), my = (p[1] + q[1]) / 2;
        d += ' C' + p[0].toFixed(1) + ',' + my.toFixed(1) + ' ' + q[0].toFixed(1) + ',' + my.toFixed(1) + ' ' + q[0].toFixed(1) + ',' + q[1].toFixed(1);
        p = q;
      }
      return d;
    }
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.innerHTML = '<defs><linearGradient id="mapGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#22d3ee"/><stop offset=".5" stop-color="#7c5cff"/><stop offset="1" stop-color="#ff4fa3"/></linearGradient></defs>' +
      '<path class="map-path-bg" d="' + path(1, max) + '"/>' +
      '<path class="map-path-todo" d="' + path(Math.max(1, store.level), max) + '"/>' +
      (store.level > 1 ? '<path class="map-path-done" d="' + path(1, store.level) + '"/>' : '');
    inner.appendChild(svg);
    var cur = null;
    for (var L = 1; L <= max; L++) {
      var b = document.createElement('button');
      var locked = L > store.level, type = store.types[L], th = theme(type);
      b.className = 'node' + (locked ? ' locked' : '') + (L === store.level ? ' current' : '') + (L % 10 === 0 ? ' boss' : '');
      var p = pos(L);
      b.style.left = p[0] + 'px'; b.style.top = p[1] + 'px';
      if (!locked) { b.style.setProperty('--a', th[0]); b.style.setProperty('--b', th[1]); }
      var st = store.stars[L] || 0;
      b.innerHTML = '<span class="ic">' + (locked ? '🔒' : stageMap[type].icon) + '</span><span class="num">' + L + '</span>' +
        (st ? '<span class="st">' + '⭐'.repeat(st) + '</span>' : '');
      (function (lv, lk) {
        b.onclick = function () {
          SFX.click();
          if (lk) { toast('🔒 ' + tr('أكمل المراحل السابقة أولاً', 'Finish the previous levels first')); return; }
          startLevel(lv);
        };
      })(L, locked);
      inner.appendChild(b);
      if (L === store.level) cur = p;
    }
    if (cur) setTimeout(function () { box.scrollTop = cur[1] - box.clientHeight / 2; }, 30);
  }

  function renderTypes() {
    var box = $('typesList');
    box.innerHTML = '';
    stageList.forEach(function (s, i) {
      var th = theme(s.id);
      var card = document.createElement('div');
      card.className = 'type-card glass';
      card.style.animation = 'pop .35s ' + (i * 0.03) + 's both';
      card.innerHTML = '<span class="ic" style="--a:' + th[0] + ';--b:' + th[1] + '">' + s.icon + '</span><b>' + T(s.name) + '</b><small>' + T(s.short) + '</small>';
      var b = document.createElement('button');
      b.className = 'btn small';
      b.textContent = '▶ ' + tr('جرّب', 'Try');
      b.onclick = function () { SFX.click(); startLevel(store.level, { practice: s.id }); };
      card.appendChild(b);
      box.appendChild(card);
    });
  }

  // ---------------- visual effects layer ----------------
  var FX = (function () {
    var cv = null, g, parts = [], running = false, dpr = 1, W = 0, H = 0, last = 0;
    function init() {
      if (cv) return;
      cv = document.createElement('canvas');
      cv.id = 'fx';
      document.body.appendChild(cv);
      g = cv.getContext('2d');
      resize();
      window.addEventListener('resize', resize);
    }
    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    function add(p) {
      init();
      p.max = p.life;
      parts.push(p);
      if (parts.length > 600) parts.splice(0, parts.length - 600);
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
    }
    function tick(t) {
      var dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = t;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      parts = parts.filter(function (p) {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.vy += (p.grav || 0) * dt;
        var dr = Math.pow(p.drag || 1, dt * 60);
        p.vx *= dr; p.vy *= dr;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.rot = (p.rot || 0) + (p.vr || 0) * dt;
        var k = Math.min(1, p.life / p.max);
        g.globalAlpha = Math.min(1, k * 1.6);
        if (p.kind === 'conf') {
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
          g.scale(Math.cos(p.rot * 2.3), 1);
          g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          g.restore();
        } else if (p.kind === 'ring') {
          g.strokeStyle = p.color; g.lineWidth = 4 * k;
          g.beginPath(); g.arc(p.x, p.y, p.size * (1 - k) + 6, 0, Math.PI * 2); g.stroke();
        } else if (p.kind === 'text') {
          g.font = '800 ' + p.size + 'px Baloo, sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 4; g.strokeStyle = 'rgba(20,10,50,.7)'; g.strokeText(p.text, p.x, p.y);
          g.fillStyle = p.color; g.fillText(p.text, p.x, p.y);
        } else if (p.kind === 'star') {
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.color;
          g.beginPath();
          for (var i = 0; i < 8; i++) { var r = i % 2 ? p.size * 0.35 : p.size; g.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); }
          g.closePath(); g.fill(); g.restore();
        } else {
          g.fillStyle = p.color;
          g.beginPath(); g.arc(p.x, p.y, p.size * (0.4 + 0.6 * k), 0, Math.PI * 2); g.fill();
        }
        return true;
      });
      g.globalAlpha = 1;
      if (parts.length) requestAnimationFrame(tick);
      else { running = false; g.clearRect(0, 0, W, H); }
    }
    var PALETTE = ['#ffd85a', '#ff8a3d', '#ff4fa3', '#7c5cff', '#22d3ee', '#2be3a0', '#ffffff'];
    function burst(x, y, colors, n, speed, size) {
      colors = colors || PALETTE;
      n = n || 16; speed = speed || 260; size = size || 4;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65);
        add({ kind: Math.random() < 0.3 ? 'star' : 'dot', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 300, drag: 0.94, life: 0.5 + Math.random() * 0.4, size: size * (0.6 + Math.random() * 0.8), color: colors[i % colors.length], vr: rand(-8, 8) });
      }
      add({ kind: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.4, size: speed * 0.25, color: colors[0] });
    }
    function confetti(n) {
      n = n || 140;
      for (var i = 0; i < n; i++) {
        var fromLeft = i % 2 === 0;
        add({ kind: 'conf', x: fromLeft ? -10 : W + 10, y: H * (0.35 + Math.random() * 0.4), vx: (fromLeft ? 1 : -1) * rand(180, 520), vy: rand(-720, -260), grav: 640, drag: 0.985, life: rand(1.6, 2.8), size: rand(7, 13), color: PALETTE[i % PALETTE.length], rot: rand(0, 6), vr: rand(-10, 10) });
      }
    }
    function text(x, y, str, color, size) {
      add({ kind: 'text', x: x, y: y, vx: 0, vy: -70, drag: 0.97, life: 1, size: size || 26, color: color || '#ffd85a', text: str });
    }
    function center(el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
    function burstAt(el, colors, n, speed, size) { var c = center(el); burst(c[0], c[1], colors, n, speed, size); }
    function textAt(el, str, color, size) { var c = center(el); text(c[0], c[1], str, color, size); }
    function clear() { parts = []; }
    return { burst: burst, burstAt: burstAt, confetti: confetti, text: text, textAt: textAt, clear: clear };
  })();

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
    setTheme(type);
    FX.clear();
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
      tr: tr, T: T, sfx: SFX, toast: toast, fx: FX,
      theme: theme(r.type),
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
      FX.confetti();
      setTimeout(function () { var e = $('mStars'); if (e && modalOpen()) FX.burstAt(e, null, 30, 360, 6); }, 350);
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
        cls: 'lose',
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
      setTheme(q.stage);
      show('game');
      $('lvTag').textContent = '🎯';
      $('stName').textContent = stageMap[q.stage].icon + ' ' + T(stageMap[q.stage].name);
      mount();
    }
  }

  global.App = {
    register: register, boot: boot, store: store, tr: tr, T: T, SFX: SFX,
    stages: stageList, difficulty: difficulty, FX: FX,
    _ctx: function () { return inst; }
  };
})(this);
