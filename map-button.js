/* =========================================================
   pmk61ext / map-button.js  (v9, 30.11.2026)

   КНОПКА «КАРТА ПРОГРАММЫ» В КАЛЬКУЛЯТОРЕ

   ЗАЧЕМ

   Карта программы живёт в двух местах:
     • панель «Карта программы» на вкладке «Код» (map-panel.js);
     • отдельная страница program-map.html — резерв и самостоятельный
       инструмент, если панель почему-то не работает.

   ЧТО ИЗМЕНИЛОСЬ В v9

   Кнопка ◫ больше НЕ уводит со страницы. Раньше она делала
   location.assign('program-map.html?code=…'), то есть выбрасывала
   из калькулятора: вернуться можно было только ссылкой «← к
   калькулятору», и всё, что человек успел набрать, приходилось
   восстанавливать.

   Теперь ◫ раскрывает встроенную панель на вкладке «Код»:
     MKMapPanel.open() → рамка разворачивается, вкладка переключается,
     карта получает коды из памяти сообщением postMessage.

   Старый путь остаётся запасным: если map-panel.js не загрузился
   или не смог встать в разметку, кнопка ведёт себя как в v8 —
   открывает отдельную страницу с кодами в адресе.

   ЧТО БЫЛО В v8

   Слой перестал заниматься шапкой: размеры и порядок кнопок —
   у topbar.js (список TOPBAR) и topbar.css (переменные --tb-h,
   --tb-ratio, --tb-r). Здесь только: создать кнопку, повесить
   обработчик, взять коды, попросить панель расставить всё
   по местам ПОСЛЕ вставки кнопки в разметку.

   ЧТО БЕРЁТ ИЗ ПАМЯТИ

     MKUI.getCore()                 — текущее ядро (с выбранной моделью)
     MKAsmEditor.toFlat(ST.prog)    — плоский список всех страниц
     MKCodePanel.memCodes(flat)     — обрезка хвоста К НОП (0x54)

   Если этих слоёв ещё нет — работает запасной путь с теми же
   правилами, порядок скриптов менять не надо.

   ПОДКЛЮЧЕНИЕ:

     <script src="map-panel.js?v=1"></script>
     <script src="map-button.js?v=9"></script>
     <script src="topbar.js?v=2"></script>

   map-panel.js должен идти ПЕРВЫМ: кнопка ищет MKMapPanel при
   нажатии. Если тега нет — слой подгрузит map-panel.js сам,
   так что порядок не критичен, но с тегом надёжнее.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 9;
  var PAGE = 'program-map.html';
  var NOP = 0x54;
  var BTN_ID = 'mapBtn';
  var ICON = '◫';
  var TOPBAR_SRC = 'topbar.js?v=2';
  var PANEL_SRC = 'map-panel.js?v=1';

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

  /* ── Встроенная панель ───────────────────────────────────────
     Главный путь. Панель сама возьмёт коды из памяти, переключит
     вкладку и раскроется — здесь только просьба «откройся». */
  function openPanel() {
    if (!global.MKMapPanel || typeof global.MKMapPanel.open !== 'function') return false;
    try { return !!global.MKMapPanel.open(); } catch (e) { return false; }
  }

  /* ── Отдельная страница (запасной путь, как в v8) ──────────── */
  function openPage() {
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

  function openMap() {
    if (openPanel()) return;
    openPage();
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

  /* ── Подгрузка панели карты ──────────────────────────────────
     В index.html тег стоит, но если его когда-нибудь уберут или
     файл не успеет загрузиться, кнопка не должна остаться без
     панели. Догружаем тем же способом, что и topbar.js. */
  function loadPanel() {
    if (global.MKMapPanel) return;
    if (typeof document === 'undefined') return;
    if (document.getElementById('mapPanelJs')) return;

    var s = document.createElement('script');
    s.id = 'mapPanelJs';
    s.src = PANEL_SRC;
    (document.head || document.documentElement).appendChild(s);
  }

  function makeButton(host) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'topbtn';
    b.id = BTN_ID;
    b.setAttribute('data-mapbtn', '1');
    b.setAttribute('data-side', 'left');
    b.title = 'Карта программы: схема, листинг и граф';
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

    loadPanel();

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
    openPanel: openPanel,
    openPage: openPage,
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
