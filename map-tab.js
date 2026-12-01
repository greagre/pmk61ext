/* =========================================================
   pmk61ext / map-tab.js  (v1, 01.12.2026)

   ОТДЕЛЬНАЯ ВКЛАДКА «КАРТА»

       Числа | Регистры | Код | Журнал | Редактор | Карта

   Внутри — iframe со страницей program-map.html?embed=1.
   Устроена так же, как вкладка «Редактор» (asm-tab.js):

       ▾  КАРТА                                     ⛶
       ┌──────────────────────────────────────────────┐
       │  страница карты: поле кодов, разбор, схема   │
       ├──────────────────────────────────────────────┤
       │ Схема | Листинг | Граф | Из памяти | Обновить│
       └──────────────────────────────────────────────┘

   ПОЧЕМУ ОТДЕЛЬНАЯ ВКЛАДКА, А НЕ РАМКА В «КОДЕ»

   Рамка внутри «Кода» (map-panel.js v2) в WebView оставалась пустой:
   панель ставит себя перед #prog, а ui.js перерисовывает #prog и всё
   вокруг него при каждом обновлении программы. Отдельная вкладка
   от этого не зависит: страница карты грузится один раз, в своём
   документе, и её никто не перерисовывает.

   Это тот же приём, который сработал у «Редактора»: страница в iframe
   показалась с первого раза, потому что её ничего не заслоняет.

   СВЯЗЬ С КАЛЬКУЛЯТОРОМ — ТЕ ЖЕ СООБЩЕНИЯ, ЧТО У ПАНЕЛИ

     От карты:  {type:'mapready'}
                {type:'maptoCalc', prog, data, title}
     К карте:   {type:'mapview', view}   — схема / листинг / граф
                {type:'mapcode', code, name, source}

   «В калькулятор» не перезагружает страницу: вызываем MKUI.loadProgram
   прямо здесь, в родительском окне. Мост pmk61/bridge для этого
   не годится — его читают один раз при загрузке.

   СОВМЕСТИМОСТЬ С КНОПКОЙ ◫

   map-button.js ищет MKMapPanel и, если нашёл, открывает карту вместо
   перехода на страницу. Этот файл объявляет MKMapPanel сам — с тем же
   набором методов, но вместо рамки открывает вкладку. Поэтому
   map-button.js править не нужно, а map-panel.js в index.html
   больше не подключается.

   ПОДКЛЮЧЕНИЕ (index.html):

     <script src="map-tab.js?v=1"></script>
     <script src="map-button.js?v=9"></script>

   Ставится ДО map-button.js.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 1;
  var PAGE = 'program-map.html';
  var PAGE_V = 10;
  var TAB = 'map';
  var PANE_ID = 'tabMap';
  var FRAME_ID = 'mapTabFrame';
  var TAB_KEY = 'pmk61/tab';
  var FOLD_KEY = 'pmk61ext/map-tab/fold';
  var VIEW_KEY = 'pmk61/mapview';

  var VIEWS = [
    { id: 'map',   text: 'Схема' },
    { id: 'list',  text: 'Листинг' },
    { id: 'graph', text: 'Граф' }
  ];

  var full = false;
  var folded = false;

  function say(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) { /* молча */ }
    }
  }

  function toast(msg) {
    if (global.MKSHELF && typeof global.MKSHELF.toast === 'function') {
      try { global.MKSHELF.toast(msg, 'ok', 5000); return; } catch (e) { /* ниже */ }
    }
    say(msg);
  }

  function frame() { return document.getElementById(FRAME_ID); }

  function src() {
    return PAGE + '?embed=1&view=' + getView() + '&v=' + PAGE_V;
  }

  /* ---------- вид: схема / листинг / граф ---------- */

  function getView() {
    var v = null;
    try { v = localStorage.getItem(VIEW_KEY); } catch (e) {}
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === v) return v;
    return 'map';
  }

  function viewName(v) {
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === v) return VIEWS[i].text.toLowerCase();
    return 'схема';
  }

  function paintView() {
    var pane = document.getElementById(PANE_ID);
    if (!pane) return;
    var v = getView();
    var bs = pane.querySelectorAll('[data-view]');
    for (var i = 0; i < bs.length; i++) {
      var on = bs[i].getAttribute('data-view') === v;
      bs[i].classList.toggle('mk-on', on);
    }
  }

  function setView(v, silent) {
    var ok = false;
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === v) ok = true;
    if (!ok) v = 'map';

    try { localStorage.setItem(VIEW_KEY, v); } catch (e) {}
    paintView();

    var fr = frame();
    if (fr && fr.contentWindow) {
      try { fr.contentWindow.postMessage({ type: 'mapview', view: v }, '*'); } catch (e) {}
    }
    if (!silent) say('Карта: ' + viewName(v));
    return v;
  }

  /* ---------- коды из памяти калькулятора ---------- */

  function memCodes() {
    var list = null;
    try {
      if (global.MKMapButton && typeof global.MKMapButton.codes === 'function') {
        list = global.MKMapButton.codes();
      }
    } catch (e) { list = null; }
    return list;
  }

  function hex(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var s = ((Number(list[i]) | 0) & 255).toString(16).toUpperCase();
      out.push(s.length < 2 ? '0' + s : s);
    }
    return out.join(' ');
  }

  function pushCodes(silent) {
    var fr = frame();
    if (!fr || !fr.contentWindow) return false;

    var list = memCodes();
    if (!list || !list.length) {
      if (!silent) say('В памяти калькулятора пусто — карта осталась с примером.');
      return false;
    }

    try {
      fr.contentWindow.postMessage({
        type: 'mapcode',
        code: hex(list),
        name: 'из памяти',
        source: 'память калькулятора · ' + list.length + ' яч.'
      }, '*');
      if (!silent) say('В карту отправлено из памяти: ' + list.length + ' яч.');
      return true;
    } catch (e) { return false; }
  }

  /* ---------- «В калькулятор» из карты ---------- */

  function loadToCalc(prog, data, title) {
    if (!Array.isArray(prog) || !prog.length) {
      say('Из карты пришли пустые коды — загружать нечего.');
      return false;
    }
    if (!global.MKUI || typeof global.MKUI.loadProgram !== 'function') {
      say('Калькулятор ещё не готов — попробуйте через секунду.');
      return false;
    }

    var cells = [];
    for (var i = 0; i < prog.length; i++) {
      var v = prog[i];
      cells.push(Array.isArray(v) ? (Number(v[0]) | 0) : (Number(v) | 0));
    }

    try {
      global.MKUI.loadProgram(cells, data || {}, { num: null, title: title || 'из карты' });
    } catch (e) {
      say('Коды не встали в память: ' + ((e && e.message) ? e.message : String(e)));
      return false;
    }

    var regs = 0;
    if (data && typeof data === 'object') regs = Object.keys(data).length;

    toast('Карта отправила в память: ' + cells.length + ' яч.' +
          (regs ? ' · регистров ' + regs : ' · регистры не передавались'));
    say('Коды из карты в памяти калькулятора (' + cells.length +
        ' яч.). Вкладка «Код» покажет их.');
    return true;
  }

  /* ---------- приём сообщений от карты ---------- */

  function onMessage(e) {
    var d = e && e.data;
    if (!d || typeof d !== 'object') return;

    if (d.type === 'mapready') {
      var fr = frame();
      if (fr && fr.contentWindow) {
        try { fr.contentWindow.postMessage({ type: 'mapview', view: getView() }, '*'); } catch (err) {}
      }
      return;
    }

    if (d.type === 'maptoCalc') {
      loadToCalc(d.prog, d.data, d.title);
      return;
    }
  }

  /* ---------- оформление ---------- */

  function injectCss() {
    if (document.getElementById('mkMapTabCss')) return;
    var st = document.createElement('style');
    st.id = 'mkMapTabCss';
    st.textContent = [
      'body[data-tab="' + TAB + '"] #' + PANE_ID + '{display:block}',

      '.mk-mp{display:flex;flex-direction:column}',

      '.mk-mp-head{display:flex;align-items:center;gap:6px;padding:0 0 8px}',
      '.mk-mp-fold{flex:0 0 auto;width:32px;height:32px;padding:0;border:1px solid var(--line);',
        'border-radius:8px;background:var(--panel);color:var(--muted);cursor:pointer;',
        'font:700 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        '-webkit-tap-highlight-color:transparent}',
      '.mk-mp-fold:active{background:var(--sel);color:var(--sel-ink)}',
      '.mk-mp-title{flex:1 1 auto;color:var(--muted);',
        'font:700 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'letter-spacing:.5px;text-transform:uppercase}',

      '.mk-mp-ico{flex:0 0 auto;width:32px;height:32px;padding:0;border:1px solid var(--line);',
        'border-radius:8px;background:var(--panel);color:var(--ink);cursor:pointer;',
        'font:600 14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'display:flex;align-items:center;justify-content:center;',
        '-webkit-tap-highlight-color:transparent}',
      '.mk-mp-ico:active{background:var(--sel);border-color:var(--accent);color:var(--sel-ink)}',

      '.mk-mp-body{height:64vh;min-height:240px;border:1px solid var(--line);border-radius:10px;',
        'overflow:hidden;background:var(--panel)}',
      '.mk-mp-body iframe{display:block;width:100%;height:100%;border:0;background:transparent}',

      '.mk-mp-foot{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}',
      '.mk-mp-foot button{flex:0 0 auto;height:32px;padding:0 12px;border:1px solid var(--line);',
        'border-radius:8px;background:var(--panel);color:var(--text);',
        'font:600 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'cursor:pointer;-webkit-tap-highlight-color:transparent;white-space:nowrap}',
      '.mk-mp-foot button:active{background:var(--sel);border-color:var(--accent);color:var(--sel-ink)}',
      '.mk-mp-foot button.mk-on{border-color:var(--accent);color:var(--accent);background:var(--sel)}',

      '.mk-mp.folded .mk-mp-body,.mk-mp.folded .mk-mp-foot{display:none}',

      '#' + PANE_ID + '.mk-mp-full{position:fixed!important;inset:0;z-index:9000;',
        'display:flex!important;flex-direction:column;background:var(--bg);',
        'padding:6px 6px calc(6px + env(safe-area-inset-bottom));',
        'overflow:auto;-webkit-overflow-scrolling:touch}',
      '#' + PANE_ID + '.mk-mp-full .mk-mp{flex:1 1 auto;min-height:0}',
      '#' + PANE_ID + '.mk-mp-full .mk-mp-body{flex:1 1 auto;height:auto;min-height:0}',
      'body.mk-mp-lock{overflow:hidden}',

      '@media (max-height:640px){.mk-mp-body{height:54vh}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- кнопки ---------- */

  function mkIco(text, title, fn, attr) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'mk-mp-ico';
    b.textContent = text;
    b.title = title;
    b.setAttribute('aria-label', title);
    if (attr) b.setAttribute(attr, '1');
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      fn();
    });
    return b;
  }

  function mkAct(text, title, fn, attr) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.title = title;
    b.setAttribute('aria-label', title);
    if (attr) b.setAttribute(attr, '1');
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      fn();
    });
    return b;
  }

  /* ---------- свернуть / развернуть ---------- */

  function applyFold() {
    var box = document.querySelector('#' + PANE_ID + ' .mk-mp');
    if (box) box.classList.toggle('folded', folded);
    var b = document.querySelector('#' + PANE_ID + ' [data-mk-fold]');
    if (b) {
      b.textContent = folded ? '\u25B8' : '\u25BE';
      b.title = folded ? 'Развернуть карту' : 'Свернуть карту';
    }
  }

  function toggleFold() {
    folded = !folded;
    try { localStorage.setItem(FOLD_KEY, folded ? '1' : '0'); } catch (e) {}
    applyFold();
    if (!folded) setView(getView(), true);
    return folded;
  }

  /* ---------- полный экран ---------- */

  function applyFull() {
    var pane = document.getElementById(PANE_ID);
    if (!pane) return;

    pane.classList.toggle('mk-mp-full', full);
    document.body.classList.toggle('mk-mp-lock', full);

    var b = pane.querySelector('[data-mk-fs]');
    if (b) {
      b.textContent = full ? '\u2922' : '\u26F6';
      b.title = full ? 'Вернуть карту во вкладку' : 'Развернуть карту на весь экран';
    }
  }

  function toggleFull() {
    full = !full;
    applyFull();
    return full;
  }

  function setFull(on) {
    full = !!on;
    applyFull();
    return full;
  }

  /* ---------- кнопка вкладки ---------- */

  function ensureTabButton() {
    var tabs = document.getElementById('tabs');
    if (!tabs) return false;

    var b = tabs.querySelector('button[data-tab="' + TAB + '"]');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.id = 'mapTabBtn';
      b.setAttribute('data-tab', TAB);
      b.textContent = 'Карта';
      b.title = 'Карта программы: схема, листинг и граф';
    }

    /* Встаём сразу за «Редактором», а если его нет — в конец. */
    var editor = tabs.querySelector('button[data-tab="editor"]');
    if (editor && editor.nextSibling !== b) {
      editor.parentNode.insertBefore(b, editor.nextSibling);
    } else if (!b.parentNode) {
      tabs.appendChild(b);
    }
    return true;
  }

  /* ---------- сама вкладка ---------- */

  function onFrameLoad() {
    setView(getView(), true);
  }

  function ensurePane() {
    if (document.getElementById(PANE_ID)) return true;

    var code = document.getElementById('tabCode');
    if (!code || !code.parentNode) return false;

    var pane = document.createElement('div');
    pane.className = 'tabpane study-only';
    pane.id = PANE_ID;

    var box = document.createElement('div');
    box.className = 'mk-mp';

    /* ---- шапка ---- */
    var head = document.createElement('div');
    head.className = 'mk-mp-head';

    var foldBtn = document.createElement('button');
    foldBtn.type = 'button';
    foldBtn.className = 'mk-mp-fold';
    foldBtn.setAttribute('data-mk-fold', '1');
    foldBtn.textContent = '\u25BE';
    foldBtn.title = 'Свернуть карту';
    foldBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggleFold();
    });
    head.appendChild(foldBtn);

    var title = document.createElement('div');
    title.className = 'mk-mp-title';
    title.textContent = 'Карта';
    head.appendChild(title);

    head.appendChild(mkIco('\u26F6',
      'Развернуть карту на весь экран или вернуть во вкладку',
      toggleFull, 'data-mk-fs'));

    box.appendChild(head);

    /* ---- тело: страница карты ---- */
    var body = document.createElement('div');
    body.className = 'mk-mp-body';

    var fr = document.createElement('iframe');
    fr.id = FRAME_ID;
    fr.title = 'Карта программы';
    fr.setAttribute('src', src());
    fr.addEventListener('load', onFrameLoad);
    body.appendChild(fr);

    box.appendChild(body);

    /* ---- низ: виды и действия ---- */
    var foot = document.createElement('div');
    foot.className = 'mk-mp-foot';

    for (var i = 0; i < VIEWS.length; i++) {
      (function (v) {
        foot.appendChild(mkAct(v.text, 'Вид: ' + v.text.toLowerCase(), function () {
          setView(v.id);
        }, 'data-view-holder'));
        var last = foot.lastChild;
        last.setAttribute('data-view', v.id);
        last.removeAttribute('data-view-holder');
      })(VIEWS[i]);
    }

    foot.appendChild(mkAct('Из памяти',
      'Показать в карте коды из памяти калькулятора',
      function () { pushCodes(false); }));
    foot.appendChild(mkAct('Обновить',
      'Перезагрузить страницу карты',
      function () {
        var f = frame();
        if (!f) { say('Карта не загружена — открой вкладку заново.'); return; }
        try { f.src = src(); } catch (e) {}
        say('Карта перезагружается.');
      }));

    box.appendChild(foot);
    pane.appendChild(box);

    /* Место — сразу после «Редактора», если он есть, иначе после «Кода». */
    var editor = document.getElementById('tabEditor');
    if (editor && editor.parentNode === code.parentNode) {
      code.parentNode.insertBefore(pane, editor.nextSibling);
    } else {
      code.parentNode.insertBefore(pane, code.nextSibling);
    }

    try { folded = localStorage.getItem(FOLD_KEY) === '1'; } catch (e) { folded = false; }
    applyFold();
    paintView();
    applyFull();

    return true;
  }

  /* ---------- показ вкладки ---------- */

  function show() {
    injectCss();
    hookTabs();
    ensureTabButton();

    if (!ensurePane()) {
      say('Не нашлось место для вкладки «Карта».');
      return false;
    }

    /* В режиме «Работа» вкладок «Код», «Редактор» и «Карта» нет —
       переключаем на «Учёба», иначе показывать нечего. */
    if (String(document.body.dataset.mode) === 'work') {
      var st = document.querySelector('#modeseg button[data-mode="study"]');
      if (st) { try { st.click(); } catch (e) {} }
    }

    document.body.dataset.tab = TAB;

    var tabs = document.getElementById('tabs');
    if (tabs) {
      Array.prototype.forEach.call(tabs.querySelectorAll('button[data-tab]'), function (b) {
        b.classList.toggle('on', b.dataset.tab === TAB);
      });
    }

    try { localStorage.setItem(TAB_KEY, TAB); } catch (e) {}

    folded = false;
    applyFold();
    paintView();

    /* После переключения — отдать карте вид и текущие коды из памяти. */
    setTimeout(function () {
      setView(getView(), true);
    }, 150);

    return true;
  }

  /* ---------- перехват клика по вкладкам ---------- */

  function hookTabs() {
    var tabs = document.getElementById('tabs');
    if (!tabs || tabs.getAttribute('data-mk-map-tab') === '1') return;
    tabs.setAttribute('data-mk-map-tab', '1');

    tabs.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-tab]') : null;
      if (!b) return;

      if (b.getAttribute('data-tab') !== TAB) return;

      e.preventDefault();
      e.stopPropagation();
      full = false;
      show();
    }, true);
  }

  /* ---------- запуск ---------- */

  function auto() {
    injectCss();
    hookTabs();
    ensureTabButton();

    var saved = '';
    try { saved = localStorage.getItem(TAB_KEY) || ''; } catch (e) {}
    if (saved === TAB) setTimeout(show, 60);
  }

  global.addEventListener('message', onMessage);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && full) setFull(false);
  });

  /* Совместимость с кнопкой ◫: map-button.js ищет MKMapPanel.
     Здесь тот же набор методов — только открывается вкладка. */
  global.MKMapPanel = {
    version: VERSION,
    page: PAGE,
    open: function (opts) {
      if (opts && opts.view) setView(opts.view, true);
      return show();
    },
    close: function () { setFull(false); return toggleFold(); },
    mount: ensurePane,
    isOpen: function () { return document.body.dataset.tab === TAB; },
    setView: function (v) { return setView(v); },
    view: getView,
    full: function (v) { return setFull(v); },
    pushCodes: function () { return pushCodes(true); },
    loadToCalc: loadToCalc,
    memCodes: memCodes,
    frame: frame
  };

  global.MKMapTab = {
    version: VERSION,
    page: PAGE,
    pageVersion: PAGE_V,
    tab: TAB,
    show: show,
    setView: function (v) { return setView(v); },
    view: getView,
    pushCodes: pushCodes,
    toggleFold: toggleFold,
    toggleFull: toggleFull,
    setFull: setFull,
    isFull: function () { return full; },
    frame: frame
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', auto);
    } else {
      auto();
    }
  }
})(typeof window !== 'undefined' ? window : this);
