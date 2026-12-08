/* Repair jobs (things ShedSuite has that this app did not). Loaded last; it wraps what is there.
   Logistics, Service jobs (lgxService(), OPS_SCREENS['lg-service']):
   1. Count tiles: open repairs, cleanouts needed, waiting for approval, in progress, finished. A tile filters the list.
   2. On each job (wraps lgxJobRow()): Repair, Cleanout or Other visit; who pays; who caused it; the total.
      "Job details" saves with lgxJobSet(). "Add a repair or cleanout" makes the job with taServiceAdd(), the same
      function every side uses to ask for a visit.
   3. A sign-off sheet the office can turn on. With it on, the last check-in step (wraps lgxJobCheckIn()) first shows the
      company's questions and the signing pad (sfPad(), sfWire()); its Sign button calls srpJobDone().
   Office, Settings, "Sign-off sheets" (of-set-sheets):
   4. The questions on the delivery sign-off sheet (the "happy sheet"): order, kind, title, description; add, edit,
      delete. The delivery receipt (wraps sfReceipt()) shows them above the signature, and the answers are kept on the
      order (when Sign is pressed, just before sfSign(); ssrDriverSign() is wrapped) and shown on the Office order.
   5. The on/off switch and the questions for the repair and cleanout sign-off sheet.
   Turbo Assist has the request, job and check-in steps (Turbo Service) and names the happy sheet as a paper the
   driver collects (FastField). Tiles, who pays, who caused it, totals, both question lists and the signed sheet
   are features the product still has to accept. */
const SRP_WORK = { repair: 'Repair', cleanout: 'Cleanout', other: 'Other visit' };
const SRP_PAYS = { warranty: 'Warranty', customer: 'Customer', rto: 'Rent-to-own company', driver: 'Driver', electrician: 'Electrician', builder: 'Builder', painter: 'Painter', roofer: 'Roofer' };
const SRP_CAUSE = { wear: 'Normal wear', customer: 'Customer', driver: 'Driver', electrician: 'Electrician', builder: 'Builder', painter: 'Painter', roofer: 'Roofer', weather: 'Weather' };
const SRP_KIND = { yn: 'Yes or no', text: 'Typed answer' };
const SRP = { tile: null, signing: null, seq: 0,
  happy: [
    { kind: 'yn', title: 'Is the building where you wanted it?', hint: 'The driver set it on the spot you picked.', sample: true },
    { kind: 'yn', title: 'Was the driver polite and careful?', hint: '', sample: true },
    { kind: 'text', title: 'Is there anything we should fix or do better?', hint: 'Tell us in your own words.', sample: true }],
  sheet: { on: false, qs: [
    { kind: 'yn', title: 'Is the work done the way you were told it would be?', hint: 'Look at the work with the worker before you answer.', sample: true },
    { kind: 'yn', title: 'Did the worker clean up?', hint: '', sample: true },
    { kind: 'text', title: 'Is there anything else you want us to know?', hint: 'Leave it empty if there is nothing.', sample: true }] } };
const srpList = (key) => (key === 'happy' ? SRP.happy : SRP.sheet.qs);
const srpWork = (j) => j.work || (j.queue === 'repair' || j.queue === 'warranty' ? 'repair' : j.queue === 'internal_upgrade' ? 'cleanout' : 'other');
const srpPays = (j) => j.billTo || (j.queue === 'warranty' ? 'warranty' : '');
const srpClosed = (j) => ['complete', 'cancelled'].includes(j.status || '') || ['declined', 'cancelled'].includes(j.request);
const SRP_TABS = { review: (j) => ['pending', 'needs_info'].includes(j.request), plan: (j) => j.request === 'approved' && j.status === 'unscheduled', set: (j) => ['scheduled', 'in_progress'].includes(j.status), done: srpClosed };
const SRP_TILES = [
  ['repairs', 'open repairs', (j) => srpWork(j) === 'repair' && !srpClosed(j)],
  ['cleanouts', 'cleanouts needed', (j) => srpWork(j) === 'cleanout' && !srpClosed(j)],
  ['approval', 'waiting for approval', SRP_TABS.review],
  ['progress', 'in progress', (j) => j.request === 'approved' && ['unscheduled', 'scheduled', 'in_progress'].includes(j.status)],
  ['finished', 'finished', (j) => j.status === 'complete']];

