/* V2: new things ShedSuite has that this app did not. Loaded last. It adds a "V2" button to the home
   page, a V2 page with one card per item, and the first four screens: customer emails, sales tax
   report, sales report and dealer commission report. Nothing here sends email or files tax.
   Every item is a feature the product still has to accept. */
const V2 = {
  mail: { on: { made: true, approved: true, scheduled: true, delivered: true }, replyTo: 'office@example.com', off: {}, log: [], seen: {} },
  tax: { month: '', noUsed: false, rates: { SC: 7, GA: 7, NC: 6.75 }, rule: {}, used: { 'GRV-0020': true } },
  rep: { status: '', lot: '', pay: '', by: 'ordered', from: '', to: '' },
  comm: { month: '', rate: 10 },
  csv: ''
};
const V2_ITEMS = [
  ['of-v2-email', 'Customer emails', 'See the four emails a customer gets and turn each one on or off.'],
  ['of-v2-tax', 'Sales tax report', 'Tax collected in each state for a month, ready to hand to the bookkeeper.'],
  ['of-v2-sales', 'Sales report', 'Every order with its dates, type and totals, with filters and an export.'],
  ['of-v2-comm', 'Dealer commission report', 'What each lot sold in a month and the commission it earned.'],
  [null, 'Promo codes', 'A code the customer gives for money off.'],
  [null, 'Labels on orders', 'Colored tags to sort and find orders.'],
  [null, 'Monthly sales report per dealer', 'One page per dealer each month.'],
  [null, 'Repair request form for the website', 'Customers ask for a repair from the website.'],
  [null, 'Extra sign-in safety', 'A second step when signing in. This belongs to Jordan’s system.']
];
const V2_MAIL = {
  made: ['Order made', 'We got your order', (o) => `Thank you for your order. We have order ${o.id} for your ${o.what}. Our office will look it over and let you know when it is approved.`],
  approved: ['Order approved', 'Your order is approved', (o) => `Good news. Order ${o.id} is approved. We will email you again when your delivery day is set.`],
  scheduled: ['Delivery scheduled', 'Your delivery day is set', (o) => `Your ${o.what} is set to be delivered on ${o.day}. Please make sure the spot is clear and the driver can reach it.`],
  delivered: ['Delivered', 'Your building is delivered', (o) => `Your ${o.what} was delivered. Thank you for buying from Bennett Buildings. Reply to this email if anything is not right.`]
};
const V2_STATE = { SC: 'South Carolina', GA: 'Georgia', NC: 'North Carolina' };

const v2Tag = '<span class="v2-tag">V2</span>';
const v2Back = () => `<p class="v2-back"><button type="button" class="v2-link" onclick="go('of-v2')">← Back to V2</button></p>`;
const v2Head = (title, lede) => v2Back() + head('V2 · New', `${title} ${v2Tag}`, lede);
const v2Day = (d) => (d ? d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }) : '');
const v2Ym = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` : '');
const v2MonthName = (ym) => new Date(ym + '-15T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const v2Cents = (n) => Math.round(n * 100) / 100;
const v2Money = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* One plain row per order, read from the same sample orders the Office screens use. */
function v2Rows() {
  return S.sales.filter((s) => OF_STAGE[s.status]).map((s) => {
    const t = ofTotals(s), lot = saleLot(s), o = s.office || {}, i = s.customerInfo || {};
    const ship = i.deliveryState || i.billingState || lot.state, taxState = V2.tax.rule[ship] || ship;
    /* The percent the office typed on the order wins. If there is none, the sample rate for the state is used. */
    const sub = v2Cents(t.total), rate = o.taxExempt ? 0 : o.taxPct ?? V2.tax.rates[taxState] ?? 0, tax = v2Cents(sub * rate / 100);
    const pay = (s.money?.payments || []).find((p) => p.method)?.method || (t.rto ? 'Rent-to-own' : 'Not paid yet');
    return { id: s.id, customer: s.customer, stage: ofStage(s), type: s.type || '', path: s.path === 'lot' ? 'Off the lot' : 'Custom build', pay, lotId: lot.id, lot: lot.town, ship, taxState, rate,
      ordered: s.submittedAt ? new Date(s.submittedAt) : null, approved: o.approved ? new Date(o.approved.at) : null, delivered: s.deliveredAt ? new Date(s.deliveredAt) : null, cancelled: o.cancel ? new Date(o.cancel.at) : null,
      sub, tax, total: v2Cents(sub + tax), paid: v2Cents(t.paid), used: !!V2.tax.used[s.id] };
  });
}
function v2Months() {
  const set = new Set(v2Rows().map((r) => v2Ym(r.ordered)).filter(Boolean));
  set.add(v2Ym(new Date()));
  return [...set].sort().reverse();
}
const v2MonthPick = (key) => `<label class="field v2-pick">Month<select id="v2-month" onchange="V2.${key}.month=this.value;render()">${v2Months().map((m) => `<option value="${m}" ${m === V2[key].month ? 'selected' : ''}>${v2MonthName(m)}</option>`).join('')}</select></label>`;
const v2Table = (heads, rows, foot) => `<div class="v2-scroll"><table class="v2-table"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${heads.length}">Nothing here for these choices.</td></tr>`}</tbody>${foot ? `<tfoot><tr>${foot.map((c) => `<td>${c}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;

