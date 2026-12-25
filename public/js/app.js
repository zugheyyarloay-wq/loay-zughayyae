if (!SB.signedIn()) location.replace('login.html');
else (async () => {
const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];
const calm = document.documentElement.classList.contains('calm') || !window.gsap;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let S;
const load = async () => { S = await SB.call('me.state'); if (!S.rates[S.user.cur]) S.user.cur = 'ILS'; };
try { await load(); } catch (e) {
  if (e.status === 401 || SB.mode !== 'server') { await SB.leave('customer').catch(() => {}); location.replace('login.html'); return; }
  $('#view').innerHTML = `<section class="card"><h3>تعذّر فتح حسابك</h3><p>${esc(e.message)}</p><button class="btn go" type="button" onclick="location.reload()"><span>حاول من جديد</span></button></section>`; return;
}
const DEMO = SB.inDemo();
/* كل تعديل يمرّ من هنا: يُحفظ في النظام أولًا، ثم نعرض ما حُفظ فعلًا */
const act = async (op, data, done) => { try { const out = await SB.call(op, data); await load(); done?.(out); return out; } catch (e) { if (e.status === 401) location.replace('login.html'); throw e; } };
const tryAct = (op, data, done) => act(op, data, done).catch((e) => toast(e.message));

/* ---------- أيقونات ومراحل ---------- */
const I = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4v-9z"/>', box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.500l8 4.500 8-4.500M12 12v9"/>',
  pin: '<path d="M12 21s7-6.200 7-11.500A7 7 0 005 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z"/>',
  coin: '<path d="M4 6h16v13H4zM4 10h16M8 15h4"/>', bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4l2-2zM10 21h4"/>',
  user: '<path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c1-4 4-6 8-6s7 2 8 6"/>', house: '<path d="M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 16h10"/>',
  plane: '<path transform="matrix(-1 0 0 1 24 0)" d="M17.800 19.200L16 11l3.500-3.500C21 6 21.500 4 21 3c-1-.500-3 0-4.500 1.500L13 8 4.800 6.200c-.500-.100-.900.100-1.100.500l-.300.500c-.200.500-.100 1 .300 1.300L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.500 5.300c.300.400.800.500 1.300.300l.500-.200c.400-.300.600-.700.500-1.200z"/>',
  truck: '<path d="M22 17V7H9v10M9 10H5l-3 4v3h2M8 17h7M19 17h3M6 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z"/>', door: '<path d="M4 11l8-7 8 7v9H4v-9zM9 15l2 2 4-4"/>',
  out: '<path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/>', globe: '<path d="M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  scale: '<path d="M12 4v15M6 20h12M5 7h14M5 7l-2.5 6h5L5 7zM19 7l-2.5 6h5L19 7z"/>', chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>',
  go: '<path d="M14 6l-6 6 6 6"/>', back: '<path d="M10 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', copy: '<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>', find: '<path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>', ok: '<path d="M5 12l5 5 9-10"/>'
};
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const MOVERS = ['box', 'box', 'box', 'plane', 'truck', 'truck', 'box'];
const STAGES = SBCore.STAGES.map((s, i) => [s.name, s.icon, s.text, MOVERS[i]]), END = SBCore.LAST;
const WAYS = SBCore.WAYS;
const NAV = [['home', 'الرئيسية', 'home'], ['shipments', 'الطلبات والشحنات', 'box'], ['address', 'عنواني ورمز الحساب', 'pin'], ['costs', 'التكاليف', 'coin'], ['notices', 'الإشعارات', 'bell'], ['profile', 'الملف والإعدادات', 'user']];

