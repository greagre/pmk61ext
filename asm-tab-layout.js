/* =========================================================
   pmk61ext / asm-tab-layout.js  (v2, 30.11.2026)

   РАСКЛАДКА ВКЛАДКИ «РЕДАКТОР» БЕЗ КАСКАДНЫХ СЮРПРИЗОВ

   ЧТО БЫЛО НЕ ТАК В v1

     Пользователь свернул вкладку — и под шапкой остались висеть
     выпадающий список, ряд кнопок и пустая полоса. Причина моя:
     v1 ставила прямо на элементы

         style.setProperty('display', 'grid', 'important')
         style.setProperty('display', 'block', 'important')

     а сворачивание в asm-tab.js сделано правилом

         .mk-ed.folded .mk-ed-sel,
         .mk-ed.folded .mk-ed-body,
         .mk-ed.folded .mk-ed-foot { display: none }

     Правило из CSS слабее инлайн-стиля с !important, поэтому
     список и кнопки оставались на месте. Отсюда «безобразный вид»
     в свёрнутом состоянии.

   ЧТО ДЕЛАЕТ v2

     При сворачивании ЖЁСТКО прячется всё, кроме шапки: список,
     тело с редактором, нижний ряд, любые другие дети .mk-ed.
     Прячется так же — инлайновым display:none !important, то есть
     сильнее любого CSS.

     При разворачивании инлайновые display снимаются и
     возвращается раскладка: список одной строкой 42 px, шапка —
     карточка, иконки 34 px, нижний ряд — сетка 3 колонки.

   КАК СЛЕДИТ ЗА СВОРАЧИВАНИЕМ

     • MutationObserver на класс .mk-ed (attributeFilter: ['class']);
     • MutationObserver на перестройку содержимого вкладки;
     • страховочный таймер раз в 800 мс.

   ЧЕГО НЕ ТРОГАЕТ

     Логику, обработчики и содержимое страницы asm-page.html.

   ПОДКЛЮЧЕНИЕ (index.html, после asm-clean.js)

     <script src="asm-tab-layout.js?v=2"></script>
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 2;
  var PANE = 'tabEditor';
  var MARK = 'data-mk-layout';
  var WATCH = 'data-mk-layout-watch';
  var FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
  var ARROW = 'url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'14\' height=\'14\' viewBox=\'0 0 14 14\'%3E%3Cpath d=\'M3 5.5 7 9.5 11 5.5\' fill=\'none\' stroke=\'%2367634f\' stroke-width=\'1.7\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E")';

  function hard(el, map) {
    if (!el || !el.style) return;
    for (var k in map) {
      if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
      try { el.style.setProperty(k, map[k], 'important'); } catch (e) { /* пропускаем */ }
    }
  }

  function loose(el, keys) {
    if (!el || !el.style) return;
    for (var i = 0; i < keys.length; i++) {
      try { el.style.removeProperty(keys[i]); } catch (e) { /* пропускаем */ }
    }
  }

  function pane() { return document.getElementById(PANE); }
  function boxEl() { var p = pane(); return p ? p.querySelector('.mk-ed') : null; }
  function headEl() { var p = pane(); return p ? p.querySelector('.mk-ed-head') : null; }

  function children(el) {
    return Array.prototype.slice.call(el.children || []);
  }

  /* ---- свёрнутый вид: остаётся ровно одна шапка ---- */
  function hideAll(box, head) {
    var kids = children(box);
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] === head) continue;
      hard(kids[i], { 'display': 'none' });
    }
  }

  function showAll(box, head) {
    var kids = children(box);
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] === head) continue;
      loose(kids[i], ['display']);
    }
  }

  function paint() {
    var p = pane();
    if (!p) return false;
    var box = p.querySelector('.mk-ed');
    var head = p.querySelector('.mk-ed-head');
    if (!box || !head) return false;

    var folded = box.classList.contains('folded');

    /* ---- шапка: карточка, как у панели ассемблера ---- */
    hard(head, {
      'display': 'flex',
      'align-items': 'center',
      'gap': '6px',
      'padding': '5px 6px',
      'margin': '0',
      'background': 'var(--panel)',
      'border': '1px solid var(--line)',
      'border-radius': '12px',
      'flex': '0 0 auto'
    });

    /* ---- треугольник и две иконки: один размер ---- */
    var icons = p.querySelectorAll('.mk-ed-fold, .mk-ed-ico');
    for (var i = 0; i < icons.length; i++) {
      hard(icons[i], {
        'flex': '0 0 auto',
        'width': '34px',
        'height': '34px',
        'min-width': '34px',
        'min-height': '34px',
        'padding': '0',
        'border': '1px solid var(--line)',
        'border-radius': '9px',
        'background': 'var(--panel)',
        'display': 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        'font-size': '14px',
        'line-height': '1'
      });
    }

    /* ---- название ---- */
    hard(p.querySelector('.mk-ed-title'), {
      'flex': '1 1 auto',
      'min-width': '0',
      'overflow': 'hidden',
      'text-overflow': 'ellipsis',
      'white-space': 'nowrap',
      'font': '700 12px/1.2 ' + FONT,
      'letter-spacing': '.5px',
      'color': 'var(--muted)'
    });

    /* ================= СВЁРНУТО =================
       Только шапка. Никаких списков, кнопок, полос и подписей. */
    if (folded) {
      hideAll(box, head);
      hard(box, { 'display': 'block', 'padding': '0', 'margin': '0' });
      hard(p, { 'padding': '0', 'background': 'transparent', 'border': '0' });
      p.setAttribute(MARK, '2');
      return true;
    }

    /* ================= РАЗВЁРНУТО ================= */
    showAll(box, head);
    loose(p, ['padding', 'background', 'border']);
    loose(box, ['display', 'padding', 'margin']);

    tight(box, { 'display': 'flex', 'flex-direction': 'column' });

    /* ---- выпадающий список: ОДНА строка, а не овал ---- */
    hard(p.querySelector('select.mk-ed-sel'), {
      'display': 'block',
      'flex': '0 0 auto',
      'width': '100%',
      'height': '42px',
      'min-height': '42px',
      'max-height': '42px',
      'box-sizing': 'border-box',
      'margin': '6px 0',
      'padding': '0 34px 0 12px',
      'border': '1px solid var(--line)',
      'border-radius': '10px',
      'background-color': 'var(--panel)',
      'background-image': ARROW,
      'background-repeat': 'no-repeat',
      'background-position': 'right 12px center',
      'background-size': '14px 14px',
      'color': 'var(--text)',
      'font': '13px/42px ' + FONT,
      'appearance': 'none',
      '-webkit-appearance': 'none',
      'text-overflow': 'ellipsis',
      'white-space': 'nowrap',
      'overflow': 'hidden'
    });

    /* ---- тело: страница редактора ---- */
    hard(p.querySelector('.mk-ed-body'), {
      'flex': '1 1 auto',
      'min-height': '220px'
    });

    /* ---- нижний ряд: сетка 3 колонки, все кнопки одной высоты ---- */
    hard(p.querySelector('.mk-ed-foot'), {
      'display': 'grid',
      'grid-template-columns': 'repeat(3, minmax(0, 1fr))',
      'gap': '6px',
      'margin': '6px 0 0',
      'flex': '0 0 auto'
    });

    var acts = p.querySelectorAll('.mk-ed-foot button');
    for (var j = 0; j < acts.length; j++) {
      hard(acts[j], {
        'flex': '0 0 auto',
        'width': '100%',
        'height': '34px',
        'min-height': '34px',
        'padding': '0 8px',
        'border': '1px solid var(--line)',
        'border-radius': '9px',
        'background': 'var(--panel)',
        'color': 'var(--text)',
        'font': '600 12px/1 ' + FONT,
        'white-space': 'nowrap',
        'overflow': 'hidden',
        'text-overflow': 'ellipsis'
      });
    }

    p.setAttribute(MARK, '2');
    return true;
  }

  /* аккуратная установка без !important — для контейнера */
  function tight(el, map) {
    if (!el || !el.style) return;
    for (var k in map) {
      if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
      try { el.style.setProperty(k, map[k]); } catch (e) { /* пропускаем */ }
    }
  }

  function watch() {
    var box = boxEl();
    if (!box || box.getAttribute(WATCH) === '1') return;
    box.setAttribute(WATCH, '1');
    if (!global.MutationObserver) return;
    try {
      new MutationObserver(function () { paint(); })
        .observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    } catch (e) { /* без наблюдателя работает таймер */ }
  }

  function auto() {
    paint();
    watch();
    setInterval(function () { watch(); paint(); }, 800);
  }

  global.MKAsmTabLayout = {
    version: VERSION,
    paint: paint
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', auto);
    } else {
      auto();
    }
  }
})(typeof window !== 'undefined' ? window : this);
