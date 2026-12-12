// Каталог памятников: поиск по коду, фильтр по форме, окно выбора модели с предпросмотром надписи и готовым сообщением.
// Адрес #p-009 (код модели) открывает окно (и после обновления страницы). ФИО и даты живут только в памяти страницы.
(function () {
  'use strict';
  var dataEl = document.getElementById('models-data');
  var dlg = document.querySelector('[data-order]');
  if (!dataEl || !dlg || !window.KR) return;
  var DATA = JSON.parse(dataEl.textContent);
  var BY = {};
  DATA.models.forEach(function (m) { BY[m.c] = m; });
  var codeRu = function (c) { return c.replace('p-', 'п-'); };
  var grid = document.querySelector('[data-grid]');
  var form = dlg.querySelector('[data-o-form]');
  var img = dlg.querySelector('[data-o-img]');
  var engr = dlg.querySelector('[data-engr]');
  var cap = dlg.querySelector('[data-o-cap]');
  var nofit = dlg.querySelector('[data-o-nofit]');
  var nopre = dlg.querySelector('[data-o-nopre]');
  var codeEl = dlg.querySelector('[data-o-code]');
  var cur = null;        // открытая модель
  var pushed = false;    // у открытого окна своя запись в истории
  var closingByUs = false;
  var lastCard = null;

  // ---------- поля ----------
  var f = function (n) { return form.querySelector('[name="' + n + '"]'); };
  var val = function (n) {
    var els = form.querySelectorAll('[name="' + n + '"]');
    if (!els.length) return '';
    var el = els[0];
    if (el.type === 'radio') { var c = form.querySelector('[name="' + n + '"]:checked'); return c ? c.value.trim() : ''; }
    if (el.type === 'checkbox') return el.checked;
    return el.value.trim();
  };
  var digits = function (s) { return String(s).replace(/[^\d]/g, '').slice(0, 4); };

  function message() {
    var L = ['Здравствуйте! Хочу заказать памятник ' + codeRu(cur) + ' (с сайта).'];
    var mat = val('material');
    if (!mat) L.push('Материал: подскажите.');
    else if (mat === 'бетон') L.push('Материал: бетон. Можно ли изготовить эту модель из бетона?');
    else if (mat === 'мраморная крошка') L.push('Материал: мраморная крошка. Можно ли изготовить эту модель из мраморной крошки?');
    else L.push('Материал: ' + mat + '.');
    var h = digits(val('height')), w = digits(val('width'));
    if (val('size_unknown')) L.push('Размер стелы: не знаю, подскажите.');
    else if (h && w) L.push('Размер стелы: ' + h + ' x ' + w + ' см.');
    else if (h) L.push('Размер стелы: высота ' + h + ' см, ширину подскажите.');
    else if (w) L.push('Размер стелы: ширина ' + w + ' см, высоту подскажите.');
    else L.push('Размер стелы: подскажите.');
    if (val('text_later')) L.push('Надпись: уточню позже.');
    else {
      var t = [val('fio'), val('years')].filter(Boolean).join(', ');
      if (t) L.push('Надпись: ' + t + '.');
      if (val('epitaph')) L.push('Эпитафия: ' + val('epitaph'));
    }
    var p = val('portrait');
    if (p) L.push('Портрет: ' + p + '.');
    if (val('ask_price')) L.push('Подскажите стоимость и сроки.');
    return L.join('\n');
  }
  var sender = window.KR.send(dlg.querySelector('[data-send]'), function () { return cur ? message() : ''; });

  // ---------- предпросмотр надписи ----------
  var ctx = document.createElement('canvas').getContext('2d');
  var FONT = '"Old Standard TT", "Times New Roman", serif';
  var measure = function (t, px, bold) { ctx.font = (bold ? '700 ' : '400 ') + px + 'px ' + FONT; return ctx.measureText(t).width; };
  function tryFit(lines, W, H, minF) {
    var n = lines.length;
    var maxF = Math.min(H / (n * 1.18 + 0.3), W * 0.2, 30);
    for (var px = maxF; px >= minF; px -= 0.25) {
      var ok = true, tot = 0;
      for (var i = 0; i < n; i++) {
        var s = lines[i].y ? 0.82 : 1;
        if (measure(lines[i].t, px * s, !lines[i].y) > W * 0.96) { ok = false; break; }
        tot += px * s * 1.18 + (lines[i].y ? px * 0.25 : 0);
      }
      if (ok && tot <= H) return px;
    }
    return 0;
  }
  // v3.2: слова внутри не переносятся никогда (на памятнике фамилию не режут).
  // Строки только по пробелам, двойная фамилия - целиком или по её собственному дефису.
  // Шрифт уменьшается до порога читаемости (ПК 12 px, телефон 10 px), дальше - "Расположение надписи уточнит мастер".
  var PC_MIN = 12, PH_MIN = 10;
  var clean = function (t) { return String(t).replace(/­/g, ''); };
  function preview() {
    if (!cur || !BY[cur]) return;
    var m = BY[cur];
    engr.textContent = '';
    nofit.hidden = true;
    nopre.hidden = !!m.z;
    cap.hidden = !m.z;
    var fio = val('text_later') ? '' : clean(val('fio'));
    var years = val('text_later') ? '' : clean(val('years'));
    if (strip) { stripText(fio, years); return; }
    if (!m.z || !img.complete || !img.naturalWidth) return;
    var pr = engr.parentNode.getBoundingClientRect();
    var r = zr ? { left: pr.left + zr.x, top: pr.top + zr.y, width: zr.w, height: zr.h } : img.getBoundingClientRect();
    var W = m.z.w * r.width, H = m.z.h * r.height;
    var top = r.top - pr.top + m.z.y * r.height;
    if (zr && H > zr.sk * 0.9) { top += (H - zr.sk * 0.9) / 2; H = zr.sk * 0.9; }   // только видимая часть зоны
    engr.style.left = (r.left - pr.left + m.z.x * r.width) + 'px';
    engr.style.top = top + 'px';
    engr.style.width = W + 'px';
    engr.style.height = H + 'px';
    if (!fio && !years) return;
    var words = fio.split(/\s+/).filter(Boolean);
    var yl = years ? [{ t: years, y: true }] : [];
    // 1) фамилия / имя отчество / годы
    var a = (words.length ? [{ t: words[0] }].concat(words.length > 1 ? [{ t: words.slice(1).join(' ') }] : []) : []).concat(yl);
    // 2) каждое слово на свою строку
    var b = words.map(function (w) { return { t: w }; }).concat(yl);
    var opts = [a, b];
    // 3) двойная фамилия - по её собственному дефису
    if (words.some(function (w) { return /[^-]-[^-]/.test(w); })) {
      var c = [];
      words.forEach(function (w) {
        var parts = w.split('-');
        if (parts.length > 1 && parts.every(Boolean)) parts.forEach(function (p, i) { c.push({ t: p + (i < parts.length - 1 ? '-' : '') }); });
        else c.push({ t: w });
      });
      opts.push(c.concat(yl));
    }
    var big = window.matchMedia('(min-width: 900px)').matches;
    var min = big ? PC_MIN : PH_MIN;
    var good = big ? PC_MIN : Math.max(PH_MIN, PC_MIN * W / 160);
    var lines = null, px = 0, i, p;
    // сначала вариант с меньшим числом строк, который держит нормальный кегль
    for (i = 0; i < opts.length && !lines; i++) { p = tryFit(opts[i], W, H, good); if (p) { lines = opts[i]; px = p; } }
    // иначе самый крупный из возможных, но не мельче порога
    if (!lines) for (i = 0; i < opts.length; i++) { p = tryFit(opts[i], W, H, min); if (p > px) { lines = opts[i]; px = p; } }
    if (!lines) { nofit.hidden = false; return; }
    lines.forEach(function (l) {
      var s = document.createElement('span');
      s.textContent = l.t;
      s.style.fontSize = (l.y ? px * 0.82 : px) + 'px';
      if (l.y) s.className = 'engr__y';
      engr.appendChild(s);
    });
    engr.setAttribute('data-px', px.toFixed(2));
  }
  var schedulePreview = (function () { var raf = 0; return function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(preview); }; })();
  img.addEventListener('load', schedulePreview);
  // v3.1: телефон - пока вводят надпись, эскиз прилипает под шапкой окна и остаётся виден над клавиатурой
  var TYPE = { fio: 1, years: 1, epitaph: 1 };
  var narrow = window.matchMedia('(max-width: 899px)');
  // v3.2: если над клавиатурой не хватает места на эскиз и поле, эскиз сворачивается в узкую полосу с надписью
  var strip = false;
  var stripEl = dlg.querySelector('[data-o-strip]');
  function sizeSketch(fld) {
    var vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    var hd = dlg.querySelector('.order__hd');
    var hdH = hd ? hd.offsetHeight : 66;
    dlg.style.setProperty('--hd-h', hdH + 'px');
    var a = document.activeElement;
    fld = fld || (a && a.closest && a.closest('.field')) || form.querySelector('.field');
    var fh = fld ? fld.offsetHeight : 80;
    var avail = vh - hdH - fh - 14 - 18;              // отступы эскиза и зазор под полем
    var sk = Math.round(Math.min(220, Math.max(120, vh * 0.34), avail));
    strip = sk < 110;
    dlg.classList.toggle('is-strip', strip);
    if (strip) sk = 0;
    dlg.style.setProperty('--sk-h', (strip ? 52 : sk) + 'px');
    zoom(sk);
  }
  function stripText(fio, years) {
    if (!stripEl) return;
    var t = [fio, years].filter(Boolean).join(', ');
    stripEl.textContent = t || 'Здесь появится надпись';
    stripEl.classList.toggle('is-empty', !t);
    var w = stripEl.clientWidth - 24, px = 16;
    while (px > 10 && measure(stripEl.textContent, px, true) > w) px -= 0.5;
    stripEl.style.fontSize = px + 'px';
  }
  // крупный план места надписи: камень увеличен так, чтобы зона надписи заняла высоту эскиза.
  // Рисуется фоном рамки (картинка не выходит за край, прокрутки нет), надпись ставится по тем же координатам.
  var zr = null;
  function zoom(sk) {
    var m = cur && BY[cur], st = img.parentNode;
    if (!m || !m.z || !sk || strip || !dlg.classList.contains('is-typing')) { zr = null; img.style.display = ''; st.style.background = ''; return; }
    var cw = st.clientWidth || 300, ar = m.h / m.w;
    // v3.2: узкая высокая зона (как у п-009) увеличивается по ширине, видна её середина - там стоит надпись
    var iw = Math.min(cw * 0.92 / m.z.w, Math.max(sk * 0.9 / (m.z.h * ar), 170 / m.z.w));
    zr = { x: cw / 2 - (m.z.x + m.z.w / 2) * iw, y: sk / 2 - (m.z.y + m.z.h / 2) * iw * ar, w: iw, h: iw * ar, sk: sk };
    img.style.display = 'none';
    st.style.background = 'url("' + (img.currentSrc || img.src) + '") ' + zr.x + 'px ' + zr.y + 'px / ' + zr.w + 'px auto no-repeat, linear-gradient(180deg,rgba(255,255,255,.7),rgba(232,226,217,.9))';
  }
  form.addEventListener('focusin', function (e) {
    if (!narrow.matches || !TYPE[e.target.name]) return;
    var fld = e.target.closest('.field');
    if (!dlg.classList.contains('is-typing')) dlg.classList.add('is-typing');
    sizeSketch(fld); schedulePreview();
    setTimeout(function () { if (document.activeElement === e.target && fld) fld.scrollIntoView({ block: 'nearest' }); }, 320);
  });
  form.addEventListener('focusout', function (e) {
    setTimeout(function () {
      var a = document.activeElement;
      if (a && form.contains(a) && TYPE[a.name]) return;
      if (dlg.classList.contains('is-typing')) { dlg.classList.remove('is-typing', 'is-strip'); strip = false; zoom(0); schedulePreview(); }
    }, 0);
  });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { if (dlg.classList.contains('is-typing')) { sizeSketch(); schedulePreview(); } });
  window.addEventListener('resize', function () { if (cur) schedulePreview(); });
  if (document.fonts && document.fonts.load) document.fonts.load('700 20px "Old Standard TT"').then(function () { if (cur) schedulePreview(); });

  function syncDisabled() {
    var su = val('size_unknown'), tl = val('text_later');
    f('height').disabled = su; f('width').disabled = su;
    f('fio').disabled = tl; f('years').disabled = tl; f('epitaph').disabled = tl;
  }
  form.addEventListener('input', function (e) {
    if (e.target.name === 'height' || e.target.name === 'width') {
      var d = digits(e.target.value); if (d !== e.target.value) e.target.value = d;
    }
    syncDisabled(); sender.refresh(); schedulePreview();
  });
  form.addEventListener('change', function () { syncDisabled(); sender.refresh(); schedulePreview(); });

  // ---------- примерный вид материала ----------
  // Подскажите - исходная вырезка каталога, остальное - варианты из tools/materials.py
  var MAT = { 'гранит': 'granit', 'мраморная крошка': 'kroshka', 'бетон': 'beton' };
  var MAT_GEN = { 'гранит': 'гранита', 'мраморная крошка': 'мраморной крошки', 'бетон': 'бетона' };
  var matNote = dlg.querySelector('[data-o-mat]');
  var shownMat = null;
  function setImg() {
    if (!cur) return;
    var m = BY[cur], mv = val('material'), suf = MAT[mv] ? '-' + MAT[mv] : '';
    var key = cur + suf;
    if (key === shownMat) return;
    shownMat = key;
    var ws = suf ? m.s.filter(function (w) { return w >= 420; }) : m.s;
    img.srcset = ws.map(function (w) { return DATA.base + 'img/modeli/' + cur + suf + '-' + w + '.webp ' + w + 'w'; }).join(', ');
    img.sizes = '(min-width: 900px) 320px, 280px';
    img.src = DATA.base + 'img/modeli/' + cur + suf + '-' + ws[ws.length - 1] + '.webp';
    dlg.setAttribute('data-mat', MAT[mv] || '');
    if (matNote) {
      var ask = suf && mv !== 'гранит'; // v3.3: каталог гранитный, фраза про подтверждение только для крошки и бетона
      matNote.hidden = !ask;
      matNote.textContent = ask ? 'Примерный вид. Мастер подтвердит, делают ли эту модель из ' + MAT_GEN[mv] : '';
    }
  }
  form.addEventListener('change', function (e) { if (e.target.name === 'material') setImg(); });

  // ---------- окно и история ----------
  function fill(c) {
    var m = BY[c];
    cur = c;
    codeEl.textContent = codeRu(c);
    img.width = m.w; img.height = m.h;
    img.alt = 'Памятник ' + codeRu(c) + ', модель из каталога';
    setImg();
    engr.textContent = '';
    if (lastCard) lastCard.classList.remove('is-sel');
    lastCard = document.querySelector('[data-model="' + c + '"]');
    if (lastCard) lastCard.classList.add('is-sel');
    sender.refresh();
    schedulePreview();
  }
  function show(c) {
    var wasOpen = dlg.open;
    fill(c);
    if (!wasOpen) { sender.reset(); dlg.showModal(); }
    dlg.querySelector('.order__in').scrollTop = 0;
    schedulePreview();
  }
  function hide() {
    if (dlg.open) dlg.close();
    cur = null;
    if (lastCard) { var b = lastCard.querySelector('[data-pick]'); if (b) b.focus({ preventScroll: true }); }
  }
  function close() {
    if (!dlg.open) return;
    hide();
    if (pushed && history.state && history.state.kr) { closingByUs = true; pushed = false; history.back(); }
    else { pushed = false; history.replaceState(null, '', location.pathname + location.search); }
  }
  var fromHash = function () { var h = location.hash.slice(1); return BY[h] ? h : null; };

  grid.addEventListener('click', function (e) {
    var a = e.target.closest('[data-pick]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    var c = a.closest('[data-model]').getAttribute('data-model');
    if (dlg.open) { fill(c); return; }
    history.pushState({ kr: c }, '', '#' + c);
    pushed = true;
    show(c);
  });
  dlg.querySelector('[data-close]').addEventListener('click', close);
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); }); // клик по затемнению
  window.addEventListener('popstate', function () {
    if (closingByUs) { closingByUs = false; return; }
    var c = fromHash();
    if (c) { pushed = !!(history.state && history.state.kr); show(c); }
    else if (dlg.open) { pushed = false; hide(); }
  });
  // вход по прямой ссылке /pamyatniki/#p-009 (с главной, из закладки, после обновления):
  // под окном создаётся запись каталога, поэтому "назад" закрывает окно и оставляет человека в каталоге
  var start = fromHash();
  if (start) {
    history.replaceState(null, '', location.pathname + location.search);
    history.pushState({ kr: start }, '', '#' + start);
    pushed = true;
    show(start);
  }

  // ---------- поиск по коду и фильтры ----------
  var tools = document.querySelector('[data-tools]');
  if (tools) tools.hidden = false;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('[data-model]'));
  var filterBtns = Array.prototype.slice.call(document.querySelectorAll('[data-filter]'));
  function setFilter(k) {
    filterBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-filter') === k ? 'true' : 'false'); });
    cards.forEach(function (li) {
      var on = k === 'all' || (k === 'cross' ? li.getAttribute('data-cross') === '1' : li.getAttribute('data-shape') === k);
      li.hidden = !on;
    });
  }
  filterBtns.forEach(function (b) { b.addEventListener('click', function () { setFilter(b.getAttribute('data-filter')); }); });
  var find = document.querySelector('[data-find]');
  if (find) {
    var inp = find.querySelector('input'), msg = find.querySelector('[data-find-msg]');
    find.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = digits(inp.value);
      if (!d) { msg.textContent = 'Введите цифры кода, например 009'; return; }
      var c = 'p-' + ('000' + d).slice(-3);
      if (!BY[c]) { msg.textContent = 'Модели ' + codeRu(c) + ' нет в каталоге'; return; }
      setFilter('all');
      var li = document.querySelector('[data-model="' + c + '"]');
      if (lastCard) lastCard.classList.remove('is-sel');
      lastCard = li; li.classList.add('is-sel');
      li.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      li.querySelector('[data-pick]').focus({ preventScroll: true });
      msg.textContent = 'Модель ' + codeRu(c) + ' выделена рамкой. Нажмите на неё, чтобы выбрать';
    });
  }
})();
