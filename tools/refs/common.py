"""Общие части инструментов tools/refs: корень репозитория, файлы прототипа,
поиск ссылок вида `файл:N` / `:N-M` в документах, правила документов."""
import difflib
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

# Файлы прототипа, на строки которых ссылаются документы.
TARGETS = {
    "index": "prototypes/sip-setup/index.html",
    "run": "prototypes/sip-setup/tests/run.js",
}

# Ссылка: необязательное имя файла и номера строк после двоеточия:
#   index.html:120  run.js:5-9  :3897  :10268-10344, :10400
REF = re.compile(
    r'(?<![\w/.])((?:[\w./…+-]+\.(?:html|js|md|MD|cfg|go|ts|tsx|swift|kt|sql|yaml|yml|json|gradle|py))?)'
    r':(\d+(?:[-–]\d+)?(?:, ?\d+(?:[-–]\d+)?)*)')


def repo_root(start=None):
    """Корень репозитория: переменная BMS_ROOT или `git rev-parse` от папки инструмента."""
    if os.environ.get("BMS_ROOT"):
        return os.path.abspath(os.environ["BMS_ROOT"])
    r = subprocess.run(["git", "-C", start or HERE, "rev-parse", "--show-toplevel"],
                       capture_output=True, text=True)
    if r.returncode:
        sys.exit("не нашёл корень git-репозитория: " + r.stderr.strip())
    return r.stdout.strip()


def ctx_of(fn):
    """К какому файлу относится ссылка с явным именем файла.
    'other' — чужой файл (kamailio.cfg, *.go, operator/index.html …): такие ссылки
    и голые `:N` после них в той же строке не трогаются."""
    if "operator" in fn:
        return "other"
    if fn.endswith("index.html"):
        return "index"
    if fn.endswith("run.js"):
        return "run"
    return "other"


def read_new(root, kind):
    with open(os.path.join(root, TARGETS[kind]), encoding="utf-8") as f:
        return f.read().splitlines()


def read_old(root, kind, base):
    """Старый снимок файла прототипа из коммита base (git show base:путь)."""
    r = subprocess.run(["git", "-C", root, "show", f"{base}:{TARGETS[kind]}"],
                       capture_output=True)
    if r.returncode:
        sys.exit(f"git show {base}:{TARGETS[kind]}: " + r.stderr.decode("utf-8", "replace").strip())
    return r.stdout.decode("utf-8").splitlines()


def line_map(a, b):
    """Номер старой строки -> новая. Строка не изменилась: положительный номер;
    изменена или удалена: минус номер ближайшей новой строки."""
    m = {}
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        for q in range(i2 - i1):
            m[i1 + q + 1] = (j1 + q + 1) if tag == "equal" else -(j1 + 1)
    return m


# ---------- правила документов ----------

def load_rules(path=None):
    with open(path or os.path.join(HERE, "rules.json"), encoding="utf-8") as f:
        return json.load(f)["docs"]


def rule_for(rules, doc_path, root=None):
    """Правило ищется по пути от корня репозитория, затем по имени файла без папки:
    переименование папок разделов правила не ломает."""
    root = root or repo_root()
    r = rules.get(rel(root, doc_path).replace(os.sep, "/"))
    if r is None:
        r = rules.get(os.path.basename(doc_path))
    return r


def parse_sections(specs):
    """--section 110-136:index -> [(110, 136, 'index')]"""
    out = []
    for s in specs or []:
        rng, ctx = s.rsplit(":", 1)
        a, b = rng.split("-")
        out.append((int(a), int(b), ctx))
    return out


def heading_sections(lines, headings):
    """{'текст заголовка': ctx} -> диапазоны строк [(с, по, ctx)]: от заголовка, в котором
    есть этот текст, до следующего заголовка того же или более высокого уровня."""
    out = []
    hs = [(i + 1, len(m.group(1)), m.group(2)) for i, l in enumerate(lines)
          for m in [re.match(r'^(#{1,6})\s+(.*)', l)] if m]
    for text, ctx in (headings or {}).items():
        found = False
        for k, (ln, lvl, title) in enumerate(hs):
            if text in title:
                end = len(lines)
                for ln2, lvl2, _ in hs[k + 1:]:
                    if lvl2 <= lvl:
                        end = ln2 - 1
                        break
                out.append((ln, end, ctx))
                found = True
        if not found:
            print(f"ВНИМАНИЕ: заголовок «{text}» не найден — правило раздела не применено", file=sys.stderr)
    return out


def doc_context(doc_path, lines, rules, default=None, sections=None):
    """Умолчание и разделы для документа: из аргументов, иначе из rules.json.
    Возвращает (default, [(с, по, ctx)]) или None, если правила нет и --default не задан."""
    r = rule_for(rules, doc_path)
    if default is None and r is None:
        return None
    d = default if default is not None else r.get("default", "none")
    secs = parse_sections(sections)
    if not sections and r:
        secs = heading_sections(lines, r.get("sections"))
    return d, secs


def ctx_for_line(ln, default, secs):
    cur = default
    for a, b, c in secs:
        if a <= ln <= b:
            cur = c
    return cur


def add_ctx_args(ap):
    ap.add_argument("--default", choices=["index", "run", "none"],
                    help="к чему относятся голые `:N` в начале строки (по умолчанию — из rules.json)")
    ap.add_argument("--section", action="append", metavar="С-ПО:CTX",
                    help="диапазон строк документа с другим умолчанием, напр. 110-136:index; можно повторять")
    ap.add_argument("--rules", help="другой файл правил вместо tools/refs/rules.json")


def docs_from_args(root, rules, files):
    """Файлы из аргументов; без аргументов — все документы из rules.json, найденные в репозитории."""
    if files:
        return files
    found = []
    for dp, dn, fn in os.walk(root):
        dn[:] = [d for d in dn if d not in (".git", "node_modules")]
        for f in fn:
            p = os.path.join(dp, f)
            if rel(root, p).replace(os.sep, "/") in rules or f in rules:
                found.append(p)
    return sorted(found)


def rel(root, p):
    try:
        return os.path.relpath(os.path.abspath(p), root)
    except ValueError:
        return p
