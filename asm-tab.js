/* =========================================================
   pmk61ext / asm-tab.js  (v9, 30.11.2026)

   ОТДЕЛЬНАЯ ВКЛАДКА «РЕДАКТОР»

       Числа | Регистры | Код | Журнал | Редактор

   Внутри — iframe со страницей asm-page.html: поле с нумерацией строк
   и клавиатура key61.js.

   ЧТО ИЗМЕНЕНО В v9

     ШАПКА КАК У ПАНЕЛИ «АССЕМБЛЕР» — ОДИН РЯД КНОПОК, БЕЗ РАЗБРОСА.

     До v9 кнопки жили в двух местах: внутри страницы над полем
     («Вставить», «Правка текста») и под полем («Скопировать программу»,
     «Очистить»), плюс отдельный ряд в шапке вкладки. Размеры у всех были
     разные, и на телефоне это выглядело как три разных набора.

     Теперь так, как на вкладке «Код» у панели ассемблера:

       ▾  РЕДАКТОР     → в ассемблер  ← из ассемблера
                       Вставить  Правка  Копировать  Очистить  ⛶

     • слева треугольник сворачивания и название — ровно как у панелей
       «Ассемблер» и «Коды и нажатия», которые даёт collapse.js;
     • все действия в одном ряду, одинаковая высота 32 px, один радиус,
       один шрифт;
     • внутри страницы кнопки больше не рисуются (скрыты) — над полем
       и под полем ничего нет, только поле и клавиатура;
     • ⛶ на весь экран одна, в этом же ряду;
     • «Копировать» — та же кнопка, что «Скопировать программу» в панели
       ассемблера, только теперь в шапке вкладки.

   СВЯЗЬ С ПАНЕЛЬЮ «АССЕМБЛЕР» (вкладка «Код»)

     «→ в ассемблер»  текст уходит в поле панели «Ассемблер».
                      Память калькулятора НЕ меняется: коды кладёт
                      только «Собрать и загрузить» той панели.
     «← из ассемблера» текст из панели грузится сюда на правку.

   ЧТО БЫЛО РАНЬШЕ (кратко)

     v8  своё окно вместо системного confirm убрано в самой странице
         (asm-page.html v14), перехваты оставлены страховкой.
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

     <script src="asm-tab.js?v=9"></script>
     <script src="asm-button.js?v=3"></script>
     <script src="topbar.js?v=3"></script>

   Кнопка ✎ в верхней панели открывает именно эту вкладку.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 9;
  var PAGE = 'asm-page.html';
  var PAGE_V = 15;
  var TAB = 'editor';
  var PANE_ID = 'tabEditor';
  var FRAME_ID = 'asmTabFrame';
  var TAB_KEY = 'pmk61/tab';
  var FOLD_KEY = 'pmk61ext/asm-tab/fold';

  var full = false;
  var folded = false;
  var editing = false;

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

      /* одна шапка: треугольник + название + ряд кнопок */
      '.mk-ed-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:0 0 8px}',
      '.mk-ed-fold{flex:0 0 auto;width:32px;height:32px;padding:0;border:1px solid var(--line);',
        'border-radius:8px;background:var(--panel);color:var(--muted);cursor:pointer;',
        'font:700 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        '-webkit-tap-highlight-color:transparent}',
      '.mk-ed-fold:active{background:var(--sel);color:var(--sel-ink)}',
      '.mk-ed-title{flex:0 0 auto;color:var(--muted);',
        'font:700 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'letter-spacing:.5px;text-transform:uppercase}',

      '.mk-ed-tools{flex:1 1 auto;display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}',
      '.mk-ed-tools button{flex:0 0 auto;height:32px;padding:0 10px;border:1px solid var(--line);',
        'border-radius:8px;background:var(--panel);color:var(--text);',
        'font:600 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'cursor:pointer;-webkit-tap-highlight-color:transparent;white-space:nowrap}',
      '.mk-ed-tools button:active{background:var(--sel);border-color:var(--accent);color:var(--sel-ink)}',
      '.mk-ed-tools button.mk-on{border-color:var(--accent);color:var(--accent);background:var(--sel)}',

      '.mk-ed-body{height:68vh;min-height:240px;border:1px solid var(--line);border-radius:10px;',
        'overflow:hidden;background:var(--panel)}',
      '.mk-ed-body iframe{display:block;width:100%;height:100%;border:0;background:transparent}',

      /* свёрнуто — остаётся одна шапка, как у панелей collapse.js */
      '.mk-ed.folded .mk-ed-body{display:none}',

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

      '@media (max-height:640px){.mk-ed-body{height:58vh}}'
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

  /* ---------- уборка страницы редактора во вкладке ----------
     Внутри рамки кнопки страницы не нужны: все действия переехали
     в шапку вкладки. Скрываем и верхний ряд, и нижний. */
  function tidy() {
    var d = doc();
    if (!d || !d.body || !d.head) return false;
    if (d.documentElement.getAttribute('data-mk-tidy') === '2') return true;
    d.documentElement.setAttribute('data-mk-tidy', '2');

    var st = d.createElement('style');
    st.textContent = [
      /* верхний ряд страницы: Вставить, Правка, ⛶ */
      '#btnPaste,#btnEdit,#btnFs,#btnToCalc{display:none!important}',
      /* нижний ряд: Собрать, Оформить, Сохранить, JSON, Скопировать, Очистить */
      '.acts{display:none!important}',
      '#btnBuild,#btnFormat,#btnLib,#btnJson,#out,.lib{display:none!important}',

      /* внутри рамки поле не должно подпирать края — воздуха по краям */
      '.mk-help{margin:10px 0 0;border-top:1px solid var(--line);padding-top:6px}',
      '.mk-help>summary{cursor:pointer;color:var(--muted);font-size:12.5px;padding:4px 0;',
        '-webkit-user-select:none;user-select:none;list-style:none;display:block}',
      '.mk-help>summary::-webkit-details-marker{display:none}',
      '.mk-help>summary::before{content:"? "}',
      '.mk-help[open]>summary{color:var(--ink)}',
      '.mk-help .hint{margin:6px 0 0}'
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

  /* ---------- шапка и тело вкладки ---------- */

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
    if (!folded) { tidy(); }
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

    /* ---- шапка: сворачивание + название + все кнопки ---- */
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

    var tools = document.createElement('div');
    tools.className = 'mk-ed-tools';

    tools.appendChild(mkTool('→ в ассемблер',
      'Передать текст в панель «Ассемблер» на вкладке «Код» (память не меняется)', toAsm));
    tools.appendChild(mkTool('← из ассемблера',
      'Взять текст из панели «Ассемблер» и загрузить сюда на правку', fromAsm));
    tools.appendChild(mkTool('Вставить',
      'Вставить текст из буфера обмена', pasteClip));
    tools.appendChild(mkTool('Правка',
      'Включить ручную правку: клавиатура Android появится по тапу в поле',
      function () { applyEdit(!editing); }, 'data-mk-edit'));
    tools.appendChild(mkTool('Копировать',
      'Скопировать текст редактора в буфер обмена', copyText));
    tools.appendChild(mkTool('Очистить',
      'Очистить поле редактора (память калькулятора не меняется)', clearText));
    tools.appendChild(mkTool('\u26F6',
      'Развернуть редактор на весь экран или вернуть во вкладку', toggleFull, 'data-mk-fs'));

    head.appendChild(tools);
    box.appendChild(head);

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
    pane.appendChild(box);

    code.parentNode.insertBefore(pane, code.nextSibling);

    try { folded = localStorage.getItem(FOLD_KEY) === '1'; } catch (e) { folded = false; }
    applyFold();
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
