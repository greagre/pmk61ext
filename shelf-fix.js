/* =========================================================
   pmk61 / shelf-fix.js — v1 (01.12.2026)
   СВОЁ ОКНО ИМЕНИ ДЛЯ «＋ СОХРАНИТЬ ТЕКУЩУЮ»

   ПОЧЕМУ ПОЯВИЛСЯ.
   Кнопка #shelfSave («＋ Сохранить текущую») вызывает saveCurrent()
   из shelf.js, а там первым делом стоит:

       var name = window.prompt('Название программы', …);
       if (!name) return;

   В браузере окно prompt показывает сам браузер — на сайте всё
   работает. В WebView внутри APK окна НЕТ ВООБЩЕ: если приложение
   не реализовало onJsPrompt у WebChromeClient, вызов молча
   возвращает null. Дальше срабатывает if (!name) return — и человек
   видит: нажал кнопку, и ничего не произошло: ни записи, ни ошибки,
   ни сообщения. Именно это и было.

   ЧТО ДЕЛАЕТ.
   Заменяет обработчик #shelfSave своим и спрашивает имя СВОИМ окном
   (обычный div с полем и двумя кнопками), а не через prompt браузера.
   Работает одинаково в APK и на сайте — то есть правку видно ещё
   до пересборки, на GitHub Pages.

   Сохранение повторяет штатную логику saveCurrent: программа
   (до последней значащей ячейки), регистры, текст ассемблера, метка,
   время. Пишется в тот же ключ pmk61/library, затем shelf.js
   просят перерисовать список через window.MKSHELF_RENDER().

   Ничего в shelf.js, ui.js и ядре не меняется: файл только
   перехватывает одну кнопку.
   ========================================================= */
