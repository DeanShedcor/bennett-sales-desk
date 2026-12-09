// More on orders: serial number and source on the Orders list and table, Finance on a sale, options and prices,
// a 3D view in the gallery, call / email / map on the customer card, more facts on delivered rows.
// node 44-order-more.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://localhost:8765/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (phone) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 1000 }, deviceScaleFactor: phone ? 2 : 1 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(L, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof SO2 === 'object' && typeof SSO === 'object' && typeof TBL === 'object' && typeof render === 'function', null, { timeout: 90000 });
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    return p;
  };
  const shot = async (p, name, sel) => {
    if (!PIC) return;
    await p.waitForTimeout(300);
    await p.evaluate(() => { document.getElementById('toast').style.visibility = 'hidden'; });
    try { if (sel) await p.locator(sel).first().screenshot({ path: `${PIC}-${name}.png`, timeout: 90000 }); else await p.screenshot({ path: `${PIC}-${name}.png`, timeout: 90000 }); } catch (e) { console.log('     (picture ' + name + ' skipped: ' + e.message.split('\n')[0] + ')'); }
  };
  /* a screen slides in when it opens: measure only once it has stopped moving */
  const settle = async (pg) => { await pg.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(150); };
  const text = (p, sel) => p.locator(sel).first().innerText();
  const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
  const p = await open(false);

  /* A. SS-047: serial number and where the order came from, on the list and in the table */
  await p.evaluate(() => { go('of-orders'); });
  const a1 = await p.evaluate(() => [...document.querySelectorAll('#of-orders .ops-row')].map((r) => ({ id: r.querySelector('.serial').textContent, serial: r.querySelector('.so2-serial')?.textContent || '', from: r.querySelector('.so2-from')?.textContent || '' })));
  ok('every order row shows a serial number and where it came from', a1.length >= 5 && a1.every((r) => /^Serial number /.test(r.serial) && /^Came from /.test(r.from)), a1);
  const by = (id) => a1.find((r) => r.id === id) || {};
  ok('the order with an invoice shows the invoice’s serial number', by('AA-20411').serial === 'Serial number SAMPLE-1240-2001', by('AA-20411'));
  ok('a new build not at the plant yet says its serial is not given yet', by('STB-3102').serial === 'Serial number not given yet', by('STB-3102'));
  await p.evaluate(() => { OF.tab = 'hold'; render(); });
  const web = await p.evaluate(() => [...document.querySelectorAll('#of-orders .ops-row')].map((r) => [r.querySelector('.serial').textContent, r.querySelector('.so2-from')?.textContent]));
  ok('rows say Sales desk, Lot’s sales system or Web store in plain words', by('AA-20411').from === 'Came from Lot’s sales system' && by('STB-3102').from === 'Came from Sales desk' && by('CNW-0934').from === 'Came from Sales desk' && web.some(([id, f]) => id === 'VID-3107' && f === 'Came from Web store'), [a1, web]);
  ok('a note says the web store order is a sample and there is no web store', /VID-3107[\s\S]*web store[\s\S]*There is no web store yet/.test(await text(p, '.so2-webnote')));
  await p.evaluate(() => { OF.tab = 'approved'; render(); });
  const a2 = await p.evaluate(() => [...document.querySelectorAll('#of-orders .ops-row')].map((r) => [r.querySelector('.serial').textContent, r.querySelector('.so2-serial')?.textContent]));
  ok('a new build the office approved carries its order number as the serial, like the plant list', a2.length >= 1 && a2.every(([id, s]) => s === 'Serial number ' + id), a2);
  await p.evaluate(() => { OF.tab = 'review'; render(); });
  await shot(p, 'orders-list');
  await p.locator('#app button', { hasText: /^Table$/ }).first().click();
  await p.waitForTimeout(400);
  const a3 = await p.evaluate(() => { const t = document.querySelector('#app table.tbl-gen') || document.querySelector('#app table'); return t ? { heads: [...t.tHead.rows[0].cells].map((c) => c.textContent.replace(/[▲▼↕]/g, '').trim()), rows: [...t.tBodies[0].rows].map((r) => [...r.cells].map((c) => c.textContent.trim())) } : null; });
  ok('the Orders table keeps its columns and gains Serial number and Came from at the end', !!a3 && a3.heads.join('|') === 'Order|Customer|Building|Lot|Day ordered|Type|Total|Paid|Still owed|Status|Serial number|Came from', a3 && a3.heads);
  const rowOf = (id) => (a3 ? a3.rows.find((r) => r[0] === id) : null) || [];
  ok('the table row carries the serial number and the source in the right cells', rowOf('AA-20411').slice(-2).join('|') === 'SAMPLE-1240-2001|Lot’s sales system' && rowOf('CNW-0934').slice(-2).join('|') === '|Sales desk' && rowOf('AA-20411')[1] === 'Morgan Avery', [rowOf('AA-20411'), rowOf('CNW-0934')]);
  await p.evaluate(() => { OF.tab = 'hold'; render(); });
  await p.waitForTimeout(300);
  ok('the web store order reads Web store in the table too', await p.evaluate(() => { const t = document.querySelector('#app table.tbl-gen') || document.querySelector('#app table'); return !!t && [...t.tBodies[0].rows].some((r) => r.cells[0].textContent.trim() === 'VID-3107' && r.cells[r.cells.length - 1].textContent.trim() === 'Web store'); }));
  await p.evaluate(() => { OF.tab = 'review'; render(); });
  ok('every table row has as many cells as there are column names', !!a3 && a3.rows.every((r) => r.length === a3.heads.length), a3 && a3.rows.map((r) => r.length));
  await shot(p, 'orders-table');
  await p.locator('#app button', { hasText: /^List$/ }).first().click();
  await p.evaluate(() => ofOpen('VID-3107'));
  ok('the web store order says “From the web store” where the order page tells how it came in', /Came in as\s*From the web store/.test(flat(await text(p, '.to-intake'))));
  await p.evaluate(() => ofOpen('STB-3102'));
  ok('an order from the Sales desk still says so', /Came in as\s*Entered at the Sales desk/.test(flat(await text(p, '.to-intake'))));

  /* B. SS-057: options and prices, and the 3D view in the gallery */
  await p.evaluate(() => ofOpen('AA-20411'));
  const h2 = await p.evaluate(() => [...document.querySelectorAll('#app .panel h2')].map((h) => h.textContent));
  ok('the order page has “Options and prices” right after the Building card', h2.indexOf('Options and prices') === h2.indexOf('Building') + 1 && h2.indexOf('Building') >= 0, h2);
  ok('the page keeps its other cards', ['Before you approve', 'Customer', 'Delivery site', 'Build and delivery', 'Money', 'Pictures', 'Files', 'History'].every((h) => h2.includes(h)), h2);
  const lines = (pg) => pg.evaluate(() => ({ heads: [...document.querySelectorAll('#so2-lines thead th')].map((c) => c.textContent), rows: [...document.querySelectorAll('#so2-lines tbody tr')].map((r) => ({ cells: [...r.cells].map((c) => c.textContent.trim()), minus: r.classList.contains('minus'), free: r.classList.contains('free') })), total: document.getElementById('so2-lines-total').textContent, real: money(ofTotals(ofSale(OF.id)).total), base: money(ofSale(OF.id).total) }));
  const usd = (t) => Number(String(t).replace(/[^\d.−-]/g, '').replace('−', '-'));
  const b1 = await lines(p);
  ok('the list has four columns: item, how many, price each, total', b1.heads.join('|') === 'Item|How many|Price each|Total', b1.heads);
  ok('each priced option shows how many, the price each and the total', b1.rows.some((r) => r.cells.join('|') === 'Deluxe Porch - Right|1|$2,330.00|$2,330.00') && b1.rows.some((r) => r.cells[0] === 'Expanded Electrical Package' && r.cells[3] === '$305.00'), b1.rows.map((r) => r.cells));
  ok('an item at no charge reads Included, with how many', b1.rows.some((r) => r.cells.join('|') === 'Deluxe Vent|2|Included|Included' && r.free), b1.rows.map((r) => r.cells));
  ok('a priced option is not listed a second time as Included', b1.rows.filter((r) => /^Deluxe Porch/.test(r.cells[0])).length === 1 && b1.rows.filter((r) => /Electrical/.test(r.cells[0])).length === 1 && b1.rows.filter((r) => /^Fuel/.test(r.cells[0])).length === 1, b1.rows.map((r) => r.cells[0]));
  const sumRows = (x) => Math.round(x.rows.reduce((n, r) => n + (r.cells[3] === 'Included' ? 0 : usd(r.cells[3])), 0) * 100) / 100;
  ok('the priced lines add up to the order total, which matches the Money box', sumRows(b1) === usd(b1.total) && b1.total === b1.real && b1.total === '$14,869.00', [sumRows(b1), b1.total, b1.real]);
  await shot(p, 'options-and-prices', '#so2-lines');
  await p.evaluate(() => ofOpen('LEX-1634'));
  const b2 = await lines(p);
  ok('two of the same option become one line with “2”, the price each and the total', b2.rows.some((r) => r.cells[1] === '2' && r.cells[2] === '$105.00' && r.cells[3] === '$210.00'), b2.rows.map((r) => r.cells));
  ok('that order’s lines add up to its total too', sumRows(b2) === usd(b2.total) && b2.total === b2.real, [sumRows(b2), b2.total, b2.real]);
  await p.evaluate(() => ofOpen('FLO-2121'));
  const b3 = await lines(p);
  ok('a discount is a minus line with its purpose', b3.rows.some((r) => r.minus && /^Discount · Military/.test(r.cells[0]) && r.cells[2] === '−$300.00' && r.cells[3] === '−$300.00'), b3.rows.map((r) => r.cells));
  ok('with the discount taken off, the lines still add up to the order total', sumRows(b3) === usd(b3.total) && b3.total === b3.real, [sumRows(b3), b3.total, b3.real]);
  ok('when prices have changed since the sale, the page says the options were priced together', /priced together/.test(await text(p, '#so2-lines .source')));
  await p.evaluate(() => ofOpen('CNW-0934'));
  const b4 = await lines(p);
  ok('a delivery charge the office added is its own line and is in the total', b4.rows.some((r) => /^Delivery · 62 miles/.test(r.cells[0]) && r.cells[3] === '$100.00') && sumRows(b4) === usd(b4.total) && b4.total === b4.real, b4.rows.map((r) => r.cells));
  const all = await p.evaluate(() => S.sales.filter((s) => ofStage(s)).map((s) => { const x = so2Lines(s); return [s.id, Math.round(x.lines.reduce((n, r) => n + (r.total || 0), 0) * 100) / 100, x.total]; }));
  ok('on every sample order the lines add up to the order total', all.length >= 9 && all.every(([, a, t]) => Math.abs(a - t) < 0.005), all);
  await p.evaluate(() => ofOpen('AA-20411'));
  const c1 = await p.evaluate(() => ({ first: document.querySelector('#sso-pics .sso-pics').firstElementChild.dataset.kind, n: document.querySelectorAll('#sso-pics .sso-pic').length, tiles: document.querySelectorAll('#sso-pics .so2-3d').length, tag: document.querySelector('#sso-pics .od-tag').textContent, acts: document.querySelectorAll('#sso-pics .so2-3d [data-act]').length, kinds: [...document.querySelectorAll('.sso-pic')].map((f) => f.dataset.kind).join() }));
  ok('the Pictures card leads with a 3D view tile, beside the four sample pictures, which are untouched', c1.first === '3D' && c1.tiles === 1 && c1.n === 4 && c1.kinds === 'Front,Side,Inside,On the trailer' && c1.tag === '4 pictures' && c1.acts === 0, c1);
  await p.click('#so2-3d-open');
  await p.waitForTimeout(1200);
  const c2 = await p.evaluate(() => { const c = document.querySelector('.modal canvas.p3d'), m = document.querySelector('.modal'); return { title: m?.querySelector('h2, h3')?.textContent, w: c?.clientWidth || 0, h: c?.clientHeight || 0, bar: !!m?.querySelector('.p3d-bar'), old: !!m?.querySelector('model-viewer') }; });
  ok('pressing it opens the 3D view of this building, the app’s own, with its turn and zoom buttons', /3D view/.test(c2.title || '') && ((c2.w > 200 && c2.h > 200 && c2.bar) || c2.old), c2);
  await shot(p, '3d-view');
  await p.locator('.modal button', { hasText: /^Close$/ }).last().click();
  ok('Close shuts it', !(await p.locator('.modal').count()));
  await p.locator('#sso-pics .sso-pic[data-kind="Front"] .sso-frame').click();
  ok('the sample pictures still open as before', /Picture 1 of 4 · Front/.test(flat(await text(p, '.modal'))));
  await p.evaluate(() => closeModal());

  /* C. SS-058: call, email and map on the Customer card */
  const d1 = await p.evaluate(() => ({ inCard: !!document.querySelector('#sso-cust #so2-contact'), call: document.getElementById('so2-call')?.getAttribute('href'), mail: document.getElementById('so2-mail')?.getAttribute('href'), map: document.getElementById('so2-map')?.getAttribute('href'), target: document.getElementById('so2-map')?.target, rel: document.getElementById('so2-map')?.rel, bill: !!document.getElementById('so2-map-bill'), words: document.getElementById('so2-contact')?.innerText.replace(/\s+/g, ' ').trim() }));
  ok('the Customer card has Call, Email and a map button', d1.inCard && /Call/.test(d1.words) && /Email/.test(d1.words) && /Delivery address on a map/.test(d1.words), d1);
  ok('Call dials the customer’s number and Email writes to their address', d1.call === 'tel:8435550142' && d1.mail === 'mailto:morgan.avery@example.com', d1);
  ok('the map button opens the delivery address in a map, in a new tab', /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/.test(d1.map || '') && decodeURIComponent(d1.map).includes('120 Sample Creek Ln, Moncks Corner, SC 29461') && d1.target === '_blank' && /noopener/.test(d1.rel || ''), d1);
  ok('with the billing address the same, there is no second map button', !d1.bill);
  await p.click('#sso-cust-edit');
  await p.fill('#sso-c-phone', '(843) 555-0177');
  await p.evaluate(() => { const c = document.getElementById('sso-c-same'); if (c.checked) c.click(); });
  await p.fill('#sso-c-bstreet', 'PO Box 12');
  await p.fill('#sso-c-bcity', 'Statesboro, GA 30458');
  await p.locator('.modal button', { hasText: 'Save customer' }).click();
  await p.waitForTimeout(300);
  const d2 = await p.evaluate(() => ({ call: document.getElementById('so2-call')?.getAttribute('href'), bill: document.getElementById('so2-map-bill')?.getAttribute('href') || '' }));
  ok('after Edit customer the buttons use the new phone, and a billing address gets its own map button', d2.call === 'tel:8435550177' && decodeURIComponent(d2.bill).includes('PO Box 12, Statesboro, GA 30458'), d2);
  ok('nothing on the page offers to show a Social Security number', !/show ssn|social security number/i.test((await text(p, '#sso-cust')) + (await text(p, '#so2-lines'))) && !(await p.locator('#app button, #app a', { hasText: /SSN/i }).count()));
  await shot(p, 'customer-card', '#sso-cust');

  /* D. SS-049: Finance on a sale */
  const start = (path = 'custom') => p.evaluate((path) => { go('home'); begin(path); if (path === 'lot') { S.path = 'lot'; S.lot = lots.findIndex((u) => u.status === 'Available'); } reviewCustomer = { firstName: 'Sam', lastName: 'Testcase', email: 'sam@example.com', phone: '(843) 555-0100', same: true }; reviewBilling = null; openBilling(); return amount(); }, path);
  const full = await start();
  const e1 = await p.evaluate(() => ({ opts: [...document.querySelector('#saleBilling [name=type]').options].map((o) => o.value), type: document.querySelector('#saleBilling [name=type]').value, fin: document.getElementById('so2-fin').hidden, rto: document.querySelector('#saleBilling [name=rtoTerms]').hidden, hint: document.getElementById('ta-dephint').textContent }));
  ok('the Billing step offers Cash purchase, Rent-to-own and Finance, and starts on cash as before', e1.opts.join('|') === 'Cash purchase|Rent-to-own|Finance' && e1.type === 'Cash purchase' && e1.fin && e1.rto && /A cash sale usually takes/.test(e1.hint), e1);
  await p.selectOption('#saleBilling [name=type]', 'Rent-to-own');
  const e2 = await p.evaluate(() => ({ fin: document.getElementById('so2-fin').hidden, rto: document.querySelector('#saleBilling [name=rtoTerms]').hidden, hint: document.getElementById('ta-dephint').textContent }));
  ok('picking Rent-to-own still shows its own box and words, and no finance box', e2.fin && !e2.rto && /Rent-to-own takes/.test(e2.hint), e2);
  await p.selectOption('#saleBilling [name=type]', 'Finance');
  const e3 = await p.evaluate(() => ({ fin: document.getElementById('so2-fin').hidden, rto: document.querySelector('#saleBilling [name=rtoTerms]').hidden, hint: document.getElementById('ta-dephint').textContent, cos: [...document.getElementById('so2-fin-co').options].map((o) => o.textContent), box: document.getElementById('so2-fin').innerText.replace(/\s+/g, ' ') }));
  ok('picking Finance shows the finance company picker from the Office’s list', !e3.fin && e3.rto && e3.cos.join('|') === 'Sample Finance Co' && /lends the customer the money/.test(e3.box), e3);
  ok('the hint speaks of a down payment and says the finance company pays the rest', /down payment today/.test(e3.hint) && /finance company pays the rest/.test(e3.hint) && /Use \$/.test(e3.hint), e3.hint);
  await shot(p, 'billing-finance');
  await p.fill('#saleBilling [name=deposit]', '600');
  await p.evaluate(() => continueBilling(document.getElementById('saleBilling')));
  const e4 = flat(await text(p, '.modal'));
  ok('the last look says Finance, names the company and says who pays the rest', /Finance · Sample Finance Co/.test(e4) && /Down payment recorded: \$600\.00/.test(e4) && new RegExp('Sample Finance Co pays the rest: \\$' + (full - 600).toLocaleString('en-US')).test(e4) && !/Balance after the deposit/.test(e4), e4.slice(0, 500));
  await shot(p, 'review-finance');
  await p.evaluate(() => openBilling());
  ok('going back to Billing keeps Finance and the company picked', await p.evaluate(() => document.querySelector('#saleBilling [name=type]').value === 'Finance' && !document.getElementById('so2-fin').hidden && document.getElementById('so2-fin-co').value === 'f1'));
  await p.evaluate(() => continueBilling(document.getElementById('saleBilling')));
  const before = await p.evaluate(() => S.sales.length);
  await p.evaluate(() => submitSale());
  await p.waitForTimeout(500);
  const sale = await p.evaluate((before) => { const s = S.sales.find((x) => x.id === S.activeSale); return { made: S.sales.length === before + 1, id: s.id, type: s.type, fin: s.billing.finance, deposit: s.billing.deposit, plan: orderInvoice(s).plan, status: s.status, events: s.events.map((e) => e.text), page: S.page, total: s.total, rtoApp: !!s.rtoApp, modal: !!document.querySelector('.modal') }; }, before);
  ok('the order is made as a Finance order with its finance company and down payment', sale.made && sale.type === 'Finance' && sale.fin?.name === 'Sample Finance Co' && sale.deposit === 600 && sale.plan === 'Finance' && sale.total === full, sale);
  ok('it goes on to signing like a cash order: no rent-to-own application opens', sale.status === 'Sold · Awaiting signatures' && !sale.rtoApp && !sale.modal && sale.page === 'sale', sale);
  ok('the order’s history says who finances it', sale.events.some((t) => /Financed with Sample Finance Co/.test(t)), sale.events);
  const desk = await text(p, '#app');
  ok('the Sales desk order page says Finance and never calls it a cash sale', /Finance/.test(desk) && !/\bCash purchase\b/.test(desk) && !/Cash: the balance is due/.test(desk), (desk.match(/[^\n]*[Cc]ash[^\n]*/g) || []).join(' ## '));
  await p.evaluate(() => orderDoc('invoice'));
  await p.waitForTimeout(300);
  const inv = flat(await text(p, '.modal .od-paper'));
  ok('the invoice names the finance company and still adds up', /Financed with Sample Finance Co\./.test(inv) && /Amount due today \$600\.00/.test(inv) && /The finance company pays the balance before delivery/.test(inv), inv.slice(-500));
  await shot(p, 'invoice-finance', '.modal .od-paper');
  await p.evaluate(() => closeModal());
  /* the office side of the financed order */
  await p.evaluate((id) => { const s = S.sales.find((x) => x.id === id); s.status = 'Submitted · Awaiting review'; go('of-orders'); OF.tab = 'review'; render(); }, sale.id);
  const row = flat(await p.evaluate((id) => [...document.querySelectorAll('#of-orders .ops-row')].find((r) => r.querySelector('.serial').textContent === id)?.innerText || '', sale.id));
  ok('the Office row says Finance, names the finance company and keeps the balance', / · Finance · /.test(row) && /Finance company Sample Finance Co/.test(row) && /Balance \$/.test(row) && !/ · Cash · /.test(row), row);
  await p.evaluate((id) => ofOpen(id), sale.id);
  const op = await p.evaluate(() => ({ lede: document.querySelector('.pagehead .lede').textContent, pill: [...document.querySelectorAll('#app .panel')].find((x) => x.querySelector('h2')?.textContent === 'Money').querySelector('.pill').textContent, co: document.getElementById('so2-fin-co-row')?.textContent, text: document.getElementById('app').innerText }));
  ok('the Office order page says Finance at the top and in the Money box, with the company', / · Finance$/.test(op.lede) && op.pill === 'Finance · Sample Finance Co' && /Finance company\s*Sample Finance Co/.test(op.co || ''), [op.lede, op.pill, op.co]);
  ok('it says the finance company pays the balance, and “how it is paid” reads Finance', /Balance · the finance company pays/.test(op.text) && /A financed sale: Sample Finance Co pays the balance before delivery\./.test(op.text) && /How it is paid\s*Finance/.test(op.text) && /The papers this financed order needs/.test(op.text) && !/Cash purchase/.test(op.text), (op.text.match(/[^\n]*[Cc]ash[^\n]*/g) || []).join(' ## '));
  await shot(p, 'office-order-finance');
  await p.evaluate((id) => ofPayForm(id), sale.id);
  const m1 = await p.evaluate(() => ({ opts: [...document.getElementById('of-pay-method').options].map((o) => o.value), val: document.getElementById('of-pay-method').value }));
  ok('Record a payment offers “Finance company” on a financed order, and starts on Card until the down payment is in', m1.opts.includes('Finance company') && m1.opts[0] === 'Card' && m1.val === 'Card', m1);
  await p.evaluate(() => closeModal());
  await p.evaluate((id) => { const s = ofSale(id); s.money.payments.forEach((x) => (x.confirmed = true)); ofPayForm(id); }, sale.id);
  const m2 = await p.evaluate(() => ({ val: document.getElementById('of-pay-method').value, amt: Number(document.getElementById('of-pay-amount').value) }));
  ok('once the down payment is confirmed, it starts on Finance company with the balance filled in', m2.val === 'Finance company' && m2.amt === sale.total - 600, m2);
  await p.locator('.modal button', { hasText: 'Save the payment' }).click();
  await p.waitForTimeout(300);
  const m3 = await p.evaluate((id) => { const s = ofSale(id), t = ofTotals(s); return { balance: t.balance, ways: s.money.payments.map((x) => x.method), rule: ofPayRule(s).text }; }, sale.id);
  ok('saving it records a Finance company payment and the order is paid in full', m3.balance === 0 && m3.ways.includes('Finance company') && /Paid in full/.test(m3.rule), m3);
  await p.evaluate(() => { ofOpen('AA-20411'); ofPayForm('AA-20411'); });
  ok('an order that is not financed does not get the Finance company choice', await p.evaluate(() => ![...document.getElementById('of-pay-method').options].some((o) => o.value === 'Finance company')));
  await p.evaluate(() => closeModal());
  const rep = await p.evaluate((id) => { const r = v2Rows().find((x) => x.id === id), cos = pplCompanies('fin'), u = prUnits().find((x) => x.id === id); return { co: r?.co, kind: ssmKind(ofSale(id)), fin: cos.map((c) => [c.name, c.orders.some((o) => o.id === id)]), path: u?.path, pay: ssmPayRows().filter((x) => x.id === id).map((x) => [x.kind, x.way]) }; }, sale.id);
  ok('the reports count it as Finance under its company', rep.co === 'Sample Finance Co' && rep.kind === 'finance' && rep.pay.length === 2 && rep.pay.every(([k]) => k === 'finance'), rep);
  ok('the finance company’s page lists the order, and the plant’s Finance filter finds it', rep.fin.some(([n, has]) => n === 'Sample Finance Co' && has) && rep.path === 'Finance', rep);
  /* delivered and owed: a financed order is collected from its finance company */
  await p.evaluate((id) => { const s = ofSale(id); s.money.payments = s.money.payments.filter((x) => x.method !== 'Finance company'); s.status = 'Delivered'; s.deliveredAt = 'Dec 9'; go('of-pay'); }, sale.id);
  const owed = flat(await p.evaluate((id) => [...document.querySelectorAll('.ssm-orow')].find((r) => r.querySelector('.serial').textContent === id)?.innerText || '', sale.id));
  ok('delivered and still owed: the financed order is collected from its finance company', /Finance/.test(owed) && /Collect from Sample Finance Co/.test(owed), owed);
  /* cash and rent-to-own are untouched */
  await start();
  await p.fill('#saleBilling [name=deposit]', '500');
  await p.evaluate(() => continueBilling(document.getElementById('saleBilling')));
  const cash = flat(await text(p, '.modal'));
  ok('a cash sale reads exactly as before on the last look', /Cash purchase · /.test(cash) && /Deposit recorded: \$500\.00/.test(cash) && /Balance after the deposit: /.test(cash) && !/Finance/.test(cash), cash.slice(0, 400));
  await p.evaluate(() => submitSale());
  await p.waitForTimeout(400);
  const cs = await p.evaluate(() => { const s = S.sales.find((x) => x.id === S.activeSale); return { type: s.type, fin: s.billing.finance || null, plan: orderInvoice(s).plan, events: s.events.map((e) => e.text), kind: ssmKind(s) }; });
  ok('the cash order carries no finance company and is still a cash order everywhere', cs.type === 'Cash purchase' && cs.fin === null && cs.plan === 'Cash purchase' && cs.kind === 'cash' && !cs.events.some((t) => /Financ/.test(t)), cs);
  await p.evaluate(() => { const s = S.sales.find((x) => x.id === S.activeSale); s.status = 'Submitted · Awaiting review'; ofOpen(s.id); });
  const co = await p.evaluate(() => ({ lede: document.querySelector('.pagehead .lede').textContent, pill: [...document.querySelectorAll('#app .panel')].find((x) => x.querySelector('h2')?.textContent === 'Money').querySelector('.pill').textContent, row: !!document.getElementById('so2-fin-co-row'), text: document.getElementById('app').innerText }));
  ok('the cash order’s Office page keeps its cash words', / · Cash purchase$/.test(co.lede) && co.pill === 'Cash purchase' && !co.row && /Cash sales are paid in full before delivery\./.test(co.text), [co.lede, co.pill]);
  await start();
  await p.selectOption('#saleBilling [name=type]', 'Rent-to-own');
  await p.fill('#saleBilling [name=deposit]', '300');
  await p.evaluate(() => continueBilling(document.getElementById('saleBilling')));
  const rto = flat(await text(p, '.modal'));
  ok('a rent-to-own sale reads as before on the last look', /Rent-to-own · /.test(rto) && /First payment recorded: \$300\.00/.test(rto) && /months · /.test(rto) && !/Finance/.test(rto), rto.slice(0, 400));
  await p.evaluate(() => closeModal());
  /* with no finance company on the list, Finance is not offered */
  await p.evaluate(() => { window.__fin = PPL.fin; PPL.fin = []; });
  await start();
  ok('with no finance company on the Office’s list, the Billing step does not offer Finance', await p.evaluate(() => [...document.querySelector('#saleBilling [name=type]').options].map((o) => o.value).join('|') === 'Cash purchase|Rent-to-own' && !document.getElementById('so2-fin')));
  await p.evaluate(() => { PPL.fin = window.__fin; closeModal(); });
  /* a second finance company can be picked */
  await p.evaluate(() => { PPL.fin.push({ id: 'f9', name: 'Second Sample Lender', phone: '', fax: '', email: '', address: '' }); });
  await start('lot');
  const lotOk = await p.evaluate(() => !!document.getElementById('saleBilling'));
  if (lotOk) {
    await p.selectOption('#saleBilling [name=type]', 'Finance');
    await p.selectOption('#so2-fin-co', 'f9');
    await p.fill('#saleBilling [name=deposit]', '400');
    await p.evaluate(() => continueBilling(document.getElementById('saleBilling')));
    ok('a building off the lot can be financed too, with a second company picked by name', /Finance · Second Sample Lender/.test(flat(await text(p, '.modal'))));
  } else ok('a building off the lot can be financed too, with a second company picked by name', false, 'the Billing step did not open for a lot sale');
  await p.evaluate(() => { closeModal(); PPL.fin = PPL.fin.filter((c) => c.id !== 'f9'); });

  /* E. SS-032: more facts on each delivered row */
  await p.evaluate(() => { const s = ofSale('AA-20411'); s.status = 'Delivered'; s.deliveredAt = 'Dec 9'; go('of-pay'); });
  const f1 = await p.evaluate(() => [...document.querySelectorAll('.ssm-orow')].map((r) => ({ id: r.querySelector('.serial').textContent, more: r.querySelector('.so2-owedmore')?.innerText.replace(/\s+/g, ' ').trim() || '', rush: !!r.querySelector('.so2-owedrush'), labels: [...r.querySelectorAll('.so2-owedlabels .v2-label')].map((l) => l.textContent), owed: r.querySelector('.ssm-owes b').textContent, base: r.querySelector('.ssm-facts').innerText.replace(/\s+/g, ' ') })));
  const fr = (id) => f1.find((r) => r.id === id) || {};
  ok('every delivered row shows a serial number, the model and the size', f1.length >= 4 && f1.every((r) => /^Serial number \S/.test(r.more) && /Model \S/.test(r.more) && /Size \d+x\d+/.test(r.more)), f1.map((r) => r.more));
  ok('a real delivered order shows its own serial, model, size and labels', fr('AA-20411').more === 'Serial number SAMPLE-1240-2001 Model Basic Utility Size 12x40' && fr('AA-20411').labels.join('|') === 'Rush|Call before delivery', fr('AA-20411'));
  ok('the made-up rows show made-up serials, and one carries the Rush mark', fr('SMP-D01').more === 'Serial number SAMPLE-1016-9001 Model Utility Size 10x16' && fr('SMP-D02').rush && !fr('SMP-D01').rush && !fr('SMP-D03').rush, [fr('SMP-D01'), fr('SMP-D02').rush]);
  ok('the rows keep what they had: lot, day delivered, total, down payment, who to collect from, still owed', f1.every((r) => /Delivered /.test(r.base) && /Total \$/.test(r.base) && /Down payment \$/.test(r.base) && /Collect from /.test(r.base) && /^\$/.test(r.owed)), f1.map((r) => r.base));
  ok('the note under the list says the serials are made up', /Their serial numbers are made up, and one carries the Rush mark/.test(await text(p, '#ssm-owed')));
  await shot(p, 'delivered-rows', '#ssm-owed');

  /* F. nothing leaks, and the phone */
  const leak = await p.evaluate(() => { const bad = /\b\d{3}-\d{2}-\d{4}\b/; go('of-orders'); const a = document.getElementById('app').innerText; ofOpen('LEX-1634'); const b = document.getElementById('app').innerText; return bad.test(a) || bad.test(b); });
  ok('no Social Security number shows on the list or the order page', !leak);
  const ph = await open(true);
  await ph.evaluate(() => ofOpen('LEX-1634'));
  await settle(ph);
  const g1 = await ph.evaluate(() => { const t = document.getElementById('so2-lines').getBoundingClientRect(), c = document.getElementById('so2-contact').getBoundingClientRect(); return { wide: document.documentElement.scrollWidth, win: innerWidth, table: Math.round(t.right), contact: Math.round(c.right), tile: !!document.getElementById('so2-3d-open') }; });
  ok('phone: the order page with the price list and the buttons does not scroll sideways', g1.wide <= g1.win + 1 && g1.table <= g1.win && g1.contact <= g1.win && g1.tile, g1);
  await shot(ph, 'phone-options', '#so2-lines');
  await ph.click('#so2-3d-open');
  await ph.waitForTimeout(1200);
  const g2 = await ph.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(), c = document.querySelector('.modal canvas.p3d, .modal model-viewer'); return { right: Math.round(m.right), win: innerWidth, c: c ? Math.round(c.getBoundingClientRect().width) : 0 }; });
  ok('phone: the 3D view fits the screen', g2.right <= g2.win + 1 && g2.c > 150 && g2.c <= g2.win, g2);
  await shot(ph, 'phone-3d');
  await ph.evaluate(() => closeModal());
  await ph.evaluate(() => { go('home'); begin('custom'); reviewCustomer = { firstName: 'Sam', lastName: 'Testcase', email: 'sam@example.com', phone: '(843) 555-0100', same: true }; reviewBilling = null; openBilling(); });
  await ph.selectOption('#saleBilling [name=type]', 'Finance');
  const g3 = await ph.evaluate(() => { const f = document.getElementById('so2-fin').getBoundingClientRect(); return { right: Math.round(f.right), win: innerWidth, shown: !document.getElementById('so2-fin').hidden }; });
  ok('phone: the Finance box on the Billing step fits the screen', g3.shown && g3.right <= g3.win, g3);
  await shot(ph, 'phone-billing-finance');
  await ph.evaluate(() => { closeModal(); go('of-pay'); });
  await settle(ph);
  const g4 = await ph.evaluate(() => ({ wide: document.documentElement.scrollWidth, win: innerWidth, rows: document.querySelectorAll('.so2-owedmore').length }));
  ok('phone: the delivered rows with their extra facts do not scroll sideways', g4.wide <= g4.win + 1 && g4.rows >= 3, g4);
  await ph.evaluate(() => go('of-orders'));
  await settle(ph);
  const g5 = await ph.evaluate(() => ({ wide: document.documentElement.scrollWidth, win: innerWidth, n: document.querySelectorAll('.so2-serial').length }));
  ok('phone: the Orders list with serial number and source does not scroll sideways', g5.wide <= g5.win + 1 && g5.n >= 5, g5);

  ok('no page errors', errors.length === 0, errors.slice(0, 5));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
