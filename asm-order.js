/* =========================================================
   pmk61ext / asm-order.js  (v1, 30.11.2026)

   ПОЧЕМУ НАЖАТИЕ ✎ ПОКАЗЫВАЛО КАРТУ

   Кнопка была ни при чём. Обе рамки — «Карта» и «Ассемблер» —
   вставляют себя в ОДНО И ТО ЖЕ место, перед полем #prog:

     map-panel.js:  prog.parentNode.insertBefore(panel, prog);
     asm-panel.js:  prog.parentNode.insertBefore(buildPanel(), prog);

   Подключение идёт в порядке map-panel → map-button → asm-panel.
   Значит карта встаёт первой, а редактор втискивается МЕЖДУ ней
   и полем — то есть НИЖЕ карты. Карта при этом по умолчанию
   развёрнута и занимает 58vh.

   Что видел человек: нажал ✎, редактор раскрылся и прокрутился
   к себе — но сверху всё равно огромная карта, и на экране
   именно она. Ощущение «карандаш открывает карту».

   ЧТО ДЕЛАЕТ ЭТОТ СЛОЙ

   1. ПЕРЕСТАВЛЯЕТ РАМКУ РЕДАКТОРА ПЕРВОЙ среди панелей вкладки
      «Код» — выше карты и выше панели кодов. Порядок проверяется
      после любого изменения в #tabCode, поэтому кто бы ни вставился
      позже, редактор останется сверху.

   2. ПО НАЖАТИЮ ✎ СВОРАЧИВАЕТ КАРТУ, если она раскрыта: экран
      освобождается, редактор виден целиком. Обратного действия
      нет — карта по ◫ просто раскрывается, как раньше.

   3. ДОБАВЛЯЕТ ЗАЗОР между ◫ и ✎. Кнопки шапки мелкие и стоят
      вплотную: палец попадал на соседнюю, и «карандаш открыл карту»
      было возможно буквально — по промаху.

   ЧЕГО СЛОЙ НЕ ДЕЛАЕТ

   Не создаёт рамку, не грузит asm-panel.js, не трогает кнопку
   и её обработчик — этим занимаются asm-panel.js, asm-button.js
   и asm-mount.js. Здесь только порядок панелей, свёртка карты
   и отступ между кнопками.

   ПОДКЛЮЧЕНИЕ (после asm-mount.js, до collapse.js):

     <script src="asm-panel.js?v=3"></script>
     <script src="asm-button.js?v=2"></script>
     <script src="asm-mount.js?v=2"></script>
     <script src="asm-order.js?v=1"></script>
     <script src="collapse.js?v=13"></script>
   ========================================================= */
(function (global) {
  'use strict';

  var VERSION = 1;
  var BOX = 'asmPanel';
  var TAB = 'tabCode';
  var PROG = 'prog';
  var PANELS = ['asmPanel', 'mapPanel', 'codesPanel'];

  var observed = null;
  var obs = null;

  function byId(id) { return document.getElementById(id); }

  /* Контейнер, в котором живут панели вкладки «Код». */
  function host() {
    var p = byId(PROG);
    if (p && p.parentNode) return p.parentNode;
    return byId(TAB);
  }

  /* Первая по порядку панель в контейнере (редактор, карта или коды). */
  function firstPanel(container) {
    var kids = container.children;
    for (var i = 0; i < kids.length; i++) {
      if (PANELS.indexOf(kids[i].id) >= 0) return kids[i];
    }
    return null;
  }

  /* Рамка редактора — первой. Если уже первая, DOM не трогается. */
  function order() {
    var c = host();
    if (!c) return false;

    var box = byId(BOX);
    if (!box || box.parentNode !== c) return false;

    var first = firstPanel(c);
    if (!first || first === box) return false;

    c.insertBefore(box, first);
    return true;
  }

  /* Зазор между кнопкой карты и кнопкой редактора. */
  function gap() {
    if (document.getElementById('mkAsmGapCss')) return;
    var st = document.createElement('style');
    st.id = 'mkAsmGapCss';
    st.textContent = [
      /* Кнопки шапки стоят вплотную: 6px хватает, чтобы палец
         не перескакивал на соседнюю, и ряд не разъезжается. */
      '#asmBtn{margin-left:6px}',
      '@media (max-width:420px){#asmBtn{margin-left:5px}}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }

  /* Нажатие ✎: освободить экран от карты и показать редактор. */
  function onPress(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest('#asmBtn')) return;

    try {
      if (global.MKMapPanel && typeof global.MKMapPanel.isOpen === 'function' &&
          global.MKMapPanel.isOpen() && typeof global.MKMapPanel.close === 'function') {
        global.MKMapPanel.close();
      }
    } catch (err) { /* карта не тронута — не беда */ }

    /* Рамка могла не встать к этому моменту — просим слой монтирования. */
    try {
      if (!byId(BOX) && global.MKAsmMount && typeof global.MKAsmMount.ensure === 'function') {
        global.MKAsmMount.ensure();
      }
    } catch (err2) { /* ниже попробует таймер */ }

    setTimeout(function () {
      var box = byId(BOX);
      if (!box) return;
      order();
      try { box.scrollIntoView({ block: 'start', behavior: 'auto' }); } catch (err3) {}
    }, 60);
  }

  /* Следим за составом контейнера: кто бы ни вставил панель позже,
     редактор возвращается на первое место. */
  function watch() {
    if (!global.MutationObserver) return;
    var c = host();
    if (!c) return;
    if (c === observed && obs) return;

    if (obs) obs.disconnect();
    observed = c;

    var pending = false;
    obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () {
        pending = false;
        if (order()) watch();
      }, 40);
    });
    obs.observe(c, { childList: true });
  }

  function start() {
    gap();
    order();
    watch();

    document.addEventListener('click', onPress, true);
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('#tabs button[data-tab="code"]') : null;
      if (t) setTimeout(function () { order(); watch(); }, 0);
    }, true);

    /* Первые секунды панели появляются по очереди — проверяем несколько раз. */
    var n = 0;
    var timer = setInterval(function () {
      n++;
      order();
      watch();
      if (n >= 20) clearInterval(timer);
    }, 300);
  }

  global.MKAsmOrder = {
    version: VERSION,
    order: order,
    host: host,
    first: function () {
      var c = host();
      return c ? firstPanel(c) : null;
    }
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start);
    } else {
      start();
    }
    global.addEventListener('load', function () { setTimeout(function () { order(); watch(); }, 50); });
  }
})(typeof window !== 'undefined' ? window : this);
