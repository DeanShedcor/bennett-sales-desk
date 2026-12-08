/* Order page extras (things ShedSuite shows on an order that this app did not). Loaded last; it wraps what is there.
   Everything here is drawn on the Office order page by wrapping OPS_SCREENS['of-order'] (officeOrder()):
   1. A New / Pre-owned badge beside the order's other badges (rptUsed()).
   2. The sale date, with Change. It is kept on the order as s.saleDate and written to the History with ofLog().
      The reports read it through rptSaleDay().
   3. Two tabs, Overview and Notes (with a count). Notes has a box to add a note.
   4. A Customer card with Edit customer and a billing address. It writes to the same place orderInvoice() reads:
      the invoice's shipTo, or customerInfo when there is no invoice yet.
   5. A Build and delivery card: plant, driver, expected build date, dispatcher, who built, painted and roofed it
      (rptCrew()), and a short timeline with the miles to the lot (milesBetween()).
   6. Pictures: drawn sample pictures only. Add, delete, turn, put in order, make bigger.
   7. Files: each file's version, who added it, how long ago and where it came from. Rename, new version, add,
      download all. File names only. Open uses ofDoc(), openBuildSheet() and ofContract().
   Also: the builder, painter and roofer names on each plant card and line (wraps prCard() and prRosterRows()).
   Turbo Assist keeps a deal's paperwork items and its plant phase history. It has no notes tab, photo gallery,
   file versions, dispatcher, crew names or billing address yet. Every item here is a feature the product still
   has to accept. Nothing is saved: a reload starts over. */
