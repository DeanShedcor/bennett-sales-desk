/* qc-simple.js: a shorter, faster Plant QC side. Loaded last.

   What the owner picked, one by one (nine multiple-choice answers):
   1. The waiting buildings show one time. The second "Work waiting" list is gone from the daily page.
   2. Old failures and open reports live on the Report screen, each with a small picture of the building.
   3. One row of tabs with counts: To check, Rework, Final sign-off, More. No row of status buttons.
   4. Two button names open a building: "Check" (your turn) and "Open" (just look).
   5. Short rows with a small picture, not big cards. Tap the picture to make it bigger.
   6. Rework and on-hold rows say what is really going on.
   7. A building's check starts on the questions. The rest sits behind "Building details".
   8. One group of questions at a time, with a line you can tap to jump and a Next button.
   9. A shorter "No": the reasons that fit, a photo button, and "Add a note".

   Nothing the older files do is rewritten. Each piece wraps a function that is already there, or tidies
   the page after it is drawn. Rules that already hold (what a "No" needs before it can go to rework,
   who may send a building back, the ask-first on "Yes to the rest") are untouched.

   Turbo Assist record: the QC Dashboard lists (Awaiting QC, Failures, Open reports) and the failure form.
   The one-group-at-a-time check, the short rows and the reason-picks-the-type shortcut are features the
   product still has to accept. */

const QS = {
  show: 'check', /* which buildings the daily list shows: check, hold or ship */
  g: {}, /* serial -> the group of questions on screen */
  det: false, /* "Building details" open */
  more: false, /* the More menu */
};

const qsOn = () => !(typeof PP === 'object' && PP.raw);
const qsShown = (serial) => (typeof tpShown === 'function' ? tpShown(serial) : serial);
const qsPool = () => (typeof adLimited === 'function' && adLimited() && typeof adSeesRec === 'function' ? Q.builds.filter(adSeesRec) : Q.builds);
const QS_CHECK = ['In QA', 'Ready for QA'];
/* "5 hours", then whole days from one day on. */
const qsAge = (t) => { const h = Math.max(0, Math.round((Date.now() - t) / HOUR)); return h < 1 ? 'under an hour' : h < 24 ? plural(h, 'hour') : plural(Math.round(h / 24), 'day'); };
const QS_SHOW = { check: (b) => QS_CHECK.includes(qcStatus(b)), hold: (b) => qcStatus(b) === 'On hold', ship: (b) => qcStatus(b) === 'Ready to ship' };
const QS_SHOW_NAME = { check: 'To check', hold: 'On hold', ship: 'Ready to ship' };

/* 4. "Check" when the next move is the inspector's. "Open" when it is only to look. */
function qsTurn(b) {
  const st = qcStatus(b);
  return QS_CHECK.includes(st) || st === 'Needs sign-off' || (st === 'In rework' && openRework(b).some((r) => r.step === 1));
}

/* 6. One plain line that says where the building stands. */
function qsLine(b) {
  const st = qcStatus(b);
  if (st === 'Ready to ship') return ['Signed off. Ready to ship.', ''];
  if (st === 'On hold') return [`On hold ${qsAge(b.hold.at)} · ${String(b.hold.reason || '').replace(/^./, (c) => c.toLowerCase())}`, 'bad'];
  if (st === 'In rework') {
    const open = openRework(b), fixed = open.filter((r) => r.step === 1).length, todo = open.length - fixed;
    const since = Math.min(...open.map((r) => r.openedAt));
    return [`In rework ${qsAge(since)} · ${[fixed && `${fixed} fixed`, todo && `${todo} to fix`].filter(Boolean).join(', ')}${fixed && !todo ? ' · look again' : ''}`, 'bad'];
  }
  if (st === 'Needs sign-off') return ['Passed its check · ready for final sign-off', 'good'];
  if (st === 'In QA') { const t = tally(b); return [`Check started · ${t.answered} of ${t.total} answered`, 'now']; }
  return [b.days_in_stage < 1 ? 'Came in today' : `Waiting ${plural(b.days_in_stage, 'day')}`, ''];
}

