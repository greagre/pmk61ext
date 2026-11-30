/* =========================================================
   pmk61ext / asm-mount.js  (v1, 30.11.2026)

   ГАРАНТИЯ, ЧТО РАМКА РЕДАКТОРА ПОДХВАТИТСЯ

   ЗАЧЕМ ЭТОТ ФАЙЛ

   Рамку создаёт asm-panel.js, но у неё одна попытка: 50 проверок
   по 100 мс сразу после загрузки страницы. Если в этот момент нужного
   блока ещё нет, файл пришёл из старого кэша или скрипт не загрузился
   вовсе — рамки не будет, и человек увидит обычную панель «Ассемблер»
   без всякого объяснения, почему редактора нет.

   ЧТО ДЕЛАЕТ СЛОЙ

   1. Проверяет рамку на все события, которые могут её «включить»:
      загрузка окна, клик по вкладке «Код», возврат из фона, и просто
      раз в 300 мс в течение 12 секунд.
   2. Если asm-panel.js не пришёл — догружает его сам и повторяет.
   3. Если и после этого рамки нет — ОДИН раз говорит в подсказке,
      чего именно не хватает (#prog, #tabCode), а не молчит.
   4. Кнопку ✎ привязывает к своему обработчику, поэтому нажатие
      ВСЕГДА что-то открывает: рамка есть — раскрывает её, рамки нет —
      открывает страницу asm-page.html.

   ПОЧЕМУ КНОПКА ПЕРЕСОЗДАЁТСЯ

   Кнопку ✎ может создать и asm-panel.js, и asm-button.js. Если first
   создал её asm-panel.js, у неё обработчик open() самой панели: когда
   панель не смонтировалась, open() возвращает false и нажатие не делает
   ничего — кнопка мертва. Поэтому здесь кнопка клонируется без прежних
   обработчиков и получает один новый.

   ПОДКЛЮЧЕНИЕ (после asm-button.js, до collapse.js):

     <script src="asm-panel.js?v=2"></script>
     <script src="asm-button.js?v=1"></script>
     <script src="asm-mount.js?v=1"></script>
     <script src="collapse.js?v=13"></script>
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 1;
  var PANEL_SRC = 'asm-panel.js?v=2';
  var PAGE = 'asm-page.html';
  var BTN_ID = 'asmBtn';
  var BOX_ID = 'asmPanel';
  var said = false;

  function el(id) { return document.getElementById(id); }

  /* Чего не хватает, чтобы рамка встала на место. */
  function why() {
    if (!el('prog')) return 'в разметке нет блока #prog';
    if (!el('tabCode')) return 'в разметке нет панели #tabCode';
    return 'asm-panel.js не смонтировал рамку';
  }

  function say(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return true; } catch (e) { /* ниже */ }
    }
    return false;
  }

  /* Догрузка asm-panel.js, если его нет в памяти.
     &r= — чтобы браузер не отдал старую копию из кэша. */
  function loadPanel(cb) {
    if (global.MKAsmPanel) { if (cb) cb(); return; }

    var old = el('asmPanelJs2');
    if (old) { if (cb) old.addEventListener('load', cb, { once: true }); return; }

    var s = document.createElement('script');
    s.id = 'asmPanelJs2';
    s.src = PANEL_SRC + '&r=' + Date.now();
    s.addEventListener('load', function () { if (cb) cb(); });
    s.addEventListener('error', function () {
      if (said) return;
      said = true;
      say('Файл asm-panel.js не загрузился. Проверь связь или обнови страницу.');
    });
    (document.head || document.documentElement).appendChild(s);
  }

  /* ГЛАВНАЯ ФУНКЦИЯ: рамка есть — true. Нет — пробуем поставить. */
  function ensure() {
    if (el(BOX_ID)) { bindButton(); return true; }

    if (!global.MKAsmPanel) { loadPanel(ensure); return false; }

    try {
      if (global.MKAsmPanel.mount()) { bindButton(); return true; }
    } catch (e) { /* ниже попробует ещё раз по таймеру */ }

    return false;
  }

  function openEditor() {
    if (global.MKAsmPanel && typeof global.MKAsmPanel.open === 'function') {
      try { if (global.MKAsmPanel.open()) return; } catch (e) { /* ниже */ }
    }
    if (ensure() && global.MKAsmPanel) {
      try { if (global.MKAsmPanel.open()) return; } catch (e2) { /* ниже */ }
    }
    try { global.location.assign(PAGE); return; } catch (e3) { /* ниже */ }
    try { global.location.href = PAGE; } catch (e4) {
      say('Не удалось открыть редактор: ' + PAGE);
    }
  }

  /* Кнопка с одним живым обработчиком. */
  function bindButton() {
    var b = el(BTN_ID);
    if (!b) return;
    if (b.getAttribute('data-mkmount') === '1') return;

    var copy = b.cloneNode(true);          // прежние обработчики не переезжают
    copy.setAttribute('data-mkmount', '1');
    copy.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openEditor();
    });
    if (b.parentNode) b.parentNode.replaceChild(copy, b);
  }

  function onDocClick(e) {
    var t = e.target && e.target.closest ? e.target.closest('#tabs button[data-tab]') : null;
    if (!t) return;
    if (t.getAttribute('data-tab') === 'code') setTimeout(ensure, 0);
  }

  function start() {
    ensure();
    bindButton();

    var n = 0;
    var timer = setInterval(function () {
      n++;
      if (ensure()) { clearInterval(timer); return; }
      if (n < 40) return;

      clearInterval(timer);
      if (said || el(BOX_ID)) return;
      said = true;
      say('Рамка редактора не встала: ' + why() +
          '. Нажатие ✎ откроет редактор отдельной страницей.');
    }, 300);

    global.addEventListener('load', function () { setTimeout(ensure, 50); });
    document.addEventListener('click', onDocClick, true);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) setTimeout(ensure, 100);
    });

    /* Кнопку мог создать другой слой позже — перепроверяем. */
    setTimeout(bindButton, 1200);
    setTimeout(bindButton, 3000);
  }

  global.MKAsmMount = {
    version: VERSION,
    ensure: ensure,
    open: openEditor,
    bind: bindButton,
    why: why,
    has: function () { return !!el(BOX_ID); }
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start);
    } else {
      start();
    }
  }
})(typeof window !== 'undefined' ? window : this);
