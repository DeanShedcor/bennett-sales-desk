/* Dashboard and people (things ShedSuite has that this app did not). Loaded last; it wraps what is there.
   1. This month at a glance (Office): four number tiles, orders by day and a ring of order types.
      Rows come from v2Rows() (S.sales through ofTotals(), ofStage() and saleLot()). A short band of the same
      numbers sits under the Office to-do list: wraps OPS_SCREENS.office (officeHome()).
   2. Salespeople: one list with lots, leads and this month's sales, and one page for each person with
      "this person's orders". People come from the orders (s.agent) and from Users and permissions (AD.users).
   3. Customers: every customer once, and "this person's orders". Also linked from the Customer card on the
      Office order page: wraps OPS_SCREENS['of-order'] (officeOrder()).
   4. Rent-to-own companies (OF.set.rtoCos, ofRtoName()) with their contracts, lots and orders, and a list of
      finance companies.
   5. A "Read only" switch on a person: wraps adAccess(), so every Edit they have works as Read only.
   Turbo Assist has no dashboard, salesperson list, customer list or company pages like these yet.
   Every item here is a feature the product still has to accept. Every person and number is made up. */
const PPL = {
  back: 0, rep: null, cust: null, co: null, coKind: 'rto', from: 'of-settings',
  /* Typed-in details. A company's phone, fax, email and address start empty. */
  reps: {}, co_: {},
  fin: [{ id: 'f1', name: 'Sample Finance Co', phone: '(843) 555-0170', fax: '(843) 555-0171', email: 'office@samplefinance.example.com', address: '200 Sample Street, Sampletown, SC 29000', sample: true }],
  finSeq: 1,
  /* Made-up earlier orders, so two customers have more than one order to show. */
  past: [
    { id: 'SMP-C01', customer: 'Morgan Avery', building: '8x12 Basic Utility', type: 'Cash purchase', lotId: 'moncks-corner', amount: 3420, days: 410 },
    { id: 'SMP-C02', customer: 'Dana Whitfield', building: '10x16 Classic Utility', type: 'Rent-to-own', lotId: 'statesboro', amount: 5810, days: 236 },
  ],
};
const PPL_COLOR = { build: '#257de0', lot: '#f47230' };
const pplMonthOf = (back = 0) => { const d = new Date(); d.setDate(1); d.setHours(12, 0, 0, 0); d.setMonth(d.getMonth() - back); return d; };
const pplIn = (d, back = 0) => !!d && v2Ym(d) === v2Ym(pplMonthOf(back));
const pplMonthName = (back = 0) => pplMonthOf(back).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const pplUsd = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
const pplKey = (name) => String(name || '').trim().toLowerCase();
const pplCanSet = () => typeof adCan !== 'function' || adCan('settings');
const pplLotName = (id) => lotById(id)?.town || id;
const pplBack = (page, name) => `<button class="link backlink" onclick="go('${page}')">${icon('back', 18)} ${name}</button>`;
const pplCell = (name, v, sub = '', cls = '') => `<div class="ssm-cell ${cls}"><small>${name}</small><b>${v}</b><span>${sub}</span></div>`;
const pplFact = (name, v) => `<div><small>${name}</small><b>${v || 'Not typed in yet'}</b></div>`;
const pplTable = (id, heads, rows, none = 'Nothing here yet.') => `<div class="v2-scroll"><table class="rpt-table ppl-table" id="${id}"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${heads.length}">${none}</td></tr>`}</tbody></table></div>`;
const pplSample = (on) => (on ? ' <span class="pill ghost">Sample</span>' : '');

/* ---------- The people and companies behind the numbers ---------- */
/* Every order a customer has: the live ones, the made-up delivered ones (SSM.sample, RPT_PAST) and two made-up old ones. */
function pplCustomers() {
  const m = new Map();
  const add = (name, o) => { if (!name) return; const k = pplKey(name), c = m.get(k) || { key: k, name, phone: '', email: '', orders: [] }; c.orders.push(o); m.set(k, c); };
  for (const r of v2Rows()) add(r.customer, { id: r.id, day: r.ordered, building: `${r.size} ${r.model}`, type: r.type, lot: r.lot, amount: r.sub, owed: r.stage === 'cancelled' ? 0 : r.owed, status: OF_STAGE_NAME[r.stage], live: true, cancelled: r.stage === 'cancelled' });
  for (const x of SSM.sample) add(x.customer, { id: x.id, day: new Date(ssmAgo(x.days + 21)), building: x.building, type: SSM_KIND[x.kind], lot: pplLotName(x.lotId), amount: x.total, owed: Math.round((x.total - x.pays.reduce((n, p) => n + p[0], 0)) * 100) / 100, status: 'Delivered', sample: true });
  for (const p of RPT_PAST) add(p[4], { id: p[0], day: rptAgo(p[7]), building: `${p[1]} ${p[2]}`, type: p[5], lot: pplLotName(p[3]), amount: p[6], owed: 0, status: 'Delivered', sample: true });
  for (const x of PPL.past) add(x.customer, { id: x.id, day: rptAgo(x.days), building: x.building, type: x.type, lot: pplLotName(x.lotId), amount: x.amount, owed: 0, status: 'Delivered', sample: true });
  for (const s of S.sales) {
    const c = m.get(pplKey(s.customer));
    if (!c || typeof ssoCust !== 'function' || !OF_STAGE[s.status]) continue;
    const info = ssoCust(s);
    c.phone ||= info.phone; c.email ||= info.email;
  }
  return [...m.values()].map((c) => {
    const days = c.orders.map((o) => o.day).filter(Boolean).sort((a, b) => a - b), live = c.orders.filter((o) => !o.cancelled);
    c.orders.sort((a, b) => (b.day || 0) - (a.day || 0));
    return { ...c, first: days[0] || null, last: days[days.length - 1] || null, total: v2Cents(live.reduce((n, o) => n + o.amount, 0)), owed: v2Cents(live.reduce((n, o) => n + o.owed, 0)) };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
/* The salesperson the Sales desk's own leads belong to: the one with the most orders at that lot. */
function pplDeskRep() {
  return rptCount(v2Rows().filter((r) => r.lotId === DESK_LOT && r.who !== 'Not recorded'), 'who')[0]?.[0] || '';
}
function pplReps() {
  const m = new Map(), desk = pplDeskRep();
  const get = (name) => m.get(name) || (m.set(name, { name, lots: new Set(), orders: [], user: null }), m.get(name));
  for (const r of v2Rows()) { if (!r.who || r.who === 'Not recorded') continue; const p = get(r.who); p.orders.push(r); p.lots.add(r.lotId); }
  for (const u of AD.users) {
    if (u.kind !== 'user' || !u.roles.some((x) => /^sales_/.test(x)) || !['active', 'invited'].includes(u.status)) continue;
    const p = get(u.name);
    p.user = u;
    if (Array.isArray(u.lots)) u.lots.filter((l) => !l.startsWith('plant:')).forEach((l) => p.lots.add(l));
  }
  return [...m.values()].map((p) => {
    const set = PPL.reps[p.name] || {}, h = rptHash(p.name), live = p.orders.filter((r) => r.stage !== 'cancelled'), now = live.filter((r) => pplIn(r.ordered)), last = live.filter((r) => pplIn(r.ordered, 1));
    const mine = p.name === desk, leadsNow = mine ? leadData.length : h % 4, leadsLast = 1 + (h % 5);
    return { name: p.name, user: p.user, title: p.user ? p.user.title : 'Salesperson', lots: [...p.lots], orders: p.orders.slice().sort((a, b) => (b.ordered || 0) - (a.ordered || 0)),
      email: set.email ?? p.user?.email ?? p.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com', phone: set.phone ?? `(843) 555-01${String(10 + (h % 90))}`,
      leadsAll: leadsNow + leadsLast + (h % 7), leadsNow, leadsLast, realLeads: mine, nNow: now.length, sNow: rptSum(now, 'sub'), nLast: last.length, sLast: rptSum(last, 'sub'), nAll: live.length, sAll: rptSum(live, 'sub') };
  }).sort((a, b) => b.sNow - a.sNow || b.nAll - a.nAll || a.name.localeCompare(b.name));
}
/* Rent-to-own companies and finance companies, each with the orders that went to them. */
function pplCompanies(kind) {
  const rows = v2Rows(), onlyOne = OF.set.rtoCos.length === 1;
  const list = kind === 'rto' ? OF.set.rtoCos.map((name) => ({ id: name, name, ...(PPL.co_[name] || {}) })) : PPL.fin;
  return list.map((c) => {
    const orders = [];
    for (const r of rows) {
      const s = S.sales.find((x) => x.id === r.id), k = s ? ssmKind(s) : '';
      if ((kind === 'rto' && k === 'rto' && r.co === c.name) || (kind === 'fin' && k === 'finance' && (PPL.fin.length === 1 || r.co === c.name)))
        orders.push({ id: r.id, customer: r.customer, day: r.ordered, type: r.otype === 'Off the lot' ? 'Lot sale' : 'New build', amount: r.sub, owed: r.stage === 'cancelled' ? 0 : r.owed, lot: r.lot, status: OF_STAGE_NAME[r.stage], live: true, cancelled: r.stage === 'cancelled' });
    }
    for (const x of SSM.sample) if (x.co === c.name && x.kind === (kind === 'rto' ? 'rto' : 'finance'))
      orders.push({ id: x.id, customer: x.customer, day: new Date(ssmAgo(x.days + 21)), type: 'New build', amount: x.total, owed: Math.round((x.total - x.pays.reduce((n, p) => n + p[0], 0)) * 100) / 100, lot: pplLotName(x.lotId), status: 'Delivered', sample: true });
    orders.sort((a, b) => (b.day || 0) - (a.day || 0));
    const live = orders.filter((o) => !o.cancelled);
    const lots = kind === 'rto' ? LOTS.filter((l) => (typeof ssrLot === 'function' && ssrLot(l.id).rtoCo === c.name) || (onlyOne && !(typeof ssrLot === 'function' && ssrLot(l.id).rtoCo))) : [];
    return { ...c, kind, orders, lots, nAll: live.length, nNow: live.filter((o) => pplIn(o.day)).length, owed: v2Cents(live.reduce((n, o) => n + o.owed, 0)) };
  });
}

/* ---------- 1. This month at a glance ---------- */
function pplDashData(back = PPL.back) {
  const rows = v2Rows().filter((r) => r.stage !== 'cancelled' && pplIn(r.ordered, back)).sort((a, b) => a.ordered - b.ordered), custs = pplCustomers(), reps = pplReps();
  return { rows, sales: rptSum(rows, 'sub'), builds: rows.filter((r) => r.otype !== 'Off the lot').length, lotSales: rows.filter((r) => r.otype === 'Off the lot').length,
    leads: reps.reduce((n, p) => n + (back ? p.leadsLast : p.leadsNow), 0), custNew: custs.filter((c) => pplIn(c.first, back)).length, custAll: custs.length };
}
/* One bar for each day of the month, new builds below and lot sales on top. The table under it has every order. */
function pplDayChart(d, back) {
  const first = pplMonthOf(back), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), days = Array.from({ length: n }, () => [0, 0]);
  for (const r of d.rows) days[r.ordered.getDate() - 1][r.otype === 'Off the lot' ? 1 : 0]++;
  const top = Math.max(1, ...days.map((x) => x[0] + x[1])), step = [1, 2, 5, 10, 20, 50].find((s) => top / s <= 4) || 100, max = Math.ceil(top / step) * step;
  const W = 720, H = 230, L = 30, B = 30, T = 18, ph = H - B - T, slot = (W - L - 6) / n, bw = Math.min(16, slot * 0.66), y = (v) => T + ph - (v / max) * ph, mon = first.toLocaleDateString('en-US', { month: 'short' });
  let g = '';
  for (let v = 0; v <= max; v += step) g += `<line x1="${L}" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}" class="ssm-grid"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="ssm-ax">${v}</text>`;
  days.forEach(([a, b], i) => {
    const x = L + slot * i + (slot - bw) / 2, day = i + 1;
    let base = 0;
    [[a, 'build', 'new builds'], [b, 'lot', 'lot sales']].filter((p) => p[0] > 0).forEach(([v, k, word], j, parts) => {
      const y1 = y(base + v), h = Math.max(1, y(base) - y1 - (j ? 2 : 0)), r = j === parts.length - 1 ? Math.min(3, h) : 0;
      g += `<path d="M${x},${y1 + h}V${y1 + r}a${r},${r} 0 0 1 ${r},-${r}H${x + bw - r}a${r},${r} 0 0 1 ${r},${r}V${y1 + h}Z" fill="${PPL_COLOR[k]}" class="ppl-daybar" data-day="${day}" data-kind="${k}"><title>${mon} ${day}: ${v} ${word}</title></path>`;
      base += v;
    });
    if (a + b > 0) g += `<text x="${x + bw / 2}" y="${y(a + b) - 5}" text-anchor="middle" class="ssm-val">${a + b}</text>`;
    if (day === 1 || day % 5 === 0 || day === n) g += `<text x="${x + bw / 2}" y="${H - 10}" text-anchor="middle" class="ssm-ax">${day}</text>`;
  });
  return `<section class="card ppl-chart wide" id="ppl-days"><h2>Orders each day</h2>
    <div class="ssm-legend"><span><i class="ssm-dot" style="background:${PPL_COLOR.build}"></i>New builds</span><span><i class="ssm-dot" style="background:${PPL_COLOR.lot}"></i>Lot sales</span></div>
    <div class="ssm-plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart: orders each day of ${pplMonthName(back)}. ${d.builds} new builds and ${d.lotSales} lot sales. The table below has every order.">${g}</svg></div>
    <p class="v2-hint">One bar for each day of ${pplMonthName(back)}. The number on a bar is how many orders came in that day.</p></section>`;
}
/* A ring split into new builds and lot sales. Both numbers are written beside it. */
function pplRing(d, back) {
  const total = d.builds + d.lotSales, R = 56, C = 2 * Math.PI * R, parts = [['build', 'New builds', d.builds], ['lot', 'Lot sales', d.lotSales]];
  let at = 0, arcs = '';
  for (const [k, , v] of parts) {
    if (!v) continue;
    const len = (v / total) * C, gap = total && v < total ? 3 : 0;
    arcs += `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${PPL_COLOR[k]}" stroke-width="22" stroke-dasharray="${Math.max(0.1, len - gap)} ${C}" stroke-dashoffset="${-at}" transform="rotate(-90 80 80)" class="ppl-arc" data-kind="${k}"><title>${k === 'build' ? 'New builds' : 'Lot sales'}: ${v}</title></circle>`;
    at += len;
  }
  const pct = (v) => (total ? Math.round((v / total) * 100) : 0);
  return `<section class="card ppl-chart" id="ppl-ring"><h2>Order types</h2>
    <div class="ppl-ringrow"><svg viewBox="0 0 160 160" role="img" aria-label="Ring chart: ${d.builds} new builds and ${d.lotSales} lot sales in ${pplMonthName(back)}.">
      <circle cx="80" cy="80" r="${R}" fill="none" stroke="var(--line)" stroke-width="22"/>${arcs}
      <text x="80" y="80" text-anchor="middle" class="ppl-ringnum">${total}</text><text x="80" y="98" text-anchor="middle" class="ssm-ax">${total === 1 ? 'order' : 'orders'}</text></svg>
      <ul class="ppl-ringlist">${parts.map(([k, name, v]) => `<li data-kind="${k}"><i class="ssm-dot" style="background:${PPL_COLOR[k]}"></i><span>${name}</span><b>${v}</b><small>${pct(v)}%</small></li>`).join('')}</ul></div>
    <p class="v2-hint">A new build is built to order. A lot sale is a building sold off a lot.</p></section>`;
}
function pplDash() {
  const back = PPL.back, d = pplDashData(back), word = back ? 'last month' : 'this month';
  const kpi = (id, n, text, fn) => `<button type="button" class="kpi" id="${id}" onclick="${fn}"><strong>${n}</strong><span>${text}</span></button>`;
  return `${pplBack('office', 'To do')}${head('Office · all ' + LOTS.length + ' lots', 'This month at a glance.', 'Leads, sales and customers for the month, with orders by day.')}
    <div class="chiprow ops-tabs" id="ppl-dash-tabs"><button type="button" class="chipbtn${back ? '' : ' on'}" onclick="openDash(0)">This month · ${pplMonthName(0)}</button><button type="button" class="chipbtn${back ? ' on' : ''}" onclick="openDash(1)">Last month · ${pplMonthName(1)}</button></div>
    <div class="today ops-tiles ppl-tiles" id="ppl-tiles">
      ${kpi('ppl-t-leads', d.leads, `leads ${word}`, "openPeople('of-reps','of-dash')")}
      ${kpi('ppl-t-sales', pplUsd(d.sales), `sales ${word}, before tax`, `openSalesMonth(${back})`)}
      ${kpi('ppl-t-new', d.custNew, `new customers ${word}`, "openPeople('of-custs','of-dash')")}
      ${kpi('ppl-t-all', d.custAll, 'customers in all', "openPeople('of-custs','of-dash')")}</div>
    <p class="v2-hint">Press a number to see what is behind it. Made from sample orders. Leads for the ${esc(lotById(DESK_LOT)?.town || 'Sales desk')} lot are the ones on the Sales desk. Leads for the other lots are made up.</p>
    <div class="ppl-charts">${pplDayChart(d, back)}${pplRing(d, back)}</div>
    <section class="card" id="ppl-dash-orders"><h2>Orders ${word}</h2>
      ${pplTable('ppl-dash-table', ['Order', 'Customer', 'Day ordered', 'Type', 'Lot', 'Salesperson', 'Before tax'], d.rows.map((r) => [`<button type="button" class="v2-link" onclick="ofOpen('${r.id}')">${esc(r.id)}</button>`, esc(r.customer), v2Day(r.ordered), r.otype === 'Off the lot' ? 'Lot sale' : 'New build', esc(r.lot), esc(r.who), v2Money(r.sub)]), `No orders ${word}.`)}
      <p class="v2-hint">Cancelled orders are left out. The day ordered follows the sale date when the office changes it on the order page.</p></section>
    ${opsNotes([], ['Only here so far: these tiles and both charts. Turbo Assist has no dashboard like this yet.', 'Rows come from v2Rows() (S.sales through ofTotals(), ofStage() and saleLot()). “Sales, before tax” opens the Sales report (v2Sales()) for the same month.', 'Leads come from leadData for the Sales desk’s lot. Other lots’ lead counts are made up in ss-people.js.'])}`;
}
function openDash(back) { PPL.back = back ? 1 : 0; S.page === 'of-dash' ? render() : go('of-dash'); }
function openSalesMonth(back = 0) {
  const d = pplMonthOf(back), iso = (x) => x.toLocaleDateString('en-CA');
  Object.assign(V2.rep, { status: '', by: 'ordered', from: iso(new Date(d.getFullYear(), d.getMonth(), 1)), to: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)) });
  V2.tab = 'sales';
  go('of-reports');
}
function openPeople(page, from) { PPL.from = from || 'of-settings'; go(page); }
/* The band under the Office to-do list. */
function pplBand() {
  const d = pplDashData(0);
  return `<section class="ppl-band" id="ppl-band" aria-label="This month so far"><div class="ppl-bandhead"><h2>This month so far</h2>${button('See this month at a glance', 'openDash(0)', 'secondary small')}</div>
    <div class="ssm-strip flat">${pplCell('Sales, before tax', pplUsd(d.sales), `${d.rows.length} ${d.rows.length === 1 ? 'order' : 'orders'}`, 'total')}${pplCell('New builds', d.builds, 'built to order')}${pplCell('Lot sales', d.lotSales, 'sold off a lot')}${pplCell('New customers', d.custNew, `${d.custAll} in all`)}</div></section>`;
}

