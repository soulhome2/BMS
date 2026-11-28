#!/usr/bin/env python3
"""Снимки инструкции 40/14: какие действия на странице прототипа дают каждый снимок.

  tools/guide-shots/defs.py                         # все снимки во временную папку
  tools/guide-shots/defs.py 12-panel-zone 14b-door-log --out /tmp/shots
  tools/guide-shots/defs.py --install               # снять все и положить в img/14
  tools/guide-shots/defs.py --list                  # имена снимков и файлы в img/14

D — словарь «имя: (действия JS, высота окна)». Действия пишутся в acts/ИМЯ.js
(их можно перечитать глазами или отладить через dbg.py), снимки — в --out под этими
же именами. С --install снимок копируется в «0005 - Прототипы SIP/Прототип раздела SIP/img/14» под именем
из map.txt (имя в инструкции); снимки без строки в map.txt не копируются.
Страницы собираются из prototypes/sip-setup/index.html во временной папке.
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
G = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # без __pycache__ в репозитории
sys.path.insert(0, G)
import shots  # noqa: E402

OPEN_P = "const P=n=>{const li=liByName('panel',n);expandTo(li);click(li.querySelector(':scope > .node-content'));return li;};"
OPEN_PM = "const PM=n=>{const li=$$('#treeContainer .tree-node[data-type=\"premise\"]').find(x=>nodeText(x)===n);expandTo(li);click(li.querySelector(':scope > .node-content'));return li;};"
SEC = "const toSec=t=>{const s=$$('#cardSections .detail-section').find(x=>x.textContent.trim().startsWith(t)||(x.querySelector('h3,.section-title')&&x.querySelector('h3,.section-title').textContent.includes(t)));scrollCardTo(s,8);};"
WIZ = ("role('integrator');const st=liByName('addr','Юрловский проезд');expandTo(st);click(st.querySelector(':scope > .node-content'));"
       "menu(st,'add-house-wizard');type($('#wz-hp-num'),'9');const NX=()=>click(mbtn('Далее')||mbtn('Создать'));"
       "const PFX=()=>{change($('#wzScheme'),'prefix');type($('#wzPrefix'),'9');change($('#wzPrefix'),'9');};")

D = {
 '01-overview': ("scope('ob-5');" + OPEN_P + "P('Дверь: Подъезд 1');", 900),
 '02-objects-list': ("role('integrator');scope('list');", 900),
 '03-object-card': ("role('integrator');scope('ob-5');", 1600),
 '04-wizard-step1': (WIZ, 900),
 '05-wizard-step2': (WIZ + "NX();", 900),
 '06-wizard-step3': (WIZ + "NX();NX();", 900),
 '07-wizard-step5': (WIZ + "NX();NX();NX();NX();", 900),
 '08-wizard-preview': (WIZ + "NX();NX();NX();NX();NX();", 900),
 '08b-wizard-conflict': (WIZ + "NX();NX();change($('#wzScheme'),'number');NX();NX();NX();", 900),
 '09-wizard-done': (WIZ + "NX();NX();NX();NX();NX();NX();", 900),
 '02b-new-object': ("role('integrator');scope('list');click($('#newObjectBtn'));await wait(100);$('#modalBody').scrollTop=99999;", 1000),
 '10b-premises-no-residents': (WIZ + "NX();NX();NX();NX();NX();NX();click($('#wzOpenTable'));await wait(200);click(btn('Без жильцов'));", 900),
 '11b-premise-empty': (WIZ + "NX();NX();NX();NX();NX();NX();click($('#wzOpenTable'));await wait(200);click($('#cardSections tbody tr'));", 1300),
 '13b-replace-panel': ("role('integrator');scope('ob-5');" + OPEN_P + "P('Дверь: Подъезд 1 (7Б)');await wait(100);click($('#replacePanelBtn'));type($('#rHost'),'10.0.7.21');click($('#rOk'));await wait(100);$('#modalBody').scrollTop=99999;", 1150),
 '16c-invite-any': ("role('integrator');scope('ob-5');tab('people');click($('#addButton'));await wait(100);type($('#iPremiseSearch'),'7Б 5');await wait(100);click($('[data-pick-premise]'));type($('#iEmail'),'new.tenant@mail.ru');await wait(100);$('#modalBody').scrollTop=0;", 1000),
 '18b-key-write-offer': ("role('integrator');scope('ob-5');tab('people');const pr=$$('#treeContainer .tree-person')[0];click(pr.querySelector('.node-content'));await wait(100);click(btn('Выдать ключ или код'));await wait(100);if($('#kKind'))change($('#kKind'),'code');await wait(100);type($('#kValue'),'5839');click($('#kOk'));", 900),
 '18c-member-delete': ("role('integrator');scope('ob-5');tab('people');const pr=$$('#treeContainer .tree-person')[0];click(pr.querySelector('.node-content'));await wait(100);const row=$$('#cardSections .list-item').find(x=>/Квартира 111/.test(x.textContent));click(row.querySelector('[data-people=\"member-delete\"]'));", 900),
 '10-premises-table': ("role('integrator');scope('ob-5');" + OPEN_PM + "PM('Квартира 5');change($('#fm-callCode'),'');click($('#confirmOk'));"
                       "const r=$$('#treeContainer li').find(li=>/Все помещения/.test(li.textContent));click(r.querySelector('.node-content'));"
                       "click(btn('Без кода вызова'));", 900),
 '11-premise-card': ("role('integrator');scope('ob-5');" + OPEN_PM + "PM('Квартира 5');", 1600),
 '12-panel-zone': ("role('integrator');scope('ob-5');" + OPEN_P + "P('Дверь: Подъезд 1 (7Б)');", 1600),
 '13-panel-connection': ("role('integrator');scope('ob-5');" + OPEN_P + SEC + "P('Дверь: Подъезд 1 (7Б)');toSec('Модель');", 1600),
 '14-panel-door-state': ("role('integrator');scope('ob-5');" + OPEN_P + SEC + "P('Дверь: Подъезд 1 (7Б)');toSec('Открытие двери');", 1600),
 '15-panel-offline': ("role('integrator');scope('ob-1072');" + OPEN_P + "P('Калитка подземного въезда');", 900),
 '16-fleet': ("role('integrator');scope('');tab('equip');const r=$$('#treeContainer li').find(li=>/Все панели/.test(li.textContent));click(r.querySelector('.node-content'));", 900),
 '16b-fleet-status': ("role('integrator');scope('ob-5');tab('equip');const r=$$('#treeContainer li').find(li=>/Все панели/.test(li.textContent));click(r.querySelector('.node-content'));click(btn('Требуют записи'));", 900),
 '17-zone-change': ("role('integrator');scope('ob-5');" + OPEN_P + "P('Дверь: Подъезд 1');const zs=$('#fm-zoneId');change(zs,Array.from(zs.options).find(o=>/Дом:/.test(o.textContent)).value);", 900),
 '18-invite': ("role('integrator');scope('ob-5');" + OPEN_PM + "PM('Квартира 5');click($$('#cardSections button').find(b=>/Пригласить$/.test(b.textContent.trim())));"
               "type($('#iEmail'),'ivanov@mail.ru');", 900),
 '19-import-residents': ("role('integrator');scope('ob-5');tab('people');const r=$$('#treeContainer li').find(li=>/Все жильцы/.test(li.textContent));click(r.querySelector('.node-content'));"
                         "click($$('#cardSections button').find(b=>/Импорт$/.test(b.textContent.trim())));"
                         "type($('#impText'),'email;имя;помещение;роль;с;по\\nnew1@mail.ru;Мария Новикова;дом 7Б / 5;член семьи;;\\nbad-email;Плохой адрес;дом 7Б / 5;;;\\nivanov@mail.ru;;дом 7Б / 6;арендатор;2026-12-01;01.06.2027\\nx@mail.ru;;дом 7Б / 999;;;');"
                         "click(mbtn('Проверить'));await wait(200);$('#modalBody').scrollTop=99999;", 1200),
 '20-person-card': ("role('integrator');scope('ob-5');tab('people');const pr=$$('#treeContainer .tree-person')[0];click(pr.querySelector('.node-content'));", 1200),
 '21-key-issue': ("role('integrator');scope('ob-5');tab('access');click($('#addButton'));change($('#kKind'),'code');", 900),
 '22-key-card': ("role('integrator');scope('ob-5');tab('access');const k=$$('#treeContainer li').find(li=>/Брелок, кв. 111/.test(li.textContent));click(k.querySelector('.node-content')||k);", 1300),
 '23-post-card': ("role('integrator');scope('ob-5');tab('access');click($$('#accessBar button').find(b=>/Консьерж/.test(b.textContent)));"
                  "const k=$$('#treeContainer li').find(li=>/Пост охраны/.test(li.textContent));click(k.querySelector('.node-content')||k);", 1300),
 '24-delete-house': ("role('integrator');scope('ob-5');const h=liByName('house','дом 7А');expandTo(h);menu(h,'delete-node');", 1150),
 '06b-wizard-step4': (WIZ + "NX();NX();NX();await wait(100);click($('#wzNonCodesWhy'));", 900),
 '12b-routes-check': ("role('integrator');scope('ob-5');" + OPEN_P + SEC + "P('Дверь: Подъезд 2');await wait(100);click(act('routes-check'));await wait(300);", 900),
 '14b-door-log': ("role('integrator');scope('ob-5');" + OPEN_P + SEC + "P('Дверь: Подъезд 1 (7Б)');await wait(100);click(act('open-door'));await wait(50);click($('#confirmOk'));await wait(900);click(act('open-door'));await wait(50);click($('#confirmOk'));await wait(900);toSec('Открытие двери');", 900),
 '14c-door-no-http': ("role('integrator');scope('ob-3544');" + OPEN_P + SEC + "P('Дверь: Подъезд 1');await wait(100);toSec('Открытие двери');", 900),
 '20b-sip-client': ("role('integrator');scope('ob-5');tab('people');const pr=$$('#treeContainer .tree-person')[0];click(pr.querySelector('.node-content'));await wait(100);click($('#sipClientAdd'));await wait(100);type($('#scName'),'Zoiper на ноутбуке');click($('#scOk'));", 900),
 '20c-person-devices': ("role('integrator');scope('ob-5');tab('people');const pr=$$('#treeContainer .tree-person')[0];click(pr.querySelector('.node-content'));await wait(100);click($('#sipClientAdd'));await wait(100);type($('#scName'),'Zoiper на ноутбуке');click($('#scOk'));await wait(100);click($('#scDoneBtn'));await wait(100);scrollCardTo($('#sipClientAdd'),420);", 900),
 '22b-key-ended': ("role('integrator');scope('ob-5');tab('access');const k=$$('#treeContainer li').find(li=>/Смирнов Олег/.test(li.textContent));click(k.querySelector('.node-content')||k);", 900),
 '22c-key-still-in': ("role('integrator');scope('ob-5');tab('access');const k=$$('#treeContainer li').find(li=>/Козлов Дмитрий/.test(li.textContent));click(k.querySelector('.node-content')||k);", 900),
 '18d-member-delete-write': ("role('integrator');scope('ob-5');tab('people');const pr=$$('#treeContainer .tree-person')[0];click(pr.querySelector('.node-content'));await wait(100);const row=$$('#cardSections .list-item').find(x=>/Квартира 111/.test(x.textContent));click(row.querySelector('[data-people=\"member-delete\"]'));await wait(100);click($('#confirmOk'));await wait(300);", 900),
 '25-split-house': ("role('integrator');scope('ob-5');const h=liByName('house','дом 7Б');expandTo(h);menu(h,'split-house');await wait(100);document.activeElement.blur();", 1150),
 "29-split-post-password": ("role('integrator');scope('ob-5');const h=liByName('house','дом 7Б');expandTo(h);menu(h,'split-house');await wait(100);const li=$$('#splitAccess .split-acc').find(x=>/Брелок, кв. 111/.test(x.textContent));li.querySelector('input[value=\"copy\"]').checked=true;click($('#mOk'));await wait(200);document.activeElement.blur();", 900),
 "30-key-copy-card": ("role('integrator');scope('ob-5');const h=liByName('house','дом 7Б');expandTo(h);menu(h,'split-house');await wait(100);const li=$$('#splitAccess .split-acc').find(x=>/Брелок, кв. 111/.test(x.textContent));li.querySelector('input[value=\"copy\"]').checked=true;click($('#mOk'));await wait(200);click($('#scDoneBtn'));await wait(200);click($('#writeLater'));await wait(100);scope('ob-5');await wait(100);tab('access');await wait(100);const k=$$('#treeContainer li').find(li=>/Брелок, кв. 111/.test(li.textContent));click(k.querySelector('.node-content')||k);await wait(100);scrollCardTo($('#cardStats'),12);", 900),
 "31-key-block-linked": ("role('integrator');scope('ob-5');const h=liByName('house','дом 7Б');expandTo(h);menu(h,'split-house');await wait(100);const li=$$('#splitAccess .split-acc').find(x=>/Брелок, кв. 111/.test(x.textContent));li.querySelector('input[value=\"copy\"]').checked=true;click($('#mOk'));await wait(200);click($('#scDoneBtn'));await wait(200);click($('#writeNowBtn'));await wait(2500);scope('ob-5');await wait(100);tab('access');await wait(100);const k=$$('#treeContainer li').find(li=>/Брелок, кв. 111/.test(li.textContent));click(k.querySelector('.node-content')||k);await wait(100);click($('#keyBlockToggle'));", 900),
 "32-post-password": ("role('integrator');scope('ob-1239');await wait(100);tab('access');click($('[data-access-view=\"posts\"]'));await wait(100);click($('#addButton'));await wait(100);type($('#cName'),'Пост охраны, корпус 1');$('#cCode').value='9';click($('#cOk'));await wait(200);document.activeElement.blur();", 900),
 "33-sip-client-server": ("role('integrator');scope('ob-5');tab('people');const pr=$$('#treeContainer .tree-person').find(x=>/Иванов Сергей/.test(x.textContent));click(pr.querySelector('.node-content'));await wait(100);click($('#sipClientAdd'));await wait(100);type($('#scName'),'Zoiper на ноутбуке');document.activeElement.blur();", 900),
 "34-revoke-old-password": ("role('integrator');scope('ob-5');const P=n=>{const li=liByName('panel',n);expandTo(li);click(li.querySelector(':scope > .node-content'));return li;};P('Дверь: Подъезд 1 (7Б)');await wait(100);click(act('regen-password'));await wait(50);click($('#confirmOk'));await wait(200);scrollCardTo($('#pwdPrevLine'),260);", 900),
 "35-split-write": ("role('integrator');scope('ob-5');const h=liByName('house','дом 7Б');expandTo(h);menu(h,'split-house');await wait(100);const li=$$('#splitAccess .split-acc').find(x=>/Брелок, кв. 111/.test(x.textContent));li.querySelector('input[value=\"copy\"]').checked=true;click($('#mOk'));await wait(200);click($('#scDoneBtn'));await wait(200);", 900),
 "36-server-change": ("role('cloud');scope('ob-5');tab('people');const OPP=n=>{const pr=$$('#treeContainer .tree-person').find(x=>x.textContent.includes(n));click(pr.querySelector('.node-content'));};const SC=async(n,t)=>{OPP(n);await wait(100);click($('#sipClientAdd'));await wait(100);if($('#scServerPick'))change($('#scServerPick'),'sip1.axxonnet.test');type($('#scName'),t);click($('#scOk'));await wait(100);click($('#scDoneBtn'));await wait(100);};await SC('Козлов Дмитрий','Zoiper Козлова');await SC('Иванов Сергей','Zoiper на ноутбуке');scope('');await wait(50);scope('ob-5');await wait(100);click($('#opsServerBtn'));await wait(200);type($('#svConfirm'),'Отрадное');", 1000),
 "37-ghost-card": ("role('integrator');scope('ob-5');tab('access');await wait(100);const k=$$('#treeContainer li').find(li=>/Брелок, кв. 111/.test(li.textContent));click(k.querySelector('.node-content')||k);await wait(100);click($('#keyDelete'));await wait(100);click($('#confirmOk'));await wait(200);window.__w=$('#modalBody').innerText;click($('#writeLater'));await wait(100);click($('[data-access-filter=\"stale\"]'));await wait(100);const g=$$('#treeContainer li').find(li=>li.dataset.ghost);window.__rows=$$('#treeContainer li').map(x=>x.innerText.replace(/\\n/g,' | '));click(g.querySelector('.node-content')||g);await wait(100);", 900),
 "38-merge-write": ("role('integrator');scope('ob-5');const h=liByName('house','дом 7Б');expandTo(h);menu(h,'split-house');await wait(100);const li=$$('#splitAccess .split-acc').find(x=>/Брелок, кв. 111/.test(x.textContent));li.querySelector('input[value=\"copy\"]').checked=true;click($('#mOk'));await wait(200);click($('#scDoneBtn'));await wait(200);click($('#writeNowBtn'));await wait(2500);\nscope('ob-5');await wait(100);tab('access');await wait(100);const k=$$('#treeContainer li').find(li=>/Брелок, кв. 111/.test(li.textContent));click(k.querySelector('.node-content')||k);await wait(100);click($('#keyCopyIn a, #keyCopyIn [data-goto]'));await wait(200);\nclick($('#keyBlockToggle'));await wait(100);window.__blk=$('#modalBody').innerText;$('#blockLinked').checked=false;click($('#confirmOk'));await wait(200);window.__w1=$('#modalBody')?$('#modalBody').innerText:'';click($('#writeLater'));await wait(100);\ntab('addr');await wait(100);const h2=liByName('house','дом 7Б');expandTo(h2);menu(h2,'merge');await wait(100);change($('#mTarget'),'ob-5');await wait(100);window.__m=$('#modalBody').innerText;click($('#mOk'));await wait(300);", 900),
}

SPLIT = "role('integrator');scope('ob-5');const h=liByName('house','дом 7Б');expandTo(h);menu(h,'split-house');await wait(100);click($('#mOk'));await wait(200);click($('#scDoneBtn'));await wait(200);click($('#writeLater'));await wait(100);"
S7 = "const S7=()=>{const s=$('#scopeSelect');change(s,Array.from(s.options).find(o=>o.textContent.endsWith('Юрловский проезд, дом 7Б')).value);};"
KV = "tab('access');await wait(50);click($('[data-access-view=\"keys\"]'));click($('[data-access-filter=\"all\"]'));await wait(50);"
DEL7A = "scope('ob-5');await wait(100);tab('addr');await wait(50);const h2=liByName('house','дом 7А');expandTo(h2);menu(h2,'delete-node');await wait(100);"
D.update({
 '39-delete-last-house': (SPLIT + DEL7A + "document.activeElement.blur();", 1250),
 '40-delete-last-house-write': (SPLIT + DEL7A + "type($('#delConfirm'),'дом 7А');click($('#delOk'));await wait(7000);", 900),
 '41-keys-table-new-object': (SPLIT + S7 + "S7();await wait(100);" + KV + "click($('#treeContainer .tree-view-row[data-view=\"keys\"]'));await wait(100);click($('[data-tfilter=\"stale\"]'));await wait(100);", 900),
 '42-merge-preview': (SPLIT + S7 + "S7();await wait(100);tab('addr');await wait(100);click(act('merge'));await wait(100);const ms=$('#mTarget');change(ms,Array.from(ms.options).find(o=>o.textContent.startsWith('Отрадное')).value);await wait(100);document.activeElement.blur();const pv=$('#mPreview');if(pv)$('#modalBody').scrollTop=pv.offsetTop-120;", 1000),
 '43-block-copy-write': (SPLIT + S7 + "S7();await wait(100);" + KV + "const k=$$('#treeContainer .tree-access').find(li=>/уборка/.test(li.textContent));click(k.querySelector('.node-content'));await wait(100);click($('#keyBlockToggle'));await wait(100);$('#blockLinked').checked=false;click($('#confirmOk'));await wait(200);", 900),
 '44-delete-copy-write': (SPLIT + S7 + "S7();await wait(100);" + KV + "const k=$$('#treeContainer .tree-access').find(li=>/уборка/.test(li.textContent)&&/копия/.test(li.textContent));click(k.querySelector('.node-content'));await wait(100);click($('#keyDelete'));await wait(100);click($('#confirmOk'));await wait(200);", 900),
 '45-copy-card-stale': (SPLIT + S7 + "S7();await wait(100);" + KV + "const k=$$('#treeContainer .tree-access').find(li=>/уборка/.test(li.textContent));click(k.querySelector('.node-content'));await wait(100);click($('#keyBlockToggle'));await wait(100);$('#blockLinked').checked=false;click($('#confirmOk'));await wait(200);click($('#writeLater'));await wait(200);const c=$$('#treeContainer .tree-access').find(li=>/уборка/.test(li.textContent)&&/копия/.test(li.textContent));click(c.querySelector('.node-content'));await wait(150);", 1100),
})

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("names", nargs="*", help="какие снимки; без имён — все")
    ap.add_argument("--out", help="куда положить PNG (по умолчанию — новая временная папка)")
    ap.add_argument("--install", action="store_true", help="скопировать снимки в img/14 под именами из map.txt")
    ap.add_argument("--jobs", type=int, default=4, help="сколько Chrome одновременно (по умолчанию 4)")
    ap.add_argument("--list", action="store_true", help="показать имена снимков и выйти")
    a = ap.parse_args()
    mp = shots.load_map()
    if a.list:
        for n in D:
            print(n, "->", (mp[n] + ".png") if n in mp else "(в инструкции не используется)")
        return
    names = a.names or list(D)
    unknown = [n for n in names if n not in D]
    if unknown:
        sys.exit("нет таких снимков: " + ", ".join(unknown))
    out = a.out or tempfile.mkdtemp(prefix="bms-shots-")
    os.makedirs(out, exist_ok=True)
    work = tempfile.mkdtemp(prefix="bms-guide-")
    base = os.path.join(work, "base.html")
    with open(base, "w", encoding="utf8") as f:
        f.write(shots.base_html())
    os.makedirs(os.path.join(G, "acts"), exist_ok=True)

    def run(name):
        js, h = D[name]
        p = os.path.join(G, "acts", name + ".js")
        with open(p, "w", encoding="utf8") as f:
            f.write(js)
        r = subprocess.run([sys.executable, os.path.join(G, "snap.py"), name, p, str(h),
                            "--out", out, "--work", work, "--base", base], capture_output=True, text=True)
        return r.stdout.strip() + r.stderr.strip()

    try:
        with ThreadPoolExecutor(a.jobs) as ex:
            for line in ex.map(run, names):
                print(line)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print("снимки:", out)
    if a.install:
        img = os.path.join(shots.repo_root(), shots.IMG_DIR)
        n = 0
        for name in names:
            src = os.path.join(out, name + ".png")
            if name in mp and os.path.exists(src):
                shutil.copyfile(src, os.path.join(img, mp[name] + ".png"))
                n += 1
        print(f"в {shots.IMG_DIR} скопировано {n}")


if __name__ == "__main__":
    main()
