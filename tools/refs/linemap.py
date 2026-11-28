#!/usr/bin/env python3
"""Куда переехала строка файла прототипа: старая версия (коммит --base) -> рабочее дерево.

  tools/refs/linemap.py --base HEAD index 3897 10268
  tools/refs/linemap.py --base <коммит до правки> run 2540 --show     # с текстом старой и новой строки

Для каждого номера: новая строка или «changed/removed (near K)» — строка изменена или
удалена, K — ближайшая новая строка (смотреть руками).
"""
import argparse
import os
import sys

sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("kind", choices=sorted(c.TARGETS), help="index — index.html, run — tests/run.js")
    ap.add_argument("lines", nargs="+", type=int, help="номера строк в старой версии")
    ap.add_argument("--base", default="HEAD", help="коммит со старой версией (по умолчанию HEAD)")
    ap.add_argument("--show", action="store_true", help="показать текст строк")
    a = ap.parse_args()
    root = c.repo_root()
    old, new = c.read_old(root, a.kind, a.base), c.read_new(root, a.kind)
    m = c.line_map(old, new)
    for n in a.lines:
        v = m.get(n)
        if not a.show:
            print(n, "->", v if v and v > 0 else f"changed/removed (near {-v})" if v else "?")
            continue
        if v is None:
            print(f"{n} -> ? (в старой версии {len(old)} строк)")
            continue
        o = old[n - 1].strip()[:110]
        if v > 0:
            print(f"{n} -> {v} | {o}")
        else:
            print(f"{n} -> CHANGED near {-v} | OLD: {o}\n      NEW@{-v}: {new[-v - 1].strip()[:110]}")


if __name__ == "__main__":
    main()
