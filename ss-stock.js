/* Stock orders in one place (things ShedSuite has that this app did not). Loaded last; it wraps what is there.
   1. One "Stock orders" screen (of-stock) with Waiting, In progress and Delivered. It reads S.stock, the same list the
      Sales desk Restock page (restockPage()) and Office Requests (officeRequests(), ofStockRow()) already use.
      Confirm calls advanceStock(), the same step as "Approve · to the plant". Decline calls opDecline().
      Where a building is comes from prUnits() (the plant board) and lgUnit() / LG.loads (Logistics).
   2. Saved templates: a design kept to order again. "Order from this template" adds a row to S.stock, the same row
      submitCustomStock() makes. The builder's stockOrderReview() box gets "Save as a template".
   3. Start from an old order: search S.sales, S.stock and the lot (lots) by number, serial or customer and copy the
      design (clone of c: building, colors, options, floor plan and its notes) into a new stock order.
   4. On the Sales desk lot page: a totals strip (wraps lotSummaryMarkup()) and "Add a building we already have",
      which adds to lots. A rental return is also written to TO.returns, the list Office Requests shows.
   Turbo Assist: a stock order is an order intake of kind "inventory" accepted with acceptIntake. It has intake form
   templates only. Templates of buildings, copying an old order, the totals strip and adding a building by hand are
   features the product still has to accept. */
const SSK = { tab: 'wait', q: '', back: 'of-requests', tpl: [], tplSeq: 0, done: [], addSeq: 0, edit: null, fromId: null };
const SSK_TABS = { wait: 'Waiting', prog: 'In progress', done: 'Delivered' };
const SSK_BACK = { 'of-requests': 'Requests', stock: 'Restock', lot: 'My lot' };
const sskIs = { wait: (r) => (r.stage || 0) === 0 && r.status === 'Pending', prog: (r) => (r.stage || 0) > 0 && r.status === 'Pending', done: (r) => r.status === 'Received' };
const sskDay = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const sskName = (r) => r.name || (r.c ? label(r.c) : 'Building');
const sskWho = () => (typeof adMe === 'function' ? adMe().name : 'The office');
const sskCanConfirm = () => typeof adAccess !== 'function' || adAccess(adMe(), 'office') === 'edit';
const sskPlan = (c) => !!(c && c.sheet && c.sheet.ok);
const sskRow = (id) => S.stock.find((r) => r.id === id);
function sskList(tab) {
  const live = S.stock.filter((r) => ofMine(r) && sskIs[tab](r));
  return tab === 'done' ? [...live, ...SSK.done] : live;
}
/* The options on a design, by name. A building copied from the lot keeps the lot listing's own list. */
function sskOptions(c, lotIdx) {
  if (lotIdx != null && lots[lotIdx]) return lots[lotIdx].features.slice();
  try { return breakdown(c).slice(1).filter((x) => x.amount > 0).map((x) => x.name); } catch (e) { return []; }
}
function sskSum(c) {
  try { const n = breakdown(c).reduce((a, b) => a + b.amount, 0); return n > 0 ? Math.round(n * 100) / 100 : null; } catch (e) { return null; }
}
function sskNextId() {
  let n = S.stock.length + 1;
  while (S.stock.some((r) => r.id === 'STOCK-' + n)) n++;
  return 'STOCK-' + n;
}
/* A design from anywhere: a stock order, an old customer order, a lot building, a template or the builder. */
function sskSource(key) {
  const at = String(key).indexOf(':'), kind = at < 0 ? String(key) : String(key).slice(0, at), id = at < 0 ? '' : String(key).slice(at + 1);
  if (kind === 'design') return { c: S.c, total: amount(), name: label(S.c), lot: null, from: '' };
  if (kind === 'stock' || kind === 'done') {
    const r = (kind === 'done' ? SSK.done : S.stock).find((x) => x.id === id);
    return r && r.c ? { c: r.c, total: r.total, name: sskName(r), lot: r.lot ?? null, from: r.id, note: r.note || '' } : null;
  }
  if (kind === 'sale') {
    const s = S.sales.find((x) => x.id === id), u = s && s.path === 'lot' ? lots[s.lot] : null;
    if (!s || !(u || s.c)) return null;
    return u ? { c: u.c, total: u.price, name: u.name, lot: s.lot, from: s.id } : { c: s.c, total: sskSum(s.c) ?? s.total, name: label(s.c), lot: null, from: s.id };
  }
  if (kind === 'lot') { const u = lots[Number(id)]; return u ? { c: u.c, total: u.price, name: u.name, lot: Number(id), from: u.id } : null; }
  if (kind === 'tpl') { const t = SSK.tpl.find((x) => x.id === id); return t ? { c: t.c, total: t.total, name: t.building, lot: t.lot, from: 'the template “' + t.name + '”', tpl: t } : null; }
  return null;
}
function sskOrder(src, note) {
  const r = { id: sskNextId(), lot: src.lot ?? null, c: clone(src.c), name: src.name || label(src.c), total: src.total, location: LOT_LOCATION, evidence: [], stage: 0, status: 'Pending',
    custom: src.lot == null, date: new Date().toISOString(), by: sskWho(), from: src.from || '', note: note ?? src.note ?? '' };
  S.stock.push(r);
  return r;
}
function sskOpen(from) {
  SSK.back = SSK_BACK[from] ? from : 'of-requests';
  go('of-stock');
}