const SSO = {
  tab: 'over', forId: null, rec: {}, pics: {}, files: {}, fileSeq: 0,
  notes: { 'AA-20411': [
    { at: Date.now() - 26 * 36e5, by: 'Casey Brooks', text: 'Customer asked for a morning delivery.' },
    { at: Date.now() - 3 * 36e5, by: 'Office (sample)', text: 'The lot sent the signed papers again. All good.' },
  ] },
};
const SSO_DISPATCH = ['Pat Reyes', 'Lou Garner'];
const SSO_VIEWS = ['Front', 'Side', 'Inside', 'On the trailer', 'Back', 'Roof'];
const SSO_JOBS = { build: 'Built by', paint: 'Painted by', roof: 'Roofed by' };
const SSO_CREW_NAME = { build: 'Builder', paint: 'Painter', roof: 'Roofer' };
const ssoRec = (id) => (SSO.rec[id] ||= {});
const ssoWho = () => (typeof adMe === 'function' ? adMe().name : 'The office');
const ssoCan = () => typeof adAccess !== 'function' || adAccess(adMe(), 'office') === 'edit';
const ssoLocal = (t) => new Date(t).toLocaleDateString('en-CA');
const ssoNice = (day) => (day ? new Date(day + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
const ssoSaleDate = (s) => s.saleDate || (s.submittedAt ? ssoLocal(s.submittedAt) : '');
const ssoFact = (name, body) => `<div><small>${name}</small><span>${body}</span></div>`;
const ssoLink = (text, fn, id = '') => (ssoCan() ? `<button type="button" class="link inline" ${id ? `id="${id}"` : ''} onclick="${fn}">${text}</button>` : '');
function ssoPhase(s) {
  const u = typeof prUnit === 'function' ? prUnit(s.id) : null;
  if (u) return u.phase;
  return s.path === 'lot' || s.built || ofStage(s) === 'delivered' ? phaseNames.length - 1 : Math.max(0, s.plantPhase ?? 0);
}

/* ---------- 1 and 2. The badge and the sale date ---------- */
const ssoBadge = (s) => `<span class="pill ${rptUsed(s) ? 'amber' : 'good'}" id="sso-cond">${rptUsed(s) ? 'Pre-owned' : 'New'}</span>`;
const ssoDateFact = (s) => `<span id="sso-saledate">Sale date <strong>${ssoNice(ssoSaleDate(s)) || 'not set'}</strong> ${ssoLink('Change', `ssoDateForm('${s.id}')`, 'sso-date-change')}</span>`;
function ssoDateForm(id) {
  const s = ofSale(id);
  modal('Change the sale date', `<p>The sale date is the day this sale counts on in the reports.</p>
    <label class="field">Sale date<input id="sso-date" type="date" value="${ssoSaleDate(s)}" max="${ssoLocal(Date.now())}"></label>
    <div class="actions">${button('Cancel', 'closeModal()', 'secondary')}${button('Save the date', `ssoDateSave('${id}')`)}</div>`);
}
function ssoDateSave(id) {
  const s = ofSale(id), v = document.getElementById('sso-date').value, was = ssoSaleDate(s);
  if (!v) return toast('Pick a date first.');
  if (v > ssoLocal(Date.now())) return toast('The sale date cannot be after today.');
  if (v === was) return closeModal();
  s.saleDate = v;
  ofLog(s, `Sale date changed from ${ssoNice(was) || 'not set'} to ${ssoNice(v)} by ${ssoWho()}`);
  closeModal();
  render();
  toast('Sale date saved.');
}

/* ---------- 3. Tabs and notes ---------- */
const ssoNotes = (id) => (SSO.notes[id] ||= []);
function ssoTabs(s) {
  const n = ssoNotes(s.id).length, tab = (k, name) => `<button type="button" class="chipbtn${SSO.tab === k ? ' on' : ''}" data-tab="${k}" onclick="SSO.tab='${k}';render()">${name}</button>`;
  return `<div class="chiprow ops-tabs" id="sso-tabs">${tab('over', 'Overview')}${tab('notes', `Notes <span class="ops-n">${n}</span>`)}</div>`;
}
function ssoNotesPanel(s) {
  const list = ssoNotes(s.id).slice().sort((a, b) => b.at - a.at);
  return `<section class="panel" id="sso-notes"><h2>Notes</h2>
    ${ssoCan() ? `<label class="field">Add a note<textarea id="sso-note" rows="3" maxlength="400" placeholder="What should the next person know?"></textarea></label>
    <div class="actions">${button('Add note', `ssoNoteAdd('${s.id}')`)}</div>` : ''}
    <div id="sso-note-list">${list.map((n) => `<div class="log"><small>${ofStamp(n.at)} · ${esc(n.by)}</small><br>${esc(n.text)}${n.mine && ssoCan() ? ` <button type="button" class="link inline" onclick="ssoNoteDrop('${s.id}',${n.at})">Remove</button>` : ''}</div>`).join('') || '<p class="empty">No notes on this order yet.</p>'}</div>
    <p class="source">Notes are for the office and the lot. The customer does not see them. Do not type a license or Social Security number here.</p></section>`;
}
function ssoNoteAdd(id) {
  const text = document.getElementById('sso-note').value.trim();
  if (!text) return toast('Type the note first.');
  ssoNotes(id).push({ at: Date.now(), by: ssoWho(), text, mine: true });
  render();
  toast('Note added.');
}
function ssoNoteDrop(id, at) {
  SSO.notes[id] = ssoNotes(id).filter((n) => n.at !== at);
  render();
  toast('Note removed.');
}

/* ---------- 4. Customer and billing address ---------- */
function ssoCust(s) {
  const st = orderInvoice(s).shipTo, i = s.customerInfo || {}, line = (c, state, zip) => [c, [state, zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const bill = ssoRec(s.id).bill || (!s.invoice && i.same === false ? { same: false, street: [i.billingStreet, i.billingUnit].filter(Boolean).join(', '), city: line(i.billingCity, i.billingState, i.billingZip) } : { same: true });
  return { name: s.customer, phone: st.phone || '', email: st.email || '', street: st.street || '', city: st.city || '', bill };
}
function ssoCustPanel(s) {
  const c = ssoCust(s), addr = (street, city) => (street || city ? `${esc(street)}${street && city ? '<br>' : ''}${esc(city)}` : 'Not on file');
  return `<section class="panel" id="sso-cust"><div class="panelhead"><h2>Customer</h2>${ssoCan() ? `<button type="button" class="secondary small" id="sso-cust-edit" onclick="ssoCustForm('${s.id}')">Edit customer</button>` : ''}</div>
    <div class="sso-facts">${ssoFact('Name', esc(c.name))}${ssoFact('Phone', esc(c.phone) || 'Not on file')}${ssoFact('Email', esc(c.email) || 'Not on file')}
      ${ssoFact('Delivery address', addr(c.street, c.city))}${ssoFact('Billing address', c.bill.same ? 'Same as the delivery address' : addr(c.bill.street, c.bill.city))}</div>
    <p class="source">Made-up customers only in this preview.</p></section>`;
}
function ssoCustForm(id) {
  const s = ofSale(id), c = ssoCust(s), f = (key, name, v, more = '') => `<label class="field">${name}<input id="sso-c-${key}" value="${esc(v || '')}" ${more}></label>`;
  modal('Edit customer', `<p class="notice">This is a public preview. Type made-up details only.</p>
    ${f('name', 'Name', c.name, 'maxlength="80"')}${f('phone', 'Phone', c.phone, 'inputmode="tel" maxlength="30"')}${f('email', 'Email', c.email, 'type="email" maxlength="120"')}
    <h3>Delivery address</h3>${f('street', 'Street', c.street, 'maxlength="120"')}${f('city', 'City, state and ZIP', c.city, 'placeholder="Statesboro, GA 30458" maxlength="80"')}
    <h3>Billing address</h3>
    <label class="v2-switch"><input type="checkbox" id="sso-c-same" ${c.bill.same ? 'checked' : ''} onchange="document.getElementById('sso-c-bill').hidden=this.checked"> The same as the delivery address</label>
    <div id="sso-c-bill" ${c.bill.same ? 'hidden' : ''}>${f('bstreet', 'Billing street', c.bill.street, 'maxlength="120"')}${f('bcity', 'Billing city, state and ZIP', c.bill.city, 'placeholder="Statesboro, GA 30458" maxlength="80"')}</div>
    <div class="actions">${button('Cancel', 'closeModal()', 'secondary')}${button('Save customer', `ssoCustSave('${id}')`)}</div>`);
}
/* "Statesboro, GA 30458" → its three parts, or null when it is not typed that way. */
function ssoCity(text) {
  const m = String(text).trim().match(/^(.+?),\s*([A-Za-z]{2})\.?\s*(\d{5}(?:-\d{4})?)?$/);
  return m ? { city: m[1].trim(), state: m[2].toUpperCase(), zip: m[3] || '' } : null;
}
function ssoCustSave(id) {
  const s = ofSale(id), v = (k) => document.getElementById('sso-c-' + k).value.trim(), same = document.getElementById('sso-c-same').checked;
  const name = v('name'), phone = v('phone'), email = v('email'), street = v('street'), city = v('city') ? ssoCity(v('city')) : { city: '', state: '', zip: '' };
  const bstreet = same ? '' : v('bstreet'), bcity = same || !v('bcity') ? { city: '', state: '', zip: '' } : ssoCity(v('bcity'));
  const line = (c) => [c.city, [c.state, c.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  if (!name) return toast('Type the customer’s name.');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('That email does not look right.');
  if (!city || !bcity) return toast('Type the city like this: Statesboro, GA 30458');
  if (!same && !bstreet && !bcity.city) return toast('Type the billing address, or tick “the same as the delivery address”.');
  s.customer = name;
  if (s.invoice) Object.assign(s.invoice.shipTo, { name, phone, email, street, city: line(city) });
  else {
    const i = (s.customerInfo ||= {}), [first, ...rest] = name.split(/\s+/);
    const put = (pre, st, c) => Object.assign(i, { [pre + 'Street']: st, [pre + 'Unit']: '', [pre + 'City']: c.city, [pre + 'State']: c.state, [pre + 'Zip']: c.zip });
    Object.assign(i, { firstName: first, lastName: rest.join(' '), phone, email, same });
    if (same) put('billing', street, city);
    else { put('delivery', street, city); put('billing', bstreet, bcity); }
  }
  ssoRec(id).bill = same ? { same: true } : { same: false, street: bstreet, city: line(bcity) };
  ofLog(s, `Customer details changed by ${ssoWho()}`);
  closeModal();
  render();
  toast('Customer saved.');
}

/* ---------- 5. Build and delivery ---------- */
function ssoBuildDay(s) {
  const r = ssoRec(s.id);
  if (r.buildDay !== undefined) return r.buildDay;
  return s.path !== 'lot' && s.office?.approved ? ssoLocal(s.office.approved.at + 14 * 864e5) : '';
}
function ssoSet(id, key, value) {
  const s = ofSale(id), names = { buildDay: 'Expected build date', dispatcher: 'Dispatcher' };
  if ((ssoRec(id)[key] ?? (key === 'buildDay' ? ssoBuildDay(s) : '')) === value) return;
  ssoRec(id)[key] = value;
  ofLog(s, `${names[key]} ${value ? 'set to ' + (key === 'buildDay' ? ssoNice(value) : value) : 'cleared'} by ${ssoWho()}`);
  render();
  toast(`${names[key]} saved.`);
}
function ssoCrewSet(id, job, name) {
  (RPT.crew[id] ||= {})[job] = name;
  ofLog(ofSale(id), `${SSO_CREW_NAME[job]} set to ${name || 'nobody yet'} by ${ssoWho()}`);
  render();
  toast('Saved.');
}
function ssoTimeline(s) {
  const lot = saleLot(s), plant = lotPlant(lot), phase = ssoPhase(s), crew = rptDid(s.id, phase), load = rptLoadOf(s.id), out = [], at = (name) => phaseNames.indexOf(name);
  const day = (t) => (t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
  out.push([s.path === 'lot' ? `Sold off the ${lot.town} lot to ${s.customer}${s.agent ? ' by ' + s.agent : ''}` : `Order made at ${lot.town}${s.agent ? ' by ' + s.agent : ''}`, day(s.submittedAt)]);
  if (s.path !== 'lot') {
    if (s.office?.approved) out.push([`Sent to the plant: ${plant.name}, ${plant.town}`, day(s.office.approved.at)]);
    if (crew.build) out.push([`Built by ${crew.build}`, '']);
    if (crew.paint) out.push([`Painted by ${crew.paint}`, '']);
    if (crew.roof) out.push([`Roofed by ${crew.roof}`, '']);
    if (phase >= phaseNames.length - 1) out.push(['Finished at the plant', '']);
    if (s.office?.path === 'lot' && s.office?.released) out.push([`Goes to the ${lot.town} lot · about ${Math.round(milesBetween(plant, lot))} miles${load?.driver ? ' · driver ' + load.driver : ''}`, '']);
  }
  if (ofStage(s) === 'delivered') out.push([`Delivered to ${s.customer}${load?.driver ? ' by ' + load.driver : ''}`, day(s.deliveredAt)]);
  return `<ol class="sso-line" id="sso-timeline">${out.map(([text, when]) => `<li>${esc(text)}${when ? ` <small>${esc(when)}</small>` : ''}</li>`).join('')}</ol>${phase < at('Flooring') && s.path !== 'lot' ? '<p class="source">The names of who built, painted and roofed it show here once the plant reaches each step.</p>' : ''}`;
}
function ssoBuildPanel(s) {
  const id = s.id, lot = saleLot(s), plant = lotPlant(lot), r = ssoRec(id), can = ssoCan(), load = rptLoadOf(id), crew = rptCrew(id), day = ssoBuildDay(s), lotSale = s.path === 'lot';
  const pick = (key, value, list, fn, none) => (can ? `<select id="sso-${key}" aria-label="${key}" onchange="${fn}"><option value="">${none}</option>${list.map((n) => `<option ${n === value ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : esc(value || none));
  return `<section class="panel" id="sso-build"><h2>Build and delivery</h2>
    <div class="sso-facts">${ssoFact('Plant', `${esc(plant.name)}, ${esc(plant.town)}`)}${ssoFact('Miles from the plant to the lot', `About ${Math.round(milesBetween(plant, lot))}`)}
      ${ssoFact('Driver', esc(load?.driver || 'Not picked yet'))}
      ${ssoFact('Dispatcher', pick('dispatcher', r.dispatcher || '', SSO_DISPATCH, `ssoSet('${id}','dispatcher',this.value)`, 'Not picked yet'))}
      ${lotSale ? '' : ssoFact('Expected build date', can ? `<input type="date" id="sso-buildday" aria-label="Expected build date" value="${day}" onchange="ssoSet('${id}','buildDay',this.value)">` : ssoNice(day) || 'Not set')}
      ${lotSale ? '' : Object.keys(SSO_JOBS).map((k) => ssoFact(SSO_CREW_NAME[k], pick('crew-' + k, crew[k], RPT_CREW[k], `ssoCrewSet('${id}','${k}',this.value)`, 'Nobody yet'))).join('')}</div>
    <h3>What has happened</h3>${ssoTimeline(s)}
    <p class="source">${lotSale ? 'This building was sold off the lot, so there is no build to plan.' : 'The expected build date starts at two weeks after approval. The crew and dispatcher names are made up.'}</p></section>`;
}

/* ---------- 6. Pictures: drawn samples only ---------- */
function ssoDraw(kind, c) {
  const wall = (typeof paintColors === 'object' && paintColors[c?.color]) || '#c9b79c', roof = (typeof metalRoofColors === 'object' && metalRoofColors[c?.roofColor]) || '#4a5560', trim = '#f4f1ea', glass = '#e4eff6', line = '#5b6570';
  const sky = `<rect width="240" height="180" fill="#dfeaf2"/><rect y="140" width="240" height="40" fill="#b9c9a6"/>`;
  const side = (y) => `<rect x="28" y="${y - 16}" width="184" height="18" fill="${roof}"/><rect x="36" y="${y}" width="168" height="66" fill="${wall}" stroke="${trim}" stroke-width="3"/><rect x="58" y="${y + 16}" width="26" height="24" fill="${glass}" stroke="${trim}" stroke-width="3"/><rect x="154" y="${y + 16}" width="26" height="24" fill="${glass}" stroke="${trim}" stroke-width="3"/>`;
  const end = `${sky}<polygon points="56,72 120,34 184,72" fill="${roof}"/><rect x="66" y="72" width="108" height="70" fill="${wall}" stroke="${trim}" stroke-width="3"/>`;
  const art = {
    Front: `${end}<rect x="98" y="92" width="44" height="50" fill="${trim}" stroke="${line}"/><line x1="120" y1="92" x2="120" y2="142" stroke="${line}"/>`,
    Back: `${end}<rect x="108" y="48" width="24" height="14" fill="${glass}" stroke="${trim}" stroke-width="2"/>`,
    Side: `${sky}${side(76)}`,
    'On the trailer': `${sky}${side(56)}<rect x="20" y="124" width="204" height="8" fill="${line}"/><circle cx="150" cy="138" r="10" fill="#2b3138"/><circle cx="176" cy="138" r="10" fill="#2b3138"/><line x1="20" y1="128" x2="6" y2="140" stroke="${line}" stroke-width="4"/>`,
    Inside: `<rect width="240" height="180" fill="#ead9b8"/><polygon points="0,180 46,124 194,124 240,180" fill="#c9a877"/><rect x="46" y="30" width="148" height="94" fill="#f1e4c8" stroke="#b89a68"/>${[66, 86, 106, 126, 146, 166].map((x) => `<line x1="${x}" y1="30" x2="${x}" y2="124" stroke="#b89a68" stroke-width="3"/>`).join('')}<polygon points="0,0 46,30 46,124 0,180" fill="#e2cfa6"/><polygon points="240,0 194,30 194,124 240,180" fill="#e2cfa6"/>`,
    Roof: `<rect width="240" height="180" fill="#b9c9a6"/><rect x="40" y="36" width="160" height="108" fill="${roof}"/><line x1="40" y1="90" x2="200" y2="90" stroke="${trim}" stroke-width="3"/>${[60, 80, 100, 120, 140, 160, 180].map((x) => `<line x1="${x}" y1="36" x2="${x}" y2="144" stroke="rgb(255 255 255 / 0.25)"/>`).join('')}`,
  };
  return `<svg viewBox="0 0 240 180" role="img" aria-label="Sample picture: ${kind}">${art[kind] || art.Front}<rect x="0" y="162" width="240" height="18" fill="rgb(18 40 59 / 0.72)"/><text x="8" y="175" class="sso-mark">Sample picture · ${kind}</text></svg>`;
}
const ssoPics = (id) => (SSO.pics[id] ||= SSO_VIEWS.slice(0, 4).map((k) => ({ k, turn: 0 })));
function ssoPicPanel(s) {
  const id = s.id, list = ssoPics(id), can = ssoCan();
  return `<section class="panel" id="sso-pics"><div class="panelhead"><h2>Pictures</h2><span class="od-tag">${list.length} ${list.length === 1 ? 'picture' : 'pictures'}</span></div>
    <div class="sso-pics">${list.map((p, i) => `<figure class="sso-pic" data-kind="${p.k}"><button type="button" class="sso-frame" aria-label="Make the ${p.k} picture bigger" onclick="ssoPicBig('${id}',${i})"><span style="transform:rotate(${p.turn}deg)">${ssoDraw(p.k, s.c)}</span></button>
      ${can ? `<figcaption><button type="button" class="chipbtn" aria-label="Move earlier" ${i ? '' : 'disabled'} onclick="ssoPicMove('${id}',${i},-1)">←</button><button type="button" class="chipbtn" aria-label="Move later" ${i < list.length - 1 ? '' : 'disabled'} onclick="ssoPicMove('${id}',${i},1)">→</button><button type="button" class="chipbtn" data-act="turn" onclick="ssoPicTurn('${id}',${i})">Turn</button><button type="button" class="chipbtn" data-act="del" onclick="ssoPicDrop('${id}',${i})">Delete</button></figcaption>` : ''}</figure>`).join('') || '<p class="empty">No pictures on this order.</p>'}</div>
    ${can ? `<div class="actions">${button('Add a picture', `ssoPicAdd('${id}')`, 'secondary small')}</div>` : ''}
    <p class="source">Drawn sample pictures only. This preview keeps no real photos. Press a picture to make it bigger.</p></section>`;
}
function ssoPicAdd(id) {
  const list = ssoPics(id), kind = SSO_VIEWS.find((k) => !list.some((p) => p.k === k)) || SSO_VIEWS[list.length % SSO_VIEWS.length];
  list.push({ k: kind, turn: 0 });
  render();
  toast(`Added a sample picture: ${kind}. Real photos come later.`);
}
function ssoPicDrop(id, i) { ssoPics(id).splice(i, 1); render(); toast('Picture deleted.'); }
function ssoPicTurn(id, i) { const p = ssoPics(id)[i]; p.turn = (p.turn + 90) % 360; render(); }
function ssoPicMove(id, i, dir) {
  const list = ssoPics(id), j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  render();
}
function ssoPicBig(id, i) {
  const s = ofSale(id), list = ssoPics(id), p = list[i];
  modal(`Picture ${i + 1} of ${list.length} · ${p.k}`, `<div class="sso-big"><span style="transform:rotate(${p.turn}deg)">${ssoDraw(p.k, s.c)}</span></div>
    <div class="actions">${button('← Earlier', `ssoPicBig('${id}',${(i + list.length - 1) % list.length})`, 'secondary')}${button('Later →', `ssoPicBig('${id}',${(i + 1) % list.length})`, 'secondary')}${button('Close', 'closeModal()')}</div>`);
}

/* ---------- 7. Files: names only ---------- */
function ssoFiles(s) {
  const st = (SSO.files[s.id] ||= { extra: [], name: {}, v: {}, vat: {}, vby: {} }), at = Date.parse(s.submittedAt || '') || Date.now(), lot = `Dealer · ${saleLot(s).town} lot`;
  const f = (name, by, from, when, open = '') => ({ key: name, name, v: 1, by, from, at: when, open });
  const base = [f('Invoice.pdf', lot, 'First order file', at, 'invoice'), f('Terms and conditions.pdf', lot, 'First order file', at, 'terms'), f('Delivery agreement.pdf', lot, 'First order file', at, 'delivery')];
  if (ofRto(s) && s.rtoApp) {
    base.push(f('Rent-to-own contract.pdf', lot, 'First order file', at, 'rto'));
    if (s.rtoApp.a?.idPhoto) base.push({ ...f('ID photo · ' + s.rtoApp.a.idPhoto, lot, 'The file name only. The photo is not kept.', at), key: 'ID photo' });
  }
  if (s.path !== 'lot') {
    if (s.c.sheet?.ok) base.push(f('Build sheet.pdf', 'System', 'Made when the floor plan was confirmed', s.c.sheet.ok, 'sheet'));
    if (s.office?.approved) base.push(f('Work order.pdf', 'System', 'Made when the order went to the plant', s.office.approved.at, 'sheet'));
  }
  return [...base.map((b) => ({ ...b, name: st.name[b.key] || b.name, v: st.v[b.key] || 1, ...(st.v[b.key] ? { by: 'Office · ' + st.vby[b.key], at: st.vat[b.key] } : {}) })), ...st.extra];
}
function ssoFilePanel(s) {
  const id = s.id, list = ssoFiles(s), can = ssoCan();
  return `<section class="panel" id="sso-files"><div class="panelhead"><h2>Files</h2><span class="od-tag">${list.length} files</span></div>
    <div class="sso-files">${list.map((x) => `<div class="sso-file" data-key="${esc(x.key)}"><div class="grow"><strong>${esc(x.name)}</strong> <span class="pill ghost">Version ${x.v}</span>
        <small>Added by ${esc(x.by)} · ${ofAgo(x.at)} · ${esc(x.from)}</small></div>
      <div class="sso-fileacts">${x.open ? `<button type="button" class="link inline" data-act="open" onclick="ssoFileOpen('${id}','${x.open}')">Open</button>` : ''}${can ? `<button type="button" class="link inline" data-act="name" onclick="ssoFileForm('${id}','${esc(x.key)}')">Rename</button><button type="button" class="link inline" data-act="ver" onclick="ssoFileVer('${id}','${esc(x.key)}')">New version</button>${x.extra ? `<button type="button" class="link inline" data-act="drop" onclick="ssoFileDrop('${id}','${esc(x.key)}')">Remove</button>` : ''}` : ''}</div></div>`).join('')}</div>
    <div class="actions">${can ? button('Add a file', `ssoFileForm('${id}')`, 'secondary small') : ''}${button('Download all', `ssoFilesAll('${id}')`, 'secondary small')}</div>
    <p class="source">File names only in this preview. Never add a real ID or license photo here.</p></section>`;
}
function ssoFileOpen(id, kind) {
  if (kind === 'sheet') return openBuildSheet(id);
  if (kind === 'rto') return ofContract(id);
  ofDoc(id, kind);
}
function ssoFileForm(id, key) {
  const x = key ? ssoFiles(ofSale(id)).find((f) => f.key === key) : null;
  modal(x ? 'Rename this file' : 'Add a file', `${x ? '' : '<p class="notice">This preview keeps the name only, not the file. Never add a real ID or license photo.</p>'}
    <label class="field">File name<input id="sso-f-name" maxlength="80" value="${esc(x ? x.name : '')}" placeholder="Site photo.jpg"></label>
    <div class="actions">${button('Cancel', 'closeModal()', 'secondary')}${button(x ? 'Save the name' : 'Add the file', `ssoFileSave('${id}','${key ? esc(key) : ''}')`)}</div>`);
}
function ssoFileSave(id, key) {
  const s = ofSale(id), st = SSO.files[id], name = document.getElementById('sso-f-name').value.trim(), all = ssoFiles(s);
  if (!name) return toast('Type a name for the file.');
  if (all.some((f) => f.key !== key && f.name.toLowerCase() === name.toLowerCase())) return toast('There is already a file with that name.');
  if (!key) {
    st.extra.push({ key: 'x' + ++SSO.fileSeq, name, v: 1, by: 'Office · ' + ssoWho(), from: 'Added by the office', at: Date.now(), open: '', extra: true });
    ofLog(s, `File “${name}” added by ${ssoWho()}`);
  } else {
    const mine = st.extra.find((f) => f.key === key);
    if (mine) mine.name = name; else st.name[key] = name;
  }
  closeModal();
  render();
  toast(key ? 'File renamed.' : 'File added.');
}
function ssoFileVer(id, key) {
  const s = ofSale(id), st = (ssoFiles(s), SSO.files[id]), mine = st.extra.find((f) => f.key === key), x = ssoFiles(s).find((f) => f.key === key);
  if (mine) Object.assign(mine, { v: mine.v + 1, at: Date.now(), by: 'Office · ' + ssoWho() });
  else { st.v[key] = x.v + 1; st.vat[key] = Date.now(); st.vby[key] = ssoWho(); }
  ofLog(s, `New version of “${x.name}” (version ${x.v + 1}) added by ${ssoWho()}`);
  render();
  toast(`Version ${x.v + 1} added.`);
}
function ssoFileDrop(id, key) {
  const st = SSO.files[id];
  st.extra = st.extra.filter((f) => f.key !== key);
  render();
  toast('File removed.');
}
function ssoFilesAll(id) {
  toast(`Preview only. There are no real files to save yet. The real app will save all ${ssoFiles(ofSale(id)).length} files at once.`);
}

/* ---------- The plant board and list: who built, painted and roofed ---------- */
function ssoCrewLine(u) {
  const d = rptDid(u.id, u.phase), bits = Object.keys(SSO_JOBS).filter((k) => d[k]).map((k) => `${SSO_JOBS[k]} ${d[k]}`);
  return bits.length ? `<small class="sso-crew">${bits.map(esc).join(' · ')}</small>` : '';
}

/* ---------- Wiring ---------- */
{
  const baseOrder = OPS_SCREENS['of-order'];
  OPS_SCREENS['of-order'] = function () {
    let html = baseOrder.apply(this, arguments);
    const s = ofSale(OF.id);
    if (!s || !ofStage(s) || !html.includes('<div class="od-grid">')) return html;
    if (SSO.forId !== s.id) { SSO.forId = s.id; SSO.tab = 'over'; }
    html = html.replace(/(<section class="panel of-top"><div class="pillrow">[\s\S]*?)(<\/div>\s*<div class="qc-facts">)/, (m, a, b) => `${a}${ssoBadge(s)}${b}${ssoDateFact(s)}`);
    html = toBefore(html, '<section class="panel"><h2>Delivery site</h2>', ssoCustPanel(s));
    html = toBefore(html, '</div><div class="od-col">', ssoBuildPanel(s));
    html = toBefore(html, '<section class="panel"><h2>History</h2>', ssoPicPanel(s) + ssoFilePanel(s));
    const notes = SSO.tab === 'notes';
    return html.replace('<div class="od-grid">', `${ssoTabs(s)}${notes ? ssoNotesPanel(s) : ''}<div class="od-grid"${notes ? ' hidden' : ''}>`);
  };
  if (typeof prCard === 'function') {
    const baseCard = prCard;
    prCard = function (u) {
      return baseCard.apply(this, arguments).replace('<div class="ops-flags">', ssoCrewLine(u) + '<div class="ops-flags">');
    };
  }
  if (typeof prRosterRows === 'function') {
    const baseRows = prRosterRows;
    prRosterRows = function () {
      const by = new Map(prUnits().map((u) => [u.id, u]));
      return baseRows.apply(this, arguments).split('<article class="ops-row">').map((part) => {
        const u = by.get((part.match(/prOpen\('([^']+)'\)/) || [])[1]);
        return u ? part.replace('<div class="ops-flags">', ssoCrewLine(u) + '<div class="ops-flags">') : part;
      }).join('<article class="ops-row">');
    };
  }
}
if (typeof taNotesFor === 'function')
  taNotesFor('of-order', [], [
    'The New / Pre-owned badge, the sale date with Change, and the Notes tab. Turbo Assist has none of these on an intake yet.',
    'The Customer card with Edit customer and a billing address (ss-order.js writes to the invoice’s ship-to or to customerInfo, where orderInvoice() reads).',
    'Build and delivery: expected build date, dispatcher, who built, painted and roofed it, and the miles to the lot. The crew names also show on the plant board (prCard()) and the plant list (prRosterRows()).',
    'Pictures (drawn samples only) and the Files list with versions. Real photos and files need storage.',
  ]);
render();
