/* More for repair jobs (things ShedSuite has that this app did not). Loaded last; it wraps what is there.
   Logistics, Service jobs (lgxService(), OPS_SCREENS['lg-service'], and the tiles from ss-repairs.js):
   1. A map of the jobs in the list. "Show the map" sits beside "Add a repair or cleanout" (srpTilesHtml() is wrapped).
      It is the same rough map as Locations (LG_OUTLINE, lgXY()): each job sits at its closest lot. Pressing a dot
      shows only the jobs near that lot (OPS_SCREENS['lg-service'] is wrapped so the list is cut the same way).
   2. Two more facts on a job: the day it was made and who asked. lgxJobRow() is wrapped for the list; the table
      (TBL_LISTS['lg-service'] in ss-tables.js) gets three more columns: serial number, caused by, day made.
   3. A fuller "Add a repair or cleanout" box (srpAddForm() and srpAddSave() from ss-repairs.js are replaced):
      a search that finds a customer order or a stock building and fills the box in, customer phone and email,
      model and size, street / apartment / city / state / ZIP with a check that nothing is left out, a longer
      "what is wrong" box and photo file names. The job is still made by taServiceAdd().
   4. "Ask for a repair" on a person's own screen: Sales desk Orders, Driver's day, and the plant's board and list
      (render() is wrapped). It opens the same box without the money questions and sends the request to
      "To review" through taServiceAdd(), like every other request.
   Office, Settings (of-set-repair-ask): which kinds of people may ask. The link sits in the "Sign-off sheets" card.
   Turbo Assist has the service request, its approval and the job (Turbo Service). The map, the extra facts, the
   search-and-fill, the photo names and the who-may-ask switches are features the product still has to accept. */
