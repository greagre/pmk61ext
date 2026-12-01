/* tests-banks-b.js — блоки 5–7 (страницы, ввод F0 с клавиатуры,
   имена EXT-команд) и итог страницы */
(function () {
  'use strict';

  var TB = window.TB;
  if (!TB) return;

  var check = TB.check, eq = TB.eq, makeCore = TB.makeCore;
  var progSet = TB.progSet, forcePrg = TB.forcePrg;

  /* ---------- 5. страницы ---------- */

  check('F0 21 уводит на страницу 1 и ставит адрес 00', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x21]);
    c.step();
    if (c.ext.page() !== 1) return 'страница ' + c.ext.page();
    return eq(c.ST.ip, 0);
  });

  check('повторный F0 21 на той же странице не зацикливает', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x21]);
    c.step();
    progSet(c, [0xF0, 0x21]);
    c.step();
    return eq(c.ST.ip, 2);
  });

  check('F0 24 отдаёт номер страницы в X', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x22]);
    c.step();
    progSet(c, [0xF0, 0x24]);
    c.step();
    return eq(c.ST.X, 2);
  });

  check('страницы хранят программы раздельно', function () {
    var c = makeCore();
    progSet(c, [0xF0, 0x21]);         /* страница 0: переход на страницу 1 */
    c.step();
    if (c.ext.page() !== 1) return 'не ушли на страницу 1: ' + c.ext.page();

    progSet(c, [0x53, 0xF0, 0x20]);   /* страница 1: 53 и возврат на страницу 0 */
    c.ST.ip = 1;
    c.step();
    if (c.ext.page() !== 0) return 'не вернулись на страницу 0: ' + c.ext.page();
    if (c.ST.prog[0] !== 0xF0 || c.ST.prog[1] !== 0x21) {
      return 'программа страницы 0 испорчена: ' + c.ST.prog[0] + ', ' + c.ST.prog[1];
    }

    c.ST.ip = 0;
    c.step();                          /* снова на страницу 1 */
    return eq(c.ST.prog[0], 0x53);
  });

  /* ---------- 6. ввод F0 с клавиатуры ---------- */

  check('клавиатура: F0 + 4 + 0 записывает F0 40', function () {
    var c = makeCore();
    forcePrg(c);
    c.key({ a: 'ext0' });
    c.key({ a: 'digit', d: '4' });
    c.key({ a: 'digit', d: '0' });
    if (c.ST.prog[0] !== 0xF0) return 'первая ячейка 0x' + c.ST.prog[0].toString(16);
    return eq(c.ST.prog[1], 0x40);
  });

  check('клавиатура: после F0 панель возвращается к цифрам', function () {
    var c = makeCore();
    forcePrg(c);
    c.ST.layer = 'f';
    c.key({ a: 'ext0' });
    return eq(c.ST.layer, 'main');
  });

  check('клавиатура: после записи команды слой остаётся цифровым', function () {
    var c = makeCore();
    forcePrg(c);
    c.key({ a: 'ext0' });
    c.key({ a: 'digit', d: '0' });
    c.key({ a: 'digit', d: '1' });
    return eq(c.ST.layer, 'main');
  });

  check('клавиатура: недопустимый байт не записывается', function () {
    var c = makeCore();
    forcePrg(c);
    c.key({ a: 'ext0' });
    c.key({ a: 'digit', d: '0' });
    c.key({ a: 'digit', d: '7' });
    if (c.ST.prog[0] === 0xF0) return 'записалась команда F0 07, которой нет';
    return true;
  });

  check('клавиатура: посторонняя клавиша отменяет ожидание', function () {
    var c = makeCore();
    forcePrg(c);
    c.key({ a: 'ext0' });
    c.key({ a: 'layer', c: 'k' });
    c.key({ a: 'digit', d: '4' });
    c.key({ a: 'digit', d: '0' });
    if (c.ST.prog[0] === 0xF0) return 'ожидание не отменилось, записалось F0';
    return true;
  });

  /* ---------- 7. имена команд ---------- */

  check('имена EXT-команд на месте', function () {
    var E = window.MKExt61;
    if (!E) return 'MKExt61 не загружен';
    if (!E.isExt(0x40)) return '0x40 не считается командой расширения';
    if (E.isExt(0x07)) return '0x07 ошибочно считается командой';
    if (String(E.extName(0x40)).indexOf('R0') < 0) return 'имя 0x40: ' + E.extName(0x40);
    if (String(E.extName(0x63)).indexOf('R3') < 0) return 'имя 0x63: ' + E.extName(0x63);
    if (String(E.extName(0x24)).indexOf('страница') < 0) return 'имя 0x24: ' + E.extName(0x24);
    return true;
  });

  /* ---------- итог ---------- */

  var sumEl = document.getElementById('sum');
  var total = TB.passed + TB.failed;
  var rev = (window.MKCoreRev && typeof window.MKCoreRev.rev === 'function')
    ? ' · ядро ревизии ' + window.MKCoreRev.rev()
    : ' · core-rev.js не загружен';
  sumEl.textContent = 'Пройдено ' + TB.passed + ' из ' + total +
    (TB.failed ? ' — ошибок: ' + TB.failed : ' — всё зелёное') + rev;
  sumEl.className = 'sum ' + (TB.failed ? 'bad' : 'ok');
})();
