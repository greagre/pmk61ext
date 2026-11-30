/* =========================================================
   pmk61ext / asm-tab.js  (v1, 30.11.2026)

   ОТДЕЛЬНАЯ ВКЛАДКА «РЕДАКТОР»

   Это НЕ панель внутри вкладки «Код» и не замена панели «Ассемблер».
   Это пятая вкладка того же ряда, где «Числа · Регистры · Код · Журнал»:

       Числа | Регистры | Код | Редактор | Журнал

   Внутри вкладки — iframe со страницей asm-page.html: поле с нумерацией
   строк, клавиатура key61.js и справочник. Та же схема, что у карты:
   рамка (вкладка) своя, содержимое — готовая проверенная страница.

   СВЯЗЬ С ПАНЕЛЬЮ «АССЕМБЛЕР» (вкладка «Код»)

     «→ в ассемблер»  текст уходит в поле панели «Ассемблер».
                      Память калькулятора НЕ меняется: коды кладёт
                      только кнопка «Собрать и загрузить» той панели.
     «← из ассемблера» текст из поля панели «Ассемблер» грузится сюда
                      на правку.

   ПОЧЕМУ СВОЙ ОБРАБОТЧИК КЛИКА

   ui.js знает только четыре вкладки: TABS = [num, regs, code, log],
   и setTab('editor') свёл бы выбор к «Числа». Поэтому клик по кнопке
   «Редактор» перехватывается в capture-фазе на #tabs и до ui.js
   не доходит: вкладка включается здесь, а body[data-tab] выставляется
   так же, как это делает ui.js. Остальные вкладки работают как раньше —
   их клики уходят в ui.js без изменений.

   ПОДКЛЮЧЕНИЕ (index.html):

     <script src="asm-tab.js?v=1"></script>
     <script src="asm-button.js?v=3"></script>
     <script src="topbar.js?v=3"></script>

   Кнопка ✎ в верхней панели открывает именно эту вкладку.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 1;
  var PAGE = 'asm-page.html';
  var TAB = 'editor';
  var PANE_ID = 'tabEditor';
  var FRAME_ID = 'asmTabFrame';
  var TAB_KEY = 'pmk61/tab';

  function say(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) { /* ниже молча */ }
    }
  }

  function lines(t) {
    return String(t || '').split(/\r?\n/).filter(function (s) { return s.trim(); }).length;
  }

  /* ---------- оформление вкладки ---------- */

  function injectCss() {
    if (document.getElementById('mkAsmTabCss')) return;
    var st = document.createElement('style');
    st.id = 'mkAsmTabCss';
    st.textContent = [
      /* панель показывается тем же способом, что и остальные: по data-tab */
      'body[data-tab="' + TAB + '"] #' + PANE_ID + '{display:block}',

      '.mk-ed{display:flex;flex-direction:column}',
      '.mk-ed-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:0 0 8px}',
      '.mk-ed-title{flex:0 0 auto;color:var(--muted);',
        'font:700 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'letter-spacing:.5px;text-transform:uppercase}',

      '.mk-ed-tools{flex:1 1 auto;display:flex;gap:4px;justify-content:flex-end;flex-wrap:wrap}',
      '.mk-ed-tools button{flex:none;border:1px solid var(--line);border-radius:9px;',
        'background:var(--panel);color:var(--text);padding:7px 10px;',
        'font:600 11.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.mk-ed-tools button:active{background:var(--sel);border-color:var(--accent);color:var(--sel-ink)}',

      '.mk-ed-body{height:68vh;min-height:260px;border:1px solid var(--line);border-radius:10px;',
        'overflow:hidden;background:var(--panel)}',
      '.mk-ed-body iframe{display:block;width:100%;height:100%;border:0;background:transparent}',

      '@media (max-height:640px){.mk-ed-body{height:60vh}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- доступ к странице в iframe ---------- */

  function frame() { return document.getElementById(FRAME_ID); }

  function api() {
    var fr = frame();
    if (!fr || !fr.contentWindow) return null;
    try { return fr.contentWindow.MKAsmPage || null; } catch (e) { return null; }
  }

  function innerArea() {
    var fr = frame();
    var d = null;
    try { d = fr && fr.contentDocument; } catch (e) { return null; }
    if (!d) return null;
    return d.getElementById('asmSrc') || d.getElementById('src') || d.querySelector('textarea');
  }

  function getText() {
    var a = api();
    if (a && typeof a.getText === 'function') {
      try { return String(a.getText() == null ? '' : a.getText()); } catch (e) { /* ниже */ }
    }
    var area = innerArea();
    return area ? String(area.value || '') : '';
  }

  function setText(t) {
    var a = api();
    if (a && typeof a.setText === 'function') {
      try { a.setText(t); return true; } catch (e) { /* ниже */ }
    }
    var area = innerArea();
    if (!area) return false;
    area.value = String(t == null ? '' : t);
    try {
      var fr = frame();
      var Ev = fr.contentWindow.Event;
      area.dispatchEvent(new Ev('input', { bubbles: true }));
    } catch (e) {}
    try { area.focus(); } catch (e) {}
    return true;
  }

  /* ---------- поле панели «Ассемблер» (вкладка «Код») ---------- */

  function asmField() {
    return document.getElementById('asmSrc') ||
           document.querySelector('#tabCode textarea') ||
           document.querySelector('#tabCode input[type="text"]');
  }

  function codeTab() {
    return document.querySelector('#tabs button[data-tab="code"]');
  }

  /* ---------- связь вкладок ---------- */

  function toAsm() {
    var text = getText();
    if (!text.trim()) { say('Поле редактора пустое — наберите программу.'); return false; }

    if (global.MKAsmEditor && typeof global.MKAsmEditor.loadAsmToEditor === 'function') {
      try {
        global.MKAsmEditor.loadAsmToEditor('из редактора', text);
        say('Текст передан в панель «Ассемблер»: ' + lines(text) +
            ' строк · память не тронута');
        return true;
      } catch (e) { /* ниже запасной путь */ }
    }

    var f = asmField();
    if (!f) { say('Панель «Ассемблер» не найдена — открой вкладку «Код».'); return false; }
    f.value = text;
    try { f.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}

    var t = codeTab();
    if (t) { try { t.click(); } catch (e) {} }

    say('Текст в поле панели «Ассемблер»: ' + lines(text) +
        ' строк. Нажми там «Собрать и загрузить».');
    return true;
  }

  function fromAsm() {
    var f = asmField();
    if (!f) { say('Панель «Ассемблер» не найдена — открой вкладку «Код».'); return false; }

    var text = String(f.value || '');
    if (!text.trim()) { say('В панели «Ассемблер» поле пустое — грузить нечего.'); return false; }

    if (!setText(text)) { say('Редактор не загрузился — обнови страницу.'); return false; }

    show();
    say('Текст из панели «Ассемблер» загружен в редактор: ' + lines(text) + ' строк');
    return true;
  }

  /* ---------- кнопка вкладки ---------- */

  function ensureTabButton() {
    var tabs = document.getElementById('tabs');
    if (!tabs) return false;

    var b = tabs.querySelector('button[data-tab="' + TAB + '"]');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.id = 'asmTabBtn';
      b.setAttribute('data-tab', TAB);
      b.textContent = 'Редактор';
      b.title = 'Редактор ассемблера: набор текста программы';
      tabs.appendChild(b);
    }
    return true;
  }

  /* ---------- сама панель вкладки ---------- */

  function mkTool(text, title, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      fn();
    });
    return b;
  }

  function ensurePane() {
    if (document.getElementById(PANE_ID)) return true;

    var code = document.getElementById('tabCode');
    if (!code || !code.parentNode) return false;

    var pane = document.createElement('div');
    pane.className = 'tabpane study-only';
    pane.id = PANE_ID;

    var box = document.createElement('div');
    box.className = 'mk-ed';

    var head = document.createElement('div');
    head.className = 'mk-ed-head';

    var title = document.createElement('div');
    title.className = 'mk-ed-title';
    title.textContent = 'Редактор';
    head.appendChild(title);

    var tools = document.createElement('div');
    tools.className = 'mk-ed-tools';
    tools.appendChild(mkTool('→ в ассемблер',
      'Передать текст в панель «Ассемблер» на вкладке «Код» (память не меняется)', toAsm));
    tools.appendChild(mkTool('← из ассемблера',
      'Взять текст из панели «Ассемблер» и загрузить сюда на правку', fromAsm));
    head.appendChild(tools);

    box.appendChild(head);

    var body = document.createElement('div');
    body.className = 'mk-ed-body';

    var fr = document.createElement('iframe');
    fr.id = FRAME_ID;
    fr.title = 'Редактор ассемблера';
    fr.setAttribute('src', PAGE + '?embed=1');
    body.appendChild(fr);

    box.appendChild(body);
    pane.appendChild(box);

    code.parentNode.insertBefore(pane, code.nextSibling);
    return true;
  }

  /* ---------- показ вкладки ---------- */

  function show() {
    injectCss();
    hookTabs();
    ensureTabButton();

    if (!ensurePane()) {
      say('Не нашлось место для вкладки «Редактор».');
      return false;
    }

    /* Вкладки видны только в «Учёбе»: в «Работе» переключаем режим. */
    if (String(document.body.dataset.mode) === 'work') {
      var st = document.querySelector('#modeseg button[data-mode="study"]');
      if (st) { try { st.click(); } catch (e) {} }
    }

    /* Тот же приём, что у ui.js: показ панелей идёт по body[data-tab]. */
    document.body.dataset.tab = TAB;

    var tabs = document.getElementById('tabs');
    if (tabs) {
      Array.prototype.forEach.call(tabs.querySelectorAll('button[data-tab]'), function (b) {
        b.classList.toggle('on', b.dataset.tab === TAB);
      });
    }

    try { localStorage.setItem(TAB_KEY, TAB); } catch (e) {}

    say('Редактор: «→ в ассемблер» кладёт текст в панель «Ассемблер» ' +
        'на вкладке «Код». В память ничего не пишется.');
    return true;
  }

  /* ---------- перехват клика по своей вкладке ----------
     ui.js слушает #tabs в фазе всплытия и на любой data-tab зовёт
     setTab(). Для «editor» он свёл бы выбор к «Числа», поэтому клик
     перехватывается раньше и до ui.js не доходит. */
  function hookTabs() {
    var tabs = document.getElementById('tabs');
    if (!tabs || tabs.getAttribute('data-mk-asm-tab') === '1') return;
    tabs.setAttribute('data-mk-asm-tab', '1');

    tabs.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-tab]') : null;
      if (!b || b.getAttribute('data-tab') !== TAB) return;
      e.preventDefault();
      e.stopPropagation();
      show();
    }, true);
  }

  function auto() {
    injectCss();
    hookTabs();
    ensureTabButton();

    var saved = '';
    try { saved = localStorage.getItem(TAB_KEY) || ''; } catch (e) {}
    if (saved === TAB) setTimeout(show, 60);
  }

  global.MKAsmTab = {
    version: VERSION,
    page: PAGE,
    tab: TAB,
    show: show,
    getText: getText,
    setText: setText,
    toAsm: toAsm,
    fromAsm: fromAsm,
    field: asmField
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', auto);
    } else {
      auto();
    }
  }
})(typeof window !== 'undefined' ? window : this);
