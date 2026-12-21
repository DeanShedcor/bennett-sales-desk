/* firefly-teach.js: Firefly as a teacher. Loaded last, after simple.js.

   What this adds on top of firefly.js (which stays as it was):
   - Three levels, asked once: "New to this", "I know the basics", "Just show me what is new".
   - Lessons grouped as one short course for each job on the job slider (simple.js).
   - Two ways to take a lesson: "Show me" (Firefly presses each control on the sample data while the
     person watches) and "Let me try" (Firefly lights the next control and waits).
     Show me never presses a step marked stop: it lights the button and says what it would do.
   - "What is this?": press anything and Firefly says what it does, without pressing it.
   - Read aloud (the browser's own voice), behind a switch that starts off.
   - Progress for each course, "Continue where I stopped", and one small offer the first time a
     person opens a screen that has a lesson.
   - ftSelfTest(): runs every lesson with no waiting and lists any control it could not find.
   Nothing here saves, sends, approves or deletes. */

const FT = { level: null, voice: false, done: {}, last: null, offered: {}, run: null, what: false, fast: false };
try { Object.assign(FT, JSON.parse(localStorage.getItem('firefly:teach') || '{}')); } catch (e) { /* private window */ }
FT.run = null; FT.what = false; FT.fast = false;
function ftSave() { try { localStorage.setItem('firefly:teach', JSON.stringify({ level: FT.level, voice: FT.voice, done: FT.done, last: FT.last, offered: FT.offered })); } catch (e) { /* nothing to keep */ } }
const FT_LEVELS = [['new', 'New to this', 'Every step, slowly, and why it matters.'], ['basics', 'I know the basics', 'The steps for each job, without the extras.'], ['whatsnew', 'Just show me what is new', 'Only the parts added this month.']];
const FT_REAL = typeof FF_AUTO === 'undefined' ? true : FF_AUTO; /* false under a test robot: the old Tours tab stays as it was */
const ftJob = () => (typeof SMP === 'object' ? SMP.job : 'super');
const ftCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ftPhone = () => innerWidth <= 680;

