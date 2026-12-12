/* Simpler screens, by job (PREVIEW). Loaded last.
   A temporary "Who is using the app?" slider stands in for a sign-in page. Each job sees only its own
   screens, with less on each one. "Super user" sees the whole app exactly as it was before this file.
   Everything here is done after the older files have drawn the page: this file hides, moves and groups
   what they drew. It wraps render() and go() and edits no older file.
   Turbo Assist decides who sees what by role (app_role, staffing_roles). This slider, the fewer menus and
   the grouped pages are a feature the product still has to accept.
   A test robot (navigator.webdriver) with no ?as= in the address starts as Super user with the slider
   closed, so the older checks see the app as before. ?as=office (or any job) starts as that job. */
const SMP = { job: 'super', pick: 'sales', open: false, otab: 'order', req: 'change', set: null, more: false, tools: {}, plantView: 'board' };
const SMP_JOBS = [
  ['sales', 'Sales', 'Salespeople and lot managers', 'home', ['Sell a building: cash, rent-to-own or finance', 'Follow up on leads at their lot', 'Look up an order and see where it is', 'See what is on the lot and ask for more stock', 'Ask for a repair'], ['Home', 'My lot', 'Orders', 'New sale'], 'The Office, plant and Logistics screens, prices and reports'],
  ['office', 'Office', 'Office coordinators', 'office', ['Review and approve new orders', 'Record payments and chase what is still owed', 'Answer change orders, stock orders and returns', 'Keep the company bills', 'Send a notice to the team'], ['To do', 'Orders', 'Payments', 'Requests', 'Company bills'], 'Reports, prices, people and settings. Those belong to the Owner'],
  ['plant', 'Plant', 'Plant manager, builders and QC', 'prod', ['See what to build next', 'Move a building through its build steps', 'Check and sign off a finished building', 'Accept change orders', 'Ask for a repair'], ['Building', 'Checking (QC)'], 'Money, the Office, Sales and Logistics screens'],
  ['logi', 'Logistics', 'Dispatchers', 'logi', ['Plan loads and pick a driver', 'Schedule repairs and cleanouts', 'Say yes or no to repair requests', 'Keep trailers, locations and the calendar up to date'], ['Dispatch', 'Driver’s day', 'Service jobs', 'Setup'], 'Prices, payments, reports, the Sales and Office screens'],
  ['driver', 'Driver', 'Drivers', 'lg-drive', ['See today’s load and each stop in order', 'Mark a stop arrived and delivered', 'Collect the customer’s signature', 'Ask for a repair'], ['Driver’s day'], 'Everything else. A driver has one screen'],
  ['owner', 'Owner', 'Owners and managers', 'of-dash', ['See the month: leads, sales and money', 'Read the reports', 'Set prices, promo codes and rules', 'Add people and decide what each can do', 'Add lots, plants, drivers and finance companies'], ['This month', 'Reports', 'Settings'], 'The day-to-day to-do lists stay with the Office'],
  ['super', 'Super user', 'You, while the app is being built', 'home', ['Everything, on every side, as it has been'], ['Sales desk', 'Office', 'Production', 'Plant QC', 'Logistics'], 'Nothing is hidden'],
];
const smpJob = (k = SMP.job) => SMP_JOBS.find((j) => j[0] === k) || SMP_JOBS[SMP_JOBS.length - 1];
const smpOn = () => SMP.job !== 'super';
const SMP_SIDES = { sales: ['sales'], office: ['office'], owner: ['office'], plant: ['prod', 'qc'], logi: ['logi'], driver: ['logi'] };
const SMP_OWNER_ONLY = ['of-reports', 'of-settings', 'of-prices', 'of-users', 'of-user', 'of-dash', 'of-reps', 'of-rep', 'of-cos', 'of-co', 'of-places', 'of-lot', 'of-plant', 'of-drivers', 'of-driver', 'of-dispatchers', 'of-leads'];
/* May this job open this page? */
function smpMay(page) {
  if (!smpOn()) return true;
  const side = typeof asSide === 'function' ? asSide(page) : 'sales';
  if (!SMP_SIDES[SMP.job].includes(side)) return false;
  if (SMP.job === 'office') return !(SMP_OWNER_ONLY.includes(page) || /^of-set-/.test(page));
  if (SMP.job === 'driver') return ['lg-drive', 'lg-load', 'lg-notes'].includes(page);
  return true;
}