(function () {
  'use strict';

  var LIB_KEY = 'pmk61/library';

  function toast(text, kind, ms) {
    if (window.MKSHELF && window.MKSHELF.toast) window.MKSHELF.toast(text, kind, ms || 7000);
  }
  function hint(text) {
    if (window.MKUI && window.MKUI.hint) window.MKUI.hint(text);
  }
  function pad2(n) { var s = String(n | 0); return s.length < 2 ? '0' + s : s; }

  function loadLib() {
    try {
      var raw = localStorage.getItem(LIB_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  /* true — легло; строка — причина отказа (как в shelf.js v5) */
  function saveLib(arr) {
    try {
      localStorage.setItem(LIB_KEY, JSON.stringify(arr));
      return true;
    } catch (e) {
      return (e && e.message) ? e.message : String(e);
    }
  }

  function newId() {
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function sameProg(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function freeName(arr, base) {
    var name = base, s = 2;
    while (arr.some(function (x) { return x.name === name; })) {
      name = base + ' (' + s + ')';
      s++;
    }
    return name;
  }

  function stampShort(ts) {
    var d = new Date(ts);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------- своё окно ввода имени ---------- */
  var ov = null;

  function closeAsk() {
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    ov = null;
  }

  function askName(def, cb) {
    closeAsk();

    ov = document.createElement('div');
    ov.id = 'sfixOv';
    ov.style.cssText = 'position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,.55);' +
      'display:flex;align-items:center;justify-content:center;padding:18px;';

    var box = document.createElement('div');
    box.style.cssText = 'width:100%;max-width:340px;background:#fff;color:#1b1f24;border-radius:14px;' +
      'padding:16px;box-shadow:0 14px 40px rgba(0,0,0,.4);' +
      'font:600 15px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;';

    var ttl = document.createElement('div');
    ttl.textContent = 'Название программы';
    ttl.style.cssText = 'font-size:15px;margin-bottom:10px;';
    box.appendChild(ttl);

    var inp = document.createElement('input');
    inp.type = 'text';
    inp.value = def || '';
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('enterkeyhint', 'done');
    inp.style.cssText = 'width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;' +
      'border:1px solid #c9ced6;background:#fff;color:#1b1f24;' +
      'font:600 16px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;';
    box.appendChild(inp);

    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:14px;';

    var bNo = document.createElement('button');
    bNo.type = 'button';
    bNo.textContent = 'Отмена';
    bNo.style.cssText = 'flex:1 1 0;padding:12px 8px;border-radius:10px;border:1px solid #c9ced6;' +
      'background:#f1f3f6;color:#1b1f24;font:600 15px/1 system-ui,sans-serif;cursor:pointer;';

    var bOk = document.createElement('button');
    bOk.type = 'button';
    bOk.textContent = 'Сохранить';
    bOk.style.cssText = 'flex:1 1 0;padding:12px 8px;border-radius:10px;border:1px solid #2f7d4f;' +
      'background:#2f7d4f;color:#fff;font:600 15px/1 system-ui,sans-serif;cursor:pointer;';

    row.appendChild(bNo);
    row.appendChild(bOk);
    box.appendChild(row);
    ov.appendChild(box);
    document.body.appendChild(ov);

    function ok() {
      var v = String(inp.value || '').trim();
      closeAsk();
      cb(v);
    }
    function no() { closeAsk(); }

    bOk.addEventListener('click', ok);
    bNo.addEventListener('click', no);
    ov.addEventListener('click', function (e) { if (e.target === ov) no(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); ok(); }
      else if (e.key === 'Escape') { e.preventDefault(); no(); }
    });

    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
  }

  /* ---------- сохранение (та же логика, что в shelf.js) ---------- */
  function emptyMemory() {
    hint('В памяти нет программы: набери её в режиме ПРГ.');
    toast('Нечего сохранять: программы в памяти нет', 'warn');
  }

  function doSave(name) {
    if (!window.MKUI) return;
    var core = window.MKUI.getCore();
    if (!core) return;

    var last = core.lastStep();
    if (last < 0) { emptyMemory(); return; }

    var prog = core.ST.prog.slice(0, Math.min(last + 1, core.ST.prog.length));
    var regs = {};
    for (var i = 0; i < window.MKCore.REG_COUNT; i++) {
      if (core.ST.R[i]) regs[i] = core.ST.R[i];
    }

    var arr = loadLib();

    var asm = '';
    if (window.MKSHELF && window.MKSHELF.readAsm) {
      try { asm = String(window.MKSHELF.readAsm() || ''); } catch (e) { asm = ''; }
    }

    var cur = (window.MKUI.getProgMeta && window.MKUI.getProgMeta()) || null;
    var curId = cur && cur.id ? cur.id : null;

    var finalName = String(name || '').trim() || 'Моя программа';

    var idx = -1;
    if (curId) {
      for (var a = 0; a < arr.length; a++) if (arr[a].id === curId) { idx = a; break; }
    }
    if (idx < 0) {
      for (var k = 0; k < arr.length; k++) if (arr[k].name === finalName) { idx = k; break; }
    }

    var entry = { id: null, name: finalName, prog: prog, data: regs, savedAt: Date.now() };
    if (asm.trim()) entry.asm = asm;

    var note = '';
    if (idx < 0) {
      entry.id = newId();
      arr.push(entry);
    } else if (sameProg(arr[idx].prog, entry.prog)) {
      entry.id = arr[idx].id;
      if (!entry.asm && arr[idx].asm) entry.asm = arr[idx].asm;
      arr[idx] = entry;
    } else {
      entry.id = newId();
      finalName = freeName(arr, finalName + ' · ' + stampShort(entry.savedAt));
      entry.name = finalName;
      arr.push(entry);
      note = '\nсохранено как «' + finalName + '» — имя было занято';
    }

    var res = saveLib(arr);
    if (res !== true) {
      toast('НЕ записалось в память браузера\n' + res, 'bad', 9000);
      return;
    }

    var pos = -1;
    for (var q = 0; q < arr.length; q++) if (arr[q].name === finalName) { pos = q; break; }
    var baseN = (window.MKSHELF && Array.isArray(window.MKSHELF.builtin)) ? window.MKSHELF.builtin.length : 0;
    var num = baseN + pos + 1;

    if (window.MKUI.setProgMeta) {
      try { window.MKUI.setProgMeta({ num: num, title: finalName, id: entry.id }); } catch (e) {}
    }

    hint('Сохранено «' + finalName + '» под номером ' + pad2(num) +
      ': ' + prog.length + ' ячеек, регистров ' + Object.keys(regs).length);
    toast('Сохранено «' + finalName + '» · ' + pad2(num) + '\n' +
      prog.length + ' ячеек · регистров ' + Object.keys(regs).length + note, 'ok', 8000);

    if (window.MKSHELF_RENDER) {
      try { window.MKSHELF_RENDER(); } catch (e) {}
    }
  }

  /* ---------- перехват кнопки ----------
     cloneNode снимает обработчик, повешенный shelf.js: у копии
     обработчиков нет. Метка data-sfix не даёт заменить кнопку
     повторно (MutationObserver иначе ходил бы по кругу). */
  function bind() {
    var old = document.getElementById('shelfSave');
    if (!old || old.dataset.sfix) return;

    var btn = old.cloneNode(true);
    btn.dataset.sfix = '1';
    old.parentNode.replaceChild(btn, old);

    btn.addEventListener('click', function () {
      if (!window.MKUI) return;
      var core = window.MKUI.getCore();
      if (!core) return;
      if (core.lastStep() < 0) { emptyMemory(); return; }

      var cur = (window.MKUI.getProgMeta && window.MKUI.getProgMeta()) || null;
      var def = (cur && cur.title) || 'Моя программа';
      askName(def, doSave);
    });
  }

  function boot() {
    bind();
    /* кнопка «Программы» открывается по ☰, но разметка панели
       есть сразу; подстрахуемся, если её когда-нибудь пересоздадут */
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { bind(); });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.MKSHELF_FIX = { version: 1, ask: askName, save: doSave };
})();
