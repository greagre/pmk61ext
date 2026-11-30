/* =========================================================
   pmk61ext / collapse.js  (v6, 30.11.2026)

   СВОРАЧИВАНИЕ ПАНЕЛЕЙ + (только для ассемблера и кодов)
   КОПИРОВАНИЕ, РАЗВОРОТ И РАСТЯГИВАНИЕ

   ЧТО НОВОГО В v6 (30.11.2026)

   ОТКАТ ДОБАВОК В ЛИСТИНГАХ (запрос: «с листингами что-то напортачили,
   ужасно смотрится, в листингах нужно отменить все эти добавки,
   невозможно их потом свернуть»).

   Причина была в устройстве листингов. extProg и extJumpLog устроены
   не так, как панели ассемблера и кодов:
     • у них СВОЯ шапка div.prog-head, внутри которой живёт сводка
       «занято N из 105 · банк · страница»;
     • внутри — свой контейнер со своей прокруткой и своим заголовком-
       прилипалой.

   Мой слой вставлял кнопки ⧉ и ⛶ прямо в эту шапку — в неё, рассчитанную
   на название и сводку. Кнопки наезжали на строки листинга, а заданная
   телу высота вместе с overflow обрезала список: на экране оставалась
   шапка и строка сводки, самих строк не было.

   Теперь у панелей есть два независимых признака:
     tools — копирование ⧉ и разворот ⛶ в шапке
     grip  — язычок растягивания высоты

   Для листингов оба выключены: остаётся только треугольник
   сворачивания, ровно как было до всех добавок.

     asmPanel    «Ассемблер»       tools: да   grip: да
     codesPanel  «Коды и нажатия»  tools: да   grip: да
     extProg     «Листинг расширения»  tools: нет  grip: нет
     extJumpLog  «Переходы банков»     tools: нет  grip: нет

   Старые сохранённые высоты листингов при запуске выбрасываются:
   иначе панель осталась бы обрезанной с прошлого раза, когда язычок
   ещё был. Это единственное место, где слой сам трогает localStorage
   (ключ pmk61/panelh), и только чтобы убрать свои же записи.

   ЯЗЫЧОК СТАЛ ЗАМЕТНЕЕ (запрос: «не вижу этих штучек, которые должны
   вытягивать текст»). Было: полоска 46×4 бледно-серым, почти невидимая
   на бежевом. Стало: полоска 64×7 потемнее, зона захвата 24 px в высоту,
   при нажатии темнеет ещё. Подсказка при долгом нажатии прежняя.

   ЧТО БЫЛО В v5

   Ручное растягивание язычком. Авто-высоту не делали: она конфликтует
   с ручной и ведёт себя непредсказуемо.

   1. Внизу панели — язычок. Тянешь вниз — панель выше, вверх — ниже.
      Лимиты: 110 px снизу, 92% высоты экрана сверху.
   2. Вместе с панелью растут поля ввода (textarea): дельту движения
      получает каждое, ниже 88 px не опускается. Иначе выросшая панель
      показала бы пустое место вместо текста.
   3. Высота запоминается в localStorage (pmk61/panelh) отдельно
      для каждой панели.
   4. Двойной тап по язычку — сброс к высоте по умолчанию.
      Считается сам: два касания быстрее 380 мс без заметного движения.
   5. В развёрнутой и свёрнутой панели язычок скрыт.
   6. Признак ручной высоты — data-hfixed="1"; по нему CSS снимает
      ограничение max-height и включает прокрутку.

   ЧТО БЫЛО В v4

   1. КОПИРОВАНИЕ (⧉) в шапке панели: текст поля ввода, а если его нет
      или оно пустое — всё видимое содержимое построчно. Через
      navigator.clipboard, а где его нет — через скрытое поле и
      execCommand (на мобильных без https первый путь закрыт).
   2. КОПИРОВАНИЕ ЛИСТИНГА #prog (это не панель, а листинг из ui.js):
      кнопка живёт в его .prog-head и возвращается туда после каждой
      перерисовки — следит MutationObserver. ЭТО ОСТАВЛЕНО: к #prog
      претензий не было.
   3. РАЗВОРОТ (⛶) на весь экран тем же приёмом, что у рамки «Карта»:
      position: fixed, Esc возвращает. Состояние не запоминается.
   4. Порядок кнопок в шапке: ▸ … [⧉] [⛶] справа. Шапка кликабельна.

   ЧТО БЫЛО В v3

   Подгрузка projtag.js — строки проекта внизу лицевой панели (страховка:
   тег уже стоит в разметке, вторая копия не создаётся).

   ЧТО БЫЛО В v2

   1. Треугольник поворачивается правильно: база ▸, поворот при
      data-folded="0".
   2. Панель разворачивается при фокусе из библиотеки (loadAsmToEditor
      зовёт area.focus() на свёрнутой панели).
   3. Поздно созданные панели ловятся MutationObserver + редким опросом.

   ПОЧЕМУ ОТДЕЛЬНЫМ ФАЙЛОМ, А НЕ ПРАВКОЙ ПАНЕЛЕЙ

   asm-editor.js — 38 000 знаков, codes-panel.js и ext61-ui.js держат
   ссылки на свои поля в замыкании. Слой находит панель по id, ставит
   в шапку кнопки и перемещает содержимое в обёртку. Перемещение узлов
   ссылок не ломает: панели продолжают работать со своими элементами.

   ЧТО СВОРАЧИВАЕТСЯ И ПО УМОЛЧАНИЮ

     asmPanel    «Ассемблер: текст → память»       раскрыт
     codesPanel  «Коды и нажатия: текст → память»  свёрнут
     extProg     «Листинг расширения»              свёрнут
     extJumpLog  «Переходы банков и страниц»       свёрнут

   В свёрнутом виде видна сводка: шапка листинга расширения остаётся
   на экране целиком, вместе с «занято N из 105 · банк · страница».

   ГДЕ ЗАПОМИНАЕТСЯ

   Сворачивание — pmk61/folded. Высота панелей — pmk61/panelh (только
   ассемблер и коды). Разворот на весь экран не запоминается намеренно.

   ЧЕГО СЛОЙ НЕ ДЕЛАЕТ

   Не пересобирает DOM панелей, не знает про их кнопки, не трогает
   значения полей и не меняет память калькулятора.
   ========================================================= */