/* ---------- the slider ---------- */
function smpDraw() {
  let el = document.getElementById('smp-pick');
  if (!el) { el = document.createElement('div'); el.id = 'smp-pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Who is using the app'); document.body.appendChild(el); }
  const i = SMP_JOBS.findIndex((r) => r[0] === SMP.pick), r = SMP_JOBS[i];
  el.innerHTML = `<div class="smp-in"><div class="smp-brand">BENNETT BUILDINGS</div><h1>Who is using the app?</h1>
    <p class="smp-sub">Slide to your job. You will only see the screens for that job.</p>
    <span class="smp-note">Temporary. This goes away when there is a sign-in page.</span>
    <div class="smp-slider" role="group" aria-label="Your job" style="--n:${SMP_JOBS.length}"><div class="smp-thumb" style="transform:translateX(${i * 100}%)"></div>${SMP_JOBS.map((x) => `<button type="button" data-job="${x[0]}" aria-pressed="${x[0] === SMP.pick}" onclick="SMP.pick='${x[0]}';smpDraw()">${x[1]}</button>`).join('')}</div>
    <div class="smp-card"><div><h2>${r[1]}</h2><p class="smp-who">${r[2]}</p><h3>THEIR JOBS</h3><ul>${r[4].map((j) => `<li>${j}</li>`).join('')}</ul><button type="button" class="smp-go" id="smp-go" onclick="smpGo()">Open the ${r[1]} screens →</button></div>
    <div><h3>WHAT THEY SEE ACROSS THE TOP</h3><div class="smp-menu">${r[5].map((m) => `<span>${m}</span>`).join('')}</div><p class="smp-hidden"><strong>Hidden from them:</strong> ${r[6]}.</p></div></div></div>`;
}
function smpOpen() { SMP.pick = SMP.job; SMP.open = true; document.body.setAttribute('data-smp-open', ''); if (typeof closeModal === 'function' && document.querySelector('.modal')) closeModal(); smpDraw(); window.scrollTo(0, 0); }
function smpSet(job) {
  SMP.job = smpJob(job)[0]; SMP.open = false; SMP.otab = 'order'; SMP.req = 'change'; SMP.set = null; SMP.more = false;
  document.body.setAttribute('data-job', SMP.job); document.body.removeAttribute('data-smp-open');
  try { sessionStorage.setItem('smp-job', SMP.job); } catch (e) { /* private window */ }
  smpChrome();
}
function smpGo(job) { smpSet(job || SMP.pick); go(smpJob()[3]); window.scrollTo(0, 0); }

