/* node tools/firefly-tutorials/build.js [url]  ->  writes firefly-lessons2.js
   Follows spec.js inside the app, then runs every tutorial on a computer and on a phone and
   marks any step a phone does not have. Prints anything it could not find. */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const spec = require('./spec.js');
const URL = process.argv[2] || 'http://127.0.0.1:4420/', OUT = path.join(__dirname, '../../firefly-lessons2.js');
const J = JSON.stringify;
/* every place the app keeps data: the names of its top-level stores, read from the app's own files */
const ROOT = path.join(__dirname, '../..');
const STORES = [...new Set(fs.readdirSync(ROOT).filter((f) => /\.js$/.test(f) && !/\.min\.js$|^firefly|^sw\.js$|three/.test(f)).flatMap((f) => [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/^(?:const|let|var) ([A-Za-z_$][\w$]*)\s*(?:=\s*(?:\{|\[|new |null|S\.|''|\d|true|false|[a-z]\w*;)|;|,)/gm)].map((m) => m[1])))].filter((n) => !/^(FF|FT|SMP|G_|AS_|ICONS)/.test(n)).sort();
const HAND = require('./hand.js');
/* words must still be true next month: take month names and years out */
const MONTH = /(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}/g;
const plain = (w) => String(w).replace(/\s[·—]\s(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}/g, '').replace(MONTH, 'the month');
const step = (s) => { s = { ...s, t: plain(s.t), x: plain(s.x) }; const o = s.o, p = []; for (const k of ['act', 'value', 'box', 'stop', 'why', 'see', 'basic', 'n', 'q', 'wide']) if (o[k] !== undefined && o[k] !== null && o[k] !== false) p.push(`${k}: ${J(o[k])}`); if (o.doRaw) p.push(`do: ${o.doRaw}`); if (o.after) p.push(`after: ${o.after}`); return `      ft2Step(${s.e}, ${J(s.t)}, ${J(s.x)}, { ${p.join(', ')} })`; };
const emit = (tuts) => `/* firefly-lessons2.js: the words of every step-by-step tutorial. Made by tools/firefly-tutorials/build.js
   from spec.js. Do not edit by hand: change spec.js and build again. Fetched only when Lessons is opened. */
FT2_LOAD([
${tuts.map((t) => `  { id: ${J(t.id)}, jobs: ${J(t.jobs)}, n: ${t.n}, name: ${J(t.name)}, about: ${J(t.about)}, need: ${J(t.need)}, done: ${J(t.done)}, keys: ${J(t.keys)}, ch: [
${t.ch.map((c) => `    { id: ${J(c.id)}, t: ${J(c.t)},${c.practice ? ' practice: true,' : ''} start() { ${c.setup.join('; ')};${c.pre.length ? ` ft2Pre([${c.pre.map((p) => (p === 0 ? '0' : Array.isArray(p) ? `[${p[0]}, ${J(p[1])}]` : p)).join(', ')}]);` : ''} }, steps: [
${c.steps.map(step).join(',\n')},
    ] }`).join(',\n')},
  ] }`).join(',\n')},
], ${J(STORES)});
`;
(async () => {
  const b = await chromium.launch();
  const open = async (vp) => { const p = await (await b.newContext({ viewport: vp })).newPage(); p.on('pageerror', (e) => console.log('PAGE ERROR', e.message.slice(0, 200))); await p.goto(URL, { waitUntil: 'load' }); await p.waitForFunction(() => typeof ft2SelfTest === 'function' && typeof smpSet === 'function' && typeof PLC === 'object'); await p.waitForTimeout(400); return p; };
  let p = await open({ width: 1360, height: 860 });
  await p.evaluate(([st, hand]) => { FT2.stores = st; window.G_HAND_SRC = hand; }, [STORES, HAND]);
  await p.addScriptTag({ path: path.join(__dirname, 'gen-runtime.js') });
  const tuts = [];
  for (const t of spec) for (const job of t.each ? t.jobs : [t.jobs[0]]) {
    const plain = JSON.parse(JSON.stringify(t));
    tuts.push(await p.evaluate(([t, job]) => gTut(t, job), [plain, job]));
  }
  const errs = await p.evaluate(() => G.errs);
  errs.forEach((e) => console.log('GEN', e));
  fs.writeFileSync(OUT, emit(tuts));
  /* what is still machine-written, for a person to read through */
  const auto = {};
  for (const t of tuts) for (const c of t.ch) for (const s of c.steps) if (s.o.auto) (auto[s.o.auto + ' | ' + s.t.replace(/\d[\d,.]*/g, '#') + ' | ' + s.x.replace(/\d[\d,.]*/g, '#')] = auto[s.o.auto + ' | ' + s.t.replace(/\d[\d,.]*/g, '#') + ' | ' + s.x.replace(/\d[\d,.]*/g, '#')] || []).push(t.id);
  fs.writeFileSync(path.join(__dirname, 'machine-written.txt'), Object.keys(auto).sort().map((k) => `${k}  [${[...new Set(auto[k])].join(', ')}]`).join('\n') + '\n');
  console.log('machine-written kinds:', J(Object.keys(auto).reduce((a, k) => { const x = k.split(' | ')[0]; a[x] = (a[x] || 0) + 1; return a; }, {})), 'stores', STORES.length);
  const test = async (vp) => { const q = await open(vp); const r = await q.evaluate(() => ft2SelfTest()); await q.close(); return r; };
  const wide = await test({ width: 1360, height: 860 });
  wide.missing.forEach((m) => console.log('MISSING (computer)', m));
  wide.changed.forEach((m) => console.log('CHANGED (computer)', m));
  let phone = await test({ width: 390, height: 844 });
  let marked = 0;
  for (const m of phone.missing) { const [job, tn, cn, st] = m.split(' / '); const t = tuts.find((x) => x.name === tn && x.jobs.includes(job)), c = t && t.ch.find((x) => x.t === cn), s = c && c.steps.find((x) => x.t === st && !x.o.wide); if (s) { s.o.wide = true; marked++; } else console.log('PHONE, not matched', m); }
  if (marked) { fs.writeFileSync(OUT, emit(tuts)); phone = await test({ width: 390, height: 844 }); }
  phone.missing.forEach((m) => console.log('MISSING (phone)', m));
  phone.changed.forEach((m) => console.log('CHANGED (phone)', m));
  const n = (k) => tuts.reduce((a, t) => a + (k === 'p' ? t.ch.length : t.ch.reduce((x, c) => x + c.steps.length, 0)), 0);
  console.log(`tutorials ${tuts.length}, parts ${n('p')}, steps ${n('s')}; gen problems ${errs.length}; computer missing ${wide.missing.length} changed ${wide.changed.length}; phone-only skips ${marked}, phone missing ${phone.missing.length} changed ${phone.changed.length}; file ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
  console.log('per job', J(wide.perJob));
  await b.close();
})();