/* ---------- 1. Tiles ---------- */
function srpTile(key) {
  SRP.tile = SRP.tile === key ? null : key;
  const tile = SRP_TILES.find((t) => t[0] === SRP.tile);
  if (tile) {
    const mine = LGX.jobs.filter(tile[2]);
    if (mine.length && !mine.some(SRP_TABS[LGX.jobTab])) LGX.jobTab = Object.keys(SRP_TABS).find((k) => mine.some(SRP_TABS[k]));
  }
  render();
}
function srpTilesHtml() {
  const on = SRP_TILES.find((t) => t[0] === SRP.tile);
  return `<section class="srp-tiles" id="srp-tiles" aria-label="Service job counts"><div class="today">${SRP_TILES.map(([k, text, fn]) => `<button type="button" class="kpi srp-tile${SRP.tile === k ? ' on' : ''}" data-tile="${k}" aria-pressed="${SRP.tile === k}" onclick="srpTile('${k}')"><strong>${LGX.jobs.filter(fn).length}</strong><span>${text}</span></button>`).join('')}</div>
    <div class="srp-bar">${button('Add a repair or cleanout', 'srpAddForm()', 'secondary')}${on ? `<span class="pill blue" id="srp-showing">Showing only: ${on[1]}</span><button type="button" class="v2-link" onclick="srpTile('${on[0]}')">Show every job</button>` : '<span class="source">Press a count to see only those jobs.</span>'}</div></section>`;
}

