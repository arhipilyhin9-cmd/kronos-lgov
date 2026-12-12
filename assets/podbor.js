// Ограды и облицовка: "Обсудить такую" добавляет номер работы в сообщение, подбор параметров собирает текст для ВК.
(function () {
  'use strict';
  var box = document.querySelector('[data-podbor]');
  var sendRoot = document.querySelector('.podbor [data-send]');
  if (!box || !sendRoot || !window.KR) return;
  var ref = '';
  var refBox = box.querySelector('[data-ref]');
  var refText = box.querySelector('[data-ref-text]');
  var tileQ = box.querySelector('[data-tile-q]');
  var val = function (n) {
    var els = box.querySelectorAll('[name="' + n + '"]');
    if (!els.length) return '';
    var el = els[0];
    if (el.type === 'radio') { var c = box.querySelector('[name="' + n + '"]:checked'); return c ? c.value.trim() : ''; }
    if (el.type === 'checkbox') return el.checked;
    return el.value.trim();
  };

  function message() {
    var need = val('need');
    var L = ['Здравствуйте! Пишу с сайта, раздел "Ограды и облицовка".'];
    L.push('Нужно: ' + need + '.');
    if (need !== 'ограда') { var t = val('tile'); L.push('Плитка: ' + (t || 'подскажите, какую лучше') + '.'); }
    if (val('area')) L.push('Размер участка: ' + val('area') + '.');
    if (val('place')) L.push('Населённый пункт и кладбище: ' + val('place') + '.');
    if (ref) L.push('Понравилась работа на сайте: ' + ref + '.');
    L.push('Подскажите стоимость и сроки.');
    return L.join('\n');
  }
  var sender = window.KR.send(sendRoot, message);

  function sync() {
    tileQ.hidden = val('need') === 'ограда';
    refBox.hidden = !ref;
    refText.textContent = ref;
    sender.refresh();
  }
  var needTouched = false;
  box.addEventListener('change', function (e) { if (e.target.name === 'need') needTouched = true; });
  box.addEventListener('input', sync);
  box.addEventListener('change', sync);
  box.querySelector('[data-ref-clear]').addEventListener('click', function () {
    ref = '';
    document.querySelectorAll('.wcard.is-ref').forEach(function (c) { c.classList.remove('is-ref'); });
    sync();
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-discuss]');
    if (!a) return;
    e.preventDefault();
    ref = a.getAttribute('data-discuss');
    document.querySelectorAll('.wcard.is-ref').forEach(function (c) { c.classList.remove('is-ref'); });
    a.closest('.wcard').classList.add('is-ref');
    var kind = a.getAttribute('data-kind');
    var radio = box.querySelector('[name="need"][value="' + (kind === 'ograda' ? 'ограда' : 'облицовка') + '"]');
    // если человек сам уже отметил, что нужно, его выбор не трогаем
    if (radio && !needTouched) radio.checked = true;
    sender.reset();
    sync();
    var target = document.getElementById('podbor');
    target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', '#podbor');
    refBox.setAttribute('tabindex', '-1');
    refBox.focus({ preventScroll: true });
  });
  sync();
})();
