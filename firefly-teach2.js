/* firefly-teach2.js: step-by-step tutorials for Firefly. Loaded last, after firefly-teach.js.

   A tutorial is a whole task from start to finish (a sale, a payment, a load), split into short
   chapters. Each chapter runs on the lesson engine in firefly-teach.js, so "Show me",
   "Let me try", Pause, Stop and "Continue where I stopped" all work the same way.
   - The words live in firefly-lessons2.js, which is only fetched when Lessons is opened.
   - "Read the steps" shows a tutorial as a numbered list. "Print" prints it, or a whole
     course as a handbook. Both read the same steps the live tutorial uses.
   - A short check at the end asks the person to press the right place.
   - Show me types slowly into real boxes, and closes them without saving. A step marked stop
     is lit and described, never pressed. */

const FT2 = { tuts: [], state: 'idle', open: {}, back: null, read: null, quiz: null };
const ft2Tut = (id) => FT2.tuts.find((t) => t.id === id);
const ft2Esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* a control found by the words of its label */
const fL = (scope, label) => () => {
  for (const e of ftAll(`${scope} input, ${scope} select, ${scope} textarea`)) if (ft2Label(e) === label) return e;
  return null;
};
function ft2Label(e) {
  let lab = e.labels && e.labels[0];
  if (!lab) lab = e.closest('label');
  if (lab) { const c = lab.cloneNode(true); c.querySelectorAll('select, input, textarea, button, small').forEach((x) => x.remove()); const t = c.textContent.replace(/\s+/g, ' ').trim(); if (t) return t; }
  return (e.getAttribute('aria-label') || e.placeholder || e.name || '').replace(/\s+/g, ' ').trim();
}
/* put a search box back the way it was */
const ft2Clear = (sel) => () => {
  const wipe = () => { const e = ftGet(sel); if (e && e.value) { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('keyup', { bubbles: true })); } };
  FT.fast ? wipe() : setTimeout(wipe, 1500);
};
/* replay the presses of an earlier part, so a later part opens on the same box */
function ft2Pre(list) {
  FT2.busy = (async () => {
    for (const s of list) {
      if (s === 0) { ftShut(); await new Promise((r) => setTimeout(r, 30)); continue; }
      const pick = Array.isArray(s), e = await ft2Wait0(pick ? s[0] : s, 800);
      if (!e) continue;
      try { if (pick) { e.value = s[1]; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } else e.click(); } catch (x) { /* nothing to press */ }
      await new Promise((r) => setTimeout(r, 40));
    }
    FT2.busy = null;
  })();
}
/* going on from the middle of a part: do the earlier steps of that part first, with no waiting */
function ft2Replay(id) {
  const r = FT2.replay; FT2.replay = null;
  if (!r || r.id !== id) return;
  const steps = ftSteps(ftLesson(id), FT.level || 'new', ftJob()).slice(0, r.from), before = FT2.busy;
  FT2.busy = (async () => {
    if (before) await before;
    const fast = FT.fast; FT.fast = true;
    for (const s of steps) {
      const e = s.act || s.after ? await ft2Wait0(s.sel, 700) : null;
      if (e && s.act && !s.stop) { try { ftAct(s, e); } catch (x) { /* nothing */ } }
      if (s.after && !/ft2Clear/.test(String(s.after))) { try { s.after(); } catch (x) { /* nothing */ } }
      await new Promise((res) => setTimeout(res, 40));
    }
    FT.fast = fast; FT2.busy = null;
  })();
}
let ft2Wait0 = null;
{ const base = ftWait; ft2Wait0 = base; ftWait = async function (sel, ms) { if (FT2.busy) await FT2.busy; return base(sel, ms); }; }
/* every part starts from the same view: tabs, sorts and filters go back to how they start,
   and the person's own choices are put back when the tutorial ends */
