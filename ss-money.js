/* Office money at a glance (things ShedSuite shows that this app did not). Loaded late; it wraps what is there.
   1. A dollar strip above the Office to-do list: wraps officeHome() and officeList().
   2. More facts on every order row (date ordered, total, down payment, balance, how paid, rush mark): wraps ofRow().
   3. Delivered orders that still owe money, split by rent-to-own, finance and cash: wraps officePay().
      (office.js was also changed so the "balances due" tile no longer leaves delivered orders out.)
   4. A Payments report on Office, Reports: added to V2_REPORTS, drawn with v2Table() and saved with v2Export().
   Every item here is a feature the product still has to accept. Turbo Assist has no payment record yet. */
const SSM = {
  pay: { who: '', co: '', way: '', from: '', to: '' },
  /* One sample order carries the rush mark so the mark has something to show. */
  rush: { 'LUG-0320': true },
  /* Made-up delivered orders, kept apart from the real order list. They only feed the delivered strip and the Payments report. */
  sample: [
    { id: 'SMP-D01', customer: 'Jamie Poole', kind: 'rto', lotId: 'lexington', building: '10x16 Utility', agent: 'Riley Hart', co: 'JMAG LLC', total: 6240, days: 9, pays: [[412.5, 'Card at the lot', 30]] },
    { id: 'SMP-D02', customer: 'Lee Sandoval', kind: 'finance', lotId: 'florence', building: '12x24 Lofted', agent: 'Jo Whitaker', co: 'Sample Finance Co', total: 9480, days: 6, pays: [[948, 'Check', 24], [2000, 'Bank transfer', 12]] },
    { id: 'SMP-D03', customer: 'Chris Novak', kind: 'cash', lotId: 'statesboro', building: '8x12 Utility', agent: 'Sam Carter', co: '', total: 3980, days: 3, pays: [[398, 'Cash', 19], [1500, 'Driver · cashier’s check', 3]] },
  ],
};
const SSM_KIND = { rto: 'Rent-to-own', finance: 'Finance', cash: 'Cash' };
const SSM_COLOR = { cash: '#257de0', rto: '#f47230', finance: '#00b894' };
const ssmAgo = (days) => Date.now() - days * 864e5;
const ssmDay = (t) => new Date(t).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
const ssmLotOk = (lotId) => typeof OF !== 'object' || OF.lot === 'All' || OF.lot === lotId;
const ssmRush = (s) => !!(s.c?.rush || SSM.rush[s.id]);
const ssmKind = (s) => (ofRto(s) ? 'rto' : /financ/i.test(s.type || '') ? 'finance' : 'cash');

/* ---------- 1. The dollar strip above the to-do list ---------- */
function ssmStrip() {
  const open = ofAll().filter(ofMatches).filter((s) => ['review', 'hold', 'approved'].includes(ofStage(s)));
  const part = (list) => [list.length, list.reduce((n, s) => n + ofTotals(s).total, 0)];
  const [bn, bd] = part(open.filter((s) => s.path !== 'lot')), [ln, ld] = part(open.filter((s) => s.path === 'lot'));
  const cell = (name, n, d, cls = '') => `<div class="ssm-cell ${cls}"><small>${name}</small><b>${money(d)}</b><span>${n} ${n === 1 ? 'order' : 'orders'}</span></div>`;
  return `<section class="ssm-strip" id="ssm-strip" aria-label="Money on open orders">${cell('New builds', bn, bd)}${cell('Lot sales', ln, ld)}${cell('Total', bn + ln, bd + ld, 'total')}
    <p>Open orders: not delivered and not cancelled. Before tax. Made from sample orders.</p></section>`;
}

/* ---------- 2. More facts on each order row ---------- */
function ssmFacts(s) {
  const t = ofTotals(s), pays = s.money.payments.filter((p) => !p.refunded), i = s.customerInfo || {}, ship = s.invoice?.shipTo || {};
  const ways = [...new Set(pays.map((p) => p.method))].join(', ');
  const bits = [
    s.submittedAt ? `Ordered <b>${ssmDay(Date.parse(s.submittedAt))}</b>` : '',
    `Total <b>${money(t.total)}</b>`,
    `Down payment <b>${pays[0] ? money(pays[0].amount) : 'none yet'}</b>`,
    t.rto ? `RTO company pays <b>${money(Math.max(0, t.total - t.paid))}</b>` : `Balance <b>${t.balance > 0 ? money(t.balance) : 'paid in full'}</b>`,
    `Paid by <b>${esc(ways || 'not paid yet')}</b>`,
    ofStage(s) === 'delivered' ? `Collect from <b>${esc(t.rto ? ofRtoName(s) : t.balance > 0 ? 'the customer' : 'nobody')}</b>` : '',
    i.phone || ship.phone ? esc(i.phone || ship.phone) : '', i.email || ship.email ? esc(i.email || ship.email) : '',
  ].filter(Boolean);
  return `<p class="ssm-facts">${bits.map((b) => `<span>${b}</span>`).join('')}</p>`;
}

