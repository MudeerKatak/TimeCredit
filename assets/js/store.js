/* TimeCredit demo "database" in localStorage, plus every action that changes it.
 * All names are fictional demo data. Dates are seeded relative to the day the demo is first opened.
 */
window.TC = window.TC || {};

TC.store = (function () {
  const KEY = 'timecredit_demo_v3';
  const SESSION_KEY = 'timecredit_session_v1';
  const u = TC.util;
  const R = TC.rules;

  const PLANS = {
    free: { key: 'free', name: 'Free', price: 0, rank: 0 },
    premium: { key: 'premium', name: 'Premium', price: 59, rank: 1 },
    pro: { key: 'pro', name: 'Business Pro', price: 119, rank: 2 },
  };
  // Minimum plan for each gated feature.
  const FEATURES = {
    forecast: 'premium', reminders: 'premium', reports: 'premium', csv: 'premium',
    compare: 'pro', latetest: 'pro', team: 'pro', sync: 'pro', priority: 'pro',
  };
  const TERMINATION_REASONS = [
    'Either side: a serious breach that is not fixed within 14 days of notice.',
    'Either side: the other business stops trading, is wound up or is struck off by SSM.',
    'Supplier: the SME repeatedly misses agreed due dates.',
    'SME: the supplier repeatedly fails to honour approved extensions.',
    'Either side: 30 days’ written notice, after the first 3 months.',
  ];
  const RELATED = {
    sugar: ['flour', 'packaging', 'chocolate'],
    flour: ['sugar', 'oil', 'spices'],
    dairy: ['chocolate', 'eggs'],
    eggs: ['dairy', 'flour'],
    packaging: ['cleaning'],
    cleaning: ['packaging'],
    chocolate: ['sugar', 'dairy'],
    oil: ['flour'],
    spices: ['flour'],
    fruit: ['sugar'],
  };
  const CATEGORY_LABELS = {
    flour: 'Flour & grains', sugar: 'Sugar', packaging: 'Packaging', dairy: 'Dairy',
    eggs: 'Eggs', cleaning: 'Cleaning supplies', spices: 'Spices', chocolate: 'Chocolate & cocoa',
    oil: 'Cooking oil', fruit: 'Fresh fruit',
  };

  let cache = null;

  /** A 12-month agreement ends the day before the same date next year: 07/01/2026 – 06/01/2027. */
  const agreementEnd = (start) => u.addDays(u.addMonths(start, 12), -1);

  /* ------------------------------------------------------------------ seed */
  function seed() {
    const T = u.todayISO();
    const d = (n) => u.addDays(T, n);
    const ts = (n, hh = 10) => `${d(n)}T${String(hh).padStart(2, '0')}:00:00`;

    const bank = (n) => ({ name: `Demo Bank ${n} (demo)`, masked: '•••• ' + (4300 + n.charCodeAt(0)) });

    let ssmSeq = 0;
    const supplier = (id, name, category, products, billLabel, extra = {}) => Object.assign({
      id, type: 'supplier', demo: true, name, category, products, billLabel,
      email: `${id.replace('sup_', '')}@supplier.demo`, contact: 'Operations team',
      ssm: `2018010${String(31420 + 1379 * ++ssmSeq).padStart(5, '0')}`,
      location: 'Selangor', industry: 'Food supply', plan: 'free',
      defaults: { maxDays: 14, maxAmount: 8000, partial: true }, capRM: 30000,
      bank: bank('A'), joined: d(-400), description: '',
    }, extra);

    const businesses = [
      {
        id: 'sme_sarah', type: 'sme', demo: true, name: "Sarah's Bakehouse",
        contact: 'Sarah', email: 'sarah@bakehouse.demo', ssm: '202101034567',
        location: 'Shah Alam, Selangor', industry: 'Bakery (food manufacturing)',
        description: 'A small bakery supplying cakes, bread and pastries to cafés around Shah Alam.',
        plan: 'free', cash: 16000, safetyBuffer: 2000, shareCashflow: true, joined: d(-360),
        team: [{ name: 'Sarah', email: 'sarah@bakehouse.demo', role: 'Owner' }],
        reminders: true,
      },
      { id: 'sme_roti', type: 'sme', demo: true, name: 'Roti Pagi Café', contact: 'Encik Hafiz', email: 'hafiz@rotipagi.demo', ssm: '201901022233', location: 'Petaling Jaya, Selangor', industry: 'Café & bakery', description: 'Breakfast café chain with three outlets.', plan: 'premium', cash: 42000, safetyBuffer: 0, shareCashflow: true, joined: d(-500), team: [] },
      { id: 'sme_makteh', type: 'sme', demo: true, name: 'Kedai Kuih Mak Teh', contact: 'Puan Rohani', email: 'rohani@makteh.demo', ssm: '202001015566', location: 'Klang, Selangor', industry: 'Traditional kuih maker', description: 'Family business making traditional kuih for wholesale.', plan: 'free', cash: 9000, safetyBuffer: 0, shareCashflow: false, joined: d(-300), team: [] },
      { id: 'sme_nenek', type: 'sme', demo: true, name: 'Dapur Nenek Catering', contact: 'Cik Aina', email: 'aina@dapurnenek.demo', ssm: '202201047788', location: 'Subang Jaya, Selangor', industry: 'Catering', description: 'Event and office catering.', plan: 'premium', cash: 23000, safetyBuffer: 5000, shareCashflow: true, joined: d(-40), team: [] },

      supplier('sup_gandum', 'Gandum Emas Flour Trading', 'flour', ['Wheat flour', 'Bread flour', 'Cake flour'], 'flour bill',
        { defaults: { maxDays: 14, maxAmount: 12000, partial: true }, description: 'Flour and grain wholesaler serving bakeries in the Klang Valley.' }),
      supplier('sup_manis', 'Manis Sugar Supply', 'sugar', ['Refined sugar', 'Brown sugar', 'Icing sugar'], 'sugar bill',
        { defaults: { maxDays: 10, maxAmount: 8000, partial: true }, description: 'Sugar distributor for food manufacturers.' }),
      supplier('sup_kotak', 'Kotak Kemas Packaging', 'packaging', ['Cake boxes', 'Paper bags', 'Food containers'], 'packaging bill',
        { defaults: { maxDays: 10, maxAmount: 5000, partial: true }, description: 'Boxes and bags for bakeries and cafés.' }),
      supplier('sup_susu', 'Susu Segar Dairy', 'dairy', ['Butter', 'Fresh milk', 'Whipping cream'], 'dairy bill',
        { email: 'ops@sususegar.demo', contact: 'Encik Daniel', defaults: { maxDays: 14, maxAmount: 8000, partial: true }, capRM: 12000, bank: bank('B'), description: 'Butter, milk and cream supplier for bakeries and cafés.' }),
      supplier('sup_telur', 'Telur Ladang Eggs', 'eggs', ['Grade A eggs', 'Liquid egg'], 'egg bill',
        { defaults: { maxDays: 7, maxAmount: 3000, partial: false }, description: 'Farm-fresh eggs delivered daily.' }),
      supplier('sup_bersih', 'Bersih Ceria Supplies', 'cleaning', ['Detergent', 'Sanitiser', 'Kitchen towels'], 'cleaning supplies bill',
        { defaults: { maxDays: 7, maxAmount: 2000, partial: true }, description: 'Cleaning and hygiene supplies for food businesses.' }),
      // Marketplace suppliers with no agreement yet.
      supplier('sup_rempah', 'Rempah Wangi Spices', 'spices', ['Cinnamon', 'Pandan extract', 'Vanilla'], 'spice bill', { description: 'Spices and flavourings.' }),
      supplier('sup_coklat', 'Coklat Kampung Cocoa', 'chocolate', ['Cocoa powder', 'Couverture chocolate'], 'chocolate bill', { description: 'Malaysian cocoa and chocolate for bakers.' }),
      supplier('sup_minyak', 'Minyak Murni Oils', 'oil', ['Palm cooking oil', 'Shortening'], 'oil bill', { description: 'Cooking oils and shortening in bulk.' }),
      supplier('sup_kertas', 'Kertas Hijau Packaging', 'packaging', ['Recycled boxes', 'Paper straws'], 'packaging bill', { description: 'Eco-friendly packaging.' }),
      supplier('sup_buah', 'Buah Segar Fruits', 'fruit', ['Strawberries', 'Mangoes', 'Bananas'], 'fruit bill', { description: 'Fresh fruit for bakeries and cafés.' }),
    ];

    const agreement = (id, smeId, supplierId, startOffset, maxDays, maxAmount, partial, extra = {}) => {
      const start = d(startOffset);
      return Object.assign({
        id, smeId, supplierId, status: 'active', version: 1, createdAt: ts(startOffset - 1),
        start, end: agreementEnd(start), maxDays, maxAmount, partial,
        smeSignedAt: ts(startOffset - 1, 9), supplierSignedAt: ts(startOffset, 15), shareCashflow: true,
        proposal: null, renewalRequested: false,
      }, extra);
    };
    const agreements = [
      agreement('ag_gandum', 'sme_sarah', 'sup_gandum', -345, 14, 12000, true),
      agreement('ag_manis', 'sme_sarah', 'sup_manis', -200, 10, 8000, true),
      agreement('ag_kotak', 'sme_sarah', 'sup_kotak', -180, 10, 5000, true),
      agreement('ag_susu', 'sme_sarah', 'sup_susu', -120, 14, 8000, true),
      agreement('ag_telur', 'sme_sarah', 'sup_telur', -90, 7, 3000, false),
      agreement('ag_bersih', 'sme_sarah', 'sup_bersih', -60, 7, 2000, true),
      agreement('ag_roti_susu', 'sme_roti', 'sup_susu', -250, 14, 8000, true),
      agreement('ag_makteh_susu', 'sme_makteh', 'sup_susu', -150, 14, 8000, true),
      agreement('ag_roti_manis', 'sme_roti', 'sup_manis', -250, 10, 8000, true),
      {
        id: 'ag_nenek_susu', smeId: 'sme_nenek', supplierId: 'sup_susu', status: 'pending_supplier', version: 1,
        createdAt: ts(-2), start: null, end: null, maxDays: 14, maxAmount: 8000, partial: true,
        smeSignedAt: ts(-2, 11), supplierSignedAt: null, shareCashflow: true, proposal: null, renewalRequested: false,
      },
    ];

    const inv = (id, smeId, supplierId, number, issue, due, amount, extra = {}) => Object.assign({
      id, smeId, supplierId, number, issueDate: d(issue), dueDate: d(due), originalDueDate: d(due),
      amount, paid: 0, payments: [], extensions: [], confirmed: true, confirmedAt: ts(issue + 1),
      rejected: false, createdAt: ts(issue), source: 'seed',
    }, extra);
    const invoices = [
      inv('inv_ge118', 'sme_sarah', 'sup_gandum', 'GE-2026-118', -20, 6, 10000,
        { paid: 3000, payments: [{ date: d(-4), amount: 3000, daysEarly: 10, credits: 30000 }] }),
      inv('inv_ms077', 'sme_sarah', 'sup_manis', 'MS-077', -60, -30, 5000,
        { paid: 5000, payments: [{ date: d(-40), amount: 5000, daysEarly: 10, credits: 50000 }] }),
      inv('inv_kk305', 'sme_sarah', 'sup_kotak', 'KK-305', -45, -12, 2400,
        { paid: 2400, payments: [{ date: d(-20), amount: 2400, daysEarly: 8, credits: 19200 }] }),
      inv('inv_ss4471', 'sme_sarah', 'sup_susu', 'SS-4471', -21, 9, 5000),
      inv('inv_ss4390', 'sme_sarah', 'sup_susu', 'SS-4390', -26, 4, 1200),
      inv('inv_tl889', 'sme_sarah', 'sup_telur', 'TL-889', -18, 12, 1800),
      inv('inv_bc231', 'sme_sarah', 'sup_bersih', 'BC-231', -5, 25, 650),
      // Other SMEs' invoices with Susu Segar Dairy (supplier demo view).
      inv('inv_roti4301', 'sme_roti', 'sup_susu', 'SS-4301', -40, -2, 4500,
        { dueDate: d(8), extensions: [{ days: 10, credits: 45000, from: d(-2), to: d(8), at: ts(-25) }] }),
      inv('inv_mt4322', 'sme_makteh', 'sup_susu', 'SS-4322', -30, 3, 1950,
        { dueDate: d(15), extensions: [{ days: 12, credits: 23400, from: d(3), to: d(15), at: ts(-3) }] }),
      inv('inv_roti4455', 'sme_roti', 'sup_susu', 'SS-4455', -10, 11, 9000),
      inv('inv_mt4510', 'sme_makteh', 'sup_susu', 'SS-4510', -1, 20, 2750, { confirmed: false, confirmedAt: null, source: 'ocr' }),
    ];

    const lot = (id, owner, source, original, remaining, date, extra = {}) =>
      Object.assign({ id, owner, source, original, remaining, held: 0, date: d(date), state: null }, extra);
    const lots = [
      lot('lot_h1', 'sme_sarah', 'sup_manis', 24000, 0, -150),
      lot('lot_h2', 'sme_sarah', 'sup_kotak', 12000, 0, -100),
      lot('lot_ms077', 'sme_sarah', 'sup_manis', 50000, 50000, -40, { held: 24000 }),
      lot('lot_kk305', 'sme_sarah', 'sup_kotak', 19200, 19200, -20),
      lot('lot_ge118', 'sme_sarah', 'sup_gandum', 30000, 30000, -4),
      lot('lot_roti1', 'sme_roti', 'sup_manis', 60000, 60000, -30, { held: 45000 }),
      // Susu Segar Dairy's wallet (credits received from approved extensions).
      lot('lot_w1', 'sup_susu', 'redemption', 40000, 40000, -25, { state: 'kept', note: 'From Roti Pagi Café extension (SS-4301)' }),
      lot('lot_w2', 'sup_susu', 'redemption', 18400, 18400, -3, { state: 'new', note: 'From Kedai Kuih Mak Teh extension (SS-4322)' }),
    ];

    const requests = [
      {
        id: 'rq_sarah_4390', invoiceId: 'inv_ss4390', smeId: 'sme_sarah', supplierId: 'sup_susu', days: 20,
        amountRM: 1200, needed: 24000, feeRM: 5, supplierCredits: 19000, status: 'pending',
        reasons: [{ code: 'over_days', text: '20 days is more than the agreement’s 14 extra days per invoice.' }],
        held: [{ lotId: 'lot_ms077', amount: 24000 }], createdAt: ts(-1, 16), decidedAt: null,
      },
      {
        id: 'rq_roti_4455', invoiceId: 'inv_roti4455', smeId: 'sme_roti', supplierId: 'sup_susu', days: 5,
        amountRM: 9000, needed: 45000, feeRM: 5, supplierCredits: 40000, status: 'pending',
        reasons: [{ code: 'over_amount', text: 'This invoice is larger than the largest invoice you can extend under the agreement.' }],
        held: [{ lotId: 'lot_roti1', amount: 45000 }], createdAt: ts(0, 9), decidedAt: null,
      },
    ];

    const tx = (bizId, day, type, title, rm, tc, extra = {}) =>
      Object.assign({ id: u.uid('tx'), bizId, date: ts(day, 11), type, title, rm, tc, detail: '' }, extra);
    const transactions = [
      tx('sme_sarah', -150, 'early_payment', 'Paid Manis Sugar Supply early (MS-041)', -2400, 24000, { detail: 'RM2,400.00 paid 10 days early' }),
      tx('sme_sarah', -100, 'early_payment', 'Paid Kotak Kemas Packaging early (KK-212)', -1500, 12000, { detail: 'RM1,500.00 paid 8 days early' }),
      tx('sme_sarah', -80, 'extension', 'Extra time from Telur Ladang Eggs (TL-701)', 0, -36000, { detail: '+12 days on RM3,000.00 · 5,000 TC fee taken from the supplier’s credits' }),
      tx('sme_sarah', -40, 'early_payment', 'Paid Manis Sugar Supply early (MS-077)', -5000, 50000, { detail: 'RM5,000.00 paid 10 days early · supplier received RM4,950.00' }),
      tx('sme_sarah', -20, 'early_payment', 'Paid Kotak Kemas Packaging early (KK-305)', -2400, 19200, { detail: 'RM2,400.00 paid 8 days early · supplier received RM2,380.80' }),
      tx('sme_sarah', -4, 'early_payment', 'Part-paid Gandum Emas Flour Trading early (GE-2026-118)', -3000, 30000, { detail: '30% (RM3,000.00) paid 10 days early · supplier received RM2,970.00' }),
      tx('sme_sarah', -1, 'extension_requested', 'Asked Susu Segar Dairy for 20 extra days (SS-4390)', 0, 0, { detail: '24,000 TC on hold · waiting for supplier approval' }),
      tx('sup_susu', -60, 'reward_funded', 'Early payment from Roti Pagi Café (SS-4188)', 7920, 0, { detail: 'RM8,000.00 paid 10 days early · you funded 80,000 TC (RM80.00)' }),
      tx('sup_susu', -25, 'credits_received', 'Extension approved for Roti Pagi Café (SS-4301)', 0, 40000, { detail: '+10 days on RM4,500.00 · 45,000 TC used · TimeCredit fee RM5.00 · you receive 40,000 TC' }),
      tx('sup_susu', -3, 'credits_received', 'Extension auto-approved for Kedai Kuih Mak Teh (SS-4322)', 0, 18400, { detail: '+12 days on RM1,950.00 · 23,400 TC used · TimeCredit fee RM5.00 · you receive 18,400 TC' }),
    ];

    const bills = [
      { id: 'bill_rent', smeId: 'sme_sarah', name: 'Shop rent', label: 'shop rent', dueDate: d(5), amount: 3500 },
      { id: 'bill_wages', smeId: 'sme_sarah', name: 'Staff wages', label: 'staff wages', dueDate: d(10), amount: 6000 },
      { id: 'bill_tnb', smeId: 'sme_sarah', name: 'Electricity', label: 'electricity bill', dueDate: d(15), amount: 480 },
    ];
    const receivables = [
      { id: 'rcv_1', smeId: 'sme_sarah', customer: 'Kafe Sudut', ref: 'SB-0412', dueDate: d(7), amount: 4200, confirmed: true },
      { id: 'rcv_2', smeId: 'sme_sarah', customer: 'Kafe Sudut', ref: 'SB-0419', dueDate: d(14), amount: 3000, confirmed: false },
      { id: 'rcv_3', smeId: 'sme_sarah', customer: 'Kafe Sudut', ref: 'SB-0425', dueDate: d(21), amount: 2600, confirmed: true },
    ];

    // Every demo company name carries "(demo)": in the business record itself and in any
    // seeded text that mentions it (history, wallet notes, customer names).
    const baseNames = businesses.map((b) => b.name).concat(['Kafe Sudut']);
    const tag = (s) => baseNames.reduce((t, n) => t.split(n).join(`${n} (demo)`), s);
    businesses.forEach((b) => { b.name = `${b.name} (demo)`; });
    transactions.forEach((t) => { t.title = tag(t.title); t.detail = tag(t.detail); });
    lots.forEach((l) => { if (l.note) l.note = tag(l.note); });
    receivables.forEach((r) => { r.customer = tag(r.customer); });

    return {
      version: 3, seededOn: T, businesses, agreements, invoices, lots, requests, transactions,
      bills, receivables, complaints: [], users: [],
    };
  }

  /* --------------------------------------------------------------- storage */
  function db() {
    if (cache) return cache;
    try { cache = JSON.parse(localStorage.getItem(KEY)); } catch (e) { cache = null; }
    if (!cache || cache.version !== 3) { cache = seed(); save(); }
    return cache;
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(cache)); }
  function reset() {
    cache = seed();
    save();
  }

  /* --------------------------------------------------------------- session */
  function session() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
  }
  function current() {
    const s = session();
    return s ? biz(s.bizId) : null;
  }
  function login(bizId) { localStorage.setItem(SESSION_KEY, JSON.stringify({ bizId, at: new Date().toISOString() })); }
  function logout() { localStorage.removeItem(SESSION_KEY); }

  /* ----------------------------------------------------------------- reads */
  const biz = (id) => db().businesses.find((b) => b.id === id) || null;
  const suppliers = () => db().businesses.filter((b) => b.type === 'supplier');
  const invoice = (id) => db().invoices.find((i) => i.id === id) || null;
  const request = (id) => db().requests.find((r) => r.id === id) || null;
  const agreement = (id) => db().agreements.find((a) => a.id === id) || null;

  function isActive(a) {
    return a && a.status === 'active' && a.end >= u.todayISO();
  }
  function agreementBetween(smeId, supplierId) {
    const list = db().agreements.filter((a) => a.smeId === smeId && a.supplierId === supplierId && a.status !== 'ended');
    return list.find(isActive) || list[0] || null;
  }
  function activeAgreement(smeId, supplierId) {
    const a = agreementBetween(smeId, supplierId);
    return isActive(a) ? a : null;
  }
  function agreementsFor(bizId) {
    return db().agreements.filter((a) => a.smeId === bizId || a.supplierId === bizId);
  }
  function invoicesForSme(smeId) { return db().invoices.filter((i) => i.smeId === smeId); }
  function invoicesForSupplier(supId) { return db().invoices.filter((i) => i.supplierId === supId); }
  const remaining = (i) => R.round2(i.amount - i.paid);
  const pendingRequestFor = (invId) => db().requests.find((r) => r.invoiceId === invId && r.status === 'pending') || null;

  function invStatus(i) {
    const T = u.todayISO();
    if (i.rejected) return { key: 'rejected', label: 'Rejected by supplier', cls: 'red' };
    if (!i.confirmed) return { key: 'scanned', label: 'Scanned', cls: 'grey' };
    if (remaining(i) <= 0) return { key: 'paid', label: 'Paid early', cls: 'green' };
    if (i.dueDate <= T) return { key: 'due', label: 'Due', cls: 'orange' };
    if (i.extensions.length) {
      return i.extensions[i.extensions.length - 1].noCredits
        ? { key: 'extended', label: 'Extended (no credits)', cls: 'blue' }
        : { key: 'extended', label: 'Extended', cls: 'blue' };
    }
    if (i.paid > 0) return { key: 'partial', label: `Paid early ${Math.round((i.paid / i.amount) * 100)}%`, cls: 'green' };
    return { key: 'confirmed', label: 'Confirmed', cls: 'blue' };
  }

  function lotsFor(bizId) { return db().lots.filter((l) => l.owner === bizId); }
  function balance(bizId) {
    const lots = lotsFor(bizId).filter((l) => l.state !== 'cashed');
    const total = lots.reduce((s, l) => s + l.remaining, 0);
    const held = lots.reduce((s, l) => s + l.held, 0);
    return { total, held, available: total - held };
  }
  /** Credits an SME can use with a supplier: available balance minus credits that supplier funded. */
  function usableAt(smeId, supplierId) {
    return lotsFor(smeId).filter((l) => l.source !== supplierId).reduce((s, l) => s + (l.remaining - l.held), 0);
  }
  function fundedBy(smeId, supplierId) {
    return lotsFor(smeId).filter((l) => l.source === supplierId).reduce((s, l) => s + (l.remaining - l.held), 0);
  }
  /** RM of invoices currently extended (not yet due, not fully paid) across all SMEs. */
  function outstandingExtensions(supplierId) {
    const T = u.todayISO();
    return db().invoices
      .filter((i) => i.supplierId === supplierId && i.extensions.length && i.dueDate >= T && remaining(i) > 0)
      .reduce((s, i) => s + remaining(i), 0);
  }

  /** Cash-check events for an SME: bills (−) and confirmed customer payments (+). */
  function cashEvents(smeId, excludeInvoiceId) {
    const ev = [];
    invoicesForSme(smeId).forEach((i) => {
      if (i.id === excludeInvoiceId || i.rejected || remaining(i) <= 0) return;
      const s = biz(i.supplierId);
      ev.push({ date: i.dueDate, amount: -remaining(i), label: s ? s.billLabel : 'supplier bill', name: s ? s.name : 'Supplier', kind: 'invoice', ref: i.number });
    });
    db().bills.filter((b) => b.smeId === smeId).forEach((b) => ev.push({ date: b.dueDate, amount: -b.amount, label: b.label, name: b.name, kind: 'bill' }));
    db().receivables.filter((r) => r.smeId === smeId && r.confirmed).forEach((r) => ev.push({ date: r.dueDate, amount: r.amount, label: `${r.customer} payment`, name: `${r.customer} (${r.ref})`, kind: 'receivable' }));
    return ev;
  }

  function hasFeature(b, feature) {
    const need = FEATURES[feature];
    return !need || PLANS[b.plan].rank >= PLANS[need].rank;
  }

  function txFor(bizId) {
    return db().transactions.filter((t) => t.bizId === bizId).sort((a, b) => (a.date < b.date ? 1 : -1));
  }
  function addTx(bizId, type, title, rm, tc, detail = '', extra = {}) {
    db().transactions.push(Object.assign({ id: u.uid('tx'), bizId, date: new Date().toISOString(), type, title, rm, tc, detail }, extra));
  }

  function recommendedFor(smeId) {
    const mine = db().agreements.filter((a) => a.smeId === smeId && a.status !== 'ended').map((a) => a.supplierId);
    const myCats = new Set(mine.map((id) => biz(id) && biz(id).category));
    const wanted = new Set();
    myCats.forEach((c) => (RELATED[c] || []).forEach((r) => wanted.add(r)));
    return suppliers().filter((s) => !mine.includes(s.id) && wanted.has(s.category));
  }

  /* --------------------------------------------------------------- actions */

  /** Check whether an invoice can be paid early. Returns null if OK, or a message. */
  function payEarlyBlock(i) {
    const T = u.todayISO();
    if (i.rejected) return 'The supplier rejected this invoice.';
    if (!i.confirmed) return 'The supplier hasn’t confirmed this invoice yet.';
    if (remaining(i) <= 0) return 'This invoice is already fully paid.';
    if (!activeAgreement(i.smeId, i.supplierId)) return 'You need an active 12-month agreement with this supplier first.';
    if (i.extensions.length) return 'This invoice has already been extended, so it can’t also be paid early.';
    if (pendingRequestFor(i.id)) return 'This invoice has an extension request waiting for the supplier.';
    if (i.dueDate <= T) return 'The due date has passed (or is today), so it can’t be paid early.';
    return null;
  }

  function payEarly(invId, amountRM, payDate) {
    const i = invoice(invId);
    const block = payEarlyBlock(i);
    if (block) throw new Error(block);
    const days = u.daysBetween(payDate, i.dueDate);
    if (days < 1) throw new Error('Pick a date before the due date.');
    const amt = R.round2(amountRM);
    if (amt <= 0 || amt > remaining(i)) throw new Error('Enter an amount up to the unpaid balance.');
    const a = activeAgreement(i.smeId, i.supplierId);
    if (!a.partial && amt !== remaining(i)) throw new Error('This supplier’s agreement doesn’t accept partial early payments.');

    const r = R.earlyPayment(amt, days);
    const sme = biz(i.smeId);
    const sup = biz(i.supplierId);
    sme.cash = R.round2(sme.cash - amt);
    i.paid = R.round2(i.paid + amt);
    i.payments.push({ date: payDate, amount: amt, daysEarly: days, credits: r.credits });
    db().lots.push({ id: u.uid('lot'), owner: sme.id, source: sup.id, original: r.credits, remaining: r.credits, held: 0, date: u.todayISO(), state: null });
    const partial = amt < i.amount;
    addTx(sme.id, 'early_payment', `${partial ? 'Part-paid' : 'Paid'} ${sup.name} early (${i.number})`, -amt, r.credits,
      `${u.fmtRM(amt)} paid ${days} days early via FPX B2B (simulated) · supplier received ${u.fmtRM(r.supplierReceivesRM)}`, { invoiceId: i.id });
    addTx(sup.id, 'reward_funded', `Early payment from ${sme.name} (${i.number})`, r.supplierReceivesRM, 0,
      `${u.fmtRM(amt)} paid ${days} days early · you funded ${u.fmtTC(r.credits)} (${u.fmtRM(r.rewardRM)})`, { invoiceId: i.id });
    save();
    return Object.assign({ days, amount: amt }, r);
  }

  /** Work out an extension request without saving it. */
  function previewExtension(invId, days) {
    const i = invoice(invId);
    const amt = remaining(i);
    const calc = R.extension(amt, days);
    const a = activeAgreement(i.smeId, i.supplierId);
    const sup = biz(i.supplierId);
    const usable = usableAt(i.smeId, i.supplierId);
    const funded = fundedBy(i.smeId, i.supplierId);
    const decision = R.decideExtension({
      hasAgreement: !!a, usableCredits: usable, needed: calc.needed, aboveMinimum: calc.aboveMinimum,
      days, amountRM: amt, agreement: a || {}, outstandingRM: outstandingExtensions(sup.id), capRM: sup.capRM,
      onlyOwnCredits: usable < calc.needed && funded > 0 && usable + funded >= calc.needed,
    });
    return Object.assign({ invoice: i, supplier: sup, agreement: a, amountRM: amt, usable, funded, newDueDate: u.addDays(i.dueDate, days) }, calc, decision);
  }

  function extensionBlock(i) {
    if (i.rejected) return 'The supplier rejected this invoice.';
    if (!i.confirmed) return 'The supplier hasn’t confirmed this invoice yet.';
    if (remaining(i) <= 0) return 'This invoice is already fully paid.';
    if (pendingRequestFor(i.id)) return 'An extension request for this invoice is already waiting for the supplier.';
    if (i.dueDate < u.todayISO()) return 'The due date has already passed.';
    return null;
  }

  function requestExtension(invId, days) {
    const i = invoice(invId);
    const block = extensionBlock(i);
    if (block) throw new Error(block);
    const p = previewExtension(invId, days);
    if (p.outcome === 'blocked') throw new Error(p.reasons.map((r) => r.text).join(' '));
    const avail = lotsFor(i.smeId).map((l) => ({ id: l.id, source: l.source, available: l.remaining - l.held, date: l.date }));
    const picks = R.pickLots(avail, i.supplierId, p.needed);
    if (!picks) throw new Error('Not enough usable credits.');
    picks.forEach((pk) => { db().lots.find((l) => l.id === pk.lotId).held += pk.amount; });
    const rq = {
      id: u.uid('rq'), invoiceId: i.id, smeId: i.smeId, supplierId: i.supplierId, days, amountRM: p.amountRM,
      needed: p.needed, feeRM: p.feeRM, supplierCredits: p.supplierCredits, status: 'pending', reasons: p.reasons,
      held: picks, createdAt: new Date().toISOString(), decidedAt: null,
    };
    db().requests.push(rq);
    if (p.outcome === 'instant') {
      approve(rq.id, true);
    } else {
      addTx(i.smeId, 'extension_requested', `Asked ${p.supplier.name} for ${days} extra days (${i.number})`, 0, 0,
        `${u.fmtTC(p.needed)} on hold · waiting for supplier approval`, { invoiceId: i.id });
      save();
    }
    return { outcome: p.outcome, request: rq, preview: p };
  }

  /**
   * Ask a supplier for extra days without using any credits. It must stay within the agreement's day
   * limit, always goes to the supplier for a manual decision, and no credits are held or deducted.
   */
  function requestNoCreditExtension(invId, days) {
    const i = invoice(invId);
    const block = extensionBlock(i);
    if (block) throw new Error(block);
    const a = activeAgreement(i.smeId, i.supplierId);
    if (!a) throw new Error('You need an active 12-month agreement with this supplier first.');
    days = Math.floor(Number(days));
    if (!(days >= 1 && days <= a.maxDays)) throw new Error(`Choose between 1 and ${a.maxDays} extra days (your agreement's limit).`);
    const sup = biz(i.supplierId);
    const amt = remaining(i);
    const reasons = [{ code: 'no_credits', text: 'No credits used: the supplier approves or declines this request.' }];
    if (outstandingExtensions(sup.id) + amt > sup.capRM) reasons.push({ code: 'over_cap', text: 'Approving this would take the supplier over their total extension cap.' });
    const rq = {
      id: u.uid('rq'), type: 'no_credit', invoiceId: i.id, smeId: i.smeId, supplierId: i.supplierId, days, amountRM: amt,
      needed: 0, feeRM: 0, supplierCredits: 0, status: 'pending', reasons, held: [],
      createdAt: new Date().toISOString(), decidedAt: null,
    };
    db().requests.push(rq);
    addTx(i.smeId, 'extension_requested', `Asked ${sup.name} for ${days} extra days without credits (${i.number})`, 0, 0,
      'No credits used · waiting for supplier approval', { invoiceId: i.id });
    save();
    return rq;
  }

  function approve(rqId, instant = false) {
    const rq = request(rqId);
    if (!rq || rq.status !== 'pending') throw new Error('This request is no longer pending.');
    const i = invoice(rq.invoiceId);
    const sme = biz(rq.smeId);
    const sup = biz(rq.supplierId);
    if (rq.type === 'no_credit') {
      const from = i.dueDate;
      i.dueDate = u.addDays(i.dueDate, rq.days);
      i.extensions.push({ days: rq.days, credits: 0, noCredits: true, from, to: i.dueDate, at: new Date().toISOString() });
      rq.status = 'approved';
      rq.decidedAt = new Date().toISOString();
      addTx(sme.id, 'extension', `Extra time from ${sup.name} without credits (${i.number})`, 0, 0,
        `+${rq.days} days, new due date ${u.fmtDate(i.dueDate)} · approved by supplier · no credits used`, { invoiceId: i.id });
      addTx(sup.id, 'extension_no_credits', `Extra time given to ${sme.name} without credits (${i.number})`, 0, 0,
        `+${rq.days} days on ${u.fmtRM(rq.amountRM)} · no credits involved`, { invoiceId: i.id });
      save();
      return rq;
    }
    rq.held.forEach((h) => {
      const l = db().lots.find((x) => x.id === h.lotId);
      l.held -= h.amount;
      l.remaining -= h.amount;
    });
    const from = i.dueDate;
    i.dueDate = u.addDays(i.dueDate, rq.days);
    i.extensions.push({ days: rq.days, credits: rq.needed, from, to: i.dueDate, at: new Date().toISOString() });
    rq.status = 'approved';
    rq.instant = instant;
    rq.decidedAt = new Date().toISOString();
    db().lots.push({ id: u.uid('lot'), owner: sup.id, source: 'redemption', original: rq.supplierCredits, remaining: rq.supplierCredits, held: 0, date: u.todayISO(), state: 'new', note: `From ${sme.name} extension (${i.number})` });
    addTx(sme.id, 'extension', `Extra time from ${sup.name} (${i.number})`, 0, -rq.needed,
      `+${rq.days} days, new due date ${u.fmtDate(i.dueDate)} · ${instant ? 'approved instantly' : 'approved by supplier'}`, { invoiceId: i.id });
    addTx(sup.id, 'credits_received', `Extension ${instant ? 'auto-approved' : 'approved'} for ${sme.name} (${i.number})`, 0, rq.supplierCredits,
      `+${rq.days} days · ${u.fmtTC(rq.needed)} used · TimeCredit fee ${u.fmtRM(rq.feeRM)} · you receive ${u.fmtTC(rq.supplierCredits)}`, { invoiceId: i.id });
    save();
    return rq;
  }

  function decline(rqId) {
    const rq = request(rqId);
    if (!rq || rq.status !== 'pending') throw new Error('This request is no longer pending.');
    rq.held.forEach((h) => { db().lots.find((x) => x.id === h.lotId).held -= h.amount; });
    rq.status = 'declined';
    rq.decidedAt = new Date().toISOString();
    const i = invoice(rq.invoiceId);
    addTx(rq.smeId, 'extension_declined', `${biz(rq.supplierId).name} declined extra time (${i.number})`, 0, 0,
      rq.type === 'no_credit' ? 'No credits were involved' : `${u.fmtTC(rq.needed)} released back to your balance`, { invoiceId: i.id });
    save();
  }

  function confirmInvoice(invId) {
    const i = invoice(invId);
    i.confirmed = true;
    i.confirmedAt = new Date().toISOString();
    addTx(i.smeId, 'invoice_confirmed', `${biz(i.supplierId).name} confirmed invoice ${i.number}`, 0, 0, u.fmtRM(i.amount), { invoiceId: i.id });
    save();
  }
  function rejectInvoice(invId) {
    const i = invoice(invId);
    i.rejected = true;
    addTx(i.smeId, 'invoice_rejected', `${biz(i.supplierId).name} rejected invoice ${i.number}`, 0, 0, 'The supplier says this invoice isn’t genuine.', { invoiceId: i.id });
    save();
  }

  function addInvoice(data) {
    const i = {
      id: u.uid('inv'), smeId: data.smeId, supplierId: data.supplierId, number: data.number,
      issueDate: data.issueDate, dueDate: data.dueDate, originalDueDate: data.dueDate, amount: R.round2(data.amount),
      paid: 0, payments: [], extensions: [], confirmed: false, confirmedAt: null, rejected: false,
      createdAt: new Date().toISOString(), source: data.source || 'ocr',
    };
    db().invoices.push(i);
    addTx(i.smeId, 'invoice_scanned', `Scanned invoice ${i.number} from ${biz(i.supplierId).name}`, 0, 0, `${u.fmtRM(i.amount)} · sent to supplier to confirm`, { invoiceId: i.id });
    save();
    return i;
  }
  function isDuplicate(supplierId, number, smeId) {
    const n = String(number).trim().toLowerCase();
    return db().invoices.some((i) => i.supplierId === supplierId && i.smeId === smeId && i.number.trim().toLowerCase() === n);
  }

  function setPlan(bizId, plan) {
    const b = biz(bizId);
    const old = b.plan;
    b.plan = plan;
    addTx(bizId, 'plan', `Plan changed: ${PLANS[old].name} → ${PLANS[plan].name}`, 0, 0, `${u.fmtRM(PLANS[plan].price, { dec: 0 })}/month · demo only, no payment taken`);
    save();
  }

  function keepLot(lotId) {
    const l = db().lots.find((x) => x.id === lotId);
    l.state = 'kept';
    save();
  }
  function cashOut(bizId, lotIds) {
    const b = biz(bizId);
    if (b.type !== 'supplier') throw new Error('Only suppliers can cash out credits.');
    let total = 0;
    lotIds.forEach((id) => {
      const l = db().lots.find((x) => x.id === id && x.owner === bizId);
      if (!l || l.remaining - l.held <= 0) return;
      total += l.remaining - l.held;
      l.remaining = l.held;
      l.state = 'cashed';
    });
    if (!total) throw new Error('Nothing to cash out.');
    const rm = R.creditsToRM(total);
    addTx(bizId, 'cash_out', `Cashed out to ${b.bank.name} ${b.bank.masked}`, rm, -total, `${u.fmtTC(total)} cancelled · simulated bank transfer`);
    save();
    return { credits: total, rm };
  }

  /* Agreements */
  function draftAgreement(smeId, supplierId) {
    const existing = agreementBetween(smeId, supplierId);
    if (existing) return existing;
    const s = biz(supplierId);
    const a = {
      id: u.uid('ag'), smeId, supplierId, status: 'draft', version: 1, createdAt: new Date().toISOString(),
      start: null, end: null, maxDays: s.defaults.maxDays, maxAmount: s.defaults.maxAmount, partial: s.defaults.partial,
      smeSignedAt: null, supplierSignedAt: null, shareCashflow: true, proposal: null, renewalRequested: false,
    };
    db().agreements.push(a);
    save();
    return a;
  }
  function activate(a) {
    a.status = 'active';
    a.start = u.todayISO();
    a.end = agreementEnd(a.start);
    addTx(a.smeId, 'agreement', `12-month agreement active with ${biz(a.supplierId).name}`, 0, 0, `${u.fmtDate(a.start)} – ${u.fmtDate(a.end)}`);
    addTx(a.supplierId, 'agreement', `12-month agreement active with ${biz(a.smeId).name}`, 0, 0, `${u.fmtDate(a.start)} – ${u.fmtDate(a.end)}`);
  }
  /** role: 'sme' | 'supplier'. changes: optional {maxDays,maxAmount,partial} edits made by the signer. */
  function signAgreement(agId, role, changes) {
    const a = agreement(agId);
    const now = new Date().toISOString();
    const changed = changes && (changes.maxDays !== a.maxDays || changes.maxAmount !== a.maxAmount || changes.partial !== a.partial);
    if (changed) Object.assign(a, { maxDays: changes.maxDays, maxAmount: changes.maxAmount, partial: changes.partial });
    if (role === 'sme') {
      if (changes && 'shareCashflow' in changes) a.shareCashflow = changes.shareCashflow;
      a.smeSignedAt = now;
      if (changed) a.supplierSignedAt = null;
    } else {
      a.supplierSignedAt = now;
      if (changed) a.smeSignedAt = null; // the SME must re-sign the changed terms
    }
    if (a.smeSignedAt && a.supplierSignedAt) activate(a);
    else a.status = a.smeSignedAt ? 'pending_supplier' : 'pending_sme';
    save();
    return a;
  }
  /** Propose a change to an active agreement; it applies only when the other side signs it. */
  function proposeUpdate(agId, role, changes) {
    const a = agreement(agId);
    a.proposal = Object.assign({ by: role, at: new Date().toISOString() }, changes);
    save();
  }
  function acceptUpdate(agId) {
    const a = agreement(agId);
    const p = a.proposal;
    Object.assign(a, { maxDays: p.maxDays, maxAmount: p.maxAmount, partial: p.partial });
    a.version += 1;
    const now = new Date().toISOString();
    a.smeSignedAt = now;
    a.supplierSignedAt = now;
    a.proposal = null;
    addTx(a.smeId, 'agreement', `Agreement with ${biz(a.supplierId).name} updated (version ${a.version})`, 0, 0, 'Signed by both sides');
    addTx(a.supplierId, 'agreement', `Agreement with ${biz(a.smeId).name} updated (version ${a.version})`, 0, 0, 'Signed by both sides');
    save();
  }
  function renew(agId) {
    const a = agreement(agId);
    a.end = agreementEnd(u.addDays(a.end, 1)); // the next 12 months start the day after the current end
    a.renewalRequested = false;
    addTx(a.smeId, 'agreement', `Agreement with ${biz(a.supplierId).name} renewed`, 0, 0, `Now ends ${u.fmtDate(a.end)}`);
    addTx(a.supplierId, 'agreement', `Agreement with ${biz(a.smeId).name} renewed`, 0, 0, `Now ends ${u.fmtDate(a.end)}`);
    save();
  }

  function registerBusiness(data) {
    const id = u.uid(data.type === 'sme' ? 'sme' : 'sup');
    const b = {
      // Everything in this prototype is a demo, so new businesses get the "(demo)" label too.
      id, type: data.type, demo: true, name: /\(demo\)\s*$/i.test(data.name.trim()) ? data.name.trim() : `${data.name.trim()} (demo)`, contact: data.contact, email: data.email.toLowerCase(),
      ssm: data.ssm, location: 'Selangor', industry: data.industry || (data.type === 'sme' ? 'Food business' : 'Food supply'),
      description: '', plan: 'free', joined: u.todayISO(), team: [{ name: data.contact, email: data.email, role: 'Owner' }],
    };
    if (data.type === 'sme') Object.assign(b, { cash: 0, safetyBuffer: 0, shareCashflow: !!data.shareCashflow });
    else Object.assign(b, { category: data.category || 'packaging', products: [], billLabel: 'supplier bill', defaults: { maxDays: 14, maxAmount: 8000, partial: true }, capRM: 30000, bank: { name: 'Demo Bank A (demo)', masked: '•••• 0000' } });
    db().businesses.push(b);
    addTx(id, 'account', 'Account created', 0, 0, 'Platform terms and privacy notice accepted');
    save();
    return b;
  }
  function findByEmail(email) {
    const e = String(email).trim().toLowerCase();
    return db().businesses.find((b) => b.email === e) || null;
  }

  return {
    PLANS, FEATURES, TERMINATION_REASONS, CATEGORY_LABELS,
    db, save, reset, session, current, login, logout,
    biz, suppliers, invoice, request, agreement, isActive, agreementBetween, activeAgreement, agreementsFor,
    invoicesForSme, invoicesForSupplier, remaining, pendingRequestFor, invStatus,
    lotsFor, balance, usableAt, fundedBy, outstandingExtensions, cashEvents, hasFeature, txFor, addTx, recommendedFor,
    payEarlyBlock, payEarly, previewExtension, extensionBlock, requestExtension, requestNoCreditExtension, approve, decline,
    agreementEnd,
    confirmInvoice, rejectInvoice, addInvoice, isDuplicate, setPlan, keepLot, cashOut,
    draftAgreement, signAgreement, proposeUpdate, acceptUpdate, renew, registerBusiness, findByEmail,
  };
})();
