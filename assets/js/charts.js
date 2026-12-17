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
    // Figures shown in the hover box for each bar.
    const tips = data.map((d, i) => {
      const rows = [[opts.valueLabel || 'Value', `${u.fmtNum(d.value)}${opts.unit || ''}`]];
      if (opts.showRM && (opts.unit || '').trim() === 'TC') rows.push(['Worth', u.fmtRM(d.value / 1000)]);
      return { x: +(padL + i * bw + bw / 2).toFixed(1), y: +y(d.value).toFixed(1), title: d.title || d.label, rows };
    });
    let s = svgOpen(W, H, opts.label || 'Bar chart', { kind: 'bar', w: W, h: H, bw: +bw.toFixed(1), top: padT, bottom: H - padB, pts: tips });
    for (let k = 0; k <= 4; k++) {
      const v = (nice / 4) * k;
      s += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="#E2E8F0"/>`;
      s += `<text x="${padL - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#64748B">${short(v)}</text>`;
    }
    // Light band behind the bar under the pointer (moved by the hover code below).
    s += `<rect class="ch-band" x="0" y="${padT}" width="${bw}" height="${H - padT - padB}" rx="6" fill="#F1F5F9" style="display:none"/>`;
    data.forEach((d, i) => {
      const x = padL + i * bw + bw * 0.2;
      const h = (H - padT - padB) - (y(d.value) - padT);
      s += `<rect x="${x}" y="${y(d.value)}" width="${bw * 0.6}" height="${Math.max(0, h)}" rx="4" fill="${color}"/>`;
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
    const color = opts.color || '#1D4ED8';
    // Figures shown in the hover box for each day: balance, that day's bills and payments, and a status line.
    const tips = series.map((p, i) => {
      let note;
      if (p.balance < 0) note = ['red', `${u.fmtRM(-p.balance)} short (below RM0)`];
      else if (buf > 0 && p.balance < buf) note = ['amber', `Below your safety buffer of ${u.fmtRM(buf)}`];
      else note = ['green', buf > 0 ? 'Above your safety buffer' : 'Above RM0'];
      return {
        x: +x(i).toFixed(1), y: +y(p.balance).toFixed(1), title: dayDate(p.date),
        rows: [[opts.valueLabel || 'Balance', u.fmtRM(p.balance)]],
        items: (p.events || []).map((e) => [(e.amount < 0 ? '−' : '+') + u.fmtRM(Math.abs(e.amount)), e.label, e.amount < 0 ? 'out' : 'in']),
        note, dot: p.balance < 0 ? '#DC2626' : (buf > 0 && p.balance < buf ? '#D97706' : color),
      };
    });
    let s = svgOpen(W, H, opts.label || 'Projected balance', { kind: 'line', w: W, h: H, top: padT, bottom: H - padB, pts: tips });
    for (let v = min; v <= max + step / 2; v += step) {
      s += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="#F1F5F9"/>`;
      s += `<text x="${padL - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#64748B">${shortRM(v)}</text>`;
    }
    s += `<line x1="${padL}" x2="${W - padR}" y1="${y(0)}" y2="${y(0)}" stroke="#DC2626" stroke-width="1.2"/>`;
    // If the safety-buffer line is close to RM0, put the RM0 label under its line so the two labels don't overlap.
    const zeroLabelY = buf > 0 && Math.abs(y(buf) - y(0)) < 16 ? y(0) + 13 : y(0) - 4;
    s += `<text x="${W - padR}" y="${zeroLabelY}" font-size="10.5" text-anchor="end" fill="#DC2626">RM0</text>`;
    if (buf > 0) {
      s += `<line x1="${padL}" x2="${W - padR}" y1="${y(buf)}" y2="${y(buf)}" stroke="#D97706" stroke-dasharray="5 4"/>`;
      s += `<text x="${W - padR}" y="${y(buf) - 4}" font-size="10.5" text-anchor="end" fill="#D97706">Safety buffer</text>`;
    }
    const pts = series.map((p, i) => `${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(' ');
    s += `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
    let lo = 0;
    series.forEach((p, i) => { if (p.balance < series[lo].balance) lo = i; });
    series.forEach((p, i) => {
      s += `<circle cx="${x(i)}" cy="${y(p.balance)}" r="${i === lo ? 5 : 2.5}" fill="${i === lo ? (p.balance < 0 ? '#DC2626' : '#D97706') : color}"/>`;
    });
    const labelEvery = Math.max(1, Math.ceil(series.length / 7));
    series.forEach((p, i) => {
      if (i % labelEvery === 0 || i === series.length - 1) s += `<text x="${x(i)}" y="${H - 8}" font-size="10.5" text-anchor="middle" fill="#64748B">${u.fmtDate(p.date).slice(0, 5)}</text>`;
    });
    // Dashed guide line and dot that follow the pointer (moved by the hover code below).
    s += `<g class="ch-hover" style="display:none"><line class="ch-guide" x1="0" x2="0" y1="${padT}" y2="${H - padB}" stroke="#94A3B8" stroke-dasharray="3 3"/><circle class="ch-dot" r="5.5" fill="${color}" stroke="#fff" stroke-width="2"/></g>`;
    return s + '</svg>';
  }

  /* ---------- Hover figures (works for every chart on the page) ---------- */

  // Opens an <svg> that carries its own hover figures. tabindex lets keyboard users focus it and use ← →.
  function svgOpen(W, H, label, data) {
    return `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${u.esc(label)}. Hover, tap, or use the arrow keys to see the figures." data-tc-chart="${u.esc(JSON.stringify(data))}">`
      + `<rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>`;
  }

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function dayDate(iso) {
    const [yy, mm, dd] = iso.split('-').map(Number);
    return `${DAYS[new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay()]}, ${u.fmtDate(iso)}`;
  }

  let tipBox = null;
  let active = null;
  function tipEl() {
    if (!tipBox) {
      tipBox = document.createElement('div');
      tipBox.className = 'chart-tip';
      tipBox.setAttribute('role', 'status');
      tipBox.setAttribute('aria-live', 'polite');
      tipBox.hidden = true;
      document.body.appendChild(tipBox);
    }
    return tipBox;
  }
  function chartData(svg) {
    if (!svg._tc) svg._tc = JSON.parse(svg.getAttribute('data-tc-chart'));
    return svg._tc;
  }
  function nearest(svg, clientX) {
    const d = chartData(svg);
    const r = svg.getBoundingClientRect();
    const vx = (clientX - r.left) * d.w / r.width;
    let best = 0;
    d.pts.forEach((p, i) => { if (Math.abs(p.x - vx) < Math.abs(d.pts[best].x - vx)) best = i; });
    return best;
  }
  function show(svg, idx) {
    const d = chartData(svg);
    const p = d.pts[idx];
    if (!p) return;
    if (active && active !== svg) hide();
    active = svg;
    svg._idx = idx;
    if (d.kind === 'line') {
      const g = svg.querySelector('.ch-hover');
      g.style.display = '';
      g.querySelector('.ch-guide').setAttribute('x1', p.x);
      g.querySelector('.ch-guide').setAttribute('x2', p.x);
      const dot = g.querySelector('.ch-dot');
      dot.setAttribute('cx', p.x);
      dot.setAttribute('cy', p.y);
      dot.setAttribute('fill', p.dot || '#1D4ED8');
    } else {
      const band = svg.querySelector('.ch-band');
      band.style.display = '';
      band.setAttribute('x', p.x - d.bw / 2);
    }
    const t = tipEl();
    t.innerHTML = `<div class="ct-title">${u.esc(p.title)}</div>`
      + p.rows.map((r) => `<div class="ct-row"><span>${u.esc(r[0])}</span><b>${u.esc(r[1])}</b></div>`).join('')
      + (p.items && p.items.length ? `<ul class="ct-items">${p.items.map((it) => `<li><b class="${it[2]}">${u.esc(it[0])}</b> ${u.esc(it[1])}</li>`).join('')}</ul>` : '')
      + (p.note ? `<div class="ct-note ${p.note[0]}">${u.esc(p.note[1])}</div>` : '');
    t.hidden = false;
    // Place the box beside the point, flipping to the left near the right edge and staying on screen.
    const r = svg.getBoundingClientRect();
    const sx = r.left + p.x * r.width / d.w;
    const sy = r.top + p.y * r.height / d.h;
    const gap = 14;
    let left = sx + gap;
    if (left + t.offsetWidth > window.innerWidth - 8) left = sx - gap - t.offsetWidth;
    let top = sy - t.offsetHeight / 2;
    top = Math.max(8, Math.min(top, window.innerHeight - t.offsetHeight - 8));
    t.style.left = `${Math.max(8, left)}px`;
    t.style.top = `${top}px`;
  }
  function hide() {
    if (active) {
      const g = active.querySelector('.ch-hover, .ch-band');
      if (g) g.style.display = 'none';
      active = null;
    }
    if (tipBox) tipBox.hidden = true;
  }
  function chartAt(target) {
    return target && target.closest ? target.closest('svg[data-tc-chart]') : null;
  }
  document.addEventListener('pointermove', (e) => {
    const svg = chartAt(e.target);
    if (svg) show(svg, nearest(svg, e.clientX));
    else if (active && document.activeElement !== active) hide();
  });
  document.addEventListener('pointerdown', (e) => {
    const svg = chartAt(e.target);
    if (svg) show(svg, nearest(svg, e.clientX));
    else hide();
  });
  document.addEventListener('focusin', (e) => {
    const svg = chartAt(e.target);
    if (svg) show(svg, svg._idx || 0);
  });
  document.addEventListener('focusout', (e) => { if (chartAt(e.target)) hide(); });
  document.addEventListener('keydown', (e) => {
    const svg = chartAt(e.target);
    if (!svg) { if (e.key === 'Escape') hide(); return; }
    const n = chartData(svg).pts.length;
    const i = svg._idx || 0;
    if (e.key === 'ArrowRight') { show(svg, Math.min(n - 1, i + 1)); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { show(svg, Math.max(0, i - 1)); e.preventDefault(); }
    else if (e.key === 'Home') { show(svg, 0); e.preventDefault(); }
    else if (e.key === 'End') { show(svg, n - 1); e.preventDefault(); }
    else if (e.key === 'Escape') hide();
  });
  window.addEventListener('scroll', hide, { passive: true });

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
