/* =========================================================
   pmk61ext / collapse.js  (v5, 30.11.2026)

   СВОРАЧИВАНИЕ, КОПИРОВАНИЕ, РАЗВОРОТ И РАСТЯГИВАНИЕ ПАНЕЛЕЙ

   Экран телефона короткий, а на вкладке «Код» друг под другом стоят
   четыре длинных блока: панель ассемблера, панель кодов, листинг
   расширения и журнал переходов. Пока все раскрыты, до калькулятора
   надо листать пол-экрана.

   ЧТО НОВОГО В v5 (30.11.2026)

   РАСТЯГИВАНИЕ ЯЗЫЧКОМ (запрос: «если программа больше 10 строчек,
   приходится её перемещать — неудобно, может, можно растягивать
   панельку во всех вкладках»).

   Выбрано РУЧНОЕ растягивание, без авто-высоты: авто-режим пришлось бы
   отключать при каждом ручном движении, а поведение становилось бы
   непредсказуемым. Здесь всё просто и предсказуемо.

   1. Внизу каждой панели — язычок (полоска с рисками).
      Тянешь вниз — панель выше, вверх — ниже. Лимиты: 110 px снизу,
      92% высоты экрана сверху: страницу целиком панель не съедает.

   2. Вместе с панелью растут поля ввода (textarea) внутри неё.
      Без этого получилось бы пустое место: тело панели выросло,
      а поле осталось прежней высоты. Дельту движения получает каждое
      textarea; ниже 88 px не опускается.

   3. Высота запоминается в localStorage (ключ pmk61/panelh) отдельно
      для каждой панели: {asmPanel: {h: 320, ta: [240]}}. Сохраняется
      и высота тела, и высота полей — при возврате на страницу
      восстанавливается ровно то, что человек оставил.

   4. Двойной тап по язычку — сброс к высоте по умолчанию.
      На телефоне dblclick приходит не всегда, поэтому двойной тап
      считается самостоятельно: два касания подряд быстрее 380 мс
      и без заметного движения (меньше 6 px).

   5. В развёрнутой (⛶) и в свёрнутой панели язычок скрыт:
      развёрнутая и так на весь экран, свёрнутая показывает одну строку.

   6. Признак ручной высоты — data-hfixed="1" на панели. По нему CSS
      снимает ограничение max-height у тела и включает прокрутку.
      Сброс — атрибут убирается, панель возвращается к обычному виду.

   Ручная высота и сворачивание независимы: свернул, раскрыл — высота
   та же. И запоминание отдельное (pmk61/folded против pmk61/panelh).

   ЧТО БЫЛО В v4 (30.11.2026)

   1. КОПИРОВАНИЕ (⧉) — в шапке каждой панели.
      Что копируется:
        • если в панели есть поле ввода (textarea) и оно не пустое —
          его текст как есть, со всеми переводами строк;
        • иначе — всё видимое содержимое панели построчно (таблица
          разбора, листинг, журнал).
      Копирование идёт через navigator.clipboard, а где его нет —
      через скрытое поле и execCommand: на части мобильных браузеров
      первый путь закрыт без https и без жеста.

   2. КОПИРОВАНИЕ ЛИСТИНГА (#prog).
      #prog — не панель: это листинг из ui.js, который живёт всегда
      и перерисовывается через innerHTML = ''. Поэтому кнопка ⧉
      ставится не в шапку панели, а в его .prog-head, и возвращается
      туда после каждой перерисовки (MutationObserver). Текст
      собирается из строк .prow — «адрес · команда · код», без
      служебных значков.

   3. РАЗВОРОТ (⛶) — как у рамки «Карта программы».
      Тот же приём: position: fixed, панель на весь экран, повторное
      нажатие возвращает в поток, Esc тоже закрывает. Состояние
      разворота НЕ запоминается: после перезагрузки страница должна
      выглядеть как обычно.
      Развернуть свёрнутую панель нельзя — она сначала раскрывается.

   4. Кнопки в шапке идут в порядке: ▸ (свернуть) … [⧉] [⛶] справа.
      Сама шапка по-прежнему кликабельна: тап по заголовку сворачивает
      панель.

   ЧТО БЫЛО В v3

   Подгрузка projtag.js — строки проекта внизу лицевой панели.
   Сделано здесь, а не тегом в index.html, сознательно: index.html
   большой и набит историей версий. collapse.js подключается
   ПОСЛЕДНИМ, уже после появления .calc. Теперь тег стоит прямо
   в разметке, поэтому этот путь стал страховкой: вторая копия
   не создаётся (проверка по id).

   ЧТО БЫЛО В v2

   1. ТРЕУГОЛЬНИК ПОВОРАЧИВАЛСЯ НАОБОРОТ.
      В v1 поворот был привязан к data-folded="1" (свёрнуто), поэтому
      свёрнутая панель показывала раскрытый треугольник ▾, а раскрытая —
      закрытый ▸. Теперь база — ▸ (панель закрыта), а поворот на 90°
      включается при data-folded="0".

   2. РАЗВОРОТ ПРИ ФОКУСЕ ИЗ БИБЛИОТЕКИ.
      asm-editor.js: loadAsmToEditor(name, text) кладёт текст в поле
      и делает area.focus(). Если панель свёрнута, тело скрыто — человек
      жмёт «В редактор» и ничего не видит. Поэтому:
        • на панели слушается focusin — любой фокус внутри разворачивает;
        • у textarea подменяется focus(): сначала разворот, потом фокус.

   3. ПОДХВАТ ПОЗДНО СОЗДАННЫХ ПАНЕЛЕЙ.
      mount() в asm-editor.js вставляет #asmPanel перед #prog после того,
      как ui.js нарисовал калькулятор; ext61-ui.js строит extProg ещё
      позже. Вместо одного длинного интервала — MutationObserver на body
      с задержкой 60 мс плюс редкий страховочный интервал.

   ПОЧЕМУ ОТДЕЛЬНЫМ ФАЙЛОМ, А НЕ ПРАВКОЙ ПАНЕЛЕЙ

   asm-editor.js — 38 000 знаков, codes-panel.js и ext61-ui.js держат
   ссылки на свои поля в замыкании. Переписывать их ради кнопок
   в шапке и язычка — значит трогать рабочий код, который только что
   проверен прогонами (5040 и 1234). Слой находит панель по id, ставит
   в шапку кнопки и ПЕРЕМЕЩАЕТ содержимое в обёртку. Перемещение узлов
   ссылок не ломает: asm-editor продолжает работать со своим textarea,
   ext61-ui пишет в свой body, панель кодов — в свой listBox.

   ЧТО СВОРАЧИВАЕТСЯ И ПО УМОЛЧАНИЮ

     asmPanel   «Ассемблер: текст → память»      раскрыт
     codesPanel «Коды и нажатия: текст → память»  свёрнут
     extProg    «Листинг расширения»              свёрнут
     extJumpLog «Переходы банков и страниц»       свёрнут

   В СВЁРНУТОМ ВИДЕ ВИДНА СВОДКА

   Шапка листинга расширения (.prog-head) остаётся на экране целиком,
   а в ней живёт info из ext61-ui.js: «F0: 0 · занято 7 из 105 ·
   банк 0 · страница 0». Свёрнутая панель — одна строка с главным
   числом, а не пустая полоска.

   ГДЕ ЗАПОМИНАЕТСЯ

   localStorage, ключ pmk61/folded: {codesPanel:true, extProg:true, …}.
   Ключ отдельный от pmk61/codesrc и pmk61/asmsrc: сворачивание
   не зависит от того, что лежит в полях. Разворот на весь экран
   не запоминается намеренно.
   Высота панелей — свой ключ pmk61/panelh, см. v5.

   ЧЕГО СЛОЙ НЕ ДЕЛАЕТ

   Не пересобирает DOM панелей, не знает про их кнопки, не трогает
   значения полей и не меняет память калькулятора.
   ========================================================= */