/* ---------- صياغة ---------- */
const money = (ils) => new Intl.NumberFormat('ar-PS-u-nu-latn', { style: 'currency', currency: S.user.cur, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(ils * S.rates[S.user.cur]).replace('US$', '$');
const day = (t) => new Intl.DateTimeFormat('ar-PS-u-nu-latn', { day: 'numeric', month: 'long' }).format(t);
const clock = (t) => new Intl.DateTimeFormat('ar-PS-u-nu-latn', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(t);
const since = (t) => { const m = Math.round((Date.now() - t) / 6e4), r = new Intl.RelativeTimeFormat('ar-u-nu-latn', { numeric: 'auto' }); return m < 1 ? 'الآن' : m < 60 ? r.format(-m, 'minute') : m < 1440 ? r.format(-Math.round(m / 60), 'hour') : m < 10080 ? r.format(-Math.round(m / 1440), 'day') : day(t); };
const cost = (p) => p.cost;
const parcel = (id) => S.parcels.find((p) => p.id === id);
const live = () => S.parcels.filter((p) => p.at < END), past = () => S.parcels.filter((p) => p.at === END);
const due = () => S.parcels.filter((p) => !p.paid && cost(p)).reduce((a, p) => a + cost(p).total, 0);
const unread = () => S.notes.filter((n) => !n.read).length;
const roll = (v) => `<span class="roll" role="img" aria-label="${v}">${[...String(v)].map((c) => (/\d/.test(c) ? `<span class="c" data-n="${c}">${[...'0123456789'].map((x) => `<b>${x}</b>`).join('')}</span>` : `<span>${c}</span>`)).join('')}</span>`;
const spin = (root) => requestAnimationFrame(() => requestAnimationFrame(() => $$('.roll .c', root).forEach((c, i) => { c.style.transitionDelay = `${i * 60}ms`; c.style.transform = `translateY(-${c.dataset.n * 10}%)`; })));
const segs = (at) => `<span class="segs" role="img" aria-label="المرحلة ${at + 1} من 7">${STAGES.map((_, i) => `<i class="${i < at ? 'p' : i === at ? 'n' : ''}"></i>`).join('')}</span>`;

const toast = (text, undo) => {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<span>${esc(text)}</span>`;
  if (undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'تراجع'; b.onclick = () => { undo(); t.remove(); }; t.append(b); }
  $('#toasts').append(t); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); if (!calm) gsap.from(t, { y: 40, opacity: 0, duration: .5, ease: 'back.out(1.6)' });
  setTimeout(() => t.remove(), undo ? 7000 : 3600);
};
const copy = async (text, btn) => {
  let ok = true; try { await navigator.clipboard.writeText(text); } catch { ok = false; }
  toast(ok ? 'تم النسخ' : 'تعذّر النسخ. حدّد النص وانسخه يدويًا.');
  if (ok && btn) { btn.classList.add('ok'); setTimeout(() => btn.classList.remove('ok'), 1400); }
};

/* ---------- لوحة المسار ---------- */
const boardHTML = () => `<div class="line"><svg class="path" aria-hidden="true"><path class="base"/><path class="done"/></svg><div class="mover" aria-hidden="true"><i></i></div><ol class="stops">${STAGES.map((s, i) => `<li><button type="button" data-i="${i}"><span class="dot">${ic(s[1])}</span>${s[0]}</button></li>`).join('')}</ol></div>`;
let watch = null;
const mountBoard = (el, p, note) => {
  const line = $('.line', el), stops = $('.stops', el), base = $('.base', el), done = $('.done', el), mover = $('.mover', el), pos = { d: 0 };
  let len = [], total = 0, at = p.at, moving = false;
  const place = () => { if (!total) return; const q = base.getPointAtLength(pos.d); mover.style.transform = `translate(${q.x}px,${q.y}px)`; done.style.strokeDasharray = `${pos.d} ${total + 20}`; };
  const paint = (i) => $$('li', stops).forEach((l, k) => { l.classList.toggle('past', k < i); l.classList.toggle('now', k === i); });
  const pick = (i) => { $$('li', stops).forEach((l, k) => l.classList.toggle('pick', k === i)); note.textContent = p.times[i] ? `${STAGES[i][2]} (${clock(p.times[i])})` : i < p.at ? STAGES[i][2] : `${STAGES[i][0]}: مرحلة قادمة لم يصلها الطرد بعد.`; if (!calm) gsap.fromTo(note, { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: .4 }); };
  const draw = () => {
    if (!line.offsetWidth) return;
    const pts = $$('.dot', stops).map((e) => { let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let n = e; n && n !== line; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return [x, y]; });
    const col = Math.abs(pts[1][0] - pts[0][0]) < 60; let d = `M${pts[0]}`; len = [0];
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; d += col ? `C${a[0]},${(a[1] + b[1]) / 2} ${b[0]},${(a[1] + b[1]) / 2} ${b}` : `C${(a[0] + b[0]) / 2},${a[1]} ${(a[0] + b[0]) / 2},${b[1]} ${b}`; base.setAttribute('d', d); len.push(base.getTotalLength()); }
    done.setAttribute('d', d); total = len[END]; if (!moving) pos.d = len[at]; place();
  };
  const run = (from, to) => {
    at = to; draw(); $('i', mover).innerHTML = ic(STAGES[to][3]); pick(to);
    if (calm) { pos.d = len[to]; place(); paint(to); return; }
    moving = true; pos.d = len[from]; paint(from);
    gsap.killTweensOf(pos); gsap.to(pos, { d: len[to], duration: .7 + Math.abs(len[to] - len[from]) / 750, ease: 'power2.inOut', onUpdate() { place(); let k = 0; while (k < END && pos.d >= len[k + 1] - 2) k++; paint(k); }, onComplete() { moving = false; paint(to); gsap.fromTo($$('.dot', stops)[to], { scale: .8 }, { scale: 1, duration: .7, ease: 'elastic.out(1,.45)', clearProps: 'transform' }); } });
  };
  stops.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); });
  watch?.disconnect(); watch = new ResizeObserver(draw); watch.observe(stops);
  draw(); return run;
};

/* ---------- أجزاء مشتركة ---------- */
const row = (p) => { const c = cost(p); return `<a class="row" href="#parcel-${esc(p.id)}"><span class="ri s${p.at}">${ic(STAGES[p.at][1])}</span><span class="r1"><b dir="ltr">${esc(p.id)}</b><small>${esc(p.store)}، ${esc(p.items)}</small></span><span class="r2"><b>${STAGES[p.at][0]}</b>${segs(p.at)}</span><span class="r3"><b>${c ? money(c.total) : p.at === END ? '' : 'لم تُحسب بعد'}</b><small>${since(p.updated)}</small></span>${ic('go')}</a>`; };
const noteRow = (n) => `<li class="${n.read ? '' : 'new'}"><a href="#${n.p ? `parcel-${esc(n.p)}` : 'notices'}" data-note="${esc(n.id)}"><span>${esc(n.text)}</span><small><b dir="ltr">${esc(n.p)}</b> ${since(n.t)}</small></a></li>`;
const empty = (t, b) => `<div class="empty">${ic('box')}<p>${t}</p>${b ? '<button class="btn go" type="button" data-add><span>أضف شحنة</span></button>' : ''}</div>`;
const costTable = (p) => { const c = cost(p), line = (t, v) => (v ? `<div><dt>${t}</dt><dd>${money(v)}</dd></div>` : ''); return c ? `<dl class="bill">${line(c.kg ? `الشحن (<span dir="ltr">${c.kg}</span> كغم)` : 'الشحن', c.ship)}${line('تسجيل وتجهيز', c.handling)}${line('جمارك ورسوم', c.customs)}<div><dt>${WAYS[p.way]}</dt><dd>${c.delivery ? money(c.delivery) : 'مجانًا'}</dd></div>${c.discount ? `<div><dt>خصم</dt><dd dir="ltr">-${money(c.discount)}</dd></div>` : ''}<div class="sum"><dt>المجموع</dt><dd>${money(c.total)}</dd></div></dl>${c.note ? `<p class="soft">${esc(c.note)}</p>` : ''}` : '<p class="soft">تظهر التكلفة هنا بعد وزن الطرد وحسابها.</p>'; };
const barcode = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `<div class="bars" aria-hidden="true">${Array.from({ length: 54 }, () => { h = (h * 1103515245 + 12345) >>> 0; return `<i style="flex:${1 + (h >> 16) % 4};opacity:${(h >> 20) % 5 ? 1 : 0}"></i>`; }).join('')}</div>`; };

/* ---------- الصفحات ---------- */
let tab = 'all', q = '', shop = 'SHEIN', bill = 'due';
const V = {
  home(el) {
    const L = live(), p = L.find((x) => x.at === 3) || [...L].sort((a, b) => b.at - a.at)[0], h = new Date().getHours();
    const f = [['في الطريق', L.filter((x) => x.at === 3 || x.at === 4).length, 'moving'], ['في المستودع', L.filter((x) => x.at === 1 || x.at === 2).length, 'store'], ['جاهزة للاستلام', L.filter((x) => x.at === 5).length, 'ready'], ['ننتظرها من المتجر', L.filter((x) => x.at === 0).length, 'wait']];
    el.innerHTML = `
    <section class="brief"><img class="nfly" src="fly/f05.webp" alt="" width="1280" height="720"><div class="ntext"><p>${h < 12 ? 'صباح الخير' : 'مساء الخير'}، ${esc(S.user.name)}</p>
      ${p ? `<h2>طردك من ${esc(p.store)} ${['ننتظر وصوله', 'في المستودع', 'قيد التجهيز', 'في الطريق إليك', 'وصل إلى فلسطين', 'جاهز للاستلام'][p.at]}</h2>${segs(p.at)}<p class="nsub"><b dir="ltr">${esc(p.id)}</b>، آخر تحديث ${since(p.updated)}</p><a class="btn go" href="#parcel-${esc(p.id)}"><span>تابع الشحنة</span></a>` : '<h2>لا توجد شحنات في الطريق</h2><p class="nsub">أضف أول شحنة لنبدأ متابعتها معك.</p><button class="btn go" type="button" data-add><span>أضف شحنة</span></button>'}</div></section>
    <section class="figs">${f.map((x) => `<button type="button" data-tab="${x[2]}">${roll(x[1])}<span>${x[0]}</span></button>`).join('')}<a href="#costs" class="fdue"><b>${money(due())}</b><span>مستحق عليك</span></a></section>
    <div class="cols"><section class="card"><header><h3>الشحنات الحالية</h3><a href="#shipments">كل الشحنات</a></header><div class="rows">${L.length ? L.slice(0, 4).map(row).join('') : empty('لا توجد شحنات حالية.', true)}</div></section>
    <div class="stack-c"><section class="card code"><h3>رمز حسابك</h3><div><b dir="ltr">${esc(S.user.code)}</b><button class="icb" type="button" data-copy="${esc(S.user.code)}" aria-label="انسخ رمز الحساب">${ic('copy')}</button></div><a href="#address">عنوان المستودع كاملًا</a></section>
    <section class="card"><header><h3>آخر التحديثات</h3><a href="#notices">كل الإشعارات</a></header><ul class="notes">${S.notes.slice(0, 3).map(noteRow).join('') || '<li><p class="soft">لا توجد إشعارات بعد.</p></li>'}</ul></section></div></div>`;
    spin(el);
    if (!calm) { gsap.from('.nfly', { x: 520, y: 60, scale: .75, duration: 2, ease: 'expo.out' }); gsap.to('.nfly', { yPercent: 4, rotation: 1.2, duration: 3, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 2 }); gsap.fromTo('.ntext>*', { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: .8, stagger: .08, ease: 'power3.out', delay: .1, clearProps: 'transform,opacity' }); }
  },
  shipments(el) {
    const T = { all: ['الكل', () => true], now: ['الحالية', (p) => p.at < END], past: ['السابقة', (p) => p.at === END], moving: ['في الطريق', (p) => p.at === 3 || p.at === 4], store: ['في المستودع', (p) => p.at === 1 || p.at === 2], ready: ['جاهزة للاستلام', (p) => p.at === 5], wait: ['ننتظرها من المتجر', (p) => p.at === 0] };
    el.innerHTML = `<div class="tools"><label class="search">${ic('find')}<span class="vh">ابحث في الشحنات</span><input id="q" value="${esc(q)}" placeholder="رقم التتبّع أو المتجر أو المحتوى" autocomplete="off"></label></div><div class="chips" role="group" aria-label="تصفية الشحنات">${Object.entries(T).map(([k, v]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${v[0]} <b>${S.parcels.filter(v[1]).length}</b></button>`).join('')}</div><section class="card"><div class="rows" id="list" aria-live="polite"></div></section>`;
    const fill = (anim) => { const k = q.trim().toLowerCase(), r = S.parcels.filter(T[tab][1]).filter((p) => !k || [p.id, p.ref, p.store, p.items].join(' ').toLowerCase().includes(k)).sort((a, b) => b.updated - a.updated); $('#list').innerHTML = r.map(row).join('') || empty(k ? 'لا توجد شحنة تطابق بحثك.' : 'لا توجد شحنات في هذا القسم.', !k); if (anim && !calm) gsap.from('#list>*', { y: 18, opacity: 0, duration: .45, stagger: .05, ease: 'power3.out', clearProps: 'all' }); };
    fill(); $('#q').addEventListener('input', (e) => { q = e.target.value; fill(); });
    $('.chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); tab = b.dataset.tab; $$('.chips button').forEach((x) => x.setAttribute('aria-pressed', x === b)); fill(true); });
  },
  parcel(el, id) {
    const p = parcel(id);
    if (!p) { el.innerHTML = `${empty('لم نجد هذه الشحنة في حسابك.')}<p><a class="back" href="#shipments">${ic('back')} كل الشحنات</a></p>`; return; }
    el.innerHTML = `<a class="back" href="#shipments">${ic('back')} كل الشحنات</a>
    <div class="board"><div class="head"><div aria-live="polite"><strong id="p-state">${STAGES[p.at][0]}</strong><span>${esc(p.store)}، ${esc(p.items)}</span></div><button class="num" type="button" data-copy="${esc(p.id)}" aria-label="انسخ رقم التتبّع"><b dir="ltr">${esc(p.id)}</b>${ic('copy')}</button></div>${boardHTML()}<div class="foot"><p id="p-note"></p>${DEMO && p.at < END ? '<button class="btn thin" id="p-next" type="button"><span>جرّب التحديث التالي</span></button>' : ''}</div></div>
    <div class="cols"><section class="card"><h3>سجل الشحنة</h3><ol class="log">${p.times.map((t, i) => (t ? `<li><b>${STAGES[i][0]}</b><span>${STAGES[i][2]}</span><time>${clock(t)}</time></li>` : '')).reverse().join('')}</ol></section>
    <div class="stack-c"><section class="card"><header><h3>التكلفة</h3><span class="tagp ${p.paid ? 'paid' : ''}">${p.paid ? 'مدفوعة' : cost(p) ? 'مستحقة' : 'لم تُحسب بعد'}</span></header>${costTable(p)}</section>
    <section class="card"><h3>تفاصيل الطرد</h3><dl class="info"><div><dt>رقم المتجر</dt><dd dir="ltr">${esc(p.ref) || '-'}</dd></div><div><dt>قيمة المشتريات</dt><dd>${money(p.value)}</dd></div><div><dt>الوزن</dt><dd>${p.weight == null ? 'لم يوزن بعد' : `<span dir="ltr">${p.weight}</span> كغم`}</dd></div>${p.dims ? `<div><dt>الأبعاد</dt><dd><span dir="ltr">${p.dims.l} × ${p.dims.w} × ${p.dims.h}</span> سم</dd></div>` : ''}${p.kg && p.kg !== p.weight ? `<div><dt>الوزن المحسوب حسب الحجم</dt><dd><span dir="ltr">${p.kg}</span> كغم</dd></div>` : ''}${p.paid ? `<div><dt>الدفع</dt><dd>${esc(p.paid.method)}، ${day(p.paid.t)}</dd></div>` : ''}<div><dt>تاريخ الإضافة</dt><dd>${day(p.times[0])}</dd></div></dl>
    ${p.at < 5 && !p.paid ? `<div class="f"><label for="p-way">طريقة الاستلام</label><select id="p-way">${Object.entries(WAYS).map(([k, v]) => `<option value="${k}" ${k === p.way ? 'selected' : ''}>${v}</option>`).join('')}</select></div>` : `<p class="soft">طريقة الاستلام: ${WAYS[p.way]}</p>`}${p.at === 0 && p.own ? '<button class="del" type="button" id="p-del">احذف الشحنة</button>' : ''}</section></div></div>`;
    const run = mountBoard($('.board', el), p, $('#p-note')); run(jump?.id === p.id ? jump.from : 0, p.at); jump = null;
    const again = (from, text) => { jump = { id: p.id, from }; const y = scrollY; show(true); scrollTo(0, y); toast(text); };
    $('#p-next')?.addEventListener('click', async (e) => { e.currentTarget.disabled = true; try { await SB.demo.next(p.id); await load(); again(p.at, `تحديث جديد: ${STAGES[p.at + 1][0]}`); } catch (x) { toast(x.message); } });
    $('#p-way')?.addEventListener('change', (e) => tryAct('me.way', { id: p.id, way: e.target.value }, () => again(p.at, 'غيّرنا طريقة الاستلام')));
    $('#p-del')?.addEventListener('click', () => tryAct('me.remove', { id: p.id }, () => { location.hash = 'shipments'; toast('حذفنا الشحنة', () => tryAct('me.restore', { id: p.id }, () => show())); }));
  },
  address(el) {
    const u = S.user, A = S.address, set = !!A.line, F = [['اسم المستلم', u.name, 'Full name'], ['عنوان الشارع', A.line || 'مستودع SmartBroker', 'Address line 1'], ['حقل العنوان الثاني', u.code, 'Address line 2'], ['المدينة', A.city, 'City'], ['الرمز البريدي', A.postal, 'Postal code'], ['الدولة', A.country || (set ? '' : 'فلسطين'), 'Country'], ['هاتف المستودع', A.phone, 'Phone']].filter((f) => f[1]);
    el.innerHTML = `${set ? '' : '<p class="warn"><b>لا تشحن على هذا العنوان بعد.</b> عنوان المستودع الفعلي يظهر هنا عند تفعيل الخدمة، ورمزك ثابت لا يتغيّر.</p>'}
    <div class="cols even"><div class="desk"><div class="label" id="label"><div class="cap"><span>ملصق الشحن</span><span dir="ltr">SmartBroker</span></div><dl><dt>المستلم</dt><dd id="to">${esc(u.name)}</dd><dt>العنوان</dt><dd>${esc(A.line || 'مستودع SmartBroker')}</dd><dt>الوجهة</dt><dd>${esc(u.city || 'فلسطين')}</dd></dl>${barcode(u.name + u.code)}<div class="tag"><div><span>رمز الحساب</span><b dir="ltr">${esc(u.code)}</b></div><button class="btn go" type="button" data-copy="${esc(u.code)}"><span>انسخ الرمز</span></button></div></div></div>
    <section class="card"><h3>كيف تكتبه في المتجر؟</h3><div class="chips" role="group" aria-label="المتجر">${['SHEIN', 'AliExpress', 'Temu', 'Amazon'].map((s) => `<button type="button" dir="ltr" data-shop="${s}" aria-pressed="${s === shop}">${s}</button>`).join('')}</div><ul class="fields">${F.map((f) => `<li><div><small>${f[0]} <span dir="ltr">${f[2]}</span></small><b>${esc(f[1])}</b></div><button class="icb" type="button" data-copy="${esc(f[1])}" aria-label="انسخ ${f[0]}">${ic('copy')}</button></li>`).join('')}</ul><p class="soft" id="tip"></p></section></div>`;
    const tip = () => { $('#tip').textContent = `في ${shop}: ضع رمز حسابك في حقل العنوان الثاني، فهو ما يدلّنا أن الطرد لك. قد يختلف اسم الحقل قليلًا بين المتاجر.`; }; tip();
    $('.chips', el).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; shop = b.dataset.shop; $$('.chips button', el).forEach((x) => x.setAttribute('aria-pressed', x === b)); tip(); if (!calm) gsap.from('.fields li', { x: 24, opacity: 0, stagger: .05, duration: .4, clearProps: 'all' }); });
    if (!calm) {
      gsap.from('.bars i', { scaleY: 0, duration: .7, stagger: .01, ease: 'power3.out', delay: .3 });
      if (matchMedia('(pointer:fine)').matches) { const l = $('#label'), rx = gsap.quickTo(l, 'rotationX', { duration: .6 }), ry = gsap.quickTo(l, 'rotationY', { duration: .6 }); $('.desk').addEventListener('pointermove', (e) => { const r = l.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - .5) * 14); rx(((e.clientY - r.top) / r.height - .5) * -10); }); $('.desk').addEventListener('pointerleave', () => { rx(0); ry(0); }); }
    }
  },
  costs(el) {
    const D = S.parcels.filter((p) => !p.paid && cost(p)), P = S.parcels.filter((p) => p.paid), W = S.parcels.filter((p) => !cost(p)), sum = (a) => a.reduce((n, p) => n + cost(p).total, 0), list = bill === 'due' ? D : P;
    el.innerHTML = `<section class="totals"><div class="big-due"><span>المستحق الآن</span><b>${money(sum(D))}</b></div><div><span>دفعته سابقًا</span><b>${money(sum(P))}</b></div><div><span>لم تُحسب بعد</span><b>${W.length}</b></div></section>
    <div class="chips" role="group" aria-label="نوع الفواتير"><button type="button" data-bill="due" aria-pressed="${bill === 'due'}">مستحقة <b>${D.length}</b></button><button type="button" data-bill="paid" aria-pressed="${bill === 'paid'}">مدفوعة <b>${P.length}</b></button></div>
    <section class="card bills">${list.map((p, i) => `<details ${i ? '' : 'open'}><summary><span><b dir="ltr">${esc(p.id)}</b><small>${esc(p.store)}، ${esc(p.items)}</small></span><b>${money(cost(p).total)}</b></summary>${costTable(p)}<a href="#parcel-${esc(p.id)}">افتح الشحنة</a></details>`).join('') || '<p class="soft">لا توجد فواتير هنا.</p>'}</section><p class="soft">تظهر دفعاتك هنا بعد أن يسجّلها موظفونا.</p>`;
    $('.chips', el).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { bill = b.dataset.bill; show(true); } });
  },
  notices(el) {
    el.innerHTML = `<div class="tools"><p class="soft">${unread() ? `لديك إشعارات غير مقروءة: ${unread()}` : 'قرأت كل الإشعارات.'}</p>${unread() ? '<button class="btn quiet" type="button" id="all"><span>اجعلها كلها مقروءة</span></button>' : ''}</div><section class="card"><ul class="notes">${S.notes.map(noteRow).join('') || '<li><p class="soft">لا توجد إشعارات بعد.</p></li>'}</ul></section>`;
    $('#all')?.addEventListener('click', () => { tryAct('me.read', { all: true }, () => show(true)); });
  },
  profile(el) {
    const u = S.user, sw = (k, t, d) => `<label class="sw"><input type="checkbox" id="s-${k}" ${u.notify[k] ? 'checked' : ''}><i aria-hidden="true"></i><span><b>${t}</b><small>${d}</small></span></label>`;
    el.innerHTML = `<form id="me" class="cols" novalidate><section class="card"><h3>بياناتك</h3><div class="two-f"><div class="f"><label for="m-name">الاسم</label><input id="m-name" value="${esc(u.name)}" maxlength="26" autocomplete="name"><em id="e-name"></em></div><div class="f"><label for="m-phone">رقم الهاتف</label><input id="m-phone" type="tel" dir="ltr" value="${esc(u.phone)}" maxlength="20" autocomplete="tel"><em id="e-phone"></em></div><div class="f"><label for="m-email">البريد الإلكتروني</label><input id="m-email" type="email" dir="ltr" value="${esc(u.email)}" maxlength="60" autocomplete="email"><em id="e-email"></em></div><div class="f"><label for="m-city">المدينة</label><input id="m-city" value="${esc(u.city)}" maxlength="30"></div><div class="f"><label for="m-way">طريقة الاستلام المفضّلة</label><select id="m-way">${Object.entries(WAYS).map(([k, v]) => `<option value="${k}" ${k === u.way ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="f"><label for="m-code">رمز الحساب</label><input id="m-code" dir="ltr" value="${esc(u.code)}" readonly></div></div><button class="btn go" type="submit"><span>احفظ التغييرات</span></button></section>
    <div class="stack-c"><section class="card"><h3>الإشعارات</h3>${sw('move', 'حركة الشحنات', 'عند انتقال الطرد إلى مرحلة جديدة')}${sw('ready', 'الاستلام والتسليم', 'عندما يصبح الطرد جاهزًا لك')}${sw('cost', 'التكاليف', 'عند وزن الطرد وحساب تكلفته')}</section>${DEMO ? '<section class="card"><h3>بيانات التجربة</h3><p class="soft">حساب للتجربة، يُحفظ في هذا المتصفح فقط.</p><button class="btn quiet" type="button" id="reset"><span>أعد بيانات التجربة</span></button></section>' : SB.mode === 'server' ? '<section class="card"><h3>كلمة المرور</h3><div class="f"><label for="m-old">الحالية</label><input id="m-old" type="password" dir="ltr" autocomplete="current-password"><em id="e-old"></em></div><div class="f"><label for="m-password">الجديدة (8 خانات أو أكثر)</label><input id="m-password" type="password" dir="ltr" autocomplete="new-password"><em id="e-password"></em></div><button class="btn quiet" type="button" id="pass"><span>غيّر كلمة المرور</span></button></section>' : ''}</div></form>`;
    ['move', 'ready', 'cost'].forEach((k) => $(`#s-${k}`).addEventListener('change', (e) => { const on = e.target.checked; tryAct('me.prefs', { [k]: on }, () => toast(on ? 'فعّلنا هذه الإشعارات' : 'أوقفنا هذه الإشعارات')); }));
    $('#me').addEventListener('submit', (e) => {
      e.preventDefault(); ['name', 'email', 'phone'].forEach((k) => err(k, '', `#m-${k}`));
      act('me.save', Object.fromEntries(['name', 'email', 'phone', 'city', 'way'].map((k) => [k, $(`#m-${k}`).value])), () => { chrome(); toast('حفظنا التغييرات'); }).catch(fault('m'));
    });
    $('#pass')?.addEventListener('click', () => { ['old', 'password'].forEach((k) => err(k, '', `#m-${k}`)); act('me.password', { old: $('#m-old').value, password: $('#m-password').value }, () => { $('#m-old').value = $('#m-password').value = ''; toast('غيّرنا كلمة المرور'); }).catch(fault('m')); });
    $('#reset')?.addEventListener('click', async () => { SB.demo.reset(); await load(); show(); toast('أعدنا بيانات التجربة'); });
  }
};
const err = (k, text, sel) => { $(`#e-${k}`).textContent = text; $(sel).setAttribute('aria-invalid', !!text); return text ? sel : ''; };
const fault = (pre) => (e) => { if (e.field && $(`#e-${e.field}`) && $(`#${pre}-${e.field}`)) { err(e.field, e.message, `#${pre}-${e.field}`); $(`#${pre}-${e.field}`).focus(); if (!calm) gsap.fromTo(`#${pre}-${e.field}`, { x: -8 }, { x: 0, duration: .5, ease: 'elastic.out(1.4,.3)', clearProps: 'transform' }); } else toast(e.message); };

/* ---------- الإطار والتنقّل ---------- */
let jump = null;
$('#nav').innerHTML = `<i class="ind"></i>${NAV.map((n) => `<a href="#${n[0]}" data-n="${n[0]}">${ic(n[2])}<span>${n[1]}</span><em></em></a>`).join('')}`;
$('#tabs').innerHTML = [NAV[0], ['shipments', 'الشحنات', 'box'], ['address', 'عنواني', 'pin'], ['notices', 'الإشعارات', 'bell']].map((n) => `<a href="#${n[0]}" data-n="${n[0]}">${ic(n[2])}<span>${n[1]}</span><em></em></a>`).join('') + `<button type="button" id="more">${ic('more')}<span>المزيد</span></button>`;
$('#tosite').innerHTML = `${ic('globe')}<span>الموقع الرئيسي</span>`; $('#out').innerHTML = `${ic('out')}<span>تسجيل الخروج</span>`; $('#shut').innerHTML = ic('x');
const chrome = () => { const n = unread(); $('#bell').innerHTML = `${ic('bell')}${n ? `<em>${n}</em>` : ''}`; $('#bell').setAttribute('aria-label', n ? `الإشعارات، غير المقروءة: ${n}` : 'الإشعارات'); $$('[data-n=notices] em').forEach((e) => { e.textContent = n || ''; }); $('#cur').value = S.user.cur; };
const drawer = (v) => { document.body.classList.toggle('drawer', v); $('#burger').setAttribute('aria-expanded', v); };
const show = (quiet) => {
  let h = decodeURIComponent(location.hash.slice(1)) || 'home', id = ''; if (h === 'view') return; if (h.startsWith('parcel-')) { id = h.slice(7); h = 'parcel'; } if (!V[h]) h = 'home';
  const view = $('#view'), key = h === 'parcel' ? 'shipments' : h; if (!calm) gsap.killTweensOf('.nfly');
  watch?.disconnect(); V[h](view, id); chrome(); drawer(false);
  const name = { home: 'الرئيسية', shipments: 'الشحنات', parcel: 'الشحنة', address: 'عنواني', costs: 'التكاليف', notices: 'الإشعارات', profile: 'حسابي' }[h]; $('#title').textContent = name; document.title = `${name}، SmartBroker`;
  $$('[data-n]').forEach((a) => (a.dataset.n === key ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const on = $(`#nav [data-n=${key}]`); $('.ind').style.transform = `translateY(${on.offsetTop}px)`;
  if (!quiet) { scrollTo(0, 0); if (!calm) { gsap.fromTo('#title', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: 'power3.out' }); gsap.from('#view>*', { y: 34, opacity: 0, duration: .7, stagger: .07, ease: 'power3.out', clearProps: 'transform,opacity' }); gsap.from('.rows .row, .notes li, .log li', { x: 22, opacity: 0, duration: .5, stagger: .05, delay: .2, ease: 'power3.out', clearProps: 'all' }); } }
};
addEventListener('hashchange', () => { show(); $('#title').focus({ preventScroll: true }); });
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-copy]'); if (c) return copy(c.dataset.copy, c);
  if (e.target.closest('[data-add]')) return openSheet();
  const n = e.target.closest('[data-note]'); if (n) { const m = S.notes.find((x) => String(x.id) === n.dataset.note); if (m && !m.read) { m.read = true; chrome(); SB.call('me.read', { id: m.id }).catch(() => {}); if (!m.p) show(true); } }
  const t = e.target.closest('.figs [data-tab]'); if (t) { tab = t.dataset.tab; q = ''; location.hash = 'shipments'; }
});
$('#cur').addEventListener('change', (e) => { S.user.cur = e.target.value; tryAct('me.prefs', { cur: e.target.value }); const y = scrollY; const p = location.hash.startsWith('#parcel-') && parcel(location.hash.slice(8)); if (p) jump = { id: p.id, from: p.at }; show(true); scrollTo(0, y); });
$('#burger').addEventListener('click', () => drawer(!document.body.classList.contains('drawer'))); $('#more').addEventListener('click', () => drawer(true)); $('#veil').addEventListener('click', () => drawer(false));
addEventListener('keydown', (e) => e.key === 'Escape' && drawer(false));
$('#out').addEventListener('click', async () => { await SB.leave('customer').catch(() => {}); location.href = 'login.html'; });

