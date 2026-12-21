/* Newtonian Secondary Mirror Size & Offset Calculator — data & engine (ToolShelf tool #6)
   Sources verified 2026-12-21:
   - Nils Olof Carlin — "FAQ about Collimating a Newtonian telescope" (bbastrodesigns.com/kolli/kolli.html):
     fully illuminated field x = (F·d − D·b)/(F − b)  →  d = x + b·(D − x)/F  (D primary diameter, d secondary
     minor axis, F focal length, b distance from secondary optical centre to the focus, x fully illuminated field);
     common offset = minor axis / (4 × focal ratio), toward the primary and away from the focuser;
     distance along the mirror face = offset × 1.414; visual diagonals usually no more than 20–25% obstruction,
     wide-field photo may need 30% or more; example 33 mm diagonal at f/6 → offset 1.3 mm.
   - Sky & Telescope — Nils Olof Carlin "Offsetting Your Secondary Mirror" (2006): Offset = (secondary size)/(4·focal ratio).
   - Jeff Beish — "Practical Calculations for Designing a Newtonian Telescope" (ALPO, rev. Feb 2019):
     minimum secondary c = D·l/F + (2·OR); 100% illuminated c = l(D − i)/F + i + (2·OR)  (l = secondary to focal plane,
     i = linear image size at focal plane, OR = overlap rim); typical field lens 19–25.4 mm for 1.25" eyepieces;
     12.7 mm (0.5") image size is fine for general visual, 6.4–9.5 mm for planetary;
     commercial sizes 0.75, 1.0, 1.22, 1.25, 1.33, 1.5, 1.52, 1.61, 1.75, 1.83, 1.97, 2.0, 2.14, 2.25, 2.5, 2.6,
     3.0, 3.1, 3.5, 4.0, 4.25, 4.5, 5.0 inches; pick the next size larger.
   - Stellafane — "The Diagonal Mirror" (stellafane.org/tm/dob/ota/diagonal.html): standard small sizes 0.75, 1.00,
     1.30, 1.52, 1.83, 2.14 in (minor axis); 45° diagonals are specified by minor axis.
   - Michael E. Lockwood — "Table of Secondary Mirror Sizes for Visual Newtonian Telescopes" (loptics.com/ATM/diagonals.html,
     2007, upd. 2019): don't go for the smallest possible secondary; his common rule: intercept = half mirror diameter + 4",
     divide by f/#, go up one flat size if close to a standard size (16" f/4 → 3.0 → buy 3.5").
   - Mel Bartels — Newtonian Reflecting Telescope Designer / Newtonian Diagonal Analysis: diagonal offset towards the
     primary and away from the focuser; overlapping-aperture method for off-axis illumination drop.
   - Newport Glass Works — Selecting Your Diagonal Mirror: makers typically use 0.18–0.22 × primary diameter;
     standard/low-profile focuser examples (8" f/6 → 1.83" standard / 1.52" low-profile; 10" f/6 → 2.14" / 1.83"; etc.).
   - Warren J. Smith / standard optics: off-axis beam at the secondary shifts by r·(F − L)/F for a field radius r.
*/
(function () {
  'use strict';

  var MM_PER_IN = 25.4;

  /* Commercial secondary mirror minor-axis sizes in inches (Beish / ALPO list, plus Stellafane & AstroSystems) */
  var STD_SIZES_IN = [0.75, 1.0, 1.22, 1.25, 1.30, 1.33, 1.5, 1.52, 1.61, 1.75, 1.83, 1.97, 2.0, 2.14, 2.25, 2.5, 2.6, 3.0, 3.1, 3.5, 4.0, 4.25, 4.5, 5.0, 6.0];

  /* What the "fully illuminated field" is sized for */
  var FIELD_PRESETS = [
    { value: 0, label: 'On-axis only — 0 mm (smallest possible diagonal)' },
    { value: 9.5, label: 'Planetary visual — 9.5 mm (0.375")' },
    { value: 12.7, label: 'General visual — 12.7 mm (0.5", classic advice)' },
    { value: 20, label: '1.25" eyepiece field stop — 20 mm (typical)' },
    { value: 27, label: '1.25" eyepiece maximum — 27 mm' },
    { value: 36, label: '2" eyepiece field stop — 36 mm' },
    { value: 43.3, label: 'Full-frame camera sensor diagonal — 43.3 mm' },
    { value: 28.3, label: 'APS-C camera sensor diagonal — 28.3 mm' },
    { value: 21.6, label: 'Micro Four Thirds sensor diagonal — 21.6 mm' },
    { value: 16, label: '1-inch camera sensor diagonal — 16 mm' },
    { value: -1, label: 'Custom field diameter' }
  ];

  /* Typical primary setups (D in mm, focal length in mm, typical intercept L in mm) */
  var PRIMARY_PRESETS = [
    { dIn: 6, fNum: 8, label: '6" f/8' },
    { dIn: 6, fNum: 5, label: '6" f/5' },
    { dIn: 8, fNum: 6, label: '8" f/6' },
    { dIn: 8, fNum: 5, label: '8" f/5' },
    { dIn: 8, fNum: 4, label: '8" f/4' },
    { dIn: 10, fNum: 5, label: '10" f/5' },
    { dIn: 12, fNum: 5, label: '12" f/5' },
    { dIn: 12, fNum: 4, label: '12" f/4' },
    { dIn: 16, fNum: 4.5, label: '16" f/4.5' },
    { dIn: 16, fNum: 4, label: '16" f/4' }
  ];

  var DEFAULTS = {
    Dmm: 200, Fmm: 1200, Lmm: 200, wmm: 20, smm: 50, rimMm: 0,
    unit: 'mm',
    tubeIDmm: 230, wallMm: 6, focuserHmm: 70, extraMm: 0, marginMm: 10,
    useTube: false
  };

  /* ---------- helpers ---------- */
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function trimNum(v, d) {
    var m = Math.pow(10, d === undefined ? 2 : d);
    return String(Math.round(v * m) / m);
  }
  function fmt(v, d) { return isNum(v) ? v.toFixed(d === undefined ? 1 : d) : '—'; }
  function sizeLabel(inches) {
    var v = Math.round(inches * 100) / 100;
    var str = String(v);
    if (str.indexOf('.') < 0) str += '.0';
    return str;
  }
  function inOf(mm) { return mm / MM_PER_IN; }
  function mmOf(inches) { return inches * MM_PER_IN; }

  function nextStandard(mm) {
    var d = inOf(mm);
    for (var i = 0; i < STD_SIZES_IN.length; i++) {
      if (STD_SIZES_IN[i] >= d - 1e-9) return STD_SIZES_IN[i];
    }
    return null;
  }
  function prevStandard(mm) {
    var d = inOf(mm);
    for (var i = STD_SIZES_IN.length - 1; i >= 0; i--) {
      if (STD_SIZES_IN[i] < d - 1e-9) return STD_SIZES_IN[i];
    }
    return null;
  }
  function standardAround(mm) {
    var d = inOf(mm);
    var upIdx = -1;
    for (var i = 0; i < STD_SIZES_IN.length; i++) {
      if (STD_SIZES_IN[i] >= d - 1e-9) { upIdx = i; break; }
    }
    var out = [];
    if (upIdx < 0) upIdx = STD_SIZES_IN.length - 1;
    for (var k = upIdx - 1; k <= upIdx + 2; k++) {
      if (k >= 0 && k < STD_SIZES_IN.length) out.push(STD_SIZES_IN[k]);
    }
    return out;
  }

  /* overlap area of two circles: radius R centred at origin, radius a centred at distance d */
  function overlapArea(R, a, d) {
    if (d >= R + a) return 0;
    if (d <= Math.abs(R - a)) {
      var rMin = Math.min(R, a);
      return Math.PI * rMin * rMin;
    }
    var x1 = (d * d + R * R - a * a) / (2 * d * R);
    var x2 = (d * d + a * a - R * R) / (2 * d * a);
    x1 = Math.max(-1, Math.min(1, x1));
    x2 = Math.max(-1, Math.min(1, x2));
    var alpha = Math.acos(x1);
    var beta = Math.acos(x2);
    var term = (-d + R + a) * (d + R - a) * (d - R + a) * (d + R + a);
    return R * R * alpha + a * a * beta - 0.5 * Math.sqrt(Math.max(0, term));
  }

  /* illumination fraction (0..1) at field radius r (mm) for secondary minor axis s (mm) */
  function illumAt(r, D, F, L, s) {
    var a = D * L / (2 * F);                  /* beam radius at the secondary (mm) */
    var R = s / 2;                            /* secondary half minor axis */
    if (a <= 0) return 0;
    var d = Math.abs(r) * (F - L) / F;        /* beam centre shift at the secondary */
    var A = overlapArea(R, a, d);
    return Math.max(0, Math.min(1, A / (Math.PI * a * a)));
  }

  /* uncapped fully illuminated field diameter for a secondary s (mm) */
  function fifOf(s, D, F, L) {
    var onAxis = D * L / F;
    if (s <= onAxis) return 0;
    return (s - onAxis) * F / (F - L);
  }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    input = input || {};
    var D = Number(input.Dmm), F = Number(input.Fmm), L = Number(input.Lmm);
    var w = Number(input.wmm), s = Number(input.smm);
    var rim = Number(input.rimMm) || 0;

    if (!isNum(D) || D <= 0) return { error: 'Enter the primary mirror diameter — greater than 0.' };
    if (!isNum(F) || F <= 0) return { error: 'Enter the primary focal length — greater than 0.' };
    if (!isNum(L) || L <= 0) return { error: 'Enter the secondary-to-focal-plane distance (intercept distance) — greater than 0.' };
    if (D < 50 || D > 1500) return { error: 'This calculator handles primary mirrors from 50 mm (2") to 1,500 mm (59").' };
    if (L >= F) return { error: 'The secondary-to-focus distance must be less than the focal length (the focus would be inside the primary cone).' };
    if (!isNum(w) || w < 0) return { error: 'Fully illuminated field diameter must be 0 or greater.' };
    if (w > 150) return { error: 'Fully illuminated field must be 150 mm (6") or less.' };
    if (s !== 0 && (!isNum(s) || s < 0)) return { error: 'Enter a candidate secondary minor axis (mm), or 0 to skip the check.' };
    if (!isNum(rim) || rim < 0 || rim > 20) return { error: 'Rim / bevel allowance must be between 0 and 20 mm per side.' };

    var fNum = F / D;
    var onAxis = D * L / F;                                /* minimum to catch the whole cone on axis */
    var requiredClear = onAxis + w * (F - L) / F;          /* clear minor axis for 100% illumination of field w */
    var required = requiredClear + 2 * rim;                /* physical size incl. rim allowance */
    var nextStd = nextStandard(required);
    var prevStd = prevStandard(required);

    /* candidate secondary */
    var cand = null;
    if (isNum(s) && s > 0) {
      var clear = Math.max(0, s - 2 * rim);
      var fif = fifOf(clear, D, F, L);
      var lin = clear / D * 100;
      var area = lin * lin / 100;
      var offsetAxis = clear / (4 * fNum);
      var offsetFace = offsetAxis * Math.SQRT2;
      var illumAtEdge = w > 0 ? illumAt(w / 2, D, F, L, clear) : 1;
      var lossMag = illumAtEdge < 1 && illumAtEdge > 0 ? -2.5 * Math.log10(illumAtEdge) : (illumAtEdge <= 0 ? Infinity : 0);
      cand = {
        s: s, clear: clear, fif: fif, lin: lin, area: area,
        offsetAxis: offsetAxis, offsetFace: offsetFace,
        illumAtEdge: illumAtEdge, lossMag: lossMag,
        covers: clear >= requiredClear - 1e-9,
        margin: clear - requiredClear
      };
    }

    /* comparison cards: the standard sizes around the requirement */
    var cards = [];
    standardAround(required).forEach(function (szIn) {
      var szMm = mmOf(szIn);
      var clear = Math.max(0, szMm - 2 * rim);
      var fif = fifOf(clear, D, F, L);
      var lin = clear / D * 100;
      var off = clear / (4 * fNum);
      cards.push({
        key: szIn.toFixed(2), sizeIn: szIn, sizeMm: szMm,
        fif: fif, lin: lin, area: lin * lin / 100, offsetAxis: off,
        meets: fif >= w - 1e-9,
        active: cand ? Math.abs(szIn - inOf(s)) < 0.02 : Math.abs(szIn - nextStd) < 1e-9
      });
    });

    /* notices */
    var notices = [];
    if (cand) {
      if (cand.covers) {
        notices.push({ level: 'ok', code: 'covers', text: 'A ' + trimNum(s, 2) + ' mm (' + trimNum(inOf(s), 2) + '") secondary fully illuminates your ' + trimNum(w, 1) + ' mm field: its fully illuminated field is ' + trimNum(cand.fif, 1) + ' mm (' + trimNum(inOf(cand.fif), 2) + '"), with ' + trimNum(cand.margin, 1) + ' mm to spare in the clear aperture.' });
      } else if (cand.fif <= 0) {
        notices.push({ level: 'warn', code: 'under-axis', text: 'A ' + trimNum(s, 2) + ' mm secondary is smaller than the on-axis cone (' + trimNum(onAxis, 1) + ' mm) — it does not even catch the whole primary on axis. Use at least ' + trimNum(requiredClear, 1) + ' mm clear (± rim) for a ' + trimNum(w, 1) + ' mm fully illuminated field.' });
      } else {
        notices.push({ level: 'warn', code: 'under-field', text: 'Your ' + trimNum(s, 2) + ' mm secondary gives a ' + trimNum(cand.fif, 1) + ' mm fully illuminated field, not the ' + trimNum(w, 1) + ' mm you asked for: at the edge of the ' + trimNum(w, 1) + ' mm field only ' + fmt(cand.illumAtEdge * 100, 0) + '% of the primary light arrives' + (isFinite(cand.lossMag) && cand.lossMag > 0 ? ' (−' + fmt(cand.lossMag, 2) + ' mag)' : '') + '. The next standard size, ' + (nextStd ? trimNum(nextStd, 2) + '" (' + trimNum(mmOf(nextStd), 1) + ' mm)' : 'custom') + ', covers it.' });
      }
      if (cand.lin > 30) {
        notices.push({ level: 'warn', code: 'obstruction-high', text: 'Central obstruction ' + fmt(cand.lin, 1) + '% linear (' + fmt(cand.area, 1) + '% of the primary area). Above about 30% linear, contrast loss on planets is noticeable for visual use — fine if this secondary is for a large imaging sensor and you accept it.' });
      } else if (cand.lin > 25) {
        notices.push({ level: 'info', code: 'obstruction-mid', text: 'Central obstruction ' + fmt(cand.lin, 1) + '% linear (' + fmt(cand.area, 1) + '% by area). Nils Olof Carlin’s visual guideline is 20–25% at most — acceptable on a fast, large telescope or for imaging, but it shows on planets in a small scope.' });
      } else if (cand.lin <= 25) {
        notices.push({ level: 'ok', code: 'obstruction-low', text: 'Central obstruction ' + fmt(cand.lin, 1) + '% linear (' + fmt(cand.area, 1) + '% by area) — within the 20–25% visual range Carlin recommends. Check that the fully illuminated field still covers your eyepiece or sensor.' });
      }
      if (rim > 0) {
        notices.push({ level: 'info', code: 'rim', text: 'Rim / bevel allowance ' + trimNum(rim, 1) + ' mm per side is subtracted from the candidate size (' + trimNum(cand.clear, 1) + ' mm clear aperture) and added to the required size (' + trimNum(required, 1) + ' mm physical). Beish adds 2×OR the same way.' });
      }
    }
    if (nextStd) {
      var nextMm = mmOf(nextStd);
      var nextFif = fifOf(Math.max(0, nextMm - 2 * rim), D, F, L);
      var nextLin = Math.max(0, nextMm - 2 * rim) / D * 100;
      notices.push({
        level: 'info', code: 'next-standard',
        text: 'Next standard size at or above the requirement: ' + sizeLabel(nextStd) + '" (' + trimNum(nextMm, 1) + ' mm) — gives a ' + trimNum(nextFif, 1) + ' mm fully illuminated field and ' + fmt(nextLin, 1) + '% linear obstruction' + (prevStd ? '. One step down, ' + sizeLabel(prevStd) + '" (' + trimNum(mmOf(prevStd), 1) + ' mm), illuminates ' + trimNum(fifOf(Math.max(0, mmOf(prevStd) - 2 * rim), D, F, L), 1) + ' mm.' : '.') +
          (cand ? '' : ' Enter that size above to check its illumination and offset.')
      });
    } else {
      notices.push({ level: 'info', code: 'no-standard', text: 'The requirement is larger than the 6.0" standard list — this is a custom or research-grade diagonal; use a maker’s interferometric report and Mel Bartels’ diagonal analysis for the final size.' });
    }
    if (fNum < 3.5) {
      notices.push({ level: 'info', code: 'very-fast', text: 'At f/' + trimNum(fNum, 2) + ' the cone is steep: the intercept distance L dominates the secondary size, and even small increases in L grow the secondary quickly — measure L from the secondary centre to the focal plane, and consider a low-profile focuser.' });
    } else if (fNum < 4) {
      notices.push({ level: 'info', code: 'fast-ratio', text: 'At f/' + trimNum(fNum, 2) + ' the intercept distance L is the main driver of secondary size' + (cand ? ' — your offset of ' + trimNum(cand.offsetAxis, 1) + ' mm per axis is worth marking on the mirror' : '') + '. Compare with one standard size down before you buy: the edge illumination curve shows what you would give up for a little less obstruction.' });
    }

    var r = {
      Dmm: D, Fmm: F, Lmm: L, wmm: w, smm: s, rimMm: rim, unit: input.unit || 'mm',
      fNum: fNum, onAxis: onAxis, requiredClear: requiredClear, required: required,
      nextStd: nextStd, nextMm: nextStd ? mmOf(nextStd) : null,
      prevStd: prevStd, cand: cand, cards: cards, notices: notices,
      title: trimNum(inOf(D), 1) + '" f/' + trimNum(fNum, 1) + ' · L ' + trimNum(L, 0) + ' mm · field ' + trimNum(w, 1) + ' mm'
    };
    return r;
  }

  /* ---------- copy summary ---------- */
  function summaryText(r) {
    var L = [];
    L.push('NEWTONIAN SECONDARY MIRROR — ToolShelf');
    L.push('Primary: ' + trimNum(r.Dmm, 1) + ' mm (' + trimNum(inOf(r.Dmm), 2) + '") · focal length ' + trimNum(r.Fmm, 0) + ' mm (' + trimNum(inOf(r.Fmm), 2) + '") · f/' + trimNum(r.fNum, 2));
    L.push('Secondary to focal plane (L): ' + trimNum(r.Lmm, 1) + ' mm (' + trimNum(inOf(r.Lmm), 2) + '") · fully illuminated field (w): ' + trimNum(r.wmm, 1) + ' mm (' + trimNum(inOf(r.wmm), 2) + '")');
    L.push('On-axis cone at secondary: ' + trimNum(r.onAxis, 1) + ' mm (' + trimNum(inOf(r.onAxis), 2) + '") — the smallest secondary that catches the whole primary on axis');
    L.push('REQUIRED SECONDARY' + (r.rimMm ? '' : ' (clear minor axis)') + ': ' + trimNum(r.rimMm ? r.required : r.requiredClear, 1) + ' mm (' + trimNum(inOf(r.rimMm ? r.required : r.requiredClear), 2) + '")' + (r.rimMm ? ' physical incl. 2×' + trimNum(r.rimMm, 1) + ' mm rim; clear minor axis ' + trimNum(r.requiredClear, 1) + ' mm' : ''));
    L.push('NEXT STANDARD SIZE UP: ' + (r.nextStd ? sizeLabel(r.nextStd) + '" (' + trimNum(r.nextMm, 1) + ' mm)' : 'over 6.0" — custom'));
    if (r.cand) {
      var c = r.cand;
      L.push('Candidate ' + trimNum(r.smm, 2) + ' mm (' + trimNum(inOf(r.smm), 2) + '"): clear ' + trimNum(c.clear, 1) + ' mm · fully illuminated field ' + trimNum(c.fif, 1) + ' mm · obstruction ' + fmt(c.lin, 1) + '% linear / ' + fmt(c.area, 1) + '% area · edge illumination ' + fmt(c.illumAtEdge * 100, 0) + '%' + (isFinite(c.lossMag) && c.lossMag > 0 ? ' (−' + fmt(c.lossMag, 2) + ' mag)' : ''));
      L.push('Offset: ' + trimNum(c.offsetAxis, 2) + ' mm (' + trimNum(inOf(c.offsetAxis), 3) + '") toward the primary and away from the focuser · ' + trimNum(c.offsetFace, 2) + ' mm along the diagonal face');
    }
    L.push('Formula: d = D·L/F + w·(F − L)/F = ' + trimNum(r.Dmm, 1) + '×' + trimNum(r.Lmm, 1) + '/' + trimNum(r.Fmm, 0) + ' + ' + trimNum(r.wmm, 1) + '×(' + trimNum(r.Fmm, 0) + ' − ' + trimNum(r.Lmm, 1) + ')/' + trimNum(r.Fmm, 0) + ' = ' + trimNum(r.requiredClear, 1) + ' mm');
    L.push('Source: 100412.github.io/newtonian-secondary-mirror-calculator/ (sources verified 2026-12-21)');
    return L.join('\n');
  }

  /* ---------- inline SVG diagram: folded light path + illumination curve ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }

  function svgDiagram(r) {
    var VW = 1000, VH = 520;
    var out = [];
    var D = r.Dmm, F = r.Fmm, L = r.Lmm, s = r.cand ? r.cand.clear : (r.nextMm || r.requiredClear);
    var unit = r.unit === 'in' ? 'in' : 'mm';
    function u(mm) { return unit === 'mm' ? trimNum(mm, 1) + ' mm' : trimNum(inOf(mm), 2) + '"'; }

    out.push('<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="' + esc('Newtonian secondary diagram: ' + trimNum(D, 1) + ' mm primary at f/' + trimNum(r.fNum, 1) + ', secondary ' + trimNum(r.Lmm, 0) + ' mm from the focal plane, required minor axis ' + trimNum(r.requiredClear, 1) + ' mm.') + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">');
    out.push('<defs>');
    out.push('<marker id="nsArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#475467"/></marker>');
    out.push('<marker id="nsArrB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#2f4bd8"/></marker>');
    out.push('<linearGradient id="nsCone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c7d2fe" stop-opacity="0.55"/><stop offset="1" stop-color="#eef1ff" stop-opacity="0.2"/></linearGradient>');
    out.push('</defs>');
    out.push('<rect x="0" y="0" width="' + VW + '" height="' + VH + '" fill="#ffffff"/>');

    /* title */
    out.push('<text x="24" y="30" font-size="18" font-weight="700" fill="#1e293b">NEWTONIAN SECONDARY — ' + esc(trimNum(D, 1) + ' mm f/' + trimNum(r.fNum, 2) + ' · L ' + trimNum(L, 0) + ' mm · field ' + trimNum(r.wmm, 1) + ' mm') + '</text>');
    out.push('<text x="976" y="30" text-anchor="end" font-size="14.5" fill="#475467">required minor axis ' + esc(u(r.requiredClear)) + '</text>');

    /* ---------- left panel: folded light path (schematic; radial scale exaggerated) ---------- */
    var axisX = 285, yPrim = 436, yTop = 78;
    var ySec = yPrim - (yPrim - yTop) * (F - L) / F;          /* secondary position along the axis */
    var halfD = 132;                                           /* primary half-width in px */
    var beamHalf = halfD * L / F;                              /* cone half-width at the secondary */
    var Lpx = 190;                                             /* L drawn as a fixed horizontal length */
    var focX = axisX + Lpx, focY = ySec;
    var sPx = Math.min(Math.max((s / D) * (2 * halfD), 22), 120);   /* projected minor axis in px (clamped for visibility) */

    /* cone from primary to secondary */
    out.push('<path d="M ' + (axisX - halfD) + ' ' + yPrim + ' L ' + (axisX - beamHalf).toFixed(1) + ' ' + ySec.toFixed(1) + ' L ' + (axisX + beamHalf).toFixed(1) + ' ' + ySec.toFixed(1) + ' L ' + (axisX + halfD) + ' ' + yPrim + ' Z" fill="url(#nsCone)" stroke="#2f4bd8" stroke-width="1.5" opacity="0.9"/>');
    /* reflected cone to the focus */
    out.push('<path d="M ' + (axisX - beamHalf).toFixed(1) + ' ' + ySec.toFixed(1) + ' L ' + focX + ' ' + focY.toFixed(1) + ' L ' + (axisX + beamHalf).toFixed(1) + ' ' + ySec.toFixed(1) + ' Z" fill="url(#nsCone)" stroke="#2f4bd8" stroke-width="1.5" opacity="0.9"/>');
    /* optical axis */
    out.push('<line x1="' + axisX + '" y1="' + yPrim + '" x2="' + axisX + '" y2="' + yTop + '" stroke="#98a2b3" stroke-width="1.2" stroke-dasharray="5 5"/>');
    out.push('<line x1="' + axisX + '" y1="' + ySec.toFixed(1) + '" x2="' + (focX + 8) + '" y2="' + ySec.toFixed(1) + '" stroke="#98a2b3" stroke-width="1.2" stroke-dasharray="5 5"/>');

    /* primary mirror */
    out.push('<rect x="' + (axisX - halfD - 8) + '" y="' + yPrim + '" width="' + (2 * halfD + 16) + '" height="12" rx="3" fill="#344054"/>');
    out.push('<text x="' + axisX + '" y="' + (yPrim + 28) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#1e293b">PRIMARY ' + esc(u(D)) + ' · f/' + esc(trimNum(r.fNum, 2)) + '</text>');
    /* primary diameter dimension */
    out.push('<line x1="' + (axisX - halfD) + '" y1="' + (yPrim + 44) + '" x2="' + (axisX + halfD) + '" y2="' + (yPrim + 44) + '" stroke="#475467" stroke-width="1.2" marker-start="url(#nsArr)" marker-end="url(#nsArr)"/>');

    /* secondary diagonal (45°) */
    var secHalf = sPx / 2;
    out.push('<line x1="' + (axisX - secHalf).toFixed(1) + '" y1="' + (ySec + secHalf).toFixed(1) + '" x2="' + (axisX + secHalf).toFixed(1) + '" y2="' + (ySec - secHalf).toFixed(1) + '" stroke="#b45309" stroke-width="5" stroke-linecap="round"/>');
    out.push('<text x="' + (axisX - secHalf - 6) + '" y="' + (ySec + secHalf + 16) + '" text-anchor="end" font-size="13.5" font-weight="700" fill="#b45309" style="paint-order:stroke;stroke:#fff;stroke-width:4px">' + esc('secondary ' + u(s)) + '</text>');

    /* focal plane (vertical line at focX) */
    out.push('<line x1="' + focX + '" y1="' + (focY - 34) + '" x2="' + focX + '" y2="' + (focY + 34) + '" stroke="#0b7a55" stroke-width="2.5"/>');
    out.push('<text x="' + (focX + 8) + '" y="' + (focY - 38) + '" font-size="13.5" font-weight="700" fill="#0b7a55">focal plane</text>');
    out.push('<text x="' + (focX + 8) + '" y="' + (focY + 52) + '" font-size="12.5" fill="#475467">' + esc('FIF ' + u(r.cand ? r.cand.fif : fifOf(s, D, F, L))) + '</text>');

    /* L dimension (horizontal, from secondary to focal plane) */
    out.push('<line x1="' + axisX + '" y1="' + (ySec + 60) + '" x2="' + focX + '" y2="' + (ySec + 60) + '" stroke="#2f4bd8" stroke-width="1.5" marker-start="url(#nsArrB)" marker-end="url(#nsArrB)"/>');
    out.push('<text x="' + ((axisX + focX) / 2) + '" y="' + (ySec + 80) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#1e35a8">L = ' + esc(u(L)) + '</text>');

    /* F dimension (vertical, left) */
    var fx = axisX - halfD - 30;
    out.push('<line x1="' + fx + '" y1="' + yPrim + '" x2="' + fx + '" y2="' + (yTop - 12) + '" stroke="#475467" stroke-width="1.3" marker-start="url(#nsArr)" marker-end="url(#nsArr)"/>');
    out.push('<line x1="' + fx + '" y1="' + yTop + '" x2="' + (axisX - 8) + '" y2="' + yTop + '" stroke="#98a2b3" stroke-width="1"/>');
    out.push('<text transform="translate(' + (fx - 10) + ' ' + ((yPrim + yTop) / 2) + ') rotate(-90)" text-anchor="middle" font-size="14" font-weight="700" fill="#344054">F = ' + esc(u(F)) + '</text>');

    /* notes under the schematic */
    out.push('<text x="24" y="' + (VH - 12) + '" font-size="12.5" fill="#667085">' + esc('Schematic (radial scale exaggerated): on-axis cone at secondary = D·L/F = ' + trimNum(r.onAxis, 1) + ' mm; required minor axis = D·L/F + w·(F−L)/F = ' + trimNum(r.requiredClear, 1) + ' mm.') + '</text>');

    /* ---------- right panel: illumination curve ---------- */
    var gx0 = 640, gy0 = 96, gw = 336, gh = 300;
    var fif = r.cand ? r.cand.fif : fifOf(s, D, F, L);
    var aBeam = D * L / (2 * F);
    var rZero = ((s / 2) + aBeam) * F / (F - L);              /* field radius where illumination reaches 0 */
    var rMax = Math.max(rZero, r.wmm / 2 * 1.15, fif / 2 * 1.15, 1);
    var maxI = 1;

    out.push('<rect x="' + gx0 + '" y="' + gy0 + '" width="' + gw + '" height="' + gh + '" rx="10" fill="#f8f9fd" stroke="#d0d5dd"/>');
    out.push('<text x="' + (gx0 + 14) + '" y="' + (gy0 - 14) + '" font-size="13.5" font-weight="700" fill="#1e293b">ILLUMINATION ACROSS THE FIELD</text>');

    /* axes */
    var px0 = gx0 + 44, py0 = gy0 + 22, pw = gw - 44 - 18, ph = gh - 22 - 42;
    function X(rmm) { return px0 + (rMax > 0 ? rmm / rMax * pw : 0); }
    function Y(fr) { return py0 + ph * (1 - clamp(fr, 0, maxI) / maxI); }

    /* grid lines at 0/25/50/75/100% */
    [0, 0.25, 0.5, 0.75, 1].forEach(function (fr) {
      var yy = Y(fr);
      out.push('<line x1="' + px0 + '" y1="' + yy.toFixed(1) + '" x2="' + (px0 + pw) + '" y2="' + yy.toFixed(1) + '" stroke="#e4e7ec" stroke-width="1"/>');
      out.push('<text x="' + (px0 - 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#667085">' + Math.round(fr * 100) + '%</text>');
    });

    /* 100% fully-illuminated zone */
    if (fif > 0) {
      out.push('<rect x="' + px0.toFixed(1) + '" y="' + Y(1).toFixed(1) + '" width="' + Math.max(1, X(fif / 2) - px0).toFixed(1) + '" height="' + (py0 + ph - Y(1)).toFixed(1) + '" fill="#e7f7ef"/>');
    }

    /* illumination curve */
    var pts = [];
    var N = 80;
    for (var i = 0; i <= N; i++) {
      var rr = rMax * i / N;
      var ii = illumAt(rr, D, F, L, s);
      pts.push(X(rr).toFixed(1) + ',' + Y(ii).toFixed(1));
    }
    out.push('<polyline points="' + pts.join(' ') + '" fill="none" stroke="#2f4bd8" stroke-width="2.6" stroke-linejoin="round"/>');

    /* requested field edge */
    if (r.wmm > 0) {
      var wx = X(r.wmm / 2);
      out.push('<line x1="' + wx.toFixed(1) + '" y1="' + py0 + '" x2="' + wx.toFixed(1) + '" y2="' + (py0 + ph) + '" stroke="#b45309" stroke-width="1.6" stroke-dasharray="5 4"/>');
      out.push('<text x="' + Math.min(wx + 6, px0 + pw - 4) + '" y="' + (py0 + 13) + '" text-anchor="' + (wx > px0 + pw - 110 ? 'end' : 'start') + '" font-size="11.5" font-weight="700" fill="#b45309" style="paint-order:stroke;stroke:#fff;stroke-width:3px">' + esc('your field ' + trimNum(r.wmm, 1) + ' mm (' + trimNum(illumAt(r.wmm / 2, D, F, L, s) * 100, 0) + '%)') + '</text>');
    }
    out.push('<text x="' + px0 + '" y="' + (py0 + ph + 24) + '" font-size="12.5" font-weight="700" fill="#344054">Field radius (mm) →</text>');
    out.push('<text x="' + (px0 + pw) + '" y="' + (py0 + ph + 24) + '" text-anchor="end" font-size="11.5" fill="#667085">' + esc('edge of FIF at ' + trimNum(fif / 2, 1) + ' mm') + '</text>');
    out.push('<text x="' + (gx0 + 14) + '" y="' + (py0 + ph + 46) + '" font-size="11.5" fill="#667085">' + esc('Shaded = 100% field, diameter ' + trimNum(fif, 1) + ' mm.') + '</text>');
    out.push('<text x="' + (gx0 + 14) + '" y="' + (py0 + ph + 62) + '" font-size="11.5" fill="#667085">' + esc('Curve: circular-aperture overlap estimate (Bartels’ ellipse differs slightly).') + '</text>');

    out.push('</svg>');
    return out.join('');
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  window.NewtonianSecondary = {
    MM_PER_IN: MM_PER_IN, STD_SIZES_IN: STD_SIZES_IN, FIELD_PRESETS: FIELD_PRESETS,
    PRIMARY_PRESETS: PRIMARY_PRESETS, DEFAULTS: DEFAULTS,
    calculate: calculate, summaryText: summaryText, svgDiagram: svgDiagram, sizeLabel: sizeLabel,
    illumAt: illumAt, fifOf: fifOf, overlapArea: overlapArea,
    nextStandard: nextStandard, prevStandard: prevStandard,
    fmt: { trimNum: trimNum, fmt: fmt, inOf: inOf, mmOf: mmOf, clamp: clamp, isNum: isNum }
  };
})();
