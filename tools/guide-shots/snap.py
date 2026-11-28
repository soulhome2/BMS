#!/usr/bin/env python3
"""Один снимок прототипа: открыть страницу, выполнить действия, снять PNG 1440×HEIGHT.

  tools/guide-shots/snap.py NAME ACTS.js [HEIGHT] [--out DIR] [--work DIR] [--base FILE]

NAME — имя снимка (файл DIR/NAME.png), ACTS.js — действия (функции из helpers.js),
HEIGHT — высота окна, по умолчанию 900. Страница собирается из
prototypes/sip-setup/index.html (или --base) во временной папке (или --work).
--out по умолчанию — та же временная папка. Переменная BUDGET — сколько миллисекунд
виртуального времени ждать Chrome (по умолчанию 8000).
Обычно вызывается из defs.py.
"""
import argparse
import os
import sys

sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shots  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("name")
    ap.add_argument("acts")
    ap.add_argument("height", nargs="?", default="900")
    ap.add_argument("--out", help="куда положить PNG")
    ap.add_argument("--work", help="куда положить собранную страницу")
    ap.add_argument("--base", help="страница вместо prototypes/sip-setup/index.html")
    a = ap.parse_args()
    work = shots.work_dir(a.work)
    out = a.out or work
    os.makedirs(out, exist_ok=True)
    page = os.path.join(work, a.name + ".html")
    with open(page, "w", encoding="utf8") as f:
        f.write(shots.shot_page(shots.base_html(a.base), shots.read(a.acts)))
    png = os.path.join(out, a.name + ".png")
    if os.path.exists(png):
        os.remove(png)
    r = shots.chrome(["--hide-scrollbars", "--window-size=1440," + a.height,
                      "--virtual-time-budget=" + os.environ.get("BUDGET", "8000"),
                      "--screenshot=" + png, "file://" + page])
    print(a.name, "ok" if os.path.exists(png) else "FAIL", r.stderr[-300:] if r.returncode else "",
          "" if a.out else png)


if __name__ == "__main__":
    main()
