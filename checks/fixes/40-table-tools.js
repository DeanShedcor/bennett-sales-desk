// Table tools: sort, search, columns, rows on a page and export on every table; List or Table, export and search on every list; the wider top-bar search.
// node 40-table-tools.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://127.0.0.1:4173/', PIC = process.argv[3];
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
    await p.waitForFunction(() => typeof TBL === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    await p.waitForTimeout(300);
    return p;
  };
  const shot = async (p, name, sel) => {
    if (!PIC) return;
    await p.waitForTimeout(250);
    await p.evaluate((s) => { document.getElementById('toast').style.visibility = 'hidden'; if (s) { const el = document.querySelector(s); scrollTo(0, el.getBoundingClientRect().top + scrollY - 150); } else scrollTo(0, 0); }, sel || '');
    await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: !sel });
    await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; });
  };
  const tick = (p) => p.waitForTimeout(80);
  /* what a table shows: column names, the visible rows as text, and how many rows it holds in all */
  const look = (p, sel) => p.evaluate((s) => { const t = document.querySelector(s); if (!t) return null; const n = t.tHead.rows[0].cells.length, rows = [...t.tBodies[0].rows].filter((r) => r.cells.length === n && !r.classList.contains('tbl-none')); const bar = (t.closest('.v2-scroll') || t).previousElementSibling;
    return { heads: [...t.tHead.rows[0].cells].map((c) => c.textContent), shownHeads: [...t.tHead.rows[0].cells].filter((c) => !c.hidden).map((c) => c.textContent), all: rows.length, rows: rows.filter((r) => !r.hidden).map((r) => [...r.cells].map((c) => c.textContent.trim())), sort: [...t.tHead.rows[0].cells].map((c) => c.getAttribute('aria-sort')), bar: bar && bar.matches('.tbl-bar') ? { count: bar.querySelector('.tbl-count').textContent, cols: bar.querySelector('[data-tbl=cols]').textContent, exp: !!bar.querySelector('[data-tbl=export]'), next: !bar.querySelector('[data-tbl=next]').hidden, nextOff: bar.querySelector('[data-tbl=next]').disabled, prevOff: bar.querySelector('[data-tbl=prev]').disabled, per: bar.querySelector('[data-tbl=per]').value } : null, none: t.querySelector('.tbl-none')?.textContent || '' }; }, sel);
  const th = (p, sel, name) => p.evaluate(([s, n]) => { const c = [...document.querySelector(s).tHead.rows[0].cells].find((x) => x.textContent === n); c.click(); }, [sel, name]);
  const col = (t, name) => t.rows.map((r) => r[t.heads.indexOf(name)]);
  const num = (s) => Number(String(s).replace(/[^\d.-]/g, ''));
  const up = (a) => a.every((v, i) => !i || a[i - 1] <= v), down = (a) => a.every((v, i) => !i || a[i - 1] >= v);
  const csv = async (p, fn, arg) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), typeof fn === 'string' ? p.click(fn) : p.evaluate(fn, arg)]); return { name: dl && dl.suggestedFilename(), text: await p.evaluate(() => V2.csv), lines: (await p.evaluate(() => V2.csv)).split('\n') }; };
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  const p = await open(false);

  /* A. every report table: press a column name to sort */
  await p.evaluate(() => { V2.tab = 'sales'; go('of-reports'); });
  const s0 = await look(p, '.v2-table');
  const want = await p.evaluate(() => v2SalesData().length);
  ok('the sales report table has a tools bar and still holds every order', !!s0.bar && s0.all === want && s0.rows.length === want, [s0.all, want, s0.bar]);
  ok('column names read the same as before (the arrow is not part of the name)', s0.heads[0] === 'Order' && s0.heads.includes('Before tax') && s0.heads.every((h) => !/[▲▼↕]/.test(h)) && s0.sort.every((x) => x === 'none'), s0.heads);
  await th(p, '.v2-table', 'Before tax');
  const s1 = await look(p, '.v2-table');
  ok('pressing a money column sorts it smallest first', up(col(s1, 'Before tax').map(num)) && s1.sort[s1.heads.indexOf('Before tax')] === 'ascending' && s1.rows.length === want, col(s1, 'Before tax'));
  await th(p, '.v2-table', 'Before tax');
  const s2 = await look(p, '.v2-table');
  ok('pressing it again sorts it biggest first', down(col(s2, 'Before tax').map(num)) && s2.sort[s2.heads.indexOf('Before tax')] === 'descending' && num(col(s2, 'Before tax')[0]) > num(col(s2, 'Before tax')[want - 1]), col(s2, 'Before tax'));
  await shot(p, 'sorted-sales-report', '.tbl-bar');
  await p.evaluate(() => render());
  const s2b = await look(p, '.v2-table');
  ok('the sort stays when the page is drawn again', col(s2b, 'Order').join() === col(s2, 'Order').join() && s2b.sort[s2b.heads.indexOf('Before tax')] === 'descending');
  await th(p, '.v2-table', 'Before tax');
  const s3 = await look(p, '.v2-table');
  ok('a third press puts the rows back the way they were', col(s3, 'Order').join() === col(s0, 'Order').join() && s3.sort.every((x) => x === 'none'), [col(s3, 'Order'), col(s0, 'Order')]);
  await th(p, '.v2-table', 'Customer');
  const s4 = await look(p, '.v2-table');
  ok('a column of names sorts A to Z', up(col(s4, 'Customer').map((x) => x.toLowerCase())), col(s4, 'Customer'));
  await th(p, '.v2-table', 'Ordered');
  const s5 = await look(p, '.v2-table'), days = await p.evaluate(() => Object.fromEntries(v2SalesData().map((r) => [r.id, r.ordered ? r.ordered.getTime() : 0])));
  ok('a column of dates sorts oldest first', up(col(s5, 'Order').map((id) => Math.floor(days[id] / 864e5))), col(s5, 'Ordered'));
  await p.keyboard.press('Tab');
  await p.evaluate(() => { const c = [...document.querySelector('.v2-table').tHead.rows[0].cells].find((x) => x.textContent === 'Ordered'); c.focus(); });
  await p.keyboard.press('Enter');
  ok('a column name can be pressed with the keyboard too', (await look(p, '.v2-table')).sort.includes('descending'));
  await p.evaluate(() => { TBL.st = {}; render(); });

  /* B. search this list */
  await p.fill('.tbl-bar [data-tbl=q]', 'avery');
  const b1 = await look(p, '.v2-table');
  ok('the search box keeps only the rows with that word', b1.rows.length >= 1 && b1.rows.length < want && b1.rows.every((r) => /avery/i.test(r.join(' '))) && b1.all === want && /found/.test(b1.bar.count), [b1.rows.length, b1.bar]);
  ok('the cursor stays in the search box while typing', await p.evaluate(() => document.activeElement.dataset.tbl === 'q'));
  await p.fill('.tbl-bar [data-tbl=q]', 'zzzz');
  const b2 = await look(p, '.v2-table');
  ok('a word that is nowhere says nothing matches', b2.rows.length === 0 && /Nothing in this list matches/.test(b2.none) && b2.all === want, b2.none);
  await p.fill('.tbl-bar [data-tbl=q]', '');
  ok('clearing the box brings every row back', (await look(p, '.v2-table')).rows.length === want);

  /* C. columns */
  await p.click('.tbl-bar [data-tbl=cols]');
  ok('“Columns” lists every column with a tick', await p.evaluate(() => { const b = [...document.querySelectorAll('.modal [data-tbl=col]')]; return b.length === document.querySelector('.v2-table').tHead.rows[0].cells.length && b.every((x) => x.checked); }));
  await p.click('.modal .tbl-cols label:nth-child(2) input');
  await p.click('.modal .tbl-cols label:nth-child(4) input');
  await shot(p, 'columns-box', '.modal');
  await p.click('.modal button.primary');
  const c1 = await look(p, '.v2-table');
  ok('unticking two columns hides them, in the heading and in every row', c1.shownHeads.length === c1.heads.length - 2 && !c1.shownHeads.includes('Serial number') && !c1.shownHeads.includes('Status') && /2 hidden/.test(c1.bar.cols) && (await p.evaluate(() => [...document.querySelector('.v2-table').tBodies[0].rows].every((r) => r.cells[1].hidden && r.cells[3].hidden && !r.cells[0].hidden))), c1.shownHeads);
  await p.evaluate(() => { V2.tab = 'tax'; render(); V2.tab = 'sales'; render(); });
  ok('hidden columns stay hidden after leaving the report and coming back', (await look(p, '.v2-table')).shownHeads.length === c1.heads.length - 2);
  ok('the last column cannot be hidden', await p.evaluate(() => { const t = document.querySelector('.v2-table'), key = t.dataset.tblkey, n = t.tHead.rows[0].cells.length; let last = true; for (let i = 0; i < n; i++) last = tblColSet(key, i, false); const left = [...t.tHead.rows[0].cells].filter((c) => !c.hidden).length; return left === 1 && last === false; }));
  await p.click('.tbl-bar [data-tbl=cols]');
  await p.click('.modal [data-tbl=cols-all]');
  await p.click('.modal button.primary');
  ok('“Show every column” brings them all back', (await look(p, '.v2-table')).shownHeads.length === c1.heads.length);
  await p.evaluate(() => { V2.tab = 'lots'; render(); });
  await p.evaluate(() => { const t = document.querySelector('#rpt-lot-table table'); tblColSet(t.dataset.tblkey, 1, false); });
  ok('a hidden column is hidden in the totals line too', await p.evaluate(() => { const t = document.querySelector('#rpt-lot-table table'); return t.tFoot.rows[0].cells[1].hidden && !t.tFoot.rows[0].cells[0].hidden && t.tFoot.rows[0].cells[0].textContent === 'Total'; }));
  await th(p, '#rpt-lot-table table', 'Lot');
  ok('sorting leaves the totals line at the bottom', await p.evaluate(() => { const t = document.querySelector('#rpt-lot-table table'), names = [...t.tBodies[0].rows].map((r) => r.cells[0].textContent); return t.tFoot.rows.length === 1 && names.length === LOTS.length && names.every((v, i) => !i || names[i - 1].localeCompare(v) <= 0); }));
  await p.evaluate(() => { TBL.st = {}; render(); });

  /* D. rows on a page */
  await p.evaluate(() => { V2.tab = 'stock'; render(); });
  const d0 = await look(p, '.v2-table');
  ok('a long table shows 50 rows on a page, with Next', d0.all > 50 && d0.rows.length === 50 && d0.bar.next && !d0.bar.nextOff && d0.bar.prevOff && d0.bar.per === '50' && d0.bar.count === `Showing 1 to 50 of ${d0.all}`, d0.bar);
  await p.click('.tbl-bar [data-tbl=next]');
  const d1 = await look(p, '.v2-table');
  ok('Next shows the rest, and Back goes back', d1.rows.length === d0.all - 50 && d1.bar.nextOff && d1.bar.count === `Showing 51 to ${d0.all} of ${d0.all}` && d1.rows[0][0] !== d0.rows[0][0], d1.bar);
  await p.click('.tbl-bar [data-tbl=prev]');
  await p.selectOption('.tbl-bar [data-tbl=per]', '10');
  const d2 = await look(p, '.v2-table');
  ok('“Rows on a page” can be 5, 10, 25, 50, 100 or 200', d2.rows.length === 10 && d2.bar.count === `Showing 1 to 10 of ${d0.all}` && (await p.evaluate(() => [...document.querySelector('.tbl-bar [data-tbl=per]').options].map((o) => o.value).join())) === '5,10,25,50,100,200', d2.bar);
  await shot(p, 'rows-on-a-page', '.tbl-bar');
  await p.selectOption('.tbl-bar [data-tbl=per]', '200');
  const d3 = await look(p, '.v2-table');
  ok('200 on a page shows them all and hides Back and Next', d3.rows.length === d0.all && !d3.bar.next, d3.bar);
  await p.fill('.tbl-bar [data-tbl=q]', 'moncks');
  await p.selectOption('.tbl-bar [data-tbl=per]', '5');
  const d4 = await look(p, '.v2-table');
  ok('search and pages work together', d4.rows.length === 5 && d4.rows.every((r) => /moncks/i.test(r.join(' '))) && /^Showing 1 to 5 of \d+ found/.test(d4.bar.count), d4.bar);
  await p.evaluate(() => { TBL.st = {}; render(); });

  /* E. export of what you see */
  ok('a report with its own Export gets no second one on its main table', !(await look(p, '.v2-table')).bar.exp && (await p.evaluate(() => [...document.querySelectorAll('#app button')].filter((b) => b.textContent.trim() === 'Export').length)) === 1);
  await p.evaluate(() => { V2.tab = 'tax'; render(); });
  const e0 = await look(p, '#rpt-tax-list table');
  ok('a table with no Export of its own gets one', !!e0.bar && e0.bar.exp, e0.bar);
  await th(p, '#rpt-tax-list table', 'Before tax');
  await p.evaluate(() => { const t = document.querySelector('#rpt-tax-list table'); tblColSet(t.dataset.tblkey, 3, false); });
  await p.fill('#rpt-tax-list .tbl-bar [data-tbl=q]', 'carolina');
  const e1 = await look(p, '#rpt-tax-list table');
  const ex = await csv(p, '#rpt-tax-list .tbl-bar [data-tbl=export]');
  ok('Export saves what you see: the columns shown, the rows found, in the order sorted', /\.csv$/.test(ex.name || '') && ex.lines[0] === e1.shownHeads.join(',') && ex.lines.length === e1.rows.length + 1 && !ex.lines[0].includes('Sample rate') && ex.lines[1].startsWith(e1.rows[0][0]) && e1.rows.length >= 1, [ex.name, ex.lines[0], e1.rows.length]);
  await p.evaluate(() => { TBL.st = {}; render(); });
  await p.fill('#rpt-taxq', 'avery');
  await tick(p);
  ok('the tax report’s own search still works with the tools on', await p.evaluate(() => { const r = [...document.querySelectorAll('#rpt-tax-list tbody tr')]; return r.length >= 1 && r.every((tr) => /avery/i.test(tr.children[1].textContent)) && document.activeElement.id === 'rpt-taxq'; }));
  await p.fill('#rpt-taxq', '');

  /* F. the people and company tables */
  await p.evaluate(() => go('of-reps'));
  const f0 = await look(p, '#ppl-rep-table');
  ok('the Salespeople table has the tools, and its own Export is the only one', !!f0.bar && !f0.bar.exp && f0.rows.length === f0.all);
  await th(p, '#ppl-rep-table', 'Money this month');
  await th(p, '#ppl-rep-table', 'Money this month');
  ok('it sorts by money this month', down(col(await look(p, '#ppl-rep-table'), 'Money this month').map(num)));
  await p.evaluate(() => openCust('morgan avery'));
  const f1 = await look(p, '#ppl-cust-order-table');
  ok('a short table gets no bar, and can still be sorted', f1.bar === null && f1.all === 2);
  await th(p, '#ppl-cust-order-table', 'Before tax');
  ok('sorting a short table works', up(col(await look(p, '#ppl-cust-order-table'), 'Before tax').map(num)));
  await p.evaluate(() => { TBL.st = {}; });

  /* G. lists of rows: List or Table, Export, and a search where there was none */
  await p.evaluate(() => { OF.tab = 'review'; go('of-orders'); });
  const g0 = await p.evaluate(() => ({ bar: !!document.getElementById('tbl-listbar'), seg: [...document.querySelectorAll('#tbl-listbar [data-tbl=view]')].map((b) => [b.textContent, b.getAttribute('aria-pressed')]), q: !!document.querySelector('#tbl-listbar [data-tbl=list-q]'), exp: !!document.querySelector('#tbl-listbar [data-tbl=list-export]'), cards: document.querySelectorAll('#of-orders .ops-row').length, want: ofAll().filter(ofMatches).filter((s) => ofStage(s) === 'review').length, before: (document.getElementById('tbl-listbar').compareDocumentPosition(document.getElementById('of-orders')) & 4) === 4 }));
  ok('Office orders: “Show as List or Table” and Export sit above the list', g0.bar && g0.seg.join() === 'List,true,Table,false' && g0.exp && g0.before && g0.cards === g0.want && g0.cards > 0, g0);
  ok('a list that already had a search box does not get a second one', !g0.q && (await p.evaluate(() => document.querySelectorAll('#app input[type=search]').length)) === 1);
  const gx = await csv(p, '#tbl-listbar [data-tbl=list-export]');
  ok('Export saves the orders on this tab', gx.name === 'office-orders.csv' && gx.lines[0] === 'Order,Customer,Building,Lot,Day ordered,Type,Total,Paid,Still owed,Status,Serial number,Came from' && gx.lines.length === g0.want + 1 && /AA-20411,Morgan Avery/.test(gx.text), [gx.name, gx.lines[0], gx.lines.length]);
  await p.click('#tbl-listbar [data-tbl=view][data-view=table]');
  const g1 = await look(p, '#tbl-gen');
  ok('Table shows the same orders as a table, and hides the big rows', g1.all === g0.want && g1.heads.join() === 'Order,Customer,Building,Lot,Day ordered,Type,Total,Paid,Still owed,Status,Serial number,Came from' && (await p.evaluate(() => document.getElementById('of-orders').hidden && document.querySelector('#tbl-listbar [data-view=table]').getAttribute('aria-pressed') === 'true')), g1);
  ok('the table has search, Columns, Rows on a page and Export', !!g1.bar && g1.bar.exp && (await p.evaluate(() => !document.querySelector('#tbl-listbar [data-tbl=list-export]'))), g1.bar);
  await th(p, '#tbl-gen', 'Total');
  await th(p, '#tbl-gen', 'Total');
  ok('and it sorts: biggest total first', down(col(await look(p, '#tbl-gen'), 'Total').map(num)));
  await shot(p, 'orders-as-table');
  await p.fill('#app .ops-filter input[type=search], #app input.search', 'avery');
  await tick(p);
  const g2 = await look(p, '#tbl-gen');
  ok('the list’s own search narrows the table too', g2.all === 1 && g2.rows[0][1] === 'Morgan Avery', g2.rows);
  await p.fill('#app .ops-filter input[type=search], #app input.search', '');
  await tick(p);
  await p.evaluate(() => { OF.tab = 'approved'; render(); });
  const g3 = await look(p, '#tbl-gen');
  ok('changing the tab keeps the table and shows that tab’s orders', g3 && g3.all === (await p.evaluate(() => ofAll().filter(ofMatches).filter((s) => ofStage(s) === 'approved').length)) && g3.all > 0, g3 && g3.all);
  await p.click('#tbl-gen tbody button');
  ok('pressing an order number in the table opens the order', await p.evaluate(() => S.page === 'of-order' && !!OF.id && !document.getElementById('tbl-listbar')));
  await p.evaluate(() => { OF.tab = 'review'; go('of-orders'); });
  await p.click('#tbl-listbar [data-tbl=view][data-view=cards]');
  ok('List brings the big rows back', await p.evaluate(() => !document.getElementById('of-orders').hidden && !document.getElementById('tbl-view') && document.querySelectorAll('#of-orders .ops-row').length > 0 && [...document.querySelectorAll('#of-orders .ops-row')].every((r) => !r.hidden)));
  /* payments */
  await p.evaluate(() => { OF.payTab = 'owing'; go('of-pay'); });
  const py = await csv(p, '#tbl-listbar [data-tbl=list-export]'), pyWant = await p.evaluate(() => ofAll().filter(ofMatches).filter((s) => ofStage(s) !== 'cancelled' && !ofRto(s) && ofTotals(s).balance > 0).length);
  ok('Payments: Export saves the balances due', py.name === 'office-payments.csv' && py.lines.length === pyWant + 1 && pyWant > 0 && /Balance due/.test(py.text), [py.name, py.lines.length, pyWant]);
  await p.evaluate(() => { OF.payTab = 'confirm'; render(); TBL.view['of-pay'] = 'table'; render(); });
  ok('Payments as a table follows the tile that is picked', (await look(p, '#tbl-gen')).all === (await p.evaluate(() => { let n = 0; ofAll().filter(ofMatches).filter((s) => ofStage(s) !== 'cancelled').forEach((s) => s.money.payments.forEach((x) => !x.confirmed && n++)); return n; })) && (await p.evaluate(() => !!document.getElementById('ssm-owed'))));
  await p.evaluate(() => { TBL.view = {}; });
  /* the lot list */
  await p.evaluate(() => go('lot'));
  const lt = await p.evaluate(() => ({ bar: !!document.getElementById('tbl-listbar'), n: lotResults().length, cards: document.querySelectorAll('#lotcards .lotcard').length, q: !!document.querySelector('#tbl-listbar [data-tbl=list-q]') }));
  const lx = await csv(p, '#tbl-listbar [data-tbl=list-export]');
  ok('the lot list: List or Table and Export', lt.bar && !lt.q && lt.cards === lt.n && lx.name === 'lot-buildings.csv' && lx.lines.length === lt.n + 1 && lx.lines[0] === 'Serial number,Building,Size,New or pre-owned,Status,Price,Payment a month', [lt, lx.name, lx.lines[0]]);
  await p.click('#tbl-listbar [data-tbl=view][data-view=table]');
  await th(p, '#tbl-gen', 'Price');
  const l1 = await look(p, '#tbl-gen');
  ok('the lot list as a table sorts by price', l1.all === lt.n && up(col(l1, 'Price').map(num)) && (await p.evaluate(() => document.getElementById('lotcards').hidden)));
  await shot(p, 'lot-as-table');
  await p.fill('#lot-search', 'lofted');
  await tick(p);
  ok('the lot’s own search and filters narrow the table', (await look(p, '#tbl-gen')).all === (await p.evaluate(() => lotResults().length)) && (await p.evaluate(() => lotResults().length)) < lt.n);
  await p.fill('#lot-search', '');
  await tick(p);
  await p.click('#tbl-gen tbody button');
  ok('pressing a serial number opens that building', await p.evaluate(() => S.page === 'unit'));
  await p.evaluate(() => { TBL.view = {}; TBL.st = {}; });
  /* the plant list */
  await p.evaluate(() => go('pr-list'));
  const px = await csv(p, '#tbl-listbar [data-tbl=list-export]'), pWant = await p.evaluate(() => prUnits().filter(prMatch).length);
  ok('the plant list: Export saves every building in it', px.name === 'plant-buildings.csv' && px.lines.length === pWant + 1 && pWant > 5 && px.lines[0] === 'Serial number,Size,Building,Sale type,Customer,Lot,Step', [px.name, px.lines.length, pWant]);
  await p.click('#tbl-listbar [data-tbl=view][data-view=table]');
  ok('and it can be shown as a table', (await look(p, '#tbl-gen')).all === pWant && (await p.evaluate(() => document.getElementById('pr-rows').hidden)));
  await p.evaluate(() => { TBL.view = {}; });
  /* loads: a search box where there was none */
  await p.evaluate(() => { LG.tab = 'scheduled'; go('lg-loads'); });
  const lo = await p.evaluate(() => ({ q: !!document.querySelector('#tbl-listbar [data-tbl=list-q]'), rows: document.querySelectorAll('#app .ops-list .ops-row').length, want: LG.loads.filter((l) => l.state === 'scheduled').length, first: LG.loads.filter((l) => l.state === 'scheduled').map((l) => l.id).find((id) => [...document.querySelectorAll('#app .ops-list .ops-row')].filter((r) => r.textContent.toLowerCase().includes(id.toLowerCase())).length === 1) }));
  ok('Loads gets a search box, List or Table and Export', lo.q && lo.rows === lo.want && lo.want >= 2, lo);
  await p.fill('#tbl-listbar [data-tbl=list-q]', lo.first);
  const lo1 = await p.evaluate(() => [...document.querySelectorAll('#app .ops-list .ops-row')].filter((r) => !r.hidden).map((r) => r.querySelector('.lg-code').textContent));
  ok('typing a load’s code keeps only that load', lo1.length >= 1 && lo1.length < lo.want && lo1.includes(lo.first), lo1);
  await shot(p, 'loads-search');
  await p.fill('#tbl-listbar [data-tbl=list-q]', 'zzzz');
  ok('a word that is nowhere says so', await p.evaluate(() => /Nothing in this list matches/.test(document.getElementById('tbl-list-none')?.textContent || '') && [...document.querySelectorAll('#app .ops-list .ops-row')].every((r) => r.hidden)));
  await p.fill('#tbl-listbar [data-tbl=list-q]', '');
  ok('clearing it brings the loads back', await p.evaluate(() => !document.getElementById('tbl-list-none') && [...document.querySelectorAll('#app .ops-list .ops-row')].every((r) => !r.hidden)));
  const ldx = await csv(p, '#tbl-listbar [data-tbl=list-export]');
  ok('Export saves the loads on this tab', ldx.name === 'loads.csv' && ldx.lines.length === lo.want + 1 && ldx.lines[0] === 'Load,Day,Trailer,Driver,Stops,Buildings,Miles,Status', [ldx.name, ldx.lines[0]]);
  await p.click('#app .ops-list .ops-row button');
  ok('the buttons on a load still work', await p.evaluate(() => S.page === 'lg-load'));
  /* service jobs */
  await p.evaluate(() => { LGX.jobTab = 'set'; SRP.tile = null; go('lg-service'); });
  const sv = await p.evaluate(() => ({ q: !!document.querySelector('#tbl-listbar [data-tbl=list-q]'), rows: document.querySelectorAll('#app .ops-tabs ~ .ops-list .ops-row').length, tiles: !!document.getElementById('srp-tiles'), order: (document.getElementById('srp-tiles').compareDocumentPosition(document.getElementById('tbl-listbar')) & 4) === 4 }));
  const svx = await csv(p, '#tbl-listbar [data-tbl=list-export]');
  ok('Service jobs gets a search box and Export, under the count tiles', sv.q && sv.tiles && sv.order && svx.name === 'service-jobs.csv' && svx.lines.length === sv.rows + 1 && /Who pays/.test(svx.lines[0]) && /Total/.test(svx.lines[0]), [sv, svx.lines[0]]);
  await p.evaluate(() => { TBL.view['lg-service'] = 'table'; srpTile('repairs'); });
  await tick(p);
  ok('the Service jobs table follows the count tile that is pressed', (await look(p, '#tbl-gen')).all === (await p.evaluate(() => { const t = SRP_TILES.find((x) => x[0] === 'repairs'); return LGX.jobs.filter((j) => t[2](j) && SRP_TABS[LGX.jobTab](j)).length; })));
  await p.evaluate(() => { TBL.view = {}; SRP.tile = null; });
  /* people */
  await p.evaluate(() => go('of-users'));
  const us = await p.evaluate(() => ({ q: !!document.querySelector('#tbl-listbar [data-tbl=list-q]'), rows: document.querySelectorAll('#app .ops-list .ops-row').length, want: AD.users.filter(adVisible).length }));
  await p.fill('#tbl-listbar [data-tbl=list-q]', 'dispatcher');
  const us1 = await p.evaluate(() => [...document.querySelectorAll('#app .ops-list .ops-row')].filter((r) => !r.hidden).map((r) => r.querySelector('strong').textContent));
  ok('People gets a search box that looks in every group', us.q && us.rows === us.want && us1.length >= 1 && us1.length < us.want && us1.includes('Dee Alvarez'), [us, us1]);
  await p.fill('#tbl-listbar [data-tbl=list-q]', '');
  await p.click('#tbl-listbar [data-tbl=view][data-view=table]');
  const us2 = await look(p, '#tbl-gen');
  ok('People as a table: one line each, and the group headings step aside', us2.all === us.want && us2.heads[0] === 'Name' && (await p.evaluate(() => [...document.querySelectorAll('#app h2.qc-group, #app .ops-list')].every((x) => x.hidden) && !!document.querySelector('.ad-top'))), us2.all);
  await shot(p, 'people-as-table');
  await p.click('#tbl-gen tbody button');
  ok('pressing a name opens that person', await p.evaluate(() => S.page === 'of-user'));
  await p.evaluate(() => { TBL.view = {}; TBL.st = {}; TBL.q = {}; });

  /* H. the one search at the top */
  const find = (q) => p.evaluate((x) => awFind(x).map((g) => [g.title, g.rows.map((r) => r.main)]), q);
  const h1 = await find('avery');
  ok('the top search finds customers', h1.some(([t, r]) => t === 'Customers' && r.includes('Morgan Avery')) && h1.some(([t]) => t === 'Orders and customers'), h1);
  ok('and salespeople', (await find('casey brooks')).some(([t, r]) => t === 'Salespeople' && r.includes('Casey Brooks')));
  ok('and rent-to-own and finance companies', (await find('jmag')).some(([t]) => t === 'Rent-to-own and finance companies') && (await find('sample finance')).some(([t, r]) => t === 'Rent-to-own and finance companies' && r.includes('Sample Finance Co')));
  const h2 = await find('SV-101');
  ok('and service jobs', h2.some(([t, r]) => t === 'Service jobs' && r.some((x) => /SV-101/.test(x))), h2);
  await p.click('#aw-search');
  await p.fill('#aw-q', 'SV-101');
  await shot(p, 'top-search', '.modal');
  await p.click('#aw-results .aw-group:last-of-type .aw-row');
  const h3 = await p.evaluate(() => ({ page: S.page, shown: [...document.querySelectorAll('#app .ops-tabs ~ .ops-list .ops-row')].filter((r) => !r.hidden).map((r) => r.querySelector('.lg-code').textContent), modal: !!document.querySelector('.modal'), q: document.querySelector('#tbl-listbar [data-tbl=list-q]').value }));
  ok('pressing a found job opens Service jobs with that job showing', h3.page === 'lg-service' && h3.shown.join() === 'SV-101' && !h3.modal && h3.q === 'SV-101', h3);
  await p.evaluate(() => { TBL.q = {}; });
  await p.click('#aw-search');
  await p.fill('#aw-q', 'morgan avery');
  await p.evaluate(() => [...document.querySelectorAll('#aw-results .aw-group')].find((g) => /^Customers/.test(g.querySelector('h3').textContent)).querySelector('.aw-row').click());
  ok('pressing a found customer opens “this person’s orders”', await p.evaluate(() => S.page === 'of-cust' && document.querySelector('#app h1').textContent === 'Morgan Avery'));
  const ssn = await p.evaluate(() => { const s = S.sales.find((x) => x.rtoApp); const was = s.rtoApp.a.ssn4; s.rtoApp.a.ssn4 = '7391'; s.rtoApp.a.idPhoto = 'zq-license-7391.jpg'; const out = [awFind('7391').length, awFind('zq-license').length]; s.rtoApp.a.ssn4 = was; return out; });
  ok('the search never looks in the last 4 of a social security number or the ID photo name', ssn.join() === '0,0', ssn);
  const leak = await p.evaluate(() => {
    const s = S.sales.find((x) => x.rtoApp), was = [s.rtoApp.a.ssn4, s.rtoApp.a.idPhoto], out = [];
    s.rtoApp.a.ssn4 = '7391'; s.rtoApp.a.idPhoto = 'zq-license-7391.jpg';
    const seen = (what) => { if (/7391|zq-license/.test(V2.csv || '')) out.push(what); };
    for (const pg of Object.keys(TBL_LISTS)) { V2.csv = ''; go(pg); tblListExport(); seen('export ' + pg); TBL.view[pg] = 'table'; render(); if (/7391|zq-license/.test(document.getElementById('tbl-gen')?.textContent || '')) out.push('table ' + pg); TBL.view[pg] = 'cards'; }
    for (const [what, fn] of [['customers', () => pplCustExport()], ['salespeople', () => pplRepsExport()]]) { V2.csv = ''; fn(); seen('export ' + what); }
    s.rtoApp.a.ssn4 = was[0]; s.rtoApp.a.idPhoto = was[1]; go('office');
    return out;
  });
  ok('no list export and no list table carries any social security digits or the ID photo name', leak.length === 0, leak);
  ok('a person who cannot open Office is not shown customers or companies', await p.evaluate(() => { adView('u12'); const g = awFind('avery').map((x) => x.title); adView('u1'); return !g.includes('Customers') && !g.includes('Salespeople'); }));

  /* I. someone who can only look can still use the tools */
  await p.evaluate(() => { adUser('u8').readOnly = true; adView('u8'); OF.tab = 'review'; go('of-orders'); });
  await p.click('#tbl-listbar [data-tbl=view][data-view=table]');
  await th(p, '#tbl-gen', 'Total');
  await p.click('.tbl-view .tbl-bar [data-tbl=cols]');
  await p.click('.modal .tbl-cols label:nth-child(3) input');
  await p.click('.modal button.primary');
  const ro = await look(p, '#tbl-gen');
  const rx = await csv(p, '.tbl-view .tbl-bar [data-tbl=export]');
  ok('viewing as a read-only person: Table, sort, Columns and Export all work', (await p.evaluate(() => document.body.dataset.adRead === '1')) && ro && up(col(ro, 'Total').map(num)) && !ro.shownHeads.includes('Building') && rx.lines[0] === ro.shownHeads.join(','), [ro && ro.shownHeads, rx.lines[0]]);
  await p.evaluate(() => { TBL.view = {}; TBL.st = {}; render(); });
  const stop = await p.evaluate(() => { ofOpen('AA-20411'); const b = [...document.querySelectorAll('#app button')].find((x) => /^of(HoldForm|Hold|Approve|Cancel)\w*\(/.test(x.getAttribute('onclick') || '')); b.click(); return { modal: !!document.querySelector('.modal'), toast: document.getElementById('toast').textContent }; });
  ok('and a real change is still stopped for them', !stop.modal && /can look here but not change/.test(stop.toast), stop);
  await p.evaluate(() => { adView('u1'); adUser('u8').readOnly = false; });

  /* J. nothing else moved */
  const quiet = await p.evaluate(() => { const out = []; for (const pg of ['home', 'start', 'orders', 'office', 'prod', 'logi', 'lg-cal', 'of-settings']) { go(pg); if (document.querySelector('#app .tbl-bar')) out.push(pg); } return out; });
  ok('screens with no list or table get no tools bar', quiet.length === 0, quiet);
  await p.evaluate(() => go('of-prices'));
  ok('the price sheet’s typing boxes are left alone', await p.evaluate(() => !document.querySelector('#app th.tbl-th') || [...document.querySelectorAll('#app th.tbl-th')].every((t) => t.closest('table').matches('.v2-table, .rpt-table'))));

  /* K. on a phone */
  const ph = await open(true);
  const flat = [];
  for (const code of ["go('of-orders')", "TBL.view['of-orders']='table';render()", "go('of-pay')", "go('lot')", "TBL.view.lot='table';render()", "go('pr-list')", "go('lg-loads')", "TBL.view['lg-loads']='table';render()", "go('lg-service')", "go('of-users')", "TBL.view['of-users']='table';render()", "V2.tab='sales';go('of-reports')", "V2.tab='stock';render()", "go('of-reps')", "go('of-custs')"]) {
    await ph.evaluate(new Function(code));
    await ph.waitForTimeout(150);
    if (await wide(ph)) flat.push(code);
  }
  ok('on a phone no screen with the tools scrolls sideways', flat.length === 0, flat);
  await ph.evaluate(() => { TBL.view = {}; go('lg-loads'); });
  const small = await ph.evaluate(() => [...document.querySelectorAll('.tbl-bar button, .tbl-bar input, .tbl-bar select')].filter((el) => el.offsetParent && el.getBoundingClientRect().height < 40).map((el) => el.outerHTML.slice(0, 60)));
  ok('on a phone every tool is big enough to press', small.length === 0, small);
  await shot(ph, 'phone-loads');
  await ph.evaluate(() => { TBL.view['of-orders'] = 'table'; go('of-orders'); });
  await shot(ph, 'phone-orders-as-table');
  await ph.evaluate(() => { TBL.view = {}; V2.tab = 'stock'; go('of-reports'); });
  await shot(ph, 'phone-stock-report', '.tbl-bar');

  ok('no errors on any page', errors.length === 0, errors);
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
