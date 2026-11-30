/* =========================================================
   pmk61ext / asm-button.js  (v3, 30.11.2026)

   КНОПКА «РЕДАКТОР» В ВЕРХНЕЙ ПАНЕЛИ КАЛЬКУЛЯТОРА

   Сделана по образцу кнопки карты (map-button.js): только создать
   кнопку, повесить обработчик и попросить topbar расставить порядок.

   ГДЕ СТОИТ КНОПКА

   Слева, по порядку:
     ☰  библиотека программ
     ◫  карта программы
     ✎  редактор ассемблера
   Место задаёт topbar.js (список TOPBAR).

   ЧТО ДЕЛАЕТ НАЖАТИЕ

   Переключает на ОТДЕЛЬНУЮ ВКЛАДКУ «Редактор» — пятую в ряду
   «Числа · Регистры · Код · Журнал». Если калькулятор в режиме
   «Работа», где вкладок нет, режим переключается на «Учёба».

   Это НЕ панель внутри вкладки «Код». Вкладку строит asm-tab.js.

   Запасной путь: если asm-tab.js не загрузился, открывается отдельная
   страница asm-page.html. Текст живёт в localStorage, поэтому ничего
   не пропадает.

   ЧЕГО КНОПКА НЕ ДЕЛАЕТ

   Ничего не грузит в память калькулятора и не меняет программу.
   Открыть редактор — только открыть.

   ПОДКЛЮЧЕНИЕ:

     <script src="asm-tab.js?v=1"></script>
     <script src="asm-button.js?v=3"></script>
     <script src="topbar.js?v=3"></script>
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 3;
  var PAGE = 'asm-page.html';
  var BTN_ID = 'asmBtn';
  var ICON = '\u270E';                 /* ✎ — карандаш */
  var TITLE = 'Редактор ассемблера: отдельная вкладка';
  var TOPBAR_SRC = 'topbar.js?v=3';
  var TAB_SRC = 'asm-tab.js?v=1';

  /* ── Сообщения ───────────────────────────────────────────────
     hint — строка подсказки внизу калькулятора. */
  function say(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) { /* молча */ }
    }
  }

  /* ── Вкладка «Редактор» (главный путь) ─────────────────────── */
  function openTab() {
    if (!global.MKAsmTab || typeof global.MKAsmTab.show !== 'function') return false;
    try { return !!global.MKAsmTab.show(); } catch (e) { return false; }
  }

  /* ── Отдельная страница (запасной путь) ────────────────────── */
  function openPage() {
    try { global.location.assign(PAGE); return; } catch (e) {}
    try { global.location.href = PAGE; return; } catch (e2) {}
    say('Не удалось открыть редактор: ' + PAGE);
  }

  function openAsm() {
    if (openTab()) return;
    openPage();
  }

  /* ── Связь с верхней панелью ─────────────────────────────────
     Шапкой владеет topbar.js. Вызывать ТОЛЬКО когда кнопка уже в DOM. */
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

  /* ── Подгрузка вкладки ───────────────────────────────────────
     Тег в index.html стоит, но если файл не успел — кнопка не должна
     остаться без вкладки. */
  function loadTab() {
    if (global.MKAsmTab) return;
    if (typeof document === 'undefined') return;
    if (document.getElementById('asmTabJs')) return;

    var s = document.createElement('script');
    s.id = 'asmTabJs';
    s.src = TAB_SRC;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ── Сама кнопка ─────────────────────────────────────────────
     Класс topbtn и data-side="left" — те же, что у кнопки карты. */
  function makeButton(host) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'topbtn';
    b.id = BTN_ID;
    b.setAttribute('data-asmbtn', '1');
    b.setAttribute('data-side', 'left');
    b.title = TITLE;
    b.textContent = ICON;

    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      try { openAsm(); } catch (err) { /* молча */ }
    });

    /* Запасное место: после карты, если она есть, иначе после библиотеки.
       Панель, если есть, переставит кнопку по списку TOPBAR. */
    var map = document.getElementById('mapBtn');
    var shelf = document.getElementById('shelfOpen');
    if (map && map.parentNode === host) {
      host.insertBefore(b, map.nextSibling);
    } else if (shelf && shelf.parentNode === host) {
      host.insertBefore(b, shelf.nextSibling);
    } else {
      host.appendChild(b);
    }
    return b;
  }

  function mount() {
    var host = document.querySelector('.top');
    if (!host) return false;

    loadTab();

    if (!document.getElementById(BTN_ID)) makeButton(host);

    askTopbar();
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

  global.MKAsmButton = {
    version: VERSION,
    page: PAGE,
    open: openAsm,
    openTab: openTab,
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
