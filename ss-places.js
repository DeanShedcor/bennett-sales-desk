/* Lots, plants, drivers and dispatchers (things ShedSuite has under Manage Accounts that this app did not).
   Loaded last; it wraps what is there.
   1. Lots and plants (Office > Settings): one list of every lot with "Add a lot", a page for each lot with
      "Change details" and "Turn this lot off", and a page for each plant with its county, its office people
      and its crew (builders, painters, roofers). Lots and plants are the LOTS and PLANTS lists in places.js;
      a new lot is pushed onto LOTS the way lgPlantSave() pushes a plant onto PLANTS.
   2. Drivers: one list with email and phone, "Add a driver", and a page for each driver. Drivers come from
      Users and permissions (AD.users with the Driver role) and from the usual driver on each company trailer
      (LG.rigs).
   3. Dispatchers: one list with email and phone and "Add a dispatcher". Dispatchers come from AD.users with
      the Dispatcher role, plus the two sample names the order page started with. The dispatcher picked on an
      order (SSO_DISPATCH in ss-order.js) is kept the same as this list, and the crew picked on an order
      (RPT_CREW in ss-reports.js) is the first plant's crew list here.
   Turbo Assist adds a lot, a plant, a hauler and a person in its admin screens; this preview had no screen
   for a lot, a driver list or a dispatcher list. Every item here is a feature the product still has to
   accept. Every person, email and phone number is made up. */
const PLC = {
  lot: null, plant: null, who: null,
  /* Typed-in extras. A lot's email, website and county start empty: nothing is made up for a real lot. */
  lotInfo: {}, plantInfo: { orangeburg: { county: 'Orangeburg County' } },
  crew: {}, contact: {},
  /* People on a list who are not in Users and permissions. The two dispatchers are the sample names the order page had. */
  more: { driver: [], dispatcher: (typeof SSO_DISPATCH === 'object' ? SSO_DISPATCH : []).map((name) => ({ name, sample: true })) },
};
const PLC_KIND = {
  driver: { role: 'driver', one: 'driver', many: 'Drivers', page: 'of-drivers' },
  dispatcher: { role: 'logistics_coordinator', one: 'dispatcher', many: 'Dispatchers', page: 'of-dispatchers' },
};
const PLC_JOBS = { build: ['Builders', 'builder'], paint: ['Painters', 'painter'], roof: ['Roofers', 'roofer'] };
/* The sample buildings pick their crew from the first few names (rptCrew() in ss-reports.js), so the first plant keeps that many. */
const PLC_KEEP = { build: 3, paint: 2, roof: 2 };
const PLC_STATES = ['SC', 'NC', 'GA'];
const PLC_WEEK = [null, [9, 18], [9, 18], [9, 18], [9, 18], [9, 18], [9, 15]];