const FT2_VIEW = [['SMP', ['otab', 'req', 'more', 'tools', 'set', 'plantView']], ['V2', ['tab']], ['TO', ['billForm']], ['TBL', ['view', 'q', 'st', 'lp']], ['SRQ', ['map', 'near']], ['SSO', ['tab']], ['OF', ['tile', 'lot', 'q', 'tab', 'payTab']]];
const ft2Obj = (n) => { try { return (0, eval)(n); } catch (e) { return null; } };
function ft2Reset() {
  ftShut();
  const first = !FT2.stash;
  if (first) FT2.stash = {};
  for (const [n, keys] of FT2_VIEW) {
    const o = ft2Obj(n);
    if (!o) continue;
    for (const k of keys) {
      const z = n + '.' + k;
      if (first) FT2.stash[z] = k in o && o[k] !== undefined ? JSON.stringify(o[k]) : null;
      if (!(z in FT2_ZERO)) continue;
      if (FT2_ZERO[z] === null) delete o[k]; else o[k] = JSON.parse(FT2_ZERO[z]);
    }
  }
}
function ft2Restore() {
  const st = FT2.stash; FT2.stash = null;
  if (!st) return;
  for (const [n, keys] of FT2_VIEW) { const o = ft2Obj(n); if (o) for (const k of keys) { const z = n + '.' + k; if (!(z in st)) continue; if (st[z] === null) delete o[k]; else { try { o[k] = JSON.parse(st[z]); } catch (e) { /* keep */ } } } }
}
/* how the app's views start, read once before anyone has pressed anything */
const FT2_ZERO = {};
window.addEventListener('load', () => { for (const [n, keys] of FT2_VIEW) { const o = ft2Obj(n); if (o) for (const k of keys) { try { FT2_ZERO[n + '.' + k] = k in o && o[k] !== undefined ? JSON.stringify(o[k]) : null; } catch (e) { /* skip */ } } } });
const ft2Step = (sel, title, text, x = {}) => {
  const st = { sel, title, ...x, base: text, text, y: x.why || '' };
  Object.defineProperty(st, 'why', { get: () => (x.why || '') + (x.see ? (x.why ? ' ' : '') + 'After: ' + x.see : ''), enumerable: true });
  return st;
};

/* ---------- practice: really press the buttons, then put every piece of sample data back ----------
   ft2Hold() writes down every object the app keeps its data in (each one's own values, by reference),
   plus what the browser has stored. ft2Release() makes each object exactly what it was. Objects made
   while practising are simply dropped. */
