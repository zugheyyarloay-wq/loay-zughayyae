{
/* ---------- القيم التي تغيّرها بنفسك ---------- */
const NUMBERS = [            // أرقام للعرض: ضع أرقامك الحقيقية هنا
  { value: 12500, label: 'شحنة تم توصيلها' },
  { value: 3200, label: 'زبون يستخدم المنصة' },
  { value: 4, label: 'دول نشحن منها' }
];
const PARCELS = {            // شحنات للعرض: تُستبدل ببيانات النظام
  'SB-DEMO-7104': { at: 3, what: 'SHEIN، ملابس وإكسسوارات' },
  'SB-DEMO-2289': { at: 1, what: 'AliExpress، إلكترونيات' },
  'SB-DEMO-4136': { at: 5, what: 'Temu، أدوات منزلية' }
};
const FRAMES = 32;

/* ---------- أدوات ---------- */
const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];
const root = document.documentElement;
const calm = root.classList.contains('calm') || !window.gsap || !window.ScrollTrigger;
if (calm) root.className = 'calm';
const small = () => innerWidth <= 760;
const icon = {
  bag: '<path d="M6 8h12l1 12H5L6 8zM9 10V7a3 3 0 016 0v3"/>',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  house: '<path d="M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 16h10"/>',
  scale: '<path d="M12 4v15M6 20h12M5 7h14M5 7l-2.5 6h5L5 7zM19 7l-2.5 6h5L19 7z"/>',
  plane: '<path transform="matrix(-1 0 0 1 24 0)" d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z"/>',
  truck: '<path d="M22 17V7H9v10M9 10H5l-3 4v3h2M8 17h7M19 17h3M6 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z"/>',
  door: '<path d="M4 11l8-7 8 7v9H4v-9zM9 15l2 2 4-4"/>'
};
const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icon[n]}</svg>`;

/* ---------- لوحة التتبّع ---------- */
const MOVERS = ['box', 'box', 'box', 'plane', 'truck', 'truck', 'box'];
const STAGES = SBCore.STAGES.map((x, i) => [x.name, x.icon, x.text, MOVERS[i]]), END = SBCore.LAST;
const board = $('#board'), stops = $('#stops'), base = $('.path .base'), done = $('.path .done'), mover = $('.mover');
stops.innerHTML = STAGES.map((s, i) => `<li><button type="button" data-i="${i}"><span class="dot">${svg(s[1])}</span>${s[0]}</button></li>`).join('');
$('#tries').innerHTML = Object.keys(PARCELS).map((k) => `<button type="button" dir="ltr">${k}</button>`).join('');
let cur = 'SB-DEMO-7104', at = 3, touched = false, lost = false, len = [], total = 0;
const pos = { d: 0 };
const place = () => {
  if (!total) return;
  const p = base.getPointAtLength(pos.d);
  mover.style.transform = `translate(${p.x}px,${p.y}px)`;
  done.style.strokeDasharray = `${pos.d} ${total + 20}`;
};
const drawPath = () => {
  const line = $('.line');
  const pts = $$('.dot', stops).map((e) => { let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let n = e; n && n !== line; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return [x, y]; });
  let d = `M${pts[0]}`; len = [0];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    d += small() ? `C${a[0]},${(a[1] + b[1]) / 2} ${b[0]},${(a[1] + b[1]) / 2} ${b}` : `C${(a[0] + b[0]) / 2},${a[1]} ${(a[0] + b[0]) / 2},${b[1]} ${b}`;
    base.setAttribute('d', d); len.push(base.getTotalLength());
  }
  done.setAttribute('d', d); total = len[END]; pos.d = lost ? 0 : len[at]; place();
};
const pick = (i) => {
  $$('li', stops).forEach((l, k) => { l.classList.toggle('pick', k === i); });
  const n = $('#note'), text = i > at ? `${STAGES[i][0]}: مرحلة قادمة لم يصلها الطرد بعد.` : STAGES[i][2];
  n.textContent = text;
  if (!calm) gsap.fromTo(n, { opacity: 0, x: 18 }, { opacity: 1, x: 0, duration: .45, ease: 'power3.out' });
};
const paint = (i) => $$('li', stops).forEach((l, k) => { l.classList.toggle('past', k < i); l.classList.toggle('now', k === i); });
const goTo = (i, from) => {
  at = i;
  $('#state').textContent = STAGES[i][0];
  $('.mover i').innerHTML = svg(STAGES[i][3]);
  $('#next').firstElementChild.textContent = i === END ? 'أعد الرحلة من البداية' : 'جرّب التحديث التالي';
  if (from !== undefined) pos.d = len[from] || 0;
  if (calm) { pos.d = len[i]; place(); paint(i); pick(i); return; }
  gsap.killTweensOf(pos);
  gsap.to(pos, {
    d: len[i], duration: Math.min(2.2, .7 + Math.abs(len[i] - pos.d) / 700), ease: 'power2.inOut',
    onUpdate() { place(); let k = 0; while (k < END && pos.d >= len[k + 1] - 2) k++; paint(k); },
    onComplete() { paint(i); gsap.fromTo($$('.dot', stops)[i], { scale: .8 }, { scale: 1, duration: .7, ease: 'elastic.out(1,.45)', clearProps: 'transform' }); }
  });
  gsap.fromTo('#state', { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .5, ease: 'power3.out' });
  pick(i);
};
let asked = 0;
const look = async (raw) => {
  const id = SBCore.latin(raw).trim().toUpperCase(), turn = ++asked; let hit = PARCELS[id], real = null;
  if (!hit && id) { $('#state').textContent = 'نبحث عن شحنتك…'; $('#num').textContent = id; try { real = await SB.call('pub.track', { id }); } catch { real = null; } if (turn !== asked) return; if (real) hit = { at: real.at, what: `متجر ${real.store}` }; }
  $('#next').hidden = !!real; $('#track .sample').hidden = !!real;
  $$('#tries button').forEach((b) => b.classList.toggle('on', b.textContent === id));
  lost = !hit;
  if (!hit) {
    if (!calm) gsap.killTweensOf(pos);
    pos.d = 0; place(); paint(-1); $('#note').textContent = '';
    $('#state').textContent = 'لم نجد هذا الرقم'; $('#what').textContent = 'تأكد من كتابته كما وصلك، أو اختر رقمًا للتجربة.'; $('#num').textContent = id;
    if (!calm) gsap.fromTo('.field', { x: -9 }, { x: 0, duration: .6, ease: 'elastic.out(1.4,.25)' });
    return;
  }
  cur = id; $('#code').value = id; $('#num').textContent = id; $('#what').textContent = hit.what;
  board.classList.remove('scan'); void board.offsetWidth; board.classList.add('scan');
  goTo(hit.at, 0);
};
$('#find').addEventListener('submit', (e) => { e.preventDefault(); touched = true; look($('#code').value); });
$('#tries').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') { touched = true; look(e.target.textContent); } });
stops.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); });
$('#next').addEventListener('click', () => { touched = true; if (lost) look(cur); else goTo(at === END ? 0 : at + 1); });
drawPath(); paint(at); pick(at); $('.mover i').innerHTML = svg('plane'); $$('#tries button')[0].classList.add('on');
new ResizeObserver(drawPath).observe(stops);
document.fonts?.ready.then(drawPath);

/* ---------- العدّادات ---------- */
$('#nums').innerHTML = NUMBERS.map((n) => {
  const t = n.value.toLocaleString('en-US');
  return `<div class="n"><dt>${n.label}</dt><dd><span class="roll" role="img" aria-label="${t}">${[...t].map((c) => (/\d/.test(c) ? `<span class="c" data-n="${c}">${[...'0123456789'].map((x) => `<b>${x}</b>`).join('')}</span>` : `<span>${c}</span>`)).join('')}</span></dd></div>`;
}).join('');
const roll = () => $$('.roll .c').forEach((c, i) => { c.style.transitionDelay = `${i * 70}ms`; c.style.transform = `translateY(-${c.dataset.n * 10}%)`; });

/* ---------- الملصق ---------- */
const bars = (s) => { let h = 7; for (const c of s + 'SB-DEMO-001') h = (h * 31 + c.charCodeAt(0)) >>> 0; $('#bars').innerHTML = Array.from({ length: 54 }, () => { h = (h * 1103515245 + 12345) >>> 0; return `<i style="flex:${1 + (h >> 16) % 4};opacity:${(h >> 20) % 5 ? 1 : 0}"></i>`; }).join(''); };
bars('ليان');
$('#who').addEventListener('input', (e) => {
  const v = e.target.value.trim() || 'ليان'; $('#to').textContent = v; bars(v);
  if (!calm) gsap.fromTo('#bars i', { scaleY: .3 }, { scaleY: 1, duration: .4, stagger: .004, ease: 'power3.out', overwrite: true });
});
$('#copy').addEventListener('click', async (e) => {
  const t = e.currentTarget.firstElementChild; let ok = true;
  try { await navigator.clipboard.writeText('SB-DEMO-001'); } catch { ok = false; }
  t.textContent = ok ? 'تم النسخ' : 'انسخه يدويًا'; setTimeout(() => { t.textContent = 'انسخ الرمز'; }, 1800);
});

/* ---------- الأسئلة والقائمة ---------- */
$$('.q button').forEach((b) => b.addEventListener('click', () => { const q = b.closest('.q'), on = !q.classList.contains('open'); $$('.q').forEach((x) => { x.classList.toggle('open', x === q && on); x.firstElementChild.setAttribute('aria-expanded', x === q && on); }); }));
const burger = $('.burger'), menu = $('#menu');
const openMenu = (v) => { menu.classList.toggle('show', v); burger.setAttribute('aria-expanded', v); };
burger.addEventListener('click', () => openMenu(!menu.classList.contains('show')));
addEventListener('keydown', (e) => e.key === 'Escape' && openMenu(false));

/* ---------- علامات الرحلة ---------- */
const STEPS = [['الشراء', 'bag'], ['الاستلام', 'house'], ['الوزن', 'scale'], ['الشحن', 'plane'], ['التوصيل', 'truck']];
$('#marks').innerHTML = STEPS.map((s) => `<button type="button">${s[0]}</button>`).join('');

/* ---------- الطائرة ---------- */
const cv = $('#plane'), ctx = cv.getContext('2d'), frames = [];
let shown = -1;
const paintPlane = (f) => {
  let i = Math.max(0, Math.min(FRAMES - 1, Math.round(f)));
  while (i > 0 && !frames[i]?.ready) i--;
  if (i === shown || !frames[i]?.ready) return;
  shown = i; ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(frames[i], 0, 0, cv.width, cv.height);
};
const load = (i) => new Promise((r) => { const m = new Image(); m.onload = () => { m.ready = true; r(); }; m.onerror = r; m.src = `fly/f${String(i).padStart(2, '0')}.webp`; frames[i] = m; });
const first = load(0).then(() => paintPlane(0));

const top = $('.top');
if (calm) {
  roll();
  addEventListener('scroll', () => top.classList.toggle('solid', scrollY > innerHeight - 90), { passive: true });
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', () => openMenu(false)));
} else {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* تمرير سلس */
  const lenis = window.Lenis ? new Lenis({ autoRaf: true, lerp: .11 }) : null;
  lenis?.on('scroll', ScrollTrigger.update);
  const glide = (t) => (lenis ? lenis.scrollTo(t, { duration: 1.5, easing: (x) => 1 - Math.pow(1 - x, 4) }) : scrollTo({ top: typeof t === 'number' ? t : t.getBoundingClientRect().top + scrollY - 70, behavior: 'smooth' }));
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const t = $(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); openMenu(false); glide(t.id === 'top' ? 0 : t);
    if (t.id !== 'top') { t.tabIndex = -1; t.focus({ preventScroll: true }); t.style.outline = 'none'; }
  }));

  /* لقطات الطائرة وفيديو السحاب بعد أول ظهور */
  const video = $('.deck');
  const rest = async () => {
    if (!navigator.connection?.saveData) { video.src = video.dataset.src; video.play().catch(() => {}); }
    for (let i = 1; i < FRAMES; i += 4) await Promise.all([0, 1, 2, 3].filter((k) => i + k < FRAMES).map((k) => load(i + k)));
  };
  document.readyState === 'complete' ? rest() : addEventListener('load', rest);

  /* دخول الواجهة */
  const intro = gsap.timeline({ defaults: { ease: 'power4.out' } });
  intro.from('.ln>span', { yPercent: 115, duration: 1.2, stagger: .13 }, .15)
    .from('.copy p, .acts', { y: 28, opacity: 0, duration: 1, stagger: .1 }, .55)
    .from('.top', { yPercent: -120, duration: 1, clearProps: 'transform' }, .4)
    .from('.puff', { yPercent: 40, opacity: 0, duration: 2, stagger: .15 }, 0);
  first.then(() => intro.from('.bob', { xPercent: 105, yPercent: 16, scale: .72, duration: 2.6, ease: 'expo.out' }, 0));

  /* حركة الواجهة: مؤشر، تأرجح، تمرير */
  const s = { f: 0 }, look2 = { x: 0, y: 0 }, ease2 = { x: 0, y: 0 };
  let live = true, clock = 0;
  if (matchMedia('(pointer:fine)').matches) $('.sky').addEventListener('pointermove', (e) => { look2.x = e.clientX / innerWidth - .5; look2.y = e.clientY / innerHeight - .5; });
  const rock = gsap.utils.pipe((t) => Math.sin(t * .9) * .6 + Math.sin(t * .53) * .4);
  const setCv = { y: gsap.quickSetter(cv, 'y', 'px'), r: gsap.quickSetter(cv, 'rotation', 'deg') };
  const p1 = $('.p1'), p2 = $('.p2');
  gsap.ticker.add((t, dt) => {
    if (!live) return;
    clock += dt / 1000;
    ease2.x += (look2.x - ease2.x) * .06; ease2.y += (look2.y - ease2.y) * .06;
    setCv.y(rock(clock) * 11 + ease2.y * 22); setCv.r(rock(clock + 1.4) * .8 + ease2.x * -1.6);
    p1.style.translate = `${ease2.x * -46 + Math.sin(clock * .16) * 34}px ${ease2.y * -18}px`;
    p2.style.translate = `${ease2.x * -72 + Math.sin(clock * .13 + 2) * 42}px ${ease2.y * -26}px`;
    paintPlane(s.f + (.5 - ease2.x) * 2.4 + rock(clock * .7) * .7);
  });
  ScrollTrigger.create({ trigger: '.hero', start: 'top bottom', end: 'bottom top', onToggle: (x) => { live = x.isActive; if (video.src) live ? video.play().catch(() => {}) : video.pause(); } });
  gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: .6 }, defaults: { ease: 'none' } })
    .to('.copy', { yPercent: -46, opacity: 0, duration: .34, ease: 'power1.in' }, 0)
    .to(s, { f: FRAMES - 1, duration: .86 }, 0)
    .to('.craft', { xPercent: 6, yPercent: -46, scale: 1.1, duration: .44, ease: 'sine.inOut' }, 0)
    .to('.craft', { x: () => -innerWidth * .9, yPercent: -104, scale: .6, duration: .46, ease: 'power1.in' }, .44)
    .to('.deck', { scale: 1.22, transformOrigin: '50% 70%', duration: 1 }, 0)
    .to('.p1', { x: () => innerWidth * .34, yPercent: -52, scale: 2.5, duration: .72, ease: 'power1.in' }, .28)
    .to('.p2', { x: () => -innerWidth * .3, yPercent: -46, scale: 2.7, duration: .7, ease: 'power1.in' }, .3)
    .to('.haze', { opacity: 1, duration: .26 }, .72);

  /* الشريط العلوي ومؤشر التقدّم */
  gsap.to('.progress i', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (x) => { const y = x.scroll(); top.classList.toggle('solid', y > innerHeight * 1.12); top.classList.toggle('away', x.direction > 0 && y > innerHeight * .3 && !menu.classList.contains('show')); } });
  $$('#menu a[href^="#"]').forEach((a) => ScrollTrigger.create({ trigger: a.getAttribute('href'), start: 'top 45%', end: 'bottom 45%', toggleClass: { targets: a, className: 'on' } }));

  /* التتبّع والأرقام */
  gsap.from('.ask>*', { y: 50, opacity: 0, duration: .9, stagger: .12, ease: 'power3.out', scrollTrigger: { trigger: '.ask', start: 'top 84%' } });
  gsap.from(board, { y: 90, scale: .95, opacity: 0, duration: 1.1, ease: 'power3.out', clearProps: 'transform', scrollTrigger: { trigger: board, start: 'top 88%' } });
  ScrollTrigger.create({ trigger: '.line', start: 'top 72%', once: true, onEnter: () => { drawPath(); if (!touched) look(cur); } });
  ScrollTrigger.create({ trigger: '#nums', start: 'top 82%', once: true, onEnter: roll });
  gsap.from('.nums dl', { '--w': 0, y: 40, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: '#nums', start: 'top 88%' } });

  /* رحلة الطرد */
  const J = $('.journey'), sc = $$('.scenes li'), marks = $$('#marks button'), cart = $('.cart');
  let step = -1;
  const setStep = (i) => {
    if (i === step) return; step = i;
    sc.forEach((l, k) => l.classList.toggle('on', k === i)); marks.forEach((m, k) => { m.classList.toggle('on', k === i); k === i ? m.setAttribute('aria-current', 'step') : m.removeAttribute('aria-current'); });
    cart.innerHTML = svg(['bag', 'box', 'scale', 'plane', 'truck'][i]);
    gsap.fromTo(cart, { scale: .7, rotation: -14 }, { scale: 1, rotation: 0, duration: .7, ease: 'elastic.out(1,.5)' });
  };
  setStep(0);
  gsap.fromTo(J, { clipPath: 'inset(0px 3vw round 36px)' }, { clipPath: 'inset(0px 0vw round 0px)', ease: 'none', scrollTrigger: { trigger: J, start: 'top 90%', end: 'top top', scrub: true } });
  const jt = gsap.timeline({ scrollTrigger: { trigger: J, start: 'top top', end: 'bottom bottom', scrub: .5, onUpdate: (x) => setStep(Math.min(4, Math.floor(x.progress * 5 + .02))) }, defaults: { ease: 'none' } });
  sc.forEach((l, i) => {
    const im = $('img', l);
    if (i) jt.to(l, { clipPath: 'inset(0 0% 0 0)', duration: .5, ease: 'power2.inOut' }, i - .25).to($('img', sc[i - 1]), { xPercent: 9, duration: .5, ease: 'power2.inOut' }, i - .25);
    jt.fromTo(im, { scale: 1.13 }, { scale: 1, duration: i ? 1.25 : 1.2 }, i ? i - .25 : 0);
  });
  jt.to('.rod i', { scaleX: 1, duration: 4 }, .5).to(cart, { right: '100%', duration: 4 }, .5).to({}, { duration: .01 }, 4.99);
  marks.forEach((m, i) => m.addEventListener('click', () => { const t = jt.scrollTrigger; glide(t.start + (t.end - t.start) * ((i + .5) / 5)); }));

  /* ظهور العناوين */
  $$('[data-up]').forEach((e) => gsap.fromTo(e, { y: 54, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: e, start: 'top 88%' } }));

  /* الملصق ثلاثي الأبعاد */
  const lab = $('#label');
  gsap.from('.desk', { y: 130, rotation: -7, opacity: 0, duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: '.desk', start: 'top 86%' } });
  gsap.from('#bars i', { scaleY: 0, duration: .7, stagger: .012, ease: 'power3.out', scrollTrigger: { trigger: '#bars', start: 'top 92%' } });
  if (matchMedia('(pointer:fine)').matches) {
    const rx = gsap.quickTo(lab, 'rotationX', { duration: .6, ease: 'power3' }), ry = gsap.quickTo(lab, 'rotationY', { duration: .6, ease: 'power3' });
    $('.desk').addEventListener('pointermove', (e) => { const r = lab.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - .5) * 16); rx(((e.clientY - r.top) / r.height - .5) * -12); });
    $('.desk').addEventListener('pointerleave', () => { rx(0); ry(0); });
    /* أزرار تنجذب إلى المؤشر */
    $$('.acts .btn, .big').forEach((b) => {
      const x = gsap.quickTo(b, 'x', { duration: .5, ease: 'power3' }), y = gsap.quickTo(b, 'y', { duration: .5, ease: 'power3' });
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .22); y((e.clientY - r.top - r.height / 2) * .3); });
      b.addEventListener('pointerleave', () => { x(0); y(0); });
    });
  }

  /* الاستلام والأسئلة والختام */
  gsap.from('.way', { y: 110, opacity: 0, duration: 1.1, stagger: .14, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.ways', start: 'top 84%' } });
  gsap.from('.pic', { clipPath: 'inset(100% 0 0 0)', duration: 1.2, stagger: .14, ease: 'power3.inOut', clearProps: 'clipPath', scrollTrigger: { trigger: '.ways', start: 'top 80%' } });
  gsap.from('.q', { y: 40, opacity: 0, duration: .8, stagger: .09, ease: 'power3.out', scrollTrigger: { trigger: '.qs', start: 'top 85%' } });
  gsap.fromTo('.endsky', { yPercent: -7 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.end', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  gsap.fromTo('.endfly', { x: () => innerWidth * .95, y: 120, rotation: 5, scale: .8 }, { x: 0, y: 0, rotation: 0, scale: 1, ease: 'power1.out', scrollTrigger: { trigger: '.end', start: 'top 85%', end: 'bottom bottom', scrub: .8 } });

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh());
}
}