/* ---------- finding a control ---------- */
const ftVis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
const ftTxt = (e) => (e.innerText || e.value || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
const ftAll = (sel) => [...document.querySelectorAll(sel)].filter(ftVis);
/* a button or link by its words */
const fB = (re, scope = '#app') => () => ftAll(`${scope} button, ${scope} a, ${scope} summary`).find((e) => re.test(ftTxt(e))) || null;
const fM = (re) => fB(re, '.modal');
/* a heading's own box */
const fH = (re) => () => { const h = ftAll('#app h1, #app h2, #app h3, #app h4, .modal h2, .modal h3').find((e) => re.test(ftTxt(e))); return h ? h.closest('.panel, section, .card, article, details') || h : null; };
/* the smallest piece of the page with these words */
const fX = (re, scope = '#app') => () => ftAll(`${scope} *`).filter((e) => e.children.length < 4 && re.test(ftTxt(e))).pop() || null;
/* a menu choice, on a computer or a phone */
const fN = (key) => () => ftAll(`.topnav [data-nav="${key}"], .topnav [data-smp-nav="${key}"], .tabbar [data-nav="${key}"], .tabbar [data-smp-nav="${key}"]`)[0] || null;
const fQ = (sel) => () => ftAll(sel)[0] || null;
const fAny = (...fns) => () => { for (const f of fns) { const e = (typeof f === 'string' ? fQ(f) : f)(); if (e) return e; } return null; };
/* a report that may sit under "More" for the jobs */
const fR = (re) => { const f = () => { let b = fB(re, '#v2-rep-tabs')() || fB(re, '#smp-repmorelist')(); if (!b) { const m = fQ('#smp-repmore')(); if (m) { m.click(); b = fB(re, '#smp-repmorelist')() || fB(re, '#v2-rep-tabs')(); } } return b; }; f.fx = true; return f; };
const ftGet = (sel) => { try { return typeof sel === 'function' ? sel() : fQ(sel)(); } catch (e) { return null; } };
function ftBell() { const home = FF.home; FF.home = 'float'; try { taOpenNotices(); } finally { FF.home = home; } ffDraw(); }
const ftShut = () => { if (document.querySelector('.modal')) closeModal(); };

/* ---------- the lessons ----------
   fs(sel, title, text, extra): act 'press' | 'type' | 'pick' (default: just look);
   why = one more sentence for "New to this"; basic = a step only "New to this" gets;
   stop = light it and say what it would do, never press it; only = jobs that have this control;
   do = what to run in place of a plain press; after = tidy up once the step is over. */
const fs = (sel, title, text, x = {}) => ({ sel, title, text, ...x });
const fPress = { act: 'press' };
const JOBS_ONLY = ['sales', 'office', 'plant', 'logi', 'driver', 'owner'];
const FT_COMMON_STEPS = () => [
  fs('#smp-chip', 'Who is using the app', 'This tag shows the job you picked. Press it to go back to the job slider and pick another.', { only: JOBS_ONLY, why: 'Each job only sees its own screens, so there is less to learn.' }),
  fs(fAny('.topnav', '.tabbar', '#smp-planttabs'), 'Your menu', 'These are your screens. Press a name to open that screen.', { only: ['sales', 'office', 'plant', 'logi', 'owner', 'super'], basic: true, why: 'The one that is lit up is the screen you are on now.' }),
  fs('#aw-search', 'Search the whole app', 'Press the magnifying glass. Type a name, an order number or a job number.', { act: 'press', why: 'It looks in every screen you are allowed to open, so you do not have to hunt.' }),
  fs('.modal input', 'Type what you are looking for', 'I will type “Avery”. The matches show right under the box.', { act: 'type', value: 'Avery', after: ftShut }),
  fs('#ta-bell', 'The bell', 'The bell holds news for you. The number on it is how many you have not read.', { do: ftBell, act: 'press' }),
  fs('#ntc-tab-read', 'Read', 'News you have already seen moves here.', { act: 'press', basic: true }),
  fs('#ntc-tab-feed', 'Who did what', 'A list of who did what to which order, with the newest first.', { act: 'press', after: ftShut }),
  fs('#smp-menu', 'Menu', 'Answers and the way back to the job slider live in here.', { act: 'press', only: JOBS_ONLY, after: ftShut }),
  fs(() => (FF.home === 'bell' ? fQ('#ta-bell')() : fQ('#ff-bug')()), 'And this is me', 'Press me any time. Open Lessons to learn a screen, or press “What is this?” and then press anything you are unsure about.'),
];
const FT_LEAD_STEPS = (scope) => [
  fs(fQ('#app table'), 'Every lead', 'Each row is one person who asked about a building: their name, phone, lot and salesperson.', { why: 'A lead is someone who has not bought yet.' }),
  fs(fB(/^Add a lead$/), 'Add a lead', 'Press it to type in a new person.', fPress),
  fs('.modal input', 'A short form', 'Name, phone, email and what they want. A name that is already on the list is refused, so nobody is entered twice.', { after: ftShut }),
  fs('#app [data-lead]', 'Open a lead', 'Press a name to open that person.', fPress),
  fs('.modal select', 'Where it stands', 'Pick New, Talked to, Quote sent, Bought or Not buying. It saves as soon as you pick.', { after: ftShut }),
  ...(scope === 'office' ? [fs('#app .tbl-q input, #app input[type=search]', 'Search this list', 'Type a name or a town and only the matching rows stay.', { basic: true })] : []),
];
const FT_TABLE_START = () => go(ftJob() === 'owner' ? 'of-reports' : 'of-orders');
const FT_DRIVE_STEPS = [
  fs('.chiprow.ops-tabs', 'Pick the trailer', 'Each button is one trailer and its driver. Press yours.', { why: 'There is no sign-in yet, so the app cannot know which driver you are.' }),
  fs('.lg-run', 'Today’s load', 'The load, where it leaves from, how many buildings, and the miles.'),
  fs(fB(/Directions/), 'Directions', 'Opens a map to that stop.'),
  fs(fAny(fB(/^Arrived$/), fB(/^(Start|Unloaded|Delivered|Done)/)), 'One button for each stop', 'Press it when you get there. The office and the customer can then see where the building is.', { stop: true }),
  fs('#srq-askbtn', 'Ask for a repair', 'Saw something broken on a building? Press here to tell Logistics.', fPress),
  fs('#srq-find', 'Find the building', 'Type an order number, a serial number or a name. Logistics says yes or no, then picks the day.', { after: ftShut }),
];
const fGen = (id, jobs, name, about, keys, page, steps, x = {}) => ({ id, jobs, name, about, keys, page, start: () => go(page), steps, ...x });
const FT_LESSONS = [
  /* ---- everyone ---- */
  { id: 'way', jobs: ['sales', 'office', 'plant', 'logi', 'driver', 'owner'], n: true, name: 'Finding your way', about: 'Your menu, search, the bell, the Menu button and me.', keys: ['find my way', 'menu', 'search', 'bell', 'slider', 'job slider', 'change job', 'who is using', 'start', 'new here', 'basics', 'get around'], page: null, start: () => go(typeof smpJob === 'function' ? smpJob()[3] : 'home'), steps: FT_COMMON_STEPS() },

  /* ---- Sales ---- */
  fGen('s-home', ['sales'], 'Your home page', 'Start a sale, your leads and how the lot is selling.', ['home', 'sales home', 'start a sale'], 'home', [
    fs('.home-actions .primary, .hero .primary', 'Start a sale', 'Every sale starts with this button.', { why: 'It works for a building on the lot and for one built to order.' }),
    fs('.today', 'Today in four numbers', 'New leads, receipts to look at, buildings being built, and buildings on the lot. Press a number to open it.'),
    fs('#leads-panel', 'Incoming leads', 'People who asked about a building. Press one to call them or start their sale.'),
    fs('#ssl-home-link', 'Every lead at this lot', 'Opens the full list of leads for your lot.', { n: true }),
    fs('#smp-perf', 'How this lot is selling', 'A short strip of this month’s numbers. Press it to open the full page.', { only: ['sales'], n: true }),
  ]),
  fGen('s-lot', ['sales'], 'My lot', 'What is on the lot, and how to add or ask for a building.', ['my lot', 'lot', 'inventory', 'stock', 'add a building', 'restock', 'ask for more stock'], 'lot', [
    fs(fX(/total stock/i), 'Lot totals', 'Total stock, rental returns, buildings on the lot, and buildings being built.', { n: true }),
    fs(fAny('.lotcard', '.sp-lotrow'), 'One building', 'Each card is a building on your lot. Press it to see its page and start a sale on it.'),
    fs(fB(/Add a building we already have/), 'Add a building we already have', 'For a building sitting on the lot that is not in the app yet.', { act: 'press', n: true }),
    fs('.modal input, .modal select', 'A short form', 'Type the size and model. I will close this without adding anything.', { after: ftShut }),
    fs(fAny('#smp-restock', fN('stock')), 'Ask for more stock', 'Opens Restock, where you ask the plant to build a building for your lot.'),
  ]),
  { id: 's-finance', jobs: ['sales'], n: true, name: 'Cash, rent-to-own or finance', about: 'The Billing step of a sale, with the new Finance choice.', keys: ['finance', 'billing', 'sale type', 'rent to own', 'rent-to-own', 'cash', 'deposit', 'down payment', 'promo code'], page: null,
    start: () => { go('home'); begin('custom'); reviewCustomer = { firstName: 'Sam', lastName: 'Sample', email: 'sam@example.com', phone: '(843) 555-0100', same: true }; reviewBilling = null; openBilling(); },
    end: () => { ftShut(); go('home'); }, steps: [
      fs('#saleBilling [name=type]', 'Sale type', 'Three ways to buy: Cash purchase, Rent-to-own, or Finance. I will pick Finance.', { act: 'pick', value: 'Finance', why: 'With Finance, a finance company lends the customer the money and pays you for the building.' }),
      fs('#so2-fin-co', 'Finance company', 'Pick which finance company is lending the money. The list comes from the Office.'),
      fs('#saleBilling [name=deposit]', 'Money taken today', 'Type the down payment the customer gives you today. The usual amount is shown under the box.'),
      fs('#saleBilling [name=promo]', 'Promo code', 'If the customer has a code for money off, type it here and press “Use this code”.'),
      fs(fM(/^(Continue|Next|Save)/), 'Continue', 'This would move on to the last look before the order is made. I will stop here and close the box.', { stop: true }),
    ] },
  fGen('s-orders', ['sales'], 'Look up an order', 'Find an order, see where it stands, and ask for a repair.', ['orders', 'look up', 'order status', 'where is my order', 'repair', 'ask for a repair'], 'orders', [
    fs('#app input[type=search], #app .searchbox input, #app input[placeholder*="Search"]', 'Search', 'Type a customer’s name, an order number or a serial number.', { basic: true }),
    fs(fAny('#orderresults', '.sp-builds', '#app .panel'), 'One order', 'Each card is one order. The colored bar shows which step it is on and whose move it is.'),
    fs('#srq-askbtn', 'Ask for a repair', 'For a building that is already delivered and needs fixing.', { act: 'press', n: true }),
    fs('#srq-find', 'Find the building', 'Type the order number or the customer’s name, then say what is wrong. Logistics answers yes or no.', { n: true, after: ftShut }),
  ]),
  { id: 's-leads', jobs: ['sales'], n: true, name: 'Leads at your lot', about: 'See every lead, add one, and move it along.', keys: ['lead', 'leads', 'add a lead', 'follow up', 'where it stands'], page: 'leads', start: () => go('leads'), steps: FT_LEAD_STEPS('sales') },
  fGen('s-perf', ['sales'], 'How the lot is selling', 'Your numbers for the month.', ['performance', 'numbers', 'sales this month', 'how am i doing'], 'performance', [
    fs('#app h1', 'Performance', 'This page shows how the lot is doing this month.'),
    fs(fAny('#app .today', '#app .panel', '#app section'), 'Your numbers', 'Sales, money and leads for the month. Nothing here needs pressing. It is for reading.'),
  ]),

  /* ---- Office ---- */
  fGen('o-todo', ['office'], 'The office to-do list', 'What needs the office today, oldest first.', ['to do', 'todo', 'office', 'what needs', 'review'], 'office', [
    fs('.ops-tiles', 'Four counts', 'Orders to review, payments to confirm, buildings ready to release, and requests from the lots. Press a count to jump to it.'),
    fs('.to-summary', 'Alerts', 'Red means late. Press one to see what is overdue.'),
    fs('#of-list .ops-row', 'One order', 'The name, the building, the total and what is still owed.', { why: 'The oldest order is at the top, so start there.' }),
    fs('#of-list .ops-row .primary', 'Review', 'Opens that order so you can check it and approve it.'),
  ]),
  fGen('o-orders', ['office'], 'Every order', 'Tabs, labels, and what each row tells you.', ['orders', 'every order', 'labels', 'rush', 'order list'], 'of-orders', [
    fs('.chiprow.ops-tabs', 'Tabs', 'To review, On hold, Approved, Delivered, Cancelled. Press one to see only those orders.', { why: 'A tab is a way to see one group at a time.' }),
    fs('#of-orders .ops-row', 'One order', 'Name, order number, building, total and what is owed. Colored tags are labels, like Rush or Call before delivery.'),
    fs('#of-orders .ops-row .primary, #of-orders .ops-row button', 'Open it', 'Press to open the order’s own page.'),
  ]),
  { id: 'tables', jobs: ['office', 'owner'], n: true, name: 'Search, sort and Tools on a list', about: 'Show a list as a table, search it, sort it and export it.', keys: ['table', 'list', 'sort', 'columns', 'export', 'tools', 'rows on a page', 'spreadsheet', 'keep a column', 'pin'], page: null, start: FT_TABLE_START, end: () => { ftShut(); if (S.page === 'of-orders') fQ('#tbl-listbar [data-view=cards]')()?.click(); }, steps: [
    fs(fB(/^Table$/), 'Show as a table', 'Press Table to turn the list into rows and columns.', { act: 'press', only: ['office', 'super'], why: 'A table is easier to scan when there are many rows.' }),
    fs('#app .tbl-q input', 'Search this list', 'Type a word and only the rows with that word stay.'),
    fs('#app table th', 'Sort', 'Press a column’s name to sort by it. Press again to flip the order.', fPress),
    fs('#app .tbl-bar .smp-toolsbtn', 'Tools', 'Columns, Rows on a page and Export are inside Tools.', { act: 'press', only: JOBS_ONLY }),
    fs('#app .tbl-bar [data-tbl=cols]', 'Columns', 'Hide columns you do not need, or keep one column in place on the left or right.', fPress),
    fs('.modal [data-tbl=pin][data-side=l]', 'Keep a column in place', 'Pick a column here and it stays put while the rest of the table slides.', { after: ftShut }),
    fs(fAny('#app .tbl-bar [data-tbl=export]', fB(/^Export$/)), 'Export', 'Saves what you see as a file you can open in a spreadsheet.', { stop: true }),
  ] },
  { id: 'o-order', jobs: ['office'], n: true, name: 'One order, four tabs', about: 'Order, Money, Build and delivery, History.', keys: ['order page', 'approve', 'customer card', 'options and prices', '3d', 'pictures', 'history', 'notes', 'call', 'map'], page: 'of-order', start: () => { if (typeof SSO === 'object') SSO.tab = 'over'; if (typeof SMP === 'object') SMP.otab = 'order'; ofOpen('AA-20411'); }, end: () => { ftShut(); if (typeof SSO === 'object') SSO.tab = 'over'; if (typeof SMP === 'object') SMP.otab = 'order'; }, steps: [
    fs('.of-top', 'The top of the order', 'Its status, new or pre-owned, how it is paid, and the sale date.'),
    fs('#smp-otabs', 'Four tabs', 'Order, Money, Build and delivery, History. Each one shows one part of the order.', { only: ['office', 'owner'] }),
    fs('#sso-cust', 'The customer', 'Name, phone, email and addresses. Call, Email and the map button each work in one press.'),
    fs('#so2-lines', 'Options and prices', 'Every option with its price. “Included” means no extra charge. The last line is the total before tax.'),
    fs(fB(/^Money$/, '#smp-otabs'), 'Money', 'Press Money to see the price, the tax, payments and what is still owed.', { act: 'press', only: ['office', 'owner'] }),
    fs(fH(/^Money$/), 'The money box', 'The price, delivery, tax, what was paid and what is left.'),
    fs(fB(/^Build and delivery$/, '#smp-otabs'), 'Build and delivery', 'Press it to see who built it, the pictures and the files.', { act: 'press', only: ['office', 'owner'] }),
    fs('#so2-3d-open', '3D view', 'Press the first picture to see the building in 3D.', fPress),
    fs('.modal', 'Turn it around', 'Drag to turn it. The buttons zoom in and look inside.', { after: ftShut }),
    fs(fB(/^History/, '#smp-otabs'), 'History', 'Notes for the next person, and everything that has happened to the order.', { act: 'press', only: ['office', 'owner'] }),
    fs('.ops-bar', 'Approve or hold', 'This bar stays at the bottom. It tells you what is left before you can approve. Approving sends the order to the plant.', { stop: true }),
  ] },
  fGen('o-pay', ['office'], 'Payments', 'Confirm a payment and chase what is still owed.', ['payment', 'payments', 'confirm', 'owed', 'delivered and still owed', 'balance', 'record a payment'], 'of-pay', [
    fs('#app .ops-row', 'A payment to confirm', 'A lot wrote down this payment. You check it against the bank.'),
    fs(fB(/Confirm received/), 'Confirm received', 'Press it once the money is really there. I will not press it.', { stop: true }),
    fs('#ssm-owed', 'Delivered and still owed', 'Buildings already at the customer’s home that still have money due, split by who owes it.', { n: true }),
  ]),
  { id: 'o-req', jobs: ['office'], n: true, name: 'Requests from the lots', about: 'Change orders, stock orders and returns, on three tabs.', keys: ['request', 'requests', 'change order', 'stock order', 'returns', 'template', 'old order', 'confirm a stock order'], page: 'of-requests', start: () => { if (typeof SMP === 'object') SMP.req = 'change'; go('of-requests'); }, steps: [
    fs('#smp-reqtabs', 'Three tabs', 'Change orders, Stock orders and Returns. The number is how many are waiting.', { only: ['office', 'owner'] }),
    fs(fB(/Approve · to the plant/), 'Approve a change', 'A lot asked to change a building that is already ordered. Approve sends the change to the plant.', { stop: true }),
    fs(fAny(fB(/^Stock orders/, '#smp-reqtabs'), fB(/Open Stock orders/)), 'Stock orders', 'A lot asking for a building with no customer yet.', fPress),
    fs(fB(/Confirm · to the plant/), 'Confirm a stock order', 'Confirm sends it to the plant to build. You can also edit it, decline it, or save it as a template.', { stop: true }),
    fs(fB(/Start from an old order/), 'Start from an old order', 'Type an old order number to order the same building again.'),
    fs(fB(/Saved templates/), 'Saved templates', 'Buildings you order often. One press orders one again.'),
  ] },
  fGen('o-bills', ['office'], 'Company bills', 'Bills the company has to pay.', ['bill', 'bills', 'company bills', 'pay a bill'], 'of-bills', [
    fs('#app h1', 'Company bills', 'This is the list of bills the company owes.'),
    fs(fAny('#app .ops-row', '#app .panel', '#app table'), 'One bill', 'Who it is owed to, how much, and when it is due. Red means it is due soon.'),
  ]),
  { id: 'o-notice', jobs: ['office', 'owner'], n: true, name: 'Send a notice to everyone', about: 'One message to the whole team, and who has read it.', keys: ['notice', 'notices', 'message everyone', 'announcement', 'broadcast', 'tell everyone'], page: 'of-notices', start: () => go('of-notices'), end: ftShut, steps: [
    fs('#ntc-form', 'Send a notice', 'Write one message and pick who gets it.'),
    fs('#ntc-form [data-ntc-side]', 'Who gets it', 'Tick a job to send it to them. All ticked means everyone.', { why: 'A notice goes to a whole job, not to one person.' }),
    fs('#ntc-title', 'The title', 'A few words that say what it is about. I will type one.', { act: 'type', value: 'Lots close early on Friday' }),
    fs(fB(/Send the notice/), 'Send the notice', 'This would put the notice in the bell for every job you ticked. I will not send it.', { stop: true }),
    fs('#ntc-sent', 'Notices already sent', 'Each notice, who got it, and who has read it. “Take it back” pulls it out of every bell.'),
  ] },

  /* ---- Owner ---- */
  fGen('w-month', ['owner'], 'This month at a glance', 'Leads, sales, money and orders for the month.', ['this month', 'dashboard', 'month', 'numbers', 'how are we doing', 'digest'], 'of-dash', [
    fs('.today, .ops-tiles', 'Four numbers', 'Leads, sales, new customers and all customers. Press a number to see what is behind it.'),
    fs(fB(/^Last month/), 'Last month', 'Press to look at last month.', fPress),
    fs(fB(/^This month/), 'This month', 'And back again.', fPress),
    fs('#ssm-strip', 'Open orders in dollars', 'New builds, lot sales and the total for orders that are not delivered yet.', { only: ['owner'] }),
    fs(fAny('.rpt-charts', '#app svg', '#app canvas'), 'Orders each day', 'One bar for each day. A taller bar means more orders came in.'),
  ]),
  { id: 'w-reports', jobs: ['owner'], n: true, name: 'The nine reports', about: 'What each report shows, and where to find it.', keys: ['report', 'reports', 'sales report', 'sales tax', 'commission', 'stock report', 'plant report', 'deliveries report', 'lot totals', 'money report', 'payments report'], page: 'of-reports', start: () => go('of-reports'), steps: [
    fs('#v2-rep-tabs', 'Pick a report', 'Each button is one report.', { why: 'The four you will use most are in front. The rest are under More.' }),
    fs('.v2-filters', 'Narrow it down', 'Pick a lot, a salesperson, dates and more. The report follows what you pick.'),
    fs('#v2-stats', 'The totals', 'The big numbers for what is showing.'),
    fs(fR(/^(Money|Payments)$/), 'Money', 'Every payment and who took it, with charts by order type, way to buy and way paid.', fPress),
    fs(fR(/^Stock$/), 'Stock', 'Every stock building, where it is and what it is worth, with a chart by year.', fPress),
    fs(fR(/^Deliveries$/), 'Deliveries', 'Every building on every load, the miles, the driver and the order dollars.', fPress),
    fs(fR(/^Sales tax$/), 'Sales tax', 'Tax by state for the month.', fPress),
    fs(fR(/^Dealer commission$/), 'Dealer commission', 'What each lot earned, with a sheet you can print.', fPress),
    fs(fR(/^Monthly, per dealer$/), 'Monthly, per dealer', 'One lot’s sales for one month, ready to print.', fPress),
    fs(fR(/^Plant$/), 'Plant', 'What the plant is building and how many it finished each week.', fPress),
    fs(fR(/^Lot totals$/), 'Lot totals', 'Every lot, with this month next to last month.', fPress),
    fs(fR(/^(Sales|Sales report)$/), 'Back to Sales', 'The sales report lists every order with its dates and totals.', fPress),
  ] },
  { id: 'w-settings', jobs: ['owner'], n: true, name: 'Settings in four boxes', about: 'Money, People, Locations and Messages.', keys: ['settings', 'set up', 'setup', 'where is', 'change a setting'], page: 'of-settings', start: () => (typeof smpSettings === 'function' && smpOn() ? smpSettings() : go('of-settings')), steps: [
    fs(fAny('#smp-setboxes', '#app .pagehead'), 'Settings', 'Everything you can set up is here, sorted into boxes.'),
    fs(fAny(fH(/^Money$/), fB(/Model pricing/)), 'Money', 'Prices, fees, promo codes, the rent-to-own and finance companies, and sale rules.'),
    fs(fAny(fH(/^People$/), fB(/Users and permissions/)), 'People', 'Who can use the app, salespeople, customers, leads, drivers and dispatchers.'),
    fs(fAny(fH(/^(Locations|Places)$/), fB(/Lots and plants/)), 'Locations', 'Your lots and your plant.'),
    fs(fAny(fH(/^Messages$/), fB(/Customer emails/)), 'Messages', 'Customer emails, notices to the team, labels and sign-off sheets.'),
  ] },
  fGen('w-prices', ['owner'], 'Prices and fees', 'Building prices, the fuel surcharge and delivery.', ['price', 'prices', 'pricing', 'fee', 'fees', 'fuel surcharge', 'delivery charge', 'model pricing'], 'of-prices', [
    fs('#app h1', 'Model pricing', 'Every model and size with its price.'),
    fs(fAny('#app .ad-grid input', '#app input[type=number]', '#app input'), 'One price', 'Each box is the price for one size. Change the number to change the price.', { why: 'A new price does not go live until you publish it.' }),
    fs(fAny(fB(/Draft and publish/), fB(/Publish|Add to the draft/)), 'Publish', 'Nothing changes for the lots until you press this and pick the day it starts.', { stop: true }),
  ]),
  fGen('w-promo', ['owner'], 'Promo codes', 'Codes that give a customer money off.', ['promo', 'promo code', 'coupon', 'discount code', 'money off'], 'of-set-promo', [
    fs('#app h1', 'Promo codes', 'A code gives a customer money off. The salesperson types it on the Billing step of a sale.'),
    fs(fAny('#app table', '#app .ops-row', '#app .panel'), 'Your codes', 'Each code, how much it takes off, and its rules. SPRING250, LOT5 and FALL100 are made-up samples.'),
    fs(fAny(fB(/Add a (promo )?code|New code/), '#app .primary'), 'Add a code', 'Make a new code and set when it works. I will not add one.', { stop: true }),
  ], { n: true }),
  fGen('w-labels', ['owner'], 'Labels', 'Colored tags for orders, and who can see each one.', ['label', 'labels', 'tag', 'tags', 'rush'], 'of-set-labels', [
    fs('#app h1', 'Labels', 'A label is a colored tag you put on an order, like Rush or Call before delivery.'),
    fs(fAny('#app table', '#app .ops-row', '#app .panel'), 'Your labels', 'For each one you choose whether the salesperson, the plant and the driver can see it.'),
    fs(fAny(fB(/Add a label|New label/), '#app .primary'), 'Add a label', 'Make a new one and pick its color. I will not add one.', { stop: true }),
  ], { n: true }),
  fGen('w-emails', ['owner'], 'Customer emails', 'The four emails a customer gets.', ['email', 'emails', 'customer email', 'message to customer'], 'of-set-email', [
    fs('#app h1', 'Customer emails', 'A customer gets up to four emails as the order moves along.'),
    fs(fAny('#app input[type=checkbox]', '#app .panel', '#app .ops-row'), 'A switch for each', 'Turn an email on or off, and read what it says.', { why: 'This preview shows the emails. It does not send real email yet.' }),
  ], { n: true }),
  fGen('w-rules', ['owner'], 'Sale and lot rules', 'Signing at delivery, items on every sale, and rules for each lot.', ['rule', 'rules', 'sign at delivery', 'signature', 'lot rules', 'always added'], 'of-set-rules', [
    fs('#app h1', 'Sale and lot rules', 'The rules the app follows by itself.'),
    fs(fAny('#app .panel', '#app section'), 'Signing at delivery', 'The customer must sign at delivery. If they cannot, the driver types why.'),
    fs(fAny('#app input[type=checkbox]', '#app select', '#app input'), 'Switches', 'Each switch or box is one rule. Change it and every lot follows it.'),
  ], { n: true }),
  fGen('w-sheets', ['owner'], 'Sign-off sheets', 'The questions a customer answers before they sign.', ['sign-off', 'sign off', 'sheet', 'questions', 'delivery questions', 'repair questions'], 'of-set-sheets', [
    fs('#app h1', 'Sign-off sheets', 'You write the questions the customer answers before they sign.'),
    fs(fAny('#app .panel', '#app section'), 'Two sets', 'One set of questions for deliveries and one for repairs.'),
    fs(fAny(fB(/Add a question/), '#app .primary', '#app button.secondary'), 'Add a question', 'Type a new question for the customer. I will not add one.', { stop: true }),
  ], { n: true }),
  fGen('w-ask', ['owner'], 'Who may ask for a repair', 'Five switches for five kinds of people.', ['who may ask', 'repair button', 'ask for a repair setting'], 'of-set-repair-ask', [
    fs('#app h1', 'Who may ask for a repair', 'Pick which kinds of people get an “Ask for a repair” button on their own screen.'),
    fs('#app input[type=checkbox]', 'Five switches', 'Salespeople, lot managers, drivers, dispatchers and plant people. Untick one and that group loses the button.'),
  ], { n: true }),
  fGen('w-users', ['owner'], 'People and what they can do', 'Add a person and choose what they can open.', ['user', 'users', 'people', 'permission', 'permissions', 'add a person', 'access', 'remove a person'], 'of-users', [
    fs('#app h1', 'Users and permissions', 'Everyone who can use the app.'),
    fs('#app .ops-row', 'One person', 'Their name, their job, and which lots they can see. Press to change what they may open.'),
    fs(fB(/Add a person/), 'Add a person', 'Press to add someone new.', fPress),
    fs('.modal input', 'Their details', 'A name, an email and a job. I will close this without adding anyone.', { after: ftShut }),
  ]),
  fGen('w-reps', ['owner'], 'Salespeople', 'Each person’s lots, leads and sales.', ['salespeople', 'salesperson', 'sales rep', 'reps'], 'of-reps', [
    fs('#app table, #app .ops-row', 'Everyone who sells', 'Each person’s lots, leads, sales and money for the month.'),
    fs('#app tbody button, #app .ops-row button', 'Open one', 'Press a name to see that person’s page.'),
  ], { n: true }),
  fGen('w-custs', ['owner'], 'Customers', 'Every customer, and how to edit one.', ['customer', 'customers', 'edit a customer', 'customer page'], 'of-custs', [
    fs('#app table', 'Every customer', 'Each person once, with their orders and what they still owe.'),
    fs('#app [data-cust]', 'Open a customer', 'Press a name.', fPress),
    fs('#ppl-cust-who', 'About this customer', 'Phone, email, address, salesperson and where they stand.'),
    fs('#ssl-cust-edit', 'Edit', 'Press Edit to change their details. The change goes onto every one of their orders.', fPress),
    fs('.modal input', 'Their details', 'I will close this without changing anything.', { after: ftShut }),
  ], { n: true }),
  fGen('w-cos', ['owner'], 'Rent-to-own and finance companies', 'Contracts, details and what each one owes you.', ['rent-to-own company', 'finance company', 'rto', 'companies', 'contract'], 'of-cos', [
    fs('#app table, #app .ops-row', 'The companies', 'Each rent-to-own or finance company you work with, and what it still owes you.'),
    fs('#app tbody button, #app .ops-row button', 'Open one', 'Press a name to see its contracts and its lots.'),
  ], { n: true }),
  { id: 'w-leads', jobs: ['owner'], n: true, name: 'Leads at every lot', about: 'Who asked, who has them, and where each one stands.', keys: ['lead', 'leads', 'all leads', 'add a lead'], page: 'of-leads', start: () => go('of-leads'), end: ftShut, steps: FT_LEAD_STEPS('office') },
  { id: 'w-places', jobs: ['owner'], n: true, name: 'Lots and plants', about: 'Add a lot, change it, turn it off, and see the plant’s crew.', keys: ['lot', 'lots', 'add a lot', 'plant', 'plants', 'crew', 'turn a lot off', 'location', 'locations'], page: 'of-places', start: () => go('of-places'), end: ftShut, steps: [
    fs('#app table', 'Every lot and plant', 'One row for each. The counts on top open the drivers and dispatchers lists.'),
    fs('#plc-add-lot', 'Add a lot', 'Press to add a new lot.', fPress),
    fs('.modal input', 'A town and a street', 'Those two are a must. I will close this without adding a lot.', { after: ftShut }),
    fs('#app [data-lot]', 'Open a lot', 'Press a lot’s name.', fPress),
    fs('#plc-lot-edit', 'Change details', 'Fix a phone, an email or an address.'),
    fs('#plc-lot-off', 'Turn this lot off', 'Marks the lot as turned off. It keeps its orders and buildings. I will not press it.', { stop: true, after: () => go('of-places') }),
    fs('#app [data-plant]', 'Open the plant', 'Press the plant’s name.', fPress),
    fs(fH(/^Crew$/), 'Crew', 'Builders, painters and roofers. The names you pick on an order come from these lists.'),
  ] },
  fGen('w-drivers', ['owner'], 'Drivers and dispatchers', 'Two lists, and how to add to them.', ['driver', 'drivers', 'dispatcher', 'dispatchers', 'add a driver'], 'of-drivers', [
    fs('#app table', 'Every driver', 'Name, email, phone and their usual trailer.'),
    fs('#plc-add-driver', 'Add a driver', 'Press to add one.', fPress),
    fs('.modal input', 'Their details', 'Tick “They can sign in” to invite them. I will close this without adding anyone.', { after: () => { ftShut(); go('of-dispatchers'); } }),
    fs('#plc-add-dispatcher', 'Dispatchers', 'The people who plan the loads. The dispatcher picked on an order comes from this list.'),
  ], { n: true }),

  /* ---- Plant ---- */
  { id: 'p-board', jobs: ['plant'], name: 'The build board', about: 'What to build next, and how a building moves along.', keys: ['board', 'build', 'production', 'what to build', 'plant board', 'units', 'all buildings'], page: 'prod', start: () => { if (typeof SMP === 'object') SMP.plantView = 'board'; go('prod'); }, steps: [
    fs('#smp-planttabs', 'Two tabs', 'Building is the work on the floor. Checking is quality control.', { only: ['plant'], n: true }),
    fs(fAny(fX(/Not started yet/), '.pp-board'), 'Counts', 'How many are not started, being built, at the check, and finished. Press one to see only those.'),
    fs(fAny('.pp-board .pp-col', '.pp-board'), 'The board', 'Each column is one build step. A building moves left to right as the work gets done.', { why: 'The oldest building is at the top of each column.' }),
    fs(fAny('.pp-board article', '.pp-board .pp-card', '.pp-board button'), 'One building', 'Its size, model and who built, painted and roofed it. Press it to open its page and move it to the next step.'),
    fs(fAny(fB(/^List$/, '#smp-plantbar'), fN('pr-list')), 'Board or List', 'The same buildings as a list you can search.', { n: true }),
    fs('#srq-askbtn', 'Ask for a repair', 'For a building that has left the plant and needs fixing.', { n: true }),
  ] },
  { id: 'p-qc', jobs: ['plant'], name: 'Checking a building', about: 'Quality control: inspect, rework and sign off.', keys: ['qc', 'quality', 'check', 'inspect', 'inspection', 'rework', 'sign-off', 'sign off', 'change orders'], page: 'qc', start: () => go('qc'), steps: [
    fs(fAny('#qs-tabs', '.today', '.ops-tiles'), 'One row of tabs', 'To check, Rework and Final sign-off, each with a count. More holds On hold, Ready to ship, the Report and Change orders.'),
    fs(fAny('.qc-floor', '#app .qc-card', '#app article'), 'Buildings to check', 'Each row is a building waiting for its check. The one that has waited longest is first. Press the small picture to make it bigger.'),
    fs(fAny(fB(/Check the next building|Inspect next/), '#app .primary'), 'Check the next one', 'Opens the questions for the building that has waited longest.', { stop: true }),
    fs(fAny(fB(/^Rework/, '#qs-tabs'), fB(/^Rework/, '#smp-qcsub'), fN('qc-rework')), 'Rework', 'Buildings that failed a check and went back to be fixed.', fPress),
    fs(fAny(fB(/sign-off/i, '#qs-tabs'), fB(/^Final sign-off/, '#smp-qcsub'), fN('qc-signoff')), 'Final sign-off', 'The last check before a building can ship.', fPress),
    fs(fAny('#qs-morebtn', fB(/^Change orders/, '#smp-qcsub'), fN('qc-changes')), 'More', 'On hold, Ready to ship, the Report and Change orders are in here. Change orders are changes the office approved. The plant says “got it” there.'),
  ] },

  /* ---- Logistics ---- */
  { id: 'l-dispatch', jobs: ['logi'], name: 'Dispatch', about: 'What has to move, and every load.', keys: ['dispatch', 'load', 'loads', 'build a load', 'what has to move', 'plan a load'], page: 'logi', start: () => go('logi'), steps: [
    fs('.ops-tiles', 'Four counts', 'Buildings ready at the plant, at a lot for home delivery, loads planned, and loads on the road.'),
    fs(fB(/Build a load/), 'Build a load', 'Pick buildings and a trailer to make a load.', { stop: true }),
    fs(fAny('#app .ops-row', '#app article'), 'A planned load', 'The trailer, the day, and each building on it.'),
    fs(fAny(fB(/^Every load/, '#smp-lgtabs'), fN('lg-loads')), 'Every load', 'All loads: planned, scheduled, on the road and delivered.', { act: 'press', n: true }),
    fs(fAny('#app .ops-row', '#app article'), 'One load', 'Press Open to see its stops and its checks.'),
  ] },
  { id: 'l-drive', jobs: ['logi'], name: 'Driver’s day', about: 'What one driver sees on the road.', keys: ['driver', 'drivers day', 'driver’s day', 'stops', 'arrived', 'directions'], page: 'lg-drive', start: () => go('lg-drive'), end: ftShut, steps: FT_DRIVE_STEPS },
  { id: 'l-service', jobs: ['logi'], n: true, name: 'Service jobs', about: 'Repairs and cleanouts: the map, adding a job, and job details.', keys: ['service', 'repair', 'repairs', 'cleanout', 'service map', 'map', 'add a repair', 'job details', 'website repair', 'warranty'], page: 'lg-service', start: () => go('lg-service'), end: ftShut, steps: [
    fs('#srp-tiles', 'Counts', 'Open repairs, cleanouts, jobs waiting for approval, in progress and finished. Press one to see only those.'),
    fs('#srq-mapbtn', 'Show the map', 'Puts the jobs on a rough map.', fPress),
    fs(fX(/Jobs on the map/), 'Jobs on the map', 'Each numbered dot is a lot with jobs near it. Press a dot to see only those jobs.', { after: () => fQ('#srq-mapbtn')()?.click() }),
    fs(fB(/Add a repair or cleanout/), 'Add a repair or cleanout', 'Press to add a job.', fPress),
    fs('#srq-find', 'Find the building', 'I will type “avery”. Matches show under the box.', { act: 'type', value: 'avery' }),
    fs('.modal .srq-hit', 'Press the match', 'The box fills in the customer, the building and the address by itself.', fPress),
    fs(fM(/^Add the job$/), 'Add the job', 'This would add the job to the list. I will stop here and close the box.', { stop: true, after: ftShut }),
    fs('.chiprow.ops-tabs', 'Four steps', 'To review, To schedule, Scheduled and Finished. A request from the website waits under To review.'),
    fs('#tbl-listbar .tbl-seg', 'List or Table', 'Show the jobs as cards or as rows and columns. Tools holds Export.', { n: true }),
    fs(fB(/^Job details$/), 'Job details', 'Press to say who pays and who caused it.', fPress),
    fs('.modal select', 'Who pays', 'Warranty, the customer, the rent-to-own company and more.', { after: ftShut }),
  ] },
  { id: 'l-setup', jobs: ['logi'], name: 'Setup: trailers, locations, calendar', about: 'The things you set up once and check now and then.', keys: ['setup', 'trailer', 'trailers', 'locations', 'calendar', 'add a trailer', 'hauler'], page: 'lg-fleet', start: () => go('lg-fleet'), end: ftShut, steps: [
    fs('#smp-setuptabs', 'Three tabs', 'Trailers, Locations and Calendar.', { only: ['logi'], n: true }),
    fs(fAny('.lg-addrig', fB(/Add a trailer/)), 'Add a trailer', 'A new trailer, its length and its usual driver.', { stop: true }),
    fs(fAny(fB(/^Locations/, '#smp-setuptabs'), fN('lg-places')), 'Locations', 'Every lot and plant, with the miles between them.', fPress),
    fs(fAny('#app svg', '#app .panel'), 'The map', 'A rough map of the lots. Press a lot to see its buildings.'),
    fs(fAny(fB(/^Calendar/, '#smp-setuptabs'), fN('lg-cal')), 'Calendar', 'Loads and service jobs by day.', fPress),
  ] },

  /* ---- Driver ---- */
  { id: 'd-day', jobs: ['driver'], name: 'Your day', about: 'Your load, each stop, and one button at a time.', keys: ['my day', 'driver', 'load', 'stops', 'arrived', 'directions', 'repair', 'ask for a repair'], page: 'lg-drive', start: () => go('lg-drive'), end: ftShut, steps: FT_DRIVE_STEPS },
];
const ftLesson = (id) => FT_LESSONS.find((l) => l.id === id);
const FT_COURSE_NAME = { sales: 'Sales', office: 'Office', plant: 'Plant', logi: 'Logistics', driver: 'Driver', owner: 'Owner' };
const ftJobsShown = () => (ftJob() === 'super' ? Object.keys(FT_COURSE_NAME) : [ftJob()]);
const ftMine = (l, job) => l.jobs.includes(job);
/* the lessons of one course, at the level picked */
function ftCourse(job, level = FT.level || 'new') { return FT_LESSONS.filter((l) => ftMine(l, job) && (level !== 'whatsnew' || l.n || l.steps.some((x) => x.n))); }
function ftSteps(l, level = FT.level || 'new', job = ftJob()) {
  return l.steps.filter((x) => (!x.only || x.only.includes(job)) && (level === 'new' || !x.basic) && (level !== 'whatsnew' || l.n || x.n || x.act));
}
const ftKey = (l, job) => (l.jobs.length > 1 ? job + ':' + l.id : l.id);
const ftDoneIn = (job) => ftCourse(job).filter((l) => FT.done[ftKey(l, job)]).length;

/* ---------- voice ---------- */
function ftSpeak(text) {
  try {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    if (!FT.voice || FT.fast || !text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.rate = FT.level === 'new' ? 0.92 : 1;
    speechSynthesis.speak(u);
  } catch (e) { /* no voice on this browser */ }
}
function ftSetVoice(on) { FT.voice = !!on; ftSave(); if (!on) ftSpeak(''); else ftSpeak('I will read each step out loud.'); ffDraw(); }
function ftSetLevel(v) {
  FT.level = v; ftSave();
  const then = FT.then; FT.then = null;
  if (FF.view === 'level') FF.view = 'catalog';
  if (then) return then();
  ffDraw();
}

/* ---------- running a lesson ---------- */
const ftSleep = (ms) => new Promise((r) => setTimeout(r, FT.fast ? 0 : ms));
async function ftWait(sel, ms) {
  const t0 = Date.now();
  for (;;) {
    const el = ftGet(sel);
    if (el) return el;
    if (Date.now() - t0 > ms) return null;
    await new Promise((r) => setTimeout(r, FT.fast ? 40 : 120));
  }
}
async function ftHold(ms, run) {
  const t0 = Date.now(); let held = 0;
  while (Date.now() - t0 - held < ms) {
    if (FT.run !== run) return false;
    if (run.skip) { run.skip = false; return true; }
    await new Promise((r) => setTimeout(r, 80));
    if (run.paused) held += 80;
  }
  return FT.run === run;
}
function ftAct(st, el) {
  if (st.do) return st.do(el);
  if (st.act === 'press') return el.click();
  if (st.act === 'pick') { el.value = st.value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (st.act === 'type') { el.focus(); el.value = st.value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('keyup', { bubbles: true })); }
}
function ftStart(id, mode = 'show', from = 0) {
  const l = ftLesson(id);
  if (!l) return;
  if (!FT.level && !FT.fast) { FT.then = () => ftStart(id, mode, from); FF.view = 'level'; FF.open = true; return ffDraw(); }
  if (FF.tour) ffTourEnd(false);
  ftStop(true);
  ftWhat(false);
  FF.open = false; document.getElementById('ft-offer')?.remove(); document.getElementById('ff-welcome')?.remove();
  ftShut();
  if (typeof taCloseAnswers === 'function') try { taCloseAnswers(); } catch (e) { /* not open */ }
  const job = ftJob(), run = { id, mode, i: 0, steps: ftSteps(l, FT.level || 'new', job), missing: [], paused: false, job };
  FT.run = run;
  try { l.start(); } catch (e) { /* the screen is not open to this job */ }
  window.scrollTo(0, 0);
  ffDraw();
  return ftLoop(run, from);
}
async function ftLoop(run, from) {
  const l = ftLesson(run.id);
  await ftSleep(350);
  for (let i = from; i < run.steps.length; i++) {
    if (FT.run !== run) return run;
    const st = run.steps[i];
    run.i = i; run.el = null; run.note = '';
    if (!FT.fast) { FT.last = { id: run.id, i, mode: run.mode, job: run.job }; ftSave(); }
    const el = await ftWait(st.sel, FT.fast ? 900 : 2600);
    if (FT.run !== run) return run;
    if (!el) {
      run.missing.push(st.title);
      run.note = 'I can’t find this one on your screen, so I’ll skip it.';
      ftCard(run, st, null);
      if (!FT.fast) await ftHold(1700, run);
      if (st.after) try { st.after(); } catch (e) { /* nothing to tidy */ }
      continue;
    }
    run.el = el;
    if (!FT.fast) { ftBring(el); ftCard(run, st, el); ftSpeak(st.title + '. ' + ftWords(st)); }
    if (run.mode === 'show' || FT.fast) {
      if (!(await ftHold(ftRead(st), run)) && !FT.fast) return run;
      if (st.act && !st.stop) { try { ftAct(st, el); } catch (e) { /* the control did nothing */ } await ftSleep(650); }
    } else {
      await ftTryStep(run, st, el);
      if (FT.run !== run) return run;
      await ftSleep(320);
    }
    if (st.after) { try { st.after(); } catch (e) { /* nothing to tidy */ } await ftSleep(250); }
  }
  if (FT.run !== run) return run;
  try { (l.end || (() => {}))(); } catch (e) { /* nothing to tidy */ }
  ftShut();
  ftFinish(run);
  return run;
}
const ftWords = (st) => st.text + (FT.level === 'new' && st.why ? ' ' + st.why : '') + (st.stop ? '' : '');
const ftRead = (st) => (FT.fast ? 0 : Math.max(2600, ftWords(st).length * (FT.level === 'new' ? 62 : 48)) * (FF.speed === 'calm' ? 1.25 : FF.speed === 'lively' ? 0.8 : 1));
/* "Let me try": wait for the person to press the real control, or Next. */
function ftTryStep(run, st, el) {
  return new Promise((done) => {
    const off = () => { document.removeEventListener('click', on, true); document.removeEventListener('change', on, true); clearInterval(watch); };
    const next = () => { off(); done(); };
    const on = (e) => {
      if (FT.run !== run) return next();
      if (e.target.closest && e.target.closest('#ff-root')) return;
      const now = ftGet(st.sel) || el;
      if (now && now.contains(e.target) && (e.type === 'click' ? st.act === 'press' : st.act === 'pick')) setTimeout(next, 60);
    };
    const watch = setInterval(() => { if (FT.run !== run || run.skip) { run.skip = false; next(); } }, 120);
    document.addEventListener('click', on, true);
    document.addEventListener('change', on, true);
  });
}
function ftBring(el) {
  const r = el.getBoundingClientRect(), vh = innerHeight, room = vh - (ftPhone() ? 250 : 220);
  let fixed = false;
  for (let e = el; e && e !== document.body; e = e.parentElement) if (/fixed|sticky/.test(getComputedStyle(e).position)) fixed = true;
  if (fixed) { if (el.closest('.modal')) el.scrollIntoView({ block: 'center', behavior: 'auto' }); return; }
  if (r.top < 90 || r.bottom > room) window.scrollBy({ top: r.top - Math.max(90, Math.min(160, room - r.height)), behavior: ftCalm() || FT.fast ? 'auto' : 'smooth' });
}
function ftCard(run, st, el) {
  if (FT.fast) return;
  const root = document.getElementById('ff-root'), l = ftLesson(run.id);
  if (!document.getElementById('ft-ring')) root.insertAdjacentHTML('beforeend', '<div class="ft-ring" id="ft-ring"></div><section class="ft-card" id="ft-card" role="dialog" aria-live="polite"></section>');
  const last = run.i + 1 === run.steps.length, show = run.mode === 'show';
  const doing = st.stop ? 'I will not press this one.' : show ? (st.act === 'press' ? 'Watch: I’ll press it.' : st.act === 'type' ? 'Watch: I’ll type it.' : st.act === 'pick' ? 'Watch: I’ll pick it.' : '') : st.act === 'press' ? 'Your turn: press it.' : st.act === 'pick' ? 'Your turn: pick one.' : st.act === 'type' ? 'Your turn: type in the box, then press Next.' : '';
  document.getElementById('ft-card').innerHTML = `<small>${show ? 'Show me' : 'Let me try'} · ${esc(l.name)}</small><b>${esc(st.title)}</b><p>${esc(ftWords(st))}</p>${run.note ? `<p class="ft-note">${esc(run.note)}</p>` : doing ? `<p class="ft-do${st.stop ? ' stop' : ''}">${doing}</p>` : ''}
    <div class="ff-row"><span class="ff-of">${run.i + 1} of ${run.steps.length}</span>${ffBtn('Stop', 'ftStop()', 'ff-ghost')}${show ? ffBtn(run.paused ? 'Go on' : 'Pause', 'ftPause()', 'ff-ghost') : ''}${ffBtn(last ? 'Finish' : 'Next', 'ftNext()')}</div>`;
  ftPlaceCard();
}
function ftPlaceCard() {
  const run = FT.run, ring = document.getElementById('ft-ring'), card = document.getElementById('ft-card');
  if (!run || !ring || !card) return;
  const el = run.el && run.el.isConnected && ftVis(run.el) ? run.el : null;
  const vw = innerWidth, vh = innerHeight, cw = Math.min(360, vw - 20), ch = card.offsetHeight || 180;
  if (!el) { ring.style.display = 'none'; card.style.cssText = `left:${Math.round((vw - cw) / 2)}px;top:${Math.round(Math.max(70, vh - ch - 16))}px;width:${cw}px`; return; }
  const r = el.getBoundingClientRect(), pad = 6, top0 = Math.max(4, r.top - pad), h = Math.min(r.height + pad * 2, vh - 8 - top0);
  ring.style.cssText = `display:block;left:${Math.max(4, r.left - pad)}px;top:${top0}px;width:${Math.min(vw - 8, r.width + pad * 2)}px;height:${Math.max(20, h)}px`;
  const bottom = top0 + h, below = bottom + 12, above = top0 - 12 - ch;
  /* under the control if it fits, else over it, else whichever side of the screen the control is not on */
  let top = below + ch <= vh - 8 ? below : above >= 64 ? above : null, left = Math.min(vw - cw - 10, Math.max(10, r.left));
  if (top === null) {
    /* a tall control: sit beside it if there is room, else on the far edge of the screen from its top */
    const side = r.right + 14 + cw <= vw - 8 ? r.right + 14 : r.left - 14 - cw >= 8 ? r.left - 14 - cw : null;
    if (side !== null && !ftPhone()) { left = side; top = Math.max(70, Math.min(vh - ch - 10, r.top)); }
    else top = top0 > 64 + ch ? 64 : vh - ch - 8;
  }
  card.style.cssText = `left:${left}px;top:${Math.round(top)}px;width:${cw}px`;
  if (FF.home !== 'bell' && document.getElementById('ff-bug')) ffBugTo(Math.min(vw - 60, Math.max(8, r.right - 10)), Math.max(60, Math.min(vh - 60, r.top - 36)));
}
setInterval(ftPlaceCard, 220);
function ftNext() { if (FT.run) { FT.run.paused = false; FT.run.skip = true; } }
function ftPause() { const run = FT.run; if (!run) return; run.paused = !run.paused; if (run.paused) ftSpeak(''); const st = run.steps[run.i]; if (st) ftCard(run, st, run.el); }
function ftStop(quiet) {
  const run = FT.run;
  FT.run = null;
  document.getElementById('ft-ring')?.remove(); document.getElementById('ft-card')?.remove();
  ftSpeak('');
  if (!run) return;
  const l = ftLesson(run.id);
  try { (l.end || (() => {}))(); } catch (e) { /* nothing to tidy */ }
  ftShut();
  if (typeof ffHome === 'function') ffHome();
  if (!quiet) ffDraw();
}
function ftFinish(run) {
  const l = ftLesson(run.id);
  FT.run = null;
  document.getElementById('ft-ring')?.remove(); document.getElementById('ft-card')?.remove();
  if (FT.fast) return;
  FT.done[ftKey(l, run.job)] = true; FT.last = null; ftSave();
  ffHome(); ffBurst();
  const course = ftCourse(run.job), left = course.filter((x) => !FT.done[ftKey(x, run.job)]);
  const skipped = run.missing.length ? ` I skipped ${run.missing.length} step${run.missing.length === 1 ? '' : 's'} I could not find on this screen.` : '';
  FF.answer = { title: `Done: ${l.name}`, text: (left.length ? `${course.length - left.length} of ${course.length} ${FT_COURSE_NAME[run.job] || ''} lessons finished. Next: ${left[0].name}.` : `That was the last ${FT_COURSE_NAME[run.job] || ''} lesson. You have seen every screen for this job.`) + skipped, lesson: left[0]?.id, cheer: true };
  FF.view = 'main'; FF.open = true;
  ftSpeak('Done. ' + l.name);
  ffDraw();
}
function ftContinue() { const p = FT.last; if (p && ftLesson(p.id)) ftStart(p.id, p.mode, p.i); }

/* ---------- self-test: every lesson, no waiting ---------- */
async function ftSelfTest(jobs) {
  const out = { lessons: 0, steps: 0, missing: [], perJob: {} }, was = { fast: FT.fast, level: FT.level, job: ftJob(), page: S.page };
  FT.fast = true; FT.level = 'new';
  for (const job of jobs || [...Object.keys(FT_COURSE_NAME), 'super']) {
    if (typeof smpSet === 'function') { smpSet(job); go(smpJob()[3]); await new Promise((r) => setTimeout(r, 400)); }
    const courses = job === 'super' ? Object.keys(FT_COURSE_NAME) : [job];
    out.perJob[job] = { lessons: 0, steps: 0 };
    for (const c of courses) for (const l of ftCourse(c, 'new')) {
      const run = { id: l.id, mode: 'show', i: 0, steps: ftSteps(l, 'new', job), missing: [], paused: false, job };
      FT.run = run; ftShut();
      try { l.start(); } catch (e) { out.missing.push(`${job} / ${l.name} / could not open: ${e.message}`); }
      await ftLoop(run, 0);
      FT.run = null;
      out.lessons++; out.steps += run.steps.length; out.perJob[job].lessons++; out.perJob[job].steps += run.steps.length;
      run.missing.forEach((m) => out.missing.push(`${job} / ${l.name} / ${m}`));
      ftShut();
    }
  }
  FT.fast = was.fast; FT.level = was.level;
  if (typeof smpSet === 'function') { smpSet(was.job); go(smpJob()[3]); }
  return out;
}

/* ---------- What is this? ---------- */
const FT_WORDS = [
  [/^export/i, 'Saves what you see on this list as a file you can open in a spreadsheet.'], [/^columns/i, 'Lets you hide columns you do not need, or keep one in place.'], [/^tools$/i, 'Opens Columns, Rows on a page and Export for this list.'],
  [/^table$/i, 'Shows this list as rows and columns.'], [/^list$/i, 'Shows this as a plain list of cards.'], [/^board$/i, 'Shows the buildings as a board, one column for each step.'],
  [/^(close|cancel|not now)/i, 'Closes this box. Nothing is saved.'], [/^done$/i, 'Closes this box and keeps what you picked.'], [/^save/i, 'Keeps the change you just made.'], [/^edit/i, 'Opens this so you can change it.'], [/^change/i, 'Lets you change this.'],
  [/^add /i, 'Opens a short form to add a new one.'], [/^approve/i, 'Says yes. The work then moves on to the next person.'], [/^(decline|turn down)/i, 'Says no. The person who asked is told.'], [/^confirm/i, 'Says this is right, so it can move on.'],
  [/^review/i, 'Opens this order so you can check it.'], [/^open/i, 'Opens it.'], [/^(back|next)$/i, 'Moves to the page of rows before or after this one.'], [/^call$/i, 'Dials this phone number on a phone.'], [/^email$/i, 'Starts a new email to this person.'],
  [/directions|on a map/i, 'Opens this address in a map.'], [/^menu$/i, 'Opens Answers and the way back to the job slider.'], [/ask for a repair/i, 'Opens a short form to tell Logistics a building needs fixing.'], [/show the map|hide the map/i, 'Shows or hides the map of service jobs.'],
  [/^more/i, 'Shows the rest of the choices.'], [/start a sale|new sale/i, 'Begins a new sale.'], [/place on hold/i, 'Stops the order where it is and tells the lot why.'], [/print/i, 'Opens a page you can print.'], [/take it back/i, 'Pulls this notice out of every bell.'], [/· change$/i, 'Shows the job you picked. Press it to go back to the job slider.'],
];
function ftExplain(target) {
  const el = target.closest('button, a, th, select, input, textarea, summary, label, [onclick], .ops-row, .pill, .v2-label, h1, h2, h3') || target;
  const words = ftTxt(el).slice(0, 70);
  const steps = FT_LESSONS.filter((l) => ftJobsShown().some((j) => ftMine(l, j)) && (!l.page || l.page === S.page)).flatMap((l) => l.steps).filter((st) => !st.sel.fx);
  const exact = steps.find((st) => ftGet(st.sel) === el);
  if (exact) return [el, exact.title, exact.text];
  const hit = FT_WORDS.find(([re]) => re.test(words));
  if (hit) return [el, words || 'This button', hit[1]];
  if (el.matches('#aw-search')) return [el, 'Search', 'Searches the whole app for a name, an order number or a job number.'];
  if (el.matches('#ta-bell')) return [el, 'The bell', 'Holds news for you. The number is how many you have not read.'];
  if (el.matches('#ff-bug')) return [el, 'Firefly', 'That is me. Press me for lessons and help.'];
  if (el.closest('.topnav, .tabbar')) return [el, words, `Opens the ${words} screen.`];
  if (el.matches('th')) return [el, words, `A column. Press its name to sort the list by ${words.toLowerCase()}. Press again to flip the order.`];
  if (el.matches('.chipbtn') || el.closest('.chiprow')) return [el, words, 'A tab. It shows only this group. The number is how many are in it.'];
  if (el.matches('select')) return [el, 'A pick list', 'Press it and choose one from the list.'];
  if (el.matches('input[type=checkbox], input[type=radio]') || el.querySelector?.('input[type=checkbox]')) return [el, words || 'A tick box', 'Tick it to turn this on. Untick it to turn it off.'];
  if (el.matches('input[type=search]') || /search/i.test(el.placeholder || '')) return [el, 'A search box', 'Type a word and only the rows with that word stay.'];
  if (el.matches('input, textarea')) return [el, el.placeholder || 'A box to type in', 'Press in the box and type.'];
  const near = steps.find((st) => { const e = ftGet(st.sel); return e && e !== document.body && e.contains(el) && e.getBoundingClientRect().height < 140 && !e.matches('.topnav, .tabbar, .chiprow'); });
  if (near && !el.matches('button, a')) return [el, near.title, near.text];
  if (el.matches('.ops-row')) return [el, words.slice(0, 40), 'One row is one order or one job. The buttons on the right are what you can do with it.'];
  if (el.matches('.pill, .v2-label')) return [el, words, 'A tag. It tells you something about this row at a glance.'];
  if (el.matches('h1, h2, h3')) return [el, words, 'A heading. It names the part of the screen under it.'];
  if (el.matches('button, a, summary, [onclick]')) return [el, words || 'This button', `A button. Pressing it does what it says: ${words || 'opens something'}.`];
  return [el, words.slice(0, 40) || 'This part', 'This is for reading. There is nothing to press here.'];
}
function ftWhat(on) {
  FT.what = !!on;
  document.body.toggleAttribute('data-ft-what', FT.what);
  document.getElementById('ft-whatbar')?.remove(); document.getElementById('ft-tip')?.remove(); document.getElementById('ft-wring')?.remove();
  if (!FT.what) return;
  if (FT.run) ftStop(true);
  FF.open = false; ffDraw(); document.getElementById('ft-offer')?.remove();
  document.getElementById('ff-root').insertAdjacentHTML('beforeend', `<div class="ft-whatbar" id="ft-whatbar" role="status"><b>What is this?</b><span>Press anything and I’ll say what it does. I won’t press it.</span>${ffBtn('Done', 'ftWhat(false)')}</div>`);
  ftSpeak('Press anything and I will say what it does.');
}
window.addEventListener('click', (e) => {
  if (!FT.what || (e.target.closest && e.target.closest('#ff-root'))) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  const [el, title, text] = ftExplain(e.target), r = el.getBoundingClientRect(), root = document.getElementById('ff-root');
  document.getElementById('ft-tip')?.remove(); document.getElementById('ft-wring')?.remove();
  root.insertAdjacentHTML('beforeend', `<div class="ft-ring ft-wring" id="ft-wring"></div><section class="ft-card ft-tip" id="ft-tip" role="dialog" aria-live="polite"><small>What is this?</small><b>${esc(title)}</b><p>${esc(text)}</p></section>`);
  const ring = document.getElementById('ft-wring'), tip = document.getElementById('ft-tip'), vw = innerWidth, vh = innerHeight, cw = Math.min(340, vw - 20), ch = tip.offsetHeight || 120;
  ring.style.cssText = `display:block;left:${Math.max(4, r.left - 5)}px;top:${Math.max(4, r.top - 5)}px;width:${Math.min(vw - 8, r.width + 10)}px;height:${Math.min(vh - 8, r.height + 10)}px`;
  const below = r.bottom + 12, above = r.top - 12 - ch;
  tip.style.cssText = `left:${Math.min(vw - cw - 10, Math.max(10, r.left))}px;top:${Math.round(below + ch <= vh - 70 ? below : above >= 64 ? above : 64)}px;width:${cw}px`;
  ftSpeak(title + '. ' + text);
}, true);
for (const t of ['mousedown', 'pointerdown', 'submit']) window.addEventListener(t, (e) => { if (FT.what && !(e.target.closest && e.target.closest('#ff-root'))) { e.stopPropagation(); if (t === 'submit') e.preventDefault(); } }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (FT.what) ftWhat(false); else if (FT.run) ftStop(); } });