const SRQ = {
  map: false, near: null, full: null, mode: 'add', side: 'logistics', link: null, hits: [], forWhat: 'order',
  ask: { sales_rep: true, dealer: true, driver: true, dispatcher: true, plant: true },
};
/* kind of person -> [name on screen, Turbo Assist job roles, where they find the button] */
const SRQ_ASK = {
  sales_rep: ['Salespeople', ['sales_rep'], 'Sales desk, Orders'],
  dealer: ['Lot managers (dealers)', ['sales_manager'], 'Sales desk, Orders'],
  driver: ['Drivers', ['driver'], 'Logistics, Driver’s day'],
  dispatcher: ['Dispatchers', ['logistics_coordinator'], 'Logistics, Service jobs'],
  plant: ['Plant people (shops)', ['manufacturing_plant', 'manufacturing_plant_supervisor', 'manufacturing_plant_manager'], 'Production, the board and the list'],
};
const SRQ_STATES = ['SC', 'NC', 'GA', 'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];
const SRQ_STATE_NAME = { SC: 'South Carolina', NC: 'North Carolina', GA: 'Georgia' };
/* The first three digits a ZIP code can start with, for the three states the company sells in. */
const SRQ_ZIP = { SC: [290, 299], NC: [270, 289], GA: [300, 319, 398, 399] };
const srq2Day = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/* ---------- Who may ask ---------- */
/* Owners and office people can always ask. Someone set to read only cannot. Everyone else needs their kind ticked. */
function srq2MayAsk(u = adMe()) {
  if (!u || u.status !== 'active' || u.readOnly) return false;
  if (adIsOwner(u) || u.roles.some((r) => r === 'admin' || r === 'ops_reviewer')) return true;
  return Object.entries(SRQ_ASK).some(([k, [, roles]]) => SRQ.ask[k] && u.roles.some((r) => roles.includes(r)));
}
function srq2AskPage() {
  return `<button class="link backlink" onclick="go('of-settings')">${icon('back', 18)} Settings</button>${head('Office · settings', 'Who may ask for a repair.', 'Pick which kinds of people get an “Ask for a repair” button on their own screen. Every request still waits in Logistics for a yes or a no.')}
    <p class="notice v2-note">Preview only. Nothing here is saved when the page is closed.</p>
    <section class="panel" id="srq-ask-card"><h2>These people may ask</h2>
      <div class="srq-asklist">${Object.entries(SRQ_ASK).map(([k, [name, , where]]) => `<label class="v2-switch srq-askrow"><input type="checkbox" data-ask="${k}" ${SRQ.ask[k] ? 'checked' : ''} onchange="SRQ.ask['${k}']=this.checked;render();toast('Saved.')"> <span><b>${name}</b><small>${SRQ.ask[k] ? 'Can ask. The button is on: ' + where + '.' : 'Cannot ask. The button is hidden.'}</small></span></label>`).join('')}</div>
      <p class="v2-hint">Owners and office people can always ask. A person set to “Read only” cannot.</p></section>
    ${opsNotes([['Service request', 'Turbo Service takes a request from any side and holds it for approval before it becomes a job.']],
      ['Choosing which kinds of people may ask, and the “Ask for a repair” button on the Sales desk, the driver’s day and the plant screens. The button opens the add box and sends the request through taServiceAdd(). A feature the product still has to accept.'])}`;
}

/* ---------- 1. The map ---------- */
/* The lot a job sits nearest to: the one picked on the box, the linked order's lot, the building's lot, or a lot named in "where". */
function srq2Lot(j) {
  if (j.lotId && lotById(j.lotId)) return lotById(j.lotId);
  const u = j.serial && typeof lgUnit === 'function' ? lgUnit(j.serial) : null;
  if (u && lotById(u.lotId)) return lotById(u.lotId);
  const s = j.saleId ? S.sales.find((x) => x.id === j.saleId) : null;
  if (s) return saleLot(s);
  const where = String(j.where || '').toLowerCase();
  return [...LOTS].sort((a, b) => b.town.length - a.town.length).find((l) => where.includes(l.town.toLowerCase())) || null;
}
/* The jobs the list is showing now, before any map filter: the tile and the tab, as ss-repairs.js cuts them. */
function srq2Listed() {
  const all = SRQ.full || LGX.jobs, tile = SRP_TILES.find((t) => t[0] === SRP.tile);
  return all.filter((j) => (!tile || tile[2](j)) && SRP_TABS[LGX.jobTab](j));
}
function srq2MapHtml() {
  const jobs = srq2Listed(), byLot = new Map();
  let lost = 0;
  for (const j of jobs) { const l = srq2Lot(j); if (l) byLot.set(l.id, (byLot.get(l.id) || 0) + 1); else lost++; }
  const pts = (list) => list.map(([lon, lat]) => lgXY({ lon, lat }).map((n) => n.toFixed(1)).join(',')).join(' ');
  const dots = LOTS.map((l) => {
    let [x, y] = lgXY(l);
    if (PLANTS.some((p) => p.lat === l.lat && p.lon === l.lon)) x -= 14;
    const n = byLot.get(l.id) || 0, side = LG_LABEL[l.id] || 'r';
    if (!n) return `<circle class="srq-faint" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5"/>`;
    const [tx, ty, anchor] = side === 'l' ? [x - 12, y + 3.5, 'end'] : side === 't' ? [x, y - 12, 'middle'] : side === 'tl' ? [x + 3, y - 12, 'end'] : side === 'b' ? [x, y + 19, 'middle'] : [x + 12, y + 3.5, 'start'];
    /* a dot hooks srq2Near(): the list below is cut to that lot */
    return `<g class="lg-dot srq-dot${SRQ.near === l.id ? ' on' : ''}" data-lot="${l.id}" onclick="srq2Near('${l.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();srq2Near('${l.id}')}" role="button" tabindex="0" aria-label="${esc(lotTown(l))}: ${n} ${n === 1 ? 'job' : 'jobs'}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10"/><text class="n" x="${x.toFixed(1)}" y="${(y + 3.4).toFixed(1)}" text-anchor="middle">${n}</text><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}">${esc(l.town)}</text></g>`;
  }).join('');
  const plants = PLANTS.map((p) => { const [x, y] = lgXY(p); return `<rect class="srq-plant" x="${(x - 6).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="12" height="12" rx="3"/>`; }).join('');
  const near = SRQ.near && lotById(SRQ.near), placed = jobs.length - lost;
  return `<section class="card srq-mapcard" id="srq-map" aria-label="Map of service jobs"><div class="srq-maphead"><h2>Jobs on the map</h2><span class="pill ghost" id="srq-mapcount">${placed} of ${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'} on the map</span></div>
    <p class="v2-hint">Each numbered dot is a lot with jobs near it. Press a dot to see only those jobs. It is a rough map, not street by street.</p>
    ${near ? `<p class="srq-nearline"><span class="pill blue" id="srq-nearpill">Showing only jobs near ${esc(lotTown(near))}</span> <button type="button" class="v2-link" onclick="srq2Near(null)">Show every place</button></p>` : ''}
    <svg class="lg-map srq-map" viewBox="0 0 600 645" role="img" aria-label="Map of South Carolina, North Carolina and Georgia with the service jobs in this list">
      ${Object.values(LG_OUTLINE).map((list) => `<polygon class="lg-state" points="${pts(list)}"/>`).join('')}
      <text class="lg-statename" x="150" y="555">Georgia</text><text class="lg-statename" x="480" y="150">North Carolina</text><text class="lg-statename" x="236" y="266">South Carolina</text>
      ${plants}${dots}</svg>
    <p class="lg-legend"><span><i class="num">2</i> Jobs near this lot</span><span><i class="srq-li"></i> A lot with no job in this list</span><span><i class="sq"></i> Plant</span></p>
    ${lost ? `<p class="v2-hint" id="srq-lost">${lost} ${lost === 1 ? 'job is' : 'jobs are'} not on the map because the place is not known yet.</p>` : ''}
    ${jobs.length ? '' : '<p class="v2-hint">There are no jobs in this list right now.</p>'}</section>`;
}
function srq2MapToggle() { SRQ.map = !SRQ.map; if (!SRQ.map) SRQ.near = null; render(); }
function srq2Near(id) { SRQ.near = SRQ.near === id ? null : id; render(); }

/* ---------- 3. The add box: find a building, then fill the rest ---------- */
const srq2Model = (c, name) => (c ? label(c).replace(c.size, '').trim() : String(name || '').replace(/^\d+\s*x\s*\d+\s*/i, '').trim());
function srq2Split(cityLine) {
  const m = String(cityLine || '').match(/^(.*?),\s*([A-Za-z]{2})\s*(\d{5})?/);
  return m ? { city: m[1].trim(), state: m[2].toUpperCase(), zip: m[3] || '' } : { city: String(cityLine || '').trim(), state: '', zip: '' };
}
/* Everything the search looks through: customer orders (ofAll()), buildings moving through Logistics (LG.units)
   and the buildings on the Sales desk's own lot (lots). */
function srq2Pool() {
  const out = [], seen = new Set();
  for (const s of typeof ofAll === 'function' ? ofAll() : S.sales) {
    const st = (typeof orderInvoice === 'function' ? orderInvoice(s).shipTo : null) || {}, lot = saleLot(s), unit = LG.units.find((u) => u.saleId === s.id);
    const serial = s.invoice?.serial || unit?.id || '';
    if (serial) seen.add(serial);
    out.push({ kind: 'order', id: s.id, saleId: s.id, serial, customer: s.customer || '', phone: st.phone || '', email: st.email || '', street: st.street || '', ...srq2Split(st.city), model: srq2Model(s.c), size: s.c?.size || '', lotId: lot.id });
  }
  for (const u of LG.units) {
    if (seen.has(u.id)) continue;
    seen.add(u.id);
    const lot = lotById(u.lotId);
    if (u.customer) out.push({ kind: 'order', id: u.id, saleId: u.saleId || null, serial: u.id, customer: u.customer, phone: '', email: '', street: '', city: '', state: '', zip: '', model: srq2Model(null, u.name), size: u.size, lotId: u.lotId });
    else out.push({ kind: 'stock', id: u.id, serial: u.id, customer: '', model: srq2Model(null, u.name), size: u.size, lotId: u.lotId, street: lot?.street || '', city: lot?.town || '', state: lot?.state || '', zip: lot?.zip || '' });
  }
  const home = lotById(DESK_LOT);
  for (const u of typeof lots !== 'undefined' && Array.isArray(lots) ? lots : []) {
    if (!u?.id || seen.has(u.id)) continue;
    seen.add(u.id);
    out.push({ kind: 'stock', id: u.id, serial: u.id, customer: '', model: srq2Model(u.c, u.name), size: u.c?.size || '', lotId: DESK_LOT, street: home.street, city: home.town, state: home.state, zip: home.zip });
  }
  return out;
}
function srq2Find(q) {
  const box = document.getElementById('srq-hits');
  if (!box) return;
  q = String(q || '').trim().toLowerCase();
  if (q.length < 2) { SRQ.hits = []; box.innerHTML = ''; return; }
  SRQ.hits = srq2Pool().filter((h) => h.kind === SRQ.forWhat && [h.id, h.serial, h.customer, h.model, h.size].some((v) => String(v || '').toLowerCase().includes(q))).slice(0, 6);
  box.innerHTML = SRQ.hits.length
    ? SRQ.hits.map((h, i) => `<button type="button" class="srq-hit" data-hit="${esc(h.id)}" onclick="srq2Pick(${i})"><span><strong>${h.kind === 'order' ? esc(h.customer || 'Customer') + ' · ' + esc(h.id) : esc(h.serial)}</strong><small>${esc([h.size, h.model].filter(Boolean).join(' '))}${h.kind === 'order' && h.serial && h.serial !== h.id ? ' · ' + esc(h.serial) : ''} · ${esc(lotById(h.lotId)?.town || '')} lot</small></span><span class="pill ghost">${h.kind === 'order' ? 'Customer order' : 'Stock building'}</span></button>`).join('')
    : `<p class="v2-hint srq-nohit">Nothing found for “${esc(q)}”. Type the details in the boxes below.</p>`;
}
function srq2Pick(i) {
  const h = SRQ.hits[i], set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  if (!h) return;
  SRQ.link = h;
  set('srp-a-serial', h.serial); set('srp-a-cust', h.customer); set('srp-a-phone', h.phone); set('srp-a-email', h.email);
  set('srp-a-model', h.model); set('srp-a-size', h.size); set('srp-a-street', h.street); set('srp-a-apt', ''); set('srp-a-city', h.city); set('srp-a-state', h.state); set('srp-a-zip', h.zip); set('srp-a-lot', h.lotId);
  set('srq-find', '');
  SRQ.hits = [];
  document.getElementById('srq-hits').innerHTML = '';
  document.getElementById('srq-linked').innerHTML = `<p class="srq-linkline" id="srq-linkline"><span class="pill good">Filled in from ${h.kind === 'order' ? 'order ' + esc(h.id) + (h.customer ? ' · ' + esc(h.customer) : '') : 'stock building ' + esc(h.serial)}</span> <button type="button" class="v2-link" onclick="srq2Unlink()">Clear</button></p>`;
  srq2AddrSay();
}
function srq2Unlink() {
  SRQ.link = null;
  for (const id of ['srp-a-serial', 'srp-a-cust', 'srp-a-phone', 'srp-a-email', 'srp-a-model', 'srp-a-size', 'srp-a-street', 'srp-a-apt', 'srp-a-city', 'srp-a-state', 'srp-a-zip']) { const el = document.getElementById(id); if (el) el.value = ''; }
  document.getElementById('srq-linked').innerHTML = '';
  srq2AddrSay();
}
function srq2For(v) {
  SRQ.forWhat = v === 'stock' ? 'stock' : 'order';
  const box = document.getElementById('srq-custbox');
  if (box) box.hidden = SRQ.forWhat === 'stock';
  srq2Find(document.getElementById('srq-find')?.value || '');
}
/* The address check: it only looks for boxes left empty and a ZIP code that does not fit the state. It does not look the address up. */
function srq2Addr() {
  const v = (id) => (document.getElementById(id)?.value || '').trim(), a = { street: v('srp-a-street'), apt: v('srp-a-apt'), city: v('srp-a-city'), state: v('srp-a-state'), zip: v('srp-a-zip') };
  const any = !!(a.street || a.apt || a.city || a.zip), missing = [];
  if (!(/\d/.test(a.street) && /[a-z]{2}/i.test(a.street))) missing.push('the street, with its number');
  if (!/[a-z]{2}/i.test(a.city)) missing.push('the city');
  if (!a.state) missing.push('the state');
  if (!/^\d{5}$/.test(a.zip)) missing.push('a 5-digit ZIP code');
  let odd = '';
  if (!missing.length && SRQ_ZIP[a.state]) { const n = Number(a.zip.slice(0, 3)), r = SRQ_ZIP[a.state]; if (!r.some((_, k) => k % 2 === 0 && n >= r[k] && n <= r[k + 1])) odd = `that ZIP code does not start like a ${SRQ_STATE_NAME[a.state]} ZIP code`; }
  return { a, any, missing, odd, ok: any && !missing.length && !odd };
}
function srq2AddrSay() {
  const el = document.getElementById('srq-addrsay');
  if (!el) return;
  const r = srq2Addr();
  el.className = 'srq-addrsay ' + (!r.any ? '' : r.ok ? 'ok' : 'todo');
  el.textContent = !r.any ? 'Leave the address empty if the building is at the lot.' : r.ok ? 'The address looks complete.' : r.missing.length ? 'Still needed: ' + r.missing.join(', ') + '.' : 'Check the ZIP code: ' + r.odd + '.';
}
function srq2Photos(input) {
  const names = [...(input.files || [])].map((f) => f.name).slice(0, 8), el = document.getElementById('srq-photosay');
  if (el) el.textContent = names.length ? names.join(', ') : 'No photos picked.';
}
/* The box. mode 'add' is the Logistics button (with the money questions); mode 'ask' is "Ask for a repair" on another side. */
function srq2Form(mode = 'add', side = 'logistics') {
  if (mode === 'ask' && !srq2MayAsk()) return toast('Asking for a repair is turned off for your kind of account.');
  Object.assign(SRQ, { mode, side, link: null, hits: [], forWhat: 'order' });
  const home = lotById(DESK_LOT), opt = (list, pick, name = (x) => x) => list.map((x) => `<option value="${x}" ${x === pick ? 'selected' : ''}>${name(x)}</option>`).join('');
  modal(mode === 'ask' ? 'Ask for a repair' : 'Add a repair or cleanout', `
    ${mode === 'ask' ? '<p class="notice srq-asknote">This sends a request to Logistics. They say yes or no, then pick the day.</p>' : ''}
    <section class="srq-sec" id="srq-findbox"><h3>1. Find the building</h3>
      <div class="srq-for" role="group" aria-label="What the repair is for"><label><input type="radio" name="srq-for" value="order" checked onchange="srq2For(this.value)"> A customer’s building</label><label><input type="radio" name="srq-for" value="stock" onchange="srq2For(this.value)"> A stock building</label></div>
      <label class="field">Search<input id="srq-find" type="search" autocomplete="off" placeholder="Order number, serial number or customer name" oninput="srq2Find(this.value)"></label>
      <div class="srq-hits" id="srq-hits" aria-live="polite"></div><div id="srq-linked"></div>
      <p class="source">Pick one and the boxes below fill in. Or skip this and type them yourself.</p></section>
    <section class="srq-sec"><h3>2. The job</h3>
      <div class="fields"><label>Kind of work${srpSelect('srp-a-work', { repair: 'Repair', cleanout: 'Cleanout' }, 'repair')}</label>
      <label>What needs doing<input id="srp-a-title" maxlength="80" autocomplete="off" placeholder="Example: Replace a cracked window"></label></div>
      <label class="field">Tell us more about what is wrong (optional)<textarea id="srp-a-problem" rows="3" maxlength="600" placeholder="Example: The window on the left side cracked in the storm. Water gets in when it rains."></textarea></label>
      <label class="field">Photos (optional)<input id="srp-a-photos" type="file" accept="image/*" multiple onchange="srq2Photos(this)"></label>
      <p class="source" id="srq-photosay">No photos picked.</p><p class="source">Only the file names are kept in this preview. No photo is saved.</p></section>
    <section class="srq-sec" id="srq-custbox"><h3>3. The customer</h3>
      <div class="fields"><label>Name (optional)<input id="srp-a-cust" maxlength="60" autocomplete="off" placeholder="Made-up name in this preview"></label>
      <label>Phone (optional)<input id="srp-a-phone" type="tel" maxlength="20" autocomplete="off" inputmode="tel" placeholder="(843) 555-0100"></label>
      <label>Email (optional)<input id="srp-a-email" type="email" maxlength="80" autocomplete="off" inputmode="email" placeholder="name@example.com"></label></div></section>
    <section class="srq-sec"><h3>4. The building</h3>
      <div class="fields"><label>Serial number (optional)<input id="srp-a-serial" maxlength="40" autocomplete="off"></label>
      <label>Model (optional)<input id="srp-a-model" maxlength="40" autocomplete="off" placeholder="Example: Classic Utility"></label>
      <label>Size (optional)<input id="srp-a-size" maxlength="7" autocomplete="off" placeholder="Example: 10x16"></label></div></section>
    <section class="srq-sec"><h3>5. Where the building is</h3>
      <div class="fields"><label>Street<input id="srp-a-street" maxlength="60" autocomplete="off" placeholder="Example: 22 Sample Pine Ct" oninput="srq2AddrSay()"></label>
      <label>Apartment or unit (optional)<input id="srp-a-apt" maxlength="20" autocomplete="off" oninput="srq2AddrSay()"></label>
      <label>City<input id="srp-a-city" maxlength="40" autocomplete="off" oninput="srq2AddrSay()"></label>
      <label>State<select id="srp-a-state" onchange="srq2AddrSay()"><option value="">Pick a state</option>${opt(SRQ_STATES, '')}</select></label>
      <label>ZIP code<input id="srp-a-zip" maxlength="5" autocomplete="off" inputmode="numeric" placeholder="5 numbers" oninput="srq2AddrSay()"></label>
      <label>Closest lot<select id="srp-a-lot">${opt([...LOTS].sort((a, b) => a.town.localeCompare(b.town)).map((l) => l.id), home.id, (id) => esc(lotTown(lotById(id))))}</select></label></div>
      <p class="srq-addrsay" id="srq-addrsay" aria-live="polite">Leave the address empty if the building is at the lot.</p>
      <p class="source">This only checks that nothing is left out. It does not look the address up.</p></section>
    ${mode === 'add' ? `<section class="srq-sec"><h3>6. The money</h3>
      <div class="fields"><label>Who pays for it${srpSelect('srp-a-pays', SRP_PAYS, '', 'Not picked yet')}</label>
      <label>Who caused it${srpSelect('srp-a-cause', SRP_CAUSE, '', 'Not known yet')}</label>
      <label>Total ($)<input id="srp-a-total" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Leave empty if not known"></label></div></section>` : ''}
    <div class="actions">${button(mode === 'ask' ? 'Send the request' : 'Add the job', 'srpAddSave()')}${button('Cancel', 'closeModal()', 'secondary')}</div>
    <p class="source">The job waits under “To review” for a yes, like every other request.</p>`);
}
function srq2Save() {
  const v = (id) => (document.getElementById(id)?.value || '').trim(), mode = SRQ.mode, work = v('srp-a-work'), title = v('srp-a-title'), raw = v('srp-a-total'), total = raw === '' ? null : Math.round(Number(raw) * 100) / 100;
  if (title.length < 3) return toast('Type what needs doing.');
  if (total !== null && !(total >= 0)) return toast('Type the total as a number, like 85.');
  const stock = SRQ.forWhat === 'stock', phone = stock ? '' : v('srp-a-phone'), email = stock ? '' : v('srp-a-email'), size = v('srp-a-size').toLowerCase().replace(/\s+/g, '').replace('×', 'x');
  if (phone && phone.replace(/\D/g, '').length < 10) return toast('Type the whole phone number, with the area code.');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('That email does not look right. It needs an @ and a dot.');
  if (size && !/^\d{1,2}x\d{1,2}$/.test(size)) return toast('Type the size like 10x16.');
  const ad = srq2Addr();
  if (ad.any && !ad.ok) return toast(ad.missing.length ? 'The address still needs ' + ad.missing.join(', ') + '.' : 'Check the ZIP code: ' + ad.odd + '.');
  const lot = lotById(v('srp-a-lot')) || lotById(DESK_LOT), a = ad.a, link = SRQ.link, me = adMe();
  const where = ad.ok ? `${a.street}${a.apt ? ', ' + a.apt : ''}, ${a.city}, ${a.state} ${a.zip}` : `${lot.town} lot area`;
  const photos = [...(document.getElementById('srp-a-photos')?.files || [])].map((f) => f.name).slice(0, 8);
  const job = taServiceAdd({ kind: work === 'repair' ? 'repair' : 'service', title: `${SRP_WORK[work]}: ${title}`, serial: v('srp-a-serial'), where, from: mode === 'ask' ? SRQ.side : 'logistics', saleId: link && link.saleId && v('srp-a-serial') === link.serial ? link.saleId : null });
  Object.assign(job, { work, customer: (stock ? '' : v('srp-a-cust')) || (stock ? '' : job.customer), phone, email, model: v('srp-a-model'), size, addr: ad.ok ? a : null, where, lotId: lot.id, problem: v('srp-a-problem'), photos, forWhat: stock ? 'stock' : 'order',
    linked: link ? { kind: link.kind, id: link.id } : null, askedBy: me ? { name: me.name, title: me.title || '' } : null,
    ...(mode === 'add' ? { billTo: v('srp-a-pays'), cause: v('srp-a-cause'), total } : { billTo: '', cause: '', total: null }) });
  closeModal();
  if (mode === 'add') { SRP.tile = null; SRQ.near = null; LGX.jobTab = 'review'; }
  render();
  toast(mode === 'add' ? `${SRP_WORK[work]} added. It waits under “To review”.` : 'Request sent. Logistics will say yes or no.');
}
/* The Logistics button and its Save now open the fuller box. Same names, so every caller keeps working. */
srpAddForm = function () { return srq2Form('add', 'logistics'); };
srpAddSave = srq2Save;

/* ---------- Wiring ---------- */
Object.assign(OPS_SCREENS, { 'of-set-repair-ask': srq2AskPage });
V2_SET_PAGES['of-set-repair-ask'] = 'Who may ask for a repair';
{
  /* 2. The list row: the day the job was made, who asked, how to reach the customer, what is wrong, photo names. */
  const baseRow = lgxJobRow;
  lgxJobRow = function (j) {
    const bits = [`Made ${srq2Day(j.at)}`, j.askedBy ? `Asked by ${esc(j.askedBy.name)}${j.askedBy.title ? ', ' + esc(j.askedBy.title.toLowerCase()) : ''}` : '',
      j.phone ? `<a href="tel:${j.phone.replace(/\D/g, '')}">${esc(j.phone)}</a>` : '', j.email ? `<a href="mailto:${esc(j.email)}">${esc(j.email)}</a>` : '', [j.size, j.model].filter(Boolean).map(esc).join(' ')].filter(Boolean);
    const more = `<p class="ops-rowsub srq-more">${bits.join(' · ')}</p>${j.problem ? `<p class="ops-rowsub srq-problem"><b>What is wrong:</b> ${esc(j.problem)}</p>` : ''}${j.photos && j.photos.length ? `<p class="ops-rowsub srq-photos"><b>Photos:</b> ${j.photos.map(esc).join(', ')} <small>(file names only)</small></p>` : ''}`;
    return baseRow.apply(this, arguments).replace('</div><div class="ops-rowacts">', `${more}</div><div class="ops-rowacts">`);
  };
  /* 2. The table: three more columns, and the same map filter as the list. */
  const e = typeof TBL_LISTS === 'object' && TBL_LISTS['lg-service'];
  if (e) {
    const baseRows = e.rows;
    e.heads = [...e.heads, 'Serial number', 'Caused by', 'Day made'];
    e.rows = () => baseRows().filter((r) => { const j = lgxJob(r.cells[0]); return !SRQ.near || (j && srq2Lot(j)?.id === SRQ.near); }).map((r) => { const j = lgxJob(r.cells[0]) || {}; return { ...r, cells: [...r.cells, j.serial || '', j.cause ? SRP_CAUSE[j.cause] : '', j.at ? tblDay(j.at) : ''] }; });
  }
  /* 1. The tiles bar gets "Show the map" (and loses the add button for someone who may not ask); the map sits under it.
     The counts are made from every job, so a map filter never changes them. */
  const baseTiles = srpTilesHtml;
  srpTilesHtml = function () {
    const cut = LGX.jobs;
    let html;
    if (SRQ.full) LGX.jobs = SRQ.full;
    try { html = baseTiles.apply(this, arguments); } finally { LGX.jobs = cut; }
    const addBtn = button('Add a repair or cleanout', 'srpAddForm()', 'secondary'), mapBtn = `<button type="button" class="secondary" id="srq-mapbtn" aria-pressed="${SRQ.map}" onclick="srq2MapToggle()">${SRQ.map ? 'Hide the map' : 'Show the map'}</button>`;
    html = html.includes(addBtn) ? html.replace(addBtn, (srq2MayAsk() ? addBtn : '') + mapBtn) : html.replace('<div class="srp-bar">', `<div class="srp-bar">${mapBtn}`);
    return html + (SRQ.map ? srq2MapHtml() : '');
  };
  const baseService = OPS_SCREENS['lg-service'];
  OPS_SCREENS['lg-service'] = function () {
    const all = LGX.jobs;
    if (!SRQ.map) SRQ.near = null;
    SRQ.full = all;
    if (SRQ.near) LGX.jobs = all.filter((j) => srq2Lot(j)?.id === SRQ.near);
    try { return baseService.apply(this, arguments); } finally { LGX.jobs = all; SRQ.full = null; }
  };
  /* 4. "Ask for a repair" on a person's own screen, and the link to the who-may-ask page in Office Settings. */
  const SRQ_PAGES = { orders: ['sales', 'For a building that is already built or delivered.'], 'lg-drive': ['driver', 'Saw something broken on a building? Tell Logistics here.'], prod: ['plant', 'For a building that has left the plant floor.'], 'pr-list': ['plant', 'For a building that has left the plant floor.'] };
  const baseRender = render;
  render = function () {
    const out = baseRender.apply(this, arguments), app = document.getElementById('app');
    if (!app || app.querySelector('.ad-locked')) return out;
    const spot = SRQ_PAGES[S.page];
    if (spot && !document.getElementById('srq-askbar') && srq2MayAsk()) {
      const bar = `<div class="srq-askbar" id="srq-askbar"><button type="button" class="secondary" id="srq-askbtn" onclick="srq2Form('ask','${spot[0]}')">Ask for a repair</button><span class="source">${spot[1]} Logistics says yes or no.</span></div>`;
      const headEl = app.querySelector('.pagehead');
      if (headEl) headEl.insertAdjacentHTML('afterend', bar); else app.insertAdjacentHTML('afterbegin', bar);
    }
    if (S.page === 'of-settings' && !document.getElementById('srq-set-row')) {
      const list = document.querySelector('#srp-set-link .sx-morelist');
      if (list) list.insertAdjacentHTML('beforeend', `<button type="button" class="sx-morerow" id="srq-set-row" data-set="of-set-repair-ask" onclick="go('of-set-repair-ask')"><span><strong>Who may ask for a repair</strong><small>Salespeople, lot managers, drivers, dispatchers and plant people.</small></span>${icon('arrow', 18)}</button>`);
    }
    return out;
  };
}
/* Someone who can only look at a side (a driver in Logistics) may still ask for a repair when their kind is ticked.
   admin.js stops every press for a look-only person (its click guard reads body[data-ad-read]); this lets through
   the presses on the "Ask for a repair" button and inside the ask box, and nothing else. */
{
  const again = () => { const me = adMe(); document.body.dataset.adRead = me && me.id !== 'u1' && adAccess(me, adSection()) === 'read' ? '1' : ''; };
  window.addEventListener('click', (e) => {
    if (document.body.dataset.adRead !== '1' || !srq2MayAsk()) return;
    const t = e.target, mine = t.closest && (t.closest('#srq-askbar') || (SRQ.mode === 'ask' && t.closest('.modal') && document.querySelector('.modal .srq-asknote')));
    if (!mine) return;
    document.body.dataset.adRead = '';
    setTimeout(again, 0);
  }, true);
}
render();
