/* ss-notices.js — one notice to everyone, and a fuller bell. Loaded last; wraps what is already there.
   1. "Notices" (Office > Settings > Notices, page of-notices): the office writes one message and sends
      it to everyone, or to some sides, or to one lot's salespeople. It is sent with taNotify(), one
      notice for each side, so it lands in the bell that is already there. "Notices already sent" shows
      who has read it, and "Take it back" pulls it out of the bells.
   2. The bell (taOpenNotices(), drawn by app-help.js): this file dresses that same list with three
      tabs. Unread and Read split the list that is already drawn. "Who did what" is a feed built from
      each order's History (s.events, written by ofLog() and the sale steps).
   Turbo Assist: Workplace messages can go to the team and ask for an acknowledgement, "Org nudge: Send
   to team" sends one nudge to everyone, and the bell reads ops_in_app_notifications. Picking sides and
   a lot, the sent list, "Take it back" and the tabs are features the product still has to accept.
   Nothing here is saved, texted or emailed. */

const NTC = {
  tab: 'unread', /* which bell tab is showing */
  feedMax: 30,
  seq: 2,
  from: 'of-settings',
  live: false, /* false until the sample orders have finished loading: History lines seen before then are old ones */
  seen: new WeakMap(), /* History line -> { at, who } */
  draft: { sides: { sales: true, office: true, prod: true, qc: true, logi: true }, lot: 'all', title: '', body: '', ack: false },
  /* Made-up notices from before today, so the list has something to show. They are no longer in any bell. */
  sent: [
    { id: 'NT2', title: 'Lots close at 2:00 on December 24', body: 'Every lot closes at 2:00 on December 24 and opens again on December 26. Please tell any customer who has a delivery that week.', sides: ['sales', 'office', 'prod', 'qc', 'logi'], lot: 'all', by: 'Jo Carver', at: Date.now() - 3 * 864e5, ids: [], ack: false, sample: true },
    { id: 'NT1', title: 'New tie-down kits are at the plant', body: 'The new tie-down kits came in. Drivers, please pick up a box before your next run.', sides: ['prod', 'logi'], lot: 'all', by: 'Lee Harmon', at: Date.now() - 9 * 864e5, ids: [], ack: false, sample: true },
  ],
};
const NTC_SIDES = ['sales', 'office', 'prod', 'qc', 'logi'];
const ntcMaySend = () => typeof adCan !== 'function' || adCan('settings');
const ntcMe = () => (typeof adMe === 'function' ? adMe().name : 'Office');
const ntcLotName = (id) => (typeof lotById === 'function' && lotById(id) ? lotById(id).town : id);
const ntcStamp = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
/* "Everyone", or the sides by name. One lot only narrows the Sales desk. */
function ntcWhoGets(sides, lot) {
  const one = lot && lot !== 'all' ? ` (${ntcLotName(lot)} lot only)` : '';
  if (sides.length === NTC_SIDES.length) return one ? `Everyone · Sales desk${one}` : 'Everyone';
  return sides.map((s) => TA_SIDE_NAME[s] + (s === 'sales' ? one : '')).join(', ');
}

