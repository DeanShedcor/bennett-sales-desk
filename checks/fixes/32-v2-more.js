// Promo codes and labels (Office, Settings), the monthly report per dealer (Office, Reports), and the website
// repair form with its "waiting for approval" list (Logistics, Service jobs). No V2 area anywhere.
// node 32-v2-more.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://localhost:8765/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };
const near = (a, b) => Math.abs(a - b) < 0.011;

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (phone) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 1000 }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(L, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof V2M === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
    return p;
  };
  const shot = async (p, name, full = true) => { if (PIC) { await p.waitForTimeout(250); await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: full }); } };
  const toastText = (p) => p.evaluate(() => document.querySelector('#toast')?.textContent || '');
  const noV2 = (p) => p.evaluate(() => !/\bV2\b/.test(document.querySelector('#app').innerText) && !document.querySelector('#app .v2-tag, #app .v2-back, #app .v2-soon'));
  const p = await open(false);

  /* A. where things live */
  await p.evaluate(() => go('home'));
  ok('home page has no V2 button', await p.evaluate(() => !document.querySelector('.v2-home') && !/New things to try/.test(document.body.innerText)));
  await shot(p, 'home');
  await p.evaluate(() => go('of-settings'));
  const links = await p.locator('#v2-set-more .sx-morerow strong').allInnerTexts();
  ok('Office settings links to Customer emails, Promo codes and Labels', links.join('|') === 'Customer emails|Promo codes|Labels', links);
  await p.locator('#v2-set-more').scrollIntoViewIfNeeded();
  await shot(p, 'settings', false);
  const old = await p.evaluate(() => { const o = {}; for (const k of ['of-v2-promo', 'of-v2-labels', 'of-v2-repair', 'of-v2-dealer', 'of-v2']) { go('office'); go(k); o[k] = S.page + (S.page === 'of-reports' ? ':' + V2.tab : ''); } return o; });
  ok('old V2 addresses open the new homes', old['of-v2-promo'] === 'of-set-promo' && old['of-v2-labels'] === 'of-set-labels' && old['of-v2-repair'] === 'lg-repair-form' && old['of-v2-dealer'] === 'of-reports:dealer' && old['of-v2'] === 'home', old);
  ok('access: promo codes and labels follow Settings, the repair form follows Logistics', await p.evaluate(() => adSection('of-set-promo') === 'settings' && adSection('of-set-labels') === 'settings' && adSection('lg-repair-form') === 'logi'));

  /* B. promo codes page */
  await p.evaluate(() => go('of-settings'));
  await p.locator('#v2-set-more [data-set="of-set-promo"]').click();
  const pp = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1')?.innerText, tabs: [...document.querySelectorAll('.ops-tabs .chipbtn')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()), rows: document.querySelectorAll('.v2-table tbody tr').length, on: document.getElementById('v2-promo-on').checked }));
  ok('Promo codes opens from Settings', pp.page === 'of-set-promo' && /Promo codes/.test(pp.h1), pp);
  ok('six tabs: Active, Scheduled, Drafts, Turned off, Expired, All', pp.tabs.join('|') === 'Active 2|Scheduled 1|Drafts 0|Turned off 0|Expired 0|All 3', pp.tabs);
  ok('two sample codes are active and the company switch is on', pp.rows === 2 && pp.on, pp);
  ok('promo page shows no V2 tag', await noV2(p));
  await p.locator('button', { hasText: 'New promo code' }).click();
  await p.locator('.modal button', { hasText: /^Schedule$/ }).click();
  ok('a code with no name is refused in plain words', /Give the code a name/.test(await toastText(p)) && await p.evaluate(() => V2M.promo.codes.length === 3));
  await p.fill('#v2-promo-form [name=name]', 'Check sale');
  await p.locator('#v2-promo-make').click();
  const made = await p.inputValue('#v2-promo-form [name=code]');
  ok('“Make one for me” writes a code', /^SAVE[A-Z0-9]{4}$/.test(made), made);
  await p.fill('#v2-promo-form [name=code]', 'spring250');
  await p.fill('#v2-promo-form [name=value]', '10');
  await p.locator('.modal button', { hasText: /^Schedule$/ }).click();
  ok('a code that is already used is refused', /already used/.test(await toastText(p)));
  await p.fill('#v2-promo-form [name=code]', 'CASH10');
  await p.selectOption('#v2-promo-form [name=kind]', 'percent');
  await p.selectOption('#v2-promo-form [name=base]', 'subtotal');
  await p.selectOption('#v2-promo-form [name=sale]', 'new');
  await p.selectOption('#v2-promo-form [name=pay]', 'cash');
  await p.selectOption('#v2-promo-form [name=where]', 'picked');
  ok('picking “only the lots I pick” shows the lots', await p.locator('#v2-promo-lots').isVisible() && (await p.locator('#v2-promo-lots input').count()) > 10);
  await p.locator('.modal button', { hasText: /^Schedule$/ }).click();
  ok('picked lots needs at least one lot', /at least one lot/.test(await toastText(p)));
  await p.check('#v2-promo-lots input[value="moncks-corner"]');
  await shot(p, 'promo-form');
  await p.locator('.modal button', { hasText: 'Save as draft' }).click();
  const dr = await p.evaluate(() => ({ tab: V2M.promo.tab, row: document.querySelector('.v2-table tbody')?.innerText || '', c: V2M.promo.codes.find((x) => x.code === 'CASH10') }));
  ok('saved as a draft, shown on the Drafts tab', dr.tab === 'draft' && /CASH10/.test(dr.row) && dr.c.draft && dr.c.kind === 'percent' && dr.c.lots[0] === 'moncks-corner', dr);
  ok('a draft does not work on a sale', await p.evaluate(() => /still a draft/.test(v2PromoCheck('CASH10', 'Cash purchase').why)));
  await p.locator('button', { hasText: 'Schedule it' }).click();
  ok('“Schedule it” makes the draft active', await p.evaluate(() => V2M.promo.tab === 'active' && v2PromoState(V2M.promo.codes.find((x) => x.code === 'CASH10')) === 'active'));
  await p.locator('tr', { hasText: 'LOT5' }).locator('button', { hasText: 'Turn off' }).click();
  ok('“Turn off” moves a code to Turned off, and it stops working', await p.evaluate(() => V2M.promo.tab === 'off' && /turned off/.test(v2PromoCheck('LOT5', 'Cash purchase').why) && /LOT5/.test(document.querySelector('.v2-table tbody').innerText)));
  await p.locator('tr', { hasText: 'LOT5' }).locator('button', { hasText: 'Turn on' }).click();
  ok('an ended code lands on Expired', await p.evaluate(() => { V2M.promo.codes.push({ id: 'PX', name: 'Old sale', code: 'OLD50', kind: 'dollar', value: 50, base: 'subtotal', sale: 'any', pay: 'all', lots: [], start: v2mIso(-40), end: v2mIso(-10), draft: false, off: false, used: 0 }); V2M.promo.tab = 'expired'; render(); return /OLD50/.test(document.querySelector('.v2-table tbody').innerText) && /ended on/.test(v2PromoCheck('OLD50').why); }));
  await p.evaluate(() => { V2M.promo.tab = 'all'; render(); });
  await shot(p, 'promo-codes');

  /* C. the promo box on a sale */
  const start = () => p.evaluate(() => { go('home'); begin('custom'); reviewCustomer = { firstName: 'Sam', lastName: 'Testcase', email: 'sam@example.com', phone: '(843) 555-0100', same: true }; reviewBilling = null; openBilling(); return amount(); });
  const full = await start();
  ok('Billing has a Promo code box', await p.locator('#saleBilling #v2-promo-in').isVisible() && !(await p.locator('#saleBilling .v2-tag').count()));
  const tryCode = async (code) => { await p.fill('#v2-promo-in', code); await p.locator('#v2-promo-use').click(); return p.evaluate(() => ({ say: document.getElementById('v2-promo-say')?.textContent || '', amount: amount(), on: S.c.promo?.code || '' })); };
  let r = await tryCode('NOPE');
  ok('unknown code: plain reason, price unchanged', /We do not have a code/.test(r.say) && r.amount === full && !r.on, r);
  r = await tryCode('FALL100');
  ok('code that has not started: says the day it starts', /does not start until/.test(r.say) && r.amount === full, r);
  r = await tryCode('LOT5');
  ok('lot-only code on a new build: says why', /only for buildings off the lot/.test(r.say) && r.amount === full, r);
  await p.selectOption('#saleBilling [name=type]', 'Rent-to-own');
  r = await tryCode('CASH10');
  ok('cash-only code on rent-to-own: says why', /only for cash sales/.test(r.say) && r.amount === full, r);
  await p.selectOption('#saleBilling [name=type]', 'Cash purchase');
  r = await tryCode('cash10');
  const line = await p.evaluate(() => ({ row: breakdown().find((x) => x.promo), sum: breakdown().filter((x) => !x.promo).reduce((t, x) => t + x.amount, 0), sub: document.querySelector('.modal').innerText }));
  ok('percent code: 10% comes off the subtotal as a negative line', r.on === 'CASH10' && line.row && near(-line.row.amount, line.sum * 0.1) && near(r.amount, line.sum * 0.9) && /Promo code CASH10/.test(line.row.name), [r, line.row, line.sum]);
  ok('the Billing step shows the new subtotal and the code', line.sub.includes(await p.evaluate(() => money(amount()))) && /CASH10 is on this sale/.test(line.sub), line.sub.slice(0, 300));
  await p.selectOption('#saleBilling [name=type]', 'Rent-to-own');
  await p.fill('#saleBilling [name=deposit]', '100');
  await p.locator('#saleBilling button[type=submit], #saleBilling .actions button.primary').last().click();
  ok('changing to rent-to-own with a cash-only code stops the sale and says why', await p.evaluate(() => !!document.getElementById('saleBilling') && /only for cash sales/.test(document.getElementById('v2-promo-say').textContent)));
  await p.locator('#v2-promo-drop').click();
  ok('“Take the code off” puts the price back', await p.evaluate((f) => amount() === f && !S.c.promo && !!document.getElementById('v2-promo-in'), full));
  await p.selectOption('#saleBilling [name=type]', 'Cash purchase');
  r = await tryCode('SPRING250');
  const base0 = await p.evaluate(() => breakdown()[0].amount);
  ok('dollar code: $250 comes off the building price', r.on === 'SPRING250' && near(r.amount, full - 250) && base0 >= 250, r);
  await shot(p, 'promo-on-sale', false);
  await p.fill('#saleBilling [name=deposit]', '100');
  await p.locator('#saleBilling button[type=submit], #saleBilling .actions button.primary').last().click();
  const rev = await p.evaluate(() => document.querySelector('.modal')?.innerText || '');
  ok('the review step shows the promo code line', /Promo code SPRING250/.test(rev) && /-\$250\.00/.test(rev), rev.slice(0, 500));
  const before = await p.evaluate(() => S.sales.length);
  await p.locator('.modal button', { hasText: /Create the order/ }).click();
  const sale = await p.evaluate((before) => {
    const s = S.sales[S.sales.length - 1], rows = breakdown(s.c);
    const out = { made: S.sales.length === before + 1, id: s.id, total: s.total, promo: s.promo, line: rows.find((x) => x.promo), used: V2M.promo.codes.find((x) => x.code === 'SPRING250').used, left: !!S.c.promo };
    s.status = 'Submitted · Awaiting review'; s.submittedAt = new Date().toISOString();
    out.office = ofTotals(s).total; out.log = JSON.stringify(s.office?.log || s.events || []).includes('Promo code SPRING250');
    try { out.inv = JSON.stringify(orderInvoice(s)); } catch (e) { out.inv = 'ERR ' + e.message; }
    closeModal(); OF.id = s.id; go('of-order');
    out.card = document.getElementById('v2-order-promo')?.innerText || ''; out.page = document.querySelector('#app').innerText;
    return out;
  }, before);
  ok('the order is made with the code taken off the total', sale.made && near(sale.total, full - 250) && sale.promo?.off === 250 && sale.line?.amount === -250, sale);
  ok('the code counts one use and is cleared for the next sale', sale.used === 1 && !sale.left, sale);
  ok('Office sees the lower total and a Promo code card on the order', near(sale.office, full - 250) && /SPRING250/.test(sale.card) && /\$250\.00 off/.test(sale.card), [sale.office, sale.card]);
  ok('the invoice lists the promo code line', /Promo code SPRING250/.test(sale.inv), sale.inv.slice(0, 600));
  ok('the order history notes the code', sale.log);
  /* a lot building, and the company switch */
  const lot = await p.evaluate(() => {
    closeModal(); go('home'); begin('lot'); S.path = 'lot'; S.lot = Object.keys(lots).find((k) => lots[k].status === 'Available') ?? 0; if (Array.isArray(lots)) S.lot = lots.findIndex((x) => x.status === 'Available');
    const price = lots[S.lot].price, out = { price, new: v2PromoCheck('SPRING250', 'Cash purchase').why, lotNo: v2PromoCheck('LOT5', 'Cash purchase').why };
    V2M.promo.codes.find((x) => x.code === 'LOT5').lots = [];
    const ok5 = v2PromoCheck('LOT5', 'Cash purchase'); out.rto = v2PromoCheck('LOT5', 'Rent-to-own').why;
    S.c.promo = v2PromoSnap(ok5.p); out.amount = amount(); delete S.c.promo; out.back = amount();
    return out;
  });
  ok('lot building: a new-build code is refused, a lot code takes 5% off the lot price', /only for new builds/.test(lot.new) && /not for this lot/.test(lot.lotNo) && /only for cash/.test(lot.rto) && near(lot.amount, lot.price * 0.95) && lot.back === lot.price, lot);
  await start();
  ok('company switch off: no promo box on the sale', await p.evaluate(() => { V2M.promo.on = false; closeModal(); openBilling(); const none = !document.getElementById('v2-promo'); V2M.promo.on = true; closeModal(); return none; }));

  /* D. labels */
  await p.evaluate(() => { go('of-settings'); });
  await p.locator('#v2-set-more [data-set="of-set-labels"]').click();
  const lb = await p.evaluate(() => ({ page: S.page, order: [...document.querySelectorAll('#v2-lab-order tbody tr .v2-label')].map((x) => x.textContent), stock: [...document.querySelectorAll('#v2-lab-stock tbody tr .v2-label')].map((x) => x.textContent), sel: document.querySelectorAll('#v2-lab-order tbody select').length, opts: [...document.querySelector('#v2-lab-order select').options].map((o) => o.text) }));
  ok('Labels page: sample labels for customer orders and for stock orders', lb.page === 'of-set-labels' && lb.order.includes('Rush') && lb.order.includes('Call before delivery') && lb.stock.length === 2, lb);
  ok('each label has Salesperson, Plant and Driver set to Hidden, Can see or Can change', lb.sel === lb.order.length * 3 && lb.opts.join('|') === 'Hidden|Can see|Can change', lb);
  await p.locator('button', { hasText: 'Make label' }).click();
  ok('a label needs a name', /Type a name/.test(await toastText(p)));
  await p.fill('#v2-lab-name', 'Paid in cash'); await p.selectOption('#v2-lab-color', 'green');
  await p.locator('button', { hasText: 'Make label' }).click();
  ok('a new label is made with its color', await p.evaluate(() => { const l = V2M.labels.list.find((x) => x.name === 'Paid in cash'); return !!l && l.color === 'green' && l.kind === 'order' && !!document.querySelector('#v2-lab-order .v2c-green'); }));
  await shot(p, 'labels');
  /* on the Office order */
  await p.evaluate(() => { OF.id = 'AA-20411'; OF.back = 'of-orders'; go('of-order'); });
  ok('the Office order shows its labels', (await p.locator('#v2-order-labels .v2-label').allInnerTexts()).join('|') === 'Rush|Call before delivery');
  await p.locator('#v2-order-labels button', { hasText: 'Change labels' }).click();
  const pick = await p.locator('#v2-lab-pick .v2-label').allInnerTexts();
  ok('the picker lists customer-order labels only', pick.includes('Paid in cash') && !pick.includes('Show model'), pick);
  await p.locator('#v2-lab-pick label', { hasText: 'Paid in cash' }).locator('input').check();
  await p.locator('#v2-lab-pick label', { hasText: 'Rush' }).locator('input').uncheck();
  await p.locator('.modal button', { hasText: 'Save labels' }).click();
  ok('adding and removing a label on the order works', (await p.locator('#v2-order-labels .v2-label').allInnerTexts()).join('|') === 'Call before delivery|Paid in cash');
  await p.evaluate(() => { V2M.labels.on['AA-20411'] = ['L1', 'L2']; OF.tab = 'review'; OF.q = ''; OF.lot = 'All'; go('of-orders'); });
  const list = async () => p.evaluate(() => [...document.querySelectorAll('#of-orders .ops-row')].map((r) => [r.querySelector('.serial').textContent, [...r.querySelectorAll('.v2-label')].map((x) => x.textContent).join('+')]));
  let rows = await list();
  ok('labels show on the Office orders list', rows.find((x) => x[0] === 'AA-20411')[1] === 'Rush+Call before delivery' && rows.find((x) => x[0] === 'LEX-1634')[1] === 'Call before delivery' && rows.length >= 5, rows);
  await shot(p, 'office-orders-labels', false);
  await p.selectOption('#v2-lab-filter', { label: 'Rush' });
  rows = await list();
  ok('the Label filter keeps only orders with that label', rows.length === 1 && rows[0][0] === 'AA-20411' && await p.evaluate(() => document.getElementById('v2-lab-filter').value === 'L1'), rows);
  await p.evaluate(() => { OF.tab = 'hold'; render(); });
  ok('no order with the label: a plain message', /No orders here with the label “Rush”/.test(await p.locator('#of-orders').innerText()));
  await p.evaluate(() => { OF.tab = 'review'; render(); });
  await p.selectOption('#v2-lab-filter', '');
  ok('“All labels” shows every order again', (await list()).length >= 5);
  ok('the filter does not touch the To do page', await p.evaluate(() => { V2M.labels.filter = 'L1'; go('office'); const n = document.querySelectorAll('#of-list .ops-row').length; V2M.labels.filter = ''; return n >= 5; }));
  /* plant board: Plant may see Rush, not Call before delivery */
  const plant = async () => p.evaluate(() => { PR.all = true; go('prod'); return Object.fromEntries([...document.querySelectorAll('.pr-card')].map((c) => [(c.getAttribute('onclick').match(/'([^']+)'/) || [])[1], [...c.querySelectorAll('.v2-label')].map((x) => x.textContent).join('+')]).filter((x) => x[1])); });
  let pl = await plant();
  ok('plant board card shows the labels the plant may see', pl['AA-20411'] === 'Rush' && pl['GRV-0020'] === 'Rush' && pl['STOCK-1'] === 'Show model' && !pl['LEX-1634'], pl);
  await p.locator('.pr-card .v2-label').first().scrollIntoViewIfNeeded();
  await shot(p, 'plant-board-labels', false);
  await p.evaluate(() => { v2Label('L2').see.plant = 'see'; v2Label('L1').see.plant = 'hide'; });
  pl = await plant();
  ok('changing Plant to Can see or Hidden changes the board', pl['AA-20411'] === 'Call before delivery' && pl['LEX-1634'] === 'Call before delivery' && !pl['GRV-0020'], pl);
  await p.evaluate(() => { v2Label('L2').see.plant = 'hide'; v2Label('L1').see.plant = 'see'; });
  /* Logistics load row: Driver may see Call before delivery */
  const loads = async () => p.evaluate(() => { go('lg-loads'); return Object.fromEntries([...document.querySelectorAll('.ops-row')].filter((r) => r.querySelector('.lg-code')).map((r) => [r.querySelector('.lg-code').textContent.trim(), [...r.querySelectorAll('.v2-label')].map((x) => x.textContent).join('+')])); });
  let lo = await loads();
  ok('Logistics load row shows the label of a building on the load', lo.AC === 'Call before delivery' && Object.values(lo).filter(Boolean).length === 1, lo);
  await shot(p, 'logistics-load-label', false);
  await p.evaluate(() => { v2Label('L2').see.driver = 'hide'; });
  lo = await loads();
  ok('Driver set to Hidden takes it off the load row', !lo.AC, lo);
  await p.evaluate(() => { v2Label('L2').see.driver = 'see'; });
  /* stock orders */
  await p.evaluate(() => go('of-requests'));
  const st = await p.evaluate(() => [...document.querySelectorAll('.ops-row')].filter((r) => r.querySelector('.v2-stocklab')).map((r) => [r.querySelector('strong').textContent, [...r.querySelectorAll('.v2-label')].map((x) => x.textContent).join('+')]));
  ok('stock orders show their labels and a Labels button', st.some((x) => /STOCK-1/.test(x[0]) && x[1] === 'Show model') && st.length >= 2, st);
  await p.locator('.ops-row', { hasText: 'STOCK-1' }).locator('.v2-stocklab').click();
  const spick = await p.locator('#v2-lab-pick .v2-label').allInnerTexts();
  await p.locator('#v2-lab-pick label', { hasText: 'Replaces a sold building' }).locator('input').check();
  await p.locator('.modal button', { hasText: 'Save labels' }).click();
  ok('a stock order takes stock labels only, and saves them', spick.join('|') === 'Show model|Replaces a sold building' && await p.evaluate(() => V2M.labels.on['STOCK-1'].join() === 'L4,L5'), spick);
  ok('deleting a label takes it off every order', await p.evaluate(() => { v2LabelDelete('L1'); return !v2Label('L1') && !V2M.labels.on['AA-20411'].includes('L1') && V2M.labels.on['GRV-0020'].length === 0; }));

  /* E. monthly sales report per dealer */
  await p.evaluate(() => { V2.tab = 'sales'; go('of-reports'); });
  await p.locator('#v2-rep-tabs button', { hasText: 'Monthly, per dealer' }).click();
  const want = await p.evaluate(() => {
    const first = v2Rows().find((r) => r.id === 'AA-20411'), month = v2Ym(first.ordered);
    V2M.dealer.lot = first.lotId; V2M.dealer.month = month; render();
    const mine = v2Rows().filter((r) => r.lotId === first.lotId && v2Ym(r.ordered) === month), live = mine.filter((r) => r.stage !== 'cancelled');
    return { lot: first.lot, n: mine.length, sales: live.length, builds: live.filter((r) => r.path === 'Custom build').length, sub: live.reduce((t, r) => t + r.sub, 0), total: live.reduce((t, r) => t + r.total, 0),
      stats: [...document.querySelectorAll('#v2-dealer-stats div')].map((d) => d.innerText.replace(/\s+/g, ' ').trim()), rows: document.querySelectorAll('.v2-table tbody tr').length, h2: [...document.querySelectorAll('#app h2')].map((h) => h.innerText).join('|'), text: document.querySelector('#app').innerText };
  });
  const usd = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  ok('dealer report: counts for the picked lot and month', want.sales >= 1 && want.stats[0] === `Sales ${want.sales}` && want.stats[1] === `New builds ${want.builds}` && want.stats[2] === `Lot sales ${want.sales - want.builds}` && want.stats[3] === `Cancelled ${want.n - want.sales}`, want.stats);
  ok('dealer report: totals before and after tax', want.stats[4] === `Total before tax ${usd(Math.round(want.sub * 100) / 100)}` && want.stats[5] === `Total with tax ${usd(Math.round(want.total * 100) / 100)}`, want.stats);
  ok('dealer report: lists the orders, names the lot', want.rows === want.n && want.h2.includes(`Bennett Buildings of ${want.lot}`) && /AA-20411/.test(want.text) && /Morgan Avery/.test(want.text), [want.rows, want.h2]);
  ok('a cancelled order is counted as cancelled and left out of the totals', await p.evaluate(() => { const s = S.sales.find((x) => x.id !== 'AA-20411' && saleLot(x).id === V2M.dealer.lot && ofStage(x) !== 'cancelled'); const a = v2DealerData(); if (!s) { const t = S.sales.find((x) => x.id === 'AA-20411'), keep = t.status, o = ofRec(t), c = o.cancel; t.status = 'Cancelled'; o.cancel = { at: Date.now(), reason: 'check' }; const b = v2DealerData(); t.status = keep; o.cancel = c; return ofStage(t) !== 'cancelled' && b.cancelled === a.cancelled + 1 && b.sales === a.sales - 1 && b.sub < a.sub; } return true; }));
  await p.check('#v2-dealer-show');
  const sw = await p.evaluate(() => ({ on: V2M.dealer.show[V2M.dealer.lot], text: document.querySelector('#v2-dealer-show').closest('label').innerText, other: (V2M.dealer.lot = LOTS.find((l) => l.id !== V2M.dealer.lot).id, render(), document.getElementById('v2-dealer-show').checked) }));
  ok('“Show this report to the dealer” saves for that lot only', sw.on === true && /On\. The dealer at/.test(sw.text) && sw.other === false, sw);
  await p.evaluate((l) => { V2M.dealer.lot = LOTS.find((x) => x.town === l).id; render(); }, want.lot);
  await p.locator('button', { hasText: /^Print$/ }).click();
  const pr = await p.evaluate(() => ({ n: window.__printed, sheet: document.getElementById('v2-sheet')?.innerText || '' }));
  ok('Print makes a one-page sheet for the dealer', pr.n === 1 && /Monthly sales report/.test(pr.sheet) && pr.sheet.includes(want.lot) && /AA-20411/.test(pr.sheet), pr);
  await p.evaluate(() => document.body.classList.remove('v2-printing'));
  await shot(p, 'reports-dealer');
  await p.locator('#v2-rep-tabs button', { hasText: 'Dealer commission' }).click();
  await p.locator('#v2-comm-dealer button').click();
  ok('the commission report links to the dealer month report', await p.evaluate(() => S.page === 'of-reports' && V2.tab === 'dealer' && V2M.dealer.month === V2.comm.month && /Monthly sales report per dealer/.test(document.querySelector('.v2-title').innerText)));
  ok('reports show no V2 tag', await noV2(p));

  /* F. website repair form and the waiting list */
  await p.evaluate(() => go('lg-service'));
  const sv = await p.evaluate(() => ({ link: !!document.querySelector('#v2-repair-link button'), wait: document.querySelector('#v2-repair-wait')?.innerText || '', tabs: !!document.querySelector('.ops-tabs'), warn: document.querySelector('#v2-repair-link').innerText }));
  ok('Service jobs shows website requests waiting for approval', sv.link && /waiting for approval/.test(sv.wait) && /Jamie Carter/.test(sv.wait) && /door\.jpg/.test(sv.wait) && sv.tabs && /does not take real requests/.test(sv.warn), sv);
  await shot(p, 'service-jobs-requests');
  await p.locator('#v2-repair-link button').click();
  const fm = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1').innerText, warn: document.getElementById('v2-repair-warn').innerText, fields: [...document.querySelectorAll('#v2-repair-form [name]')].map((x) => x.name), code: document.getElementById('v2-repair-code').value, back: document.querySelector('.backlink').innerText }));
  ok('the website repair form page opens from Service jobs', fm.page === 'lg-repair-form' && /Website repair form/.test(fm.h1) && /Service jobs/.test(fm.back), fm);
  ok('it says plainly that it takes no real requests', /This preview does not take real requests/.test(fm.warn), fm.warn);
  ok('the form asks name, phone, email, serial, address, what is wrong, photos', fm.fields.join('|') === 'name|phone|email|serial|address|wrong|photos', fm.fields);
  ok('the code box holds a short snippet with a sample address', /bennett-repair-form/.test(fm.code) && /example\.com/.test(fm.code) && /data-color="#1f5f3f"/.test(fm.code), fm.code);
  await p.locator('.v2-swatch[aria-label="blue"]').click();
  ok('picking a color changes the form and the code', await p.evaluate(() => /#1d4f91/.test(document.getElementById('v2-repair-code').value) && document.getElementById('v2-repair-form').style.getPropertyValue('--v2-form') === '#1d4f91' && getComputedStyle(document.querySelector('.v2-websend')).backgroundColor === 'rgb(29, 79, 145)'));
  await p.locator('button', { hasText: 'Copy the code' }).click();
  await p.waitForTimeout(400);
  ok('“Copy the code” takes the snippet', await p.evaluate(() => /bennett-repair-form/.test(V2M.repair.snippet)) && /Copied|Ctrl\+C/.test(await toastText(p)));
  await p.locator('.v2-websend').click();
  ok('an empty form is not sent', /Type your name/.test(await toastText(p)) && await p.evaluate(() => V2M.repair.reqs.length === 1));
  await p.fill('#v2-repair-form [name=name]', 'Pat Sample'); await p.fill('#v2-repair-form [name=phone]', '(843) 555-0188'); await p.fill('#v2-repair-form [name=email]', 'pat@example.com');
  await p.fill('#v2-repair-form [name=serial]', 'SAMPLE-1220-2090'); await p.fill('#v2-repair-form [name=address]', '9 Sample Oak Ct, Lexington, SC 29072'); await p.fill('#v2-repair-form [name=wrong]', 'A window leaks when it rains.');
  await p.setInputFiles('#v2-repair-form [name=photos]', [{ name: 'window-1.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') }, { name: 'window-2.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('y') }]);
  await shot(p, 'repair-form');
  await p.locator('.v2-websend').click();
  const rq = await p.evaluate(() => ({ q: V2M.repair.reqs.find((x) => x.name === 'Pat Sample'), wait: document.getElementById('v2-repair-wait').innerText }));
  ok('sending the form drops a request into Waiting for approval, with photo names only', rq.q?.state === 'waiting' && rq.q.photos.join() === 'window-1.jpg,window-2.jpg' && /Pat Sample/.test(rq.wait) && /window-1\.jpg, window-2\.jpg/.test(rq.wait), rq);
  const jobs0 = await p.evaluate(() => LGX.jobs.length);
  await p.locator(`[data-req="${rq.q.id}"] button`, { hasText: 'Approve' }).click();
  const ap = await p.evaluate(([n, id]) => { const q = V2M.repair.reqs.find((x) => x.id === id), job = LGX.jobs.find((j) => j.id === q.jobId); LGX.jobTab = 'plan'; go('lg-service'); return { n: LGX.jobs.length - n, q, job, row: [...document.querySelectorAll('.lgx-job')].find((r) => r.innerText.includes(q.jobId))?.innerText || '', done: document.getElementById('v2-repair-done').innerText }; }, [jobs0, rq.q.id]);
  ok('Approve makes one service job, approved and ready to schedule', ap.n === 1 && ap.q.state === 'approved' && ap.job?.request === 'approved' && ap.job.status === 'unscheduled' && ap.job.queue === 'repair' && ap.job.customer === 'Pat Sample', ap.job);
  ok('the job shows in Service jobs, To schedule, marked as from the website form', /window leaks/.test(ap.row) && /Website repair form/.test(ap.row) && /Schedule/.test(ap.row) && !/undefined/.test(ap.row), ap.row);
  ok('the request moves to Answered with its job number', ap.done.includes(ap.q.jobId) && /Approved/.test(ap.done), ap.done);
  await p.locator('[data-req="RR-1"] button', { hasText: 'Decline' }).click();
  await p.locator('.modal button', { hasText: 'Decline the request' }).click();
  ok('Decline asks for a reason first', /Type a reason/.test(await toastText(p)) && await p.evaluate(() => V2M.repair.reqs[0].state === 'waiting'));
  await p.fill('#v2-repair-why', 'Not one of our buildings.');
  await p.locator('.modal button', { hasText: 'Decline the request' }).click();
  ok('a declined request keeps its reason and makes no job', await p.evaluate((n) => V2M.repair.reqs[0].state === 'declined' && /Declined · Not one of our buildings\./.test(document.getElementById('v2-repair-done').innerText) && LGX.jobs.length === n + 1, jobs0));
  ok('Office Requests points to the website repair requests', await p.evaluate(() => { go('of-requests'); return /Repair requests from the website: 0 waiting/.test(document.getElementById('v2-req-repair')?.innerText || ''); }));
  ok('repair screens show no V2 tag', await p.evaluate(() => { go('lg-repair-form'); return !/\bV2\b/.test(document.querySelector('#app').innerText); }));

  /* G. phone */
  const m = await open(true);
  const wide = async () => m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  for (const [page, pre] of [['of-set-promo', ''], ['of-set-labels', ''], ['of-reports', "V2.tab='dealer'"], ['lg-repair-form', ''], ['lg-service', ''], ['of-settings', '']]) {
    await m.evaluate(([pg, pre]) => { if (pre) eval(pre); go(pg); render(); }, [page, pre]);
    ok(`phone: ${page} fits the screen`, (await wide()) <= 1, await wide());
    if (page === 'lg-repair-form') await shot(m, 'phone-repair-form');
  }
  await m.evaluate(() => { go('home'); begin('custom'); reviewCustomer = { firstName: 'Sam', lastName: 'Testcase', email: 'sam@example.com', phone: '(843) 555-0100', same: true }; reviewBilling = null; openBilling(); });
  await m.fill('#v2-promo-in', 'SPRING250'); await m.locator('#v2-promo-use').click();
  ok('phone: the promo box works and fits', await m.evaluate(() => S.c.promo?.code === 'SPRING250') && (await wide()) <= 1);
  await m.locator('#v2-promo').scrollIntoViewIfNeeded();
  await shot(m, 'phone-promo-on-sale', false);
  ok('no page errors', errors.length === 0, errors);
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
