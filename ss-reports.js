/* More reports (things ShedSuite has that this app did not). Loaded last; it wraps what is there.
   1. Sales report extras: more columns, more filters and four charts. v2Rows() and v2SalesData() are wrapped, and
      v2Sales() / v2SalesExport() are drawn again here (the first ones are kept as v2SalesOld / v2SalesExportOld).
   2. Sales tax report: a list of the orders in the month with a search box. Wraps v2Tax().
   3. Stock report: every stock building, from the lot list (lots), the plant board (prUnits()) and Logistics (LG.units).
   4. Plant report: every building on the plant board (prUnits()), with who built, painted and roofed it.
   5. Deliveries report: every stop of every load (LG.loads, lgMiles()).
   6. Lot totals: orders and sales for each lot this month and last month, and one lot's totals.
   All four new reports are added to V2_REPORTS, drawn with v2Table() and saved with v2Export().
   7. More charts, columns and pick lists on Stock, Plant and Deliveries (the Payments ones are in ss-reports2.js):
      a stock chart by year, plant charts by lot and by model, delivery charts by kind and by status, the order
      price on a delivery, and pick lists for model, customer, lot, driver, plant, on hold, order status, dispatcher,
      where a load left from and where it went.
   Turbo Assist has no reports like these yet. Every item here is a feature the product still has to accept. */
const RPT = {
  sales: { otype: '', model: '', state: '', who: '', cond: '', co: '' },
  stock: { stage: '', lot: '', driver: '', plant: '', cond: '', status: '', by: 'ordered', from: '', to: '' },
  plant: { stage: '', type: '', build: '', paint: '', roof: '', roofKind: '', siding: '', model: '', customer: '', lot: '', driver: '', plant: '', hold: '', status: '', by: 'finished', from: '', to: '' },
  del: { driver: '', kind: '', label: '', status: '', stage: '', disp: '', origin: '', toCust: '', toLot: '', from: '', to: '' },
  lots: { lot: '' },
  taxq: '',
  /* Who built, painted and roofed a building. Made-up names; the Office order page can change them. */
  crew: {},
};
const RPT_CREW = { build: ['Dale Kemp', 'Rosa Lind', 'Hank Oduya'], paint: ['Bo Tillman', 'Ivy Marsh'], roof: ['Gus Ferro', 'Lena Park'] };
/* Made-up buildings that were finished and delivered in the last two months, so the weekly charts have something to show.
   id, size, model, lot, customer, type, price, days ago ordered, finished, delivered, driver, miles, rush */
const RPT_PAST = [
  ['SMP-P01', '10x16', 'Classic Utility', 'florence', '', 'Stock', 5810, 66, 52, 50, 'Marcus Bell', 75, 0],
  ['SMP-P02', '12x24', 'Classic Lofted', 'conway', 'Blake Sutter', 'Cash', 9640, 63, 50, 46, 'Dee Alvarez', 110, 0],
  ['SMP-P03', '8x12', 'Basic Utility', 'lugoff', '', 'Stock', 3420, 58, 45, 44, 'Marcus Bell', 60, 0],
  ['SMP-P04', '12x20', 'Elite Utility', 'statesboro', 'Quinn Baxter', 'Rent-to-own', 8930, 55, 41, 37, 'Nia Foster', 150, 1],
  ['SMP-P05', '10x20', 'Basic Lofted', 'salisbury', '', 'Stock', 6120, 50, 38, 36, 'Sample Hauling Co.', 205, 0],
  ['SMP-P06', '10x12', 'Basic Utility', 'ravenel', 'Rory Vance', 'Cash', 4230, 47, 33, 30, 'Dee Alvarez', 70, 0],
  ['SMP-P07', '14x28', 'Classic Lofted', 'vidalia', '', 'Stock', 12480, 44, 30, 29, 'Marcus Bell', 165, 0],
  ['SMP-P08', '12x16', 'Classic Utility', 'lexington', 'Sky Delgado', 'Rent-to-own', 6540, 40, 26, 23, 'Sample Hauling Co.', 190, 0],
  ['SMP-P09', '10x16', 'Basic Utility', 'graniteville', '', 'Stock', 4880, 36, 24, 22, 'Dee Alvarez', 55, 0],
  ['SMP-P10', '12x32', 'Classic Utility', 'moncks-corner', 'Terry Odom', 'Cash', 11250, 33, 19, 16, 'Nia Foster', 45, 1],
  ['SMP-P11', '8x10', 'Basic Utility', 'longs', '', 'Stock', 3644, 28, 17, 15, 'Marcus Bell', 120, 0],
  ['SMP-P12', '10x24', 'Classic Utility', 'boiling-springs', '', 'Stock', 7790, 24, 12, 9, 'Dee Alvarez', 140, 0],
];
/* Made-up totals for the three years before this one, oldest first: how many stock buildings, and what they were worth.
   The app has no buildings that old, so the yearly chart would be one bar without them. */
const RPT_YEARS = [[148, 962400], [176, 1187300], [203, 1421900]];
const rptAgo = (days) => new Date(Date.now() - days * 864e5);
const rptHash = (id) => [...String(id)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7);
const rptModel = (c, name) => (c ? label(c).replace(c.size, '').trim() : String(name || '').replace(/^\d+\s*x\s*\d+\s*/i, '').replace('Lofted Barn', 'Lofted').replace(/^Basic Studio$/, 'Basic Craftsman Studio').trim());
/* A sample building with no price gets a made-up worth from its floor size. */
const rptWorth = (size) => { const [w, l] = String(size).split('x').map(Number); return Math.round((w * l * 38) / 5) * 5 || 0; };
const rptUsed = (s) => !!(V2.tax.used[s.id] || (s.path === 'lot' && lots[s.lot]?.condition === 'used'));
const rptSaleDay = (s) => (s.saleDate ? new Date(s.saleDate + 'T12:00:00') : s.submittedAt ? new Date(s.submittedAt) : null);
const rptPlantName = (lotId) => { const p = lotPlant(lotById(lotId)); return `${p.name}, ${p.town}`; };
const rptLoadOf = (id) => LG.loads.find((l) => l.state !== 'cancelled' && l.stops.some((st) => (st.units || []).includes(id)));
const rptSum = (rows, k) => v2Cents(rows.reduce((n, r) => n + (Number(r[k]) || 0), 0));
function rptCrew(id) {
  const set = RPT.crew[id] || {}, h = rptHash(id);
  return { build: set.build ?? RPT_CREW.build[h % 3], paint: set.paint ?? RPT_CREW.paint[h % 2], roof: set.roof ?? RPT_CREW.roof[(h >> 1) % 2] };
}
/* A name only shows once the building has reached that step at the plant. */
function rptDid(id, phase) {
  const c = rptCrew(id), at = (name) => phaseNames.indexOf(name);
  return { build: phase >= at('Flooring') ? c.build : '', paint: phase >= at('Paint') ? c.paint : '', roof: phase >= at('Roofing') ? c.roof : '' };
}

