// Office money at a glance: dollar strip, facts on order rows, delivered and owed, Payments report.
// node 33-office-money.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://localhost:8765/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };
const near = (a, b) => Math.abs(a - b) < 0.011;
const num = (t) => Number(String(t).replace(/[^0-9.-]/g, ''));

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (phone) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 1000 }, deviceScaleFactor: 2, acceptDownloads: true });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(L, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof SSM === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    return p;
  };
  const shot = async (p, name) => { if (PIC) { await p.waitForTimeout(250); await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: true }); } };
  const p = await open(false);

  /* A. the dollar strip above the to-do list */
  await p.evaluate(() => go('office'));
  const st = await p.evaluate(() => {
    const open = ofAll().filter((s) => ['review', 'hold', 'approved'].includes(ofStage(s))), sum = (l) => l.reduce((n, s) => n + ofTotals(s).total, 0);
    const cells = [...document.querySelectorAll('#ssm-strip .ssm-cell')].map((c) => ({ name: c.querySelector('small').innerText, d: c.querySelector('b').innerText, n: c.querySelector('span').innerText }));
    const strip = document.getElementById('ssm-strip'), list = document.getElementById('of-list'), tiles = document.querySelector('.ops-tiles');
    return { cells, builds: open.filter((s) => s.path !== 'lot'), nb: open.filter((s) => s.path !== 'lot').length, nl: open.filter((s) => s.path === 'lot').length, db: sum(open.filter((s) => s.path !== 'lot')), dl: sum(open.filter((s) => s.path === 'lot')),
      above: strip && list && (strip.compareDocumentPosition(list) & 4) > 0 && (tiles.compareDocumentPosition(strip) & 4) > 0, text: strip?.innerText || '' };
  });
  ok('Office to-do has a dollar strip above the list', st.cells.length === 3 && st.above, st.cells);
  ok('strip names new builds, lot sales and total', /New builds/.test(st.cells[0]?.name) && /Lot sales/.test(st.cells[1]?.name) && /Total/.test(st.cells[2]?.name), st.cells);
  ok('new builds: count and dollars match the orders', near(num(st.cells[0].d), Math.round(st.db)) || near(num(st.cells[0].d), st.db) && parseInt(st.cells[0].n) === st.nb, [st.cells[0], st.db, st.nb]);
  ok('new builds count is right', parseInt(st.cells[0].n) === st.nb && st.nb > 0, [st.cells[0].n, st.nb]);
  ok('lot sales: count and dollars match the orders', parseInt(st.cells[1].n) === st.nl && Math.abs(num(st.cells[1].d) - st.dl) < 1, [st.cells[1], st.dl]);
  ok('total is the two added up', Math.abs(num(st.cells[2].d) - (st.db + st.dl)) < 1.5 && parseInt(st.cells[2].n) === st.nb + st.nl, st.cells[2]);
  ok('strip says what it counts and that the orders are samples', /not delivered and not cancelled/.test(st.text) && /sample orders/.test(st.text), st.text);
  await shot(p, 'todo');
  await p.evaluate(() => { OF.lot = 'florence'; render(); });
  const one = await p.evaluate(() => ({ n: parseInt(document.querySelectorAll('#ssm-strip .ssm-cell span')[2].innerText), want: ofAll().filter((s) => saleLot(s).id === 'florence' && ['review', 'hold', 'approved'].includes(ofStage(s))).length }));
  ok('strip follows the lot picker', one.n === one.want && one.want >= 1, one);
  await p.locator('.qc-filter input.search').fill('zzzz');
  ok('strip follows the search box', await p.evaluate(() => parseInt(document.querySelectorAll('#ssm-strip .ssm-cell span')[2].innerText)) === 0);
  await p.evaluate(() => { OF.lot = 'All'; OF.q = ''; render(); });

  /* B. more facts on each order row */
  await p.evaluate(() => { OF.tab = 'approved'; go('of-orders'); });
  const rows = await p.evaluate(() => [...document.querySelectorAll('#of-orders .ops-row')].map((r) => ({ id: r.querySelector('.serial').innerText, facts: r.querySelector('.ssm-facts')?.innerText || '', rush: !!r.querySelector('.ssm-rush') })));
  ok('every order row has the extra facts line', rows.length >= 2 && rows.every((r) => /Ordered/.test(r.facts) && /Total \$/.test(r.facts) && /Down payment/.test(r.facts) && /Paid by/.test(r.facts)), rows);
  const grv = rows.find((r) => r.id === 'GRV-0020'), rav = rows.find((r) => r.id === 'RAV-5538');
  const want = await p.evaluate(() => { const s = ofSale('GRV-0020'), t = ofTotals(s); return { total: t.total, bal: t.balance, down: s.money.payments[0].amount, way: s.money.payments[0].method }; });
  ok('cash order: total, down payment, balance and way paid are the order’s own', grv && grv.facts.includes(`Total $${Math.round(want.total).toLocaleString('en-US')}`) && grv.facts.includes(want.way) && /Balance \$/.test(grv.facts) && /Down payment \$/.test(grv.facts), [grv, want]);
  ok('rent-to-own order says what the RTO company pays, not a balance', rav && /(RTO|Rent-to-own) company pays \$/.test(rav.facts) && !/Balance/.test(rav.facts), rav);
  ok('one sample order carries the Rush mark, and the page says so', rows.filter((r) => r.rush).length === 1 && rows.find((r) => r.rush).id === 'LUG-0320' && await p.evaluate(() => /LUG-0320\) carries the Rush mark/.test(document.querySelector('.ssm-rushnote')?.innerText || '')), rows);
  ok('a real rush tick on a sale shows the mark too', await p.evaluate(() => { const s = ofSale('GRV-0020'); s.c.rush = true; const yes = /ssm-rush/.test(ofRow(s)); delete s.c.rush; return yes && !/ssm-rush/.test(ofRow(s)); }));
  await shot(p, 'orders');
  ok('Open still works from a row', await p.evaluate(() => { document.querySelector('#of-orders .ops-row button').click(); return S.page === 'of-order'; }));

  /* C. delivered and still owed */
  await p.evaluate(() => go('of-pay'));
  const ow = await p.evaluate(() => {
    const el = document.getElementById('ssm-owed');
    return { cells: [...el.querySelectorAll('.ssm-cell')].map((c) => [c.querySelector('small').innerText.trim(), num(c.querySelector('b').innerText), parseInt(c.querySelector('span').innerText)]), rows: [...el.querySelectorAll('.ssm-orow')].map((r) => r.innerText), text: el.innerText, tile: document.querySelectorAll('.ops-tiles .kpi')[1].innerText };
    function num(t) { return Number(String(t).replace(/[^0-9.-]/g, '')); }
  });
  ok('Payments has “Delivered and still owed” split three ways with a total', ow.cells.length === 4 && /Rent-to-own/.test(ow.cells[0][0]) && /Finance/.test(ow.cells[1][0]) && /Cash/.test(ow.cells[2][0]) && /Total still owed/.test(ow.cells[3][0]), ow.cells);
  ok('sample numbers: RTO 5,827.50, finance 6,532, cash 2,082', near(ow.cells[0][1], 5827.5) && near(ow.cells[1][1], 6532) && near(ow.cells[2][1], 2082), ow.cells);
  ok('total is the three added up', near(ow.cells[3][1], ow.cells[0][1] + ow.cells[1][1] + ow.cells[2][1]) && ow.cells[3][2] === 3, ow.cells[3]);
  ok('each row shows delivered day, down payment, what is owed and who to collect from', ow.rows.length === 3 && ow.rows.every((t) => /(\d\d\/\d\d\/\d{4}|[A-Z][a-z]{2} \d+)/.test(t) && /Sample/.test(t)) && /JMAG LLC/.test(ow.rows[0]) && /The customer/.test(ow.rows[2]), ow.rows);
  ok('says the three orders are made up', /made-up sample orders/.test(ow.text));
  const before = parseInt(ow.tile);
  const after = await p.evaluate(() => {
    const s = ofSale('GRV-0020'); s.status = 'Delivered'; s.deliveredAt = odToday(); render();
    const el = document.getElementById('ssm-owed'), t = ofTotals(s);
    OF.payTab = 'owing'; render();
    return { tile: parseInt(document.querySelectorAll('.ops-tiles .kpi')[1].innerText), listed: /GRV-0020/.test(document.getElementById('of-pay').innerText), panel: /GRV-0020/.test(document.getElementById('ssm-owed').innerText), bal: t.balance, cash: document.querySelectorAll('#ssm-owed .ssm-cell b')[2].innerText };
  });
  ok('a delivered cash order that owes money stays in the “balances due” tile', after.tile === before && after.listed && after.bal > 0, [before, after]);
  ok('and it shows in “Delivered and still owed” under cash', after.panel && near(num(after.cash), 2082 + after.bal), after);
  await shot(p, 'owed');
  const rtoD = await p.evaluate(() => { const s = ofSale('RAV-5538'); s.status = 'Delivered'; s.deliveredAt = odToday(); render(); const t = ofTotals(s); return { cell: document.querySelectorAll('#ssm-owed .ssm-cell b')[0].innerText, want: 5827.5 + t.total - t.paid, n: document.querySelectorAll('#ssm-owed .ssm-orow').length }; });
  ok('a delivered rent-to-own order shows what the RTO company still owes', near(num(rtoD.cell), rtoD.want) && rtoD.n === 5, rtoD);
  await p.evaluate(() => { OF.lot = 'lexington'; render(); });
  ok('the delivered list follows the lot picker', await p.evaluate(() => document.querySelectorAll('#ssm-owed .ssm-orow').length === 1 && /SMP-D01/.test(document.querySelector('#ssm-owed .ssm-olist').innerText)));
  await p.evaluate(() => { OF.lot = 'All'; for (const id of ['GRV-0020', 'RAV-5538']) { const s = ofSale(id); s.status = 'Processed · Sold'; delete s.deliveredAt; } OF.payTab = 'confirm'; render(); });

  /* D. Payments report */
  await p.evaluate(() => go('of-reports'));
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#v2-rep-tabs button')].map((b) => b.innerText.trim()));
  ok('Reports has a Payments tab', tabs.includes('Payments') && tabs.length === 5, tabs);
  await p.locator('#v2-rep-tabs button', { hasText: 'Payments' }).click();
  const rep = await p.evaluate(() => {
    const all = ssmPayRows(), amts = all.map((r) => r.amount), sum = amts.reduce((a, b) => a + b, 0);
    return { title: document.querySelector('.v2-title')?.innerText, note: document.querySelector('.v2-note')?.innerText, stats: [...document.querySelectorAll('#ssm-stats b')].map((b) => b.innerText), n: all.length, sum, min: Math.min(...amts), max: Math.max(...amts),
      rows: document.querySelectorAll('#ssm-pay-table tbody tr').length, heads: [...document.querySelectorAll('#ssm-pay-table th')].map((h) => h.innerText.toLowerCase()), foot: document.querySelector('#ssm-pay-table tfoot')?.innerText || '',
      bars: document.querySelectorAll('#ssm-chart .ssm-bar').length, legend: document.querySelector('.ssm-legend')?.innerText || '', aria: document.querySelector('#ssm-chart svg')?.getAttribute('aria-label') || '', filters: ['who', 'co', 'way', 'from', 'to'].map((k) => !!document.getElementById('ssm-f-' + k)) };
  });
  ok('Payments report opens and says the numbers are samples', /Payments report/.test(rep.title) && /sample orders/i.test(rep.note) && /payment system/.test(rep.note), rep);
  ok('every payment is a row', rep.rows === rep.n && rep.n >= 10, [rep.rows, rep.n]);
  ok('columns: date, order, customer, building, type, way paid, salesperson, taken by, amount', ['date', 'order', 'customer', 'building', 'type', 'way paid', 'salesperson', 'taken by', 'amount'].every((h) => rep.heads.includes(h)), rep.heads);
  ok('totals: count, total, smallest, average, largest', rep.stats.length === 5 && Number(rep.stats[0]) === rep.n && near(num(rep.stats[1]), rep.sum) && near(num(rep.stats[2]), rep.min) && near(num(rep.stats[3]), Math.round(rep.sum / rep.n * 100) / 100) && near(num(rep.stats[4]), rep.max), rep.stats);
  ok('table foot has the same total', rep.foot.includes(rep.stats[1]), rep.foot);
  ok('chart: bars by week, a legend for the three types, words for screen readers', rep.bars >= 3 && /Cash/.test(rep.legend) && /Rent-to-own/.test(rep.legend) && /Finance/.test(rep.legend) && /each week/.test(rep.aria), rep);
  ok('chart bars add up to the total', await p.evaluate(() => { const t = [...document.querySelectorAll('.ssm-bar')].reduce((n, b) => n + Number(b.dataset.tip.split('$').pop().replace(/,/g, '')), 0); return Math.abs(t - ssmPayRows().reduce((n, r) => n + r.amount, 0)) < 0.5; }));
  await p.locator('.ssm-bar').first().hover();
  ok('pointing at a bar shows its week, type and amount', await p.evaluate(() => { const t = document.getElementById('ssm-tip'); return !t.hidden && /Week of .* · .* · \$/.test(t.innerText); }));
  ok('five filters: salesperson, company, way paid, from, to', rep.filters.every(Boolean), rep.filters);
  await shot(p, 'payments-report');
  await p.selectOption('#ssm-f-who', 'Jo Whitaker');
  const f1 = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#ssm-pay-table tbody tr')].map((r) => r.innerText), n: Number(document.querySelector('#ssm-stats b').innerText) }));
  ok('salesperson filter keeps only that person’s orders', f1.rows.length === 3 && f1.n === 3 && f1.rows.every((t) => /Jo Whitaker/.test(t)), f1);
  await p.selectOption('#ssm-f-who', '');
  await p.selectOption('#ssm-f-co', 'Sample Finance Co');
  ok('company filter works', await p.evaluate(() => { const r = [...document.querySelectorAll('#ssm-pay-table tbody tr')]; return r.length === 2 && r.every((x) => /SMP-D02/.test(x.innerText)); }));
  await p.selectOption('#ssm-f-co', '');
  await p.selectOption('#ssm-f-way', 'Cash');
  ok('way-paid filter works', await p.evaluate(() => { const r = [...document.querySelectorAll('#ssm-pay-table tbody tr')]; return r.length === 1 && /SMP-D03/.test(r[0].innerText) && document.querySelectorAll('#ssm-stats b')[1].innerText === '$398.00'; }));
  await p.selectOption('#ssm-f-way', '');
  const day = await p.evaluate(() => { const d = new Date(Date.now() - 7 * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  await p.fill('#ssm-f-from', day); await p.dispatchEvent('#ssm-f-from', 'change');
  const f2 = await p.evaluate((d) => ({ rows: document.querySelectorAll('#ssm-pay-table tbody tr').length, want: ssmPayRows().filter((r) => r.at >= Date.parse(d + 'T00:00:00')).length, all: ssmPayRows().length }), day);
  ok('date filter works', f2.rows === f2.want && f2.want < f2.all && f2.want > 0, f2);
  await p.fill('#ssm-f-to', '2020-01-01'); await p.dispatchEvent('#ssm-f-to', 'change');
  ok('no payments: plain words, no chart, no broken numbers', await p.evaluate(() => /Nothing here for these choices/.test(document.getElementById('ssm-pay-table').innerText) && !document.getElementById('ssm-chart') && document.querySelectorAll('#ssm-stats b')[2].innerText === '-'));
  await p.evaluate(() => { SSM.pay.from = SSM.pay.to = ''; render(); });
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.locator('.v2-filters button', { hasText: 'Export' }).click()]);
  const csv = await p.evaluate(() => V2.csv.split('\n'));
  ok('Export saves a spreadsheet file with every payment', !!dl && /payments-report\.csv/.test(dl.suggestedFilename()) && csv.length === rep.n + 1 && /^Date,Order,Customer,Building,Type,Way paid,Salesperson/.test(csv[0]), [dl && dl.suggestedFilename(), csv.length, csv[0]]);
  ok('a new payment in Office shows up in the report', await p.evaluate(() => { const s = ofSale('CNW-0934'), n = ssmPayRows().length; s.money.payments.push({ amount: 441.5, method: 'Check', at: Date.now(), confirmed: true }); render(); const yes = ssmPayRows().length === n + 1 && /CNW-0934/.test(document.querySelector('#ssm-pay-table tbody tr').innerText); s.money.payments.pop(); render(); return yes; }));
  ok('the other four reports still open', await p.evaluate(() => ['sales', 'tax', 'comm', 'dealer'].every((k) => { V2.tab = k; render(); return (document.querySelector('.v2-title, #app h2')?.innerText || '').length > 3 && !document.getElementById('ssm-stats'); })));

  /* E. words and made-up data */
  const words = await p.evaluate(() => { const out = []; for (const pg of ['office', 'of-orders', 'of-pay']) { go(pg); out.push(document.getElementById('app').innerText); } V2.tab = 'pay'; go('of-reports'); out.push(document.getElementById('app').innerText); return out.join('\n'); });
  ok('no hard words on the new parts', !/\b(kanban|ledger entry|KPI|aggregate|transaction id|V2)\b/i.test(words.replace(/Product notes[\s\S]*?(?=\n\n|$)/g, '')));
  ok('sample order ids are plainly made up', await p.evaluate(() => SSM.sample.every((x) => /^SMP-D0\d$/.test(x.id)) && SSM.sample.length === 3));

  /* F. phone */
  const ph = await open(true);
  for (const [pg, name] of [['office', 'phone-todo'], ['of-pay', 'phone-owed'], ['of-reports', 'phone-payments']]) {
    await ph.evaluate((x) => { V2.tab = 'pay'; go(x); }, pg);
    const w = await ph.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, strip: !!document.querySelector('.ssm-strip, #ssm-stats') }));
    ok(`phone: ${pg} fits the screen`, w.over <= 1 && w.strip, w);
    await shot(ph, name);
  }
  ok('phone: chart fits inside its card', await ph.evaluate(() => { const s = document.querySelector('#ssm-chart svg').getBoundingClientRect(); return s.right <= innerWidth && s.width > 250; }));
  ok('no page errors', errors.length === 0, errors.slice(0, 3));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
