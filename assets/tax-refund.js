/* Korea Tax Refund Calculator — data & engine (ToolShelf tool #9)
   Sources verified 2026-12-22:
   - 「외국인관광객 등에 대한 부가가치세 및 개별소비세 특례규정」 (대통령령, 시행 2026-01-02):
       Art. 6(1)1: goods must leave Korea within 3 months of purchase;
       Art. 6(2): instant refund (즉시환급) only if the single transaction incl. tax is UNDER ₩1,000,000
                  and the traveller's total instant-refund purchases since arrival are ₩5,000,000 or less;
       Art. 6(3): the seller may deduct the operator's NTS-approved fee from the tax;
       Art. 10-4(1): downtown refund electronic sales certificate — single transaction ₩6,000,000 or less;
       Art. 10-2(2): refund counter operator deducts NTS-approved refund/remittance costs.
   - Enforcement Rule Art. 2(1) (재정경제부령, 2024-01-01 amendment): minimum purchase ₩15,000 incl. tax;
     Art. 2(2): tobacco and customs-prohibited goods are excluded.
   - Korea Customs Service press release 2026-04-03: instant refund 1 purchase < ₩1M, total ≤ ₩5M;
     downtown refund 1 purchase ≤ ₩6M; post-departure (airport/port) refund — no purchase cap.
   - Korea Tourism Organization (VisitKorea) "Comprehensive Tax Refund Guide" (2025-10-20):
     instant < ₩1M single / ≤ ₩5M total; downtown ≤ ₩6M; airport ≥ ₩15,000, no upper cap;
     eligibility (non-resident, stays under 6 months; overseas Koreans 2+ years abroad, under 3 months in Korea),
     goods only (not services, not duty-free, not opened/used goods); customs confirmation at departure.
   - Global Tax Free official refund table (merchant.gtfetrs.com/serviceGuide/refund_table, read 2026-12-22):
     80 bands from ₩15,000–₩29,999 (₩1,000) to ₩5,900,000–₩5,999,999 (₩480,000);
     ₩6,000,000 and over: 90% of the VAT, rounded down to the ₩100 unit.
     Other operators (Global Blue, Easy Tax Refund, CubeRefund, etc.) publish their own tables.
   - VAT inside a VAT-inclusive price = price × 10/110 (Korea VAT rate 10%).
   - 조세특례제한법 제107조의3 (cosmetic/plastic surgery medical services refund) ended 2025-12-31;
     not available for procedures supplied from 2026-01-01 (reintroduction bills pending as of Dec 2026).
*/
(function () {
  'use strict';

  var MIN_PURCHASE = 15000;            /* per receipt, VAT included */
  var INSTANT_UNDER = 1000000;         /* single transaction must be strictly under ₩1,000,000 */
  var INSTANT_CAP = 5000000;           /* total instant-refund purchases per trip, ₩5,000,000 or less */
  var DOWNTOWN_MAX = 6000000;          /* per electronic sales certificate, ₩6,000,000 or less */
  var LARGE_THRESHOLD = 6000000;       /* ₩6,000,000 and over → 90% of the VAT */
  var LARGE_SHARE = 0.9;
  var VAT_FRACTION = 10 / 110;         /* VAT inside a tax-inclusive price */
  var MAX_INPUT = 1000000000;          /* ₩1 billion sanity cap for the input */

  /* Global Tax Free official refund table — [band low, band high, refund] all inclusive, KRW */
  var BANDS = [
    [15000, 29999, 1000], [30000, 49999, 2000], [50000, 74999, 3000], [75000, 99999, 5000],
    [100000, 124999, 7000], [125000, 149999, 8000], [150000, 174999, 9000], [175000, 199999, 10000],
    [200000, 224999, 12000], [225000, 249999, 13000], [250000, 274999, 15000], [275000, 299999, 17000],
    [300000, 324999, 19000], [325000, 349999, 21000], [350000, 374999, 23000], [375000, 399999, 25000],
    [400000, 424999, 27000], [425000, 449999, 28000], [450000, 474999, 30000], [475000, 499999, 32000],
    [500000, 549999, 35000], [550000, 599999, 37000], [600000, 649999, 41000], [650000, 699999, 45000],
    [700000, 749999, 50000], [750000, 799999, 53000], [800000, 849999, 57000], [850000, 899999, 60000],
    [900000, 949999, 65000], [950000, 999999, 68000], [1000000, 1099999, 75000], [1100000, 1199999, 80000],
    [1200000, 1299999, 90000], [1300000, 1399999, 95000], [1400000, 1499999, 105000],
    [1500000, 1599999, 110000], [1600000, 1699999, 115000], [1700000, 1799999, 127000],
    [1800000, 1899999, 135000], [1900000, 1999999, 140000], [2000000, 2099999, 150000],
    [2100000, 2199999, 155000], [2200000, 2299999, 160000], [2300000, 2399999, 170000],
    [2400000, 2499999, 177000], [2500000, 2599999, 185000], [2600000, 2699999, 190000],
    [2700000, 2799999, 200000], [2800000, 2899999, 210000], [2900000, 2999999, 215000],
    [3000000, 3099999, 225000], [3100000, 3199999, 230000], [3200000, 3299999, 235000],
    [3300000, 3399999, 240000], [3400000, 3499999, 250000], [3500000, 3599999, 260000],
    [3600000, 3699999, 270000], [3700000, 3799999, 280000], [3800000, 3899999, 285000],
    [3900000, 3999999, 290000], [4000000, 4099999, 300000], [4100000, 4199999, 310000],
    [4200000, 4299999, 315000], [4300000, 4399999, 320000], [4400000, 4499999, 333000],
    [4500000, 4599999, 340000], [4600000, 4699999, 350000], [4700000, 4799999, 360000],
    [4800000, 4899999, 370000], [4900000, 4999999, 380000], [5000000, 5099999, 390000],
    [5100000, 5199999, 400000], [5200000, 5299999, 410000], [5300000, 5399999, 420000],
    [5400000, 5499999, 430000], [5500000, 5599999, 440000], [5600000, 5699999, 450000],
    [5700000, 5799999, 460000], [5800000, 5899999, 470000], [5900000, 5999999, 480000]
  ];

  var METHOD_LABEL = {
    instant: 'Instant in-store refund',
    downtown: 'Downtown refund',
    airport: 'Airport / port refund'
  };
  var METHOD_KO = { instant: '즉시환급', downtown: '도심환급', airport: '사후환급' };

  var PRESETS = [
    { v: 15000, label: '₩15,000 — minimum purchase' },
    { v: 30000, label: '₩30,000 — first band edge' },
    { v: 50000, label: '₩50,000' },
    { v: 75000, label: '₩75,000 — Olive Young haul' },
    { v: 100000, label: '₩100,000 — typical shopping receipt' },
    { v: 300000, label: '₩300,000' },
    { v: 500000, label: '₩500,000' },
    { v: 999999, label: '₩999,999 — last instant-refund receipt' },
    { v: 1000000, label: '₩1,000,000 — instant not allowed (must be under)' },
    { v: 2000000, label: '₩2,000,000 — luxury item' },
    { v: 6000000, label: '₩6,000,000 — 90% of VAT rule' }
  ];

  var DEFAULTS = { total: 100000, method: 'instant', cumulative: 0, purchaseDate: '' };

  /* ---------- formatting helpers ---------- */
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function fmtInt(n) {
    if (!isNum(n)) return '—';
    var r = Math.round(n);
    var s = String(Math.abs(r));
    var out = '';
    while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (r < 0 ? '-' : '') + s + out;
  }
  function fmtWon(n) { return '₩' + fmtInt(n); }
  function trimNum(v, d) {
    if (!isNum(v)) return '—';
    var m = Math.pow(10, d === undefined ? 2 : d);
    var r = Math.round(v * m) / m;
    var s = String(r);
    if (s.indexOf('e') >= 0) return s;
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var parts = s.split('.');
    var intp = parts[0], out = '';
    while (intp.length > 3) { out = ',' + intp.slice(-3) + out; intp = intp.slice(0, -3); }
    return (neg ? '-' : '') + intp + out + (parts[1] ? '.' + parts[1] : '');
  }
  function fmtPct(v, d) { return (isNum(v) ? v.toFixed(d === undefined ? 2 : d) : '—') + '%'; }

  /* ---------- date helpers (no timezone drift: UTC arithmetic on parsed fields) ---------- */
  function parseISO(s) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
    return { y: y, m: mo, d: d };
  }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) {
    var t = [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return t[m - 1];
  }
  function toISO(y, m, d) {
    return String(y) + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
  }
  function dayNumber(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / 86400000); }
  /* purchase date + 3 calendar months, with month-end clamping (31 Jan → 30 Apr) */
  function addMonths(dt, months) {
    var y = dt.y, m = dt.m + months;
    while (m > 12) { m -= 12; y += 1; }
    while (m < 1) { m += 12; y -= 1; }
    var d = Math.min(dt.d, daysInMonth(y, m));
    return { y: y, m: m, d: d };
  }
  function longDate(dt) {
    var names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return dt.d + ' ' + names[dt.m - 1] + ' ' + dt.y;
  }

  /* ---------- core table lookup ---------- */
  function bandIndexFor(total) {
    if (total < MIN_PURCHASE || total >= LARGE_THRESHOLD) return -1;
    var lo = 0, hi = BANDS.length - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1, b = BANDS[mid];
      if (total < b[0]) hi = mid - 1;
      else if (total > b[1]) lo = mid + 1;
      else return mid;
    }
    return -1;
  }
  function refundFor(total) {
    if (!isNum(total) || total < MIN_PURCHASE) return { refund: 0, bandIndex: -1, isLarge: false };
    if (total >= LARGE_THRESHOLD) {
      var vat = total * VAT_FRACTION;
      var r = Math.floor((vat * LARGE_SHARE) / 100) * 100;   /* 90% of VAT, rounded down to ₩100 */
      return { refund: r, bandIndex: -1, isLarge: true };
    }
    var idx = bandIndexFor(total);
    return { refund: idx >= 0 ? BANDS[idx][2] : 0, bandIndex: idx, isLarge: false };
  }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    input = input || {};
    var total = Number(input.total);
    var cumulative = input.cumulative === undefined || input.cumulative === null || input.cumulative === '' ? 0 : Number(input.cumulative);
    var method = (input.method === 'downtown' || input.method === 'airport' || input.method === 'instant') ? input.method : 'instant';
    var purchaseDate = input.purchaseDate ? parseISO(input.purchaseDate) : null;
    var today = input.today ? parseISO(input.today) : null;

    if (!isNum(total) || total <= 0) return { error: 'Enter the receipt total in won (VAT included) — for example 100000.' };
    if (total > MAX_INPUT) return { error: 'That is over ₩1 billion — check the receipt amount.' };
    if (!isNum(cumulative) || cumulative < 0) return { error: 'Instant-refund purchases so far this trip must be ₩0 or more.' };

    var vat = total * VAT_FRACTION;
    var exVat = total - vat;
    var rr = refundFor(total);
    var refund = rr.refund;
    var effectiveRate = total > 0 ? refund / total * 100 : 0;
    var fee = Math.max(0, vat - refund);
    var feePctOfVat = vat > 0 ? fee / vat * 100 : 0;
    var qualified = total >= MIN_PURCHASE;

    /* band details */
    var band = null, nextBand = null, bandTopRate = null;
    if (rr.bandIndex >= 0) {
      var b = BANDS[rr.bandIndex];
      band = { index: rr.bandIndex, lo: b[0], hi: b[1], refund: b[2], number: rr.bandIndex + 1 };
      bandTopRate = b[2] / b[1] * 100;
      if (rr.bandIndex + 1 < BANDS.length) {
        var nb = BANDS[rr.bandIndex + 1];
        nextBand = { lo: nb[0], refund: nb[2], gap: nb[0] - total, gain: nb[2] - b[2] };
      }
    } else if (!qualified) {
      nextBand = { lo: MIN_PURCHASE, refund: BANDS[0][2], gap: MIN_PURCHASE - total, gain: BANDS[0][2] };
    }

    /* cumulative instant-refund allowance (purchase value, not refund value) */
    var instantAfter = cumulative + total;
    var instantRemainingBefore = Math.max(0, INSTANT_CAP - cumulative);
    var instantRemainingAfter = Math.max(0, INSTANT_CAP - instantAfter);
    var instantOverBy = Math.max(0, instantAfter - INSTANT_CAP);

    /* ---------- eligibility for the three methods ---------- */
    var methods = [];
    function pushMethod(key, ok, code, reason, note) {
      methods.push({ key: key, name: METHOD_LABEL[key], ko: METHOD_KO[key], ok: ok, code: code, reason: reason, note: note });
    }
    if (!qualified) {
      var under = 'Under ' + fmtWon(MIN_PURCHASE) + ': a single receipt must be at least ' + fmtWon(MIN_PURCHASE) + ' (VAT included) to qualify for any VAT refund. This receipt does not.';
      pushMethod('instant', false, 'min', under, '');
      pushMethod('downtown', false, 'min', under, '');
      pushMethod('airport', false, 'min', under, '');
    } else {
      /* instant */
      if (total >= INSTANT_UNDER) {
        pushMethod('instant', false, 'instant-per-purchase',
          'A single receipt must be UNDER ' + fmtWon(INSTANT_UNDER) + ' for an instant refund (VAT included) — exactly ' + fmtWon(INSTANT_UNDER) + ' does not qualify. Pay in full and claim it at a downtown counter or the airport instead.',
          '');
      } else if (instantAfter > INSTANT_CAP) {
        pushMethod('instant', false, 'instant-cumulative',
          'This receipt would bring your instant-refund purchases this trip to ' + fmtWon(instantAfter) + ' — over the ' + fmtWon(INSTANT_CAP) + ' cap (counted on purchase value, not refund value). Claim this one at a downtown counter or the airport.',
          '');
      } else {
        pushMethod('instant', true, 'ok',
          'Under ' + fmtWon(INSTANT_UNDER) + ' and your trip total after this receipt is ' + fmtWon(instantAfter) + ' of ' + fmtWon(INSTANT_CAP) + '. Pay the tax-deducted price at the till (passport required).',
          'Instant refund = the store sells at the price with the refund already deducted. The goods still must leave Korea within 3 months and be shown to customs if asked.');
      }
      /* downtown */
      if (total > DOWNTOWN_MAX) {
        pushMethod('downtown', false, 'downtown-cap',
          'A downtown refund is limited to ' + fmtWon(DOWNTOWN_MAX) + ' per electronic sales certificate. Claim this receipt at the airport or port instead.',
          '');
      } else {
        pushMethod('downtown', true, 'ok',
          'One certificate up to ' + fmtWon(DOWNTOWN_MAX) + ' qualifies. You receive the refund before departure against an overseas credit card as security.',
          'You must get customs export confirmation when you leave — if you skip it, the card held as security can be charged for the refund.');
      }
      /* airport / port post-departure */
      pushMethod('airport', true, 'ok',
        'No amount cap on a post-departure refund (' + fmtWon(MIN_PURCHASE) + ' minimum per receipt). Show the unused goods, passport and refund slip to customs at the airport or port, then collect at the counter or kiosk.',
        'Goods must leave Korea within 3 months of purchase. Refunds of ₩75,000 or more at Incheon Airport kiosks (and some random checks) go to a customs officer for an item inspection.');
    }

    var chosen = null;
    methods.forEach(function (m) { if (m.key === method) chosen = m; });

    /* ---------- export deadline ---------- */
    var deadline = null;
    if (purchaseDate) {
      var dl = addMonths(purchaseDate, 3);
      deadline = { iso: toISO(dl.y, dl.m, dl.d), label: longDate(dl) };
      if (today) {
        deadline.expired = dayNumber(today.y, today.m, today.d) > dayNumber(dl.y, dl.m, dl.d);
        deadline.daysLeft = dayNumber(dl.y, dl.m, dl.d) - dayNumber(today.y, today.m, today.d);
      }
    }

    /* ---------- notices ---------- */
    var notices = [];
    if (!qualified) {
      notices.push({ level: 'warn', code: 'under-min', text: 'Under ' + fmtWon(MIN_PURCHASE) + ': no VAT refund for this receipt. The minimum is ' + fmtWon(MIN_PURCHASE) + ' per receipt (VAT included) — buying one item worth ' + fmtWon(nextBand.gap) + ' more would reach the minimum and return about ' + fmtWon(nextBand.refund) + '.' });
    } else if (rr.isLarge) {
      notices.push({ level: 'info', code: 'large-rule', text: 'Receipts of ' + fmtWon(LARGE_THRESHOLD) + ' and over: the refund is 90% of the VAT inside the price (' + fmtWon(vat) + ' × 90% = ' + fmtWon(vat * LARGE_SHARE) + ', rounded down to the ₩100 unit) → ' + fmtWon(refund) + '.' });
    } else {
      notices.push({ level: 'info', code: 'band', text: 'Global Tax Free band #' + band.number + ': ' + fmtWon(band.lo) + '–' + fmtWon(band.hi) + ' → ' + fmtWon(band.refund) + '. That is ' + fmtPct(effectiveRate) + ' of the receipt and ' + fmtPct(vat > 0 ? refund / vat * 100 : 0, 1) + ' of the VAT inside it.' });
    }
    if (qualified && nextBand && nextBand.gap > 0) {
      notices.push({ level: 'info', code: 'next-band', text: 'Next band starts at ' + fmtWon(nextBand.lo) + ': spending ' + fmtWon(nextBand.gap) + ' more on this receipt raises the refund to ' + fmtWon(nextBand.refund) + ' (+' + fmtWon(nextBand.gain) + ').' });
    }
    if (qualified && band && (refund / band.lo * 100) - effectiveRate > 0.5 && (band.hi - total) <= 0.05 * band.hi) {
      notices.push({ level: 'warn', code: 'band-top', text: 'You are near the top of this band: ' + fmtWon(refund) + ' is only ' + fmtPct(effectiveRate) + ' of ' + fmtWon(total) + ', while the bottom of the same band (' + fmtWon(band.lo) + ') gets ' + fmtPct(refund / band.lo * 100) + '.' });
    }
    if (chosen) {
      notices.push({ level: chosen.ok ? 'ok' : 'warn', code: 'method-' + chosen.key + '-' + (chosen.ok ? 'ok' : chosen.code), text: METHOD_LABEL[method] + (chosen.ok ? ' — eligible. ' : ' — not eligible here. ') + chosen.reason });
    }
    if (qualified) {
      var cumText = 'Instant-refund purchases this trip: ' + fmtWon(cumulative) + ' of ' + fmtWon(INSTANT_CAP) + '. ';
      if (total >= INSTANT_UNDER) cumText += 'This receipt cannot use the instant refund (' + fmtWon(total) + ' is not under ' + fmtWon(INSTANT_UNDER) + '), so it does not count against the cap.';
      else if (instantOverBy > 0) cumText += 'Adding this receipt would exceed the cap by ' + fmtWon(instantOverBy) + '.';
      else cumText += 'After this receipt: ' + fmtWon(instantAfter) + ' used, ' + fmtWon(instantRemainingAfter) + ' left.';
      notices.push({ level: instantOverBy > 0 && total < INSTANT_UNDER ? 'warn' : 'info', code: 'cumulative', text: cumText });
    }
    if (cumulative > INSTANT_CAP) {
      notices.push({ level: 'warn', code: 'cumulative-over', text: 'The amount already recorded (' + fmtWon(cumulative) + ') is above the ' + fmtWon(INSTANT_CAP) + ' trip cap — the ₩5,000,000 limit is already used up.' });
    }
    if (refund >= 75000) {
      notices.push({ level: 'info', code: 'customs-check', text: 'Refunds of ₩75,000 or more: at Incheon Airport kiosks (and in random checks) you are sent to a customs officer to show the unused goods, passport and slip before the refund is released.' });
    }
    if (deadline) {
      if (deadline.expired) {
        notices.push({ level: 'warn', code: 'deadline-passed', text: 'The 3-month export window for a purchase on ' + longDate(purchaseDate) + ' ended on ' + deadline.label + ' — as of the as-of date this receipt is past the refund period.' });
      } else {
        notices.push({ level: 'info', code: 'deadline', text: 'Bought ' + longDate(purchaseDate) + ' → take the goods out of Korea by ' + deadline.label + ' (3 calendar months; the refund period in the Special Regulations is 3 months from purchase).' + (isNum(deadline.daysLeft) ? ' ' + deadline.daysLeft + ' day' + (deadline.daysLeft === 1 ? '' : 's') + ' left as of today.' : '') });
      }
    }
    notices.push({ level: 'info', code: 'vat-rule', text: 'The price already includes 10% VAT, so the VAT inside ' + fmtWon(total) + ' is ' + fmtWon(vat) + ' (' + fmtWon(total) + ' × 10/110) — not ' + fmtWon(total * 0.1) + '. The operator keeps ' + fmtWon(fee) + ' (' + fmtPct(feePctOfVat, 1) + ' of the VAT) as its approved handling fee.' });
    notices.push({ level: 'info', code: 'estimate', text: 'Estimate only: refund tables are set per operator with National Tax Service approval. This calculator uses Global Tax Free’s published table (checked 22 Dec 2026); Global Blue, Easy Tax Refund, CubeRefund and others may differ by a few hundred won. The amount printed on your refund slip or kiosk wins.' });
    notices.push({ level: 'info', code: 'cosmetic', text: 'Cosmetic or plastic surgery is NOT eligible for a VAT refund in 2026: the medical-service refund (Restriction of Special Taxation Act Art. 107-3) ended on 31 December 2025. Reintroduction bills are still pending in the National Assembly.' });

    var title = fmtWon(total) + ' receipt → ' + fmtWon(refund) + ' VAT refund' + (qualified ? ' (' + fmtPct(effectiveRate) + ' of receipt · ' + fmtPct(vat > 0 ? refund / vat * 100 : 0, 1) + ' of VAT)' : ' (below the ₩15,000 minimum)');

    return {
      total: total, vat: vat, exVat: exVat, refund: refund, qualified: qualified, isLarge: rr.isLarge,
      effectiveRate: effectiveRate, fee: fee, feePctOfVat: feePctOfVat,
      band: band, nextBand: nextBand, bandTopRate: bandTopRate,
      method: method, chosen: chosen, methods: methods,
      cumulative: cumulative, instantAfter: instantAfter, instantRemainingBefore: instantRemainingBefore,
      instantRemainingAfter: instantRemainingAfter, instantOverBy: instantOverBy,
      purchaseDate: purchaseDate ? toISO(purchaseDate.y, purchaseDate.m, purchaseDate.d) : null,
      deadline: deadline, notices: notices, title: title
    };
  }

  /* ---------- copy summary ---------- */
  function summaryText(r) {
    var L = [];
    L.push('KOREA TAX REFUND CALCULATOR — ToolShelf');
    L.push('Receipt total (VAT incl.): ' + fmtWon(r.total));
    L.push('VAT inside the price (10/110): ' + fmtWon(r.vat));
    L.push('Estimated refund (Global Tax Free table): ' + fmtWon(r.refund) + ' = ' + fmtPct(r.effectiveRate) + ' of the receipt' + (r.qualified ? '' : ' (under the ₩15,000 minimum)'));
    L.push('Operator fee kept: ' + fmtWon(r.fee) + ' (' + fmtPct(r.feePctOfVat, 1) + ' of the VAT)');
    if (r.band) L.push('Band #' + r.band.number + ': ' + fmtWon(r.band.lo) + '–' + fmtWon(r.band.hi) + ' → ' + fmtWon(r.band.refund));
    if (r.isLarge) L.push('₩6,000,000 or more: 90% of the VAT, rounded down to ₩100');
    L.push('Method checked: ' + METHOD_LABEL[r.method] + ' — ' + (r.chosen && r.chosen.ok ? 'eligible' : 'not eligible'));
    L.push('Instant-refund purchases this trip: ' + fmtWon(r.cumulative) + ' of ' + fmtWon(INSTANT_CAP) + (r.total < INSTANT_UNDER ? ' → after this receipt ' + fmtWon(r.instantAfter) + ' used, ' + fmtWon(r.instantRemainingAfter) + ' left' : ''));
    if (r.deadline) L.push('Export deadline: ' + r.deadline.label);
    L.push('Estimate based on Global Tax Free’s published table (checked 2026-12-22); other operators may differ. Source: 100412.github.io/korea-tax-refund-calculator/');
    return L.join('\n');
  }

  /* ---------- inline SVG diagram ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function svgDiagram(r) {
    var VW = 1000, VH = 520;
    var out = [];
    out.push('<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="' + esc('Tax refund diagram: ' + r.title + '. Receipt total split into goods and VAT, VAT split into refund and fee, and effective refund rate by receipt total.') + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">');
    out.push('<defs><linearGradient id="trVat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f4bd8"/><stop offset="1" stop-color="#1e35a8"/></linearGradient></defs>');
    out.push('<rect x="0" y="0" width="' + VW + '" height="' + VH + '" fill="#ffffff"/>');
    out.push('<text x="24" y="30" font-size="18" font-weight="700" fill="#1e293b">' + esc(r.title) + '</text>');
    out.push('<text x="976" y="30" text-anchor="end" font-size="13" fill="#475467">Global Tax Free table · verified 22 Dec 2026</text>');

    /* ---------- left panel: where the money goes ---------- */
    var lx = 24, lw = 420;
    out.push('<text x="' + lx + '" y="76" font-size="13" font-weight="700" fill="#1e293b">WHERE YOUR ' + esc(fmtWon(r.total)) + ' GOES</text>');
    var goodsW = lw * (1 - VAT_FRACTION), vatW = lw * VAT_FRACTION;
    out.push('<text x="' + (lx + lw).toFixed(1) + '" y="82" text-anchor="end" font-size="12" font-weight="700" fill="#1e35a8">' + esc('VAT inside ' + fmtWon(r.vat) + '  (total × 10/110)') + '</text>');
    out.push('<rect x="' + lx + '" y="88" width="' + goodsW.toFixed(1) + '" height="56" rx="8" fill="#c7d2fe" stroke="#2f4bd8" stroke-width="1.2"/>');
    out.push('<rect x="' + (lx + goodsW).toFixed(1) + '" y="88" width="' + vatW.toFixed(1) + '" height="56" rx="8" fill="url(#trVat)"/>');
    out.push('<text x="' + (lx + 10) + '" y="112" font-size="12.5" font-weight="700" fill="#1e35a8">Goods (price ex-VAT)</text>');
    out.push('<text x="' + (lx + 10) + '" y="131" font-size="12.5" fill="#1e35a8">' + esc(fmtWon(r.exVat)) + ' · 90.9%</text>');
    out.push('<text x="' + (lx + lw).toFixed(1) + '" y="160" text-anchor="end" font-size="11" fill="#667085">VAT = 10% of the pre-tax price = 10/110 (9.09%) of the receipt</text>');

    out.push('<text x="' + lx + '" y="196" font-size="13" font-weight="700" fill="#1e293b">OF THAT VAT — YOUR REFUND vs OPERATOR FEE</text>');
    var vatBarW = lw;
    var refundW = r.vat > 0 ? vatBarW * clamp(r.refund / r.vat, 0, 1) : 0;
    var feeW = Math.max(0, vatBarW - refundW);
    out.push('<rect x="' + lx + '" y="208" width="' + vatBarW + '" height="56" rx="8" fill="#eef1f7" stroke="#d0d5dd"/>');
    if (refundW > 0) out.push('<rect x="' + lx + '" y="208" width="' + refundW.toFixed(1) + '" height="56" rx="8" fill="#0b7a55"/>');
    out.push('<text x="' + (lx + 10) + '" y="232" font-size="12.5" font-weight="700" fill="#ffffff" style="' + (refundW < 150 ? 'fill:#085c40;' : '') + 'paint-order:stroke;stroke:#0b7a55;stroke-width:2px">' + esc(r.refund > 0 ? 'REFUND ' + fmtWon(r.refund) : 'NO REFUND (under ₩15,000)') + '</text>');
    out.push('<text x="' + (lx + 10) + '" y="251" font-size="12" fill="#ffffff" style="paint-order:stroke;stroke:#0b7a55;stroke-width:2px">' + esc(r.refund > 0 ? fmtPct(r.vat > 0 ? r.refund / r.vat * 100 : 0, 1) + ' of the VAT' : '') + '</text>');
    if (feeW > 40) out.push('<text x="' + (lx + lw - 8).toFixed(1) + '" y="232" text-anchor="end" font-size="12" font-weight="700" fill="#475467">FEE ' + esc(fmtWon(r.fee)) + '</text>');
    if (feeW > 40) out.push('<text x="' + (lx + lw - 8).toFixed(1) + '" y="251" text-anchor="end" font-size="11.5" fill="#667085">' + esc(fmtPct(r.feePctOfVat, 1) + ' of VAT') + '</text>');

    /* stat boxes */
    var sx = lx, sy = 292, sw = 132, sh = 74, gapx = 12;
    function stat(x, k, v, sub, accent) {
      out.push('<rect x="' + x + '" y="' + sy + '" width="' + sw + '" height="' + sh + '" rx="9" fill="' + (accent ? '#f3f7ff' : '#f8f9fd') + '" stroke="' + (accent ? '#c7d2fe' : '#e4e7ec') + '"/>');
      out.push('<text x="' + (x + 10) + '" y="' + (sy + 19) + '" font-size="10.5" font-weight="700" fill="#667085">' + esc(k) + '</text>');
      out.push('<text x="' + (x + 10) + '" y="' + (sy + 42) + '" font-size="16" font-weight="800" fill="' + (accent ? '#1e35a8' : '#101828') + '">' + esc(v) + '</text>');
      out.push('<text x="' + (x + 10) + '" y="' + (sy + 60) + '" font-size="10.5" fill="#667085">' + esc(sub) + '</text>');
    }
    stat(sx, 'YOUR REFUND', fmtWon(r.refund), r.qualified ? 'estimated (GTF)' : 'below minimum', true);
    stat(sx + sw + gapx, 'EFFECTIVE RATE', fmtPct(r.effectiveRate), 'of the receipt total', false);
    stat(sx + (sw + gapx) * 2, 'VAT INSIDE', fmtWon(r.vat), 'total × 10/110', false);

    out.push('<text x="24" y="400" font-size="12" fill="#475467">' + esc('Net price you actually keep: ' + fmtWon(r.exVat) + ' in goods value + ' + fmtWon(r.refund) + ' back = ' + fmtWon(r.exVat + r.refund) + ' (' + fmtPct((r.exVat + r.refund) / r.total * 100, 1) + ' of the receipt).') + '</text>');
    out.push('<text x="24" y="424" font-size="12" fill="#475467">' + esc('Operator fee: ' + fmtWon(r.fee) + ' — the gap between the VAT in the price and the refund in your hand.') + '</text>');
    out.push('<text x="24" y="470" font-size="11.5" fill="#667085">' + esc('Refund table: Global Tax Free (80 bands, ₩15,000–₩5,999,999) + 90% of VAT at ₩6,000,000 and over.') + '</text>');
    out.push('<text x="24" y="490" font-size="11.5" fill="#667085">' + esc('Other operators (Global Blue, Easy Tax Refund, CubeRefund) publish their own tables; your refund slip is the final figure.') + '</text>');

    /* ---------- right panel: effective refund rate by receipt total (log x) ---------- */
    var cx0 = 560, cx1 = 956, cy0 = 104, cy1 = 412;
    var minT = 15000, maxT = 10000000, yMax = 8.5;
    function logx(t) { return cx0 + (Math.log(Math.max(t, minT)) - Math.log(minT)) / (Math.log(maxT) - Math.log(minT)) * (cx1 - cx0); }
    function rateY(p) { return cy1 - clamp(p, 0, yMax) / yMax * (cy1 - cy0); }
    out.push('<text x="' + cx0 + '" y="78" font-size="13" font-weight="700" fill="#1e293b">EFFECTIVE REFUND RATE BY RECEIPT TOTAL</text>');
    out.push('<text x="' + cx0 + '" y="94" font-size="11" fill="#667085">log scale · refund ÷ receipt total</text>');
    /* grid */
    [2, 4, 6, 8].forEach(function (p) {
      var y = rateY(p);
      out.push('<line x1="' + cx0 + '" y1="' + y.toFixed(1) + '" x2="' + cx1 + '" y2="' + y.toFixed(1) + '" stroke="#e4e7ec" stroke-width="1"/>');
      out.push('<text x="' + (cx0 - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#667085">' + p + '%</text>');
    });
    [15000, 50000, 100000, 500000, 1000000, 6000000, 10000000].forEach(function (t) {
      var x = logx(t);
      out.push('<line x1="' + x.toFixed(1) + '" y1="' + cy0 + '" x2="' + x.toFixed(1) + '" y2="' + cy1 + '" stroke="#f1f3f9" stroke-width="1"/>');
      var lbl = t >= 1000000 ? (t / 1000000) + 'M' : (t >= 1000 ? (t / 1000) + 'k' : t);
      out.push('<text x="' + x.toFixed(1) + '" y="' + (cy1 + 15) + '" text-anchor="middle" font-size="10.5" fill="#667085">₩' + lbl + '</text>');
    });
    out.push('<line x1="' + cx0 + '" y1="' + cy1 + '" x2="' + cx1 + '" y2="' + cy1 + '" stroke="#98a2b3" stroke-width="1.2"/>');
    out.push('<line x1="' + cx0 + '" y1="' + cy0 + '" x2="' + cx0 + '" y2="' + cy1 + '" stroke="#98a2b3" stroke-width="1.2"/>');
    /* sawtooth: each band runs from its bottom (higher rate) to its top (lower rate) */
    var pts = [];
    BANDS.forEach(function (b) {
      pts.push([logx(b[0]), rateY(b[2] / b[0] * 100)]);
      pts.push([logx(b[1]), rateY(b[2] / b[1] * 100)]);
    });
    out.push('<polyline fill="none" stroke="#2f4bd8" stroke-width="1.6" points="' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '"/>');
    /* 6M+ line at 8.18% */
    out.push('<line x1="' + logx(6000000).toFixed(1) + '" y1="' + rateY(8.1818).toFixed(1) + '" x2="' + cx1 + '" y2="' + rateY(8.1818).toFixed(1) + '" stroke="#0b7a55" stroke-width="2.4"/>');
    out.push('<text x="' + (cx1 - 4) + '" y="' + (rateY(8.1818) - 8).toFixed(1) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="#0b7a55">₩6M+: 90% of VAT = 8.18%</text>');
    /* current receipt marker */
    var markX = logx(r.total), markY = rateY(r.effectiveRate);
    out.push('<line x1="' + markX.toFixed(1) + '" y1="' + cy0 + '" x2="' + markX.toFixed(1) + '" y2="' + cy1 + '" stroke="#b45309" stroke-width="1.4" stroke-dasharray="4 4"/>');
    out.push('<circle cx="' + markX.toFixed(1) + '" cy="' + markY.toFixed(1) + '" r="6" fill="#b45309" stroke="#ffffff" stroke-width="2"/>');
    var tag = fmtWon(r.total) + ' → ' + fmtWon(r.refund) + ' (' + fmtPct(r.effectiveRate) + ')';
    var tagW = Math.min(330, 8 + tag.length * 6.4);
    var tagX = clamp(markX - tagW / 2, cx0, cx1 - tagW);
    var tagY = Math.max(cy0 + 4, markY - 36);
    out.push('<rect x="' + tagX.toFixed(1) + '" y="' + tagY.toFixed(1) + '" width="' + tagW.toFixed(1) + '" height="22" rx="6" fill="#fff7ec" stroke="#f3d29a"/>');
    out.push('<text x="' + (tagX + tagW / 2).toFixed(1) + '" y="' + (tagY + 15).toFixed(1) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="#8a4b08">' + esc(tag) + '</text>');
    out.push('<text x="' + cx0 + '" y="442" font-size="10.5" fill="#475467">' + esc('Each band pays a fixed won amount, so the rate slides down') + '</text>');
    out.push('<text x="' + cx0 + '" y="457" font-size="10.5" fill="#475467">' + esc('inside a band and jumps at the next band edge. Example:') + '</text>');
    out.push('<text x="' + cx0 + '" y="472" font-size="10.5" fill="#475467">' + esc('₩29,999 → ₩1,000 (3.3%), ₩30,000 → ₩2,000 (6.7%). Min ₩15,000.') + '</text>');

    out.push('</svg>');
    return out.join('');
  }

  window.TaxRefund = {
    MIN_PURCHASE: MIN_PURCHASE, INSTANT_UNDER: INSTANT_UNDER, INSTANT_CAP: INSTANT_CAP,
    DOWNTOWN_MAX: DOWNTOWN_MAX, LARGE_THRESHOLD: LARGE_THRESHOLD, LARGE_SHARE: LARGE_SHARE,
    VAT_FRACTION: VAT_FRACTION, BANDS: BANDS, METHOD_LABEL: METHOD_LABEL, METHOD_KO: METHOD_KO,
    PRESETS: PRESETS, DEFAULTS: DEFAULTS,
    calculate: calculate, refundFor: refundFor, bandIndexFor: bandIndexFor,
    summaryText: summaryText, svgDiagram: svgDiagram,
    addMonths: addMonths, parseISO: parseISO, toISO: toISO, longDate: longDate, daysInMonth: daysInMonth,
    fmt: { fmtInt: fmtInt, fmtWon: fmtWon, trimNum: trimNum, fmtPct: fmtPct, isNum: isNum }
  };
})();