/* ---------- 1. The screen ---------- */
function sskWhere(r) {
  const u = typeof prUnits === 'function' ? prUnits().find((x) => x.id === r.id) : null, lg = typeof lgUnit === 'function' ? lgUnit(r.id) : null;
  return lg && lg.at !== 'plant' ? 'On its way to the lot' : u ? `At the plant: ${phaseNames[u.phase]}` : 'With the plant';
}
function sskDriver(r) {
  try { const l = LG.loads.find((x) => x.state !== 'delivered' && x.stops.some((st) => (st.units || []).includes(r.id))); return l && l.driver ? l.driver : ''; } catch (e) { return ''; }
}
function sskOrderRow(r) {
  const tab = sskIs.wait(r) ? 'wait' : sskIs.prog(r) ? 'prog' : 'done', live = S.stock.includes(r), n = S.stock.indexOf(r), key = (live ? 'stock:' : 'done:') + r.id;
  const flag = (t, cls = '') => `<span class="ops-flag ${cls}">${t}</span>`, labels = typeof v2Chips === 'function' ? v2Chips(v2LabelIds(r.id)) : '';
  const u = tab === 'prog' && typeof prUnits === 'function' ? prUnits().find((x) => x.id === r.id) : null, driver = tab === 'prog' ? sskDriver(r) : '';
  const flags = tab === 'wait'
    ? flag('Asked for ' + sskDay(r.date), 'todo') + flag('Asked by ' + esc(r.by || 'the lot')) + (r.from ? flag('Copied from ' + esc(r.from)) : '')
    : tab === 'prog'
      ? flag(esc(sskWhere(r)), 'wait') + flag('Confirmed ' + sskDay(r.confirmedAt || r.date)) + flag('Serial ' + esc(r.id)) + flag('Shop: ' + esc(PLANTS[0].name)) + flag(driver ? 'Driver: ' + esc(driver) : 'No driver yet')
      : flag('Delivered ' + sskDay(r.deliveredAt || r.date), 'ok') + flag('Serial ' + esc(r.id)) + flag('Asked by ' + esc(r.by || 'the lot'));
  const tplBtn = r.c ? `<button type="button" class="secondary small" data-act="tpl" onclick="sskTplAsk('${key}')">Save as a template</button>` : '';
  const acts = tab === 'wait'
    ? (sskCanConfirm() ? `<button type="button" class="primary small" data-act="confirm" onclick="sskConfirm('${r.id}')">Confirm · to the plant</button>` : '<span class="pill blue">Waiting on the office</span>') +
      `<button type="button" class="secondary small" data-act="edit" onclick="sskEdit('${r.id}')">Edit</button>${tplBtn}${sskCanConfirm() ? `<button type="button" class="link" data-act="decline" onclick="${typeof opDecline === 'function' ? `opDecline('stock',${n})` : `cancelStock(${n})`}">Decline</button>` : ''}`
    : tab === 'prog'
      ? (u && u.phase > 0 && typeof prOpen === 'function' ? `<button type="button" class="secondary small" onclick="prOpen('${r.id}')">Open in Production</button>` : '') + tplBtn
      : (r.c ? `<button type="button" class="primary small" data-act="again" onclick="sskCopyAsk('${key}')">Order this again</button>` : '') + tplBtn;
  return `<article class="ops-row tall ssk-row" data-id="${esc(r.id)}"><div class="grow"><div class="ops-rowtop"><strong>Stock order ${esc(r.id)}</strong><span class="serial">${esc(r.location || LOT_LOCATION)} lot</span>${r.sample ? '<span class="pill ghost">Sample</span>' : ''}${r.custom ? '<span class="pill blue">Custom build</span>' : ''}</div>
    <p class="ops-rowsub">${esc(sskName(r))}${r.total ? ' · <b>' + money(r.total) + '</b>' : ''}</p>${r.note ? `<p class="ops-rowsub ssk-note">Note for the plant: ${esc(r.note)}</p>` : ''}
    <div class="ops-flags">${flags}${labels}</div></div><div class="ops-rowacts">${acts}</div></article>`;
}
function sskTplRow(t) {
  const opts = t.options;
  return `<article class="ops-row tall ssk-tpl" data-tpl="${t.id}"><div class="grow"><div class="ops-rowtop"><strong>${esc(t.name)}</strong><span class="serial">${esc(t.kind)}</span>${t.sample ? '<span class="pill ghost">Sample</span>' : ''}</div>
    <p class="ops-rowsub">${esc(t.building)} · <b>${money(t.total)}</b></p>
    <div class="ops-flags"><span class="ops-flag">${opts.length ? `${opts.length} option${opts.length === 1 ? '' : 's'}: ${esc(opts.slice(0, 3).join(', '))}${opts.length > 3 ? ' and ' + (opts.length - 3) + ' more' : ''}` : 'No extra options'}</span><span class="ops-flag ${t.plan ? 'ok' : ''}">Floor plan: ${t.plan ? 'saved' : 'not set'}</span><span class="ops-flag">Updated ${sskDay(t.updated)}</span>${t.used ? `<span class="ops-flag">Ordered ${t.used} time${t.used === 1 ? '' : 's'}</span>` : ''}</div></div>
    <div class="ops-rowacts"><button type="button" class="primary small" data-act="order" onclick="sskCopyAsk('tpl:${t.id}')">Order from this template</button><button type="button" class="secondary small" data-act="rename" onclick="sskTplAsk('tpl:${t.id}')">Rename</button><button type="button" class="link" data-act="delete" onclick="sskTplDelete('${t.id}')">Delete</button></div></article>`;
}
function sskFind(q) {
  q = String(q || '').trim().toLowerCase();
  if (q.length < 2) return [];
  const out = [], hit = (...parts) => parts.filter(Boolean).join(' ').toLowerCase().includes(q);
  for (const s of S.sales) {
    const u = s.path === 'lot' ? lots[s.lot] : null, c = u ? u.c : s.c;
    if (!c || s.path === 'stock' || !ofMine(s)) continue;
    if (hit(s.id, s.customer, u && u.id, label(c))) out.push({ key: 'sale:' + s.id, num: s.id, who: s.customer || '', kind: 'Customer order', what: u ? u.name : label(c), sample: s.sample });
  }
  for (const r of [...S.stock, ...SSK.done]) if (r.c && hit(r.id, sskName(r))) out.push({ key: (S.stock.includes(r) ? 'stock:' : 'done:') + r.id, num: r.id, who: '', kind: 'Stock order', what: sskName(r), sample: r.sample });
  lots.forEach((u, i) => hit(u.id, u.name) && out.push({ key: 'lot:' + i, num: u.id, who: '', kind: 'On the lot', what: u.name }));
  return out.slice(0, 8);
}
function sskFoundHtml() {
  const q = SSK.q.trim(), list = sskFind(q);
  if (q.length < 2) return '<p class="v2-hint">Type at least two letters or numbers.</p>';
  if (!list.length) return `<div class="panel emptystate"><strong>Nothing found for “${esc(q)}”</strong><p>Try the order number, the serial number or the customer’s name.</p></div>`;
  return `<div class="ops-list">${list.map((x) => `<article class="ops-row ssk-hit" data-key="${esc(x.key)}"><div class="grow"><div class="ops-rowtop"><strong>${esc(x.num)}</strong><span class="serial">${x.kind}</span>${x.sample ? '<span class="pill ghost">Sample</span>' : ''}</div>
    <p class="ops-rowsub">${x.who ? esc(x.who) + ' · ' : ''}${esc(x.what)}</p></div><div class="ops-rowacts"><button type="button" class="primary small" data-act="copy" onclick="sskCopyAsk('${esc(x.key)}')">Copy into a new stock order</button><button type="button" class="secondary small" data-act="tpl" onclick="sskTplAsk('${esc(x.key)}')">Save as a template</button></div></article>`).join('')}</div>`;
}
function sskFindDraw() {
  const box = document.getElementById('ssk-found');
  if (box) box.innerHTML = sskFoundHtml();
}
function sskPage() {
  const rows = sskList(SSK.tab), back = SSK_BACK[SSK.back] ? SSK.back : 'of-requests';
  const empty = { wait: ['No stock orders are waiting', 'A stock order shows here when a lot asks for a building.'], prog: ['No stock orders are being built', 'A confirmed stock order shows here until it is on the lot.'], done: ['No stock orders delivered yet', 'A stock order shows here once it is unloaded at the lot.'] }[SSK.tab];
  return `<button class="link backlink" onclick="go('${back}')">${icon('back', 18)} ${SSK_BACK[back]}</button>${head('Office · stock orders', 'Stock orders.', 'Buildings a lot orders for its own stock, with no customer yet. Every stock order is here, from the day it is asked for to the day it is on the lot.')}
    <p class="notice v2-note">Preview only. Orders marked Sample are made up. Nothing here is saved when the page is closed.</p>
    <div class="ssk-start">${button('Order a new building for stock ' + icon('arrow', 18), 'orderCustomStock()', 'primary')}${button('Start from an old order', "document.getElementById('ssk-old').scrollIntoView();document.getElementById('ssk-q').focus()", 'secondary')}${button('Saved templates', "document.getElementById('ssk-tpl').scrollIntoView()", 'secondary')}</div>
    <div class="chiprow ops-tabs" id="ssk-tabs">${Object.keys(SSK_TABS).map((k) => `<button type="button" class="chipbtn${SSK.tab === k ? ' on' : ''}" data-tab="${k}" onclick="SSK.tab='${k}';render()">${SSK_TABS[k]}${k === 'wait' ? ' <small>to confirm</small>' : ''} <span class="ops-n">${sskList(k).length}</span></button>`).join('')}</div>
    <div class="ops-list" id="ssk-list">${rows.map(sskOrderRow).join('') || `<div class="panel emptystate"><strong>${empty[0]}</strong><p>${empty[1]}</p></div>`}</div>
    <h2 class="sectionhead qc-group" id="ssk-old">Start from an old order</h2>
    <section class="panel"><p>Find any old order and order the same building again for stock. The building, colors, options, floor plan and build notes are copied. The customer and what they paid are not.</p>
      <label class="searchbar">${icon('orders', 18)}<input id="ssk-q" class="search" type="search" placeholder="Order number, serial number or customer" aria-label="Search old orders by order number, serial number or customer" value="${esc(SSK.q)}" oninput="SSK.q=this.value;sskFindDraw()"></label>
      <div id="ssk-found">${sskFoundHtml()}</div></section>
    <h2 class="sectionhead qc-group" id="ssk-tpl">Saved templates <small>${SSK.tpl.length}</small></h2>
    <p class="lede-small">A template is a building you order again and again. Press “Save as a template” on any stock order or old order, or in the builder when you send a stock order.</p>
    <div class="ops-list" id="ssk-tpl-list">${SSK.tpl.map(sskTplRow).join('') || '<div class="panel emptystate"><strong>No templates yet</strong><p>Press “Save as a template” on a stock order to make the first one.</p></div>'}</div>
    <p class="source">The price on a template is the price on the day it was saved.</p>
    ${opsNotes([['Stock orders', 'An order intake of kind <code>inventory</code> (sale path <code>inventory_no_sale_yet</code>), accepted with <code>acceptIntake</code>. “Confirm” here is that step.']],
      ['One screen for every stock order. It reads the same list as the Restock page (restockPage) and Office Requests (ofStockRow), and Confirm calls advanceStock().', 'Saved templates, “Start from an old order”, the lot totals strip and “Add a building we already have”. Turbo Assist has intake form templates only. Each is a feature the product still has to accept.'])}`;
}
function sskConfirm(id) {
  const r = sskRow(id);
  if (!r || !sskIs.wait(r)) return;
  r.confirmedAt = Date.now();
  r.confirmedBy = sskWho();
  advanceStock(S.stock.indexOf(r));
  toast(`${r.id} confirmed. Sent to the plant.`);
}
function sskEdit(id) {
  const r = sskRow(id);
  if (!r) return;
  modal(`Edit stock order ${esc(r.id)}`, `<p><strong>${esc(sskName(r))}</strong> for the ${esc(r.location || LOT_LOCATION)} lot.</p>
    <div class="fields"><label>Price ($)<input id="ssk-e-price" type="number" min="0" step="0.01" inputmode="decimal" value="${r.total || ''}"></label>
    <label>Note for the plant<input id="ssk-e-note" maxlength="160" autocomplete="off" value="${esc(r.note || '')}" placeholder="Example: Put the door on the left end"></label></div>
    <div class="actions">${button('Save', `sskEditSave('${r.id}')`)}${r.c ? button('Change the building', `sskBuilder('stock:${r.id}',true)`, 'secondary') : ''}${button('Cancel', 'closeModal()', 'secondary')}</div>
    <p class="source">“Change the building” opens the builder with this building loaded. The price is worked out again there.</p>`);
}
function sskEditSave(id) {
  const r = sskRow(id), price = Math.round(Number(document.getElementById('ssk-e-price').value) * 100) / 100;
  if (!r) return closeModal();
  if (!(price > 0)) return toast('Type a price above $0.');
  r.total = price;
  r.note = document.getElementById('ssk-e-note').value.trim();
  r.edited = Date.now();
  closeModal();
  render();
  toast(`${r.id} saved.`);
}
/* Open the builder with a design loaded. With edit, sending it changes that stock order; without, it makes a new one. */
function sskBuilder(key, edit) {
  const src = sskSource(key);
  if (!src) return toast('That building is not here any more.');
  closeModal();
  begin('stock');
  S.c = { ...S.c, ...clone(src.c), catalogOptions: true };
  SSK.edit = edit ? src.from : null;
  SSK.fromId = edit ? null : src.from;
  render();
  scrollTo(0, 0);
  toast('The building is loaded. Check each step, then send it.');
}

