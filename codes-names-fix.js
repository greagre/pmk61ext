/* =========================================================
   pmk61 / codes-names-fix.js  (v3, 30.11.2026)

   СЛОЙ ИСПРАВЛЕНИЙ. Здесь три независимых исправления, все сделаны
   слоем поверх готовых модулей, а не правкой внутри них: файлы панелей
   большие (codes-panel.js — 28 тысяч знаков, asm-editor.js — 38 тысяч),
   запись идёт целиком, и правка внутри рискует потерять соседний код.

     ИСПРАВЛЕНИЕ 1. ИМЕНА КОМАНД БЕЗ СТРЕЛКИ (v1, 27.11.2026)
     ИСПРАВЛЕНИЕ 2. ВЫБОР ПРИМЕРА СРАЗУ ВСТАВЛЯЕТ ТЕКСТ (v2, 30.11.2026)
     ИСПРАВЛЕНИЕ 3. ПУНКТ «— СВОЙ ТЕКСТ —» ОЧИЩАЕТ ПОЛЕ (v3, 30.11.2026)


   ============ ИСПРАВЛЕНИЕ 1 =============================

   ЧТО БЫЛО СЛОМАНО

   В codes-panel.js функция normalizeName приводит латинские буквы
   к русским, «->» к «→», убирает пробелы и точки — но саму стрелку
   «→» оставляет. Поэтому:

     normalizeName('П→X2')  →  'п→х2'
     normalizeName('Пх 2')  →  'пх2'      ← не совпало

   Проверка 1 в codes-keys-test.html из-за этого красная. Хуже того,
   в самом калькуляторе разбор нажатий не узнавал запись «Пх2»:
   человек пишет так же часто, как «П→X2», а панель отвечала
   «не знаю команду».

   ЧТО ДЕЛАЕТ СЛОЙ

     1. Подменяет наружную MKCodePanel.normalizeName на версию,
        которая сначала выбрасывает стрелку, а потом нормализует.
     2. Дополняет внутреннюю таблицу «имя → код» вариантами БЕЗ
        стрелки, чтобы её видел и внутренний разбор parseKeys
        (он пользуется своей, замкнутой копией функции).

   Обратная таблица строится из MKCore.cmdName — один источник
   истины с листингом и подсказками. Кэш nameIndex() возвращает
   сам объект, поэтому дописывание ключей в него видно всем.

   ГДЕ СТОИТ В index.html

   Сразу после codes-panel.js. Раньше нельзя: MKCodePanel ещё
   не создан. Позже можно, но тогда до подключения панель успела бы
   ответить на первое нажатие старым разбором.
   ========================================================= */
(function (global) {
  'use strict';

  var P = global.MKCodePanel;
  if (!P || typeof P.normalizeName !== 'function') return;
  if (P.__namesFix) return;              /* второй раз не оборачиваем */
  P.__namesFix = true;

  var oldNorm = P.normalizeName;

  /* Стрелка выбрасывается ДО нормализации: «П→X2» и «Пх2» дают
     один и тот же ключ. Порядок «П→X» и «X→П» при этом сохраняется:
     «пх2» и «хп2» — разные команды. */
  function norm(s) {
    return oldNorm(String(s == null ? '' : s).replace(/[\u2192\u21D2]/g, ''));
  }

  P.normalizeName = norm;

  /* Перестроить таблицу имён и добавить варианты без стрелки.
     Внутренний parseKeys пользуется прежней (замкнутой) функцией,
     поэтому ключи должны быть в таблице в обоих видах. */
  try {
    P.resetNames();
    var map = P.nameIndex();
    var MK = global.MKCore;
    if (MK && typeof MK.cmdName === 'function' && map) {
      for (var c = 0; c < 256; c++) {
        var nm = null;
        try { nm = MK.cmdName(c); } catch (e) { nm = null; }
        if (!nm) continue;
        var k = norm(nm);
        if (k && map[k] === undefined) map[k] = c;
      }
    }
  } catch (e) { /* таблица не построилась — панель продолжит работать как раньше */ }

  global.MKCodesNamesFix = { version: 1, normalizeName: norm };
})(typeof window !== 'undefined' ? window : this);