const FT2P = { snap: null };
function ft2Hold() {
  if (FT2P.snap) return;
  const seen = new Map(), lets = [], stack = [];
  const skip = (o) => o === null || typeof o !== 'object' || o === window || o === document || (typeof Node === 'function' && o instanceof Node) || o instanceof WeakMap || o instanceof WeakSet || o instanceof Promise || o instanceof RegExp || o instanceof Storage;
  for (const n of FT2.stores || []) { let v; try { v = (0, eval)(n); } catch (e) { continue; } if (typeof v === 'function') continue; lets.push([n, v]); if (!skip(v)) stack.push(v); }
  while (stack.length) {
    const o = stack.pop();
    if (seen.has(o)) continue;
    let rec, kids;
    try {
      if (Array.isArray(o)) { rec = ['a', o.slice()]; kids = rec[1]; }
      else if (o instanceof Date) { rec = ['d', o.getTime()]; kids = []; }
      else if (o instanceof Set) { rec = ['s', [...o]]; kids = rec[1]; }
      else if (o instanceof Map) { rec = ['m', [...o]]; kids = rec[1].flat(); }
      else { const d = Object.getOwnPropertyDescriptors(o), c = {}; for (const k in d) if ('value' in d[k] && d[k].writable) c[k] = d[k].value; rec = ['o', c]; kids = Object.values(c); }
    } catch (e) { continue; }
    seen.set(o, rec);
    for (const k of kids) if (!skip(k) && !seen.has(k)) stack.push(k);
  }
  const store = (st) => { const c = {}; try { for (let i = 0; i < st.length; i++) { const k = st.key(i); c[k] = st.getItem(k); } } catch (e) { /* private window */ } return c; };
  FT2P.snap = { seen, lets, ls: store(localStorage), ss: store(sessionStorage) };
}
function ft2Release() {
  const sn = FT2P.snap; FT2P.snap = null;
  if (!sn) return false;
  ftShut();
  for (const [o, [k, v]] of sn.seen) {
    try {
      if (k === 'a') { o.length = 0; for (let i = 0; i < v.length; i++) o[i] = v[i]; }
      else if (k === 'd') o.setTime(v);
      else if (k === 's') { o.clear(); v.forEach((x) => o.add(x)); }
      else if (k === 'm') { o.clear(); v.forEach(([a, b]) => o.set(a, b)); }
      else { for (const key of Object.keys(o)) if (!(key in v)) { const d = Object.getOwnPropertyDescriptor(o, key); if (d && d.configurable && 'value' in d) delete o[key]; } for (const key in v) if (o[key] !== v[key]) o[key] = v[key]; }
    } catch (e) { /* a frozen object cannot have changed */ }
  }
  for (const [n, v] of sn.lets) { try { if ((0, eval)(n) !== v) { window.__ft2v = v; (0, eval)(`${n} = window.__ft2v`); } } catch (e) { /* a const keeps its object, already restored above */ } }
  delete window.__ft2v;
  const back = (st, was) => { try { for (let i = st.length - 1; i >= 0; i--) { const k = st.key(i); if (!(k in was) && !/^firefly:/.test(k)) st.removeItem(k); } for (const k in was) if (!/^firefly:/.test(k) && st.getItem(k) !== was[k]) st.setItem(k, was[k]); } catch (e) { /* private window */ } };
  back(localStorage, sn.ls); back(sessionStorage, sn.ss);
  try { render(); } catch (e) { /* the screen will draw on the next press */ }
  return true;
}
/* one number that changes if any piece of sample data changes */
function ft2Digest() {
  const seen = new WeakSet();
  const rep = (k, v) => { if (typeof v === 'function' || (typeof Node === 'function' && v instanceof Node)) return undefined; if (v && typeof v === 'object') { if (seen.has(v)) return '~'; seen.add(v); if (v instanceof Set) return [...v]; if (v instanceof Map) return [...v]; } return v; };
  let h = 5381, n = 0;
  for (const name of ['S', 'LG', 'TA', 'AD', 'V2', 'LOTS', 'PLANTS', 'PLC', 'PR', 'TO', 'NTC', 'PPL', 'SSM', 'SSO', 'SSK', 'SRP', 'lots', 'leadData', 'Q']) {
    let str = '';
    try { const v = (0, eval)(name); if (name === 'S') { const { page, step, ...rest } = v; str = JSON.stringify(rest, rep); } else str = JSON.stringify(v, rep) || ''; } catch (e) { str = 'x'; }
    n += str.length;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  }
  return h + ':' + n;
}

/* ---------- loading the words ---------- */
function ft2Load(then) {
  if (FT2.state === 'ready') { if (then) then(); return; }
  if (then) (FT2.waiting = FT2.waiting || []).push(then);
  if (FT2.state === 'loading') return;
  FT2.state = 'loading';
  const s = document.createElement('script');
  s.src = './firefly-lessons2.js?v=4';
  s.onerror = () => { FT2.state = 'failed'; ffDraw(); };
  document.head.appendChild(s);
}
function FT2_LOAD(tuts, stores) {
  FT2.tuts = tuts; FT2.stores = stores || [];
  for (const t of tuts) t.ch.forEach((c, i) => {
    c.tut = t.id; c.no = i;
    FT_LESSONS.push({ id: c.id, tut: t.id, jobs: t.jobs, n: t.n, name: c.t, about: '', keys: [], page: null, practice: !!c.practice, start: () => { ft2Hold(); c.start(); ft2Replay(c.id); }, end: () => { ftShut(); const put = ft2Release(); ft2Restore(); if (put) { try { render(); } catch (e) { /* draws on the next press */ } } if (put && c.practice && !FT.fast && typeof toast === 'function') toast('Practice only. I put everything back.'); }, steps: c.steps });
  });
  FT2.state = 'ready';
  (FT2.waiting || []).splice(0).forEach((f) => f());
  if (FF.open) ffDraw();
}
const ft2Mine = (job, level = FT.level || 'new') => FT2.tuts.filter((t) => t.jobs.includes(job) && (level !== 'whatsnew' || t.n));
const ft2Key = (t, c, job) => ftKey(ftLesson(c.id), job);
const ft2DoneCh = (t, job) => t.ch.filter((c) => FT.done[ft2Key(t, c, job)]).length;
const ft2NextCh = (t, job) => t.ch.find((c) => !FT.done[ft2Key(t, c, job)]) || t.ch[0];

