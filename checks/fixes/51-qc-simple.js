// The shorter Plant QC side (qc-simple.js): one list, the failures on Report with pictures, one row of tabs,
// two button names, short rows, plain words for rework and on hold, questions first, one group at a time,
// and a shorter "No". On a computer and on a phone, as Plant and as Super user.
// node 51-qc-simple.js <url> [pic]
const { chromium } = require('playwright');
const L = (process.argv[2] || 'http://localhost:8765/').replace(/\/?$/, '/'), PIC = process.argv[3];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (job, phone) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 900 }, deviceScaleFactor: PIC ? 2 : 1 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${job}${phone ? ' phone' : ''}: ${e.message}`));
    await p.goto(L + '?as=' + job + '#qc', { waitUntil: 'load' });
    await p.waitForFunction(() => typeof QS === 'object' && typeof SMP === 'object' && document.body.hasAttribute('data-job') && !!document.getElementById('qs-tabs'), null, { timeout: 90000 });
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    await p.waitForTimeout(500);
    return p;
  };
  const w = (p, ms = 350) => p.waitForTimeout(ms);
  const shot = async (p, name, full = false) => {
    if (!PIC) return;
    await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; });
    await w(p, 250);
    try { await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: full, timeout: 90000 }); } catch (e) { console.log('     (picture ' + name + ' skipped)'); }
    await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.style.visibility = ''; });
  };
  const text = (p, sel = '#app') => p.evaluate((sel) => (document.querySelector(sel)?.innerText || '').replace(/\s+/g, ' ').trim(), sel);
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const counts = (p) => p.evaluate(() => { const n = (s) => Q.builds.filter((b) => s.includes(qcStatus(b))).length; return { check: n(['Ready for QA', 'In QA']), rework: n(['In rework']), sign: n(['Needs sign-off']), hold: n(['On hold']), ship: n(['Ready to ship']) }; });
  /* Every button on screen that opens a building, by its words. */
  const openers = (p) => p.evaluate(() => [...document.querySelectorAll('#app button[onclick]')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && /^openBuild\(|^Q\.signSerial='[^']*';go\('qc-signoff'\)$/.test(b.getAttribute('onclick')) && !b.closest('.actions'); }).map((b) => b.textContent.trim()));
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#app button, #app a[href], #app input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]), #app select, #app textarea, #app summary')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 43.5 || r.height < 43.5) && !e.closest('svg, model-viewer'); }).map((e) => (e.textContent || e.placeholder || e.id || e.className).trim().slice(0, 30)));
  const sureYes = async (p) => { await w(p, 200); const b = p.locator('.modal button.primary'); if (await b.count()) { await b.first().click(); await w(p, 250); } };

  for (const [job, phone] of [['plant', true], ['super', false], ['plant', false], ['super', true]]) {
    const tag = `${job} ${phone ? 'phone' : 'computer'}:`;
    const p = await open(job, phone);
    const c = await counts(p);

    /* ---------- 1, 3, 4, 5. The daily list ---------- */
    const home = await text(p);
    ok(`${tag} 1 the buildings to check show one time, with no "Work waiting" list`, !/Work waiting|Waiting on the QC check|Waiting on final sign-off/.test(home) && await p.locator('#app .tp-dash').count() === 0 && await p.locator('.qs-row').count() === c.check, { rows: await p.locator('.qs-row').count(), c });
    const serials = await p.locator('.qs-row h3').allInnerTexts();
    ok(`${tag} 1 no building is listed twice`, new Set(serials).size === serials.length && serials.every((s) => home.split(s).length === 2), serials);
    ok(`${tag} 2 the failures table and the open reports are not on the daily page`, !/Failures|Open reports/.test(home) && await p.locator('#app .tp-table').count() === 0);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#qs-tabs > .chipbtn, #qs-tabs .qs-morewrap > .chipbtn')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()));
    ok(`${tag} 3 one row of tabs with counts: To check, Rework, Final sign-off, More`, tabs.length === 4 && tabs[0] === `To check ${c.check}` && tabs[1] === `Rework ${c.rework}` && new RegExp(`^(Final sign-off|Sign-off) ${c.sign}$`).test(tabs[2]) && /^More/.test(tabs[3]), tabs);
    ok(`${tag} 3 the row of status buttons is gone, and there is no second tab row`, await p.locator('.qc-filter .chiprow').count() === 0 && await p.locator('#smp-qcsub').count() === 0 && !/QC status/.test(home));
    const labels = await p.locator('.qs-row .qc-open').allInnerTexts();
    ok(`${tag} 4 every building to check has a yellow "Check" button`, labels.length === c.check && labels.every((t) => t.trim() === 'Check') && await p.locator('.qs-row .qc-open.primary').count() === c.check, labels);
    const rows = await p.evaluate(() => [...document.querySelectorAll('.qs-row')].map((r) => ({ h: Math.round(r.getBoundingClientRect().height), img: !!r.querySelector('.qc-thumb img'), strip: !!r.querySelector('.chev'), line: r.querySelector('.qs-wait')?.innerText || '' })));
    ok(`${tag} 5 short rows with a small picture and no strip of steps`, rows.length > 0 && rows.every((r) => r.img && !r.strip && r.h < 150), rows);
    if (phone) ok(`${tag} 5 about five rows fit on a phone screen`, rows.reduce((t, r) => t + r.h + 8, 0) / rows.length <= 150 && 844 / (rows.reduce((t, r) => t + r.h + 8, 0) / rows.length) >= 5, rows.map((r) => r.h));
    ok(`${tag} 6 a waiting building says how long it has waited`, rows.every((r) => /^(Waiting \d+ days?|Came in today|Check started · \d+ of \d+ answered)$/.test(r.line)) && !/for its QC check/.test(home), rows.map((r) => r.line));
    if (phone) ok(`${tag} the daily page does not scroll sideways and every button is big enough to tap`, (await wide(p)) <= 0 && (await small(p)).length === 0, { wide: await wide(p), small: await small(p) });
    await shot(p, `${job}-${phone ? 'phone' : 'computer'}-list`, !phone);

    /* the picture gets bigger */
    await p.locator('.qs-row .qc-thumb').first().click(); await w(p, 600);
    const big = await p.evaluate(() => { const m = document.querySelector('.modal'); const pic = m?.querySelector('model-viewer, canvas.p3d, .qc-modelbig img'); return m && pic ? Math.round(pic.getBoundingClientRect().width) : 0; });
    ok(`${tag} 5 tapping the small picture opens a bigger one`, big >= 250, big);
    if (job === 'plant') await shot(p, `${phone ? 'phone' : 'computer'}-picture-bigger`);
    await p.evaluate(() => closeModal()); await w(p, 200);

    /* the More menu */
    await p.click('#qs-morebtn'); await w(p, 200);
    const more = await p.evaluate(() => [...document.querySelectorAll('#qs-morelist button')].filter((b) => b.getBoundingClientRect().height > 0).map((b) => b.innerText.replace(/\s+/g, ' ').trim()));
    ok(`${tag} 3 More holds On hold, Ready to ship, Report and Change orders`, more.join('|') === `On hold ${c.hold}|Ready to ship ${c.ship}|Report|Change orders`, more);
    if (job === 'plant' && phone) await shot(p, 'phone-more-menu');
    await p.click('#qs-morelist [data-qs-tab="hold"]'); await w(p);
    const hold = await p.evaluate(() => [...document.querySelectorAll('.qs-row')].map((r) => ({ line: r.querySelector('.qs-wait').innerText, btn: r.querySelector('.qc-open').innerText.trim() })));
    ok(`${tag} 6 an on-hold building says "On hold N days" and why, with a white "Open" button`, hold.length === c.hold && hold.every((h) => /^On hold (under an hour|\d+ (hours?|days?)) · \S/.test(h.line) && h.btn === 'Open'), hold);
    await p.click('#qs-morebtn'); await w(p, 150); await p.click('#qs-morelist [data-qs-tab="ship"]'); await w(p);
    const ship = await p.locator('.qs-row .qc-open').allInnerTexts();
    ok(`${tag} 4 buildings that are ready to ship only have "Open"`, ship.length === c.ship && ship.every((t) => t.trim() === 'Open'), ship);
    await p.click('#qs-tabs [data-qs-tab="check"]'); await w(p);
    await p.fill('#floor-search', 'orb-01848'); await w(p);
    const found = await text(p, '#floorlist');
    ok(`${tag} the search looks at every building, not only the tab that is on`, await p.locator('.qs-row').count() === 1 && /ORB-01848/.test(found) && /In rework/.test(found), found.slice(0, 200));
    await p.fill('#floor-search', ''); await w(p);

    /* ---------- 6. Rework ---------- */
    await p.click('#qs-tabs [data-qs-tab="rework"]'); await w(p);
    const rw = await p.evaluate(() => [...document.querySelectorAll('.qs-row')].map((r) => ({ st: r.dataset.st, line: r.querySelector('.qs-wait').innerText, btn: r.querySelector('.qc-open').innerText.trim(), turn: openRework(build(r.querySelector('.qc-open').getAttribute('onclick').match(/'([^']+)'/)[1])).some((x) => x.step === 1) })));
    const rwText = await text(p);
    ok(`${tag} 6 a building in rework says "In rework" with how long and how many to fix`, rw.filter((r) => r.st === 'In rework').length === c.rework && rw.filter((r) => r.st === 'In rework').every((r) => /^In rework (under an hour|\d+ (hours?|days?)) · (\d+ fixed)?(, )?(\d+ to fix)?/.test(r.line) && /\d/.test(r.line.split('·')[1])) && !/for its QC check/.test(rwText), rw);
    ok(`${tag} 6 on-hold buildings sit under them, in plain words`, rw.filter((r) => r.st === 'On hold').length === c.hold && rw.filter((r) => r.st === 'On hold').every((r) => /^On hold /.test(r.line)), rw);
    ok(`${tag} 4 "Check" only when something is fixed and needs a second look, else "Open"`, rw.filter((r) => r.st === 'In rework').every((r) => r.btn === (r.turn ? 'Check' : 'Open')), rw);
    if (phone) ok(`${tag} Rework does not scroll sideways`, (await wide(p)) <= 0, await wide(p));
    if (job === 'plant' && phone) await shot(p, 'phone-rework');
    const names = new Set(await openers(p));

    /* ---------- final sign-off, change orders ---------- */
    await p.click('#qs-tabs [data-qs-tab="sign"]'); await w(p);
    (await openers(p)).forEach((t) => names.add(t));
    ok(`${tag} Final sign-off still lists its buildings`, await p.locator('.qc-signrow').count() >= c.sign + c.ship && (!phone || (await wide(p)) <= 0));
    await p.click('#qs-morebtn'); await w(p, 150); await p.click('#qs-morelist [data-qs-tab="changes"]'); await w(p);
    (await openers(p)).forEach((t) => names.add(t));
    ok(`${tag} Change orders opens from More, and More shows where you are`, /More: Change orders/.test(await text(p, '#qs-morebtn')) && await p.locator('.changecard').count() > 0);

    /* ---------- 2. Report ---------- */
    await p.click('#qs-morebtn'); await w(p, 150); await p.click('#qs-morelist [data-qs-tab="report"]'); await w(p, 500);
    const rep = await text(p);
    ok(`${tag} 2 the Report screen has the failures and the open reports, and not the waiting lists`, /Failures and open reports/.test(rep) && /Open reports/.test(rep) && /Buildings inspected/.test(rep) && !/Waiting on the QC check|Waiting on final sign-off|Awaiting|on the Buildings screen now/.test(rep), rep.slice(0, 300));
    const frows = await p.evaluate(() => [...document.querySelectorAll('.qs-failtable tbody tr')].map((r) => ({ pic: !!r.querySelector('button.qc-thumb'), img: !!r.querySelector('button.qc-thumb img'), words: r.innerText.replace(/\s+/g, ' ').trim().slice(0, 60) })));
    ok(`${tag} 2 each failure has a small picture of the building`, frows.length === 8 && frows.every((r) => r.pic) && frows.filter((r) => r.img).length >= 6, frows);
    await p.locator('.qs-failtable tbody tr button.qc-thumb').first().click(); await w(p, 600);
    ok(`${tag} 2 tapping a failure's picture makes it bigger`, await p.evaluate(() => { const pic = document.querySelector('.modal model-viewer, .modal canvas.p3d, .modal .qc-modelbig img'); return !!pic && pic.getBoundingClientRect().width >= 250; }));
    if (job === 'plant' && !phone) await shot(p, 'computer-report-picture-bigger');
    await p.evaluate(() => closeModal()); await w(p, 200);
    const oldPic = await p.evaluate(() => { const r = [...document.querySelectorAll('.qs-failtable tbody tr')].find((x) => /SAMPLE-H/.test(x.innerText) && x.querySelector('button.qc-thumb img')); if (!r) return 'no old row with a picture on this page'; r.querySelector('button.qc-thumb').click(); return document.querySelector('.modal')?.innerText || 'no box'; }); await w(p, 300);
    ok(`${tag} 2 an old sample failure shows a picture of the same kind of building, and says so`, /same kind of building/.test(oldPic), oldPic.slice(0, 160));
    await p.evaluate(() => closeModal()); await w(p, 200);
    await p.evaluate(() => { for (const d of document.querySelectorAll('.tp-dash details.tp-fold')) d.open = true; }); await w(p, 300);
    const reports = await p.evaluate(() => [...document.querySelectorAll('#tp-reports .tp-drow')].map((r) => ({ pic: !!r.querySelector('button.qc-thumb'), btn: r.querySelector('button:not(.qc-thumb)').innerText.trim() })));
    ok(`${tag} 2 each open report has a picture too`, reports.length === c.rework && reports.every((r) => r.pic && /^(Check|Open)$/.test(r.btn)), reports);
    (await openers(p)).forEach((t) => names.add(t));
    if (phone) ok(`${tag} Report does not scroll sideways`, (await wide(p)) <= 0, await wide(p));
    if (job === 'plant') { await p.evaluate(() => scrollTo(0, 0)); await shot(p, `${phone ? 'phone' : 'computer'}-report`); }
    ok(`${tag} 4 only "Check" and "Open" open a building, on every QC screen`, [...names].every((t) => t === 'Check' || t === 'Open') && names.size > 0, [...names]);

    if ((job === 'plant' && phone) || (job === 'super' && !phone)) {
      /* ---------- 7. Questions first ---------- */
      await p.click('#qs-tabs [data-qs-tab="check"]'); await w(p);
      const fresh = await p.evaluate(() => Q.builds.filter((b) => qcStatus(b) === 'Ready for QA').map((b) => b.serial));
      const A = fresh[0], B = fresh[1];
      await p.locator(`.qs-row .qc-open[onclick="openBuild('${A}')"]`).click(); await w(p, 600);
      const top = await p.evaluate(() => { const y = document.querySelector('.qc-ans button')?.getBoundingClientRect(), hd = document.getElementById('qs-hd'), d = document.getElementById('qs-details'); return { firstYes: Math.round(y?.top ?? 9999), bottom: Math.round(y?.bottom ?? 9999), screen: innerHeight, hd: hd?.innerText.replace(/\s+/g, ' ').trim(), pic: !!hd?.querySelector('.qc-thumb img'), detailsHidden: d?.hidden, headShown: !!document.querySelector('#app > header.pagehead')?.getBoundingClientRect().height }; });
      ok(`${tag} 7 the first question is on the first screen`, top.bottom < top.screen - 80 && top.firstYes < 620, top);
      ok(`${tag} 7 the top shows the number, the size and model, a small picture and "Building details"`, /^ORB-\d{5} \d+x\d+ /.test(top.hd) && /Building details$/.test(top.hd) && top.pic && top.detailsHidden === true && !top.headShown, top);
      await shot(p, `${phone ? 'phone' : 'computer'}-check-first-screen`);
      await p.click('#qs-detbtn'); await w(p, 250);
      const det = await text(p, '#qs-details');
      ok(`${tag} 7 "Building details" opens the picture, the colors, the build sheet, hold, send back and history`, /Siding/.test(det) && /Build sheet/.test(det) && /Put this building on hold/.test(det) && /History/.test(det) && await p.locator('#qs-details .qc-thumb.big').count() === 1 && /Hide details/.test(await text(p, '#qs-detbtn')), det.slice(0, 300));
      await shot(p, `${phone ? 'phone' : 'computer'}-building-details`);
      await p.click('#qs-detbtn'); await w(p, 200);
      ok(`${tag} 7 and closes again`, await p.evaluate(() => document.getElementById('qs-details').hidden));

      /* ---------- 8. One group at a time ---------- */
      const N = await p.evaluate(() => qsGroups(build(Q.serial)).length);
      const g = () => p.evaluate(() => ({ shown: [...document.querySelectorAll('#app .stack > section.panel')].filter((s) => s.getBoundingClientRect().height > 0).length, title: document.querySelector('.qs-group .panelhead h2')?.innerText.replace(/\s+/g, ' ').trim(), segs: document.querySelectorAll('#qs-prog i').length, cur: [...document.querySelectorAll('#qs-prog i')].findIndex((i) => i.classList.contains('cur')), rest: document.querySelector('.qs-group .qc-rest button')?.innerText.trim(), restFirst: document.querySelector('.qs-group .panelhead')?.nextElementSibling?.classList.contains('qc-rest'), next: document.getElementById('qs-next')?.innerText.trim(), nextCls: document.getElementById('qs-next')?.className, back: !!document.getElementById('qs-back'), bar: document.getElementById('qc-bar')?.innerText.replace(/\s+/g, ' ').trim() }));
      let s = await g();
      ok(`${tag} 8 one group of questions shows, named "group 1 of ${N}"`, s.shown === 1 && new RegExp(`group 1 of ${N}$`).test(s.title) && s.segs === N && s.cur === 0, s);
      ok(`${tag} 8 "Yes to all N" is at the top of the group`, /^Yes to all \d+$/.test(s.rest) && s.restFirst, s);
      ok(`${tag} 8 the bottom bar still counts every question`, /^0 of \d+ answered/.test(s.bar) && /Pass inspection$/.test(s.bar), s.bar);
      const firstName = s.title;
      await p.click('#qs-next'); await w(p);
      s = await g();
      ok(`${tag} 8 "Next" goes to group 2, and "Back" comes back`, new RegExp(`group 2 of ${N}$`).test(s.title) && s.shown === 1 && s.cur === 1 && s.back, s);
      await p.click('#qs-back'); await w(p);
      ok(`${tag} 8 back on group 1`, (await g()).title === firstName);
      await p.click('#qs-prog'); await w(p, 300);
      ok(`${tag} 8 tapping the line lists every group`, await p.locator('.modal .qs-jump button').count() === N);
      if (phone) await shot(p, 'phone-jump-to-a-group');
      await p.locator('.modal .qs-jump button').nth(4).click(); await w(p);
      s = await g();
      ok(`${tag} 8 and jumps to the one you tap`, new RegExp(`group 5 of ${N}$`).test(s.title) && s.cur === 4, s);
      if (phone) { await p.evaluate(() => scrollTo(0, 0)); await shot(p, 'phone-middle-group'); }
      /* Yes to all only fills the ones with no answer */
      const before = await p.evaluate(() => { const b = build(Q.serial), k = qsGroups(b)[4].n, items = CHECK[QC][k].items.filter((i) => !skipReason(b, i)); answer(items[0].id, 'na'); return { first: items[0].id, n: items.length }; }); await w(p);
      s = await g();
      ok(`${tag} 8 after one answer it reads "Yes to the other N"`, s.rest === `Yes to the other ${before.n - 1}`, s.rest);
      await p.click('.qs-group .qc-rest button'); await sureYes(p); await w(p);
      const after = await p.evaluate((id) => { const b = build(Q.serial), a = draftOf(b).answers, g5 = qsGroups(b)[4]; return { kept: a[id].r, left: g5.left, state: g5.state, seg: document.querySelectorAll('#qs-prog i')[4].className, next: document.getElementById('qs-next')?.className }; }, before.first);
      ok(`${tag} 8 it fills only the ones with no answer, and the group turns green`, after.kept === 'na' && after.left === 0 && after.state === 'done' && /done/.test(after.seg) && /primary/.test(after.next || ''), after);
      if (phone) ok(`${tag} a building's check does not scroll sideways and every button is big enough to tap`, (await wide(p)) <= 0 && (await small(p)).length === 0, { wide: await wide(p), small: await small(p) });

      /* ---------- 9. A shorter "No" ---------- */
      await p.evaluate(() => qsGo(0)); await w(p);
      const id = await p.evaluate(() => document.querySelector('.qs-group .qc-item').id.replace('row-', ''));
      await p.click(`#row-${id} .qc-ans button.fail`); await w(p);
      const f = () => p.evaluate((id) => { const row = document.getElementById('row-' + id), vis = (e) => !!e && e.getBoundingClientRect().height > 0, a = draftOf(build(Q.serial)).answers[id]; return { quick: [...row.querySelectorAll('.pp-quick .chipbtn')].filter(vis).map((x) => x.textContent.trim()), kinds: vis(row.querySelector('.qs-kinds')), note: vis(row.querySelector('textarea')), add: vis(row.querySelector('.qs-addnote')), photo: vis(row.querySelector('.qs-photobtn')), photoW: Math.round(row.querySelector('.qs-photobtn')?.getBoundingClientRect().width || 0), formW: Math.round(row.querySelector('.qc-fail').getBoundingClientRect().width), sev: vis(row.querySelector('.tp-sev')), miss: row.querySelector('.qc-missing').textContent, defect: a.defect || null, anote: a.note || '', bar: document.querySelector('#qc-bar button').disabled, barText: document.querySelector('#qc-bar button').innerText.trim() }; }, id);
      let x = await f();
      ok(`${tag} 9 "No" shows the reasons that fit and "Something else", not a second row of problem kinds`, x.quick.length >= 4 && x.quick.length <= 5 && x.quick[x.quick.length - 1] === 'Something else' && !x.kinds, x);
      ok(`${tag} 9 a big "Take photo" button and an "Add a note" link; the note box is closed`, x.photo && x.photoW > x.formW * 0.8 && x.add && !x.note && !x.sev, x);
      ok(`${tag} 9 before a reason is picked, the rule still asks for what is wrong`, /what is wrong|a defect type/.test(x.miss) && x.defect === null, x.miss);
      await shot(p, `${phone ? 'phone' : 'computer'}-no`);
      await p.locator(`#row-${id} .pp-quick .chipbtn`).first().click(); await w(p);
      x = await f();
      const kindsOk = await p.evaluate((d) => QC_CONFIG.defectTypes.includes(d), x.defect);
      ok(`${tag} 9 one tap on a reason fills in the kind of problem and the note`, kindsOk && x.anote === x.quick[0] && !/what is wrong|a defect type|a note/.test(x.miss), x);
      const needPhoto = await p.evaluate((id) => TP.qc.photos && needsPhoto(id), id);
      ok(`${tag} 9 a photo is still asked for where the rules ask for one`, needPhoto ? /a photo/.test(x.miss) : !/a photo/.test(x.miss), { needPhoto, miss: x.miss });
      await p.setInputFiles(`#photo-${id}`, { name: 'no.png', mimeType: 'image/png', buffer: PNG }); await w(p, 600);
      x = await f();
      ok(`${tag} 9 with a reason and a photo, nothing more is needed for this one`, x.miss.trim() === '', x.miss);
      await p.click(`#row-${id} .qs-addnote`); await w(p);
      x = await f();
      ok(`${tag} 9 "Add a note" opens the note box`, x.note && !x.add, x);
      /* something else, on the next question */
      const id2 = await p.evaluate(() => document.querySelectorAll('.qs-group .qc-item')[1].id.replace('row-', ''));
      await p.click(`#row-${id2} .qc-ans button.fail`); await w(p);
      await p.click(`#row-${id2} .qs-else`); await w(p);
      const e = await p.evaluate((id) => { const row = document.getElementById('row-' + id), vis = (el) => !!el && el.getBoundingClientRect().height > 0; return { kinds: [...row.querySelectorAll('.qs-kinds .chipbtn')].filter(vis).length, note: vis(row.querySelector('textarea')), miss: row.querySelector('.qc-missing').textContent }; }, id2);
      ok(`${tag} 9 "Something else" shows the kinds of problem and the note box`, e.kinds >= 3 && e.note && /what is wrong|a defect type/.test(e.miss), e);
      /* the rule holds: every other question answered, this one still without a kind */
      await p.evaluate((skip) => { const b = build(Q.serial), a = draftOf(b).answers; for (const i of itemsFor(b)) if (!a[i.id]?.r && i.id !== skip) a[i.id] = { r: 'pass' }; render(); }, id2); await w(p);
      x = await f();
      ok(`${tag} 9 a "No" with nothing picked cannot be sent to rework`, x.bar === true && x.barText === 'Send to rework', x);
      await p.locator(`#row-${id2} .qs-kinds .chipbtn`).first().click(); await w(p);
      await p.fill(`#note-${id2}`, 'Out by half an inch at the back corner'); await w(p, 200);
      if (await p.evaluate((id) => TP.qc.photos && needsPhoto(id), id2)) { await p.setInputFiles(`#photo-${id2}`, { name: 'no2.png', mimeType: 'image/png', buffer: PNG }); await w(p, 600); }
      x = await f();
      ok(`${tag} 9 with a kind, a note and a photo it can go`, x.bar === false, x);
      await p.click('#qc-bar button'); await w(p, 600);
      const sent = await p.evaluate((serial) => ({ st: qcStatus(build(serial)), rw: Q.rework.filter((r) => r.serial === serial && r.step === 0).map((r) => ({ d: r.defect, n: r.note, ph: !!r.photo })) }), A);
      ok(`${tag} a full check with two "No" answers goes to rework, each with its kind and note`, sent.st === 'In rework' && sent.rw.length === 2 && sent.rw.every((r) => r.d && r.n), sent);
      await p.evaluate(() => go('qc-rework')); await w(p);
      const line = await p.evaluate((serial) => [...document.querySelectorAll('.qs-row')].find((r) => r.querySelector('.qc-open').getAttribute('onclick').includes(`'${serial}'`))?.querySelector('.qs-wait').innerText, A);
      ok(`${tag} and it shows under Rework as "In rework … 2 to fix"`, /^In rework .* · 2 to fix$/.test(line || ''), line);
      ok(`${tag} the Rework tab count went up by one`, new RegExp(`Rework ${c.rework + 1}`).test(await text(p, '#qs-tabs')));

      /* ---------- a full pass, group by group, with the real buttons ---------- */
      await p.click('#qs-tabs [data-qs-tab="check"]'); await w(p);
      await p.locator(`.qs-row .qc-open[onclick="openBuild('${B}')"]`).click(); await w(p, 600);
      const NB = await p.evaluate(() => qsGroups(build(Q.serial)).length);
      let steps = 0;
      for (let k = 0; k < NB; k++) {
        await p.click('.qs-group .qc-rest button'); await sureYes(p); await w(p, 250);
        steps++;
        if (k < NB - 1) { await p.click('#qs-next'); await w(p, 250); }
      }
      const end = await p.evaluate(() => ({ title: document.querySelector('.qs-group .panelhead h2')?.innerText.replace(/\s+/g, ' ').trim(), last: document.querySelector('.qs-last')?.innerText, next: !!document.getElementById('qs-next'), disabled: document.querySelector('#qc-bar button').disabled, bar: document.getElementById('qc-bar').innerText.replace(/\s+/g, ' ').trim(), green: [...document.querySelectorAll('#qs-prog i')].every((i) => i.classList.contains('done')) }));
      ok(`${tag} 8 after the last group every part of the line is green and "Pass inspection" is ready`, steps === NB && new RegExp(`group ${NB} of ${NB}$`).test(end.title) && !end.next && /Every question has an answer/.test(end.last || '') && !end.disabled && /Pass inspection$/.test(end.bar) && end.green, end);
      await shot(p, `${phone ? 'phone' : 'computer'}-last-group-pass`);
      await p.click('#qc-bar button'); await w(p, 600);
      const passed = await p.evaluate((serial) => ({ st: qcStatus(build(serial)), result: build(serial).results[QC]?.result, bulk: (build(serial).results[QC]?.bulk || []).length }), B);
      ok(`${tag} a full pass still works: the building moves to final sign-off`, passed.st === 'Needs sign-off' && passed.result === 'pass' && passed.bulk === NB, passed);
      await p.evaluate(() => go('qc')); await w(p);
      ok(`${tag} the tab counts follow: one fewer to check twice over, one more for final sign-off`, new RegExp(`To check ${c.check - 2}`).test(await text(p, '#qs-tabs')) && new RegExp(`sign-off ${c.sign + 1}`, 'i').test(await text(p, '#qs-tabs')), await text(p, '#qs-tabs'));

      /* a building that is not on its questions keeps the short top and Building details */
      await p.evaluate((serial) => openBuild(serial), B); await w(p, 500);
      ok(`${tag} 7 a passed building has the same short top, and no group line`, await p.locator('#qs-hd').count() === 1 && await p.locator('#qs-prog').count() === 0 && /Inspection passed/.test(await text(p)));
    }
    await p.context().close();
  }

  /* ---------- the older raw mode still shows the screens underneath (the older checks use it) ---------- */
  {
    const p = await open('super', false);
    await p.evaluate(() => { PP.raw = true; go('qc'); }); await w(p, 500);
    ok('raw mode: the older cards and lists are still there underneath', await p.locator('.qc-card .chev').count() > 5 && await p.locator('#qs-tabs').count() === 0 && await p.locator('.qs-row').count() === 0);
    await p.context().close();
  }

  ok('no page errors', errors.length === 0, errors.slice(0, 5));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