/* =========================================================
   ИСПРАВЛЕНИЯ 2 И 3 — СТРОКА ВЫБОРА ПРИМЕРА В РЕДАКТОРЕ

   ЧТО БЫЛО НЕ ТАК (2)

   Наблюдение с живого экрана: «выбираю какую-то программу из списка,
   а в панели она не отображается».

   В asm-editor.js на список примеров повешен ровно один обработчик:

       picker.addEventListener('change', updateExpect);

   То есть при выборе из списка обновляется ТОЛЬКО строка «Ожидается: …»,
   а текст в поле остаётся прежним. Вставка текста живёт исключительно
   на кнопке «Пример» (функция insertExample). Отсюда и ощущение
   поломки: выбрал программу — в поле ничего не появилось.

   ЧТО БЫЛО НЕ ТАК (3)

   Пункт «— свой текст —» в v2 ничего не делал. Наблюдение с экрана:
   выбираешь «свой текст», а в поле остаётся программа от прошлого
   выбора — то есть надпись в списке перестаёт соответствовать тому,
   что в поле.

   ЧТО ДЕЛАЕТ СЛОЙ

   1. Выбран настоящий пример — зовёт MKAsmEditor.insertExample(),
      ту самую штатную функцию, которую вызывает кнопка «Пример».
      Никакой второй вставки не пишется: используется готовый код
      редактора, поэтому текст, пересборка, строка «Занято N из …»
      и «Ожидается» ведут себя так же, как при нажатии кнопки.

   2. Выбран пункт «— свой текст —» — поле очищается, счётчик
      пересчитывается, курсор ставится в начало. Прежний текст
      при этом НЕ теряется: он кладётся в localStorage['pmk61/asm_prev'],
      вернуть можно из консоли — MKAsmPick.restore().

   ПАМЯТЬ КАЛЬКУЛЯТОРА НЕ МЕНЯЕТСЯ

   insertExample с v10 не грузит программу в память: он вставляет
   текст и собирает его только для проверки, а очистка поля и подавно
   ничего в памяти не трогает. В память программа попадает по кнопке
   «Собрать и загрузить» — порядок прежний.

   ПРЕДОХРАНИТЕЛЬ ДЛЯ СВОЕГО ТЕКСТА

   Если в поле лежит СВОЙ текст (не пример и не пусто), выбор примера
   его затрёт — поэтому сначала спрашиваем подтверждение. Отмена
   возвращает список на «— свой текст —», поле не трогается.
   При замене прежний текст кладём в резерв — MKAsmPick.restore().

   ГДЕ СТОИТ

   Файл подключается после asm-editor.js, поэтому MKAsmEditor уже есть.
   Сама панель создаётся редактором по таймеру (ждёт появления #prog),
   поэтому слой не полагается на момент подключения: короткий опрос
   плюс MutationObserver.
   ========================================================= */
