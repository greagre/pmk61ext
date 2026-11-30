/* topbar.js — верхняя панель калькулятора pmk61ext.  (v3, 30.11.2026)

   Кнопки шапки описываются списком TOPBAR, а не кодом.
   Чтобы добавить кнопку, допиши одну строку:

     { id: 'queueBtn', side: 'right', icon: '⌛', title: 'Очередь' },

   id    — id кнопки в разметке. Если кнопки ещё нет, её создаёт
           тот слой, которому она принадлежит (кнопку ◫ создаёт
           map-button.js, кнопку ✎ — asm-button.js), а этот файл
           только расставляет.
   side  — 'left'  : сразу после выбора модели, в порядке списка,
           'right' : к правому краю, последней в шапке.
   icon  — подпись на кнопке (ставится, если кнопка пустая).
   title — подсказка, показывается долгим нажатием.

   Размеры и форму кнопки берут из topbar.css — здесь их нет.

   ЧТО ИЗМЕНИЛОСЬ В v3

   В список добавлена кнопка ✎ «Редактор ассемблера» (id asmBtn).
   Стоит третьей слева, после библиотеки ☰ и карты ◫:
       ☰ библиотека  ·  ◫ карта  ·  ✎ редактор
   Саму кнопку создаёт asm-button.js; здесь только место в списке,
   иконка и подсказка. Если файл кнопки не подключён, строки в списке
   ничего не ломают: apply() пропускает id, которых нет в разметке.

   ЧТО БЫЛО В v2

   1. Расстановка стала по-настоящему идемпотентной. Раньше apply()
      каждый раз перемещал кнопки, даже если они уже стояли на месте,
      а MutationObserver на это же реагировал и звал apply() снова —
      получался бесконечный цикл перестановок каждые 50 мс.

      Теперь apply() сначала строит целевой порядок и сравнивает его
      с текущим. Совпал — сразу выход, ни одного перемещения, ни одной
      записи в DOM.

   2. Наблюдатель не реагирует на собственные правки: на время работы
      apply() ставит флаг data-tb-busy, и события, вызванные нашими же
      перемещениями, игнорируются.

   3. Если шапку позже пересобрали (заменили элемент .top целиком),
      наблюдатель перевешивается на новый узел — раньше он оставался
      на старом и молчал.

   Повторный вызов apply() безопасен в любом состоянии. */

(function (global) {
  'use strict';

  var TOPBAR = [
    { id: 'shelfOpen', side: 'left',  icon: '☰', title: 'Библиотека программ' },
    { id: 'mapBtn',    side: 'left',  icon: '◫', title: 'Карта программы' },
    { id: 'asmBtn',    side: 'left',  icon: '✎', title: 'Редактор ассемблера' },
    { id: 'themeBtn',  side: 'right', icon: '▤', title: 'Тема и вид' }
  ];

  var observedHost = null;
  var observer = null;

  function bar() {
    return document.querySelector('.top');
  }

  function busy(host, on) {
    if (!host) return;
    if (on) host.setAttribute('data-tb-busy', '1');
    else host.removeAttribute('data-tb-busy');
  }

  /* Целевой порядок: список моделей, левые кнопки по порядку списка,
     всё остальное как было, правые кнопки — в конце. */
  function targetOrder(host, left, right, sel) {
    var ids = {};
    var i;
    for (i = 0; i < TOPBAR.length; i++) ids[TOPBAR[i].id] = true;

    var rest = [];
    var kids = host.children;
    for (i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (el === sel) continue;
      if (ids[el.id]) continue;
      rest.push(el);
    }

    var out = [];
    if (sel) out.push(sel);
    for (i = 0; i < left.length; i++) out.push(left[i]);
    for (i = 0; i < rest.length; i++) out.push(rest[i]);
    for (i = 0; i < right.length; i++) out.push(right[i]);
    return out;
  }

  function sameOrder(host, target) {
    var kids = host.children;
    if (kids.length !== target.length) return false;
    for (var i = 0; i < target.length; i++) {
      if (kids[i] !== target[i]) return false;
    }
    return true;
  }

  function apply() {
    var host = bar();
    if (!host) return;
    if (host.getAttribute('data-tb-busy') === '1') return;

    var i, cfg, el;
    var sel = host.querySelector('select');
    var left = [];
    var right = [];

    for (i = 0; i < TOPBAR.length; i++) {
      cfg = TOPBAR[i];
      el = document.getElementById(cfg.id);
      if (!el) continue;

      if (cfg.icon && !(el.textContent || '').trim()) el.textContent = cfg.icon;
      if (cfg.title) el.title = cfg.title;
      if (el.getAttribute('data-side') !== cfg.side) {
        el.setAttribute('data-side', cfg.side);
      }
      (cfg.side === 'right' ? right : left).push(el);
    }

    if (!left.length && !right.length) return;

    var target = targetOrder(host, left, right, sel);
    if (sameOrder(host, target)) return;   // уже на месте — ничего не трогаем

    busy(host, true);
    try {
      for (i = 0; i < target.length; i++) host.appendChild(target[i]);
    } finally {
      setTimeout(function () { busy(host, false); }, 0);
    }
  }

  function watch() {
    if (!global.MutationObserver) return;
    var host = bar();
    if (!host) return;
    if (host === observedHost && observer) return;

    if (observer) observer.disconnect();
    observedHost = host;
    var pending = false;
    observer = new MutationObserver(function () {
      if (!host.getAttribute || host.getAttribute('data-tb-busy') === '1') return;
      if (pending) return;
      pending = true;
      setTimeout(function () {
        pending = false;
        apply();
        watch();
      }, 50);
    });
    observer.observe(host, { childList: true });
  }

  function run() {
    apply();
    watch();
  }

  run();
  setTimeout(run, 0);
  setTimeout(run, 300);

  global.MKTopbar = {
    version: 3,
    list: TOPBAR,
    apply: run
  };
})(typeof window !== 'undefined' ? window : this);
