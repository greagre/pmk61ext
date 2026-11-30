/* =========================================================
   pmk61ext / asm-tab-examples.js  (v2, 01.12.2026)

   ПРИМЕРЫ В СПИСКЕ ВКЛАДКИ «РЕДАКТОР»

   В панели «Ассемблер: текст → память» список — это семь учебных
   примеров (факториал, номер страницы, следующий адрес, банки,
   межбанк, страницы 1 и 2). Они зашиты в asm-editor.js и лежат
   в MKAsmEditor.examples.

   Список вкладки «Редактор» (fillLibrary в asm-tab.js) читает только
   общее хранилище pmk61/library — то есть программы, которые человек
   сохранил сам. Отсюда расхождение: в ассемблере 7 пунктов, а в
   редакторе 3. Это не поломка и не потеря данных: списки просто
   собирались из разных источников.

   Этот файл добавляет в список редактора вторую группу — «Примеры»,
   взятую из ТОГО ЖЕ массива MKAsmEditor.examples. Не копия: если
   пример поправят в asm-editor.js, он сразу изменится и здесь.

   КАК ВЫГЛЯДИТ СПИСОК

     [Примеры]    7 пунктов, как в панели ассемблера
     — свой текст —
     [Хранилище]  сохранённые программы

   ЧТО БЫЛО СЛОМАНО В v1 (исправлено в v2)

   В v1 группа вставлялась один раз при загрузке страницы и при вызове
   MKAsmTab.fillLibrary. Но fillLibrary в asm-tab.js вызывается ещё
   и по событию focus самого списка, и из show(). Внутренние вызовы
   идут через локальную функцию, а не через window.MKAsmTab, поэтому
   обёртка на них не действовала: fillLibrary делал innerHTML = ''
   и стирал группу. То есть человек открывал список — и примеров там
   уже не было.

   В v2 группа восстанавливается СРАЗУ после любой перерисовки:

     • MutationObserver на самом select следит за childList: любая
       замена содержимого — сигнал поставить группу заново;
     • focusin и pointerdown на документе (в фазе захвата) добавляют
       группу ДО того, как человек увидит открытый список;
     • ensure() каждую проверку начинается с вопроса «группа уже есть?»
       — если есть, ничего не трогает. Это же защищает от зацикливания:
       наша вставка сама вызывает observer, но вторая проверка уже
       видит группу и молчит.

   ПОЧЕМУ change ЛОВИТСЯ В ФАЗЕ ЗАХВАТА

   У самого select в asm-tab.js есть обработчик change, который ищет
   выбранный id в библиотеке. Для значения «ex:fact» он ничего не
   найдёт и сказал бы «запись не нашлась». Захват на document
   срабатывает раньше и останавливает распространение, так что
   обработчик библиотеки пример не видит.

   ЧТО НЕ МЕНЯЕТСЯ

   Текст примера попадает ТОЛЬКО в поле редактора. Память калькулятора
   не трогается: дальше обычный порядок — «→ в ассемблер», потом
   «Собрать и загрузить» на вкладке «Код».
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 2;
  var MARK = 'ex:';
  var GROUP = 'Примеры';

  var obs = null;
  var watched = null;

  function examples() {
    var ed = global.MKAsmEditor;
    if (ed && Array.isArray(ed.examples) && ed.examples.length) return ed.examples;
    if (ed && Array.isArray(ed.EXAMPLES)) return ed.EXAMPLES;
    return [];
  }

  function picker() {
    return document.querySelector('#tabEditor select.mk-ed-sel');
  }

  function lines(t) {
    return String(t || '').split(/\r?\n/).filter(function (s) { return s.trim(); }).length;
  }

  function say(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) { /* ниже */ }
    }
  }

  function findEx(id) {
    var list = examples();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) return list[i];
    }
    return null;
  }

  /* Группа примеров ставится первой — перед «— свой текст —»,
     как в панели ассемблера примеры стоят выше пустого пункта.
     Если группа уже на месте, ничего не делаем: эта проверка
     и защищает от бесконечной перерисовки. */
  function ensure() {
    var p = picker();
    if (!p) return false;
    if (p.querySelector('optgroup[data-mk-ex]')) return true;

    var list = examples();
    if (!list.length) return false;

    var g = document.createElement('optgroup');
    g.label = GROUP;
    g.setAttribute('data-mk-ex', '1');

    for (var i = 0; i < list.length; i++) {
      var ex = list[i] || {};
      if (!ex.id) continue;
      var op = document.createElement('option');
      op.value = MARK + ex.id;
      op.textContent = (ex.name || 'пример') + ' · ' + lines(ex.src) + ' стр.';
      if (ex.expect) op.title = 'Ожидается: ' + ex.expect;
      g.appendChild(op);
    }

    if (!g.children.length) return false;

    p.insertBefore(g, p.firstChild);
    return true;
  }

  /* Слежка за содержимым списка: fillLibrary стирает его через
     innerHTML = '', и группа исчезает. Ловим это и сразу возвращаем. */
  function watch() {
    var p = picker();
    if (!p) return false;
    if (watched === p && obs) return true;

    if (obs) { try { obs.disconnect(); } catch (e) {} obs = null; }

    if (typeof global.MutationObserver === 'function') {
      obs = new global.MutationObserver(function () { ensure(); });
      try { obs.observe(p, { childList: true }); } catch (e) { obs = null; }
    }

    watched = p;
    return true;
  }

  function put(ex) {
    var t = global.MKAsmTab;
    if (!t) return false;
    if (typeof t.setText === 'function') {
      if (!t.setText(ex.src)) { say('Редактор не загрузился — обнови страницу.'); return false; }
    }
    if (typeof t.setEdit === 'function') t.setEdit(false);
    say('Пример «' + (ex.name || 'без имени') + '» в редакторе: ' + lines(ex.src) +
        ' строк. Дальше «→ в ассемблер». Память калькулятора не тронута.');
    return true;
  }

  /* change в фазе захвата: обработчик библиотеки в asm-tab.js
     до значения «ex:…» уже не дойдёт. */
  function onChange(e) {
    var t = e.target;
    if (!t || t.tagName !== 'SELECT' || !t.classList) return;
    if (!t.classList.contains('mk-ed-sel')) return;

    var v = String(t.value || '');
    if (v.indexOf(MARK) !== 0) return;

    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    if (e.preventDefault) e.preventDefault();

    var ex = findEx(v.slice(MARK.length));
    if (!ex) { say('Такого примера не нашлось — обнови страницу.'); return; }

    var cur = '';
    try {
      cur = (global.MKAsmTab && typeof global.MKAsmTab.getText === 'function')
        ? String(global.MKAsmTab.getText() || '') : '';
    } catch (err) { cur = ''; }

    if (!cur.replace(/\s+/g, '') || cur === ex.src) { put(ex); return; }

    var ask = global.MKAsmTab && global.MKAsmTab.ask;
    if (typeof ask !== 'function') { put(ex); return; }

    ask({
      title: 'Заменить текст в редакторе?',
      text: 'В редакторе сейчас: ' + lines(cur) + ' строк.\n' +
            'В примере «' + (ex.name || 'без имени') + '»: ' + lines(ex.src) + ' строк.\n' +
            'Память калькулятора не меняется.',
      buttons: [
        { text: 'Отмена', value: false },
        { text: 'Загрузить', value: true, primary: true }
      ]
    }).then(function (ok) {
      if (!ok) { say('Загрузка отменена — текст редактора оставлен как был.'); return; }
      put(ex);
    });
  }

  /* Перед открытием списка: focus/тап успевают перерисовать содержимое,
     поэтому группу ставим следом, нулевым таймером — после обработчика
     focus, но до того, как список покажется человеку. */
  function onTouch(e) {
    var t = e.target;
    if (!t || t.tagName !== 'SELECT' || !t.classList) return;
    if (!t.classList.contains('mk-ed-sel')) return;
    global.setTimeout(function () { watch(); ensure(); }, 0);
  }

  /* Вкладку могли открыть раньше, чем загрузился этот файл,
     поэтому список дозаполняется и по клику на вкладку, и таймером. */
  function auto() {
    ensure();
    watch();

    document.addEventListener('change', onChange, true);
    document.addEventListener('focusin', onTouch, true);
    document.addEventListener('pointerdown', onTouch, true);

    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('#tabs button[data-tab="editor"]') : null;
      if (b) global.setTimeout(function () { watch(); ensure(); }, 300);
    }, true);

    var tries = 0;
    var t = global.setInterval(function () {
      var p = picker();
      if (p) {
        watch();
        ensure();
        if (p.querySelector('optgroup[data-mk-ex]')) { clearInterval(t); return; }
      }
      if (++tries > 60) clearInterval(t);
    }, 400);
  }

  global.MKAsmTabExamples = {
    version: VERSION,
    ensure: ensure,
    enrich: ensure,
    watch: watch,
    examples: examples,
    find: findEx
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
    else auto();
  }
})(typeof window !== 'undefined' ? window : this);