(function (global) {
  'use strict';

  var KEY = 'pmk61/folded';
  var HKEY = 'pmk61/panelh';

  /* Панели по id и их состояние по умолчанию. */
  var PANELS = [
    { id: 'asmPanel', folded: false },
    { id: 'codesPanel', folded: true },
    { id: 'extProg', folded: true },
    { id: 'extJumpLog', folded: true }
  ];

  var state = null;
  var heights = null;
  var cssDone = false;
  var busy = false;
  var debounceTimer = null;
  var fullId = null;

  /* ---------- состояние ---------- */

  function loadState() {
    if (state) return state;
    state = {};
    try {
      var raw = global.localStorage.getItem(KEY);
      var o = raw ? JSON.parse(raw) : null;
      if (o && typeof o === 'object' && !Array.isArray(o)) state = o;
    } catch (e) { state = {}; }
    return state;
  }

  function saveState() {
    try { global.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function defFold(id) {
    for (var i = 0; i < PANELS.length; i++) {
      if (PANELS[i].id === id) return !!PANELS[i].folded;
    }
    return false;
  }

  function isFolded(id) {
    var s = loadState();
    return (typeof s[id] === 'boolean') ? s[id] : defFold(id);
  }

  function setFolded(id, v) {
    loadState();
    state[id] = !!v;
    saveState();
    paintPanel(id);
  }

  /* ---------- высоты панелей ---------- */

  function loadHeights() {
    if (heights) return heights;
    heights = {};
    try {
      var raw = global.localStorage.getItem(HKEY);
      var o = raw ? JSON.parse(raw) : null;
      if (o && typeof o === 'object' && !Array.isArray(o)) heights = o;
    } catch (e) { heights = {}; }
    return heights;
  }

  function saveHeights() {
    try { global.localStorage.setItem(HKEY, JSON.stringify(heights)); } catch (e) {}
  }

  /* Предел высоты: страницу целиком панель не забирает. */
  function maxH() {
    var vh = global.innerHeight || 640;
    return Math.max(160, Math.round(vh * 0.92));
  }

  function applyBodyHeight(panel, h) {
    var body = panel.querySelector('.pmk-fold-body');
    if (!body) return null;
    panel.dataset.hfixed = '1';
    body.style.height = h + 'px';
    body.style.maxHeight = 'none';
    body.style.overflow = 'auto';
    return body;
  }

  function applySavedH(panel, id) {
    var all = loadHeights();
    var rec = all[id];
    if (!rec || !rec.h) return;
    var body = applyBodyHeight(panel, rec.h);
    if (!body) return;
    if (rec.ta && rec.ta.length) {
      var tas = body.querySelectorAll('textarea');
      for (var i = 0; i < tas.length && i < rec.ta.length; i++) {
        if (rec.ta[i]) tas[i].style.height = rec.ta[i] + 'px';
      }
    }
  }

  function storeH(panel, id) {
    var body = panel.querySelector('.pmk-fold-body');
    if (!body) return;
    var tas = body.querySelectorAll('textarea');
    var ta = [];
    for (var i = 0; i < tas.length; i++) ta.push(tas[i].offsetHeight);
    loadHeights();
    heights[id] = { h: body.offsetHeight, ta: ta };
    saveHeights();
  }

  function resetH(panel, id) {
    var body = panel.querySelector('.pmk-fold-body');
    if (body) {
      body.style.height = '';
      body.style.maxHeight = '';
      body.style.overflow = '';
    }
    var tas = body ? body.querySelectorAll('textarea') : [];
    for (var i = 0; i < tas.length; i++) tas[i].style.height = '';
    delete panel.dataset.hfixed;
    loadHeights();
    delete heights[id];
    saveHeights();
    hint('Высота панели сброшена.');
  }

  /* ---------- подсказки ---------- */

  function hint(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) {}
    }
  }

  function toast(msg, kind) {
    if (global.MKUI && typeof global.MKUI.toast === 'function') {
      try { global.MKUI.toast(msg, kind || 'ok', 5000); return; } catch (e) {}
    }
    if (global.MKSHELF && typeof global.MKSHELF.toast === 'function') {
      try { global.MKSHELF.toast(msg, kind || 'ok', 5000); return; } catch (e) {}
    }
    hint(msg);
  }

  /* ---------- стили ---------- */

  function injectCss() {
    if (cssDone || document.getElementById('pmkFoldCss')) { cssDone = true; return; }
    var st = document.createElement('style');
    st.id = 'pmkFoldCss';
    st.textContent = [
      '.pmk-fold-head{display:flex;align-items:center;gap:8px;cursor:pointer;',
        '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
      '.pmk-fold-head h3{margin:0;flex:1;min-width:0}',
      '.pmk-fold-btn{flex:none;width:30px;height:30px;display:inline-flex;align-items:center;',
        'justify-content:center;padding:0;border:1px solid rgba(127,127,127,.45);',
        'border-radius:9px;background:transparent;color:inherit;font-size:13px;line-height:1;',
        'transition:transform .15s ease;-webkit-tap-highlight-color:transparent}',
      '.pmk-fold-btn:focus:not(:focus-visible){outline:none}',

      /* Кнопки копирования и разворота: та же форма, что у треугольника,
         но сжиматься не должны — панель узкая. */
      '.pmk-tool-btn{flex:none;width:30px;height:30px;display:inline-flex;align-items:center;',
        'justify-content:center;padding:0;border:1px solid rgba(127,127,127,.45);',
        'border-radius:9px;background:transparent;color:inherit;font-size:14px;line-height:1;',
        'cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.pmk-tool-btn:active{background:rgba(127,127,127,.18)}',
      '.pmk-tool-btn:focus:not(:focus-visible){outline:none}',

      /* Свёрнуто: тела нет, треугольник смотрит вправо (▸). */
      '.pmk-fold[data-folded="1"] > .pmk-fold-body{display:none}',
      /* Развёрнуто: тот же треугольник повёрнут вниз (▾). */
      '.pmk-fold[data-folded="0"] > .pmk-fold-head .pmk-fold-btn{transform:rotate(90deg)}',
      /* Строка панели не должна «дёргаться» на тап. */
      '.pmk-fold > .pmk-fold-head{min-height:32px}',

      /* ЯЗЫЧОК РАСТЯГИВАНИЯ (v5): полоска под телом панели.
         touch-action: none — иначе браузер забирает движение себе
         и вместо растягивания получается прокрутка страницы. */
      '.pmk-grip{flex:none;height:18px;margin-top:2px;display:flex;align-items:center;',
        'justify-content:center;cursor:ns-resize;touch-action:none;',
        '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
      '.pmk-grip::before{content:"";width:46px;height:4px;border-radius:2px;',
        'background:rgba(127,127,127,.5)}',
      '.pmk-grip:active::before{background:rgba(127,127,127,.85)}',
      /* Свёрнутая и развёрнутая панель язычок не показывает:
         одна — строка, другая — уже весь экран. */
      '.pmk-fold[data-folded="1"] > .pmk-grip{display:none}',
      '.pmk-fold.is-full > .pmk-grip{display:none}',
      /* Ручная высота: тело больше не ограничено по максимуму и само
         прокручивается, если содержимое не поместилось. */
      '.pmk-fold[data-hfixed="1"] > .pmk-fold-body{max-height:none;overflow:auto}',

      /* Разворот на весь экран — тот же приём, что у рамки «Карта»:
         position: fixed поверх страницы, z-index ниже библиотеки (9999). */
      '.pmk-fold.is-full{position:fixed;inset:0;z-index:1200;margin:0;border:0;border-radius:0;',
        'display:flex;flex-direction:column;padding:10px;overflow:auto;',
        'background:var(--bg,#eae6d8);box-shadow:0 0 0 100vmax rgba(0,0,0,.35)}',
      '.pmk-fold.is-full > .pmk-fold-body{flex:1 1 auto;min-height:0;overflow:auto}',
      '.pmk-fold.is-full > .pmk-fold-head{padding:2px 2px 0;margin-bottom:6px}',

      /* Кнопка копирования листинга в шапке #prog (это не панель,
         но окно с программой — просили именно про такие). */
      '.pmk-prog-copy{flex:none;width:26px;height:26px;display:inline-flex;align-items:center;',
        'justify-content:center;padding:0;border:1px solid rgba(127,127,127,.45);',
        'border-radius:8px;background:transparent;color:inherit;font-size:13px;line-height:1;',
        'cursor:pointer;-webkit-tap-highlight-color:transparent}'
    ].join('');
    document.head.appendChild(st);
    cssDone = true;
  }

  /* ---------- копирование ---------- */

  /* Текст панели для копирования. Порядок такой:
     1) поля ввода — их значение как есть (человек набирал именно его);
     2) если полей нет или они пусты — всё видимое содержимое построчно
        (таблица разбора, листинг, журнал переходов). */
  function panelText(panel) {
    if (!panel) return '';

    var areas = panel.querySelectorAll('textarea');
    var parts = [];
    for (var i = 0; i < areas.length; i++) {
      var v = String(areas[i].value == null ? '' : areas[i].value);
      if (v.trim()) parts.push(v);
    }
    if (parts.length) return parts.join('\n\n').replace(/\s+$/, '');

    var body = panel.querySelector('.pmk-fold-body') || panel;
    var text = '';
    try { text = body.innerText || ''; } catch (e) { text = ''; }
    if (!text) text = body.textContent || '';
    return String(text).replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').trim();
  }

  /* Листинг на вкладке «Код» (#prog) — строки трёх колонок:
     адрес, команда, код. Собираем чистым текстом, без значков
     «▸» и без подсветки текущей строки. */
  function progText() {
    var prog = document.getElementById('prog');
    if (!prog) return '';
    var rows = prog.querySelectorAll('.prow');
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var a = rows[i].querySelector('.paddr');
      var l = rows[i].querySelector('.plabel');
      var c = rows[i].querySelector('.pcode');
      var parts = [];
      if (a && a.textContent.trim()) parts.push(a.textContent.trim());
      if (l && l.textContent.trim()) parts.push(l.textContent.trim());
      if (c && c.textContent.trim()) parts.push(c.textContent.trim());
      if (parts.length) out.push(parts.join('  '));
    }
    if (out.length) return out.join('\n');
    return String(prog.innerText || prog.textContent || '').trim();
  }

  /* Запасной путь: на мобильных без https (или без жеста)
     navigator.clipboard закрыт, а execCommand работает. */
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    var ok = false;
    try {
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text, what) {
    if (!text) {
      hint('В этом окне пока нечего копировать — оно пустое.');
      return false;
    }

    var label = what || 'Скопировано';
    var okText = label + ' · ' + text.length + ' зн.';

    if (global.navigator && global.navigator.clipboard &&
        typeof global.navigator.clipboard.writeText === 'function') {
      try {
        global.navigator.clipboard.writeText(text).then(function () {
          toast(okText);
        }, function () {
          if (legacyCopy(text)) toast(okText);
          else hint('Браузер не дал скопировать. Выдели текст и скопируй вручную.');
        });
        return true;
      } catch (e) { /* уходим в запасной путь */ }
    }

    if (legacyCopy(text)) { toast(okText); return true; }
    hint('Браузер не дал скопировать. Выдели текст и скопируй вручную.');
    return false;
  }

  /* ---------- кнопки шапки ---------- */

  function makeButton() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pmk-fold-btn';
    btn.textContent = '▸';
    btn.setAttribute('aria-label', 'Свернуть или развернуть панель');
    return btn;
  }

  function makeToolBtn(glyph, title, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pmk-tool-btn';
    b.textContent = glyph;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', function (ev) {
      ev.stopPropagation();
      onClick(b);
    });
    return b;
  }

  /* ---------- язычок растягивания ---------- */

  function makeGrip(panel, id) {
    if (panel.querySelector('.pmk-grip')) {
      applySavedH(panel, id);
      return;
    }

    var g = document.createElement('div');
    g.className = 'pmk-grip';
    g.title = 'Потяни, чтобы изменить высоту · двойной тап — сброс';
    g.setAttribute('role', 'separator');
    g.setAttribute('aria-label', 'Изменить высоту панели');

    var drag = null;
    var lastTap = 0;

    g.addEventListener('pointerdown', function (e) {
      if (panel.classList.contains('is-full') || isFolded(id)) return;
      var body = panel.querySelector('.pmk-fold-body');
      if (!body) return;
      e.preventDefault();
      try { g.setPointerCapture(e.pointerId); } catch (err) {}

      /* Запоминаем стартовые высоты: тела и каждого поля ввода.
         Дальше каждое поле растёт на ту же дельту — иначе выросшая
         панель показала бы пустое место вместо текста. */
      var tas = body.querySelectorAll('textarea');
      var list = [];
      for (var i = 0; i < tas.length; i++) {
        list.push({ el: tas[i], h: tas[i].offsetHeight });
      }
      drag = { y0: e.clientY, h0: body.offsetHeight, moved: 0, tas: list };
    });

    g.addEventListener('pointermove', function (e) {
      if (!drag) return;
      e.preventDefault();
      var dy = e.clientY - drag.y0;
      if (Math.abs(dy) > drag.moved) drag.moved = Math.abs(dy);
      var nh = Math.max(110, Math.min(drag.h0 + dy, maxH()));
      if (!applyBodyHeight(panel, nh)) return;
      for (var i = 0; i < drag.tas.length; i++) {
        var o = drag.tas[i];
        o.el.style.height = Math.max(88, o.h + dy) + 'px';
      }
    });

    function end() {
      if (!drag) return;
      var moved = drag.moved;
      drag = null;
      storeH(panel, id);

      /* Двойной тап по язычку — сброс высоты. Считаем сами: на телефоне
         dblclick приходит не всегда. Тап без движения — короче 6 px. */
      var now = Date.now();
      if (moved < 6) {
        if (now - lastTap < 380) { lastTap = 0; resetH(panel, id); }
        else lastTap = now;
      } else {
        lastTap = 0;
      }
    }

    g.addEventListener('pointerup', end);
    g.addEventListener('pointercancel', end);
    g.addEventListener('dblclick', function () { resetH(panel, id); });

    panel.appendChild(g);
    applySavedH(panel, id);
  }

  /* ---------- разворот ---------- */

  function setFull(id, v) {
    var panel = document.getElementById(id);
    if (!panel) return;

    if (v) {
      /* Развёрнутая свёрнутая панель показала бы пустой экран. */
      if (isFolded(id)) setFolded(id, false);
      if (fullId && fullId !== id) setFull(fullId, false);
      fullId = id;
    } else {
      if (fullId === id) fullId = null;
    }

    panel.classList.toggle('is-full', !!v);
    var b = panel.querySelector('.pmk-tool-btn[data-tool="full"]');
    if (b) {
      b.textContent = v ? '⤡' : '⛶';
      b.title = v ? 'Вернуть в рамку' : 'Развернуть на весь экран';
      b.setAttribute('aria-label', b.title);
    }
  }

  function closeFull() {
    if (fullId) setFull(fullId, false);
  }

  /* ---------- разворот изнутри ---------- */

  /* Библиотека зовёт area.focus() на свёрнутой панели. Сначала
     разворачиваем, потом отдаём фокус настоящему focus(). */
  function hookInside(panel, id) {
    if (panel.dataset.pmkFoldFocus === '1') return;
    panel.dataset.pmkFoldFocus = '1';

    panel.addEventListener('focusin', function () {
      if (isFolded(id)) setFolded(id, false);
    });

    var area = panel.querySelector('textarea');
    if (area && typeof area.focus === 'function' && !area.__pmkFocusPatched) {
      var orig = area.focus;
      area.__pmkFocusPatched = true;
      area.focus = function () {
        if (isFolded(id)) setFolded(id, false);
        return orig.apply(area, arguments);
      };
    }
  }

  /* ---------- шапка и тело ---------- */

  /* Заголовок панели: у asm-editor и codes-panel это <h3>, у листингов
     ext61-ui — div.prog-head с названием и сводкой внутри. */
  function findHead(panel) {
    var h3 = null;
    var progHead = null;
    for (var i = 0; i < panel.children.length; i++) {
      var ch = panel.children[i];
      if (!h3 && ch.tagName === 'H3') h3 = ch;
      if (!progHead && ch.classList && ch.classList.contains('prog-head')) progHead = ch;
    }
    return { h3: h3, progHead: progHead };
  }

  /* Тело: всё, кроме шапки. Один раз оборачивается в div.pmk-fold-body,
     дальше панель может перерисовывать его как хочет. */
  function ensureBody(panel, head) {
    var body = null;
    for (var i = 0; i < panel.children.length; i++) {
      var ch = panel.children[i];
      if (ch.classList && ch.classList.contains('pmk-fold-body')) { body = ch; break; }
    }
    if (body) return body;

    body = document.createElement('div');
    body.className = 'pmk-fold-body';

    var moved = [];
    for (var j = 0; j < panel.children.length; j++) {
      var c = panel.children[j];
      if (c === head) continue;
      moved.push(c);
    }

    panel.appendChild(body);
    for (var k = 0; k < moved.length; k++) body.appendChild(moved[k]);
    return body;
  }

  /* ---------- одна панель ---------- */

  function paintPanel(id) {
    var panel = document.getElementById(id);
    if (!panel) return false;

    if (panel.dataset && panel.dataset.pmkFold === '1') {
      applyFlag(panel, id);
      makeGrip(panel, id);
      return true;
    }

    injectCss();

    var found = findHead(panel);
    var head = null;

    if (found.h3) {
      /* Свой div-шапка: кнопка слева, заголовок справа. h3 остаётся
         настоящим h3 — стили панели (margin, размер) не разъезжаются. */
      head = document.createElement('div');
      head.className = 'pmk-fold-head';
      panel.insertBefore(head, found.h3);
      head.appendChild(found.h3);
    } else if (found.progHead) {
      /* Шапку листинга не оборачиваем: внутри неё сводка, которую
         в свёрнутом виде надо видеть. Просто добавляем кнопки. */
      head = found.progHead;
      head.classList.add('pmk-fold-head');
    } else {
      /* Ни заголовка, ни шапки — панель ещё не достроена, зайдём позже. */
      return false;
    }

    if (!head.querySelector('button.pmk-fold-btn')) {
      head.insertBefore(makeButton(), head.firstChild);
    }

    /* Копирование и разворот — в конец шапки, справа. */
    if (!head.querySelector('.pmk-tool-btn[data-tool="copy"]')) {
      var bCopy = makeToolBtn('⧉', 'Копировать всё содержимое', function () {
        copyText(panelText(panel), 'Скопировано');
      });
      bCopy.setAttribute('data-tool', 'copy');
      head.appendChild(bCopy);
    }
    if (!head.querySelector('.pmk-tool-btn[data-tool="full"]')) {
      var bFull = makeToolBtn('⛶', 'Развернуть на весь экран', function () {
        setFull(id, !panel.classList.contains('is-full'));
      });
      bFull.setAttribute('data-tool', 'full');
      head.appendChild(bFull);
    }

    ensureBody(panel, head);

    panel.classList.add('pmk-fold');
    panel.dataset.pmkFold = '1';

    head.addEventListener('click', function (ev) {
      /* Кнопки и поля внутри шапки живут своей жизнью — не переключаем. */
      var t = ev.target;
      if (t && t.closest && t.closest('button.pmk-fold-btn')) { /* это наша кнопка */ }
      else if (t && t.closest && t.closest('button,a,input,select,textarea')) return;
      setFolded(id, !isFolded(id));
    });

    hookInside(panel, id);
    applyFlag(panel, id);
    makeGrip(panel, id);
    return true;
  }

  function applyFlag(panel, id) {
    var folded = isFolded(id);
    panel.dataset.folded = folded ? '1' : '0';
    var btn = panel.querySelector('.pmk-fold-btn');
    if (btn) {
      btn.setAttribute('aria-expanded', folded ? 'false' : 'true');
      btn.title = folded ? 'Развернуть' : 'Свернуть';
    }
  }

  function paint() {
    if (busy) return 0;
    busy = true;
    var done = 0;
    try {
      for (var i = 0; i < PANELS.length; i++) {
        if (paintPanel(PANELS[i].id)) done++;
      }
    } finally { busy = false; }
    return done;
  }

  function paintSoon() {
    if (debounceTimer) return;
    debounceTimer = setTimeout(function () {
      debounceTimer = null;
      paint();
      ensureProgCopy();
    }, 60);
  }

  /* ---------- копирование листинга #prog ----------
     #prog — не панель: его перерисовывает renderProgram() из ui.js
     через innerHTML = '', поэтому кнопка ставится в .prog-head заново
     после каждой отрисовки. Наблюдатель дешёвый: панель маленькая. */
  function ensureProgCopy() {
    var prog = document.getElementById('prog');
    if (!prog) return false;
    var head = prog.querySelector('.prog-head');
    if (!head) return false;
    if (head.querySelector('.pmk-prog-copy')) return true;

    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pmk-prog-copy';
    b.textContent = '⧉';
    b.title = 'Копировать листинг';
    b.setAttribute('aria-label', 'Копировать листинг');
    b.addEventListener('click', function (ev) {
      ev.stopPropagation();
      copyText(progText(), 'Листинг скопирован');
    });
    head.appendChild(b);
    return true;
  }

  function watchProg() {
    var prog = document.getElementById('prog');
    if (!prog || typeof MutationObserver === 'undefined') return;
    if (prog.dataset.pmkCopyWatch === '1') return;
    prog.dataset.pmkCopyWatch = '1';
    try {
      var mo = new MutationObserver(function () { ensureProgCopy(); });
      mo.observe(prog, { childList: true, subtree: false });
    } catch (e) {}
    ensureProgCopy();
  }

  /* ---------- строка проекта ---------- */

  function loadProjTag() {
    if (document.getElementById('projtagJs')) return;
    var s = document.createElement('script');
    s.id = 'projtagJs';
    s.src = 'projtag.js?v=1';
    document.head.appendChild(s);
  }

  /* ---------- запуск ---------- */

  function watchNewPanels() {
    if (typeof MutationObserver === 'undefined') return;
    try {
      var mo = new MutationObserver(paintSoon);
      mo.observe(document.body, { childList: true, subtree: false });
    } catch (e) {}
  }

  function boot() {
    injectCss();
    paint();
    watchNewPanels();
    watchProg();
    loadProjTag();

    /* Страховка на случай, если панель вставили внутрь уже существующего
       узла (subtree:false её не увидит) — редкий опрос, дешёвый. */
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      var done = paint();
      ensureProgCopy();
      if (done >= PANELS.length || tries > 60) clearInterval(t);
    }, 500);

    /* Смена вкладок и полный reset ядра не пересоздают панели, но после
       reset ext61-ui может позвать ensureBox заново — лишняя проверка
       не повредит: paint() идемпотентна. */
    document.addEventListener('click', function () { paintSoon(); }, true);

    /* Esc возвращает развёрнутую панель в поток. */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && fullId) closeFull();
    });

    /* Поворот экрана: ручная высота в пикселях могла стать больше
       нового экрана — подрезаем до предела, запомненное не теряем. */
    global.addEventListener('orientationchange', function () {
      var lim = maxH();
      loadHeights();
      var ids = Object.keys(heights);
      for (var i = 0; i < ids.length; i++) {
        var rec = heights[ids[i]];
        if (!rec || !rec.h || rec.h <= lim) continue;
        var p = document.getElementById(ids[i]);
        if (p) applyBodyHeight(p, lim);
        rec.h = lim;
      }
      saveHeights();
    });
  }

  global.MKFold = {
    version: 5,
    paint: paint,
    isFolded: isFolded,
    setFolded: setFolded,
    open: function (id) { setFolded(id, false); },
    close: function (id) { setFolded(id, true); },
    toggle: function (id) { setFolded(id, !isFolded(id)); },
    openAll: function () {
      for (var i = 0; i < PANELS.length; i++) setFolded(PANELS[i].id, false);
    },
    closeAll: function () {
      for (var i = 0; i < PANELS.length; i++) setFolded(PANELS[i].id, true);
    },
    full: function (id, v) { setFull(id, !!v); },
    fullId: function () { return fullId; },
    closeFull: closeFull,
    copy: function (id) {
      var p = document.getElementById(id);
      return copyText(panelText(p), 'Скопировано');
    },
    copyProg: function () { return copyText(progText(), 'Листинг скопирован'); },
    progText: progText,
    panelText: function (id) { return panelText(document.getElementById(id)); },

    /* Ручная высота: height('asmPanel', 380), height('asmPanel', 0) — сброс. */
    height: function (id, px) {
      var p = document.getElementById(id);
      if (!p) return false;
      var n = Number(px);
      if (!n || n < 0) { resetH(p, id); return true; }
      applyBodyHeight(p, Math.max(110, Math.min(n, maxH())));
      storeH(p, id);
      return true;
    },
    resetHeight: function (id) {
      var p = document.getElementById(id);
      if (p) resetH(p, id);
    },
    heights: function () { return loadHeights(); },

    ids: function () {
      var out = [];
      for (var i = 0; i < PANELS.length; i++) out.push(PANELS[i].id);
      return out;
    }
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : this);
