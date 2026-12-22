/* Korea Jeonse ↔ Monthly Rent (Wolse) Converter — data & engine (ToolShelf tool #8)
   Sources verified 2026-12-22:
   - Housing Lease Protection Act (주택임대차보호법), Act No. 21065, in force 2026-01-02:
     Article 7-2 (Limits on computation rates in cases of conversion into monthly rents):
     when a deposit is fully or partially converted into a monthly rent, the monthly rent may not exceed
     the converted amount multiplied by the lower of (1) a rate set by Presidential Decree (considering
     bank lending rates and regional conditions) and (2) the Bank of Korea base rate plus the rate set
     by Presidential Decree. Article 7(2): an increase request may not exceed 1/20 (5%) of the agreed
     rent or deposit (local ordinance may set a lower cap within 5%). Article 10: an agreement against
     the Act that is unfavourable to the tenant is void. Article 10-2: the tenant may claim back rent
     paid above the Article 7 or 7-2 rate.
   - Enforcement Decree of the Housing Lease Protection Act (주택임대차보호법 시행령),
     Presidential Decree No. 36423, in force 2026-07-01:
     Article 9 (Computation ratio in conversion into monthly rent): (1) “ratio prescribed by
     Presidential Decree” in Article 7-2(1) means 10 percent per annum; (2) “interest rate prescribed
     by Presidential Decree” in Article 7-2(2) means 2 percent per annum (amended 2016-11-29,
     2020-09-29).
   - Bank of Korea base rate (한국은행 기준금리): changed to 3.25% on 2026-11-26 (previous: 3.00% on
     2026-08-27; 2.75% on 2026-07-16; 2.50% on 2025-05-29). Source: Bank of Korea base-rate history
     and Korea Real Estate Board / LH rental dispute mediation calculator rate table.
     With base 3.25%: cap = min(10%, 3.25% + 2%) = 5.25%.
   - Ministry of Land, Infrastructure and Transport (2020-07-30 Q&A; 주택임대차보호법 해설집):
     a jeonse→wolse conversion at renewal needs the tenant's consent; when agreed, Article 7-2 still
     applies. Article 7-2 applies to deposit-to-monthly-rent conversions of housing.
   - Commercial Building Lease Protection Act (상가건물 임대차보호법) Article 12 and Enforcement Decree
     Article 5: a different cap — the lower of 12% per annum and 4.5 × the BOK base rate.
   - Enforcement Decree Article 8: an increase request under Article 7(1) may not exceed 1/20 (5%).
   - Ministry of Government Legislation interpretation 20-0683 (2021-03-03): the applicable conversion
     rate is determined by the date of the renewal contract converting the deposit, not the lease
     start date.
*/
(function () {
  'use strict';

  var MARGIN_PCT = 2;      /* Enforcement Decree Article 9(2) */
  var FLAT_CAP_PCT = 10;   /* Enforcement Decree Article 9(1) */
  var RENEWAL_CAP_PCT = 5; /* Housing Lease Protection Act Article 7(2): 1/20 */
  var COMMERCIAL_FLAT = 12;      /* Commercial Building Lease Protection Act Decree Art. 5(1) */
  var COMMERCIAL_MULT = 4.5;     /* Commercial Building Lease Protection Act Decree Art. 5(2) */

  var BASE_RATES = [
    { date: '2026-11-26', iso: '2026-11-26', rate: 3.25, label: '3.25% — effective Nov 26, 2026 (current)' },
    { date: '2026-08-27', iso: '2026-08-27', rate: 3.00, label: '3.00% — effective Aug 27, 2026' },
    { date: '2026-07-16', iso: '2026-07-16', rate: 2.75, label: '2.75% — effective Jul 16, 2026' },
    { date: '2025-05-29', iso: '2025-05-29', rate: 2.50, label: '2.50% — effective May 29, 2025' }
  ];
  var CURRENT_BASE = BASE_RATES[0];

  var DEFAULTS = {
    mode: 'toRent',
    rateMode: 'cap',      /* 'cap' | 'customRate' */
    baseIdx: 0,           /* index into BASE_RATES, or -1 for manual */
    baseManual: 3.25,
    customRate: 5.25,
    dep: 20000, existingRent: 0,
    dep2: 10000, rent2: 87.5,
    curDep: 30000, curRent: 0, newDep: 20000, newRent: 50
  };

  /* ---------- helpers ---------- */
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function trimNum(v, d) {
    if (!isNum(v)) return '—';
    var m = Math.pow(10, d === undefined ? 2 : d);
    return String(Math.round(v * m) / m);
  }
  function fmtInt(n) {
    if (!isNum(n)) return '—';
    var r = Math.round(n);
    var s = String(Math.abs(r));
    var out = '';
    while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (r < 0 ? '-' : '') + s + out;
  }
  function wonFromManwon(manwon) { return Math.round(manwon * 10000); }
  function fmtWonFromManwon(manwon) { return '₩' + fmtInt(wonFromManwon(manwon)); }
  /* 만원 amount to a Korean reading such as "2억 1,000만" / "87.5만" */
  function koManwon(manwon) {
    if (!isNum(manwon)) return '—';
    var neg = manwon < 0; manwon = Math.abs(manwon);
    var eok = Math.floor(manwon / 10000 + 1e-9);
    var rest = Math.round((manwon - eok * 10000) * 100) / 100;
    var out;
    if (eok > 0 && rest > 0) out = eok + '억 ' + trimNum(rest, 2) + '만';
    else if (eok > 0) out = eok + '억';
    else out = trimNum(rest, 2) + '만';
    return (neg ? '-' : '') + out;
  }
  function capOf(baseRate) { return Math.min(FLAT_CAP_PCT, baseRate + MARGIN_PCT); }
  function pct2(v) { return (Math.round(v * 100) / 100).toFixed(2) + '%'; }
  function prettyDate(iso) {
    if (!iso || iso === 'manual entry') return iso || '—';
    var p = String(iso).split('-');
    if (p.length !== 3) return iso;
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var mi = parseInt(p[1], 10) - 1;
    if (!months[mi]) return iso;
    return months[mi] + ' ' + parseInt(p[2], 10) + ', ' + p[0];
  }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    input = input || {};
    var mode = ['toRent', 'toDeposit', 'check'].indexOf(input.mode) >= 0 ? input.mode : 'toRent';
    var rateMode = input.rateMode === 'customRate' ? 'customRate' : 'cap';
    var baseIdx = Number(input.baseIdx);
    var baseRate = baseIdx >= 0 && baseIdx < BASE_RATES.length ? BASE_RATES[baseIdx].rate : Number(input.baseManual);
    var baseDate = baseIdx >= 0 && baseIdx < BASE_RATES.length ? BASE_RATES[baseIdx].date : 'manual entry';
    if (!isNum(baseRate) || baseRate < 0 || baseRate > 20) {
      return { error: 'Enter the Bank of Korea base rate between 0% and 20% (3.25% from Nov 26, 2026).' };
    }
    var capPct = capOf(baseRate);
    var customRate = Number(input.customRate);
    if (rateMode === 'customRate' && (!isNum(customRate) || customRate <= 0 || customRate > 30)) {
      return { error: 'Enter a custom conversion rate greater than 0% and at most 30% per year.' };
    }
    var ratePct = rateMode === 'customRate' ? customRate : capPct;
    var customAboveCap = rateMode === 'customRate' && ratePct > capPct + 1e-9;
    var customBelowCap = rateMode === 'customRate' && ratePct < capPct - 1e-9;

    var r = {
      mode: mode, rateMode: rateMode, baseRate: baseRate, baseDate: baseDate, baseIdx: baseIdx,
      capPct: capPct, ratePct: ratePct, customAboveCap: customAboveCap, customBelowCap: customBelowCap,
      renewalCapPct: RENEWAL_CAP_PCT
    };

    function checkAmount(v, name) {
      if (!isNum(v) || v < 0) return name + ' must be 0 or greater (in 만원, 10,000 KRW).';
      if (v > 10000000) return name + ' is too large — enter amounts in 만원 (e.g. 30000 for ₩300,000,000).';
      return null;
    }

    if (mode === 'toRent') {
      var dep = Number(input.dep), existing = Number(input.existingRent) || 0;
      var e1 = checkAmount(dep, 'The deposit to convert'); if (e1) return { error: e1 };
      var e2 = checkAmount(existing, 'Existing monthly rent'); if (e2) return { error: e2 };
      if (dep <= 0) return { error: 'Enter the amount of deposit you want to convert to monthly rent (greater than 0).' };
      var monthlyOnDeposit = dep * ratePct / 100 / 12;
      var capMonthlyOnDeposit = dep * capPct / 100 / 12;
      var monthly = monthlyOnDeposit + existing;
      var capMonthly = capMonthlyOnDeposit + existing;
      r.deposit = dep; r.existingRent = existing;
      r.monthlyOnDeposit = monthlyOnDeposit; r.monthly = monthly;
      r.capMonthlyOnDeposit = capMonthlyOnDeposit; r.capMonthly = capMonthly;
      r.annualMonthly = monthly * 12;
      r.perTenMillion = 1000 * ratePct / 100 / 12;     /* monthly rent per ₩10,000,000 converted */
      r.markerRate = ratePct;
      r.markerLabel = rateMode === 'customRate' ? 'your rate ' + pct2(ratePct) : 'statutory cap ' + pct2(capPct);
      r.headline = { v: fmtWonFromManwon(monthly) + ' / month', capV: pct2(capPct) + ' p.a.' };
    } else if (mode === 'toDeposit') {
      var dep2 = Number(input.dep2), rent2 = Number(input.rent2);
      var e3 = checkAmount(dep2, 'The deposit'); if (e3) return { error: e3 };
      var e4 = checkAmount(rent2, 'Monthly rent'); if (e4) return { error: e4 };
      if (dep2 <= 0 && rent2 <= 0) return { error: 'Enter a deposit or a monthly rent (or both).' };
      var annual = rent2 * 12;
      var monthlyPortionDeposit = annual / (ratePct / 100);
      var equivalent = dep2 + monthlyPortionDeposit;
      var capPortionDeposit = annual / (capPct / 100);
      r.deposit2 = dep2; r.rent2 = rent2; r.annualRent = annual;
      r.monthlyPortionDeposit = monthlyPortionDeposit; r.equivalentDeposit = equivalent;
      r.capEquivalentDeposit = dep2 + capPortionDeposit;
      r.depositPer100kMonthly = 100 / (ratePct / 100) * 1;   /* 만원 of deposit per ₩100,000 (10만원) monthly: 10 / (rate/100) 만원 */
      r.per100kDepositManwon = 10 * 12 / (ratePct / 100);   /* ₩100,000 monthly = 10만원/month × 12 ÷ rate */
      r.markerRate = ratePct;
      r.markerLabel = rateMode === 'customRate' ? 'your rate ' + pct2(ratePct) : 'statutory cap ' + pct2(capPct);
      r.headline = { v: fmtWonFromManwon(equivalent), capV: fmtWonFromManwon(annual) + ' / yr' };
    } else {
      var curDep = Number(input.curDep), curRent = Number(input.curRent) || 0;
      var newDep = Number(input.newDep), newRent = Number(input.newRent) || 0;
      var e5 = checkAmount(curDep, 'Current deposit'); if (e5) return { error: e5 };
      var e6 = checkAmount(curRent, 'Current monthly rent'); if (e6) return { error: e6 };
      var e7 = checkAmount(newDep, 'Proposed deposit'); if (e7) return { error: e7 };
      var e8 = checkAmount(newRent, 'Proposed monthly rent'); if (e8) return { error: e8 };
      if (curDep <= 0) return { error: 'Enter the current deposit (greater than 0).' };
      var dDep = curDep - newDep;                 /* positive when deposit is reduced */
      var dRent = newRent - curRent;              /* positive when monthly rent rises */
      if (Math.abs(dDep) < 1e-9) return { error: 'The deposit is unchanged — this is not a deposit-to-rent conversion. Change the deposit to calculate a conversion rate.' };
      var impliedPct = dRent * 12 / dDep * 100;
      r.curDep = curDep; r.curRent = curRent; r.newDep = newDep; r.newRent = newRent;
      r.depositChange = dDep; r.rentChange = dRent;
      r.impliedPct = impliedPct;
      r.depositReduced = dDep > 0;
      r.markerRate = impliedPct;
      r.markerLabel = 'offer ' + pct2(impliedPct);
      if (dDep > 0) {
        var capIncrease = dDep * capPct / 100 / 12;        /* 만원 / month */
        var capNewRent = curRent + capIncrease;
        var excess = newRent - capNewRent;                  /* positive = over the cap */
        r.capIncreaseMonthly = capIncrease; r.capNewRent = capNewRent;
        r.excessMonthly = excess; r.annualExcess = excess * 12;
        r.withinCap = excess <= 0.001;
        r.headline = { v: pct2(impliedPct), capV: fmtWonFromManwon(capNewRent) + ' / month' };
      } else {
        /* deposit increases (and usually monthly rent falls) — cap not directly applicable */
        var extraDep = -dDep;
        var reductionAtCap = extraDep * capPct / 100 / 12;
        var actualReduction = -dRent;
        r.extraDeposit = extraDep;
        r.reductionAtCap = reductionAtCap;
        r.actualReduction = actualReduction;
        r.withinCap = null;
        r.headline = { v: pct2(Math.abs(impliedPct)), capV: fmtWonFromManwon(Math.max(0, curRent - reductionAtCap)) + ' / month at cap' };
      }
    }

    /* ---------- notices ---------- */
    var notices = [];
    notices.push({
      level: 'info', code: 'cap-info',
      text: 'Statutory cap: min(10% flat, Bank of Korea base rate ' + pct2(baseRate) + ' + 2%) = ' + pct2(capPct) + ' per year' +
        (baseDate === 'manual entry' ? ' (base rate entered manually)' : ' — base rate effective ' + baseDate + '.') +
        ' Housing Lease Protection Act Art. 7-2; Enforcement Decree Art. 9.'
    });
    if (rateMode === 'customRate') {
      if (customAboveCap) {
        notices.push({
          level: 'warn', code: 'custom-above-cap',
          text: 'Your custom rate ' + pct2(ratePct) + ' is above the statutory cap of ' + pct2(capPct) + '. For a housing lease conversion covered by Article 7-2 an agreement above the cap that is unfavourable to the tenant has no effect (Art. 10), and the tenant can claim back the excess (Art. 10-2). The figures below are calculated at your rate so you can see the difference.'
        });
      } else if (customBelowCap) {
        notices.push({
          level: 'ok', code: 'custom-below-cap',
          text: 'Your custom rate ' + pct2(ratePct) + ' is below the statutory cap of ' + pct2(capPct) + ' — a lower rate is allowed by agreement.'
        });
      } else {
        notices.push({ level: 'info', code: 'custom-equals-cap', text: 'Your custom rate equals the statutory cap (' + pct2(capPct) + ').' });
      }
    }
    if (baseIdx >= 0 && baseIdx !== 0) {
      notices.push({ level: 'info', code: 'old-base', text: 'You selected a base rate from ' + baseDate + ' (' + pct2(baseRate) + ' → cap ' + pct2(capPct) + '). The rate that applies is the one in force when the conversion is made — check the base rate on your contract date. The current rate (effective Nov 26, 2026) is 3.25% → cap 5.25%.' });
    }

    if (mode === 'toRent') {
      notices.push({
        level: 'info', code: 'toRent-result',
        text: 'Converting ' + fmtWonFromManwon(r.deposit) + ' of deposit at ' + pct2(ratePct) + ' a year gives a monthly rent of ' + fmtWonFromManwon(r.monthlyOnDeposit) + ' (plus ' + fmtWonFromManwon(r.existingRent) + ' existing rent = ' + fmtWonFromManwon(r.monthly) + '). The cap applies to the amount actually converted — not to the whole original deposit.'
      });
      if (rateMode === 'customRate' && r.capMonthly < r.monthly) {
        notices.push({ level: 'warn', code: 'over-cap-monthly', text: 'At the statutory cap (' + pct2(capPct) + ') the monthly rent on this converted deposit would be at most ' + fmtWonFromManwon(r.capMonthly) + ' — the custom rate adds ' + fmtWonFromManwon(r.monthly - r.capMonthly) + ' a month (' + fmtWonFromManwon((r.monthly - r.capMonthly) * 12) + ' a year).' });
      }
      notices.push({ level: 'info', code: 'management-fee', text: 'Management fees (관리비) are not rent. Take them out of any monthly payment before comparing or converting.' });
    } else if (mode === 'toDeposit') {
      notices.push({
        level: 'info', code: 'toDeposit-result',
        text: 'Equivalent jeonse deposit = deposit + (monthly rent × 12 ÷ rate) = ' + fmtWonFromManwon(r.deposit2) + ' + (' + fmtWonFromManwon(r.rent2) + ' × 12 ÷ ' + pct2(ratePct) + ') = ' + fmtWonFromManwon(r.equivalentDeposit) + '.'
      });
      if (rateMode === 'customRate' && r.equivalentDeposit < r.capEquivalentDeposit) {
        notices.push({ level: 'info', code: 'equiv-cap', text: 'At the statutory cap (' + pct2(capPct) + ') the same monthly rent is worth ' + fmtWonFromManwon(r.capEquivalentDeposit) + ' of deposit — a higher rate makes the rent look cheaper in deposit terms.' });
      }
      notices.push({ level: 'info', code: 'equiv-caveat', text: 'An equivalent deposit is a comparison figure, not a guaranteed exchange rate. Use it to compare offers, not to insist on a particular deposit.' });
    } else {
      if (r.depositReduced) {
        if (r.withinCap) {
          notices.push({
            level: 'ok', code: 'within-cap',
            text: 'Within the statutory cap: your offer converts ' + fmtWonFromManwon(r.depositChange) + ' of deposit into ' + fmtWonFromManwon(r.rentChange) + ' of monthly rent — an implied rate of ' + pct2(r.impliedPct) + ', below the ' + pct2(capPct) + ' cap. The cap would allow up to ' + fmtWonFromManwon(r.capNewRent) + ' a month; your offer is ' + fmtWonFromManwon(-r.excessMonthly) + ' a month lower.'
          });
        } else {
          notices.push({
            level: 'warn', code: 'over-cap',
            text: 'Above the statutory cap: your offer converts ' + fmtWonFromManwon(r.depositChange) + ' of deposit into ' + fmtWonFromManwon(r.rentChange) + ' of monthly rent — an implied rate of ' + pct2(r.impliedPct) + ', above the ' + pct2(capPct) + ' cap. The §7-2 ceiling is ' + fmtWonFromManwon(r.capNewRent) + ' a month; the offer is ' + fmtWonFromManwon(r.excessMonthly) + ' a month (' + fmtWonFromManwon(r.annualExcess) + ' a year) above it.'
          });
        }
        if (r.rentChange < 0) {
          notices.push({ level: 'info', code: 'odd-direction', text: 'The deposit goes down but the monthly rent also goes down — check the numbers: this is not a normal deposit-to-rent conversion.' });
        }
      } else {
        notices.push({
          level: 'info', code: 'deposit-up',
          text: 'You are adding ' + fmtWonFromManwon(r.extraDeposit) + ' of deposit and the monthly rent changes by ' + fmtWonFromManwon(r.rentChange) + ' — an implied rate of ' + pct2(Math.abs(r.impliedPct)) + ' per year. The statutory cap is written for turning deposit INTO monthly rent; when a tenant pays more deposit to lower the rent, use this rate to compare: ' + pct2(capPct) + ' would reduce the rent by ' + fmtWonFromManwon(r.reductionAtCap) + ' a month, and your offer reduces it by ' + fmtWonFromManwon(Math.max(0, r.actualReduction)) + '.'
        });
      }
      notices.push({ level: 'info', code: 'renewal-5', text: 'Renewal increase limits and rent-conversion rate limits are separate legal rules. On a renewal under the tenant’s renewal right, an increase request is capped at 5% of the agreed rent/deposit (Art. 7(2)) — the 5% renewal cap does not replace the statutory conversion cap and the two are not added together.' });
      notices.push({ level: 'info', code: 'consent', text: 'Turning an existing jeonse renewal into wolse needs the tenant’s agreement (MOLIT, 2020). When both sides agree, Article 7-2 still limits the converted deposit. Exclude management fees (관리비) from all rent figures.' });
    }
    notices.push({ level: 'info', code: 'scope', text: 'This applies to housing (주택) under the Housing Lease Protection Act. Commercial buildings follow the Commercial Building Lease Protection Act: the lower of 12% and 4.5 × the base rate (' + trimNum(Math.min(COMMERCIAL_FLAT, COMMERCIAL_MULT * baseRate), 2) + '% at ' + pct2(baseRate) + '). Whether an officetel counts as housing depends on its use — check before relying on this cap.' });
    notices.push({ level: 'info', code: 'not-universal-cap', text: 'The conversion cap is not a universal ceiling on market rent or every new lease. It governs cases where a deposit is converted into a monthly rent; its application to a brand-new lease can be disputed — get advice for a specific contract.' });

    r.notices = notices;

    /* ---------- comparison cards ---------- */
    var cards = [];
    if (mode === 'toRent') {
      cards.push({ k: 'Rate used', t: rateMode === 'customRate' ? 'Your custom rate' : 'Statutory cap', v: pct2(ratePct) + ' p.a.', f: 'min(10%, ' + pct2(baseRate) + ' + 2%) = ' + pct2(capPct), best: rateMode !== 'customRate' });
      cards.push({ k: 'Monthly rent', t: 'On ' + fmtWonFromManwon(r.deposit) + ' converted', v: fmtWonFromManwon(r.monthly), f: fmtWonFromManwon(r.monthlyOnDeposit) + ' converted + ' + fmtWonFromManwon(r.existingRent) + ' existing rent', best: true });
      cards.push({ k: 'Annual rent', t: 'Converted at this rate', v: fmtWonFromManwon(r.annualMonthly), f: '12 × monthly rent', best: false });
      cards.push({ k: 'Per ₩10,000,000', t: 'Deposit converted', v: fmtWonFromManwon(r.perTenMillion) + ' / mo', f: 'for every ₩10,000,000 (1,000만원) converted', best: false });
    } else if (mode === 'toDeposit') {
      cards.push({ k: 'Rate used', t: rateMode === 'customRate' ? 'Your custom rate' : 'Statutory cap', v: pct2(ratePct) + ' p.a.', f: 'min(10%, ' + pct2(baseRate) + ' + 2%) = ' + pct2(capPct), best: rateMode !== 'customRate' });
      cards.push({ k: 'Equivalent jeonse', t: 'Deposit + monthly rent converted', v: fmtWonFromManwon(r.equivalentDeposit), f: trimNum(r.deposit2, 0) + '만원 deposit + ' + koManwon(r.monthlyPortionDeposit) + ' from the rent', best: true });
      cards.push({ k: 'Annual rent', t: 'Monthly rent × 12', v: fmtWonFromManwon(r.annualRent), f: 'the part converted to deposit: ' + fmtWonFromManwon(r.monthlyPortionDeposit), best: false });
      cards.push({ k: 'Per ₩100,000 rent', t: 'Deposit equivalent', v: fmtWonFromManwon(r.per100kDepositManwon), f: 'each ₩100,000 of monthly rent = this much deposit at ' + pct2(ratePct), best: false });
    } else {
      cards.push({ k: 'Statutory cap', t: 'Bank of Korea base rate + 2%', v: pct2(capPct) + ' p.a.', f: 'base ' + pct2(baseRate) + ' + 2% · flat 10% ceiling', best: false });
      cards.push({ k: 'Your offer', t: 'Implied conversion rate', v: pct2(Math.abs(r.impliedPct)), f: fmtWonFromManwon(Math.abs(r.depositChange)) + ' deposit ↔ ' + fmtWonFromManwon(Math.abs(r.rentChange)) + ' monthly', best: true });
      if (r.depositReduced) {
        cards.push({ k: 'Maximum at cap', t: 'Monthly rent allowed', v: fmtWonFromManwon(r.capNewRent), f: 'existing ' + fmtWonFromManwon(r.curRent) + ' + ' + fmtWonFromManwon(r.capIncreaseMonthly) + ' at ' + pct2(capPct), best: false });
        cards.push({ k: r.withinCap ? 'Headroom' : 'Over the cap', t: r.withinCap ? 'Below the ceiling' : 'Above the ceiling', v: fmtWonFromManwon(Math.abs(r.excessMonthly)) + ' / mo', f: r.withinCap ? 'up to this much more monthly rent would stay inside the cap' : 'also ' + fmtWonFromManwon(Math.abs(r.annualExcess)) + ' a year', best: false });
      } else {
        cards.push({ k: 'Rent reduction at cap', t: 'If the cap rate applied', v: fmtWonFromManwon(r.reductionAtCap), f: 'on ' + fmtWonFromManwon(r.extraDeposit) + ' extra deposit', best: false });
        cards.push({ k: 'Your reduction', t: 'Actual monthly change', v: fmtWonFromManwon(Math.abs(r.rentChange)), f: Math.abs(r.impliedPct) >= capPct ? 'at or above the cap rate' : 'below the cap rate', best: false });
      }
    }
    r.cards = cards;
    return r;
  }

  /* ---------- copy summary ---------- */
  function summaryText(r) {
    var L = [];
    L.push('KOREA JEONSE ↔ MONTHLY RENT — ToolShelf');
    L.push('BOK base rate ' + trimNum(r.baseRate, 2) + '% (' + r.baseDate + ') + 2% → statutory cap min(10%, base + 2%) = ' + trimNum(r.capPct, 2) + '% per year');
    L.push('Rate used: ' + trimNum(r.ratePct, 2) + '% (' + (r.rateMode === 'customRate' ? 'custom' : 'statutory cap') + ')');
    if (r.mode === 'toRent') {
      L.push('Deposit converted: ' + fmtWonFromManwon(r.deposit) + ' (' + koManwon(r.deposit) + ')');
      L.push('Maximum monthly rent: ' + fmtWonFromManwon(r.monthly) + ' / month (' + fmtWonFromManwon(r.monthlyOnDeposit) + ' on the converted deposit + existing ' + fmtWonFromManwon(r.existingRent) + ')');
      L.push('Annual: ' + fmtWonFromManwon(r.annualMonthly) + ' · per ₩10,000,000: ' + fmtWonFromManwon(r.perTenMillion) + ' / month');
      L.push('Formula: deposit × rate ÷ 12 = monthly rent cap');
    } else if (r.mode === 'toDeposit') {
      L.push('Deposit ' + fmtWonFromManwon(r.deposit2) + ' + monthly rent ' + fmtWonFromManwon(r.rent2));
      L.push('Equivalent jeonse deposit: ' + fmtWonFromManwon(r.equivalentDeposit) + ' (' + koManwon(r.equivalentDeposit) + ')');
      L.push('Monthly portion: ' + fmtWonFromManwon(r.monthlyPortionDeposit) + ' · annual rent ' + fmtWonFromManwon(r.annualRent));
      L.push('Formula: deposit + (monthly × 12 ÷ rate) = equivalent deposit');
    } else {
      L.push('Offer: deposit ' + fmtWonFromManwon(r.curDep) + ' → ' + fmtWonFromManwon(r.newDep) + ' · monthly rent ' + fmtWonFromManwon(r.curRent) + ' → ' + fmtWonFromManwon(r.newRent));
      L.push('Implied conversion rate: ' + pct2(Math.abs(r.impliedPct)) + ' per year (statutory cap ' + pct2(r.capPct) + ')');
      if (r.depositReduced) {
        L.push('Maximum monthly rent at cap: ' + fmtWonFromManwon(r.capNewRent) + ' · ' + (r.withinCap ? 'WITHIN the cap (headroom ' + fmtWonFromManwon(-r.excessMonthly) + ' / month)' : 'OVER the cap by ' + fmtWonFromManwon(r.excessMonthly) + ' / month (' + fmtWonFromManwon(r.annualExcess) + ' / year)'));
      } else {
        L.push('Deposit increased; monthly reduction ' + fmtWonFromManwon(r.actualReduction) + ' vs reduction at cap ' + fmtWonFromManwon(r.reductionAtCap));
      }
      L.push('Formula: (new monthly − old monthly) × 12 ÷ (old deposit − new deposit) × 100 = implied rate');
    }
    L.push('Source: 100412.github.io/jeonse-calculator/ (sources verified 2026-12-22)');
    return L.join('\n');
  }

  /* ---------- inline SVG diagram ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function svgDiagram(r) {
    var VW = 1000, VH = 500;
    var out = [];
    var marker = r.markerRate;
    out.push('<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="' + esc('Jeonse conversion rate diagram: statutory cap ' + trimNum(r.capPct, 2) + '% per year from base rate ' + trimNum(r.baseRate, 2) + '% plus 2%, and monthly rent on ₩100,000,000 at recent rates.') + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">');
    out.push('<rect x="0" y="0" width="' + VW + '" height="' + VH + '" fill="#ffffff"/>');
    out.push('<text x="24" y="30" font-size="18" font-weight="700" fill="#1e293b">KOREA JEONSE → MONTHLY RENT — STATUTORY CAP ' + esc(trimNum(r.capPct, 2)) + '% PER YEAR</text>');
    out.push('<text x="976" y="30" text-anchor="end" font-size="13.5" fill="#475467">min(10%, base rate ' + esc(trimNum(r.baseRate, 2)) + '% + 2%)</text>');

    /* ----- left: rate scale 0–10% ----- */
    var x0 = 60, x1 = 470, y0 = 150, barH = 34;
    function X(pct) { return x0 + (x1 - x0) * clamp(pct, 0, 10) / 10; }
    out.push('<text x="24" y="96" font-size="14" font-weight="700" fill="#1e293b">RATE SCALE (percent per year, 0–10%)</text>');
    out.push('<rect x="' + x0 + '" y="' + y0 + '" width="' + (x1 - x0) + '" height="' + barH + '" rx="8" fill="#f1f3f9" stroke="#d0d5dd"/>');
    out.push('<rect x="' + x0 + '" y="' + y0 + '" width="' + (X(r.capPct) - x0).toFixed(1) + '" height="' + barH + '" rx="8" fill="#c7d2fe"/>');
    for (var t = 0; t <= 10; t += 1) {
      var tx = X(t);
      out.push('<line x1="' + tx.toFixed(1) + '" y1="' + (y0 + barH) + '" x2="' + tx.toFixed(1) + '" y2="' + (y0 + barH + 7) + '" stroke="#98a2b3" stroke-width="1"/>');
      if (t % 2 === 0) out.push('<text x="' + tx.toFixed(1) + '" y="' + (y0 + barH + 22) + '" text-anchor="middle" font-size="11.5" fill="#667085">' + t + '%</text>');
    }
    /* base rate marker */
    out.push('<line x1="' + X(r.baseRate).toFixed(1) + '" y1="' + (y0 - 14) + '" x2="' + X(r.baseRate).toFixed(1) + '" y2="' + (y0 + barH + 2) + '" stroke="#344054" stroke-width="2.4"/>');
    out.push('<text x="' + X(r.baseRate).toFixed(1) + '" y="' + (y0 - 20) + '" text-anchor="middle" font-size="12.5" font-weight="700" fill="#344054">base ' + esc(trimNum(r.baseRate, 2)) + '%</text>');
    /* cap marker */
    out.push('<line x1="' + X(r.capPct).toFixed(1) + '" y1="' + (y0 - 14) + '" x2="' + X(r.capPct).toFixed(1) + '" y2="' + (y0 + barH + 2) + '" stroke="#2f4bd8" stroke-width="2.6"/>');
    out.push('<text x="' + X(r.capPct).toFixed(1) + '" y="' + (y0 + barH + 42) + '" text-anchor="middle" font-size="13" font-weight="800" fill="#1e35a8">cap ' + esc(trimNum(r.capPct, 2)) + '%</text>');
    /* 10% flat ceiling */
    out.push('<text x="' + X(10).toFixed(1) + '" y="' + (y0 - 20) + '" text-anchor="end" font-size="12.5" font-weight="700" fill="#b45309">10% flat ceiling</text>');
    /* user/offer marker */
    var mPct = Math.abs(marker);
    if (isFinite(mPct) && Math.abs(mPct - r.capPct) > 0.005) {
      var mx = X(mPct);
      var over = mPct > r.capPct + 1e-9;
      out.push('<path d="M ' + mx.toFixed(1) + ' ' + (y0 - 4) + ' l -8 14 l 16 0 z" fill="' + (over ? '#b45309' : '#0b7a55') + '"/>');
      var anchor = mx > x1 - 80 ? 'end' : 'middle';
      out.push('<text x="' + mx.toFixed(1) + '" y="' + (y0 + barH + 64) + '" text-anchor="' + anchor + '" font-size="13" font-weight="800" fill="' + (over ? '#b45309' : '#0b7a55') + '">' + esc(r.markerLabel) + '</text>');
    }
    out.push('<text x="24" y="' + (VH - 30) + '" font-size="12" fill="#667085">' + esc('Shaded band = allowance from 0 to the statutory cap. The 10% flat ceiling only binds if the base rate rises above 8%.') + '</text>');

    /* ----- right: monthly rent on ₩100,000,000 at recent base rates ----- */
    var bx0 = 575, bx1 = 940, by0 = 110, rowH = 50;
    out.push('<text x="' + bx0 + '" y="' + (by0 - 18) + '" font-size="14" font-weight="700" fill="#1e293b">MONTHLY RENT ON ₩100,000,000 CONVERTED</text>');
    var rows = [
      { d: 'May 29, 2025', base: 2.50, cap: 4.50 },
      { d: 'Jul 16, 2026', base: 2.75, cap: 4.75 },
      { d: 'Aug 27, 2026', base: 3.00, cap: 5.00 },
      { d: 'Nov 26, 2026', base: 3.25, cap: 5.25 }
    ];
    if (r.rateMode === 'customRate') rows.push({ d: 'your rate', base: null, cap: r.ratePct });
    var maxMonthly = 0;
    rows.forEach(function (row) { var m = 10000 * row.cap / 100 / 12; if (m > maxMonthly) maxMonthly = m; });
    var barMax = bx1 - bx0 - 128;
    rows.forEach(function (row, i) {
      var yy = by0 + i * rowH;
      var monthly = 10000 * row.cap / 100 / 12; /* 만원 */
      var w = barMax * monthly / Math.max(maxMonthly, 1e-9);
      var active = Math.abs(row.cap - r.ratePct) < 0.005;
      out.push('<text x="' + bx0 + '" y="' + (yy + 13) + '" font-size="11.5" fill="#475467">' + esc(row.d) + '</text>');
      out.push('<rect x="' + bx0 + '" y="' + (yy + 20) + '" width="' + barMax + '" height="18" rx="4" fill="#f1f3f9"/>');
      out.push('<rect x="' + bx0 + '" y="' + (yy + 20) + '" width="' + Math.max(2, w).toFixed(1) + '" height="18" rx="4" fill="' + (active ? '#2f4bd8' : '#a5b4fc') + '"/>');
      out.push('<text x="' + (bx0 + Math.max(2, w) + 6).toFixed(1) + '" y="' + (yy + 34) + '" font-size="12" font-weight="' + (active ? '800' : '600') + '" fill="' + (active ? '#1e35a8' : '#475467') + '">' + esc(trimNum(row.cap, 2) + '% → ' + fmtWonFromManwon(monthly)) + '</text>');
    });
    out.push('<text x="24" y="' + (VH - 10) + '" font-size="12" fill="#667085">' + esc('Right: monthly rent = deposit × rate ÷ 12. At 5.25%: ₩437,500 per month per ₩100,000,000 converted.') + '</text>');

    out.push('</svg>');
    return out.join('');
  }

  window.Jeonse = {
    MARGIN_PCT: MARGIN_PCT, FLAT_CAP_PCT: FLAT_CAP_PCT, RENEWAL_CAP_PCT: RENEWAL_CAP_PCT,
    BASE_RATES: BASE_RATES, CURRENT_BASE: CURRENT_BASE, DEFAULTS: DEFAULTS,
    calculate: calculate, summaryText: summaryText, svgDiagram: svgDiagram,
    capOf: capOf, prettyDate: prettyDate, pct2: pct2,
    fmt: { trimNum: trimNum, fmtInt: fmtInt, fmtWonFromManwon: fmtWonFromManwon, wonFromManwon: wonFromManwon, koManwon: koManwon, isNum: isNum }
  };
})();
