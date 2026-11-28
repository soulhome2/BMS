#!/usr/bin/env python3
"""Перенос ссылок на строки прототипа в документах после правки index.html или run.js.

Старый текст файла берётся из коммита --base (git show), новый — из рабочего дерева.
Для каждой ссылки печатается: строка документа, файл, было -> стало и статус:
  OK  — все номера попали на неизменённые строки, ссылку можно переписать;
  CHG — какая-то строка изменена или удалена (после ~ — ближайшая новая), смотреть руками;
  BAD — номера нет в старом файле.
«interior changed K/N» у OK-диапазона — внутри диапазона изменено K строк из N: стоит глянуть.

С --apply переписываются только ссылки со статусом OK; остальные остаются как были (TODO).

Примеры:
  tools/refs/refmap.py --base HEAD                       # все документы из rules.json, только показать
  tools/refs/refmap.py --base <коммит до правки> --apply            # переписать
  tools/refs/refmap.py --base HEAD~1 "0005 - Прототипы SIP/Прототип раздела SIP/07 - Прототип WEBUI - настройка SIP.md"
  tools/refs/refmap.py --base HEAD --default none --section 110-136:index ДОКУМЕНТ.md
"""
import argparse
import os
import re
import sys

sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def process(path, default, secs, maps, apply):
    with open(path, encoding="utf-8") as f:
        lines = f.read().split("\n")
    out = []
    cnt = {"ok": 0, "todo": 0}
    for ln, line in enumerate(lines, 1):
        state = {"cur": c.ctx_for_line(ln, default, secs)}

        def repl(mo):
            fn, body = mo.group(1), mo.group(2)
            if fn:
                state["cur"] = c.ctx_of(fn)
            cur = state["cur"]
            if cur not in maps:
                return mo.group(0)
            m = maps[cur]
            parts = re.split(r'(, ?)', body)
            newparts, status, info = [], "OK", []
            for p in parts:
                if re.fullmatch(r', ?', p):
                    newparts.append(p)
                    continue
                nums = re.split(r'([-–])', p)
                np_ = []
                for t in nums:
                    if t in "-–":
                        np_.append(t)
                        continue
                    n = int(t)
                    v = m.get(n)
                    if v is None:
                        status = "BAD"
                        info.append(f"{n}?")
                        np_.append(t)
                    elif v < 0:
                        status = "CHG"
                        info.append(f"{n}~{-v}")
                        np_.append(t)
                    else:
                        np_.append(str(v))
                        info.append(f"{n}>{v}")
                if len(nums) == 3 and status == "OK":
                    a_, b_ = int(nums[0]), int(nums[2])
                    ch = sum(1 for q in range(a_, b_ + 1) if m.get(q, -1) < 0)
                    if ch:
                        info.append(f"interior changed {ch}/{b_ - a_ + 1}")
                newparts.append("".join(np_))
            new = mo.group(1) + ":" + "".join(newparts)
            out.append((ln, cur, mo.group(0), new, status, " ".join(info)))
            if status == "OK":
                cnt["ok"] += 1
                return new if apply else mo.group(0)
            cnt["todo"] += 1
            return mo.group(0)

        lines[ln - 1] = c.REF.sub(repl, line)
    for r in out:
        print(f"L{r[0]} [{r[1]}] {r[2]} -> {r[3]}  {r[4]} {r[5]}")
    print(f"OK {cnt['ok']}, TODO {cnt['todo']}")
    if apply:
        with open(path, "w", encoding="utf-8") as f:
            f.write("\n".join(lines))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="*", help="документы; без них — все из rules.json")
    ap.add_argument("--base", default="HEAD", help="коммит со старой версией прототипа (до правки), по умолчанию HEAD")
    ap.add_argument("--apply", action="store_true", help="переписать OK-ссылки в документах")
    c.add_ctx_args(ap)
    a = ap.parse_args()
    root = c.repo_root()
    rules = c.load_rules(a.rules)
    maps = {k: c.line_map(c.read_old(root, k, a.base), c.read_new(root, k)) for k in c.TARGETS}
    for path in c.docs_from_args(root, rules, a.files):
        with open(path, encoding="utf-8") as f:
            lines = f.read().split("\n")
        ctx = c.doc_context(path, lines, rules, a.default, a.section)
        print(f"== {c.rel(root, path)}")
        if ctx is None:
            print("   нет правила в rules.json — пропущен (задайте --default)")
            continue
        process(path, ctx[0], ctx[1], maps, a.apply)


if __name__ == "__main__":
    main()
