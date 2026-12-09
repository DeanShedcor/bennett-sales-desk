// More on the reports: the stock chart by year, plant charts and pick lists, deliveries charts, columns and pick lists,
// and the Payments report's new charts, columns and pick lists (ss-reports.js and ss-reports2.js).
// node 46-report-more.js <url> [pic]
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
    await p.waitForFunction(() => typeof RPT === 'object' && typeof RPT2 === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    return p;
  };
  const shot = async (p, name, sel) => {
    if (!PIC) return;
    await p.waitForTimeout(250);
    await p.evaluate(() => { document.getElementById('toast').style.visibility = 'hidden'; scrollTo(0, 0); });
    if (sel) { await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, -150)); await p.waitForTimeout(150); await p.screenshot({ path: `${PIC}-${name}.png` }); }
    else await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: true });
    await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; scrollTo(0, 0); });
  };
  const tab = (p, k) => p.evaluate((key) => { go('of-reports'); V2.tab = key; render(); }, k);
  const set = (p, id, v) => p.evaluate(([i, val]) => { const el = document.getElementById(i); el.value = val; el.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
  const heads = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(`${s} thead th`)].map((x) => x.textContent.trim()), sel);
  const rows = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(`${s} tbody tr`)].filter((tr) => tr.children.length > 1).length, sel);
  const stats = (p, id) => p.evaluate((i) => Object.fromEntries([...document.querySelectorAll(`#${i} div`)].map((d) => [d.querySelector('small').textContent, d.querySelector('b').textContent])), id);
  const bars = (p, id) => p.evaluate((i) => [...document.querySelectorAll(`#${i} .rpt-bar`)].map((b) => ({ name: b.querySelector('span').textContent, n: parseInt(b.querySelector('em').textContent, 10), money: Number((b.querySelector('em small')?.textContent || '').replace(/[^\d.]/g, '')) })), id);
  const opts = (p, id) => p.evaluate((i) => [...document.getElementById(i).options].map((o) => o.value).filter(Boolean), id);
  const csv = async (p, fn) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.evaluate(fn)]); return { name: dl && dl.suggestedFilename(), text: await p.evaluate(() => V2.csv) }; };
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  const dollars = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const p = await open(false);
  const year = new Date().getFullYear();

  /* A. Stock: the chart by year (SS-098) */
  await tab(p, 'stock');
  const y0 = await p.evaluate(() => ({ bars: [...document.querySelectorAll('#rpt-stock-years path[data-year]')].map((b) => [Number(b.dataset.year), b.classList.contains('soft'), b.querySelector('title').textContent]), vals: [...document.querySelectorAll('#rpt-stock-years .ssm-val')].map((t) => Number(t.textContent)),
    made: document.querySelectorAll('#rpt-stock-years .rpt-made').length, worth: [...document.querySelectorAll('#rpt-stock-years .rpt-worth')].map((t) => t.textContent), aria: document.querySelector('#rpt-stock-years svg').getAttribute('aria-label'), hint: document.querySelector('#rpt-stock-years .v2-hint').textContent,
    title: document.querySelector('#rpt-stock-years h3').textContent, data: rptStockData().length, sum: rptStockData().reduce((n, r) => n + (Number(r.worth) || 0), 0), sample: RPT_YEARS, first: document.querySelector('#rpt-stock-charts').firstElementChild.id }));
  ok('stock report has a chart by year with four years, oldest first', y0.bars.length === 4 && y0.bars.every((b, i) => b[0] === year - 3 + i) && /by year/i.test(y0.title) && y0.first === 'rpt-stock-years', y0.bars);
  ok('this year’s bar is every stock building on the page, with what they are worth', y0.vals[3] === y0.data && y0.worth[3] === '$' + Math.round(y0.sum).toLocaleString('en-US') && y0.bars[3][1] === false, [y0.vals, y0.data, y0.worth, y0.sum]);
  ok('each bar says how many and what they were worth', y0.bars.every((b) => /\d+ buildings worth \$[\d,]+/.test(b[2])) && y0.worth.length === 4 && y0.worth.every((w) => /^\$[\d,]+$/.test(w)), y0.bars);
  ok('the three older years are made-up numbers and say “sample” in words', y0.made === 3 && y0.bars.slice(0, 3).every((b, i) => b[1] === true && /\(sample\)/.test(b[2]) && y0.vals[i] === y0.sample[i][0]) && (y0.aria.match(/\(sample\)/g) || []).length === 3 && /made-up/.test(y0.hint), [y0.made, y0.hint, y0.aria]);
  ok('the older charts are still there', await p.evaluate(() => ['rpt-stock-where', 'rpt-stock-lot', 'rpt-stock-model'].every((i) => document.querySelectorAll(`#${i} .rpt-bar`).length > 0)));
  await shot(p, 'stock-by-year', '#rpt-stock-charts');
  await set(p, 'rpt-stock-lot', 'statesboro');
  const y1 = await p.evaluate(() => ({ vals: [...document.querySelectorAll('#rpt-stock-years .ssm-val')].map((t) => Number(t.textContent)), data: rptStockData().length }));
  ok('a pick list changes this year’s bar and leaves the sample years alone', y1.vals[3] === y1.data && y1.data > 0 && y1.data < y0.data && y1.vals.slice(0, 3).every((v, i) => v === y0.vals[i]), [y1, y0.vals]);
  await set(p, 'rpt-stock-lot', '');
  ok('a year the app really has buildings for is counted, not made up', await p.evaluate((yr) => { const it = rptStockYears([{ ordered: new Date(yr - 1, 5, 1), worth: 100 }, { ordered: new Date(yr - 1, 6, 1), worth: 50 }]).find((x) => x[0] === yr - 1); return it[1] === 2 && it[2] === 150 && it[3] === false; }, year));
  ok('the year follows the “Dates look at” pick', await p.evaluate(() => { RPT.stock.by = 'delivered'; const got = rptStockYears(rptStockRows())[3][1], want = rptStockRows().filter((r) => r.delivered && r.delivered.getFullYear() === new Date().getFullYear()).length; RPT.stock.by = 'ordered'; render(); return got === want; }));

  /* B. Plant: charts by lot and by model, and seven more pick lists (SS-102, SS-104) */
  await tab(p, 'plant');
  const pl0 = await p.evaluate(() => ({ rows: rptPlantRows().map((r) => ({ id: r.id, lot: r.lot, lotId: r.lotId, model: r.model, customer: r.customer, driver: r.driver, plant: r.plant, hold: !!r.hold, status: r.status })), lot: rptCount(rptPlantData(), 'lot'), model: rptCount(rptPlantData(), 'model') }));
  const plLot = await bars(p, 'rpt-plant-lot'), plModel = await bars(p, 'rpt-plant-model');
  ok('plant report has a chart by lot', plLot.length >= 3 && plLot.every((b, i) => b.name === pl0.lot[i][0] && b.n === pl0.lot[i][1]) && pl0.lot.reduce((n, x) => n + x[1], 0) === pl0.rows.length, plLot);
  ok('plant report has a chart by model', plModel.length >= 3 && plModel.every((b, i) => b.name === pl0.model[i][0] && b.n === pl0.model[i][1]) && pl0.model.reduce((n, x) => n + x[1], 0) === pl0.rows.length, plModel);
  ok('the three older plant charts are still there', await p.evaluate(() => document.querySelectorAll('#rpt-plant-weeks .ssm-val').length > 3 && ['rpt-plant-step', 'rpt-plant-type'].every((i) => document.querySelectorAll(`#${i} .rpt-bar`).length > 0)));
  ok('plant pick lists: model, customer, lot, driver, plant, on hold, order status', await p.evaluate(() => ['model', 'customer', 'lot', 'driver', 'plant', 'hold', 'status'].every((k) => !!document.getElementById('rpt-plant-' + k)) && ['stage', 'type', 'build', 'paint', 'roof', 'roofKind', 'siding', 'by', 'from', 'to'].every((k) => !!document.getElementById('rpt-plant-' + k))));
  ok('every plant row has a plant and an order status', pl0.rows.every((r) => r.plant && r.status), pl0.rows.filter((r) => !r.plant || !r.status));
  await shot(p, 'plant-report');
  for (const [key, name, field] of [['model', 'Model', 'model'], ['customer', 'Customer', 'customer'], ['lot', 'Lot', 'lotId'], ['driver', 'Driver', 'driver'], ['plant', 'Plant', 'plant'], ['status', 'Order status', 'status']]) {
    const list = await opts(p, 'rpt-plant-' + key), v = list[list.length - 1];
    await set(p, 'rpt-plant-' + key, v);
    ok(`the plant ${name} pick list works`, list.length >= 1 && await p.evaluate(([f, val]) => rptPlantData().length > 0 && rptPlantData().every((r) => r[f] === val) && [...document.querySelectorAll('#rpt-plant-table tbody tr')].filter((tr) => tr.children.length > 1).length === rptPlantData().length, [field, v]), [list.length, v]);
    await set(p, 'rpt-plant-' + key, '');
  }
  const held = await p.evaluate(() => { const u = prUnits().find((x) => x.hold) || prUnits().find((x) => x.phase > 1); if (!u.hold) PR.holds[u.id] = { reason: 'Waiting on a part', at: Date.now() }; render(); return u.id; });
  await set(p, 'rpt-plant-hold', 'yes');
  const h1 = await p.evaluate(() => rptPlantData().map((r) => [r.id, r.hold]));
  ok('On hold: “On hold” keeps only the held buildings', h1.length >= 1 && h1.every((r) => r[1]) && h1.some((r) => r[0] === held) && await rows(p, '#rpt-plant-table') === h1.length, h1);
  await set(p, 'rpt-plant-hold', 'no');
  const h2 = await p.evaluate(() => rptPlantData().map((r) => [r.id, r.hold]));
  ok('On hold: “Not on hold” leaves them out', h2.length === pl0.rows.length - h1.length && h2.every((r) => !r[1]), [h2.length, pl0.rows.length, h1.length]);
  await set(p, 'rpt-plant-hold', '');
  const ph0 = await heads(p, '#rpt-plant-table');
  ok('plant columns keep their order and end with Plant and Order status', ['Serial number', 'Model', 'Size', 'Type', 'Customer', 'Lot', 'Build step', 'Rush', 'On hold', 'Built by', 'Painted by', 'Roofed by', 'Driver', 'Ordered', 'Approved', 'Finished', 'Price', 'Plant', 'Order status'].every((h, i) => ph0[i] === h) && ph0.length === 19, ph0);
  ok('the plant totals line has a cell for every column', await p.evaluate(() => document.querySelector('#rpt-plant-table tfoot tr').children.length === document.querySelectorAll('#rpt-plant-table thead th').length));
  await set(p, 'rpt-plant-model', (await opts(p, 'rpt-plant-model'))[0]);
  const px = await csv(p, () => rptPlantExport());
  ok('plant export has the new columns and only the rows showing', px.name === 'plant-report.csv' && /,Price,Plant,Order status$/.test(px.text.split('\n')[0]) && px.text.split('\n').length === (await p.evaluate(() => rptPlantData().length)) + 1, [px.name, px.text.split('\n')[0]]);
  await set(p, 'rpt-plant-model', '');

  /* C. Deliveries: two more charts, the order price, nine more columns, five more pick lists (SS-105, 106, 107) */
  await tab(p, 'deliv');
  const d0 = await p.evaluate(() => ({ rows: rptDelRows().map((r) => ({ id: r.id, kind: r.kind, status: r.status, price: r.price, stage: r.stage, rush: r.rush, ordered: !!r.ordered, scheduled: !!r.scheduled, delivered: !!r.delivered, updated: !!r.updated, disp: r.disp, from: r.from, to: r.to, customer: r.customer, lot: r.lot, load: r.load, sample: r.sample })), steps: phaseNames, loads: LG.loads.map((l) => [l.id, !!l.date]) }));
  const dKind = await bars(p, 'rpt-del-kind'), dStatus = await bars(p, 'rpt-del-status');
  ok('deliveries has a chart by kind of delivery that adds up to every row', dKind.length === 2 && dKind.every((b) => ['To a lot', 'To a home'].includes(b.name) && b.n === d0.rows.filter((r) => r.kind === b.name).length), dKind);
  ok('deliveries has a chart by status that adds up to every row', dStatus.length >= 2 && dStatus.reduce((n, b) => n + b.n, 0) === d0.rows.length && dStatus.every((b) => b.n === d0.rows.filter((r) => r.status === b.name).length), dStatus);
  ok('the three older deliveries charts are still there', await p.evaluate(() => document.querySelectorAll('#rpt-del-weeks .ssm-val').length > 3 && document.querySelectorAll('#rpt-del-driver .rpt-bar').length >= 3 && document.querySelectorAll('#rpt-del-state .rpt-bar').length >= 2));
  const ds = await stats(p, 'rpt-del-stats'), dp = d0.rows.map((r) => Number(r.price));
  ok('deliveries totals: smallest, average and largest order in dollars', ds['Smallest order'] === dollars(Math.min(...dp)) && ds['Largest order'] === dollars(Math.max(...dp)) && ds['Average order'] === dollars(Math.round(dp.reduce((a, b) => a + b, 0) / dp.length * 100) / 100), [ds, Math.min(...dp), Math.max(...dp)]);
  ok('the miles totals are still there', /miles/.test(ds['Shortest trip']) && /miles/.test(ds['Average trip']) && /miles/.test(ds['Longest trip']) && Number(ds['Buildings moved']) === d0.rows.length, ds);
  ok('every delivery has an order price above $0', dp.every((v) => v > 0), d0.rows.filter((r) => !(Number(r.price) > 0)).map((r) => r.id));
  const dh = await heads(p, '#rpt-del-table');
  ok('deliveries columns keep their order and add build step, rush, three days, expected build date, last updated, dispatcher, order price', ['Day', 'Load', 'Serial number', 'From', 'To', 'Lot', 'State', 'Model', 'Size', 'Kind', 'Miles (about)', 'Driver', 'Status', 'Labels', 'Build step', 'Rush', 'Day ordered', 'Day scheduled', 'Day delivered', 'Expected build date', 'Last updated', 'Dispatcher', 'Order price'].every((h, i) => dh[i] === h) && dh.length === 23, dh);
  ok('the deliveries totals line has a cell for every column and the order price total', await p.evaluate(() => { const f = document.querySelector('#rpt-del-table tfoot tr'); return f.children.length === 23 && /^\$[\d,]+\.\d\d$/.test(f.lastElementChild.textContent); }));
  ok('every delivery has a build step, a day ordered and a dispatcher (or “Not picked yet”)', d0.rows.every((r) => d0.steps.includes(r.stage) && r.ordered && r.disp), d0.rows.filter((r) => !d0.steps.includes(r.stage) || !r.ordered || !r.disp));
  ok('a delivered row has its day delivered; a row on a load with a day has its day scheduled; a load row has a last updated', d0.rows.filter((r) => r.status === 'Delivered').every((r) => r.delivered) && d0.rows.filter((r) => r.load !== '-').every((r) => r.updated && r.scheduled === d0.loads.find((l) => l[0] === r.load)[1]), d0.rows.filter((r) => r.load !== '-'));
  ok('the two made-up rush deliveries show as Rush', (await p.locator('#rpt-del-table tbody tr', { hasText: 'SMP-P04' }).innerText()).includes('Rush') && (await p.locator('#rpt-del-table tbody tr', { hasText: 'SMP-P10' }).innerText()).includes('Rush') && d0.rows.filter((r) => r.rush).length >= 2);
  ok('a home delivery still never shows a street address', d0.rows.filter((r) => r.kind === 'To a home').every((r) => /^Home of /.test(r.to) && !/\d/.test(r.to)));
  await shot(p, 'deliveries-report');
  ok('deliveries pick lists: build step, dispatcher, left from, went to a customer, went to a lot', await p.evaluate(() => ['stage', 'disp', 'origin', 'toCust', 'toLot', 'driver', 'kind', 'status', 'label', 'from', 'to'].every((k) => !!document.getElementById('rpt-del-' + k))));
  for (const [key, name, test] of [['stage', 'Build step', 'r.stage === v'], ['disp', 'Dispatcher', 'r.disp === v'], ['origin', 'Left from', 'r.from === v'], ['toCust', 'Went to a customer', "r.kind === 'To a home' && r.customer === v"], ['toLot', 'Went to a lot', "r.kind === 'To a lot' && r.lot === v"]]) {
    const list = await opts(p, 'rpt-del-' + key), v = list[0];
    await set(p, 'rpt-del-' + key, v);
    ok(`the deliveries ${name} pick list works`, list.length >= 1 && await p.evaluate(([t, v]) => { const f = new Function('r', 'v', 'return ' + t), d = rptDelData(); return d.length > 0 && d.length < rptDelRows().length + 1 && d.every((r) => f(r, v)) && [...document.querySelectorAll('#rpt-del-table tbody tr')].filter((tr) => tr.children.length > 1).length === d.length; }, [test, v]), [list, v]);
    if (key === 'toCust') ok('went to a customer lists names only, never an address', list.every((n) => !/\d/.test(n)), list);
    await set(p, 'rpt-del-' + key, '');
  }
  ok('the made-up past deliveries carry a made-up dispatcher, so the pick list has names', (await opts(p, 'rpt-del-disp')).some((n) => n !== 'Not picked yet'));
  const more = await p.evaluate(() => {
    const s = ofSale('AA-20411'), u = { saleId: s.id, size: s.c.size, customer: s.customer }, a = rptDelMore(s.id, u, new Map());
    ssoRec(s.id).dispatcher = 'Pat Reyes'; ssoRec(s.id).buildDay = '2027-01-15';
    const b = rptDelMore(s.id, u, new Map(prUnits().map((x) => [x.id, x])));
    delete ssoRec(s.id).dispatcher; delete ssoRec(s.id).buildDay;
    return { price: a.price === ofTotals(s).total, ordered: a.ordered && a.ordered.getTime() === rptSaleDay(s).getTime(), none: a.disp, disp: b.disp, day: b.buildDay && b.buildDay.getFullYear() === 2027 && b.buildDay.getMonth() === 0 && b.buildDay.getDate() === 15, stage: phaseNames.includes(b.stage), rush: b.rush === ssmRush(s) };
  });
  ok('a customer’s building takes its price, day ordered, dispatcher, expected build date and rush from its order', more.price && more.ordered && more.none === 'Not picked yet' && more.disp === 'Pat Reyes' && more.day && more.stage && more.rush, more);
  await set(p, 'rpt-del-kind', 'To a home');
  const dx = await csv(p, () => rptDelExport());
  ok('deliveries export has the new columns, only the rows showing, and plain numbers', dx.name === 'deliveries-report.csv' && /,Labels,Build step,Rush,Day ordered,Day scheduled,Day delivered,Expected build date,Last updated,Dispatcher,Order price$/.test(dx.text.split('\n')[0]) && dx.text.split('\n').length === d0.rows.filter((r) => r.kind === 'To a home').length + 1 && !/\$/.test(dx.text), [dx.name, dx.text.split('\n')[0], dx.text.split('\n').length]);
  await set(p, 'rpt-del-kind', '');

  /* D. Payments: three more charts, seven more columns, six more pick lists (SS-108, 109, 110) */
  await tab(p, 'pay');
  const m0 = await p.evaluate(() => ({ rows: ssmPayRows().map((r) => ({ id: r.id, amount: r.amount, txn: r.txn, serial: r.serial, lotId: r.lotId, lot: r.lot, otype: r.otype, model: r.model, size: r.size, stage: r.stage, sub: r.sub, total: r.total, kind: r.kind, way: r.way, state: r.state, sample: r.sample })),
    v: Object.fromEntries(v2Rows().map((r) => [r.id, [r.sub, r.total]])), made: SSM.sample.map((x) => [x.id, x.total, V2.tax.rates[lotById(x.lotId).state] ?? 0, x.lotId]), steps: phaseNames, kinds: SSM_KIND }));
  const total0 = m0.rows.reduce((n, r) => n + r.amount, 0);
  for (const [id, name, key] of [['rpt2-pay-otype', 'order type', (r) => r.otype], ['rpt2-pay-kind', 'way to buy', (r) => m0.kinds[r.kind]], ['rpt2-pay-way', 'way paid', (r) => r.way]]) {
    const b = await bars(p, id);
    ok(`payments has a chart by ${name}: how many payments and how much`, b.length >= 1 && b.reduce((n, x) => n + x.n, 0) === m0.rows.length && Math.abs(b.reduce((n, x) => n + x.money, 0) - total0) < 0.5 && b.every((x) => x.n === m0.rows.filter((r) => key(r) === x.name).length), b);
  }
  ok('the weekly chart is still there, and its bars are the only ones that add up by week', await p.evaluate(() => !!document.getElementById('ssm-chart') && [...document.querySelectorAll('.ssm-bar')].every((b) => b.closest('#ssm-chart'))));
  const mh = await heads(p, '#ssm-pay-table');
  ok('payments columns keep their order and add payment or refund, serial number, order type, lot, build step and the order’s two totals', ['Date', 'Order', 'Customer', 'Building', 'Type', 'Way paid', 'Salesperson', 'Taken by', 'Amount', 'Status', 'Payment or refund', 'Serial number', 'Order type', 'Lot', 'Build step', 'Order before tax', 'Order with tax'].every((h, i) => mh[i] === h) && mh.length === 17, mh);
  ok('the payments totals line has a cell for every column', await p.evaluate(() => document.querySelector('#ssm-pay-table tfoot tr').children.length === 17));
  ok('every payment on a real order carries that order’s totals', m0.rows.filter((r) => m0.v[r.id]).length >= 8 && m0.rows.filter((r) => m0.v[r.id]).every((r) => r.sub === m0.v[r.id][0] && r.total === m0.v[r.id][1] && r.lot && r.model && r.size && ['Custom build', 'Off the lot'].includes(r.otype) && m0.steps.includes(r.stage)), m0.rows.filter((r) => m0.v[r.id]));
  ok('a made-up delivered order is finished and taxed at its lot’s sample rate', m0.made.every(([id, tot, rate, lotId]) => m0.rows.filter((r) => r.id === id).length > 0 && m0.rows.filter((r) => r.id === id).every((r) => r.sub === tot && Math.abs(r.total - tot * (1 + rate / 100)) < 0.01 && r.stage === 'Build complete' && r.lotId === lotId && r.sample)), m0.made);
  ok('six more pick lists, and the first five are still there', await p.evaluate(() => ['lot', 'otype', 'kind', 'model', 'stage', 'txn'].every((k) => !!document.getElementById('rpt2-f-' + k)) && ['who', 'co', 'way', 'from', 'to'].every((k) => !!document.getElementById('ssm-f-' + k))));
  await shot(p, 'payments-report');
  await shot(p, 'payments-charts', '#rpt2-pay-charts');
  for (const [key, name, field] of [['lot', 'Lot', 'lotId'], ['otype', 'Order type', 'otype'], ['kind', 'Cash or rent-to-own', 'kind'], ['model', 'Model', 'model'], ['stage', 'Build step', 'stage']]) {
    const list = await opts(p, 'rpt2-f-' + key), v = list[list.length - 1];
    await set(p, 'rpt2-f-' + key, v);
    const got = await p.evaluate(() => ({ n: ssmPayData().length, rows: [...document.querySelectorAll('#ssm-pay-table tbody tr')].filter((tr) => tr.children.length > 1).length, stat: Number(document.querySelector('#ssm-stats b').textContent), bars: [...document.querySelectorAll('#rpt2-pay-way .rpt-bar em')].reduce((n, e) => n + parseInt(e.textContent, 10), 0) }));
    const want = m0.rows.filter((r) => r[field] === v).length;
    ok(`the payments ${name} pick list works, and the totals and charts follow it`, list.length >= 1 && want > 0 && got.n === want && got.rows === want && got.stat === want && got.bars === want, [v, want, got]);
    await set(p, 'rpt2-f-' + key, '');
  }
  ok('Cash or rent-to-own lists the ways in plain words', await p.evaluate(() => [...document.getElementById('rpt2-f-kind').options].map((o) => o.textContent).join('|') === ['All', ...Object.entries(SSM_KIND).filter(([k]) => ssmPayRows().some((r) => r.kind === k)).map((x) => x[1])].join('|')));
  await set(p, 'rpt2-f-kind', 'finance');
  await set(p, 'ssm-f-way', 'Check');
  ok('a new pick list and an old one work together', await p.evaluate(() => { const d = ssmPayData(); return d.length === 1 && d[0].id === 'SMP-D02' && d[0].way === 'Check' && document.querySelectorAll('#ssm-pay-table tbody tr').length === 1; }));
  await set(p, 'rpt2-f-kind', ''); await set(p, 'ssm-f-way', '');
  ok('with no refund yet, “Refund” says so in plain words and nothing breaks', await (async () => { await set(p, 'rpt2-f-txn', 'Refund'); const r = await p.evaluate(() => ({ n: ssmPayData().length, text: document.getElementById('ssm-pay-table').innerText, charts: !!document.getElementById('rpt2-pay-charts'), week: !!document.getElementById('ssm-chart'), small: document.querySelectorAll('#ssm-stats b')[2].innerText })); await set(p, 'rpt2-f-txn', ''); return m0.rows.some((x) => x.txn === 'Refund') || (r.n === 0 && /Nothing here for these choices/.test(r.text) && !r.charts && !r.week && r.small === '-'); })());
  const back = await p.evaluate(() => { const s = ofSale('FLO-2121'), pay = s.money.payments[0]; pay.refunded = true; pay.refundedAt = Date.now(); render(); return { amount: Number(pay.amount), n: ssmPayRows().length }; });
  await set(p, 'rpt2-f-txn', 'Refund');
  const r1 = await p.evaluate(() => ({ d: ssmPayData().map((r) => [r.id, r.txn, r.state, r.amount]), cell: document.querySelector('#ssm-pay-table tbody tr').children[10].textContent, rows: document.querySelectorAll('#ssm-pay-table tbody tr').length }));
  ok('a payment that was given back shows as a Refund, and the pick list finds it', r1.d.length === 1 && r1.d[0][0] === 'FLO-2121' && r1.d[0][1] === 'Refund' && r1.d[0][2] === 'Refunded' && r1.d[0][3] === back.amount && r1.cell === 'Refund' && r1.rows === 1, r1);
  await set(p, 'rpt2-f-txn', 'Payment');
  ok('“Payment” leaves the refund out', await p.evaluate((n) => ssmPayData().length === n - 1 && ssmPayData().every((r) => r.txn === 'Payment'), back.n));
  await set(p, 'rpt2-f-txn', '');
  await set(p, 'rpt2-f-lot', 'florence');
  const mx = await csv(p, () => ssmPayExport());
  const mlines = mx.text.split('\n');
  ok('payments export keeps its first columns, adds the new ones, and saves only the rows showing', mx.name === 'payments-report.csv' && /^Date,Order,Customer,Building,Type,Way paid,Salesperson,Rent-to-own or finance company,Taken by,Amount,Status,Payment or refund,Serial number,Order type,Lot,Model,Size,Build step,Order before tax,Order with sample tax$/.test(mlines[0]) && mlines.length === (await p.evaluate(() => ssmPayData().length)) + 1 && mlines.slice(1).every((l) => /Florence/.test(l)) && !/\$/.test(mx.text), [mx.name, mlines[0], mlines.length]);
  await set(p, 'rpt2-f-lot', '');
  ok('the first Payments report is kept as ssmPayOld', await p.evaluate(() => typeof ssmPayOld === 'function' && typeof ssmPayExportOld === 'function' && /Payments report/.test(ssmPayOld())));

  /* E. The table tools still work on the wider tables, and nothing private shows */
  await tab(p, 'deliv');
  await p.waitForTimeout(200);
  ok('the table tools are on the deliveries table', await p.evaluate(() => !!document.querySelector('#rpt-del-table .tbl-bar') && document.querySelectorAll('#rpt-del-table th.tbl-th').length === 23));
  await p.locator('#rpt-del-table thead th', { hasText: 'Order price' }).click();
  const sorted = await p.evaluate(() => [...document.querySelectorAll('#rpt-del-table tbody tr')].filter((tr) => tr.children.length > 1 && !tr.hidden).map((tr) => Number(tr.children[22].textContent.replace(/[^\d.]/g, ''))));
  ok('pressing “Order price” sorts the deliveries by price', sorted.length > 5 && (sorted.every((v, i) => !i || v >= sorted[i - 1]) || sorted.every((v, i) => !i || v <= sorted[i - 1])), sorted);
  await p.evaluate(() => { const t = document.querySelector('#rpt-del-table table'); tblColSet(t.dataset.tblkey, 19, false); });
  ok('a new column can be hidden with Columns', await p.evaluate(() => { const t = document.querySelector('#rpt-del-table table'); return t.tHead.rows[0].cells[19].hidden && !t.tHead.rows[0].cells[18].hidden && t.tFoot.rows[0].cells[19].hidden; }));
  await p.evaluate(() => { const t = document.querySelector('#rpt-del-table table'); tblColSet(t.dataset.tblkey, 19, true); });
  await tab(p, 'pay');
  await p.waitForTimeout(200);
  await p.fill('#ssm-pay-table .tbl-bar [data-tbl=q]', 'refund');
  ok('“Search this list” finds a payment by a word in a new column', await p.evaluate(() => { const r = [...document.querySelectorAll('#ssm-pay-table tbody tr')].filter((tr) => tr.children.length > 1 && !tr.hidden); return r.length === 1 && /FLO-2121/.test(r[0].textContent); }));
  await p.fill('#ssm-pay-table .tbl-bar [data-tbl=q]', '');
  const priv = await p.evaluate(() => { const out = []; for (const k of ['stock', 'plant', 'deliv', 'pay']) { V2.tab = k; render(); out.push(document.getElementById('app').innerText); } return out.join('\n'); });
  ok('no report shows a social security number, a license number or a street address for a home', !/\b\d{3}-\d{2}-\d{4}\b/.test(priv) && !/ssn|social security|license/i.test(priv), (priv.match(/.{0,30}(ssn|social security|license).{0,30}/i) || [''])[0]);
  ok('the other reports still open', await p.evaluate(() => ['sales', 'tax', 'comm', 'dealer', 'lots'].every((k) => { V2.tab = k; render(); return (document.querySelector('.v2-title, #app h2')?.innerText || '').length > 3; })));
  ok('no report is wider than the screen on a computer', await (async () => { for (const k of ['stock', 'plant', 'deliv', 'pay']) { await tab(p, k); if (await wide(p)) return false; } return true; })());

  /* F. Phone */
  const ph = await open(true);
  for (const [k, name] of [['stock', 'stock'], ['plant', 'plant'], ['deliv', 'deliveries'], ['pay', 'payments']]) {
    await tab(ph, k);
    await ph.waitForTimeout(150);
    ok(`phone: the ${name} report fits the screen`, !(await wide(ph)) && (await ph.locator('#app').innerText()).length > 200);
    if (k === 'stock') await shot(ph, 'phone-stock-by-year', '#rpt-stock-years');
    if (k === 'pay') await shot(ph, 'phone-payments-charts', '#rpt2-pay-charts');
    if (k === 'deliv') await shot(ph, 'phone-deliveries-charts', '#rpt-del-kind');
  }
  await tab(ph, 'stock');
  ok('phone: the year chart’s words are big enough to read', await ph.evaluate(() => [...document.querySelectorAll('#rpt-stock-years .ssm-ax')].every((t) => t.getBoundingClientRect().height >= 9) && document.querySelector('#rpt-stock-years .ssm-val').getBoundingClientRect().height >= 10));
  ok('phone: the year chart’s labels do not run into each other', await ph.evaluate(() => { const b = [...document.querySelectorAll('#rpt-stock-years .rpt-worth')].map((t) => t.getBoundingClientRect()); return b.every((r, i) => !i || r.left >= b[i - 1].right + 1); }));
  await tab(ph, 'pay');
  ok('phone: every new chart is one column wide and inside the screen', await ph.evaluate(() => [...document.querySelectorAll('#rpt2-pay-charts .rpt-chart')].every((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; })));

  ok('no page errors', errors.length === 0, errors.slice(0, 3));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
