/* =========================================================
   pmk61ext / key61.js  v2
   Виртуальная клавиатура МК-61 для страницы asm-page.html.

   ЧТО НОВОГО В v2

   1. Кнопки правки текста: «⌫» — удалить знак, «пробел», «⏎» — новая
      строка. Найдены в нижней строке основного слоя и в буквенных слоях.

   2. Буквенные слои «АБВ» (кириллица) и «ABC» (латиница) — для имён
      меток и комментариев. Каждая буква вставляется одним символом,
      без правил «команда с новой строки».

   3. «F» и «K» в основном слое — НЕ команды, а переключатели слоёв.
      Отдельной команды «F» или «K» в ассемблере нет: есть «F◯» (0x25)
      и составные «F L0», «K X≠0» и т. п. Раньше эти кнопки вставляли
      в текст бесполезную букву, и сборка падала.

   4. Убран слой «Регистры»: он дублировал механизм выбора регистра,
      который и так всплывает после «X→П» или «П→X».

   ЧТО ВАЖНО (без изменений с v1)

   Клавиатура НЕ ФОКУСИРУЕТ поле ввода. Все нажатия обрабатываются
   на pointerdown с preventDefault — фокус не уходит с поля, системная
   клавиатура Android не открывается и страница не прыгает.

   Токен вставляется целиком: «X→П» + «4» — это один токен «X→П 4».
   Числа склеиваются: «4» и «2» дают «42». Каждая новая команда встаёт
   на свою строку.

   СВЯЗЬ СО СТРАНИЦЕЙ

   Нужен объект window.MKAsmPage с методами:
     insertToken(tok)  — вставить готовый токен по правилам склейки
     insertPlain(ch)   — вставить один символ как есть (буквы)
     backspace()       — удалить знак слева от курсора
     newline()         — перевести строку
     space()           — вставить пробел
     getText()         — весь текст (для списка меток)
   Если какого-то метода нет, клавиатура работает, но эта кнопка
   ничего не сделает — страница сама решает, куда писать.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 2;

  /* ---------- источник токенов ----------
     Имена команд взяты из таблиц asm61.js один в один: SIMPLE, RANGE,
     JUMPS, REGS. Ни одного придуманного имени здесь нет. */

  var REGS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E'];

  /* команды, которым нужен номер регистра (RANGE) */
  var REG_CMDS = [
    'X→П', 'П→X',
    'K X≠0', 'K X=0', 'K X<0', 'K X≥0',
    'K БП', 'K ПП', 'K X→П', 'K П→X'
  ];

  /* переходы (JUMPS) — им нужна метка или адрес */
  var JUMPS = ['БП', 'ПП', 'F L0', 'F L1', 'F L2', 'F L3',
               'F X≠0', 'F X≥0', 'F X<0', 'F X=0'];

  var LAYERS = [
    {
      id: 'main',
      title: 'Осн',
      rows: [
        ['7', '8', '9', '÷', 'CX', '⌫'],
        ['4', '5', '6', '×', 'ВП', 'В↑'],
        ['1', '2', '3', '−', '/-/', '·'],
        ['0', 'X→П', 'П→X', '+', 'F', 'K'],
        ['С/П', 'В/О', 'БП', 'ПП', 'F L0', 'метка'],
        ['пробел', '⏎', '.page', 'НОП', 'π', '↔']
      ]
    },
    {
      id: 'f',
      title: 'F',
      rows: [
        ['SIN', 'COS', 'TG', 'ARCSIN', 'ARCCOS', 'ARCTG'],
        ['10^X', 'E^X', 'LG', 'LN', '√', 'X²'],
        ['1/X', 'X^Y', 'π', 'F◯', 'K °→′', 'НОП'],
        ['K °→′″', 'K °←′″', 'K °←′', 'K °→"', 'Y→X', 'ОШИБКА'],
        ['пробел', '⏎', '⌫', '.page', 'метка', 'БП']
      ]
    },
    {
      id: 'k',
      title: 'K',
      rows: [
        ['K ЗН', 'K |X|', 'K [X]', 'K {X}', 'K MAX', 'K СЧ'],
        ['K AND', 'K OR', 'K XOR', 'K ИНВ', 'K -', 'K ×'],
        ['K ÷', 'К 1', 'К 2', 'K БП', 'K ПП', 'K X≠0'],
        ['K X=0', 'K X<0', 'K X≥0', 'K X→П', 'K П→X', 'метка'],
        ['пробел', '⏎', '⌫', '.page', 'X→П', 'П→X']
      ]
    },
    {
      id: 'jump',
      title: 'Перех',
      rows: [
        ['БП', 'ПП', 'F L0', 'F L1', 'F L2', 'F L3'],
        ['F X≠0', 'F X≥0', 'F X<0', 'F X=0', 'F0', '.page 1'],
        ['пробел', '⏎', '⌫', 'метка', 'НОП', 'С/П']
      ]
    },
    {
      id: 'abv',
      title: 'АБВ',
      rows: [
        ['А', 'Б', 'В', 'Г', 'Д', 'Е'],
        ['Ё', 'Ж', 'З', 'И', 'Й', 'К'],
        ['Л', 'М', 'Н', 'О', 'П', 'Р'],
        ['С', 'Т', 'У', 'Ф', 'Х', 'Ц'],
        ['Ч', 'Ш', 'Щ', 'Ъ', 'Ы', 'Ь'],
        ['Э', 'Ю', 'Я', 'пробел', '⌫', '⏎']
      ]
    },
    {
      id: 'abc',
      title: 'ABC',
      rows: [
        ['A', 'B', 'C', 'D', 'E', 'F'],
        ['G', 'H', 'I', 'J', 'K', 'L'],
        ['M', 'N', 'O', 'P', 'Q', 'R'],
        ['S', 'T', 'U', 'V', 'W', 'X'],
        ['Y', 'Z', '_', '-', '.', ':'],
        ['пробел', '⌫', '⏎', ';', '#', 'метка']
      ]
    }
  ];

  /* слой выбора номера регистра — открывается после команды из REG_CMDS */
  var REG_ROWS = [
    ['0', '1', '2', '3', '4'],
    ['5', '6', '7', '8', '9'],
    ['A', 'B', 'C', 'D', 'E']
  ];

  /* слой выбора второго байта для F0: банки и страницы */
  var BYTE_ROWS = [
    ['00', '01', '02', '03', '04', '05', '06', '07'],
    ['08', '09', '0A', '0B', '0C', '0D', '0E', '0F'],
    ['20', '21', '22', '23', '24', '25', '26', '27'],
    ['28', '29', '2A', '2B', '2C', '2D', '2E', '2F']
  ];

  /* ---------- состояние ---------- */

  var pending = null;      /* {kind:'reg'|'jump'|'byte', cmd:'X→П'} */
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
    var tok = cmd + ' ' + reg;
    clearPending();
    send(tok);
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

  function pressToken(tok) {
    /* метка: своё имя с двоеточием, всегда отдельной строкой */
    if (tok === 'метка') {
      send(nextLabelName() + ':');
      return;
    }
    send(tok);
  }

  /* что делает конкретная кнопка */
  function onKey(tok) {
    /* правка текста — работает в любом слое */
    if (tok === '⌫') { call('backspace'); return; }
    if (tok === '⏎') { call('newline'); return; }
    if (tok === 'пробел') { call('space'); return; }

    /* буквенные слои: каждый символ вставляется как есть */
    if (layer === 'abv' || layer === 'abc') { sendChar(tok); return; }

    /* F и K — переключатели слоёв, а не команды */
    if (tok === 'F') { layer = 'f'; clearPending(); render(); return; }
    if (tok === 'K') { layer = 'k'; clearPending(); render(); return; }

    if (REG_CMDS.indexOf(tok) >= 0) { startPending('reg', tok); return; }
    if (JUMPS.indexOf(tok) >= 0) { startPending('jump', tok); return; }
    if (tok === 'F0') { startPending('byte', 'F0'); return; }
    if (tok === '.page') { send('.page'); return; }
    pressToken(tok);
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
    root.appendChild(bar);
  }

  function renderGrid(rows, cls) {
    var g = document.createElement('div');
    g.className = 'k61-grid' + (cls ? ' ' + cls : '');
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) {
        var val = rows[r][c];
        var b = btn(val);
        b.setAttribute('data-k', val);
        g.appendChild(b);
      }
    }
    root.appendChild(g);
  }

  function render() {
    if (!root) return;
    root.innerHTML = '';

    hintEl = document.createElement('div');
    hintEl.className = 'k61-hint';
    root.appendChild(hintEl);

    if (pending) {
      if (pending.kind === 'reg') flashHint(pending.cmd + ' — выбери регистр');
      if (pending.kind === 'byte') flashHint('F0 — выбери второй байт');
      if (pending.kind === 'jump') flashHint(pending.cmd + ' — выбери метку');
    }

    if (pending && pending.kind === 'reg') {
      renderGrid(REG_ROWS, 'k61-reg');
      var back1 = btn('← назад', 'k61-back');
      back1.setAttribute('data-back', '1');
      root.appendChild(back1);
      return;
    }

    if (pending && pending.kind === 'byte') {
      renderGrid(BYTE_ROWS, 'k61-byte');
      var back2 = btn('← назад', 'k61-back');
      back2.setAttribute('data-back', '1');
      root.appendChild(back2);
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
      var back3 = btn('← назад', 'k61-back');
      back3.setAttribute('data-back', '1');
      root.appendChild(back3);
      return;
    }

    renderTabs();
    var cur = null;
    for (var k = 0; k < LAYERS.length; k++) if (LAYERS[k].id === layer) cur = LAYERS[k];
    if (!cur) cur = LAYERS[0];
    renderGrid(cur.rows);
  }

  /* ---------- события ----------
     pointerdown приходит ДО перевода фокуса, поэтому поле ввода не теряет
     фокус, системная клавиатура не открывается и страница не прокручивается.
     preventDefault обязателен: без него Android успевает отдать фокус кнопке. */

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
    setLayer: function (id) { layer = id; render(); },
    pending: function () { return pending; }
  };
})(window);
