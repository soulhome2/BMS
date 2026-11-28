#!/usr/bin/env python3
"""Проверка ссылок на строки прототипа в документах: номер не больше длины файла
(OUT) и диапазон не перевёрнут (REV). Смысл строки не проверяется — для этого
namecheck.py и чтение глазами.

  tools/refs/refcheck.py                          # все документы из rules.json
  tools/refs/refcheck.py "0005 - Прототипы SIP"/*/*.md
  tools/refs/refcheck.py --default index ДОКУМЕНТ.md
  tools/refs/refcheck.py --list-other ДОКУМЕНТ.md # ещё показать голые `:N`, отнесённые
                                                  # к чужим файлам (kamailio.cfg и т. п.)

Документ без правила в rules.json и без --default пропускается (о нём пишется).
Код возврата 1, если есть ошибки.
"""
import argparse
import os
import re
import sys

sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="*", help="документы; без них — все из rules.json")
    ap.add_argument("--list-other", action="store_true",
                    help="показать голые `:N` после чужих файлов — их перенос не трогает")
    c.add_ctx_args(ap)
    a = ap.parse_args()
    root = c.repo_root()
    rules = c.load_rules(a.rules)
    L = {k: c.read_new(root, k) for k in c.TARGETS}
    total_n = total_bad = 0
    for path in c.docs_from_args(root, rules, a.files):
        with open(path, encoding="utf-8") as f:
            lines = f.read().split("\n")
        ctx = c.doc_context(path, lines, rules, a.default, a.section)
        name = c.rel(root, path)
        if ctx is None:
            print(f"{name}: нет правила в rules.json — пропущен (задайте --default)")
            continue
        default, secs = ctx
        bad = n = 0
        for ln, line in enumerate(lines, 1):
            cur = c.ctx_for_line(ln, default, secs)
            curfn = None
            for mo in c.REF.finditer(line):
                if mo.group(1):
                    cur = c.ctx_of(mo.group(1))
                    curfn = mo.group(1)
                elif a.list_other and curfn and cur == "other":
                    print(f"  OTHER {name}:{ln} {curfn} {mo.group(0)}  «…{line[max(0, mo.start() - 60):mo.start()]}»")
                if cur not in L:
                    continue
                for part in re.split(r', ?', mo.group(2)):
                    nums = [int(x) for x in re.split(r'[-–]', part) if x]
                    for k in nums:
                        n += 1
                        if k > len(L[cur]):
                            bad += 1
                            print(f"  OUT {name}:{ln} {mo.group(0)} (в {c.TARGETS[cur]} {len(L[cur])} строк)")
                    if len(nums) == 2 and nums[1] < nums[0]:
                        bad += 1
                        print(f"  REV {name}:{ln} {mo.group(0)}")
        print(f"{name}: ссылок {n}, ошибок {bad}")
        total_n += n
        total_bad += bad
    print(f"итого: ссылок {total_n}, ошибок {total_bad}")
    sys.exit(1 if total_bad else 0)


if __name__ == "__main__":
    main()
