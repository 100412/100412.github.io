/* Macro Focus Stacking Calculator — UI bindings */
(function () {
  'use strict';
  var FS = window.FocusStack;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    sensor: $('sensor'), customFields: $('customFields'), sensorW: $('sensorW'), sensorH: $('sensorH'),
    sensorPx: $('sensorPx'), sensorCoc: $('sensorCoc'), sensorHint: $('sensorHint'),
    mag: $('mag'), frameW: $('frameW'), magHint: $('magHint'),
    aperture: $('aperture'), effMode: $('effMode'), pupil: $('pupil'),
    cocMode: $('cocMode'), cocPxField: $('cocPxField'), cocPx: $('cocPx'), cocPxHint: $('cocPxHint'),
    cocClassicField: $('cocClassicField'), cocClassicHint: $('cocClassicHint'), cocCustomField: $('cocCustomField'), cocCustom: $('cocCustom'),
    depth: $('depth'), overlap: $('overlap'), overlapHint: $('overlapHint'), seconds: $('seconds'),
    resStep: $('resStep'), resStepSub: $('resStepSub'), resFrames: $('resFrames'), resFramesSub: $('resFramesSub'),
    notices: $('notices'), details: $('details'), diagram: $('diagram'),
    copyBtn: $('copyBtn'), linkBtn: $('linkBtn'), copyFeedback: $('copyFeedback'),
    apBody: $('apBody'), apNote: $('apNote')
  };

  var state = { last: null };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function num(v) { return parseFloat(v); }
  function inputNum(v) { return String(Math.round(v * 1000) / 1000); }

  function sensorWidthMm() {
    if (els.sensor.value === 'custom') return num(els.sensorW.value);
    var p = FS.sensorById(els.sensor.value);
    return p ? p.w : 36;
  }
  function sensorPxW() {
    if (els.sensor.value === 'custom') return num(els.sensorPx.value);
    var p = FS.sensorById(els.sensor.value);
    return p ? p.pxW : 8256;
  }
  function sensorCoc() {
    if (els.sensor.value === 'custom') return num(els.sensorCoc.value);
    var p = FS.sensorById(els.sensor.value);
    return p ? p.coc : 0.030;
  }

  /* ---------- input assembly ---------- */
  function readInput() {
    return {
      sensor: els.sensor.value,
      custom: { w: num(els.sensorW.value), h: num(els.sensorH.value), pxW: num(els.sensorPx.value), coc: num(els.sensorCoc.value) },
      mag: num(els.mag.value),
      aperture: num(els.aperture.value),
      pupil: num(els.pupil.value),
      effectiveMode: els.effMode.checked,
      cocMode: els.cocMode.value,
      cocPx: num(els.cocPx.value),
      cocCustom: num(els.cocCustom.value),
      depth: num(els.depth.value),
      overlap: num(els.overlap.value),
      seconds: num(els.seconds.value)
    };
  }

  /* ---------- hints ---------- */
  function updateHints() {
    var sw = sensorWidthMm(), pxW = sensorPxW(), coc = sensorCoc();
    var pitch = sw / pxW;
    els.sensorHint.textContent = 'Pixel pitch ' + FS.fmt.fmtUm(pitch) + ' · classic CoC ' + FS.fmt.f3(coc) + ' mm · ' +
      FS.fmt.fInt(pxW) + ' px across ' + FS.fmt.trimNum(sw, 2) + ' mm';
    els.cocClassicHint.textContent = 'Classic print-based CoC for this sensor: ' + FS.fmt.f3(coc) +
      ' mm (about 1/1200 of sensor width).';
    var cpx = num(els.cocPx.value);
    if (isFinite(cpx) && cpx > 0 && isFinite(pitch)) {
      els.cocPxHint.textContent = 'CoC = ' + FS.fmt.trimNum(cpx, 2) + ' px × ' + FS.fmt.fmtUm(pitch) + ' = ' + FS.fmt.fmtUm(cpx * pitch) +
        '. Zerene Stacker suggests up to 3 px for pixel-level sharpness; 2 px is stricter.';
    } else {
      els.cocPxHint.textContent = 'CoC = tolerance in pixels × pixel pitch.';
    }
    var m = num(els.mag.value);
    if (isFinite(m) && m > 0) {
      els.magHint.textContent = FS.fmt.f2(m) + '× = ' + FS.fmt.ratioText(m) + (m >= 1 ? ' life size or larger' : ' life size') + '. Frame width = sensor width ÷ magnification.';
    }
    var ov = num(els.overlap.value);
    if (isFinite(ov)) els.overlapHint.textContent = 'Step = DoF × (1 − ' + FS.fmt.trimNum(ov, 1) + '%) = ' + FS.fmt.trimNum(100 - ov, 1) + '% of the DoF per frame.';
  }

  /* ---------- visibility toggles ---------- */
  function syncCustomVisibility() {
    var isCustom = els.sensor.value === 'custom';
    els.customFields.hidden = !isCustom;
  }
  function syncCocFields() {
    var mode = els.cocMode.value;
    els.cocPxField.hidden = mode !== 'pixel';
    els.cocClassicField.hidden = mode !== 'classic';
    els.cocCustomField.hidden = mode !== 'custom';
  }
  function syncPupil() {
    els.pupil.disabled = els.effMode.checked;
  }

  /* ---------- rendering ---------- */
  function update(pushUrl) {
    updateHints();
    var input = readInput();
    var r = FS.calculate(input);
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    var stepText = FS.fmt.fmtLen(r.stepMm);
    var stepUm = Math.round(r.stepMm * 1000);
    els.resStep.textContent = stepText;
    var factor = Math.round(100 - r.overlap);
    if (r.stepMm >= 0.01) {
      els.resStepSub.textContent = stepUm.toLocaleString('en-US') + ' µm · ' + FS.fmt.trimNum(r.overlap, 1) + '% overlap → ' + factor + '% of ' +
        FS.fmt.fmtLen(r.dofUsed) + ' ' + (r.usedWave ? 'diffraction-limited' : 'classic') + ' DoF';
    } else {
      els.resStepSub.textContent = FS.fmt.trimNum(r.stepMm, 4) + ' mm · ' + FS.fmt.trimNum(r.overlap, 1) + '% overlap → ' + factor + '% of ' +
        FS.fmt.fmtLen(r.dofUsed) + ' DoF';
    }
    els.resFrames.textContent = FS.fmt.fInt(r.frames);
    els.resFramesSub.textContent = 'frames for ' + FS.fmt.fmtLen(r.depth) + ' depth · ' + FS.fmt.fmtTime(r.totalTime) +
      ' at ' + FS.fmt.trimNum(r.seconds, 2) + ' s/frame';

    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '" data-code="' + esc(n.code) + '">' + esc(n.text) + '</div>';
    }).join('');

    var rows = [];
    if (r.effMode) {
      rows.push(['Effective aperture', 'f/' + FS.fmt.f1(r.nEff) + ' — displayed on camera (N_eff = N)']);
    } else {
      rows.push(['Effective aperture', 'f/' + FS.fmt.f1(r.nEff) + ' = f/' + FS.fmt.trimNum(r.aperture, 2) + ' × (1 + ' + FS.fmt.f2(r.m) + ' / ' + FS.fmt.f2(r.pupil) + ')']);
    }
    rows.push(['Magnification', FS.fmt.f2(r.m) + '× (' + r.ratioLabel + ') · frame width ' + FS.fmt.fmtLen(r.frameWidthMm)]);
    rows.push(['Pixel pitch', FS.fmt.fmtUm(r.pitchMm) + ' — ' + FS.fmt.fInt(r.sensor.pxW) + ' px across ' + FS.fmt.trimNum(r.sensor.w, 2) + ' mm']);
    rows.push(['Circle of confusion', FS.fmt.fmtUm(r.cocMm) + ' (' + FS.fmt.trimNum(Math.round(r.cocPxEq * 100) / 100, 2) + ' px) — ' + r.cocDesc]);
    rows.push(['Single-frame DoF (classic)', FS.fmt.fmtLen(r.dofClassic) + ' (' + FS.fmt.fmtUm(r.dofClassic) + ')']);
    rows.push(['Diffraction-limited DoF (wave optics)', FS.fmt.fmtLen(r.dofWave) + ' (' + FS.fmt.fmtUm(r.dofWave) + ')']);
    rows.push(['Airy disk at f/' + FS.fmt.f1(r.nEff), FS.fmt.fmtUm(r.airyMm) + ' (' + FS.fmt.f2(r.airyPx) + ' px) — ' + FS.fmt.f2(r.ratio) + ' × CoC']);
    rows.push(['Step base', factor + '% of ' + (r.usedWave ? 'diffraction-limited' : 'classic') + ' DoF ' + FS.fmt.fmtLen(r.dofUsed) + ' (' + FS.fmt.trimNum(r.overlap, 1) + '% overlap)']);
    rows.push(['Total rail travel', FS.fmt.fmtLen(r.railTravel) + ' — ' + FS.fmt.fInt(r.intervals) + ' intervals']);
    rows.push(['Estimated shooting time', FS.fmt.fmtTime(r.totalTime) + ' — ' + FS.fmt.fInt(r.frames) + ' frames × ' + FS.fmt.trimNum(r.seconds, 2) + ' s']);
    rows.push(['Aperture balance limit', 'Airy = 1.5 × CoC at effective f/' + FS.fmt.f1(r.nEffLimit) + (r.effMode ? '' : ' (marked f/' + FS.fmt.f1(r.nLimit) + ')')]);

    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');

    els.diagram.innerHTML = FS.svgDiagram(r);
    els.copyFeedback.textContent = '';

    renderApertureTable(input);
    if (pushUrl !== false) writeUrl(input);
  }

  function renderApertureTable(input) {
    var list = FS.compareApertures(input);
    els.apBody.innerHTML = list.map(function (r) {
      if (r.error) {
        return '<tr><td class="num">' + esc(FS.fmt.trimNum(r.aperture, 2)) + '</td><td colspan="6">' + esc(r.error) + '</td></tr>';
      }
      var fTxt = 'f/' + FS.fmt.trimNum(r.aperture, 2);
      var pill = '<span class="pill ' + r.diff.level + '">' + esc(r.diff.label) + '</span>';
      var action = r.current
        ? '<span class="pill info">Current</span>'
        : '<button type="button" class="btn btn-ghost btn-sm" data-ap="' + r.aperture + '" aria-label="Use ' + fTxt + '">Use</button>';
      return '<tr' + (r.current ? ' aria-current="true"' : '') + ' data-ap-row="' + r.aperture + '">' +
        '<td class="num">' + esc(fTxt) + '</td>' +
        '<td class="num">f/' + FS.fmt.f1(r.nEff) + '</td>' +
        '<td class="num">' + esc(FS.fmt.fmtLen(r.dofClassic)) + '</td>' +
        '<td class="num">' + esc(FS.fmt.fmtLen(r.stepMm)) + '</td>' +
        '<td class="num">' + FS.fmt.fInt(r.frames) + '</td>' +
        '<td class="num">' + FS.fmt.f2(r.airyPx) + ' px</td>' +
        '<td>' + pill + '</td>' +
        '<td class="num">' + action + '</td></tr>';
    }).join('');
    els.apNote.textContent = 'All rows use ' + FS.fmt.trimNum(input.overlap, 1) + '% overlap, the current CoC, magnification, pupil magnification, ' +
      FS.fmt.fmtLen(input.depth) + ' subject depth and ' + FS.fmt.trimNum(input.seconds, 2) + ' s per frame. Click Use to switch the aperture.';
  }

  function renderError(msg) {
    state.last = null;
    els.resStep.textContent = '—';
    els.resStepSub.textContent = '';
    els.resFrames.textContent = '—';
    els.resFramesSub.textContent = '';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
    els.apBody.innerHTML = '';
    els.apNote.textContent = '';
    els.notices.innerHTML = '<div class="notice err">' + esc(msg) + '</div>';
  }

  /* ---------- URL state ---------- */
  function writeUrl(input) {
    try {
      var q = new URLSearchParams();
      q.set('s', els.sensor.value);
      if (els.sensor.value === 'custom') {
        q.set('sw', String(input.custom.w)); q.set('sh', String(input.custom.h));
        q.set('sx', String(input.custom.pxW)); q.set('sc', String(input.custom.coc));
      }
      q.set('m', String(input.mag));
      q.set('f', String(input.aperture));
      q.set('p', String(input.pupil));
      if (input.effectiveMode) q.set('eff', '1');
      q.set('cm', input.cocMode);
      if (input.cocMode === 'pixel') q.set('cp', String(input.cocPx));
      if (input.cocMode === 'custom') q.set('cc', String(input.cocCustom));
      q.set('d', String(input.depth));
      q.set('o', String(input.overlap));
      q.set('t', String(input.seconds));
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* ignore */ }
  }

  function applyParams(p) {
    var s = p.get('s');
    if (s && FS.sensorById(s)) els.sensor.value = s;

    function setIf(el, key) { var v = p.get(key); if (v !== null && isFinite(parseFloat(v))) el.value = v; }
    if (els.sensor.value === 'custom') {
      setIf(els.sensorW, 'sw'); setIf(els.sensorH, 'sh'); setIf(els.sensorPx, 'sx'); setIf(els.sensorCoc, 'sc');
    }
    if (p.get('m') !== null) setIf(els.mag, 'm');
    setIf(els.aperture, 'f');
    setIf(els.pupil, 'p');
    els.effMode.checked = p.get('eff') === '1';
    var cm = p.get('cm');
    if (cm && ['pixel', 'classic', 'custom'].indexOf(cm) !== -1) els.cocMode.value = cm;
    setIf(els.cocPx, 'cp');
    setIf(els.cocCustom, 'cc');
    setIf(els.depth, 'd');
    setIf(els.overlap, 'o');
    setIf(els.seconds, 't');
  }

  /* ---------- events ---------- */
  function onSensorChange() {
    var wasCustom = !els.customFields.hidden;
    if (els.sensor.value === 'custom' && !wasCustom) {
      // seed the custom fields from the preset that was showing
      var p = FS.sensorById(state.prevSensor || 'ff45');
      if (p && !p.custom) {
        els.sensorW.value = p.w; els.sensorH.value = p.h; els.sensorPx.value = p.pxW; els.sensorCoc.value = p.coc;
      }
    }
    if (els.sensor.value !== 'custom') state.prevSensor = els.sensor.value;
    syncCustomVisibility();
    syncFrameWidth();
    update();
  }

  function syncFrameWidth() {
    var m = num(els.mag.value), w = sensorWidthMm();
    if (isFinite(m) && m > 0 && isFinite(w)) els.frameW.value = inputNum(w / m);
  }
  function syncMagnification() {
    var fw = num(els.frameW.value), w = sensorWidthMm();
    if (isFinite(fw) && fw > 0 && isFinite(w)) els.mag.value = inputNum(w / fw);
  }

  els.sensor.addEventListener('change', onSensorChange);
  ['sensorW', 'sensorH', 'sensorPx', 'sensorCoc'].forEach(function (id) {
    els[id].addEventListener('input', function () { syncFrameWidth(); update(); });
  });
  els.mag.addEventListener('input', function () { syncFrameWidth(); update(); });
  els.frameW.addEventListener('input', function () { syncMagnification(); update(); });
  els.aperture.addEventListener('input', function () { update(); });
  els.aperture.addEventListener('change', function () { update(); });
  els.effMode.addEventListener('change', function () { syncPupil(); update(); });
  els.pupil.addEventListener('input', function () { update(); });
  els.cocMode.addEventListener('change', function () { syncCocFields(); update(); });
  els.cocPx.addEventListener('input', function () { update(); });
  els.cocCustom.addEventListener('input', function () { update(); });
  els.depth.addEventListener('input', function () { update(); });
  els.overlap.addEventListener('input', function () { update(); });
  els.seconds.addEventListener('input', function () { update(); });

  els.apBody.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-ap]') : null;
    if (!b) return;
    els.aperture.value = b.getAttribute('data-ap');
    update();
    els.aperture.focus();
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
    copyText(FS.summaryText(state.last), function (ok) {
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
    // sensor options
    els.sensor.innerHTML = '';
    FS.SENSORS.forEach(function (s) {
      var o = document.createElement('option');
      o.value = s.id; o.textContent = s.name;
      els.sensor.appendChild(o);
    });
    els.sensor.value = FS.DEFAULTS.sensor;
    state.prevSensor = FS.DEFAULTS.sensor;

    var c = FS.DEFAULTS.custom;
    els.sensorW.value = c.w; els.sensorH.value = c.h; els.sensorPx.value = c.pxW; els.sensorCoc.value = c.coc;
    els.mag.value = FS.DEFAULTS.mag;
    els.aperture.value = FS.DEFAULTS.aperture;
    els.pupil.value = FS.DEFAULTS.pupil;
    els.cocMode.value = FS.DEFAULTS.cocMode;
    els.cocPx.value = FS.DEFAULTS.cocPx;
    els.cocCustom.value = FS.DEFAULTS.cocCustom;
    els.depth.value = FS.DEFAULTS.depth;
    els.overlap.value = FS.DEFAULTS.overlap;
    els.seconds.value = FS.DEFAULTS.seconds;

    applyParams(new URLSearchParams(location.search));
    syncCustomVisibility();
    syncCocFields();
    syncPupil();
    syncFrameWidth();
    update();
  })();
})();
