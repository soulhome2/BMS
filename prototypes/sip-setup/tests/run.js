// Поведенческие проверки index.html — модель из
// «10 - Модель географии, помещений и панелей». Запуск:
//   node run.js path/to/index.html
// (на Node 22 до 22.12 — с флагом --experimental-require-module)
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const file = process.argv[2] || path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(file, 'utf8');

const errors = [];
const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'http://localhost/',
  beforeParse(window) {
    window.Element.prototype.scrollIntoView = function() {};
    window.addEventListener('error', e => errors.push('window error: ' + e.message));
  }
});

const w = dom.window;
const d = w.document;

function fail(msg) { errors.push('FAIL: ' + msg); console.log('  FAIL ' + msg); }
function ok(msg) { console.log('  ok   ' + msg); }
function assert(cond, msg) { cond ? ok(msg) : fail(msg); }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const click = (el, what) => {
  if (!el) { fail('нет элемента для клика: ' + what); return; }
  el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
};
const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
const change = (el, v) => {
  if (!el) { fail('нет поля для изменения: ' + v); return; }
  el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true }));
};
const visible = (sel) => Array.from(d.querySelectorAll(sel)).filter(n => !n.classList.contains('hidden'));
const count = (sel) => d.querySelectorAll(sel).length;
const nodes = () => count('#treeContainer .tree-node');
const byType = (t) => count('#treeContainer .tree-node[data-type="' + t + '"]');
const groups = () => count('#treeContainer .tree-group');
const selectable = () => count('#treeContainer .tree-node[data-selectable="1"]');
const fleetRows = () => count('#fleetBody tr');
const pending = () => count('#treeContainer .tree-node.pending-delete');
const undoToast = () => {
  const all = d.querySelectorAll('#toastStack .toast:not([data-closing]) .toast-action');
  return all[all.length - 1] || null;
};
const lastToast = () => {
  const all = d.querySelectorAll('#toastStack .toast:not([data-closing])');
  return all[all.length - 1] || { textContent: '' };
};
const cardType = () => d.getElementById('cardType').textContent;
const cardTitle = () => {
  const input = d.getElementById('cardName');
  return input.classList.contains('hidden') ? d.getElementById('cardStaticName').textContent : input.value;
};
const status = () => d.getElementById('treeStatus').textContent;
const sections = () => d.getElementById('cardSections').textContent;
const stats = () => d.getElementById('cardStats').textContent;
const crumbs = () => d.getElementById('cardBreadcrumb').textContent;
const modalVisible = () => d.getElementById('modalOverlay').classList.contains('visible');
const modalText = () => d.getElementById('modalBody').textContent;
const meta = (key) => d.querySelector('#cardSections [data-meta="' + key + '"]');
const action = (a) => d.querySelector('#cardSections [data-action="' + a + '"]');
const listItems = (key) => count('[data-list-body="' + key + '"] .list-item');
const listNames = (key) => Array.from(d.querySelectorAll('[data-list-body="' + key + '"] .list-item .name')).map(x => x.textContent);
const statValue = (label) => {
  const item = Array.from(d.querySelectorAll('#cardStats .stat-item')).find(s => s.querySelector('.label').textContent === label);
  return item ? item.querySelector('.value').textContent : null;
};
const nodeText = (li) => li.querySelector(':scope > .node-content > .node-text').textContent;
const tip = (li) => li.querySelector(':scope > .node-content').title;
const liByName = (t, name, test) => Array.from(d.querySelectorAll('#treeContainer .tree-node[data-type="' + t + '"]'))
  .find(li => nodeText(li) === name && (!test || test(li))) || null;
const openByName = (t, name, test) => {
  const li = liByName(t, name, test);
  if (!li) { fail('нет узла ' + t + ' «' + name + '»'); return null; }
  click(li.querySelector(':scope > .node-content'), name);
  return li;
};
const within = (text) => (li) => tip(li).includes(text);
// Узел внутри ветки: у подъездов и помещений в подсказке нет адреса,
// поэтому принадлежность ищется по предкам в дереве
const inside = (text) => (li) => {
  let p = li.parentElement && li.parentElement.closest('.tree-node');
  while (p) {
    if (p.dataset.id && nodeText(p).includes(text)) return true;
    p = p.parentElement && p.parentElement.closest('.tree-node');
  }
  return false;
};
const kidNames = (li, t) => li
  ? Array.from(li.querySelectorAll(':scope > ul > .tree-node[data-type="' + t + '"]')).map(nodeText)
  : [];
const hasChip = (li, kind) => !!(li && li.querySelector(':scope > .node-content > .node-chip.' + kind));
const menu = (li, act) => {
  click(li && li.querySelector(':scope > .node-content .btn-more'), 'меню');
  const item = d.querySelector('.node-dropdown.open [data-action="' + act + '"]');
  if (!item) { fail('в меню нет действия ' + act); return; }
  click(item, act);
};
const pickOption = (selectId, test) => {
  const sel = d.getElementById(selectId);
  const opt = Array.from(sel.options).find(o => test(o.textContent));
  if (!opt) { fail('нет варианта в ' + selectId); return null; }
  change(sel, opt.value);
  return opt;
};
const cancelModal = () => click(d.querySelector('[data-modal-cancel]'), 'cancel');
const confirmOk = () => click(d.getElementById('confirmOk'), 'confirmOk');
// Служебное меню — кнопка «Демо» в шапке
const service = (act) => {
  click(d.getElementById('demoBtn'), 'demoBtn');
  const item = d.querySelector('.node-dropdown.open [data-action="' + act + '"]');
  if (!item) { fail('в служебном меню нет ' + act); return; }
  click(item, act);
};
const optionTexts = (sel) => sel ? Array.from(sel.options).map(o => o.textContent) : [];
const peekSipText = (id) => { const el = d.querySelector('#' + id + ' .mono'); return el ? el.textContent : ''; };
const readonlySip = () => { const el = d.querySelector('#cardSections [data-readonly="sipNumber"]'); return el ? el.textContent : ''; };
const RP = inside('дом 14, корп. 2');
// Вкладка «Жильцы»: строки людей, карточки человека и устройства
const peopleTab = () => click(d.querySelector('.tree-tab[data-tab="people"]'), 'вкладка «Жильцы»');
const personRows = () => Array.from(d.querySelectorAll('#treeContainer .tree-person'));
const visiblePeople = () => personRows().filter(li => !li.classList.contains('hidden'));
const personRow = (name) => personRows().find(li => li.querySelector('.node-text').firstChild.textContent === name) || null;
const openPerson = (name) => {
  const li = personRow(name);
  if (!li) { fail('нет жильца «' + name + '»'); return null; }
  click(li.querySelector('.node-content'), name);
  return li;
};
const rowIn = (key, text) => Array.from(d.querySelectorAll('[data-list-body="' + key + '"] .list-item')).find(x => x.textContent.includes(text)) || null;
const callLine = () => { const el = d.getElementById('callLine'); return el ? el.textContent : ''; };
// Таблица парка: имена панелей и текст колонки по номеру (с нуля)
const fleetNames = () => Array.from(d.querySelectorAll('#fleetBody tr td:first-child')).map(td => td.textContent.replace(/^doorbell/, ''));
const fleetCells = (i) => Array.from(d.querySelectorAll('#fleetBody tr')).map(tr => tr.cells[i].textContent.trim());
// Карточка панели: строка показания по id и открытие панели из таблицы парка
const line = (id) => { const el = d.getElementById(id); return el ? el.textContent : ''; };
const openFleet = () => {
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  click(d.querySelector('#treeContainer .tree-view-row'), 'таблица');
  click(d.querySelector('.fleet-filter-btn[data-mode="all"]'), 'filter all');
  type(d.getElementById('fleetSearch'), '');
};
const openPanel = (name, objName) => {
  openFleet();
  const row = Array.from(d.querySelectorAll('#fleetBody tr'))
    .find(tr => tr.cells[0].textContent.replace(/^doorbell/, '') === name && (!objName || tr.cells[1].textContent === objName));
  if (!row) { fail('нет панели «' + name + '» в таблице'); return; }
  click(row, name);
};

// Страница с включённым хранением и снимком в localStorage под ключом key
async function openSnapshot(key, data) {
  const page = html.replace('const PERSIST = false;', 'const PERSIST = true;');
  if (page === html) { fail('в странице нет «const PERSIST = false;» — миграцию не проверить'); return null; }
  const mErrors = [];
  const dom2 = new JSDOM(page, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
    beforeParse(win) {
      win.Element.prototype.scrollIntoView = function() {};
      win.addEventListener('error', e => mErrors.push(e.message));
      win.localStorage.setItem(key, JSON.stringify(data));
    }
  });
  await sleep(300);
  return { w2: dom2.window, d2: dom2.window.document, mErrors: mErrors };
}

// Снимок v12: аккаунты — листья помещений. Страница с включённым хранением
// должна свести его к людям, членствам и устройствам и записать по ключу v14
async function migrationCheck() {
  const v12 = {
    cfg: { realm: 'integrator-123.axxoncloud.local' },
    root: [{ id: 'cn-1', type: 'country', name: 'Россия', meta: { code: 'RU' }, children: [
      { id: 'ad-2', type: 'addr', name: 'Москва', meta: { kind: 'subject', ref: '', atd: [] }, children: [
        { id: 'h-3', type: 'house', name: 'дом 1', meta: { num: '1', ref: '', objectId: 'ob-9' }, children: [
          { id: 'fl-4', type: 'floor', name: 'Этаж 1', meta: { level: 1, title: '' }, children: [
            { id: 'pm-5', type: 'premise', name: 'Квартира 1', meta: { ptype: 'flat', number: '1', callCode: '1', alsoLevels: '' }, children: [
              { id: 'a-6', type: 'account', name: 'Owner@Mail.ru', meta: { sipNumber: '10001', password: 'p1', online: true, blocked: false } },
              { id: 'a-7', type: 'account', name: 'second@mail.ru', meta: { sipNumber: '10002', password: 'p2', online: false, blocked: true } }
            ] },
            { id: 'pm-8', type: 'premise', name: 'Квартира 2', meta: { ptype: 'flat', number: '2', callCode: '2', alsoLevels: '' }, children: [
              { id: 'a-10', type: 'account', name: ' owner@mail.ru ', meta: { sipNumber: '10007', password: 'p3', online: false, blocked: false } }
            ] }
          ] }
        ] }
      ] }
    ] }],
    objects: [{ id: 'ob-9', type: 'object', name: 'Тестовый', meta: { server: 'sip1.axxonnet.test', auto: false, company: '', contract: '' },
      children: [{ id: 'p-11', type: 'panel', name: 'Дверь', meta: { sipNumber: '9001', password: 'z', vendor: 'Beward', model: '', rtsp: '',
        unlock: 'http', ip: '', camId: '', door: '', ptype: 'entry', level: 1, zoneId: 'h-3', online: true, blocked: false, checkedAt: null } }] }],
    bindings: [], customTypes: [], servers: ['sip1.axxonnet.test'], scopeId: null,
    sipSeq: { panel: 9001, account: 10007 }
  };
  const opened = await openSnapshot('sip-setup-v12', v12);
  if (!opened) return;
  const { w2, d2, mErrors } = opened;
  const c2 = (el) => el && el.dispatchEvent(new w2.MouseEvent('click', { bubbles: true }));
  assert(!mErrors.length, 'снимок v12 открылся без ошибок' + (mErrors.length ? ': ' + mErrors.join('; ') : ''));
  assert(!d2.querySelector('#treeContainer .tree-node[data-type="account"]') &&
    d2.querySelectorAll('#treeContainer .tree-node[data-type="premise"]').length === 2, 'аккаунтов в дереве нет, помещения на месте');
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v15') || 'null');
  assert(!!saved && Array.isArray(saved.people) && !JSON.stringify(saved.root).includes('"account"'),
    'сведённый снимок записан по ключу sip-setup-v15, без аккаунтов');
  if (!saved) return;
  assert(saved.people.length === 2 && saved.people.map(p => p.email).sort().join(',') === 'owner@mail.ru,second@mail.ru',
    'одинаковый email без учёта регистра и пробелов — один человек: ' + saved.people.map(p => p.email).join(', '));
  const owner = saved.people.find(p => p.email === 'owner@mail.ru');
  const roles = saved.members.map(m => m.premiseId + ':' + (m.personId === owner.id ? 'owner@' : 'second@') + m.role + ':' + (m.until || '∞')).sort();
  assert(roles.join(',') === 'pm-5:owner@owner:∞,pm-5:second@family:∞,pm-8:owner@owner:∞',
    'первый в помещении — владелец, второй — член семьи, бессрочно: ' + roles.join(', '));
  const devs = saved.devices.map(x => x.sipNumber + (x.disabled ? '-off' : '') + ':' + x.os).sort();
  assert(devs.join(',') === '10001:,10002-off:,10007:',
    'устройство на каждый аккаунт, SIP-номер сохранён, блокировка стала отключением, ОС неизвестна: ' + devs.join(', '));
  assert(saved.sipSeq.device === 10007 && saved.sipSeq.account === undefined, 'счётчик номеров перешёл на устройства: ' + JSON.stringify(saved.sipSeq));
  c2(d2.querySelector('.tree-tab[data-tab="people"]'));
  assert(d2.querySelectorAll('#treeContainer .tree-person').length === 2, 'во вкладке «Жильцы» два человека');
  const ownerRow = Array.from(d2.querySelectorAll('#treeContainer .tree-person')).find(li => li.textContent.includes('owner@mail.ru'));
  assert(!!ownerRow && ownerRow.textContent.includes('2 помещения') && ownerRow.textContent.includes('2 устройства'),
    'у owner@mail.ru два помещения и два устройства: ' + (ownerRow ? ownerRow.textContent : '—'));
  c2(ownerRow && ownerRow.querySelector('.node-content'));
  assert(d2.getElementById('cardSections').textContent.includes('ОС неизвестна'), 'в карточке сказано, что ОС неизвестна');
  w2.close();
}

// Снимок v13: панель со старыми полями — IP, модель свободным текстом, RTSP,
// ID камеры, door. Миграция раскладывает их по новым полям без потерь и
// ставит «нужно записать: перенесено из старой версии»
async function migrationV13Check() {
  const panel = (id, name, meta) => ({ id: id, type: 'panel', name: name, children: [], meta: Object.assign({
    password: 'z', ptype: 'entry', level: 1, zoneId: 'h-3', blocked: false, checkedAt: '09:15' }, meta) });
  const v13 = {
    cfg: { realm: 'integrator-123.axxoncloud.local' },
    root: [{ id: 'cn-1', type: 'country', name: 'Россия', meta: { code: 'RU' }, children: [
      { id: 'ad-2', type: 'addr', name: 'Москва', meta: { kind: 'subject', ref: '', atd: [] }, children: [
        { id: 'h-3', type: 'house', name: 'дом 1', meta: { num: '1', ref: '', objectId: 'ob-9' }, children: [
          { id: 'fl-4', type: 'floor', name: 'Этаж 1', meta: { level: 1, title: '' }, children: [
            { id: 'pm-5', type: 'premise', name: 'Квартира 1', meta: { ptype: 'flat', number: '1', callCode: '1', alsoLevels: '' }, children: [] }
          ] },
          panel('p-12', 'Калитка дома', { sipNumber: '9002', vendor: 'BAS-IP', model: 'BAS-IP X-99', rtsp: 'rtsp://10.0.0.10:554/custom',
            unlock: 'DTMF (#)', ip: '10.0.0.10', camId: '', door: '', online: false })
        ] }
      ] }
    ] }],
    objects: [{ id: 'ob-9', type: 'object', name: 'Тестовый', meta: { server: 'sip1.axxonnet.test', auto: false, company: '', contract: '' },
      children: [panel('p-11', 'Въезд', { sipNumber: '9001', vendor: 'Beward', model: 'Beward DKS-15374', rtsp: 'rtsp://10.0.0.9/av0_0',
        unlock: 'HTTP/CGI', ip: '10.0.0.9', camId: 'CAM-01', door: 'main-door-1', online: true })] }],
    bindings: [], customTypes: [], servers: ['sip1.axxonnet.test'], scopeId: null,
    people: [], members: [], devices: [],
    sipSeq: { panel: 9002, device: 10000 }
  };
  const opened = await openSnapshot('sip-setup-v13', v13);
  if (!opened) return;
  const { w2, d2, mErrors } = opened;
  const c2 = (el) => el && el.dispatchEvent(new w2.MouseEvent('click', { bubbles: true }));
  assert(!mErrors.length, 'снимок v13 открылся без ошибок' + (mErrors.length ? ': ' + mErrors.join('; ') : ''));
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v15') || 'null');
  assert(!!saved, 'снимок v13 прочитан и записан по ключу sip-setup-v15');
  if (!saved) return;
  const p11 = saved.objects[0].children[0].meta;
  const p12 = saved.root[0].children[0].children[0].children[1].meta;
  assert(p11.host === '10.0.0.9' && p11.modelId === 'beward-dks15374' && p11.vmsAccessPoint === 'CAM-01' && p11.unlock === 'http' &&
    p11.legacy && p11.legacy.door === 'main-door-1' && !p11.legacy.rtsp,
    'IP → адрес, модель сопоставлена со справочником, ID камеры → cameraAccessPoint, door сохранён: ' + JSON.stringify(p11.legacy));
  assert(['ip', 'model', 'rtsp', 'camId', 'door'].every(k => !(k in p11)), 'старых полей у панели больше нет');
  assert(p11.written === null && p11.writeNote === 'перенесено из старой версии' && p11.online === true,
    'записанного ещё нет — «перенесено из старой версии», регистрация сохранена');
  assert(p12.modelId === '' && p12.legacy.model === 'BAS-IP X-99' && p12.legacy.rtsp === 'rtsp://10.0.0.10:554/custom' &&
    p12.unlock === 'dtmf' && p12.online === false, 'модель не из справочника — не выбрана, прежний текст и поток сохранены');
  const panelLi = (name) => Array.from(d2.querySelectorAll('#treeContainer .tree-node[data-type="panel"]'))
    .find(li => li.querySelector('.node-text').textContent === name);
  c2(d2.querySelector('.tree-tab[data-tab="equip"]'));
  c2(panelLi('Въезд') && panelLi('Въезд').querySelector('.node-content'));
  const sec2 = () => d2.getElementById('cardSections').textContent;
  const ln = (id) => { const el = d2.getElementById(id); return el ? el.textContent : ''; };
  assert(ln('writeLine').includes('нужно записать: перенесено из старой версии') && ln('sipLine').startsWith('есть') &&
    ln('rtspUrl') === 'rtsp://10.0.0.9/av0_0', 'карточка перенесённой панели: нужно записать, регистрация есть, поток по шаблону');
  c2(panelLi('Калитка дома') && panelLi('Калитка дома').querySelector('.node-content'));
  assert(sec2().includes('Модель не выбрана: в прежней версии было указано «BAS-IP X-99»') &&
    sec2().includes('rtsp://10.0.0.10:554/custom'), 'предупреждение «модель не выбрана» с прежним текстом и прежний поток в карточке');
  w2.close();
}

