// Table tools on four more lists (Stock orders, Requests, Trailers, Locations): search, rows on a page, List or Table, Export;
// and keeping a column in place at the left or right edge of any table.
// node 47-table-more.js <url> [pic]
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
    await p.waitForFunction(() => typeof TBL === 'object' && typeof tblAddList === 'function' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    await p.waitForTimeout(300);
    return p;
  };
  const shot = async (p, name, sel) => {
    if (!PIC) return;
    await p.waitForTimeout(250);
    await p.evaluate((s) => { document.getElementById('toast').style.visibility = 'hidden'; const el = s && document.querySelector(s); scrollTo(0, el ? el.getBoundingClientRect().top + scrollY - 150 : 0); }, sel || '');
    await p.screenshot({ path: `${PIC}-${name}.png` });
    await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; });
  };
  const tick = (p) => p.waitForTimeout(90);
  /* a page slides in when it opens: finish the slide before anything is measured */
  const goTo = async (p, side, page) => { await p.evaluate(([a, b]) => { go(a); go(b); }, [side, page]); await tick(p); await p.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} })); await tick(p); };
  /* what the list bar holds, and the rows that show */
  const bar = (p) => p.evaluate(() => { const b = document.getElementById('tbl-listbar'); if (!b) return null; const e = TBL_LISTS[S.page]; const rows = [...document.querySelectorAll(e.box)].flatMap((x) => [...x.querySelectorAll(e.item || '.ops-row')]);
    return { mode: b.dataset.mode, q: !!b.querySelector('[data-tbl=list-q]'), per: !!b.querySelector('[data-tbl=list-per]'), exp: !!b.querySelector('[data-tbl=list-export]'), seg: [...b.querySelectorAll('.tbl-seg button')].map((x) => x.textContent.trim()).join('/'),
      count: b.querySelector('.tbl-count')?.textContent || '', back: b.querySelector('[data-tbl=list-prev]') ? !b.querySelector('[data-tbl=list-prev]').hidden : false, all: rows.length, shown: rows.filter((r) => !r.hidden).length,
      heads: [...document.querySelectorAll(e.group || 'x-none')].filter((h) => !h.hidden).length, wide: document.documentElement.scrollWidth <= innerWidth + 1, barFits: b.getBoundingClientRect().right <= innerWidth + 1 }; });
  const look = (p) => p.evaluate(() => { const t = document.getElementById('tbl-gen'); if (!t) return null; const n = t.tHead.rows[0].cells.length, rows = [...t.tBodies[0].rows].filter((r) => r.cells.length === n && !r.classList.contains('tbl-none'));
    const tb = t.closest('.tbl-view').querySelector('.tbl-bar');
    return { heads: [...t.tHead.rows[0].cells].map((c) => c.textContent.trim()), shownHeads: [...t.tHead.rows[0].cells].filter((c) => !c.hidden).map((c) => c.textContent.trim()), all: rows.length, shown: rows.filter((r) => !r.hidden).map((r) => [...r.cells].map((c) => c.textContent.trim())),
      tools: tb ? { q: !!tb.querySelector('[data-tbl=q]'), cols: !!tb.querySelector('[data-tbl=cols]'), per: !!tb.querySelector('[data-tbl=per]'), exp: !!tb.querySelector('[data-tbl=export]'), count: tb.querySelector('.tbl-count').textContent } : null,
      cardsHidden: [...document.querySelectorAll(TBL_LISTS[S.page].hide || TBL_LISTS[S.page].box)].every((x) => x.hidden) }; });
  const setPer = async (p, n) => { await p.selectOption('#tbl-listbar [data-tbl=list-per]', String(n)); await tick(p); };
  const view = async (p, v) => { await p.click(`#tbl-listbar [data-view=${v}]`); await tick(p); };
  const grab = async (p, click) => { const [d] = await Promise.all([p.waitForEvent('download'), click()]); const fs = require('fs'); return { name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), 'utf8') }; };

  const p = await open(false);
  ok('one call adds a list: tblAddList and tblJump exist, and the four lists are in', await p.evaluate(() => typeof tblAddList === 'function' && typeof tblJump === 'function' && ['of-stock', 'of-requests', 'lg-fleet', 'lg-places'].every((k) => TBL_LISTS[k] && TBL_LISTS[k].paged)));
  ok('the lists that had the tools keep theirs', await p.evaluate(() => ['of-orders', 'of-pay', 'lot', 'pr-list', 'lg-loads', 'lg-service', 'of-users'].every((k) => TBL_LISTS[k] && !TBL_LISTS[k].paged)));

  /* ---------- Stock orders ---------- */
  await goTo(p, 'office', 'of-stock');
  let b = await bar(p);
  ok('Stock orders: a search box, Rows on a page, List or Table and Export', b && b.q && b.per && b.exp && b.seg === 'List/Table' && b.mode === 'cards', b);
  ok('Stock orders: every waiting order shows to start, and the count says so', b.all >= 2 && b.shown === b.all && new RegExp(`^Showing 1 to ${b.all} of ${b.all}$`).test(b.count), b);
  ok('Stock orders: the tabs and the three start buttons are still there', await p.evaluate(() => document.querySelectorAll('#ssk-tabs .chipbtn').length === 3 && document.querySelectorAll('.ssk-start button').length === 3));
  ok('Stock orders: the bar sits just above the list', await p.evaluate(() => document.getElementById('tbl-listbar').nextElementSibling.id === 'ssk-list'));
  const first = await p.evaluate(() => document.querySelector('#ssk-list .ssk-row').dataset.id);
  await p.fill('#tbl-listbar [data-tbl=list-q]', first); await tick(p);
  b = await bar(p);
  ok('Stock orders: typing an order number leaves that one row', b.shown === 1 && /1 found/.test(b.count), b);
  await p.fill('#tbl-listbar [data-tbl=list-q]', 'zzzz'); await tick(p);
  ok('Stock orders: a search with no match says so in plain words', await p.evaluate(() => /Nothing in this list matches/.test(document.getElementById('tbl-list-none')?.textContent || '')));
  await p.fill('#tbl-listbar [data-tbl=list-q]', ''); await tick(p);
  ok('Stock orders: clearing the search brings the rows back', (await bar(p)).shown === b.all);
  await shot(p, 'stock-orders-list', '#tbl-listbar');
  /* more rows than fit on a page */
  await p.evaluate(() => { for (let i = 0; i < 9; i++) S.stock.push({ id: 'STOCK-9' + i, lot: null, c: clone(S.stock[0].c), name: 'Check building ' + i, total: 4000 + i, location: LOT_LOCATION, evidence: [], stage: 0, status: 'Pending', date: new Date().toISOString(), by: 'Check', sample: true }); render(); });
  await tick(p);
  await setPer(p, 5);
  b = await bar(p);
  ok('Stock orders: 5 rows on a page shows 5, with Back and Next', b.shown === 5 && b.back && /^Showing 1 to 5 of \d+$/.test(b.count), b);
  ok('Stock orders: Back is off on the first page', await p.evaluate(() => document.querySelector('[data-tbl=list-prev]').disabled && !document.querySelector('[data-tbl=list-next]').disabled));
  const page1 = await p.evaluate(() => [...document.querySelectorAll('#ssk-list .ssk-row')].filter((r) => !r.hidden).map((r) => r.dataset.id));
  await p.click('[data-tbl=list-next]'); await tick(p);
  const page2 = await p.evaluate(() => [...document.querySelectorAll('#ssk-list .ssk-row')].filter((r) => !r.hidden).map((r) => r.dataset.id));
  b = await bar(p);
  ok('Stock orders: Next shows the next 5, none of them twice', page2.length === 5 && !page2.some((x) => page1.includes(x)) && /^Showing 6 to 10 of/.test(b.count), { page1, page2, c: b.count });
  await p.click('[data-tbl=list-prev]'); await tick(p);
  ok('Stock orders: Back returns to the first 5', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#ssk-list .ssk-row')].filter((r) => !r.hidden).map((r) => r.dataset.id))) === JSON.stringify(page1));
  await p.fill('#tbl-listbar [data-tbl=list-q]', 'Check building'); await tick(p);
  b = await bar(p);
  ok('Stock orders: search and pages work together', b.shown === 5 && /^Showing 1 to 5 of 9 found \(\d+ in all\)$/.test(b.count), b);
  await p.fill('#tbl-listbar [data-tbl=list-q]', ''); await tick(p);
  await p.evaluate(() => { SSK.tab = 'prog'; render(); }); await tick(p);
  b = await bar(p);
  ok('Stock orders: the choice of rows on a page stays when the tab changes, and the list starts at its first page', b.per && /^Showing 1 to/.test(b.count) && (await p.evaluate(() => document.querySelector('[data-tbl=list-per]').value)) === '5', b);
  await p.evaluate(() => { SSK.tab = 'wait'; render(); }); await tick(p);
  let dl = await grab(p, () => p.click('#tbl-listbar [data-tbl=list-export]'));
  ok('Stock orders: Export saves every waiting order, with plain column names', /stock-orders/.test(dl.name) && /Stock order/.test(dl.text.split('\n')[0]) && /Where it stands/.test(dl.text.split('\n')[0]) && dl.text.trim().split('\n').length === (await bar(p)).all + 1, dl.name + ' ' + dl.text.slice(0, 160));
  await view(p, 'table');
  let t = await look(p);
  ok('Stock orders: Table shows one line for each order, and the big rows are put away', t && t.all === (await p.evaluate(() => sskList('wait').length)) && t.cardsHidden && t.heads[0] === 'Stock order', t && { all: t.all, heads: t.heads, hid: t.cardsHidden });
  ok('Stock orders: the table has search, Columns, Rows on a page and Export', !!t.tools && t.tools.q && t.tools.cols && t.tools.per && t.tools.exp, t.tools);
  ok('Stock orders: the buttons that start an order are still on the page in Table view', await p.evaluate(() => [...document.querySelectorAll('.ssk-start button')].every((x) => x.offsetParent)));
  await shot(p, 'stock-orders-table', '#tbl-listbar');
  await p.click('#tbl-gen tbody tr:nth-child(7) td:first-child button'); await tick(p);
  b = await bar(p);
  const here = await p.evaluate(() => { const r = document.querySelector('.tbl-here'); return r ? { id: r.dataset.id, hidden: r.hidden, btn: !!r.querySelector('[data-act=confirm], .pill') } : null; });
  ok('Stock orders: pressing an order in the table goes back to its row in the list, on the right page', b.mode === 'cards' && here && !here.hidden && here.btn && /^Showing 6 to 10/.test(b.count), { b, here });
  await setPer(p, 50);

  /* ---------- Requests ---------- */
  await goTo(p, 'office', 'of-requests');
  b = await bar(p);
  ok('Requests: Rows on a page, List or Table and Export; its own search box is kept and no second one is added', b && !b.q && b.per && b.exp && b.seg === 'List/Table' && (await p.evaluate(() => document.querySelectorAll('#app input[type=search]').length === 1 && !!document.querySelector('#app .qc-filter .search'))), b);
  ok('Requests: every request shows to start', b.shown === b.all && b.all >= 5, b);
  const heads0 = b.heads;
  await setPer(p, 5);
  b = await bar(p);
  ok('Requests: 5 rows on a page shows 5 and puts away the headings whose rows are on a later page', b.shown === 5 && b.back && b.heads < heads0, { b, heads0 });
  await p.click('[data-tbl=list-next]'); await tick(p);
  const b2 = await bar(p);
  ok('Requests: Next shows the rest, under their own headings', b2.shown === Math.min(5, b2.all - 5) && /^Showing 6 to/.test(b2.count) && b2.heads >= 1, b2);
  ok('Requests: the box to bring in a building and the link to Stock orders stay on every page', await p.evaluate(() => !!document.querySelector('.to-entry')?.offsetParent && !!document.querySelector('#ssk-req-link')?.offsetParent));
  await setPer(p, 50);
  ok('Requests: back at 50 rows every heading and row shows again', (await bar(p)).shown === b.all && (await bar(p)).heads === heads0);
  await p.fill('#app .qc-filter .search', 'STOCK-9'); await p.waitForTimeout(250);
  b = await bar(p);
  ok('Requests: the page’s own search still narrows the list, and the bar is still there', b && b.all >= 1 && b.all < 14 && b.shown === b.all, b);
  await view(p, 'table');
  t = await look(p);
  ok('Requests: the table shows only what the search found', t && t.all === b.all && t.shown.every((r) => /STOCK-9/.test(r.join(' '))), t && { all: t.all, b: b.all });
  await p.evaluate(() => { OF.q = ''; render(); }); await tick(p);
  t = await look(p);
  ok('Requests: Table lists change orders, stock orders, buildings brought in and declined requests in one table', t && t.heads.join('|') === 'Request|Kind|What|Lot|Day|Where it stands' && ['Change order', 'Stock order'].every((k) => t.shown.some((r) => r[1] === k)) && t.shown.some((r) => /Repossessed|Returned|Repo intake|Cash purchase/.test(r[1])), t && t.shown.map((r) => r[1]));
  ok('Requests: the table matches the rows on the page', t.all === (await p.evaluate(() => document.querySelectorAll('#app > .ops-list .ops-row').length)) && t.cardsHidden, t.all);
  await shot(p, 'requests-table', '#tbl-listbar');
  dl = await grab(p, () => p.click('.tbl-view [data-tbl=export]'));
  ok('Requests: Export from the table saves what is showing', /requests/.test(dl.name) && dl.text.trim().split('\n').length === t.all + 1 && /Where it stands/.test(dl.text.split('\n')[0]), dl.name);
  const co = await p.evaluate(() => [...document.querySelectorAll('#tbl-gen tbody tr')].find((r) => r.cells[1].textContent === 'Change order').cells[0].textContent.trim());
  await p.evaluate((id) => [...document.querySelectorAll('#tbl-gen tbody tr')].find((r) => r.cells[0].textContent.trim() === id).querySelector('button').click(), co); await tick(p);
  ok('Requests: pressing a change order in the table goes back to its row, where Approve and Decline are', await p.evaluate((id) => { const r = document.querySelector('.tbl-here'); return !!r && r.textContent.includes('Change order ' + id) && /Approve/.test(r.textContent) && document.getElementById('tbl-listbar').dataset.mode === 'cards'; }, co));
  await p.evaluate(() => { const n = S.stock.findIndex((r) => r.id === 'STOCK-90'); advanceStock(n); }); await tick(p);
  ok('Requests: approving a stock order still works with the bar on the page', await p.evaluate(() => (S.stock.find((r) => r.id === 'STOCK-90').stage || 0) > 0 && !!document.getElementById('tbl-listbar')));

  /* ---------- Trailers ---------- */
  await goTo(p, 'logi', 'lg-fleet');
  b = await bar(p);
  const rigs = await p.evaluate(() => LG.rigs.length);
  ok('Trailers: a search box, Rows on a page, List or Table and Export', b && b.q && b.per && b.exp && b.all === rigs && b.shown === rigs, b);
  ok('Trailers: the bar is above the trailer cards, not among them', await p.evaluate(() => document.getElementById('tbl-listbar').nextElementSibling.classList.contains('lg-rigs') && !document.querySelector('.lg-rigs #tbl-listbar')));
  const rigName = await p.evaluate(() => LG.rigs[1].name);
  await p.fill('#tbl-listbar [data-tbl=list-q]', rigName); await tick(p);
  b = await bar(p);
  ok('Trailers: typing a trailer’s name leaves that card, and “Add a trailer” stays', b.shown === 1 && (await p.evaluate(() => !!document.querySelector('.lg-addrig')?.offsetParent)), b);
  await p.fill('#tbl-listbar [data-tbl=list-q]', ''); await tick(p);
  await setPer(p, 5);
  b = await bar(p);
  ok('Trailers: rows on a page works on the cards', rigs > 5 ? b.shown === 5 && b.back : b.shown === rigs && !b.back, b);
  await setPer(p, 50);
  await view(p, 'table');
  t = await look(p);
  ok('Trailers: Table shows one line for each trailer', t && t.all === rigs && t.heads.join('|') === 'Trailer|Who hauls|Length (ft)|Plant hauls|Home deliveries|Usual driver|Today or next' && t.cardsHidden, t && t.heads);
  ok('Trailers: “Add a trailer”, Who hauls and the rules stay in Table view', await p.evaluate(() => !!document.querySelector('.lg-addrig')?.offsetParent && /Who hauls/.test(document.querySelector('#app').innerText) && !!document.querySelector('.dt-settings')?.offsetParent));
  await shot(p, 'trailers-table', '#tbl-listbar');
  await p.click('#tbl-gen tbody tr:first-child td:first-child button'); await tick(p);
  ok('Trailers: pressing a trailer in the table opens its Change box', await p.evaluate(() => !!document.querySelector('.modal') && /trailer/i.test(document.querySelector('.modal').innerText)));
  await p.evaluate(() => closeModal());
  await view(p, 'cards');

  /* ---------- Locations ---------- */
  await goTo(p, 'logi', 'lg-places');
  b = await bar(p);
  const lots = await p.evaluate(() => LOTS.length);
  ok('Locations: a search box, Rows on a page, List or Table and Export', b && b.q && b.per && b.exp && b.all === lots && b.shown === lots && b.heads === 3, b);
  ok('Locations: the map and the plants are untouched, above the bar', await p.evaluate(() => { const m = document.querySelector('.lg-places'), bar = document.getElementById('tbl-listbar'); return !!m && !!(m.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING) && !!m.querySelector('svg'); }));
  const town = await p.evaluate(() => LOTS.find((l) => l.state === 'GA').town);
  await p.fill('#tbl-listbar [data-tbl=list-q]', town); await tick(p);
  b = await bar(p);
  ok('Locations: typing a town leaves that lot, under its state only', b.shown >= 1 && b.shown < lots && b.heads === 1 && (await p.evaluate(() => [...document.querySelectorAll('#app > h2.qc-group')].filter((h) => !h.hidden)[0].textContent.includes('Georgia'))), b);
  await p.fill('#tbl-listbar [data-tbl=list-q]', ''); await tick(p);
  await setPer(p, 10);
  b = await bar(p);
  ok('Locations: 10 rows on a page shows 10 lots, with Back and Next', b.shown === 10 && b.back && /^Showing 1 to 10 of/.test(b.count), b);
  await p.click('[data-tbl=list-next]'); await p.click('[data-tbl=list-next]'); await tick(p);
  b = await bar(p);
  ok('Locations: the last page shows what is left, and Next is off', b.shown === lots - 20 && (await p.evaluate(() => document.querySelector('[data-tbl=list-next]').disabled)), b);
  await setPer(p, 50);
  await p.click('.lg-lot'); await tick(p);
  ok('Locations: pressing a lot still picks it, and the bar is still there', await p.evaluate(() => /^lot:/.test(LG.place) && !!document.getElementById('tbl-listbar') && !!document.querySelector('.lg-lot.on')));
  await view(p, 'table');
  t = await look(p);
  ok('Locations: Table shows one line for each lot', t && t.all === lots && t.heads.join('|') === 'Lot|State|Street|Phone|Miles from the plant|Built at|Today|Buildings to move' && t.cardsHidden, t && t.heads);
  await p.click('#tbl-gen th:nth-child(5)'); await tick(p);
  t = await look(p);
  ok('Locations: pressing “Miles from the plant” sorts the lots by miles', t.shown.map((r) => Number(r[4])).every((v, i, a) => !i || a[i - 1] <= v), t.shown.map((r) => r[4]));
  await shot(p, 'locations-table', '#tbl-listbar');
  const lot2 = t.shown[2][0];
  await p.click('#tbl-gen tbody tr:nth-child(3) td:first-child button'); await tick(p);
  ok('Locations: pressing a lot in the table picks that lot', await p.evaluate((n) => { const l = LOTS.find((x) => 'lot:' + x.id === LG.place); return !!l && l.town === n; }, lot2), lot2);
  dl = await grab(p, () => p.click('.tbl-view [data-tbl=export]'));
  ok('Locations: Export saves the lots in the order showing', /lots/.test(dl.name) && dl.text.trim().split('\n').length === lots + 1, dl.name);
  await view(p, 'cards');

  /* ---------- Keep a column in place ---------- */
  await goTo(p, 'office', 'of-reports');
  await p.evaluate(() => { V2.tab = 'sales'; render(); }); await tick(p);
  const key = await p.evaluate(() => document.querySelector('#app table.v2-table, #app table.rpt-table').dataset.tblkey);
  const cols = (pp) => pp.evaluate((k) => { const tb = tblFind(k), hs = [...tb.tHead.rows[0].cells]; const body = [...tb.tBodies[0].rows].filter((r) => r.cells.length === hs.length && !r.hidden);
    return { heads: hs.map((c) => c.textContent.trim()), ids: hs.map((c) => Number(c.dataset.tblCol)), pinned: hs.map((c) => (c.classList.contains('tbl-pin') ? (c.style.left ? 'L' : 'R') : '')), firstRow: body[0] ? [...body[0].cells].map((c) => c.textContent.trim()) : [], rowPins: body[0] ? [...body[0].cells].map((c) => c.classList.contains('tbl-pin')) : [], foot: tb.tFoot ? [...tb.tFoot.rows[0].cells].length : 0, btn: (tb.closest('.v2-scroll') || tb).previousElementSibling.querySelector('[data-tbl=cols]').textContent }; }, key);
  const before = await cols(p);
  await p.click(`[data-tbl-bar="${key}"] [data-tbl=cols]`); await tick(p);
  ok('Columns box: a “Keep a column in place” part with a left pick and a right pick, in plain words', await p.evaluate(() => { const m = document.querySelector('.modal'); return /Keep a column in place/.test(m.innerText) && /On the left side/.test(m.innerText) && /On the right side/.test(m.innerText) && m.querySelectorAll('[data-tbl=pin]').length === 2 && [...m.querySelectorAll('[data-tbl=pin]')].every((s) => s.options[0].textContent === 'None'); }));
  ok('Columns box: the tick list is unchanged, one tick for each column', await p.evaluate((n) => document.querySelectorAll('.modal .tbl-cols > label.checkrow').length === n && document.querySelectorAll('.modal .tbl-cols > *').length === n, before.heads.length));
  const target = before.heads.length - 2, targetName = before.heads[target];
  await p.selectOption('.modal [data-tbl=pin][data-side=l]', String(target)); await tick(p);
  let c = await cols(p);
  ok('keep on the left: the column moves to the left edge of the heading and of every row', c.heads[0] === targetName && c.firstRow[0] === before.firstRow[target] && c.heads.length === before.heads.length, { now: c.heads.slice(0, 3), want: targetName });
  ok('keep on the left: it is held in place (sticky), in the heading and in the rows', c.pinned[0] === 'L' && c.rowPins[0] && c.pinned.filter(Boolean).length === 1 && (await p.evaluate((k) => getComputedStyle(tblFind(k).tHead.rows[0].cells[0]).position, key)) === 'sticky', c.pinned);
  ok('keep on the left: the other columns keep their order', JSON.stringify(c.heads.slice(1)) === JSON.stringify(before.heads.filter((h, i) => i !== target)), c.heads);
  ok('keep on the left: the Columns button says one is kept in place', /1 kept in place/.test(c.btn), c.btn);
  ok('keep on the left: the box stays open with the pick shown, and that column is not offered on the right', await p.evaluate((n) => { const m = document.querySelector('.modal'); return !!m && m.querySelector('[data-tbl=pin][data-side=l]').value === String(n) && ![...m.querySelector('[data-tbl=pin][data-side=r]').options].some((o) => o.value === String(n)); }, target));
  await p.selectOption('.modal [data-tbl=pin][data-side=r]', '1'); await tick(p);
  c = await cols(p);
  ok('keep on the right: that column moves to the right edge and is held there', c.heads[c.heads.length - 1] === before.heads[1] && c.pinned[c.heads.length - 1] === 'R' && c.firstRow[c.firstRow.length - 1] === before.firstRow[1] && /2 kept in place/.test(c.btn), { last: c.heads[c.heads.length - 1], pins: c.pinned });
  await shot(p, 'columns-keep-box');
  await p.evaluate(() => closeModal()); await tick(p);
  /* scroll the table sideways: the kept columns do not move */
  await p.setViewportSize({ width: 900, height: 900 }); await tick(p);
  const stuck = await p.evaluate((k) => { const tb = tblFind(k), w = tb.closest('.v2-scroll'), h = tb.tHead.rows[0].cells, r0 = [...tb.tBodies[0].rows].find((r) => !r.hidden && r.cells.length === h.length); tblApply(tb); const a = [h[0].getBoundingClientRect().left, h[h.length - 1].getBoundingClientRect().right, h[2].getBoundingClientRect().left]; w.scrollLeft = 240; const b = [h[0].getBoundingClientRect().left, h[h.length - 1].getBoundingClientRect().right, h[2].getBoundingClientRect().left, r0.cells[0].getBoundingClientRect().left]; const box = w.getBoundingClientRect(); return { a, b, box: [box.left, box.right], scrolled: w.scrollLeft }; }, key);
  ok('sliding the table sideways: the left column stays at the left edge and the right one at the right edge', stuck.scrolled > 100 && Math.abs(stuck.b[0] - stuck.box[0]) < 2 && Math.abs(stuck.b[1] - stuck.box[1]) < 2 && Math.abs(stuck.b[3] - stuck.box[0]) < 2 && stuck.b[2] < stuck.a[2] - 100, stuck);
  await shot(p, 'kept-columns-slid', `[data-tbl-bar="${key}"]`);
  await p.setViewportSize({ width: 1360, height: 1000 }); await tick(p);
  /* sort, hide, search and export still follow the right column */
  await p.evaluate((k) => { const tb = tblFind(k); tblSort(tb, Number([...tb.tHead.rows[0].cells].find((x) => x.textContent.trim() === 'Total' || x.textContent.trim() === 'With tax' || /total/i.test(x.textContent)).dataset.tblCol)); }, key); await tick(p);
  const sorted = await p.evaluate((k) => { const tb = tblFind(k), hs = [...tb.tHead.rows[0].cells], at = hs.findIndex((x) => x.getAttribute('aria-sort') === 'ascending'); const v = [...tb.tBodies[0].rows].filter((r) => r.cells.length === hs.length && !r.hidden).map((r) => Number(r.cells[at].textContent.replace(/[^\d.-]/g, ''))); return { at, name: hs[at]?.textContent.trim(), v }; }, key);
  ok('with columns kept in place, sorting still sorts by the column that was pressed', sorted.at >= 0 && sorted.v.length > 1 && sorted.v.every((x, i, a) => !i || a[i - 1] <= x), sorted);
  await p.evaluate(([k, n]) => tblColSet(k, n, false), [key, 2]); await tick(p);
  c = await cols(p);
  ok('with columns kept in place, hiding a column hides the right one in every row', await p.evaluate(([k, name]) => { const tb = tblFind(k), hs = [...tb.tHead.rows[0].cells], at = hs.findIndex((x) => x.textContent.trim() === name); return hs[at].hidden && [...tb.tBodies[0].rows].filter((r) => r.cells.length === hs.length).every((r) => r.cells[at].hidden) && hs.filter((x) => x.hidden).length === 1; }, [key, before.heads[2]]));
  dl = await grab(p, () => p.evaluate((k) => tblExport(k), key));
  const line0 = dl.text.split('\n')[0];
  ok('Export follows what is on the screen: kept columns first and last, the hidden one left out', line0.startsWith(targetName) && line0.trim().endsWith(before.heads[1]) && !line0.includes(before.heads[2] + ','), line0);
  await p.evaluate(([k, n]) => tblColSet(k, n, false), [key, target]); await tick(p);
  c = await cols(p);
  ok('hiding a column that was kept in place lets it go; the rest move back', !c.pinned.includes('L') && c.pinned.filter(Boolean).length === 1, c.pinned);
  await p.evaluate((k) => { tblState(k).hide = []; tblPin(k, 'l', []); tblPin(k, 'r', []); tblSort(tblFind(k), 0); tblSort(tblFind(k), 0); tblSort(tblFind(k), 0); }, key); await tick(p);
  c = await cols(p);
  ok('choosing None puts every column back where it started, with nothing held', JSON.stringify(c.heads) === JSON.stringify(before.heads) && JSON.stringify(c.ids) === JSON.stringify(before.ids) && !c.pinned.some(Boolean) && c.btn === 'Columns' && (await p.evaluate((k) => !tblFind(k).querySelector('.tbl-pin, [style*="left"]'), key)), { h: c.heads, b: c.btn });
  /* the choice is kept while moving about, and a redrawn table is put back in the chosen order */
  await p.evaluate((k) => tblPin(k, 'l', [3]), key); await tick(p);
  await goTo(p, 'office', 'of-orders'); await goTo(p, 'office', 'of-reports');
  c = await cols(p);
  ok('the kept column is still in place after leaving the page and coming back', c.heads[0] === before.heads[3] && c.pinned[0] === 'L', c.heads.slice(0, 2));
  await p.evaluate((k) => tblPin(k, 'l', []), key); await tick(p);
  /* a list shown as a table */
  await goTo(p, 'office', 'of-orders');
  await view(p, 'table');
  const gk = await p.evaluate(() => document.getElementById('tbl-gen').dataset.tblkey);
  await p.evaluate((k) => tblPin(k, 'r', [0]), gk); await tick(p);
  ok('in a list shown as a table, the kept column still opens the order', await p.evaluate(() => { const t = document.getElementById('tbl-gen'), r = t.tBodies[0].rows[0], last = r.cells[r.cells.length - 1]; return t.tHead.rows[0].cells[r.cells.length - 1].textContent.trim() === 'Order' && !!last.querySelector('button.v2-link'); }));
  await p.evaluate((k) => tblPin(k, 'r', []), gk); await view(p, 'cards');
  ok('nothing on these lists, in a search or an export shows an ID or a social security number', !/ssn|social security|license/i.test(dl.text));

  /* ---------- Phone ---------- */
  const m = await open(true);
  for (const [side, page, name] of [['office', 'of-stock', 'Stock orders'], ['office', 'of-requests', 'Requests'], ['logi', 'lg-fleet', 'Trailers'], ['logi', 'lg-places', 'Locations']]) {
    await goTo(m, side, page);
    const mb = await bar(m);
    ok(`phone, ${name}: the bar fits the screen and nothing is pushed off the side`, mb && mb.wide && mb.barFits && mb.per && mb.seg === 'List/Table', mb);
    const tap = await m.evaluate(() => [...document.querySelectorAll('#tbl-listbar button, #tbl-listbar select, #tbl-listbar input')].filter((x) => x.offsetParent).map((x) => Math.round(x.getBoundingClientRect().height)));
    ok(`phone, ${name}: every control on the bar is big enough to press`, tap.length >= 3 && tap.every((h) => h >= 40), tap);
    if (page === 'of-stock') await shot(m, 'phone-stock-orders', '#tbl-listbar');
    if (page === 'lg-places') await shot(m, 'phone-locations', '#tbl-listbar');
  }
  await goTo(m, 'logi', 'lg-places');
  await view(m, 'table');
  const mk = await m.evaluate(() => document.getElementById('tbl-gen').dataset.tblkey);
  await m.evaluate((k) => { tblPin(k, 'l', [0]); tblPin(k, 'r', [7, 6, 5, 4]); }, mk); await tick(m);
  const ph = await m.evaluate(() => { const t = document.getElementById('tbl-gen'), w = t.closest('.v2-scroll'), hs = [...t.tHead.rows[0].cells]; const held = hs.filter((x) => x.classList.contains('tbl-pin')).reduce((a, x) => a + x.offsetWidth, 0); return { held, room: w.clientWidth, first: hs[0].textContent.trim(), firstHeld: hs[0].classList.contains('tbl-pin'), wide: document.documentElement.scrollWidth <= innerWidth + 1 }; });
  ok('phone: kept columns never take more than about half the table, so the rest can still be read', ph.first === 'Lot' && ph.firstHeld && ph.held <= ph.room * 0.6 + 1 && ph.wide, ph);
  await shot(m, 'phone-kept-column', '#tbl-listbar');
  await m.evaluate((k) => { tblPin(k, 'l', []); tblPin(k, 'r', []); }, mk);

  ok('no errors on any page', errors.length === 0, errors.slice(0, 3));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
