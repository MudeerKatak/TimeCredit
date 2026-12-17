/* Formatting and date helpers. Dates are stored as 'YYYY-MM-DD' strings and shown as DD/MM/YYYY. */
window.TC = window.TC || {};

TC.util = (function () {
  const pad = (n) => String(n).padStart(2, '0');

  // Only tests.html sets this, to run a scenario on fixed dates. The site always uses the real date.
  let fixedToday = null;
  function setToday(iso) { fixedToday = iso; }
  function todayISO() {
    if (fixedToday) return fixedToday;
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function parseISO(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }
  function fromMs(ms) {
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  function addDays(iso, n) {
    return fromMs(parseISO(iso) + n * 86400000);
  }
  function addMonths(iso, n) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + n, d));
    return fromMs(dt.getTime());
  }
  /** Whole days from a to b (b − a). */
  function daysBetween(a, b) {
    return Math.round((parseISO(b) - parseISO(a)) / 86400000);
  }
  /** 'YYYY-MM-DD' → 'DD/MM/YYYY' */
  function fmtDate(iso) {
    if (!iso) return '—';
    const [y, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  /** 'DD/MM/YYYY' (or D/M/YYYY, with / - or .) → 'YYYY-MM-DD', or null. */
  function parseDMY(s) {
    if (!s) return null;
    const m = String(s).trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (!m) return null;
    let [, d, mo, y] = m.map(Number);
    if (y < 100) y += 2000;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const iso = `${y}-${pad(mo)}-${pad(d)}`;
    // Reject impossible dates like 31/02.
    if (fromMs(parseISO(iso)) !== iso) return null;
    return iso;
  }
  function fmtDateTime(isoTs) {
    if (!isoTs) return '—';
    const d = new Date(isoTs);
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function monthLabel(iso) {
    const [y, m] = iso.split('-').map(Number);
    return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
  }

  function fmtRM(n, opts = {}) {
    const v = Number(n) || 0;
    const dec = opts.dec != null ? opts.dec : 2;
    const s = Math.abs(v).toLocaleString('en-MY', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return `${v < 0 ? '−' : ''}RM${s}`;
  }
  function fmtTC(n) {
    return `${Math.round(Number(n) || 0).toLocaleString('en-MY')} TC`;
  }
  function fmtNum(n) {
    return Math.round(Number(n) || 0).toLocaleString('en-MY');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function qs(name) {
    return new URLSearchParams(location.search).get(name);
  }
  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }
  function downloadCSV(filename, rows) {
    const csv = rows.map((r) => r.map((c) => {
      const s = String(c == null ? '' : c);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(',')).join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  return { todayISO, setToday, addDays, addMonths, daysBetween, fmtDate, parseDMY, fmtDateTime, monthLabel, fmtRM, fmtTC, fmtNum, esc, qs, uid, downloadCSV };
})();