/* Export: a spreadsheet file (CSV). If the browser will not save a file, the same text is copied instead. */
function v2Export(name, heads, rows) {
  const cell = (c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c));
  V2.csv = [heads, ...rows].map((r) => r.map(cell).join(',')).join('\n');
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([V2.csv], { type: 'text/csv' }));
    a.download = name + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast(`Saved ${name}.csv. Open it in Excel or Google Sheets.`);
  } catch (e) {
    navigator.clipboard?.writeText(V2.csv).then(() => toast('Copied. Paste it into a spreadsheet.'), () => toast('Could not save or copy the report.'));
  }
}

/* ---------- V2 page ---------- */
function v2Hub() {
  return `<p class="v2-back"><button type="button" class="v2-link" onclick="go('home')">← Back to home</button></p>
    ${head('V2', `V2: new things ${v2Tag}`, 'These are new things ShedSuite has that this app did not have. The ones marked New are ready to try. The rest are coming next.')}
    <div class="v2-cards">${V2_ITEMS.map(([page, name, line]) => page
      ? `<button type="button" class="v2-card" onclick="go('${page}')"><span class="pill v2-green">New</span><strong>${name}</strong><span>${line}</span></button>`
      : `<div class="v2-card v2-soon" aria-disabled="true"><span class="pill ghost">Coming next</span><strong>${name}</strong><span>${line}</span></div>`).join('')}</div>
    ${opsNotes([], ['Every item on this page is a feature the product still has to accept. They come from the list of things ShedSuite has that this app was missing.', 'The home page button is added by v2.js, which wraps render().'])}`;
}

