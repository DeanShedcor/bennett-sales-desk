/* Leads and customers (things ShedSuite's Contacts list has that this app did not). Loaded last; it wraps what is there.
   1. Every lead on one list (SS-039): the day it was made, ZIP, name, email, phone, lead or customer, how they
      found us, lot, salesperson, address and where it stands. Office → Settings → Leads (page of-leads, all lots),
      and Sales desk → Home → "See every lead at this lot" (page leads, this lot only).
      The three leads the Sales desk already shows come from leadData (core.js, turbo-sales.js). Every other lead
      is made up here, and the counts follow the Salespeople list: pplReps() in ss-people.js says how many leads
      each person has this month, last month and in all.
   2. An Edit button on the customer page itself (SS-041): wraps OPS_SCREENS['of-cust'] (pplCustPage()).
      Phone, email and billing address are written to every one of the person's orders the same way the order
      page's "Edit customer" does it (ssoCustSave() in ss-order.js: invoice.shipTo, customerInfo, ssoRec().bill).
   3. Salesperson, how they found us, and a status you can change, on the customer page and on a lead (SS-042).
   The one search in the top bar (awFind()) also finds leads.
   Turbo Assist keeps leads in its own Leads screens (owner, source, interest and follow-ups); its new Sales desk
   leaves the full leads list out for now. Every item here is a feature the product still has to accept.
   Every person, phone number, email and address is made up. Nothing here is kept when the page is reloaded. */
const SSL = {
  f: { state: '', lot: '', who: '', src: '', st: '' }, desk: { st: '' }, from: 'of-settings',
  /* What was typed for a person, by name: status, salesperson, how they found us, phone, email, address, billing address. */
  who: {},
  /* A lead that was given a new name, by lead number. */
  names: {},
  base: null, sig: '',
};
/* "Add a lead": a lead typed here is kept in SSL.added. ss-people.js works out each salesperson's lead counts
   in pplReps(); it is wrapped so the Salespeople list, a salesperson's page and "leads this month" on the
   dashboard count a typed lead too. The made-up leads are built from sslRepsBase(), the count before that. */
