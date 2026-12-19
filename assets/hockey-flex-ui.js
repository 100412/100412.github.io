/* Hockey Stick Flex Calculator — UI bindings */
(function () {
  'use strict';
  var HF = window.HockeyFlex;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    weightUnitBtns: document.querySelectorAll('[data-wu]'),
    heightUnitBtns: document.querySelectorAll('[data-hu]'),
    weight: $('weight'), weightLabel: $('weightLabel'), weightHint: $('weightHint'),
    heightFtIn: $('heightFtIn'), heightCmWrap: $('heightCmWrap'),
    hFt: $('hFt'), hIn: $('hIn'), hCm: $('hCm'), heightHint: $('heightHint'),
    ref: $('ref'), category: $('category'), catHint: $('catHint'),
    stockLen: $('stockLen'), stockHint: $('stockHint'), guidelineHint: $('guidelineHint'),
    desiredLen: $('desiredLen'), desiredHint: $('desiredHint'),
    cutIn: $('cutIn'), cutHint: $('cutHint'),
    position: $('position'), shot: $('shot'), rate: $('rate'),
    summaryLine: $('summaryLine'),
    resBuy: $('resBuy'), resBuySub: $('resBuySub'),
    resPlays: $('resPlays'), resPlaysSub: $('resPlaysSub'),
    notices: $('notices'), compareGrid: $('compareGrid'), altRow: $('altRow'),
    details: $('details'), diagram: $('diagram'),
    copyBtn: $('copyBtn'), linkBtn: $('linkBtn'), copyFeedback: $('copyFeedback')
  };

  var state = {
    last: null,
    weightUnit: 'lb',
    heightUnit: 'ftin',
    prevAutoCat: null
  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function num(v) { return parseFloat(v); }
  function inputNum(v, d) { var m = Math.pow(10, d === undefined ? 2 : d); return String(Math.round(v * m) / m); }

  /* ---------- unit conversion for the inputs ---------- */
  function readWeightLb() {
    var v = num(els.weight.value);
    if (!isFinite(v)) return NaN;
    return state.weightUnit === 'lb' ? v : v * HF.LB_PER_KG;
  }
  function readHeightIn() {
    if (state.heightUnit === 'ftin') {
      var ft = num(els.hFt.value), inch = num(els.hIn.value);
      if (!isFinite(ft)) ft = 0;
      if (!isFinite(inch)) inch = 0;
      return ft * 12 + inch;
    }
    var cm = num(els.hCm.value);
    if (!isFinite(cm)) return NaN;
    return cm / HF.CM_PER_IN;
  }
  function writeWeightFromLb(lb) {
    if (state.weightUnit === 'lb') els.weight.value = inputNum(lb, 1);
    else els.weight.value = inputNum(lb / HF.LB_PER_KG, 2);
  }
  function writeHeightFromIn(totalIn) {
    var r = Math.round(totalIn * 2) / 2;
    var ft = Math.floor(r / 12), inch = r - ft * 12;
    els.hFt.value = String(ft);
    els.hIn.value = inputNum(inch, 1);
    els.hCm.value = inputNum(r * HF.CM_PER_IN, 1);
  }

  /* ---------- input assembly ---------- */
  function readInput() {
    return {
      weightLb: readWeightLb(),
      heightIn: readHeightIn(),
      ref: els.ref.value,
      category: els.category.value,
      stockLen: num(els.stockLen.value),
      desiredLen: num(els.desiredLen.value),
      cutIn: num(els.cutIn.value),
      position: els.position.value,
      shot: els.shot.value,
      rate: num(els.rate.value)
    };
  }

  /* ---------- linked length fields (stock / desired / cut) ---------- */
  function resolvedCat() {
    var h = readHeightIn(), w = readWeightLb();
    if (els.category.value !== 'auto') return els.category.value;
    if (!isFinite(h) || !isFinite(w) || h <= 0 || w <= 0) return null;
    return HF.autoCategory(h, w);
  }

  function syncLengthFromHeight(updateStockForCat) {
    var catId = resolvedCat();
    if (!catId) return;
    var cat = HF.CATS[catId];
    if (updateStockForCat) els.stockLen.value = String(cat.stock);
    var stock = num(els.stockLen.value);
    var h = readHeightIn();
    if (!isFinite(h) || h <= 0) return;
    var g = HF.guidelineFor(h, els.ref.value, catId);
    var desired = HF.fmt.roundHalf(Math.min(g.value, stock));
    els.desiredLen.value = inputNum(desired, 2);
    els.cutIn.value = inputNum(HF.fmt.roundHalf(stock - desired), 2);
  }

  /* ---------- hints ---------- */
  function updateHints() {
    var catId = resolvedCat();
    var cat = catId ? HF.CATS[catId] : null;
    var h = readHeightIn();
    var wLb = readWeightLb();

    els.weightLabel.textContent = 'Body weight (' + state.weightUnit + ')';
    if (isFinite(wLb) && wLb > 0) {
      els.weightHint.textContent = state.weightUnit === 'lb'
        ? '≈ ' + HF.fmt.fmtKg(wLb) + ' · weight ÷ 2 = ' + HF.fmt.fmtFlex(wLb / 2) + ' flex baseline'
        : '≈ ' + HF.fmt.fmtLb(wLb) + ' · weight ÷ 2 = ' + HF.fmt.fmtFlex(wLb / 2) + ' flex baseline';
    } else {
      els.weightHint.textContent = 'Your weight sets the starting flex (weight in lb ÷ 2).';
    }

    if (isFinite(h) && h > 0) {
      els.heightHint.textContent = '≈ ' + HF.fmt.fmtHeight(h) + (cat ? ' · usual ' + cat.name + ' length ' + cat.lenMin + '–' + cat.lenMax + ' in' : '');
    } else {
      els.heightHint.textContent = 'Height sets the category and the chin/nose length guideline.';
    }

    if (cat) {
      els.catHint.textContent = (els.category.value === 'auto' ? 'Auto-detected: ' : 'Selected: ') + cat.name +
        ' · usual ' + cat.flexCommon + ' flex · ' + cat.lenMin + '–' + cat.lenMax + ' in sticks (age ' + cat.age + ').';
      els.stockHint.textContent = 'Common ' + cat.name + ' stock length: ' + cat.stock + ' in (usual range ' + cat.lenMin + '–' + cat.lenMax +
        ' in). Check the product page — CCM 70–85 flex is 60 in, 95 flex is 62 in; Bauer 87 flex is 62 in.';
      if (isFinite(h) && h > 0) {
        var g = HF.guidelineFor(h, els.ref.value, catId);
        var r = HF.REFS[els.ref.value];
        els.guidelineHintText = 'Guideline (' + r.short + '): ' + HF.fmt.fmtIn(g.value) +
          ' — ' + (r.id === 'skates' ? '0.87 × height + 1.5 in for skates' : '0.93 × height') +
          (g.clampedByRange ? ', pulled into the ' + cat.name + ' range ' + cat.lenMin + '–' + cat.lenMax + ' in' : '') + '.';
      } else {
        els.guidelineHintText = 'Guideline: top at chin in skates (0.87 × height + 1.5 in) or nose in shoes (0.93 × height).';
      }
      if (els.guidelineHint) els.guidelineHint.textContent = els.guidelineHintText;
      var desired = num(els.desiredLen.value), cut = num(els.cutIn.value);
      if (isFinite(desired)) {
        els.desiredHint.textContent = 'Suggested: ' + HF.fmt.fmtIn(HF.fmt.roundHalf(Math.min(HF.guidelineFor(h, els.ref.value, catId).value, num(els.stockLen.value)))) +
          ' (guideline, capped at your stock length). Editable — most players cut a little shorter than the chin guideline.';
      }
      var rate = num(els.rate.value);
      if (isFinite(cut) && isFinite(rate)) {
        if (cut > 0) els.cutHint.textContent = '+ = cut off the top. Cutting ' + HF.fmt.fmtIn(cut) + ' at ' + HF.fmt.trimNum(rate, 2) + ' flex/in makes it play ~' + HF.fmt.trimNum(rate * cut, 1) + ' flex stiffer.';
        else if (cut < 0) els.cutHint.textContent = '− = add an extension. A ' + HF.fmt.fmtIn(Math.abs(cut)) + ' plug makes it play ~' + HF.fmt.trimNum(rate * Math.abs(cut), 1) + ' flex softer.';
        else els.cutHint.textContent = 'No cut or extension — the stick plays at its rated flex. Enter a positive number to cut, negative to extend.';
      }
    }
  }

  /* ---------- rendering ---------- */
  function update(pushUrl) {
    updateHints();
    var input = readInput();
    var r = HF.calculate(input);
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    var cutTxt = r.cutIn > 0 ? 'cut ' + HF.fmt.fmtIn(r.cutIn) : r.cutIn < 0 ? 'extend ' + HF.fmt.fmtIn(Math.abs(r.cutIn)) : 'no cut';
    var playsHead = '~' + Math.round(r.playsAs);
    els.summaryLine.innerHTML = 'Buy <strong>' + r.buyFlex + '</strong> flex · ' + esc(cutTxt) + ' → plays <strong>' + esc(playsHead) + '</strong>';

    els.resBuy.textContent = r.buyFlex + ' flex';
    els.resBuySub.textContent = 'recommended purchase flex · shop window ' + r.windowLow + '–' + r.windowHigh + ' · ideal ' + HF.fmt.trimNum(r.rawBuy, 1);
    els.resPlays.textContent = playsHead;
    els.resPlaysSub.textContent = 'effective feel (' + HF.fmt.fmtFlex(r.playsAs) + ' exact) after ' + (r.cutIn > 0 ? 'cutting ' + HF.fmt.fmtIn(r.cutIn) : r.cutIn < 0 ? 'extending ' + HF.fmt.fmtIn(Math.abs(r.cutIn)) : 'no length change') + ' at ' + HF.fmt.trimNum(r.rate, 2) + ' flex/in';

    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '" data-code="' + esc(n.code) + '">' + esc(n.text) + '</div>';
    }).join('');

    /* comparison cards: the three rules side by side plus the purchase answer */
    var cutDelta = r.rate * r.cutIn;
    var cards = [];
    cards.push({
      tag: 'Rule A · baseline', title: 'Weight ÷ 2', big: HF.fmt.fmtFlex(r.baseFlex) + ' flex',
      f: 'Classic starting rule (Pure Hockey, CCM): ' + HF.fmt.fmtLb(r.weightLb) + ' ÷ 2 = ' + HF.fmt.trimNum(r.baseFlex, 1) + '. Ignores position, shot and stick length.'
    });
    cards.push({
      tag: 'Rule B · preference', title: 'Shot & position tuned', big: HF.fmt.fmtFlex(r.targetFlex) + ' flex',
      f: HF.fmt.trimNum(r.baseFlex, 1) + (r.posAdj >= 0 ? ' + ' : ' − ') + Math.abs(r.posAdj) + ' (' + (r.position === 'defense' ? 'defense' : 'forward') + ')' +
        (r.shotAdj >= 0 ? ' + ' : ' − ') + Math.abs(r.shotAdj) + ' (' + (r.shot === 'slap' ? 'slap' : 'wrist/snap') + ') = ' + HF.fmt.trimNum(r.targetFlex, 1) + ' target feel.'
    });
    cards.push({
      tag: 'Rule C · length', title: 'Cut / extension correction', big: (cutDelta >= 0 ? '+' : '−') + HF.fmt.trimNum(Math.abs(cutDelta), 1) + ' flex',
      f: r.cutIn === 0 ? 'No length change: the flex number stays at the rated value.' :
        HF.fmt.trimNum(r.rate, 2) + '/in × ' + HF.fmt.fmtIn(Math.abs(r.cutIn)) + ' (' + (r.cutIn > 0 ? 'cut' : 'extension') + ') → ' + HF.fmt.fmtIn(r.stockLen) + ' becomes ' + HF.fmt.fmtIn(r.finalLen) + '.'
    });
    cards.push({
      tag: 'Answer · buy this', title: 'Purchase flex', big: r.buyFlex + ' flex', highlight: true,
      f: 'Ideal ' + HF.fmt.trimNum(r.rawBuy, 1) + ' → nearest stocked ' + r.buyFlex + '. ' + (r.cutIn > 0 ? 'Cut ' + HF.fmt.fmtIn(r.cutIn) : r.cutIn < 0 ? 'Extend ' + HF.fmt.fmtIn(Math.abs(r.cutIn)) : 'Uncut') + ' → plays ' + playsHead + '.'
    });
    els.compareGrid.innerHTML = cards.map(function (c) {
      return '<div class="compare-card' + (c.highlight ? ' best' : '') + '">' +
        '<div class="k">' + esc(c.tag) + '</div>' +
        '<div class="t">' + esc(c.title) + '</div>' +
        '<div class="v">' + esc(c.big) + '</div>' +
        '<div class="f">' + esc(c.f) + '</div></div>';
    }).join('');

    if (r.neighbors.length) {
      els.altRow.innerHTML = '<span class="alt-label">Neighbouring stocked flexes after ' + (r.cutIn > 0 ? 'the cut' : r.cutIn < 0 ? 'the extension' : 'no change') + ':</span> ' +
        r.neighbors.map(function (n) {
          return '<span class="pill info">' + n.flex + ' → plays ~' + n.playsRounded + '</span>';
        }).join(' ');
    } else {
      els.altRow.innerHTML = '';
    }

    var rows = [];
    rows.push(['Resolved category', r.category.name + (r.categoryAuto ? ' (auto from height & weight)' : ' (manual)') + ' · usual ' + r.category.flexCommon + ' flex']);
    rows.push(['Height', HF.fmt.fmtHeight(r.heightIn) + ' · ' + r.refShort + ' guideline ' + HF.fmt.fmtIn(r.guidelineIn)]);
    rows.push(['Stick length', 'Stock ' + HF.fmt.fmtIn(r.stockLen) + ' ' + (r.cutIn > 0 ? '− cut ' + HF.fmt.fmtIn(r.cutIn) : r.cutIn < 0 ? '+ extension ' + HF.fmt.fmtIn(Math.abs(r.cutIn)) : '') + ' = ' + HF.fmt.fmtIn(r.finalLen)]);
    rows.push(['Weight ÷ 2 baseline', HF.fmt.fmtFlex(r.baseFlex) + ' flex (' + HF.fmt.fmtLb(r.weightLb) + ' ÷ 2)']);
    rows.push(['Preference adjustment', (r.adj >= 0 ? '+' : '') + r.adj + ' flex (position ' + (r.posAdj >= 0 ? '+' : '') + r.posAdj + ', shot ' + (r.shotAdj >= 0 ? '+' : '') + r.shotAdj + ', capped at ±' + HF.ADJ_CAP + ')']);
    rows.push(['Tuned target feel', HF.fmt.fmtFlex(r.targetFlex) + ' flex (' + r.category.name + ' range ' + r.category.fMin + '–' + r.category.fMax + ')']);
    rows.push(['Cut rate used', HF.fmt.trimNum(r.rate, 2) + ' flex per inch · change from length ' + (r.cutIn >= 0 ? '+' : '−') + HF.fmt.trimNum(Math.abs(r.rate * r.cutIn), 1) + ' flex']);
    rows.push(['Ideal uncut purchase', HF.fmt.trimNum(r.rawBuy, 1) + ' flex → stocked ' + r.buyFlex + ' flex' + (Math.abs(r.buySnappedBy) > 1e-9 ? ' (' + (r.buySnappedBy > 0 ? '+' : '') + HF.fmt.trimNum(r.buySnappedBy, 1) + ')' : '')]);
    rows.push(['Estimated feel after length change', '~' + HF.fmt.fmtFlex(r.playsAs) + ' flex (' + r.buyFlex + ' + ' + HF.fmt.trimNum(r.rate, 2) + ' × ' + HF.fmt.trimNum(r.cutIn, 2) + ')']);

    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');

    els.diagram.innerHTML = HF.svgDiagram(r);
    els.copyFeedback.textContent = '';
    if (pushUrl !== false) writeUrl(input);
  }

  function renderError(msg) {
    state.last = null;
    els.summaryLine.textContent = '—';
    els.resBuy.textContent = '—'; els.resBuySub.textContent = '';
    els.resPlays.textContent = '—'; els.resPlaysSub.textContent = '';
    els.compareGrid.innerHTML = '';
    els.altRow.innerHTML = '';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
    els.notices.innerHTML = '<div class="notice err">' + esc(msg) + '</div>';
  }

  /* ---------- URL state ---------- */
  function writeUrl(input) {
    try {
      var q = new URLSearchParams();
      q.set('w', HF.fmt.trimNum(input.weightLb, 1));
      q.set('wu', state.weightUnit);
      q.set('h', HF.fmt.trimNum(input.heightIn, 2));
      q.set('hu', state.heightUnit);
      q.set('ref', input.ref);
      q.set('cat', input.category);
      q.set('stock', String(input.stockLen));
      q.set('len', String(input.desiredLen));
      q.set('cut', String(input.cutIn));
      q.set('pos', input.position);
      q.set('shot', input.shot);
      q.set('rate', String(input.rate));
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* ignore */ }
  }

  function applyParams(p) {
    var wu = p.get('wu'); if (wu === 'kg' || wu === 'lb') state.weightUnit = wu;
    var hu = p.get('hu'); if (hu === 'cm' || hu === 'ftin') state.heightUnit = hu;
    var w = p.get('w'), h = p.get('h');
    if (w !== null && isFinite(parseFloat(w))) {
      state.weightUnit = wu === 'kg' ? 'kg' : state.weightUnit;
      els.weight.value = w;
    }
    if (h !== null && isFinite(parseFloat(h))) {
      writeHeightFromIn(parseFloat(h));
    }
    var ref = p.get('ref'); if (ref && HF.REFS[ref]) els.ref.value = ref;
    var cat = p.get('cat'); if (cat && (cat === 'auto' || HF.CATS[cat])) els.category.value = cat;
    function setIf(el, key) { var v = p.get(key); if (v !== null && isFinite(parseFloat(v))) el.value = v; }
    setIf(els.stockLen, 'stock'); setIf(els.desiredLen, 'len'); setIf(els.cutIn, 'cut');
    var pos = p.get('pos'); if (pos && HF.POS_ADJ.hasOwnProperty(pos)) els.position.value = pos;
    var shot = p.get('shot'); if (shot && HF.SHOT_ADJ.hasOwnProperty(shot)) els.shot.value = shot;
    var rate = p.get('rate'); if (rate !== null && isFinite(parseFloat(rate))) els.rate.value = String(parseFloat(rate));
    if (!els.rate.value) { els.rate.value = String(HF.DEFAULTS.rate); }
  }

  /* ---------- unit toggles ---------- */
  function syncUnitUI() {
    Array.prototype.forEach.call(els.weightUnitBtns, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-wu') === state.weightUnit ? 'true' : 'false');
    });
    Array.prototype.forEach.call(els.heightUnitBtns, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-hu') === state.heightUnit ? 'true' : 'false');
    });
    els.heightFtIn.hidden = state.heightUnit !== 'ftin';
    els.heightCmWrap.hidden = state.heightUnit !== 'cm';
  }
  function setWeightUnit(unit) {
    if (unit === state.weightUnit) return;
    var lb = readWeightLb();
    state.weightUnit = unit;
    syncUnitUI();
    if (isFinite(lb)) writeWeightFromLb(lb);
    update();
  }
  function setHeightUnit(unit) {
    if (unit === state.heightUnit) return;
    var inches = readHeightIn();
    state.heightUnit = unit;
    syncUnitUI();
    if (isFinite(inches)) writeHeightFromIn(inches);
    update();
  }

  /* ---------- events ---------- */
  Array.prototype.forEach.call(els.weightUnitBtns, function (b) {
    b.addEventListener('click', function () { setWeightUnit(b.getAttribute('data-wu')); });
  });
  Array.prototype.forEach.call(els.heightUnitBtns, function (b) {
    b.addEventListener('click', function () { setHeightUnit(b.getAttribute('data-hu')); });
  });

  els.weight.addEventListener('input', function () { update(); });
  [els.hFt, els.hIn, els.hCm].forEach(function (el) {
    el.addEventListener('input', function () {
      var catId = resolvedCat();
      if (catId !== state.prevAutoCat && els.category.value === 'auto') {
        els.stockLen.value = String(HF.CATS[catId].stock);
        state.prevAutoCat = catId;
      }
      syncLengthFromHeight(false);
      update();
    });
  });
  els.ref.addEventListener('change', function () { syncLengthFromHeight(false); update(); });
  els.category.addEventListener('change', function () {
    syncLengthFromHeight(true);
    var cid = resolvedCat(); if (cid) state.prevAutoCat = cid;
    update();
  });
  els.stockLen.addEventListener('input', function () {
    var stock = num(els.stockLen.value), desired = num(els.desiredLen.value);
    if (isFinite(stock) && isFinite(desired)) els.cutIn.value = inputNum(HF.fmt.roundHalf(stock - desired), 2);
    update();
  });
  els.desiredLen.addEventListener('input', function () {
    var stock = num(els.stockLen.value), desired = num(els.desiredLen.value);
    if (isFinite(stock) && isFinite(desired)) els.cutIn.value = inputNum(HF.fmt.roundHalf(stock - desired), 2);
    update();
  });
  els.cutIn.addEventListener('input', function () {
    var stock = num(els.stockLen.value), cut = num(els.cutIn.value);
    if (isFinite(stock) && isFinite(cut)) els.desiredLen.value = inputNum(HF.fmt.roundHalf(stock - cut), 2);
    update();
  });
  els.position.addEventListener('change', function () { update(); });
  els.shot.addEventListener('change', function () { update(); });
  els.rate.addEventListener('change', function () { update(); });
  els.rate.addEventListener('input', function () { update(); });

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
    } else {
      fallbackCopy(text, done);
    }
  }
  els.copyBtn.addEventListener('click', function () {
    if (!state.last) return;
    copyText(HF.summaryText(state.last), function (ok) {
      els.copyFeedback.textContent = ok ? 'Settings summary copied to your clipboard.' : 'Copy failed — select the text in the results and copy manually.';
    });
  });
  els.linkBtn.addEventListener('click', function () {
    copyText(location.href, function (ok) {
      els.copyFeedback.textContent = ok ? 'Share link copied — it reopens this exact setup.' : 'Copy failed — copy the address bar URL instead.';
    });
  });

  /* ---------- init ---------- */
  (function init() {
    var D = HF.DEFAULTS;
    state.weightUnit = 'lb';
    state.heightUnit = 'ftin';
    els.weight.value = String(D.weightLb);
    writeHeightFromIn(D.heightIn);
    els.ref.value = D.ref;
    els.category.value = D.category;
    els.stockLen.value = String(D.stockLen);
    els.desiredLen.value = String(D.desiredLen);
    els.cutIn.value = String(D.cutIn);
    els.position.value = D.position;
    els.shot.value = D.shot;
    els.rate.innerHTML = HF.RATES.map(function (r) {
      return '<option value="' + r.value + '">' + esc(r.name) + '</option>';
    }).join('');
    els.rate.value = String(D.rate);

    var p = new URLSearchParams(location.search);
    if (p.toString()) applyParams(p);

    syncUnitUI();
    var cid = resolvedCat(); if (cid) state.prevAutoCat = cid;
    update();
  })();
})();
