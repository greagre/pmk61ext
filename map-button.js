/* =========================================================
   pmk61ext / map-button.js  (v8, 30.11.2026)

   КНОПКА «КАРТА ПРОГРАММЫ» В КАЛЬКУЛЯТОРЕ

   ЗАЧЕМ

   Карта программы (Схема, Листинг, «Скопировать граф для чата») живёт
   в program-map.html. Слой добавляет в шапку кнопку ◫ и по нажатию
   открывает карту сразу с программой ИЗ ПАМЯТИ калькулятора:

     program-map.html?code=01 02 51 00 00&fix=0

   ?fix=0 — потому что коды из памяти уже полные: адрес перехода
   занимает в них две отдельные ячейки, и «журнальный» разворот
   испортил бы программу.

   ГРАНИЦЫ ОТВЕТСТВЕННОСТИ (с v7)

   Этот слой шапкой НЕ занимается. В нём нет:
     — <style> с размерами и формой кнопок;
     — перестановки ▤ в правый угол;
     — снятия отступов с соседних кнопок.

   Порядком, размерами и формой кнопок владеют topbar.js (список
   TOPBAR) и topbar.css (переменные --tb-h, --tb-ratio, --tb-r).

   Здесь остаётся ровно четыре дела:
     1. создать кнопку ◫, если её ещё нет;
     2. повесить обработчик открытия карты;
     3. взять коды из памяти калькулятора;
     4. попросить панель расставить всё по местам — ПОСЛЕ того как
        кнопка уже стоит в разметке.

   ЧТО ИЗМЕНИЛОСЬ В v8

   Убран лишний вызов панели из makeButton(): раньше он срабатывал
   ДО вставки ◫ в шапку, то есть панель раскладывала кнопки, не видя
   новой, и раскладку приходилось повторять. Теперь порядок такой:
   сначала insertBefore/appendChild, потом MKTopbar.apply(). Один
   вызов вместо двух, и он всегда видит готовую разметку.

   ЧТО БЫЛО В v3

   Переход в том же окне (location.assign), а не через window.open:
   на телефоне всплывающее окно глушится, и кнопка выглядела мёртвой.
   Если память пуста — карта всё равно открывается, без кодов.

   ЧТО БЕРЁТ ИЗ ПАМЯТИ

     MKUI.getCore()                 — текущее ядро (с выбранной моделью)
     MKAsmEditor.toFlat(ST.prog)    — плоский список всех страниц
     MKCodePanel.memCodes(flat)     — обрезка хвоста К НОП (0x54)

   Если этих слоёв ещё нет — работает запасной путь с теми же
   правилами, порядок скриптов менять не надо.

   ПОДКЛЮЧЕНИЕ:

     <script src="map-button.js?v=8"></script>
     <script src="topbar.js?v=2"></script>

   topbar.js можно не указывать — слой подгрузит его сам.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 8;
  var PAGE = 'program-map.html';
  var NOP = 0x54;
  var BTN_ID = 'mapBtn';
  var ICON = '◫';
  var TOPBAR_SRC = 'topbar.js?v=2';

  function hex2(n) {
    var s = ((Number(n) | 0) & 255).toString(16).toUpperCase();
    return s.length < 2 ? '0' + s : s;
  }

  function core() {
    return (global.MKUI && typeof global.MKUI.getCore === 'function')
      ? global.MKUI.getCore() : null;
  }

  /* Плоский список кодов всей памяти: все страницы подряд. */
  function flatProg(c) {
    if (!c || !c.ST || !Array.isArray(c.ST.prog)) return null;
    var prog = c.ST.prog;
    if (global.MKAsmEditor && typeof global.MKAsmEditor.toFlat === 'function') {
      try { return global.MKAsmEditor.toFlat(prog); } catch (e) { /* свой путь ниже */ }
    }
    var out = [];
    for (var i = 0; i < prog.length; i++) {
      var v = prog[i];
      out.push(Array.isArray(v) ? (Number(v[0]) | 0) : (Number(v) | 0));
    }
    return out;
  }

  /* Коды без хвоста пустых шагов: иначе карта рисовала бы 420 ячеек
     К НОП и считала их участками программы. */
  function codes() {
    var flat = flatProg(core());
    if (!flat) return null;

    if (global.MKCodePanel && typeof global.MKCodePanel.memCodes === 'function') {
      try { return global.MKCodePanel.memCodes(flat); } catch (e) { /* запасной путь */ }
    }

    var n = flat.length;
    while (n > 0 && ((flat[n - 1] & 255) === NOP)) n--;
    var out = [];
    for (var i = 0; i < n; i++) out.push(flat[i] & 255);
    return out;
  }

  function say(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) { /* ниже */ }
    }
    if (global.MKUI && typeof global.MKUI.toast === 'function') {
      try { global.MKUI.toast(msg, 'info', 6000); return; } catch (e2) { /* молча */ }
    }
  }

  function buildUrl(list) {
    var parts = [];
    for (var i = 0; i < list.length; i++) parts.push(hex2(list[i]));
    return PAGE + '?code=' + encodeURIComponent(parts.join(' ')) + '&fix=0';
  }

  function openMap() {
    var list = codes();
    var url;

    if (list && list.length) {
      url = buildUrl(list);
    } else {
      /* Память пуста или недоступна — всё равно открываем карту,
         коды можно вставить там вручную. Кнопка не должна молчать. */
      url = PAGE;
      say(list ? 'В памяти пусто — открываю карту без кодов.'
               : 'Память недоступна — открываю карту без кодов.');
    }

    try { global.location.assign(url); return; } catch (e) {}
    try { global.location.href = url; return; } catch (e2) {}
    say('Не удалось открыть карту: ' + url);
  }

  /* ── Связь с верхней панелью ─────────────────────────────────
     Шапкой владеет topbar.js. Здесь только просьба «расставь всё
     по местам» и, на случай если тега в разметке нет, — подгрузка
     самого модуля панели. Вызывать ТОЛЬКО когда кнопка уже в DOM. */
  function askTopbar() {
    if (global.MKTopbar && typeof global.MKTopbar.apply === 'function') {
      try { global.MKTopbar.apply(); } catch (e) { /* молча */ }
      return;
    }
    if (typeof document === 'undefined') return;
    if (document.querySelector('script[data-topbar]')) return;

    var s = document.createElement('script');
    s.src = TOPBAR_SRC;
    s.setAttribute('data-topbar', '1');
    s.onload = function () {
      if (global.MKTopbar && typeof global.MKTopbar.apply === 'function') {
        try { global.MKTopbar.apply(); } catch (e) { /* молча */ }
      }
    };
    (document.head || document.documentElement).appendChild(s);
  }

  function makeButton(host) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'topbtn';
    b.id = BTN_ID;
    b.setAttribute('data-mapbtn', '1');
    b.setAttribute('data-side', 'left');
    b.title = 'Карта программы: схема, листинг и граф для чата';
    b.textContent = ICON;
    b.addEventListener('click', function () {
      try { openMap(); } catch (e) { /* молча */ }
    });

    /* Запасное место — сразу после библиотеки ☰. Панель, если она есть,
       переставит кнопку по списку TOPBAR уже после этой вставки. */
    var shelf = document.getElementById('shelfOpen');
    if (shelf && shelf.parentNode === host) {
      host.insertBefore(b, shelf.nextSibling);
    } else {
      host.appendChild(b);
    }
    return b;
  }

  function mount() {
    var host = document.querySelector('.top');
    if (!host) return false;

    if (!document.getElementById(BTN_ID)) makeButton(host);

    /* Кнопка уже в разметке — теперь панель увидит её и расставит. */
    askTopbar();

    if (global.MKUI && typeof global.MKUI.hint === 'function' && !global.__mapBtnHint) {
      global.__mapBtnHint = true;
    }
    return true;
  }

  function auto() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (mount()) { clearInterval(t); return; }
      if (tries > 40) clearInterval(t);
    }, 100);
  }

  global.MKMapButton = {
    version: VERSION,
    page: PAGE,
    codes: codes,
    buildUrl: buildUrl,
    open: openMap,
    mount: mount,
    topbar: askTopbar
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', auto);
    } else {
      auto();
    }
  }
})(typeof window !== 'undefined' ? window : this);
