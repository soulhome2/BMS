#!/usr/bin/env python3
"""Готовит копию репозитория для сайта GitHub Pages: превращает ссылки Obsidian
в обычные ссылки на страницы сайта. Файлы репозитория не меняются — правится копия.

  tools/pages/build.py <папка-копии>     # копирует репозиторий и правит ссылки в копии
  tools/pages/build.py --check           # ничего не пишет, только печатает ссылки без цели

Что делает со ссылками в .md:
- `[[имя файла|подпись]]`, `[[имя файла#заголовок|подпись]]`, `[[имя файла]]`
  → `[подпись](относительный/путь.html#якорь)`;
- `[текст](путь%20с%20пробелами.md#якорь)` → `[текст](путь.html#якорь)`:
  встроенный в GitHub Pages конвертер ссылок путей с %20 не понимает.
Ссылки внутри кода (`…` и блоков ```) не трогает. Ссылку без цели оставляет текстом
подписи и печатает как NOFILE. Сайт собирает workflow .github/workflows/pages.yml.
"""
import os
import re
import shutil
import sys
import urllib.parse

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SKIP = {".git", "node_modules", ".github", "_site", "_src"}

WIKI = re.compile(r"\[\[(.+?)\]\]")
MDLINK = re.compile(r"(?<!!)\[([^\]]*)\]\(([^)\s]+?\.md)(#[^)\s]*)?\)")
CODE = re.compile(r"(`+)(.+?)\1")


def slug(head):
    """Якорь заголовка, как его делает kramdown в GitHub Pages."""
    s = head.strip().lower()
    s = re.sub(r"[^\w\- ]", "", s)
    return s.replace(" ", "-")


def url(path):
    return urllib.parse.quote(path, safe="/-._~")


def page_of(md_rel):
    """Адрес страницы сайта для .md (относительно корня)."""
    d, f = os.path.split(md_rel)
    if f.lower() == "readme.md":
        return (d + "/") if d else "./"
    return md_rel[:-3] + ".html"


def index(root):
    names, files = {}, []
    for dp, dn, fn in os.walk(root):
        dn[:] = [d for d in dn if d not in SKIP]
        for f in fn:
            if f.lower().endswith(".md"):
                rel = os.path.relpath(os.path.join(dp, f), root)
                names.setdefault(f[:-3], []).append(rel)
                files.append(rel)
    return names, sorted(files)


def link_to(src_rel, target_rel, anchor):
    rel = os.path.relpath(page_of(target_rel), os.path.dirname(src_rel) or ".")
    if page_of(target_rel).endswith("/"):
        rel += "/"
    return url(rel) + (("#" + url(slug(anchor))) if anchor else "")


def convert_text(text, src_rel, names, problems):
    def wiki(m):
        inner = m.group(1).replace("\\|", "|")
        target, _, label = inner.partition("|")
        name, _, anchor = target.partition("#")
        label = label or target
        cands = names.get(name) or names.get(name[:-3] if name.endswith(".md") else name)
        if not cands:
            problems.append((src_rel, "NOFILE", name))
            return label
        return "[%s](%s)" % (label, link_to(src_rel, cands[0], anchor))

    def md(m):
        label, path, anchor = m.group(1), m.group(2), (m.group(3) or "")[1:]
        if "%" not in path or "://" in path:
            return m.group(0)
        p = os.path.normpath(os.path.join(os.path.dirname(src_rel), urllib.parse.unquote(path)))
        if not os.path.exists(os.path.join(ROOT, p)):
            problems.append((src_rel, "NOFILE", path))
            return m.group(0)
        return "[%s](%s)" % (label, link_to(src_rel, p, urllib.parse.unquote(anchor)))

    def outside_code(line):
        out, pos = [], 0
        for c in CODE.finditer(line):
            out.append(MDLINK.sub(md, WIKI.sub(wiki, line[pos:c.start()])))
            out.append(c.group(0))
            pos = c.end()
        out.append(MDLINK.sub(md, WIKI.sub(wiki, line[pos:])))
        return "".join(out)

    res, fence = [], False
    for line in text.split("\n"):
        if line.lstrip().startswith("```"):
            fence = not fence
            res.append(line)
            continue
        res.append(line if fence else outside_code(line))
    return "\n".join(res)


def main():
    if len(sys.argv) != 2 or sys.argv[1] in ("-h", "--help"):
        print(__doc__)
        sys.exit(0 if len(sys.argv) == 2 else 2)
    check = sys.argv[1] == "--check"
    out = None if check else os.path.abspath(sys.argv[1])
    if out:
        if os.path.exists(out):
            shutil.rmtree(out)
        shutil.copytree(ROOT, out, ignore=lambda d, fs: [f for f in fs if f in SKIP or os.path.join(d, f) == out])
    names, files = index(ROOT)
    problems, nlinks = [], 0
    for rel in files:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
            text = f.read()
        new = convert_text(text, rel, names, problems)
        nlinks += len(WIKI.findall(text))
        if out and new != text:
            with open(os.path.join(out, rel), "w", encoding="utf-8") as f:
                f.write(new)
    for p in problems:
        print("%s: %s %s" % (p[1], p[0], p[2]))
    print("файлов %d, ссылок Obsidian %d, без цели %d" % (len(files), nlinks, len(problems)))


if __name__ == "__main__":
    main()
