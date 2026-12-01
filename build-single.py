#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Собирает mk61ext.html — один самодостаточный файл.

Что делает:
  1. читает index.html;
  2. каждый <link rel="stylesheet" href="..."> заменяет на <style>...</style>;
  3. каждый <script src="..."></script> заменяет на <script>...</script>;
  4. каждый локальный <iframe src="..."> заменяет на тот же <iframe> с srcdoc;
  5. встраивает отдельные страницы (asm-page.html, program-map.html) в виде
     JS-объекта и подменяет рамки, которые создают скрипты;
  6. пишет mk61ext.html рядом.

ИСТОРИЯ

  v1 — первая версия, только стили и скрипты.

  v2 — экранирование опасных последовательностей:
       </script -> <\/script, </style -> <\/style.
       В шапках наших файлов есть примеры подключения вида
       <script src="map-panel.js?v=1"></script>; вставленный внутрь <script>
       такой комментарий обрывал тег, и остаток файла вываливался текстом.

  v3 — страницы-фреймы. «Редактор» (asm-tab.js) и «Карта» (map-button.js)
       создают <iframe> скриптами, поэтому в разметке их нет и шаг 4 их
       не видел: в одном файле оставались ссылки на несуществующие страницы,
       и браузер писал «Возможно, он был перемещён, изменён или удалён».
       Теперь содержимое таких страниц встраивается в файл как srcdoc,
       а маленький патч подменяет src на srcdoc в момент создания рамки.

  v4 — ОШИБКА v3: экранирование применялось и к готовому HTML-документу
       страницы-рамки. Закрывающие </script> превращались в <\/script,
       теги переставали закрываться, и вся страница внутри рамки
       становилась одним незакрытым скриптом — «Редактор» и «Карта»
       показывали пустоту. Теперь страницы инлайнятся и вставляются КАК ЕСТЬ,
       без js_safe на уровне документа; от закрытия внешнего <script>
       защищает json.dumps с заменой "</" на "<\/" внутри JS-строки.

