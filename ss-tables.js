/* Table tools (things ShedSuite has on every list that this app did not). Loaded last; one helper for every list.
   1. Every table (the report tables drawn by v2Table() and rptTable(), and the people and company tables):
      press a column name to sort, a search box, "Columns" to hide or show a column, rows on a page with
      Back and Next, and an Export of what you see (saved with v2Export()).
   2. Every list of rows (Office orders and payments, the lot list, the plant list, Loads, Service jobs and
      People): "Show as List or Table", an Export, and a search box where the list had none. The table is drawn
      from the same data the rows use (ofAll(), lotResults(), prUnits(), LG.loads, LGX.jobs, AD.users).
   3. The one search in the top bar (awFind() in app-words.js) now also looks in service jobs, customers,
      salespeople and rent-to-own and finance companies.
   Nothing in the older files changes: the tools are added to the page after render() draws it.
   Turbo Assist has no column sort, column picker, paging or export on its lists yet.
   Every item here is a feature the product still has to accept. No list, search or export shows an ID or
   social security number. */
const TBL = { st: {}, q: {}, view: {}, gen: '', done: new WeakSet() };
const TBL_PER = [5, 10, 25, 50, 100, 200];
const tblState = (key) => (TBL.st[key] ||= { q: '', sort: null, dir: 1, hide: [], per: 50, page: 0 });
const tblText = (el) => String(el?.dataset?.sort ?? el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const tblPlain = (html) => { const d = document.createElement('div'); d.innerHTML = String(html ?? ''); return d.textContent.replace(/\s+/g, ' ').trim(); };
/* What a cell is worth when sorting: numbers and dates first, then words, then empty cells last. */
function tblVal(text) {
  const t = String(text).trim();
  if (!t || t === '-') return [2, ''];
  if (/^\(?-?\$?-?[\d,]+(\.\d+)?\s?%?\)?$/.test(t) && /\d/.test(t)) return [0, Number(t.replace(/[^\d.-]/g, '')) * (/^\(/.test(t) ? -1 : 1)];
  let d = NaN;
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(t)) d = Date.parse(t);
  else if (/^[A-Z][a-z]{2} \d{1,2}(, \d{4})?$/.test(t)) d = Date.parse(/,/.test(t) ? t : `${t}, ${new Date().getFullYear()}`);
  return isNaN(d) ? [1, t.toLowerCase()] : [0, d];
}
const tblCmp = (x, y, dir) => (x[0] !== y[0] ? x[0] - y[0] : x[0] === 2 ? 0 : (x[0] === 1 ? x[1].localeCompare(y[1], 'en', { numeric: true }) : x[1] - y[1]) * dir);

/* ---------- 1. Tools on a table ---------- */
const tblTables = () => [...document.querySelectorAll('#app table.v2-table, #app table.rpt-table')];
const tblHeads = (table) => [...(table.tHead?.rows[0]?.cells || [])];
const tblRows = (table) => { const n = tblHeads(table).length; return [...(table.tBodies[0]?.rows || [])].filter((r) => r.cells.length === n && !r.classList.contains('tbl-none')); };
const tblFind = (key) => tblTables().find((t) => t.dataset.tblkey === key);
function tblKey(table, i) {
  const box = table.id || table.closest('section[id], div[id]:not(#app)')?.id || 'table';
  return `${S.page}|${S.page === 'of-reports' && typeof V2 === 'object' ? V2.tab : ''}|${box}${table.id ? '' : ':' + i}`;
}
const tblFile = (table) => (table.classList.contains('tbl-gen') ? TBL_LISTS[S.page]?.name : '') || `${S.page === 'of-reports' ? V2.tab + '-' : ''}${(table.id || table.closest('section[id]')?.id || S.page).replace(/^(ppl|rpt|tbl|of)-/, '').replace(/-table$/, '')}-list`;
/* The page already has its own Export for its main table: do not add a second one beside it. */
const tblOwnExport = (table) => !table.classList.contains('tbl-gen') && tblTables()[0] === table && [...document.querySelectorAll('#app .v2-bar button, #app .v2-filters button')].some((b) => b.textContent.trim() === 'Export');
function tblBar(table, key) {
  const st = tblState(key);
  return `<div class="tbl-bar" data-tbl-bar="${esc(key)}"><label class="tbl-q"><span class="tbl-sr">Search this list</span><input type="search" data-tbl="q" data-key="${esc(key)}" placeholder="Search this list" value="${esc(st.q)}" autocomplete="off"></label>
    <button type="button" class="secondary small" data-tbl="cols" data-key="${esc(key)}">Columns</button>
    <label class="tbl-per">Rows on a page <select data-tbl="per" data-key="${esc(key)}">${TBL_PER.map((n) => `<option ${st.per === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${tblOwnExport(table) ? '' : `<button type="button" class="secondary small" data-tbl="export" data-key="${esc(key)}">Export</button>`}
    <span class="tbl-pager"><span class="tbl-count" aria-live="polite"></span><button type="button" class="secondary small" data-tbl="prev" data-key="${esc(key)}">Back</button><button type="button" class="secondary small" data-tbl="next" data-key="${esc(key)}">Next</button></span></div>`;
}
function tblSetup(table, i) {
  const heads = tblHeads(table);
  if (!heads.length) return;
  const key = tblKey(table, i), st = tblState(key);
  if (!TBL.done.has(table)) {
    TBL.done.add(table);
    table.dataset.tblkey = key;
    heads.forEach((th, c) => { th.classList.add('tbl-th'); th.dataset.tblCol = c; th.tabIndex = 0; th.title = 'Press to sort by this column'; });
    tblRows(table).forEach((r, n) => (r.dataset.tblI = n));
  } else tblRows(table).forEach((r, n) => { if (r.dataset.tblI == null) r.dataset.tblI = 1e6 + n; });
  const wrap = table.closest('.v2-scroll') || table, has = wrap.previousElementSibling?.matches?.('.tbl-bar') ? wrap.previousElementSibling : null;
  const want = tblRows(table).length >= 4 || st.q || st.hide.length;
  if (want && !has) wrap.insertAdjacentHTML('beforebegin', tblBar(table, key));
  else if (!want && has) has.remove();
  tblApply(table);
}
function tblApply(table) {
  const key = table.dataset.tblkey, st = tblState(key), body = table.tBodies[0], heads = tblHeads(table), n = heads.length;
  if (!body) return;
  const rows = tblRows(table), now = rows.slice(), order = rows.slice().sort((a, b) => a.dataset.tblI - b.dataset.tblI);
  if (st.sort != null && st.sort < n) {
    const v = new Map(order.map((r) => [r, tblVal(tblText(r.cells[st.sort]))]));
    order.sort((a, b) => tblCmp(v.get(a), v.get(b), st.dir) || a.dataset.tblI - b.dataset.tblI);
  }
  if (order.some((r, k) => r !== now[k])) order.forEach((r) => body.appendChild(r));
  const q = st.q.trim().toLowerCase(), hit = order.filter((r) => !q || r.textContent.toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(hit.length / st.per));
  st.page = Math.min(Math.max(0, st.page), pages - 1);
  const from = st.page * st.per, shown = new Set(hit.slice(from, from + st.per));
  for (const r of order) { const off = !shown.has(r); if (r.hidden !== off) r.hidden = off; }
  for (const part of [table.tHead, body, table.tFoot]) for (const r of part?.rows || []) {
    if (r.cells.length !== n) continue;
    [...r.cells].forEach((c, k) => { const off = st.hide.includes(k); if (c.hidden !== off) c.hidden = off; });
  }
  heads.forEach((th, c) => th.setAttribute('aria-sort', st.sort === c ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'));
  body.querySelector('.tbl-none')?.remove();
  if (q && !hit.length) body.insertAdjacentHTML('beforeend', `<tr class="tbl-none"><td colspan="${n}">Nothing in this list matches “${esc(st.q.trim())}”.</td></tr>`);
  const bar = (table.closest('.v2-scroll') || table).previousElementSibling;
  if (!bar?.matches?.('.tbl-bar')) return;
  const many = hit.length > st.per;
  bar.querySelector('.tbl-count').textContent = hit.length ? `Showing ${from + 1} to ${Math.min(from + st.per, hit.length)} of ${hit.length}${q ? ` found (${order.length} in all)` : ''}` : q ? 'Nothing found' : '';
  bar.querySelector('[data-tbl="prev"]').hidden = bar.querySelector('[data-tbl="next"]').hidden = !many;
  bar.querySelector('[data-tbl="prev"]').disabled = st.page === 0;
  bar.querySelector('[data-tbl="next"]').disabled = st.page >= pages - 1;
  const cols = bar.querySelector('[data-tbl="cols"]');
  cols.textContent = st.hide.length ? `Columns (${st.hide.length} hidden)` : 'Columns';
}
function tblSort(table, col) {
  const st = tblState(table.dataset.tblkey);
  if (st.sort !== col) Object.assign(st, { sort: col, dir: 1 });
  else if (st.dir === 1) st.dir = -1;
  else Object.assign(st, { sort: null, dir: 1 });
  st.page = 0;
  tblApply(table);
}
function tblColsOpen(key) {
  const table = tblFind(key), st = tblState(key);
  if (!table) return;
  modal('Columns', `<p class="source">Untick a column to hide it. Tick it to show it again. Nothing is deleted.</p>
    <div class="tbl-cols">${tblHeads(table).map((th, c) => `<label class="checkrow"><input type="checkbox" data-tbl="col" data-key="${esc(key)}" data-col="${c}" ${st.hide.includes(c) ? '' : 'checked'}> ${esc(th.textContent.trim())}</label>`).join('')}</div>
    <div class="actions"><button type="button" class="secondary" data-tbl="cols-all" data-key="${esc(key)}">Show every column</button>${button('Done', 'closeModal()')}</div>`);
}
function tblColSet(key, col, on) {
  const table = tblFind(key), st = tblState(key);
  if (!table) return true;
  if (!on && st.hide.length >= tblHeads(table).length - 1) { toast('Keep at least one column.'); return false; }
  st.hide = on ? st.hide.filter((c) => c !== col) : [...new Set([...st.hide, col])];
  tblApply(table);
  return true;
}
function tblExport(key) {
  const table = tblFind(key), st = tblState(key);
  if (!table) return;
  const keep = tblHeads(table).map((th, c) => c).filter((c) => !st.hide.includes(c)), q = st.q.trim().toLowerCase();
  const rows = tblRows(table).filter((r) => !q || r.textContent.toLowerCase().includes(q));
  v2Export(tblFile(table), keep.map((c) => tblHeads(table)[c].textContent.trim()), rows.map((r) => keep.map((c) => tblText(r.cells[c]))));
}

/* ---------- 2. Lists of rows: show as a table, export, and a search where there was none ---------- */
const tblDay = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }) : '');
const TBL_LISTS = {
  'of-orders': { name: 'office-orders', box: '#of-orders', heads: ['Order', 'Customer', 'Building', 'Lot', 'Day ordered', 'Type', 'Total', 'Paid', 'Still owed', 'Status'],
    rows: () => ofAll().filter(ofMatches).filter((s) => ofStage(s) === OF.tab).map((s) => { const t = ofTotals(s); return { go: `ofOpen('${s.id}')`, cells: [s.id, s.customer, label(s.c), lotTown(saleLot(s)), tblDay(s.submittedAt), s.type || '', v2Money(t.total), v2Money(t.paid), v2Money(Math.max(0, t.rto ? t.total - t.paid : t.balance)), OF_STAGE_NAME[ofStage(s)]] }; }) },
  'of-pay': { name: 'office-payments', box: '#of-pay', heads: ['Order', 'Customer', 'Lot', 'What', 'Amount', 'Order total', 'Paid so far'],
    rows: () => {
      const all = ofAll().filter(ofMatches), live = all.filter((s) => ofStage(s) !== 'cancelled'), row = (s, what, amount) => { const t = ofTotals(s); return { go: `ofOpen('${s.id}')`, cells: [s.id, s.customer, lotTown(saleLot(s)), what, v2Money(amount), v2Money(t.total), v2Money(t.paid)] }; };
      if (OF.payTab === 'confirm') return live.flatMap((s) => (ofRec(s), s.money.payments.filter((p) => !p.confirmed).map((p) => row(s, `Payment to confirm · ${p.method}`, p.amount))));
      if (OF.payTab === 'owing') return live.filter((s) => !ofRto(s) && ofTotals(s).balance > 0).map((s) => row(s, 'Balance due', ofTotals(s).balance));
      return all.filter((s) => ofStage(s) === 'cancelled' && ofTotals(s).paid > 0).map((s) => row(s, 'Refund to settle', ofTotals(s).paid));
    } },
  lot: { name: 'lot-buildings', box: '#lotcards', heads: ['Serial number', 'Building', 'Size', 'New or pre-owned', 'Status', 'Price', 'Payment a month'],
    rows: () => lotResults().map(({ u, i }) => ({ go: `openUnit(${i})`, cells: [u.id, u.name, u.c.size, u.condition === 'used' ? 'Pre-owned' : 'New', u.status, v2Money(u.price), v2Money(lotPay(u))] })) },
  'pr-list': { name: 'plant-buildings', box: '#pr-rows', heads: ['Serial number', 'Size', 'Building', 'Sale type', 'Customer', 'Lot', 'Step'],
    rows: () => prUnits().filter(prMatch).sort((a, b) => b.phase - a.phase || a.since - b.since).map((u) => ({ go: `prOpen('${u.id}')`, cells: [u.serial || 'No serial yet', u.size, u.name.replace(u.size, '').trim(), u.path, u.customer || '', lotById(u.lotId)?.town || '', phaseNames[u.phase]] })) },
  'lg-loads': { name: 'loads', box: '#app .ops-list', search: true, heads: ['Load', 'Day', 'Trailer', 'Driver', 'Stops', 'Buildings', 'Miles', 'Status'],
    rows: () => LG.loads.filter((l) => l.state === LG.tab).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.made - a.made).map((l) => ({ go: `lgOpen('${l.id}')`, cells: [l.id, l.date ? tblDay(l.date + 'T12:00:00') : '', lgRig(l.rigId)?.name || '', l.driver || '', l.stops.map((x) => (lgStopIsLot(x) ? lgStopLot(x).town : lgStopUnits(x)[0]?.customer || 'Customer')).join(' → '), lgLoadUnits(l).length, Math.round(lgMiles(l).total || 0), LG_STATE[l.state]] })) },
  'lg-service': { name: 'service-jobs', box: '#app .ops-tabs ~ .ops-list', search: true, heads: ['Job', 'What', 'Kind', 'Customer', 'Where', 'Day', 'Who pays', 'Total', 'Request', 'Job status'],
    rows: () => { const tile = typeof SRP === 'object' && SRP_TILES.find((t) => t[0] === SRP.tile), tab = typeof SRP_TABS === 'object' ? SRP_TABS[LGX.jobTab] : () => true;
      return LGX.jobs.filter((j) => (!tile || tile[2](j)) && tab(j)).sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || b.at - a.at).map((j) => ({ cells: [j.id, j.title, typeof srpWork === 'function' ? SRP_WORK[srpWork(j)] : LGX_QUEUE[j.queue], j.customer || '', j.where || '', j.date ? tblDay(j.date + 'T12:00:00') : '', typeof srpPays === 'function' ? SRP_PAYS[srpPays(j)] || '' : '', j.total != null && j.total !== '' ? v2Money(j.total) : '', LGX_REQ[j.request] || '', j.status ? LGX_EVT[j.status] : ''] })); } },
  'of-users': { name: 'people', box: '#app .ops-list', hide: '#app .ops-list, #app h2.qc-group, #app .ad-hint', search: true, heads: ['Name', 'Title', 'Email', 'Kind of account', 'Job roles', 'Lots and plants', 'Can open', 'Status'],
    rows: () => AD.users.filter(adVisible).map((u) => ({ go: `adOpen('${u.id}')`, cells: [u.name, u.title || '', u.email || '', AD_KIND[u.kind], u.roles.map((r) => AD_ROLES[r][0]).join(', '), adLots(u), adAccessLine(u) + (u.readOnly ? ' · read only' : ''), { active: 'Active', invited: 'Invited', off: 'Removed', pending: 'Removal waiting', deleted: 'Deleted' }[u.status] || u.status] })) },
};
function tblListRows(e) { try { return e.rows(); } catch (err) { return []; } }
function tblListExport() {
  const e = TBL_LISTS[S.page];
  if (e) v2Export(e.name, e.heads, tblListRows(e).map((r) => r.cells.map((c) => String(c ?? ''))));
}
function tblLists() {
  const e = TBL_LISTS[S.page], old = document.getElementById('tbl-listbar');
  if (!e || document.querySelector('#app .ad-locked')) return old?.remove();
  const boxes = [...document.querySelectorAll(e.box)];
  if (!boxes.length) return;
  const mode = TBL.view[S.page] === 'table' ? 'table' : 'cards', q = TBL.q[S.page] || '';
  if (!old || old.dataset.mode !== mode || (mode === 'table' && !document.getElementById('tbl-view'))) {
    old?.remove();
    document.getElementById('tbl-view')?.remove();
    TBL.gen = '';
    const first = e.hide ? document.querySelector(e.hide) : boxes[0];
    first.insertAdjacentHTML('beforebegin', `<div class="tbl-bar tbl-listbar" id="tbl-listbar" data-mode="${mode}">
      ${e.search && mode === 'cards' ? `<label class="tbl-q"><span class="tbl-sr">Search this list</span><input type="search" data-tbl="list-q" placeholder="Search this list" value="${esc(q)}" autocomplete="off"></label>` : ''}
      <span class="tbl-seg" role="group" aria-label="How to show this list"><span class="tbl-seglabel">Show as</span><button type="button" data-tbl="view" data-view="cards" aria-pressed="${mode === 'cards'}">List</button><button type="button" data-tbl="view" data-view="table" aria-pressed="${mode === 'table'}">Table</button></span>
      ${mode === 'cards' ? '<button type="button" class="secondary small" data-tbl="list-export">Export</button>' : ''}</div>${mode === 'table' ? '<section class="card tbl-view" id="tbl-view"></section>' : ''}`);
  }
  for (const el of document.querySelectorAll(e.hide || e.box)) { const off = mode === 'table'; if (el.hidden !== off) el.hidden = off; }
  if (mode === 'table') {
    const rows = tblListRows(e), view = document.getElementById('tbl-view');
    const html = `<div class="v2-scroll"><table class="rpt-table tbl-gen" id="tbl-gen"><thead><tr>${e.heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.cells.map((c, k) => `<td>${k === 0 && r.go ? `<button type="button" class="v2-link" onclick="${r.go}">${esc(c)}</button>` : esc(c)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${e.heads.length}">Nothing in this list right now.</td></tr>`}</tbody></table></div>`;
    if (html !== TBL.gen || !view.firstChild) { view.innerHTML = html; TBL.gen = html; }
  } else if (e.search) tblListFilter();
}
function tblListFilter() {
  const e = TBL_LISTS[S.page], q = (TBL.q[S.page] || '').trim().toLowerCase();
  if (!e) return;
  const rows = [...document.querySelectorAll(e.box)].flatMap((b) => [...b.querySelectorAll('.ops-row')]);
  let hit = 0;
  for (const r of rows) { const off = !!q && !r.textContent.toLowerCase().includes(q); if (r.hidden !== off) r.hidden = off; if (!off) hit++; }
  document.getElementById('tbl-list-none')?.remove();
  if (q && rows.length && !hit) document.getElementById('tbl-listbar')?.insertAdjacentHTML('afterend', `<p class="notice" id="tbl-list-none">Nothing in this list matches “${esc(q)}”.</p>`);
}

/* ---------- Putting the tools on the page ---------- */
function tblEnhance() {
  if (!document.getElementById('app')) return;
  try {
    tblLists();
    tblTables().forEach((t, i) => tblSetup(t, i));
  } catch (e) { console.error(e); }
}
const tblWatch = new MutationObserver(() => {
  tblWatch.disconnect();
  tblEnhance();
  tblWatch.observe(document.getElementById('app'), { childList: true, subtree: true });
});
/* Clicks are taken at the window, before anything else, so the tools also work for someone who can only look. */
window.addEventListener('click', (e) => {
  const th = e.target.closest?.('#app th.tbl-th'), el = e.target.closest?.('[data-tbl]');
  if (th && !e.target.closest('button, a, input, select')) { e.stopPropagation(); return tblSort(th.closest('table'), Number(th.dataset.tblCol)); }
  if (!el) return;
  const act = el.dataset.tbl, key = el.dataset.key;
  if (['q', 'per', 'list-q'].includes(act)) return e.stopPropagation();
  e.stopPropagation();
  if (act === 'col') { if (!tblColSet(key, Number(el.dataset.col), el.checked)) e.preventDefault(); return; }
  e.preventDefault();
  if (act === 'cols') tblColsOpen(key);
  else if (act === 'cols-all') { tblState(key).hide = []; const t = tblFind(key); if (t) tblApply(t); tblColsOpen(key); }
  else if (act === 'export') tblExport(key);
  else if (act === 'prev' || act === 'next') { tblState(key).page += act === 'next' ? 1 : -1; const t = tblFind(key); if (t) tblApply(t); }
  else if (act === 'view') { TBL.view[S.page] = el.dataset.view; tblEnhance(); }
  else if (act === 'list-export') tblListExport();
}, true);
window.addEventListener('keydown', (e) => {
  const th = e.target.closest?.('#app th.tbl-th');
  if (th && e.target === th && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tblSort(th.closest('table'), Number(th.dataset.tblCol)); }
}, true);
window.addEventListener('input', (e) => {
  const el = e.target.closest?.('[data-tbl]');
  if (!el) return;
  if (el.dataset.tbl === 'q') { const st = tblState(el.dataset.key); st.q = el.value; st.page = 0; const t = tblFind(el.dataset.key); if (t) tblApply(t); }
  else if (el.dataset.tbl === 'list-q') { TBL.q[S.page] = el.value; tblListFilter(); }
}, true);
window.addEventListener('change', (e) => {
  const el = e.target.closest?.('[data-tbl="per"]');
  if (!el) return;
  const st = tblState(el.dataset.key);
  st.per = Number(el.value) || 50; st.page = 0;
  const t = tblFind(el.dataset.key);
  if (t) tblApply(t);
}, true);

/* ---------- 3. The one search also looks in service jobs, customers, salespeople and companies ---------- */
function openJobs(id) {
  const j = LGX.jobs.find((x) => x.id === id), tab = j && typeof SRP_TABS === 'object' ? Object.keys(SRP_TABS).find((k) => SRP_TABS[k](j)) : null;
  if (typeof SRP === 'object') SRP.tile = null;
  if (tab) LGX.jobTab = tab;
  TBL.q['lg-service'] = id;
  TBL.view['lg-service'] = 'cards';
  go('lg-service');
}
if (typeof awFind === 'function') {
  const baseFind = awFind;
  let more = function (raw) {
    const q = raw.trim().toLowerCase(), groups = [];
    if (q.length < 2) return groups;
    const add = (title, rows) => rows.length && groups.push({ title, rows: rows.slice(0, 6), more: Math.max(0, rows.length - 6) }), arg = (v) => esc(JSON.stringify(v));
    if (awCan('logi') && typeof LGX === 'object')
      add('Service jobs', LGX.jobs.filter((j) => awHas(q, j.id, j.title, j.customer, j.serial, j.where)).map((j) => ({ main: `${j.title} · ${j.id}`, sub: [j.customer, j.where, LGX_REQ[j.request]].filter(Boolean).join(' · '), where: 'Logistics', go: `openJobs(${arg(j.id)})` })));
    if (awCan('office') && typeof pplCustomers === 'function') {
      add('Customers', pplCustomers().filter((c) => awHas(q, c.name, c.phone, c.email)).map((c) => ({ main: c.name, sub: `${c.orders.length} ${c.orders.length === 1 ? 'order' : 'orders'}${c.phone ? ' · ' + c.phone : ''}`, where: 'Office', go: `openCust(${arg(c.key)})` })));
      add('Salespeople', pplReps().filter((p) => awHas(q, p.name, p.email, p.phone)).map((p) => ({ main: p.name, sub: `${p.lots.map(pplLotName).join(', ') || 'No lot yet'} · ${p.nAll} ${p.nAll === 1 ? 'order' : 'orders'}`, where: 'Office', go: `openRep(${arg(p.name)})` })));
      add('Rent-to-own and finance companies', [...pplCompanies('rto'), ...pplCompanies('fin')].filter((c) => awHas(q, c.name, c.phone, c.email)).map((c) => ({ main: c.name, sub: `${c.kind === 'rto' ? 'Rent-to-own company' : 'Finance company'} · ${c.nAll} ${c.nAll === 1 ? 'contract' : 'contracts'}`, where: 'Office', go: `openCo('${c.kind}',${arg(c.id)})` })));
    }
    return groups;
  };
  if (typeof adScoped === 'function') more = adScoped(more);
  awFind = function (raw) { return [...baseFind.apply(this, arguments), ...more(raw)]; };
  const baseOpen = awSearchOpen;
  awSearchOpen = function () {
    baseOpen.apply(this, arguments);
    const box = document.getElementById('aw-q');
    if (box) box.placeholder = 'Order, customer, serial, load, job, person or company';
  };
}

{
  const baseRender = render;
  render = function () {
    tblWatch.disconnect();
    try { return baseRender.apply(this, arguments); } finally {
      tblEnhance();
      const app = document.getElementById('app');
      if (app) tblWatch.observe(app, { childList: true, subtree: true });
    }
  };
}
if (typeof taNotesFor === 'function') {
  const note = ['Show as List or Table, the search box and Export on this list (ss-tables.js). In the table, press a column name to sort, and use Columns and Rows on a page. Turbo Assist has none of these yet.'];
  for (const page of Object.keys(TBL_LISTS)) if (page !== 'lot') taNotesFor(page, [], note);
  taNotesFor('of-reports', [], ['On every report table: press a column name to sort, search, Columns, and Rows on a page (ss-tables.js).']);
}
render();
