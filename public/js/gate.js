/* صفحتا الدخول: الزبون والإدارة */
{
const $ = (s, p = document) => p.querySelector(s), esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kind = document.body.dataset.kind, staff = kind === 'staff', card = $('#card'), calm = document.documentElement.classList.contains('calm') || !window.gsap, next = staff ? 'admin.html' : 'dashboard.html';
let status = {}, open = true;
const field = (id, label, extra = '') => `<label for="g-${id}">${label}</label><input id="g-${id}" name="${id}" ${extra}><em id="e-${id}"></em>`;
const secret = (auto, label = 'كلمة المرور') => (open ? '' : field('password', label, `type="password" dir="ltr" autocomplete="${auto}" maxlength="200"`));
const button = (t) => `<button class="btn go big" type="submit"><span>${t}</span></button><p class="gerr" role="alert"></p>`;
const link = (to, t) => `<button type="button" class="glink" data-to="${to}">${t}</button>`;

const VIEWS = {
  signin: () => ({ op: `auth.${kind}`, html: `<h1>${staff ? 'دخول الإدارة' : 'أهلًا بك في حسابك'}</h1><p>${staff ? 'لموظفي SmartBroker فقط.' : 'طرودك وعنوانك وتكاليفك في مكان واحد.'}</p><form novalidate>${field('login', staff ? 'البريد الإلكتروني' : 'البريد أو رقم الهاتف', `dir="ltr" autocomplete="username" maxlength="90" ${staff ? 'type="email"' : ''}`)}${secret('current-password')}${button('ادخل')}</form>${staff ? '' : (status.register ? link('register', 'ليس لديك حساب؟ أنشئ حسابًا') : '')}` }),
  register: () => ({ op: 'auth.register', html: `<h1>أنشئ حسابك</h1><p>وتحصل على رمز حسابك فورًا.</p><form novalidate>${field('name', 'الاسم الكامل', 'autocomplete="name" maxlength="50"')}${field('email', 'البريد الإلكتروني', 'type="email" dir="ltr" autocomplete="email" maxlength="90"')}${field('phone', 'رقم الهاتف', 'type="tel" dir="ltr" autocomplete="tel" maxlength="20"')}${field('city', 'المدينة', 'maxlength="40"')}${secret('new-password', 'كلمة المرور (8 خانات أو أكثر)')}${button('أنشئ الحساب')}</form>${link('start', 'لديك حساب؟ ادخل')}` }),
  setup: () => ({ op: 'auth.setup', html: `<h1>أنشئ حساب المدير</h1><p>هذه أول مرة يعمل فيها النظام. حساب المدير يضيف الموظفين والزبائن.</p><form novalidate>${field('name', 'اسمك', 'autocomplete="name" maxlength="50"')}${field('email', 'بريدك الإلكتروني', 'type="email" dir="ltr" autocomplete="username" maxlength="90"')}${secret('new-password', 'كلمة المرور (8 خانات أو أكثر)')}${open ? '' : field('key', 'مفتاح الإعداد (يظهر في شاشة تشغيل الخادم)', 'dir="ltr" autocomplete="off" maxlength="60"')}${button('ابدأ النظام')}</form>` }),
  async pick() {
    const list = await SB.people(staff ? 'staff' : 'customers');
    return { op: `auth.${kind}`, html: `<h1>${staff ? 'دخول الإدارة' : 'أهلًا بك في حسابك'}</h1><p>${staff ? 'اختر حساب الموظف. يرى كل موظف ما تسمح به صلاحيته فقط.' : list.length ? 'اختر حسابك للدخول.' : 'لا توجد حسابات زبائن بعد. أنشئ حسابًا، أو أضفه من لوحة الإدارة.'}</p><div class="who">${list.map((p) => `<button type="button" data-id="${esc(p.id)}"><b>${esc(p.name)}</b><small ${staff ? '' : 'dir="ltr"'}>${esc(staff ? SBCore.ROLES[p.role].name : p.id)}</small></button>`).join('')}</div><p class="gerr" role="alert"></p>${staff ? '' : `${status.register ? link('register', 'أنشئ حسابًا جديدًا') : ''}${link('demo', 'ادخل بحساب للتجربة')}`}<p class="sample">نسخة عرض خاصة بك: الدخول هنا بلا كلمة مرور. النظام المنشور على خادمك يطلب كلمة مرور لكل حساب.</p>` };
  }
};
const show = async (name) => {
  if (name === 'demo') { SB.startDemo(); return go(); }
  if (name === 'start') name = staff && status.setup ? 'setup' : open ? 'pick' : 'signin';
  const v = await VIEWS[name](); card.innerHTML = v.html;
  if (!calm) gsap.fromTo('.gcard>*', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .7, stagger: .06, ease: 'power3.out', clearProps: 'transform,opacity' });
  card.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => show(b.dataset.to)));
  const attempt = async (data, btn) => {
    card.querySelectorAll('em').forEach((e) => { e.textContent = ''; }); card.querySelectorAll('input').forEach((i) => i.removeAttribute('aria-invalid')); $('.gerr').textContent = ''; btn.disabled = true;
    try { await SB.enter(v.op, data); go(); } catch (e) {
      btn.disabled = false; const f = e.field && $(`#e-${e.field}`); (f || $('.gerr')).textContent = e.message; if (f) { const i = $(`#g-${e.field}`); i.setAttribute('aria-invalid', true); i.focus(); }
      if (!calm) gsap.fromTo(card, { x: -10 }, { x: 0, duration: .6, ease: 'elastic.out(1.4,.3)', clearProps: 'transform' });
    }
  };
  $('form', card)?.addEventListener('submit', (e) => { e.preventDefault(); attempt(Object.fromEntries(new FormData(e.target)), $('[type=submit]', card)); });
  card.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => attempt({ id: b.dataset.id }, b)));
};
const go = () => {
  if (calm) { location.href = next; return; }
  setTimeout(() => { location.href = next; }, 1300);   // لا ننتظر الحركة إن كان الجهاز بطيئًا
  gsap.killTweensOf('.gfly'); gsap.to('.gcard,.logo,.gback', { y: -40, opacity: 0, duration: .4, stagger: .04, ease: 'power2.in' });
  if (!staff) gsap.to('.gfly', { x: -innerWidth, y: -260, scale: 1.25, duration: .9, ease: 'power2.in' });
  gsap.to('.haze', { opacity: 1, duration: .4, delay: staff ? .3 : .55, onComplete: () => { location.href = next; } });
};
if (!calm) { if (staff) gsap.fromTo('.gfly', { scale: 1.1 }, { scale: 1, duration: 2.6, ease: 'power2.out' }); else { gsap.from('.gfly', { x: innerWidth * .8, y: 90, scale: .7, duration: 2.4, ease: 'expo.out' }); gsap.to('.gfly', { rotation: 1.4, yPercent: 3, duration: 3.2, yoyo: true, repeat: -1, ease: 'sine.inOut' }); } } else $('.deck')?.pause();
SB.ready.then(async (mode) => { open = mode !== 'server'; status = await SB.call('pub.status'); await show('start'); }).catch((e) => { card.innerHTML = `<h1>تعذّر الاتصال</h1><p>${esc(e.message)}</p><button class="btn go big" type="button" onclick="location.reload()"><span>حاول من جديد</span></button>`; });
}