const plcKey = (name) => String(name || '').trim().toLowerCase();
const plcHash = (text) => [...String(text)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7);
/* May change a lot, a plant, a phone number or a crew list: Office settings, Edit. hooks adCan(). */
const plcMay = () => typeof adCan !== 'function' || adCan('settings');
/* May invite a person who can sign in: the same rule as "Add a person" in Users and permissions. hooks adCan(), adIsOwner(). */
const plcMayInvite = () => typeof adCan === 'function' && adCan('users') && adIsOwner();
const plcMayUsers = () => typeof adCan === 'function' && adCan('users', 'read');
const plcJson = (v) => esc(JSON.stringify(v));
const plcBack = (page, name) => `<button class="link backlink" onclick="go('${page}')">${icon('back', 18)} ${name}</button>`;
const plcCell = (name, v, sub = '', cls = '') => `<div class="ssm-cell ${cls}"><small>${name}</small><b>${v}</b><span>${sub}</span></div>`;
const plcFact = (name, v) => `<div><small>${name}</small><b>${v || 'Not typed in yet'}</b></div>`;
const plcTable = (id, heads, rows, none = 'Nothing here yet.') => `<div class="v2-scroll"><table class="rpt-table ppl-table plc-table" id="${id}"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr class="tbl-none"><td colspan="${heads.length}">${none}</td></tr>`}</tbody></table></div>`;
const plcTel = (phone) => (phone ? `<a href="tel:${String(phone).replace(/\D/g, '')}">${esc(phone)}</a>` : '');
const plcMail = (email) => (email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '');
const plcSample = (on) => (on ? ' <span class="pill ghost">Sample</span>' : '');
const plcVal = (id) => document.getElementById(id)?.value.trim() || '';
const plcLotInfo = (id) => PLC.lotInfo[id] || {};
const plcPlantInfo = (id) => PLC.plantInfo[id] || {};
const plcPhone = (name) => PLC.contact[plcKey(name)]?.phone ?? `(843) 555-01${String(10 + (plcHash(name) % 90))}`;
const plcEmail = (name, user) => user?.email || (PLC.contact[plcKey(name)]?.email ?? String(name).toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.+|\.+$/g, '') + '@example.com');
const plcLotLink = (l) => `<button type="button" class="v2-link" data-lot="${l.id}" onclick="openLot('${l.id}')">${esc(l.town)}</button>${l.off ? ' <span class="pill red plc-off">Turned off</span>' : ''}${l.added ? ' <span class="pill ghost">Added here</span>' : ''}`;
const plcJobsOf = (u) => u.roles.map((r) => AD_ROLES[r]?.[0]).filter(Boolean).join(', ') || u.title || AD_KIND[u.kind];
const plcAt = (place) => AD.users.filter((u) => Array.isArray(u.lots) && u.lots.includes(place) && ['active', 'invited'].includes(u.status) && adVisible(u));

/* ---------- The people behind the two lists ---------- */
/* Drivers and dispatchers: everyone with that job in Users and permissions, the usual driver on each company
   trailer, and the names added here that cannot sign in yet. One line for each name. */
function plcPeople(kind) {
  const K = PLC_KIND[kind], m = new Map();
  const get = (name) => { const k = plcKey(name); if (!m.has(k)) m.set(k, { key: k, name, user: null, rigs: [], sample: false, typed: false }); return m.get(k); };
  for (const u of AD.users) if (u.roles.includes(K.role) && ['active', 'invited'].includes(u.status) && adVisible(u)) get(u.name).user = u;
  if (kind === 'driver') for (const r of LG.rigs) if (r.driver && lgCarrier(r.carrierId)?.kind === 'in_house') get(r.driver).rigs.push(r);
  for (const x of PLC.more[kind]) { const p = get(x.name); p.typed = true; p.sample = !!x.sample; }
  /* acct: any sign-in with the same name, even when its job is a different one (a dispatcher who also drives). */
  return [...m.values()].map((p) => { const acct = p.user || AD.users.find((u) => plcKey(u.name) === p.key && ['active', 'invited'].includes(u.status) && adVisible(u)) || null; return { ...p, acct, email: plcEmail(p.name, acct), phone: plcPhone(p.name) }; }).sort((a, b) => a.name.localeCompare(b.name));
}
/* Keep the dispatcher pick list on the order page the same as this list. hooks SSO_DISPATCH (ss-order.js). */
function plcSync() {
  if (typeof SSO_DISPATCH !== 'object') return;
  const names = plcPeople('dispatcher').map((p) => p.name);
  if (names.join('|') !== SSO_DISPATCH.join('|')) SSO_DISPATCH.splice(0, SSO_DISPATCH.length, ...names);
}
/* A plant's crew lists. The first plant's lists are the ones the order page and the Plant report pick from. hooks RPT_CREW (ss-reports.js). */
function plcCrew(plantId) {
  return (PLC.crew[plantId] ||= plantId === PLANTS[0].id && typeof RPT_CREW === 'object' ? RPT_CREW : { build: [], paint: [], roof: [] });
}
const plcLoadsOf = (p) => LG.loads.filter((l) => plcKey(l.driver) === p.key || p.rigs.some((r) => r.id === l.rigId)).sort((a, b) => String(b.date || '9').localeCompare(String(a.date || '9')));

/* ---------- 1. Lots and plants ---------- */
const PLC_LOT_HEADS = ['Lot', 'Address', 'Phone', 'Email', 'Built at', 'Status'];
function openPlaces() { go('of-places'); }
function openLot(id) { PLC.lot = id; go('of-lot'); }
function openPlant(id) { PLC.plant = id; go('of-plant'); }
function plcPlacesPage() {
  const can = plcMay(), off = LOTS.filter((l) => l.off).length, lots = LOTS.slice().sort((a, b) => a.town.localeCompare(b.town));
  return `${plcBack('of-settings', 'Settings')}${head('Office · settings', 'Lots and plants.', 'Every lot that sells and every plant that builds. Add one, change its details, or turn a lot off.')}
    <div class="ssm-strip flat" id="plc-strip">${plcCell('Lots', LOTS.length, off ? `${off} turned off` : 'all on', 'total')}${plcCell('Plants', PLANTS.length, 'build for the lots')}${plcCell('Drivers', plcPeople('driver').length, 'on the list')}${plcCell('Dispatchers', plcPeople('dispatcher').length, 'on the list')}</div>
    <section class="card" id="plc-plants"><div class="ppl-cardhead"><h2>Plants</h2>${can ? `<button type="button" class="secondary small" id="plc-add-plant" onclick="lgPlantForm()">Add a plant</button>` : ''}</div>
      ${plcTable('plc-plant-table', ['Plant', 'Address', 'County', 'Builds for', 'Office people', 'Crew'], PLANTS.map((p) => { const c = plcCrew(p.id); return [`<button type="button" class="v2-link" data-plant="${p.id}" onclick="openPlant('${p.id}')">${esc(p.name)}</button>${p.added ? ' <span class="pill ghost">Added here</span>' : ''}`, esc(placeAddress(p)), esc(plcPlantInfo(p.id).county || '-'), lgPlural(LOTS.filter((l) => lotPlant(l).id === p.id).length, 'lot'), plcAt('plant:' + p.id).length, c.build.length + c.paint.length + c.roof.length]; }))}
      <p class="v2-hint">Press a plant to see its office people and its crew.</p></section>
    <section class="card" id="plc-lots"><div class="ppl-cardhead"><h2>Lots</h2>${can ? `<button type="button" class="primary small" id="plc-add-lot" onclick="plcLotForm('')">Add a lot</button>` : ''}</div>
      ${plcTable('plc-lot-table', PLC_LOT_HEADS, lots.map((l) => [plcLotLink(l), esc(placeAddress(l)), plcTel(l.phone), plcMail(plcLotInfo(l.id).email) || '-', esc(lotPlant(l).name), l.off ? 'Turned off' : 'On']))}
      <p class="v2-hint">Press a lot to change its details or to turn it off. A lot that is turned off keeps its orders and its buildings.</p></section>
    ${opsNotes([['Adding a lot or a plant', 'Turbo Assist’s admin adds a dealer location and a manufacturing plant; Logistics already has lgPlantForm() for a plant.'], ['Each lot’s plant and rent-to-own company', 'lotPlant() and the lot rules (ssrLot()).']], ['Only here so far: “Add a lot” (plcLotSave() pushes onto LOTS), “Change details”, “Turn this lot off”, and a page for each plant with its people and crew.', 'A new lot’s spot on the map is near the lot you pick; its open days start as Monday to Saturday.'])}`;
}
function plcLotPage() {
  const l = lotById(PLC.lot);
  if (!l) return `${plcBack('of-places', 'Lots and plants')}<p>This lot is not on the list.</p>`;
  const can = plcMay(), info = plcLotInfo(l.id), p = lotPlant(l), people = plcAt(l.id), rto = (typeof ssrLot === 'function' && ssrLot(l.id).rtoCo) || (OF.set.rtoCos.length === 1 ? OF.set.rtoCos[0] : 'The office picks');
  const web = info.website ? `<a href="${esc(/^https?:\/\//.test(info.website) ? info.website : 'https://' + info.website)}" target="_blank" rel="noopener">${esc(info.website)}</a>` : '';
  return `${plcBack('of-places', 'Lots and plants')}${head('Lot', esc(dealerName(l)), esc(placeAddress(l)))}
    <section class="panel" id="plc-lot-card"><div class="panelhead"><h2>About this lot</h2><span class="pill ${l.off ? 'red' : 'good'}" id="plc-lot-state">${l.off ? 'Turned off' : 'On'}</span></div>
      <div class="sso-facts">${plcFact('Phone', plcTel(l.phone))}${plcFact('Email', plcMail(info.email))}${plcFact('Website', web)}${plcFact('Address', esc(placeAddress(l)))}${plcFact('County', esc(info.county || ''))}${plcFact('Open', esc(lotWeek(l)))}${plcFact('Built at', `<button type="button" class="v2-link" onclick="openPlant('${p.id}')">${esc(p.name)}</button> · about ${milesBetween(p, l)} mi`)}${plcFact('Rent-to-own company', esc(rto))}</div>
      <div class="actions">${can ? `<button type="button" class="secondary small" id="plc-lot-edit" onclick="plcLotForm('${l.id}')">Change details</button><button type="button" class="secondary small" id="plc-lot-off" onclick="plcLotOffForm('${l.id}')">${l.off ? 'Turn this lot back on' : 'Turn this lot off'}</button>` : ''}<a class="secondary small" target="_blank" rel="noopener" href="${lgMapLink(placeAddress(l))}">${icon('pin', 16)} Directions</a></div>
      <p class="source">${l.off ? 'This lot is turned off. Its orders and its buildings stay as they are.' : 'Turning a lot off does not change its orders or its buildings. It marks the lot so everyone can see it is closed.'} The plant and the rent-to-own company are set in Logistics and in Sale and lot rules.</p></section>
    <section class="card" id="plc-lot-people"><div class="ppl-cardhead"><h2>People at this lot</h2>${plcMayInvite() ? `<button type="button" class="secondary small" onclick="plcAddAt('${l.id}')">Add a person</button>` : ''}</div>
      ${plcTable('plc-lot-people-table', ['Name', 'Job', 'Email', 'Phone'], people.map((u) => [plcUserLink(u), esc(plcJobsOf(u)), plcMail(u.email), plcTel(plcPhone(u.name))]), 'Nobody is tied to this lot yet. People who cover every lot are not listed here.')}</section>
    ${opsNotes([['A lot’s address, phone and open days', 'The dealer location record. Lots come from places.js (LOTS); the lot’s page in Logistics is lgPlaceCard().']], ['Only here so far: this page, “Change details” (plcLotSave()) and “Turn this lot off” (plcLotOff()). Stopping new sales at a lot that is turned off is not built.', 'The name of one of the first 22 lots cannot be changed here, because its buildings carry that name (lotByDealer()).'])}`;
}
const plcUserLink = (u) => `${plcMayUsers() ? `<button type="button" class="v2-link" onclick="adOpen('${u.id}')">${esc(u.name)}</button>` : esc(u.name)}${u.status === 'invited' ? ' <span class="pill amber">Invited</span>' : ''}`;
/* "Add a person" with the lot or plant already picked. hooks adAddForm() (admin.js). */
function plcAddAt(place) {
  adAddForm();
  const pick = document.getElementById('ad-l');
  if (pick) pick.value = place;
}
/* Add a lot, or change one. hooks LOTS (places.js); a new lot is placed near a lot you pick, like lgPlantSave(). */
function plcLotForm(id) {
  const l = id ? lotById(id) : null, info = l ? plcLotInfo(l.id) : {}, fixed = l && !l.added;
  const f = (k, name, v, extra = '') => `<label>${name}<input id="plc-l-${k}" maxlength="80" value="${esc(v || '')}" ${extra}></label>`;
  modal(l ? `Change ${esc(l.town)}` : 'Add a lot', `<div class="fields">
      ${f('town', 'Town (this names the lot)', l?.town, fixed ? 'disabled' : 'placeholder="Example: Sampletown"')}${f('phone', 'Phone', l?.phone, 'placeholder="843-555-0100"')}
      ${f('email', 'Email', info.email, 'type="email" placeholder="lot@example.com"')}${f('website', 'Website', info.website, 'placeholder="www.example.com"')}
      ${f('street', 'Street address', l?.street)}<label>State<select id="plc-l-state" ${fixed ? 'disabled' : ''}>${PLC_STATES.map((x) => `<option ${l?.state === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      ${f('zip', 'ZIP', l?.zip, 'inputmode="numeric"')}${f('county', 'County', info.county, 'placeholder="Example: Sample County"')}
      ${l ? '' : `<label>Nearest lot today<select id="plc-l-near">${LOTS.map((x) => `<option value="${x.id}">${esc(lotTown(x))}</option>`).join('')}</select></label>`}</div>
    <p class="source">${fixed ? 'The town and state of this lot stay as they are here, because its buildings carry that name. ' : l ? '' : 'The nearest lot puts the new lot on the map. It starts open Monday to Saturday, and is built at the nearest plant. '}This page is public: use a made-up email and website.</p>
    <div class="actions">${button(l ? 'Save' : 'Add the lot', `plcLotSave('${id || ''}')`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function plcLotSave(id) {
  const l = id ? lotById(id) : null, town = plcVal('plc-l-town'), street = plcVal('plc-l-street'), phone = plcVal('plc-l-phone'), state = plcVal('plc-l-state');
  if (!town) return toast('Type the town. It names the lot.');
  if (!street) return toast('Type the street address.');
  if (LOTS.some((x) => x !== l && plcKey(x.town) === plcKey(town))) return toast('There is already a lot with that name.');
  const info = { email: plcVal('plc-l-email'), website: plcVal('plc-l-website'), county: plcVal('plc-l-county') };
  if (l) {
    Object.assign(l, { street, phone, zip: plcVal('plc-l-zip') }, l.added ? { town, state } : {});
    PLC.lotInfo[l.id] = info;
    closeModal();
    render();
    return toast('Saved.');
  }
  const near = lotById(plcVal('plc-l-near')) || LOTS[0];
  let slug = plcKey(town).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'lot';
  while (lotById(slug)) slug += '-2';
  LOTS.push({ id: slug, town, state: PLC_STATES.includes(state) ? state : near.state, street, zip: plcVal('plc-l-zip'), phone, lat: near.lat + 0.04, lon: near.lon - 0.04, hours: PLC_WEEK.slice(), added: true });
  PLC.lotInfo[slug] = info;
  closeModal();
  openLot(slug);
  toast(`${town} added. There are now ${LOTS.length} lots.`);
}
/* Turn a lot off, or back on. It only marks the lot (l.off); nothing else in the app reads it yet. */
function plcLotOffForm(id) {
  const l = lotById(id);
  if (!l) return;
  if (l.off) return plcLotOff(id, false);
  if (l.id === DESK_LOT) return toast('The Sales desk in this preview sells from this lot, so it stays on.');
  const coming = LG.units.filter((u) => u.lotId === l.id && u.leg).length, people = plcAt(l.id).length;
  modal(`Turn ${esc(l.town)} off?`, `<p>The lot stays on the list, marked “Turned off”. Its orders and its buildings stay as they are. You can turn it back on at any time.</p>
    ${coming || people ? `<ul class="plc-warn">${coming ? `<li>${lgPlural(coming, 'building')} still ${coming === 1 ? 'has' : 'have'} to move to or from this lot.</li>` : ''}${people ? `<li>${lgPlural(people, 'person', 'people')} ${people === 1 ? 'is' : 'are'} tied to this lot.</li>` : ''}</ul>` : ''}
    <div class="actions">${button('Turn it off', `plcLotOff('${id}',true)`)}${button('Keep it on', 'closeModal()', 'secondary')}</div>`);
}
function plcLotOff(id, off) {
  const l = lotById(id);
  if (!l) return;
  if (off) l.off = true; else delete l.off;
  closeModal();
  render();
  toast(off ? `${l.town} is turned off.` : `${l.town} is back on.`);
}
function plcPlantPage() {
  const p = PLANTS.find((x) => x.id === PLC.plant);
  if (!p) return `${plcBack('of-places', 'Lots and plants')}<p>This plant is not on the list.</p>`;
  const can = plcMay(), info = plcPlantInfo(p.id), lots = LOTS.filter((l) => lotPlant(l).id === p.id).sort((a, b) => a.town.localeCompare(b.town)), people = plcAt('plant:' + p.id), crew = plcCrew(p.id);
  const col = (job) => `<div class="plc-crewcol" data-job="${job}"><h3>${PLC_JOBS[job][0]} <small>${crew[job].length}</small></h3>
      <ul>${crew[job].map((n) => `<li><span>${esc(n)}</span>${can ? `<button type="button" class="link" aria-label="Take ${esc(n)} off the list" onclick='plcCrewDrop("${p.id}","${job}",${plcJson(n)})'>Take off</button>` : ''}</li>`).join('') || '<li class="plc-none">Nobody yet</li>'}</ul>
      ${can ? `<div class="plc-add"><input id="plc-crew-${job}" maxlength="40" aria-label="Name of a ${PLC_JOBS[job][1]}" placeholder="Name of a ${PLC_JOBS[job][1]}"><button type="button" class="secondary small" onclick="plcCrewAdd('${p.id}','${job}')">Add</button></div>` : ''}</div>`;
  return `${plcBack('of-places', 'Lots and plants')}${head('Plant', esc(p.name), esc(placeAddress(p)))}
    <section class="panel" id="plc-plant-card"><div class="panelhead"><h2>About this plant</h2><span class="pill blue">Plant</span></div>
      <div class="sso-facts">${plcFact('Address', esc(placeAddress(p)))}${plcFact('County', esc(info.county || ''))}${plcFact('Builds for', lgPlural(lots.length, 'lot'))}${plcFact('Farthest lot', lots.length ? 'about ' + Math.max(...lots.map((l) => milesBetween(p, l))) + ' mi' : 'none')}</div>
      ${lots.length ? `<p class="plc-lotline">${lots.map((l) => `<button type="button" class="v2-link" onclick="openLot('${l.id}')">${esc(l.town)}</button>`).join(' · ')}</p>` : ''}
      <div class="actions">${can ? `<button type="button" class="secondary small" id="plc-plant-edit" onclick="plcPlantForm('${p.id}')">Change details</button>` : ''}<a class="secondary small" target="_blank" rel="noopener" href="${lgMapLink(placeAddress(p))}">${icon('pin', 16)} Directions</a></div></section>
    <section class="card" id="plc-plant-people"><div class="ppl-cardhead"><h2>Office people at this plant</h2>${plcMayInvite() ? `<button type="button" class="secondary small" onclick="plcAddAt('plant:${p.id}')">Add a person</button>` : ''}</div>
      ${plcTable('plc-plant-people-table', ['Name', 'Job', 'Email', 'Phone'], people.map((u) => [plcUserLink(u), esc(plcJobsOf(u)), plcMail(u.email), plcTel(plcPhone(u.name))]), 'Nobody is tied to this plant yet.')}
      <p class="v2-hint">These people can sign in. What each one may open is in Users and permissions.</p></section>
    <section class="card" id="plc-crew"><h2>Crew</h2>
      <div class="plc-crew">${Object.keys(PLC_JOBS).map(col).join('')}</div>
      <p class="v2-hint">The crew builds, paints and roofs. They do not sign in. ${p.id === PLANTS[0].id ? 'The builder, painter and roofer on an order are picked from these lists.' : 'The crew picked on an order comes from the first plant’s lists for now.'} The names are made up.</p></section>
    ${opsNotes([['A plant’s people', 'A person is tied to a plant in Users and permissions (AD.users, “plant:” in their lots).'], ['The plant on the map', 'Logistics > Locations (lgPlaceCard(), lgPlantForm()).']], ['Only here so far: this page, the county, “Change details” (plcPlantSave()) and the crew lists (plcCrew(), which is RPT_CREW for the first plant).'])}`;
}
function plcPlantForm(id) {
  const p = PLANTS.find((x) => x.id === id);
  if (!p) return;
  const f = (k, name, v, extra = '') => `<label>${name}<input id="plc-p-${k}" maxlength="60" value="${esc(v || '')}" ${extra}></label>`;
  modal(`Change ${esc(p.name)}`, `<div class="fields">${f('name', 'Name', p.name)}${f('street', 'Street address', p.street)}${f('town', 'City', p.town)}<label>State<select id="plc-p-state">${PLC_STATES.map((x) => `<option ${p.state === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>${f('zip', 'ZIP', p.zip, 'inputmode="numeric"')}${f('county', 'County', plcPlantInfo(p.id).county)}</div>
    <p class="source">Changing the address does not move the plant on the map in this preview.</p>
    <div class="actions">${button('Save', `plcPlantSave('${id}')`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function plcPlantSave(id) {
  const p = PLANTS.find((x) => x.id === id), name = plcVal('plc-p-name'), town = plcVal('plc-p-town');
  if (!p) return;
  if (!name || !town) return toast('A plant needs a name and a city.');
  Object.assign(p, { name, town, street: plcVal('plc-p-street'), state: plcVal('plc-p-state') || p.state, zip: plcVal('plc-p-zip') });
  PLC.plantInfo[id] = { county: plcVal('plc-p-county') };
  closeModal();
  render();
  toast('Saved.');
}
function plcCrewAdd(plantId, job) {
  const box = document.getElementById('plc-crew-' + job), name = box?.value.trim() || '', list = plcCrew(plantId)[job];
  if (!name) return toast(`Type the ${PLC_JOBS[job][1]}’s name.`);
  if (list.some((n) => plcKey(n) === plcKey(name))) return toast('That name is already on the list.');
  list.push(name);
  render();
  toast(`${name} added.`);
}
function plcCrewDrop(plantId, job, name) {
  const list = plcCrew(plantId)[job], at = list.indexOf(name);
  if (at < 0) return;
  if (plantId === PLANTS[0].id && list.length <= PLC_KEEP[job]) return toast(`Add another ${PLC_JOBS[job][1]} first. This plant keeps at least ${PLC_KEEP[job]} on the list.`);
  list.splice(at, 1);
  render();
  toast(`${name} is off the list.`);
}

/* ---------- 2 and 3. Drivers and dispatchers ---------- */
const PLC_WHO_HEADS = { driver: ['Driver', 'Email', 'Phone', 'Usual trailer', 'Drives for', 'Sign-in'], dispatcher: ['Dispatcher', 'Email', 'Phone', 'Sign-in', ''] };
const plcSignIn = (p) => (p.acct ? (p.acct.status === 'invited' ? 'Invited' : 'Can sign in') : 'Name only');
const plcRigsOf = (p) => p.rigs.map((r) => r.name).join(', ');
const plcDrivesFor = (p) => [...new Set(p.rigs.map((r) => lgCarrier(r.carrierId)?.name).filter(Boolean))].join(', ') || 'Bennett drivers';
function openDriver(key) { PLC.who = key; go('of-driver'); }
function plcWhoExport(kind) {
  const list = plcPeople(kind);
  v2Export(kind === 'driver' ? 'drivers' : 'dispatchers', kind === 'driver' ? PLC_WHO_HEADS.driver : ['Dispatcher', 'Email', 'Phone', 'Sign-in'], list.map((p) => (kind === 'driver' ? [p.name, p.email, p.phone, plcRigsOf(p), plcDrivesFor(p), plcSignIn(p)] : [p.name, p.email, p.phone, plcSignIn(p)])));
}
function plcDriversPage() {
  const list = plcPeople('driver'), can = plcMay(), today = lgToday(), out = list.filter((p) => plcLoadsOf(p).some((l) => l.state === 'in_transit' || (l.state === 'scheduled' && l.date === today))).length;
  const haulers = LG.rigs.filter((r) => lgCarrier(r.carrierId)?.kind !== 'in_house');
  return `${plcBack('of-settings', 'Settings')}${head('Office · people', 'Drivers.', 'Everyone who drives for the company, with a phone number and an email.')}
    <section class="card v2-bar">${can ? `<button type="button" class="primary" id="plc-add-driver" onclick="plcWhoForm('driver','')">Add a driver</button>` : ''}${button('Export', "plcWhoExport('driver')", 'secondary')}</section>
    <div class="ssm-strip flat plc-three" id="plc-driver-strip">${plcCell('Drivers', list.length, 'on this list', 'total')}${plcCell('With a trailer', list.filter((p) => p.rigs.length).length, 'usual driver of one')}${plcCell('Out or due out today', out, 'has a load today')}</div>
    <section class="card" id="plc-drivers"><h2>Every driver</h2>
      ${plcTable('plc-driver-table', PLC_WHO_HEADS.driver, list.map((p) => [`<button type="button" class="v2-link" data-driver="${esc(p.key)}" onclick='openDriver(${plcJson(p.key)})'>${esc(p.name)}</button>`, plcMail(p.email), plcTel(p.phone), esc(plcRigsOf(p) || 'No trailer yet'), esc(plcDrivesFor(p)), plcSignIn(p)]), 'No driver yet.')}
      <p class="v2-hint">Press a name to see that driver’s page. ${haulers.length ? `Outside haulers (${esc([...new Set(haulers.map((r) => lgCarrier(r.carrierId)?.name).filter(Boolean))].join(', '))}) are under Logistics, Trailers.` : ''} Every person, email and phone number here is made up.</p></section>
    ${opsNotes([['Drivers and haulers', 'Turbo Logistics keeps carriers and their drivers; a driver signs in to the driver’s screen only (the Driver role in AD_ROLES).'], ['The usual driver on a trailer', 'lgRigForm() in Logistics > Trailers.']], ['Only here so far: one list of drivers with email and phone, “Add a driver” (plcWhoSave()) and a page for each driver.', 'Drivers come from AD.users with the Driver role and from the usual driver on each company trailer (LG.rigs).'])}`;
}
function plcDriverPage() {
  const p = plcPeople('driver').find((x) => x.key === PLC.who);
  if (!p) return `${plcBack('of-drivers', 'Drivers')}<p>This driver is not on the list.</p>`;
  const can = plcMay(), key = plcJson(p.key), loads = plcLoadsOf(p), busy = p.rigs.find((r) => LG.loads.some((l) => l.rigId === r.id && ['scheduled', 'in_transit'].includes(l.state))), logi = typeof adCan !== 'function' || adCan('logi', 'read');
  return `${plcBack('of-drivers', 'Drivers')}${head('Driver', esc(p.name), esc(plcRigsOf(p) ? `${plcRigsOf(p)} · ${plcDrivesFor(p)}` : 'No trailer yet'))}
    <section class="panel" id="plc-driver-card"><div class="panelhead"><h2>How to reach them</h2>${can ? `<button type="button" class="secondary small" id="plc-driver-edit" onclick='plcWhoForm("driver",${key})'>Change</button>` : ''}</div>
      <div class="sso-facts">${plcFact('Phone', plcTel(p.phone))}${plcFact('Email', plcMail(p.email))}${plcFact('Usual trailer', esc(plcRigsOf(p) || 'No trailer yet'))}${plcFact('Drives for', esc(plcDrivesFor(p)))}</div>
      <div class="actions">${logi && busy ? `<button type="button" class="primary small" id="plc-driver-day" onclick="LG.rig='${busy.id}';go('lg-drive')">Open this driver’s day</button>` : ''}${p.acct && plcMayUsers() ? `<button type="button" class="secondary small" onclick="adOpen('${p.acct.id}')">See what they can open and change</button>` : ''}${can && !p.user ? `<button type="button" class="secondary small" id="plc-driver-drop" onclick='plcWhoDrop("driver",${key})'>Take off the list</button>` : ''}</div>
      <p class="source">${p.acct ? (p.acct.status === 'invited' ? 'This person was sent an invitation. They pick their own password when they accept it.' : 'This person can sign in. They set their own password; nobody types it here.') : 'This is a name only. They cannot sign in until they are added in Users and permissions.'}${logi && !busy ? ' They have no load scheduled, so there is no driver’s day to open.' : ''}</p></section>
    <section class="card" id="plc-driver-loads"><h2>This driver’s loads</h2>
      ${plcTable('plc-driver-load-table', ['Load', 'Day', 'Trailer', 'Stops', 'Status'], loads.map((l) => [logi ? `<button type="button" class="v2-link" onclick="lgOpen('${l.id}')">${esc(lgLoadName(l))}</button>` : esc(lgLoadName(l)), l.date ? lgDay(l.date) : 'No day yet', esc(lgRig(l.rigId)?.name || '-'), l.stops.length, LG_STATE[l.state]]), 'No loads yet.')}</section>
    ${opsNotes([['The driver’s day', 'Logistics > Driver’s day (lgDrive()); “Open this driver’s day” sets LG.rig and opens it.']], ['Only here so far: a page for one driver with phone, email, trailer and loads. A password is never typed or shown here.'])}`;
}
function plcDispatchersPage() {
  const list = plcPeople('dispatcher'), can = plcMay();
  const tools = (p) => `${can ? `<button type="button" class="link" data-edit="${esc(p.key)}" onclick='plcWhoForm("dispatcher",${plcJson(p.key)})'>Change</button>` : ''}${can && !p.user ? ` <button type="button" class="link" data-drop="${esc(p.key)}" onclick='plcWhoDrop("dispatcher",${plcJson(p.key)})'>Take off</button>` : ''}`;
  return `${plcBack('of-settings', 'Settings')}${head('Office · people', 'Dispatchers.', 'The people who plan the loads. The dispatcher on an order is picked from this list.')}
    <section class="card v2-bar">${can ? `<button type="button" class="primary" id="plc-add-dispatcher" onclick="plcWhoForm('dispatcher','')">Add a dispatcher</button>` : ''}${button('Export', "plcWhoExport('dispatcher')", 'secondary')}</section>
    <section class="card" id="plc-dispatchers"><h2>Every dispatcher</h2>
      ${plcTable('plc-dispatcher-table', PLC_WHO_HEADS.dispatcher, list.map((p) => [`<span data-dispatcher="${esc(p.key)}">${p.user && plcMayUsers() ? `<button type="button" class="v2-link" onclick="adOpen('${p.user.id}')">${esc(p.name)}</button>` : esc(p.name)}</span>${plcSample(p.sample)}`, plcMail(p.email), plcTel(p.phone), plcSignIn(p), tools(p)]), 'No dispatcher yet.')}
      <p class="v2-hint">“Can sign in” means the person is in Users and permissions with the Dispatcher job. “Name only” means they can be picked on an order but cannot sign in yet. Every person, email and phone number here is made up.</p></section>
    ${opsNotes([['The Dispatcher job', 'Turbo Assist’s logistics coordinator role (AD_ROLES.logistics_coordinator): plans, schedules and changes every load.']], ['Only here so far: one list of dispatchers with email and phone, and “Add a dispatcher” (plcWhoSave()).', 'The dispatcher pick list on the Office order page (SSO_DISPATCH in ss-order.js) is kept the same as this list by plcSync().'])}`;
}
/* Add a driver or a dispatcher, or change one. With "can sign in" ticked the person is added to Users and
   permissions with that job, the way adAdd() does it. hooks AD.users, LG.rigs. */
function plcWhoForm(kind, key) {
  const K = PLC_KIND[kind], p = key ? plcPeople(kind).find((x) => x.key === key) : null, rigs = LG.rigs.filter((r) => lgCarrier(r.carrierId)?.kind === 'in_house');
  if (key && !p) return;
  modal(p ? `Change ${esc(p.name)}` : `Add a ${K.one}`, `<div class="fields">
      <label>Name<input id="plc-w-name" maxlength="60" value="${esc(p?.name || '')}" ${p ? 'disabled' : 'placeholder="First and last name"'}></label>
      <label>Email<input id="plc-w-email" type="email" maxlength="80" value="${esc(p?.email || '')}" placeholder="name@example.com"></label>
      <label>Phone<input id="plc-w-phone" maxlength="20" value="${esc(p?.phone || '')}" placeholder="(843) 555-0100"></label>
      ${kind === 'driver' ? `<label>Usual trailer<select id="plc-w-rig"><option value="">No trailer yet</option>${rigs.map((r) => `<option value="${r.id}" ${p?.rigs.some((x) => x.id === r.id) ? 'selected' : ''}>${esc(r.name)}${r.driver && plcKey(r.driver) !== p?.key ? ' · now ' + esc(r.driver) : ''}</option>`).join('')}</select></label>` : ''}</div>
    ${!p && plcMayInvite() ? `<label class="checkrow"><input id="plc-w-invite" type="checkbox" checked> <span>They can sign in. Send them an invitation.</span></label>` : ''}
    <p class="source">${p ? 'The name stays as it is, because loads and orders carry it. ' : ''}This page is public: use made-up people here.</p>
    <div class="actions">${button(p ? 'Save' : `Add the ${K.one}`, `plcWhoSave('${kind}',${plcJson(key || '')})`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function plcWhoSave(kind, key) {
  const K = PLC_KIND[kind], old = key ? plcPeople(kind).find((x) => x.key === key) : null, name = old ? old.name : plcVal('plc-w-name'), email = plcVal('plc-w-email'), phone = plcVal('plc-w-phone'), k = plcKey(name);
  if (!name) return toast('Type the person’s name.');
  if (!old && plcPeople(kind).some((x) => x.key === k)) return toast(`${name} is already on the list.`);
  const invite = !old && !!document.getElementById('plc-w-invite')?.checked;
  let user = old?.acct || null;
  if (invite) {
    user = AD.users.find((u) => plcKey(u.name) === k && ['active', 'invited'].includes(u.status)) || null;
    if (user) { if (!user.roles.includes(K.role)) user.roles.push(K.role); }
    else { user = { id: 'u' + ++AD.seq, name, email, title: K.one[0].toUpperCase() + K.one.slice(1), kind: 'user', roles: [K.role], lots: 'all', access: {}, status: 'invited', by: AD.me }; AD.users.push(user); }
  } else if (!old) PLC.more[kind].push({ name });
  if (user && email) user.email = email;
  PLC.contact[k] = { ...(PLC.contact[k] || {}), phone, ...(user ? {} : { email }) };
  if (kind === 'driver') {
    const rigId = plcVal('plc-w-rig');
    for (const r of LG.rigs) if (plcKey(r.driver) === k && r.id !== rigId) r.driver = '';
    /* The driver who had that trailer stays on the list, with no trailer. */
    const was = rigId ? lgRig(rigId).driver : '';
    if (rigId) lgRig(rigId).driver = name;
    if (was && plcKey(was) !== k && !plcPeople('driver').some((x) => x.key === plcKey(was))) PLC.more.driver.push({ name: was });
    if (!rigId && !user && !PLC.more.driver.some((x) => plcKey(x.name) === k)) PLC.more.driver.push({ name });
  }
  plcSync();
  closeModal();
  render();
  toast(old ? 'Saved.' : invite ? `${name} is invited.` : `${name} added.`);
}
/* Take a name off a list. Someone who can sign in is removed in Users and permissions instead. */
function plcWhoDrop(kind, key) {
  const p = plcPeople(kind).find((x) => x.key === key);
  if (!p || p.user) return;
  if (kind === 'dispatcher' && plcPeople('dispatcher').length <= 1) return toast('Keep at least one dispatcher on the list.');
  PLC.more[kind] = PLC.more[kind].filter((x) => plcKey(x.name) !== key);
  if (kind === 'driver') for (const r of p.rigs) r.driver = '';
  plcSync();
  if (kind === 'driver') go('of-drivers'); else render();
  toast(`${p.name} is off the list.${kind === 'driver' && p.rigs.length ? ' Their trailer has no usual driver now.' : ''}`);
}

/* ---------- Wiring ---------- */
Object.assign(OPS_SCREENS, { 'of-places': plcPlacesPage, 'of-lot': plcLotPage, 'of-plant': plcPlantPage, 'of-drivers': plcDriversPage, 'of-driver': plcDriverPage, 'of-dispatchers': plcDispatchersPage });
{
  const baseDetail = opsDetail;
  opsDetail = function (page) {
    return page === 'of-places' ? ['of-settings', 'Settings', 'Lots and plants']
      : page === 'of-lot' ? ['of-places', 'Lots and plants', lotById(PLC.lot)?.town || 'Lot']
      : page === 'of-plant' ? ['of-places', 'Lots and plants', PLANTS.find((p) => p.id === PLC.plant)?.name || 'Plant']
      : page === 'of-drivers' ? ['of-settings', 'Settings', 'Drivers']
      : page === 'of-driver' ? ['of-drivers', 'Drivers', plcPeople('driver').find((p) => p.key === PLC.who)?.name || 'Driver']
      : page === 'of-dispatchers' ? ['of-settings', 'Settings', 'Dispatchers'] : baseDetail(page);
  };
  /* Logistics > Locations: a lot that is turned off says so on its card. hooks lgPlaceCard(). */
  const baseCard = lgPlaceCard;
  lgPlaceCard = function () {
    const html = baseCard.apply(this, arguments), [type, id] = String(LG.place || '').split(':'), l = type === 'lot' ? lotById(id) : null;
    return l && l.off ? html.replace('</h2>', '</h2><span class="pill red plc-off">Turned off</span>') : html;
  };
  /* Logistics > Locations and Trailers: a way from there to the lists. hooks OPS_SCREENS['lg-places'] (lgPlaces()) and OPS_SCREENS['lg-fleet'] (lgFleet()). */
  const office = () => typeof adCan !== 'function' || adCan('office', 'read');
  const panel = (id, title, text, btns) => `<section class="panel plc-link" id="${id}"><div class="panelhead"><h2>${title}</h2></div><p>${text}</p><div class="actions">${btns}</div></section>`;
  const basePlaces = OPS_SCREENS['lg-places'];
  OPS_SCREENS['lg-places'] = function () {
    const html = basePlaces.apply(this, arguments);
    if (!office()) return html;
    return toBeforeLast(html, '<details class="ops-notes"', panel('plc-lg-lots', 'Add or change a lot', 'The list of lots is kept in the Office, under Settings.', `${plcMay() ? `<button type="button" class="secondary small" onclick="openPlaces();plcLotForm('')">Add a lot</button>` : ''}<button type="button" class="secondary small" onclick="openPlaces()">Lots and plants</button>`));
  };
  const baseFleet = OPS_SCREENS['lg-fleet'];
  OPS_SCREENS['lg-fleet'] = function () {
    const html = baseFleet.apply(this, arguments);
    if (!office()) return html;
    return toBeforeLast(html, '<details class="ops-notes"', panel('plc-lg-people', 'Drivers and dispatchers', 'Phone numbers and emails for everyone who drives or plans the loads are kept in the Office, under Settings.', `<button type="button" class="secondary small" onclick="go('of-drivers')">Drivers</button><button type="button" class="secondary small" onclick="go('of-dispatchers')">Dispatchers</button>`));
  };
  /* Office > Settings: a card that leads to the three lists. hooks render() (after ss-people.js adds its card). */
  const baseRender = render;
  render = function () {
    plcSync();
    const out = baseRender.apply(this, arguments);
    if (document.querySelector('#app .ad-locked')) return out;
    if (S.page === 'of-settings' && !document.getElementById('plc-set-link')) {
      const row = (page, name, text) => `<button type="button" class="sx-morerow" data-set="${page}" onclick="go('${page}')"><span><strong>${name}</strong><small>${text}</small></span>${icon('arrow', 18)}</button>`;
      const html = `<section class="card v2-order" id="plc-set-link"><h2>Lots, plants, drivers and dispatchers</h2><div class="sx-morelist">${row('of-places', 'Lots and plants', 'Add a lot, change its details or turn it off. Each plant’s people and crew.')}${row('of-drivers', 'Drivers', 'Everyone who drives, with a phone number and an email.')}${row('of-dispatchers', 'Dispatchers', 'The people who plan the loads. An order’s dispatcher is picked from this list.')}</div></section>`;
      const after = document.getElementById('ppl-set-link'), notes = document.querySelector('#app .ops-notes');
      after ? after.insertAdjacentHTML('afterend', html) : notes ? notes.insertAdjacentHTML('beforebegin', html) : document.getElementById('app')?.insertAdjacentHTML('beforeend', html);
    }
    return out;
  };
}
if (typeof taNotesFor === 'function') {
  taNotesFor('lg-places', [], ['“Add or change a lot” (ss-places.js) opens the Office list of lots and plants.']);
  taNotesFor('lg-fleet', [], ['“Drivers and dispatchers” (ss-places.js) opens the two Office lists.']);
}
plcSync();
render();
