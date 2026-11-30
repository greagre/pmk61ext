/* =========================================================
   pmk61ext / collapse.js  (v13, 30.11.2026)

   СВОРАЧИВАНИЕ ПАНЕЛЕЙ + (только для ассемблера и кодов)
   КОПИРОВАНИЕ, РАЗВОРОТ И РАСТЯГИВАНИЕ

   ЗАПРОС, ИЗ КОТОРОГО ВЫРОСЛА v12

   «Я не это имел в виду. Просто заголовок над всеми листингами —
   слово "Листинги", такая же по размеру надпись, можно в овальчике,
   как "Карта" и "Коды и нажатия". Сворачивание мне было не нужно,
   лишние раскрывашки-закрывашки убери».

   ЗАПРОС, ИЗ КОТОРОГО ВЫРОСЛА v13

   «Остался значок в первом листинге разворачивание, и всё-таки
   наверное лучше когда слово листинги фон у него будет такой же
   как и у всех остальных частей вкладки коды».

   ЧТО СДЕЛАНО

   1. ЛИСТИНГИ ПОЛНОСТЬЮ ВЫВЕДЕНЫ ИЗ СВОРАЧИВАНИЯ.
      extProg («Листинг расширения») и extJumpLog («Переходы банков
      и страниц») не в таблице PANELS: слой их не оборачивает,
      не рисует им треугольник и не помнит состояние. Они выглядят
      и ведут себя ровно так, как их строит ext61-ui.js — со своей
      родной шапкой .prog-head и без единой добавки от collapse.js.

   2. ПЛАШКА «ЛИСТИНГИ» НАД ЛИСТИНГОМ.
      На вкладке «Код» прямо перед #prog встаёт карточка с надписью
      «Листинги». Стоит над ВСЕМ листингом: и над программой, и над
      «Листингом расширения», который ext61-ui.js вставляет сразу
      после #prog.

   3. ФОН И РАМКА ПЛАШКИ — С ПАНЕЛИ, А НЕ СВОИ (v13).
      Прошлая версия брала класс .prog, и на классике плашка
      получалась не того оттенка, что соседние «Ассемблер», «Коды
      и нажатия» и «Карта»: у панелей свои классы и свои правила,
      которых в .prog нет.
      Теперь цвета не выдумываются и не прописываются числом:
      фон, фон-рисунок, рамка со всех четырёх сторон, скругления
      и тень СНИМАЮТСЯ с первой найденной живой панели через
      getComputedStyle и переносятся на плашку инлайном.
      Шрифт надписи (размер, насыщенность, цвет) снимается
      с заголовка той же панели.
      При смене темы (data-theme на body) снимок делается заново,
      поэтому в тёмной и светлой теме плашка не расходится с соседями.

   ЧТО КАКОЙ ПАНЕЛИ РАЗРЕШЕНО

     Панель                        Свернуть  копировать  развернуть  язычок
     asmPanel    «Ассемблер»          да        да          да         да
     codesPanel  «Коды и нажатия»     да        да          да         да
     extProg     «Листинг расширения» —         —           —          —
     extJumpLog  «Переходы банков»    —         —           —          —

   ГДЕ ЗАПОМИНАЕТСЯ

   Сворачивание — pmk61/folded.
   Высота — pmk61/panelh (только ассемблер и коды).
   Разворот на весь экран не запоминается намеренно.
   Оформление плашки «Листинги» не запоминается вовсе: оно
   пересчитывается из темы при каждом изменении.

   ЧЕГО СЛОЙ НЕ ДЕЛАЕТ

   Не пересобирает DOM панелей по своей логике, не знает про их кнопки,
   не трогает значения полей и не меняет память калькулятора.
   ========================================================= */
