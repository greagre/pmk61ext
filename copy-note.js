/* =========================================================
   pmk61ext / copy-note.js  (v1, 30.11.2026)

   ПОДСКАЗКА ПОСЛЕ КОПИРОВАНИЯ

   ЗАЧЕМ

   Кнопка ⧉ (два скрещённых квадрата) в шапке листинга программы,
   а также такие же кнопки у «Ассемблера» и «Кодов и нажатий»,
   копируют текст в буфер обмена. Копирует collapse.js, и он же
   сообщает об этом плашкой библиотеки (MKSHELF.toast).

   На телефоне единственным ЗАМЕТНЫМ откликом оказывался системный
   овал Android внизу экрана: чёрный, без внятной надписи, в теме
   калькулятора он не перекрашивается. Выглядело как сбой — и
   пришлось объяснять, что кнопка не разворачивает листинг,
   а копирует его.

   ЧТО ДЕЛАЕТ ЭТОТ ФАЙЛ

   Ловит нажатие на кнопки копирования и через мгновение пишет
   в СТРОКУ ПОДСКАЗОК калькулятора — то место внизу, где обычно
   появляются пояснения вида «Адрес 07 — пустая ячейка»:

     Листинг скопирован в буфер обмена: 11 стр. · 143 зн.

   Если плашки библиотеки на странице нет, дополнительно показывается
   своя плашка в цветах темы, чтобы отклик был в любом случае.

   ЧЕГО ОН НЕ ДЕЛАЕТ

   Не копирует сам, не добавляет кнопок, не меняет поведение
   collapse.js и не трогает память калькулятора — только объясняет,
   что произошло.

   ПОДКЛЮЧЕНИЕ

     <script src="copy-note.js?v=1"></script>

   Ставится после collapse.js (кнопки копирования создаёт он).
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 1;

  /* Небольшая задержка: collapse.js успевает выполнить копирование
     и, если оно не удалось, сказать об этом сам. */
  var DELAY = 90;

  /* Сколько висит своя плашка. */
  var NOTE_MS = 2800;

  var noteEl = null;
  var noteTimer = null;

  function hintEl() {
    return document.getElementById('hint');
  }

  function hint(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return true; } catch (e) {}
    }
    return false;
  }

  /* collapse.js уже сказал «не дал скопировать» — значит своя
     надпись «скопировано» была бы враньём. */
  function hintSaysFailure() {
    var el = hintEl();
    if (!el) return false;
    return /не дал скопировать|нечего копировать/i.test(String(el.textContent || ''));
  }

  function hasShelfToast() {
    return !!(global.MKSHELF && typeof global.MKSHELF.toast === 'function');
  }

  /* ---------- оформление ---------- */

  function injectCss() {
    if (document.getElementById('pmkCopyNoteCss')) return;
    var st = document.createElement('style');
    st.id = 'pmkCopyNoteCss';
    st.textContent = [
      /* Плашка ставится НЕ вплотную к низу: там браузер рисует
         свой системный овал, и они наложились бы друг на друга. */
      '.pmk-note{position:fixed;left:50%;bottom:96px;',
        'transform:translateX(-50%) translateY(10px);z-index:1400;',
        'max-width:calc(100vw - 28px);padding:10px 14px;border-radius:12px;',
        'border:1px solid rgba(127,127,127,.45);background:#f4f1e6;color:#2b2a26;',
        'font:600 13px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
        'box-shadow:0 8px 22px rgba(0,0,0,.22);opacity:0;pointer-events:none;',
        'transition:opacity .16s ease,transform .16s ease;text-align:center}',

      '.pmk-note.on{opacity:1;transform:translateX(-50%) translateY(0)}',
      '.pmk-note.pmk-note--err{background:#fdecea;color:#8a2b22;border-color:#d9a19a}',

      'body[data-theme="dark"] .pmk-note{background:#242a30;color:#e8ecef;border-color:#414a52}',
      'body[data-theme="dark"] .pmk-note.pmk-note--err{background:#3a2320;color:#ffd7d0;border-color:#7d443c}'
    ].join('');
    document.head.appendChild(st);
  }

  function showNote(msg, bad) {
    if (!document.body) return;
    injectCss();

    if (!noteEl || !noteEl.parentNode) {
      noteEl = document.createElement('div');
      noteEl.className = 'pmk-note';
      noteEl.setAttribute('role', 'status');
      document.body.appendChild(noteEl);
    }

    noteEl.textContent = msg;
    noteEl.className = 'pmk-note' + (bad ? ' pmk-note--err' : '');

    /* Перезапуск появления: без этого повторный вызов не мигает. */
    void noteEl.offsetWidth;
    noteEl.classList.add('on');

    if (noteTimer) clearTimeout(noteTimer);
    noteTimer = setTimeout(function () {
      noteTimer = null;
      if (noteEl) noteEl.classList.remove('on');
    }, NOTE_MS);
  }

  /* Подсказка внизу — всегда; своя плашка — только если библиотека
     свою не покажет. */
  function say(msg, bad) {
    var ok = hint(msg);
    if (!hasShelfToast()) showNote(msg, bad);
    else if (!ok) showNote(msg, bad);
  }

  /* ---------- что именно скопировано ---------- */

  function progText() {
    try {
      if (global.MKFold && typeof global.MKFold.progText === 'function') {
        return String(global.MKFold.progText() || '');
      }
    } catch (e) {}
    return '';
  }

  function panelText(id) {
    try {
      if (id && global.MKFold && typeof global.MKFold.panelText === 'function') {
        return String(global.MKFold.panelText(id) || '');
      }
    } catch (e) {}
    return '';
  }

  function stats(text) {
    if (!text) return '';
    var lines = text.split('\n').length;
    return lines + ' стр. · ' + text.length + ' зн.';
  }

  /* ---------- реакция на нажатие ---------- */

  function onClick(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;

    var progBtn = t.closest('.pmk-prog-copy');
    var toolBtn = t.closest('.pmk-tool-btn[data-tool="copy"]');
    if (!progBtn && !toolBtn) return;

    setTimeout(function () {
      if (hintSaysFailure()) return;

      if (progBtn) {
        var s = stats(progText());
        say(s ? 'Листинг скопирован в буфер обмена: ' + s
              : 'Листинг скопирован в буфер обмена.');
        return;
      }

      var panel = toolBtn.closest('.pmk-fold');
      var id = panel ? panel.id : '';
      var s2 = stats(panelText(id));
      say(s2 ? 'Содержимое панели скопировано: ' + s2
             : 'Содержимое панели скопировано в буфер обмена.');
    }, DELAY);
  }

  /* ---------- запуск ---------- */

  function boot() {
    injectCss();
    document.addEventListener('click', onClick, false);
  }

  global.MKCopyNote = {
    version: VERSION,
    say: say,
    show: showNote,
    progStats: function () { return stats(progText()); }
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : this);