/* ---------- Customer emails ---------- */
function v2MailText(kind, s) {
  const o = { id: s.id, what: typeof label === 'function' && s.c ? label(s.c) : 'building', day: s.deliverOn && typeof lgDay === 'function' ? lgDay(s.deliverOn) : 'the day we told you' };
  return { subject: `${V2_MAIL[kind][1]} (${s.id})`, body: `Hello ${String(s.customer).split(' ')[0]},\n\n${V2_MAIL[kind][2](o)}\n\nBennett Buildings` };
}
const v2MailTo = (s) => s.customerInfo?.email || s.invoice?.shipTo?.email || '';
const v2Moments = (s) => ({ made: !!OF_STAGE[s.status], approved: !!s.office?.approved, scheduled: !!s.deliverOn, delivered: s.status === 'Delivered' });
/* Called before (quiet) and after each wrapped step. A moment that was not there before goes in the log. */
function v2Scan(quiet) {
  const m = V2.mail;
  for (const s of S.sales) {
    const now = v2Moments(s), was = m.seen[s.id] || {};
    if (!quiet) for (const k of Object.keys(V2_MAIL)) {
      if (!now[k] || was[k]) continue;
      const to = v2MailTo(s), why = !m.on[k] ? 'This email is switched off' : m.off[s.id] ? 'Emails are off for this customer' : !to ? 'No email address on file' : '';
      m.log.unshift({ at: Date.now(), id: s.id, customer: s.customer, to, kind: k, subject: v2MailText(k, s).subject, why });
    }
    m.seen[s.id] = now;
  }
}
function v2MailFor(id, on) {
  if (on) delete V2.mail.off[id]; else V2.mail.off[id] = true;
  render();
  toast(on ? 'Emails are on for this customer.' : 'Emails are off for this customer.');
}
function v2Email() {
  const m = V2.mail, s = S.sales.find((x) => x.id === 'AA-20411') || S.sales[0];
  return `${v2Head('Customer emails', 'The four emails a customer gets as their order moves along.')}
    <p class="notice v2-note">This preview does not send real email. It shows what would be sent.</p>
    <section class="card v2-set"><label class="field">Customers reply to this address<input id="v2-reply" type="email" value="${esc(m.replyTo)}" onchange="V2.mail.replyTo=this.value.trim();render()"></label></section>
    <div class="v2-mails">${Object.keys(V2_MAIL).map((k) => {
      const t = s ? v2MailText(k, s) : { subject: '', body: '' };
      return `<section class="card v2-mail ${m.on[k] ? '' : 'off'}" data-kind="${k}">
        <label class="v2-switch"><input type="checkbox" ${m.on[k] ? 'checked' : ''} onchange="V2.mail.on.${k}=this.checked;render()"> <b>${V2_MAIL[k][0]}</b> <span>${m.on[k] ? 'On for the whole company' : 'Off for the whole company'}</span></label>
        <div class="v2-letter"><small>From: Bennett Buildings · Reply to: ${esc(m.replyTo)}</small><small>To: ${esc(s ? `${s.customer} <${v2MailTo(s) || 'no email on file'}>` : '')}</small><strong>${esc(t.subject)}</strong><p>${esc(t.body).replace(/\n/g, '<br>')}</p></div></section>`;
    }).join('')}</div>
    <section class="card"><h2>Sent emails</h2><p class="v2-hint">This list fills as a sale is submitted, approved, given a delivery day and delivered. To turn emails off for one customer, open their order in Office.</p>
      ${v2Table(['When', 'Order', 'Customer', 'Email', 'Result'], m.log.map((e) => [new Date(e.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), esc(e.id), esc(e.customer), esc(V2_MAIL[e.kind][0]), e.why ? `<span class="pill amber">Not sent</span> ${esc(e.why)}` : `<span class="pill v2-green">Would be sent</span> to ${esc(e.to)}`]))}</section>
    ${opsNotes([['The four moments', 'Turbo Assist has the wording for these in ops_customer_tell, but nothing is sent.']],
      ['A feature the product still has to accept: sending these emails, the company switches, the switch per customer and the reply address.', 'The log is filled by v2.js wrapping submitSale(), ofApprove(), lgSchedule(), sfSign() and lgDropDone().', 'The switch on an order is drawn by v2.js after render() on the Office order screen.'])}`;
}

