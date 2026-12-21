// Simpler screens by job: the "Who is using the app?" slider, each job's menu, landing page and hidden screens,
// and the grouped pages (order tabs, Requests tabs, Settings boxes, Reports, Setup, Plant, Tools on tables).
// The Super user must see the app as it was.
// node 48-job-views.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://localhost:8765/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (job, phone, raw) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 900 }, deviceScaleFactor: PIC ? 2 : 1 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(job + ': ' + e.message));
    await p.goto(L + (job ? '?as=' + job : ''), { waitUntil: 'load' });
    await p.waitForFunction(() => typeof SMP === 'object' && typeof PLC === 'object' && typeof TBL === 'object' && document.body.hasAttribute('data-job'), null, { timeout: 90000 });
    if (!raw) { await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); }); await p.waitForTimeout(job ? 600 : 200); await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; }); }
    return p;
  };
  const w = (p, ms = 350) => p.waitForTimeout(ms);
  const shot = async (p, name, full = true) => {
    if (!PIC) return;
    await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; if (!document.querySelector('.modal') && !document.body.hasAttribute('data-smp-open')) scrollTo(0, 0); });
    await w(p, 250);
    const tall = await p.evaluate(() => document.documentElement.scrollHeight);
    const modal = await p.evaluate(() => !!document.querySelector('.modal') || document.body.hasAttribute('data-smp-open'));
    try { await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: full && !modal && tall < 4000, timeout: 90000 }); } catch (e) { console.log('     (picture ' + name + ' skipped)'); }
    await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.style.visibility = ''; });
  };
  const vis = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }).map((e) => (e.innerText || '').replace(/\s+/g, ' ').trim()), sel);
  const state = (p) => p.evaluate(() => ({ page: S.page, job: SMP.job, h1: document.querySelector('#app h1')?.innerText || '', sw: document.documentElement.scrollWidth, iw: innerWidth }));
  const menu = (p) => vis(p, '.topnav > button');
  const flat = (a) => a.join('|');

  /* ---------- A. the slider ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: PIC ? 2 : 1 });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push('slider: ' + e.message));
    await p.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    await p.goto(L, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof SMP === 'object' && document.body.hasAttribute('data-smp-open'), null, { timeout: 90000 });
    const a = await p.evaluate(() => ({ h1: document.querySelector('#smp-pick h1').innerText, stops: [...document.querySelectorAll('.smp-slider button')].map((b) => b.innerText), note: document.querySelector('.smp-note').innerText, pressed: document.querySelector('.smp-slider [aria-pressed=true]').innerText }));
    ok('a person opening the app is asked “Who is using the app?”', a.h1 === 'Who is using the app?', a.h1);
    ok('the slider has seven stops: Sales, Office, Plant, Logistics, Driver, Owner, Super user', flat(a.stops) === 'Sales|Office|Plant|Logistics|Driver|Owner|Super user', a.stops);
    ok('it says it is temporary, until there is a sign-in page', /Temporary/.test(a.note) && /sign-in page/.test(a.note), a.note);
    await shot(p, 'slider-sales');
    await p.click('.smp-slider [data-job=logi]'); await w(p);
    const b = await p.evaluate(() => ({ h2: document.querySelector('.smp-card h2').innerText, jobs: document.querySelectorAll('.smp-card li').length, sees: [...document.querySelectorAll('.smp-menu span')].map((x) => x.innerText), hid: document.querySelector('.smp-hidden').innerText, go: document.getElementById('smp-go').innerText }));
    ok('each stop shows that job’s work, what they see across the top, and what is hidden', b.h2 === 'Logistics' && b.jobs >= 3 && flat(b.sees) === 'Dispatch|Driver’s day|Service jobs|Setup' && /Hidden from them/.test(b.hid) && /Open the Logistics screens/.test(b.go), b);
    await shot(p, 'slider-logistics');
    await p.click('.smp-slider [data-job=owner]'); await w(p); await shot(p, 'slider-owner');
    await p.click('.smp-slider [data-job=office]'); await w(p);
    await p.click('#smp-go'); await w(p, 600);
    const c = await p.evaluate(() => ({ job: SMP.job, page: S.page, open: document.body.hasAttribute('data-smp-open'), chip: document.getElementById('smp-chip').innerText, chipShown: !!document.getElementById('smp-chip').offsetParent }));
    ok('pressing the button opens that job’s first screen and closes the slider', c.job === 'office' && c.page === 'office' && !c.open, c);
    ok('a small tag at the top names the job and says “change”', c.chipShown && c.chip === 'Office · change', c);
    await p.click('#smp-chip'); await w(p);
    ok('pressing the tag brings the slider back, on the job in use', await p.evaluate(() => document.body.hasAttribute('data-smp-open') && document.querySelector('.smp-slider [aria-pressed=true]').dataset.job === 'office'));
    await p.click('.smp-slider [data-job=super]'); await w(p); await p.click('#smp-go'); await w(p, 600);
    await ctx.close();
    const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const q = await ph.newPage(); await q.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    await q.goto(L, { waitUntil: 'load' }); await q.waitForFunction(() => typeof SMP === 'object' && document.body.hasAttribute('data-smp-open'), null, { timeout: 90000 });
    const d = await q.evaluate(() => ({ sw: document.getElementById('smp-pick').scrollWidth, stops: [...document.querySelectorAll('.smp-slider button')].every((x) => x.getBoundingClientRect().height >= 40 && x.getBoundingClientRect().right <= innerWidth) }));
    ok('phone: the slider fits, with every stop big enough to press', d.sw <= 390 && d.stops, d);
    await shot(q, 'phone-slider');
    await ph.close();
  }

  /* ---------- B. Super user and the test robot ---------- */
  {
    const p = await open('');
    const a = await p.evaluate(() => ({ job: SMP.job, open: document.body.hasAttribute('data-smp-open'), sides: [...document.querySelectorAll('.sideswitch button')].filter((b) => b.offsetParent).length, gear: !!document.getElementById('ad-gear').offsetParent, ans: !!document.getElementById('ta-ans-btn').offsetParent, menu: !!document.getElementById('smp-menu').offsetParent }));
    ok('a test robot with no job in the address starts as Super user, with the slider closed', a.job === 'super' && !a.open, a);
    ok('Super user: the row of five side buttons, the gear and Answers are all still there, and no Menu button', a.sides === 5 && a.gear && a.ans && !a.menu, a);
    await p.evaluate(() => go('office')); await w(p);
    const b = await p.evaluate(() => ({ nav: [...document.querySelectorAll('.topnav > button')].filter((x) => x.offsetParent).map((x) => x.innerText.trim()), lede: !!document.querySelector('.pagehead .lede')?.offsetParent, strip: !!document.getElementById('ssm-strip')?.offsetParent, band: !!document.getElementById('ppl-band')?.offsetParent, facts: [...document.querySelectorAll('#app .ops-row .ssm-facts')][0] ? [...document.querySelectorAll('#app .ops-row .ssm-facts')][0].querySelectorAll('span').length === [...[...document.querySelectorAll('#app .ops-row .ssm-facts')][0].querySelectorAll('span')].filter((x) => x.offsetParent).length : false, hid: document.querySelectorAll('#app .smp-hide').length }));
    ok('Super user: the Office menu has all seven choices', flat(b.nav) === 'To do|Orders|Payments|Requests|Reports|Company bills|Settings', b.nav);
    ok('Super user: the to-do page is as it was (gray sentence, money strip, month strip, every fact on a row, nothing put away)', b.lede && b.strip && b.band && b.facts && b.hid === 0, b);
    await p.evaluate(() => ofOpen('AA-20411')); await w(p);
    ok('Super user: the order page keeps its Overview and Notes tabs and has no new tabs', await p.evaluate(() => !!document.getElementById('sso-tabs').offsetParent && !document.getElementById('smp-otabs')));
    await p.evaluate(() => { go('of-orders'); document.querySelector('#tbl-listbar [data-view=table]').click(); }); await w(p);
    ok('Super user: tables keep Columns, Rows on a page and Export showing, with no Tools button', await p.evaluate(() => { const bar = document.querySelector('.tbl-bar:not(#tbl-listbar)'); return !!bar.querySelector('[data-tbl=cols]').offsetParent && !!bar.querySelector('[data-tbl=export]').offsetParent && ![...document.querySelectorAll('.smp-toolsbtn')].some((x) => x.offsetParent); }));
    await p.evaluate(() => { document.querySelector('#tbl-listbar [data-view=cards]').click(); go('of-settings'); }); await w(p);
    ok('Super user: Settings is the long page it was, with no boxes', await p.evaluate(() => !document.getElementById('smp-setboxes') && !!document.querySelector('#app .op-settabs').offsetParent && !!document.getElementById('plc-set-link').offsetParent));
    await p.context().close();
  }

  /* ---------- C. Sales ---------- */
  {
    const p = await open('sales');
    const s = await state(p);
    ok('Sales lands on Home', s.page === 'home', s);
    ok('Sales menu is four: Home, My lot, Orders, New sale', flat(await menu(p)) === 'Home|My lot|Orders|New sale', await menu(p));
    const a = await p.evaluate(() => ({ sides: [...document.querySelectorAll('.sideswitch button')].filter((b) => b.offsetParent).length, gear: !!document.getElementById('ad-gear').offsetParent, ans: !!document.getElementById('ta-ans-btn').offsetParent, right: ['aw-search', 'ta-bell', 'smp-menu'].every((i) => document.getElementById(i).offsetParent), hero: !!document.querySelector('#app .hero'), today: !!document.querySelector('#app .today'), grids: document.querySelectorAll('#app .homegrid').length, perf: document.getElementById('smp-perf')?.innerText || '' }));
    ok('1. the row of five side buttons is gone', a.sides === 0, a);
    ok('2. the top right is three buttons: search, bell and Menu', a.right && !a.gear && !a.ans, a);
    ok('4. the Sales home page is left as it was (photo, counts, leads, checklist)', a.hero && a.today && a.grids === 2, a);
    ok('5. Home has a strip that opens Performance', /How this lot is selling/.test(a.perf), a.perf);
    await shot(p, 'sales-home');
    await p.click('#smp-menu'); await w(p);
    const m = await vis(p, '#smp-menulist .sx-morerow strong');
    ok('2. Menu holds Answers and the way back to the slider', flat(m) === 'Answers|Change who is using the app', m);
    await shot(p, 'sales-menu-open');
    await p.evaluate(() => closeModal()); await w(p);
    await p.click('#smp-perf'); await w(p);
    const pf = await p.evaluate(() => ({ page: S.page, lit: document.querySelector('.topnav [data-nav=home]').classList.contains('active'), back: document.getElementById('smp-back')?.innerText }));
    ok('5. the strip opens the Performance page, with Home lit and a way back', pf.page === 'performance' && pf.lit && /Home/.test(pf.back || ''), pf);
    await shot(p, 'sales-performance');
    await p.evaluate(() => go('lot')); await w(p);
    ok('5. My lot has an “Ask for more stock” button', /Ask for more stock/.test(await p.evaluate(() => document.getElementById('smp-restock')?.innerText || '')));
    ok('3. the gray sentence under the title is gone', await p.evaluate(() => { const l = document.querySelector('.pagehead .lede'); return !l || !l.offsetParent; }));
    await shot(p, 'sales-my-lot');
    await p.click('#smp-restock'); await w(p);
    ok('5. it opens Restock, with My lot lit', await p.evaluate(() => S.page === 'stock' && document.querySelector('.topnav [data-nav=lot]').classList.contains('active')));
    await p.evaluate(() => go('office')); await w(p);
    ok('Sales cannot open an Office screen', (await state(p)).page === 'stock');
    await p.evaluate(() => go('logi')); await w(p);
    ok('Sales cannot open a Logistics screen', (await state(p)).page === 'stock');
    await p.evaluate(() => go('orders')); await w(p);
    ok('Sales still has Orders, with its Ask for a repair button', await p.evaluate(() => S.page === 'orders' && !!document.getElementById('srq-askbtn')?.offsetParent));
    await shot(p, 'sales-orders');
    await p.context().close();
    const ph = await open('sales', true);
    const t = await vis(ph, '.tabbar > button');
    const sp = await state(ph);
    ok('phone: Sales tab bar is Home, My lot, Sale, Orders', flat(t) === 'Home|My lot|Sale|Orders', t);
    ok('phone: Sales home does not scroll sideways', sp.sw <= sp.iw, sp);
    await shot(ph, 'phone-sales-home', false);
    await ph.context().close();
  }

  /* ---------- D. Office ---------- */
  {
    const p = await open('office');
    ok('Office lands on To do', (await state(p)).page === 'office');
    ok('Office menu is five: To do, Orders, Payments, Requests, Company bills', flat(await menu(p)) === 'To do|Orders|Payments|Requests|Company bills', await menu(p));
    const a = await p.evaluate(() => { const v = (s) => !!document.querySelector(s)?.offsetParent; return { tiles: document.querySelectorAll('#app .ops-tiles > *').length, pills: v('#app .to-summary'), search: v('#app .qc-filter'), list: document.querySelectorAll('#of-list .ops-row').length, strip: v('#ssm-strip'), band: v('#ppl-band'), digest: v('#app .to-digest'), lede: v('.pagehead .lede') }; });
    ok('6. To do keeps the four counts, the alert pills, search and the list', a.tiles === 4 && a.pills && a.search && a.list >= 3, a);
    ok('6. the dollar totals, the month strip and the daily digest are off the Office page', !a.strip && !a.band && !a.digest, a);
    ok('3. no gray sentence under the title', !a.lede, a);
    const r = await p.evaluate(() => [...document.querySelectorAll('#of-list .ops-row')].filter((row) => row.querySelector('.ssm-facts')).map((row) => ({ name: row.querySelector('strong').innerText, facts: [...row.querySelectorAll('.ssm-facts span')].filter((x) => x.offsetParent).map((x) => x.innerText.replace(/\s+/g, ' ').trim()), flags: !!row.querySelector('.ops-flags') })));
    ok('7. an order row shows the total and what is owed, and no phone, email, serial number or “came from”', r.length >= 3 && r.every((x) => x.facts.length >= 1 && x.facts.length <= 3 && /^Total/.test(x.facts[0]) && !x.facts.some((f) => /@|\(\d{3}\)|Serial|Came from|Ordered|Down payment|Paid by/.test(f))), r.filter((x) => !(x.facts.length >= 1 && x.facts.length <= 3 && /^Total/.test(x.facts[0]))).concat(r.filter((x) => x.facts.some((f) => /@|\(\d{3}\)|Serial|Came from|Ordered|Down payment|Paid by/.test(f)))));
    await shot(p, 'office-to-do');
    await p.evaluate(() => go('of-orders')); await w(p); await shot(p, 'office-orders');

    await p.evaluate(() => ofOpen('AA-20411')); await w(p);
    const tabs = await vis(p, '#smp-otabs button');
    ok('8. the order page has four tabs: Order, Money, Build and delivery, History', flat(tabs) === 'Order|Money|Build and delivery|History' && !(await p.evaluate(() => !!document.getElementById('sso-tabs').offsetParent)), tabs);
    const heads = () => p.evaluate(() => [...document.querySelectorAll('#app .od-grid .od-col > *, #sso-notes, #v2-order-mail, #v2-order-labels')].filter((e) => e.offsetParent).map((e) => (e.querySelector('h1,h2,h3')?.innerText || '').replace(/\s+/g, ' ').trim()));
    const seen = {};
    const want = { order: ['Before you approve', 'Paperwork', 'Customer', 'Building', 'Options and prices', 'How the order came in', 'Labels'], money: ['Money'], build: ['Delivery site', 'Build and delivery', 'Pictures', 'Files'], history: ['Notes', 'History', 'Emails to this customer'] };
    for (const k of ['order', 'money', 'build', 'history']) {
      await p.click(`#smp-otabs [data-smp-tab=${k}]`); await w(p, 450);
      const h = await heads(); seen[k] = h;
      ok(`8. the ${k} tab shows ${want[k].join(', ')}`, want[k].every((x) => h.includes(x)) && h.length === want[k].length, h);
      ok(`8. the approve bar stays on the ${k} tab`, await p.evaluate(() => !!document.querySelector('#app .ops-bar')?.offsetParent));
      await shot(p, 'office-order-' + k);
    }
    await p.evaluate(() => { SSO.tab = 'over'; SMP.job = 'super'; render(); }); await w(p);
    const before = await p.evaluate(() => [...document.querySelectorAll('#app .od-grid .od-col > *, #v2-order-mail, #v2-order-labels')].map((e) => (e.querySelector('h1,h2,h3')?.innerText || '').replace(/\s+/g, ' ').trim()));
    await p.evaluate(() => { SMP.job = 'office'; SMP.otab = 'history'; render(); }); await w(p);
    const lost = before.filter((h) => !Object.values(seen).flat().includes(h));
    ok('8. every card the old page had lands under one of the four tabs: nothing is lost', before.length === 14 && lost.length === 0 && Object.values(seen).flat().length === 15, [before.length, lost, Object.values(seen).flat().length]);
    ok('8. Notes are inside History, with the box to add one', await p.evaluate(() => !!document.querySelector('#sso-notes textarea')?.offsetParent));
    await p.evaluate(() => { go('of-orders'); ofOpen('STB-3102'); }); await w(p);
    ok('8. opening another order starts on the Order tab', await p.evaluate(() => document.querySelector('#smp-otabs .on').dataset.smpTab === 'order'));

    await p.evaluate(() => go('of-requests')); await w(p);
    const rt = await vis(p, '#smp-reqtabs button');
    ok('9. Requests has three tabs: Change orders, Stock orders, Returns', rt.length === 3 && /^Change orders/.test(rt[0]) && /^Stock orders/.test(rt[1]) && /^Returns/.test(rt[2]), rt);
    const g1 = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#app > .ops-list')].filter((l) => l.offsetParent).map((l) => l.innerText.slice(0, 20)), heads: [...document.querySelectorAll('#app > h2.qc-group')].filter((h) => h.offsetParent).length }));
    ok('9. the Change orders tab shows only change orders', g1.rows.length === 1 && /^Change order/.test(g1.rows[0]) && g1.heads === 0, g1);
    await shot(p, 'office-requests-change-orders');
    await p.click('#smp-reqtabs [data-smp-tab=stock]'); await w(p, 500);
    const g2 = await p.evaluate(() => ({ page: S.page, on: document.querySelector('#smp-reqtabs .on')?.dataset.smpTab, btns: [...document.querySelectorAll('#app button')].filter((b) => b.offsetParent).map((b) => b.innerText.trim()), old: !!document.getElementById('ssk-old')?.offsetParent, tpl: !!document.getElementById('ssk-tpl')?.offsetParent, lit: document.querySelector('.topnav [data-nav=of-requests]').classList.contains('active') }));
    ok('9. the Stock orders tab has the full tools: confirm, edit, decline, save as a template, start from an old order', g2.page === 'of-stock' && g2.on === 'stock' && ['Confirm · to the plant', 'Edit', 'Decline', 'Save as a template', 'Start from an old order', 'Saved templates'].every((b) => g2.btns.includes(b)) && g2.old && g2.tpl && g2.lit, g2);
    await shot(p, 'office-requests-stock-orders');
    await p.click('#smp-reqtabs [data-smp-tab=returns]'); await w(p, 500);
    const g3 = await p.evaluate(() => ({ page: S.page, rows: [...document.querySelectorAll('#app > .ops-list')].filter((l) => l.offsetParent).length, entry: !!document.querySelector('#app .to-entry')?.offsetParent }));
    ok('9. the Returns tab shows the returns and the box to bring a building in', g3.page === 'of-requests' && g3.rows === 1 && g3.entry, g3);
    await shot(p, 'office-requests-returns');

    await p.evaluate(() => { go('of-orders'); document.querySelector('#tbl-listbar [data-view=table]').click(); }); await w(p);
    const t1 = await p.evaluate(() => { const bar = document.querySelector('.tbl-bar:not(#tbl-listbar)'), v = (s) => !!bar.querySelector(s)?.offsetParent; return { q: v('[data-tbl=q]'), tools: v('.smp-toolsbtn'), cols: v('[data-tbl=cols]'), per: v('.tbl-per'), exp: v('[data-tbl=export]'), n: [...document.querySelectorAll('.smp-toolsbtn')].filter((x) => x.offsetParent).length }; });
    ok('17. a table shows the search box and one Tools button; Columns, Rows on a page and Export are put away', t1.q && t1.tools && !t1.cols && !t1.per && !t1.exp && t1.n === 1, t1);
    await p.click('.tbl-bar:not(#tbl-listbar) .smp-toolsbtn'); await w(p);
    const t2 = await p.evaluate(() => { const bar = document.querySelector('.tbl-bar:not(#tbl-listbar)'), v = (s) => !!bar.querySelector(s)?.offsetParent; return { cols: v('[data-tbl=cols]'), per: v('.tbl-per'), exp: v('[data-tbl=export]'), ex: bar.querySelector('.smp-toolsbtn').getAttribute('aria-expanded') }; });
    ok('17. pressing Tools shows Columns, Rows on a page and Export', t2.cols && t2.per && t2.exp && t2.ex === 'true', t2);
    await shot(p, 'office-table-tools-open');
    await p.selectOption('.tbl-bar:not(#tbl-listbar) [data-tbl=per]', '5'); await w(p);
    ok('17. the tools stay open after one is used, and still work', await p.evaluate(() => { const bar = document.querySelector('.tbl-bar:not(#tbl-listbar)'); return !!bar.querySelector('[data-tbl=cols]').offsetParent && bar.querySelector('[data-tbl=per]').value === '5'; }));
    await p.click('.tbl-bar:not(#tbl-listbar) [data-tbl=cols]'); await w(p);
    ok('17. Columns still opens its box', await p.evaluate(() => /Keep a column in place/.test(document.querySelector('.modal')?.innerText || '')));
    await p.evaluate(() => { closeModal(); document.querySelector('.tbl-bar:not(#tbl-listbar) .smp-toolsbtn').click(); document.querySelector('#tbl-listbar [data-view=cards]').click(); }); await w(p);

    for (const pg of ['of-reports', 'of-settings', 'of-users', 'of-prices', 'of-dash', 'of-set-promo']) { await p.evaluate((pg) => go(pg), pg); await w(p, 150); }
    ok('12. Office cannot open Reports, Settings, people, prices or the month page', (await state(p)).page === 'of-orders', await state(p));
    await p.evaluate(() => go('of-bills')); await w(p);
    ok('Office keeps Company bills', (await state(p)).page === 'of-bills');
    await p.evaluate(() => { go('office'); taOpenNotices(); }); await w(p);
    await p.evaluate(() => document.getElementById('ntc-bell-send')?.click()); await w(p);
    ok('Office can still send a notice to the team, from the bell', (await state(p)).page === 'of-notices', await state(p));
    await p.context().close();
    const ph = await open('office', true);
    const t = await vis(ph, '.tabbar > button'); const sp = await state(ph);
    ok('phone: Office tab bar has To do, Orders, Review, Payments, Requests and Bills, and no More', flat(t.map((x) => x.replace(/\s+/g, ' '))) === 'To do|Orders|Review|Payments|Requests|Bills', t);
    ok('phone: Office to-do does not scroll sideways', sp.sw <= sp.iw, sp);
    await shot(ph, 'phone-office-to-do', false);
    await ph.evaluate(() => ofOpen('AA-20411')); await w(ph);
    const so = await state(ph);
    ok('phone: the order page with its four tabs does not scroll sideways', so.sw <= so.iw && (await vis(ph, '#smp-otabs button')).length === 4, so);
    await shot(ph, 'phone-office-order', false);
    await ph.context().close();
  }

  /* ---------- E. Owner ---------- */
  {
    const p = await open('owner');
    const s = await state(p);
    ok('12. Owner lands on “This month at a glance”', s.page === 'of-dash' && /This month at a glance/.test(s.h1), s);
    ok('12. Owner menu is three: This month, Reports, Settings', flat(await menu(p)) === 'This month|Reports|Settings', await menu(p));
    const a = await p.evaluate(() => ({ lit: document.querySelector('.topnav .smp-nav[data-smp-nav=of-dash]').classList.contains('active'), strip: !!document.querySelector('#smp-own #ssm-strip')?.offsetParent, digest: !!document.querySelector('#smp-own .to-digest')?.offsetParent, back: !!document.querySelector('#app > .backlink')?.offsetParent }));
    ok('6. the Owner’s month page carries the dollar totals and the daily digest', a.lit && a.strip && a.digest && !a.back, a);
    await shot(p, 'owner-this-month');
    await p.click('.topnav .smp-nav[data-smp-nav=of-reports]'); await w(p);
    const r = await vis(p, '#v2-rep-tabs > button, #v2-rep-tabs .smp-morewrap > button');
    ok('11. Reports shows four big buttons and More: Sales, Money, Stock, Deliveries', flat(r.map((x) => x.replace(/\s*▾$/, ''))) === 'Sales|Money|Stock|Deliveries|More', r);
    await shot(p, 'owner-reports');
    await p.click('#smp-repmore'); await w(p);
    const more = await vis(p, '#smp-repmorelist button');
    ok('11. More holds Sales tax, Dealer commission, Monthly per dealer, Plant and Lot totals', flat(more) === 'Sales tax|Dealer commission|Monthly, per dealer|Plant|Lot totals', more);
    await shot(p, 'owner-reports-more-open', false);
    await p.click('#smp-repmorelist button:has-text("Plant")'); await w(p, 500);
    const r2 = await p.evaluate(() => ({ title: document.querySelector('#app h2')?.innerText, more: document.getElementById('smp-repmore')?.innerText, open: !document.getElementById('smp-repmorelist').hidden }));
    ok('11. picking a report under More opens it, and More names it', /Plant report/.test(r2.title || '') && /More: Plant/.test(r2.more || '') && !r2.open, r2);
    await p.click('#v2-rep-tabs > button:has-text("Money")'); await w(p, 500);
    ok('11. “Money” is the payments report', /Payments report/.test(await p.evaluate(() => document.querySelector('#app h2')?.innerText || '')));
    await p.click('.topnav .smp-nav[data-smp-nav=of-settings]'); await w(p);
    const st = await p.evaluate(() => ({ boxes: [...document.querySelectorAll('#smp-setboxes .smp-setbox')].map((b) => b.querySelector('h2').innerText + ':' + b.querySelectorAll('.smp-setrow').length), rows: [...document.querySelectorAll('#smp-setboxes .smp-setrow')].map((b) => b.dataset.smpSet), long: [...document.querySelectorAll('#app > .grid2, #app > .card.v2-order, #app > .op-settabs')].filter((e) => e.offsetParent).length }));
    ok('10. Settings opens as four boxes: Money, People, Locations, Messages', flat(st.boxes.map((x) => x.split(':')[0])) === 'Money|People|Locations|Messages' && st.long === 0, st.boxes);
    ok('10. the boxes hold every settings choice (20 links)', st.rows.length === 20, st.rows);
    await shot(p, 'owner-settings-boxes');
    const dest = [];
    for (const how of st.rows) {
      await p.evaluate(() => smpSettings()); await w(p, 200);
      await p.evaluate((how) => smpSetGo(how), how); await w(p, 300);
      const x = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('#app h1')?.innerText || '', tab: document.querySelector('#app .op-settabs .on')?.innerText || '', grid: [...document.querySelectorAll('#app > .grid2, #app > .og-history')].filter((e) => e.offsetParent).length, boxes: !!document.getElementById('smp-setboxes'), lit: document.querySelector('.topnav .smp-nav[data-smp-nav=of-settings]').classList.contains('active') }));
      dest.push([how, x.page, x.tab, x.grid, x.boxes, x.lit]);
    }
    const bad = dest.filter(([how, page, tab, grid, boxes, lit]) => !lit || boxes || (how.startsWith('tab:') ? page !== 'of-settings' || grid < 1 || !tab : page === 'of-settings' || (how.split(':')[1] !== page)));
    ok('10. every link opens its own screen, and Settings stays lit', bad.length === 0, bad);
    await p.evaluate(() => { smpSettings(); smpSetGo('tab:prices'); }); await w(p);
    const pr = await p.evaluate(() => ({ heads: [...document.querySelectorAll('#app > .grid2 h2')].filter((h) => h.offsetParent).map((h) => h.innerText), back: document.getElementById('smp-setback')?.innerText, cards: [...document.querySelectorAll('#app > .card.v2-order')].filter((e) => e.offsetParent).length }));
    ok('10. the fuel surcharge and delivery numbers are under Money, Prices and fees, with a way back', pr.heads.includes('Fuel surcharge') && pr.heads.includes('Delivery') && /Settings/.test(pr.back || '') && pr.cards === 0, pr);
    await shot(p, 'owner-settings-prices-and-fees');
    await p.click('#smp-setback'); await w(p);
    ok('10. the way back returns to the four boxes', await p.evaluate(() => !!document.getElementById('smp-setboxes')));
    await p.click('#smp-menu'); await w(p);
    ok('2. the Owner’s Menu also has “People and what they can do”', flat(await vis(p, '#smp-menulist .sx-morerow strong')) === 'Answers|People and what they can do|Change who is using the app');
    await shot(p, 'owner-menu-open');
    await p.evaluate(() => closeModal());
    await p.evaluate(() => go('logi')); await w(p);
    ok('Owner cannot open a Logistics screen', (await state(p)).page !== 'logi');
    await p.context().close();
    const ph = await open('owner', true);
    const t = await vis(ph, '.tabbar > button'); const sp = await state(ph);
    ok('phone: Owner tab bar is This month, Reports, Settings', flat(t) === 'This month|Reports|Settings', t);
    ok('phone: the Owner’s month page does not scroll sideways', sp.sw <= sp.iw, sp);
    await shot(ph, 'phone-owner-this-month', false);
    await ph.evaluate(() => smpSettings()); await w(ph);
    const ss = await state(ph);
    ok('phone: the Settings boxes stack and do not scroll sideways', ss.sw <= ss.iw && (await ph.evaluate(() => document.querySelectorAll('#smp-setboxes .smp-setbox').length)) === 4, ss);
    await shot(ph, 'phone-owner-settings', false);
    await ph.evaluate(() => go('of-reports')); await w(ph);
    const sr = await state(ph);
    ok('phone: Reports with its big buttons does not scroll sideways', sr.sw <= sr.iw, sr);
    await ph.context().close();
  }

  /* ---------- F. Logistics ---------- */
  {
    const p = await open('logi');
    ok('Logistics lands on Dispatch', (await state(p)).page === 'logi');
    ok('13. Logistics menu is four: Dispatch, Driver’s day, Service jobs, Setup', flat(await menu(p)) === 'Dispatch|Driver’s day|Service jobs|Setup', await menu(p));
    const lt = await vis(p, '#smp-lgtabs button');
    ok('13. Dispatch has two tabs: What has to move, and Every load', flat(lt) === 'What has to move|Every load', lt);
    await shot(p, 'logistics-dispatch');
    await p.click('#smp-lgtabs [data-smp-tab=lg-loads]'); await w(p);
    const a = await p.evaluate(() => ({ page: S.page, lit: document.querySelector('.topnav .smp-nav[data-smp-nav=logi]').classList.contains('active'), rows: document.querySelectorAll('#app .ops-list .ops-row').length }));
    ok('13. Every load opens the loads list, with Dispatch still lit', a.page === 'lg-loads' && a.lit && a.rows >= 1, a);
    await shot(p, 'logistics-dispatch-loads');
    await p.click('.topnav .smp-nav[data-smp-nav=setup]'); await w(p);
    const su = await vis(p, '#smp-setuptabs button');
    ok('13. Setup holds Trailers, Locations and Calendar', flat(su) === 'Trailers|Locations|Calendar' && (await state(p)).page === 'lg-fleet', su);
    await shot(p, 'logistics-setup-trailers');
    for (const [k, pg] of [['lg-places', 'lg-places'], ['lg-cal', 'lg-cal']]) {
      await p.click(`#smp-setuptabs [data-smp-tab=${k}]`); await w(p);
      const x = await p.evaluate(() => ({ page: S.page, lit: document.querySelector('.topnav .smp-nav[data-smp-nav=setup]').classList.contains('active'), tabs: !!document.getElementById('smp-setuptabs') }));
      ok(`13. Setup opens ${pg === 'lg-cal' ? 'the Calendar' : 'Locations'}, with Setup lit`, x.page === pg && x.lit && x.tabs, x);
      await shot(p, 'logistics-setup-' + (pg === 'lg-cal' ? 'calendar' : 'locations'));
    }
    await p.click('.topnav .smp-nav[data-smp-nav=lg-service]'); await w(p);
    const sv = await p.evaluate(() => { const v = (s) => !!document.querySelector(s)?.offsetParent; return { boxes: v('#v2-repair-link') || v('#v2-repair-wait') || v('#v2-repair-done'), trucks: [...document.querySelectorAll('#app > .grid2')].some((e) => e.offsetParent), tiles: v('#srp-tiles'), web: [...document.querySelectorAll('#app > .ops-list .smp-webreq')].map((r) => ({ name: r.querySelector('strong').innerText, tag: r.querySelector('.smp-webtag')?.innerText, btns: [...r.querySelectorAll('button')].map((b) => b.innerText.trim()) })), tab: document.querySelector('#app > .chiprow.ops-tabs:not(.smp-tabs) button').innerText.replace(/\s+/g, ' '), rows: document.querySelectorAll('#app > .ops-list > .ops-row').length }; });
    ok('15. the website-request boxes and the truck notes are off the Service jobs page', !sv.boxes && !sv.trucks && sv.tiles, sv);
    ok('15. a waiting website request is a row under To review, with Approve and Decline', sv.web.length === 1 && sv.web[0].name === 'Jamie Carter' && /website/.test(sv.web[0].tag || '') && sv.web[0].btns.includes('Approve') && sv.web[0].btns.includes('Decline'), sv.web);
    ok('15. the To review count includes it', sv.tab === 'To review 3' && sv.rows === 3, [sv.tab, sv.rows]);
    await shot(p, 'logistics-service-jobs');
    await p.click('#app .smp-webreq button:has-text("Approve")'); await w(p, 600);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.modal button')].find((x) => /^(Approve|Yes|Make)/.test(x.innerText.trim())); if (b) b.click(); }); await w(p, 500);
    const ap = await p.evaluate(() => ({ web: document.querySelectorAll('#app .smp-webreq').length, state: V2M.repair.reqs.find((q) => q.name === 'Jamie Carter').state }));
    ok('15. Approve on that row works: the request becomes a service job', ap.state === 'approved' && ap.web === 0, ap);
    await p.evaluate(() => go('lg-drive')); await w(p);
    ok('Logistics keeps Driver’s day', (await state(p)).page === 'lg-drive');
    await p.evaluate(() => go('of-orders')); await w(p);
    ok('Logistics cannot open an Office screen', (await state(p)).page === 'lg-drive');
    await p.context().close();
    const ph = await open('logi', true);
    const t = await vis(ph, '.tabbar > button'); const sp = await state(ph);
    ok('phone: Logistics tab bar is Dispatch, Driver’s day, Service jobs, Setup', flat(t.map((x) => x.replace(/\s+/g, ' '))) === 'Dispatch|Driver’s day|Service jobs|Setup', t);
    ok('phone: Dispatch does not scroll sideways', sp.sw <= sp.iw, sp);
    await shot(ph, 'phone-logistics-dispatch', false);
    await ph.evaluate(() => go('lg-service')); await w(ph);
    const s2 = await state(ph);
    ok('phone: Service jobs does not scroll sideways', s2.sw <= s2.iw, s2);
    await shot(ph, 'phone-logistics-service-jobs', false);
    await ph.context().close();
  }

  /* ---------- G. Driver ---------- */
  {
    const p = await open('driver');
    const s = await state(p);
    ok('14. a Driver lands on Driver’s day', s.page === 'lg-drive' && /Driver/.test(s.h1), s);
    const a = await p.evaluate(() => ({ nav: [...document.querySelectorAll('.topnav > button')].filter((b) => b.offsetParent).length, sides: [...document.querySelectorAll('.sideswitch button')].filter((b) => b.offsetParent).length, ask: !!document.getElementById('srq-askbtn')?.offsetParent, cta: [...document.querySelectorAll('.topcta')].filter((b) => b.offsetParent).length, chip: document.getElementById('smp-chip').innerText }));
    ok('14. a Driver has no menu at all', a.nav === 0 && a.sides === 0 && a.cta === 0, a);
    ok('14. Ask for a repair stays for the Driver', a.ask, a);
    await shot(p, 'driver-drivers-day');
    for (const pg of ['logi', 'lg-loads', 'lg-service', 'lg-fleet', 'office', 'home']) { await p.evaluate((pg) => go(pg), pg); await w(p, 150); }
    ok('14. a Driver cannot open any other screen', (await state(p)).page === 'lg-drive');
    await p.click('#srq-askbtn'); await w(p);
    ok('14. the ask box opens for the Driver', /Ask for a repair/.test(await p.evaluate(() => document.querySelector('.modal')?.innerText || '')));
    await p.context().close();
    const ph = await open('driver', true);
    const sp = await ph.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, bar: !!document.querySelector('.tabbar').offsetParent && getComputedStyle(document.querySelector('.tabbar')).display !== 'none' }));
    ok('phone: the Driver has one screen, no tab bar, and it does not scroll sideways', sp.sw <= sp.iw && !sp.bar, sp);
    await shot(ph, 'phone-driver-drivers-day', false);
    await ph.context().close();
  }

  /* ---------- H. Plant ---------- */
  {
    const p = await open('plant');
    ok('Plant lands on the board', (await state(p)).page === 'prod');
    const a = await p.evaluate(() => ({ nav: [...document.querySelectorAll('.topnav > button')].filter((b) => b.offsetParent).length, tabs: [...document.querySelectorAll('#smp-planttabs button')].map((b) => b.innerText), on: document.querySelector('#smp-planttabs .on').innerText, seg: [...document.querySelectorAll('.smp-seg button')].map((b) => b.innerText + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')), ask: !!document.getElementById('srq-askbtn')?.offsetParent }));
    ok('16. Plant has no menu across the top', a.nav === 0, a);
    ok('16. one page with two tabs, Building and Checking (QC), and a Board or List switch', flat(a.tabs) === 'Building|Checking (QC)' && a.on === 'Building' && flat(a.seg) === 'Board*|List', a);
    await shot(p, 'plant-building-board');
    await p.click('.smp-seg button:has-text("List")'); await w(p);
    const b = await p.evaluate(() => ({ page: S.page, seg: [...document.querySelectorAll('.smp-seg button')].map((x) => x.innerText + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')), rows: document.querySelectorAll('#pr-rows .ops-row').length }));
    ok('16. List shows every building as a list', b.page === 'pr-list' && flat(b.seg) === 'Board|List*' && b.rows > 5, b);
    await shot(p, 'plant-building-list');
    await p.click('#smp-planttabs [data-smp-tab=qc]'); await w(p);
    const c = await p.evaluate(() => ({ page: S.page, on: document.querySelector('#smp-planttabs .on').innerText, sub: [...document.querySelectorAll('#qs-tabs [data-qs-tab]')].map((x) => x.dataset.qsTab), seg: !!document.querySelector('.smp-seg') }));
    ok('16. Checking (QC) opens the buildings to check', c.page === 'qc' && c.on === 'Checking (QC)' && !c.seg, c);
    /* Since the shorter QC side (qc-simple.js): one row of tabs with counts. Report and Change orders sit under More. */
    ok('16. QC’s own pages: rework and final sign-off are one press away; on hold, ready to ship, report and change orders are under More', flat(c.sub) === 'check|rework|sign|hold|ship|report|changes' && await p.locator('#smp-qcsub').count() === 0, c.sub);
    await shot(p, 'plant-checking-qc');
    const subs = [];
    for (const k of ['rework', 'sign', 'report', 'changes']) { if (k === 'report' || k === 'changes') { await p.click('#qs-morebtn'); await w(p, 150); } await p.click(`#qs-tabs [data-qs-tab=${k}]`); await w(p); subs.push(await p.evaluate(() => S.page + ':' + (document.querySelector('#qs-tabs .on[data-qs-tab]')?.dataset.qsTab || '') + ':' + !!document.getElementById('smp-plantbar'))); }
    ok('16. each of them opens, with the two tabs still on top', flat(subs) === 'qc-rework:rework:true|qc-signoff:sign:true|qc-report:report:true|qc-changes:changes:true', subs);
    await shot(p, 'plant-checking-change-orders');
    await p.click('#smp-planttabs [data-smp-tab=build]'); await w(p);
    ok('16. Building goes back to the view last used (the list)', (await state(p)).page === 'pr-list');
    await p.evaluate(() => go('office')); await w(p);
    ok('Plant cannot open an Office screen', (await state(p)).page === 'pr-list');
    await p.context().close();
    const ph = await open('plant', true);
    const sp = await ph.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, bar: getComputedStyle(document.querySelector('.tabbar')).display !== 'none', tabs: document.querySelectorAll('#smp-planttabs button').length }));
    ok('phone: the Plant page has its two tabs, no tab bar, and does not scroll sideways', sp.sw <= sp.iw && !sp.bar && sp.tabs === 2, sp);
    await shot(ph, 'phone-plant-building', false);
    await ph.evaluate(() => smpPlantGo('qc')); await w(ph);
    const s2 = await state(ph);
    ok('phone: Checking (QC) does not scroll sideways', s2.sw <= s2.iw, s2);
    await shot(ph, 'phone-plant-checking-qc', false);
    await ph.context().close();
  }

  ok('no page errors', errors.length === 0, errors);
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