/* ---------- the top of the screen: the tag, the Menu button, the extra menu choices ---------- */
function smpChrome() {
  const strip = document.querySelector('.previewstrip-in');
  let chip = document.getElementById('smp-chip');
  if (!chip && strip) { chip = document.createElement('button'); chip.type = 'button'; chip.id = 'smp-chip'; chip.className = 'smp-chip'; chip.setAttribute('onclick', 'smpOpen()'); strip.insertBefore(chip, strip.firstChild); }
  if (chip) { chip.textContent = smpJob()[1] + ' · change'; chip.setAttribute('aria-label', 'You are seeing the ' + smpJob()[1] + ' screens. Press to change.'); }
  const right = document.querySelector('.topbar-right'), bell = document.getElementById('ta-bell');
  if (right && bell && !document.getElementById('smp-menu')) bell.insertAdjacentHTML('afterend', '<button type="button" class="ta-topbtn smp-menubtn" id="smp-menu" onclick="smpMenu()" aria-haspopup="dialog"><span>Menu</span></button>');
  const nav = document.querySelector('.topnav'), bar = document.querySelector('.tabbar');
  const add = (box, html) => box && box.insertAdjacentHTML('beforeend', html);
  if (nav && !nav.querySelector('.smp-nav')) {
    add(nav, `<button class="smp-nav" data-smp="owner" data-smp-nav="of-dash" onclick="go('of-dash')">This month</button><button class="smp-nav" data-smp="owner" data-smp-nav="of-reports" onclick="go('of-reports')">Reports</button><button class="smp-nav" data-smp="owner" data-smp-nav="of-settings" onclick="smpSettings()">Settings</button>
      <button class="smp-nav" data-smp="logi" data-smp-nav="logi" onclick="go('logi')">Dispatch</button><button class="smp-nav" data-smp="logi" data-smp-nav="lg-drive" onclick="go('lg-drive')">Driver’s day</button><button class="smp-nav" data-smp="logi" data-smp-nav="lg-service" onclick="go('lg-service')">Service jobs</button><button class="smp-nav" data-smp="logi" data-smp-nav="setup" onclick="go('lg-fleet')">Setup</button>`);
  }
  if (bar && !bar.querySelector('.smp-nav')) {
    const ic = (n) => (typeof icon === 'function' ? icon(n, 22) : '');
    add(bar, `<button class="smp-nav" data-smp="office" data-smp-nav="of-bills" onclick="go('of-bills')">${ic('cash')}<span>Bills</span></button>
      <button class="smp-nav" data-smp="owner" data-smp-nav="of-dash" onclick="go('of-dash')">${ic('chart')}<span>This month</span></button><button class="smp-nav" data-smp="owner" data-smp-nav="of-reports" onclick="go('of-reports')">${ic('orders')}<span>Reports</span></button><button class="smp-nav" data-smp="owner" data-smp-nav="of-settings" onclick="smpSettings()">${ic('sliders')}<span>Settings</span></button>
      <button class="smp-nav" data-smp="logi" data-smp-nav="logi" onclick="go('logi')">${ic('truck')}<span>Dispatch</span></button><button class="smp-nav" data-smp="logi" data-smp-nav="lg-drive" onclick="go('lg-drive')">${ic('wheel')}<span>Driver’s day</span></button><button class="smp-nav" data-smp="logi" data-smp-nav="lg-service" onclick="go('lg-service')">${ic('build')}<span>Service jobs</span></button><button class="smp-nav" data-smp="logi" data-smp-nav="setup" onclick="go('lg-fleet')">${ic('sliders')}<span>Setup</span></button>`);
  }
}
function smpMenu() {
  const row = (name, text, fn) => `<button type="button" class="sx-morerow" onclick="closeModal();${fn}"><span><strong>${name}</strong><small>${text}</small></span></button>`;
  modal('Menu', `<div class="sx-morelist" id="smp-menulist">${row('Answers', 'Look up how something works.', 'taOpenAnswers()')}${SMP.job === 'owner' ? row('People and what they can do', 'Add a person, or change what someone may see.', "go('of-users')") : ''}${row('Change who is using the app', 'Go back to the job slider. You are seeing: ' + smpJob()[1] + '.', 'smpOpen()')}</div>`);
}
function smpSettings() { SMP.set = null; S.page === 'of-settings' ? render() : go('of-settings'); }

