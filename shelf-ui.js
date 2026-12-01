/* =========================================================
   pmk61ext / shelf-ui.js — v1
   ОДНА КНОПКА ВМЕСТО ДВУХ И ЧЕСТНАЯ ПОДСКАЗКА

   ЧТО БЫЛО.

   В библиотеке (☰) сохранение в файл делали ДВЕ кнопки, и обе —
   одну и ту же функцию exportChecked() из shelf.js:

     • «⇩ В файл» — в ряду инструментов наверху (#shelfExport);
     • «Сохранить отмеченные в JSON» — в липкой полосе внизу
       списка (#shelfExportChecked), которая появлялась под
       перечнем программ.

   Нижняя всегда выглядела полупрозрачной (.45), потому что
   paintCheckedBar() гасит её при нуле отметок:

       btn.disabled = (n === 0);
       btn.style.opacity = (n === 0) ? '.45' : '1';

   Верхняя при нуле отметок не гасилась, но и не сообщала ничего:
   exportChecked() первой строкой делает

       if (!checkedCount) return;

   то есть молча выходит. Отсюда ощущение «нажимаю — ничего
   не происходит»: файла нет, надписи нет, ошибки нет.

   ЧТО ТЕПЕРЬ.

   1. Нижняя кнопка-дубль скрыта стилем по id. Полоса отмеченных
      остаётся — в ней полезный счётчик «Отмечено: N».
   2. Верхняя «⇩ В файл» при нуле отметок больше не молчит:
      показывает подсказку «поставь галочки».
   3. Логика сохранения НЕ меняется: в файл уходят ТОЛЬКО
      отмеченные программы. Никакого «сохранить всё, раз ничего
      не отмечено» — так решено и так оставлено.

   Как перехватывается нажатие. shelf.js вешает свой обработчик
   прямо на кнопку #shelfExport, а функция exportChecked() у него
   локальная — переопределить её снаружи нельзя. Поэтому слушатель
   стоит на document в ФАЗЕ ЗАХВАТА: он срабатывает раньше кнопки.
   Если отметок нет — событие гасится и показывается подсказка.
   Если отметки есть — обработчик молчит и всё идёт штатно, ровно
   один раз (двойного скачивания файла не бывает).

   shelf.js не тронут: правка снимается удалением одной строки
   подключения из index.html.
   ========================================================= */
(function () {
  'use strict';

  var STYLE_ID = 'shelf-ui-style';

  /* ---------- стиль ---------- */
  function style() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent =
      /* нижняя кнопка-дубль убрана, счётчик остаётся */
      '#shelfExportChecked{display:none!important}\n' +
      /* полоса отмеченных: без пустой правой части смотрится ровно */
      '#shelfCheckedBar{padding:8px 4px 2px;}\n';
    (document.head || document.documentElement).appendChild(s);
  }

  /* ---------- сообщения ---------- */
  function say(text, kind, ms) {
    if (window.MKSHELF && typeof window.MKSHELF.toast === 'function') {
      window.MKSHELF.toast(text, kind || 'warn', ms || 6000);
      return true;
    }
    if (window.MKUI && typeof window.MKUI.hint === 'function') {
      window.MKUI.hint(text.replace(/\n/g, ' '));
      return true;
    }
    return false;
  }

  function hintLine(text) {
    if (window.MKUI && typeof window.MKUI.hint === 'function') {
      window.MKUI.hint(text);
    }
  }

  /* ---------- сколько отмечено ----------
     Считаем по библиотеке, а не по внутренней переменной shelf.js:
     checkedIds() отдаёт метки только тех записей, что реально лежат
     в списке, поэтому удалённые отметки не мешают (-1 = не смогли). */
  function countChecked() {
    try {
      if (window.MKSHELF && typeof window.MKSHELF.checkedIds === 'function') {
        return window.MKSHELF.checkedIds().length;
      }
    } catch (e) {
      /* тихо: ниже вернём -1 и не станем мешать штатной работе */
    }
    return -1;
  }

  /* ---------- перехват «⇩ В файл» ---------- */
  function onClick(e) {
    var btn = e.target;
    if (btn && btn.closest) btn = btn.closest('#shelfExport');
    if (!btn) return;

    var n = countChecked();
    if (n !== 0) return;   /* есть отметки или не смогли посчитать — не мешаем */

    /* Отметок нет: штатная функция всё равно молча вышла бы,
       поэтому гасим событие и объясняем, чего не хватает. */
    e.preventDefault();
    e.stopPropagation();

    say('В файл уходят только отмеченные программы.\n' +
        'Поставь галочки слева от нужных и нажми «⇩ В файл» ещё раз.',
        'warn', 7000);
    hintLine('Отметь галочками программы в списке — в файл уйдут только они. ' +
             'Кнопка «⇧ Из файла» рядом служит для загрузки.');
  }

  /* ---------- подпись верхней кнопки ----------
     Список перерисовывается, но кнопка инструментов одна и та же,
     поэтому подпись ставим при старте и после перерисовки списка. */
  function labelExport() {
    var btn = document.getElementById('shelfExport');
    if (!btn) return;
    if (!btn.dataset.shelfUi) {
      btn.dataset.shelfUi = '1';
      btn.title = 'Сохранить в JSON только отмеченные программы';
    }
  }

  function watchList() {
    var list = document.getElementById('shelfList');
    if (!list || typeof MutationObserver !== 'function') return;
    try {
      new MutationObserver(labelExport).observe(list, { childList: true });
    } catch (e) {}
  }

  /* ---------- запуск ---------- */
  function init() {
    style();
    document.addEventListener('click', onClick, true);
    labelExport();
    watchList();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.MKSHELF_UI = {
    version: 1,
    countChecked: countChecked,
    labelExport: labelExport
  };
})();
