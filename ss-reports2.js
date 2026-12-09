/* More on the Payments report (things ShedSuite has that this app did not). Loaded after ss-money.js and ss-reports.js.
   The Payments report lives in ss-money.js; nothing in that file changes. Here its functions are wrapped:
   1. ssmPayRows() is wrapped so every payment also knows its order's serial number, lot, order type, model, size,
      build step, the order before tax and with tax, and whether it is a payment or a refund.
   2. ssmPayData() is wrapped so six more pick lists work: lot, order type, way to buy, model, build step, and
      payment or refund.
   3. ssmPay() and ssmPayExport() are drawn again here (the first ones are kept as ssmPayOld / ssmPayExportOld) with
      the new pick lists, three more charts (by order type, by way to buy, by way paid) and the new columns at the
      end of the table and the export. The weekly chart is still ssmChart() from ss-money.js.
   The matching charts, columns and pick lists for Stock, Plant and Deliveries are in ss-reports.js.
   Turbo Assist has no payments report yet. Every item here is a feature the product still has to accept. */
const RPT2 = { pay: { lot: '', otype: '', kind: '', model: '', stage: '', txn: '' } };
/* Where a customer's building is at the plant. Sold off the lot, or already gone from the plant: it is finished. */
function rpt2Stage(s, board) {
  if (ofStage(s) === 'cancelled') return '';
  if (s.path === 'lot') return phaseNames[PR_DONE];
  const u = board.get(s.id);
  return u ? phaseNames[u.phase] : phaseNames[PR_DONE];
}
const ssmPayOld = ssmPay, ssmPayExportOld = ssmPayExport;
{
  const baseRows = ssmPayRows;
  ssmPayRows = function () {
    const sales = new Map(S.sales.map((s) => [s.id, s])), rows = new Map(v2Rows().map((r) => [r.id, r])), board = new Map(prUnits().map((u) => [u.id, u])), made = new Map(SSM.sample.map((x) => [x.id, x]));
    return baseRows.apply(this, arguments).map((r) => {
      const s = sales.get(r.id), x = made.get(r.id), txn = r.state === 'Refunded' ? 'Refund' : 'Payment';
      if (s) {
        const lot = saleLot(s), v = rows.get(r.id), sub = v ? v.sub : v2Cents(ofTotals(s).total);
        return { ...r, txn, serial: s.invoice?.serial || (s.path === 'lot' ? lots[s.lot]?.id || '' : ''), lotId: lot.id, lot: lot.town, otype: s.path === 'lot' ? 'Off the lot' : 'Custom build', model: rptModel(s.c), size: s.c.size, stage: rpt2Stage(s, board), sub, total: v ? v.total : sub };
      }
      if (x) {
        /* A made-up delivered order (SSM.sample): built to order, finished, taxed at its lot's sample rate. */
        const lot = lotById(x.lotId), [size, ...name] = String(x.building).split(' '), rate = V2.tax.rates[lot.state] ?? 0;
        return { ...r, txn, serial: '', lotId: lot.id, lot: lot.town, otype: 'Custom build', model: name.join(' '), size, stage: phaseNames[PR_DONE], sub: x.total, total: v2Cents(x.total * (1 + rate / 100)) };
      }
      return { ...r, txn, serial: '', lotId: '', lot: '', otype: '', model: '', size: '', stage: '', sub: 0, total: 0 };
    });
  };
  const baseData = ssmPayData;
  ssmPayData = function () {
    const f = RPT2.pay;
    return baseData.apply(this, arguments).filter((r) => (!f.lot || r.lotId === f.lot) && (!f.otype || r.otype === f.otype) && (!f.kind || r.kind === f.kind) && (!f.model || r.model === f.model) && (!f.stage || r.stage === f.stage) && (!f.txn || r.txn === f.txn));
  };
}
const RPT2_PAY_HEADS = ['Date', 'Order', 'Customer', 'Building', 'Type', 'Way paid', 'Salesperson', 'Taken by', 'Amount', 'Status', 'Payment or refund', 'Serial number', 'Order type', 'Lot', 'Build step', 'Order before tax', 'Order with tax'];
ssmPayExport = function () {
  v2Export('payments-report', ['Date', 'Order', 'Customer', 'Building', 'Type', 'Way paid', 'Salesperson', 'Rent-to-own or finance company', 'Taken by', 'Amount', 'Status', 'Payment or refund', 'Serial number', 'Order type', 'Lot', 'Model', 'Size', 'Build step', 'Order before tax', 'Order with sample tax'],
    ssmPayData().map((r) => [ssmDay(r.at), r.id, r.customer, r.building, SSM_KIND[r.kind], r.way, r.who, r.co, r.by, r.amount.toFixed(2), r.state, r.txn, r.serial, r.otype, r.lot, r.model, r.size, r.stage, Number(r.sub).toFixed(2), Number(r.total).toFixed(2)]));
};
/* One pick list for the Payments report. The six new ones keep their choice in RPT2.pay; the first three stay in SSM.pay. */
function rpt2Pick(key, name, any, vals, keep) {
  const list = [...new Map(vals.map((v) => (Array.isArray(v) ? v : [v, v])).filter((v) => v[0]).map((v) => [String(v[0]), v[1]])).entries()];
  if (!keep) list.sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  return `<label class="field">${name}<select id="rpt2-f-${key}" onchange="RPT2.pay.${key}=this.value;render()"><option value="">${any}</option>${list.map(([v, n]) => `<option value="${esc(v)}" ${RPT2.pay[key] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
}
ssmPay = function () {
  const f = SSM.pay, all = ssmPayRows(), data = ssmPayData(), amts = data.map((r) => r.amount), sum = amts.reduce((a, b) => a + b, 0);
  const pick = (key, name, any, vals) => `<label class="field">${name}<select id="ssm-f-${key}" onchange="SSM.pay.${key}=this.value;render()"><option value="">${any}</option>${[...new Set(vals.filter(Boolean))].sort().map((v) => `<option value="${esc(v)}" ${f[key] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
  const stat = (n, v) => `<div><small>${n}</small><b>${v}</b></div>`;
  return `${v2Head('Payments report', 'Every payment on every order, with who took it.')}
    <p class="notice v2-note">Made from sample orders. Real payment numbers come from the payment system when it is connected.</p>
    <section class="card v2-bar v2-filters">
      ${pick('who', 'Salesperson', 'Everyone', all.map((r) => r.who))}
      ${pick('co', 'Rent-to-own or finance company', 'All', all.map((r) => r.co))}
      ${pick('way', 'Way paid', 'All', all.map((r) => r.way))}
      ${rpt2Pick('lot', 'Lot', 'All lots', all.map((r) => [r.lotId, r.lot]))}
      ${rpt2Pick('otype', 'Order type', 'All', all.map((r) => r.otype))}
      ${rpt2Pick('kind', 'Cash or rent-to-own', 'All', Object.entries(SSM_KIND).filter(([k]) => all.some((r) => r.kind === k)), true)}
      ${rpt2Pick('model', 'Model', 'All models', all.map((r) => r.model))}
      ${rpt2Pick('stage', 'Build step', 'All steps', phaseNames.filter((n) => all.some((r) => r.stage === n)), true)}
      ${rpt2Pick('txn', 'Payment or refund', 'Both', ['Payment', 'Refund'], true)}
      <label class="field">From<input id="ssm-f-from" type="date" value="${f.from}" onchange="SSM.pay.from=this.value;render()"></label>
      <label class="field">To<input id="ssm-f-to" type="date" value="${f.to}" onchange="SSM.pay.to=this.value;render()"></label>
      ${button('Export', 'ssmPayExport()', 'secondary')}</section>
    <section class="v2-stats" id="ssm-stats">${stat('Payments', data.length)}${stat('Total', v2Money(sum))}${stat('Smallest', data.length ? v2Money(Math.min(...amts)) : '-')}${stat('Average', data.length ? v2Money(sum / data.length) : '-')}${stat('Largest', data.length ? v2Money(Math.max(...amts)) : '-')}</section>
    ${ssmChart(data)}
    ${data.length ? `<div class="rpt-charts" id="rpt2-pay-charts">${rptBars('rpt2-pay-otype', 'By order type · how many payments and how much', rptCount(data, 'otype', 'amount'), true)}
      ${rptBars('rpt2-pay-kind', 'By way to buy', rptCount(data, (r) => SSM_KIND[r.kind], 'amount'), true)}${rptBars('rpt2-pay-way', 'By way paid', rptCount(data, 'way', 'amount'), true)}</div>` : ''}
    <section class="card" id="ssm-pay-table">${v2Table(RPT2_PAY_HEADS,
      data.map((r) => [ssmDay(r.at), esc(r.id) + (r.sample ? ' <span class="pill ghost">Sample</span>' : ''), esc(r.customer), esc(r.building), SSM_KIND[r.kind] + (r.co ? `<br><small>${esc(r.co)}</small>` : ''), esc(r.way), esc(r.who), esc(r.by), v2Money(r.amount), r.state,
        r.txn, esc(r.serial || '-'), esc(r.otype || '-'), esc(r.lot || '-'), r.stage || '-', v2Money(r.sub), v2Money(r.total)]),
      data.length ? ['Total', data.length + ' payments', '', '', '', '', '', '', v2Money(sum), '', '', '', '', '', '', '', ''] : null)}
      <p class="v2-hint">“Order before tax” and “Order with tax” are for the whole order, not this one payment. “With tax” uses the sample tax rates from the sales tax report. A refund is a payment that was given back.</p></section>
    ${opsNotes([], ['Only here so far: this report, its filters, the charts and the export. Turbo Assist has no payment record yet.', 'Rows come from the payments on each order (s.money.payments, filled by ofPayForm() and lgCollect()). “Taken by” is the driver, the salesperson on the order, or the office.', 'ss-reports2.js adds the serial number, lot, order type, model, build step and the order’s totals by wrapping ssmPayRows() and ssmPayData(). The build step comes from the plant board (prUnits()); the totals come from v2Rows().', 'Real transaction numbers need the payment system.'])}`;
};
render();