/* ---------- the panel ---------- */
function ftLevelHtml(first) {
  return `<div class="ff-sec ft-level" id="ft-level"><h4>${first ? 'Before we start: how much do you know?' : 'How much I explain'}</h4>${FT_LEVELS.map(([k, n, t]) => `<button type="button" class="ft-lv${FT.level === k ? ' on' : ''}" data-ft-level="${k}" onclick="ftSetLevel('${k}')"><b>${n}</b><small>${t}</small></button>`).join('')}${first ? '<p class="ff-fine">You can change this any time, here in Lessons.</p>' : ''}</div>`;
}
function ftLearnHtml() {
  if (!FT.level) return ftLevelHtml(true);
  const jobs = ftJobsShown(), lv = FT_LEVELS.find((x) => x[0] === FT.level), cont = FT.last && ftLesson(FT.last.id);
  const tours = FT_REAL && typeof ffCatalog === 'function' ? ffCatalog().filter((t) => ftJob() === 'super' || !t.section || (SMP_SIDES[ftJob()] || []).includes(t.section) || (ftJob() === 'owner' && t.section === 'pricing')) : [];
  return `<div class="ff-sec ft-top"><div class="ff-row"><span class="ft-lvnow">Level: <b>${lv[1]}</b></span>${ffBtn('Change', "FF.view='level';ffDraw()", 'ff-link')}</div>
      <label class="ff-check"><input type="checkbox" id="ft-voice" ${FT.voice ? 'checked' : ''} onchange="ftSetVoice(this.checked)"> <span><b>Read the steps out loud</b><small>Uses this ${ftPhone() ? 'phone' : 'computer'}’s own voice.</small></span></label>
      <div class="ff-row">${cont ? ffBtn('Continue where I stopped', 'ftContinue()', 'ff-go') : ''}${ffBtn('What is this?', 'ftWhat(true)', 'ff-ghost')}</div>${cont ? `<p class="ff-fine">You stopped at step ${FT.last.i + 1} of “${esc(cont.name)}”.</p>` : ''}</div>` +
    jobs.map((job) => { const c = ftCourse(job), d = ftDoneIn(job); return `<div class="ff-sec ff-tours ft-course" data-ft-course="${job}"><h4>${FT_COURSE_NAME[job]} course</h4><div class="ff-prog"><span>${d} of ${c.length} done</span><i><b style="width:${c.length ? (d / c.length) * 100 : 0}%"></b></i></div>${c.map((l) => { const done = FT.done[ftKey(l, job)]; return `<div class="ft-lesson" data-ft-lesson="${l.id}"><span><b>${esc(l.name)}${l.n ? ' <i class="ft-new">New</i>' : ''}</b><small>${esc(l.about)} · ${ftSteps(l, FT.level, job).length} steps</small></span>${done ? '<em>Done</em>' : ''}<span class="ft-two">${ffBtn('Show me', `ftStart('${l.id}','show')`, done ? 'ff-ghost' : 'ff-go')}${ffBtn('Let me try', `ftStart('${l.id}','try')`, 'ff-ghost')}</span></div>`; }).join('')}</div>`; }).join('') +
    (tours.length ? `<div class="ff-sec ff-tours"><h4>Longer walks</h4>${tours.map((t) => `<div><span><b>${esc(t.name)}</b><small>${esc(t.about)} · ${t.steps.length} steps</small></span>${FF.done[t.id] ? '<em>Done</em>' : ''}${ffBtn('Walk me', `ffTourStart('${t.id}')`, 'ff-ghost')}</div>`).join('')}</div>` : '') +
    '<div class="ff-sec"><p class="ff-fine">“Show me” presses the buttons for you on made-up data. It closes what it opens, and it never sends, saves, approves or deletes.</p></div>';
}
{
  const base = ffPanelHtml;
  ffPanelHtml = function () {
    const learn = FF.view === 'level' || FF.view === 'learn' || (FF.view === 'catalog' && FT_REAL);
    const was = FF.view;
    if (learn) FF.view = 'catalog';
    let html = base();
    FF.view = was;
    const total = ftJobsShown().reduce((n, j) => n + ftCourse(j).length, 0), done = ftJobsShown().reduce((n, j) => n + ftDoneIn(j), 0);
    if (FT_REAL) html = html.replace(/Tours <i>\d+\/\d+<\/i>/, `Lessons <i>${done}/${total}</i>`).replace('<small>What I can do</small>', '<small>Lessons</small>');
    else html = html.replace('</nav>', `<button type="button" class="${learn ? 'on' : ''}" onclick="ffView('learn')">Lessons <i>${done}/${total}</i></button></nav>`);
    const at = html.indexOf('<div class="ff-body">');
    if (learn && at > -1) return html.slice(0, at) + `<div class="ff-body">${was === 'level' ? ftLevelHtml(!FT.level) : ftLearnHtml()}</div>`;
    if (was === 'main' && FF.assist !== 'off') {
      const cont = FT.last && ftLesson(FT.last.id);
      const extra = `<div class="ff-sec ft-main"><h4>Learn this app</h4><div class="ff-chips">${cont ? ffBtn('Continue where I stopped', 'ftContinue()', 'ff-chip') : ''}${ffBtn('Lessons for my job', "ffView('catalog')", 'ff-chip')}${ffBtn('What is this?', 'ftWhat(true)', 'ff-chip')}${FF.home === 'bell' ? ffBtn('Open the bell: Unread, Read, Who did what', 'ffClose();ftBell()', 'ff-chip') : ''}</div></div>`;
      { const k = html.lastIndexOf('</div>'); html = html.slice(0, k) + extra + html.slice(k); }
    }
    if (was === 'settings') { const k = html.lastIndexOf('</div>'); html = html.slice(0, k) + ftLevelHtml(false) + `<div class="ff-sec"><label class="ff-check"><input type="checkbox" id="ft-voice" ${FT.voice ? 'checked' : ''} onchange="ftSetVoice(this.checked)"> <span><b>Read the steps out loud</b><small>Starts off. Uses this device’s own voice.</small></span></label></div>` + html.slice(k); }
    return html;
  };
  /* a lesson found by Ask gets both buttons */
  const baseAns = ffAnswerHtml;
  ffAnswerHtml = function (a) {
    const html = baseAns(a);
    return a.lesson ? html.replace(/<div class="ff-row">/, `<div class="ff-row">${ffBtn('Show me', `ftStart('${a.lesson}','show')`)}${ffBtn('Let me try', `ftStart('${a.lesson}','try')`, 'ff-ghost')}`) : html;
  };
  const baseAsk = ffAsk;
  ffAsk = function (raw) {
    const q = String(raw || '').trim().toLowerCase();
    if (FT_REAL && q && !/what (else )?can firefly do|show me what firefly/.test(q)) {
      if (/what is this|what does this (button )?do/.test(q)) { FF.q = ''; return ftWhat(true); }
      const jobs = ftJobsShown();
      const best = FT_LESSONS.filter((l) => jobs.some((j) => ftMine(l, j))).map((l) => [l, l.keys.filter((k) => q.includes(k)).reduce((n, k) => n + k.length, 0)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1])[0];
      const old = typeof ffMatchTour === 'function' ? ffMatchTour(q) : null, oldScore = old ? old.keys.filter((k) => q.includes(k)).reduce((n, k) => n + k.length, 0) : 0;
      if (best && best[1] >= oldScore) {
        const l = best[0];
        FF.q = String(raw).trim(); FF.view = 'main'; FF.open = true;
        if (/walk me through|show me/.test(q)) return ftStart(l.id, 'show');
        if (/let me try/.test(q)) return ftStart(l.id, 'try');
        FF.answer = { title: l.name, text: l.about + ' I can press through it while you watch, or point while you press.', lesson: l.id };
        return ffDraw();
      }
    }
    return baseAsk(raw);
  };
  /* the first time a person opens a screen that has a lesson: one small offer */
  const drawn = render;
  let lastPage = '';
  render = function () {
    drawn();
    const page = S.page;
    if (page === lastPage) return;
    lastPage = page;
    document.getElementById('ft-offer')?.remove();
    if (!FT_REAL || !FF.on || FT.run || FT.what || FF.tour || FF.open || !['standard', 'proactive'].includes(FF.assist) || document.body.hasAttribute('data-smp-open') || document.querySelector('.modal')) return;
    const job = ftJob(), l = FT_LESSONS.find((x) => x.page === page && (job === 'super' ? true : ftMine(x, job)) && !FT.done[ftKey(x, job === 'super' ? x.jobs[0] : job)]);
    if (!l || FT.offered[page] || document.getElementById('ff-welcome')) return;
    FT.offered[page] = true; ftSave();
    setTimeout(() => {
      if (S.page !== page || FT.run || FF.open || document.querySelector('.modal') || document.getElementById('ff-welcome')) return;
      document.getElementById('ff-root').insertAdjacentHTML('beforeend', `<section class="ff-welcome ft-offer" id="ft-offer" role="dialog" aria-label="A lesson for this screen"><button type="button" class="ff-x" aria-label="Close" onclick="this.parentNode.remove()">×</button><small>First time here?</small><b>${esc(l.name)}</b><p>${esc(l.about)} It takes about a minute.</p><div class="ff-row">${ffBtn('Show me', `ftStart('${l.id}','show')`)}${ffBtn('Let me try', `ftStart('${l.id}','try')`, 'ff-ghost')}${ffBtn('Not now', "document.getElementById('ft-offer').remove()", 'ff-link')}</div></section>`);
      ffPlace(); const o = document.getElementById('ft-offer'), w = document.getElementById('ff-peek'); if (w) w.remove();
      if (o && !ftPhone()) { const a = (FF.home === 'bell' ? document.getElementById('ta-bell') : document.getElementById('ff-bug')).getBoundingClientRect(); o.style.cssText = `right:${Math.max(12, innerWidth - a.left + 8)}px;${a.top > innerHeight / 2 ? `bottom:${Math.max(12, innerHeight - a.bottom)}px` : `top:${a.top}px`}`; }
      setTimeout(() => document.getElementById('ft-offer')?.remove(), 14000);
    }, 900);
  };
  if (typeof ffOpen === 'function') { const baseOpen = ffOpen; ffOpen = function () { document.getElementById('ft-offer')?.remove(); return baseOpen(); }; }
  /* the old welcome tour talked about a row of five side buttons that the jobs no longer have */
  const w = typeof ffTour === 'function' ? ffTour('welcome') : null;
  if (w) {
    const first = w.steps[0], sel0 = first.sel, t0 = first.title, x0 = first.text;
    Object.defineProperty(first, 'sel', { get: () => (typeof smpOn === 'function' && smpOn() ? '#smp-chip' : sel0) });
    Object.defineProperty(first, 'title', { get: () => (typeof smpOn === 'function' && smpOn() ? 'Your job' : t0) });
    Object.defineProperty(first, 'text', { get: () => (typeof smpOn === 'function' && smpOn() ? 'You picked a job, so you only see the screens for that job. Press this tag to go back to the job slider. A building still moves the same way: sold, approved, built, checked, delivered.' : x0) });
    w.about = 'How a building moves, where answers live, and where to find me.';
  }
  /* the old welcome card offers the new lessons too */
  if (typeof ffWelcome === 'function') {
    const baseW = ffWelcome;
    ffWelcome = function (force) {
      baseW(force);
      const card = document.getElementById('ff-welcome');
      if (card && FT_REAL) card.querySelector('.ff-row')?.insertAdjacentHTML('beforebegin', `<div class="ff-row">${ffBtn('Lessons for my job', "document.getElementById('ff-welcome').remove();FF.view='catalog';ffOpen()")}${ffBtn('What is this?', "document.getElementById('ff-welcome').remove();ftWhat(true)", 'ff-ghost')}</div>`);
    };
  }
}
