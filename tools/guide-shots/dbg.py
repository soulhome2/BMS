#!/usr/bin/env python3
"""Отладка действий без снимка: выполнить действия на странице прототипа и напечатать
значение JS-выражения (тело функции с return). Помогает подобрать селекторы для defs.py.

  tools/guide-shots/dbg.py "role('integrator');scope('ob-5');" 'return $("#cardStats").innerText'
  tools/guide-shots/dbg.py --acts-file acts/12-panel-zone.js "return document.title"

Страница собирается из prototypes/sip-setup/index.html во временной папке.
"""
import argparse
import html
import os
import re
import shutil
import sys

sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shots  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("acts", nargs="?", default="", help="текст действий (JS)")
    ap.add_argument("expr", help="тело функции, результат которой печатается (return …)")
    ap.add_argument("--acts-file", help="взять действия из файла")
    ap.add_argument("--base", help="страница вместо prototypes/sip-setup/index.html")
    a = ap.parse_args()
    acts = shots.read(a.acts_file) if a.acts_file else a.acts
    work = shots.work_dir()
    try:
        page = os.path.join(work, "_dbg.html")
        with open(page, "w", encoding="utf8") as f:
            f.write(shots.dbg_page(shots.base_html(a.base), acts, a.expr))
        r = shots.chrome(["--virtual-time-budget=8000", "--dump-dom", "file://" + page])
        m = re.search(r'<body[^>]*data-dbg="([^"]*)"', r.stdout)
        print(html.unescape(m.group(1)) if m else "NO RESULT")
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
