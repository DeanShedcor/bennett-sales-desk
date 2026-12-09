/* More on orders (things ShedSuite shows on an order that this app did not). Loaded last; it wraps what is there.
   1. Finance as a way to buy. The Billing step of a sale gets a third choice, "Finance", with the finance
      company picked from the list ss-people.js keeps (PPL.fin). Wraps openBilling(), continueBilling(),
      showSaleReview() and submitSale(). The sale's type is "Finance", which the reports already read
      (ssmKind() in ss-money.js, v2PromoCheck() in v2-more.js). A financed sale follows the cash rules: the
      customer pays a down payment, and the rest is paid before delivery, by the finance company.
      The Office row, the Office order page, the invoice, Record a payment, Delivered and still owed, the
      reports and the plant list say "Finance" and name the company: wraps ofRow(), OPS_SCREENS['of-order'],
      orderDoc(), ofPayForm(), ssmOwed(), v2Rows(), prUnits() and taOrderFacts().
   2. The serial number and where the order came from, on every Office order row (wraps ofRow()) and as two
      columns at the end of the Orders table (adds to TBL_LISTS['of-orders'] in ss-tables.js). "From the web store" is a
      new place an order can come from. There is no web store; one sample order carries it.
   3. "Options and prices" on the Office order page: each option with how many, the price each and the total,
      and discounts as minus lines. Read from breakdown(), orderInvoice() and the order's money (ofTotals()).
   4. A 3D view in the Pictures card on the order page: the same 3D view the rest of the app draws
      (modelMarkup() from plan3d.js). Nothing is copied from anywhere else.
   5. Call, email and "open in a map" buttons on the order page's Customer card (the card ss-order.js draws).
   6. Serial number, model, size, labels and the Rush mark on each "Delivered and still owed" row
      (wraps OPS_SCREENS['of-pay'], after ss-money.js).
   Turbo Assist has no finance choice on a sale, no priced option list on an intake, no web store and no
   delivered-and-owed list yet. Every item here is a feature the product still has to accept.
   Nothing is saved: a reload starts over. No list or export here shows an ID or a Social Security number. */
const SO2 = {
  fin: null, /* the finance company picked on the Billing step, held until the order is made */
  /* One sample order is marked as coming from the web store so that choice has something to show. */
  web: { 'VID-3107': true },
  /* Made-up serial numbers for the three made-up delivered orders in ss-money.js, and one Rush mark. */
  serial: { 'SMP-D01': 'SAMPLE-1016-9001', 'SMP-D02': 'SAMPLE-1224-9002', 'SMP-D03': 'SAMPLE-0812-9003' },
  rush: { 'SMP-D02': true },
};
const SO2_FIN = 'Finance';
const SO2_SRC = { in_app_customer: 'Sales desk', inventory_host_customer_order: 'Lot’s sales system', web_store: 'Web store' };
if (typeof TO_SOURCE === 'object') TO_SOURCE.web_store = 'From the web store';

const so2Cents = (n) => Math.round(n * 100) / 100;
const so2IsFin = (s) => !!s && /financ/i.test(s.type || '') && !(typeof ofRto === 'function' && ofRto(s));
const so2FinList = () => (typeof PPL === 'object' && PPL && Array.isArray(PPL.fin) ? PPL.fin : []);
const so2FinName = (s) => s?.billing?.finance?.name || (so2FinList().length === 1 ? so2FinList()[0].name : 'the finance company');
/* The serial number the rest of the app uses: the invoice's, the lot building's, or (a new build) the order
   number once the office has sent it to the plant, which is what prUnits() calls its serial. */
