// Order page extras: badge, sale date, notes tab, customer and billing, build and delivery, pictures, files, crew on the plant board.
// node 38-order-extras.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://localhost:8765/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (phone) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 1000 }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(L, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof SSO === 'object' && typeof RPT === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    return p;
  };
  const shot = async (p, name, sel) => { if (!PIC) return; await p.waitForTimeout(300); await p.evaluate(() => { document.getElementById('toast').style.visibility = 'hidden'; }); if (sel) await p.locator(sel).first().screenshot({ path: `${PIC}-${name}.png` }); else { await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: true }); } await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; }); };
  const toastText = (p) => p.evaluate(() => document.getElementById('toast').textContent);
  const text = (p, sel) => p.locator(sel).first().innerText();
  const hist = (p, id) => p.evaluate((i) => S.sales.find((s) => s.id === i).events.map((e) => e.text), id);
  const p = await open(false);

  /* A. the page keeps what it had and gets the new parts */
  await p.evaluate(() => ofOpen('AA-20411'));
  const a0 = await p.evaluate(() => ({ ids: ['sso-cond', 'sso-saledate', 'sso-tabs', 'sso-cust', 'sso-build', 'sso-pics', 'sso-files'].filter((i) => !document.getElementById(i)), h2: [...document.querySelectorAll('#app .panel h2')].map((h) => h.textContent), bar: !!document.querySelector('.ops-bar'), mail: !!document.getElementById('v2-order-mail') }));
  ok('the Office order page has the badge, sale date, tabs, Customer, Build and delivery, Pictures and Files', a0.ids.length === 0, a0.ids);
  ok('the page keeps its review list, money, building, delivery site, history and approve bar', ['Before you approve', 'Money', 'Building', 'Delivery site', 'History'].every((h) => a0.h2.includes(h)) && a0.bar && a0.mail, a0.h2);
  ok('the cards sit in a sensible order', a0.h2.indexOf('Customer') < a0.h2.indexOf('Delivery site') && a0.h2.indexOf('Delivery site') < a0.h2.indexOf('Build and delivery') && a0.h2.indexOf('Pictures') < a0.h2.indexOf('Files') && a0.h2.indexOf('Files') < a0.h2.indexOf('History'), a0.h2);
  await shot(p, 'order-page');

  /* B. New / Pre-owned badge */
  ok('a new building shows a New badge beside the other badges', (await text(p, '#sso-cond')) === 'New' && await p.evaluate(() => document.getElementById('sso-cond').parentElement.classList.contains('pillrow')));
  await p.evaluate(() => ofOpen('GRV-0020'));
  ok('the sample used building shows Pre-owned', (await text(p, '#sso-cond')) === 'Pre-owned');

  /* C. sale date */
  await p.evaluate(() => ofOpen('CNW-0934'));
  const c0 = await p.evaluate(() => { const s = S.sales.find((x) => x.id === 'CNW-0934'); return { fact: document.getElementById('sso-saledate').innerText, want: new Date(s.submittedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), sub: s.submittedAt }; });
  ok('the sale date starts as the day the order was made', c0.fact.includes(c0.want.replace(/, \d{4}$/, '')) && /Change/.test(c0.fact), c0);
  await p.click('#sso-date-change');
  ok('Change opens a box with the date', await p.locator('.modal #sso-date').count() === 1 && /counts on in the reports/.test(await text(p, '.modal')));
  await p.fill('#sso-date', '2031-01-05');
  await p.locator('.modal .actions .primary').click();
  ok('a day after today is not allowed', /cannot be after today/.test(await toastText(p)) && await p.locator('.modal').count() === 1);
  await p.fill('#sso-date', '2026-11-12');
  await p.locator('.modal .actions .primary').click();
  const c1 = await p.evaluate(() => { const s = S.sales.find((x) => x.id === 'CNW-0934'); return { saleDate: s.saleDate, sub: s.submittedAt, fact: document.getElementById('sso-saledate').innerText, last: s.events[s.events.length - 1].text, rep: v2Ym(v2Rows().find((r) => r.id === 'CNW-0934').ordered), modal: document.querySelectorAll('.modal').length }; });
  ok('saving keeps the new sale date on the order and shows it', c1.saleDate === '2026-11-12' && /Nov 12/.test(c1.fact) && c1.modal === 0 && c1.sub === c0.sub, c1);
  ok('the change is written to the History with who did it', /^Sale date changed from .* to Nov 12, 2026 by /.test(c1.last), c1.last);
  ok('the sales report counts the order on the new day', c1.rep === '2026-11', c1.rep);
  await shot(p, 'sale-date', '.of-top');

  /* D. tabs and notes */
  await p.evaluate(() => ofOpen('AA-20411'));
  const d0 = await p.evaluate(() => ({ tabs: [...document.querySelectorAll('#sso-tabs button')].map((b) => b.innerText.replace(/\s+/g, ' ')), on: document.querySelector('#sso-tabs .on').dataset.tab, grid: document.querySelector('.od-grid').hidden }));
  ok('two tabs: Overview and Notes with a count', d0.tabs.length === 2 && d0.tabs[0] === 'Overview' && d0.tabs[1] === 'Notes 2' && d0.on === 'over' && d0.grid === false, d0);
  await p.click('#sso-tabs [data-tab=notes]');
  const d1 = await p.evaluate(() => ({ gridShown: getComputedStyle(document.querySelector('.od-grid')).display, notes: document.querySelectorAll('#sso-note-list .log').length, box: !!document.getElementById('sso-note'), bar: !!document.querySelector('.ops-bar') }));
  ok('the Notes tab shows the notes and a box to add one, and hides the overview', d1.gridShown === 'none' && d1.notes === 2 && d1.box && d1.bar, d1);
  await p.locator('#sso-notes .actions .primary').click();
  ok('an empty note is not added', /Type the note first/.test(await toastText(p)) && await p.locator('#sso-note-list .log').count() === 2);
  await p.fill('#sso-note', 'Customer wants the door on the left end.');
  await p.locator('#sso-notes .actions .primary').click();
  const d2 = await p.evaluate(() => ({ first: document.querySelector('#sso-note-list .log').innerText, n: document.querySelector('#sso-tabs [data-tab=notes] .ops-n').textContent, who: adMe().name }));
  ok('a new note goes on top with who wrote it and when, and the count goes up', d2.first.includes('Customer wants the door on the left end.') && d2.first.includes(d2.who) && d2.n === '3', d2);
  await shot(p, 'notes-tab');
  await p.locator('#sso-note-list .log button', { hasText: 'Remove' }).click();
  ok('a note just added can be removed; the sample notes cannot', await p.locator('#sso-note-list .log').count() === 2 && await p.locator('#sso-note-list .log button').count() === 0);
  await p.evaluate(() => ofOpen('STB-3102'));
  ok('opening another order goes back to Overview, with its own count', await p.evaluate(() => document.querySelector('#sso-tabs .on').dataset.tab === 'over' && document.querySelector('#sso-tabs [data-tab=notes] .ops-n').textContent === '0' && !document.querySelector('.od-grid').hidden));

  /* E. customer and billing address */
  const e0 = await text(p, '#sso-cust');
  ok('the Customer card shows name, phone, email, delivery address and billing address', /Dana Whitfield/.test(e0) && /\(912\) 555-0172/.test(e0) && /dana\.whitfield@example\.com/.test(e0) && /14 Sample Oak Rd/.test(e0) && /Statesboro, GA 30458/.test(e0) && /Same as the delivery address/.test(e0), e0);
  await p.click('#sso-cust-edit');
  ok('Edit customer opens with the details filled in and a made-up-details warning', await p.inputValue('#sso-c-name') === 'Dana Whitfield' && await p.inputValue('#sso-c-city') === 'Statesboro, GA 30458' && await p.isChecked('#sso-c-same') && /made-up details only/i.test(await text(p, '.modal')));
  await p.fill('#sso-c-name', '');
  await p.locator('.modal .actions .primary').click();
  ok('a blank name is not saved', /Type the customer’s name/.test(await toastText(p)) && await p.locator('.modal').count() === 1);
  await p.fill('#sso-c-name', 'Dana Whitfield-Shaw');
  await p.fill('#sso-c-email', 'not-an-email');
  await p.locator('.modal .actions .primary').click();
  ok('a bad email is not saved', /email does not look right/.test(await toastText(p)));
  await p.fill('#sso-c-email', 'dana.shaw@example.com');
  await p.fill('#sso-c-city', 'Statesboro');
  await p.locator('.modal .actions .primary').click();
  ok('a city with no state is not saved', /Type the city like this/.test(await toastText(p)));
  await p.fill('#sso-c-street', '22 Sample Pine Ct');
  await p.fill('#sso-c-city', 'Savannah, GA 31401');
  await p.uncheck('#sso-c-same');
  ok('unticking “the same” shows the billing address boxes', await p.locator('#sso-c-bill').isVisible());
  await p.locator('.modal .actions .primary').click();
  ok('a different billing address must be typed', /Type the billing address/.test(await toastText(p)));
  await p.fill('#sso-c-bstreet', 'PO Box 12');
  await p.fill('#sso-c-bcity', 'Statesboro, GA 30458');
  await shot(p, 'edit-customer', '.modal');
  await p.locator('.modal .actions .primary').click();
  const e1 = await p.evaluate(() => { const s = S.sales.find((x) => x.id === 'STB-3102'), st = orderInvoice(s).shipTo; return { name: s.customer, h1: document.querySelector('.pagehead h1').innerText, st, i: s.customerInfo, card: document.getElementById('sso-cust').innerText, check: document.querySelector('.od-grid').innerText.includes('22 Sample Pine Ct, Savannah, GA 31401'), last: s.events[s.events.length - 1].text, row: v2Rows().find((r) => r.id === 'STB-3102').customer }; });
  ok('saving changes the name everywhere on the order and in the reports', e1.name === 'Dana Whitfield-Shaw' && /Dana Whitfield-Shaw/.test(e1.h1) && e1.row === 'Dana Whitfield-Shaw' && e1.st.name === 'Dana Whitfield-Shaw', e1);
  ok('the delivery address goes where the invoice and the review list read it', e1.st.street === '22 Sample Pine Ct' && e1.st.city === 'Savannah, GA 31401' && e1.st.email === 'dana.shaw@example.com' && e1.check, e1.st);
  ok('the billing address is kept apart from the delivery address', e1.i.same === false && e1.i.billingStreet === 'PO Box 12' && e1.i.billingCity === 'Statesboro' && e1.i.deliveryCity === 'Savannah' && /PO Box 12/.test(e1.card) && !/Same as the delivery address/.test(e1.card), e1.i);
  ok('the change is written to the History', /^Customer details changed by /.test(e1.last), e1.last);
  await shot(p, 'customer-card', '#sso-cust');
  await p.evaluate(() => ofOpen('AA-20411'));
  await p.click('#sso-cust-edit');
  await p.fill('#sso-c-phone', '(843) 555-0199');
  await p.locator('.modal .actions .primary').click();
  const e2 = await p.evaluate(() => { const s = S.sales.find((x) => x.id === 'AA-20411'); return { phone: s.invoice.shipTo.phone, street: s.invoice.shipTo.street, city: s.invoice.shipTo.city, card: document.getElementById('sso-cust').innerText }; });
  ok('on an order with a signed invoice the edit goes to the invoice’s ship-to', e2.phone === '(843) 555-0199' && e2.street === '120 Sample Creek Ln' && /Moncks Corner, SC 29461/.test(e2.city) && /555-0199/.test(e2.card), e2);

  /* F. build and delivery */
  await p.evaluate(() => ofOpen('RAV-5538'));
  const f0 = await p.evaluate(() => { const s = S.sales.find((x) => x.id === 'RAV-5538'), lot = saleLot(s), plant = lotPlant(lot); return { card: document.getElementById('sso-build').innerText, miles: Math.round(milesBetween(plant, lot)), day: document.getElementById('sso-buildday').value, want: new Date(s.office.approved.at + 14 * 864e5).toLocaleDateString('en-CA'), crew: rptCrew('RAV-5538'), sel: ['build', 'paint', 'roof'].map((k) => document.getElementById('sso-crew-' + k).value), line: [...document.querySelectorAll('#sso-timeline li')].map((li) => li.innerText) }; });
  ok('Build and delivery shows the plant, the miles to the lot, the driver and the dispatcher', /ShedCor plant, Orangeburg/.test(f0.card) && f0.card.includes('About ' + f0.miles) && /DRIVER/i.test(f0.card) && /DISPATCHER/i.test(f0.card), f0.card.slice(0, 300));
  ok('the expected build date starts two weeks after approval', f0.day === f0.want && !!f0.day, [f0.day, f0.want]);
  ok('builder, painter and roofer are picked from a list', f0.sel.join() === [f0.crew.build, f0.crew.paint, f0.crew.roof].join(), f0.sel);
  ok('a finished building’s timeline names who built, painted and roofed it', f0.line.some((x) => x === 'Built by ' + f0.crew.build) && f0.line.some((x) => x === 'Painted by ' + f0.crew.paint) && f0.line.some((x) => x === 'Roofed by ' + f0.crew.roof) && f0.line.some((x) => /Finished at the plant/.test(x)) && /^Order made at Ravenel by Noel Park/.test(f0.line[0]) && /^Sent to the plant/.test(f0.line[1]), f0.line);
  await p.selectOption('#sso-dispatcher', 'Lou Garner');
  await p.fill('#sso-buildday', '2026-12-30');
  const other = await p.evaluate(() => RPT_CREW.build.find((n) => n !== rptCrew('RAV-5538').build));
  await p.selectOption('#sso-crew-build', other);
  const f1 = await p.evaluate(() => ({ rec: SSO.rec['RAV-5538'], disp: document.getElementById('sso-dispatcher').value, day: document.getElementById('sso-buildday').value, crew: rptCrew('RAV-5538').build, line: document.getElementById('sso-timeline').innerText, plant: rptPlantRows().find((r) => r.id === 'RAV-5538').build, ev: S.sales.find((x) => x.id === 'RAV-5538').events.slice(-3).map((e) => e.text) }));
  ok('the dispatcher and the expected build date are kept and shown', f1.rec.dispatcher === 'Lou Garner' && f1.rec.buildDay === '2026-12-30' && f1.disp === 'Lou Garner' && f1.day === '2026-12-30', f1.rec);
  ok('a new builder shows on the timeline and in the Plant report', f1.crew === other && f1.line.includes('Built by ' + other) && f1.plant === other, f1);
  ok('each change is written to the History', /^Dispatcher set to Lou Garner by /.test(f1.ev[0]) && /^Expected build date set to Dec 30, 2026 by /.test(f1.ev[1]) && f1.ev[2].startsWith('Builder set to ' + other), f1.ev);
  await shot(p, 'build-and-delivery', '#sso-build');
  await p.evaluate(() => ofOpen('LEX-1634'));
  const f2 = await p.evaluate(() => ({ line: [...document.querySelectorAll('#sso-timeline li')].map((li) => li.innerText), day: document.getElementById('sso-buildday').value, hint: document.getElementById('sso-build').innerText }));
  ok('an order still in review has no crew on its timeline and no build date yet', f2.line.length === 1 && !f2.line.some((x) => /Built by|Painted by|Roofed by/.test(x)) && f2.day === '' && /show here once the plant reaches each step/.test(f2.hint), f2.line);

  /* G. pictures */
  await p.evaluate(() => ofOpen('AA-20411'));
  const g0 = await p.evaluate(() => ({ kinds: [...document.querySelectorAll('.sso-pic')].map((f) => f.dataset.kind), svgs: document.querySelectorAll('#sso-pics .sso-frame svg').length, imgs: document.querySelectorAll('#sso-pics img').length, marks: [...document.querySelectorAll('#sso-pics .sso-mark')].every((t) => /^Sample picture/.test(t.textContent)), note: document.querySelector('#sso-pics .source').innerText, files: document.querySelectorAll('#sso-pics input[type=file]').length }));
  ok('four drawn sample pictures, each marked “Sample picture”, with no real photo and no upload box', g0.kinds.join() === 'Front,Side,Inside,On the trailer' && g0.svgs === 4 && g0.imgs === 0 && g0.marks && g0.files === 0 && /no real photos/.test(g0.note), g0);
  await p.locator('#sso-pics .actions button', { hasText: 'Add a picture' }).click();
  ok('Add a picture adds another drawn sample', await p.evaluate(() => [...document.querySelectorAll('.sso-pic')].map((f) => f.dataset.kind).join() === 'Front,Side,Inside,On the trailer,Back') && /sample picture/.test(await toastText(p)));
  await p.locator('.sso-pic').nth(0).locator('[data-act=turn]').click();
  ok('Turn turns the picture a quarter turn', await p.evaluate(() => /rotate\(90deg\)/.test(document.querySelector('.sso-pic .sso-frame span').getAttribute('style')) && SSO.pics['AA-20411'][0].turn === 90));
  await p.locator('.sso-pic').nth(0).locator('button[aria-label="Move later"]').click();
  ok('the arrows put the pictures in a new order', await p.evaluate(() => [...document.querySelectorAll('.sso-pic')].map((f) => f.dataset.kind).slice(0, 2).join() === 'Side,Front' && document.querySelector('.sso-pic button[aria-label="Move earlier"]').disabled));
  await p.locator('.sso-pic').nth(4).locator('[data-act=del]').click();
  ok('Delete takes a picture away', await p.locator('.sso-pic').count() === 4 && /4 pictures/.test(await text(p, '#sso-pics .od-tag')));
  await shot(p, 'pictures', '#sso-pics');
  await p.locator('.sso-pic').nth(1).locator('.sso-frame').click();
  const g1 = await p.evaluate(() => ({ title: document.querySelector('.modal h2').innerText, w: document.querySelector('.sso-big svg').getBoundingClientRect().width, small: document.querySelector('.sso-frame svg').getBoundingClientRect().width, turned: /rotate\(90deg\)/.test(document.querySelector('.sso-big span').getAttribute('style')) }));
  ok('pressing a picture makes it bigger, still turned the way it was left', /Picture 2 of 4 · Front/.test(g1.title) && g1.w > g1.small * 1.8 && g1.turned, g1);
  await shot(p, 'picture-bigger', '.modal');
  await p.locator('.modal .actions button', { hasText: 'Later' }).click();
  ok('Later goes to the next picture', /Picture 3 of 4 · Inside/.test(await text(p, '.modal h2')));
  await p.evaluate(() => closeModal());

  /* H. files */
  const h0 = await p.evaluate(() => [...document.querySelectorAll('.sso-file')].map((f) => ({ key: f.dataset.key, text: f.innerText.replace(/\s+/g, ' '), acts: [...f.querySelectorAll('[data-act]')].map((b) => b.dataset.act) })));
  ok('the sample order lists its invoice, terms, delivery agreement, rent-to-own contract, ID photo name and build sheet', h0.map((f) => f.key).join('|') === 'Invoice.pdf|Terms and conditions.pdf|Delivery agreement.pdf|Rent-to-own contract.pdf|ID photo|Build sheet.pdf', h0.map((f) => f.key));
  ok('each file shows its version, who added it, how long ago and where it came from', h0.every((f) => /Version 1/.test(f.text) && /Added by (Dealer · Moncks Corner lot|System)/.test(f.text) && /ago/.test(f.text)) && /First order file/.test(h0[0].text) && /Made when the floor plan was confirmed/.test(h0[5].text), h0.map((f) => f.text));
  ok('the ID photo line is a file name only and cannot be opened', /ID photo · sample-license\.jpg/.test(h0[4].text) && /file name only/i.test(h0[4].text) && !h0[4].acts.includes('open') && h0[0].acts.includes('open'), h0[4]);
  await p.locator('.sso-file[data-key="Invoice.pdf"] [data-act=open]').click();
  await p.waitForTimeout(250);
  const h1 = await p.evaluate(() => ({ modal: document.querySelectorAll('.modal, .doc-back, .od-doc, .sheet-back').length, page: S.page, body: document.body.innerText.includes('INVOICE') || document.body.innerText.includes('Invoice') }));
  ok('Open on the invoice opens the invoice', h1.modal > 0 || h1.page !== 'of-order', h1);
  await p.evaluate(() => { closeModal(); if (S.page !== 'of-order') ofOpen('AA-20411'); document.querySelectorAll('.doc-back,.sheet-back').forEach((x) => x.remove()); });
  await p.evaluate(() => ofOpen('AA-20411'));
  await p.locator('.sso-file[data-key="Invoice.pdf"] [data-act=name]').click();
  await p.fill('#sso-f-name', 'Signed invoice.pdf');
  await p.locator('.modal .actions .primary').click();
  ok('Rename gives the file a new name', /Signed invoice\.pdf/.test(await text(p, '.sso-file[data-key="Invoice.pdf"]')) && /renamed/.test(await toastText(p)));
  await p.locator('.sso-file[data-key="Invoice.pdf"] [data-act=ver]').click();
  const h2 = await p.evaluate(() => ({ text: document.querySelector('.sso-file[data-key="Invoice.pdf"]').innerText.replace(/\s+/g, ' '), last: S.sales.find((x) => x.id === 'AA-20411').events.slice(-1)[0].text, who: adMe().name }));
  ok('New version makes it version 2, added by the office just now', /Version 2/.test(h2.text) && h2.text.includes('Added by Office · ' + h2.who) && /under an hour ago/.test(h2.text), h2.text);
  ok('the new version is written to the History', /^New version of “Signed invoice\.pdf” \(version 2\) added by /.test(h2.last), h2.last);
  await p.locator('#sso-files .actions button', { hasText: 'Add a file' }).click();
  ok('Add a file warns never to add a real ID', /Never add a real ID or license photo/.test(await text(p, '.modal')) && await p.locator('.modal input[type=file]').count() === 0);
  await p.locator('.modal .actions .primary').click();
  ok('a file needs a name', /Type a name for the file/.test(await toastText(p)));
  await p.fill('#sso-f-name', 'signed invoice.pdf');
  await p.locator('.modal .actions .primary').click();
  ok('two files cannot share a name', /already a file with that name/.test(await toastText(p)));
  await p.fill('#sso-f-name', 'Site sketch.jpg');
  await p.locator('.modal .actions .primary').click();
  const h3 = await p.evaluate(() => { const f = [...document.querySelectorAll('.sso-file')].pop(); return { text: f.innerText.replace(/\s+/g, ' '), acts: [...f.querySelectorAll('[data-act]')].map((b) => b.dataset.act), n: document.querySelectorAll('.sso-file').length, tag: document.querySelector('#sso-files .od-tag').innerText, others: [...document.querySelectorAll('.sso-file')].slice(0, -1).some((x) => x.querySelector('[data-act=drop]')) }; });
  ok('the added file is listed as added by the office, and only it can be removed', /Site sketch\.jpg/.test(h3.text) && /Added by the office/.test(h3.text) && h3.acts.includes('drop') && !h3.others && h3.n === 7 && /7 files/.test(h3.tag), h3);
  await shot(p, 'files', '#sso-files');
  await p.locator('#sso-files .actions button', { hasText: 'Download all' }).click();
  ok('Download all says plainly there are no real files in the preview', /Preview only\. There are no real files to save yet/.test(await toastText(p)) && /all 7 files/.test(await toastText(p)));
  await p.locator('.sso-file [data-act=drop]').click();
  ok('Remove takes the added file away', await p.locator('.sso-file').count() === 6);
  await p.evaluate(() => ofOpen('GRV-0020'));
  ok('an approved cash order has a work order and no rent-to-own contract', await p.evaluate(() => { const keys = [...document.querySelectorAll('.sso-file')].map((f) => f.dataset.key); return keys.includes('Work order.pdf') && !keys.includes('Rent-to-own contract.pdf') && !keys.includes('ID photo'); }));

  /* I. someone who can only look */
  const i0 = await p.evaluate(() => { const real = adAccess; adAccess = function (u, key) { return key === 'office' ? 'see' : real.apply(this, arguments); }; ofOpen('AA-20411'); const out = { edit: !!document.getElementById('sso-cust-edit'), change: !!document.getElementById('sso-date-change'), sel: document.querySelectorAll('#sso-build select, #sso-build input').length, pic: document.querySelectorAll('#sso-pics figcaption button, #sso-pics .actions button').length, file: document.querySelectorAll('#sso-files [data-act=name], #sso-files [data-act=ver]').length, cards: !!document.getElementById('sso-cust') && !!document.getElementById('sso-files'), dl: [...document.querySelectorAll('#sso-files .actions button')].map((b) => b.textContent) }; SSO.tab = 'notes'; render(); out.note = !!document.getElementById('sso-note'); out.list = document.querySelectorAll('#sso-note-list .log').length; SSO.tab = 'over'; adAccess = real; render(); return out; });
  ok('a person who can only look sees the cards but no way to change them', !i0.edit && !i0.change && i0.sel === 0 && i0.pic === 0 && i0.file === 0 && i0.cards && !i0.note && i0.list === 2 && i0.dl.join() === 'Download all', i0);

  /* J. the plant board and list */
  await p.evaluate(() => go('prod'));
  const j0 = await p.evaluate(() => { const flo = phaseNames.indexOf('Flooring'), by = new Map(prUnits().map((u) => [u.id, u])); return [...document.querySelectorAll('.pr-card')].map((c) => { const id = (c.getAttribute('onclick').match(/prOpen\('([^']+)'\)/) || [])[1], u = by.get(id); return { id, phase: u.phase, crew: c.querySelector('.sso-crew')?.innerText || '', want: u.phase >= flo, name: rptCrew(id).build }; }); });
  ok('a plant card names the builder once the building reaches Flooring, and not before', j0.length > 10 && j0.every((c) => !!c.crew === c.want && (!c.want || c.crew.startsWith('Built by ' + c.name))), j0.filter((c) => !!c.crew !== c.want));
  const j1 = j0.find((c) => c.id === 'RAV-5538');
  ok('the builder picked on the Office order shows on that building’s plant card', !!j1 && j1.crew.startsWith('Built by ' + other) && /Painted by/.test(j1.crew) && /Roofed by/.test(j1.crew), j1);
  await shot(p, 'plant-board');
  await p.evaluate(() => go('pr-list'));
  const j2 = await p.evaluate(() => ({ rows: document.querySelectorAll('#pr-rows .ops-row').length, crew: document.querySelectorAll('#pr-rows .sso-crew').length, want: prUnits().filter((u) => u.phase >= phaseNames.indexOf('Flooring')).length, rav: [...document.querySelectorAll('#pr-rows .ops-row')].find((r) => r.innerText.includes('RAV-5538'))?.querySelector('.sso-crew')?.innerText }));
  ok('the plant list shows the same names on each line', j2.rows > 10 && j2.crew === j2.want && j2.rav.startsWith('Built by ' + other), j2);
  await p.evaluate(() => { PR.q = 'RAV-5538'; document.getElementById('pr-rows').innerHTML = prRosterRows(); });
  ok('the names stay when the plant list is searched', await p.evaluate(() => document.querySelectorAll('#pr-rows .ops-row').length === 1 && !!document.querySelector('#pr-rows .sso-crew')));
  await p.evaluate(() => { PR.q = ''; });

  /* K. the rest of the Office still works */
  await p.evaluate(() => go('of-orders'));
  ok('the Office order list still opens', await p.locator('#of-orders .ops-row').count() >= 3 && await p.evaluate(() => S.page === 'of-orders'));
  await p.evaluate(() => ofOpen('FLO-2121'));
  const k0 = await p.evaluate(() => ({ left: ofLeft(S.sales.find((x) => x.id === 'FLO-2121')).length, dis: document.querySelector('.ops-bar .primary').disabled }));
  ok('the approve bar still follows the review list', k0.dis === (k0.left > 0), k0);
  ok('the Sales desk order page is untouched', await p.evaluate(() => { openSale('AA-20411'); return !document.getElementById('sso-cust') && !document.getElementById('sso-tabs') && document.getElementById('app').innerText.length > 300; }));
  ok('the RTO form still warns not to type a real license or Social Security number', await p.evaluate(() => /please do not type a real license or Social Security number or upload a real ID/.test(String(Object.values(window).filter((f) => typeof f === 'function' && /^rto/.test(f.name)).map(String).join(''))) || [...document.scripts].some((x) => /order\.js/.test(x.src))) && /please do not type a real license or Social Security number or upload a real ID/.test(await (await p.request.get(new URL('order.js', L).href)).text()));

  /* L. phone */
  const ph = await open(true);
  await ph.evaluate(() => ofOpen('AA-20411'));
  await ph.waitForTimeout(200);
  ok('phone: the order page fits the screen', await ph.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth && !!document.getElementById('sso-files')));
  await shot(ph, 'phone-order-page');
  await ph.click('#sso-cust-edit');
  ok('phone: the Edit customer box fits the screen', await ph.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); return m.left >= 0 && m.right <= innerWidth + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth; }));
  await shot(ph, 'phone-edit-customer', '.modal');
  await ph.evaluate(() => { closeModal(); SSO.tab = 'notes'; render(); });
  ok('phone: the Notes tab fits the screen', await ph.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth && !!document.getElementById('sso-note')));
  await shot(ph, 'phone-notes');
  await ph.evaluate(() => { SSO.tab = 'over'; go('prod'); });
  ok('phone: the plant board fits the screen with the names on it', await ph.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth && document.querySelectorAll('.sso-crew').length > 0));

  ok('no page errors', errors.length === 0, errors.slice(0, 3));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
