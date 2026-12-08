/* Second batch of things ShedSuite has and this app did not. Loaded after v2.js. Promo codes and labels sit
   under Office, Settings. The monthly report per dealer is a tab on Office, Reports. The website repair
   form and its "Waiting for approval" list sit with Logistics, Service jobs. Nothing here takes real
   requests, sends anything or changes a real price.
   Every item is a feature the product still has to accept. */
const v2mIso = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const v2mDay = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'no day');
const V2M = {
  promo: { on: true, tab: 'active', seq: 3, codes: [
    { id: 'P1', name: 'Spring sale', code: 'SPRING250', kind: 'dollar', value: 250, base: 'building', sale: 'new', pay: 'all', lots: [], start: v2mIso(-10), end: v2mIso(50), draft: false, off: false, used: 0 },
    { id: 'P2', name: 'Lot clearance', code: 'LOT5', kind: 'percent', value: 5, base: 'subtotal', sale: 'lot', pay: 'cash', lots: ['boiling-springs', 'conover'], start: v2mIso(-3), end: v2mIso(27), draft: false, off: false, used: 0 },
    { id: 'P3', name: 'Fall kickoff', code: 'FALL100', kind: 'dollar', value: 100, base: 'subtotal', sale: 'any', pay: 'all', lots: [], start: v2mIso(30), end: v2mIso(60), draft: false, off: false, used: 0 }
  ] },
  labels: { seq: 5, filter: '', list: [
    { id: 'L1', kind: 'order', name: 'Rush', color: 'red', see: { sales: 'change', plant: 'see', driver: 'see' } },
    { id: 'L2', kind: 'order', name: 'Call before delivery', color: 'blue', see: { sales: 'change', plant: 'hide', driver: 'see' } },
    { id: 'L3', kind: 'order', name: 'Gate code needed', color: 'amber', see: { sales: 'see', plant: 'hide', driver: 'see' } },
    { id: 'L4', kind: 'stock', name: 'Show model', color: 'green', see: { sales: 'see', plant: 'see', driver: 'hide' } },
    { id: 'L5', kind: 'stock', name: 'Replaces a sold building', color: 'purple', see: { sales: 'see', plant: 'see', driver: 'hide' } }
  ], on: { 'AA-20411': ['L1', 'L2'], 'GRV-0020': ['L1'], 'LEX-1634': ['L2'], 'STOCK-1': ['L4'], 'STOCK-4': ['L5'], 'SAMPLE-1232-2105': ['L2'] } },
  dealer: { lot: '', month: '', show: {} },
  repair: { color: 'green', seq: 1, snippet: '', reqs: [
    { id: 'RR-1', name: 'Jamie Carter', phone: '(843) 555-0177', email: 'jamie@example.com', serial: 'SAMPLE-1016-2080', address: '44 Sample Pine Rd, Conway, SC 29526', wrong: 'The door will not close all the way.', photos: ['door.jpg'], at: Date.now() - 3 * 3600e3, state: 'waiting', sample: true }
  ] }
};
const V2M_COLORS = { red: 'Red', amber: 'Yellow', green: 'Green', blue: 'Blue', purple: 'Purple', gray: 'Gray' };
const V2M_ROLES = [['sales', 'Salesperson'], ['plant', 'Plant'], ['driver', 'Driver']];
const V2M_SEE = [['hide', 'Hidden'], ['see', 'Can see'], ['change', 'Can change']];
const V2M_FORM = { green: '#1f5f3f', blue: '#1d4f91', red: '#8f1d14', black: '#20262c', orange: '#b25a00' };
const v2mNote = (extra) => opsNotes([], ['Turbo Assist has no record of this yet.', ...extra]);

