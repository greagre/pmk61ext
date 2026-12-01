/* =========================================================
   pmk61ext / shelf-android.js — v2 (01.12.2026)
   СОХРАНЕНИЕ JSON В APK: ОКНО ИМЕНИ, ВЫБОР ПАПКИ, ПОДТВЕРЖДЕНИЕ

   ЧТО БЫЛО В v1.

   Подмена HTMLAnchorElement.prototype.click: если ссылка с download
   и адресом blob: — текст вычитывался XHR и сразу уходил в мост
   MKAndroid.saveText. Файл писался, но на экране оставался только
   короткий тост «овалом внизу», и было непонятно, сохранилось ли
   и куда. В браузере было окно имени, а в APK его не было.

   ЧТО ДОБАВЛЕНО В v2.

   1) ОКНО ИМЕНИ. Перед записью спрашиваем имя своим окном
      (window.prompt в WebView молчит, поэтому окно своё — так же,
      как shelf-fix.js делает для библиотеки). Имя подставляется
      из того, что просил shelf.js, его можно поправить.

   2) ДВЕ КНОПКИ СОХРАНЕНИЯ.
      • «Сохранить в «Загрузки»» — прежний путь через мост:
        MediaStore, разрешения не нужны, папка «Загрузки».
      • «Выбрать папку…» — нативный ACTION_CREATE_DOCUMENT
        (MKAndroid.saveAs): открывается системное окно, человек
        сам выбирает и папку, и имя. Если система такого не умеет,
        кнопка не показывается.

   3) ОКНО ПОДТВЕРЖДЕНИЯ вместо тоста. После записи показываем,
      что файл сохранён, его имя, папку и размер, и кнопку
      «Открыть «Загрузки»» (MKAndroid.openDownloads). Теперь видно,
      что нажатие сработало.

   4) ЛАЗЕЙКА «не сохранилось» — тоже окно, а не тост.

   ЧЕГО ФАЙЛ ПО-ПРЕЖНЕМУ НЕ ДЕЛАЕТ.

   Не трогает формат файла, библиотеку, ядро и shelf.js.
   В браузере моста нет — всё идёт штатным скачиванием, окно
   не появляется, поведение прежнее.

   Отключается удалением одной строки подключения из index.html.

   ВАЖНО ПРО ИМЕНА. Раньше safeName в Java пропускал только латиницу
   и цифры, и «Моя программа» превращалась в «________ _____.json».
   В v5 MainActivity пропускает любые буквы, в том числе русские.
   ========================================================= */
