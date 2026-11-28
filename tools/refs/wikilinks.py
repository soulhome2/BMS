#!/usr/bin/env python3
"""Проверка ссылок Obsidian `[[имя файла#заголовок|подпись]]`: есть ли такой файл
где-нибудь в репозитории и, если указан `#заголовок`, есть ли такой заголовок в нём.

  tools/refs/wikilinks.py                       # все .md в репозитории
  tools/refs/wikilinks.py "0005 - Прототипы SIP"/*/*.md README.md

NOFILE — файла нет; NOANCHOR — нет заголовка. Код возврата 1 при ошибках.
"""
import os
import re
import sys

sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402

SKIP = (".git", "node_modules")


def main():
    if len(sys.argv) > 1 and sys.argv[1] in ("-h", "--help"):
        print(__doc__)
        return
    root = c.repo_root()
    files = {}
    md = []
    for dp, dn, fn in os.walk(root):
        dn[:] = [d for d in dn if d not in SKIP]
        for f in fn:
            p = os.path.join(dp, f)
            files.setdefault(f, []).append(p)
            if f.lower().endswith(".md"):
                md.append(p)
    heads_cache = {}

    def heads(p):
        if p not in heads_cache:
            with open(p, encoding="utf-8") as f:
                heads_cache[p] = [re.sub(r'^#+\s*', '', l).strip() for l in f if re.match(r'^#{1,6}\s', l)]
        return heads_cache[p]

    tot = bad = 0
    for p in (sys.argv[1:] or sorted(md)):
        with open(p, encoding="utf-8") as f:
            for ln, l in enumerate(f, 1):
                for m in re.finditer(r'\[\[(.+?)\]\]', l):
                    t = m.group(1).replace('\\|', '|').split('|')[0]
                    name, _, anc = t.partition('#')
                    tot += 1
                    cands = files.get(name) or files.get(name + '.md') or []
                    if not cands:
                        bad += 1
                        print("NOFILE", c.rel(root, p), ln, name)
                        continue
                    if anc and anc not in heads(cands[0]):
                        bad += 1
                        print("NOANCHOR", c.rel(root, p), ln, t)
    print("links", tot, "bad", bad)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