/* ---------- 1. Promo codes ---------- */
const V2M_TABS = [['active', 'Active'], ['scheduled', 'Scheduled'], ['draft', 'Drafts'], ['off', 'Turned off'], ['expired', 'Expired'], ['all', 'All']];
const V2M_SALE = { new: 'New builds', lot: 'Lot buildings', any: 'New builds and lot buildings' };
const V2M_PAY = { all: 'Any way to pay', cash: 'Cash', rto: 'Rent-to-own', finance: 'Finance' };
function v2PromoState(p) {
  const t = v2mIso();
  return p.draft ? 'draft' : p.off ? 'off' : p.end && t > p.end ? 'expired' : p.start && t < p.start ? 'scheduled' : 'active';
}
const v2PromoSay = (p) => `${p.kind === 'percent' ? p.value + '%' : v2Money(p.value)} off the ${p.base === 'building' ? 'building price' : 'subtotal'}`;
const v2PromoLots = (p) => (p.lots.length ? p.lots.map((id) => lotById(id)?.town || id).join(', ') : 'All lots');
function v2PromoAmount(pr, building, subtotal) {
  const base = pr.base === 'building' ? building : subtotal;
  return Math.max(0, Math.min(v2Cents(pr.kind === 'percent' ? base * pr.value / 100 : pr.value), base));
}
/* Does this code work on the sale being made right now? The answer comes with a plain reason. */
function v2PromoCheck(code, type) {
  const c = String(code || '').trim().toUpperCase(), p = V2M.promo.codes.find((x) => x.code === c), no = (why) => ({ ok: false, why, p });
  if (!c) return no('Type a promo code first.');
  if (!p) return no(`We do not have a code “${c}”. Check the spelling.`);
  const st = v2PromoState(p), lot = typeof DESK_LOT === 'string' ? DESK_LOT : '', pay = /rent/i.test(type || '') ? 'rto' : /financ/i.test(type || '') ? 'finance' : 'cash';
  if (st === 'draft') return no('This code is not ready yet. It is still a draft.');
  if (st === 'off') return no('This code was turned off.');
  if (st === 'scheduled') return no(`This code does not start until ${v2mDay(p.start)}.`);
  if (st === 'expired') return no(`This code ended on ${v2mDay(p.end)}.`);
  if (p.sale === 'new' && S.path === 'lot') return no('This code is only for new builds, not for a building off the lot.');
  if (p.sale === 'lot' && S.path !== 'lot') return no('This code is only for buildings off the lot, not for new builds.');
  if (p.pay !== 'all' && p.pay !== pay) return no(`This code is only for ${V2M_PAY[p.pay].toLowerCase()} sales.`);
  if (p.lots.length && !p.lots.includes(lot)) return no(`This code is not for this lot. It works at: ${v2PromoLots(p)}.`);
  return { ok: true, p };
}
const v2PromoSnap = (p) => ({ id: p.id, code: p.code, name: p.name, kind: p.kind, value: p.value, base: p.base, path: S.path === 'lot' ? 'lot' : 'new' });
function v2PromoNow() {
  const pr = S.c?.promo;
  if (!pr) return 0;
  if (S.path === 'lot') { const price = lots[S.lot]?.price || 0; return pr.path === 'lot' ? v2PromoAmount(pr, price, price) : 0; }
  const row = breakdown().find((r) => r.promo);
  return row ? -row.amount : 0;
}
function v2PromoPage() {
  const P = V2M.promo, rows = P.codes.filter((p) => P.tab === 'all' || v2PromoState(p) === P.tab), name = Object.fromEntries(V2M_TABS);
  const acts = (p) => { const st = v2PromoState(p);
    return (st === 'draft' ? `<button type="button" class="primary small" onclick="v2PromoLive('${p.id}')">Schedule it</button><button type="button" class="secondary small" onclick="v2PromoDelete('${p.id}')">Delete</button>`
      : st === 'off' ? `<button type="button" class="secondary small" onclick="v2PromoToggle('${p.id}')">Turn on</button>` : st === 'expired' ? '' : `<button type="button" class="secondary small" onclick="v2PromoToggle('${p.id}')">Turn off</button>`); };
  return `${v2Head('Promo codes', 'A code a customer gives for money off. Each code has rules for when it works.')}
    <section class="card v2-bar"><label class="v2-switch"><input id="v2-promo-on" type="checkbox" ${P.on ? 'checked' : ''} onchange="V2M.promo.on=this.checked;render()"> <b>Use promo codes</b> <span>${P.on ? 'On. The salesperson sees a “Promo code” box on the Billing step.' : 'Off. No sale can use a promo code.'}</span></label>
      ${button('New promo code', 'v2PromoForm()')}</section>
    <div class="chiprow ops-tabs">${V2M_TABS.map(([k, n]) => `<button type="button" class="chipbtn${P.tab === k ? ' on' : ''}" onclick="V2M.promo.tab='${k}';render()">${n} <span class="ops-n">${P.codes.filter((p) => k === 'all' || v2PromoState(p) === k).length}</span></button>`).join('')}</div>
    <section class="card">${v2Table(['Code', 'Name', 'Money off', 'Works on', 'Way to pay', 'Lots', 'Days', 'Used', 'Status', ''],
      rows.map((p) => [`<b class="v2-code">${esc(p.code)}</b>`, esc(p.name), v2PromoSay(p), V2M_SALE[p.sale], V2M_PAY[p.pay], esc(v2PromoLots(p)), `${v2mDay(p.start)} to ${v2mDay(p.end)}`, p.used, name[v2PromoState(p)], `<span class="v2-acts">${acts(p)}</span>`]))}
      <p class="v2-hint">These are made-up sample codes. Try SPRING250 on a new build at the Billing step.</p></section>
    ${v2mNote(['The “Promo code” box is added to the Billing step by wrapping openBilling() and continueBilling(). The money off is a negative line added by wrapping breakdown() (new builds) and amount() (lot buildings), so it flows to the total, the price details and the Office order. orderInvoice() is wrapped to show the line on the invoice.', 'Not done: rules that need certain add-ons, and codes for a web store.'])}`;
}
function v2PromoForm() {
  modal('New promo code', `<form id="v2-promo-form" onsubmit="event.preventDefault()">
    <div class="fields"><label>Name<input name="name" maxlength="40" placeholder="Example: Summer sale"></label>
      <label>Code<input name="code" maxlength="16" placeholder="Example: SUMMER100" oninput="this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'')"></label></div>
    <p><button type="button" class="v2-link" id="v2-promo-make" onclick="this.form.elements.code.value='SAVE'+Math.random().toString(36).slice(2,6).toUpperCase()">Make one for me</button></p>
    <div class="fields"><label>Kind of money off<select name="kind"><option value="dollar">Dollars off</option><option value="percent">Percent off</option></select></label>
      <label>How much<input name="value" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0"></label></div>
    <div class="fields"><label>Taken off<select name="base"><option value="building">The building price</option><option value="subtotal">The subtotal (building and add-ons)</option></select></label>
      <label>Works on<select name="sale"><option value="any">New builds and lot buildings</option><option value="new">New builds only</option><option value="lot">Lot buildings only</option></select></label></div>
    <div class="fields"><label>Way to pay<select name="pay"><option value="all">Any way to pay</option><option value="cash">Cash only</option><option value="rto">Rent-to-own only</option><option value="finance">Finance only</option></select></label>
      <label>Lots<select name="where" onchange="document.getElementById('v2-promo-lots').hidden=this.value!=='picked'"><option value="all">All lots</option><option value="picked">Only the lots I pick</option></select></label></div>
    <div id="v2-promo-lots" class="v2-lotpick" hidden>${LOTS.map((l) => `<label><input type="checkbox" name="lot" value="${l.id}"> ${esc(l.town)}</label>`).join('')}</div>
    <div class="fields"><label>First day<input name="start" type="date" value="${v2mIso()}"></label><label>Last day<input name="end" type="date" value="${v2mIso(30)}"></label></div>
    <p class="source">Save as draft keeps it for later. Schedule makes it work from the first day to the last day.</p>
    <div class="actions">${button('Schedule', 'v2PromoSave(false)')}${button('Save as draft', 'v2PromoSave(true)', 'secondary')}${button('Cancel', 'closeModal()', 'secondary')}</div></form>`);
}
function v2PromoSave(draft) {
  const f = document.getElementById('v2-promo-form'), e = f.elements, v = (k) => e[k].value.trim(), value = Number(v('value'));
  const lotIds = [...f.querySelectorAll('[name=lot]:checked')].map((x) => x.value), code = v('code').toUpperCase();
  if (!v('name')) return toast('Give the code a name.');
  if (code.length < 3) return toast('The code needs at least 3 letters or numbers.');
  if (V2M.promo.codes.some((p) => p.code === code)) return toast('That code is already used. Pick another one.');
  if (!(value > 0)) return toast('Type how much comes off.');
  if (v('kind') === 'percent' && value > 100) return toast('A percent cannot be more than 100.');
  if (!v('start') || !v('end') || v('end') < v('start')) return toast('The last day must be on or after the first day.');
  if (v('where') === 'picked' && !lotIds.length) return toast('Pick at least one lot.');
  const p = { id: 'P' + ++V2M.promo.seq, name: v('name'), code, kind: v('kind'), value, base: v('base'), sale: v('sale'), pay: v('pay'), lots: v('where') === 'picked' ? lotIds : [], start: v('start'), end: v('end'), draft, off: false, used: 0 };
  V2M.promo.codes.push(p);
  V2M.promo.tab = v2PromoState(p);
  closeModal();
  render();
  toast(draft ? `Saved ${code} as a draft.` : `${code} is saved.`);
}
const v2PromoGet = (id) => V2M.promo.codes.find((p) => p.id === id);
function v2PromoToggle(id) { const p = v2PromoGet(id); p.off = !p.off; V2M.promo.tab = v2PromoState(p); render(); toast(p.off ? `${p.code} is turned off.` : `${p.code} is turned on.`); }
function v2PromoLive(id) { const p = v2PromoGet(id); p.draft = false; V2M.promo.tab = v2PromoState(p); render(); toast(`${p.code} is scheduled.`); }
function v2PromoDelete(id) { V2M.promo.codes = V2M.promo.codes.filter((p) => p.id !== id); render(); toast('Draft deleted.'); }

