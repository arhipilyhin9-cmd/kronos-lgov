// Общее для всех страниц: меню на телефоне и блок отправки сообщения (копирование текста, открытие ВК).
(function () {
  'use strict';
  // v3.1: системный крупный шрифт (от ~150%) - карточки форм на телефоне встают в колонку, чтобы код не уходил за край
  var bigText = function () { var b = document.body; if (b) document.documentElement.classList.toggle('big-text', parseFloat(getComputedStyle(b).fontSize) >= 25); };
  bigText(); window.addEventListener('resize', bigText); window.addEventListener('load', bigText);
  if (window.ResizeObserver && document.body) new ResizeObserver(bigText).observe(document.body);
  // ---------- меню ----------
  var btn = document.querySelector('[data-menu-btn]');
  var menu = document.getElementById('menu');
  if (btn && menu) {
    var setOpen = function (open) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menu.hidden = !open;
    };
    btn.addEventListener('click', function () { setOpen(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a') || (e.target === menu && e.offsetY > menu.clientHeight)) setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });
    window.matchMedia('(min-width: 1024px)').addEventListener('change', function (m) { if (m.matches) setOpen(false); });
  }

  // ---------- копирование ----------
  // Синхронно через выделение (работает и в iOS Safari, и во встроенных браузерах мессенджеров), затем Clipboard API.
  function copySync(ta) {
    var ok = false;
    try {
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    return ok;
  }

  // ---------- блок отправки ----------
  // root - элемент [data-send], build() возвращает текст из выбранных параметров.
  function send(root, build) {
    var ta = root.querySelector('[data-msg]');
    var st = root.querySelector('[data-status]');
    var edited = root.querySelector('[data-edited]');
    var vk = root.querySelector('[data-send-vk]');
    var copyBtn = root.querySelector('[data-copy]');
    var manual = false;
    var status = function (text, bad) { st.textContent = text; st.classList.toggle('is-bad', !!bad); };
    var refresh = function () {
      if (manual) return;
      ta.value = build();
    };
    ta.addEventListener('input', function () {
      manual = ta.value !== build();
      edited.hidden = !manual;
    });
    root.querySelector('[data-rebuild]').addEventListener('click', function () {
      manual = false; edited.hidden = true; refresh(); status('');
    });
    var failManual = function () {
      ta.focus(); ta.select();
      status('Скопировать автоматически не получилось. Текст выделен: нажмите на него и удерживайте, выберите "Копировать", затем откройте чат.', true);
    };
    var doCopy = function (then) {
      var text = ta.value;
      var ok = copySync(ta);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { then(true); }, function () { then(ok); });
      } else then(ok);
      return ok;
    };
    copyBtn.addEventListener('click', function () {
      doCopy(function (ok) {
        if (ok) status('Текст скопирован. Вставьте его в чат группы в ВК.');
        else failManual();
      });
    });
    vk.addEventListener('click', function (e) {
      var ok = copySync(ta);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).catch(function () {});
      if (ok) { status('Текст скопирован. В открывшемся чате вставьте его и отправьте.'); return; }
      // копирование не прошло: остаёмся на странице, чтобы человек видел текст и мог скопировать вручную
      e.preventDefault();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(function () {
          status('Текст скопирован. Откройте чат: ');
          var a = document.createElement('a'); a.href = vk.href; a.target = '_blank'; a.rel = 'noopener'; a.className = 'link'; a.textContent = 'сообщения группы в ВК';
          st.appendChild(a);
        }, failManual);
      } else failManual();
    });
    refresh();
    return { refresh: refresh, isManual: function () { return manual; }, reset: function () { manual = false; edited.hidden = true; status(''); refresh(); } };
  }

  // ---------- v3.2: выбор номера для звонка (два номера: Льгов и Конышевка, Пены) ----------
  var pick = document.getElementById('callpick');
  if (pick) {
    // с JS ссылки на "#kontakty" (запасной путь без JS) становятся кнопками: они открывают выбор, а не прокручивают страницу
    document.querySelectorAll('a[data-call]').forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = a.className;
      b.innerHTML = a.innerHTML;
      ['aria-label', 'aria-haspopup', 'data-call'].forEach(function (n) { if (a.hasAttribute(n)) b.setAttribute(n, a.getAttribute(n)); });
      a.parentNode.replaceChild(b, a);
    });
    var opener = null;
    var closePick = function () {
      if (pick.hidden) return;
      pick.hidden = true;
      if (opener) { opener.setAttribute('aria-expanded', 'false'); opener.focus(); }
      opener = null;
    };
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-call]');
      if (t) {
        e.preventDefault();
        opener = t;
        t.setAttribute('aria-expanded', 'true');
        pick.hidden = false;
        pick.querySelector('a').focus();
        return;
      }
      if (!pick.hidden && (e.target === pick || e.target.closest('[data-callpick-close]'))) closePick();
    });
    pick.addEventListener('click', function (e) { if (e.target.closest('a[href^="tel:"]')) setTimeout(closePick, 0); });
    document.addEventListener('keydown', function (e) {
      if (pick.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closePick(); return; }
      if (e.key === 'Tab') {
        var f = pick.querySelectorAll('a,button'), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    document.querySelectorAll('[data-call]').forEach(function (a) { a.setAttribute('aria-expanded', 'false'); });
  }

  window.KR = { send: send };
})();
