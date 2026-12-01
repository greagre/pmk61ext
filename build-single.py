#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Собирает mk61ext.html — один самодостаточный файл.

Что делает:
  1. читает index.html;
  2. каждый <link rel="stylesheet" href="..."> заменяет на <style>...</style>;
  3. каждый <script src="..."></script> заменяет на <script>...</script>;
  4. каждый локальный <iframe src="..."> заменяет на тот же <iframe> с srcdoc,
     внутри которого та же страница со своими стилями и скриптами;
  5. пишет mk61ext.html рядом.

ЧТО ИСПРАВЛЕНО В v2

  В шапках наших файлов есть примеры подключения вида

      <script src="map-panel.js?v=1"></script>

  Вставленный внутрь <script> такой комментарий обрывает тег на первом
  </script>, и остаток файла вываливается на страницу обычным текстом.
  В v1 сборщик только предупреждал об этом — теперь он экранирует
  опасные последовательности: </script -> <\\/script и </style -> <\\/style.
  В JavaScript и CSS обратная косая черта перед «/» допустима и ничего
  не ломает, а HTML-парсер такую последовательность уже не закроет.

Внешние адреса (http:, https:, data:) не трогает.
Файлы, которых нет, пропускает и сообщает об этом.
"""

import html
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "mk61ext.html"

LINK_RE = re.compile(r"<link\b[^>]*>", re.I)
SCRIPT_RE = re.compile(r"<script\b[^>]*\bsrc\s*=\s*[\"']([^\"']+)[\"'][^>]*>\s*</script>", re.I)
IFRAME_SRC_RE = re.compile(r"(<iframe\b[^>]*?)\bsrc\s*=\s*(?:\"([^\"]*)\"|'([^']*)')", re.I)
HREF_RE = re.compile(r"\bhref\s*=\s*(?:\"([^\"]*)\"|'([^']*)')", re.I)
LOCAL_SRC_RE = re.compile(r"\b(?:src|href)\s*=\s*[\"']([^\"'#:]+?\.(?:js|css))(?:[?#][^\"']*)?[\"']", re.I)

warnings = []
escaped = {}


def clean_url(url):
    """Отбрасывает ?v=... и #якорь."""
    return url.split("?")[0].split("#")[0].strip()


def is_external(url):
    return bool(re.match(r"^(https?:)?//", url)) or url.startswith("data:") or url.startswith("#")


def read_file(rel):
    """Содержимое файла из репозитория или None + предупреждение."""
    path = ROOT / clean_url(rel)
    if not path.exists():
        warnings.append("нет файла: %s" % rel)
        print("  ! нет файла: %s" % rel, file=sys.stderr)
        return None
    return path.read_text(encoding="utf-8", errors="replace")


def js_safe(code, name):
    """Экранирует то, что HTML-парсер принял бы за закрывающий тег."""
    n = 0
    for bad, good in (("</script", "<\\/script"), ("</style", "<\\/style")):
        cnt = code.lower().count(bad.lower())
        if cnt:
            code = re.sub(re.escape(bad), good.replace("\\", "\\\\"), code, flags=re.I)
            n += cnt
    if n:
        escaped[name] = n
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

    # --- iframe ---
    def iframe_sub(match):
        head = match.group(1)
        url = match.group(2) if match.group(2) is not None else match.group(3)
        if not url or is_external(url):
            return match.group(0)
        page = read_file(url)
        if page is None:
            return match.group(0)
        page = inline_page(page, depth + 1)
        page = js_safe(page, clean_url(url))
        # srcdoc живёт внутри атрибута: & < > " экранируются как HTML-сущности
        escaped_page = html.escape(page, quote=True)
        return '%s srcdoc="%s"' % (head, escaped_page)

    text = IFRAME_SRC_RE.sub(iframe_sub, text)
    return text


def main():
    index = ROOT / "index.html"
    if not index.exists():
        print("ОШИБКА: нет index.html", file=sys.stderr)
        return 1

    source = index.read_text(encoding="utf-8", errors="replace")
    result = inline_page(source)

    stamp = "Собрано build-single.py v2: один файл, без внешних зависимостей."
    result = result.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n<!-- %s -->" % stamp, 1)

    # Проверка: не осталось ли ссылок на локальные файлы (значит, не вставились)
    left = LOCAL_SRC_RE.findall(result)
    left = [x for x in left if not is_external(x)]
    if left:
        warnings.append("остались ссылки на локальные файлы: %s" % ", ".join(sorted(set(left))))

    OUT.write_text(result, encoding="utf-8")
    size = OUT.stat().st_size

    print("Готово: %s" % OUT.name)
    print("Размер: %.1f КБ" % (size / 1024.0))
    if escaped:
        print("Экранировано опасных закрывающих тегов в файлах:")
        for name, cnt in sorted(escaped.items()):
            print("  - %s: %d" % (name, cnt))
    if warnings:
        print("Предупреждений: %d" % len(warnings))
        for w in warnings:
            print("  - %s" % w)
    else:
        print("Предупреждений нет.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
