/* Cabinet Door Overlay & Size Calculator — UI bindings (ToolShelf tool #4) */
(function () {
  'use strict';
  var CD = window.CabinetDoor;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    unitBtns: document.querySelectorAll('[data-unit]'),
    openW: $('openW'), openH: $('openH'), openHint: $('openHint'),
    ctype: $('ctype'), config: $('config'),
    hingePreset: $('hingePreset'), hingeHint: $('hingeHint'),
    sameAll: $('sameAll'),
    ol: $('ol'), or: $('or'), ot: $('ot'), ob: $('ob'),
    revealSel: $('revealSel'), revealHint: $('revealHint'),
    gap: $('gap'), gapHint: $('gapHint'), gapLabel: $('gapLabel'),
    prec: $('prec'), precHint: $('precHint'),
    drawerMeets: $('drawerMeets'),
    frameStile: $('frameStile'), frameHint: $('frameHint'),
    cutOn: $('cutOn'), cutFields: $('cutFields'),
    stileW: $('stileW'), railW: $('railW'), tenon: $('tenon'), groove: $('groove'),
    fieldPreset: $('fieldPreset'), fieldOverlay: $('fieldOverlay'), fieldReveal: $('fieldReveal'),
    fieldGap: $('fieldGap'), fieldDrawer: $('fieldDrawer'), fieldFrame: $('fieldFrame'),
    summaryLine: $('summaryLine'),
    resWLabel: $('resWLabel'), resW: $('resW'), resWSub: $('resWSub'),
    resHLabel: $('resHLabel'), resH: $('resH'), resHSub: $('resHSub'),
    notices: $('notices'), compareGrid: $('compareGrid'), hingePills: $('hingePills'),
    details: $('details'), cutCard: $('cutCard'), cutList: $('cutList'), cutTitle: $('cutTitle'),
    diagram: $('diagram'), copyBtn: $('copyBtn'), linkBtn: $('linkBtn'), copyFeedback: $('copyFeedback')
  };

  var state = { unit: 'in', last: null };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function fmt(v_s) { return v_s; }

  /* ---------- units for the opening inputs ---------- */
  function readOpeningInches(el) {
    return CD.parseLength(el.value, state.unit);
  }
  function writeOpening(el, inches) {
    if (!isFinite(inches)) { el.value = ''; return; }
    if (state.unit === 'mm') el.value = String(Math.round(inches * CD.MM_PER_IN * 10) / 10);
    else el.value = CD.fmt.trimNum(inches, 4);
  }
  function syncUnitUI() {
    Array.prototype.forEach.call(els.unitBtns, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-unit') === state.unit ? 'true' : 'false');
    });
    els.openHint.innerHTML = state.unit === 'mm'
      ? 'Millimetres — the result still shows inches as fractions, decimals and mm.'
      : 'Type a decimal (14.5) or a fraction (14-1/2 or 14 1/2). Width × height, inside the face frame (or the box for frameless).';
  }
  function setUnit(unit) {
    if (unit === state.unit) return;
    var w = readOpeningInches(els.openW), h = readOpeningInches(els.openH);
    state.unit = unit;
    syncUnitUI();
    if (isFinite(w)) writeOpening(els.openW, w);
    if (isFinite(h)) writeOpening(els.openH, h);
    update();
  }

  /* ---------- reveal options depend on the cabinet type ---------- */
  function buildRevealOptions(ctype, keepValue) {
    var list = ctype === 'fl' ? CD.REVEAL_FRAMELESS : CD.REVEAL_INSET;
    els.revealSel.innerHTML = list.map(function (o) {
      return '<option value="' + o.value + '">' + esc(o.label) + '</option>';
    }).join('');
    var found = list.some(function (o) { return Math.abs(o.value - keepValue) < 1e-9; });
    if (!found) {
      var def = ctype === 'fl' ? 0.0625 : 0.125;
      if (!list.some(function (o) { return Math.abs(o.value - def) < 1e-9; })) def = list[0].value;
      els.revealSel.value = String(def);
    } else {
      els.revealSel.value = String(keepValue);
    }
  }

  /* ---------- show / hide fields ---------- */
  function syncFields() {
    var ctype = els.ctype.value, config = els.config.value;
    els.fieldPreset.hidden = ctype !== 'ff';
    els.fieldOverlay.hidden = ctype !== 'ff';
    els.fieldReveal.hidden = ctype === 'ff';
    els.fieldFrame.hidden = ctype !== 'ff';
    els.fieldGap.hidden = config === 'single';
    els.fieldDrawer.hidden = config !== 'drawer';
    els.cutFields.hidden = !els.cutOn.checked;
    els.gapLabel.textContent = config === 'drawer' ? 'Gap between fronts that meet (in)' : 'Center gap between the pair (in)';
    els.revealHint.textContent = ctype === 'fl'
      ? 'Frameless full overlay: the door covers the box edge and stops this far short on each side (per side).'
      : 'Inset doors sit inside the opening; the reveal is the gap left on every side (per side).';
    els.gapHint.textContent = config === 'drawer'
      ? 'Where two drawer fronts meet on a shared rail, each loses half this gap (1/16" for a 1/8" gap).'
      : 'Standard 1/8" between paired doors (Rockler, Cabinet Now, Hampton Bay).';
  }

  /* ---------- hints ---------- */
  function updateHints() {
    els.frameHint.textContent = 'Used only for the shared-stile check in the notices below. Typical face frame stiles are 1-1/2" to 2" wide.';
    els.precHint.textContent = 'Rounded output to the nearest 1/16", 1/32" (the shop standard) or 1/64". WalzCraft: order to the nearest 1/32" in inches.';
  }

  /* ---------- input assembly ---------- */
  function readInput() {
    var ctype = els.ctype.value, config = els.config.value;
    return {
      widthIn: readOpeningInches(els.openW),
      heightIn: readOpeningInches(els.openH),
      unit: state.unit,
      ctype: ctype, config: config,
      ol: CD.parseInches(els.ol.value), or: CD.parseInches(els.or.value),
      ot: CD.parseInches(els.ot.value), ob: CD.parseInches(els.ob.value),
      reveal: parseFloat(els.revealSel.value),
      gap: CD.parseInches(els.gap.value),
      prec: parseInt(els.prec.value, 10),
      drawerMeets: els.drawerMeets.value,
      frameStile: CD.parseInches(els.frameStile.value),
      stileW: CD.parseInches(els.stileW.value), railW: CD.parseInches(els.railW.value),
      tenon: CD.parseInches(els.tenon.value), groove: CD.parseInches(els.groove.value),
      cutOn: els.cutOn.checked
    };
  }

  /* ---------- rendering ---------- */
  function update(pushUrl) {
    syncFields();
    updateHints();
    var input = readInput();
    var r = CD.calculate(input);
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    /* summary line */
    var lead = r.config === 'pair' ? 'Pair of doors — each ' : (r.config === 'drawer' ? 'Drawer front — ' : 'Single door — ');
    els.summaryLine.innerHTML = esc(lead) + '<strong>' + esc(r.wStr) + ' × ' + esc(r.hStr) + '</strong>' +
      (r.qty === 2 ? ' <span style="font-weight:600">(×2)</span>' : '') +
      ' · <span style="font-weight:600">' + esc(r.ctypeName) + '</span>';

    /* main metrics */
    els.resWLabel.textContent = r.config === 'pair' ? 'Each door width (×2)' : (r.config === 'drawer' ? 'Drawer front width' : 'Door width');
    els.resHLabel.textContent = r.config === 'pair' ? 'Each door height (×2)' : (r.config === 'drawer' ? 'Drawer front height' : 'Door height');
    els.resW.textContent = r.wStr;
    els.resH.textContent = r.hStr;
    els.resWSub.textContent = CD.fmt.trimNum(r.roundedW, 4) + ' in · ' + CD.fmt.fmtMm(r.roundedW) + ' · exact ' + CD.fmt.trimNum(r.doorW, 4) + ' in';
    els.resHSub.textContent = CD.fmt.trimNum(r.roundedH, 4) + ' in · ' + CD.fmt.fmtMm(r.roundedH) + ' · exact ' + CD.fmt.trimNum(r.doorH, 4) + ' in';

    /* notices */
    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '" data-code="' + esc(n.code) + '">' + esc(n.text) + '</div>';
    }).join('');

    /* compare cards */
    els.compareGrid.innerHTML = r.cards.map(function (c) {
      return '<div class="compare-card' + (c.active ? ' best' : '') + '" data-key="' + esc(c.key) + '">' +
        '<div class="k">' + esc(c.tag) + (c.active ? ' · your setup' : '') + '</div>' +
        '<div class="t">' + esc(c.title) + '</div>' +
        '<div class="v">' + esc(c.wStr) + ' × ' + esc(c.hStr) + '</div>' +
        '<div class="f">' + esc(c.f) + '</div></div>';
    }).join('');

    /* hinge pills */
    els.hingePills.innerHTML = r.hingePills.map(function (t) {
      return '<span class="pill info">' + esc(t) + '</span>';
    }).join(' ');

    /* details */
    var rows = [];
    rows.push(['Cabinet type', r.ctypeName]);
    rows.push(['Configuration', r.configName + (r.qty === 2 ? ' (2 doors)' : '')]);
    rows.push(['Opening (input)', CD.fmt.fmtFrac(r.widthIn, r.denom) + ' W × ' + CD.fmt.fmtFrac(r.heightIn, r.denom) + ' H · ' + CD.fmt.trimNum(r.widthIn, 4) + ' × ' + CD.fmt.trimNum(r.heightIn, 4) + ' in · ' + CD.fmt.fmtMm(r.widthIn) + ' × ' + CD.fmt.fmtMm(r.heightIn)]);
    if (r.ctype === 'ff') {
      rows.push(['Overlay (L / R / Top / Bottom)', CD.fmt.fmtFrac(r.ol, r.denom) + ' / ' + CD.fmt.fmtFrac(r.or, r.denom) + ' / ' + CD.fmt.fmtFrac(r.ot, r.denom) + ' / ' + CD.fmt.fmtFrac(r.ob, r.denom)]);
    } else {
      rows.push([r.ctype === 'fl' ? 'Outer reveal (per side)' : 'Inset reveal (per side)', CD.fmt.fmtFrac(r.reveal, r.denom) + ' (' + CD.fmt.trimNum(r.reveal * CD.MM_PER_IN, 2) + ' mm)']);
    }
    if (r.config === 'pair') rows.push(['Center gap', CD.fmt.fmtFrac(r.gap, r.denom)]);
    if (r.config === 'drawer') rows.push(['Drawer front clearance', r.meetEdges ? r.meetEdges + ' × ' + CD.fmt.fmtFrac(r.gap / 2, r.denom) + ' removed for the ' + CD.fmt.fmtFrac(r.gap, r.denom) + ' shared gap' : 'No shared edges — ' + CD.fmt.fmtFrac(r.gap, r.denom) + ' gap applies only where this front meets another']);
    rows.push(['Width formula', r.formulaW + ' in']);
    rows.push(['Height formula', r.formulaH + ' in']);
    rows.push(['Exact size (unrounded)', CD.fmt.trimNum(r.doorW, 4) + ' × ' + CD.fmt.trimNum(r.doorH, 4) + ' in · ' + CD.fmt.fmtMm(r.doorW) + ' × ' + CD.fmt.fmtMm(r.doorH)]);
    rows.push(['Rounded to nearest 1/' + r.denom + '"', r.sizeStr + (r.dirW === 'exact' && r.dirH === 'exact' ? '' : ' (' + (r.dirW === 'up' || r.dirH === 'up' ? 'rounded up' : 'rounded down') + ')')]);
    if (r.ctype === 'ff') {
      var shared = Math.max(r.ol, r.or);
      rows.push(['Shared-stile check (' + CD.fmt.fmtFrac(r.frameStile, r.denom) + ' stile)', '2 × ' + CD.fmt.fmtFrac(shared, r.denom) + ' = ' + CD.fmt.fmtFrac(2 * shared, r.denom) + ' covered' + (2 * shared + r.gap <= r.frameStile + 1e-9 ? ' · ' + CD.fmt.fmtFrac(r.frameStile - 2 * shared, r.denom) + ' frame shows' : ' · OVERLAP')]);
    }
    if (r.config === 'drawer') {
      rows.push(['Drawer box (side-mount slides)', '≈ ' + CD.fmt.fmtFrac(Math.max(0, r.boxW), r.denom) + ' wide (opening − 1") — the front above is not the box']);
    }
    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');

    /* cut list */
    if (r.cut) {
      els.cutCard.hidden = false;
      els.cutTitle.textContent = 'Frame-and-panel cut list — door ' + r.wStr + ' × ' + r.hStr;
      var c = r.cut;
      els.cutList.innerHTML =
        '<thead><tr><th>Part</th><th class="num">Qty</th><th class="num">Length</th><th class="num">Width</th><th>How it is figured</th></tr></thead>' +
        '<tbody>' +
        '<tr><td><strong>Stiles</strong></td><td class="num">' + c.stiles.qty + '</td><td class="num">' + esc(CD.fmt.fmtFrac(c.stiles.len, r.denom)) + '</td><td class="num">' + esc(CD.fmt.fmtFrac(c.stiles.wid, r.denom)) + '</td><td>Door height × stile width</td></tr>' +
        '<tr><td><strong>Rails</strong></td><td class="num">' + c.rails.qty + '</td><td class="num">' + esc(CD.fmt.fmtFrac(c.rails.len, r.denom)) + '</td><td class="num">' + esc(CD.fmt.fmtFrac(c.rails.wid, r.denom)) + '</td><td>Door width − 2 × stile + 2 × ' + esc(CD.fmt.fmtFrac(c.tenon, r.denom)) + ' tenon</td></tr>' +
        '<tr><td><strong>Panel</strong></td><td class="num">' + c.panel.qty + '</td><td class="num">' + esc(CD.fmt.fmtFrac(c.panel.len, r.denom)) + '</td><td class="num">' + esc(CD.fmt.fmtFrac(c.panel.wid, r.denom)) + '</td><td>Door − frame + 2 × ' + esc(CD.fmt.fmtFrac(c.groove, r.denom)) + ' groove − 1/8" (width) / 1/16" (length) expansion</td></tr>' +
        '</tbody>';
    } else {
      els.cutCard.hidden = true;
      els.cutList.innerHTML = '';
    }

    /* diagram */
    els.diagram.innerHTML = CD.svgDiagram(r);
    els.copyFeedback.textContent = '';
    if (pushUrl !== false) writeUrl(input);
  }

  function renderError(msg) {
    state.last = null;
    els.summaryLine.textContent = '—';
    els.resW.textContent = '—'; els.resWSub.textContent = '';
    els.resH.textContent = '—'; els.resHSub.textContent = '';
    els.compareGrid.innerHTML = '';
    els.hingePills.innerHTML = '';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
    els.cutCard.hidden = true;
    els.notices.innerHTML = '<div class="notice err">' + esc(msg) + '</div>';
  }

  /* ---------- URL state ---------- */
  function writeUrl(input) {
    try {
      var q = new URLSearchParams();
      q.set('w', CD.fmt.trimNum(input.widthIn, 4));
      q.set('h', CD.fmt.trimNum(input.heightIn, 4));
      q.set('u', state.unit);
      q.set('t', input.ctype);
      q.set('c', input.config);
      q.set('ol', CD.fmt.trimNum(input.ol, 4));
      q.set('or', CD.fmt.trimNum(input.or, 4));
      q.set('ot', CD.fmt.trimNum(input.ot, 4));
      q.set('ob', CD.fmt.trimNum(input.ob, 4));
      q.set('rv', CD.fmt.trimNum(input.reveal, 5));
      q.set('gap', CD.fmt.trimNum(input.gap, 4));
      q.set('p', String(input.prec));
      q.set('dm', input.drawerMeets);
      q.set('fs', CD.fmt.trimNum(input.frameStile, 3));
      q.set('sw', CD.fmt.trimNum(input.stileW, 4));
      q.set('rw', CD.fmt.trimNum(input.railW, 4));
      q.set('tn', CD.fmt.trimNum(input.tenon, 4));
      q.set('gd', CD.fmt.trimNum(input.groove, 4));
      q.set('cut', input.cutOn ? '1' : '0');
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* ignore */ }
  }

  function setSelectIf(el, v) { if (v !== null && v !== undefined) el.value = v; }
  function setNumInput(el, v) { if (v !== null && isFinite(parseFloat(v))) el.value = String(parseFloat(v)); }

  function applyParams(p) {
    var u = p.get('u'); if (u === 'mm' || u === 'in') state.unit = u;
    var w = p.get('w'), h = p.get('h');
    if (w !== null && isFinite(parseFloat(w))) writeOpening(els.openW, parseFloat(w));
    if (h !== null && isFinite(parseFloat(h))) writeOpening(els.openH, parseFloat(h));
    var t = p.get('t'); if (t && CD.TYPES[t]) els.ctype.value = t;
    var c = p.get('c'); if (c && CD.CONFIGS[c]) els.config.value = c;
    setNumInput(els.ol, p.get('ol')); setNumInput(els.or, p.get('or'));
    setNumInput(els.ot, p.get('ot')); setNumInput(els.ob, p.get('ob'));
    setNumInput(els.gap, p.get('gap'));
    setNumInput(els.frameStile, p.get('fs'));
    setNumInput(els.stileW, p.get('sw')); setNumInput(els.railW, p.get('rw'));
    setNumInput(els.tenon, p.get('tn')); setNumInput(els.groove, p.get('gd'));
    var prec = p.get('p'); if (prec === '16' || prec === '32' || prec === '64') els.prec.value = prec;
    var dm = p.get('dm'); if (dm === 'none' || dm === 'top' || dm === 'bottom' || dm === 'both') els.drawerMeets.value = dm;
    var cut = p.get('cut'); if (cut === '0') { els.cutOn.checked = false; } else if (cut === '1') { els.cutOn.checked = true; }
    var rv = p.get('rv');
    /* reveal options depend on the type — rebuild first, then set the value if it exists */
    buildRevealOptions(els.ctype.value, rv !== null && isFinite(parseFloat(rv)) ? parseFloat(rv) : parseFloat(els.revealSel.value) || CD.DEFAULTS.reveal);
  }

  /* ---------- overlay presets & same-on-all ---------- */
  function fillHingePresets() {
    var opts = '<option value="custom">Custom overlay</option>' + CD.HINGE_OVERLAYS.map(function (h) {
      return '<option value="' + h.value + '">' + esc(h.label) + '</option>';
    }).join('');
    els.hingePreset.innerHTML = opts;
  }
  function currentOverlayValues() {
    return [CD.parseInches(els.ol.value), CD.parseInches(els.or.value), CD.parseInches(els.ot.value), CD.parseInches(els.ob.value)];
  }
  function matchPreset(vals) {
    var allSame = vals.every(function (v) { return Math.abs(v - vals[0]) < 1e-9; });
    if (!allSame) return 'custom';
    for (var i = 0; i < CD.HINGE_OVERLAYS.length; i++) {
      if (Math.abs(CD.HINGE_OVERLAYS[i].value - vals[0]) < 1e-9) return String(CD.HINGE_OVERLAYS[i].value);
    }
    return 'custom';
  }
  function syncPresetFromOverlays() {
    var sel = matchPreset(currentOverlayValues());
    var exists = Array.prototype.some.call(els.hingePreset.options, function (o) { return o.value === sel; });
    els.hingePreset.value = exists ? sel : 'custom';
  }

  /* ---------- events ---------- */
  Array.prototype.forEach.call(els.unitBtns, function (b) {
    b.addEventListener('click', function () { setUnit(b.getAttribute('data-unit')); });
  });
  els.openW.addEventListener('input', function () { update(); });
  els.openH.addEventListener('input', function () { update(); });

  els.ctype.addEventListener('change', function () {
    /* each type has its own usual reveal: 1/16" per side for frameless, 1/8" for inset */
    var def = els.ctype.value === 'fl' ? 0.0625 : 0.125;
    buildRevealOptions(els.ctype.value, def);
    update();
  });
  els.config.addEventListener('change', function () { update(); });

  els.hingePreset.addEventListener('change', function () {
    var v = els.hingePreset.value;
    if (v === 'custom') return;
    els.ol.value = v; els.or.value = v; els.ot.value = v; els.ob.value = v;
    update();
  });
  [els.ol, els.or, els.ot, els.ob].forEach(function (el) {
    el.addEventListener('input', function () {
      if (els.sameAll.checked) {
        var v = el.value;
        [els.ol, els.or, els.ot, els.ob].forEach(function (o) { if (o !== el) o.value = v; });
      }
      syncPresetFromOverlays();
      update();
    });
  });
  els.sameAll.addEventListener('change', function () {
    if (els.sameAll.checked) {
      var v = els.ol.value;
      [els.ol, els.or, els.ot, els.ob].forEach(function (o) { o.value = v; });
      syncPresetFromOverlays();
      update();
    }
  });
  els.revealSel.addEventListener('change', function () { update(); });
  els.gap.addEventListener('input', function () { update(); });
  els.prec.addEventListener('change', function () { update(); });
  els.drawerMeets.addEventListener('change', function () { update(); });
  els.frameStile.addEventListener('input', function () { update(); });
  els.cutOn.addEventListener('change', function () { update(); });
  [els.stileW, els.railW, els.tenon, els.groove].forEach(function (el) {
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
    } else {
      fallbackCopy(text, done);
    }
  }
  els.copyBtn.addEventListener('click', function () {
    if (!state.last) return;
    copyText(CD.summaryText(state.last), function (ok) {
      els.copyFeedback.textContent = ok ? 'Cut list & summary copied to your clipboard.' : 'Copy failed — select the text in the results and copy manually.';
    });
  });
  els.linkBtn.addEventListener('click', function () {
    copyText(location.href, function (ok) {
      els.copyFeedback.textContent = ok ? 'Share link copied — it reopens this exact setup.' : 'Copy failed — copy the address bar URL instead.';
    });
  });

  /* ---------- init ---------- */
  (function init() {
    var D = CD.DEFAULTS;
    state.unit = D.unit;
    els.ctype.value = D.ctype;
    els.config.value = D.config;
    fillHingePresets();
    els.hingePreset.value = String(D.ol);
    els.sameAll.checked = true;
    els.ol.value = String(D.ol); els.or.value = String(D.or); els.ot.value = String(D.ot); els.ob.value = String(D.ob);
    buildRevealOptions(D.ctype, D.reveal);
    els.gap.value = String(D.gap);
    els.prec.value = String(D.prec);
    els.drawerMeets.value = D.drawerMeets;
    els.frameStile.value = String(D.frameStile);
    els.cutOn.checked = D.cutOn;
    els.stileW.value = String(D.stileW); els.railW.value = String(D.railW);
    els.tenon.value = String(D.tenon); els.groove.value = String(D.groove);
    els.openW.value = CD.fmt.fmtFrac(D.widthIn, 32).replace(/"/g, '');
    els.openH.value = CD.fmt.fmtFrac(D.heightIn, 32).replace(/"/g, '');

    var p = new URLSearchParams(location.search);
    if (p.toString()) applyParams(p);
    syncUnitUI();
    syncFields();
    syncPresetFromOverlays();
    update();
  })();
})();
