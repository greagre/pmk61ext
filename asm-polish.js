/* =========================================================
   pmk61ext / asm-polish.js  (v1, 30.11.2026)

   ЕДИНОЕ ОФОРМЛЕНИЕ КНОПОК ВКЛАДКИ «РЕДАКТОР»
   И ВСПЫШКА НАЖАТИЯ, КАК В ОСТАЛЬНЫХ ВКЛАДКАХ

   Зачем отдельный файл:
   вкладка «Редактор» — это iframe со страницей asm-page.html, у неё
   свои стили и свой документ. hit.js работает только в документе
   калькулятора и до кнопок внутри рамки не достаёт: поэтому в редакторе
   и не было вспышки нажатия, а кнопки жили каждый по своему размеру.

   Что делает этот файл:

     1. ОФОРМЛЕНИЕ ВНУТРИ РАМКИ. Высота, радиус и шрифт приводятся
        к одному виду: шапка страницы (Вставить, Правка текста),
        нижние кнопки (Скопировать программу, Очистить),
        клавиши МК-61, вкладки слоёв, стрелки, кнопки окна подтверждения.

     2. ОФОРМЛЕНИЕ КНОПОК ШАПКИ ВКЛАДКИ в самом калькуляторе
        (→ в ассемблер, ← из ассемблера, ⛶) — тот же размер и радиус.

     3. ВСПЫШКА НАЖАТИЯ по тому же рецепту, что в hit.js: тёмная
        подложка поверх фона, кольцо цвета текста и сжатие до .955.
        Один делегированный слушатель — новые кнопки ловятся сами.

   Вспышка чисто визуальная: preventDefault не вызывается, логика
   кнопок не меняется, клик проходит как обычно.

   ПОДКЛЮЧЕНИЕ (index.html), после hit.js:

     <script src="asm-polish.js?v=1"></script>
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 1;
  var FRAME_ID = 'asmTabFrame';
  var HOLD = 220;

  /* ---------- оформление кнопок шапки вкладки (в калькуляторе) ---------- */

  function parentCss() {
    if (document.getElementById('mkAsmPolishCss')) return;

    var st = document.createElement('style');
    st.id = 'mkAsmPolishCss';
    st.textContent = [
      '.mk-ed-tools button{',
        'height:40px;padding:0 12px;border-radius:10px;box-sizing:border-box;',
        'font:600 13px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
        'display:inline-flex;align-items:center;justify-content:center;',
        'border:1px solid var(--line);background:var(--panel);color:var(--text);',
        'cursor:pointer;-webkit-tap-highlight-color:transparent}',

      '.mk-ed-tools button:active{transform:translateY(1px)}',

      '.mk-ed-tools button.hit{',
        'background-image:linear-gradient(rgba(0,0,0,.22),rgba(0,0,0,.22))!important;',
        'box-shadow:inset 0 0 0 2px currentColor,inset 0 2px 8px rgba(0,0,0,.22)!important;',
        'transform:scale(.955)!important;',
        'transition:transform .07s ease-out,background-image .07s,box-shadow .07s!important}',

      '@media (max-width:420px){.mk-ed-tools button{height:36px;font-size:12.5px;padding:0 10px}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- оформление внутри рамки редактора ---------- */

  var frameCss = [
    /* кнопки шапки страницы: Вставить · Правка текста */
    '.hd button{height:40px;padding:0 14px;border-radius:10px;box-sizing:border-box;',
      'font:600 13px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
      'display:inline-flex;align-items:center;justify-content:center}',

    /* нижние кнопки: Скопировать программу · Очистить */
    '.acts button{height:42px;padding:0 12px;border-radius:10px;box-sizing:border-box;',
      'font:600 13px/1.15 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
      'display:inline-flex;align-items:center;justify-content:center;text-align:center}',

    /* клавиши МК-61 — одна высота и один радиус */
    '.k61-key{height:40px;padding:0 2px;border-radius:9px;',
      'display:flex;align-items:center;justify-content:center}',
    '.k61-row{gap:6px;margin-bottom:6px}',
    '.k61-common{gap:6px;margin-top:8px}',
    '.k61-common .k61-key{height:44px;font-size:13px}',

    /* вкладки слоёв и стрелки — одной высоты */
    '.k61-tab{height:32px;padding:0 9px;border-radius:8px;font-size:12px;',
      'display:inline-flex;align-items:center;box-sizing:border-box}',
    '.k61-move{height:32px;min-width:32px;width:32px;padding:0;border-radius:8px;',
      'font-size:12px;line-height:32px;display:inline-flex;align-items:center;',
      'justify-content:center;box-sizing:border-box}',

    /* окно подтверждения */
    '.dlg-b button{height:44px;border-radius:11px}',

    /* вспышка нажатия — тот же рецепт, что в hit.js */
    'button.hit,.k61-key.hit,.k61-tab.hit,.k61-move.hit{',
      'background-image:linear-gradient(rgba(0,0,0,.22),rgba(0,0,0,.22))!important;',
      'box-shadow:inset 0 0 0 2px currentColor,inset 0 2px 8px rgba(0,0,0,.22)!important;',
      'transform:scale(.955)!important;',
      'transition:transform .07s ease-out,background-image .07s,box-shadow .07s!important}'
  ].join('');

  /* ---------- вспышка ---------- */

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
    var b = t.closest('button, .k61-key, .k61-tab, .k61-move, summary');
    if (!b) return null;
    if (b.disabled) return null;
    return b;
  }

  /* ---------- внедрение в документ рамки ---------- */

  function doc() {
    var fr = document.getElementById(FRAME_ID);
    if (!fr) return null;
    try { return fr.contentDocument || null; } catch (e) { return null; }
  }

  function polish(d) {
    if (!d || !d.head) return false;

    if (!d.getElementById('mkAsmPolishFrame')) {
      var st = d.createElement('style');
      st.id = 'mkAsmPolishFrame';
      st.textContent = frameCss;
      d.head.appendChild(st);
    }

    if (!d.documentElement.getAttribute('data-mk-polish')) {
      d.documentElement.setAttribute('data-mk-polish', '1');

      var on = function (e) {
        var b = pick(e);
        if (b) flash(b);
      };

      d.addEventListener('pointerdown', on, true);
      d.addEventListener('click', on, true);
      d.addEventListener('keydown', function (e) {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        var b = pick(e);
        if (b) flash(b);
      }, true);
    }

    return true;
  }

  function tick() {
    var d = doc();
    if (d) polish(d);
    return !!d;
  }

  /* ---------- запуск ---------- */

  function boot() {
    parentCss();

    var fr = document.getElementById(FRAME_ID);
    if (fr) {
      fr.addEventListener('load', function () {
        setTimeout(tick, 30);
        setTimeout(tick, 300);
      });
    }

    /* рамка могла не успеть появиться: вкладка создаётся asm-tab.js
       и пересоздаётся при перезагрузке страницы внутри */
    var n = 0;
    var t = setInterval(function () {
      tick();
      if (++n > 80) clearInterval(t);
    }, 250);

    /* вспышка у кнопок шапки самой вкладки */
    document.addEventListener('pointerdown', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.mk-ed-tools button') : null;
      if (b) flash(b);
    }, true);

    global.MKAsmPolish = {
      version: VERSION,
      polish: tick,
      flash: flash
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : this);