/* ---------- Small parts every report here uses ---------- */
function rptPick(grp, key, name, any, vals, keep) {
  const list = [...new Map(vals.map((v) => (Array.isArray(v) ? v : [v, v])).filter((v) => v[0]).map((v) => [String(v[0]), v[1]])).entries()];
  if (!keep) list.sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  return `<label class="field">${name}<select id="rpt-${grp}-${key}" onchange="RPT.${grp}.${key}=this.value;render()"><option value="">${any}</option>${list.map(([v, n]) => `<option value="${esc(v)}" ${RPT[grp][key] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
}
const rptDate = (grp, key, name) => `<label class="field">${name}<input id="rpt-${grp}-${key}" type="date" value="${RPT[grp][key]}" onchange="RPT.${grp}.${key}=this.value;render()"></label>`;
function rptInDates(d, f) {
  const from = f.from ? new Date(f.from + 'T00:00:00') : null, to = f.to ? new Date(f.to + 'T23:59:59') : null;
  return (!from && !to) || (!!d && (!from || d >= from) && (!to || d <= to));
}
const rptStat = (n, v) => `<div><small>${n}</small><b>${v}</b></div>`;
const rptTag = (r) => (r.sample ? ' <span class="pill ghost">Sample</span>' : '');
const rptTable = (heads, rows) => `<div class="v2-scroll"><table class="rpt-table"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${heads.length}">Nothing here for these choices.</td></tr>`}</tbody></table></div>`;
/* How many rows carry each name, biggest first. */
function rptCount(rows, key, worth) {
  const m = new Map();
  for (const r of rows) {
    const k = typeof key === 'function' ? key(r) : r[key];
    if (!k) continue;
    const x = m.get(k) || [k, 0, 0];
    x[1]++; x[2] += worth ? Number(r[worth]) || 0 : 0;
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
}
/* The last weeks, oldest first, each named by its Monday. */
function rptWeeks(dates, n = 8) {
  const monday = (t) => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  const now = monday(Date.now()), keys = Array.from({ length: n }, (_, i) => monday(now - (n - 1 - i) * 7 * 864e5)), by = new Map(keys.map((k) => [k, 0]));
  for (const d of dates) { const k = d ? monday(d) : null; if (by.has(k)) by.set(k, by.get(k) + 1); }
  return keys.map((k) => [new Date(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), by.get(k)]);
}
/* A chart with one bar for each week. Every bar carries its number, and the table below has every row. */
function rptCols(id, title, items, word) {
  const top = Math.max(1, ...items.map((x) => x[1])), step = [1, 2, 5, 10, 20, 50, 100].find((s) => top / s <= 4) || 200, max = Math.ceil(top / step) * step;
  const W = 380, H = 210, L = 26, B = 30, T = 20, ph = H - B - T, slot = (W - L - 4) / items.length, bw = Math.min(30, slot * 0.62), y = (v) => T + ph - (v / max) * ph;
  let g = '';
  for (let v = 0; v <= max; v += step) g += `<line x1="${L}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" class="ssm-grid"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="ssm-ax">${v}</text>`;
  items.forEach(([name, v], i) => {
    const x = L + slot * i + (slot - bw) / 2, h = y(0) - y(v), r = Math.min(4, h);
    if (v > 0) g += `<path d="M${x},${y(0)}V${y(v) + r}a${r},${r} 0 0 1 ${r},-${r}H${x + bw - r}a${r},${r} 0 0 1 ${r},${r}V${y(0)}Z" class="rpt-col"><title>Week of ${name}: ${v} ${word}</title></path><text x="${x + bw / 2}" y="${y(v) - 5}" text-anchor="middle" class="ssm-val">${v}</text>`;
    g += `<text x="${x + bw / 2}" y="${H - 10}" text-anchor="middle" class="ssm-ax">${name}</text>`;
  });
  return `<section class="card rpt-chart wide" id="${id}"><h3>${title}</h3><div class="ssm-plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart: ${title}. ${items.map(([n, v]) => `${n}: ${v}`).join(', ')}.">${g}</svg></div><p class="v2-hint">Each bar is one week, named by its Monday.</p></section>`;
}
/* A chart with one bar across for each name. */
function rptBars(id, title, items, worth) {
  const top = Math.max(1, ...items.map((x) => x[1])), show = items.slice(0, 8), more = items.length - show.length;
  return `<section class="card rpt-chart" id="${id}"><h3>${title}</h3><div class="rpt-bars" role="list">${show.map(([name, n, w]) => `<div class="rpt-bar" role="listitem"><span>${esc(name)}</span><i><b style="width:${Math.max(2, (n / top) * 100)}%"></b></i><em>${n}${worth ? ` <small>${money(Math.round(w))}</small>` : ''}</em></div>`).join('') || '<p class="v2-hint">Nothing to show for these choices.</p>'}</div>${more > 0 ? `<p class="v2-hint">${more} more in the table below.</p>` : ''}</section>`;
}
/* A chart with one bar for each year: how many on the bar, what they were worth under the year.
   items: [year, how many, worth, made-up?]. A made-up year says "sample" in words, not only by its color. */
function rptYears(id, title, items, hint) {
  const whole = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const top = Math.max(1, ...items.map((x) => x[1])), step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => top / s <= 4) || 1000, max = Math.ceil(top / step) * step;
  const W = 380, H = 232, L = 30, B = 52, T = 20, ph = H - B - T, slot = (W - L - 4) / items.length, bw = Math.min(46, slot * 0.6), y = (v) => T + ph - (v / max) * ph;
  let g = '';
  for (let v = 0; v <= max; v += step) g += `<line x1="${L}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" class="ssm-grid"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="ssm-ax">${v}</text>`;
  items.forEach(([year, n, worth, made], i) => {
    const x = L + slot * i + (slot - bw) / 2, mid = x + bw / 2, h = y(0) - y(n), r = Math.min(4, h);
    if (n > 0) g += `<path d="M${x},${y(0)}V${y(n) + r}a${r},${r} 0 0 1 ${r},-${r}H${x + bw - r}a${r},${r} 0 0 1 ${r},${r}V${y(0)}Z" class="rpt-col${made ? ' soft' : ''}" data-year="${year}"><title>${year}: ${n} buildings worth ${whole(worth)}${made ? ' (sample)' : ''}</title></path><text x="${mid}" y="${y(n) - 5}" text-anchor="middle" class="ssm-val">${n}</text>`;
    g += `<text x="${mid}" y="${H - 34}" text-anchor="middle" class="ssm-ax rpt-year">${year}</text><text x="${mid}" y="${H - 20}" text-anchor="middle" class="ssm-ax rpt-worth">${whole(worth)}</text>${made ? `<text x="${mid}" y="${H - 6}" text-anchor="middle" class="ssm-ax rpt-made">sample</text>` : ''}`;
  });
  return `<section class="card rpt-chart wide" id="${id}"><h3>${title}</h3><div class="ssm-plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart: ${title}. ${items.map(([yr, n, w, made]) => `${yr}: ${n} buildings worth ${whole(w)}${made ? ' (sample)' : ''}`).join(', ')}.">${g}</svg></div><p class="v2-hint">${hint}</p></section>`;
}
/* The last four years for the stock chart. This year (and any year the app really has buildings for) is counted
   from the rows on the page; an older year with nothing in it gets its made-up totals from RPT_YEARS. */
function rptStockYears(data) {
  const now = new Date().getFullYear(), by = RPT.stock.by;
  return [3, 2, 1, 0].map((back) => {
    const year = now - back, mine = data.filter((r) => r[by] && r[by].getFullYear() === year);
    if (mine.length || !back) return [year, mine.length, mine.reduce((n, r) => n + (Number(r.worth) || 0), 0), false];
    return [year, RPT_YEARS[3 - back][0], RPT_YEARS[3 - back][1], true];
  });
}

/* ---------- 1. Sales report extras ---------- */
const v2SalesOld = v2Sales, v2SalesExportOld = v2SalesExport;
const RPT_SALES_HEADS = ['Order', 'Serial number', 'Customer', 'Status', 'Ordered', 'Approved', 'Delivered', 'Cancelled', 'Type', 'New or pre-owned', 'Model', 'Size', 'Payment way', 'Rent-to-own or finance company', 'Promo code', 'Salesperson', 'Lot', 'Down payment', 'Still owed', 'Before tax', 'With tax'];
v2SalesExport = function () {
  v2Export('sales-report', RPT_SALES_HEADS.map((h) => (h === 'With tax' ? 'With sample tax' : h)),
    v2SalesData().map((r) => [r.id, r.serial, r.customer, OF_STAGE_NAME[r.stage], v2Day(r.ordered), v2Day(r.approved), v2Day(r.delivered), v2Day(r.cancelled), `${r.type} · ${r.path}`, r.cond, r.model, r.size, r.pay, r.co, r.promo, r.who, r.lot, r.down.toFixed(2), r.owed.toFixed(2), r.sub.toFixed(2), r.total.toFixed(2)]));
};
v2Sales = function () {
  const f = V2.rep, all = v2Rows(), data = v2SalesData(), tot = data.map((r) => r.total), sum = (k) => rptSum(data, k);
  const pick = (key, name, opts) => `<label class="field">${name}<select id="v2-f-${key}" onchange="V2.rep.${key}=this.value;render()">${opts.map(([v, n]) => `<option value="${esc(v)}" ${f[key] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const uniq = (k, n) => [...new Map(all.map((r) => [r[k], r[n]])).entries()].sort((a, b) => String(a[1]).localeCompare(b[1]));
  return `${v2Head('Sales report', 'Every order with its dates, type and totals.')}
    <section class="card v2-bar v2-filters">
      ${pick('status', 'Status', [['', 'All'], ...Object.entries(OF_STAGE_NAME)])}
      ${pick('lot', 'Lot', [['', 'All lots'], ...uniq('lotId', 'lot')])}
      ${pick('pay', 'Payment way', [['', 'All'], ...uniq('pay', 'pay')])}
      ${rptPick('sales', 'otype', 'Order type', 'All', all.map((r) => r.otype))}
      ${rptPick('sales', 'model', 'Model', 'All models', all.map((r) => r.model))}
      ${rptPick('sales', 'state', 'State', 'All states', all.map((r) => [r.ship, V2_STATE[r.ship] || r.ship]))}
      ${rptPick('sales', 'who', 'Salesperson', 'Everyone', all.map((r) => r.who))}
      ${rptPick('sales', 'cond', 'New or pre-owned', 'Both', ['New', 'Pre-owned'])}
      ${rptPick('sales', 'co', 'Rent-to-own or finance company', 'All', all.map((r) => r.co))}
      ${pick('by', 'Dates look at', [['ordered', 'Day ordered'], ['approved', 'Day approved'], ['delivered', 'Day delivered'], ['cancelled', 'Day cancelled']])}
      <label class="field">From<input id="v2-f-from" type="date" value="${f.from}" onchange="V2.rep.from=this.value;render()"></label>
      <label class="field">To<input id="v2-f-to" type="date" value="${f.to}" onchange="V2.rep.to=this.value;render()"></label>
      ${button('Export', 'v2SalesExport()', 'secondary')}</section>
    <section class="v2-stats" id="v2-stats">${rptStat('Orders', data.length)}${rptStat('Before tax', v2Money(sum('sub')))}${rptStat('With tax', v2Money(sum('total')))}
      ${rptStat('Smallest sale', data.length ? v2Money(Math.min(...tot)) : '-')}${rptStat('Average sale', data.length ? v2Money(sum('total') / data.length) : '-')}${rptStat('Largest sale', data.length ? v2Money(Math.max(...tot)) : '-')}</section>
    <div class="rpt-charts" id="rpt-sales-charts">${rptCols('rpt-sales-weeks', 'Orders each week', rptWeeks(data.map((r) => r.ordered)), 'orders')}
      ${rptBars('rpt-sales-type', 'By order type', rptCount(data, 'otype'))}${rptBars('rpt-sales-lot', 'By lot', rptCount(data, 'lot'))}${rptBars('rpt-sales-model', 'By model', rptCount(data, 'model'))}</div>
    <section class="card">${v2Table(RPT_SALES_HEADS,
      data.map((r) => [esc(r.id), esc(r.serial || '-'), esc(r.customer), OF_STAGE_NAME[r.stage], v2Day(r.ordered), v2Day(r.approved), v2Day(r.delivered), v2Day(r.cancelled), `${esc(r.type)}<br><small>${r.path}</small>`, r.cond, esc(r.model), esc(r.size), esc(r.pay), esc(r.co || '-'), esc(r.promo || '-'), esc(r.who), esc(r.lot), v2Money(r.down), v2Money(r.owed), v2Money(r.sub), v2Money(r.total)]))}
      <p class="v2-hint">“With tax” uses the sample tax rates from the sales tax report. “Still owed” is the total before tax less what has been paid. On a rent-to-own order the rent-to-own company pays it.</p></section>
    ${opsNotes([], ['Only here so far: this report, its filters, its charts and its export. Turbo Assist has no record of it.', 'Rows come from S.sales through ofTotals(), ofStage() and saleLot(). ss-reports.js adds the serial number, model, size, salesperson, company, promo code, down payment and what is still owed by wrapping v2Rows() and v2SalesData().', 'The day ordered follows the sale date when the office changes it on the order page.'])}`;
};

/* ---------- 2. Sales tax: the orders in the month, with a search box ---------- */
function rptTaxList() {
  const t = V2.tax, q = RPT.taxq.trim().toLowerCase();
  const rows = v2Rows().filter((r) => r.stage !== 'cancelled' && v2Ym(r.ordered) === t.month && !(t.noUsed && r.used)).filter((r) => !q || `${r.id} ${r.customer}`.toLowerCase().includes(q));
  return rptTable(['Order', 'Customer', 'State', 'Sample rate', 'Before tax', 'Tax'], rows.map((r) => [esc(r.id), esc(r.customer), V2_STATE[r.taxState] || r.taxState, r.rate + '%', v2Money(r.sub), v2Money(r.tax)]));
}
function rptTaxBox() {
  return `<section class="card" id="rpt-tax-orders"><h2>Orders in this month</h2>
    <label class="field rpt-search">Find an order or a customer<input id="rpt-taxq" type="search" value="${esc(RPT.taxq)}" placeholder="Order number or name" oninput="RPT.taxq=this.value;document.getElementById('rpt-tax-list').innerHTML=rptTaxList()"></label>
    <div id="rpt-tax-list">${rptTaxList()}</div></section>`;
}

/* ---------- 3. Stock report ---------- */
function rptStockRows() {
  const out = [], seen = new Set(), add = (r) => { if (!seen.has(r.id)) { seen.add(r.id); out.push(r); } };
  lots.forEach((u) => {
    const d = 20 + (rptHash(u.id) % 90);
    add({ id: u.id, model: rptModel(u.c), size: u.c.size, worth: u.price, lotId: DESK_LOT, driver: '', stage: 'Build complete', status: u.status === 'Available' ? 'On the lot' : u.status, cond: u.condition === 'used' ? 'Pre-owned' : 'New', ordered: rptAgo(d + 21), finished: rptAgo(d + 4), delivered: rptAgo(d) });
  });
  for (const u of prUnits().filter((x) => x.path === 'Stock'))
    add({ id: u.id, model: rptModel(u.c, u.name), size: u.size, worth: u.ref?.total || (typeof sskSum === 'function' && sskSum(u.c)) || rptWorth(u.size), lotId: u.lotId, driver: rptLoadOf(u.id)?.driver || '', stage: phaseNames[u.phase],
      status: u.phase === 0 ? 'Waiting for the office' : u.phase < PR_QA ? 'Being built' : u.phase === PR_QA ? 'Being checked' : 'Finished at the plant', cond: 'New', ordered: new Date(u.at0 || u.since), finished: u.phase === PR_DONE ? new Date(u.since) : null, delivered: null });
  for (const u of LG.units.filter((x) => x.kind === 'stock')) {
    const load = rptLoadOf(u.id), stop = load?.stops.find((st) => (st.units || []).includes(u.id));
    add({ id: u.id, model: rptModel(null, u.name), size: u.size, worth: rptWorth(u.size), lotId: u.lotId, driver: load?.driver || '', stage: 'Build complete', status: u.at === 'lot' ? 'On the lot' : u.at === 'road' ? 'On its way to the lot' : 'Finished, waiting for a truck', cond: 'New',
      ordered: new Date((u.readyAt || Date.now()) - 16 * 864e5), finished: u.readyAt ? new Date(u.readyAt) : null, delivered: stop?.done ? new Date(stop.done) : null });
  }
  return out.map((r) => ({ ...r, lot: lotById(r.lotId).town, plant: rptPlantName(r.lotId) }));
}
function rptStockData() {
  const f = RPT.stock;
  return rptStockRows().filter((r) => (!f.stage || r.stage === f.stage) && (!f.lot || r.lotId === f.lot) && (!f.driver || r.driver === f.driver) && (!f.plant || r.plant === f.plant) && (!f.cond || r.cond === f.cond) && (!f.status || r.status === f.status) && rptInDates(r[f.by], f));
}
const RPT_STOCK_HEADS = ['Serial number', 'Model', 'Size', 'New or pre-owned', 'Worth', 'Lot', 'Plant', 'Driver', 'Build step', 'Where it is', 'Ordered', 'Finished', 'Got to the lot'];
function rptStockExport() {
  v2Export('stock-report', RPT_STOCK_HEADS, rptStockData().map((r) => [r.id, r.model, r.size, r.cond, Number(r.worth).toFixed(2), r.lot, r.plant, r.driver, r.stage, r.status, v2Day(r.ordered), v2Day(r.finished), v2Day(r.delivered)]));
}
function rptStock() {
  const all = rptStockRows(), data = rptStockData(), worth = data.map((r) => Number(r.worth) || 0), sum = rptSum(data, 'worth');
  return `${v2Head('Stock report', 'Every building made for stock: at the plant, on a truck or on a lot.')}
    <p class="notice v2-note">Made from sample buildings. A sample building with no price gets a made-up worth.</p>
    <section class="card v2-bar v2-filters">
      ${rptPick('stock', 'status', 'Where it is', 'Anywhere', all.map((r) => r.status))}
      ${rptPick('stock', 'stage', 'Build step', 'All steps', phaseNames.filter((n) => all.some((r) => r.stage === n)), true)}
      ${rptPick('stock', 'lot', 'Lot', 'All lots', all.map((r) => [r.lotId, r.lot]))}
      ${rptPick('stock', 'plant', 'Plant', 'All plants', all.map((r) => r.plant))}
      ${rptPick('stock', 'driver', 'Driver', 'All drivers', all.map((r) => r.driver))}
      ${rptPick('stock', 'cond', 'New or pre-owned', 'Both', ['New', 'Pre-owned'])}
      <label class="field">Dates look at<select id="rpt-stock-by" onchange="RPT.stock.by=this.value;render()">${[['ordered', 'Day ordered'], ['finished', 'Day finished'], ['delivered', 'Day it got to the lot']].map(([v, n]) => `<option value="${v}" ${RPT.stock.by === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      ${rptDate('stock', 'from', 'From')}${rptDate('stock', 'to', 'To')}
      ${button('Export', 'rptStockExport()', 'secondary')}</section>
    <section class="v2-stats" id="rpt-stock-stats">${rptStat('Buildings', data.length)}${rptStat('Worth', v2Money(sum))}${rptStat('Smallest', data.length ? v2Money(Math.min(...worth)) : '-')}${rptStat('Average', data.length ? v2Money(sum / data.length) : '-')}${rptStat('Largest', data.length ? v2Money(Math.max(...worth)) : '-')}</section>
    <div class="rpt-charts" id="rpt-stock-charts">${rptYears('rpt-stock-years', 'Stock by year · how many and what they were worth', rptStockYears(data), 'This year follows the choices above. The years marked “sample” are made-up numbers, because the app has no buildings that old yet.')}
      ${rptBars('rpt-stock-where', 'By where it is · how many and what they are worth', rptCount(data, 'status', 'worth'), true)}
      ${rptBars('rpt-stock-lot', 'By lot', rptCount(data, 'lot', 'worth'), true)}${rptBars('rpt-stock-model', 'By model', rptCount(data, 'model', 'worth'), true)}</div>
    <section class="card" id="rpt-stock-table">${v2Table(RPT_STOCK_HEADS, data.map((r) => [esc(r.id), esc(r.model), esc(r.size), r.cond, v2Money(r.worth), esc(r.lot), esc(r.plant), esc(r.driver || '-'), r.stage, r.status, v2Day(r.ordered), v2Day(r.finished) || '-', v2Day(r.delivered) || '-']),
      data.length ? ['Total', data.length + ' buildings', '', '', v2Money(sum), '', '', '', '', '', '', '', ''] : null)}
      <p class="v2-hint">The dates on the buildings that sit on the Moncks Corner lot are made up. The lot list does not keep them yet.</p></section>
    ${opsNotes([], ['Only here so far: this report, its filters, its charts and its export. Turbo Assist has no stock report yet.', 'Rows come from the lot list (lots), the plant board (prUnits(), stock only) and Logistics (LG.units, kind “stock”). The driver comes from the load the building rides on (LG.loads).', 'The chart by year (rptStockYears()) counts this year from the rows on the page. The three years before it are made-up totals (RPT_YEARS) until real history is kept.'])}`;
}

/* ---------- 4. Plant report ---------- */
function rptPlantRows() {
  const out = prUnits().map((u) => {
    const s = u.src === 'sale' ? u.ref : null;
    return { id: u.id, serial: u.serial || '', model: rptModel(u.c, u.name), size: u.size, customer: u.customer || '', lotId: u.lotId, type: u.path === 'RTO' ? 'Rent-to-own' : u.path, price: s ? s.total : u.ref?.total || (typeof sskSum === 'function' && sskSum(u.c)) || rptWorth(u.size),
      stage: phaseNames[u.phase], phase: u.phase, hold: u.hold ? u.hold.reason : '', rush: !!(s && typeof ssmRush === 'function' && ssmRush(s)), driver: rptLoadOf(u.id)?.driver || '',
      ordered: s ? rptSaleDay(s) : new Date(u.at0 || u.since), approved: s ? (s.office?.approved ? new Date(s.office.approved.at) : null) : u.phase > 0 ? new Date(u.at0 || u.since) : null, finished: u.phase === PR_DONE ? new Date(u.since) : null,
      status: s ? OF_STAGE_NAME[ofStage(s)] : u.phase === 0 ? 'Waiting for the office' : 'Approved',
      ...rptDid(u.id, u.phase), roofKind: u.c?.roof || '', siding: u.c?.siding || '', sample: !!u.sample };
  });
  for (const p of RPT_PAST)
    out.push({ id: p[0], serial: p[0], model: p[2], size: p[1], customer: p[4], lotId: p[3], type: p[5], price: p[6], stage: phaseNames[PR_DONE], phase: PR_DONE, hold: '', rush: !!p[12], driver: p[10], ordered: rptAgo(p[7]), approved: rptAgo(p[7] - 1), finished: rptAgo(p[8]), status: 'Delivered',
      ...rptDid(p[0], PR_DONE), roofKind: rptHash(p[0]) % 3 ? 'Metal' : 'Shingle', siding: 'Basic groove', sample: true });
  return out.map((r) => ({ ...r, lot: lotById(r.lotId).town, plant: rptPlantName(r.lotId) }));
}
function rptPlantData() {
  const f = RPT.plant;
  return rptPlantRows().filter((r) => (!f.stage || r.stage === f.stage) && (!f.type || r.type === f.type) && (!f.build || r.build === f.build) && (!f.paint || r.paint === f.paint) && (!f.roof || r.roof === f.roof) && (!f.roofKind || r.roofKind === f.roofKind) && (!f.siding || r.siding === f.siding)
    && (!f.model || r.model === f.model) && (!f.customer || r.customer === f.customer) && (!f.lot || r.lotId === f.lot) && (!f.driver || r.driver === f.driver) && (!f.plant || r.plant === f.plant) && (!f.hold || (f.hold === 'yes') === !!r.hold) && (!f.status || r.status === f.status) && rptInDates(r[f.by], f));
}
const RPT_PLANT_HEADS = ['Serial number', 'Model', 'Size', 'Type', 'Customer', 'Lot', 'Build step', 'Rush', 'On hold', 'Built by', 'Painted by', 'Roofed by', 'Driver', 'Ordered', 'Approved', 'Finished', 'Price', 'Plant', 'Order status'];
function rptPlantExport() {
  v2Export('plant-report', RPT_PLANT_HEADS, rptPlantData().map((r) => [r.serial || r.id, r.model, r.size, r.type, r.customer, r.lot, r.stage, r.rush ? 'Rush' : '', r.hold, r.build, r.paint, r.roof, r.driver, v2Day(r.ordered), v2Day(r.approved), v2Day(r.finished), Number(r.price).toFixed(2), r.plant, r.status]));
}
function rptPlant() {
  const all = rptPlantRows(), data = rptPlantData(), done = data.filter((r) => r.finished), floor = data.filter((r) => r.phase > 0 && r.phase < PR_DONE), sum = rptSum(data, 'price');
  return `${v2Head('Plant report', 'Every building at the plant, and the ones it finished.')}
    <p class="notice v2-note">Made from sample buildings. The names of who built, painted and roofed are made up.</p>
    <section class="card v2-bar v2-filters">
      ${rptPick('plant', 'stage', 'Build step', 'All steps', phaseNames.filter((n) => all.some((r) => r.stage === n)), true)}
      ${rptPick('plant', 'type', 'Type', 'All', all.map((r) => r.type))}
      ${rptPick('plant', 'build', 'Built by', 'Anyone', all.map((r) => r.build))}
      ${rptPick('plant', 'paint', 'Painted by', 'Anyone', all.map((r) => r.paint))}
      ${rptPick('plant', 'roof', 'Roofed by', 'Anyone', all.map((r) => r.roof))}
      ${rptPick('plant', 'roofKind', 'Kind of roof', 'All', all.map((r) => r.roofKind))}
      ${rptPick('plant', 'siding', 'Kind of siding', 'All', all.map((r) => r.siding))}
      ${rptPick('plant', 'model', 'Model', 'All models', all.map((r) => r.model))}
      ${rptPick('plant', 'customer', 'Customer', 'Everyone', all.map((r) => r.customer))}
      ${rptPick('plant', 'lot', 'Lot', 'All lots', all.map((r) => [r.lotId, r.lot]))}
      ${rptPick('plant', 'driver', 'Driver', 'All drivers', all.map((r) => r.driver))}
      ${rptPick('plant', 'plant', 'Plant', 'All plants', all.map((r) => r.plant))}
      ${rptPick('plant', 'hold', 'On hold', 'Both', [['yes', 'On hold'], ['no', 'Not on hold']], true)}
      ${rptPick('plant', 'status', 'Order status', 'All', all.map((r) => r.status))}
      <label class="field">Dates look at<select id="rpt-plant-by" onchange="RPT.plant.by=this.value;render()">${[['finished', 'Day finished'], ['ordered', 'Day ordered'], ['approved', 'Day approved']].map(([v, n]) => `<option value="${v}" ${RPT.plant.by === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      ${rptDate('plant', 'from', 'From')}${rptDate('plant', 'to', 'To')}
      ${button('Export', 'rptPlantExport()', 'secondary')}</section>
    <section class="v2-stats" id="rpt-plant-stats">${rptStat('Buildings', data.length)}${rptStat('Being built now', floor.length)}${rptStat('Finished', done.length)}${rptStat('Rush', data.filter((r) => r.rush).length)}${rptStat('Price of all', v2Money(sum))}</section>
    <div class="rpt-charts" id="rpt-plant-charts">${rptCols('rpt-plant-weeks', 'Buildings finished each week', rptWeeks(done.map((r) => r.finished)), 'finished')}
      ${rptBars('rpt-plant-step', 'By build step', phaseNames.map((n) => [n, data.filter((r) => r.stage === n).length]).filter((x) => x[1]))}${rptBars('rpt-plant-type', 'By type', rptCount(data, 'type'))}
      ${rptBars('rpt-plant-lot', 'By lot', rptCount(data, 'lot'))}${rptBars('rpt-plant-model', 'By model', rptCount(data, 'model'))}</div>
    <section class="card" id="rpt-plant-table">${v2Table(RPT_PLANT_HEADS, data.map((r) => [esc(r.serial || 'No serial yet') + rptTag(r), esc(r.model), esc(r.size), r.type, esc(r.customer || '-'), esc(r.lot), r.stage, r.rush ? '<span class="pill amber">Rush</span>' : '-', esc(r.hold || '-'), esc(r.build || 'Not yet'), esc(r.paint || 'Not yet'), esc(r.roof || 'Not yet'), esc(r.driver || '-'), v2Day(r.ordered), v2Day(r.approved) || '-', v2Day(r.finished) || '-', v2Money(r.price), esc(r.plant), r.status]),
      data.length ? ['Total', data.length + ' buildings', '', '', '', '', '', '', '', '', '', '', '', '', '', '', v2Money(sum), '', ''] : null)}
      <p class="v2-hint">A name shows once the building reaches that step. Twelve made-up finished buildings (SMP-P01 to SMP-P12) are here so the weekly chart has something to show.</p></section>
    ${opsNotes([['The build steps', 'Turbo Assist’s plant board has the same nine steps (Manufacturing → Build pipeline → Plant Kanban).']], ['Only here so far: this report, its filters, its chart and its export. Turbo Assist has no plant report yet.', 'Rows come from prUnits(), the list the plant board draws. Who built, painted and roofed is kept by rptCrew() and can be changed on the Office order page.', 'The order status is the office’s own (ofStage()) for a customer order. A stock building is “Waiting for the office” until it is approved. The plant is the lot’s plant (lotPlant()). On hold comes from the plant board (PR.holds).'])}`;
}

/* ---------- 5. Deliveries report ---------- */
/* The newest thing that happened to a stop: the load was made, noted, started or finished, or the stop was reached or done. */
const rptDelTouched = (l, st) => { const t = Math.max(0, ...[l.made, l.startedAt, l.doneAt, st.arrived, st.done, ...(l.log || []).map((x) => x.at)].map((x) => Number(x) || 0)); return t ? new Date(t) : null; };
/* What a row of the deliveries report knows about its building beyond the load: the order (lgSale()), the build step
   (prUnits(), or finished once it has left the plant), the expected build date and dispatcher from the Office order
   page (ssoBuildDay(), ssoRec()), rush (ssmRush()) and the order price (ofTotals(), or a made-up worth for a sample). */
function rptDelMore(id, u, board) {
  const s = u.saleId ? lgSale(u) : null, pu = board.get(id), day = s && typeof ssoBuildDay === 'function' ? ssoBuildDay(s) : '';
  return { customer: u.customer || '', stage: pu ? phaseNames[pu.phase] : phaseNames[PR_DONE], rush: !!(s && typeof ssmRush === 'function' && ssmRush(s)), ordered: s ? rptSaleDay(s) : new Date((u.readyAt || Date.now()) - 16 * 864e5),
    buildDay: day ? new Date(day + 'T12:00:00') : null, disp: (s && typeof ssoRec === 'function' && ssoRec(s.id).dispatcher) || 'Not picked yet', price: s ? ofTotals(s).total : rptWorth(u.size || '') };
}
function rptDelRows() {
  const out = [], board = new Map(prUnits().map((x) => [x.id, x]));
  for (const l of LG.loads) {
    let legs = [], run = 0;
    try { legs = lgMiles(l).legs; } catch (e) { legs = []; }
    const labs = typeof v2LabelIds === 'function' ? v2LabelIds(l.id) : [];
    l.stops.forEach((st, i) => {
      run += legs[i] || 0;
      for (const id of st.units || []) {
        const u = lgUnit(id) || {}, isLot = lgStopIsLot(st), lot = isLot ? lgStopLot(st) : lotById(u.lotId);
        out.push({ id, load: l.id, date: st.done ? new Date(st.done) : l.date ? new Date(l.date + 'T12:00:00') : null, from: lgOriginName(l), to: isLot ? `${lot.town} lot` : `Home of ${u.customer || 'the customer'}`, lot: lot.town, state: lot.state, model: rptModel(null, u.name), size: u.size || '',
          kind: isLot ? 'To a lot' : 'To a home', miles: Math.round(run), driver: l.driver || 'Not picked yet', status: st.done ? 'Delivered' : LG_STATE[l.state] || l.state, labels: labs.map((x) => v2Label(x).name), labelIds: labs, sample: !!l.sample,
          ...rptDelMore(id, u, board), scheduled: l.date ? new Date(l.date + 'T12:00:00') : null, delivered: st.done ? new Date(st.done) : null, updated: rptDelTouched(l, st) });
      }
    });
  }
  for (const p of RPT_PAST) {
    const lot = lotById(p[3]);
    out.push({ id: p[0], load: '-', date: rptAgo(p[9]), from: 'ShedCor plant, Orangeburg', to: p[4] ? `Home of ${p[4]}` : `${lot.town} lot`, lot: lot.town, state: lot.state, model: p[2], size: p[1], kind: p[4] ? 'To a home' : 'To a lot', miles: p[11], driver: p[10], status: 'Delivered', labels: [], labelIds: [], sample: true,
      customer: p[4], stage: phaseNames[PR_DONE], rush: !!p[12], ordered: rptAgo(p[7]), buildDay: rptAgo(p[8]), disp: typeof SSO_DISPATCH === 'object' ? SSO_DISPATCH[rptHash(p[0]) % SSO_DISPATCH.length] : 'Not picked yet', price: p[6], scheduled: rptAgo(p[9]), delivered: rptAgo(p[9]), updated: rptAgo(p[9]) });
  }
  return out;
}
function rptDelData() {
  const f = RPT.del;
  return rptDelRows().filter((r) => (!f.driver || r.driver === f.driver) && (!f.kind || r.kind === f.kind) && (!f.label || r.labelIds.includes(f.label)) && (!f.status || r.status === f.status)
    && (!f.stage || r.stage === f.stage) && (!f.disp || r.disp === f.disp) && (!f.origin || r.from === f.origin) && (!f.toCust || (r.kind === 'To a home' && r.customer === f.toCust)) && (!f.toLot || (r.kind === 'To a lot' && r.lot === f.toLot)) && rptInDates(r.date, f));
}
const RPT_DEL_HEADS = ['Day', 'Load', 'Serial number', 'From', 'To', 'Lot', 'State', 'Model', 'Size', 'Kind', 'Miles (about)', 'Driver', 'Status', 'Labels', 'Build step', 'Rush', 'Day ordered', 'Day scheduled', 'Day delivered', 'Expected build date', 'Last updated', 'Dispatcher', 'Order price'];
function rptDelExport() {
  v2Export('deliveries-report', RPT_DEL_HEADS, rptDelData().map((r) => [v2Day(r.date), r.load, r.id, r.from, r.to, r.lot, r.state, r.model, r.size, r.kind, r.miles, r.driver, r.status, r.labels.join('; '), r.stage, r.rush ? 'Rush' : '', v2Day(r.ordered), v2Day(r.scheduled), v2Day(r.delivered), v2Day(r.buildDay), v2Day(r.updated), r.disp, Number(r.price).toFixed(2)]));
}
function rptDel() {
  const all = rptDelRows(), data = rptDelData(), miles = data.map((r) => r.miles), sum = miles.reduce((a, b) => a + b, 0), prices = data.map((r) => Number(r.price) || 0), psum = rptSum(data, 'price');
  const labs = typeof V2M === 'object' ? V2M.labels.list.filter((l) => all.some((r) => r.labelIds.includes(l.id))).map((l) => [l.id, l.name]) : [];
  return `${v2Head('Deliveries report', 'Every building on every load: where it went, who drove and how far.')}
    <p class="notice v2-note">Made from sample loads. Miles are a rough guess, not a real route. A sample building with no price gets a made-up worth.</p>
    <section class="card v2-bar v2-filters">
      ${rptPick('del', 'driver', 'Driver', 'All drivers', all.map((r) => r.driver))}
      ${rptPick('del', 'kind', 'Kind of delivery', 'Both', ['To a lot', 'To a home'])}
      ${rptPick('del', 'status', 'Status', 'All', Object.values(LG_STATE).filter((n) => all.some((r) => r.status === n)), true)}
      ${rptPick('del', 'label', 'Label', 'All labels', labs)}
      ${rptPick('del', 'stage', 'Build step', 'All steps', phaseNames.filter((n) => all.some((r) => r.stage === n)), true)}
      ${rptPick('del', 'disp', 'Dispatcher', 'Anyone', all.map((r) => r.disp))}
      ${rptPick('del', 'origin', 'Left from', 'Anywhere', all.map((r) => r.from))}
      ${rptPick('del', 'toCust', 'Went to a customer', 'Any customer', all.filter((r) => r.kind === 'To a home').map((r) => r.customer))}
      ${rptPick('del', 'toLot', 'Went to a lot', 'Any lot', all.filter((r) => r.kind === 'To a lot').map((r) => r.lot))}
      ${rptDate('del', 'from', 'From')}${rptDate('del', 'to', 'To')}
      ${button('Export', 'rptDelExport()', 'secondary')}</section>
    <section class="v2-stats" id="rpt-del-stats">${rptStat('Buildings moved', data.length)}${rptStat('Miles in all', sum.toLocaleString('en-US'))}${rptStat('Shortest trip', data.length ? Math.min(...miles) + ' miles' : '-')}${rptStat('Average trip', data.length ? Math.round(sum / data.length) + ' miles' : '-')}${rptStat('Longest trip', data.length ? Math.max(...miles) + ' miles' : '-')}
      ${rptStat('Smallest order', data.length ? v2Money(Math.min(...prices)) : '-')}${rptStat('Average order', data.length ? v2Money(psum / data.length) : '-')}${rptStat('Largest order', data.length ? v2Money(Math.max(...prices)) : '-')}</section>
    <div class="rpt-charts" id="rpt-del-charts">${rptCols('rpt-del-weeks', 'Buildings delivered each week', rptWeeks(data.filter((r) => r.status === 'Delivered').map((r) => r.date)), 'delivered')}
      ${rptBars('rpt-del-driver', 'By driver', rptCount(data, 'driver'))}${rptBars('rpt-del-state', 'By state', rptCount(data, (r) => V2_STATE[r.state] || r.state))}
      ${rptBars('rpt-del-kind', 'By kind of delivery', rptCount(data, 'kind'))}${rptBars('rpt-del-status', 'By status', rptCount(data, 'status'))}</div>
    <section class="card" id="rpt-del-table">${v2Table(RPT_DEL_HEADS, data.map((r) => [v2Day(r.date) || 'No day yet', esc(r.load), esc(r.id) + rptTag(r), esc(r.from), esc(r.to), esc(r.lot), r.state, esc(r.model), esc(r.size), r.kind, r.miles, esc(r.driver), r.status, r.labels.map(esc).join(', ') || '-', r.stage, r.rush ? '<span class="pill amber">Rush</span>' : '-', v2Day(r.ordered) || '-', v2Day(r.scheduled) || '-', v2Day(r.delivered) || '-', v2Day(r.buildDay) || '-', v2Day(r.updated) || '-', esc(r.disp), v2Money(r.price)]),
      data.length ? ['Total', '', data.length + ' buildings', '', '', '', '', '', '', '', sum.toLocaleString('en-US'), '', '', '', '', '', '', '', '', '', '', '', v2Money(psum)] : null)}
      <p class="v2-hint">Miles are counted from where the load starts to that stop. Twelve made-up past deliveries (SMP-P01 to SMP-P12) are here so the weekly chart has something to show.</p></section>
    ${opsNotes([['Loads and stops', 'Turbo Assist keeps a logistics route with its stops; a unit must be marked ready to deliver before it can ride (<code>assertUnitEligibleForLogisticsRoute</code>).']], ['Only here so far: this report, its filters, its charts and its export. Turbo Assist has no deliveries report yet.', 'Rows come from LG.loads and LG.units. Miles come from lgMiles(). Labels are the ones put on a load in Logistics (v2LabelIds()).', 'The build step comes from the plant board (prUnits()); a building that has left the plant is finished. Rush (ssmRush()), the expected build date and the dispatcher (ssoBuildDay(), ssoRec()) come from the customer’s order when the building has one (lgSale()). “Last updated” is the newest note or step on the load. The order price is the order’s total before tax (ofTotals()), or a made-up worth for a sample building.'])}`;
}

/* ---------- 6. Lot totals ---------- */
function rptLotRows() {
  const rows = v2Rows(), now = v2Ym(new Date()), d = new Date();
  d.setDate(1); d.setMonth(d.getMonth() - 1);
  const last = v2Ym(d);
  return LOTS.map((l) => {
    const mine = rows.filter((r) => r.lotId === l.id), live = mine.filter((r) => r.stage !== 'cancelled'), m = (ym) => live.filter((r) => v2Ym(r.ordered) === ym), who = rptCount(mine, 'who')[0];
    const rule = typeof ssrLot === 'function' ? ssrLot(l.id) : {};
    return { id: l.id, lot: l.town, state: l.state, who: who ? who[0] : 'Nobody yet', co: rule.rtoCo || (OF.set.rtoCos.length === 1 ? OF.set.rtoCos[0] : 'The office picks'), all: mine.length, nNow: m(now).length, nLast: m(last).length, sNow: rptSum(m(now), 'sub'), sLast: rptSum(m(last), 'sub'),
      sales: rptSum(live, 'sub'), builds: live.filter((r) => r.otype === 'Custom build').length, lotSales: live.filter((r) => r.otype === 'Off the lot').length, cancelled: mine.filter((r) => r.stage === 'cancelled').length, orders: mine };
  }).sort((a, b) => b.sNow - a.sNow || b.all - a.all || a.lot.localeCompare(b.lot));
}
const RPT_LOT_HEADS = ['Lot', 'State', 'Main salesperson', 'Rent-to-own company', 'All orders', 'Orders this month', 'Orders last month', 'Sales this month', 'Sales last month'];
function rptLotExport() {
  v2Export('lot-totals', RPT_LOT_HEADS, rptLotRows().map((b) => [b.lot, b.state, b.who, b.co, b.all, b.nNow, b.nLast, b.sNow.toFixed(2), b.sLast.toFixed(2)]));
}
function rptLots() {
  const data = rptLotRows(), one = data.find((b) => b.id === RPT.lots.lot) || data[0], tot = (k) => data.reduce((n, b) => n + b[k], 0);
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1);
  const cell = (name, v, sub, cls = '') => `<div class="ssm-cell ${cls}"><small>${name}</small><b>${v}</b><span>${sub}</span></div>`;
  return `${v2Head('Lot totals', 'What each lot sold this month and last month.')}
    <p class="notice v2-note">Made from sample orders. ${v2MonthName(v2Ym(new Date()))} is this month. ${v2MonthName(v2Ym(d))} is last month.</p>
    <section class="card v2-bar">${button('Export', 'rptLotExport()', 'secondary')}</section>
    <section class="card" id="rpt-lot-table"><h2>Every lot</h2>${v2Table(RPT_LOT_HEADS, data.map((b) => [`<button type="button" class="v2-link" data-lot="${b.id}" onclick="RPT.lots.lot='${b.id}';render()">${esc(b.lot)}</button>`, b.state, esc(b.who), esc(b.co), b.all, b.nNow, b.nLast, v2Money(b.sNow), v2Money(b.sLast)]),
      ['Total', '', '', '', tot('all'), tot('nNow'), tot('nLast'), v2Money(tot('sNow')), v2Money(tot('sLast'))])}
      <p class="v2-hint">Sales are before tax. Cancelled orders are left out of the sales. The main salesperson is the one with the most orders at that lot. Press a lot’s name to see its orders below.</p></section>
    <section class="card" id="rpt-lot-one"><h2>One lot’s orders</h2>
      <label class="field v2-pick">Lot<select id="rpt-lots-lot" onchange="RPT.lots.lot=this.value;render()">${data.slice().sort((a, b) => a.lot.localeCompare(b.lot)).map((b) => `<option value="${b.id}" ${b.id === one.id ? 'selected' : ''}>${esc(b.lot)}, ${b.state}</option>`).join('')}</select></label>
      <div class="ssm-strip flat" id="rpt-lot-strip">${cell('Total sales', money(one.sales), `${one.builds + one.lotSales} ${one.builds + one.lotSales === 1 ? 'order' : 'orders'}`, 'total')}${cell('New builds', one.builds, 'built to order')}${cell('Lot sales', one.lotSales, 'sold off the lot')}${cell('Cancelled', one.cancelled, 'not counted in sales')}</div>
      ${v2Table(['Order', 'Customer', 'Status', 'Ordered', 'Type', 'Salesperson', 'Before tax'], one.orders.map((r) => [esc(r.id), esc(r.customer), OF_STAGE_NAME[r.stage], v2Day(r.ordered), `${esc(r.type)}<br><small>${r.path}</small>`, esc(r.who), v2Money(r.sub)]))}</section>
    ${opsNotes([], ['Only here so far: these totals and the export. Turbo Assist’s daily digest counts leads by salesperson, not orders by lot.', 'Rows come from v2Rows() (S.sales through ofTotals() and saleLot()). The rent-to-own company is the lot’s own pick in Settings, Rules (ssrLot()), or the company’s only one.'])}`;
}

/* ---------- Wiring ---------- */
V2_REPORTS.push(['stock', 'Stock', () => rptStock()], ['plant', 'Plant', () => rptPlant()], ['deliv', 'Deliveries', () => rptDel()], ['lots', 'Lot totals', () => rptLots()]);
{
  const baseRows = v2Rows;
  v2Rows = function () {
    const by = new Map(S.sales.map((s) => [s.id, s]));
    return baseRows.apply(this, arguments).map((r) => {
      const s = by.get(r.id);
      if (!s) return r;
      const t = ofTotals(s), pays = (s.money?.payments || []).filter((p) => !p.refunded), kind = typeof ssmKind === 'function' ? ssmKind(s) : ofRto(s) ? 'rto' : 'cash';
      return { ...r, ordered: rptSaleDay(s) || r.ordered, serial: s.invoice?.serial || (s.path === 'lot' ? lots[s.lot]?.id || '' : ''), model: rptModel(s.c), size: s.c.size, who: s.agent || 'Not recorded', co: kind === 'rto' ? ofRtoName(s) : kind === 'finance' ? 'Finance company' : '',
        promo: s.c?.promo?.code || '', down: pays[0] ? Number(pays[0].amount) || 0 : 0, owed: Math.max(0, v2Cents(t.total - t.paid)), cond: rptUsed(s) ? 'Pre-owned' : 'New', otype: r.path };
    });
  };
  const baseData = v2SalesData;
  v2SalesData = function () {
    const f = RPT.sales;
    return baseData.apply(this, arguments).filter((r) => (!f.otype || r.otype === f.otype) && (!f.model || r.model === f.model) && (!f.state || r.ship === f.state) && (!f.who || r.who === f.who) && (!f.cond || r.cond === f.cond) && (!f.co || r.co === f.co));
  };
  const baseTax = v2Tax;
  v2Tax = function () {
    return toBefore(baseTax.apply(this, arguments), '<section class="card"><h2>Delivered to another state</h2>', rptTaxBox());
  };
}
render();
