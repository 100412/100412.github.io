/* Hockey Stick Flex Calculator — data & engine (ToolShelf tool #3)
   Sources verified 2026-12-19 against manufacturer & major-retailer guides:
   - Pure Hockey — Hockey Stick Flex Guide (purehockey.com/c/pure-hockey-stick-flex-guide):
     flex = pounds of force to bend the stick one inch; retail range ~30-110; starting rule weight (lb) ÷ 2;
     adjust for height/strength; if cutting more than 3 in, go down in flex (buy softer); flex chart by level.
   - Pure Hockey — How to Size a Hockey Stick (purehockey.com/c/how-to-fit-a-hockey-stick):
     standard stick lengths Youth 38-44, Junior 46-53, Intermediate 54-55, Senior 56-63 in;
     top at nose without skates or chin with skates; lower flex for forwards, stiffer for defenders.
   - Pure Hockey — How to Buy a Hockey Stick (purehockey.com/c/how-to-buy-a-hockey-stick):
     alternate length ranges, "60 lb player starts around 30 flex".
   - Bauer — The Ultimate Hockey Stick Buying Guide (bauer.com/blogs/learn/the-ultimate-hockey-stick-buying-guide, 2024-10-11):
     start with "a little less than half of your weight"; cutting increases the flex number, extensions lower it;
     the change is indicated on the shaft of most Bauer sticks; nose in shoes / between chin and bottom lip in skates.
   - Bauer — Flex Guide Stick (bauer.com/pages/flex-guide-stick): stick length is tied to flex (Flex 30 -> 50 in, Flex 87 -> 62 in).
   - CCM Hockey "Flex on Hockeystick" (ccmhockey.com/en-at/Hockeystick-Flex.html):
     cutting stiffens the stick by about 5 flex units per 5 cm (about 2.5 per inch); youth/junior 30-55;
     defensemen often 90-110, forwards 70-85.
   - Ice Warehouse CCM sizing chart (icewarehouse.com/CCM_Jetspeed_FT8_Pro/descpage-JFT8P.html):
     CCM flex/length pairs JR 40->51 in, 50->54 in; INT 55->55 in, 65->57 in; SR 70-85->60 in, 95->62 in.
*/
(function () {
  'use strict';

  var LB_PER_KG = 2.2046226218;
  var CM_PER_IN = 2.54;

  /* Retail flex numbers (the steps shops actually stock, 30-110) */
  var RETAIL = [30, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110];

  /* Category data — heights in inches, weights in lb, lengths in inches.
     Height/weight/flex bands follow Pure Hockey's stick flex chart; length ranges combine Pure Hockey's
     two sizing tables and CCM's flex-to-length pairs. */
  var CATS = {
    youth: {
      id: 'youth', name: 'Youth', age: '4-8', hMin: 42, hMax: 56, wMin: 40, wMax: 80,
      lenMin: 38, lenMax: 44, stock: 42, fMin: 20, fMax: 40, flexCommon: '20, 30, 40'
    },
    junior: {
      id: 'junior', name: 'Junior', age: '7-12', hMin: 46, hMax: 62, wMin: 50, wMax: 120,
      lenMin: 46, lenMax: 53, stock: 52, fMin: 40, fMax: 55, flexCommon: '40, 45, 50'
    },
    intermediate: {
      id: 'intermediate', name: 'Intermediate', age: '10-15', hMin: 58, hMax: 67, wMin: 80, wMax: 160,
      lenMin: 54, lenMax: 58, stock: 57, fMin: 55, fMax: 70, flexCommon: '55, 60, 65'
    },
    senior: {
      id: 'senior', name: 'Senior', age: '14+', hMin: 63, hMax: 78, wMin: 130, wMax: 260,
      lenMin: 56, lenMax: 63, stock: 60, fMin: 65, fMax: 110, flexCommon: '65, 70, 75, 80, 85, 90, 95, 100, 105, 110'
    }
  };
  var CAT_ORDER = ['youth', 'junior', 'intermediate', 'senior'];

  var REFS = {
    skates: { id: 'skates', name: 'In skates — top at chin', short: 'chin in skates', factor: 0.87, add: 1.5 },
    shoes: { id: 'shoes', name: 'In shoes — top at nose', short: 'nose in shoes', factor: 0.93, add: 0 }
  };

  /* Preference adjustments applied to the weight ÷ 2 baseline (capped at ±10 total).
     Direction follows Pure Hockey / CCM: forwards and quick-release shooters lean softer,
     defensemen and slap-shot shooters lean stiffer. They are preferences, not rules. */
  var POS_ADJ = { forward: -3, defense: 5 };
  var SHOT_ADJ = { wrist: -3, slap: 5 };
  var ADJ_CAP = 10;

  /* Flex points added per inch cut (negative for an extension) */
  var RATES = [
    { value: 2.5, name: '2.5 per inch — CCM guide (about 5 flex per 5 cm)' },
    { value: 3, name: '3 per inch — common rule of thumb' },
    { value: 3.5, name: '3.5 per inch — midpoint of the 3-4 rule (default)' },
    { value: 4, name: '4 per inch — aggressive rule used by some fitters' }
  ];

  var DEFAULTS = {
    weightLb: 160, heightIn: 66, ref: 'skates', category: 'auto',
    stockLen: 60, desiredLen: 59, cutIn: 1,
    position: 'forward', shot: 'wrist', rate: 3.5
  };

  /* ---------- number helpers ---------- */
  function round(v, d) { var m = Math.pow(10, d === undefined ? 1 : d); return Math.round(v * m) / m; }
  function roundHalf(v) { return Math.round(v * 2) / 2; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function trimNum(v, d) {
    var m = Math.pow(10, d === undefined ? 2 : d);
    return String(Math.round(v * m) / m);
  }
  function fmtFlex(v) {
    if (!isNum(v)) return '—';
    var r = roundHalf(v);
    return (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1);
  }
  function fmtIn(v) {
    if (!isNum(v)) return '—';
    var r = round(v, 2);
    return (Math.abs(r - Math.round(r)) < 1e-9 ? String(Math.round(r)) : trimNum(r, 2)) + ' in';
  }
  function fmtLb(v) { return Math.round(v).toLocaleString('en-US') + ' lb'; }
  function fmtKg(v) { return (Math.round(v * 10) / 10).toFixed(1) + ' kg'; }
  function feetIn(inches) {
    var total = Math.round(inches * 2) / 2;
    var ft = Math.floor(total / 12);
    var inch = total - ft * 12;
    return ft + "'" + (Math.abs(inch - Math.round(inch)) < 1e-9 ? String(Math.round(inch)) : inch.toFixed(1)) + '"';
  }
  function fmtHeight(inches) {
    return feetIn(inches) + ' (' + Math.round(inches * 2.54) + ' cm)';
  }
  function kgToLb(kg) { return kg * LB_PER_KG; }
  function lbToKg(lb) { return lb / LB_PER_KG; }

  /* ---------- category ---------- */
  function autoCategory(heightIn, weightLb) {
    var best = CAT_ORDER[0], bestD = Infinity;
    for (var i = 0; i < CAT_ORDER.length; i++) {
      var k = CATS[CAT_ORDER[i]];
      var hc = (k.hMin + k.hMax) / 2, wc = (k.wMin + k.wMax) / 2;
      var d = Math.abs(heightIn - hc) / (k.hMax - k.hMin) + Math.abs(weightLb - wc) / (k.wMax - k.wMin);
      if (d < bestD - 1e-12) { bestD = d; best = k.id; }
    }
    return best;
  }

  /* ---------- guideline length from height + reference ---------- */
  function guidelineFor(heightIn, ref, cat) {
    var r = REFS[ref] || REFS.skates;
    var raw = r.factor * heightIn + r.add;
    var k = CATS[cat];
    var clamped = clamp(roundHalf(raw), k.lenMin, k.lenMax);
    return { raw: raw, value: clamped, clampedByRange: clamped !== roundHalf(raw) };
  }

  /* ---------- retail flex snap (30-110) ---------- */
  function snapFlex(target) {
    var t = clamp(target, RETAIL[0], RETAIL[RETAIL.length - 1]);
    var best = RETAIL[0], bestD = Infinity;
    for (var i = 0; i < RETAIL.length; i++) {
      var d = Math.abs(RETAIL[i] - t);
      if (d < bestD - 1e-12) { bestD = d; best = RETAIL[i]; }
    }
    return { flex: best, clamped: target < RETAIL[0] || target > RETAIL[RETAIL.length - 1], snappedBy: best - target };
  }
  function neighborFlexes(flex) {
    var idx = RETAIL.indexOf(flex);
    var out = [];
    if (idx > 0) out.push(RETAIL[idx - 1]);
    if (idx < RETAIL.length - 1) out.push(RETAIL[idx + 1]);
    return out;
  }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    input = input || {};
    var weightLb = Number(input.weightLb);
    var heightIn = Number(input.heightIn);
    var ref = input.ref || DEFAULTS.ref;
    var catId = input.category || 'auto';
    var position = input.position || DEFAULTS.position;
    var shot = input.shot || DEFAULTS.shot;
    var rate = Number(input.rate);

    if (!isNum(weightLb) || weightLb <= 0) return { error: 'Enter a body weight greater than 0.' };
    if (weightLb > 500) return { error: 'Body weight over 500 lb (227 kg) is outside this calculator’s range.' };
    if (!isNum(heightIn) || heightIn <= 0) return { error: 'Enter a height greater than 0.' };
    if (heightIn < 30 || heightIn > 96) return { error: 'Enter a height between 2\'6" and 8\'0" (76-244 cm).' };
    if (!REFS[ref]) return { error: 'Choose how you measure your stick (in skates or in shoes).' };
    if (catId !== 'auto' && !CATS[catId]) return { error: 'Choose a stick category.' };
    if (!POS_ADJ.hasOwnProperty(position)) return { error: 'Choose a position.' };
    if (!SHOT_ADJ.hasOwnProperty(shot)) return { error: 'Choose your main shot type.' };
    if (!isNum(rate) || rate < 0 || rate > 8) return { error: 'Cut rate must be between 0 and 8 flex per inch.' };

    var categoryAuto = catId === 'auto';
    var resolvedId = categoryAuto ? autoCategory(heightIn, weightLb) : catId;
    var cat = CATS[resolvedId];
    var guide = guidelineFor(heightIn, ref, resolvedId);

    var stockLen = Number(input.stockLen);
    var desiredLen = Number(input.desiredLen);
    var cutIn = Number(input.cutIn);
    if (!isNum(stockLen) || stockLen <= 0) return { error: 'Enter a stock stick length greater than 0 in.' };
    if (stockLen < 24 || stockLen > 72) return { error: 'Stock stick length should be between 24 and 72 in.' };
    if (!isNum(desiredLen) || desiredLen <= 0) return { error: 'Enter a desired stick length greater than 0 in.' };
    if (desiredLen < 20) return { error: 'Desired stick length must be at least 20 in.' };
    if (!isNum(cutIn)) return { error: 'Enter a cut (positive) or extension (negative) length in inches.' };
    if (Math.abs(cutIn) > 20) return { error: 'Cut or extension is limited to 20 in.' };
    /* keep the three length fields consistent when only two were supplied */
    if (input.cutIn === undefined || input.cutIn === null) cutIn = roundHalf(stockLen - desiredLen);
    if (input.desiredLen === undefined || input.desiredLen === null) desiredLen = roundHalf(stockLen - cutIn);
    var finalLen = round(stockLen - cutIn, 2);
    if (Math.abs(finalLen - desiredLen) > 0.05) desiredLen = finalLen;

    /* Rule A — weight ÷ 2 baseline */
    var baseFlex = weightLb / 2;
    /* Rule B — shot & position tuned target feel */
    var posAdj = POS_ADJ[position];
    var shotAdj = SHOT_ADJ[shot];
    var adj = clamp(posAdj + shotAdj, -ADJ_CAP, ADJ_CAP);
    var targetFlex = Math.max(10, baseFlex + adj);
    var targetSnap = snapFlex(targetFlex);

    /* Rule C — cut / extension adjustment: effective = purchase + rate × cut */
    /* Rule D — what to buy so the stick plays at the target feel after the cut */
    var rawBuy = targetFlex - rate * cutIn;
    var buy = snapFlex(rawBuy);
    var playsAs = buy.flex + rate * cutIn;
    var playsRounded = Math.round(playsAs);
    var windowLow = Math.max(30, buy.flex - 5);
    var windowHigh = Math.min(110, buy.flex + 5);
    if (RETAIL.indexOf(windowLow) === -1) windowLow = buy.flex;
    if (RETAIL.indexOf(windowHigh) === -1) windowHigh = buy.flex;

    var neighbors = neighborFlexes(buy.flex).map(function (f) {
      var p = f + rate * cutIn;
      return { flex: f, playsAs: p, playsRounded: Math.round(p) };
    });

    var r = {
      weightLb: weightLb, weightKg: lbToKg(weightLb),
      heightIn: heightIn, heightCm: heightIn * CM_PER_IN,
      ref: ref, refName: REFS[ref].name, refShort: REFS[ref].short,
      category: cat, categoryAuto: categoryAuto, autoCategoryId: autoCategory(heightIn, weightLb),
      position: position, shot: shot, rate: rate,

      guidelineRaw: guide.raw, guidelineIn: guide.value, guidelineClamped: guide.clampedByRange,
      stockLen: stockLen, desiredLen: desiredLen, cutIn: cutIn, finalLen: finalLen,

      baseFlex: baseFlex, posAdj: posAdj, shotAdj: shotAdj, adj: adj,
      targetFlex: targetFlex, targetWindow: [Math.max(30, targetSnap.flex - 5), Math.min(110, targetSnap.flex + 5)],

      rawBuy: rawBuy, buyFlex: buy.flex, buyClamped: buy.clamped, buySnappedBy: buy.snappedBy,
      playsAs: playsAs, playsRounded: playsRounded,
      windowLow: windowLow, windowHigh: windowHigh, neighbors: neighbors,

      categoryRange: [cat.fMin, cat.fMax],
      inCategoryRange: targetFlex >= cat.fMin && targetFlex <= cat.fMax,
      notices: []
    };

    /* ---------- notices ---------- */
    var notices = r.notices;
    if (categoryAuto) {
      notices.push({ level: 'info', code: 'cat-auto', text: 'Category auto-detected from your height and weight: ' + cat.name + ' (usual ' + cat.flexCommon + ' flex, ' + cat.lenMin + '–' + cat.lenMax + ' in sticks). Pick a category above to override it.' });
    }
    if (guide.clampedByRange) {
      notices.push({ level: 'info', code: 'len-clamped', text: 'Your ' + REFS[ref].short + ' guideline (' + fmtIn(roundHalf(guide.raw)) + ') was pulled into the usual ' + cat.name + ' length range (' + cat.lenMin + '–' + cat.lenMax + ' in). Adjust the desired length if you prefer it longer or shorter.' });
    }
    if (cutIn > 0) {
      notices.push({ level: 'info', code: 'cut', text: 'Cut of ' + fmtIn(cutIn) + ' at ' + trimNum(rate, 2) + ' flex/in adds about +' + trimNum(rate * cutIn, 1) + ' to the flex number: a ' + buy.flex + ' flex stick plays like ~' + fmtFlex(playsAs) + ' after the cut.' });
    } else if (cutIn < 0) {
      notices.push({ level: 'info', code: 'extension', text: 'Extension of ' + fmtIn(Math.abs(cutIn)) + ' lowers the effective flex by about ' + trimNum(rate * Math.abs(cutIn), 1) + ': a ' + buy.flex + ' flex stick plays like ~' + fmtFlex(playsAs) + '. Add the plug first — length cut off cannot be put back.' });
    } else {
      notices.push({ level: 'ok', code: 'no-cut', text: 'No cut or extension: the stick plays at its rated ' + buy.flex + ' flex.' });
    }
    if (cutIn > 4) {
      notices.push({ level: 'warn', code: 'cut-large', text: 'Cutting more than 4 in makes the stick noticeably stiffer and shifts where it loads (its effective kick point). Check the cut scale printed on the shaft of most Bauer, CCM and Warrior sticks — and consider a shorter category (e.g. Intermediate instead of Senior) before cutting a long senior stick.' });
    }
    if (!r.inCategoryRange) {
      notices.push({ level: 'warn', code: 'cat-range', text: 'Your tuned target (~' + fmtFlex(targetFlex) + ' flex) sits outside the usual ' + cat.name + ' flex range (' + cat.fMin + '–' + cat.fMax + '). Check you picked the right category, or accept that the stick will play softer or stiffer than the category average.' });
    }
    if (buy.clamped) {
      notices.push({ level: 'warn', code: 'buy-clamped', text: 'The flex you would need to buy (' + fmtFlex(rawBuy) + ') is outside the usual retail range (30–110), so the closest stock flex (' + buy.flex + ') is shown. The stick will play around ~' + fmtFlex(playsAs) + ' after the length change.' });
    }
    if (Math.abs(buy.snappedBy) >= 1 && !buy.clamped) {
      notices.push({ level: 'info', code: 'buy-snapped', text: 'Nearest stocked flex is ' + buy.flex + ' (ideal ' + trimNum(rawBuy, 1) + ', so ' + (buy.snappedBy > 0 ? '+' : '') + trimNum(buy.snappedBy, 1) + '). Neighbouring options: ' + neighbors.map(function (n) { return n.flex + ' → plays ~' + n.playsRounded; }).join(' · ') + '.' });
    }
    if (weightLb < 60 && resolvedId !== 'youth') {
      notices.push({ level: 'warn', code: 'light', text: 'Under 60 lb, a Youth flex (20–40) is usually the only range a player can load. Check the category above.' });
    }
    if (weightLb >= 60 && weightLb < 100 && resolvedId === 'senior') {
      notices.push({ level: 'warn', code: 'senior-light', text: 'At ' + fmtLb(weightLb) + ' a Senior flex (usually 65+) will be hard to load. A Junior (40–50) or Intermediate (55–65) stick is likely a better fit.' });
    }
    if (r.targetFlex > 110) {
      notices.push({ level: 'warn', code: 'target-high', text: 'A tuned target of ~' + fmtFlex(targetFlex) + ' flex exceeds the usual 110 retail ceiling; the calculator caps the purchase at 110.' });
    }

    return r;
  }

  /* ---------- copy summary ---------- */
  function summaryText(r) {
    var lines = [];
    lines.push('HOCKEY STICK FLEX PLAN — ' + r.category.name + (r.categoryAuto ? ' (auto)' : '') + ' · ' + (r.position === 'defense' ? 'Defense' : 'Forward') + ' · ' + (r.shot === 'slap' ? 'Slap shots' : 'Wrist / snap shots'));
    lines.push('Player: ' + fmtLb(r.weightLb) + ' (' + fmtKg(r.weightKg) + ') · ' + fmtHeight(r.heightIn));
    lines.push('Stick: stock ' + fmtIn(r.stockLen) + ' ' + (r.cutIn > 0 ? '− cut ' + fmtIn(r.cutIn) : r.cutIn < 0 ? '+ extension ' + fmtIn(Math.abs(r.cutIn)) : '(no cut)') + ' = ' + fmtIn(r.finalLen) + ' · guideline (' + r.refShort + ') ' + fmtIn(r.guidelineIn));
    lines.push('Weight ÷ 2 baseline: ' + fmtFlex(r.baseFlex) + ' flex');
    lines.push('Tuned target feel: ' + fmtFlex(r.targetFlex) + ' flex (' + (r.adj >= 0 ? '+' : '') + r.adj + ' from position & shot)');
    lines.push('Cut adjustment: ' + (r.cutIn >= 0 ? '+' : '−') + trimNum(r.rate * Math.abs(r.cutIn), 1) + ' flex (' + trimNum(r.rate, 2) + '/in × ' + fmtIn(Math.abs(r.cutIn)) + ')');
    lines.push('BUY: ' + r.buyFlex + ' flex (shop window ' + r.windowLow + '–' + r.windowHigh + ') · ' + (r.cutIn > 0 ? 'cut ' + fmtIn(r.cutIn) : r.cutIn < 0 ? 'extend ' + fmtIn(Math.abs(r.cutIn)) : 'no cut') + ' → plays ~' + Math.round(r.playsAs) + ' (' + fmtFlex(r.playsAs) + ' exact)');
    lines.push('Source: 100412.github.io/hockey-stick-flex-calculator/ (verified 2026-12-19)');
    return lines.join('\n');
  }

  /* ---------- inline SVG diagram ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function svgDiagram(r) {
    var W = 1000, H = 460;
    var out = [];
    var x0 = 96, x1 = 924;
    var maxLen = Math.max(r.stockLen, r.finalLen, 40);
    var scale = (x1 - x0) / maxLen;
    function X(inch) { return x0 + inch * scale; }

    var cut = r.cutIn;
    var plays = r.playsAs;
    var aria = 'Hockey stick diagram: stock stick ' + fmtIn(r.stockLen) + (cut > 0 ? ', cut ' + fmtIn(cut) : cut < 0 ? ', extended ' + fmtIn(Math.abs(cut)) : ', uncut') +
      ', final length ' + fmtIn(r.finalLen) + '. Buy ' + r.buyFlex + ' flex; plays about ' + fmtFlex(plays) + ' flex after the change. Weight ÷ 2 baseline ' + fmtFlex(r.baseFlex) + ', tuned target ' + fmtFlex(r.targetFlex) + '.';

    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(aria) + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">');
    out.push('<defs>');
    out.push('<pattern id="hfHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#fdecea"/><line x1="0" y1="0" x2="0" y2="8" stroke="#b42318" stroke-width="2.2" opacity="0.55"/></pattern>');
    out.push('<marker id="hfArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#344054"/></marker>');
    out.push('</defs>');

    /* title */
    out.push('<text x="24" y="30" font-size="18" font-weight="700" fill="#1e293b">STICK LENGTH — stock ' + esc(fmtIn(r.stockLen)) + ' → final ' + esc(fmtIn(r.finalLen)) + '</text>');
    out.push('<text x="976" y="30" text-anchor="end" font-size="15" fill="#475467">' + (r.category.name) + ' · ' + esc(r.refShort) + ' guideline ' + esc(fmtIn(r.guidelineIn)) + '</text>');

    /* blade */
    var shaftTop = 74, shaftH = 30;
    out.push('<path d="M 58 ' + (shaftTop + shaftH) + ' L 58 ' + (shaftTop + shaftH + 34) + ' Q 60 ' + (shaftTop + shaftH + 46) + ' 78 ' + (shaftTop + shaftH + 46) + ' L 112 ' + (shaftTop + shaftH + 46) + ' L 112 ' + (shaftTop + shaftH) + ' Z" fill="#334155" stroke="#0f172a" stroke-width="1.4"/>');
    out.push('<text x="80" y="' + (shaftTop + shaftH + 66) + '" text-anchor="middle" font-size="13.5" fill="#475467">blade heel</text>');

    /* shaft segments */
    if (cut > 0) {
      var keepLen = r.stockLen - cut;
      out.push('<rect x="' + x0.toFixed(1) + '" y="' + shaftTop + '" width="' + Math.max(0, X(keepLen) - x0).toFixed(1) + '" height="' + shaftH + '" rx="6" fill="#c7d2fe" stroke="#4338ca" stroke-width="1.6"/>');
      out.push('<rect x="' + X(keepLen).toFixed(1) + '" y="' + shaftTop + '" width="' + Math.max(0, X(r.stockLen) - X(keepLen)).toFixed(1) + '" height="' + shaftH + '" rx="6" fill="url(#hfHatch)" stroke="#b42318" stroke-width="1.6" stroke-dasharray="5 3"/>');
      out.push('<text x="' + ((x0 + X(keepLen)) / 2).toFixed(1) + '" y="' + (shaftTop + 20) + '" text-anchor="middle" font-size="14.5" font-weight="700" fill="#22307a">final ' + esc(fmtIn(r.finalLen)) + '</text>');
      out.push('<text x="' + ((X(keepLen) + X(r.stockLen)) / 2).toFixed(1) + '" y="' + (shaftTop - 10) + '" text-anchor="middle" font-size="14.5" font-weight="700" fill="#b42318">cut ' + esc(fmtIn(cut)) + '</text>');
      out.push('<text x="' + X(r.stockLen).toFixed(1) + '" y="' + (shaftTop + shaftH + 18) + '" text-anchor="end" font-size="13.5" fill="#475467">stock ' + esc(fmtIn(r.stockLen)) + '</text>');
    } else if (cut < 0) {
      var ext = Math.abs(cut);
      out.push('<rect x="' + x0.toFixed(1) + '" y="' + shaftTop + '" width="' + Math.max(0, X(r.stockLen) - x0).toFixed(1) + '" height="' + shaftH + '" rx="6" fill="#c7d2fe" stroke="#4338ca" stroke-width="1.6"/>');
      out.push('<rect x="' + X(r.stockLen).toFixed(1) + '" y="' + shaftTop + '" width="' + Math.max(0, X(r.stockLen + ext) - X(r.stockLen)).toFixed(1) + '" height="' + shaftH + '" rx="6" fill="#d1fae5" stroke="#0b7a55" stroke-width="1.6" stroke-dasharray="5 3"/>');
      out.push('<text x="' + ((x0 + X(r.stockLen)) / 2).toFixed(1) + '" y="' + (shaftTop + 20) + '" text-anchor="middle" font-size="14.5" font-weight="700" fill="#22307a">stock ' + esc(fmtIn(r.stockLen)) + '</text>');
      out.push('<text x="' + ((X(r.stockLen) + X(r.stockLen + ext)) / 2).toFixed(1) + '" y="' + (shaftTop - 10) + '" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0b7a55">+ extension ' + esc(fmtIn(ext)) + '</text>');
      out.push('<text x="' + X(r.stockLen + ext).toFixed(1) + '" y="' + (shaftTop + shaftH + 18) + '" text-anchor="end" font-size="13.5" fill="#475467">final ' + esc(fmtIn(r.finalLen)) + '</text>');
    } else {
      out.push('<rect x="' + x0.toFixed(1) + '" y="' + shaftTop + '" width="' + Math.max(0, X(r.stockLen) - x0).toFixed(1) + '" height="' + shaftH + '" rx="6" fill="#c7d2fe" stroke="#4338ca" stroke-width="1.6"/>');
      out.push('<text x="' + ((x0 + X(r.stockLen)) / 2).toFixed(1) + '" y="' + (shaftTop + 20) + '" text-anchor="middle" font-size="14.5" font-weight="700" fill="#22307a">stock ' + esc(fmtIn(r.stockLen)) + ' — uncut</text>');
    }
    out.push('<line x1="' + x0.toFixed(1) + '" y1="' + (shaftTop + shaftH) + '" x2="' + x0.toFixed(1) + '" y2="' + (shaftTop + shaftH + 8) + '" stroke="#667085" stroke-width="1"/>');
    out.push('<line x1="' + X(r.stockLen).toFixed(1) + '" y1="' + (shaftTop + shaftH) + '" x2="' + X(r.stockLen).toFixed(1) + '" y2="' + (shaftTop + shaftH + 8) + '" stroke="#667085" stroke-width="1"/>');

    /* guideline marker (dashed vertical line across stick) */
    if (Math.abs(r.guidelineIn - r.stockLen) > 0.01 && r.guidelineIn <= maxLen) {
      var gx = X(r.guidelineIn);
      out.push('<line x1="' + gx.toFixed(1) + '" y1="' + (shaftTop - 26) + '" x2="' + gx.toFixed(1) + '" y2="' + (shaftTop + shaftH + 26) + '" stroke="#0b7a55" stroke-width="1.4" stroke-dasharray="4 3"/>');
      var gRight = gx > 760;
      out.push('<text x="' + (gRight ? gx - 6 : gx + 6).toFixed(1) + '" y="' + (shaftTop + shaftH + 36) + '"' + (gRight ? ' text-anchor="end"' : '') + ' font-size="13" fill="#0b7a55">guideline ' + esc(fmtIn(r.guidelineIn)) + ' (' + esc(r.refShort) + ')</text>');
    }

    /* ---------- flex gauge ---------- */
    var gy = 250, gx0 = 96, gx1 = 924;
    function G(flex) { return gx0 + (clamp(flex, 30, 110) - 30) / 80 * (gx1 - gx0); }
    out.push('<text x="24" y="200" font-size="18" font-weight="700" fill="#1e293b">FLEX — buy ' + r.buyFlex + ' → plays ~' + esc(fmtFlex(plays)) + '</text>');
    out.push('<text x="976" y="200" text-anchor="end" font-size="14.5" fill="#475467">cut rate ' + esc(trimNum(r.rate, 2)) + ' flex/in</text>');
    out.push('<line x1="' + gx0 + '" y1="' + gy + '" x2="' + gx1 + '" y2="' + gy + '" stroke="#d0d5dd" stroke-width="10" stroke-linecap="round"/>');
    /* coloured band from buy to plays */
    var bx = G(r.buyFlex), px = G(plays);
    out.push('<line x1="' + Math.min(bx, px).toFixed(1) + '" y1="' + gy + '" x2="' + Math.max(bx, px).toFixed(1) + '" y2="' + gy + '" stroke="#2f4bd8" stroke-width="10" stroke-linecap="round" opacity="0.55"/>');
    /* ticks */
    for (var f = 30; f <= 110; f += 10) {
      var tx = G(f);
      out.push('<line x1="' + tx.toFixed(1) + '" y1="' + (gy + 9) + '" x2="' + tx.toFixed(1) + '" y2="' + (gy + 15) + '" stroke="#667085" stroke-width="1.2"/>');
      out.push('<text x="' + tx.toFixed(1) + '" y="' + (gy + 31) + '" text-anchor="middle" font-size="13" fill="#667085">' + f + '</text>');
    }
    /* baseline pin (below) */
    var baseX = G(r.baseFlex);
    out.push('<line x1="' + baseX.toFixed(1) + '" y1="' + (gy + 12) + '" x2="' + baseX.toFixed(1) + '" y2="' + (gy + 52) + '" stroke="#98a2b3" stroke-width="1.4"/>');
    out.push('<circle cx="' + baseX.toFixed(1) + '" cy="' + (gy + 54) + '" r="4" fill="#98a2b3"/>');
    out.push('<text x="' + baseX.toFixed(1) + '" y="' + (gy + 72) + '" text-anchor="middle" font-size="13.5" fill="#667085">weight ÷ 2: ' + esc(fmtFlex(r.baseFlex)) + '</text>');
    /* target pin (below, second row) */
    var tgX = G(r.targetFlex);
    out.push('<line x1="' + tgX.toFixed(1) + '" y1="' + (gy + 12) + '" x2="' + tgX.toFixed(1) + '" y2="' + (gy + 96) + '" stroke="#0b7a55" stroke-width="1.4" stroke-dasharray="4 3"/>');
    out.push('<text x="' + tgX.toFixed(1) + '" y="' + (gy + 112) + '" text-anchor="middle" font-size="13.5" font-weight="700" fill="#0b7a55">tuned target: ' + esc(fmtFlex(r.targetFlex)) + '</text>');
    /* buy pin (above) */
    out.push('<line x1="' + bx.toFixed(1) + '" y1="' + (gy - 12) + '" x2="' + bx.toFixed(1) + '" y2="' + (gy - 48) + '" stroke="#1e35a8" stroke-width="2"/>');
    out.push('<circle cx="' + bx.toFixed(1) + '" cy="' + gy + '" r="8" fill="#1e35a8" stroke="#fff" stroke-width="2"/>');
    out.push('<text x="' + bx.toFixed(1) + '" y="' + (gy - 56) + '" text-anchor="middle" font-size="15" font-weight="700" fill="#1e35a8">BUY ' + r.buyFlex + '</text>');
    /* plays-as pin (above; dodge label if close to buy) */
    var dodge = Math.abs(px - bx) < 90;
    out.push('<line x1="' + px.toFixed(1) + '" y1="' + (gy - 12) + '" x2="' + px.toFixed(1) + '" y2="' + (gy - 48) + '" stroke="#b45309" stroke-width="2"/>');
    out.push('<path d="M ' + px.toFixed(1) + ' ' + (gy - 8) + ' L ' + (px - 8).toFixed(1) + ' ' + (gy + 6) + ' L ' + (px + 8).toFixed(1) + ' ' + (gy + 6) + ' Z" fill="#b45309" stroke="#fff" stroke-width="1.5"/>');
    out.push('<text x="' + px.toFixed(1) + '" y="' + (gy - (dodge ? 78 : 56)) + '" text-anchor="middle" font-size="15" font-weight="700" fill="#b45309">plays ~' + esc(fmtFlex(plays)) + '</text>');
    if (dodge) {
      out.push('<line x1="' + px.toFixed(1) + '" y1="' + (gy - 48) + '" x2="' + px.toFixed(1) + '" y2="' + (gy - 66) + '" stroke="#b45309" stroke-width="1.4"/>');
    }

    /* footer formula line */
    out.push('<text x="24" y="' + (H - 16) + '" font-size="13.5" fill="#475467">Rule: weight ÷ 2 = ' + esc(fmtFlex(r.baseFlex)) + '  ·  position ' + (r.posAdj >= 0 ? '+' : '') + r.posAdj + ', shot ' + (r.shotAdj >= 0 ? '+' : '') + r.shotAdj + ' = ' + esc(fmtFlex(r.targetFlex)) + '  ·  buy = target − ' + esc(trimNum(r.rate, 2)) + ' × ' + esc(trimNum(r.cutIn, 2)) + ' = ' + esc(fmtFlex(r.rawBuy)) + ' → stocked ' + r.buyFlex + '  ·  plays ' + r.buyFlex + ' + ' + esc(trimNum(r.rate, 2)) + ' × ' + esc(trimNum(r.cutIn, 2)) + ' = ~' + esc(fmtFlex(plays)) + '</text>');

    out.push('</svg>');
    return out.join('');
  }

  window.HockeyFlex = {
    RETAIL: RETAIL, CATS: CATS, CAT_ORDER: CAT_ORDER, REFS: REFS, RATES: RATES, DEFAULTS: DEFAULTS,
    POS_ADJ: POS_ADJ, SHOT_ADJ: SHOT_ADJ, ADJ_CAP: ADJ_CAP,
    LB_PER_KG: LB_PER_KG, CM_PER_IN: CM_PER_IN,
    autoCategory: autoCategory, guidelineFor: guidelineFor, snapFlex: snapFlex,
    calculate: calculate, summaryText: summaryText, svgDiagram: svgDiagram,
    fmt: {
      round: round, roundHalf: roundHalf, trimNum: trimNum, fmtFlex: fmtFlex, fmtIn: fmtIn,
      fmtLb: fmtLb, fmtKg: fmtKg, fmtHeight: fmtHeight, feetIn: feetIn, kgToLb: kgToLb, lbToKg: lbToKg
    }
  };
})();
