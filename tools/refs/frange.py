#!/usr/bin/env python3
"""Границы функций в файле прототипа: на какой строке начинается и кончается
`function имя` или `const имя =` (по скобкам { }). Нужно, чтобы поставить в документ
точный диапазон `:N-M`.

  tools/refs/frange.py index panelDoorHtml panelOfflineHtml
  tools/refs/frange.py run step15Checks
  tools/refs/frange.py путь/к/файлу.js имя

Первый аргумент — index, run или путь к файлу. Печатает «имя начало конец» или «имя ?».
Подсчёт грубый: строки и шаблоны в одной строке вырезаются, многострочные шаблоны — нет.
"""
import os
import re
import sys

sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def main():
    if len(sys.argv) < 3 or sys.argv[1] in ("-h", "--help"):
        print(__doc__)
        sys.exit(0 if len(sys.argv) > 1 else 2)
    target = sys.argv[1]
    if target in c.TARGETS:
        L = c.read_new(c.repo_root(), target)
    else:
        with open(target, encoding="utf-8") as f:
            L = f.read().split("\n")
    for name in sys.argv[2:]:
        for i, l in enumerate(L):
            if re.search(r'\b(function\s+%s\b|const\s+%s\s*=)' % (name, name), l):
                d = 0
                started = False
                for j in range(i, len(L)):
                    s = re.sub(r"'(\\.|[^'\\])*'|\"(\\.|[^\"\\])*\"|`[^`]*`", "", L[j])
                    d += s.count('{') - s.count('}')
                    if '{' in s:
                        started = True
                    if started and d <= 0:
                        break
                    if not started and j > i:
                        break
                print(name, i + 1, j + 1)
                break
        else:
            print(name, '?')


if __name__ == "__main__":
    main()
