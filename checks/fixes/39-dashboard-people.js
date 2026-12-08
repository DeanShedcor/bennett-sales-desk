// Dashboard and people: this month at a glance, salespeople, customers, rent-to-own and finance companies, the read-only switch.
// node 39-dashboard-people.js <url> [pic]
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
    await p.waitForFunction(() => typeof PPL === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    await p.waitForTimeout(300);
    return p;
  };
  /* A picture of the whole page, or of one part with the page scrolled so the top bar does not cover it. */
  const shot = async (p, name, sel) => {
    if (!PIC) return;
    await p.waitForTimeout(250);
    await p.evaluate((s) => { document.getElementById('toast').style.visibility = 'hidden'; if (s) { const el = document.querySelector(s); scrollTo(0, el.getBoundingClientRect().top + scrollY - 150); } else scrollTo(0, 0); }, sel || '');
    await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: !sel });
    await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; });
  };
  const rows = (p, id) => p.evaluate((i) => [...document.querySelectorAll(`#${i} tbody tr`)].filter((tr) => tr.children.length > 1).map((tr) => [...tr.children].map((td) => td.textContent.trim())), id);
  const heads = (p, id) => p.evaluate((i) => [...document.querySelectorAll(`#${i} thead th`)].map((x) => x.textContent.trim()), id);
  const cells = (p, id) => p.evaluate((i) => Object.fromEntries([...document.querySelectorAll(`#${i} .ssm-cell`)].map((d) => [d.querySelector('small').textContent, d.querySelector('b').textContent])), id);
  const csv = async (p, fn) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.evaluate(fn)]); return { name: dl && dl.suggestedFilename(), text: await p.evaluate(() => V2.csv) }; };
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const p = await open(false);

  /* A. the band under the Office to-do list */
  await p.evaluate(() => go('office'));
  const d0 = await p.evaluate(() => { const d = pplDashData(0); return { n: d.rows.length, sales: d.sales, builds: d.builds, lot: d.lotSales, leads: d.leads, custNew: d.custNew, custAll: d.custAll, want: v2Rows().filter((r) => r.stage !== 'cancelled' && r.ordered && r.ordered.getMonth() === new Date().getMonth() && r.ordered.getFullYear() === new Date().getFullYear()).length }; });
  const band = await cells(p, 'ppl-band');
  ok('the Office to-do page has “This month so far” under the list', await p.evaluate(() => { const b = document.getElementById('ppl-band'), l = document.getElementById('of-list'); return !!b && !!l && (l.compareDocumentPosition(b) & 4) === 4; }));
  ok('the band shows this month’s sales, new builds, lot sales and new customers', band['Sales, before tax'] === usd(d0.sales) && Number(band['New builds']) === d0.builds && Number(band['Lot sales']) === d0.lot && Number(band['New customers']) === d0.custNew && d0.n === d0.want && d0.n > 0, [band, d0]);
  ok('the to-do tiles and list are still there above it', await p.evaluate(() => document.querySelectorAll('.ops-tiles .kpi').length === 4 && !!document.getElementById('ssm-strip')));
  await shot(p, 'office-band', '#ppl-band');
  await p.click('#ppl-band button');
  ok('“See this month at a glance” opens the dashboard', await p.evaluate(() => S.page === 'of-dash' && /This month at a glance/.test(document.querySelector('#app h1').textContent)));

  /* B. the dashboard */
  const tiles = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#ppl-tiles .kpi')].map((b) => [b.id, [b.querySelector('strong').textContent, b.querySelector('span').textContent]])));
  ok('four tiles: leads, sales before tax, new customers and customers in all', Object.keys(tiles).length === 4 && Number(tiles['ppl-t-leads'][0]) === d0.leads && tiles['ppl-t-sales'][0] === usd(d0.sales) && Number(tiles['ppl-t-new'][0]) === d0.custNew && Number(tiles['ppl-t-all'][0]) === d0.custAll && /before tax/.test(tiles['ppl-t-sales'][1]), tiles);
  const ch = await p.evaluate(() => ({ bars: document.querySelectorAll('#ppl-days .ppl-daybar').length, sum: [...document.querySelectorAll('#ppl-days .ssm-val')].reduce((n, t) => n + Number(t.textContent), 0), label: document.querySelector('#ppl-days svg').getAttribute('aria-label'), days: new Set(pplDashData(0).rows.map((r) => r.ordered.getDate())).size,
    ring: Object.fromEntries([...document.querySelectorAll('#ppl-ring .ppl-ringlist li')].map((li) => [li.dataset.kind, [Number(li.querySelector('b').textContent), li.querySelector('small').textContent]])), mid: document.querySelector('.ppl-ringnum').textContent, arcs: document.querySelectorAll('#ppl-ring .ppl-arc').length, rlabel: document.querySelector('#ppl-ring svg').getAttribute('aria-label') }));
  ok('orders each day: one bar for each day with orders, and the numbers add up to the month', ch.bars === ch.days && ch.sum === d0.n && /Bar chart/.test(ch.label), ch);
  ok('order types ring: new builds and lot sales, with the total in the middle', ch.ring.build[0] === d0.builds && ch.ring.lot[0] === d0.lot && Number(ch.mid) === d0.n && ch.arcs === (d0.builds ? 1 : 0) + (d0.lot ? 1 : 0) && /Ring chart/.test(ch.rlabel), ch);
  const tb = await rows(p, 'ppl-dash-table');
  ok('the table under the charts has every order of the month', tb.length === d0.n && (await heads(p, 'ppl-dash-table')).join() === 'Order,Customer,Day ordered,Type,Lot,Salesperson,Before tax', tb.length);
  await shot(p, 'dashboard');
  /* a lot sale shows up as its own colour and its own number */
  const lotOne = await p.evaluate(() => { const s = S.sales.find((x) => x.id === 'STB-3102'), was = s.path; s.path = 'lot'; render(); const out = { d: pplDashData(0), ringLot: Number(document.querySelector('#ppl-ring li[data-kind=lot] b').textContent), arcs: document.querySelectorAll('#ppl-ring .ppl-arc').length, lotBars: document.querySelectorAll('#ppl-days .ppl-daybar[data-kind=lot]').length, type: [...document.querySelectorAll('#ppl-dash-table tbody tr')].find((tr) => /STB-3102/.test(tr.textContent)).children[3].textContent }; s.path = was; render(); return { lot: out.d.lotSales, builds: out.d.builds, ringLot: out.ringLot, arcs: out.arcs, lotBars: out.lotBars, type: out.type }; });
  ok('a lot sale is counted apart from the new builds, in the ring, the bars and the table', lotOne.lot === 1 && lotOne.builds === d0.builds - 1 && lotOne.ringLot === 1 && lotOne.arcs === 2 && lotOne.lotBars === 1 && lotOne.type === 'Lot sale', lotOne);
  await p.evaluate(() => openDash(1));
  const d1 = await p.evaluate(() => { const d = pplDashData(1), m = new Date(); m.setDate(1); m.setMonth(m.getMonth() - 1); return { n: d.rows.length, want: v2Rows().filter((r) => r.stage !== 'cancelled' && r.ordered && r.ordered.getMonth() === m.getMonth() && r.ordered.getFullYear() === m.getFullYear()).length, shown: [...document.querySelectorAll('#ppl-dash-table tbody tr')].filter((tr) => tr.children.length > 1).length, tab: document.querySelector('#ppl-dash-tabs .on').textContent, word: document.querySelector('#ppl-t-sales span').textContent, sales: document.querySelector('#ppl-t-sales strong').textContent, s: d.sales }; });
  ok('“Last month” shows last month’s orders and money', d1.n === d1.want && d1.shown === d1.n && /^Last month/.test(d1.tab) && /last month/.test(d1.word) && d1.sales === usd(d1.s) && d1.n !== d0.n, d1);
  await p.evaluate(() => openDash(0));
  await p.click('#ppl-t-sales');
  const sr = await p.evaluate(() => ({ page: S.page, tab: V2.tab, from: V2.rep.from, to: V2.rep.to, n: v2SalesData().length, first: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString('en-CA') }));
  ok('the sales tile opens the Sales report for this month', sr.page === 'of-reports' && sr.tab === 'sales' && sr.from === sr.first && sr.n >= d0.n, sr);
  await p.evaluate(() => { Object.assign(V2.rep, { from: '', to: '' }); go('of-dash'); });
  await p.click('#ppl-t-leads');
  ok('the leads tile opens Salespeople, with a way back to the dashboard', await p.evaluate(() => S.page === 'of-reps' && /This month/.test(document.querySelector('#app .backlink').textContent)));

  /* C. salespeople */
  await p.evaluate(() => openPeople('of-reps', 'of-settings'));
  const reps = await p.evaluate(() => pplReps().map((x) => ({ name: x.name, lots: x.lots, leadsAll: x.leadsAll, leadsNow: x.leadsNow, nNow: x.nNow, sNow: x.sNow, n: x.orders.length, user: x.user?.id || '', email: x.email, phone: x.phone })));
  const want = await p.evaluate(() => ({ agents: [...new Set(S.sales.filter((s) => OF_STAGE[s.status]).map((s) => s.agent))], users: AD.users.filter((u) => u.kind === 'user' && u.roles.some((r) => /^sales_/.test(r)) && ['active', 'invited'].includes(u.status)).map((u) => u.name), leads: leadData.length, desk: pplDeskRep() }));
  const rt = await rows(p, 'ppl-rep-table');
  ok('the list has everyone who sold an order and everyone with a sales role, once each', reps.length === new Set([...want.agents, ...want.users]).size && rt.length === reps.length && new Set(reps.map((r) => r.name)).size === reps.length, [reps.length, want]);
  ok('the columns are name, email, phone, lots, all leads, leads this month, sales this month and money this month', (await heads(p, 'ppl-rep-table')).join() === 'Name,Email,Phone,Lots,All leads,Leads this month,Sales this month,Money this month');
  const casey = reps.find((r) => r.name === 'Casey Brooks'), cRow = rt.find((r) => r[0] === 'Casey Brooks');
  const cWant = await p.evaluate(() => { const mine = v2Rows().filter((r) => r.who === 'Casey Brooks' && r.stage !== 'cancelled' && pplIn(r.ordered)); return { n: mine.length, s: mine.reduce((n, r) => n + r.sub, 0) }; });
  ok('a salesperson’s sales and money this month come from their own orders', casey && casey.nNow === cWant.n && Math.abs(casey.sNow - cWant.s) < 0.01 && Number(cRow[6]) === cWant.n && cRow[3] === 'Moncks Corner', [casey, cWant, cRow]);
  ok('the Sales desk’s own leads count for the salesperson at that lot', want.desk === 'Casey Brooks' && casey.leadsNow === want.leads && Number(cRow[5]) === want.leads, [want.desk, casey.leadsNow, want.leads]);
  ok('every email is a made-up example address and every phone a 555 number', reps.every((r) => /@example\.com$/.test(r.email) && /555-01\d\d/.test(r.phone)), reps.map((r) => [r.email, r.phone]));
  const strip = await cells(p, 'ppl-rep-strip');
  ok('the strip adds up the list', Number(strip.Salespeople) === reps.length && Number(strip['Sales this month']) === reps.reduce((n, r) => n + r.nNow, 0) && strip['Money this month'] === usd(reps.reduce((n, r) => n + r.sNow, 0)), strip);
  await shot(p, 'salespeople');
  const rx = await csv(p, () => pplRepsExport());
  ok('Export saves the salespeople list', rx.name === 'salespeople.csv' && rx.text.split('\n').length === reps.length + 1 && rx.text.split('\n')[0] === 'Name,Email,Phone,Lots,All leads,Leads this month,Sales this month,Money this month', [rx.name, rx.text.split('\n')[0]]);
  await p.click('#ppl-reps ~ * , #app >> text=Add a salesperson').catch(() => {});
  await p.evaluate(() => { closeModal(); pplRepAdd(); });
  ok('“Add a salesperson” opens the add-a-person box with Sales rep picked', await p.evaluate(() => !!document.querySelector('.modal #ad-n') && document.getElementById('ad-r').value === 'sales_rep'));
  await p.evaluate(() => closeModal());
  await p.click('#ppl-rep-table button[data-rep="Casey Brooks"]');
  const rp = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('#app h1').textContent, orders: [...document.querySelectorAll('#ppl-rep-order-table tbody tr')].map((tr) => tr.children[0].textContent), want: v2Rows().filter((r) => r.who === 'Casey Brooks').map((r) => r.id), h2: document.querySelector('#ppl-rep-orders h2').textContent, note: document.querySelector('#ppl-rep-who .source').textContent }));
  ok('pressing a name opens that person with “This person’s orders”', rp.page === 'of-rep' && rp.h1 === 'Casey Brooks' && /This person’s orders/.test(rp.h2) && rp.orders.join() === rp.want.join() && rp.orders.includes('AA-20411'), rp);
  await shot(p, 'salesperson');
  await p.click('#ppl-rep-edit');
  await p.fill('#ppl-r-email', 'casey.b@example.com');
  await p.fill('#ppl-r-phone', '(843) 555-0199');
  await p.click('.modal button.primary');
  ok('Edit saves a new email and phone', await p.evaluate(() => /casey\.b@example\.com/.test(document.getElementById('ppl-rep-who').textContent) && /555-0199/.test(document.getElementById('ppl-rep-who').textContent) && pplReps().find((x) => x.name === 'Casey Brooks').email === 'casey.b@example.com'));
  await p.click('#ppl-rep-order-table button');
  ok('an order number opens that order', await p.evaluate(() => S.page === 'of-order' && OF.id === 'AA-20411'));
  await p.evaluate(() => openRep('Casey Park'));
  ok('a salesperson who can sign in links to their permissions', await p.evaluate(() => /can sign in/.test(document.querySelector('#ppl-rep-who .source').textContent) && /adOpen\('u7'\)/.test(document.querySelector('#ppl-rep-who .source button').getAttribute('onclick')) && /No orders yet/.test(document.getElementById('ppl-rep-order-table').textContent)));

  /* D. customers and "this person's orders" */
  await p.evaluate(() => openPeople('of-custs', 'of-settings'));
  const cu = await p.evaluate(() => pplCustomers().map((c) => ({ key: c.key, name: c.name, n: c.orders.length, total: c.total, owed: c.owed, phone: c.phone })));
  const ct = await rows(p, 'ppl-cust-table');
  ok('every customer is on the list once', ct.length === cu.length && new Set(cu.map((c) => c.key)).size === cu.length && cu.length >= 9, cu.length);
  const live = await p.evaluate(() => [...new Set(S.sales.filter((s) => OF_STAGE[s.status]).map((s) => s.customer.trim().toLowerCase()))]);
  ok('every customer with an order is there', live.every((k) => cu.some((c) => c.key === k)), live);
  const ma = cu.find((c) => c.key === 'morgan avery'), maRow = ct.find((r) => r[0] === 'Morgan Avery');
  ok('Morgan Avery has two orders: the live one and a made-up older one', ma && ma.n === 2 && Number(maRow[3]) === 2 && /555/.test(maRow[1]), [ma, maRow]);
  const cs = await cells(p, 'ppl-cust-strip');
  ok('the strip counts customers, new this month and those with more than one order', Number(cs.Customers) === cu.length && Number(cs['New this month']) === d0.custNew && Number(cs['With more than one order']) === cu.filter((c) => c.n > 1).length && cu.filter((c) => c.n > 1).length >= 2, cs);
  await shot(p, 'customers');
  const cx = await csv(p, () => pplCustExport());
  ok('Export saves the customer list, with no ID or social security numbers in it', cx.name === 'customers.csv' && cx.text.split('\n').length === cu.length + 1 && !/ssn|social|license/i.test(cx.text), [cx.name, cx.text.split('\n')[0]]);
  await p.click('#ppl-cust-table button[data-cust="morgan avery"]');
  const cp = await rows(p, 'ppl-cust-order-table');
  ok('pressing a name shows this person’s orders', (await p.evaluate(() => S.page === 'of-cust' && /This person’s orders/.test(document.querySelector('#ppl-cust-orders h2').textContent))) && cp.length === 2 && cp[0][0] === 'AA-20411' && /SMP-C01/.test(cp[1][0]) && /Sample/.test(cp[1][0]), cp);
  const cn = await cells(p, 'ppl-cust-nums');
  ok('the customer’s totals add up their orders', Number(cn.Orders) === 2 && cn.Total === usd(ma.total) && cn['Still owed'] === usd(ma.owed), [cn, ma]);
  await shot(p, 'customer');
  ok('a made-up older order has no link, the live one does', await p.evaluate(() => { const tr = [...document.querySelectorAll('#ppl-cust-order-table tbody tr')]; return !!tr[0].querySelector('button') && !tr[1].querySelector('button'); }));
  await p.click('#ppl-cust-order-table button');
  const ol = await p.evaluate(() => ({ page: S.page, link: document.getElementById('ppl-cust-link')?.textContent, inCard: !!document.querySelector('#sso-cust #ppl-cust-link') }));
  ok('the order page’s Customer card has “This person’s orders (2)”', ol.page === 'of-order' && ol.inCard && /This person’s orders \(2\)/.test(ol.link), ol);
  await shot(p, 'order-customer-card', '#sso-cust');
  await p.click('#ppl-cust-link');
  ok('it opens the customer, and Back returns to the order', await p.evaluate(() => S.page === 'of-cust' && /Order AA-20411/.test(document.querySelector('#app .backlink').textContent)));
  await p.click('#app .backlink');
  ok('Back goes to the order', await p.evaluate(() => S.page === 'of-order' && OF.id === 'AA-20411'));

  /* E. rent-to-own and finance companies */
  await p.evaluate(() => go('of-cos'));
  const co = await p.evaluate(() => { const c = pplCompanies('rto')[0]; return { name: c.name, nAll: c.nAll, nNow: c.nNow, lots: c.lots.length, owed: c.owed, want: S.sales.filter((s) => OF_STAGE[s.status] && ofStage(s) !== 'cancelled' && ofRto(s) && ofRtoName(s) === c.name).length + SSM.sample.filter((x) => x.kind === 'rto' && x.co === c.name).length, lotsAll: LOTS.length, cos: OF.set.rtoCos.length }; });
  const rr = await rows(p, 'ppl-rto-table');
  ok('each rent-to-own company shows all its contracts and this month’s', rr.length === co.cos && rr[0][0].startsWith(co.name) && Number(rr[0][1]) === co.nAll && co.nAll === co.want && Number(rr[0][2]) === co.nNow && co.nNow <= co.nAll && co.nAll > 0, [rr, co]);
  ok('with one company every lot uses it', co.lots === co.lotsAll && rr[0][3] === 'Every lot', [co.lots, rr[0][3]]);
  const fr = await rows(p, 'ppl-fin-table');
  ok('finance companies are their own list, starting with one sample', fr.length === 1 && /Sample Finance Co/.test(fr[0][0]) && /Sample/.test(fr[0][0]) && Number(fr[0][1]) === 1, fr);
  await shot(p, 'companies');
  await p.click('#ppl-rto-table button[data-co]');
  const cpg = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('#app h1').textContent, facts: [...document.querySelectorAll('#ppl-co-info .sso-facts div')].map((d) => [d.querySelector('small').textContent, d.querySelector('b').textContent]), lots: document.getElementById('ppl-co-lots').textContent, sign: document.getElementById('ppl-co-signin').textContent, heads: [...document.querySelectorAll('#ppl-co-order-table thead th')].map((x) => x.textContent), n: [...document.querySelectorAll('#ppl-co-order-table tbody tr')].length }));
  ok('a rent-to-own company has its own page: details, lots and orders', cpg.page === 'of-co' && cpg.h1 === co.name && cpg.facts.map((f) => f[0]).join() === 'Phone,Fax,Email,Address' && /Every lot \(22\)/.test(cpg.lots) && cpg.n === co.nAll && cpg.heads.join() === 'Order,Customer,Day ordered,Type,Amount,Still owed,Lot,Status', cpg);
  ok('its details start empty, with nothing made up for it', cpg.facts.every((f) => f[1] === 'Not typed in yet'), cpg.facts);
  ok('the page says a sign-in for the company needs the real system', /needs the real system/.test(cpg.sign));
  await p.click('#ppl-co-edit');
  await p.fill('#ppl-c-phone', '(843) 555-0160');
  await p.fill('#ppl-c-address', '100 Sample Way');
  await p.click('.modal button.primary');
  ok('Edit saves the company’s phone and address', await p.evaluate(() => /555-0160/.test(document.getElementById('ppl-co-info').textContent) && /100 Sample Way/.test(document.getElementById('ppl-co-info').textContent) && pplCompanies('rto')[0].phone === '(843) 555-0160'));
  await shot(p, 'rto-company');
  const two = await p.evaluate(() => { OF.set.rtoCos.push('Second Sample RTO'); ssrLotSet('florence', 'rtoCo', 'Second Sample RTO'); const c = pplCompanies('rto'); const out = { a: c[0].lots.length, b: c[1].lots.map((l) => l.id), bn: c[1].nAll }; ssrLotSet('florence', 'rtoCo', ''); OF.set.rtoCos.pop(); render(); return out; }).catch((e) => String(e));
  ok('a lot set to another company is listed under that company', two.b && two.b.join() === 'florence' && two.a === 0 && two.bn === 0, two);
  await p.evaluate(() => go('of-cos'));
  await p.click('#ppl-fin button.secondary');
  await p.click('.modal button.primary');
  ok('a finance company needs a name', await p.evaluate(() => !!document.querySelector('.modal') && PPL.fin.length === 1));
  await p.fill('#ppl-f-name', 'Sample Finance Co');
  await p.click('.modal button.primary');
  ok('the same name twice is refused', await p.evaluate(() => !!document.querySelector('.modal') && PPL.fin.length === 1));
  await p.fill('#ppl-f-name', 'Second Sample Lender');
  await p.fill('#ppl-f-phone', '(843) 555-0180');
  await p.click('.modal button.primary');
  ok('“Add a finance company” adds it to the list', (await rows(p, 'ppl-fin-table')).length === 2 && (await p.evaluate(() => PPL.fin[1].name === 'Second Sample Lender')));
  await p.click('#ppl-fin-table button[data-co="Second Sample Lender"]');
  await p.click('#ppl-co-edit');
  await p.fill('#ppl-c-name', 'Second Sample Lending');
  await p.click('.modal button.primary');
  ok('a finance company can be renamed', await p.evaluate(() => document.querySelector('#app h1').textContent === 'Second Sample Lending'));
  await p.click('#ppl-co-info .actions button');
  ok('and removed', await p.evaluate(() => S.page === 'of-cos' && PPL.fin.length === 1));
  await p.click('#ppl-fin-table button[data-co]');
  ok('the sample finance company shows its financed order', (await rows(p, 'ppl-co-order-table')).length === 1 && (await p.evaluate(() => /Financed orders/.test(document.querySelector('#ppl-co-orders h2').textContent))));

  /* F. read only, for one person */
  await p.evaluate(() => adOpen('u7'));
  ok('a person’s page has a Read only switch above their access', await p.evaluate(() => { const r = document.getElementById('ppl-read'), a = [...document.querySelectorAll('#app h2')].find((h) => /What they can see and change/.test(h.textContent)); return !!r && !document.getElementById('ppl-read-sw').checked && (r.compareDocumentPosition(a) & 4) === 4; }));
  const before = await p.evaluate(() => adAccess(adUser('u7'), 'sales'));
  await p.click('#ppl-read-sw');
  const ro = await p.evaluate(() => ({ sales: adAccess(adUser('u7'), 'sales'), on: !!document.getElementById('ppl-read-on'), checked: document.getElementById('ppl-read-sw').checked }));
  ok('turning it on makes every Edit work as Read only', before === 'edit' && ro.sales === 'read' && ro.on && ro.checked, [before, ro]);
  await shot(p, 'read-only-switch', '#ppl-read');
  await p.evaluate(() => go('of-users'));
  ok('the people list marks them “Read only”', await p.evaluate(() => { const row = [...document.querySelectorAll('.ops-row')].find((r) => /Casey Park/.test(r.textContent)); return !!row.querySelector('.ppl-ro') && /read only/.test(row.querySelector('.ops-flag').textContent); }));
  await p.evaluate(() => { adUser('u8').readOnly = true; adView('u8'); ofOpen('AA-20411'); });
  const blocked = await p.evaluate(() => { const read = document.body.dataset.adRead; const b = [...document.querySelectorAll('#app button')].find((x) => /^of(HoldForm|Hold|Approve|Cancel)\w*\(/.test(x.getAttribute('onclick') || '')); b.click(); return { read, page: S.page, modal: !!document.querySelector('.modal'), stage: ofStage(ofSale('AA-20411')), toast: document.getElementById('toast').textContent }; });
  ok('viewing the app as that person, a change is stopped', blocked.read === '1' && blocked.page === 'of-order' && !blocked.modal && blocked.stage === 'review' && /can look here but not change/.test(blocked.toast), blocked);
  await p.evaluate(() => { adView('u1'); adUser('u8').readOnly = false; adOpen('u7'); });
  await p.click('#ppl-read-sw');
  ok('turning it off gives back what they had', await p.evaluate(() => adAccess(adUser('u7'), 'sales') === 'edit' && !document.getElementById('ppl-read-on')));
  const own = await p.evaluate(() => { adUser('u3').readOnly = true; const a = AD_SECTIONS.map(([k]) => adAccess(adUser('u3'), k)); adUser('u3').readOnly = false; return [...new Set(a)]; });
  ok('an owner set to read only can look at everything and change nothing', own.join() === 'read', own);
  await p.evaluate(() => adOpen('u2'));
  ok('a super user cannot be set to read only', await p.evaluate(() => document.getElementById('ppl-read-sw').disabled && /super user cannot/.test(document.getElementById('ppl-read').textContent)));
  ok('someone without that right cannot flip the switch', await p.evaluate(() => { adView('u8'); pplReadSet('u7', true); const on = !!adUser('u7').readOnly; adView('u1'); return !on; }));

  /* G. ways in */
  await p.evaluate(() => go('of-settings'));
  const sl = await p.evaluate(() => [...document.querySelectorAll('#ppl-set-link .sx-morerow')].map((b) => b.dataset.set));
  ok('Settings has “People and companies” with four ways in', sl.join() === 'of-reps,of-custs,of-cos,of-dash' && (await p.evaluate(() => document.querySelectorAll('#ppl-set-link').length === 1 && !!document.getElementById('ssr-set-link') && !!document.getElementById('srp-set-link'))), sl);
  await shot(p, 'settings-card', '#ppl-set-link');
  for (const [page, title] of [['of-reps', 'Salespeople.'], ['of-custs', 'Customers.'], ['of-cos', 'Rent-to-own and finance companies.']]) {
    await p.evaluate(() => go('of-settings'));
    await p.click(`#ppl-set-link [data-set="${page}"]`);
    ok(`Settings opens ${title}`, await p.evaluate(([pg, t]) => S.page === pg && document.querySelector('#app h1').textContent === t && /Settings/.test(document.querySelector('#app .backlink').textContent), [page, title]));
  }
  ok('the new pages sit on the Office side and light Settings in the menu', await p.evaluate(() => opsSide('of-cos') === 'office' && opsNav('of-cos') === 'of-settings' && opsNav('of-dash') === 'office' && adSection('of-reps') === 'office'));
  ok('someone who can only look gets no Edit or Add buttons', await p.evaluate(() => { adView('u7'); adUser('u7').access.settings = 'read'; adUser('u7').access.office = 'read'; go('of-cos'); const a = !document.querySelector('#ppl-fin .ppl-cardhead button'); openCo('fin', 'f1'); const b = !document.getElementById('ppl-co-edit'); go('of-reps'); const c = ![...document.querySelectorAll('#app button')].some((x) => /Add a salesperson/.test(x.textContent)); delete adUser('u7').access.settings; delete adUser('u7').access.office; adView('u1'); return a && b && c; }));

  /* H. on a phone */
  const ph = await open(true);
  const flat = [];
  for (const code of ["go('office')", "go('of-dash')", "go('of-reps')", "openRep('Casey Brooks')", "go('of-custs')", "openCust('morgan avery')", "go('of-cos')", "openCo('rto','JMAG LLC')", "adOpen('u7')", "go('of-settings')"]) {
    await ph.evaluate(new Function(code));
    await ph.waitForTimeout(150);
    if (await wide(ph)) flat.push(code);
  }
  ok('on a phone none of the new screens scrolls sideways', flat.length === 0, flat);
  await ph.evaluate(() => go('of-dash'));
  ok('on a phone the tiles fit and the day chart scrolls inside its own box', await ph.evaluate(() => [...document.querySelectorAll('#ppl-tiles .kpi')].every((b) => b.scrollWidth <= b.clientWidth + 1) && document.querySelector('#ppl-days .ssm-plot').scrollWidth > document.querySelector('#ppl-days .ssm-plot').clientWidth));
  await shot(ph, 'phone-dashboard');
  await ph.evaluate(() => go('of-reps'));
  await shot(ph, 'phone-salespeople');
  await ph.evaluate(() => openCust('morgan avery'));
  await shot(ph, 'phone-customer');
  await ph.evaluate(() => openCo('rto', 'JMAG LLC'));
  await shot(ph, 'phone-rto-company');
  await ph.evaluate(() => { go('office'); sxMore('office'); });
  ok('on a phone the More list has “This month”', await ph.evaluate(() => !!document.getElementById('ppl-more-dash') && document.querySelectorAll('.sx-morerow').length === 4));
  await ph.click('#ppl-more-dash');
  ok('and it opens the dashboard', await ph.evaluate(() => S.page === 'of-dash' && !document.querySelector('.modal')));
  await ph.evaluate(() => { go('of-settings'); sxMore('office'); });
  ok('on the Settings page the More list still has “This month”, and it is only in the pop-up', await ph.evaluate(() => document.querySelectorAll('.modal .sx-morerow').length === 4 && document.querySelectorAll('#ppl-more-dash').length === 1 && !!document.querySelector('.modal #ppl-more-dash')));
  await ph.evaluate(() => closeModal());

  ok('no errors on any page', errors.length === 0, errors);
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
