/* ==========================================================================
   hit.js — ВСПЫШКА НАЖАТИЯ ДЛЯ ЛЮБОЙ КНОПКИ

   Зачем отдельный файл:
   кнопки в панелях (Собрать и загрузить, Проверить сборку, Пример,
   Очистить текст и т. п.) создаются разными модулями — asm-editor.js,
   codes-panel.js, shelf.js. Вешать обработчик в каждом из них дорого
   и хрупко: новый модуль забудут подключить.

   Здесь один делегированный слушатель на document в фазе перехвата.
   Он ловит pointerdown раньше самих кнопок и срабатывает для любого
   button, .btn и [role="button"] — в том числе для тех, что появятся
   на странице через секунду.

   Только визуальный отклик: логику кнопок файл не трогает,
   preventDefault не вызывает, клик проходит как обычно.

   Стиль внедряется этим же файлом, отдельный CSS и правка разметки
   не нужны — достаточно одного тега script.
   ========================================================================== */

(function () {
  'use strict';

  if (window.__hitOn) return;
  window.__hitOn = true;

  var HOLD = 160;   // сколько держится вспышка, мс

  /* ---------------------------------------------------------------- стиль */

  var css =
    'button.hit,.btn.hit,[role="button"].hit{' +
      'transform:translateY(1px) !important;' +
      'filter:brightness(.84) !important;' +
      'box-shadow:inset 0 2px 6px rgba(0,0,0,.25) !important;' +
      'transition:filter .06s,transform .06s !important;' +
    '}' +
    'button.hit:disabled,.btn.hit:disabled{opacity:.6}';

  var st = document.getElementById('hitCss');
  if (!st) {
    st = document.createElement('style');
    st.id = 'hitCss';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  /* -------------------------------------------------------------- вспышка */

  function flash(node) {
    if (!node || !node.classList) return;
    node.classList.add('hit');
    if (node._hitT) clearTimeout(node._hitT);
    node._hitT = setTimeout(function () {
      node.classList.remove('hit');
      node._hitT = null;
    }, HOLD);
  }

  function pick(e) {
    var t = e.target;
    if (!t || !t.closest) return null;
    var b = t.closest('button, .btn, [role="button"]');
    if (!b) return null;
    if (b.disabled) return null;
    return b;
  }

  /* Перехват: подсветка появляется до того, как кнопка обработает клик.
     Если обработчик пересоберёт разметку (как renderKeys в ui.js),
     вспышка уже была видна. */
  document.addEventListener('pointerdown', function (e) {
    var b = pick(e);
    if (b) flash(b);
  }, true);

  /* Клавиатура и старые браузеры без pointer-событий */
  document.addEventListener('keydown', function (e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    var b = pick(e);
    if (b) flash(b);
  }, true);

  document.addEventListener('mousedown', function (e) {
    if (window.PointerEvent) return;   // pointerdown уже сработал
    var b = pick(e);
    if (b) flash(b);
  }, true);

  /* ------------------------------------------------------------------ API */
  window.MKHit = { flash: flash, hold: HOLD };

})();