(function (global) {
  'use strict';

  var KEY = 'pmk61/folded';
  var HKEY = 'pmk61/panelh';

  /* Панели по id, состояние по умолчанию и что им разрешено.

     tools — копирование ⧉ и разворот ⛶ в шапке.
     grip  — язычок растягивания высоты.

     Листингам (extProg, extJumpLog) оба запрещены: у них своя шапка
     со сводкой и свой внутренний скролл, посторонние кнопки и высота
     ломали вид. Им оставлено только сворачивание — как было. */
  var PANELS = [
    { id: 'asmPanel', folded: false, tools: true, grip: true },
    { id: 'codesPanel', folded: true, tools: true, grip: true },
    { id: 'extProg', folded: true, tools: false, grip: false },
    { id: 'extJumpLog', folded: true, tools: false, grip: false }
  ];

  var state = null;
  var heights = null;
  var cssDone = false;
  var busy = false;
  var debounceTimer = null;
  var fullId = null;

  /* ---------- описание панели ---------- */

  function panelDef(id) {
    for (var i = 0; i < PANELS.length; i++) {
      if (PANELS[i].id === id) return PANELS[i];
    }
    return {};
  }

  function toolsOn(id) { return !!panelDef(id).tools; }
  function gripOn(id) { return !!panelDef(id).grip; }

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
    return !!panelDef(id).folded;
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

  /* v6: у листингов язычка больше нет, значит и запомненной высоты быть
     не должно. Иначе после обновления панель осталась бы обрезанной
     с того раза, когда язычок ещё показывался. Убираем только свои же
     записи — чужих ключей функция не касается. */
  function dropHeightsForNoGrip() {
    loadHeights();
    var changed = false;
    for (var i = 0; i < PANELS.length; i++) {
      if (PANELS[i].grip) continue;
      if (heights[PANELS[i].id]) {
        delete heights[PANELS[i].id];
        changed = true;
      }
    }
    if (changed) saveHeights();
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
    if (!gripOn(id)) return;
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
    if (!gripOn(id)) return;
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

      /* ЯЗЫЧОК РАСТЯГИВАНИЯ (v6: заметнее).
         Было 46×4 бледно-серым — на бежевом корпусе почти не находился.
         Теперь 64×7, темнее, зона захвата 24 px по высоте (палец
         попадает без прицеливания). touch-action: none обязателен:
         иначе браузер забирает движение себе и вместо растягивания
         получается прокрутка страницы. */
      '.pmk-grip{flex:none;height:24px;margin-top:2px;display:flex;align-items:center;',
        'justify-content:center;cursor:ns-resize;touch-action:none;',
        '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
      '.pmk-grip::before{content:"";width:64px;height:7px;border-radius:4px;',
        'background:rgba(90,80,55,.55);box-shadow:0 1px 0 rgba(255,255,255,.5) inset}',
      '.pmk-grip:active::before{background:rgba(90,80,55,.95)}',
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
     2) если полей нет или они пусты — всё видимое содержимое построчно. */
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
    if (!gripOn(id)) return;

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
    if (!toolsOn(id)) return;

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
         в свёрнутом виде надо видеть. Просто добавляем треугольник. */
      head = found.progHead;
      head.classList.add('pmk-fold-head');
    } else {
      /* Ни заголовка, ни шапки — панель ещё не достроена, зайдём позже. */
      return false;
    }

    if (!head.querySelector('button.pmk-fold-btn')) {
      head.insertBefore(makeButton(), head.firstChild);
    }

    /* Копирование и разворот — только там, где разрешено (v6).
       В листингах их нет: шапка .prog-head рассчитана на название
       и сводку, посторонние кнопки наезжали на строки списка. */
    if (toolsOn(id)) {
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
    }

    ensureBody(panel, head);

    panel.classList.add('pmk-fold');
    panel.dataset.pmkFold = '1';

    head.addEventListener('click', function (ev) {
      /* Кнопки и поля внутри шапки живут своей жизнью — не переключаем. */
      var t = ev.target;
      if (t && t.closest && t.closest('button,a,input,select,textarea')) return;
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
    dropHeightsForNoGrip();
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
    version: 6,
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
    tools: function (id) { return toolsOn(id); },
    grip: function (id) { return gripOn(id); },

    /* Ручная высота: height('asmPanel', 380), height('asmPanel', 0) — сброс. */
    height: function (id, px) {
      if (!gripOn(id)) return false;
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
      if (p && gripOn(id)) resetH(p, id);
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
