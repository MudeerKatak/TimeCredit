/* Tiny SVG charts (no library). */
window.TC = window.TC || {};

TC.charts = (function () {
  const u = TC.util;

  /** data: [{label, value}] */
  function bars(data, opts = {}) {
    const W = 560, H = opts.height || 200, padL = 48, padB = 28, padT = 16, padR = 8;
    if (!data.some((d) => d.value > 0)) {
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="No data yet"><text x="${W / 2}" y="${H / 2}" font-size="14" text-anchor="middle" fill="#64748B">${u.esc(opts.empty || 'Nothing here yet')}</text></svg>`;
    }
    const max = Math.max(1, ...data.map((d) => d.value));
    const nice = niceMax(max);
    const bw = (W - padL - padR) / data.length;
    const color = opts.color || '#16A34A';
    const y = (v) => padT + (H - padT - padB) * (1 - v / nice);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${u.esc(opts.label || 'Bar chart')}">`;
    for (let k = 0; k <= 4; k++) {
      const v = (nice / 4) * k;
      s += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="#E2E8F0"/>`;
      s += `<text x="${padL - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#64748B">${short(v)}</text>`;
    }
    data.forEach((d, i) => {
      const x = padL + i * bw + bw * 0.2;
      const h = (H - padT - padB) - (y(d.value) - padT);
      s += `<rect x="${x}" y="${y(d.value)}" width="${bw * 0.6}" height="${Math.max(0, h)}" rx="4" fill="${color}"><title>${u.esc(d.label)}: ${u.fmtNum(d.value)}${opts.unit || ''}</title></rect>`;
      if (d.value > 0) s += `<text x="${x + bw * 0.3}" y="${y(d.value) - 4}" font-size="10.5" text-anchor="middle" fill="#334155">${short(d.value)}</text>`;
      s += `<text x="${x + bw * 0.3}" y="${H - 8}" font-size="11" text-anchor="middle" fill="#64748B">${u.esc(d.label)}</text>`;
    });
    return s + '</svg>';
  }

  /** series: [{date, balance}]; opts.buffer draws a dashed line. */
  function line(series, opts = {}) {
    const W = 560, H = opts.height || 220, padL = 64, padB = 28, padT = 16, padR = 12;
    if (!series.length) return '';
    const vals = series.map((p) => p.balance);
    const buf = Number(opts.buffer) || 0;
    let max = Math.max(...vals, buf, 0);
    let min = Math.min(...vals, 0);
    if (max === min) max = min + 1;
    // Round the axis to tidy steps (e.g. RM5k) so RM0 lands on a gridline.
    const step = niceStep((max - min) / 4);
    min = Math.floor(min / step) * step;
    max = Math.ceil(max / step) * step;
    const x = (i) => padL + (W - padL - padR) * (series.length === 1 ? 0.5 : i / (series.length - 1));
    const y = (v) => padT + (H - padT - padB) * (1 - (v - min) / (max - min));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${u.esc(opts.label || 'Projected balance')}">`;
    for (let v = min; v <= max + step / 2; v += step) {
      s += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="#F1F5F9"/>`;
      s += `<text x="${padL - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#64748B">${shortRM(v)}</text>`;
    }
    s += `<line x1="${padL}" x2="${W - padR}" y1="${y(0)}" y2="${y(0)}" stroke="#DC2626" stroke-width="1.2"/>`;
    s += `<text x="${W - padR}" y="${y(0) - 4}" font-size="10.5" text-anchor="end" fill="#DC2626">RM0</text>`;
    if (buf > 0) {
      s += `<line x1="${padL}" x2="${W - padR}" y1="${y(buf)}" y2="${y(buf)}" stroke="#D97706" stroke-dasharray="5 4"/>`;
      s += `<text x="${W - padR}" y="${y(buf) - 4}" font-size="10.5" text-anchor="end" fill="#D97706">Safety buffer</text>`;
    }
    const pts = series.map((p, i) => `${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(' ');
    s += `<polyline points="${pts}" fill="none" stroke="${opts.color || '#1D4ED8'}" stroke-width="2.5" stroke-linejoin="round"/>`;
    let lo = 0;
    series.forEach((p, i) => { if (p.balance < series[lo].balance) lo = i; });
    series.forEach((p, i) => {
      s += `<circle cx="${x(i)}" cy="${y(p.balance)}" r="${i === lo ? 5 : 2.5}" fill="${i === lo ? (p.balance < 0 ? '#DC2626' : '#D97706') : (opts.color || '#1D4ED8')}"><title>${u.fmtDate(p.date)}: ${u.fmtRM(p.balance)}</title></circle>`;
    });
    const labelEvery = Math.max(1, Math.ceil(series.length / 7));
    series.forEach((p, i) => {
      if (i % labelEvery === 0 || i === series.length - 1) s += `<text x="${x(i)}" y="${H - 8}" font-size="10.5" text-anchor="middle" fill="#64748B">${u.fmtDate(p.date).slice(0, 5)}</text>`;
    });
    return s + '</svg>';
  }

  function niceStep(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }
  function short(v) {
    if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'm';
    if (Math.abs(v) >= 1e3) return (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(Math.round(v));
  }
  function shortRM(v) { return (v < 0 ? '−' : '') + 'RM' + short(Math.abs(v)); }

  return { bars, line };
})();
