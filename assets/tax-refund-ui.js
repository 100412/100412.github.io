/* Korea Tax Refund Calculator — UI bindings (ToolShelf tool #9) */
(function () {
  'use strict';
  var TR = window.TaxRefund;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    total: $('receiptTotal'), totalPreset: $('totalPreset'),
    methodBtns: document.querySelectorAll('[data-method]'),
    cumulative: $('cumulative'), purchaseDate: $('purchaseDate'),
    totalHint: $('totalHint'), methodHint: $('methodHint'), cumulativeHint: $('cumulativeHint'), dateHint: $('dateHint'),
    summaryLine: $('summaryLine'),
    resRefund: $('resRefund'), resRefundSub: $('resRefundSub'),
    resRate: $('resRate'), resRateSub: $('resRateSub'),
    resVat: $('resVat'), resVatSub: $('resVatSub'),
    notices: $('notices'), methodCards: $('methodCards'), details: $('details'),
    diagram: $('diagram'), copyBtn: $('copyBtn'), linkBtn: $('linkBtn'), copyFeedback: $('copyFeedback')
  };

  var state = { method: 'instant', last: null };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function num(el) {
    var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, '').trim());
    return isFinite(v) ? v : NaN;
  }
  function roundTo(v, d) { var m = Math.pow(10, d); return Math.round(v * m) / m; }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1 < 10 ? '0' : '') + (d.getMonth() + 1) + '-' + (d.getDate() < 10 ? '0' : '') + d.getDate();
  }

  function syncMethodUI() {
    Array.prototype.forEach.call(els.methodBtns, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-method') === state.method ? 'true' : 'false');
    });
    els.methodHint.textContent = state.method === 'instant'
      ? 'Instant refund: deducted at the till — one receipt must be under ₩1,000,000 and your trip total ₩5,000,000 or less.'
      : state.method === 'downtown'
        ? 'Downtown refund: get the money at a city counter before you fly — one receipt ₩6,000,000 or less, overseas credit card as security, customs confirmation at departure.'
        : 'Airport / port refund: no amount cap — show the goods and slip to customs at departure, then collect at the counter or kiosk (mailbox and mobile refund are also possible).';
    els.totalHint.textContent = 'Enter the amount printed on the receipt — Korean shelf prices include 10% VAT.';
    els.cumulativeHint.textContent = 'Purchase value (not refund value) you already bought with the instant refund since arriving in Korea. The trip cap is ₩5,000,000; leave 0 if this is your first one.';
    els.dateHint.textContent = 'Optional — adds the 3-month export deadline (calendar months from the purchase date).';
  }

  function readInput() {
    return {
      total: num(els.total), method: state.method, cumulative: num(els.cumulative) || 0,
      purchaseDate: els.purchaseDate.value || '', today: todayISO()
    };
  }

  function update(pushUrl) {
    syncMethodUI();
    var r = TR.calculate(readInput());
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    els.summaryLine.innerHTML = 'Receipt <strong>' + esc(TR.fmt.fmtWon(r.total)) + '</strong> → estimated refund <strong>' + esc(TR.fmt.fmtWon(r.refund)) + '</strong> · ' + esc(TR.fmt.fmtPct(r.effectiveRate)) + ' of the receipt · VAT inside <strong>' + esc(TR.fmt.fmtWon(r.vat)) + '</strong>';

    els.resRefund.textContent = TR.fmt.fmtWon(r.refund);
    els.resRefundSub.textContent = r.qualified
      ? (r.isLarge ? '₩6M+ rule: 90% of VAT, ₩100 rounded down' : 'Global Tax Free band #' + r.band.number + ' (' + TR.fmt.fmtWon(r.band.lo) + '–' + TR.fmt.fmtWon(r.band.hi) + ')')
      : 'Under the ₩15,000 minimum — no refund';
    els.resRate.textContent = TR.fmt.fmtPct(r.effectiveRate);
    els.resRateSub.textContent = 'Operator fee ' + TR.fmt.fmtWon(r.fee) + ' (' + TR.fmt.fmtPct(r.feePctOfVat, 1) + ' of the VAT)';
    els.resVat.textContent = TR.fmt.fmtWon(r.vat);
    els.resVatSub.textContent = TR.fmt.fmtWon(r.total) + ' × 10/110 — not ' + TR.fmt.fmtWon(r.total * 0.1) + ' (10% of the receipt)';

    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '" data-code="' + esc(n.code) + '">' + esc(n.text) + '</div>';
    }).join('');

    els.methodCards.innerHTML = r.methods.map(function (m) {
      var active = m.key === r.method;
      return '<div class="compare-card' + (m.ok ? ' best' : '') + (active ? ' active' : '') + '" data-key="' + esc(m.key) + '" data-ok="' + (m.ok ? 'true' : 'false') + '">' +
        '<div class="k">' + esc(m.name + ' · ' + m.ko + (active ? ' · selected' : '')) + '</div>' +
        '<div class="v" style="color:' + (m.ok ? 'var(--ok)' : 'var(--err)') + '">' + (m.ok ? '✓ Eligible' : '✗ Not eligible') + '</div>' +
        '<div class="f">' + esc(m.reason) + '</div>' +
        (m.note ? '<div class="f" style="margin-top:.3rem">' + esc(m.note) + '</div>' : '') +
        '</div>';
    }).join('');

    var rows = [];
    rows.push(['Receipt total (VAT included)', TR.fmt.fmtWon(r.total)]);
    rows.push(['Price excluding VAT', TR.fmt.fmtWon(r.exVat) + ' (total − VAT)']);
    rows.push(['VAT inside the price (10/110)', TR.fmt.fmtWon(r.vat)]);
    rows.push(['VAT rate / fraction', '10% included → total × 10/110 = 9.0909…% of the receipt']);
    rows.push(['Estimated refund (GTF table)', TR.fmt.fmtWon(r.refund) + ' · ' + TR.fmt.fmtPct(r.effectiveRate) + ' of the receipt' + (r.qualified ? ' · ' + TR.fmt.fmtPct(r.vat > 0 ? r.refund / r.vat * 100 : 0, 1) + ' of the VAT' : '')]);
    rows.push(['Operator fee kept', TR.fmt.fmtWon(r.fee) + ' · ' + TR.fmt.fmtPct(r.feePctOfVat, 1) + ' of the VAT']);
    if (r.band) {
      rows.push(['Band', '#' + r.band.number + ' of 80 · ' + TR.fmt.fmtWon(r.band.lo) + '–' + TR.fmt.fmtWon(r.band.hi) + ' → ' + TR.fmt.fmtWon(r.band.refund)]);
      rows.push(['Top of this band', TR.fmt.fmtWon(r.band.hi) + ' returns the same ' + TR.fmt.fmtWon(r.band.refund) + ' = ' + TR.fmt.fmtPct(r.bandTopRate) + '']);
    } else if (r.isLarge) {
      rows.push(['₩6,000,000 and over', 'VAT ' + TR.fmt.fmtWon(r.vat) + ' × 90% = ' + TR.fmt.fmtWon(r.vat * 0.9) + ' → rounded down to ₩100 = ' + TR.fmt.fmtWon(r.refund)]);
    }
    if (r.nextBand) {
      rows.push(['Next band', 'From ' + TR.fmt.fmtWon(r.nextBand.lo) + ' → ' + TR.fmt.fmtWon(r.nextBand.refund) + ' (+' + TR.fmt.fmtWon(r.nextBand.gain) + ' for ' + TR.fmt.fmtWon(r.nextBand.gap) + ' more)']);
    }
    rows.push(['Instant-refund trip total', '₩' + TR.fmt.fmtInt(r.cumulative) + ' before → ₩' + TR.fmt.fmtInt(r.instantAfter) + ' after this receipt (cap ₩5,000,000, counted on purchase value)']);
    rows.push(['Instant-refund room left', TR.fmt.fmtWon(r.instantRemainingBefore) + ' before this receipt · ' + TR.fmt.fmtWon(r.instantRemainingAfter) + ' after' + (r.instantOverBy > 0 ? ' · over by ' + TR.fmt.fmtWon(r.instantOverBy) : '')]);
    if (r.deadline) {
      rows.push(['Purchase date', r.purchaseDate]);
      rows.push(['Export deadline (3 months)', r.deadline.label + (isFinite(r.deadline.daysLeft) ? ' · ' + r.deadline.daysLeft + ' days ' + (r.deadline.daysLeft < 0 ? 'past' : 'left') : '')]);
    }
    rows.push(['Minimum purchase', '₩15,000 per receipt (VAT included) — Enforcement Rule Art. 2(1)']);
    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');

    els.diagram.innerHTML = TR.svgDiagram(r);
    els.copyFeedback.textContent = '';
    if (pushUrl !== false) writeUrl();
  }

  function renderError(msg) {
    state.last = null;
    els.summaryLine.textContent = '—';
    els.resRefund.textContent = '—'; els.resRefundSub.textContent = '';
    els.resRate.textContent = '—'; els.resRateSub.textContent = '';
    els.resVat.textContent = '—'; els.resVatSub.textContent = '';
    els.notices.innerHTML = '<div class="notice err">' + esc(msg) + '</div>';
    els.methodCards.innerHTML = '';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
  }

  /* ---------- URL state ---------- */
  function writeUrl() {
    try {
      var q = new URLSearchParams();
      q.set('t', String(Math.round(num(els.total))));
      q.set('m', state.method);
      if (num(els.cumulative) > 0) q.set('c', String(Math.round(num(els.cumulative))));
      if (els.purchaseDate.value) q.set('d', els.purchaseDate.value);
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* ignore */ }
  }
  function applyParams(p) {
    var t = p.get('t'); if (t !== null && isFinite(parseFloat(t))) els.total.value = String(Math.round(parseFloat(t)));
    var m = p.get('m'); if (m === 'instant' || m === 'downtown' || m === 'airport') state.method = m;
    var c = p.get('c'); if (c !== null && isFinite(parseFloat(c))) els.cumulative.value = String(Math.round(parseFloat(c)));
    var d = p.get('d'); if (d !== null && TR.parseISO(d)) els.purchaseDate.value = d;
    els.totalPreset.value = 'custom';
  }

  /* ---------- events ---------- */
  Array.prototype.forEach.call(els.methodBtns, function (b) {
    b.addEventListener('click', function () { state.method = b.getAttribute('data-method'); update(); });
  });
  els.totalPreset.addEventListener('change', function () {
    var v = els.totalPreset.value;
    if (v === 'custom') return;
    els.total.value = v;
    update();
  });
  els.total.addEventListener('input', function () { els.totalPreset.value = 'custom'; update(); });
  els.cumulative.addEventListener('input', function () { update(); });
  els.purchaseDate.addEventListener('input', function () { update(); });
  els.purchaseDate.addEventListener('change', function () { update(); });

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
    copyText(TR.summaryText(state.last), function (ok) {
      els.copyFeedback.textContent = ok ? 'Refund summary copied to your clipboard.' : 'Copy failed — select the text in the results and copy manually.';
    });
  });
  els.linkBtn.addEventListener('click', function () {
    copyText(location.href, function (ok) {
      els.copyFeedback.textContent = ok ? 'Share link copied — it reopens this exact setup.' : 'Copy failed — copy the address bar URL instead.';
    });
  });

  /* ---------- init ---------- */
  (function init() {
    var D = TR.DEFAULTS;
    els.totalPreset.innerHTML = '<option value="custom">Custom amount</option>' + TR.PRESETS.map(function (p) {
      return '<option value="' + p.v + '">' + esc(p.label) + '</option>';
    }).join('');
    state.method = D.method;
    els.total.value = String(D.total);
    els.cumulative.value = String(D.cumulative);
    els.purchaseDate.value = '';
    els.totalPreset.value = String(D.total);

    var p = new URLSearchParams(location.search);
    if (p.toString()) applyParams(p);
    syncMethodUI();
    update();
  })();
})();