(function (global) {
  'use strict';

  var KEY = 'pmk61/folded';
  var HKEY = 'pmk61/panelh';
  var MIN_H = 140;

  /* Только те панели, у которых сворачивание уместно.
     Листингов здесь нет намеренно — см. пункт 1 в шапке файла. */
  var PANELS = [
    { id: 'asmPanel', folded: false, tools: true, grip: true, title: 'Ассемблер' },
    { id: 'codesPanel', folded: true, tools: true, grip: true, title: 'Коды и нажатия' }
  ];

  var LISTINGS_TITLE = 'Листинги';
  var TITLE_ID = 'listingsHead';

  var state = null;
  var heights = null;
  var cssDone = false;
  var busy = false;
  var debounceTimer = null;
  var fullId = null;
  var clickBound = false;
  var watched = {};
  var lookTheme = null;

  /* ---------- описание панели ---------- */

  function panelDef(id) {
    for (var i = 0; i < PANELS.length; i++) {
      if (PANELS[i].id === id) return PANELS[i];
    }
    return {};
  }

  function toolsOn(id) { return !!panelDef(id).tools; }
  function gripOn(id) { return !!panelDef(id).grip; }

  function panelTitle(id) {
    var p = document.getElementById(id);
    var own = p ? (p.dataset.pmkTitle || '') : '';
    return own || panelDef(id).title || id;
  }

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

  /* Высота запоминается только у панелей с язычком. Записи листингов
     (от версий, когда язычок там был) выбрасываются, иначе панель
     могла бы остаться обрезанной с прошлого раза. Заодно уходят
     битые записи — ноль и меньше минимума. */
  function dropHeightsForNoGrip() {
    loadHeights();
    var changed = false;
    var ids = Object.keys(heights);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      var rec = heights[id];
      var bad = !rec || !rec.h || Number(rec.h) < MIN_H;
      var noGrip = !gripOn(id);
      if (bad || noGrip) {
        delete heights[id];
        changed = true;
      }
    }
    if (changed) saveHeights();
  }

  function maxH() {
    var vh = global.innerHeight || 640;
    return Math.max(200, Math.round(vh * 0.92));
  }

  function applyBodyHeight(panel, h) {
    var body = panel.querySelector('.pmk-fold-body');
    if (!body) return null;
    var n = Math.round(Number(h));
    if (!n || n < MIN_H) return null;
    panel.dataset.hfixed = '1';
    body.style.height = n + 'px';
    body.style.maxHeight = 'none';
    body.style.overflow = 'auto';
    return body;
  }

  function applySavedH(panel, id) {
    if (!gripOn(id)) return;
    if (panel.classList.contains('is-full')) return;
    if (isFolded(id)) return;
    var all = loadHeights();
    var rec = all[id];
    var h = rec && rec.h ? Math.round(Number(rec.h)) : 0;
    if (!h || h < MIN_H) return;
    var body = applyBodyHeight(panel, h);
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
    /* Скрытое тело даёт offsetHeight = 0 — такую «высоту» не записываем. */
    if (!body || !body.offsetHeight) return;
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

      /* Родная шапка панели (.prog-head) внутри обёртки: название
         слева, сводка справа. На узком экране сводка переносится
         на вторую строку, а не обрезается. */
      '.pmk-fold-head > .prog-head{flex:1 1 auto;min-width:0;margin:0;',
        'display:flex;align-items:baseline;gap:4px 10px;flex-wrap:wrap}',
      '.pmk-fold-head > .prog-head > span:first-child{font-weight:700;font-size:15px;',
        'line-height:1.25}',
      '.pmk-fold-head > .prog-head > .ext-info{font-size:13px;opacity:.72}',

      /* Запасная шапка: рисуется, только если у панели нет ни H3,
         ни .prog-head. */
      '.pmk-fold-head--made{min-height:34px;padding:2px 0}',
      '.pmk-fold-t{flex:1 1 auto;min-width:0;font-weight:700;font-size:15px;',
        'line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',

      '.pmk-fold-btn{flex:none;width:30px;height:30px;display:inline-flex;align-items:center;',
        'justify-content:center;padding:0;border:1px solid rgba(127,127,127,.45);',
        'border-radius:9px;background:transparent;color:inherit;font-size:13px;line-height:1;',
        'transition:transform .15s ease;-webkit-tap-highlight-color:transparent}',
      '.pmk-fold-btn:focus:not(:focus-visible){outline:none}',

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
      '.pmk-fold > .pmk-fold-head{min-height:32px}',

      /* ЯЗЫЧОК РАСТЯГИВАНИЯ. Зона захвата 24 px по высоте (палец
         попадает без прицеливания). touch-action: none обязателен:
         иначе браузер забирает движение себе и вместо растягивания
         получается прокрутка страницы. */
      '.pmk-grip{flex:none;height:24px;margin-top:2px;display:flex;align-items:center;',
        'justify-content:center;cursor:ns-resize;touch-action:none;',
        '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
      '.pmk-grip::before{content:"";width:64px;height:7px;border-radius:4px;',
        'background:rgba(90,80,55,.55);box-shadow:0 1px 0 rgba(255,255,255,.5) inset}',
      '.pmk-grip:active::before{background:rgba(90,80,55,.95)}',
      '.pmk-fold[data-folded="1"] > .pmk-grip{display:none}',
      '.pmk-fold.is-full > .pmk-grip{display:none}',
      '.pmk-fold[data-hfixed="1"] > .pmk-fold-body{max-height:none;overflow:auto}',

      /* Разворот на весь экран — тот же приём, что у рамки «Карта». */
      '.pmk-fold.is-full{position:fixed;inset:0;z-index:1200;margin:0;border:0;border-radius:0;',
        'display:flex;flex-direction:column;padding:10px;overflow:auto;',
        'background:var(--bg,#eae6d8);box-shadow:0 0 0 100vmax rgba(0,0,0,.35)}',
      /* В full тело всегда тянется по высоте: inline-высота от растягивания
         не должна перебивать flex, иначе получается пустой экран. */
      '.pmk-fold.is-full > .pmk-fold-body{flex:1 1 auto;min-height:0;overflow:auto;',
        'height:auto!important;max-height:none!important}',
      /* Даже если панель осталась помеченной свёрнутой, в full тело видно. */
      '.pmk-fold.is-full[data-folded="1"] > .pmk-fold-body{display:block!important}',
      '.pmk-fold.is-full > .pmk-fold-head{padding:2px 2px 0;margin-bottom:6px}',

      /* Плашка «Листинги». Здесь только отступ сверху и раскладка
         внутри: цвет, рамку, скругление и тень слой снимает
         с соседней панели (см. copyLook) — своих цветов у плашки нет. */
      '#listingsHead{margin-top:8px}',
      '#listingsHead .prog-head{display:flex;align-items:baseline;gap:4px 10px;flex-wrap:wrap;',
        'padding:0;margin:0;color:inherit}',
      '#listingsHead .prog-head > span:first-child{font-weight:700;font-size:15px;',
        'line-height:1.25;color:inherit}',

      /* Кнопка копирования листинга в шапке #prog. */
      '.pmk-prog-copy{flex:none;width:26px;height:26px;display:inline-flex;align-items:center;',
        'justify-content:center;padding:0;border:1px solid rgba(127,127,127,.45);',
        'border-radius:8px;background:transparent;color:inherit;font-size:13px;line-height:1;',
        'cursor:pointer;-webkit-tap-highlight-color:transparent}'
    ].join('');
    document.head.appendChild(st);
    cssDone = true;
  }

  /* ---------- копирование ---------- */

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
      var nh = Math.max(MIN_H, Math.min(drag.h0 + dy, maxH()));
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

    var body = panel.querySelector('.pmk-fold-body');

    if (v) {
      /* В пустоту не разворачиваем: сначала показываем тело. */
      if (isFolded(id)) setFolded(id, false);
      if (fullId && fullId !== id) setFull(fullId, false);
      fullId = id;

      if (body) {
        if (body.dataset.pmkSavedH == null) {
          body.dataset.pmkSavedH = body.style.height || '';
        }
        body.style.height = '';
        body.style.maxHeight = '';
        body.style.overflow = '';
        delete panel.dataset.hfixed;
      }
    } else {
      if (fullId === id) fullId = null;
      if (body && body.dataset.pmkSavedH != null) {
        var saved = body.dataset.pmkSavedH;
        delete body.dataset.pmkSavedH;
        var n = parseInt(saved, 10);
        if (n && n >= MIN_H) applyBodyHeight(panel, n);
        else applySavedH(panel, id);
      }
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

  /* Шапкой панели может быть настоящий H3 — так у «Ассемблера»,
     или строка .prog-head — так у панелей кодов. */
  function findHead(panel) {
    var i, ch;
    for (i = 0; i < panel.children.length; i++) {
      ch = panel.children[i];
      if (ch.tagName === 'H3') return ch;
    }
    for (i = 0; i < panel.children.length; i++) {
      ch = panel.children[i];
      if (ch.classList && ch.classList.contains('prog-head')) return ch;
    }
    return null;
  }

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

  /* Обёртка цела? Если панель перерисовала себя, шапки и тела уже нет,
     хотя data-pmk-fold остался — тогда собираем заново. */
  function needsRebuild(panel) {
    if (panel.dataset.pmkFold !== '1') return true;
    var hasHead = false;
    var hasBody = false;
    for (var i = 0; i < panel.children.length; i++) {
      var ch = panel.children[i];
      if (!ch.classList) continue;
      if (ch.classList.contains('pmk-fold-head')) hasHead = true;
      if (ch.classList.contains('pmk-fold-body')) hasBody = true;
    }
    return !(hasHead && hasBody);
  }

  /* ---------- одна панель ---------- */

  function paintPanel(id) {
    var panel = document.getElementById(id);
    if (!panel) return false;

    if (!needsRebuild(panel)) {
      applyFlag(panel, id);
      makeGrip(panel, id);
      return true;
    }

    /* Пересборка: старая обёртка рассыпалась, язычок мог остаться. */
    var stale = panel.querySelector('.pmk-grip');
    if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
    delete panel.dataset.pmkFold;

    injectCss();

    var own = findHead(panel);
    var head = null;

    if (own) {
      /* Своя шапка панели: H3 или родной .prog-head. Оборачиваем
         в div, сам элемент остаётся на месте и живёт своей жизнью. */
      head = document.createElement('div');
      head.className = 'pmk-fold-head';
      panel.insertBefore(head, own);
      head.appendChild(own);
    } else {
      /* Запасной путь: у панели нет своей шапки вовсе. */
      head = document.createElement('div');
      head.className = 'pmk-fold-head pmk-fold-head--made';
      var t = document.createElement('span');
      t.className = 'pmk-fold-t';
      t.textContent = panelTitle(id);
      head.appendChild(t);
      panel.insertBefore(head, panel.firstChild);
    }

    if (!head.querySelector('button.pmk-fold-btn')) {
      head.insertBefore(makeButton(), head.firstChild);
    }

    /* Копирование и разворот — только там, где разрешено. */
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
      ensureListingTitle();
      ensureProgCopy();
    }, 60);
  }

  /* ---------- плашка «Листинги» ----------

     Вкладка «Код» устроена так:
        [Ассемблер] [Коды и нажатия] [Карта] [ #prog — листинг ]
     Плашка встаёт прямо перед #prog, то есть над всем, что ниже, —
     и над листингом программы, и над «Листингом расширения», который
     ext61-ui.js вставляет сразу после #prog.

     Панели вставляют себя тоже перед #prog, поэтому позиция
     проверяется каждый проход: если плашку обошли, она переставляется. */
  function ensureListingTitle() {
    var prog = document.getElementById('prog');
    if (!prog || !prog.parentNode) return false;

    var t = document.getElementById(TITLE_ID);
    if (!t) {
      t = document.createElement('div');
      t.className = 'prog';
      t.id = TITLE_ID;

      var head = document.createElement('div');
      head.className = 'prog-head';

      var span = document.createElement('span');
      span.textContent = LISTINGS_TITLE;

      head.appendChild(span);
      t.appendChild(head);
    }

    if (t.parentNode !== prog.parentNode || t.nextSibling !== prog) {
      prog.parentNode.insertBefore(t, prog);
    }

    copyLook(false);
    return true;
  }

  /* ---------- оформление плашки: снимок с соседней панели ----------

     Своих цветов у плашки НЕТ — иначе она расходится с панелями.
     Фон, рамка со всех сторон, скругления и тень снимаются
     с живой панели («Ассемблер», иначе «Коды и нажатия», иначе
     «Карта») и переносятся инлайном. Шрифт надписи — с заголовка
     той же панели.
     Снимок привязан к теме: сменилась data-theme — снимаем заново. */

  var LOOK_BOX = [
    'backgroundColor', 'backgroundImage',
    'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
    'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle',
    'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor',
    'borderTopLeftRadius', 'borderTopRightRadius',
    'borderBottomLeftRadius', 'borderBottomRightRadius',
    'boxShadow'
  ];

  var LOOK_TEXT = ['fontSize', 'fontWeight', 'fontFamily', 'color', 'letterSpacing'];

  function lookSource() {
    var ids = ['asmPanel', 'codesPanel', 'mapPanel'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) return el;
    }
    return null;
  }

  /* Заголовок панели: H3 у «Ассемблера», .prog-head у панелей кодов
     и карты. Нет ни того, ни другого — берём саму панель. */
  function lookTextNode(panel) {
    var i, ch;
    for (i = 0; i < panel.children.length; i++) {
      ch = panel.children[i];
      if (ch.tagName === 'H3') return ch;
    }
    for (i = 0; i < panel.children.length; i++) {
      ch = panel.children[i];
      if (ch.classList && ch.classList.contains('prog-head')) {
        var sp = ch.querySelector('span');
        return sp || ch;
      }
    }
    return panel;
  }

  function copyLook(force) {
    var t = document.getElementById(TITLE_ID);
    if (!t) return false;

    var theme = (document.body && document.body.dataset.theme) || '';
    if (!force && lookTheme === theme) return true;

    var src = lookSource();
    if (!src) return false;

    var gcs = global.getComputedStyle;
    if (typeof gcs !== 'function') return false;
    var cs = gcs.call(global, src);
    if (!cs) return false;

    lookTheme = theme;

    var i, v;
    for (i = 0; i < LOOK_BOX.length; i++) {
      v = cs[LOOK_BOX[i]];
      if (v) t.style[LOOK_BOX[i]] = v;
    }

    /* Внутренние отступы — компактнее панельных: это заголовок,
       а не окно с содержимым. По бокам как у панели, сверху и снизу
       поменьше, чтобы полоска не стала высокой. */
    t.style.paddingTop = '7px';
    t.style.paddingBottom = '7px';
    t.style.paddingLeft = cs.paddingLeft || '10px';
    t.style.paddingRight = cs.paddingRight || '10px';

    /* Цвет текста панели — чтобы надпись была того же тона. */
    if (cs.color) t.style.color = cs.color;

    var span = t.querySelector('.prog-head > span') || t.querySelector('span');
    if (span) {
      var tcs = gcs.call(global, lookTextNode(src));
      if (tcs) {
        for (i = 0; i < LOOK_TEXT.length; i++) {
          v = tcs[LOOK_TEXT[i]];
          if (v) span.style[LOOK_TEXT[i]] = v;
        }
      }
      span.style.fontWeight = '700';
      span.style.fontSize = '15px';
      span.style.lineHeight = '1.25';
    }

    return true;
  }

  /* Тема переключилась — снимок устарел, берём новый. */
  function watchTheme() {
    if (typeof MutationObserver === 'undefined' || !document.body) return;
    try {
      var mo = new MutationObserver(function () {
        lookTheme = null;
        copyLook(true);
      });
      mo.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'data-mode'] });
    } catch (e) {}
  }

  /* ---------- ОДИН обработчик клика на документ ----------
     Раньше обработчик висел на каждой шапке: он дублировался при каждом
     проходе и отбрасывал клик по самой кнопке-треугольнику. */
  function bindClicks() {
    if (clickBound) return;
    clickBound = true;

    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;

      if (t.closest('.pmk-tool-btn')) return;

      var head = t.closest('.pmk-fold-head');
      if (!head) return;

      var panel = head.closest('.pmk-fold');
      if (!panel || !panel.id) return;

      /* Поля и ссылки внутри шапки живут своей жизнью. */
      if (t.closest('input,select,textarea,a')) return;

      /* В полноэкранном режиме клик по шапке не сворачивает панель
         «в пустоту», а закрывает разворот. */
      if (panel.classList.contains('is-full')) {
        setFull(panel.id, false);
        return;
      }

      setFolded(panel.id, !isFolded(panel.id));
    }, false);
  }

  /* ---------- копирование листинга #prog ---------- */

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

  /* Панели перерисовывают СВОЁ содержимое (внутри себя), а наблюдатель
     за document.body такие изменения не видит. Поэтому у каждой панели
     свой наблюдатель: стёрли шапку — собираем заново. */
  function watchPanels() {
    if (typeof MutationObserver === 'undefined') return;
    for (var i = 0; i < PANELS.length; i++) {
      (function (id) {
        if (watched[id]) return;
        var panel = document.getElementById(id);
        if (!panel) return;
        watched[id] = true;
        try {
          var mo = new MutationObserver(function () {
            if (needsRebuild(panel)) paintSoon();
          });
          mo.observe(panel, { childList: true, subtree: false });
        } catch (e) {}
      })(PANELS[i].id);
    }
  }

  function boot() {
    injectCss();
    dropHeightsForNoGrip();
    loadState();
    bindClicks();
    paint();
    ensureListingTitle();
    watchNewPanels();
    watchPanels();
    watchProg();
    watchTheme();
    loadProjTag();

    /* Страховка на случай, если панель вставили внутрь уже существующего
       узла (subtree:false её не увидит) — редкий опрос, дешёвый. */
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      var done = paint();
      ensureListingTitle();
      watchPanels();
      ensureProgCopy();
      if (done >= PANELS.length || tries > 60) clearInterval(t);
    }, 500);

    document.addEventListener('click', function () { paintSoon(); }, true);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && fullId) closeFull();
    });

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
    version: 13,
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

    /* Заголовки панелей — для проверки, что шапка нарисовалась. */
    title: function (id) {
      if (id === TITLE_ID || id === 'listings') return LISTINGS_TITLE;
      var p = document.getElementById(id);
      if (!p) return '';
      var t = p.querySelector('.pmk-fold-head .pmk-fold-t') ||
              p.querySelector('.pmk-fold-head h3') ||
              p.querySelector('.pmk-fold-head > .prog-head > span:first-child');
      return t ? String(t.textContent || '').trim() : '';
    },
    titles: function () {
      var out = {};
      for (var i = 0; i < PANELS.length; i++) out[PANELS[i].id] = this.title(PANELS[i].id);
      out.listings = LISTINGS_TITLE;
      return out;
    },

    height: function (id, px) {
      if (!gripOn(id)) return false;
      var p = document.getElementById(id);
      if (!p) return false;
      var n = Number(px);
      if (!n || n < 0) { resetH(p, id); return true; }
      applyBodyHeight(p, Math.max(MIN_H, Math.min(n, maxH())));
      storeH(p, id);
      return true;
    },
    resetHeight: function (id) {
      var p = document.getElementById(id);
      if (p && gripOn(id)) resetH(p, id);
    },
    resetAllHeights: function () {
      loadHeights();
      for (var i = 0; i < PANELS.length; i++) {
        var p = document.getElementById(PANELS[i].id);
        if (p) resetH(p, PANELS[i].id);
      }
      heights = {};
      saveHeights();
      return true;
    },
    heights: function () { return loadHeights(); },

    /* Плашку «Листинги» можно проверить, переставить
       и заново снять с панели оформление. */
    listingTitle: function () {
      ensureListingTitle();
      var t = document.getElementById(TITLE_ID);
      return t ? String(t.textContent || '').trim() : '';
    },
    listingLook: function () { return copyLook(true); },
    listingsBg: function () {
      var t = document.getElementById(TITLE_ID);
      if (!t) return '';
      var gcs = global.getComputedStyle;
      return (typeof gcs === 'function') ? gcs.call(global, t).backgroundColor : '';
    },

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
