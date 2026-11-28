#!/usr/bin/env python3
"""Проверка ссылок вида «`имяФункции` — `:N-M`» (или `index.html:N`): есть ли названное
имя в указанных строках index.html. Ловит ссылки, которые после переноса попали не туда.

  tools/refs/namecheck.py "0005 - Прототипы SIP/Прототип раздела SIP/07 - Прототип WEBUI - настройка SIP.md"
  tools/refs/namecheck.py                     # все документы из rules.json

MISS — имени в строках нет; OUT — номер больше длины файла. Код возврата 1 при ошибках.
"""
import argparse
import os
import re
import sys

sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402

PAT = re.compile(r'`([A-Za-z_][A-Za-z_0-9.]*)`(?:,\s*`([A-Za-z_][A-Za-z_0-9]*)`)?\s*(?:—|-)\s*`?(?:index\.html)?:(\d+)(?:[-–](\d+))?')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="*", help="документы; без них — все из rules.json")
    ap.add_argument("--rules", help="другой файл правил")
    a = ap.parse_args()
    root = c.repo_root()
    L = c.read_new(root, "index")
    total_bad = 0
    for path in c.docs_from_args(root, c.load_rules(a.rules), a.files):
        ok = bad = 0
        name = c.rel(root, path)
        with open(path, encoding="utf-8") as f:
            for ln, line in enumerate(f, 1):
                for m in PAT.finditer(line):
                    names = [m.group(1)] + ([m.group(2)] if m.group(2) else [])
                    s, e = int(m.group(3)), int(m.group(4) or m.group(3))
                    if s > len(L):
                        print(f"  OUT {name}:{ln} {m.group(0)}")
                        bad += 1
                        continue
                    seg = "\n".join(L[s - 1:e])
                    for nm in names:
                        if nm.split('.')[-1] in seg:
                            ok += 1
                        else:
                            bad += 1
                            print(f"  MISS {name}:{ln} {nm} @{s}-{e}: {L[s - 1].strip()[:80]}")
        print(f"{name}: ok {ok}, bad {bad}")
        total_bad += bad
    sys.exit(1 if total_bad else 0)


if __name__ == "__main__":
    main()
