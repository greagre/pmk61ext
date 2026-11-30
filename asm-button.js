/* =========================================================
   pmk61ext / asm-button.js  (v2, 30.11.2026)

   КНОПКА «РЕДАКТОР АССЕМБЛЕРА» В КАЛЬКУЛЯТОРЕ

   Сделана по образцу кнопки карты (map-button.js): только создать
   кнопку, повесить обработчик и попросить topbar расставить порядок.
   Никакой собственной логики панели здесь нет.

   ГДЕ СТОИТ КНОПКА

   Слева, третьей по порядку:
     ☰  библиотека программ
     ◫  карта программы
     ✎  редактор ассемблера
   Место задаёт topbar.js (список TOPBAR).

   ЧТО ДЕЛАЕТ НАЖАТИЕ

   1. Если есть встроенная панель (asm-panel.js) — раскрывает её:
      MKAsmPanel.open(). Панель сама переключит вкладку «Код»,
      свернёт раскрытую карту и встанет выше неё.
   2. Если панели нет или она не смогла встать в разметку — открывает
      отдельную страницу asm-page.html. Это запасной путь, как у карты.

   ЧЕГО КНОПКА НЕ ДЕЛАЕТ

   Ничего не грузит в память калькулятора и не меняет программу.
   Открыть редактор — только открыть.

   ПОДКЛЮЧЕНИЕ (как у карты: панель → кнопка → topbar):

     <script src="asm-panel.js?v=3"></script>
     <script src="asm-button.js?v=2"></script>
     <script src="topbar.js?v=3"></script>
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 2;
  var PAGE = 'asm-page.html';
  var BTN_ID = 'asmBtn';
  var ICON = '\u270E';                 /* ✎ — карандаш */
  var TITLE = 'Редактор ассемблера: набор, оформление, разбор';
  var TOPBAR_SRC = 'topbar.js?v=3';
  var PANEL_SRC = 'asm-panel.js?v=3';

  /* ── Сообщения ───────────────────────────────────────────────
     hint — строка подсказки внизу калькулятора; toast — если есть.
     У MKUI toast может отсутствовать, поэтому порядок именно такой. */
  function say(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) { /* ниже */ }
    }
    if (global.MKUI && typeof global.MKUI.toast === 'function') {
      try { global.MKUI.toast(msg, 'info', 6000); return; } catch (e2) { /* молча */ }
    }
  }

  /* ── Встроенная панель ───────────────────────────────────────
     Главный путь: панель сама переключит вкладку и раскроется. */
  function openPanel() {
    if (!global.MKAsmPanel || typeof global.MKAsmPanel.open !== 'function') return false;
    try { return !!global.MKAsmPanel.open(); } catch (e) { return false; }
  }

  /* ── Отдельная страница (запасной путь) ──────────────────────
     Уводит со страницы калькулятора, но текст остаётся в localStorage,
     поэтому ничего не пропадает. */
  function openPage() {
    try { global.location.assign(PAGE); return; } catch (e) {}
    try { global.location.href = PAGE; return; } catch (e2) {}
    say('Не удалось открыть редактор: ' + PAGE);
  }

  function openAsm() {
    if (openPanel()) return;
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

  /* ── Подгрузка панели редактора ──────────────────────────────
     Тег в index.html стоит, но если файл не успел или его убрали —
     кнопка не должна остаться без панели. */
  function loadPanel() {
    if (global.MKAsmPanel) return;
    if (typeof document === 'undefined') return;
    if (document.getElementById('asmPanelJs')) return;

    var s = document.createElement('script');
    s.id = 'asmPanelJs';
    s.src = PANEL_SRC;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ── Сама кнопка ─────────────────────────────────────────────
     Класс topbtn и data-side="left" — те же, что у кнопки карты:
     размеры и форму берёт topbar.css. */
  function makeButton(host) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'topbtn';
    b.id = BTN_ID;
    b.setAttribute('data-asmbtn', '1');
    b.setAttribute('data-side', 'left');
    b.title = TITLE;
    b.textContent = ICON;

    /* Один обработчик, без дублей. */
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

    loadPanel();

    if (!document.getElementById(BTN_ID)) makeButton(host);

    /* Кнопка в разметке — теперь пусть topbar расставит порядок. */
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
