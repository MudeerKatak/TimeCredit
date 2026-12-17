/* TimeCredit business rules — pure functions, no page or storage access.
 *
 *   1,000 credits (TC) = RM1
 *   Credits earned      = amount paid early (RM) × days paid early
 *   Supplier receives   = amount paid − (credits earned ÷ 1,000)
 *   Credits needed      = invoice amount (RM) × extension days
 *   TimeCredit fee      = 8% of (credits needed ÷ 1,000), minimum RM5
 *   Supplier gets       = credits needed − fee (as credits)
 */
window.TC = window.TC || {};

TC.rules = (function () {
  const TC_PER_RM = 1000;
  const FEE_RATE = 0.08;
  const MIN_FEE_RM = 5;

  // Work in sen (integer cents) to avoid floating-point surprises like 0.1 + 0.2.
  const toSen = (rm) => Math.round(Number(rm) * 100);
  const round2 = (n) => Math.round(Number(n) * 100) / 100;

  /** Credits for amount × days, rounded down to whole credits. */
  function creditsFor(amountRM, days) {
    const d = Math.max(0, Math.floor(days));
    return Math.floor((toSen(amountRM) * d) / 100);
  }

  function creditsToRM(credits) {
    return round2(credits / TC_PER_RM);
  }

  /** Early payment: credits earned and what the supplier actually receives (RM). */
  function earlyPayment(amountPaidRM, daysEarly) {
    const earned = creditsFor(amountPaidRM, daysEarly);
    const rewardRM = creditsToRM(earned);
    return {
      credits: earned,
      rewardRM,
      supplierReceivesRM: round2(amountPaidRM - rewardRM),
    };
  }

  /** Extension: credits needed, fee, and what the extending supplier receives. */
  function extension(invoiceAmountRM, days) {
    const needed = creditsFor(invoiceAmountRM, days);
    const valueRM = creditsToRM(needed);
    const feeRM = round2(Math.max(valueRM * FEE_RATE, MIN_FEE_RM));
    const feeCredits = Math.round(feeRM * TC_PER_RM);
    const supplierCredits = Math.max(0, needed - feeCredits);
    return {
      needed,
      valueRM,
      feeRM,
      feeCredits,
      supplierCredits,
      supplierRM: creditsToRM(supplierCredits),
      // Block when the credits are worth RM5 or less (nothing left after the minimum fee).
      aboveMinimum: valueRM > MIN_FEE_RM,
    };
  }

  /**
   * Decide what happens to a "Use credits" (extension) request.
   * input: { hasAgreement, usableCredits, needed, aboveMinimum, days, amountRM,
   *          agreement: { maxDays, maxAmount }, outstandingRM, capRM, onlyOwnCredits }
   * returns { outcome: 'blocked' | 'instant' | 'manual', reasons: [{code, text}] }
   */
  function decideExtension(i) {
    const blocked = [];
    if (!i.hasAgreement) {
      blocked.push({ code: 'no_agreement', text: 'There is no active 12-month agreement with this supplier.' });
    }
    if (!i.aboveMinimum) {
      blocked.push({ code: 'min_fee', text: 'This uses 5,000 TC or fewer, which doesn’t cover the 5,000 TC minimum fee. Choose more days.' });
    }
    if (i.needed > i.usableCredits) {
      if (i.onlyOwnCredits) {
        blocked.push({ code: 'own_credits', text: 'Credits earned from this supplier can only be used with other suppliers.' });
      } else {
        blocked.push({ code: 'not_enough', text: 'You don’t have enough usable credits for this many days.' });
      }
    }
    if (blocked.length) return { outcome: 'blocked', reasons: blocked };

    const reasons = [];
    const a = i.agreement || {};
    if (i.days > a.maxDays) {
      reasons.push({ code: 'over_days', text: `${i.days} days is more than the agreement’s ${a.maxDays} extra days per invoice.` });
    }
    if (i.amountRM > a.maxAmount) {
      reasons.push({ code: 'over_amount', text: 'This invoice is larger than the largest invoice you can extend under the agreement.' });
    }
    if (reasons.length) return { outcome: 'manual', reasons };

    if (i.capRM != null && i.outstandingRM + i.amountRM > i.capRM) {
      return {
        outcome: 'manual',
        reasons: [{ code: 'over_cap', text: 'The supplier’s total extension cap across all SMEs has been reached.' }],
      };
    }
    return { outcome: 'instant', reasons: [] };
  }

  /**
   * Pick credit lots to spend at a supplier: never lots that supplier funded,
   * oldest first. lots: [{id, source, available, date}]
   * returns [{lotId, amount}] or null if not enough.
   */
  function pickLots(lots, supplierId, needed) {
    const usable = lots
      .filter((l) => l.source !== supplierId && l.available > 0)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const picks = [];
    let left = needed;
    for (const l of usable) {
      if (left <= 0) break;
      const take = Math.min(l.available, left);
      picks.push({ lotId: l.id, amount: take });
      left -= take;
    }
    return left > 0 ? null : picks;
  }

  return { TC_PER_RM, FEE_RATE, MIN_FEE_RM, round2, creditsFor, creditsToRM, earlyPayment, extension, decideExtension, pickLots };
})();