/* ---------- the engine, taught a few new things ---------- */
{
  const baseCourse = ftCourse;
  ftCourse = function (job, level) { return baseCourse(job, level).filter((l) => !l.tut); };
  const baseSteps = ftSteps;
  ftSteps = function (l, level, job) { const s = baseSteps(l, level, job); return l.tut ? s.filter((x) => !(x.wide && ftPhone())) : s; };
  /* Show me types one letter at a time */
  const baseAct = ftAct;
  ftAct = function (st, el) {
    if (st.act !== 'type' || st.do || FT.fast || ftCalm()) return baseAct(st, el);
    el.focus(); el.value = '';
    [...st.value].forEach((c, i) => setTimeout(() => { el.value += c; el.dispatchEvent(new Event('input', { bubbles: true })); }, i * 45));
    setTimeout(() => el.dispatchEvent(new Event('keyup', { bubbles: true })), st.value.length * 45 + 10);
  };
  /* a tutorial runs in the view of the job it teaches */
  const baseStart = ftStart;
  ftStart = function (id, mode, from) {
    const l = ftLesson(id);
    if (l && l.tut && FT.level) {
      const t = ft2Tut(l.tut), job = ftJob();
      if (!t.jobs.includes(job) && typeof smpSet === 'function') { FT2.back = FT2.back || job; smpSet(t.jobs[0]); }
      FT2.replay = from > 0 ? { id, from } : null;
    }
    return baseStart(id, mode, from);
  };
  const baseStop = ftStop;
  ftStop = function (quiet) {
    const was = FT.run;
    baseStop(quiet);
    if (was && !FT2.keep) { ft2Restore(); if (FT2.back) ft2Back(); else if (ftLesson(was.id)?.tut) render(); }
  };
  const baseFinish = ftFinish;
  ftFinish = function (run) {
    const l = ftLesson(run.id);
    if (!l.tut) return baseFinish(run);
    FT.run = null;
    document.getElementById('ft-ring')?.remove(); document.getElementById('ft-card')?.remove();
    if (FT.fast) return;
    const t = ft2Tut(l.tut), c = t.ch.find((x) => x.id === l.id);
    FT.done[ftKey(l, run.job)] = true; FT.last = null; ftSave();
    ffHome();
    const next = t.ch[c.no + 1];
    ft2Restore();
    const skipped = run.missing.length ? ` I skipped ${run.missing.length} step${run.missing.length === 1 ? '' : 's'} I could not find on this screen.` : '';
    if (next) {
      FF.answer = { title: `Part ${c.no + 1} of ${t.ch.length} done`, text: `${t.name}. Next part: ${next.t}.${skipped}`, lesson: next.id, mode: run.mode };
      FF.view = 'main'; FF.open = true; ftSpeak('Part done. Next: ' + next.t); ffDraw();
      return;
    }
    ffBurst();
    if (FT2.back) ft2Back();
    FF.answer = { title: `Done: ${t.name}`, text: `${t.done ? 'You are done when ' + t.done + ' ' : ''}Want a short check? I ask two or three questions and you press the right place.${skipped}`, quiz: t.id, cheer: true };
    FF.view = 'main'; FF.open = true; ftSpeak('Done. ' + t.name); ffDraw();
  };
  const baseAns = ffAnswerHtml;
  ffAnswerHtml = function (a) {
    let html = baseAns(a);
    if (a.quiz) html = html.replace(/<div class="ff-row">/, `<div class="ff-row">${ffBtn('Check what I learned', `ft2Quiz('${a.quiz}')`)}${ffBtn('Read the steps', `ft2Read('${a.quiz}')`, 'ff-ghost')}`);
    if (a.hint) html = html.replace(/<div class="ff-row">/, `<div class="ff-row">${ffBtn('Open it', `ft2Start('${a.hint}','show')`)}${ffBtn('Let me try', `ft2Start('${a.hint}','try')`, 'ff-ghost')}${ffBtn('Read the steps', `ft2Read('${a.hint}')`, 'ff-ghost')}`);
    return html;
  };
  /* the Lessons tab: tutorials first, the short lessons after */
  const baseLearn = ftLearnHtml;
  ftLearnHtml = function () {
    const html = baseLearn();
    if (!FT.level) return html;
    if (FT2.state !== 'ready') { ft2Load(); return html.replace('<div class="ff-sec ff-tours ft-course"', `<div class="ff-sec" id="ft2-wait"><p class="ff-fine">${FT2.state === 'failed' ? 'The step-by-step tutorials did not load. Check the connection and open Lessons again.' : 'Getting the step-by-step tutorials…'}</p></div><div class="ff-sec ff-tours ft-course"`); }
    const mine = ftJobsShown().map((job) => {
      const list = ft2Mine(job);
      if (!list.length) return '';
      const all = list.reduce((n, t) => n + t.ch.length, 0), did = list.reduce((n, t) => n + ft2DoneCh(t, job), 0);
      return `<div class="ff-sec ff-tours ft2-course" data-ft2-course="${job}"><h4>${FT_COURSE_NAME[job]}: step by step</h4><div class="ff-prog"><span>${did} of ${all} parts done</span><i><b style="width:${all ? (did / all) * 100 : 0}%"></b></i></div>
        ${list.map((t) => { const d = ft2DoneCh(t, job), open = FT2.open[t.id], steps = t.ch.reduce((n, c) => n + ftSteps(ftLesson(c.id), FT.level, job).length, 0); return `<div class="ft2-tut${d === t.ch.length ? ' done' : ''}" data-ft2-tut="${t.id}"><button type="button" class="ft2-head" aria-expanded="${!!open}" onclick="FT2.open['${t.id}']=!FT2.open['${t.id}'];ffDraw()"><b>${esc(t.name)}${t.n ? ' <i class="ft-new">New</i>' : ''}</b><small>${esc(t.about)} · ${t.ch.length} parts · ${steps} steps${d ? ` · ${d} of ${t.ch.length} done` : ''}</small></button>
          <span class="ft-two">${ffBtn(d && d < t.ch.length ? 'Go on' : d ? 'Again' : 'Show me', `ft2Start('${t.id}','show')`, d === t.ch.length ? 'ff-ghost' : 'ff-go')}${ffBtn('Let me try', `ft2Start('${t.id}','try')`, 'ff-ghost')}${ffBtn('Read the steps', `ft2Read('${t.id}')`, 'ff-ghost')}</span>
          ${open ? `<ol class="ft2-chs">${t.ch.map((c) => `<li${FT.done[ft2Key(t, c, job)] ? ' class="done"' : ''}><button type="button" onclick="ftStart('${c.id}','show')">${esc(c.t)}</button><small>${ftSteps(ftLesson(c.id), FT.level, job).length} steps${FT.done[ft2Key(t, c, job)] ? ' · done' : ''}</small></li>`).join('')}</ol>` : ''}</div>`; }).join('')}
        <div class="ff-row">${ffBtn(`Print the ${FT_COURSE_NAME[job]} handbook`, `ft2Read(null,'${job}')`, 'ff-ghost')}</div></div>`;
    }).join('');
    return html.replace('<div class="ff-sec ff-tours ft-course"', mine + '<div class="ff-sec"><h4>Short looks at one screen</h4></div><div class="ff-sec ff-tours ft-course"');
  };
  /* Ask finds a tutorial */
  const baseAsk = ffAsk;
  ffAsk = function (raw) {
    const q = String(raw || '').trim().toLowerCase();
    if (FT_REAL && q.length > 3 && FT2.state !== 'ready' && /how|where|show|walk|teach|learn|step|tutorial/.test(q)) { ft2Load(() => ffAsk(raw)); return; }
    if (FT_REAL && q && FT2.state === 'ready') {
      const jobs = ftJobsShown();
      const best = FT2.tuts.filter((t) => jobs.some((j) => t.jobs.includes(j))).map((t) => [t, Math.max(0, ...t.keys.filter((k) => q.includes(k)).map((k) => k.length))]).filter(([, n]) => n).sort((a, b) => b[1] - a[1])[0];
      const shortBest = Math.max(0, ...FT_LESSONS.filter((l) => !l.tut && jobs.some((j) => l.jobs.includes(j))).flatMap((l) => l.keys.filter((k) => q.includes(k)).map((k) => k.length)));
      if (best && best[1] > shortBest) {
        const t = best[0];
        FF.q = String(raw).trim(); FF.view = 'main'; FF.open = true;
        if (/walk me through|show me/.test(q)) return ft2Start(t.id, 'show');
        FF.answer = { title: t.name, text: `${t.about} ${t.ch.length} short parts. You will need: ${t.need}`, hint: t.id };
        return ffDraw();
      }
    }
    return baseAsk(raw);
  };
  /* the welcome box and the first-visit offer never sit over an open Firefly panel */
  if (typeof ffDraw === 'function') { const baseDraw = ffDraw; ffDraw = function () { const r = baseDraw.apply(this, arguments); if (FF.open) { document.getElementById('ff-welcome')?.remove(); document.getElementById('ft-offer')?.remove(); } return r; }; }
  /* ...also when the welcome arrives late, after the panel is already open */
  if (typeof ffWelcome === 'function') { const baseW = ffWelcome; ffWelcome = function (force) { if (FF.open || FT.run || FT2.read || FT2.quiz) return; return baseW(force); }; }
  /* someone who stopped in the middle of a tutorial gets "Continue" back */
  try { if (FT.last && /^t-/.test(FT.last.id)) setTimeout(() => ft2Load(), 1200); } catch (e) { /* nothing kept */ }
}
function ft2Back() { const job = FT2.back; FT2.back = null; if (job && typeof smpSet === 'function') { smpSet(job); go(smpJob()[3]); } }
function ft2Start(id, mode) {
  const t = ft2Tut(id);
  if (!t) return;
  const job = t.jobs.includes(ftJob()) ? ftJob() : t.jobs[0];
  const all = t.ch.every((c) => FT.done[ft2Key(t, c, job)]);
  if (all) t.ch.forEach((c) => { delete FT.done[ft2Key(t, c, job)]; });
  return ftStart(ft2NextCh(t, job).id, mode);
}

