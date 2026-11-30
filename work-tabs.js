/* =========================================================
   pmk61ext / work-tabs.js   v1   (01.12.2026)

   ПЕРЕКЛЮЧЕНИЕ НА «ЧИСЛА», КОГДА В «РАБОТЕ» ОТКРЫТА СКРЫТАЯ ВКЛАДКА.

   Зачем это нужно.

   ui.js хранит текущую вкладку в body[data-tab] и запоминает её
   (localStorage pmk61/tab). Если человек работал на вкладке «Код»
   или «Журнал» и переключился в «Работу», то data-tab остаётся
   "code" / "log" — а эти панели в «Работе» скрыты (work-tabs.css).
   В результате полоса вкладок видна, ни одна кнопка не подсвечена,
   и под ней пусто.

   Этот файл ловит такое состояние и нажимает «Числа» — штатным
   кликом по кнопке, чтобы ui.js сам вызвал setTab("num"), перерисовал
   панель, подсветил кнопку и запомнил выбор. Своего API для смены
   вкладки ui.js наружу не отдаёт, поэтому клик — единственный честный
   способ не дублировать его логику.

   Что НЕ делает:
     • не трогает «Учёбу» — там все четыре вкладки на месте;
     • не вмешивается в значения: панели рисует сам ui.js в render(),
       он вызывается и в «Работе», поэтому числа и регистры свежие.

   Защита от зацикливания: fix() срабатывает только когда data-tab
   НЕ равен "num" или "regs". Клик по «Числам» ставит data-tab="num",
   наблюдатель срабатывает снова, видит допустимое значение и молчит.
   ========================================================= */
(function () {
  'use strict';

  var VISIBLE = ['num', 'regs'];

  function fix() {
    if (document.body.dataset.mode !== 'work') return;
    var tab = document.body.dataset.tab;
    if (VISIBLE.indexOf(tab) >= 0) return;
    var btn = document.querySelector('#tabs button[data-tab="num"]');
    if (btn) btn.click();
  }

  function init() {
    /* режим и вкладку ui.js меняет через dataset — следим за обоими */
    if (window.MutationObserver) {
      var obs = new MutationObserver(fix);
      obs.observe(document.body, {
        attributes: true,
        attributeFilter: ['data-mode', 'data-tab']
      });
    }

    /* страховка: клик по «Работа»/«Учёба» обрабатывает ui.js,
       поэтому проверяем на следующем такте */
    var seg = document.getElementById('modeseg');
    if (seg) {
      seg.addEventListener('click', function () {
        setTimeout(fix, 0);
      });
    }

    fix();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.MKWorkTabs = {
    version: 1,
    fix: fix
  };
})();
