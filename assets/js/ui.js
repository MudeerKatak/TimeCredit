/* Shared page shell: header, footer (with BNM disclosure), demo banner, modals, toasts, plan gating. */
window.TC = window.TC || {};

TC.ui = (function () {
  const u = TC.util;
  const S = TC.store;
  const ROOT = () => document.body.dataset.root || '';

  const DISCLOSURE = 'Time Credits are limited-purpose rewards funded by participating suppliers. TimeCredit is not approved by Bank Negara Malaysia under section 11 of the Financial Services Act 2013 and does not lend money.';

  const LOGO_SVG = `<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12" fill="#1D4ED8"/><circle cx="14" cy="14" r="9" fill="#fff"/><path d="M14 8.5V14l3.8 2.6" stroke="#1D4ED8" stroke-width="2.2" stroke-linecap="round" fill="none"/><circle cx="21.5" cy="6.5" r="3.2" fill="#16A34A" stroke="#fff" stroke-width="1.5"/></svg>`;

  function brand(href) {
    return `<a class="brand" href="${href}">${LOGO_SVG}<span>Time<b>Credit</b></span></a>`;
  }

  /* ---------------------------------------------------------------- header */
  function publicHeader(active) {
    const r = ROOT();
    const me = S.current();
    const link = (href, label, key) => `<a href="${r}${href}" class="${active === key ? 'active' : ''}">${label}</a>`;
    const right = me
      ? `<a class="btn sm" href="${r}${dashboardPath(me)}">Go to dashboard</a>`
      : `${link('login.html', 'Log in', 'login')}<a class="btn sm" href="${r}register.html">Get started free</a>`;
    return `<header class="site-header"><div class="container">
      ${brand(r + 'index.html')}
      <button class="nav-toggle" aria-label="Menu" data-nav-toggle>☰</button>
      <nav class="nav">
        ${link('index.html#how', 'How it works', 'how')}
        ${link('pricing.html', 'Pricing', 'pricing')}
        ${link('about.html', 'About', 'about')}
        ${link('help.html', 'Help', 'help')}
        ${right}
      </nav>${langSwitch()}</div></header>`;
  }

  function dashboardPath(b) {
    return b.type === 'supplier' ? 'app/supplier-dashboard.html' : 'app/dashboard.html';
  }

  function appHeader(me, active) {
    const r = ROOT();
    const a = (href, label, key) => `<a href="${r}app/${href}" class="${active === key ? 'active' : ''}">${label}</a>`;
    const links = me.type === 'supplier'
      ? [a('supplier-dashboard.html', 'Dashboard', 'dashboard'), a('agreements.html', 'Agreements', 'agreements'), a('transactions.html', 'History', 'history'), a('profile.html', 'Profile', 'profile')]
      : [a('dashboard.html', 'Dashboard', 'dashboard'), a('scan.html', 'Scan invoice', 'scan'), a('marketplace.html', 'Suppliers', 'marketplace'), a('analytics.html', 'Analytics', 'analytics'), a('transactions.html', 'History', 'history'), a('profile.html', 'Profile', 'profile')];
    const plan = S.PLANS[me.plan];
    const otherId = me.id === 'sme_sarah' ? 'sup_susu' : 'sme_sarah';
    const other = { id: otherId, label: `${S.biz(otherId).name}, ${otherId === 'sup_susu' ? 'supplier' : 'SME'}` };
    return `<header class="site-header"><div class="container">
      ${brand(r + dashboardPath(me))}
      <button class="nav-toggle" aria-label="Menu" data-nav-toggle>☰</button>
      <nav class="nav">
        ${links.join('')}
        <div class="account-pill" data-account tabindex="0">
          <span><b>${u.esc(me.name)}</b></span>
          <span class="chip ${plan.key === 'free' ? 'grey' : 'blue'}">${plan.name}</span>
          <div class="account-menu" data-account-menu>
            <div class="label">${me.type === 'supplier' ? 'Supplier account' : 'SME account'}</div>
            <a href="${r}app/profile.html">Profile &amp; settings</a>
            <a href="${r}app/agreements.html">Agreements</a>
            <a href="${r}index.html">Public website</a>
            <div class="label">Demo</div>
            <button data-switch="${other.id}">Switch to ${u.esc(other.label)}</button>
            <button data-logout>Log out</button>
          </div>
        </div>
      </nav>${langSwitch()}</div></header>`;
  }

  const langSwitch = () => (TC.i18n ? TC.i18n.switcher() : '');
  const isBM = () => !!(TC.i18n && TC.i18n.lang === 'ms');

  /* ---------------------------------------------------------------- footer */
  function footer() {
    const r = ROOT();
    return `<footer class="site-footer"><div class="container">
      <div class="cols">
        <div style="max-width:340px">
          <div class="row" style="margin-bottom:8px"><span style="color:#fff;font-weight:800;font-size:1.1rem">TimeCredit</span></div>
          <div>Pay early today. Get extra time when you need it.</div>
          <div class="small" style="margin-top:6px;color:#94A3B8">Student prototype · Selangor, Malaysia</div>
        </div>
        <div class="links">
          <a href="${r}index.html#how">How it works</a>
          <a href="${r}pricing.html">Pricing</a>
          <a href="${r}about.html">About</a>
          <a href="${r}help.html">Help</a>
          <a href="${r}help.html#complaints">Complaints</a>
          <a href="${r}terms.html">Terms</a>
          <a href="${r}privacy.html">Privacy</a>
        </div>
      </div>
      <p class="disclosure">${DISCLOSURE} <a class="disclosure-link" href="${r}help.html#complaints">Complaints</a></p>
      ${isBM() ? '<p class="draft-note" data-no-i18n>Terjemahan draf</p>' : ''}
      <div class="row between small" style="color:#94A3B8">
        <span>© ${new Date().getFullYear()} TimeCredit prototype. All businesses shown are fictional demo data.</span>
        <button class="reset" data-reset>Reset demo data</button>
      </div>
    </div></footer>`;
  }

  function demoBanner() {
    return `<div class="demo-banner">Prototype – demo data stored only in your browser. No real payments, and nothing is sent anywhere.</div>`;
  }

  /**
   * Shown once, on the page load right after a plan change, and only if the plan it announces is
   * still the business's plan. The flag is cleared as soon as it's read, so it never lingers.
   */
  function planBanner(me) {
    const flag = sessionStorage.getItem('tc_plan_banner');
    sessionStorage.removeItem('tc_plan_banner');
    if (!flag) return '';
    const [bizId, plan] = flag.split(':');
    if (bizId !== me.id || plan !== me.plan) return '';
    return `<div class="plan-banner">✓ Plan switched to ${S.PLANS[plan].name}. Demo only: no payment is taken. <button class="btn ghost sm" data-dismiss-plan>Dismiss</button></div>`;
  }
  function flagPlanBanner(me, plan) { sessionStorage.setItem('tc_plan_banner', `${me.id}:${plan}`); }

  /* ------------------------------------------------------------------ init */
  function wireGlobal() {
    document.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-nav-toggle],[data-account],[data-switch],[data-logout],[data-reset],[data-upgrade],[data-dismiss-plan]');
      if (!t) {
        document.querySelectorAll('[data-account-menu].open').forEach((m) => m.classList.remove('open'));
        return;
      }
      if (t.matches('[data-nav-toggle]')) { document.querySelector('.nav').classList.toggle('open'); return; }
      if (t.matches('[data-switch]')) {
        S.login(t.dataset.switch);
        location.href = ROOT() + dashboardPath(S.biz(t.dataset.switch));
        return;
      }
      if (t.matches('[data-logout]')) { S.logout(); location.href = ROOT() + 'index.html'; return; }
      if (t.matches('[data-reset]')) {
        const ok = await modal({ title: 'Reset demo data?', body: '<p>This puts every demo business, invoice and credit back to how it started. Accounts you registered in this browser are removed.</p>', actions: [{ label: 'Cancel', cls: 'secondary', value: false }, { label: 'Reset', cls: 'orange', value: true }] });
        if (!ok) return;
        S.reset();
        const me = S.current();
        if (!me) S.logout();
        location.reload();
        return;
      }
      if (t.matches('[data-upgrade]')) { upgrade(t.dataset.upgrade); return; }
      if (t.matches('[data-dismiss-plan]')) { t.closest('.plan-banner').remove(); return; }
      if (t.matches('[data-account]')) {
        if (e.target.closest('[data-account-menu]')) return;
        t.querySelector('[data-account-menu]').classList.toggle('open');
      }
    });
  }

  /** Public page: adds header + footer. */
  function publicPage(active) {
    document.body.insertAdjacentHTML('afterbegin', demoBanner() + publicHeader(active));
    document.body.insertAdjacentHTML('beforeend', footer());
    wireGlobal();
    // Pricing cards: a soft spotlight follows the mouse.
    document.querySelectorAll('.price-card').forEach((c) => c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', `${e.clientX - r.left}px`);
      c.style.setProperty('--my', `${e.clientY - r.top}px`);
    }));
  }

  /** App page: requires login (and optionally a role). Returns the current business. */
  function appPage(opts = {}) {
    const me = S.current();
    if (!me) { location.replace(ROOT() + 'login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); throw new Error('redirect'); }
    if (opts.role && me.type !== opts.role) { location.replace(ROOT() + dashboardPath(me)); throw new Error('redirect'); }
    document.body.classList.add('app');
    document.body.insertAdjacentHTML('afterbegin', demoBanner() + appHeader(me, opts.active) + planBanner(me));
    document.body.insertAdjacentHTML('beforeend', footer());
    wireGlobal();
    return me;
  }

  /* --------------------------------------------------------------- widgets */
  function modal({ title, body, actions }) {
    return new Promise((resolve) => {
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h3>${title}</h3><div>${body || ''}</div><div class="actions">${(actions || [{ label: 'OK', value: true }]).map((a, i) => `<button class="btn ${a.cls || ''}" data-i="${i}">${a.label}</button>`).join('')}</div></div>`;
      const close = (v) => { back.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') close(undefined); };
      back.addEventListener('click', (e) => {
        if (e.target === back) return close(undefined);
        const b = e.target.closest('[data-i]');
        if (b) {
          const a = actions ? actions[Number(b.dataset.i)] : { value: true };
          if (a.collect) return close(a.collect(back));
          close(a.value);
        }
      });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(back);
      const first = back.querySelector('input,select,textarea') || back.querySelector('.btn:last-child');
      if (first) first.focus();
    });
  }

  function toast(msg) {
    let w = document.querySelector('.toast-wrap');
    if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; document.body.appendChild(w); }
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    w.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  async function upgrade(planKey) {
    const me = S.current();
    if (!me) { location.href = ROOT() + 'register.html'; return; }
    const p = S.PLANS[planKey];
    if (me.plan === planKey) { toast(`You're already on ${p.name}.`); return; }
    const ok = await modal({
      title: `Switch to ${p.name} (${u.fmtRM(p.price, { dec: 0 })}/month)?`,
      body: `<p class="muted">The plan changes straight away in this demo. There are no card or bank fields, and no payment is taken.</p>`,
      actions: [{ label: 'Cancel', cls: 'secondary', value: false }, { label: 'Confirm', value: true }],
    });
    if (!ok) return;
    S.setPlan(me.id, planKey);
    flagPlanBanner(me, planKey);
    location.reload();
  }

  async function changePlan() {
    const me = S.current();
    const opts = Object.values(S.PLANS).map((p) => `<label class="radio-card"><input type="radio" name="plan" value="${p.key}" ${me.plan === p.key ? 'checked' : ''}><span><b>${p.name}</b><br><span class="muted small">${p.price ? u.fmtRM(p.price, { dec: 0 }) + ' a month per business' : 'RM0'}</span></span></label>`).join('');
    const v = await modal({
      title: 'Change plan',
      body: `<div class="stack">${opts}</div><p class="muted small" style="margin-top:12px">Demo only: no payment is taken.</p>`,
      actions: [{ label: 'Cancel', cls: 'secondary', value: null }, { label: 'Continue', collect: (m) => (m.querySelector('input[name=plan]:checked') || {}).value }],
    });
    if (!v || v === me.plan) return;
    if (S.PLANS[v].rank > S.PLANS[me.plan].rank) return upgrade(v);
    const ok = await modal({ title: `Switch to ${S.PLANS[v].name}?`, body: '<p class="muted">Features from your current plan will be locked again. Demo only: no payment is taken.</p>', actions: [{ label: 'Cancel', cls: 'secondary', value: false }, { label: 'Confirm', value: true }] });
    if (!ok) return;
    S.setPlan(me.id, v);
    flagPlanBanner(me, v);
    location.reload();
  }

  /** Wraps content in a locked overlay unless the current plan has the feature. */
  function gate(me, feature, html, title) {
    if (S.hasFeature(me, feature)) return html;
    const need = S.PLANS[S.FEATURES[feature]];
    return `<div class="locked card"><div class="locked-body">${html}</div><div class="locked-over">
      <span style="font-size:1.6rem">🔒</span>
      <b>${title || 'This is a ' + need.name + ' feature'}</b>
      <span class="muted small">Available on ${need.name} (${u.fmtRM(need.price, { dec: 0 })}/month)</span>
      <button class="btn" data-upgrade="${need.key}">Upgrade to ${need.name}</button></div></div>`;
  }

  function statusChip(inv) {
    const s = S.invStatus(inv);
    const pending = S.pendingRequestFor(inv.id);
    return `<span class="chip ${s.cls}">${s.label}</span>${pending ? ' <span class="chip orange">Extension pending</span>' : ''}`;
  }

  /**
   * The agreement's period and extension limits, worded the same everywhere they appear.
   * opts.limitsOnly hides the period; amounts are invoice sizes (RM), not credit values.
   */
  function agreementTerms(a, opts = {}) {
    const period = a.start ? `${u.fmtDate(a.start)} – ${u.fmtDate(a.end)}` : '12 months from the day both sides sign';
    return `<dl class="kv small">
      ${opts.limitsOnly ? '' : `<dt>Agreement period (12 months)</dt><dd>${period}<div class="note">The dates this supplier agreement covers. Each invoice has its own due date.</div></dd>`}
      <dt>Most extra days per invoice</dt><dd>${a.maxDays} days</dd>
      <dt>Largest invoice you can extend</dt><dd>${u.fmtRM(a.maxAmount, { dec: 0 })}<div class="note">Extensions are allowed on invoices up to ${u.fmtRM(a.maxAmount, { dec: 0 })}.</div></dd>
    </dl>`;
  }

  /** Yellow note on SME screens when part of the balance was earned from this supplier. */
  function fundedNote(sup, funded, opts = {}) {
    if (!(funded > 0)) return '';
    return `<div class="alert warn ${opts.small ? 'small' : ''}">${u.fmtTC(funded)} were earned from ${u.esc(sup.name)}, so they can only be used with your other suppliers. You can still ask ${u.esc(sup.name)} for extra time directly under your agreement.</div>`;
  }

  // Demo business names already end in "(demo)", so no separate tag is needed.
  function demoTag() {
    return '';
  }

  return { DISCLOSURE, LOGO_SVG, publicPage, appPage, modal, toast, upgrade, changePlan, gate, statusChip, demoTag, dashboardPath, agreementTerms, fundedNote, root: ROOT };
})();