/* ---------- 2 and 3. Copy an old order, order from a template ---------- */
function sskCopyAsk(key) {
  const src = sskSource(key);
  if (!src) return toast('That building is not here any more.');
  const opts = sskOptions(src.c, src.lot), t = src.tpl;
  modal(t ? 'Order from this template?' : 'Order this building for stock?', `<p><strong>${esc(src.name)}</strong> for the ${esc(LOT_LOCATION)} lot · <b>${money(src.total)}</b></p>
    <p>${t ? 'This template' : 'Copied from ' + esc(src.from)} carries: the building and its size, the colors, ${opts.length ? opts.length + ' option' + (opts.length === 1 ? '' : 's') : 'no extra options'}, ${sskPlan(src.c) ? 'the floor plan and its notes' : 'no floor plan yet'}.</p>
    ${t ? '' : '<p class="v2-hint">The customer’s name and what they paid are not copied.</p>'}
    <div class="fields"><label>How many?<select id="ssk-many">${[1, 2, 3, 4, 5].map((n) => `<option>${n}</option>`).join('')}</select></label>
    <label>Note for the plant (optional)<input id="ssk-c-note" maxlength="160" autocomplete="off" value="${esc(src.note || '')}"></label></div>
    <div class="actions">${button('Send the stock order', `sskCopySend('${esc(key)}')`)}${button('Change it first', `sskBuilder('${esc(key)}')`, 'secondary')}${button('Cancel', 'closeModal()', 'secondary')}</div>
    <p class="source">The order waits under “Waiting” until the office confirms it.</p>`);
}
function sskCopySend(key) {
  const src = sskSource(key), many = Math.max(1, Math.min(5, Number(document.getElementById('ssk-many')?.value) || 1)), note = document.getElementById('ssk-c-note')?.value.trim() || '';
  if (!src) return closeModal();
  const made = [];
  for (let i = 0; i < many; i++) made.push(sskOrder(src, note).id);
  if (src.tpl) src.tpl.used = (src.tpl.used || 0) + many;
  closeModal();
  SSK.tab = 'wait';
  if (S.page === 'of-stock') render(); else sskOpen(S.page);
  scrollTo(0, 0);
  toast(many === 1 ? `Stock order ${made[0]} sent. It waits for the office.` : `${many} stock orders sent. They wait for the office.`);
}
function sskTplAsk(key) {
  const src = sskSource(key);
  if (!src) return toast('That building is not here any more.');
  const t = src.tpl;
  modal(t ? 'Rename this template' : 'Save as a template', `<p><strong>${esc(src.name)}</strong> · ${money(src.total)}</p>
    <label class="field">Name for the template<input id="ssk-t-name" maxlength="50" autocomplete="off" value="${esc(t ? t.name : '')}" placeholder="Example: Best seller 10 x 16"></label>
    <div class="actions">${button(t ? 'Save the name' : 'Save the template', `sskTplSave('${esc(key)}')`)}${button('Cancel', key === 'design' ? 'stockOrderReview()' : 'closeModal()', 'secondary')}</div>`);
  document.getElementById('ssk-t-name').focus();
}
function sskTplSave(key) {
  const src = sskSource(key), name = document.getElementById('ssk-t-name').value.trim();
  if (!src) return closeModal();
  if (name.length < 2) return toast('Type a name for the template.');
  if (SSK.tpl.some((x) => x !== src.tpl && x.name.toLowerCase() === name.toLowerCase())) return toast('A template already has that name.');
  if (src.tpl) { src.tpl.name = name; src.tpl.updated = Date.now(); }
  else SSK.tpl.unshift({ id: 'T-' + ++SSK.tplSeq, name, kind: lotStyleName(src.c.style), building: src.name, c: clone(src.c), lot: src.lot ?? null, total: src.total, options: sskOptions(src.c, src.lot), plan: sskPlan(src.c), updated: Date.now(), used: 0 });
  if (key === 'design') { stockOrderReview(); return toast(`Template “${name}” saved. It is on the Stock orders screen.`); }
  closeModal();
  render();
  toast(src.tpl ? 'Name saved.' : `Template “${name}” saved.`);
}
function sskTplDelete(id) {
  const t = SSK.tpl.find((x) => x.id === id);
  if (!t) return;
  modal('Delete this template?', `<p><strong>${esc(t.name)}</strong> is taken off the list. Stock orders already made from it stay.</p>
    <div class="actions">${button('Keep it', 'closeModal()', 'secondary')}${button('Delete the template', `SSK.tpl=SSK.tpl.filter((x)=>x.id!=='${id}');closeModal();render();toast('Template deleted.')`)}</div>`);
}

