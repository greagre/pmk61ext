/* =========================================================
   pmk61ext / map-button.js  (v6, 29.11.2026)

   КНОПКА «КАРТА ПРОГРАММЫ» В КАЛЬКУЛЯТОРЕ

   ЗАЧЕМ

   Карта программы (Схема, Листинг, «Скопировать граф для чата») живёт
   в program-map.html — страница перенесена в pmk61ext из pmk61 один
   в один, вместе с map-view.js (v14), analyze61.js, codes-addr.js,
   disasm61.js и shelf.js.

   Слой добавляет в шапку калькулятора кнопку ◫ рядом с библиотекой ☰.
   По нажатию он берёт программу ИЗ ПАМЯТИ калькулятора и открывает
   карту сразу с ней:

     program-map.html?code=01 02 51 00 00&fix=0

   ?fix=0 — потому что коды из памяти уже полные: адрес перехода
   занимает в них две отдельные ячейки, и «журнальный» разворот
   испортил бы программу.

   ЧТО ИЗМЕНИЛОСЬ В v6

   1. В ПРАВЫЙ УГОЛ УХОДИТ ТОЛЬКО ▤. Раньше вправо уезжала вся группа
      иконок (select получал margin-right:auto, и ☰ ◫ ▤ уезжали к краю
      вместе). Теперь наоборот: у select отступ снят, ☰ и ◫ остаются
      сразу после выбора модели, а правый край занимает одна кнопка
      настройки внешнего вида через margin-left:auto.
      Порядок: [ МК-61 ▾ ] ☰ ◫ ……… ▤
   2. КНОПКИ ВЫТЯНУТЫ ПО ШИРИНЕ: 60×40 вместо квадрата 40×40 — в
      полтора раза шире, чем выше, пальцем попадать проще. Скруглений
      нет (border-radius 0). Список моделей выровнен с ними по высоте.
   3. Версия поднята до 6.

   ЧТО ИЗМЕНИЛОСЬ В v5

   1. Группа кнопок-иконок была прижата к правому краю целиком
      (см. п. 1 выше — в v6 это поведение отменено по просьбе).
   2. Кнопки шапки — прямоугольные, без закруглений.
   3. Версия поднята до 5.

   ЧТО ИЗМЕНИЛОСЬ В v4

   1. Кнопки шапки — обычные прямоугольные, без закруглений.
   2. Кнопка настройки внешнего вида (▤) гарантированно стоит в самом
      правом углу шапки: перестановка повторяется сразу после
      монтирования, через 300 мс и на изменение разметки
      (MutationObserver), чтобы её не сдвинул другой слой.

   ЧТО ИЗМЕНИЛОСЬ В v3

   1. Переход в том же окне через location.assign вместо
      window.open(url, '_blank'). На телефоне всплывающее окно часто
      глушится браузером, и кнопка выглядела «мёртвой»: нажатие есть,
      перехода нет. Возврат — ссылкой «← к калькулятору» на карте.
   2. Если память пуста или недоступна, страница карты всё равно
      открывается (без кодов) — кнопка больше не молчит.

   ЧТО ИЗМЕНИЛОСЬ В v2

   1. PAGE: было program-map2.html, стало program-map.html —
      страница карты в pmk61ext теперь одна, как в pmk61.
   2. Шапка: значок настройки внешнего вида (▤) переставляется
      в самый правый угол, после ☰ и ◫.

   ЧТО БЕРЁТ ИЗ ПАМЯТИ

     MKUI.getCore()                 — текущее ядро (с выбранной моделью)
     MKAsmEditor.toFlat(ST.prog)    — плоский список всех страниц
     MKCodePanel.memCodes(flat)     — обрезка хвоста К НОП (0x54)

   Если MKAsmEditor или MKCodePanel ещё не загрузились, работает
   собственный запасной путь с теми же правилами: программа
   разворачивается в плоский вид, а хвост пустых шагов отрезается.
   Порядок скриптов в index.html менять не надо.

   ПОДКЛЮЧЕНИЕ (одна строка, последней в списке скриптов):

     <script src="map-button.js?v=6"></script>

   Ставится ПОСЛЕ collapse.js: слой работает поверх готовой разметки.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 6;
  var PAGE = 'program-map.html';
  var NOP = 0x54;
  var BTN_ID = 'mapBtn';
  var STYLE_ID = 'mapSqStyle';
  var ICON = '◫';
  var ICON_THEME = '▤';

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

  /* Оформление шапки (v6):

     — кнопки вытянуты по ширине: 60 × 40, без скруглений.
       layout.css задаёт квадрат со border-radius 10px, поэтому
       перекрываем с !important, но только внутри .top: клавиши
       калькулятора, вкладки и служебные кнопки не тронуты;
     — правый край занимает ОДНА кнопка ▤: у select снят
       margin-right:auto, поэтому ☰ и ◫ остаются рядом с выбором
       модели, а ▤ уезжает вправо своим margin-left:auto;
     — список моделей выровнен с кнопками по высоте. */
  function squareTop() {
    if (typeof document === 'undefined') return;
    var st = document.getElementById(STYLE_ID);
    if (!st) {
      st = document.createElement('style');
      st.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(st);
    }
    st.textContent =
      '.top { flex-wrap: nowrap; align-items: center; gap: 6px; }' +
      '.top > select {' +
      ' margin-right: 0 !important;' +
      ' height: 40px !important;' +
      ' box-sizing: border-box;' +
      ' }' +
      '.top > .topbtn, .top > a.topbtn, .top > #themeBtn {' +
      ' border-radius: 0 !important;' +
      ' -webkit-border-radius: 0 !important;' +
      ' width: 60px !important;' +
      ' min-width: 60px !important;' +
      ' height: 40px !important;' +
      ' padding: 0 !important;' +
      ' box-sizing: border-box;' +
      ' }' +
      '.top > [data-theme-last="1"] { margin-left: auto !important; }';
  }

  /* Забираем у всех кнопок шапки автоотступ, чтобы вправо тянулась
     только одна — кнопка настройки внешнего вида ▤. */
  function clearAuto(host) {
    var bs = host.querySelectorAll('button, select');
    for (var i = 0; i < bs.length; i++) {
      bs[i].style.marginLeft = '';
      bs[i].removeAttribute('data-theme-last');
    }
  }

  function themeLast(host) {
    if (!host) return;
    var btns = host.querySelectorAll('button');
    var cand = null;
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.id === BTN_ID) continue;
      var t = (b.textContent || '').replace(/\s+/g, '');
      if (b.id === 'themeBtn' || t === ICON_THEME) { cand = b; break; }
    }
    if (!cand) return;

    /* ▤ — последняя в шапке и единственная с автоотступом слева,
       поэтому она и только она упирается в правый край. */
    clearAuto(host);
    if (host.lastElementChild !== cand) host.appendChild(cand);
    cand.setAttribute('data-theme-last', '1');
    cand.style.marginLeft = 'auto';

    /* Список моделей больше не тянет группу вправо. */
    var sel = host.querySelector('select');
    if (sel) sel.style.marginRight = '';
  }

  function mount() {
    squareTop();

    if (!document.getElementById(BTN_ID) && !document.querySelector('[data-mapbtn]')) {
      var shelf = document.getElementById('shelfOpen');
      var host = document.querySelector('.top') ||
                 (shelf && shelf.parentNode) || null;
      if (!host) return false;

      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'topbtn';
      b.id = BTN_ID;
      b.setAttribute('data-mapbtn', '1');
      b.title = 'Карта программы: схема, листинг и граф для чата';
      b.textContent = ICON;
      b.addEventListener('click', function () {
        try { openMap(); } catch (e) { /* молча */ }
      });

      /* ◫ ставится сразу после библиотеки ☰ — обе остаются рядом
         с выбором модели, в левой части шапки. */
      if (shelf && shelf.parentNode === host) {
        host.insertBefore(b, shelf.nextSibling);
      } else {
        host.appendChild(b);
      }
    }

    var host2 = document.querySelector('.top');
    themeLast(host2);

    /* Ещё две проверки: разметку шапки мог перестроить другой слой
       уже после нас — возвращаем ▤ в правый угол. */
    if (host2) {
      setTimeout(function () { themeLast(host2); }, 300);
      if (global.MutationObserver && !global.__mapBtnObs) {
        try {
          global.__mapBtnObs = new global.MutationObserver(function () {
            themeLast(document.querySelector('.top'));
          });
          global.__mapBtnObs.observe(host2, { childList: true });
        } catch (e4) { /* молча */ }
      }
    }

    if (global.MKUI && typeof global.MKUI.hint === 'function' && !global.__mapBtnHint) {
      global.__mapBtnHint = true;
      try {
        global.MKUI.hint('◫ — карта программы: схема, листинг и граф для чата ' +
          '(коды берутся из памяти)');
      } catch (e3) { /* молча */ }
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
    themeLast: themeLast,
    squareTop: squareTop
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', auto);
    } else {
      auto();
    }
  }
})(typeof window !== 'undefined' ? window : this);