SSL.added = [];
const sslRepsBase = pplReps;
pplReps = function () {
  const list = sslRepsBase.apply(this, arguments);
  if (!SSL.added.length) return list;
  const n = {};
  for (const l of SSL.added) { const w = SSL.who[sslKey(SSL.names[l.id] ?? l.name)] || {}, owner = w.owner !== undefined ? w.owner : l.owner; if (owner) n[owner] = (n[owner] || 0) + 1; }
  return list.map((p) => (n[p.name] ? { ...p, leadsNow: p.leadsNow + n[p.name], leadsAll: p.leadsAll + n[p.name] } : p));
};
const SSL_STATUS = { new: 'New', talked: 'Talked to', quoted: 'Quote sent', bought: 'Bought', lost: 'Not buying' };
const SSL_PILL = { new: 'blue', talked: 'amber', quoted: 'amber', bought: 'good', lost: 'ghost' };
const SSL_SRC = { ...(typeof TA_LEAD === 'object' ? TA_LEAD.source : {}), idearoom: 'IdeaRoom design' };
const SSL_HEADS = ['Day made', 'Name', 'Lead or customer', 'ZIP', 'Email', 'Phone', 'How they found us', 'Lot', 'Salesperson', 'Salesperson’s email', 'Address', 'Has a salesperson', 'Where it stands'];
const SSL_FIRST = ['Addie', 'Beau', 'Callie', 'Dale', 'Edie', 'Finn', 'Greta', 'Hank', 'Ivy', 'Jonah', 'Kira', 'Lane', 'Mabel', 'Nico', 'Opal', 'Perry', 'Rhea', 'Silas', 'Tessa', 'Uma', 'Vance', 'Willa', 'Zeke'];
const SSL_LAST = ['Abbott', 'Barlow', 'Calloway', 'Dunmore', 'Eastman', 'Fairley', 'Gentry', 'Holloway', 'Ingram', 'Jessup', 'Kimball', 'Lockhart', 'Mercer', 'Norwood', 'Oakes', 'Prescott', 'Rainey', 'Sutter', 'Tolliver', 'Underhill', 'Vickers', 'Wexler', 'Yates', 'Zeller'];
const SSL_ROAD = ['Sample Pine Rd', 'Sample Oak Ln', 'Sample Creek Rd', 'Sample Mill Rd', 'Sample Church St', 'Sample Farm Rd', 'Sample Lake Dr'];
const SSL_WANT = ['10x16 workshop', '12x24 lofted barn', '8x12 garden shed', 'A greenhouse', '12x20 garage', 'A building off the lot', 'Storage for a move', 'A studio with windows'];
const SSL_AREA = { SC: '843', GA: '912', NC: '336' };
const sslKey = (name) => String(name || '').trim().toLowerCase();
const sslLot = (id) => (typeof lotById === 'function' && lotById(id)) || null;
const sslLotName = (id) => sslLot(id)?.town || id || '';
const sslDay = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }) : '');
const sslArg = (v) => esc(JSON.stringify(v));
const sslMonth = (back = 0) => { const d = new Date(); d.setDate(1); d.setHours(12, 0, 0, 0); d.setMonth(d.getMonth() - back); return d; };
const sslIn = (d, back = 0) => { const m = sslMonth(back); return !!d && d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth(); };
/* Who may change a lead or a customer: someone who can change things on the side they are looking at. */
const sslSide = () => (S.page === 'leads' ? 'sales' : 'office');
const sslCan = (side = sslSide()) => typeof adAccess !== 'function' || adAccess(adMe(), side) === 'edit';
/* Handing a lead to another salesperson is for the office or a sales manager (Turbo Assist: the Sales manager's owner transfer). */
const sslCanAssign = () => typeof adAccess !== 'function' || adAccess(adMe(), 'office') === 'edit' || (adAccess(adMe(), 'sales') === 'edit' && (adMe().roles || []).includes('sales_manager'));
const sslWho = () => (typeof adMe === 'function' ? adMe().name : 'The office');
/* "Moncks Corner, SC 29461" → its parts (ssoCity() in ss-order.js does the same on the order page). */
function sslCity(text) {
  const m = String(text || '').trim().match(/^(.+?),\s*([A-Za-z]{2})\.?\s*(\d{5}(?:-\d{4})?)?$/);
  return m ? { city: m[1].trim(), state: m[2].toUpperCase(), zip: m[3] || '' } : null;
}
const sslCityLine = (c) => [c.city, [c.state, c.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');

/* ---------- The leads ---------- */
/* Built once, and again only when the list of salespeople changes. The counts match the Salespeople list. */
function sslBuild() {
  const reps = sslRepsBase(), custs = pplCustomersBase(), desk = pplDeskRep();
  const taken = new Set([...custs.map((c) => c.key), ...reps.map((p) => sslKey(p.name)), ...AD.users.map((u) => sslKey(u.name)), ...leadData.map((l) => sslKey(l.name))]);
  const used = new Set(), ids = new Set(), out = [], today = new Date();
  const name = (seed) => {
    for (let k = 0; k < 600; k++) {
      const n = `${SSL_FIRST[(seed + k * 7) % SSL_FIRST.length]} ${SSL_LAST[(seed * 3 + k * 11) % SSL_LAST.length]}`, key = sslKey(n);
      if (!taken.has(key) && !used.has(key)) { used.add(key); return n; }
    }
    return 'Sample Person ' + seed;
  };
  const id = (h, n) => { let x = `L${100 + (h % 900)}-${n}`; while (ids.has(x)) x += 'b'; ids.add(x); return x; };
  const place = (lotId, h) => {
    const lot = sslLot(lotId) || LOTS[0];
    return { lotId: lot.id, zip: lot.zip, street: `${100 + (h % 880)} ${SSL_ROAD[h % SSL_ROAD.length]}`, city: `${lot.town}, ${lot.state} ${lot.zip}`, area: SSL_AREA[lot.state] || '843' };
  };
  const made = (bucket, h, n) => {
    if (bucket === 'now') return new Date(today.getFullYear(), today.getMonth(), 1 + ((h + n * 5) % today.getDate()), 9 + (h % 8), (h * 7) % 60);
    const m = sslMonth(bucket === 'last' ? 1 : bucket === 'none' ? 2 : 2 + ((h + n) % 4));
    return new Date(m.getFullYear(), m.getMonth(), 1 + ((h * 3 + n * 7) % 28), 9 + (h % 8), (h * 7) % 60);
  };
  const srcKeys = Object.keys(SSL_SRC);
  const fill = (h, n, bucket, lotId, owner) => {
    const seed = h + n * 37, p = place(lotId, seed), nm = name(seed), [first, last] = nm.split(' ');
    return { id: id(h, n), i: null, name: nm, made: made(bucket, h, n), lotId: p.lotId, owner, src: srcKeys[seed % srcKeys.length], interest: ['hot', 'warm', 'cold'][seed % 3], want: SSL_WANT[seed % SSL_WANT.length],
      phone: `(${p.area}) 555-01${String(10 + (seed % 90))}`, email: `${first}.${last}@example.com`.toLowerCase(), street: p.street, city: p.city,
      status: bucket === 'now' ? ['new', 'new', 'talked', 'quoted'][seed % 4] : bucket === 'last' ? ['talked', 'quoted', 'lost'][seed % 3] : bucket === 'none' ? 'new' : ['lost', 'quoted', 'lost', 'talked'][seed % 4] };
  };
  for (const p of reps) {
    const h = rptHash(p.name), lotsOf = p.lots.length ? p.lots : [p.name === desk ? DESK_LOT : LOTS[h % LOTS.length].id];
    let n = 0;
    /* People this salesperson sold to: some of the older leads are these same people, now customers. */
    const sold = [...new Map(p.orders.filter((r) => r.stage !== 'cancelled' && r.customer && r.ordered).map((r) => [sslKey(r.customer), r])).values()];
    let soldLeft = 2;
    if (p.name === desk) {
      leadData.forEach((l, i) => {
        const first = sslMonth(0), t = new Date(Math.max(first.getTime() - 3 * 36e5, Date.now() - (l.touched || 0) * 864e5 - 2 * 36e5)), pl = place(DESK_LOT, h + i);
        out.push({ id: id(h, ++n), i, name: l.name, made: t < new Date(first.getFullYear(), first.getMonth(), 1) ? new Date(first.getFullYear(), first.getMonth(), 1, 9) : t, lotId: DESK_LOT, owner: p.name, src: l.sourceKey || 'other', interest: l.interest || 'warm', want: l.need || '',
          phone: l.phone || '', email: typeof leadEmail === 'function' ? leadEmail(l) : '', street: '', city: pl.city, status: l.touched ? 'talked' : 'new' });
      });
    } else for (let k = 0; k < p.leadsNow; k++) out.push(fill(h, ++n, 'now', lotsOf[n % lotsOf.length], p.name));
    const older = p.leadsAll - p.leadsNow - p.leadsLast;
    for (let k = 0; k < p.leadsLast + older; k++) {
      const bucket = k < p.leadsLast ? 'last' : 'old', l = fill(h, ++n, bucket, lotsOf[n % lotsOf.length], p.name);
      const r = soldLeft > 0 && sold.find((x) => x.ordered > l.made && !used.has('c:' + sslKey(x.customer)));
      if (r) {
        const c = custs.find((x) => x.key === sslKey(r.customer)), pl = place(r.lotId, h + n);
        used.add('c:' + sslKey(r.customer)); used.delete(sslKey(l.name)); soldLeft--;
        Object.assign(l, { name: r.customer, lotId: pl.lotId, city: pl.city, street: pl.street, phone: c?.phone || l.phone, email: c?.email || `${r.customer.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`, status: 'bought', interest: 'hot' });
      }
      out.push(l);
    }
  }
  /* Three leads nobody has picked up yet. */
  [['conway', 'shedsforsale_com'], ['lexington', 'idearoom'], ['statesboro', 'google']].forEach(([lot, src], k) => out.push({ ...fill(7001 + k * 13, k + 1, 'none', sslLot(lot) ? lot : LOTS[k].id, ''), src }));
  return out;
}
/* ss-people.js's own list of customers, before this file adds typed-in phone and email to it. */
let pplCustomersBase = pplCustomers;
function sslBase() {
  const sig = sslRepsBase().map((p) => p.name).join('|');
  if (!SSL.base || SSL.sig !== sig) { SSL.base = sslBuild(); SSL.sig = sig; }
  return SSL.base;
}
/* Every lead, with what was typed since. A person limited to some lots sees only those lots. */
function sslLeads() {
  const custs = new Map(pplCustomers().map((c) => [c.key, c])), reps = new Map(pplReps().map((p) => [p.name, p]));
  const limited = typeof adLimited === 'function' && adLimited();
  return [...SSL.added, ...sslBase()].map((b) => {
    const name = SSL.names[b.id] ?? b.name, key = sslKey(name), w = SSL.who[key] || {}, c = custs.get(key);
    const city = w.city ?? b.city, owner = w.owner !== undefined ? w.owner : b.owner;
    return { ...b, name, key, cust: c || null, kind: c ? 'Customer' : 'Lead', phone: c ? c.phone || w.phone || b.phone : w.phone ?? b.phone, email: c ? c.email || w.email || b.email : w.email ?? b.email,
      street: w.street ?? b.street, city, zip: sslCity(city)?.zip || '', src: w.src ?? b.src, interest: w.interest ?? b.interest, owner, ownerEmail: reps.get(owner)?.email || '', status: w.status ?? b.status };
  }).filter((l) => !limited || adLotOk(l.lotId)).sort((a, b) => b.made - a.made);
}
const sslFind = (id) => sslLeads().find((l) => l.id === id);
const sslRepNames = () => pplReps().map((p) => p.name).sort((a, b) => a.localeCompare(b));
function sslSet(key, fields) { SSL.who[key] = { ...(SSL.who[key] || {}), ...fields }; }

/* ---------- 1. The leads list ---------- */
function sslShown(side) {
  const f = SSL.f, all = sslLeads();
  if (side === 'sales') return all.filter((l) => l.lotId === DESK_LOT && (!SSL.desk.st || l.status === SSL.desk.st));
  return all.filter((l) => (!f.state || (f.state === 'none') === !l.owner) && (!f.lot || l.lotId === f.lot) && (!f.who || l.owner === f.who) && (!f.src || l.src === f.src) && (!f.st || l.status === f.st));
}
const sslStatusPill = (st) => `<span class="pill ${SSL_PILL[st]}">${SSL_STATUS[st]}</span>`;
function sslRow(l) {
  const addr = [l.street, l.city].filter(Boolean).join(', ');
  return [sslDay(l.made), `<button type="button" class="v2-link" data-lead="${l.id}" onclick="sslOpen('${l.id}')">${esc(l.name)}</button>`, l.kind, esc(l.zip) || '-', esc(l.email) || '-', esc(l.phone) || '-', esc(SSL_SRC[l.src] || 'Not recorded'),
    esc(sslLotName(l.lotId)), l.owner ? esc(l.owner) : '<span class="pill amber">Nobody yet</span>', esc(l.ownerEmail) || '-', esc(addr) || '-', l.owner ? 'Yes' : 'Nobody yet', sslStatusPill(l.status)];
}
const sslPlain = (l) => [sslDay(l.made), l.name, l.kind, l.zip, l.email, l.phone, SSL_SRC[l.src] || 'Not recorded', sslLotName(l.lotId), l.owner || 'Nobody yet', l.ownerEmail, [l.street, l.city].filter(Boolean).join(', '), l.owner ? 'Yes' : 'Nobody yet', SSL_STATUS[l.status]];
function sslExport(side) { v2Export(side === 'sales' ? 'leads-this-lot' : 'leads', SSL_HEADS, sslShown(side).map(sslPlain)); }
function openLeads(from, who) {
  SSL.from = from || 'of-settings';
  if (who !== undefined) Object.assign(SSL.f, { state: '', lot: '', who: who || '', src: '', st: '' });
  go('of-leads');
}
function sslOfficePage() {
  const all = sslLeads(), list = sslShown('office'), f = SSL.f;
  const back = SSL.from === 'of-reps' ? pplBack('of-reps', 'Salespeople') : SSL.from === 'of-rep' ? pplBack('of-rep', PPL.rep || 'Salesperson') : pplBack('of-settings', 'Settings');
  const chip = (k, name, n) => `<button type="button" class="chipbtn${f.state === k ? ' on' : ''}" data-state="${k}" onclick="SSL.f.state='${k}';render()">${name} <span class="ops-n">${n}</span></button>`;
  const pick = (key, name, any, opts) => `<label class="field">${name}<select id="ssl-f-${key}" onchange="SSL.f.${key}=this.value;render()"><option value="">${any}</option>${opts.map(([v, n]) => `<option value="${esc(v)}" ${f[key] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const uniq = (k, nameOf) => [...new Set(all.map((l) => l[k]).filter(Boolean))].map((v) => [v, nameOf(v)]).sort((a, b) => a[1].localeCompare(b[1]));
  return `${back}${head('Office · people', 'Leads.', 'Everyone who asked about a building, who has them, and where each one stands.')}
    <div class="ssm-strip flat" id="ssl-strip">${pplCell('Leads', all.length, 'on this list', 'total')}${pplCell('Made this month', all.filter((l) => sslIn(l.made)).length, pplMonthName(0))}${pplCell('Nobody yet', all.filter((l) => !l.owner).length, 'no salesperson')}${pplCell('Now customers', all.filter((l) => l.cust).length, 'they bought')}</div>
    <div class="chiprow ops-tabs" id="ssl-tabs">${chip('', 'All', all.length)}${chip('has', 'Has a salesperson', all.filter((l) => l.owner).length)}${chip('none', 'Nobody yet', all.filter((l) => !l.owner).length)}</div>
    <section class="card v2-bar v2-filters" id="ssl-filters">
      ${pick('lot', 'Lot', 'All lots', uniq('lotId', sslLotName))}${pick('who', 'Salesperson', 'Everyone', uniq('owner', (v) => v))}${pick('src', 'How they found us', 'All', uniq('src', (v) => SSL_SRC[v] || v))}${pick('st', 'Where it stands', 'All', Object.entries(SSL_STATUS))}
      ${button('Export', "sslExport('office')", 'secondary')}${sslCan('office') ? button('Add a lead', 'sslAddForm()') : ''}</section>
    <section class="card" id="ssl-leads"><h2>${list.length === all.length ? 'Every lead' : `${list.length} of ${all.length} leads`}</h2>
      ${pplTable('ssl-table', SSL_HEADS, list.map(sslRow), 'No lead fits these choices.')}
      <p class="v2-hint">Press a name to see the lead, change where it stands, or hand it to a salesperson. A lead turns into a customer when the same name has an order. Every person here is made up.</p></section>
    ${opsNotes([['Leads', 'Turbo Assist keeps each lead with its owner, where it came from, how hot it is and its follow-ups (Leads; lead owner, origin location and source on the lead record).'], ['Handing a lead over', 'A manager moves a lead to another salesperson (<code>LeadOwnerTransferPanel</code>). Here, “Salesperson” in Edit does the same.']],
      ['Only here so far: one list of every lead with ZIP, address and a status you set by hand (New, Talked to, Quote sent, Bought, Not buying).', 'The three leads on the Sales desk come from leadData. Every other lead is made up in ss-leads.js so the counts match the Salespeople list (pplReps()).'])}`;
}
/* The Sales desk's own list: this lot only. Drawn by render() below, because the Sales desk's screens are a fixed list in views.js. */
function sslDeskPage() {
  const mine = sslLeads().filter((l) => l.lotId === DESK_LOT), list = sslShown('sales');
  return `<button class="link backlink" onclick="go('home')">${icon('back', 18)} Home</button>${head('Sales desk · ' + esc(sslLotName(DESK_LOT)), 'Every lead at this lot.', 'Everyone who asked about a building here, and where each one stands.')}
    <div class="ssm-strip flat" id="ssl-strip">${pplCell('Leads', mine.length, 'at this lot', 'total')}${pplCell('Made this month', mine.filter((l) => sslIn(l.made)).length, pplMonthName(0))}${pplCell('New', mine.filter((l) => l.status === 'new').length, 'not talked to yet')}${pplCell('Now customers', mine.filter((l) => l.cust).length, 'they bought')}</div>
    <section class="card v2-bar v2-filters" id="ssl-filters"><label class="field">Where it stands<select id="ssl-d-st" onchange="SSL.desk.st=this.value;render()"><option value="">All</option>${Object.entries(SSL_STATUS).map(([v, n]) => `<option value="${v}" ${SSL.desk.st === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      ${button('Export', "sslExport('sales')", 'secondary')}${sslCan('sales') ? button('Add a lead', 'sslAddForm()') : ''}</section>
    <section class="card" id="ssl-leads"><h2>${list.length === mine.length ? 'Every lead' : `${list.length} of ${mine.length} leads`}</h2>
      ${pplTable('ssl-table', SSL_HEADS, list.map(sslRow), 'No lead fits this choice.')}
      <p class="v2-hint">Press a name to see the lead or change where it stands. Every person here is made up.</p></section>`;
}

/* ---------- Add a lead ---------- */
/* The Office picks any lot and any salesperson. The Sales desk adds to its own lot, for the salesperson its
   leads belong to (pplDeskRep()). Hooks: sslLeads() lists it, pplReps() counts it (see the top of this file). */
function sslAddForm() {
  if (!sslCan()) return;
  const desk = S.page === 'leads', limited = typeof adLimited === 'function' && adLimited();
  const lots = LOTS.filter((l) => !limited || adLotOk(l.id)).slice().sort((a, b) => a.town.localeCompare(b.town)), reps = sslRepNames(), mine = pplDeskRep();
  const f = (key, name, more = '') => `<label class="field">${name}<input id="ssl-a-${key}" ${more}></label>`;
  modal('Add a lead', `<p class="notice">This is a public preview. Type made-up details only.</p>
    ${f('name', 'Name', 'maxlength="80"')}${f('phone', 'Phone', 'inputmode="tel" maxlength="30"')}${f('email', 'Email', 'type="email" maxlength="120"')}
    ${f('want', 'What they are looking for', 'maxlength="120" placeholder="Example: 10x16 workshop"')}
    ${desk ? `<p class="source" id="ssl-a-desk">This lead is for the ${esc(sslLotName(DESK_LOT))} lot${mine ? ', and belongs to ' + esc(mine) : ''}.</p>`
      : `<label class="field">Lot<select id="ssl-a-lot">${lots.map((l) => `<option value="${l.id}">${esc(l.town)}, ${l.state}</option>`).join('')}</select></label>
    <label class="field">Salesperson<select id="ssl-a-owner"><option value="">Nobody yet</option>${reps.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select></label>`}
    <label class="field">How they found us<select id="ssl-a-src"><option value="">Not recorded</option>${Object.entries(SSL_SRC).map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('')}</select></label>
    <div class="actions">${button('Cancel', 'closeModal()', 'secondary')}${button('Add the lead', 'sslAddSave()')}</div>`);
}
function sslAddSave() {
  if (!sslCan()) return;
  const v = (k) => (document.getElementById('ssl-a-' + k)?.value || '').trim(), desk = S.page === 'leads';
  const name = v('name'), email = v('email'), key = sslKey(name);
  if (!name) return toast('Type the person’s name.');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('That email does not look right.');
  if (sslLeads().some((l) => l.key === key)) return toast('A lead with that name is already on the list.');
  if (pplCustomers().some((c) => c.key === key)) return toast('That person is already a customer. Open them from Customers.');
  const lot = sslLot(desk ? DESK_LOT : v('lot')) || LOTS[0], owner = desk ? pplDeskRep() : v('owner');
  SSL.added.unshift({ id: 'N' + (SSL.added.length + 1), i: null, name, made: new Date(), lotId: lot.id, owner, src: v('src') || 'other', interest: 'warm', want: v('want'), phone: v('phone'), email, street: '', city: `${lot.town}, ${lot.state} ${lot.zip}`, status: 'new' });
  closeModal();
  render();
  toast(owner ? `${name} added. ${owner} has this lead.` : `${name} added. Nobody has this lead yet.`);
}

/* ---------- The lead box ---------- */
function sslOpen(id) {
  const l = sslFind(id);
  if (!l) return toast('That lead is not on the list.');
  const may = sslCan(), fact = (name, v) => `<div><small>${name}</small><b>${v || 'Not on file'}</b></div>`, addr = [l.street, l.city].filter(Boolean).join(', ');
  const office = S.page !== 'leads' && (typeof awCan !== 'function' || awCan('office'));
  modal(esc(l.name), `<div class="pillrow" id="ssl-box-pills">${sslStatusPill(l.status)}<span class="pill ${l.cust ? 'good' : 'blue'}">${l.kind}</span><span class="pill ${TA_LEAD.pill[l.interest] || 'ghost'}">${TA_LEAD.interest[l.interest] || 'Warm'}</span><span class="pill ghost">Sample</span></div>
    ${l.want ? `<p class="ssl-want">${esc(l.want)}</p>` : ''}
    <div class="sso-facts" id="ssl-box-facts">${fact('Day made', sslDay(l.made))}${fact('Phone', esc(l.phone))}${fact('Email', esc(l.email))}${fact('ZIP', esc(l.zip))}${fact('Address', esc(addr))}${fact('How they found us', esc(SSL_SRC[l.src] || ''))}${fact('Lot', esc(sslLotName(l.lotId)))}${fact('Salesperson', l.owner ? esc(l.owner) + (l.ownerEmail ? `<br><span class="ssl-sub">${esc(l.ownerEmail)}</span>` : '') : 'Nobody yet')}</div>
    <label class="field ssl-status">Where it stands<select id="ssl-box-st" ${may ? '' : 'disabled'} onchange="sslStatus('${l.id}',this.value)">${Object.entries(SSL_STATUS).map(([v, n]) => `<option value="${v}" ${l.status === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${l.cust && office ? `<p class="ssl-more"><button type="button" class="v2-link" id="ssl-box-cust" onclick='closeModal();openCust(${sslArg(l.key)})'>This person’s orders (${l.cust.orders.length})</button></p>` : ''}
    <p class="source">This page is public. Every lead here is made up.</p>
    <div class="actions">${may ? button('Edit', `sslForm('${l.id}')`, 'secondary') : ''}${l.i !== null && S.page === 'leads' ? button('Start a sale', `closeModal();S.saleLead=${l.i};go('start')`) : ''}${button('Close', 'closeModal()', 'secondary')}</div>`);
}
function sslStatus(id, st) {
  const l = sslFind(id);
  if (!l || !SSL_STATUS[st] || !sslCan()) return;
  sslSet(l.key, { status: st });
  render();
  sslOpen(id);
  toast(`${l.name} is now “${SSL_STATUS[st]}”.`);
}
/* The same boxes for a lead and for a customer. `c` is what to start from. */
function sslFields(c, withAddress) {
  const f = (key, name, v, more = '') => `<label class="field">${name}<input id="ssl-e-${key}" value="${esc(v || '')}" ${more}></label>`;
  const pick = (key, name, opts, v, off) => `<label class="field">${name}<select id="ssl-e-${key}" ${off ? 'disabled' : ''}>${opts.map(([k, n]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const reps = sslRepNames();
  if (c.owner && !reps.includes(c.owner)) reps.push(c.owner);
  return `<p class="notice">This is a public preview. Type made-up details only.</p>
    ${f('name', 'Name', c.name, 'maxlength="80"')}${f('phone', 'Phone', c.phone, 'inputmode="tel" maxlength="30"')}${f('email', 'Email', c.email, 'type="email" maxlength="120"')}
    <h3>${withAddress ? 'Address' : 'Billing address'}</h3>${f('street', withAddress ? 'Street' : 'Billing street', c.street, 'maxlength="120"')}${f('city', 'City, state and ZIP', c.city, 'placeholder="Statesboro, GA 30458" maxlength="80"')}
    <h3>Who has them</h3>${pick('owner', 'Salesperson', [['', 'Nobody yet'], ...reps.map((n) => [n, n])], c.owner || '', !sslCanAssign())}
    ${sslCanAssign() ? '' : '<p class="source" id="ssl-e-noassign">The office or a sales manager hands a lead to another salesperson.</p>'}
    ${pick('src', 'How they found us', [['', 'Not recorded'], ...Object.entries(SSL_SRC)], c.src || '')}`;
}
function sslRead() {
  const v = (k) => document.getElementById('ssl-e-' + k).value.trim(), name = v('name'), email = v('email'), city = v('city') ? sslCity(v('city')) : { city: '', state: '', zip: '' };
  if (!name) return toast('Type the person’s name.'), null;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('That email does not look right.'), null;
  if (!city) return toast('Type the city like this: Statesboro, GA 30458'), null;
  return { name, phone: v('phone'), email, street: v('street'), city: sslCityLine(city), owner: v('owner'), src: v('src') };
}
function sslForm(id) {
  const l = sslFind(id);
  if (!l || !sslCan()) return;
  modal('Edit lead', `${sslFields(l, true)}
    <label class="field">How hot<select id="ssl-e-interest">${Object.entries(TA_LEAD.interest).map(([k, n]) => `<option value="${k}" ${l.interest === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <div class="actions">${button('Cancel', `sslOpen('${id}')`, 'secondary')}${button('Save lead', `sslSave('${id}')`)}</div>`);
}
function sslSave(id) {
  const l = sslFind(id), v = sslRead();
  if (!l || !v || !sslCan()) return;
  const key = sslKey(v.name);
  if (key !== l.key && (sslLeads().some((x) => x.id !== id && x.key === key))) return toast('Another lead already has that name.');
  if (l.cust && key !== l.key) return toast('This person has orders. Change the name on the customer page.');
  if (key !== l.key) { SSL.names[id] = v.name; if (SSL.who[l.key]) { SSL.who[key] = SSL.who[l.key]; delete SSL.who[l.key]; } }
  const owner = sslCanAssign() ? v.owner : l.owner, moved = owner !== l.owner;
  sslSet(key, { phone: v.phone, email: v.email, street: v.street, city: v.city, owner, src: v.src, interest: document.getElementById('ssl-e-interest').value });
  /* A person with orders: the orders hold the phone and email, so write them there too. */
  if (l.cust) sslToOrders(key, { phone: v.phone, email: v.email });
  /* One of the Sales desk's own three leads: keep the Home list saying the same thing. */
  if (l.i !== null && leadData[l.i]) Object.assign(leadData[l.i], { name: v.name, firstName: v.name.split(/\s+/)[0], initial: v.name.split(/\s+/).map((x) => x[0] || '').join('').slice(0, 2).toUpperCase(), phone: v.phone, ...(v.src ? { sourceKey: v.src, source: SSL_SRC[v.src] } : {}), interest: document.getElementById('ssl-e-interest').value });
  render();
  sslOpen(id);
  toast(moved ? (owner ? `Saved. ${v.name} now belongs to ${owner}.` : `Saved. Nobody has ${v.name} yet.`) : 'Saved.');
}

/* ---------- 2 and 3. The customer page ---------- */
/* Write a phone, email or billing address to every order the person has, the way ssoCustSave() does for one order. */
function sslToOrders(key, { name, phone, email, bill }) {
  for (const s of S.sales) {
    if (sslKey(s.customer) !== key || !OF_STAGE[s.status]) continue;
    if (name) s.customer = name;
    if (s.invoice) Object.assign(s.invoice.shipTo, name ? { name } : {}, phone !== undefined ? { phone } : {}, email !== undefined ? { email } : {});
    else {
      const i = (s.customerInfo ||= {});
      if (name) { const [first, ...rest] = name.split(/\s+/); Object.assign(i, { firstName: first, lastName: rest.join(' ') }); }
      if (phone !== undefined) i.phone = phone;
      if (email !== undefined) i.email = email;
    }
    if (bill && typeof ssoRec === 'function') ssoRec(s.id).bill = { same: false, street: bill.street, city: bill.city };
    if (typeof ofLog === 'function') ofLog(s, `Customer details changed by ${sslWho()}`);
  }
}
/* Everything the customer page shows about the person that is not an order. */
function sslPerson(c) {
  const w = SSL.who[c.key] || {}, lead = sslLeads().find((l) => l.key === c.key) || null;
  const rows = typeof v2Rows === 'function' ? v2Rows().filter((r) => sslKey(r.customer) === c.key).sort((a, b) => (b.ordered || 0) - (a.ordered || 0)) : [];
  const sale = rows.length ? S.sales.find((s) => s.id === rows[0].id) : null, info = sale && typeof ssoCust === 'function' ? ssoCust(sale) : null;
  const bill = w.bill || (info ? (info.bill.same ? { street: info.street, city: info.city, same: true } : { street: info.bill.street || '', city: info.bill.city || '' }) : { street: '', city: '' });
  const who = rows.map((r) => r.who).find((x) => x && x !== 'Not recorded') || '';
  const fromLead = sale && Number.isInteger(sale.leadIndex) && leadData[sale.leadIndex]?.sourceKey;
  const lotsOf = [...new Set([...c.orders.map((o) => o.lot), ...(lead ? [sslLotName(lead.lotId)] : [])].filter(Boolean))];
  const since = [c.first, lead?.made].filter(Boolean).sort((a, b) => a - b)[0] || null;
  return { key: c.key, name: c.name, phone: c.phone, email: c.email, street: bill.street, city: bill.city, billSame: !!bill.same && !w.bill, lead, live: rows.length > 0,
    owner: w.owner !== undefined ? w.owner : lead ? lead.owner : who, src: w.src ?? (lead ? lead.src : fromLead || ''), status: w.status ?? (lead ? lead.status : 'bought'), lots: lotsOf, since };
}
function sslCustPanel(c) {
  const p = sslPerson(c), may = sslCan('office'), addr = [p.street, p.city].filter(Boolean).map(esc).join('<br>');
  const ownerEmail = p.owner ? pplReps().find((r) => r.name === p.owner)?.email || '' : '';
  return `<section class="panel" id="ppl-cust-who"><div class="panelhead"><h2>About this customer</h2>${may ? `<button type="button" class="secondary small" id="ssl-cust-edit" onclick='sslCustForm(${sslArg(c.key)})'>Edit</button>` : ''}</div>
    <div class="sso-facts" id="ssl-cust-facts">${pplFact('Phone', esc(p.phone) || 'Not on file')}${pplFact('Email', esc(p.email) || 'Not on file')}${pplFact('Billing address', addr ? addr + (p.billSame ? '<br><span class="ssl-sub">Same as the delivery address</span>' : '') : 'Not on file')}
      ${pplFact(p.lots.length > 1 ? 'Lots' : 'Lot', esc(p.lots.join(', ')) || 'Not on file')}${pplFact('Salesperson', p.owner ? esc(p.owner) + (ownerEmail ? `<br><span class="ssl-sub">${esc(ownerEmail)}</span>` : '') : 'Nobody yet')}${pplFact('How they found us', esc(SSL_SRC[p.src] || '') || 'Not recorded')}${pplFact('On file since', sslDay(p.since) || 'Not on file')}</div>
    <label class="field ssl-status">Where it stands<select id="ssl-cust-st" ${may ? '' : 'disabled'} onchange='sslCustStatus(${sslArg(c.key)},this.value)'>${Object.entries(SSL_STATUS).map(([v, n]) => `<option value="${v}" ${p.status === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <p class="source">A change here goes to every one of this person’s orders. Made-up customers only in this preview.</p></section>`;
}
function sslCustStatus(key, st) {
  if (!SSL_STATUS[st] || !sslCan('office')) return;
  sslSet(key, { status: st });
  render();
  toast(`Saved. This customer is now “${SSL_STATUS[st]}”.`);
}
function sslCustForm(key) {
  const c = pplCustomers().find((x) => x.key === key);
  if (!c || !sslCan('office')) return;
  modal('Edit customer', `${sslFields(sslPerson(c), false)}
    <div class="actions">${button('Cancel', 'closeModal()', 'secondary')}${button('Save customer', `sslCustSave(${sslArg(key)})`)}</div>`);
}
function sslCustSave(key) {
  const c = pplCustomers().find((x) => x.key === key), v = sslRead();
  if (!c || !v || !sslCan('office')) return;
  const was = sslPerson(c), newKey = sslKey(v.name);
  if (newKey !== key && (pplCustomers().some((x) => x.key === newKey) || sslLeads().some((l) => l.key === newKey && l.key !== key))) return toast('Another person already has that name.');
  const bill = v.street || v.city ? { street: v.street, city: v.city } : null, billChanged = !!bill && (v.street !== was.street || v.city !== was.city);
  sslToOrders(key, { name: newKey !== key || v.name !== c.name ? v.name : '', phone: v.phone, email: v.email, bill: billChanged ? bill : null });
  if (v.name !== c.name) {
    /* The made-up older orders carry the name too. */
    if (typeof SSM === 'object') SSM.sample.forEach((x) => { if (sslKey(x.customer) === key) x.customer = v.name; });
    if (typeof RPT_PAST === 'object') RPT_PAST.forEach((p) => { if (sslKey(p[4]) === key) p[4] = v.name; });
    PPL.past.forEach((x) => { if (sslKey(x.customer) === key) x.customer = v.name; });
    sslBase().forEach((b) => { if (sslKey(SSL.names[b.id] ?? b.name) === key) { SSL.names[b.id] = v.name; if (b.i !== null && leadData[b.i]) leadData[b.i].name = v.name; } });
    if (newKey !== key && SSL.who[key]) { SSL.who[newKey] = SSL.who[key]; delete SSL.who[key]; }
    PPL.cust = newKey;
  }
  sslSet(newKey, { phone: v.phone, email: v.email, owner: sslCanAssign() ? v.owner : was.owner, src: v.src, ...(billChanged ? { bill } : {}) });
  closeModal();
  render();
  toast('Saved. This person’s orders now show the same details.');
}

/* ---------- Wiring ---------- */
/* The customers list and page read phone and email typed here when the person has no order to hold them. */
pplCustomers = function () {
  return pplCustomersBase.apply(this, arguments).map((c) => { const w = SSL.who[c.key]; return w ? { ...c, phone: c.phone || w.phone || '', email: c.email || w.email || '' } : c; });
};
OPS_SCREENS['of-leads'] = sslOfficePage;
if (typeof AS_SALES === 'object') AS_SALES.add('leads');
if (typeof NAV_GROUP === 'object') NAV_GROUP.leads = 'home';
{
  const baseDetail = opsDetail;
  opsDetail = function (page) {
    if (page !== 'of-leads') return baseDetail(page);
    return SSL.from === 'of-reps' ? ['of-reps', 'Salespeople', 'Leads'] : SSL.from === 'of-rep' ? ['of-rep', PPL.rep || 'Salesperson', 'Leads'] : ['of-settings', 'Settings', 'Leads'];
  };
  /* The customer page: "About this customer" with Edit, salesperson, how they found us and a status. */
  const baseCust = OPS_SCREENS['of-cust'];
  OPS_SCREENS['of-cust'] = function () {
    const html = baseCust.apply(this, arguments), c = pplCustomers().find((x) => x.key === PPL.cust), at = html.indexOf('<section class="panel" id="ppl-cust-who">'), end = at < 0 ? -1 : html.indexOf('</section>', at);
    return c && end > 0 ? html.slice(0, at) + sslCustPanel(c) + html.slice(end + 10) : html;
  };
  /* Salespeople: a way to the leads from the list, and "this person's leads" on one person's page. */
  const baseReps = OPS_SCREENS['of-reps'];
  OPS_SCREENS['of-reps'] = function () {
    const html = baseReps.apply(this, arguments), at = html.indexOf('<section class="card" id="ppl-reps">');
    return at < 0 ? html : html.slice(0, at) + `<p class="ssl-more" id="ssl-reps-link"><button type="button" class="v2-link" onclick="openLeads('of-reps','')">See every lead (${sslLeads().length})</button></p>` + html.slice(at);
  };
  const baseRep = OPS_SCREENS['of-rep'];
  OPS_SCREENS['of-rep'] = function () {
    const html = baseRep.apply(this, arguments), at = html.indexOf('<section class="card" id="ppl-rep-orders">'), n = sslLeads().filter((l) => l.owner === PPL.rep).length;
    return at < 0 ? html : html.slice(0, at) + `<p class="ssl-more" id="ssl-rep-link"><button type="button" class="v2-link" onclick='openLeads("of-rep",${sslArg(PPL.rep || '')})'>This person’s leads (${n})</button></p>` + html.slice(at);
  };
  const baseRender = render;
  render = function () {
    const out = baseRender.apply(this, arguments), app = document.getElementById('app');
    if (!app || app.querySelector('.ad-locked')) return out;
    /* The Sales desk's own leads page. views.js draws nothing for a page it does not know, so it is drawn here. */
    if (S.page === 'leads') {
      document.body.dataset.side = 'sales';
      if (!app.querySelector('#ssl-leads')) app.innerHTML = sslDeskPage();
    }
    if (S.page === 'home' && !document.getElementById('ssl-home-link')) {
      const n = sslLeads().filter((l) => l.lotId === DESK_LOT).length;
      document.getElementById('leads-panel')?.insertAdjacentHTML('beforeend', `<p class="ssl-more"><button type="button" class="v2-link" id="ssl-home-link" onclick="go('leads')">See every lead at this lot (${n})</button></p>`);
    }
    if (S.page === 'of-settings' && !document.getElementById('ssl-set-link')) {
      const html = `<section class="card v2-order" id="ssl-set-link"><h2>Leads</h2><div class="sx-morelist"><button type="button" class="sx-morerow" data-set="of-leads" onclick="openLeads('of-settings','')"><span><strong>Leads</strong><small>Everyone who asked about a building, who has them, and where each one stands.</small></span>${icon('arrow', 18)}</button></div></section>`;
      const after = document.getElementById('ppl-set-link'), notes = app.querySelector('.ops-notes');
      after ? after.insertAdjacentHTML('afterend', html) : notes ? notes.insertAdjacentHTML('beforebegin', html) : app.insertAdjacentHTML('beforeend', html);
    }
    return out;
  };
}
/* The one search in the top bar also finds leads. */
if (typeof awFind === 'function') {
  const baseFind = awFind;
  let more = function (raw) {
    const q = raw.trim().toLowerCase();
    if (q.length < 2 || !(awCan('office') || awCan('sales'))) return [];
    const office = awCan('office') && asSide() !== 'sales';
    const rows = sslLeads().filter((l) => !l.cust && (office || l.lotId === DESK_LOT) && awHas(q, l.name, l.phone, l.email, l.zip)).map((l) => ({ main: l.name, sub: [SSL_STATUS[l.status], sslLotName(l.lotId), l.owner || 'Nobody yet'].join(' · '), where: office ? 'Office' : 'Sales desk', go: office ? `openLeads('of-settings','');sslOpen('${l.id}')` : `go('leads');sslOpen('${l.id}')` }));
    return rows.length ? [{ title: 'Leads', rows: rows.slice(0, 6), more: Math.max(0, rows.length - 6) }] : [];
  };
  if (typeof adScoped === 'function') more = adScoped(more);
  awFind = function (raw) { return [...baseFind.apply(this, arguments), ...more(raw)]; };
}
/* Opening the app straight on a leads address. app-shell.js reads the address before this file has added its
   pages, so it lands on the side's first screen; put the right page back before the first full draw is kept. */
try {
  const first = (performance.getEntriesByType('navigation')[0]?.name || '').split('#')[1] || '';
  if (typeof AS === 'object' && !AS.booted && /^(sales|office)\/leads\/?$/.test(first)) S.page = first.startsWith('sales') ? 'leads' : 'of-leads';
} catch (e) {}
if (typeof taNotesFor === 'function') taNotesFor('of-cust', [], ['“About this customer” (ss-leads.js wraps pplCustPage()): Edit, salesperson, how they found us and a status. A change is written to every order the person has, the way “Edit customer” on the order page does it.']);
render();