/* ---------- 2. Salespeople ---------- */
const PPL_REP_HEADS = ['Name', 'Email', 'Phone', 'Lots', 'All leads', 'Leads this month', 'Sales this month', 'Money this month'];
function pplRepsExport() {
  v2Export('salespeople', PPL_REP_HEADS, pplReps().map((p) => [p.name, p.email, p.phone, p.lots.map(pplLotName).join('; '), p.leadsAll, p.leadsNow, p.nNow, p.sNow.toFixed(2)]));
}
function pplRepsPage() {
  const list = pplReps(), back = PPL.from === 'of-dash' ? pplBack('of-dash', 'This month') : pplBack('of-settings', 'Settings'), sum = (k) => list.reduce((n, p) => n + p[k], 0);
  const may = typeof adCan === 'function' && adCan('users') && adIsOwner();
  return `${back}${head('Office · people', 'Salespeople.', 'Everyone who sells, their lots, and what they did this month.')}
    <section class="card v2-bar">${may ? button('Add a salesperson', 'pplRepAdd()') : ''}${button('Export', 'pplRepsExport()', 'secondary')}</section>
    <div class="ssm-strip flat" id="ppl-rep-strip">${pplCell('Salespeople', list.length, 'on this list', 'total')}${pplCell('Leads this month', sum('leadsNow'), `${sum('leadsAll')} in all`)}${pplCell('Sales this month', sum('nNow'), 'orders')}${pplCell('Money this month', pplUsd(sum('sNow')), 'before tax')}</div>
    <section class="card" id="ppl-reps"><h2>Every salesperson</h2>
      ${pplTable('ppl-rep-table', PPL_REP_HEADS, list.map((p) => [`<button type="button" class="v2-link" data-rep="${esc(p.name)}" onclick='openRep(${esc(JSON.stringify(p.name))})'>${esc(p.name)}</button>${p.user?.status === 'invited' ? ' <span class="pill amber">Invited</span>' : ''}`, esc(p.email), esc(p.phone), esc(p.lots.map(pplLotName).join(', ') || 'No lot yet'), p.leadsAll, p.leadsNow, p.nNow, v2Money(p.sNow)]))}
      <p class="v2-hint">Money is before tax, and cancelled orders are left out. Press a name to see that person’s orders. Every person, email and phone number here is made up.</p></section>
    ${opsNotes([['Leads by salesperson', 'Turbo Assist’s daily digest counts leads for each salesperson.'], ['Adding a person', 'Tenant admin, invite and approve (<code>AdminInviteUserBlock</code>). “Add a salesperson” opens adAddForm() with the Sales rep role picked.']], ['Only here so far: one list of salespeople with this month’s sales and money, and the export.', 'People come from the orders (s.agent on S.sales) and from AD.users with a sales role. Sales and money come from v2Rows().'])}`;
}
function pplRepAdd() {
  adAddForm();
  const r = document.getElementById('ad-r');
  if (r) r.value = 'sales_rep';
}
function openRep(name) { PPL.rep = name; go('of-rep'); }
function pplRepPage() {
  const p = pplReps().find((x) => x.name === PPL.rep);
  if (!p) return `${pplBack('of-reps', 'Salespeople')}<p>This person is not on the list.</p>`;
  const key = esc(JSON.stringify(p.name));
  return `${pplBack('of-reps', 'Salespeople')}${head(esc(p.title || 'Salesperson'), esc(p.name), esc(p.lots.map(pplLotName).join(', ') || 'No lot yet'))}
    <div class="ssm-strip flat" id="ppl-rep-nums">${pplCell('Sales this month', p.nNow, pplUsd(p.sNow) + ' before tax', 'total')}${pplCell('Sales last month', p.nLast, pplUsd(p.sLast) + ' before tax')}${pplCell('Leads this month', p.leadsNow, `${p.leadsAll} in all`)}${pplCell('All orders', p.nAll, pplUsd(p.sAll) + ' before tax')}</div>
    <section class="panel" id="ppl-rep-who"><div class="panelhead"><h2>How to reach them</h2>${pplCanSet() ? `<button type="button" class="secondary small" id="ppl-rep-edit" onclick='pplRepForm(${key})'>Edit</button>` : ''}</div>
      <div class="sso-facts">${pplFact('Email', esc(p.email))}${pplFact('Phone', esc(p.phone))}${pplFact('Lots', esc(p.lots.map(pplLotName).join(', ')))}</div>
      ${p.user ? `<p class="source">This person can sign in. <button type="button" class="v2-link" onclick="adOpen('${p.user.id}')">See what they can open and change</button></p>` : '<p class="source">This name comes from the orders. They are not in Users and permissions yet.</p>'}</section>
    <section class="card" id="ppl-rep-orders"><h2>This person’s orders</h2>
      ${pplTable('ppl-rep-order-table', ['Order', 'Customer', 'Day ordered', 'Building', 'Type', 'Lot', 'Before tax', 'Status'], p.orders.map((r) => [`<button type="button" class="v2-link" onclick="ofOpen('${r.id}')">${esc(r.id)}</button>`, esc(r.customer), v2Day(r.ordered), esc(`${r.size} ${r.model}`), esc(r.type), esc(r.lot), v2Money(r.sub), OF_STAGE_NAME[r.stage]]), 'No orders yet.')}</section>
    ${opsNotes([], ['Only here so far: a page for one salesperson with their orders. Rows come from v2Rows(), matched on the salesperson’s name (s.agent).'])}`;
}
function pplRepForm(name) {
  const p = pplReps().find((x) => x.name === name);
  if (!p) return;
  modal(`Reach ${esc(p.name)}`, `<div class="fields"><label>Email<input id="ppl-r-email" type="email" maxlength="80" value="${esc(p.email)}"></label><label>Phone<input id="ppl-r-phone" maxlength="20" value="${esc(p.phone)}"></label></div>
    <p class="source">This page is public. Use made-up details here.</p><div class="actions">${button('Save', `pplRepSave(${esc(JSON.stringify(name))})`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function pplRepSave(name) {
  PPL.reps[name] = { email: $('#ppl-r-email').value.trim(), phone: $('#ppl-r-phone').value.trim() };
  closeModal();
  render();
  toast('Saved.');
}

/* ---------- 3. Customers and "this person's orders" ---------- */
const PPL_CUST_HEADS = ['Customer', 'Phone', 'Email', 'Orders', 'First order', 'Last order', 'Total before tax', 'Still owed'];
function pplCustExport() {
  v2Export('customers', PPL_CUST_HEADS, pplCustomers().map((c) => [c.name, c.phone, c.email, c.orders.length, v2Day(c.first), v2Day(c.last), c.total.toFixed(2), c.owed.toFixed(2)]));
}
function pplCustsPage() {
  const list = pplCustomers(), back = PPL.from === 'of-dash' ? pplBack('of-dash', 'This month') : pplBack('of-settings', 'Settings');
  return `${back}${head('Office · people', 'Customers.', 'Every customer once, with how many orders they have.')}
    <section class="card v2-bar">${button('Export', 'pplCustExport()', 'secondary')}</section>
    <div class="ssm-strip flat" id="ppl-cust-strip">${pplCell('Customers', list.length, 'in all', 'total')}${pplCell('New this month', list.filter((c) => pplIn(c.first)).length, pplMonthName(0))}${pplCell('With more than one order', list.filter((c) => c.orders.length > 1).length, 'came back')}</div>
    <section class="card" id="ppl-custs"><h2>Every customer</h2>
      ${pplTable('ppl-cust-table', PPL_CUST_HEADS, list.map((c) => [`<button type="button" class="v2-link" data-cust="${esc(c.key)}" onclick='openCust(${esc(JSON.stringify(c.key))})'>${esc(c.name)}</button>`, esc(c.phone) || '-', esc(c.email) || '-', c.orders.length, v2Day(c.first), v2Day(c.last), v2Money(c.total), v2Money(c.owed)]))}
      <p class="v2-hint">Press a name to see that person’s orders. A customer is counted once, by name. Every customer here is made up.</p></section>
    ${opsNotes([], ['Only here so far: one list of customers and “this person’s orders”. Turbo Assist keeps the customer on each order intake, not in a list of its own.', 'Rows come from v2Rows(), the made-up delivered orders in ss-money.js and ss-reports.js, and two made-up older orders in ss-people.js. Phone and email come from ssoCust() on the order page.'])}`;
}
function openCust(key, from) { PPL.cust = key; if (from) PPL.custFrom = from; else PPL.custFrom = 'of-custs'; go('of-cust'); }
function pplCustPage() {
  const c = pplCustomers().find((x) => x.key === PPL.cust), order = PPL.custFrom === 'of-order' && ofSale(OF.id);
  const back = order ? `<button class="link backlink" onclick="ofOpen('${order.id}')">${icon('back', 18)} Order ${esc(order.id)}</button>` : pplBack('of-custs', 'Customers');
  if (!c) return `${back}<p>This customer is not on the list.</p>`;
  return `${back}${head('Customer', esc(c.name), `${c.orders.length} ${c.orders.length === 1 ? 'order' : 'orders'}`)}
    <div class="ssm-strip flat" id="ppl-cust-nums">${pplCell('Orders', c.orders.length, c.first ? 'first on ' + v2Day(c.first) : '', 'total')}${pplCell('Total', pplUsd(c.total), 'before tax')}${pplCell('Still owed', pplUsd(c.owed), 'on all orders')}</div>
    <section class="panel" id="ppl-cust-who"><h2>How to reach them</h2><div class="sso-facts">${pplFact('Phone', esc(c.phone) || 'Not on file')}${pplFact('Email', esc(c.email) || 'Not on file')}</div>
      <p class="source">To change these, open one of this person’s orders and press Edit customer.</p></section>
    <section class="card" id="ppl-cust-orders"><h2>This person’s orders</h2>
      ${pplTable('ppl-cust-order-table', ['Order', 'Day ordered', 'Building', 'Type', 'Lot', 'Before tax', 'Still owed', 'Status'], c.orders.map((o) => [o.live ? `<button type="button" class="v2-link" onclick="ofOpen('${o.id}')">${esc(o.id)}</button>` : esc(o.id) + pplSample(o.sample), v2Day(o.day), esc(o.building), esc(o.type), esc(o.lot), v2Money(o.amount), v2Money(o.owed), o.status]))}
      <p class="v2-hint">Orders marked Sample are made-up older orders. They have no order page.</p></section>
    ${opsNotes([], ['Only here so far: “this person’s orders”. Orders are matched on the customer’s name.'])}`;
}

/* ---------- 4. Rent-to-own and finance companies ---------- */
function pplCosPage() {
  const rto = pplCompanies('rto'), fin = pplCompanies('fin'), can = pplCanSet();
  const name = (c) => `<button type="button" class="v2-link" data-co="${esc(c.name)}" onclick='openCo("${c.kind}",${esc(JSON.stringify(c.id))})'>${esc(c.name)}</button>${pplSample(c.sample)}`;
  return `${pplBack('of-settings', 'Settings')}${head('Office · settings', 'Rent-to-own and finance companies.', 'The companies that pay for a building when the customer does not pay cash.')}
    <section class="card" id="ppl-rto"><h2>Rent-to-own companies</h2>
      ${pplTable('ppl-rto-table', ['Company', 'All contracts', 'Contracts this month', 'Lots', 'Still owed to us', 'Phone'], rto.map((c) => [name(c), c.nAll, c.nNow, c.lots.length === LOTS.length ? 'Every lot' : c.lots.length, v2Money(c.owed), esc(c.phone || '-')]))}
      <p class="v2-hint">A contract is a rent-to-own order that went to that company. Cancelled orders are left out. Add or remove a company in <button type="button" class="v2-link" onclick="go('of-settings')">Settings</button>, under Rent-to-own companies.</p></section>
    <section class="card" id="ppl-fin"><div class="ppl-cardhead"><h2>Finance companies</h2>${can ? button('Add a finance company', 'pplFinForm()', 'secondary small') : ''}</div>
      ${pplTable('ppl-fin-table', ['Company', 'All contracts', 'Contracts this month', 'Still owed to us', 'Phone', 'Email'], fin.map((c) => [name(c), c.nAll, c.nNow, v2Money(c.owed), esc(c.phone || '-'), esc(c.email || '-')]), 'No finance company yet.')}
      <p class="v2-hint">A finance company lends the customer the money. The one here is a sample.</p></section>
    ${opsNotes([['The rent-to-own company on an order', 'The office sends an application to a company and records its answer (ofRtoName(), OF.set.rtoCos).']], ['Only here so far: contract counts, a page for each company and a list of finance companies.', 'A sign-in for the rent-to-own company needs the real system.'])}`;
}
function openCo(kind, id) { PPL.coKind = kind; PPL.co = id; go('of-co'); }
function pplCoPage() {
  const c = pplCompanies(PPL.coKind).find((x) => x.id === PPL.co), back = pplBack('of-cos', 'Companies');
  if (!c) return `${back}<p>This company is not on the list.</p>`;
  const rto = c.kind === 'rto', key = esc(JSON.stringify(c.id));
  return `${back}${head(rto ? 'Rent-to-own company' : 'Finance company', esc(c.name), `${c.nAll} ${c.nAll === 1 ? 'contract' : 'contracts'} · ${c.nNow} this month`)}
    <div class="ssm-strip flat" id="ppl-co-nums">${pplCell('All contracts', c.nAll, 'cancelled ones left out', 'total')}${pplCell('Contracts this month', c.nNow, pplMonthName(0))}${pplCell('Still owed to us', pplUsd(c.owed), 'on these orders')}</div>
    <div class="grid2"><section class="panel" id="ppl-co-info"><div class="panelhead"><h2>Company details</h2>${pplCanSet() ? `<button type="button" class="secondary small" id="ppl-co-edit" onclick='pplCoForm("${c.kind}",${key})'>Edit</button>` : ''}</div>
      <div class="sso-facts">${pplFact('Phone', esc(c.phone))}${pplFact('Fax', esc(c.fax))}${pplFact('Email', esc(c.email))}${pplFact('Address', esc(c.address))}</div>
      ${c.sample ? '<p class="source">A sample company with made-up details.</p>' : '<p class="source">This page is public. Leave these empty or use made-up details here.</p>'}
      ${!rto && pplCanSet() ? `<div class="actions">${button('Remove this company', `pplFinDrop(${key})`, 'secondary small')}</div>` : ''}</section>
    <section class="panel" id="ppl-co-side"><h2>${rto ? 'Lots that use this company' : 'People at this company'}</h2>
      ${rto ? (c.lots.length ? `<p id="ppl-co-lots">${c.lots.length === LOTS.length ? `Every lot (${LOTS.length}).` : esc(c.lots.map(lotTown).join(', ')) + '.'}</p>` : '<p id="ppl-co-lots">No lot is set to this company. The office picks it on each order.</p>') + `<p class="source">Set a lot’s company in Settings, under Sale and lot rules.</p><h3>People at this company who can sign in</h3>` : ''}
      <p class="of-soft" id="ppl-co-signin">Nobody yet. A sign-in for the company’s own people needs the real system. This preview has no sign-ins.</p></section></div>
    <section class="card" id="ppl-co-orders"><h2>${rto ? 'Rent-to-own orders' : 'Financed orders'}</h2>
      ${pplTable('ppl-co-order-table', ['Order', 'Customer', 'Day ordered', 'Type', 'Amount', 'Still owed', 'Lot', 'Status'], c.orders.map((o) => [o.live ? `<button type="button" class="v2-link" onclick="ofOpen('${o.id}')">${esc(o.id)}</button>` : esc(o.id) + pplSample(o.sample), esc(o.customer), v2Day(o.day), o.type, v2Money(o.amount), v2Money(o.owed), esc(o.lot), o.status]), 'No orders with this company yet.')}
      <p class="v2-hint">“Still owed” is what the company has not paid us yet. Amounts are before tax.</p></section>
    ${opsNotes([], ['Only here so far: this company page. Orders come from v2Rows(), matched on ofRtoName() for rent-to-own.', 'Phone, fax, email and address are typed here and kept in ss-people.js only.'])}`;
}
function pplCoForm(kind, id) {
  const c = pplCompanies(kind).find((x) => x.id === id);
  if (!c) return;
  const f = (k, name, type = 'text') => `<label>${name}<input id="ppl-c-${k}" type="${type}" maxlength="90" value="${esc(c[k] || '')}"></label>`;
  modal(`Details for ${esc(c.name)}`, `<div class="fields">${kind === 'fin' ? f('name', 'Company name') : ''}${f('phone', 'Phone')}${f('fax', 'Fax')}${f('email', 'Email', 'email')}${f('address', 'Address')}</div>
    <p class="source">This page is public. Use made-up details here.</p><div class="actions">${button('Save', `pplCoSave('${kind}',${esc(JSON.stringify(id))})`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function pplCoSave(kind, id) {
  const v = (k) => document.getElementById('ppl-c-' + k)?.value.trim() || '', data = { phone: v('phone'), fax: v('fax'), email: v('email'), address: v('address') };
  if (kind === 'rto') PPL.co_[id] = data;
  else {
    const c = PPL.fin.find((x) => x.id === id);
    if (!v('name')) return toast('Type the company’s name.');
    Object.assign(c, data, { name: v('name') });
  }
  closeModal();
  render();
  toast('Saved.');
}
function pplFinForm() {
  modal('Add a finance company', `<div class="fields"><label>Company name<input id="ppl-f-name" maxlength="60" placeholder="Company name"></label><label>Phone<input id="ppl-f-phone" maxlength="20"></label><label>Email<input id="ppl-f-email" type="email" maxlength="80"></label><label>Address<input id="ppl-f-address" maxlength="90"></label></div>
    <p class="source">This page is public. Use a made-up company here.</p><div class="actions">${button('Add', 'pplFinAdd()')}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function pplFinAdd() {
  const v = (k) => $('#ppl-f-' + k).value.trim(), name = v('name');
  if (!name) return toast('Type the company’s name.');
  if (PPL.fin.some((c) => pplKey(c.name) === pplKey(name))) return toast('That company is already on the list.');
  PPL.fin.push({ id: 'f' + ++PPL.finSeq, name, phone: v('phone'), fax: '', email: v('email'), address: v('address') });
  closeModal();
  render();
  toast(`${name} added.`);
}
function pplFinDrop(id) {
  const c = PPL.fin.find((x) => x.id === id);
  if (!c) return;
  PPL.fin = PPL.fin.filter((x) => x.id !== id);
  go('of-cos');
  toast(`${c.name} removed.`);
}

/* ---------- 5. Read only, for one person ---------- */
function pplReadSet(id, on) {
  const u = adUser(id);
  if (!u || !adMayEdit(u) || u.kind === 'super') return toast('You cannot change this person.'), render();
  u.readOnly = !!on;
  render();
  toast(on ? `${u.name} can look, and cannot change anything.` : `${u.name} can make changes again.`);
}
function pplReadPanel(u) {
  const may = adMayEdit(u) && !['pending', 'deleted'].includes(u.status) && u.kind !== 'super';
  return `<section class="panel" id="ppl-read"><h2>Read only</h2>
    <label class="checkrow"><input type="checkbox" id="ppl-read-sw" ${u.readOnly ? 'checked' : ''} ${may ? '' : 'disabled'} onchange="pplReadSet('${u.id}',this.checked)"> <b>This person can look, and cannot change anything</b></label>
    <p class="source">${u.kind === 'super' ? 'A super user cannot be set to read only.' : 'When this is on, every “Edit” below works as “Read only”. Turn it off and they get back what they had.'}</p>
    ${u.readOnly ? '<p class="notice" id="ppl-read-on">Read only is on for this person.</p>' : ''}</section>`;
}

/* ---------- Wiring ---------- */
Object.assign(OPS_SCREENS, { 'of-dash': pplDash, 'of-reps': pplRepsPage, 'of-rep': pplRepPage, 'of-custs': pplCustsPage, 'of-cust': pplCustPage, 'of-cos': pplCosPage, 'of-co': pplCoPage });
{
  const baseDetail = opsDetail;
  opsDetail = function (page) {
    const from = PPL.from === 'of-dash' ? ['of-dash', 'This month'] : ['of-settings', 'Settings'];
    return page === 'of-dash' ? ['office', 'To do', 'This month']
      : page === 'of-reps' ? [...from, 'Salespeople'] : page === 'of-rep' ? ['of-reps', 'Salespeople', PPL.rep || 'Salesperson']
      : page === 'of-custs' ? [...from, 'Customers'] : page === 'of-cust' ? ['of-custs', 'Customers', pplCustomers().find((c) => c.key === PPL.cust)?.name || 'Customer']
      : page === 'of-cos' ? ['of-settings', 'Settings', 'Companies'] : page === 'of-co' ? ['of-cos', 'Companies', pplCompanies(PPL.coKind).find((c) => c.id === PPL.co)?.name || 'Company'] : baseDetail(page);
  };
  const baseAccess = adAccess;
  adAccess = function (u, key) {
    const level = baseAccess.apply(this, arguments);
    return u && u.readOnly && level === 'edit' ? 'read' : level;
  };
  const baseRow = adRow;
  adRow = function (u) {
    const html = baseRow.apply(this, arguments);
    return u.readOnly ? html.replace('</strong>', '</strong><span class="pill amber ppl-ro">Read only</span>') : html;
  };
  const baseUser = OPS_SCREENS['of-user'];
  OPS_SCREENS['of-user'] = function () {
    const html = baseUser.apply(this, arguments), u = adUser(AD.open);
    return u && adVisible(u) ? toBefore(html, '<section class="panel"><h2>What they can see and change</h2>', pplReadPanel(u)) : html;
  };
  const baseHome = OPS_SCREENS.office;
  OPS_SCREENS.office = function () {
    return toBeforeLast(baseHome.apply(this, arguments), '<details class="ops-notes"', pplBand());
  };
  const baseOrder = OPS_SCREENS['of-order'];
  OPS_SCREENS['of-order'] = function () {
    const html = baseOrder.apply(this, arguments), s = ofSale(OF.id), at = html.indexOf('id="sso-cust"');
    if (!s || at < 0) return html;
    const end = html.indexOf('</section>', at), c = pplCustomers().find((x) => x.key === pplKey(s.customer));
    return c && end > 0 ? html.slice(0, end) + `<p class="ppl-custlink"><button type="button" class="v2-link" id="ppl-cust-link" onclick='openCust(${esc(JSON.stringify(c.key))},"of-order")'>This person’s orders (${c.orders.length})</button></p>` + html.slice(end) : html;
  };
  if (typeof window.sxMore === 'function') {
    const baseMore = window.sxMore;
    window.sxMore = function (side) {
      baseMore.apply(this, arguments);
      if (side === 'office') document.querySelector('.modal .sx-morelist')?.insertAdjacentHTML('beforeend', `<button type="button" class="sx-morerow${S.page === 'of-dash' ? ' on' : ''}" id="ppl-more-dash" onclick="closeModal();openDash(0)">${icon('orders', 24)}<span><strong>This month</strong><small>Leads, sales and customers for the month.</small></span>${icon('arrow', 18)}</button>`);
    };
  }
  const baseRender = render;
  render = function () {
    const out = baseRender.apply(this, arguments);
    if (document.querySelector('#app .ad-locked')) return out;
    if (S.page === 'of-settings' && !document.getElementById('ppl-set-link')) {
      const row = (page, name, text) => `<button type="button" class="sx-morerow" data-set="${page}" onclick="${page === 'of-dash' ? 'openDash(0)' : `openPeople('${page}','of-settings')`}"><span><strong>${name}</strong><small>${text}</small></span>${icon('arrow', 18)}</button>`;
      const html = `<section class="card v2-order" id="ppl-set-link"><h2>People and companies</h2><div class="sx-morelist">${row('of-reps', 'Salespeople', 'Everyone who sells, their lots, and this month’s numbers.')}${row('of-custs', 'Customers', 'Every customer once, and each person’s orders.')}${row('of-cos', 'Rent-to-own and finance companies', 'Contracts, details, lots and orders for each company.')}${row('of-dash', 'This month at a glance', 'Leads, sales and customers, with orders by day.')}</div></section>`;
      const notes = document.querySelector('#app .ops-notes');
      notes ? notes.insertAdjacentHTML('beforebegin', html) : document.getElementById('app')?.insertAdjacentHTML('beforeend', html);
    }
    return out;
  };
}
if (typeof taNotesFor === 'function') {
  taNotesFor('office', [], ['“This month so far” under the to-do list (ss-people.js, from v2Rows()). Turbo Assist has no dashboard yet.']);
  taNotesFor('of-user', [], ['The Read only switch (ss-people.js wraps adAccess()): every Edit the person has works as Read only while it is on.']);
}
render();
