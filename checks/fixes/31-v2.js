// Office Reports (sales, sales tax, commission) and Customer emails under Settings. There is no V2 button or V2 page any more.
// node 31-v2.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://localhost:8765/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };
const near = (a, b) => Math.abs(a - b) < 0.011;

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (phone) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 1000 }, deviceScaleFactor: 2, acceptDownloads: true });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(L, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof V2 === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
    return p;
  };
  const shot = async (p, name) => { if (PIC) { await p.waitForTimeout(250); await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: true }); } };
  const p = await open(false);

  /* A. no V2 area any more: the screens live in Office, under Reports and Settings */
  await p.evaluate(() => go('home'));
  const home = await p.evaluate(() => ({ btn: document.querySelectorAll('.v2-home').length, text: document.querySelector('.home-actions')?.innerText || '', tags: document.querySelectorAll('.v2-tag').length }));
  ok('home page has no V2 button', home.btn === 0 && !/V2|New things to try/.test(home.text) && home.tags === 0, home);
  await shot(p, 'home');
  await p.evaluate(() => go('of-v2'));
  ok('the old V2 address opens home, not a dead page', await p.evaluate(() => S.page === 'home' && document.querySelectorAll('.v2-card, .v2-soon').length === 0 && document.querySelector('#app').innerText.length > 200));
  ok('Office menu has Reports', await p.evaluate(() => { go('office'); return [...document.querySelectorAll('[data-for="office"][data-nav="of-reports"]')].some((b) => b.offsetParent && /Reports/.test(b.textContent)); }));
  await p.locator('[data-for="office"][data-nav="of-reports"]:visible').first().click();
  const reps = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1')?.innerText || '', tabs: [...document.querySelectorAll('#v2-rep-tabs button')].map((b) => b.innerText.trim()), hash: location.hash, section: adSection('of-reports') }));
  ok('Reports page opens with four reports', reps.page === 'of-reports' && /Reports/.test(reps.h1) && reps.tabs.length === 4 && /Sales report/.test(reps.tabs[0]) && /tax/.test(reps.tabs[1]) && /commission/i.test(reps.tabs[2]) && /dealer/.test(reps.tabs[3]), reps);
  ok('Reports has its own address and follows the Settings access rule', /reports/.test(reps.hash) && reps.section === 'settings', reps);
  await shot(p, 'reports');
  for (const [tab, title, old] of [['Sales tax', 'Sales tax report', 'of-v2-tax'], ['Sales report', 'Sales report', 'of-v2-sales'], ['Dealer commission', 'Dealer commission report', 'of-v2-comm']]) {
    await p.evaluate(() => go('of-reports'));
    await p.locator('#v2-rep-tabs button', { hasText: tab }).first().click();
    const r = await p.evaluate(() => ({ page: S.page, title: document.querySelector('.v2-title')?.innerText || '', tag: document.querySelectorAll('.v2-tag, .v2-back').length, v2: /\bV2\b/.test(document.querySelector('#app').innerText) }));
    ok(`${title}: opens as a tab on Reports, with no V2 tag`, r.page === 'of-reports' && r.title.includes(title) && r.tag === 0 && !r.v2, r);
    await p.evaluate((o) => { go('home'); go(o); }, old);
    ok(`${title}: the old address opens the same report`, await p.evaluate((t) => S.page === 'of-reports' && (document.querySelector('.v2-title')?.innerText || '').includes(t), title));
  }
  await p.evaluate(() => go('of-settings'));
  ok('Office settings links to Customer emails', await p.locator('#v2-set-more [data-set="of-set-email"]').count() === 1);
  await p.locator('#v2-set-more [data-set="of-set-email"]').click();
  const em = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1')?.innerText || '', back: document.querySelector('.backlink')?.innerText || '', section: adSection(), v2: /\bV2\b/.test(document.querySelector('#app').innerText) }));
  ok('Customer emails opens under Settings, with a way back and no V2 tag', em.page === 'of-set-email' && /Customer emails/.test(em.h1) && /Settings/.test(em.back) && em.section === 'settings' && !em.v2, em);
  await p.locator('.backlink').click();
  ok('the way back goes to Settings', await p.evaluate(() => S.page) === 'of-settings');
  await p.evaluate(() => { go('home'); go('of-v2-email'); });
  ok('the old emails address opens the new page', await p.evaluate(() => S.page) === 'of-set-email');

  /* B. customer emails */
  await p.evaluate(() => go('of-set-email'));
  const mail = await p.evaluate(() => ({ text: document.getElementById('app').innerText, cards: [...document.querySelectorAll('.v2-mail')].map((c) => c.innerText), log: document.querySelectorAll('.v2-table tbody tr').length }));
  ok('says no real email is sent', mail.text.includes('This preview does not send real email. It shows what would be sent.'));
  ok('four emails shown for the sample order', mail.cards.length === 4 && mail.cards.every((t) => /AA-20411/.test(t) && /Morgan/.test(t)), mail.cards.map((t) => t.slice(0, 60)));
  ok('emails are named made, approved, scheduled, delivered', ['Order made', 'Order approved', 'Delivery scheduled', 'Delivered'].every((n, i) => mail.cards[i].includes(n)));
  await p.fill('#v2-reply', 'help@example.com'); await p.locator('#v2-reply').dispatchEvent('change');
  ok('reply address shows on the emails', (await p.locator('.v2-mail').first().innerText()).includes('Reply to: help@example.com'));
  await shot(p, 'emails');
  /* walk a sale through the four moments with the real functions */
  const walk = await p.evaluate(() => {
    go('office');
    const out = { steps: [] }, kinds = () => V2.mail.log.map((e) => `${e.id}:${e.kind}:${e.why ? 'no' : 'yes'}`);
    /* approve: the first order in review with nothing left, else clear what is left on the sample order */
    let s = S.sales.find((x) => ofStage(x) === 'review' && !ofLeft(x).length);
    out.approveReal = !!s;
    if (s) ofApprove(s.id);
    else { s = S.sales.find((x) => ofStage(x) === 'review'); out.left = ofLeft(s); v2Scan(true); s.status = 'Processed · Sold'; ofRec(s).approved = { at: Date.now() }; v2Scan(); }
    out.id = s.id; out.steps.push(kinds().join(','));
    /* delivery day set and delivered: the same wrapped functions Logistics and the receipt use */
    const sched = lgSchedule, sign = sfSign;
    V2.mail.on.scheduled = false;
    v2Scan(true); s.deliverOn = '2026-12-20'; v2Scan(); out.steps.push(kinds().join(','));
    V2.mail.on.scheduled = true; V2.mail.off[s.id] = true;
    v2Scan(true); s.status = 'Delivered'; s.deliveredAt = odToday(); v2Scan(); out.steps.push(kinds().join(','));
    delete V2.mail.off[s.id];
    out.wrapped = ['submitSale', 'ofApprove', 'lgSchedule', 'sfSign', 'lgDropDone'].filter((n) => /v2Scan|baseSubmit/.test(String(window[n]))).length;
    return out;
  });
  ok('all five state changes are wrapped', walk.wrapped === 5, walk);
  ok('approving an order adds “order approved” to the log', walk.steps[0] === `${walk.id}:approved:yes`, walk);
  ok('an email switched off for the company is logged as not sent', walk.steps[1].startsWith(`${walk.id}:scheduled:no`), walk);
  ok('an email switched off for one customer is logged as not sent', walk.steps[2].startsWith(`${walk.id}:delivered:no`), walk);
  await p.evaluate(() => go('of-set-email'));
  const logText = await p.locator('.v2-table').innerText();
  ok('the Sent emails list shows the three rows', (await p.locator('.v2-table tbody tr').count()) === 3 && /Would be sent/.test(logText) && /Not sent/.test(logText), logText);
  await shot(p, 'emails-log');
  const sw = await p.evaluate((id) => { OF.id = id; OF.back = 'of-orders'; go('of-order'); const box = document.querySelector('#v2-order-mail input'); const had = !!box && box.checked; box?.click(); return { had, off: !!V2.mail.off[id], text: document.getElementById('v2-order-mail')?.innerText || '', n: document.querySelectorAll('#v2-order-mail').length }; }, walk.id);
  ok('the order screen has an on/off switch for this customer’s emails', sw.had && sw.off && sw.n === 1 && /Off\./.test(sw.text), sw);

  /* C. sales tax report */
  await p.evaluate(() => { V2.mail.off = {}; (V2.tab = 'tax', go('of-reports'), render()); });
  const tax = await p.evaluate(() => {
    const read = () => ({ data: v2TaxData(), rows: [...document.querySelectorAll('.v2-table')][0].querySelectorAll('tbody tr').length, foot: [...document.querySelectorAll('.v2-table tfoot td')].map((x) => x.textContent) });
    const out = { text: document.getElementById('app').innerText, months: document.querySelectorAll('#v2-month option').length, a: read() };
    out.want = {}; for (const r of v2Rows().filter((r) => r.stage !== 'cancelled' && v2Ym(r.ordered) === V2.tax.month)) { const w = (out.want[r.taxState] ||= { taxable: 0, tax: 0, n: 0 }); w.taxable += r.sub; w.tax += r.sub * V2.tax.rates[r.taxState] / 100; w.n++; }
    document.getElementById('v2-noused').click(); out.b = read();
    const st = S.sales.find((x) => x.id === 'STB-3102'); ofRec(st).taxPct = 8; out.typed = v2Rows().find((r) => r.id === 'STB-3102'); ofRec(st).taxExempt = { at: 1 }; out.exempt = v2Rows().find((r) => r.id === 'STB-3102').tax; ofRec(st).taxPct = null; ofRec(st).taxExempt = null;
    document.getElementById('v2-noused').click();
    const sel = document.querySelector('[data-rule="GA"]'); sel.value = 'SC'; sel.dispatchEvent(new Event('change')); out.c = read();
    const sel2 = document.querySelector('[data-rule="GA"]'); sel2.value = 'GA'; sel2.dispatchEvent(new Event('change'));
    return out;
  });
  ok('says the rates are samples', tax.text.includes('Sample tax rates. Real rates come from the tax service.'));
  ok('a month can be picked', tax.months >= 1);
  ok('one row per state with a total row', tax.a.rows === tax.a.data.length && tax.a.data.length >= 2 && tax.a.foot[0] === 'Total', tax.a);
  ok('taxable amount and tax add up per state', tax.a.data.every((b) => tax.want[b.state] && near(b.taxable, tax.want[b.state].taxable) && Math.abs(b.tax - tax.want[b.state].tax) < 0.03 && b.count === tax.want[b.state].n), [tax.a.data, tax.want]);
  ok('a tax percent the office typed on an order is used, and tax exempt means no tax', tax.typed.rate === 8 && near(tax.typed.tax, Math.round(tax.typed.sub * 8) / 100) && tax.exempt === 0, [tax.typed, tax.exempt]);
  const scA = tax.a.data.find((b) => b.state === 'SC'), scB = tax.b.data.find((b) => b.state === 'SC');
  ok('leaving out used buildings takes one order off', scA && scB && scB.count === scA.count - 1 && scB.taxable < scA.taxable, [scA, scB]);
  ok('the other-state rule moves Georgia orders to South Carolina tax', !tax.c.data.some((b) => b.state === 'GA') && tax.c.data.find((b) => b.state === 'SC').count > scA.count, tax.c.data);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.locator('.v2-bar button', { hasText: 'Export' }).click()]);
  const csv = await p.evaluate(() => V2.csv);
  ok('export saves a spreadsheet file', !!dl && /^sales-tax-\d{4}-\d{2}\.csv$/.test(dl.suggestedFilename()) && csv.startsWith('State,Orders') && csv.split('\n').length === tax.a.data.length + 1, [dl && dl.suggestedFilename(), csv]);
  await shot(p, 'tax');

  /* D. sales report */
  await p.evaluate(() => (V2.tab = 'sales', go('of-reports'), render()));
  const rep = await p.evaluate(() => {
    const read = () => ({ n: v2SalesData().length, rows: document.querySelectorAll('.v2-table tbody tr').length, stats: [...document.querySelectorAll('#v2-stats div')].map((d) => d.innerText.replace(/\n/g, ': ')), ids: v2SalesData().map((r) => r.id) });
    const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('change')); };
    const out = { heads: [...document.querySelectorAll('.v2-table th')].map((x) => x.textContent), all: read(), rowsAll: v2Rows() };
    set('v2-f-status', 'approved'); out.approved = read(); set('v2-f-status', '');
    set('v2-f-lot', 'statesboro'); out.lot = read(); set('v2-f-lot', '');
    set('v2-f-pay', 'Bank transfer'); out.pay = read(); set('v2-f-pay', '');
    set('v2-f-by', 'approved'); set('v2-f-from', '2020-01-01'); out.byApproved = read();
    set('v2-f-by', 'ordered'); const d = new Date(); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; set('v2-f-from', iso); set('v2-f-to', iso); out.today = read();
    set('v2-f-from', ''); set('v2-f-to', '');
    return out;
  });
  ok('table has dates, type, payment way, lot, subtotal and total', ['Ordered', 'Approved', 'Delivered', 'Cancelled', 'Type', 'Payment way', 'Lot', 'Before tax', 'With tax'].every((h) => rep.heads.includes(h)), rep.heads);
  ok('every order is listed', rep.all.n === rep.rowsAll.length && rep.all.rows === rep.all.n && rep.all.n >= 9, rep.all);
  const tot = rep.rowsAll.map((r) => r.total), money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sumSub = Math.round(rep.rowsAll.reduce((n, r) => n + r.sub, 0) * 100) / 100;
  ok('totals strip: count, before tax, smallest and largest are right', rep.all.stats[0] === `Orders: ${rep.all.n}` && rep.all.stats[1] === `Before tax: ${money(sumSub)}` && rep.all.stats[3] === `Smallest sale: ${money(Math.min(...tot))}` && rep.all.stats[5] === `Largest sale: ${money(Math.max(...tot))}` && /^Average sale: \$/.test(rep.all.stats[4]), rep.all.stats);
  ok('status filter', rep.approved.n === rep.rowsAll.filter((r) => r.stage === 'approved').length && rep.approved.n > 0 && rep.approved.n < rep.all.n, rep.approved);
  ok('lot filter', rep.lot.n === 1 && rep.lot.ids[0] === 'STB-3102', rep.lot);
  ok('payment way filter', rep.pay.n === rep.rowsAll.filter((r) => r.pay === 'Bank transfer').length && rep.pay.n > 0, rep.pay);
  ok('date range by day approved keeps only approved orders', rep.byApproved.n === rep.rowsAll.filter((r) => r.approved).length && rep.byApproved.n > 0, rep.byApproved);
  ok('date range by day ordered keeps only that day', rep.today.n > 0 && rep.today.n < rep.all.n, rep.today);
  const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.locator('.v2-bar button', { hasText: 'Export' }).click()]);
  ok('sales report export saves a file with every row', !!dl2 && dl2.suggestedFilename() === 'sales-report.csv' && (await p.evaluate(() => V2.csv.split('\n').length)) === rep.all.n + 1);
  await shot(p, 'sales');

  /* E. dealer commission report */
  await p.evaluate(() => (V2.tab = 'comm', go('of-reports'), render()));
  const com = await p.evaluate(() => {
    const out = { text: document.getElementById('app').innerText, a: v2CommData(), rows: document.querySelectorAll('.v2-table tbody tr').length };
    const el = document.getElementById('v2-rate'); el.value = '5'; el.dispatchEvent(new Event('change')); out.b = v2CommData();
    const el2 = document.getElementById('v2-rate'); el2.value = '10'; el2.dispatchEvent(new Event('change'));
    document.querySelector('.v2-table tbody button').click(); out.one = document.querySelectorAll('#v2-sheet .v2-page').length; out.oneText = document.getElementById('v2-sheet').innerText;
    [...document.querySelectorAll('.v2-bar button')].find((b) => /Print all/.test(b.textContent)).click(); out.all = document.querySelectorAll('#v2-sheet .v2-page').length;
    out.printed = window.__printed; document.body.classList.remove('v2-printing');
    return out;
  });
  ok('one row per lot with sales count and total', com.rows === com.a.length && com.a.length >= 3 && com.a.every((b) => b.count === b.orders.length && near(b.total, b.orders.reduce((n, r) => n + r.sub, 0))), com.a.map((b) => [b.lot, b.count, b.total]));
  ok('commission is the rate times the sales total', com.a.every((b) => near(b.pay, Math.round(b.total * 10) / 100)) && com.b.every((b) => near(b.pay, Math.round(b.total * 5) / 100)), [com.a.map((b) => b.pay), com.b.map((b) => b.pay)]);
  ok('the rate is marked as a sample to accept', /Sample · to accept/.test(com.text));
  ok('print sheet for one dealer and print all', com.one === 1 && /Commission sheet/.test(com.oneText) && com.all === com.a.length && com.printed === 2, [com.one, com.all, com.printed]);
  await shot(p, 'commission');

  /* phone */
  const m = await open(true);
  await m.evaluate(() => go('home'));
  ok('phone: no V2 button on the home page', (await m.locator('.v2-home').count()) === 0);
  const wide = async () => m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await m.evaluate(() => go('office'));
  await m.locator('.tabbar [data-more="office"]:visible').click();
  const more = await m.locator('.modal .sx-morerow strong').allInnerTexts();
  ok('phone: Office More lists Reports', more.includes('Reports'), more);
  await m.locator('.modal .sx-morerow:has-text("Reports")').click(); await m.waitForTimeout(300);
  ok('phone: Reports opens from More and fits the screen', (await m.evaluate(() => S.page)) === 'of-reports' && (await wide()) <= 1, await wide());
  await shot(m, 'phone-reports');
  for (const tab of ['sales', 'tax', 'comm']) {
    await m.evaluate((t) => { V2.tab = t; go('of-reports'); render(); }, tab);
    ok(`phone: the ${tab} report fits the screen`, (await wide()) <= 1, await wide());
  }
  await m.evaluate(() => go('of-set-email'));
  ok('phone: Customer emails fits the screen', (await wide()) <= 1, await wide());
  await m.evaluate(() => { V2.tab = 'tax'; go('of-reports'); render(); });
  await shot(m, 'phone-tax');
  ok('no page errors', errors.length === 0, errors);
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
