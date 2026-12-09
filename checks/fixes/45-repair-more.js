// More for repair jobs: the map of service jobs, day made and caused by in the table, the fuller add box
// (search and fill, phone, email, model, size, address boxes with a check, what is wrong, photo names),
// "Ask for a repair" on a person's own screen, and the who-may-ask switches in Office Settings.
// node 45-repair-more.js <url> [pic]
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
    await p.goto(L, { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction(() => typeof SRQ === 'object' && typeof SRP === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    return p;
  };
  const shot = async (p, name, full = true) => { if (!PIC) return; await p.waitForTimeout(250); await p.evaluate((top) => { document.getElementById('toast').style.visibility = 'hidden'; if (top) scrollTo(0, 0); }, full); await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: full }); await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; }); };
  const toastText = (p) => p.evaluate(() => document.getElementById('toast').textContent);
  const tiles = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#srp-tiles [data-tile]')].map((t) => [t.dataset.tile, Number(t.querySelector('strong').textContent)])));
  const val = (p, ids) => p.evaluate((ids) => Object.fromEntries(ids.map((id) => [id.replace('srp-a-', ''), document.getElementById(id)?.value])), ids);
  const FIELDS = ['srp-a-serial', 'srp-a-cust', 'srp-a-phone', 'srp-a-email', 'srp-a-model', 'srp-a-size', 'srp-a-street', 'srp-a-apt', 'srp-a-city', 'srp-a-state', 'srp-a-zip', 'srp-a-lot'];
  const save = (p) => p.locator('.modal .actions .primary').click();
  const p = await open(false);

  /* A. The map */
  await p.evaluate(() => { LGX.jobTab = 'review'; SRP.tile = null; go('lg-service'); });
  const a0 = await p.evaluate(() => ({ jobs: LGX.jobs.length, bar: [...document.querySelectorAll('#srp-tiles .srp-bar button')].map((b) => b.textContent.trim()), map: !!document.getElementById('srq-map'), rows: document.querySelectorAll('.lgx-job').length }));
  const t0 = await tiles(p);
  ok('Service jobs has a “Show the map” button beside “Add a repair or cleanout”', a0.bar.join('|') === 'Add a repair or cleanout|Show the map' && !a0.map, a0);
  await p.click('#srq-mapbtn');
  const a1 = await p.evaluate(() => ({ map: !!document.querySelector('#srq-map svg.srq-map'), btn: document.getElementById('srq-mapbtn').textContent.trim(), count: document.getElementById('srq-mapcount').textContent, dots: [...document.querySelectorAll('#srq-map .srq-dot')].map((d) => [d.dataset.lot, Number(d.querySelector('text.n').textContent), d.getAttribute('aria-label')]), faint: document.querySelectorAll('#srq-map .srq-faint').length, lots: LOTS.length, listed: LGX.jobs.filter(SRP_TABS.review).length, key: /api[_-]?key|maps\.googleapis|mapbox|tile\.openstreetmap/i.test(document.getElementById('srq-map').innerHTML) }));
  ok('the map opens: the three states, a numbered dot for each lot with jobs', a1.map && a1.btn === 'Hide the map' && a1.dots.length >= 2 && a1.dots.every((d) => d[1] >= 1 && /job/.test(d[2])) && a1.faint + a1.dots.length === a1.lots, a1);
  ok('every job in the list is counted once on the map', a1.dots.reduce((t, d) => t + d[1], 0) === a1.listed && a1.count === `${a1.listed} of ${a1.listed} jobs on the map`, a1);
  ok('the map is drawn by the app itself: no outside map service and no key', !a1.key);
  await shot(p, 'service-map');
  const lot1 = a1.dots[0][0];
  await p.locator(`#srq-map .srq-dot[data-lot="${lot1}"]`).click();
  const a2 = await p.evaluate((lot) => ({ pill: document.getElementById('srq-nearpill')?.textContent, on: document.querySelector('#srq-map .srq-dot.on')?.dataset.lot, rows: [...document.querySelectorAll('.lgx-job')].map((r) => r.querySelector('.lg-code').textContent.trim()), want: LGX.jobs.filter(SRP_TABS.review).filter((j) => srq2Lot(j)?.id === lot).map((j) => j.id), all: LGX.jobs.length }), lot1);
  ok('pressing a dot shows only the jobs near that lot', /Showing only jobs near/.test(a2.pill || '') && a2.on === lot1 && a2.rows.length === a2.want.length && a2.rows.every((id) => a2.want.includes(id)) && a2.rows.length < a0.rows, a2);
  ok('the counts on the tiles do not change, and no job is lost', JSON.stringify(await tiles(p)) === JSON.stringify(t0) && a2.all === a0.jobs, [t0, await tiles(p)]);
  await shot(p, 'map-near');
  await p.evaluate(() => { TBL.view['lg-service'] = 'table'; render(); });
  await p.waitForTimeout(300);
  const a3 = await p.evaluate(() => ({ heads: [...document.querySelectorAll('#tbl-gen thead th')].map((t) => t.textContent.replace(/[▲▼↕]/g, '').trim()), rows: [...document.querySelectorAll('#tbl-gen tbody tr')].map((r) => [...r.cells].map((c) => c.textContent.trim())) }));
  ok('the table follows the map: it lists the same jobs', a3.rows.length === a2.want.length && a3.rows.every((r) => a2.want.includes(r[0])), a3);
  await p.locator('#srq-map button', { hasText: 'Show every place' }).click();
  const a4 = await p.evaluate(() => ({ pill: !!document.getElementById('srq-nearpill'), rows: document.querySelectorAll('#tbl-gen tbody tr').length }));
  ok('“Show every place” brings the whole list back', !a4.pill && a4.rows === a1.listed, a4);

  /* B. Day made and caused by */
  const b1 = await p.evaluate(() => { const heads = [...document.querySelectorAll('#tbl-gen thead th')].map((t) => t.textContent.replace(/[▲▼↕]/g, '').trim()), at = (h) => heads.findIndex((x) => x.toLowerCase() === h.toLowerCase()); const row = [...document.querySelectorAll('#tbl-gen tbody tr')].find((r) => r.cells[0].textContent.trim() === 'SV-103'); const j = lgxJob('SV-103'); return { heads, made: row?.cells[at('Day made')]?.textContent.trim(), cause: row?.cells[at('Caused by')]?.textContent.trim(), serial: row?.cells[at('Serial number')]?.textContent.trim(), want: [tblDay(j.at), new Date(j.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })], jc: SRP_CAUSE[j.cause], js: j.serial }; });
  ok('the table has “Day made”, “Caused by” and “Serial number” columns', ['day made', 'caused by', 'serial number'].every((h) => b1.heads.map((x) => x.toLowerCase()).includes(h)), b1.heads);
  ok('and they are filled in for a job', b1.want.includes(b1.made) && b1.cause === b1.jc && b1.cause === 'Builder' && b1.serial === b1.js, b1);
  await shot(p, 'table-columns');
  await p.evaluate(() => { TBL.view['lg-service'] = 'cards'; render(); });
  await p.waitForTimeout(300);
  const b2 = await p.evaluate(() => [...document.querySelectorAll('.lgx-job')].map((r) => r.querySelector('.srq-more')?.textContent || ''));
  ok('each job in the list says the day it was made', b2.length > 0 && b2.every((t) => /^Made [A-Z][a-z]{2} \d{1,2}/.test(t)), b2);
  await p.click('#srq-mapbtn');
  ok('“Hide the map” puts the map away', await p.evaluate(() => !document.getElementById('srq-map') && document.getElementById('srq-mapbtn').textContent.trim() === 'Show the map' && SRQ.near === null));

  /* C. The add box: find a building and fill the box in */
  await p.locator('#srp-tiles button', { hasText: 'Add a repair or cleanout' }).click();
  const c0 = await p.evaluate(() => ({ title: document.querySelector('.modal h2')?.textContent, heads: [...document.querySelectorAll('.modal .srq-sec h3')].map((h) => h.textContent), ids: ['srq-find', 'srp-a-work', 'srp-a-title', 'srp-a-problem', 'srp-a-photos', 'srp-a-cust', 'srp-a-phone', 'srp-a-email', 'srp-a-serial', 'srp-a-model', 'srp-a-size', 'srp-a-street', 'srp-a-apt', 'srp-a-city', 'srp-a-state', 'srp-a-zip', 'srp-a-lot', 'srp-a-pays', 'srp-a-cause', 'srp-a-total'].filter((id) => !document.getElementById(id)), primaries: document.querySelectorAll('.modal .actions .primary').length, states: document.getElementById('srp-a-state').options.length }));
  ok('the add box has six parts: find, the job, the customer, the building, where it is, the money', c0.heads.length === 6 && /Find the building/.test(c0.heads[0]) && /money/.test(c0.heads[5]) && !c0.ids.length && c0.primaries === 1 && c0.states === 51, c0);
  await shot(p, 'add-box', false);
  await p.fill('#srq-find', 'a');
  ok('one letter is too short to search', await p.evaluate(() => !document.querySelector('#srq-hits').children.length));
  await p.fill('#srq-find', 'zzzz');
  ok('a search that finds nothing says so in plain words', /Nothing found/.test(await p.evaluate(() => document.getElementById('srq-hits').textContent)));
  await p.fill('#srq-find', 'avery');
  const c1 = await p.evaluate(() => [...document.querySelectorAll('.srq-hit')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()));
  ok('typing a customer name finds their orders', c1.length >= 2 && c1.some((t) => /Morgan Avery · AA-20411/.test(t) && /Customer order/.test(t)), c1);
  await shot(p, 'add-found', false);
  await p.fill('#srq-find', 'AA-20411');
  await p.locator('.srq-hit').first().click();
  const c2 = await val(p, FIELDS), c2x = await p.evaluate(() => ({ line: document.getElementById('srq-linkline')?.textContent.replace(/\s+/g, ' ').trim(), say: document.getElementById('srq-addrsay').textContent, hits: document.querySelector('#srq-hits').children.length }));
  ok('picking the order fills in the serial, customer, phone, email, model and size', c2.serial === 'SAMPLE-1240-2001' && c2.cust === 'Morgan Avery' && c2.phone === '(843) 555-0142' && c2.email === 'morgan.avery@example.com' && c2.model === 'Basic Utility' && c2.size === '12x40', c2);
  ok('and the address, split into street, city, state and ZIP, with the closest lot', c2.street === '120 Sample Creek Ln' && c2.city === 'Moncks Corner' && c2.state === 'SC' && c2.zip === '29461' && c2.lot === 'moncks-corner' && /looks complete/.test(c2x.say) && /Filled in from order AA-20411/.test(c2x.line) && c2x.hits === 0, [c2, c2x]);
  await p.locator('#srq-linked button', { hasText: 'Clear' }).click();
  const c3 = await val(p, FIELDS);
  ok('“Clear” empties what was filled in', !c3.serial && !c3.cust && !c3.phone && !c3.street && !c3.zip && await p.evaluate(() => SRQ.link === null), c3);
  /* a stock building */
  await p.locator('.modal input[name="srq-for"][value="stock"]').check();
  await p.fill('#srq-find', 'sample');
  const c4 = await p.evaluate(() => ({ hits: [...document.querySelectorAll('.srq-hit')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()), custHidden: document.getElementById('srq-custbox').hidden }));
  ok('“A stock building” searches the stock and hides the customer boxes', c4.hits.length >= 1 && c4.hits.every((t) => /Stock building/.test(t)) && c4.custHidden, c4);
  await shot(p, 'stock-found', false);
  await p.locator('.srq-hit').first().click();
  const c5 = await val(p, FIELDS), c5x = await p.evaluate(() => { const u = LG.units.find((x) => x.id === document.getElementById('srp-a-serial').value), l = u && lotById(u.lotId); return { stock: u && !u.customer, street: l?.street, zip: l?.zip, lot: l?.id, size: u?.size }; });
  ok('picking a stock building fills in its serial, model, size and the lot’s address', c5x.stock && c5.size === c5x.size && c5.model.length > 2 && c5.street === c5x.street && c5.zip === c5x.zip && c5.lot === c5x.lot && !c5.cust, [c5, c5x]);
  await p.fill('#srp-a-title', 'Fix the roof edge');
  await save(p);
  const c6 = await p.evaluate(() => { const j = LGX.jobs[LGX.jobs.length - 1]; return { title: j.title, forWhat: j.forWhat, customer: j.customer, serial: j.serial, lotId: j.lotId, where: j.where, linked: j.linked, request: j.request }; });
  ok('the stock repair is saved with no customer and waits for a yes', c6.title === 'Repair: Fix the roof edge' && c6.forWhat === 'stock' && c6.customer === '' && c6.serial === c5.serial && c6.lotId === c5.lot && c6.linked?.kind === 'stock' && c6.request === 'pending' && c6.where.includes(c5.zip), c6);

  /* D. Typed by hand: the checks, then everything is kept */
  const n0 = await p.evaluate(() => LGX.jobs.length);
  await p.evaluate(() => srpAddForm());
  await p.fill('#srp-a-title', 'Replace a broken window');
  await p.fill('#srp-a-street', '44 Sample Pine Rd');
  const d1 = await p.evaluate(() => document.getElementById('srq-addrsay').textContent);
  await save(p);
  ok('half an address is not taken: the box says what is still needed', /Still needed: the city, the state, a 5-digit ZIP code/.test(d1) && /address still needs the city/.test(await toastText(p)) && await p.evaluate((n) => LGX.jobs.length === n && !!document.querySelector('.modal'), n0), [d1, await toastText(p)]);
  await p.fill('#srp-a-city', 'Conway'); await p.selectOption('#srp-a-state', 'SC'); await p.fill('#srp-a-zip', '30301');
  const d2 = await p.evaluate(() => document.getElementById('srq-addrsay').textContent);
  await save(p);
  ok('a ZIP code that does not fit the state is caught', /does not start like a South Carolina ZIP code/.test(d2) && /Check the ZIP code/.test(await toastText(p)) && await p.evaluate((n) => LGX.jobs.length === n, n0), d2);
  await p.fill('#srp-a-zip', '29526');
  ok('a whole address says it looks complete', /The address looks complete/.test(await p.evaluate(() => document.getElementById('srq-addrsay').textContent)));
  await p.fill('#srp-a-phone', '555-01');
  await save(p);
  ok('a short phone number is caught', /whole phone number/.test(await toastText(p)) && await p.evaluate((n) => LGX.jobs.length === n, n0));
  await p.fill('#srp-a-phone', '(843) 555-0177'); await p.fill('#srp-a-email', 'jamie-at-example');
  await save(p);
  ok('an email with no @ is caught', /email does not look right/.test(await toastText(p)) && await p.evaluate((n) => LGX.jobs.length === n, n0));
  await p.fill('#srp-a-email', 'jamie.sample@example.com'); await p.fill('#srp-a-size', 'big');
  await save(p);
  ok('a size that is not like 10x16 is caught', /Type the size like 10x16/.test(await toastText(p)) && await p.evaluate((n) => LGX.jobs.length === n, n0));
  await p.fill('#srp-a-size', '10 x 16'); await p.fill('#srp-a-model', 'Classic Utility'); await p.fill('#srp-a-cust', 'Jamie Sample'); await p.fill('#srp-a-apt', 'Lot 4');
  await p.fill('#srp-a-serial', 'SAMPLE-1016-9002');
  await p.fill('#srp-a-problem', 'The window on the left side cracked. Water gets in when it rains.');
  await p.setInputFiles('#srp-a-photos', [{ name: 'window-crack.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('made-up') }, { name: 'left-side.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('made-up') }]);
  await p.selectOption('#srp-a-lot', 'conway'); await p.selectOption('#srp-a-pays', 'customer'); await p.selectOption('#srp-a-cause', 'weather'); await p.fill('#srp-a-total', '140');
  const d3 = await p.evaluate(() => document.getElementById('srq-photosay').textContent);
  await shot(p, 'add-typed', false);
  await save(p);
  const d4 = await p.evaluate(() => { const j = LGX.jobs[LGX.jobs.length - 1], row = [...document.querySelectorAll('.lgx-job')].find((r) => r.textContent.includes(j.id)); return { n: LGX.jobs.length, j: { title: j.title, customer: j.customer, phone: j.phone, email: j.email, model: j.model, size: j.size, serial: j.serial, addr: j.addr, where: j.where, lotId: j.lotId, problem: j.problem, photos: j.photos, billTo: j.billTo, cause: j.cause, total: j.total, request: j.request, work: j.work, by: j.askedBy?.name, keys: Object.keys(j).join(',') }, row: row?.innerText.replace(/\s+/g, ' ') || '', tel: row?.querySelector('a[href^="tel:"]')?.getAttribute('href'), mail: row?.querySelector('a[href^="mailto:"]')?.getAttribute('href'), tab: LGX.jobTab, json: JSON.stringify(j).length }; });
  ok('the job is saved with the phone, email, model, size and the split address', d4.n === n0 + 1 && d4.j.title === 'Repair: Replace a broken window' && d4.j.customer === 'Jamie Sample' && d4.j.phone === '(843) 555-0177' && d4.j.email === 'jamie.sample@example.com' && d4.j.model === 'Classic Utility' && d4.j.size === '10x16' && d4.j.serial === 'SAMPLE-1016-9002' && d4.j.addr.street === '44 Sample Pine Rd' && d4.j.addr.apt === 'Lot 4' && d4.j.addr.city === 'Conway' && d4.j.addr.state === 'SC' && d4.j.addr.zip === '29526' && d4.j.where === '44 Sample Pine Rd, Lot 4, Conway, SC 29526' && d4.j.lotId === 'conway', d4.j);
  ok('with what is wrong, the photo names, who pays, who caused it and the total', /Water gets in/.test(d4.j.problem) && d4.j.photos.join() === 'window-crack.jpg,left-side.jpg' && /window-crack\.jpg, left-side\.jpg/.test(d3) && d4.j.billTo === 'customer' && d4.j.cause === 'weather' && d4.j.total === 140 && d4.j.work === 'repair' && d4.j.request === 'pending' && d4.tab === 'review', [d4.j, d3]);
  ok('only the photo file names are kept, never the photo', d4.json < 2000 && !/data:image|base64|blob:/.test(d4.j.keys) && d4.j.photos.every((x) => typeof x === 'string'), d4.json);
  ok('the job row shows the phone and email to press, what is wrong, and the photo names', d4.tel === 'tel:8435550177' && d4.mail === 'mailto:jamie.sample@example.com' && /What is wrong: The window on the left side cracked/.test(d4.row) && /Photos: window-crack\.jpg, left-side\.jpg/.test(d4.row) && /10x16 Classic Utility/.test(d4.row) && /Asked by Super user A/.test(d4.row), d4.row);
  await shot(p, 'job-row');
  await p.click('#srq-mapbtn');
  const d5 = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#srq-map .srq-dot')].map((d) => [d.dataset.lot, Number(d.querySelector('text.n').textContent)])));
  ok('the new job shows on the map at its closest lot', d5.conway >= 2, d5);
  await p.click('#srq-mapbtn');
  /* the old way still works: only the title, the rest left for later */
  await p.evaluate(() => srpAddForm());
  await p.selectOption('#srp-a-work', 'cleanout'); await p.fill('#srp-a-title', 'Sweep out');
  await save(p);
  const d6 = await p.evaluate(() => { const j = LGX.jobs[LGX.jobs.length - 1], home = lotById(DESK_LOT); return { title: j.title, where: j.where, want: home.town + ' lot area', addr: j.addr, total: j.total, phone: j.phone, photos: j.photos.length }; });
  ok('a job can still be added with only what needs doing', d6.title === 'Cleanout: Sweep out' && d6.where === d6.want && d6.addr === null && d6.total === null && d6.phone === '' && d6.photos === 0, d6);

  /* E. Who may ask, and "Ask for a repair" on a person's own screen */
  await p.evaluate(() => go('of-settings'));
  const e0 = await p.evaluate(() => ({ row: document.getElementById('srq-set-row')?.textContent.replace(/\s+/g, ' ').trim(), inCard: !!document.querySelector('#srp-set-link #srq-set-row') }));
  ok('Office Settings links to “Who may ask for a repair”, in the Sign-off sheets card', /Who may ask for a repair/.test(e0.row || '') && e0.inCard, e0);
  await p.click('#srq-set-row');
  const e1 = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1')?.textContent, rows: [...document.querySelectorAll('#srq-ask-card [data-ask]')].map((i) => [i.dataset.ask, i.checked, i.closest('label').textContent.replace(/\s+/g, ' ').trim()]), back: document.querySelector('.backlink')?.textContent.trim() }));
  ok('the page lists five kinds of people, all able to ask to start', e1.page === 'of-set-repair-ask' && /Who may ask for a repair/.test(e1.h1) && e1.rows.length === 5 && e1.rows.every((r) => r[1] && /Can ask\. The button is on:/.test(r[2])) && e1.rows.map((r) => r[0]).join() === 'sales_rep,dealer,driver,dispatcher,plant' && /Settings/.test(e1.back), e1);
  await shot(p, 'who-may-ask');
  const as = (id, page) => p.evaluate(([id, page]) => { AD.me = id; go(page); return { page: S.page, locked: !!document.querySelector('#app .ad-locked'), bar: document.getElementById('srq-askbar')?.textContent.replace(/\s+/g, ' ').trim() || '', add: [...document.querySelectorAll('#srp-tiles .srp-bar button')].map((b) => b.textContent.trim()) }; }, [id, page]);
  await p.evaluate(() => { adUser('u7').lots = ['moncks-corner']; }); /* a salesperson at the Sales desk's own lot */
  const e2 = await as('u7', 'orders');
  ok('a salesperson sees “Ask for a repair” on the Sales desk Orders page', e2.page === 'orders' && !e2.locked && /^Ask for a repair/.test(e2.bar), e2);
  await shot(p, 'ask-sales');
  const n1 = await p.evaluate(() => LGX.jobs.length);
  await p.click('#srq-askbtn');
  const e3 = await p.evaluate(() => ({ title: document.querySelector('.modal h2')?.textContent, heads: [...document.querySelectorAll('.modal .srq-sec h3')].map((h) => h.textContent), money: !!document.getElementById('srp-a-total') || !!document.getElementById('srp-a-pays'), btn: document.querySelector('.modal .actions .primary')?.textContent.trim(), note: document.querySelector('.modal .srq-asknote')?.textContent }));
  ok('it opens the same box without the money questions', e3.title === 'Ask for a repair' && e3.heads.length === 5 && !e3.money && e3.btn === 'Send the request' && /Logistics/.test(e3.note || ''), e3);
  await shot(p, 'ask-box', false);
  await p.fill('#srq-find', 'RAV-5538'); await p.locator('.srq-hit').first().click();
  await p.fill('#srp-a-title', 'Door will not latch'); await p.fill('#srp-a-problem', 'The customer says the double door pops open in the wind.');
  await save(p);
  const e4 = await p.evaluate(() => { const j = LGX.jobs[LGX.jobs.length - 1]; return { n: LGX.jobs.length, title: j.title, request: j.request, origin: j.origin, from: j.from, by: j.askedBy, saleId: j.saleId, customer: j.customer, total: j.total, billTo: j.billTo, page: S.page, modal: !!document.querySelector('.modal'), log: j.log[0].text, id: j.id }; });
  ok('the request is sent to Logistics and waits for a yes, with who asked', e4.n === n1 + 1 && e4.title === 'Repair: Door will not latch' && e4.request === 'pending' && e4.origin === 'sales' && e4.from === 'sales' && e4.by?.name === 'Casey Park' && e4.saleId === 'RAV-5538' && e4.customer === 'Avery Quinn' && e4.total === null && e4.billTo === '' && e4.page === 'orders' && !e4.modal && /Request sent/.test(await toastText(p)), e4);
  const e5 = await p.evaluate((id) => { AD.me = 'u1'; LGX.jobTab = 'review'; SRP.tile = null; go('lg-service'); const row = [...document.querySelectorAll('.lgx-job')].find((r) => r.textContent.includes(id)); return { row: row?.innerText.replace(/\s+/g, ' ') || '', approve: !!row && [...row.querySelectorAll('button')].some((b) => /Approve/.test(b.textContent)) }; }, e4.id);
  ok('Logistics sees it under “To review” with “Asked by Casey Park, salesperson”', /Asked by Casey Park, salesperson/.test(e5.row) && e5.approve, e5.row);
  const e6 = [await as('u6', 'orders'), await as('u12', 'lg-drive'), await as('u9', 'prod'), await as('u9', 'pr-list'), await as('u11', 'lg-service'), await as('u3', 'orders')];
  ok('a lot manager, a driver, a plant manager, a dispatcher and an owner can each ask from their own screen', /^Ask for a repair/.test(e6[0].bar) && !e6[1].locked && /^Ask for a repair/.test(e6[1].bar) && /^Ask for a repair/.test(e6[2].bar) && /^Ask for a repair/.test(e6[3].bar) && e6[4].add.includes('Add a repair or cleanout') && /^Ask for a repair/.test(e6[5].bar), e6);
  await shot(p, 'ask-driver');
  /* a driver can only look in Logistics; asking is the one thing they may do there */
  const n2 = await p.evaluate(() => LGX.jobs.length);
  await as('u12', 'lg-drive');
  await p.click('#srq-askbtn');
  const e6b = await p.evaluate(() => ({ title: document.querySelector('.modal h2')?.textContent, read: document.body.dataset.adRead }));
  await p.locator('.modal input[name="srq-for"][value="stock"]').check();
  await p.fill('#srp-a-title', 'Trim came loose on the trailer');
  await save(p);
  const e6c = await p.evaluate(() => { const j = LGX.jobs[LGX.jobs.length - 1]; return { n: LGX.jobs.length, title: j.title, from: j.from, by: j.askedBy?.name, forWhat: j.forWhat, request: j.request, modal: !!document.querySelector('.modal'), read: document.body.dataset.adRead }; });
  ok('a driver, who can only look in Logistics, can still send a repair request', e6b.title === 'Ask for a repair' && e6c.n === n2 + 1 && e6c.title === 'Repair: Trim came loose on the trailer' && e6c.from === 'driver' && e6c.by === 'Marcus Bell' && e6c.forWhat === 'stock' && e6c.request === 'pending' && !e6c.modal, [e6b, e6c]);
  const other = p.locator('#app .lg-run button:not(#srq-askbtn), #app .ops-tabs button').first();
  const e6d = await other.count() ? (await other.click(), await p.evaluate(() => ({ toast: document.getElementById('toast').textContent, read: document.body.dataset.adRead, n: LGX.jobs.length }))) : null;
  ok('and every other button on that screen is still closed to them', e6c.read === '1' && (!e6d || (/can look here but not change anything/.test(e6d.toast) && e6d.read === '1')), [e6c.read, e6d]);
  /* turn kinds off */
  await p.evaluate(() => { AD.me = 'u1'; go('of-set-repair-ask'); });
  await p.locator('#srq-ask-card [data-ask="sales_rep"]').uncheck();
  const e7 = await p.evaluate(() => ({ on: SRQ.ask.sales_rep, text: document.querySelector('#srq-ask-card [data-ask="sales_rep"]').closest('label').textContent.replace(/\s+/g, ' ').trim() }));
  const e8 = [await as('u7', 'orders'), await as('u6', 'orders')];
  ok('with Salespeople turned off, the salesperson loses the button and the lot manager keeps it', e7.on === false && /Cannot ask\. The button is hidden/.test(e7.text) && e8[0].bar === '' && /^Ask for a repair/.test(e8[1].bar) && /Saved/.test(await toastText(p)), [e7, e8]);
  ok('a person who may not ask cannot open the box another way', await p.evaluate(() => { AD.me = 'u7'; srq2Form('ask', 'sales'); const open = !!document.querySelector('.modal'); AD.me = 'u1'; return !open; }) && /turned off for your kind of account/.test(await toastText(p)));
  await p.evaluate(() => { for (const k of ['dealer', 'driver', 'dispatcher', 'plant']) SRQ.ask[k] = false; });
  const e9 = [await as('u6', 'orders'), await as('u12', 'lg-drive'), await as('u9', 'prod'), await as('u11', 'lg-service'), await as('u3', 'orders'), await as('u8', 'lg-service')];
  ok('with every kind off, only owners and office people can still ask', e9[0].bar === '' && e9[1].bar === '' && e9[2].bar === '' && !e9[3].add.includes('Add a repair or cleanout') && e9[3].add.includes('Show the map') && /^Ask for a repair/.test(e9[4].bar) && e9[5].add.includes('Add a repair or cleanout'), e9);
  await p.evaluate(() => { for (const k of Object.keys(SRQ.ask)) SRQ.ask[k] = true; adUser('u7').readOnly = true; });
  const e10 = await as('u7', 'orders');
  ok('a person set to “Read only” cannot ask', e10.bar === '', e10);
  await p.evaluate(() => { delete adUser('u7').readOnly; AD.me = 'u1'; go('lg-service'); });

  /* F. On a phone */
  const ph = await open(true);
  await ph.evaluate(() => { LGX.jobTab = 'review'; go('lg-service'); });
  await ph.click('#srq-mapbtn');
  const f1 = await ph.evaluate(() => { const m = document.getElementById('srq-map').getBoundingClientRect(), svg = document.querySelector('#srq-map svg').getBoundingClientRect(); return { wide: document.documentElement.scrollWidth, w: innerWidth, m: [Math.round(m.left), Math.round(m.right)], svg: [Math.round(svg.width), Math.round(svg.height)], dots: document.querySelectorAll('#srq-map .srq-dot').length }; });
  ok('phone: the map fits the screen', f1.wide <= f1.w + 1 && f1.m[0] >= 0 && f1.m[1] <= f1.w && f1.svg[0] > 250 && f1.dots >= 2, f1);
  await ph.locator('#srq-map').scrollIntoViewIfNeeded();
  await shot(ph, 'phone-map', false);
  await ph.locator('#srp-tiles button', { hasText: 'Add a repair or cleanout' }).click();
  await ph.fill('#srq-find', 'avery');
  const f2 = await ph.evaluate(() => { const box = document.querySelector('.modal'), r = box.getBoundingClientRect(); return { fits: r.left >= 0 && r.right <= innerWidth + 1, over: box.scrollWidth - box.clientWidth, inputs: [...box.querySelectorAll('input:not([type=radio]):not([type=file]), select, textarea')].every((i) => { const b = i.getBoundingClientRect(); return b.width === 0 || (b.left >= r.left - 1 && b.right <= r.right + 1 && b.height >= 40); }), hits: document.querySelectorAll('.srq-hit').length, wide: document.documentElement.scrollWidth, w: innerWidth }; });
  ok('phone: the add box fits, its boxes are big enough to press, and the search finds orders', f2.fits && f2.over <= 1 && f2.inputs && f2.hits >= 2 && f2.wide <= f2.w + 1, f2);
  await shot(ph, 'phone-add-box', false);
  await ph.locator('.srq-hit').first().click();
  await ph.fill('#srp-a-title', 'Tighten the door');
  await ph.locator('.modal .actions .primary').scrollIntoViewIfNeeded();
  await ph.locator('.modal .actions .primary').click();
  ok('phone: the job is added', await ph.evaluate(() => /Tighten the door/.test(LGX.jobs[LGX.jobs.length - 1].title) && !document.querySelector('.modal')));
  const f3 = await ph.evaluate(() => { AD.me = 'u12'; go('lg-drive'); const b = document.getElementById('srq-askbtn')?.getBoundingClientRect(); return { btn: b ? [Math.round(b.width), Math.round(b.height)] : null, wide: document.documentElement.scrollWidth, w: innerWidth }; });
  ok('phone: the driver’s “Ask for a repair” button is easy to press', f3.btn && f3.btn[1] >= 40 && f3.btn[0] >= 200 && f3.wide <= f3.w + 1, f3);
  await shot(ph, 'phone-ask-driver', false);
  await ph.click('#srq-askbtn');
  ok('phone: the ask box opens', await ph.evaluate(() => document.querySelector('.modal h2')?.textContent === 'Ask for a repair' && !document.getElementById('srp-a-total')));
  await shot(ph, 'phone-ask-box', false);

  ok('no page errors', errors.length === 0, errors.slice(0, 5));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
