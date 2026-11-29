/* topbar.js — верхняя панель калькулятора собирается из списка кнопок.

   Как добавить новую кнопку:
     1. кнопка появляется в разметке или её создаёт свой слой
        (как map-button.js создаёт ◫);
     2. в TOPBAR ниже добавляется строка { id, side, icon, title };
     3. всё. Порядок, размер, выравнивание возьмутся отсюда,
        index.html и layout.css править не нужно.

   side: 'left'  — сразу после выбора модели, в порядке строк TOPBAR;
         'right' — к правому краю, последней.
   icon: значок; ставится всегда, чтобы кнопка не оставалась пустой.
   title: подсказка при долгом нажатии.

   Слой не пересобирает панель заново, а только переставляет готовые
   элементы: обработчики, которые навесили другие слои (тема, карта,
   библиотека), остаются живыми.
*/
(function () {
  'use strict';

  var CSS = 'topbar.css?v=1';

  var TOPBAR = [
    { id: 'shelfOpen', side: 'left',  icon: '☰', title: 'Библиотека программ' },
    { id: 'mapBtn',    side: 'left',  icon: '◫', title: 'Карта программы' },
    { id: 'themeBtn',  side: 'right', icon: '▤', title: 'Тема и вид' }
  ];

  function loadCss() {
    if (document.querySelector('link[data-topbar]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = CSS;
    link.setAttribute('data-topbar', '1');
    document.head.appendChild(link);
  }

  function root() {
    return document.querySelector('.app > .top');
  }

  function pick(list) {
    var out = { left: [], right: [] };
    list.forEach(function (item) {
      var el = document.getElementById(item.id);
      if (!el) return;
      el.classList.add('topbtn');
      el.setAttribute('data-side', item.side === 'right' ? 'right' : 'left');
      if (item.icon) el.textContent = item.icon;
      if (item.title) el.title = item.title;
      (item.side === 'right' ? out.right : out.left).push(el);
    });
    return out;
  }

  /* Правка не нужна, если элементы уже стоят в нужном порядке:
     без этой проверки MutationObserver зациклится на собственных вставках. */
  function inOrder(box, sel, left, right) {
    var want = [sel].concat(left, right);
    var have = Array.prototype.filter.call(box.children, function (node) {
      return want.indexOf(node) >= 0;
    });
    if (have.length !== want.length) return false;
    for (var i = 0; i < want.length; i++) {
      if (have[i] !== want[i]) return false;
    }
    return true;
  }

  function apply() {
    loadCss();
    var box = root();
    if (!box) return false;
    var sel = box.querySelector('select#model') || box.querySelector('select');
    if (!sel) return false;

    var groups = pick(TOPBAR);
    if (!groups.left.length && !groups.right.length) return false;
    if (inOrder(box, sel, groups.left, groups.right)) return true;

    var ref = sel.nextSibling;
    groups.left.forEach(function (el) { box.insertBefore(el, ref); });
    groups.right.forEach(function (el) { box.appendChild(el); });
    return true;
  }

  function start() {
    apply();
    /* Кнопку карты создаёт map-button.js — он может успеть позже нас. */
    [50, 300, 900].forEach(function (ms) { setTimeout(apply, ms); });

    if (window.MutationObserver) {
      var obs = new MutationObserver(function () { apply(); });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  window.MKTopbar = {
    apply: apply,
    list: function () { return TOPBAR.slice(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
