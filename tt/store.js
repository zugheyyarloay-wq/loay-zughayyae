/* طبقة الاتصال: الصفحات لا تعرف أين تُحفظ البيانات، بل تنادي SB.call فقط.
   server : الخادم وقاعدة SQLite، بكلمات مرور وصلاحيات يفرضها الخادم (النظام المنشور)
   cloud  : قاعدة بيانات الصفحة المستضافة على claude.ai (نسخة العرض)
   local  : هذا المتصفح فقط، عندما لا يتوفر أي مما سبق */
window.SB = (() => {
  const Core = window.SBCore, DAY = 864e5, HOUR = 36e5, COLLS = ['customers', 'parcels', 'notes', 'staff', 'settings', 'logs'];
  let canKeep = true; try { localStorage.setItem('sb.t', '1'); localStorage.removeItem('sb.t'); } catch { canKeep = false; }
  const mem = {};
  const get = (k) => { if (!canKeep) return mem[k] ?? null; return localStorage.getItem(k); };
  const set = (k, v) => { if (!canKeep) { v == null ? delete mem[k] : mem[k] = v; return; } try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { throw new Error('امتلأت مساحة الحفظ في المتصفح.'); } };
  const copy = (o) => JSON.parse(JSON.stringify(o));

  /* مخزن المتصفح */
  const browserStore = (key, seed) => {
    const read = () => { try { const d = JSON.parse(get(key)); if (d) return d; } catch { /* نبدأ من جديد */ } const d = seed ? seed() : {}; set(key, JSON.stringify(d)); return d; };
    return { all: async (c) => Object.values(read()[c] || {}), where: async (c, f, v) => Object.values(read()[c] || {}).filter((o) => o[f] === v), get: async (c, id) => read()[c]?.[id] || null, put: async (c, id, o) => { const d = read(); (d[c] ??= {})[id] = copy(o); set(key, JSON.stringify(d)); } };
  };
  /* مخزن claude.ai: نسخة حيّة من كل مجموعة، والكتابة تنتظر التأكيد */
  const cloudStore = (db, changed) => new Promise((ok, no) => {
    const live = {}, wait = new Set(COLLS), timer = setTimeout(() => no(new Error('تعذّر الوصول إلى قاعدة البيانات.')), 15000);
    const api = { all: async (c) => copy(Object.values(live[c])), where: async (c, f, v) => copy(Object.values(live[c]).filter((o) => o[f] === v)), get: async (c, id) => (live[c][id] ? copy(live[c][id]) : null), put: async (c, id, o) => { const b = copy(o); await db.doc(`${c}/${id}`).set(b); live[c][id] = b; } };
    for (const c of COLLS) { live[c] = {}; db.collection(c).onSnapshot((s) => { live[c] = Object.fromEntries(s.docs.map((d) => [d.id, d.data()])); if (!s.metadata.fromCache && wait.delete(c) && !wait.size) { clearTimeout(timer); ok(api); } if (!wait.size) changed(); }, (e) => { clearTimeout(timer); no(new Error(e.message)); }); }
  });

  /* ---------- حساب التجربة: بيانات منفصلة لا تختلط بالنظام ---------- */
  const demoSeed = () => {
    const now = Date.now(), ago = (d, h = 0) => now - d * DAY - h * HOUR, me = 'SB-DEMO-001', parcels = {}, cost = (kg, home) => ({ ship: Math.round(kg * 2800) / 100, handling: 10, customs: 0, delivery: home ? 20 : 0, discount: 0, note: '', kg, t: ago(1) });
    const P = (id, store, ref, items, value, weight, way, t) => { const times = [...t, ...Array(7 - t.length).fill(null)], at = t.length - 1; parcels[id] = { id, customer: me, store, ref, items, value, way, at, times, weight, dims: null, cost: weight ? cost(weight, way === 'home') : null, paid: at === 6 ? { t: t[6], method: 'cash', by: 'عرض' } : null, log: [], source: 'customer', created: t[0], updated: t[at], removed: false }; };
    P('SB-DEMO-7104', 'SHEIN', 'SHN-DEMO-44120', 'ملابس وإكسسوارات', 236, 2.4, 'home', [ago(9), ago(5), ago(3), ago(0, 3)]);
    P('SB-DEMO-4136', 'Temu', 'TMU-DEMO-90317', 'أدوات منزلية', 128, 3.1, 'point', [ago(21), ago(16), ago(15), ago(12), ago(3), ago(1, 4)]);
    P('SB-DEMO-2289', 'AliExpress', 'ALX-DEMO-15508', 'إلكترونيات', 119, .8, 'home', [ago(8), ago(1, 2)]);
    P('SB-DEMO-7391', 'Amazon', 'AMZ-DEMO-73004', 'كتب وقرطاسية', 94, null, 'home', [ago(2)]);
    P('SB-DEMO-1875', 'Amazon', 'AMZ-DEMO-61142', 'سماعات لاسلكية', 119, .6, 'home', [ago(52), ago(46), ago(45), ago(43), ago(35), ago(34), ago(33)]);
    P('SB-DEMO-1632', 'SHEIN', 'SHN-DEMO-30871', 'أحذية وحقيبة', 182, 1.9, 'point', [ago(74), ago(68), ago(67), ago(64), ago(56), ago(55), ago(53)]);
    const N = (id, p, text, t, read) => ({ id, customer: me, p, text, t, read });
    return { customers: { [me]: { id: me, name: 'ليان', phone: '', email: 'demo@example.com', city: 'الخليل', way: 'home', cur: 'ILS', notify: { move: true, ready: true, cost: true }, active: true, created: ago(80) } }, parcels, staff: { d: { id: 'd', name: 'عرض', email: 'x@example.com', role: 'manager', active: true, created: 0 } }, settings: { main: { perKg: 28, handling: 10, home: 20, point: 0, rates: { ILS: 1, JOD: .22, USD: .31 } } }, logs: {},
      notes: { n1: N('n1', 'SB-DEMO-7104', Core.STAGES[3].text, ago(0, 3), false), n2: N('n2', 'SB-DEMO-4136', Core.STAGES[5].text, ago(1, 4), false), n3: N('n3', 'SB-DEMO-2289', 'وصل طردك إلى المستودع ووزنه 0.8 كغم.', ago(1, 2), false), n4: N('n4', 'SB-DEMO-7391', Core.STAGES[0].text, ago(2), true), n5: N('n5', 'SB-DEMO-1875', Core.STAGES[6].text, ago(33), true) } };
  };
  const demo = { store: null, run: (op, d, kind = 'customer') => Core.run({ store: (demo.store ||= browserStore('sb.demo.v2', demoSeed)), open: true, actor: { kind, id: kind === 'staff' ? 'd' : 'SB-DEMO-001' } }, op, d),
    async next(id) { const p = (await demo.run('me.state')).parcels.find((x) => x.id === id), s = (op, d) => demo.run(op, d, 'staff'); if (p.at >= 1 && !p.weight) await s('ad.weigh', { id, weight: 1.2 }); if (p.at === 2 && !p.cost) await s('ad.cost', { id, ship: 33.6, handling: 10, delivery: p.way === 'home' ? 20 : 0 }); if (p.at === 5 && !p.paid) await s('ad.pay', { id, method: 'cash' }); await s('ad.status', { id, to: p.at + 1 }); },
    reset() { set('sb.demo.v2', null); } };
  const inDemo = () => get('sb.demo') === '1';

  /* ---------- الاتصال ---------- */
  const hear = new Set(); let mode, store, chain = Promise.resolve(), timer;
  const changed = () => { clearTimeout(timer); timer = setTimeout(() => hear.forEach((f) => f()), 120); };
  const limit = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms, null))]);
  const ready = (async () => {
    if (window.claude?.use) { const db = await limit(window.claude.use('db'), 12000); if (db) try { store = await cloudStore(db, changed); return (mode = 'cloud'); } catch { /* نتابع محليًا */ } } else if (/^http/.test(location.protocol)) {
      try { const r = await fetch('api/ping', { cache: 'no-store' }); if (r.ok && (await r.json()).server) return (mode = 'server'); } catch { /* لا يوجد خادم */ }
    }
    store = browserStore('sb.local.v1'); addEventListener('storage', (e) => e.key === 'sb.local.v1' && changed()); return (mode = 'local');
  })();
  const actor = (op) => { const kind = op.startsWith('ad.') ? 'staff' : 'customer', id = get(`sb.who.${kind}`); return id ? { kind, id } : null; };
  const call = async (op, data = {}) => {
    await ready;
    if (op.startsWith('me.') && inDemo()) return demo.run(op, data);
    if (mode === 'server') {
      let r; try { r = await fetch(`api/${op}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), credentials: 'same-origin' }); } catch { throw new Error('تعذّر الاتصال بالخادم. تأكد من الإنترنت وحاول من جديد.'); }
      const b = await r.json().catch(() => ({ error: 'رد غير مفهوم من الخادم.' })); if (!r.ok) throw Object.assign(new Error(b.error), { status: r.status, field: b.field }); return b;
    }
    const run = chain.then(() => Core.run({ store, open: true, actor: actor(op) }, op, data)); chain = run.catch(() => {}); const out = await run; if (!Core.READS.includes(op)) changed(); return out;
  };
  const enter = async (op, data) => { const who = await call(op, data), kind = op === 'auth.staff' || op === 'auth.setup' ? 'staff' : 'customer'; if (kind === 'customer') set('sb.demo', null); set(`sb.who.${kind}`, who.id || '1'); };
  const leave = async (kind) => { if (kind === 'customer' && inDemo()) { set('sb.demo', null); set('sb.who.customer', null); return; } set(`sb.who.${kind}`, null); if ((await ready) === 'server') await call(`out.${kind}`); };
  const watch = async (kind, f) => { hear.add(f); if ((await ready) !== 'server' || (kind === 'customer' && inDemo())) return; const e = new EventSource(`api/live?as=${kind}`); let first = true; e.onmessage = changed; e.onopen = () => { if (!first) changed(); first = false; }; };
  return {
    ready, call, enter, leave, watch, demo, canKeep, inDemo, get mode() { return mode; },
    people: async (c) => { await ready; return mode === 'server' ? [] : (await store.all(c)).filter((o) => o.active).sort((a, b) => a.created - b.created); },
    startDemo: () => { set('sb.demo', '1'); set('sb.who.customer', '1'); },
    signedIn: (kind = 'customer') => !!get(`sb.who.${kind}`), AFTER_LOGIN: 'dashboard.html',
    draft: { get: () => { try { return JSON.parse(get('sb.draft')) || {}; } catch { return {}; } }, set: (d) => { try { set('sb.draft', d ? JSON.stringify(d) : null); } catch { /* لا بأس */ } } }
  };
})();