/* ---------- 1. The Notices page ---------- */
/* Who has read it. In this preview each side has one bell, so "read" is by side. */
function ntcReadLine(n) {
  if (n.back) return `<span class="pill ghost">Taken back</span> <small>${ntcStamp(n.back)}</small>`;
  if (n.sample) return '<small>From before today. No longer in the bells.</small>';
  const st = (id) => { const x = TA.notices.find((y) => y.id === id); return !x ? 'gone' : x.acked ? 'ack' : x.read ? 'read' : 'new'; };
  const by = { ack: [], read: [], new: [], gone: [] };
  for (const [side, id] of n.ids) by[st(id)].push(TA_SIDE_NAME[side]);
  const out = [];
  if (by.ack.length) out.push(`Pressed “I read it”: ${by.ack.join(', ')}`);
  if (by.read.length) out.push(`Read: ${by.read.join(', ')}`);
  if (by.new.length) out.push(`Not read yet: ${by.new.join(', ')}`);
  if (by.gone.length) out.push(`Cleared from the bell: ${by.gone.join(', ')}`);
  if (n.skipped) out.push(`This Sales desk is the ${ntcLotName(DESK_LOT)} lot, so it did not get it`);
  return `<small>${out.join(' · ') || 'Nobody has it.'}</small>`;
}
function ntcPage() {
  const d = NTC.draft, may = ntcMaySend(), lots = typeof LOTS === 'object' ? LOTS : [];
  const tick = (s) => `<label class="checkrow ntc-tick"><input type="checkbox" data-ntc-side="${s}" ${d.sides[s] ? 'checked' : ''} onchange="NTC.draft.sides.${s}=this.checked;render()"> ${TA_SIDE_NAME[s]}</label>`;
  const rows = NTC.sent.map((n) => [
    `<small>${ntcStamp(n.at)}</small>`,
    `<b>${esc(n.title)}</b>${n.sample ? ' <span class="pill ghost">Sample</span>' : ''}${n.ack ? ' <span class="pill amber">Asks “I read it”</span>' : ''}<p class="ntc-words">${esc(n.body)}</p>`,
    esc(ntcWhoGets(n.sides, n.lot)),
    esc(n.by),
    ntcReadLine(n),
    /* "Take it back" removes the notice from every bell it is still in (ntcBack()). */
    may && !n.sample && !n.back ? `<button type="button" class="secondary small" onclick="ntcBack('${n.id}')" aria-label="Take back: ${esc(n.title)}">Take it back</button>` : '',
  ]);
  return `${v2Head('Notices', 'Write one message and send it to everyone, or to one side or one lot. It shows up in their bell.', [NTC.from, NTC.from === 'office' ? 'To do' : 'Settings'])}
    <p class="notice v2-note">This preview does not text or email anyone. A notice only shows in the bell at the top of the screen.</p>
    <section class="card ntc-form" id="ntc-form"><h2>Send a notice</h2>
      <fieldset class="ntc-who"><legend>Who gets it</legend>
        <div class="ntc-ticks">${NTC_SIDES.map(tick).join('')}</div>
        <p class="v2-hint" id="ntc-who-says">${NTC_SIDES.every((s) => d.sides[s]) ? 'All five are ticked, so everyone gets it. Untick a side to leave it out.' : NTC_SIDES.some((s) => d.sides[s]) ? 'Only the sides that are ticked get it.' : 'Nobody is ticked yet. Tick who gets it.'}</p>
        <label class="field ntc-lot">Which lot, for the Sales desk<select id="ntc-lot" ${d.sides.sales ? '' : 'disabled'} onchange="NTC.draft.lot=this.value"><option value="all">All lots</option>${lots.map((l) => `<option value="${l.id}" ${d.lot === l.id ? 'selected' : ''}>${esc(lotTown(l))} only</option>`).join('')}</select></label>
      </fieldset>
      <label class="field">Title<input id="ntc-title" maxlength="70" placeholder="Example: Lots close early on Friday" value="${esc(d.title)}" oninput="NTC.draft.title=this.value"></label>
      <label class="field">The words<textarea id="ntc-body" rows="4" maxlength="600" placeholder="Say it the way you would say it out loud." oninput="NTC.draft.body=this.value">${esc(d.body)}</textarea></label>
      <label class="checkrow"><input type="checkbox" id="ntc-ack" ${d.ack ? 'checked' : ''} onchange="NTC.draft.ack=this.checked"> Ask each person to press “I read it”</label>
      <div class="actions">${button('Send the notice', 'ntcSend()')}</div>
      <p class="v2-hint">It is sent by ${esc(ntcMe())}. Use made-up names here: this page is public.</p>
    </section>
    <section class="card" id="ntc-sent"><h2>Notices already sent <small>${NTC.sent.length}</small></h2>
      ${v2Table(['When', 'Notice', 'Who got it', 'Sent by', 'Who has read it', ''], rows)}
    </section>
    ${opsNotes([
      ['A message to the team', 'Turbo Assist’s Workplace messages can go to the whole team and can ask each person to acknowledge it.'],
      ['Send to team', 'Turbo Assist’s “Org nudge: Send to team” sends one nudge to everyone.'],
      ['The bell', 'Turbo Assist’s bell reads its in-app notifications (ops_in_app_notifications, per the status files).'],
    ], ['Only here so far: picking sides and one lot, the “already sent” list with who has read it, and “Take it back”.', 'ss-notices.js sends with taNotify(), one notice for each side, so it lands in the bell that is already there.', 'Nothing is saved when the page is closed.'])}`;
}
/* "Send the notice": one taNotify() for each side that is ticked. */
function ntcSend() {
  const d = NTC.draft, sides = NTC_SIDES.filter((s) => d.sides[s]), title = d.title.trim(), body = d.body.trim();
  if (!ntcMaySend()) return toast(`${ntcMe()} can look here but not send a notice.`);
  if (!sides.length) return toast('Tick who gets the notice.');
  if (!title) return toast('Type a title for the notice.');
  if (!body) return toast('Type the words of the notice.');
  const lot = d.sides.sales ? d.lot : 'all', n = { id: 'NT' + ++NTC.seq, title, body, sides, lot, by: ntcMe(), at: Date.now(), ids: [], ack: !!d.ack, skipped: false };
  for (const side of sides) {
    /* This preview's Sales desk is one lot. A notice for another lot's salespeople does not land on it. */
    if (side === 'sales' && lot !== 'all' && lot !== DESK_LOT) { n.skipped = true; continue; }
    const item = taNotify({ to: side, title, body, kind: 'ntc', ntc: n.id, from: n.by, ack: n.ack });
    if (item) n.ids.push([side, item.id]);
  }
  NTC.sent.unshift(n);
  d.title = ''; d.body = ''; d.ack = false;
  render();
  toast(`Notice sent to ${ntcWhoGets(sides, lot).toLowerCase() === 'everyone' ? 'everyone' : ntcWhoGets(sides, lot)}. It is in the bell now.`);
}
function ntcBack(id) {
  const n = NTC.sent.find((x) => x.id === id);
  if (!n || !ntcMaySend()) return;
  for (const [, nid] of n.ids) { const i = TA.notices.findIndex((x) => x.id === nid); if (i >= 0) TA.notices.splice(i, 1); }
  n.back = Date.now();
  taChrome();
  render();
  toast('Notice taken back. It is out of every bell.');
}
function openNotices(from = 'of-settings') {
  NTC.from = from;
  closeModal();
  go('of-notices');
}

