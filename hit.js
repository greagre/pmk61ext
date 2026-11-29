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

   ---------------------------------------------------------------------
   ПРАВКА v2 (30.11.2026) — почему в v1 «эффекта не было»

   Живой экран: кнопки панели ассемблера нажимаются, но отклика не видно.
   Причина не в перехвате — класс .hit ставился. Причина в самом стиле:

     у .asm-row button стоит background: transparent,
     поэтому filter: brightness(.84) затемнял только тонкий текст
     и волосяную рамку; translateY(1px) на глаз не читается;
     box-shadow inset тоже почти невидим на прозрачном фоне.

   В v2 эффект собран из трёх слоёв, и каждый виден на всех трёх темах
   (классика, светлая, тёмная) и на любом фоне кнопки:

     1. background-image: linear-gradient(rgba(0,0,0,.22) …) —
        полупрозрачная подложка ПОВЕРХ имеющегося фона. Работает и там,
        где background: transparent: кнопка заметно темнеет;
     2. box-shadow: inset 0 0 0 2px currentColor —
        кольцо цвета текста. На светлой теме тёмное, на тёмной светлое,
        поэтому контраст есть всегда, без отдельных правил под темы;
     3. transform: scale(.955) — кнопка чуть сжимается, как настоящая
        клавиша. Читается даже боковым зрением.

   Длительность поднята со 160 до 220 мс: 160 мс на быстром тапе
   проскакивают между кадрами и сливаются с обычным миганием экрана.

   Заодно расширен селектор: кроме button/.btn/[role=button] ловятся
   input[type=button], input[type=submit] и summary.
   ========================================================================== */

(function () {
  'use strict';

  if (window.__hitOn) return;
  window.__hitOn = true;

  var HOLD = 220;   // сколько держится вспышка, мс

  /* ---------------------------------------------------------------- стиль */

  var css =
    'button.hit,.btn.hit,[role="button"].hit,' +
    'input[type="button"].hit,input[type="submit"].hit,summary.hit{' +
      'background-image:linear-gradient(rgba(0,0,0,.22),rgba(0,0,0,.22)) !important;' +
      'box-shadow:inset 0 0 0 2px currentColor,' +
        'inset 0 2px 8px rgba(0,0,0,.22) !important;' +
      'transform:scale(.955) !important;' +
      'transition:transform .07s ease-out,background-image .07s,box-shadow .07s !important;' +
    '}' +
    'button.hit:disabled,.btn.hit:disabled{opacity:.6 !important}';

  var st = document.getElementById('hitCss');
  if (!st) {
    st = document.createElement('style');
    st.id = 'hitCss';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  } else {
    st.textContent = css;   // обновили версию — переписать правила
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
    var b = t.closest('button, .btn, [role="button"], ' +
      'input[type="button"], input[type="submit"], summary');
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

  /* Если pointerdown не дошёл (старый браузер, синтетический клик) —
     подсветим по click. Двойной вспышки не будет: класс уже стоит,
     а таймер просто перезапускается. */
  document.addEventListener('click', function (e) {
    var b = pick(e);
    if (b) flash(b);
  }, true);

  /* Клавиатура: пробел и Enter на кнопке в фокусе */
  document.addEventListener('keydown', function (e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    var b = pick(e);
    if (b) flash(b);
  }, true);

  /* ------------------------------------------------------------------ API */
  window.MKHit = { flash: flash, hold: HOLD };

})();
