/* Table tools on four more lists (SS-016 search, SS-021 rows on a page): Stock orders, Requests, Trailers and
   Locations. Each one is a single tblAddList() call (ss-tables.js), so the screens themselves do not change:
   the bar is put above the list after the page is drawn.
   - Stock orders (sskPage, ss-stock.js): the rows are sskList(SSK.tab), the tab that is showing.
   - Requests (officeRequests, office.js, with the returns from toReturnsBlock and the declined ones from
     opDeclinedBlock): change orders, stock orders, buildings brought in, and declined requests. The page already
     has its own search and lot pick (ofFilterBar), so no second search box is added.
   - Trailers (lgFleet, logistics-screens.js): LG.rigs. The first cell opens the Change box (lgRigForm).
   - Locations (lgPlaces, logistics-screens.js): LOTS. The first cell picks the lot, as pressing its tile does.
   In the table the first cell of a stock order or a request goes back to the list row, where its buttons are.
   Turbo Assist has no search, paging, table view or export on these lists. Each is a feature the product still
   has to accept. Nothing here shows an ID or a social security number. */
if (typeof tblAddList === 'function') {
  const words = (t) => String(t ?? '').replace(/['"\\<>&]/g, '');
  const day = (d) => (d ? tblDay(d) : '');
  const lotOf = (x) => (typeof adRecLot === 'function' ? lotById(adRecLot(x) || '')?.town || '' : '');

  if (typeof sskList === 'function') tblAddList('of-stock', { name: 'stock-orders', box: '#ssk-list', search: true, paged: true,
    heads: ['Stock order', 'Building', 'Lot', 'Price', 'Asked for', 'Asked by', 'Where it stands', 'Note for the plant'],
    rows: () => sskList(SSK.tab).map((r) => ({ go: `tblJump('Stock order ${words(r.id)}')`, cells: [r.id, sskName(r), r.location || LOT_LOCATION, r.total ? v2Money(r.total) : '', day(r.date), r.by || 'The lot',
      sskIs.wait(r) ? 'Waiting on the office' : sskIs.prog(r) ? sskWhere(r) : 'Delivered ' + sskDay(r.deliveredAt || r.date), r.note || ''] })) });

  tblAddList('of-requests', { name: 'requests', box: '#app > .ops-list', group: 'h2.qc-group', paged: true, hide: '#app > h2.qc-group, #app > .ops-list',
    heads: ['Request', 'Kind', 'What', 'Lot', 'Day', 'Where it stands'],
    rows: () => {
      const kinds = { repossessed: 'Repossessed', returned: 'Returned', repo_intake: 'Repo intake', cash_purchase: 'Cash purchase' };
      const waiting = 'Waiting on the office', line = (id, kind, what, lot, when, stands, find) => ({ go: `tblJump('${words(find)}')`, cells: [id, kind, what, lot, when, stands] });
      return [
        ...S.changes.filter((c) => !c.declined && c.done === 1 && ofMine(c)).map((c) => line(c.id, 'Change order', `${changeOrderName(c.order)}: ${c.what}`, lotOf(c), day(c.log?.[0]), waiting, 'Change order ' + c.id)),
        ...S.stock.filter((r) => (r.stage || 0) === 0 && r.status === 'Pending' && ofMine(r)).map((r) => line(r.id, 'Stock order', r.name || label(r.c), r.location || '', day(r.date), waiting, 'Stock order ' + r.id)),
        ...(typeof TO === 'object' && TO.returns ? TO.returns.filter(ofMine).map((r) => line(r.serial, kinds[r.kind] || 'Brought in', r.what + (r.note ? ' · ' + r.note : ''), r.where || '', day(r.at), r.title ? 'Service job: ' + r.title : 'In that lot’s inventory', r.serial)) : []),
        ...S.changes.filter((c) => c.declined && c.declineReason && ofMine(c)).map((c) => line(c.id, 'Change order', c.what, lotOf(c), '', 'Declined: ' + c.declineReason, 'Change order ' + c.id)),
        ...S.stock.filter((r) => r.status === 'Declined' && ofMine(r)).map((r) => line(r.id, 'Stock order', r.name || label(r.c), r.location || '', '', 'Declined: ' + (r.declined?.reason || ''), 'Stock order ' + r.id)),
      ];
    } });

  if (typeof LG === 'object') tblAddList('lg-fleet', { name: 'trailers', box: '#app .lg-rigs', item: '.lg-rig', hide: '#app .lg-rigs .lg-rig', before: '#app .lg-rigs', search: true, paged: true,
    heads: ['Trailer', 'Who hauls', 'Length (ft)', 'Plant hauls', 'Home deliveries', 'Usual driver', 'Today or next'],
    rows: () => {
      const today = lgToday();
      return LG.rigs.map((r) => {
        const now = LG.loads.find((l) => l.rigId === r.id && (l.state === 'in_transit' || (l.state === 'scheduled' && l.date === today)));
        const next = LG.loads.filter((l) => l.rigId === r.id && l.state === 'scheduled' && l.date > today).sort((a, b) => a.date.localeCompare(b.date))[0];
        return { go: `lgRigForm('${words(r.id)}')`, cells: [r.name, lgCarrier(r.carrierId)?.name || '', r.feet || '', r.haul ? 'Yes' : 'No', r.home ? 'Yes' : 'No', r.driver || 'Not set',
          now ? `Today: ${tblPlain(lgLoadName(now))}` : next ? `Next: ${tblPlain(lgLoadName(next))} · ${tblPlain(lgDay(next.date))}` : 'Nothing scheduled'] };
      });
    } });

  if (typeof LOTS === 'object' && typeof LG === 'object') tblAddList('lg-places', { name: 'lots', box: '#app .lg-lots', item: '.lg-lot', group: 'h2.qc-group', hide: '#app > h2.qc-group, #app .lg-lots', search: true, paged: true,
    heads: ['Lot', 'State', 'Street', 'Phone', 'Miles from the plant', 'Built at', 'Today', 'Buildings to move'],
    rows: () => ['SC', 'NC', 'GA'].flatMap((st) => LOTS.filter((l) => l.state === st).sort((a, b) => milesBetween(lotPlant(a), a) - milesBetween(lotPlant(b), b))).map((l) => {
      const d = lotDay(l, lgToday()), p = lotPlant(l);
      return { go: `LG.place='lot:${words(l.id)}';render();scrollTo(0,0)`, cells: [l.town, STATE_NAME[l.state] || l.state, l.street, l.phone, milesBetween(p, l), `${p.name}, ${p.town}`,
        d.open ? 'Open' : d.appt ? 'By appointment' : 'Closed', LG.units.filter((u) => u.lotId === l.id && u.leg).length] };
    }) });

  if (typeof taNotesFor === 'function') taNotesFor('of-requests', [], ['Rows on a page on this list (ss-tables.js). The search and the lot pick above it were already here.']);
  render();
}

/* Opening the app straight on the address of a page that a late file adds (Reports, This month, Stock
   orders, Salespeople, Lots and plants and so on). app-shell.js reads the address before the late files have
   added their pages, so asApply() did not know the page and fell back to that side's first screen. This is
   the last file to load: read the first address once more, now that every page is known. It only acts when
   the app is still sitting on that side's first screen, so a sale being picked back up is never started twice. */
try {
  const first = (performance.getEntriesByType('navigation')[0]?.name || '').split('#')[1] || '';
  const parts = first.split('/').filter(Boolean);
  const side = typeof AS_SIDE === 'object' ? Object.keys(AS_SIDE).find((k) => AS_SIDE[k] === parts[0]) : '';
  if (typeof AS === 'object' && !AS.booted && side && side !== 'sales' && parts[1] && S.page === AS_HOME[side] && OPS_SCREENS[AS_PRE[side] + decodeURIComponent(parts[1])]) {
    AS.applying = true;
    try { if (asApply('#' + first, true)) render(); } finally { AS.applying = false; }
  }
} catch (e) {}