/* ---------- read and print ---------- */
function ft2ListHtml(t, job) {
  const lv = FT.level || 'new';
  FT2.plain = true;
  let n = 0;
  const html = `<article class="ft2-doc"><h2>${esc(t.name)}</h2><p class="ft2-lede">${esc(t.about)}</p><p><b>What you will need:</b> ${esc(t.need)}</p><p><b>You are done when:</b> ${esc(t.done)}</p>
    ${t.ch.map((c, i) => `<h3>Part ${i + 1}. ${esc(c.t)}</h3><ol start="${n + 1}">${ftSteps(ftLesson(c.id), lv, job).map((s) => { n++; return `<li><b>${esc(s.title)}.</b> ${esc(s.base)}${s.stop ? ' <i>(Firefly does not press this one in “Show me”.)</i>' : ''}${lv === 'new' && s.y ? `<small>Why: ${esc(s.y)}</small>` : ''}${lv === 'new' && s.see ? `<small>After: ${esc(s.see)}</small>` : ''}</li>`; }).join('')}</ol>`).join('')}</article>`;
  FT2.plain = false;
  return html;
}
function ft2Read(id, job) {
  const run = () => {
    const j = job || (id && ft2Tut(id).jobs.includes(ftJob()) ? ftJob() : id ? ft2Tut(id).jobs[0] : ftJob());
    const list = id ? [ft2Tut(id)] : ft2Mine(j);
    FT2.read = { id, job: j };
    FF.open = false; ffDraw();
    document.getElementById('ft2-read')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<div id="ft2-read" role="dialog" aria-label="The steps, written out"><div class="ft2-bar no-print"><b>${id ? 'The steps, written out' : `${FT_COURSE_NAME[j]} handbook · ${list.length} tutorials`}</b><span><button type="button" class="secondary small" onclick="window.print()">Print</button> <button type="button" class="primary small" onclick="ft2ReadShut()">Close</button></span></div>
      <div class="ft2-page">${id ? '' : `<h1>${FT_COURSE_NAME[j]} handbook</h1><p class="ft2-lede">Every ${FT_COURSE_NAME[j]} task, step by step. Bennett Buildings. The people and numbers in the examples are made up.</p><ol class="ft2-toc">${list.map((t) => `<li>${esc(t.name)}</li>`).join('')}</ol>`}${list.map((t) => ft2ListHtml(t, j)).join('')}</div></div>`);
    document.body.setAttribute('data-ft2-read', '');
  };
  FT2.state === 'ready' ? run() : ft2Load(run);
}
function ft2ReadShut() { document.getElementById('ft2-read')?.remove(); document.body.removeAttribute('data-ft2-read'); FT2.read = null; }

/* ---------- the short check at the end ---------- */
async function ft2Quiz(id) {
  const t = ft2Tut(id);
  if (!t) return;
  const job = t.jobs.includes(ftJob()) ? ftJob() : t.jobs[0];
  if (job !== ftJob() && typeof smpSet === 'function') { FT2.back = FT2.back || ftJob(); smpSet(job); }
  const picks = [];
  for (const c of t.ch) { if (c.practice) continue; const steps = ftSteps(ftLesson(c.id), 'new', job); const i = steps.findIndex((s) => s.q); if (i > -1) picks.push([c, i]); }
  const qs = picks.length > 3 ? [picks[0], picks[Math.floor(picks.length / 2)], picks[picks.length - 1]] : picks;
  FT2.quiz = { id, job, qs, n: 0, right: 0, tries: 0 };
  FF.open = false; ffDraw();
  ft2Ask();
}
async function ft2Ask() {
  const z = FT2.quiz;
  if (!z) return;
  ft2QuizOff();
  if (z.n >= z.qs.length) return ft2QuizEnd();
  const [c, k] = z.qs[z.n], steps = ftSteps(ftLesson(c.id), 'new', z.job);
  ftShut();
  const fast = FT.fast; FT.fast = true;
  try { c.start(); } catch (e) { /* the screen did not open */ }
  for (let i = 0; i < k; i++) { const s = steps[i], el = await ftWait(s.sel, 700); if (el && s.act && !s.stop) { try { ftAct(s, el); } catch (e) { /* nothing */ } } if (s.after) try { s.after(); } catch (e) { /* nothing */ } await new Promise((r) => setTimeout(r, 30)); }
  FT.fast = fast;
  if (FT2.quiz !== z) return;
  const st = steps[k], el = await ftWait(st.sel, 1500);
  if (!el) { z.n++; return ft2Ask(); }
  z.st = st; z.tries = 0;
  window.scrollTo(0, 0);
  ft2QuizCard(`Where is “${st.title}”? Press it.`, '');
  z.on = (e) => {
    if (e.target.closest && (e.target.closest('#ff-root') || e.target.closest('#ft2-quiz'))) return;
    e.preventDefault(); e.stopPropagation();
    const now = ftGet(st.sel);
    if (now && now.contains(e.target)) { z.right += z.tries ? 0 : 1; z.n++; ft2QuizCard('Yes, that is it.', '', true); setTimeout(ft2Ask, FT.fast ? 0 : 900); return; }
    z.tries++;
    if (z.tries >= 2 && now) { now.scrollIntoView({ block: 'center' }); now.classList.add('ft2-here'); setTimeout(() => now.classList.remove('ft2-here'), 2600); }
    ft2QuizCard(`Where is “${st.title}”? Press it.`, z.tries >= 2 ? 'Not quite. I have put a ring around it. Press it there.' : `Not that one, but good try. A hint: ${st.base}`);
  };
  document.addEventListener('click', z.on, true);
}
function ft2QuizCard(q, hint, good) {
  const z = FT2.quiz;
  document.getElementById('ft2-quiz')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<section id="ft2-quiz" role="dialog" aria-live="polite" class="${good ? 'good' : ''}"><small>Check ${Math.min(z.n + (good ? 0 : 1), z.qs.length)} of ${z.qs.length}</small><b>${esc(q)}</b>${hint ? `<p class="ft2-hint">${esc(hint)}</p>` : ''}<div class="ff-row">${good ? '' : `<button type="button" class="ff-btn ff-ghost" onclick="FT2.quiz.n++;ft2Ask()">Skip this one</button><button type="button" class="ff-btn ff-ghost" onclick="ft2QuizStop()">Stop the check</button>`}</div></section>`);
  if (!good) ftSpeak(q + (hint ? ' ' + hint : ''));
}
function ft2QuizOff() { const z = FT2.quiz; if (z && z.on) { document.removeEventListener('click', z.on, true); z.on = null; } }
function ft2QuizStop() { ft2QuizOff(); FT2.quiz = null; document.getElementById('ft2-quiz')?.remove(); ftShut(); ft2Restore(); if (FT2.back) ft2Back(); }
function ft2QuizEnd() {
  const z = FT2.quiz, t = ft2Tut(z.id);
  ft2QuizOff(); FT2.quiz = null; document.getElementById('ft2-quiz')?.remove(); ftShut(); ft2Restore();
  if (FT2.back) ft2Back(); else go(smpJob()[3]);
  FT.done['quiz:' + z.id] = z.right; ftSave();
  FF.answer = { title: `${z.right} of ${z.qs.length} right the first time`, text: z.right === z.qs.length ? `You know “${t.name}”. Well done.` : `Good work on “${t.name}”. You can run the tutorial or the check again any time from Lessons.`, cheer: z.right === z.qs.length };
  FF.view = 'main'; FF.open = true; ffDraw();
}

