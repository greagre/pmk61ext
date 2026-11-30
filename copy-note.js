/* =========================================================
   pmk61ext / copy-note.js  (v2, 30.11.2026)

   КОПИРОВАНИЕ БЕЗ МУСОРА + ПОДСКАЗКА О ТОМ, ЧТО СКОПИРОВАНО

   ЗАПРОС, ИЗ КОТОРОГО ВЫРОСЛА v2

   «Только у листинга нормально копирование. А в остальных вкладках
   копируется не только содержимое окна, в котором код, а целиком
   всё, что есть на этой вкладке. Это, конечно, не очень хорошо».

   ПРИЧИНА

   collapse.js собирает текст панели так: если в панели есть поле
   ввода и оно НЕ пустое — копируется значение поля; если поле
   пустое — берётся innerText всей панели. Во втором случае
   в буфер уезжают название панели, кнопки ⧉ и ⛶, подсказки
   под полем и строка разбора — то есть «всё, что есть на вкладке».

   ЧТО ДЕЛАЕТ v2

   Перехватывает нажатие на кнопку копирования панели РАНЬШЕ
   collapse.js (слушатель на документе в фазе перехвата) и копирует
   СВОЁ, строго определённое:

     asmPanel   «Ассемблер»        → значение поля #asmSrc
     codesPanel «Коды и нажатия»   → значение поля #codesSrc

   Ни заголовка, ни кнопок, ни подсказок — только текст, который
   человек набирал. Хвостовые пробелы и пустые строки в конце срезаются.

   Если поле пустое — в буфер не кладётся ничего, а в строке подсказок
   появляется честное «В поле «Ассемблер» пусто — копировать нечего».
   Раньше в этом случае молча уезжала вся панель, и в чате появлялся
   текст с кнопками и заголовками.

   Панели, которых нет в списке выше, слой не трогает: их по-прежнему
   копирует collapse.js своим способом.

   ЧТО ЕЩЁ ОСТАЛОСЬ ОТ v1

   После копирования в строку подсказок калькулятора пишется, что
   именно ушло в буфер и сколько там строк и знаков:

     Ассемблер: скопировано 12 стр. · 143 зн. Память не тронута.

   Для кнопки ⧉ в шапке листинга по-прежнему пишется статистика
   листинга — сам листинг копирует collapse.js из строк .prow,
   там мусора не было и нет.

   ЧЕГО ФАЙЛ НЕ ДЕЛАЕТ

   Не копирует листинг, не добавляет кнопок, не меняет память
   калькулятора и не трогает оформление панелей.

   ПОДКЛЮЧЕНИЕ

     <script src="copy-note.js?v=2"></script>

   Ставится после collapse.js (кнопки копирования создаёт он).
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 2;

  /* collapse.js успевает выполнить копирование и, если оно не удалось,
     сказать об этом сам. Для листинга ждём, пока он это сделает. */
  var DELAY = 90;

  var NOTE_MS = 2800;

  /* Какая панель что копирует. Панели вне этого списка слой
     не перехватывает — за них отвечает collapse.js. */
  var PANEL_NAME = { asmPanel: 'Ассемблер', codesPanel: 'Коды и нажатия' };
  var PANEL_FIELD = { asmPanel: '#asmSrc', codesPanel: '#codesSrc' };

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

  /* ---------- объём скопированного ---------- */

  function stats(text) {
    if (!text) return '';
    var lines = text.split('\n').length;
    return lines + ' стр. · ' + text.length + ' зн.';
  }

  /* ---------- копирование ---------- */

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    var ok = false;
    try {
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  /* Одна надпись на попытку: либо «скопировано», либо честная ошибка.
     Ветка с промисом нужна потому, что clipboard может отказать
     уже после возврата из функции. */
  function copyWithNote(text, okMsg, badMsg) {
    function good() { say(okMsg); }
    function fallback() {
      if (legacyCopy(text)) say(okMsg);
      else say(badMsg, true);
    }

    if (global.navigator && global.navigator.clipboard &&
        typeof global.navigator.clipboard.writeText === 'function') {
      try {
        global.navigator.clipboard.writeText(text).then(good, fallback);
        return;
      } catch (e) { /* уходим в запасной путь */ }
    }
    fallback();
  }

  /* ---------- что именно копируем ---------- */

  /* Текст поля панели. null — панель не наша, пусть решает collapse.js. */
  function fieldText(panel) {
    if (!panel || !panel.id) return null;
    var sel = PANEL_FIELD[panel.id];
    if (!sel) return null;
    var area = panel.querySelector(sel);
    if (!area) return null;
    return String(area.value == null ? '' : area.value).replace(/\s+$/, '');
  }

  function progText() {
    try {
      if (global.MKFold && typeof global.MKFold.progText === 'function') {
        return String(global.MKFold.progText() || '');
      }
    } catch (e) {}
    return '';
  }

  /* ---------- реакция на нажатие ---------- */

  function onClick(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;

    /* Кнопка копирования у панели. Слушатель в фазе перехвата,
       поэтому collapse.js до кнопки уже не доберётся — иначе он
       успел бы положить в буфер innerText всей панели. */
    var copyBtn = t.closest('.pmk-tool-btn[data-tool="copy"]');
    if (copyBtn) {
      var panel = copyBtn.closest('.pmk-fold') || copyBtn.closest('.asm-panel');
      var text = fieldText(panel);
      if (text === null) return;

      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();

      var name = PANEL_NAME[panel.id] || 'Содержимое';

      if (!text) {
        say('В поле «' + name + '» пусто — копировать нечего.');
        return;
      }

      copyWithNote(
        text,
        name + ': скопировано ' + stats(text) + '. Память не тронута.',
        'Браузер не дал скопировать. Выдели текст в поле и скопируй вручную.'
      );
      return;
    }

    /* Листинг копирует collapse.js из строк .prow — здесь только
       пояснение, что именно ушло в буфер. */
    var progBtn = t.closest('.pmk-prog-copy');
    if (!progBtn) return;

    setTimeout(function () {
      if (hintSaysFailure()) return;
      var s = stats(progText());
      say(s ? 'Листинг скопирован в буфер обмена: ' + s
            : 'Листинг скопирован в буфер обмена.');
    }, DELAY);
  }

  /* ---------- запуск ---------- */

  function boot() {
    injectCss();
    /* true — фаза перехвата: опережаем обработчик самой кнопки. */
    document.addEventListener('click', onClick, true);
  }

  global.MKCopyNote = {
    version: VERSION,
    say: say,
    show: showNote,
    fieldText: function (id) { return fieldText(document.getElementById(id)); },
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
