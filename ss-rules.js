/* Rules and settings (things ShedSuite has that this app did not). Loaded last; it wraps what is there.
   Office, Settings, "Sale and lot rules" holds:
   1. Customer must sign at delivery. The driver may sign for them only by typing why: wraps sfReceipt() (the delivery
      receipt), lgDropForm() and lgDropSave() and finishes the stop with lgDropDone().
   2. "Always add these" list, put on every new sale: wraps begin() and breakdown().
   3. Show or hide the rush order tick on the sale (the tick is drawn by idearoom-extras.js in stepBody()).
   4. Rules for each lot: wholesale lot (no tax, nothing down), default rent-to-own company, which models the lot may
      sell: wraps ofTotals(), ofRtoSend(), the Office order screen, openBilling(), change() and v2Rows().
   5. On each option in Office prices: "leave off the rent-to-own contract" and "no sales tax": wraps adPriceInput();
      the totals (ofTotals(), ofMoneyPanel()) and the sales tax report (v2Rows(), v2Tax()) follow them.
   Every item here is a feature the product still has to accept. Turbo Assist has no record of these settings. */
const SSR = { set: { sign: true, rush: true, always: [] }, lots: {}, opt: {}, styles: null };
const ssrLot = (id) => SSR.lots[id] || {};
const ssrCents = (n) => Math.round(n * 100) / 100;
const ssrNorm = (t) => String(t).toLowerCase().replace(/\b(package|electrical)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
/* The rule for one price line: the option with the same name, or the option whose name the line starts with. */
function ssrRuleFor(name) {
  if (SSR.opt[name]) return SSR.opt[name];
  const n = ssrNorm(name);
  const hit = Object.keys(SSR.opt).find((k) => { const o = ssrNorm(k); return o.length > 3 && (n === o || n.startsWith(o + ' ')); });
  return hit ? SSR.opt[hit] : null;
}
/* Dollars on one order that are not taxed, and dollars left off the rent-to-own contract. */
function ssrParts(s) {
  const out = { noTax: 0, offRto: 0, wholesale: !!ssrLot(saleLot(s).id).wholesale };
  if (s.path === 'lot' || !s.c) return out;
  let rows = [];
  try { rows = breakdown(s.c).slice(1); } catch (e) { return out; }
  for (const r of rows) {
    const rule = r.always ? r : ssrRuleFor(r.name);
    if (!rule || !(r.amount > 0)) continue;
    if (rule.noTax) out.noTax += r.amount;
    if (rule.noRto) out.offRto += r.amount;
  }
  out.noTax = ssrCents(Math.min(out.noTax, s.total));
  out.offRto = ssrCents(Math.min(out.offRto, s.total));
  return out;
}
function ssrStyles() {
  if (SSR.styles) return SSR.styles;
  const keep = [S.c, S.step, S.path];
  try {
    S.c = clone(defaults); S.c.catalogOptions = true; S.step = 0; S.path = 'custom';
    SSR.styles = [...new Set([...String(stepBody()[1]).matchAll(/change\('style','([^']+)'\)/g)].map((m) => m[1]))];
  } catch (e) { SSR.styles = []; }
  [S.c, S.step, S.path] = keep;
  return SSR.styles;
}
const ssrStyleOk = (style, lotId = DESK_LOT) => { const a = ssrLot(lotId).styles; return !a || a.includes(style); };
/* While fn runs, the lot's default rent-to-own company is first in line. */
function ssrWithCo(lotId, fn) {
  const def = ssrLot(lotId).rtoCo, list = OF.set.rtoCos;
  if (!def || !list.includes(def) || list[0] === def) return fn();
  OF.set.rtoCos = [def, ...list.filter((c) => c !== def)];
  try { return fn(); } finally { OF.set.rtoCos = list; }
}

/* ---------- The settings page ---------- */
function ssrSet(key, on) {
  SSR.set[key] = !!on;
  if (key === 'rush') { document.body.classList.toggle('ssr-norush', !on); if (!on && S.c) delete S.c.rush; }
  render();
  toast('Saved.');
}
function ssrAlwaysAdd() {
  const name = document.getElementById('ssr-a-name').value.trim(), amount = ssrCents(Number(document.getElementById('ssr-a-amt').value));
  if (!name) return toast('Type a name for the item.');
  if (!(amount >= 0) || document.getElementById('ssr-a-amt').value === '') return toast('Type a price. Use 0 if it is free.');
  if (SSR.set.always.some((x) => x.name.toLowerCase() === name.toLowerCase())) return toast('That item is already on the list.');
  SSR.set.always.push({ name, amount, noTax: false, noRto: false });
  render();
  toast(`${name} will be added to every new sale.`);
}
function ssrLotSet(id, key, value) {
  const l = (SSR.lots[id] ||= {});
  if (value === '' || value === false || value == null) delete l[key]; else l[key] = value;
  render();
}
function ssrLotStyles(id) {
  const all = ssrStyles(), a = ssrLot(id).styles;
  modal(`Models ${esc(lotTown(lotById(id)))} may sell`, `<p>Take the tick off a model to stop this lot from selling it.</p>
    <div class="ssr-ticks">${all.map((s) => `<label class="v2-switch"><input type="checkbox" value="${esc(s)}" ${!a || a.includes(s) ? 'checked' : ''}> ${esc(s === 'Lofted' ? 'Lofted Barn' : s)}</label>`).join('')}</div>
    <div class="actions">${button('Save', `ssrLotStylesSave('${id}')`)}${button('Cancel', 'closeModal()', 'secondary')}</div>`);
}
function ssrLotStylesSave(id) {
  const on = [...document.querySelectorAll('.ssr-ticks input:checked')].map((x) => x.value), all = ssrStyles();
  if (!on.length) return toast('Leave at least one model ticked.');
  closeModal();
  ssrLotSet(id, 'styles', on.length === all.length ? null : on);
  toast('Saved.');
}
function ssrPage() {
  const f = SSR.set, cos = OF.set.rtoCos, all = ssrStyles();
  const sw = (key, on, yes, no) => `<label class="v2-switch"><input id="ssr-${key}" type="checkbox" ${on ? 'checked' : ''} onchange="ssrSet('${key}',this.checked)"> <b>${on ? yes : no}</b></label>`;
  return `<button class="link backlink" onclick="go('of-settings')">${icon('back', 18)} Settings</button>${head('Office · settings', 'Sale and lot rules.', 'Rules the Sales desk and the drivers follow without anyone having to remember them.')}
    <p class="notice v2-note">Preview only. Nothing here is saved when the page is closed.</p>
    <div class="grid2">
    <section class="panel" id="ssr-sign-card"><h2>Signing at delivery</h2>
      ${sw('sign', f.sign, 'On. The customer must sign for the building.', 'Off. A driver may sign for the customer.')}
      <p class="v2-hint">${f.sign ? 'If the customer cannot sign, the driver may sign for them, but only after typing why. The reason is kept on the order.' : 'The driver may sign for the customer without giving a reason.'}</p></section>
    <section class="panel" id="ssr-rush-card"><h2>Rush order tick</h2>
      ${sw('rush', f.rush, 'Shown. A salesperson can tick “Rush order” on a sale.', 'Hidden. Nobody can sell a rush order.')}
      <p class="v2-hint">The rush tick is on the first step of a new sale and adds $250.</p></section>
    </div>
    <section class="panel" id="ssr-always-card"><h2>Always add these</h2><p>Every item on this list is put on every new custom sale by itself. A sale keeps the items it was sold with.</p>
      ${f.always.length ? v2Table(['Item', 'Price', 'Leave off the rent-to-own contract', 'No sales tax', ''], f.always.map((x, i) => [esc(x.name), money(x.amount),
        `<label class="ssr-tick"><input type="checkbox" aria-label="Leave ${esc(x.name)} off the rent-to-own contract" ${x.noRto ? 'checked' : ''} onchange="SSR.set.always[${i}].noRto=this.checked;render()"><span class="ssr-lbl"> Leave off the rent-to-own contract</span></label>`,
        `<label class="ssr-tick"><input type="checkbox" aria-label="No sales tax on ${esc(x.name)}" ${x.noTax ? 'checked' : ''} onchange="SSR.set.always[${i}].noTax=this.checked;render()"><span class="ssr-lbl"> No sales tax</span></label>`,
        `<button type="button" class="secondary small" onclick="SSR.set.always.splice(${i},1);render()">Take off</button>`])) : '<p class="v2-hint" id="ssr-a-none">The list is empty. Nothing extra is added to a sale.</p>'}
      <div class="of-inline"><label>Item name<input id="ssr-a-name" maxlength="50" placeholder="Example: Tie-down kit"></label><label>Price ($)<input id="ssr-a-amt" type="number" min="0" step="0.01" inputmode="decimal"></label>${button('Add to the list', 'ssrAlwaysAdd()', 'secondary small')}</div>
      <p class="v2-hint">The fuel surcharge is added by its own rule, above on the Settings page.</p></section>
    <section class="panel" id="ssr-lots-card"><h2>Rules for each lot</h2><p>A wholesale lot pays no sales tax and puts nothing down. New rent-to-own sales from a lot go to its company first.</p>
      ${v2Table(['Lot', 'Wholesale lot', 'Rent-to-own company', 'Models it may sell'], LOTS.map((l) => { const r = ssrLot(l.id); return [esc(lotTown(l)) + (l.id === DESK_LOT ? ' <span class="pill blue">Sales desk</span>' : ''),
        `<label class="v2-switch"><input type="checkbox" data-lot="${l.id}" data-rule="wholesale" ${r.wholesale ? 'checked' : ''} onchange="ssrLotSet('${l.id}','wholesale',this.checked)"> <span class="ssr-lbl">Wholesale lot: </span>${r.wholesale ? 'Yes · no tax, $0 down' : 'No'}</label>`,
        `<span class="ssr-lbl">Rent-to-own company </span><select data-lot="${l.id}" data-rule="rtoCo" aria-label="Rent-to-own company for ${esc(lotTown(l))}" onchange="ssrLotSet('${l.id}','rtoCo',this.value)"><option value="">The office picks</option>${cos.map((c) => `<option ${r.rtoCo === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`,
        `<span class="ssr-lbl">Models it may sell </span><button type="button" class="secondary small" data-lot="${l.id}" data-rule="styles" onclick="ssrLotStyles('${l.id}')">${r.styles ? `${r.styles.length} of ${all.length} models` : 'All models'}</button>`]; }))}
      <p class="v2-hint">New sales in this preview are made at the ${esc(lotById(DESK_LOT).town)} lot, so that lot’s rules are the ones the Sales desk shows. Add rent-to-own companies on the Settings page.</p></section>
    <section class="panel"><h2>Rules for one option</h2><p>“Leave off the rent-to-own contract” and “No sales tax” are set on each option, where its price is.</p>${button('Open option prices', "AD.tab='items';go('of-prices')", 'secondary')}</section>
    ${opsNotes([], ['Only here so far: every rule on this page. Turbo Assist has no record of them.', 'Signing: ss-rules.js wraps sfReceipt() and finishes the stop with lgDropDone(). Always add: begin() and breakdown(). Lot rules: ofTotals(), ofRtoSend(), openBilling(), change(). Option rules: adPriceInput(), ofMoneyPanel(), v2Rows().'])}`;
}

/* ---------- 1. Signing at delivery ---------- */
function ssrNoSign() {
  const box = document.getElementById('ssr-nosign');
  if (!box) return;
  box.innerHTML = `<h3>Driver signs for the customer</h3>
    <label class="field">Driver’s name<input id="ssr-driver" maxlength="60" autocomplete="off" placeholder="Made-up name in this preview"></label>
    <label class="field">${SSR.set.sign ? 'Why is the customer not signing? (you must type this)' : 'Why is the customer not signing? (optional)'}<input id="ssr-why" maxlength="160" autocomplete="off" placeholder="Example: Customer at work, said to leave it"></label>
    <div class="actions">${button('Driver signs · building delivered', 'ssrDriverSign()')}</div>`;
  document.getElementById('ssr-driver').focus();
}
function ssrDriverSign() {
  const s = sfSale(), at = LG.signing, driver = document.getElementById('ssr-driver').value.trim(), why = document.getElementById('ssr-why').value.trim();
  if (!s || !at) return;
  if (!driver) return toast('Type the driver’s name.');
  if (SSR.set.sign && why.length < 4) return toast('Type why the customer is not signing.');
  const by = `${driver} (driver, for the customer)`;
  (s.signed ||= {}).receipt = odToday();
  (s.signatures ||= {}).receipt = { name: by, img: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', driver: true, why };
  s.status = 'Delivered'; s.fulfillment = 'Delivered'; s.deliveredAt = odToday();
  ofLog(s, `Delivered · ${driver} (driver) signed for the customer${why ? ' · Why: ' + why : ''}`);
  if (s.path === 'lot' && lots[s.lot]) lots[s.lot].status = 'Sold';
  const load = lgLoad(at.id);
  if (load && !load.stops[at.i].done) lgDropDone(load.id, at.i, { by, note: why ? 'Driver signed. Why: ' + why : 'Driver signed', photo: '' });
  LG.signing = null;
  closeModal();
  render();
  toast('Delivered. The driver signed for the customer.');
}

/* ---------- Wiring ---------- */
Object.assign(OPS_SCREENS, { 'of-set-rules': ssrPage });
V2_SET_PAGES['of-set-rules'] = 'Sale and lot rules';
{
  const baseReceipt = sfReceipt;
  sfReceipt = function () {
    const out = baseReceipt.apply(this, arguments);
    if (typeof LG === 'object' && LG.signing) document.querySelector('.modal')?.insertAdjacentHTML('beforeend', `<div class="ssr-nosign" id="ssr-nosign"><button type="button" class="v2-link" onclick="ssrNoSign()">The customer cannot sign</button>
      <small>${SSR.set.sign ? 'Office rule: the customer signs. A driver may sign for them only by typing why.' : 'A driver may sign for the customer.'}</small></div>`);
    return out;
  };

  /* A sample customer has no order to sign, so lgDropForm() asks who signed. The same rule applies there. */
  const baseDrop = lgDropForm;
  lgDropForm = function () {
    const out = baseDrop.apply(this, arguments), m = document.querySelector('.modal');
    if (m && m.querySelector('#lg-by') && !m.querySelector('#lg-cond') && !m.querySelector('#ssr-drv')) m.querySelector('.actions').insertAdjacentHTML('beforebegin', `<div class="ssr-nosign"><label class="v2-switch"><input id="ssr-drv" type="checkbox" onchange="document.getElementById('ssr-why-wrap').hidden=!this.checked"> The customer cannot sign. The driver signs for them.</label>
      <label class="field" id="ssr-why-wrap" hidden>${SSR.set.sign ? 'Why is the customer not signing? (you must type this)' : 'Why is the customer not signing? (optional)'}<input id="ssr-why" maxlength="160" autocomplete="off" placeholder="Example: Customer at work, said to leave it"></label>
      <small>${SSR.set.sign ? 'Office rule: the customer signs. A driver may sign for them only by typing why. Put the driver’s name in “Signed for by”.' : 'Put the driver’s name in “Signed for by”.'}</small></div>`);
    return out;
  };
  const baseSave = lgDropSave;
  lgDropSave = function () {
    if (document.getElementById('ssr-drv')?.checked) {
      const why = document.getElementById('ssr-why').value.trim(), by = document.getElementById('lg-by'), note = document.getElementById('lg-dropnote');
      if (SSR.set.sign && why.length < 4) return toast('Type why the customer is not signing.');
      if (!by.value.trim()) return toast('Type the driver’s name in “Signed for by”.');
      by.value = `${by.value.trim()} (driver, for the customer)`;
      note.value = [why ? 'Driver signed. Why: ' + why : 'Driver signed', note.value.trim()].filter(Boolean).join(' · ').slice(0, 160);
    }
    return baseSave.apply(this, arguments);
  };

  const baseBegin = begin;
  begin = function () {
    const out = baseBegin.apply(this, arguments);
    if (S.c && S.path !== 'lot' && SSR.set.always.length) S.c.always = SSR.set.always.map((x) => ({ ...x }));
    if (S.c && !SSR.set.rush) delete S.c.rush;
    return out;
  };
  const baseBreak = breakdown;
  breakdown = function (c = S.c) {
    const rows = baseBreak(c);
    if (rows.length && Array.isArray(c?.always)) for (const x of c.always) rows.push({ name: x.name, amount: x.amount, source: 'Office rule · added to every new sale', always: true, noTax: x.noTax, noRto: x.noRto });
    return rows;
  };
  const baseChange = change;
  change = function (key, value) {
    if (key === 'style' && S.path !== 'lot' && !ssrStyleOk(value)) return toast(`The ${lotById(DESK_LOT).town} lot does not sell this model. The office sets that in Settings.`);
    return baseChange.apply(this, arguments);
  };

  const baseTotals = ofTotals;
  ofTotals = function (s) {
    const t = baseTotals.apply(this, arguments), p = ssrParts(s);
    /* With no rule in play the totals are handed back just as they came. */
    if (!p.wholesale && !p.noTax && !p.offRto) return t;
    return { ...t, ...p, onContract: ssrCents(t.total - p.offRto), depositMin: p.wholesale ? 0 : t.depositMin };
  };
  const baseSend = ofRtoSend;
  ofRtoSend = function (id) {
    const s = ofSale(id), args = arguments, tried = (s?.office?.rtoTries || []).map((x) => x.company), def = s && ssrLot(saleLot(s).id).rtoCo;
    return s && def && !tried.includes(def) && !document.getElementById('of-rto-co') ? ssrWithCo(saleLot(s).id, () => baseSend.apply(this, args)) : baseSend.apply(this, args);
  };
  const baseOrder = OPS_SCREENS['of-order'];
  OPS_SCREENS['of-order'] = function () {
    const s = typeof OF === 'object' && OF.id && ofSale(OF.id), args = arguments;
    return s ? ssrWithCo(saleLot(s).id, () => baseOrder.apply(this, args)) : baseOrder.apply(this, args);
  };
  const basePanel = ofMoneyPanel;
  ofMoneyPanel = function (s) {
    const html = basePanel.apply(this, arguments), t = ofTotals(s), rows = [
      t.wholesale ? odRow('Wholesale lot', 'No sales tax · nothing down') : '',
      t.rto && t.offRto > 0 ? odRow('Left off the rent-to-own contract · the customer pays this up front', money(t.offRto)) + odRow('On the rent-to-own contract', money(t.onContract), 'strong') : '',
      !t.wholesale && t.noTax > 0 ? odRow('Not taxed', money(t.noTax)) : ''].join('');
    const at = html.lastIndexOf('<p class="source">');
    return rows && at >= 0 ? html.slice(0, at) + `<div id="ssr-money">${rows}</div>` + html.slice(at) : html;
  };

  const baseBilling = openBilling;
  openBilling = function () {
    const args = arguments, out = ssrWithCo(DESK_LOT, () => baseBilling.apply(this, args)), form = document.getElementById('saleBilling');
    if (form && ssrLot(DESK_LOT).wholesale && !document.getElementById('ssr-whole')) {
      const dep = form.querySelector('[name=deposit]');
      if (dep) dep.value = 0;
      (form.querySelector('.actions') || form.lastElementChild).insertAdjacentHTML('beforebegin', `<p class="notice" id="ssr-whole">Wholesale lot: no sales tax, and nothing down is needed.</p>`);
    }
    return out;
  };

  const baseRows = v2Rows;
  v2Rows = function () {
    return baseRows.apply(this, arguments).map((r) => {
      const s = ofSale(r.id), p = s ? ssrParts(s) : null;
      if (!p || (!p.wholesale && !p.noTax)) return r;
      const rate = p.wholesale ? 0 : r.rate, taxable = p.wholesale ? 0 : v2Cents(Math.max(0, r.sub - p.noTax)), tax = v2Cents(taxable * rate / 100);
      return { ...r, rate, taxable, tax, total: v2Cents(r.sub + tax) };
    });
  };
  const baseTax = v2Tax;
  v2Tax = function () {
    return baseTax.apply(this, arguments).replace('<section class="card"><h2>Delivered to another state</h2>', '<p class="v2-hint" id="ssr-taxnote">Options marked “No sales tax” are left out of the taxable amount. A wholesale lot’s orders are not taxed. The office sets both in Settings.</p><section class="card"><h2>Delivered to another state</h2>');
  };

  const baseInput = adPriceInput;
  adPriceInput = function (d) {
    const html = baseInput.apply(this, arguments);
    if (d?.kind !== 'item') return html;
    const r = SSR.opt[d.name] || {}, key = esc(JSON.stringify(d.name)), can = adCan('pricing') ? '' : 'disabled';
    return `<div class="ssr-cell">${html}<label class="ssr-sw"><input type="checkbox" data-opt="noRto" ${r.noRto ? 'checked' : ''} ${can} onchange='ssrOpt(${key},"noRto",this.checked)'> Leave off the rent-to-own contract</label><label class="ssr-sw"><input type="checkbox" data-opt="noTax" ${r.noTax ? 'checked' : ''} ${can} onchange='ssrOpt(${key},"noTax",this.checked)'> No sales tax</label></div>`;
  };

  const baseRender = render;
  render = function () {
    const out = baseRender.apply(this, arguments);
    if (document.querySelector('#app .ad-locked')) return out;
    if (S.page === 'of-settings' && !document.getElementById('ssr-set-link')) {
      const html = `<section class="card v2-order" id="ssr-set-link"><h2>Rules</h2><div class="sx-morelist"><button type="button" class="sx-morerow" data-set="of-set-rules" onclick="go('of-set-rules')"><span><strong>Sale and lot rules</strong><small>Signing at delivery, items added to every sale, the rush tick, and rules for each lot.</small></span>${icon('arrow', 18)}</button></div></section>`;
      const notes = document.querySelector('#app .ops-notes');
      notes ? notes.insertAdjacentHTML('beforebegin', html) : document.getElementById('app')?.insertAdjacentHTML('beforeend', html);
    }
    if (S.path !== 'lot' && ssrLot(DESK_LOT).styles) for (const b of document.querySelectorAll('.stylecard')) {
      const m = /change\('style','([^']+)'\)/.exec(b.getAttribute('onclick') || '');
      if (m && !ssrStyleOk(m[1]) && !b.querySelector('.ssr-nosell')) { b.classList.add('ssr-off'); b.setAttribute('aria-disabled', 'true'); b.insertAdjacentHTML('beforeend', '<small class="ssr-nosell">Not sold at this lot</small>'); }
    }
    return out;
  };
}
function ssrOpt(name, key, on) {
  const r = (SSR.opt[name] ||= {});
  if (on) r[key] = true; else delete r[key];
  if (!Object.keys(r).length) delete SSR.opt[name];
  toast(on ? 'Saved. New totals and the tax report follow it.' : 'Saved.');
}
render();
