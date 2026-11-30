/* =========================================================
   pmk61ext / key61.js  v7
   Виртуальная клавиатура МК-61 для страницы asm-page.html.

   ЧТО ИСПРАВЛЕНО В v7 (по сравнению с v6)

   1. СТРЕЛКИ ОСТАЮТСЯ НА МЕСТЕ В ЛЮБОМ РЕЖИМЕ.
      В v6 режимы выбора (регистр, второй байт F0, метка перехода)
      делали ранний return и не вызывали renderTabs() — вместе с
      вкладками исчезал ряд стрелок. Теперь верхний ряд рисуется
      всегда, до содержимого.

   2. ПОДСВЕТКА ВСЕГДА СООТВЕТСТВУЕТ ВЫБОРУ.
      В v6 render() обнулял только selEl, а selTok оставался. После
      перерисовки кнопка уже не была синей, но второй тап по ней
      всё равно вставлял команду — «нажал один раз, а вставилось».
      Теперь очистка выбора полная: обнуляются и selTok, и selEl.

   3. ПРОКРУТКА ЛЕНТЫ НЕ СБРАСЫВАЕТСЯ.
      При каждой перерисовке верхний ряд откатывался в начало, и
      приходилось заново тянуть вбок, чтобы добраться до стрелок.
      Теперь позиция прокрутки запоминается и восстанавливается.

   4. УБРАНА ДУБЛИРУЮЩАЯ ПРОВЕРКА SINGLE.
      В onPress одна и та же проверка стояла дважды.

   ЧТО СОХРАНЕНО ИЗ v6

   Двухэтапный ввод: первый тап показывает название и пояснение,
   второй вставляет. Общий ряд «пробел / ⏎ / ⌫» один на все слои.
   Три ряда на слой. Буквы как на Android: ЙЦУКЕНГШЩЗХ (11) /
   ФЫВАПРОЛДЖЭ (10) / ЯЧСМИТЬБЮ (9) и QWERTYUIOP / ASDFGHJKL /
   ZXCVBNM. Выбор регистра, байта F0 и метки из текста.

   КАК СВЯЗАНО СО СТРАНИЦЕЙ

   Нужен window.MKAsmPage с методами insertToken, insertPlain,
   backspace, newline, space, getText. Стрелки (data-move)
   обрабатывает сама страница.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 7;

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

  /* ---------- слои ----------
     Командные — по 8 кнопок в ряд. Буквенные — как на Android:
     11 / 10 / 9 и 10 / 9 / 7, ряды центрируются. */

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
        ['БП', 'ПП', 'F L0', 'F L1', 'F L2', 'F L3', 'F X≠0', 'F X=0'],
        ['F X≥0', 'F X<0', 'F0', '.page', 'метка', 'НОП', 'С/П', 'В/О'],
        [';', ':', '#', '_', '-', '.', '/', 'CX']
      ]
    },
    {
      id: 'abv',
      title: 'АБВ',
      cls: 'k61-letters',
      rows: [
        ['Й', 'Ц', 'У', 'К', 'Е', 'Н', 'Г', 'Ш', 'Щ', 'З', 'Х'],
        ['Ф', 'Ы', 'В', 'А', 'П', 'Р', 'О', 'Л', 'Д', 'Ж', 'Э'],
        ['Я', 'Ч', 'С', 'М', 'И', 'Т', 'Ь', 'Б', 'Ю']
      ]
    },
    {
      id: 'abc',
      title: 'ABC',
      cls: 'k61-letters',
      rows: [
        ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
        ['Z', 'X', 'C', 'V', 'B', 'N', 'M']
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

  /* ---------- пояснения к кнопкам (верхняя строка клавиатуры) ---------- */

  var DESCR = {
    '0': 'Цифра 0 — ввод разряда числа',
    '1': 'Цифра 1 — ввод разряда числа',
    '2': 'Цифра 2 — ввод разряда числа',
    '3': 'Цифра 3 — ввод разряда числа',
    '4': 'Цифра 4 — ввод разряда числа',
    '5': 'Цифра 5 — ввод разряда числа',
    '6': 'Цифра 6 — ввод разряда числа',
    '7': 'Цифра 7 — ввод разряда числа',
    '8': 'Цифра 8 — ввод разряда числа',
    '9': 'Цифра 9 — ввод разряда числа',
    '÷': 'Деление: X ÷ Y, результат в X',
    '×': 'Умножение: X × Y, результат в X',
    '−': 'Вычитание: Y − X, результат в X',
    '+': 'Сложение: Y + X, результат в X',
    'CX': 'Очистить регистр X (содержимое стека сдвигается)',
    'ВП': 'Ввод порядка числа (умножение на степень десяти)',
    'В↑': 'Ввод числа в стек: X копируется в Y',
    '↔': 'Обменять X и Y местами',
    'X→П': 'Записать X в регистр П — сначала тапни, потом выбери номер',
    'П→X': 'Прочитать регистр П в X — сначала тапни, потом выбери номер',
    'С/П': 'Стоп/пуск: остановка программы и запуск с этого места',
    'В/О': 'Возврат к началу программы, адрес 00',
    'F': 'Слой F — все функции: sin, cos, tg, логарифмы, корень',
    'K': 'Слой K — команды K: модуль, целая часть, логика',
    'SIN': 'Синус угла из X (угол в радианах или градусах)',
    'COS': 'Косинус угла из X',
    'TG': 'Тангенс угла из X',
    'ARCSIN': 'Арксинус X',
    'ARCCOS': 'Арккосинус X',
    'ARCTG': 'Арктангенс X',
    'Y→X': 'Скопировать Y в X, не меняя стек',
    'π': 'Ввести число π',
    '10^X': 'Десять в степени X',
    'E^X': 'Экспонента: e в степени X',
    'LG': 'Десятичный логарифм X',
    'LN': 'Натуральный логарифм X',
    '√': 'Квадратный корень из X',
    'X²': 'Квадрат X',
    '1/X': 'Обратная величина: 1/X',
    'X^Y': 'Возведение Y в степень X',
    'F◯': 'Обход: переход через ячейку 00',
    'K °→′': 'Перевод градусов в минуты',
    'K °→′″': 'Перевод градусов в минуты и секунды',
    'K °←′″': 'Обратный перевод из минут и секунд',
    'K °←′': 'Обратный перевод из минут',
    'K °→"': 'Перевод в секунды',
    'НОП': 'Пустая операция (нет операции)',
    '.page': 'Начать новую страницу памяти',
    'БП': 'Безусловный переход — тапни и выбери метку',
    'ПП': 'Вызов подпрограммы — тапни и выбери метку',
    'F L0': 'Цикл по регистру 0 — тапни и выбери метку',
    'F L1': 'Цикл по регистру 1 — тапни и выбери метку',
    'F L2': 'Цикл по регистру 2 — тапни и выбери метку',
    'F L3': 'Цикл по регистру 3 — тапни и выбери метку',
    'F X≠0': 'Переход, если X не равен нулю — выбери метку',
    'F X≥0': 'Переход, если X больше или равен нулю — выбери метку',
    'F X<0': 'Переход, если X меньше нуля — выбери метку',
    'F X=0': 'Переход, если X равен нулю — выбери метку',
    'F0': 'Расширенная команда — тапни и выбери второй байт',
    'метка': 'Поставить новое имя метки отдельной строкой',
    'K ЗН': 'Смена знака X',
    'K |X|': 'Модуль X',
    'K [X]': 'Целая часть X',
    'K {X}': 'Дробная часть X',
    'K MAX': 'Максимум из X и Y',
    'K СЧ': 'Случайное число',
    'K AND': 'Логическое И над X и Y',
    'K OR': 'Логическое ИЛИ над X и Y',
    'K XOR': 'Исключающее ИЛИ над X и Y',
    'K ИНВ': 'Инверсия X',
    'K -': 'Вычитание в K-режиме',
    'K ×': 'Умножение в K-режиме',
    'K ÷': 'Деление в K-режиме',
    'K 1': 'Сдвиг на один разряд',
    'K 2': 'Сдвиг на два разряда',
    'K БП': 'Косвенный переход по адресу из регистра',
    'K ПП': 'Косвенный вызов по адресу из регистра',
    'K X≠0': 'Проверка X≠0 с регистром',
    'K X=0': 'Проверка X=0 с регистром',
    'K X<0': 'Проверка X<0 с регистром',
    'K X≥0': 'Проверка X≥0 с регистром',
    'K X→П': 'Запись X в регистр по косвенному адресу',
    'K П→X': 'Чтение регистра по косвенному адресу',
    ';': 'Точка с запятой — начало комментария до конца строки',
    ':': 'Двоеточие — ставится после имени метки',
    '#': 'Решётка — знак номера в тексте',
    '_': 'Подчёркивание — допускается в имени метки',
    '-': 'Дефис в имени или комментарии',
    '.': 'Точка в тексте',
    '/': 'Дробная черта в тексте'
  };

  /* ---------- состояние ---------- */

  var pending = null;
  var layer = 'main';
  var root = null;
  var prevEl = null;      /* строка с названием команды */
  var selTok = null;      /* выбранная (первый тап) кнопка */
  var selEl = null;

  var HINT = 'Тапни кнопку — здесь появится её название, второй тап вставит';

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

  /* ---------- строка предпросмотра ---------- */

  function isLetter(tok) {
    return tok.length === 1 && /[A-Za-zА-Яа-яЁё]/.test(tok);
  }

  function describe(tok) {
    if (DESCR[tok]) return DESCR[tok];
    if (isLetter(tok)) return 'Буква «' + tok + '» — вставится в имя метки или комментарий';
    return 'Вставить «' + tok + '» в текст';
  }

  function showPreview(tok) {
    if (!prevEl) return;
    prevEl.innerHTML = '';
    var b = document.createElement('b');
    b.textContent = tok;
    var d = document.createElement('span');
    d.textContent = ' — ' + describe(tok);
    prevEl.appendChild(b);
    prevEl.appendChild(d);
    prevEl.classList.add('on');
  }

  function clearPreview(text) {
    if (!prevEl) return;
    prevEl.innerHTML = '';
    if (text) {
      var s = document.createElement('span');
      s.textContent = text;
      prevEl.appendChild(s);
    }
    prevEl.classList.toggle('on', !!text);
  }

  function setSel(tok, el) {
    if (selEl && selEl.classList) selEl.classList.remove('sel');
    selTok = tok;
    selEl = el;
    if (el && el.classList) el.classList.add('sel');
    showPreview(tok);
  }

  function dropSel() {
    if (selEl && selEl.classList) selEl.classList.remove('sel');
    selTok = null;
    selEl = null;
    clearPreview(HINT);
  }

  /* ---------- выбор внутри команды ---------- */

  function chooseReg(reg) {
    var cmd = pending && pending.cmd ? pending.cmd : 'X→П';
    pending = null;
    send(cmd + ' ' + reg);
    dropSel();
    render();
  }

  function chooseJump(name) {
    var cmd = pending && pending.cmd ? pending.cmd : 'БП';
    pending = null;
    send(cmd + ' ' + name);
    dropSel();
    render();
  }

  function chooseByte(b) {
    pending = null;
    send('F0 ' + b);
    dropSel();
    render();
  }

  function startPending(kind, cmd) {
    dropSel();
    pending = { kind: kind, cmd: cmd };
    render();
  }

  /* ---------- прямое действие (второй тап или кнопки без подтверждения) ---------- */

  function onKey(tok) {
    if (tok === '⌫') { call('backspace'); return; }
    if (tok === '⏎') { call('newline'); return; }
    if (tok === 'пробел') { call('space'); return; }

    if (tok === 'метка') { send(nextLabelName() + ':'); return; }

    if (layer === 'abv' || layer === 'abc') { sendChar(tok); return; }

    if (tok === 'F') { layer = 'f'; dropSel(); render(); return; }
    if (tok === 'K') { layer = 'k'; dropSel(); render(); return; }

    if (REG_CMDS.indexOf(tok) >= 0) { startPending('reg', tok); return; }
    if (JUMPS.indexOf(tok) >= 0) { startPending('jump', tok); return; }
    if (tok === 'F0') { startPending('byte', 'F0'); return; }

    send(tok);
  }

  /* кнопки, которым второй тап не нужен */
  var SINGLE = { '⌫': 1, '⏎': 1, 'пробел': 1, 'метка': 1, 'F': 1, 'K': 1 };

  /* ---------- стили ---------- */

  function injectStyle() {
    var old = document.getElementById('k61-style');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var s = document.createElement('style');
    s.id = 'k61-style';
    s.textContent = [
      /* верхний ряд: одна строка, вкладки прокручиваются, стрелки справа */
      '.k61 .k61-tabs{display:flex;flex-wrap:nowrap;align-items:center;gap:4px;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;scrollbar-width:none;margin-bottom:6px;padding-bottom:2px}',
      '.k61 .k61-tabs::-webkit-scrollbar{height:0;display:none}',
      '.k61 .k61-tab{flex:0 0 auto;padding:6px 8px;font-size:12px;line-height:1.1;border-radius:8px}',
      '.k61 .k61-nav{flex:0 0 auto;display:flex;gap:2px;margin-left:auto;padding-left:4px}',
      '.k61 .k61-move{flex:0 0 auto;width:26px;height:28px;padding:0;font-size:12px;line-height:26px;text-align:center;border-radius:7px}',

      /* строка названия команды — постоянной высоты, чтобы раскладка не прыгала */
      '.k61 .k61-prev{display:flex;align-items:center;gap:2px;min-height:34px;padding:4px 9px;margin-bottom:6px;background:var(--field);border:1px solid var(--line);border-radius:9px;font-size:12px;line-height:1.3;color:var(--muted)}',
      '.k61 .k61-prev.on{color:var(--ink);border-color:var(--accent)}',
      '.k61 .k61-prev b{color:var(--accent);font:600 13px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;flex:0 0 auto}',

      /* сетка: каждый ряд — свой flex-ряд */
      '.k61 .k61-row{display:flex;gap:5px;margin-bottom:5px}',
      '.k61 .k61-row .k61-key{flex:1 1 0;min-width:0}',
      '.k61 .k61-row.k61-letters{justify-content:center}',
      '.k61 .k61-row.k61-letters .k61-key{flex:0 0 8.6%;padding:11px 0;font-size:13px}',

      '.k61 .k61-key{padding:11px 1px;font-size:12.5px}',
      '.k61 .k61-key.sel{border-color:var(--accent);color:var(--accent);font-weight:700;background:var(--hl)}',
      '.k61 .k61-common{display:grid;grid-template-columns:2fr 1fr 1fr;gap:5px;margin-top:7px}',
      '.k61 .k61-common .k61-key{padding:12px 2px;font-size:13px}',
      '.k61 .k61-back{margin-top:6px;width:100%;font-size:12.5px;padding:8px}',
      '.k61 .k61-note{font-size:12px;color:var(--muted);margin:4px 0;line-height:1.4}'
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

  function renderTabs(keepScroll) {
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
      mb.className = 'k61-move';
      mb.textContent = MOVES[m][1];
      mb.title = MOVES[m][2];
      mb.setAttribute('data-move', MOVES[m][0]);
      nav.appendChild(mb);
    }
    bar.appendChild(nav);

    root.appendChild(bar);
    if (keepScroll) bar.scrollLeft = keepScroll;
    return bar;
  }

  function renderRows(rows, cls) {
    for (var r = 0; r < rows.length; r++) {
      var row = document.createElement('div');
      row.className = 'k61-row' + (cls ? ' ' + cls : '');
      for (var c = 0; c < rows[r].length; c++) {
        var val = rows[r][c];
        if (val === ' ' || val === '') continue;
        var b = btn(val);
        b.setAttribute('data-k', val);
        row.appendChild(b);
      }
      root.appendChild(row);
    }
  }

  function renderCommon() {
    var g = document.createElement('div');
    g.className = 'k61-common';
    var keys = ['пробел', '⏎', '⌫'];
    for (var i = 0; i < keys.length; i++) {
      var b = btn(keys[i]);
      b.setAttribute('data-k', keys[i]);
      g.appendChild(b);
    }
    root.appendChild(g);
  }

  /* заголовок режима выбора: имя команды + что делать дальше */
  function modeHead(cmd, tail) {
    prevEl.innerHTML = '';
    var b = document.createElement('b');
    b.textContent = cmd;
    var s = document.createElement('span');
    s.textContent = ' — ' + tail;
    prevEl.appendChild(b);
    prevEl.appendChild(s);
    prevEl.classList.add('on');
  }

  function renderBack() {
    var b = btn('← назад', 'k61-back');
    b.setAttribute('data-back', '1');
    root.appendChild(b);
  }

  function render() {
    if (!root) return;

    /* сохраняем прокрутку ленты вкладок: иначе она откатывается в начало */
    var oldTabs = root.querySelector ? root.querySelector('.k61-tabs') : null;
    var keepScroll = oldTabs ? oldTabs.scrollLeft : 0;

    root.innerHTML = '';

    /* полная очистка выбора: и токен, и элемент (в v6 здесь оставался selTok) */
    selTok = null;
    selEl = null;

    /* верхний ряд со вкладками и стрелками — теперь ВСЕГДА, в любом режиме */
    renderTabs(keepScroll);

    prevEl = document.createElement('div');
    prevEl.className = 'k61-prev';
    root.appendChild(prevEl);

    if (pending && pending.kind === 'reg') {
      modeHead(pending.cmd, 'выбери номер регистра');
      renderRows(REG_ROWS);
      renderBack();
      renderCommon();
      return;
    }

    if (pending && pending.kind === 'byte') {
      modeHead('F0', 'выбери второй байт команды');
      renderRows(BYTE_ROWS);
      renderBack();
      renderCommon();
      return;
    }

    if (pending && pending.kind === 'jump') {
      modeHead(pending.cmd, 'выбери метку или адрес');

      var names = labels();
      if (!names.length) {
        var note = document.createElement('div');
        note.className = 'k61-note';
        note.textContent = 'В тексте пока нет меток. Поставь метку кнопкой «метка» — тогда переходы покажут список.';
        root.appendChild(note);
      } else {
        for (var i = 0; i < names.length; i += 4) {
          var row = document.createElement('div');
          row.className = 'k61-row';
          for (var j = i; j < i + 4 && j < names.length; j++) {
            var bj = btn(names[j]);
            bj.setAttribute('data-jump', names[j]);
            row.appendChild(bj);
          }
          root.appendChild(row);
        }
      }
      renderBack();
      renderCommon();
      return;
    }

    var cur = null;
    for (var k = 0; k < LAYERS.length; k++) if (LAYERS[k].id === layer) cur = LAYERS[k];
    if (!cur) cur = LAYERS[0];
    renderRows(cur.rows, cur.cls || '');
    renderCommon();

    clearPreview(HINT);
  }

  /* ---------- события ---------- */

  var PRESS = global.PointerEvent ? 'pointerdown' : 'mousedown';

  function onPress(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var el = t.closest('.k61-key, .k61-tab, .k61-move');
    if (!el) return;
    ev.preventDefault();

    if (el.getAttribute('data-back')) { pending = null; dropSel(); render(); return; }

    var lay = el.getAttribute('data-layer');
    if (lay) { layer = lay; pending = null; dropSel(); render(); return; }

    /* стрелку обрабатывает страница (asm-page.html по data-move) */
    if (el.getAttribute('data-move')) return;

    var jump = el.getAttribute('data-jump');
    if (jump) { chooseJump(jump); return; }

    var k = el.getAttribute('data-k');
    if (k === null) return;

    /* выбор внутри команды — одинарный тап */
    if (pending && pending.kind === 'reg') { chooseReg(k); return; }
    if (pending && pending.kind === 'byte') { chooseByte(k); return; }

    /* кнопки без подтверждения — одна проверка вместо двух */
    if (SINGLE[k]) { onKey(k); return; }

    /* двухэтапный ввод: первый тап — показать название, второй — вставить */
    if (selTok === k) {
      var tok = k;
      dropSel();
      onKey(tok);
      return;
    }
    setSel(k, el);
  }

  /* ---------- монтирование ---------- */

  function mount(container) {
    if (!container) return false;
    injectStyle();
    root = container;
    if (root.className.indexOf('k61') < 0) {
      root.className = (root.className ? root.className + ' ' : '') + 'k61';
    }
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
    descr: DESCR,
    regs: REGS,
    regCmds: REG_CMDS,
    jumps: JUMPS,
    moves: MOVES,
    setLayer: function (id) { layer = id; pending = null; dropSel(); render(); },
    pending: function () { return pending; },
    selected: function () { return selTok; }
  };
})(window);
