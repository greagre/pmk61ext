/* =========================================================
   pmk61ext / key61.js  v5
   Виртуальная клавиатура МК-61 для страницы asm-page.html.

   ЧТО НОВОГО В v5

   1. ТРИ РЯДА НА СЛОЙ. Раньше было пять-шесть рядов, клавиатура
      съедала пол-экрана. Теперь каждый слой — ровно три ряда по 8
      кнопок (командные) или по 11 (буквенные).

   2. ОБЩИЙ РЯД ВНИЗУ: «пробел», «⏎», «⌫». Эти три кнопки больше НЕ
      повторяются в каждом слое — они один раз под сеткой и работают
      всегда, включая выбор регистра, байта и метки.

   3. Раскладка как на обычной клавиатуре:
      — командные слои: цифры 7-8-9 / 4-5-6 / 1-2-3, как на цифровом
        блоке, операции справа от цифр;
      — «АБВ»: ЙЦУКЕН в три ряда, как в русской раскладке;
      — «ABC»: QWERTY в три ряда, как в латинской.

   4. Убрана кнопка «ОШИБКА» (такой команды в asm61.js нет) и дубли
      команд между слоями.

   ЧТО СОХРАНЕНО ИЗ v3/v2

   Шесть стрелок ◀ ▶ ▲ ▼ ⇤ ⇥ — в ряду вкладок, справа.
   «F» и «K» в основном слое открывают свои слои.
   Выбор регистра, второго байта F0 и метки из текста.
   Нажатия на pointerdown с preventDefault — системная клавиатура
   Android не выезжает, страница не прыгает.

   КАК СВЯЗАНО СО СТРАНИЦЕЙ

   Нужен window.MKAsmPage с методами insertToken, insertPlain,
   backspace, newline, space, getText, move (необязательно).
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 5;

  var REGS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E'];

  /* команды, которым нужен номер регистра */
  var REG_CMDS = [
    'X→П', 'П→X',
    'K X≠0', 'K X=0', 'K X<0', 'K X≥0',
    'K БП', 'K ПП', 'K X→П', 'K П→X'
  ];

  /* переходы — им нужна метка или адрес */
  var JUMPS = ['БП', 'ПП', 'F L0', 'F L1', 'F L2', 'F L3',
               'F X≠0', 'F X≥0', 'F X<0', 'F X=0'];

  var MOVES = [
    ['left', '◀', 'влево'],
    ['right', '▶', 'вправо'],
    ['up', '▲', 'строка выше'],
    ['down', '▼', 'строка ниже'],
    ['home', '⇤', 'в начало строки'],
    ['end', '⇥', 'в конец строки']
  ];

  /* ---------- слои: ровно три ряда каждый ----------
     Командные — 8 колонок, буквенные — 11. Порядок цифр такой же,
     как на цифровом блоке обычной клавиатуры: 789 сверху, 123 снизу. */

  var LAYERS = [
    {
      id: 'main',
      title: 'Осн',
      rows: [
        ['7', '8', '9', '÷', 'CX', 'ВП', 'F', 'K'],
        ['4', '5', '6', '×', 'В↑', '↔', 'X→П', 'П→X'],
        ['1', '2', '3', '−', '0', '+', 'С/П', 'В/О']
      ]
    },
    {
      id: 'f',
      title: 'F',
      rows: [
        ['SIN', 'COS', 'TG', 'ARCSIN', 'ARCCOS', 'ARCTG', 'Y→X', 'π'],
        ['10^X', 'E^X', 'LG', 'LN', '√', 'X²', '1/X', 'X^Y'],
        ['F◯', 'K °→′', 'K °→′″', 'K °←′″', 'K °←′', 'K °→"', 'НОП', '.page']
      ]
    },
    {
      id: 'k',
      title: 'K',
      rows: [
        ['K ЗН', 'K |X|', 'K [X]', 'K {X}', 'K MAX', 'K СЧ', 'K AND', 'K OR'],
        ['K XOR', 'K ИНВ', 'K -', 'K ×', 'K ÷', 'K 1', 'K 2', 'K БП'],
        ['K ПП', 'K X≠0', 'K X=0', 'K X<0', 'K X≥0', 'K X→П', 'K П→X', 'метка']
      ]
    },
    {
      id: 'jump',
      title: 'Перех',
      rows: [
        ['БП', 'ПП', 'F L0', 'F L1', 'F L2', 'F L3', 'метка', '.page'],
        ['F X≠0', 'F X≥0', 'F X<0', 'F X=0', 'F0', '.page 1', '.page 2', '.page 3'],
        ['.page 4', 'НОП', 'С/П', 'В/О', 'CX', 'ВП', 'В↑', '↔']
      ]
    },
    {
      id: 'abv',
      title: 'АБВ',
      cls: 'k61-abv',
      rows: [
        ['Й', 'Ц', 'У', 'К', 'Е', 'Н', 'Г', 'Ш', 'Щ', 'З', 'Х'],
        ['Ф', 'Ы', 'В', 'А', 'П', 'Р', 'О', 'Л', 'Д', 'Ж', 'Э'],
        ['Я', 'Ч', 'С', 'М', 'И', 'Т', 'Ь', 'Б', 'Ю', 'Ё', 'Ъ']
      ]
    },
    {
      id: 'abc',
      title: 'ABC',
      cls: 'k61-abc',
      rows: [
        ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '.', '_'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ':', ';', '-'],
        ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '#', '/', 'метка', ' ', ' ']
      ]
    }
  ];

  var REG_ROWS = [
    ['0', '1', '2', '3', '4'],
    ['5', '6', '7', '8', '9'],
    ['A', 'B', 'C', 'D', 'E']
  ];

  var BYTE_ROWS = [
    ['00', '01', '02', '03', '04', '05', '06', '07'],
    ['08', '09', '0A', '0B', '0C', '0D', '0E', '0F'],
    ['20', '21', '22', '23', '24', '25', '26', '27'],
    ['28', '29', '2A', '2B', '2C', '2D', '2E', '2F']
  ];

  /* ---------- состояние ---------- */

  var pending = null;
  var layer = 'main';
  var root = null;
  var hintEl = null;

  function api() {
    return (global.MKAsmPage && typeof global.MKAsmPage === 'object') ? global.MKAsmPage : null;
  }

  function send(tok) {
    var a = api();
    if (!a) return false;
    if (typeof a.insertToken === 'function') { a.insertToken(tok); return true; }
    if (typeof a.insert === 'function') { a.insert(tok); return true; }
    return false;
  }

  function sendChar(ch) {
    var a = api();
    if (!a) return false;
    if (typeof a.insertPlain === 'function') { a.insertPlain(ch); return true; }
    if (typeof a.insert === 'function') { a.insert(ch); return true; }
    return false;
  }

  function call(name) {
    var a = api();
    if (a && typeof a[name] === 'function') { a[name](); return true; }
    return false;
  }

  /* ---------- метки из текста ---------- */

  function labels() {
    var a = api();
    var src = (a && typeof a.getText === 'function') ? String(a.getText() || '') : '';
    var res = [];
    var seen = {};
    var re = /^\s*([^\s:;][^\s:;]*)\s*:/gm;
    var m;
    while ((m = re.exec(src))) {
      var name = m[1];
      if (/^\d+$/.test(name)) continue;
      if (seen[name]) continue;
      seen[name] = true;
      res.push(name);
    }
    return res;
  }

  function nextLabelName() {
    var have = labels();
    var i = 1;
    while (true) {
      var cand = 'L' + i;
      var busy = false;
      for (var j = 0; j < have.length; j++) if (have[j] === cand) busy = true;
      if (!busy) return cand;
      i++;
    }
  }

  /* ---------- нажатия ---------- */

  function flashHint(text) {
    if (!hintEl) return;
    hintEl.textContent = text || '';
    hintEl.classList.toggle('show', !!text);
  }

  function clearPending() {
    pending = null;
    flashHint('');
  }

  function chooseReg(reg) {
    var cmd = pending && pending.cmd ? pending.cmd : 'X→П';
    clearPending();
    send(cmd + ' ' + reg);
    render();
  }

  function chooseJump(name) {
    var cmd = pending && pending.cmd ? pending.cmd : 'БП';
    clearPending();
    send(cmd + ' ' + name);
    render();
  }

  function chooseByte(b) {
    clearPending();
    send('F0 ' + b);
    render();
  }

  function startPending(kind, cmd) {
    pending = { kind: kind, cmd: cmd };
    if (kind === 'reg') flashHint(cmd + ' — выбери регистр');
    else if (kind === 'jump') flashHint(cmd + ' — выбери метку');
    else if (kind === 'byte') flashHint('F0 — выбери второй байт');
    render();
  }

  function onKey(tok) {
    /* общий ряд — работает в любом слое и в любом выборе */
    if (tok === '⌫') { call('backspace'); return; }
    if (tok === '⏎') { call('newline'); return; }
    if (tok === 'пробел') { call('space'); return; }

    /* метка: своё имя с двоеточием, всегда отдельной строкой */
    if (tok === 'метка') { send(nextLabelName() + ':'); return; }

    /* буквенные слои: каждый символ вставляется как есть */
    if (layer === 'abv' || layer === 'abc') { sendChar(tok); return; }

    /* F и K — переключатели слоёв */
    if (tok === 'F') { layer = 'f'; clearPending(); render(); return; }
    if (tok === 'K') { layer = 'k'; clearPending(); render(); return; }

    if (REG_CMDS.indexOf(tok) >= 0) { startPending('reg', tok); return; }
    if (JUMPS.indexOf(tok) >= 0) { startPending('jump', tok); return; }
    if (tok === 'F0') { startPending('byte', 'F0'); return; }
    if (tok === '.page') { send('.page'); return; }

    send(tok);
  }

  /* ---------- стили клавиатуры ----------
     Дописываются отсюда, чтобы правка раскладки не требовала трогать
     asm-page.html: три ряда и общий ряд настраиваются в одном месте. */

  function injectStyle() {
    if (document.getElementById('k61-style')) return;
    var s = document.createElement('style');
    s.id = 'k61-style';
    s.textContent = [
      '.k61 .k61-grid{grid-template-columns:repeat(8,1fr)}',
      '.k61 .k61-grid.k61-abv,.k61 .k61-grid.k61-abc{grid-template-columns:repeat(12,1fr)}',
      '.k61 .k61-grid.k61-reg{grid-template-columns:repeat(5,1fr)}',
      '.k61 .k61-grid.k61-byte{grid-template-columns:repeat(8,1fr)}',
      '.k61 .k61-grid.k61-labels{grid-template-columns:repeat(4,1fr)}',
      '.k61 .k61-key{padding:10px 1px;font-size:12.5px}',
      '.k61 .k61-grid.k61-abv .k61-key,.k61 .k61-grid.k61-abc .k61-key{padding:12px 0;font-size:13px}',
      '.k61 .k61-grid.k61-byte .k61-key{font-size:12px;padding:9px 0}',
      '.k61 .k61-common{display:grid;grid-template-columns:2fr 1fr 1fr;gap:6px;margin-top:6px}',
      '.k61 .k61-common .k61-key{padding:11px 2px}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- отрисовка ---------- */

  function btn(label, cls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'k61-key' + (cls ? ' ' + cls : '');
    b.textContent = label;
    return b;
  }

  function renderTabs() {
    var bar = document.createElement('div');
    bar.className = 'k61-tabs';

    for (var i = 0; i < LAYERS.length; i++) {
      var L = LAYERS[i];
      var b = btn(L.title, 'k61-tab' + (layer === L.id ? ' on' : ''));
      b.setAttribute('data-layer', L.id);
      bar.appendChild(b);
    }

    var nav = document.createElement('div');
    nav.className = 'k61-nav';
    for (var m = 0; m < MOVES.length; m++) {
      var mb = document.createElement('button');
      mb.type = 'button';
      /* без k61-key: нажатие обрабатывает страница по data-move */
      mb.className = 'k61-move';
      mb.textContent = MOVES[m][1];
      mb.title = MOVES[m][2];
      mb.setAttribute('data-move', MOVES[m][0]);
      nav.appendChild(mb);
    }
    bar.appendChild(nav);

    root.appendChild(bar);
  }

  function renderGrid(rows, cls) {
    var g = document.createElement('div');
    g.className = 'k61-grid' + (cls ? ' ' + cls : '');
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) {
        var val = rows[r][c];
        if (val === ' ' || val === '') continue;   /* пустая клетка */
        var b = btn(val);
        b.setAttribute('data-k', val);
        g.appendChild(b);
      }
    }
    root.appendChild(g);
  }

  /* общий ряд: один на все слои, повторять его в каждом слое не нужно */
  function renderCommon() {
    var g = document.createElement('div');
    g.className = 'k61-common';
    var keys = [['пробел', 'k61-sp'], ['⏎', ''], ['⌫', '']];
    for (var i = 0; i < keys.length; i++) {
      var b = btn(keys[i][0], keys[i][1]);
      b.setAttribute('data-k', keys[i][0]);
      g.appendChild(b);
    }
    root.appendChild(g);
  }

  function render() {
    if (!root) return;
    root.innerHTML = '';

    hintEl = document.createElement('div');
    hintEl.className = 'k61-hint';
    root.appendChild(hintEl);

    if (pending && pending.kind === 'reg') flashHint(pending.cmd + ' — выбери регистр');
    if (pending && pending.kind === 'byte') flashHint('F0 — выбери второй байт');
    if (pending && pending.kind === 'jump') flashHint(pending.cmd + ' — выбери метку');

    if (pending && pending.kind === 'reg') {
      renderGrid(REG_ROWS, 'k61-reg');
      var b1 = btn('← назад', 'k61-back');
      b1.setAttribute('data-back', '1');
      root.appendChild(b1);
      renderCommon();
      return;
    }

    if (pending && pending.kind === 'byte') {
      renderGrid(BYTE_ROWS, 'k61-byte');
      var b2 = btn('← назад', 'k61-back');
      b2.setAttribute('data-back', '1');
      root.appendChild(b2);
      renderCommon();
      return;
    }

    if (pending && pending.kind === 'jump') {
      var names = labels();
      if (!names.length) {
        var note = document.createElement('div');
        note.className = 'k61-note';
        note.textContent = 'В тексте пока нет меток. Поставь метку кнопкой «метка» — тогда переходы покажут список.';
        root.appendChild(note);
      } else {
        var g = document.createElement('div');
        g.className = 'k61-grid k61-labels';
        for (var i = 0; i < names.length; i++) {
          var b = btn(names[i]);
          b.setAttribute('data-jump', names[i]);
          g.appendChild(b);
        }
        root.appendChild(g);
      }
      var b3 = btn('← назад', 'k61-back');
      b3.setAttribute('data-back', '1');
      root.appendChild(b3);
      renderCommon();
      return;
    }

    renderTabs();
    var cur = null;
    for (var k = 0; k < LAYERS.length; k++) if (LAYERS[k].id === layer) cur = LAYERS[k];
    if (!cur) cur = LAYERS[0];
    renderGrid(cur.rows, cur.cls || '');
    renderCommon();
  }

  /* ---------- события ---------- */

  var PRESS = global.PointerEvent ? 'pointerdown' : 'mousedown';

  function onPress(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var el = t.closest('.k61-key, .k61-tab');
    if (!el) return;
    ev.preventDefault();

    if (el.getAttribute('data-back')) { clearPending(); render(); return; }

    var lay = el.getAttribute('data-layer');
    if (lay) { layer = lay; clearPending(); render(); return; }

    var jump = el.getAttribute('data-jump');
    if (jump) { chooseJump(jump); return; }

    var k = el.getAttribute('data-k');
    if (k === null) return;

    if (pending && pending.kind === 'reg') { chooseReg(k); return; }
    if (pending && pending.kind === 'byte') { chooseByte(k); return; }

    onKey(k);
  }

  /* ---------- монтирование ---------- */

  function mount(container) {
    if (!container) return false;
    injectStyle();
    root = container;
    root.className = (root.className ? root.className + ' ' : '') + 'k61';
    root.addEventListener(PRESS, onPress, { passive: false });
    render();
    return true;
  }

  function auto() {
    var el = document.getElementById('kb');
    if (el) mount(el);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', auto);
  } else {
    auto();
  }

  global.MKKey61 = {
    version: VERSION,
    mount: mount,
    render: render,
    layers: LAYERS,
    regs: REGS,
    regCmds: REG_CMDS,
    jumps: JUMPS,
    moves: MOVES,
    setLayer: function (id) { layer = id; render(); },
    pending: function () { return pending; }
  };
})(window);