/* ---------- 2. Kind of work, who pays, who caused it, total ---------- */
const srpSelect = (id, map, value, empty) => `<select id="${id}">${empty ? `<option value="">${empty}</option>` : ''}${Object.entries(map).map(([k, v]) => `<option value="${k}" ${value === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
function srpJobForm(id) {
  const j = lgxJob(id);
  if (!j) return;
  modal('Job details', `<p><strong>${esc(j.title)}</strong>${j.serial ? ' · ' + esc(j.serial) : ''}</p>
    <div class="fields"><label>Kind of work${srpSelect('srp-j-work', SRP_WORK, srpWork(j))}</label>
    <label>Who pays for it${srpSelect('srp-j-pays', SRP_PAYS, srpPays(j), 'Not picked yet')}</label>
    <label>Who caused it${srpSelect('srp-j-cause', SRP_CAUSE, j.cause || '', 'Not known yet')}</label>
    <label>Total ($)<input id="srp-j-total" type="number" min="0" step="0.01" inputmode="decimal" value="${j.total ?? ''}" placeholder="Leave empty if not known"></label></div>
    <div class="actions">${button('Save', `srpJobSave('${id}')`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function srpJobSave(id) {
  const raw = document.getElementById('srp-j-total').value, total = raw === '' ? null : Math.round(Number(raw) * 100) / 100;
  if (total !== null && !(total >= 0)) return toast('Type the total as a number, like 85.');
  const patch = { work: document.getElementById('srp-j-work').value, billTo: document.getElementById('srp-j-pays').value, cause: document.getElementById('srp-j-cause').value, total };
  closeModal();
  lgxJobSet(id, patch, 'Job details saved');
}
function srpAddForm() {
  modal('Add a repair or cleanout', `<div class="fields"><label>Kind of work${srpSelect('srp-a-work', { repair: 'Repair', cleanout: 'Cleanout' }, 'repair')}</label>
    <label>What needs doing<input id="srp-a-title" maxlength="80" autocomplete="off" placeholder="Example: Replace a cracked window"></label>
    <label>Serial number (optional)<input id="srp-a-serial" maxlength="40" autocomplete="off"></label>
    <label>Customer (optional)<input id="srp-a-cust" maxlength="60" autocomplete="off" placeholder="Made-up name in this preview"></label>
    <label>Where the building is<input id="srp-a-where" maxlength="80" autocomplete="off" value="${esc(lotById(DESK_LOT).town)} lot area"></label>
    <label>Who pays for it${srpSelect('srp-a-pays', SRP_PAYS, '', 'Not picked yet')}</label>
    <label>Who caused it${srpSelect('srp-a-cause', SRP_CAUSE, '', 'Not known yet')}</label>
    <label>Total ($)<input id="srp-a-total" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Leave empty if not known"></label></div>
    <div class="actions">${button('Add the job', 'srpAddSave()')}${button('Cancel', 'closeModal()', 'secondary')}</div>
    <p class="source">The job waits under “To review” for a yes, like every other request.</p>`);
}
function srpAddSave() {
  const v = (id) => document.getElementById(id).value.trim(), work = v('srp-a-work'), title = v('srp-a-title'), raw = v('srp-a-total'), total = raw === '' ? null : Math.round(Number(raw) * 100) / 100;
  if (title.length < 3) return toast('Type what needs doing.');
  if (total !== null && !(total >= 0)) return toast('Type the total as a number, like 85.');
  const job = taServiceAdd({ kind: work === 'repair' ? 'repair' : 'service', title: `${SRP_WORK[work]}: ${title}`, serial: v('srp-a-serial'), where: v('srp-a-where') || 'Location to confirm', from: 'logistics' });
  Object.assign(job, { work, billTo: v('srp-a-pays'), cause: v('srp-a-cause'), total, customer: v('srp-a-cust') || job.customer });
  closeModal();
  SRP.tile = null;
  LGX.jobTab = 'review';
  render();
  toast(`${SRP_WORK[work]} added. It waits under “To review”.`);
}

/* ---------- Questions: drawn for the customer, and read back ---------- */
function srpQsHtml(list, name) {
  return list.map((q, i) => `<div class="srp-q" data-i="${i}" data-kind="${q.kind}"><p class="srp-qt"><b>${i + 1}. ${esc(q.title)}</b>${q.hint ? `<small>${esc(q.hint)}</small>` : ''}</p>${q.kind === 'yn'
    ? `<div class="srp-yn" role="group" aria-label="${esc(q.title)}"><label><input type="radio" name="${name}-${i}" value="Yes"> Yes</label><label><input type="radio" name="${name}-${i}" value="No"> No</label></div>`
    : `<input type="text" maxlength="200" autocomplete="off" aria-label="${esc(q.title)}" placeholder="Type the answer here">`}</div>`).join('');
}
function srpAnswers(boxId, list) {
  const box = document.getElementById(boxId);
  if (!box) return null;
  return [...box.querySelectorAll('.srp-q')].map((el) => { const q = list[Number(el.dataset.i)] || {}; return { title: q.title || '', kind: q.kind, answer: q.kind === 'yn' ? el.querySelector('input:checked')?.value || '' : el.querySelector('input[type=text]').value.trim() }; });
}
const srpAnswersHtml = (answers) => (answers && answers.length ? `<ol class="srp-answers">${answers.map((a) => `<li><span>${esc(a.title)}</span><b class="${a.answer === 'No' ? 'no' : ''}">${a.answer ? esc(a.answer) : 'No answer'}</b></li>`).join('')}</ol>` : '<p class="v2-hint">No questions were asked.</p>');

/* ---------- 3. The sign-off sheet at the end of a job ---------- */
function srpSignForm(id) {
  const j = lgxJob(id);
  if (!j) return;
  SRP.signing = id;
  modal('Sign-off sheet', `<p><strong>${esc(j.title)}</strong>${j.serial ? ' · ' + esc(j.serial) : ''}</p><p class="notice">Hand the phone to the customer. They answer the questions, then sign.</p>
    <div id="srp-jobqs">${srpQsHtml(SRP.sheet.qs, 'srpj')}</div>${sfPad('srpjob', j.customer || '', 'The work is done and I have looked at it.').replace("sfSign('srpjob')", 'srpJobDone(false)')}
    <div class="ssr-nosign" id="srp-nosign"><button type="button" class="v2-link" onclick="srpNoSign()">The customer is not here to sign</button></div>`);
  sfWire();
}
function srpNoSign() {
  const box = document.getElementById('srp-nosign');
  if (!box) return;
  box.innerHTML = `<label class="field">Why is the customer not signing? (you must type this)<input id="srp-why" maxlength="160" autocomplete="off" placeholder="Example: Nobody was home, left a note on the door"></label>
    <div class="actions">${button('Finish the job without a signature', 'srpJobDone(true)', 'secondary')}</div>`;
  document.getElementById('srp-why').focus();
}
function srpJobDone(skip) {
  const j = lgxJob(SRP.signing);
  if (!j) return closeModal();
  if (skip) {
    const why = document.getElementById('srp-why').value.trim();
    if (why.length < 4) return toast('Type why the customer is not signing.');
    j.signoff = { skipped: why, at: Date.now() };
  } else {
    const name = document.getElementById('sf-name').value.trim();
    if (!sfInk || !name) return;
    j.signoff = { name, img: document.getElementById('sf-pad').toDataURL('image/png'), answers: srpAnswers('srp-jobqs', SRP.sheet.qs) || [], at: Date.now() };
  }
  j.log.push({ at: Date.now(), text: skip ? `Sign-off sheet not signed: ${j.signoff.skipped}` : `${j.signoff.name} signed the sign-off sheet` });
  SRP.signing = null;
  closeModal();
  lgxJobCheckIn(j.id);
}
function srpSheetView(id) {
  const j = lgxJob(id), so = j && j.signoff;
  if (!so) return;
  modal('Sign-off sheet', `<p><strong>${esc(j.title)}</strong>${j.serial ? ' · ' + esc(j.serial) : ''}</p>${so.skipped
    ? `<p class="notice">Not signed. Why: ${esc(so.skipped)}</p>`
    : `${srpAnswersHtml(so.answers)}<div class="srp-signed"><img src="${so.img}" alt="Signature of ${esc(so.name)}"><small>Signed by ${esc(so.name)} · ${new Date(so.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</small></div>`}
    <div class="actions">${button('Close', 'closeModal()', 'secondary')}</div>`);
}

/* ---------- 4 and 5. Office, Settings, Sign-off sheets ---------- */
function srpQForm(key, i) {
  const list = srpList(key), q = list[i] || { kind: 'yn', title: '', hint: '' }, isNew = !list[i];
  modal(isNew ? 'Add a question' : 'Change this question', `<div class="fields"><label>The question<input id="srp-q-title" maxlength="120" autocomplete="off" value="${esc(q.title)}" placeholder="Example: Are you happy with your building?"></label>
    <label>Kind of answer${srpSelect('srp-q-kind', SRP_KIND, q.kind)}</label>
    <label>Small print under the question (optional)<input id="srp-q-hint" maxlength="160" autocomplete="off" value="${esc(q.hint || '')}" placeholder="Example: Walk around it first"></label>
    <label>Place in the list (1 is first)<input id="srp-q-at" type="number" min="1" max="${list.length + (isNew ? 1 : 0)}" step="1" inputmode="numeric" value="${isNew ? list.length + 1 : i + 1}"></label></div>
    <div class="actions">${button(isNew ? 'Add the question' : 'Save', `srpQSave('${key}',${isNew ? -1 : i})`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
  document.getElementById('srp-q-title').focus();
}
function srpQSave(key, i) {
  const list = srpList(key), title = document.getElementById('srp-q-title').value.trim(), kind = document.getElementById('srp-q-kind').value, hint = document.getElementById('srp-q-hint').value.trim();
  if (title.length < 4) return toast('Type the question.');
  if (list.some((q, n) => n !== i && q.title.toLowerCase() === title.toLowerCase())) return toast('That question is already on the list.');
  if (i >= 0) list.splice(i, 1);
  const at = Math.max(1, Math.min(list.length + 1, Math.round(Number(document.getElementById('srp-q-at').value)) || list.length + 1));
  list.splice(at - 1, 0, { kind: SRP_KIND[kind] ? kind : 'yn', title, hint });
  closeModal();
  render();
  toast(i >= 0 ? 'Question saved.' : 'Question added.');
}
function srpQMove(key, i, by) {
  const list = srpList(key), to = i + by;
  if (to < 0 || to >= list.length) return;
  list.splice(to, 0, list.splice(i, 1)[0]);
  render();
}
function srpQDelete(key, i) {
  const q = srpList(key)[i];
  if (!q) return;
  modal('Delete this question?', `<p><strong>${esc(q.title)}</strong> comes off the sheet. Sheets already signed keep their answers.</p>
    <div class="actions">${button('Keep it', 'closeModal()', 'secondary')}${button('Delete the question', `srpList('${key}').splice(${i},1);closeModal();render();toast('Question deleted.')`)}</div>`);
}
function srpQList(key) {
  const list = srpList(key);
  return `<div class="srp-qlist" data-list="${key}">${list.map((q, i) => `<div class="srp-qrow" data-i="${i}"><span class="srp-num">${i + 1}</span><div class="grow"><strong>${esc(q.title)}</strong><small><span class="pill ghost">${SRP_KIND[q.kind]}</span>${q.sample ? '<span class="pill ghost">Sample</span>' : ''}${q.hint ? ' ' + esc(q.hint) : ''}</small></div>
      <div class="srp-qacts"><button type="button" class="chipbtn" aria-label="Move question ${i + 1} up" ${i === 0 ? 'disabled' : ''} onclick="srpQMove('${key}',${i},-1)">Up</button><button type="button" class="chipbtn" aria-label="Move question ${i + 1} down" ${i === list.length - 1 ? 'disabled' : ''} onclick="srpQMove('${key}',${i},1)">Down</button><button type="button" class="secondary small" data-act="edit" onclick="srpQForm('${key}',${i})">Edit</button><button type="button" class="link" data-act="delete" onclick="srpQDelete('${key}',${i})">Delete</button></div></div>`).join('') || '<p class="v2-hint srp-none">No questions. The customer only signs.</p>'}</div>
    <div class="srp-add">${button('Add a question', `srpQForm('${key}',-1)`, 'secondary')}</div>`;
}
function srpSheetsPage() {
  const on = SRP.sheet.on;
  return `<button class="link backlink" onclick="go('of-settings')">${icon('back', 18)} Settings</button>${head('Office · settings', 'Sign-off sheets.', 'The questions a customer answers before they sign: when a building is delivered, and when a repair or cleanout is finished.')}
    <p class="notice v2-note">Preview only. The questions marked Sample are made up to start you off. Nothing here is saved when the page is closed.</p>
    <section class="panel" id="srp-happy-card"><h2>Delivery sign-off sheet</h2><p>The customer answers these on the driver’s phone, then signs for the building. Some people call this the happy sheet.</p>
      ${srpQList('happy')}<p class="v2-hint">The answers are kept on the order, where the office can read them.</p></section>
    <section class="panel" id="srp-job-card"><h2>Repair and cleanout sign-off sheet</h2>
      <label class="v2-switch"><input id="srp-sheet-on" type="checkbox" ${on ? 'checked' : ''} onchange="SRP.sheet.on=this.checked;render();toast('Saved.')"> <b>${on ? 'On. The customer answers and signs when a job is finished.' : 'Off. A job is finished without a sheet.'}</b></label>
      <p class="v2-hint">${on ? 'The sheet opens on the worker’s phone at the last step of a service job. If the customer is not there, the worker types why.' : 'Turn it on to have the customer sign on the worker’s phone at the end of every service job.'}</p>
      ${srpQList('job')}</section>
    ${opsNotes([['Delivery sign-off sheet', 'The rule set names the happy sheet as a paper the driver collects at delivery (FastField or equivalent proof). The form itself lives in Turbo Ops.']],
      ['Writing your own questions for either sheet, and keeping the answers. The delivery questions are added to sfReceipt() and kept when Sign is pressed, just before sfSign(); the job sheet opens from lgxJobCheckIn(). Each is a feature the product still has to accept.'])}`;
}

/* ---------- Wiring ---------- */
Object.assign(OPS_SCREENS, { 'of-set-sheets': srpSheetsPage });
V2_SET_PAGES['of-set-sheets'] = 'Sign-off sheets';
{
  const baseRow = lgxJobRow;
  lgxJobRow = function (j) {
    const pays = srpPays(j), so = j.signoff;
    const flags = `<span class="ops-flag srp-work">${SRP_WORK[srpWork(j)]}</span><span class="ops-flag">Who pays: ${pays ? SRP_PAYS[pays] : 'not picked yet'}</span>${j.cause ? `<span class="ops-flag">Caused by: ${SRP_CAUSE[j.cause]}</span>` : ''}<span class="ops-flag">Total: ${j.total != null ? money(j.total) : 'not set'}</span>${so ? (so.skipped ? `<span class="ops-flag todo">Sheet not signed: ${esc(so.skipped)}</span>` : '<span class="ops-flag ok">Customer signed the sheet</span>') : ''}`;
    return baseRow.apply(this, arguments).replace('<div class="ops-flags">', `<div class="ops-flags">${flags}`)
      .replace('<div class="ops-rowacts">', `<div class="ops-rowacts">${so ? `<button type="button" class="secondary small" data-act="sheet" onclick="srpSheetView('${j.id}')">See the sign-off sheet</button>` : ''}<button type="button" class="secondary small" data-act="details" onclick="srpJobForm('${j.id}')">Job details</button>`);
  };
  const baseService = OPS_SCREENS['lg-service'];
  OPS_SCREENS['lg-service'] = function () {
    const tile = SRP_TILES.find((t) => t[0] === SRP.tile), all = LGX.jobs, args = arguments;
    let html;
    if (tile) LGX.jobs = all.filter(tile[2]);
    try { html = baseService.apply(this, args); } finally { LGX.jobs = all; }
    const at = [html.indexOf('<section class="card v2-order" id="v2-repair-link">'), html.indexOf('<div class="chiprow ops-tabs">')].find((n) => n >= 0);
    return at == null ? html + srpTilesHtml() : html.slice(0, at) + srpTilesHtml() + html.slice(at);
  };
  /* The last check-in step: with the sheet on, the customer answers and signs first. */
  const baseCheckIn = lgxJobCheckIn;
  lgxJobCheckIn = function (id) {
    const j = lgxJob(id), next = j && LGX_CHECKIN_ORDER[LGX_CHECKIN_ORDER.indexOf(j.checkIn) + 1];
    if (next === 'complete' && SRP.sheet.on && !j.signoff) return srpSignForm(id);
    return baseCheckIn.apply(this, arguments);
  };
  /* The delivery receipt: the office's questions sit above the signature, and the answers stay on the order. */
  const baseReceipt = sfReceipt;
  sfReceipt = function () {
    const out = baseReceipt.apply(this, arguments), box = document.querySelector('.modal .sf-signbox');
    if (box && SRP.happy.length && !document.getElementById('srp-happy')) {
      box.insertAdjacentHTML('beforebegin', `<div class="srp-happy" id="srp-happy"><h3>A few questions for the customer</h3>${srpQsHtml(SRP.happy, 'srph')}</div>`);
      /* Sign can only be pressed once the name, signature and tick are in, so the answers are kept at that press, just before sfSign() runs. */
      document.getElementById('sf-sign')?.addEventListener('click', () => { const s = sfSale(), answers = srpAnswers('srp-happy', SRP.happy); if (s && answers) s.happy = answers; }, true);
    }
    return out;
  };
  if (typeof ssrDriverSign === 'function') {
    const baseDriver = ssrDriverSign;
    ssrDriverSign = function () {
      const s = sfSale(), answers = srpAnswers('srp-happy', SRP.happy), out = baseDriver.apply(this, arguments);
      if (s && answers && !document.querySelector('.modal') && s.deliveredAt) s.happy = answers;
      return out;
    };
  }
  const baseRender = render;
  render = function () {
    const out = baseRender.apply(this, arguments);
    if (document.querySelector('#app .ad-locked')) return out;
    const notes = document.querySelector('#app .ops-notes'), put = (html) => (notes ? notes.insertAdjacentHTML('beforebegin', html) : document.getElementById('app')?.insertAdjacentHTML('beforeend', html));
    if (S.page === 'of-settings' && !document.getElementById('srp-set-link'))
      put(`<section class="card v2-order" id="srp-set-link"><h2>Sign-off sheets</h2><div class="sx-morelist"><button type="button" class="sx-morerow" data-set="of-set-sheets" onclick="go('of-set-sheets')"><span><strong>Sign-off sheets</strong><small>The questions a customer answers at delivery, and at the end of a repair or cleanout.</small></span>${icon('arrow', 18)}</button></div></section>`);
    if (S.page === 'of-order' && typeof OF === 'object' && OF.id && !document.getElementById('srp-order-happy')) {
      const s = ofSale(OF.id);
      if (s && s.happy) put(`<section class="card v2-order" id="srp-order-happy"><h2>Delivery sign-off sheet</h2><p>What the customer said when the building was delivered${s.signatures?.receipt?.driver ? ' (the driver signed for them)' : ''}.</p>${srpAnswersHtml(s.happy)}</section>`);
    }
    return out;
  };
}

/* ---------- Sample data: who pays, who caused it and a total on the made-up jobs ---------- */
{
  const set = (re, patch) => { const j = LGX.jobs.find((x) => x.sample && re.test(x.title)); if (j) Object.assign(j, patch); };
  set(/anchors/i, { billTo: 'customer', total: 120 });
  set(/Warranty: double door/i, { billTo: 'warranty', cause: 'builder', total: 0 });
  set(/damaged trim board/i, { billTo: 'driver', cause: 'driver', total: 85 });
  set(/Repossessed unit/i, { billTo: 'rto', cause: 'customer', total: 150 });
}
render();