(function (global) {
  'use strict';

  var CUSTOM = 'custom';
  var BACKUP_KEY = 'pmk61/asm_prev';
  var bound = false;

  function ed() { return global.MKAsmEditor; }

  /* Свой текст — тот, что не совпал ни с одним примером и не пуст.
     Сравнение берём у редактора (matchExample), чтобы не держать
     вторую копию правил нормализации переводов строк и пробелов. */
  function isOwnText(text) {
    if (!text || !String(text).trim()) return false;
    var e = ed();
    if (!e || typeof e.matchExample !== 'function') return true;
    return !e.matchExample(text);
  }

  function exampleName(id) {
    var e = ed();
    var list = (e && e.examples) ? e.examples : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i].name;
    }
    return id;
  }

  function hint(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); } catch (e) {}
    }
  }

  function backup(text) {
    try { global.localStorage.setItem(BACKUP_KEY, text); } catch (e) {}
  }

  /* Пересобрать текст «на проверку», не трогая память калькулятора:
     обновляет «Занято N из 105» и строку «Ожидается». */
  function recheck(area) {
    var e = ed();
    if (e && typeof e.compile === 'function') {
      try { e.compile(false); return; } catch (err) {}
    }
    try { area.dispatchEvent(new Event('input', { bubbles: true })); } catch (err) {}
  }

  function onPick(picker, area) {
    var id = picker.value;
    var old = String(area.value == null ? '' : area.value);

    /* «— СВОЙ ТЕКСТ —»: поле должно стать пустым, иначе надпись
       в списке врёт о том, что лежит в поле. */
    if (id === CUSTOM) {
      if (!old.trim()) return;             /* уже пусто — нечего делать */
      backup(old);
      area.value = '';
      recheck(area);
      try { area.focus(); } catch (e) {}
      hint('Поле очищено. Вернуть прежний текст: MKAsmPick.restore()');
      return;
    }

    if (isOwnText(old)) {
      var ok = global.confirm(
        'В поле свой текст. Заменить его примером «' + exampleName(id) + '»?\n\n' +
        'OK — заменить.\n' +
        'Отмена — оставить текст, список вернётся на «свой текст».'
      );
      if (!ok) {
        picker.value = CUSTOM;
        return;
      }
      backup(old);
    }

    var e = ed();
    if (!e || typeof e.insertExample !== 'function') return;

    try {
      e.insertExample();
    } catch (err) {
      hint('Не удалось вставить пример: ' + (err && err.message ? err.message : 'ошибка'));
      return;
    }

    /* insertExample сам пишет свою подсказку; здесь добавляем только
       напоминание про память, если редактор этого не сделал. */
    if (!(global.MKUI && typeof global.MKUI.hint === 'function')) {
      hint('Пример «' + exampleName(id) + '» в поле. Нажми «Собрать и загрузить».');
    }
  }

  function mount() {
    if (bound) return true;
    var e = ed();
    var picker = document.getElementById('asmExample');
    var area = document.getElementById('asmSrc');
    if (!e || !picker || !area) return false;
    if (typeof e.insertExample !== 'function') return false;
    bound = true;
    picker.addEventListener('change', function () { onPick(picker, area); });
    return true;
  }

  function auto() {
    if (mount()) return;
    var tries = 0;
    var t = setInterval(function () {
      if (mount() || ++tries > 80) clearInterval(t);
    }, 120);
    if (typeof MutationObserver !== 'undefined') {
      try {
        var mo = new MutationObserver(function () { if (mount()) mo.disconnect(); });
        mo.observe(document.body, { childList: true, subtree: true });
      } catch (e) {}
    }
  }

  global.MKAsmPick = {
    version: 2,
    /* Вставить выбранный пункт вручную (например, из консоли). */
    apply: function () {
      var picker = document.getElementById('asmExample');
      var area = document.getElementById('asmSrc');
      if (!picker || !area) return false;
      onPick(picker, area);
      return true;
    },
    /* Очистить поле так же, как пункт «— свой текст —». */
    clear: function () {
      var picker = document.getElementById('asmExample');
      var area = document.getElementById('asmSrc');
      if (!area) return false;
      if (picker) picker.value = CUSTOM;
      onPick(picker || { value: CUSTOM }, area);
      return true;
    },
    /* Вернуть текст, который был в поле до замены или очистки. */
    restore: function () {
      var area = document.getElementById('asmSrc');
      if (!area) return false;
      var t = null;
      try { t = global.localStorage.getItem(BACKUP_KEY); } catch (e) {}
      if (t == null) { hint('Резервной копии нет.'); return false; }
      area.value = t;
      recheck(area);
      try { global.localStorage.removeItem(BACKUP_KEY); } catch (e) {}
      hint('Вернул прежний текст из резервной копии.');
      return true;
    }
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
    else auto();
  }
})(typeof window !== 'undefined' ? window : this);