function so2Serial(s) {
  if (s.invoice?.serial) return s.invoice.serial;
  if (s.path === 'lot') return (typeof lots === 'object' && lots[s.lot]?.id) || '';
  return typeof ofStage === 'function' && ['approved', 'delivered'].includes(ofStage(s)) ? s.id : '';
}
const so2SrcKey = (s) => (SO2.web[s.id] ? 'web_store' : typeof toSource === 'function' ? toSource(s) : 'in_app_customer');
const so2Src = (s) => SO2_SRC[so2SrcKey(s)] || (typeof TO_SOURCE === 'object' && TO_SOURCE[so2SrcKey(s)]) || 'Sales desk';
const so2Before = (html, anchor, add) => { const i = html.indexOf(anchor); return i < 0 ? null : html.slice(0, i) + add + html.slice(i); };

/* ---------- 1. Finance on a sale ---------- */
/* The Billing step: a third sale type and the company picker. Hooks openBilling(). */
function so2FinAdd(form) {
  const sel = form.elements.type, list = so2FinList(), was = (typeof reviewBilling !== 'undefined' && reviewBilling) || {};
  if (!sel || !list.length || [...sel.options].some((o) => o.value === SO2_FIN)) return; /* no finance company on the list: Finance is not offered */
  sel.insertAdjacentHTML('beforeend', `<option>${SO2_FIN}</option>`);
  const picked = was.finance?.id || SO2.fin?.id || list[0].id;
  (form.elements.rtoTerms || sel.closest('label')).insertAdjacentHTML('afterend', `<fieldset id="so2-fin" name="finTerms" hidden><legend>Finance</legend>
    <label class="field">Finance company<select name="financeCo" id="so2-fin-co">${list.map((c) => `<option value="${esc(c.id)}" ${c.id === picked ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <p class="source">The finance company lends the customer the money and pays us for the building. Take the customer’s down payment today.</p></fieldset>`);
  const sync = () => {
    const fin = sel.value === SO2_FIN, hint = document.getElementById('ta-dephint');
    document.getElementById('so2-fin').hidden = !fin;
    if (!fin || !hint) return;
    const pct = typeof OF === 'object' ? OF.set.depositPct : 10, want = Math.round(amount() * pct) / 100;
    hint.innerHTML = `A financed sale takes the customer’s down payment today. The usual ${pct}% is ${money(want)}. The finance company pays the rest before delivery. <button type="button" class="link inline" onclick="this.form.elements.deposit.value=${want}">Use ${money(want)}</button>`;
  };
  sel.addEventListener('change', sync);
  if (/financ/i.test(was.type || '')) sel.value = SO2_FIN;
  sync();
}
{
  const baseBilling = openBilling;
  openBilling = function () {
    const out = baseBilling.apply(this, arguments), form = document.getElementById('saleBilling');
    if (form && !form.querySelector('#so2-fin')) so2FinAdd(form);
    return out;
  };
  /* Continue: a financed sale needs its company. Hooks continueBilling(). */
  const baseContinue = continueBilling;
  continueBilling = function (form) {
    if (form?.elements?.type?.value === SO2_FIN) {
      const co = so2FinList().find((c) => c.id === form.elements.financeCo?.value);
      if (!co) return toast('Pick the finance company first.');
      SO2.fin = { id: co.id, name: co.name };
    } else SO2.fin = null;
    return baseContinue.apply(this, arguments);
  };
  /* The last look before the order is made says who pays the rest. Hooks showSaleReview(). */
  const baseReview = showSaleReview;
  showSaleReview = function () {
    const b = typeof reviewBilling !== 'undefined' ? reviewBilling : null, fin = !!b && /financ/i.test(b.type || '');
    if (fin && SO2.fin) b.finance = SO2.fin;
    const out = baseReview.apply(this, arguments), m = document.querySelector('.modal');
    if (fin && m && !document.getElementById('so2-fin-line')) {
      const name = esc(b.finance?.name || 'The finance company');
      for (const p of m.querySelectorAll('p')) {
        if (!/Balance after the deposit/.test(p.textContent)) continue;
        p.innerHTML = p.innerHTML.replace('Deposit recorded', 'Down payment recorded').replace('Balance after the deposit', `<span id="so2-fin-line">${name} pays the rest</span>`).replace(`<strong>${SO2_FIN}</strong>`, `<strong>${SO2_FIN}</strong> · ${name}`);
      }
    }
    return out;
  };
  /* Making the order: the finance company stays on the order (s.billing.finance). Hooks submitSale(). */
  const baseSubmit = submitSale;
  submitSale = function () {
    const out = baseSubmit.apply(this, arguments), s = S.sales.find((x) => x.id === S.activeSale);
    if (s && so2IsFin(s) && s.billing?.finance && !s.so2FinSaid) {
      s.so2FinSaid = true;
      const text = `Financed with ${s.billing.finance.name}. The finance company pays the balance.`;
      typeof ofLog === 'function' ? ofLog(s, text) : s.events.push({ text, time: new Date().toLocaleTimeString() });
      if (S.page === 'sale') render();
    }
    SO2.fin = null;
    return out;
  };
  /* The invoice names the finance company under its totals. Hooks orderDoc('invoice'). */
  if (typeof orderDoc === 'function') {
    const baseDoc = orderDoc;
    orderDoc = function (kind) {
      const out = baseDoc.apply(this, arguments), s = S.sales.find((x) => x.id === S.activeSale), paper = document.querySelector('.modal .od-paper');
      if (kind === 'invoice' && paper && so2IsFin(s) && !paper.querySelector('#so2-inv-fin'))
        (paper.querySelector('.od-sign, .sf-signbox') || paper.lastElementChild)?.insertAdjacentHTML('beforebegin', `<p class="so2-invfin" id="so2-inv-fin"><strong>Financed with ${esc(so2FinName(s))}.</strong> The customer pays the down payment. The finance company pays the balance before delivery.</p>`);
      return out;
    };
  }
  /* The Sales desk order page: its money answer speaks of the finance company. Hooks taOrderFacts(). */
  if (typeof taOrderFacts === 'function') {
    const baseFacts = taOrderFacts;
    taOrderFacts = function (s) {
      const html = baseFacts.apply(this, arguments);
      return so2IsFin(s) && typeof html === 'string' ? html.replace('Cash: the balance is due before delivery is scheduled.', `Financed: ${esc(so2FinName(s))} pays the balance before delivery is scheduled.`) : html;
    };
  }
  /* Record a payment on a financed order: the finance company's payment is one of the choices. Hooks ofPayForm(). */
  if (typeof ofPayForm === 'function') {
    const basePay = ofPayForm;
    ofPayForm = function (id) {
      const out = basePay.apply(this, arguments), s = typeof ofSale === 'function' ? ofSale(id) : null, sel = document.getElementById('of-pay-method');
      if (sel && so2IsFin(s) && ![...sel.options].some((o) => o.value === 'Finance company')) {
        sel.insertAdjacentHTML('beforeend', '<option>Finance company</option>');
        if (ofTotals(s).paid > 0) sel.value = 'Finance company'; /* the down payment is in: the next payment is the finance company's */
      }
      return out;
    };
  }
  /* Delivered and still owed: a financed order is collected from its finance company. Hooks ssmOwed(). */
  if (typeof ssmOwed === 'function') {
    const baseOwed = ssmOwed;
    ssmOwed = function () {
      return baseOwed.apply(this, arguments).map((r) => { const s = typeof ofSale === 'function' ? ofSale(r.id) : null; return s && so2IsFin(s) ? { ...r, from: so2FinName(s) } : r; });
    };
  }
  /* Reports: the finance company by name, and the serial number of a new build once it is at the plant. Hooks v2Rows(). */
  if (typeof v2Rows === 'function') {
    const baseRows = v2Rows;
    v2Rows = function () {
      return baseRows.apply(this, arguments).map((r) => {
        const s = typeof ofSale === 'function' ? ofSale(r.id) : null;
        if (!s) return r;
        const fin = so2IsFin(s), serial = r.serial || so2Serial(s);
        return fin || serial !== r.serial ? { ...r, serial, ...(fin ? { co: so2FinName(s) } : {}) } : r;
      });
    };
  }
  /* The plant list already has a Finance filter (turbo-plant.js). A financed order now answers to it. Hooks prUnits(). */
  if (typeof prUnits === 'function') {
    const baseUnits = prUnits;
    prUnits = function () {
      const list = baseUnits.apply(this, arguments);
      for (const u of list) if (u.src === 'sale' && u.path === 'Cash' && so2IsFin(u.ref)) u.path = 'Finance';
      return list;
    };
  }
}

/* ---------- 2. Serial number and where it came from, on the row and in the table ---------- */
{
  const baseRow = ofRow;
  ofRow = function (s) {
    let html = baseRow.apply(this, arguments);
    if (!html || !s) return html;
    const fin = so2IsFin(s);
    if (fin) html = html.replace(/( · )Cash(?: purchase)?((?: · submitted[^<]*)?<\/p>)/, `$1${SO2_FIN}$2`).replace('Collect from <b>the customer</b>', `Collect from <b>${esc(so2FinName(s))}</b>`);
    const serial = so2Serial(s), more = `${fin ? `<span class="so2-finco">Finance company <b>${esc(so2FinName(s))}</b></span>` : ''}<span class="so2-serial">Serial number <b>${esc(serial) || 'not given yet'}</b></span><span class="so2-from">Came from <b>${esc(so2Src(s))}</b></span>`;
    return html.replace(/(<p class="ssm-facts">[\s\S]*?)(<\/p>)/, (m, a, b) => a + more + b);
  };
  /* The Orders table: two more columns. ss-tables.js draws the table from this list each time. */
  const e = typeof TBL_LISTS === 'object' && TBL_LISTS ? TBL_LISTS['of-orders'] : null;
  if (e && Array.isArray(e.heads) && typeof e.rows === 'function' && !e.heads.includes('Serial number')) {
    const baseRows = e.rows;
    e.heads = [...e.heads, 'Serial number', 'Came from']; /* added at the end, so the columns that were there keep their places */
    e.rows = function () {
      return baseRows.apply(this, arguments).map((r) => {
        if (!Array.isArray(r.cells)) return r;
        const s = typeof ofSale === 'function' ? ofSale(r.cells[0]) : null;
        return { ...r, cells: [...r.cells, s ? so2Serial(s) : '', s ? so2Src(s) : ''] };
      });
    };
  }
  const baseOrders = OPS_SCREENS['of-orders'];
  OPS_SCREENS['of-orders'] = function () {
    const html = baseOrders.apply(this, arguments), id = Object.keys(SO2.web)[0];
    return id && typeof ofSale === 'function' && ofSale(id) ? html.replace('<div id="of-orders">', `<p class="v2-hint so2-webnote">One sample order (${esc(id)}) is marked as coming from the web store so that choice has something to show. There is no web store yet.</p><div id="of-orders">`) : html;
  };
}

/* ---------- 3. Options and prices on the order page ---------- */
/* Every line of the order with how many, the price each and the total. When today's prices add up to the
   order's total the lines come from breakdown(); when prices have moved since the sale, the options were
   priced together and one price covers them (the same rule invoice-totals.js uses). */
function so2Lines(s) {
  const inv = orderInvoice(s), t = ofTotals(s), out = [];
  let rows = [];
  try { rows = breakdown(s.c) || []; } catch (err) { rows = []; }
  const sum = (list) => so2Cents(list.reduce((n, r) => n + (Number(r.amount) || 0), 0)), noFuel = rows.filter((r) => r.name !== 'Fuel surcharge');
  const use = rows.length && Math.abs(sum(rows) - s.total) < 0.01 ? rows : noFuel.length && Math.abs(sum(noFuel) - s.total) < 0.01 ? noFuel : null;
  const key = (text) => String(text).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/).slice(0, 2).join(' ');
  if (use) {
    for (const r of use) {
      const amt = Number(r.amount) || 0;
      if (!amt && out.length) continue;
      const same = out.find((o) => o.name === r.name && o.each === amt);
      if (same) { same.qty++; same.total = so2Cents(same.total + amt); } else out.push({ name: r.name, qty: 1, each: amt, total: amt, minus: amt < 0 });
    }
  } else {
    const off = s.promo?.off > 0 ? s.promo.off : 0;
    out.push({ name: inv.lines?.[0]?.[0] || label(s.c), qty: 1, each: so2Cents(s.total + off), total: so2Cents(s.total + off), together: true });
    if (off) out.push({ name: `Promo code ${s.promo.code}`, qty: 1, each: -off, total: -off, minus: true });
  }
  const priced = new Set(out.map((o) => key(o.name)));
  for (const [d, q, total] of (inv.lines || []).slice(1)) {
    if (total != null || /^(No|None) /.test(d) || priced.has(key(d))) continue;
    const same = out.find((o) => o.free && o.name === d);
    if (same) same.qty += Number(q) || 1; else out.push({ name: d, qty: Number(q) || 1, each: null, total: null, free: true });
  }
  for (const k of s.money.discounts) out.push({ name: `Discount · ${k.purpose || 'no purpose'}`, qty: 1, each: -k.amount, total: -k.amount, minus: true, soft: !k.ok });
  for (const k of s.money.fees) out.push({ name: k.name, qty: 1, each: Number(k.amount) || 0, total: Number(k.amount) || 0 });
  return { lines: out, total: t.total, together: !use };
}
function so2LinesPanel(s) {
  const { lines, total, together } = so2Lines(s), usd = (n) => (n < 0 ? '−' + money(-n) : money(n));
  return `<section class="panel" id="so2-lines"><div class="panelhead"><h2>Options and prices</h2><span class="od-tag">${lines.length} ${lines.length === 1 ? 'line' : 'lines'}</span></div>
    <table class="so2-lines"><thead><tr><th>Item</th><th>How many</th><th>Price each</th><th>Total</th></tr></thead><tbody>
      ${lines.map((r) => `<tr class="${r.minus ? 'minus' : ''}${r.free ? ' free' : ''}"><td>${esc(r.name)}${r.soft ? ' <em class="of-soft">not approved yet</em>' : ''}</td><td>${r.qty}</td><td>${r.each == null ? 'Included' : usd(r.each)}</td><td>${r.total == null ? 'Included' : usd(r.total)}</td></tr>`).join('')}
    </tbody><tfoot><tr><td colspan="3">Order total, before tax</td><td id="so2-lines-total">${money(total)}</td></tr></tfoot></table>
    <p class="source">${together ? 'Prices have changed since this sale, so the options on this order were priced together and one price covers them. ' : ''}“Included” means no extra charge. A line with a minus sign takes money off.</p></section>`;
}

/* ---------- 4. A 3D view in the Pictures card ----------
   The tile has its own class names: it is not one of the sample pictures, so it has no Turn, Delete or arrows. */
function so2Tile3d(s) {
  return `<figure class="so2-3d" data-kind="3D"><button type="button" class="so2-3dframe" id="so2-3d-open" aria-label="Open the 3D view of this building" onclick="so2Pic3d('${s.id}')">
      <svg viewBox="0 0 240 180" role="img" aria-label="3D view"><rect width="240" height="180" fill="#12283b"/><g fill="none" stroke="#f5a81c" stroke-width="5" stroke-linejoin="round"><path d="M120 34 190 66v62l-70 32-70-32V66z"/><path d="M50 66l70 32 70-32M120 98v62"/></g><text x="120" y="24" text-anchor="middle" class="so2-3dmark">3D view</text></svg></button>
    <figcaption><span class="so2-3dcap">Press to turn it around</span></figcaption></figure>`;
}
/* Opens the app's own 3D view of this order's building. Hooks modelMarkup() (plan3d.js draws it from the floor plan). */
function so2Pic3d(id) {
  const s = ofSale(id);
  if (!s) return;
  modal('3D view', `<div class="so2-3dbox" id="so2-3dbox">${modelMarkup(s.c)}</div>
    <div class="actions">${button('Close', 'closeModal()')}</div>`);
  if (typeof p3Paint === 'function') p3Paint(true);
}

/* ---------- 5. Call, email and map on the Customer card ---------- */
function so2Contact(s) {
  const c = typeof ssoCust === 'function' ? ssoCust(s) : { ...orderInvoice(s).shipTo, bill: { same: true } };
  const map = (street, city) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([street, city].filter(Boolean).join(', '));
  const tel = String(c.phone || '').replace(/[^\d+]/g, ''), bits = [
    tel ? `<a class="chipbtn" id="so2-call" href="tel:${esc(tel)}">${icon('user', 16)} Call</a>` : '',
    c.email ? `<a class="chipbtn" id="so2-mail" href="mailto:${esc(c.email)}">${icon('receipt', 16)} Email</a>` : '',
    c.street || c.city ? `<a class="chipbtn" id="so2-map" target="_blank" rel="noopener" href="${esc(map(c.street, c.city))}">${icon('lot', 16)} Delivery address on a map</a>` : '',
    c.bill && !c.bill.same && (c.bill.street || c.bill.city) ? `<a class="chipbtn" id="so2-map-bill" target="_blank" rel="noopener" href="${esc(map(c.bill.street, c.bill.city))}">${icon('lot', 16)} Billing address on a map</a>` : '',
  ].filter(Boolean);
  return bits.length ? `<div class="od-contact so2-contact" id="so2-contact">${bits.join('')}</div>` : '';
}

/* ---------- 6. More facts on each "Delivered and still owed" row ---------- */
function so2OwedMore(id) {
  const s = typeof ofSale === 'function' ? ofSale(id) : null, x = typeof SSM === 'object' ? SSM.sample.find((r) => r.id === id) : null;
  if (s) return { serial: so2Serial(s), model: typeof rptModel === 'function' ? rptModel(s.c) : label(s.c).replace(s.c.size, '').trim(), size: s.c.size, rush: typeof ssmRush === 'function' && ssmRush(s), labels: typeof v2Chips === 'function' ? v2Chips(v2LabelIds(id)) : '' };
  if (!x) return null;
  const size = (String(x.building).match(/^\d+\s*x\s*\d+/i) || [''])[0];
  return { serial: SO2.serial[id] || '', model: typeof rptModel === 'function' ? rptModel(null, x.building) : String(x.building).replace(size, '').trim(), size, rush: !!SO2.rush[id], labels: '' };
}
function so2OwedRows(html) {
  return html.replace(/<article class="ops-row ssm-orow">[\s\S]*?<\/article>/g, (row) => {
    const id = (row.match(/<span class="serial">([^<]*)<\/span>/) || [])[1], x = id ? so2OwedMore(id) : null;
    if (!x) return row;
    const facts = `<p class="ssm-facts so2-owedmore"><span>Serial number <b>${esc(x.serial) || 'not given yet'}</b></span><span>Model <b>${esc(x.model)}</b></span><span>Size <b>${esc(x.size)}</b></span></p>${x.labels ? `<div class="ops-flags so2-owedlabels">${x.labels}</div>` : ''}`;
    return row.replace('</span>', `</span>${x.rush ? '<span class="pill amber so2-owedrush">Rush</span>' : ''}`).replace('</p></div>', `</p>${facts}</div>`);
  });
}

/* ---------- Wiring: the Office order page and the Payments page ---------- */
{
  const baseOrder = OPS_SCREENS['of-order'];
  OPS_SCREENS['of-order'] = function () {
    let html = baseOrder.apply(this, arguments);
    const s = typeof ofSale === 'function' ? ofSale(OF.id) : null;
    if (!s || !ofStage(s) || !html.includes('<div class="od-grid">')) return html;
    /* 3. options and prices, under the Building card */
    const panel = so2LinesPanel(s);
    html = so2Before(html, '<section class="panel to-intake">', panel) || so2Before(html, '<section class="panel" id="sso-pics">', panel) || so2Before(html, '<section class="panel"><h2>History</h2>', panel) || html;
    /* 4. the 3D tile leads the Pictures card */
    html = html.replace('<div class="sso-pics">', '<div class="sso-pics">' + so2Tile3d(s));
    /* 5. call, email, map: under the facts on the Customer card */
    const contact = so2Contact(s), at = html.indexOf('id="sso-cust"'), note = at < 0 ? -1 : html.indexOf('<p class="source">', at);
    if (contact && note >= 0) html = html.slice(0, note) + contact + html.slice(note);
    /* 2. a web store order says so where the order page tells how it came in */
    if (SO2.web[s.id]) html = html.replace(/(<span>Came in as<\/span><strong>)[^<]*(<\/strong>)/, `$1${esc(TO_SOURCE.web_store)}$2`);
    /* 1. a financed order says Finance, names the company and says who pays the balance */
    if (so2IsFin(s)) {
      const name = esc(so2FinName(s));
      html = html.replace(/( · )Cash purchase(<\/p>)/, `$1${SO2_FIN}$2`)
        .replace(/(<h2>Money<\/h2><span class="pill blue">)Cash purchase(<\/span>)/, `$1${SO2_FIN} · ${name}$2`)
        .replace(/(<span>How it is paid<\/span><strong>)[^<]*(<\/strong>)/, `$1${SO2_FIN}$2`)
        .replace(/(<span>Sale path<\/span><strong>)[^<]*(<\/strong>)/, `$1${SO2_FIN}$2`)
        .replace(/<div class="od-kv total"><span>Balance<\/span>/, `<div class="od-kv" id="so2-fin-co-row"><span>Finance company</span><strong>${name}</strong></div><div class="od-kv total"><span>Balance · the finance company pays</span>`)
        .replace('The papers this cash order needs', 'The papers this financed order needs')
        .replace('Cash sales are paid in full before delivery.', `A financed sale: ${name} pays the balance before delivery.`)
        .replace('Cash sales: the driver may take the final payment at delivery.', `A financed sale: ${name} pays the balance. The driver may take a final payment at delivery.`);
    }
    return html;
  };
  const basePay = OPS_SCREENS['of-pay'];
  OPS_SCREENS['of-pay'] = function () {
    const html = so2OwedRows(basePay.apply(this, arguments));
    return html.replace('Three made-up sample orders (SMP-D01 to SMP-D03) are here so the list has something to show.', 'Three made-up sample orders (SMP-D01 to SMP-D03) are here so the list has something to show. Their serial numbers are made up, and one carries the Rush mark.');
  };
}
if (typeof taNotesFor === 'function') {
  taNotesFor('of-order', [], [
    '“Options and prices”: every option with how many, the price each and the total, and discounts as minus lines (ss-order2.js reads breakdown(), orderInvoice() and ofTotals()). Turbo Assist’s own lines are the sales order line items.',
    'A 3D view in the Pictures card (the app’s own modelMarkup()), and Call, Email and map buttons on the Customer card.',
    'Finance as a way to buy: the order names its finance company and the balance is the finance company’s to pay. Turbo Assist has no finance choice on a sale yet.',
  ]);
  taNotesFor('of-orders', [], ['The serial number and where the order came from on each row, and as two columns of the table. “From the web store” is a new source; there is no web store yet.']);
  taNotesFor('of-pay', [], ['Serial number, model, size, labels and the Rush mark on each “Delivered and still owed” row (ss-order2.js, after ss-money.js).']);
}
render();
