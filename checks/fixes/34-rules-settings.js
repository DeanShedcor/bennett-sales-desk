// Rules and settings: signing at delivery, always-add list, rush tick switch, lot rules, option switches.
// node 34-rules-settings.js <url> [pic]
const { chromium } = require('playwright');
const L = process.argv[2] || 'http://localhost:8765/', PIC = process.argv[3];
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof d === 'string' ? d : JSON.stringify(d) || ''))); };
const near = (a, b) => Math.abs(a - b) < 0.011;

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (phone) => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 1000 }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(L, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof SSR === 'object' && typeof render === 'function');
    await p.evaluate(() => { if (typeof ffSetOn === 'function') ffSetOn(false); });
    return p;
  };
  const shot = async (p, name, full = true) => { if (PIC) { await p.waitForTimeout(250); await p.screenshot({ path: `${PIC}-${name}.png`, fullPage: full }); } };
  const toastText = (p) => p.evaluate(() => document.getElementById('toast').textContent);
  const p = await open(false);

  /* A. nothing changes until a rule is set; the page and its link */
  const base = await p.evaluate(() => { begin('custom'); const a = amount(), rows = breakdown().length; const t = ofTotals(ofSale('AA-20411')); go('home'); return { a, rows, set: JSON.stringify(SSR.set), lots: Object.keys(SSR.lots).length, opt: Object.keys(SSR.opt).length, t }; });
  ok('out of the box: signing rule on, rush shown, empty list, no lot or option rules', base.set === '{"sign":true,"rush":true,"always":[]}' && base.lots === 0 && base.opt === 0, base);
  ok('out of the box: order totals carry nothing extra', !base.t.noTax && !base.t.offRto && !base.t.wholesale && !('onContract' in base.t) && base.t.depositMin > 0, base.t);
  await p.evaluate(() => go('of-settings'));
  ok('Office settings links to Sale and lot rules', await p.locator('#ssr-set-link [data-set="of-set-rules"]').count() === 1);
  await p.locator('#ssr-set-link [data-set="of-set-rules"]').click();
  const pg = await p.evaluate(() => ({ page: S.page, h1: document.querySelector('.pagehead h1')?.innerText || '', back: document.querySelector('.backlink')?.innerText || '', section: adSection(), cards: ['ssr-sign-card', 'ssr-rush-card', 'ssr-always-card', 'ssr-lots-card'].map((id) => !!document.getElementById(id)), note: document.querySelector('.v2-note')?.innerText || '', lots: document.querySelectorAll('#ssr-lots-card tbody tr').length, n: LOTS.length }));
  ok('the page opens under Settings with a way back', pg.page === 'of-set-rules' && /Sale and lot rules/.test(pg.h1) && /Settings/.test(pg.back) && pg.section === 'settings', pg);
  ok('it has signing, rush, always-add and lot rules, and says it is a preview', pg.cards.every(Boolean) && /Preview only/.test(pg.note), pg);
  ok('every lot has a row', pg.lots === pg.n && pg.n > 10, [pg.lots, pg.n]);

  /* B. signing at delivery */
  await p.evaluate(() => lgDropForm('AD', 1));
  const m1 = await p.evaluate(() => ({ tick: !!document.getElementById('ssr-drv'), hidden: document.getElementById('ssr-why-wrap').hidden, text: document.querySelector('.modal').innerText }));
  ok('customer stop: the box offers “The customer cannot sign”', m1.tick && m1.hidden && /The customer cannot sign\. The driver signs for them/.test(m1.text) && /only by typing why/.test(m1.text), m1.text);
  await p.check('#ssr-drv');
  await p.fill('#lg-by', 'Dale Driver');
  await p.locator('.modal .actions button').first().click();
  ok('rule on: the driver cannot sign without typing why', /Type why the customer is not signing/.test(await toastText(p)) && await p.evaluate(() => !LG.loads.find((l) => l.id === 'AD').stops[1].done && !!document.querySelector('.modal')), await toastText(p));
  await shot(p, 'driver-signs');
  await p.fill('#ssr-why', 'Customer at work, said to leave it');
  await p.locator('.modal .actions button').first().click();
  const d1 = await p.evaluate(() => { const st = LG.loads.find((l) => l.id === 'AD').stops[1]; return { done: !!st.done, proof: st.proof, modal: !!document.querySelector('.modal') }; });
  ok('with a reason the stop is done, and the reason is kept', d1.done && !d1.modal && /Dale Driver \(driver, for the customer\)/.test(d1.proof.by) && /Why: Customer at work/.test(d1.proof.note), d1);
  await p.evaluate(() => lgDropForm('AC', 0));
  ok('a lot stop is not asked (the lot signs for its own buildings)', await p.evaluate(() => { const yes = !document.getElementById('ssr-drv') && !!document.getElementById('lg-cond'); closeModal(); return yes; }));
  /* a real order: the delivery receipt */
  await p.evaluate(() => { S.activeSale = 'RAV-5538'; LG.signing = { id: 'H12', i: 0 }; sfReceipt(); });
  ok('real order: the receipt offers “The customer cannot sign” with the office rule', await p.evaluate(() => /The customer cannot sign/.test(document.getElementById('ssr-nosign')?.innerText || '') && /only by typing why/.test(document.getElementById('ssr-nosign').innerText) && !!document.getElementById('sf-pad')));
  await p.locator('#ssr-nosign button').click();
  await p.fill('#ssr-driver', 'Dale Driver');
  await p.locator('#ssr-nosign .actions button').click();
  ok('real order, rule on: no reason, no delivery', /Type why/.test(await toastText(p)) && await p.evaluate(() => ofSale('RAV-5538').status !== 'Delivered'));
  await p.fill('#ssr-why', 'Customer in hospital, son let us in');
  await p.locator('#ssr-nosign .actions button').click();
  const d2 = await p.evaluate(() => { const s = ofSale('RAV-5538'), st = LG.loads.find((l) => l.id === 'H12').stops[0]; return { status: s.status, sig: s.signatures.receipt, ev: s.events.map((e) => e.text).join(' | '), done: !!st.done, by: st.proof?.by, signing: LG.signing, modal: !!document.querySelector('.modal') }; });
  ok('real order: delivered, signed by the driver, reason on the order and the stop', d2.status === 'Delivered' && d2.sig.driver && /hospital/.test(d2.sig.why) && /Dale Driver \(driver\) signed for the customer · Why: Customer in hospital/.test(d2.ev) && d2.done && /driver, for the customer/.test(d2.by) && !d2.signing && !d2.modal, d2);
  ok('a receipt opened from the Sales desk has no driver link', await p.evaluate(() => { S.activeSale = 'GRV-0020'; LG.signing = null; sfReceipt(); const none = !document.getElementById('ssr-nosign'); closeModal(); return none; }));
  /* rule off */
  const q = await open(false);
  await q.evaluate(() => go('of-set-rules'));
  await q.uncheck('#ssr-sign');
  ok('switch off: the page says a driver may sign', await q.evaluate(() => SSR.set.sign === false && /Off\. A driver may sign for the customer/.test(document.getElementById('ssr-sign-card').innerText)));
  await q.evaluate(() => lgDropForm('AD', 1));
  await q.check('#ssr-drv'); await q.fill('#lg-by', 'Dale Driver');
  ok('rule off: the reason is marked optional', await q.evaluate(() => /optional/.test(document.getElementById('ssr-why-wrap').innerText)));
  await q.locator('.modal .actions button').first().click();
  ok('rule off: the driver signs with no reason', await q.evaluate(() => { const st = LG.loads.find((l) => l.id === 'AD').stops[1]; return !!st.done && /driver, for the customer/.test(st.proof.by) && /Driver signed/.test(st.proof.note); }));
  await q.close();

  /* C. rush tick */
  const rushSeen = () => p.evaluate(() => { begin('custom'); S.page = 'configure'; S.step = 0; render(); const b = document.getElementById('ix-rush-box'); return { there: !!b, shown: !!b && b.offsetParent !== null }; });
  const r1 = await rushSeen();
  ok('rush tick is on the first step of a sale', r1.there && r1.shown, r1);
  await p.evaluate(() => { ixTick('rush', true); });
  const withRush = await p.evaluate(() => ({ on: !!S.c.rush, line: breakdown().some((r) => r.name === 'Rush order') }));
  await p.evaluate(() => go('of-set-rules'));
  await p.uncheck('#ssr-rush');
  const r2 = await p.evaluate(() => ({ off: SSR.set.rush === false, cleared: !S.c.rush, line: breakdown().some((r) => r.name === 'Rush order'), text: document.getElementById('ssr-rush-card').innerText }));
  ok('hiding it takes rush off the sale in progress', withRush.on && withRush.line && r2.off && r2.cleared && !r2.line && /Hidden\. Nobody can sell a rush order/.test(r2.text), [withRush, r2]);
  const r3 = await rushSeen();
  ok('hidden: the tick is gone from the sale', !r3.shown, r3);
  await p.evaluate(() => go('of-set-rules'));
  await p.check('#ssr-rush');
  ok('shown again when switched back', (await rushSeen()).shown);

  /* D. always add these */
  await p.evaluate(() => go('of-set-rules'));
  ok('the list starts empty and says so', await p.evaluate(() => /The list is empty/.test(document.getElementById('ssr-a-none')?.innerText || '')));
  await p.locator('#ssr-always-card .of-inline button').click();
  ok('a name is needed', /Type a name/.test(await toastText(p)));
  await p.fill('#ssr-a-name', 'Tie-down kit');
  await p.locator('#ssr-always-card .of-inline button').click();
  ok('a price is needed', /Type a price/.test(await toastText(p)) && await p.evaluate(() => SSR.set.always.length === 0));
  await p.fill('#ssr-a-name', 'Tie-down kit'); await p.fill('#ssr-a-amt', '85');
  await p.locator('#ssr-always-card .of-inline button').click();
  await p.fill('#ssr-a-name', 'Lot paperwork fee'); await p.fill('#ssr-a-amt', '25');
  await p.locator('#ssr-always-card .of-inline button').click();
  ok('two items are on the list', await p.evaluate(() => document.querySelectorAll('#ssr-always-card tbody tr').length === 2 && /Tie-down kit/.test(document.querySelector('#ssr-always-card tbody').innerText) && /\$85/.test(document.querySelector('#ssr-always-card tbody').innerText)));
  await p.fill('#ssr-a-name', 'tie-down kit'); await p.fill('#ssr-a-amt', '5');
  await p.locator('#ssr-always-card .of-inline button').click();
  ok('the same item cannot be added twice', /already on the list/.test(await toastText(p)) && await p.evaluate(() => SSR.set.always.length === 2));
  await shot(p, 'rules-page');
  const al = await p.evaluate(() => { begin('custom'); const rows = breakdown(); return { a: amount(), names: rows.filter((r) => r.always).map((r) => `${r.name}=${r.amount}`), src: rows.find((r) => r.always)?.source }; });
  ok('a new sale gets both items by itself, in its total', near(al.a, base.a + 110) && al.names.join() === 'Tie-down kit=85,Lot paperwork fee=25' && /added to every new sale/.test(al.src), [al, base.a]);
  ok('the price list on the sale shows them', await p.evaluate(() => { S.page = 'configure'; S.step = steps.length - 1; S.completed = 7; render(); return /Tie-down kit/.test(summary()) || /Tie-down kit/.test(document.getElementById('app').innerText); }));
  ok('orders already sold are not changed', await p.evaluate((t) => Math.abs(ofTotals(ofSale('AA-20411')).total - t) < 0.011 && !breakdown(ofSale('AA-20411').c).some((r) => r.always), base.t.total));
  const kept = await p.evaluate(() => { const mine = S.c; SSR.set.always.splice(1, 1); const still = breakdown(mine).filter((r) => r.always).length; begin('custom'); return { still, fresh: breakdown().filter((r) => r.always).length }; });
  ok('taking an item off the list: a sale keeps what it had, a new sale gets the new list', kept.still === 2 && kept.fresh === 1, kept);
  ok('a lot building is not given the items', await p.evaluate(() => { const i = lots.findIndex((u) => u.status === 'Available'); begin('lot'); return !S.c.always; }));

  /* E. lot rules */
  await p.evaluate(() => go('of-set-rules'));
  await p.locator('#ssr-lots-card input[data-lot="florence"][data-rule="wholesale"]').check();
  const w = await p.evaluate(() => { const s = ofSale('FLO-2121'), t = ofTotals(s), r = v2Rows().find((x) => x.id === 'FLO-2121'), other = v2Rows().find((x) => x.id === 'CNW-0934'); OF.id = 'FLO-2121'; return { cell: document.querySelector('#ssr-lots-card input[data-lot="florence"]').closest('td').innerText, t, r, other, panel: ofMoneyPanel(s) }; });
  ok('wholesale lot: the row says no tax, $0 down', /Yes · no tax, \$0 down/.test(w.cell), w.cell);
  ok('wholesale lot: nothing down is asked on its orders', w.t.wholesale && w.t.depositMin === 0, w.t);
  ok('wholesale lot: its orders carry no tax in the reports; other lots still do', w.r.tax === 0 && w.r.rate === 0 && w.r.taxable === 0 && near(w.r.total, w.r.sub) && w.other.tax > 0, [w.r, w.other]);
  ok('wholesale lot: the order’s money box says so', /Wholesale lot/.test(w.panel) && /No sales tax · nothing down/.test(w.panel));
  await p.evaluate(() => { V2.tab = 'tax'; go('of-reports'); });
  const tx = await p.evaluate(() => ({ note: document.getElementById('ssr-taxnote')?.innerText || '', sc: v2TaxData().find((b) => b.state === 'SC') }));
  const txOff = await p.evaluate(() => { ssrLotSet('florence', 'wholesale', false); const sc = v2TaxData().find((b) => b.state === 'SC'); ssrLotSet('florence', 'wholesale', true); return sc; });
  ok('sales tax report: the wholesale order is out of the taxable amount, and the page says why', /wholesale lot/i.test(tx.note) && /No sales tax/.test(tx.note) && near(txOff.taxable - tx.sc.taxable, w.r.sub) && tx.sc.count === txOff.count, [tx, txOff]);
  await p.evaluate(() => { ssrLotSet(DESK_LOT, 'wholesale', true); go('home'); begin('custom'); reviewCustomer = { firstName: 'Sam', lastName: 'Testcase', email: 'sam@example.com', phone: '(843) 555-0100', same: true }; reviewBilling = null; openBilling(); });
  ok('wholesale at the Sales desk lot: Billing says no tax and nothing down, deposit starts at 0', await p.evaluate(() => /Wholesale lot: no sales tax, and nothing down is needed/.test(document.getElementById('ssr-whole')?.innerText || '') && Number(document.querySelector('#saleBilling [name=deposit]').value) === 0));
  await p.evaluate(() => { closeModal(); ssrLotSet(DESK_LOT, 'wholesale', false); ssrLotSet('florence', 'wholesale', false); });
  /* default rent-to-own company */
  await p.evaluate(() => { OF.set.rtoCos.push('Sample RTO Two'); go('of-set-rules'); });
  await p.selectOption(`#ssr-lots-card select[data-lot="moncks-corner"]`, 'Sample RTO Two');
  ok('a lot can be given its own rent-to-own company', await p.evaluate(() => SSR.lots['moncks-corner'].rtoCo === 'Sample RTO Two' && document.querySelector('#ssr-lots-card select[data-lot="moncks-corner"]').value === 'Sample RTO Two' && document.querySelector('#ssr-lots-card select[data-lot="florence"]').value === ''));
  const co = await p.evaluate(() => { const s = ofSale('AA-20411'); s.office.rtoCo = null; ofOpen('AA-20411'); const sel = document.getElementById('of-rto-co'); const first = sel ? sel.options[0].text : (document.getElementById('app').innerText.match(/Send to ([^\n]+)/) || [])[1]; ofRtoSend('AA-20411'); return { first, sent: s.office.rtoCo.company }; });
  ok('that lot’s application goes to its company first', co.first === 'Sample RTO Two' && co.sent === 'Sample RTO Two', co);
  const co2 = await p.evaluate(() => { const s = ofSale('LEX-1634'); s.office.rtoCo = null; ofOpen('LEX-1634'); const sel = document.getElementById('of-rto-co'); return sel ? sel.options[0].text : ''; });
  ok('a lot with no company of its own keeps the office’s order', co2 === 'JMAG LLC', co2);
  ok('Billing on a new sale names the lot’s company', await p.evaluate(() => { go('home'); begin('custom'); reviewCustomer = { firstName: 'Sam', lastName: 'Testcase', email: 'sam@example.com', phone: '(843) 555-0100', same: true }; reviewBilling = null; openBilling(); const t = document.getElementById('saleBilling').innerText + document.getElementById('saleBilling').innerHTML; closeModal(); return /Provider: Sample RTO Two/.test(t) && OF.set.rtoCos[0] === 'JMAG LLC'; }));
  /* models a lot may sell */
  await p.evaluate(() => go('of-set-rules'));
  await p.locator('#ssr-lots-card button[data-lot="moncks-corner"]').click();
  const mm = await p.evaluate(() => ({ ticks: [...document.querySelectorAll('.ssr-ticks input')].map((x) => [x.value, x.checked]), title: document.querySelector('.modal h2').innerText }));
  ok('“Models it may sell” lists every model, all ticked', mm.ticks.length >= 5 && mm.ticks.every((t) => t[1]) && /Moncks Corner/.test(mm.title), mm);
  await p.locator('.ssr-ticks input[value="Studio"]').uncheck();
  await p.locator('.ssr-ticks input[value="Greenhouse"]').uncheck();
  await p.locator('.modal .actions button').first().click();
  ok('the row shows how many models are left', await p.evaluate((n) => document.querySelector('#ssr-lots-card button[data-lot="moncks-corner"]').innerText.trim() === `${n - 2} of ${n} models`, mm.ticks.length));
  const st = await p.evaluate(() => { begin('custom'); S.page = 'configure'; S.step = 0; render(); const off = [...document.querySelectorAll('.stylecard.ssr-off')].map((b) => b.innerText); const before = S.c.style; change('style', 'Studio'); const blocked = S.c.style === before; const msg = document.getElementById('toast').textContent; change('style', 'Lofted'); return { off, blocked, msg, now: S.c.style }; });
  ok('on the sale, the two models are greyed out and say “Not sold at this lot”', st.off.length === 2 && st.off.every((t) => /Not sold at this lot/.test(t)), st.off);
  ok('picking one is refused in plain words; the others still work', st.blocked && /does not sell this model/.test(st.msg) && st.now === 'Lofted', st);
  await shot(p, 'models');
  await p.evaluate(() => { ssrLotSet(DESK_LOT, 'styles', null); ssrLotSet(DESK_LOT, 'rtoCo', ''); OF.set.rtoCos.pop(); SSR.set.always = []; });
  ok('with the rule taken off every model is back', await p.evaluate(() => { begin('custom'); S.page = 'configure'; S.step = 0; render(); return document.querySelectorAll('.stylecard.ssr-off').length === 0; }));

  /* F. option switches in Office prices */
  await p.evaluate(() => { AD.tab = 'items'; go('of-prices'); });
  const it = await p.evaluate(() => ({ cells: document.querySelectorAll('.ssr-cell').length, items: adItems().length, text: document.querySelector('.ssr-cell').innerText, inputs: document.querySelectorAll('.ssr-cell .ad-cell').length }));
  ok('every option has the two switches next to its price', it.cells === it.items && it.items > 50 && it.inputs === it.items && /Leave off the rent-to-own contract/.test(it.text) && /No sales tax/.test(it.text), it);
  ok('building prices have no switches', await p.evaluate(() => { AD.tab = 'grid'; render(); const n = document.querySelectorAll('.ssr-cell').length; AD.tab = 'items'; render(); return n === 0; }));
  const cell = p.locator('.ssr-cell', { hasText: 'Deluxe Porch Package' }).first();
  await cell.locator('input[data-opt="noTax"]').check();
  const o1 = await p.evaluate(() => { const s = ofSale('AA-20411'); return { opt: SSR.opt['Deluxe Porch Package'], parts: ssrParts(s), row: v2Rows().find((r) => r.id === 'AA-20411'), line: breakdown(s.c).find((r) => /Deluxe Porch/.test(r.name)) }; });
  ok('“No sales tax” on the porch: its dollars leave the taxable amount of an order that has it', o1.opt.noTax && near(o1.parts.noTax, o1.line.amount) && o1.line.amount > 0 && near(o1.row.taxable, o1.row.sub - o1.line.amount) && near(o1.row.tax, Math.round(o1.row.taxable * o1.row.rate) / 100), o1);
  ok('an order without that option is not touched', await p.evaluate(() => { const r = v2Rows().find((x) => x.id === 'STB-3102'); return r.taxable === undefined && ssrParts(ofSale('STB-3102')).noTax === 0; }));
  await cell.locator('input[data-opt="noRto"]').check();
  const o2 = await p.evaluate(() => { const s = ofSale('AA-20411'), t = ofTotals(s); return { t, panel: ofMoneyPanel(s).replace(/<[^>]+>/g, ' ') }; });
  ok('“Leave off the rent-to-own contract”: the order shows what is left off and what stays on', near(o2.t.offRto, o1.line.amount) && near(o2.t.onContract, o2.t.total - o1.line.amount) && /Left off the rent-to-own contract/.test(o2.panel) && /On the rent-to-own contract/.test(o2.panel) && /Not taxed/.test(o2.panel), o2.t);
  await p.evaluate(() => ofOpen('AA-20411'));
  await shot(p, 'order-money');
  ok('the switches stay ticked when the page is drawn again', await p.evaluate(() => { AD.tab = 'items'; go('of-prices'); const c = [...document.querySelectorAll('.ssr-cell')].find((x) => /Deluxe Porch Package/.test(x.innerText)); return c.querySelector('[data-opt=noTax]').checked && c.querySelector('[data-opt=noRto]').checked; }));
  await shot(p, 'option-switches');
  await cell.locator('input[data-opt="noTax"]').uncheck(); await cell.locator('input[data-opt="noRto"]').uncheck();
  ok('unticking both puts the order back', await p.evaluate(() => { const t = ofTotals(ofSale('AA-20411')); return !SSR.opt['Deluxe Porch Package'] && !t.noTax && !t.offRto && !/ssr-money/.test(ofMoneyPanel(ofSale('AA-20411'))); }));
  ok('an always-add item can carry the same two rules', await p.evaluate(() => { SSR.set.always = [{ name: 'Tie-down kit', amount: 85, noTax: true, noRto: true }]; begin('custom'); const parts = ssrParts({ c: S.c, path: 'custom', total: amount(), lotId: DESK_LOT }); SSR.set.always = []; return parts.noTax === 85 && parts.offRto === 85; }));

  /* G. words, phone */
  const words = await p.evaluate(() => { go('of-set-rules'); return document.getElementById('app').innerText.replace(/Product notes[\s\S]*$/, ''); });
  ok('plain words on the rules page', !/\b(toggle|config|default RTO|boolean|V2|wrap|kanban)\b/i.test(words), words.match(/\b(toggle|config|boolean|V2|wrap|kanban)\b/i));
  const ph = await open(true);
  await ph.evaluate(() => { SSR.set.always = [{ name: 'Tie-down kit', amount: 85, noTax: false, noRto: false }]; go('of-set-rules'); });
  ok('phone: the rules page fits the screen, lot rules stacked with their names', await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1 && document.querySelector('#ssr-lots-card .v2-table').scrollWidth <= innerWidth && document.querySelector('#ssr-lots-card .ssr-lbl').offsetParent !== null));
  await shot(ph, 'phone-rules');
  await ph.evaluate(() => lgDropForm('AD', 1));
  await ph.check('#ssr-drv');
  ok('phone: the driver box fits the screen', await ph.evaluate(() => { const m = document.querySelector('.modal'); return m.scrollWidth - m.clientWidth <= 1 && !document.getElementById('ssr-why-wrap').hidden; }));
  await shot(ph, 'phone-driver-signs', false);
  ok('no page errors', errors.length === 0, errors.slice(0, 3));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
