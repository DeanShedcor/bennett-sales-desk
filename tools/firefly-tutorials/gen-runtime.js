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
const G_ACT = [
  [/^approve/i, 'Says yes. The work then moves on to the next person.'], [/^(decline|turn down)/i, 'Says no. The person who asked is told why.'], [/^confirm received/i, 'Says the money really arrived. The payment then counts as paid.'], [/^confirm/i, 'Says this is right, so it can move on.'],
  [/^save/i, 'Keeps the change you just made.'], [/^delete|^remove/i, 'Takes this off the list for good.'], [/^export/i, 'Saves the rows you see as a file you can open in a spreadsheet.'], [/^send/i, 'Sends it. People are told right away.'], [/^publish/i, 'Makes the draft prices the real prices for every lot.'],
  [/^record/i, 'Writes the payment onto the order.'], [/^place on hold/i, 'Stops the order where it is and tells the lot why.'], [/^take it back/i, 'Pulls this notice out of every bell.'], [/^turn .*off/i, 'Marks it as turned off. Its history stays.'], [/^(up|down)$/i, 'Moves this line one place up or down the list.'],
  [/^add (the|to)/i, 'Adds what you typed to the list.'], [/^make /i, 'Makes a new one from what you typed.'], [/^mark /i, 'Marks it the way the button says.'], [/^(accept|restore)/i, 'Answers a request about this person.'], [/^acknowledge/i, 'Tells the office the plant has seen this change.'],
  [/^print/i, 'Opens a page you can print.'], [/^done$/i, 'Closes this box and keeps what you picked.'], [/^order /i, 'Starts a stock order for the plant to build.'], [/^rename/i, 'Lets you give it a new name.'], [/^use this code/i, 'Checks the code and takes the money off if it is good.'],
  [/^(schedule|put with|set the fee|confirm the site)/i, 'Does the next step for this building: set the fee, put it with a load, confirm the site, or pick the delivery day.'], [/^(start qa|continue qa|re-inspect)/i, 'Opens the check list for this building.'], [/^(assign|mark as fixed|still failing|re-inspection passed)/i, 'Moves this rework along: who fixes it, that it is fixed, or how the second check went.'],
  [/^arrived/i, 'Tells the office and the customer you are at the stop.'], [/^close/i, 'Closes it.'], [/^send to the floor/i, 'Tells the plant these buildings can start.'], [/^reorder/i, 'Starts the same building again as a new stock order.'], [/^cancel order/i, 'Cancels this stock order.'],
];
/* hand-written words for buttons the walk meets; build.js lists what is still machine-written */
const G_HAND_ALL = (typeof G_HAND_SRC === 'object' ? G_HAND_SRC : []).map(([re, w, pg]) => [new RegExp(re, 'i'), w, pg ? new RegExp(pg) : null]);
const G_HAND = { find: (f) => G_HAND_ALL.find((e) => (!e[2] || e[2].test(S.page)) && f(e)) };
const G_WHY = [
  [/phone/i, 'The driver and the office call this number before delivery.'], [/email/i, 'The customer’s papers and updates go to this address.'], [/zip|city|state|street|address|county/i, 'Tax and delivery miles are worked out from the address.'],
  [/name/i, 'This is how everyone will find it later, so spell it carefully.'], [/deposit|down payment|amount|total|price|\$/i, 'Money typed here shows on the order and in the reports.'], [/discount|purpose|reason|why/i, 'The office reads the reason before saying yes.'],
  [/serial/i, 'The serial number is how the plant and the driver know which building it is.'], [/note|message|words|tell us|what/i, 'The next person only knows what you write here.'], [/date|day/i, 'The day decides where it shows on lists and reports.'], [/search|find/i, 'Searching is faster than scrolling through every row.'],
];
const gBtnWhy = (t, el) => (el && el.closest('.chiprow, .ops-tabs') ? 'Tabs split one long list into short ones, so you only read what you need.' : /^\d/.test(t) ? 'The number tells you how much is waiting before you open it.' : /^(settings|← |home|back|customers|lots and plants|to do)/i.test(t) ? 'You can always go back. Nothing is lost.' : /^(tools|list|table|board)$/i.test(t) ? 'It only changes how the list looks, never what is in it.' : 'Knowing what a button does before you press it saves mistakes.');
const gWhy = (lab, kind, el) => (kind === 'btn' ? [0, gBtnWhy(lab, el)] : G_WHY.find(([re]) => re.test(lab)) || [0, kind === 'select' ? 'Picking from a list keeps everyone using the same words.' : kind === 'check' ? 'A tick box is a plain yes or no. There is nothing to type.' : 'Whoever opens this next reads what you put here.'])[1];
function gSample(el, lab) {
  const t = (el.type || '').toLowerCase(), l = (lab + ' ' + (el.placeholder || '') + ' ' + (el.name || '')).toLowerCase(), ph = (el.placeholder || '').replace(/^(example|e\.g\.)[:,]?\s*/i, '');
  if (/ssn|social|licen[sc]e|password|card number|routing|account number/.test(l)) return null;
  if (t === 'search' || /^search|search |^find |look up/.test(l)) return 'Avery';
  if (t === 'tel' || /phone/.test(l)) return '(843) 555-0100';
  if (t === 'email' || /e-?mail/.test(l)) return 'sam@example.com';
  if (/zip/.test(l)) return '29461';
  if (/serial/.test(l)) return 'SAMPLE-1016-0001';
  if (/order number|order no|order #/.test(l)) return 'AA-20411';
  if (/percent|%/.test(l)) return '10';
  if (/miles/.test(l)) return '25';
  if (t === 'number' || /\$|amount|total|price|deposit|down payment|payment|charge|fee|cost|how much|how many|qty|feet|length|width/.test(l)) return '100';
  if (/size/.test(l)) return '10x16';
  if (/promo|code/.test(l)) return 'SAMPLE10';
  if (/web|site|url/.test(l)) return 'www.example.com';
  if (/first name/.test(l)) return 'Sam'; if (/last name/.test(l)) return 'Sample';
  if (/company|vendor|who the bill is from|business|hauler|payee|lender|from$/.test(l)) return 'Sample Power Co';
  if (/street|address/.test(l)) return '12 Sample Rd'; if (/apartment|unit|suite/.test(l)) return 'Unit 2'; if (/city|town/.test(l)) return 'Sampletown'; if (/county/.test(l)) return 'Sample County'; if (/state/.test(l)) return 'SC';
  if (/model/.test(l)) return 'Basic Utility'; if (/color|colour/.test(l)) return 'Blue'; if (/title|subject/.test(l)) return 'Sample title';
  if (/name|customer|person|driver|salesperson|contact|who/.test(l)) return 'Sam Sample';
  if (/search|find|look/.test(l)) return 'Avery';
  if (/reason|why|purpose/.test(l)) return 'Sample reason';
  if (/note|message|words|tell us|what|describe|detail|comment|question/.test(l) || el.tagName === 'TEXTAREA') return 'A sample note';
  if (ph && ph.length <= 28 && /sample|example/i.test(ph)) return ph;
  return 'Sample';
}
/* the kind of thing a typed sample is, so the check can prove it fits its box */
const gShape = (v) => (/^\(\d{3}\) \d{3}-\d{4}$/.test(v) ? 'phone' : /@/.test(v) ? 'email' : /^\d+$/.test(v) ? 'number' : 'words');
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
    if (inBox || search) return { e: expr, t: lab || (search ? 'Search' : 'A box to type in'), x: `${search ? 'Type a word and only what matches stays.' : `Type in this box${lab ? ': ' + lab.replace(/\s*\(.*\)$/, '') : ''}.`} For practice, type “${sample}”.${eg}`, o: { act: 'type', value: sample, box: (type === 'tel' ? 'phone' : type === 'email' ? 'email' : type === 'number' ? 'number' : 'words'), why: gWhy(lab || 'search', 'text'), see: search ? 'Only the matching rows stay on the screen.' : 'The words show in the box. Nothing is saved yet.', after: inBox ? null : `ft2Clear(${expr})` } };
    if (/^\d+\s*x\s*\d+/i.test(lab)) return { e: expr, t: 'Price for ' + lab.replace(/\$/g, '').trim(), x: `The price for the ${lab.replace(/\$/g, '').trim()} size. Type a new price here to change it.`, o: { why: 'A price typed here goes into a draft first. Nothing changes for the lots until it is published.' } };
    return { e: expr, t: lab || 'A box to type in', x: `Type in this box${lab ? ': ' + lab : ''}.${eg}`, o: { why: gWhy(lab, 'text') } };
  }
  const t = ftTxt(el).slice(0, 60).split(/\s—\s/)[0];
  const hand = G_HAND.find(([re]) => re.test(t));
  /* what it is decides how it is taught, never a word in its label */
  const isTab = el.matches('[role=tab]') || el.hasAttribute('aria-pressed') || !!el.closest('.ops-tabs, [role=tablist], #sso-tabs, #smp-planttabs, #v2-rep-tabs');
  if (isTab) {
    const m = t.match(/^(.*?)\s+(\d+)$/), count = t.match(/^(\d[\d,.]*)\s+(.*)$/);
    const x = hand ? hand[1] : count ? `A count: ${count[2]}. Press it to see only those. Press it again to see everything.` : S.page === 'configure' ? `A choice. Press it to pick “${t.split(/(?<=[a-z]) (?=[A-Z])/)[0].slice(0, 40)}”. The price at the bottom changes right away.` : m ? `A tab. Press it to see only the “${m[1]}” group. The ${m[2]} is how many are in that group right now.` : `A tab. Press it to switch to “${t}”. Nothing is changed or saved by switching.`;
    return { e: expr, t, x, o: { why: count ? 'The number tells you how much is waiting before you open it.' : S.page === 'configure' ? 'The customer sees the price move as they choose, so there are no surprises at the end.' : gWhy(t, 'btn', el), auto: hand ? '' : count ? 'count' : S.page === 'configure' ? 'choice' : 'tab' } };
  }
  if (el.matches('summary')) return { e: expr, t, x: hand ? hand[1] : `A fold. Press it to open “${t}” and read what is inside. Press it again to fold it away.`, o: { why: 'Folds keep long notes out of the way until you want them.', auto: hand ? '' : 'fold' } };
  if (el.matches('a[href]') && /^(tel:|mailto:|http)/.test(el.getAttribute('href') || '')) { const h = el.getAttribute('href'); return { e: expr, t, x: h.startsWith('tel:') ? 'A phone number. On a phone, press it to call.' : h.startsWith('mailto:') ? 'An email address. Press it to start an email.' : 'A link. It opens in a new page.', o: { why: 'One press is quicker and safer than typing a number or an address again.', auto: 'link' } }; }
  if (/^\d[\d,.]*\s/.test(t) && el.closest('.today, .ops-tiles, .srp-tiles, .to-summary, .v2-stats')) return { e: expr, t, x: hand ? hand[1] : `A count: ${t}. Press it to see only those rows.`, o: { why: 'The number tells you how much is waiting before you open it.', auto: hand ? '' : 'count' } };
  const opens = /^(open|view|see |review|edit|change|add |new |job details|invoice|terms|tools|list$|table$|board$|more|directions|call$|email$|settings$|← |home$|back|labels|columns|build sheet|who signed|show |hide |log |look up|start a sale|start configuring|browse|ask for|how |about |when |print the|check the next|inspect|open )/i.test(t);
  if (/\S\s*→$/.test(t) && !/^(create|send|approve|confirm)/i.test(t)) { const name = t.replace(/\s*→$/, ''); return { e: expr, t: name.split(/(?<=[a-z]) (?=[A-Z])/)[0].slice(0, 50), x: hand ? hand[1] : `Opens this: ${name}.`, o: { why: gWhy(t, 'btn', el), auto: hand ? '' : 'link' } }; }
  if (G_DANGER.test(t) && !opens) { const w = hand || G_ACT.find(([re]) => re.test(t)); return { e: expr, t, x: `${w ? w[1] : `This button does one thing: ${t.toLowerCase()}. It changes the record as soon as it is pressed.`} Press it only when you mean it.`, o: { stop: true, why: 'This one changes real work, so Firefly lights it and leaves it alone.', auto: w ? '' : 'action' } }; }
  const w = hand || G_WORDS.find(([re]) => re.test(t)) || FT_WORDS.find(([re]) => re.test(t));
  const kind = el.closest('.topnav, .tabbar') ? `Opens the ${t} screen.` : el.matches('a, .link, .v2-link') || el.closest('td') ? `A link. Press “${t}” to open its own page.` : `A button. Press it to open “${t}”.`;
  return { e: expr, t, x: w ? w[1] : kind, o: { why: gWhy(t, 'btn', el), auto: w ? '' : 'button' } };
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
  if (!out.length) G.errs.push('walk: no controls in ' + scope + ' on ' + S.page);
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
    ft2Hold();
    ft2Reset(); window.scrollTo(0, 0);
    if (c.practice) steps.push({ e: JSON.stringify('#app h1, .modal h2, #app'), t: 'Practice only', x: 'In this part I really press the buttons, so you can see what happens next. When the part ends, or if you stop it, I put every order, payment and building back exactly as it was.', o: { why: 'You can watch the whole job without changing anything for real.' } });
    for (const a of c.ops) {
      const [op, s, p1, p2, p3] = a, x = (op === 'type' || op === 'pick' ? a[5] : a[4]) || {};
      if (x.only && !x.only.includes(job)) continue;
      const miss = (what) => G.errs.push(`${job} / ${t.name} / ${c.t} / ${op}: ${what}`);
      try {
        if (op === 'go') { setup.push(`go(${JSON.stringify(s)})`); go(s); await gTick(); }
        else if (op === 'run') { setup.push(s); (0, eval)(s); await gTick(); }
        else if (op === 'walk') steps.push(...gWalk(s, p1 || {}));
        else if ((op === 'peek' || op === 'try') && !ftGet(gFn(s))) { /* not on this screen today: leave it out */ }
        else if (op === 'close') { steps.push({ e: 'fAny(fM(/^(Close|Cancel|Not now|Done)/), ".modal button")', t: 'Close the box', x: 'Press Close. Nothing you typed is saved.', o: { act: 'press', doRaw: 'ftShut', see: 'The box closes and the screen is as it was.', why: 'Closing is always safe. It never saves.' }, pre: 0 }); ftShut(); await gTick(80); }
        else {
          const el = ftGet(gFn(s));
          if (!el) { miss('not found ' + JSON.stringify(s)); continue; }
          const title = p1 || ftTxt(el).slice(0, 50) || ft2Label(el), e = gExpr(s);
          if (op === 'look' || op === 'peek') steps.push({ e, t: title, x: p2, o: { why: 'Knowing what a part of the screen is for makes every button in it easier to guess.', ...x } });
          else if (op === 'stop') steps.push({ e, t: title, x: p2, o: { stop: true, why: 'This one changes real work, so Firefly lights it and leaves it alone.', ...x } });
          else if (op === 'press' || op === 'nav' || op === 'try') { const b4 = gState(); el.click(); await gTick(320); const toastNow = c.practice ? (document.getElementById('toast')?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 90) : ''; const see0 = gSee(b4, gState()); steps.push({ e, t: title, x: (p2 || (op === 'nav' ? `Press “${title}” in your menu.` : `Press “${title}”.`)) + (c.practice ? ' Practice only: I put it back at the end.' : ''), o: { act: 'press', see: toastNow && /lights up|changes to show/.test(see0) ? `A note pops up: “${toastNow}”` : see0, q: !x.noq && !c.practice, why: gWhy(title, 'btn'), ...x }, pre: e }); }
          else if (op === 'type') { if (c.practice) x.keep = true; el.focus(); el.value = p1; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('keyup', { bubbles: true })); await gTick(150); const inBox = !!el.closest('.modal'); steps.push({ e, t: p2 || ft2Label(el) || 'Type here', x: (p3 || 'Type it in this box.') + ` For practice, type “${p1}”.`, o: { act: 'type', value: p1, box: gShape(p1) === 'words' ? 'words' : ((el.type || '') === 'text' || el.tagName === 'TEXTAREA' ? 'words' : gShape(p1)), see: 'The words show in the box.', why: gWhy(p2 || ft2Label(el), 'text'), after: inBox || x.keep ? null : `ft2Clear(${e})`, ...x } }); if (!inBox && !x.keep) { await gTick(60); ft2Clear(gFn(s))(); } }
          else if (op === 'pick') { el.value = p1; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); await gTick(200); steps.push({ e, t: p2 || ft2Label(el) || 'Pick one', x: (p3 || 'Press the list and pick one.') + ` For practice, pick “${el.selectedOptions[0]?.textContent.trim() || p1}”.`, o: { act: 'pick', value: p1, see: 'The list shows your pick.', why: gWhy(p2 || ft2Label(el), 'select'), ...x }, pre: [e, p1] }); }
        }
      } catch (err) { miss(err.message); }
    }
    ftShut();
    ft2Release();
    if (!steps.length) { G.errs.push(`${job} / ${t.name} / ${c.t}: no steps`); continue; }
    if (steps[0] && !steps[0].o.act) steps[0].o.basic = false;
    const parts = c.practice ? 1 : Math.ceil(steps.length / 9), size = Math.ceil(steps.length / parts);
    for (let k = 0; k < parts; k++) {
      const mine = steps.slice(k * size, (k + 1) * size), pre = steps.slice(0, k * size).filter((x) => 'pre' in x).map((x) => x.pre);
      chapters.push({ id: `t-${t.id}${t.each ? '-' + job : ''}-${++ci}`, practice: !!c.practice, t: parts > 1 ? `${c.t} (${k + 1} of ${parts})` : c.t, setup, pre, steps: mine.map(({ pre: _p, ...rest }) => rest) });
    }
  }
  ft2Restore(); FT.fast = false;
  return { id: t.id + (t.each ? '-' + job : ''), jobs: t.each ? [job] : t.jobs, name: t.name, about: t.about, need: t.need, done: t.done, keys: t.keys || [], n: !!t.n, ch: chapters };
}