/* ---------- 3. Delivered and still owed ---------- */
function ssmOwed() {
  const real = ofAll().filter((s) => ofStage(s) === 'delivered' && ssmLotOk(saleLot(s).id)).map((s) => {
    const t = ofTotals(s), kind = ssmKind(s), owed = kind === 'cash' ? t.balance : Math.max(0, Math.round((t.total - t.paid) * 100) / 100);
    return { id: s.id, customer: s.customer, kind, lot: lotTown(saleLot(s)), delivered: s.deliveredAt || '', total: t.total, down: s.money.payments[0]?.amount || 0, owed, from: kind === 'cash' ? 'The customer' : ofRtoName(s), sample: !!s.sample };
  });
  const made = SSM.sample.filter((x) => ssmLotOk(x.lotId)).map((x) => ({ id: x.id, customer: x.customer, kind: x.kind, lot: lotTown(lotById(x.lotId)), delivered: ssmDay(ssmAgo(x.days)), total: x.total, down: x.pays[0][0],
    owed: Math.round((x.total - x.pays.reduce((n, p) => n + p[0], 0)) * 100) / 100, from: x.co || 'The customer', sample: true }));
  return [...real, ...made].filter((r) => r.owed > 0);
}
function ssmOwedPanel() {
  const rows = ssmOwed(), sum = (k) => rows.filter((r) => !k || r.kind === k).reduce((n, r) => n + r.owed, 0), cnt = (k) => rows.filter((r) => r.kind === k).length;
  const cell = (k) => `<div class="ssm-cell"><small><i class="ssm-dot" style="background:${SSM_COLOR[k]}"></i>${SSM_KIND[k]}</small><b>${money(sum(k))}</b><span>${cnt(k)} delivered</span></div>`;
  return `<section class="panel ssm-owed" id="ssm-owed"><h2>Delivered and still owed</h2>
    <div class="ssm-strip flat">${cell('rto')}${cell('finance')}${cell('cash')}<div class="ssm-cell total"><small>Total still owed</small><b>${money(sum())}</b><span>${rows.length} delivered</span></div></div>
    <div class="ops-list ssm-olist">${rows.map((r) => `<article class="ops-row ssm-orow"><div class="grow"><div class="ops-rowtop"><strong>${esc(r.customer)}</strong><span class="serial">${esc(r.id)}</span><span class="pill blue">${SSM_KIND[r.kind]}</span>${r.sample ? '<span class="pill ghost">Sample</span>' : ''}</div>
      <p class="ssm-facts"><span>${esc(r.lot)}</span><span>Delivered <b>${esc(r.delivered)}</b></span><span>Total <b>${money(r.total)}</b></span><span>Down payment <b>${money(r.down)}</b></span><span>Collect from <b>${esc(r.from)}</b></span></p></div>
      <div class="ssm-owes"><small>Still owed</small><b>${money(r.owed)}</b></div></article>`).join('') || '<p class="v2-hint">No delivered order owes money for this lot.</p>'}</div>
    <p class="v2-hint">The building is at the customer’s home, but money is still due. Rent-to-own and finance money comes from that company. Three made-up sample orders (SMP-D01 to SMP-D03) are here so the list has something to show.</p></section>`;
}

