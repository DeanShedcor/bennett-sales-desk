// Lots, plants, drivers and dispatchers: add a lot, change it, turn it off; a plant's people and crew; one list of drivers and one of dispatchers.
// node 41-places.js <url> [pic]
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
    await p.waitForFunction(() => typeof PLC === 'object' && typeof render === 'function');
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
  const facts = (p, id) => p.evaluate((i) => Object.fromEntries([...document.querySelectorAll(`#${i} .sso-facts > div`)].map((d) => [d.querySelector('small').textContent, d.querySelector('b').textContent.trim()])), id);
  const toastText = (p) => p.evaluate(() => document.querySelector('#toast')?.textContent || '');
  const csv = async (p, fn) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.evaluate(fn)]); return { name: dl && dl.suggestedFilename(), text: await p.evaluate(() => V2.csv) }; };
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  const fill = async (p, map) => { for (const [id, v] of Object.entries(map)) await p.fill('#' + id, v); };

  const p = await open(false);

  /* ---------- Settings: the way in ---------- */
  await p.evaluate(() => { go('office'); go('of-settings'); });
  const card = await p.evaluate(() => ({ title: document.querySelector('#plc-set-link h2')?.textContent, rows: [...document.querySelectorAll('#plc-set-link .sx-morerow')].map((b) => b.dataset.set), after: (() => { const ids = [...document.querySelectorAll('#app section.card')].map((c) => c.id); return ids.indexOf('plc-set-link') > ids.indexOf('ppl-set-link') && ids.indexOf('ppl-set-link') >= 0 ? 'after-people' : 'wrong-place'; })(), one: document.querySelectorAll('#plc-set-link').length }));
  ok('Settings has one “Lots, plants, drivers and dispatchers” card with three rows, after People and companies (the Leads card sits between them)', card.title === 'Lots, plants, drivers and dispatchers' && card.rows.join() === 'of-places,of-drivers,of-dispatchers' && card.after === 'after-people' && card.one === 1, card);
  await shot(p, 'settings-card', '#plc-set-link');
  await p.click('#plc-set-link [data-set="of-places"]');
  ok('the first row opens Lots and plants', await p.evaluate(() => S.page === 'of-places' && document.querySelector('.pagehead h1').textContent === 'Lots and plants.'));

  /* ---------- Lots and plants ---------- */
  const st0 = await cells(p, 'plc-strip'), lots0 = await rows(p, 'plc-lot-table'), plants0 = await rows(p, 'plc-plant-table');
  ok('the page counts 22 lots, one plant, four drivers and three dispatchers', st0.Lots === '22' && st0.Plants === '1' && st0.Drivers === '4' && st0.Dispatchers === '3', st0);
  ok('the lots table lists every lot with address, phone, plant and “On”', lots0.length === 22 && (await heads(p, 'plc-lot-table')).join('|') === 'Lot|Address|Phone|Email|Built at|Status' && lots0.every((r) => r[1] && r[2] && r[4] === 'ShedCor plant' && r[5] === 'On'), lots0[0]);
  ok('a lot’s email is not made up: it starts empty', lots0.every((r) => r[3] === '-'));
  ok('the plants table shows the plant, its county, its lots, its office people and its crew', plants0.length === 1 && plants0[0][0] === 'ShedCor plant' && plants0[0][2] === 'Orangeburg County' && plants0[0][3] === '22 lots' && plants0[0][4] === '2' && plants0[0][5] === '7', plants0);
  ok('the lots list has the table tools, and no second Export beside “Add a lot”', await p.evaluate(() => !!document.querySelector('#plc-lots .tbl-bar') && [...document.querySelectorAll('#plc-lots .ppl-cardhead button')].map((b) => b.textContent).join() === 'Add a lot'));
  await p.fill('#plc-lots .tbl-bar input[type="search"]', 'florence');
  ok('typing in “Search this list” leaves only the matching lot', (await p.evaluate(() => [...document.querySelectorAll('#plc-lot-table tbody tr')].filter((tr) => tr.offsetParent && tr.children.length > 1).length)) === 1);
  await p.fill('#plc-lots .tbl-bar input[type="search"]', '');
  await shot(p, 'lots-and-plants');

  /* Add a lot */
  await p.click('#plc-add-lot');
  ok('“Add a lot” opens a form with name, phone, email, website, address and county', await p.evaluate(() => ['town', 'phone', 'email', 'website', 'street', 'state', 'zip', 'county', 'near'].every((k) => document.getElementById('plc-l-' + k)) && document.querySelector('.modal h2').textContent === 'Add a lot'));
  await shot(p, 'add-a-lot', '.modal');
  await p.click('.modal .actions .primary');
  ok('a lot with no town is refused in plain words', /Type the town/.test(await toastText(p)) && (await p.evaluate(() => LOTS.length === 22 && !!document.querySelector('.modal'))));
  await fill(p, { 'plc-l-town': 'Florence' });
  await p.click('.modal .actions .primary');
  ok('a lot with no street is refused', /street address/.test(await toastText(p)) && (await p.evaluate(() => LOTS.length === 22)));
  await fill(p, { 'plc-l-street': '10 Sample Road' });
  await p.click('.modal .actions .primary');
  ok('a second lot with the same name is refused', /already a lot with that name/.test(await toastText(p)) && (await p.evaluate(() => LOTS.length === 22)));
  await fill(p, { 'plc-l-town': 'Sampletown', 'plc-l-phone': '843-555-0142', 'plc-l-email': 'sampletown@example.com', 'plc-l-website': 'www.example.com/sampletown', 'plc-l-zip': '29000', 'plc-l-county': 'Sample County' });
  await p.selectOption('#plc-l-state', 'SC');
  await p.selectOption('#plc-l-near', 'florence');
  await p.click('.modal .actions .primary');
  const added = await p.evaluate(() => ({ n: LOTS.length, page: S.page, h1: document.querySelector('.pagehead h1').textContent, l: lotById('sampletown'), miles: milesBetween(lotPlant(lotById('sampletown')), lotById('sampletown')), modal: !!document.querySelector('.modal') }));
  ok('the new lot is added and its page opens', added.n === 23 && added.page === 'of-lot' && added.h1 === 'Bennett Buildings of Sampletown' && !added.modal && /23 lots/.test(await toastText(p)), added);
  ok('the new lot has a spot on the map, open days and a plant', added.l && added.l.added && typeof added.l.lat === 'number' && added.l.hours.length === 7 && added.miles > 0, added.l);
  const f1 = await facts(p, 'plc-lot-card');
  ok('its page shows the phone, email, website, address, county and plant that were typed', f1.Phone === '843-555-0142' && f1.Email === 'sampletown@example.com' && f1.Website === 'www.example.com/sampletown' && /10 Sample Road, Sampletown, SC 29000/.test(f1.Address) && f1.County === 'Sample County' && /ShedCor plant/.test(f1['Built at']) && /Mon–Fri 9 AM to 6 PM/.test(f1.Open), f1);
  await shot(p, 'lot-page');
  ok('the rest of the app sees 23 lots', await p.evaluate(() => { go('office'); const a = /all 23 lots/i.test(document.querySelector('#app').innerText); go('lg-places'); const b = /23 lots/.test(document.querySelector('.pagehead h1').textContent) && [...document.querySelectorAll('.lg-lot strong')].some((x) => x.textContent === 'Sampletown'); return a && b; }));
  await p.evaluate(() => go('of-places'));
  ok('the list marks it “Added here”', (await rows(p, 'plc-lot-table')).some((r) => /^Sampletown/.test(r[0]) && /Added here/.test(r[0]) && r[3] === 'sampletown@example.com'));

  /* Change a lot */
  await p.evaluate(() => openLot('sampletown'));
  await p.click('#plc-lot-edit');
  ok('a lot added here can be renamed', await p.evaluate(() => !document.getElementById('plc-l-town').disabled && !document.getElementById('plc-l-state').disabled && !document.getElementById('plc-l-near')));
  await fill(p, { 'plc-l-town': 'Sample City', 'plc-l-phone': '843-555-0143' });
  await p.click('.modal .actions .primary');
  ok('the new name and phone show on the page', await p.evaluate(() => document.querySelector('.pagehead h1').textContent === 'Bennett Buildings of Sample City' && lotById('sampletown').phone === '843-555-0143'));
  await p.evaluate(() => openLot('florence'));
  await p.click('#plc-lot-edit');
  ok('one of the first 22 lots keeps its town and state, and says why', await p.evaluate(() => document.getElementById('plc-l-town').disabled && document.getElementById('plc-l-state').disabled && /buildings carry that name/.test(document.querySelector('.modal').innerText)));
  await fill(p, { 'plc-l-phone': '843-555-0177', 'plc-l-street': '2121 Sample Palmetto St', 'plc-l-email': 'florence@example.com', 'plc-l-county': 'Florence County' });
  await p.click('.modal .actions .primary');
  const f2 = await facts(p, 'plc-lot-card');
  ok('its phone, street, email and county can be changed', f2.Phone === '843-555-0177' && /2121 Sample Palmetto St, Florence, SC/.test(f2.Address) && f2.Email === 'florence@example.com' && f2.County === 'Florence County' && /Saved/.test(await toastText(p)), f2);
  ok('Logistics shows the changed phone and street on that lot', await p.evaluate(() => { LG.place = 'lot:florence'; go('lg-places'); const t = document.querySelector('.lg-places .stack .panel').innerText; go('of-lot'); return /843-555-0177/.test(t) && /2121 Sample Palmetto St/.test(t); }));
  ok('the lot page lists the people tied to that lot', (await rows(p, 'plc-lot-people-table')).some((r) => /^Taylor Finch/.test(r[0]) && r[1] === 'Sales rep' && r[2] === 'taylor.finch@example.com' && /555/.test(r[3])));

  /* Turn a lot off */
  await p.click('#plc-lot-off');
  ok('“Turn this lot off” asks first, and says the orders and buildings stay', await p.evaluate(() => /Turn Florence off\?/.test(document.querySelector('.modal h2').textContent) && /orders and its buildings stay/.test(document.querySelector('.modal').innerText) && !lotById('florence').off));
  await shot(p, 'turn-off', '.modal');
  await p.click('.modal .actions .primary');
  const off = await p.evaluate(() => ({ off: lotById('florence').off, pill: document.getElementById('plc-lot-state').textContent, btn: document.getElementById('plc-lot-off').textContent, n: LOTS.length }));
  ok('the lot is marked “Turned off”, stays on the list, and the button now turns it back on', off.off === true && off.pill === 'Turned off' && off.btn === 'Turn this lot back on' && off.n === 23, off);
  await p.evaluate(() => go('of-places'));
  ok('the list and the count show one lot turned off', (await rows(p, 'plc-lot-table')).filter((r) => r[5] === 'Turned off').length === 1 && /1 turned off/.test(await p.evaluate(() => document.querySelector('#plc-strip .ssm-cell span').textContent)));
  ok('Logistics shows “Turned off” on that lot’s card', await p.evaluate(() => { LG.place = 'lot:florence'; go('lg-places'); const a = !!document.querySelector('.lg-places .stack .panel .plc-off'); LG.place = 'lot:conway'; render(); const b = !document.querySelector('.lg-places .stack .panel .plc-off'); return a && b; }));
  await p.evaluate(() => openLot('florence'));
  await p.click('#plc-lot-off');
  ok('one press turns it back on', await p.evaluate(() => !lotById('florence').off && document.getElementById('plc-lot-state').textContent === 'On' && !document.querySelector('.modal')));
  await p.evaluate(() => openLot(DESK_LOT));
  await p.click('#plc-lot-off');
  ok('the Sales desk’s own lot cannot be turned off, and says why', /Sales desk in this preview sells from this lot/.test(await toastText(p)) && (await p.evaluate(() => !lotById(DESK_LOT).off && !document.querySelector('.modal'))));

  /* ---------- A plant ---------- */
  await p.evaluate(() => go('of-places'));
  await p.click('#plc-plant-table [data-plant="orangeburg"]');
  const pl = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1').textContent, crew: Object.fromEntries([...document.querySelectorAll('.plc-crewcol')].map((c) => [c.dataset.job, [...c.querySelectorAll('li span')].map((x) => x.textContent)])), want: RPT_CREW }));
  const pf = await facts(p, 'plc-plant-card');
  ok('a plant has its own page with address, county and the lots it builds for', pl.page === 'of-plant' && pl.h1 === 'ShedCor plant' && /3145 Magnolia St, Orangeburg, SC 29115/.test(pf.Address) && pf.County === 'Orangeburg County' && pf['Builds for'] === '23 lots', pf);
  const office = await rows(p, 'plc-plant-people-table');
  ok('it lists the plant’s office people with job, email and phone', office.length === 2 && office.some((r) => r[0] === 'Pat Nolan' && r[1] === 'Plant manager' && r[2] === 'pat.nolan@example.com' && /\(843\) 555-01\d\d/.test(r[3])) && office.some((r) => r[0] === 'Quinn Avery'), office);
  ok('it lists the crew: builders, painters and roofers', JSON.stringify(pl.crew) === JSON.stringify(pl.want) && pl.crew.build.length === 3 && pl.crew.paint.length === 2 && pl.crew.roof.length === 2, pl.crew);
  await shot(p, 'plant-page');
  await p.click('.plc-crewcol[data-job="build"] .plc-add button');
  ok('a crew name cannot be empty', /Type the builder’s name/.test(await toastText(p)));
  await p.fill('#plc-crew-build', 'Dale Kemp');
  await p.click('.plc-crewcol[data-job="build"] .plc-add button');
  ok('the same name cannot be added twice', /already on the list/.test(await toastText(p)) && (await p.evaluate(() => RPT_CREW.build.length === 3)));
  await p.fill('#plc-crew-build', 'Sam Sample');
  await p.click('.plc-crewcol[data-job="build"] .plc-add button');
  ok('a new builder is added to the plant’s list', await p.evaluate(() => RPT_CREW.build.join() === 'Dale Kemp,Rosa Lind,Hank Oduya,Sam Sample' && [...document.querySelectorAll('.plc-crewcol[data-job="build"] li span')].length === 4));
  ok('the builder pick list on an order now has the new name', await p.evaluate(() => { ofOpen('RAV-5538'); const has = [...document.querySelectorAll('#sso-crew-build option')].some((o) => o.textContent === 'Sam Sample'); openPlant('orangeburg'); return has; }));
  await p.click('.plc-crewcol[data-job="paint"] li button');
  ok('the plant keeps enough painters for the sample buildings, and says so', /Add another painter first/.test(await toastText(p)) && (await p.evaluate(() => RPT_CREW.paint.length === 2)));
  await p.click('.plc-crewcol[data-job="build"] li:nth-child(4) button');
  ok('a builder can be taken off once there is one to spare', await p.evaluate(() => RPT_CREW.build.join() === 'Dale Kemp,Rosa Lind,Hank Oduya'));
  await p.click('#plc-plant-edit');
  await fill(p, { 'plc-p-name': 'ShedCor plant one', 'plc-p-county': 'Sample County' });
  await p.click('.modal .actions .primary');
  ok('“Change details” saves the plant’s name and county', await p.evaluate(() => document.querySelector('.pagehead h1').textContent === 'ShedCor plant one' && PLANTS[0].name === 'ShedCor plant one') && (await facts(p, 'plc-plant-card')).County === 'Sample County');
  await p.evaluate(() => { PLANTS[0].name = 'ShedCor plant'; PLC.plantInfo.orangeburg.county = 'Orangeburg County'; render(); });
  await p.click('#plc-plant-people .ppl-cardhead button');
  ok('“Add a person” on the plant opens Add a person with the plant picked', await p.evaluate(() => document.querySelector('.modal h2').textContent === 'Add a person' && document.getElementById('ad-l').value === 'plant:orangeburg'));
  await p.evaluate(() => closeModal());

  /* ---------- Drivers ---------- */
  await p.evaluate(() => go('of-settings'));
  await p.click('#plc-set-link [data-set="of-drivers"]');
  const d0 = await rows(p, 'plc-driver-table');
  ok('Drivers lists everyone who drives, by name', (await heads(p, 'plc-driver-table')).join('|') === 'Driver|Email|Phone|Usual trailer|Drives for|Sign-in' && d0.map((r) => r[0]).join() === 'Dee Alvarez,Marcus Bell,Nia Foster,Theo Grant', d0);
  ok('each driver has a made-up email and phone, and a trailer', d0.every((r) => /@example\.com$/.test(r[1]) && /^\(843\) 555-01\d\d$/.test(r[2]) && /^Trailer \d$/.test(r[3]) && r[4] === 'Bennett drivers'), d0);
  ok('people with a sign-in say so; a name on a trailer only says “Name only”', d0.find((r) => r[0] === 'Marcus Bell')[5] === 'Can sign in' && d0.find((r) => r[0] === 'Dee Alvarez')[5] === 'Can sign in' && d0.find((r) => r[0] === 'Theo Grant')[5] === 'Name only');
  ok('outside haulers are not listed as drivers, and the page says where they are', !d0.some((r) => /Sample Hauling|Shed Movers/.test(r[0])) && /Outside haulers .* are under Logistics, Trailers/.test(await p.evaluate(() => document.querySelector('#plc-drivers .v2-hint').textContent)));
  await shot(p, 'drivers');
  await p.click('#plc-add-driver');
  ok('“Add a driver” asks for name, email, phone and a trailer, and can send an invitation', await p.evaluate(() => ['name', 'email', 'phone', 'rig', 'invite'].every((k) => document.getElementById('plc-w-' + k)) && document.getElementById('plc-w-invite').checked && document.querySelector('.modal h2').textContent === 'Add a driver'));
  await shot(p, 'add-a-driver', '.modal');
  await p.click('.modal .actions .primary');
  ok('a driver with no name is refused', /Type the person’s name/.test(await toastText(p)) && !!(await p.$('.modal')));
  await fill(p, { 'plc-w-name': 'Marcus Bell' });
  await p.click('.modal .actions .primary');
  ok('a driver already on the list is refused', /already on the list/.test(await toastText(p)));
  await fill(p, { 'plc-w-name': 'Sam Sample', 'plc-w-email': 'sam.sample@example.com', 'plc-w-phone': '(843) 555-0190' });
  await p.selectOption('#plc-w-rig', 'rig-3');
  await p.click('.modal .actions .primary');
  const d1 = await p.evaluate(() => ({ u: AD.users.find((x) => x.name === 'Sam Sample'), rig: lgRig('rig-3').driver, modal: !!document.querySelector('.modal') }));
  const d1rows = await rows(p, 'plc-driver-table');
  ok('the new driver is invited with the Driver job and gets the trailer', d1.u && d1.u.status === 'invited' && d1.u.roles.join() === 'driver' && d1.u.email === 'sam.sample@example.com' && d1.rig === 'Sam Sample' && !d1.modal && /is invited/.test(await toastText(p)), d1);
  ok('the list shows them with the typed email and phone, as Invited', d1rows.some((r) => r[0] === 'Sam Sample' && r[1] === 'sam.sample@example.com' && r[2] === '(843) 555-0190' && r[3] === 'Trailer 3' && r[5] === 'Invited'), d1rows);
  ok('the driver who had that trailer stays on the list with no trailer', d1rows.some((r) => r[0] === 'Theo Grant' && r[3] === 'No trailer yet') && d1rows.length === 5, d1rows);
  ok('the new driver is in Users and permissions too', await p.evaluate(() => { go('of-users'); const has = /Sam Sample/.test(document.querySelector('#app').innerText); go('of-drivers'); return has; }));
  ok('Logistics > Trailers shows the new usual driver', await p.evaluate(() => { go('lg-fleet'); const has = [...document.querySelectorAll('.lg-rig')].some((c) => /Trailer 3/.test(c.innerText) && /Usual driver: Sam Sample/.test(c.innerText)); go('of-drivers'); return has; }));

  /* A driver's page */
  await p.click('#plc-driver-table [data-driver="nia foster"]');
  const dp = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1').textContent, day: !!document.getElementById('plc-driver-day'), drop: !!document.getElementById('plc-driver-drop'), pw: document.querySelectorAll('#app input[type="password"]').length, src: document.querySelector('#plc-driver-card .source').textContent }));
  const df = await facts(p, 'plc-driver-card');
  ok('a driver has a page with phone, email and trailer', dp.page === 'of-driver' && dp.h1 === 'Nia Foster' && /^\(843\) 555-01\d\d$/.test(df.Phone) && df.Email === 'nia.foster@example.com' && df['Usual trailer'] === 'Trailer 4' && df['Drives for'] === 'Bennett drivers', df);
  ok('no password is typed or shown on it', dp.pw === 0 && /name only/i.test(dp.src), dp);
  ok('it lists that driver’s loads', (await rows(p, 'plc-driver-load-table')).length >= 1 && (await heads(p, 'plc-driver-load-table')).join('|') === 'Load|Day|Trailer|Stops|Status');
  await shot(p, 'driver-page');
  await p.click('#plc-driver-day');
  ok('“Open this driver’s day” opens the driver’s day for their trailer', await p.evaluate(() => S.page === 'lg-drive' && LG.rig === 'rig-4'));
  await p.evaluate(() => openDriver('nia foster'));
  await p.click('#plc-driver-edit');
  ok('“Change” keeps the name and lets the phone, email and trailer change', await p.evaluate(() => document.getElementById('plc-w-name').disabled && !document.getElementById('plc-w-invite') && document.getElementById('plc-w-rig').value === 'rig-4'));
  await fill(p, { 'plc-w-phone': '(843) 555-0123', 'plc-w-email': 'nia.f@example.com' });
  await p.click('.modal .actions .primary');
  const df2 = await facts(p, 'plc-driver-card');
  ok('the new phone and email show on the page', df2.Phone === '(843) 555-0123' && df2.Email === 'nia.f@example.com' && df2['Usual trailer'] === 'Trailer 4', df2);
  await p.evaluate(() => go('of-drivers'));
  const dx = await csv(p, () => plcWhoExport('driver'));
  ok('Export saves the drivers with email and phone', dx.name === 'drivers.csv' && /^Driver,Email,Phone,Usual trailer,Drives for,Sign-in/.test(dx.text) && /Nia Foster,nia\.f@example\.com,\(843\) 555-0123,Trailer 4,Bennett drivers,Name only/.test(dx.text), dx.text.slice(0, 300));
  await p.evaluate(() => openDriver('theo grant'));
  await p.click('#plc-driver-drop');
  ok('a name-only driver can be taken off the list', await p.evaluate(() => S.page === 'of-drivers' && !plcPeople('driver').some((x) => x.name === 'Theo Grant')) && /Theo Grant is off the list/.test(await toastText(p)));
  await p.evaluate(() => openDriver('marcus bell'));
  ok('a driver who can sign in has no “Take off the list”; that is done in Users and permissions', await p.evaluate(() => !document.getElementById('plc-driver-drop') && /See what they can open and change/.test(document.getElementById('plc-driver-card').innerText)));
  await p.evaluate(() => openDriver('nobody here'));
  ok('a driver who is not on the list gets a plain message', await p.evaluate(() => /This driver is not on the list/.test(document.querySelector('#app').innerText)));

  /* ---------- Dispatchers ---------- */
  await p.evaluate(() => go('of-settings'));
  await p.click('#plc-set-link [data-set="of-dispatchers"]');
  const s0 = await rows(p, 'plc-dispatcher-table');
  ok('Dispatchers lists name, email and phone', (await heads(p, 'plc-dispatcher-table')).slice(0, 4).join('|') === 'Dispatcher|Email|Phone|Sign-in' && s0.length === 3 && s0.every((r) => /@example\.com$/.test(r[1]) && /^\(843\) 555-01\d\d$/.test(r[2])), s0);
  ok('the person with the Dispatcher job can sign in; the two sample names are “Name only”', /^Dee Alvarez/.test(s0[0][0]) && s0[0][3] === 'Can sign in' && s0.filter((r) => r[3] === 'Name only' && /Sample$/.test(r[0])).length === 2, s0);
  ok('the dispatcher pick list on an order is this list', await p.evaluate(() => { const names = plcPeople('dispatcher').map((x) => x.name); ofOpen('RAV-5538'); const opts = [...document.querySelectorAll('#sso-dispatcher option')].map((o) => o.textContent).filter((t) => t !== 'Not picked yet'); go('of-dispatchers'); return names.join() === 'Dee Alvarez,Lou Garner,Pat Reyes' && names.every((n) => opts.includes(n)) && opts.length === 3; }));
  await shot(p, 'dispatchers');
  await p.click('#plc-add-dispatcher');
  ok('“Add a dispatcher” has no trailer question', await p.evaluate(() => !document.getElementById('plc-w-rig') && !!document.getElementById('plc-w-invite') && document.querySelector('.modal h2').textContent === 'Add a dispatcher'));
  await fill(p, { 'plc-w-name': 'Kit Example', 'plc-w-email': 'kit.example@example.com', 'plc-w-phone': '(843) 555-0155' });
  await p.uncheck('#plc-w-invite');
  await p.click('.modal .actions .primary');
  const s1 = await rows(p, 'plc-dispatcher-table');
  ok('a dispatcher added as a name only is on the list and not in Users', s1.some((r) => r[0] === 'Kit Example' && r[1] === 'kit.example@example.com' && r[2] === '(843) 555-0155' && r[3] === 'Name only') && (await p.evaluate(() => !AD.users.some((u) => u.name === 'Kit Example'))), s1);
  ok('and can be picked on an order', await p.evaluate(() => { ofOpen('RAV-5538'); const has = [...document.querySelectorAll('#sso-dispatcher option')].some((o) => o.textContent === 'Kit Example'); go('of-dispatchers'); return has; }));
  await p.click('#plc-add-dispatcher');
  await fill(p, { 'plc-w-name': 'Jo Sample', 'plc-w-email': 'jo.sample@example.com' });
  await p.click('.modal .actions .primary');
  ok('with the invitation ticked the dispatcher is added to Users with the Dispatcher job', await p.evaluate(() => { const u = AD.users.find((x) => x.name === 'Jo Sample'); return !!u && u.status === 'invited' && u.roles.join() === 'logistics_coordinator' && SSO_DISPATCH.includes('Jo Sample'); }) && (await rows(p, 'plc-dispatcher-table')).some((r) => /^Jo Sample/.test(r[0]) && r[3] === 'Invited'));
  ok('someone who can sign in has “Change” and no “Take off”', await p.evaluate(() => !!document.querySelector('[data-edit="jo sample"]') && !document.querySelector('[data-drop="jo sample"]') && !!document.querySelector('[data-drop="kit example"]')));
  await p.click('[data-edit="lou garner"]');
  await fill(p, { 'plc-w-phone': '(843) 555-0166' });
  await p.click('.modal .actions .primary');
  ok('“Change” saves a dispatcher’s phone', (await rows(p, 'plc-dispatcher-table')).some((r) => /^Lou Garner/.test(r[0]) && r[2] === '(843) 555-0166'));
  await p.click('[data-drop="kit example"]');
  ok('“Take off” removes a name-only dispatcher from the list and from the order’s pick list', await p.evaluate(() => !plcPeople('dispatcher').some((x) => x.name === 'Kit Example') && !SSO_DISPATCH.includes('Kit Example') && SSO_DISPATCH.includes('Lou Garner')));
  ok('a dispatcher added in Users and permissions shows here too', await p.evaluate(() => { AD.users.push({ id: 'u' + ++AD.seq, name: 'Ray Sample', email: 'ray.sample@example.com', title: 'Dispatcher', kind: 'user', roles: ['logistics_coordinator'], lots: 'all', access: {}, status: 'active' }); render(); return [...document.querySelectorAll('#plc-dispatcher-table tbody tr')].some((tr) => /Ray Sample/.test(tr.textContent) && /Can sign in/.test(tr.textContent)) && SSO_DISPATCH.includes('Ray Sample'); }));
  const sx = await csv(p, () => plcWhoExport('dispatcher'));
  ok('Export saves the dispatchers', sx.name === 'dispatchers.csv' && /^Dispatcher,Email,Phone,Sign-in/.test(sx.text) && /Lou Garner,lou\.garner@example\.com,\(843\) 555-0166,Name only/.test(sx.text), sx.text.slice(0, 300));

  /* ---------- Logistics: the way from there ---------- */
  await p.evaluate(() => go('lg-places'));
  ok('Logistics > Locations has “Add a lot” and a way to the list', await p.evaluate(() => [...document.querySelectorAll('#plc-lg-lots button')].map((b) => b.textContent).join() === 'Add a lot,Lots and plants' && document.querySelectorAll('#plc-lg-lots').length === 1));
  await p.click('#plc-lg-lots button');
  ok('“Add a lot” there opens the form on the Lots and plants page', await p.evaluate(() => S.page === 'of-places' && document.querySelector('.modal h2')?.textContent === 'Add a lot'));
  await p.evaluate(() => { closeModal(); go('lg-fleet'); });
  ok('Logistics > Trailers has a way to Drivers and Dispatchers', await p.evaluate(() => [...document.querySelectorAll('#plc-lg-people button')].map((b) => b.textContent).join() === 'Drivers,Dispatchers'));
  await p.click('#plc-lg-people button');
  ok('and it opens the drivers list', await p.evaluate(() => S.page === 'of-drivers'));

  /* ---------- Who may change things ---------- */
  ok('someone who can only look gets no Add, Change or Turn off buttons', await p.evaluate(() => {
    adView('u7'); adUser('u7').access.settings = 'read'; adUser('u7').access.office = 'read';
    go('of-places'); const a = !document.getElementById('plc-add-lot') && !document.getElementById('plc-add-plant') && document.querySelectorAll('#plc-lot-table tbody tr').length === 23;
    openLot('florence'); const b = !document.getElementById('plc-lot-edit') && !document.getElementById('plc-lot-off');
    openPlant('orangeburg'); const c = !document.getElementById('plc-plant-edit') && !document.querySelector('.plc-add') && !document.querySelector('.plc-crewcol li button');
    go('of-drivers'); const d = !document.getElementById('plc-add-driver'); openDriver('marcus bell'); const e = !document.getElementById('plc-driver-edit');
    go('of-dispatchers'); const f = !document.getElementById('plc-add-dispatcher') && !document.querySelector('[data-edit]');
    adView('u1'); delete adUser('u7').access.settings; delete adUser('u7').access.office;
    return a && b && c && d && e && f;
  }));
  ok('someone who may change settings but not add people gets the form with no invitation box', await p.evaluate(() => {
    adView('u8'); adUser('u8').access.settings = 'edit';
    go('of-drivers'); plcWhoForm('driver', ''); const a = !!document.getElementById('plc-w-name') && !document.getElementById('plc-w-invite'); closeModal();
    openPlant('orangeburg'); const b = !document.querySelector('#plc-plant-people .ppl-cardhead button') && !!document.getElementById('plc-plant-edit');
    adView('u1'); delete adUser('u8').access.settings;
    return a && b;
  }));
  ok('someone with no way into the Office does not get the links in Logistics', await p.evaluate(() => { adView('u12'); go('lg-fleet'); const a = !document.getElementById('plc-lg-people'); adView('u1'); return a; }));

  /* ---------- On a phone ---------- */
  const ph = await open(true);
  const fits = {};
  for (const [name, fn] of [['settings', () => { go('office'); go('of-settings'); }], ['lots', () => go('of-places')], ['lot', () => openLot('moncks-corner')], ['plant', () => openPlant('orangeburg')], ['drivers', () => go('of-drivers')], ['driver', () => openDriver('dee alvarez')], ['dispatchers', () => go('of-dispatchers')]]) {
    await ph.evaluate(fn);
    await ph.waitForTimeout(200);
    fits[name] = !(await wide(ph));
    if (name === 'lots') await shot(ph, 'phone-lots');
    if (name === 'plant') await shot(ph, 'phone-plant');
    if (name === 'driver') await shot(ph, 'phone-driver');
  }
  ok('on a phone every new page fits the screen', Object.values(fits).every(Boolean), fits);
  ok('on a phone the crew lists sit one under the other', await ph.evaluate(() => { openPlant('orangeburg'); const c = [...document.querySelectorAll('.plc-crewcol')].map((x) => x.getBoundingClientRect()); return c.length === 3 && c[1].top > c[0].bottom - 1 && c[2].top > c[1].bottom - 1; }));
  await ph.evaluate(() => { go('of-places'); plcLotForm(''); });
  ok('on a phone the “Add a lot” form fits and can be filled in', !(await wide(ph)) && (await ph.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); return m.left >= 0 && m.right <= innerWidth + 1; })));
  await shot(ph, 'phone-add-a-lot', '.modal');
  await fill(ph, { 'plc-l-town': 'Phonetown', 'plc-l-street': '1 Sample Way' });
  await ph.click('.modal .actions .primary');
  ok('and a lot can be added from a phone', await ph.evaluate(() => LOTS.length === 23 && S.page === 'of-lot' && document.querySelector('.pagehead h1').textContent === 'Bennett Buildings of Phonetown'));
  await ph.evaluate(() => { go('of-drivers'); plcWhoForm('driver', ''); });
  ok('on a phone the “Add a driver” form fits', !(await wide(ph)));
  await ph.evaluate(() => closeModal());

  ok('no errors on any page', errors.length === 0, errors);
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
