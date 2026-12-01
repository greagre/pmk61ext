/* core-rev.js v1 — показывает, какая ревизия ядра загружена на странице.
   Подключать ПОСЛЕ core.js одной строкой:
     <script src="core-rev.js?v=1"></script>
   Ничего в ядре не меняет: только читает и рисует плашку в левом нижнем углу.
   Зачем: тестовая страница с core.js?v=14 проверяет старое ядро, но выглядит
   полностью зелёной. Плашка делает такую рассинхронизацию видимой. */
(function () {
  'use strict';
  if (window.MKCoreRev) return;

  var NEED = 8;          // минимальная ревизия ядра, на которую рассчитаны тесты
  var PLATE_ID = 'core-rev-plate';

  function detect() {
    var M = window.MK61;
    if (!M) return 0;
    var n = Number(M.rev != null ? M.rev : (M.REV != null ? M.REV : NaN));
    if (!isNaN(n) && n > 0) return n;
    // Если поле с номером не выставлено, узнаём ревизию по признаку:
    // в ревизии 8 появилась запись модифицированного адреса обратно в регистр.
    if (typeof M.commitModAddr === 'function') return 8;
    return 0;
  }

  function paint(rev) {
    var old = document.getElementById(PLATE_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var d = document.createElement('div');
    d.id = PLATE_ID;
    d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9999;' +
      'font:12px/1.3 system-ui,-apple-system,sans-serif;padding:5px 9px;' +
      'border-radius:6px;border:1px solid;pointer-events:none;user-select:none;';

    if (!rev) {
      d.style.background = '#f2f2f2';
      d.style.color = '#666';
      d.style.borderColor = '#ccc';
      d.textContent = 'ядро не найдено';
    } else if (rev >= NEED) {
      d.style.background = '#e8f6ec';
      d.style.color = '#1a7f3c';
      d.style.borderColor = '#9ad3ae';
      d.textContent = 'ядро ревизия ' + rev;
    } else {
      d.style.background = '#fdecec';
      d.style.color = '#b3261e';
      d.style.borderColor = '#e8a5a0';
      d.textContent = 'ядро ревизия ' + rev + ' — ниже ' + NEED;
    }

    (document.body || document.documentElement).appendChild(d);
  }

  function start() {
    var rev = detect();
    paint(rev);
    window.MKCoreRev = {
      rev: rev,
      need: NEED,
      ok: rev >= NEED,
      check: function () { return detect(); },
      show: function () { paint(detect()); }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
