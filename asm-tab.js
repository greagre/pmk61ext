/* =========================================================
   pmk61ext / asm-tab.js  (v6, 30.11.2026)

   ОТДЕЛЬНАЯ ВКЛАДКА «РЕДАКТОР»

   Это НЕ панель внутри вкладки «Код» и не замена панели «Ассемблер».
   Это пятая вкладка того же ряда, где «Числа · Регистры · Код · Журнал»:

       Числа | Регистры | Код | Журнал | Редактор

   Внутри вкладки — iframe со страницей asm-page.html: поле с нумерацией
   строк, клавиатура key61.js и справочник.

   СВЯЗЬ С ПАНЕЛЬЮ «АССЕМБЛЕР» (вкладка «Код»)

     «→ в ассемблер»  текст уходит в поле панели «Ассемблер».
                      Память калькулятора НЕ меняется: коды кладёт
                      только кнопка «Собрать и загрузить» той панели.
     «← из ассемблера» текст из поля панели «Ассемблер» грузится сюда
                      на правку.

   ЧТО СДЕЛАНО В v6

     СВОЁ ПОДТВЕРЖДЕНИЕ У КНОПКИ «ОЧИСТИТЬ».

     Кнопка «Очистить» в самой странице спрашивала: «Очистить текст
     редактора? Программа в библиотеке останется». Во вкладке библиотека
     не показывается (её блок скрыт ещё в v4), поэтому фраза про неё
     только путала: непонятно, что за библиотека и при чём она тут.

     Теперь клик по «Очистить» перехватывается здесь, до обработчика
     страницы, и спрашивает коротко:

         «Очистить поле редактора?»

     ОК — поле очищается, память калькулятора не меняется.
     Отмена — остаётся как было. Пустое поле не спрашивает вообще.

   ЧТО БЫЛО В v5

     КЛАВИАТУРА ANDROID СНОВА ПОД КОНТРОЛЕМ КНОПКИ «ПРАВКА ТЕКСТА».

     Страница редактора запоминает режим правки в localStorage
     (pmk61ext/asm-page/edit). Теперь:
       • вкладка всегда открывается в режиме набора кнопками —
         поле readonly, inputmode="none", клавиатура Android не выезжает
         ни от тапа по тексту, ни от нажатий на клавиатуры МК-61;
       • «Правка текста» — обычный переключатель;
       • кнопка «Вставить» перехвачена: буфер читается без фокуса поля,
         при неудаче правка сама НЕ включается — только подсказка;
       • при уходе на другую вкладку режим правки сбрасывается и поле
         теряет фокус.

   ЧТО БЫЛО В v4

     Во вкладке убраны лишние кнопки самой страницы редактора:

       убраны   «В калькулятор», «Собрать», «Оформить»,
                «Сохранить в библиотеку», «Выгрузить JSON»,
                вывод сборки (.out), блок «Мои программы» (.lib),
                внутренняя кнопка ⛶
       остались «Вставить», «Правка текста», «Скопировать программу»,
                «Очистить»

   ЧТО БЫЛО В v3

     • справочный абзац (.hint) убран под раскрывашку «Как набирать»,
       закрытую по умолчанию; пустая библиотека редактора не показывается.

   ЧТО БЫЛО В v2

     • кнопка «⛶ на весь экран» в шапке вкладки;
     • страница грузится с номером версии (&v=13), чтобы браузер не отдал
       из кэша прошлую сборку.

   ПОЧЕМУ СВОЙ ОБРАБОТЧИК КЛИКА

   ui.js знает только четыре вкладки: TABS = [num, regs, code, log],
   и setTab('editor') свёл бы выбор к «Числа». Поэтому клик по кнопке
   «Редактор» перехватывается в capture-фазе на #tabs и до ui.js
   не доходит.

   ПОДКЛЮЧЕНИЕ (index.html):

     <script src="asm-tab.js?v=6"></script>
     <script src="asm-button.js?v=3"></script>
     <script src="topbar.js?v=3"></script>

   Кнопка ✎ в верхней панели открывает именно эту вкладку.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 6;
  var PAGE = 'asm-page.html';
  var PAGE_V = 13;
  var TAB = 'editor';
  var PANE_ID = 'tabEditor';
  var FRAME_ID = 'asmTabFrame';
  var TAB_KEY = 'pmk61/tab';

  var full = false;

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

      '#' + PANE_ID + '.mk-ed-full{position:fixed!important;inset:0;z-index:9000;',
        'display:flex!important;flex-direction:column;background:var(--bg);',
        'padding:6px 6px calc(6px + env(safe-area-inset-bottom));',
        'overflow:auto;-webkit-overflow-scrolling:touch}',
      '#' + PANE_ID + '.mk-ed-full .mk-ed{flex:1 1 auto;min-height:0}',
      '#' + PANE_ID + '.mk-ed-full .mk-ed-body{flex:1 1 auto;height:auto;min-height:0}',
      'body.mk-ed-lock{overflow:hidden}',

      '@media (max-height:640px){.mk-ed-body{height:60vh}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- доступ к странице в iframe ---------- */

  function frame() { return document.getElementById(FRAME_ID); }

  function doc() {
    var fr = frame();
    if (!fr) return null;
    try { return fr.contentDocument || null; } catch (e) { return null; }
  }

  function api() {
    var fr = frame();
    if (!fr || !fr.contentWindow) return null;
    try { return fr.contentWindow.MKAsmPage || null; } catch (e) { return null; }
  }

  function innerArea() {
    var d = doc();
    if (!d) return null;
    return d.getElementById('src') || d.querySelector('textarea');
  }

  /* ---------- режим правки и клавиатура Android ---------- */
  function setEdit(on) {
    var a = api();
    if (a && typeof a.setEdit === 'function') {
      try { a.setEdit(!!on); return true; } catch (e) { /* ниже */ }
    }
    return false;
  }

  function grabKeyboardAway() {
    setEdit(false);
    var area = innerArea();
    if (area) { try { area.blur(); } catch (e) {} }
  }

  /* ---------- «Вставить» без выезда клавиатуры ---------- */
  function guardPaste(d) {
    if (!d || !d.documentElement) return false;
    if (d.documentElement.getAttribute('data-mk-paste') === '1') return true;
    d.documentElement.setAttribute('data-mk-paste', '1');

    d.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('#btnPaste') : null;
      if (!b) return;

      ev.preventDefault();
      ev.stopImmediatePropagation();

      var a = api();

      function apply(text) {
        if (a && typeof a.applyPaste === 'function') {
          try { a.applyPaste(text); return; } catch (e) { /* ниже */ }
        }
        if (a && typeof a.setText === 'function') {
          try { a.setText(String(text == null ? '' : text)); } catch (e) { /* ниже */ }
        }
      }

      if (!global.navigator || !global.navigator.clipboard ||
          typeof global.navigator.clipboard.readText !== 'function') {
        say('Браузер не дал прочитать буфер — включи «Правка текста» и вставь вручную');
        return;
      }

      try {
        global.navigator.clipboard.readText().then(apply).catch(function () {
          say('Браузер не дал прочитать буфер — включи «Правка текста» и вставь вручную');
        });
      } catch (e) {
        say('Браузер не дал прочитать буфер — включи «Правка текста» и вставь вручную');
      }
    }, true);

    return true;
  }

  /* ---------- «Очистить» со своим коротким вопросом ----------
     Страница спрашивает «Программа в библиотеке останется» — во вкладке
     библиотеки нет, фраза путает. Перехватываем клик до страницы. */
  function guardClear(d) {
    if (!d || !d.documentElement) return false;
    if (d.documentElement.getAttribute('data-mk-clear') === '1') return true;
    d.documentElement.setAttribute('data-mk-clear', '1');

    d.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('#btnClear') : null;
      if (!b) return;

      ev.preventDefault();
      ev.stopImmediatePropagation();

      var text = getText();
      if (!text) { say('Поле редактора уже пустое.'); return; }

      if (!global.confirm('Очистить поле редактора?')) {
        say('Очистка отменена — текст остался.');
        return;
      }

      var a = api();
      if (a && typeof a.setText === 'function') {
        try { a.setText(''); } catch (e) { /* ниже */ }
      } else {
        var area = innerArea();
        if (area) area.value = '';
      }

      try {
        var o = d.getElementById('out');
        if (o) o.innerHTML = '';
      } catch (e) { /* нет вывода — и ладно */ }

      say('Поле редактора очищено. Память калькулятора не менялась.');
    }, true);

    return true;
  }

  /* ---------- уборка страницы редактора во вкладке ---------- */
  function tidy() {
    var d = doc();
    if (!d || !d.body || !d.head) return false;
    if (d.documentElement.getAttribute('data-mk-tidy') === '1') {
      guardPaste(d);
      guardClear(d);
      return true;
    }
    d.documentElement.setAttribute('data-mk-tidy', '1');

    var st = d.createElement('style');
    st.textContent = [
      '#btnToCalc,#btnFs,#btnBuild,#btnFormat,#btnLib,#btnJson,#out,.lib{display:none!important}',

      '.mk-help{margin:10px 0 0;border-top:1px solid var(--line);padding-top:6px}',
      '.mk-help>summary{cursor:pointer;color:var(--muted);font-size:12.5px;padding:4px 0;',
        '-webkit-user-select:none;user-select:none;list-style:none;display:block}',
      '.mk-help>summary::-webkit-details-marker{display:none}',
      '.mk-help>summary::before{content:"? "}',
      '.mk-help[open]>summary{color:var(--ink)}',
      '.mk-help .hint{margin:6px 0 0}',

      '.acts{grid-template-columns:1fr 1fr!important}'
    ].join('');
    d.head.appendChild(st);

    var hint = d.querySelector('.hint');
    if (hint && !(hint.parentNode && hint.parentNode.className === 'mk-help')) {
      var det = d.createElement('details');
      det.className = 'mk-help';
      var sum = d.createElement('summary');
      sum.textContent = 'Как набирать';
      det.appendChild(sum);
      hint.parentNode.insertBefore(det, hint);
      det.appendChild(hint);
    }

    var lib = d.querySelector('.lib');
    if (lib) lib.style.display = 'none';

    guardPaste(d);
    guardClear(d);
    return true;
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

    var f = asmField();
    var busy = f && String(f.value || '').trim() && String(f.value) !== text;
    if (busy) {
      var ok = global.confirm(
        'В панели «Ассемблер» уже есть текст.\n\n' +
        'Заменить его текстом из редактора?'
      );
      if (!ok) { say('Передача отменена — текст в панели оставлен как был.'); return false; }
    }

    if (global.MKAsmEditor && typeof global.MKAsmEditor.loadAsmToEditor === 'function') {
      try {
        global.MKAsmEditor.loadAsmToEditor('из редактора', text);
        say('Текст передан в панель «Ассемблер»: ' + lines(text) +
            ' строк · память не тронута');
        return true;
      } catch (e) { /* ниже запасной путь */ }
    }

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

    var cur = getText();
    if (cur.replace(/\s+/g, '') && cur !== text) {
      var ok = global.confirm(
        'В редакторе уже есть текст.\n\n' +
        'Заменить его текстом из панели «Ассемблер»?'
      );
      if (!ok) { say('Загрузка отменена — текст редактора оставлен как был.'); return false; }
    }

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

  function mkTool(text, title, fn, attr) {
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

  function onFrameLoad() {
    tidy();
    guardPaste(doc());
    guardClear(doc());
    /* во вкладке всегда стартуем в наборе кнопками */
    setEdit(false);
    setTimeout(function () { tidy(); guardPaste(doc()); guardClear(doc()); }, 250);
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
    tools.appendChild(mkTool('⛶ на весь экран',
      'Развернуть редактор на весь экран или вернуть во вкладку', toggleFull, 'data-mk-fs'));
    head.appendChild(tools);

    box.appendChild(head);

    var body = document.createElement('div');
    body.className = 'mk-ed-body';

    var fr = document.createElement('iframe');
    fr.id = FRAME_ID;
    fr.title = 'Редактор ассемблера';
    fr.setAttribute('src', PAGE + '?embed=1&v=' + PAGE_V);
    fr.addEventListener('load', onFrameLoad);
    body.appendChild(fr);

    box.appendChild(body);
    pane.appendChild(box);

    code.parentNode.insertBefore(pane, code.nextSibling);
    return true;
  }

  /* ---------- полный экран ---------- */

  function applyFull() {
    var pane = document.getElementById(PANE_ID);
    if (!pane) return;

    pane.classList.toggle('mk-ed-full', full);
    document.body.classList.toggle('mk-ed-lock', full);

    var b = pane.querySelector('[data-mk-fs]');
    if (b) {
      b.textContent = full ? '⤢ во вкладку' : '⛶ на весь экран';
      b.title = full ? 'Вернуть редактор во вкладку' : 'Развернуть редактор на весь экран';
    }

    say(full ? 'Редактор развёрнут на весь экран' : 'Редактор вернулся во вкладку');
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

  global.addEventListener('message', function (e) {
    var d = e && e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'asm-fs') toggleFull();
    if (d.type === 'asmready') { tidy(); guardPaste(doc()); guardClear(doc()); setEdit(false); }
  });

  /* ---------- показ вкладки ---------- */

  function show() {
    injectCss();
    hookTabs();
    ensureTabButton();

    if (!ensurePane()) {
      say('Не нашлось место для вкладки «Редактор».');
      return false;
    }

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

    tidy();
    guardPaste(doc());
    guardClear(doc());
    grabKeyboardAway();
    setTimeout(function () { tidy(); guardPaste(doc()); guardClear(doc()); }, 200);

    say('Редактор: «→ в ассемблер» кладёт текст в панель «Ассемблер» ' +
        'на вкладке «Код». В память ничего не пишется.');
    return true;
  }

  /* ---------- перехват клика по вкладкам ---------- */
  function hookTabs() {
    var tabs = document.getElementById('tabs');
    if (!tabs || tabs.getAttribute('data-mk-asm-tab') === '1') return;
    tabs.setAttribute('data-mk-asm-tab', '1');

    tabs.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-tab]') : null;
      if (!b) return;

      if (b.getAttribute('data-tab') !== TAB) {
        grabKeyboardAway();
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      full = false;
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
    pageVersion: PAGE_V,
    tab: TAB,
    show: show,
    getText: getText,
    setText: setText,
    toAsm: toAsm,
    fromAsm: fromAsm,
    field: asmField,
    tidy: tidy,
    setEdit: setEdit,
    keyboardOff: grabKeyboardAway,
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