// Снимок v14: ключей, кодов и постов консьержа ещё нет, в записанном в
// панель — тоже. Пустой список не изменение: записанные панели остаются
// «записано», сохранённый v15 получает пустые списки
async function migrationV14Check() {
  const first = await openSnapshot('sip-setup-none', {});
  if (!first) return;
  const v15 = JSON.parse(first.w2.localStorage.getItem('sip-setup-v15') || 'null');
  first.w2.close();
  if (!v15) { fail('демо не сохранилось по ключу sip-setup-v15 — снимок v14 не собрать'); return; }
  delete v15.accessKeys;
  delete v15.concierges;
  const strip = (n) => {
    // в записанном и в том, что демо-панель «держит» у себя
    [n.type === 'panel' && n.meta.written, n.type === 'panel' && n.meta.demo && n.meta.demo.sip].forEach(cfg => {
      if (cfg) { delete cfg.keys; delete cfg.concierge; }
    });
    (n.children || []).forEach(strip);
  };
  v15.root.concat(v15.objects).forEach(strip);
  const opened = await openSnapshot('sip-setup-v14', v15);
  if (!opened) return;
  const { w2, d2, mErrors } = opened;
  const c2 = (el) => el && el.dispatchEvent(new w2.MouseEvent('click', { bubbles: true }));
  assert(!mErrors.length, 'снимок v14 открылся без ошибок' + (mErrors.length ? ': ' + mErrors.join('; ') : ''));
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v15') || 'null');
  assert(!!saved && Array.isArray(saved.accessKeys) && !saved.accessKeys.length && Array.isArray(saved.concierges) && !saved.concierges.length,
    'снимок v14 записан по ключу sip-setup-v15 — ключей, кодов и постов нет, списки пустые');
  c2(d2.querySelector('.tree-tab[data-tab="equip"]'));
  c2(d2.querySelector('#treeContainer .tree-view-row'));
  c2(d2.querySelector('.fleet-filter-btn[data-mode="write"]'));
  const names = Array.from(d2.querySelectorAll('#fleetBody tr td:first-child')).map(td => td.textContent.replace(/^doorbell/, '')).sort();
  assert(names.join(' | ') === 'Главный въезд (Сити Бэй) | Калитка подземного въезда | Тамбурная дверь 5-го этажа | дом 7Б — входная группа',
    'пустые ключи и консьерж — не изменение: требуют записи те же четыре панели, что до шага 4: ' + names.join(' | '));
  c2(d2.querySelector('.tree-tab[data-tab="access"]'));
  assert(d2.getElementById('treeContainer').textContent.includes('Ключей и кодов нет'), 'вкладка «Доступ» пустая');
  w2.close();
}

