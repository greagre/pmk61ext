/* projtag.js v3 — строка проекта внизу лицевой панели калькулятора.

   ЧТО ДЕЛАЕТ (v3: настоящее время вместо прошитой строки)
     вошли в проект   → «pmk61ext · начало 29.11.2026 23:52:07»
     продолжаете работу → время начала не меняется
     ушли со страницы → время ухода пишется в память телефона
     вернулись раньше 10 минут → та же сессия, отметка ухода снимается
     вернулись позже 10 минут → «pmk61ext · начало 00:14:02 ·
                                  прошлый раз 23:52:07–23:58:40»
     двойной тап по строке → отсчёт начинается заново

   ГДЕ ХРАНИТСЯ
     localStorage['pmk61ext/projtag'] = {start: <мс>, end: <мс|null>}
     Ничего никуда не отправляется, всё остаётся на телефоне.

   ПОДКЛЮЧЕНИЕ
     <script src="projtag.js?v=3" id="projtagJs"></script>
     В index.html номер надо поднять с 2 до 3 — иначе браузер может
     отдать старую копию из кэша, и строка останется прежней.

   Что ещё в файле: стили строки (ни layout.css, ни index.html больше
   не трогаем) и вставка div.projtag последним элементом внутрь .calc.
   Клавиатуре, панелям и перерисовкам ui.js не мешает. */
(function () {
  'use strict';

  var VERSION = 3;
  var NAME  = 'pmk61ext';
  var KEY   = 'pmk61ext/projtag';
  var GAP   = 10 * 60 * 1000;   /* 10 минут: в пределах — та же сессия */

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function fmt(ts) {
    var d = new Date(ts);
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() +
           ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function read() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && typeof o.start === 'number') {
        return { start: o.start, end: (typeof o.end === 'number') ? o.end : null };
      }
    } catch (e) {}
    return null;
  }

  function write(o) {
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }

  var prev = null;
  var st = read();
  var now = Date.now();

  if (!st) {
    st = { start: now, end: null };
  } else if (st.end) {
    if (now - st.end > GAP) {
      prev = { start: st.start, end: st.end };
      st = { start: now, end: null };
    } else {
      st.end = null;                  /* вернулись скоро — продолжаем ту же сессию */
    }
  }
  write(st);

  var node = null;
  var taps = 0;
  var tapTimer = null;

  function lineText() {
    var s = ' · начало ' + fmt(st.start);
    if (prev) s += ' · прошлый раз ' + fmt(prev.start) + '–' + fmt(prev.end);
    return s;
  }

  function paint() {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
    var b = document.createElement('b');
    b.textContent = NAME;
    node.appendChild(b);
    node.appendChild(document.createTextNode(lineText()));
    node.title = NAME + lineText() +
      '\nдвойной тап — начать отсчёт заново';
  }

  function reset() {
    prev = null;
    st = { start: Date.now(), end: null };
    write(st);
    paint();
    if (window.MKUI && typeof window.MKUI.hint === 'function') {
      try { window.MKUI.hint('Отсчёт проекта начат заново'); } catch (e) {}
    }
  }

  function markEnd() {
    if (!st.end) {
      st.end = Date.now();
      write(st);
    }
  }

  function mount() {
    var calc = document.querySelector('.calc');
    if (!calc) return false;
    var old = calc.querySelector('.projtag');
    if (old) old.parentNode.removeChild(old);

    node = document.createElement('div');
    node.className = 'projtag';
    node.id = 'projTag';
    calc.appendChild(node);
    paint();

    node.addEventListener('click', function () {
      taps++;
      if (tapTimer) clearTimeout(tapTimer);
      tapTimer = setTimeout(function () { taps = 0; }, 450);
      if (taps >= 2) { taps = 0; reset(); }
    });

    return true;
  }

  function styles() {
    if (document.getElementById('pmk-projtag-style')) return;
    var el = document.createElement('style');
    el.id = 'pmk-projtag-style';
    el.textContent =
      '.projtag{margin:10px 0 4px;text-align:center;' +
      'font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;' +
      'letter-spacing:.03em;opacity:.85;' +
      'user-select:text;-webkit-user-select:text;cursor:pointer}' +
      '.projtag b{font-weight:600;opacity:1}';
    document.head.appendChild(el);
  }

  /* Конец работы: на Android срабатывает хотя бы одно из трёх событий. */
  window.addEventListener('pagehide', markEnd);
  window.addEventListener('beforeunload', markEnd);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') markEnd();
  });

  function auto() {
    if (mount()) return;
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (mount() || tries > 40) clearInterval(t);
    }, 100);
  }

  window.MKProjTag = {
    version: VERSION,
    start: function () { return st.start; },
    end: function () { return st.end; },
    text: function () { return NAME + lineText(); },
    reset: reset
  };

  styles();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', auto);
  } else {
    auto();
  }
})();
