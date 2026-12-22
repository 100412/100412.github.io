/* Korea Jeonse ↔ Monthly Rent (Wolse) Converter — UI bindings (ToolShelf tool #8) */
(function () {
  'use strict';
  var JS = window.Jeonse;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    modeBtns: document.querySelectorAll('[data-mode]'),
    rateMode: $('rateMode'), basePreset: $('basePreset'), baseManual: $('baseManual'), customRate: $('customRate'),
    rateHint: $('rateHint'), baseManualField: $('baseManualField'), customRateField: $('customRateField'),
    groupToRent: $('groupToRent'), groupToDeposit: $('groupToDeposit'), groupCheck: $('groupCheck'),
    dep: $('dep'), existingRent: $('existingRent'),
    dep2: $('dep2'), rent2: $('rent2'),
    curDep: $('curDep'), curRent: $('curRent'), newDep: $('newDep'), newRent: $('newRent'),
    depHint: $('depHint'), rent2Hint: $('rent2Hint'), checkHint: $('checkHint'),
    summaryLine: $('summaryLine'),
    metricMainK: $('metricMainK'), resMain: $('resMain'), resMainSub: $('resMainSub'),
    metricAltK: $('metricAltK'), resAlt: $('resAlt'), resAltSub: $('resAltSub'),
    notices: $('notices'), cards: $('cards'), details: $('details'), diagram: $('diagram'),
    copyBtn: $('copyBtn'), linkBtn: $('linkBtn'), copyFeedback: $('copyFeedback')
  };

  var state = { mode: 'toRent', last: null };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function num(el) {
    var v = parseFloat(String(el.value).replace(/,/g, '').trim());
    return isFinite(v) ? v : NaN;
  }
  function roundTo(v, d) { var m = Math.pow(10, d); return Math.round(v * m) / m; }
  function writeField(el, v, d) { if (!isFinite(v)) { el.value = ''; return; } el.value = String(roundTo(v, d === undefined ? 2 : d)); }

  function readInput() {
    var bi = parseInt(els.basePreset.value, 10);
    return {
      mode: state.mode,
      rateMode: els.rateMode.value === 'customRate' ? 'customRate' : 'cap',
      baseIdx: isFinite(bi) ? bi : -1,
      baseManual: num(els.baseManual),
      customRate: num(els.customRate),
      dep: num(els.dep), existingRent: num(els.existingRent),
      dep2: num(els.dep2), rent2: num(els.rent2),
      curDep: num(els.curDep), curRent: num(els.curRent), newDep: num(els.newDep), newRent: num(els.newRent)
    };
  }

  function syncRateUI() {
    var bi = parseInt(els.basePreset.value, 10);
    var manual = bi === -1;
    els.baseManualField.hidden = !manual;
    els.customRateField.hidden = els.rateMode.value !== 'customRate';
    var baseRate = manual ? num(els.baseManual) : (JS.BASE_RATES[bi] ? JS.BASE_RATES[bi].rate : NaN);
    var cap = isFinite(baseRate) ? JS.capOf(baseRate) : NaN;
    var baseDate = manual ? 'manual entry' : (JS.BASE_RATES[bi] ? JS.BASE_RATES[bi].date : '—');
    if (els.rateMode.value === 'customRate') {
      var cr = num(els.customRate);
      if (!isFinite(cap)) { els.rateHint.textContent = 'Enter the Bank of Korea base rate to see the statutory cap.'; return; }
      if (isFinite(cr) && cr > cap + 1e-9) els.rateHint.textContent = 'Using custom rate ' + JS.pct2(cr) + ' — above the statutory cap of ' + JS.pct2(cap) + ' (base ' + JS.pct2(baseRate) + ' + 2%).';
      else els.rateHint.textContent = 'Using custom rate ' + (isFinite(cr) ? JS.pct2(cr) : '—') + ' — statutory cap with base rate ' + JS.pct2(baseRate) + ' is ' + JS.pct2(cap) + '.';
    } else {
      els.rateHint.textContent = isFinite(cap)
        ? 'Applicable rate = statutory cap = min(10%, BOK base rate ' + JS.pct2(baseRate) + ' + 2%) = ' + JS.pct2(cap) + ' per year · base rate effective ' + baseDate + '.'
        : 'Enter the Bank of Korea base rate (0–20%).';
    }
  }

  function syncModeUI() {
    Array.prototype.forEach.call(els.modeBtns, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-mode') === state.mode ? 'true' : 'false');
    });
    els.groupToRent.hidden = state.mode !== 'toRent';
    els.groupToDeposit.hidden = state.mode !== 'toDeposit';
    els.groupCheck.hidden = state.mode !== 'check';
  }

  function update(pushUrl) {
    syncRateUI();
    syncModeUI();
    var input = readInput();
    var r = JS.calculate(input);
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    var F = JS.fmt;
    if (r.mode === 'toRent') {
      els.summaryLine.innerHTML = 'Converting <strong>' + esc(F.fmtWonFromManwon(r.deposit)) + '</strong> of deposit at <strong>' + esc(F.trimNum(r.ratePct, 2)) + '%</strong> a year → <strong>' + esc(F.fmtWonFromManwon(r.monthly)) + ' / month</strong> maximum';
      els.metricMainK.textContent = 'Maximum monthly rent';
      els.resMain.textContent = r.headline.v;
      els.resMainSub.textContent = F.fmtWonFromManwon(r.monthlyOnDeposit) + ' on the converted deposit' + (r.existingRent ? ' + ' + F.fmtWonFromManwon(r.existingRent) + ' existing rent' : '') + ' · ' + F.fmtWonFromManwon(r.annualMonthly) + ' a year';
      els.metricAltK.textContent = r.rateMode === 'customRate' ? 'Rate you entered' : 'Statutory cap rate';
      els.resAlt.textContent = r.headline.capV;
      els.resAltSub.textContent = 'BOK base rate ' + JS.pct2(r.baseRate) + ' + 2% · cap ' + JS.pct2(r.capPct) + ' · effective ' + JS.prettyDate(r.baseDate);
    } else if (r.mode === 'toDeposit') {
      els.summaryLine.innerHTML = 'Monthly rent <strong>' + esc(F.fmtWonFromManwon(r.rent2)) + '</strong> + deposit <strong>' + esc(F.fmtWonFromManwon(r.deposit2)) + '</strong> ≈ <strong>' + esc(F.fmtWonFromManwon(r.equivalentDeposit)) + '</strong> jeonse deposit at ' + esc(F.trimNum(r.ratePct, 2)) + '%';
      els.metricMainK.textContent = 'Equivalent jeonse deposit';
      els.resMain.textContent = r.headline.v;
      els.resMainSub.textContent = F.fmtWonFromManwon(r.monthlyPortionDeposit) + ' of deposit replaces the monthly rent (' + F.koManwon(r.monthlyPortionDeposit) + ')';
      els.metricAltK.textContent = 'Annual rent';
      els.resAlt.textContent = r.headline.capV;
      els.resAltSub.textContent = 'monthly rent ' + F.fmtWonFromManwon(r.rent2) + ' × 12 · rate ' + F.trimNum(r.ratePct, 2) + '% (cap ' + F.trimNum(r.capPct, 2) + '%)';
    } else {
      var status = r.depositReduced ? (r.withinCap ? 'within the cap' : 'over the cap') : 'deposit increased';
      els.summaryLine.innerHTML = 'Offer: deposit <strong>' + esc(F.fmtWonFromManwon(r.curDep)) + '</strong> → <strong>' + esc(F.fmtWonFromManwon(r.newDep)) + '</strong> · monthly <strong>' + esc(F.fmtWonFromManwon(r.curRent)) + '</strong> → <strong>' + esc(F.fmtWonFromManwon(r.newRent)) + '</strong> → implied <strong>' + esc(JS.pct2(Math.abs(r.impliedPct))) + '</strong> (' + esc(status) + ')';
      els.metricMainK.textContent = 'Implied conversion rate';
      els.resMain.textContent = r.headline.v;
      els.resMainSub.textContent = F.fmtWonFromManwon(Math.abs(r.depositChange)) + ' deposit ↔ ' + F.fmtWonFromManwon(Math.abs(r.rentChange)) + ' monthly · cap ' + JS.pct2(r.capPct);
      els.metricAltK.textContent = r.depositReduced ? 'Max monthly at the cap' : 'Monthly at the cap rate';
      els.resAlt.textContent = r.headline.capV;
      els.resAltSub.textContent = r.depositReduced
        ? ('existing ' + F.fmtWonFromManwon(r.curRent) + ' + ' + F.fmtWonFromManwon(r.capIncreaseMonthly) + ' on ' + F.fmtWonFromManwon(r.depositChange) + ' converted')
        : ('extra deposit ' + F.fmtWonFromManwon(r.extraDeposit) + ' would cut the rent by ' + F.fmtWonFromManwon(r.reductionAtCap) + ' at the cap rate');
    }

    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '" data-code="' + esc(n.code) + '">' + esc(n.text) + '</div>';
    }).join('');

    els.cards.innerHTML = r.cards.map(function (c) {
      return '<div class="compare-card' + (c.best ? ' best' : '') + '">' +
        '<div class="k">' + esc(c.k) + '</div>' +
        '<div class="t">' + esc(c.t) + '</div>' +
        '<div class="v">' + esc(c.v) + '</div>' +
        '<div class="f">' + esc(c.f) + '</div></div>';
    }).join('');

    var rows = [];
    rows.push(['Bank of Korea base rate', JS.pct2(r.baseRate) + ' per year' + (r.baseDate === 'manual entry' ? ' (entered manually)' : ' — effective ' + JS.prettyDate(r.baseDate))]);
    rows.push(['Statutory cap (Art. 7-2)', 'min(10%, ' + JS.pct2(r.baseRate) + ' + 2%) = ' + JS.pct2(r.capPct) + ' per year']);
    rows.push(['Rate used in this result', JS.pct2(r.ratePct) + ' per year' + (r.rateMode === 'customRate' ? ' (custom)' : ' (statutory cap)')]);
    if (r.mode === 'toRent') {
      rows.push(['Deposit converted', F.fmtWonFromManwon(r.deposit) + ' (' + F.koManwon(r.deposit) + ')']);
      rows.push(['Monthly rent at this rate', F.fmtWonFromManwon(r.monthly) + ' / month = ' + F.fmtWonFromManwon(r.monthlyOnDeposit) + ' on the converted deposit + ' + F.fmtWonFromManwon(r.existingRent) + ' existing']);
      rows.push(['Monthly rent at the statutory cap', F.fmtWonFromManwon(r.capMonthly) + ' / month (cap ' + F.trimNum(r.capPct, 2) + '%)']);
      rows.push(['Annual rent', F.fmtWonFromManwon(r.annualMonthly) + ' / year']);
      rows.push(['Per ₩10,000,000 of deposit', F.fmtWonFromManwon(r.perTenMillion) + ' / month at ' + JS.pct2(r.ratePct)]);
      rows.push(['Formula', 'monthly rent = converted deposit × annual rate ÷ 12 = ' + F.fmtWonFromManwon(r.deposit) + ' × ' + F.trimNum(r.ratePct, 2) + '% ÷ 12 = ' + F.fmtWonFromManwon(r.monthlyOnDeposit)]);
    } else if (r.mode === 'toDeposit') {
      rows.push(['Deposit', F.fmtWonFromManwon(r.deposit2) + ' (' + F.koManwon(r.deposit2) + ')']);
      rows.push(['Monthly rent', F.fmtWonFromManwon(r.rent2) + ' / month (' + F.koManwon(r.rent2) + ') · ' + F.fmtWonFromManwon(r.annualRent) + ' / year']);
      rows.push(['Deposit replacing the rent', F.fmtWonFromManwon(r.monthlyPortionDeposit) + ' (' + F.koManwon(r.monthlyPortionDeposit) + ')']);
      rows.push(['Equivalent jeonse deposit', F.fmtWonFromManwon(r.equivalentDeposit) + ' (' + F.koManwon(r.equivalentDeposit) + ')']);
      rows.push(['At the statutory cap', F.fmtWonFromManwon(r.capEquivalentDeposit) + ' (' + F.trimNum(r.capPct, 2) + '% rate)']);
      rows.push(['Per ₩100,000 of monthly rent', F.fmtWonFromManwon(r.per100kDepositManwon) + ' of deposit at ' + JS.pct2(r.ratePct)]);
      rows.push(['Formula', 'equivalent deposit = deposit + (monthly rent × 12 ÷ annual rate) = ' + F.fmtWonFromManwon(r.deposit2) + ' + (' + F.fmtWonFromManwon(r.rent2) + ' × 12 ÷ ' + F.trimNum(r.ratePct, 2) + '%) = ' + F.fmtWonFromManwon(r.equivalentDeposit)]);
    } else {
      rows.push(['Current lease', 'deposit ' + F.fmtWonFromManwon(r.curDep) + ' · monthly rent ' + F.fmtWonFromManwon(r.curRent)]);
      rows.push(['Proposed lease', 'deposit ' + F.fmtWonFromManwon(r.newDep) + ' · monthly rent ' + F.fmtWonFromManwon(r.newRent)]);
      rows.push(['Deposit converted', F.fmtWonFromManwon(r.depositChange) + ' (' + (r.depositChange > 0 ? 'deposit reduced' : 'deposit increased') + ')']);
      rows.push(['Monthly rent change', F.fmtWonFromManwon(r.rentChange) + ' / month']);
      rows.push(['Implied conversion rate', JS.pct2(Math.abs(r.impliedPct)) + ' per year']);
      rows.push(['Formula', '(new monthly − old monthly) × 12 ÷ (old deposit − new deposit) × 100 = (' + F.trimNum(r.newRent - r.curRent, 2) + ' × 12 ÷ ' + F.trimNum(r.curDep - r.newDep, 2) + ') × 100 = ' + JS.pct2(r.impliedPct)]);
      if (r.depositReduced) {
        rows.push(['Monthly rent ceiling at cap', F.fmtWonFromManwon(r.capNewRent) + ' / month (cap ' + F.trimNum(r.capPct, 2) + '%)']);
        rows.push([r.withinCap ? 'Headroom under the cap' : 'Over the statutory cap', F.fmtWonFromManwon(Math.abs(r.excessMonthly)) + ' / month · ' + F.fmtWonFromManwon(Math.abs(r.annualExcess)) + ' / year']);
      } else {
        rows.push(['Deposit added', F.fmtWonFromManwon(r.extraDeposit)]);
        rows.push(['Rent reduction at the cap rate', F.fmtWonFromManwon(r.reductionAtCap) + ' / month']);
        rows.push(['Actual rent reduction', F.fmtWonFromManwon(r.actualReduction) + ' / month']);
      }
    }
    rows.push(['Renewal increase limit', '5% of the agreed rent/deposit on a renewal under the renewal right (Art. 7(2)) — separate from the conversion cap']);
    rows.push(['Commercial / officetel', 'Commercial Building Lease Protection Act: lower of 12% and 4.5 × base rate = ' + F.trimNum(Math.min(12, 4.5 * r.baseRate), 2) + '% at ' + JS.pct2(r.baseRate)]);
    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');

    els.diagram.innerHTML = JS.svgDiagram(r);
    els.copyFeedback.textContent = '';
    if (pushUrl !== false) writeUrl();
  }

  function renderError(msg) {
    state.last = null;
    els.summaryLine.textContent = '—';
    els.resMain.textContent = '—'; els.resMainSub.textContent = '';
    els.resAlt.textContent = '—'; els.resAltSub.textContent = '';
    els.notices.innerHTML = '<div class="notice err">' + esc(msg) + '</div>';
    els.cards.innerHTML = '';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
  }

  /* ---------- URL state ---------- */
  function writeUrl() {
    try {
      var q = new URLSearchParams();
      q.set('m', state.mode);
      q.set('rm', els.rateMode.value);
      q.set('bi', els.basePreset.value);
      q.set('bm', String(roundTo(num(els.baseManual), 2)));
      q.set('cr', String(roundTo(num(els.customRate), 2)));
      q.set('d', String(roundTo(num(els.dep), 2)));
      q.set('er', String(roundTo(num(els.existingRent), 2)));
      q.set('d2', String(roundTo(num(els.dep2), 2)));
      q.set('r2', String(roundTo(num(els.rent2), 2)));
      q.set('cdp', String(roundTo(num(els.curDep), 2)));
      q.set('crt', String(roundTo(num(els.curRent), 2)));
      q.set('ndp', String(roundTo(num(els.newDep), 2)));
      q.set('nrt', String(roundTo(num(els.newRent), 2)));
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* ignore */ }
  }

  function applyParams(p) {
    var m = p.get('m'); if (m === 'toRent' || m === 'toDeposit' || m === 'check') state.mode = m;
    var rm = p.get('rm'); if (rm === 'cap' || rm === 'customRate') els.rateMode.value = rm;
    var bi = p.get('bi'); if (bi !== null && bi !== '') { els.basePreset.value = bi; }
    function setIf(k, el) { var v = p.get(k); if (v !== null && v !== '' && isFinite(parseFloat(v))) el.value = String(parseFloat(v)); }
    setIf('bm', els.baseManual); setIf('cr', els.customRate);
    setIf('d', els.dep); setIf('er', els.existingRent); setIf('d2', els.dep2); setIf('r2', els.rent2);
    setIf('cdp', els.curDep); setIf('crt', els.curRent); setIf('ndp', els.newDep); setIf('nrt', els.newRent);
  }

  /* ---------- events ---------- */
  Array.prototype.forEach.call(els.modeBtns, function (b) {
    b.addEventListener('click', function () { state.mode = b.getAttribute('data-mode'); update(); });
  });
  els.rateMode.addEventListener('change', function () { update(); });
  els.basePreset.addEventListener('change', function () { update(); });
  [els.baseManual, els.customRate, els.dep, els.existingRent, els.dep2, els.rent2, els.curDep, els.curRent, els.newDep, els.newRent].forEach(function (el) {
    el.addEventListener('input', function () { update(); });
  });

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      done(ok);
    } catch (e) { done(false); }
  }
  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallbackCopy(text, done); });
    } else { fallbackCopy(text, done); }
  }
  els.copyBtn.addEventListener('click', function () {
    if (!state.last) return;
    copyText(JS.summaryText(state.last), function (ok) {
      els.copyFeedback.textContent = ok ? 'Conversion summary copied to your clipboard.' : 'Copy failed — select the text in the results and copy manually.';
    });
  });
  els.linkBtn.addEventListener('click', function () {
    copyText(location.href, function (ok) {
      els.copyFeedback.textContent = ok ? 'Share link copied — it reopens this exact setup.' : 'Copy failed — copy the address bar URL instead.';
    });
  });

  /* ---------- init ---------- */
  (function init() {
    var D = JS.DEFAULTS;
    els.rateMode.innerHTML = '<option value="cap">Statutory cap — Bank of Korea base rate + 2% (max 10%)</option><option value="customRate">Custom conversion rate (%)</option>';
    els.basePreset.innerHTML = JS.BASE_RATES.map(function (b, i) {
      return '<option value="' + i + '">' + esc(b.label + ' → cap ' + JS.capOf(b.rate).toFixed(2) + '%') + '</option>';
    }).join('') + '<option value="-1">Enter a base rate manually…</option>';

    state.mode = D.mode;
    els.rateMode.value = D.rateMode;
    els.basePreset.value = String(D.baseIdx);
    els.baseManual.value = String(D.baseManual);
    els.customRate.value = String(D.customRate);
    els.dep.value = String(D.dep); els.existingRent.value = String(D.existingRent);
    els.dep2.value = String(D.dep2); els.rent2.value = String(D.rent2);
    els.curDep.value = String(D.curDep); els.curRent.value = String(D.curRent);
    els.newDep.value = String(D.newDep); els.newRent.value = String(D.newRent);

    var p = new URLSearchParams(location.search);
    if (p.toString()) applyParams(p);
    syncRateUI();
    syncModeUI();
    update();
  })();
})();
