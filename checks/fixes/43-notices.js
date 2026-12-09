// Notices: one message to everyone (Office > Settings > Notices), and the bell's Unread / Read / Who did what tabs.
// node 43-notices.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://127.0.0.1:4173/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (phone) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 1000 }, deviceScaleFactor: 2, ...(phone ? { hasTouch: true, isMobile: true } : {}) });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(L, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof NTC === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    await p.waitForFunction(() => NTC.live === true);
    await p.waitForTimeout(300);
    return p;
  };
  const shot = async (p, name) => {
    if (!PIC) return;
    await p.waitForTimeout(250);
    await p.evaluate(() => { document.getElementById('toast').style.visibility = 'hidden'; if (!document.querySelector('.modal')) scrollTo(0, 0); });
    await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: !(await p.evaluate(() => !!document.querySelector('.modal'))) });
    await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; });
  };
  const toast = (p) => p.evaluate(() => document.querySelector('#toast')?.textContent || '');
  const w = (p, ms = 250) => p.waitForTimeout(ms);
  const counts = (p) => p.evaluate(() => Object.fromEntries(['sales', 'office', 'prod', 'qc', 'logi'].map((s) => [s, TA.notices.filter((n) => n.to === s).length])));
  const bell = (p) => p.evaluate(() => { const e = document.getElementById('ta-bell-count'); return e.hidden ? 0 : Number(e.textContent); });
  const modalRows = (p) => p.evaluate(() => [...document.querySelectorAll('.modal .ta-notice')].map((r) => ({ title: r.querySelector('strong').textContent, btns: [...r.querySelectorAll('button')].map((b) => b.textContent.trim()), from: r.querySelector('.ntc-from')?.textContent || '' })));
  const sentRows = (p) => p.evaluate(() => [...document.querySelectorAll('#ntc-sent tbody tr')].filter((tr) => tr.children.length > 1).map((tr) => [...tr.children].map((td) => td.textContent.replace(/\s+/g, ' ').trim())));
  const tabs = (p) => p.evaluate(() => [...document.querySelectorAll('.modal #ntc-tabs button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim() + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')));

  const p = await open(false);

  // ---------- 1. Where it is ----------
  await p.evaluate(() => go('of-settings')); await w(p);
  const card = await p.evaluate(() => ({ n: document.querySelectorAll('#ntc-set-link').length, rows: [...document.querySelectorAll('#ntc-set-link .sx-morerow strong')].map((x) => x.textContent), afterPeople: !!document.getElementById('ppl-set-link') && !!(document.getElementById('ppl-set-link').compareDocumentPosition(document.getElementById('ntc-set-link')) & Node.DOCUMENT_POSITION_FOLLOWING) }));
  ok('Settings has one Notices card with “Send a notice to everyone”', card.n === 1 && card.rows.join() === 'Send a notice to everyone', card);
  ok('the other Settings cards are still there (emails, promo codes and labels; people and companies)', await p.evaluate(() => !!document.getElementById('v2-set-more') && !!document.getElementById('ppl-set-link')) && card.afterPeople, card);
  await p.click('#ntc-set-link [data-set="of-notices"]'); await w(p);
  const pg = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1')?.innerText, back: document.querySelector('#app .backlink')?.innerText.trim(), section: adSection('of-notices'), nav: opsNav('of-notices'), hash: location.hash }));
  ok('it opens the Notices page, with a way back to Settings', pg.page === 'of-notices' && pg.h1 === 'Notices.' && pg.back === 'Settings' && pg.nav === 'of-settings', pg);
  ok('the page follows Office settings access', pg.section === 'settings', pg);
  const form = await p.evaluate(() => ({ ticks: [...document.querySelectorAll('#ntc-form [data-ntc-side]')].map((i) => i.dataset.ntcSide + ':' + i.checked), lots: document.querySelectorAll('#ntc-lot option').length, want: LOTS.length + 1, note: document.querySelector('#app .v2-note')?.innerText || '', ack: document.getElementById('ntc-ack').checked }));
  ok('the form ticks all five sides to start, and lists every lot', form.ticks.join() === 'sales:true,office:true,prod:true,qc:true,logi:true' && form.lots === form.want && !form.ack, form);
  ok('the page says nothing is texted or emailed', /does not text or email anyone/.test(form.note), form.note);
  let sent = await sentRows(p);
  ok('“Notices already sent” starts with two made-up notices marked Sample, with no “Take it back”', sent.length === 2 && sent.every((r) => /Sample/.test(r[1]) && r[5] === '') && sent[0][2] === 'Everyone' && sent[1][2] === 'Production, Logistics', sent);
  ok('the sample notices are not in any bell (older checks count the bells)', await p.evaluate(() => !TA.notices.some((n) => n.kind === 'ntc')));
  await shot(p, 'notices-page');

  // ---------- 2. Sending ----------
  await p.click('#ntc-form button:has-text("Send the notice")'); await w(p);
  ok('no title: it is refused in plain words', /Type a title/.test(await toast(p)), await toast(p));
  await p.fill('#ntc-title', 'Lots close early on Friday'); await p.click('#ntc-form button:has-text("Send the notice")'); await w(p);
  ok('no words: it is refused in plain words', /Type the words/.test(await toast(p)) && (await sentRows(p)).length === 2, await toast(p));
  for (const s of ['sales', 'office', 'prod', 'qc', 'logi']) await p.uncheck(`#ntc-form [data-ntc-side="${s}"]`);
  await p.fill('#ntc-body', 'x'); await p.click('#ntc-form button:has-text("Send the notice")'); await w(p);
  ok('nobody ticked: it is refused, and what was typed is kept', /Tick who gets/.test(await toast(p)) && await p.inputValue('#ntc-title') === 'Lots close early on Friday', await toast(p));
  ok('with the Sales desk unticked the lot pick is switched off', await p.isDisabled('#ntc-lot'));
  for (const s of ['sales', 'office', 'prod', 'qc', 'logi']) await p.check(`#ntc-form [data-ntc-side="${s}"]`);
  const before = await counts(p), bellBefore = await bell(p);
  await p.fill('#ntc-title', 'Lots close early on Friday');
  await p.fill('#ntc-body', 'Every lot closes at 3:00 this Friday.\nPlease tell your customers.');
  await p.click('#ntc-form button:has-text("Send the notice")'); await w(p);
  const after = await counts(p);
  ok('sent to everyone: each of the five bells gets one new notice', Object.keys(before).every((k) => after[k] === before[k] + 1), { before, after });
  ok('the toast says so, and the Office bell count goes up by one', /Notice sent to everyone\. It is in the bell now\./.test(await toast(p)) && await bell(p) === bellBefore + 1, [await toast(p), bellBefore, await bell(p)]);
  sent = await sentRows(p);
  ok('it is first in “Notices already sent”: title, words, who got it, who sent it', sent.length === 3 && /^Lots close early on Friday/.test(sent[0][1]) && /Every lot closes at 3:00/.test(sent[0][1]) && sent[0][2] === 'Everyone' && sent[0][3] === 'Super user A', sent[0]);
  ok('nobody has read it yet, and it can be taken back', sent[0][4] === 'Not read yet: Sales desk, Office, Production, Plant QC, Logistics' && sent[0][5] === 'Take it back', sent[0]);
  ok('the form is empty again', await p.inputValue('#ntc-title') === '' && await p.inputValue('#ntc-body') === '');
  const rec = await p.evaluate(() => TA.notices.filter((n) => n.kind === 'ntc').map((n) => [n.to, n.title, n.from, n.read, typeof n.go]));
  ok('each notice is an ordinary bell notice made by taNotify(), with who it is from', rec.length === 5 && rec.every((r) => r[1] === 'Lots close early on Friday' && r[2] === 'Super user A' && r[3] === false && r[4] === 'undefined'), rec);

  // ---------- 3. The bell: Unread and Read ----------
  await p.click('#ta-bell'); await w(p, 350);
  let t = await tabs(p), rows = await modalRows(p);
  const unread0 = await p.evaluate(() => taNoticesFor('office').filter((n) => !n.read).length);
  ok('the bell has three tabs, and opens on Unread', t.length === 3 && t[0] === `Unread ${unread0}*` && t[1] === 'Read 0' && t[2] === 'Who did what', t);
  ok('Unread lists every unread notice, the new one first', rows.length === unread0 && rows[0].title === 'Lots close early on Friday', rows.map((r) => r.title));
  ok('the notice says it is from the office and who sent it', rows[0].from === 'From the office · Super user A' && rows[0].btns.join() === 'Mark read,Clear', rows[0]);
  ok('the other notices keep Open, Mark read and Clear', rows.slice(1).every((r) => r.btns.join() === 'Open,Mark read,Clear'), rows.slice(1));
  const frame = await p.evaluate(() => { const m = document.querySelector('.modal'), box = m.querySelector('#ff-on-bell'), list = m.querySelector('.ta-notices'), tb = m.querySelector('#ntc-tabs'); return { boxes: m.querySelectorAll('#ff-on-bell').length, boxFirst: !!(box.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING), tabsBeforeList: !!(tb.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING), title: m.querySelector('h2').innerText, acts: [...m.querySelectorAll('.actions button')].map((b) => b.textContent.trim()), send: !!m.querySelector('#ntc-bell-send') }; });
  ok('Firefly’s on/off box is still there once, above the tabs and the list', frame.boxes === 1 && frame.boxFirst && frame.tabsBeforeList && frame.title === 'What is new', frame);
  ok('Unread has “Mark all read” and no “Clear all”; the office can start a notice from its bell', frame.acts.join() === 'Mark all read' && frame.send, frame);
  await shot(p, 'bell-unread');
  await p.click('.modal .ta-notice:has-text("Lots close early on Friday") button:has-text("Mark read")'); await w(p);
  t = await tabs(p); rows = await modalRows(p);
  ok('“Mark read” moves it out of Unread; the bell stays on Unread and the counts change', t[0] === `Unread ${unread0 - 1}*` && t[1] === 'Read 1' && rows.length === unread0 - 1 && !rows.some((r) => r.title === 'Lots close early on Friday') && await bell(p) === unread0 - 1, { t, rows });
  await p.click('#ntc-tab-read'); await w(p);
  t = await tabs(p); rows = await modalRows(p);
  const racts = await p.evaluate(() => [...document.querySelectorAll('.modal .actions button')].map((b) => b.textContent.trim()));
  ok('Read lists what has been read, with Clear and no Mark read', t[1] === 'Read 1*' && rows.length === 1 && rows[0].title === 'Lots close early on Friday' && rows[0].btns.join() === 'Clear', { t, rows });
  ok('Read has “Clear the read ones” and no “Mark all read”', racts.join() === 'Clear the read ones', racts);
  await shot(p, 'bell-read');
  await p.evaluate(() => closeModal()); await w(p);
  sent = await sentRows(p);
  ok('“Notices already sent” now says the Office read it', sent[0][4] === 'Read: Office · Not read yet: Sales desk, Production, Plant QC, Logistics', sent[0][4]);
  await p.click('#ta-bell'); await w(p, 350);
  ok('pressing the bell again starts on Unread', (await tabs(p))[0].endsWith('*'));
  await p.click('#ntc-tab-read'); await w(p);
  await p.click('.modal .actions button:has-text("Clear the read ones")'); await w(p);
  const cleared = await p.evaluate(() => ({ unread: taNoticesFor('office').filter((n) => !n.read).length, read: taNoticesFor('office').filter((n) => n.read).length, none: document.getElementById('ntc-none')?.innerText || '' }));
  ok('“Clear the read ones” clears only what was read', cleared.unread === unread0 - 1 && cleared.read === 0 && cleared.none === 'Nothing read yet.', cleared);
  await p.click('#ntc-tab-unread'); await w(p);
  await p.click('.modal .actions button:has-text("Mark all read")'); await w(p);
  const allRead = await p.evaluate(() => ({ none: document.getElementById('ntc-none')?.innerText || '', tabs: [...document.querySelectorAll('.modal #ntc-tabs button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()), hidden: document.getElementById('ta-bell-count').hidden }));
  ok('“Mark all read” empties Unread, says where the rest went, and clears the bell count', /Nothing new\. What you have read is under “Read”\./.test(allRead.none) && allRead.tabs[0] === 'Unread 0' && allRead.tabs[1] === `Read ${unread0 - 1}` && allRead.hidden, allRead);
  await p.evaluate(() => closeModal()); await w(p);
  sent = await sentRows(p);
  ok('once cleared, the list says it is gone from the Office bell', /Cleared from the bell: Office/.test(sent[0][4]), sent[0][4]);

  // ---------- 4. The bell: Who did what ----------
  await p.evaluate(() => { go('office'); taOpenNotices(); }); await w(p, 350);
  await p.click('#ntc-tab-feed'); await w(p);
  const feed = await p.evaluate(() => { const all = ntcFeed('office'); return { rows: [...document.querySelectorAll('.modal .ntc-row')].map((r) => ({ who: r.querySelector('strong').textContent, what: r.querySelector('p').textContent, foot: r.querySelector('small').textContent, order: r.dataset.order, open: !!r.querySelector('button') })), all: all.length, sorted: all.every((r, i) => !i || all[i - 1].at >= r.at), lines: S.sales.reduce((n, s) => n + s.events.length, 0), noBellRows: document.querySelectorAll('.modal .ta-notice').length, acts: document.querySelectorAll('.modal .actions button').length, more: [...document.querySelectorAll('.modal button')].some((b) => /^Show \d+ more$/.test(b.textContent.trim())) }; });
  ok('“Who did what” lists the History lines of every order, newest first', feed.rows.length === Math.min(30, feed.all) && feed.all === feed.lines && feed.sorted && feed.noBellRows === 0, { rows: feed.rows.length, all: feed.all, lines: feed.lines, sorted: feed.sorted });
  ok('each line says who, what, and which order', feed.rows.every((r) => r.who && r.what && r.foot.includes(r.order) && r.open), feed.rows.slice(0, 3));
  ok('old sample lines name the salesperson, the customer, the office or Plant QC from their words', feed.rows.some((r) => /^Order created by /.test(r.what) && r.what.startsWith('Order created by ' + r.who + ' at ')) && feed.rows.some((r) => r.who === 'The customer') && feed.rows.some((r) => r.who === 'Plant QC' || r.who === 'The office'), feed.rows.map((r) => r.who));
  ok('more than thirty lines: a “Show more” button', feed.all <= 30 || feed.more, feed.all);
  await shot(p, 'bell-who-did-what');
  if (feed.all > 30) { await p.click('.modal button:has-text("more")'); await w(p); ok('“Show more” shows the next ones and stays on the tab', await p.evaluate(() => document.querySelectorAll('.modal .ntc-row').length) === Math.min(60, feed.all) && (await tabs(p))[2].endsWith('*')); }
  const first = feed.rows[0].order;
  await p.click('.modal .ntc-row >> nth=0 >> button:has-text("Open")'); await w(p, 400);
  ok('Open closes the bell and goes to that order in Office', await p.evaluate((id) => S.page === 'of-order' && OF.id === id && !document.querySelector('.modal'), first), first);
  // a line written now is put down to the person signed in
  await p.evaluate(() => { ofLog(ofSale('AA-20411'), 'Office note added: call before delivery'); render(); taOpenNotices(); }); await w(p, 300);
  await p.click('#ntc-tab-feed'); await w(p);
  let top = await p.evaluate(() => { const r = document.querySelector('.modal .ntc-row'); return { who: r.querySelector('strong').textContent, what: r.querySelector('p').textContent, foot: r.querySelector('small').textContent }; });
  ok('a new History line goes to the top, with the person signed in and “just now”', top.who === 'Super user A' && top.what === 'Office note added: call before delivery' && /Morgan Avery · AA-20411 · just now/.test(top.foot), top);
  const other = await p.evaluate(() => { const u = AD.users.find((x) => x.status === 'active' && x.kind === 'user' && adAccess(x, 'office') === 'edit'); closeModal(); adView(u.id); ofLog(ofSale('AA-20411'), 'Second test line'); render(); const who = ntcFeed('office')[0].who; adView('u1'); return { name: u.name, who }; });
  ok('viewing as someone else, their name goes on the line they wrote', other.who === other.name && other.name !== 'Super user A', other);
  // Sales desk: only this lot's orders; Production: no Open button
  await p.evaluate(() => { go('home'); taOpenNotices(); }); await w(p, 300);
  await p.click('#ntc-tab-feed'); await w(p);
  const desk = await p.evaluate(() => ({ orders: [...new Set([...document.querySelectorAll('.modal .ntc-row')].map((r) => r.dataset.order))], want: S.sales.filter(deskSale).map((s) => s.id), send: !!document.querySelector('.modal #ntc-bell-send') }));
  ok('on the Sales desk the feed only has this lot’s orders, and no “Send a notice” link', desk.orders.length > 0 && desk.orders.every((id) => desk.want.includes(id)) && !desk.send, desk);
  await p.click('.modal .ntc-row >> nth=0 >> button:has-text("Open")'); await w(p, 400);
  ok('Open on the Sales desk goes to the order on the desk', await p.evaluate(() => S.page === 'sale' && !document.querySelector('.modal')), await p.evaluate(() => S.page));
  await p.evaluate(() => { go('prod'); taOpenNotices(); }); await w(p, 300);
  await p.click('#ntc-tab-feed'); await w(p);
  ok('on Production the feed shows the lines with no Open button', await p.evaluate(() => document.querySelectorAll('.modal .ntc-row').length > 0 && !document.querySelector('.modal .ntc-row button')));
  await p.evaluate(() => closeModal());

  // ---------- 5. One side, one lot, “I read it”, take it back ----------
  await p.evaluate(() => openNotices('of-settings')); await w(p);
  for (const s of ['office', 'prod', 'qc', 'logi']) await p.uncheck(`#ntc-form [data-ntc-side="${s}"]`);
  await p.selectOption('#ntc-lot', 'statesboro');
  await p.fill('#ntc-title', 'Statesboro: new flyers are in'); await p.fill('#ntc-body', 'Pick them up at the office.');
  let c0 = await counts(p);
  await p.click('#ntc-form button:has-text("Send the notice")'); await w(p);
  let c1 = await counts(p); sent = await sentRows(p);
  ok('a notice for another lot’s salespeople does not land on this Sales desk, and the list says why', c1.sales === c0.sales && c1.office === c0.office && sent[0][2] === 'Sales desk (Statesboro lot only)' && /This Sales desk is the Moncks Corner lot, so it did not get it/.test(sent[0][4]), sent[0]);
  await p.evaluate(() => { NTC.draft.sides = { sales: true, office: false, prod: false, qc: false, logi: false }; NTC.draft.lot = 'moncks-corner'; render(); });
  await p.fill('#ntc-title', 'Moncks Corner: lot walk at 9'); await p.fill('#ntc-body', 'Meet at the front gate.');
  await p.click('#ntc-form button:has-text("Send the notice")'); await w(p);
  c1 = await counts(p); sent = await sentRows(p);
  ok('a notice for this lot’s salespeople lands on the Sales desk bell only', c1.sales === c0.sales + 1 && c1.office === c0.office && c1.prod === c0.prod && sent[0][2] === 'Sales desk (Moncks Corner lot only)' && sent[0][4] === 'Not read yet: Sales desk', sent[0]);
  await p.evaluate(() => { NTC.draft.sides = { sales: false, office: true, prod: false, qc: false, logi: true }; NTC.draft.lot = 'all'; render(); });
  await p.fill('#ntc-title', 'New delivery checklist starts Monday'); await p.fill('#ntc-body', 'Read it before your next load.');
  await p.check('#ntc-ack');
  await p.click('#ntc-form button:has-text("Send the notice")'); await w(p);
  sent = await sentRows(p);
  ok('two sides: the list names them, and marks that it asks for “I read it”', sent[0][2] === 'Office, Logistics' && /Asks “I read it”/.test(sent[0][1]) && sent[0][4] === 'Not read yet: Office, Logistics', sent[0]);
  await p.click('#ta-bell'); await w(p, 350);
  rows = await modalRows(p);
  const ackRow = rows.find((r) => r.title === 'New delivery checklist starts Monday');
  ok('in the bell that notice has “I read it” in place of “Mark read”', !!ackRow && ackRow.btns.join() === 'I read it,Clear', ackRow);
  await p.click('.modal .ta-notice:has-text("New delivery checklist starts Monday") button:has-text("I read it")'); await w(p);
  sent = await sentRows(p);
  ok('pressing it marks it read, and the list says who pressed it', await p.evaluate(() => TA.notices.find((n) => n.title === 'New delivery checklist starts Monday' && n.to === 'office').read === true) && sent[0][4] === 'Pressed “I read it”: Office · Not read yet: Logistics', sent[0][4]);
  await p.evaluate(() => closeModal()); await w(p);
  await shot(p, 'notices-sent-list');
  c0 = await counts(p);
  await p.click('#ntc-sent tbody tr >> nth=0 >> button:has-text("Take it back")'); await w(p);
  c1 = await counts(p); sent = await sentRows(p);
  ok('“Take it back” pulls it out of both bells and marks the line', c1.office === c0.office - 1 && c1.logi === c0.logi - 1 && c1.sales === c0.sales && /^Taken back/.test(sent[0][4]) && sent[0][5] === '' && /taken back/i.test(await toast(p)), [c0, c1, sent[0]]);

  // ---------- 6. Who may send ----------
  const ro = await p.evaluate(() => {
    const u = AD.users.find((x) => x.status === 'active' && x.kind === 'user' && adAccess(x, 'office') !== 'none');
    const had = u.access.settings; u.access.settings = 'read'; adView(u.id); go('of-notices');
    const n = NTC.sent.length; NTC.draft.title = 'x'; NTC.draft.body = 'y'; NTC.draft.sides.office = true; ntcSend();
    const r = { name: u.name, page: S.page, locked: !!document.querySelector('#app .ad-locked'), disabled: document.getElementById('ntc-title')?.disabled, sent: NTC.sent.length === n, may: ntcMaySend(), back: [...document.querySelectorAll('#ntc-sent button')].some((b) => b.textContent.trim() === 'Take it back') };
    go('office'); taOpenNotices(); r.link = !!document.querySelector('.modal #ntc-bell-send'); closeModal();
    u.access.settings = 'edit'; go('office'); taOpenNotices(); r.linkEdit = !!document.querySelector('.modal #ntc-bell-send'); closeModal();
    had === undefined ? delete u.access.settings : (u.access.settings = had); NTC.draft.title = ''; NTC.draft.body = ''; adView('u1');
    return r;
  });
  ok('someone who can only look at Office settings sees the page but cannot send or take back', ro.page === 'of-notices' && !ro.locked && ro.disabled === true && ro.sent && !ro.may && !ro.back, ro);
  ok('their Office bell has no “Send a notice” link; with edit access it does', ro.link === false && ro.linkEdit === true, ro);
  const look = await p.evaluate(() => { const u = AD.users.find((x) => x.status === 'active' && x.kind === 'user' && adAccess(x, 'office') !== 'none'); const had = u.access.office; u.access.office = 'read'; adView(u.id); go('office'); taOpenNotices(); return { id: u.id, had, read: document.body.dataset.adRead }; });
  await p.click('#ntc-tab-feed'); await w(p);
  const lookFeed = await p.evaluate(() => ({ tab: NTC.tab, rows: document.querySelectorAll('.modal .ntc-row').length }));
  await p.click('#ntc-tab-read'); await w(p);
  ok('someone who can only look at the Office can still switch the bell’s tabs', look.read === '1' && lookFeed.tab === 'feed' && lookFeed.rows > 0 && await p.evaluate(() => NTC.tab) === 'read', [look, lookFeed]);
  await p.evaluate((x) => { closeModal(); const u = adUser(x.id); x.had === undefined ? delete u.access.office : (u.access.office = x.had); adView('u1'); }, look);

  // ---------- 7. Firefly in the bell is unchanged ----------
  const dock = await p.evaluate(() => { ffSetOn(true); document.getElementById('ff-welcome')?.remove(); ffSet('home', 'bell'); ffClose(); go('office'); taOpenNotices(); const r = { modal: !!document.querySelector('.modal'), panel: FF.open }; ffClose(); ffSet('home', 'float'); ffSetOn(false); return r; });
  ok('with Firefly docked in the bell, the bell still opens Firefly and no list', dock.modal === false && dock.panel === true, dock);

  // ---------- 8. Phone ----------
  const ph = await open(true);
  await ph.evaluate(() => { go('of-settings'); }); await w(ph, 350);
  await ph.evaluate(() => document.querySelector('#ntc-set-link [data-set="of-notices"]').scrollIntoView({ block: 'center' }));
  await ph.click('#ntc-set-link [data-set="of-notices"]'); await w(ph, 350);
  const phPage = await ph.evaluate(() => ({ page: S.page, wide: document.documentElement.scrollWidth, title: document.getElementById('ntc-title').getBoundingClientRect().width, btn: document.querySelector('#ntc-form .actions button').getBoundingClientRect().width, table: document.querySelector('#ntc-sent .v2-scroll').scrollWidth > document.querySelector('#ntc-sent .v2-scroll').clientWidth }));
  ok('phone: the Notices page opens from Settings and does not run off the side', phPage.page === 'of-notices' && phPage.wide <= 392 && phPage.title > 250 && phPage.btn > 250, phPage);
  await shot(ph, 'phone-notices-page');
  await ph.fill('#ntc-title', 'Phone test notice'); await ph.fill('#ntc-body', 'Sent from a phone.');
  await ph.evaluate(() => document.querySelector('#ntc-form .actions button').scrollIntoView({ block: 'center' }));
  await ph.click('#ntc-form .actions button'); await w(ph, 350);
  ok('phone: a notice can be sent', /Notice sent to everyone/.test(await toast(ph)) && (await sentRows(ph))[0][1].startsWith('Phone test notice'));
  await ph.evaluate(() => { scrollTo(0, 0); taOpenNotices(); }); await w(ph, 350);
  const phBell = await ph.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(), tabs = [...document.querySelectorAll('.modal #ntc-tabs button')].map((b) => b.getBoundingClientRect()); return { inside: tabs.every((r) => r.left >= m.left - 1 && r.right <= m.right + 1 && r.height >= 40), first: document.querySelector('.modal .ta-notice strong').textContent, from: document.querySelector('.modal .ntc-from')?.textContent || '' }; });
  ok('phone: the three tabs fit in the bell and are big enough to press; the notice is on top', phBell.inside && phBell.first === 'Phone test notice' && /From the office/.test(phBell.from), phBell);
  await shot(ph, 'phone-bell');
  await ph.click('#ntc-tab-feed'); await w(ph);
  const phFeed = await ph.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); return { n: document.querySelectorAll('.modal .ntc-row').length, inside: [...document.querySelectorAll('.modal .ntc-row')].every((r) => r.getBoundingClientRect().right <= m.right + 1) }; });
  ok('phone: “Who did what” fits too', phFeed.n > 0 && phFeed.inside, phFeed);
  await shot(ph, 'phone-who-did-what');
  await ph.evaluate(() => closeModal());

  // ---------- 9. The bells as older checks know them ----------
  const fresh = await open(false);
  const seeds = await fresh.evaluate(() => ({ prod: taNoticesFor('prod').length, qc: taNoticesFor('qc').length, sample: taNoticesFor('sales').filter((n) => /SAMPLE-1016-2080/.test(n.title)).length, ntc: TA.notices.filter((n) => n.kind === 'ntc').length }));
  ok('a fresh page has the same sample notices as before (3 Production, 2 Plant QC, 3 delivery) and none from this file', seeds.prod === 3 && seeds.qc === 2 && seeds.sample === 3 && seeds.ntc === 0, seeds);
  await fresh.evaluate(() => { go('home'); taNotify({ to: 'sales', title: 'Test notice', body: 'Body text', go: "go('orders')" }); }); await w(fresh);
  await fresh.click('#ta-bell'); await w(fresh, 300);
  await fresh.click('.ta-notice button'); await w(fresh, 300);
  ok('the first button on the first notice is still Open, and it goes where the notice points', await fresh.evaluate(() => S.page === 'orders' && !document.querySelector('.modal')), await fresh.evaluate(() => S.page));

  ok('no errors on any page', errors.length === 0, errors);
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
