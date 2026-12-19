/* Macro Focus Stacking Calculator — data & engine (ToolShelf tool #2)
   Formulas verified 2026-12-19 against primary optics & reference sources:
   - Zerene Stacker — DOF Calculator (zerenesystems.com/cms/stacker/docs/dofcalculator, 2023-02-22):
     classic DoF = 2·N_eff·CoC/m², effective f-number, wave-optics DoF, step = max(classic, wave) × (1 − overlap)
   - Zerene Stacker — DOF Estimates for Macro/Micro (tables/macromicrodof, 2024-12-27):
     wave-optics DoF = 0.0022·N_eff²/m², classic CoC ≈ 1/1200 of sensor width (0.030 mm FF, 0.020 mm APS-C)
   - photomacrography.net — rjlittlefield, "A new way of thinking and calculating about DOF" (t=19756) and
     "What Is The DOF For A Diffraction-Limited Lens" (2014): TDOF = λ·4·f_eff²/m², λ = 0.00055 mm
   - Cambridge in Colour — Macro Camera Lenses (N_eff = N·(1 + m/P); Canon 180 mm f/3.5L P ≈ 0.5 at 1:1)
     and Lens Diffraction & Photography (Airy disk = 2.44·λ·N; 2–3 px before diffraction limits resolution)
   - coinimaging.com — Effective aperture and the exit pupil; photomacrography.net — FAQ: pupil ratio
*/
(function () {
  'use strict';

  /* Airy disk diameter for green light (550 nm): 2.44 × 0.55 µm = 1.342 µm per unit of effective f-number */
  var AIRY_UM_PER_F = 2.44 * 0.55;
  var AIRY_MM_PER_F = AIRY_UM_PER_F / 1000;
  /* Wave-optics (1/4-lambda wavefront error) DoF: 4·λ·N_eff²/m² with λ = 0.00055 mm → 0.0022 */
  var WAVE_DOF_K = 0.0022;
  var LAMBDA_UM = 0.55;

  /* Airy-disk-to-CoC ratio bands (empirical planning thresholds, explained on the page) */
  var DIFF_BANDS = { low: 0.8, balance: 1.5, strong: 3.0 };

  var SENSORS = [
    { id: 'ff45', name: 'Full frame — 45 MP (36 × 24 mm)', w: 36, h: 24, pxW: 8256, pxH: 5504, coc: 0.030 },
    { id: 'ff24', name: 'Full frame — 24 MP (36 × 24 mm)', w: 36, h: 24, pxW: 6000, pxH: 4000, coc: 0.030 },
    { id: 'apsc-canon', name: 'APS-C Canon — 24 MP (22.3 × 14.9 mm)', w: 22.3, h: 14.9, pxW: 6000, pxH: 4000, coc: 0.019 },
    { id: 'apsc-26', name: 'APS-C Nikon / Sony / Fujifilm — 26 MP (23.5 × 15.6 mm)', w: 23.5, h: 15.6, pxW: 6240, pxH: 4160, coc: 0.020 },
    { id: 'mft20', name: 'Micro Four Thirds — 20 MP (17.3 × 13.0 mm)', w: 17.3, h: 13.0, pxW: 5184, pxH: 3888, coc: 0.015 },
    { id: 'oneinch20', name: '1-inch — 20 MP (13.2 × 8.8 mm)', w: 13.2, h: 8.8, pxW: 5472, pxH: 3648, coc: 0.011 },
    { id: 'mf102', name: 'Medium format — 102 MP (43.8 × 32.9 mm)', w: 43.8, h: 32.9, pxW: 11648, pxH: 8736, coc: 0.037 },
    { id: 'custom', name: 'Custom sensor…', custom: true, w: 36, h: 24, pxW: 8256, pxH: 5504, coc: 0.030 }
  ];

  var APERTURES = [2.8, 4, 5.6, 8, 11, 16, 22];

  var DEFAULTS = {
    sensor: 'ff45', mag: 1, aperture: 5.6, pupil: 1, effectiveMode: false,
    cocMode: 'pixel', cocPx: 3, cocCustom: 0.02, custom: { w: 36, h: 24, pxW: 8256, coc: 0.030 },
    depth: 10, overlap: 30, seconds: 3
  };

  /* ---------- number helpers ---------- */
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function f3(v) { return (Math.round(v * 1000) / 1000).toFixed(3); }
  function fInt(v) { return Math.round(v).toLocaleString('en-US'); }
  function trimNum(v, d) {
    var m = Math.pow(10, d === undefined ? 3 : d);
    return String(Math.round(v * m) / m);
  }
  function round(v, d) { var m = Math.pow(10, d); return Math.round(v * m) / m; }

  function fmtLen(mm) {
    if (!isFinite(mm)) return '—';
    var a = Math.abs(mm);
    if (a >= 100) return Math.round(mm).toLocaleString('en-US') + ' mm';
    if (a >= 10) return f1(mm) + ' mm';
    if (a >= 1) return f2(mm) + ' mm';
    if (a >= 0.01) return f3(mm) + ' mm';
    return (Math.round(mm * 10000) / 10).toFixed(1) + ' µm';
  }
  function fmtUm(mm) {
    var um = mm * 1000;
    if (Math.abs(um) >= 100) return Math.round(um).toLocaleString('en-US') + ' µm';
    if (Math.abs(um) >= 10) return (Math.round(um * 10) / 10).toFixed(1) + ' µm';
    return (Math.round(um * 100) / 100).toFixed(2) + ' µm';
  }
  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) return '—';
    if (sec < 60) return Math.round(sec) + ' s';
    var total = Math.round(sec);
    var h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    var out = '';
    if (h) out += h + ' h ';
    if (m) out += m + ' min ';
    if (s && !h) out += s + ' s';
    return out.trim() || '0 s';
  }
  function ratioText(m) {
    if (Math.abs(m - 1) < 0.005) return '1:1';
    if (m > 1) return trimNum(m, 2) + ':1';
    return '1:' + trimNum(1 / m, 2);
  }

  /* ---------- sensor ---------- */
  function sensorById(id) {
    for (var i = 0; i < SENSORS.length; i++) if (SENSORS[i].id === id) return SENSORS[i];
    return null;
  }
  function resolveSensor(input) {
    var id = input.sensor || DEFAULTS.sensor;
    var preset = sensorById(id);
    if (!preset) return { error: 'Choose a camera sensor preset.' };
    if (id !== 'custom') {
      return { id: preset.id, name: preset.name, w: preset.w, h: preset.h, pxW: preset.pxW, pxH: preset.pxH, coc: preset.coc, custom: false };
    }
    var c = input.custom || {};
    var w = Number(c.w), h = Number(c.h), pxW = Number(c.pxW), coc = Number(c.coc);
    if (!isFinite(w) || w <= 0 || !isFinite(h) || h <= 0) return { error: 'Enter a sensor width and height greater than 0 mm.' };
    if (!isFinite(pxW) || pxW <= 0) return { error: 'Enter the image width in pixels (greater than 0).' };
    if (!isFinite(coc) || coc <= 0) return { error: 'Enter a classic CoC greater than 0 mm.' };
    pxW = Math.round(pxW);
    return {
      id: 'custom', name: 'Custom sensor (' + trimNum(round(w, 2), 2) + ' × ' + trimNum(round(h, 2), 2) + ' mm, ' + fInt(pxW) + ' px)',
      w: w, h: h, pxW: pxW, pxH: Math.round(pxW * h / w), coc: coc, custom: true
    };
  }

  /* ---------- diffraction band ---------- */
  function diffractionStatus(ratio) {
    if (ratio <= DIFF_BANDS.low) return { level: 'ok', label: 'Not limiting', desc: 'Diffraction is well below the blur tolerance' };
    if (ratio <= DIFF_BANDS.balance) return { level: 'ok', label: 'Balanced', desc: 'Aperture is near the diffraction balance point' };
    if (ratio <= DIFF_BANDS.strong) return { level: 'warn', label: 'Caution', desc: 'Airy disk larger than the blur tolerance — past the balance point' };
    return { level: 'warn', label: 'Diffraction-limited', desc: 'Heavily diffraction-limited — every frame is soft' };
  }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    input = input || {};
    var sensor = resolveSensor(input);
    if (sensor.error) return { error: sensor.error };

    var m = Number(input.mag);
    var N = Number(input.aperture);
    var P = Number(input.pupil);
    var D = Number(input.depth);
    var overlap = Number(input.overlap);
    var seconds = Number(input.seconds);
    var effMode = !!input.effectiveMode;

    if (!isFinite(m) || m <= 0) return { error: 'Enter a magnification greater than 0 (1 = life size).' };
    if (m > 100) return { error: 'Magnification tops out at 100× in this calculator.' };
    if (!isFinite(N) || N <= 0) return { error: 'Enter an aperture (f-number) greater than 0.' };
    if (!effMode && (!isFinite(P) || P <= 0)) return { error: 'Pupil magnification must be greater than 0 (use 1.0 if you do not know it).' };
    if (P !== P) P = 1;
    if (!isFinite(D) || D <= 0) return { error: 'Enter the subject depth you need sharp, in millimetres.' };
    if (!isFinite(overlap) || overlap < 0 || overlap >= 95) return { error: 'Overlap must be between 0% and 90%.' };
    if (!isFinite(seconds) || seconds < 0) return { error: 'Seconds per frame must be 0 or more.' };

    var pitchMm = sensor.w / sensor.pxW;
    var cocMode = input.cocMode || 'pixel';
    var cocMm, cocDesc, cocPxEq;
    if (cocMode === 'pixel') {
      var cocPx = Number(input.cocPx);
      if (!isFinite(cocPx) || cocPx <= 0) return { error: 'Blur tolerance in pixels must be greater than 0.' };
      cocMm = cocPx * pitchMm;
      cocDesc = trimNum(cocPx, 2) + ' px × ' + fmtUm(pitchMm) + ' pixel pitch';
    } else if (cocMode === 'classic') {
      cocMm = sensor.coc;
      cocDesc = 'classic print-based value for this sensor (≈ 1/1200 of sensor width)';
    } else if (cocMode === 'custom') {
      cocMm = Number(input.cocCustom);
      if (!isFinite(cocMm) || cocMm <= 0) return { error: 'Enter a custom circle of confusion in mm (greater than 0).' };
      cocDesc = 'custom value';
    } else {
      return { error: 'Choose a circle of confusion basis.' };
    }
    cocPxEq = cocMm / pitchMm;

    var nEff = effMode ? N : N * (1 + m / P);
    var dofClassic = 2 * nEff * cocMm / (m * m);
    var dofWave = WAVE_DOF_K * nEff * nEff / (m * m);
    var dofUsed = Math.max(dofClassic, dofWave);
    var usedWave = dofWave > dofClassic;
    var stepMm = dofUsed * (1 - overlap / 100);
    if (!(stepMm > 0)) return { error: 'Overlap leaves no step to move — keep it below 95%.' };
    var intervals = Math.ceil(D / stepMm - 1e-9);
    var frames = intervals + 1;
    var railTravel = intervals * stepMm;
    var totalTime = frames * seconds;

    var airyMm = AIRY_MM_PER_F * nEff;
    var airyPx = airyMm / pitchMm;
    var ratio = airyMm / cocMm;
    var diff = diffractionStatus(ratio);
    var nEffLimit = DIFF_BANDS.balance * cocMm / AIRY_MM_PER_F;      /* effective f-number where Airy = 1.5 × CoC */
    var nLimit = effMode ? nEffLimit : nEffLimit / (1 + m / P);      /* same limit as marked f-number */

    var frameWidthMm = sensor.w / m;
    var k = 1 + m / P;

    var r = {
      sensor: sensor, pitchMm: pitchMm, cocMode: cocMode, cocMm: cocMm, cocPxEq: cocPxEq, cocDesc: cocDesc,
      m: m, ratioLabel: ratioText(m), frameWidthMm: frameWidthMm,
      aperture: N, pupil: effMode ? 1 : P, effMode: effMode, nEff: nEff, k: k,
      dofClassic: dofClassic, dofWave: dofWave, dofUsed: dofUsed, usedWave: usedWave,
      stepMm: stepMm, depth: D, overlap: overlap, intervals: intervals, frames: frames,
      railTravel: railTravel, seconds: seconds, totalTime: totalTime,
      airyMm: airyMm, airyPx: airyPx, ratio: ratio, diff: diff,
      nEffLimit: nEffLimit, nLimit: nLimit, notices: []
    };

    /* ---------- notices (plain-language, testable) ---------- */
    var notices = r.notices;
    var balTxt = 'effective f/' + f1(nEffLimit) + (effMode ? '' : ' (marked f/' + f1(nLimit) + ')');
    if (diff.label === 'Not limiting') {
      notices.push({ level: 'ok', code: 'diff-ok', text: 'Diffraction is not limiting: the Airy disk (' + fmtUm(airyMm) + ', ' + f2(airyPx) + ' px) is ' + f2(ratio) + ' × your CoC (' + fmtUm(cocMm) + '). You can stop down further — depth per frame keeps growing until the balance point at about ' + balTxt + '.' });
    } else if (diff.label === 'Balanced') {
      notices.push({ level: 'ok', code: 'diff-balanced', text: 'Aperture is near the diffraction balance point: the Airy disk (' + fmtUm(airyMm) + ', ' + f2(airyPx) + ' px) is ' + f2(ratio) + ' × your CoC (' + fmtUm(cocMm) + '). Each frame can deliver about ' + fmtLen(dofWave) + ' of diffraction-limited depth.' });
    } else if (diff.label === 'Caution') {
      notices.push({ level: 'warn', code: 'diff-caution', text: 'Diffraction warning: at effective f/' + f1(nEff) + ' the Airy disk (' + fmtUm(airyMm) + ', ' + f2(airyPx) + ' px) is ' + f2(ratio) + ' × your CoC (' + fmtUm(cocMm) + '). The aperture is past the balance point of about ' + balTxt + ', so stopping down further only adds blur — open up about a stop and let the stack cover the depth.' });
    } else {
      notices.push({ level: 'warn', code: 'diff-strong', text: 'Strong diffraction warning: at effective f/' + f1(nEff) + ' the Airy disk (' + fmtUm(airyMm) + ', ' + f2(airyPx) + ' px) is ' + f2(ratio) + ' × your CoC (' + fmtUm(cocMm) + '). Every frame at this aperture is diffraction-soft: open up one to two stops and take more frames. Focus stacking cannot recover detail that diffraction removes.' });
    }

    if (effMode) {
      notices.push({ level: 'info', code: 'eff-mode', text: 'Effective f-number mode: f/' + trimNum(N, 2) + ' is treated as the effective f-number your camera reports, so pupil magnification is not applied (N_eff = N).' });
    } else if (Math.abs(P - 1) < 1e-9 && m >= 0.5) {
      notices.push({ level: 'info', code: 'pupil-assumed', text: 'Pupil magnification 1.00 assumed — the symmetric-lens estimate. Long telephoto macros are often 0.4–0.7 (Canon 180 mm ≈ 0.5 at 1:1), which makes the effective f-number, Airy disk and DoF larger than shown.' });
    }
    if (usedWave) {
      notices.push({ level: 'info', code: 'wave-used', text: 'Spacing uses the diffraction-limited (wave-optics) DoF of ' + fmtLen(dofWave) + ' because it is larger than the classic CoC-based DoF of ' + fmtLen(dofClassic) + ' — Zerene Stacker’s rule, so you never step beyond the sharp slice at this aperture.' });
    }
    if (m < 0.1) {
      notices.push({ level: 'warn', code: 'mag-low', text: 'Magnification is below 0.1× — outside the close-up range where this symmetric formula is most reliable. Treat the depth of field as a rough estimate.' });
    }
    if (m > 10) {
      notices.push({ level: 'info', code: 'mag-high', text: 'At 10× and beyond, a microscope objective’s numerical aperture (NA) describes the optics better than f-numbers do — treat the step as a starting point.' });
    }
    if (overlap <= 0) {
      notices.push({ level: 'warn', code: 'overlap-none', text: '0% overlap leaves no safety margin: rail error, field curvature or subject movement will show as focus bands. 20–30% is a safer starting point.' });
    }
    if (overlap >= 60) {
      notices.push({ level: 'info', code: 'overlap-high', text: 'High overlap (' + trimNum(overlap, 1) + '%) makes the step small and the frame count large. Past about 50% you rarely gain visible sharpness — it buys tolerance for rail error instead.' });
    }
    if (frames > 300) {
      notices.push({ level: 'warn', code: 'frames-large', text: 'Large stack: ' + fInt(frames) + ' frames is about ' + fmtTime(totalTime) + ' of capture at ' + trimNum(seconds, 2) + ' s per frame. Check card space, battery and stacking memory; a wider aperture (if diffraction allows) cuts the count.' });
    }

    return r;
  }

  /* ---------- aperture comparison ---------- */
  function compareApertures(input) {
    var list = APERTURES.slice();
    var cur = Number(input.aperture);
    var found = false;
    for (var i = 0; i < list.length; i++) if (Math.abs(list[i] - cur) / cur < 1e-6) found = true;
    if (!found && isFinite(cur) && cur > 0) { list.push(cur); list.sort(function (a, b) { return a - b; }); }
    var out = [];
    for (var j = 0; j < list.length; j++) {
      var inp = {}, key;
      for (key in input) if (Object.prototype.hasOwnProperty.call(input, key)) inp[key] = input[key];
      inp.aperture = list[j];
      var r = calculate(inp);
      if (r.error) { out.push({ aperture: list[j], error: r.error, current: false }); continue; }
      r.current = Math.abs(list[j] - cur) / cur < 1e-6;
      out.push(r);
    }
    return out;
  }

  /* ---------- copy summary ---------- */
  function summaryText(r) {
    var lines = [];
    lines.push('MACRO FOCUS STACKING PLAN — ' + r.sensor.name);
    lines.push('Magnification: ' + f2(r.m) + '× (' + r.ratioLabel + ') · frame width ' + fmtLen(r.frameWidthMm));
    if (r.effMode) lines.push('Aperture: f/' + trimNum(r.aperture, 2) + ' displayed on camera (effective)');
    else lines.push('Aperture: f/' + trimNum(r.aperture, 2) + ' marked → f/' + f1(r.nEff) + ' effective (pupil magnification ' + f2(r.pupil) + ')');
    lines.push('CoC: ' + fmtUm(r.cocMm) + ' (' + r.cocDesc + ')');
    lines.push('DoF per frame: ' + fmtLen(r.dofClassic) + ' classic · ' + fmtLen(r.dofWave) + ' diffraction-limited (wave optics)');
    lines.push('Recommended step: ' + fmtLen(r.stepMm) + ' (' + trimNum(r.overlap, 1) + '% overlap → ' + Math.round(100 - r.overlap) + '% of ' + (r.usedWave ? 'diffraction-limited' : 'classic') + ' DoF ' + fmtLen(r.dofUsed) + ')');
    lines.push('Subject depth: ' + fmtLen(r.depth) + ' → ' + fInt(r.frames) + ' frames (' + fInt(r.intervals) + ' intervals, ' + fmtLen(r.railTravel) + ' rail travel)');
    lines.push('Estimated time: ' + fmtTime(r.totalTime) + ' (' + fInt(r.frames) + ' frames × ' + trimNum(r.seconds, 2) + ' s)');
    lines.push('Diffraction: Airy disk ' + fmtUm(r.airyMm) + ' (' + f2(r.airyPx) + ' px) = ' + f2(r.ratio) + ' × CoC — ' + r.diff.label);
    lines.push('Source: 100412.github.io/focus-stacking-calculator/ (formulas verified 2026-12-19)');
    return lines.join('\n');
  }

  /* ---------- inline SVG diagram ---------- */
  function svgDiagram(r) {
    var W = 1000, H = 430;
    var out = [];
    var x0 = 340, x1 = 945, bandTop = 62, bandBot = 122, bandH = bandBot - bandTop;
    var sx = (x1 - x0) / r.depth;
    function X(mm) { return Math.min(x1, Math.max(x0, x0 + mm * sx)); }
    var frames = r.frames, step = r.stepMm, T = r.dofUsed, D = r.depth;
    var hidden = 0;

    var aria = 'Focus stack diagram: ' + r.sensor.name + ', magnification ' + f2(r.m) + ' times, effective f/' + f1(r.nEff) +
      '. ' + fInt(frames) + ' frames spaced ' + fmtLen(step) + ' apart to cover ' + fmtLen(D) + ' of subject depth; each frame’s depth of field is ' + fmtLen(T) + ' with ' + trimNum(r.overlap, 1) + '% overlap.';

    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(aria) + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">');
    out.push('<defs><marker id="fsArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#344054"/></marker></defs>');

    /* --- sensor --- */
    out.push('<rect x="20" y="46" width="98" height="92" rx="8" fill="#eef1ff" stroke="#2f4bd8" stroke-width="1.4"/>');
    out.push('<text x="69" y="70" text-anchor="middle" font-size="17" font-weight="700" fill="#22307a">SENSOR</text>');
    out.push('<text x="69" y="88" text-anchor="middle" font-size="14" fill="#344054">' + trimNum(round(r.sensor.w, 2), 2) + ' × ' + trimNum(round(r.sensor.h, 2), 2) + ' mm</text>');
    out.push('<text x="69" y="105" text-anchor="middle" font-size="14" fill="#344054">' + fInt(r.sensor.pxW) + ' px</text>');
    out.push('<text x="69" y="123" text-anchor="middle" font-size="13.5" fill="#667085">pitch ' + fmtUm(r.pitchMm) + '</text>');

    /* --- optical axis + lens --- */
    out.push('<line x1="118" y1="92" x2="186" y2="92" stroke="#98a2b3" stroke-width="1.5" stroke-dasharray="5 5"/>');
    out.push('<ellipse cx="205" cy="92" rx="17" ry="46" fill="#c7d2fe" fill-opacity="0.8" stroke="#4338ca" stroke-width="1.7"/>');
    out.push('<line x1="205" y1="50" x2="205" y2="134" stroke="#4338ca" stroke-width="1.3"/>');
    out.push('<line x1="224" y1="92" x2="326" y2="92" stroke="#344054" stroke-width="1.6" marker-end="url(#fsArr)"/>');
    out.push('<text x="205" y="26" text-anchor="middle" font-size="17" font-weight="700" fill="#1e293b">LENS</text>');
    out.push('<text x="205" y="154" text-anchor="middle" font-size="16" font-weight="700" fill="#1e293b">m = ' + f2(r.m) + '× (' + r.ratioLabel + ')</text>');
    out.push('<text x="205" y="172" text-anchor="middle" font-size="14.5" fill="#475467">' + (r.effMode ? 'f/' + trimNum(r.aperture, 2) + ' effective (shown)' : 'f/' + trimNum(r.aperture, 2) + ' → N_eff f/' + f1(r.nEff)) + '</text>');

    /* --- stack overview --- */
    var shown = frames <= 80 ? frames : 0;
    out.push('<text x="' + x0 + '" y="26" font-size="18" font-weight="700" fill="#1e293b">STACK SLICES ALONG SUBJECT DEPTH · ' + fInt(frames) + ' frames · step ' + fmtLen(step) + '</text>');
    /* DoF bracket of frame 1 above the band */
    var dofRight = X(T);
    out.push('<line x1="' + x0.toFixed(1) + '" y1="46" x2="' + dofRight.toFixed(1) + '" y2="46" stroke="#1e35a8" stroke-width="1.5" marker-start="url(#fsArr)" marker-end="url(#fsArr)"/>');
    out.push('<line x1="' + x0.toFixed(1) + '" y1="46" x2="' + x0.toFixed(1) + '" y2="62" stroke="#1e35a8" stroke-width="1"/>');
    out.push('<line x1="' + dofRight.toFixed(1) + '" y1="46" x2="' + dofRight.toFixed(1) + '" y2="62" stroke="#1e35a8" stroke-width="1"/>');
    out.push('<text x="' + (dofRight + 8).toFixed(1) + '" y="51" font-size="14.5" font-weight="700" fill="#1e35a8">1 frame’s DoF ' + fmtLen(T) + '</text>');

    out.push('<rect x="' + x0 + '" y="' + bandTop + '" width="' + (x1 - x0) + '" height="' + bandH + '" rx="8" fill="#f8f9fd" stroke="#d0d5dd" stroke-width="1.2"/>');
    /* first frame DoF band */
    out.push('<rect x="' + x0.toFixed(1) + '" y="' + (bandTop + 1) + '" width="' + Math.max(0, dofRight - x0).toFixed(1) + '" height="' + (bandH - 2) + '" rx="6" fill="#2f4bd8" fill-opacity="0.14"/>');

    /* frame centre lines */
    var idxs = [], i;
    if (frames <= 80) { for (i = 0; i < frames; i++) idxs.push(i); }
    else {
      var kStep = Math.ceil(frames / 60);
      for (i = 0; i < frames; i += kStep) idxs.push(i);
      if (idxs[idxs.length - 1] !== frames - 1) idxs.push(frames - 1);
      hidden = frames - idxs.length;
    }
    for (i = 0; i < idxs.length; i++) {
      var fi = idxs[i];
      var cx = x0 + Math.min(D, fi * step) * sx;
      var isFirst = fi === 0, isLast = fi === frames - 1;
      out.push('<line x1="' + cx.toFixed(1) + '" y1="' + (bandTop + 5) + '" x2="' + cx.toFixed(1) + '" y2="' + (bandBot - 5) + '" stroke="' + (isFirst ? '#1e35a8' : isLast ? '#b45309' : '#2f4bd8') + '" stroke-width="' + (isFirst || isLast ? '2.4' : '1.1') + '" opacity="' + (isFirst || isLast ? '1' : '0.72') + '"/>');
    }
    out.push('<text x="' + (x0 + 8) + '" y="' + (bandTop + 16) + '" font-size="14.5" font-weight="700" fill="#1e35a8">frame 1</text>');
    out.push('<text x="' + (x1 - 8) + '" y="' + (bandBot - 7) + '" text-anchor="end" font-size="14.5" font-weight="700" fill="#b45309">frame ' + fInt(frames) + '</text>');
    if (hidden > 0) out.push('<text x="' + ((x0 + x1) / 2) + '" y="' + (bandBot - 7) + '" text-anchor="middle" font-size="13.5" fill="#667085">' + fInt(idxs.length) + ' of ' + fInt(frames) + ' lines drawn</text>');

    /* depth ticks */
    var ticks = [0, 0.25, 0.5, 0.75, 1];
    for (i = 0; i < ticks.length; i++) {
      var tv = D * ticks[i], tx = x0 + tv * sx;
      out.push('<line x1="' + tx.toFixed(1) + '" y1="' + bandBot + '" x2="' + tx.toFixed(1) + '" y2="' + (bandBot + 6) + '" stroke="#667085" stroke-width="1"/>');
      out.push('<text x="' + tx.toFixed(1) + '" y="' + (bandBot + 21) + '" text-anchor="' + (i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle') + '" font-size="14" fill="#475467">' + (i === 0 ? '0' : i === ticks.length - 1 ? trimNum(round(tv, 2), 2) + ' mm' : trimNum(round(tv, 2), 2)) + '</text>');
    }
    out.push('<text x="' + x1 + '" y="' + (bandBot + 38) + '" text-anchor="end" font-size="14" fill="#475467">rail travel ' + fmtLen(r.railTravel) + ' (' + fInt(r.intervals) + ' intervals)</text>');

    /* --- zoom of the first frames --- */
    var zTitleY = 200, rowY0 = 224, rowH = 22, rowGap = 8, nZ = Math.min(4, frames);
    out.push('<text x="20" y="' + zTitleY + '" font-size="17.5" font-weight="700" fill="#1e293b">ZOOM — FIRST ' + nZ + ' FRAMES: DoF BANDS AND OVERLAP</text>');
    var xz0 = 132, xz1 = 948;
    var lo = -T / 2, hi = (nZ - 1) * step + T / 2, span = Math.max(1e-9, hi - lo);
    var zs = (xz1 - xz0) / span;
    function Z(mm) { return xz0 + (mm - lo) * zs; }
    var rowYs = [];
    for (i = 0; i < nZ; i++) rowYs.push(rowY0 + i * (rowH + rowGap));

    /* overlap zone shading (between frame 1 and frame 2) */
    var ovLeft = Z(step - T / 2), ovRight = Z(T / 2);
    if (ovRight - ovLeft > 1) {
      out.push('<rect x="' + ovLeft.toFixed(1) + '" y="' + rowYs[0] + '" width="' + (ovRight - ovLeft).toFixed(1) + '" height="' + (rowYs[nZ - 1] + rowH - rowYs[0]) + '" fill="#b45309" fill-opacity="0.10" stroke="#b45309" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="4 3"/>');
    }

    for (i = 0; i < nZ; i++) {
      var c = i * step;
      var lx = Z(c - T / 2), rx = Z(c + T / 2), ry = rowYs[i];
      out.push('<text x="' + (xz0 - 12) + '" y="' + (ry + 16) + '" text-anchor="end" font-size="15" font-weight="700" fill="#344054">Frame ' + (i + 1) + '</text>');
      out.push('<rect x="' + lx.toFixed(1) + '" y="' + ry + '" width="' + (rx - lx).toFixed(1) + '" height="' + rowH + '" rx="5" fill="#c7d2fe" stroke="#4338ca" stroke-width="1.3"/>');
      var ccx = Z(c);
      out.push('<line x1="' + ccx.toFixed(1) + '" y1="' + (ry - 4) + '" x2="' + ccx.toFixed(1) + '" y2="' + (ry + rowH + 4) + '" stroke="#312e81" stroke-width="1.6"/>');
      out.push('<text x="' + (rx + 10).toFixed(1) + '" y="' + (ry + 16) + '" font-size="14" fill="#475467">' + (i === 0 ? 'DoF ' + fmtLen(T) : (i === 1 ? 'shifted by step ' + fmtLen(step) : '')) + '</text>');
    }
    /* step bracket between frame 1 and frame 2 centres */
    var c1 = Z(0), c2 = Z(step);
    var yStepx = rowYs[nZ - 1] + rowH + 18;
    out.push('<line x1="' + c1.toFixed(1) + '" y1="' + (rowYs[nZ - 1] + rowH) + '" x2="' + c1.toFixed(1) + '" y2="' + (yStepx + 6) + '" stroke="#98a2b3" stroke-width="1" stroke-dasharray="3 3"/>');
    out.push('<line x1="' + c2.toFixed(1) + '" y1="' + (rowYs[nZ - 1] + rowH) + '" x2="' + c2.toFixed(1) + '" y2="' + (yStepx + 6) + '" stroke="#98a2b3" stroke-width="1" stroke-dasharray="3 3"/>');
    out.push('<line x1="' + c1.toFixed(1) + '" y1="' + yStepx + '" x2="' + c2.toFixed(1) + '" y2="' + yStepx + '" stroke="#344054" stroke-width="1.6" marker-start="url(#fsArr)" marker-end="url(#fsArr)"/>');
    out.push('<text x="' + ((c1 + c2) / 2).toFixed(1) + '" y="' + (yStepx + 22) + '" text-anchor="middle" font-size="15.5" font-weight="700" fill="#1e293b">Step ' + fmtLen(step) + ' = ' + trimNum(round(100 - r.overlap, 1), 1) + '% of DoF</text>');
    if (ovRight - ovLeft > 1) {
      out.push('<text x="' + ((ovLeft + ovRight) / 2).toFixed(1) + '" y="' + (yStepx + 42) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#9a5b00">overlap ' + trimNum(r.overlap, 1) + '% (' + fmtLen(T - step) + ')</text>');
    } else {
      out.push('<text x="' + ((c1 + c2) / 2).toFixed(1) + '" y="' + (yStepx + 42) + '" text-anchor="middle" font-size="14" fill="#9a5b00">' + trimNum(r.overlap, 1) + '% overlap — bands just touch</text>');
    }

    /* legend */
    var ly = 420;
    out.push('<rect x="20" y="' + (ly - 11) + '" width="14" height="14" rx="3" fill="#c7d2fe" stroke="#4338ca"/>');
    out.push('<text x="40" y="' + ly + '" font-size="14" fill="#475467">Focus slice (zone of acceptable sharpness per frame)</text>');
    out.push('<rect x="410" y="' + (ly - 11) + '" width="14" height="14" rx="3" fill="#b45309" fill-opacity="0.22" stroke="#b45309" stroke-dasharray="3 2"/>');
    out.push('<text x="430" y="' + ly + '" font-size="14" fill="#475467">Overlap shared by neighbours</text>');
    out.push('<line x1="672" y1="' + (ly - 4) + '" x2="692" y2="' + (ly - 4) + '" stroke="#1e35a8" stroke-width="2.4"/>');
    out.push('<text x="698" y="' + ly + '" font-size="14" fill="#475467">First frame</text>');
    out.push('<line x1="790" y1="' + (ly - 4) + '" x2="810" y2="' + (ly - 4) + '" stroke="#b45309" stroke-width="2.4"/>');
    out.push('<text x="816" y="' + ly + '" font-size="14" fill="#475467">Last frame</text>');

    out.push('</svg>');
    return out.join('');
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }

  window.FocusStack = {
    SENSORS: SENSORS, APERTURES: APERTURES, DEFAULTS: DEFAULTS, DIFF_BANDS: DIFF_BANDS,
    LAMBDA_UM: LAMBDA_UM, AIRY_UM_PER_F: AIRY_UM_PER_F, WAVE_DOF_K: WAVE_DOF_K,
    sensorById: sensorById, calculate: calculate, compareApertures: compareApertures,
    svgDiagram: svgDiagram, summaryText: summaryText, diffractionStatus: diffractionStatus,
    fmt: { f1: f1, f2: f2, f3: f3, fInt: fInt, fmtLen: fmtLen, fmtUm: fmtUm, fmtTime: fmtTime, ratioText: ratioText, trimNum: trimNum }
  };
})();
