// More reports: sales report extras, the tax report search, and the Stock, Plant, Deliveries and Lot totals reports.
// node 37-more-reports.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://localhost:8765/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (phone) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 1000 }, deviceScaleFactor: 2, acceptDownloads: true });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(L, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof RPT === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    return p;
  };
  const shot = async (p, name, full = true) => { if (!PIC) return; await p.waitForTimeout(250); await p.evaluate((top) => { document.getElementById('toast').style.visibility = 'hidden'; if (top) scrollTo(0, 0); }, full); await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: full }); await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; }); };
  const tab = (p, k) => p.evaluate((key) => { go('of-reports'); V2.tab = key; render(); }, k);
  const set = (p, id, v) => p.evaluate(([i, val]) => { const el = document.getElementById(i); el.value = val; el.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
  const heads = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(`${s} thead th`)].map((x) => x.textContent), sel);
  const rows = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(`${s} tbody tr`)].filter((tr) => tr.children.length > 1).length, sel);
  const stats = (p, id) => p.evaluate((i) => Object.fromEntries([...document.querySelectorAll(`#${i} div`)].map((d) => [d.querySelector('small').textContent, d.querySelector('b').textContent])), id);
  const csv = async (p, fn) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.evaluate(fn)]); return { name: dl && dl.suggestedFilename(), text: await p.evaluate(() => V2.csv) }; };
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  const p = await open(false);

  /* A. the Reports page has the four new reports */
  await p.evaluate(() => go('of-reports'));
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#v2-rep-tabs button')].map((b) => b.textContent));
  ok('Reports keeps its five reports and adds Stock, Plant, Deliveries and Lot totals', tabs.length === 9 && ['Sales report', 'Sales tax', 'Dealer commission', 'Monthly, per dealer', 'Payments', 'Stock', 'Plant', 'Deliveries', 'Lot totals'].every((t, i) => tabs[i] === t), tabs);

  /* B. sales report extras */
  await tab(p, 'sales');
  const sh = await heads(p, '.v2-table');
  ok('sales report has the new columns', ['Serial number', 'Model', 'Size', 'Salesperson', 'Rent-to-own or finance company', 'Promo code', 'Down payment', 'Still owed', 'New or pre-owned'].every((h) => sh.includes(h)), sh);
  ok('sales report still has one table with a row for every order', await p.evaluate(() => document.querySelectorAll('.v2-table').length === 1 && document.querySelectorAll('.v2-table tbody tr').length === v2SalesData().length && v2SalesData().length === S.sales.length));
  const row0 = await p.evaluate(() => { const r = v2Rows().find((x) => x.id === 'AA-20411'), s = S.sales.find((x) => x.id === 'AA-20411'); return { r: { serial: r.serial, model: r.model, size: r.size, who: r.who, co: r.co, down: r.down, owed: r.owed, cond: r.cond, otype: r.otype }, agent: s.agent, size: s.c.size, paid: ofTotals(s).paid, total: ofTotals(s).total, first: s.money.payments[0]?.amount }; });
  ok('the sample order carries its serial, model, size, salesperson and company', row0.r.serial === 'SAMPLE-1240-2001' && row0.r.model === 'Basic Utility' && row0.r.size === row0.size && row0.r.who === row0.agent && row0.r.co.length > 2 && row0.r.cond === 'New' && row0.r.otype === 'Custom build', row0);
  ok('down payment is the first payment and “still owed” is the total less what was paid', row0.r.down === (row0.first || 0) && Math.abs(row0.r.owed - Math.max(0, row0.total - row0.paid)) < 0.01, row0);
  ok('the six new filters are on the sales report', await p.evaluate(() => ['otype', 'model', 'state', 'who', 'cond', 'co'].every((k) => document.getElementById('rpt-sales-' + k))));
  await set(p, 'rpt-sales-model', 'Classic Utility');
  const m1 = await p.evaluate(() => ({ n: v2SalesData().length, want: v2Rows().filter((r) => r.model === 'Classic Utility').length, shown: document.querySelectorAll('.v2-table tbody tr').length, stat: document.querySelector('#v2-stats div b').textContent }));
  ok('the Model filter narrows the table and the totals', m1.n === m1.want && m1.n > 0 && m1.n < 9 && m1.shown === m1.n && Number(m1.stat) === m1.n, m1);
  await set(p, 'rpt-sales-model', '');
  await set(p, 'rpt-sales-state', 'GA');
  const st1 = await p.evaluate(() => ({ n: v2SalesData().length, all: v2SalesData().every((r) => r.ship === 'GA') }));
  ok('the State filter keeps only that state', st1.n > 0 && st1.all, st1);
  await set(p, 'rpt-sales-state', '');
  await set(p, 'rpt-sales-cond', 'Pre-owned');
  const c1 = await p.evaluate(() => v2SalesData().map((r) => r.id));
  ok('New or pre-owned finds the one sample used building', c1.length === 1 && c1[0] === 'GRV-0020', c1);
  await set(p, 'rpt-sales-cond', '');
  await set(p, 'rpt-sales-who', 'Sam Carter');
  ok('the Salesperson filter works', await p.evaluate(() => v2SalesData().length === 1 && v2SalesData()[0].id === 'STB-3102'));
  await set(p, 'rpt-sales-who', '');
  await set(p, 'rpt-sales-otype', 'Custom build');
  ok('the Order type filter works', await p.evaluate(() => v2SalesData().length === v2Rows().filter((r) => r.otype === 'Custom build').length));
  await set(p, 'rpt-sales-otype', '');
  const ch = await p.evaluate(() => ({ ids: ['rpt-sales-weeks', 'rpt-sales-type', 'rpt-sales-lot', 'rpt-sales-model'].map((i) => !!document.getElementById(i)), weekSum: [...document.querySelectorAll('#rpt-sales-weeks .ssm-val')].reduce((n, t) => n + Number(t.textContent), 0), inWeeks: v2SalesData().filter((r) => r.ordered && Date.now() - r.ordered < 49 * 864e5).length, bars: document.querySelectorAll('#rpt-sales-model .rpt-bar').length, models: new Set(v2SalesData().map((r) => r.model)).size, label: document.querySelector('#rpt-sales-weeks svg').getAttribute('aria-label') }));
  ok('four charts: orders each week, by order type, by lot and by model', ch.ids.every(Boolean) && ch.bars === Math.min(8, ch.models) && /Bar chart/.test(ch.label), ch);
  ok('the weekly bars add up to the orders in those weeks', ch.weekSum === ch.inWeeks && ch.weekSum > 0, ch);
  await shot(p, 'sales-report');
  const sx = await csv(p, () => v2SalesExport());
  ok('sales export has the new columns and every row', sx.name === 'sales-report.csv' && sx.text.split('\n')[0].includes('Serial number') && sx.text.split('\n')[0].includes('Still owed') && sx.text.split('\n').length === 10, [sx.name, sx.text.split('\n')[0]]);
  ok('the first sales report is kept as v2SalesOld', await p.evaluate(() => typeof v2SalesOld === 'function' && typeof v2SalesExportOld === 'function'));

  /* C. sales tax: orders in the month, with a search */
  await tab(p, 'tax');
  const t0 = await p.evaluate(() => ({ box: !!document.getElementById('rpt-tax-orders'), n: document.querySelectorAll('#rpt-tax-list tbody tr').length, want: v2Rows().filter((r) => r.stage !== 'cancelled' && v2Ym(r.ordered) === V2.tax.month).length, first: document.querySelectorAll('.v2-table').length, before: document.getElementById('rpt-tax-orders').compareDocumentPosition([...document.querySelectorAll('.card h2')].find((h) => /another state/.test(h.textContent))) & 4 }));
  ok('the tax report lists the orders in the month, above the other-state rules', t0.box && t0.n === t0.want && t0.n > 0 && t0.first === 1 && t0.before === 4, t0);
  await p.fill('#rpt-taxq', 'avery');
  const t1 = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#rpt-tax-list tbody tr')].map((tr) => tr.children[1]?.textContent), focus: document.activeElement.id }));
  ok('typing a customer name narrows the list and keeps the cursor in the box', t1.rows.length >= 1 && t1.rows.every((x) => /avery/i.test(x)) && t1.focus === 'rpt-taxq', t1);
  await p.fill('#rpt-taxq', 'STB-3102');
  ok('typing an order number finds that order', await p.evaluate(() => { const r = [...document.querySelectorAll('#rpt-tax-list tbody tr')]; return r.length === 1 && r[0].children[0].textContent === 'STB-3102'; }));
  await p.fill('#rpt-taxq', 'zzzz');
  ok('nothing found says so', /Nothing here/.test(await p.locator('#rpt-tax-list').innerText()));
  await p.fill('#rpt-taxq', 'avery');
  await shot(p, 'tax-search');
  await p.fill('#rpt-taxq', '');

  /* D. stock report */
  await tab(p, 'stock');
  const s0 = await p.evaluate(() => ({ rows: rptStockRows(), lotN: lots.length, prN: prUnits().filter((u) => u.path === 'Stock').length, lgN: LG.units.filter((u) => u.kind === 'stock').length }));
  const ids = s0.rows.map((r) => r.id);
  ok('stock report has every lot building, every stock building at the plant and every stock building with Logistics, once each', new Set(ids).size === ids.length && ids.length >= s0.lotN + s0.prN && ids.length <= s0.lotN + s0.prN + s0.lgN, [ids.length, s0.lotN, s0.prN, s0.lgN]);
  ok('customer orders are not in the stock report', !ids.includes('AA-20411') && !ids.includes('RAV-5538'));
  const sth = await heads(p, '#rpt-stock-table');
  ok('stock columns: serial, model, size, new or pre-owned, worth, lot, plant, driver, build step, where it is and three dates', ['Serial number', 'Model', 'Size', 'New or pre-owned', 'Worth', 'Lot', 'Plant', 'Driver', 'Build step', 'Where it is', 'Ordered', 'Finished', 'Got to the lot'].every((h, i) => sth[i] === h), sth);
  const ss = await stats(p, 'rpt-stock-stats');
  const sum0 = Math.round(s0.rows.reduce((n, r) => n + Number(r.worth), 0) * 100) / 100;
  ok('stock totals: how many, what they are worth, smallest, average, largest', Number(ss.Buildings) === ids.length && ss.Worth === '$' + sum0.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) && /\$/.test(ss.Smallest) && /\$/.test(ss.Average) && /\$/.test(ss.Largest), [ss, sum0]);
  ok('every stock building has a worth above $0', s0.rows.every((r) => Number(r.worth) > 0), s0.rows.filter((r) => !(Number(r.worth) > 0)).map((r) => r.id));
  ok('stock charts: by where it is, by lot, by model, with what they are worth', await p.evaluate(() => ['rpt-stock-where', 'rpt-stock-lot', 'rpt-stock-model'].every((i) => document.querySelectorAll(`#${i} .rpt-bar`).length > 0) && /\$/.test(document.querySelector('#rpt-stock-where .rpt-bar em small').textContent)));
  ok('the where-it-is bars add up to every building', await p.evaluate(() => [...document.querySelectorAll('#rpt-stock-where .rpt-bar em')].reduce((n, e) => n + parseInt(e.textContent, 10), 0) === rptStockData().length));
  await shot(p, 'stock-report');
  await set(p, 'rpt-stock-cond', 'Pre-owned');
  const s1 = await p.evaluate(() => rptStockData().map((r) => r.id));
  ok('New or pre-owned finds the two pre-owned buildings on the lot', s1.length === 2 && s1.every((id) => /R$/.test(id)) && await rows(p, '#rpt-stock-table') === 2, s1);
  await set(p, 'rpt-stock-cond', '');
  await set(p, 'rpt-stock-status', 'Being built');
  ok('the Where it is filter works', await p.evaluate(() => rptStockData().length > 0 && rptStockData().every((r) => r.status === 'Being built')));
  await set(p, 'rpt-stock-status', '');
  await set(p, 'rpt-stock-stage', 'Walls');
  ok('the Build step filter works', await p.evaluate(() => rptStockData().length > 0 && rptStockData().every((r) => r.stage === 'Walls')));
  await set(p, 'rpt-stock-stage', '');
  await set(p, 'rpt-stock-lot', 'statesboro');
  ok('the Lot filter works', await p.evaluate(() => rptStockData().length > 0 && rptStockData().every((r) => r.lotId === 'statesboro')));
  await set(p, 'rpt-stock-lot', '');
  await set(p, 'rpt-stock-driver', 'Marcus Bell');
  ok('the Driver filter works', await p.evaluate(() => rptStockData().length > 0 && rptStockData().every((r) => r.driver === 'Marcus Bell')));
  await set(p, 'rpt-stock-driver', '');
  await set(p, 'rpt-stock-by', 'delivered');
  await set(p, 'rpt-stock-from', '2020-01-01');
  const s2 = await p.evaluate(() => ({ n: rptStockData().length, all: rptStockData().every((r) => r.delivered), total: rptStockRows().length }));
  ok('picking “day it got to the lot” and a From date keeps only buildings that got to a lot', s2.n > 0 && s2.n < s2.total && s2.all, s2);
  await set(p, 'rpt-stock-from', '');
  await set(p, 'rpt-stock-by', 'ordered');
  const stx = await csv(p, () => rptStockExport());
  ok('stock export saves every row', stx.name === 'stock-report.csv' && stx.text.startsWith('Serial number,Model,Size') && stx.text.split('\n').length === ids.length + 1, [stx.name, stx.text.split('\n').length, ids.length]);

  /* E. plant report */
  await tab(p, 'plant');
  const p0 = await p.evaluate(() => ({ rows: rptPlantRows().map((r) => ({ id: r.id, phase: r.phase, build: r.build, paint: r.paint, roof: r.roof, finished: !!r.finished, rush: r.rush, type: r.type })), board: prUnits().length, flo: phaseNames.indexOf('Flooring'), paint: phaseNames.indexOf('Paint'), roofi: phaseNames.indexOf('Roofing'), done: PR_DONE }));
  ok('plant report has every building on the plant board plus twelve made-up finished ones', p0.rows.length === p0.board + 12 && p0.rows.filter((r) => /^SMP-P/.test(r.id)).length === 12, [p0.rows.length, p0.board]);
  ok('a builder shows from Flooring on, a painter from Paint on, a roofer from Roofing on', p0.rows.every((r) => !!r.build === r.phase >= p0.flo && !!r.paint === r.phase >= p0.paint && !!r.roof === r.phase >= p0.roofi), p0.rows.filter((r) => !!r.build !== r.phase >= p0.flo));
  const ph = await heads(p, '#rpt-plant-table');
  ok('plant columns have rush, on hold, built by, painted by, roofed by, driver, three dates and the price', ['Serial number', 'Model', 'Size', 'Type', 'Customer', 'Lot', 'Build step', 'Rush', 'On hold', 'Built by', 'Painted by', 'Roofed by', 'Driver', 'Ordered', 'Approved', 'Finished', 'Price'].every((h, i) => ph[i] === h), ph);
  const ps = await stats(p, 'rpt-plant-stats');
  ok('plant totals: buildings, being built now, finished, rush, price of all', Number(ps.Buildings) === p0.rows.length && Number(ps['Being built now']) === p0.rows.filter((r) => r.phase > 0 && r.phase < p0.done).length && Number(ps.Finished) === p0.rows.filter((r) => r.finished).length && Number(ps.Rush) === p0.rows.filter((r) => r.rush).length && /\$/.test(ps['Price of all']), ps);
  ok('the rush sample order shows as Rush', p0.rows.find((r) => r.id === 'LUG-0320').rush === true && /Rush/.test(await p.locator('#rpt-plant-table tbody tr', { hasText: 'LUG-0320' }).innerText()));
  const pw = await p.evaluate(() => ({ sum: [...document.querySelectorAll('#rpt-plant-weeks .ssm-val')].reduce((n, t) => n + Number(t.textContent), 0), want: rptPlantData().filter((r) => r.finished && Date.now() - r.finished < 49 * 864e5).length, weeks: document.querySelectorAll('#rpt-plant-weeks .ssm-ax').length }));
  ok('the chart shows buildings finished each week for eight weeks', pw.sum > 8 && pw.sum <= pw.want + 3 && pw.sum >= pw.want - 3 && pw.weeks >= 8, pw);
  await shot(p, 'plant-report');
  const b1 = await p.evaluate(() => rptPlantRows().find((r) => r.build).build);
  await set(p, 'rpt-plant-build', b1);
  ok('the Built by filter works', await p.evaluate((b) => rptPlantData().length > 0 && rptPlantData().every((r) => r.build === b) && document.querySelectorAll('#rpt-plant-table tbody tr').length === rptPlantData().length, b1));
  await set(p, 'rpt-plant-build', '');
  for (const [key, name] of [['paint', 'Painted by'], ['roof', 'Roofed by'], ['roofKind', 'Kind of roof'], ['siding', 'Kind of siding'], ['type', 'Type']]) {
    const v = await p.evaluate((k) => rptPlantRows().find((r) => r[k])[k], key);
    await set(p, 'rpt-plant-' + key, v);
    ok(`the ${name} filter works`, await p.evaluate(([k, val]) => rptPlantData().length > 0 && rptPlantData().every((r) => r[k] === val), [key, v]), v);
    await set(p, 'rpt-plant-' + key, '');
  }
  await set(p, 'rpt-plant-from', '2020-01-01');
  ok('a From date on “day finished” keeps only finished buildings', await p.evaluate(() => rptPlantData().length > 0 && rptPlantData().every((r) => r.finished)));
  await set(p, 'rpt-plant-from', '');
  const px = await csv(p, () => rptPlantExport());
  ok('plant export saves every row', px.name === 'plant-report.csv' && px.text.split('\n').length === p0.rows.length + 1 && /Built by,Painted by,Roofed by/.test(px.text.split('\n')[0]), [px.name, px.text.split('\n').length]);

  /* F. deliveries report */
  await tab(p, 'deliv');
  const d0 = await p.evaluate(() => ({ rows: rptDelRows().map((r) => ({ id: r.id, load: r.load, miles: r.miles, kind: r.kind, driver: r.driver, status: r.status, to: r.to, state: r.state })), units: LG.loads.reduce((n, l) => n + l.stops.reduce((m, st) => m + (st.units || []).length, 0), 0) }));
  ok('deliveries report has a row for every building on every load, plus twelve made-up past ones', d0.rows.length === d0.units + 12, [d0.rows.length, d0.units]);
  const dh = await heads(p, '#rpt-del-table');
  ok('deliveries columns: day, load, serial, from, to, lot, state, model, size, kind, miles, driver, status, labels', ['Day', 'Load', 'Serial number', 'From', 'To', 'Lot', 'State', 'Model', 'Size', 'Kind', 'Miles (about)', 'Driver', 'Status', 'Labels'].every((h, i) => dh[i] === h), dh);
  const ds = await stats(p, 'rpt-del-stats');
  const dm = d0.rows.map((r) => r.miles);
  ok('deliveries totals: buildings moved, miles in all, shortest, average and longest trip', Number(ds['Buildings moved']) === d0.rows.length && ds['Miles in all'] === dm.reduce((a, b) => a + b, 0).toLocaleString('en-US') && ds['Shortest trip'] === Math.min(...dm) + ' miles' && ds['Longest trip'] === Math.max(...dm) + ' miles', ds);
  ok('a home delivery never shows a street address', d0.rows.filter((r) => r.kind === 'To a home').every((r) => /^Home of /.test(r.to) && !/\d/.test(r.to)), d0.rows.filter((r) => r.kind === 'To a home').map((r) => r.to));
  ok('deliveries charts: each week, by driver, by state', await p.evaluate(() => document.querySelectorAll('#rpt-del-weeks .ssm-val').length > 3 && document.querySelectorAll('#rpt-del-driver .rpt-bar').length >= 3 && document.querySelectorAll('#rpt-del-state .rpt-bar').length >= 2));
  await shot(p, 'deliveries-report');
  await set(p, 'rpt-del-driver', 'Nia Foster');
  ok('the Driver filter works', await p.evaluate(() => rptDelData().length > 0 && rptDelData().every((r) => r.driver === 'Nia Foster') && document.querySelectorAll('#rpt-del-table tbody tr').length === rptDelData().length));
  await set(p, 'rpt-del-driver', '');
  await set(p, 'rpt-del-kind', 'To a home');
  ok('the Kind of delivery filter works', await p.evaluate(() => rptDelData().length > 0 && rptDelData().every((r) => r.kind === 'To a home')));
  await set(p, 'rpt-del-kind', '');
  await set(p, 'rpt-del-status', 'Scheduled');
  ok('the Status filter works', await p.evaluate(() => rptDelData().length > 0 && rptDelData().every((r) => r.status === 'Scheduled')));
  await set(p, 'rpt-del-status', '');
  const lab = await p.evaluate(() => { const l = V2M.labels.list.find((x) => x.kind === 'load') || V2M.labels.list[0]; V2M.labels.on.H12 = [l.id]; render(); return l; });
  await set(p, 'rpt-del-label', lab.id);
  const d2 = await p.evaluate(() => rptDelData().map((r) => [r.load, r.labels.join()]));
  ok('a label put on a load shows in the report and can be filtered', d2.length === 1 && d2[0][0] === 'H12' && d2[0][1] === lab.name, [d2, lab]);
  await set(p, 'rpt-del-label', '');
  await p.evaluate(() => { delete V2M.labels.on.H12; render(); });
  const dx = await csv(p, () => rptDelExport());
  ok('deliveries export saves every row', dx.name === 'deliveries-report.csv' && dx.text.split('\n').length === d0.rows.length + 1, [dx.name, dx.text.split('\n').length]);

  /* G. lot totals */
  await tab(p, 'lots');
  const l0 = await p.evaluate(() => { const now = new Date(), ym = v2Ym(now), d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); const last = v2Ym(d), rows = v2Rows().filter((r) => r.stage !== 'cancelled');
    return { data: rptLotRows().map((b) => ({ id: b.id, all: b.all, nNow: b.nNow, nLast: b.nLast, sNow: b.sNow, sLast: b.sLast, who: b.who, co: b.co })), lots: LOTS.length, now: rows.filter((r) => v2Ym(r.ordered) === ym).length, last: rows.filter((r) => v2Ym(r.ordered) === last).length, sNow: rows.filter((r) => v2Ym(r.ordered) === ym).reduce((n, r) => n + r.sub, 0), foot: [...document.querySelectorAll('#rpt-lot-table tfoot td')].map((x) => x.textContent), n: S.sales.length }; });
  ok('lot totals has a line for every lot', l0.data.length === l0.lots && await rows(p, '#rpt-lot-table') === l0.lots);
  const lh = await heads(p, '#rpt-lot-table');
  ok('lot columns: main salesperson, rent-to-own company, all orders, orders and sales this month and last month', ['Lot', 'State', 'Main salesperson', 'Rent-to-own company', 'All orders', 'Orders this month', 'Orders last month', 'Sales this month', 'Sales last month'].every((h, i) => lh[i] === h), lh);
  ok('the totals line adds up to the orders', Number(l0.foot[4]) === l0.n && Number(l0.foot[5]) === l0.now && Number(l0.foot[6]) === l0.last && l0.data.reduce((n, b) => n + b.nNow, 0) === l0.now && Math.abs(l0.data.reduce((n, b) => n + b.sNow, 0) - l0.sNow) < 0.01 && l0.now + l0.last >= 1, l0.foot);
  const sb = l0.data.find((b) => b.id === 'statesboro');
  ok('a lot shows its main salesperson and its rent-to-own company', sb.who === 'Sam Carter' && sb.co === 'JMAG LLC' && l0.data.find((b) => b.all === 0).who === 'Nobody yet', sb);
  await p.locator('#rpt-lot-table button[data-lot=statesboro]').click();
  const one = await p.evaluate(() => ({ sel: document.getElementById('rpt-lots-lot').value, strip: [...document.querySelectorAll('#rpt-lot-strip .ssm-cell')].map((c) => c.innerText.replace(/\n/g, ' ')), orders: [...document.querySelectorAll('#rpt-lot-one .v2-table tbody tr')].map((tr) => tr.children[0].textContent), sub: v2Rows().find((r) => r.id === 'STB-3102').sub }));
  ok('pressing a lot shows that lot’s totals: total sales, new builds, lot sales, cancelled', one.sel === 'statesboro' && one.strip.length === 4 && /^Total sales \$5,820\.00 1 order/.test(one.strip[0]) && /^New builds 1/.test(one.strip[1]) && /^Lot sales 0/.test(one.strip[2]) && /^Cancelled 0/.test(one.strip[3]) && one.orders.join() === 'STB-3102', one);
  await shot(p, 'lot-totals');
  await p.evaluate(() => { const s = S.sales.find((x) => x.id === 'STB-3102'); s._was = s.office.cancel; s.office.cancel = { at: Date.now(), reason: 'Check' }; s._st = s.status; s.status = 'Cancelled'; render(); });
  const can = await p.evaluate(() => ({ stage: ofStage(S.sales.find((x) => x.id === 'STB-3102')), strip: [...document.querySelectorAll('#rpt-lot-strip .ssm-cell b')].map((b) => b.textContent) }));
  ok('a cancelled order moves out of the sales and into Cancelled', can.stage === 'cancelled' && can.strip[0] === '$0.00' && can.strip[3] === '1', can);
  await p.evaluate(() => { const s = S.sales.find((x) => x.id === 'STB-3102'); s.office.cancel = s._was; s.status = s._st; render(); });
  await p.evaluate(() => { ssrLotSet('florence', 'rtoCo', OF.set.rtoCos[0]); });
  ok('the rent-to-own company follows the lot’s own pick in Settings, Rules', await p.evaluate(() => rptLotRows().find((b) => b.id === 'florence').co === OF.set.rtoCos[0]));
  const lx = await csv(p, () => rptLotExport());
  ok('lot totals export saves every lot', lx.name === 'lot-totals.csv' && lx.text.split('\n').length === l0.lots + 1, [lx.name]);

  /* H. the sale date feeds the reports */
  const sd = await p.evaluate(() => { const s = S.sales.find((x) => x.id === 'CNW-0934'); s.saleDate = '2026-11-15'; const r = v2Rows().find((x) => x.id === 'CNW-0934'), out = { ym: v2Ym(r.ordered), lot: rptLotRows().find((b) => b.id === 'conway') }; delete s.saleDate; return { ym: out.ym, nNow: out.lot.nNow, nLast: out.lot.nLast, back: v2Ym(v2Rows().find((x) => x.id === 'CNW-0934').ordered) }; });
  ok('an order with a changed sale date is counted in that month', sd.ym === '2026-11' && sd.back !== '2026-11', sd);

  /* I. the other reports still work */
  await tab(p, 'pay');
  ok('the Payments report still opens with its chart', await p.evaluate(() => !!document.getElementById('ssm-chart') && document.querySelectorAll('#ssm-pay-table tbody tr').length > 3));
  await tab(p, 'comm');
  ok('the Dealer commission report still opens', /Dealer commission report/.test(await p.locator('.v2-title').innerText()));
  await tab(p, 'dealer');
  ok('the monthly per-dealer report still opens', (await p.locator('#app').innerText()).length > 200);
  ok('no report is wider than the screen on a computer', !(await wide(p)));

  /* J. phone */
  const ph1 = await open(true);
  for (const k of ['sales', 'tax', 'stock', 'plant', 'deliv', 'lots']) {
    await tab(ph1, k);
    await ph1.waitForTimeout(120);
    ok(`phone: the ${k} report fits the screen`, !(await wide(ph1)) && (await ph1.locator('#app').innerText()).length > 200);
    if (k === 'stock') await shot(ph1, 'phone-stock-report');
    if (k === 'deliv') await shot(ph1, 'phone-deliveries-report');
    if (k === 'lots') await shot(ph1, 'phone-lot-totals');
  }
  ok('phone: chart words are big enough to read', await ph1.evaluate(() => { V2.tab = 'plant'; render(); const t = document.querySelector('#rpt-plant-weeks .ssm-ax'); return t.getBoundingClientRect().height >= 9; }));

  ok('no page errors', errors.length === 0, errors.slice(0, 3));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
