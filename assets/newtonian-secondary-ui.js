/* Newtonian Secondary Mirror Size & Offset Calculator — UI bindings (ToolShelf tool #6) */
(function () {
  'use strict';
  var NS = window.NewtonianSecondary;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    unitBtns: document.querySelectorAll('[data-unit]'),
    preset: $('preset'), D: $('D'), F: $('F'), L: $('L'),
    wPreset: $('wPreset'), w: $('w'), s: $('s'), rim: $('rim'),
    useTube: $('useTube'), tubeFields: $('tubeFields'), tubeID: $('tubeID'), wall: $('wall'),
    focuserH: $('focuserH'), extra: $('extra'), margin: $('margin'), tubeL: $('tubeL'), tubeHint: $('tubeHint'),
    fHint: $('fHint'), lHint: $('lHint'), wHint: $('wHint'), sHint: $('sHint'), rimHint: $('rimHint'),
    summaryLine: $('summaryLine'),
    resReq: $('resReq'), resReqSub: $('resReqSub'), resNext: $('resNext'), resNextSub: $('resNextSub'),
    notices: $('notices'), compareGrid: $('compareGrid'), altPills: $('altPills'),
    details: $('details'), diagram: $('diagram'),
    copyBtn: $('copyBtn'), linkBtn: $('linkBtn'), copyFeedback: $('copyFeedback')
  };

  var state = { unit: 'mm', last: null };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function num(el) {
    var v = parseFloat(String(el.value).replace(/,/g, '').trim());
    return isFinite(v) ? v : NaN;
  }
  function roundTo(v, d) { var m = Math.pow(10, d); return Math.round(v * m) / m; }
  function toMm(disp) { return state.unit === 'in' ? disp * NS.MM_PER_IN : disp; }
  function fromMm(mm) { return state.unit === 'in' ? mm / NS.MM_PER_IN : mm; }
  function writeField(el, v, d) { if (!isFinite(v)) { el.value = ''; return; } el.value = String(roundTo(v, d === undefined ? 2 : d)); }
  function showLen(mm, d) {
    if (!isFinite(mm)) return '—';
    var dd = d === undefined ? 1 : d;
    return state.unit === 'in' ? NS.fmt.trimNum(mm / NS.MM_PER_IN, dd + 1) + '" (' + NS.fmt.trimNum(mm, 1) + ' mm)' : NS.fmt.trimNum(mm, dd) + ' mm (' + NS.fmt.trimNum(mm / NS.MM_PER_IN, dd + 1) + '")';
  }

  function syncUnitUI() {
    Array.prototype.forEach.call(els.unitBtns, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-unit') === state.unit ? 'true' : 'false');
    });
    els.fHint.textContent = 'Focal length of the primary (not the tube length). Typical small Dobsonians: 6" f/8 = 1200 mm, 8" f/6 = 1200 mm, 10" f/5 = 1270 mm.';
    els.lHint.textContent = 'The distance from the centre of the secondary mirror to the focal plane, along the focuser. It is the single biggest lever on secondary size.';
    els.wHint.textContent = 'The diameter of the focal-plane circle that must receive 100% of the primary light. Match it to your widest eyepiece field stop or camera sensor diagonal.';
    els.sHint.textContent = 'The candidate’s minor axis (the size makers quote — an ellipse’s short axis). Enter 0 to size only.';
    els.rimHint.textContent = 'Beish’s OR: the holder lip or bevel that eats into the clear aperture on each side (0 if the quoted size is the clear minor axis).';
  }

  function setUnit(unit) {
    if (unit === state.unit) return;
    var d = num(els.D), f = num(els.F), l = num(els.L), w = num(els.w), s = num(els.s), r = num(els.rim);
    var dmm = toMm(d), fmm = toMm(f), lmm = toMm(l), wmm = toMm(w), smm = toMm(s), rmm = toMm(r);
    state.unit = unit;
    syncUnitUI();
    if (isFinite(dmm)) writeField(els.D, fromMm(dmm), unit === 'in' ? 3 : 1);
    if (isFinite(fmm)) writeField(els.F, fromMm(fmm), unit === 'in' ? 3 : 1);
    if (isFinite(lmm)) writeField(els.L, fromMm(lmm), unit === 'in' ? 3 : 1);
    if (isFinite(wmm)) writeField(els.w, fromMm(wmm), unit === 'in' ? 3 : 1);
    if (isFinite(smm)) writeField(els.s, fromMm(smm), unit === 'in' ? 3 : 1);
    if (isFinite(rmm)) writeField(els.rim, fromMm(rmm), unit === 'in' ? 3 : 1);
    /* w preset values are in mm — re-sync selection */
    syncWPreset();
    update();
  }

  function syncWPreset() {
    var wmm = toMm(num(els.w));
    var found = -1;
    NS.FIELD_PRESETS.forEach(function (p) { if (p.value >= 0 && Math.abs(p.value - wmm) < 0.05) found = p.value; });
    els.wPreset.value = String(found);
  }

  /* tube estimator -> L */
  function tubeEstimateMm() {
    var tid = parseFloat(els.tubeID.value), wall = parseFloat(els.wall.value), fh = parseFloat(els.focuserH.value);
    var ex = parseFloat(els.extra.value), mg = parseFloat(els.margin.value);
    if (![tid, wall, fh, ex, mg].every(function (v) { return isFinite(v); })) return NaN;
    return tid / 2 + wall + fh + ex + mg;
  }
  function syncTubeUI() {
    els.tubeFields.hidden = !els.useTube.checked;
    var L = tubeEstimateMm();
    els.tubeL.textContent = isFinite(L) ? 'L = ' + NS.fmt.trimNum(L, 1) + ' mm (' + NS.fmt.trimNum(L / 25.4, 2) + '")' : 'L = —';
    if (els.useTube.checked && isFinite(L)) {
      writeField(els.L, fromMm(L), state.unit === 'in' ? 2 : 1);
      els.tubeHint.textContent = 'L = tube inner diameter ÷ 2 + wall + focuser height + camera/extension spacing + margin. A 1.25" focuser racked in sits about 65–80 mm above the tube; a 2" focuser about 80–110 mm.';
    } else {
      els.tubeHint.textContent = 'Tick “Estimate L from my tube” and the intercept distance fills in from the tube radius, wall, focuser height and a margin.';
    }
  }

  function readInput() {
    return {
      Dmm: toMm(num(els.D)), Fmm: toMm(num(els.F)), Lmm: toMm(num(els.L)),
      wmm: toMm(num(els.w)), smm: toMm(num(els.s)), rimMm: toMm(num(els.rim)),
      unit: state.unit
    };
  }

  function update(pushUrl) {
    syncUnitUI();
    syncTubeUI();
    var input = readInput();
    var r = NS.calculate(input);
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    /* summary */
    els.summaryLine.innerHTML = 'Required secondary: <strong>' + esc(showLen(r.required, 1)) + '</strong> minor axis' + (r.rimMm ? ' (incl. rim; ' + esc(NS.fmt.trimNum(r.requiredClear, 1)) + ' mm clear)' : '') +
      ' · next standard <strong>' + esc(r.nextStd ? NS.sizeLabel(r.nextStd) + '" (' + NS.fmt.trimNum(r.nextMm, 1) + ' mm)' : 'custom') + '</strong>' +
      ' · ' + esc('primary ' + NS.fmt.trimNum(r.Dmm, 1) + ' mm f/' + NS.fmt.trimNum(r.fNum, 2) + ' · L ' + NS.fmt.trimNum(r.Lmm, 1) + ' mm · field ' + NS.fmt.trimNum(r.wmm, 1) + ' mm');

    els.resReq.textContent = state.unit === 'in' ? NS.fmt.trimNum(r.required / 25.4, state.unit === 'in' ? 2 : 1) + '"' : NS.fmt.trimNum(r.required, 1) + ' mm';
    els.resReqSub.textContent = (state.unit === 'in' ? NS.fmt.trimNum(r.required, 1) + ' mm' : NS.fmt.trimNum(r.required / 25.4, 2) + '"') +
      ' · clear ' + NS.fmt.trimNum(r.requiredClear, 1) + ' mm' + (r.rimMm ? ' (+ 2×' + NS.fmt.trimNum(r.rimMm, 1) + ' mm rim)' : '') + ' · on-axis cone ' + NS.fmt.trimNum(r.onAxis, 1) + ' mm';

    if (r.nextStd) {
      els.resNext.textContent = NS.sizeLabel(r.nextStd) + '"';
      els.resNextSub.textContent = NS.fmt.trimNum(r.nextMm, 1) + ' mm · FIF ' + NS.fmt.trimNum(NS.fifOf(Math.max(0, r.nextMm - 2 * r.rimMm), r.Dmm, r.Fmm, r.Lmm), 1) + ' mm · obstruction ' + NS.fmt.fmt(Math.max(0, r.nextMm - 2 * r.rimMm) / r.Dmm * 100, 1) + '%';
    } else {
      els.resNext.textContent = 'Custom';
      els.resNextSub.textContent = 'larger than the 6.0" standard list';
    }

    /* notices */
    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '" data-code="' + esc(n.code) + '">' + esc(n.text) + '</div>';
    }).join('');

    /* compare cards */
    els.compareGrid.innerHTML = r.cards.map(function (c) {
      return '<div class="compare-card' + (c.active ? ' best' : '') + '" data-key="' + esc(c.key) + '">' +
        '<div class="k">' + esc(NS.sizeLabel(c.sizeIn) + '" · ' + NS.fmt.trimNum(c.sizeMm, 1) + ' mm') + (c.active ? ' · your pick' : '') + '</div>' +
        '<div class="t">' + (c.meets ? 'Covers your ' + esc(NS.fmt.trimNum(r.wmm, 1)) + ' mm field' : 'FIF ' + esc(NS.fmt.trimNum(c.fif, 1)) + ' mm — below target') + '</div>' +
        '<div class="v">' + esc('FIF ' + NS.fmt.trimNum(c.fif, 1) + ' mm') + '</div>' +
        '<div class="f">' + esc('obstruction ' + NS.fmt.fmt(c.lin, 1) + '% linear · ' + NS.fmt.fmt(c.area, 1) + '% area · offset ' + NS.fmt.trimNum(c.offsetAxis, 2) + ' mm/axis') + '</div></div>';
    }).join('');

    /* pills */
    var pills = [];
    pills.push('f/' + NS.fmt.trimNum(r.fNum, 2) + ' · focal length ' + NS.fmt.trimNum(r.Fmm, 0) + ' mm');
    pills.push('on-axis minimum ' + NS.fmt.trimNum(r.onAxis, 1) + ' mm (' + NS.fmt.trimNum(r.onAxis / 25.4, 2) + '")');
    if (r.cand) {
      pills.push('candidate ' + NS.fmt.trimNum(r.cand.s, 1) + ' mm → obstruction ' + NS.fmt.fmt(r.cand.lin, 1) + '%');
      pills.push('offset ' + NS.fmt.trimNum(r.cand.offsetAxis, 2) + ' mm per axis · ' + NS.fmt.trimNum(r.cand.offsetFace, 2) + ' mm along the face');
      pills.push('edge of your field: ' + NS.fmt.fmt(r.cand.illumAtEdge * 100, 0) + '%');
    }
    els.altPills.innerHTML = pills.map(function (t) { return '<span class="pill info">' + esc(t) + '</span>'; }).join(' ');

    /* details */
    var rows = [];
    rows.push(['Primary mirror', NS.fmt.trimNum(r.Dmm, 1) + ' mm (' + NS.fmt.trimNum(r.Dmm / 25.4, 2) + '") · focal length ' + NS.fmt.trimNum(r.Fmm, 0) + ' mm (' + NS.fmt.trimNum(r.Fmm / 25.4, 2) + '") · f/' + NS.fmt.trimNum(r.fNum, 2)]);
    rows.push(['Intercept distance L', NS.fmt.trimNum(r.Lmm, 1) + ' mm (' + NS.fmt.trimNum(r.Lmm / 25.4, 2) + '") from secondary centre to focal plane · L/F = ' + NS.fmt.trimNum(r.Lmm / r.Fmm, 3)]);
    rows.push(['Fully illuminated field w', NS.fmt.trimNum(r.wmm, 1) + ' mm (' + NS.fmt.trimNum(r.wmm / 25.4, 2) + '")']);
    rows.push(['On-axis cone at secondary', 'D·L/F = ' + NS.fmt.trimNum(r.Dmm, 1) + ' × ' + NS.fmt.trimNum(r.Lmm, 1) + ' / ' + NS.fmt.trimNum(r.Fmm, 0) + ' = ' + NS.fmt.trimNum(r.onAxis, 1) + ' mm (' + NS.fmt.trimNum(r.onAxis / 25.4, 2) + '")']);
    rows.push(['Required minor axis', 'D·L/F + w·(F − L)/F = ' + NS.fmt.trimNum(r.onAxis, 1) + ' + ' + NS.fmt.trimNum(r.wmm, 1) + ' × ' + NS.fmt.trimNum(r.Fmm - r.Lmm, 0) + '/' + NS.fmt.trimNum(r.Fmm, 0) + ' = ' + NS.fmt.trimNum(r.requiredClear, 1) + ' mm (' + NS.fmt.trimNum(r.requiredClear / 25.4, 2) + '")' + (r.rimMm ? ' · physical ' + NS.fmt.trimNum(r.required, 1) + ' mm incl. rim' : '')]);
    rows.push(['Next standard size up', r.nextStd ? NS.sizeLabel(r.nextStd) + '" (' + NS.fmt.trimNum(r.nextMm, 1) + ' mm) · ' + NS.fmt.trimNum(r.nextMm / r.Dmm * 100, 1) + '% of primary diameter' + (r.prevStd ? ' · one step down ' + NS.sizeLabel(r.prevStd) + '" (' + NS.fmt.trimNum(r.prevStd * 25.4, 1) + ' mm)' : '') : 'over 6.0" — custom']);
    if (r.cand) {
      var c = r.cand;
      rows.push(['Candidate secondary', NS.fmt.trimNum(c.s, 1) + ' mm (' + NS.fmt.trimNum(c.s / 25.4, 2) + '") minor axis · clear ' + NS.fmt.trimNum(c.clear, 1) + ' mm']);
      rows.push(['Fully illuminated field (candidate)', NS.fmt.trimNum(c.fif, 1) + ' mm (' + NS.fmt.trimNum(c.fif / 25.4, 2) + '") · ' + (c.covers ? 'covers your ' + NS.fmt.trimNum(r.wmm, 1) + ' mm field with ' + NS.fmt.trimNum(c.margin, 1) + ' mm to spare' : 'short of your ' + NS.fmt.trimNum(r.wmm, 1) + ' mm field')]);
      rows.push(['Central obstruction', NS.fmt.fmt(c.lin, 1) + '% linear (' + NS.fmt.trimNum(c.clear, 1) + ' / ' + NS.fmt.trimNum(r.Dmm, 1) + ') · ' + NS.fmt.fmt(c.area, 1) + '% of primary area']);
      rows.push(['Illumination at field edge', NS.fmt.fmt(c.illumAtEdge * 100, 0) + '%' + (isFinite(c.lossMag) && c.lossMag > 0 ? ' · light loss ' + NS.fmt.fmt(c.lossMag, 2) + ' mag' : '') + ' (at field radius ' + NS.fmt.trimNum(r.wmm / 2, 1) + ' mm)']);
      rows.push(['Secondary offset', NS.fmt.trimNum(c.offsetAxis, 2) + ' mm (' + NS.fmt.trimNum(c.offsetAxis / 25.4, 3) + '") toward the primary and away from the focuser · ' + NS.fmt.trimNum(c.offsetFace, 2) + ' mm along the diagonal face']);
      rows.push(['Offset formula', 'minor axis / (4 × focal ratio) = ' + NS.fmt.trimNum(c.clear, 1) + ' / (4 × ' + NS.fmt.trimNum(r.fNum, 2) + ') = ' + NS.fmt.trimNum(c.offsetAxis, 2) + ' mm']);
    }
    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');

    /* diagram */
    els.diagram.innerHTML = NS.svgDiagram(r);
    els.copyFeedback.textContent = '';
    if (pushUrl !== false) writeUrl();
  }

  function renderError(msg) {
    state.last = null;
    els.summaryLine.textContent = '—';
    els.resReq.textContent = '—'; els.resReqSub.textContent = '';
    els.resNext.textContent = '—'; els.resNextSub.textContent = '';
    els.compareGrid.innerHTML = '';
    els.altPills.innerHTML = '';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
    els.notices.innerHTML = '<div class="notice err">' + esc(msg) + '</div>';
  }

  /* ---------- URL state (always in mm for values, unit flag for display) ---------- */
  function writeUrl() {
    try {
      var q = new URLSearchParams();
      q.set('d', String(roundTo(toMm(num(els.D)), 2)));
      q.set('f', String(roundTo(toMm(num(els.F)), 2)));
      q.set('l', String(roundTo(toMm(num(els.L)), 2)));
      q.set('w', String(roundTo(toMm(num(els.w)), 2)));
      q.set('s', String(roundTo(toMm(num(els.s)), 2)));
      q.set('r', String(roundTo(toMm(num(els.rim)), 2)));
      q.set('u', state.unit);
      q.set('ut', els.useTube.checked ? '1' : '0');
      q.set('tid', els.tubeID.value); q.set('wal', els.wall.value); q.set('fh', els.focuserH.value);
      q.set('ex', els.extra.value); q.set('mg', els.margin.value);
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* ignore */ }
  }

  function applyParams(p) {
    var u = p.get('u'); if (u === 'mm' || u === 'in') state.unit = u;
    function setMm(key, el, dec) {
      var v = p.get(key);
      if (v !== null && isFinite(parseFloat(v))) writeField(el, fromMm(parseFloat(v)), state.unit === 'in' ? 3 : dec);
    }
    setMm('d', els.D, 1); setMm('f', els.F, 0); setMm('l', els.L, 1);
    setMm('w', els.w, 1); setMm('s', els.s, 1); setMm('r', els.rim, 1);
    ['tid', 'wal', 'fh', 'ex', 'mg'].forEach(function (k, i) {
      var v = p.get(k), el = [els.tubeID, els.wall, els.focuserH, els.extra, els.margin][i];
      if (v !== null && isFinite(parseFloat(v))) el.value = v;
    });
    var ut = p.get('ut'); if (ut === '1') els.useTube.checked = true; else if (ut === '0') els.useTube.checked = false;
    if (p.get('d') !== null || p.get('f') !== null) els.preset.value = 'custom';
  }

  /* ---------- events ---------- */
  Array.prototype.forEach.call(els.unitBtns, function (b) {
    b.addEventListener('click', function () { setUnit(b.getAttribute('data-unit')); });
  });

  els.preset.addEventListener('change', function () {
    var v = els.preset.value;
    if (v === 'custom') return;
    var parts = v.split(':');
    var dIn = parseFloat(parts[0]), fNum = parseFloat(parts[1]);
    var Dmm = dIn * 25.4, Fmm = Dmm * fNum;
    var typicalL = { '6:8': 145, '6:5': 145, '8:6': 200, '8:5': 200, '8:4': 200, '10:5': 230, '12:5': 260, '12:4': 260, '16:4.5': 315, '16:4': 315 };
    var Lmm = typicalL[parts[0] + ':' + parts[1]];
    writeField(els.D, fromMm(Dmm), state.unit === 'in' ? 3 : 1);
    writeField(els.F, fromMm(Fmm), state.unit === 'in' ? 3 : 1);
    if (Lmm && !els.useTube.checked) writeField(els.L, fromMm(Lmm), state.unit === 'in' ? 3 : 1);
    update();
  });

  els.wPreset.addEventListener('change', function () {
    var v = parseFloat(els.wPreset.value);
    if (v >= 0) { writeField(els.w, fromMm(v), state.unit === 'in' ? 2 : 1); }
    update();
  });

  ['D', 'F', 'L', 'w', 's', 'rim'].forEach(function (k) {
    els[k].addEventListener('input', function () {
      if (k === 'w') syncWPreset();
      if (['D', 'F', 'L'].indexOf(k) >= 0) els.preset.value = 'custom';
      if (k === 'L') els.useTube.checked = false;
      update();
    });
  });
  els.useTube.addEventListener('change', function () { update(); });
  [els.tubeID, els.wall, els.focuserH, els.extra, els.margin].forEach(function (el) {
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
    copyText(NS.summaryText(state.last), function (ok) {
      els.copyFeedback.textContent = ok ? 'Secondary sizing summary copied to your clipboard.' : 'Copy failed — select the text in the results and copy manually.';
    });
  });
  els.linkBtn.addEventListener('click', function () {
    copyText(location.href, function (ok) {
      els.copyFeedback.textContent = ok ? 'Share link copied — it reopens this exact setup.' : 'Copy failed — copy the address bar URL instead.';
    });
  });

  /* ---------- init ---------- */
  (function init() {
    var D = NS.DEFAULTS;
    els.preset.innerHTML = '<option value="custom">Custom primary</option>' + NS.PRIMARY_PRESETS.map(function (p) {
      return '<option value="' + p.dIn + ':' + p.fNum + '">' + esc(p.label) + ' — ' + esc(NS.fmt.trimNum(p.dIn * 25.4, 1)) + ' mm · ' + esc(NS.fmt.trimNum(p.dIn * 25.4 * p.fNum, 0)) + ' mm FL</option>';
    }).join('');
    els.wPreset.innerHTML = NS.FIELD_PRESETS.map(function (p) { return '<option value="' + p.value + '">' + esc(p.label) + '</option>'; }).join('');

    state.unit = D.unit;
    els.D.value = String(D.Dmm); els.F.value = String(D.Fmm); els.L.value = String(D.Lmm);
    els.w.value = String(D.wmm); els.s.value = String(D.smm); els.rim.value = String(D.rimMm);
    els.tubeID.value = String(D.tubeIDmm); els.wall.value = String(D.wallMm); els.focuserH.value = String(D.focuserHmm);
    els.extra.value = String(D.extraMm); els.margin.value = String(D.marginMm);
    els.useTube.checked = D.useTube;
    els.preset.value = 'custom';
    syncWPreset();

    var p = new URLSearchParams(location.search);
    if (p.toString()) applyParams(p);
    syncUnitUI();
    syncTubeUI();
    update();
  })();
})();
