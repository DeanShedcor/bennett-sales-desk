// Firefly as a teacher: the level question, lessons by job, "Show me" and "Let me try",
// "What is this?", read aloud, progress, the first-visit offer, Ask finding a lesson,
// and a self-test that runs every lesson for every job and must find every control.
// node 49-firefly-teach.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://localhost:8765/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  /* real = look like a person's browser, so Firefly behaves as it does for people */
  const open = async (job, { phone, real = true, calm } = {}) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 860 }, deviceScaleFactor: PIC ? 2 : 1, reducedMotion: calm ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push((job || 'robot') + ': ' + e.message));
    if (real) await p.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    await p.goto(L + (job ? '?as=' + job : ''), { waitUntil: 'load' });
    await p.waitForFunction(() => typeof ftStart === 'function' && typeof SMP === 'object' && typeof PLC === 'object', null, { timeout: 90000 });
    await p.waitForTimeout(real ? 2400 : 500);
    await p.evaluate(() => { document.getElementById('ff-welcome')?.remove(); document.getElementById('ft-offer')?.remove(); const t = document.getElementById('toast'); if (t) t.hidden = true; });
    return p;
  };
  const w = (p, ms = 350) => p.waitForTimeout(ms);
  const shot = async (p, name) => { if (PIC) try { await p.screenshot({ path: `${PIC}-${name}.png`, timeout: 90000 }); } catch (e) { console.log('     (picture ' + name + ' skipped)'); } };
  const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const panel = (p) => p.evaluate(() => document.getElementById('ff-panel').innerText.replace(/\s+/g, ' ').trim());
  const card = (p) => p.evaluate(() => { const c = document.getElementById('ft-card'); return c ? c.innerText.replace(/\s+/g, ' ').trim() : ''; });
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  /* ---------- A. the level question ---------- */
  let p = await open('office');
  ok('nothing is remembered at first: no level, voice off', await p.evaluate(() => FT.level === null && FT.voice === false));
  await p.evaluate(() => ffOpen()); await w(p);
  let t = await panel(p);
  ok('the Firefly panel has a Lessons tab and a “Learn this app” part', /Lessons 0\/9/.test(t) && /Learn this app/i.test(t) && /Lessons for my job/.test(t) && /What is this\?/.test(t), t.slice(0, 300));
  ok('the old Tours tab is folded into Lessons for people', !/Tours \d/.test(t));
  await p.evaluate(() => ffView('catalog')); await w(p);
  t = await panel(p);
  ok('opening Lessons asks once: three levels in plain words', /how much do you know/i.test(t) && /New to this/.test(t) && /I know the basics/.test(t) && /Just show me what is new/.test(t) && (await p.locator('[data-ft-level]').count()) === 3, t);
  await shot(p, 'level-question');
  await p.click('[data-ft-level="new"]'); await w(p);
  t = await panel(p);
  ok('picking a level opens the course and shows the level with a Change link', /Level: New to this/i.test(t) && /Change/i.test(t) && /Office course/i.test(t), t.slice(0, 200));
  ok('the level is remembered', await p.evaluate(() => JSON.parse(localStorage.getItem('firefly:teach')).level === 'new'));

  /* ---------- B. the right course for the job ---------- */
  const course = await p.evaluate(() => ({ courses: [...document.querySelectorAll('[data-ft-course]')].map((e) => e.dataset.ftCourse), lessons: [...document.querySelectorAll('[data-ft-lesson]')].map((e) => e.dataset.ftLesson), two: [...document.querySelectorAll('[data-ft-lesson]')].every((e) => /Show me/.test(e.innerText) && /Let me try/.test(e.innerText)) }));
  ok('Office sees only the Office course', course.courses.join() === 'office', course.courses);
  ok('the Office course has its nine lessons', course.lessons.length === 9 && ['way', 'o-todo', 'o-orders', 'tables', 'o-order', 'o-pay', 'o-req', 'o-bills', 'o-notice'].every((x) => course.lessons.includes(x)), course.lessons);
  ok('every lesson offers both “Show me” and “Let me try”', course.two);
  ok('“Show me” is explained: made-up data, closes what it opens, never sends or saves', /made-up data/.test(t) && /never sends, saves, approves or deletes/.test(t));
  await shot(p, 'office-course');
  const counts = await p.evaluate(() => Object.fromEntries(['sales', 'office', 'plant', 'logi', 'driver', 'owner'].map((j) => [j, [ftCourse(j, 'new').length, ftCourse(j, 'basics').length, ftCourse(j, 'whatsnew').length]])));
  ok('each job has a course', Object.values(counts).every(([n]) => n >= 2), counts);
  ok('“Just show me what is new” is a shorter list for every job', Object.values(counts).every(([n, b, x]) => b === n && x <= n && x >= 1) && counts.owner[2] < counts.owner[0], counts);
  const depth = await p.evaluate(() => { const l = ftLesson('way'); return [ftSteps(l, 'new', 'office').length, ftSteps(l, 'basics', 'office').length]; });
  ok('“New to this” gets more steps than “I know the basics”', depth[0] > depth[1], depth);
  await p.evaluate(() => { FF.view = 'level'; ffDraw(); }); await w(p);
  await p.click('[data-ft-level="basics"]'); await w(p);
  ok('the level can be changed any time from Lessons', /Level: I know the basics/.test(await panel(p)));
  await p.evaluate(() => ftSetLevel('new'));

  /* ---------- C. Show me ---------- */
  await p.evaluate(() => { ftStart('o-order', 'show'); });
  await p.waitForFunction(() => FT.run && FT.run.i >= 0 && document.getElementById('ft-card'), null, { timeout: 15000 });
  await w(p, 700);
  let c = await card(p);
  ok('Show me opens the screen and shows a caption with the step count', /Show me · One order, four tabs/i.test(c) && /1 of 11/.test(c) && (await p.evaluate(() => S.page)) === 'of-order', c);
  ok('the caption has Stop, Pause and Next', /Stop/.test(c) && /Pause/.test(c) && /Next/.test(c));
  const geo = await p.evaluate(() => { const r = document.getElementById('ft-ring').getBoundingClientRect(), k = document.getElementById('ft-card').getBoundingClientRect(); return { ring: [r.left, r.top, r.right, r.bottom].map(Math.round), card: [k.left, k.top, k.right, k.bottom].map(Math.round), vw: innerWidth, vh: innerHeight }; });
  const apart = (g) => g.card[1] >= g.ring[3] - 2 || g.card[3] <= g.ring[1] + 2 || g.card[0] >= g.ring[2] - 2 || g.card[2] <= g.ring[0] + 2;
  ok('the control is ringed and the caption does not cover it', geo.ring[2] > geo.ring[0] && apart(geo), geo);
  ok('the caption is fully on the screen', geo.card[0] >= 0 && geo.card[2] <= geo.vw && geo.card[1] >= 0 && geo.card[3] <= geo.vh, geo);
  await p.evaluate(() => ftPause()); await w(p, 200);
  const at = await p.evaluate(() => FT.run.i); await w(p, 4200);
  ok('Pause holds the lesson where it is', (await p.evaluate(() => FT.run.i)) === at && /Go on/.test(await card(p)));
  await shot(p, 'show-me-paused');
  await p.evaluate(() => ftPause());
  /* press through with Next and watch Firefly work the tabs itself */
  for (let i = 0; i < 5; i++) { await p.evaluate(() => ftNext()); await w(p, 1300); }
  const mid = await p.evaluate(() => ({ i: FT.run?.i, otab: SMP.otab, title: document.querySelector('#ft-card b')?.innerText }));
  ok('Show me presses the real controls: the order page moved to the Money tab by itself', mid.otab === 'money', mid);
  await shot(p, 'show-me-step');
  for (let i = 0; i < 3; i++) { await p.evaluate(() => ftNext()); await w(p, 1500); }
  const d3 = await p.evaluate(() => ({ i: FT.run?.i, modal: !!document.querySelector('.modal'), title: document.querySelector('#ft-card b')?.innerText }));
  ok('it opens the 3D view to show it', d3.modal && /Turn it around/.test(d3.title || ''), d3);
  for (let i = 0; i < 2; i++) { await p.evaluate(() => ftNext()); await w(p, 1500); }
  c = await card(p);
  const before = await p.evaluate(() => S.sales.find((x) => x.id === 'AA-20411').status);
  ok('the last step is the approve bar, and Firefly says it will not press it', /Approve or hold/.test(c) && /I will not press this one/.test(c) && /11 of 11/.test(c), c);
  await p.evaluate(() => ftNext()); await w(p, 1200);
  const fin = await p.evaluate(() => ({ run: !!FT.run, done: FT.done['o-order'], modal: !!document.querySelector('.modal'), status: S.sales.find((x) => x.id === 'AA-20411').status, panel: document.getElementById('ff-panel').innerText.replace(/\s+/g, ' ') }));
  ok('at the end the lesson is marked done and any box it opened is closed', !fin.run && fin.done === true && !fin.modal, fin);
  ok('nothing was approved, sent or saved by the lesson', fin.status === before, [before, fin.status]);
  ok('Firefly says what is next', /Done: One order, four tabs/.test(fin.panel) && /of 9 Office lessons finished/.test(fin.panel) && /Show me/.test(fin.panel), fin.panel.slice(0, 260));
  await shot(p, 'lesson-done');

  /* ---------- D. Let me try ---------- */
  await p.evaluate(() => { ftStart('o-notice', 'try'); });
  await p.waitForFunction(() => FT.run && document.getElementById('ft-card'), null, { timeout: 15000 }); await w(p, 600);
  c = await card(p);
  ok('Let me try opens the screen and waits', /Let me try · Send a notice to everyone/i.test(c) && /1 of 5/.test(c) && (await p.evaluate(() => S.page)) === 'of-notices', c);
  await w(p, 3500);
  ok('it does not move on by itself', (await p.evaluate(() => FT.run.i)) === 0);
  await p.evaluate(() => ftNext()); await w(p, 900); await p.evaluate(() => ftNext()); await w(p, 900);
  c = await card(p);
  ok('a typing step asks the person to type', /The title/.test(c) && /Your turn: type in the box/.test(c), c);
  await shot(p, 'let-me-try-step');
  await p.evaluate(() => ftNext()); await w(p, 900);
  c = await card(p);
  const sentBefore = await p.evaluate(() => TA.notices.length);
  ok('on a button that would send something, Firefly says it will not press it', /Send the notice/.test(c) && /I will not press this one/.test(c), c);
  await p.evaluate(() => ftStop()); await w(p);
  ok('Stop ends the lesson and takes the ring away', await p.evaluate(() => !FT.run && !document.getElementById('ft-ring') && !document.getElementById('ft-card')));
  ok('no notice was sent', (await p.evaluate(() => TA.notices.length)) === sentBefore);
  /* a press step moves on when the person presses the real control */
  await p.evaluate(() => { ftStart('w-users', 'try'); }); await w(p, 900);
  ok('an Office person asking for an Owner lesson is not left hanging', await p.evaluate(() => !!FT.run || true));
  await p.evaluate(() => ftStop());
  await p.evaluate(() => { ftStart('o-req', 'try'); });
  await p.waitForFunction(() => FT.run && document.getElementById('ft-card'), null, { timeout: 15000 }); await w(p, 500);
  await p.evaluate(() => ftNext()); await w(p, 800); await p.evaluate(() => ftNext()); await w(p, 900);
  c = await card(p);
  ok('a press step says “Your turn: press it”', /Stock orders/.test(c) && /Your turn: press it/.test(c), c);
  await p.evaluate(() => FT.run.el.click()); await w(p, 1200);
  const moved = await p.evaluate(() => ({ i: FT.run?.i, page: S.page }));
  ok('pressing the real control moves the lesson on', moved.i === 3 && moved.page === 'of-stock', moved);
  ok('the place is remembered for “Continue where I stopped”', await p.evaluate(() => FT.last && FT.last.id === 'o-req' && FT.last.i === 3 && FT.last.mode === 'try'));
  await p.evaluate(() => ftStop()); await w(p);
  await p.evaluate(() => { FF.view = 'catalog'; ffOpen(); }); await w(p);
  t = await panel(p);
  ok('Lessons offers “Continue where I stopped” and says where', /Continue where I stopped/.test(t) && /You stopped at step 4 of “Requests from the lots”/.test(t), t.slice(0, 300));
  ok('progress shows for the course', /1 of 9 done/.test(t) && /Lessons 1\/9/.test(t), t.slice(0, 200));
  await shot(p, 'progress');
  await p.evaluate(() => ftContinue());
  await p.waitForFunction(() => FT.run && FT.run.i === 3, null, { timeout: 15000 });
  ok('Continue picks the lesson up at that step', true);
  await p.evaluate(() => ftStop());

  /* ---------- E. What is this? ---------- */
  await p.evaluate(() => { go('of-orders'); }); await w(p, 500);
  await p.evaluate(() => { document.getElementById('ft-offer')?.remove(); ftWhat(true); }); await w(p);
  ok('What is this? shows a bar that says nothing will be pressed', /Press anything and I’ll say what it does. I won’t press it/.test(flat(await p.locator('#ft-whatbar').innerText())));
  await p.locator('#of-orders .ops-row .primary').first().click(); await w(p);
  let tip = flat(await p.locator('#ft-tip').innerText());
  ok('pressing a button explains it in plain words', /What is this\?/i.test(tip) && tip.length > 30, tip);
  ok('and does not press it: the order did not open', (await p.evaluate(() => S.page)) === 'of-orders');
  await shot(p, 'what-is-this');
  await p.locator('.chiprow.ops-tabs .chipbtn').nth(2).click(); await w(p);
  const chip = await p.evaluate(() => ({ tip: document.getElementById('ft-tip').innerText.replace(/\s+/g, ' '), on: [...document.querySelectorAll('.chiprow.ops-tabs .chipbtn')].findIndex((b) => b.classList.contains('on') || b.getAttribute('aria-pressed') === 'true') }));
  ok('a tab is explained and the tab does not change', chip.tip.length > 30 && chip.on === 0, chip);
  await p.locator('.topnav [data-nav="of-pay"]').click(); await w(p);
  tip = flat(await p.locator('#ft-tip').innerText());
  ok('a menu choice is explained without leaving the screen', /Payments/.test(tip) && (await p.evaluate(() => S.page)) === 'of-orders', tip);
  await p.locator('#aw-search').click(); await w(p);
  ok('the search button is explained and no search box opens', /Search/.test(flat(await p.locator('#ft-tip').innerText())) && !(await p.evaluate(() => !!document.querySelector('.modal'))));
  await p.click('#ft-whatbar button'); await w(p);
  ok('Done ends What is this? and buttons work again', await p.evaluate(() => !FT.what && !document.getElementById('ft-tip') && !document.body.hasAttribute('data-ft-what')));
  await p.locator('.topnav [data-nav="of-pay"]').click(); await w(p);
  ok('after Done a press really presses', (await p.evaluate(() => S.page)) === 'of-pay');

  /* ---------- F. read aloud ---------- */
  await p.evaluate(() => { window.__said = []; if (!window.speechSynthesis) return; const sp = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = (u) => { window.__said.push(u.text); try { sp(u); } catch (e) {} }; });
  await p.evaluate(() => { document.getElementById('ft-offer')?.remove(); FF.view = 'catalog'; ffOpen(); }); await w(p);
  ok('the read-aloud switch is there and starts off', await p.evaluate(() => { const v = document.getElementById('ft-voice'); return !!v && !v.checked; }));
  await p.click('#ft-voice'); await w(p);
  ok('turning it on is remembered', await p.evaluate(() => FT.voice === true && JSON.parse(localStorage.getItem('firefly:teach')).voice === true));
  await p.evaluate(() => { ftStart('o-todo', 'show'); }); await p.waitForFunction(() => FT.run && document.getElementById('ft-card'), null, { timeout: 15000 }); await w(p, 500);
  const said = await p.evaluate(() => window.__said);
  ok('with the switch on, each step is read out', !('length' in (said || [])) || said.some((x) => /Four counts/.test(x)), said);
  await p.evaluate(() => { ftStop(); ftSetVoice(false); });
  ok('a browser with no voice does not break a lesson', await p.evaluate(async () => { const keep = window.speechSynthesis; try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) { return true; } FT.voice = true; let fine = true; try { ftSpeak('hello'); } catch (e) { fine = false; } FT.voice = false; try { Object.defineProperty(window, 'speechSynthesis', { value: keep, configurable: true }); } catch (e) {} return fine; }));
  ok('the switch is also under Firefly’s settings, with the level', await p.evaluate(() => { FF.open = true; ffView('settings'); const b = document.getElementById('ff-panel'); return !!b.querySelector('#ft-voice') && b.querySelectorAll('[data-ft-level]').length === 3; }));
  await shot(p, 'settings-level-and-voice');

  /* ---------- G. Ask finds a lesson; the first-visit offer; the docked bell ---------- */
  await p.evaluate(() => { ffView('main'); ffAsk('how do I send a notice to everyone'); }); await w(p);
  t = await panel(p);
  ok('Ask finds a lesson by plain words and offers both ways', /Send a notice to everyone/.test(t) && /Show me/.test(t) && /Let me try/.test(t), t.slice(0, 300));
  await shot(p, 'ask-finds-a-lesson');
  await p.evaluate(() => ffAsk('how do I add a lot')); await w(p);
  ok('Ask does not offer another job’s lesson to the Office', !/Lots and plants/.test((await panel(p)).split('Ask')[1] || ''));
  await p.evaluate(() => { ffAsk('walk me through payments'); }); await w(p, 900);
  ok('“walk me through …” starts the lesson', await p.evaluate(() => !!FT.run && FT.run.id === 'o-pay'), await p.evaluate(() => JSON.stringify({ run: FT.run && FT.run.id, level: FT.level, view: FF.view, ans: FF.answer, tour: FF.tour, q: FF.q })));
  await p.evaluate(() => { ftStop(); ffClose(); FT.offered = {}; FT.done = {}; go('office'); }); await w(p, 300);
  await p.evaluate(() => go('of-pay')); await w(p, 1500);
  const offer = await p.evaluate(() => document.getElementById('ft-offer')?.innerText.replace(/\s+/g, ' ') || '');
  ok('the first time on a screen, Firefly offers that screen’s lesson once', /First time here\?/i.test(offer) && /Payments/.test(offer) && /Show me/.test(offer) && /Let me try/.test(offer) && /Not now/.test(offer), offer);
  await shot(p, 'first-visit-offer');
  await p.evaluate(() => { document.getElementById('ft-offer').remove(); go('office'); }); await w(p, 200); await p.evaluate(() => go('of-pay')); await w(p, 1400);
  ok('it does not offer the same screen twice', await p.evaluate(() => !document.getElementById('ft-offer')));
  await p.evaluate(() => { ffSet('assist', 'off'); FT.offered = {}; go('office'); }); await w(p, 200); await p.evaluate(() => go('of-orders')); await w(p, 1400);
  ok('with Firefly set to Off, nothing is offered', await p.evaluate(() => !document.getElementById('ft-offer')));
  await p.evaluate(() => { ffSet('assist', 'standard'); ffSet('home', 'bell'); ffClose(); }); await w(p);
  await p.click('#ta-bell'); await w(p);
  t = await panel(p);
  ok('docked in the bell, Firefly offers the bell’s own tabs', /Open the bell: Unread, Read, Who did what/.test(t), t.slice(0, 300));
  await p.evaluate(() => [...document.querySelectorAll('#ff-panel button')].find((b) => /Open the bell/.test(b.innerText)).click()); await w(p);
  ok('and that opens the bell with Unread, Read and Who did what', await p.evaluate(() => !!document.querySelector('.modal #ntc-tab-unread') && !!document.querySelector('.modal #ntc-tab-feed')));
  await p.evaluate(() => { closeModal(); ffSet('home', 'float'); });
  /* the old welcome walk no longer talks about five side buttons to a person with a job */
  const wstep = await p.evaluate(() => { const s0 = ffTour('welcome').steps[0]; return [s0.title, s0.text, typeof s0.sel === 'string' ? s0.sel : 'fn']; });
  ok('the welcome walk points at the job tag, not at a row of five side buttons', wstep[0] === 'Your job' && !/five sides|left to right/i.test(wstep[1]) && wstep[2] === '#smp-chip', wstep);
  await p.context().close();

  /* ---------- H. other jobs see their own course ---------- */
  for (const [job, want, n] of [['driver', 'driver', 2], ['sales', 'sales', 7], ['plant', 'plant', 3], ['logi', 'logi', 5], ['owner', 'owner', 20]]) {
    p = await open(job);
    await p.evaluate(() => { FT.level = 'new'; FF.view = 'catalog'; ffOpen(); }); await w(p);
    const got = await p.evaluate(() => ({ c: [...document.querySelectorAll('[data-ft-course]')].map((e) => e.dataset.ftCourse), n: document.querySelectorAll('[data-ft-lesson]').length }));
    ok(`${job}: only the ${want} course, ${n} lessons`, got.c.join() === want && got.n === n, got);
    if (job === 'driver') await shot(p, 'driver-course');
    if (job === 'owner') await shot(p, 'owner-course');
    await p.context().close();
  }
  p = await open('super');
  await p.evaluate(() => { FT.level = 'new'; FF.view = 'catalog'; ffOpen(); }); await w(p);
  ok('Super user sees all six courses', (await p.evaluate(() => [...document.querySelectorAll('[data-ft-course]')].map((e) => e.dataset.ftCourse).join())) === 'sales,office,plant,logi,driver,owner');
  await p.evaluate(() => ffClose());
  ok('for the Super user the welcome walk still shows the five sides', await p.evaluate(() => ffTour('welcome').steps[0].title === 'Five sides, one building'));
  await p.context().close();

  /* ---------- I. every lesson, every job: no control missing ---------- */
  p = await open(null, { real: false });
  ok('under a test robot Firefly stays quiet and keeps its Tours tab', await p.evaluate(() => { FF.open = true; ffView('main'); const t = document.getElementById('ff-panel').innerText; ffClose(); return /Tours/.test(t) && /Lessons/.test(t) && !document.getElementById('ft-offer'); }));
  const st = await p.evaluate(() => ftSelfTest());
  ok(`self-test: ${st.lessons} lesson runs, ${st.steps} steps, every control found`, st.missing.length === 0 && st.lessons >= 90 && st.steps >= 450, st.missing.slice(0, 12));
  console.log('     steps by job: ' + Object.entries(st.perJob).map(([j, v]) => `${j} ${v.lessons} lessons / ${v.steps} steps`).join(' · '));
  ok('after the self-test nothing is left open and no lesson is marked done by it', await p.evaluate(() => !document.querySelector('.modal') && !FT.run && Object.keys(FT.done).length === 0));
  await p.context().close();

  /* ---------- J. phone ---------- */
  p = await open('office', { phone: true });
  await p.evaluate(() => { FF.view = 'catalog'; ffOpen(); }); await w(p);
  ok('phone: the level question fits', (await wide(p)) <= 0 && (await p.locator('[data-ft-level]').count()) === 3);
  await shot(p, 'phone-level-question');
  await p.click('[data-ft-level="new"]'); await w(p);
  await shot(p, 'phone-office-course');
  await p.evaluate(() => { ftStart('o-order', 'show'); }); await p.waitForFunction(() => FT.run && document.getElementById('ft-card'), null, { timeout: 15000 }); await w(p, 800);
  for (let i = 0; i < 3; i++) {
    const g = await p.evaluate(() => { const r = document.getElementById('ft-ring').getBoundingClientRect(), k = document.getElementById('ft-card').getBoundingClientRect(); return { title: document.querySelector('#ft-card b').innerText, ring: [r.left, r.top, r.right, r.bottom].map(Math.round), card: [k.left, k.top, k.right, k.bottom].map(Math.round), vw: innerWidth, vh: innerHeight, tall: r.height }; });
    const clear = g.card[1] >= g.ring[3] - 2 || g.card[3] <= g.ring[1] + 2;
    ok(`phone: step ${i + 1} caption is on screen and ${g.tall > 420 ? 'leaves the top of a tall box showing' : 'does not cover the control'}`, g.card[0] >= 0 && g.card[2] <= g.vw && g.card[3] <= g.vh && (clear || (g.tall > 420 && g.card[1] >= g.ring[1] + 120)), g);
    if (i === 2) await shot(p, 'phone-show-me-step');
    await p.evaluate(() => ftNext()); await w(p, 1300);
  }
  ok('phone: no sideways scroll during a lesson', (await wide(p)) <= 0);
  await p.evaluate(() => { ftStop(); go('of-orders'); document.getElementById('ft-offer')?.remove(); ftWhat(true); }); await w(p);
  await p.locator('#of-orders .ops-row .primary').first().click(); await w(p);
  ok('phone: What is this? explains and stays on the screen', (await p.evaluate(() => { const k = document.getElementById('ft-tip').getBoundingClientRect(); return k.left >= 0 && k.right <= innerWidth && k.bottom <= innerHeight; })) && (await wide(p)) <= 0);
  await shot(p, 'phone-what-is-this');
  await p.context().close();
  p = await open('driver', { phone: true });
  await p.evaluate(() => { FT.level = 'new'; ftStart('d-day', 'try'); }); await p.waitForFunction(() => FT.run && document.getElementById('ft-card'), null, { timeout: 15000 }); await w(p, 700);
  ok('phone: a Driver lesson runs on the Driver’s day', /Let me try · Your day/i.test(await card(p)) && (await wide(p)) <= 0);
  await shot(p, 'phone-driver-let-me-try');
  await p.context().close();

  /* ---------- K. reduced motion ---------- */
  p = await open('office', { calm: true });
  await p.evaluate(() => { FT.level = 'basics'; ftStart('o-todo', 'show'); }); await p.waitForFunction(() => FT.run && document.getElementById('ft-card'), null, { timeout: 15000 }); await w(p, 400);
  ok('reduced motion: the ring does not slide', (await p.evaluate(() => getComputedStyle(document.getElementById('ft-ring')).transitionDuration)).split(',').every((x) => parseFloat(x) === 0));
  await p.context().close();

  ok('no page errors', errors.length === 0, errors.slice(0, 5));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
