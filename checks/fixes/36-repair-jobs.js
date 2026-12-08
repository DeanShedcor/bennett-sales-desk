// Repair jobs: count tiles, kind of work / who pays / who caused it / total, the sign-off sheet, and the question editor in Office Settings.
// node 36-repair-jobs.js <url> [pic]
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
    await p.waitForFunction(() => typeof SRP === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    return p;
  };
  const shot = async (p, name, full = true) => { if (!PIC) return; await p.waitForTimeout(250); await p.evaluate((top) => { document.getElementById('toast').style.visibility = 'hidden'; if (top) scrollTo(0, 0); }, full); await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: full }); await p.evaluate(() => { document.getElementById('toast').style.visibility = ''; }); };
  const toastText = (p) => p.evaluate(() => document.getElementById('toast').textContent);
  const tiles = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#srp-tiles [data-tile]')].map((t) => [t.dataset.tile, Number(t.querySelector('strong').textContent)])));
  const draw = async (p) => {
    await p.locator('#sf-pad').scrollIntoViewIfNeeded();
    const box = await p.locator('#sf-pad').boundingBox();
    await p.mouse.move(box.x + 30, box.y + box.height * 0.6); await p.mouse.down(); await p.mouse.move(box.x + Math.min(240, box.width - 30), box.y + box.height * 0.35, { steps: 12 }); await p.mouse.up();
  };
  const p = await open(false);

  /* A. count tiles */
  await p.evaluate(() => { LGX.jobTab = 'review'; go('lg-service'); });
  const t0 = await tiles(p);
  const a0 = await p.evaluate(() => ({ words: document.getElementById('srp-tiles').innerText, tabs: [...document.querySelectorAll('.ops-tabs .chipbtn')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()), jobs: LGX.jobs.length, first: document.getElementById('app').innerHTML.indexOf('srp-tiles') < document.getElementById('app').innerHTML.indexOf('ops-tabs') }));
  ok('five counts: open repairs, cleanouts needed, waiting for approval, in progress, finished', t0.repairs === 2 && t0.cleanouts === 1 && t0.approval === 2 && t0.progress === 3 && t0.finished === 0 && /open repairs/.test(a0.words) && /cleanouts needed/.test(a0.words) && /waiting for approval/.test(a0.words) && /in progress/.test(a0.words) && /finished/.test(a0.words), [t0, a0.words]);
  ok('the four tabs are still there, under the counts', a0.tabs.length === 4 && a0.first && /2$/.test(a0.tabs[0]), a0.tabs);
  await shot(p, 'service-jobs');
  await p.locator('#srp-tiles [data-tile=cleanouts]').click();
  const a1 = await p.evaluate(() => ({ tab: LGX.jobTab, rows: [...document.querySelectorAll('.lgx-job')].map((r) => r.innerText), pressed: document.querySelector('#srp-tiles [data-tile=cleanouts]').getAttribute('aria-pressed'), showing: document.getElementById('srp-showing')?.innerText || '', jobs: LGX.jobs.length, tabs: [...document.querySelectorAll('.ops-tabs .ops-n')].map((x) => Number(x.textContent)) }));
  ok('pressing “cleanouts needed” shows only the cleanout, on the tab it is in', a1.tab === 'plan' && a1.rows.length === 1 && /Cleanout/.test(a1.rows[0]) && /fix it up to sell again|Repossessed/.test(a1.rows[0]) && a1.pressed === 'true' && /Showing only: cleanouts needed/.test(a1.showing), a1);
  ok('the tabs count only those jobs, and no job is lost', a1.tabs.join() === '0,1,0,0' && a1.jobs === a0.jobs, a1);
  await p.locator('#srp-tiles .v2-link').click();
  ok('“Show every job” brings them all back', await p.evaluate(() => SRP.tile === null && !document.getElementById('srp-showing') && [...document.querySelectorAll('.ops-tabs .ops-n')].map((x) => Number(x.textContent)).reduce((a, b) => a + b, 0) === LGX.jobs.length));
  await p.locator('#srp-tiles [data-tile=finished]').click();
  ok('a count of zero shows an empty list, not an error', await p.evaluate(() => document.querySelectorAll('.lgx-job').length === 0 && !!document.querySelector('.emptystate') && SRP.tile === 'finished'));
  await p.locator('#srp-tiles [data-tile=finished]').click();
  ok('pressing the same count again turns it off', await p.evaluate(() => SRP.tile === null));

  /* B. on each job: kind of work, who pays, who caused it, total */
  const rows = await p.evaluate(() => { const out = {}; for (const k of ['review', 'plan', 'set']) { LGX.jobTab = k; render(); for (const r of document.querySelectorAll('.lgx-job')) out[r.querySelector('.lg-code').textContent.trim()] = r.innerText; } return out; });
  ok('the warranty job says Repair, who pays (Warranty), who caused it and the total', /Repair/.test(rows['SV-103']) && /Who pays: Warranty/.test(rows['SV-103']) && /Caused by: Builder/.test(rows['SV-103']) && /Total: \$0\.00/.test(rows['SV-103']), rows['SV-103']);
  ok('the taken-back building is a Cleanout the rent-to-own company pays for', /Cleanout/.test(rows['SV-105']) && /Who pays: Rent-to-own company/.test(rows['SV-105']) && /Total: \$150\.00/.test(rows['SV-105']), rows['SV-105']);
  ok('a visit that is neither says “Other visit”, and an unset job says so', /Other visit/.test(rows['SV-101']) && /Who pays: Customer/.test(rows['SV-101']) && /Other visit/.test(rows['SV-102']) && /Who pays: not picked yet/.test(rows['SV-102']) && /Total: not set/.test(rows['SV-102']), [rows['SV-101'], rows['SV-102']]);
  await p.evaluate(() => { LGX.jobTab = 'review'; render(); });
  const row104 = p.locator('.lgx-job', { has: p.locator('.lg-code', { hasText: 'SV-104' }) });
  await row104.locator('[data-act=details]').click();
  const m1 = await p.evaluate(() => ({ text: document.querySelector('.modal').innerText, pays: [...document.getElementById('srp-j-pays').options].map((o) => o.text), cause: [...document.getElementById('srp-j-cause').options].map((o) => o.text), work: [...document.getElementById('srp-j-work').options].map((o) => o.text), now: [document.getElementById('srp-j-work').value, document.getElementById('srp-j-pays').value, document.getElementById('srp-j-cause').value, document.getElementById('srp-j-total').value] }));
  ok('“Job details” offers Repair or Cleanout and the eight who can pay', m1.work.join() === 'Repair,Cleanout,Other visit' && ['Warranty', 'Customer', 'Rent-to-own company', 'Driver', 'Electrician', 'Builder', 'Painter', 'Roofer'].every((x) => m1.pays.includes(x)) && m1.pays.length === 9 && m1.cause.includes('Weather') && m1.cause.includes('Not known yet'), m1);
  ok('it opens with what the job has now', m1.now.join() === 'repair,driver,driver,85', m1.now);
  await p.fill('#srp-j-total', '-5');
  await p.locator('.modal .actions .primary').click();
  ok('a total below zero is refused', /as a number/.test(await toastText(p)) && await p.locator('.modal').count() === 1);
  await p.selectOption('#srp-j-work', 'cleanout');
  await p.selectOption('#srp-j-pays', 'painter');
  await p.selectOption('#srp-j-cause', 'painter');
  await p.fill('#srp-j-total', '60.5');
  await shot(p, 'job-details', false);
  await p.locator('.modal .actions .primary').click();
  const j1 = await p.evaluate(() => { const j = lgxJob('SV-104'); return { work: j.work, billTo: j.billTo, cause: j.cause, total: j.total, log: j.log[j.log.length - 1].text, text: [...document.querySelectorAll('.lgx-job')].find((r) => /SV-104/.test(r.innerText)).innerText }; });
  const t1 = await tiles(p);
  ok('saving changes the job, its row and its history', j1.work === 'cleanout' && j1.billTo === 'painter' && j1.cause === 'painter' && j1.total === 60.5 && /Job details saved/.test(j1.log) && /Cleanout/.test(j1.text) && /Who pays: Painter/.test(j1.text) && /Caused by: Painter/.test(j1.text) && /Total: \$60\.50/.test(j1.text), j1);
  ok('the counts follow: one fewer open repair, one more cleanout', t1.repairs === t0.repairs - 1 && t1.cleanouts === t0.cleanouts + 1 && t1.approval === t0.approval, [t0, t1]);

  /* C. add a repair or a cleanout */
  await p.locator('#srp-tiles button', { hasText: 'Add a repair or cleanout' }).click();
  await p.locator('.modal .actions .primary').click();
  ok('a new job needs to say what needs doing', /Type what needs doing/.test(await toastText(p)) && await p.evaluate((n) => LGX.jobs.length === n, a0.jobs));
  await p.fill('#srp-a-title', 'Replace a cracked window');
  await p.fill('#srp-a-serial', 'SAMPLE-1016-9001');
  await p.fill('#srp-a-cust', 'Jordan Sample');
  await p.selectOption('#srp-a-pays', 'roofer');
  await p.selectOption('#srp-a-cause', 'weather');
  await p.fill('#srp-a-total', '200');
  await shot(p, 'add-job', false);
  await p.locator('.modal .actions .primary').click();
  const j2 = await p.evaluate(() => { const j = LGX.jobs[LGX.jobs.length - 1]; return { n: LGX.jobs.length, title: j.title, queue: j.queue, request: j.request, work: j.work, billTo: j.billTo, cause: j.cause, total: j.total, customer: j.customer, serial: j.serial, tab: LGX.jobTab, shown: [...document.querySelectorAll('.lgx-job')].some((r) => r.innerText.includes(j.id)), id: j.id }; });
  const t2 = await tiles(p);
  ok('“Add a repair or cleanout” makes a repair that waits for a yes', j2.n === a0.jobs + 1 && j2.title === 'Repair: Replace a cracked window' && j2.queue === 'repair' && j2.request === 'pending' && j2.work === 'repair' && j2.billTo === 'roofer' && j2.cause === 'weather' && j2.total === 200 && j2.customer === 'Jordan Sample' && j2.serial === 'SAMPLE-1016-9001' && j2.tab === 'review' && j2.shown, j2);
  ok('the counts go up: open repairs and waiting for approval', t2.repairs === t1.repairs + 1 && t2.approval === t1.approval + 1, [t1, t2]);
  await p.evaluate(() => srpAddForm());
  await p.selectOption('#srp-a-work', 'cleanout');
  await p.fill('#srp-a-title', 'Sweep out and pressure wash');
  await p.locator('.modal .actions .primary').click();
  const j3 = await p.evaluate(() => { const j = LGX.jobs[LGX.jobs.length - 1]; return { title: j.title, work: j.work, queue: j.queue, total: j.total, billTo: j.billTo, id: j.id }; });
  ok('a cleanout can be added the same way, with the money left for later', j3.title === 'Cleanout: Sweep out and pressure wash' && j3.work === 'cleanout' && j3.total === null && j3.billTo === '' && (await tiles(p)).cleanouts === t2.cleanouts + 1, j3);

  /* D. sheet off (the way it starts): a job finishes with no sheet */
  const off = await p.evaluate(() => { const before = SRP.sheet.on; for (let i = 0; i < 5; i++) lgxJobCheckIn('SV-102'); const j = lgxJob('SV-102'); return { before, status: j.status, checkIn: j.checkIn, signoff: j.signoff, modal: !!document.querySelector('.modal') }; });
  ok('the sign-off sheet starts turned off, and a job finishes without it', off.before === false && off.status === 'complete' && off.checkIn === 'complete' && !off.signoff && !off.modal, off);
  ok('the finished count goes up', (await tiles(p)).finished === 1);

  /* E. Office, Settings, Sign-off sheets */
  await p.evaluate(() => go('of-settings'));
  ok('Office settings links to Sign-off sheets', await p.locator('#srp-set-link [data-set="of-set-sheets"]').count() === 1);
  await p.locator('#srp-set-link [data-set="of-set-sheets"]').click();
  const s0 = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1')?.innerText || '', back: document.querySelector('.backlink').innerText, section: adSection(), note: document.querySelector('.v2-note').innerText, happy: [...document.querySelectorAll('#srp-happy-card .srp-qrow')].map((r) => r.innerText.replace(/\s+/g, ' ')), job: document.querySelectorAll('#srp-job-card .srp-qrow').length, on: document.getElementById('srp-sheet-on').checked, sw: document.querySelector('#srp-job-card .v2-switch').innerText }));
  ok('the page opens under Settings with both sheets', s0.page === 'of-set-sheets' && /Sign-off sheets/.test(s0.h1) && /Settings/.test(s0.back) && s0.section === 'settings' && /Preview only/.test(s0.note), s0);
  ok('the delivery sheet starts with three sample questions, each with its place, kind, question and small print', s0.happy.length === 3 && /^1 Is the building where you wanted it\? Yes or no ?Sample ?The driver set it/.test(s0.happy[0]) && /^3 .*Typed answer/.test(s0.happy[2]) && s0.job === 3, s0.happy);
  ok('the repair and cleanout sheet shows as Off', !s0.on && /^Off\./.test(s0.sw.trim()), s0.sw);
  await p.locator('#srp-happy-card .srp-add button').click();
  await p.locator('.modal .actions .primary').click();
  ok('a question needs words', /Type the question/.test(await toastText(p)) && await p.evaluate(() => SRP.happy.length === 3));
  await p.fill('#srp-q-title', 'Was the driver polite and careful?');
  await p.locator('.modal .actions .primary').click();
  ok('the same question twice is refused', /already on the list/.test(await toastText(p)));
  await p.fill('#srp-q-title', 'Did the driver show you how the doors lock?');
  await p.selectOption('#srp-q-kind', 'yn');
  await p.fill('#srp-q-hint', 'You should have two keys.');
  await p.fill('#srp-q-at', '1');
  await shot(p, 'question-box', false);
  await p.locator('.modal .actions .primary').click();
  const s1 = await p.evaluate(() => ({ n: SRP.happy.length, first: SRP.happy[0], row: document.querySelector('#srp-happy-card .srp-qrow').innerText.replace(/\s+/g, ' ') }));
  ok('a new question is added at the place picked', s1.n === 4 && s1.first.title === 'Did the driver show you how the doors lock?' && s1.first.kind === 'yn' && s1.first.hint === 'You should have two keys.' && /^1 Did the driver show you/.test(s1.row) && !/Sample/.test(s1.row), s1);
  await p.locator('#srp-happy-card .srp-qrow').nth(0).locator('[data-act=edit]').click();
  await p.fill('#srp-q-title', 'Did the driver show you how to lock the doors?');
  await p.selectOption('#srp-q-kind', 'text');
  await p.fill('#srp-q-at', '2');
  await p.locator('.modal .actions .primary').click();
  const s2 = await p.evaluate(() => SRP.happy.map((q) => q.title + '|' + q.kind));
  ok('Edit changes the words, the kind and the place', s2.length === 4 && s2[1] === 'Did the driver show you how to lock the doors?|text' && /^Is the building where/.test(s2[0]), s2);
  await p.locator('#srp-happy-card .srp-qrow').nth(1).locator('button', { hasText: 'Up' }).click();
  await p.locator('#srp-happy-card .srp-qrow').nth(0).locator('button', { hasText: 'Down' }).click();
  ok('Up and Down move a question, and the ends are greyed out', await p.evaluate(() => /^Is the building where/.test(SRP.happy[0].title) && /lock the doors/.test(SRP.happy[1].title) && document.querySelector('#srp-happy-card .srp-qrow button[aria-label="Move question 1 up"]').disabled && document.querySelector('#srp-happy-card .srp-qrow:last-child button[aria-label="Move question 4 down"]').disabled));
  await p.locator('#srp-happy-card .srp-qrow').nth(2).locator('[data-act=delete]').click();
  ok('Delete asks first', /Delete this question\?/.test(await p.locator('.modal').innerText()) && await p.evaluate(() => SRP.happy.length === 4));
  await p.locator('.modal .actions .primary').click();
  ok('the question is deleted', await p.evaluate(() => SRP.happy.length === 3 && !SRP.happy.some((q) => /polite/.test(q.title))));
  await p.locator('#srp-sheet-on').check();
  ok('the repair and cleanout sheet can be turned on', await p.evaluate(() => SRP.sheet.on && /^On\./.test(document.querySelector('#srp-job-card .v2-switch').innerText.trim()) && document.getElementById('srp-sheet-on').checked));
  await p.locator('#srp-job-card .srp-add button').click();
  await p.fill('#srp-q-title', 'Does the door open and shut the right way now?');
  await p.fill('#srp-q-hint', 'Try it yourself.');
  await p.fill('#srp-q-at', '1');
  await p.locator('.modal .actions .primary').click();
  ok('the job sheet has its own questions, with a hint', await p.evaluate(() => SRP.sheet.qs.length === 4 && SRP.sheet.qs[0].hint === 'Try it yourself.' && SRP.happy.length === 3));
  await shot(p, 'settings-sheets');

  /* F. sheet on: the customer answers and signs before the job is finished */
  await p.evaluate(() => { for (let i = 0; i < 3; i++) lgxJobCheckIn('SV-101'); LGX.jobTab = 'set'; go('lg-service'); });
  const pre = await p.evaluate(() => ({ checkIn: lgxJob('SV-101').checkIn, status: lgxJob('SV-101').status }));
  const row101 = p.locator('.lgx-job', { has: p.locator('.lg-code', { hasText: 'SV-101' }) });
  await row101.locator('.ops-rowacts .primary').click();
  const f1 = await p.evaluate(() => ({ title: document.querySelector('.modal h2')?.innerText || '', qs: [...document.querySelectorAll('#srp-jobqs .srp-q')].map((q) => q.innerText.replace(/\s+/g, ' ')), pad: !!document.getElementById('sf-pad'), disabled: document.getElementById('sf-sign').disabled, status: lgxJob('SV-101').status, text: document.querySelector('.modal').innerText }));
  ok('at the last step the sign-off sheet opens instead of finishing the job', pre.checkIn === 'on_site' && f1.title === 'Sign-off sheet' && f1.qs.length === 4 && /^1\. Does the door open and shut the right way now\? Try it yourself\. Yes No/.test(f1.qs[0]) && f1.pad && f1.disabled && f1.status === 'in_progress' && /Hand the phone to the customer/.test(f1.text), f1);
  await p.waitForTimeout(400);
  await p.locator('#srp-jobqs .srp-q').nth(0).locator('input[value=Yes]').check();
  await p.locator('#srp-jobqs .srp-q').nth(1).locator('input[value=No]').check();
  await p.locator('#srp-jobqs .srp-q').nth(3).locator('input[type=text]').fill('Thank you for coming so fast');
  await p.fill('#sf-name', 'Casey Whitlow');
  await draw(p);
  await p.check('#sf-agree');
  await shot(p, 'sign-off-sheet', false);
  ok('Sign wakes up once there is a name, a signature and the tick', await p.evaluate(() => !document.getElementById('sf-sign').disabled));
  await p.click('#sf-sign');
  const f2 = await p.evaluate(() => { const j = lgxJob('SV-101'); LGX.jobTab = 'done'; render(); return { status: j.status, checkIn: j.checkIn, so: j.signoff && { name: j.signoff.name, img: /^data:image\/png/.test(j.signoff.img), answers: j.signoff.answers.map((a) => a.answer) }, log: j.log.map((l) => l.text).slice(-2), modal: !!document.querySelector('.modal'), row: [...document.querySelectorAll('.lgx-job')].find((r) => /SV-101/.test(r.innerText))?.innerText || '' }; });
  ok('signing finishes the job and keeps the answers and the signature', f2.status === 'complete' && f2.checkIn === 'complete' && f2.so && f2.so.name === 'Casey Whitlow' && f2.so.img && f2.so.answers.join('|') === 'Yes|No||Thank you for coming so fast' && !f2.modal && /Casey Whitlow signed the sign-off sheet/.test(f2.log.join(' ')), f2);
  ok('the finished job shows “Customer signed the sheet”', /Customer signed the sheet/.test(f2.row) && /See the sign-off sheet/.test(f2.row), f2.row);
  await p.locator('.lgx-job', { has: p.locator('.lg-code', { hasText: 'SV-101' }) }).locator('[data-act=sheet]').click();
  const f3 = await p.evaluate(() => ({ text: document.querySelector('.modal').innerText, img: !!document.querySelector('.modal .srp-signed img') }));
  ok('“See the sign-off sheet” shows each answer and the signature', /Does the door open and shut/.test(f3.text) && /Yes/.test(f3.text) && /No answer/.test(f3.text) && /Thank you for coming so fast/.test(f3.text) && /Signed by Casey Whitlow/.test(f3.text) && f3.img, f3.text);
  await shot(p, 'sheet-view', false);
  await p.evaluate(() => closeModal());
  /* the customer is not there */
  await p.evaluate((id) => { lgxJobApprove(id); lgxJobSet(id, { date: lgAddDays(lgToday(), 1), rigId: 'srv-1', status: 'scheduled' }, 'Scheduled'); for (let i = 0; i < 4; i++) lgxJobCheckIn(id); lgxJobCheckIn(id); }, j2.id);
  ok('the sheet opens for the new repair too', await p.evaluate(() => document.querySelector('.modal h2')?.innerText === 'Sign-off sheet'));
  await p.locator('#srp-nosign button').click();
  await p.locator('#srp-nosign .actions button').click();
  ok('no signature needs a reason', /Type why the customer is not signing/.test(await toastText(p)) && await p.evaluate((id) => lgxJob(id).status !== 'complete', j2.id));
  await p.fill('#srp-why', 'Nobody was home, left a note on the door');
  await p.locator('#srp-nosign .actions button').click();
  const f4 = await p.evaluate((id) => { const j = lgxJob(id); LGX.jobTab = 'done'; render(); return { status: j.status, so: j.signoff, row: [...document.querySelectorAll('.lgx-job')].find((r) => r.innerText.includes(id)).innerText }; }, j2.id);
  ok('with a reason the job is finished and the reason is on the job', f4.status === 'complete' && /Nobody was home/.test(f4.so.skipped) && /Sheet not signed: Nobody was home/.test(f4.row), f4);
  ok('turned off again, the next job finishes with no sheet', await p.evaluate((id) => { SRP.sheet.on = false; lgxJobApprove(id); lgxJobSet(id, { date: lgAddDays(lgToday(), 1), status: 'scheduled' }, 'Scheduled'); for (let i = 0; i < 5; i++) lgxJobCheckIn(id); const j = lgxJob(id), fine = j.status === 'complete' && !j.signoff && !document.querySelector('.modal'); SRP.sheet.on = true; return fine; }, j3.id));

  /* G. the delivery sign-off sheet uses the office's questions */
  await p.evaluate(() => { S.activeSale = 'RAV-5538'; LG.signing = { id: 'H12', i: 0 }; sfReceipt(); });
  const g1 = await p.evaluate(() => ({ qs: [...document.querySelectorAll('#srp-happy .srp-q')].map((q) => q.innerText.replace(/\s+/g, ' ')), before: !!(document.getElementById('srp-happy').compareDocumentPosition(document.querySelector('.modal .sf-signbox')) & 4), head: document.querySelector('#srp-happy h3').innerText, nosign: !!document.getElementById('ssr-nosign') }));
  ok('the delivery receipt asks the office’s questions, in the office’s order, above the signature', g1.qs.length === 3 && /^1\. Is the building where you wanted it\?/.test(g1.qs[0]) && /^2\. Did the driver show you how to lock the doors\?/.test(g1.qs[1]) && g1.before && /questions for the customer/.test(g1.head) && g1.nosign, g1);
  await p.waitForTimeout(400);
  await p.locator('#srp-happy .srp-q').nth(0).locator('input[value=Yes]').check();
  await p.locator('#srp-happy .srp-q').nth(1).locator('input[type=text]').fill('Yes, two keys');
  await draw(p);
  await p.check('#sf-agree');
  await shot(p, 'receipt-questions', false);
  await p.click('#sf-sign');
  const g2 = await p.evaluate(() => { const s = ofSale('RAV-5538'); return { status: s.status, happy: s.happy }; });
  ok('signing delivers the building and keeps the answers on the order', g2.status === 'Delivered' && g2.happy.length === 3 && g2.happy[0].answer === 'Yes' && g2.happy[1].answer === 'Yes, two keys' && g2.happy[2].answer === '', g2);
  await p.evaluate(() => ofOpen('RAV-5538'));
  const g3 = await p.evaluate(() => document.getElementById('srp-order-happy')?.innerText || '');
  ok('the Office order shows what the customer said', /Delivery sign-off sheet/.test(g3) && /Is the building where you wanted it\?/.test(g3) && /Yes, two keys/.test(g3) && /No answer/.test(g3), g3);
  await shot(p, 'order-answers');
  await p.evaluate(() => { S.activeSale = 'LUG-0320'; LG.signing = { id: 'NO-LOAD', i: 0 }; sfReceipt(); });
  await p.waitForTimeout(400);
  await p.locator('#srp-happy .srp-q').nth(0).locator('input[value=No]').check();
  await p.locator('#ssr-nosign button').click();
  await p.fill('#ssr-driver', 'Dale Driver');
  await p.fill('#ssr-why', 'Customer at work, said to leave it');
  await p.locator('#ssr-nosign .actions button').click();
  ok('when the driver signs for the customer the answers are still kept', await p.evaluate(() => { const s = ofSale('LUG-0320'); return s.status === 'Delivered' && s.happy?.[0].answer === 'No' && s.signatures.receipt.driver; }));
  ok('with no questions the receipt has no question box', await p.evaluate(() => { const keep = SRP.happy.splice(0); S.activeSale = 'GRV-0020'; LG.signing = null; sfReceipt(); const none = !document.getElementById('srp-happy') && !!document.getElementById('sf-pad'); closeModal(); SRP.happy.push(...keep); go('lg-service'); return none; }));

  /* H. words, notes, phone */
  const words = await p.evaluate(() => { go('of-set-sheets'); const a = document.getElementById('app').innerText.replace(/Product notes[\s\S]*$/, ''); LGX.jobTab = 'review'; go('lg-service'); return a + document.getElementById('srp-tiles').innerText; });
  ok('plain words on both screens', !/\b(KPI|billed to|RO #|freeform|weight|config|V2|kanban|toggle|payload)\b/i.test(words), words.match(/\b(KPI|billed to|RO #|freeform|weight|config|V2|kanban|toggle|payload)\b/i));
  ok('the product notes name what each control hooks', await p.evaluate(() => { go('of-set-sheets'); const t = document.querySelector('.ops-notes').textContent; return /sfReceipt\(\)/.test(t) && /lgxJobCheckIn\(\)/.test(t) && /still has to accept/.test(t); }));
  const ph = await open(true);
  await ph.evaluate(() => { LGX.jobTab = 'review'; go('lg-service'); });
  ok('phone: Service jobs fits the screen with the five counts', await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1 && document.querySelectorAll('#srp-tiles [data-tile]').length === 5 && document.querySelectorAll('.lgx-job [data-act=details]').length > 0));
  ok('phone: the buttons on a job sit side by side without running into each other', await ph.evaluate(() => [...document.querySelectorAll('.lgx-job')].every((r) => { const bs = [...r.querySelectorAll('.ops-rowacts button')].map((b) => b.getBoundingClientRect()); return bs.every((a, i) => a.right <= innerWidth && a.width >= 100 && bs.every((c, k) => k <= i || c.left >= a.right - 1 || c.top >= a.bottom - 1 || c.bottom <= a.top + 1)); })));
  await shot(ph, 'phone-service-jobs');
  await ph.evaluate(() => { SRP.sheet.on = true; for (let i = 0; i < 3; i++) lgxJobCheckIn('SV-101'); lgxJobCheckIn('SV-101'); });
  ok('phone: the sign-off sheet fits the screen', await ph.evaluate(() => { const m = document.querySelector('.modal'); return !!document.getElementById('srp-jobqs') && m.scrollWidth - m.clientWidth <= 1 && document.documentElement.scrollWidth - innerWidth <= 1; }));
  await ph.waitForTimeout(400);
  await ph.locator('#srp-jobqs .srp-q').nth(0).locator('input[value=Yes]').check();
  await ph.fill('#sf-name', 'Casey Whitlow');
  await draw(ph);
  await shot(ph, 'phone-sign-off', false);
  await ph.evaluate(() => { closeModal(); go('of-set-sheets'); });
  ok('phone: the Sign-off sheets page fits the screen', await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1 && document.querySelectorAll('.srp-qrow').length === 6));
  await shot(ph, 'phone-settings-sheets');
  ok('no page errors', errors.length === 0, errors.slice(0, 3));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