/* ---------- إضافة شحنة ---------- */
const sheet = $('#sheet'), IDS = ['store', 'ref', 'items', 'value', 'way'];
const openSheet = () => { const d = SB.draft.get(); drawer(false); IDS.forEach((k) => { $(`#n-${k}`).value = d[k] ?? (k === 'way' ? S.user.way : k === 'store' ? 'SHEIN' : ''); }); ['ref', 'items', 'value'].forEach((k) => err(k, '', `#n-${k}`)); $('#n-cur').textContent = { ILS: '(شيكل)', JOD: '(دينار)', USD: '(دولار)' }[S.user.cur]; sheet.showModal(); if (!calm) gsap.fromTo(sheet, { y: 60, opacity: 0, scale: .96 }, { y: 0, opacity: 1, scale: 1, duration: .5, ease: 'power3.out', clearProps: 'transform' }); };
$('#add').addEventListener('click', openSheet); $('#shut').addEventListener('click', () => sheet.close()); $('#cancel').addEventListener('click', () => { SB.draft.set(null); sheet.close(); });
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
$('#new').addEventListener('input', () => SB.draft.set(Object.fromEntries(IDS.map((k) => [k, $(`#n-${k}`).value]))));
$('#new').addEventListener('submit', (e) => {
  e.preventDefault(); const btn = $('[type=submit]', e.target), d = Object.fromEntries(IDS.map((k) => [k, $(`#n-${k}`).value.trim()])); ['ref', 'items', 'value'].forEach((k) => err(k, '', `#n-${k}`));
  const v = SBCore.num(d.value); if (v > 0) d.value = Math.round(v / S.rates[S.user.cur] * 100) / 100;
  btn.disabled = true; act('me.add', d, (o) => { SB.draft.set(null); sheet.close(); location.hash = `parcel-${o.id}`; toast('أضفنا الشحنة إلى حسابك'); }).catch(fault('n')).finally(() => { btn.disabled = false; });
});