/* ---------- 4. The lot: totals and a building we already have ---------- */
const sskRental = (u) => (u.rental != null ? !!u.rental : u.condition === 'used' && /R$/.test(u.id));
function sskLotStrip() {
  const onLot = lots.filter((u) => u.status !== 'Sold'), prog = S.stock.filter((r) => r.status === 'Pending').length, rental = onLot.filter(sskRental).length;
  const tile = (n, text, id) => `<div class="kpi" data-tile="${id}"><strong>${n}</strong><span>${text}</span></div>`;
  return `<section class="ssk-lot" id="ssk-lot" aria-label="Stock for this lot"><div class="today">${tile(onLot.length + prog, 'total stock', 'total')}${tile(rental, `rental return${rental === 1 ? '' : 's'}`, 'rental')}${tile(onLot.length, 'on the lot', 'lot')}${tile(prog, 'in progress', 'prog')}</div>
    <div class="ssk-lotacts">${button('Add a building we already have', 'sskAddForm()', 'secondary')}${button('See every stock order', "sskOpen('lot')", 'secondary')}<span class="source">Total stock is what is on the lot plus what is on order. Rental returns are part of “on the lot”.</span></div></section>`;
}
const SSK_STYLES = ['Utility', 'Lofted', 'Studio', 'Silver Bullet'];
function sskAddForm() {
  modal('Add a building we already have', `<p>For a building that is sitting on the lot but is not on the list yet. Nothing is ordered from the plant.</p>
    <div class="fields"><label>Kind of building<select id="ssk-a-style" onchange="document.getElementById('ssk-a-size').innerHTML=availableSizes(this.value).map((s)=>'<option>'+s+'</option>').join('')">${SSK_STYLES.map((s) => `<option value="${s}">${lotStyleName(s)}</option>`).join('')}</select></label>
    <label>Size<select id="ssk-a-size">${availableSizes('Utility').map((s) => `<option ${s === '10x16' ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <label>Price ($)<input id="ssk-a-price" type="number" min="0" step="0.01" inputmode="decimal"></label>
    <label>New or used<select id="ssk-a-cond"><option value="new">New</option><option value="used">Pre-owned</option><option value="rental">Rental return (came back from a rent-to-own customer)</option></select></label>
    <label>Serial number (optional)<input id="ssk-a-serial" maxlength="40" autocomplete="off" placeholder="Leave empty and one is made up"></label>
    <label>Note (optional)<input id="ssk-a-note" maxlength="120" autocomplete="off" placeholder="Example: Small dent on the back wall"></label></div>
    <div class="actions">${button('Add to the lot', 'sskAddSave()')}${button('Cancel', 'closeModal()', 'secondary')}</div>
    <p class="source">Preview only: the building is gone when the page is reloaded.</p>`);
}
function sskAddSave() {
  const v = (id) => document.getElementById(id).value.trim(), style = v('ssk-a-style'), size = v('ssk-a-size'), price = Math.round(Number(v('ssk-a-price')) * 100) / 100, cond = v('ssk-a-cond'), note = v('ssk-a-note');
  let serial = v('ssk-a-serial');
  if (!(price > 0)) return toast('Type a price above $0.');
  if (serial && lots.some((u) => u.id.toLowerCase() === serial.toLowerCase())) return toast('A building on the lot already has that serial number.');
  if (!serial) serial = 'ADD-' + String(++SSK.addSeq).padStart(4, '0');
  const c = { ...clone(defaults), style, size }, rental = cond === 'rental', today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  if (style === 'Silver Bullet') Object.assign(c, { siding: 'Metal', color: 'Galvalume' });
  const name = `${size.replace('x', ' x ')} ${lotStyleName(style)}${rental ? ' · rental return' : cond === 'used' ? ' · pre-owned' : ''}`;
  lots.push({ id: serial, listingId: 'added-' + lots.length, name, price, listPrice: null, down: Math.round(price * 10) / 100, condition: cond === 'new' ? 'new' : 'used', location: LOT_LOCATION, source: 'Added by hand on the lot · ' + today,
    url: '', photo: '', photos: [], colors: { siding: c.color, trim: c.trimColor || 'Origami White', roof: c.roofColor || 'Black' }, features: note ? [note] : [], status: 'Available', c, added: true, rental, note });
  if (rental && typeof TO === 'object' && Array.isArray(TO.returns)) TO.returns.unshift({ kind: 'repo_intake', serial, at: Date.now(), what: `${size} ${lotStyleName(style)}`, where: lotTown(lotById(DESK_LOT)), title: '', note: note || 'Added by hand on the lot', job: false });
  closeModal();
  render();
  toast(`${name} added to the lot.${rental ? ' The office sees it under Requests, Returns.' : ''}`);
}

/* ---------- Wiring ---------- */
Object.assign(OPS_SCREENS, { 'of-stock': sskPage });
{
  const baseDetail = opsDetail;
  opsDetail = function (page) {
    const back = SSK_BACK[SSK.back] ? SSK.back : 'of-requests';
    return page === 'of-stock' ? [back, SSK_BACK[back], 'Stock orders'] : baseDetail(page);
  };
  /* Opened from the Sales desk, the screen follows Sales access; only the office can confirm or decline. */
  const baseSection = adSection;
  adSection = function (page = S.page) {
    return page === 'of-stock' && SSK.back !== 'of-requests' ? 'sales' : baseSection(page);
  };
  const baseSummary = lotSummaryMarkup;
  lotSummaryMarkup = function () {
    return sskLotStrip() + baseSummary.apply(this, arguments);
  };
  /* A building added by hand has no photo: show the drawn model instead of a broken picture. */
  const basePhoto = unitPhoto;
  unitPhoto = function (u) {
    return u && !u.photo ? `<div class="unitphoto">${modelMarkup(u.c, true)}</div>` : basePhoto.apply(this, arguments);
  };
  const basePage = unitPage;
  unitPage = function () {
    const html = basePage.apply(this, arguments), u = lots[S.unit];
    return u && u.added ? html.replace(/0 photos from the buybennett\.com listing[^<]*/, 'Added by hand on the lot. No photos yet.') : html;
  };
  const baseRestock = restockPage;
  restockPage = function () {
    return baseRestock.apply(this, arguments).replace('<span class="source">A custom order opens', `${button('See every stock order', "sskOpen('stock')", 'secondary')}<span class="source">A custom order opens`);
  };
  const baseRequests = OPS_SCREENS['of-requests'];
  OPS_SCREENS['of-requests'] = function () {
    return baseRequests.apply(this, arguments).replace(/(<h2 class="sectionhead qc-group">Stock orders <small>[^<]*<\/small><\/h2>)/, `$1<p class="lede-small" id="ssk-req-link">Waiting, being built or delivered: every stock order is on one screen. <button type="button" class="v2-link" onclick="sskOpen('of-requests')">Open Stock orders</button></p>`);
  };
  /* The builder: who asked, what it was copied from, and "Change the building" on an order that is waiting. */
  const baseBegin = begin;
  begin = function () {
    SSK.edit = null;
    SSK.fromId = null;
    return baseBegin.apply(this, arguments);
  };
  const baseSubmit = submitCustomStock;
  submitCustomStock = function () {
    const r = SSK.edit && sskRow(SSK.edit);
    if (r) {
      Object.assign(r, { c: clone(S.c), name: label(S.c), total: amount(), lot: null, custom: true, edited: Date.now() });
      SSK.edit = null;
      closeModal();
      SSK.tab = sskIs.wait(r) ? 'wait' : 'prog';
      go('of-stock');
      return toast(`${r.id} changed.`);
    }
    const n = S.stock.length, from = SSK.fromId, out = baseSubmit.apply(this, arguments);
    if (S.stock.length > n) Object.assign(S.stock[S.stock.length - 1], { by: sskWho(), from: from || '' });
    return out;
  };
  const baseReview = stockOrderReview;
  stockOrderReview = function () {
    const out = baseReview.apply(this, arguments), m = document.querySelector('.modal'), r = SSK.edit && sskRow(SSK.edit);
    if (!m) return out;
    if (r) { m.querySelector('h2').textContent = `Save the changes to ${r.id}?`; const b = m.querySelector('.actions .primary'); if (b) b.textContent = 'Save the changes'; }
    m.querySelector('.actions')?.insertAdjacentHTML('beforeend', `<button type="button" class="secondary" id="ssk-save-tpl" onclick="sskTplAsk('design')">Save as a template</button>`);
    return out;
  };
}

/* ---------- Sample data: who asked, two delivered orders, three templates ---------- */
{
  const day = 864e5;
  for (const r of S.stock) {
    r.by ||= 'Lot manager (sample)';
    if ((r.stage || 0) > 0) r.confirmedAt ||= Date.parse(r.date || '') + day || Date.now();
  }
  const pick = (style, size, n = 0) => { const same = (u) => u.c.style === style && u.c.size === size, plain = lots.findIndex((u) => same(u) && !u.c.package), i = plain >= 0 ? plain : lots.findIndex(same); return i >= 0 ? i : n; };
  [[pick('Utility', '12x20', 1), 44, 9], [pick('Lofted', '10x20', 2), 61, 23]].forEach(([i, asked, here], n) => {
    const u = lots[i];
    SSK.done.push({ id: 'STOCK-S0' + (n + 1), lot: i, c: clone(u.c), name: u.name, total: u.price, location: LOT_LOCATION, stage: 3, status: 'Received', sample: true, by: 'Lot manager (sample)', date: new Date(Date.now() - asked * day).toISOString(), deliveredAt: Date.now() - here * day });
  });
  [['Everyday utility 10 x 16', pick('Utility', '10x16', 0), 12], ['Lofted barn 10 x 16', pick('Lofted', '10x16', 1), 30], ['Small studio 8 x 10', pick('Studio', '8x10', 2), 55]].forEach(([name, i, ago]) => {
    const u = lots[i];
    SSK.tpl.push({ id: 'T-' + ++SSK.tplSeq, name, kind: lotStyleName(u.c.style), building: u.name, c: clone(u.c), lot: i, total: u.price, options: u.features.slice(), plan: false, updated: Date.now() - ago * day, used: 0, sample: true });
  });
}
render();
