"""Общие части съёмки снимков инструкции: корень репозитория, сборка страницы
(prototypes/sip-setup/index.html + helpers.js + действия) и вызов headless Chrome."""
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PROTO = "prototypes/sip-setup/index.html"
IMG_DIR = "0005 - Прототипы SIP/Прототип раздела SIP/img/14"
GUIDE = "0005 - Прототипы SIP/Прототип раздела SIP/14 - Инструкция по работе с админкой SIP.md"
CHROME = os.environ.get("CHROME", "google-chrome")


def repo_root():
    if os.environ.get("BMS_ROOT"):
        return os.path.abspath(os.environ["BMS_ROOT"])
    r = subprocess.run(["git", "-C", HERE, "rev-parse", "--show-toplevel"], capture_output=True, text=True)
    if r.returncode:
        sys.exit("не нашёл корень git-репозитория: " + r.stderr.strip())
    return r.stdout.strip()


def read(p):
    with open(p, encoding="utf8") as f:
        return f.read()


def base_html(path=None):
    """Текст страницы, в которую вставляются действия: по умолчанию — прототип из рабочего дерева."""
    return read(path or os.path.join(repo_root(), PROTO))


def inject(base, script):
    helpers = read(os.path.join(HERE, "helpers.js"))
    idx = base.rfind("</body>")
    return base[:idx] + script.replace("@@HELPERS@@", helpers) + "\n</body>" + base[idx + 7:]


def shot_page(base, acts):
    """Страница для снимка: анимации выключены; после загрузки — действия, пауза, снять фокус.
    Ошибка в действиях попадает в заголовок вкладки («ERR …»)."""
    return inject(base, '<style>*,*::before,*::after{animation:none!important;transition:none!important}</style>'
                        '<script>@@HELPERS@@\nwindow.addEventListener("load",()=>setTimeout(async()=>{try{' + acts +
                        ';await wait(300);unfocus();}catch(e){document.title="ERR "+e.message;console.log(e)}},400));</script>')


def dbg_page(base, acts, expr):
    return inject(base, '<script>@@HELPERS@@\nwindow.addEventListener("load",()=>setTimeout(async()=>{try{' + acts +
                        ';await wait(300);const r=(()=>{' + expr + '})();document.body.setAttribute("data-dbg",JSON.stringify(r));}'
                        'catch(e){document.body.setAttribute("data-dbg","ERR "+e.message+" "+e.stack)}},400));</script>')


def work_dir(path=None):
    """Папка для собранных страниц: заданная или новая временная."""
    if path:
        os.makedirs(path, exist_ok=True)
        return path
    return tempfile.mkdtemp(prefix="bms-guide-")


def chrome(args):
    try:
        return subprocess.run([CHROME, "--headless=new", "--no-sandbox", "--disable-gpu"] + args,
                              capture_output=True, text=True)
    except FileNotFoundError:
        sys.exit(f"не найден {CHROME}: поставьте Google Chrome или укажите путь в переменной CHROME")


def load_map():
    """map.txt: «имя действия  имя файла в img/14 без .png»."""
    out = {}
    for l in read(os.path.join(HERE, "map.txt")).splitlines():
        if l.strip():
            a, b = l.split()
            out[a] = b
    return out
