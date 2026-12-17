/*
 * EN | BM language switch.
 *
 * English is written directly in the pages. When Bahasa Melayu is chosen (kept for the visit in
 * sessionStorage), this file loads assets/js/i18n-ms.js and translates the page as it is drawn:
 * text, buttons, placeholders, tooltips, modals and toasts.
 *
 * Before looking a sentence up, the parts that never change are swapped for numbered tokens:
 * company and people names, RM amounts, dates, invoice numbers, emails and other numbers. So
 * "Paid RM3,000.00 10 days early" is looked up as "Paid {0} {1} days early", and its BM entry
 * puts the same tokens back. Brand and plan names are simply left as they are in the BM text.
 *
 * A sentence that contains bold text or a link is looked up whole, with the inline parts marked
 * <0>…</0>, <1>…</1> so the BM sentence can keep its own word order.
 */
window.TC = window.TC || {};

TC.i18n = (function () {
  const STORE_KEY = 'tc_lang';
  let lang = 'en';
  try { lang = sessionStorage.getItem(STORE_KEY) === 'ms' ? 'ms' : 'en'; } catch (e) { /* storage blocked: stay in English */ }

  const base = ((document.currentScript && document.currentScript.src) || '').replace(/i18n\.js(\?.*)?$/, '');
  const INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'A', 'SPAN', 'SMALL', 'CODE', 'BR', 'ABBR', 'U', 'MARK', 'KBD', 'TIME', 'LABEL']);
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT', 'TEMPLATE']);
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  let dict = {};
  let patterns = [];
  const missing = new Set();
  let observer = null;

  /* ------------------------------------------------------------- tokens */
  let tokenRe = null;
  let tokenSig = '';
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // The seeded demo businesses, for pages drawn before the demo data has loaded.
  const SEED_NAMES = ["Sarah's Bakehouse (demo)", 'Gandum Emas Flour Trading (demo)', 'Manis Sugar Supply (demo)', 'Kotak Kemas Packaging (demo)', 'Susu Segar Dairy (demo)', 'Telur Ladang Eggs (demo)', 'Bersih Ceria Supplies (demo)', 'Kafe Sudut (demo)', 'Roti Pagi Café (demo)', 'Kedai Kuih Mak Teh (demo)', 'Dapur Nenek Catering (demo)'];
  let lsBusinesses = null;

  function names() {
    const out = new Set(SEED_NAMES);
    try {
      let list;
      if (TC.store) list = TC.store.db().businesses;
      else {
        if (lsBusinesses === null) {
          try { lsBusinesses = (JSON.parse(localStorage.getItem('timecredit_demo_v3')) || {}).businesses || []; } catch (e) { lsBusinesses = []; }
        }
        list = lsBusinesses;
      }
      list.forEach((b) => {
        if (b.name) out.add(b.name);
        if (b.contact && b.contact !== 'Operations team') out.add(b.contact);
        (b.team || []).forEach((m) => m.name && out.add(m.name));
        if (b.bank && b.bank.name) out.add(b.bank.name);
      });
    } catch (e) { /* store not ready yet */ }
    return [...out].filter((n) => n && n.length > 2).sort((a, b) => b.length - a.length);
  }

  function getTokenRe() {
    const list = names();
    const sig = list.join('|');
    if (!tokenRe || sig !== tokenSig) {
      tokenSig = sig;
      const parts = list.map(esc).concat([
        '[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+',            // emails
        'RM\\d+(?:,\\d{3})*(?:\\.\\d+)?k?',            // RM amounts, incl. chart "RM15k" (not the comma after "RM5,")
        '\\d{2}\\/\\d{2}\\/\\d{4}',                    // DD/MM/YYYY
        '\\b[A-Z]{2,4}-\\d[\\d-]*\\d\\b|\\b[A-Z]{2,4}-\\d\\b', // invoice numbers
        '[•]{4} \\d{4}',                               // masked bank account
        '✓|⏳',                                         // symbols in step trackers
        '(?<![A-Za-z\\d])\\d+(?:,\\d{3})*(?:\\.\\d+)?k?(?![A-Za-z])', // other numbers incl. chart "15k" (not the 2 in "B2B")
      ]);
      tokenRe = new RegExp(parts.join('|'), 'g');
    }
    tokenRe.lastIndex = 0;
    return tokenRe;
  }

  /** "Paid RM3,000.00 10 days early" -> { key: "Paid {0} {1} days early", tokens: [...] } (tokens continue from `start`). */
  function tokenise(text, tokens) {
    return text.replace(getTokenRe(), (m) => { tokens.push(m); return `{${tokens.length - 1}}`; });
  }
  const fill = (s, tokens) => s.replace(/\{(\d+)\}/g, (m, i) => (tokens[i] !== undefined ? tokens[i] : m));
  const norm = (s) => s.replace(/\s+/g, ' ').trim();

  /* -------------------------------------------------------- lookup text */
  // Words that read the same in both languages. A line made only of these, numbers and names is left as it is.
  const SAME = /\b(TC|TimeCredit|Time|Credit|Credits|Premium|Business Pro|Free|FPX|B2B|SSM|CSV|PDF|JPG|PNG|OCR|SME|RM|demo|AutoCount|SQL Account|Selangor|Shah Alam|Malaysia)\b/g;
  const needsWords = (key) => /[A-Za-z]/.test(key.replace(/\{\d+\}/g, '').replace(/<\/?\d+>|<br>/g, '').replace(SAME, ''));

  function lookup(text, quiet) {
    const n = norm(text);
    if (!n || !/[A-Za-z]/.test(n)) return null;
    const tokens = [];
    const key = tokenise(n, tokens);
    if (!needsWords(key)) return null;
    const v = dict[key];
    if (v !== undefined) return fill(v, tokens);
    // Patterns, for the few sentences that carry text a user typed (e.g. a supplier being invited).
    for (const [re, out] of patterns) {
      if (re.test(n)) return n.replace(re, out);
    }
    // "Dairy · Selangor" and similar: translate each part on its own.
    if (n.includes(' · ')) {
      let changed = false;
      const parts = n.split(' · ').map((p) => { const t = lookup(p, true); if (t !== null) { changed = true; return t; } return p; });
      if (changed) return parts.join(' · ');
    }
    if (!quiet) missing.add(key);
    return null;
  }

  // Text already in BM, so later passes (and the coverage check) don't look it up as English.
  const done = new WeakSet();
  const doneAttrs = new WeakMap();

  function translateTextNode(node) {
    if (done.has(node)) return;
    const raw = node.nodeValue;
    const t = lookup(raw);
    if (t === null) return;
    const lead = raw.match(/^\s*/)[0];
    const trail = raw.match(/\s*$/)[0];
    node.nodeValue = lead + t + trail;
    done.add(node);
  }

  /* ---------------------------------------------- sentences with markup */
  function isMixed(el) {
    let text = false, inline = false;
    for (const c of el.childNodes) {
      if (c.nodeType === 3) { if (c.nodeValue.trim()) text = true; }
      else if (c.nodeType === 1) {
        if (!INLINE.has(c.tagName)) return false;
        if (c.tagName !== 'BR') {
          if ([...c.childNodes].some((g) => g.nodeType === 1)) return false;
          if (c.matches('input,select,textarea,button')) return false;
          inline = true;
        }
      }
    }
    return text && inline;
  }

  function mixedKey(el) {
    const tokens = [];
    const kids = [];
    let key = '';
    for (const c of el.childNodes) {
      if (c.nodeType === 3) key += c.nodeValue;
      else if (c.nodeType === 1) {
        if (c.tagName === 'BR') { key += '<br>'; continue; }
        kids.push(c);
        // Marked with private-use characters (not digits) so the number tokens don't swallow them.
        const mark = String.fromCharCode(0xE000 + kids.length - 1);
        key += `\u0001${mark}\u0002${c.textContent}\u0001/${mark}\u0002`;
      }
    }
    key = tokenise(norm(key), tokens)
      .replace(/\u0001(\/?)([-])\u0002/g, (m, sl, ch) => `<${sl}${ch.charCodeAt(0) - 0xE000}>`)
      .replace(/\s*<br>\s*/g, '<br>')
      .replace(/<(\d+)>\s+/g, '<$1>').replace(/\s+<\/(\d+)>/g, '</$1>');
    return { key, tokens, kids };
  }

  function translateMixed(el) {
    const { key, tokens, kids } = mixedKey(el);
    if (!needsWords(key)) return true;
    const v = dict[key];
    if (v === undefined) { missing.add(key); return false; }
    const frag = document.createDocumentFragment();
    const re = /<(\d+)>([\s\S]*?)<\/\1>|<br>/g;
    let last = 0, m;
    const textOut = (s) => { if (s) frag.appendChild(document.createTextNode(fill(s, tokens))); };
    while ((m = re.exec(v))) {
      textOut(v.slice(last, m.index));
      if (m[0] === '<br>') frag.appendChild(document.createElement('br'));
      else {
        const k = kids[Number(m[1])];
        if (k) { k.textContent = fill(m[2], tokens); frag.appendChild(k); }
      }
      last = re.lastIndex;
    }
    textOut(v.slice(last));
    el.textContent = '';
    el.appendChild(frag);
    done.add(el);
    return true;
  }

  /* ---------------------------------------------------------- tree walk */
  function translateAttrs(el) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const prev = doneAttrs.get(el);
      if (prev && prev[a] === v) continue;
      const t = lookup(v);
      if (t !== null) {
        el.setAttribute(a, t);
        doneAttrs.set(el, Object.assign(prev || {}, { [a]: t }));
      }
    }
  }

  function walk(node) {
    if (node.nodeType === 3) { if (node.parentNode && !SKIP.has(node.parentNode.tagName)) translateTextNode(node); return; }
    if (node.nodeType !== 1 || SKIP.has(node.tagName) || node.hasAttribute('data-no-i18n')) return;
    translateAttrs(node);
    if (done.has(node)) return;
    if (isMixed(node) && translateMixed(node)) return;
    for (const c of [...node.childNodes]) walk(c);
  }

  let lastTitle = null;
  function translateTitle() {
    if (document.title === lastTitle) return;
    const parts = document.title.split(' – ');
    document.title = parts.map((p) => { const t = lookup(p); return t === null ? p : t; }).join(' – ');
    lastTitle = document.title;
  }

  /* ------------------------------------------------------------ running */
  const OBS_OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS };

  function onMutations(list) {
    observer.disconnect();
    try {
      const seen = new Set();
      for (const m of list) {
        if (m.type === 'childList') {
          let t = m.target;
          // Text filled into a bold part or link of a sentence: look the whole sentence up again.
          // (If that sentence is already in BM, only the new value changed: leave the sentence alone.)
          if (t.nodeType === 1 && INLINE.has(t.tagName) && t.parentNode && t.parentNode.nodeType === 1 && !done.has(t.parentNode) && isMixed(t.parentNode)) t = t.parentNode;
          else if (t.nodeType === 1 && INLINE.has(t.tagName) && t.parentNode && done.has(t.parentNode)) { m.addedNodes.forEach((n) => done.add(n)); continue; }
          if (m.addedNodes.length) done.delete(t);
          // A sentence with markup is looked up whole, so re-check the parent when its children change.
          if (t.nodeType === 1 && isMixed(t)) { if (!seen.has(t)) { seen.add(t); walk(t); } continue; }
          m.addedNodes.forEach((n) => { if (!seen.has(n)) { seen.add(n); walk(n); } });
        } else if (m.type === 'characterData') {
          done.delete(m.target);
          if (m.target.parentNode && !SKIP.has(m.target.parentNode.tagName)) translateTextNode(m.target);
        } else if (m.type === 'attributes') {
          translateAttrs(m.target);
        }
      }
      if (list.some((m) => m.target === document.head || (m.target.parentNode && m.target.parentNode.tagName === 'TITLE'))) translateTitle();
    } finally {
      observer.observe(document.documentElement, OBS_OPTS);
    }
  }

  /** Called by i18n-ms.js once the dictionary has loaded. */
  function start(d, p) {
    dict = d || {};
    patterns = p || [];
    document.documentElement.lang = 'ms';
    if (document.body) walk(document.body);
    translateTitle();
    observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, OBS_OPTS);
    document.addEventListener('DOMContentLoaded', () => { observer.disconnect(); walk(document.body); translateTitle(); observer.observe(document.documentElement, OBS_OPTS); });
  }

  function set(l) {
    try { sessionStorage.setItem(STORE_KEY, l === 'ms' ? 'ms' : 'en'); } catch (e) { /* ignore */ }
    location.reload();
  }

  /** Header control. */
  function switcher() {
    return `<div class="lang-switch" role="group" aria-label="Language / Bahasa" data-no-i18n>
      <button type="button" data-lang="en" aria-pressed="${lang === 'en'}" lang="en">EN</button><span aria-hidden="true">|</span><button type="button" data-lang="ms" aria-pressed="${lang === 'ms'}" lang="ms">BM</button></div>`;
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-lang]');
    if (!b) return;
    if (b.dataset.lang !== lang) set(b.dataset.lang);
  });

  /** For checking coverage: every English sentence on the page that has no BM entry yet. */
  function keysIn(root) {
    const out = new Set();
    const visit = (node) => {
      if (node.nodeType === 3) { const n = norm(node.nodeValue); if (n && /[A-Za-z]/.test(n)) out.add(tokenise(n, [])); return; }
      if (node.nodeType !== 1 || SKIP.has(node.tagName) || node.hasAttribute('data-no-i18n')) return;
      for (const a of ATTRS) { const v = node.getAttribute(a); if (v && /[A-Za-z]/.test(v)) out.add(tokenise(norm(v), [])); }
      if (isMixed(node)) { out.add(mixedKey(node).key); return; }
      node.childNodes.forEach(visit);
    };
    visit(root || document.body);
    return [...out].filter((k) => needsWords(k) && dict[k] === undefined);
  }

  if (lang === 'ms') {
    // A blocking script, so the BM text is ready before the page draws.
    document.write(`<script src="${base}i18n-ms.js"><\/script>`);
  }

  return { lang, set, start, switcher, missing, keysIn, lookup: (s) => lookup(s) };
})();