/* 5. One short row per building. The picture opens the big picture (the same one the cards used). */
{
  const baseCard = floorCard;
  floorCard = function (b) {
    if (!qsOn()) return baseCard(b);
    const [line, tone] = qsLine(b), turn = qsTurn(b), co = openChanges(b).length;
    return `<article class="card qc-card qs-row" data-st="${esc(qcStatus(b))}">
      ${thumb(b)}
      <div class="grow qs-rowtext"><h3>${esc(b.serial)}</h3><p class="qs-model">${esc(b.size)} ${esc(b.style)}${b.customer ? ` <small>· for ${esc(b.customer)}</small>` : ''}</p>
        <p class="qs-waitrow"><span class="qs-wait ${tone}">${esc(line)}</span>${co ? ' <span class="pill amber">Change order open</span>' : ''}${b.saleId ? ' <span class="pill blue">Sold in this tab</span>' : ''}</p></div>
      <button class="${turn ? 'primary' : 'secondary'} qc-open" onclick="openBuild('${b.serial}')" aria-label="${turn ? 'Check' : 'Open'} ${esc(qsShown(b.serial))}">${turn ? 'Check' : 'Open'}</button>
    </article>`;
  };
  const baseThumb = thumb;
  thumb = function (b, big) {
    const html = baseThumb(b, big);
    return qsOn() ? html.replace(/aria-label="Open the 3D model for [^"]*"/, `aria-label="Make the picture of ${esc(qsShown(b.serial))} bigger" title="Tap to make the picture bigger"`) : html;
  };
  /* The same row, for screens that list a building next to something else. */
  buildingLine = function (b) {
    const [line, tone] = qsLine(b), turn = qsTurn(b);
    return `<div class="qc-bline">${thumb(b)}<div class="grow"><strong>${esc(b.serial)}</strong><small>${esc(b.size)} ${esc(b.style)}</small><small class="qs-wait ${tone}">${esc(line)}</small></div><button class="${turn ? 'primary' : 'secondary'} small" onclick="openBuild('${b.serial}')">${turn ? 'Check' : 'Open'}</button></div>`;
  };
}

/* 1, 3. The daily list: the buildings for the tab that is on. A search looks at every building. */
{
  const baseList = floorList;
  floorList = function () {
    if (!qsOn()) return baseList();
    const all = Q.builds, status = Q.f.status, searching = !!Q.f.q.trim();
    if (!searching) Q.builds = all.filter(QS_SHOW[QS.show] || QS_SHOW.check);
    Q.f.status = 'All';
    let html;
    try { html = baseList(); } finally { Q.builds = all; Q.f.status = status; }
    if (!searching) {
      html = html.replace(/<h2 class="sectionhead qc-group">[\s\S]*?<\/h2>/g, '');
      if (!/qc-card/.test(html)) {
        const none = { check: ['Nothing is waiting for a check', 'Every building here has been checked.'], hold: ['Nothing is on hold', 'No building is on hold right now.'], ship: ['Nothing is ready to ship', 'No building has its final sign-off yet.'] }[QS.show] || ['Nothing here', ''];
        html = `<div class="panel emptystate"><strong>${none[0]}</strong><p>${none[1]}</p></div>`;
      }
    }
    return html.replace(/class="cards qc-floor"/g, 'class="cards qc-floor qs-list"');
  };
}
function qsShow(k) { QS.show = k; QS.keep = true; QS.more = false; Q.f.q = ''; Q.f.status = 'All'; go('qc'); }

