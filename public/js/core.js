/* نواة SmartBroker: كل قواعد العمل والصلاحيات في مكان واحد.
   يستخدمها الخادم (server/server.js) مع SQLite، وتستخدمها النسخة المعروضة في المتصفح مع قاعدتها. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.SBCore = make(); })(typeof self !== 'undefined' ? self : this, function () {
  const STAGES = [
    { name: 'بانتظار الوصول', full: 'بانتظار الوصول من المتجر', icon: 'box', text: 'سجّلنا الشحنة، وننتظر وصولها من المتجر.' },
    { name: 'وصل المستودع', full: 'تم استلام الشحنة في المستودع', icon: 'house', text: 'استلمنا طردك في المستودع وسجّلناه على رمز حسابك.' },
    { name: 'قيد التجهيز', full: 'قيد التجهيز', icon: 'scale', text: 'نزن طردك ونجهّزه للشحن.' },
    { name: 'تم الشحن', full: 'تم الشحن', icon: 'plane', text: 'غادر طردك المستودع، وهو في طريقه إلى فلسطين.' },
    { name: 'وصل إلى فلسطين', full: 'وصلت إلى فلسطين', icon: 'pin', text: 'وصل طردك إلى فلسطين، ونجهّزه للتسليم.' },
    { name: 'جاهز للاستلام', full: 'جاهزة للاستلام أو التوصيل', icon: 'truck', text: 'طردك جاهز للاستلام أو التوصيل.' },
    { name: 'تم التسليم', full: 'تم التسليم', icon: 'door', text: 'تم تسليم طردك. نتمنى أن يعجبك.' }
  ];
  const LAST = 6, READY = 5, SHIPPED = 3;
  const WAYS = { home: 'توصيل إلى البيت', point: 'نقطة قريبة' };
  const PAY = { cash: 'نقدًا', transfer: 'تحويل بنكي', wallet: 'محفظة إلكترونية', other: 'طريقة أخرى' };
  const ALL = ['customers', 'customers.edit', 'create', 'weigh', 'costs', 'costs.edit', 'pay', 'notify', 'reports', 'staff', 'settings', 'delete', 'logs'];
  const ROLES = {
    manager: { name: 'مدير', about: 'كل الصلاحيات، بما فيها الموظفون والإعدادات', can: ALL, stages: [0, 6] },
    warehouse: { name: 'موظف مستودع', about: 'إنشاء الشحنات ووزنها وتحديثها حتى الشحن', can: ['customers', 'create', 'weigh'], stages: [0, 3] },
    delivery: { name: 'موظف توصيل', about: 'التحديث من الوصول إلى فلسطين حتى التسليم، وتسجيل الدفع', can: ['customers', 'costs', 'pay', 'notify'], stages: [4, 6] },
    accountant: { name: 'محاسب', about: 'التكاليف والدفعات والتقارير', can: ['customers', 'costs', 'costs.edit', 'pay', 'notify', 'reports'], stages: null },
    support: { name: 'خدمة زبائن', about: 'حسابات الزبائن وإنشاء الشحنات والإشعارات', can: ['customers', 'customers.edit', 'create', 'costs', 'notify'], stages: null }
  };
  const DEFAULTS = { perKg: null, handling: 0, home: 0, point: 0, divisor: 5000, rates: { ILS: 1, JOD: null, USD: null }, address: { line: '', city: '', country: '', postal: '', phone: '' }, whatsapp: '', register: true };

  class Fail extends Error { constructor(message, status = 400, field) { super(message); this.status = status; this.field = field; } }
  const need = (ok, message, field, status) => { if (!ok) throw new Fail(message, status || 400, field); };
  const latin = (v) => String(v ?? '').replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/٫/g, '.');
  const text = (v, max = 80) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
  const num = (v) => { const s = latin(v).replace(/,/g, '.').trim(); return s === '' ? NaN : Number(s); };
  const cash = (v, label, field) => { if (v === '' || v == null) return 0; const n = num(v); need(n >= 0 && n < 1e6, `${label}: اكتب رقمًا صحيحًا.`, field); return Math.round(n * 100) / 100; };
  const phone = (v) => { const s = latin(v).replace(/[^\d+]/g, ''); return s.replace(/^00/, '+'); };
  const mail = (v) => text(v, 90).toLowerCase();
  const isMail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const rand = (n) => { const a = new Uint32Array(n); crypto.getRandomValues(a); return a; };
  const uid = (p) => p + Date.now().toString(36) + rand(1)[0].toString(36);
  const luhn = (s) => { let t = 0; [...s].reverse().forEach((c, i) => { let d = +c; if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; } t += d; }); return (10 - t % 10) % 10; };
  const password = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return [...rand(10)].map((x) => a[x % a.length]).join(''); };
  const volume = (d, div) => (d && d.l && d.w && d.h ? Math.round(d.l * d.w * d.h / (div || 5000) * 100) / 100 : 0);
  const billable = (p, set) => Math.max(p.weight || 0, volume(p.dims, set.divisor));
  const total = (c) => Math.max(0, Math.round((c.ship + c.handling + c.customs + c.delivery - c.discount) * 100) / 100);

  const settings = async (x) => { const s = await x.store.get('settings', 'main'); return { ...DEFAULTS, ...s, rates: { ...DEFAULTS.rates, ...s?.rates }, address: { ...DEFAULTS.address, ...s?.address } }; };
  const can = (x, k) => ROLES[x.staff.role].can.includes(k);
  const allow = (x, k) => need(can(x, k), 'لا تملك صلاحية لهذه العملية.', null, 403);
  const log = (x, what, ref) => { const id = uid('l'); return x.store.put('logs', id, { id, t: x.now(), by: x.staff ? x.staff.name : x.customer ? `الزبون ${x.customer.name}` : 'النظام', what, ref: ref || '' }); };
  const mark = (x, p, kind, words, extra) => { p.log.push({ t: x.now(), by: x.staff ? x.staff.name : 'الزبون', kind, text: words, ...extra }); p.updated = x.now(); };
  const tell = async (x, customer, p, words, kind) => {
    if (kind !== 'custom' && customer.notify && customer.notify[kind] === false) return false;
    const id = uid('n'); await x.store.put('notes', id, { id, customer: customer.id, p: p ? p.id : '', text: words, t: x.now(), read: false, by: x.staff ? x.staff.name : 'النظام' }); return true;
  };
  const customerOf = async (x, id) => { const c = await x.store.get('customers', text(id, 40)); need(c, 'لم نجد هذا الزبون.', 'customer', 404); return c; };
  const parcelOf = async (x, id) => { const p = await x.store.get('parcels', text(id, 40).toUpperCase()); need(p && !p.removed, 'لم نجد هذه الشحنة.', null, 404); return p; };
  const mine = async (x, id) => { const p = await x.store.get('parcels', text(id, 40).toUpperCase()); need(p && p.customer === x.customer.id, 'لم نجد هذه الشحنة في حسابك.', null, 404); return p; };
  const free = async (x, field, value, self) => !value || !(await x.store.where('customers', field, value)).some((c) => c.id !== self);

  const newId = async (x) => { for (;;) { const n = String(1000000 + rand(1)[0] % 9000000), id = `SB-${n}${luhn(n)}`; if (!(await x.store.get('parcels', id))) return id; } };
  const makeParcel = async (x, customer, d, source) => {
    const ref = latin(text(d.ref, 40)).toUpperCase(), items = text(d.items, 80), store = text(d.store, 30), value = num(d.value);
    need(store, 'اختر المتجر.', 'store');
    if (source === 'customer' || ref) need(/^[A-Z0-9-]{5,}$/.test(ref), 'اكتب الرقم كما وصلك، 5 خانات على الأقل بأحرف إنجليزية وأرقام.', 'ref');
    if (ref) need(!(await x.store.where('parcels', 'ref', ref)).some((p) => !p.removed), 'رقم المتجر هذا مضاف من قبل.', 'ref');
    need(items, 'اكتب ما في الطرد باختصار.', 'items');
    need(value >= 0 && value < 1e6 && (source === 'staff' || value > 0), 'اكتب قيمة صحيحة أكبر من صفر.', 'value');
    const t = x.now(), at = source === 'staff' && Number(d.at) === 1 ? 1 : 0, times = Array(7).fill(null); times[0] = t; if (at) times[1] = t;
    const p = { id: await newId(x), customer: customer.id, store, ref, items, value: Math.round(value * 100) / 100, way: WAYS[d.way] ? d.way : customer.way, at, times, weight: null, dims: null, cost: null, paid: null, log: [], source, created: t, updated: t, removed: false };
    mark(x, p, 'status', source === 'staff' ? 'أنشأ الشحنة وربطها بالزبون' : 'أضاف الشحنة من حسابه', { at });
    return p;
  };
  const makeCustomer = async (x, d, old) => {
    const c = old || { id: '', created: x.now(), active: true, cur: 'ILS', notify: { move: true, ready: true, cost: true }, pass: null };
    const name = text(d.name, 50), em = mail(d.email), ph = phone(d.phone);
    need(name.length >= 2, 'اكتب الاسم.', 'name'); need(!em || isMail(em), 'تأكد من البريد، مثال: name@example.com', 'email'); need(!ph || /^\+?\d{7,15}$/.test(ph), 'تأكد من رقم الهاتف.', 'phone');
    need(em || ph, 'اكتب البريد أو رقم الهاتف، ليتمكن الزبون من الدخول.', 'phone');
    need(await free(x, 'email', em, c.id), 'هذا البريد مستخدم في حساب آخر.', 'email'); need(await free(x, 'phone', ph, c.id), 'هذا الرقم مستخدم في حساب آخر.', 'phone');
    Object.assign(c, { name, email: em, phone: ph, city: text(d.city, 40), way: WAYS[d.way] ? d.way : c.way || 'home' });
    if (!old) { const all = await x.store.all('customers'); c.id = `SB-${Math.max(10000, ...all.map((k) => +k.id.slice(3) || 0)) + 1}`; }
    return c;
  };
  const strong = (v) => need(String(v || '').length >= 8, 'كلمة المرور 8 خانات على الأقل.', 'password');
  const hashFor = async (x, v) => (x.open ? null : x.hash(v));
  const bare = ({ pass, ...c }) => c;
  const priced = async (x, p, d, set) => ({ ship: cash(d.ship, 'الشحن', 'ship'), handling: cash(d.handling, 'التجهيز', 'handling'), customs: cash(d.customs, 'الجمارك والرسوم', 'customs'), delivery: cash(d.delivery, 'التوصيل', 'delivery'), discount: cash(d.discount, 'الخصم', 'discount'), note: text(d.note, 140), kg: billable(p, set) || null, t: x.now() });
  const money = (n) => `${n} شيكل`;

  /* ---------- العمليات ---------- */
  const PUBLIC = {
    async 'pub.status'(x) { const s = await settings(x); return { setup: !(await x.store.all('staff')).length, register: s.register !== false }; },
    async 'pub.track'(x, d) { const p = await x.store.get('parcels', latin(text(d.id, 40)).toUpperCase()); if (!p || p.removed) return null; return { id: p.id, store: p.store, at: p.at, times: p.times }; },
    async 'auth.setup'(x, d) {
      need(!(await x.store.all('staff')).length, 'تم إعداد النظام من قبل.', null, 409);
      const name = text(d.name, 50), em = mail(d.email); need(name.length >= 2, 'اكتب اسمك.', 'name'); need(isMail(em), 'اكتب بريدًا صحيحًا.', 'email'); if (!x.open) strong(d.password);
      const s = { id: uid('s'), name, email: em, role: 'manager', active: true, created: x.now(), pass: await hashFor(x, d.password) }; await x.store.put('staff', s.id, s); await log(x, `أنشأ حساب المدير الأول: ${name}`); return { kind: 'staff', id: s.id };
    },
    async 'auth.staff'(x, d) {
      if (x.open) { const s = await x.store.get('staff', text(d.id, 60)); need(s && s.active, 'هذا الحساب موقوف.', null, 403); return { kind: 'staff', id: s.id }; }
      const s = (await x.store.where('staff', 'email', mail(d.login)))[0], ok = await x.verify(d.password, s ? s.pass : null); need(ok && s.active, 'البريد أو كلمة المرور غير صحيحة.', 'password', 401); return { kind: 'staff', id: s.id };
    },
    async 'auth.customer'(x, d) {
      if (x.open) { const c = await x.store.get('customers', text(d.id, 60)); need(c && c.active, 'هذا الحساب موقوف. تواصل معنا لتفعيله.', null, 403); return { kind: 'customer', id: c.id }; }
      const l = mail(d.login), c = (await x.store.where('customers', l.includes('@') ? 'email' : 'phone', l.includes('@') ? l : phone(l) || '-'))[0], ok = await x.verify(d.password, c ? c.pass : null);
      need(ok, 'بيانات الدخول غير صحيحة.', 'password', 401); need(c.active, 'هذا الحساب موقوف. تواصل معنا لتفعيله.', null, 403); return { kind: 'customer', id: c.id };
    },
    async 'auth.register'(x, d) { need((await settings(x)).register !== false, 'التسجيل مغلق حاليًا. تواصل معنا لإنشاء حسابك.', null, 403); if (!x.open) strong(d.password); const c = await makeCustomer(x, d); c.pass = await hashFor(x, d.password); await x.store.put('customers', c.id, c); await log(x, `سجّل زبون جديد: ${c.name}`, c.id); return { kind: 'customer', id: c.id }; }
  };

  const CUSTOMER = {
    async 'me.state'(x) {
      const s = await settings(x), c = x.customer, ps = (await x.store.where('parcels', 'customer', c.id)).filter((p) => !p.removed).sort((a, b) => b.updated - a.updated), ns = (await x.store.where('notes', 'customer', c.id)).sort((a, b) => b.t - a.t).slice(0, 200);
      return { user: { code: c.id, name: c.name, phone: c.phone, email: c.email, city: c.city, way: c.way, cur: c.cur, notify: c.notify }, notes: ns.map(({ id, p, text: t, t: at, read }) => ({ id, p, text: t, t: at, read })), rates: s.rates, address: s.address, whatsapp: s.whatsapp,
        parcels: ps.map((p) => ({ id: p.id, store: p.store, ref: p.ref, items: p.items, value: p.value, way: p.way, at: p.at, times: p.times, weight: p.weight, dims: p.dims, kg: billable(p, s) || null, cost: p.cost ? { ...p.cost, total: total(p.cost) } : null, paid: p.paid ? { t: p.paid.t, method: PAY[p.paid.method] } : null, updated: p.updated, own: p.source === 'customer' })) };
    },
    async 'me.add'(x, d) { const p = await makeParcel(x, x.customer, d, 'customer'); await x.store.put('parcels', p.id, p); await tell(x, x.customer, p, STAGES[0].text, 'move'); return { id: p.id }; },
    async 'me.way'(x, d) {
      const p = await mine(x, d.id); need(p.at < READY, 'لا يمكن تغيير طريقة الاستلام بعد أن يصبح الطرد جاهزًا.'); need(WAYS[d.way], 'اختر طريقة الاستلام.'); if (p.way === d.way) return {};
      need(!p.paid, 'دُفعت تكلفة هذه الشحنة. تواصل معنا لتغيير طريقة الاستلام.'); p.way = d.way; if (p.cost) p.cost.delivery = (await settings(x))[d.way] || 0; mark(x, p, 'edit', `غيّر طريقة الاستلام إلى: ${WAYS[d.way]}`); await x.store.put('parcels', p.id, p); return {};
    },
    async 'me.remove'(x, d) { const p = await mine(x, d.id); need(p.at === 0 && p.source === 'customer', 'لا يمكن حذف هذه الشحنة.'); p.removed = true; mark(x, p, 'edit', 'حذف الشحنة من حسابه'); await x.store.put('parcels', p.id, p); return {}; },
    async 'me.restore'(x, d) { const p = await mine(x, d.id); need(p.removed && p.at === 0, 'لا يمكن استعادة هذه الشحنة.'); p.removed = false; mark(x, p, 'edit', 'استعاد الشحنة'); await x.store.put('parcels', p.id, p); return {}; },
    async 'me.read'(x, d) { for (const n of await x.store.where('notes', 'customer', x.customer.id)) if (!n.read && (d.all || n.id === d.id)) await x.store.put('notes', n.id, { ...n, read: true }); return {}; },
    async 'me.save'(x, d) { const c = await makeCustomer(x, d, { ...x.customer }); await x.store.put('customers', c.id, c); return {}; },
    async 'me.prefs'(x, d) { const c = { ...x.customer, notify: { ...x.customer.notify } }; if (DEFAULTS.rates[d.cur] !== undefined) c.cur = d.cur; for (const k of ['move', 'ready', 'cost']) if (typeof d[k] === 'boolean') c.notify[k] = d[k]; await x.store.put('customers', c.id, c); return {}; },
    async 'me.password'(x, d) { need(!x.open, 'غير متاح في هذه النسخة.'); need(await x.verify(d.old, x.customer.pass), 'كلمة المرور الحالية غير صحيحة.', 'old'); strong(d.password); await x.store.put('customers', x.customer.id, { ...x.customer, pass: await x.hash(d.password) }); return {}; }
  };

  const slim = (x, set) => (p) => { const { log: l, removed, ...o } = p; o.kg = billable(p, set) || null; if (!can(x, 'costs')) { delete o.cost; delete o.paid; delete o.value; } else if (o.cost) o.cost = { ...o.cost, total: total(o.cost) }; return o; };
  const STAFF = {
    async 'ad.state'(x) {
      const s = await settings(x), r = ROLES[x.staff.role], by = (a, b) => b.t - a.t;
      return { me: { id: x.staff.id, name: x.staff.name, email: x.staff.email, role: x.staff.role, can: r.can, stages: r.stages }, settings: s,
        parcels: (await x.store.all('parcels')).filter((p) => !p.removed).map(slim(x, s)).sort((a, b) => b.updated - a.updated), customers: (await x.store.all('customers')).map(bare).sort((a, b) => b.created - a.created),
        notes: can(x, 'notify') ? (await x.store.all('notes')).sort(by).slice(0, 300) : [], staff: can(x, 'staff') ? (await x.store.all('staff')).map(bare).sort((a, b) => a.created - b.created) : [], logs: can(x, 'logs') ? (await x.store.all('logs')).sort(by).slice(0, 400) : [] };
    },
    async 'ad.parcel'(x, d) { const p = await parcelOf(x, d.id); return { log: p.log.filter((e) => can(x, 'costs') || !['cost', 'pay'].includes(e.kind)) }; },
    async 'ad.create'(x, d) { allow(x, 'create'); const c = await customerOf(x, d.customer); need(c.active, 'حساب هذا الزبون موقوف.', 'customer'); const p = await makeParcel(x, c, d, 'staff'); await x.store.put('parcels', p.id, p); await tell(x, c, p, STAGES[p.at].text, 'move'); await log(x, `أنشأ شحنة للزبون ${c.name}`, p.id); return { id: p.id }; },
    async 'ad.edit'(x, d) {
      allow(x, 'create'); const p = await parcelOf(x, d.id), c = await customerOf(x, d.customer || p.customer), items = text(d.items, 80), ref = latin(text(d.ref, 40)).toUpperCase(), ch = []; need(items, 'اكتب ما في الطرد باختصار.', 'items'); need(!ref || /^[A-Z0-9-]{5,}$/.test(ref), 'رقم المتجر غير صحيح.', 'ref');
      if (ref) need(!(await x.store.where('parcels', 'ref', ref)).some((q) => !q.removed && q.id !== p.id), 'رقم المتجر هذا مضاف من قبل.', 'ref');
      if (c.id !== p.customer) { need(!p.paid, 'لا يمكن نقل شحنة مدفوعة إلى زبون آخر.', 'customer'); ch.push(`نقل الشحنة إلى الزبون ${c.name}`); p.customer = c.id; } if (items !== p.items) ch.push('عدّل المحتوى'); if (ref !== p.ref) ch.push('عدّل رقم المتجر'); if (WAYS[d.way] && d.way !== p.way) { ch.push(`غيّر الاستلام إلى: ${WAYS[d.way]}`); p.way = d.way; }
      Object.assign(p, { items, ref, store: text(d.store, 30) || p.store }); mark(x, p, 'edit', ch.join('، ') || 'عدّل بيانات الشحنة'); await x.store.put('parcels', p.id, p); return {};
    },
    async 'ad.weigh'(x, d) {
      allow(x, 'weigh'); const p = await parcelOf(x, d.id), w = num(d.weight), side = (k) => { if (d[k] === '' || d[k] == null) return 0; const n = num(d[k]); need(n > 0 && n <= 500, 'اكتب الأبعاد بالسنتيمتر، بين 1 و500.', k); return Math.round(n * 10) / 10; };
      need(p.at >= 1, 'سجّل وصول الطرد إلى المستودع أولًا.'); need(w > 0 && w <= 1000, 'اكتب الوزن بالكيلوغرام، أكبر من صفر.', 'weight'); const s = { l: side('l'), w: side('w'), h: side('h') }, some = s.l || s.w || s.h; need(!some || (s.l && s.w && s.h), 'اكتب الأبعاد الثلاثة، أو اتركها كلها فارغة.', 'l');
      p.weight = Math.round(w * 100) / 100; p.dims = some ? s : null; mark(x, p, 'weight', `سجّل الوزن ${p.weight} كغم${some ? `، والأبعاد ${s.l}×${s.w}×${s.h} سم` : ''}`); await x.store.put('parcels', p.id, p); await log(x, `وزن الشحنة: ${p.weight} كغم`, p.id); return { stale: !!p.cost };
    },
    async 'ad.status'(x, d) {
      const r = ROLES[x.staff.role].stages, to = d.to === '' || d.to == null ? NaN : Number(d.to), ids = Array.isArray(d.ids) ? d.ids.slice(0, 200) : [d.id]; need(r, 'لا تملك صلاحية تحديث الحالة.', null, 403); need(Number.isInteger(to) && STAGES[to], 'اختر الحالة.', 'to'); need(to >= r[0] && to <= r[1], `صلاحيتك لا تشمل حالة "${STAGES[to].full}".`, 'to', 403);
      const ps = []; for (const id of ids) { const p = await parcelOf(x, id); need(p.at !== to, `الشحنة ${p.id} في هذه الحالة أصلًا.`, 'to'); need(to > p.at || p.at <= r[1], 'هذه الشحنة تجاوزت المراحل التي تديرها.', 'to', 403); need(to < SHIPPED || p.weight, `سجّل وزن الشحنة ${p.id} قبل شحنها.`, 'to'); ps.push(p); }
      let told = 0; const note = text(d.note, 200);
      for (const p of ps) {
        const back = to < p.at, from = p.at, c = await customerOf(x, p.customer); if (back) for (let i = to + 1; i <= LAST; i++) p.times[i] = null; if (!back || !p.times[to]) p.times[to] = x.now(); p.at = to;
        mark(x, p, 'status', `${back ? 'أعاد الحالة' : 'غيّر الحالة'} من "${STAGES[from].full}" إلى "${STAGES[to].full}"${note ? `. ملاحظة: ${note}` : ''}`, { at: to }); await x.store.put('parcels', p.id, p); await log(x, `غيّر الحالة إلى: ${STAGES[to].full}`, p.id);
        if (d.tell !== false && await tell(x, c, p, note ? `${STAGES[to].text} ${note}` : STAGES[to].text, to >= READY ? 'ready' : 'move')) told++;
      }
      return { told, count: ps.length };
    },
    async 'ad.cost'(x, d) { allow(x, 'costs.edit'); const p = await parcelOf(x, d.id); need(!p.paid, 'هذه الشحنة مدفوعة. ألغِ الدفعة أولًا لتعديل التكلفة.'); need(p.weight, 'سجّل وزن الطرد أولًا.'); const first = !p.cost, c = await priced(x, p, d, await settings(x)); need(total(c) > 0, 'المجموع يجب أن يكون أكبر من صفر.', 'ship'); need(c.discount <= c.ship + c.handling + c.customs + c.delivery, 'الخصم أكبر من المجموع.', 'discount'); p.cost = c; mark(x, p, 'cost', `${first ? 'أدخل' : 'عدّل'} التكلفة: ${money(total(c))}`); await x.store.put('parcels', p.id, p); await log(x, `التكلفة: ${money(total(c))}`, p.id); const told = d.tell !== false && await tell(x, await customerOf(x, p.customer), p, `${first ? 'حُسبت تكلفة شحنتك' : 'عُدّلت تكلفة شحنتك'}: ${money(total(c))}.`, 'cost'); return { told }; },
    async 'ad.pay'(x, d) { allow(x, 'pay'); const p = await parcelOf(x, d.id), c = await customerOf(x, p.customer); if (d.undo) { need(can(x, 'costs.edit'), 'إلغاء الدفعة يحتاج إلى محاسب أو مدير.', null, 403); need(p.paid, 'لا توجد دفعة لإلغائها.'); p.paid = null; mark(x, p, 'pay', 'ألغى تسجيل الدفعة'); } else { need(p.cost, 'أدخل التكلفة أولًا.'); need(!p.paid, 'هذه الشحنة مدفوعة.'); need(PAY[d.method], 'اختر طريقة الدفع.', 'method'); p.paid = { t: x.now(), method: d.method, by: x.staff.name, total: total(p.cost) }; mark(x, p, 'pay', `سجّل دفع ${money(total(p.cost))} (${PAY[d.method]})`); await tell(x, c, p, `استلمنا دفعتك: ${money(total(p.cost))}. شكرًا لك.`, 'cost'); } await x.store.put('parcels', p.id, p); await log(x, p.paid ? `سجّل دفعة ${money(total(p.cost))}` : 'ألغى دفعة', p.id); return {}; },
    async 'ad.memo'(x, d) { const p = await parcelOf(x, d.id), m = text(d.text, 300); need(m, 'اكتب الملاحظة.', 'text'); mark(x, p, 'memo', m); await x.store.put('parcels', p.id, p); return {}; },
    async 'ad.delete'(x, d) { allow(x, 'delete'); const p = await parcelOf(x, d.id); need(!p.paid, 'لا يمكن حذف شحنة مدفوعة.'); p.removed = true; mark(x, p, 'edit', 'حذف الشحنة'); await x.store.put('parcels', p.id, p); await log(x, 'حذف الشحنة', p.id); return {}; },
    async 'ad.undelete'(x, d) { allow(x, 'delete'); const p = await x.store.get('parcels', text(d.id, 40)); need(p && p.removed, 'لا توجد شحنة محذوفة بهذا الرقم.', null, 404); p.removed = false; mark(x, p, 'edit', 'استعاد الشحنة'); await x.store.put('parcels', p.id, p); await log(x, 'استعاد الشحنة', p.id); return {}; },
    async 'ad.customer'(x, d) { allow(x, 'customers.edit'); const old = d.id ? await customerOf(x, d.id) : null, c = await makeCustomer(x, d, old && { ...old }); let pw; if (!old && !x.open) { pw = password(); c.pass = await x.hash(pw); } c.memo = text(d.memo, 300); await x.store.put('customers', c.id, c); await log(x, `${old ? 'عدّل بيانات' : 'أضاف'} الزبون ${c.name}`, c.id); return { id: c.id, password: pw }; },
    async 'ad.customerActive'(x, d) { allow(x, 'customers.edit'); const c = await customerOf(x, d.id); await x.store.put('customers', c.id, { ...c, active: !!d.active }); await log(x, `${d.active ? 'فعّل' : 'أوقف'} حساب الزبون ${c.name}`, c.id); return { drop: d.active ? null : { kind: 'customer', id: c.id } }; },
    async 'ad.customerPass'(x, d) { allow(x, 'customers.edit'); need(!x.open, 'كلمات المرور تعمل في النظام المنشور فقط.'); const c = await customerOf(x, d.id), pw = password(); await x.store.put('customers', c.id, { ...c, pass: await x.hash(pw) }); await log(x, `أعاد كلمة مرور الزبون ${c.name}`, c.id); return { password: pw, drop: { kind: 'customer', id: c.id } }; },
    async 'ad.notify'(x, d) { allow(x, 'notify'); const m = text(d.text, 300); need(m.length >= 3, 'اكتب نص الإشعار.', 'text'); const p = d.parcel ? await parcelOf(x, d.parcel) : null, list = d.customer === 'all' ? (need(x.staff.role === 'manager', 'الإرسال إلى كل الزبائن يحتاج إلى مدير.', null, 403), (await x.store.all('customers')).filter((c) => c.active)) : [await customerOf(x, p ? p.customer : d.customer)]; need(list.length, 'لا يوجد زبائن بعد.'); for (const c of list) await tell(x, c, p, m, 'custom'); if (p) { mark(x, p, 'note', `أرسل إشعارًا للزبون: ${m}`); await x.store.put('parcels', p.id, p); } await log(x, `أرسل إشعارًا إلى ${list.length === 1 ? list[0].name : `${list.length} من الزبائن`}`, p ? p.id : ''); return { count: list.length }; },
    async 'ad.staff'(x, d) {
      allow(x, 'staff'); const all = await x.store.all('staff'), old = d.id ? all.find((s) => s.id === d.id) : null; need(!d.id || old, 'لم نجد هذا الموظف.', null, 404); const name = text(d.name, 50), em = mail(d.email), active = d.active !== false; need(name.length >= 2, 'اكتب اسم الموظف.', 'name'); need(isMail(em), 'اكتب بريدًا صحيحًا.', 'email'); need(ROLES[d.role], 'اختر الدور.', 'role'); need(!all.some((s) => s.email === em && s.id !== d.id), 'هذا البريد مستخدم لموظف آخر.', 'email');
      if (old && old.role === 'manager' && old.active && (d.role !== 'manager' || !active)) need(all.some((s) => s.id !== old.id && s.role === 'manager' && s.active), 'يجب أن يبقى مدير واحد فعّال على الأقل.', 'role');
      const s = { ...(old || { id: uid('s'), created: x.now(), pass: null }), name, email: em, role: d.role, active }; let pw; if (!old && !x.open) { pw = password(); s.pass = await x.hash(pw); } await x.store.put('staff', s.id, s); await log(x, `${old ? 'عدّل حساب' : 'أضاف'} الموظف ${name} (${ROLES[d.role].name}${active ? '' : '، موقوف'})`); return { id: s.id, password: pw, drop: active ? null : { kind: 'staff', id: s.id } };
    },
    async 'ad.staffPass'(x, d) { allow(x, 'staff'); need(!x.open, 'كلمات المرور تعمل في النظام المنشور فقط.'); const s = await x.store.get('staff', text(d.id, 60)); need(s, 'لم نجد هذا الموظف.', null, 404); const pw = password(); await x.store.put('staff', s.id, { ...s, pass: await x.hash(pw) }); await log(x, `أعاد كلمة مرور الموظف ${s.name}`); return { password: pw, drop: s.id === x.staff.id ? null : { kind: 'staff', id: s.id } }; },
    async 'ad.password'(x, d) { need(!x.open, 'كلمات المرور تعمل في النظام المنشور فقط.'); need(await x.verify(d.old, x.staff.pass), 'كلمة المرور الحالية غير صحيحة.', 'old'); strong(d.password); await x.store.put('staff', x.staff.id, { ...x.staff, pass: await x.hash(d.password) }); return {}; },
    async 'ad.settings'(x, d) {
      allow(x, 'settings'); const s = await settings(x), rate = (v, k) => { if (v === '' || v == null) return null; const n = num(v); need(n > 0 && n < 100, 'اكتب سعر صرف صحيحًا.', k); return n; };
      const n = { ...s, perKg: d.perKg === '' || d.perKg == null ? null : cash(d.perKg, 'سعر الكيلو', 'perKg'), handling: cash(d.handling, 'التجهيز', 'handling'), home: cash(d.home, 'التوصيل', 'home'), point: cash(d.point, 'نقطة الاستلام', 'point'), rates: { ILS: 1, JOD: rate(d.JOD, 'JOD'), USD: rate(d.USD, 'USD') }, address: { line: text(d.line, 120), city: text(d.city, 60), country: text(d.country, 60), postal: text(d.postal, 20), phone: phone(d.aphone) }, whatsapp: phone(d.whatsapp), register: d.register !== false };
      const v = num(d.divisor); need(v >= 1000 && v <= 10000, 'المعامل الحجمي بين 1000 و10000. الشائع 5000 أو 6000.', 'divisor'); n.divisor = v; await x.store.put('settings', 'main', n); await log(x, 'عدّل إعدادات النظام'); return {};
    }
  };

  const run = async (base, op, data) => {
    const x = { now: Date.now, open: false, ...base }, d = data && typeof data === 'object' ? data : {};
    if (PUBLIC[op]) return PUBLIC[op](x, d);
    if (CUSTOMER[op]) { const c = x.actor?.kind === 'customer' && await x.store.get('customers', x.actor.id); need(c && c.active, 'سجّل الدخول من جديد.', null, 401); x.customer = c; return CUSTOMER[op](x, d); }
    if (STAFF[op]) { const s = x.actor?.kind === 'staff' && await x.store.get('staff', x.actor.id); need(s && s.active, 'سجّل الدخول من جديد.', null, 401); x.staff = s; return STAFF[op](x, d); }
    throw new Fail('عملية غير معروفة.', 404);
  };
  return { STAGES, WAYS, PAY, ROLES, READY, LAST, SHIPPED, Fail, run, volume, total, latin, num, READS: ['pub.status', 'pub.track', 'me.state', 'ad.state', 'ad.parcel'] };
});