/* ---------- 2. The bell: Unread, Read, and Who did what ---------- */
/* When a History line was written. Old sample lines carry only words like "Dec 8, 4:34 PM". */
function ntcParse(time) {
  const now = new Date();
  let m = /^([A-Za-z]{3})\w* (\d{1,2}), (\d{1,2}):(\d{2})\s?(AM|PM)$/i.exec(String(time || '').trim());
  if (m) {
    const mo = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[1].toLowerCase());
    if (mo < 0) return null;
    const d = new Date(now.getFullYear(), mo, +m[2], (+m[3] % 12) + (/pm/i.test(m[5]) ? 12 : 0), +m[4]);
    if (d - now > 864e5) d.setFullYear(d.getFullYear() - 1);
    return d.getTime();
  }
  m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s?(AM|PM)$/i.exec(String(time || '').trim());
  if (m) return new Date(now.getFullYear(), now.getMonth(), now.getDate(), (+m[1] % 12) + (/pm/i.test(m[4]) ? 12 : 0), +m[2], +(m[3] || 0)).getTime();
  return null;
}
/* Who an old sample line is about, read from its words. A line written while someone uses the app
   is put down to the person signed in at that moment. */
function ntcWho(text) {
  const t = String(text || '');
  const made = /^Order created by (.+?) at /.exec(t);
  if (made) return made[1];
  if (/^Customer\b/.test(t)) return 'The customer';
  if (/^Office\b/.test(t)) return 'The office';
  if (/^Plant QC\b/.test(t)) return 'Plant QC';
  if (/^(Driver|Delivered|Delivery)\b/.test(t)) return 'Logistics';
  if (/was notified in the app$/.test(t)) return 'The app';
  return 'Sales desk';
}
const ntcAllSales = () => (typeof PL_ALL_SALES !== 'undefined' && Array.isArray(PL_ALL_SALES) ? PL_ALL_SALES : S.sales);
/* Look over every order's History and remember when each new line showed up, and who was signed in. */
function ntcScan() {
  for (const s of ntcAllSales()) for (const e of s.events || []) {
    if (NTC.seen.has(e)) continue;
    NTC.seen.set(e, NTC.live ? { at: Date.now(), who: ntcMe() } : { at: ntcParse(e.time), who: ntcWho(e.text) });
  }
}
function ntcFeed(side = taSide()) {
  ntcScan();
  const rows = [];
  for (const s of S.sales) {
    if (side === 'sales' && typeof deskSale === 'function' && !deskSale(s)) continue;
    for (const e of s.events || []) { const x = NTC.seen.get(e) || {}; rows.push({ at: x.at || 0, who: x.who || 'Sales desk', text: e.text, time: e.time, s }); }
  }
  return rows.sort((a, b) => b.at - a.at);
}
function ntcFeedHtml(side) {
  const all = ntcFeed(side), list = all.slice(0, NTC.feedMax);
  if (!list.length) return '<p class="muted" id="ntc-none">Nothing has happened on an order yet.</p>';
  const open = (s) => (side === 'office' && typeof ofOpen === 'function' ? `ofOpen('${s.id}')` : side === 'sales' ? `openSale('${s.id}')` : '');
  return `<p class="source">The newest first: who did what, on which order. It is the same list as each order’s History.</p>
    <div id="ntc-feed">${list.map((r) => {
      const go = open(r.s);
      return `<div class="ntc-row" data-order="${esc(r.s.id)}"><div class="grow"><strong>${esc(r.who)}</strong><p>${esc(r.text)}</p><small>${esc(r.s.customer)} · ${esc(r.s.id)} · ${r.at ? taAgo(r.at) : esc(r.time || '')}</small></div>${go ? `<button type="button" class="secondary small" onclick="closeModal();${go}" aria-label="Open the order for ${esc(r.s.customer)}">Open</button>` : ''}</div>`;
    }).join('')}</div>
    ${all.length > list.length ? `<div class="actions">${button(`Show ${Math.min(30, all.length - list.length)} more`, 'openBellMore()', 'secondary')}</div>` : ''}`;
}
/* The tab buttons. The names start with "open" so someone who can only look (admin.js lets "open…" through) can still switch tabs. */
function openBellTab(t) {
  NTC.tab = t;
  if (t !== 'feed') NTC.feedMax = 30;
  taOpenNotices();
}
function openBellMore() {
  NTC.feedMax += 30;
  taOpenNotices();
}
/* "Clear the read ones" on the Read tab: only what has been read goes. */
function ntcClearRead() {
  for (const n of taNoticesFor(taSide()).filter((x) => x.read)) TA.notices.splice(TA.notices.indexOf(n), 1);
  taOpenNotices();
}
/* "I read it" on a notice from the office that asks for it. */
function ntcAck(id) {
  const n = TA.notices.find((x) => x.id === id);
  if (n) { n.read = true; n.acked = true; }
  taChrome();
  taOpenNotices();
}
/* Dress the list app-help.js has just drawn: tabs on top, then only the rows for the tab that is showing. */
function ntcDress() {
  const mod = document.querySelector('.modal'), box = mod?.querySelector('.ta-notices');
  if (!mod || !box || !mod.querySelector('#ff-on-bell') || mod.querySelector('#ntc-tabs')) return;
  const side = taSide(), list = taNoticesFor(side), unread = list.filter((n) => !n.read).length, read = list.length - unread, tab = NTC.tab;
  const chip = (t, name, n) => `<button type="button" class="chipbtn${tab === t ? ' on' : ''}" id="ntc-tab-${t}" aria-pressed="${tab === t}" onclick="openBellTab('${t}')">${name}${n === null ? '' : ` <small>${n}</small>`}</button>`;
  box.insertAdjacentHTML('beforebegin', `<div class="ops-tabs ntc-tabs" id="ntc-tabs">${chip('unread', 'Unread', unread)}${chip('read', 'Read', read)}${chip('feed', 'Who did what', null)}</div>`);
  const acts = [...mod.children].find((el) => el.classList?.contains('actions'));
  if (tab === 'feed') {
    box.innerHTML = '';
    box.insertAdjacentHTML('afterend', `<div class="ntc-feedwrap">${ntcFeedHtml(side)}</div>`);
    acts?.remove();
  } else {
    for (const row of box.querySelectorAll('.ta-notice[data-notice]')) {
      const n = TA.notices.find((x) => x.id === row.dataset.notice);
      if (!n || (tab === 'unread') === !!n.read) { row.remove(); continue; }
      if (n.kind === 'ntc') {
        row.classList.add('ntc-office');
        row.querySelector('small')?.insertAdjacentHTML('beforebegin', `<span class="pill ghost ntc-from">From the office · ${esc(n.from || '')}</span> `);
        /* A notice that asks for it gets "I read it" in place of "Mark read". */
        if (n.ack && !n.read) { const b = [...row.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Mark read'); if (b) { b.textContent = 'I read it'; b.className = 'small'; b.setAttribute('onclick', `ntcAck('${n.id}')`); b.setAttribute('aria-label', `I read it: ${n.title}`); } }
      }
    }
    if (!box.querySelector('.ta-notice')) box.innerHTML = `<p class="muted" id="ntc-none">${tab === 'unread' ? (read ? 'Nothing new. What you have read is under “Read”.' : 'Nothing new for this side.') : 'Nothing read yet.'}</p>`;
    /* "Clear all" would also wipe the rows on the other tab, so each tab gets its own button. */
    const clearAll = acts && [...acts.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Clear all');
    clearAll?.remove();
    if (tab === 'read' && acts) [...acts.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Mark all read')?.remove();
    if (tab === 'read' && read) {
      const html = button('Clear the read ones', 'ntcClearRead()', 'secondary');
      acts ? acts.insertAdjacentHTML('beforeend', html) : box.insertAdjacentHTML('afterend', `<div class="actions">${html}</div>`);
    }
    if (acts && !acts.children.length) acts.remove();
  }
  /* The office can start a notice from its own bell (openNotices()). */
  if (side === 'office' && ntcMaySend()) mod.insertAdjacentHTML('beforeend', `<p class="ntc-sendlink"><button type="button" class="v2-link" id="ntc-bell-send" onclick="openNotices('office')">Send a notice to everyone</button></p>`);
}

/* ---------- Wiring ---------- */
OPS_SCREENS['of-notices'] = ntcPage;
{
  /* The bell. app-help.js draws the list; this adds the tabs after it. A fresh press of the bell starts on Unread. */
  const baseOpen = taOpenNotices;
  taOpenNotices = function () {
    if (!document.querySelector('.modal #ntc-tabs')) { NTC.tab = 'unread'; NTC.feedMax = 30; }
    const out = baseOpen.apply(this, arguments);
    try { ntcDress(); } catch (e) {}
    /* On the Notices page, "who has read it" follows what was just pressed in the bell. */
    if (S.page === 'of-notices' && document.querySelector('.modal #ntc-tabs')) render();
    return out;
  };
  /* Back button and the menu light for the Notices page. */
  const baseDetail = opsDetail;
  opsDetail = function (page) {
    return page === 'of-notices' ? (NTC.from === 'office' ? ['office', 'To do', 'Notices'] : ['of-settings', 'Settings', 'Notices']) : baseDetail(page);
  };
  /* Notices follow Office settings: read-only there can look, edit can send. */
  const baseSection = adSection;
  adSection = function (page = S.page) {
    return page === 'of-notices' ? 'settings' : baseSection(page);
  };
  /* Phone: no new row in the "More" list (older checks count its rows). The page is reached from Settings, or from the Office bell. */
  /* Settings: a card that opens the Notices page. Every draw also notes any new History line for the feed. */
  const baseRender = render;
  render = function () {
    const out = baseRender.apply(this, arguments);
    try { ntcScan(); } catch (e) {}
    if (document.querySelector('#app .ad-locked')) return out;
    if (S.page === 'of-settings' && !document.getElementById('ntc-set-link')) {
      const html = `<section class="card v2-order" id="ntc-set-link"><h2>Notices</h2><div class="sx-morelist"><button type="button" class="sx-morerow" data-set="of-notices" onclick="openNotices('of-settings')"><span><strong>Send a notice to everyone</strong><small>One message for the whole team, one side, or one lot. It shows in the bell.</small></span>${icon('arrow', 18)}</button></div></section>`;
      const notes = document.querySelector('#app .ops-notes');
      notes ? notes.insertAdjacentHTML('beforebegin', html) : document.getElementById('app')?.insertAdjacentHTML('beforeend', html);
    }
    return out;
  };
}
/* The sample orders finish loading with the page. History lines that show up after that are new ones. */
{
  const start = () => setTimeout(() => { try { ntcScan(); } catch (e) {} NTC.live = true; }, 60);
  document.readyState === 'complete' ? start() : addEventListener('load', start);
}
render();