/* ---------- التحديث المباشر من لوحة الإدارة ---------- */
let busy = false;
SB.watch('customer', async () => {
  if (busy) return; busy = true; const old = S;
  try {
    await load(); if (JSON.stringify(old) === JSON.stringify(S)) return;
    const fresh = S.notes.find((n) => !n.read && !old.notes.some((o) => o.id === n.id)); if (fresh) toast(fresh.text); chrome();
    if (sheet.open || (document.activeElement?.closest('#view') && /INPUT|SELECT/.test(document.activeElement.tagName))) return;
    const id = location.hash.startsWith('#parcel-') && decodeURIComponent(location.hash.slice(8)), was = old.parcels.find((x) => x.id === id); if (was) jump = { id, from: was.at };
    const y = scrollY; show(true); scrollTo(0, y);
  } catch (e) { if (e.status === 401 || e.status === 403) location.replace('login.html'); } finally { busy = false; }
});
document.querySelectorAll('#cur option').forEach((o) => { if (!S.rates[o.value]) o.remove(); });
$('.foot-note').textContent = DEMO ? 'حساب تجريبي: الشحنات والأسعار وأسعار الصرف للعرض فقط.' : S.user.cur !== 'ILS' ? 'المبالغ محسوبة بالشيكل، والعملات الأخرى تقديرية.' : '';
if (S.whatsapp) { const a = document.createElement('a'); a.href = `https://wa.me/${S.whatsapp.replace(/\D/g, '')}`; a.target = '_blank'; a.rel = 'noopener'; a.innerHTML = `${ic('chat')}<span>تواصل عبر واتساب</span>`; $('.sfoot').prepend(a); }

show(); document.fonts?.ready.then(() => dispatchEvent(new Event('resize')));
})();
