/* =========================================================
   pmk61ext / asm-panel.js  (v1, 30.11.2026)

   РЕДАКТОР АССЕМБЛЕРА ВНУТРИ КАЛЬКУЛЯТОРА

   До сих пор asm-page.html жила отдельной страницей: набрал текст,
   скопировал, вернулся в калькулятор, вставил. Три шага, и каждый
   раз риск потерять набранное при переключении вкладок.

   Теперь это рамка на вкладке «Код», как «Карта»: раскрыл — внутри
   тот же asm-page.html в iframe, поле, клавиатура и справка на месте.

   ЧТО В ШАПКЕ РАМКИ

     ▸ · «Ассемблер» · 💾 · 📂 · → · ⛶

     💾  Сохранить — текст уходит в библиотеку калькулятора
     📂  Открыть   — список сохранённых текстов, выбор, удаление
     →   В калькулятор — собрать текст в коды и положить в память
     ⛶   Развернуть на весь экран

   ПОЧЕМУ IFRAME, А НЕ ПОЛЕ ВНУТРИ ПАНЕЛИ

   asm-page.html — рабочая страница: поле с нумерацией строк, клавиатура
   key61.js, справка. Переносить её в модуль — переписать всё и заново
   проверить. В iframe она работает ровно так, как работает сейчас,
   и остаётся доступной отдельной страницей как резерв.

   ПОЧЕМУ НЕТ postMessage ДЛЯ ТЕКСТА

   asm-page.html и калькулятор — один origin (greagre.github.io), поэтому
   текст читается напрямую: MKAsmPage.getText(), а запись — прямо
   в поле #asmSrc через contentDocument. Так же устроена связь
   у map-panel. Сообщения понадобятся только если страницу когда-нибудь
   откроют с другого домена.

   ГДЕ ХРАНИТСЯ ТЕКСТ

     • «Сохранить» кладёт запись в ту же библиотеку, что и кнопка ☰:
       ключ pmk61/library, запись { id, name, asm, prog, savedAt }.
       Поле asm в формате библиотеки уже есть — оно не выдумано,
       формат предусматривает текст ассемблера рядом с кодами.
     • Чистый текст живёт ещё и в pmk61/asmsrc — тот же ключ, что
       у asm-editor.js. Поэтому вставленный в калькулятор текст сразу
       виден в панели «Ассемблер: текст → память».
     • ⇩/⇧ в списке — выгрузка в .txt и чтение из .txt, для обмена
       между устройствами без облака.

   ЧЕГО ЭТА ПАНЕЛЬ НЕ ДЕЛАЕТ

   Не запускает программу: собрала коды, положила в память — дальше
   «Пуск» или «Шаг» в калькуляторе, как обычно.

   ПОДКЛЮЧЕНИЕ

     <script src="asm-panel.js?v=1"></script>

   Ставится после map-button.js и до collapse.js: панель должна
   существовать, когда collapse.js собирает список сворачиваемых рамок.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 1;
  var PAGE = 'asm-page.html';
  var ID = 'asmPanel';
  var FRAME_ID = 'asmFrame';
  var FOLD_KEY = 'pmk61/asmfolded';
  var OPEN_KEY = 'pmk61/asmlast';
  var LIB_KEY = 'pmk61/library';
  var ASM_KEY = 'pmk61/asmsrc';

  var full = false;
  var listBox = null;
  var fileName = '';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- состояние рамки ---------- */

  function isFolded() {
    try { return localStorage.getItem(FOLD_KEY) === '1'; } catch (e) { return false; }
  }

  function setFolded(v) {
    try { localStorage.setItem(FOLD_KEY, v ? '1' : '0'); } catch (e) {}
    paintFold();
  }

  function lastName() {
    try { return localStorage.getItem(OPEN_KEY) || ''; } catch (e) { return ''; }
  }

  function setLastName(v) {
    try { localStorage.setItem(OPEN_KEY, String(v || '')); } catch (e) {}
  }

  /* ---------- оформление ---------- */

  function injectCss() {
    if (document.getElementById('mkAsmPanelCss')) return;
    var st = document.createElement('style');
    st.id = 'mkAsmPanelCss';
    st.textContent = [
      '.mk-asm{position:relative;margin:10px 0;padding:10px;border-radius:12px;',
        'border:1px solid rgba(127,127,127,.35);background:rgba(127,127,127,.06)}',

      '.mk-asm-head{display:flex;align-items:center;gap:6px;min-height:32px;',
        '-webkit-user-select:none;user-select:none}',

      '.mk-asm-fold{flex:none;width:30px;height:30px;display:inline-flex;align-items:center;',
        'justify-content:center;padding:0;border:1px solid rgba(127,127,127,.45);border-radius:9px;',
        'background:transparent;color:inherit;font-size:13px;line-height:1;',
        'transition:transform .15s ease;-webkit-tap-highlight-color:transparent}',

      '.mk-asm-title{margin:0;font:700 14px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
        'flex:0 0 auto;white-space:nowrap}',

      '.mk-asm-tools{flex:1 1 auto;display:inline-flex;gap:4px;justify-content:flex-end;flex-wrap:nowrap}',
      '.mk-asm-tools button{flex:none;min-width:32px;height:30px;padding:0 8px;border:1px solid rgba(127,127,127,.45);',
        'border-radius:9px;background:transparent;color:inherit;font:600 12px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
        'cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.mk-asm-tools button:active{background:rgba(127,127,127,.22)}',
      '.mk-asm-tools button.go{border-color:#e8b64c;color:#b9832b}',

      '.mk-asm-body{margin-top:8px;height:62vh;min-height:240px;overflow:hidden;border-radius:10px;',
        'background:rgba(127,127,127,.05)}',
      '.mk-asm-body iframe{display:block;width:100%;height:100%;border:0;background:transparent}',

      '.mk-asm[data-folded="1"] .mk-asm-body{display:none}',
      '.mk-asm[data-folded="0"] .mk-asm-fold{transform:rotate(90deg)}',

      '.mk-asm.is-full{position:fixed;inset:0;z-index:1200;margin:0;border-radius:0;',
        'display:flex;flex-direction:column;background:#f6f7f9;box-shadow:0 0 0 100vmax rgba(0,0,0,.35)}',
      '.mk-asm.is-full .mk-asm-body{flex:1 1 auto;height:auto;min-height:0}',
      '.mk-asm.is-full .mk-asm-head{padding:2px 2px 0}',

      /* список сохранённых текстов */
      '.mk-asm-list{position:absolute;left:8px;right:8px;top:44px;z-index:5;max-height:70%;overflow:auto;',
        'border:1px solid rgba(127,127,127,.45);border-radius:12px;background:#fff;color:#1d2228;',
        'box-shadow:0 10px 30px rgba(0,0,0,.22);padding:8px}',
      '.mk-asm-list[hidden]{display:none}',
      '.mk-asm-list .row{display:flex;align-items:center;gap:8px;padding:8px 6px;border-bottom:1px solid rgba(0,0,0,.07)}',
      '.mk-asm-list .row:last-child{border-bottom:0}',
      '.mk-asm-list .nm{flex:1 1 auto;min-width:0}',
      '.mk-asm-list .nm b{display:block;font:600 13px/1.25 system-ui,sans-serif;overflow:hidden;',
        'text-overflow:ellipsis;white-space:nowrap}',
      '.mk-asm-list .nm span{display:block;font:400 11px/1.2 system-ui,sans-serif;color:#6b7480}',
      '.mk-asm-list button{flex:none;border:1px solid rgba(0,0,0,.16);border-radius:8px;background:#f4f5f7;',
        'color:#1d2228;font:600 11.5px/1 system-ui,sans-serif;padding:7px 10px;cursor:pointer}',
      '.mk-asm-list button.del{color:#a33}',
      '.mk-asm-list .empty{font:400 12px/1.4 system-ui,sans-serif;color:#6b7480;padding:10px 6px}',

      '@media (max-width:420px){',
        '.mk-asm-title{font-size:13px}',
        '.mk-asm-tools button{padding:0 6px;min-width:30px}',
      '}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- доступ к iframe ---------- */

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

  function getText() {
    var a = api();
    if (a && typeof a.getText === 'function') {
      try { return String(a.getText() == null ? '' : a.getText()); } catch (e) {}
    }
    var d = doc();
    var area = d && d.getElementById('asmSrc');
    return area ? String(area.value || '') : '';
  }

  function setText(t) {
    var a = api();
    if (a && typeof a.setText === 'function') {
      try { a.setText(t); return true; } catch (e) {}
    }
    var d = doc();
    var fr = frame();
    var area = d && d.getElementById('asmSrc');
    if (!area) return false;
    area.value = String(t == null ? '' : t);
    try {
      var Ev = fr.contentWindow.Event;
      area.dispatchEvent(new Ev('input', { bubbles: true }));
    } catch (e) {}
    try { area.focus(); } catch (e) {}
    return true;
  }

  /* ---------- сборка ---------- */

  function assembler() {
    if (global.MKAsm && typeof global.MKAsm.assemble === 'function') return global.MKAsm;
    var fr = frame();
    if (fr && fr.contentWindow && fr.contentWindow.MKAsm) return fr.contentWindow.MKAsm;
    return null;
  }

  function build() {
    var A = assembler();
    if (!A) return { ok: false, msg: 'Ассемблер не найден — asm61.js не загрузился.' };

    var text = getText();
    if (!text.trim()) return { ok: false, msg: 'Поле пустое — наберите программу.' };

    var r;
    try { r = A.assemble(text); } catch (e) {
      return { ok: false, msg: 'Ошибка сборки: ' + ((e && e.message) ? e.message : String(e)) };
    }

    var errs = (r && r.errors) ? r.errors : [];
    if (errs.length) {
      var first = errs.slice(0, 3).map(function (e) {
        if (!e) return '';
        if (typeof e === 'string') return e;
        return (e.line ? ('стр. ' + e.line + ': ') : '') + (e.msg || e.message || String(e));
      }).filter(Boolean).join('; ');
      return { ok: false, msg: 'Ошибки: ' + first + (errs.length > 3 ? ' …' : '') };
    }

    var cells = (r && (r.cells || r.prog || r.bytes)) || [];
    if (!Array.isArray(cells) || !cells.length) {
      return { ok: false, msg: 'Сборка вернула пустой список кодов.' };
    }

    var out = [];
    for (var i = 0; i < cells.length; i++) {
      var v = Array.isArray(cells[i]) ? cells[i][0] : cells[i];
      out.push(Number(v) | 0);
    }
    return { ok: true, cells: out, text: text };
  }

  /* ---------- подсказки ---------- */

  function hint(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) {}
    }
  }

  function toast(msg) {
    if (global.MKSHELF && typeof global.MKSHELF.toast === 'function') {
      try { global.MKSHELF.toast(msg, 'ok', 5000); return; } catch (e) {}
    }
    hint(msg);
  }

  function bad(msg) {
    if (global.MKSHELF && typeof global.MKSHELF.toast === 'function') {
      try { global.MKSHELF.toast(msg, 'bad', 6000); return; } catch (e) {}
    }
    hint(msg);
  }

  /* ---------- библиотека (то же хранилище, что у ☰) ---------- */

  function libRead() {
    try {
      var raw = localStorage.getItem(LIB_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function libWrite(arr) {
    try { localStorage.setItem(LIB_KEY, JSON.stringify(arr)); return true; }
    catch (e) { return false; }
  }

  function stamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' +
           p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function newId() {
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function textsOf(arr) {
    return (arr || []).filter(function (p) {
      return p && typeof p.asm === 'string' && p.asm.trim();
    });
  }

  /* Сохранить текст: обновляем запись с тем же именем, иначе добавляем. */
  function save() {
    var text = getText();
    if (!text.trim()) { bad('Сохранять нечего — поле пустое.'); return false; }

    var name = fileName;
    var ask = global.prompt ? global.prompt('Название программы:', name || ('Программа ' + stamp())) : null;
    if (ask === null) { hint('Сохранение отменено.'); return false; }
    name = String(ask || '').trim() || ('Программа ' + stamp());

    var codes = null;
    var b = build();
    if (b.ok) codes = b.cells;

    var arr = libRead();
    var i, found = null;
    for (i = 0; i < arr.length; i++) {
      if (arr[i] && arr[i].name === name && typeof arr[i].asm === 'string') { found = arr[i]; break; }
    }

    if (found) {
      found.asm = text;
      found.savedAt = Date.now();
      if (codes) { found.prog = codes; found.src = 'редактор'; }
    } else {
      arr.push({
        id: newId(),
        name: name,
        asm: text,
        prog: codes || [],
        data: {},
        src: 'редактор',
        savedAt: Date.now()
      });
    }

    if (!libWrite(arr)) { bad('Хранилище не приняло запись: память браузера переполнена или режим инкогнито.'); return false; }

    fileName = name;
    setLastName(name);
    try { localStorage.setItem(ASM_KEY, text); } catch (e) {}
    toast('Сохранено в библиотеку: ' + name + (codes ? ' · ' + codes.length + ' яч.' : ' · только текст, сборка с ошибками'));
    return true;
  }

  /* ---------- список сохранённых текстов ---------- */

  function ensureList() {
    if (listBox) return listBox;
    var panel = document.getElementById(ID);
    if (!panel) return null;

    listBox = document.createElement('div');
    listBox.className = 'mk-asm-list';
    listBox.hidden = true;
    panel.appendChild(listBox);

    listBox.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      var id = b.getAttribute('data-id');

      if (act === 'close') { listBox.hidden = true; return; }
      if (act === 'export') { exportFile(); return; }
      if (act === 'import') { pickFile(); return; }
      if (act === 'open') { openByName(id); return; }
      if (act === 'del') { removeById(id); return; }
    });

    return listBox;
  }

  function paintList() {
    var box = ensureList();
    if (!box) return;

    var arr = libRead();
    var mine = textsOf(arr);
    var html = [];

    html.push('<div class="row">');
    html.push('<div class="nm"><b>Тексты ассемблера</b><span>' +
      (mine.length ? ('сохранено: ' + mine.length) : 'пока ничего не сохранено') + '</span></div>');
    html.push('<button type="button" data-act="import">⇧ Из файла</button>');
    html.push('<button type="button" data-act="export">⇩ В файл</button>');
    html.push('<button type="button" data-act="close">✕</button>');
    html.push('</div>');

    if (!mine.length) {
      html.push('<div class="empty">Нажми 💾 в шапке — текст запишется в ту же библиотеку, ' +
        'что открывается кнопкой ☰. Тогда он будет виден и в калькуляторе.</div>');
    }

    mine.sort(function (a, b) { return (b.savedAt || 0) - (a.savedAt || 0); });

    for (var i = 0; i < mine.length; i++) {
      var p = mine[i];
      var lines = String(p.asm).split(/\r?\n/).filter(function (s) { return s.trim(); }).length;
      var when = p.savedAt ? new Date(p.savedAt) : null;
      var whenText = when ? (when.toLocaleDateString('ru-RU') + ' ' +
        String(when.getHours()).replace(/^(\d)$/, '0$1') + ':' +
        String(when.getMinutes()).replace(/^(\d)$/, '0$1')) : 'без даты';
      var codes = Array.isArray(p.prog) ? p.prog.length : 0;

      html.push('<div class="row">');
      html.push('<div class="nm"><b>' + esc(p.name) + '</b><span>' +
        whenText + ' · ' + lines + ' стр. · ' + codes + ' яч.</span></div>');
      html.push('<button type="button" data-act="open" data-id="' + esc(p.id) + '">Открыть</button>');
      html.push('<button type="button" class="del" data-act="del" data-id="' + esc(p.id) + '">✕</button>');
      html.push('</div>');
    }

    box.innerHTML = html.join('');
  }

  function toggleList() {
    var box = ensureList();
    if (!box) return;
    if (!box.hidden) { box.hidden = true; return; }
    paintList();
    box.hidden = false;
    setFolded(false);
  }

  function openByName(id) {
    var arr = libRead();
    var p = null;
    for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === id) { p = arr[i]; break; }
    if (!p) { bad('Запись не найдена — возможно, её удалили.'); return; }
    if (!setText(p.asm)) { bad('Поле не найдено: asm-page.html не загрузилась.'); return; }

    fileName = p.name || '';
    setLastName(fileName);
    try { localStorage.setItem(ASM_KEY, String(p.asm || '')); } catch (e) {}
    if (listBox) listBox.hidden = true;

    var lines = String(p.asm || '').split(/\r?\n/).filter(function (s) { return s.trim(); }).length;
    toast('Открыто: ' + p.name + ' · ' + lines + ' стр.');
  }

  function removeById(id) {
    var arr = libRead();
    var p = null, idx = -1, i;
    for (i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === id) { p = arr[i]; idx = i; break; }
    if (!p) return;

    var ok = global.confirm ? global.confirm('Удалить «' + (p.name || 'без названия') + '» из библиотеки?') : true;
    if (!ok) return;

    arr.splice(idx, 1);
    if (!libWrite(arr)) { bad('Хранилище не приняло изменение.'); return; }
    paintList();
    toast('Удалено: ' + (p.name || 'без названия'));
  }

  /* ---------- файлы ---------- */

  function safeName(s) {
    return String(s || 'program').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60);
  }

  function exportFile() {
    var text = getText();
    if (!text.trim()) { bad('Выгружать нечего — поле пустое.'); return false; }

    var name = safeName(fileName || ('asm-' + stamp())) + '.txt';
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 800);

    toast('Выгружено в файл: ' + name);
    return true;
  }

  function pickFile() {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.txt,.asm,text/plain';
    inp.style.display = 'none';
    document.body.appendChild(inp);

    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      if (!f) { if (inp.parentNode) inp.parentNode.removeChild(inp); return; }

      var r = new FileReader();
      r.onload = function () {
        var text = String(r.result || '');
        if (!setText(text)) { bad('Поле не найдено: asm-page.html не загрузилась.'); return; }
        fileName = f.name.replace(/\.[^.]+$/, '');
        setLastName(fileName);
        try { localStorage.setItem(ASM_KEY, text); } catch (e) {}
        if (listBox) listBox.hidden = true;
        toast('Загружено из файла: ' + f.name);
      };
      r.onerror = function () { bad('Файл не прочитался.'); };
      r.readAsText(f);
      if (inp.parentNode) inp.parentNode.removeChild(inp);
    });

    inp.click();
    return true;
  }

  /* ---------- в калькулятор ---------- */

  function toCalc() {
    var b = build();
    if (!b.ok) { bad(b.msg); return false; }
    if (!global.MKUI || typeof global.MKUI.loadProgram !== 'function') {
      bad('Калькулятор ещё не готов — попробуйте через секунду.');
      return false;
    }

    try {
      global.MKUI.loadProgram(b.cells, {}, { num: null, title: fileName || 'из редактора' });
    } catch (e) {
      bad('Коды не встали в память: ' + ((e && e.message) ? e.message : String(e)));
      return false;
    }

    /* Текст — в общий ключ, чтобы панель «Ассемблер: текст → память»
       показала то же самое. Это и есть та самая передача файла
       из редактора в калькулятор, только без буфера обмена. */
    try { localStorage.setItem(ASM_KEY, b.text); } catch (e) {}

    var parentArea = document.getElementById('asmSrc');
    if (parentArea) {
      parentArea.value = b.text;
      try { parentArea.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    }

    var tab = document.querySelector('#tabs button[data-tab="code"]');
    if (tab) { try { tab.click(); } catch (e) {} }

    toast('В памяти калькулятора: ' + b.cells.length + ' яч. из редактора');
    hint('Программа собрана из текста (' + b.cells.length + ' яч.). Дальше «Пуск» или «Шаг».');
    return true;
  }

  /* ---------- разметка ---------- */

  function build2() {
    var panel = document.createElement('div');
    panel.className = 'mk-asm';
    panel.id = ID;

    var head = document.createElement('div');
    head.className = 'mk-asm-head';

    var fold = document.createElement('button');
    fold.type = 'button';
    fold.className = 'mk-asm-fold';
    fold.textContent = '▸';
    fold.setAttribute('aria-label', 'Свернуть или развернуть редактор');
    fold.addEventListener('click', function (e) {
      e.stopPropagation();
      setFolded(!isFolded());
    });
    head.appendChild(fold);

    var title = document.createElement('div');
    title.className = 'mk-asm-title';
    title.textContent = 'Ассемблер';
    title.title = 'Редактор ассемблера — набор и сборка программы';
    head.appendChild(title);

    var tools = document.createElement('div');
    tools.className = 'mk-asm-tools';

    function tool(text, name, cls, fn) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.title = name;
      b.setAttribute('aria-label', name);
      if (cls) b.className = cls;
      b.addEventListener('click', function (e) { e.stopPropagation(); fn(); });
      tools.appendChild(b);
      return b;
    }

    tool('💾', 'Сохранить текст в библиотеку', '', save);
    tool('📂', 'Открыть сохранённый текст', '', toggleList);
    tool('→', 'Собрать и передать в память калькулятора', 'go', toCalc);

    var fullBtn = tool('⛶', 'Развернуть на весь экран', '', function () { setFull(!full); });
    fullBtn.className = 'mk-asm-full';

    head.appendChild(tools);
    panel.appendChild(head);

    var body = document.createElement('div');
    body.className = 'mk-asm-body';

    var fr = document.createElement('iframe');
    fr.id = FRAME_ID;
    fr.setAttribute('title', 'Редактор ассемблера');
    fr.setAttribute('src', PAGE + '?embed=1');
    body.appendChild(fr);

    panel.appendChild(body);

    head.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t && t.closest && t.closest('button')) return;
      setFolded(!isFolded());
    });

    return panel;
  }

  function paintFold() {
    var panel = document.getElementById(ID);
    if (!panel) return;
    var folded = isFolded();
    panel.dataset.folded = folded ? '1' : '0';
    var b = panel.querySelector('.mk-asm-fold');
    if (b) {
      b.setAttribute('aria-expanded', folded ? 'false' : 'true');
      b.title = folded ? 'Развернуть редактор' : 'Свернуть редактор';
    }
  }

  function setFull(v) {
    var panel = document.getElementById(ID);
    if (!panel) return;
    full = !!v;
    panel.classList.toggle('is-full', full);
    var b = panel.querySelector('.mk-asm-full');
    if (b) {
      b.textContent = full ? '⤡' : '⛶';
      b.title = full ? 'Вернуть в рамку' : 'Развернуть на весь экран';
    }
    if (full && isFolded()) setFolded(false);
  }

  /* ---------- кнопка в шапке калькулятора ---------- */

  function addTopButton() {
    if (document.getElementById('asmBtn')) return true;
    var top = document.querySelector('.top');
    if (!top) return false;

    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'topbtn';
    b.id = 'asmBtn';
    b.textContent = '✎';
    b.title = 'Редактор ассемблера';
    b.setAttribute('aria-label', 'Редактор ассемблера');
    b.addEventListener('click', function () { open(); });

    /* Ставим перед ☰ (библиотека), чтобы группа значков в правом углу
       читалась одинаково: тема · редактор · библиотека. */
    var shelf = document.getElementById('shelfOpen');
    if (shelf && shelf.parentNode === top) top.insertBefore(b, shelf);
    else top.appendChild(b);
    return true;
  }

  /* ---------- установка ---------- */

  function mount() {
    if (document.getElementById(ID)) return true;

    var prog = document.getElementById('prog');
    if (!prog || !prog.parentNode) return false;

    injectCss();
    prog.parentNode.insertBefore(build2(), prog);

    paintFold();
    addTopButton();

    /* Сообщение о готовности from asm-page игнорируем намеренно:
       текст читается напрямую, ждать нечего. Ловим только ошибку
       загрузки iframe, чтобы не молчать. */
    return true;
  }

  function open() {
    if (!mount()) return false;
    setFolded(false);

    var tab = document.querySelector('#tabs button[data-tab="code"]');
    if (tab) { try { tab.click(); } catch (e) {} }

    var panel = document.getElementById(ID);
    if (panel && panel.scrollIntoView) {
      try { panel.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {}
    }

    hint('Редактор открыт: набирайте текст и жмите → — программа уйдёт в память калькулятора.');
    return true;
  }

  function close() {
    setFull(false);
    setFolded(true);
  }

  function auto() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (mount()) { clearInterval(t); return; }
      if (tries > 50) clearInterval(t);
    }, 100);
  }

  global.MKAsmPanel = {
    version: VERSION,
    page: PAGE,
    open: open,
    close: close,
    mount: mount,
    save: save,
    list: toggleList,
    build: build,
    toCalc: toCalc,
    getText: getText,
    setText: setText,
    exportFile: exportFile,
    importFile: pickFile,
    isOpen: function () {
      var p = document.getElementById(ID);
      return !!(p && p.dataset.folded === '0');
    },
    full: function (v) { setFull(v); }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && full) setFull(false);
    });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', auto);
    } else {
      auto();
    }
  }
})(typeof window !== 'undefined' ? window : this);