/* ---------- self-test: every part of every tutorial, no waiting ---------- */
function ft2Snap() {
  const c = (f) => { try { return f(); } catch (e) { return 'x'; } };
  return JSON.stringify({
    orders: c(() => S.sales.map((s) => [s.id, s.status, s.type, (s.events || []).length, (s.payments || []).length].join(':')).join('|')),
    lots: c(() => LOTS.map((l) => l.id + (l.off ? '-off' : '')).join('|')), units: c(() => lots.length),
    leads: c(() => (typeof sslAll === 'function' ? sslAll().length : 0) + ':' + leadData.length),
    notices: c(() => TA.notices.map((n) => n.to + (n.read ? 'r' : 'u')).join('')),
    loads: c(() => LG.loads.map((l) => l.id + ':' + l.status).join('|')), rigs: c(() => LG.rigs.length),
    jobs: c(() => TA.service.map((j) => j.id + ':' + j.status).join('|')), users: c(() => AD.users.map((u) => u.id + u.status).join('|')),
    stock: c(() => S.stock.map((x) => x.id + ':' + x.status).join('|')), changes: c(() => S.changes.map((x) => x.id + ':' + x.status).join('|')),
    plant: c(() => prUnits().map((u) => u.stage).join('')), promo: c(() => V2.promos.length), labels: c(() => V2.labels.length),
  });
}
async function ft2SelfTest(jobs) {
  await new Promise((r) => ft2Load(r));
  const out = { tuts: 0, parts: 0, steps: 0, missing: [], changed: [], perJob: {} }, was = { fast: FT.fast, level: FT.level, job: ftJob() };
  FT.fast = true; FT.level = 'new'; FT2.keep = true;
  for (const job of jobs || Object.keys(FT_COURSE_NAME)) {
    if (typeof smpSet === 'function') { smpSet(job); go(smpJob()[3]); await new Promise((r) => setTimeout(r, 200)); }
    out.perJob[job] = { tuts: 0, parts: 0, steps: 0 };
    for (const t of ft2Mine(job, 'new')) {
      out.tuts++; out.perJob[job].tuts++;
      const before = ft2Snap() + ft2Digest();
      for (const c of t.ch) {
        const l = ftLesson(c.id), run = { id: l.id, mode: 'show', i: 0, steps: ftSteps(l, 'new', job), missing: [], paused: false, job };
        FT.run = run; ftShut();
        try { l.start(); } catch (e) { out.missing.push(`${job} / ${t.name} / ${c.t} / could not open: ${e.message}`); }
        await ftLoop(run, 0);
        FT.run = null; ftShut();
        out.parts++; out.steps += run.steps.length; out.perJob[job].parts++; out.perJob[job].steps += run.steps.length;
        run.missing.forEach((m) => out.missing.push(`${job} / ${t.name} / ${c.t} / ${m}`));
      }
      if (ft2Snap() + ft2Digest() !== before) out.changed.push(`${job} / ${t.name}`);
    }
  }
  FT.fast = was.fast; FT.level = was.level; FT2.keep = false;
  ft2Restore();
  if (typeof smpSet === 'function') { smpSet(was.job); go(smpJob()[3]); }
  return out;
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (FT2.read) ft2ReadShut(); else if (FT2.quiz) ft2QuizStop(); } });
