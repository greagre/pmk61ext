/* =========================================================
   pmk61ext / asm-clean.js  (v1, 30.11.2026)

   УБОРКА ВКЛАДКИ «РЕДАКТОР» ДО ОДНОЙ ШАПКИ

   Пользователь показал скриншот: у свёрнутой вкладки под шапкой
   всё ещё висели посторонние надписи и кнопки, а у свёрнутой панели
   «Коды и нажатия» — только название и две иконки.

   Две причины, обе здесь:

     1. ПОДСКАЗКА КАЛЬКУЛЯТОРА. asm-tab.js при открытии вкладки пишет
        в #hint длинный текст «Редактор: «→ в ассемблер» кладёт текст
        в панель…». Подсказка лежит ВНЕ сворачиваемого тела, поэтому
        видна и в свёрнутом виде. Гасим её, как только она появилась.

     2. КНОПКИ ВНУТРИ РАМКИ. Страница asm-page.html рисует свою шапку
        («Вставить», «Правка текста», ⛶) и блок .acts («Собрать»,
        «Оформить», «Скопировать программу», «Сохранить в библиотеку»,
        «Выгрузить JSON», «Очистить»). Внутри вкладки все действия
        живут в нижнем ряду шапки вкладки, поэтому эти кнопки скрываем
        жёстко, ещё раз и независимо от tidy() в asm-tab.js: если
        страница пришла из кэша старой версией, tidy не срабатывал,
        и кнопки оставались на экране.

   ЗАОДНО: кнопки клавиатуры внутри рамки приводятся к одному размеру
   (высота 36, радиус 9, шрифт 12/600) — как кнопки в остальных вкладках.

   ПОДКЛЮЧЕНИЕ (index.html): сразу после asm-tab.js

     <script src="asm-tab.js?v=11"></script>
     <script src="asm-clean.js?v=1"></script>

   Ничего не удаляет и не меняет в самой странице редактора: только
   прячет лишнее и добавляет оформление.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 1;
  var FRAME_ID = 'asmTabFrame';

  function frame() { return document.getElementById(FRAME_ID); }

  function doc() {
    var f = frame();
    if (!f) return null;
    try { return f.contentDocument || null; } catch (e) { return null; }
  }

  /* ---------- уборка внутри рамки ---------- */

  function tidyDeep() {
    var d = doc();
    if (!d || !d.head || !d.body) return false;
    if (d.documentElement.getAttribute('data-mk-clean') === '1') return true;
    d.documentElement.setAttribute('data-mk-clean', '1');

    var st = d.createElement('style');
    st.textContent = [
      /* шапка страницы и блок кнопок — не нужны: действия в шапке вкладки */
      '.hd{display:none!important}',
      '.acts{display:none!important}',
      '#out{display:none!important}',
      '.lib{display:none!important}',

      /* справка и раскрывашка «Как набирать» в свёрнутом виде не нужны */
      '.hint{display:none!important}',
      '.mk-help{display:none!important}',

      /* поле и отступы */
      'body{padding:6px!important}',
      '.field{height:clamp(150px,38dvh,420px)!important}',
      '.posinfo{margin:2px 0 0!important}',

      /* клавиатура: один размер кнопок, как в остальных вкладках */
      '#kb button{height:36px;border-radius:9px;font-size:12px;',
        'font-weight:600;padding:0 6px}',
      '#kb .k61-tab{height:30px;font-size:11.5px}',
      '#kb .k61-move{height:30px;width:30px;min-width:30px;line-height:28px}',
      '#kb .k61-common .k61-key{height:40px;font-size:12.5px}',
      '#kb .k61-key{padding:0 4px}',
      '#kb .k61-prev{min-height:32px;font-size:12px}',
      '#kb .k61-back{height:34px;font-size:12.5px}'
    ].join('');
    d.head.appendChild(st);

    return true;
  }

  /* ---------- подсказка калькулятора под вкладкой ---------- */

  function quietHint() {
    var h = document.getElementById('hint');
    if (!h) return;
    var t = h.textContent || '';
    if (/Редактор:/.test(t) || /кладёт текст в панель/.test(t)) {
      h.textContent = '';
    }
  }

  function watchHint() {
    var h = document.getElementById('hint');
    if (!h || h.getAttribute('data-mk-quiet') === '1') return;
    h.setAttribute('data-mk-quiet', '1');

    quietHint();

    try {
      var ob = new MutationObserver(quietHint);
      ob.observe(h, { childList: true, characterData: true, subtree: true });
    } catch (e) { /* без наблюдателя останутся разовые вызовы ниже */ }
  }

  /* ---------- после открытия вкладки ---------- */

  function onShown() {
    tidyDeep();
    quietHint();
    setTimeout(tidyDeep, 120);
    setTimeout(tidyDeep, 500);
    setTimeout(quietHint, 60);
    setTimeout(quietHint, 300);
  }

  document.addEventListener('click', function (e) {
    var b = (e.target && e.target.closest)
      ? e.target.closest('#tabs button[data-tab="editor"]')
      : null;
    if (!b) return;
    setTimeout(onShown, 0);
    setTimeout(onShown, 350);
  }, true);

  function boot() {
    watchHint();
    tidyDeep();

    var f = frame();
    if (f) {
      f.addEventListener('load', function () {
        setTimeout(tidyDeep, 120);
        setTimeout(tidyDeep, 450);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  global.MKAsmClean = {
    version: VERSION,
    tidy: tidyDeep,
    quietHint: quietHint,
    doc: doc
  };
})(typeof window !== 'undefined' ? window : this);