/* ---------- after each page is drawn ---------- */
const smpHide = (el, on = true) => el && el.classList.toggle('smp-hide', on);
const smpHead = (el) => (el.querySelector('h1,h2,h3')?.innerText || '').replace(/\s+/g, ' ').trim();
const smpTabs = (id, list, cur, fn) => `<div class="chiprow ops-tabs smp-tabs" id="${id}">${list.map(([k, name, n]) => `<button type="button" class="chipbtn${k === cur ? ' on' : ''}" data-smp-tab="${k}" aria-pressed="${k === cur}" onclick="${fn}('${k}')">${name}${n != null ? ` <span class="ops-n">${n}</span>` : ''}</button>`).join('')}</div>`;
function smpAfter(sel, html, id) { if (document.getElementById(id)) return; const at = document.querySelector(sel); if (at) at.insertAdjacentHTML('afterend', html); }
function smpLight() {
  const p = S.page, nav = typeof opsNav === 'function' ? opsNav(p) : p;
  const lit = SMP.job === 'owner' ? (p === 'of-dash' ? 'of-dash' : p === 'of-reports' ? 'of-reports' : 'of-settings')
    : SMP.job === 'logi' ? (['lg-fleet', 'lg-places', 'lg-cal'].includes(p) ? 'setup' : p === 'lg-drive' ? 'lg-drive' : p === 'lg-service' ? 'lg-service' : 'logi')
    : SMP.job === 'office' ? nav : null;
  document.querySelectorAll('.smp-nav').forEach((b) => { const on = b.dataset.smp === SMP.job && b.dataset.smpNav === lit; b.classList.toggle('active', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  if (SMP.job === 'sales') {
    const to = p === 'performance' ? 'home' : p === 'stock' ? 'lot' : null;
    if (to) document.querySelectorAll(`[data-for="sales"][data-nav="${to}"]`).forEach((b) => { b.classList.add('active'); b.setAttribute('aria-current', 'page'); });
  }
}
/* 17. Tables: the search box shows; the other tools open from one Tools button. */
function smpTools() {
  document.querySelectorAll('#app .tbl-bar').forEach((bar, i) => {
    const key = S.page + '|' + (bar.id || bar.dataset.tblBar || i);
    if (!bar.querySelector('.smp-toolsbtn')) {
      const q = bar.querySelector('.tbl-q') || bar.firstElementChild;
      const b = `<button type="button" class="secondary small smp-toolsbtn" aria-expanded="false" onclick="smpToolsFlip(this)" data-smp-key="${key.replace(/"/g, '')}">Tools</button>`;
      q && q.matches('.tbl-q') ? q.insertAdjacentHTML('afterend', b) : bar.insertAdjacentHTML('afterbegin', b);
    }
    const open = !!SMP.tools[key];
    bar.classList.toggle('smp-toolsopen', open);
    bar.querySelector('.smp-toolsbtn').setAttribute('aria-expanded', String(open));
  });
}
function smpToolsFlip(b) { const k = b.dataset.smpKey; SMP.tools[k] = !SMP.tools[k]; smpDress(); }

/* 8. The Office order page: four tabs. */
const SMP_OTABS = [['order', 'Order'], ['money', 'Money'], ['build', 'Build and delivery'], ['history', 'History']];
const SMP_OGROUP = { 'Before you approve': 'order', Paperwork: 'order', Customer: 'order', Building: 'order', 'Options and prices': 'order', 'How the order came in': 'order', Labels: 'order', Money: 'money', 'Delivery site': 'build', 'Build and delivery': 'build', Pictures: 'build', Files: 'build', Notes: 'history', History: 'history', 'Emails to this customer': 'history' };
function smpOtab(k) { SMP.otab = k; if (typeof SSO === 'object') SSO.tab = k === 'history' ? 'notes' : 'over'; render(); window.scrollTo(0, 0); }
function smpOrder() {
  if (typeof SSO === 'object') { const want = SMP.otab === 'history' ? 'notes' : 'over'; if (SSO.tab !== want) { SSO.tab = want; return render(); } }
  const old = document.getElementById('sso-tabs');
  if (!old) return;
  smpHide(old);
  const grid = document.querySelector('#app .od-grid'); if (grid) grid.hidden = false;
  const n = document.querySelectorAll('#sso-notes .sso-note, #sso-notes article').length;
  smpAfter('#sso-tabs', smpTabs('smp-otabs', SMP_OTABS, SMP.otab, 'smpOtab'), 'smp-otabs');
  const panels = [...document.querySelectorAll('#app .od-grid .od-col > *, #sso-notes, #v2-order-mail, #v2-order-labels')];
  for (const p of panels) { const g = SMP_OGROUP[smpHead(p)] || 'order'; smpHide(p, g !== SMP.otab); p.dataset.smpGroup = g; }
  const cols = [...document.querySelectorAll('#app .od-grid .od-col')];
  cols.forEach((c) => smpHide(c, ![...c.children].some((x) => !x.classList.contains('smp-hide'))));
  document.querySelector('#app .od-grid')?.classList.toggle('smp-onecol', cols.filter((c) => !c.classList.contains('smp-hide')).length < 2);
  void n;
}

/* 9. Requests: one page, three tabs. Stock orders opens the full stock orders tools under the same tabs. */
function smpReq(k) { SMP.req = k; k === 'stock' ? go('of-stock') : S.page === 'of-requests' ? render() : go('of-requests'); window.scrollTo(0, 0); }
function smpReqCounts() {
  const c = typeof S === 'object' && S.changes ? S.changes.filter((x) => x.status === 'requested' || x.state === 'requested').length : null;
  return c;
}
function smpRequests() {
  const stock = S.page === 'of-stock';
  if (stock) SMP.req = 'stock'; else if (SMP.req === 'stock') SMP.req = 'change';
  const heads = [...document.querySelectorAll('#app > h2.qc-group')];
  const count = (re) => { const h = heads.find((x) => re.test(x.innerText)); const m = h && h.innerText.match(/(\d+)/); return m ? Number(m[1]) : null; };
  const tabs = smpTabs('smp-reqtabs', [['change', 'Change orders', stock ? null : count(/^Change orders/)], ['stock', 'Stock orders', stock ? null : count(/^Stock orders/)], ['returns', 'Returns', stock ? null : count(/^Returns/)]], SMP.req, 'smpReq');
  smpAfter('#app > .pagehead', tabs, 'smp-reqtabs');
  if (stock) { smpHide(document.querySelector('#app > .backlink')); return; }
  let group = null;
  for (const el of [...document.querySelector('#app').children]) {
    if (el.matches('h2.qc-group')) { group = /^Change orders/.test(el.innerText) ? 'change' : /^Stock orders/.test(el.innerText) ? 'stock' : 'returns'; smpHide(el); continue; }
    if (el.matches('.ops-notes, .pagehead, #smp-reqtabs, .qc-filter, .tbl-bar')) continue;
    if (el.matches('.to-entry')) { smpHide(el, SMP.req !== 'returns'); continue; }
    if (el.id === 'v2-req-repair') { smpHide(el, SMP.req !== 'returns'); continue; }
    if (group) smpHide(el, group !== SMP.req);
  }
  const shown = [...document.querySelectorAll('#app > .ops-list')].some((l) => !l.classList.contains('smp-hide') && l.children.length);
  if (!shown && !document.getElementById('smp-reqnone')) document.getElementById('smp-reqtabs').insertAdjacentHTML('afterend', '<p class="lede-small" id="smp-reqnone">Nothing is waiting here.</p>');
}

/* 10. Settings: four boxes of links. */
const SMP_SET = [
  ['Money', [['go:of-prices', 'Model pricing', 'Buildings, options and lot prices.'], ['tab:prices', 'Prices and fees', 'Fuel surcharge, delivery and discounts.'], ['tab:paid', 'Getting paid', 'Cash sales and rent-to-own terms.'], ['set:of-set-promo', 'Promo codes', 'Codes a customer gives for money off.'], ['set:of-cos', 'Rent-to-own and finance companies', 'Contracts and what each one owes.'], ['set:of-set-rules', 'Sale and lot rules', 'Signing at delivery and items on every sale.']]],
  ['People', [['go:of-users', 'Users and permissions', 'Who can see and change what.'], ['set:of-reps', 'Salespeople', 'Everyone who sells, and their month.'], ['set:of-custs', 'Customers', 'Every customer and their orders.'], ['set:of-leads', 'Leads', 'Everyone who asked about a building.'], ['set:of-drivers', 'Drivers', 'Everyone who drives.'], ['set:of-dispatchers', 'Dispatchers', 'The people who plan the loads.'], ['set:of-set-repair-ask', 'Who may ask for a repair', 'Which jobs get the button.'], ['tab:papers', 'Paperwork each sale needs', 'The papers a sale must have.']]],
  ['Locations', [['set:of-places', 'Lots and plants', 'Add a lot, change it, or turn it off.']]],
  ['Messages', [['set:of-set-email', 'Customer emails', 'The four emails a customer gets.'], ['set:of-notices', 'Send a notice to everyone', 'One message for the whole team.'], ['set:of-set-labels', 'Labels', 'Colored tags for orders.'], ['set:of-set-sheets', 'Sign-off sheets', 'What a customer answers before signing.'], ['tab:history', 'History of changes', 'Who changed a setting, and when.']]],
];
function smpSetGo(how) {
  const [kind, to] = how.split(':');
  if (kind === 'go') return go(to);
  if (kind === 'tab') { SMP.set = to; return typeof opSetTab === 'function' ? opSetTab(to) : render(); }
  const b = document.querySelector(`#app [data-set="${to}"]`);
  b ? b.click() : go(to);
}
function smpSettingsPage() {
  const app = document.getElementById('app'), boxes = SMP.set === null;
  for (const el of [...app.children]) if (!el.matches('.pagehead, #smp-setboxes, #smp-setback')) smpHide(el, boxes || el.matches('.ad-entry, .card.v2-order'));
  if (boxes) {
    smpAfter('#app > .pagehead', `<div class="smp-setboxes" id="smp-setboxes">${SMP_SET.map(([name, rows]) => `<section class="panel smp-setbox" data-smp-box="${name}"><h2>${name}</h2>${rows.filter(([how]) => !how.startsWith('set:') || document.querySelector(`#app [data-set="${how.slice(4)}"]`)).map(([how, n, t]) => `<button type="button" class="smp-setrow" data-smp-set="${how}" onclick="smpSetGo('${how}')"><span><strong>${n}</strong><small>${t}</small></span><b aria-hidden="true">→</b></button>`).join('')}</section>`).join('')}</div>`, 'smp-setboxes');
  } else smpAfter('#app > .pagehead', `<button type="button" class="link backlink" id="smp-setback" onclick="smpSettings()">← Settings</button>`, 'smp-setback');
}

/* 11. Reports: four big buttons and More. */
const SMP_REP = { 'Sales report': 'Sales', Payments: 'Money', Stock: 'Stock', Deliveries: 'Deliveries' };
function smpRepMore() { SMP.more = !SMP.more; smpDress(); }
function smpReports() {
  const t = document.getElementById('v2-rep-tabs');
  if (t && t.dataset.smp) { const l = document.getElementById('smp-repmorelist'), mb = document.getElementById('smp-repmore'); if (l) l.hidden = !SMP.more; if (mb) mb.setAttribute('aria-expanded', String(SMP.more)); return; }
  if (!t) return;
  t.dataset.smp = '1'; t.classList.add('smp-reptabs');
  const rest = [];
  for (const b of [...t.children]) { const k = b.textContent.trim(); if (SMP_REP[k]) { b.textContent = SMP_REP[k]; b.classList.add('smp-big'); } else rest.push(b); }
  const cur = rest.find((b) => b.classList.contains('on') || b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true');
  const more = document.createElement('span'); more.className = 'smp-morewrap';
  more.innerHTML = `<button type="button" class="chipbtn smp-big${cur ? ' on' : ''}" id="smp-repmore" aria-expanded="${SMP.more}" onclick="smpRepMore()">${cur ? 'More: ' + cur.textContent.trim() : 'More'} ▾</button><span class="smp-morelist" id="smp-repmorelist" ${SMP.more ? '' : 'hidden'}></span>`;
  t.appendChild(more);
  const list = more.querySelector('.smp-morelist');
  rest.forEach((b) => { b.addEventListener('click', () => { SMP.more = false; }, true); list.appendChild(b); });
}

/* 13 and 16. Small tab rows that stand in for menu choices. */
function smpPlantGo(k) { if (k === 'qc') return go('qc'); go(SMP.plantView === 'list' ? 'pr-list' : 'prod'); }
function smpPlantView(v) { SMP.plantView = v; go(v === 'list' ? 'pr-list' : 'prod'); }
function smpPlant() {
  if (document.getElementById('smp-plantbar')) return;
  const qc = document.body.dataset.side === 'qc' || (typeof QC_SCREENS === 'object' && !!QC_SCREENS[S.page]);
  if (S.page === 'prod') SMP.plantView = 'board'; else if (S.page === 'pr-list') SMP.plantView = 'list';
  const seg = !qc && (S.page === 'prod' || S.page === 'pr-list') ? `<span class="smp-seg" role="group" aria-label="How to show the buildings"><span class="smp-seglabel">Show as</span><button type="button" aria-pressed="${S.page === 'prod'}" onclick="smpPlantView('board')">Board</button><button type="button" aria-pressed="${S.page === 'pr-list'}" onclick="smpPlantView('list')">List</button></span>` : '';
  const sub = qc ? smpTabs('smp-qcsub', [['qc', 'Buildings'], ['qc-rework', 'Rework'], ['qc-signoff', 'Sign-off'], ['qc-report', 'Report'], ['qc-changes', 'Change orders']], S.page, 'go') : '';
  document.getElementById('app').insertAdjacentHTML('afterbegin', `<div class="smp-plantbar" id="smp-plantbar">${smpTabs('smp-planttabs', [['build', 'Building'], ['qc', 'Checking (QC)']], qc ? 'qc' : 'build', 'smpPlantGo')}${seg}</div>${sub}`);
}
function smpLogi() {
  const p = S.page;
  if (p === 'logi' || p === 'lg-loads') smpAfter('#app > .pagehead', smpTabs('smp-lgtabs', [['logi', 'What has to move'], ['lg-loads', 'Every load']], p, 'go'), 'smp-lgtabs');
  if (['lg-fleet', 'lg-places', 'lg-cal'].includes(p)) smpAfter('#app > .pagehead', smpTabs('smp-setuptabs', [['lg-fleet', 'Trailers'], ['lg-places', 'Locations'], ['lg-cal', 'Calendar']], p, 'go'), 'smp-setuptabs');
  if (p === 'lg-service') {
    /* 15. A waiting website request is a row under "To review". */
    const tabs = document.querySelector('#app > .chiprow.ops-tabs:not(.smp-tabs)'), list = document.querySelector('#app > .ops-list');
    const first = tabs && tabs.querySelector('button'), onReview = first && (first.classList.contains('on') || first.getAttribute('aria-pressed') === 'true');
    const rows = [...document.querySelectorAll('#v2-repair-wait .ops-row')];
    if (first && rows.length && !first.dataset.smp) { first.dataset.smp = '1'; const n = first.querySelector('.ops-n') || first; const m = n.textContent.match(/(\d+)\s*$/); if (m) n.textContent = n.textContent.replace(/(\d+)\s*$/, String(Number(m[1]) + rows.length)); }
    if (onReview && list && !(typeof SRQ === 'object' && SRQ.lot)) rows.forEach((r) => { r.classList.add('smp-webreq'); if (!r.querySelector('.smp-webtag')) r.querySelector('.ops-rowtop')?.insertAdjacentHTML('beforeend', '<span class="pill ghost smp-webtag">Asked on the website</span>'); list.insertBefore(r, list.firstChild); });
  }
}

function smpDress() {
  if (smpDress.busy) return;
  smpDress.busy = true;
  try {
    document.body.setAttribute('data-job', SMP.job);
    if (!smpOn()) return;
    const p = S.page, app = document.getElementById('app');
    if (!app) return;
    smpLight();
    /* 7. Fewer facts on an order row. */
    app.querySelectorAll('.ssm-facts > span').forEach((s) => smpHide(s, !/^(Total|Balance|Still owed)\b|\bpays\b|owes/i.test(s.textContent.trim())));
    smpTools();
    if (p === 'of-order') smpOrder();
    if (p === 'of-requests' || p === 'of-stock') smpRequests();
    if (p === 'of-settings') smpSettingsPage();
    if (p === 'of-reports') smpReports();
    if (SMP.job === 'plant') smpPlant();
    if (SMP.job === 'logi') smpLogi();
    /* 5. Sales: Performance sits on Home, Restock on My lot. */
    if (SMP.job === 'sales' && p === 'home') smpAfter('#app > .today', `<button type="button" class="smp-strip" id="smp-perf" onclick="go('performance')"><span><strong>How this lot is selling</strong><small>What sells, what sits, and how long each building has been here.</small></span><b aria-hidden="true">→</b></button>`, 'smp-perf');
    if (SMP.job === 'sales' && p === 'lot') smpAfter('#app > .pagehead', `<button type="button" class="smp-strip" id="smp-restock" onclick="go('stock')"><span><strong>Ask for more stock</strong><small>Order buildings for this lot.</small></span><b aria-hidden="true">→</b></button>`, 'smp-restock');
    if (SMP.job === 'sales' && (p === 'performance' || p === 'stock')) smpAfter('#app > .pagehead', `<button type="button" class="link backlink" id="smp-back" onclick="go('${p === 'stock' ? 'lot' : 'home'}')">← ${p === 'stock' ? 'My lot' : 'Home'}</button>`, 'smp-back');
    /* 6. The Owner's month page carries the money strip and the daily digest. */
    if (SMP.job === 'owner' && p === 'of-dash') {
      smpHide(document.querySelector('#app > .backlink'));
      const bits = (typeof ssmStrip === 'function' ? `<h2 class="sectionhead">Money on open orders</h2>${ssmStrip()}` : '') + (typeof toDigestCard === 'function' ? toDigestCard() : '');
      if (bits && !document.getElementById('smp-own')) (document.querySelector('#app > .ops-notes') || app.lastElementChild).insertAdjacentHTML('beforebegin', `<div id="smp-own" class="smp-own">${bits}</div>`);
    }
  } finally { smpDress.busy = false; if (smpDress.obs) smpDress.obs.takeRecords(); }
}

{
  const baseRender = render;
  render = function () {
    const r = baseRender.apply(this, arguments);
    smpDress();
    return r;
  };
  /* The Owner's month page is a main screen for them, not a page under the Office to-do list. */
  if (typeof opsDetail === 'function') { const baseDetail = opsDetail; opsDetail = function (page) { return SMP.job === 'owner' && page === 'of-dash' ? null : baseDetail.apply(this, arguments); }; }
  const baseGo = go;
  go = function (page) {
    if (smpOn() && !smpMay(page)) {
      if (typeof toast === 'function') toast('That screen is not part of the ' + smpJob()[1] + ' job.');
      return S.page && smpMay(S.page) ? undefined : baseGo.call(this, smpJob()[3]);
    }
    if (page !== 'of-settings' && !/^of-set-|^of-(prices|users|user|reps|rep|custs|cust|cos|co|leads|places|lot|plant|drivers|driver|dispatchers|notices)$/.test(page)) SMP.set = null;
    if (page !== 'of-order') SMP.otab = 'order';
    SMP.more = false;
    return baseGo.apply(this, arguments);
  };
  const app = document.getElementById('app');
  if (app && typeof MutationObserver === 'function') {
    let wait = 0;
    smpDress.obs = new MutationObserver(() => { if (!smpOn() || wait) return; wait = requestAnimationFrame(() => { wait = 0; smpDress(); }); });
    smpDress.obs.observe(app, { childList: true, subtree: true });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && SMP.open && SMP.job) { SMP.open = false; document.body.removeAttribute('data-smp-open'); } });
  const start = () => {
    const as = new URLSearchParams(location.search).get('as');
    let saved = null;
    try { saved = sessionStorage.getItem('smp-job'); } catch (e) { /* private window */ }
    smpChrome();
    if (as && SMP_JOBS.some((j) => j[0] === as)) { smpSet(as); if (!smpMay(S.page) || (!location.hash && as !== 'super')) go(smpJob()[3]); else render(); }
    else if (navigator.webdriver) smpSet('super');
    else if (saved && SMP_JOBS.some((j) => j[0] === saved)) { smpSet(saved); if (!smpMay(S.page)) go(smpJob()[3]); else render(); }
    else { document.body.setAttribute('data-job', 'super'); smpOpen(); SMP.pick = 'sales'; smpDraw(); }
  };
  window.addEventListener('load', () => setTimeout(start, 30));
}
