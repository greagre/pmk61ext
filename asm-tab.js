/* =========================================================
   pmk61ext / asm-tab.js  (v8, 30.11.2026)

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

   ЧТО СДЕЛАНО В v8

     ГЛАВНОЕ: СИСТЕМНОЕ ОКНО УБРАНО В САМОЙ СТРАНИЦЕ.

     В v7 своё окно было только у кнопок в шапке вкладки. А кнопка
     «Очистить» живёт внутри страницы редактора, и её window.confirm
     показывался как диалог Android «Подтвердите действие на сайте
     https://greagre.github.io» с чекбоксом «Запретить диалоговые окна» —
     перехватить его снаружи нельзя.

     Поэтому asm-page.html переписана (v14): внутри страницы теперь своё
     окно ask() вместо window.confirm и window.prompt. Через него идут
     очистка поля, вставка при непустом поле, сохранение в библиотеку
     (с полем названия), перезапись и удаление из библиотеки.

     Здесь поднят номер версии страницы (PAGE_V = 14), чтобы браузер
     не отдал из кэша прежнюю сборку с confirm.

     Перехваты guardPaste/guardClear оставлены как страховка: если
     страница почему-то придёт старая, клик по «Вставить» или «Очистить»
     всё равно уйдёт в своё окно, а не в системный диалог.

   ЧТО БЫЛО В v7

     Своё окно вместо window.confirm для кнопок в шапке вкладки:
     «→ в ассемблер» и «← из ассемблера».

   ЧТО БЫЛО В v6

     СВОЁ ПОДТВЕРЖДЕНИЕ У КНОПКИ «ОЧИСТИТЬ» (ещё через confirm).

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
     • страница грузится с номером версии (&v=…), чтобы браузер не отдал
       из кэша прошлую сборку.

   ПОЧЕМУ СВОЙ ОБРАБОТЧИК КЛИКА

   ui.js знает только четыре вкладки: TABS = [num, regs, code, log],
   и setTab('editor') свёл бы выбор к «Числа». Поэтому клик по кнопке
   «Редактор» перехватывается в capture-фазе на #tabs и до ui.js
   не доходит.

   ПОДКЛЮЧЕНИЕ (index.html):

     <script src="asm-tab.js?v=8"></script>
     <script src="asm-button.js?v=3"></script>
     <script src="topbar.js?v=3"></script>

   Кнопка ✎ в верхней панели открывает именно эту вкладку.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 8;
  var PAGE = 'asm-page.html';
  var PAGE_V = 14;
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

  /* ---------- своё окно подтверждения ----------
     Никаких window.confirm: в WebView это системный диалог Android
     с адресом сайта и чекбоксом «Запретить диалоговые окна». */
  function ask(opts) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'mk-ask';

      var box = document.createElement('div');
      box.className = 'mk-ask-box';

      if (opts && opts.title) {
        var t = document.createElement('div');
        t.className = 'mk-ask-t';
        t.textContent = opts.title;
        box.appendChild(t);
      }

      if (opts && opts.text) {
        var m = document.createElement('div');
        m.className = 'mk-ask-m';
        m.textContent = opts.text;
        box.appendChild(m);
      }

      var row = document.createElement('div');
      row.className = 'mk-ask-b';

      var done = false;
      function close(v) {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey, true);
        if (ov.parentNode) ov.parentNode.removeChild(ov);
        resolve(v);
      }

      function onKey(ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); close(null); }
      }

      var buttons = (opts && opts.buttons) || [
        { text: 'Отмена', value: null },
        { text: 'ОК', value: true, primary: true }
      ];

      buttons.forEach(function (spec) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = spec.text;
        if (spec.primary) b.className = 'mk-ask-ok';
        b.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          close('value' in spec ? spec.value : true);
        });
        row.appendChild(b);
      });

      box.appendChild(row);
      ov.appendChild(box);

      ov.addEventListener('click', function (ev) {
        if (ev.target === ov) close(null);
      });

      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(ov);
    });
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

      /* своё окно подтверждения — вместо системного диалога Android */
      '.mk-ask{position:fixed;inset:0;z-index:9700;background:rgba(0,0,0,.45);',
        'display:flex;align-items:center;justify-content:center;padding:18px}',
      '.mk-ask-box{width:100%;max-width:340px;background:var(--panel);color:var(--text);',
        'border:1px solid var(--line);border-radius:16px;padding:16px;',
        'box-shadow:0 12px 34px rgba(0,0,0,.34)}',
      '.mk-ask-t{font:700 15.5px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'margin-bottom:8px}',
      '.mk-ask-m{font:13.5px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'color:var(--muted);white-space:pre-line}',
      '.mk-ask-b{display:flex;gap:8px;margin-top:16px}',
      '.mk-ask-b button{flex:1 1 0;padding:12px 8px;border-radius:11px;',
        'border:1px solid var(--line);background:var(--bg);color:var(--text);',
        'font:600 13.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.mk-ask-b button:active{transform:translateY(1px)}',
      '.mk-ask-b button.mk-ask-ok{border-color:var(--accent);color:var(--accent)}',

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

  /* ---------- текст ---------- */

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

  function insertText(t) {
    var a = api();
    if (a && typeof a.insertRaw === 'function') {
      try { a.insertRaw(t); return true; } catch (e) { /* ниже */ }
    }
    return setText(t);
  }

  /* ---------- «Вставить» без выезда клавиатуры ----------
     Страховка на случай, если страница пришла из кэша старой сборкой:
     перехватываем клик по #btnPaste и показываем своё окно. */
  function guardPaste(d) {
    if (!d || !d.documentElement) return false;
    if (d.documentElement.getAttribute('data-mk-paste') === '2') return true;
    d.documentElement.setAttribute('data-mk-paste', '2');

    d.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('#btnPaste') : null;
      if (!b) return;

      ev.preventDefault();
      ev.stopImmediatePropagation();

      if (!global.navigator || !global.navigator.clipboard ||
          typeof global.navigator.clipboard.readText !== 'function') {
        say('Браузер не дал прочитать буфер — включи «Правка текста» и вставь вручную');
        return;
      }

      var p;
      try {
        p = global.navigator.clipboard.readText();
      } catch (e) {
        say('Браузер не дал прочитать буфер — включи «Правка текста» и вставь вручную');
        return;
      }

      Promise.resolve(p).then(function (raw) {
        var text = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n');
        if (!text.replace(/\s+/g, '')) {
          say('В буфере обмена пусто или там только пробелы');
          return;
        }

        var cur = getText();
        if (!cur.replace(/\s+/g, '')) {
          setText(text);
          say('Вставлено: ' + lines(text) + ' строк');
          return;
        }

        ask({
          title: 'В редакторе уже есть текст',
          text: 'Сейчас строк: ' + lines(cur) + '.\nВо вставке: ' + lines(text) + '.\nЧто сделать?',
          buttons: [
            { text: 'Отмена', value: 'no' },
            { text: 'В курсор', value: 'ins' },
            { text: 'Заменить', value: 'rep', primary: true }
          ]
        }).then(function (mode) {
          if (!mode || mode === 'no') { say('Вставка отменена — текст остался как был.'); return; }
          if (mode === 'ins') {
            insertText(text);
            say('Вставлено в место курсора: ' + lines(text) + ' строк');
          } else {
            setText(text);
            say('Текст заменён: ' + lines(text) + ' строк');
          }
        });
      }).catch(function () {
        say('Браузер не дал прочитать буфер — включи «Правка текста» и вставь вручную');
      });
    }, true);

    return true;
  }

  /* ---------- «Очистить»: своё короткое окно ----------
     Страховка на случай старой страницы из кэша. В asm-page.html v14
     своё окно уже выстроено внутри самой страницы — тогда этот перехват
     просто срабатывает первым и показывает такое же окно. */
  function guardClear(d) {
    if (!d || !d.documentElement) return false;
    if (d.documentElement.getAttribute('data-mk-clear') === '2') return true;
    d.documentElement.setAttribute('data-mk-clear', '2');

    d.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('#btnClear') : null;
      if (!b) return;

      ev.preventDefault();
      ev.stopImmediatePropagation();

      var text = getText();
      if (!text.replace(/\s+/g, '')) {
        say('Поле редактора уже пустое.');
        return;
      }

      ask({
        title: 'Очистить поле редактора?',
        text: 'Строк: ' + lines(text) + '.\nВернуть текст будет нельзя. Память калькулятора не меняется.',
        buttons: [
          { text: 'Отмена', value: false },
          { text: 'Очистить', value: true, primary: true }
        ]
      }).then(function (ok) {
        if (!ok) { say('Очистка отменена — текст остался.'); return; }

        if (!setText('')) {
          var area = innerArea();
          if (area) area.value = '';
        }
        try {
          var o = d.getElementById('out');
          if (o) o.innerHTML = '';
        } catch (e) { /* нет вывода — и ладно */ }

        say('Поле редактора очищено. Память калькулятора не менялась.');
      });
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

  function doToAsm(text) {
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

  function toAsm() {
    var text = getText();
    if (!text.trim()) { say('Поле редактора пустое — наберите программу.'); return false; }

    var f = asmField();
    var busy = f && String(f.value || '').trim() && String(f.value) !== text;
    if (!busy) { doToAsm(text); return true; }

    ask({
      title: 'Заменить текст в панели «Ассемблер»?',
      text: 'Там уже есть другой текст.\nСейчас в панели: ' + lines(String(f.value || '')) +
            ' строк, в редакторе: ' + lines(text) + '.\nПамять калькулятора не меняется.',
      buttons: [
        { text: 'Отмена', value: false },
        { text: 'Заменить', value: true, primary: true }
      ]
    }).then(function (ok) {
      if (!ok) { say('Передача отменена — текст в панели оставлен как был.'); return; }
      doToAsm(text);
    });
    return true;
  }

  function fromAsm() {
    var f = asmField();
    if (!f) { say('Панель «Ассемблер» не найдена — открой вкладку «Код».'); return false; }

    var text = String(f.value || '');
    if (!text.trim()) { say('В панели «Ассемблер» поле пустое — грузить нечего.'); return false; }

    function load() {
      if (!setText(text)) { say('Редактор не загрузился — обнови страницу.'); return; }
      show();
      say('Текст из панели «Ассемблер» загружен в редактор: ' + lines(text) + ' строк');
    }

    var cur = getText();
    if (cur.replace(/\s+/g, '') && cur !== text) {
      ask({
        title: 'Заменить текст в редакторе?',
        text: 'В редакторе уже есть другой текст.\nСейчас в редакторе: ' + lines(cur) +
              ' строк, в панели: ' + lines(text) + '.',
        buttons: [
          { text: 'Отмена', value: false },
          { text: 'Заменить', value: true, primary: true }
        ]
      }).then(function (ok) {
        if (!ok) { say('Загрузка отменена — текст редактора оставлен как был.'); return; }
        load();
      });
      return true;
    }

    load();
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
    ask: ask,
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
