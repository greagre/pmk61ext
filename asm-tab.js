/* =========================================================
   pmk61ext / asm-tab.js  (v10, 30.11.2026)

   ОТДЕЛЬНАЯ ВКЛАДКА «РЕДАКТОР»

       Числа | Регистры | Код | Журнал | Редактор

   Внутри — iframe со страницей asm-page.html: поле с нумерацией строк
   и клавиатура key61.js.

   ЧТО ИЗМЕНЕНО В v10

     РАСКЛАДКА КАК У ПАНЕЛИ «АССЕМБЛЕР»

     Пользователь поправил: кнопки действий должны стоять СНИЗУ,
     под рабочей областью, а не сверху. Вверху остаётся только
     сворачивание с названием и две иконки — копирование и полный экран.

       ▾  РЕДАКТОР                          ⧉   ⛶
       ┌──────────────────────────────────────────┐
       │ [ — свой текст —            ▾ ]           │   выбор из библиотеки
       ├──────────────────────────────────────────┤
       │  поле с номерами строк и клавиатура       │
       ├──────────────────────────────────────────┤
       │ → в ассемблер  ← из ассемблера            │
       │ Вставить  Правка  Очистить                │   один ряд, внизу
       └──────────────────────────────────────────┘

     • ▾ и название «РЕДАКТОР» — как у панелей «Ассемблер» и «Коды
       и нажатия». Свернул — остаётся одна строка с названием, ровно
       как у панели ассемблера с надписью «Ассемблер: текст → память».
     • ⧉ копирование и ⛶ полный экран — те же две иконки, что в шапке
       панели ассемблера на вкладке «Код».
     • Выпадающий список сверху — общее хранилище: он читает ту же
       библиотеку pmk61/library, что и панель ассемблера и окно ☰.
       Выбрал программу — её текст встал в редактор.
     • Все кнопки одного размера: высота 32, радиус 8, шрифт 12.

   ЧТО БЫЛО РАНЬШЕ (кратко)

     v9  шапка в один ряд, кнопки убраны из страницы (оказалось —
         не туда: пользователь просил вниз).
     v8  своё окно вместо системного confirm (asm-page.html v14).
     v7  своё окно для кнопок шапки.
     v6  своё подтверждение у «Очистить».
     v5  клавиатура Android под контролем кнопки «Правка».
     v4  убраны лишние кнопки страницы.
     v3  справка убрана под «Как набирать».
     v2  полный экран, номер версии страницы в адресе.

   ПОЧЕМУ СВОЙ ОБРАБОТЧИК КЛИКА ПО ВКЛАДКЕ

   ui.js знает только четыре вкладки: TABS = [num, regs, code, log],
   и setTab('editor') свёл бы выбор к «Числа». Поэтому клик по кнопке
   «Редактор» перехватывается в capture-фазе на #tabs и до ui.js
   не доходит.

   ПОДКЛЮЧЕНИЕ (index.html):

     <script src="asm-tab.js?v=10"></script>
     <script src="asm-button.js?v=3"></script>
     <script src="topbar.js?v=3"></script>

   Кнопка ✎ в верхней панели открывает именно эту вкладку.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 10;
  var PAGE = 'asm-page.html';
  var PAGE_V = 15;
  var TAB = 'editor';
  var PANE_ID = 'tabEditor';
  var FRAME_ID = 'asmTabFrame';
  var TAB_KEY = 'pmk61/tab';
  var FOLD_KEY = 'pmk61ext/asm-tab/fold';
  var LIB_KEY = 'pmk61/library';

  var full = false;
  var folded = false;
  var editing = false;
  var libPicker = null;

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

      /* ШАПКА: только сворачивание, название и две иконки.
         Ровно как шапка панели «Ассемблер: текст → память». */
      '.mk-ed-head{display:flex;align-items:center;gap:6px;padding:0 0 8px}',
      '.mk-ed-fold{flex:0 0 auto;width:32px;height:32px;padding:0;border:1px solid var(--line);',
        'border-radius:8px;background:var(--panel);color:var(--muted);cursor:pointer;',
        'font:700 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        '-webkit-tap-highlight-color:transparent}',
      '.mk-ed-fold:active{background:var(--sel);color:var(--sel-ink)}',
      '.mk-ed-title{flex:1 1 auto;color:var(--muted);',
        'font:700 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'letter-spacing:.5px;text-transform:uppercase}',

      '.mk-ed-ico{flex:0 0 auto;width:32px;height:32px;padding:0;border:1px solid var(--line);',
        'border-radius:8px;background:var(--panel);color:var(--ink);cursor:pointer;',
        'font:600 14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'display:flex;align-items:center;justify-content:center;',
        '-webkit-tap-highlight-color:transparent}',
      '.mk-ed-ico:active{background:var(--sel);border-color:var(--accent);color:var(--sel-ink)}',

      /* ВЫБОР ИЗ БИБЛИОТЕКИ — как select панели ассемблера */
      '.mk-ed-sel{width:100%;box-sizing:border-box;margin:0 0 8px;padding:8px;',
        'border-radius:8px;border:1px solid var(--line);background:var(--panel);',
        'color:inherit;font:13px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}',

      /* ТЕЛО */
      '.mk-ed-body{height:62vh;min-height:220px;border:1px solid var(--line);border-radius:10px;',
        'overflow:hidden;background:var(--panel)}',
      '.mk-ed-body iframe{display:block;width:100%;height:100%;border:0;background:transparent}',

      /* НИЖНИЙ РЯД КНОПОК — все одного размера */
      '.mk-ed-foot{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}',
      '.mk-ed-foot button{flex:0 0 auto;height:32px;padding:0 12px;border:1px solid var(--line);',
        'border-radius:8px;background:var(--panel);color:var(--text);',
        'font:600 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'cursor:pointer;-webkit-tap-highlight-color:transparent;white-space:nowrap}',
      '.mk-ed-foot button:active{background:var(--sel);border-color:var(--accent);color:var(--sel-ink)}',
      '.mk-ed-foot button.mk-on{border-color:var(--accent);color:var(--accent);background:var(--sel)}',

      /* СВЁРНУТО — остаётся одна шапка с названием */
      '.mk-ed.folded .mk-ed-sel,.mk-ed.folded .mk-ed-body,.mk-ed.folded .mk-ed-foot{display:none}',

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

      '@media (max-height:640px){.mk-ed-body{height:52vh}}'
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
  function applyEdit(on) {
    editing = !!on;
    var a = api();
    if (a && typeof a.setEdit === 'function') {
      try { a.setEdit(editing); } catch (e) { /* ниже */ }
    }
    var b = document.querySelector('#tabEditor [data-mk-edit]');
    if (b) {
      b.classList.toggle('mk-on', editing);
      b.textContent = editing ? 'Правка: вкл' : 'Правка';
      b.title = editing
        ? 'Выключить ручную правку и клавиатуру Android'
        : 'Включить ручную правку: клавиатура Android появится по тапу в поле';
    }
    if (!editing) {
      var area = innerArea();
      if (area) { try { area.blur(); } catch (e) {} }
    }
    return editing;
  }

  function setEdit(on) { return applyEdit(on); }

  function grabKeyboardAway() { applyEdit(false); }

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

  /* ---------- буфер обмена ---------- */

  function readClip() {
    return new Promise(function (resolve, reject) {
      var n = global.navigator;
      if (!n || !n.clipboard || typeof n.clipboard.readText !== 'function') {
        reject(new Error('no-api'));
        return;
      }
      var p;
      try { p = n.clipboard.readText(); } catch (e) { reject(e); return; }
      Promise.resolve(p).then(resolve, reject);
    });
  }

  function writeClip(text) {
    var n = global.navigator;
    if (n && n.clipboard && typeof n.clipboard.writeText === 'function') {
      return Promise.resolve(n.clipboard.writeText(text));
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '1');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('no-copy'));
      } catch (e) { reject(e); }
    });
  }

  function pasteClip() {
    readClip().then(function (raw) {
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
      say('Браузер не дал прочитать буфер — включи «Правка» и вставь вручную');
    });
  }

  function copyText() {
    var text = getText();
    if (!text.trim()) { say('Поле редактора пустое — копировать нечего.'); return; }
    writeClip(text).then(function () {
      say('Скопировано: ' + lines(text) + ' строк');
    }).catch(function () {
      say('Браузер не дал записать в буфер — выдели текст в поле и скопируй вручную');
    });
  }

  function clearText() {
    var text = getText();
    if (!text.replace(/\s+/g, '')) { say('Поле редактора уже пустое.'); return; }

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
      var d = doc();
      if (d) {
        var o = d.getElementById('out');
        if (o) o.innerHTML = '';
      }
      say('Поле редактора очищено. Память калькулятора не менялась.');
    });
  }

  /* ---------- библиотека: общее хранилище ----------
     Тот же ключ, что у панели ассемблера и у окна ☰ (shelf.js):
     pmk61/library, массив записей {id, name, asm, prog, …}.
     Выбрал программу — её текст встал в редактор на правку. */

  function loadLib() {
    try {
      var raw = localStorage.getItem(LIB_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function fillLibrary() {
    if (!libPicker) return;

    var arr = loadLib();
    var keep = libPicker.value;

    libPicker.innerHTML = '';

    var own = document.createElement('option');
    own.value = '';
    own.textContent = '— свой текст —';
    libPicker.appendChild(own);

    var count = 0;
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i] || {};
      if (typeof e.asm !== 'string' || !e.asm.trim()) continue;
      var op = document.createElement('option');
      op.value = String(e.id || ('idx-' + i));
      op.textContent = (e.name || 'без имени') + ' · ' + lines(e.asm) + ' стр.';
      libPicker.appendChild(op);
      count++;
    }

    if (!count) {
      var none = document.createElement('option');
      none.value = '';
      none.disabled = true;
      none.textContent = '— в библиотеке пока пусто —';
      libPicker.appendChild(none);
      libPicker.value = '';
    } else if (keep) {
      libPicker.value = keep;
      if (libPicker.value !== keep) libPicker.value = '';
    }
  }

  function loadFromLibrary(id) {
    if (!id) return false;
    var arr = loadLib();
    var rec = null;
    for (var i = 0; i < arr.length; i++) {
      if (String(arr[i] && arr[i].id) === String(id)) { rec = arr[i]; break; }
    }
    if (!rec || typeof rec.asm !== 'string') {
      say('Запись не нашлась в библиотеке — обнови список.');
      fillLibrary();
      return false;
    }

    var text = rec.asm;
    var cur = getText();

    function put() {
      if (!setText(text)) { say('Редактор не загрузился — обнови страницу.'); return; }
      applyEdit(false);
      say('Из библиотеки загружено «' + (rec.name || 'без имени') + '»: ' +
          lines(text) + ' строк. Дальше «→ в ассемблер».');
    }

    if (cur.replace(/\s+/g, '') && cur !== text) {
      ask({
        title: 'Заменить текст в редакторе?',
        text: 'Сейчас в редакторе: ' + lines(cur) + ' строк.\n' +
              'В программе «' + (rec.name || 'без имени') + '»: ' + lines(text) + ' строк.',
        buttons: [
          { text: 'Отмена', value: false },
          { text: 'Загрузить', value: true, primary: true }
        ]
      }).then(function (ok) {
        if (!ok) { say('Загрузка отменена — текст редактора оставлен как был.'); return; }
        put();
      });
      return true;
    }

    put();
    return true;
  }

  /* ---------- уборка страницы редактора во вкладке ----------
     Внутри рамки кнопки страницы не нужны: действия живут
     в нижнем ряду вкладки. Оставляем поле, клавиатуру и «Как набирать». */
  function tidy() {
    var d = doc();
    if (!d || !d.body || !d.head) return false;
    if (d.documentElement.getAttribute('data-mk-tidy') === '3') return true;
    d.documentElement.setAttribute('data-mk-tidy', '3');

    var st = d.createElement('style');
    st.textContent = [
      '#btnPaste,#btnEdit,#btnFs,#btnToCalc{display:none!important}',
      '.acts{display:none!important}',
      '#btnBuild,#btnFormat,#btnLib,#btnJson,#out,.lib{display:none!important}',

      '.mk-help{margin:10px 0 0;border-top:1px solid var(--line);padding-top:6px}',
      '.mk-help>summary{cursor:pointer;color:var(--muted);font-size:12.5px;padding:4px 0;',
        '-webkit-user-select:none;user-select:none;list-style:none;display:block}',
      '.mk-help>summary::-webkit-details-marker{display:none}',
      '.mk-help>summary::before{content:"? "}',
      '.mk-help[open]>summary{color:var(--ink)}',
      '.mk-help .hint{margin:6px 0 0}',

      /* поле не должно подпирать края рамки */
      'body{padding:8px!important}'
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
    if (!text.trim()) { say('Поле редактора пустое — набери программу.'); return false; }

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
      applyEdit(false);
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

  /* ---------- шапка, список и нижний ряд ---------- */

  function mkIco(text, title, fn, attr) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'mk-ed-ico';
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

  function onFrameLoad() {
    tidy();
    applyEdit(false);
    setTimeout(tidy, 250);
  }

  function applyFold() {
    var box = document.querySelector('#tabEditor .mk-ed');
    if (box) box.classList.toggle('folded', folded);
    var b = document.querySelector('#tabEditor [data-mk-fold]');
    if (b) {
      b.textContent = folded ? '\u25B8' : '\u25BE';
      b.title = folded ? 'Развернуть редактор' : 'Свернуть редактор';
    }
  }

  function toggleFold() {
    folded = !folded;
    try { localStorage.setItem(FOLD_KEY, folded ? '1' : '0'); } catch (e) {}
    applyFold();
    if (!folded) {
      tidy();
      fillLibrary();
    }
    return folded;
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

    /* ---- шапка: сворачивание + название + копирование + полный экран ---- */
    var head = document.createElement('div');
    head.className = 'mk-ed-head';

    var foldBtn = document.createElement('button');
    foldBtn.type = 'button';
    foldBtn.className = 'mk-ed-fold';
    foldBtn.setAttribute('data-mk-fold', '1');
    foldBtn.textContent = '\u25BE';
    foldBtn.title = 'Свернуть редактор';
    foldBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggleFold();
    });
    head.appendChild(foldBtn);

    var title = document.createElement('div');
    title.className = 'mk-ed-title';
    title.textContent = 'Редактор';
    head.appendChild(title);

    head.appendChild(mkIco('\u29C9',
      'Скопировать текст редактора в буфер обмена', copyText));
    head.appendChild(mkIco('\u26F6',
      'Развернуть редактор на весь экран или вернуть во вкладку',
      toggleFull, 'data-mk-fs'));

    box.appendChild(head);

    /* ---- выбор из библиотеки ---- */
    libPicker = document.createElement('select');
    libPicker.className = 'mk-ed-sel';
    libPicker.title = 'Программа из общего хранилища — загрузить текст в редактор';
    libPicker.addEventListener('change', function () {
      var id = libPicker.value;
      if (!id) return;
      loadFromLibrary(id);
    });
    libPicker.addEventListener('focus', fillLibrary);
    box.appendChild(libPicker);

    /* ---- тело: страница редактора ---- */
    var body = document.createElement('div');
    body.className = 'mk-ed-body';

    var fr = document.createElement('iframe');
    fr.id = FRAME_ID;
    fr.title = 'Редактор ассемблера';
    fr.setAttribute('src', PAGE + '?embed=1&v=' + PAGE_V);
    fr.addEventListener('load', onFrameLoad);
    body.appendChild(fr);

    box.appendChild(body);

    /* ---- НИЗ: все действия, один размер ---- */
    var foot = document.createElement('div');
    foot.className = 'mk-ed-foot';

    foot.appendChild(mkAct('→ в ассемблер',
      'Передать текст в панель «Ассемблер» на вкладке «Код» (память не меняется)', toAsm));
    foot.appendChild(mkAct('← из ассемблера',
      'Взять текст из панели «Ассемблер» и загрузить сюда на правку', fromAsm));
    foot.appendChild(mkAct('Вставить',
      'Вставить текст из буфера обмена', pasteClip));
    foot.appendChild(mkAct('Правка',
      'Включить ручную правку: клавиатура Android появится по тапу в поле',
      function () { applyEdit(!editing); }, 'data-mk-edit'));
    foot.appendChild(mkAct('Очистить',
      'Очистить поле редактора (память калькулятора не меняется)', clearText));

    box.appendChild(foot);
    pane.appendChild(box);

    code.parentNode.insertBefore(pane, code.nextSibling);

    try { folded = localStorage.getItem(FOLD_KEY) === '1'; } catch (e) { folded = false; }
    applyFold();
    fillLibrary();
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
      b.textContent = full ? '\u2922' : '\u26F6';
      b.title = full ? 'Вернуть редактор во вкладку' : 'Развернуть редактор на весь экран';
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

  global.addEventListener('message', function (e) {
    var d = e && e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'asm-fs') toggleFull();
    if (d.type === 'asmready') { tidy(); applyEdit(false); }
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
    applyEdit(false);
    fillLibrary();
    setTimeout(tidy, 200);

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
    paste: pasteClip,
    copy: copyText,
    clear: clearText,
    field: asmField,
    tidy: tidy,
    setEdit: setEdit,
    keyboardOff: grabKeyboardAway,
    toggleFold: toggleFold,
    isFolded: function () { return folded; },
    toggleFull: toggleFull,
    setFull: setFull,
    isFull: function () { return full; },
    ask: ask,
    fillLibrary: fillLibrary,
    loadFromLibrary: loadFromLibrary,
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
