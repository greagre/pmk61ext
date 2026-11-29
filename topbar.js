/* topbar.js — верхняя панель калькулятора pmk61ext.

   Кнопки шапки описываются списком TOPBAR, а не кодом.
   Чтобы добавить кнопку, допиши одну строку:

     { id: 'queueBtn', side: 'right', icon: '⌛', title: 'Очередь' },

   id    — id кнопки в разметке. Если кнопки ещё нет, её создаёт
           тот слой, которому она принадлежит (например, кнопку ◫
           создаёт map-button.js), а этот файл только расставляет.
   side  — 'left'  : сразу после выбора модели, в порядке списка,
           'right' : к правому краю, последней в шапке.
   icon  — подпись на кнопке (ставится, если кнопка пустая).
   title — подсказка, показывается долгим нажатием.

   Размеры и форму кнопки берут из topbar.css — здесь их нет.
   Повторный вызов safe: расстановка идемпотентна. */

(function () {
  'use strict';

  var TOPBAR = [
    { id: 'shelfOpen', side: 'left',  icon: '☰', title: 'Библиотека программ' },
    { id: 'mapBtn',    side: 'left',  icon: '◫', title: 'Карта программы' },
    { id: 'themeBtn',  side: 'right', icon: '▤', title: 'Тема и вид' }
  ];

  function bar() {
    return document.querySelector('.top');
  }

  function apply() {
    var host = bar();
    if (!host) return;

    var sel = host.querySelector('select');
    var left = [];
    var right = [];

    for (var i = 0; i < TOPBAR.length; i++) {
      var cfg = TOPBAR[i];
      var btn = document.getElementById(cfg.id);
      if (!btn) continue;

      if (cfg.icon && !(btn.textContent || '').trim()) btn.textContent = cfg.icon;
      if (cfg.title) btn.title = cfg.title;
      btn.setAttribute('data-side', cfg.side);
      (cfg.side === 'right' ? right : left).push(btn);
    }

    // слева — вплотную к выбору модели, в порядке списка
    var anchor = sel || host.firstElementChild;
    if (anchor) {
      for (var j = 0; j < left.length; j++) {
        anchor.insertAdjacentElement('afterend', left[j]);
        anchor = left[j];
      }
    }

    // справа — в конец шапки, последняя упирается в правый край
    for (var k = 0; k < right.length; k++) {
      host.appendChild(right[k]);
    }
  }

  apply();

  // кнопку ◫ создаёт map-button.js — он мог ещё не успеть
  setTimeout(apply, 0);
  setTimeout(apply, 300);

  // и на случай, если какой-то слой пересобрал шапку позже
  if (window.MutationObserver) {
    var host = bar();
    if (host) {
      var pending = false;
      var mo = new MutationObserver(function () {
        if (pending) return;
        pending = true;
        setTimeout(function () { pending = false; apply(); }, 50);
      });
      mo.observe(host, { childList: true });
    }
  }
})();
