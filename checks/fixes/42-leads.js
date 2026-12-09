// Leads and customers: every lead on one list (Office and the Sales desk), Edit on the customer page,
// and a salesperson, a source and a status you can change on a person.
// node 42-leads.js <url> [pic]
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
    await p.waitForFunction(() => typeof SSL === 'object' && typeof PPL === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    await p.waitForTimeout(300);
    return p;
  };
  const shot = async (p, name, sel) => {
    if (!PIC) return;
    await p.waitForTimeout(250);
    await p.evaluate((s) => { document.getElementById('toast').style.visibility = 'hidden'; if (s && !document.querySelector('.modal')) { const el = document.querySelector(s); scrollTo(0, el.getBoundingClientRect().top + scrollY - 150); } else scrollTo(0, 0); }, sel || '');
    await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: !sel });
    await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; });
  };
  const rows = (p, id) => p.evaluate((i) => [...document.querySelectorAll(`#${i} tbody tr`)].filter((tr) => tr.children.length > 1).map((tr) => [...tr.children].map((td) => td.textContent.trim())), id);
  const heads = (p, id) => p.evaluate((i) => [...document.querySelectorAll(`#${i} thead th`)].map((x) => x.textContent.trim()), id);
  const cells = (p, id) => p.evaluate((i) => Object.fromEntries([...document.querySelectorAll(`#${i} .ssm-cell`)].map((d) => [d.querySelector('small').textContent, d.querySelector('b').textContent])), id);
  const csv = async (p, fn) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.evaluate(fn)]); return { name: dl && dl.suggestedFilename(), text: await p.evaluate(() => V2.csv) }; };
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  const facts = (p, id) => p.evaluate((i) => Object.fromEntries([...document.querySelectorAll(`#${i} > div`)].map((d) => [d.querySelector('small').textContent, d.querySelector('b').innerText.replace(/\s+/g, ' ').trim()])), id);
  const toastText = (p) => p.evaluate(() => document.getElementById('toast')?.textContent || '');
  const HEADS = ['Day made', 'Name', 'Lead or customer', 'ZIP', 'Email', 'Phone', 'How they found us', 'Lot', 'Salesperson', 'Salesperson’s email', 'Address', 'Has a salesperson', 'Where it stands'];

  const p = await open(false);

  /* A. the leads behind the lists */
  const d = await p.evaluate(() => {
    const all = sslLeads(), reps = pplReps();
    return { n: all.length, sumAll: reps.reduce((n, x) => n + x.leadsAll, 0), now: all.filter((l) => sslIn(l.made)).length, sumNow: reps.reduce((n, x) => n + x.leadsNow, 0), last: all.filter((l) => sslIn(l.made, 1)).length, sumLast: reps.reduce((n, x) => n + x.leadsLast, 0),
      none: all.filter((l) => !l.owner).length, perRep: reps.every((x) => all.filter((l) => l.owner === x.name).length === x.leadsAll && all.filter((l) => l.owner === x.name && sslIn(l.made)).length === x.leadsNow),
      names: new Set(all.map((l) => l.key)).size, ids: new Set(all.map((l) => l.id)).size, madeUp: all.every((l) => (!l.email || /@example\.com$/.test(l.email)) && (!l.phone || /555-01\d\d$/.test(l.phone))),
      desk: leadData.every((x) => all.some((l) => l.name === x.name && l.lotId === DESK_LOT && l.i !== null)), cust: all.filter((l) => l.cust).length, custOk: all.filter((l) => l.cust).every((l) => l.kind === 'Customer' && l.status === 'bought'),
      dash: pplDashData(0).leads, zips: all.every((l) => /^\d{5}$/.test(l.zip)), future: all.some((l) => l.made > new Date()), deskN: all.filter((l) => l.lotId === DESK_LOT).length, lots: new Set(all.map((l) => l.lotId)).size };
  });
  ok('the list has every salesperson’s leads, plus three that nobody has yet', d.n === d.sumAll + 3 && d.none === 3, d);
  ok('each salesperson has as many leads here as the Salespeople list says, in all and this month', d.perRep, d);
  ok('leads made this month match the dashboard’s number, and last month’s match too', d.now === d.sumNow && d.now === d.dash && d.last === d.sumLast, d);
  ok('no two leads share a name or a number', d.names === d.n && d.ids === d.n, d);
  ok('every phone and email is made up (555-01xx, example.com)', d.madeUp);
  ok('every lead has a five-digit ZIP and none is dated in the future', d.zips && !d.future, d);
  ok('the Sales desk’s own three leads are on the list', d.desk);
  ok('a lead whose name has an order shows as a customer who bought', d.cust >= 2 && d.custOk, d);

  /* B. Sales desk: this lot's leads */
  const hl = await p.evaluate(() => ({ t: document.getElementById('ssl-home-link')?.textContent, inPanel: !!document.querySelector('#leads-panel #ssl-home-link'), rows: document.querySelectorAll('#leads-panel .ta-lead').length }));
  ok('Home’s leads box links to every lead at this lot, and still shows its own three', hl.inPanel && hl.t === `See every lead at this lot (${d.deskN})` && hl.rows === 3, hl);
  await p.click('#ssl-home-link');
  const dp = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1')?.textContent, hash: location.hash, nav: document.querySelector('.topnav [data-nav].active')?.dataset.nav, side: document.body.dataset.side, bar: !!document.querySelector('[data-tbl-bar]'), exports: [...document.querySelectorAll('#app button')].filter((b) => b.textContent.trim() === 'Export').length }));
  ok('it opens the Sales desk’s leads page with its own address, and Home stays lit', dp.page === 'leads' && /Every lead at this lot/.test(dp.h1) && dp.hash === '#sales/leads' && dp.nav === 'home', dp);
  const dr = await rows(p, 'ssl-table'), dh = await heads(p, 'ssl-table');
  ok('the columns are day made, name, lead or customer, ZIP, email, phone, source, lot, salesperson and status', dh.join('|') === HEADS.join('|'), dh);
  ok('only this lot’s leads are listed', dr.length === d.deskN && dr.every((r) => r[7] === 'Moncks Corner'), [dr.length, d.deskN]);
  ok('the list has the table tools (search, columns, rows on a page) and one Export', dp.bar && dp.exports === 1, dp);
  const dc = await cells(p, 'ssl-strip');
  ok('the tiles count this lot’s leads', Number(dc.Leads) === d.deskN && Number(dc['Made this month']) === (await p.evaluate(() => sslLeads().filter((l) => l.lotId === DESK_LOT && sslIn(l.made)).length)), dc);
  await shot(p, 'desk-leads');
  await p.selectOption('#ssl-d-st', 'new');
  const dn = await rows(p, 'ssl-table');
  ok('“Where it stands” cuts the list down', dn.length > 0 && dn.length < dr.length && dn.every((r) => r[12] === 'New'), dn.map((r) => r[12]));
  const dx = await csv(p, () => sslExport('sales'));
  ok('Export saves what is showing, with no ID or social security numbers', dx.name === 'leads-this-lot.csv' && dx.text.split('\n').length === dn.length + 1 && dx.text.split('\n')[0].includes('Day made') && !/ssn|social|license/i.test(dx.text), [dx.name, dx.text.split('\n')[0]]);
  await p.selectOption('#ssl-d-st', '');
  const p2 = await p.context().newPage();
  await p2.goto(L.replace(/#.*$/, '') + '#sales/leads', { waitUntil: 'load', timeout: 90000 });
  await p2.waitForFunction(() => typeof SSL === 'object' && typeof render === 'function');
  await p2.waitForTimeout(400);
  ok('the page’s own address opens it', await p2.evaluate(() => S.page === 'leads' && !!document.getElementById('ssl-table')));
  await p2.close();

  /* C. the lead box on the Sales desk */
  await p.click('#ssl-table button[data-lead]:has-text("Alex Morgan")');
  const bx = await p.evaluate(() => ({ title: document.querySelector('.modal h2')?.textContent, pills: [...document.querySelectorAll('#ssl-box-pills .pill')].map((x) => x.textContent), st: document.getElementById('ssl-box-st')?.value, off: document.getElementById('ssl-box-st')?.disabled, btns: [...document.querySelectorAll('.modal .actions button')].map((b) => b.textContent.trim()) }));
  const bf = await facts(p, 'ssl-box-facts');
  ok('pressing a name opens the lead with its facts', bx.title === 'Alex Morgan' && bf.Phone === '(843) 555-0142' && bf.ZIP === '29461' && bf.Lot === 'Moncks Corner' && /Casey Brooks/.test(bf.Salesperson) && bf['How they found us'] === 'Facebook' && !!bf['Day made'], [bx, bf]);
  ok('one of the desk’s own leads can start a sale from there', bx.btns.join() === 'Edit,Start a sale,Close' && bx.pills.includes('Sample'), bx);
  await shot(p, 'lead-box', '.modal');
  await p.selectOption('#ssl-box-st', 'quoted');
  const bs = await p.evaluate(() => ({ pill: document.querySelector('#ssl-box-pills .pill')?.textContent, row: [...document.querySelectorAll('#ssl-table tbody tr')].find((tr) => /Alex Morgan/.test(tr.textContent))?.lastElementChild.textContent.trim(), open: !!document.querySelector('.modal') }));
  ok('changing “Where it stands” shows at once in the box and on the list', bs.pill === 'Quote sent' && bs.row === 'Quote sent' && bs.open && /Quote sent/.test(await toastText(p)), bs);
  await p.click('.modal .actions button:has-text("Edit")');
  ok('Edit opens a form that warns to type made-up details', await p.evaluate(() => /Edit lead/.test(document.querySelector('.modal h2').textContent) && /made-up details only/.test(document.querySelector('.modal .notice').textContent) && !!document.getElementById('ssl-e-owner')));
  await p.fill('#ssl-e-name', '');
  await p.click('.modal .actions button:has-text("Save lead")');
  ok('a lead with no name is refused in plain words', /Type the person’s name/.test(await toastText(p)) && (await p.evaluate(() => /Edit lead/.test(document.querySelector('.modal h2').textContent))));
  await p.fill('#ssl-e-name', 'Alex Morgan-Test');
  await p.fill('#ssl-e-phone', '(843) 555-0199');
  await p.fill('#ssl-e-city', 'Moncks Corner');
  await p.click('.modal .actions button:has-text("Save lead")');
  ok('a city typed the wrong way is refused in plain words', /Type the city like this/.test(await toastText(p)));
  await p.fill('#ssl-e-street', '12 Sample Test Rd');
  await p.fill('#ssl-e-city', 'Summerville, SC 29483');
  await p.selectOption('#ssl-e-src', 'referral');
  await p.click('.modal .actions button:has-text("Save lead")');
  const es = await p.evaluate(() => { const l = sslLeads().find((x) => x.name === 'Alex Morgan-Test'); return { l: l && [l.phone, l.zip, l.street, l.src, l.status].join('|'), box: document.querySelector('.modal h2')?.textContent, home: leadData[0].name + '|' + leadData[0].phone + '|' + leadData[0].source, n: sslLeads().length }; });
  ok('saving shows the new name, phone, address and ZIP, and keeps where it stands', es.l === '(843) 555-0199|29483|12 Sample Test Rd|referral|quoted' && es.box === 'Alex Morgan-Test' && es.n === d.n, es);
  ok('the Sales desk’s Home list says the same thing', es.home === 'Alex Morgan-Test|(843) 555-0199|Referral', es);
  await p.evaluate(() => closeModal());
  /* a sales manager may hand a lead over; someone who can only look cannot change anything */
  const mg = await p.evaluate(() => { adView('u6'); go('leads'); const id = sslLeads().find((l) => l.lotId === DESK_LOT && l.i === null && !l.cust).id; sslOpen(id); sslForm(id); const r = { off: document.getElementById('ssl-e-owner').disabled, note: !!document.getElementById('ssl-e-noassign') }; closeModal(); adView('u1'); return r; });
  ok('a sales manager can hand a lead to another salesperson', mg.off === false && !mg.note, mg);
  const ro = await p.evaluate(() => { adView('u8'); go('leads'); const locked = !!document.querySelector('#app .ad-locked'), has = !!document.getElementById('ssl-table'); let off = null, edit = null; if (has) { sslOpen(sslLeads().find((l) => l.lotId === DESK_LOT).id); off = document.getElementById('ssl-box-st').disabled; edit = [...document.querySelectorAll('.modal .actions button')].some((b) => b.textContent.trim() === 'Edit'); closeModal(); } adView('u1'); return { locked, has, off, edit }; });
  ok('someone who can only look at the Sales desk sees the leads and cannot change them', ro.has && ro.off === true && ro.edit === false, ro);

  /* D. Office: every lead */
  await p.evaluate(() => go('of-settings'));
  const sl = await p.evaluate(() => ({ n: document.querySelectorAll('#ssl-set-link [data-set="of-leads"]').length, cards: document.querySelectorAll('#ssl-set-link').length, ppl: [...document.querySelectorAll('#ppl-set-link .sx-morerow')].length }));
  ok('Office settings has a way in to Leads, and “People and companies” keeps its four', sl.n === 1 && sl.cards === 1 && sl.ppl === 4, sl);
  await shot(p, 'settings-card', '#ssl-set-link');
  await p.click('#ssl-set-link [data-set="of-leads"]');
  const op = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1')?.textContent, hash: location.hash, back: document.querySelector('#app .backlink')?.textContent.trim(), nav: document.querySelector('.topnav [data-nav].active')?.dataset.nav, exports: [...document.querySelectorAll('#app button')].filter((b) => b.textContent.trim() === 'Export').length, bar: !!document.querySelector('[data-tbl-bar]'), showing: document.querySelector('.tbl-count')?.textContent }));
  ok('it opens Leads with its own address, Back to Settings, and Settings lit', op.page === 'of-leads' && op.h1 === 'Leads.' && op.hash === '#office/leads' && op.back === 'Settings' && op.nav === 'of-settings', op);
  const oc = await cells(p, 'ssl-strip'), oh = await heads(p, 'ssl-table');
  ok('the tiles count every lead, this month’s, the ones nobody has, and the ones who bought', Number(oc.Leads) === d.n && Number(oc['Made this month']) === d.now && Number(oc['Nobody yet']) === 3 && Number(oc['Now customers']) === d.cust, oc);
  ok('the Office list has the same columns, table tools and one Export', oh.join('|') === HEADS.join('|') && op.bar && op.exports === 1 && new RegExp(`of ${d.n}`).test(op.showing), [oh, op]);
  await shot(p, 'office-leads');
  await p.click('#ssl-tabs [data-state="none"]');
  const on = await rows(p, 'ssl-table');
  ok('“Nobody yet” shows the three leads with no salesperson', on.length === 3 && on.every((r) => r[8] === 'Nobody yet' && r[11] === 'Nobody yet'), on.map((r) => r[8]));
  await p.click('#ssl-tabs [data-state=""]');
  const lotPick = await p.evaluate(() => { const o = [...document.getElementById('ssl-f-lot').options].map((x) => [x.value, x.textContent]); return o; });
  await p.selectOption('#ssl-f-lot', 'florence');
  const fl = await rows(p, 'ssl-table');
  ok('the Lot pick lists every lot with a lead, and picking one cuts the list', lotPick.length === d.lots + 1 && fl.length > 0 && fl.every((r) => r[7] === 'Florence'), [lotPick.length, d.lots, fl.length]);
  await p.selectOption('#ssl-f-st', 'lost');
  const fs2 = await rows(p, 'ssl-table');
  ok('two picks work together, and the heading says how many of how many', fs2.every((r) => r[7] === 'Florence' && r[12] === 'Not buying') && (await p.evaluate((n) => document.querySelector('#ssl-leads h2').textContent === `${n.a} of ${n.b} leads`, { a: fs2.length, b: d.n })), fs2.length);
  await p.selectOption('#ssl-f-lot', ''); await p.selectOption('#ssl-f-st', '');
  await p.selectOption('#ssl-f-src', 'idearoom');
  const fi = await rows(p, 'ssl-table');
  ok('“How they found us” has IdeaRoom designs as a choice', fi.length > 0 && fi.every((r) => r[6] === 'IdeaRoom design'), fi.length);
  await p.selectOption('#ssl-f-src', '');
  const ox = await csv(p, () => sslExport('office'));
  ok('Export saves every lead with the same columns', ox.name === 'leads.csv' && ox.text.split('\n').length === d.n + 1 && HEADS.every((h) => ox.text.split('\n')[0].includes(h)) && !/ssn|social|license/i.test(ox.text), [ox.name, ox.text.split('\n')[0]]);
  await p.fill('#app [data-tbl="q"]', 'gentry');
  const sq = await p.evaluate(() => [...document.querySelectorAll('#ssl-table tbody tr')].filter((tr) => !tr.hidden && tr.offsetParent).map((tr) => tr.children[1].textContent.trim()));
  ok('“Search this list” finds a lead by name', sq.length > 0 && sq.every((n) => /gentry/i.test(n)), sq);
  await p.fill('#app [data-tbl="q"]', '');
  /* hand a lead nobody has to a salesperson */
  await p.click('#ssl-tabs [data-state="none"]');
  const lone = (await rows(p, 'ssl-table'))[0][1];
  await p.click('#ssl-table button[data-lead]');
  ok('an Office lead box has no “Start a sale”', await p.evaluate(() => [...document.querySelectorAll('.modal .actions button')].map((b) => b.textContent.trim()).join() === 'Edit,Close'));
  await p.click('.modal .actions button:has-text("Edit")');
  await p.selectOption('#ssl-e-owner', 'Casey Brooks');
  await p.click('.modal .actions button:has-text("Save lead")');
  const hand = await p.evaluate((n) => { const l = sslLeads().find((x) => x.name === n); return { owner: l.owner, email: l.ownerEmail, none: sslLeads().filter((x) => !x.owner).length, chip: document.querySelector('#ssl-tabs [data-state="none"] .ops-n').textContent, box: document.querySelector('#ssl-box-facts')?.innerText }; }, lone);
  ok('giving it a salesperson moves it out of “Nobody yet”', hand.owner === 'Casey Brooks' && /example\.com$/.test(hand.email) && hand.none === 2 && hand.chip === '2' && /Casey Brooks/.test(hand.box) && /now belongs to Casey Brooks/.test(await toastText(p)), hand);
  await p.evaluate(() => closeModal());
  await p.click('#ssl-tabs [data-state=""]');

  /* E. from the Salespeople pages */
  await p.evaluate(() => openPeople('of-reps', 'of-settings'));
  const rl = await p.evaluate(() => document.getElementById('ssl-reps-link')?.textContent.trim());
  ok('Salespeople links to every lead', rl === `See every lead (${d.n})`, rl);
  await p.click('#ssl-reps-link button');
  ok('and Back returns to Salespeople', await p.evaluate(() => S.page === 'of-leads' && document.querySelector('#app .backlink').textContent.trim() === 'Salespeople'));
  await p.evaluate(() => openRep('Jo Whitaker'));
  const jl = await p.evaluate(() => ({ t: document.getElementById('ssl-rep-link')?.textContent.trim(), n: sslLeads().filter((l) => l.owner === 'Jo Whitaker').length, all: pplReps().find((x) => x.name === 'Jo Whitaker').leadsAll }));
  ok('a salesperson’s page links to that person’s leads, with the same count as their “in all”', jl.t === `This person’s leads (${jl.n})` && jl.n === jl.all, jl);
  await p.click('#ssl-rep-link button');
  const jr = await rows(p, 'ssl-table');
  ok('it opens the list cut down to that person, and Back returns to them', jr.length === jl.n && jr.every((r) => r[8] === 'Jo Whitaker') && (await p.evaluate(() => document.getElementById('ssl-f-who').value === 'Jo Whitaker' && document.querySelector('#app .backlink').textContent.trim() === 'Jo Whitaker')), jr.length);
  await p.click('#app .backlink');
  ok('Back goes to the salesperson', await p.evaluate(() => S.page === 'of-rep' && PPL.rep === 'Jo Whitaker'));

  /* F. the customer page */
  await p.evaluate(() => openCust('morgan avery'));
  const cw = await p.evaluate(() => ({ h2: document.querySelector('#ppl-cust-who h2')?.textContent, edit: !!document.getElementById('ssl-cust-edit'), st: document.getElementById('ssl-cust-st')?.value, old: /open one of this person’s orders and press Edit customer/.test(document.getElementById('app').textContent), orders: document.querySelectorAll('#ppl-cust-order-table tbody tr').length }));
  const cf = await facts(p, 'ssl-cust-facts');
  ok('the customer page has “About this customer” with its own Edit button', cw.h2 === 'About this customer' && cw.edit && !cw.old && cw.orders === 2, cw);
  ok('it shows phone, email, billing address, lot, salesperson, how they found us and since when', cf.Phone === '(843) 555-0142' && /example\.com/.test(cf.Email) && /Moncks Corner, SC/.test(cf['Billing address']) && cf.Lot === 'Moncks Corner' && /Casey Brooks/.test(cf.Salesperson) && !!cf['How they found us'] && /\d{4}/.test(cf['On file since']), cf);
  ok('a customer starts out as “Bought”', cw.st === 'bought', cw);
  await shot(p, 'customer-page');
  await p.selectOption('#ssl-cust-st', 'talked');
  const cs = await p.evaluate(() => ({ st: document.getElementById('ssl-cust-st').value, lead: sslLeads().find((l) => l.key === 'morgan avery')?.status }));
  ok('the status can be changed on the page, and the same person’s lead follows', cs.st === 'talked' && cs.lead === 'talked' && /Talked to/.test(await toastText(p)), cs);
  await p.evaluate(() => { go('of-custs'); openCust('morgan avery'); });
  ok('it is still there after leaving and coming back', await p.evaluate(() => document.getElementById('ssl-cust-st').value === 'talked'));
  await p.click('#ssl-cust-edit');
  const fm = await p.evaluate(() => ({ title: document.querySelector('.modal h2').textContent, warn: /made-up details only/.test(document.querySelector('.modal .notice').textContent), name: document.getElementById('ssl-e-name').value, owner: document.getElementById('ssl-e-owner').value, opts: document.getElementById('ssl-e-owner').options.length, src: [...document.getElementById('ssl-e-src').options].map((o) => o.textContent) }));
  ok('Edit opens the customer’s details, with a salesperson pick and a “how they found us” pick', fm.title === 'Edit customer' && fm.warn && fm.name === 'Morgan Avery' && fm.owner === 'Casey Brooks' && fm.opts > 5 && fm.src.includes('Facebook') && fm.src.includes('Not recorded'), fm);
  await shot(p, 'customer-edit', '.modal');
  await p.fill('#ssl-e-email', 'not-an-email');
  await p.click('.modal .actions button:has-text("Save customer")');
  ok('an email that is not an email is refused in plain words', /does not look right/.test(await toastText(p)) && (await p.evaluate(() => !!document.querySelector('.modal'))));
  await p.fill('#ssl-e-phone', '(843) 555-0188');
  await p.fill('#ssl-e-email', 'morgan.test@example.com');
  await p.fill('#ssl-e-street', '9 Sample Billing Rd');
  await p.fill('#ssl-e-city', 'Goose Creek, SC 29445');
  await p.selectOption('#ssl-e-owner', 'Sam Lee');
  await p.selectOption('#ssl-e-src', 'drive_by');
  await p.click('.modal .actions button:has-text("Save customer")');
  const c2 = await facts(p, 'ssl-cust-facts');
  ok('saving shows the new phone, email, billing address, salesperson and source on the page', c2.Phone === '(843) 555-0188' && c2.Email === 'morgan.test@example.com' && /9 Sample Billing Rd/.test(c2['Billing address']) && /Goose Creek, SC 29445/.test(c2['Billing address']) && !/Same as/.test(c2['Billing address']) && /Sam Lee/.test(c2.Salesperson) && c2['How they found us'] === 'Drive-by' && !(await p.evaluate(() => !!document.querySelector('.modal'))), c2);
  await p.evaluate(() => ofOpen('AA-20411'));
  const oc2 = await p.evaluate(() => { const t = document.getElementById('sso-cust').innerText; return { phone: /\(843\) 555-0188/.test(t), email: /morgan\.test@example\.com/.test(t), bill: /9 Sample Billing Rd/.test(t) && /Goose Creek, SC 29445/.test(t), log: ofSale('AA-20411').office?.log?.some?.((x) => /Customer details changed/.test(x.text || x.what || JSON.stringify(x))) }; });
  ok('the person’s order now shows the same phone, email and billing address', oc2.phone && oc2.email && oc2.bill, oc2);
  await p.evaluate(() => go('of-custs'));
  const cl = (await rows(p, 'ppl-cust-table')).find((r) => r[0] === 'Morgan Avery');
  ok('and so does the Customers list', !!cl && cl[1] === '(843) 555-0188' && cl[2] === 'morgan.test@example.com', cl);
  /* a new name goes to every order, and a name someone else has is refused */
  const before = await p.evaluate(() => pplCustomers().length);
  await p.evaluate(() => { openCust('morgan avery'); sslCustForm('morgan avery'); });
  await p.fill('#ssl-e-name', 'Dana Whitfield');
  await p.click('.modal .actions button:has-text("Save customer")');
  ok('a name another person already has is refused', /Another person already has that name/.test(await toastText(p)) && (await p.evaluate(() => pplCustomers().some((c) => c.key === 'morgan avery'))));
  await p.fill('#ssl-e-name', 'Morgan Avery-Stone');
  await p.click('.modal .actions button:has-text("Save customer")');
  const rn = await p.evaluate(() => { const c = pplCustomers().find((x) => x.key === 'morgan avery-stone'); return { h1: document.querySelector('.pagehead h1').textContent, n: pplCustomers().length, orders: c?.orders.length, sale: ofSale('AA-20411').customer, old: pplCustomers().some((x) => x.key === 'morgan avery'), lead: sslLeads().find((l) => l.key === 'morgan avery-stone')?.kind, st: document.getElementById('ssl-cust-st')?.value, owner: /Sam Lee/.test(document.getElementById('ssl-cust-facts').textContent), rows: document.querySelectorAll('#ppl-cust-order-table tbody tr').length }; });
  ok('a new name goes to every one of the person’s orders, and they stay one customer', rn.h1 === 'Morgan Avery-Stone' && rn.n === before && rn.orders === 2 && rn.rows === 2 && rn.sale === 'Morgan Avery-Stone' && !rn.old, rn);
  ok('their lead, status and salesperson follow the new name', rn.lead === 'Customer' && rn.st === 'talked' && rn.owner, rn);
  /* a customer with only made-up older orders can be edited too */
  const smp = await p.evaluate(() => pplCustomers().find((c) => c.orders.every((o) => !o.live))?.key);
  await p.evaluate((k) => { openCust(k); sslCustForm(k); }, smp);
  await p.fill('#ssl-e-phone', '(803) 555-0177');
  await p.click('.modal .actions button:has-text("Save customer")');
  const sm = await facts(p, 'ssl-cust-facts');
  ok('a customer with only older sample orders keeps a typed phone too', sm.Phone === '(803) 555-0177' && (await p.evaluate((k) => pplCustomers().find((c) => c.key === k).phone === '(803) 555-0177', smp)), [smp, sm]);
  /* someone who can only look */
  const look = await p.evaluate(() => { adView('u11'); openCust(pplCustomers()[0].key); const r = { edit: !!document.getElementById('ssl-cust-edit'), off: document.getElementById('ssl-cust-st')?.disabled, locked: !!document.querySelector('#app .ad-locked') }; adView('u1'); return r; });
  ok('someone who can only look at Office gets no Edit and cannot change the status', !look.locked && !look.edit && look.off === true, look);
  const lim = await p.evaluate(() => { adView('u7'); const l = sslLeads(), lots = [...new Set(l.map((x) => x.lotId))].sort().join(); adView('u1'); return { n: l.length, lots }; });
  ok('a salesperson tied to two lots is only given those lots’ leads', lim.n > 0 && lim.n < d.n && lim.lots.split(',').every((x) => ['statesboro', 'vidalia'].includes(x)), lim);

  /* G. the one search */
  const find = (q) => p.evaluate((x) => awFind(x).map((g) => [g.title, g.rows.map((r) => r.main)]), q);
  await p.evaluate(() => go('office'));
  const f1 = await find('gentry');
  ok('the top search finds leads', f1.some(([t, r]) => t === 'Leads' && r.every((n) => /gentry/i.test(n)) && r.length > 0), f1);
  const f2 = await find('whitfield');
  ok('a lead who is already a customer is listed once, under Customers', f2.some(([t, r]) => t === 'Customers' && r.includes('Dana Whitfield')) && !f2.some(([t, r]) => t === 'Leads' && r.includes('Dana Whitfield')), f2);
  await p.click('#aw-search');
  await p.fill('#aw-q', 'gentry');
  await p.evaluate(() => [...document.querySelectorAll('#aw-results .aw-group')].find((g) => /^Leads/.test(g.querySelector('h3').textContent)).querySelector('.aw-row').click());
  ok('pressing a found lead opens Leads with that lead’s box', await p.evaluate(() => S.page === 'of-leads' && /Gentry/.test(document.querySelector('.modal h2')?.textContent || '')));
  await p.evaluate(() => closeModal());
  const f3 = await p.evaluate(() => { adView('u12'); const g = awFind('gentry').map((x) => x.title); adView('u1'); return g; });
  ok('a person who can open neither the Sales desk nor Office is not shown leads', !f3.includes('Leads'), f3);
  const ssn = await p.evaluate(() => { const s = S.sales.find((x) => x.rtoApp); if (!s) return [0]; const was = s.rtoApp.a.ssn4; s.rtoApp.a.ssn4 = '7391'; s.rtoApp.a.idPhoto = 'zq-license-7391.jpg'; const all = JSON.stringify(sslLeads().map((l) => ({ ...l, cust: l.cust && { ...l.cust } }))) + document.getElementById('app').innerHTML; s.rtoApp.a.ssn4 = was; return [/7391/.test(all) ? 1 : 0, /zq-license/.test(all) ? 1 : 0]; });
  ok('no lead, list or export carries an ID photo name or social security digits', ssn.every((x) => x === 0), ssn);

  /* H. on a phone */
  const ph = await open(true);
  await ph.evaluate(() => go('leads'));
  await ph.waitForTimeout(300);
  ok('on a phone the Sales desk leads page fits with no sideways scroll', !(await wide(ph)) && (await ph.evaluate(() => !!document.getElementById('ssl-table') && document.querySelector('.tabbar [data-nav].active')?.dataset.nav === 'home')));
  await shot(ph, 'phone-desk-leads');
  await ph.click('#ssl-table button[data-lead]');
  await ph.waitForTimeout(200);
  ok('the lead box fits the phone', !(await wide(ph)) && (await ph.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); return m.left >= 0 && m.right <= innerWidth + 1; })));
  await shot(ph, 'phone-lead-box', '.modal');
  await ph.evaluate(() => { closeModal(); openLeads('of-settings', ''); });
  await ph.waitForTimeout(300);
  ok('the Office leads page fits the phone', !(await wide(ph)) && (await ph.evaluate(() => S.page === 'of-leads')));
  await ph.evaluate(() => openCust('morgan avery'));
  await ph.waitForTimeout(300);
  ok('the customer page fits the phone, with Edit in reach', !(await wide(ph)) && (await ph.evaluate(() => { const b = document.getElementById('ssl-cust-edit').getBoundingClientRect(); return b.width >= 40 && b.height >= 36 && b.right <= innerWidth; })));
  await shot(ph, 'phone-customer');
  await ph.click('#ssl-cust-edit');
  await ph.waitForTimeout(200);
  ok('the customer form fits the phone', !(await wide(ph)) && (await ph.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); return m.left >= 0 && m.right <= innerWidth + 1; })));
  await ph.evaluate(() => closeModal());

  /* Add a lead (put in when the add-ons were combined): the list, the salesperson's count and the dashboard agree. */
  {
    const q = await open(false);
    await q.evaluate(() => { go('office'); go('of-leads'); });
    const before = await q.evaluate(() => { const who = sslRepNames()[0]; return { who, all: sslLeads().length, now: pplReps().find((x) => x.name === who).leadsNow, dash: pplDashData(0).leads, btn: !!document.querySelector('#ssl-filters button[onclick="sslAddForm()"]') }; });
    await q.evaluate(() => sslAddForm());
    await q.fill('#ssl-a-name', 'Sample Newlead');
    await q.fill('#ssl-a-email', 'sample.newlead@example.com');
    await q.selectOption('#ssl-a-owner', before.who);
    await q.evaluate(() => sslAddSave());
    await q.waitForTimeout(200);
    const after = await q.evaluate((who) => ({ all: sslLeads().length, first: document.querySelector('#ssl-table tbody tr')?.innerText || '', now: pplReps().find((x) => x.name === who).leadsNow, dash: pplDashData(0).leads, modal: !!document.querySelector('.modal') }), before.who);
    ok('“Add a lead” puts a new lead at the top of the list', before.btn && after.all === before.all + 1 && /Sample Newlead/.test(after.first) && /Not recorded/.test(after.first) && !after.modal, { before, after });
    ok('the salesperson’s leads this month and the dashboard count the new lead too', after.now === before.now + 1 && after.dash === before.dash + 1, { before, after });
    await q.evaluate(() => sslAddForm());
    await q.fill('#ssl-a-name', 'Sample Newlead');
    await q.evaluate(() => sslAddSave());
    await q.waitForTimeout(150);
    ok('the same name twice is refused in plain words', (await q.evaluate(() => sslLeads().filter((l) => l.name === 'Sample Newlead').length)) === 1 && /already on the list/.test(await q.evaluate(() => document.querySelector('#toast')?.textContent || '')));
    await q.evaluate(() => closeModal());
    await q.close();
  }

  ok('no errors on any page', errors.length === 0, errors);
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
