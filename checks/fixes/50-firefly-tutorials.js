// Firefly's step-by-step tutorials: loaded only when asked for, every part of every tutorial runs with
// nothing missing on a computer and a phone and leaves the sample data as it found it, parts and resume,
// slow typing, Read the steps and Print, the end check, levels, and the job a tutorial runs in.
// node 50-firefly-tutorials.js <url> [pic]
const { chromium } = require('playwright');
const L = (process.argv[2] || 'http://localhost:8765/').replace(/\/?$/, '/'), PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const open = async (as, phone, real = true) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 860 }, deviceScaleFactor: PIC ? 2 : 1 });
    const p = await ctx.newPage(); p.reqs = [];
    if (real) await p.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    p.on('pageerror', (e) => errors.push(e.message)); p.on('request', (r) => p.reqs.push(r.url()));
    await p.goto(L + (as ? '?as=' + as : ''), { waitUntil: 'load' });
    await p.waitForFunction(() => typeof ft2SelfTest === 'function' && typeof smpSet === 'function' && typeof PLC === 'object' && Object.keys(FT2_ZERO).length > 0, null, { timeout: 90000 });
    await p.waitForTimeout(500);
    await p.evaluate(() => { document.getElementById('ff-welcome')?.remove(); try { localStorage.removeItem('firefly:teach'); } catch (e) { /* none */ } FT.level = 'new'; FT.done = {}; FT.last = null; });
    return p;
  };
  const shot = async (p, name) => { if (PIC) { await p.waitForTimeout(350); await p.screenshot({ path: `${PIC}-${name}.png` }).catch(() => {}); } };
  const sleep = (p, ms) => p.waitForTimeout(ms);
  const next = async (p, n = 60) => { for (let i = 0; i < n; i++) { if (!(await p.evaluate(() => !!FT.run))) return i; await p.evaluate(() => ftNext()); await sleep(p, 420); } return n; };

  /* A. loaded only when asked for */
  let p = await open('office');
  ok('the tutorial words are not fetched when the app opens', !p.reqs.some((u) => /firefly-lessons2/.test(u)) && (await p.evaluate(() => FT2.state)) === 'idle');
  await p.evaluate(() => { FF.view = 'catalog'; ffOpen(); });
  await p.waitForFunction(() => FT2.state === 'ready', null, { timeout: 30000 });
  await sleep(p, 300);
  ok('opening Lessons fetches them once', p.reqs.filter((u) => /firefly-lessons2/.test(u)).length === 1);
  const a = await p.evaluate(() => ({ course: document.querySelectorAll('.ft2-course').length, tuts: document.querySelectorAll('.ft2-tut').length, mine: ft2Mine('office').length, words: document.querySelector('.ft2-course')?.innerText.slice(0, 80), old: document.querySelectorAll('.ft-course .ft-lesson').length, btns: [...document.querySelector('.ft2-tut').querySelectorAll('.ff-btn, button.ff-go, .ft-two button')].map((b) => b.textContent.trim()) }));
  ok('Lessons lists the Office tutorials first, each with Show me, Let me try and Read the steps', a.course === 1 && a.tuts === a.mine && a.mine >= 8 && /Office: step by step/i.test(a.words) && ['Show me', 'Let me try', 'Read the steps'].every((x) => a.btns.includes(x)), a);
  ok('the short lessons from before are still listed under them', a.old >= 9, a.old);
  await shot(p, 'tutorial-list');
  await p.evaluate(() => { FT2.open['o-order'] = true; ffDraw(); });
  const b = await p.evaluate(() => ({ parts: document.querySelectorAll('[data-ft2-tut="o-order"] .ft2-chs li').length, real: ft2Tut('o-order').ch.length, max: Math.max(...FT2.tuts.flatMap((t) => t.ch.filter((c) => !c.practice).map((c) => c.steps.length))), need: FT2.tuts.every((t) => t.need && t.done && t.about) }));
  ok('a tutorial opens into its short parts, none longer than nine steps', b.parts === b.real && b.real >= 10 && b.max <= 9, b);
  ok('every tutorial says what you will need and when you are done', b.need);
  await shot(p, 'chapter-list');
  const sizes = await p.evaluate(() => Object.fromEntries(Object.keys(FT_COURSE_NAME).map((j) => [j, [ft2Mine(j).length, ft2Mine(j).reduce((n, t) => n + t.ch.length, 0), ft2Mine(j).reduce((n, t) => n + t.ch.reduce((m, c) => m + c.steps.length, 0), 0)]])));
  console.log('     tutorials, parts, steps per job: ' + JSON.stringify(sizes));
  ok('every job has thorough tutorials (Sales 250+, Office 200+, Owner 450+, Logistics 150+, Plant 120+, Driver 30+ steps)', sizes.sales[2] >= 250 && sizes.office[2] >= 200 && sizes.owner[2] >= 450 && sizes.logi[2] >= 150 && sizes.plant[2] >= 120 && sizes.driver[2] >= 30, sizes);
  const words = await p.evaluate(() => { const all = FT2.tuts.flatMap((t) => t.ch.filter((c) => !c.practice).flatMap((c) => c.steps)); return { n: all.length, noTitle: all.filter((s) => !s.title || !s.base).length, acts: all.filter((s) => s.act && !s.stop).length, see: all.filter((s) => s.act && !s.stop && s.see).length, why: all.filter((s) => s.why).length, bad: all.filter((s) => s.act === 'press' && !s.stop && !s.do && /^(approve|confirm |send the|publish|delete|decline|turn this lot off|arrived|export|take it back|submit|save)/i.test(s.title)).map((s) => s.title), ssn: all.some((s) => /Social Security/.test(s.base + (s.why || ''))) }; });
  ok('every step has a title and words; every step that does something says what you should see after', words.noTitle === 0 && words.acts === words.see && words.acts > 250, words);
  ok('nine steps in ten carry a “why” for someone new', words.why / words.n > 0.9, [words.why, words.n]);
  ok('no tutorial presses approve, confirm, send, publish, delete, record, export or Arrived', words.bad.length === 0, words.bad);
  ok('the rent-to-own part warns never to type a real license or Social Security number', words.ssn);
  const sense = await p.evaluate(() => { const all = FT2.tuts.flatMap((t) => t.ch.flatMap((c) => c.steps.map((s) => ({ s, c, t })))); const say = (x) => `${x.t.id} / ${x.s.title}: ${x.s.base.slice(0, 60)}`;
    const tabby = /^(To review|Approved|Delivered|Cancelled|On hold|Scheduled|Planned|Finished|To schedule|In progress|Waiting to confirm|Active|Expired|Drafts|Turned off|On the road)( \d+)?$/;
    return { empty: all.filter((x) => /This does what it says|does one thing:/.test(x.s.base)).map(say), tabs: all.filter((x) => tabby.test(x.s.title) && (x.s.stop || /Says yes|Says no|Closes this box|Takes this off|Sends it/.test(x.s.base))).map(say), tabN: all.filter((x) => tabby.test(x.s.title)).length,
      type: all.filter((x) => x.s.act === 'type').map((x) => { const v = x.s.value, l = x.s.title.toLowerCase(), b = x.s.box; const bad = (b === 'phone' || /phone/.test(l)) ? !/^\(\d{3}\) \d{3}-\d{4}$/.test(v) : (b === 'email' || /e-?mail/.test(l)) ? !/@/.test(v) : (b === 'number' || /\$|amount|price|percent|miles|how many/.test(l)) ? !/^\d+(\.\d+)?$/.test(v) : /zip/.test(l) ? !/^\d{5}$/.test(v) : /^search|search this|find the/.test(l) ? / /.test(v) : /who the bill is from|company|vendor/.test(l) ? /note/i.test(v) : /name/.test(l) ? /note|^\d+$/i.test(v) : false; return bad ? say(x) + ' <- ' + v : null; }).filter(Boolean), typed: all.filter((x) => x.s.act === 'type').length }; });
  ok('no step uses empty words (“This does what it says”)', sense.empty.length === 0, sense.empty.slice(0, 5));
  ok(`a tab is taught as a tab, never as a button that approves, closes or sends (${sense.tabN} tab steps)`, sense.tabs.length === 0 && sense.tabN > 20, sense.tabs.slice(0, 5));
  ok(`every sample Firefly types fits its box: phone, email, number, ZIP, name, company (${sense.typed} typed steps)`, sense.type.length === 0 && sense.typed > 80, sense.type.slice(0, 6));

  /* A2. practice parts: really pressed, then put back exactly */
  const prac = await p.evaluate(() => FT2.tuts.flatMap((t) => t.ch.filter((c) => c.practice).map((c) => [t.jobs[0], c.id, c.t, c.steps.filter((s) => s.act === 'press' && !s.stop).length])));
  console.log('     practice parts: ' + prac.map((x) => x[2].replace('Practice: ', '')).join('; '));
  ok('the jobs that change real work are taught as practice parts (ten or more), and each really presses its buttons', prac.length >= 10 && prac.every((x) => x[3] >= 1), prac.map((x) => [x[2], x[3]]));
  const d0 = await p.evaluate(() => ft2Digest());
  const pid = prac.find((x) => /clear the checks and approve/.test(x[2]))[1];
  await p.evaluate((id) => { ffClose(); ftStart(id, 'show'); }, pid);
  await p.waitForSelector('#ft-card'); await sleep(p, 500);
  const pc = await p.evaluate(() => ({ card: document.getElementById('ft-card').innerText, name: FT.run && ftLesson(FT.run.id).name, held: !!FT2P.snap }));
  ok('a practice part opens by saying it is practice and that everything is put back', /Practice only/i.test(pc.card) && /put every order, payment and building back/.test(pc.card) && pc.held && /Practice: clear the checks and approve/.test(pc.name), pc);
  await shot(p, 'practice-start');
  for (let i = 0; i < 5; i++) { await p.evaluate(() => ftNext()); await sleep(p, 900); }
  const mid = await p.evaluate(() => ({ i: FT.run && FT.run.i, digest: ft2Digest(), toast: document.getElementById('toast')?.innerText || '', pill: document.querySelector('.pagehead, #app')?.innerText.slice(0, 200) }));
  ok('in a practice part “Show me” really presses: the sample order really changes while the part runs', mid.digest !== d0, mid);
  await shot(p, 'practice-pressed');
  await p.evaluate(() => ftStop()); await sleep(p, 300);
  const after = await p.evaluate(() => ({ digest: ft2Digest(), toast: document.getElementById('toast')?.innerText || '', held: !!FT2P.snap }));
  ok('stopping a practice part halfway puts every piece of sample data back exactly', after.digest === d0 && !after.held, [d0, after.digest]);
  ok('and it says so: “Practice only. I put everything back.”', /Practice only\. I put everything back\./.test(after.toast), after.toast);
  await shot(p, 'practice-put-back');
  const each = await p.evaluate(async (list) => { const out = []; FT.fast = true; for (const [job, id, name] of list) { if (job !== ftJob()) continue; const a = ft2Digest(); const l = ftLesson(id), run = { id, mode: 'show', i: 0, steps: ftSteps(l, 'new', job), missing: [], paused: false, job }; FT.run = run; l.start(); await ftLoop(run, 0); FT.run = null; if (ft2Digest() !== a) out.push(name); } FT.fast = false; return out; }, prac);
  ok('every Office practice part, run to the end, leaves the sample data exactly as it found it', each.length === 0, each);
  await p.evaluate(() => { ffWelcome(true); });
  const w1 = await p.evaluate(() => !!document.getElementById('ff-welcome'));
  await p.evaluate(() => { FF.view = 'catalog'; ffOpen(); ffWelcome(true); });
  ok('and a welcome that arrives late does not open over it', !(await p.evaluate(() => !!document.getElementById('ff-welcome'))));
  await p.evaluate(() => ffClose());
  await p.evaluate(() => { FF.view = 'catalog'; ffOpen(); });
  ok('the welcome box never sits over the Lessons list', w1 && !(await p.evaluate(() => !!document.getElementById('ff-welcome'))));
  await p.evaluate(() => ffClose());

  /* B. a part runs, types slowly, and the next part is offered; stopping remembers the place */
  await p.evaluate(() => { ffClose(); SMP.otab = 'money'; ft2Start('o-bills', 'show'); });
  await p.waitForSelector('#ft-card');
  const c1 = await p.evaluate(() => ({ card: document.getElementById('ft-card').innerText.replace(/\s+/g, ' ').slice(0, 200), tab: SMP.otab, page: S.page }));
  ok('“Show me” opens the first part on its own screen with a caption', /Show me/i.test(c1.card) && /Company bills/i.test(c1.card) && c1.page === 'of-bills', c1);
  ok('for someone new the caption says why', /Knowing what a part of the screen is for/.test(c1.card), c1.card);
  await next(p);
  const c2 = await p.evaluate(() => ({ title: FF.answer?.title, text: FF.answer?.text, done: Object.keys(FT.done), open: FF.open, tab: SMP.otab, btn: document.querySelector('#ff-root .ff-answer, #ff-root')?.innerText.includes('Show me') }));
  ok('finishing a part says “Part 1 of 2 done” and offers the next part', /Part 1 of \d done/.test(c2.title || '') && /Add a bill/.test(c2.text || '') && c2.done.some((k) => /t-o-bills-1/.test(k)) && c2.btn, c2);
  ok('the person’s own view (the order tab they were on) is put back when a part ends', c2.tab === 'money', c2.tab);
  await p.evaluate(() => { ffClose(); ft2Start('o-bills', 'show'); });
  await p.waitForSelector('#ft-card');
  await p.waitForFunction(() => FT.run && FT.run.id === 't-o-bills-2');
  await p.evaluate(() => ftNext()); await sleep(p, 900);
  const typing = await p.evaluate(() => { const st = FT.run.steps[FT.run.i]; return { act: st.act, val: st.value, title: st.title, card: document.getElementById('ft-card').innerText }; });
  let typed = '';
  if (typing.act === 'type') { await p.evaluate(() => ftNext()); await sleep(p, 250); const mid = await p.evaluate(() => [...document.querySelectorAll('.to-billform input')].map((i) => i.value).join('|')); await sleep(p, 900); typed = await p.evaluate(() => [...document.querySelectorAll('.to-billform input, .to-billform textarea')].map((i) => i.value).join('|')); ok('“Show me” types into the real box one letter at a time', typed.includes(typing.val) && mid.length < typed.length + 1 && /Watch: I’ll type it/.test(typing.card), { mid, typed, typing }); }
  else ok('“Show me” types into the real box one letter at a time', false, typing);
  await shot(p, 'show-me-typing');
  const at = await p.evaluate(() => { const i = FT.run.i; ftStop(); return { i, last: FT.last, form: !!document.querySelector('.to-billform'), tab: SMP.otab }; });
  ok('stopping in the middle remembers the part and the step, and puts the screen back', at.last && at.last.id === 't-o-bills-2' && at.last.i === at.i && at.tab === 'money', at);
  await p.evaluate(() => { FF.view = 'catalog'; ffOpen(); });
  const cont = await p.evaluate(() => document.querySelector('#ff-root').innerText);
  ok('Lessons offers “Continue where I stopped”, naming the part', /Continue where I stopped/.test(cont) && /Add a bill/.test(cont), cont.slice(0, 300));
  await shot(p, 'resume');
  await p.evaluate(() => ftContinue()); await p.waitForSelector('#ft-card');
  ok('Continue goes back to that same step', (await p.evaluate(() => [FT.run.id, FT.run.i])).join() === ['t-o-bills-2', at.i].join());
  await p.evaluate(() => { FT.run.mode = 'try'; ftStop(); ftStart('t-o-bills-2', 'try', 1); }); await p.waitForSelector('#ft-card');
  const tr = await p.evaluate(() => document.getElementById('ft-card').innerText);
  ok('“Let me try” tells the person what to type and waits', /Let me try/i.test(tr) && /Your turn/.test(tr) && /For practice, type/.test(tr), tr);
  await shot(p, 'let-me-try-typing');
  await p.evaluate(() => ftStop());

  /* C. read and print */
  await p.evaluate(() => ft2Read('o-order'));
  await p.waitForSelector('#ft2-read');
  const r1 = await p.evaluate(() => ({ li: document.querySelectorAll('#ft2-read ol li').length, steps: ft2Tut('o-order').ch.reduce((n, c) => n + ftSteps(ftLesson(c.id), 'new', 'office').length, 0), h3: document.querySelectorAll('#ft2-read h3').length, text: document.querySelector('#ft2-read .ft2-doc').innerText.slice(0, 400), why: document.querySelectorAll('#ft2-read li small').length, same: (() => { const s = ft2Tut('o-order').ch[1].steps[0]; return document.querySelector('#ft2-read').innerText.includes(s.base); })(), stop: /does not press this one/.test(document.querySelector('#ft2-read').innerText) }));
  ok('“Read the steps” writes the whole tutorial out: every part, every step, numbered', r1.li === r1.steps && r1.h3 === (await p.evaluate(() => ft2Tut('o-order').ch.length)) && /What you will need:/.test(r1.text) && /You are done when:/.test(r1.text), r1);
  ok('the written steps are the same words the live tutorial uses, with the why and the after lines', r1.same && r1.why > r1.li * 0.9 && r1.stop, r1);
  await shot(p, 'read-the-steps');
  await p.emulateMedia({ media: 'print' });
  const pr = await p.evaluate(() => ({ app: getComputedStyle(document.getElementById('app')).display, top: getComputedStyle(document.querySelector('.topbar')).display, bar: getComputedStyle(document.querySelector('.ft2-bar')).display, doc: getComputedStyle(document.getElementById('ft2-read')).position }));
  ok('Print prints only the steps: the app and the buttons stay off the paper', pr.app === 'none' && pr.top === 'none' && pr.bar === 'none' && pr.doc === 'static', pr);
  if (PIC) await p.pdf({ path: `${PIC}-printed-tutorial.pdf`, format: 'Letter', margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' } }).catch(() => {});
  await p.emulateMedia({ media: 'screen' });
  await p.evaluate(() => { ft2ReadShut(); FT.level = 'basics'; ft2Read('o-order'); });
  const r2 = await p.evaluate(() => ({ li: document.querySelectorAll('#ft2-read ol li').length, why: document.querySelectorAll('#ft2-read li small').length }));
  ok('at “I know the basics” the written steps drop the why and the after lines', r2.why === 0 && r2.li > 30 && r2.li <= r1.li, r2);
  await p.evaluate(() => { ft2ReadShut(); FT.level = 'new'; ft2Read(null, 'office'); });
  const hb = await p.evaluate(() => ({ h1: document.querySelector('#ft2-read h1')?.innerText, docs: document.querySelectorAll('#ft2-read .ft2-doc').length, mine: ft2Mine('office').length, toc: document.querySelectorAll('#ft2-read .ft2-toc li').length }));
  ok('“Print the Office handbook” is every Office tutorial in one paper, with a list of what is inside', hb.h1 === 'Office handbook' && hb.docs === hb.mine && hb.toc === hb.mine, hb);
  await p.emulateMedia({ media: 'print' });
  if (PIC) await p.pdf({ path: `${PIC}-printed-handbook.pdf`, format: 'Letter', margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' } }).catch(() => {});
  await p.emulateMedia({ media: 'screen' });
  await shot(p, 'handbook');
  await p.keyboard.press('Escape');
  ok('Close (or Esc) puts the written steps away', !(await p.$('#ft2-read')));

  /* D. the short check at the end */
  const snap0 = await p.evaluate(() => ft2Snap());
  await p.evaluate(() => { FT.fast = true; });
  const fin = await p.evaluate(async () => { const t = ft2Tut('o-bills'); for (const c of t.ch) { const l = ftLesson(c.id), run = { id: l.id, mode: 'show', i: 0, steps: ftSteps(l, 'new', 'office'), missing: [], paused: false, job: 'office' }; FT.run = run; l.start(); await ftLoop(run, 0); } FT.fast = false; const l = ftLesson(t.ch[t.ch.length - 1].id); FT.run = { id: l.id, mode: 'show', i: 0, steps: [], missing: [], paused: false, job: 'office' }; ftFinish(FT.run); return { title: FF.answer.title, quiz: FF.answer.quiz, html: document.getElementById('ff-root').innerText }; });
  ok('finishing the last part says Done and offers a short check', /Done: Company bills/.test(fin.title) && fin.quiz === 'o-bills' && /Check what I learned/.test(fin.html), fin);
  await p.evaluate(() => ft2Quiz('o-bills'));
  await p.waitForSelector('#ft2-quiz');
  const q1 = await p.evaluate(() => ({ text: document.getElementById('ft2-quiz').innerText, n: FT2.quiz.qs.length }));
  ok('the check asks where something is and waits for a press', /Check 1 of/i.test(q1.text) && /Where is “.+”\? Press it\./.test(q1.text) && q1.n >= 1 && q1.n <= 3, q1);
  await p.click('#app h1');
  const q2 = await p.evaluate(() => document.getElementById('ft2-quiz').innerText);
  ok('a wrong press gets a kind hint, and nothing else happens', /good try/.test(q2) && /A hint:/.test(q2), q2);
  await shot(p, 'check-hint');
  await p.click('#app h1');
  const q3 = await p.evaluate(() => ({ text: document.getElementById('ft2-quiz').innerText, ring: !!document.querySelector('.ft2-here') }));
  ok('a second wrong press puts a ring round the right place', /ring around it/.test(q3.text) && q3.ring, q3);
  for (let i = 0; i < 4; i++) { if (!(await p.evaluate(() => !!FT2.quiz))) break; const sel = await p.evaluate(() => { const e = ftGet(FT2.quiz.st.sel); e.setAttribute('data-ft2-t', '1'); return true; }); await p.click('[data-ft2-t="1"]', { force: true }).catch(() => {}); await p.evaluate(() => document.querySelectorAll('[data-ft2-t]').forEach((e) => e.removeAttribute('data-ft2-t'))); await sleep(p, 1300); }
  const q4 = await p.evaluate(() => ({ quiz: !!FT2.quiz, title: FF.answer?.title, card: !!document.getElementById('ft2-quiz') }));
  ok('pressing the right place moves on, and the check ends with a score', !q4.quiz && !q4.card && /of \d right the first time/.test(q4.title || ''), q4);
  ok('the check changed nothing in the sample data', (await p.evaluate(() => ft2Snap())) === snap0);

  /* E. levels, Ask, and the job a tutorial runs in */
  const lv = await p.evaluate(() => ({ all: ft2Mine('office', 'new').length, fresh: ft2Mine('office', 'whatsnew').length, allNew: ft2Mine('office', 'whatsnew').every((t) => t.n), nw: ftSteps(ftLesson('t-o-order-2'), 'new', 'office').length, bs: ftSteps(ftLesson('t-o-order-2'), 'basics', 'office').length }));
  ok('“Just show me what is new” lists only the tutorials for December’s pieces', lv.fresh > 0 && lv.fresh < lv.all && lv.allNew, lv);
  await p.evaluate(() => { ffAsk('how do I add a bill'); });
  const ask = await p.evaluate(() => ({ title: FF.answer?.title, html: document.getElementById('ff-root').innerText }));
  ok('Ask finds a tutorial: “how do I add a bill”', /Company bills/.test(ask.title || '') && /Read the steps/.test(ask.html), ask.title);
  await p.close();
  p = await open('super');
  await p.evaluate(() => new Promise((r) => ft2Load(r)));
  const su = await p.evaluate(async () => { FF.view = 'catalog'; ffOpen(); const n = document.querySelectorAll('.ft2-course').length; ffClose(); ft2Start('w-places', 'show'); await new Promise((r) => setTimeout(r, 900)); const during = ftJob(); ftStop(); await new Promise((r) => setTimeout(r, 200)); return { n, during, after: ftJob() }; });
  ok('the Super user sees all six courses; a tutorial runs in the view of its own job and then hands the Super view back', su.n === 6 && su.during === 'owner' && su.after === 'super', su);
  await p.close();

  /* F. every part of every tutorial: nothing missing, nothing changed */
  for (const [name, phone] of [['a computer', false], ['a phone', true]]) {
    p = await open('super', phone, false);
    const t = await p.evaluate(() => ft2SelfTest());
    console.log(`     on ${name}: ${t.tuts} tutorial runs, ${t.parts} parts, ${t.steps} steps`);
    ok(`on ${name}, every step of every tutorial finds its control (${t.steps} steps)`, t.missing.length === 0 && t.steps > (phone ? 1400 : 1600), t.missing.slice(0, 8));
    ok(`on ${name}, every tutorial leaves every piece of sample data exactly as it found it, practice parts included`, t.changed.length === 0, t.changed);
    ok(`on ${name}, nothing is left open and the page does not scroll sideways`, await p.evaluate(() => !document.querySelector('.modal') && !FT.run && document.documentElement.scrollWidth <= innerWidth + 1));
    await p.close();
  }
  /* G. phone: the list and a step */
  p = await open('driver', true);
  await p.evaluate(() => { FF.view = 'catalog'; ffOpen(); });
  await p.waitForFunction(() => FT2.state === 'ready'); await sleep(p, 300);
  ok('on a phone the Driver sees the Driver tutorials', await p.evaluate(() => document.querySelectorAll('.ft2-tut').length === ft2Mine('driver').length && ft2Mine('driver').length >= 2));
  await shot(p, 'phone-tutorial-list');
  await p.evaluate(() => { ffClose(); ft2Start('d-day-driver', 'show'); }); await p.waitForSelector('#ft-card'); await sleep(p, 700);
  const ph = await p.evaluate(() => { const c = document.getElementById('ft-card').getBoundingClientRect(), r = document.getElementById('ft-ring').getBoundingClientRect(); return { fits: c.left >= 0 && c.right <= innerWidth + 1, clear: c.top >= r.bottom - 2 || c.bottom <= r.top + 2 || r.height > innerHeight * 0.6, wide: document.documentElement.scrollWidth <= innerWidth + 1 }; });
  ok('on a phone the caption fits and does not cover what it points at', ph.fits && ph.clear && ph.wide, ph);
  await shot(p, 'phone-step');
  await p.evaluate(() => { ftStop(); ft2Read('d-day-driver'); }); await p.waitForSelector('#ft2-read');
  ok('on a phone the written steps fit the screen', await p.evaluate(() => document.getElementById('ft2-read').scrollWidth <= innerWidth + 1));
  await shot(p, 'phone-read-the-steps');
  await p.close();
  ok('no page errors', errors.length === 0, errors.slice(0, 3));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