/* ---------- 4. Payments report ---------- */
function ssmPayRows() {
  const out = [];
  for (const s of ofAll()) {
    ofRec(s);
    const kind = ssmKind(s);
    s.money.payments.forEach((p) => out.push({ at: p.at, id: s.id, customer: s.customer, building: label(s.c), kind, way: p.method, who: s.agent || 'Not recorded', co: kind === 'rto' ? ofRtoName(s) : '',
      by: p.by || (/^Driver/.test(p.method) ? 'Driver' : /lot/i.test(p.method) ? s.agent || 'The lot' : 'Office'), amount: Number(p.amount) || 0, state: p.refunded ? 'Refunded' : p.confirmed ? 'Confirmed' : 'Not confirmed yet', sample: !!s.sample }));
  }
  for (const x of SSM.sample) x.pays.forEach(([amount, way, days]) => out.push({ at: ssmAgo(days), id: x.id, customer: x.customer, building: x.building, kind: x.kind, way, who: x.agent, co: x.kind === 'cash' ? '' : x.co,
    by: /^Driver/.test(way) ? 'Driver' : x.agent, amount, state: 'Confirmed', sample: true }));
  return out.sort((a, b) => b.at - a.at);
}
function ssmPayData() {
  const f = SSM.pay, from = f.from ? Date.parse(f.from + 'T00:00:00') : null, to = f.to ? Date.parse(f.to + 'T23:59:59') : null;
  return ssmPayRows().filter((r) => (!f.who || r.who === f.who) && (!f.co || r.co === f.co) && (!f.way || r.way === f.way) && (!from || r.at >= from) && (!to || r.at <= to));
}
function ssmPayExport() {
  v2Export('payments-report', ['Date', 'Order', 'Customer', 'Building', 'Type', 'Way paid', 'Salesperson', 'Rent-to-own or finance company', 'Taken by', 'Amount', 'Status'],
    ssmPayData().map((r) => [ssmDay(r.at), r.id, r.customer, r.building, SSM_KIND[r.kind], r.way, r.who, r.co, r.by, r.amount.toFixed(2), r.state]));
}
/* Money by week, stacked by type. One bar a week; the table below has every number. */
function ssmChart(data) {
  if (!data.length) return '';
  const monday = (t) => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  const weeks = {};
  for (const r of data) { const w = (weeks[monday(r.at)] ||= { cash: 0, rto: 0, finance: 0 }); w[r.kind] += r.amount; }
  const keys = Object.keys(weeks).map(Number).sort((a, b) => a - b).slice(-10), tot = (k) => weeks[k].cash + weeks[k].rto + weeks[k].finance;
  const top = Math.max(...keys.map(tot)), step = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000].find((x) => top / x <= 4) || 100000, max = Math.ceil(top / step) * step;
  const W = 720, H = 250, L = 58, B = 34, T = 16, ph = H - B - T, slot = (W - L - 10) / keys.length, bw = Math.min(46, slot * 0.6), y = (v) => T + ph - (v / max) * ph;
  let g = '';
  for (let v = 0; v <= max; v += step) g += `<line x1="${L}" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}" class="ssm-grid"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ssm-ax">$${v.toLocaleString('en-US')}</text>`;
  keys.forEach((k, n) => {
    const x = L + slot * n + (slot - bw) / 2, name = new Date(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    let base = 0;
    const parts = ['cash', 'rto', 'finance'].filter((kind) => weeks[k][kind] > 0);
    parts.forEach((kind, j) => {
      const v = weeks[k][kind], y1 = y(base + v), h = Math.max(1, y(base) - y1 - (j ? 2 : 0)), last = j === parts.length - 1, r = last ? Math.min(4, h) : 0;
      g += `<path d="M${x},${y1 + h}V${y1 + r}a${r},${r} 0 0 1 ${r},-${r}H${x + bw - r}a${r},${r} 0 0 1 ${r},${r}V${y1 + h}Z" fill="${SSM_COLOR[kind]}" class="ssm-bar" tabindex="0" data-tip="Week of ${name} · ${SSM_KIND[kind]} · ${money(v)}" onmouseenter="ssmTip(this)" onfocus="ssmTip(this)" onmouseleave="ssmTip()" onblur="ssmTip()"><title>Week of ${name}: ${SSM_KIND[kind]} ${money(v)}</title></path>`;
      base += v;
    });
    if (tot(k) === top) g += `<text x="${x + bw / 2}" y="${y(base) - 6}" text-anchor="middle" class="ssm-val">${money(Math.round(base))}</text>`;
    g += `<text x="${x + bw / 2}" y="${H - 12}" text-anchor="middle" class="ssm-ax">${name}</text>`;
  });
  return `<section class="card ssm-chart" id="ssm-chart"><h2>Money taken in, by week</h2>
    <div class="ssm-legend">${['cash', 'rto', 'finance'].map((k) => `<span><i class="ssm-dot" style="background:${SSM_COLOR[k]}"></i>${SSM_KIND[k]}</span>`).join('')}</div>
    <div class="ssm-plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart: money taken in each week, split by cash, rent-to-own and finance. The table below has every payment.">${g}</svg><div class="ssm-tip" id="ssm-tip" hidden></div></div>
    <p class="v2-hint">Each bar is one week, named by its Monday. Point at a bar to see the amount.</p></section>`;
}
function ssmTip(el) {
  const tip = document.getElementById('ssm-tip');
  if (!tip) return;
  if (!el) return void (tip.hidden = true);
  const box = el.getBoundingClientRect(), host = tip.parentElement.getBoundingClientRect();
  tip.textContent = el.dataset.tip;
  tip.hidden = false;
  tip.style.left = Math.max(0, Math.min(host.width - tip.offsetWidth, box.left - host.left + box.width / 2 - tip.offsetWidth / 2)) + 'px';
  tip.style.top = Math.max(0, box.top - host.top - tip.offsetHeight - 6) + 'px';
}
function ssmPay() {
  const f = SSM.pay, all = ssmPayRows(), data = ssmPayData(), amts = data.map((r) => r.amount), sum = amts.reduce((a, b) => a + b, 0);
  const pick = (key, name, any, vals) => `<label class="field">${name}<select id="ssm-f-${key}" onchange="SSM.pay.${key}=this.value;render()"><option value="">${any}</option>${[...new Set(vals.filter(Boolean))].sort().map((v) => `<option value="${esc(v)}" ${f[key] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
  const stat = (n, v) => `<div><small>${n}</small><b>${v}</b></div>`;
  return `${v2Head('Payments report', 'Every payment on every order, with who took it.')}
    <p class="notice v2-note">Made from sample orders. Real payment numbers come from the payment system when it is connected.</p>
    <section class="card v2-bar v2-filters">
      ${pick('who', 'Salesperson', 'Everyone', all.map((r) => r.who))}
      ${pick('co', 'Rent-to-own or finance company', 'All', all.map((r) => r.co))}
      ${pick('way', 'Way paid', 'All', all.map((r) => r.way))}
      <label class="field">From<input id="ssm-f-from" type="date" value="${f.from}" onchange="SSM.pay.from=this.value;render()"></label>
      <label class="field">To<input id="ssm-f-to" type="date" value="${f.to}" onchange="SSM.pay.to=this.value;render()"></label>
      ${button('Export', 'ssmPayExport()', 'secondary')}</section>
    <section class="v2-stats" id="ssm-stats">${stat('Payments', data.length)}${stat('Total', v2Money(sum))}${stat('Smallest', data.length ? v2Money(Math.min(...amts)) : '-')}${stat('Average', data.length ? v2Money(sum / data.length) : '-')}${stat('Largest', data.length ? v2Money(Math.max(...amts)) : '-')}</section>
    ${ssmChart(data)}
    <section class="card" id="ssm-pay-table">${v2Table(['Date', 'Order', 'Customer', 'Building', 'Type', 'Way paid', 'Salesperson', 'Taken by', 'Amount', 'Status'],
      data.map((r) => [ssmDay(r.at), esc(r.id) + (r.sample ? ' <span class="pill ghost">Sample</span>' : ''), esc(r.customer), esc(r.building), SSM_KIND[r.kind] + (r.co ? `<br><small>${esc(r.co)}</small>` : ''), esc(r.way), esc(r.who), esc(r.by), v2Money(r.amount), r.state]),
      data.length ? ['Total', data.length + ' payments', '', '', '', '', '', '', v2Money(sum), ''] : null)}</section>
    ${opsNotes([], ['Only here so far: this report, its filters, the chart and the export. Turbo Assist has no payment record yet.', 'Rows come from the payments on each order (s.money.payments, filled by ofPayForm() and lgCollect()). “Taken by” is the driver, the salesperson on the order, or the office.', 'Real transaction numbers need the payment system.'])}`;
}

/* ---------- Wiring ---------- */
V2_REPORTS.push(['pay', 'Payments', () => ssmPay()]);
{
  const baseRow = ofRow;
  ofRow = function (s) {
    let html = baseRow.apply(this, arguments);
    if (ssmRush(s)) html = html.replace('</span>', '</span><span class="pill amber ssm-rush">Rush</span>');
    return html.replace('<div class="ops-flags">', ssmFacts(s) + '<div class="ops-flags">');
  };
  const baseList = officeList;
  officeList = function () {
    const out = baseList.apply(this, arguments), el = document.getElementById('ssm-strip');
    if (el && S.page === 'office') el.outerHTML = ssmStrip();
    return out;
  };
  const put = (html, extra) => { const at = html.indexOf('<div class="qc-filter">'); return at < 0 ? html : html.slice(0, at) + extra + html.slice(at); };
  const baseHome = OPS_SCREENS.office;
  OPS_SCREENS.office = function () { return put(baseHome.apply(this, arguments), ssmStrip()); };
  const basePay = OPS_SCREENS['of-pay'];
  OPS_SCREENS['of-pay'] = function () {
    const html = basePay.apply(this, arguments), at = html.indexOf('<details class="ops-notes'), panel = ssmOwedPanel();
    return at < 0 ? html + panel : html.slice(0, at) + panel + html.slice(at);
  };
  const baseOrders = OPS_SCREENS['of-orders'];
  OPS_SCREENS['of-orders'] = function () {
    return baseOrders.apply(this, arguments).replace('<div id="of-orders">', '<p class="v2-hint ssm-rushnote">One sample order (LUG-0320) carries the Rush mark so the mark has something to show.</p><div id="of-orders">');
  };
}
render();
