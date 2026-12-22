/* Korean Pyeong ↔ m² / sq ft Calculator — UI bindings (ToolShelf tool #7) */
(function () {
  'use strict';
  var PG = window.Pyeong;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    unitBtns: document.querySelectorAll('[data-unit]'),
    areaValue: $('areaValue'), sizePreset: $('sizePreset'),
    basis: $('basis'), ratio: $('ratio'), other: $('other'),
    price: $('price'), pricePreset: $('pricePreset'), priceBasis: $('priceBasis'),
    valueHint: $('valueHint'), basisHint: $('basisHint'), ratioHint: $('ratioHint'),
    otherHint: $('otherHint'), priceHint: $('priceHint'), priceBasisHint: $('priceBasisHint'),
    summaryLine: $('summaryLine'),
    resPyeong: $('resPyeong'), resPyeongSub: $('resPyeongSub'),
    resM2: $('resM2'), resM2Sub: $('resM2Sub'),
    resSqft: $('resSqft'), resSqftSub: $('resSqftSub'),
    notices: $('notices'), areaCards: $('areaCards'), details: $('details'),
    diagram: $('diagram'), copyBtn: $('copyBtn'), linkBtn: $('linkBtn'), copyFeedback: $('copyFeedback')
  };

  var state = { unit: 'm2', last: null };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function num(el) {
    var v = parseFloat(String(el.value).replace(/,/g, '').trim());
    return isFinite(v) ? v : NaN;
  }
  function roundTo(v, d) { var m = Math.pow(10, d); return Math.round(v * m) / m; }
  function writeField(el, v, d) { if (!isFinite(v)) { el.value = ''; return; } el.value = String(roundTo(v, d === undefined ? 2 : d)); }

  function syncUnitUI() {
    Array.prototype.forEach.call(els.unitBtns, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-unit') === state.unit ? 'true' : 'false');
    });
    els.valueHint.textContent = 'Enter the number exactly as printed and choose its unit. 1 pyeong = 400/121 m² = 3.305785 m² (not 3.3).';
  }

  function syncStaticHints() {
    els.basisHint.textContent = 'What does the number describe? Exclusive (전용) is inside your door, supply (공급) adds stairs and corridors, contract (계약) adds parking and other common space.';
    els.ratioHint.textContent = 'Exclusive ÷ supply × 100. Korean apartments are usually 70–80%; officetels 30–40%.';
    els.otherHint.textContent = 'Other common area added to supply to make the contract area (parking, management office, community rooms) — often 0 in ads.';
    els.priceBasisHint.textContent = 'Korean listings usually quote price per pyeong on the supply area; exclusive-basis price shows what you pay for usable floor.';
  }

  function setUnit(unit) {
    if (unit === state.unit) return;
    var m2 = PG.toM2(num(els.areaValue), state.unit);
    state.unit = unit;
    syncUnitUI();
    if (isFinite(m2)) writeField(els.areaValue, PG.fromM2(m2, unit), unit === 'sqft' ? 1 : 2);
    els.sizePreset.value = 'custom';
    update();
  }

  function readInput() {
    return {
      value: num(els.areaValue), unit: state.unit, basis: els.basis.value,
      ratio: num(els.ratio), other: num(els.other),
      priceManwon: PG.parsePriceManwon(els.price.value), priceBasis: els.priceBasis.value
    };
  }

  function syncPriceHint() {
    var pm = PG.parsePriceManwon(els.price.value);
    if (!els.price.value.trim()) { els.priceHint.textContent = 'Enter a price in 만원 (10,000 KRW), or in 억/만원 — e.g. 12억 5000 or 125000.'; return; }
    if (!isFinite(pm)) { els.priceHint.textContent = 'Could not read that price. Try “12억 5000”, “12억”, or a number in 만원 such as 125000.'; return; }
    var krw = pm * 10000;
    els.priceHint.textContent = '= ' + PG.fmt.fmtWon(krw) + ' (' + PG.fmt.eokLabel(pm) + ')';
  }

  function update(pushUrl) {
    syncUnitUI();
    els.ratio.disabled = els.basis.value === 'none';
    els.other.disabled = els.basis.value === 'none';
    syncPriceHint();

    var input = readInput();
    var r = PG.calculate(input);
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    var pBit = '<strong>' + esc(PG.fmt.trimNum(r.pyeong.input, 2)) + ' pyeong</strong>';
    var mBit = '<strong>' + esc(PG.fmt.trimNum(r.areaM2, 2)) + ' m²</strong>';
    var sBit = '<strong>' + esc(PG.fmt.trimNum(r.sqft.input, 1)) + ' sq ft</strong>';
    var prefix = r.unit === 'sqft' ? esc(PG.fmt.trimNum(r.value, 2) + ' sq ft') + ' = ' : '';
    var summ = prefix + pBit + ' = ' + mBit + ' = ' + sBit;
    if (r.breakdown) summ += ' · exclusive ' + esc(PG.fmt.trimNum(r.ratio, 1)) + '% → supply ' + esc(PG.fmt.trimNum(r.pyeong.supply, 2)) + ' pyeong (' + esc(PG.fmt.trimNum(r.supplyM2, 1)) + ' m²)';
    els.summaryLine.innerHTML = summ;

    els.resPyeong.textContent = PG.fmt.trimNum(r.pyeong.input, 2) + ' pyeong';
    els.resPyeongSub.textContent = '= ' + PG.fmt.trimNum(r.areaM2, 2) + ' m² · ' + PG.fmt.trimNum(r.sqft.input, 1) + ' sq ft';
    els.resM2.textContent = PG.fmt.trimNum(r.areaM2, 2) + ' m²';
    els.resM2Sub.textContent = r.unit === 'm2' ? 'your number × 1' : (r.unit === 'pyeong' ? PG.fmt.trimNum(r.value, 2) + ' × 3.305785' : PG.fmt.trimNum(r.value, 2) + ' × 0.09290304');
    els.resSqft.textContent = PG.fmt.trimNum(r.sqft.input, 1) + ' sq ft';
    els.resSqftSub.textContent = '1 m² = 10.763910 sq ft · 1 pyeong = 35.583 sq ft';

    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '" data-code="' + esc(n.code) + '">' + esc(n.text) + '</div>';
    }).join('');

    if (r.cards.length) {
      els.areaCards.style.display = '';
      els.areaCards.innerHTML = r.cards.map(function (c) {
        return '<div class="compare-card' + (c.active ? ' best' : '') + '" data-key="' + esc(c.key) + '">' +
          '<div class="k">' + esc(c.name + ' (' + c.ko + ')' + (c.active ? ' · your input' : '')) + '</div>' +
          '<div class="t">' + esc(c.note) + '</div>' +
          '<div class="v">' + esc(PG.fmt.trimNum(c.pyeong, 2) + ' pyeong') + '</div>' +
          '<div class="f">' + esc(PG.fmt.trimNum(c.m2, 1) + ' m² · ' + PG.fmt.trimNum(c.sqft, 0) + ' sq ft') + '</div></div>';
      }).join('');
    } else {
      els.areaCards.innerHTML = '';
      els.areaCards.style.display = 'none';
    }

    var rows = [];
    rows.push(['Your input', PG.fmt.trimNum(r.value, 2) + ' ' + PG.UNIT_LABEL[r.unit] + ' = ' + PG.fmt.trimNum(r.areaM2, 2) + ' m² = ' + PG.fmt.trimNum(r.pyeong.input, 2) + ' pyeong = ' + PG.fmt.trimNum(r.sqft.input, 1) + ' sq ft']);
    rows.push(['Exact factors', '1 pyeong = 400/121 m² = 3.30578512397 m² = 35.5831749 sq ft · 1 m² = 0.3025 pyeong = 10.7639104 sq ft']);
    rows.push(['Formulae', 'm² = pyeong × 400/121 · pyeong = m² × 121/400 · sq ft = m² ÷ 0.09290304']);
    if (r.breakdown) {
      rows.push(['Exclusive ratio', PG.fmt.trimNum(r.ratio, 1) + '% (exclusive ÷ supply × 100)']);
      rows.push(['Exclusive (전용면적)', PG.fmt.trimNum(r.exclM2, 1) + ' m² · ' + PG.fmt.trimNum(r.pyeong.exclusive, 2) + ' pyeong · ' + PG.fmt.trimNum(r.sqft.exclusive, 0) + ' sq ft']);
      rows.push(['Supply (공급면적)', PG.fmt.trimNum(r.supplyM2, 1) + ' m² · ' + PG.fmt.trimNum(r.pyeong.supply, 2) + ' pyeong · ' + PG.fmt.trimNum(r.sqft.supply, 0) + ' sq ft']);
      rows.push(['Contract (계약면적)', PG.fmt.trimNum(r.contractM2, 1) + ' m² · ' + PG.fmt.trimNum(r.pyeong.contract, 2) + ' pyeong · ' + PG.fmt.trimNum(r.sqft.contract, 0) + ' sq ft']);
      rows.push(['Residential common', PG.fmt.trimNum(Math.max(0, r.supplyM2 - r.exclM2), 1) + ' m² · ' + PG.fmt.trimNum(Math.max(0, r.pyeong.supply - r.pyeong.exclusive), 2) + ' pyeong (supply − exclusive)']);
      rows.push(['Other common', PG.fmt.trimNum(r.other, 1) + ' m² · ' + PG.fmt.trimNum(r.other * PG.PYEONG_PER_M2, 2) + ' pyeong (contract − supply)']);
    }
    if (r.price) {
      rows.push(['Price', PG.fmt.fmtWon(r.price.krw) + ' (' + PG.fmt.eokLabel(r.price.manwon) + ')']);
      rows.push(['Price per pyeong — exclusive', PG.fmt.fmtWon(r.price.perPyeong.exclusive) + ' / pyeong (' + PG.fmt.trimNum(r.pyeong.exclusive, 2) + ' pyeong)']);
      rows.push(['Price per pyeong — supply', PG.fmt.fmtWon(r.price.perPyeong.supply) + ' / pyeong (' + PG.fmt.trimNum(r.pyeong.supply, 2) + ' pyeong)']);
      rows.push(['Price per pyeong — contract', PG.fmt.fmtWon(r.price.perPyeong.contract) + ' / pyeong (' + PG.fmt.trimNum(r.pyeong.contract, 2) + ' pyeong)']);
      rows.push(['Price per m² (' + r.priceBasis + ')', PG.fmt.fmtWon(r.price.chosenPerM2) + ' / m²']);
      rows.push(['Price per sq ft (' + r.priceBasis + ')', PG.fmt.fmtWon(r.price.chosenPerSqft) + ' / sq ft']);
    }
    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');

    els.diagram.innerHTML = PG.svgDiagram(r);
    els.copyFeedback.textContent = '';
    if (pushUrl !== false) writeUrl();
  }

  function renderError(msg) {
    state.last = null;
    els.summaryLine.textContent = '—';
    els.resPyeong.textContent = '—'; els.resPyeongSub.textContent = '';
    els.resM2.textContent = '—'; els.resM2Sub.textContent = '';
    els.resSqft.textContent = '—'; els.resSqftSub.textContent = '';
    els.notices.innerHTML = '<div class="notice err">' + esc(msg) + '</div>';
    els.areaCards.innerHTML = '';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
  }

  /* ---------- URL state ---------- */
  function writeUrl() {
    try {
      var q = new URLSearchParams();
      q.set('v', String(roundTo(num(els.areaValue), 2)));
      q.set('u', state.unit);
      q.set('b', els.basis.value);
      q.set('r', String(roundTo(num(els.ratio), 1)));
      q.set('o', String(roundTo(num(els.other), 1)));
      q.set('p', String(roundTo(PG.parsePriceManwon(els.price.value), 2)));
      q.set('pb', els.priceBasis.value);
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* ignore */ }
  }

  function applyParams(p) {
    var u = p.get('u'); if (u === 'm2' || u === 'pyeong' || u === 'sqft') state.unit = u;
    var v = p.get('v'); if (v !== null && isFinite(parseFloat(v))) els.areaValue.value = String(parseFloat(v));
    var b = p.get('b'); if (b === 'exclusive' || b === 'supply' || b === 'contract' || b === 'none') els.basis.value = b;
    var r = p.get('r'); if (r !== null && isFinite(parseFloat(r))) els.ratio.value = r;
    var o = p.get('o'); if (o !== null && isFinite(parseFloat(o))) els.other.value = o;
    var pr = p.get('p'); if (pr !== null && isFinite(parseFloat(pr))) els.price.value = String(parseFloat(pr));
    var pb = p.get('pb'); if (pb === 'exclusive' || pb === 'supply' || pb === 'contract') els.priceBasis.value = pb;
    els.sizePreset.value = 'custom';
    els.pricePreset.value = 'custom';
  }

  /* ---------- events ---------- */
  Array.prototype.forEach.call(els.unitBtns, function (b) {
    b.addEventListener('click', function () { setUnit(b.getAttribute('data-unit')); });
  });

  els.sizePreset.addEventListener('change', function () {
    var v = els.sizePreset.value;
    if (v === 'custom') return;
    var parts = v.split('|');
    var val = parseFloat(parts[0]), u = parts[1];
    state.unit = u;
    els.areaValue.value = val;
    syncUnitUI();
    update();
  });

  els.areaValue.addEventListener('input', function () {
    els.sizePreset.value = 'custom';
    update();
  });
  els.basis.addEventListener('change', function () { update(); });
  ['ratio', 'other'].forEach(function (k) { els[k].addEventListener('input', function () { update(); }); });

  els.price.addEventListener('input', function () {
    els.pricePreset.value = 'custom';
    update();
  });
  els.pricePreset.addEventListener('change', function () {
    var v = els.pricePreset.value;
    if (v === 'custom') return;
    els.price.value = v;
    update();
  });
  els.priceBasis.addEventListener('change', function () { update(); });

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
    copyText(PG.summaryText(state.last), function (ok) {
      els.copyFeedback.textContent = ok ? 'Area and price summary copied to your clipboard.' : 'Copy failed — select the text in the results and copy manually.';
    });
  });
  els.linkBtn.addEventListener('click', function () {
    copyText(location.href, function (ok) {
      els.copyFeedback.textContent = ok ? 'Share link copied — it reopens this exact setup.' : 'Copy failed — copy the address bar URL instead.';
    });
  });

  /* ---------- init ---------- */
  (function init() {
    var D = PG.DEFAULTS;
    els.sizePreset.innerHTML = '<option value="custom">Custom area</option>' + PG.AREA_PRESETS.map(function (p) {
      return '<option value="' + p.v + '|' + p.u + '">' + esc(p.label) + '</option>';
    }).join('');
    els.pricePreset.innerHTML = '<option value="custom">Custom price</option>' + PG.PRICE_PRESETS.map(function (p) {
      return '<option value="' + p.manwon + '">' + esc(p.label) + '</option>';
    }).join('');

    state.unit = D.unit;
    els.areaValue.value = String(D.value);
    els.basis.value = D.basis;
    els.ratio.value = String(D.ratio);
    els.other.value = String(D.other);
    els.price.value = String(D.priceManwon);
    els.priceBasis.value = D.priceBasis;
    els.sizePreset.value = 'custom';
    els.pricePreset.value = 'custom';

    var p = new URLSearchParams(location.search);
    if (p.toString()) applyParams(p);
    syncUnitUI();
    syncStaticHints();
    update();
  })();
})();