/* The box on the Billing step. Using or removing a code draws the form again so every price on it is right. */
function v2BillingAgain(change) {
  const f = document.getElementById('saleBilling'), keep = {};
  if (f) for (const el of f.elements) if (el.name && el.name !== 'promo') keep[el.name] = el.value;
  change();
  if (!f) return;
  openBilling();
  const g = document.getElementById('saleBilling');
  if (!g) return;
  for (const [k, val] of Object.entries(keep)) if (g.elements[k] && 'value' in g.elements[k]) g.elements[k].value = val;
  if (g.elements.rtoTerms && g.elements.type) g.elements.rtoTerms.hidden = g.elements.type.value !== 'Rent-to-own';
}
function v2PromoTell(why) {
  const say = document.getElementById('v2-promo-say');
  if (say) (say.textContent = why), (say.className = 'v2-promo-no');
  toast(why);
}
function v2PromoUse() {
  const f = document.getElementById('saleBilling'), r = v2PromoCheck(f?.elements.promo?.value, f?.elements.type?.value);
  if (!r.ok) return v2PromoTell(r.why);
  v2BillingAgain(() => (S.c.promo = v2PromoSnap(r.p)));
  toast(`${r.p.code} is on this sale.`);
}
function v2PromoDrop() {
  v2BillingAgain(() => delete S.c.promo);
  toast('The promo code is off this sale.');
}
{
  const baseBreak = breakdown;
  breakdown = function (c = S.c) {
    const rows = baseBreak(c), pr = c?.promo;
    if (!pr || pr.path === 'lot' || !rows.length) return rows;
    const off = v2PromoAmount(pr, rows[0].amount, rows.reduce((t, r) => t + r.amount, 0));
    if (off > 0) rows.push({ name: `Promo code ${pr.code}`, amount: -off, source: `Promo code · ${pr.name}`, promo: true });
    return rows;
  };
  const baseAmount = amount;
  amount = function () {
    const a = baseAmount.apply(this, arguments), pr = S.c?.promo;
    return S.path === 'lot' && pr?.path === 'lot' ? v2Cents(a - v2PromoAmount(pr, a, a)) : a;
  };
  const baseBilling = openBilling;
  openBilling = function () {
    if (!V2M.promo.on && S.c?.promo) delete S.c.promo;
    baseBilling.apply(this, arguments);
    const form = document.getElementById('saleBilling');
    if (!form || !V2M.promo.on || form.querySelector('#v2-promo')) return;
    const pr = S.c?.promo, off = v2PromoNow();
    (form.querySelector('.of-billing') || form.querySelector('.actions')).insertAdjacentHTML('beforebegin', `<fieldset class="v2-promo" id="v2-promo"><legend>Promo code ${v2Tag}</legend>
      ${pr ? `<p id="v2-promo-say" class="v2-promo-yes"><b>${esc(pr.code)}</b> is on this sale: ${v2Money(off)} off. The building subtotal above already shows it.</p><button type="button" class="secondary small" id="v2-promo-drop" onclick="v2PromoDrop()">Take the code off</button>`
        : `<div class="v2-promo-row"><input name="promo" id="v2-promo-in" maxlength="16" placeholder="Type the code" aria-label="Promo code" oninput="this.value=this.value.toUpperCase()"><button type="button" class="secondary small" id="v2-promo-use" onclick="v2PromoUse()">Use this code</button></div>
        <p id="v2-promo-say" class="v2-hint">If the customer has a code, type it here.</p>`}</fieldset>`);
  };
  const baseContinue = continueBilling;
  continueBilling = function (form) {
    const pr = S.c?.promo, typed = (form.elements.promo?.value || '').trim();
    if (V2M.promo.on && (pr || typed)) {
      const r = v2PromoCheck(pr ? pr.code : typed, form.elements.type?.value);
      if (!r.ok) return v2PromoTell(pr ? `${r.why} Take the code off to go on.` : r.why);
      S.c.promo = v2PromoSnap(r.p);
    }
    return baseContinue.apply(this, arguments);
  };
  const baseReview = showSaleReview;
  showSaleReview = function () {
    baseReview.apply(this, arguments);
    const pr = S.c?.promo, off = v2PromoNow(), h = document.querySelector('.modal h3');
    if (pr && off > 0 && h && !document.getElementById('v2-promo-line')) h.insertAdjacentHTML('beforebegin', `<p id="v2-promo-line" class="v2-promo-yes">Promo code <b>${esc(pr.code)}</b>: ${v2Money(-off).replace('$-', '-$')}. The subtotal above already has it taken off.</p>`);
  };
  /* Making the order: the code, and what it took off, stay on the order for the office. */
  const baseSubmit = submitSale;
  submitSale = function () {
    const pr = S.c?.promo ? { ...S.c.promo } : null, off = pr ? v2PromoNow() : 0, total = pr ? amount() : 0;
    const out = baseSubmit.apply(this, arguments), s = S.sales.find((x) => x.id === S.activeSale);
    if (pr && off > 0 && s && !s.promo) {
      if (!s.c.promo) (s.c.promo = pr), (s.total = total);
      s.promo = { code: pr.code, name: pr.name, off };
      const p = v2PromoGet(pr.id);
      if (p) p.used++;
      if (typeof ofLog === 'function') ofLog(s, `Promo code ${pr.code} took ${v2Money(off)} off`);
      if (S.c?.promo) delete S.c.promo;
      render();
    }
    return out;
  };
  /* The invoice shows the price before the code, then the code as its own line. The subtotal is unchanged. */
  const baseInvoice = orderInvoice;
  orderInvoice = function (s) {
    const inv = baseInvoice.apply(this, arguments), pr = s?.promo;
    if (!pr || !inv?.derived || !Array.isArray(inv.lines) || !inv.lines.length || inv.lines.some((l) => /^Promo code /.test(l[0]))) return inv;
    const [first, ...rest] = inv.lines;
    return { ...inv, lines: [[first[0], first[1], typeof first[2] === 'number' ? v2Cents(first[2] + pr.off) : first[2]], [`Promo code ${pr.code}`, 1, -pr.off], ...rest] };
  };
  const baseBegin = begin;
  begin = function () {
    if (S.c?.promo) delete S.c.promo;
    const out = baseBegin.apply(this, arguments);
    if (S.c?.promo) delete S.c.promo;
    return out;
  };
}

