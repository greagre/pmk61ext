/* =========================================================
   pmk61ext / asm-tab-layout.js  (v1, 30.11.2026)

   РАСКЛАДКА ВКЛАДКИ «РЕДАКТОР» БЕЗ КАСКАДНЫХ СЮРПРИЗОВ

   Зачем этот файл, если есть asm-tab-fix.css

     Пользователь трижды показывал скриншоты: выпадающий список
     «— свой текст —» раздут в пустой овал на треть экрана, кнопки
     разного размера и в два ряда. Причина — глобальное правило
     layout.css:

         select { flex: 1; padding: 9px 10px; font-size: 14px; }

     Вкладка .mk-ed — flex-колонка, поэтому flex:1 (flex-grow:1)
     тянул список по высоте. Правила из CSS-файла должны были это
     перебить, но браузер отдавал страницу из кэша, и вид не менялся.

   ЧТО ДЕЛАЕТ ЭТОТ ФАЙЛ

     Ставит размеры ПРЯМО НА ЭЛЕМЕНТЫ через style.setProperty(...,
     'important'). Инлайн-правило с important сильнее любого
     селектора из любого подключённого CSS, поэтому вид больше
     не зависит от порядка файлов и от кэша стилей.

       • список выбора — одна строка 42 px, рамка, скругление 10,
         стрелка справа;
       • шапка (▾, «РЕДАКТОР», ⧉, ⛶) — карточка, как у панели
         «Ассемблер: текст → память»;
       • иконки и треугольник — 34 px, вровень с кнопками;
       • нижний ряд — сетка из трёх колонок, все кнопки 34 px
         и одной ширины, без «раскиданных» размеров.

   ЧЕГО НЕ ТРОГАЕТ

     Логику, обработчики и содержимое страницы asm-page.html.
     Файл запускается после asm-tab.js и перекрашивает только вид.
     MutationObserver повторяет раскладку, если вкладку перестроили.

   ПОДКЛЮЧЕНИЕ (index.html, после asm-tab.js и asm-clean.js)

     <script src="asm-tab-layout.js?v=1"></script>
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 1;
  var PANE = 'tabEditor';
  var MARK = 'data-mk-layout';
  var FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
  var ARROW = 'url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'14\' height=\'14\' viewBox=\'0 0 14 14\'%3E%3Cpath d=\'M3 5.5 7 9.5 11 5.5\' fill=\'none\' stroke=\'%2367634f\' stroke-width=\'1.7\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E")';

  function hard(el, map) {
    if (!el || !el.style) return;
    for (var k in map) {
      if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
      try { el.style.setProperty(k, map[k], 'important'); } catch (e) { /* пропускаем */ }
    }
  }

  function pane() { return document.getElementById(PANE); }

  function paint() {
    var p = pane();
    if (!p) return false;

    /* ---- шапка вкладки: карточка, как у панели ассемблера ---- */
    hard(p.querySelector('.mk-ed-head'), {
      'display': 'flex',
      'align-items': 'center',
      'gap': '6px',
      'padding': '5px 6px',
      'margin': '0 0 6px',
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

    /* ---- выпадающий список: ОДНА строка, а не овал ---- */
    hard(p.querySelector('select.mk-ed-sel'), {
      'display': 'block',
      'flex': '0 0 auto',
      'width': '100%',
      'height': '42px',
      'min-height': '42px',
      'max-height': '42px',
      'box-sizing': 'border-box',
      'margin': '0 0 6px',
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

    p.setAttribute(MARK, '1');
    return true;
  }

  function auto() {
    paint();

    var p = pane();
    if (p && global.MutationObserver) {
      try {
        var mo = new MutationObserver(function () { paint(); });
        mo.observe(p, { childList: true, subtree: true });
      } catch (e) { /* без наблюдателя тоже работает */ }
    }

    setTimeout(paint, 300);
    setTimeout(paint, 1200);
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