/* 3. One row of tabs, with counts. */
function qsCounts() {
  const pool = qsPool(), n = (test) => pool.filter(test).length;
  return { check: n(QS_SHOW.check), rework: n((b) => qcStatus(b) === 'In rework'), sign: n((b) => qcStatus(b) === 'Needs sign-off'), hold: n(QS_SHOW.hold), ship: n(QS_SHOW.ship) };
}
function qsTabs() {
  const c = qsCounts(), p = S.page;
  const cur = p === 'qc' ? (QS.show === 'check' ? 'check' : QS.show) : p === 'qc-rework' ? 'rework' : p === 'qc-signoff' ? 'sign' : p === 'qc-report' ? 'report' : p === 'qc-changes' ? 'changes' : '';
  const tab = (k, name, n, fn) => `<button type="button" class="chipbtn${k === cur ? ' on' : ''}" data-qs-tab="${k}" aria-pressed="${k === cur}" onclick="${fn}">${name}${n != null ? ` <span class="ops-n">${n}</span>` : ''}</button>`;
  const inMore = { hold: 'On hold', ship: 'Ready to ship', report: 'Report', changes: 'Change orders' }[cur];
  const item = (k, name, n, fn) => `<button type="button" class="qs-moreitem${k === cur ? ' on' : ''}" data-qs-tab="${k}" role="menuitem" onclick="${fn}"><span>${name}</span>${n != null ? `<span class="ops-n">${n}</span>` : ''}</button>`;
  return `${tab('check', 'To check', c.check, "qsShow('check')")}${tab('rework', 'Rework', c.rework, "QS.more=false;go('qc-rework')")}${tab('sign', '<span class="qs-long">Final sign-off</span><span class="qs-short">Sign-off</span>', c.sign, "QS.more=false;Q.signSerial=null;go('qc-signoff')")}
    <span class="qs-morewrap"><button type="button" class="chipbtn${inMore ? ' on' : ''}" id="qs-morebtn" aria-haspopup="true" aria-expanded="${QS.more}" onclick="qsMore()">${inMore ? `More: ${inMore}` : 'More'} <span aria-hidden="true">▾</span></button>
    <span class="qs-morelist" id="qs-morelist" role="menu" ${QS.more ? '' : 'hidden'}>${item('hold', 'On hold', c.hold, "qsShow('hold')")}${item('ship', 'Ready to ship', c.ship, "qsShow('ship')")}${item('report', 'Report', null, "QS.more=false;go('qc-report')")}${item('changes', 'Change orders', null, "QS.more=false;go('qc-changes')")}</span></span>`;
}
function qsMore() {
  QS.more = !QS.more;
  const list = document.getElementById('qs-morelist'), btn = document.getElementById('qs-morebtn');
  if (list) list.hidden = !QS.more;
  if (btn) btn.setAttribute('aria-expanded', QS.more);
}
document.addEventListener('click', (e) => {
  if (QS.more && !e.target.closest?.('.qs-morewrap')) { QS.more = false; const l = document.getElementById('qs-morelist'); if (l) l.hidden = true; document.getElementById('qs-morebtn')?.setAttribute('aria-expanded', 'false'); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && QS.more) qsMore(); });

/* 1, 2. The daily page: no status buttons, no second list, no failures table. */
{
  const baseHome = QC_SCREENS.qc;
  QC_SCREENS.qc = function (...args) {
    const html = baseHome.apply(this, args);
    if (!qsOn() || typeof html !== 'string') return html;
    const box = document.createElement('div');
    box.innerHTML = html;
    box.querySelector('.tp-dash')?.remove();
    box.querySelector('.qc-filter .chiprow')?.parentElement?.remove();
    const today = box.querySelector('.today');
    if (today) {
      const c = counters();
      today.outerHTML = `<p class="qs-stats"><span><strong>${c.passedToday}</strong> passed today</span><span><strong>${c.rate}%</strong> passed the first time this week</span></p>`;
    }
    const h1 = box.querySelector('.pagehead h1');
    if (h1 && QS.show !== 'check' && !Q.f.q.trim()) h1.textContent = QS.show === 'hold' ? 'Buildings on hold.' : 'Buildings ready to ship.';
    const lede = box.querySelector('.pagehead .lede');
    if (lede) lede.textContent = QS.show === 'check' ? 'The building that has waited longest is first. Tap a picture to make it bigger.' : QS.show === 'hold' ? 'These are stopped until someone takes the hold off.' : 'These have their final sign-off.';
    return box.innerHTML;
  };

  /* 2. The Report screen holds the failures and the open reports again. */
  const baseReport = QC_SCREENS['qc-report'];
  QC_SCREENS['qc-report'] = function (opt) {
    if (opt?.ppFull || !qsOn()) return baseReport.call(this, opt);
    const html = baseReport.call(this, { ppFull: true });
    if (typeof html !== 'string') return html;
    const box = document.createElement('div');
    box.innerHTML = html;
    const dash = box.querySelector('.tp-dash');
    if (dash) {
      const folds = [...dash.querySelectorAll(':scope > details.tp-fold')];
      folds.slice(0, Math.max(0, folds.length - 2)).forEach((f) => f.remove()); /* the two waiting lists are the daily list */
      dash.querySelector('.tp-qcset')?.remove(); /* the QC rules stay on the daily page */
      dash.classList.add('qs-reportdash');
      const h2 = dash.querySelector('.panelhead h2'), lead = dash.querySelector(':scope > p.muted');
      if (h2) h2.textContent = 'Failures and open reports';
      if (lead) lead.textContent = 'Every failure, newest first, with a picture of the building. Tap a picture to make it bigger.';
    }
    return box.innerHTML;
  };
  if (typeof TP === 'object' && TP.dash?.open) TP.dash.open.failures = true;

  /* Rework: the buildings first, in plain words, then each thing to fix. On-hold buildings sit under them. */
  const baseRework = QC_SCREENS['qc-rework'];
  QC_SCREENS['qc-rework'] = function (...args) {
    const html = baseRework.apply(this, args);
    if (!qsOn() || typeof html !== 'string') return html;
    const pool = qsPool(), rw = pool.filter((b) => qcStatus(b) === 'In rework').sort((a, b) => Number(qsTurn(b)) - Number(qsTurn(a))), hold = pool.filter(QS_SHOW.hold);
    const list = (title, rows) => (rows.length ? `<h2 class="sectionhead qc-group qs-sub">${title} <small>${rows.length}</small></h2><div class="cards qc-floor qs-list">${rows.map(floorCard).join('')}</div>` : '');
    const top = typeof pgSerialFirst === 'function' ? pgSerialFirst(list('Buildings in rework', rw) + list('On hold', hold)) : list('Buildings in rework', rw) + list('On hold', hold);
    const things = '<h2 class="sectionhead qc-group qs-sub">Each thing to fix</h2>';
    return /<div class="today">/.test(html) ? html.replace('<div class="today">', `${top}${things}<div class="today">`) : top + html;
  };
}

