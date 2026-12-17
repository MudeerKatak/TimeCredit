/* Cash check: lowest projected balance before an invoice's original due date.
 *
 * 1. Start with current cash minus this early payment.
 * 2. Go day by day from today to the original due date. Subtract each bill on its due date.
 *    Add a customer payment only if it is marked confirmed. Leave out the invoice being paid.
 * 3. Red if the lowest balance is below RM0; amber if it stays at/above RM0 but drops below
 *    the safety buffer; otherwise no warning. It advises only — it never blocks.
 */
window.TC = window.TC || {};

TC.cashCheck = (function () {
  const U = () => TC.util;

  /**
   * opts: { cash, payment, today, endDate, buffer,
   *         events: [{ date, amount, label }]   // amount < 0 for bills, > 0 for confirmed receipts
   * returns { start, lowest, lowestDate, lowestLabel, level, series: [{date, balance}], message }
   */
  function run(opts) {
    const u = U();
    const buffer = Number(opts.buffer) || 0;
    const start = (Number(opts.cash) || 0) - (Number(opts.payment) || 0);
    const days = Math.max(0, u.daysBetween(opts.today, opts.endDate));
    const byDate = {};
    for (const e of opts.events || []) {
      if (e.date < opts.today || e.date > opts.endDate) continue;
      (byDate[e.date] = byDate[e.date] || []).push(e);
    }
    let bal = start;
    let lowest = start;
    let lowestDate = opts.today;
    let lowestLabel = null;
    const series = [];
    for (let i = 0; i <= days; i++) {
      const date = u.addDays(opts.today, i);
      const evs = byDate[date] || [];
      // Money in first, then bills, so a same-day receipt counts before that day's bills.
      evs.filter((e) => e.amount > 0).forEach((e) => { bal += e.amount; });
      let lastBill = null;
      evs.filter((e) => e.amount < 0).forEach((e) => { bal += e.amount; lastBill = e; });
      series.push({ date, balance: Math.round(bal * 100) / 100, events: evs.map((e) => ({ label: e.label, amount: e.amount })) });
      if (bal < lowest) {
        lowest = bal;
        lowestDate = date;
        lowestLabel = lastBill ? lastBill.label : null;
      }
    }
    lowest = Math.round(lowest * 100) / 100;

    let level = 'ok';
    let message = '';
    const when = lowestLabel ? ` when your ${lowestLabel} is due` : '';
    if (lowest < 0) {
      level = 'red';
      message = `Paying early leaves you ${u.fmtRM(-lowest)} short on ${u.fmtDate(lowestDate)}${when}.`;
    } else if (lowest < buffer) {
      level = 'amber';
      message = `Paying early drops your cash to ${u.fmtRM(lowest)} on ${u.fmtDate(lowestDate)}${when}, below your safety buffer of ${u.fmtRM(buffer)}.`;
    } else {
      message = `Your cash stays at or above ${u.fmtRM(lowest)} until ${u.fmtDate(opts.endDate)}.`;
    }
    return { start, lowest, lowestDate, lowestLabel, level, series, message };
  }

  return { run };
})();