/* ---------- Sales tax report ---------- */
function v2TaxData() {
  const t = V2.tax, rows = v2Rows().filter((r) => r.stage !== 'cancelled' && v2Ym(r.ordered) === t.month && !(t.noUsed && r.used));
  const by = {};
  for (const r of rows) {
    const b = (by[r.taxState] ||= { state: r.taxState, rate: V2.tax.rates[r.taxState] ?? 0, count: 0, paid: 0, taxable: 0, tax: 0 });
    b.count++; b.paid = v2Cents(b.paid + r.paid); b.taxable = v2Cents(b.taxable + r.sub); b.tax = v2Cents(b.tax + r.tax);
  }
  return Object.values(by).sort((a, b) => a.state.localeCompare(b.state));
}
function v2TaxExport() {
  v2Export(`sales-tax-${V2.tax.month}`, ['State', 'Orders', 'Sample rate %', 'Money collected', 'Taxable amount', 'Tax collected'], v2TaxData().map((b) => [b.state, b.count, b.rate, b.paid.toFixed(2), b.taxable.toFixed(2), b.tax.toFixed(2)]));
}
function v2Tax() {
  const t = V2.tax, data = v2TaxData(), sum = (k) => v2Cents(data.reduce((n, b) => n + b[k], 0)), states = Object.keys(t.rates);
  return `${v2Head('Sales tax report', 'Tax collected in each state for one month.')}
    <p class="notice v2-note">Sample tax rates. Real rates come from the tax service.</p>
    <section class="card v2-bar">${v2MonthPick('tax')}
      <label class="v2-switch"><input id="v2-noused" type="checkbox" ${t.noUsed ? 'checked' : ''} onchange="V2.tax.noUsed=this.checked;render()"> Leave out used buildings</label>
      ${button('Export', 'v2TaxExport()', 'secondary')}</section>
    <section class="card"><h2>${v2MonthName(t.month)}</h2>
      ${v2Table(['State', 'Orders', 'Sample rate', 'Money collected', 'Taxable amount', 'Tax collected'], data.map((b) => [`${V2_STATE[b.state] || b.state}`, b.count, b.rate + '%', v2Money(b.paid), v2Money(b.taxable), v2Money(b.tax)]), data.length ? ['Total', data.reduce((n, b) => n + b.count, 0), '', v2Money(sum('paid')), v2Money(sum('taxable')), v2Money(sum('tax'))] : null)}
      <p class="v2-hint">If the office typed a tax percent on an order, or marked it tax exempt, that is used for that order. Cancelled orders are left out. One sample order (GRV-0020) is marked as a used building so the switch has something to show.</p></section>
    <section class="card"><h2>Delivered to another state</h2><p class="v2-hint">When a building goes to a home in one state, pick which state’s tax applies.</p>
      <div class="v2-rules">${states.map((st) => `<label class="field">Delivered to ${V2_STATE[st]}<select data-rule="${st}" onchange="V2.tax.rule.${st}=this.value;render()">${states.map((x) => `<option value="${x}" ${(t.rule[st] || st) === x ? 'selected' : ''}>Use ${V2_STATE[x]} tax (${t.rates[x]}%)</option>`).join('')}</select></label>`).join('')}</div></section>
    ${opsNotes([], ['A feature the product still has to accept: this report, the used-building switch and the other-state rules. Turbo Assist has no record of it.', 'The numbers come from ofTotals() on the sample orders, and from the tax percent or tax exempt mark the office sets on an order (toSetTax, office.taxExempt). The rates (SC 7%, GA 7%, NC 6.75%) are made up for the preview.'])}`;
}

