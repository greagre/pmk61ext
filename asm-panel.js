/* =========================================================
   pmk61ext / asm-panel.js  (v2, 30.11.2026)

   РЕДАКТОР АССЕМБЛЕРА ВНУТРИ КАЛЬКУЛЯТОРА

   Рамка на вкладке «Код», как «Карта»: раскрыл — внутри тот же
   asm-page.html в iframe, поле, клавиатура и справка на месте.

   ЧТО ИЗМЕНИЛОСЬ В v2 И ПОЧЕМУ

   1. УБРАНА ЗАПИСЬ В ПАМЯТЬ КАЛЬКУЛЯТОРА.
      В v1 была кнопка «→», которая звала MKUI.loadProgram и клала
      коды в память прямо из редактора. По правилу проекта это
      недопустимо: в память программу кладёт ТОЛЬКО панель
      «Ассемблер: текст → память» (asm-editor.js), где человек
      сначала собирает, потом запускает. Теперь «→» называется
      «В ассемблер» и зовёт MKAsmEditor.loadAsmToEditor(name, text):
      текст встаёт в поле панели, память не тронута.

   2. ДВА РАЗДЕЛА ВМЕСТО ОДНОГО СПИСКА.
      Черновик — запись, у которой есть текст asm и НЕТ кодов.
      Рабочая  — есть и текст, и коды: она прошла сборку в панели
      «Ассемблер» и запускалась. Это разные вещи, и путать их нельзя,
      поэтому в списке две группы с разными правами:
        • Черновики — открыть, удалить;
        • Рабочие   — только открыть текст, удаление в окне ☰.

   3. СОХРАНЕНИЕ ЧЕРЕЗ ОБЩЕЕ ХРАНИЛИЩЕ.
      В v1 был свой libWrite со своими id вида «p-…». Теперь запись
      идёт через MKSHELF.saveAsm(name, asm, prog, data, id) — тот же
      ключ pmk61/library и тот же формат { id, name, prog, data, asm,
      savedAt }, что у кнопки ☰. Поэтому черновик, сделанный здесь,
      сразу виден в ☰ и открывается кнопкой «В редактор» панели
      «Ассемблер».

   4. УБРАН ОБМЕН .TXT.
      Черновику внешний файл не нужен: он живёт в устройстве и уходит
      в панель «Ассемблер». Обмен с внешним накопителем — только
      у рабочих программ, и он уже сделан в ☰: галочки → «Сохранить
      отмеченные в JSON» → и обратно «Загрузить из файла».

   ЧТО В ШАПКЕ РАМКИ

     ▸ · «Ассемблер» · в памяти N яч. · 💾 · 📂 · → · ⛶

     💾  Черновик  — текст в хранилище, без кодов
     📂  Списки    — черновики и рабочие, двумя разделами
     →   В ассемблер — текст в панель «Ассемблер» вкладки «Код»
     ⛶   Развернуть на весь экран

   ПОЧЕМУ IFRAME, А НЕ ПОЛЕ ВНУТРИ ПАНЕЛИ

   asm-page.html — рабочая страница: поле с нумерацией строк, клавиатура
   key61.js, справка. Переносить её в модуль — переписать всё и заново
   проверить. В iframe она работает ровно так, как работает сейчас,
   и остаётся доступной отдельной страницей как резерв.

   ПОЧЕМУ НЕТ postMessage ДЛЯ ТЕКСТА

   asm-page.html и калькулятор — один origin (greagre.github.io), поэтому
   текст читается напрямую: MKAsmPage.getText(), а запись — через
   MKAsmPage.setText(). Так же устроена связь у map-panel.

   Страница сама шлёт «asmtoCalc» своей кнопкой «В калькулятор» —
   это сообщение перехватывается и превращается в «В ассемблер»:
   текст не попадает в память, а встаёт в поле панели «Ассемблер».

   ГДЕ ЧТО ЛЕЖИТ

     • pmk61/library — общее хранилище программ и текстов.
       Запись с кодом prog и текстом asm — рабочая программа.
       Запись только с asm — черновик.
     • pmk61/asmsrc — текст для панели «Ассемблер»; тот же ключ,
       что читает asm-editor.js.
     • pmk61/asmfolded, pmk61/asmlast — свёрнута ли рамка и имя
       последнего черновика.

   ПОДКЛЮЧЕНИЕ

     <script src="asm-panel.js?v=2"></script>

   Ставится после map-button.js и до collapse.js: панель должна
   существовать, когда collapse.js собирает список сворачиваемых рамок.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 2;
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
  var dirty = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function stamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' +
           p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function when(v) {
    if (!v) return 'без даты';
    var d = new Date(v);
    if (isNaN(d.getTime())) return 'без даты';
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' +
           p(d.getHours()) + ':' + p(d.getMinutes());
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

      '.mk-asm-mem{flex:0 0 auto;font:400 11.5px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
        'opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:40%}',

      '.mk-asm-dot{flex:none;width:7px;height:7px;border-radius:50%;background:#e8b64c;display:none}',
      '.mk-asm[data-dirty="1"] .mk-asm-dot{display:inline-block}',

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

      /* список: два раздела */
      '.mk-asm-list{position:absolute;left:8px;right:8px;top:44px;z-index:5;max-height:74%;overflow:auto;',
        'border:1px solid rgba(127,127,127,.45);border-radius:12px;background:#fff;color:#1d2228;',
        'box-shadow:0 10px 30px rgba(0,0,0,.22);padding:8px}',
      '.mk-asm-list[hidden]{display:none}',
      '.mk-asm-list .cat{display:flex;align-items:baseline;gap:6px;padding:8px 6px 4px;',
        'border-bottom:1px solid rgba(0,0,0,.14);margin-bottom:2px}',
      '.mk-asm-list .cat b{font:700 12.5px/1.2 system-ui,sans-serif}',
      '.mk-asm-list .cat span{font:400 11px/1.2 system-ui,sans-serif;color:#6b7480}',
      '.mk-asm-list .row{display:flex;align-items:center;gap:8px;padding:8px 6px;border-bottom:1px solid rgba(0,0,0,.07)}',
      '.mk-asm-list .row:last-child{border-bottom:0}',
      '.mk-asm-list .nm{flex:1 1 auto;min-width:0}',
      '.mk-asm-list .nm b{display:block;font:600 13px/1.25 system-ui,sans-serif;overflow:hidden;',
        'text-overflow:ellipsis;white-space:nowrap}',
      '.mk-asm-list .nm span{display:block;font:400 11px/1.2 system-ui,sans-serif;color:#6b7480}',
      '.mk-asm-list button{flex:none;border:1px solid rgba(0,0,0,.16);border-radius:8px;background:#f4f5f7;',
        'color:#1d2228;font:600 11.5px/1 system-ui,sans-serif;padding:7px 10px;cursor:pointer}',
      '.mk-asm-list button.del{color:#a33}',
      '.mk-asm-list .empty{font:400 12px/1.4 system-ui,sans-serif;color:#6b7480;padding:8px 6px}',
      '.mk-asm-list .note{font:400 11.5px/1.4 system-ui,sans-serif;color:#6b7480;padding:10px 6px 2px;',
        'border-top:1px solid rgba(0,0,0,.1);margin-top:6px}',

      '@media (max-width:420px){',
        '.mk-asm-title{font-size:13px}',
        '.mk-asm-mem{display:none}',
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
    var area = d && d.getElementById('src');
    return area ? String(area.value || '') : '';
  }

  function setText(t) {
    var a = api();
    if (a && typeof a.setText === 'function') {
      try { a.setText(t); markClean(); return true; } catch (e) {}
    }
    var d = doc();
    var fr = frame();
    var area = d && d.getElementById('src');
    if (!area) return false;
    area.value = String(t == null ? '' : t);
    try {
      var Ev = fr.contentWindow.Event;
      area.dispatchEvent(new Ev('input', { bubbles: true }));
    } catch (e) {}
    try { area.focus(); } catch (e) {}
    markClean();
    return true;
  }

  /* Следим за правкой: точка в шапке говорит «текст не тот, что сохранён». */
  function hookFrame() {
    var d = doc();
    if (!d) return false;
    var area = d.getElementById('src');
    if (!area) return false;
    if (area.getAttribute('data-mk-hooked') === '1') return true;
    area.setAttribute('data-mk-hooked', '1');
    area.addEventListener('input', function () { markDirty(); });
    return true;
  }

  function markDirty() {
    dirty = true;
    var p = document.getElementById(ID);
    if (p) p.dataset.dirty = '1';
  }

  function markClean() {
    dirty = false;
    var p = document.getElementById(ID);
    if (p) p.dataset.dirty = '0';
    paintInfo();
  }

  /* «в памяти N яч.» — число берём у панели «Ассемблер», не считаем сами. */
  function memoryUsed() {
    if (global.MKAsmEditor && typeof global.MKAsmEditor.memoryUsed === 'function') {
      try { var v = Number(global.MKAsmEditor.memoryUsed()); return isNaN(v) ? -1 : v; } catch (e) {}
    }
    return -1;
  }

  function paintInfo() {
    var p = document.getElementById(ID);
    if (!p) return;
    var el = p.querySelector('.mk-asm-mem');
    if (!el) return;
    var n = memoryUsed();
    el.textContent = (n < 0) ? '' : ('в памяти ' + n + ' яч.');
    el.title = 'Сколько занято в памяти калькулятора. Меняется только кнопками панели «Ассемблер».';
  }

  /* ---------- подсказки ---------- */

  function hint(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) {}
    }
  }

  function toast(msg, kind) {
    if (global.MKSHELF && typeof global.MKSHELF.toast === 'function') {
      try { global.MKSHELF.toast(msg, kind || 'ok', 5200); return; } catch (e) {}
    }
    hint(msg);
  }

  function bad(msg) { toast(msg, 'bad'); }

  /* ---------- хранилище ---------- */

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

  function newId() {
    if (global.MKSHELF && typeof global.MKSHELF.newId === 'function') {
      try { return global.MKSHELF.newId(); } catch (e) {}
    }
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  var CODE_NOP = 0x54;

  /* Черновик: текст есть, кодов нет. Рабочая: есть и то, и другое. */
  function isDraft(p) {
    if (!p || typeof p.asm !== 'string' || !p.asm.trim()) return false;
    if (!Array.isArray(p.prog) || !p.prog.length) return true;
    /* запись из «Собрать и сохранить» без единой значащей ячейки — тоже черновик */
    for (var i = 0; i < p.prog.length; i++) {
      if ((Number(p.prog[i]) & 0xFF) !== CODE_NOP) return false;
    }
    return true;
  }

  function isWork(p) {
    return !!p && typeof p.asm === 'string' && p.asm.trim() &&
           Array.isArray(p.prog) && p.prog.length > 0 && !isDraft(p);
  }

  function countLines(t) {
    return String(t || '').split(/\r?\n/).filter(function (s) { return s.trim(); }).length;
  }

  function findBy(arr, id) {
    for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === id) return arr[i];
    return null;
  }

  function byName(arr, name) {
    for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].name === name) return arr[i];
    return null;
  }

  /* ---------- сохранить черновик ---------- */

  function saveDraft() {
    var text = getText();
    if (!text.trim()) { bad('Сохранять нечего — поле пустое.'); return false; }

    var def = fileName || ('Черновик ' + stamp());
    var ask = global.prompt ? global.prompt('Название черновика:', def) : def;
    if (ask === null) { hint('Сохранение отменено.'); return false; }
    var name = String(ask || '').trim() || def;

    var arr = libRead();
    var clash = byName(arr, name);

    if (clash) {
      if (isWork(clash)) {
        /* Имя занято рабочей программой — её коды терять нельзя,
           поэтому черновик уходит под своим именем. */
        var alt = name + ' (черновик)';
        var okWork = global.confirm
          ? global.confirm('«' + name + '» — рабочая программа с кодами (' +
              (Array.isArray(clash.prog) ? clash.prog.length : 0) + ' яч.).\n' +
              'Черновик сохранится отдельно как «' + alt + '». Продолжить?')
          : true;
        if (!okWork) { hint('Сохранение отменено — «' + name + '» осталась рабочей.'); return false; }
        name = alt;
      } else {
        var okDraft = global.confirm
          ? global.confirm('Черновик «' + name + '» уже есть (' +
              countLines(clash.asm) + ' стр.). Заменить текст?')
          : true;
        if (!okDraft) { hint('Сохранение отменено.'); return false; }
      }
    }

    var entry = null;
    if (global.MKSHELF && typeof global.MKSHELF.saveAsm === 'function') {
      try {
        /* prog не передан: у новой записи кодов не будет, у существующего
           черновика они и так пустые. Рабочие записи мы сюда не пускаем
           проверкой выше. */
        entry = global.MKSHELF.saveAsm(name, text, [], {});
      } catch (e) { entry = null; }
    }

    if (!entry) {
      /* Запасной путь: та же библиотека и тот же формат, если shelf.js
         не успел загрузиться. */
      var arr2 = libRead();
      var old = byName(arr2, name);
      var rec = {
        id: old ? old.id : newId(),
        name: name,
        prog: [],
        data: {},
        asm: text,
        src: 'редактор',
        savedAt: Date.now()
      };
      var idx = arr2.indexOf(old);
      if (idx >= 0) arr2[idx] = rec; else arr2.push(rec);
      if (!libWrite(arr2)) {
        bad('Хранилище не приняло запись: память браузера переполнена или режим инкогнито.');
        return false;
      }
      entry = rec;
    }

    fileName = entry.name || name;
    setLastName(fileName);
    try { localStorage.setItem(ASM_KEY, text); } catch (e) {}

    if (listBox) listBox.hidden = true;
    markClean();

    toast('Черновик сохранён: ' + fileName + '\n' +
          countLines(text) + ' строк · только текст, кодов нет');
    hint('Черновик — это текст. Рабочей программой он станет после сборки в панели «Ассемблер».');
    return true;
  }

  /* ---------- список ---------- */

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
      if (act === 'open') { openById(id); return; }
      if (act === 'del') { removeDraft(id); return; }
      if (act === 'shelf') {
        listBox.hidden = true;
        var s = document.getElementById('shelfOpen');
        if (s) { try { s.click(); } catch (err) {} }
        return;
      }
    });

    return listBox;
  }

  function paintList() {
    var box = ensureList();
    if (!box) return;

    var arr = libRead();
    var drafts = [], works = [];
    for (var i = 0; i < arr.length; i++) {
      if (isDraft(arr[i])) drafts.push(arr[i]);
      else if (isWork(arr[i])) works.push(arr[i]);
    }
    function byDate(a, b) { return (b.savedAt || 0) - (a.savedAt || 0); }
    drafts.sort(byDate);
    works.sort(byDate);

    var html = [];

    html.push('<div class="cat"><b>Черновики · ' + drafts.length + '</b>' +
      '<span>текст без кодов</span></div>');

    if (!drafts.length) {
      html.push('<div class="empty">Пусто. Нажми 💾 — текст ляжет в хранилище как черновик.</div>');
    }
    for (var d = 0; d < drafts.length; d++) {
      var p = drafts[d];
      html.push('<div class="row">');
      html.push('<div class="nm"><b>' + esc(p.name) + '</b><span>' +
        when(p.savedAt) + ' · ' + countLines(p.asm) + ' стр. · без кодов</span></div>');
      html.push('<button type="button" data-act="open" data-id="' + esc(p.id) + '">Открыть</button>');
      html.push('<button type="button" class="del" data-act="del" data-id="' + esc(p.id) + '">✕</button>');
      html.push('</div>');
    }

    html.push('<div class="cat"><b>Рабочие · ' + works.length + '</b>' +
      '<span>с кодами — только чтение</span></div>');

    if (!works.length) {
      html.push('<div class="empty">Пусто. Рабочие появляются после «Собрать и сохранить» ' +
        'в панели «Ассемблер» — то есть после сборки и прогона.</div>');
    }
    for (var w = 0; w < works.length; w++) {
      var q = works[w];
      html.push('<div class="row">');
      html.push('<div class="nm"><b>' + esc(q.name) + '</b><span>' +
        when(q.savedAt) + ' · ' + q.prog.length + ' яч. · ' + countLines(q.asm) + ' стр.</span></div>');
      html.push('<button type="button" data-act="open" data-id="' + esc(q.id) + '">Текст</button>');
      html.push('</div>');
    }

    html.push('<div class="note">Файлы — в окне ☰: отметь галочками и «Сохранить отмеченные в JSON», ' +
      'а обратно — «Загрузить из файла». Здесь только открыть текст.</div>');
    html.push('<div class="row"><div class="nm"><b>Окно «Файлы»</b>' +
      '<span>встроенные и мои, с галочками и JSON</span></div>' +
      '<button type="button" data-act="shelf">Открыть ☰</button>' +
      '<button type="button" data-act="close">✕</button></div>');

    box.innerHTML = html.join('');
  }

  function toggleList() {
    var box = ensureList();
    if (!box) return;
    if (!box.hidden) { box.hidden = true; return; }
    paintList();
    box.hidden = false;
    setFolded(false);
    paintInfo();
  }

  function openById(id) {
    var arr = libRead();
    var p = findBy(arr, id);
    if (!p) { bad('Запись не найдена — возможно, её удалили.'); return false; }
    if (!setText(p.asm)) { bad('Поле не найдено: asm-page.html не загрузилась.'); return false; }

    fileName = p.name || '';
    setLastName(fileName);
    try { localStorage.setItem(ASM_KEY, String(p.asm || '')); } catch (e) {}
    if (listBox) listBox.hidden = true;

    var kind = isWork(p) ? 'рабочая, ' + p.prog.length + ' яч.' : 'черновик';
    toast('Открыто: ' + p.name + '\n' + countLines(p.asm) + ' стр. · ' + kind);
    return true;
  }

  function removeDraft(id) {
    var arr = libRead();
    var p = findBy(arr, id);
    if (!p) return false;
    if (isWork(p)) {
      bad('Это рабочая программа — её удаляют в окне ☰, чтобы не стереть проверенную случайно.');
      return false;
    }

    var ok = global.confirm ? global.confirm('Удалить черновик «' + (p.name || 'без названия') + '»?') : true;
    if (!ok) return false;

    var rest = arr.filter(function (x) { return !x || x.id !== id; });
    if (!libWrite(rest)) { bad('Хранилище не приняло изменение.'); return false; }
    paintList();
    toast('Черновик удалён: ' + (p.name || 'без названия'));
    return true;
  }

  /* ---------- передача в панель «Ассемблер» ---------- */

  function toAssembler() {
    var text = getText();
    if (!text.trim()) { bad('Поле пустое — наберите программу.'); return false; }

    var name = fileName || 'из редактора';

    if (global.MKAsmEditor && typeof global.MKAsmEditor.loadAsmToEditor === 'function') {
      try {
        global.MKAsmEditor.loadAsmToEditor(name, text);
        try { localStorage.setItem(ASM_KEY, text); } catch (e) {}
        toast('Текст «' + name + '» передан в панель «Ассемблер»\n' +
              countLines(text) + ' строк · память не тронута');
        hint('Дальше в панели «Ассемблер»: «Собрать и загрузить». Только она кладёт коды в память.');
        markClean();
        paintInfo();
        return true;
      } catch (e) {}
    }

    /* Запасной путь, если панель ещё не смонтирована: кладём текст
       в те же ключ и поле, что читает asm-editor.js. */
    if (global.MKSHELF) {
      try { global.MKSHELF.writeAsm(text); } catch (e) {}
      try { global.MKSHELF.putAsmToField(text); } catch (e) {}
    }
    try { localStorage.setItem(ASM_KEY, text); } catch (e) {}

    var tab = document.querySelector('#tabs button[data-tab="code"]');
    if (tab) { try { tab.click(); } catch (e) {} }

    toast('Текст «' + name + '» в поле панели «Ассемблер»\nпамять не тронута');
    hint('Нажми «Собрать и загрузить» — коды встанут в память только оттуда.');
    markClean();
    return true;
  }

  /* ---------- сборка «на проверку» (в память не идёт) ---------- */

  function build() {
    var text = getText();
    if (!text.trim()) return { ok: false, msg: 'Поле пустое — наберите программу.' };

    var A = null;
    if (global.MKAsm && typeof global.MKAsm.assemble === 'function') A = global.MKAsm;
    else {
      var fr = frame();
      try {
        if (fr && fr.contentWindow && fr.contentWindow.MKAsm) A = fr.contentWindow.MKAsm;
      } catch (e) {}
    }
    if (!A) return { ok: false, msg: 'Ассемблер не найден — asm61.js не загрузился.' };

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
    if (!Array.isArray(cells) || !cells.length) return { ok: false, msg: 'Сборка вернула пустой список кодов.' };

    var out = [];
    for (var i = 0; i < cells.length; i++) {
      var v = Array.isArray(cells[i]) ? cells[i][0] : cells[i];
      out.push(Number(v) & 0xFF);
    }
    return { ok: true, cells: out, text: text, count: out.length };
  }

  /* ---------- разметка ---------- */

  function buildPanel() {
    var panel = document.createElement('div');
    panel.className = 'mk-asm';
    panel.id = ID;
    panel.dataset.dirty = '0';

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
      paintInfo();
    });
    head.appendChild(fold);

    var title = document.createElement('div');
    title.className = 'mk-asm-title';
    title.textContent = 'Ассемблер';
    title.title = 'Редактор ассемблера — набор текста программы';
    head.appendChild(title);

    var mem = document.createElement('div');
    mem.className = 'mk-asm-mem';
    head.appendChild(mem);

    var dot = document.createElement('div');
    dot.className = 'mk-asm-dot';
    dot.title = 'Текст изменён и ещё не сохранён';
    head.appendChild(dot);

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

    tool('💾', 'Сохранить черновик (текст без кодов)', '', saveDraft);
    tool('📂', 'Черновики и рабочие программы', '', toggleList);
    tool('→', 'Передать текст в панель «Ассемблер» (память не трогается)', 'go', toAssembler);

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
    fr.addEventListener('load', function () {
      setTimeout(function () { hookFrame(); paintInfo(); }, 120);
    });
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
    prog.parentNode.insertBefore(buildPanel(), prog);

    paintFold();
    addTopButton();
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

    setTimeout(function () { hookFrame(); paintInfo(); }, 200);
    hint('Редактор открыт. Набрал текст → 💾 черновик или → в панель «Ассемблер». ' +
         'В память кладёт только панель «Ассемблер».');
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
      if (mount()) { clearInterval(t); paintInfo(); return; }
      if (tries > 50) clearInterval(t);
    }, 100);
  }

  /* Страница в iframe шлёт «asmtoCalc» своей кнопкой «В калькулятор».
     Перехватываем и переводим в «В ассемблер»: текст идёт в поле панели,
     а не в память. */
  global.addEventListener('message', function (e) {
    var d = e && e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'asmtoCalc' && typeof d.asm === 'string') {
      if (setText(d.asm)) toAssembler();
    }
  });

  global.MKAsmPanel = {
    version: VERSION,
    page: PAGE,
    open: open,
    close: close,
    mount: mount,
    saveDraft: saveDraft,
    save: saveDraft,
    list: toggleList,
    openById: openById,
    toAssembler: toAssembler,
    build: build,
    getText: getText,
    setText: setText,
    memoryUsed: memoryUsed,
    isDirty: function () { return dirty; },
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
