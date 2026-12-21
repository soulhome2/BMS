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

let okCount = 0, failCount = 0;
function fail(msg) { failCount++; errors.push('FAIL: ' + msg); console.log('  FAIL ' + msg); }
function ok(msg) { okCount++; console.log('  ok   ' + msg); }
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
// Шаг 10 (мелочи c, d): объект обслуживания — переключатели <p>ObjectPick
const objRadios = (p) => Array.from(d.querySelectorAll('input[name="' + p + 'ObjectPick"]'));
const objPicked = (p) => { const r = objRadios(p).find(x => x.checked); return r ? r.closest('label').textContent : ''; };
const pickObj = (p, test) => {
  const r = objRadios(p).find(x => typeof test === 'function' ? test(x.closest('label').textContent) : x.value === test);
  if (!r) { fail('нет варианта объекта: ' + test); return; }
  r.checked = true;
  r.dispatchEvent(new w.Event('change', { bubbles: true }));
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
// Шаг 8: после сохранения ключа окно предлагает записать панели —
// старые проверки отвечают «Позже»
const okLater = (id, what) => {
  click(d.getElementById(id), what);
  const later = d.getElementById('writeLater');
  if (later) click(later, 'Позже');
};
const confirmOk = () => click(d.getElementById('confirmOk'), 'confirmOk');
// Шаг 9: блокировка, разблокировка, удаление ключа и поста тоже предлагают
// записать панели — старые проверки отвечают «Позже»
const confirmLater = () => {
  confirmOk();
  const later = d.getElementById('writeLater');
  if (later) click(later, 'Позже');
};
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
// Шаг 8: под названием — строка «тип · уровень», под объектом — место
const fleetName = (tr) => tr.cells[0].querySelector('.cell-name').textContent.replace(/^doorbell/, '');
const fleetObj = (tr) => tr.cells[3].querySelector('.f-main').textContent;
const fleetNames = () => Array.from(d.querySelectorAll('#fleetBody tr')).map(fleetName);
const fleetCells = (i) => Array.from(d.querySelectorAll('#fleetBody tr')).map(tr => tr.cells[i].textContent.trim());
// Карточка панели: строка показания по id и открытие панели из таблицы парка
const line = (id) => { const el = d.getElementById(id); return el ? el.textContent : ''; };
// Ошибка правки поля карточки — под полем (шаг 7): текст, пометка и Esc
const fieldErr = (key) => line('fm-' + key + '-err');
const invalidField = (key) => { const el = meta(key); return !!el && el.getAttribute('aria-invalid') === 'true' && el.getAttribute('aria-describedby') === 'fm-' + key + '-err'; };
const press = (el, k, opts) => el && el.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, opts || {})));
const escField = (k) => press(meta(k), 'Escape');
// Окно удаления (шаг 7): ввести название или «удалить», если просят, и подтвердить
// Смена сервера объекта (шаг 7): окно с предпросмотром и вводом названия
const changeServer = (server, name) => {
  click(d.getElementById('opsServerBtn'), 'Сменить сервер…');
  const sel = d.getElementById('svTarget');
  if (!sel) { fail('нет окна смены сервера'); return; }
  change(sel, server);
  type(d.getElementById('svConfirm'), name);
  click(d.getElementById('svOk'), 'Перенести');
};
const confirmDelete = (word) => {
  const input = d.getElementById('delConfirm');
  if (input) type(input, word);
  click(d.getElementById('delOk'), 'Удалить');
};
const openFleet = () => {
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  click(d.querySelector('#treeContainer .tree-view-row'), 'таблица');
  click(d.querySelector('.fleet-filter-btn[data-mode="all"]'), 'filter all');
  type(d.getElementById('fleetSearch'), '');
};
const openPanel = (name, objName) => {
  openFleet();
  const row = Array.from(d.querySelectorAll('#fleetBody tr'))
    .find(tr => fleetName(tr) === name && (!objName || fleetObj(tr) === objName));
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
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v21') || 'null');
  assert(!!saved && Array.isArray(saved.people) && !JSON.stringify(saved.root).includes('"account"'),
    'сведённый снимок записан по ключу sip-setup-v21, без аккаунтов');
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
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v21') || 'null');
  assert(!!saved, 'снимок v13 прочитан и записан по ключу sip-setup-v21');
  if (!saved) return;
  const p11 = saved.objects[0].children[0].meta;
  const p12 = saved.root[0].children[0].children[0].children[1].meta;
  assert(p11.host === '10.0.0.9' && p11.modelId === 'beward-dks15374' && p11.vmsAccessPoint === 'CAM-01' && !('unlock' in p11) &&
    p11.legacy && p11.legacy.door === 'main-door-1' && !p11.legacy.rtsp,
    'IP → адрес, модель сопоставлена со справочником, ID камеры → cameraAccessPoint, door сохранён: ' + JSON.stringify(p11.legacy));
  assert(['ip', 'model', 'rtsp', 'camId', 'door'].every(k => !(k in p11)), 'старых полей у панели больше нет');
  assert(p11.written === null && p11.writeNote === 'перенесено из старой версии' && p11.online === true,
    'записанного ещё нет — «перенесено из старой версии», регистрация сохранена');
  assert(p12.modelId === '' && p12.legacy.model === 'BAS-IP X-99' && p12.legacy.rtsp === 'rtsp://10.0.0.10:554/custom' &&
    !('unlock' in p12) && p12.online === false, 'модель не из справочника — не выбрана, прежний текст и поток сохранены');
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
  const v15 = JSON.parse(first.w2.localStorage.getItem('sip-setup-v21') || 'null');
  first.w2.close();
  if (!v15) { fail('демо не сохранилось по ключу sip-setup-v21 — снимок v14 не собрать'); return; }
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
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v21') || 'null');
  assert(!!saved && Array.isArray(saved.accessKeys) && !saved.accessKeys.length && !('concierges' in saved),
    'снимок v14 записан по ключу sip-setup-v21 — ключей и кодов нет, список пустой; списка постов консьержа нет (v20)');
  // Шаг 16: ключи — будущая функция; проверки ниже — с ними
  c2(d2.getElementById('demoBtn'));
  c2(d2.querySelector('.node-dropdown.open [data-action="service-future-keys"]'));
  c2(d2.querySelector('.tree-tab[data-tab="equip"]'));
  c2(d2.querySelector('#treeContainer .tree-view-row'));
  c2(d2.querySelector('.fleet-filter-btn[data-mode="write"]'));
  const names = Array.from(d2.querySelectorAll('#fleetBody tr .cell-name')).map(td => td.textContent.replace(/^doorbell/, '')).sort();
  assert(names.join(' | ') === 'Главный въезд (Сити Бэй) | Калитка подземного въезда | Тамбурная дверь 5-го этажа | дом 7Б — входная группа',
    'пустые ключи и консьерж — не изменение: требуют записи те же четыре панели, что до шага 4: ' + names.join(' | '));
  c2(d2.querySelector('.tree-tab[data-tab="access"]'));
  assert(d2.getElementById('treeContainer').textContent.includes('Ключей и кодов нет'), 'вкладка «Доступ» пустая');
  w2.close();
}

// Снимок v15: описания узлов (автотекст и ручное), у объектов нет полей
// договора, роли нет. v16 должен: автотекст убрать, ручное сделать
// примечанием, поля договора завести пустыми, роль — администратор облака
async function migrationV15Check() {
  const first = await openSnapshot('sip-setup-none', {});
  if (!first) return;
  const v15 = JSON.parse(first.w2.localStorage.getItem('sip-setup-v21') || 'null');
  first.w2.close();
  if (!v15) { fail('демо не сохранилось по ключу sip-setup-v21 — снимок v15 не собрать'); return; }
  delete v15.role;
  const find = (list, test) => {
    for (const n of list) {
      if (test(n)) return n;
      const r = find(n.children || [], test);
      if (r) return r;
    }
    return null;
  };
  const ru = find(v15.root, n => n.type === 'country' && n.name === 'Россия');
  const h7a = find(v15.root, n => n.type === 'house' && n.name === 'дом 7А');
  const otr = v15.objects.find(o => o.name === 'Отрадное');
  // Автотекст со «замёрзшими» старыми счётчиками и ручное описание
  ru.meta.description = 'Россия — профиль RU: 3 элемента адреса, 2 дома, 5 помещений.';
  h7a.meta.description = 'Ключи от щитовой у консьержа';
  otr.meta.description = 'Отрадное — объект обслуживания: 2 дома, 245 помещений, 10 панелей.';
  v15.objects.forEach(o => ['customer', 'contractDate', 'contractNote'].forEach(k => delete o.meta[k]));
  const opened = await openSnapshot('sip-setup-v15', v15);
  if (!opened) return;
  const { w2, d2, mErrors } = opened;
  const c2 = (el) => el && el.dispatchEvent(new w2.MouseEvent('click', { bubbles: true }));
  assert(!mErrors.length, 'снимок v15 открылся без ошибок' + (mErrors.length ? ': ' + mErrors.join('; ') : ''));
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v21') || 'null');
  const all = [];
  const walk = (n) => { all.push(n); (n.children || []).forEach(walk); };
  (saved ? saved.root.concat(saved.objects) : []).forEach(walk);
  assert(!!saved && !all.some(n => n.meta && 'description' in n.meta), 'снимок v15 записан по ключу sip-setup-v21, описаний не осталось');
  const sRu = all.find(n => n.type === 'country' && n.name === 'Россия');
  const s7a = all.find(n => n.type === 'house' && n.name === 'дом 7А');
  const sOtr = saved.objects.find(o => o.name === 'Отрадное');
  assert(!sRu.meta.note && !sOtr.meta.note, 'автотекст (и со старыми счётчиками) стал пустым примечанием');
  assert(s7a.meta.note === 'Ключи от щитовой у консьержа', 'ручное описание стало примечанием: ' + s7a.meta.note);
  assert(saved.objects.every(o => ['customer', 'contract', 'contractDate', 'company', 'contractNote'].every(k => typeof o.meta[k] === 'string')) &&
    sOtr.meta.customer === '' && sOtr.meta.contract === 'Д-2026/114', 'поля договора заведены: новых пустых, старые на месте');
  assert(saved.role === 'cloud' && d2.getElementById('roleBadge').classList.contains('hidden') &&
    d2.getElementById('settingsBtn').style.display !== 'none', 'роль по умолчанию — администратор облака');
  const li = Array.from(d2.querySelectorAll('#treeContainer .tree-node[data-type="house"]'))
    .find(x => x.querySelector(':scope > .node-content > .node-text').textContent === 'дом 7А');
  c2(li && li.querySelector(':scope > .node-content'));
  assert(d2.getElementById('cardDesc').value === 'Ключи от щитовой у консьержа', 'в карточке дома — примечание');
  w2.close();

  // Роль хранится вместе с состоянием
  saved.role = 'viewer';
  const again = await openSnapshot('sip-setup-v18', saved);
  if (!again) return;
  const b2 = again.d2.getElementById('roleBadge');
  assert(!b2.classList.contains('hidden') && b2.textContent.includes('Только просмотр') &&
    again.d2.getElementById('addButton').getAttribute('aria-disabled') === 'true', 'сохранённая роль «Только просмотр» восстанавливается');
  again.w2.close();
}

// Снимок v16: у панели один «способ открытия» (unlock: dtmf | http), нет
// журнала открытий, сверки маршрутов и прежнего пароля. v17 должен: убрать
// unlock (пути открытия теперь оба — по модели), DTMF-код сохранить как был
// (и пустой тоже), журнал завести из последнего открытия, сверку — пустой
async function migrationV16Check() {
  const first = await openSnapshot('sip-setup-none', {});
  if (!first) return;
  const v16 = JSON.parse(first.w2.localStorage.getItem('sip-setup-v21') || 'null');
  first.w2.close();
  if (!v16) { fail('демо не сохранилось по ключу sip-setup-v21 — снимок v16 не собрать'); return; }
  const panels = [];
  const walk = (n) => { if (n.type === 'panel') panels.push(n); (n.children || []).forEach(walk); };
  v16.root.concat(v16.objects).forEach(walk);
  const codes = new Map();
  panels.forEach((p, i) => {
    const m = p.meta;
    m.unlock = i % 2 ? 'http' : 'dtmf';
    if (m.written) m.written.unlock = m.unlock;
    if (i === 0) m.lastOpen = { result: 'done', text: 'Дверь открыта: реле 1', at: '2026-11-27 10:00' };
    ['routesDrift', 'routesCheckedAt', 'passwordPrev', 'openLog'].forEach(k => delete m[k]);
    codes.set(p.id, m.dtmfCode);
  });
  const opened = await openSnapshot('sip-setup-v16', v16);
  if (!opened) return;
  const { w2, d2, mErrors } = opened;
  const c2 = (el) => el && el.dispatchEvent(new w2.MouseEvent('click', { bubbles: true }));
  assert(!mErrors.length, 'снимок v16 открылся без ошибок' + (mErrors.length ? ': ' + mErrors.join('; ') : ''));
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v21') || 'null');
  const sp = [];
  const walk2 = (n) => { if (n.type === 'panel') sp.push(n); (n.children || []).forEach(walk2); };
  (saved ? saved.root.concat(saved.objects) : []).forEach(walk2);
  assert(!!saved && sp.length === panels.length && sp.every(p => !('unlock' in p.meta)),
    'снимок v16 записан по ключу sip-setup-v21, «способа открытия» у панелей нет: ' + sp.length + ' панелей');
  // Шаг 16: «Дверь: Подъезд 1 (7Б)» ждёт записи из-за ключа Козлова — с ключами
  c2(d2.getElementById('demoBtn'));
  c2(d2.querySelector('.node-dropdown.open [data-action="service-future-keys"]'));
  // Шаг 17: пустых два — «Дверь: Офис 1» и терминал Hikvision (DTMF-код у него не известен)
  assert(sp.every(p => p.meta.dtmfCode === codes.get(p.id)) && sp.filter(p => p.meta.dtmfCode === '').length === 2,
    'DTMF-коды сохранены как были, пустые — у двух панелей');
  assert(sp.every(p => Array.isArray(p.meta.openLog) && Array.isArray(p.meta.routesDrift) && p.meta.passwordPrev === '') &&
    sp[0].meta.openLog.length === 1 && sp[0].meta.openLog[0].at === '2026-11-27 10:00',
    'журнал открытий заведён из последнего открытия, сверка маршрутов и прежний пароль — пустые');
  c2(d2.querySelector('.tree-tab[data-tab="equip"]'));
  c2(d2.querySelector('#treeContainer .tree-view-row'));
  c2(d2.querySelector('.fleet-filter-btn[data-mode="write"]'));
  const names = Array.from(d2.querySelectorAll('#fleetBody tr .cell-name')).map(td => td.textContent.replace(/^doorbell/, '')).sort();
  assert(names.join(' | ') === 'Главный въезд (Сити Бэй) | Дверь: Подъезд 1 (7Б) | Калитка подземного въезда | Тамбурная дверь 5-го этажа | дом 7Б — входная группа',
    'перенос не требует записи: «требуют записи» — те же пять панелей демо: ' + names.join(' | '));
  w2.close();
}

// Шаг 11: снимок v17 — SIP-клиент без сервера учётки. Страница с
// хранением даёт ему первый сервер помещений человека и пишет по ключу v18
async function migrationV17Check() {
  const first = await openSnapshot('sip-setup-none', {});
  if (!first) return;
  const v17 = JSON.parse(first.w2.localStorage.getItem('sip-setup-v21') || 'null');
  first.w2.close();
  if (!v17) { fail('демо не сохранилось по ключу sip-setup-v21 — снимок v17 не собрать'); return; }
  const m = v17.members[0];
  const objOfPremise = (id) => {
    let found = null;
    const walk = (n, obj) => { if (n.type === 'house') obj = n.meta.objectId; if (n.id === id) found = obj; (n.children || []).forEach(c => walk(c, obj)); };
    v17.root.forEach(r => walk(r, null));
    return v17.objects.find(o => o.id === found);
  };
  const server = (objOfPremise(m.premiseId) || { meta: {} }).meta.server;
  v17.devices.push({ id: 'dvMig17', kind: 'sipclient', os: 'SIP-клиент (вручную)', model: 'Zoiper v17', sipNumber: '10999', password: 'x',
    personIds: [m.personId], pushAt: '', lastSeen: '', disabled: false, manual: true, addedAt: '2026-11-28 10:00' });
  const opened = await openSnapshot('sip-setup-v17', v17);
  if (!opened) return;
  const { w2, mErrors } = opened;
  assert(!mErrors.length, 'снимок v17 открылся без ошибок' + (mErrors.length ? ': ' + mErrors.join('; ') : ''));
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v21') || 'null');
  const dv = saved ? saved.devices.find(x => x.id === 'dvMig17') : null;
  assert(!!server && !!dv && dv.server === server, 'снимок v17 записан по ключу sip-setup-v21, SIP-клиенту дан сервер ' + (dv ? dv.server : '—'));
  w2.close();
}

// Шаг 13: снимок v18 — записей удалённых ключей нет, а в панели осталась
// метка ключа, которого нет. Первое сохранение заводит «запись без ключа»
// и пишет по ключу v21; в «Ждут удаления» она видна
async function migrationV18Check() {
  const first = await openSnapshot('sip-setup-none', {});
  if (!first) return;
  const v18 = JSON.parse(first.w2.localStorage.getItem('sip-setup-v21') || 'null');
  first.w2.close();
  if (!v18) { fail('демо не сохранилось по ключу sip-setup-v21 — снимок v18 не собрать'); return; }
  assert(Array.isArray(v18.keyGhosts) && v18.keyGhosts.length === 0, 'в свежем демо записей удалённых ключей нет');
  delete v18.keyGhosts;
  let panel = null;
  const walk = (n) => { if (!panel && n.type === 'panel' && n.meta.written && n.meta.written.keys) panel = n; (n.children || []).forEach(walk); };
  v18.root.concat(v18.objects).forEach(walk);
  panel.meta.written.keys = panel.meta.written.keys.split(';').concat('ak-99999=rfid:00AA11BB22').sort().join(';');
  const opened = await openSnapshot('sip-setup-v18', v18);
  if (!opened) return;
  const { w2, d2, mErrors } = opened;
  const c2 = (el) => el && el.dispatchEvent(new w2.MouseEvent('click', { bubbles: true }));
  assert(!mErrors.length, 'снимок v18 открылся без ошибок' + (mErrors.length ? ': ' + mErrors.join('; ') : ''));
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v21') || 'null');
  const g = saved && saved.keyGhosts ? saved.keyGhosts.find(x => x.id === 'ak-99999') : null;
  assert(!!g && g.gone === 'unknown' && g.value === '00AA11BB22' && saved.keyGhosts.length === 1,
    'снимок v18 записан по ключу sip-setup-v21, метка без ключа стала «записью без ключа»: ' + JSON.stringify(g));
  // Шаг 16: ключи — будущая функция, вкладка «Доступ» — после включения
  c2(d2.getElementById('demoBtn'));
  c2(d2.querySelector('.node-dropdown.open [data-action="service-future-keys"]'));
  c2(d2.querySelector('.tree-tab[data-tab="access"]'));
  c2(d2.querySelector('[data-access-filter="stale"]'));
  const row = Array.from(d2.querySelectorAll('#treeContainer .tree-access.ghost')).find(li => li.textContent.includes('Запись без ключа «RFID 00AA11BB22»'));
  assert(!!row && row.textContent.includes('ещё в 1 панели'), '«Ждут удаления из панелей»: «Запись без ключа «RFID 00AA11BB22»» — ещё в 1 панели');
  w2.close();
}

// ===== Шаг 10: исправления по повторной ревизии 40/15 =====
// Каждая проверка падала бы до исправления. Демо — сразу после сброса.
// STEP10_ONLY=1 — только эти проверки (быстрый прогон при правке)
async function step10Checks() {
  const scopeSelect = d.getElementById('scopeSelect');
  const reset = () => { service('service-reset'); click(d.getElementById('resetOk'), 'resetOk'); };
  const scopeTo = (name) => change(scopeSelect, Array.from(scopeSelect.options).find(o => o.textContent.endsWith(name)).value);
  const accessTab = () => click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  const addrTab = () => click(d.querySelector('.tree-tab[data-tab="addr"]'), 'вкладка «Адреса»');
  const accessRows = () => Array.from(d.querySelectorAll('#treeContainer .tree-access')).filter(li => !li.classList.contains('hidden'));
  const accessHolders = () => accessRows().map(li => li.querySelector('.node-text').firstChild.textContent);
  const accessRow = (text) => accessRows().find(li => li.textContent.includes(text)) || null;
  const openAccessRow = (text) => { const li = accessRow(text); if (!li) { fail('нет строки «' + text + '»'); return; } click(li.querySelector('.node-content'), text); };
  const accessFilter = (mode) => click(d.querySelector('[data-access-filter="' + mode + '"]'), 'фильтр ' + mode);
  const devCount = () => { const m = callLine().match(/на (\d+) устройств/); return m ? Number(m[1]) : -1; };
  reset();
  service('role-cloud');

  console.log('— шаг 10, П1: «Добавить SIP-клиент» — пароль один раз, «добавлено вручную» —');
  addrTab();
  openByName('premise', 'Квартира 5', RP);
  const callsBefore = devCount();
  peopleTab();
  openPerson('Сидоров Пётр');
  const devsBefore = listItems('pdevices');
  assert(!!d.getElementById('sipClientAdd') && line('sipClientHint').includes('для проверки на стенде до приложений — настольный SIP-клиент'),
    'в карточке человека — «Добавить SIP-клиент» с подсказкой про стенд');
  click(d.getElementById('sipClientAdd'), 'Добавить SIP-клиент');
  assert(modalVisible() && line('modalTitle').startsWith('Добавить SIP-клиент') && line('scSipNote').includes('Номер выдаст сервер') && line('scKind').includes('push нет'),
    'окно: номер и пароль выдаёт сервер, push нет: ' + line('scSipNote'));
  click(d.getElementById('scOk'), 'без названия');
  assert(modalVisible() && line('scErr').includes('Нужно название'), 'без названия не выдаётся');
  type(d.getElementById('scName'), 'Zoiper на ноутбуке');
  click(d.getElementById('scOk'), 'выдать');
  const pwd1 = d.getElementById('scPassword') ? d.getElementById('scPassword').value : '';
  const sipNo = line('scNumber');
  assert(modalVisible() && /^\w{12}$/.test(pwd1) && /^1\d{4}$/.test(sipNo) && !!d.getElementById('scCopy') && line('scCopy').includes('Копировать') &&
    line('scOnce').includes('Пароль больше не покажем; если потеряли — перевыпустить пароль'),
    'итог: SIP-номер ' + sipNo + ', пароль один раз с «Копировать» и предупреждением');
  click(d.getElementById('scDoneBtn'), 'Готово');
  const sc = rowIn('pdevices', 'Zoiper на ноутбуке');
  assert(!modalVisible() && listItems('pdevices') === devsBefore + 1 && !!sc && sc.textContent.includes('добавлено вручную') &&
    !sections().includes(pwd1), 'устройство в списке — «добавлено вручную», пароль больше нигде не виден');
  addrTab();
  openByName('premise', 'Квартира 5', RP);
  assert(devCount() === callsBefore + 1, 'вызов в квартиру уходит и на SIP-клиент: ' + callsBefore + ' → ' + devCount());
  service('service-export');
  const expSummary = d.querySelectorAll('#modalBody textarea')[1].value;
  assert(expSummary.split('\n').some(l => l.startsWith(sipNo + '@') && l.includes('«Zoiper на ноутбуке»')), 'SIP-клиент есть в выгрузке учёток');
  cancelModal();
  peopleTab();
  openPerson('Сидоров Пётр');
  click(rowIn('pdevices', 'Zoiper на ноутбуке'), 'карточка SIP-клиента');
  assert(cardType() === 'SIP-клиент жильца' && !!d.getElementById('deviceRegen') && !!d.getElementById('deviceDelete') && !/push с/.test(sections()),
    'карточка SIP-клиента: перевыпуск и удаление, push нет: ' + cardType());
  click(d.getElementById('deviceRegen'), 'перевыпуск');
  assert(modalVisible() && line('confirmText').includes('старый перестанет действовать сразу'), 'перевыпуск — с подтверждением');
  confirmOk();
  assert(modalVisible() && !!d.getElementById('scPassword') && d.getElementById('scPassword').value !== pwd1, 'новый пароль показан один раз');
  click(d.getElementById('scDoneBtn'), 'Готово');
  service('role-viewer');
  peopleTab();
  openPerson('Сидоров Пётр');
  assert(d.getElementById('sipClientAdd').getAttribute('aria-disabled') === 'true', 'в роли «Только просмотр» «Добавить SIP-клиент» недоступна');
  click(d.getElementById('sipClientAdd'), 'добавить под просмотром');
  assert(!modalVisible() && lastToast().textContent.includes('Нужно право sip.manage'), 'нажатие объясняет, чего не хватает');
  click(rowIn('pdevices', 'Zoiper на ноутбуке'), 'карточка');
  assert(d.getElementById('deviceRegen').getAttribute('aria-disabled') === 'true' && d.getElementById('deviceDelete').getAttribute('aria-disabled') === 'true',
    'и перевыпуск, и удаление недоступны');
  service('role-cloud');
  peopleTab();
  openPerson('Сидоров Пётр');
  click(rowIn('pdevices', 'Zoiper на ноутбуке'), 'карточка');
  click(d.getElementById('deviceDelete'), 'удалить');
  assert(modalVisible() && line('confirmText').includes('SIP-учётка ' + sipNo + ' будет удалена'), 'удаление — с подтверждением');
  confirmOk();
  assert(cardTitle() === 'Сидоров Пётр' && !rowIn('pdevices', 'Zoiper на ноутбуке') && listItems('pdevices') === devsBefore, 'SIP-клиент удалён');

  console.log('— шаг 10, Г2: «Удалить человека» — с ключами и флажком блокировки —');
  click(d.getElementById('personDelete'), 'Удалить человека');
  assert(modalVisible() && line('confirmText').includes('Email sidorov@mail.ru освободится') && line('unmemberKeys').includes('04A9B8C7D6E5F4') &&
    d.getElementById('blockMemberKeys').checked, 'окно называет ключи человека, флажок блокировки включён');
  confirmOk();
  assert(modalVisible() && line('writeOffer').includes('Человек «Сидоров Пётр» удалён') && line('writeOffer').includes('заблокировано 1') &&
    !!d.getElementById('writeOfferDanger'), 'человек удалён, ключ заблокирован — сразу «Записать сейчас»: ' + line('writeOffer'));
  click(d.getElementById('writeLater'), 'Позже');
  assert(!personRow('Сидоров Пётр'), 'человека в списке нет');

  console.log('— шаг 10, П2 и П3: два пути открытия, DTMF-код по модели —');
  reset();
  openPanel('Въезд на территорию', 'Раменки-парк');
  assert(!!d.getElementById('doorDtmf') && !!d.getElementById('doorHttp') && meta('dtmfCode').value === '1#' &&
    line('doorDtmf').includes('1# — демо, параметры не проверены') && !d.getElementById('dtmfWarn'),
    'у панели оба пути: «В звонке — DTMF-код» (по модели 1#, демо, параметры не проверены) и «Из админки — HTTP-команда»');
  assert(!/Способ открытия/.test(sections()), 'выбора «Способ открытия» больше нет');
  const fleetCodes = [];
  openFleet();
  Array.from(d.querySelectorAll('#fleetBody tr')).forEach(tr => fleetCodes.push(fleetName(tr)));
  openPanel('Дверь: Офис 1');
  // Шаг 17: вторая панель без кода — терминал Hikvision, у него код не известен
  assert(meta('dtmfCode').value === '' && !!d.getElementById('dtmfWarn') && sections().includes('DTMF-код не задан'),
    'панель демо без DTMF-кода — с предупреждением');
  openPanel('Дверь: Подъезд 1', 'Ивановские дачи');
  assert(statValue('Связь') !== null && meta('dtmfCode').value === '1#' && !!d.getElementById('httpMissing') &&
    line('httpMissing').includes('не открывает дверь командой облака') && action('open-door').getAttribute('aria-disabled') === 'true' &&
    line('modelUnlocks').includes('не для этапа 1'),
    'DKS-15122: DTMF-код задан, путь HTTP недоступен с объяснением, «Открыть дверь» недоступна, модель — «не для этапа 1»');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  click(d.querySelector('#treeContainer .tree-view-row'), 'таблица');
  click(d.getElementById('addButton'), 'новая панель');
  assert(d.getElementById('pDtmf').value === '1#' && line('pUnlockNote').includes('HTTP-команда облака') && line('pDtmfWarn') === '',
    'окно новой панели: DTMF-код по модели, HTTP — из админки');
  type(d.getElementById('pDtmf'), '');
  assert(line('pDtmfWarn').includes('жилец не откроет дверь из звонка'), 'пустой DTMF-код — предупреждение в окне');
  cancelModal();
  openPanel('Въезд на территорию', 'Отрадное');
  assert(line('modelDemoNote').includes('демо, параметры не проверены') && line('psState').includes('демо, не проверено'),
    'С1: в «Модели» — «демо, параметры не проверены», в «Состоянии» — «демо, не проверено»');

  console.log('— шаг 10, Г3: открытие двери из админки — в журнал —');
  click(action('open-door'), 'Открыть дверь');
  confirmOk();
  await sleep(900);
  assert(d.querySelectorAll('#openLog li').length === 1 && line('openLog').includes('Администратор облака'),
    'журнал открытий: запись с ролью того, кто открыл: ' + line('openLog'));

  console.log('— шаг 10, О4: перевыпуск пароля — старый действует до записи —');
  click(action('regen-password'), 'перевыпуск');
  confirmOk();
  assert(line('sipLine').startsWith('есть') && line('pwdPrevLine').startsWith('ещё действует') && line('writeLine').includes('нужно записать: новый пароль'),
    'после перевыпуска регистрация есть, прежний пароль «ещё действует»: ' + line('pwdPrevLine'));
  click(action('write-panel'), 'записать');
  await sleep(800);
  assert(!d.getElementById('pwdPrevLine') && line('sipLine').startsWith('есть'), 'записали — прежнего пароля больше нет');

  console.log('— шаг 10, О1: «Только просмотр» — пароли и коды не показать —');
  service('role-viewer');
  openPanel('дом 14, корп. 2 — входная группа');
  const secrets = Array.from(d.querySelectorAll('#cardSections .secret-btn'));
  assert(secrets.length >= 2 && secrets.every(b => b.getAttribute('aria-disabled') === 'true' && b.title === 'Нужно право sip.manage'),
    'все кнопки «Показать» недоступны: ' + secrets.length);
  click(secrets[0], 'показать');
  assert(d.querySelector('#cardSections input[data-secret]').type === 'password' && lastToast().textContent.includes('Нужно право sip.manage'),
    'нажатие пароль не открывает и объясняет причину');
  scopeTo('Отрадное');
  accessTab();
  click(accessRows().find(li => li.querySelector('.node-text').firstChild.textContent === 'УК').querySelector('.node-content'), 'код УК');
  const codeBtn = d.querySelector('#cardSections .secret-btn');
  assert(!!codeBtn && codeBtn.getAttribute('aria-disabled') === 'true', 'код доступа в карточке тоже не показать');
  change(scopeSelect, '');
  service('service-export');
  const provShow = d.getElementById('provShow');
  assert(!!provShow && provShow.disabled, 'в выгрузке «Показать пароли» недоступно');
  cancelModal();
  service('role-cloud');

  console.log('— шаг 10, Н4 и Г1: «не на связи» — одно правило; «ещё не подключалась» — отдельно —');
  openFleet();
  assert(statValue('Не на связи') === '1' && statValue('Ещё не подключались') === '1' && statValue('Нет SIP или облака') === '1',
    'плитки парка: не на связи 1, ещё не подключались 1, нет SIP или облака 1');
  click(d.querySelector('.fleet-filter-btn[data-mode="never"]'), 'filter never');
  assert(fleetNames().join() === 'Тамбурная дверь 5-го этажа' && fleetCells(1).join() === 'Ещё не подключалась',
    'фильтр «Ещё не подключались» — новая панель: ' + fleetNames().join());
  click(d.querySelector('.fleet-filter-btn[data-mode="offline"]'), 'filter offline');
  assert(fleetNames().join() === 'Калитка подземного въезда', 'фильтр «Не на связи» — только пропавшая дольше 15 минут: ' + fleetNames().join());
  assert(line('statusLost').includes('1 не на связи'), 'в строке состояния — счётчик «не на связи»: ' + line('statusLost'));
  openPanel('Тамбурная дверь 5-го этажа');
  assert(statValue('Связь') === 'Ещё не подключалась' && !d.getElementById('lostBanner'), 'у новой панели — «Ещё не подключалась», без красной плашки');
  scopeTo('Раменки-парк');
  assert(line('objState').includes('Ещё не подключались') && line('objState').includes('Не на связи'), 'и в карточке объекта — раздельно');
  change(scopeSelect, '');

  console.log('— шаг 10, мелочь b: плитки-фильтры — кнопки с aria-pressed —');
  openFleet();
  const tile = d.querySelector('#cardStats [data-tile-filter="offline"]');
  assert(!!tile && tile.tagName === 'BUTTON' && tile.getAttribute('type') === 'button' && tile.getAttribute('aria-pressed') === 'false' && tile.tabIndex === 0,
    'плитка «Не на связи» — кнопка с клавиатурным фокусом и aria-pressed');
  click(tile, 'плитка');
  assert(d.querySelector('#cardStats [data-tile-filter="offline"]').getAttribute('aria-pressed') === 'true' && fleetRows() === 1 &&
    d.querySelector('.fleet-filter-btn[data-mode="offline"]').classList.contains('active'), 'нажатие включает фильтр и отмечает плитку');
  click(d.querySelector('#cardStats [data-tile-filter="offline"]'), 'плитка ещё раз');
  assert(d.querySelector('#cardStats [data-tile-filter="offline"]').getAttribute('aria-pressed') === 'false' && fleetRows() === 26, 'повторное нажатие снимает фильтр');

  console.log('— шаг 10, П4: сверка таблицы маршрутов —');
  openPanel('Дверь: Подъезд 2', 'Отрадное');
  assert(line('routesState').startsWith('расходится (2 строки)') && !!d.getElementById('routesCheckBtn'), 'у панели с расхождением — «расходится (2 строки)»: ' + line('routesState'));
  click(d.getElementById('routesCheckBtn'), 'Сверить');
  assert(modalVisible() && line('routesSummary').includes('разошлась с моделью: 1 панель, 2 строки') && modalText().includes('код 211') && modalText().includes('код 299'),
    'окно сверки показывает строки: ' + line('routesSummary'));
  click(d.getElementById('routesFix'), 'Исправить пересчётом');
  assert(line('routesState').startsWith('совпадает с моделью'), 'пересчёт исправил: ' + line('routesState'));
  scopeTo('Отрадное');
  assert(!!d.getElementById('routesCheckObject') && line('objRoutes').includes('совпадают у 10 из 10'), 'в карточке объекта — «Сверить все панели объекта»');
  click(d.getElementById('routesCheckObject'), 'сверить объект');
  assert(!modalVisible() && lastToast().textContent.includes('Таблица маршрутов') && lastToast().textContent.includes('совпадает с моделью') &&
    lastToast().textContent.includes('на 10 панелей'), 'сверка объекта — всё совпадает: ' + lastToast().textContent);
  change(scopeSelect, '');

  console.log('— шаг 10, решение 6 (О3): ключ по помещению действует, пока есть членство —');
  scopeTo('Отрадное');
  accessTab();
  accessFilter('orphan');
  assert(accessHolders().join() === 'Смирнов Олег' && accessRow('Смирнов Олег').textContent.includes('членство закончилось'),
    'фильтр «Членство закончилось» — ключ гостя Смирнова');
  openAccessRow('Смирнов Олег');
  assert(statValue('Статус') === 'Членство закончилось' && line('orphanBanner').includes('в панель не пишется'), 'ключ не действует и в панель не пишется');
  accessFilter('all');
  openPanel('Дверь: Подъезд 1', 'Отрадное');
  assert(!writeNamesOf().some(t => t.includes('04C2D9E0A1B3F5')), 'в том, что облако пишет в панель, ключа Смирнова нет');

  console.log('— шаг 10, решение 7 (О2): заблокирован, но ещё в панелях —');
  scopeTo('Отрадное');
  accessTab();
  accessFilter('stale');
  assert(accessHolders().join() === 'Козлов Дмитрий' && accessRow('Козлов Дмитрий').textContent.includes('ещё в 2 панелях'),
    'фильтр «Ждут удаления из панелей» — ключ Козлова, «ещё в 2 панелях»');
  openAccessRow('Козлов Дмитрий');
  assert(line('stillBanner').includes('Заблокирован, но ещё в 2 панелях') && !!d.getElementById('stillWrite'),
    'в карточке ключа — плашка и «Записать сейчас»: ' + line('stillBanner'));
  accessFilter('all');
  openAccessRow('Брелок, кв. 111');
  click(d.getElementById('keyBlockToggle'), 'заблокировать');
  confirmOk();
  assert(modalVisible() && line('writeOfferDanger').includes('Пока панели не записаны, ключ открывает дверь') &&
    d.getElementById('writeLater').classList.contains('modal-btn-quiet'), 'окно записи: ключ пока открывает дверь, «Позже» — второстепенная');
  click(d.getElementById('writeLater'), 'Позже');
  assert(line('stillBanner').includes('ещё в 10 панелях'), 'после «Позже» — «заблокирован, но ещё в 10 панелях»');
  change(scopeSelect, '');

  console.log('— шаг 10, П5: у гостя срок обязателен —');
  addrTab();
  openByName('premise', 'Квартира 5', RP);
  click(d.getElementById('inviteBtn'), 'Пригласить');
  type(d.getElementById('iEmail'), 'guest10@mail.ru');
  change(d.getElementById('iRole'), 'guest');
  click(d.getElementById('iOk'), 'гость без срока');
  assert(modalVisible() && line('iErr').includes('У гостя срок обязателен'), 'гость без даты окончания не приглашается: ' + line('iErr'));
  d.getElementById('iUntil').value = '2026-12-31';
  click(d.getElementById('iOk'), 'гость со сроком');
  assert(!modalVisible() && !!rowIn('members', 'guest10'), 'со сроком — приглашён');
  click(rowIn('members', 'guest10').querySelector('[data-people="member-edit"]'), 'правка');
  d.getElementById('iUntil').value = '';
  click(d.getElementById('iOk'), 'снять срок');
  assert(modalVisible() && line('iErr').includes('У гостя срок обязателен'), 'и в правке членства срок гостя не снять');
  cancelModal();

  console.log('— шаг 10, Н1 и мелочь a: удаление помещения и дома — ключи жильцов, флажок —');
  menu(liByName('premise', 'Квартира 5', RP), 'delete-node');
  assert(modalVisible() && line('delKeysBox').includes('04A9B8C7D6E5F4') && d.getElementById('blockMemberKeys').checked,
    'удаление помещения называет ключ по нему, флажок блокировки включён');
  confirmDelete('Квартира 5');
  await sleep(6800);
  assert(modalVisible() && line('writeOffer').includes('заблокировано 1 ключ или код') && !!d.getElementById('writeOfferDanger') &&
    /^Записать в \d+ (панель|панели|панелей) сейчас$/.test(line('writeNowBtn')),
    'после фиксации — ключ заблокирован и сразу «Записать сейчас» (ключ «весь объект»): ' + line('writeOffer') + ' / ' + line('writeNowBtn'));
  click(d.getElementById('writeLater'), 'Позже');
  menu(liByName('house', 'дом 7А'), 'delete-node');
  assert(modalVisible() && line('delKeysBox').includes('04C2D9E0A1B3F5') && line('delKeysBox').includes('04B7C1D2E3F481') &&
    d.getElementById('blockMemberKeys').checked, 'удаление дома: ключи жильцов названы, флажок включён: ' + line('unmemberKeys'));
  confirmDelete('дом 7А');
  await sleep(6800);
  assert(!modalVisible() && lastToast().textContent.includes('заблокировано 2 ключа или кода') && lastToast().textContent.includes('в панелях уже всё записано'),
    'ключи «на дом» ушли вместе с панелями дома — заблокированы, записывать нечего: ' + lastToast().textContent);
  scopeTo('Отрадное');
  accessTab();
  accessFilter('blocked');
  assert(accessHolders().indexOf('Смирнов Олег') !== -1 && accessHolders().indexOf('Новикова Елена') !== -1, 'ключи жильцов дома — заблокированы: ' + accessHolders().join(', '));
  accessFilter('all');
  change(scopeSelect, '');

  console.log('— шаг 10, Н2 и Н3: вынос дома — зона и доступ —');
  reset();
  openPanel('Въезд на территорию', 'Отрадное');
  change(meta('zoneId'), Array.from(meta('zoneId').options).find(o => o.textContent.includes('7Б')).value);
  click(d.getElementById('zOk'), 'зона — дом 7Б');
  assert(statValue('Кого вызывает') === '30', 'въезд вызывает только 7Б');
  scopeTo('Отрадное');
  click(Array.from(d.querySelectorAll('#objOps [data-action="split-house"]')).find(x => x.textContent.includes('7Б')), 'вынести 7Б');
  const zoneSel = d.querySelector('#splitZones select');
  assert(!!zoneSel && zoneSel.value === '' && optionTexts(zoneSel)[0].includes('никого') && optionTexts(zoneSel).some(t => t.includes('весь объект')),
    'зона въезда: по умолчанию «никого по правилу», «весь объект» — явным выбором: ' + optionTexts(zoneSel).join(' | '));
  const accItems = Array.from(d.querySelectorAll('#splitAccess .split-acc'));
  // Шаг 11 (В.3): по умолчанию «перенести» — только служебные действующие;
  // ключ жильца другого дома, истёкший и заблокированный — «оставить»
  // Шаг 12 (неудобство 7): у истёкшего и заблокированного переключателей нет
  // Шаг 16: поста консьержа в списке больше нет — пять ключей, два «перенести»
  assert(accItems.length === 5 && accItems.filter(li => (li.querySelector('input[value="copy"]') || {}).checked).length === 2 &&
    !line('splitAccess').includes('онсьерж'), 'ключи «весь объект» названы, поста нет, «перенести» — у двух из пяти: ' + accItems.length);
  const keepLi = accItems.find(li => li.textContent.includes('Код — уборка'));
  keepLi.querySelector('input[value="keep"]').checked = true;
  click(d.getElementById('mOk'), 'вынести');
  assert(lastToast().textContent.includes('зоны: «Въезд на территорию» — никого по правилу') && lastToast().textContent.includes('перенесено ключей и кодов: 1') &&
    !lastToast().textContent.includes('консьерж') && lastToast().textContent.includes('оставлено в старом объекте: 4'),
    'вынесли: зона не расширилась молча, ключ перенесён, остальные оставлены: ' + lastToast().textContent);
  // Шаг 12 (Н-1): после выноса сразу окно записи панелей дома — «Позже»
  if (d.getElementById('writeLater')) click(d.getElementById('writeLater'), 'Позже');
  change(scopeSelect, '');
  openPanel('Въезд на территорию', 'Отрадное');
  assert(statValue('Кого вызывает') === '0', 'въезд «Отрадного» никого не вызывает по правилу — молча весь объект не стал');
  scopeTo('Юрловский проезд, дом 7Б');
  accessTab();
  // Шаг 13 (Н-2 по 40/18): в списке нового объекта — и ключи старого,
  // которые ждут удаления из его панелей (с именем своего объекта и «ещё в N»)
  const ownRows = accessRows().filter(li => !li.querySelector('.node-sub').textContent.endsWith('· Отрадное'));
  const foreignRows = accessRows().filter(li => ownRows.indexOf(li) === -1);
  const ownHolders = ownRows.map(li => li.querySelector('.node-text').firstChild.textContent);
  assert(ownRows.length === 1 + 1 && ownHolders.indexOf('уборка') === -1 && ownHolders.indexOf('УК') !== -1 &&
    foreignRows.length > 0 && foreignRows.every(li => /ещё в \d+ панел/.test(li.textContent)),
    'в новом объекте — копии ключей (и ключи «на дом»), без оставленного; ключи старого объекта — только как ждущие удаления: ' + accessHolders().join(', '));
  scopeTo('Отрадное');
  click(action('merge'), 'merge back');
  pickOption('mTarget', t => t.startsWith('Юрловский проезд, дом 7Б'));
  assert(!d.getElementById('mOk').disabled && line('mPreview').includes('сольются с исходными'), 'обратное слияние доступно: копии сольются с исходными');
  click(d.getElementById('mOk'), 'объединить');
  // Шаг 13 (Н-1): в панелях дома ещё записаны ключи «Отрадного» — после слияния окно записи, «Позже»
  if (d.getElementById('writeLater')) click(d.getElementById('writeLater'), 'Позже');
  accessTab();
  assert(accessRows().length === 9, 'после слияния ключей снова 9 — копии слились: ' + accessRows().length);
  change(scopeSelect, '');

  console.log('— шаг 10, П6, Н5 и мастер: коды нежилых, зона панели территории, DTMF —');
  addrTab();
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  type(d.getElementById('wz-hp-num'), '9');
  pickObj('wz', '');
  wzGo();
  type(d.getElementById('wzEntrances'), '1');
  wzGo(); wzGo();
  assert(optionTexts(d.getElementById('wzNonCodes')).length === 2 && d.getElementById('wzNonCodes').value === 'none' && line('wzNonCodesHint').includes('По умолчанию без кода'),
    'шаг «Нежилые»: коды нежилых — явный выбор, по умолчанию без кода');
  type(d.getElementById('wzParking'), '2');
  type(d.getElementById('wzStorage'), '1');
  change(d.getElementById('wzNonCodes'), 'type');
  wzGo();
  // Шаг 12 (неудобство 9): код модели — только в подписи поля, в пояснении — второй путь
  assert(d.querySelector('label[for="wzDtmf"]').textContent.includes('1#') && line('wzDtmfNote').includes('Второй путь — из админки HTTP-командой'),
    'шаг «Панели»: DTMF-код модели и HTTP — оба пути');
  d.getElementById('wzTerritory').checked = true;
  wzGo();
  assert(line('wzPanels').includes('«Въезд на территорию» — весь объект') && line('wzExamples').includes('машиноместо 1 → 801') && line('wzExamples').includes('кладовая 1 → 901'),
    'предпросмотр: панель территории — «весь объект», коды нежилых по цифре типа: ' + line('wzPanels'));
  click(d.getElementById('wzCreate'), 'создать');
  click(d.getElementById('wzClose'), 'готово');
  openByName('premise', 'Машиноместо 1', inside('дом 9'));
  assert(meta('callCode') && meta('callCode').value === '801', 'машиноместо 1 получило код 801');

  console.log('— шаг 10, мелочь e: «Заменить панель» — логин и пароль веб-API —');
  openPanel('Въезд на территорию', 'Раменки-парк');
  click(action('replace-panel'), 'Заменить панель');
  // Шаг 12 (неудобство 1): жёлтая плашка повторяла ошибку — убрана;
  // пустые поля дают ошибку у полей при «Заменить» (проверка — в шаге 12)
  assert(!/необязательно/.test(modalText()) && !d.getElementById('rApiWarn') && !!d.getElementById('rApiErr'),
    'логин и пароль не «необязательно», пустые — ошибка у полей');
  type(d.getElementById('rLogin'), 'admin');
  type(d.getElementById('rPassword'), 'secret');
  assert(!d.getElementById('rApiErr').classList.contains('visible'), 'заполнили — ошибки нет');
  cancelModal();

  console.log('— шаг 10, мелочь d: выбор объекта — один элемент в окне и мастерах —');
  addrTab();
  click(action('add-house') || (openByName('addr', 'Юрловский проезд'), action('add-house')), 'окно «Новый дом»');
  const mKind = objRadios('m').length;
  cancelModal();
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  assert(mKind > 1 && objRadios('wz').length === mKind && !!d.querySelector('#modalBody .object-choice[role="radiogroup"]'),
    'окно «Новый дом» и мастер — один и тот же список переключателей: ' + mKind);
  cancelModal();

  console.log('— шаг 10, П7, Г4, С2: не моделируются — сказано прямо —');
  click(d.getElementById('demoBtn'), 'Демо');
  const demoMenu = d.querySelector('.node-dropdown.open') ? d.querySelector('.node-dropdown.open').textContent : '';
  // Шаг 16 (А7): изоляция интеграторов — допущение, в демо видны все объекты
  assert(demoMenu.includes('Роли этапа 1 — как в коде облака') && demoMenu.includes('в демо видны все объекты установки') &&
    demoMenu.includes('в документах целей её нет'), 'в «Смотреть как»: роли — как в облаке, изоляция интеграторов не смоделирована, роль «администратор облака» — прототипа');
  click(d.getElementById('demoBtn'), 'Демо закрыть');
  openFleet();
  click(d.getElementById('addButton'), 'новая панель');
  const sipNote = d.querySelector('#pSipNote span[title]');
  assert(!!sipNote && sipNote.title.includes('одной последовательности'), 'у диапазонов SIP-номеров — подпись «допущение прототипа»');
  cancelModal();
}

const wzGo = () => click(d.getElementById('wzNext'), 'Далее');
const writeNamesOf = () => Array.from(d.querySelectorAll('#panelWrites .list-item')).map(x => x.textContent);

// ===== Шаг 11: исправления по проверке 40/16 =====
// Н-1 … Н-11, частичные П3, П6, мелочь f и неудобства В.1–В.11, найденные
// при съёмке инструкции. STEP11_ONLY=1 — только эти проверки
async function step11Checks() {
  const scopeSelect = d.getElementById('scopeSelect');
  const reset = () => { service('service-reset'); click(d.getElementById('resetOk'), 'resetOk'); };
  const scopeTo = (name) => change(scopeSelect, Array.from(scopeSelect.options).find(o => o.textContent.endsWith(name)).value);
  const accessTab = () => click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  const addrTab = () => click(d.querySelector('.tree-tab[data-tab="addr"]'), 'вкладка «Адреса»');
  const accessRows = () => Array.from(d.querySelectorAll('#treeContainer .tree-access')).filter(li => !li.classList.contains('hidden'));
  const accessRow = (text) => accessRows().find(li => li.textContent.includes(text)) || null;
  const openAccessRow = (text) => { const li = accessRow(text); if (!li) { fail('нет строки «' + text + '»'); return; } click(li.querySelector('.node-content'), text); };
  const splitHouse = (name) => click(Array.from(d.querySelectorAll('#objOps [data-action="split-house"]')).find(x => x.textContent.includes(name)), 'вынести ' + name);
  const accLi = (text) => Array.from(d.querySelectorAll('#splitAccess .split-acc')).find(li => li.textContent.includes(text));
  const later = () => { const l = d.getElementById('writeLater'); if (l) click(l, 'Позже'); };
  const css = Array.from(d.querySelectorAll('style')).map(x => x.textContent).join('\n');
  const optionOf = (id, test) => Array.from(d.getElementById(id).options).find(o => test(o.textContent));
  reset();
  service('role-cloud');

  console.log('— шаг 11, Н-1: мастер «Новый объект» — смена улицы сбрасывает объект, страна проверяется —');
  change(scopeSelect, 'list');
  click(d.getElementById('newObjectBtn'), 'Новый объект');
  change(d.getElementById('wzParent'), optionOf('wzParent', t => t.endsWith('Юрловский проезд')).value);
  // Шаг 13 (Н-6а): кнопки «Добавить в …» при невыбранном объекте нет — выбор переключателем
  pickObj('wz', t => t.includes('«Отрадное»'));
  assert(objPicked('wz').includes('«Отрадное»'), 'выбран «Отрадное»');
  const otrId = d.getElementById('wzObject').value;
  change(d.getElementById('wzParent'), optionOf('wzParent', t => t.includes('Baker Street')).value);
  assert(!objRadios('wz').some(r => r.checked) && d.getElementById('wzNext').disabled && d.getElementById('wzObject').dataset.picked === '' &&
    line('wzObjectSuggest').includes('Выбор «Отрадное» сброшен') && !objRadios('wz').some(r => r.value === otrId),
    'улица другой страны: выбор «Отрадное» сброшен, ничего не отмечено, «Далее» недоступно: ' + line('wzObjectSuggest'));
  type(d.getElementById('wz-hp-num'), '300');
  // Обойти интерфейс: старый объект в скрытом поле — сборка плана не пустит
  d.getElementById('wzObject').value = otrId;
  d.getElementById('wzObject').dataset.picked = '1';
  d.getElementById('wzNext').disabled = false;
  wzGo();
  assert(modalVisible() && line('wzStepTitle').startsWith('Шаг 1') && line('wzErr').includes('Дом можно добавить только в объект своей страны') &&
    d.getElementById('wzObjectGroup').classList.contains('invalid'), 'дом в объект другой страны не кладётся — ошибка у поля: ' + line('wzErr'));
  pickObj('wz', '');
  assert(!d.getElementById('wzNext').disabled, 'выбрали «Новый объект» явно — «Далее» доступно');
  cancelModal();
  addrTab();
  openByName('addr', 'Baker Street');
  click(action('add-house'), 'окно «Новый дом» на Baker Street');
  assert(!objRadios('m').some(r => r.value === otrId), 'окно «Новый дом»: объектов другой страны в списке нет');
  cancelModal();

  console.log('— шаг 11, В.3: вынос дома — что переносить по умолчанию —');
  scopeTo('Отрадное');
  splitHouse('7Б');
  const dflt = (t) => (accLi(t) || { dataset: {} }).dataset.default;
  assert(dflt('Брелок, кв. 111') === 'keep' && accLi('Брелок, кв. 111').textContent.includes('жилец другого дома') &&
    dflt('Код — УК') === 'copy' && !accLi('Пост консьержа'),
    'жилец другого дома — «оставить», служебный — «перенести», поста консьержа нет');
  const dead = accLi('RFID 9A3F12C7');
  const blk = accLi('Брелок Козлова');
  // Шаг 12 (неудобство 7): вместо недоступных переключателей — текст
  // «остаётся в старом объекте: истёк / заблокирован» (прежняя проверка
  // закрепляла серый отмеченный переключатель)
  assert(!!dead && !dead.querySelector('input') && dead.textContent.includes('остаётся в старом объекте: истёк') &&
    !!blk && !blk.querySelector('input') && blk.textContent.includes('остаётся в старом объекте: заблокирован'),
    'истёкший и заблокированный не переносятся — с пояснением');
  assert(modalText().includes('копия и исходный связаны'), 'подсказка: копия и исходный связаны');

  console.log('— шаг 11, Н-2: копия ключа связана с исходным — блокируются вместе —');
  accLi('Брелок, кв. 111').querySelector('input[value="copy"]').checked = true;
  click(d.getElementById('mOk'), 'вынести');
  later();
  scopeTo('Отрадное');
  accessTab();
  openAccessRow('Брелок, кв. 111');
  assert(line('keyCopyIn').includes('Юрловский проезд, дом 7Б') && !!d.querySelector('#keyCopyIn [data-access="key"]'),
    'в карточке исходного — «Копия в объекте «Юрловский проезд, дом 7Б»» со ссылкой: ' + line('keyCopyIn'));
  click(d.getElementById('keyBlockToggle'), 'заблокировать исходный');
  assert(modalVisible() && line('linkedKeys').includes('в объекте «Юрловский проезд, дом 7Б»') && d.getElementById('blockLinked').checked,
    'окно блокировки называет копию и её объект, флажок «и связанные» включён: ' + line('linkedKeys'));
  confirmOk();
  assert(line('writeOffer').includes('заблокированы и связанные копии: «Юрловский проезд, дом 7Б»'), 'заблокированы оба: ' + line('writeOffer'));
  later();
  click(d.querySelector('#keyCopyIn [data-access="key"]'), 'к копии');
  assert(statValue('Статус') === 'Заблокирован' && line('keyCopyFrom').includes('Отрадное'), 'копия — заблокирована, «Скопирован из объекта «Отрадное»»');
  click(d.getElementById('keyBlockToggle'), 'разблокировать копию');
  assert(line('confirmText').includes('Разблокируется только этот ключ'), 'разблокировка — только этого ключа');
  confirmOk();
  later();
  assert(statValue('Статус') === 'Действует' && line('keyCopyFrom').includes('заблокирован'), 'копия разблокирована, исходный остался заблокирован');

  console.log('— шаг 11, Н-3: обратное слияние — итог строже —');
  scopeTo('Отрадное');
  click(action('merge'), 'merge back');
  pickOption('mTarget', t => t.startsWith('Юрловский проезд, дом 7Б'));
  assert(line('mPreview').includes('останется строже: заблокирован хотя бы один — заблокирован итог'), 'превью слияния: итог строже: ' + line('mPreview'));
  click(d.getElementById('mOk'), 'объединить');
  accessTab();
  assert(accessRows().filter(li => li.textContent.includes('Брелок, кв. 111')).length === 1, 'после слияния — один брелок');
  openAccessRow('Брелок, кв. 111');
  assert(statValue('Статус') === 'Заблокирован' && !d.getElementById('keyCopyIn'), 'слитый ключ заблокирован, копий нет');
  change(scopeSelect, '');
  // Обратный случай: заблокирована только копия
  reset();
  scopeTo('Отрадное');
  splitHouse('7Б');
  accLi('Брелок, кв. 111').querySelector('input[value="copy"]').checked = true;
  click(d.getElementById('mOk'), 'вынести');
  scopeTo('Юрловский проезд, дом 7Б');
  accessTab();
  openAccessRow('Брелок, кв. 111');
  click(d.getElementById('keyBlockToggle'), 'заблокировать копию');
  d.getElementById('blockLinked').checked = false;
  confirmOk();
  // Шаг 14 (п. 7): раньше проверка закрепляла текст «связанные копии не
  // заблокированы», а незаблокированным здесь остался исходный — текст по факту
  assert(line('writeOffer').includes('исходный ключ не заблокирован — в объекте «Отрадное» метка ещё действует') && !line('writeOffer').includes('связанные копии'),
    'без флажка — сказано, что исходный ещё действует: ' + line('writeOffer'));
  later();
  scopeTo('Отрадное');
  click(action('merge'), 'merge back');
  pickOption('mTarget', t => t.startsWith('Юрловский проезд, дом 7Б'));
  click(d.getElementById('mOk'), 'объединить');
  accessTab();
  openAccessRow('Брелок, кв. 111');
  assert(statValue('Статус') === 'Заблокирован', 'заблокирована была только копия — после слияния брелок заблокирован');
  change(scopeSelect, '');

  // Шаг 16: проверки пароля поста консьержа удалены вместе с консьержем

  console.log('— шаг 11, В.2 и Н-11: SIP-клиент — один сервер; в выгрузке пароля нет —');
  addrTab();
  openByName('premise', 'Квартира 111', inside('дом 7А'));
  const call111 = callLine();
  peopleTab();
  openPerson('Иванов Сергей');
  click(d.getElementById('sipClientAdd'), 'Добавить SIP-клиент');
  const srvPick = d.getElementById('scServerPick');
  assert(!!srvPick && srvPick.options.length === 2 && optionTexts(srvPick).some(t => t.includes('«Отрадное»')) && optionTexts(srvPick).some(t => t.includes('CityBay')) &&
    line('scServerNote').includes('вызовы из помещений на другом сервере на этот клиент не придут'),
    'помещения на двух серверах — выбор сервера по объекту: ' + optionTexts(srvPick).join(' | '));
  change(srvPick, 'sip2.axxonnet.test');
  type(d.getElementById('scName'), 'Linphone шаг 11');
  click(d.getElementById('scOk'), 'выдать');
  const scPwd = d.getElementById('scPassword').value;
  const scNo = line('scNumber');
  assert(line('scServer') === 'sip2.axxonnet.test', 'в учётке один сервер, без запятых: ' + line('scServer'));
  click(d.getElementById('scDoneBtn'), 'Готово');
  click(rowIn('pdevices', 'Linphone шаг 11'), 'карточка клиента');
  assert(line('deviceServer') === 'sip2.axxonnet.test', 'в карточке — сервер учётки');
  addrTab();
  openByName('premise', 'Квартира 111', inside('дом 7А'));
  assert(callLine() === call111, 'вызов из «Отрадного» (sip1) на клиент на sip2 не уходит: ' + callLine());
  service('service-export');
  const cmds = () => d.getElementById('provCommands').value;
  const show = d.getElementById('provShow');
  show.checked = true;
  show.dispatchEvent(new w.Event('change', { bubbles: true }));
  const sum = d.querySelectorAll('#modalBody textarea')[1].value;
  assert(!cmds().includes(scPwd) && cmds().includes('"username":"' + scNo + '","password":"<показан один раз при выдаче>"') &&
    sum.split('\n').filter(l => l.startsWith(scNo + '@')).length === 1 && sum.split('\n').some(l => l.startsWith(scNo + '@') && l.includes('[sip2.axxonnet.test]')),
    'выгрузка: SIP-клиент только на своём сервере, пароль не показан и с «Показать пароли»');
  cancelModal();

  console.log('— шаг 11, Н-5: подписи — ключ живёт, пока живёт членство —');
  openPanel('Дверь: Подъезд 1', 'Отрадное');
  assert(!line('psPlace').includes('кодов помещений и жильцов меняет только таблицу') && line('psPlace').includes('ключ живёт, пока живёт членство'),
    'в «Месте и зоне»: смена жильцов с ключами требует записи');
  scopeTo('Отрадное');
  accessTab();
  click(d.querySelector('[data-access-filter="orphan"]'), 'фильтр orphan');
  openAccessRow('Смирнов Олег');
  assert(line('orphanBanner').includes('дверь откроет, только когда панели запишут') && !line('orphanBanner').includes('заработает сам'),
    'продлят членство — заработает только после записи панелей');
  click(d.querySelector('[data-access-filter="all"]'), 'фильтр all');

  console.log('— шаг 11, В.8: плитка «в панелях» у недействующего ключа — словами —');
  openAccessRow('Козлов Дмитрий');
  assert(statValue('Ждёт записи — удалить из панелей') === 'Ещё в 2 панелях из 2', 'плитка: «Ещё в 2 панелях из 2» · «Ждёт записи»');
  change(scopeSelect, '');

  console.log('— шаг 11, Н-7: ключ удалённого человека — «Жилец (удалён)» —');
  peopleTab();
  openPerson('Иванов Сергей');
  click(d.getElementById('personDelete'), 'удалить человека');
  d.getElementById('blockMemberKeys').checked = false;
  confirmOk();
  later();
  scopeTo('CityBay (Сити Бэй)');
  accessTab();
  openAccessRow('человек удалён');
  assert(d.getElementById('keyHolderL').textContent === 'Жилец (удалён)' && line('keyHolder').includes('ключ не действует и в панель не пишется') &&
    !/Служба/.test(line('ksHolder')), 'у ключа удалённого — «Жилец (удалён)» и что с ключом: ' + line('keyHolder'));
  change(scopeSelect, '');

  console.log('— шаг 11, Н-6 и П6: коды нежилых — по умолчанию без кода, схема 7/8/9 — прототипа —');
  addrTab();
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  type(d.getElementById('wz-hp-num'), '11');
  pickObj('wz', '');
  wzGo(); wzGo(); wzGo();
  assert(d.getElementById('wzNonCodes').value === 'none' && optionTexts(d.getElementById('wzNonCodes'))[1].includes('схема прототипа, в документах не решено') &&
    d.getElementById('wzNonCodesWhy').title.includes('м/м 118 · код 118') && !line('wzNonCodesHint').includes('выберите явно'),
    'по умолчанию без кода; «цифра типа и номер» — схема прототипа; подсказка согласована с 40/10');
  assert(!html.includes('Вопрос 5 модели\n    // 40/10 («нужен ли код нежилым»)'), 'комментарий больше не ссылается на вопрос 5 как на вопрос о кодах');

  console.log('— шаг 11, В.10 и П3: шаг «Панели» — DTMF-код правится, DKS-15122 не предлагается —');
  wzGo();
  assert(d.getElementById('wzDtmf').value === '1#' && d.querySelector('label[for="wzDtmf"]').textContent.includes('демо, параметры не проверены') &&
    !optionTexts(d.getElementById('wzModel')).some(t => t.includes('DKS-15122')) && line('wzModelHidden').includes('DKS-15122'),
    'поле DTMF-кода по модели (демо, параметры не проверены); DKS-15122 не предлагается — с пояснением');
  type(d.getElementById('wzDtmf'), '5#');
  wzGo();
  assert(line('wzPanels').includes('DTMF-код открытия в звонке — 5#'), 'предпросмотр называет код: ' + line('wzPanels'));
  click(d.getElementById('wzCreate'), 'создать');
  click(d.getElementById('wzClose'), 'готово');
  openPanel('Дверь: Подъезд 1', 'Юрловский проезд, дом 11');
  assert(meta('dtmfCode') && meta('dtmfCode').value === '5#', 'панель мастера получила код 5#');
  openFleet();
  click(d.getElementById('addButton'), 'новая панель');
  assert(!optionTexts(d.getElementById('pModel')).some(t => t.includes('DKS-15122')) && line('pModelHidden').includes('не годится') &&
    line('pSipRanges').includes('допущение прототипа'), 'окно новой панели: DKS-15122 не предлагается; С2 — подпись про диапазоны текстом');
  cancelModal();
  openPanel('Дверь: Подъезд 1', 'Ивановские дачи');
  assert(meta('modelId').value === 'beward-dks15122' && optionTexts(meta('modelId')).some(t => t.includes('не для этапа 1')),
    'у демо-панели модель осталась — с пометкой «не для этапа 1»');

  console.log('— шаг 11, Н-8 и В.5: «Заменить панель» — без «способа открытия», без логина — нельзя —');
  click(action('replace-panel'), 'Заменить панель');
  assert(!/способ открытия/i.test(modalText()) && !optionTexts(d.getElementById('rModel')).some(t => t.includes('DKS-15122')), 'в окне замены «способа открытия» нет, DKS-15122 не предлагается');
  click(d.getElementById('rOk'), 'заменить без логина');
  assert(modalVisible() && line('rApiErr').includes('Без логина и пароля облако не запишет') && d.getElementById('rLogin').classList.contains('invalid'),
    'без логина и пароля веб-API замена не проходит — ошибка у поля');
  type(d.getElementById('rLogin'), 'admin');
  click(d.getElementById('rOk'), 'без пароля');
  assert(modalVisible() && d.getElementById('rPassword').classList.contains('invalid'), 'без пароля — тоже');
  cancelModal();

  console.log('— шаг 11, Н-9: пустой DTMF-код — одна плашка —');
  openPanel('Дверь: Офис 1');
  assert(sections().split('DTMF-код не задан').length - 1 === 1 && !!d.getElementById('dtmfWarn') && !d.getElementById('dtmfWarn').classList.contains('card-alert'),
    'плашка — одна (вверху), у поля — подсказка');

  console.log('— шаг 11, В.4: журнал открытий — человек и роль —');
  openPanel('Въезд на территорию', 'Отрадное');
  click(action('open-door'), 'Открыть дверь');
  confirmOk();
  await sleep(900);
  const ol = d.querySelector('#openLog li');
  assert(!!ol && ol.querySelector('.ol-who').textContent === 'Андрей Волков' && ol.querySelector('.ol-role').textContent === 'Администратор облака' &&
    d.getElementById('openLog').classList.contains('open-log') && /\.open-log \{ font-size: 13px/.test(css) && /\.open-log \.ol-role \{ font-size: 12px/.test(css),
    'запись: демо-имя и роль мельче, шрифт карточки: ' + (ol ? ol.textContent : ''));

  console.log('— шаг 11, Н-10: прежний пароль панели можно отозвать сразу —');
  click(action('regen-password'), 'перевыпуск');
  confirmOk();
  assert(!!d.getElementById('pwdRevoke'), 'у «Прежний пароль: ещё действует» — «Отозвать прежний пароль сейчас»');
  click(d.getElementById('pwdRevoke'), 'отозвать');
  assert(line('confirmText').includes('не зарегистрируется'), 'окно предупреждает о цене');
  confirmOk();
  assert(!d.getElementById('pwdPrevLine') && lastToast().textContent.includes('Прежний пароль панели отозван'), 'прежний пароль снят до записи');

  console.log('— шаг 11, мелочь f: «Где стоит» у этажной панели — коротко —');
  openPanel('Тамбурная дверь 5-го этажа');
  const where = Array.from(d.querySelectorAll('#cardStats .stat-item')).find(x => x.querySelector('.label').textContent === 'Где стоит');
  assert(!!where && where.querySelector('.value').textContent.split(' › ').length === 2 && where.querySelector('.value').title.includes('дом 14, корп. 2'),
    'в плитке два звена, полный путь — в подсказке: ' + (where ? where.querySelector('.value').textContent : ''));

  console.log('— шаг 11, В.6: склонение «у N панелей» —');
  scopeTo('Отрадное');
  assert(line('objRoutes').includes('расходится у 1 панели') && line('objRoutes').includes('из 10 панелей'), 'сверка объекта: «у 1 панели»: ' + line('objRoutes'));
  change(scopeSelect, '');

  console.log('— шаг 11, В.7 и О2: окно записи после блокировки — без смягчения —');
  scopeTo('Отрадное');
  accessTab();
  click(accessRows().find(li => li.querySelector('.node-text').firstChild.textContent === 'УК').querySelector('.node-content'), 'код УК');
  click(d.getElementById('keyBlockToggle'), 'заблокировать');
  confirmOk();
  assert(!!d.getElementById('writeOfferDanger') && !line('writeOfferText').includes('работает по-старому') &&
    line('writeOfferText').includes('само запись не ставит и не повторяет') && line('writeOfferText').includes('прототип не моделирует'),
    'под красной плашкой — без «работает по-старому»; что облако само не повторяет — сказано: ' + line('writeOfferText'));
  later();
  change(scopeSelect, '');

  console.log('— шаг 11, В.9: окно удаления дома — отступ перед подтверждением —');
  addrTab();
  menu(liByName('house', 'дом 7А'), 'delete-node');
  assert(!!d.getElementById('delConfirmBox') && d.getElementById('delConfirmBox').style.marginTop === '18px', 'поле подтверждения — отдельным блоком с отступом');
  cancelModal();

  console.log('— шаг 11, В.1 и В.11: стиль — пустое радио, отступы у пояснений —');
  assert(!/input\[type="radio"\], \.check, \.radio\):is\(:checked, :indeterminate\)/.test(css) && /:indeterminate:not\(\[type="radio"\]\):not\(\.radio\)/.test(css),
    'радио без выбора не закрашивается: :indeterminate — только у чекбоксов');
  assert(/\* \+ \.note-row \{ margin-top: 14px; \}/.test(css) && /\.note-row:last-child \{ margin-bottom: 14px; \}/.test(css),
    'серые пояснения: отступ сверху и снизу одним правилом');
  click(d.getElementById('settingsBtn'), 'Настройки');
  const srvNote = Array.from(d.querySelectorAll('#cardSections .note-row')).find(x => x.textContent.includes('Сервер — поле объекта'));
  assert(!!srvNote && !!srvNote.previousElementSibling && srvNote.previousElementSibling.classList.contains('settings-actions'),
    'в «Серверах SIP» пояснение идёт после кнопок — правило отступа к нему применяется');
}

// ===== Шаг 12: исправления по проверке 40/17 =====
// Н-1 … Н-7 и неудобства 1–10, найденные при съёмке инструкции.
// STEP12_ONLY=1 — только эти проверки
async function step12Checks() {
  const scopeSelect = d.getElementById('scopeSelect');
  const reset = () => { service('service-reset'); click(d.getElementById('resetOk'), 'resetOk'); };
  const scopeTo = (name) => change(scopeSelect, Array.from(scopeSelect.options).find(o => o.textContent.endsWith(name)).value);
  const accessTab = () => click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  const addrTab = () => click(d.querySelector('.tree-tab[data-tab="addr"]'), 'вкладка «Адреса»');
  const accessRows = () => Array.from(d.querySelectorAll('#treeContainer .tree-access')).filter(li => !li.classList.contains('hidden'));
  const accessRow = (text) => accessRows().find(li => li.textContent.includes(text)) || null;
  const openAccessRow = (text) => { const li = accessRow(text); if (!li) { fail('нет строки «' + text + '»'); return; } click(li.querySelector('.node-content'), text); };
  const filterTo = (mode) => click(d.querySelector('[data-access-filter="' + mode + '"]'), 'фильтр ' + mode);
  const splitHouse = (name) => click(Array.from(d.querySelectorAll('#objOps [data-action="split-house"]')).find(x => x.textContent.includes(name)), 'вынести ' + name);
  const accLi = (text) => Array.from(d.querySelectorAll('#splitAccess .split-acc')).find(li => li.textContent.includes(text));
  const later = () => { const l = d.getElementById('writeLater'); if (l) click(l, 'Позже'); };
  const css = Array.from(d.querySelectorAll('style')).map(x => x.textContent).join('\n');
  const optionOf = (id, test) => Array.from(d.getElementById(id).options).find(o => test(o.textContent));
  reset();
  service('role-cloud');

  console.log('— шаг 12, Н-1: вынос дома — записанный, но заблокированный ключ остаётся в учёте —');
  scopeTo('Отрадное');
  accessTab();
  openAccessRow('Брелок, кв. 111');
  click(d.getElementById('keyBlockToggle'), 'заблокировать');
  confirmOk();
  later();
  assert(statValue('Ждёт записи — удалить из панелей') === 'Ещё в 10 панелях из 10', 'до выноса: брелок ещё в 10 панелях из 10');
  addrTab();
  change(scopeSelect, '');
  scopeTo('Отрадное');
  splitHouse('7Б');
  const b111 = accLi('Брелок, кв. 111');
  const koz = accLi('Брелок Козлова');
  const dead = accLi('RFID 9A3F12C7');
  assert(!!b111 && line('splitAccess') && b111.querySelector('.split-still') && b111.querySelector('.split-still').textContent.includes('Ещё записан в 3 панелях дома') &&
    koz.querySelector('.split-still').textContent.includes('Ещё записан в 2 панелях дома'),
    'окно выноса: заблокированные, ещё записанные в панелях дома, — красной строкой: ' + b111.querySelector('.split-still').textContent);
  console.log('— шаг 12, неудобство 7: у истёкшего и заблокированного — текст вместо переключателя —');
  assert(!b111.querySelector('input') && !dead.querySelector('input') && !koz.querySelector('input') &&
    b111.querySelector('.split-stays').textContent === 'остаётся в старом объекте: заблокирован' &&
    dead.querySelector('.split-stays').textContent === 'остаётся в старом объекте: истёк' && !dead.querySelector('.split-still'),
    'вместо недоступного переключателя — «остаётся в старом объекте: заблокирован / истёк»');
  assert(modalText().includes('после выноса окно записи предложит их оттуда удалить'), 'подсказка окна: недействующие удалятся записью');
  click(d.getElementById('mOk'), 'вынести');
  assert(modalVisible() && line('writeOffer').includes('в панелях дома ещё записан доступ старого объекта') && !!d.getElementById('writeOfferDanger') &&
    line('writeNowBtn') === 'Записать в 3 панели сейчас', 'после выноса — окно записи панелей дома, с красной плашкой: ' + line('writeNowBtn'));
  later();
  scopeTo('Отрадное');
  accessTab();
  openAccessRow('Брелок, кв. 111');
  assert(statValue('Ждёт записи — удалить из панелей') === 'Ещё в 10 панелях из 10' && line('stillBanner').includes('ещё в 10 панелях') &&
    listNames('kpanels').some(n => n.includes('7Б')),
    'после выноса: брелок всё ещё «в 10 панелях из 10», панели дома в списке карточки');
  filterTo('stale');
  assert(!!accessRow('Брелок, кв. 111') && !!accessRow('Козлов Дмитрий'), '«Ждут удаления из панелей»: оба заблокированных брелка на месте');
  openAccessRow('Козлов Дмитрий');
  assert(line('stillWrite') === 'uploadЗаписать 2 панели сейчас', 'у брелка Козлова — «Записать 2 панели сейчас» (панели вынесенного дома)');
  click(d.getElementById('stillWrite'), 'записать');
  await sleep(1600);
  assert(!accessRow('Козлов Дмитрий') && !!accessRow('Брелок, кв. 111'), 'записали панели дома — Козлова в «Ждут удаления» нет, брелок кв. 111 ещё есть');
  openAccessRow('Брелок, кв. 111');
  assert(statValue('Ждёт записи — удалить из панелей') === 'Ещё в 8 панелях из 8', 'брелок удалён из двух записанных панелей дома: «Ещё в 8 панелях из 8»');
  filterTo('all');

  console.log('— шаг 12, Н-6 и Н-4: окно блокировки — панели копий в числе, флажок с отступом —');
  openAccessRow('уборкаисходныйкод'); // шаг 15 (п. 5): в первой строке — метка «исходный»
  click(d.getElementById('keyBlockToggle'), 'заблокировать уборку');
  assert(/Сейчас он записан в \d+ панел[^,]*, копии — ещё в 2 панелях \(всего в \d+ панел/.test(line('confirmText')),
    'число панелей — с копиями: ' + line('confirmText'));
  assert(d.getElementById('linkedKeys').classList.contains('key-list') && /\.modal-field \+ \.modal-check \{ margin-top: 12px; \}/.test(css) &&
    /\.key-list \{ font-size: 13px; \}/.test(css), 'флажок «и связанные» — с отступом от списка, пункты списка — шрифтом окна');
  cancelModal();
  change(scopeSelect, '');

  console.log('— шаг 12, Н-2: смена сервера объекта — SIP-клиент переезжает вместе с ним —');
  peopleTab();
  openPerson('Иванов Сергей');
  click(d.getElementById('sipClientAdd'), 'Добавить SIP-клиент');
  change(d.getElementById('scServerPick'), 'sip2.axxonnet.test');
  type(d.getElementById('scName'), 'Zoiper CityBay');
  click(d.getElementById('scOk'), 'выдать');
  console.log('— шаг 12, неудобство 3: в окне учётки сервер с портом — целиком —');
  const srvField = d.getElementById('scServer').closest('.form-field');
  assert(srvField.classList.contains('wide') && !!srvField.querySelector('.readout-sub.wrap') && srvField.textContent.includes('порт 5060, UDP или TCP'),
    'поле «Сервер» — на всю ширину, подпись переносится: ' + srvField.textContent);
  click(d.getElementById('scDoneBtn'), 'Готово');
  click(d.getElementById('sipClientAdd'), 'второй SIP-клиент');
  change(d.getElementById('scServerPick'), 'sip1.axxonnet.test');
  type(d.getElementById('scName'), 'Zoiper sip1');
  click(d.getElementById('scOk'), 'выдать');
  click(d.getElementById('scDoneBtn'), 'Готово');
  console.log('— шаг 12, неудобство 4: строка SIP-клиента в карточке человека — с сервером, не обрезана —');
  const scRow = rowIn('pdevices', 'Zoiper CityBay');
  assert(!!scRow && scRow.querySelector('.sub').classList.contains('wrap') && scRow.querySelector('.sub').textContent.includes('сервер sip2.axxonnet.test') &&
    /\.list-item \.sub\.wrap \{ white-space: normal; overflow: visible; \}/.test(css), 'строка SIP-клиента: ' + scRow.querySelector('.sub').textContent);
  scopeTo('CityBay (Сити Бэй)');
  click(d.getElementById('opsServerBtn'), 'Сменить сервер…');
  assert(line('svSipMove').includes('«Zoiper CityBay» — Иванов Сергей') && line('svSipMove').includes('в клиенте нужно указать новый сервер') &&
    !line('svPlan').includes('Zoiper sip1'), 'окно смены сервера: SIP-клиент на sip2 переедет, клиент на sip1 не считается: ' + line('svSipMove'));
  change(d.getElementById('svTarget'), 'sip1.axxonnet.test');
  type(d.getElementById('svConfirm'), 'CityBay (Сити Бэй)');
  click(d.getElementById('svOk'), 'перенести');
  assert(lastToast().textContent.includes('SIP-клиенты (1): смените в них сервер на sip1.axxonnet.test'), 'тост: клиент перенастроить: ' + lastToast().textContent);
  peopleTab();
  openPerson('Иванов Сергей');
  click(rowIn('pdevices', 'Zoiper CityBay'), 'карточка клиента');
  assert(line('deviceServer') === 'sip1.axxonnet.test', 'клиент переехал вместе с объектом: ' + line('deviceServer'));
  scopeTo('Отрадное');
  click(d.getElementById('opsServerBtn'), 'Сменить сервер «Отрадного»…');
  assert(line('svSipStay').includes('«Zoiper sip1»') && line('svSipStay').includes('там же объект') && !line('svSipMove').includes('Zoiper sip1'),
    'клиент, которому на sip1 служат и другие объекты Иванова, остаётся — окно это говорит: ' + line('svSipStay'));
  cancelModal();

  console.log('— шаг 12, Н-3, неудобства 8 и 9: мастер — DTMF-код проверяется, подсказки короче —');
  addrTab();
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  type(d.getElementById('wz-hp-num'), '12');
  pickObj('wz', '');
  wzGo(); wzGo(); wzGo();
  assert(line('wzNonCodesHint').length < 200 && line('wzNonCodesHint').includes('По умолчанию без кода') &&
    d.getElementById('wzNonCodesWhy').title.includes('м/м 118 · код 118') && d.getElementById('wzNonCodesWhy').title.includes('в документах она не решена'),
    'подсказка про коды нежилых — две строки, подробности по наведению: ' + line('wzNonCodesHint'));
  wzGo();
  const dtmfLabel = d.querySelector('label[for="wzDtmf"]').textContent;
  assert(dtmfLabel === 'DTMF-код открытия в звонке (по модели: 1# — демо, параметры не проверены)' && !/DTMF|1#/.test(line('wzDtmfNote')),
    'DTMF-код назван один раз — в подписи с пометкой «демо, параметры не проверены»: ' + dtmfLabel + ' / ' + line('wzDtmfNote'));
  type(d.getElementById('wzDtmf'), 'ab c');
  wzGo();
  assert(line('wzStepTitle').startsWith('Шаг 5') && d.getElementById('wzDtmfErr').classList.contains('visible') &&
    line('wzDtmfErr') === 'DTMF-код — цифры, * и #, до 8 знаков' && d.getElementById('wzDtmf').classList.contains('invalid') &&
    !d.getElementById('wzErr').classList.contains('visible'), 'неверный DTMF-код — ошибка у поля, дальше не пускает: ' + line('wzDtmfErr'));
  type(d.getElementById('wzDtmf'), '123456789');
  wzGo();
  assert(line('wzStepTitle').startsWith('Шаг 5'), 'длиннее 8 знаков — тоже нельзя (maxlength обойдён)');
  type(d.getElementById('wzDtmf'), '*12#');
  wzGo();
  assert(line('wzStepTitle').startsWith('Шаг 6') && line('wzPanels').includes('*12#'), 'правильный код — предпросмотр: ' + line('wzPanels'));
  cancelModal();

  console.log('— шаг 12, Н-5, Н-7 и неудобство 10: «Новый объект» — объекты города первыми, сервер честно —');
  change(scopeSelect, 'list');
  click(d.getElementById('newObjectBtn'), 'Новый объект');
  change(d.getElementById('wzParent'), optionOf('wzParent', t => t.endsWith('Юрловский проезд')).value);
  const more = d.getElementById('wzObjectMore');
  const shown = objRadios('wz').filter(r => !r.closest('details')).map(r => r.closest('label').textContent);
  const hidden = objRadios('wz').filter(r => r.closest('details'));
  assert(!!more && !more.open && new RegExp('^ещё ' + hidden.length + ' объект(а|ов)? в стране$').test(more.querySelector('summary').textContent) &&
    hidden.length > 0 && shown.some(t => t.includes('«Отрадное»')) && /\.object-more > summary/.test(css),
    'объекты улицы и города — сразу, остальные свёрнуты: ' + more.querySelector('summary').textContent + ' · видны: ' + shown.length);
  pickObj('wz', '');
  assert(objRadios('wz')[0].closest('label').textContent.includes('сервер по умолчанию установки: sip1.axxonnet.test') && !d.getElementById('wzServerWarn'),
    'в России сервер по умолчанию есть среди серверов страны — без оговорки');
  click(d.getElementById('wzObjectSuggestBtn'), 'Добавить в «Отрадное»');
  change(d.getElementById('wzParent'), optionOf('wzParent', t => t.includes('Baker Street')).value);
  assert(line('wzObjectSuggest').includes('Выбор «Отрадное» сброшен') && !d.getElementById('wzObjectSuggestBtn'),
    'после сброса выбора кнопки «Добавить в …» под переключателями нет');
  assert(!d.getElementById('wzServerWarn'), 'пока «Новый объект» не выбран — оговорки о сервере нет');
  pickObj('wz', '');
  const ukNew = objRadios('wz').find(r => r.value === '').closest('label').textContent;
  assert(ukNew.includes('сервер по умолчанию установки: sip1.axxonnet.test') && line('wzServerWarn').includes('Объекты страны «United Kingdom» — на sip-uk-1.axxoncloud.com') &&
    line('wzServerWarn').includes('по стране сервер не выбирается'), 'Великобритания: честно — сервер установки, а объекты страны на sip-uk-1: ' + line('wzServerWarn'));
  assert(html.includes('по стране\n    // он не выбирается (шаг 12, Н-7)'), 'комментарий к houseObjectError больше не обещает сервер страны');
  cancelModal();

  console.log('— шаг 12, неудобство 1: «Заменить панель» — ошибка один раз, у полей —');
  openPanel('Дверь: Подъезд 1', 'Отрадное');
  click(d.getElementById('replacePanelBtn'), 'Заменить панель…');
  assert(!d.getElementById('rApiWarn') && !modalText().includes('Без логина и пароля облако'), 'жёлтой плашки с той же фразой нет');
  click(d.getElementById('rOk'), 'заменить');
  assert(modalVisible() && d.getElementById('rApiErr').classList.contains('visible') && line('rApiErr').includes('Без логина и пароля облако не запишет') &&
    !d.getElementById('rErr').classList.contains('visible') && d.getElementById('rLogin').classList.contains('invalid'),
    'ошибка — сразу под логином и паролем, внизу не повторяется');
  type(d.getElementById('rLogin'), 'admin');
  type(d.getElementById('rPassword'), 'x');
  assert(!d.getElementById('rApiErr').classList.contains('visible'), 'заполнили — ошибка ушла');
  cancelModal();

  console.log('— шаг 12, неудобство 6: «Перевыпустить пароль» — в строке пароля, пояснение под строкой —');
  const regen = action('regen-password');
  assert(!!regen && regen.closest('.form-secret') === d.getElementById('sipPassword').closest('.form-secret'), 'кнопка — в строке пароля SIP-учётки');
  click(regen, 'перевыпуск');
  confirmOk();
  assert(!!d.getElementById('pwdPrevLine') && !d.getElementById('pwdPrevLine').querySelector('.readout-sub') &&
    line('pwdPrevLineNote').startsWith('Сервер принимает старый пароль, пока новый не записан'),
    'у «Прежний пароль» пояснение отдельной строкой под полем: ' + line('pwdPrevLineNote'));

  console.log('— шаг 12, неудобства 2 и 5: отступы — флажок после списка, кнопки в конце раздела —');
  assert(/\.detail-section > \.settings-actions:last-child \{ margin-bottom: 14px; \}/.test(css), 'кнопки в конце раздела — отступ до следующего заголовка');
  const repl = d.getElementById('replacePanelBtn').closest('.settings-actions');
  assert(repl.parentElement.classList.contains('detail-section') && repl === repl.parentElement.lastElementChild, '«Заменить панель…» — последним в разделе, правило к нему применяется');
  peopleTab();
  openPerson('Иванов Сергей');
  ['sipClientAdd', 'personKeyAdd'].forEach(id => {
    const row = d.getElementById(id).closest('.settings-actions');
    assert(row.parentElement.classList.contains('detail-section') && row === row.parentElement.lastElementChild, id + ' — последним в разделе');
  });
  click(d.getElementById('personDelete'), 'удалить человека');
  const chk = d.getElementById('blockMemberKeys').closest('.modal-check');
  assert(chk.previousElementSibling.classList.contains('modal-field') && d.getElementById('unmemberKeys').classList.contains('key-list'),
    'окно удаления: флажок идёт после списка ключей — правило отступа применяется');
  cancelModal();
  change(scopeSelect, '');
}

// ===== Шаг 13: исправления по проверке 40/18 =====
// STEP13_ONLY=1 — только эти проверки
async function step13Checks() {
  const scopeSelect = d.getElementById('scopeSelect');
  const reset = () => { service('service-reset'); click(d.getElementById('resetOk'), 'resetOk'); };
  const scopeTo = (name) => change(scopeSelect, Array.from(scopeSelect.options).find(o => o.textContent.endsWith(name)).value);
  const accessTab = () => click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  const addrTab = () => click(d.querySelector('.tree-tab[data-tab="addr"]'), 'вкладка «Адреса»');
  const accessRows = () => Array.from(d.querySelectorAll('#treeContainer .tree-access')).filter(li => !li.classList.contains('hidden'));
  const accessRow = (text) => accessRows().find(li => li.textContent.includes(text)) || null;
  const openAccessRow = (text) => { const li = accessRow(text); if (!li) { fail('нет строки «' + text + '»'); return; } click(li.querySelector('.node-content'), text); };
  const filterTo = (mode) => click(d.querySelector('[data-access-filter="' + mode + '"]'), 'фильтр ' + mode);
  const splitHouse = (name) => click(Array.from(d.querySelectorAll('#objOps [data-action="split-house"]')).find(x => x.textContent.includes(name)), 'вынести ' + name);
  const later = () => { const l = d.getElementById('writeLater'); if (l) click(l, 'Позже'); };
  const writeNow = async () => { const b = d.getElementById('writeNowBtn'); if (!b) { fail('нет кнопки «Записать … сейчас»'); return; } click(b, 'записать'); await sleep(1600); };
  const css = Array.from(d.querySelectorAll('style')).map(x => x.textContent).join('\n');
  const stale = () => { accessTab(); filterTo('stale'); return accessRows(); };
  const keysTable = () => { accessTab(); filterTo('all'); click(d.querySelector('#treeContainer .tree-view-row[data-view="keys"]'), 'таблица ключей'); };
  const tileVal = (mode) => { const t = d.querySelector('#cardStats [data-tile-filter="' + mode + '"] .value'); return t ? Number(t.textContent) : -1; };
  // Вынос 7Б «Отрадного»: окно записи — по ответу
  const split7B = async (answer) => {
    addrTab();
    scopeTo('Отрадное');
    splitHouse('7Б');
    click(d.getElementById('mOk'), 'вынести');
    if (answer === 'write') await writeNow(); else later();
  };
  const merge7B = () => {
    addrTab();
    scopeTo('Отрадное');
    click(action('merge'), 'объединить');
    pickOption('mTarget', t => t.startsWith('Юрловский проезд, дом 7Б'));
    click(d.getElementById('mOk'), 'объединить');
  };
  const allKeysCount = () => { change(scopeSelect, ''); accessTab(); const m = status().match(/(\d+) ключ\S*·(\d+) код/); return m ? Number(m[1]) + Number(m[2]) : NaN; };
  reset();
  service('role-cloud');

  console.log('— шаг 13, Н-1 и Н-6в: вынос → блокировка копии → слияние без записи — запись копии переходит к исходному —');
  await split7B('write');
  scopeTo('Юрловский проезд, дом 7Б');
  accessTab();
  filterTo('all');
  openAccessRow('уборка');
  click(d.getElementById('keyBlockToggle'), 'заблокировать копию уборки');
  assert(line('confirmText').includes('исходный ключ — ещё в 7 панелях (всего в 10 панелях)') && !line('confirmText').includes('копии — ещё'),
    'окно блокировки копии: панели исходного названы исходным, а не копиями: ' + line('confirmText'));
  const linkedLabel = d.getElementById('linkedKeys').closest('.modal-field').querySelector('label').textContent;
  assert(linkedLabel === 'Исходный ключ — с него сделана эта копия' && line('linkedKeys').includes('· исходный ·') && modalText().includes('Этот ключ — копия'),
    'список связанных у копии — «Исходный ключ», пункт помечен «исходный»: ' + linkedLabel);
  confirmOk();
  later();
  scopeTo('Отрадное');
  accessTab();
  openAccessRow('уборка');
  click(d.getElementById('stillWrite'), 'записать панели «Отрадного»');
  await sleep(1600);
  merge7B();
  assert(modalVisible() && line('writeOffer').includes('в панелях ещё записаны ключи, которых там быть не должно') && !!d.getElementById('writeOfferDanger') &&
    line('writeOfferDanger').includes('«Код — уборка» ещё записан в 3 панелях ниже') && line('writeNowBtn') === 'Записать в 3 панели сейчас',
    'после слияния — окно записи: запись копии стала записью заблокированного исходного: ' + line('writeOfferDanger'));
  later();
  scopeTo('Отрадное');
  const st1 = stale();
  assert(st1.length === 1 && st1[0].textContent.includes('уборка') && st1[0].textContent.includes('ещё в 3 панелях') && !st1.some(li => li.classList.contains('ghost')),
    '«Ждут удаления из панелей»: «Код — уборка» ещё в 3 панелях дома, «ничьих» записей нет: ' + st1.map(li => li.textContent).join(' | '));
  openAccessRow('уборка');
  assert(statValue('Ждёт записи — удалить из панелей') === 'Ещё в 3 панелях из 10' && listNames('kpanels').filter(n => n.includes('7Б')).length > 0,
    'карточка исходного: «Ещё в 3 панелях из 10», панели дома в списке: ' + statValue('Ждёт записи — удалить из панелей'));
  keysTable();
  assert(tileVal('stale') === 1, 'плитка «Ждут удаления из панелей» таблицы ключей — 1: ' + tileVal('stale'));
  openPanel('Дверь: Подъезд 1 (7Б)', 'Отрадное');
  assert(line('offlineKeys').includes('ещё не удалены: 1'), 'панель дома: «ещё не удалены: 1»: ' + line('offlineKeys'));
  click(d.getElementById('offlineKeysLink'), 'Ключи и коды панели');
  filterTo('stale');
  assert(accessRows().length === 1 && accessRows()[0].textContent.includes('уборка'), '«Ключи и коды панели» → «Ждут удаления»: та же одна запись');
  filterTo('all');
  openAccessRow('уборка');
  click(d.getElementById('stillWrite'), 'записать');
  await sleep(1600);
  assert(stale().length === 0, 'записали — «Ждут удаления» пусто');
  openPanel('Дверь: Подъезд 1 (7Б)', 'Отрадное');
  assert(!line('offlineKeys').includes('ещё не удалены'), 'панель дома: удалять больше нечего');

  console.log('— шаг 13, Н-1: удаление ключа без блокировки — запись удалённого ключа ждёт удаления —');
  reset();
  service('role-cloud');
  scopeTo('Отрадное');
  openPanel('Дверь: Подъезд 1', 'Отрадное');
  const before = Number((line('offlineKeys').match(/ещё не удалены: (\d+)/) || [0, 0])[1]);
  accessTab();
  filterTo('all');
  openAccessRow('Брелок, кв. 111');
  click(d.getElementById('keyDelete'), 'удалить ключ');
  confirmOk();
  assert(modalVisible() && line('writeOfferDanger').includes('Удалённый ключ «Брелок, кв. 111» ещё записан в 10 панелях ниже'),
    'удалили действующий ключ — красная плашка: запись ещё в 10 панелях: ' + line('writeOfferDanger'));
  later();
  const st2 = stale();
  const ghost = st2.find(li => li.classList.contains('ghost'));
  assert(!!ghost && ghost.textContent.includes('Удалённый ключ «Брелок, кв. 111»') && ghost.textContent.includes('удалён') && ghost.textContent.includes('ещё в 10 панелях'),
    '«Ждут удаления из панелей»: «Удалённый ключ «Брелок, кв. 111»» с меткой «удалён»: ' + (ghost ? ghost.textContent : '—'));
  const staleN = st2.length;
  keysTable();
  assert(tileVal('stale') === staleN && Array.from(d.querySelectorAll('#cardStats .stat-item')).some(x => x.textContent.includes('Ключей и кодов')),
    'плитка таблицы «Ждут удаления» совпадает со списком: ' + tileVal('stale') + ' = ' + staleN);
  assert(!!Array.from(d.querySelectorAll('#tblBody tr, #dataTable tbody tr')).find(tr => tr.textContent.includes('Удалённый ключ') && tr.querySelector('.row-check[disabled]')),
    'в таблице ключей — строка удалённого ключа, без отметки для массовых действий');
  openPanel('Дверь: Подъезд 1', 'Отрадное');
  assert(line('offlineKeys').includes('ещё не удалены: ' + (before + 1)), 'у панели «ещё не удалены» стало на 1 больше: ' + line('offlineKeys'));
  click(d.getElementById('offlineKeysLink'), 'Ключи и коды панели');
  assert(accessRows().some(li => li.classList.contains('ghost')), '«Ключи и коды панели»: запись удалённого ключа в списке');
  const g = accessRows().find(li => li.classList.contains('ghost'));
  click(g.querySelector('.node-content'), 'карточка записи');
  assert(cardType() === 'Запись удалённого ключа' && line('ghostBanner').includes('Ключ удалён, а метка ещё в 10 панелях') && listItems('kpanels') === 10 &&
    line('ghostWrite').includes('Записать 10 панелей сейчас'), 'карточка записи удалённого ключа: где ещё записан и кнопка записи: ' + line('ghostBanner'));
  click(d.getElementById('ghostWrite'), 'записать');
  await sleep(1600);
  assert(!stale().some(li => li.classList.contains('ghost')), 'записали панели — записи удалённого ключа больше нет');

  console.log('— шаг 13, Н-1: удаление человека без блокировки — ключи не теряются —');
  reset();
  service('role-cloud');
  peopleTab();
  openPerson('Иванов Сергей');
  click(d.getElementById('personDelete'), 'удалить человека');
  d.getElementById('blockMemberKeys').checked = false;
  confirmOk();
  assert(modalVisible() && !!d.getElementById('writeOfferDanger'), 'удалили человека, ключи не блокировали — окно записи с красной плашкой');
  later();
  const st3 = stale();
  assert(st3.some(li => li.textContent.includes('человек удалён') && li.textContent.includes('ещё в 10 панелях')) && !st3.some(li => li.classList.contains('ghost')),
    'ключ удалённого человека — в «Ждут удаления» как ключ («человек удалён»), записей без ключа нет');
  change(scopeSelect, '');

  console.log('— шаг 13, цикл: вынос → запись → слияние → запись → вынос — числа не задваиваются, «ничьего» не остаётся —');
  reset();
  service('role-cloud');
  const n0 = allKeysCount();
  await split7B('write');
  const n1 = allKeysCount();
  assert(stale().length === 0, 'после выноса и записи — «Ждут удаления» пусто');
  merge7B();
  if (d.getElementById('writeNowBtn')) await writeNow();
  const n2 = allKeysCount();
  assert(n2 === n0 && stale().length === 0, 'после слияния — ключей снова ' + n0 + ' (' + n2 + '), «Ждут удаления» пусто');
  await split7B('write');
  const n3 = allKeysCount();
  assert(n3 === n1 && stale().length === 0, 'второй вынос — столько же ключей, сколько после первого (' + n1 + ' = ' + n3 + '), удалять нечего');
  openPanel('Дверь: Подъезд 1 (7Б)', 'Юрловский проезд, дом 7Б');
  assert(!line('offlineKeys').includes('ещё не удалены') && !line('offlineKeys').includes('ждут записи'), 'панель дома: всё записано, лишнего нет: ' + line('offlineKeys'));

  console.log('— шаг 13, Н-2, Н-3, Н-4, Н-5, неудобство 7: вынос после блокировки, «Позже» —');
  reset();
  service('role-cloud');
  scopeTo('Отрадное');
  accessTab();
  openAccessRow('Брелок, кв. 111');
  click(d.getElementById('keyBlockToggle'), 'заблокировать');
  confirmOk();
  later();
  addrTab();
  scopeTo('Отрадное');
  splitHouse('7Б');
  click(d.getElementById('mOk'), 'вынести');
  // Шаг 16: окна пароля поста больше нет — окно записи открывается сразу
  assert(modalVisible() && line('modalTitle') === 'Нужно записать в панели' && !!d.getElementById('writeOfferDanger'),
    'после выноса — сразу окно записи панелей дома');
  // Н-3: плашка — про панели окна, остальное — строкой со ссылкой
  assert(line('writeOfferDanger').includes('ещё записаны в панелях ниже') && line('writeNowBtn') === 'Записать в 3 панели сейчас' &&
    line('writeOfferAway').includes('ещё записаны в 7 панелях других объектов') && !!d.getElementById('writeOfferStale'),
    'плашка — про 3 панели окна; ещё 7 панелей — отдельной строкой со ссылкой: ' + line('writeOfferAway'));
  // Н-5: объект назван по дому — адрес один раз
  const places = Array.from(d.querySelectorAll('#writeOfferList .wl-place')).map(x => x.textContent);
  assert(places.length === 3 && places.every(t => t === 'Юрловский проезд, дом 7Б'), 'место панели — без повтора адреса: ' + places.join(' | '));
  click(d.getElementById('writeOfferStale'), 'ссылка «Ждут удаления»');
  assert(!modalVisible() && d.querySelector('[data-access-filter="stale"]').classList.contains('active') && scopeSelect.value === '' &&
    accessRows().some(li => li.textContent.includes('Брелок, кв. 111')), 'ссылка открывает «Ждут удаления из панелей» по всем объектам');
  // Н-2: «Ключи и коды панели» нового объекта — и ключи старого, ждущие удаления
  scopeTo('Юрловский проезд, дом 7Б');
  openPanel('Дверь: Подъезд 1 (7Б)', 'Юрловский проезд, дом 7Б');
  const removingN = Number((line('offlineKeys').match(/ещё не удалены: (\d+)/) || [0, -1])[1]);
  click(d.getElementById('offlineKeysLink'), 'Ключи и коды панели');
  filterTo('stale');
  assert(removingN > 0 && accessRows().length === removingN && accessRows().some(li => li.textContent.includes('Брелок, кв. 111')) &&
    accessRows().every(li => li.textContent.includes('· Отрадное')),
    'при выбранном новом объекте «Ключи и коды панели» → «Ждут удаления» — столько же, сколько «ещё не удалены»: ' + accessRows().length + ' = ' + removingN);
  filterTo('all');
  // Неудобство 7: карточка действующего ключа, записанного и в панелях
  // вынесенного дома. Шаг 14 (Н-1 по 40/19): УК перенесён копией — в
  // панелях дома та же метка у копии, поэтому плитка не «лишние ждут
  // удаления» (так проверка 13-го шага закрепляла ложную тревогу), а
  // «Записан в панели» и спокойная строка про 3 панели дома; окно
  // блокировки по-прежнему называет все панели, где метка записана: 7 + 3
  scopeTo('Отрадное');
  accessTab();
  openAccessRow('УК');
  const ukTile = Array.from(d.querySelectorAll('#cardStats .stat-item')).find(x => x.querySelector('.label').textContent === 'Записан в панели');
  assert(!!ukTile && /^\d+ из \d+$/.test(ukTile.querySelector('.value').textContent) && line('replacedNote').includes('В 3 панелях объекта «Юрловский проезд, дом 7Б»'),
    'плитка ключа, перенесённого копией: «' + (ukTile ? ukTile.querySelector('.value').textContent : '—') + '», про панели дома — спокойная строка: ' + line('replacedNote'));
  const m = ukTile.querySelector('.value').textContent.match(/^(\d+) из (\d+)/);
  click(d.getElementById('keyBlockToggle'), 'заблокировать УК');
  assert(line('confirmText').includes('Сейчас он записан в ' + (Number(m[1]) + 3) + ' панелях'), 'окно блокировки — 7 + 3 панели дома: ' + line('confirmText'));
  cancelModal();
  change(scopeSelect, '');

  // Шаг 16: проверка «окно пароля поста закрыли Esc» удалена вместе с консьержем

  console.log('— шаг 13, Н-6а и Н-6б: мастер — кнопки «Добавить в …» без выбора нет, «Почему?» по нажатию —');
  change(scopeSelect, 'list');
  click(d.getElementById('newObjectBtn'), 'Новый объект');
  change(d.getElementById('wzParent'), Array.from(d.getElementById('wzParent').options).find(o => o.textContent.endsWith('Юрловский проезд')).value);
  assert(!!d.getElementById('wzObjectSuggest') && !d.getElementById('wzObjectSuggestBtn'), 'объект не выбран — подсказка есть, кнопки «Добавить в …» под переключателем нет');
  cancelModal();
  addrTab();
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  type(d.getElementById('wz-hp-num'), '13');
  pickObj('wz', '');
  wzGo(); wzGo(); wzGo();
  const why = d.getElementById('wzNonCodesWhy');
  const whyText = d.getElementById('wzNonCodesWhyText');
  assert(why.tagName === 'BUTTON' && why.getAttribute('aria-expanded') === 'false' && whyText.classList.contains('hidden') && why.title.includes('м/м 118'),
    '«Почему?» — кнопка (доступна с клавиатуры), текст пока скрыт, по наведению — title');
  click(why, 'Почему?');
  assert(!whyText.classList.contains('hidden') && why.getAttribute('aria-expanded') === 'true' && whyText.textContent.includes('в документах она не решена'),
    'по нажатию текст раскрыт под подсказкой: ' + whyText.textContent.slice(0, 60));
  click(why, 'Почему? ещё раз');
  assert(whyText.classList.contains('hidden'), 'повторное нажатие прячет текст');
  cancelModal();

  console.log('— шаг 13, неудобство 8: окно удаления дома — список шрифтом окна —');
  addrTab();
  menu(liByName('house', 'дом 7А'), 'delete-node');
  assert(modalVisible() && d.getElementById('delList').classList.contains('key-list') && /\.key-list \{ font-size: 13px; \}/.test(css),
    'пункты «Что удалится» — шрифтом пояснений окна (13 px)');
  cancelModal();
}

// ===== Шаг 14: исправления по проверке 40/19 =====
// STEP14_ONLY=1 — только эти проверки
async function step14Checks() {
  const scopeSelect = d.getElementById('scopeSelect');
  const reset = () => { service('service-reset'); click(d.getElementById('resetOk'), 'resetOk'); };
  const scopeTo = (name) => change(scopeSelect, Array.from(scopeSelect.options).find(o => o.textContent.endsWith(name)).value);
  const accessTab = () => click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  const addrTab = () => click(d.querySelector('.tree-tab[data-tab="addr"]'), 'вкладка «Адреса»');
  const accessRows = () => Array.from(d.querySelectorAll('#treeContainer .tree-access')).filter(li => !li.classList.contains('hidden'));
  const accessRow = (text) => accessRows().find(li => li.textContent.includes(text)) || null;
  const openAccessRow = (text) => { const li = accessRow(text); if (!li) { fail('нет строки «' + text + '»'); return; } click(li.querySelector('.node-content'), text); };
  const filterTo = (mode) => click(d.querySelector('[data-access-filter="' + mode + '"]'), 'фильтр ' + mode);
  const splitHouse = (name) => click(Array.from(d.querySelectorAll('#objOps [data-action="split-house"]')).find(x => x.textContent.includes(name)), 'вынести ' + name);
  const later = () => { const l = d.getElementById('writeLater'); if (l) click(l, 'Позже'); };
  const writeNow = async () => { const b = d.getElementById('writeNowBtn'); if (!b) { fail('нет кнопки «Записать … сейчас»'); return; } click(b, 'записать'); await sleep(1600); };
  const keysView = () => { accessTab(); };
  const stale = () => { keysView(); filterTo('stale'); return accessRows(); };
  const keysTable = () => { keysView(); filterTo('all'); click(d.querySelector('#treeContainer .tree-view-row[data-view="keys"]'), 'таблица ключей'); };
  const tileVal = (mode) => { const t = d.querySelector('#cardStats [data-tile-filter="' + mode + '"] .value'); return t ? Number(t.textContent) : -1; };
  const tableRows = () => Array.from(d.querySelectorAll('#tblBody tr')).filter(tr => !tr.id);
  const tableFilter = (mode) => click(d.querySelector('[data-tfilter="' + mode + '"]'), 'фильтр таблицы ' + mode);
  const removingOf = () => Number((line('offlineKeys').match(/ещё не удалены: (\d+)/) || [0, 0])[1]);
  const countIn = (text) => Number((text.match(/(\d+) ключ/) || [0, -1])[1]);
  // Вынос 7Б «Отрадного»: окно записи остаётся открытым — ответ даёт проверка
  const split7B = () => {
    addrTab();
    scopeTo('Отрадное');
    splitHouse('7Б');
    click(d.getElementById('mOk'), 'вынести');
  };
  const css = Array.from(d.querySelectorAll('style')).map(x => x.textContent).join('\n');
  reset();
  service('role-cloud');

  console.log('— шаг 14, Н-1: вынос с «Позже» — перенесённые копией не «ждут удаления»; окно, список, плитка и панели — одно число —');
  split7B();
  const winN = countIn(line('writeOfferDanger'));
  assert(winN === 2 && line('writeNowBtn') === 'Записать в 3 панели сейчас', 'окно записи после выноса: ' + winN + ' ключа или кода ждут удаления: ' + line('writeOfferDanger'));
  later();
  change(scopeSelect, '');
  const st1 = stale();
  assert(st1.length === winN && !st1.some(li => /уборка|«Код — УК»|>УК</.test(li.textContent) || li.querySelector('.node-text').firstChild.textContent === 'УК'),
    '«Ждут удаления из панелей» (все объекты) — столько же, сколько в окне (' + st1.length + ' = ' + winN + '), уборки и УК нет: ' + st1.map(li => li.querySelector('.node-text').firstChild.textContent).join(', '));
  scopeTo('Юрловский проезд, дом 7Б');
  keysTable();
  assert(tileVal('stale') === winN, 'плитка «Ждут удаления из панелей» нового объекта — то же число: ' + tileVal('stale'));
  let panelSum = 0;
  ['дом 7Б — входная группа', 'Дверь: Подъезд 1 (7Б)', 'Дверь: Подъезд 2 (7Б)'].forEach(name => {
    openPanel(name, 'Юрловский проезд, дом 7Б');
    const n = removingOf();
    click(d.getElementById('offlineKeysLink'), 'Ключи и коды панели');
    filterTo('stale');
    const rows = accessRows();
    assert(rows.length === n && !rows.some(li => li.querySelector('.node-text').firstChild.textContent === 'уборка'),
      'панель «' + name + '»: «ещё не удалены: ' + n + '» = строк «Ждут удаления» (' + rows.length + '), уборки нет');
    filterTo('all');
    panelSum = Math.max(panelSum, n);
  });
  assert(panelSum <= winN && panelSum > 0, 'у панелей дома не больше, чем в окне: ' + panelSum + ' ≤ ' + winN);
  // Карточка исходного: спокойная строка вместо красной плашки
  scopeTo('Отрадное');
  keysView();
  filterTo('all');
  openAccessRow('уборка');
  assert(!d.getElementById('stillBanner') && line('replacedNote').includes('В 3 панелях объекта «Юрловский проезд, дом 7Б» записана старая запись этого кода') &&
    line('replacedNote').includes('действует копия с той же меткой — удалять нечего') && statValue('Записан в панели') === '7 из 7',
    'карточка исходной уборки: нет «открывает дверь», спокойная строка про копию: ' + line('replacedNote'));
  const r7b = rowIn('kpanels', 'Подъезд 1 (7Б)');
  assert(!!r7b && r7b.textContent.includes('старая запись — при записи её заменит копия') && !r7b.textContent.includes('ждёт удаления'),
    'панель дома в карточке исходного: «старая запись — при записи её заменит копия»');
  assert(!accessRow('уборка').querySelector('.node-chip.off'), 'в списке у исходной уборки нет красной метки «ещё в N панелях»');

  console.log('— шаг 14, Н-1 обратное и п. 7: копию заблокировали без исходного — исходный ждёт удаления; текст окна — про исходный —');
  scopeTo('Юрловский проезд, дом 7Б');
  keysView();
  filterTo('all');
  openAccessRow('уборка');
  click(d.getElementById('keyBlockToggle'), 'заблокировать копию уборки');
  d.getElementById('blockLinked').checked = false;
  confirmOk();
  assert(line('writeOffer').includes('исходный ключ не заблокирован — в объекте «Отрадное» метка ещё действует') && !line('writeOffer').includes('связанные копии не заблокированы'),
    'окно после блокировки копии без флажка: незаблокирован исходный: ' + line('writeOffer'));
  assert(line('writeOfferDanger').includes('«Код — уборка» (исходный, объект «Отрадное») ещё записан в 3 панелях ниже'),
    'и красная плашка: старая запись исходного в панелях дома больше ничем не прикрыта: ' + line('writeOfferDanger'));
  later();
  change(scopeSelect, '');
  const st2 = stale().filter(li => li.querySelector('.node-text').firstChild.textContent === 'уборка');
  assert(st2.length === 1 && st2[0].textContent.includes('Отрадное') && st2[0].textContent.includes('ещё в 3 панелях'),
    '«Ждут удаления»: исходная уборка «Отрадного» — ещё в 3 панелях');
  scopeTo('Отрадное');
  keysView();
  filterTo('all');
  openAccessRow('уборка');
  assert(line('stillBanner').includes('Действует, но ещё в 3 панелях вне своей зоны') && !d.getElementById('replacedNote'),
    'карточка исходного: теперь «действует, но ещё в 3 панелях вне своей зоны»');

  console.log('— шаг 14, п. 8: объединение со стороны вынесенного дома — куда сливается и какие дома в итоге —');
  addrTab();
  scopeTo('Юрловский проезд, дом 7Б');
  click(action('merge'), 'объединить');
  pickOption('mTarget', t => t.startsWith('Отрадное'));
  // Шаг 15 (Н-4 по 40/20): вторая фраза — какая запись остаётся и как называется итог
  assert(line('mPreview').includes('К «Юрловский проезд, дом 7Б» (1 дом) добавляется «Отрадное» (+1 дом — Юрловский проезд, дом 7А).') &&
    line('mPreview').includes('Объединённый объект — 2 дома: Юрловский проезд, дом 7Б; Юрловский проезд, дом 7А. Название — «Отрадное»') && !line('mPreview').includes('Дома: +'),
    'предпросмотр: куда сливается и дома в итоге: ' + line('mPreview').slice(0, 200));
  cancelModal();

  console.log('— шаг 14, Н-3: таблица ключей нового объекта — плитки и фильтры на одной базе —');
  scopeTo('Юрловский проезд, дом 7Б');
  keysTable();
  const own = Number(d.querySelector('#cardStats .stat-item .value').textContent);
  const tiles = ['active', 'blocked', 'expired'].map(tileVal);
  assert(tiles.reduce((a, b) => a + b, 0) <= own, 'действуют + заблокированы + истекли не больше «Ключей и кодов» (' + tiles.join('+') + ' ≤ ' + own + ')');
  ['active', 'blocked', 'expired', 'stale'].forEach(mode => {
    tableFilter(mode);
    const rows = tableRows();
    const foreign = rows.filter(tr => tr.textContent.includes('объект «Отрадное»')).length;
    assert(rows.length === tileVal(mode) && (mode === 'stale' || foreign === 0),
      'фильтр «' + mode + '»: строк ' + rows.length + ' = плитке ' + tileVal(mode) + (mode === 'stale' ? '' : ', ключей «Отрадного» нет'));
  });
  tableFilter('stale');
  assert(tableRows().some(tr => tr.textContent.includes('объект «Отрадное»')), '«Ждут удаления»: у ключа другого объекта его объект — в «Где действует»');
  tableFilter('all');
  assert(d.querySelector('#cardStats .stat-item').title.includes('ключи других объектов и записи удалённых'),
    'подсказка первой плитки — что остальные строки таблицы не её ключи');
  change(scopeSelect, '');

  console.log('— шаг 14, Н-2: удаление последнего дома объекта — окно называет записи в панелях вынесенного дома, после — окно записи —');
  reset();
  service('role-cloud');
  split7B();
  later();
  addrTab();
  scopeTo('Отрадное');
  menu(liByName('house', 'дом 7А'), 'delete-node');
  assert(line('delKeysAway').includes('2 ключа или кода удаляемого объекта ещё записаны в 3 панелях объекта «Юрловский проезд, дом 7Б»') &&
    line('delKeysAway').includes('Сразу после удаления откроется окно записи этих панелей') &&
    line('delKeysAway').includes('Ещё 2 ключа или кода записаны в панелях других объектов, но там действует копия с той же меткой'),
    'окно удаления 7А: 2 ключа ещё в панелях 7Б, 2 прикрыты копией: ' + line('delKeysAway'));
  confirmDelete('дом 7А');
  await sleep(6800);
  assert(modalVisible() && line('modalTitle') === 'Нужно записать в панели' && line('writeOfferDanger').includes('2 ключа или кода ещё записаны в панелях ниже') &&
    line('writeNowBtn') === 'Записать в 3 панели сейчас' && line('writeOffer').includes('объект «Отрадное» закрыт'),
    'после удаления — окно записи панелей 7Б: ' + line('writeOfferDanger'));
  later();
  change(scopeSelect, '');
  const st3 = stale();
  assert(st3.length === 2 && st3.every(li => li.classList.contains('ghost')) && !st3.some(li => /уборка|УК/.test(li.querySelector('.node-text').firstChild.textContent)),
    '«Ждут удаления»: 2 записи удалённых ключей, удалённых уборки и УК (их держит копия) нет: ' + st3.map(li => li.querySelector('.node-text').firstChild.textContent).join(' | '));
  click(st3[0].querySelector('.node-content'), 'карточка записи');
  click(d.getElementById('ghostWrite'), 'записать');
  await sleep(1600);
  assert(stale().length === 0, 'записали панели 7Б — удалять нечего');

  console.log('— шаг 14, Н-4: род в плашке окна записи и метка «без ключа» —');
  reset();
  service('role-cloud');
  scopeTo('Отрадное');
  keysView();
  filterTo('all');
  openAccessRow('УК');
  click(d.getElementById('keyEdit'), 'изменить код УК');
  type(d.getElementById('kValue'), '774411');
  click(d.getElementById('kOk'), 'сохранить');
  assert(line('writeOfferDanger').includes('Прежнее значение кода «Код — УК» ещё записано в') && !line('writeOfferDanger').includes('значение кода «Код — УК» ещё записан '),
    'плашка: «Прежнее значение кода … ещё записано»: ' + line('writeOfferDanger'));
  later();
  const ed = stale().find(li => li.classList.contains('ghost'));
  assert(!!ed && ed.textContent.includes('прежнее значение'), 'строка записи прежнего значения — с меткой «прежнее значение»');
  change(scopeSelect, '');

  console.log('— шаг 14, Н-5: удаление панели — записанное остаётся в устройстве до сброса —');
  reset();
  service('role-cloud');
  scopeTo('Отрадное');
  keysView();
  filterTo('all');
  openAccessRow('Брелок, кв. 111');
  click(d.getElementById('keyDelete'), 'удалить ключ');
  confirmOk();
  later();
  openPanel('Дверь: Подъезд 1', 'Отрадное');
  const stalePanel = removingOf();
  addrTab();
  menu(liByName('panel', 'Дверь: Подъезд 1'), 'delete-node');
  assert(modalVisible() && line('delWritten').includes('В панели записаны') && line('delWritten').includes('из них ' + stalePanel + (stalePanel === 1 ? ' уже не должен' : ' уже не должны') + ' открывать дверь') &&
    line('delWritten').includes('останутся в памяти панели, пока её не сбросят') && line('delWritten').includes('облако эту панель больше не видит'),
    'окно удаления панели: записанное остаётся в устройстве до сброса: ' + line('delWritten'));
  cancelModal();
  change(scopeSelect, '');

  console.log('— шаг 14, п. 6: «Почему?» в мастере скрыто до нажатия —');
  assert(/\.hidden \{ display: none !important; \}/.test(css), 'общее правило: класс hidden прячет любой элемент');
  addrTab();
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  type(d.getElementById('wz-hp-num'), '13');
  pickObj('wz', '');
  wzGo(); wzGo(); wzGo();
  const why = d.getElementById('wzNonCodesWhy');
  const whyText = d.getElementById('wzNonCodesWhyText');
  assert(w.getComputedStyle(whyText).display === 'none' && why.tagName === 'BUTTON' && why.type === 'button' && !why.disabled && why.tabIndex === 0,
    'текст «Почему?» скрыт (display: none), кнопка доступна с клавиатуры');
  click(why, 'Почему?');
  assert(w.getComputedStyle(whyText).display !== 'none' && why.getAttribute('aria-expanded') === 'true', 'по нажатию текст виден');
  click(why, 'Почему? ещё раз');
  assert(w.getComputedStyle(whyText).display === 'none', 'повторное нажатие прячет текст');
  cancelModal();
  // Прочее, что прячется классом hidden, по-прежнему прячется
  assert(w.getComputedStyle(d.getElementById('detailEmpty')).display === 'none' || w.getComputedStyle(d.getElementById('detailCard')).display === 'none',
    'карточка и пустая карточка: одна из них скрыта, как раньше');
}

// ===== Шаг 15: низкие находки проверки 40/20 =====
// STEP15_ONLY=1 — только эти проверки
async function step15Checks() {
  const scopeSelect = d.getElementById('scopeSelect');
  const reset = () => { service('service-reset'); click(d.getElementById('resetOk'), 'resetOk'); };
  const scopeTo = (name) => change(scopeSelect, Array.from(scopeSelect.options).find(o => o.textContent.endsWith(name)).value);
  const accessTab = () => click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  const addrTab = () => click(d.querySelector('.tree-tab[data-tab="addr"]'), 'вкладка «Адреса»');
  const accessRows = () => Array.from(d.querySelectorAll('#treeContainer .tree-access')).filter(li => !li.classList.contains('hidden'));
  const rowsNamed = (name) => accessRows().filter(li => li.querySelector('.node-text').firstChild.textContent === name);
  const filterTo = (mode) => click(d.querySelector('[data-access-filter="' + mode + '"]'), 'фильтр ' + mode);
  const keysView = () => { accessTab(); filterTo('all'); };
  const openNamed = (name, test) => { const li = rowsNamed(name).find(x => !test || test(x)); if (!li) { fail('нет строки «' + name + '»'); return; } click(li.querySelector('.node-content'), name); };
  const later = () => { const l = d.getElementById('writeLater'); if (l) click(l, 'Позже'); };
  const splitHouse = (name) => click(Array.from(d.querySelectorAll('#objOps [data-action="split-house"]')).find(x => x.textContent.includes(name)), 'вынести ' + name);
  const keysTable = () => { keysView(); click(d.querySelector('#treeContainer .tree-view-row[data-view="keys"]'), 'таблица ключей'); };
  const tableRows = () => Array.from(d.querySelectorAll('#tblBody tr')).filter(tr => !tr.id);
  const tableFilter = (mode) => click(d.querySelector('[data-tfilter="' + mode + '"]'), 'фильтр таблицы ' + mode);
  const firstTile = () => d.querySelector('#cardStats .stat-item');
  const B7 = 'Юрловский проезд, дом 7Б';
  // Вынос 7Б «Отрадного» с ответом «Позже»
  const splitLater = () => {
    reset();
    service('role-cloud');
    addrTab();
    scopeTo('Отрадное');
    splitHouse('7Б');
    click(d.getElementById('mOk'), 'вынести');
    later();
  };
  const openCopy = () => { scopeTo(B7); keysView(); openNamed('уборка', li => !li.textContent.includes('Отрадное')); };
  const openOrig = () => { scopeTo('Отрадное'); keysView(); openNamed('уборка'); };
  const danger = () => line('writeOfferDanger');

  console.log('— шаг 15, Н-2: удаление копии — окно записи называет исходный, чью метку она прикрывала —');
  splitLater();
  openCopy();
  click(d.getElementById('keyDelete'), 'удалить копию уборки');
  confirmOk();
  assert(danger().includes('Пока панели не записаны, ключ открывает дверь') && danger().includes('«Код — уборка» (объект «Отрадное») ещё записан в 3 панелях ниже'),
    'красная плашка: исходный «Отрадного» снова ждёт удаления в 3 панелях: ' + danger());
  assert(line('writeNowBtn') === 'Записать в 3 панели сейчас', 'окно пишет эти 3 панели дома');
  later();

  console.log('— шаг 15, Н-2: смена кода копии — то же —');
  splitLater();
  openCopy();
  click(d.getElementById('keyEdit'), 'изменить код копии');
  type(d.getElementById('kValue'), '550055');
  click(d.getElementById('kOk'), 'сохранить');
  assert(danger().includes('«Код — уборка» (исходный, объект «Отрадное») ещё записан в 3 панелях ниже'),
    'плашка после смены кода копии: исходный ещё в 3 панелях: ' + danger());
  later();

  console.log('— шаг 15, Н-2: блокировка копии после удаления исходного — плашка и карточка копии —');
  splitLater();
  openOrig();
  click(d.getElementById('keyDelete'), 'удалить исходную уборку');
  confirmOk();
  later();
  openCopy();
  click(d.getElementById('keyBlockToggle'), 'заблокировать копию');
  confirmOk();
  assert(danger().includes('Удалённый код «Код — уборка» ещё записан в 3 панелях ниже'),
    'плашка: запись удалённого исходного, которую держала копия, — в 3 панелях: ' + danger());
  later();
  openCopy();
  assert(statValue('Ждёт записи — удалить из панелей') === 'Метка ещё в 3 панелях из 3' && statValue('В панелях его нет') === null,
    'карточка копии: «Метка ещё в 3 панелях из 3», не «В панелях его нет»');
  assert(line('labelStillBanner').includes('Та же метка ещё в 3 панелях') && line('labelStillBanner').includes('удалённый код «Код — уборка»') &&
    line('labelStillBanner').includes('пока эти панели не записаны, код открывает дверь'),
    'и красная строка — у кого записана метка: ' + line('labelStillBanner'));
  const pr = rowIn('kpanels', 'Подъезд 1 (7Б)');
  assert(!!pr && pr.textContent.includes('метка ждёт удаления — записана у удалённого') && line('accessWriteLine').includes('0 из 3'),
    'панель в карточке копии: «метка ждёт удаления»; «Записать во все панели» — 0 из 3');

  console.log('— шаг 15, Н-2 и п. 5: блокировка только копии — карточка копии и две строки «уборка» в списке —');
  splitLater();
  openCopy();
  click(d.getElementById('keyBlockToggle'), 'заблокировать копию');
  d.getElementById('blockLinked').checked = false;
  confirmOk();
  later();
  openCopy();
  assert(line('labelStillBanner').includes('там записан «Код — уборка» (исходный, объект «Отрадное»)') && statValue('В панелях его нет') === null,
    'карточка копии: метка записана у исходного — ' + line('labelStillBanner'));
  const two = rowsNamed('уборка');
  const roles = two.map(li => (li.querySelector('.node-role') || {}).textContent || '').sort();
  assert(two.length === 2 && roles.join(',') === 'исходный,копия' &&
    two.every(li => li.querySelector('.node-text').firstChild.nextSibling === li.querySelector('.node-role')),
    'в списке 7Б две «уборки» различимы в первой строке: ' + roles.join(' и '));
  // Ключ без связанных — без метки
  scopeTo('Отрадное');
  keysView();
  const plain = accessRows().filter(li => !/^(уборка|УК)$/.test(li.querySelector('.node-text').firstChild.textContent));
  assert(plain.length > 0 && plain.every(li => !li.querySelector('.node-role')), 'у ключей без копии метки «исходный/копия» нет (' + plain.length + ')');

  console.log('— шаг 15, Н-3 и п. 4: таблица ключей вынесенного дома — заголовок и плитка без противоречия; «выбранных панелей нет» —');
  splitLater();
  scopeTo(B7);
  keysTable();
  assert(firstTile().querySelector('.value').textContent === '3' && firstTile().querySelector('.label').textContent === 'Ключей и кодов объекта · ещё 2 в его панелях',
    'плитка: ' + firstTile().textContent.trim());
  assert(line('tblCount') === '(3 + 2 других в его панелях)' && tableRows().length === 5, 'заголовок списка: ' + line('tblCount'));
  tableFilter('active');
  assert(line('tblCount') === '(' + tableRows().length + ' из 3 + 2 других в его панелях)', 'с фильтром: ' + line('tblCount'));
  tableFilter('stale');
  const koz = tableRows().find(tr => tr.textContent.includes('Козлов'));
  assert(!!koz && koz.textContent.includes('выбранных панелей нет · объект «Отрадное»') && !/0 панелей/.test(koz.textContent),
    '«Где действует» у ключа без панелей в объекте: «выбранных панелей нет · объект «Отрадное»»');
  tableFilter('all');
  scopeTo('Отрадное');
  keysTable();
  assert(firstTile().querySelector('.label').textContent === 'Ключей и кодов' && /^\(\d+\)$/.test(line('tblCount')),
    'объект без чужих строк — как раньше: «Ключей и кодов», ' + line('tblCount'));
  change(scopeSelect, '');

  console.log('— шаг 15, Н-4: предпросмотр объединения со стороны вынесенного дома — что остаётся и как называется итог —');
  splitLater();
  addrTab();
  scopeTo(B7);
  click(action('merge'), 'объединить');
  pickOption('mTarget', t => t.startsWith('Отрадное'));
  const pv = line('mPreview');
  assert(pv.includes('Остаётся объект «Юрловский проезд, дом 7Б»: в него переходят дома, ключи и коды «Отрадное», а запись объекта «Отрадное» удаляется') &&
    pv.includes('Название — «Отрадное», как было у второго объекта (сменить можно в поле выше)') && !pv.includes('Отдельным объектом'),
    'предпросмотр по факту: ' + pv.slice(0, 260));
  const keepWas = d.getElementById('mKeep').value;
  type(d.getElementById('mName'), 'ЖК Отрадное');
  assert(line('mPreview').includes('Название — «ЖК Отрадное» (сменить можно в поле выше)') && d.getElementById('mKeep').value === keepWas,
    'название в предпросмотре меняется с полем, выбор договора не сбрасывается');
  cancelModal();
  change(scopeSelect, '');
}

// ===== Шаг 16: актуализация под план — консьерж удалён (А1, А2), ключи и
// коды скрыты флагом «Будущие функции» (А3), «При обрыве связи» (А4), «Что
// облако пишет в панель» (А5), подписи ролей (А7). Демо — после сброса.
// STEP16_ONLY=1 — только эти проверки
async function step16Checks() {
  const scopeSelect = d.getElementById('scopeSelect');
  const reset = () => { service('service-reset'); click(d.getElementById('resetOk'), 'resetOk'); };
  const scopeTo = (name) => change(scopeSelect, Array.from(scopeSelect.options).find(o => o.textContent.endsWith(name)).value);
  const addrTab = () => click(d.querySelector('.tree-tab[data-tab="addr"]'), 'вкладка «Адреса»');
  const accessTab = () => click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  const activeTab = () => (d.querySelector('.tree-tab.active') || { dataset: {} }).dataset.tab;
  const viewRow = (v) => click(d.querySelector('#treeContainer .tree-view-row[data-view="' + v + '"] > .node-content'), 'строка ' + v);
  const heads = () => Array.from(d.querySelectorAll('#dataTable th')).map(th => th.textContent.replace(/arrow_\w+/, '').trim());
  const splitHouse = (name) => click(Array.from(d.querySelectorAll('#objOps [data-action="split-house"]')).find(x => x.textContent.includes(name)), 'вынести ' + name);
  const writeNames = () => Array.from(d.querySelectorAll('#panelWrites .list-item .name')).map(x => x.textContent);
  const offline = () => { const el = d.querySelector('#offlineLine > div'); return el ? el.textContent : ''; };
  // След ключей, кодов и консьержа: слово «ключ» (не «включить», не «ключ:»
  // реестра адресов), «код доступа», RFID, консьерж
  const TRACE = /(^|[^а-яёА-ЯЁ])[Кк]люч(?!:)|[Кк]од[а-я]* доступа|RFID|[Кк]онсьерж/;
  const traceOf = (txt) => { const m = TRACE.exec(txt); return m ? '«…' + txt.slice(Math.max(0, m.index - 50), m.index + 70) + '…»' : ''; };
  const titles = (root) => Array.from(root.querySelectorAll('[title], [aria-label]')).map(el => (el.getAttribute('title') || '') + ' ' + (el.getAttribute('aria-label') || '')).join(' ');
  const screenText = () => ['detailCard', 'treeContainer', 'treeStatus', 'accessBar'].map(id => {
    const el = d.getElementById(id); return el ? el.textContent + ' ' + titles(el) : '';
  }).join(' ');
  const modalAll = () => d.getElementById('modalTitle').textContent + ' ' + d.getElementById('modalBody').textContent + ' ' + titles(d.getElementById('modalBody'));
  const noTrace = (what, txt) => { const t = traceOf(txt); assert(!t, what + ': ни следа ключей, кодов и консьержа' + (t ? ' — найдено ' + t : '')); };
  // Карточка панели без раздела «При обрыве связи» и пояснения под «Что облако
  // пишет в панель»: там по плану сказано, что ключи и коды заводит УК в панели
  const panelText = () => Array.from(d.querySelectorAll('#cardSections > .detail-section')).filter(s => s.id !== 'psOffline')
    .map(s => s.id === 'psWrites' ? d.getElementById('panelWrites').textContent : s.textContent + ' ' + titles(s)).join(' ') +
    ' ' + d.getElementById('cardStats').textContent + ' ' + d.getElementById('cardBreadcrumb').textContent;

  reset();
  service('role-cloud');
  setFuture(false);
  addrTab();

  console.log('— шаг 16, А3: флаг выключен — вкладки «Доступ» нет, скрытую не открыть —');
  assert(!futureOn() && d.querySelector('.tree-tab[data-tab="access"]').classList.contains('hidden'), 'вкладка «Доступ» скрыта');
  click(d.querySelector('.tree-tab[data-tab="access"]'), 'скрытая вкладка');
  assert(activeTab() === 'addr' && !d.getElementById('accessFilter'), 'клик по скрытой вкладке ничего не открывает');
  assert(!/ключ|Ключ/.test(d.getElementById('searchInput').placeholder + d.getElementById('detailEmpty').textContent), 'в подсказках поиска и пустой карточки ключей нет');

  console.log('— шаг 16, А3: карточки объекта, дома, помещения, жильца, устройства — без ключей —');
  scopeTo('Отрадное');
  assert(cardType() === 'Объект обслуживания' && !d.getElementById('objAccess') && !d.getElementById('objKeysLink'), 'в карточке объекта нет раздела «Доступ»');
  noTrace('карточка объекта', screenText());
  openByName('house', 'дом 7А');
  noTrace('карточка дома', screenText());
  openByName('premise', 'Квартира 111', inside('дом 7А'));
  assert(!d.getElementById('premiseKeysLink'), 'в карточке помещения нет «Ключей и кодов у жильцов»');
  noTrace('карточка помещения', screenText());
  peopleTab();
  openPerson('Иванов Сергей');
  assert(!d.querySelector('[data-list-body="pkeys"]') && !d.getElementById('personKeyAdd'), 'в карточке жильца нет раздела «Ключи и коды»');
  noTrace('карточка жильца', screenText());
  click(d.querySelector('[data-list-body="pdevices"] .list-item'), 'устройство Иванова');
  noTrace('карточка устройства', screenText());

  console.log('— шаг 16, А3: таблицы помещений, жильцов, объектов — без столбца ключей —');
  viewRow('residents');
  assert(heads().length > 0 && heads().indexOf('Ключей и кодов') === -1, 'жильцы: столбцы ' + heads().join(', '));
  noTrace('таблица жильцов', screenText());
  addrTab();
  viewRow('premises');
  assert(heads().length > 0 && heads().indexOf('Ключей и кодов') === -1, 'помещения: столбцы ' + heads().join(', '));
  noTrace('таблица помещений', screenText());
  change(scopeSelect, 'list');
  noTrace('таблица объектов', screenText());
  scopeTo('Отрадное');

  console.log('— шаг 16, А4 и А5: карточка панели — пишет только SIP, ключи и коды — в самой панели —');
  openPanel('Дверь: Подъезд 1 (7Б)');
  assert(writeNames().join(' | ') === 'SIP-учётка | Адрес сервера и порт | Транспорт | Домен = realm | Режим «набранный номер — на сервер» | DTMF-код открытия',
    '«Что облако пишет в панель» — SIP-учётка, сервер, транспорт, домен, режим набора, DTMF-код: ' + writeNames().join(' | '));
  assert(line('psWrites').includes('Ключи и коды доступа облако не пишет: на этапе 1 их заводит УК в самой панели'),
    'под списком — ключи и коды облако не пишет, их заводит УК в панели');
  assert(line('writeLine').startsWith('записано') && !line('writeLine').includes('ключ'),
    'ключ Козлова ждёт удаления только в учёте будущей функции — без флага панель «записано»: ' + line('writeLine'));
  assert(!d.getElementById('offlineKeys') && !d.getElementById('offlinePost') && !d.getElementById('offlineKeysLink'),
    '«При обрыве связи»: ни строки ключей облака, ни консьержа');
  assert(offline() === 'При обрыве связи дверь откроют ключи и коды из памяти панели, в кабинете панель станет «не на связи»' &&
    !d.getElementById('offlineLine').classList.contains('card-alert'), 'панель на связи — без тревоги: ' + offline());
  assert(line('psOffline').includes('Ключи и коды доступа заводит УК в самой панели, облако их не видит и не пишет') &&
    line('psOffline').includes('в кабинете — «панель не на связи»') && !/консьерж/i.test(line('psOffline')),
    'пояснение: ключи и коды заводит УК в панели, облако их не видит; в кабинете — «панель не на связи»');
  noTrace('карточка панели (кроме «При обрыве связи» и пояснения записи)', panelText());
  change(scopeSelect, '');
  openPanel('Калитка подземного въезда');
  assert(offline().startsWith('Панель не на связи с ') && offline().endsWith(': дверь открывают ключи и коды из памяти панели') &&
    d.getElementById('offlineLine').classList.contains('card-alert'), 'панель не на связи — красная строка по факту: ' + offline());
  openPanel('Дверь: Подъезд 1 (7Б)');
  click(d.getElementById('replacePanelBtn'), 'Заменить панель…');
  noTrace('окно замены панели', modalAll());
  cancelModal();

  console.log('— шаг 16, А3: окна выноса, объединения, удаления, смены сервера, выгрузки — без ключей —');
  scopeTo('Отрадное');
  click(d.getElementById('opsServerBtn'), 'Сменить сервер…');
  noTrace('окно смены сервера', modalAll());
  cancelModal();
  addrTab();
  menu(liByName('house', 'дом 7А'), 'delete-node');
  assert(!d.getElementById('delKeysBox') && !d.getElementById('delWritten'), 'окно удаления дома: блока ключей нет');
  noTrace('окно удаления дома', modalAll());
  cancelModal();
  openByName('premise', 'Квартира 111', inside('дом 7А'));
  click(rowIn('members', 'Новикова').querySelector('[data-people="member-delete"]'), 'удалить членство');
  assert(!d.getElementById('blockMemberKeys'), 'удаление членства: флажка блокировки ключей нет');
  noTrace('окно удаления членства', modalAll());
  cancelModal();
  peopleTab();
  openPerson('Иванов Сергей');
  click(d.getElementById('personDelete'), 'удалить человека');
  noTrace('окно удаления человека', modalAll());
  cancelModal();
  service('service-export');
  noTrace('выгрузка SIP-учёток', Array.from(d.querySelectorAll('#modalBody textarea')).map(t => t.value).join('\n') + modalAll());
  cancelModal();
  addrTab();
  scopeTo('Отрадное');
  splitHouse('7Б');
  assert(!d.getElementById('splitAccess'), 'окно выноса: блока «Доступ, который теряют панели дома» нет');
  noTrace('окно выноса дома', modalAll());
  click(d.getElementById('mOk'), 'вынести');
  assert(!modalVisible() && lastToast().textContent.startsWith('Дом вынесен в отдельный объект') && !traceOf(lastToast().textContent),
    'после выноса — только тост, окна записи ключей нет: ' + lastToast().textContent);
  scopeTo('Юрловский проезд, дом 7Б');
  click(action('merge'), 'объединить');
  pickOption('mTarget', t => t.startsWith('Отрадное'));
  noTrace('окно объединения', modalAll());
  cancelModal();

  console.log('— шаг 16, А3: включили флаг — ключи как раньше, учёт не менялся —');
  setFuture(true);
  assert(futureOn() && !d.querySelector('.tree-tab[data-tab="access"]').classList.contains('hidden'), 'вкладка «Доступ» видна');
  click(d.getElementById('demoBtn'), 'Демо');
  const item = d.querySelector('.node-dropdown.open [data-action="service-future-keys"]');
  assert(!!item && item.getAttribute('aria-checked') === 'true', 'в меню «Демо» пункт отмечен');
  click(d.getElementById('demoBtn'), 'Демо закрыть');
  accessTab();
  const keysN = () => { const m = status().match(/(\d+) ключ\S*·(\d+) код/); return m ? Number(m[1]) + Number(m[2]) : -1; };
  assert(keysN() === 3, 'вынос без флага перенёс ключи по умолчанию — у дома 7Б три своих ключа, как при выносе с флагом: ' + keysN());
  assert(line('accessFuture').endsWith('Позже, не этап 1: на этапе 1 ключи и коды УК заводит в самой панели'), 'над списком — плашка «Позже, не этап 1»: ' + line('accessFuture'));
  reset();
  accessTab();
  assert(keysN() === 18 && Array.from(d.querySelectorAll('#treeContainer .tree-access')).length === 18, 'после сброса — все 18 ключей и кодов демо');
  scopeTo('Отрадное');
  assert(line('objAccess').includes('9 ключей и кодов') && line('objAccess').includes('Позже, не этап 1'), 'в карточке объекта — «Доступ» с плашкой');
  openPanel('Дверь: Подъезд 1 (7Б)');
  assert(line('writeLine').includes('нужно записать: ключи и коды') && writeNames().indexOf('Ключи и коды доступа: 3 (из них 0 ждут записи)') === 6 &&
    line('offlineKeys').includes('ещё не удалены: 1') && line('psOffline').includes('Позже, не этап 1') && offline() === 'При обрыве связи: дверь откроют 3 ключа или кода',
    'карточка панели — как до шага 16, без консьержа: ' + offline());
  peopleTab();
  viewRow('residents');
  assert(heads().indexOf('Ключей и кодов') !== -1, 'в таблице жильцов столбец ключей вернулся');
  openPerson('Иванов Сергей');
  assert(listItems('pkeys') === 2 && !!d.getElementById('personKeyAdd') && line('psDelete').includes('Ключи и коды можно заблокировать'), 'в карточке жильца — ключи и коды');

  console.log('— шаг 16, А3: выключили флаг в карточке ключа — возврат в «Адреса» —');
  accessTab();
  click(d.querySelector('#treeContainer .tree-access .node-content'), 'первый ключ');
  assert(/RFID-ключ|Код доступа/.test(cardType()), 'открыта карточка ключа: ' + cardType());
  setFuture(false);
  assert(activeTab() === 'addr' && !/RFID-ключ|Код доступа/.test(cardType()) && lastToast().textContent.includes('Ключи и коды скрыты'),
    'флаг выключен — вкладка «Адреса», карточки ключа нет: ' + cardType());
  setFuture(true);

  console.log('— шаг 16, А1 и А2: консьержа нет нигде — и с ключами —');
  change(scopeSelect, 'list');
  assert(heads().indexOf('Консьерж') === -1, 'в таблице объектов нет столбца «Консьерж»: ' + heads().join(', '));
  scopeTo('Отрадное');
  assert(line('objAccounts').startsWith('257') && !/консьерж/i.test(screenText()), 'карточка объекта: 257 SIP-учёток — панели и устройства, консьержа нет');
  accessTab();
  assert(!d.querySelector('[data-access-view]') && !d.querySelector('#treeContainer [data-post]') && !/консьерж/i.test(screenText()),
    'вкладка «Доступ»: ни переключателя «Консьерж», ни постов');
  assert(line('addButton').includes('Выдать RFID-ключ или код доступа') || d.getElementById('addButton').title.includes('Выдать RFID-ключ'),
    '«Добавить» во вкладке — только выдать ключ или код');
  openPanel('Въезд на территорию', 'Отрадное');
  assert(!/консьерж/i.test(panelText() + line('psOffline') + line('psWrites')), 'карточка панели — без консьержа');
  addrTab();
  openByName('premise', 'Квартира 111', inside('дом 7А'));
  change(meta('callCode'), '0');
  assert(!fieldErr('callCode').includes('консьерж'), 'код вызова 0 не занят консьержем: ' + (fieldErr('callCode') || 'ошибки нет'));
  escField('callCode');
  scopeTo('Отрадное');
  splitHouse('7Б');
  assert(!/консьерж/i.test(modalAll()) && Array.from(d.querySelectorAll('#splitAccess .split-acc')).length === 5, 'окно выноса: пять ключей, поста нет');
  cancelModal();
  service('service-export');
  assert(!/консьерж/i.test(Array.from(d.querySelectorAll('#modalBody textarea')).map(t => t.value).join('\n') + modalAll()), 'выгрузка — без постов консьержа');
  cancelModal();

  console.log('— шаг 16, А7: подписи ролей —');
  click(d.getElementById('demoBtn'), 'Демо');
  const menuText = d.querySelector('.node-dropdown.open').textContent;
  assert(menuText.includes('интегратор работает в кабинете облака') && menuText.includes('УК и охрана — в программе видеосервера, после этапа 1') &&
    menuText.includes('Допущение: интегратор видит только свои объекты; в демо видны все объекты установки') && !/консьерж/i.test(menuText),
    'в «Смотреть как»: интегратор — в кабинете облака, УК и охрана — в программе видеосервера, допущение об изоляции');
  const integ = d.querySelector('.node-dropdown.open [data-action="role-integrator"]');
  assert(!!integ && integ.textContent.includes('кабинет облака') && integ.textContent.includes('видит только свои объекты — допущение'),
    'у роли интегратора — кабинет облака и допущение: ' + (integ ? integ.textContent : ''));
  click(d.getElementById('demoBtn'), 'Демо закрыть');
  change(scopeSelect, '');

  console.log('— шаг 16: миграция снимка v19 → v21: посты консьержа отбрасываются —');
  await migrationV19Check();
}

// Шаг 16: снимок v19 с постами консьержа и консьержем в записанном в
// панель. Посты при чтении отбрасываются, поле в записанном — тоже; панели
// не ждут записи из-за консьержа
async function migrationV19Check() {
  const first = await openSnapshot('sip-setup-none', {});
  if (!first) return;
  const v19 = JSON.parse(first.w2.localStorage.getItem('sip-setup-v21') || 'null');
  first.w2.close();
  if (!v19) { fail('демо не сохранилось по ключу sip-setup-v21 — снимок v19 не собрать'); return; }
  assert(!('concierges' in v19), 'в свежем демо v21 списка постов консьержа нет');
  let otr = v19.objects.find(o => o.name === 'Отрадное');
  v19.concierges = [{ id: 'cg-99998', objectId: otr.id, name: 'Пост охраны у въезда', sipNumber: '10813', password: 'x', host: '192.168.10.20',
    callCode: '0', button: false, scope: 'object', houseId: '', panelIds: [] }];
  const walk = (n) => { if (n.type === 'panel' && n.meta.written) { n.meta.written.concierge = '10813|192.168.10.20|0|'; if (n.meta.demo && typeof n.meta.demo.sip === 'object') n.meta.demo.sip.concierge = '10813|192.168.10.20|0|'; }
    (n.children || []).forEach(walk); };
  v19.root.concat(v19.objects).forEach(walk);
  const opened = await openSnapshot('sip-setup-v19', v19);
  if (!opened) return;
  const { w2, d2, mErrors } = opened;
  const c2 = (el) => el && el.dispatchEvent(new w2.MouseEvent('click', { bubbles: true }));
  assert(!mErrors.length, 'снимок v19 открылся без ошибок' + (mErrors.length ? ': ' + mErrors.join('; ') : ''));
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v21') || 'null');
  assert(!!saved && !('concierges' in saved) && JSON.stringify(saved).indexOf('concierge') === -1,
    'снимок v19 записан по ключу sip-setup-v21 — постов консьержа и поля concierge в записанном нет');
  c2(d2.querySelector('.tree-tab[data-tab="equip"]'));
  c2(d2.querySelector('#treeContainer .tree-view-row'));
  c2(d2.querySelector('.fleet-filter-btn[data-mode="write"]'));
  const names = Array.from(d2.querySelectorAll('#fleetBody tr .cell-name')).map(td => td.textContent.replace(/^doorbell/, '')).sort();
  assert(names.join(' | ') === 'Главный въезд (Сити Бэй) | Калитка подземного въезда | Тамбурная дверь 5-го этажа | дом 7Б — входная группа',
    'консьерж в записанном — не причина записи: требуют записи те же четыре панели (без ключей): ' + names.join(' | '));
  const cBody = d2.body.cloneNode(true);
  cBody.querySelectorAll('script, style').forEach(el => el.remove());
  const cTxt = cBody.textContent, cAt = cTxt.search(/консьерж/i);
  assert(cAt === -1, 'на странице консьержа нет: ' + (cAt === -1 ? '' : cTxt.slice(Math.max(0, cAt - 80), cAt + 40)));
  w2.close();
}

// ===== Шаг 17: купленные SIP-учётки, трубка или монитор, Hikvision, А8–А10 =====
// STEP17_ONLY=1 — только эти проверки. Смотрим этап 1: «Будущие функции» выключены
async function step17Checks() {
  const scopeSelect = d.getElementById('scopeSelect');
  const reset = () => { service('service-reset'); click(d.getElementById('resetOk'), 'resetOk'); };
  const scopeTo = (name) => change(scopeSelect, Array.from(scopeSelect.options).find(o => o.textContent.endsWith(name)).value);
  const addrTab = () => click(d.querySelector('.tree-tab[data-tab="addr"]'), 'вкладка «Адреса»');
  const viewRow = (v) => click(d.querySelector('#treeContainer .tree-view-row[data-view="' + v + '"] > .node-content') ||
    d.querySelector('#treeContainer .tree-view-row[data-view="' + v + '"]'), 'строка ' + v);
  const tblRows = () => Array.from(d.querySelectorAll('#tblBody tr'));
  const tblFilter = (mode) => click(d.querySelector('#cardSections [data-tfilter="' + mode + '"]'), 'фильтр ' + mode);
  const heads = () => Array.from(d.querySelectorAll('#dataTable th')).map(th => th.textContent.replace(/arrow_\w+/, '').trim());
  const panelCount = () => { change(scopeSelect, ''); openFleet(); return fleetRows(); };
  const openPremise = (obj, num) => {
    scopeTo(obj); addrTab(); viewRow('premises');
    type(d.getElementById('tblSearch'), '');
    const tr = tblRows().find(x => x.cells[0].textContent.replace(/^[a-z_]+/, '').trim() === 'Квартира ' + num);
    if (!tr) { fail('нет «Квартира ' + num + '» в «' + obj + '»'); return; }
    click(tr, 'Квартира ' + num);
  };
  const downloads = [];
  w.URL.createObjectURL = (blob) => { downloads.push({ blob: blob, name: '' }); return 'blob:test/' + downloads.length; };
  w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function() { if (downloads.length) downloads[downloads.length - 1].name = this.download; };
  const lastLines = async () => { const x = downloads[downloads.length - 1]; return x ? (await x.blob.text()).split('\r\n').filter(Boolean) : []; };

  reset();
  service('role-cloud');
  setFuture(false);
  addrTab();

  console.log('— шаг 17, А10: справочник — модели продаж и Hikvision —');
  openPanel('Въезд на территорию', 'Отрадное');
  click(d.querySelector('#psModel [data-set="models"]'), 'справочник моделей');
  const rows = Array.from(d.querySelectorAll('#settingsPanelModels .list-item'));
  const names = rows.map(r => r.querySelector('.name').textContent);
  assert(['BAS-IP AA-14FB', 'BAS-IP AA-12FB', 'BAS-IP AA-07FB', 'BAS-IP AV-09', 'Hikvision DS-K1T671M'].every(x => names.indexOf(x) !== -1) &&
    names.filter(x => x.startsWith('Beward DKS-15')).length === 2 && names.some(x => x.startsWith('Beward DKS-20')) && !names.some(x => x.includes('AV-03BD')),
    'модели продаж: BAS-IP AA-14, AA-12, AA-07, AV-09; Beward серий DKS-15 и DKS-20; AV-03BD нет: ' + names.join(', '));
  assert(line('settingsModels').includes('Beward, BAS-IP и Hikvision'), 'заголовок справочника — три производителя: ' + line('settingsModels'));
  const hik = rows.find(r => r.textContent.includes('DS-K1T671M'));
  assert(!!hik && hik.textContent.includes('rtsp://{host}:554/Streaming/Channels/101') && hik.textContent.includes('SIP — с прошивки V4.3x') &&
    hik.textContent.includes('веб-API ISAPI') && hik.textContent.includes('DTMF-код по умолчанию не известен') && hik.textContent.includes('по документации'),
    'Hikvision DS-K1T671M: RTSP по шаблону Hikvision, SIP с V4.3x, открытие ISAPI, DTMF не известен, «по документации»: ' + (hik ? hik.textContent : ''));
  assert(rows.filter(r => !r.textContent.includes('DS-K1T671M')).every(r => r.textContent.includes('демо')) &&
    line('settingsModelsNote').includes('демо, параметры не проверены') && line('settingsModelsNote').includes('по документации производителя, на устройстве не проверено'),
    'модели Beward и BAS-IP — «демо, параметры не проверены», Hikvision — «по документации производителя, на устройстве не проверено»');

  console.log('— шаг 17, А10: Hikvision в окне новой панели и в демо —');
  openFleet();
  click(d.getElementById('addButton'), 'новая панель');
  assert(optionTexts(d.getElementById('pVendor')).join(',') === 'Beward,BAS-IP,Hikvision', 'производители — три: ' + optionTexts(d.getElementById('pVendor')).join(', '));
  change(d.getElementById('pVendor'), 'Hikvision');
  assert(optionTexts(d.getElementById('pModel')).join(',') === 'DS-K1T671M' && d.getElementById('pDtmf').value === '' &&
    d.querySelector('label[for="pDtmf"]').textContent.includes('не известен') && line('pHikNote').includes('ISAPI') && line('pHikNote').includes('монтажник'),
    'Hikvision: модель DS-K1T671M, DTMF-код не известен, запись учётки — монтажник: ' + line('pHikNote'));
  cancelModal();
  type(d.getElementById('fleetSearch'), 'Hikvision');
  assert(fleetRows() === 1 && fleetNames()[0] === 'Дверь: Подъезд 2 (Молодёжная)', 'в демо панель Hikvision — у подъезда 2 в «Новых Химках»');
  type(d.getElementById('fleetSearch'), '');
  openPanel('Дверь: Подъезд 2 (Молодёжная)');
  assert(meta('vendor').value === 'Hikvision' && meta('modelId').value === 'hikvision-ds-k1t671m' &&
    line('rtspUrl') === 'rtsp://10.30.2.10:554/Streaming/Channels/101' && line('modelUnlocks').includes('ISAPI'),
    'карточка Hikvision: модель, поток rtsp://<адрес>:554/Streaming/Channels/101, открытие через ISAPI: ' + line('rtspUrl'));
  assert(line('modelDemoNote').includes('по документации производителя, на устройстве не проверено') && line('modelDemoNote').includes('V4.3x') &&
    line('hikWriteNote').includes('путь веб-API (ISAPI) для записи SIP-учётки') && line('dtmfUnknownNote').includes('не найден') &&
    meta('dtmfCode').value === '' && sections().includes('DTMF-код не задан'),
    'Hikvision: подпись «по документации», запись учётки — монтажник, DTMF-код не известен и не задан');
  openPanel('Въезд на территорию', 'Отрадное');
  assert(line('modelDemoNote').includes('демо, параметры не проверены') && line('modelDemoNote').includes('Beward, BAS-IP и Hikvision') && !d.getElementById('hikWriteNote'),
    'у Beward — «демо, параметры не проверены», без плашки Hikvision');
  const body = d.body.cloneNode(true);
  body.querySelectorAll('script, style').forEach(el => el.remove());
  assert(!/Beward и BAS-IP|BAS-IP и Beward/.test(body.textContent), 'на странице нигде «Beward и BAS-IP» без Hikvision');

  console.log('— шаг 17, А8: камера панели —');
  assert(line('camVmsNote').includes('Связь с камерой нужна, чтобы камера панели была в приложении жильца (этап 2)') &&
    line('camVmsNote').includes('задаёт интегратор') && !line('psCamera').includes('необязательна'),
    'камера: связь нужна для приложения жильца (этап 2), задаёт интегратор: ' + line('camVmsNote'));
  assert(line('camRelayNote').includes('Дверь вне звонка открывается через панель') && line('camRelayNote').includes('0006/08, вопрос 7') &&
    line('camRelayNote').includes('Реле камеры VMS — не основной путь'), 'реле: дверь вне звонка — через панель, реле камеры — не основной путь');

  console.log('— шаг 17, А6: купленные SIP-учётки в карточке объекта —');
  scopeTo('Отрадное');
  assert(meta('sipPaid').value === '300' && line('objPaid').includes('свободно 43') && line('objPaid').includes('занято 257 из 300') &&
    line('objPaidNote').includes('Допущение прототипа: число купленных SIP-учёток вписывает интегратор') &&
    line('objPaidNote').includes('считаются вместе') && line('objPaidNote').includes('Пусто — лимит не задан') && line('objPaidNote').includes('не решено'),
    '«Отрадное»: куплено 300, занято 257 из 300, свободно 43; подпись-допущение: ' + line('objPaid'));
  scopeTo('Раменки-парк');
  assert(line('objPaid').includes('почти исчерпан: свободно 2'), '«Раменки-парк»: лимит почти исчерпан: ' + line('objPaid'));
  scopeTo('Новые Химки');
  assert(meta('sipPaid').value === '' && meta('sipPaid').placeholder === 'пусто — лимит не задан' && line('objPaid').includes('лимит не задан'),
    '«Новые Химки»: поле пустое — лимит не задан');
  scopeTo('Ивановские дачи');
  assert(line('objPaid').includes('исчерпан') && line('objPaid').includes('занято 6 из 6'), '«Ивановские дачи»: занято 6 из 6, исчерпан');
  change(scopeSelect, 'list');
  const col = heads().indexOf('SIP-учёток');
  const ivRow = tblRows().find(tr => tr.cells[0].textContent.includes('Ивановские дачи'));
  const nhRow = tblRows().find(tr => tr.cells[0].textContent.includes('Новые Химки'));
  assert(col !== -1 && !!ivRow && ivRow.cells[col].textContent.includes('6 из 6') && !!ivRow.cells[col].querySelector('.pill.off') &&
    !!nhRow && /^\d+$/.test(nhRow.cells[col].textContent.trim()), 'таблица объектов: столбец «SIP-учёток» — «6 из 6» красной плашкой, без лимита — одно число');

  console.log('— шаг 17, А6: сверх купленного учётка не выдаётся —');
  const before = panelCount();
  scopeTo('Ивановские дачи');
  openFleet();
  click(d.getElementById('addButton'), 'новая панель');
  pickOption('pPlace', t => t.includes('Ивановские дачи'));
  assert(line('pPaid').includes('«Ивановские дачи»: занято 6 из 6') && line('pPaid').includes('новой панели учётки не хватит') &&
    d.getElementById('pPaid').classList.contains('modal-warn'), 'окно новой панели сразу говорит, что учёток нет: ' + line('pPaid'));
  click(d.getElementById('pOk'), 'создать');
  assert(modalVisible() && line('pErr').includes('занято 6 из 6, докупите учётки') && line('pErr').includes('Куплено SIP-учёток'),
    'окно новой панели: отказ «занято 6 из 6, докупите учётки»: ' + line('pErr'));
  cancelModal();
  assert(panelCount() === before, 'панель не создана');
  change(scopeSelect, '');
  addrTab();
  menu(liByName('addr', 'улица Центральная'), 'add-house-wizard');
  type(d.getElementById('wz-hp-num'), '2');
  pickObj('wz', (t) => t.includes('Ивановские дачи'));
  for (let i = 0; i < 4; i++) wzGo();
  assert(line('wzPaid').includes('Каждая панель занимает SIP-учётку объекта') && line('wzPaid').includes('занято 6 из 6'),
    'мастер, шаг «Панели»: сколько занято из купленного: ' + line('wzPaid'));
  wzGo();
  assert(modalVisible() && line('wzErr').includes('занято 6 из 6, докупите учётки') && line('wzErr').includes('нужно ещё'),
    'мастер «Новый дом»: панели не помещаются в купленное — отказ на шаге панелей: ' + line('wzErr'));
  cancelModal();
  peopleTab();
  openPerson('Орлова Мария');
  click(d.getElementById('sipClientAdd'), 'Добавить SIP-клиент');
  assert(line('scPaid').includes('«Ивановские дачи» — занято 6 из 6'), 'окно SIP-клиента показывает занятое: ' + line('scPaid'));
  type(d.getElementById('scName'), 'Zoiper');
  click(d.getElementById('scOk'), 'выдать');
  assert(modalVisible() && line('scErr').includes('занято 6 из 6, докупите учётки') && !d.getElementById('scPassword'),
    'SIP-клиент: учётка не выдана — «занято 6 из 6, докупите учётки»: ' + line('scErr'));
  cancelModal();
  addrTab();
  openPremise('Ивановские дачи', '1');
  click(d.getElementById('inviteBtn'), 'Пригласить');
  assert(line('iPaid').includes('занято 6 из 6'), 'окно приглашения показывает занятое: ' + line('iPaid'));
  type(d.getElementById('iEmail'), 'new.tenant@mail.ru');
  click(d.getElementById('iOk'), 'пригласить');
  assert(modalVisible() && line('iErr').includes('занято 6 из 6, докупите учётки'), 'приглашение: отказ — телефону нового жильца нужна учётка: ' + line('iErr'));
  cancelModal();
  // Человек из этого же объекта (уже занимает учётки) — во второе помещение можно
  click(d.getElementById('inviteBtn'), 'Пригласить');
  type(d.getElementById('iEmail'), 'orlova@mail.ru');
  click(d.getElementById('iOk'), 'пригласить своего');
  assert(!modalVisible() && lastToast().textContent.includes('Орлова'), 'жилец этого же объекта — во второе помещение без новой учётки: ' + lastToast().textContent);

  console.log('— шаг 17, А6: правка «Куплено SIP-учёток» —');
  scopeTo('Ивановские дачи');
  change(meta('sipPaid'), '5');
  assert(fieldErr('sipPaid').includes('купленных не может быть меньше'), 'меньше занятых — нельзя: ' + fieldErr('sipPaid'));
  escField('sipPaid');
  change(meta('sipPaid'), '2.5');
  assert(fieldErr('sipPaid').includes('целое число'), 'не число — ошибка: ' + fieldErr('sipPaid'));
  escField('sipPaid');
  change(meta('sipPaid'), '10');
  assert(meta('sipPaid').value === '10' && line('objPaid').includes('занято 6 из 10') && lastToast().textContent.includes('Куплено SIP-учёток: 10'),
    'докупили: 10, занято 6 из 10: ' + line('objPaid'));
  openFleet();
  click(d.getElementById('addButton'), 'новая панель');
  pickOption('pPlace', t => t.includes('Ивановские дачи'));
  click(d.getElementById('pOk'), 'создать');
  assert(!modalVisible() && panelCount() === before + 1, 'после докупки панель создаётся');
  scopeTo('Ивановские дачи');
  assert(line('objPaid').includes('занято 7 из 10'), 'занято 7 из 10 — новая панель заняла учётку: ' + line('objPaid'));
  change(meta('sipPaid'), '');
  assert(meta('sipPaid').value === '' && line('objPaid').includes('лимит не задан'), 'пустое поле — лимит не задан');

  console.log('— шаг 17, А6: вынос дома и объединение —');
  reset();
  scopeTo('Отрадное');
  click(Array.from(d.querySelectorAll('#objOps [data-action="split-house"]')).find(x => x.textContent.includes('7Б')), 'вынести 7Б');
  assert(line('splitPaid').includes('Купленные SIP-учётки (300) остаются у «Отрадное»') && line('splitPaid').includes('у нового объекта лимит не задан') &&
    line('splitPaid').includes('Допущение'), 'окно выноса: купленные остаются, у нового лимит не задан: ' + line('splitPaid'));
  click(d.getElementById('mOk'), 'вынести');
  if (d.getElementById('writeLater')) click(d.getElementById('writeLater'), 'Позже');
  scopeTo('Юрловский проезд, дом 7Б');
  assert(meta('sipPaid').value === '' && line('objPaid').includes('лимит не задан'), 'вынесенный дом — объект без лимита');
  scopeTo('Отрадное');
  assert(meta('sipPaid').value === '300' && /занято \d+ из 300/.test(line('objPaid')), '«Отрадное» сохранило 300: ' + line('objPaid'));
  reset();
  scopeTo('Отрадное');
  click(action('merge'), 'объединить');
  pickOption('mTarget', t => t.startsWith('Новые Химки'));
  assert(line('mPreview').includes('Купленные SIP-учётки — лимит не задан: у «Новые Химки» его нет'), 'с объектом без лимита — лимит не задан: ' + line('mPreview'));
  pickOption('mTarget', t => t.startsWith('Раменки-парк'));
  assert(line('mPreview').includes('складываются: 300 + 42 = 342') && line('mPreview').includes('допущение прототипа'),
    'купленные складываются: 300 + 42 = 342 — допущение: ' + line('mPreview'));
  cancelModal();
  // Объединяем по-настоящему объекты без совпадения кодов: «Ивановские дачи» (6) и «Новые Химки» (30)
  scopeTo('Новые Химки');
  change(meta('sipPaid'), '30');
  scopeTo('Ивановские дачи');
  click(action('merge'), 'объединить');
  pickOption('mTarget', t => t.startsWith('Новые Химки'));
  assert(line('mPreview').includes('складываются: 6 + 30 = 36'), 'превью: 6 + 30 = 36');
  const keep = d.getElementById('mKeep');
  if (!keep.value) change(keep, Array.from(keep.options).find(o => o.textContent.includes('Ивановские дачи')).value);
  type(d.getElementById('mName'), 'Ивановские дачи и Химки');
  click(d.getElementById('mOk'), 'объединить');
  assert(!modalVisible(), 'объединение прошло' + (modalVisible() ? ': ' + line('mErr') : ''));
  scopeTo('Ивановские дачи и Химки');
  assert(meta('sipPaid').value === '36' && line('objPaid').includes('из 36'), 'после объединения куплено 36: ' + line('objPaid'));

  console.log('— шаг 17: квартира с трубкой или монитором —');
  reset();
  openPremise('Новые Химки', '15');
  assert(meta('handset').value === 'yes' && line('handsetNote').includes('Панель вызывает это помещение по своей таблице') &&
    line('handsetNote').includes('заводит монтажник в самой панели') && line('handsetNote').includes('жильцы с членством здесь вызов с панели на телефоны не получают') &&
    line('handsetNote').includes('сначала монитор, затем телефоны') && line('handsetNote').includes('не проверено на панелях'),
    'карточка квартиры 15: трубка или монитор — по таблице панели, на телефоны не уходит, «сначала монитор» — монтажник: ' + line('handsetNote'));
  assert(d.getElementById('callLine').dataset.call === 'handset' && statValue('Устройств на вызов') === '0',
    'строка вызова — про таблицу панели, устройств на вызов 0');
  assert(line('myPanelsNote') === 'Эти панели жилец увидит в приложении.' && line('handsetPanelsNote').includes('в трубку или монитор'),
    'А9: «Какие панели вызывают» — «Эти панели жилец увидит в приложении»; у трубки — куда уходит вызов');
  openPremise('Новые Химки', '9');
  assert(meta('handset').value === 'no' && !d.getElementById('handsetNote') && line('myPanelsNote') === 'Эти панели жилец увидит в приложении.',
    'обычная квартира — без плашки, подпись А9 есть');
  openPanel('Дверь: Подъезд 2 (Молодёжная)');
  const hs = Array.from(d.querySelectorAll('#panelHandsets li')).map(li => li.textContent);
  assert(line('psHandsets').includes('Квартиры с трубкой или монитором в зоне панели') && line('handsetsLead').includes('Заведите их в таблицу панели') &&
    hs.length === 2 && hs[0].includes('Квартира 15') && hs[0].includes('код вызова 15') && hs[1].includes('Квартира 16'),
    'карточка панели: квартиры 15 и 16 с кодами — «заведите их в таблицу панели»: ' + hs.join(' | '));
  assert(line('handsetsNote').includes('облако её не пишет и не читает') && line('handsetsNote').includes('если панель умеет переадресацию — по инструкции монтажника') &&
    line('handsetsNote').includes('не проверено на панелях'), 'подпись: облако таблицу не пишет, «сначала монитор» — порядок настройки панели');
  assert(line('routesLine').startsWith('6 кодов') && line('routesLine').includes('без 2 помещений с трубкой или монитором'),
    'таблица маршрутов на сервере — 6 кодов, без двух квартир с трубкой: ' + line('routesLine'));
  assert(statValue('Кого вызывает') === '8', 'панель по-прежнему вызывает 8 помещений: 6 через облако, 2 — по своей таблице');
  openPanel('Дверь: Подъезд 1 (Молодёжная)');
  assert(line('handsetsLead').includes('Таких квартир в зоне нет'), 'у панели без таких квартир — так и сказано');
  openPremise('Новые Химки', '9');
  change(meta('handset'), 'yes');
  assert(line('handsetNote').includes('по своей таблице') && lastToast().textContent.includes('Заведите помещение в таблицу панели'),
    'признак включается в карточке: ' + lastToast().textContent);
  openPanel('Дверь: Подъезд 2 (Молодёжная)');
  assert(line('routesLine').startsWith('5 кодов') && d.querySelectorAll('#panelHandsets li').length === 3, 'квартира 9 ушла из таблицы маршрутов в таблицу панели');
  openPremise('Новые Химки', '9');
  change(meta('handset'), 'no');
  assert(!d.getElementById('handsetNote') && d.getElementById('callLine').dataset.call !== 'handset', 'признак снимается');

  console.log('— шаг 17: трубка или монитор в таблице помещений и CSV —');
  scopeTo('Новые Химки');
  addrTab();
  viewRow('premises');
  type(d.getElementById('tblSearch'), '');
  assert(heads().indexOf('Трубка или монитор') !== -1, 'в таблице помещений — столбец «Трубка или монитор»');
  tblFilter('handset');
  assert(tblRows().length === 2 && tblRows().every(tr => tr.textContent.includes('есть')), 'фильтр «С трубкой или монитором» — две квартиры');
  click(d.querySelector('#cardSections [data-tbl-io="export"][data-tbl="premises"]'), 'экспорт');
  let lines = await lastLines();
  assert(lines[0] === 'дом;подъезд;этаж;номер;тип;код;трубка или монитор' && lines.length === 3 && lines.slice(1).every(l => l.endsWith(';да')),
    'экспорт: колонка «трубка или монитор», у квартир 15 и 16 — «да»: ' + lines.join(' / '));
  tblFilter('all');
  click(d.querySelector('#cardSections [data-tbl-io="import"][data-tbl="premises"]'), 'импорт');
  d.getElementById('impText').value = 'дом;подъезд;этаж;номер;тип;код;трубка или монитор\n' +
    'дом 3;Подъезд 1;1;1;Квартира;1;да\nдом 3;Подъезд 1;1;2;Квартира;2;может быть\nдом 3;Подъезд 1;1;3;Квартира;3;';
  click(d.getElementById('impCheck'), 'Проверить');
  const prev = line('impPreview');
  assert(prev.includes('трубка или монитор: нет → да') && prev.includes('трубка или монитор — «да», «нет» или пусто'),
    'импорт: «да» включает признак, непонятное значение — ошибка строки: ' + prev.slice(0, 300));
  click(d.getElementById('impOk'), 'импортировать');
  if (d.getElementById('impClose')) click(d.getElementById('impClose'), 'Готово');
  openPremise('Новые Химки', '1');
  assert(meta('handset').value === 'yes', 'после импорта у квартиры 1 — трубка или монитор');

  console.log('— шаг 17: миграция снимка v20 → v21 —');
  await migrationV20Check();
}

// Шаг 17: снимок v20 без купленных учёток и признака «трубка или монитор»,
// с панелью старой модели AV-03BD. В v21: лимит не задан, признака нет,
// панель — без модели, прежнее название в предупреждении карточки
async function migrationV20Check() {
  const first = await openSnapshot('sip-setup-none', {});
  if (!first) return;
  const v20 = JSON.parse(first.w2.localStorage.getItem('sip-setup-v21') || 'null');
  first.w2.close();
  if (!v20) { fail('демо не сохранилось по ключу sip-setup-v21 — снимок v20 не собрать'); return; }
  let oldPanel = null;
  const walk = (n) => {
    if (n.type === 'object') delete n.meta.sipPaid;
    if (n.type === 'premise') delete n.meta.handset;
    if (n.type === 'panel' && n.name === 'Главный въезд (Сити Бэй)') { n.meta.modelId = 'basip-av03bd'; oldPanel = n.id; }
    (n.children || []).forEach(walk);
  };
  v20.root.concat(v20.objects).forEach(walk);
  const opened = await openSnapshot('sip-setup-v20', v20);
  if (!opened) return;
  const { w2, d2, mErrors } = opened;
  assert(!mErrors.length, 'снимок v20 открылся без ошибок' + (mErrors.length ? ': ' + mErrors.join('; ') : ''));
  const saved = JSON.parse(w2.localStorage.getItem('sip-setup-v21') || 'null');
  const all = [];
  const walk2 = (n) => { all.push(n); (n.children || []).forEach(walk2); };
  (saved ? saved.root.concat(saved.objects) : []).forEach(walk2);
  const p = all.find(n => n.id === oldPanel);
  assert(!!saved && all.filter(n => n.type === 'object').every(n => n.meta.sipPaid === '') &&
    all.filter(n => n.type === 'premise').every(n => n.meta.handset === false),
    'снимок v20 записан по ключу sip-setup-v21: у объектов лимит не задан, у помещений признака трубки нет');
  assert(!!p && p.meta.modelId === '' && p.meta.legacy && p.meta.legacy.model === 'BAS-IP AV-03BD',
    'панель со старой моделью AV-03BD читается без модели, прежнее название сохранено: ' + JSON.stringify(p ? p.meta.legacy : null));
  w2.close();
}

// ===== Шаг 16: консьерж удалён, ключи и коды — будущая функция =====
const futureItem = () => {
  click(d.getElementById('demoBtn'), 'demoBtn');
  const item = d.querySelector('.node-dropdown.open [data-action="service-future-keys"]');
  return item;
};
const futureOn = () => !d.querySelector('.tree-tab[data-tab="access"]').classList.contains('hidden');
// Включить или выключить «Будущие функции: ключи и коды» в меню «Демо»
function setFuture(on) {
  if (futureOn() === on) return;
  const item = futureItem();
  if (!item) { fail('в меню «Демо» нет «Будущие функции»'); return; }
  click(item, 'будущие функции');
}

function futureDefaultChecks() {
  console.log('— шаг 16: по умолчанию ключи и коды скрыты —');
  const item = futureItem();
  assert(!!item && item.textContent.includes('Будущие функции: ключи и коды (не этап 1)') && item.getAttribute('aria-checked') === 'false' &&
    item.getAttribute('role') === 'menuitemcheckbox',
    'в меню «Демо» — «Будущие функции: ключи и коды (не этап 1)», выключено: ' + (item ? item.textContent : ''));
  click(d.getElementById('demoBtn'), 'закрыть меню');
  const tabs = Array.from(d.querySelectorAll('.tree-tab')).filter(b => !b.classList.contains('hidden')).map(b => b.textContent.trim().split(/\s+/).pop());
  assert(tabs.join(',') === 'Адреса,Оборудование,Жильцы', 'видны три вкладки, «Доступа» нет: ' + tabs.join(', '));
}

(async function main() {
  const t0 = Date.now();
  // Шаг 16: ключи и коды скрыты по умолчанию — проверка исходного вида,
  // затем старые проверки включают «Будущие функции: ключи и коды»
  futureDefaultChecks();
  if (process.env.STEP17_ONLY) {
    await step17Checks();
    console.log('\nвсего за', Date.now() - t0, 'ms');
    console.log('проверок:', okCount + failCount, '· прошли:', okCount, '· провалов:', failCount);
    errors.forEach(e => console.log(' - ' + e));
    process.exit(errors.length ? 1 : 0);
  }
  if (process.env.STEP16_ONLY) {
    await step16Checks();
    console.log('\nвсего за', Date.now() - t0, 'ms');
    console.log('проверок:', okCount + failCount, '· прошли:', okCount, '· провалов:', failCount);
    errors.forEach(e => console.log(' - ' + e));
    process.exit(errors.length ? 1 : 0);
  }
  setFuture(true);
  if (process.env.STEP15_ONLY) {
    await step15Checks();
    console.log('\nвсего за', Date.now() - t0, 'ms');
    console.log('проверок:', okCount + failCount, '· прошли:', okCount, '· провалов:', failCount);
    errors.forEach(e => console.log(' - ' + e));
    process.exit(errors.length ? 1 : 0);
  }
  if (process.env.STEP14_ONLY) {
    await step14Checks();
    console.log('\nвсего за', Date.now() - t0, 'ms');
    console.log('проверок:', okCount + failCount, '· прошли:', okCount, '· провалов:', failCount);
    errors.forEach(e => console.log(' - ' + e));
    process.exit(errors.length ? 1 : 0);
  }
  if (process.env.STEP13_ONLY) {
    await step13Checks();
    await migrationV18Check();
    console.log('\nвсего за', Date.now() - t0, 'ms');
    console.log('проверок:', okCount + failCount, '· прошли:', okCount, '· провалов:', failCount);
    errors.forEach(e => console.log(' - ' + e));
    process.exit(errors.length ? 1 : 0);
  }
  if (process.env.STEP12_ONLY) {
    await step12Checks();
    console.log('\nвсего за', Date.now() - t0, 'ms');
    console.log('проверок:', okCount + failCount, '· прошли:', okCount, '· провалов:', failCount);
    errors.forEach(e => console.log(' - ' + e));
    process.exit(errors.length ? 1 : 0);
  }
  if (process.env.STEP11_ONLY) {
    await step11Checks();
    await migrationV17Check();
    console.log('\nвсего за', Date.now() - t0, 'ms');
    console.log('проверок:', okCount + failCount, '· прошли:', okCount, '· провалов:', failCount);
    errors.forEach(e => console.log(' - ' + e));
    process.exit(errors.length ? 1 : 0);
  }
  if (process.env.STEP10_ONLY) {
    await step10Checks();
    console.log('\nвсего за', Date.now() - t0, 'ms');
    console.log('проверок:', okCount + failCount, '· прошли:', okCount, '· провалов:', failCount);
    errors.forEach(e => console.log(' - ' + e));
    process.exit(errors.length ? 1 : 0);
  }
  const search = d.getElementById('searchInput');
  const scopeSelect = d.getElementById('scopeSelect');

  console.log('— стартовое состояние —');
  assert(nodes() === 1206, 'адресное дерево отрисовано: ' + nodes() +
    ' узлов (1175 узлов + 5 панелей территории + 21 полка панелей + 4 полки территории + строка таблицы помещений)');
  assert(byType('country') === 2 && byType('addr') === 19, 'две страны и 19 элементов адреса: ' + byType('country') + '/' + byType('addr'));
  assert(byType('object') === 0, 'объекты обслуживания в адресное дерево не входят');
  const tabs = Array.from(d.querySelectorAll('.tree-tab')).map(b => b.textContent.trim().split(/\s+/).pop());
  assert(tabs.join(',') === 'Адреса,Оборудование,Жильцы,Доступ' && Array.from(d.querySelectorAll('.tree-tab')).every(b => b.tagName === 'BUTTON'),
    'вкладок четыре — «Адреса», «Оборудование», «Жильцы» и «Доступ»: ' + tabs.join(', '));
  assert(byType('house') === 9 && byType('entrance') === 16, 'девять домов и 16 подъездов');
  assert(byType('premise') === 814 && byType('account') === 0, 'помещений 814, дерево кончается помещением — листа «аккаунт» нет: ' +
    byType('premise') + '/' + byType('account'));
  assert(byType('panel') === 26, 'в адресах все 26 панелей — и 5 панелей территории на полках объектов: ' + byType('panel'));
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
  // Шаг 16: постов консьержа больше нет — только панели и устройства
  assert(owners.size === 26 + 805 && demoDupes.length === 0,
    'в демо ' + owners.size + ' SIP-номеров (26 панелей и 805 устройств), чужих дублей ' + demoDupes.length +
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
  assert(d.getElementById('searchHint').textContent.includes('имя или email') && search.placeholder === 'Поиск',
    'подсказка поиска — по имени и email, видимым текстом под полем');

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
  assert(!d.querySelector('#cardSections [data-action="add-device"]') && !!d.getElementById('sipClientAdd') &&
    sections().includes('настольный SIP-клиент'),
    'устройства из приложения появляются сами; вручную — только SIP-клиент для проверки на стенде (шаг 10, П1)');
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
  assert(meta('num').value === '' && fieldErr('num').includes('обязательно') && invalidField('num') && cardTitle() === 'дом 14, корп. 2',
    'номер дома обязателен: ошибка под полем, введённое не откатилось, aria-invalid: ' + fieldErr('num'));
  escField('num');
  assert(meta('num').value === '14' && !fieldErr('num') && !invalidField('num'), 'Esc вернул сохранённый номер и снял ошибку');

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
  assert(fieldErr('ptype').includes('Квартира 7') && invalidField('ptype') && cardTitle() === 'Кладовая 7',
    'кладовая 7 не станет второй квартирой 7 — ошибка под полем: ' + fieldErr('ptype'));
  openByName('premise', 'Машиноместо 118');
  change(meta('number'), '119');
  assert(meta('number').value === '119' && fieldErr('number').includes('уже есть') && cardTitle() === 'Машиноместо 118',
    'второе машиноместо 119 в доме не заводится, введённое остаётся до исправления: ' + fieldErr('number'));
  change(meta('number'), '118');
  assert(!fieldErr('number') && !invalidField('number'), 'исправили — ошибка снята');
  change(meta('callCode'), '20');
  assert(meta('callCode').value === '20' && fieldErr('callCode').includes('Квартира 20') && invalidField('callCode'),
    'код 20 занят квартирой 20 на тех же панелях: ' + fieldErr('callCode'));
  change(meta('callCode'), '12a');
  assert(fieldErr('callCode').includes('целое число'), 'код вызова — только цифры');
  escField('callCode');
  assert(meta('callCode').value === '118', 'Esc вернул код 118');

  console.log('— шаг 7: одни правила номера и уровней (6.11) —');
  change(meta('number'), '123456789012345678901');
  assert(fieldErr('number').includes('не длиннее 20'), 'номер длиннее 20 знаков — ошибка в карточке: ' + fieldErr('number'));
  assert(meta('number').getAttribute('maxlength') === '20', 'в карточке у поля номера maxlength 20, как в окне');
  escField('number');
  change(meta('alsoLevels'), 'абв');
  assert(fieldErr('alsoLevels').includes('не число'), '«Занимает также уровни» — «абв» не принимается: ' + fieldErr('alsoLevels'));
  change(meta('alsoLevels'), '42');
  assert(fieldErr('alsoLevels').includes('нет этажа с уровнем 42'), 'уровня 42 в доме нет: ' + fieldErr('alsoLevels'));
  change(meta('alsoLevels'), '-1');
  assert(fieldErr('alsoLevels').includes('этаж самого помещения'), 'свой уровень — не «также»: ' + fieldErr('alsoLevels'));
  change(meta('alsoLevels'), '2 ,1');
  assert(!fieldErr('alsoLevels') && meta('alsoLevels').value === '1, 2', 'уровни дома через запятую сохраняются: ' + meta('alsoLevels').value);
  change(meta('alsoLevels'), '');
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
  assert(modalVisible() && line('zCount').includes('было 35 помещений → станет 44 помещения') &&
    line('zDiff').includes('добавятся: 9') && line('zDiff').includes('уберутся: никто') && line('zDiff').includes('снято ненужных исключений: 1'),
    'смена зоны одной панели — предпросмотр «было → станет», кто добавится: ' + line('zCount') + ' / ' + line('zDiff'));
  assert(statValue('Кого вызывает') === '35', 'пока не подтвердили — зона прежняя');
  click(d.getElementById('zOk'), 'сменить зону');
  assert(lastToast().textContent.includes('снято ненужных исключений: 1'), 'м/м 118 теперь в зоне — добавление снято: ' + lastToast().textContent);
  assert(listItems('pexc') === 1, 'осталось исключение кв. 14');
  assert(statValue('Кого вызывает') === '44', 'весь дом (45) минус кв. 14: ' + statValue('Кого вызывает'));
  change(meta('zoneId'), meta('zoneId').querySelector('option').value);
  cancelModal();
  assert(meta('zoneId').selectedOptions[0].textContent.startsWith('Дом:') && !modalVisible(), 'отказ в предпросмотре оставил прежнюю зону');
  change(meta('zoneId'), meta('zoneId').querySelector('option').value);
  click(d.getElementById('zOk'), 'весь объект');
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
  assert(firstSub.split(' · ')[1] === 'в зоне', 'первыми идут панели, в зону которых помещение входит: ' + firstSub);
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
  assert(!!d.getElementById('iEmail') && d.getElementById('iFrom').placeholder === 'ДД.ММ.ГГГГ' && d.getElementById('iUntil').placeholder === 'ДД.ММ.ГГГГ' &&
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
  assert(modalVisible() && d.getElementById('iRole').value === 'guest' && d.getElementById('iUntil').value === '20.11.2026' &&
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
  // Шаг 8: на улице уже дом объекта «улица Садовая, дом 12» — по умолчанию он;
  // здесь нужен отдельный объект
  assert(d.getElementById('mObject').value !== '', 'на улице с домом объекта по умолчанию выбран этот объект');
  pickObj('m', '');
  click(d.getElementById('mOk'), 'дом 14');
  assert(cardTitle() === 'дом 14' && lastToast().textContent.includes('объект обслуживания создан вместе с ним'),
    'дом создан, объект — вместе с ним: ' + lastToast().textContent);
  assert(scopeSelect.options.length === 10, 'новый объект в переключателе: ' + scopeSelect.options.length);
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
  assert(modalVisible() && line('delList').includes('уйдёт вместе с последним домом') && d.getElementById('delOk').disabled,
    'окно удаления: объект уйдёт с домом, «Удалить» ждёт ввода названия: ' + line('delList'));
  confirmDelete('дом 14');
  assert(lastToast().textContent.includes('уйдёт вместе с последним домом'), 'предупреждение об объекте: ' + lastToast().textContent);
  await sleep(6800);
  assert(scopeSelect.options.length === 9, 'объект закрыт вместе с домом: ' + scopeSelect.options.length);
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
  assert(!meta('server') && line('objServer') === 'sip1.axxonnet.test' && !!action('change-server'),
    'сервер Kamailio — поле объекта, только для чтения, рядом «Сменить сервер…»: ' + line('objServer'));
  click(d.getElementById('opsServerBtn'), 'Сменить сервер…');
  assert(optionTexts(d.getElementById('svTarget')).join(',') === 'sip2.axxonnet.test,sip-uk-1.axxoncloud.com',
    'новый сервер — из списка серверов установки, кроме текущего, sip-test нет: ' + optionTexts(d.getElementById('svTarget')).join(', '));
  cancelModal();
  assert(meta('contract').value === 'Д-2026/231' && meta('company').value === 'УК «Раменки-Сервис»', 'договор и УК — справочные поля объекта');
  assert(!meta('plan') && !meta('status') && !meta('since') && !meta('until') && !meta('limitPremises') && !meta('limitPanels'),
    'нет полей тарифа, подписки, срока и лимитов');
  // Шаг 17 (Б19): лимит вернулся — но это купленные SIP-учётки объекта,
  // а не тариф: слово «лимит» есть только рядом с ними
  assert(statValue('Подписка') === null && !/тариф|подписк/i.test(sections() + stats()) &&
    !/лимит/i.test(sections().replace(line('objSip'), '')),
    'ни статистики «Подписка», ни слов о тарифе и подписке; «лимит» — только про купленные SIP-учётки: ' + stats());
  assert(listItems('opanels') === 2, 'на территории въезд и калитка подземного въезда');
  const gateSub = Array.from(d.querySelectorAll('[data-list-body="opanels"] .list-item .sub')).map(x => x.textContent);
  assert(gateSub.some(s => s.includes('уровень −1') && s.includes('весь объект')), 'калитка на −1 вызывает весь объект: ' + gateSub.join(' | '));
  assert(!d.querySelector('#treeContainer .tree-node[data-type="object"] > .node-content > .checkbox-custom'),
    'объект не выделяется и отдельно не удаляется');

  console.log('— область видимости: объект обслуживания —');
  assert(scopeSelect.options[2].textContent === 'Москва › Отрадное', 'в подписи объекта — населённый пункт: ' + scopeSelect.options[2].textContent);
  change(scopeSelect, scopeSelect.options[2].value);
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
  assert(scopedCmds === 257, 'выгружены только учётки объекта: 10 панелей и 247 устройств его жильцов: ' + scopedCmds);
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
  const splitBtn = Array.from(d.querySelectorAll('#objOps [data-action="split-house"]')).find(x => x.textContent.includes('7Б'));
  click(splitBtn, 'вынести 7Б');
  assert(modalText().includes('потеряет 30 помещений'), 'предпросмотр: въезд теряет 30 помещений 7Б');
  click(d.getElementById('mOk'), 'вынести');
  assert(scopeSelect.options.length === 10 && lastToast().textContent.includes('отдельный объект'), 'дом 7Б стал отдельным объектом');
  openByName('object', 'Отрадное');
  assert(statValue('Домов') === '1', 'в «Отрадном» один дом');
  const gate = Array.from(d.querySelectorAll('[data-list-body="opanels"] .list-item'))[0];
  click(gate, 'въезд');
  assert(statValue('Кого вызывает') === '215', 'въезд вызывает только 7А: ' + statValue('Кого вызывает'));
  openByName('object', 'Отрадное');
  click(action('merge'), 'merge back');
  pickOption('mTarget', t => t.startsWith('Юрловский проезд, дом 7Б'));
  assert(!d.getElementById('mOk').disabled, 'тот же сервер и страна — слияние доступно');
  assert(modalText().includes('Договор остаётся от') && !/тариф/i.test(modalText()) && modalText().includes('Купленные SIP-учётки'),
    'при слиянии выбирают, чей договор остаётся; тарифа нет, купленные SIP-учётки названы');
  assert(d.getElementById('mPreview').textContent.includes('расширится на 30 помещений'), 'предпросмотр: зона въезда расширится');
  click(d.getElementById('mOk'), 'объединить');
  assert(scopeSelect.options.length === 9 && cardTitle() === 'Отрадное', 'объекты объединены обратно');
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
  assert(heads.slice(1, 3).join(',') === 'Связь,Запись в панель', 'в таблице колонки связи и записи в панель — сразу за названием: ' + heads.join(', '));
  assert(Array.from(d.querySelectorAll('.fleet-filter-btn')).map(b => b.textContent).join(',') ===
    'Все,На связи,Не на связи,Нет SIP или облака,Ещё не подключались,Заблокированы,Требуют записи,Конфликт кодов,Никого не вызывают',
    'фильтры: связь по одному правилу (шаг 10, Н2) плюс «Заблокированы», «Требуют записи» и «Никого не вызывают»');
  click(d.querySelector('.fleet-filter-btn[data-mode="write"]'), 'filter write');
  // Шаг 10 (решение 6): ключ гостя Смирнова по помещению в демо не действует
  // (срок членства истёк) и в панели не записан; выше членство продлили —
  // ключ снова действует, шесть подъездов 7А ждут записи «ключи и коды»
  const sevenA = fleetNames().filter(n => /^Дверь: Подъезд [1-6]$/.test(n));
  assert(sevenA.length === 6 && fleetNames().filter(n => sevenA.indexOf(n) === -1).sort().join(' | ') ===
    'Главный въезд (Сити Бэй) | Дверь: Подъезд 1 (7Б) | Калитка подземного въезда | Тамбурная дверь 5-го этажа | дом 7Б — входная группа',
    '«Требуют записи» — пять особых панелей демо и шесть подъездов 7А (вернулся ключ продлённого гостя): ' + fleetNames().join(' | '));
  assert(fleetCells(2).filter(t => t === 'нужно записать').length === 9 && fleetCells(2).filter(t => t !== 'нужно записать').sort().join() === 'ошибка,расхождение',
    'у них в колонке записи — нужно записать, ошибка, расхождение: ' + fleetCells(2).join(', '));
  openPanel('Дверь: Подъезд 3', 'Отрадное');
  assert(line('writeLine').includes('нужно записать: ключи и коды'), 'подъезд 7А: вернувшийся ключ гостя надо записать: ' + line('writeLine'));
  openFleet();
  click(d.querySelector('.fleet-filter-btn[data-mode="write"]'), 'filter write');
  const writeTitle = (name) => { const tr = Array.from(d.querySelectorAll('#fleetBody tr')).find(t => fleetName(t).endsWith(name));
    return tr ? tr.cells[2].querySelector('.pill').title : ''; };
  assert(writeTitle('Дверь: Подъезд 1 (7Б)') === 'нужно записать: ключи и коды' &&
    writeTitle('дом 7Б — входная группа') === 'нужно записать: новый пароль, ключи и коды',
    'причина «ключи и коды» в колонке записи — как другие: ' + writeTitle('дом 7Б — входная группа'));
  assert(statValue('Требуют записи') === '11' && statValue('На связи') === '23' && statValue('Не на связи') === '1' &&
    statValue('Нет SIP или облака') === '1' && statValue('Ещё не подключались') === '1' && statValue('Заблокированы') === '0',
    'большинство панелей записаны и на связи: на связи ' + statValue('На связи') + ', не на связи ' + statValue('Не на связи'));
  click(d.querySelector('.fleet-filter-btn[data-mode="offline"]'), 'filter offline');
  assert(fleetRows() === 1 && fleetCells(1).join() === 'Не на связи',
    '«Не на связи» — только пропавшие дольше 15 минут: ' + fleetCells(1).join(', '));
  click(d.querySelector('.fleet-filter-btn[data-mode="clash"]'), 'filter clash');
  assert(fleetRows() === 0, 'конфликтов кодов нет — интерфейс их не допускает');
  click(d.querySelector('.fleet-filter-btn[data-mode="all"]'), 'filter all');
  type(d.getElementById('fleetSearch'), 'Раменки-парк');
  assert(fleetRows() === 6, 'поиск по объекту: ' + fleetRows());
  type(d.getElementById('fleetSearch'), '');
  click(d.querySelector('.fleet-table th[data-sort="calls"]'), 'sort calls');
  assert(d.querySelector('#fleetBody tr [data-f="calls"]').textContent === 'вызывает 1 помещение' &&
    d.querySelector('#fleetBody tr [data-f="type"]').textContent.includes('уровень'),
    'сортировка по числу вызываемых: первой — дверь офиса; тип и уровень — под названием');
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
  assert(optionTexts(d.getElementById('pVendor')).join(',') === 'Beward,BAS-IP,Hikvision', 'производителей трое: ' + optionTexts(d.getElementById('pVendor')).join(', '));
  const nextPanel = peekSipText('pSipNote');
  click(d.getElementById('pOk'), 'создать');
  assert(cardType() === 'Вызывная панель' && statValue('Уровень') === '3' && statValue('Кого вызывает') === '4',
    'панель на этаже вызывает этаж: ' + statValue('Кого вызывает'));
  assert(readonlySip() === nextPanel && Number(nextPanel) >= 9001 && Number(nextPanel) <= 9999,
    'панели назначен следующий свободный номер из диапазона: ' + readonlySip());

  console.log('— удаление панели: фиксация по таймеру —');
  const panelsBefore = byType('panel');
  menu(d.querySelector('#treeContainer .tree-node.active'), 'delete-node');
  assert(modalVisible() && !d.getElementById('delConfirm') && !d.getElementById('delOk').disabled && line('delList').includes('1 SIP-учётка на сервере'),
    'панель удаляется простым подтверждением, в составе — её SIP-учётка: ' + line('delList'));
  assert(byType('panel') === panelsBefore && pending() === 0, 'пока окно открыто, в очереди ничего нет');
  confirmDelete();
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
  assert(line('delList').includes('объект «Ивановские дачи» — уйдёт вместе с последним домом'), 'в окне — объекты, которые закроются: ' + line('delList'));
  confirmDelete('Московская область');
  assert(lastToast().textContent.includes('3 объекта уйдут вместе с последними домами'),
    'сказано, какие объекты уйдут с домами: ' + lastToast().textContent);
  click(undoToast(), 'cancel bulk');
  assert(pending() === 0 && byType('premise') === 815, 'отмена оставила всё как было');

  console.log('— выгрузка SIP-учёток (демо) по серверам —');
  const panelSubs = byType('panel');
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
  assert(panelLines.length === panelSubs && deviceNums.size === deviceSubs &&
    panelLines.length + deviceLines.length === summary.length && !/консьерж/i.test(summary.join('\n') + text),
    'учётки — панели (с панелями территории) и устройства жильцов, без аккаунтов и постов консьержа: ' + panelLines.length + ' панелей, ' +
    deviceNums.size + ' устройств из ' + deviceSubs);
  const offLines = summary.filter(l => l.endsWith('→ отключено'));
  assert(deletes === 1 && offLines.length === 1 && offLines[0].includes('«iPhone 13»') && offLines[0].includes('Сидоров Пётр'),
    'отключённое устройство помечено и выгружается на удаление: ' + offLines.join(' | '));
  assert(text.includes('# ===== Сервер sip2.axxonnet.test') && text.includes('http://sip-uk-1.axxoncloud.com:8080') &&
    !text.includes('sip-test'), 'команды сгруппированы по серверам объектов, sip-test нет');
  assert(modalText().includes('серверов: 3'), 'в сводке три сервера');
  const pwds = (text.match(/"password":"[^"]*"/g) || []);
  assert(pwds.length === creates && pwds.every(p => p === '"password":"••••••••"' || p === '"password":"<показан один раз при выдаче>"'), 'пароли в выгрузке замаскированы (у SIP-клиентов — «показан один раз»): ' + pwds.length);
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
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('Старый действует, пока новый не записан в панель'),
    'перевыпуск спрашивает подтверждение: старый пароль действует до записи (шаг 10, О4): ' + modalText());
  cancelModal();
  assert(sipPwd().value === oldPwd, 'отмена — пароль прежний');
  click(action('regen-password'), 'regen');
  confirmOk();
  assert(sipPwd().value !== oldPwd && lastToast().textContent.includes('запишите') && lastToast().textContent.includes('действует старый'),
    'после подтверждения пароль новый, напомнили записать его в панель');
  const realmPanel = Array.from(d.querySelectorAll('#cardSections .form-field > label')).map(l => l.textContent);
  assert(realmPanel.filter(l => l === 'SIP URI').length === 1 && !realmPanel.some(l => l.startsWith('Realm')),
    'в карточке панели одна строка «SIP URI», без поля Realm');
  assert(optionTexts(meta('vendor')).join(',') === 'Beward,BAS-IP,Hikvision', 'производители — Beward, BAS-IP и Hikvision');
  assert(!meta('unlock') && !!d.getElementById('doorDtmf') && !!d.getElementById('doorHttp') && !!meta('dtmfCode') && !!meta('relay'),
    'два пути открытия сразу (шаг 10, П2): DTMF-код в звонке и HTTP-команда из админки, выбора «способа» нет');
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
  type(d.getElementById('fleetSearch'), 'Hikvision');
  const hikRows = fleetRows();
  type(d.getElementById('fleetSearch'), '');
  assert(basRows === 6 && hikRows === 1 && bewRows === allPanels - basRows - hikRows,
    'в демо три производителя и только они: BAS-IP ' + basRows + ', Hikvision ' + hikRows + ', Beward ' + bewRows + ' из ' + allPanels);

  console.log('— карточка панели: разделы —');
  openPanel('Въезд на территорию', 'Отрадное');
  const secIds = Array.from(d.querySelectorAll('#cardSections .detail-section[id^="ps"]')).map(x => x.id);
  assert(secIds.join(',') === 'psPlace,psHandsets,psModel,psCloud,psSip,psWrites,psDoor,psOffline,psCamera,psState',
    'разделы карточки по порядку: ' + secIds.join(', '));
  const secTitles = secIds.map(id => d.querySelector('#' + id + ' .section-title').textContent.replace(/^[a-z_]+/, ''));
  assert(secTitles.join(' | ') === 'Место и зона | Квартиры с трубкой или монитором в зоне панели | Модель | Подключение облака к панели | SIP | Что облако пишет в панель | Открытие двери | При обрыве связи | Камера | Состояние',
    'заголовки разделов: ' + secTitles.join(' | '));
  assert(statValue('Связь') === 'На связи' && statValue('Запись в панель') === 'Записано',
    'плашки сверху: связь и запись в панель: ' + stats());
  assert(d.getElementById('routesLine').parentNode.textContent.startsWith('Таблица маршрутов на сервере' + statValue('Кого вызывает') + ' кодов, пересчитана '),
    'строка таблицы маршрутов: столько кодов, сколько помещений вызывает панель: ' + d.getElementById('routesLine').parentNode.textContent);
  assert(d.getElementById('psPlace').textContent.includes('в панель ничего писать не нужно'),
    'подсказка: смена зоны и кодов меняет только таблицу на сервере');
  const writes = Array.from(d.querySelectorAll('#panelWrites .list-item .name')).map(x => x.textContent);
  assert(writes.join(' | ') === 'SIP-учётка | Адрес сервера и порт | Транспорт | Домен = realm | Режим «набранный номер — на сервер» | DTMF-код открытия | ' +
    'Ключи и коды доступа: 3 (из них 0 ждут записи)',
    'что облако пишет в панель — с ключами и кодами (будущие функции включены), консьержа нет: ' + writes.join(' | '));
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
  assert(meta('host').value === 'http://10.0.0.9' && fieldErr('host').includes('без http://') && invalidField('host'), 'адрес со схемой не принят — ошибка под полем');
  escField('host');
  assert(meta('host').value === '10.0.0.9', 'Esc вернул адрес');
  assert(Array.from(d.querySelectorAll('#cardSections [id^="ps"] button')).every(b => b.type === 'button'), 'кнопки разделов — <button type="button">');
  const unlabeled = Array.from(d.querySelectorAll('#cardSections [id^="ps"] input, #cardSections [id^="ps"] select'))
    .filter(el => !el.dataset.secret || el.id).filter(el => !el.id || !d.querySelector('#cardSections label[for="' + el.id + '"]'));
  assert(unlabeled.length === 0, 'у полей карточки есть <label for>: без подписи ' + unlabeled.map(x => x.dataset.meta || x.className).join(', '));
  assert(['checkLine', 'writeLine', 'openLine', 'sipLine', 'cloudLine', 'camPreview'].every(id => d.getElementById(id).getAttribute('aria-live') === 'polite'),
    'итоги действий — с aria-live');

  console.log('— модель из справочника: шаблон RTSP и способы открытия —');
  openPanel('Въезд на территорию', 'Раменки-парк');
  assert(!meta('model') && meta('modelId').tagName === 'SELECT' && optionTexts(meta('modelId')).join(',') === 'DKS-15374,DKS-15122 — не для этапа 1,DKS-20210',
    'модель — выбор из справочника производителя, свободного текста нет: ' + optionTexts(meta('modelId')).join(', '));
  assert(line('rtspUrl') === 'rtsp://10.50.0.9/av0_0' && optionTexts(meta('relay')).join(',') === 'Реле 1,Реле 2',
    'RTSP собран из адреса по шаблону модели, реле по модели: ' + line('rtspUrl'));
  assert(!d.getElementById('httpMissing') && !d.getElementById('dtmfMissing') && line('modelUnlocks') === 'DTMF в звонке, HTTP-команда',
    'DKS-15374 умеет оба пути открытия');
  change(meta('relay'), '2');
  change(meta('modelId'), 'beward-dks15122');
  assert(!!d.getElementById('httpMissing') && line('httpMissing').includes('не открывает дверь командой облака') &&
    optionTexts(meta('relay')).join(',') === 'Реле 1' && lastToast().textContent.includes('из админки дверь не открыть') &&
    line('modelUnlocks').includes('не для этапа 1'),
    'DKS-15122: только DTMF и одно реле — путь HTTP недоступен с объяснением, реле сведено к модели: ' + lastToast().textContent);
  assert(action('open-door').getAttribute('aria-disabled') === 'true' && action('open-door').title.includes('не открывает дверь командой'),
    'модель без HTTP-команды — «Открыть дверь» недоступна с объяснением');
  change(meta('vendor'), 'BAS-IP');
  assert(meta('modelId').value === '' && sections().includes('Модель не выбрана') && !d.getElementById('rtspUrl') &&
    d.getElementById('psCamera').textContent.includes('модель не выбрана'), 'сменили производителя — модель не выбрана, потока нет');
  assert(optionTexts(meta('modelId')).join(',') === 'модель не выбрана,AA-14FB,AA-12FB,AA-07FB,AV-09', 'модели BAS-IP: ' + optionTexts(meta('modelId')).join(', '));
  change(meta('modelId'), 'basip-aa14fb');
  assert(line('rtspUrl') === 'rtsp://10.50.0.9:8554/ch01' && !sections().includes('Модель не выбрана') &&
    d.getElementById('psModel').textContent.includes('rtsp://{host}:8554/ch01'), 'шаблон RTSP BAS-IP: ' + line('rtspUrl'));
  change(meta('vendor'), 'Beward');
  change(meta('modelId'), 'beward-dks15374');
  assert(statValue('Запись в панель') === 'Записано', 'смена модели в панель не пишется — состояние «записано»');
  click(d.querySelector('#psModel [data-set="models"]'), 'ссылка на справочник');
  assert(cardTitle() === 'Настройки установки' && !!d.getElementById('settingsPanelModels'), 'ссылка открывает справочник моделей в настройках');

  console.log('— зона не требует записи, перевыпуск пароля — требует —');
  openPanel('Въезд на территорию', 'Отрадное');
  const routesBefore = line('routesLine');
  const callsBefore = statValue('Кого вызывает');
  const h7aZone = Array.from(meta('zoneId').options).find(o => o.textContent.includes('7А'));
  change(meta('zoneId'), h7aZone.value);
  click(d.getElementById('zOk'), 'сменить зону');
  assert(statValue('Кого вызывает') !== callsBefore && line('routesLine') !== routesBefore &&
    line('routesLine').startsWith(statValue('Кого вызывает') + ' код'),
    'смена зоны пересчитала таблицу маршрутов: ' + routesBefore + ' → ' + line('routesLine'));
  assert(line('writeLine').startsWith('записано') && statValue('Запись в панель') === 'Записано', 'смена зоны не меняет «записано»');
  change(meta('zoneId'), Array.from(meta('zoneId').options).find(o => o.textContent.includes('Весь объект')).value);
  click(d.getElementById('zOk'), 'вернуть зону');
  assert(statValue('Кого вызывает') === callsBefore && line('writeLine').startsWith('записано'), 'зону вернули — запись не нужна');
  click(action('regen-password'), 'перевыпуск');
  assert(d.getElementById('confirmText').textContent.includes('Записать — кнопкой «Записать в панель»'),
    'подтверждение перевыпуска говорит, что пароль надо записать в панель');
  confirmOk();
  assert(line('writeLine').includes('нужно записать: новый пароль') && statValue('Запись в панель') === 'Нужно записать',
    'после перевыпуска — «нужно записать: новый пароль»: ' + line('writeLine'));
  assert(line('sipLine').startsWith('есть') && statValue('Связь') === 'На связи' && line('pwdPrevLine').startsWith('ещё действует') &&
    d.querySelector('#panelWrites .list-item .pill.warn') !== null,
    'старый пароль действует до записи (шаг 10, О4) — регистрация есть, учётка помечена «изменено»: ' + line('sipLine') + ' / ' + statValue('Связь'));
  click(action('write-panel'), 'записать');
  assert(line('writeLine').includes('записываем') && action('write-panel').disabled, 'запись идёт: кнопка недоступна');
  await sleep(800);
  assert(line('writeLine').startsWith('записано') && line('sipLine').startsWith('есть') && statValue('Связь') === 'На связи' &&
    lastToast().textContent.includes('настройки записаны'), 'записали — «записано», регистрация вернулась: ' + line('writeLine'));
  openPanel('Калитка', 'улица Садовая, дом 12');
  const sadovaya = cardTitle();
  click(d.querySelector('#cardBreadcrumb [data-goto]'), 'объект');
  changeServer('sip2.axxonnet.test', cardTitle());
  assert(lastToast().textContent.includes('нужно записать заново'), 'смена сервера объекта: панели нужно записать заново: ' + lastToast().textContent);
  openPanel('Калитка', 'улица Садовая, дом 12');
  assert(sadovaya === 'Калитка' && line('writeLine').includes('нужно записать: сервер') && line('sipLine').startsWith('нет'),
    'панель объекта — «нужно записать: сервер»: ' + line('writeLine'));
  click(d.querySelector('#cardBreadcrumb [data-goto]'), 'объект');
  changeServer('sip1.axxonnet.test', cardTitle());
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
  openPanel('Дверь: Офис 1');
  assert(meta('dtmfCode').value === '' && line('dtmfWarn').includes('Код пуст') &&
    sections().includes('DTMF-код не задан'), 'DTMF-код пуст — предупреждение (в демо — одна такая панель)');
  change(meta('dtmfCode'), 'abc');
  assert(fieldErr('dtmfCode').includes('DTMF-код — цифры'), 'неверный DTMF-код не принят');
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
  // Шаг 11 (П3): DKS-15122 новой панели не предлагается
  assert(optionTexts(d.getElementById('pModel')).join(',') === 'DKS-15374,DKS-20210', 'модель — из справочника производителя, без «не для этапа 1»');
  assert(!!d.getElementById('pHost') && optionTexts(d.getElementById('pAccess')).join(',') === 'Прямой адрес,Агент на объекте,Туннель' &&
    !d.getElementById('pUnlock') && d.getElementById('pDtmf').value === '1#' && line('pUnlockNote').includes('HTTP-команда облака'),
    'в окне — адрес, способ доступа и оба пути открытия: DTMF-код по модели и HTTP-команда');
  assert(d.getElementById('pHostWarn').textContent.includes('Без адреса облако не запишет настройки в панель и не откроет дверь') &&
    d.getElementById('pHostWarn').getAttribute('aria-live') === 'polite', 'без адреса — предупреждение');
  change(d.getElementById('pVendor'), 'BAS-IP');
  assert(optionTexts(d.getElementById('pModel')).join(',') === 'AA-14FB,AA-12FB,AA-07FB,AV-09', 'сменили производителя — модели BAS-IP');
  change(d.getElementById('pVendor'), 'Beward');
  assert(line('pModelHidden').includes('DKS-15122') && line('pUnlockNote').includes('HTTP-команда облака'), 'DKS-15122 не предлагается — сказано почему');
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
  assert(fleetCells(2).every(t => t !== 'записано') && fleetNames().includes(noAddrName),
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
  assert(modalText().includes('Чтобы подтвердить, введите название «United Kingdom»'), 'страна удаляется только вводом её названия');
  confirmDelete('united kingdom');
  assert(lastToast().textContent.includes('Baker Street Estate'), 'объект Британии уйдёт вместе с последним домом');
  menu(liByName('country', 'Россия'), 'add-country');
  assert(lastToast().textContent.includes('удаляется'), 'пока идёт отсчёт, профиль занят — и это сказано: ' + lastToast().textContent);
  await sleep(6800);
  assert(byType('country') === 1 && scopeSelect.options.length === 8, 'Британия удалена вместе с объектом');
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
  pickObj('m', '');
  click(d.getElementById('mOk'), 'дом 16');
  assert(cardTitle() === 'дом 16' && lastToast().textContent.includes('объект обслуживания создан вместе с ним'), 'дом с новым объектом создан');
  click(Array.from(d.querySelectorAll('#cardBreadcrumb .crumb-link')).find(a => a.title === 'Объект обслуживания'), 'объект дома');
  assert(cardType() === 'Объект обслуживания' && line('objServer') === 'sip3.axxonnet.test',
    'новый объект получил сервер по умолчанию: ' + line('objServer'));
  click(d.getElementById('opsServerBtn'), 'Сменить сервер…');
  assert(optionTexts(d.getElementById('svTarget')).join(',') === 'sip1.axxonnet.test,sip2.axxonnet.test,sip-uk-1.axxoncloud.com',
    'смена сервера — из списка настроек: ' + optionTexts(d.getElementById('svTarget')).join(', '));
  cancelModal();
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
  changeServer('sip1.axxonnet.test', cardTitle());
  assert(line('objServer') === 'sip1.axxonnet.test' && lastToast().textContent.includes('перенесён на sip1'), 'объект перенесён на sip1');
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
  // Шаг 17 (А10): модели продаж и терминал Hikvision
  assert(modelRows.map(r => r.querySelector('.name').textContent).join(',') ===
    'Beward DKS-15374,Beward DKS-15122,Beward DKS-20210,BAS-IP AA-14FB,BAS-IP AA-12FB,BAS-IP AA-07FB,BAS-IP AV-09,Hikvision DS-K1T671M',
    'справочник моделей в настройках: Beward, BAS-IP (модели продаж) и Hikvision');
  assert(modelRows[1].textContent.includes('реле: 1') && modelRows[1].textContent.includes('открытие: DTMF в звонке ·') &&
    modelRows[3].textContent.includes('rtsp://{host}:8554/ch01'), 'у модели — реле, способы открытия и шаблон RTSP');
  assert(!d.querySelector('#settingsPanelModels [data-set], #settingsPanelModels input, #settingsPanelModels button'),
    'справочник моделей — только для чтения');
  const modelsNote = d.getElementById('settingsPanelModels').nextElementSibling.textContent;
  assert(modelsNote.includes('параметры не проверены') && modelsNote.includes('DTMF-коды по умолчанию') && modelsNote.includes('на устройстве не проверено'),
    'пометка: шаблоны не проверены на панелях, Hikvision — по документации — ' + modelsNote);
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
  assert(nodes() === 1206 && byType('premise') === 814 && status().includes('804 жильца'), 'после сброса вернулся демо-набор: ' + nodes());
  assert(scopeSelect.options.length === 9, 'после сброса семь объектов');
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
  const modalErr = (id) => d.getElementById(id).textContent;
  const offline = () => { const el = d.querySelector('#offlineLine > div'); return el ? el.textContent : ''; };
  scopeTo('Отрадное');
  accessTab();
  // Шаг 16: переключателя «Ключи и коды / Консьерж» больше нет — постов нет
  assert(d.querySelector('.tree-tab[data-tab="access"]').classList.contains('active') && !d.getElementById('accessView') &&
    !!d.getElementById('accessFilter') && !d.querySelector('[data-access-view]'),
    'вкладка «Доступ»: фильтры статуса, переключателя «Ключи и коды / Консьерж» нет');
  assert(accessRows().length === 9 && accessRows().every(li => !!li.dataset.key), 'в «Отрадном» 9 ключей и кодов: ' + accessRows().length);
  assert(status().includes('6 ключей') && status().includes('3 кода') && status().includes('1 заблокировано') &&
    status().includes('1 истекает за 30 дней') && !status().includes('консьерж'), 'строка состояния вкладки: ' + status());
  assert(!!accessRow('045A3B92E16F80') && !accessRows().some(li => /4826|7531|3092/.test(li.textContent + li.querySelector('.node-content').title)),
    'UID ключа в списке виден целиком, коды скрыты');
  const byFilter = {};
  ['active', 'expired', 'blocked', 'soon', 'orphan'].forEach(m => { accessFilter(m); byFilter[m] = accessHolders(); });
  assert(byFilter.active.length === 5 && !byFilter.active.includes('почта') && !byFilter.active.includes('ремонт лифтов') &&
    !byFilter.active.includes('Козлов Дмитрий') && !byFilter.active.includes('Смирнов Олег'),
    'действуют 5 — без истёкшего, будущего, заблокированного и ключа гостя с закончившимся членством: ' + byFilter.active.join(', '));
  assert(byFilter.expired.join() === 'почта' && byFilter.blocked.join() === 'Козлов Дмитрий' && byFilter.soon.join() === 'ремонт, кв. 112',
    'истекли — почта, заблокирован — ключ Козлова, истекает за 30 дней — ремонт: ' +
    [byFilter.expired, byFilter.blocked, byFilter.soon].map(x => x.join(', ')).join(' | '));
  assert(byFilter.orphan.join() === 'Смирнов Олег' && accessRow('Смирнов Олег').textContent.includes('членство закончилось'),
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
  assert(accessRows().length === 4, 'вкладка следует за объектом: в «Раменки-парке» 4 ключа и кода');
  change(scopeSelect, '');
  assert(accessRows().length === 18 && accessRow('045A3B92E16F80').textContent.includes('Отрадное'),
    'без объекта — все 18, у строки видно объект: ' + accessRows().length);
  scopeTo('Отрадное');

  console.log('— карточка панели: ключи и «При обрыве связи» (консьержа нет — шаг 16) —');
  openPanel('Дверь: Подъезд 1 (7Б)');
  const writeNames = () => Array.from(d.querySelectorAll('#panelWrites .list-item .name')).map(x => x.textContent);
  assert(line('writeLine').includes('нужно записать: ключи и коды'),
    'ключ Козлова заблокирован, но ещё в панели — «нужно записать: ключи и коды»: ' + line('writeLine'));
  assert(writeNames().includes('Ключи и коды доступа: 3 (из них 0 ждут записи)') &&
    !writeNames().some(t => t.includes('Консьерж')) &&
    d.getElementById('panelWrites').textContent.includes('ещё не удалены: 1'),
    'в «Что облако пишет в панель» — ключи и коды, консьержа нет: ' + writeNames().slice(6).join(' | '));
  assert(offline() === 'При обрыве связи: дверь откроют 3 ключа или кода' &&
    d.getElementById('offlineLine').getAttribute('aria-live') === 'polite' && line('offlineKeys').includes('ещё не удалены: 1') &&
    !d.getElementById('offlinePost'), 'раздел «При обрыве связи»: ' + offline());
  click(d.getElementById('offlineKeysLink'), 'ключи и коды панели');
  assert(d.querySelector('.tree-tab[data-tab="access"]').classList.contains('active') && cardType() === 'Вызывная панель' &&
    line('accessContext').includes('Панель «Дверь: Подъезд 1 (7Б)»') && accessHolders().join() === 'Иванов Сергей,Козлов Дмитрий,почта,ремонт лифтов,уборка,УК',
    'ссылка открывает «Доступ» с отбором по панели — с истёкшим, будущим и ещё не удалённым ключом; карточка панели остаётся: ' + accessHolders().join(', '));
  click(d.querySelector('[data-access-clear]'), 'снять отбор');
  assert(accessRows().length === 9 && !d.getElementById('accessContext'), 'отбор снят — снова 9');
  change(scopeSelect, '');
  openPanel('Тамбурная дверь 5-го этажа');
  assert(offline() === 'При обрыве связи: дверь откроют 0 ключей и кодов' &&
    d.getElementById('offlineLine').classList.contains('card-alert') &&
    writeNames().includes('Ключи и коды доступа: 2 (из них 2 ждут записи)'),
    'новая панель — ключи ждут записи, в памяти панели ключей облака нет: ' + offline());

  console.log('— карточка ключа: где записан, запись, блокировка —');
  scopeTo('Отрадное');
  accessTab();
  openAccessRow('04D5E6F708192A');
  assert(cardType() === 'RFID-ключ' && cardTitle() === 'Брелок Козлова' && line('keyUid') === '04D5E6F708192A' &&
    sections().includes('Козлов Дмитрий') && accessRow('04D5E6F708192A').classList.contains('active'),
    'карточка ключа: UID целиком, владелец, строка в списке выделена');
  assert(statValue('Статус') === 'Заблокирован' && statValue('Ждёт записи — удалить из панелей') === 'Ещё в 2 панелях из 2' && listItems('kpanels') === 2 &&
    rowIn('kpanels', 'Дверь: Подъезд 1 (7Б)').textContent.includes('ждёт удаления') && line('accessWriteLine').includes('0 из 2'),
    'заблокированный ключ ещё в двух панелях — ждёт удаления: ' + line('accessWriteLine'));
  click(d.querySelector('#cardSections [data-access="key-write"]'), 'записать во все панели');
  await sleep(800);
  assert(line('accessWriteLine').includes('2 из 2') && statValue('В панелях его нет') === 'Удалён из всех 2' &&
    lastToast().textContent.includes('Записано в 2 из 2'), '«Записать во все панели» удалил ключ из обеих: ' + lastToast().textContent);
  click(d.getElementById('keyBlockToggle'), 'разблокировать');
  assert(modalVisible() && d.getElementById('confirmText').textContent.includes('снова будет открывать дверь'), 'разблокировка спрашивает подтверждение');
  confirmLater();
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
  confirmLater();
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
  okLater('kOk', 'сохранить');
  assert(!modalVisible() && statValue('Статус') === 'Истёк' && statValue('Ждёт записи — удалить из панелей') === 'Ещё в 10 панелях из 10',
    'срок кончился — код истёк, но ещё во всех 10 панелях');
  openPanel('Въезд на территорию', 'Отрадное');
  assert(line('writeLine').includes('нужно записать: ключи и коды') && writeNames().includes('Ключи и коды доступа: 2 (из них 0 ждут записи)'),
    'истёкший код ушёл из того, что облако пишет в панель: ' + line('writeLine'));

  accessTab();
  openAccessRow('04C2D9E0A1B3F5');
  assert(!!d.getElementById('orphanBanner') && line('orphanBanner').includes('ключ не действует и в панель не пишется') &&
    statValue('Статус') === 'Членство закончилось',
    'ключ Смирнова: «членство закончилось» — не действует и в панель не пишется (шаг 10, решение 6), сам не заблокирован');
  click(d.getElementById('orphanBlock'), 'заблокировать из баннера');
  confirmLater();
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
  okLater('kOk', 'выдать');
  assert(modalVisible() && modalErr('kErr').includes('шестнадцатеричные'), 'UID не hex — ошибка: ' + modalErr('kErr'));
  type(d.getElementById('kValue'), '045a3b92e16f80');
  okLater('kOk', 'выдать');
  assert(modalErr('kErr').includes('UID 045A3B92E16F80 в объекте уже есть: он выдан «Иванов Сергей»'), 'UID в объекте уникален: ' + modalErr('kErr'));
  type(d.getElementById('kValue'), '0a0b0c0d');
  okLater('kOk', 'выдать');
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
  okLater('kOk', 'выдать');
  assert(modalErr('kErr').includes('от 4 до 8 цифр'), 'код — от 4 до 8 цифр');
  type(d.getElementById('kValue'), '7531');
  okLater('kOk', 'выдать');
  assert(modalErr('kErr').includes('Код 7531 уже действует у «УК» на панели «'), 'тот же код на общей панели — запрет, сказано чей и где: ' + modalErr('kErr'));
  type(d.getElementById('kValue'), '4826');
  okLater('kOk', 'выдать');
  assert(!modalVisible() && cardTitle() === 'Код — дворник', 'код истёкшего ключа занять можно');
  scopeTo('CityBay (Сити Бэй)');
  click(d.getElementById('addButton'), 'добавить код');
  change(d.getElementById('kKind'), 'code');
  change(d.getElementById('kHolderType'), 'service');
  type(d.getElementById('kService'), 'курьер');
  type(d.getElementById('kValue'), '1022');
  assert(line('kWarn').includes('совпадает с кодом вызова помещения') && line('kWarn').includes('Квартира 1022'),
    'совпадение с кодом вызова видно в окне сразу: ' + line('kWarn'));
  okLater('kOk', 'выдать');
  assert(!modalVisible() && !!d.getElementById('keyCodeWarn') && lastToast().textContent.includes('совпадает с кодом вызова помещения'),
    'это предупреждение, не запрет: код выдан');

  // Шаг 16: проверки постов консьержа удалены вместе с консьержем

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
  // Шаг 8: флажок «Заблокировать эти ключи и коды» включён по умолчанию — здесь его снимают
  assert(d.getElementById('blockMemberKeys').checked && line('unmemberKeys').includes('04B7C1D2E3F481'), 'окно называет ключ по помещению, флажок блокировки включён');
  d.getElementById('blockMemberKeys').checked = false;
  confirmOk();
  assert(listItems('pkeys') === 1 && rowIn('pkeys', '04B7C1D2E3F481').textContent.includes('членство закончилось'),
    'членство удалено, ключ остался — с пометкой «членство закончилось»');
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
  assert(line('delList').includes('потеряют панели'), 'окно удаления говорит, что ключи потеряют панель: ' + line('delList'));
  confirmDelete();
  await sleep(6800);
  scopeTo('Раменки-парк');
  accessTab();
  openAccessRow('3C4D5E6F');
  assert(listItems('kpanels') === 1 && listNames('kpanels').join() === 'дом 14, корп. 2 — входная группа',
    'у ключа офиса осталась одна панель: ' + listNames('kpanels').join(', '));

  console.log('— выгрузка: ключей и кодов нет (постов консьержа нет — шаг 16) —');
  service('service-export');
  const exportAll = Array.from(d.querySelectorAll('#modalBody textarea')).map(t => t.value).join('\n');
  assert(!/консьерж/i.test(exportAll) && !/045A3B92E16F80|3C4D5E6F|\b3579\b|\b2468\b/.test(exportAll) &&
    exportAll.includes('Ключей и кодов доступа здесь нет'), 'в выгрузке постов консьержа нет, значений ключей и кодов нет');
  cancelModal();

  // ===== Шаг 5: объекты, таблицы, точный поиск, примечание, роли. Демо — после сброса =====
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  const tblRows = () => Array.from(d.querySelectorAll('#tblBody tr'));
  const tblNames = () => tblRows().map(tr => tr.cells[0].textContent.replace(/^[a-z_]+/, '').replace(/выбран$/, '').trim());
  const tblFilter = (mode) => click(d.querySelector('#cardSections [data-tfilter="' + mode + '"]'), 'фильтр ' + mode);
  const tblCount = () => line('tblCount');
  const viewRow = (v) => click(d.querySelector('#treeContainer .tree-view-row[data-view="' + v + '"] > .node-content') ||
    d.querySelector('#treeContainer .tree-view-row[data-view="' + v + '"]'), 'строка ' + v);
  const tfCount = (mode) => { const b = d.querySelector('[data-tfilter="' + mode + '"] .tf-count'); return b ? b.textContent : ''; };
  const scopedName = () => { const o = scopeSelect.options[scopeSelect.selectedIndex]; return o && o.value ? o.textContent.split(' › ').pop() : ''; };
  const pressed = (mode) => d.querySelector('[data-tfilter="' + mode + '"]').getAttribute('aria-pressed') === 'true';

  console.log('— список объектов: «Все объекты — список» в шапке —');
  assert(scopeSelect.options[0].value === '' && scopeSelect.options[0].textContent === 'Все объекты' &&
    scopeSelect.options[1].value === 'list' && scopeSelect.options[1].textContent === 'Все объекты — список',
    'в переключателе «Все объекты» и пункт «Все объекты — список»: ' + optionTexts(scopeSelect).slice(0, 2).join(', '));
  change(scopeSelect, 'list');
  assert(cardType() === 'Раздел «Объекты»' && cardTitle() === 'Все объекты' && tblRows().length === 7 && tblCount() === '(7)',
    'выбор «Все объекты — список» открывает таблицу объектов: ' + tblRows().length + ' строк');
  const objHeads = Array.from(d.querySelectorAll('#dataTable th')).map(th => th.textContent.replace(/arrow_\w+/, '').trim());
  assert(objHeads.join('|') === 'Объект|Страна, город|Домов|Помещений|Панелей|Жильцов|SIP-сервер|SIP-учёток|Не на связи|Требуют записи',
    'столбцы: ' + objHeads.join(', '));
  assert(statValue('Объектов') === '7' && statValue('Помещений') === '814' && statValue('Панелей') === '26' && statValue('Серверов SIP') === '3',
    'сводка над таблицей: 7 объектов, 814 помещений, 26 панелей, 3 сервера');
  assert(tblNames()[0] === 'Ивановские дачи' && d.querySelector('#dataTable th[data-col="name"]').getAttribute('aria-sort') === 'ascending',
    'по умолчанию — по имени, по возрастанию (aria-sort): ' + tblNames().slice(0, 3).join(', '));
  click(d.querySelector('[data-tsort="premises"]'), 'сортировка по помещениям');
  assert(tblNames()[0] === 'улица Садовая, дом 12' && d.querySelector('#dataTable th[data-col="premises"]').getAttribute('aria-sort') === 'ascending' &&
    d.querySelector('#dataTable th[data-col="name"]').getAttribute('aria-sort') === 'none', 'сортировка по числу помещений: ' + tblNames()[0]);
  click(d.querySelector('[data-tsort="premises"]'), 'ещё раз — по убыванию');
  assert(tblNames()[0] === 'CityBay (Сити Бэй)' && d.querySelector('#dataTable th[data-col="premises"]').getAttribute('aria-sort') === 'descending',
    'повторное нажатие — по убыванию: ' + tblNames()[0]);
  click(d.querySelector('[data-tsort="name"]'), 'обратно по имени');
  type(d.getElementById('tblSearch'), 'москва');
  assert(tblNames().sort().join('|') === 'CityBay (Сити Бэй)|Отрадное|Раменки-парк' && tblCount() === '(3 из 7)',
    'поиск по городу: ' + tblNames().join(', ') + ' ' + tblCount());
  type(d.getElementById('tblSearch'), 'sip-uk');
  assert(tblNames().join() === 'Baker Street Estate', 'поиск по серверу: ' + tblNames().join(', '));
  type(d.getElementById('tblSearch'), '');
  const ramRow = tblRows().find(tr => tr.cells[0].textContent.includes('Раменки-парк'));
  assert(ramRow.tabIndex === 0 && ramRow.cells[6].textContent === 'sip1.axxonnet.test', 'строка таблицы доступна с клавиатуры');
  click(ramRow, 'строка «Раменки-парк»');
  assert(scopedName() === 'Раменки-парк' && cardType() === 'Объект обслуживания' && cardTitle() === 'Раменки-парк',
    'клик по строке выбирает объект в шапке и открывает его карточку');
  click(d.querySelector('#cardBreadcrumb [data-open-view="objects"]'), 'крошка «Объекты»');
  assert(cardType() === 'Раздел «Объекты»' && scopedName() === 'Раменки-парк' &&
    tblRows().find(tr => tr.cells[0].textContent.includes('Раменки-парк')).textContent.includes('выбран'),
    'крошка «Объекты» ведёт в список, выбранный объект отмечен');
  const cbRow = tblRows().find(tr => tr.cells[0].textContent.includes('CityBay'));
  cbRow.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert(cardTitle() === 'CityBay (Сити Бэй)', 'Enter на строке — как клик: ' + cardTitle());
  scopeTo('Отрадное');
  assert(cardType() === 'Объект обслуживания' && cardTitle() === 'Отрадное' && lastToast().textContent.includes('Показан только объект «Отрадное»'),
    'выбор объекта в шапке открывает его карточку');
  click(d.getElementById('settingsBtn'), 'настройки');
  change(scopeSelect, scopeSelect.value);
  assert(cardTitle() === 'Отрадное', 'повторный выбор того же объекта возвращает к его карточке: ' + cardTitle());

  console.log('— карточка объекта: разделы —');
  const objSecIds = Array.from(d.querySelectorAll('#cardSections > .detail-section')).map(s => s.id).filter(Boolean);
  assert(objSecIds.join(',') === 'objMain,objContract,objSip,objState,objPanels,objAccess,objOps',
    'разделы: Объект, Договор, SIP, Состояние, Панели территории, Доступ, Операции: ' + objSecIds.join(', '));
  assert(listItems('ohouses') === 2 && line('objCountry').startsWith('Россия') && line('objNameMode').includes('задано вручную'),
    '«Объект»: два дома, страна по адресу, имя задано вручную');
  assert(['customer', 'contract', 'contractDate', 'company', 'contractNote'].every(k => !!meta(k)) && meta('contractDate').value === '12.03.2026' &&
    meta('customer').value === 'ООО «СЗ Юрловский»' && meta('contract').value === 'Д-2026/114' && meta('company').value === 'УК «Отрадное-Сервис»',
    '«Договор»: заказчик, номер, дата, УК и примечание');
  assert(!/тариф|подписк|лимит/i.test(d.getElementById('objContract').textContent), 'в «Договоре» нет тарифов, подписок и лимитов');
  change(meta('customer'), '  ООО «Новый заказчик»  ');
  change(meta('contractNote'), 'Подписан на оба дома');
  scopeTo('Раменки-парк');
  scopeTo('Отрадное');
  assert(meta('customer').value === 'ООО «Новый заказчик»' && meta('contractNote').value === 'Подписан на оба дома',
    'поля договора сохраняются, пробелы по краям обрезаны');
  assert(!meta('server') && line('objServer') === 'sip1.axxonnet.test' && !!d.querySelector('#objSip [data-action="change-server"]') &&
    !!d.getElementById('opsServerBtn') && d.getElementById('objRealm').textContent === 'integrator-123.axxoncloud.local' &&
    // Шаг 17: в разделе одно поле — «Куплено SIP-учёток»
    Array.from(d.querySelectorAll('#objSip input')).map(x => x.dataset.meta).join() === 'sipPaid',
    '«SIP»: сервер только для чтения, смена — «Сменить сервер…» (и в «Операциях»), realm только для чтения; правится только «Куплено SIP-учёток»');
  assert(line('objAccounts').startsWith('257') && line('objAccounts').includes('10 панелей') && !line('objAccounts').includes('консьерж'),
    'число SIP-учёток объекта — панели и устройства, постов консьержа нет: ' + line('objAccounts'));
  const stLinks = Array.from(d.querySelectorAll('#objState a[data-fleet]')).map(a => a.dataset.fleet + ':' + a.textContent);
  // Шаг 10 (О4): перевыпущенный пароль 7Б до записи действует — входная
  // группа на связи; «не на связи» в «Отрадном» нет
  assert(stLinks.join(' | ') === 'online:10 панелей | write:2 панели', '«Состояние» — ссылки в парк: ' + stLinks.join(' | '));
  click(d.querySelector('#objState a[data-fleet="write"]'), 'требуют записи');
  assert(fleetRows() === 2 && d.querySelector('.fleet-filter-btn[data-mode="write"]').classList.contains('active') && scopedName() === 'Отрадное',
    'парк — с фильтром «Требуют записи» по «Отрадному»: ' + fleetRows() + ' ' + fleetNames().join(', '));
  scopeTo('Отрадное');
  assert(listItems('opanels') === 1 && listNames('opanels').join() === 'Въезд на территорию' && !!d.querySelector('#objPanels [data-action="add-panel"]'),
    '«Панели территории»: въезд и кнопка добавления');
  assert(line('objKeysLink') === '9 ключей и кодов' && !d.getElementById('objPostsLink'), '«Доступ»: ' + line('objKeysLink') + ', постов консьержа нет');
  click(d.getElementById('objKeysLink'), 'ключи объекта');
  assert(d.querySelector('.tree-tab[data-tab="access"]').classList.contains('active') && accessRows().length === 9, 'ссылка — вкладка «Доступ», 9 ключей и кодов');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  scopeTo('Отрадное');
  const ops = Array.from(d.querySelectorAll('#objOps [data-action]')).map(b => b.dataset.action + ':' + b.textContent.replace(/^(call_\w+|swap_horiz)/, ''));
  assert(ops.join(' | ') === 'merge:Объединить с другим объектом | split-house:Вынести «Юрловский проезд, дом 7А» | split-house:Вынести «Юрловский проезд, дом 7Б» | change-server:Сменить сервер…',
    '«Операции»: объединить, вынести каждый дом и сменить сервер: ' + ops.join(' | '));
  assert(crumbs() === 'Объекты›Отрадное', 'крошки карточки объекта начинаются со ссылки «Объекты»: ' + crumbs());

  console.log('— ручное имя объекта не затирается правкой номера дома (6.5) —');
  scopeTo('улица Садовая, дом 12');
  assert(line('objNameMode').includes('по дому'), 'объект, созданный с домом, называется по дому: ' + line('objNameMode'));
  openByName('house', 'дом 12', inside('улица Садовая'));
  change(meta('num'), '16');
  assert(optionTexts(scopeSelect).some(t => t.endsWith('улица Садовая, дом 16')), 'пока имя не трогали, объект следует за номером дома');
  scopeTo('улица Садовая, дом 16');
  change(d.getElementById('cardName'), 'Садовая, частный дом');
  assert(line('objNameMode').includes('задано вручную'), 'после переименования — «задано вручную»');
  openByName('house', 'дом 16', inside('улица Садовая'));
  change(meta('num'), '18');
  assert(optionTexts(scopeSelect).some(t => t.endsWith('Садовая, частный дом')) && !optionTexts(scopeSelect).some(t => t.includes('дом 18')),
    'номер дома сменён на 18 — ручное имя объекта осталось: ' + optionTexts(scopeSelect).slice(-2).join(', '));

  console.log('— панели территории в дереве «Адреса» и в поиске —');
  change(scopeSelect, '');
  const shelves = Array.from(d.querySelectorAll('#treeContainer .tree-group')).filter(g => (g.dataset.search || '').includes('панели территории'));
  assert(shelves.length === 4, 'четыре полки «Панели территории»: ' + shelves.length);
  const otrShelf = shelves.find(g => g.dataset.search.includes('отрадное'));
  assert(!!otrShelf && nodeText(otrShelf.parentElement.closest('.tree-node')) === 'Юрловский проезд',
    'полка «Отрадного» — у общего для его домов элемента адреса «Юрловский проезд»');
  type(search, 'Въезд на территорию');
  const terrHits = visible('#treeContainer .tree-node[data-type="panel"]');
  assert(terrHits.length === 2 && terrHits.every(li => shelves.includes(li.closest('.tree-group'))) &&
    terrHits.some(li => li.closest('.tree-group') === otrShelf), 'поиск находит панели территории на полках — «Отрадного» и «Раменок»: ' + terrHits.length);
  type(search, 'панели территории');
  assert(visible('#treeContainer .tree-group').filter(g => shelves.includes(g)).length === 4, 'и сами полки находятся по названию');
  type(search, '');
  const objOpts = Array.from(scopeSelect.options).filter(o => o.value && o.value !== 'list');
  const mism = objOpts.map(o => {
    change(scopeSelect, o.value);
    const inStatus = Number((/(\d+) панел/.exec(status()) || [])[1]);
    return byType('panel') === inStatus ? null : o.textContent + ': дерево ' + byType('panel') + ', статус ' + inStatus;
  }).filter(Boolean);
  assert(!mism.length, 'у каждого объекта число панелей в дереве «Адреса» совпадает со строкой состояния' + (mism.length ? ': ' + mism.join('; ') : ''));
  change(scopeSelect, '');
  assert(byType('panel') === 26 && status().includes('26 панелей'), 'и без объекта: 26 = 26');

  console.log('— таблица помещений —');
  assert(!!d.querySelector('#treeContainer .tree-view-row[data-view="premises"]') &&
    d.querySelector('#treeContainer .tree-view-row[data-view="premises"]').textContent.includes('Все помещения — таблица'),
    'в «Адресах» первая строка — «Все помещения — таблица»');
  viewRow('premises');
  const premHeads = Array.from(d.querySelectorAll('#dataTable th')).map(th => th.textContent.replace(/arrow_\w+/, '').trim());
  assert(cardType() === 'Помещения' && tblCount() === '(814)' &&
    premHeads.join('|') === 'Помещение|Дом › подъезд › этаж|Тип|Код вызова|Членов|Устройств|Панелей вызывают|Трубка или монитор|Ключей и кодов',
    'таблица помещений: 814 строк, столбцы ' + premHeads.join(', '));
  assert(Array.from(d.querySelectorAll('#dataTable th')).every(th => th.getAttribute('scope') === 'col' && th.hasAttribute('aria-sort')) &&
    d.getElementById('tblCount').getAttribute('aria-live') === 'polite' && pressed('all'),
    'доступность: th scope="col", aria-sort, итог aria-live, фильтр aria-pressed');
  // Шаг 8: все девять помещений без устройств — без жильцов (нежилые);
  // «вызов никуда» — только где жильцы есть, а устройств нет
  const tfEmpty0 = 9;
  assert(tfCount('nocode') === '· 0' && tfCount('empty') === '· ' + tfEmpty0 && tfCount('nowhere') === '· ' + (9 - tfEmpty0) && tfCount('nocaller') === '· 0' && tfCount('nonliving') === '· 12',
    'плашки с числами: без кода 0, без жильцов ' + tfCount('empty') + ', вызов никуда ' + tfCount('nowhere') + ', никто не вызывает 0, нежилые 12');
  tblFilter('nonliving');
  assert(tblRows().length === 12 && pressed('nonliving') && !pressed('all') && tblCount() === '(12 из 814)', 'фильтр «Нежилые»: ' + tblCount());
  tblFilter('empty');
  assert(tblRows().length === 9 && tblNames().includes('Офис 2') && !tblNames().includes('Офис 1'), 'фильтр «Без жильцов»: ' + tblNames().join(', '));
  tblFilter('nowhere');
  assert(tblRows().length === 0, 'фильтр «Вызов никуда не уйдёт» их не ловит: ' + tblNames().join(', '));
  tblFilter('all');
  scopeTo('Раменки-парк');
  viewRow('premises');
  assert(cardTitle() === 'Все помещения · Раменки-парк' && tblCount() === '(44)', 'таблица следует за выбором объекта: ' + cardTitle() + ' ' + tblCount());
  type(d.getElementById('tblSearch'), 'код 901');
  assert(tblNames().join() === 'Офис 1', 'поиск по коду вызова в таблице: ' + tblNames().join());
  click(tblRows()[0], 'Офис 1');
  assert(cardType() === 'Помещение' && cardTitle() === 'Офис 1', 'строка открывает помещение');
  change(meta('callCode'), '');
  if (modalVisible()) confirmOk();
  viewRow('premises');
  type(d.getElementById('tblSearch'), '');
  assert(tfCount('nocode') === '· 1', 'код вызова стёрт — «Без кода вызова · 1»');
  tblFilter('nocode');
  assert(tblNames().join() === 'Офис 1' && tblRows()[0].cells[3].textContent === 'нет', 'фильтр показывает его, в столбце «нет»');
  tblFilter('all');

  console.log('— таблица жильцов —');
  change(scopeSelect, '');
  peopleTab();
  assert(d.querySelector('#treeContainer .tree-view-row[data-view="residents"]').textContent.includes('Все жильцы — таблица'),
    'во вкладке «Жильцы» первая строка — «Все жильцы — таблица»');
  viewRow('residents');
  const resHeads = Array.from(d.querySelectorAll('#dataTable th')).map(th => th.textContent.replace(/arrow_\w+/, '').trim());
  assert(cardType() === 'Жильцы' && tblCount() === '(804)' && resHeads.join('|') === 'Человек|Email|Помещений|Роли|Устройств|Ключей и кодов|Статус',
    'таблица жильцов: 804, столбцы ' + resHeads.join(', '));
  assert(statValue('Жильцов') === '804' && statValue('Устройств') === '805' && status().includes('805 устройств'),
    'устройства в сводке совпадают со строкой состояния — общее устройство считается один раз');
  assert(tfCount('invited') === '· 1' && tfCount('expired') === '· 1' && tfCount('off') === '· 1' && tfCount('nodevices') === '· 1',
    'плашки: приглашён 1, сроки истекли 1, с отключёнными 1, без устройств 1');
  tblFilter('off');
  assert(tblNames().join() === 'Сидоров Пётр' && tblRows()[0].cells[4].textContent.includes('откл. 1'), 'с отключёнными: ' + tblNames().join());
  tblFilter('invited');
  assert(tblNames().join() === 'Новикова Елена' && tblRows()[0].cells[6].textContent === 'приглашён', 'приглашена, не вошла: ' + tblNames().join());
  tblFilter('expired');
  assert(tblNames().join() === 'Смирнов Олег' && tblRows()[0].cells[6].textContent === 'все сроки истекли', 'все сроки истекли: ' + tblNames().join());
  tblFilter('all');
  scopeTo('Отрадное');
  peopleTab();
  viewRow('residents');
  type(d.getElementById('tblSearch'), 'Иванов');
  assert(tblCount() === '(1 из 247)' && tblRows()[0].cells[2].textContent === '2', 'в «Отрадном» 247 жильцов, у Иванова 2 помещения этого объекта');
  click(tblRows()[0], 'Иванов');
  assert(cardType() === 'Жилец' && cardTitle() === 'Иванов Сергей', 'строка открывает карточку человека');
  assert(crumbs().includes('Отрадное') && !!d.querySelector('#cardBreadcrumb [data-goto]'), 'в крошках человека — ссылки на его объекты: ' + crumbs());
  viewRow('residents');
  type(d.getElementById('tblSearch'), '');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');

  console.log('— точный поиск: «кв 45», «код 45», «45» —');
  change(scopeSelect, '');
  assert(line('searchHint').includes('«кв 45» — по номеру') && line('searchHint').includes('«код 45» — по коду вызова') &&
    search.getAttribute('aria-describedby') === 'searchHint', 'подсказка поиска говорит о «кв 45» и «код 45» — видимым текстом (A5)');
  const premHits = () => visible('#treeContainer .tree-node[data-type="premise"]').map(nodeText);
  const exactHits = () => Array.from(d.querySelectorAll('#treeContainer .tree-node.search-exact')).map(nodeText);
  type(search, 'кв 45');
  assert(premHits().length === 0, '«кв 45»: квартиры 45 в демо нет — 451–454 не подходят: ' + premHits().length);
  type(search, '45');
  assert(premHits().length === 18 && !exactHits().length, 'просто «45» — подстрока: 18 помещений, точных нет');
  type(search, 'кв 451');
  assert(premHits().join() === 'Квартира 451' && exactHits().join() === 'Квартира 451', '«кв 451» — ровно квартира 451, без 1451 и 4511');
  type(search, 'квартира 1');
  assert(premHits().length === 5 && premHits().every(t => /^(Квартира|Flat) 1$/.test(t)), '«квартира 1» — пять квартир с номером 1: ' + premHits().join(', '));
  type(search, 'пом 1');
  assert(premHits().length === 7 && premHits().includes('Офис 1') && premHits().includes('Жилое помещение 1'),
    '«пом 1» — любое помещение с номером 1: ' + premHits().length);
  type(search, 'код 902');
  assert(premHits().join() === 'Офис 2', '«код 902» — помещение с кодом вызова 902: ' + premHits().join());
  type(search, 'код 1');
  assert(premHits().length === 6 && !premHits().includes('Офис 1'), '«код 1» — коды ровно 1, без 10–19 и 901: ' + premHits().length);
  type(search, '1');
  assert(exactHits().length >= 7 && exactHits()[0] === 'Квартира 1' &&
    !!d.querySelector('#treeContainer .tree-node.search-exact:not(.hidden)'), 'просто «1»: точные совпадения отмечены, первое — «Квартира 1»: ' + exactHits().length);
  type(search, '');
  assert(!d.querySelector('#treeContainer .search-exact'), 'очистка поиска снимает отметки');

  console.log('— автоописания нет, есть «Примечание» —');
  openByName('house', 'дом 7А');
  const desc = d.getElementById('cardDesc');
  assert(desc.value === '' && desc.placeholder === 'Примечание — необязательно' && !/помещени|подъезд/.test(desc.value),
    'у дома нет автоописания, поле — «Примечание — необязательно»');
  change(desc, 'Ключи от щитовой — у консьержа');
  openByName('house', 'дом 7Б');
  openByName('house', 'дом 7А');
  assert(desc.value === 'Ключи от щитовой — у консьержа' && tip(liByName('house', 'дом 7А')).includes('Ключи от щитовой'),
    'примечание сохраняется и видно в подсказке строки дерева');
  change(desc, '   ');
  assert(desc.value === '' && !tip(liByName('house', 'дом 7А')).includes('Ключи'), 'пустое примечание удаляется');

  console.log('— роли: «Смотреть как» в меню «Демо» —');
  click(d.getElementById('demoBtn'), 'Демо');
  const roleItems = Array.from(d.querySelectorAll('.node-dropdown.open [role="menuitemradio"]'));
  assert(d.querySelector('.node-dropdown.open').textContent.includes('Смотреть как') &&
    // Шаг 10: под ролями — пояснения (span.sub), имя роли — без них
    roleItems.map(b => b.childNodes[1].textContent.trim()).join(' | ') ===
      'Администратор облака | Администратор интегратора, sip.manage | Только просмотр, sip.view' &&
    roleItems[0].getAttribute('aria-checked') === 'true', 'в меню «Демо» три роли, выбрана «Администратор облака»');
  assert(d.getElementById('roleBadge').classList.contains('hidden'), 'у администратора облака плашки роли нет');
  click(d.body, 'закрыть меню');

  service('role-integrator');
  assert(!d.getElementById('roleBadge').classList.contains('hidden') && d.getElementById('roleBadge').textContent.includes('Интегратор · sip.manage'),
    'интегратор: плашка роли в шапке');
  assert(d.getElementById('settingsBtn').style.display === 'none', 'интегратор: кнопки «Настройки» нет');
  scopeTo('Отрадное');
  assert(!meta('server') && line('objServer') === 'sip1.axxonnet.test' && line('objSip').includes('меняет администратор облака') &&
    !meta('customer').disabled, 'интегратор: сервер объекта только для чтения, договор правится');
  openPanel('Въезд на территорию');
  const modelsLink = d.querySelector('#cardSections [data-set="models"]');
  assert(!!modelsLink && modelsLink.getAttribute('aria-disabled') === 'true' && !meta('level').disabled, 'интегратор: панель правится, справочник моделей закрыт');
  click(modelsLink, 'справочник моделей');
  assert(cardTitle() !== 'Настройки установки' && lastToast().textContent.includes('Только для администратора облака'),
    'переход в «Настройки установки» — отказ с объяснением');
  assert(!d.getElementById('addButton').hasAttribute('aria-disabled'), 'интегратор: «Добавить» доступно');

  service('role-viewer');
  const badge = d.getElementById('roleBadge');
  assert(!badge.classList.contains('hidden') && badge.textContent.includes('Только просмотр · sip.view'), 'просмотр: плашка «Только просмотр · sip.view»');
  assert(!!d.getElementById('roleNote') && line('roleNote').includes('нужно право sip.manage'),
    'в карточке — «Только просмотр … нужно право sip.manage»');
  const editable = Array.from(d.querySelectorAll('#cardSections input, #cardSections select, #cardSections textarea'))
    .filter(el => !el.disabled && !el.matches('.section-search-input'));
  assert(!editable.length, 'все поля карточки панели недоступны: ' + editable.map(e => e.id || e.className).join(', '));
  assert(d.getElementById('cardName').readOnly && d.getElementById('cardDesc').readOnly, 'имя и примечание — только чтение');
  const locked = Array.from(d.querySelectorAll('#cardSections .section-action, #cardSections .readout-btn[data-action]'))
    .filter(b => b.getAttribute('aria-disabled') === 'true');
  assert(locked.length > 0 && locked.every(b => b.title === 'Нужно право sip.manage'), 'кнопки изменения недоступны с подсказкой: ' + locked.length);
  const check = d.querySelector('#cardSections [data-action="check-status"]');
  assert(!!check && check.getAttribute('aria-disabled') !== 'true', '«Проверить связь» остаётся доступной');
  click(check, 'проверить связь');
  assert(!lastToast().textContent.includes('Нужно право'), 'и работает без sip.manage: ' + lastToast().textContent);
  const panelLevel = meta('level').value;
  change(meta('level'), '5');
  assert(lastToast().textContent.includes('Нужно право sip.manage'), 'правка поля без права — отказ: ' + lastToast().textContent);
  openPanel('Въезд на территорию');
  assert(meta('level').value === panelLevel, 'значение не изменилось');
  const addBtn = d.getElementById('addButton');
  assert(addBtn.getAttribute('aria-disabled') === 'true', '«Добавить» недоступна');
  click(addBtn, 'добавить');
  assert(!modalVisible() && lastToast().textContent.includes('Нужно право sip.manage'), 'нажатие «Добавить» объясняет, чего не хватает: ' + modalVisible() + ' ' + lastToast().textContent);
  const terr = liByName('panel', 'Въезд на территорию');
  click(terr.querySelector(':scope > .node-content .btn-more'), 'меню панели');
  const delItem = d.querySelector('.node-dropdown.open [data-action="delete-node"]');
  assert(!!delItem && delItem.getAttribute('aria-disabled') === 'true', 'в меню узла «Удалить» недоступно');
  click(delItem, 'удалить');
  assert(!!liByName('panel', 'Въезд на территорию') && lastToast().textContent.includes('Нужно право sip.manage'), 'и не удаляет');
  scopeTo('Отрадное');
  assert(!meta('server') && !!d.getElementById('objServer') && meta('customer').disabled, 'просмотр: карточка объекта только для чтения');
  click(d.querySelector('#objState a[data-fleet="online"]'), 'на связи');
  assert(fleetRows() === 10, 'переходы работают: парк «на связи» — 10 панелей');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  change(scopeSelect, 'list');
  assert(tblRows().length === 7 && cardType() === 'Раздел «Объекты»', 'таблицы работают и в просмотре');
  type(search, 'код 1021');
  assert(visible('#treeContainer .tree-node[data-type="premise"]').map(nodeText).join() === 'Квартира 1021', 'поиск работает и в просмотре');
  type(search, '');
  peopleTab();
  openPerson('Иванов Сергей');
  const memberDel = d.querySelector('#cardSections [data-people="member-delete"]');
  assert(!!memberDel && memberDel.getAttribute('aria-disabled') === 'true', 'в карточке человека удаление членства недоступно');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  service('service-export');
  assert(modalVisible(), 'служебная выгрузка доступна в любой роли — это режим демо');
  cancelModal();
  service('role-cloud');
  assert(d.getElementById('roleBadge').classList.contains('hidden') && d.getElementById('settingsBtn').style.display !== 'none' &&
    !d.getElementById('addButton').hasAttribute('aria-disabled'), 'обратно администратор облака: всё доступно');

  console.log('— выгрузка: пароли скрыты, «Показать пароли» —');
  let copied = null;
  Object.defineProperty(w.navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { copied = t; return Promise.resolve(); } } });
  service('service-export');
  const provArea = d.getElementById('provCommands');
  const showBox = d.getElementById('provShow');
  const pwOf = (t) => (t.match(/"password":"[^"]*"/g) || []);
  assert(!!showBox && !showBox.checked && d.querySelector('label[for="provShow"]').textContent.includes('Показать пароли') &&
    pwOf(provArea.value).every(p => p === '"password":"••••••••"' || p.includes('показан один раз')) && provArea.value.includes('# Пароли скрыты'),
    'по умолчанию пароли скрыты, переключатель «Показать пароли» выключен');
  click(d.getElementById('provCopy'), 'копировать');
  await sleep(20);
  assert(copied && pwOf(copied).length > 0 && pwOf(copied).every(p => p === '"password":"••••••••"' || p.includes('показан один раз')) &&
    lastToast().textContent.includes('пароли скрыты'), 'копия без показа — без паролей');
  showBox.checked = true;
  showBox.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert(pwOf(provArea.value).length > 0 && !pwOf(provArea.value).some(p => p.includes('•')) && provArea.value.includes('# Пароли показаны'),
    '«Показать пароли» открывает их в тексте');
  click(d.getElementById('provCopy'), 'копировать');
  await sleep(20);
  assert(!pwOf(copied).some(p => p.includes('•')) && lastToast().textContent.includes('вместе с паролями'), 'после показа копия — с паролями');
  cancelModal();
  service('service-export');
  assert(!d.getElementById('provShow').checked && d.getElementById('provCommands').value.includes('# Пароли скрыты'),
    'при новом открытии пароли снова скрыты');
  cancelModal();
  delete w.navigator.clipboard;

  console.log('— доступность: кнопки, подписи полей —');
  const untyped = Array.from(d.querySelectorAll('button')).filter(b => b.getAttribute('type') !== 'button');
  assert(!untyped.length, 'у всех кнопок type="button": без него ' + untyped.length);
  scopeTo('Отрадное');
  const objUnlabeled = Array.from(d.querySelectorAll('#cardSections input, #cardSections select, #cardSections textarea')).filter(el =>
    !el.getAttribute('aria-label') && !(el.id && d.querySelector('label[for="' + el.id + '"]')) && !el.closest('label'));
  assert(!objUnlabeled.length, 'у полей карточки объекта есть подпись: без неё ' + objUnlabeled.map(e => e.id || e.className).join(', '));

  // ===== Шаг 6: большой дом — мастер, импорт и экспорт CSV, массовые действия. Демо — после сброса =====
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  // Загрузки файлов: Blob ловится в URL.createObjectURL, имя — в клике по ссылке
  const downloads = [];
  w.URL.createObjectURL = (blob) => { downloads.push({ blob: blob, name: '' }); return 'blob:test/' + downloads.length; };
  w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function() { if (downloads.length) downloads[downloads.length - 1].name = this.download; };
  const lastFile = async () => {
    const x = downloads[downloads.length - 1];
    if (!x) return { name: '', text: '', bom: false, lines: [] };
    const bytes = new Uint8Array(await x.blob.arrayBuffer());
    const text = await x.blob.text();
    return { name: x.name, text: text, bom: bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF,
      lines: text.split('\r\n').filter(Boolean) };
  };
  const wzStep = () => { const el = d.getElementById('wzStep'); return el ? Number(el.dataset.step) : -1; };
  const wzTo = (n) => { for (let i = 0; i < 10 && wzStep() !== n && wzStep() !== -1; i++) click(d.getElementById(wzStep() < n ? 'wzNext' : 'wzBack'), 'шаг ' + n); };
  const wzNext = () => click(d.getElementById('wzNext'), 'Далее');
  const wzErr = () => line('wzErr');
  const wzRows = () => Array.from(d.querySelectorAll('#wzEntrTable tbody tr')).map(tr => Array.from(tr.cells).map(c => c.textContent).join(' | '));
  const wzCreate = () => d.getElementById('wzCreate');
  const optionOf = (id, test) => Array.from(d.getElementById(id).options).find(o => test(o.textContent));
  const ioBtn = (io, tbl) => d.querySelector('#cardSections [data-tbl-io="' + io + '"][data-tbl="' + tbl + '"]');
  const bulkCount = () => line('bulkCount');
  const bulkBar = () => d.getElementById('bulkBar');
  const bulkBtn = (act) => d.querySelector('#bulkBar [data-bulk-act="' + act + '"]');
  const bulkRes = () => line('bulkResult');
  const markRow = (tr) => click(tr && tr.querySelector('.row-check'), 'флажок строки');
  const fleetRow = (name, objName) => Array.from(d.querySelectorAll('#fleetBody tr'))
    .find(tr => fleetName(tr) === name && (!objName || fleetObj(tr) === objName)) || null;
  const tblRow = (name) => tblRows().find(tr => tr.cells[0].textContent.replace(/^[a-z_]+/, '').trim() === name) || null;
  const impText = (text) => { d.getElementById('impText').value = text; click(d.getElementById('impCheck'), 'Проверить'); };
  const impCounts = () => line('impCounts');
  const impStatuses = () => Array.from(d.querySelectorAll('#impTable tbody tr')).map(tr => tr.dataset.status);
  const impRowText = (i) => { const tr = d.querySelectorAll('#impTable tbody tr')[i]; return tr ? tr.lastElementChild.textContent : ''; };

  console.log('— шаг 6: в шапке «Все объекты», список — пункт меню —');
  assert(scopeSelect.options[0].textContent === 'Все объекты' && scopeSelect.options[0].value === '' &&
    scopeSelect.options[1].textContent === 'Все объекты — список' && scopeSelect.options[1].value === 'list' && scopeSelect.value === '',
    'при всех объектах в шапке «Все объекты», второй пункт — «Все объекты — список»');
  scopeTo('Отрадное');
  change(scopeSelect, '');
  assert(scopeSelect.value === '' && lastToast().textContent.includes('Показаны все объекты') && cardType() !== 'Раздел «Объекты»',
    '«Все объекты» снимает выбор, список не открывает: ' + cardType());
  change(scopeSelect, 'list');
  assert(cardType() === 'Раздел «Объекты»' && scopeSelect.value === '' && scopeSelect.options[scopeSelect.selectedIndex].textContent === 'Все объекты',
    '«Все объекты — список» открывает список, а в шапке остаётся «Все объекты»');

  console.log('— мастер «Новый дом»: где вызывается, шаги, фокус —');
  const jurl = liByName('addr', 'Юрловский проезд');
  click(jurl.querySelector(':scope > .node-content .btn-more'), 'меню');
  assert(!!d.querySelector('.node-dropdown.open [data-action="add-house-wizard"]') &&
    d.querySelector('.node-dropdown.open [data-action="add-house-wizard"]').textContent.includes('Новый дом — мастер'),
    'в меню элемента адреса — «Новый дом — мастер»');
  click(d.body, 'закрыть меню');
  openByName('addr', 'Юрловский проезд');
  assert(!!action('add-house-wizard'), 'в карточке элемента адреса — кнопка мастера');
  click(d.getElementById('addButton'), 'Добавить');
  assert(!!d.querySelector('.node-dropdown.open [data-action="add-house-wizard"]'), 'и в «Добавить», когда выбран элемент адреса');
  click(d.querySelector('.node-dropdown.open [data-action="add-house-wizard"]'), 'мастер');
  const housesBefore = byType('house');
  const premisesBefore = byType('premise');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Новый дом — мастер' && line('wzStepTitle') === 'Шаг 1 из 6. Адрес и объект' &&
    count('#modalBody .wz-steps li') === 6 && d.querySelector('#modalBody .wz-steps li[aria-current="step"]').textContent.includes('Адрес и объект'),
    'шесть шагов, у каждого номер и название: ' + line('wzStepTitle'));
  assert(d.activeElement && d.activeElement.id === 'wz-hp-num' && d.getElementById('wzBack').disabled && !!d.getElementById('wzNext'),
    'фокус на первом поле, «Назад» на первом шаге недоступно');
  wzNext();
  assert(wzStep() === 0 && wzErr().includes('Нужно поле «Номер»'), 'без номера дома дальше нельзя: ' + wzErr());
  type(d.getElementById('wz-hp-num'), '7А');
  wzNext();
  assert(wzStep() === 0 && wzErr().includes('уже есть «дом 7А»'), 'имя дома — по правилу окна «Новый дом»: ' + wzErr());
  type(d.getElementById('wz-hp-num'), '9');
  // Шаг 8: на Юрловском уже дома «Отрадного» — он по умолчанию; здесь нужен новый объект
  assert(d.getElementById('wzObject').value !== '' && line('wzObjectsHere').includes('«Отрадное»'), 'по умолчанию — объект, чьи дома уже на улице');
  pickObj('wz', '');
  wzNext();
  assert(wzStep() === 1 && line('wzStepTitle') === 'Шаг 2 из 6. Подъезды и этажи' && d.activeElement.id === 'wzEntrances',
    '«Далее» — шаг 2, фокус на первом поле');

  console.log('— мастер: подъезды, этажи и квартиры — проверки —');
  const wzSet = (vals) => Object.keys(vals).forEach(id => type(d.getElementById(id), vals[id]));
  wzSet({ wzEntrances: '0' });
  wzNext();
  assert(wzStep() === 1 && wzErr().includes('Подъездов — целое число от 1 до 50'), 'подъездов 0 — ошибка: ' + wzErr());
  wzSet({ wzEntrances: '3', wzFloorFrom: '1', wzFloorTo: '10', wzEntry: '11' });
  wzNext();
  assert(wzErr().includes('Этаж входа — один из этажей подъезда'), 'этаж входа вне этажей — ошибка: ' + wzErr());
  wzSet({ wzEntry: '1', wzFloorTo: 'десять' });
  wzNext();
  assert(wzErr().includes('Этажи «по»') && wzErr().includes('Уровень — целое число'), 'этаж — по правилу окна «Новый этаж»: ' + wzErr());
  wzSet({ wzFloorTo: '10', wzNoFlat: '1, 12' });
  wzNext();
  assert(wzErr().includes('«12» не подходит'), 'этаж без квартир вне подъезда — ошибка: ' + wzErr());
  wzSet({ wzNoFlat: '1', wzPerFloor: '31' });
  wzNext();
  assert(wzErr().includes('от 0 до 30'), 'квартир на этаже больше 30 — ошибка: ' + wzErr());
  wzSet({ wzEntrances: '50', wzPerFloor: '30' });
  wzNext();
  assert(wzStep() === 1 && wzErr().includes('не больше 2000 помещений, а получается 13500'), 'лимит 2000 помещений за раз: ' + wzErr());
  wzSet({ wzEntrances: '3', wzPerFloor: '4' });
  change(d.getElementById('wzPerMode'), 'each');
  assert(count('#modalBody [data-wz-per]') === 3 && d.getElementById('wzPer-2').value === '4' &&
    d.querySelector('label[for="wzPer-2"]').textContent === 'Подъезд 3', '«Своё в каждом подъезде» — по полю на подъезд');
  type(d.getElementById('wzPer-2'), '2');
  wzNext();
  assert(wzStep() === 2 && line('wzStepTitle') === 'Шаг 3 из 6. Нумерация и коды', 'шаг 3 — нумерация и коды');
  wzNext();
  assert(wzStep() === 3 && line('wzStepTitle') === 'Шаг 4 из 6. Нежилые помещения', 'шаг 4 — нежилые');
  wzSet({ wzCommercial: '2', wzParking: '2001', wzStorage: '10', wzStorageLevel: '-2' });
  wzNext();
  assert(wzStep() === 3 && wzErr().includes('Машиномест — целое число от 0 до 2000'), 'машиномест больше лимита — ошибка: ' + wzErr());
  wzSet({ wzParking: '20' });
  wzNext();
  assert(wzStep() === 4 && d.getElementById('wzEntrancePanels').checked && !d.getElementById('wzTerritory').checked &&
    !!d.querySelector('label[for="wzEntrancePanels"]') && !!d.querySelector('label[for="wzTerritory"]'),
    'шаг 5: по панели на подъезд — включено, панель территории — нет');
  wzNext();

  console.log('— мастер: предпросмотр — сколько, номера, коды, панели —');
  assert(wzStep() === 5 && line('wzStepTitle') === 'Шаг 6 из 6. Предпросмотр' && d.getElementById('wzPreview').getAttribute('aria-live') === 'polite',
    'шаг 6 — предпросмотр, aria-live');
  assert(line('wzSummary').includes('в новом объекте «Юрловский проезд, дом 9»') &&
    line('wzSummary').includes('3 подъезда, этажей в подъезде: 10 (всего во всех подъездах — 30), отдельных уровней: 2 (паркинг, кладовые), 90 квартир, ' +
      'офис — 6, машиноместо — 20, кладовая — 10; всего 126 помещений; 3 панели'),
    'сколько чего создастся: ' + line('wzSummary'));
  assert(wzRows().join(' / ') === 'Подъезд 1 | 36 | 1 … 36 | 1 … 36 / Подъезд 2 | 36 | 37 … 72 | 37 … 72 / Подъезд 3 | 18 | 73 … 90 | 73 … 90',
    'сквозная нумерация, в подъезде 3 по 2 квартиры: ' + wzRows().join(' / '));
  assert(line('wzExamples').includes('квартира 1 → 1') && line('wzExamples').includes('квартира 90 → 90'), 'примеры кодов: ' + line('wzExamples'));
  assert(line('wzPanels').includes('«Дверь: Подъезд 1» — подъезд «Подъезд 1»') && line('wzPanels').includes('«Дверь: Подъезд 3» — подъезд «Подъезд 3»'),
    'панели на подъезд с зоной «подъезд»: ' + line('wzPanels'));
  assert(!!d.getElementById('wzNoConflicts') && !wzCreate().disabled && d.activeElement === wzCreate(), 'конфликтов нет — «Создать» доступно и в фокусе');
  assert(byType('house') === housesBefore && byType('premise') === premisesBefore, 'предпросмотр ничего не создал');
  wzTo(2);
  change(d.getElementById('wzNumbering'), 'entrance');
  wzTo(5);
  assert(wzRows().join(' / ') === 'Подъезд 1 | 36 | 1-1 … 1-36 | 1 … 36 / Подъезд 2 | 36 | 2-1 … 2-36 | 1 … 36 / Подъезд 3 | 18 | 3-1 … 3-18 | 1 … 18' &&
    !!d.getElementById('wzNoConflicts'), 'своя нумерация в подъезде: номер «подъезд-квартира», код — по квартире; у каждой двери свой подъезд — конфликтов нет');
  wzTo(4);
  d.getElementById('wzTerritory').checked = true;
  wzTo(5);
  assert(!!d.getElementById('wzConflicts') && line('wzConflicts').includes('Конфликты кодов вызова: 36') &&
    line('wzConflicts').includes('панель «Въезд на территорию»: код 1 — «Квартира 1-1»') && wzCreate().disabled &&
    d.activeElement.id === 'wzBack', 'панель территории на весь дом: коды подъездов совпали — «Создать» недоступно: ' + line('wzConflicts').slice(0, 120));
  click(wzCreate(), 'Создать при конфликте');
  assert(modalVisible() && byType('house') === housesBefore, 'нажатие на недоступное «Создать» ничего не создаёт');
  wzTo(2);
  change(d.getElementById('wzNumbering'), 'house');
  change(d.getElementById('wzScheme'), 'prefix');
  assert(!!d.getElementById('wzPrefix'), 'схема «префикс дома + номер» — появилось поле префикса');
  wzNext();
  assert(wzStep() === 2 && wzErr().includes('Префикс дома — от одной до трёх цифр'), 'без префикса дальше нельзя: ' + wzErr());
  type(d.getElementById('wzPrefix'), '7');
  wzTo(5);
  assert(wzRows().join(' / ') === 'Подъезд 1 | 36 | 1 … 36 | 701 … 736 / Подъезд 2 | 36 | 37 … 72 | 737 … 772 / Подъезд 3 | 18 | 73 … 90 | 773 … 790' &&
    !!d.getElementById('wzNoConflicts') && !wzCreate().disabled, 'префикс 7, номер добит нулями: 1 → 701; конфликтов нет: ' + wzRows().join(' / '));
  cancelModal();
  assert(!modalVisible() && byType('house') === housesBefore, 'отмена мастера — дома нет');

  console.log('— мастер: конфликты с домами объекта и кодами доступа (консьержа нет — шаг 16) —');
  change(scopeSelect, '');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  assert(line('wzStepTitle') === 'Шаг 1 из 6. Адрес и объект' && objPicked('wz').includes('«Отрадное»') &&
    !d.getElementById('wz-hp-num').value, 'мастер открыт заново — черновик чистый, объект по умолчанию — «Отрадное»');
  type(d.getElementById('wz-hp-num'), '9');
  pickObj('wz', t => t.includes('«Отрадное»'));
  // Шаг 9: мастер сам предлагает префикс — здесь схему возвращают руками
  wzTo(2);
  change(d.getElementById('wzScheme'), 'number');
  wzTo(5);
  assert(line('wzSummary').includes('в объекте «Отрадное»') && line('wzSummary').includes('4 подъезда, этажей в подъезде: 9 (всего во всех подъездах — 36), 144 квартиры') &&
    line('wzSummary').includes('4 панели'), 'по умолчанию: 4 подъезда × 9 этажей × 4 квартиры: ' + line('wzSummary'));
  assert(line('wzConflicts').includes('Конфликты кодов вызова: 46') &&
    line('wzConflicts').includes('панель «Въезд на территорию»: код 111 — «Квартира 111» (Юрловский проезд, дом 7А), «Квартира 111» (Юрловский проезд, дом 9)') &&
    line('wzConflicts').includes('и ещё 38') && wzCreate().disabled,
    'на въезде объекта коды совпали с домами 7А и 7Б (30 + 16) — «Создать» недоступно: ' + line('wzConflicts').slice(0, 60));
  assert(line('wzPanels').includes('«Дверь: Подъезд 1 (дом 9)»'), 'в объекте с другими домами к имени панели — имя дома: ' + line('wzPanels'));
  wzTo(2);
  type(d.getElementById('wzStart'), '7500');
  wzTo(5);
  assert(!!d.getElementById('wzNoConflicts') && line('wzWarnings').includes('код доступа 7531') && line('wzWarnings').includes('создать можно') &&
    !wzCreate().disabled, 'код вызова совпал с кодом доступа — только предупреждение: ' + line('wzWarnings'));
  wzTo(0);
  pickObj('wz', t => t.includes('CityBay'));
  wzTo(2);
  type(d.getElementById('wzStart'), '700');
  wzTo(5);
  assert(!line('wzConflicts').includes('консьерж') && !line('wzConflicts').includes('код 701 у «Квартира 701»'),
    'кода консьержа больше нет — код 701 в CityBay свободен: ' + line('wzConflicts').slice(0, 80));
  wzTo(0);
  pickObj('wz', t => t.includes('«Отрадное»'));
  wzTo(2);
  type(d.getElementById('wzStart'), '1');
  change(d.getElementById('wzScheme'), 'prefix');
  type(d.getElementById('wzPrefix'), '7');
  wzTo(5);
  assert(!!d.getElementById('wzNoConflicts') && !wzCreate().disabled && wzRows()[3] === 'Подъезд 4 | 36 | 109 … 144 | 7109 … 7144',
    'префикс 7 развёл коды с домами 7А и 7Б: ' + wzRows()[3]);

  console.log('— мастер: «Создать» — одним действием, итог со ссылками —');
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  type(d.getElementById('wz-hp-num'), '9');
  pickObj('wz', t => t.includes('«Отрадное»'));
  wzTo(2);
  change(d.getElementById('wzScheme'), 'prefix');
  type(d.getElementById('wzPrefix'), '7');
  wzTo(5);
  click(wzCreate(), 'Создать');
  assert(line('wzDone').includes('Создано: дом «Юрловский проезд, дом 9» в объекте «Отрадное», 4 подъезда, этажей в подъезде: 9 (всего во всех подъездах — 36), 144 помещения, 4 панели (SIP-номера ') &&
    line('wzDone').includes('нужно записать: новая панель'), 'итог «создано: …»: ' + line('wzDone'));
  assert(!!d.getElementById('wzOpenHouse') && !!d.getElementById('wzOpenTable') && d.activeElement.id === 'wzOpenHouse' &&
    byType('house') === housesBefore + 1, 'в итоге — ссылки на дом и на таблицу помещений дома');
  click(d.getElementById('wzOpenTable'), 'таблица помещений дома');
  assert(!modalVisible() && cardType() === 'Помещения' && tblCount() === '(144 из 389)' && d.getElementById('tblSearch').value === 'Юрловский проезд, дом 9 ›' &&
    scopedName() === 'Отрадное', 'таблица помещений дома: 144 из 389 в «Отрадном»: ' + tblCount());
  assert(tblRows()[0].cells[3].textContent === '7001', 'код по схеме: квартира 1 → 7001: ' + tblRows()[0].cells[3].textContent);
  openFleet();
  assert(fleetRows() === 14 && [1, 2, 3, 4].every(e => fleetNames().includes('Дверь: Подъезд ' + e + ' (дом 9)')),
    'в парке «Отрадного» 14 панелей: было 10, четыре новые — по одной на подъезд: ' + fleetRows());
  openPanel('Дверь: Подъезд 1 (дом 9)');
  assert(line('writeLine').includes('нужно записать: новая панель') && /^\d+$/.test(readonlySip()) && meta('level').value === '1',
    'панель подъезда: SIP-номер от сервера, «нужно записать: новая панель», этаж входа: ' + readonlySip());
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  scopeTo('Раменки-парк');
  click(action('add-house-wizard'), 'мастер из объекта');
  assert(modalVisible() && d.getElementById('wzObject').value !== '' &&
    objPicked('wz').includes('Раменки-парк') &&
    line('wzStep').includes('Мичуринский проспект'), 'из карточки объекта: объект выбран, дом — там, где стоят его дома');
  type(d.getElementById('wz-hp-num'), '16');
  wzNext();
  wzSet({ wzEntrances: '10', wzFloorFrom: '1', wzFloorTo: '25', wzPerFloor: '8' });
  wzNext();
  assert(wzStep() === 2, 'ровно 2000 квартир — можно');
  wzNext();
  wzSet({ wzParking: '1' });
  wzNext();
  assert(wzStep() === 3 && wzErr().includes('не больше 2000 помещений, а получается 2001'), 'с машиноместом — 2001, больше лимита: ' + wzErr());
  cancelModal();

  console.log('— экспорт CSV: то, что видно, формат импорта, без секретов —');
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  scopeTo('Раменки-парк');
  viewRow('premises');
  type(d.getElementById('tblSearch'), '');
  tblFilter('nonliving');
  click(ioBtn('export', 'premises'), 'экспорт помещений');
  let f = await lastFile();
  assert(f.name === 'помещения — Раменки-парк.csv' && f.bom && f.lines[0] === 'дом;подъезд;этаж;номер;тип;код;трубка или монитор' && f.lines.length === 13,
    'экспорт помещений: с фильтром «Нежилые» — 12 строк, заголовки как у импорта, UTF-8 с BOM: ' + f.name + ', ' + f.lines.length);
  assert(f.lines.includes('"дом 14, корп. 2";Подъезд 1;1;1;Офис;901;') && f.lines.includes('"дом 14, корп. 2";;-1;115;Машиноместо;115;'),
    'строки: дом, подъезд, этаж-уровень, номер, тип, код, трубка или монитор (пусто — нет); запятая в имени дома — в кавычках: ' + f.lines[1]);
  assert(lastToast().textContent.includes('Выгружено строк: 12'), 'тост: ' + lastToast().textContent);
  tblFilter('all');
  type(d.getElementById('tblSearch'), 'код 901');
  click(ioBtn('export', 'premises'), 'экспорт с поиском');
  f = await lastFile();
  assert(f.lines.length === 2 && f.lines[1].includes(';Офис;901'), 'экспорт учитывает поиск: ' + f.lines.slice(1).join(' / '));
  type(d.getElementById('tblSearch'), '');
  click(ioBtn('export', 'premises'), 'экспорт всех помещений');
  const premisesCsv = (await lastFile()).text;
  peopleTab();
  viewRow('residents');
  type(d.getElementById('tblSearch'), 'office1');
  click(ioBtn('export', 'residents'), 'экспорт жильцов');
  f = await lastFile();
  assert(f.name === 'жильцы — Раменки-парк.csv' && f.lines[0] === 'email;имя;помещение;роль;с;по' && f.lines.length === 2 &&
    f.lines[1] === 'office1@ramenki-park.ru;;"дом 14, корп. 2 / Офис 1";владелец;;',
    'экспорт жильцов: членства видимых людей в помещениях объекта: ' + f.lines[1]);
  type(d.getElementById('tblSearch'), '');
  click(ioBtn('export', 'residents'), 'экспорт всех жильцов');
  const residentsCsv = (await lastFile()).text;
  assert(residentsCsv.split('\r\n').filter(Boolean).length > 30, 'жильцы «Раменки-парк» выгружены целиком: ' + residentsCsv.split('\r\n').filter(Boolean).length);
  openFleet();
  click(d.querySelector('.fleet-filter-btn[data-mode="online"]'), 'на связи');
  click(ioBtn('export', 'fleet'), 'экспорт парка');
  f = await lastFile();
  assert(f.name === 'панели — Раменки-парк.csv' && f.lines[0] === 'панель;объект;место;уровень;тип;зона;sip;адрес;модель;вызывает;связь;запись' &&
    f.lines.length === fleetRows() + 1 && !/парол|логин|password/i.test(f.text), 'экспорт парка: видимые строки, без паролей и логинов: ' + (f.lines.length - 1));
  click(d.querySelector('.fleet-filter-btn[data-mode="all"]'), 'все');
  service('service-export');
  const pw = (/"password":"([^"•]+)"/.exec(d.getElementById('provCommands').value) || [])[1];
  cancelModal();
  click(ioBtn('export', 'fleet'), 'экспорт всего парка');
  f = await lastFile();
  assert(f.lines.length === fleetRows() + 1 && (!pw || !f.text.includes(pw)), 'и при показанных в выгрузке паролях их в CSV нет');

  console.log('— импорт помещений: шаблон, разделитель, порядок колонок, ошибки —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  viewRow('premises');
  const entrBefore = byType('entrance');
  click(ioBtn('import', 'premises'), 'импорт помещений');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Импорт помещений из CSV · Раменки-парк' &&
    d.getElementById('impFile').getAttribute('accept') === '.csv,text/csv' && line('modalBody').includes('Из Excel: Файл → Сохранить как → CSV UTF-8') &&
    d.activeElement.id === 'impText' && d.getElementById('impOk').disabled && d.getElementById('impErrors').hidden,
    'окно импорта: файл или текст, строка про Excel, «Импортировать» недоступно');
  click(d.getElementById('impTemplate'), 'шаблон');
  f = await lastFile();
  assert(f.name === 'шаблон — помещения.csv' && f.lines[0] === 'дом;подъезд;этаж;номер;тип;код;трубка или монитор' && f.lines.length === 3 &&
    f.lines[2].includes('-1 Паркинг'), 'шаблон: заголовки и две строки для примера: ' + f.lines.join(' / '));
  impText('');
  assert(line('impErr').includes('Файл пустой'), 'пусто — ошибка: ' + line('impErr'));
  impText('дом;номер;тип\nдом 14, корп. 2;1;Квартира');
  assert(line('impErr').includes('Нет колонки «этаж»') && d.getElementById('impOk').disabled, 'нет обязательной колонки — ошибка: ' + line('impErr'));
  const H = '"дом 14, корп. 2"';
  impText(['номер,тип,дом,этаж,подъезд,код,примечание',
    '101,Квартира,' + H + ',1,Подъезд 2,5001,',
    '102,Квартира,' + H + ',1,Подъезд 2,5002,',
    '33,Квартира,' + H + ',9,Подъезд 1,5003,',
    '1,Квартира,' + H + ',2,Подъезд 1,1,',
    '2,Квартира,' + H + ',2,Подъезд 1,77,',
    '3,Квартира,' + H + ',3,Подъезд 1,3,',
    '34,Квартира,' + H + ',9,Подъезд 1,5,',
    '121,Машиноместо,' + H + ',−1,,,',
    '1,Квартира,дом 99,1,Подъезд 1,9901,',
    '35,Квартира,' + H + ',пятый,Подъезд 1,35,',
    '36,Дворец,' + H + ',9,Подъезд 1,36,',
    '33,Квартира,' + H + ',9,Подъезд 1,5004,',
    '37,Квартира,' + H + ',9,Подъезд 1,1234567,'].join('\r\n'));
  assert(line('impPreview').includes('Разделитель «,», строк: 13'), 'разделитель «,» определён сам, порядок колонок — по заголовкам, лишняя колонка не мешает');
  assert(impStatuses().join() === 'add,add,add,same,update,error,error,add,error,error,error,error,error',
    'статусы строк: ' + impStatuses().join());
  assert(impCounts().includes('добавится: 4') && impCounts().includes('обновится: 1') && impCounts().includes('без изменений: 1') &&
    impCounts().includes('ошибок: 7') && impCounts().includes('будет создано подъездов: 1, этажей: 1'), 'счётчики: ' + impCounts());
  assert(impRowText(0).includes('будет создан подъезд «Подъезд 2»'), 'новый подъезд — пометка: ' + impRowText(0));
  assert(impRowText(4).includes('код 2 → 77'), 'смена кода у существующего — «обновится»: ' + impRowText(4));
  assert(impRowText(5).includes('переносить помещения импортом нельзя'), 'помещение в другом месте — ошибка: ' + impRowText(5));
  assert(impRowText(6).includes('Код 5 уже у «Квартира 5»'), 'код совпал на той же панели — ошибка по правилу окна: ' + impRowText(6));
  assert(impRowText(8).includes('неизвестный дом'), 'неизвестный дом: ' + impRowText(8));
  assert(impRowText(9).includes('Уровень'), 'этаж не уровень: ' + impRowText(9));
  assert(impRowText(10).includes('тип'), 'неизвестный тип: ' + impRowText(10));
  assert(impRowText(11).includes('повтор'), 'повтор помещения в файле: ' + impRowText(11));
  assert(impRowText(12).includes('до шести цифр'), 'код не по формату: ' + impRowText(12));
  assert(d.getElementById('impOk').textContent === 'Импортировать 5 строк' && !d.getElementById('impOk').disabled && !d.getElementById('impErrors').hidden &&
    d.getElementById('impPreview').getAttribute('aria-live') === 'polite', 'импортируются только строки без ошибок: ' + d.getElementById('impOk').textContent);
  click(d.getElementById('impErrors'), 'скачать ошибки');
  f = await lastFile();
  assert(f.name === 'ошибки — помещения.csv' && f.lines[0] === 'дом;подъезд;этаж;номер;тип;код;трубка или монитор;ошибка' && f.lines.length === 8 &&
    f.lines[1].endsWith('переносить помещения импортом нельзя"'), 'строки с ошибками скачиваются с колонкой «ошибка»: ' + f.lines[1]);
  assert(byType('entrance') === entrBefore, 'предпросмотр ничего не создал');
  click(d.getElementById('impOk'), 'импортировать');
  assert(line('impDone').includes('Импорт помещений: добавлено 4, обновлено 1, создано подъездов 1 и этажей 1; пропущено строк с ошибками: 7') &&
    !!d.getElementById('impClose'), 'итог импорта: ' + line('impDone'));
  click(d.getElementById('impClose'), 'Готово');
  assert(byType('entrance') === entrBefore + 1 && !!liByName('entrance', 'Подъезд 2', RP), 'подъезд 2 появился в дереве');
  type(d.getElementById('tblSearch'), 'Машиноместо 121');
  assert(tblNames().join() === 'Машиноместо 121' && tblRows()[0].cells[1].textContent.endsWith('› Этаж −1'), 'машиноместо 121 — на уровне −1: ' + tblRows()[0].cells[1].textContent);
  type(d.getElementById('tblSearch'), 'код 77');
  assert(tblNames().join() === 'Квартира 2', 'код квартиры 2 — 77');
  type(d.getElementById('tblSearch'), '');
  click(ioBtn('import', 'premises'), 'импорт файлом');
  const csvFile = new w.File(['﻿дом;подъезд;этаж;номер;тип;код\r\nдом 14, корп. 2;Подъезд 2;1;103;Квартира;5005\r\n'], 'помещения.csv', { type: 'text/csv' });
  Object.defineProperty(d.getElementById('impFile'), 'files', { configurable: true, value: [csvFile] });
  d.getElementById('impFile').dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(50);
  assert(d.getElementById('impText').value.startsWith('дом;подъезд') && impStatuses().join() === 'add' && line('impPreview').includes('Разделитель «;»'),
    'файл читается как UTF-8, BOM снят, разделитель «;»: ' + impStatuses().join());
  type(d.getElementById('impText'), d.getElementById('impText').value + 'x');
  assert(d.getElementById('impOk').disabled, 'правка текста после проверки — снова «Проверить»');
  cancelModal();

  console.log('— импорт жильцов: email, помещение, роль, срок —');
  peopleTab();
  viewRow('residents');
  const residentsBefore = tblRows().length;
  type(d.getElementById('tblSearch'), 'sidorov');
  const sidorovBefore = Number(tblRows()[0].cells[2].textContent);
  type(d.getElementById('tblSearch'), '');
  click(ioBtn('import', 'residents'), 'импорт жильцов');
  assert(d.getElementById('modalTitle').textContent === 'Импорт членств из CSV · Раменки-парк', 'окно импорта жильцов');
  impText(['имя;email;помещение;роль;с;по',
    'Новый Жилец;new1@mail.ru;дом 14, корп. 2 / Квартира 9;владелец;;',
    ';sidorov@mail.ru;дом 14, корп. 2 / кв 6;арендатор;01.12.2026;31.12.2027',
    ';ramenki7@mail.ru;дом 14, корп. 2 / Квартира 7;гость;;2027-06-30',
    ';bad-email;дом 14, корп. 2 / Квартира 8;;;',
    ';x@mail.ru;дом 14, корп. 2 / Квартира 999;;;',
    ';y@mail.ru;дом 14, корп. 2 / Квартира 8;царь;;',
    ';z@mail.ru;дом 14, корп. 2 / Квартира 8;гость;2027-01-01;2026-12-01',
    'Новый Жилец;NEW1@mail.ru;дом 14, корп. 2 / код 9;член семьи;;',
    ';old@mail.ru;дом 14, корп. 2 / Квартира 8;гость;2026-01-01;2026-02-01'].join('\n'));
  assert(impStatuses().join() === 'add,add,update,error,error,error,error,error,error', 'статусы: ' + impStatuses().join());
  assert(impRowText(0).includes('новый человек — приглашение на email'), 'новый email — приглашение: ' + impRowText(0));
  assert(impRowText(1).includes('человек уже есть — ему добавится помещение'), 'email уже есть — тот же человек: ' + impRowText(1));
  assert(impRowText(3).includes('email'), 'email не по формату: ' + impRowText(3));
  assert(impRowText(4).includes('нет помещения') || impRowText(4).includes('не найдено'), 'помещения нет: ' + impRowText(4));
  assert(impRowText(5).includes('роль'), 'роль не из списка: ' + impRowText(5));
  assert(impRowText(6).includes('Дата окончания раньше даты начала'), 'срок — по правилу окна членства: ' + impRowText(6));
  assert(impRowText(7).includes('повторное членство'), 'та же пара email и помещение в файле — повторное членство: ' + impRowText(7));
  assert(impRowText(8).includes('Срок уже истёк'), 'новое членство с истёкшим сроком — ошибка: ' + impRowText(8));
  click(d.getElementById('impErrors'), 'скачать ошибки');
  f = await lastFile();
  assert(f.name === 'ошибки — жильцы.csv' && f.lines[0] === 'email;имя;помещение;роль;с;по;ошибка' && f.lines.length === 7, 'ошибки жильцов скачиваются: ' + f.lines.length);
  click(d.getElementById('impOk'), 'импортировать');
  assert(line('impDone').includes('Импорт жильцов: добавлено членств 2, обновлено 1; пропущено строк с ошибками: 6'), 'итог: ' + line('impDone'));
  click(d.getElementById('impClose'), 'Готово');
  assert(tblRows().length === residentsBefore + 1, 'новый человек в таблице жильцов, Сидоров — тот же: ' + tblRows().length);
  type(d.getElementById('tblSearch'), 'sidorov');
  assert(Number(tblRows()[0].cells[2].textContent) === sidorovBefore + 1 && tblRows()[0].cells[3].textContent.includes('Арендатор'),
    'у Сидорова — ещё одно помещение объекта, арендатор: ' + sidorovBefore + ' → ' + tblRows()[0].cells[2].textContent);
  type(d.getElementById('tblSearch'), '');

  console.log('— экспорт → импорт: без изменений —');
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  scopeTo('Раменки-парк');
  viewRow('premises');
  click(ioBtn('import', 'premises'), 'импорт');
  impText(premisesCsv);
  assert(impCounts().includes('добавится: 0') && impCounts().includes('обновится: 0') && impCounts().includes('без изменений: 44') &&
    impCounts().includes('ошибок: 0') && d.getElementById('impOk').disabled, 'выгруженные помещения загружаются обратно без изменений: ' + impCounts());
  cancelModal();
  peopleTab();
  viewRow('residents');
  click(ioBtn('import', 'residents'), 'импорт');
  impText(residentsCsv);
  const sameRes = residentsCsv.split('\r\n').filter(Boolean).length - 1;
  assert(impCounts().includes('добавится: 0') && impCounts().includes('обновится: 0') && impCounts().includes('без изменений: ' + sameRes) &&
    impCounts().includes('ошибок: 0'), 'выгруженные жильцы — тоже: ' + impCounts());
  cancelModal();

  console.log('— массовые действия в парке: флажки, «выбрать все видимые», панель —');
  change(scopeSelect, '');
  openFleet();
  const total = fleetRows();
  const firstCheck = d.querySelector('#fleetBody tr .row-check');
  assert(count('#fleetBody tr .row-check') === total && firstCheck.getAttribute('aria-label').startsWith('Отметить: ' + fleetNames()[0] + ', ') &&
    !!d.querySelector('#cardSections .bulk-all[aria-label="Отметить все видимые строки"]') && bulkBar().hidden,
    'флажок в каждой строке с подписью, «отметить все видимые» в шапке, панели действий нет');
  const cardBefore = cardType();
  markRow(fleetRow('Дверь: Подъезд 1', 'Отрадное'));
  assert(cardType() === cardBefore && !bulkBar().hidden && bulkCount() === 'Отмечено: 1' &&
    Array.from(d.querySelectorAll('#bulkBar [data-bulk-act]')).map(b => b.textContent.replace(/^[a-z_]+/, '')).join(' | ') ===
      'Проверить связь | Записать в панели | Заблокировать | Разблокировать | Сменить зону | Снять отметки',
    'флажок не открывает панель; панель действий с числом отмеченных');
  click(d.querySelector('#cardSections .bulk-all'), 'все видимые');
  assert(bulkCount() === 'Отмечено: ' + total && d.querySelector('#cardSections .bulk-all').checked, 'отмечены все видимые: ' + bulkCount());
  type(d.getElementById('fleetSearch'), 'Раменки');
  assert(bulkCount().includes('не видно с этим фильтром'), 'отметки держатся при смене фильтра: ' + bulkCount());
  const rpShown = fleetRows();
  click(d.querySelector('#cardSections .bulk-all'), 'снять видимые');
  type(d.getElementById('fleetSearch'), '');
  assert(bulkCount() === 'Отмечено: ' + (total - rpShown), 'снятие «все видимые» снимает только видимые: ' + bulkCount());
  click(bulkBtn('clear'), 'снять отметки');
  assert(bulkBar().hidden && !d.querySelector('#fleetBody .row-check:checked'), '«Снять отметки» — панель скрылась');

  console.log('— парк: заблокировать, разблокировать, проверить, записать —');
  markRow(fleetRow('Дверь: Подъезд 1', 'Отрадное'));
  markRow(fleetRow('Дверь: Подъезд 2', 'Отрадное'));
  click(bulkBtn('block'), 'заблокировать');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Заблокировать 2 панели?' &&
    d.getElementById('confirmText').textContent.includes('«Дверь: Подъезд 1», «Дверь: Подъезд 2»'), 'подтверждение с числом: ' + d.getElementById('modalTitle').textContent);
  cancelModal();
  assert(!fleetRow('Дверь: Подъезд 1', 'Отрадное').textContent.includes('заблок'), 'отмена — ничего не заблокировано');
  click(bulkBtn('block'), 'заблокировать');
  confirmOk();
  assert(bulkRes() === 'Заблокировать: сделано 2', 'итог: ' + bulkRes());
  markRow(fleetRow('Дверь: Подъезд 3', 'Отрадное'));
  click(bulkBtn('block'), 'ещё раз');
  assert(d.getElementById('modalTitle').textContent === 'Заблокировать 1 панель?' && d.getElementById('confirmText').textContent.includes('Пропустим 2'),
    'уже заблокированные пропускаются: ' + d.getElementById('confirmText').textContent);
  confirmOk();
  assert(bulkRes() === 'Заблокировать: сделано 1, пропущено 2: уже заблокирована — «Дверь: Подъезд 1 · Отрадное, Юрловский проезд, дом 7А», «Дверь: Подъезд 2 · Отрадное, Юрловский проезд, дом 7А»', 'итог: ' + bulkRes());
  openPanel('Дверь: Подъезд 3', 'Отрадное');
  assert(statValue('Блокировка') === 'Заблокирована' || sections().includes('заблокирована'), 'панель заблокирована той же функцией, что в карточке');
  openFleet();
  click(bulkBtn('unblock'), 'разблокировать');
  confirmOk();
  assert(bulkRes() === 'Разблокировать: сделано 3', 'разблокировка: ' + bulkRes());
  click(bulkBtn('clear'), 'снять');
  markRow(fleetRow('Калитка подземного въезда'));
  markRow(fleetRow('Тамбурная дверь 5-го этажа'));
  markRow(fleetRow('Въезд на территорию', 'Раменки-парк'));
  click(bulkBtn('check'), 'проверить связь');
  assert(bulkRes() === 'Проверить связь: проверено 3, связь есть у 1, нет у 2: панель не отвечает — «Калитка подземного въезда · Раменки-парк»; ' +
    'не задан адрес панели — облаку некуда обратиться — «Тамбурная дверь 5-го этажа · Раменки-парк, Мичуринский проспект, дом 14, корп. 2»',
    'проверка связи: ' + bulkRes());
  click(bulkBtn('write'), 'записать');
  assert(bulkRes() === 'Записываем 3 панели…', 'запись идёт: ' + bulkRes());
  await sleep(900);
  assert(bulkRes() === 'Записать в панели: сделано 1, пропущено 2: панель не отвечает — «Калитка подземного въезда · Раменки-парк»; ' +
    'не задан адрес панели — облаку некуда обратиться — «Тамбурная дверь 5-го этажа · Раменки-парк, Мичуринский проспект, дом 14, корп. 2»', 'итог записи — с причинами, как у одиночной: ' + bulkRes());
  click(bulkBtn('clear'), 'снять');

  console.log('— парк: сменить зону — предпросмотр «было → станет» —');
  markRow(fleetRow('Въезд на территорию', 'Отрадное'));
  markRow(fleetRow('Дверь: Подъезд 1', 'Отрадное'));
  click(bulkBtn('zone'), 'сменить зону');
  const bzRows = () => Array.from(d.querySelectorAll('#bzTable tbody tr')).map(tr => Array.from(tr.cells).map(c => c.textContent).join(' | '));
  assert(modalVisible() && d.getElementById('bzPreview').getAttribute('aria-live') === 'polite' && d.getElementById('bzOk').disabled &&
    bzRows().every(r => r.includes('зона уже такая')), 'по месту установки зона у обеих уже такая — менять нечего: ' + bzRows().join(' / '));
  change(d.getElementById('bzMode'), 'house');
  assert(bzRows().join(' / ') === 'Въезд на территорию · Отрадное | 245 помещений | — | пропустим панель территории — своего дома у неё нет / ' +
    'Дверь: Подъезд 1 · Отрадное, Юрловский проезд, дом 7А | 36 помещений | 215 помещений | весь дом «Юрловский проезд, дом 7А»' && d.getElementById('bzOk').textContent === 'Сменить зону у 1 панели',
    'было N → станет M: ' + bzRows().join(' / '));
  click(d.getElementById('bzOk'), 'сменить');
  assert(bulkRes() === 'Сменить зону: сделано 1, пропущено 1: панель территории — своего дома у неё нет — «Въезд на территорию · Отрадное»', 'итог: ' + bulkRes());
  click(bulkBtn('clear'), 'снять');
  // В «Новых Химках» въезда нет: подъезды вызывают только свои квартиры, код
  // 1 может быть в обоих. Зона «весь дом» свела бы их на одной панели
  scopeTo('Новые Химки');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  viewRow('premises');
  type(d.getElementById('tblSearch'), 'код 9');
  click(tblRows()[0], 'Квартира 9');
  change(meta('callCode'), '1');
  assert(meta('callCode').value === '1', 'в подъезде 2 код 1 — как у квартиры 1 подъезда 1: разные панели, можно');
  viewRow('premises');
  type(d.getElementById('tblSearch'), '');
  openFleet();
  markRow(fleetRow('Дверь: Подъезд 1 (Молодёжная)'));
  markRow(fleetRow('Дверь: Подъезд 2 (Молодёжная)'));
  click(bulkBtn('zone'), 'сменить зону');
  change(d.getElementById('bzMode'), 'house');
  assert(bzRows().length === 2 && bzRows().every(r => r.includes('пропустим') && r.includes('совпадут коды вызова: код 1')) && d.getElementById('bzOk').disabled,
    'зона, где совпадут коды вызова, не меняется — как в карточке: ' + bzRows()[0]);
  change(d.getElementById('bzMode'), 'none');
  assert(bzRows()[0].includes('8 помещений | 0 помещений') && d.getElementById('bzOk').textContent === 'Сменить зону у 2 панелей',
    '«никого по правилу»: 8 → 0: ' + bzRows()[0]);
  cancelModal();
  click(bulkBtn('clear'), 'снять');

  console.log('— помещения: задать коды по схеме, сменить тип —');
  scopeTo('Раменки-парк');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  viewRow('premises');
  tblFilter('nonliving');
  assert(!!d.querySelector('#cardSections .th-check .bulk-all') && tblRows().every(tr => !!tr.cells[0].querySelector('.row-check')),
    'в таблице помещений — флажки');
  click(d.querySelector('#cardSections .bulk-all'), 'все видимые');
  assert(bulkCount() === 'Отмечено: 12', 'отмечены 12 нежилых: ' + bulkCount());
  click(bulkBtn('codes'), 'коды по схеме');
  assert(line('bcCounts').includes('задастся: 0') && line('bcCounts').includes('пропустим: 12') && d.getElementById('bcOk').disabled &&
    line('bcSkipped').includes('код уже такой') && line('bcSkipped').includes('уже у'), '= номер: у машиномест код уже такой, офисы и кладовые совпали бы с квартирами: ' + line('bcSkipped'));
  change(d.getElementById('bcScheme'), 'prefix');
  type(d.getElementById('bcPrefix'), 'ab');
  assert(line('bcErr').includes('Префикс дома — от одной до трёх цифр') && d.getElementById('bcOk').disabled, 'префикс не цифры — ошибка');
  type(d.getElementById('bcPrefix'), '9');
  assert(line('bcCounts').includes('задастся: 12') && d.getElementById('bcOk').textContent === 'Задать коды: 12', 'префикс 9: все 12');
  click(d.getElementById('bcOk'), 'задать');
  assert(bulkRes() === 'Задать коды по схеме: сделано 12', 'итог: ' + bulkRes());
  type(d.getElementById('tblSearch'), 'код 9115');
  assert(tblNames().join() === 'Машиноместо 115', 'машиноместо 115 — код 9115');
  type(d.getElementById('tblSearch'), '');
  click(bulkBtn('clear'), 'снять');
  markRow(tblRow('Офис 1'));
  markRow(tblRow('Кладовая 5'));
  markRow(tblRow('Машиноместо 115'));
  click(bulkBtn('ptype'), 'сменить тип');
  change(d.getElementById('btType'), 'flat');
  click(d.getElementById('btOk'), 'сменить');
  assert(/^Сменить тип: сделано 1, пропущено 2: /.test(bulkRes()) && bulkRes().includes('«Офис 1»') && bulkRes().includes('«Кладовая 5»'),
    'номер в доме уникален внутри типа — офис 1 и кладовая 5 пропущены: ' + bulkRes());
  click(bulkBtn('clear'), 'снять');
  tblFilter('all');
  assert(!!tblRow('Квартира 115') && !tblRow('Машиноместо 115'), 'машиноместо 115 стало квартирой 115');

  console.log('— жильцы: продлить срок, удалить членства —');
  scopeTo('Отрадное');
  peopleTab();
  viewRow('residents');
  type(d.getElementById('tblSearch'), 'Смирнов');
  markRow(tblRows()[0]);
  type(d.getElementById('tblSearch'), 'Иванов');
  markRow(tblRows()[0]);
  type(d.getElementById('tblSearch'), '');
  click(bulkBtn('extend'), 'продлить');
  assert(line('beText').includes('Членств в помещениях объекта «Отрадное»: 3'), 'окно продления: ' + line('beText'));
  d.getElementById('beUntil').value = '2020-01-01';
  click(d.getElementById('beOk'), 'продлить');
  assert(line('beErr').includes('Срок уже истёк'), 'дата в прошлом — ошибка: ' + line('beErr'));
  d.getElementById('beUntil').value = '2027-12-31';
  click(d.getElementById('beOk'), 'продлить');
  assert(bulkRes().startsWith('Продлить срок до 31.12.2027: сделано 1, пропущено 2: бессрочно — «Иванов Сергей · Квартира'), 'итог: ' + bulkRes());
  click(bulkBtn('unmember'), 'удалить членства');
  assert(d.getElementById('modalTitle').textContent === 'Удалить 3 членства у 2 человек?' &&
    d.getElementById('confirmText').textContent.includes('Записи людей и их устройства останутся'), 'подтверждение: ' + d.getElementById('modalTitle').textContent);
  // Шаг 8: окно называет ключи этих людей по этим помещениям, флажок блокировки включён
  assert(d.getElementById('blockMemberKeys').checked && count('#unmemberKeys li') === 2, 'ключи по этим помещениям названы, флажок включён: ' + line('unmemberKeys'));
  confirmOk();
  assert(bulkRes() === 'Удалить членства: сделано 3 · заблокировано 2 ключа или кода — запишите панели' && tblCount() === '(245)', 'итог: ' + bulkRes() + ' ' + tblCount());
  change(scopeSelect, '');
  peopleTab();
  assert(!!personRow('Иванов Сергей'), 'человек остался — у него помещения в других объектах');

  console.log('— ключи и коды: таблица и массовая блокировка —');
  scopeTo('Отрадное');
  click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  viewRow('keys');
  const keyHeads = Array.from(d.querySelectorAll('#dataTable th')).map(th => th.textContent.replace(/arrow_\w+/, '').trim());
  assert(cardType() === 'Ключи и коды' && keyHeads.join('|') === 'Владелец|Вид|UID или код|Подпись|Где действует|Срок|Статус' &&
    tblRows().length === 9 && !d.getElementById('tblBody').textContent.includes('7531'), 'таблица ключей «Отрадного»: 9, коды скрыты: ' + keyHeads.join(', '));
  click(d.querySelector('#cardSections .bulk-all'), 'все');
  click(bulkBtn('block-keys'), 'заблокировать');
  // Два ключа заблокированы выше вместе с членствами
  assert(d.getElementById('modalTitle').textContent === 'Заблокировать 6 ключей и кодов?' && d.getElementById('confirmText').textContent.includes('Пропустим 3'),
    'подтверждение: ' + d.getElementById('modalTitle').textContent);
  confirmLater();
  assert(/^Заблокировать: сделано 6, пропущено 3: уже заблокирован — /.test(bulkRes()) && bulkRes().includes('«Брелок Козлова»'), 'итог: ' + bulkRes());
  click(tblRows()[0], 'строка ключа');
  assert(/ключ|код/i.test(cardType()), 'строка открывает карточку ключа: ' + cardType());

  console.log('— массовые действия, импорт и мастер: роли —');
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  service('role-viewer');
  openFleet();
  assert(d.querySelector('#fleetBody .row-check').disabled && d.querySelector('#cardSections .bulk-all').disabled && bulkBar().hidden,
    'просмотр: флажки недоступны, панели действий нет');
  click(ioBtn('export', 'fleet'), 'экспорт в просмотре');
  assert(lastToast().textContent.includes('Выгружено панелей'), 'просмотр: экспорт доступен');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  viewRow('premises');
  assert(ioBtn('import', 'premises').getAttribute('aria-disabled') === 'true', 'просмотр: «Импорт» недоступен');
  click(ioBtn('import', 'premises'), 'импорт в просмотре');
  assert(!modalVisible() && lastToast().textContent.includes('Нужно право sip.manage'), 'и объясняет, чего не хватает');
  click(liByName('addr', 'Юрловский проезд').querySelector(':scope > .node-content .btn-more'), 'меню');
  const wzItem = d.querySelector('.node-dropdown.open [data-action="add-house-wizard"]');
  assert(!!wzItem && wzItem.getAttribute('aria-disabled') === 'true', 'просмотр: мастер в меню недоступен');
  click(wzItem, 'мастер');
  assert(!modalVisible(), 'и не открывается');
  service('role-integrator');
  openFleet();
  markRow(fleetRow('Дверь: Подъезд 1', 'Отрадное'));
  assert(!bulkBar().hidden && !bulkBtn('block').hasAttribute('aria-disabled'), 'интегратор: массовые действия доступны');
  click(bulkBtn('block'), 'заблокировать');
  confirmOk();
  assert(bulkRes() === 'Заблокировать: сделано 1', 'интегратор блокирует: ' + bulkRes());
  service('role-cloud');

  console.log('— доступность: мастер, импорт, флажки —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  const wzUnlabeled = [];
  for (let s = 0; s < 5; s++) {
    // Скрытое поле выбора объекта — не элемент формы; переключатели
    // объекта подписаны своим <label> вокруг (шаг 10)
    Array.from(d.querySelectorAll('#modalBody input:not([type="hidden"]), #modalBody select')).forEach(el => {
      if (!(el.id && d.querySelector('label[for="' + el.id + '"]')) && !el.getAttribute('aria-label') && !el.closest('label')) wzUnlabeled.push(el.id || el.className);
    });
    if (s === 0) type(d.getElementById('wz-hp-num'), '9');
    wzNext();
  }
  assert(!wzUnlabeled.length && Array.from(d.querySelectorAll('#modalOverlay button')).every(b => b.getAttribute('type') === 'button'),
    'у полей мастера — label for, у кнопок type="button": без подписи ' + wzUnlabeled.join(', '));
  cancelModal();
  viewRow('premises');
  click(ioBtn('import', 'premises'), 'импорт');
  assert(Array.from(d.querySelectorAll('#modalBody input, #modalBody textarea')).every(el => d.querySelector('label[for="' + el.id + '"]')),
    'у полей импорта — label for');
  cancelModal();
  assert(tblRows().slice(0, 20).every(tr => /^Отметить: /.test(tr.querySelector('.row-check').getAttribute('aria-label'))) &&
    d.getElementById('bulkResult').getAttribute('aria-live') === 'polite' && d.getElementById('bulkBar').getAttribute('role') === 'group',
    'флажки с aria-label, итог массового действия — aria-live, панель — role="group"');

  // ===== Шаг 7: опасная логика и доступность. Демо — после сброса =====
  {
  console.log('— шаг 7: сброс очищает поиск, фильтры и отметки таблиц —');
  openFleet();
  click(d.querySelector('.fleet-filter-btn[data-mode="online"]'), 'filter online');
  type(d.getElementById('fleetSearch'), 'въезд');
  markRow(fleetRow('Въезд на территорию', 'Отрадное'));
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  viewRow('premises');
  type(d.getElementById('tblSearch'), 'кв 5');
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  click(d.querySelector('#treeContainer .tree-view-row'), 'таблица парка');
  assert(d.getElementById('fleetSearch').value === '' && d.querySelector('.fleet-filter-btn.active').dataset.mode === 'all' &&
    fleetRows() === 26 && !d.querySelector('.row-check:checked') && d.getElementById('bulkBar').hidden,
    'после сброса в парке нет поиска, фильтра и отметок: ' + fleetRows());
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  viewRow('premises');
  assert(d.getElementById('tblSearch').value === '' && tblRows().length > 100, 'и в таблице помещений поиск пуст');

  console.log('— шаг 7: имя страны только для чтения —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('country', 'Россия');
  assert(d.getElementById('cardName').classList.contains('hidden') && line('cardStaticName') === 'Россия' &&
    line('cardSub').includes('задаёт профиль RU'), 'имя страны не правится в карточке, сказано почему: ' + line('cardSub'));

  console.log('— шаг 7: удаление дома — состав, ввод названия, зона панели не расширяется (6.1, 6.2) —');
  openPanel('Въезд на территорию', 'Отрадное');
  change(meta('zoneId'), Array.from(meta('zoneId').options).find(o => o.textContent.includes('7Б')).value);
  click(d.getElementById('zOk'), 'зона — дом 7Б');
  assert(statValue('Кого вызывает') === '30', 'въезд вызывает только дом 7Б: ' + statValue('Кого вызывает'));
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  const h7b = liByName('house', 'дом 7Б');
  menu(h7b, 'delete-node');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Удалить дом «Юрловский проезд, дом 7Б»?',
    'окно удаления дома: ' + d.getElementById('modalTitle').textContent);
  assert(['1 дом', '30 помещений', 'членств'].every(t => line('delList').includes(t)) && /SIP-учёт/.test(line('delList')),
    'состав: дом, подъезды, этажи, помещения, членства, SIP-учётки: ' + line('delList'));
  assert(line('delZones').includes('«Въезд на территорию»') && line('delZones').includes('станет «никого по правилу»'),
    'затронутая панель территории перечислена — её зона станет «никого»: ' + line('delZones'));
  assert(line('delContracts').includes('«Отрадное» (договор Д-2026/114) — уйдёт 1 дом'), 'объект с договором назван: ' + line('delContracts'));
  const delOk = () => d.getElementById('delOk');
  assert(delOk().disabled && d.querySelector('label[for="delConfirm"]').textContent.includes('«дом 7Б»'), '«Удалить» недоступна, пока не введено название');
  type(d.getElementById('delConfirm'), 'дом 7');
  assert(delOk().disabled, 'неполное название — всё ещё недоступна');
  type(d.getElementById('delConfirm'), ' ДОМ 7б ');
  assert(!delOk().disabled, 'название введено (регистр и пробелы не важны) — «Удалить» доступна');
  click(delOk(), 'удалить');
  assert(pending() > 0 && undoToast() && undoToast().textContent === 'Отменить', 'после подтверждения — отсчёт и «Отменить» в тосте');
  click(undoToast(), 'отменить');
  assert(pending() === 0 && !!liByName('house', 'дом 7Б') && lastToast().textContent.includes('ничего не отправлено'), '«Отменить» — дом на месте');
  menu(liByName('house', 'дом 7Б'), 'delete-node');
  confirmDelete('дом 7Б');
  await sleep(6800);
  assert(!liByName('house', 'дом 7Б'), 'дом удалён после отсчёта');
  openPanel('Въезд на территорию', 'Отрадное');
  assert(meta('zoneId').value === '' && statValue('Кого вызывает') === '0',
    'зона въезда стала «никого», а не весь объект (раньше — 215 помещений): ' + statValue('Кого вызывает'));

  console.log('— шаг 7: фильтр «Никого не вызывают» в парке —');
  openFleet();
  const silentStat = statValue('Никого не вызывают');
  click(d.querySelector('.fleet-filter-btn[data-mode="silent"]'), 'никого не вызывают');
  assert(String(fleetRows()) === silentStat && fleetRows() >= 1 && !!fleetRow('Въезд на территорию', 'Отрадное'),
    'фильтр показывает ровно те панели, что в счётчике «Никого не вызывают»: ' + fleetRows() + ' / ' + silentStat);
  click(d.querySelector('.fleet-filter-btn[data-mode="all"]'), 'все');

  console.log('— шаг 7: массовое удаление — «Выбрать всё» требует слова «удалить» —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  click(d.getElementById('masterCheckbox'), 'выбрать всё');
  click(d.getElementById('deleteSelectedBtn'), 'удалить выбранное');
  assert(modalVisible() && /^Удалить \d+ узл/.test(d.getElementById('modalTitle').textContent) &&
    d.querySelector('label[for="delConfirm"]').textContent.includes('слово «удалить»'), 'массовое удаление — ввод слова «удалить»');
  assert(['Отрадное', 'Раменки-парк', 'CityBay'].every(t => line('delContracts').includes(t)) && line('delContracts').includes('закроется'),
    'перечислены объекты с договорами, которые закроются: ' + line('delContracts'));
  type(d.getElementById('delConfirm'), 'удали');
  assert(d.getElementById('delOk').disabled, 'не то слово — нельзя');
  type(d.getElementById('delConfirm'), 'УДАЛИТЬ');
  assert(!d.getElementById('delOk').disabled, 'слово введено — можно');
  cancelModal();
  assert(pending() === 0 && byType('house') === 8, '«Выбрать всё» + «Удалить» без подтверждения ничего не ставит в очередь');
  click(d.getElementById('masterCheckbox'), 'снять всё');

  console.log('— шаг 7: смена зоны одной панели — конфликт кодов запрещает (6.3) —');
  scopeTo('Новые Химки');
  viewRow('premises');
  type(d.getElementById('tblSearch'), 'код 9');
  click(tblRows()[0], 'Квартира 9');
  change(meta('callCode'), '1');
  openPanel('Дверь: Подъезд 2 (Молодёжная)');
  change(meta('zoneId'), Array.from(meta('zoneId').options).find(o => o.textContent.startsWith('Дом:')).value);
  assert(modalVisible() && line('zErr').includes('совпадут коды вызова: код 1') && d.getElementById('zOk').disabled && line('zCount').includes('зона не изменится'),
    'в новой зоне совпадут коды — смена запрещена, сказано почему: ' + line('zErr'));
  cancelModal();
  assert(meta('zoneId').selectedOptions[0].textContent.startsWith('Подъезд'), 'зона осталась прежней');

  console.log('— шаг 7: код вызова стёрт — подтверждение и плашка (6.7) —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  scopeTo('Новые Химки');
  viewRow('premises');
  type(d.getElementById('tblSearch'), 'код 1');
  click(tblRows().find(tr => tr.cells[0].textContent.includes('Квартира 9')), 'Квартира 9');
  assert(!d.getElementById('noCodeAlert'), 'с кодом плашки нет');
  change(meta('callCode'), '');
  assert(modalVisible() && line('confirmText').includes('больше не вызвать'), 'стирание кода у вызываемого помещения — с подтверждением: ' + line('confirmText'));
  cancelModal();
  assert(meta('callCode').value === '1' && !d.getElementById('noCodeAlert'), 'отказ — код на месте');
  change(meta('callCode'), '');
  confirmOk();
  assert(meta('callCode').value === '' && line('noCodeAlert').includes('Нет кода вызова — с клавиатуры панели это помещение не вызвать') &&
    line('noCodeAlert').includes('задайте код'), 'код стёрт — плашка «нет кода»: ' + line('noCodeAlert'));
  change(meta('callCode'), '9');
  assert(!d.getElementById('noCodeAlert'), 'код задан — плашки нет');

  console.log('— шаг 7: «Панель у двери» — и без панели —');
  assert(!!d.getElementById('doorPanelSec') && line('doorPanelSec').includes('Своей панели у двери нет') && !!d.getElementById('addDoorPanelBtn'),
    'блок «Панель у двери» виден и без панели, с кнопкой');
  const flatName = cardTitle();
  click(d.getElementById('addDoorPanelBtn'), 'добавить панель у двери');
  assert(modalVisible() && d.getElementById('pPlace').selectedOptions[0].textContent.includes(flatName + ' (у двери)'),
    'окно новой панели — у двери этого помещения: ' + d.getElementById('pPlace').selectedOptions[0].textContent);
  cancelModal();

  console.log('— шаг 7: смена сервера — отдельная операция администратора облака (6.4) —');
  scopeTo('Отрадное');
  assert(!meta('server') && !!d.getElementById('opsServerBtn'), 'сервер только для чтения, «Сменить сервер…» в «Операциях»');
  const opsBtn = d.getElementById('opsServerBtn');
  opsBtn.focus();
  click(opsBtn, 'Сменить сервер…');
  assert(line('svPlan').includes('Переедут 225 SIP-учёток: 7 панелей') && line('svPlan').includes('станут «нужно записать: сервер»') &&
    line('svPlan').includes('звонки на объект') && d.getElementById('svOk').disabled, 'предпросмотр: сколько учёток переедет, запись панелей, перерыв в звонках: ' + line('svPlan'));
  type(d.getElementById('svConfirm'), 'Отрадное');
  click(d.getElementById('svOk'), 'перенести');
  assert(line('objServer') === 'sip2.axxonnet.test', 'объект перенесён: ' + line('objServer'));
  click(d.querySelector('#objState a[data-fleet="write"]'), 'требуют записи');
  assert(fleetRows() === 7 && fleetCells(2).every(c => c === 'нужно записать'), 'все 7 панелей (дом 7Б удалён выше) объекта — «нужно записать»: ' + fleetRows());
  click(d.querySelector('#fleetBody tr'), 'панель');
  assert(line('writeLine').includes('сервер'), 'в карточке панели — «нужно записать: сервер»: ' + line('writeLine'));
  scopeTo('Отрадное');
  changeServer('sip1.axxonnet.test', 'Отрадное');
  service('role-integrator');
  scopeTo('Отрадное');
  assert(!d.getElementById('opsServerBtn') && !d.querySelector('[data-action="change-server"]'), 'интегратору смена сервера недоступна');
  service('role-cloud');

  console.log('— шаг 7: объединение — явный выбор договора, конфликты ключей, без отмены (6.6) —');
  scopeTo('Раменки-парк');
  accessTab();
  click(d.getElementById('addButton'), 'выдать ключ');
  change(d.getElementById('kHolderType'), 'service');
  type(d.getElementById('kService'), 'охрана');
  type(d.getElementById('kValue'), '045A3B92E16F80');
  okLater('kOk', 'выдать');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  scopeTo('Отрадное');
  click(action('merge'), 'объединить');
  pickOption('mTarget', t => t.startsWith('Раменки-парк'));
  assert(d.getElementById('mKeep').value === '' && d.getElementById('mKeep').options[0].textContent.includes('выберите'),
    'договоры у обоих — чей остаётся, выбирают явно, готового ответа нет');
  assert(modalText().includes('Отменить объединение нельзя'), 'в окне сказано, что отмены нет');
  assert(modalErr('mErr').includes('RFID-ключ 045A3B92E16F80 есть в обоих объектах') && d.getElementById('mOk').disabled,
    'один и тот же RFID-ключ в обоих объектах — объединение запрещено: ' + modalErr('mErr'));
  cancelModal();

  console.log('— шаг 7: дерево с клавиатуры —');
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  const roving = () => Array.from(d.querySelectorAll('#treeContainer [role="treeitem"][tabindex="0"]'));
  const ru = liByName('country', 'Россия');
  assert(roving().length === 1 && roving()[0] === ru && ru.getAttribute('aria-selected') === 'true' && ru.getAttribute('aria-level') === '1' &&
    ru.getAttribute('aria-expanded') === 'true', 'в порядке табуляции один узел — выбранный, с aria-selected, aria-level, aria-expanded');
  assert(ru.querySelector('.btn-more').getAttribute('tabindex') === '0' &&
    Array.from(d.querySelectorAll('#treeContainer .btn-more[tabindex="0"]')).length === 1, 'кнопка «Действия» в Tab — только у этого узла');
  ru.focus();
  press(ru, 'ArrowDown');
  const msk = liByName('addr', 'Москва');
  assert(d.activeElement === msk && roving()[0] === msk && msk.getAttribute('aria-level') === '2', '↓ — следующий видимый узел, tabindex за ним');
  assert(msk.getAttribute('aria-expanded') === 'false', 'Москва свёрнута');
  press(msk, 'ArrowRight');
  assert(msk.getAttribute('aria-expanded') === 'true' && d.activeElement === msk, '→ раскрывает');
  press(msk, 'ArrowRight');
  assert(d.activeElement !== msk && d.activeElement.parentElement.closest('[role="treeitem"]') === msk, '→ ещё раз — к первому ребёнку');
  press(d.activeElement, 'ArrowLeft');
  assert(d.activeElement === msk, '← — к родителю');
  press(msk, 'ArrowLeft');
  assert(msk.getAttribute('aria-expanded') === 'false', '← на раскрытом — сворачивает');
  press(msk, 'End');
  const items = Array.from(d.querySelectorAll('#treeContainer [role="treeitem"]'));
  assert(nodeText(d.activeElement) === 'Greater London', 'End — последний видимый: ' + nodeText(d.activeElement));
  press(d.activeElement, 'Home');
  assert(d.activeElement === items[0] && d.activeElement.dataset.view === 'premises', 'Home — первый (строка таблицы помещений)');
  press(d.activeElement, 'ArrowDown');
  press(d.activeElement, 'ArrowDown');
  press(d.activeElement, 'Enter');
  assert(cardTitle() === 'Москва' && d.activeElement === msk, 'Enter — открывает карточку, фокус остаётся на узле');
  press(msk, ' ');
  assert(msk.classList.contains('selected') && line('selectionCount').includes('Выбрано'), 'пробел — отмечает флажок');
  press(msk, ' ');
  assert(!msk.classList.contains('selected'), 'пробел ещё раз — снимает');
  press(msk, 'F10', { shiftKey: true });
  assert(!!d.querySelector('.node-dropdown.open') && d.activeElement.classList.contains('node-dropdown-item') &&
    d.querySelector('.node-dropdown.open').getAttribute('role') === 'menu', 'Shift+F10 — меню действий, фокус на первом пункте');
  press(d.activeElement, 'ArrowDown');
  press(d.activeElement, 'Escape');
  assert(!d.querySelector('.node-dropdown.open') && d.activeElement === msk.querySelector('.btn-more'), 'Esc закрывает меню, фокус — на кнопку «Действия»');
  assert(/\.node-content:focus-within \.node-actions/.test(html) && /@media \(hover: none\)[^}]*\.node-actions \{ opacity: 1; \}/.test(html),
    'кнопка действий видна при фокусе (:focus-within) и всегда на сенсорном экране');

  console.log('— шаг 7: предложение кода объясняет причину и схему «префикс дома + номер» (6.8) —');
  scopeTo('Отрадное');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('floor', 'Этаж 2', inside('дом 7А'));
  click(action('add-premise'), 'помещение');
  pickOption('mType', t => t.startsWith('Кладовая'));
  type(d.getElementById('mNumber'), '112');
  assert(line('mCodeWhy').includes('Код 112 занят: «Квартира 112» в зоне панели') && line('mCodeWhy').includes('префикс дома') &&
    d.getElementById('mCode').value === '7112', 'код 112 занят — сказано кем, предложен префикс дома: ' + d.getElementById('mCode').value + ' · ' + line('mCodeWhy'));
  type(d.getElementById('mNumber'), '123456789012345678901');
  click(d.getElementById('mOk'), 'создать');
  assert(modalErr('mErr').includes('не длиннее 20'), 'номер длиннее 20 — та же ошибка в окне: ' + modalErr('mErr'));
  cancelModal();

  console.log('— шаг 7: фокус в окнах: первое поле, ловушка Tab, Esc, возврат фокуса —');
  scopeTo('Отрадное');
  const ops = d.getElementById('opsServerBtn');
  ops.focus();
  click(ops, 'Сменить сервер…');
  const dlg = d.querySelector('#modalOverlay .modal');
  assert(dlg.getAttribute('aria-labelledby') === 'modalTitle' && dlg.getAttribute('role') === 'dialog' && dlg.getAttribute('aria-modal') === 'true',
    'окно — role="dialog", aria-modal, aria-labelledby');
  assert(d.activeElement.classList.contains('combo-trigger') && d.activeElement.previousElementSibling.id === 'svTarget', 'фокус — на первом поле окна');
  const inModal = () => dlg.contains(d.activeElement);
  const lastBtn = d.getElementById('svOk');
  type(d.getElementById('svConfirm'), 'Отрадное');
  lastBtn.focus();
  press(lastBtn, 'Tab');
  assert(d.activeElement === d.getElementById('modalClose'), 'Tab с последней кнопки — на первую (крестик), за окно не уходит');
  press(d.activeElement, 'Tab', { shiftKey: true });
  assert(d.activeElement === lastBtn, 'Shift+Tab с первой — на последнюю');
  d.getElementById('searchInput').focus();
  assert(inModal(), 'фокус, ушедший за окно, возвращается в окно');
  press(d.activeElement, 'Escape');
  await sleep(20);
  assert(!modalVisible() && d.activeElement === d.getElementById('opsServerBtn'), 'Esc закрыл окно, фокус вернулся на «Сменить сервер…»');
  // Окно из меню узла: пункт меню исчез — фокус на кнопку «Действия» этого узла
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  const floorLi = liByName('country', 'Россия');
  const more = floorLi.querySelector(':scope > .node-content .btn-more');
  more.focus();
  assert(d.activeElement === more, 'кнопка «Действия» узла в фокусе');
  click(more, 'меню');
  click(d.querySelector('.node-dropdown.open [data-action="add-addr"]'), 'новый адрес');
  assert(modalVisible() && dlg.contains(d.activeElement) && /^(INPUT|BUTTON)$/.test(d.activeElement.tagName), 'окно из меню: фокус на первом поле');
  cancelModal();
  await sleep(20);
  assert(d.activeElement === floorLi.querySelector(':scope > .node-content .btn-more'), 'пункт меню исчез — фокус вернулся на кнопку «Действия» этого узла');
  // Мастер и импорт — те же правила
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  assert(modalVisible() && dlg.contains(d.activeElement) && d.activeElement.tagName === 'INPUT', 'мастер: фокус на первом поле: ' + d.activeElement.id);
  press(d.activeElement, 'Escape');
  assert(!modalVisible(), 'мастер закрывается Esc');
  viewRow('premises');
  const imp = ioBtn('import', 'premises');
  imp.focus();
  click(imp, 'импорт');
  assert(modalVisible() && dlg.contains(d.activeElement), 'импорт: фокус в окне');
  press(d.activeElement, 'Escape');
  await sleep(20);
  assert(!modalVisible() && d.activeElement === ioBtn('import', 'premises'), 'импорт: Esc — фокус вернулся на «Импорт»');

  console.log('— шаг 7: поиск в длинном списке «Где стоит» —');
  scopeTo('Отрадное');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  click(d.getElementById('addButton'), 'новая панель');
  const placeTrigger = d.getElementById('pPlace').nextElementSibling;
  click(placeTrigger, 'Где стоит');
  const cmenu = d.querySelector('.combo-menu');
  const csearch = cmenu && cmenu.querySelector('.combo-search');
  const shownOpts = () => Array.from(cmenu.querySelectorAll('.combo-option')).filter(o => !o.hidden);
  assert(!!csearch && d.activeElement === csearch && csearch.getAttribute('role') === 'combobox' && csearch.getAttribute('aria-label').startsWith('Поиск: Где стоит'),
    'у списка «Где стоит» — поле поиска, фокус в нём');
  const allOpts = shownOpts().length;
  type(csearch, '7Б подъезд 1 этаж 3');
  assert(shownOpts().length >= 1 && shownOpts().length < allOpts && shownOpts().every(o => /7Б/.test(o.textContent) && /Этаж 3/.test(o.textContent)) &&
    cmenu.querySelector('.combo-count').textContent.startsWith('Найдено: ' + shownOpts().length + ' из '), 'поиск по словам сужает список: ' + shownOpts().length + ' из ' + allOpts);
  press(csearch, 'ArrowDown');
  press(csearch, 'Enter');
  assert(!d.querySelector('.combo-menu') && /7Б.*Этаж 3/.test(d.getElementById('pPlace').selectedOptions[0].textContent) && d.activeElement === placeTrigger,
    'Enter выбрал найденное, фокус вернулся на поле: ' + d.getElementById('pPlace').selectedOptions[0].textContent);
  click(placeTrigger, 'Где стоит');
  type(d.querySelector('.combo-search'), 'нет такого места');
  assert(!d.querySelector('.combo-empty').hidden, 'ничего не найдено — так и сказано');
  press(d.querySelector('.combo-search'), 'Escape');
  assert(!d.querySelector('.combo-menu') && modalVisible(), 'Esc в поиске закрывает список, но не окно');
  cancelModal();

  console.log('— шаг 7: шрифты не меньше 12 px —');
  const css = Array.from(d.querySelectorAll('style')).map(s => s.textContent).join('\n');
  const small = (css.match(/font-size:\s*[\d.]+px/g) || []).filter(x => parseFloat(x.split(':')[1]) < 12)
    .concat((css.match(/font:\s*\d+\s+[\d.]+px/g) || []).filter(x => parseFloat(x.split(/\s+/)[2]) < 12))
    .concat(css.match(/font-size:\s*[\d.]+r?em/g) || []);
  assert(!small.length && !/font-size="1[01]"/.test(html), 'в CSS нет шрифтов меньше 12 px и em/rem: ' + small.join(', '));

  console.log('— шаг 7: иконки — aria-hidden, кнопки-иконки — aria-label —');
  const iconCheck = (where) => {
    const bad = Array.from(d.querySelectorAll('.material-symbols-outlined')).filter(i => i.getAttribute('aria-hidden') !== 'true');
    const mute = Array.from(d.querySelectorAll('button')).filter(b => {
      const t = Array.from(b.childNodes).filter(n => !(n.nodeType === 1 && n.getAttribute('aria-hidden') === 'true')).map(n => n.textContent).join('').trim();
      return !t && !b.getAttribute('aria-label') && !b.getAttribute('aria-labelledby');
    });
    assert(!bad.length && !mute.length, where + ': у иконок aria-hidden, у кнопок без текста — aria-label: ' +
      bad.slice(0, 3).map(i => i.textContent).join(',') + ' / ' + mute.slice(0, 3).map(b => b.className).join(','));
  };
  openPanel('Въезд на территорию', 'Отрадное');
  iconCheck('карточка панели и дерево');
  scopeTo('Отрадное');
  iconCheck('карточка объекта');
  openFleet();
  iconCheck('таблица парка');
  click(d.querySelector('.tree-tab[data-tab="access"]'), 'доступ');
  iconCheck('вкладка «Доступ»');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  menu(liByName('house', 'дом 7А'), 'delete-node');
  iconCheck('окно удаления');
  cancelModal();

  console.log('— шаг 7: статус не только цветом —');
  click(d.querySelector('.tree-tab[data-tab="equip"]'), 'lens equip');
  const dots = Array.from(d.querySelectorAll('#treeContainer .status-dot'));
  assert(dots.length > 5 && dots.every(x => x.getAttribute('role') === 'img' && /^(На связи|Заблокирована|Нет SIP-регистрации|Облако не достаёт|Не на связи)$/.test(x.getAttribute('aria-label'))),
    'у точки статуса в дереве — подпись для читалки: ' + Array.from(new Set(dots.map(x => x.getAttribute('aria-label')))).join(', '));
  assert(/\.status-dot\.off \{[^}]*border: 2px solid/.test(css) && /\.status-dot\.blocked \{[^}]*border-radius: 1px/.test(css),
    'и разная форма: «нет связи» — кольцо, «заблокирована» — квадрат');

  console.log('— шаг 7: контраст токенов не ниже 4.5:1 —');
  const tokens = (re) => { const m = re.exec(css); const o = {}; (m ? m[1] : '').replace(/--(one-[\w-]+):\s*(#[0-9A-Fa-f]{6})/g, (_, k, v) => { o[k] = v; }); return o; };
  const lightTok = Object.assign(tokens(/:root,\s*\[data-theme="light"\] \{([^}]*)\}/), tokens(/:root:not\(\[data-theme="dark"\]\),\s*\[data-theme="light"\] \{([^}]*)\}/));
  const darkAll = css.match(/\[data-theme="dark"\] \{[^}]*\}/g) || [];
  const darkTok = Object.assign({}, lightTok);
  darkAll.forEach(b => b.replace(/--(one-[\w-]+):\s*(#[0-9A-Fa-f]{6})/g, (_, k, v) => { darkTok[k] = v; }));
  const lum = (h) => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const pairs = [];
  ['fg', 'fg-muted', 'fg-subtle'].forEach(f => ['surface', 'surface-muted', 'surface-subtle', 'canvas', 'dialog', 'popup', 'editor-bg'].forEach(b => pairs.push([f, b])));
  pairs.push(['fg-placeholder', 'editor-bg'], ['danger', 'surface'], ['danger', 'dialog'], ['danger', 'popup'], ['danger', 'editor-bg'], ['link', 'surface'], ['link', 'dialog'],
    ['info-text', 'info-bg'], ['success-text', 'success-bg'], ['warning-text', 'warning-bg'], ['danger-text', 'danger-bg'], ['warning-text', 'dialog']);
  const low = [];
  [['светлая', lightTok], ['тёмная', darkTok]].forEach(t => pairs.forEach(p => {
    const r = ratio(t[1]['one-' + p[0]], t[1]['one-' + p[1]]);
    if (!(r >= 4.5)) low.push(t[0] + ': ' + p[0] + ' на ' + p[1] + ' — ' + r.toFixed(2));
  }));
  assert(Object.keys(lightTok).length > 50 && !low.length, 'контраст текста и плашек ≥ 4.5:1 в обеих темах: ' + low.join('; '));

  }
  // ===== Шаг 8: удобство по итогам инструкции администратора. Демо — после сброса =====
  {
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  const css = Array.from(d.querySelectorAll('style')).map(x => x.textContent).join('\n');
  const selText = (id) => { const s = d.getElementById(id); return s && s.selectedIndex >= 0 ? s.options[s.selectedIndex].textContent : ''; };

  console.log('— шаг 8: мастер «Новый дом» — объект по умолчанию по домам под элементом адреса —');
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  assert(objPicked('wz').includes('«Отрадное»') && !d.getElementById('wzObjectName') && line('wzObjectsHere').includes('«Отрадное»'),
    'на Юрловском дома «Отрадного» — он выбран по умолчанию, подсказка это говорит: ' + line('wzObjectsHere'));
  pickObj('wz', '');
  assert(!!d.getElementById('wzObjectName') && d.querySelector('label[for="wzObjectName"]').textContent.includes('необязательно'),
    '«Новый объект» — с необязательным полем «Название объекта»');
  cancelModal();
  // Второй объект на той же улице: по умолчанию — тот, у кого здесь больше домов
  openByName('addr', 'Юрловский проезд');
  click(action('add-house'), 'дом в окне');
  assert(objPicked('m').includes('«Отрадное»'), 'окно «Новый дом» выбирает объект по тому же правилу');
  d.getElementById('hp-num').value = '20';
  pickObj('m', '');
  type(d.getElementById('mObjectName'), 'Второй ЖК');
  click(d.getElementById('mOk'), 'дом 20');
  assert(lastToast().textContent.includes('Дом создан') && Array.from(scopeSelect.options).some(o => o.textContent.endsWith('Второй ЖК')),
    'новый объект с заданным названием: ' + lastToast().textContent);
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  assert(objPicked('wz').includes('«Отрадное»') && line('wzObjectsHere').includes('На этой улице есть дома объектов: «Отрадное» — 2 дома, «Второй ЖК» — 1 дом'),
    'несколько объектов: выбран тот, у кого больше домов, подсказка их называет: ' + line('wzObjectsHere'));
  cancelModal();
  // Элемент адреса без домов — «Новый объект»
  menu(liByName('country', 'Россия'), 'add-addr');
  type(d.getElementById('mName'), 'Шаговая улица');
  click(d.getElementById('mOk'), 'новый элемент');
  menu(liByName('addr', 'Шаговая улица'), 'add-house-wizard');
  assert(d.getElementById('wzObject').value === '' && !!d.getElementById('wzObjectName') && !d.getElementById('wzObjectsHere'),
    'под элементом без домов по умолчанию — «Новый объект»');
  cancelModal();
  scopeTo('Отрадное');
  click(action('add-house-wizard'), 'мастер из карточки объекта');
  assert(objPicked('wz').includes('«Отрадное»'), 'из карточки объекта — этот объект');
  cancelModal();

  console.log('— шаг 8: правда о сервере в окне нового дома —');
  change(scopeSelect, '');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('addr', 'Юрловский проезд');
  click(action('add-house'), 'дом в окне');
  pickObj('m', '');
  const srvText = 'сервер объекта меняет администратор облака операцией «Сменить сервер…» в карточке объекта';
  assert(modalText().includes(srvText) && !modalText().includes('сменить его можно в карточке объекта'), 'окно «Новый дом»: ' + srvText);
  cancelModal();
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  assert(modalText().includes(srvText), 'и мастер');
  cancelModal();
  assert(!html.includes('сменить его можно в карточке объекта') && !html.includes('перенесите объекты на другой сервер в их карточках'),
    'обещаний править сервер в карточке в тексте прототипа больше нет');

  console.log('— шаг 8: «Новый объект» в списке объектов — мастер с выбранным новым объектом —');
  change(scopeSelect, 'list');
  const newObj = d.getElementById('newObjectBtn');
  assert(cardType() === 'Раздел «Объекты»' && !!newObj && newObj.textContent.includes('Новый объект') &&
    newObj.title.includes('объект появляется вместе с первым домом') && line('newObjectNote') === 'объект появляется вместе с первым домом',
    'в списке объектов — «Новый объект», подсказка: объект появляется вместе с первым домом');
  click(newObj, 'Новый объект');
  change(d.getElementById('wzParent'), optionOf('wzParent', t => t.endsWith('Юрловский проезд')).value);
  // Шаг 10 (мелочь c): на улице с домами объекта выбор объекта явный —
  // ни один вариант не отмечен, «Далее» недоступно
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Новый объект — мастер «Новый дом»' &&
    objRadios('wz').length > 2 && !objRadios('wz').some(r => r.checked) && d.getElementById('wzNext').disabled &&
    line('wzObjectSuggest').includes('Выберите явно') && d.getElementById('wzParent').options.length > 3,
    'мастер «Новый объект» на Юрловском: объект не выбран, «Далее» недоступно, элемент адреса выбирается: ' + d.getElementById('wzParent').options.length);
  pickObj('wz', '');
  assert(!d.getElementById('wzNext').disabled && !!d.getElementById('wzObjectName') && d.getElementById('wzObject').value === '',
    'выбрали «Новый объект» явно — «Далее» доступно, есть «Название объекта»');
  type(d.getElementById('wz-hp-num'), '77');
  type(d.getElementById('wzObjectName'), 'ЖК Тест');
  wzNext(); wzNext(); wzNext(); wzNext(); wzNext();
  assert(wzStep() === 5 && line('wzSummary').includes('в новом объекте «ЖК Тест»'), 'предпросмотр: новый объект с заданным названием: ' + line('wzSummary'));
  click(d.getElementById('wzCreate'), 'создать');
  assert(line('wzDone').includes('и объект «ЖК Тест»'), 'создан дом и объект «ЖК Тест»: ' + line('wzDone'));
  click(d.getElementById('wzClose'), 'готово');
  service('role-viewer');
  change(scopeSelect, 'list');
  assert(d.getElementById('newObjectBtn').getAttribute('aria-disabled') === 'true', 'в роли «Только просмотр» кнопка недоступна');
  service('role-cloud');

  console.log('— шаг 8: таблица парка — «Связь» и «Запись» за названием, без прокрутки вбок —');
  openFleet();
  const fHeads = Array.from(d.querySelectorAll('.fleet-table th')).map(th => th.textContent.replace(/arrow_\w+/, '').trim());
  assert(fHeads.join('|') === 'Панель|Связь|Запись в панель|Объект и место|Зона · вызывает|SIP и адрес', 'колонки парка: ' + fHeads.join(', '));
  const fr = fleetRow('Калитка подземного въезда');
  assert(fr && fr.querySelector('[data-f="type"]').textContent === 'Калитка · уровень −1' && fr.querySelector('[data-f="place"]').textContent === 'территория' &&
    fr.querySelector('[data-f="ip"]').textContent.length > 0, 'вторые строки: тип и уровень, место, адрес');
  assert(/\.fleet-table td\.f-wrap \{[^}]*white-space: normal/.test(css) && /\.imp-table td\.imp-what \{[^}]*min-width: 220px/.test(css) &&
    /\.data-table td\.path \{[^}]*min-width/.test(css) && /\.data-table td\.num \{ width: 1%; \}/.test(css),
    'перенос: места и зоны в парке, «Что будет» в импорте с минимальной шириной, путь в таблице помещений, узкие числа');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  viewRow('premises');
  assert(tblRows()[0].cells[1].classList.contains('path'), 'у пути «дом › подъезд › этаж» — свой класс переноса');
  click(ioBtn('import', 'premises'), 'импорт');
  impText('дом;подъезд;этаж;номер;тип;код\nЮрловский проезд, дом 7А;Подъезд 1;1;9999;Квартира;');
  assert(!!d.querySelector('#impTable td.imp-what'), 'в предпросмотре импорта колонка «Что будет» — imp-what');
  cancelModal();

  console.log('— шаг 8: текст в плитках переносится, полный — в подсказке —');
  openPanel('Дверь: Подъезд 1 (7Б)');
  const tiles = Array.from(d.querySelectorAll('#cardStats .value.text'));
  // Шаг 10 (мелочь f): «Где стоит» — коротко, полный адрес — в подсказке
  const where = tiles.find(v => v.parentNode.querySelector('.label').textContent === 'Где стоит');
  assert(tiles.length >= 4 && tiles.filter(v => v !== where).every(v => v.title === v.textContent) && tiles.some(v => v.textContent === 'Нужно записать'),
    'у текста плиток — title с полным текстом: ' + tiles.map(v => v.title).join(' | '));
  assert(!!where && where.textContent === 'дом 7Б › Подъезд 1' && where.title === 'Россия › Москва › Отрадное › Юрловский проезд › дом 7Б › Подъезд 1',
    '«Где стоит» — «дом 7Б › Подъезд 1», полный адрес — в подсказке: ' + (where ? where.textContent + ' / ' + where.title : '—'));
  assert(/\.stat-item \.stat-info \.value\.text \{[^}]*-webkit-line-clamp: 2/.test(css) && /\.value\.text \{[^}]*white-space: normal/.test(css),
    'в две строки, дальше — многоточие');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('house', 'дом 7Б');
  assert(Array.from(d.querySelectorAll('#cardStats .value')).filter(v => !/^[\d\s.,−-]*$/.test(v.textContent)).every(v => v.classList.contains('text') && v.title === v.textContent),
    'слова в плитке — всегда «текст» с подсказкой, даже если карточка этого не сказала');

  console.log('— шаг 8: одинаковые названия панелей различимы в окнах —');
  scopeTo('Отрадное');
  menu(liByName('house', 'дом 7Б'), 'merge');
  change(d.getElementById('mTarget'), optionOf('mTarget', t => t.startsWith('Раменки-парк')).value);
  assert(line('mPreview').includes('«Въезд на территорию · Отрадное»') && line('mPreview').includes('«Въезд на территорию · Раменки-парк»'),
    'объединение: «Въезд на территорию · Отрадное» и «… · Раменки-парк»: ' + line('mPreview'));
  cancelModal();
  openByName('premise', 'Квартира 111');
  click(action('bind-panels'), 'панели помещения');
  assert(Array.from(d.querySelectorAll('#bindPickList .modal-option')).every(o => /^(территория|Юрловский проезд)/.test(o.dataset.subOff)),
    'в выборе панелей у каждой — место: ' + d.querySelector('#bindPickList .modal-option').dataset.subOff);
  cancelModal();

  console.log('— шаг 8: «Без жильцов» и «Вызов никуда не уйдёт» — раздельно —');
  scopeTo('ЖК Тест');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  viewRow('premises');
  const testTotal = tblRows().length;
  assert(testTotal > 100 && tfCount('empty') === '· ' + testTotal && tfCount('nowhere') === '· 0' && statValue('Без жильцов') === String(testTotal) && statValue('Вызов никуда не уйдёт') === '0',
    'новый дом без жильцов — весь в «Без жильцов», «Вызов никуда» — 0: ' + tfCount('empty'));
  assert(!tblRows()[0].cells[5].querySelector('.pill'), 'в колонке «Устройств» у помещения без жильцов — серый 0, не тревога');
  type(d.getElementById('tblSearch'), 'Квартира 1');
  click(tblRows().find(tr => tblNames()[tblRows().indexOf(tr)] === 'Квартира 1'), 'квартира 1');
  assert(d.getElementById('callLine').dataset.call === 'empty' && !d.getElementById('callLine').classList.contains('card-alert') &&
    callLine().includes('Жильцов пока нет'), 'в карточке — нейтрально: ' + callLine());
  click(d.getElementById('inviteBtn'), 'пригласить');
  type(d.getElementById('iEmail'), 'step8-a@mail.ru');
  click(d.getElementById('iOk'), 'пригласить');
  assert(d.getElementById('callLine').dataset.call === 'nowhere' && d.getElementById('callLine').classList.contains('card-alert') &&
    callLine().includes('жильцы с действующим членством есть, но ни одного включённого устройства'), 'жилец без устройств — «Вызов никуда не уйдёт»: ' + callLine());
  viewRow('premises');
  type(d.getElementById('tblSearch'), '');
  assert(tfCount('nowhere') === '· 1' && tfCount('empty') === '· ' + (testTotal - 1), 'плашки: без жильцов ' + tfCount('empty') + ', вызов никуда ' + tfCount('nowhere'));
  tblFilter('nowhere');
  assert(tblNames().join() === 'Квартира 1' && !!tblRows()[0].cells[5].querySelector('.pill.warn'), 'фильтр «Вызов никуда не уйдёт» — только оно, «0» тревожный');
  tblFilter('all');
  scopeTo('Раменки-парк');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  viewRow('premises');
  type(d.getElementById('tblSearch'), 'Офис 2');
  click(tblRows()[0], 'Офис 2');
  assert(callLine().includes('Жильцов пока нет') && callLine().includes('нежилого помещения это обычно'), 'нежилое без жильцов — тоже не тревога: ' + callLine());

  console.log('— шаг 8: «Добавить» во вкладке «Жильцы» — приглашение с выбором помещения —');
  scopeTo('Отрадное');
  peopleTab();
  click(d.getElementById('addButton'), 'Добавить');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Пригласить жильца' && d.activeElement.id === 'iPremiseSearch' &&
    d.querySelector('label[for="iPremiseSearch"]').textContent.includes('в объекте «Отрадное»') && line('iPremiseChosen') === 'Помещение не выбрано',
    'окно приглашения с поиском помещения в границах объекта, фокус на поиске');
  type(d.getElementById('iEmail'), 'step8-b@mail.ru');
  click(d.getElementById('iOk'), 'без помещения');
  assert(modalVisible() && line('iPremiseSearch-err').includes('Выберите помещение') && d.getElementById('iPremiseSearch').getAttribute('aria-invalid') === 'true',
    'без помещения — ошибка под полем');
  type(d.getElementById('iPremiseSearch'), '1021');
  assert(!d.querySelector('#iPremiseList [data-pick-premise]'), 'код 1021 есть в CityBay — в «Отрадном» не находится');
  type(d.getElementById('iPremiseSearch'), 'дом 7А 111');
  const pick = d.querySelector('#iPremiseList [data-pick-premise]');
  assert(!!pick && pick.textContent.includes('Квартира 111'), 'по дому и номеру — Квартира 111 первой: ' + (pick ? pick.textContent : ''));
  click(pick, 'выбрать');
  assert(line('iPremiseChosen').startsWith('Выбрано: Квартира 111') && d.activeElement.id === 'iEmail', 'выбранное помещение — строкой, фокус на email');
  type(d.getElementById('iEmail'), 'novikova@mail.ru');
  click(d.getElementById('iOk'), 'повтор');
  assert(modalVisible() && line('iErr').includes('уже член помещения «Квартира 111»'), 'те же проверки, что в карточке помещения: ' + line('iErr'));
  type(d.getElementById('iEmail'), 'step8-b@mail.ru');
  click(d.getElementById('iOk'), 'пригласить');
  assert(!modalVisible() && lastToast().textContent.includes('Приглашение отправлено на step8-b@mail.ru') && !!personRow('step8-b@mail.ru'),
    'приглашение из вкладки «Жильцы» — жилец в списке');
  change(scopeSelect, '');
  peopleTab();
  click(d.getElementById('addButton'), 'Добавить без объекта');
  assert(d.querySelector('label[for="iPremiseSearch"]').textContent.includes('во всех объектах'), 'без объекта — поиск по всем');
  type(d.getElementById('iPremiseSearch'), 'код 1021');
  assert(!!d.querySelector('#iPremiseList [data-pick-premise]') && d.querySelector('#iPremiseList [data-pick-premise]').textContent.includes('CityBay'),
    'код 1021 находит квартиру CityBay, рядом — объект');
  cancelModal();

  console.log('— шаг 8: удаление дома — и короткое имя, и полное —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  menu(liByName('house', 'дом 7Б'), 'delete-node');
  const delLabel = d.querySelector('label[for="delConfirm"]').textContent;
  assert(delLabel.includes('«дом 7Б»') && delLabel.includes('«Юрловский проезд, дом 7Б»'), 'подсказка называет оба варианта: ' + delLabel);
  const delOk = d.getElementById('delOk');
  type(d.getElementById('delConfirm'), '  юрловский   ПРОЕЗД, дом 7б ');
  const fullOk = !delOk.disabled;
  type(d.getElementById('delConfirm'), 'ДОМ 7Б');
  const shortOk = !delOk.disabled;
  type(d.getElementById('delConfirm'), 'дом 7');
  assert(fullOk && shortOk && delOk.disabled, 'полное и короткое — без учёта регистра и пробелов; «дом 7» — нет');
  cancelModal();

  console.log('— шаг 8: выданный ключ — «Записать в N панелей сейчас» —');
  scopeTo('Отрадное');
  click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  click(d.getElementById('addButton'), 'выдать ключ');
  change(d.getElementById('kHolderType'), 'service');
  type(d.getElementById('kService'), 'шаг 8');
  type(d.getElementById('kValue'), '0B0C0D0E');
  click(d.getElementById('kOk'), 'выдать');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Нужно записать в панели' && line('writeOffer').includes('выдан «шаг 8»') &&
    line('writeNowBtn') === 'Записать в 10 панелей сейчас' && line('writeLater') === 'Позже' && d.activeElement.id === 'writeNowBtn',
    'итог окна предлагает записать: ' + line('writeNowBtn'));
  click(d.getElementById('writeNowBtn'), 'записать сейчас');
  assert(!modalVisible(), 'окно закрылось, запись идёт');
  await sleep(700);
  assert(/Записано в \d+ из 10 панелей/.test(lastToast().textContent), 'панели записаны: ' + lastToast().textContent);
  openAccessRow('шаг 8');
  click(d.getElementById('keyEdit'), 'изменить ключ');
  type(d.getElementById('kValue'), '0B0C0D0F');
  click(d.getElementById('kOk'), 'сохранить ключ');
  assert(modalVisible() && line('writeOffer').includes('сохранён') && /^Записать в \d+ (панель|панели|панелей) сейчас$/.test(line('writeNowBtn')),
    'и после правки ключа (раньше — поста консьержа): ' + line('writeNowBtn'));
  click(d.getElementById('writeLater'), 'Позже');
  assert(!modalVisible() && lastToast().textContent.includes('ждёт записи в'), '«Позже» — окно закрыто, тост напоминает: ' + lastToast().textContent);

  console.log('— шаг 8: удаление членства — ключи названы, флажок блокировки —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('premise', 'Квартира 111', inside('дом 7А'));
  click(rowIn('members', 'Новикова').querySelector('[data-people="member-delete"]'), 'удалить членство');
  assert(d.getElementById('blockMemberKeys').checked && line('unmemberKeys').includes('04B7C1D2E3F481') &&
    d.querySelector('label[for="blockMemberKeys"]').textContent.startsWith('Заблокировать эти ключи и коды'),
    'окно называет ключ по помещению, флажок включён: ' + line('unmemberKeys'));
  confirmOk();
  // Шаг 10 (мелочь a): после блокировки — сразу предложение записать панели
  assert(modalVisible() && line('writeOffer').includes('заблокировано 1 ключ или код') && !!d.getElementById('writeOfferDanger') &&
    line('writeOfferDanger').includes('Пока панели не записаны, ключ открывает дверь') && /^Записать в \d+ (панель|панели|панелей) сейчас$/.test(line('writeNowBtn')),
    'ключ заблокирован вместе с членством — окно «Записать сейчас», ключ пока открывает дверь: ' + line('writeOffer'));
  click(d.getElementById('writeLater'), 'Позже');
  change(scopeSelect, '');
  peopleTab();
  openPerson('Новикова Елена');
  assert(rowIn('pkeys', '04B7C1D2E3F481').textContent.includes('заблокирован'), 'в карточке человека ключ — заблокирован');

  console.log('— шаг 8: «Заменить панель» —');
  openPanel('Дверь: Подъезд 1 (7Б)');
  const before = { sip: readonlySip(), pwd: d.getElementById('sipPassword').value, calls: statValue('Кого вызывает'), place: statValue('Где стоит') };
  click(d.getElementById('replacePanelBtn'), 'заменить');
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Заменить панель «Дверь: Подъезд 1 (7Б) · Отрадное, Юрловский проезд, дом 7Б»' &&
    line('rPwdNote').includes('старая панель с прежним паролем больше не сможет зарегистрироваться') &&
    line('rNoMove') === 'В другой объект панель не переносится: удалите её и создайте там.' && modalText().includes('SIP-номер ' + before.sip),
    'окно: что остаётся, перевыпуск пароля, перенос в другой объект — нет');
  change(d.getElementById('rVendor'), 'BAS-IP');
  type(d.getElementById('rHost'), 'bad host/x');
  click(d.getElementById('rOk'), 'заменить');
  assert(modalVisible() && line('rErr').includes('IP или имя'), 'адрес — по правилу окна новой панели');
  type(d.getElementById('rHost'), '10.9.9.9');
  // Шаг 11 (В.5): без логина и пароля веб-API замена недоступна
  type(d.getElementById('rLogin'), 'admin');
  type(d.getElementById('rPassword'), 'secret');
  click(d.getElementById('rOk'), 'заменить');
  assert(!modalVisible() && meta('vendor').value === 'BAS-IP' && meta('host').value === '10.9.9.9' && readonlySip() === before.sip &&
    d.getElementById('sipPassword').value !== before.pwd && statValue('Кого вызывает') === before.calls && statValue('Где стоит') === before.place,
    'новая модель и адрес; SIP-номер, место и зона те же, пароль новый');
  assert(line('writeLine').includes('нужно записать: новая панель') && line('checkLine').includes('не проверялась'),
    'после замены — «нужно записать: новая панель», связь не проверялась');
  const pMenu = liByName('panel', 'Дверь: Подъезд 1 (7Б)');
  if (pMenu) {
    click(pMenu.querySelector(':scope > .node-content .btn-more'), 'меню');
    assert(!!d.querySelector('.node-dropdown.open [data-action="replace-panel"]'), 'и в меню действий панели');
    click(d.body, 'закрыть меню');
  }

  console.log('— шаг 8: у кнопок в заголовках разделов — видимая подпись —');
  const labelsOf = () => Array.from(d.querySelectorAll('#cardSections .section-action')).map(b => (b.querySelector('.sa-label') || {}).textContent || '');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('premise', 'Квартира 111', inside('дом 7А'));
  assert(labelsOf().includes('Панели…') && action('bind-panels').getAttribute('aria-label').startsWith('Панели…'), 'скрепка — «Панели…»: ' + labelsOf().join(', '));
  scopeTo('Отрадное');
  assert(labelsOf().includes('Новый дом'), 'в карточке объекта — «Новый дом»: ' + labelsOf().join(', '));
  const seen = [];
  [() => openByName('addr', 'Юрловский проезд'), () => openByName('house', 'дом 7А'), () => openByName('entrance', 'Подъезд 1', inside('дом 7А')),
    () => openPanel('Дверь: Подъезд 1 (7Б)')].forEach(f => { f(); seen.push.apply(seen, labelsOf()); });
  assert(seen.length >= 6 && seen.every(t => t.trim().length > 0), 'у всех кнопок разделов есть подпись: ' + seen.join(', '));

  console.log('— шаг 8: даты — ДД.ММ.ГГГГ, маска и проверка, хранение ISO —');
  click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  openByName('premise', 'Квартира 111', inside('дом 7А'));
  click(d.getElementById('inviteBtn'), 'пригласить');
  const iUntil = d.getElementById('iUntil');
  assert(iUntil.type === 'text' && iUntil.placeholder === 'ДД.ММ.ГГГГ' && iUntil.getAttribute('inputmode') === 'numeric', 'поле даты — текст с подсказкой формата');
  type(iUntil, '3102');
  assert(iUntil.value === '31.02', 'маска ставит точки: ' + iUntil.value);
  type(iUntil, '31022027');
  type(d.getElementById('iEmail'), 'step8-c@mail.ru');
  click(d.getElementById('iOk'), 'пригласить');
  assert(modalVisible() && line('iUntil-err') === 'Такой даты нет: 31.02.2027' && iUntil.getAttribute('aria-invalid') === 'true',
    'несуществующая дата — ошибка под полем: ' + line('iUntil-err'));
  type(iUntil, '28022027');
  assert(!d.getElementById('iUntil-err'), 'исправили — ошибка ушла');
  click(d.getElementById('iOk'), 'пригласить');
  assert(!modalVisible() && rowIn('members', 'step8-c@mail.ru').textContent.includes('до 28.02.2027'), 'срок сохранён: до 28.02.2027');
  scopeTo('Отрадное');
  const cd = meta('contractDate');
  assert(cd.type === 'text' && cd.placeholder === 'ДД.ММ.ГГГГ' && cd.value === '12.03.2026', 'дата договора — ДД.ММ.ГГГГ: ' + cd.value);
  change(cd, '31.04.2026');
  assert(line('fm-contractDate-err').includes('такой даты нет'), 'дата договора проверяется: ' + line('fm-contractDate-err'));
  change(meta('contractDate'), '15.04.2026');
  assert(meta('contractDate').value === '15.04.2026' && !d.getElementById('fm-contractDate-err'), 'дата договора сохранена');
  click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  click(d.getElementById('addButton'), 'выдать ключ');
  assert(d.getElementById('kFrom').placeholder === 'ДД.ММ.ГГГГ' && d.getElementById('kUntil').placeholder === 'ДД.ММ.ГГГГ', 'в окне ключа — те же поля');
  change(d.getElementById('kHolderType'), 'service');
  type(d.getElementById('kService'), 'даты');
  type(d.getElementById('kValue'), '0C0D0E0F');
  type(d.getElementById('kUntil'), '31.13.2027');
  click(d.getElementById('kOk'), 'выдать');
  assert(modalVisible() && line('kUntil-err').includes('Такой даты нет'), 'и в окне ключа: ' + line('kUntil-err'));
  type(d.getElementById('kUntil'), '31.12.2027');
  okLater('kOk', 'выдать');
  assert(!modalVisible() && statValue('Срок') === 'до 31.12.2027', 'ключ выдан до 31.12.2027: ' + statValue('Срок'));
  peopleTab();
  viewRow('residents');
  click(ioBtn('import', 'residents'), 'импорт жильцов');
  impText(['email;имя;помещение;роль;с;по',
    'd1@mail.ru;;дом 7А / Квартира 111;гость;01.12.2026;31.12.2027',
    'd2@mail.ru;;дом 7А / Квартира 112;гость;2026-12-01;2027-12-31',
    'd3@mail.ru;;дом 7А / Квартира 112;гость;;31.13.2027'].join('\n'));
  assert(impStatuses().join() === 'add,add,error' && impRowText(2).includes('такой даты нет'), 'импорт: ДД.ММ.ГГГГ и ГГГГ-ММ-ДД, несуществующая — ошибка: ' + impRowText(2));
  cancelModal();
  click(d.querySelector('#cardSections .bulk-all'), 'все жильцы');
  click(bulkBtn('extend'), 'продлить');
  assert(/^\d\d\.\d\d\.\d{4}$/.test(d.getElementById('beUntil').value) && d.getElementById('beUntil').placeholder === 'ДД.ММ.ГГГГ',
    'массовое продление — то же поле: ' + d.getElementById('beUntil').value);
  type(d.getElementById('beUntil'), '30.02.2028');
  click(d.getElementById('beOk'), 'продлить');
  assert(modalVisible() && line('beUntil-err').includes('Такой даты нет'), 'и проверка та же');
  cancelModal();
  click(bulkBtn('clear'), 'снять');
  }
  // ===== Шаг 9: полировка по итогам инструкции администратора. Демо — после сброса =====
  {
  service('service-reset');
  click(d.getElementById('resetOk'), 'resetOk');
  const css = Array.from(d.querySelectorAll('style')).map(x => x.textContent).join('\n');
  const addrTab = () => click(d.querySelector('.tree-tab[data-tab="addr"]'), 'lens addr');
  // Видимая подпись кнопки — текст без значка
  const btnText = (b) => Array.from(b.childNodes).filter(n => !(n.classList && n.classList.contains('material-symbols-outlined')))
    .map(n => n.textContent).join('').trim();
  const emptyText = (key) => (d.querySelector('[data-list-body="' + key + '"] .list-empty') || {}).textContent || '';

  console.log('— шаг 9: помещение без жильцов — спокойный тон, тревога только «Вызов никуда не уйдёт» —');
  const calm = 'Жильцов пока нет. Пригласите их кнопкой «Пригласить» — или загрузите списком во вкладке «Жильцы»';
  scopeTo('Отрадное');
  addrTab();
  // В демо все квартиры заселены — новая квартира на этаже дома 7Б
  openByName('floor', 'Этаж 5', inside('дом 7Б'));
  click(action('add-premise'), 'помещение');
  const newNo = d.getElementById('mNumber').value;
  click(d.getElementById('mOk'), 'создать');
  openByName('premise', 'Квартира ' + newNo, inside('дом 7Б'));
  assert(cardType() === 'Помещение' || cardTitle() === 'Квартира ' + newNo, 'новая квартира ' + newNo + ' без жильцов открыта');
  assert(emptyText('members') === calm && !sections().includes('Членов нет') && !sections().includes('звонить с панели некому'),
    'пустой список «Члены» — спокойно: ' + emptyText('members'));
  assert(d.getElementById('callLine').dataset.call === 'empty' && !d.querySelector('#cardSections .card-alert.call-line'),
    'строка вызова — тоже спокойная, тревожной плашки нет');
  click(d.getElementById('inviteBtn'), 'пригласить');
  type(d.getElementById('iEmail'), 'step9-a@mail.ru');
  click(d.getElementById('iOk'), 'пригласить');
  assert(d.getElementById('callLine').dataset.call === 'nowhere' && d.getElementById('callLine').classList.contains('card-alert') &&
    callLine().includes('Вызов никуда не уйдёт: жильцы с действующим членством есть'), 'жилец есть, устройств нет — тревога «Вызов никуда не уйдёт»');
  scopeTo('Раменки-парк');
  addrTab();
  viewRow('premises');
  type(d.getElementById('tblSearch'), 'Офис 2');
  click(tblRows()[0], 'Офис 2');
  assert(emptyText('members') === calm && !d.querySelector('#cardSections .card-alert.call-line'), 'нежилое без жильцов — так же спокойно');
  viewRow('premises');
  type(d.getElementById('tblSearch'), '');

  console.log('— шаг 9: мастер сам выбирает префикс, если въезд вызывает весь объект —');
  change(scopeSelect, '');
  addrTab();
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  type(d.getElementById('wz-hp-num'), '9');
  wzTo(2);
  const why = 'В объекте есть въезд, который вызывает весь объект: коды квартир разных домов не должны совпадать';
  assert(d.getElementById('wzScheme').value === 'prefix' && d.getElementById('wzPrefix').value === '1' && line('wzSchemeWhy').includes(why),
    'на шаге «Нумерация и коды» — «префикс дома + номер», префикс 1, и почему: ' + line('wzSchemeWhy'));
  wzTo(5);
  assert(!!d.getElementById('wzNoConflicts') && !wzCreate().disabled && wzRows()[0].includes('1001 … 1036'),
    'предпросмотр без конфликтов, коды 1001…: ' + wzRows()[0]);
  wzTo(2);
  assert(d.getElementById('wzScheme').value === 'prefix' && d.getElementById('wzPrefix').value === '1', '«Назад» к шагу 2 — выбор на месте');
  change(d.getElementById('wzScheme'), 'number');
  assert(!d.getElementById('wzSchemeWhy') && !d.getElementById('wzPrefix'), 'вернули «= номер квартиры» — подсказка ушла');
  wzTo(5);
  assert(/Конфликты кодов вызова: \d+/.test(line('wzConflicts')) && line('wzConflicts').includes('панель «Въезд на территорию»') && wzCreate().disabled,
    'предпросмотр показывает конфликты: ' + line('wzConflicts').slice(0, 40));
  wzTo(1);
  wzTo(2);
  assert(d.getElementById('wzScheme').value === 'number', 'выбор руками мастер больше не меняет');
  cancelModal();
  menu(liByName('addr', 'Юрловский проезд'), 'add-house-wizard');
  type(d.getElementById('wz-hp-num'), '9');
  pickObj('wz', '');
  wzTo(2);
  assert(d.getElementById('wzScheme').value === 'number' && !d.getElementById('wzSchemeWhy'), 'новый объект — своих панелей нет, «= номер квартиры»');
  cancelModal();

  console.log('— шаг 9: парк и предпросмотр импорта — столбцы, email и даты —');
  openFleet();
  assert(d.querySelector('#fleetBody tr td').classList.contains('f-name') && /#fleetBody td\.f-name \{ min-width: 200px; \}/.test(css) &&
    /\.fleet-table:not\(\.data-table\) th\[aria-sort="none"\] \.material-symbols-outlined \{ display: none; \}/.test(css),
    'у столбца «Панель» — своя ширина; стрелка несортированного столбца не сдвигает подпись');
  const noIp = Array.from(d.querySelectorAll('#fleetBody [data-f="ip"]')).find(x => x.textContent === 'адрес не задан');
  assert(!noIp || !noIp.classList.contains('mono'), '«адрес не задан» — обычным текстом, переносится');
  scopeTo('Отрадное');
  peopleTab();
  viewRow('residents');
  click(ioBtn('import', 'residents'), 'импорт жильцов');
  impText(['email;имя;помещение;роль;с;по',
    'long.name@mail.example.ru;;дом 7А / Квартира 111;гость;2026-12-01;31.12.2027',
    'x9@mail.ru;;дом 7А / Квартира 112;гость;1.2.2027;'].join('\n'));
  const iRows = Array.from(d.querySelectorAll('#impTable tbody tr'));
  const em = iRows[0].cells[1];
  assert(em.classList.contains('imp-email') && em.innerHTML === 'long<wbr>.name@<wbr>mail<wbr>.example<wbr>.ru' && em.textContent === 'long.name@mail.example.ru',
    'email переносится только после «@» и перед точкой: ' + em.innerHTML);
  assert(iRows[0].cells[5].textContent === '01.12.2026' && iRows[0].cells[6].textContent === '31.12.2027' && iRows[1].cells[5].textContent === '01.02.2027' &&
    iRows[0].cells[5].classList.contains('imp-date') && /\.imp-table td\.imp-date \{ white-space: nowrap; \}/.test(css),
    'даты — ДД.ММ.ГГГГ, как бы ни ввели, и не переносятся: ' + [iRows[0].cells[5].textContent, iRows[1].cells[5].textContent].join(', '));
  assert(/\.imp-table td \{ overflow-wrap: break-word; \}/.test(css), 'имена переносятся по словам, а не посреди');
  cancelModal();

  console.log('— шаг 9: «Нужно записать в панели» — панели списком, «и ещё N» —');
  click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  click(d.getElementById('addButton'), 'выдать ключ');
  change(d.getElementById('kHolderType'), 'service');
  type(d.getElementById('kService'), 'шаг 9');
  type(d.getElementById('kValue'), '0A0B0C0D');
  click(d.getElementById('kOk'), 'выдать');
  const wl = () => Array.from(d.querySelectorAll('#writeOfferList li'));
  assert(modalVisible() && wl().length === 6 && wl()[5].textContent === 'и ещё 5' && wl()[0].querySelector('.wl-name').textContent === 'Въезд на территорию' &&
    wl()[0].querySelector('.wl-place').textContent === 'Отрадное', '10 панелей — первые 5 строками, «и ещё 5»: ' + wl().map(x => x.textContent).join(' | '));
  assert(!d.querySelector('#modalOverlay .modal').classList.contains('modal-fixed') && /\.write-list \.wl-place[^{]*\{[^}]*color: var\(--one-fg-muted\)/.test(css),
    'окно по высоте содержимого; место — приглушённо');
  click(d.getElementById('writeLater'), 'Позже');

  console.log('— шаг 9: блокировка, разблокировка, удаление ключа и поста — «Записать сейчас / Позже» —');
  openAccessRow('шаг 9');
  click(d.getElementById('keyBlockToggle'), 'заблокировать');
  confirmOk();
  // Ключ ещё не записывали — ждут записи только панели, где что-то ещё изменилось
  assert(modalVisible() && d.getElementById('modalTitle').textContent === 'Нужно записать в панели' && line('writeOffer').includes('заблокирован') &&
    /^Записать в \d+ (панель|панели|панелей) сейчас$/.test(line('writeNowBtn')), 'блокировка: ' + line('writeOffer') + ' / ' + line('writeNowBtn'));
  click(d.getElementById('writeLater'), 'Позже');
  click(d.getElementById('keyBlockToggle'), 'разблокировать');
  confirmOk();
  assert(modalVisible() && line('writeOffer').includes('разблокирован') && !!d.getElementById('writeNowBtn'), 'разблокировка: ' + line('writeOffer'));
  click(d.getElementById('writeNowBtn'), 'записать сейчас');
  await sleep(700);
  assert(!modalVisible() && /Записано в \d+ из 10 панелей/.test(lastToast().textContent), 'записали сразу: ' + lastToast().textContent);
  openAccessRow('шаг 9');
  click(d.getElementById('keyDelete'), 'удалить ключ');
  confirmOk();
  assert(modalVisible() && line('writeOffer').includes('удалён') && /^Записать в \d+ (панель|панели|панелей) сейчас$/.test(line('writeNowBtn')),
    'удаление ключа: ' + line('writeOffer') + ' / ' + line('writeNowBtn'));
  click(d.getElementById('writeLater'), 'Позже');
  viewRow('keys');
  markRow(tblRows().find(tr => tr.textContent.includes('действует')));
  click(bulkBtn('block-keys'), 'заблокировать');
  confirmOk();
  assert(modalVisible() && line('writeOffer').startsWith('Заблокировано: 1 ключ или код') && !!d.getElementById('writeNowBtn') && bulkRes().startsWith('Заблокировать: сделано 1'),
    'массовая блокировка — итог над таблицей и то же окно: ' + line('writeOffer'));
  click(d.getElementById('writeLater'), 'Позже');
  click(bulkBtn('clear'), 'снять');

  console.log('— шаг 9: поиск помещения — «7Б 5»: дом и номер ровно 5; похожие — отдельно —');
  peopleTab();
  click(d.getElementById('addButton'), 'Добавить');
  const found = (q) => { type(d.getElementById('iPremiseSearch'), q); return Array.from(d.querySelectorAll('#iPremiseList [data-pick-premise] .opt-name')).map(x => x.textContent); };
  const where = () => Array.from(d.querySelectorAll('#iPremiseList [data-pick-premise] .opt-sub')).map(x => x.textContent);
  assert(found('7Б 5').join() === 'Квартира 5 · код 5' && where()[0].includes('дом 7Б') && !d.getElementById('iPremiseSimilar'),
    '«7Б 5» — только квартира 5 дома 7Б: ' + found('7Б 5').join());
  assert(found('5').join() === 'Квартира 5 · код 5', '«5» — номер или код ровно 5, а не 15, 151 и не этаж 5');
  assert(found('этаж 5').join() === 'Квартира 5 · код 5', '«этаж 5» — тоже номер 5: этажи по цифре не совпадают');
  const sim = found('7А 5');
  assert(!!d.getElementById('iPremiseSimilar') && line('iPremiseSimilar') === 'Точных совпадений нет — похожие' && sim.length > 0 &&
    sim.every(t => /^Квартира \d*5\d* /.test(t)) && where().every(t => t.includes('дом 7А')), 'точных нет — «похожие» отдельной группой: ' + sim.slice(0, 3).join(', '));
  assert(found('код 111').join() === 'Квартира 111 · код 111' && found('кв 112').join() === 'Квартира 112 · код 112', '«код 111» и «кв 112» — ровно');
  cancelModal();

  console.log('— шаг 9: кнопки строк — с видимой подписью —');
  addrTab();
  openByName('premise', 'Квартира 111', inside('дом 7А'));
  const mRow = rowIn('members', 'Новикова');
  const labels = (row) => Array.from(row.querySelectorAll('button')).map(btnText);
  assert(labels(mRow).join() === 'Изменить,Удалить' && mRow.querySelector('[data-people="member-delete"]').getAttribute('aria-label') === 'Удалить: Удалить членство',
    'строка членства: ' + labels(mRow).join(', '));
  const fRow = d.querySelector('[data-list-body="fpanels"] .list-item');
  assert(labels(fRow).includes('Не вызывать'), 'строка панели в карточке помещения: ' + labels(fRow).join(', '));
  change(scopeSelect, '');
  peopleTab();
  openPerson('Новикова Елена');
  const lists = ['pmembers', 'pdevices', 'pkeys'].map(k => Array.from(d.querySelectorAll('[data-list-body="' + k + '"] .list-item button')));
  assert(lists[0].length && lists[2].length && lists.every(l => l.every(b => btnText(b).length > 0)),
    'в карточке человека у всех кнопок строк — подпись: ' + lists.map(l => l.map(btnText).join('/')).join(' · '));
  const kRow = d.querySelector('[data-list-body="pkeys"] .list-item');
  assert(labels(kRow).join() === 'Изменить,Заблокировать', 'строка ключа: «Изменить», «Заблокировать»');
  click(kRow.querySelector('[data-access="key-edit"]'), 'изменить ключ');
  assert(modalVisible() && !!d.getElementById('kOk'), '«Изменить» открывает окно ключа');
  cancelModal();
  assert(/\.item-action\.labeled \{[^}]*opacity: 1/.test(css), 'кнопка с подписью видна всегда, не только при наведении');

  console.log('— шаг 9: «Заменить панель» — логин и пароль в линию, имя с местом во всех окнах панели —');
  openPanel('Дверь: Подъезд 1 (7Б)');
  click(d.getElementById('replacePanelBtn'), 'заменить');
  const grid = d.getElementById('rLogin').closest('.pair-grid');
  assert(d.getElementById('modalTitle').textContent === 'Заменить панель «Дверь: Подъезд 1 (7Б) · Отрадное, Юрловский проезд, дом 7Б»' &&
    !!grid && grid.contains(d.getElementById('rPassword')) && /\.pair-grid \{[^}]*align-items: end/.test(css) &&
    d.querySelector('label[for="rLogin"]').textContent === 'Логин веб-API' && d.querySelector('label[for="rPassword"]').textContent === 'Пароль веб-API',
    'заголовок — с местом, поля в одной линии: ' + d.getElementById('modalTitle').textContent);
  cancelModal();
  click(action('bind-flats'), 'помещения панели');
  assert(d.getElementById('modalTitle').textContent === 'Помещения для «Дверь: Подъезд 1 (7Б) · Отрадное, Юрловский проезд, дом 7Б»', 'и «Помещения для …»');
  cancelModal();
  change(meta('zoneId'), meta('zoneId').querySelector('option').value);
  assert(d.getElementById('modalTitle').textContent.startsWith('Сменить зону панели «Дверь: Подъезд 1 (7Б) · Отрадное, Юрловский проезд, дом 7Б»'),
    'и «Сменить зону панели …»: ' + d.getElementById('modalTitle').textContent);
  cancelModal();
  assert(!/openModal\('[^']*«' \+ (n|p|panel)\.name \+ '»/.test(html.replace(/premise\.name|c\.name|a\.name|obj\.name|parent\.name|house\.name/g, '')),
    'заголовков окон с голым именем панели в коде нет');

  console.log('— шаг 9: «Новый объект» из списка — подсказка про дома на улице и «Добавить в …» —');
  change(scopeSelect, 'list');
  click(d.getElementById('newObjectBtn'), 'Новый объект');
  change(d.getElementById('wzParent'), optionOf('wzParent', t => t.endsWith('Юрловский проезд')).value);
  // Шаг 13 (Н-6а по 40/18): кнопка «Добавить в …» повторяла переключатель — её нет
  assert(line('wzObjectSuggest').startsWith('На этой улице уже есть дома объекта «Отрадное». Выберите явно') &&
    !d.getElementById('wzObjectSuggestBtn') && d.querySelector('#modalOverlay .modal').classList.contains('modal-tall') &&
    /\.modal\.modal-fixed\.modal-tall \{[^}]*height: min\(86vh, 860px\)/.test(css),
    'подсказка без кнопки; окно мастера выше, тело прокручивается: ' + line('wzObjectSuggest'));
  pickObj('wz', t => t.includes('«Отрадное»'));
  assert(objPicked('wz').includes('«Отрадное»') && !d.getElementById('wzObjectName') && !d.getElementById('wzObjectSuggest'),
    '«Добавить в «Отрадное»» выбирает объект');
  cancelModal();
  addrTab();
  openByName('addr', 'Юрловский проезд');
  click(action('add-house'), 'окно «Новый дом»');
  pickObj('m', '');
  assert(line('mObjectSuggest').includes('возможно, дом относится к нему'), 'и в окне «Новый дом»');
  click(d.getElementById('mObjectSuggestBtn'), 'Добавить в');
  assert(objPicked('m').includes('«Отрадное»'), 'кнопка выбирает объект и там');
  cancelModal();

  console.log('— шаг 9: плитки и фильтры называются одинаково во всех таблицах —');
  const filterLabel = (b) => b.firstChild.textContent.trim();
  const checkTiles = (where, btnSel, modeAttr) => {
    const tiles = Array.from(d.querySelectorAll('#cardStats .stat-item[data-tile-filter]'));
    const bad = tiles.filter(t => {
      const b = d.querySelector(btnSel + '[' + modeAttr + '="' + t.dataset.tileFilter + '"]');
      return !b || filterLabel(b) !== t.querySelector('.label').textContent;
    });
    assert(tiles.length >= 3 && !bad.length, where + ': плитки = фильтры: ' + tiles.map(t => t.querySelector('.label').textContent).join(', ') +
      (bad.length ? ' / не совпали: ' + bad.map(t => t.querySelector('.label').textContent).join(', ') : ''));
    return tiles.map(t => t.querySelector('.label').textContent);
  };
  openFleet();
  const fleetTiles = checkTiles('парк', '.fleet-filter-btn', 'data-mode');
  addrTab();
  scopeTo('Отрадное');
  viewRow('premises');
  const premTiles = checkTiles('помещения', '[data-tfilter]', 'data-tfilter');
  assert(['Вызов никуда не уйдёт', 'Никакая панель не вызывает', 'Без жильцов', 'Без кода вызова', 'Нежилые'].every(t => premTiles.includes(t)),
    'помещения: «Вызов никуда не уйдёт», «Никакая панель не вызывает», «Без жильцов», «Без кода вызова», «Нежилые»');
  peopleTab();
  viewRow('residents');
  const resTiles = checkTiles('жильцы', '[data-tfilter]', 'data-tfilter');
  click(d.querySelector('.tree-tab[data-tab="access"]'), 'вкладка «Доступ»');
  viewRow('keys');
  const keyTiles = checkTiles('ключи и коды', '[data-tfilter]', 'data-tfilter');
  change(scopeSelect, 'list');
  assert(!d.querySelector('#cardStats .stat-item[data-tile-filter]') && !d.querySelector('[data-tfilter]'), 'объекты: фильтров нет — и плиток-фильтров нет');
  const old = ['Вызов никуда', 'Не вызывает никто', 'Заблокировано', 'Сроки истекли', 'С отключёнными', 'Приглашены', 'Жилых'];
  assert(!fleetTiles.concat(premTiles, resTiles, keyTiles).some(t => old.indexOf(t) !== -1), 'старых названий плиток нет: ' + old.join(', '));
  }
  await step10Checks();
  await step11Checks();
  await step12Checks();
  await step13Checks();
  await step14Checks();
  await step15Checks();
  await step16Checks();
  await step17Checks();
  setFuture(true);

  console.log('— миграция снимка v12 → v21 —');
  await migrationCheck();

  console.log('— миграция снимка v13 → v21: поля панели —');
  await migrationV13Check();

  console.log('— миграция снимка v14 → v21: без ключей и консьержа —');
  await migrationV14Check();

  console.log('— миграция снимка v15 → v21: примечание, договор, роль —');
  await migrationV15Check();

  console.log('— шаг 10: миграция снимка v16 → v21: два пути открытия —');
  await migrationV16Check();

  console.log('— шаг 11: миграция снимка v17 → v21: сервер SIP-клиента —');
  await migrationV17Check();

  console.log('— шаг 13: миграция снимка v18 → v21: записи удалённых ключей —');
  await migrationV18Check();

  console.log('\nвсего за', Date.now() - t0, 'ms');
  console.log('проверок:', okCount + failCount, '· прошли:', okCount, '· провалов:', failCount);
  if (errors.length) {
    console.log('\nПРОБЛЕМЫ (' + errors.length + '):');
    errors.forEach(e => console.log(' - ' + e));
    process.exit(1);
  }
  console.log('\nВСЕ ПРОВЕРКИ ПРОШЛИ');
  process.exit(0);
})();