/* ---------- Sales report ---------- */
function v2SalesData() {
  const f = V2.rep, from = f.from ? new Date(f.from + 'T00:00:00') : null, to = f.to ? new Date(f.to + 'T23:59:59') : null;
  return v2Rows().filter((r) => (!f.status || r.stage === f.status) && (!f.lot || r.lotId === f.lot) && (!f.pay || r.pay === f.pay)
    && (!from && !to || (r[f.by] && (!from || r[f.by] >= from) && (!to || r[f.by] <= to))));
}
function v2SalesExport() {
  v2Export('sales-report', ['Order', 'Customer', 'Status', 'Ordered', 'Approved', 'Delivered', 'Cancelled', 'Type', 'Payment way', 'Lot', 'Before tax', 'With sample tax'],
    v2SalesData().map((r) => [r.id, r.customer, OF_STAGE_NAME[r.stage], v2Day(r.ordered), v2Day(r.approved), v2Day(r.delivered), v2Day(r.cancelled), `${r.type} · ${r.path}`, r.pay, r.lot, r.sub.toFixed(2), r.total.toFixed(2)]));
}
function v2Sales() {
  const f = V2.rep, all = v2Rows(), data = v2SalesData(), tot = data.map((r) => r.total), sum = (k) => v2Cents(data.reduce((n, r) => n + r[k], 0));
  const pick = (key, name, opts) => `<label class="field">${name}<select id="v2-f-${key}" onchange="V2.rep.${key}=this.value;render()">${opts.map(([v, n]) => `<option value="${esc(v)}" ${f[key] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const uniq = (k, n) => [...new Map(all.map((r) => [r[k], r[n]])).entries()].sort((a, b) => String(a[1]).localeCompare(b[1]));
  const stat = (n, v) => `<div><small>${n}</small><b>${v}</b></div>`;
  return `${v2Head('Sales report', 'Every order with its dates, type and totals.')}
    <section class="card v2-bar v2-filters">
      ${pick('status', 'Status', [['', 'All'], ...Object.entries(OF_STAGE_NAME)])}
      ${pick('lot', 'Lot', [['', 'All lots'], ...uniq('lotId', 'lot')])}
      ${pick('pay', 'Payment way', [['', 'All'], ...uniq('pay', 'pay')])}
      ${pick('by', 'Dates look at', [['ordered', 'Day ordered'], ['approved', 'Day approved'], ['delivered', 'Day delivered'], ['cancelled', 'Day cancelled']])}
      <label class="field">From<input id="v2-f-from" type="date" value="${f.from}" onchange="V2.rep.from=this.value;render()"></label>
      <label class="field">To<input id="v2-f-to" type="date" value="${f.to}" onchange="V2.rep.to=this.value;render()"></label>
      ${button('Export', 'v2SalesExport()', 'secondary')}</section>
    <section class="v2-stats" id="v2-stats">${stat('Orders', data.length)}${stat('Before tax', v2Money(sum('sub')))}${stat('With tax', v2Money(sum('total')))}
      ${stat('Smallest sale', data.length ? v2Money(Math.min(...tot)) : '-')}${stat('Average sale', data.length ? v2Money(sum('total') / data.length) : '-')}${stat('Largest sale', data.length ? v2Money(Math.max(...tot)) : '-')}</section>
    <section class="card">${v2Table(['Order', 'Customer', 'Status', 'Ordered', 'Approved', 'Delivered', 'Cancelled', 'Type', 'Payment way', 'Lot', 'Before tax', 'With tax'],
      data.map((r) => [esc(r.id), esc(r.customer), OF_STAGE_NAME[r.stage], v2Day(r.ordered), v2Day(r.approved), v2Day(r.delivered), v2Day(r.cancelled), `${esc(r.type)}<br><small>${r.path}</small>`, esc(r.pay), esc(r.lot), v2Money(r.sub), v2Money(r.total)]))}
      <p class="v2-hint">“With tax” uses the sample tax rates from the sales tax report.</p></section>
    ${opsNotes([], ['A feature the product still has to accept: this report, its filters and its export. Turbo Assist has no record of it.', 'Rows come from S.sales through ofTotals(), ofStage() and saleLot().'])}`;
}

/* ---------- Dealer commission report ---------- */
function v2CommData() {
  const by = {};
  for (const r of v2Rows().filter((x) => x.stage !== 'cancelled' && v2Ym(x.ordered) === V2.comm.month)) {
    const b = (by[r.lotId] ||= { lotId: r.lotId, lot: r.lot, count: 0, total: 0, orders: [] });
    b.count++; b.total = v2Cents(b.total + r.sub); b.orders.push(r);
  }
  return Object.values(by).sort((a, b) => a.lot.localeCompare(b.lot)).map((b) => ({ ...b, pay: v2Cents(b.total * V2.comm.rate / 100) }));
}
function v2CommRate(v) {
  const n = Number(v);
  if (!(n >= 0 && n <= 100)) return toast('Type a rate from 0 to 100.'), render();
  V2.comm.rate = n;
  render();
}
/* Printable sheet: one page per dealer. Pass a lot to print just that one. */
function v2Print(lotId) {
  const data = v2CommData().filter((b) => !lotId || b.lotId === lotId);
  if (!data.length) return toast('Nothing to print for this month.');
  let sheet = document.getElementById('v2-sheet');
  if (!sheet) document.body.appendChild(sheet = Object.assign(document.createElement('div'), { id: 'v2-sheet' }));
  sheet.innerHTML = data.map((b) => `<div class="v2-page"><h1>Commission sheet</h1><p><b>Bennett Buildings of ${esc(b.lot)}</b> · ${v2MonthName(V2.comm.month)}</p>
    ${v2Table(['Order', 'Customer', 'Ordered', 'Sale before tax'], b.orders.map((r) => [esc(r.id), esc(r.customer), v2Day(r.ordered), v2Money(r.sub)]), ['Total', b.count + ' sales', '', v2Money(b.total)])}
    <p class="v2-due">Commission at ${V2.comm.rate}%: <b>${v2Money(b.pay)}</b></p><p><small>Sample rate. Not accepted yet. Made from sample orders.</small></p></div>`).join('');
  document.body.classList.add('v2-printing');
  addEventListener('afterprint', () => document.body.classList.remove('v2-printing'), { once: true });
  window.print();
}
function v2Comm() {
  const data = v2CommData(), sum = (k) => v2Cents(data.reduce((n, b) => n + b[k], 0));
  return `${v2Head('Dealer commission report', 'What each lot sold in one month and the commission it earned.')}
    <section class="card v2-bar">${v2MonthPick('comm')}
      <label class="field v2-pick">Commission rate (%) <span class="pill amber">Sample · to accept</span><input id="v2-rate" type="number" min="0" max="100" step="0.5" value="${V2.comm.rate}" onchange="v2CommRate(this.value)"></label>
      ${button('Print all', 'v2Print()', 'secondary')}</section>
    <section class="card"><h2>${v2MonthName(V2.comm.month)}</h2>
      ${v2Table(['Lot (dealer)', 'Sales', 'Sales total', `Commission at ${V2.comm.rate}%`, ''], data.map((b) => [esc(b.lot), b.count, v2Money(b.total), v2Money(b.pay), `<button type="button" class="secondary small" onclick="v2Print('${b.lotId}')">Print sheet</button>`]), data.length ? ['Total', data.reduce((n, b) => n + b.count, 0), v2Money(sum('total')), v2Money(sum('pay')), ''] : null)}
      <p class="v2-hint">Sales total is before tax. Cancelled orders are left out.</p></section>
    ${opsNotes([], ['A feature the product still has to accept: this report, the commission rate and the printed sheets. Turbo Assist has no record of it.', 'The 10% rate is a sample. The real rate has to be set by the company.'])}`;
}

/* ---------- Wiring ---------- */
Object.assign(OPS_SCREENS, { 'of-v2': v2Hub, 'of-v2-email': v2Email, 'of-v2-tax': v2Tax, 'of-v2-sales': v2Sales, 'of-v2-comm': v2Comm });
V2.tax.month = V2.comm.month = v2Ym(new Date());
{
  const baseDetail = opsDetail;
  opsDetail = function (page) {
    if (page === 'of-v2') return ['home', 'Home', 'V2'];
    const item = V2_ITEMS.find((x) => x[0] === page);
    return item ? ['of-v2', 'V2', item[1]] : baseDetail(page);
  };
  /* The V2 page opens from the sales home, so it sits with Sales for access. The four screens sit with Office. */
  const baseSection = adSection;
  adSection = function (page = S.page) {
    return page === 'of-v2' ? 'sales' : baseSection(page);
  };
  for (const name of ['submitSale', 'ofApprove', 'lgSchedule', 'sfSign', 'lgDropDone']) {
    if (typeof window[name] !== 'function') continue;
    const base = window[name];
    window[name] = function () {
      v2Scan(true);
      const out = base.apply(this, arguments);
      v2Scan();
      return out;
    };
  }
  const baseRender = render;
  render = function () {
    const out = baseRender.apply(this, arguments);
    if (S.page === 'home') {
      const row = document.querySelector('.home-actions');
      if (row && !row.querySelector('.v2-home')) row.insertAdjacentHTML('beforeend', `<button type="button" class="ghostbtn big v2-home" onclick="go('of-v2')">${v2Tag} New things to try</button>`);
    }
    if (S.page === 'of-order' && typeof OF === 'object' && OF.id && !document.getElementById('v2-order-mail')) {
      const on = !V2.mail.off[OF.id];
      document.getElementById('app')?.insertAdjacentHTML('beforeend', `<section class="card v2-order" id="v2-order-mail"><h2>Emails to this customer ${v2Tag}</h2>
        <label class="v2-switch"><input type="checkbox" ${on ? 'checked' : ''} onchange="v2MailFor('${OF.id}',this.checked)"> ${on ? 'On. This customer gets the order emails.' : 'Off. This customer gets no order emails.'}</label>
        <p class="v2-hint">This preview does not send real email. <button type="button" class="v2-link" onclick="go('of-v2-email')">See the emails</button></p></section>`);
    }
    return out;
  };
}
render();