/* ---------- 2. Labels on orders ---------- */
const v2Label = (id) => V2M.labels.list.find((l) => l.id === id);
const v2LabelIds = (id) => (V2M.labels.on[id] || []).filter(v2Label);
/* role: none for the office (sees all), or 'sales', 'plant', 'driver'. */
function v2Chips(ids, role) {
  const list = [...new Set(ids)].map(v2Label).filter((l) => l && (!role || l.see[role] !== 'hide'));
  return list.length ? `<span class="v2-labels">${list.map((l) => `<span class="v2-label v2c-${l.color}">${esc(l.name)}</span>`).join('')}</span>` : '';
}
function v2LabelsPage() {
  const L = V2M.labels, used = (id) => Object.values(L.on).filter((a) => a.includes(id)).length;
  const table = (kind) => v2Table(['Label', ...V2M_ROLES.map(([, n]) => n), 'Used on', ''], L.list.filter((l) => l.kind === kind).map((l) => [`<span class="v2-label v2c-${l.color}">${esc(l.name)}</span>`,
    ...V2M_ROLES.map(([r, n]) => `<select aria-label="${n} and the label ${esc(l.name)}" data-label="${l.id}" data-role="${r}" onchange="v2Label('${l.id}').see.${r}=this.value;render()">${V2M_SEE.map(([v, t]) => `<option value="${v}" ${l.see[r] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`),
    used(l.id), `<button type="button" class="secondary small" onclick="v2LabelDelete('${l.id}')">Delete</button>`]));
  return `${v2Head('Labels', 'Colored tags you stick on an order so it is easy to spot and find.')}
    <section class="card v2-bar"><label class="field">Label name<input id="v2-lab-name" maxlength="24" placeholder="Example: Rush"></label>
      <label class="field">Color<select id="v2-lab-color">${Object.entries(V2M_COLORS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
      <label class="field">For<select id="v2-lab-kind"><option value="order">Customer orders</option><option value="stock">Stock orders</option></select></label>
      ${button('Make label', 'v2LabelAdd()')}</section>
    <section class="card" id="v2-lab-order"><h2>Labels for customer orders</h2>${table('order')}</section>
    <section class="card" id="v2-lab-stock"><h2>Labels for stock orders</h2>${table('stock')}
      <p class="v2-hint">The office always sees and changes every label. “Plant” is the plant board. “Driver” is the load list in Logistics. Put a label on an order from the order’s page in Office, or on a stock order from “Requests from the lots”.</p></section>
    ${v2mNote(['Labels are drawn by wrapping ofRow() (Office lists), ofStockRow() (stock orders), prCard() (plant board) and the load rows in Logistics. The filter on “Every order” wraps officeOrderRows().', 'Not done: “Can change” for the plant and the driver is saved but they have no button to change a label yet, and the Sales desk does not show labels yet.'])}`;
}
function v2LabelAdd() {
  const name = document.getElementById('v2-lab-name').value.trim(), kind = document.getElementById('v2-lab-kind').value;
  if (!name) return toast('Type a name for the label.');
  if (V2M.labels.list.some((l) => l.kind === kind && l.name.toLowerCase() === name.toLowerCase())) return toast('There is already a label with that name.');
  V2M.labels.list.push({ id: 'L' + ++V2M.labels.seq, kind, name, color: document.getElementById('v2-lab-color').value, see: { sales: 'see', plant: 'see', driver: 'see' } });
  render();
  toast(`Label “${name}” made.`);
}
function v2LabelDelete(id) {
  V2M.labels.list = V2M.labels.list.filter((l) => l.id !== id);
  for (const k of Object.keys(V2M.labels.on)) V2M.labels.on[k] = V2M.labels.on[k].filter((x) => x !== id);
  if (V2M.labels.filter === id) V2M.labels.filter = '';
  render();
  toast('Label deleted. It came off every order.');
}
function v2LabelPick(kind, id) {
  const have = v2LabelIds(id), list = V2M.labels.list.filter((l) => l.kind === kind);
  modal(`Labels for ${kind === 'stock' ? 'stock order ' : 'order '}${id}`, `<div class="v2-picklist" id="v2-lab-pick">${list.map((l) => `<label class="v2-switch"><input type="checkbox" value="${l.id}" ${have.includes(l.id) ? 'checked' : ''}> <span class="v2-label v2c-${l.color}">${esc(l.name)}</span></label>`).join('') || '<p>No labels yet. Make one in Office, Settings, Labels.</p>'}</div>
    <div class="actions">${button('Save labels', `v2LabelSave('${kind}','${id}')`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function v2LabelSave(kind, id) {
  const ids = [...document.querySelectorAll('#v2-lab-pick input:checked')].map((x) => x.value);
  V2M.labels.on[id] = ids;
  const s = kind === 'order' && typeof ofSale === 'function' ? ofSale(id) : null;
  if (s && typeof ofLog === 'function') ofLog(s, `Labels set: ${ids.map((x) => v2Label(x).name).join(', ') || 'none'}`);
  closeModal();
  render();
  toast('Labels saved.');
}
{
  const baseRow = ofRow;
  ofRow = function (s, extra = '') {
    const f = V2M.labels.filter;
    if (S.page === 'of-orders' && f && !v2LabelIds(s.id).includes(f)) return '';
    return baseRow(s, extra + v2Chips(v2LabelIds(s.id)));
  };
  const baseRows = officeOrderRows;
  officeOrderRows = function () {
    const html = baseRows.apply(this, arguments), l = v2Label(V2M.labels.filter);
    return l && !/class="ops-row/.test(html) ? `<div class="panel emptystate"><strong>No orders here with the label “${esc(l.name)}”</strong><p>Pick “All labels” to see every order again.</p></div>` : html;
  };
  const baseStock = ofStockRow;
  ofStockRow = function (r) {
    return baseStock(r).replace('<div class="ops-flags">', `<div class="ops-flags">${v2Chips(v2LabelIds(r.id))}`)
      .replace('<div class="ops-rowacts">', `<div class="ops-rowacts"><button type="button" class="link v2-stocklab" onclick="v2LabelPick('stock','${r.id}')">Labels</button>`);
  };
  if (typeof prCard === 'function') {
    const baseCard = prCard;
    prCard = function (u) {
      const html = baseCard(u), chips = v2Chips(v2LabelIds(u.id), 'plant'), i = html.lastIndexOf('</article>');
      return chips && i > 0 ? html.slice(0, i) + chips + html.slice(i) : html;
    };
  }
}

/* ---------- 3. Monthly sales report per dealer ---------- */
function v2DealerData() {
  const D = V2M.dealer, rows = v2Rows().filter((r) => r.lotId === D.lot && v2Ym(r.ordered) === D.month), live = rows.filter((r) => r.stage !== 'cancelled');
  const sum = (k) => v2Cents(live.reduce((n, r) => n + r[k], 0));
  return { rows, sales: live.length, builds: live.filter((r) => r.path === 'Custom build').length, lot: live.filter((r) => r.path !== 'Custom build').length, cancelled: rows.length - live.length, sub: sum('sub'), total: sum('total') };
}
const v2DealerCells = (r) => [esc(r.id), esc(r.customer), v2Day(r.ordered), r.path === 'Custom build' ? 'New build' : 'Lot sale', OF_STAGE_NAME[r.stage], v2Money(r.sub), v2Money(r.total)];
const V2M_DEALER_HEADS = ['Order', 'Customer', 'Ordered', 'Kind', 'Status', 'Before tax', 'With tax'];
function v2DealerPage() {
  const D = V2M.dealer, all = v2Rows(), withSales = new Set(all.map((r) => r.lotId));
  if (!D.month) D.month = v2Ym(new Date());
  if (!D.lot) D.lot = (all.find((r) => v2Ym(r.ordered) === D.month) || all[0] || { lotId: LOTS[0].id }).lotId;
  const d = v2DealerData(), lot = lotById(D.lot), stat = (n, v) => `<div><small>${n}</small><b>${v}</b></div>`, shown = !!D.show[D.lot];
  return `${v2Head('Monthly sales report per dealer', 'One lot, one month: what it sold, with a page you can print.')}
    <section class="card v2-bar"><label class="field v2-pick">Lot (dealer)<select id="v2-dealer-lot" onchange="V2M.dealer.lot=this.value;render()">${LOTS.map((l) => `<option value="${l.id}" ${l.id === D.lot ? 'selected' : ''}>${esc(l.town)}${withSales.has(l.id) ? '' : ' · no orders'}</option>`).join('')}</select></label>
      <label class="field v2-pick">Month<select id="v2-dealer-month" onchange="V2M.dealer.month=this.value;render()">${v2Months().map((m) => `<option value="${m}" ${m === D.month ? 'selected' : ''}>${v2MonthName(m)}</option>`).join('')}</select></label>
      ${button('Print', 'v2DealerPrint()', 'secondary')}</section>
    <section class="card"><label class="v2-switch"><input id="v2-dealer-show" type="checkbox" ${shown ? 'checked' : ''} onchange="V2M.dealer.show['${D.lot}']=this.checked;render()"> <b>Show this report to the dealer</b> <span>${shown ? `On. The dealer at ${esc(lot.town)} may see this report each month.` : 'Off. Only the office sees it.'}</span></label>
      <p class="v2-hint">This preview has no dealer sign-in yet, so the switch only saves the choice.</p></section>
    <section class="v2-stats" id="v2-dealer-stats">${stat('Sales', d.sales)}${stat('New builds', d.builds)}${stat('Lot sales', d.lot)}${stat('Cancelled', d.cancelled)}${stat('Total before tax', v2Money(d.sub))}${stat('Total with tax', v2Money(d.total))}</section>
    <section class="card"><h2>Bennett Buildings of ${esc(lot.town)} · ${v2MonthName(D.month)}</h2>
      ${v2Table(V2M_DEALER_HEADS, d.rows.map(v2DealerCells), d.rows.length ? ['Total', d.sales + ' sales', '', '', '', v2Money(d.sub), v2Money(d.total)] : null)}
      <p class="v2-hint">Cancelled orders are listed but left out of the totals. “With tax” uses the sample tax rates from the sales tax report.</p></section>
    ${v2mNote(['It reuses v2Rows(), v2Table() and the print sheet from the other reports. Rows come from S.sales through ofTotals(), ofStage() and saleLot().'])}`;
}
function v2DealerPrint() {
  const D = V2M.dealer, d = v2DealerData(), lot = lotById(D.lot);
  let sheet = document.getElementById('v2-sheet');
  if (!sheet) document.body.appendChild(sheet = Object.assign(document.createElement('div'), { id: 'v2-sheet' }));
  sheet.innerHTML = `<div class="v2-page"><h1>Monthly sales report</h1><p><b>Bennett Buildings of ${esc(lot.town)}</b> · ${v2MonthName(D.month)}</p>
    <p>Sales: <b>${d.sales}</b> · New builds: <b>${d.builds}</b> · Lot sales: <b>${d.lot}</b> · Cancelled: <b>${d.cancelled}</b></p>
    ${v2Table(V2M_DEALER_HEADS, d.rows.map(v2DealerCells), ['Total', d.sales + ' sales', '', '', '', v2Money(d.sub), v2Money(d.total)])}
    <p><small>Made from sample orders. Sample tax rates. Not accepted yet.</small></p></div>`;
  document.body.classList.add('v2-printing');
  addEventListener('afterprint', () => document.body.classList.remove('v2-printing'), { once: true });
  window.print();
}

/* ---------- 4. Repair request form for the website ---------- */
function v2RepairSnippet() {
  return `<div id="bennett-repair-form" data-color="${V2M_FORM[V2M.repair.color]}"></div>\n<script src="https://example.com/repair-form.js" async></script>`;
}
function v2RepairLists() {
  const R = V2M.repair, by = (st) => R.reqs.filter((q) => q.state === st).sort((a, b) => b.at - a.at);
  const what = (q) => `<div class="grow"><div class="ops-rowtop"><strong>${esc(q.name)}</strong><span class="serial">${esc(q.id)}</span>${q.sample ? '<span class="pill ghost">Sample</span>' : ''}</div>
    <p class="ops-rowsub">${esc([q.phone, q.email].filter(Boolean).join(' · '))}${q.serial ? ` · serial ${esc(q.serial)}` : ''}${q.address ? ' · ' + esc(q.address) : ''}</p>
    <p class="ops-rowsub"><b>What is wrong:</b> ${esc(q.wrong)}${q.photos.length ? ` · Photos: ${esc(q.photos.join(', '))}` : ''}</p>`;
  return `<section class="card v2-order" id="v2-repair-wait"><h2>Website repair requests · waiting for approval <small>${by('waiting').length}</small></h2>
      <div class="ops-list">${by('waiting').map((q) => `<article class="ops-row tall" data-req="${q.id}">${what(q)}</div><div class="ops-rowacts"><button type="button" class="primary small" onclick="v2RepairApprove('${q.id}')">Approve</button><button type="button" class="secondary small" onclick="v2RepairDeclineForm('${q.id}')">Decline</button></div></article>`).join('') || '<p class="v2-hint">Nothing is waiting. Send the form above to see a request land here.</p>'}</div></section>
    <section class="card v2-order" id="v2-repair-done"><h2>Website repair requests · answered</h2>
      <div class="ops-list">${[...by('approved'), ...by('declined')].map((q) => `<article class="ops-row tall" data-req="${q.id}">${what(q)}<div class="ops-flags">${q.state === 'approved' ? `<span class="ops-flag ok">Approved · service job ${esc(q.jobId)}</span>` : `<span class="ops-flag bad">Declined · ${esc(q.reason)}</span>`}</div></div>
        ${q.state === 'approved' ? `<div class="ops-rowacts"><button type="button" class="secondary small" onclick="LGX.jobTab='plan';go('lg-service');scrollTo(0,0)">See the service job</button></div>` : ''}</article>`).join('') || '<p class="v2-hint">No request has been answered yet.</p>'}</div></section>`;
}
function v2RepairPage() {
  const R = V2M.repair, color = V2M_FORM[R.color];
  return `${v2Head('Website repair form', 'A form customers fill in on the company website to ask for a repair. Someone here says yes or no to each one.', ['lg-service', 'Service jobs'], 'Logistics · service')}
    <p class="v2-note" id="v2-repair-warn">This preview does not take real requests. Use made-up names only.</p>
    <div class="grid2"><section class="card"><h2>What the customer sees</h2>
      <form id="v2-repair-form" class="v2-webform" style="--v2-form:${color}" onsubmit="event.preventDefault();v2RepairSend(this)"><h3>Ask for a repair</h3>
        <label>Your name<input name="name" maxlength="60" autocomplete="off"></label>
        <label>Phone<input name="phone" type="tel" maxlength="20" autocomplete="off"></label>
        <label>Email<input name="email" type="email" maxlength="80" autocomplete="off"></label>
        <label>Serial number of the building (if you know it)<input name="serial" maxlength="30" autocomplete="off"></label>
        <label>Address where the building sits<input name="address" maxlength="120" autocomplete="off"></label>
        <label>What is wrong?<textarea name="wrong" rows="3" maxlength="400"></textarea></label>
        <label>Photos (only the file names are kept here)<input name="photos" type="file" accept="image/*" multiple></label>
        <button type="submit" class="v2-websend">Send request</button></form></section>
    <div><section class="card"><h2>Form color</h2><div class="v2-swatches" role="group" aria-label="Form color">${Object.entries(V2M_FORM).map(([k, hex]) => `<button type="button" class="v2-swatch${R.color === k ? ' on' : ''}" style="background:${hex}" aria-label="${k}" aria-pressed="${R.color === k}" onclick="V2M.repair.color='${k}';render()"></button>`).join('')}</div>
        <p class="v2-hint">The button and the top line of the form use this color.</p></section>
      <section class="card v2-order"><h2>Copy the code for your website</h2><p class="v2-hint">Whoever looks after the website pastes this where the form should show.</p>
        <textarea id="v2-repair-code" class="v2-codebox" rows="3" readonly>${esc(v2RepairSnippet())}</textarea>
        ${button('Copy the code', 'v2RepairCopy()', 'secondary')}<p class="v2-hint">A sample address is used (example.com). The real one comes when the product accepts this.</p></section></div></div>
    ${v2RepairLists()}
    ${v2mNote(['Approve makes a service job with taServiceAdd() (the same function every side uses to ask for a visit) and marks it approved, so it lands under Logistics, Service jobs, To schedule.', 'Not done: checking the customer’s phone by text message, and website keys that say which websites may show the form. Photos are not uploaded; only their file names are kept.'])}`;
}
function v2RepairSend(form) {
  const e = form.elements, v = (k) => e[k].value.trim();
  if (!v('name')) return toast('Type your name.');
  if (!v('phone') && !v('email')) return toast('Type a phone number or an email so we can reach you.');
  if (!v('wrong')) return toast('Tell us what is wrong.');
  const R = V2M.repair, q = { id: 'RR-' + ++R.seq, name: v('name'), phone: v('phone'), email: v('email'), serial: v('serial'), address: v('address'), wrong: v('wrong'), photos: [...(e.photos.files || [])].map((f) => f.name), at: Date.now(), state: 'waiting' };
  R.reqs.push(q);
  render();
  toast(`Request ${q.id} is waiting for approval.`);
}
function v2RepairCopy() {
  V2M.repair.snippet = v2RepairSnippet();
  const done = () => toast('Copied. Paste it into the website.');
  try { navigator.clipboard.writeText(V2M.repair.snippet).then(done, () => (document.getElementById('v2-repair-code')?.select(), toast('Press Ctrl+C to copy the code.'))); }
  catch (err) { document.getElementById('v2-repair-code')?.select(); toast('Press Ctrl+C to copy the code.'); }
}
function v2RepairApprove(id) {
  const q = V2M.repair.reqs.find((x) => x.id === id);
  if (!q || q.state !== 'waiting') return;
  if (typeof LGX_ORIGIN === 'object') LGX_ORIGIN.website = 'Website repair form';
  const job = taServiceAdd({ kind: 'repair', title: `Repair: ${q.wrong.length > 60 ? q.wrong.slice(0, 57) + '…' : q.wrong}`, serial: q.serial, where: q.address || 'Location to confirm', from: 'website',
    note: `Website request ${q.id} from ${q.name} (${[q.phone, q.email].filter(Boolean).join(', ')}). ${q.wrong}${q.photos.length ? ' Photos named: ' + q.photos.join(', ') + '.' : ''}` });
  Object.assign(job, { origin: 'website', customer: q.name, request: 'approved', status: 'unscheduled' });
  job.log.push({ at: Date.now(), text: 'Approved by the office from the website request list' });
  Object.assign(q, { state: 'approved', jobId: job.id });
  render();
  toast(`Approved. Service job ${job.id} is ready to schedule in Logistics.`);
}
function v2RepairDeclineForm(id) {
  modal('Decline this request', `<label class="field">Why are you saying no?<textarea id="v2-repair-why" rows="3" maxlength="200" placeholder="Example: This building is not one of ours."></textarea></label>
    <div class="actions">${button('Decline the request', `v2RepairDecline('${id}')`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function v2RepairDecline(id) {
  const why = document.getElementById('v2-repair-why').value.trim(), q = V2M.repair.reqs.find((x) => x.id === id);
  if (!why) return toast('Type a reason first.');
  Object.assign(q, { state: 'declined', reason: why });
  closeModal();
  render();
  toast('Request declined.');
}

/* ---------- Wiring ---------- */
Object.assign(OPS_SCREENS, { 'of-set-promo': v2PromoPage, 'of-set-labels': v2LabelsPage, 'lg-repair-form': v2RepairPage });
{
  /* The commission report gets a link to the one-dealer page. */
  const baseComm = v2Comm;
  v2Comm = function () {
    return baseComm.apply(this, arguments).replace('<details class="ops-notes"', `<p class="v2-hint" id="v2-comm-dealer">Want one dealer’s whole month on one page? <button type="button" class="v2-link" onclick="V2M.dealer.month=V2.comm.month;V2.tab='dealer';render();scrollTo(0,0)">Open the monthly sales report per dealer</button></p><details class="ops-notes"`);
  };
  /* Service jobs: website requests wait here for a yes or no, with a link to the form. */
  const baseService = OPS_SCREENS['lg-service'];
  OPS_SCREENS['lg-service'] = function () {
    const html = baseService.apply(this, arguments), i = html.indexOf('<div class="chiprow ops-tabs">');
    const block = `<section class="card v2-order" id="v2-repair-link"><p><b>Repair requests from the website.</b> Customers fill in a form on the company website. Each one waits below for a yes or no.
      <button type="button" class="v2-link" onclick="go('lg-repair-form')">See the website repair form</button></p><p class="v2-hint">This preview does not take real requests.</p></section>${v2RepairLists()}`;
    return i > 0 ? html.slice(0, i) + block + html.slice(i) : html + block;
  };
  const baseDetail = opsDetail;
  opsDetail = function (page) {
    return page === 'lg-repair-form' ? ['lg-service', 'Service jobs', 'Website repair form'] : baseDetail(page);
  };
  /* Old "V2" addresses still work: each one opens the screen's new home. */
  const OLD = { 'of-v2': ['home'], 'of-v2-email': ['of-set-email'], 'of-v2-promo': ['of-set-promo'], 'of-v2-labels': ['of-set-labels'], 'of-v2-repair': ['lg-repair-form'],
    'of-v2-sales': ['of-reports', 'sales'], 'of-v2-tax': ['of-reports', 'tax'], 'of-v2-comm': ['of-reports', 'comm'], 'of-v2-dealer': ['of-reports', 'dealer'] };
  for (const k of Object.keys(OLD)) OPS_SCREENS[k] = () => '';
  const SET_LINKS = [['of-set-email', 'Customer emails', 'The four emails a customer gets, and a switch for each one.'], ['of-set-promo', 'Promo codes', 'Codes a customer gives for money off.'], ['of-set-labels', 'Labels', 'Colored tags for orders and stock orders.']];
  const baseRender = render;
  render = function () {
    if (OLD[S.page]) { const [page, tab] = OLD[S.page]; if (tab) V2.tab = tab; S.page = page; }
    const out = baseRender.apply(this, arguments), L = V2M.labels;
    if (document.querySelector('#app .ad-locked')) return out; /* this person may not open the page: add nothing to it */
    if (S.page === 'of-settings' && !document.getElementById('v2-set-more')) {
      const html = `<section class="card v2-order" id="v2-set-more"><h2>Emails, promo codes and labels</h2><div class="sx-morelist">${SET_LINKS.map(([page, name, text]) => `<button type="button" class="sx-morerow" data-set="${page}" onclick="go('${page}')"><span><strong>${name}</strong><small>${text}</small></span>${icon('arrow', 18)}</button>`).join('')}</div></section>`;
      const notes = document.querySelector('#app .ops-notes');
      notes ? notes.insertAdjacentHTML('beforebegin', html) : document.getElementById('app')?.insertAdjacentHTML('beforeend', html);
    }
    if (S.page === 'of-requests' && !document.getElementById('v2-req-repair')) {
      const n = V2M.repair.reqs.filter((q) => q.state === 'waiting').length, notes = document.querySelector('#app .ops-notes');
      const html = `<section class="card v2-order" id="v2-req-repair"><p><b>Repair requests from the website: ${n} waiting.</b> They are read and answered in Logistics, under Service jobs. <button type="button" class="v2-link" onclick="go('lg-service')">Open Service jobs</button></p></section>`;
      notes ? notes.insertAdjacentHTML('beforebegin', html) : document.getElementById('app')?.insertAdjacentHTML('beforeend', html);
    }
    if (S.page === 'of-orders' && !document.getElementById('v2-lab-filter'))
      document.querySelector('.qc-filter')?.insertAdjacentHTML('beforeend', `<label class="ops-select">Label<select id="v2-lab-filter" onchange="V2M.labels.filter=this.value;render()"><option value="">All labels</option>${L.list.filter((l) => l.kind === 'order').map((l) => `<option value="${l.id}" ${L.filter === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>`);
    if (S.page === 'of-order' && typeof OF === 'object' && OF.id && !document.getElementById('v2-order-labels')) {
      const s = typeof ofSale === 'function' ? ofSale(OF.id) : null, app = document.getElementById('app');
      app?.insertAdjacentHTML('beforeend', `<section class="card v2-order" id="v2-order-labels"><h2>Labels ${v2Tag}</h2>
        <p>${v2Chips(v2LabelIds(OF.id)) || 'No labels on this order.'}</p>${button('Change labels', `v2LabelPick('order','${OF.id}')`, 'secondary')}</section>
        ${s?.promo ? `<section class="card v2-order" id="v2-order-promo"><h2>Promo code ${v2Tag}</h2><p><b>${esc(s.promo.code)}</b> · ${esc(s.promo.name)} · ${v2Money(s.promo.off)} off. It is already taken off the order total.</p></section>` : ''}`);
    }
    /* Logistics load rows: the labels of the buildings on the load, where a driver may see them. */
    if (typeof lgLoad === 'function') for (const code of document.querySelectorAll('.ops-row > .lg-code')) {
      const row = code.parentElement, load = lgLoad(code.textContent.trim());
      if (!load || row.querySelector('.v2-labels')) continue;
      const chips = v2Chips(lgLoadUnits(load).flatMap((u) => v2LabelIds(u.saleId || u.id)), 'driver');
      if (chips) row.querySelector('.ops-flags')?.insertAdjacentHTML('beforeend', chips);
    }
    return out;
  };
}
render();
