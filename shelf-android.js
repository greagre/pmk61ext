/* =========================================================
   pmk61ext / shelf-android.js — v1 (01.12.2026)
   СОХРАНЕНИЕ JSON В APK ЧЕРЕЗ МОСТ, А НЕ ЧЕРЕЗ blob:

   ПОЧЕМУ ПОЯВИЛСЯ.

   В MainActivity.java (версия 4 APK) уже есть всё для внешней памяти:
   WebChromeClient.onShowFileChooser открывает выбор файла для «Импорта»,
   а addJavascriptInterface(new Bridge(), "MKAndroid") даёт странице
   метод window.MKAndroid.saveText(имя, текст), который пишет файл
   в общую папку «Загрузки» через MediaStore.

   Но страница этот мост НЕ ВЫЗЫВАЛА. В shelf.js экспорт устроен так:

       var blob = new Blob([text], { type: 'application/json' });
       var a = document.createElement('a');
       a.href = URL.createObjectURL(blob);
       a.download = fileName;
       a.click();

   В браузере это скачивание. В WebView — тишина: без
   setDownloadListener ссылка с download игнорируется, а blob:-адрес
   вообще не похож на файл. Кнопка «⇩ В файл» работала, тост писал
   «Сохранено программ: N», а файла не было.

   Импорт при этом уже работает: onShowFileChooser в Java есть,
   и <input type="file"> в WebView открывает выбор файла.

   ЧТО ДЕЛАЕТ.

   Подменяет HTMLAnchorElement.prototype.click. Если ссылка
   с атрибутом download и адресом blob: — а мост жив — текст
   читается из blob обычным XHR и уходит в MKAndroid.saveText.
   Дальше файл пишет Java, а мы показываем, что именно записалось
   и куда.

   В браузере (моста нет) ничего не меняется: вызов уходит
   в исходный click, скачивание как раньше.

   Почему подмена click, а не перехват события на document:
   shelf.js нажимает ссылку ПРОГРАММНО (a.click()), ссылки нет
   в разметке, и в этот момент она ещё не в документе.

   ЧЕГО НЕ ДЕЛАЕТ.

   Не трогает формат файла, библиотеку, ядро и shelf.js.
   Не пишет в память калькулятора. Отключается удалением одной
   строки подключения из index.html.

   ПОЧЕМУ XHR, А НЕ fetch: blob:-адрес читается XHR во всех версиях
   WebView, а fetch на blob: в старых сборках отказывает по политике
   безопасности.
   ========================================================= */
(function () {
  'use strict';

  var nativeClick = null;

  /* Мост есть и отвечает — значит мы внутри APK. */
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

  function say(text, kind) {
    if (window.MKSHELF && typeof window.MKSHELF.toast === 'function') {
      window.MKSHELF.toast(text, kind || 'ok', 8000);
      return;
    }
    if (window.MKUI && typeof window.MKUI.hint === 'function') {
      window.MKUI.hint(text.replace(/\n/g, ' '));
    }
  }

  /* Имя без пути: download иногда содержит каталог. */
  function baseName(name) {
    var n = String(name || '').trim();
    if (!n) return 'mk61-programs.json';
    var cut = n.lastIndexOf('/');
    if (cut >= 0) n = n.slice(cut + 1);
    return n || 'mk61-programs.json';
  }

  function saveThroughBridge(url, name) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.responseType = 'text';

    xhr.onload = function () {
      var text = xhr.response;
      if (text === null || text === undefined) text = xhr.responseText;
      if (text === null || text === undefined) {
        say('Не смог прочитать содержимое файла', 'bad');
        return;
      }

      var ok = false;
      try {
        ok = window.MKAndroid.saveText(name, String(text));
      } catch (e) {
        ok = false;
      }

      if (ok) {
        say('Сохранено в «Загрузки»\n' + name, 'ok');
      } else {
        say('Не удалось записать файл\n' + name, 'bad');
      }
    };

    xhr.onerror = function () {
      say('Не смог прочитать файл для сохранения', 'bad');
    };

    try {
      xhr.send();
    } catch (e) {
      say('Не смог прочитать файл для сохранения', 'bad');
    }
  }

  function install() {
    if (nativeClick) return;                 /* уже поставлено */
    if (!window.HTMLAnchorElement) return;

    nativeClick = HTMLAnchorElement.prototype.click;

    HTMLAnchorElement.prototype.click = function () {
      try {
        if (this.hasAttribute('download') &&
            /^blob:/i.test(String(this.href || '')) &&
            bridgeAlive()) {
          saveThroughBridge(this.href, baseName(this.getAttribute('download')));
          return;                            /* WebView не трогаем */
        }
      } catch (e) {
        /* при любой ошибке ниже уходим в штатное поведение */
      }
      return nativeClick.apply(this, arguments);
    };
  }

  install();

  window.MKANDROID = {
    version: 1,
    alive: bridgeAlive,
    save: function (name, text) {
      if (!bridgeAlive()) return false;
      try { return window.MKAndroid.saveText(baseName(name), String(text)); }
      catch (e) { return false; }
    }
  };
})();
