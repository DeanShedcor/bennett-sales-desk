/* Runs inside the app (a test browser) to turn the short tutorial list in spec.js into the full
   steps in firefly-lessons2.js. "walk" lists every box and button on a screen or in a box. */
const G = { errs: [] };
const gTick = (ms = 180) => new Promise((r) => setTimeout(r, ms));
const gRe = (t) => ft2Esc(t).replace(/\d[\d,.]*/g, '[\\d,.]+').replace(/\//g, '\\/');
const gFn = (s) => (typeof s === 'string' ? fQ(s) : s.b ? fB(new RegExp(s.b, 'i'), s.in || '#app') : s.h ? fH(new RegExp(s.h, 'i')) : s.x ? fX(new RegExp(s.x, 'i'), s.in || '#app') : s.n ? fN(s.n) : s.l ? fL(s.in || '.modal', s.l) : () => null);
const gExpr = (s) => (typeof s === 'string' ? JSON.stringify(s) : s.b ? `fB(/${s.b.replace(/\//g, '\\/')}/i, ${JSON.stringify(s.in || '#app')})` : s.h ? `fH(/${s.h}/i)` : s.x ? `fX(/${s.x}/i, ${JSON.stringify(s.in || '#app')})` : s.n ? `fN(${JSON.stringify(s.n)})` : `fL(${JSON.stringify(s.in || '.modal')}, ${JSON.stringify(s.l)})`);
function gElExpr(el, scope) {
  if (el.id && document.querySelectorAll('#' + CSS.escape(el.id)).length === 1 && !/\d{3,}/.test(el.id)) return JSON.stringify('#' + el.id);
  const tag = el.tagName.toLowerCase();
  if (/^(input|select|textarea)$/.test(tag)) {
    if (el.name && !/\d{3,}/.test(el.name)) { const s = `${scope} ${tag}[name="${el.name}"]`; if (ftAll(s)[0] === el) return JSON.stringify(s); }
    const lab = ft2Label(el);
    if (lab && fL(scope, lab)() === el) return `fL(${JSON.stringify(scope)}, ${JSON.stringify(lab)})`;
    return null;
  }
  const t = ftTxt(el).slice(0, 44);
  if (!t) return null;
  /* words before a date or a dash stay the same from day to day */
  const cut = t.split(/\s[—·]\s/)[0];
  if (cut.length >= 6 && cut !== t) { const rc = '^' + gRe(cut); if (fB(new RegExp(rc), scope)() === el) return `fB(/${rc}/, ${JSON.stringify(scope)})`; }
  const re = '^' + gRe(t);
  if (fB(new RegExp(re), scope)() === el) return `fB(/${re}/, ${JSON.stringify(scope)})`;
  return null;
}
const G_DANGER = /^(approve|confirm|send|publish|delete|remove|decline|turn |save|add the|add to|record|submit|arrived|export|take it back|cancel order|place on hold|make |mark |accept|restore|acknowledge|sign|order from|order a|reorder|start qa|continue qa|re-inspection|still failing|assign|schedule|put with|set the fee|use this code|apply|create|finish|complete|pass|fail|unloaded|delivered|close this load|send to|move |up$|down$|rename|print|invite|reset|undo|clear|done)/i;
const G_WORDS = [
  [/^tools/i, 'Opens Columns, Rows on a page and Export for this list.'], [/^list$/i, 'Shows this as a plain list of cards.'], [/^table$/i, 'Shows this list as rows and columns you can sort.'],
  [/^settings$|^← |^home$|^customers$|^lots and plants$|^to do$|^back to/i, 'Goes back one screen.'], [/product notes/i, 'Notes for the people building this app. You can skip it.'],
  [/invoice|terms|delivery agreement|rto contract|build sheet|who signed/i, 'Opens that paper so you can read it or print it.'], [/job details/i, 'Opens the facts for this job: who pays, who caused it and the total.'],
  [/^view|^see /i, 'Opens it so you can look. Nothing changes.'], [/labels/i, 'Opens the colored tags for this row.'], [/^\d/i, 'A count. Press it to see only those rows.'],
];
const G_WHY = [
  [/phone/i, 'The driver and the office call this number before delivery.'], [/email/i, 'The customer’s papers and updates go to this address.'], [/zip|city|state|street|address|county/i, 'Tax and delivery miles are worked out from the address.'],
  [/name/i, 'This is how everyone will find it later, so spell it carefully.'], [/deposit|down payment|amount|total|price|\$/i, 'Money typed here shows on the order and in the reports.'], [/discount|purpose|reason|why/i, 'The office reads the reason before saying yes.'],
  [/serial/i, 'The serial number is how the plant and the driver know which building it is.'], [/note|message|words|tell us|what/i, 'The next person only knows what you write here.'], [/date|day/i, 'The day decides where it shows on lists and reports.'], [/search|find/i, 'Searching is faster than scrolling through every row.'],
];
const gBtnWhy = (t, el) => (el && el.closest('.chiprow, .ops-tabs') ? 'Tabs split one long list into short ones, so you only read what you need.' : /^\d/.test(t) ? 'The number tells you how much is waiting before you open it.' : /^(settings|← |home|back|customers|lots and plants|to do)/i.test(t) ? 'You can always go back. Nothing is lost.' : /^(tools|list|table|board)$/i.test(t) ? 'It only changes how the list looks, never what is in it.' : 'Knowing what a button does before you press it saves mistakes.');
const gWhy = (lab, kind, el) => (kind === 'btn' ? [0, gBtnWhy(lab, el)] : G_WHY.find(([re]) => re.test(lab)) || [0, kind === 'select' ? 'Picking from a list keeps everyone using the same words.' : kind === 'check' ? 'A tick box is a plain yes or no. There is nothing to type.' : 'Whoever opens this next reads what you put here.'])[1];
function gSample(el, lab) {
  const t = (el.type || '').toLowerCase(), l = lab.toLowerCase();
  if (/ssn|social|licen[sc]e|password|card number|routing|account number/.test(l)) return null;
  if (t === 'tel' || /phone/.test(l)) return '(843) 555-0100';
  if (t === 'email' || /email/.test(l)) return 'sam@example.com';
  if (t === 'number' || /\$|amount|total|price|miles|percent|deposit|payment|charge|fee|how many|qty/.test(l)) return '100';
  if (/zip/.test(l)) return '29461';
  if (/first name/.test(l)) return 'Sam'; if (/last name/.test(l)) return 'Sample'; if (/name/.test(l)) return 'Sam Sample';
  if (/street|address/.test(l)) return '12 Sample Rd'; if (/city|town/.test(l)) return 'Sampletown'; if (/county/.test(l)) return 'Sample County';
  if (/serial/.test(l)) return 'SAMPLE-0001'; if (/size/.test(l)) return '10x16'; if (/model/.test(l)) return 'Utility'; if (/code/.test(l)) return 'SAMPLE10'; if (/web|site/.test(l)) return 'example.com';
  if (/search|find|order number/.test(l)) return 'Avery';
  return 'A sample note';
}
function gAuto(el, scope, expr, o = {}) {
  const tag = el.tagName.toLowerCase(), type = (el.type || '').toLowerCase(), inBox = !!el.closest('.modal') || !!o.type, lab = ft2Label(el).slice(0, 60);
  if (tag === 'select') { const o = [...el.options].map((x) => x.textContent.trim()).filter(Boolean), now = el.selectedOptions[0]?.textContent.trim() || o[0] || ''; return { e: expr, t: lab || 'A pick list', x: `A list to pick from. The choices are: ${o.slice(0, 6).join(', ')}${o.length > 6 ? ', and more' : ''}. It is on “${now}” now.`, o: { why: gWhy(lab, 'select') } }; }
  if (type === 'checkbox' || type === 'radio') return { e: expr, t: lab || 'A tick box', x: `A box to tick. It is ${el.checked ? 'ticked' : 'not ticked'} now. Tick it to turn this on, untick it to turn it off.`, o: { why: gWhy(lab, 'check') } };
  if (type === 'file') return { e: expr, t: lab || 'Pick a file', x: 'Press to pick a photo or a file from this device. This preview keeps only the file name.', o: { why: 'A picture saves a long explanation.' } };
  if (tag === 'input' || tag === 'textarea') {
    const sample = gSample(el, lab || el.placeholder || ''), eg = el.placeholder ? ` The gray words show an example: “${el.placeholder.slice(0, 50)}”.` : '';
    if (!sample) return { e: expr, t: lab || 'A private number', x: 'Do not type a real license or Social Security number here. This preview keeps only the last 4 digits.', o: { why: 'This site is public, so real private numbers must stay off it.' } };
    if (/date|time|month|color|range/.test(type)) return { e: expr, t: lab || 'Pick a day', x: 'Press it and pick the day from the small calendar.', o: { why: gWhy(lab, 'date') } };
    const search = type === 'search' || /search|find/i.test(el.placeholder || lab);
    if (inBox || search) return { e: expr, t: lab || (search ? 'Search' : 'A box to type in'), x: `${search ? 'Type a word and only what matches stays.' : `Type in this box${lab ? ': ' + lab.replace(/\s*\(.*\)$/, '') : ''}.`} For practice, type “${sample}”.${eg}`, o: { act: 'type', value: sample, why: gWhy(lab || 'search', 'text'), see: search ? 'Only the matching rows stay on the screen.' : 'The words show in the box. Nothing is saved yet.', after: inBox ? null : `ft2Clear(${expr})` } };
    if (/^\d+\s*x\s*\d+/i.test(lab)) return { e: expr, t: 'Price for ' + lab.replace(/\$/g, '').trim(), x: `The price for the ${lab.replace(/\$/g, '').trim()} size. Type a new price here to change it.`, o: { why: 'A price typed here goes into a draft first. Nothing changes for the lots until it is published.' } };
    return { e: expr, t: lab || 'A box to type in', x: `Type in this box${lab ? ': ' + lab : ''}.${eg}`, o: { why: gWhy(lab, 'text') } };
  }
  const t = ftTxt(el).slice(0, 60).split(/\s—\s/)[0];
  if (G_DANGER.test(t)) { const w = FT_WORDS.find(([re]) => re.test(t)); return { e: expr, t, x: `${w ? w[1] : `This does what it says: ${t}.`} Press it only when you mean it.`, o: { stop: true, why: 'This one changes real work, so Firefly lights it and leaves it alone.' } }; }
  const w = G_WORDS.find(([re]) => re.test(t)) || FT_WORDS.find(([re]) => re.test(t));
  const kind = el.closest('.chiprow, .ops-tabs') ? 'A tab. Press it to see only this group. A number beside it is how many are in the group.' : el.closest('.topnav, .tabbar') ? `Opens the ${t} screen.` : el.matches('th') ? 'A column name. Press it to sort.' : `Press it to open “${t}”.`;
  return { e: expr, t, x: w ? w[1] : kind, o: { why: gWhy(t, 'btn', el) } };
}
function gWalk(scope, o = {}) {
  const root = ftAll(scope)[0];
  if (!root) { G.errs.push('walk: nothing at ' + scope); return []; }
  const out = [], seen = new Set(), skip = o.skip ? new RegExp(o.skip, 'i') : null;
  for (const el of [...root.querySelectorAll('input:not([type=hidden]), select, textarea, button, a[href], a[onclick], summary')]) {
    if (!ftVis(el) || el.disabled || el.closest('#ff-root, .ops-notes')) continue;
    if (el.closest('tbody tr:not(:first-child), .ops-row ~ .ops-row, article ~ article, li ~ li, .lotcard ~ .lotcard, .pp-card ~ .pp-card, .sx-morerow ~ .sx-morerow') && !o.all) continue;
    const t = ftTxt(el);
    if (/^(×|close ×|close)$/i.test(t) || (skip && skip.test(t + ' ' + ft2Label(el)))) continue;
    const expr = gElExpr(el, scope);
    if (!expr || seen.has(expr)) continue;
    seen.add(expr);
    const st = gAuto(el, scope, expr, o);
    if (st.o.act === 'type') { el.value = st.o.value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('keyup', { bubbles: true })); if (st.o.after) (0, eval)(st.o.after)(); }
    out.push(st);
    if (out.length >= (o.max || 28)) break;
  }
  if (!out.length) G.errs.push('walk: no controls in ' + scope);
  return out;
}
const gState = () => ({ page: S.page, h1: (document.querySelector('#app h1')?.innerText || '').replace(/\s+/g, ' ').replace(/\.$/, '').trim(), box: (document.querySelector('.modal h2, .modal h3')?.innerText || (document.querySelector('.modal') ? 'a box' : '')).replace(/\s+/g, ' ').trim(), len: document.getElementById('app').innerHTML.length });
const gSee = (a, b) => (b.box && b.box !== a.box ? `A box opens${b.box === 'a box' ? '' : `: “${b.box}”`}.` : a.box && !b.box ? 'The box closes.' : b.page !== a.page || b.h1 !== a.h1 ? `The “${b.h1 || b.page}” screen opens.` : b.len !== a.len ? 'The screen changes to show what you picked.' : 'It lights up to show it is picked.');
async function gTut(t, job) {
  FT.fast = true;
  smpSet(job); go(smpJob()[3]); ftShut(); await gTick(120);
  const chapters = [];
  let ci = 0;
  for (const c of t.ch) {
    if (c.only && !c.only.includes(job)) continue;
    const setup = ['ft2Reset()'], steps = [];
    ft2Reset(); window.scrollTo(0, 0);
    for (const a of c.ops) {
      const [op, s, p1, p2, p3] = a, x = (op === 'type' || op === 'pick' ? a[5] : a[4]) || {};
      if (x.only && !x.only.includes(job)) continue;
      const miss = (what) => G.errs.push(`${job} / ${t.name} / ${c.t} / ${op}: ${what}`);
      try {
        if (op === 'go') { setup.push(`go(${JSON.stringify(s)})`); go(s); await gTick(); }
        else if (op === 'run') { setup.push(s); (0, eval)(s); await gTick(); }
        else if (op === 'walk') steps.push(...gWalk(s, p1 || {}));
        else if (op === 'close') { steps.push({ e: 'fAny(fM(/^(Close|Cancel|Not now|Done)/), ".modal button")', t: 'Close the box', x: 'Press Close. Nothing you typed is saved.', o: { act: 'press', doRaw: 'ftShut', see: 'The box closes and the screen is as it was.', why: 'Closing is always safe. It never saves.' }, pre: 0 }); ftShut(); await gTick(80); }
        else {
          const el = ftGet(gFn(s));
          if (!el) { miss('not found ' + JSON.stringify(s)); continue; }
          const title = p1 || ftTxt(el).slice(0, 50) || ft2Label(el), e = gExpr(s);
          if (op === 'look') steps.push({ e, t: title, x: p2, o: { why: 'Knowing what a part of the screen is for makes every button in it easier to guess.', ...x } });
          else if (op === 'stop') steps.push({ e, t: title, x: p2, o: { stop: true, why: 'This one changes real work, so Firefly lights it and leaves it alone.', ...x } });
          else if (op === 'press' || op === 'nav') { const b4 = gState(); el.click(); await gTick(260); steps.push({ e, t: title, x: p2 || (op === 'nav' ? `Press “${title}” in your menu.` : `Press “${title}”.`), o: { act: 'press', see: gSee(b4, gState()), q: !x.noq, why: gWhy(title, 'btn'), ...x }, pre: e }); }
          else if (op === 'type') { el.focus(); el.value = p1; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('keyup', { bubbles: true })); await gTick(150); const inBox = !!el.closest('.modal'); steps.push({ e, t: p2 || ft2Label(el) || 'Type here', x: (p3 || 'Type it in this box.') + ` For practice, type “${p1}”.`, o: { act: 'type', value: p1, see: 'The words show in the box.', why: gWhy(p2 || ft2Label(el), 'text'), after: inBox || x.keep ? null : `ft2Clear(${e})`, ...x } }); if (!inBox && !x.keep) { await gTick(60); ft2Clear(gFn(s))(); } }
          else if (op === 'pick') { el.value = p1; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); await gTick(200); steps.push({ e, t: p2 || ft2Label(el) || 'Pick one', x: (p3 || 'Press the list and pick one.') + ` For practice, pick “${el.selectedOptions[0]?.textContent.trim() || p1}”.`, o: { act: 'pick', value: p1, see: 'The list shows your pick.', why: gWhy(p2 || ft2Label(el), 'select'), ...x }, pre: [e, p1] }); }
        }
      } catch (err) { miss(err.message); }
    }
    ftShut();
    if (!steps.length) { G.errs.push(`${job} / ${t.name} / ${c.t}: no steps`); continue; }
    if (steps[0] && !steps[0].o.act) steps[0].o.basic = false;
    const parts = Math.ceil(steps.length / 9), size = Math.ceil(steps.length / parts);
    for (let k = 0; k < parts; k++) {
      const mine = steps.slice(k * size, (k + 1) * size), pre = steps.slice(0, k * size).filter((x) => 'pre' in x).map((x) => x.pre);
      chapters.push({ id: `t-${t.id}${t.each ? '-' + job : ''}-${++ci}`, t: parts > 1 ? `${c.t} (${k + 1} of ${parts})` : c.t, setup, pre, steps: mine.map(({ pre: _p, ...rest }) => rest) });
    }
  }
  ft2Restore(); FT.fast = false;
  return { id: t.id + (t.each ? '-' + job : ''), jobs: t.each ? [job] : t.jobs, name: t.name, about: t.about, need: t.need, done: t.done, keys: t.keys || [], n: !!t.n, ch: chapters };
}
