/* =========================================================
   pmk61ext / map-panel.js  (v2, 30.11.2026)

   КАРТА ПРОГРАММЫ ВНУТРИ КАЛЬКУЛЯТОРА

   Раньше кнопка ◫ уводила со страницы: program-map.html открывалась
   целиком, и вернуться можно было только ссылкой «← к калькулятору».
   Теперь карта — такая же рамка на вкладке «Код», как «Ассемблер»
   и «Коды и нажатия»: раскрыл, посмотрел, переключил вид.

   ЧТО В РАМКЕ

     шапка:    треугольник · «Карта» · Схема|Листинг|Граф · ⛶
     тело:     iframe с program-map.html?embed=1

   Три вида переключаются ИЗ ШАПКИ РАМКИ, а не из самой карты:
   в embed-режиме свои кнопки карта прячет, иначе на экране было бы
   два одинаковых переключателя. Выбор запоминается (pmk61/mapview)
   и переживает перезагрузку.

   ПОЧЕМУ IFRAME, А НЕ ПЕРЕНОС КОДА

   program-map.html — 600 строк рабочей логики: парсер кодов, разбор
   адресов, проверка переходов внутрь команды, библиотека, регистры,
   мост в калькулятор. Переносить её в модуль — значит переписать всё
   и заново проверять каждый пункт. В iframe она работает ровно так,
   как работала: тот же файл, тот же код, та же страница остаётся
   резервом и открывается отдельно, если панель забарахлит.

   ЧЕГО ЭТО СТОИТ

     • двойная прокрутка (лечится фиксированной высотой рамки);
     • карта живёт в своём оформлении и не перекрашивается под тему
       калькулятора — это осознанно: позже можно передать тему
       сообщением, но сначала надо, чтобы работало;
     • связь только сообщениями postMessage (см. ниже).

   СВЯЗЬ С КАЛЬКУЛЯТОРОМ

     От карты:  {type:'mapready'}                   — загрузилась
                {type:'maptoCalc', prog, data, title} — «В калькулятор»
     К карте:   {type:'mapview', view}              — переключить вид
                {type:'mapcode', code, name, data}  — коды из памяти

   «В калькулятор» НЕ перезагружает страницу: панель вызывает
   MKUI.loadProgram прямо в родительском окне. Мост pmk61/bridge
   для этого не годится — его читают один раз при загрузке
   (shelf.js, takeBridge через 80 мс), а калькулятор уже открыт.

   РАЗВОРОТ

     ⛶ в шапке разворачивает рамку на весь экран (position: fixed).
     Повторное нажатие возвращает в поток. Клавиша Esc тоже возвращает.
     Состояние разворота НЕ запоминается: после перезагрузки страница
     должна выглядеть обычно, а не занимать весь экран.

   СВОРАЧИВАНИЕ

     Своё, отдельное от collapse.js, ключ pmk61/mapfolded. Панель
     самостоятельна: ей не нужен список PANELS в collapse.js, и она
     не переставит чужие панели. Если collapse.js когда-нибудь
     научится её обходить — ничего не сломается.

   ЧТО ИЗМЕНЕНО В V2 (30.11.2026)

     1) Заголовок рамки — короткое «Карта», а не «Карта программы»:
        на телефоне полное название обрезалось до «Карта пр…», потому
        что три кнопки видов и ⛶ занимают почти всю шапку. Полное
        название осталось в подсказке (title) и в aria.
     2) Внутри рамки убраны две лишние кнопки карты:
          • нижняя «Скопировать граф для чата» — она дублировала
            «Скопировать текст» в виде «Граф»;
          • ссылка «Показать» в зелёной плашке после отправки —
            она никуда не вела: результат и так виден в калькуляторе.
        Делается не правкой карты, а стилем, вставленным в её документ
        (embedCss). На отдельной странице обе кнопки остаются как были:
        там они не дублируются, и ссылка «открыть сейчас» ведёт
        на калькулятор по-настоящему.
     3) Переключатель видов прижат вправо (flex:1 1 auto), заголовок
        больше не сжимается — «Карта» не может обрезаться в принципе.

   ПОДКЛЮЧЕНИЕ

     <script src="map-panel.js?v=2"></script>

   Ставится до map-button.js: кнопка ◫ ищет MKMapPanel и,
   если нашла, раскрывает панель вместо перехода на страницу.
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 2;
  var PAGE = 'program-map.html';
  var ID = 'mapPanel';
  var FRAME_ID = 'mapFrame';
  var FOLD_KEY = 'pmk61/mapfolded';
  var VIEW_KEY = 'pmk61/mapview';

  var VIEWS = [
    { id: 'map',   text: 'Схема' },
    { id: 'list',  text: 'Листинг' },
    { id: 'graph', text: 'Граф' }
  ];

  var mounted = false;
  var full = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- состояние ---------- */

  function isFolded() {
    try { return localStorage.getItem(FOLD_KEY) === '1'; } catch (e) { return false; }
  }

  function setFolded(v) {
    try { localStorage.setItem(FOLD_KEY, v ? '1' : '0'); } catch (e) {}
    paintFold();
  }

  function getView() {
    var v = null;
    try { v = localStorage.getItem(VIEW_KEY); } catch (e) {}
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === v) return v;
    return 'map';
  }

  function setView(v, silent) {
    var ok = false;
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === v) ok = true;
    if (!ok) v = 'map';

    try { localStorage.setItem(VIEW_KEY, v); } catch (e) {}
    paintView();

    var fr = document.getElementById(FRAME_ID);
    if (fr && fr.contentWindow) {
      try { fr.contentWindow.postMessage({ type: 'mapview', view: v }, '*'); } catch (e) {}
    }
    if (!silent) hint('Карта: ' + viewName(v));
  }

  function viewName(v) {
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === v) return VIEWS[i].text.toLowerCase();
    return 'схема';
  }

  /* ---------- оформление ---------- */

  function injectCss() {
    if (document.getElementById('mkMapPanelCss')) return;
    var st = document.createElement('style');
    st.id = 'mkMapPanelCss';
    st.textContent = [
      /* Рамка в потоке — как у остальных панелей: тот же фон, скругление,
         1px рамка. Ничего не «приклеено» к экрану. */
      '.mk-map{position:relative;margin:10px 0;padding:10px;border-radius:12px;',
        'border:1px solid rgba(127,127,127,.35);background:rgba(127,127,127,.06)}',

      '.mk-map-head{display:flex;align-items:center;gap:8px;min-height:32px;',
        '-webkit-user-select:none;user-select:none}',

      '.mk-map-fold{flex:none;width:30px;height:30px;display:inline-flex;align-items:center;',
        'justify-content:center;padding:0;border:1px solid rgba(127,127,127,.45);border-radius:9px;',
        'background:transparent;color:inherit;font-size:13px;line-height:1;',
        'transition:transform .15s ease;-webkit-tap-highlight-color:transparent}',

      /* Заголовок не сжимается: «Карта» короткая и должна быть видна
         целиком. Остаток ширины забирает переключатель видов. */
      '.mk-map-title{margin:0;font:700 14px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
        'flex:0 0 auto;white-space:nowrap}',

      /* Переключатель видов: три узкие кнопки в шапке, прижаты к правому
         краю — рядом с ⛶. На узком экране сжимаются, но не переносятся
         на вторую строку. */
      '.mk-map-views{flex:1 1 auto;display:inline-flex;gap:2px;padding:2px;border-radius:9px;',
        'justify-content:flex-end;background:rgba(127,127,127,.14)}',
      '.mk-map-views button{flex:none;padding:5px 7px;border:0;border-radius:7px;background:transparent;',
        'color:inherit;font:600 11.5px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
        'cursor:pointer;opacity:.75;-webkit-tap-highlight-color:transparent}',
      '.mk-map-views button.on{background:rgba(127,127,127,.34);opacity:1}',

      '.mk-map-full{flex:none;width:30px;height:30px;display:inline-flex;align-items:center;',
        'justify-content:center;padding:0;border:1px solid rgba(127,127,127,.45);border-radius:9px;',
        'background:transparent;color:inherit;font-size:15px;line-height:1;cursor:pointer;',
        '-webkit-tap-highlight-color:transparent}',

      /* Тело: фиксированная высота, чтобы рамка не разъезжалась на
         несколько экранов. Внутри своя прокрутка — это цена iframe. */
      '.mk-map-body{margin-top:8px;height:58vh;min-height:220px;overflow:hidden;border-radius:10px;',
        'background:rgba(127,127,127,.05)}',
      '.mk-map-body iframe{display:block;width:100%;height:100%;border:0;background:transparent}',

      /* Свёрнуто — тела нет, треугольник смотрит вправо. */
      '.mk-map[data-folded="1"] .mk-map-body{display:none}',
      '.mk-map[data-folded="0"] .mk-map-fold{transform:rotate(90deg)}',

      /* Разворот на весь экран: та же рамка, но поверх страницы.
         z-index ниже shelf (тот 9999) — библиотека должна оставаться
         сверху, если её откроют из развёрнутой карты. */
      '.mk-map.is-full{position:fixed;inset:0;z-index:1200;margin:0;border-radius:0;',
        'display:flex;flex-direction:column;',
        'background:#f6f7f9;box-shadow:0 0 0 100vmax rgba(0,0,0,.35)}',
      '.mk-map.is-full .mk-map-body{flex:1 1 auto;height:auto;min-height:0}',
      '.mk-map.is-full .mk-map-head{padding:2px 2px 0}',

      '@media (max-width:420px){',
        '.mk-map-views button{padding:5px 6px;font-size:11px}',
        '.mk-map-title{font-size:13px}',
      '}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- уборка внутри карты ----------
     Внутри рамки лишние кнопки: нижняя «Скопировать граф для чата»
     дублирует «Скопировать текст» в виде «Граф», а ссылка «Показать»
     после отправки никуда не ведёт — результат и так виден
     в калькуляторе на соседней вкладке.

     Правим не саму карту, а её документ: iframe с того же адреса,
     поэтому contentDocument доступен. На отдельной странице, где
     карта открывается сама по себе, обе кнопки остаются — там они
     не дублируются и ссылка ведёт на калькулятор по-настоящему. */
  function embedCss(fr) {
    if (!fr) fr = document.getElementById(FRAME_ID);
    if (!fr) return false;
    try {
      var doc = fr.contentDocument;
      if (!doc || !doc.head) return false;
      if (doc.getElementById('mkMapEmbedCss')) return true;

      var st = doc.createElement('style');
      st.id = 'mkMapEmbedCss';
      st.textContent = [
        /* дубль кнопки графа в нижней карточке */
        '#mmBtn{display:none!important}',
        /* ссылка «Показать» в зелёной плашке — ведёт на «#» */
        '#mmBox a[href="#"]{display:none!important}'
      ].join('');
      doc.head.appendChild(st);
      return true;
    } catch (e) { return false; }
  }

  /* ---------- разметка ---------- */

  function build() {
    var panel = document.createElement('div');
    panel.className = 'mk-map';
    panel.id = ID;

    var head = document.createElement('div');
    head.className = 'mk-map-head';

    var fold = document.createElement('button');
    fold.type = 'button';
    fold.className = 'mk-map-fold';
    fold.textContent = '▸';
    fold.setAttribute('aria-label', 'Свернуть или развернуть карту');
    fold.addEventListener('click', function (e) {
      e.stopPropagation();
      setFolded(!isFolded());
    });
    head.appendChild(fold);

    /* Короткая подпись: полное название обрезалось на телефоне,
       поэтому оно ушло в подсказку. */
    var title = document.createElement('div');
    title.className = 'mk-map-title';
    title.textContent = 'Карта';
    title.title = 'Карта программы';
    title.setAttribute('aria-label', 'Карта программы');
    head.appendChild(title);

    var seg = document.createElement('div');
    seg.className = 'mk-map-views';
    for (var i = 0; i < VIEWS.length; i++) {
      (function (v) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-view', v.id);
        b.textContent = v.text;
        b.title = 'Вид: ' + v.text.toLowerCase();
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          setView(v.id);
        });
        seg.appendChild(b);
      })(VIEWS[i]);
    }
    head.appendChild(seg);

    var fullBtn = document.createElement('button');
    fullBtn.type = 'button';
    fullBtn.className = 'mk-map-full';
    fullBtn.textContent = '⛶';
    fullBtn.title = 'Развернуть на весь экран';
    fullBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setFull(!full);
    });
    head.appendChild(fullBtn);

    panel.appendChild(head);

    var body = document.createElement('div');
    body.className = 'mk-map-body';

    var fr = document.createElement('iframe');
    fr.id = FRAME_ID;
    fr.setAttribute('title', 'Карта программы');
    fr.setAttribute('src', PAGE + '?embed=1&view=' + getView());

    /* Уборка сразу после загрузки документа карты и ещё раз чуть позже:
       карта подгружает модули асинхронно, и часть разметки появляется
       после первого load. Повторный вызов безвреден — стиль ставится
       один раз, по id. */
    fr.addEventListener('load', function () { embedCss(fr); });

    body.appendChild(fr);

    panel.appendChild(body);

    /* Клик по шапке (кроме кнопок) тоже сворачивает — привычно. */
    head.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t && t.closest && t.closest('button')) return;
      setFolded(!isFolded());
    });

    return panel;
  }

  function paintFold() {
    var panel = document.getElementById(ID);
    if (!panel) return;
    var folded = isFolded();
    panel.dataset.folded = folded ? '1' : '0';
    var b = panel.querySelector('.mk-map-fold');
    if (b) {
      b.setAttribute('aria-expanded', folded ? 'false' : 'true');
      b.title = folded ? 'Развернуть карту' : 'Свернуть карту';
    }
  }

  function paintView() {
    var panel = document.getElementById(ID);
    if (!panel) return;
    var v = getView();
    var bs = panel.querySelectorAll('.mk-map-views button');
    for (var i = 0; i < bs.length; i++) {
      bs[i].className = (bs[i].getAttribute('data-view') === v) ? 'on' : '';
    }
  }

  function setFull(v) {
    var panel = document.getElementById(ID);
    if (!panel) return;
    full = !!v;
    panel.classList.toggle('is-full', full);
    var b = panel.querySelector('.mk-map-full');
    if (b) {
      b.textContent = full ? '⤡' : '⛶';
      b.title = full ? 'Вернуть в рамку' : 'Развернуть на весь экран';
    }
    /* Свёрнутую рамку нельзя развернуть в пустой экран — раскрываем. */
    if (full && isFolded()) setFolded(false);
  }

  /* ---------- подсказки калькулятора ---------- */

  function hint(msg) {
    if (global.MKUI && typeof global.MKUI.hint === 'function') {
      try { global.MKUI.hint(msg); return; } catch (e) {}
    }
  }

  function toast(msg) {
    if (global.MKSHELF && typeof global.MKSHELF.toast === 'function') {
      try { global.MKSHELF.toast(msg, 'ok', 5000); return; } catch (e) {}
    }
    hint(msg);
  }

  /* ---------- коды из памяти калькулятора ----------
     Берём тот же путь, что у кнопки ◫: плоский список всей памяти
     и обрезка хвоста К НОП. Если слоёв ещё нет — пусто, и карта
     просто останется с примером. */
  function memCodes() {
    var list = null;
    try {
      if (global.MKMapButton && typeof global.MKMapButton.codes === 'function') {
        list = global.MKMapButton.codes();
      }
    } catch (e) { list = null; }

    if (!list) return null;
    return list;
  }

  function hex(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var s = ((Number(list[i]) | 0) & 255).toString(16).toUpperCase();
      out.push(s.length < 2 ? '0' + s : s);
    }
    return out.join(' ');
  }

  /* Отправить коды в карту (внутрь iframe). */
  function pushCodes() {
    var fr = document.getElementById(FRAME_ID);
    if (!fr || !fr.contentWindow) return false;

    var list = memCodes();
    if (!list || !list.length) {
      hint('В памяти калькулятора пусто — карта осталась с примером.');
      return false;
    }

    try {
      fr.contentWindow.postMessage({
        type: 'mapcode',
        code: hex(list),
        name: 'из памяти',
        source: 'память калькулятора · ' + list.length + ' яч.'
      }, '*');
      return true;
    } catch (e) { return false; }
  }

  /* ---------- «В калькулятор» из карты ----------
     Панель уже в том же окне, где живёт калькулятор: загружаем коды
     напрямую. Мост pmk61/bridge не нужен и не сработал бы — его
     читают один раз при загрузке страницы. */
  function loadToCalc(prog, data, title) {
    if (!Array.isArray(prog) || !prog.length) {
      hint('Из карты пришли пустые коды — загружать нечего.');
      return false;
    }
    if (!global.MKUI || typeof global.MKUI.loadProgram !== 'function') {
      hint('Калькулятор ещё не готов — попробуйте через секунду.');
      return false;
    }

    var cells = [];
    for (var i = 0; i < prog.length; i++) {
      var v = prog[i];
      cells.push(Array.isArray(v) ? (Number(v[0]) | 0) : (Number(v) | 0));
    }

    try {
      global.MKUI.loadProgram(cells, data || {}, { num: null, title: title || 'из карты' });
    } catch (e) {
      hint('Коды не встали в память: ' + ((e && e.message) ? e.message : String(e)));
      return false;
    }

    /* Показать результат там, где его ждут: вкладка «Код», рамка раскрыта. */
    var tab = document.querySelector('#tabs button[data-tab="code"]');
    if (tab) { try { tab.click(); } catch (e) {} }

    if (getView() !== 'list') setView('list', true);

    var regs = 0;
    if (data && typeof data === 'object') regs = Object.keys(data).length;
    toast('Карта отправила в память: ' + cells.length + ' яч.' +
          (regs ? ' · регистров ' + regs : ' · регистры не передавались'));

    hint('Коды из карты в памяти калькулятора (' + cells.length +
         ' яч.). Нажми «Пуск» или «Шаг».');
    return true;
  }

  /* ---------- приём сообщений ---------- */

  function onMessage(e) {
    var d = e && e.data;
    if (!d || typeof d !== 'object') return;

    if (d.type === 'mapready') {
      /* Карта загрузилась: отдаём ей текущий вид и, если в памяти
         калькулятора что-то есть, коды. Заодно ещё раз ставим
         уборку — документ карты к этому моменту точно готов. */
      embedCss(document.getElementById(FRAME_ID));

      var fr = document.getElementById(FRAME_ID);
      if (fr && fr.contentWindow) {
        try {
          fr.contentWindow.postMessage({ type: 'mapview', view: getView() }, '*');
        } catch (err) {}
      }
      return;
    }

    if (d.type === 'maptoCalc') {
      loadToCalc(d.prog, d.data, d.title);
      return;
    }
  }

  /* ---------- установка в страницу ---------- */

  function mount() {
    if (document.getElementById(ID)) { mounted = true; return true; }

    /* Место панели — перед #prog, на том же основании, что у asm-editor
       и codes-panel: внутри #tabCode они вставляют себя ПЕРЕД #prog,
       потому что renderProgram() из ui.js делает у #prog innerHTML=''
       и снёс бы любую вложенную панель. */
    var prog = document.getElementById('prog');
    if (!prog || !prog.parentNode) return false;

    injectCss();
    var panel = build();
    prog.parentNode.insertBefore(panel, prog);

    paintFold();
    paintView();
    mounted = true;

    var fr = document.getElementById(FRAME_ID);
    if (fr) {
      /* Страховка: если mapready потерялся (карта пришла из кэша и
         отправила его раньше, чем мы повесили слушатель), пробуем
         через полторы секунды сами — и вид, и уборку. */
      setTimeout(function () {
        embedCss(fr);
        if (fr.contentWindow) {
          try { fr.contentWindow.postMessage({ type: 'mapview', view: getView() }, '*'); } catch (e) {}
        }
      }, 1500);
    }

    return true;
  }

  /* Открыть панель снаружи: кнопка ◫ в шапке. */
  function open(opts) {
    if (!mount()) return false;
    setFolded(false);

    var tab = document.querySelector('#tabs button[data-tab="code"]');
    if (tab) { try { tab.click(); } catch (e) {} }

    var panel = document.getElementById(ID);
    if (panel && panel.scrollIntoView) {
      try { panel.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {}
    }

    /* Коды из памяти калькулятора — в карту. Панель открывается
       не пустой: там сразу то, что лежит в памяти прямо сейчас. */
    setTimeout(function () {
      embedCss(document.getElementById(FRAME_ID));
      var okCodes = pushCodes();
      if (opts && opts.view) setView(opts.view, true);
      if (!okCodes && opts && opts.quiet !== true) {
        hint('Карта открыта. В памяти пусто, поэтому в поле — пример.');
      } else if (okCodes) {
        hint('Карта открыта: виды «Схема», «Листинг», «Граф» переключаются в шапке рамки.');
      }
    }, 120);

    return true;
  }

  function close() {
    setFull(false);
    setFolded(true);
  }

  /* ---------- запуск ---------- */

  function auto() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (mount()) { clearInterval(t); return; }
      if (tries > 50) clearInterval(t);
    }, 100);
  }

  global.MKMapPanel = {
    version: VERSION,
    page: PAGE,
    open: open,
    close: close,
    mount: mount,
    isOpen: function () {
      var p = document.getElementById(ID);
      return !!(p && p.dataset.folded === '0');
    },
    setView: function (v) { setView(v); },
    view: getView,
    full: function (v) { setFull(v); },
    pushCodes: pushCodes,
    loadToCalc: loadToCalc,
    memCodes: memCodes
  };

  if (typeof document !== 'undefined') {
    window.addEventListener('message', onMessage);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && full) setFull(false);
    });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', auto);
    } else {
      auto();
    }
  }
})(typeof window !== 'undefined' ? window : this);
