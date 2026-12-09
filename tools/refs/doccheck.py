#!/usr/bin/env python3
"""Проверка устройства документов в папках разделов (0000 … 0006):

- в начале файла есть свойства YAML между строками `---`;
- `вид` — один из: актуальный, датированный, исторический, исходный материал;
- дата в имени файла (`… - 2026-11-28.md`) ⇔ `вид: датированный`, и `дата` совпадает с ней;
- `дата` в виде ГГГГ-ММ-ДД (у исторических может не быть);
- у актуального `дата` не раньше «обновлено ГГГГ-ММ-ДД» в шапке (первые строки файла);
- дата у документа в индексе README.md совпадает со свойством `дата` (у актуальных и датированных);
- нет вшитых картинок `data:image/…;base64` (картинки — в img/<номер>/);
- относительные ссылки Markdown `[…](путь)` и `![…](путь)` ведут на существующие файлы,
  а `#якорь` в ссылке на .md — на существующий заголовок (якорь как у GitHub)
  (во всех .md репозитория, не только в разделах); путь с ведущим «/» считается
  от корня репозитория, как на GitHub (так ссылаются файлы openspec/, см. AGENTS.md).

  tools/refs/doccheck.py

Код возврата 1 при ошибках.
"""
import glob
import os
import re
import sys
import urllib.parse

sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402

KINDS = {"актуальный", "датированный", "исторический", "исходный материал"}
DATED = re.compile(r" - (\d{4}-\d\d-\d\d)\.md$")
LINK = re.compile(r"!?\[[^\]]*\]\(\s*(<[^>]+>|[^)\s]+)")
SKIP = (".git", "node_modules")


def props(text):
    if not text.startswith("---\n"):
        return None
    end = text.find("\n---\n", 4)
    if end < 0:
        return None
    out = {}
    for line in text[4:end].split("\n"):
        if ":" in line:
            k, v = line.split(":", 1)
            out[k.strip()] = v.strip()
    return out


_anchors = {}


def gh_slug(head):
    """Якорь заголовка, как его делает GitHub: строчные буквы, без знаков, пробел → «-»."""
    return re.sub(r"[^\w\- ]", "", head.strip().lower()).replace(" ", "-")


def anchors(path):
    """Якоря всех заголовков файла (повторы — с суффиксом -1, -2, как у GitHub)."""
    if path not in _anchors:
        seen, res, fence = {}, set(), False
        with open(path, encoding="utf-8") as f:
            for line in f:
                if line.lstrip().startswith("```"):
                    fence = not fence
                m = None if fence else re.match(r"^#{1,6}\s+(.*?)\s*#*\s*$", line)
                if m:
                    s = gh_slug(re.sub(r"[`*_]|\[([^\]]*)\]\([^)]*\)", r"\1", m.group(1)))
                    k = seen.get(s, 0)
                    res.add(s if k == 0 else f"{s}-{k}")
                    seen[s] = k + 1
        _anchors[path] = res
    return _anchors[path]


def main():
    if len(sys.argv) > 1 and sys.argv[1] in ("-h", "--help"):
        print(__doc__)
        return
    root = c.repo_root()
    errs = []
    docs = sorted(glob.glob(os.path.join(root, "000[0-9]*", "**", "*.md"), recursive=True))
    for p in docs:
        r = c.rel(root, p)
        t = open(p, encoding="utf-8").read()
        if "data:image/" in t:
            errs.append(f"BASE64 {r}: вшитая картинка")
        pr = props(t)
        if pr is None:
            errs.append(f"NOPROPS {r}")
            continue
        kind, date = pr.get("вид"), pr.get("дата")
        if kind not in KINDS:
            errs.append(f"KIND {r}: вид «{kind}»")
        m = DATED.search(os.path.basename(p))
        if m and kind != "датированный":
            errs.append(f"KIND {r}: дата в имени, а вид «{kind}»")
        if not m and kind == "датированный":
            errs.append(f"KIND {r}: вид датированный, а даты в имени нет")
        if m and date != m.group(1):
            errs.append(f"DATE {r}: дата «{date}», в имени {m.group(1)}")
        if date and not re.fullmatch(r"\d{4}-\d\d-\d\d", date):
            errs.append(f"DATE {r}: «{date}» не ГГГГ-ММ-ДД")
        if not date and kind != "исторический":
            errs.append(f"DATE {r}: нет даты")
        upd = re.findall(r"обновлено (\d{4}-\d\d-\d\d)", "\n".join(t.split("\n")[:14]))
        if kind == "актуальный" and date and upd and max(upd) > date:
            errs.append(f"DATE {r}: дата «{date}», а в шапке «обновлено {max(upd)}»")
    # индекс README: «[[имя|подпись]] — … · ГГГГ-ММ-ДД» — первая дата после ссылки
    bydate = {}
    for p in docs:
        pr = props(open(p, encoding="utf-8").read()) or {}
        bydate[os.path.basename(p)[:-3]] = pr.get("дата")
    readme = os.path.join(root, "README.md")
    for ln, line in enumerate(open(readme, encoding="utf-8"), 1):
        m = re.search(r"\[\[([^|\]]+)(?:\|[^\]]*)?\]\][^\n]*?(\d{4}-\d\d-\d\d)", line)
        if m and m.group(1) in bydate and bydate[m.group(1)] and m.group(2) != bydate[m.group(1)]:
            errs.append(f"INDEX README.md:{ln}: {m.group(1)} — {m.group(2)}, а свойство «дата» {bydate[m.group(1)]}")
    nlinks = 0
    for dp, dn, fn in os.walk(root):
        dn[:] = [d for d in dn if d not in SKIP]
        for f in fn:
            if not f.lower().endswith(".md"):
                continue
            p = os.path.join(dp, f)
            t = open(p, encoding="utf-8").read()
            # код в обратных кавычках не считаем ссылками
            t = re.sub(r"```.*?```", "", t, flags=re.S)
            t = re.sub(r"`[^`\n]*`", "", t)
            for m in LINK.finditer(t):
                u = m.group(1).strip("<>")
                if re.match(r"[a-zA-Z][a-zA-Z0-9+.-]*:", u) or u.startswith("#"):
                    continue
                path = urllib.parse.unquote(u.split("#")[0])
                if not path:
                    continue
                nlinks += 1
                # «/…» — от корня репозитория, как на GitHub; иначе — от папки файла
                base = root if path.startswith("/") else dp
                target = os.path.normpath(os.path.join(base, path.lstrip("/")))
                if not os.path.exists(target):
                    errs.append(f"NOFILE {c.rel(root, p)} -> {u}")
                elif "#" in u and target.endswith(".md"):
                    anc = urllib.parse.unquote(u.split("#", 1)[1])
                    if anc not in anchors(target):
                        errs.append(f"NOANCHOR {c.rel(root, p)} -> {u}")
    for e in errs:
        print(e)
    print(f"документов {len(docs)}, ссылок на файлы {nlinks}, ошибок {len(errs)}")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