/* 2. Failures, each with a small picture. A sample record from before today has no picture of its own,
      so it shows a picture of the same kind of building and says so. */
function qsStylePic(style) {
  const name = String(style || '').split(' · ')[0];
  return Q.builds.find((b) => b.model_image && b.style === name) || null;
}
function qsPic(serial, style) {
  const b = serial && build(serial);
  if (b) return showModel(b.serial);
  const like = qsStylePic(style);
  if (!like) return toast('There is no picture for this one.');
  modal(esc(String(style).split(' · ')[0]), `<div class="qc-modelbig"><img src="${esc(like.model_image)}" alt="${esc(like.style)}"></div><p class="lede-small">This is a picture of the same kind of building. The old sample record has no picture of its own.</p>`);
}
function qsPicBtn(serial, style) {
  const b = serial && build(serial), like = b || qsStylePic(style), src = like?.model_image;
  return `<button type="button" class="qc-thumb qs-mini" onclick="qsPic('${b ? b.serial : ''}','${esc(String(style || '')).replace(/'/g, '')}')" aria-label="Make the picture bigger" title="Tap to make the picture bigger">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : icon('lot', 22)}</button>`;
}
if (typeof tpFailRows === 'function') {
  tpFailRows = function () {
    const live = Q.rework.map((r) => ({ group: ITEM[r.itemId]?.area || 'Other', item: r.item, id: r.serial, serial: tpShown(r.serial), model: build(r.serial) ? tpModel(build(r.serial)) : '', by: r.by, at: r.openedAt, open: r.step < 2 }));
    const old = Q.defects.map((d) => ({ group: d.section, item: d.item, id: '', serial: d.serial, model: d.style, by: 'Sample record', at: d.openedAt, open: false }));
    return live.concat(old).sort((a, b) => b.at - a.at);
  };
  const baseTable = tpFailTable;
  tpFailTable = function () {
    if (!qsOn()) return baseTable();
    const all = tpFailRows(), size = 8, pages = Math.max(1, Math.ceil(all.length / size)), page = Math.min(TP.dash.page, pages - 1), rows = all.slice(page * size, page * size + size);
    if (!all.length) return '<p>No QC failures yet.</p>';
    return `<div class="tp-tablewrap"><table class="tp-table qs-failtable"><thead><tr><th>Picture</th><th>What failed</th><th class="qs-wide">Building</th><th class="qs-wide">Part</th><th class="qs-wide">Inspector</th><th class="qs-wide">When</th><th>Status</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${qsPicBtn(r.id, r.model)}</td><td>${esc(r.item)}<small class="qs-narrow"><strong>${esc(r.serial)}</strong> · ${esc(r.model)} · ${when(r.at)}</small></td><td class="qs-wide"><strong>${esc(r.serial)}</strong><br><small>${esc(r.model)}</small></td><td class="qs-wide">${esc(r.group)}</td><td class="qs-wide">${esc(r.by)}</td><td class="qs-wide">${when(r.at)}</td><td><span class="pill ${r.open ? 'red' : 'ghost'}">${r.open ? 'Open' : 'Fixed'}</span></td></tr>`).join('')}</tbody></table></div>
      <div class="tp-pager"><button type="button" class="secondary small" ${page ? '' : 'disabled'} onclick="TP.dash.page=${page - 1};tpDashRedraw()">Newer</button><span>Page ${page + 1} of ${pages} · ${tpPlural(all.length, 'failure')}</span><button type="button" class="secondary small" ${page < pages - 1 ? '' : 'disabled'} onclick="TP.dash.page=${page + 1};tpDashRedraw()">Older</button></div>`;
  };
  tpReportRows = function () {
    const q = TP.dash.q2.trim().toLowerCase();
    const rows = Q.builds.filter((b) => b.results[QC] && openRework(b).length).filter((b) => !q || `${tpShown(b.serial)} ${b.serial} ${tpModel(b)}`.toLowerCase().includes(q));
    return rows.length ? rows.map((b) => `<div class="tp-drow bad qs-drow">${thumb(b)}<span class="grow"><strong>${esc(tpShown(b.serial))}</strong> · ${esc(tpModel(b))}<br><small>${openRework(b).length} still to fix · checked ${when(b.results[QC].at)}</small></span><button type="button" class="${qsTurn(b) ? 'primary' : 'secondary'} small" onclick="openBuild('${b.serial}')">${qsTurn(b) ? 'Check' : 'Open'}</button></div>`).join('') : '<p>No report has anything left to fix.</p>';
  };
}

/* 9. A shorter "No". Tapping a reason also picks the kind of problem, so the rule that a failure needs
      one still holds. "Something else" shows the kinds and the note box. */
const QS_KIND = {
  'Not square': 'Wrong size or position', 'Wrong spacing': 'Wrong size or position', 'Loose or squeaks': 'Gap or poor fit', 'Board is damaged': 'Damage or rust',
  'In the wrong place': 'Wrong size or position', 'Wrong size': 'Wrong size or position', 'Not nailed tight': 'Shiners or nails', 'Gap showing': 'Gap or poor fit',
  'Missed a spot': 'Paint or finish flaw', 'Runs or drips': 'Paint or finish flaw', 'Wrong color': 'Wrong color', 'Needs another coat': 'Paint or finish flaw',
  'Screw missed the frame': 'Roof screws or metal', 'Metal is bent or scratched': 'Roof screws or metal', 'Edge could leak': 'Gap or poor fit', 'Trim is loose': 'Gap or poor fit',
  'It is missing': 'Missing item or option', 'It is damaged': 'Damage or rust', 'It does not work': 'Missing item or option', 'It is the wrong one': 'Wrong size or position',
};
const qsQuickList = (id) => (typeof PP_QUICK === 'object' && (PP_QUICK[ITEM[id]?.area] || PP_QUICK_LAST)) || [];
function qsQuick(id, n) {
  const a = draftOf(build(Q.serial)).answers[id], text = qsQuickList(id)[n], kind = QS_KIND[text];
  if (a.quick !== text) { if (kind && QC_CONFIG.defectTypes.includes(kind)) a.defect = kind; a.qsElse = false; }
  else if (a.defect === kind) a.defect = null;
  ppQuick(id, n);
}
function qsElse(id) {
  const a = draftOf(build(Q.serial)).answers[id];
  a.qsElse = !a.qsElse;
  if (a.qsElse) { if (a.quick && a.note === a.quick) a.note = ''; if (a.quick && a.defect === QS_KIND[a.quick]) a.defect = null; a.quick = null; a.qsNote = true; }
  render();
  if (a.qsElse) document.getElementById('note-' + id)?.focus();
}
function qsNote(id) {
  draftOf(build(Q.serial)).answers[id].qsNote = true;
  render();
  document.getElementById('note-' + id)?.focus();
}
if (typeof ppQuick === 'function') {
  const baseForm = failForm;
  failForm = function (i, a) {
    const html = baseForm(i, a);
    if (!qsOn()) return html;
    const box = document.createElement('div');
    box.innerHTML = html;
    const root = box.querySelector('.qc-fail'), quick = root?.querySelector('.pp-quick'), types = root?.querySelector(':scope > .chiprow'), note = root?.querySelector(':scope > label.field'), miss = root?.querySelector('.qc-missing');
    if (!root || !quick || !types || !note) return html;
    const list = qsQuickList(i.id), ownNote = (a.note || '').trim() && !list.includes(a.note);
    const other = a.qsElse || (a.defect && !a.quick), open = other || a.qsNote || ownNote || a.severity;
    root.classList.add('qs-fail');
    quick.querySelector('h4')?.remove();
    quick.querySelectorAll('button').forEach((btn, n) => btn.setAttribute('onclick', `qsQuick('${i.id}',${n})`));
    quick.querySelector('.chiprow')?.insertAdjacentHTML('beforeend', `<button type="button" class="chipbtn qs-else${other ? ' on' : ''}" aria-pressed="${!!other}" onclick="qsElse('${i.id}')">Something else</button>`);
    root.querySelector('h4')?.after(quick);
    const kinds = document.createElement('div');
    kinds.className = 'qs-kinds';
    kinds.hidden = !other;
    kinds.innerHTML = '<small>What kind of problem is it?</small>';
    kinds.append(types);
    quick.after(kinds);
    const photos = [...root.querySelectorAll(':scope > .qc-photo')];
    photos[0]?.querySelector('label')?.classList.add('qs-photobtn');
    let at = kinds;
    for (const p of photos) { at.after(p); at = p; }
    const more = document.createElement('div');
    more.className = 'qs-more';
    more.hidden = !open;
    const sev = root.querySelector(':scope > .tp-sev');
    more.append(note);
    if (sev) more.append(sev);
    at.after(more);
    if (!open) more.insertAdjacentHTML('beforebegin', `<button type="button" class="link qs-addnote" onclick="qsNote('${i.id}')">${icon('plus', 16)} Add a note</button>`);
    if (miss) root.append(miss);
    return box.innerHTML;
  };
}

/* 7, 8. A building's own screen: questions first, one group at a time. */
{
  const baseOpen = openBuild;
  openBuild = function (serial) {
    delete QS.g[serial];
    QS.det = false;
    return baseOpen.apply(this, arguments);
  };
}
function qsDetails() {
  QS.det = !QS.det;
  const box = document.getElementById('qs-details'), btn = document.getElementById('qs-detbtn');
  if (box) box.hidden = !QS.det;
  if (btn) { btn.setAttribute('aria-expanded', QS.det); btn.textContent = QS.det ? 'Hide details' : 'Building details'; }
  if (QS.det) document.getElementById('qs-hd')?.scrollIntoView({ block: 'start' });
}
/* The groups that have a question for this building, in order. */
function qsGroups(b) {
  const ans = draftOf(b).answers;
  return CHECK[QC].map((s, n) => {
    const items = s.items.filter((i) => !skipReason(b, i));
    const bad = items.some((i) => ans[i.id]?.r === 'fail'), done = items.every((i) => ans[i.id]?.r);
    return { n, name: s.section, items: items.length, left: items.filter((i) => !ans[i.id]?.r).length, state: bad ? 'bad' : done ? 'done' : '' };
  }).filter((g) => g.items);
}
function qsGo(k) {
  const b = build(Q.serial);
  if (!b) return;
  QS.g[b.serial] = k;
  render();
  const hd = document.getElementById('qs-hd');
  scrollTo(0, hd ? Math.max(0, hd.getBoundingClientRect().top + scrollY - 70) : 0);
}
/* The line of groups: tap it to see every group and jump to one. */
function qsJump() {
  const b = build(Q.serial);
  if (!b) return;
  const groups = qsGroups(b), k = QS.g[b.serial];
  modal('Jump to a group', `<p class="muted">Green is done. Red has a No. Gray still has questions.</p><div class="qc-pick qs-jump">${groups.map((g, n) => `<button type="button" class="secondary${n === k ? ' on' : ''}" onclick="closeModal();qsGo(${n})"><span><i class="qs-dot ${g.state}"></i>${n + 1}. ${esc(g.name)}</span><span class="pill ${g.state === 'bad' ? 'red' : g.state === 'done' ? 'good' : 'ghost'}">${g.state === 'bad' ? 'Has a No' : g.state === 'done' ? 'Done' : `${g.left} left`}</span></button>`).join('')}</div>`);
}
function qsInspect(app) {
  const b = build(Q.serial);
  if (!b || app.querySelector('#qs-hd')) return;
  const head = app.querySelector(':scope > header.pagehead'), stack = app.querySelector(':scope > .stack');
  if (!head || !stack) return;
  /* 7. A short top line, and everything that is not a question behind one button. */
  const det = document.createElement('div');
  det.id = 'qs-details';
  det.className = 'qs-details';
  det.hidden = !QS.det;
  let el = head.nextElementSibling;
  while (el && el !== stack) { const next = el.nextElementSibling; det.append(el); el = next; }
  while (stack.nextElementSibling) det.append(stack.nextElementSibling);
  const [line, tone] = qsLine(b), co = openChanges(b).length;
  head.classList.add('qs-hidden');
  head.insertAdjacentHTML('afterend', `<div class="qs-hd" id="qs-hd">${thumb(b)}<div class="grow"><strong>${esc(qsShown(b.serial))}</strong><span>${esc(b.size)} ${esc(b.style)}</span><small class="qs-wait ${tone}">${esc(line)}</small>${co ? '<small class="qs-wait now">Change order open. See Building details.</small>' : ''}</div><button type="button" class="secondary small" id="qs-detbtn" aria-expanded="${QS.det}" aria-controls="qs-details" onclick="qsDetails()">${QS.det ? 'Hide details' : 'Building details'}</button></div>`);
  const lede = head.querySelector('.lede');
  if (lede) det.insertAdjacentHTML('afterbegin', `<p class="qs-order">${lede.innerHTML}</p>`);
  document.getElementById('qs-hd').after(det);
  /* 8. One group at a time. Only when the questions are on screen. */
  const bar = stack.querySelector('#qc-bar');
  if (!bar) return;
  const hold = [...stack.querySelectorAll(':scope > p')].find((p) => p.querySelector('button[onclick^="holdModal"]'));
  if (hold) det.append(hold);
  const groups = qsGroups(b);
  if (!groups.length) return;
  let k = QS.g[b.serial];
  if (!(k >= 0 && k < groups.length)) { k = groups.findIndex((g) => g.left); if (k < 0) k = groups.length - 1; QS.g[b.serial] = k; }
  const cur = groups[k], panels = [...stack.querySelectorAll(':scope > section.panel')];
  stack.classList.add('qs-stack');
  stack.querySelectorAll(':scope > h2.qc-area').forEach((h) => h.classList.add('qs-hidden'));
  panels.forEach((p, n) => p.classList.toggle('qs-hidden', n !== cur.n));
  const intro = stack.querySelector(':scope > p.muted');
  if (intro) intro.classList.add(k > 0 || groups.some((g) => g.left < g.items) ? 'qs-hidden' : 'qs-intro');
  const panel = panels[cur.n];
  if (!panel) return;
  panel.classList.add('qs-group');
  const h2 = panel.querySelector('.panelhead h2');
  if (h2) h2.innerHTML = `${esc(cur.name)} <small class="qs-gno">group ${k + 1} of ${groups.length}</small>`;
  const rest = panel.querySelector('.qc-rest');
  if (rest) {
    panel.querySelector('.panelhead')?.after(rest);
    const btn = rest.querySelector('button');
    if (btn && cur.left === cur.items) { const svg = btn.querySelector('svg'); btn.textContent = ` Yes to all ${cur.items}`; if (svg) btn.prepend(svg); }
  }
  const word = (g) => (g.state === 'bad' ? 'has a No' : g.state === 'done' ? 'done' : `${g.left} left`);
  panel.insertAdjacentHTML('beforebegin', `<button type="button" class="qs-prog" id="qs-prog" onclick="qsJump()" aria-label="Group ${k + 1} of ${groups.length}: ${esc(cur.name)}. Tap to jump to another group.">${groups.map((g, n) => `<i class="${g.state}${n === k ? ' cur' : ''}" title="${esc(g.name)}: ${word(g)}"></i>`).join('')}<span>All groups</span></button>`);
  const prev = groups[k - 1], next = groups[k + 1], firstOpen = groups.findIndex((g) => g.left);
  const lastNote = next ? '' : firstOpen >= 0
    ? `<p class="qs-last">This is the last group. ${firstOpen === k ? 'Answer what is left here, then press the button at the bottom.' : `<button type="button" class="link inline" onclick="qsGo(${firstOpen})">Go to the first question with no answer</button>`}</p>`
    : '<p class="qs-last">Every question has an answer. Press the button at the bottom.</p>';
  panel.insertAdjacentHTML('afterend', `<div class="qs-nav" id="qs-nav">${prev ? `<button type="button" class="secondary" id="qs-back" onclick="qsGo(${k - 1})" aria-label="Back to ${esc(prev.name)}">← Back</button>` : '<span></span>'}${next ? `<button type="button" class="${cur.left ? 'secondary' : 'primary'}" id="qs-next" onclick="qsGo(${k + 1})">Next: ${esc(next.name)} →</button>` : ''}</div>${lastNote}`);
}

/* 4. Two names for the button that opens a building, wherever an older screen draws one. */
const QS_RENAME = { 'Review and sign off': 'Check', 'Check and do the final sign-off': 'Check', 'See why': 'Open', View: 'Open', 'Open building': 'Open', 'Open the building': 'Open', Inspect: 'Check', Correct: 'Open' };
function qsButtons(app) {
  for (const btn of app.querySelectorAll('button[onclick]')) {
    const on = btn.getAttribute('onclick');
    if (!/^openBuild\(|^Q\.signSerial='[^']*';go\('qc-signoff'\)$/.test(on) || btn.classList.contains('qc-open') || btn.closest('.actions')) continue;
    const text = btn.textContent.trim();
    if (QS_RENAME[text]) { btn.textContent = QS_RENAME[text]; if (QS_RENAME[text] === 'Check') btn.classList.replace('secondary', 'primary'); }
  }
}

/* After the page is drawn: the tab row, the two button names, and the building's own screen. */
function qsDress() {
  if (!qsOn() || document.body.dataset.side !== 'qc') return;
  const app = document.getElementById('app'), p = S.page;
  if (!app) return;
  const listPage = ['qc', 'qc-rework', 'qc-signoff', 'qc-report', 'qc-changes'].includes(p);
  let tabs = document.getElementById('qs-tabs');
  if (listPage && !tabs) {
    const old = document.getElementById('smp-qcsub');
    if (old) { old.id = 'qs-tabs'; old.classList.add('qs-tabs'); old.innerHTML = qsTabs(); }
    else app.insertAdjacentHTML('afterbegin', `<div class="chiprow ops-tabs qs-tabs" id="qs-tabs">${qsTabs()}</div>`);
  } else if (!listPage) document.getElementById('smp-qcsub')?.remove();
  document.getElementById('smp-plantbar')?.classList.toggle('qs-hidden', !listPage);
  qsButtons(app);
  if (p === 'qc-inspect') qsInspect(app);
}
{
  const baseRender = render;
  render = function () {
    const r = baseRender.apply(this, arguments);
    try { qsDress(); } catch (e) { console.error(e); }
    return r;
  };
  /* The job view draws its own tab row a moment after the page; swap it for the one row with counts. */
  const app = document.getElementById('app');
  if (app && typeof MutationObserver === 'function') {
    let wait = 0;
    new MutationObserver(() => { if (wait) return; wait = requestAnimationFrame(() => { wait = 0; if (document.getElementById('smp-qcsub')) { try { qsDress(); } catch (e) { console.error(e); } } }); }).observe(app, { childList: true });
  }
  const baseGo = go;
  go = function (page) {
    /* The main "Buildings" button always lands on the buildings to check. Coming back from a building keeps the list as it was. */
    if (page === 'qc' && S.page !== 'qc-inspect' && !QS.keep) QS.show = 'check';
    QS.keep = false;
    QS.more = false;
    return baseGo.apply(this, arguments);
  };
  if (typeof QC_SCREENS === 'object' && QC_SCREENS[S.page]) render();
}
