/* =========================================================
   pmk61ext / asm-shelf-bridge.js  (v1, 01.12.2026)

   КНОПКА «В РЕДАКТОР» В БИБЛИОТЕКЕ ДЕЛАЕТ ТО, ЧТО НАПИСАНО

   В shelf.js кнопка в строке «тот же файл, asm» подписана
   «В редактор», а функция loadAsmOnly() кладёт текст только
   в поле #asmSrc панели «Ассемблер: текст → память» на вкладке
   «Код». До вкладки «Редактор» текст не доходил — название
   обещало одно, действие делало другое.

   Что теперь: после штатного действия shelf.js (панель
   ассемблера по-прежнему получает текст, память калькулятора
   не трогается) текст дополнительно попадает в поле вкладки
   «Редактор» и вкладка открывается.

   Почему через задержку: shelf.js дописывает панель ассемблера
   в своём обработчике кнопки. Наш обработчик висит на document
   в фазе всплытия — он срабатывает позже и забирает уже
   подставленный текст.

   Почему с повторами: если вкладка «Редактор» открывается
   впервые, iframe ещё не создан. push() стучится до 20 раз
   по 120 мс, пока MKAsmPage не ответит.

   ПОДКЛЮЧЕНИЕ (index.html):

     <script src="asm-shelf-bridge.js?v=1"></script>
     сразу после asm-tab-examples.js
   ========================================================= */
(function (global) {
  'use strict';

  var FRAME_ID = 'asmTabFrame';
  var TRIES = 20;
  var STEP = 120;

  function hint(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) { /* ниже молча */ }
    }
  }

  /* кнопка вкладки «Редактор» в ряду Числа · Регистры · Код · Журнал */
  function tabButton() {
    var tabs = document.getElementById('tabs');
    if (!tabs) return null;
    var bs = tabs.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      if (/редактор/i.test(bs[i].textContent || '')) return bs[i];
    }
    return null;
  }

  function pageApi() {
    var fr = document.getElementById(FRAME_ID);
    if (!fr || !fr.contentWindow) return null;
    try { return fr.contentWindow.MKAsmPage || null; } catch (e) { return null; }
  }

  /* текст, который shelf.js уже положил в панель ассемблера */
  function currentText() {
    var area = document.getElementById('asmSrc');
    if (area && area.value && area.value.trim()) return String(area.value);
    return '';
  }

  function push(text, left) {
    var a = pageApi();
    if (a && typeof a.setText === 'function') {
      try {
        if (typeof a.setEdit === 'function') a.setEdit(false);
        a.setText(text);
        return true;
      } catch (e) { /* пробуем ещё раз */ }
    }
    if (left <= 0) return false;
    setTimeout(function () { push(text, left - 1); }, STEP);
    return false;
  }

  function look(where) {
    var el = null;
    try { el = document.querySelector(where); } catch (e) { return null; }
    return el;
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var btn = (t && t.closest) ? t.closest('#shelfList .sasm button') : null;
    if (!btn) return;

    setTimeout(function () {
      var text = currentText();
      if (!text) return;

      var b = tabButton();
      if (b) b.click();

      setTimeout(function () {
        if (push(text, TRIES)) {
          hint('Текст программы — в поле ассемблера и во вкладке «Редактор». ' +
               'Память калькулятора не тронута.');
        } else {
          hint('Текст в панели ассемблера. Вкладку «Редактор» открыть не удалось — ' +
               'нажми её вручную, текст уже там.');
        }
      }, STEP);
    }, 60);
  }, false);

  global.MKAsmShelfBridge = {
    version: 1,
    /* пригодится другим файлам: положить текст в редактор снаружи */
    push: function (text) { return push(String(text == null ? '' : text), TRIES); },
    frame: function () { return look('#' + FRAME_ID); }
  };
})(window);