(async function main() {
  const t0 = Date.now();
  const search = d.getElementById('searchInput');
  const scopeSelect = d.getElementById('scopeSelect');

  console.log('— стартовое состояние —');
  assert(nodes() === 1196, 'адресное дерево отрисовано: ' + nodes() + ' узлов (1175 узлов + 21 полка панелей)');
  assert(byType('country') === 2 && byType('addr') === 19, 'две страны и 19 элементов адреса: ' + byType('country') + '/' + byType('addr'));
  assert(byType('object') === 0, 'объекты обслуживания в адресное дерево не входят');
  const tabs = Array.from(d.querySelectorAll('.tree-tab')).map(b => b.textContent.trim().split(/\s+/).pop());
  assert(tabs.join(',') === 'Адреса,Оборудование,Жильцы,Доступ' && Array.from(d.querySelectorAll('.tree-tab')).every(b => b.tagName === 'BUTTON'),
    'вкладок четыре — «Адреса», «Оборудование», «Жильцы» и «Доступ»: ' + tabs.join(', '));
  assert(byType('house') === 9 && byType('entrance') === 16, 'девять домов и 16 подъездов');
  assert(byType('premise') === 814 && byType('account') === 0, 'помещений 814, дерево кончается помещением — листа «аккаунт» нет: ' +
    byType('premise') + '/' + byType('account'));
  assert(byType('panel') === 21, 'в адресах 21 панель — панели территории живут на объектах: ' + byType('panel'));
  assert(cardType() === 'Страна · профиль RU' && cardTitle() === 'Россия', 'сверху дерева страна — адресный корень: ' + cardType());
  assert(status().includes('7 объектов') && status().includes('814 помещений') && status().includes('26 панелей') &&
    status().includes('804 жильца') && status().includes('805 устройств') && !/аккаунт/i.test(status()),
    'статус-бар считает объекты, помещения, жильцов, устройства и панели: ' + status());

  console.log('— шапка и служебное меню —');
  const topBar = d.querySelector('.top-bar');
  assert(!d.getElementById('cfgSip') && !topBar.textContent.includes('SIP-сервер') && !topBar.textContent.includes('Realm'),
    'в шапке нет «SIP-сервер по умолчанию» и общего Realm');
  assert(!topBar.querySelector('#provisionBtn, #resetBtn') && !topBar.textContent.includes('Провижининг') && !topBar.textContent.includes('Сброс'),
    'отдельных кнопок выгрузки и сброса в шапке нет — они в меню «Демо»');
  assert(!d.getElementById('serviceBtn') && !d.querySelector('#treePanel .tree-footer button'),
    'шестерёнки внизу левой панели больше нет');
  const svc = d.getElementById('demoBtn');
  const setBtn = d.getElementById('settingsBtn');
  const iconOf = (el) => el ? el.querySelector('.material-symbols-outlined').textContent : '';
  assert(!!svc && topBar.contains(svc) && svc.textContent.includes('Демо') && iconOf(svc) === 'science',
    'в шапке заметная кнопка «Демо» с иконкой science: ' + (svc ? svc.textContent.replace(/\s+/g, ' ').trim() : '—'));
  assert(!!setBtn && topBar.contains(setBtn) && setBtn.textContent.includes('Настройки') && iconOf(setBtn) === 'settings',
    'и кнопка «Настройки» с иконкой settings');
  const actionsOrder = Array.from(d.querySelectorAll('.top-bar-actions > button')).map(b => b.id);
  assert(actionsOrder.join(',') === 'settingsBtn,demoBtn,themeBtn', 'порядок справа: Настройки, Демо, тема: ' + actionsOrder.join(','));
  assert(Array.from(d.querySelectorAll('.top-bar .material-symbols-outlined')).filter(i => i.textContent === 'settings').length === 1,
    'иконка settings в шапке одна — только у «Настройки»');
  assert(!!svc.getAttribute('aria-label') && !!svc.title && !!setBtn.getAttribute('aria-label') && !!setBtn.title,
    'у обеих кнопок есть aria-label и title — на узкой ширине остаются только иконки');
  click(svc, 'demoBtn');
  const svcMenu = d.querySelector('.node-dropdown.open');
  assert(!!svcMenu && svcMenu.textContent.includes('Служебное (демо)') &&
    svcMenu.textContent.includes('Выгрузка SIP-учёток (демо)') && svcMenu.textContent.includes('Сбросить демо-данные') &&
    !!svcMenu.querySelector('[data-action="service-export"]') && !!svcMenu.querySelector('[data-action="service-reset"]'),
    'в меню «Демо» выгрузка и сброс демо-данных: ' + (svcMenu ? svcMenu.textContent : '—'));
  assert(svc.getAttribute('aria-expanded') === 'true', 'кнопка отмечена раскрытой');
  click(svc, 'demoBtn закрыть');
  assert(!d.querySelector('.node-dropdown.open') && svc.getAttribute('aria-expanded') === 'false', 'повторный клик закрывает меню');

  console.log('— демо-данные: SIP-номера без дублей —');
  service('service-export');
  const demoLines = d.querySelectorAll('#modalBody textarea')[1].value.split('\n').filter(Boolean);
  // Строка сводки: «номер@realm  вид «имя»  …  [сервер]». Устройство человека с
  // помещениями на двух серверах выгружается на оба — это одна учётка, не дубль
  const owners = new Map();
  demoLines.forEach(l => {
    const num = l.split('@')[0];
    const who = l.split('  ')[1];
    if (!owners.has(num)) owners.set(num, new Set());
    owners.get(num).add(who);
  });
  const demoDupes = Array.from(owners.entries()).filter(e => e[1].size > 1).map(e => e[0]);
  assert(owners.size === 26 + 805 + 2 && demoDupes.length === 0,
    'в демо ' + owners.size + ' SIP-номеров (26 панелей, 805 устройств и 2 поста консьержа), чужих дублей ' + demoDupes.length +
    (demoDupes.length ? ': ' + demoDupes.slice(0, 5).join(', ') : ''));
  assert(!owners.has('7101') && !owners.has('4401') && !owners.has('4402'),
    'прежние дубли 7101 и 4401/4402 ушли: номера выданы из диапазонов');
  const devLines = demoLines.filter(l => l.includes(' устройство «'));
  assert(devLines.length && devLines.every(l => { const v = Number(l.split('@')[0]); return v >= 10001 && v <= 89999; }) &&
    !demoLines.some(l => /аккаунт/i.test(l)), 'учётки жильцов — устройства из диапазона 10001–89999, аккаунтов нет');
  const iphone = devLines.filter(l => l.includes('«iPhone 15»') && l.includes('Иванов Сергей'));
  assert(iphone.length === 2 && iphone.some(l => l.includes('[sip1.axxonnet.test]')) && iphone.some(l => l.includes('[sip2.axxonnet.test]')),
    'телефон Иванова — на обоих серверах его помещений: ' + iphone.length);
  cancelModal();

  console.log('— вкладка «Жильцы»: люди объекта, поиск, пометки —');
  peopleTab();
  assert(d.querySelector('.tree-tab.active').dataset.tab === 'people' && byType('premise') === 0 && personRows().length === 804,
    'вкладка «Жильцы» — список людей вместо дерева: ' + personRows().length);
  assert(d.getElementById('treePanel').classList.contains('lens-people') &&
    w.getComputedStyle(d.querySelector('.tree-toolbar')).display === 'none', 'панели выделения во вкладке нет — людей пачкой не удаляют');
  assert(status().includes('804 жильца') && status().includes('805 устройств') && status().includes('1 отключено') &&
    status().includes('1 без устройств'), 'строка состояния вкладки — жильцы и устройства: ' + status());
  const ivRow = personRow('Иванов Сергей');
  assert(!!ivRow && ivRow.textContent.includes('ivanov@mail.ru') && ivRow.textContent.includes('4 помещения') &&
    ivRow.textContent.includes('2 устройства'), 'у человека — email, число помещений и устройств: ' + (ivRow ? ivRow.textContent : '—'));
  assert(personRow('Смирнов Олег').textContent.includes('все сроки истекли'), 'гость с истёкшим сроком помечен');
  assert(personRow('Новикова Елена').textContent.includes('приглашён') && personRow('Новикова Елена').textContent.includes('0 устройств'),
    'приглашённая без устройств помечена');
  assert(!personRow('Иванов Сергей').querySelector('.node-chip'), 'у действующего жильца пометок нет');
  type(search, 'иванов');
  assert(visiblePeople().length === 1 && visiblePeople()[0] === personRow('Иванов Сергей'), 'поиск по имени: ' + visiblePeople().length);
  type(search, 'PETROVA');
  assert(visiblePeople().length === 2, 'поиск по email без учёта регистра — обе Петровы: ' + visiblePeople().length);
  click(d.getElementById('searchClear'), 'searchClear');
  assert(search.placeholder.includes('имя или email'), 'подсказка поиска — по имени и email');

  console.log('— вкладка «Жильцы» учитывает объект —');
  const scopeTo = (name) => change(scopeSelect, Array.from(scopeSelect.options).find(o => o.textContent.endsWith(name)).value);
  scopeTo('Отрадное');
  assert(d.querySelector('.tree-tab.active').dataset.tab === 'people' && personRows().length === 247,
    'в «Отрадном» 247 жильцов: ' + personRows().length);
  assert(!!personRow('Иванов Сергей') && !!personRow('Козлов Дмитрий') && !personRow('Сидоров Пётр'),
    'Иванов и арендатор Козлов здесь, Сидоров из «Раменки-парк» — нет');
  assert(status().includes('Отрадное') && status().includes('247 жильцов'), 'строка состояния — по объекту: ' + status());
  scopeTo('Раменки-парк');
  assert(!!personRow('Сидоров Пётр') && !personRow('Иванов Сергей') && personRows().length === 33,
    'в «Раменки-парк» Сидоров, Иванова нет: ' + personRows().length);
  scopeTo('CityBay (Сити Бэй)');
  assert(!!personRow('Иванов Сергей'), 'Иванов виден и в CityBay — одна запись в двух объектах');
  change(scopeSelect, '');
  assert(personRows().length === 804, 'все объекты — все жильцы');

  console.log('— карточка человека: членства и устройства —');
  openPerson('Сидоров Пётр');
  assert(cardType() === 'Жилец' && cardTitle() === 'Сидоров Пётр' && d.getElementById('cardSub').textContent === 'sidorov@mail.ru',
    'карточка жильца: имя и email');
  assert(personRow('Сидоров Пётр').classList.contains('active'), 'строка человека подсвечена');
  assert(d.getElementById('personEmail').textContent === 'sidorov@mail.ru' && !d.querySelector('#cardSections input[data-meta]'),
    'email только для чтения — это вход в приложение');
  assert(listNames('pmembers').sort().join(',') === 'Квартира 5,Кладовая 5,Машиноместо 118',
    'один человек — квартира, машиноместо и кладовая: ' + listNames('pmembers').join(', '));
  assert(statValue('Помещений') === '3' && statValue('Действуют') === '3' && statValue('Устройств') === '2' && statValue('Включено') === '1',
    'счётчики: 3 помещения, 2 устройства, включено одно');
  const lost = rowIn('pdevices', 'iPhone 13');
  assert(!!lost && lost.textContent.includes('отключено') && lost.textContent.includes('iOS') && /SIP 1\d{4}/.test(lost.textContent) &&
    lost.textContent.includes('push с') && lost.textContent.includes('был на связи 02.11.2026 в 19:40'),
    'отключённый телефон: ОС, SIP, push, последний контакт: ' + (lost ? lost.textContent : '—'));
  assert(!/онлайн|офлайн/i.test(sections()), 'у устройств «был на связи», а не онлайн/офлайн');
  assert(!d.querySelector('#cardSections [data-action="add-device"]') && sections().includes('администратор его не добавляет'),
    'устройство администратор не добавляет — оно появляется само');
  const nameInput = d.getElementById('personName');
  assert(!!nameInput && !!d.querySelector('label[for="personName"]'), 'у поля имени есть label');
  change(nameInput, 'Сидоров Пётр Ильич');
  assert(cardTitle() === 'Сидоров Пётр Ильич' && !!personRow('Сидоров Пётр Ильич'), 'имя правится, список обновился');
  change(d.getElementById('personName'), 'Сидоров Пётр');
  click(rowIn('pmembers', 'Машиноместо 118'), 'машиноместо');
  assert(d.querySelector('.tree-tab.active').dataset.tab === 'addr' && cardType() === 'Помещение' && cardTitle() === 'Машиноместо 118' &&
    !!d.querySelector('#treeContainer .tree-node.active[data-type="premise"]'), 'помещение из карточки человека открывается в дереве');
  assert(rowIn('members', 'Сидоров Пётр') && callLine().includes('Вызов уйдёт на 1 устройство 1 человека'),
    'на машиноместо звонят только на включённый телефон: ' + callLine());

  console.log('— отключение и включение устройства —');
  click(rowIn('members', 'Сидоров Пётр'), 'к человеку');
  assert(d.querySelector('.tree-tab.active').dataset.tab === 'people' && cardTitle() === 'Сидоров Пётр', 'ссылка на человека открывает его карточку');
  const lostBtn = rowIn('pdevices', 'iPhone 13').querySelector('[data-people="device-toggle"]');
  assert(lostBtn.tagName === 'BUTTON' && lostBtn.textContent.includes('Включить'), 'у отключённого — кнопка «Включить»');
  click(lostBtn, 'включить');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Включить устройство?' &&
    d.getElementById('confirmText').textContent.includes('снова будет получать звонки и push'), 'включение спрашивает подтверждение');
  confirmOk();
  assert(!rowIn('pdevices', 'iPhone 13').textContent.includes('отключено') && statValue('Включено') === '2' &&
    lastToast().textContent.includes('включено'), 'устройство включено');
  click(rowIn('pdevices', 'iPhone 13').querySelector('[data-people="device-toggle"]'), 'отключить');
  const offText = d.getElementById('confirmText').textContent;
  assert(d.getElementById('modalTitle').textContent === 'Отключить устройство?' && offText.includes('перестанет получать звонки и push') &&
    offText.includes('SIP-учётка') && offText.includes('Остальные устройства человека продолжат работать'),
    'отключение объясняет последствия: ' + offText);
  cancelModal();
  assert(statValue('Включено') === '2', 'отмена — устройство работает');
  click(rowIn('pdevices', 'iPhone 13').querySelector('[data-people="device-toggle"]'), 'отключить');
  confirmOk();
  assert(rowIn('pdevices', 'iPhone 13').textContent.includes('отключено') && statValue('Включено') === '1' &&
    !rowIn('pdevices', 'iPhone 16').textContent.includes('отключено'), 'потерянный отключён, второй телефон работает');

  console.log('— общий планшет —');
  openPerson('Петрова Анна');
  const ipad = rowIn('pdevices', 'iPad');
  assert(!!ipad && ipad.textContent.includes('общее: ещё Петрова Галина'), 'в карточке человека видно, что планшет общий');
  click(ipad, 'планшет');
  assert(cardType() === 'Планшет жильца' && statValue('Записей на устройстве') === '2' &&
    listNames('dpeople').join(',') === 'Петрова Анна,Петрова Галина', 'в карточке устройства — чьи записи открыты: ' + listNames('dpeople').join(', '));
  assert(sections().includes('Общее устройство') && readonlySip().startsWith('1') && !meta('sipNumber'),
    'SIP-номер устройства только для чтения, сказано, что устройство общее');
  click(Array.from(d.querySelectorAll('#cardBreadcrumb [data-people="person"]')).find(a => a.textContent === 'Петрова Галина'), 'к Галине');
  assert(cardTitle() === 'Петрова Галина' && listItems('pdevices') === 1, 'по ссылке — карточка второй хозяйки планшета');
  click(rowIn('pmembers', 'Квартира 112'), 'кв. 112');
  assert(listItems('members') === 2 && callLine().includes('Вызов уйдёт на 2 устройства 2 человек'),
    'в кв. 112 две Петровы: телефон Анны и общий планшет — планшет считается один раз: ' + callLine());
  openByName('country', 'Россия');

  console.log('— профиль страны: данные, а не код —');
  assert(sections().includes('Профиль страны · RU'), 'в карточке страны показан профиль');
  assert(sections().includes('ГАР · ключ: ГУИД ГАР'), 'реестр и ключ из профиля');
  assert(sections().includes('Виды адреса по порядку') && sections().includes('только навигация'),
    'виды адреса с признаком «печатается / только навигация»');
  assert(!d.getElementById('newTypeName') && !sections().includes('Машиноместо') && !sections().includes('Этажная дверь') &&
    !Array.from(d.querySelectorAll('#cardSections .section-title')).some(t => /Типы (помещений|панелей)/.test(t.textContent)),
    'блоков «Типы помещений» и «Типы панелей» в карточке страны нет');
  const typesLink = d.getElementById('countryTypesLink');
  assert(!!typesLink && typesLink.textContent === 'Типы помещений и панелей — в настройках установки',
    'вместо них одна строка со ссылкой в настройки установки');

  console.log('— элементы адреса: один тип узла, вид из профиля —');
  openByName('addr', 'Москва');
  assert(cardType() === 'Субъект РФ', 'у элемента адреса в шапке его вид: ' + cardType());
  assert(listItems('addrs') === 3, 'в Москве три муниципальных округа, без административных уровней: ' + listItems('addrs'));
  openByName('addr', 'Раменки');
  assert(cardType().startsWith('Муниципальный округ'), 'Раменки — муниципальный округ: ' + cardType());
  assert(meta('atd').value === 'ЗАО', 'административный округ — метка на узле, а не уровень: ' + meta('atd').value);
  assert(sections().includes('только навигация'), 'муниципальный округ в адресную строку не печатается');
  assert(!!meta('ref').value, 'у элемента адреса своя ссылка на ГАР');
  const kindOptions = Array.from(meta('kind').options).map(o => o.textContent);
  assert(!kindOptions.includes('Субъект РФ') && kindOptions.includes('Город'),
    'вид ограничен порядком: не выше родителя: ' + kindOptions.join(', '));
  type(search, 'ЗАО');
  const shownAddr = visible('#treeContainer .tree-node[data-type="addr"]').map(nodeText);
  assert(shownAddr.includes('Раменки') && !shownAddr.includes('Отрадное'), 'по метке АТД находится узел: ' + shownAddr.join(', '));
  click(d.getElementById('searchClear'), 'searchClear');

  openByName('addr', 'Москва');
  click(action('add-addr'), 'добавить элемент адреса в Москву');
  pickOption('mKind', t => t.startsWith('Муниципальный округ'));
  d.getElementById('mName').value = 'Раменки';
  click(d.getElementById('mOk'), 'дубль Раменки');
  assert(d.getElementById('mErr').textContent.includes('уже есть'), 'пара «вид + имя» уникальна в родителе: ' + d.getElementById('mErr').textContent);
  d.getElementById('mName').value = 'Москва';
  click(d.getElementById('mOk'), 'Москва в Москве');
  assert(d.getElementById('mErr').textContent.includes('совпадает с родителем'), 'Москва → Москва не заводится: ' + d.getElementById('mErr').textContent);
  d.getElementById('mName').value = 'Хорошёво-Мнёвники';
  click(d.getElementById('mOk'), 'новый округ');
  assert(!modalVisible() && cardType().startsWith('Муниципальный округ') && byType('addr') === 20, 'новый элемент адреса создан');
  assert(!d.querySelector('#cardSections [data-meta="ref"]').value && sections().includes('нет в реестре'),
    'без ГУИД узел помечен «нет в реестре»');
  assert(!!d.querySelector('#treeContainer .tree-node.active .node-chip.reg'), 'и в дереве у него чип «нет в реестре»');

  console.log('— дом: номер из полей, адрес по шаблону, объект по ссылке —');
  openByName('house', 'дом 14, корп. 2');
  assert(cardType() === 'Дом' && cardTitle() === 'дом 14, корп. 2', 'карточка дома: ' + cardTitle());
  assert(d.getElementById('cardName').classList.contains('hidden'), 'имя дома вручную не правится — оно из полей');
  assert(meta('num').value === '14' && meta('korpus').value === '2', 'номер и корпус — раздельные поля');
  assert(sections().includes('Москва, Мичуринский проспект, дом 14, корп. 2'),
    'адрес для печати без муниципального округа: Москва, Мичуринский проспект, дом 14, корп. 2');
  assert(crumbs().includes('Россия') && crumbs().includes('Раменки') && crumbs().includes('Раменки-парк'),
    'в крошках весь адрес и объект обслуживания: ' + crumbs());
  assert(listNames('hfloors').includes('Этаж −1'), 'паркинг −1 — этаж прямо в доме, вне подъезда');
  click(Array.from(d.querySelectorAll('#cardSections .crumb-link')).find(a => a.textContent === 'Раменки-парк'), 'ссылка на объект');
  assert(cardType() === 'Объект обслуживания' && d.querySelector('.tree-tab.active').dataset.tab === 'addr',
    'объект открывается карточкой, вкладка «Адреса» остаётся');
  openByName('house', 'дом 14, корп. 2');
  change(meta('stroenie'), '3');
  assert(cardTitle() === 'дом 14, корп. 2, стр. 3', 'имя дома пересобралось из полей: ' + cardTitle());
  change(meta('stroenie'), '');
  change(meta('num'), '');
  assert(meta('num').value === '14' && lastToast().textContent.includes('обязательно'), 'номер дома обязателен');

  console.log('— этажи: уровень — число, −1 ниже входа —');
  const floorOrder = kidNames(liByName('entrance', 'Подъезд 1', RP), 'floor');
  assert(floorOrder[0] === 'Этаж 1' && floorOrder[8] === 'Этаж 9', 'этажи идут по уровню: ' + floorOrder.join(', '));
  openByName('house', 'дом 14, корп. 2');
  click(action('add-floor'), 'этаж в дом');
  d.getElementById('mLevel').value = '-1';
  click(d.getElementById('mOk'), 'дубль −1');
  assert(d.getElementById('mErr').textContent.includes('уже есть'), 'уровень −1 без названия уже занят');
  d.getElementById('mLevel').value = '-2';
  click(d.getElementById('mOk'), 'этаж −2');
  assert(cardTitle() === 'Этаж −2', 'создан этаж −2: ' + cardTitle());
  const direct = kidNames(liByName('house', 'дом 14, корп. 2'), 'floor');
  assert(direct.join(',') === 'Этаж −2,Этаж −1', '−2 стоит ниже −1, а не после: ' + direct.join(','));
  openByName('floor', 'Этаж 5', RP);
  click(action('add-premise'), 'помещение');
  cancelModal();
  change(meta('title'), 'Этаж 5А');
  assert(cardTitle() === 'Этаж 5А', 'название этажа заменяет «Этаж N»');
  change(meta('title'), '');
  openByName('entrance', 'Подъезд 1', RP);
  click(action('add-floor'), 'этаж в подъезд');
  d.getElementById('mLevel').value = '5';
  d.getElementById('mTitle').value = 'мезонин';
  click(d.getElementById('mOk'), 'мезонин');
  assert(cardTitle() === 'мезонин' && !modalVisible(), 'пара «уровень + название» пускает мезонин на уровень 5');

  console.log('— помещения: тип, номер-строка, код вызова —');
  openByName('premise', 'Машиноместо 118');
  assert(cardType() === 'Помещение' && meta('ptype').value === 'parking', 'тип помещения из справочника');
  assert(meta('callCode').value === '118' && sections().includes('нежилое'), 'у машиноместа код 118, оно нежилое');
  openByName('premise', 'Кладовая 7');
  assert(meta('callCode').value === '207', 'у кладовой 7 код 207: цифры номера заняты квартирой 7');
  change(meta('ptype'), 'flat');
  assert(meta('ptype').value === 'storage' && lastToast().textContent.includes('Квартира 7'),
    'кладовая 7 не станет второй квартирой 7: ' + lastToast().textContent);
  openByName('premise', 'Машиноместо 118');
  change(meta('number'), '119');
  assert(meta('number').value === '118', 'второе машиноместо 119 в доме не заводится');
  change(meta('callCode'), '20');
  assert(meta('callCode').value === '118' && lastToast().textContent.includes('Квартира 20'),
    'код 20 занят квартирой 20 на тех же панелях: ' + lastToast().textContent);
  change(meta('callCode'), '12a');
  assert(lastToast().textContent.includes('целое число'), 'код вызова — только цифры');
  assert(statValue('Вызывают панелей') === '4', 'машиноместо вызывают въезд, калитка, входная группа и дверь подъезда: ' + statValue('Вызывают панелей'));
  assert(sections().includes('добавлено вручную'), 'видно, что дверь подъезда вызывает его по исключению');

  console.log('— зона обслуживания и исключения —');
  openByName('panel', 'Дверь: Подъезд 1', RP);
  assert(cardType() === 'Вызывная панель', 'карточка двери подъезда');
  assert(meta('zoneId').selectedOptions[0].textContent === 'Подъезд: Подъезд 1', 'зона — подъезд: ' + meta('zoneId').selectedOptions[0].textContent);
  assert(statValue('Кого вызывает') === '34', 'подъезд (34) минус кв. 14 плюс м/м 118 = 34: ' + statValue('Кого вызывает'));
  assert(listItems('pexc') === 2, 'два исключения: ' + listItems('pexc'));
  assert(sections().includes('исключено') && sections().includes('добавлено'), 'виден характер исключений');
  const exItem = Array.from(d.querySelectorAll('[data-list-body="pexc"] .list-item')).find(x => x.textContent.includes('Квартира 14'));
  click(exItem.querySelector('[data-act="drop-exception"]'), 'снять исключение кв. 14');
  assert(statValue('Кого вызывает') === '35', 'кв. 14 вернулась в зону: ' + statValue('Кого вызывает'));
  click(undoToast(), 'undo');
  assert(statValue('Кого вызывает') === '34' && listItems('pexc') === 2, 'отмена вернула исключение');

  openByName('premise', 'Квартира 13', RP);
  assert(statValue('Вызывают панелей') === '5', 'кв. 13 вызывают пять панелей: ' + statValue('Вызывают панелей'));
  const stop = Array.from(d.querySelectorAll('[data-list-body="fpanels"] .list-item')).find(x => x.textContent.includes('Дверь: Подъезд 1'));
  click(stop.querySelector('[data-act="stop-call"]'), 'снять вызов');
  assert(statValue('Вызывают панелей') === '4' && lastToast().textContent.includes('исключено из зоны'),
    'снятие вызова в зоне — это исключение: ' + lastToast().textContent);
  click(undoToast(), 'undo stop');
  assert(statValue('Вызывают панелей') === '5', 'отмена вернула вызов');

  console.log('— новое помещение попадает в зону само —');
  openByName('floor', 'Этаж 9', RP);
  click(action('add-premise'), 'помещение на 9');
  assert(d.getElementById('mNumber').value === '33' && d.getElementById('mCode').value === '33',
    'номер и код предложены следующими: ' + d.getElementById('mNumber').value + '/' + d.getElementById('mCode').value);
  d.getElementById('mCode').value = '1';
  click(d.getElementById('mOk'), 'код 1');
  assert(d.getElementById('mErr').textContent.includes('Квартира 1'), 'код 1 занят: ' + d.getElementById('mErr').textContent);
  d.getElementById('mCode').value = '33';
  click(d.getElementById('mOk'), 'создать кв. 33');
  assert(cardTitle() === 'Квартира 33', 'квартира 33 создана');
  assert(statValue('Вызывают панелей') === '4',
    'её сразу вызывают въезд, калитка, входная группа и дверь подъезда: ' + statValue('Вызывают панелей'));
  openByName('panel', 'Дверь: Подъезд 1', RP);
  assert(statValue('Кого вызывает') === '35', 'дверь подъезда вызывает и новую квартиру: ' + statValue('Кого вызывает'));

  console.log('— смена зоны снимает ненужные исключения —');
  const zoneSel = meta('zoneId');
  const houseZone = Array.from(zoneSel.options).find(o => o.textContent.startsWith('Дом:'));
  change(zoneSel, houseZone.value);
  assert(lastToast().textContent.includes('снято ненужных исключений: 1'), 'м/м 118 теперь в зоне — добавление снято: ' + lastToast().textContent);
  assert(listItems('pexc') === 1, 'осталось исключение кв. 14');
  assert(statValue('Кого вызывает') === '44', 'весь дом (45) минус кв. 14: ' + statValue('Кого вызывает'));
  change(meta('zoneId'), meta('zoneId').querySelector('option').value);
  assert(meta('zoneId').selectedOptions[0].textContent.startsWith('Весь объект'), 'зону можно расширить до объекта');

  console.log('— пикеры: отметки — желаемый вызов, исключения выводятся —');
  click(action('bind-flats'), 'bind-flats');
  const opts = count('#bindPickList .modal-option');
  const checkedBefore = count('#bindPickList input:checked');
  assert(opts === 45 && checkedBefore === 44, 'все помещения объекта, отмечены вызываемые: ' + checkedBefore + ' из ' + opts);
  assert(modalText().includes('весь объект'), 'в подсказке названа зона');
  const kv14 = Array.from(d.querySelectorAll('#bindPickList .modal-option')).find(o => o.querySelector('.opt-name').textContent === 'Квартира 14');
  kv14.querySelector('input').checked = true;
  kv14.querySelector('input').dispatchEvent(new w.Event('change', { bubbles: true }));
  click(d.getElementById('bindOk'), 'save');
  assert(statValue('Кого вызывает') === '45' && listItems('pexc') === 0, 'отметка в зоне сняла исключение');
  click(undoToast(), 'undo');
  assert(listItems('pexc') === 1, 'отмена вернула исключение');

  openByName('premise', 'Квартира 111');
  click(action('bind-panels'), 'bind-panels');
  assert(count('#bindPickList .modal-option') === 10, 'предложены все панели объекта «Отрадное»: ' + count('#bindPickList .modal-option'));
  assert(count('#bindPickList input:checked') === 2, 'вызывают две: дверь подъезда и въезд');
  const firstSub = d.querySelector('#bindPickList .modal-option').dataset.subOff;
  assert(firstSub.startsWith('в зоне'), 'первыми идут панели, в зону которых помещение входит: ' + firstSub);
  const outOpt = Array.from(d.querySelectorAll('#bindPickList .modal-option')).find(o => !o.querySelector('input').checked);
  outOpt.querySelector('input').checked = true;
  outOpt.querySelector('input').dispatchEvent(new w.Event('change', { bubbles: true }));
  click(d.getElementById('bindOk'), 'save');
  assert(statValue('Вызывают панелей') === '3' && sections().includes('добавлено вручную'), 'отметка вне зоны стала добавлением');
  click(undoToast(), 'undo');
  assert(statValue('Вызывают панелей') === '2', 'отмена убрала добавление');

  console.log('— члены помещения и строка вызова —');
  assert(cardTitle() === 'Квартира 111' && listItems('members') === 3, 'в кв. 111 трое членов: ' + listItems('members'));
  assert(!kidNames(d.querySelector('#treeContainer .tree-node.active'), 'account').length &&
    !d.querySelector('#treeContainer .tree-node.active > ul'), 'под помещением в дереве ничего не висит');
  assert(rowIn('members', 'Иванов Сергей').textContent.includes('Владелец') && rowIn('members', 'Иванов Сергей').textContent.includes('действует'),
    'владелец, бессрочно, действует');
  assert(rowIn('members', 'Смирнов Олег').textContent.includes('Гость') && rowIn('members', 'Смирнов Олег').textContent.includes('истекло'),
    'гость с истёкшим сроком');
  assert(rowIn('members', 'Новикова Елена').textContent.includes('приглашён, ещё не вошёл в приложение'),
    'приглашённая без устройств помечена');
  assert(callLine().includes('Вызов уйдёт на 2 устройства 1 человека'),
    'вызов — на два телефона Иванова: у гостя срок истёк, у приглашённой устройств нет: ' + callLine());
  assert(callLine().includes('одновременно на все') && callLine().includes('Новикова Елена'),
    'вызов сразу на все, и видно, кому он не придёт');
  assert(statValue('Членов') === '2' && statValue('Устройств на вызов') === '2', 'счётчики членов и устройств на вызов');
  assert(!/приоритет|Дозвон|последовательн|аккаунт/i.test(sections()), 'ни приоритета, ни обхода, ни слова «аккаунт»');
  menu(d.querySelector('#treeContainer .tree-node.active'), 'add-member');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Пригласить в «Квартира 111»', 'в меню помещения — «Пригласить жильца»');
  cancelModal();
  click(d.querySelector('#treeContainer .tree-node.active .btn-more'), 'меню помещения');
  assert(!d.querySelector('.node-dropdown.open [data-action="add-account"]') && !/аккаунт/i.test(d.querySelector('.node-dropdown.open').textContent),
    'пункта «Добавить SIP-аккаунт» в меню нет');
  click(d.body, 'закрыть меню');

  console.log('— приглашение: email уникален, повтор запрещён —');
  const invite = d.getElementById('inviteBtn');
  assert(!!invite && invite.tagName === 'BUTTON' && invite.textContent.includes('Пригласить'), 'кнопка «Пригласить» — настоящая кнопка');
  click(invite, 'Пригласить');
  ['iEmail', 'iName', 'iRole', 'iFrom', 'iUntil'].forEach(id => {
    if (!d.querySelector('#modalBody label[for="' + id + '"]')) fail('у поля ' + id + ' нет label');
  });
  assert(!!d.getElementById('iEmail') && d.getElementById('iFrom').type === 'date' && d.getElementById('iUntil').type === 'date' &&
    optionTexts(d.getElementById('iRole')).join(',') === 'Владелец,Член семьи,Арендатор,Гость',
    'окно: email, имя, роль (владелец, член семьи, арендатор, гость) и срок; у полей есть label');
  assert(!d.getElementById('aSip') && !/SIP-номер/.test(modalText()), 'SIP-номера в окне нет — устройство появится само');
  const iEmail = d.getElementById('iEmail');
  type(iEmail, 'не-email');
  click(d.getElementById('iOk'), 'плохой email');
  assert(d.getElementById('iErr').textContent.includes('корректный email'), 'нужен корректный email');
  type(iEmail, '  IVANOV@Mail.RU ');
  assert(d.getElementById('iKnown').textContent.includes('уже член этого помещения'), 'окно сразу говорит, что Иванов уже здесь');
  click(d.getElementById('iOk'), 'повтор');
  assert(modalVisible() && d.getElementById('iErr').textContent.includes('уже член помещения') &&
    d.getElementById('iErr').textContent.includes('не заводится'), 'повторное членство того же человека запрещено: ' + d.getElementById('iErr').textContent);
  type(iEmail, ' Petrova@MAIL.ru');
  assert(d.getElementById('iKnown').textContent.includes('Этот человек уже есть') && d.getElementById('iKnown').textContent.includes('добавим ему помещение'),
    'email без учёта регистра и пробелов узнан: ' + d.getElementById('iKnown').textContent);
  assert(d.getElementById('iName').disabled && d.getElementById('iName').value === 'Петрова Анна', 'имя берётся у существующего человека');
  change(d.getElementById('iRole'), 'guest');
  d.getElementById('iFrom').value = '2026-12-10';
  d.getElementById('iUntil').value = '2026-12-01';
  click(d.getElementById('iOk'), 'срок наоборот');
  assert(d.getElementById('iErr').textContent.includes('раньше даты начала'), 'дата окончания не раньше начала');
  d.getElementById('iFrom').value = '';
  d.getElementById('iUntil').value = '2026-01-31';
  click(d.getElementById('iOk'), 'истёкший срок');
  assert(d.getElementById('iErr').textContent.includes('Срок уже истёк'), 'новое членство с истёкшим сроком не заводится');
  d.getElementById('iUntil').value = '2026-12-31';
  click(d.getElementById('iOk'), 'пригласить Петрову');
  assert(!modalVisible() && lastToast().textContent.includes('Этот человек уже есть') && lastToast().textContent.includes('добавили ему помещение'),
    'существующему человеку добавлено членство: ' + lastToast().textContent);
  assert(listItems('members') === 4 && rowIn('members', 'Петрова Анна').textContent.includes('Гость') &&
    rowIn('members', 'Петрова Анна').textContent.includes('действует до 31.12.2026'), 'Петрова — гость до 31.12.2026');
  assert(status().includes('804 жильца'), 'новой записи человека нет: ' + status());
  assert(callLine().includes('Вызов уйдёт на 4 устройства 2 человек'), 'плюс её телефон и общий планшет: ' + callLine());
  click(d.getElementById('inviteBtn'), 'Пригласить Галину');
  type(d.getElementById('iEmail'), 'petrova.g@mail.ru');
  click(d.getElementById('iOk'), 'пригласить Галину');
  assert(callLine().includes('Вызов уйдёт на 4 устройства 3 человек'),
    'Галина добавила человека, но не устройство: общий планшет считается один раз: ' + callLine());
  click(d.getElementById('inviteBtn'), 'Пригласить нового');
  type(d.getElementById('iEmail'), 'New.Tenant@mail.ru');
  assert(!d.getElementById('iKnown').textContent && !d.getElementById('iName').disabled, 'новый email — новый человек');
  d.getElementById('iName').value = 'Новый Жилец';
  change(d.getElementById('iRole'), 'tenant');
  click(d.getElementById('iOk'), 'пригласить нового');
  assert(lastToast().textContent.includes('Приглашение отправлено на new.tenant@mail.ru') && status().includes('805 жильцов'),
    'новый человек заведён, email сведён к нижнему регистру: ' + lastToast().textContent);
  assert(rowIn('members', 'Новый Жилец').textContent.includes('приглашён, ещё не вошёл в приложение') &&
    rowIn('members', 'Новый Жилец').textContent.includes('Арендатор'), 'новый — арендатор, приглашён, ещё не вошёл');
  assert(callLine().includes('на 4 устройства 3 человек'), 'без устройств вызов ему не уходит');

  console.log('— правка и удаление членства —');
  click(rowIn('members', 'Смирнов Олег').querySelector('[data-people="member-edit"]'), 'изменить Смирнова');
  assert(modalVisible() && d.getElementById('iRole').value === 'guest' && d.getElementById('iUntil').value === '2026-11-20' &&
    !d.getElementById('iEmail'), 'окно правки: роль и срок, email не меняется');
  d.getElementById('iUntil').value = '2026-12-31';
  click(d.getElementById('iOk'), 'продлить');
  assert(rowIn('members', 'Смирнов Олег').textContent.includes('действует до 31.12.2026') &&
    callLine().includes('Вызов уйдёт на 5 устройств 4 человек'), 'продлённый гость снова получает вызов: ' + callLine());
  click(rowIn('members', 'Новый Жилец').querySelector('[data-people="member-delete"]'), 'удалить нового');
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('Других помещений у него нет'),
    'удаление членства спрашивает подтверждение: ' + d.getElementById('confirmText').textContent);
  cancelModal();
  assert(listItems('members') === 6, 'отмена — членство на месте');
  click(rowIn('members', 'Новый Жилец').querySelector('[data-people="member-delete"]'), 'удалить нового');
  confirmOk();
  assert(listItems('members') === 5 && lastToast().textContent.includes('Членство удалено'), 'членство удалено');
  click(rowIn('members', 'Петрова Анна'), 'к Петровой');
  assert(cardTitle() === 'Петрова Анна' && listItems('pmembers') === 3 && statValue('Помещений') === '3',
    'одна запись — три помещения в двух домах: ' + listNames('pmembers').join(', '));

  console.log('— один человек в нескольких домах и объектах —');
  openPerson('Иванов Сергей');
  const ivSubs = Array.from(d.querySelectorAll('[data-list-body="pmembers"] .list-item .sub')).map(x => x.textContent);
  assert(listItems('pmembers') === 4 && ivSubs.some(x => x.includes('дом 7Б')) && ivSubs.some(x => x.includes('CityBay')) &&
    ivSubs.some(x => x.includes('улица Молодёжная')), 'у Иванова четыре помещения в трёх объектах: ' + ivSubs.join(' | '));
  assert(listItems('pdevices') === 2 && !!rowIn('pdevices', 'iPhone 15') && !!rowIn('pdevices', 'Samsung Galaxy S23'),
    'и два телефона — iOS и Android');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  assert(cardTitle() === 'Иванов Сергей', 'смена вкладки карточку жильца не закрывает');

  console.log('— частный дом: объект вместе с домом, этаж свёрнут —');
  assert(kidNames(liByName('house', 'дом 12'), 'premise').length === 1 && !kidNames(liByName('house', 'дом 12'), 'floor').length,
    'единственный этаж частного дома в дереве свёрнут');
  assert(hasChip(liByName('house', 'дом 12'), 'reg'), 'новый дом ещё не в ГАР');
  openByName('house', 'дом 12');
  assert(sections().includes('объект равен этому дому'), 'объект одиночного дома равен ему');
  openByName('addr', 'улица Садовая');
  click(action('add-house'), 'новый дом');
  d.getElementById('hp-num').value = '12';
  click(d.getElementById('mOk'), 'дубль дома');
  assert(d.getElementById('mErr').textContent.includes('уже есть'), 'второй «дом 12» на улице не заводится');
  d.getElementById('hp-num').value = '14';
  click(d.getElementById('mOk'), 'дом 14');
  assert(cardTitle() === 'дом 14' && lastToast().textContent.includes('объект обслуживания создан вместе с ним'),
    'дом создан, объект — вместе с ним: ' + lastToast().textContent);
  assert(scopeSelect.options.length === 9, 'новый объект в переключателе: ' + scopeSelect.options.length);
  click(action('add-premise'), 'помещение прямо в дом');
  assert(modalText().includes('создастся сам'), 'сказано, что этаж входа создастся сам');
  pickOption('mType', t => t.startsWith('Жилое помещение'));
  click(d.getElementById('mOk'), 'создать');
  assert(lastToast().textContent.includes('вместе с этажом «Этаж 1»'), 'этаж входа создан автоматически: ' + lastToast().textContent);
  assert(!kidNames(liByName('house', 'дом 14', inside('улица Садовая')), 'floor').length, 'и свёрнут в дереве');
  const floorCrumb = Array.from(d.querySelectorAll('#cardBreadcrumb .crumb-link')).find(a => a.textContent === 'Этаж 1');
  click(floorCrumb, 'в свёрнутый этаж по крошкам');
  assert(cardType() === 'Этаж' && sections().includes('в дереве он свёрнут'), 'карточка этажа объясняет свёртку');
  click(action('add-panel'), 'панель на этаж');
  assert(d.getElementById('pType').value === 'floorDoor', 'для этажа предложена этажная дверь');
  assert(d.getElementById('pLevel').disabled && d.getElementById('pLevel').value === '1', 'уровень панели на этаже — по этажу');
  click(d.getElementById('pOk'), 'создать панель');
  assert(kidNames(liByName('house', 'дом 14', inside('улица Садовая')), 'floor').length === 1,
    'у этажа появилась панель — строка этажа вернулась');

  console.log('— объект уходит вместе с последним домом —');
  menu(liByName('house', 'дом 14', inside('улица Садовая')), 'delete-node');
  assert(lastToast().textContent.includes('уйдёт вместе с последним домом'), 'предупреждение об объекте: ' + lastToast().textContent);
  await sleep(6800);
  assert(scopeSelect.options.length === 8, 'объект закрыт вместе с домом: ' + scopeSelect.options.length);
  assert(lastToast().textContent.includes('закрыт'), 'тост говорит, что объект закрыт');

  console.log('— объекты обслуживания в линзе «Оборудование» —');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  assert(byType('object') === 7 && byType('country') === 0, 'в оборудовании верхний уровень — объекты, а не адреса');
  assert(byType('house') === 8,
    'под объектами дома с панелями; у частного дома панель только на участке — строки дома нет: ' + byType('house'));
  const cbHouses = kidNames(liByName('object', 'CityBay (Сити Бэй)'), 'house');
  assert(cbHouses.some(h => h.startsWith('Волоколамское шоссе')) && cbHouses.some(h => h.startsWith('Строительный проезд')),
    'корпуса одного ЖК на разных улицах: ' + cbHouses.join(' | '));
  assert(!d.querySelector('#treeContainer .node-chip.sub'), 'признака подписки у объектов нет');
  assert(kidNames(liByName('object', 'CityBay (Сити Бэй)'), 'panel').includes('Главный въезд (Сити Бэй)'),
    'панель территории стоит прямо под объектом');
  openByName('object', 'Раменки-парк');
  assert(cardType() === 'Объект обслуживания', 'карточка объекта');
  assert(meta('server').value === 'sip1.axxonnet.test', 'сервер Kamailio — поле объекта: ' + meta('server').value);
  assert(optionTexts(meta('server')).join(',') === 'sip1.axxonnet.test,sip2.axxonnet.test,sip-uk-1.axxoncloud.com',
    'сервер выбирается из списка серверов установки, sip-test нет: ' + optionTexts(meta('server')).join(', '));
  assert(meta('contract').value === 'Д-2026/231' && meta('company').value === 'УК «Раменки-Сервис»', 'договор и УК — справочные поля объекта');
  assert(!meta('plan') && !meta('status') && !meta('since') && !meta('until') && !meta('limitPremises') && !meta('limitPanels'),
    'нет полей тарифа, подписки, срока и лимитов');
  assert(statValue('Подписка') === null && !/тариф|подписк|лимит/i.test(sections() + stats()),
    'ни статистики «Подписка», ни слов о тарифе, подписке и лимитах: ' + stats());
  assert(listItems('opanels') === 2, 'на территории въезд и калитка подземного въезда');
  const gateSub = Array.from(d.querySelectorAll('[data-list-body="opanels"] .list-item .sub')).map(x => x.textContent);
  assert(gateSub.some(s => s.includes('уровень −1') && s.includes('весь объект')), 'калитка на −1 вызывает весь объект: ' + gateSub.join(' | '));
  assert(!d.querySelector('#treeContainer .tree-node[data-type="object"] > .node-content > .checkbox-custom'),
    'объект не выделяется и отдельно не удаляется');

  console.log('— область видимости: объект обслуживания —');
  assert(scopeSelect.options[1].textContent === 'Москва › Отрадное', 'в подписи объекта — населённый пункт: ' + scopeSelect.options[1].textContent);
  change(scopeSelect, scopeSelect.options[1].value);
  assert(byType('object') === 1 && byType('house') === 2, 'один объект и два его дома');
  assert(cardType() === 'Объект обслуживания' && cardTitle() === 'Отрадное', 'открылась карточка объекта');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  assert(byType('country') === 1 && byType('addr') === 3 && byType('house') === 2,
    'адресное дерево — только пути к домам объекта: ' + byType('addr'));
  assert(byType('premise') === 245 && byType('account') === 0, 'помещения своего объекта, листов «аккаунт» нет: ' + byType('premise'));
  assert(status().includes('Отрадное') && status().includes('sip1.axxonnet.test') && !status().includes('подписка') &&
    status().includes('247 жильцов') && status().includes('247 устройств'),
    'статус-бар назван по объекту, рядом его сервер, жильцы и устройства объекта: ' + status());
  service('service-export');
  const scopedCmds = d.getElementById('provCommands').value.split('subscriber/create').length - 1;
  assert(scopedCmds === 258, 'выгружены только учётки объекта: 10 панелей, 247 устройств его жильцов и пост консьержа: ' + scopedCmds);
  cancelModal();
  change(scopeSelect, '');
  assert(byType('premise') === 815, 'возврат ко всем объектам: ' + byType('premise'));

  console.log('— слияние и разделение объектов —');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  openByName('object', 'Отрадное');
  click(action('merge'), 'merge');
  pickOption('mTarget', t => t.startsWith('CityBay'));
  assert(d.getElementById('mErr').textContent.includes('Разные серверы'), 'слияние с объектом другого сервера — миграция: ' + d.getElementById('mErr').textContent);
  assert(d.getElementById('mOk').disabled, 'кнопка слияния заблокирована');
  cancelModal();

  openByName('object', 'Ивановские дачи');
  click(action('merge'), 'merge дачи');
  pickOption('mTarget', t => t.startsWith('улица Садовая'));
  assert(d.getElementById('mErr').textContent.includes('одинаковые коды вызова'),
    'калитка частного дома получила бы два кода 1 — слияние заблокировано: ' + d.getElementById('mErr').textContent);
  cancelModal();

  openByName('object', 'Отрадное');
  const splitBtn = Array.from(d.querySelectorAll('[data-list-body="ohouses"] .list-item')).find(x => x.textContent.includes('7Б'))
    .querySelector('[data-act="split-house"]');
  click(splitBtn, 'вынести 7Б');
  assert(modalText().includes('потеряет 30 помещений'), 'предпросмотр: въезд теряет 30 помещений 7Б');
  click(d.getElementById('mOk'), 'вынести');
  assert(scopeSelect.options.length === 9 && lastToast().textContent.includes('отдельный объект'), 'дом 7Б стал отдельным объектом');
  openByName('object', 'Отрадное');
  assert(statValue('Домов') === '1', 'в «Отрадном» один дом');
  const gate = Array.from(d.querySelectorAll('[data-list-body="opanels"] .list-item'))[0];
  click(gate, 'въезд');
  assert(statValue('Кого вызывает') === '215', 'въезд вызывает только 7А: ' + statValue('Кого вызывает'));
  openByName('object', 'Отрадное');
  click(action('merge'), 'merge back');
  pickOption('mTarget', t => t.startsWith('Юрловский проезд, дом 7Б'));
  assert(!d.getElementById('mOk').disabled, 'тот же сервер и страна — слияние доступно');
  assert(modalText().includes('Договор остаётся от') && !/тариф|лимит/i.test(modalText()),
    'при слиянии выбирают, чей договор остаётся; тарифа и лимитов нет');
  assert(d.getElementById('mPreview').textContent.includes('расширится на 30 помещений'), 'предпросмотр: зона въезда расширится');
  click(d.getElementById('mOk'), 'объединить');
  assert(scopeSelect.options.length === 8 && cardTitle() === 'Отрадное', 'объекты объединены обратно');
  assert(statValue('Домов') === '2' && meta('contract').value === 'Д-2026/114', 'договор «Отрадного» сохранился');
  click(Array.from(d.querySelectorAll('[data-list-body="opanels"] .list-item'))[0], 'въезд');
  assert(statValue('Кого вызывает') === '245', 'зона «весь объект» снова накрывает оба дома');

  console.log('— линза «Оборудование» и таблица парка —');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  assert(byType('panel') === 26 && byType('premise') === 1, 'все панели, из помещений — только офис с панелью у двери: ' + byType('panel') + '/' + byType('premise'));
  assert(groups() === 0 && !!d.querySelector('#treeContainer .tree-view-row'), 'полок нет, есть строка таблицы');
  click(d.querySelector('#treeContainer .tree-view-row'), 'таблица');
  assert(cardType() === 'Парк оборудования' && fleetRows() === 26, 'в таблице все панели: ' + fleetRows());
  const heads = Array.from(d.querySelectorAll('.fleet-table th')).map(th => th.textContent.replace(/arrow_\w+/, '').trim());
  assert(heads.slice(-2).join(',') === 'Связь,Запись в панель', 'в таблице колонки связи и записи в панель: ' + heads.join(', '));
  assert(Array.from(d.querySelectorAll('.fleet-filter-btn')).map(b => b.textContent).join(',') ===
    'Все,Онлайн,Офлайн,Заблокированы,Требуют записи,Конфликт кодов', 'фильтры: прежние плюс «Заблокированы» и «Требуют записи»');
  click(d.querySelector('.fleet-filter-btn[data-mode="write"]'), 'filter write');
  assert(fleetNames().sort().join(' | ') === 'Главный въезд (Сити Бэй) | Дверь: Подъезд 1 (7Б) | Калитка подземного въезда | Тамбурная дверь 5-го этажа | дом 7Б — входная группа',
    '«Требуют записи» — пять особых панелей демо, с ключом, который ждёт удаления: ' + fleetNames().join(' | '));
  assert(fleetCells(10).sort().join(',') === 'нужно записать,нужно записать,нужно записать,ошибка,расхождение',
    'у них в колонке записи — нужно записать, ошибка, расхождение: ' + fleetCells(10).join(', '));
  const writeTitle = (name) => { const tr = Array.from(d.querySelectorAll('#fleetBody tr')).find(t => t.cells[0].textContent.endsWith(name));
    return tr ? tr.cells[10].querySelector('.pill').title : ''; };
  assert(writeTitle('Дверь: Подъезд 1 (7Б)') === 'нужно записать: ключи и коды' &&
    writeTitle('дом 7Б — входная группа') === 'нужно записать: новый пароль, ключи и коды',
    'причина «ключи и коды» в колонке записи — как другие: ' + writeTitle('дом 7Б — входная группа'));
  assert(statValue('Требуют записи') === '5' && statValue('Онлайн') === '22' && statValue('Офлайн') === '4' && statValue('Заблокировано') === '0',
    'большинство панелей записаны и на связи: онлайн ' + statValue('Онлайн') + ', офлайн ' + statValue('Офлайн'));
  click(d.querySelector('.fleet-filter-btn[data-mode="offline"]'), 'filter offline');
  assert(fleetRows() === 4 && fleetCells(9).every(t => t !== 'На связи' && t !== 'Заблокирована'),
    '«Офлайн» — по новому состоянию связи: ' + fleetCells(9).join(', '));
  click(d.querySelector('.fleet-filter-btn[data-mode="clash"]'), 'filter clash');
  assert(fleetRows() === 0, 'конфликтов кодов нет — интерфейс их не допускает');
  click(d.querySelector('.fleet-filter-btn[data-mode="all"]'), 'filter all');
  type(d.getElementById('fleetSearch'), 'Раменки-парк');
  assert(fleetRows() === 6, 'поиск по объекту: ' + fleetRows());
  type(d.getElementById('fleetSearch'), '');
  click(d.querySelector('.fleet-table th[data-sort="level"]'), 'sort level');
  assert(d.querySelector('#fleetBody tr td:nth-child(4)').textContent === '−1', 'сортировка по уровню: первой калитка на −1');
  click(d.querySelector('#fleetBody tr'), 'строка');
  assert(cardType() === 'Вызывная панель', 'строка открывает панель');

  console.log('— добавление панели: место, тип, уровень, зона —');
  click(d.getElementById('addButton'), 'addButton');
  const place = d.getElementById('pPlace');
  assert(Array.from(place.options).some(o => o.textContent.endsWith('(территория)')), 'местом может быть объект');
  assert(Array.from(place.options).some(o => / › Этаж 3$/.test(o.textContent)), 'и этаж');
  pickOption('pPlace', t => t.startsWith('Раменки-парк') && t.endsWith('(территория)'));
  assert(d.getElementById('pType').value === 'wicket', 'на объекте с въездом предложена калитка: ' + d.getElementById('pType').value);
  assert(!d.getElementById('pLevel').disabled && d.getElementById('pLevel').value === '1', 'уровень на объекте задаётся вручную, по умолчанию вход');
  pickOption('pPlace', t => t.startsWith('Раменки-парк › дом 14, корп. 2 › Подъезд 1 › Этаж 3'));
  assert(d.getElementById('pType').value === 'floorDoor' && d.getElementById('pLevel').value === '3', 'на этаже — этажная дверь и его уровень');
  assert(d.getElementById('pZone').selectedOptions[0].textContent === 'Этаж: Этаж 3', 'зона по умолчанию — место установки');
  assert(d.getElementById('pName').value === 'Этажная дверь: Этаж 3', 'имя от типа и места: ' + d.getElementById('pName').value);
  assert(!d.getElementById('pSip') && modalText().includes('Номер выдаст сервер') && modalText().includes('9001–9999'),
    'SIP-номер панели руками не вводят — его выдаст сервер из диапазона панелей');
  assert(optionTexts(d.getElementById('pVendor')).join(',') === 'Beward,BAS-IP', 'производителей двое: ' + optionTexts(d.getElementById('pVendor')).join(', '));
  const nextPanel = peekSipText('pSipNote');
  click(d.getElementById('pOk'), 'создать');
  assert(cardType() === 'Вызывная панель' && statValue('Уровень') === '3' && statValue('Кого вызывает') === '4',
    'панель на этаже вызывает этаж: ' + statValue('Кого вызывает'));
  assert(readonlySip() === nextPanel && Number(nextPanel) >= 9001 && Number(nextPanel) <= 9999,
    'панели назначен следующий свободный номер из диапазона: ' + readonlySip());

  console.log('— удаление панели: фиксация по таймеру —');
  const panelsBefore = byType('panel');
  menu(d.querySelector('#treeContainer .tree-node.active'), 'delete-node');
  assert(byType('panel') === panelsBefore && pending() === 1, 'панель на месте, пока идёт отсчёт');
  await sleep(6800);
  assert(byType('panel') === panelsBefore - 1, 'после фиксации панель удалена');
  assert(d.getElementById('toastStack').textContent.includes('SIP-учётка на сервере') &&
    !d.getElementById('toastStack').textContent.includes('subscriber'), 'сказано, что SIP-учётка удалена на сервере');

  console.log('— массовое выделение и отложенное удаление —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  const selCount = selectable();
  assert(selCount > 1000, 'отмечать можно адресные узлы: ' + selCount);
  click(liByName('addr', 'Московская область').querySelector(':scope > .node-content > .checkbox-custom'), 'checkbox');
  click(d.getElementById('deleteSelectedBtn'), 'delete selected');
  assert(lastToast().textContent.includes('3 объекта уйдут вместе с последними домами'),
    'сказано, какие объекты уйдут с домами: ' + lastToast().textContent);
  click(undoToast(), 'cancel bulk');
  assert(pending() === 0 && byType('premise') === 815, 'отмена оставила всё как было');

  console.log('— выгрузка SIP-учёток (демо) по серверам —');
  const panelSubs = byType('panel') + 5;
  const deviceSubs = Number((/(\d+) устройств/.exec(status()) || [])[1]);
  service('service-export');
  assert(d.getElementById('modalTitle').textContent === 'Выгрузка SIP-учёток (демо)' &&
    modalText().includes('демо-выгрузка') && modalText().includes('sipmanager'),
    'окно подписано как демо: в продукте учётки создаёт sipmanager');
  const text = d.getElementById('provCommands').value;
  const creates = text.split('/api/subscriber/create').length - 1;
  const deletes = text.split('/api/subscriber/delete').length - 1;
  const summary = d.querySelectorAll('#modalBody textarea')[1].value.split('\n').filter(Boolean);
  assert(creates + deletes === summary.length, 'команд по числу строк сводки: ' + (creates + deletes));
  const panelLines = summary.filter(l => l.includes(' панель «'));
  const deviceLines = summary.filter(l => l.includes(' устройство «'));
  const deviceNums = new Set(deviceLines.map(l => l.split('@')[0]));
  const postLines = summary.filter(l => l.includes(' консьерж «'));
  assert(panelLines.length === panelSubs && deviceNums.size === deviceSubs &&
    panelLines.length + deviceLines.length + postLines.length === summary.length,
    'учётки — панели (с панелями территории), устройства жильцов и посты консьержа, без аккаунтов: ' + panelLines.length + ' панелей, ' +
    deviceNums.size + ' устройств из ' + deviceSubs + ', постов ' + postLines.length);
  assert(postLines.length === 2 && postLines.every(l => { const v = Number(l.split('@')[0]); return v >= 10001 && v <= 89999; }) &&
    postLines.some(l => l.includes('«Пост охраны у въезда»') && l.includes('[sip1.axxonnet.test]')),
    'посты консьержа выгружаются как учётки из диапазона устройств: ' + postLines.join(' | '));
  const offLines = summary.filter(l => l.endsWith('→ отключено'));
  assert(deletes === 1 && offLines.length === 1 && offLines[0].includes('«iPhone 13»') && offLines[0].includes('Сидоров Пётр'),
    'отключённое устройство помечено и выгружается на удаление: ' + offLines.join(' | '));
  assert(text.includes('# ===== Сервер sip2.axxonnet.test') && text.includes('http://sip-uk-1.axxoncloud.com:8080') &&
    !text.includes('sip-test'), 'команды сгруппированы по серверам объектов, sip-test нет');
  assert(modalText().includes('серверов: 3'), 'в сводке три сервера');
  const pwds = (text.match(/"password":"[^"]*"/g) || []);
  assert(pwds.length === creates && pwds.every(p => p === '"password":"••••••••"'), 'пароли в выгрузке замаскированы: ' + pwds.length);
  assert(!/priority|приоритет|по док/i.test(text), 'ни priority, ни отсылок к документам в выгрузке');
  assert(!/веб-API|apiLogin|apiPassword|admin|rtsp/i.test(text + d.querySelectorAll('#modalBody textarea')[1].value),
    'логин и пароль веб-API панели и поток камеры в выгрузку не попадают');
  const byNum = new Map();
  summary.forEach(l => {
    const num = l.split('@')[0];
    if (!byNum.has(num)) byNum.set(num, new Set());
    byNum.get(num).add(l.split('  ')[1]);
  });
  const dupes = Array.from(byNum.entries()).filter(e => e[1].size > 1).map(e => e[0]);
  assert(dupes.length === 0, 'SIP-номер в установке у одной учётки: ' + byNum.size + ' номеров, чужих дублей ' + dupes.length +
    (dupes.length ? ' (' + dupes.slice(0, 5).join(', ') + ')' : ''));
  const inRange = (l, lo, hi) => { const v = Number(l.split('@')[0]); return v >= lo && v <= hi; };
  assert(panelLines.every(l => inRange(l, 9001, 9999)) && deviceLines.every(l => inRange(l, 10001, 89999)),
    'номера панелей и устройств — из своих диапазонов');
  assert(text.includes('# Учётки жильцов — по устройствам'), 'в шапке выгрузки сказано, что учётки жильцов — по устройствам');
  cancelModal();

  console.log('— объект без тарифа и подписки —');
  assert(Array.from(scopeSelect.options).every(o => !/подписк|приостановлен|срок истёк|завершена/.test(o.textContent)),
    'в переключателе объектов нет признаков подписки');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('floor', 'Этаж 1', inside('дом 7А'));
  click(action('add-premise'), 'помещение без проверки лимита');
  assert(!/лимит|тариф/i.test(modalText()), 'в окне создания помещения о лимитах ни слова');
  click(d.getElementById('mOk'), 'mOk');
  assert(!modalVisible() && cardType() === 'Помещение', 'помещение создаётся без проверки лимита');

  console.log('— панель: SIP-учётка выдана сервером, оба производителя —');
  openByName('panel', 'Дверь: Подъезд 1', RP);
  assert(!meta('sipNumber') && /^\d{4}$/.test(readonlySip()), 'SIP-номер панели в карточке только для чтения: ' + readonlySip());
  const sipPwd = () => d.getElementById('sipPassword');
  const pwdInput = sipPwd();
  assert(pwdInput && pwdInput.type === 'password' && pwdInput.readOnly && !pwdInput.dataset.meta,
    'пароль панели скрыт точками и не правится руками');
  click(pwdInput && pwdInput.parentNode.querySelector('.secret-btn'), 'показать пароль');
  assert(sipPwd().type === 'text', 'кнопка «Показать» открывает пароль');
  const oldPwd = sipPwd().value;
  const regen = action('regen-password');
  assert(regen && regen.textContent.includes('Перевыпустить пароль'), 'есть кнопка «Перевыпустить пароль»');
  click(regen, 'regen');
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('Панель перестанет регистрироваться, пока новый пароль не записан в неё'),
    'перевыпуск спрашивает подтверждение и предупреждает о регистрации: ' + modalText());
  cancelModal();
  assert(sipPwd().value === oldPwd, 'отмена — пароль прежний');
  click(action('regen-password'), 'regen');
  confirmOk();
  assert(sipPwd().value !== oldPwd && lastToast().textContent.includes('запишите'),
    'после подтверждения пароль новый, напомнили записать его в панель');
  const realmPanel = Array.from(d.querySelectorAll('#cardSections .form-field > label')).map(l => l.textContent);
  assert(realmPanel.filter(l => l === 'SIP URI').length === 1 && !realmPanel.some(l => l.startsWith('Realm')),
    'в карточке панели одна строка «SIP URI», без поля Realm');
  assert(optionTexts(meta('vendor')).join(',') === 'Beward,BAS-IP', 'производители — Beward и BAS-IP');
  assert(optionTexts(meta('unlock')).join(',') === 'DTMF-код в звонке,HTTP-команда (вне звонка)',
    'способы открытия — DTMF в звонке и HTTP вне звонка: ' + optionTexts(meta('unlock')).join(', '));
  click(d.querySelector('.form-toggle[data-action="toggle-blocked"]'), 'block panel');
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('перестанут проходить'), 'блокировка панели спрашивает подтверждение');
  confirmOk();
  assert(sections().includes('Заблокирована — вызовы с этой панели не проходят'), 'панель заблокирована, сказано доменно');
  click(d.querySelector('.form-toggle[data-action="toggle-blocked"]'), 'unblock panel');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Разблокировать панель?', 'разблокировка тоже спрашивает');
  confirmOk();
  assert(!stats().includes('Заблокирована'), 'панель разблокирована');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  click(d.querySelector('#treeContainer .tree-view-row'), 'таблица');
  const allPanels = fleetRows();
  type(d.getElementById('fleetSearch'), 'BAS-IP');
  const basRows = fleetRows();
  type(d.getElementById('fleetSearch'), 'Beward');
  const bewRows = fleetRows();
  type(d.getElementById('fleetSearch'), '');
  assert(basRows === 6 && bewRows === allPanels - basRows,
    'в демо оба производителя и только они: BAS-IP ' + basRows + ', Beward ' + bewRows + ' из ' + allPanels);

  console.log('— карточка панели: разделы —');
  openPanel('Въезд на территорию', 'Отрадное');
  const secIds = Array.from(d.querySelectorAll('#cardSections .detail-section[id^="ps"]')).map(x => x.id);
  assert(secIds.join(',') === 'psPlace,psModel,psCloud,psSip,psWrites,psDoor,psOffline,psCamera,psState',
    'разделы карточки по порядку: ' + secIds.join(', '));
  const secTitles = secIds.map(id => d.querySelector('#' + id + ' .section-title').textContent.replace(/^[a-z_]+/, ''));
  assert(secTitles.join(' | ') === 'Место и зона | Модель | Подключение облака к панели | SIP | Что облако пишет в панель | Открытие двери | При обрыве связи | Камера | Состояние',
    'заголовки разделов: ' + secTitles.join(' | '));
  assert(statValue('Связь') === 'На связи' && statValue('Запись в панель') === 'Записано',
    'плашки сверху: связь и запись в панель: ' + stats());
  assert(d.getElementById('routesLine').parentNode.textContent.startsWith('Таблица маршрутов на сервере' + statValue('Кого вызывает') + ' кодов, пересчитана '),
    'строка таблицы маршрутов: столько кодов, сколько помещений вызывает панель: ' + d.getElementById('routesLine').parentNode.textContent);
  assert(d.getElementById('psPlace').textContent.includes('в панель ничего писать не нужно'),
    'подсказка: смена зоны и кодов меняет только таблицу на сервере');
  const writes = Array.from(d.querySelectorAll('#panelWrites .list-item .name')).map(x => x.textContent);
  assert(writes.join(' | ') === 'SIP-учётка | Адрес сервера и порт | Транспорт | Домен = realm | Режим «набранный номер — на сервер» | DTMF-код открытия | ' +
    'Ключи и коды доступа: 3 (из них 0 ждут записи) | Консьерж: Пост охраны у въезда, прямой адрес 192.168.10.20',
    'что облако пишет в панель — с ключами и кодами и консьержем: ' + writes.join(' | '));
  assert(d.getElementById('psWrites').textContent.includes('Таблица квартир в панель не пишется — кого вызывать, решает сервер') &&
    d.getElementById('panelWrites').textContent.includes('sip1.axxonnet.test:5060') &&
    !/\b\d{4,8}\b(?!:)/.test(Array.from(d.querySelectorAll('#panelWrites .list-item .name')).slice(6).map(x => x.textContent.replace(/192\.168\.10\.20/, '')).join(' ')),
    'таблица квартир не пишется, сервер с портом 5060; значения ключей и кодов в списке не видны');
  assert(!d.querySelector('#psWrites [data-meta]') && !d.querySelector('#psWrites button'), 'список записи — только для чтения');
  assert(optionTexts(meta('transport')).join(',') === 'UDP,TCP', 'транспорт — UDP или TCP, TLS нет');
  assert(line('writeLine').startsWith('записано') && !!action('write-panel'), 'блок «Записано в панель» с кнопкой «Записать в панель»');
  const apiPwd = meta('apiPassword');
  assert(apiPwd && apiPwd.type === 'password' && !apiPwd.readOnly && !!apiPwd.parentNode.querySelector('.secret-btn'),
    'пароль веб-API — секрет: скрыт, есть «Показать»');
  click(apiPwd.parentNode.querySelector('.secret-btn'), 'показать пароль веб-API');
  assert(meta('apiPassword').type === 'text' && meta('apiPassword').parentNode.querySelector('.secret-btn').getAttribute('aria-label') === 'Скрыть пароль',
    '«Показать» открывает пароль веб-API');
  assert(optionTexts(meta('access')).join(',') === 'Прямой адрес,Агент на объекте,Туннель' &&
    d.getElementById('psCloud').textContent.includes('выбирается в этапе 1'),
    'доступ за NAT — выбор из трёх, схема выбирается в этапе 1');
  assert(meta('host').value === '10.0.0.9' && meta('port').value === '80' && optionTexts(meta('scheme')).join(',') === 'HTTP,HTTPS',
    'адрес панели, порт, HTTP/HTTPS');
  change(meta('scheme'), 'https');
  assert(meta('port').value === '443', 'порт по умолчанию следует за протоколом');
  change(meta('scheme'), 'http');
  assert(line('checkLine').includes('не проверялась'), 'после смены протокола облако по новому адресу ещё не обращалось');
  click(action('check-status'), 'проверить связь');
  assert(line('checkLine').includes('связь есть') && line('checkLine').includes('проверено сегодня в') &&
    lastToast().textContent.includes('Связь с панелью есть · SIP-регистрация есть'), '«Проверить связь» — связь есть, время проверки');
  change(meta('host'), 'http://10.0.0.9');
  assert(meta('host').value === '10.0.0.9' && lastToast().textContent.includes('без http://'), 'адрес со схемой не принят');
  assert(Array.from(d.querySelectorAll('#cardSections [id^="ps"] button')).every(b => b.type === 'button'), 'кнопки разделов — <button type="button">');
  const unlabeled = Array.from(d.querySelectorAll('#cardSections [id^="ps"] input, #cardSections [id^="ps"] select'))
    .filter(el => !el.dataset.secret || el.id).filter(el => !el.id || !d.querySelector('#cardSections label[for="' + el.id + '"]'));
  assert(unlabeled.length === 0, 'у полей карточки есть <label for>: без подписи ' + unlabeled.map(x => x.dataset.meta || x.className).join(', '));
  assert(['checkLine', 'writeLine', 'openLine', 'sipLine', 'cloudLine', 'camPreview'].every(id => d.getElementById(id).getAttribute('aria-live') === 'polite'),
    'итоги действий — с aria-live');

  console.log('— модель из справочника: шаблон RTSP и способы открытия —');
  openPanel('Въезд на территорию', 'Раменки-парк');
  assert(!meta('model') && meta('modelId').tagName === 'SELECT' && optionTexts(meta('modelId')).join(',') === 'DKS-15374,DKS-15122',
    'модель — выбор из справочника производителя, свободного текста нет: ' + optionTexts(meta('modelId')).join(', '));
  assert(line('rtspUrl') === 'rtsp://10.50.0.9/av0_0' && optionTexts(meta('relay')).join(',') === 'Реле 1,Реле 2',
    'RTSP собран из адреса по шаблону модели, реле по модели: ' + line('rtspUrl'));
  assert(optionTexts(meta('unlock')).join(',') === 'DTMF-код в звонке,HTTP-команда (вне звонка)', 'DKS-15374 умеет оба способа открытия');
  change(meta('relay'), '2');
  change(meta('modelId'), 'beward-dks15122');
  assert(optionTexts(meta('unlock')).join(',') === 'DTMF-код в звонке' && meta('unlock').value === 'dtmf' &&
    optionTexts(meta('relay')).join(',') === 'Реле 1' && lastToast().textContent.includes('способ открытия'),
    'DKS-15122: только DTMF и одно реле — способ и реле сведены к модели: ' + lastToast().textContent);
  assert(action('open-door').getAttribute('aria-disabled') === 'true' && action('open-door').title.includes('не открывает дверь командой'),
    'модель без HTTP-команды — «Открыть дверь» недоступна с объяснением');
  change(meta('vendor'), 'BAS-IP');
  assert(meta('modelId').value === '' && sections().includes('Модель не выбрана') && !d.getElementById('rtspUrl') &&
    d.getElementById('psCamera').textContent.includes('модель не выбрана'), 'сменили производителя — модель не выбрана, потока нет');
  assert(optionTexts(meta('modelId')).join(',') === 'модель не выбрана,AV-03BD,AA-12FB', 'модели BAS-IP: ' + optionTexts(meta('modelId')).join(', '));
  change(meta('modelId'), 'basip-av03bd');
  assert(line('rtspUrl') === 'rtsp://10.50.0.9:8554/ch01' && !sections().includes('Модель не выбрана') &&
    d.getElementById('psModel').textContent.includes('rtsp://{host}:8554/ch01'), 'шаблон RTSP BAS-IP: ' + line('rtspUrl'));
  change(meta('vendor'), 'Beward');
  change(meta('modelId'), 'beward-dks15374');
  change(meta('unlock'), 'http');
  assert(statValue('Запись в панель') === 'Записано', 'смена модели в панель не пишется — состояние «записано»');
  click(d.querySelector('#psModel [data-set="models"]'), 'ссылка на справочник');
  assert(cardTitle() === 'Настройки установки' && !!d.getElementById('settingsPanelModels'), 'ссылка открывает справочник моделей в настройках');

  console.log('— зона не требует записи, перевыпуск пароля — требует —');
  openPanel('Въезд на территорию', 'Отрадное');
  const routesBefore = line('routesLine');
  const callsBefore = statValue('Кого вызывает');
  const h7aZone = Array.from(meta('zoneId').options).find(o => o.textContent.includes('7А'));
  change(meta('zoneId'), h7aZone.value);
  assert(statValue('Кого вызывает') !== callsBefore && line('routesLine') !== routesBefore &&
    line('routesLine').startsWith(statValue('Кого вызывает') + ' код'),
    'смена зоны пересчитала таблицу маршрутов: ' + routesBefore + ' → ' + line('routesLine'));
  assert(line('writeLine').startsWith('записано') && statValue('Запись в панель') === 'Записано', 'смена зоны не меняет «записано»');
  change(meta('zoneId'), Array.from(meta('zoneId').options).find(o => o.textContent.includes('Весь объект')).value);
  assert(statValue('Кого вызывает') === callsBefore && line('writeLine').startsWith('записано'), 'зону вернули — запись не нужна');
  click(action('regen-password'), 'перевыпуск');
  assert(d.getElementById('confirmText').textContent.includes('Пароль нужно будет записать в панель'),
    'подтверждение перевыпуска говорит, что пароль надо записать в панель');
  confirmOk();
  assert(line('writeLine').includes('нужно записать: новый пароль') && statValue('Запись в панель') === 'Нужно записать',
    'после перевыпуска — «нужно записать: новый пароль»: ' + line('writeLine'));
  assert(line('sipLine').startsWith('нет') && statValue('Связь') === 'Нет SIP-регистрации' &&
    d.querySelector('#panelWrites .list-item .pill.warn') !== null,
    'старый пароль не действует — регистрации нет, учётка помечена «изменено»: ' + line('sipLine') + ' / ' + statValue('Связь'));
  click(action('write-panel'), 'записать');
  assert(line('writeLine').includes('записываем') && action('write-panel').disabled, 'запись идёт: кнопка недоступна');
  await sleep(800);
  assert(line('writeLine').startsWith('записано') && line('sipLine').startsWith('есть') && statValue('Связь') === 'На связи' &&
    lastToast().textContent.includes('настройки записаны'), 'записали — «записано», регистрация вернулась: ' + line('writeLine'));
  openPanel('Калитка', 'улица Садовая, дом 12');
  const sadovaya = cardTitle();
  click(d.querySelector('#cardBreadcrumb [data-goto]'), 'объект');
  change(meta('server'), 'sip2.axxonnet.test');
  assert(lastToast().textContent.includes('панели нужно записать заново'), 'смена сервера объекта: панели нужно записать заново');
  openPanel('Калитка', 'улица Садовая, дом 12');
  assert(sadovaya === 'Калитка' && line('writeLine').includes('нужно записать: сервер') && line('sipLine').startsWith('нет'),
    'панель объекта — «нужно записать: сервер»: ' + line('writeLine'));
  click(d.querySelector('#cardBreadcrumb [data-goto]'), 'объект');
  change(meta('server'), 'sip1.axxonnet.test');
  openPanel('Калитка', 'улица Садовая, дом 12');
  assert(line('writeLine').startsWith('записано') && line('sipLine').startsWith('есть'), 'сервер вернули — снова «записано»');

  console.log('— «Записать в панель»: без адреса — ошибка, с адресом — записано —');
  openPanel('Тамбурная дверь 5-го этажа');
  assert(meta('host').value === '' && line('writeLine').includes('нужно записать: новая панель') &&
    d.getElementById('camPreview').textContent === 'нет адреса панели — превью недоступно',
    'панель без адреса: нужно записать, превью недоступно');
  assert(line('sipLine').includes('ещё не регистрировалась') && !d.getElementById('lostBanner'),
    'панель, не выходившая на связь, не помечена «не на связи»');
  click(action('write-panel'), 'записать без адреса');
  await sleep(800);
  assert(line('writeLine').includes('ошибка: не задан адрес панели') && statValue('Запись в панель') === 'Ошибка',
    'без адреса — ошибка с понятной причиной: ' + line('writeLine'));
  change(meta('host'), '10.50.5.9');
  click(action('write-panel'), 'записать с адресом');
  await sleep(800);
  assert(line('writeLine').startsWith('записано') && line('sipLine').startsWith('есть') && line('cloudLine').startsWith('есть'),
    'с адресом — «записано», панель зарегистрировалась: ' + line('writeLine'));
  assert(line('rtspUrl') === 'rtsp://10.50.5.9/av0_0', 'поток камеры собрался из нового адреса');

  console.log('— «Открыть дверь»: связь есть, связи нет, заблокирована —');
  openPanel('Въезд на территорию', 'Отрадное');
  click(action('open-door'), 'открыть');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Открыть дверь?' &&
    d.getElementById('confirmText').textContent.includes('реле 1'), 'открытие двери спрашивает подтверждение');
  confirmOk();
  await sleep(800);
  assert(line('openLine').includes('выполнено: реле 1') && line('openLine').includes('сегодня в'),
    'связь есть — «выполнено» со временем: ' + line('openLine'));
  change(meta('apiPassword'), 'wrong');
  click(action('open-door'), 'открыть с чужим паролем');
  confirmOk();
  await sleep(800);
  assert(line('openLine').includes('отказ: панель не приняла логин и пароль'), 'логин не принят — «отказ»: ' + line('openLine'));
  click(action('check-status'), 'проверить связь');
  assert(line('checkLine').includes('неверный логин') && line('cloudLine').includes('неверный логин'),
    '«Проверить связь» — «неверный логин»: ' + line('checkLine'));
  openPanel('Калитка подземного въезда');
  click(action('open-door'), 'открыть без связи');
  confirmOk();
  await sleep(800);
  assert(line('openLine').includes('недоступно: панель не отвечает'), 'нет связи — «недоступно»: ' + line('openLine'));
  openPanel('Калитка', 'улица Садовая, дом 12');
  click(d.querySelector('.form-toggle[data-action="toggle-blocked"]'), 'заблокировать');
  confirmOk();
  const openBtn = action('open-door');
  assert(openBtn.getAttribute('aria-disabled') === 'true' && openBtn.title.includes('заблокирована'), 'заблокирована — кнопка недоступна с объяснением');
  click(openBtn, 'открыть заблокированную');
  assert(!modalVisible() && lastToast().textContent.includes('заблокирована'), 'нажатие объясняет причину, подтверждения нет');
  assert(statValue('Связь') === 'Заблокирована' && line('sipLine').includes('учётка заблокирована'), 'у заблокированной нет SIP-регистрации');
  openFleet();
  click(d.querySelector('.fleet-filter-btn[data-mode="blocked"]'), 'filter blocked');
  assert(fleetNames().join(',') === 'Калитка', 'фильтр «Заблокированы»: ' + fleetNames().join(','));
  click(d.querySelector('.fleet-filter-btn[data-mode="offline"]'), 'filter offline');
  assert(!fleetNames().includes('Калитка'), 'заблокированная не входит в «Офлайн»');
  openPanel('Калитка', 'улица Садовая, дом 12');
  click(d.querySelector('.form-toggle[data-action="toggle-blocked"]'), 'разблокировать');
  confirmOk();
  assert(statValue('Связь') === 'На связи' && !action('open-door').hasAttribute('aria-disabled'), 'разблокировали — дверь снова открывается');

  console.log('— DTMF-код: пусто — жилец не откроет дверь в звонке —');
  openPanel('Дверь: Подъезд 1', 'Ивановские дачи');
  assert(meta('unlock').value === 'dtmf' && meta('dtmfCode').value === '' &&
    line('dtmfWarn').includes('жилец не сможет открыть дверь в звонке'), 'способ DTMF и код пуст — предупреждение');
  change(meta('dtmfCode'), 'abc');
  assert(meta('dtmfCode').value === '' && lastToast().textContent.includes('DTMF-код — цифры'), 'неверный DTMF-код не принят');
  change(meta('dtmfCode'), '12#');
  assert(!d.getElementById('dtmfWarn') && line('writeLine').includes('нужно записать: DTMF-код открытия'),
    'код задан — предупреждения нет, код нужно записать в панель: ' + line('writeLine'));
  change(meta('dtmfCode'), '');
  assert(!!d.getElementById('dtmfWarn') && line('writeLine').startsWith('записано'), 'код вернули — снова «записано»');

  console.log('— состояние: две строки и «не на связи» —');
  openPanel('Калитка подземного въезда');
  assert(line('sipLine') === 'нетс вчера в 22:40' && line('cloudLine') === 'нет ответапоследняя связь вчера в 22:40',
    'две строки: SIP-регистрация и связь облака: ' + line('sipLine') + ' / ' + line('cloudLine'));
  assert(line('lostBanner').includes('Панель не на связи с вчера в 22:40') && statValue('Связь') === 'Не на связи' &&
    sections().includes('Панель не на связи с вчера в 22:40 — подробности в разделе «Состояние»'),
    'плашка «Панель не на связи с …» и сигнал вверху карточки');
  assert(line('writeLine').includes('ошибка: панель не отвечает') && line('writeLine').includes('не записано: транспорт'),
    'ошибка записи: панель не отвечает, не записан транспорт: ' + line('writeLine'));
  assert(d.getElementById('psState').textContent.includes('User-Agent') && d.getElementById('psState').textContent.includes('Прошивка'),
    'User-Agent и прошивка');
  click(action('check-status'), 'проверить связь');
  assert(line('checkLine').includes('нет ответа') && lastToast().textContent.includes('панель не отвечает'),
    'одна кнопка «Проверить связь»: нет ответа');
  assert(count('#cardSections [data-action="check-status"]') === 1 && !/Опросить/.test(sections()), '«Опросить» объединён с «Проверить связь»');
  openPanel('Главный въезд (Сити Бэй)');
  assert(line('writeLine').includes('расхождение: на панели другой сервер (sip1.axxonnet.test)') && !d.getElementById('lostBanner') &&
    line('sipLine').startsWith('нет') && line('cloudLine').startsWith('есть'),
    'расхождение: на панели другой сервер, облако на связи: ' + line('writeLine'));
  openPanel('дом 7Б — входная группа');
  assert(line('writeLine').includes('нужно записать: новый пароль'), 'в демо недавно перевыпущен пароль: ' + line('writeLine'));
  openPanel('221B — main entrance');
  assert(line('rtspUrl') === 'rtsp://10.60.0.9:8554/ch01' && meta('dtmfCode').value === '*1' && !d.getElementById('lostBanner') &&
    line('sipLine').startsWith('есть'), 'BAS-IP в Лондоне на связи, DTMF-код задан');

  console.log('— окно создания панели: с адресом и без —');
  openPanel('Въезд на территорию', 'Отрадное');
  click(d.getElementById('addButton'), 'добавить панель');
  assert(optionTexts(d.getElementById('pModel')).join(',') === 'DKS-15374,DKS-15122', 'модель — из справочника производителя');
  assert(!!d.getElementById('pHost') && optionTexts(d.getElementById('pAccess')).join(',') === 'Прямой адрес,Агент на объекте,Туннель' &&
    optionTexts(d.getElementById('pUnlock')).join(',') === 'DTMF-код в звонке,HTTP-команда (вне звонка)',
    'в окне — адрес, способ доступа и способ открытия');
  assert(d.getElementById('pHostWarn').textContent.includes('Без адреса облако не запишет настройки в панель и не откроет дверь') &&
    d.getElementById('pHostWarn').getAttribute('aria-live') === 'polite', 'без адреса — предупреждение');
  change(d.getElementById('pVendor'), 'BAS-IP');
  assert(optionTexts(d.getElementById('pModel')).join(',') === 'AV-03BD,AA-12FB', 'сменили производителя — модели BAS-IP');
  change(d.getElementById('pVendor'), 'Beward');
  change(d.getElementById('pModel'), 'beward-dks15122');
  assert(optionTexts(d.getElementById('pUnlock')).join(',') === 'DTMF-код в звонке', 'способы открытия — по модели');
  change(d.getElementById('pModel'), 'beward-dks15374');
  type(d.getElementById('pHost'), 'http://10.0.0.50');
  assert(d.getElementById('pHostWarn').textContent === '', 'адрес введён — предупреждения нет');
  click(d.getElementById('pOk'), 'создать с плохим адресом');
  assert(modalVisible() && d.getElementById('pErr').textContent.includes('без http://'), 'адрес со схемой не принят');
  type(d.getElementById('pHost'), '10.0.0.50');
  change(d.getElementById('pAccess'), 'agent');
  click(d.getElementById('pOk'), 'создать с адресом');
  assert(!modalVisible() && cardType() === 'Вызывная панель' && meta('host').value === '10.0.0.50' && meta('access').value === 'agent' &&
    line('writeLine').includes('нужно записать: новая панель'), 'панель с адресом создана — «нужно записать: новая панель»');
  click(action('write-panel'), 'записать новую');
  await sleep(800);
  assert(line('writeLine').includes('ошибка: не заданы логин и пароль веб-API'), 'логина веб-API нет — понятная ошибка: ' + line('writeLine'));
  change(meta('apiLogin'), 'admin');
  change(meta('apiPassword'), 'secret1');
  click(action('write-panel'), 'записать с логином');
  await sleep(800);
  assert(line('writeLine').startsWith('записано') && statValue('Связь') === 'На связи', 'логин задан — записано, панель на связи');
  click(d.getElementById('addButton'), 'ещё панель');
  click(d.getElementById('pOk'), 'создать без адреса');
  const noAddrName = cardTitle();
  assert(cardType() === 'Вызывная панель' && meta('host').value === '' && line('writeLine').includes('нужно записать: новая панель') &&
    line('sipLine').includes('ещё не регистрировалась'), 'панель без адреса создана — «нужно записать: новая панель»');
  click(d.querySelector('#treeContainer .tree-view-row'), 'таблица');
  click(d.querySelector('.fleet-filter-btn[data-mode="write"]'), 'filter write');
  assert(fleetCells(10).every(t => t !== 'записано') && fleetNames().includes(noAddrName),
    '«Требуют записи» — новая панель без адреса там: ' + fleetNames().join(' | '));
  click(d.querySelector('.fleet-filter-btn[data-mode="all"]'), 'filter all');

  console.log('— та же модель за рубежом —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('country', 'United Kingdom');
  assert(cardType() === 'Страна · профиль GB' && sections().includes('AddressBase'), 'профиль GB');
  assert(sections().includes('221B Baker Street'), 'адрес по шаблону GB: дом впереди улицы');
  openByName('floor', 'Ground floor');
  assert(sections().includes('этаж входа по профилю GB') && statValue('Уровень') === '0', 'вход — уровень 0 по профилю');
  openByName('premise', 'Flat 3B');
  assert(meta('number').value === '3B' && meta('callCode').value === '303', 'номер «3B» — строка, код 303 — число');
  assert(crumbs().includes('United Kingdom') && crumbs().includes('Baker Street Estate'), 'крошки: адрес GB и объект');
  assert(hasChip(liByName('addr', 'Greater London'), 'reg'), 'над улицей в реестре GB иерархии нет — «нет в реестре»');

  console.log('— удалённую страну можно завести снова —');
  menu(liByName('country', 'Россия'), 'add-country');
  assert(lastToast().textContent.includes('уже заведены'), 'пока обе страны есть, свободных профилей нет');
  menu(liByName('country', 'United Kingdom'), 'delete-node');
  assert(lastToast().textContent.includes('Baker Street Estate'), 'объект Британии уйдёт вместе с последним домом');
  menu(liByName('country', 'Россия'), 'add-country');
  assert(lastToast().textContent.includes('удаляется'), 'пока идёт отсчёт, профиль занят — и это сказано: ' + lastToast().textContent);
  await sleep(6800);
  assert(byType('country') === 1 && scopeSelect.options.length === 7, 'Британия удалена вместе с объектом');
  openByName('country', 'Россия');
  click(d.getElementById('addButton'), '«Добавить» при выбранной и единственной стране');
  const addMenu = d.querySelector('.node-dropdown.open');
  assert(!!addMenu && addMenu.textContent.includes('Добавить элемент адреса') && addMenu.textContent.includes('Добавить страну'),
    'кнопка «Добавить» предлагает и элемент адреса в выбранную страну, и новую страну');
  click(addMenu && addMenu.querySelector('[data-action="add-country"]'), 'Добавить страну');
  assert(modalVisible() && d.getElementById('mCountry').value === 'GB', 'при выбранной России можно завести другую страну');
  cancelModal();
  click(action('add-country'), 'кнопка в карточке страны');
  assert(modalVisible() && d.getElementById('mCountry').value === 'GB', 'то же — из карточки страны');
  click(d.getElementById('mOk'), 'создать');
  assert(byType('country') === 2 && cardType() === 'Страна · профиль GB', 'страна заведена заново: ' + cardType());

  console.log('— настройки установки: вид в правой части —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('house', 'дом 14, корп. 2');
  click(setBtn, 'settingsBtn');
  assert(cardTitle() === 'Настройки установки' && d.getElementById('cardSub').textContent ===
    'Параметры всей установки. В продукте — только для администратора облака', 'кнопка «Настройки» открывает вид с заголовком и пояснением');
  assert(!modalVisible() && !d.getElementById('detailCard').classList.contains('hidden'), 'это вид в правой части, а не модальное окно');
  assert(!d.querySelector('#treeContainer .tree-node.active'), 'выбор в дереве снят');
  assert(setBtn.classList.contains('active') && setBtn.getAttribute('aria-pressed') === 'true', 'кнопка нажата, пока вид открыт');
  assert(crumbs() === 'Серверы SIP·Справочники', 'на месте крошек — переходы к разделам: ' + crumbs());
  type(search, 'Садовая');
  assert(cardTitle() === 'Настройки установки' && visible('#treeContainer .tree-node[data-type="addr"]').map(nodeText).includes('улица Садовая'),
    'поиск по дереву работает и вид не закрывает');
  click(d.getElementById('searchClear'), 'searchClear');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  assert(cardTitle() === 'Настройки установки', 'смена вкладки дерева вид не закрывает');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('addr', 'Москва');
  assert(cardType() === 'Субъект РФ' && !setBtn.classList.contains('active') && d.getElementById('cardSub').classList.contains('hidden'),
    'выбор узла в дереве возвращает обычную карточку, кнопка отжата');
  click(setBtn, 'settingsBtn');
  click(setBtn, 'settingsBtn ещё раз');
  assert(cardType() === 'Субъект РФ' && cardTitle() === 'Москва', 'повторное нажатие возвращает к прежней карточке');

  console.log('— настройки: серверы SIP —');
  click(setBtn, 'settingsBtn');
  const srvRows = () => Array.from(d.querySelectorAll('#serverTable tbody tr'));
  const srvRow = (a) => srvRows().find(r => r.dataset.server === a) || null;
  const srvAct = (a, act) => { const r = srvRow(a); return r && r.querySelector('[data-set="' + act + '"]'); };
  assert(srvRows().map(r => r.dataset.server).join(',') === 'sip1.axxonnet.test,sip2.axxonnet.test,sip-uk-1.axxoncloud.com',
    'в таблице серверы установки: ' + srvRows().map(r => r.dataset.server).join(', '));
  assert(srvRows()[0].textContent.includes('по умолчанию для новых объектов') &&
    srvRows().slice(1).every(r => !r.textContent.includes('по умолчанию для новых объектов')), 'по умолчанию — первый');
  assert(srvRow('sip1.axxonnet.test').querySelector('.srv-count').textContent === '5 объектов' &&
    srvRow('sip2.axxonnet.test').textContent.includes('CityBay'), 'у сервера — число объектов и их имена: ' +
    srvRow('sip1.axxonnet.test').querySelector('.srv-count').textContent);
  click(srvRow('sip2.axxonnet.test').querySelector('[data-goto]'), 'объект сервера');
  assert(cardType() === 'Объект обслуживания' && cardTitle() === 'CityBay (Сити Бэй)' && !setBtn.classList.contains('active'),
    'имя объекта ведёт в его карточку: ' + cardTitle());
  click(setBtn, 'settingsBtn');
  click(d.getElementById('serverAddBtn'), 'добавить сервер');
  assert(modalVisible() && !!d.getElementById('srvAddr'), 'окно «Добавить сервер SIP»');
  d.getElementById('srvAddr').value = 'sip server';
  click(d.getElementById('srvOk'), 'плохой адрес');
  assert(d.getElementById('srvErr').textContent.includes('доменное имя') && modalVisible(), 'адрес с пробелом не принят: ' + d.getElementById('srvErr').textContent);
  d.getElementById('srvAddr').value = 'http://sip3.axxonnet.test:5060';
  click(d.getElementById('srvOk'), 'адрес со схемой');
  assert(d.getElementById('srvErr').textContent.includes('без http://'), 'схема и порт не принимаются');
  d.getElementById('srvAddr').value = 'SIP2.axxonnet.test';
  click(d.getElementById('srvOk'), 'повтор');
  assert(d.getElementById('srvErr').textContent.includes('уже есть'), 'повтор не принят, регистр не важен: ' + d.getElementById('srvErr').textContent);
  d.getElementById('srvAddr').value = 'sip3.axxonnet.test';
  click(d.getElementById('srvOk'), 'sip3');
  assert(!modalVisible() && !!srvRow('sip3.axxonnet.test') && srvRows().length === 4 && lastToast().textContent.includes('добавлен'),
    'сервер добавлен в конец списка');
  assert(srvRow('sip3.axxonnet.test').querySelector('.srv-count').textContent === '0 объектов', 'объектов на нём нет');
  click(srvAct('sip3.axxonnet.test', 'server-default'), 'сделать по умолчанию');
  assert(srvRows()[0].dataset.server === 'sip3.axxonnet.test' && srvRows()[0].textContent.includes('по умолчанию для новых объектов') &&
    !!srvAct('sip1.axxonnet.test', 'server-default'), 'sip3 стал сервером по умолчанию, у sip1 появилась кнопка');

  openByName('addr', 'улица Садовая');
  click(action('add-house'), 'новый дом');
  assert(modalText().includes('сервер по умолчанию (sip3.axxonnet.test)'), 'окно дома называет сервер по умолчанию');
  d.getElementById('hp-num').value = '16';
  click(d.getElementById('mOk'), 'дом 16');
  assert(cardTitle() === 'дом 16' && lastToast().textContent.includes('объект обслуживания создан вместе с ним'), 'дом с новым объектом создан');
  click(Array.from(d.querySelectorAll('#cardBreadcrumb .crumb-link')).find(a => a.title === 'Объект обслуживания'), 'объект дома');
  assert(cardType() === 'Объект обслуживания' && meta('server').value === 'sip3.axxonnet.test',
    'новый объект получил сервер по умолчанию: ' + meta('server').value);
  assert(optionTexts(meta('server')).join(',') === 'sip3.axxonnet.test,sip1.axxonnet.test,sip2.axxonnet.test,sip-uk-1.axxoncloud.com',
    'выбор сервера в карточке объекта — из списка настроек: ' + optionTexts(meta('server')).join(', '));
  const freshObj = cardTitle();

  click(setBtn, 'settingsBtn');
  assert(srvRow('sip3.axxonnet.test').querySelector('.srv-count').textContent === '1 объект' &&
    srvRow('sip3.axxonnet.test').textContent.includes(freshObj), 'на sip3 теперь новый объект');
  assert(srvAct('sip3.axxonnet.test', 'server-delete').getAttribute('aria-disabled') === 'true', 'удаление сервера с объектами недоступно');
  click(srvAct('sip3.axxonnet.test', 'server-delete'), 'удалить sip3 с объектом');
  assert(!modalVisible() && !!srvRow('sip3.axxonnet.test') && lastToast().textContent.includes('удалить нельзя'),
    'сервер с объектами не удаляется, сказано почему: ' + lastToast().textContent);
  click(srvAct('sip1.axxonnet.test', 'server-delete'), 'удалить sip1');
  assert(!modalVisible() && !!srvRow('sip1.axxonnet.test'), 'и sip1 с объектами не удаляется');

  click(srvRow('sip3.axxonnet.test').querySelector('[data-goto]'), 'объект на sip3');
  change(meta('server'), 'sip1.axxonnet.test');
  assert(meta('server').value === 'sip1.axxonnet.test' && lastToast().textContent.includes('Сервер объекта сменён'), 'объект перенесён на sip1');
  click(setBtn, 'settingsBtn');
  assert(srvRow('sip3.axxonnet.test').querySelector('.srv-count').textContent === '0 объектов' &&
    !srvAct('sip3.axxonnet.test', 'server-delete').hasAttribute('aria-disabled'), 'sip3 опустел — удалить можно');
  click(srvAct('sip3.axxonnet.test', 'server-delete'), 'удалить sip3');
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('Сервером по умолчанию станет sip1.axxonnet.test'),
    'удаление спрашивает подтверждение и называет новый сервер по умолчанию: ' + modalText());
  cancelModal();
  assert(!!srvRow('sip3.axxonnet.test'), 'отмена — сервер на месте');
  click(srvAct('sip3.axxonnet.test', 'server-delete'), 'удалить sip3');
  confirmOk();
  assert(!srvRow('sip3.axxonnet.test') && srvRows()[0].dataset.server === 'sip1.axxonnet.test' && lastToast().textContent.includes('удалён'),
    'после подтверждения сервер удалён, по умолчанию снова sip1');

  console.log('— настройки: справочники —');
  const ptRow = (label) => Array.from(d.querySelectorAll('#settingsPremiseTypes .list-item'))
    .find(r => r.querySelector('.name').textContent === label) || null;
  const ptAct = (label, act) => { const r = ptRow(label); return r && r.querySelector('[data-set="' + act + '"]'); };
  assert(!!ptRow('Машиноместо') && ptRow('Машиноместо').textContent.includes('нежилое') &&
    !!d.querySelector('#settingsPanelTypes') && d.getElementById('settingsPanelTypes').textContent.includes('Этажная дверь'),
    'типы помещений и панелей профиля RU — в настройках');
  assert(!d.querySelector('#settingsPanelTypes [data-set]'), 'типы панелей — только просмотр');
  const modelRows = Array.from(d.querySelectorAll('#settingsPanelModels .list-item'));
  assert(modelRows.map(r => r.querySelector('.name').textContent).join(',') === 'Beward DKS-15374,Beward DKS-15122,BAS-IP AV-03BD,BAS-IP AA-12FB',
    'справочник моделей в настройках: по две модели Beward и BAS-IP');
  assert(modelRows[1].textContent.includes('реле: 1') && modelRows[1].textContent.includes('открытие: DTMF в звонке ·') &&
    modelRows[2].textContent.includes('rtsp://{host}:8554/ch01'), 'у модели — реле, способы открытия и шаблон RTSP');
  assert(!d.querySelector('#settingsPanelModels [data-set], #settingsPanelModels input, #settingsPanelModels button'),
    'справочник моделей — только для чтения');
  const modelsNote = d.getElementById('settingsPanelModels').nextElementSibling.textContent;
  assert(modelsNote.includes('шаблоны не проверены на панелях'), 'пометка: шаблоны не проверены на панелях — ' + modelsNote);
  assert(!ptAct('Машиноместо', 'type-delete') && !ptAct('Машиноместо', 'type-rename') &&
    ptRow('Машиноместо').textContent.includes('из профиля'), 'встроенный тип не удаляется и не переименовывается');
  const profRows = Array.from(d.querySelectorAll('#settingsProfiles .list-item'));
  assert(profRows.length === 2 && profRows.every(r => !!r.querySelector('[data-goto]')), 'профили стран — со ссылкой на карточку страны');
  d.getElementById('newTypeName').value = 'Колясочная';
  click(d.querySelector('#cardSections [data-set="type-add"]'), 'добавить тип');
  assert(!!ptRow('Колясочная') && ptRow('Колясочная').textContent.includes('свой тип установки · не используется'),
    'свой тип дописан к базовым: ' + (ptRow('Колясочная') || { textContent: '—' }).textContent);
  d.getElementById('newTypeName').value = 'машиноместо';
  click(d.querySelector('#cardSections [data-set="type-add"]'), 'дубль типа');
  assert(lastToast().textContent.includes('уже есть'), 'дубль базового типа не принят: ' + lastToast().textContent);
  click(ptAct('Колясочная', 'type-rename'), 'переименовать');
  d.getElementById('tName').value = 'Кладовая';
  click(d.getElementById('tOk'), 'в дубль');
  assert(d.getElementById('tErr').textContent.includes('уже есть'), 'переименовать в существующий тип нельзя');
  d.getElementById('tName').value = 'Велосипедная';
  click(d.getElementById('tOk'), 'переименовать');
  assert(!modalVisible() && !!ptRow('Велосипедная') && !ptRow('Колясочная'), 'свой тип переименован');

  openByName('floor', 'Этаж 1', inside('дом 7А'));
  click(action('add-premise'), 'помещение своего типа');
  pickOption('mType', t => t.startsWith('Велосипедная'));
  click(d.getElementById('mOk'), 'создать');
  const bikeName = cardTitle();
  assert(cardType() === 'Помещение' && bikeName.startsWith('Велосипедная '), 'помещение своего типа создано: ' + bikeName);
  click(setBtn, 'settingsBtn');
  assert(ptRow('Велосипедная').textContent.includes('1 помещение') &&
    ptAct('Велосипедная', 'type-delete').getAttribute('aria-disabled') === 'true', 'видно, что тип используется');
  click(ptAct('Велосипедная', 'type-delete'), 'удалить используемый');
  assert(!modalVisible() && !!ptRow('Велосипедная') && lastToast().textContent.includes('удалить нельзя'),
    'используемый тип не удаляется: ' + lastToast().textContent);
  click(ptAct('Велосипедная', 'type-rename'), 'переименовать используемый');
  d.getElementById('tName').value = 'Колясочная';
  click(d.getElementById('tOk'), 'переименовать');
  const renamed = bikeName.replace('Велосипедная', 'Колясочная');
  assert(!!liByName('premise', renamed) && !liByName('premise', bikeName) && lastToast().textContent.includes('переименовано помещений: 1'),
    'переименование типа пересобрало имя помещения: ' + renamed);
  d.getElementById('newTypeName').value = 'Сушилка';
  click(d.querySelector('#cardSections [data-set="type-add"]'), 'Сушилка');
  click(ptAct('Сушилка', 'type-delete'), 'удалить неиспользуемый');
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('Сушилка'), 'удаление своего типа спрашивает подтверждение');
  cancelModal();
  assert(!!ptRow('Сушилка'), 'отмена — тип на месте');
  click(ptAct('Сушилка', 'type-delete'), 'удалить неиспользуемый');
  confirmOk();
  assert(!ptRow('Сушилка') && lastToast().textContent.includes('удалён'), 'неиспользуемый свой тип удалён');
  click(d.querySelector('#settingsCode [data-id="GB"]'), 'профиль GB');
  assert(!!ptRow('Maisonette') && !ptRow('Машиноместо') && d.getElementById('settingsPanelTypes').textContent.includes('Core door'),
    'переключатель профиля показывает справочники GB');
  click(d.querySelector('#settingsProfiles .list-item [data-goto]'), 'открыть карточку страны');
  assert(cardType() === 'Страна · профиль RU' && !setBtn.classList.contains('active'), 'ссылка открывает карточку страны');
  click(d.getElementById('countryTypesLink'), 'ссылка из карточки страны');
  assert(cardTitle() === 'Настройки установки' && !!ptRow('Машиноместо'), 'ссылка из карточки страны ведёт в справочники её профиля');

  console.log('— сброс —');
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  assert(nodes() === 1196 && byType('premise') === 814 && status().includes('804 жильца'), 'после сброса вернулся демо-набор: ' + nodes());
  assert(scopeSelect.options.length === 8, 'после сброса семь объектов');
  assert(d.querySelectorAll('.tree-tab.active')[0].dataset.tab === 'addr', 'линза «Адреса»');

  // ===== Шаг 4: ключи, коды доступа и консьерж. Демо — сразу после сброса =====
  console.log('— вкладка «Доступ»: ключи и коды объекта —');
  const accessTab = () => click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  const accessRows = () => Array.from(d.querySelectorAll('#treeContainer .tree-access')).filter(li => !li.classList.contains('hidden'));
  const accessHolders = () => accessRows().map(li => li.querySelector('.node-text').firstChild.textContent);
  const accessRow = (text) => accessRows().find(li => li.textContent.includes(text)) || null;
  const openAccessRow = (text) => {
    const li = accessRow(text);
    if (!li) { fail('нет строки «' + text + '» во вкладке «Доступ»'); return; }
    click(li.querySelector('.node-content'), text);
  };
  const accessFilter = (mode) => click(d.querySelector('[data-access-filter="' + mode + '"]'), 'фильтр ' + mode);
  const accessView = (v) => click(d.querySelector('[data-access-view="' + v + '"]'), 'вид ' + v);
  const modalErr = (id) => d.getElementById(id).textContent;
  const offline = () => { const el = d.querySelector('#offlineLine > div'); return el ? el.textContent : ''; };
  scopeTo('Отрадное');
  accessTab();
  assert(d.querySelector('.tree-tab[data-tab="access"]').classList.contains('active') && !!d.getElementById('accessView') &&
    !!d.getElementById('accessFilter') && d.querySelector('[data-access-view="keys"]').getAttribute('aria-pressed') === 'true',
    'вкладка «Доступ»: переключатель «Ключи и коды / Консьерж» и фильтры статуса');
  assert(accessRows().length === 9 && accessRows().every(li => !!li.dataset.key), 'в «Отрадном» 9 ключей и кодов: ' + accessRows().length);
  assert(status().includes('6 ключей') && status().includes('3 кода') && status().includes('1 заблокировано') &&
    status().includes('1 истекает за 30 дней') && status().includes('1 пост консьержа'), 'строка состояния вкладки: ' + status());
  assert(!!accessRow('045A3B92E16F80') && !accessRows().some(li => /4826|7531|3092/.test(li.textContent + li.querySelector('.node-content').title)),
    'UID ключа в списке виден целиком, коды скрыты');
  const byFilter = {};
  ['active', 'expired', 'blocked', 'soon', 'orphan'].forEach(m => { accessFilter(m); byFilter[m] = accessHolders(); });
  assert(byFilter.active.length === 6 && !byFilter.active.includes('почта') && !byFilter.active.includes('ремонт лифтов') &&
    !byFilter.active.includes('Козлов Дмитрий'), 'действуют 6 — без истёкшего, будущего и заблокированного: ' + byFilter.active.join(', '));
  assert(byFilter.expired.join() === 'почта' && byFilter.blocked.join() === 'Козлов Дмитрий' && byFilter.soon.join() === 'ремонт, кв. 112',
    'истекли — почта, заблокирован — ключ Козлова, истекает за 30 дней — ремонт: ' +
    [byFilter.expired, byFilter.blocked, byFilter.soon].map(x => x.join(', ')).join(' | '));
  assert(byFilter.orphan.join() === 'Смирнов Олег' && accessRow('Смирнов Олег').textContent.includes('нет членства'),
    'владелец без действующего членства — Смирнов (гость, срок истёк): ' + byFilter.orphan.join(', '));
  accessFilter('all');
  type(search, '4826');
  const bySearch = [accessHolders().join()];
  type(search, '04d5');
  bySearch.push(accessHolders().join());
  type(search, 'брелок');
  bySearch.push(accessHolders().sort().join());
  type(search, '');
  assert(bySearch[0] === 'уборка' && bySearch[1] === 'Козлов Дмитрий' && bySearch[2] === 'Иванов Сергей,Козлов Дмитрий',
    'поиск по значению кода, по части UID и по названию: ' + bySearch.join(' | '));
  scopeTo('Раменки-парк');
  assert(accessRows().length === 4 && status().includes('1 пост консьержа'), 'вкладка следует за объектом: в «Раменки-парке» 4 ключа и кода');
  change(scopeSelect, '');
  assert(accessRows().length === 18 && status().includes('2 поста консьержа') && accessRow('045A3B92E16F80').textContent.includes('Отрадное'),
    'без объекта — все 18 и 2 поста, у строки видно объект: ' + accessRows().length);
  scopeTo('Отрадное');

  console.log('— карточка панели: ключи, консьерж и «При обрыве связи» —');
  openPanel('Дверь: Подъезд 1 (7Б)');
  const writeNames = () => Array.from(d.querySelectorAll('#panelWrites .list-item .name')).map(x => x.textContent);
  assert(line('writeLine').includes('нужно записать: ключи и коды'),
    'ключ Козлова заблокирован, но ещё в панели — «нужно записать: ключи и коды»: ' + line('writeLine'));
  assert(writeNames().includes('Ключи и коды доступа: 3 (из них 0 ждут записи)') &&
    writeNames().includes('Консьерж: Пост охраны у въезда, прямой адрес 192.168.10.20') &&
    d.getElementById('panelWrites').textContent.includes('ещё не удалены: 1'),
    'в «Что облако пишет в панель» — ключи и коды и консьерж: ' + writeNames().slice(6).join(' | '));
  assert(offline() === 'При обрыве связи: дверь откроют 3 ключа или кода; консьерж — вызов напрямую' &&
    d.getElementById('offlineLine').getAttribute('aria-live') === 'polite' && line('offlineKeys').includes('ещё не удалены: 1') &&
    line('offlinePost').includes('прямой адрес 192.168.10.20'), 'раздел «При обрыве связи»: ' + offline());
  click(d.getElementById('offlineKeysLink'), 'ключи и коды панели');
  assert(d.querySelector('.tree-tab[data-tab="access"]').classList.contains('active') && cardType() === 'Вызывная панель' &&
    line('accessContext').includes('Панель «Дверь: Подъезд 1 (7Б)»') && accessHolders().join() === 'Иванов Сергей,Козлов Дмитрий,почта,ремонт лифтов,уборка,УК',
    'ссылка открывает «Доступ» с отбором по панели — с истёкшим, будущим и ещё не удалённым ключом; карточка панели остаётся: ' + accessHolders().join(', '));
  click(d.querySelector('[data-access-clear]'), 'снять отбор');
  assert(accessRows().length === 9 && !d.getElementById('accessContext'), 'отбор снят — снова 9');
  openPanel('Дверь: Подъезд 1 (7Б)');
  click(d.getElementById('offlinePostLink'), 'посты панели');
  assert(d.querySelector('[data-access-view="posts"]').getAttribute('aria-pressed') === 'true' && accessRows().length === 1 &&
    !!accessRow('Пост охраны у въезда'), 'вторая ссылка — посты консьержа этой панели');
  click(d.querySelector('[data-access-clear]'), 'снять отбор');
  accessView('keys');
  change(scopeSelect, '');
  openPanel('Тамбурная дверь 5-го этажа');
  assert(offline() === 'При обрыве связи: дверь откроют 0 ключей и кодов; консьерж — не настроен' &&
    d.getElementById('offlineLine').classList.contains('card-alert') &&
    writeNames().includes('Ключи и коды доступа: 2 (из них 2 ждут записи)') &&
    writeNames().includes('Консьерж: Консьерж, дом 14 корп. 2, прямой адрес не задан'),
    'новая панель у поста без адреса — ключи ждут записи, консьерж не настроен: ' + offline());
  openPanel('Главный въезд (Сити Бэй)');
  assert(writeNames().includes('Консьерж: поста нет') && line('offlinePost').includes('не вызывает ни один пост') &&
    offline().endsWith('консьерж — не настроен'), 'панель без поста: «Консьерж: поста нет»');

  console.log('— карточка ключа: где записан, запись, блокировка —');
  scopeTo('Отрадное');
  accessTab();
  openAccessRow('04D5E6F708192A');
  assert(cardType() === 'RFID-ключ' && cardTitle() === 'Брелок Козлова' && line('keyUid') === '04D5E6F708192A' &&
    sections().includes('Козлов Дмитрий') && accessRow('04D5E6F708192A').classList.contains('active'),
    'карточка ключа: UID целиком, владелец, строка в списке выделена');
  assert(statValue('Статус') === 'Заблокирован' && statValue('Ещё в панелях') === '2 из 2' && listItems('kpanels') === 2 &&
    rowIn('kpanels', 'Дверь: Подъезд 1 (7Б)').textContent.includes('ждёт удаления') && line('accessWriteLine').includes('0 из 2'),
    'заблокированный ключ ещё в двух панелях — ждёт удаления: ' + line('accessWriteLine'));
  click(d.querySelector('#cardSections [data-access="key-write"]'), 'записать во все панели');
  await sleep(800);
  assert(line('accessWriteLine').includes('2 из 2') && statValue('Ещё в панелях') === '0 из 2' &&
    lastToast().textContent.includes('Записано в 2 из 2'), '«Записать во все панели» удалил ключ из обеих: ' + lastToast().textContent);
  click(d.getElementById('keyBlockToggle'), 'разблокировать');
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('снова будет открывать дверь'), 'разблокировка спрашивает подтверждение');
  confirmOk();
  assert(statValue('Статус') === 'Действует' && statValue('Записан в панели') === '0 из 2' && line('keyStatus').includes('действует'),
    'разблокирован — ждёт записи в обе панели');
  openPanel('Дверь: Подъезд 1 (7Б)');
  assert(line('writeLine').includes('нужно записать: ключи и коды') && line('offlineKeys').includes('ждут записи: 1'),
    'панель снова требует записи: ' + line('writeLine'));
  click(action('write-panel'), 'записать панель');
  await sleep(800);
  assert(line('writeLine').startsWith('записано') && offline().startsWith('При обрыве связи: дверь откроют 4 ключа или кода'),
    'после записи — «записано», без связи дверь откроют 4: ' + offline());
  accessTab();
  openAccessRow('04D5E6F708192A');
  click(d.getElementById('keyBlockToggle'), 'заблокировать');
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('перестанет открывать дверь'), 'блокировка спрашивает подтверждение');
  cancelModal();
  assert(statValue('Статус') === 'Действует', 'отмена — ключ действует');
  click(d.getElementById('keyBlockToggle'), 'заблокировать');
  confirmOk();
  assert(statValue('Статус') === 'Заблокирован' && line('keyStatus').includes('заблокирован') && lastToast().textContent.includes('заблокирован'),
    'ключ заблокирован');

  openAccessRow('уборка');
  const codeInput = d.getElementById('keyCode');
  assert(cardType() === 'Код доступа' && cardTitle() === 'Код — уборка' && codeInput.type === 'password' && codeInput.readOnly,
    'код в карточке скрыт');
  click(codeInput.parentNode.querySelector('.secret-btn'), 'показать код');
  assert(d.getElementById('keyCode').type === 'text' && d.getElementById('keyCode').value === '4826' &&
    d.getElementById('keyCode').parentNode.querySelector('.secret-btn').getAttribute('aria-label') === 'Скрыть код', '«Показать» открывает код');
  click(d.getElementById('keyEdit'), 'изменить срок');
  d.getElementById('kUntil').value = '2026-11-26';
  click(d.getElementById('kOk'), 'сохранить');
  assert(!modalVisible() && statValue('Статус') === 'Истёк' && statValue('Ещё в панелях') === '10 из 10',
    'срок кончился — код истёк, но ещё во всех 10 панелях');
  openPanel('Въезд на территорию', 'Отрадное');
  assert(line('writeLine').includes('нужно записать: ключи и коды') && writeNames().includes('Ключи и коды доступа: 2 (из них 0 ждут записи)'),
    'истёкший код ушёл из того, что облако пишет в панель: ' + line('writeLine'));

  accessTab();
  openAccessRow('04C2D9E0A1B3F5');
  assert(!!d.getElementById('orphanBanner') && line('orphanBanner').includes('нет действующего членства') && statValue('Статус') === 'Действует',
    'ключ Смирнова: «нет действующего членства — заблокировать?», сам не заблокирован');
  click(d.getElementById('orphanBlock'), 'заблокировать из баннера');
  confirmOk();
  assert(!d.getElementById('orphanBanner') && statValue('Статус') === 'Заблокирован', 'заблокирован по кнопке из баннера');

  scopeTo('CityBay (Сити Бэй)');
  openAccessRow('Иванов Сергей');
  assert(line('keyCodeWarn').includes('Код 1021 совпадает с кодом вызова помещения') && line('keyCodeWarn').includes('Квартира 1021'),
    'код Иванова совпадает с кодом вызова кв. 1021 — предупреждение с объяснением: ' + line('keyCodeWarn'));

  console.log('— выдача ключа и кода: формат, уникальность, конфликты —');
  scopeTo('Отрадное');
  click(d.getElementById('addButton'), 'добавить ключ');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Выдать ключ или код' && d.getElementById('kKind').value === 'rfid' &&
    !!d.querySelector('label[for="kValue"]'), 'окно выдачи: тип выбирают в окне, по умолчанию RFID');
  change(d.getElementById('kHolderType'), 'service');
  type(d.getElementById('kService'), 'охрана');
  type(d.getElementById('kValue'), '12XZ');
  click(d.getElementById('kOk'), 'выдать');
  assert(modalVisible() && modalErr('kErr').includes('шестнадцатеричные'), 'UID не hex — ошибка: ' + modalErr('kErr'));
  type(d.getElementById('kValue'), '045a3b92e16f80');
  click(d.getElementById('kOk'), 'выдать');
  assert(modalErr('kErr').includes('UID 045A3B92E16F80 в объекте уже есть: он выдан «Иванов Сергей»'), 'UID в объекте уникален: ' + modalErr('kErr'));
  type(d.getElementById('kValue'), '0a0b0c0d');
  click(d.getElementById('kOk'), 'выдать');
  assert(!modalVisible() && cardTitle() === 'RFID 0A0B0C0D' && accessRows().length === 10 &&
    lastToast().textContent.includes('выдан «охрана»') && lastToast().textContent.includes('ждёт записи в 10 панелей'),
    'ключ выдан службе на весь объект, ждёт записи: ' + lastToast().textContent);
  click(d.getElementById('addButton'), 'добавить код');
  change(d.getElementById('kKind'), 'code');
  assert(d.getElementById('kValue').type === 'password' && !!d.getElementById('kValue').parentNode.querySelector('.secret-btn'),
    'код вводят скрытым, с «Показать»');
  change(d.getElementById('kHolderType'), 'service');
  type(d.getElementById('kService'), 'дворник');
  type(d.getElementById('kValue'), '12');
  click(d.getElementById('kOk'), 'выдать');
  assert(modalErr('kErr').includes('от 4 до 8 цифр'), 'код — от 4 до 8 цифр');
  type(d.getElementById('kValue'), '7531');
  click(d.getElementById('kOk'), 'выдать');
  assert(modalErr('kErr').includes('Код 7531 уже действует у «УК» на панели «'), 'тот же код на общей панели — запрет, сказано чей и где: ' + modalErr('kErr'));
  type(d.getElementById('kValue'), '4826');
  click(d.getElementById('kOk'), 'выдать');
  assert(!modalVisible() && cardTitle() === 'Код — дворник', 'код истёкшего ключа занять можно');
  scopeTo('CityBay (Сити Бэй)');
  click(d.getElementById('addButton'), 'добавить код');
  change(d.getElementById('kKind'), 'code');
  change(d.getElementById('kHolderType'), 'service');
  type(d.getElementById('kService'), 'курьер');
  type(d.getElementById('kValue'), '1022');
  assert(line('kWarn').includes('совпадает с кодом вызова помещения') && line('kWarn').includes('Квартира 1022'),
    'совпадение с кодом вызова видно в окне сразу: ' + line('kWarn'));
  click(d.getElementById('kOk'), 'выдать');
  assert(!modalVisible() && !!d.getElementById('keyCodeWarn') && lastToast().textContent.includes('совпадает с кодом вызова помещения'),
    'это предупреждение, не запрет: код выдан');

  console.log('— посты консьержа —');
  scopeTo('Отрадное');
  accessView('posts');
  assert(accessRows().length === 1 && !d.getElementById('accessFilter'), 'в «Отрадном» один пост, фильтров статуса у постов нет');
  openAccessRow('Пост охраны у въезда');
  assert(cardType() === 'Пост консьержа' && readonlySip() === '10813' && line('postHost') === '192.168.10.20' && line('postCode') === '0' &&
    statValue('Панелей') === '10' && line('accessWriteLine').includes('10 из 10') && line('csCall').includes('через сервер'),
    'карточка поста: номер от сервера, прямой адрес, код 0, записан во все 10 панелей');
  assert(!d.querySelector('#csPost input:not([readonly]):not([disabled])') && d.getElementById('fm-sipUri').value.startsWith('sip:10813@'),
    'номер и URI поста только для чтения: ' + d.getElementById('fm-sipUri').value);
  scopeTo('CityBay (Сити Бэй)');
  assert(accessRows().length === 0 && d.getElementById('treeContainer').textContent.includes('Постов консьержа нет'), 'в CityBay постов нет');
  click(d.getElementById('addButton'), 'новый пост');
  const nextSip = (/сейчас это (\d+)/.exec(line('cSipNote')) || [])[1];
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Новый пост консьержа' && Number(nextSip) >= 10001 && Number(nextSip) <= 89999 &&
    line('cHostWarn').includes('Прямой адрес не задан'), 'номер выдаст сервер из диапазона устройств: ' + nextSip);
  type(d.getElementById('cName'), 'Охрана CityBay');
  click(d.getElementById('cOk'), 'создать');
  assert(modalErr('cErr').includes('Нужен код вызова или кнопка'), 'нужен код или кнопка: ' + modalErr('cErr'));
  d.getElementById('cCode').value = '1021';
  click(d.getElementById('cOk'), 'создать');
  assert(modalErr('cErr').includes('Код 1021 уже у «Квартира 1021»'), 'код консьержа совпал с кодом вызова помещения — запрет: ' + modalErr('cErr'));
  d.getElementById('cCode').value = '9';
  click(d.getElementById('cOk'), 'создать');
  assert(!modalVisible() && cardType() === 'Пост консьержа' && readonlySip() === nextSip && !!d.getElementById('postNoHost') &&
    lastToast().textContent.includes('прямой адрес не задан'), 'пост создан, номер ' + readonlySip() + ', предупреждение без прямого адреса');
  click(d.getElementById('addButton'), 'ещё пост');
  type(d.getElementById('cName'), 'Второй пост');
  d.getElementById('cButton').checked = true;
  click(d.getElementById('cOk'), 'создать');
  assert(modalErr('cErr').includes('уже вызывает пост «Охрана CityBay»: у панели может быть только один пост'), 'одна панель — один пост: ' + modalErr('cErr'));
  cancelModal();
  openPanel('Дверь: Секция 1');
  assert(/нужно записать: .*консьерж/.test(line('writeLine')) && offline().endsWith('консьерж — не настроен'),
    'новый пост — панели «нужно записать: консьерж»: ' + line('writeLine'));
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('premise', 'Квартира 1011');
  change(meta('callCode'), '9');
  assert(meta('callCode').value === '1011' && lastToast().textContent.includes('код вызова консьержа «Охрана CityBay»'),
    'код помещения не может совпасть с кодом консьержа: ' + lastToast().textContent);
  accessTab();
  accessView('posts');
  openAccessRow('Охрана CityBay');
  click(d.getElementById('postDelete'), 'удалить пост');
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('перестанут вызывать'), 'удаление поста спрашивает подтверждение');
  cancelModal();
  assert(accessRows().length === 1, 'отмена — пост на месте');
  click(d.getElementById('postDelete'), 'удалить пост');
  confirmOk();
  assert(accessRows().length === 0 && lastToast().textContent.includes('удалён'), 'пост удалён');
  accessView('keys');

  console.log('— человек и помещение: ключи и коды —');
  change(scopeSelect, '');
  peopleTab();
  openPerson('Иванов Сергей');
  const pkeysText = () => d.querySelector('[data-list-body="pkeys"]').textContent;
  assert(listItems('pkeys') === 2 && !!rowIn('pkeys', 'RFID-ключ 045A3B92E16F80') && !!rowIn('pkeys', 'Код доступа ••••') &&
    !pkeysText().includes('1021') && !!d.getElementById('personKeyAdd'), 'у Иванова в карточке ключ и код, код скрыт: ' + listNames('pkeys').join(', '));
  click(d.getElementById('personKeyAdd'), 'выдать ключ из карточки');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Выдать ключ или код — Иванов Сергей' && !d.getElementById('kHolderType'),
    'из карточки человека владелец уже выбран');
  cancelModal();
  click(rowIn('pkeys', '045A3B92E16F80'), 'к ключу');
  assert(cardType() === 'RFID-ключ' && d.querySelector('.tree-tab[data-tab="access"]').classList.contains('active'), 'строка ведёт в карточку ключа');
  peopleTab();
  openPerson('Новикова Елена');
  click(rowIn('pmembers', 'Квартира 111').querySelector('[data-people="member-delete"]'), 'удалить членство');
  confirmOk();
  assert(listItems('pkeys') === 1 && rowIn('pkeys', '04B7C1D2E3F481').textContent.includes('нет членства'),
    'членство удалено, ключ остался — с пометкой «нет членства»');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('premise', 'Квартира 111');
  assert(line('premiseKeysLink') === 'Ключей и кодов у жильцов: 3', 'в карточке помещения: ' + line('premiseKeysLink'));
  click(d.getElementById('premiseKeysLink'), 'ключи помещения');
  assert(d.querySelector('.tree-tab[data-tab="access"]').classList.contains('active') && line('accessContext').includes('Помещение «Квартира 111»') &&
    accessHolders().sort().join() === 'Иванов Сергей,Новикова Елена,Смирнов Олег', 'ссылка — «Доступ» с отбором по помещению: ' + accessHolders().join(', '));
  accessFilter('orphan');
  assert(accessHolders().join() === 'Новикова Елена', 'фильтр «Без членства» ловит ключ после удаления членства: ' + accessHolders().join(', '));
  click(d.querySelector('[data-access-clear]'), 'снять отбор');
  accessFilter('all');

  console.log('— удаление панели убирает её из «выбранных панелей» ключа —');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  openByName('panel', 'Дверь: Офис 1');
  menu(d.querySelector('#treeContainer .tree-node.active'), 'delete-node');
  await sleep(6800);
  scopeTo('Раменки-парк');
  accessTab();
  openAccessRow('3C4D5E6F');
  assert(listItems('kpanels') === 1 && listNames('kpanels').join() === 'дом 14, корп. 2 — входная группа',
    'у ключа офиса осталась одна панель: ' + listNames('kpanels').join(', '));

  console.log('— выгрузка: посты — учётки, ключей и кодов нет —');
  service('service-export');
  const exportAll = Array.from(d.querySelectorAll('#modalBody textarea')).map(t => t.value).join('\n');
  assert(exportAll.includes(' консьерж «Консьерж, дом 14 корп. 2»') && !/045A3B92E16F80|3C4D5E6F|\b3579\b|\b2468\b/.test(exportAll) &&
    exportAll.includes('Ключей и кодов доступа здесь нет'), 'в выгрузке пост консьержа есть, значений ключей и кодов нет');
  cancelModal();

  console.log('— миграция снимка v12 → v15 —');
  await migrationCheck();

  console.log('— миграция снимка v13 → v15: поля панели —');
  await migrationV13Check();

  console.log('— миграция снимка v14 → v15: без ключей и консьержа —');
  await migrationV14Check();

  console.log('\nвсего за', Date.now() - t0, 'ms');
  if (errors.length) {
    console.log('\nПРОБЛЕМЫ (' + errors.length + '):');
    errors.forEach(e => console.log(' - ' + e));
    process.exit(1);
  }
  console.log('\nВСЕ ПРОВЕРКИ ПРОШЛИ');
  process.exit(0);
})();
