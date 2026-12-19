/* Cabinet Door Overlay & Size Calculator — data & engine (ToolShelf tool #4)
   Sources verified 2026-12-19:
   - Rockler — Measuring Guide for Custom Doors and Drawers (go.rockler.com/tech/custom-doors-and-drawers-measuring-guide.pdf, rev. 04/22):
     single overlay door = opening + left + right overlay (height = opening + top + bottom);
     split overlay door = (opening / 2) + (hinge overlay - 1/16");
     single inset door: subtract no less than 1/4" (1/8" gap all around);
     inset split door = (opening / 2) - 3/16"; measure the opening and round down to the nearest 1/16";
     order two split doors for openings wider than 22".
   - Rockler — Choosing the Right Cabinet Hinges / European Hinge Buying Guide (rockler.com/learn):
     overlay = distance the door overlaps the opening on the hinge side; half overlay covers ~5/16" of a 3/4" partition
     so two opposite doors leave ~1/8" between them; full inset, 3/8" inset ("lipped") doors.
   - Hampton Bay / Home Depot — Measuring and Care Guide, Custom Cabinet Doors & Drawer Fronts (images.thdstatic.com ... aa4f50a2...pdf):
     face-frame 1/2" overlay adds 1" (width & height); where pieces meet one another inside an opening,
     allow a 1/8" gap (subtract 1/16" per meeting edge); split doors = (opening + 1") / 2 - 1/16";
     frameless: 1/8" gap between drawer fronts and the cabinet sides; drawer front width = box width - 1/4";
     frameless double doors = (box width - 3/8") / 2.
   - Cabinet Now — The Guide to Overlay and Inset Cabinet Doors (cabinetnow.com) and Printable Measuring Guide:
     inset single = opening - 1/4" for a 1/8" reveal around; split inset 36 x 16 -> 17.8125 x 15.75;
     overlay single = opening + 2 x overlay; split overlay = (opening + 2 x overlay - 0.125) / 2.
   - Roy's Wood Products — Overlay, Reveal, & Gap (royswoodproducts.com, 2020):
     inset "gap" usually 3/32" - 1/8" (2-3 mm); frameless full overlay 18.5 mm (11/16"), half overlay 8 mm (5/16"), inset 2-3 mm.
   - Blum — COMPACT / COMPACT BLUMOTION hinge product guide (Eagle Woodworking PDF; downloads.cabinetparts.com):
     COMPACT 38N partial overlay: 3/8", 1/2", 5/8", 3/4"; COMPACT 39C / 38C full overlay: 1", 1-1/4", 1-3/8", 1-1/2" (39C to 1-9/16").
   - Eagle Woodworking — Cabinet Door Hinges Guide (eaglewoodworking.com):
     face-frame full overlay = 1-1/4" overlay (Blum 39C), partial overlay = 1/2" (38N), inset uses a 2 mm reveal setup.
   - Blum — Concealed hinges technical PDF: overlay = fixed distance + boring distance - mounting plate height (OL = FD + B - H).
   - Woodcraft — Trouble-Free Raised-Panel Doors (woodcraft.com, Craig Bentzley):
     rail length = opening width - 2 x stile width + 2 x panel groove depth (groove usually 3/8" deep); stiles = door height;
     panel expansion allowance (roughly 3/16" in dry winter, ~1/16" undersize in humid summer).
   - Rockler — Eight Tips for Routing Cabinet Doors: rail length = overall width - two stiles + joinery (stub tenon) length.
   - Infinity Tools — How to Make Cabinet Doors (infinitytools.com): common 2-1/4" stiles and rails; profile width ~7/16";
     stile length = door height; rail length = door width - 2 x stile + 2 x profile width;
     panel width = door width - 2 x stile + 2 x groove depth - 1/8" clearance; panel height = door height - 2 x rail + 2 x groove depth - 1/8".
   - Freud — Premier Adjustable Cabinet Door Set manual (burnstools.com PDF): stiles & rails normally 2"-2-1/2" wide;
     stub tenon 13/32" (10.3 mm); panel width = door width - 2 x stile + 13/16" - 1/8" expansion;
     panel length = door height - 2 x rail + 13/16" - 1/16" expansion.
   - WalzCraft — Product Drawings & Specifications: order to the nearest 1/32" if ordering in inches, nearest whole mm in metric.
   - KCMA A161.1-2022: dimensional tolerance ± 3.175 mm (0.125 in) of the nominal dimension.
   - CutListFlow — Cabinet Door Size & Drawer Box Formulas (cutlistflow.com, 2026-11): frameless full overlay single =
     carcass width - total reveal (typically 1/16" per side); pair = (carcass width - 2 x side reveal - center gap) / 2;
     face-frame single = opening + 2 x overlay; inset = opening - 2 x gap; side-mount slides deduct ~1" total (1/2" per side).
*/
(function () {
  'use strict';

  var MM_PER_IN = 25.4;

  var TYPES = {
    ff: { id: 'ff', name: 'Face-frame overlay', short: 'Face-frame overlay' },
    fl: { id: 'fl', name: 'Frameless full overlay', short: 'Frameless full overlay' },
    in: { id: 'in', name: 'Inset', short: 'Inset' }
  };

  var CONFIGS = {
    single: { id: 'single', name: 'Single door' },
    pair: { id: 'pair', name: 'Pair of doors' },
    drawer: { id: 'drawer', name: 'Drawer front' }
  };

  /* Face-frame hinge overlays listed in Blum's COMPACT product guide (38N partial overlay; 39C/38C full overlay)
     and on Barker Door's face-frame overlay hinge page. */
  var HINGE_OVERLAYS = [
    { value: 0.375, label: '3/8" overlay (Blum COMPACT 38N)', text: '3/8"' },
    { value: 0.5, label: '1/2" overlay (Blum COMPACT 38N — partial overlay)', text: '1/2"' },
    { value: 0.625, label: '5/8" overlay (Blum COMPACT 38N)', text: '5/8"' },
    { value: 0.75, label: '3/4" overlay (Blum COMPACT 38N)', text: '3/4"' },
    { value: 1, label: '1" overlay (Blum COMPACT 39C — full overlay)', text: '1"' },
    { value: 1.25, label: '1-1/4" overlay (Blum COMPACT 39C / 38C — full overlay)', text: '1-1/4"' },
    { value: 1.375, label: '1-3/8" overlay (Blum COMPACT 39C)', text: '1-3/8"' },
    { value: 1.5, label: '1-1/2" overlay (Blum COMPACT 39C / 38C)', text: '1-1/2"' }
  ];

  var REVEAL_INSET = [
    { value: 0.0625, label: '1/16" — very tight (3/32" or less: binding risk)' },
    { value: 0.09375, label: '3/32" — tight, premium reveal (≈2.4 mm)' },
    { value: 0.125, label: '1/8" — standard inset reveal (3.2 mm)' }
  ];
  var REVEAL_FRAMELESS = [
    { value: 0.0625, label: '1/16" per side — 1/8" total (modern 3 mm gaps)' },
    { value: 0.125, label: '1/8" per side — 1/4" total (Hampton Bay / Home Depot guide)' }
  ];

  var PREGISION = [
    { value: 16, label: '1/16"' },
    { value: 32, label: '1/32"' },
    { value: 64, label: '1/64"' }
  ];

  var DEFAULTS = {
    widthIn: 13.875, heightIn: 27.5,
    unit: 'in',
    ctype: 'ff',
    config: 'single',
    ol: 0.5, or: 0.5, ot: 0.5, ob: 0.5,
    reveal: 0.125,
    gap: 0.125,
    prec: 32,
    drawerMeets: 'none',
    stileW: 2.25, railW: 2.25, tenon: 0.375, groove: 0.375,
    frameStile: 1.5,
    cutOn: true
  };

  /* ---------- number helpers ---------- */
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function trimNum(v, d) {
    var m = Math.pow(10, d === undefined ? 4 : d);
    var r = Math.round(v * m) / m;
    return String(r);
  }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  function roundTo(v, denom) { return Math.round(v * denom) / denom; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* Fraction string, e.g. 14.875 @32 -> 14-7/8" ; 0.5 @32 -> 1/2" ; 15 @32 -> 15" */
  function fmtFrac(v, denom) {
    if (!isNum(v)) return '—';
    var d = denom || 32;
    var neg = v < 0 && Math.round(Math.abs(v) * d) > 0;
    var n = Math.round(Math.abs(v) * d);
    var whole = Math.floor(n / d);
    var rem = n - whole * d;
    var out;
    if (rem === 0) {
      out = String(whole);
    } else {
      var g = gcd(rem, d);
      var f = (rem / g) + '/' + (d / g);
      out = whole === 0 ? f : whole + '-' + f;
    }
    return (neg ? '-' : '') + out + '"';
  }

  /* Decimal inches string without unit, e.g. 14.875 */
  function fmtDecNum(v, d) {
    if (!isNum(v)) return '—';
    var m = Math.pow(10, d === undefined ? 4 : d);
    var r = Math.round(v * m) / m;
    return String(r);
  }
  function fmtMm(v, d) {
    if (!isNum(v)) return '—';
    var mm = v * MM_PER_IN;
    var m = Math.pow(10, d === undefined ? 1 : d);
    var r = Math.round(mm * m) / m;
    return (Math.abs(r - Math.round(r)) < 1e-9 ? String(Math.round(r)) : r.toFixed(d === undefined ? 1 : d)) + ' mm';
  }

  /* Parse a length typed by the user into inches.
     Accepts: 14.5 · 14-1/2 · 14 1/2 · 1/2 · 14-1/2" · 14½? (not required) */
  function parseInches(text) {
    if (typeof text === 'number') return text;
    var s = String(text == null ? '' : text).trim();
    s = s.replace(/["″”]/g, '').replace(/\u00BD/g, '1/2').replace(/\u00BC/g, '1/4').replace(/\u00BE/g, '3/4')
      .replace(/\u215B/g, '1/8').replace(/\u215C/g, '3/8').replace(/\u215D/g, '5/8').replace(/\u215E/g, '7/8')
      .replace(/,/g, '.').trim();
    if (!s) return NaN;
    var m;
    /* 14-1/2 or 14 1/2 */
    m = s.match(/^([+-]?\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/);
    if (m) {
      var den = parseInt(m[3], 10);
      if (!den) return NaN;
      var whole = parseInt(m[1], 10);
      var frac = parseInt(m[2], 10) / den;
      return whole < 0 ? whole - frac : whole + frac;
    }
    /* 1/2 */
    m = s.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
    if (m) {
      var d2 = parseInt(m[2], 10);
      if (!d2) return NaN;
      return parseInt(m[1], 10) / d2;
    }
    /* decimal / integer */
    if (/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(s)) return parseFloat(s);
    return NaN;
  }

  function parseLength(text, unit) {
    var v = parseInches(text);
    if (!isFinite(v)) return NaN;
    return unit === 'mm' ? v / MM_PER_IN : v;
  }

  /* ---------- cut list ---------- */
  function cutList(doorW, doorH, opt) {
    var stileW = Number(opt.stileW), railW = Number(opt.railW);
    var tenon = Number(opt.tenon), groove = Number(opt.groove);
    if (!isNum(stileW) || stileW <= 0 || !isNum(railW) || railW <= 0) return null;
    if (!isNum(tenon) || tenon < 0 || !isNum(groove) || groove < 0) return null;
    var railLen = doorW - 2 * stileW + 2 * tenon;
    var panelW = doorW - 2 * stileW + 2 * groove - 0.125;   /* 1/8" total width clearance (Infinity Tools; Freud 1/8") */
    var panelH = doorH - 2 * railW + 2 * groove - 0.0625;   /* 1/16" length clearance along the grain (Freud) */
    if (railLen <= 0 || panelW <= 0 || panelH <= 0) return null;
    return {
      stileW: stileW, railW: railW, tenon: tenon, groove: groove,
      stiles: { qty: 2, len: doorH, wid: stileW },
      rails: { qty: 2, len: railLen, wid: railW },
      panel: { qty: 1, wid: panelW, len: panelH },
      railLen: railLen, panelW: panelW, panelH: panelH
    };
  }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    input = input || {};
    var W = Number(input.widthIn), H = Number(input.heightIn);
    var ctype = input.ctype || DEFAULTS.ctype;
    var config = input.config || DEFAULTS.config;
    var ol = Number(input.ol), or = Number(input.or), ot = Number(input.ot), ob = Number(input.ob);
    var reveal = Number(input.reveal);
    var gap = Number(input.gap);
    var prec = [16, 32, 64].indexOf(Number(input.prec)) >= 0 ? Number(input.prec) : 32;
    var drawerMeets = input.drawerMeets || 'none';
    var frameStile = Number(input.frameStile);
    var cutOn = input.cutOn !== false;

    if (!isNum(W) || W <= 0) return { error: 'Enter an opening width greater than 0.' };
    if (!isNum(H) || H <= 0) return { error: 'Enter an opening height greater than 0.' };
    if (W < 1 || H < 1) return { error: 'Opening dimensions must be at least 1 in (25 mm).' };
    if (W > 240 || H > 240) return { error: 'This calculator handles openings up to 240 in (6096 mm).' };
    if (!TYPES[ctype]) return { error: 'Choose a cabinet type (face-frame overlay, frameless full overlay or inset).' };
    if (!CONFIGS[config]) return { error: 'Choose a door configuration (single, pair or drawer front).' };
    if (!isNum(gap) || gap < 0 || gap > 1) return { error: 'Gap must be between 0 and 1 in.' };
    if (ctype === 'ff') {
      if (!isNum(ol) || !isNum(or) || !isNum(ot) || !isNum(ob) ||
        ol < 0 || or < 0 || ot < 0 || ob < 0 || ol > 2 || or > 2 || ot > 2 || ob > 2) {
        return { error: 'Overlays must be between 0 and 2 in on each side.' };
      }
    }
    if (ctype === 'in' || ctype === 'fl') {
      if (!isNum(reveal) || reveal <= 0 || reveal > 0.5) return { error: 'Reveal must be greater than 0 and no more than 1/2 in per side.' };
    }
    if (ctype === 'ff' && (!isNum(frameStile) || frameStile < 0.25 || frameStile > 6)) {
      return { error: 'Face-frame stile width must be between 1/4 and 6 in.' };
    }

    var meetEdges = 0;
    if (config === 'drawer') {
      if (drawerMeets === 'both') meetEdges = 2;
      else if (drawerMeets === 'top' || drawerMeets === 'bottom') meetEdges = 1;
    }

    var baseW, baseH, doorW, doorH, qty = 1;
    var formulaW = '', formulaH = '';
    var opOL = ctype === 'ff' ? ol : 0;
    var opOR = ctype === 'ff' ? or : 0;
    var opOT = ctype === 'ff' ? ot : 0;
    var opOB = ctype === 'ff' ? ob : 0;

    if (ctype === 'ff') {
      baseW = W + ol + or;
      baseH = H + ot + ob;
      if (config === 'single') {
        doorW = baseW; doorH = baseH; qty = 1;
        formulaW = fmtDecNum(W, 3) + ' + ' + fmtDecNum(ol, 3) + ' + ' + fmtDecNum(or, 3) + ' = ' + trimNum(doorW, 4);
        formulaH = fmtDecNum(H, 3) + ' + ' + fmtDecNum(ot, 3) + ' + ' + fmtDecNum(ob, 3) + ' = ' + trimNum(doorH, 4);
      } else if (config === 'pair') {
        doorW = (baseW - gap) / 2; doorH = baseH; qty = 2;
        formulaW = '(' + fmtDecNum(W, 3) + ' + ' + fmtDecNum(ol, 3) + ' + ' + fmtDecNum(or, 3) + ' − ' + fmtDecNum(gap, 3) + ') ÷ 2 = ' + trimNum(doorW, 4);
        formulaH = fmtDecNum(H, 3) + ' + ' + fmtDecNum(ot, 3) + ' + ' + fmtDecNum(ob, 3) + ' = ' + trimNum(doorH, 4);
      } else {
        doorW = baseW; doorH = baseH - meetEdges * gap / 2; qty = 1;
        formulaW = fmtDecNum(W, 3) + ' + ' + fmtDecNum(ol, 3) + ' + ' + fmtDecNum(or, 3) + ' = ' + trimNum(doorW, 4);
        formulaH = fmtDecNum(H, 3) + ' + ' + fmtDecNum(ot, 3) + ' + ' + fmtDecNum(ob, 3) +
          (meetEdges ? ' − ' + meetEdges + ' × ' + fmtDecNum(gap / 2, 3) : '') + ' = ' + trimNum(doorH, 4);
      }
    } else {
      baseW = W - 2 * reveal;
      baseH = H - 2 * reveal;
      if (config === 'single') {
        doorW = baseW; doorH = baseH; qty = 1;
        formulaW = fmtDecNum(W, 3) + ' − 2 × ' + fmtDecNum(reveal, 4) + ' = ' + trimNum(doorW, 4);
        formulaH = fmtDecNum(H, 3) + ' − 2 × ' + fmtDecNum(reveal, 4) + ' = ' + trimNum(doorH, 4);
      } else if (config === 'pair') {
        doorW = (baseW - gap) / 2; doorH = baseH; qty = 2;
        formulaW = '(' + fmtDecNum(W, 3) + ' − 2 × ' + fmtDecNum(reveal, 4) + ' − ' + fmtDecNum(gap, 3) + ') ÷ 2 = ' + trimNum(doorW, 4);
        formulaH = fmtDecNum(H, 3) + ' − 2 × ' + fmtDecNum(reveal, 4) + ' = ' + trimNum(doorH, 4);
      } else {
        doorW = baseW; doorH = baseH - meetEdges * gap / 2; qty = 1;
        formulaW = fmtDecNum(W, 3) + ' − 2 × ' + fmtDecNum(reveal, 4) + ' = ' + trimNum(doorW, 4);
        formulaH = fmtDecNum(H, 3) + ' − 2 × ' + fmtDecNum(reveal, 4) +
          (meetEdges ? ' − ' + meetEdges + ' × ' + fmtDecNum(gap / 2, 3) : '') + ' = ' + trimNum(doorH, 4);
      }
    }

    if (doorW <= 0 || doorH <= 0) return { error: 'The reveal/gap is larger than the opening — check the dimensions.' };

    var denom = prec;
    var rW = roundTo(doorW, denom), rH = roundTo(doorH, denom);
    function dirOf(exact, rounded) {
      if (rounded > exact + 1e-9) return 'up';
      if (rounded < exact - 1e-9) return 'down';
      return 'exact';
    }
    var dirW = dirOf(doorW, rW), dirH = dirOf(doorH, rH);

    /* ---------- comparison cards ---------- */
    var cards = [];
    var mid = W / 2;
    if (ctype === 'fl') {
      cards.push({
        key: 'single', tag: 'Single door', title: 'Frameless full overlay',
        w: W - 2 * reveal, h: H - 2 * reveal,
        f: 'Box − 2 × ' + fmtDecNum(reveal, 4) + '" outer reveal = ' + fmtDecNum(W - 2 * reveal, 4) + '" × ' + fmtDecNum(H - 2 * reveal, 4) + '"',
        active: config === 'single'
      });
      cards.push({
        key: 'pair', tag: 'Pair of doors', title: 'Each door',
        w: (W - 2 * reveal - gap) / 2, h: H - 2 * reveal,
        f: '(Box − 2 × ' + fmtDecNum(reveal, 4) + '" − ' + fmtDecNum(gap, 3) + '" gap) ÷ 2 = ' + fmtDecNum((W - 2 * reveal - gap) / 2, 4) + '" × ' + fmtDecNum(H - 2 * reveal, 4) + '"',
        active: config === 'pair'
      });
      cards.push({
        key: 'drawer', tag: 'Drawer front', title: 'Frameless drawer front',
        w: W - 2 * reveal, h: H - 2 * reveal - meetEdges * gap / 2,
        f: 'Width = box − 2 × reveal' + (meetEdges ? '; height − ' + (meetEdges === 2 ? '2' : '1') + ' × ' + fmtDecNum(gap / 2, 3) + '" shared gap' : '') + '.',
        active: config === 'drawer'
      });
    } else if (ctype === 'in') {
      cards.push({
        key: 'inset-single', tag: 'Inset single', title: 'Door inside the opening',
        w: W - 2 * reveal, h: H - 2 * reveal,
        f: 'Opening − 2 × ' + fmtDecNum(reveal, 4) + '" reveal = ' + fmtDecNum(W - 2 * reveal, 4) + '" × ' + fmtDecNum(H - 2 * reveal, 4) + '"',
        active: config === 'single'
      });
      cards.push({
        key: 'inset-pair', tag: 'Inset pair', title: 'Each inset door',
        w: (W - 2 * reveal - gap) / 2, h: H - 2 * reveal,
        f: '(Opening − 2 × ' + fmtDecNum(reveal, 4) + '" reveal − ' + fmtDecNum(gap, 3) + '" center gap) ÷ 2 = ' + fmtDecNum((W - 2 * reveal - gap) / 2, 4) + '" × ' + fmtDecNum(H - 2 * reveal, 4) + '"',
        active: config === 'pair'
      });
      cards.push({
        key: 'overlay-single', tag: 'Overlay single', title: 'For comparison (same opening)',
        w: W + ol + or, h: H + ot + ob,
        f: 'Opening + ' + fmtDecNum(ol, 3) + '" + ' + fmtDecNum(or, 3) + '" overlay = ' + fmtDecNum(W + ol + or, 4) + '" × ' + fmtDecNum(H + ot + ob, 4) + '"',
        active: false
      });
      cards.push({
        key: 'overlay-pair', tag: 'Overlay pair', title: 'Each overlay door',
        w: (W + ol + or - gap) / 2, h: H + ot + ob,
        f: '(Opening + ' + fmtDecNum(ol, 3) + '" + ' + fmtDecNum(or, 3) + '" − ' + fmtDecNum(gap, 3) + '" gap) ÷ 2 = ' + fmtDecNum((W + ol + or - gap) / 2, 4) + '" × ' + fmtDecNum(H + ot + ob, 4) + '"',
        active: false
      });
    } else {
      cards.push({
        key: 'single', tag: 'Single door', title: 'Opening + overlay',
        w: W + ol + or, h: H + ot + ob,
        f: fmtDecNum(W, 3) + ' + ' + fmtDecNum(ol, 3) + ' + ' + fmtDecNum(or, 3) + ' = ' + fmtDecNum(W + ol + or, 4) + '" × ' + fmtDecNum(H + ot + ob, 4) + '"',
        active: config === 'single'
      });
      cards.push({
        key: 'pair', tag: 'Pair of doors', title: 'Each door (÷ 2 after the center gap)',
        w: (W + ol + or - gap) / 2, h: H + ot + ob,
        f: '(' + fmtDecNum(W, 3) + ' + ' + fmtDecNum(ol, 3) + ' + ' + fmtDecNum(or, 3) + ' − ' + fmtDecNum(gap, 3) + ' gap) ÷ 2 = ' + fmtDecNum((W + ol + or - gap) / 2, 4) + '" × ' + fmtDecNum(H + ot + ob, 4) + '"',
        active: config === 'pair'
      });
      cards.push({
        key: 'inset-single', tag: 'Inset single', title: 'Door inside the opening',
        w: W - 2 * reveal, h: H - 2 * reveal,
        f: 'Opening − 2 × ' + fmtDecNum(reveal, 4) + '" reveal = ' + fmtDecNum(W - 2 * reveal, 4) + '" × ' + fmtDecNum(H - 2 * reveal, 4) + '"',
        active: false
      });
      cards.push({
        key: 'inset-pair', tag: 'Inset pair', title: 'Each inset door',
        w: (W - 2 * reveal - gap) / 2, h: H - 2 * reveal,
        f: '(Opening − 2 × ' + fmtDecNum(reveal, 4) + '" reveal − ' + fmtDecNum(gap, 3) + '" center gap) ÷ 2 = ' + fmtDecNum((W - 2 * reveal - gap) / 2, 4) + '" × ' + fmtDecNum(H - 2 * reveal, 4) + '"',
        active: false
      });
    }
    if (config === 'drawer') {
      cards.unshift({
        key: 'drawer-current', tag: 'Your drawer front', title: CONFIGS.drawer.name + (meetEdges ? ' — ' + (drawerMeets === 'both' ? 'meets a front above and below' : 'meets a front on one edge') : ' — no shared edges'),
        w: doorW, h: doorH,
        f: 'Width ' + trimNum(doorW, 4) + '" · height ' + trimNum(doorH, 4) + '"' + (meetEdges ? ' (' + meetEdges + ' × ' + fmtDecNum(gap / 2, 4) + '" removed)' : ''),
        active: true
      });
    }
    cards.forEach(function (c) { c.wStr = fmtFrac(c.w, denom); c.hStr = fmtFrac(c.h, denom); c.size = c.wStr + ' × ' + c.hStr; });

    /* ---------- hinge match ---------- */
    var hingePills = [];
    if (ctype === 'ff') {
      var matchVal = Math.max(ol, or);
      HINGE_OVERLAYS.forEach(function (h) {
        if (Math.abs(h.value - matchVal) < 1e-9) hingePills.push('Blum ' + (h.value <= 0.75 ? 'COMPACT 38N' : 'COMPACT 39C') + ' — ' + h.text + ' overlay');
      });
      if (!hingePills.length) hingePills.push('Custom overlay — pick the hinge whose listed overlay matches ' + fmtFrac(matchVal, denom));
      if (Math.abs(ol - or) > 1e-9 || Math.abs(ot - ob) > 1e-9 || Math.abs(ol - ot) > 1e-9) {
        hingePills.push('Uneven overlays: the hinge-side overlay (' + fmtFrac(ol, denom) + ') sets the hinge; other sides are cut to match.');
      }
    } else if (ctype === 'fl') {
      hingePills.push('Frameless full-overlay hinge (0 mm crank / full overlay)');
      hingePills.push('Half overlay (two doors on a 3/4" partition) = 5/16" per side');
    } else {
      hingePills.push('Inset hinge (Blum CLIP top inset 71B3651 + 9 mm face-frame plate — 2 mm reveal setup)');
      hingePills.push('Inset doors: confirm the hinge’s stated reveal against the reveal you chose (' + fmtFrac(reveal, denom) + ')');
    }

    /* ---------- notices ---------- */
    var notices = [];
    if (ctype === 'ff') {
      var shared = Math.max(ol, or);
      var covered = 2 * shared;
      var need = 2 * shared + gap;
      var fs = frameStile;
      if (need > fs + 1e-9) {
        notices.push({
          level: 'warn', code: 'stile-collision',
          text: 'Shared-stile check: two doors covering the same ' + fmtFrac(fs, denom) + ' face-frame stile with a ' + fmtFrac(shared, denom) +
            ' overlay each need ' + fmtFrac(need, denom) + ' (2 × ' + fmtFrac(shared, denom) + ' + ' + fmtFrac(gap, denom) + ' gap) — ' +
            fmtFrac(need - fs, denom) + ' more than the frame. They will overlap. Use a smaller overlay on that stile or a wider frame; ' +
            '1-1/4" full-overlay hinges are for the outer edges of a run (or a frame at least ' + fmtFrac(need, denom) + ' wide).'
        });
      } else {
        var exposed = fs - covered;
        notices.push({
          level: 'info', code: 'stile-check',
          text: 'Shared-stile check: on a ' + fmtFrac(fs, denom) + ' stile, 2 × ' + fmtFrac(shared, denom) + ' overlay covers ' + fmtFrac(covered, denom) +
            ' — ' + fmtFrac(exposed, denom) + ' of frame stays visible (a ' + fmtFrac(gap, denom) + ' gap between the two doors sits over it). OK.'
        });
      }
    }
    if (ctype === 'in') {
      if (reveal < 0.09375 - 1e-9) {
        notices.push({ level: 'warn', code: 'reveal-tight', text: 'A ' + fmtFrac(reveal, denom) + ' (≈' + fmtDecNum(reveal * MM_PER_IN, 2) + ' mm) inset reveal is extremely tight — paint build and seasonal wood movement can make the door bind. 3/32"–1/8" is the usual range.' });
      } else if (reveal < 0.125 - 1e-9) {
        notices.push({ level: 'info', code: 'reveal-premium', text: 'A 3/32" (≈2.4 mm) reveal is the tight, high-end look. It leaves little room for paint build or humidity — check the door has room to swell, and remember the hinge’s own minimum reveal.' });
      } else if (reveal > 0.125 + 1e-9) {
        notices.push({ level: 'info', code: 'reveal-wide', text: 'A reveal wider than 1/8" is forgiving for DIY installs but shows a wider line around the door. 3/32"–1/8" is the usual range.' });
      } else {
        notices.push({ level: 'ok', code: 'reveal-standard', text: '1/8" (3.2 mm) per side is the standard inset reveal and the safer choice for DIY painting and humidity swings. For a seamless look, the center gap should match it.' });
      }
      if (config === 'pair' && Math.abs(gap - reveal) > 1e-9) {
        notices.push({ level: 'info', code: 'gap-vs-reveal', text: 'Inset pair: the center gap (' + fmtFrac(gap, denom) + ') differs from the perimeter reveal (' + fmtFrac(reveal, denom) + '). Matching them usually looks evenest.' });
      }
    }
    if (ctype === 'fl') {
      notices.push({
        level: 'info', code: 'fl-reveal',
        text: 'Frameless full overlay: the door covers the box edge, so the door is the box size minus the outer reveal (' + fmtFrac(reveal, denom) + ' per side here). 1/16" per side (1/8" total) gives the modern 3 mm gap; 1/8" per side matches the Hampton Bay / Home Depot measuring guide.'
      });
    }
    if (config === 'drawer') {
      var boxW = ctype === 'ff' ? W - 1 : W - 1; /* side-mount slides: about 1/2" per side */
      notices.push({
        level: 'info', code: 'drawer-box',
        text: 'This result is the drawer FRONT. The drawer BOX is a different size: side-mount ball-bearing slides need about 1" total clearance from the opening (1/2" per side), so the box is roughly ' +
          fmtFrac(Math.max(0, boxW), denom) + ' wide' + (ctype === 'ff' ? ' for a ' + fmtFrac(W, denom) + ' face-frame opening' : ' for a ' + fmtFrac(W, denom) + ' box') +
          '. Undermount slides (Blum Tandem, etc.) use the slide maker’s own width formula — check the manual.'
      });
      if (meetEdges) {
        notices.push({
          level: 'info', code: 'drawer-meets',
          text: 'Drawer fronts meeting another front share a ' + fmtFrac(gap, denom) + ' gap evenly: ' + fmtFrac(gap / 2, denom) + ' is removed from each meeting edge (' + meetEdges + ' edge' + (meetEdges > 1 ? 's' : '') + ' here).'
        });
      }
    }
    if (config === 'single' && doorW > 24 - 1e-9) {
      notices.push({ level: 'info', code: 'wide-single', text: 'A single door ' + fmtFrac(doorW, denom) + ' wide is heavy and more likely to sag — Rockler recommends two split doors for openings wider than 22". Try Pair of doors.' });
    }
    if (config === 'pair' && doorW < 6) {
      notices.push({ level: 'warn', code: 'narrow-pair', text: 'Each door would be only ' + fmtFrac(doorW, denom) + ' wide — check that the opening really is one pair of doors, or use a single door.' });
    }
    /* rounding notice */
    if (dirW !== 'exact' || dirH !== 'exact') {
      var exactStr = trimNum(doorW, 4) + '" × ' + trimNum(doorH, 4) + '"';
      var roundStr = fmtFrac(doorW, denom) + ' × ' + fmtFrac(doorH, denom);
      var roundUp = dirW === 'up' || dirH === 'up';
      var lvl = (roundUp && (ctype === 'in' || ctype === 'fl' || config === 'pair' || config === 'drawer')) ? 'warn' : 'info';
      notices.push({
        level: lvl, code: 'rounded',
        text: 'Rounded to the nearest 1/' + denom + '": exact ' + exactStr + ' → ' + roundStr + '.' + (roundUp
          ? ' Rounding up makes the door slightly larger, so the reveal/gap shrinks by up to 1/' + denom + '. Round down to the nearest 1/' + denom + ' if the door must never be tight.'
          : '')
      });
    }

    /* ---------- cut list ---------- */
    var cut = null;
    if (cutOn) {
      var stileW = Number(input.stileW), railW = Number(input.railW);
      var tenon = Number(input.tenon), groove = Number(input.groove);
      if (!isNum(stileW) || stileW <= 0 || stileW > 8 || !isNum(railW) || railW <= 0 || railW > 8 ||
        !isNum(tenon) || tenon < 0 || tenon > 2 || !isNum(groove) || groove < 0 || groove > 2) {
        notices.push({ level: 'warn', code: 'cut-invalid', text: 'Cut-list widths are out of range — stiles and rails must be wider than 0, tenon 0–2", groove 0–2".' });
      } else {
        cut = cutList(rW, rH, { stileW: stileW, railW: railW, tenon: tenon, groove: groove });
        if (!cut) {
          notices.push({ level: 'warn', code: 'cut-narrow', text: 'The stile/rail width leaves no room for a panel in a ' + fmtFrac(rW, denom) + ' × ' + fmtFrac(rH, denom) + ' door — reduce the stile or rail width.' });
        }
      }
    }

    var r = {
      widthIn: W, heightIn: H, widthMm: W * MM_PER_IN, heightMm: H * MM_PER_IN,
      ctype: ctype, ctypeName: TYPES[ctype].name, config: config, configName: CONFIGS[config].name,
      ol: ol, or: or, ot: ot, ob: ob, reveal: reveal, gap: gap, prec: prec, denom: denom,
      drawerMeets: drawerMeets, meetEdges: meetEdges, frameStile: frameStile,
      baseW: baseW, baseH: baseH, doorW: doorW, doorH: doorH, qty: qty,
      roundedW: rW, roundedH: rH, dirW: dirW, dirH: dirH,
      wStr: fmtFrac(rW, denom), hStr: fmtFrac(rH, denom),
      sizeStr: fmtFrac(rW, denom) + ' × ' + fmtFrac(rH, denom),
      formulaW: formulaW, formulaH: formulaH,
      cards: cards, hingePills: hingePills, notices: notices, cut: cut, cutOn: cutOn,
      boxW: W - 1,
      title: TYPES[ctype].name + ' · ' + CONFIGS[config].name
    };
    return r;
  }

  /* ---------- copy summary ---------- */
  function summaryText(r) {
    var d = r.denom;
    var lines = [];
    lines.push('CABINET DOOR CUT SHEET — ' + r.ctypeName + ' · ' + r.configName + ' — ToolShelf');
    lines.push('Opening: ' + fmtFrac(r.widthIn, d) + ' W × ' + fmtFrac(r.heightIn, d) + ' H  (' + trimNum(r.widthIn, 4) + ' × ' + trimNum(r.heightIn, 4) + ' in · ' + fmtMm(r.widthIn) + ' × ' + fmtMm(r.heightIn) + ')');
    if (r.ctype === 'ff') {
      lines.push('Overlay: L ' + fmtFrac(r.ol, d) + ' · R ' + fmtFrac(r.or, d) + ' · Top ' + fmtFrac(r.ot, d) + ' · Bottom ' + fmtFrac(r.ob, d));
    } else {
      lines.push('Reveal: ' + fmtFrac(r.reveal, d) + ' per side' + (r.ctype === 'fl' ? ' (frameless outer reveal)' : ' (inset reveal)'));
    }
    if (r.config === 'pair') lines.push('Center gap: ' + fmtFrac(r.gap, d));
    if (r.config === 'drawer' && r.meetEdges) lines.push('Shared gap: ' + fmtFrac(r.gap, d) + ' (' + fmtFrac(r.gap / 2, d) + ' removed from ' + r.meetEdges + ' meeting edge' + (r.meetEdges > 1 ? 's' : '') + ')');
    var qtyTxt = r.qty === 2 ? 'EACH DOOR (×2): ' : (r.config === 'drawer' ? 'DRAWER FRONT: ' : 'DOOR: ');
    lines.push(qtyTxt + r.wStr + ' W × ' + r.hStr + ' H  (' + trimNum(r.roundedW, 4) + ' × ' + trimNum(r.roundedH, 4) + ' in · ' + fmtMm(r.roundedW) + ' × ' + fmtMm(r.roundedH) + ')');
    lines.push('Formula (width): ' + r.formulaW + '  |  (height): ' + r.formulaH);
    lines.push('Fraction precision: nearest 1/' + d + '" ("' + r.wStr + '" × "' + r.hStr + '")');
    if (r.cut) {
      lines.push('FRAME-AND-PANEL CUT LIST (door ' + r.wStr + ' × ' + r.hStr + '):');
      lines.push('  Stiles (2): ' + fmtFrac(r.cut.stiles.len, d) + ' × ' + fmtFrac(r.cut.stiles.wid, d));
      lines.push('  Rails  (2): ' + fmtFrac(r.cut.rails.len, d) + ' × ' + fmtFrac(r.cut.rails.wid, d) + '  (door width − 2 × stile + 2 × ' + fmtFrac(r.cut.tenon, d) + ' tenon)');
      lines.push('  Panel  (1): ' + fmtFrac(r.cut.panel.wid, d) + ' × ' + fmtFrac(r.cut.panel.len, d) + '  (groove ' + fmtFrac(r.cut.groove, d) + ' deep; 1/8" width and 1/16" length expansion clearance)');
    }
    if (r.config === 'drawer') {
      lines.push('Drawer box (side-mount slides, ≈1" total clearance): about ' + fmtFrac(Math.max(0, r.boxW), d) + ' wide — NOT the front size above.');
    }
    lines.push('Source: 100412.github.io/cabinet-door-calculator/ (sources verified 2026-12-19)');
    return lines.join('\n');
  }

  /* ---------- inline SVG diagram ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }

  function svgDiagram(r) {
    var VW = 1000, VH = 520;
    var out = [];
    var d = r.denom;
    var W = r.widthIn, H = r.heightIn;
    var frame = r.ctype === 'fl' ? 0 : (r.frameStile > 0 ? r.frameStile : 1.5);

    /* bounds in inches */
    var minX, minY, maxX, maxY;
    if (r.ctype === 'ff') {
      minX = Math.min(-frame, -r.ol); maxX = Math.max(W + frame, W + r.or);
      minY = Math.min(-frame, -r.ot); maxY = Math.max(H + frame, H + r.ob);
    } else if (r.ctype === 'fl') {
      minX = 0; minY = 0; maxX = W; maxY = H;
    } else {
      minX = -frame; minY = -frame; maxX = W + frame; maxY = H + frame;
    }
    var spanW = maxX - minX, spanH = maxY - minY;
    var mL = 92, mR = 92, mT = 92, mB = 112;
    var availW = VW - mL - mR, availH = VH - mT - mB;
    var scale = Math.min(availW / spanW, availH / spanH);
    var drawW = spanW * scale, drawH = spanH * scale;
    var ox = mL + (availW - drawW) / 2 - minX * scale;
    var oy = mT + (availH - drawH) / 2 - minY * scale;
    function X(v) { return ox + v * scale; }
    function Y(v) { return oy + v * scale; }

    var title = r.ctypeName.toUpperCase() + ' — ' + r.configName.toUpperCase();
    var aria = 'Cabinet door diagram: ' + r.ctypeName + ', ' + r.configName + ', opening ' + fmtFrac(W, d) + ' wide by ' + fmtFrac(H, d) + ' high; ' +
      (r.qty === 2 ? 'two doors, each ' : 'door ') + r.wStr + ' wide by ' + r.hStr + ' high.' +
      (r.ctype === 'ff' ? ' Overlay left ' + fmtFrac(r.ol, d) + ', right ' + fmtFrac(r.or, d) + ', top ' + fmtFrac(r.ot, d) + ', bottom ' + fmtFrac(r.ob, d) + '.' : ' Reveal ' + fmtFrac(r.reveal, d) + ' per side.') +
      (r.config === 'pair' ? ' Center gap ' + fmtFrac(r.gap, d) + '.' : '');

    out.push('<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="' + esc(aria) + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">');
    out.push('<defs>');
    out.push('<pattern id="cdHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#eef1ff"/><line x1="0" y1="0" x2="0" y2="8" stroke="#2f4bd8" stroke-width="2" opacity="0.45"/></pattern>');
    out.push('<marker id="cdArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#475467"/></marker>');
    out.push('</defs>');
    out.push('<rect x="0" y="0" width="' + VW + '" height="' + VH + '" fill="#ffffff"/>');

    /* title */
    out.push('<text x="24" y="30" font-size="18" font-weight="700" fill="#1e293b">' + esc(title) + '</text>');
    out.push('<text x="976" y="30" text-anchor="end" font-size="14.5" fill="#475467">' + esc(r.config === 'pair' ? '2 doors · each ' : '') + esc(r.wStr + ' × ' + r.hStr) + '</text>');

    /* frame / box */
    if (r.ctype === 'ff') {
      out.push('<rect x="' + X(-frame).toFixed(1) + '" y="' + Y(-frame).toFixed(1) + '" width="' + ((W + 2 * frame) * scale).toFixed(1) + '" height="' + ((H + 2 * frame) * scale).toFixed(1) + '" rx="2" fill="#e6e9f0" stroke="#98a2b3" stroke-width="1.6"/>');
      out.push('<rect x="' + X(0).toFixed(1) + '" y="' + Y(0).toFixed(1) + '" width="' + (W * scale).toFixed(1) + '" height="' + (H * scale).toFixed(1) + '" fill="#ffffff" stroke="#98a2b3" stroke-width="1.2" stroke-dasharray="5 4"/>');
    } else if (r.ctype === 'fl') {
      out.push('<rect x="' + X(0).toFixed(1) + '" y="' + Y(0).toFixed(1) + '" width="' + (W * scale).toFixed(1) + '" height="' + (H * scale).toFixed(1) + '" rx="2" fill="#e6e9f0" stroke="#98a2b3" stroke-width="1.6"/>');
    } else {
      out.push('<rect x="' + X(-frame).toFixed(1) + '" y="' + Y(-frame).toFixed(1) + '" width="' + ((W + 2 * frame) * scale).toFixed(1) + '" height="' + ((H + 2 * frame) * scale).toFixed(1) + '" rx="2" fill="#e6e9f0" stroke="#98a2b3" stroke-width="1.6"/>');
      out.push('<rect x="' + X(0).toFixed(1) + '" y="' + Y(0).toFixed(1) + '" width="' + (W * scale).toFixed(1) + '" height="' + (H * scale).toFixed(1) + '" fill="#ffffff" stroke="#98a2b3" stroke-width="1.2"/>');
    }

    /* doors */
    function doorRect(x1, y1, x2, y2, label, sub) {
      var w = (x2 - x1) * scale, h = (y2 - y1) * scale;
      out.push('<rect x="' + X(x1).toFixed(1) + '" y="' + Y(y1).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="url(#cdHatch)" stroke="#2f4bd8" stroke-width="2.2"/>');
      var cx = X((x1 + x2) / 2), cy = Y((y1 + y2) / 2);
      out.push('<text x="' + cx.toFixed(1) + '" y="' + (cy - 4).toFixed(1) + '" text-anchor="middle" font-size="16" font-weight="700" fill="#1e35a8" style="paint-order:stroke;stroke:#fff;stroke-width:4px">' + esc(label) + '</text>');
      if (sub) out.push('<text x="' + cx.toFixed(1) + '" y="' + (cy + 16).toFixed(1) + '" text-anchor="middle" font-size="13.5" fill="#344054" style="paint-order:stroke;stroke:#fff;stroke-width:4px">' + esc(sub) + '</text>');
    }

    var dx1, dx2, dy1, dy2;
    if (r.ctype === 'ff') { dx1 = -r.ol; dx2 = W + r.or; dy1 = -r.ot; dy2 = H + r.ob; }
    else { dx1 = r.reveal; dx2 = W - r.reveal; dy1 = r.reveal; dy2 = H - r.reveal; }

    if (r.config === 'pair') {
      var mid = W / 2;
      var lx1 = r.ctype === 'ff' ? -r.ol : r.reveal;
      var rx2 = r.ctype === 'ff' ? W + r.or : W - r.reveal;
      var gapHalf = r.ctype === 'ff' ? r.gap / 2 : r.gap / 2;
      doorRect(lx1, dy1, mid - gapHalf, dy2, '', '');
      doorRect(mid + gapHalf, dy1, rx2, dy2, '', '');
      /* labels inside each leaf (two short lines) */
      var lcx = X((lx1 + mid - gapHalf) / 2), rcx = X((mid + gapHalf + rx2) / 2), cy = Y((dy1 + dy2) / 2);
      [lcx, rcx].forEach(function (cx) {
        out.push('<text x="' + cx.toFixed(1) + '" y="' + (cy - 4).toFixed(1) + '" text-anchor="middle" font-size="15.5" font-weight="700" fill="#1e35a8" style="paint-order:stroke;stroke:#fff;stroke-width:4px">' + esc(r.wStr) + '</text>');
        out.push('<text x="' + cx.toFixed(1) + '" y="' + (cy + 15).toFixed(1) + '" text-anchor="middle" font-size="13" fill="#344054" style="paint-order:stroke;stroke:#fff;stroke-width:4px">× ' + esc(r.hStr) + '</text>');
      });
      /* center gap callout, drawn inside the top of the gap so it never clashes with the opening dimension */
      var gx = X(mid);
      out.push('<line x1="' + gx.toFixed(1) + '" y1="' + (Y(dy1) + 2).toFixed(1) + '" x2="' + gx.toFixed(1) + '" y2="' + (Y(dy1) + 24).toFixed(1) + '" stroke="#b45309" stroke-width="1.8"/>');
      out.push('<text x="' + (gx + 7).toFixed(1) + '" y="' + (Y(dy1) + 20).toFixed(1) + '" text-anchor="start" font-size="13" font-weight="700" fill="#b45309" style="paint-order:stroke;stroke:#fff;stroke-width:4px">center gap ' + esc(fmtFrac(r.gap, d)) + '</text>');
    } else if (r.config === 'drawer') {
      doorRect(dx1, dy1, dx2, dy2, 'Drawer front', r.wStr + ' × ' + r.hStr);
      /* dashed drawer-box hint behind the front */
      var inset = Math.min(1.25, W * 0.14);
      if (r.ctype === 'ff') {
        out.push('<rect x="' + X(inset).toFixed(1) + '" y="' + Y(inset).toFixed(1) + '" width="' + Math.max(0, (W - 2 * inset) * scale).toFixed(1) + '" height="' + Math.max(0, (H - 2 * inset) * scale).toFixed(1) + '" fill="none" stroke="#0b7a55" stroke-width="1.4" stroke-dasharray="6 4"/>');
        out.push('<text x="' + X(W / 2).toFixed(1) + '" y="' + (Y(dy2) - 10).toFixed(1) + '" text-anchor="middle" font-size="12.5" font-weight="700" fill="#0b7a55" style="paint-order:stroke;stroke:#fff;stroke-width:3px">drawer box (dashed)</text>');
      }
    } else {
      doorRect(dx1, dy1, dx2, dy2, 'Door', r.wStr + ' × ' + r.hStr);
    }

    /* dimensions: opening width (top) */
    var topY = Y(minY) - 22;
    out.push('<line x1="' + X(0).toFixed(1) + '" y1="' + topY.toFixed(1) + '" x2="' + X(W).toFixed(1) + '" y2="' + topY.toFixed(1) + '" stroke="#475467" stroke-width="1.3" marker-start="url(#cdArr)" marker-end="url(#cdArr)"/>');
    out.push('<line x1="' + X(0).toFixed(1) + '" y1="' + (topY - 6).toFixed(1) + '" x2="' + X(0).toFixed(1) + '" y2="' + (Y(0) - 2).toFixed(1) + '" stroke="#98a2b3" stroke-width="1"/>');
    out.push('<line x1="' + X(W).toFixed(1) + '" y1="' + (topY - 6).toFixed(1) + '" x2="' + X(W).toFixed(1) + '" y2="' + (Y(0) - 2).toFixed(1) + '" stroke="#98a2b3" stroke-width="1"/>');
    out.push('<text x="' + X(W / 2).toFixed(1) + '" y="' + (topY - 9).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#344054">opening ' + esc(fmtFrac(W, d)) + '</text>');

    /* door width (bottom) */
    var botY = Y(maxY) + 26;
    out.push('<line x1="' + X(dx1).toFixed(1) + '" y1="' + botY.toFixed(1) + '" x2="' + X(dx2).toFixed(1) + '" y2="' + botY.toFixed(1) + '" stroke="#2f4bd8" stroke-width="1.3" marker-start="url(#cdArr)" marker-end="url(#cdArr)"/>');
    out.push('<text x="' + X((dx1 + dx2) / 2).toFixed(1) + '" y="' + (botY + 18).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#1e35a8">' + esc(r.config === 'pair' ? 'each door ' : (r.config === 'drawer' ? 'drawer front ' : 'door ')) + esc(r.wStr) + (r.ctype === 'ff' ? '  (opening + ' + esc(fmtFrac(r.ol, d)) + ' + ' + esc(fmtFrac(r.or, d)) + ')' : '  (opening − 2 × ' + esc(fmtFrac(r.reveal, d)) + ' reveal)') + '</text>');

    /* height dimension (left) */
    var leftX = X(minX) - 26;
    out.push('<line x1="' + leftX.toFixed(1) + '" y1="' + Y(dy1).toFixed(1) + '" x2="' + leftX.toFixed(1) + '" y2="' + Y(dy2).toFixed(1) + '" stroke="#2f4bd8" stroke-width="1.3" marker-start="url(#cdArr)" marker-end="url(#cdArr)"/>');
    out.push('<text transform="translate(' + (leftX - 10).toFixed(1) + ' ' + Y((dy1 + dy2) / 2).toFixed(1) + ') rotate(-90)" text-anchor="middle" font-size="14" font-weight="700" fill="#1e35a8">' + esc(r.hStr) + '</text>');

    /* opening height (right) */
    var rightX = X(maxX) + 24;
    out.push('<line x1="' + rightX.toFixed(1) + '" y1="' + Y(0).toFixed(1) + '" x2="' + rightX.toFixed(1) + '" y2="' + Y(H).toFixed(1) + '" stroke="#475467" stroke-width="1.3" marker-start="url(#cdArr)" marker-end="url(#cdArr)"/>');
    out.push('<text transform="translate(' + (rightX + 16).toFixed(1) + ' ' + Y(H / 2).toFixed(1) + ') rotate(90)" text-anchor="middle" font-size="14" fill="#344054">opening ' + esc(fmtFrac(H, d)) + '</text>');

    /* overlay / reveal callouts */
    if (r.ctype === 'ff') {
      /* overlay band markers at top edge: from opening edge 0 out to -ol and from W out to W+or */
      var ovY = Y(-r.ot) - 6;
      out.push('<line x1="' + X(0).toFixed(1) + '" y1="' + ovY.toFixed(1) + '" x2="' + X(-r.ol).toFixed(1) + '" y2="' + ovY.toFixed(1) + '" stroke="#b45309" stroke-width="3"/>');
      out.push('<line x1="' + X(W).toFixed(1) + '" y1="' + ovY.toFixed(1) + '" x2="' + X(W + r.or).toFixed(1) + '" y2="' + ovY.toFixed(1) + '" stroke="#b45309" stroke-width="3"/>');
      var lab = 'overlay L ' + fmtFrac(r.ol, d) + ' · R ' + fmtFrac(r.or, d) + ' · T ' + fmtFrac(r.ot, d) + ' · B ' + fmtFrac(r.ob, d);
      out.push('<text x="24" y="' + (VH - 44) + '" font-size="13.5" fill="#b45309">' + esc(lab) + '  — hatched area is the door overlapping the face frame (' + esc(fmtFrac(frame, d)) + ' stile)</text>');
      if (r.config === 'drawer') out.push('<text x="976" y="' + (VH - 44) + '" text-anchor="end" font-size="13" fill="#0b7a55">dashed = drawer box ≈ opening − 1" (side-mount slides)</text>');
    } else if (r.ctype === 'in') {
      /* reveal arrows at top-left corner */
      out.push('<line x1="' + X(0).toFixed(1) + '" y1="' + (Y(0) + 2).toFixed(1) + '" x2="' + X(r.reveal).toFixed(1) + '" y2="' + (Y(0) + 2).toFixed(1) + '" stroke="#b45309" stroke-width="3"/>');
      out.push('<text x="24" y="' + (VH - 44) + '" font-size="13.5" fill="#b45309">inset reveal ' + esc(fmtFrac(r.reveal, d)) + ' all around (door sits inside the opening; frame ' + esc(fmtFrac(frame, d)) + ' shown)</text>');
      /* gap zoom text at top-right */
      out.push('<text x="976" y="' + (VH - 44) + '" text-anchor="end" font-size="13.5" fill="#667085">' + (r.config === 'pair' ? 'center gap ' + esc(fmtFrac(r.gap, d)) : 'single inset door') + '</text>');
    } else {
      out.push('<text x="24" y="' + (VH - 44) + '" font-size="13.5" fill="#b45309">frameless: cabinet box ' + esc(fmtFrac(W, d)) + ' × ' + esc(fmtFrac(H, d)) + ' (outside) · outer reveal ' + esc(fmtFrac(r.reveal, d)) + ' per side — the door covers the box edge</text>');
      out.push('<text x="976" y="' + (VH - 44) + '" text-anchor="end" font-size="13.5" fill="#667085">' + (r.config === 'pair' ? 'center gap ' + esc(fmtFrac(r.gap, d)) : '') + '</text>');
    }

    /* formula footer */
    out.push('<text x="24" y="' + (VH - 16) + '" font-size="13" fill="#475467">W: ' + esc(r.formulaW) + '  ·  H: ' + esc(r.formulaH) + '  →  ' + esc(r.wStr + ' × ' + r.hStr) + '</text>');

    out.push('</svg>');
    return out.join('');
  }

  window.CabinetDoor = {
    MM_PER_IN: MM_PER_IN, TYPES: TYPES, CONFIGS: CONFIGS,
    HINGE_OVERLAYS: HINGE_OVERLAYS, REVEAL_INSET: REVEAL_INSET, REVEAL_FRAMELESS: REVEAL_FRAMELESS,
    PRECISION: PREGISION, DEFAULTS: DEFAULTS,
    calculate: calculate, summaryText: summaryText, svgDiagram: svgDiagram, cutList: cutList,
    parseInches: parseInches, parseLength: parseLength,
    fmt: {
      trimNum: trimNum, fmtFrac: fmtFrac, fmtDecNum: fmtDecNum, fmtMm: fmtMm,
      roundTo: roundTo, gcd: gcd, clamp: clamp, isNum: isNum
    }
  };
})();