(function () {
  'use strict';

  var nativeClick = null;

  /* ---------- мост ---------- */

  function bridgeAlive() {
    try {
      return !!(window.MKAndroid &&
                typeof window.MKAndroid.saveText === 'function' &&
                typeof window.MKAndroid.canSave === 'function' &&
                window.MKAndroid.canSave());
    } catch (e) {
      return false;
    }
  }

  function canPick() {
    try {
      return !!(window.MKAndroid && typeof window.MKAndroid.saveAs === 'function');
    } catch (e) {
      return false;
    }
  }

  function canOpen() {
    try {
      return !!(window.MKAndroid && typeof window.MKAndroid.openDownloads === 'function');
    } catch (e) {
      return false;
    }
  }

  /* ---------- сообщения ---------- */

  function say(text, kind) {
    if (window.MKSHELF && typeof window.MKSHELF.toast === 'function') {
      window.MKSHELF.toast(text, kind || 'ok', 6000);
      return;
    }
    hint(text);
  }

  function hint(text) {
    if (window.MKUI && typeof window.MKUI.hint === 'function') {
      window.MKUI.hint(String(text).replace(/\n/g, ' '));
    }
  }

  /* ---------- имена ---------- */

  function baseName(name) {
    var n = String(name || '').trim();
    if (!n) return 'mk61-programs.json';
    var cut = n.lastIndexOf('/');
    if (cut >= 0) n = n.slice(cut + 1);
    return n || 'mk61-programs.json';
  }

  function withJson(name) {
    var n = String(name || '').trim();
    if (!n) return 'mk61-programs.json';
    if (!/\.json$/i.test(n)) n += '.json';
    return n;
  }

  function sizeNote(text) {
    var n = 0;
    try {
      n = new Blob([String(text)]).size;
    } catch (e) {
      n = String(text).length;
    }
    if (n < 1024) return 'Размер: ' + n + ' байт';
    return 'Размер: ' + (Math.round(n / 102.4) / 10).toLocaleString('ru-RU') + ' КБ';
  }

  /* ---------- оформление под тему ---------- */

  function skin() {
    var dark = false;
    try {
      dark = document.body && document.body.dataset && document.body.dataset.theme === 'dark';
    } catch (e) {}

    return dark
      ? { bg: '#1d2126', fg: '#e8eaed', sub: '#9aa3ad', line: '#3a4048', in: '#262b31', no: '#2b3138' }
      : { bg: '#ffffff', fg: '#1b1f24', sub: '#5b6572', line: '#c9ced6', in: '#ffffff', no: '#f1f3f6' };
  }

  var ov = null;

  function closeOverlay() {
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    ov = null;
  }

  function overlay(build) {
    closeOverlay();
    var c = skin();

    ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.55);' +
      'display:flex;align-items:center;justify-content:center;padding:18px;';

    var box = document.createElement('div');
    box.style.cssText = 'width:100%;max-width:360px;background:' + c.bg + ';color:' + c.fg + ';' +
      'border-radius:14px;padding:16px;box-shadow:0 14px 40px rgba(0,0,0,.45);' +
      'font:600 15px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;';

    ov.appendChild(box);
    document.body.appendChild(ov);

    ov.addEventListener('click', function (e) {
      if (e.target === ov) closeOverlay();
    });

    build(box, c);
  }

  function mkBtn(text, primary, c, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.style.cssText = 'padding:12px 10px;border-radius:10px;cursor:pointer;' +
      'font:600 15px/1 system-ui,sans-serif;' + (primary
        ? 'border:1px solid #2f7d4f;background:#2f7d4f;color:#fff;'
        : 'border:1px solid ' + c.line + ';background:' + c.no + ';color:' + c.fg + ';');
    b.addEventListener('click', onClick);
    return b;
  }

  function mkTitle(box, text, color) {
    var t = document.createElement('div');
    t.textContent = text;
    t.style.cssText = 'font-size:16px;margin-bottom:10px;' + (color ? 'color:' + color + ';' : '');
    box.appendChild(t);
    return t;
  }

  function mkNote(box, c, text) {
    var n = document.createElement('div');
    n.textContent = text;
    n.style.cssText = 'font:500 13px/1.35 system-ui,sans-serif;color:' + c.sub + ';margin-bottom:10px;';
    box.appendChild(n);
    return n;
  }

  function mkPath(box, c, text) {
    var w = document.createElement('div');
    w.textContent = text;
    w.style.cssText = 'font:600 14px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;' +
      'background:' + c.no + ';border:1px solid ' + c.line + ';border-radius:10px;' +
      'padding:10px;word-break:break-all;margin-bottom:10px;';
    box.appendChild(w);
    return w;
  }

  /* ---------- окна ---------- */

  function askNameWindow(defName, text) {
    overlay(function (box, c) {
      mkTitle(box, 'Сохранить программу в файл', '');
      mkNote(box, c, 'Имя файла — можно поправить');

      var inp = document.createElement('input');
      inp.type = 'text';
      inp.value = defName;
      inp.setAttribute('autocomplete', 'off');
      inp.setAttribute('enterkeyhint', 'done');
      inp.style.cssText = 'width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;' +
        'border:1px solid ' + c.line + ';background:' + c.in + ';color:' + c.fg + ';' +
        'font:600 16px/1.3 system-ui,sans-serif;';
      box.appendChild(inp);

      var row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:14px;';

      var bSave = mkBtn('Сохранить в «Загрузки»', true, c, function () {
        var name = withJson(inp.value || defName);
        closeOverlay();
        saveToDownloads(name, text);
      });
      row.appendChild(bSave);

      if (canPick()) {
        row.appendChild(mkBtn('Выбрать папку…', false, c, function () {
          var name = withJson(inp.value || defName);
          closeOverlay();
          saveToFolder(name, text);
        }));
      }

      row.appendChild(mkBtn('Отмена', false, c, closeOverlay));
      box.appendChild(row);

      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); bSave.click(); }
        else if (e.key === 'Escape') { e.preventDefault(); closeOverlay(); }
      });

      setTimeout(function () {
        try { inp.focus(); inp.select(); } catch (e) {}
      }, 60);
    });
  }

  function doneWindow(where, note) {
    overlay(function (box, c) {
      mkTitle(box, '✓ Файл сохранён', '#2f7d4f');
      mkPath(box, c, where);
      if (note) mkNote(box, c, note);

      var row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';

      if (canOpen()) {
        row.appendChild(mkBtn('Открыть «Загрузки»', false, c, function () {
          try { window.MKAndroid.openDownloads(); } catch (e) {}
          closeOverlay();
        }));
      }
      row.appendChild(mkBtn('Готово', true, c, closeOverlay));
      box.appendChild(row);
    });
  }

  function failWindow(name, why) {
    overlay(function (box, c) {
      mkTitle(box, 'Не удалось сохранить файл', '#c0392b');
      mkPath(box, c, name);
      if (why) mkNote(box, c, why);

      var row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:8px;';
      row.appendChild(mkBtn('Понятно', true, c, closeOverlay));
      box.appendChild(row);
    });
  }

  /* ---------- сохранение ---------- */

  function saveToDownloads(name, text) {
    var ok = false;
    try {
      ok = window.MKAndroid.saveText(name, text);
    } catch (e) {
      ok = false;
    }

    if (ok) {
      say('Сохранено в «Загрузки»: ' + name, 'ok');
      doneWindow('Загрузки / ' + name, sizeNote(text));
    } else {
      failWindow(name, 'Мост записи вернул отказ. Попробуй «Выбрать папку…».');
    }
  }

  function saveToFolder(name, text) {
    try {
      window.MKAndroid.saveAs(name, text);
    } catch (e) {
      failWindow(name, 'Системное окно выбора папки не открылось.');
    }
  }

  /* Ответ из Java после ACTION_CREATE_DOCUMENT приходит сюда. */
  function onPickDone(ok, where) {
    if (ok) {
      var name = String(where || 'файл');
      say('Файл сохранён: ' + name, 'ok');
      doneWindow('Выбранная папка / ' + name, 'Путь выбрал ты сам');
    } else {
      hint('Сохранение отменено.');
    }
  }

  /* ---------- чтение blob и запуск ---------- */

  function readAndAsk(url, defName) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.responseType = 'text';

    xhr.onload = function () {
      var text = xhr.response;
      if (text === null || text === undefined) text = xhr.responseText;
      if (text === null || text === undefined) {
        failWindow(defName, 'Содержимое файла прочитать не удалось.');
        return;
      }
      askNameWindow(defName, String(text));
    };

    xhr.onerror = function () {
      failWindow(defName, 'Blob не прочитался — сохранять нечего.');
    };

    try {
      xhr.send();
    } catch (e) {
      failWindow(defName, 'Blob не прочитался — сохранять нечего.');
    }
  }

  /* ---------- подмена click ---------- */

  function install() {
    if (nativeClick) return;
    if (!window.HTMLAnchorElement) return;

    nativeClick = HTMLAnchorElement.prototype.click;

    HTMLAnchorElement.prototype.click = function () {
      try {
        if (this.hasAttribute('download') &&
            /^blob:/i.test(String(this.href || '')) &&
            bridgeAlive()) {
          readAndAsk(this.href, baseName(this.getAttribute('download')));
          return;
        }
      } catch (e) {
        /* ниже — штатное поведение */
      }
      return nativeClick.apply(this, arguments);
    };
  }

  install();

  window.MKANDROID = {
    version: 2,
    alive: bridgeAlive,
    canPick: canPick,
    save: function (name, text) {
      if (!bridgeAlive()) return false;
      try { return window.MKAndroid.saveText(baseName(name), String(text)); }
      catch (e) { return false; }
    },
    ask: function (defName, text) {
      if (!bridgeAlive()) return false;
      askNameWindow(withJson(defName), String(text));
      return true;
    },
    _done: onPickDone
  };
})();