Внешние адреса (http:, https:, data:) не трогает.
Файлы, которых нет, пропускает и сообщает об этом.
"""

import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "mk61ext.html"

VERSION = "v4"

# Страницы, которые открываются внутри рамок (iframe) и должны попасть в файл
FRAME_PAGES = (
    "asm-page.html",
    "program-map.html",
)

LINK_RE = re.compile(r"<link\b[^>]*>", re.I)
SCRIPT_RE = re.compile(r"<script\b[^>]*\bsrc\s*=\s*[\"']([^\"']+)[\"'][^>]*>\s*</script>", re.I)
IFRAME_SRC_RE = re.compile(r"(<iframe\b[^>]*?)\bsrc\s*=\s*(?:\"([^\"]*)\"|'([^']*)')", re.I)
HREF_RE = re.compile(r"\bhref\s*=\s*(?:\"([^\"]*)\"|'([^']*)')", re.I)
LOCAL_SRC_RE = re.compile(r"\b(?:src|href)\s*=\s*[\"']([^\"'#:]+?\.(?:js|css|html))(?:[?#][^\"']*)?[\"']", re.I)

# Патч для рамок, создаваемых скриптами.
# Живёт только в собранном файле: если window.__MK_INLINE_PAGES__ нет,
# он сразу выходит и ничего не делает.
FRAME_PATCH = r"""
(function () {
  var P = window.__MK_INLINE_PAGES__ || {};
  var names = Object.keys(P);
  if (!names.length) return;

  function key(u) {
    return String(u || '').split('#')[0].split('?')[0].replace(/^.*\//, '');
  }

  function fix() {
    var frames = document.getElementsByTagName('iframe');
    for (var i = 0; i < frames.length; i++) {
      var f = frames[i];
      if (f.getAttribute('data-mki') === '1') continue;
      var src = f.getAttribute('src');
      if (!src) continue;
      var k = key(src);
      if (!P[k]) continue;
      f.setAttribute('data-mki', '1');
      f.removeAttribute('src');
      f.srcdoc = P[k];
    }
  }

  function start() {
    fix();
    try {
      new MutationObserver(fix).observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['src']
      });
    } catch (e) {}
    var n = 0;
    var t = setInterval(function () {
      fix();
      if (++n > 60) clearInterval(t);
    }, 500);
    window.addEventListener('load', fix);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
"""

warnings = []
escaped = {}


def clean_url(url):
    """Отбрасывает ?v=... и #якорь."""
    return url.split("?")[0].split("#")[0].strip()


def is_external(url):
    return (bool(re.match(r"^(https?:)?//", url))
            or url.startswith("data:")
            or url.startswith("blob:")
            or url.startswith("#"))


def read_file(rel):
    """Содержимое файла из репозитория или None + предупреждение."""
    path = ROOT / clean_url(rel)
    if not path.exists():
        warnings.append("нет файла: %s" % rel)
        print("  ! нет файла: %s" % rel, file=sys.stderr)
        return None
    return path.read_text(encoding="utf-8", errors="replace")


def js_safe(code, name):
    """Экранирует то, что HTML-парсер принял бы за закрывающий тег.

    Применяется ТОЛЬКО к содержимому <script> и <style>,
    но не к HTML-документу целиком.
    """
    n = 0
    for bad, good in (("</script", "<\\/script"), ("</style", "<\\/style")):
        cnt = len(re.findall(re.escape(bad), code, re.I))
        if cnt:
            code = re.sub(re.escape(bad), lambda m, g=good: g, code, flags=re.I)
            n += cnt
    if n:
        escaped[name] = escaped.get(name, 0) + n
    return code


def inline_page(text, depth=0):
    """Вставляет стили, скрипты и вложенные iframe внутрь страницы."""
    if depth > 3:
        warnings.append("слишком глубокая вложенность iframe, остановился")
        return text

    # --- стили ---
    def css_sub(match):
        tag = match.group(0)
        if "stylesheet" not in tag.lower():
            return tag
        href = HREF_RE.search(tag)
        if not href:
            return tag
        url = href.group(1) if href.group(1) is not None else href.group(2)
        if not url or is_external(url):
            return tag
        css = read_file(url)
        if css is None:
            return tag
        if re.search(r"url\(\s*['\"]?(?!data:)", css):
            warnings.append("в %s есть url(...) — картинки по относительному пути в один файл не попадут" % url)
        css = js_safe(css, clean_url(url))
        return "<style>\n/* %s */\n%s\n</style>" % (clean_url(url), css)

    text = LINK_RE.sub(css_sub, text)

    # --- скрипты ---
    def js_sub(match):
        url = match.group(1)
        if is_external(url):
            return match.group(0)
        code = read_file(url)
        if code is None:
            return match.group(0)
        code = js_safe(code, clean_url(url))
        return "<script>\n/* %s */\n%s\n</script>" % (clean_url(url), code)

    text = SCRIPT_RE.sub(js_sub, text)

    # --- iframe прямо в разметке ---
    def iframe_sub(match):
        head = match.group(1)
        url = match.group(2) if match.group(2) is not None else match.group(3)
        if not url or is_external(url):
            return match.group(0)
        page = read_file(url)
        if page is None:
            return match.group(0)
        # ВАЖНО: страница вставляется как есть, без js_safe —
        # иначе её собственные закрывающие теги ломаются.
        page = inline_page(page, depth + 1)
        escaped_page = html.escape(page, quote=True)
        return '%s srcdoc="%s"' % (head, escaped_page)

    text = IFRAME_SRC_RE.sub(iframe_sub, text)
    return text


def build_frame_pages():
    """Страницы, которые открываются внутри рамок: имя -> готовый HTML."""
    pages = {}
    for name in FRAME_PAGES:
        page = read_file(name)
        if page is None:
            continue
        page = inline_page(page, 1)
        # ВАЖНО: без js_safe на уровне документа (см. историю v4).
        # Скрипты внутри уже экранированы при вставке в js_sub.
        pages[clean_url(name)] = page
        print("  + встроена страница: %s (%.1f КБ)" % (name, len(page) / 1024.0))
    return pages


def main():
    index = ROOT / "index.html"
    if not index.exists():
        print("ОШИБКА: нет index.html", file=sys.stderr)
        return 1

    source = index.read_text(encoding="utf-8", errors="replace")
    result = inline_page(source)

    # --- страницы-фреймы + патч подмены ---
    pages = build_frame_pages()
    if pages:
        # json.dumps корректно кодирует строки; заменой "</" на "<\/"
        # гарантируем, что HTML-парсер не найдёт закрывающий тег внутри данных
        # (в JS-строке <\/ читается как обычный слеш).
        payload = json.dumps(pages, ensure_ascii=False).replace("</", "<\\/")
        block = ('<script>\n/* Встроенные страницы для рамок (сборка одного файла) */\n'
                 'window.__MK_INLINE_PAGES__ = %s;\n%s\n</script>\n' % (payload, FRAME_PATCH))
        if "</head>" in result:
            result = result.replace("</head>", block + "</head>", 1)
        elif "</body>" in result:
            result = result.replace("</body>", block + "</body>", 1)
        else:
            result += block

    stamp = ("Собрано build-single.py %s: один файл, без внешних зависимостей." % VERSION)
    result = result.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n<!-- %s -->" % stamp, 1)

    # Проверка: не осталось ли ссылок на локальные файлы (значит, не вставились)
    left = LOCAL_SRC_RE.findall(result)
    left = [x for x in left if not is_external(x)]
    if left:
        warnings.append("остались ссылки на локальные файлы: %s" % ", ".join(sorted(set(left))))

    OUT.write_text(result, encoding="utf-8")
    size = OUT.stat().st_size

    print("Готово: %s" % OUT.name)
    print("Версия сборщика: %s" % VERSION)
    print("Размер: %.1f КБ" % (size / 1024.0))
    if escaped:
        print("Экранировано опасных закрывающих тегов В КОДЕ:")
        for name, cnt in sorted(escaped.items()):
            print("  - %s: %d" % (name, cnt))
    # Контроль здоровья: во встроенных страницах не должно быть "<\/script"
    if "<\\/script" in result:
        broken = result.count("<\\/script")
        print("  i в файле есть %d последовательностей <\\/script — это нормально "
              "внутри JS-строк, но проверь, что страницы не пострадали" % broken)
    if warnings:
        print("Предупреждений: %d" % len(warnings))
        for w in warnings:
            print("  - %s" % w)
    else:
        print("Предупреждений нет.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
