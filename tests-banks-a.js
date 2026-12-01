/* tests-banks-a.js — общая механика и блоки 1–4
   (расширение рядом с ядром, банки, банк-адресат, сброс) */
(function () {
  'use strict';

  var listEl = document.getElementById('list');
  var sumEl = document.getElementById('sum');

  var TB = window.TB = {
    passed: 0,
    failed: 0,
    row: function (ok, name, why) {
      var li = document.createElement('li');
      li.className = ok ? 'pass' : 'fail';
      var tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = ok ? 'OK' : 'ОШИБКА';
      var nameEl = document.createElement('span');
      nameEl.textContent = name;
      li.appendChild(tag);
      li.appendChild(nameEl);
      if (!ok && why) {
        var w = document.createElement('span');
        w.className = 'why';
        w.textContent = why;
        li.appendChild(w);
      }
      listEl.appendChild(li);
    },
    eq: function (got, want) {
      return got === want ? true
        : 'получено ' + JSON.stringify(got) + ', ожидалось ' + JSON.stringify(want);
    },
    check: function (name, fn) {
      var res;
      try {
        res = fn();
      } catch (e) {
        res = 'исключение: ' + ((e && e.message) ? e.message : e);
      }
      if (res === true) { TB.passed++; TB.row(true, name); }
      else { TB.failed++; TB.row(false, name, String(res)); }
    },
    makeCore: function () {
      return window.MKCore.create({ onEvent: function () {} });
    },
    /* ВАЖНО: core.setProgram() создаёт НОВЫЙ массив ST.R — регистры
       обнуляются. Поэтому в тестах банков программа пишется напрямую
       в ST.prog, иначе значения регистров стираются до проверки. */
    progSet: function (core, arr) {
      for (var i = 0; i < core.PROG_LEN; i++) core.ST.prog[i] = core.NOP;
      for (var j = 0; j < arr.length; j++) core.ST.prog[j] = arr[j] & 0xFF;
      core.ST.ip = 0;
      core.ST.err = false;
    },
    forcePrg: function (core) {
      if (core.ST && typeof core.ST.prg === 'boolean') core.ST.prg = true;
      else if (core.ST) core.ST.mode = 'ПРГ';
      core.ST.layer = 'f';
      core.ST.ip = 0;
    }
  };

  var check = TB.check, eq = TB.eq, makeCore = TB.makeCore;
  var progSet = TB.progSet, forcePrg = TB.forcePrg;

  /* ---------- 1. расширение подключено, ядро осталось ядром ---------- */

  check('ядро создано, расширение лежит рядом (не вместо)', function () {
    var c = makeCore();
    if (typeof c.fmt !== 'function') return 'нет core.fmt — наружу ушла обёртка';
    if (typeof c.key !== 'function') return 'нет core.key';
    if (!c.ext) return 'нет core.ext — расширение не включилось';
    return eq(typeof c.writeExt, 'function');
  });

  check('без модели «расширенный» ядро обычное', function () {
    var sel = document.getElementById('model');
    var old = sel.value;
    sel.value = 'mk-61';
    var c = window.MKCore.create({ onEvent: function () {} });
    sel.value = old;
    if (c.ext) return 'расширение включилось для обычной модели';
    return eq(typeof c.writeExt, 'undefined');
  });

  check('writeExt пишет два байта и сдвигает адрес на 2', function () {
    var c = makeCore();
    c.ST.ip = 0;
    var wrote = c.writeExt(0x04);
    if (wrote !== true) return 'writeExt вернул ' + wrote;
    if (c.ST.prog[0] !== 0xF0) return 'нет префикса F0 в ячейке 00';
    if (c.ST.prog[1] !== 0x04) return 'нет второго байта 04 в ячейке 01';
    return eq(c.ST.ip, 2);
  });

  /* ---------- 2. банки ---------- */

  check('F0 01 выбирает банк 1', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x01, 0x50]);
    c.step();
    return eq(c.ext.bank(), 1);
  });

  check('F0 04 отдаёт номер банка в X', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x02]);
    c.step();
    progSet(c, [0xF0, 0x04, 0x50]);
    c.step();
    return eq(c.ST.X, 2);
  });

  check('банк 0 не меняется от записи в банк 1', function () {
    var c = makeCore();
    c.ext.selectBank(1);
    c.ST.R[1] = 222;
    c.ext.selectBank(0);
    c.ST.R[1] = 111;
    c.ext.selectBank(1);
    if (c.ST.R[1] !== 222) return 'в банке 1 ожидалось 222, получено ' + c.ST.R[1];
    c.ext.selectBank(0);
    return eq(c.ST.R[1], 111);
  });

  check('банк 1 не видит регистры банка 0', function () {
    var c = makeCore();
    c.ST.R[3] = 77;
    c.ext.selectBank(1);
    return eq(c.ST.R[3], 0);
  });

  check('setProgram не отвязывает текущий банк', function () {
    var c = makeCore();
    c.ext.selectBank(2);
    c.setProgram([]);
    c.ST.R[0] = 33;
    if (c.ext.bank() !== 2) return 'банк сбился: ' + c.ext.bank();
    c.ext.selectBank(0);
    c.ext.selectBank(2);
    return eq(c.ST.R[0], 33);
  });

  /* ---------- 3. банк-адресат ---------- */

  check('F0 05 берёт банк-адресат из X', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x05, 0x50]);
    c.ST.X = 2;
    c.step();
    return eq(c.ext.targetBank(), 2);
  });

  check('F0 06 кладёт банк-адресат в X', function () {
    var c = makeCore();
    c.ext.setTargetBank(3);
    progSet(c, [0xF0, 0x06, 0x50]);
    c.step();
    return eq(c.ST.X, 3);
  });

  check('F0 05 не принимает номер банка 9', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x05, 0x50]);
    c.ST.X = 9;
    var res = c.step();
    if (res !== 'error') return 'команда не дала ЕГГОГ, результат ' + res;
    return eq(c.ST.err, true);
  });

  check('F0 40 пишет в банк-адресат, текущий банк не меняя', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x40, 0x50]);
    c.ext.setTargetBank(1);
    c.ST.X = 7;
    c.step();
    if (c.ext.bank() !== 0) return 'текущий банк стал ' + c.ext.bank();
    c.ext.selectBank(1);
    return eq(c.ST.R[0], 7);
  });

  check('F0 60 читает из банка-адресата', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x62, 0x50]);
    c.ext.setTargetBank(0);
    c.ST.R[2] = 42;
    c.step();
    return eq(c.ST.X, 42);
  });

  check('F0 4F пишет в R0 — младшая цифра F значит R0', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x4F, 0x50]);
    c.ext.setTargetBank(0);
    c.ST.X = 9;
    c.step();
    return eq(c.ST.R[0], 9);
  });

  /* ---------- 4. сброс ---------- */

  check('сброс гасит соседние банки и оставляет текущий', function () {
    var c = makeCore();
    c.ext.selectBank(1);
    c.ST.R[0] = 55;
    c.ext.selectBank(0);
    c.reset(false);
    if (c.ext.bank() !== 0) return 'банк после сброса ' + c.ext.bank();
    if (c.ext.targetBank() !== 0) return 'банк-адресат не сброшен: ' + c.ext.targetBank();
    c.ext.selectBank(1);
    return eq(c.ST.R[0], 0);
  });

  check('сброс не стирает программу', function () {
    var c = makeCore();
    progSet(c, [0x51, 0x52]);
    c.reset(false);
    return eq(c.ST.prog[0], 0x51);
  });

  void sumEl;
})();
