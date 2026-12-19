/* Book Spine Width & Cover Calculator — data & engine
   Specs verified 2026-12-19 against official printer documentation:
   - Amazon KDP Help: Create a Paperback Cover (G201953020), Paperback Submission Guidelines (G201857950),
     Create a Hardcover Cover (GDTKFJPNQCBTMRV6), Hardcover (GAVW3FZZAKA2KY3B), KDP Cover Calculator
   - IngramSpark File Creation Guide (8.24.26), Paper Specifications (Rev. 8/18/23)
   - Lulu: How is spine width calculated?, Book Creation Guide, Book Formatting Guide,
     Casewrap Books: The Basics, PDF Creation Settings, Lulu Print API cover sizes
*/
(function () {
  'use strict';

  var MM_PER_IN = 25.4;
  var DPI = 300;

  /* ---------- trim presets ---------- */
  var ALL = 'kdp-pb kdp-hc ingram-pb ingram-hc lulu-pb lulu-hc';
  var TRIMS = [
    { id: '4.25x6.875', w: 4.25, h: 6.875, label: '4.25 × 6.875 in', sup: 'lulu-pb lulu-hc' },
    { id: '5x8', w: 5, h: 8, label: '5 × 8 in', sup: 'kdp-pb ingram-pb ingram-hc lulu-pb lulu-hc' },
    { id: '5.06x7.81', w: 5.06, h: 7.81, label: '5.06 × 7.81 in', sup: 'kdp-pb ingram-pb' },
    { id: '5.25x8', w: 5.25, h: 8, label: '5.25 × 8 in', sup: 'kdp-pb ingram-pb' },
    { id: '5.5x8.5', w: 5.5, h: 8.5, label: '5.5 × 8.5 in (Demy)', sup: ALL },
    { id: '5.83x8.27', w: 5.83, h: 8.27, label: '5.83 × 8.27 in (A5)', sup: 'ingram-pb ingram-hc lulu-pb lulu-hc' },
    { id: '6x9', w: 6, h: 9, label: '6 × 9 in (US Trade)', sup: ALL },
    { id: '6.14x9.21', w: 6.14, h: 9.21, label: '6.14 × 9.21 in (Royal)', sup: ALL },
    { id: '7x10', w: 7, h: 10, label: '7 × 10 in', sup: ALL },
    { id: '7.5x7.5', w: 7.5, h: 7.5, label: '7.5 × 7.5 in (square)', sup: 'lulu-pb lulu-hc' },
    { id: '8x10', w: 8, h: 10, label: '8 × 10 in', sup: 'kdp-pb ingram-pb ingram-hc' },
    { id: '8.25x11', w: 8.25, h: 11, label: '8.25 × 11 in', sup: 'kdp-hc' },
    { id: '8.27x11.69', w: 8.27, h: 11.69, label: '8.27 × 11.69 in (A4)', sup: 'kdp-pb ingram-pb lulu-pb lulu-hc' },
    { id: '8.5x8.5', w: 8.5, h: 8.5, label: '8.5 × 8.5 in (square)', sup: 'kdp-pb ingram-pb ingram-hc lulu-pb lulu-hc' },
    { id: '8.5x11', w: 8.5, h: 11, label: '8.5 × 11 in (US Letter)', sup: 'kdp-pb ingram-pb ingram-hc lulu-pb lulu-hc' }
  ];

  /* ---------- Lulu hardcover spine table (official) ---------- */
  var LULU_HC_TABLE = [
    [24, 84, 0.25], [85, 140, 0.5], [141, 168, 0.625], [169, 194, 0.6875],
    [195, 222, 0.75], [223, 250, 0.8125], [251, 278, 0.875], [279, 306, 0.9375],
    [307, 334, 1.0], [335, 360, 1.0625], [361, 388, 1.125], [389, 416, 1.1875],
    [417, 444, 1.25], [445, 472, 1.3125], [473, 500, 1.375], [501, 528, 1.4375],
    [529, 556, 1.5], [557, 582, 1.5625], [583, 610, 1.625], [611, 638, 1.6875],
    [639, 666, 1.75], [667, 694, 1.8125], [695, 722, 1.875], [723, 750, 1.9375],
    [751, 778, 2.0], [779, 799, 2.0625], [800, 800, 2.125]
  ];

  function luluHardcoverSpine(pages) {
    for (var i = 0; i < LULU_HC_TABLE.length; i++) {
      var r = LULU_HC_TABLE[i];
      if (pages >= r[0] && pages <= r[1]) return r[2];
    }
    return null;
  }

  /* ---------- configs ---------- */
  var CONFIGS = {
    'kdp-pb': {
      key: 'kdp-pb', printer: 'Amazon KDP', binding: 'Paperback', kind: 'paperback',
      minPages: 24, maxPages: 828,
      papers: [
        { id: 'white', name: 'Black & white — White paper', factor: 0.002252, min: 24, max: 828, note: '0.002252 in per page; up to 828 pages (590 at 8.5 × 11 or A4)' },
        { id: 'cream', name: 'Black & white — Cream paper', factor: 0.0025, min: 24, max: 776, note: '0.0025 in per page; up to 776 pages (550 at 8.5 × 11 or A4)' },
        { id: 'groundwood', name: 'Black & white — Groundwood paper', factor: 0.00235, min: 24, max: 812, note: '0.00235 in per page; up to 812 pages (578 at 8.5 × 11 or A4)' },
        { id: 'std_color', name: 'Standard color — White paper', factor: 0.002252, min: 72, max: 600, note: '0.002252 in per page; 72–600 pages' },
        { id: 'prem_color', name: 'Premium color — White paper', factor: 0.002347, min: 24, max: 828, note: '0.002347 in per page; up to 828 pages (590 at 8.5 × 11 or A4)' }
      ],
      spineTextMin: 79, spineTextRule: 'KDP prints spine text on books with 79+ pages (Cover Creator / Studio require 80+)',
      clearance: 0.0625, clearanceText: '0.0625 in (1.6 mm) clear of each fold',
      variance: 0.0625, bleed: 0.125, wrap: 0, hinge: 0,
      spineTextClearanceNote: ''
    },
    'kdp-hc': {
      key: 'kdp-hc', printer: 'Amazon KDP', binding: 'Hardcover (case laminate)', kind: 'hardcover-kdp',
      minPages: 75, maxPages: 550,
      papers: [
        { id: 'white', name: 'Black & white — White paper', factor: 0.002252, min: 75, max: 550, note: '0.002252 in per page + 0.189 in (4.8 mm) for the case' },
        { id: 'cream', name: 'Black & white — Cream paper', factor: 0.0025, min: 75, max: 550, note: '0.0025 in per page + 0.189 in (4.8 mm) for the case' },
        { id: 'prem_color', name: 'Premium color — White paper', factor: 0.002347, min: 75, max: 550, note: '0.002347 in per page + 0.189 in (4.8 mm) for the case' }
      ],
      spineTextMin: 75, spineTextRule: 'KDP sets no hardcover page minimum for spine text — keep 0.0625 in clear of each fold',
      clearance: 0.0625, clearanceText: '0.0625 in (1.6 mm) clear of each fold',
      variance: 0.0625, bleed: 0, wrap: 15 / 25.4, hinge: 10 / 25.4,
      fixedTrims: ['5.5x8.5', '6x9', '6.14x9.21', '7x10', '8.25x11']
    },
    'ingram-pb': {
      key: 'ingram-pb', printer: 'IngramSpark', binding: 'Paperback (perfect bound)', kind: 'paperback',
      minPages: 18, maxPages: 1200,
      papers: [
        { id: '50w', name: '50 lb white (B&W, standard color)', ppi: 512, min: 18, max: 1200, note: '512 PPI → 0.001953 in per page' },
        { id: '50c', name: '50 lb cream (B&W)', ppi: 444, min: 18, max: 1050, note: '444 PPI → 0.002252 in per page' },
        { id: 'gw', name: '38 lb groundwood (B&W)', ppi: 400, min: 18, max: 900, note: '400 PPI → 0.0025 in per page' },
        { id: '70w', name: '70 lb white (B&W 70, color, premium)', ppi: 377, min: 18, max: 900, note: '377 PPI → 0.002653 in per page' }
      ],
      spineTextMin: 48, spineTextRule: 'No spine text below 48 pages (perfect bound)',
      clearance: 0.0625, clearanceAlt: [0.35, 0.03125], clearanceText: '0.0625 in (2 mm) clear of each fold for spines 0.35 in and wider (0.03125 in below that)',
      variance: 0.0625, bleed: 0.125, wrap: 0, hinge: 0, estimate: true
    },
    'ingram-hc': {
      key: 'ingram-hc', printer: 'IngramSpark', binding: 'Hardcover (case laminate)', kind: 'hardcover-ingram',
      minPages: 18, maxPages: 1050,
      papers: [
        { id: '50w', name: '50 lb white (B&W, standard color)', ppi: 512, min: 18, max: 840, note: '512 PPI → 0.001953 in per page' },
        { id: '50c', name: '50 lb cream (B&W)', ppi: 444, min: 18, max: 1050, note: '444 PPI → 0.002252 in per page' },
        { id: 'gw', name: '38 lb groundwood (B&W)', ppi: 400, min: 18, max: 840, note: '400 PPI → 0.0025 in per page' },
        { id: '70w', name: '70 lb white (B&W 70, color, premium)', ppi: 377, min: 18, max: 840, note: '377 PPI → 0.002653 in per page' }
      ],
      spineTextMin: 18, spineTextRule: 'Spine text is allowed on IngramSpark hardcovers at any page count',
      clearance: 0.0625, clearanceAlt: [0.35, 0.03125], clearanceText: '0.0625 in (2 mm) clear of each fold (0.03125 in below 0.35 in)',
      variance: 0.0625, bleed: 0, wrap: 0.625, hinge: 0.5, estimate: true
    },
    'lulu-pb': {
      key: 'lulu-pb', printer: 'Lulu', binding: 'Paperback (perfect bound)', kind: 'paperback',
      minPages: 32, maxPages: 800,
      papers: [
        { id: '60w', name: '60# uncoated white', note: 'Spine formula is the same for every Lulu paperback paper' },
        { id: '60c', name: '60# uncoated cream', note: 'Spine formula is the same for every Lulu paperback paper' },
        { id: '80w', name: '80# coated white', note: 'Spine formula is the same for every Lulu paperback paper' }
      ],
      spineTextMin: 81, spineTextRule: 'Lulu advises against spine text on books of 80 pages or fewer',
      clearance: 0.125, clearanceText: '0.125 in (3.175 mm) clear of each fold',
      variance: 0.125, bleed: 0.125, wrap: 0, hinge: 0
    },
    'lulu-hc': {
      key: 'lulu-hc', printer: 'Lulu', binding: 'Hardcover (casewrap)', kind: 'hardcover-lulu',
      minPages: 24, maxPages: 800,
      papers: [
        { id: '60w', name: '60# uncoated white', note: 'Spine width comes from Lulu’s page-count table' },
        { id: '60c', name: '60# uncoated cream', note: 'Spine width comes from Lulu’s page-count table' },
        { id: '80w', name: '80# coated white', note: 'Spine width comes from Lulu’s page-count table' }
      ],
      spineTextMin: 81, spineTextRule: 'Lulu advises against spine text on books of 80 pages or fewer',
      clearance: 0.125, clearanceText: '0.125 in (3.175 mm) clear of each fold',
      variance: 0.125, bleed: 0, wrap: 0.75, hinge: 0.25
    }
  };

  /* ---------- formatting helpers ---------- */
  function f3(v) { return (Math.round(v * 1000) / 1000).toFixed(3); }
  function fT(v) { return String(Math.round(v * 1000) / 1000); }
  function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function toMm(v) { return v * MM_PER_IN; }
  function fMm(v) { return (Math.round(toMm(v) * 10) / 10).toFixed(1); }
  function fPx(v) { return Math.round(v * DPI).toLocaleString('en-US'); }
  function fInt(v) { return Math.round(v).toLocaleString('en-US'); }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    var cfg = CONFIGS[input.combo];
    var paper = null, i;
    for (i = 0; i < cfg.papers.length; i++) if (cfg.papers[i].id === input.paper) paper = cfg.papers[i];
    if (!paper) paper = cfg.papers[0];

    var trimW = input.trimW, trimH = input.trimH;
    var rawPages = input.pages;
    var notices = [];

    if (!isFinite(rawPages) || rawPages <= 0) {
      return { error: 'Enter the page count of your final interior PDF.' };
    }
    rawPages = Math.round(rawPages);

    // even page count
    var pages = rawPages;
    if (rawPages % 2 === 1) {
      pages = rawPages + 1;
      notices.push({ level: 'info', text: 'Odd page count: printers lay out an even number of pages, so the spine is calculated with ' + pages + ' pages (rounded up from ' + rawPages + ').' });
    }

    // page count limits
    var minP = Math.max(cfg.minPages, paper.min || 0);
    var maxP = Math.min(cfg.maxPages, paper.max || 99999);
    if (rawPages < minP) {
      notices.push({ level: 'err', text: 'Too few pages: ' + cfg.printer + ' ' + cfg.binding + ' needs at least ' + minP + ' pages on this paper.' });
    }
    if (rawPages > maxP) {
      notices.push({ level: 'err', text: 'Too many pages: this option tops out at ' + fInt(maxP) + ' pages' + (paper.max ? ' on ' + paper.name : '') + '. Choose a thinner paper or a larger trim size.' });
    }

    if (cfg.kind === 'hardcover-kdp' && cfg.fixedTrims) {
      var match = null;
      for (i = 0; i < TRIMS.length; i++) if (Math.abs(TRIMS[i].w - trimW) < 0.005 && Math.abs(TRIMS[i].h - trimH) < 0.005) match = TRIMS[i];
      var ok = match && cfg.fixedTrims.indexOf(match.id) !== -1;
      if (!ok) notices.push({ level: 'warn', text: 'KDP hardcover is only offered in five trim sizes: 5.5 × 8.5, 6 × 9, 6.14 × 9.21, 7 × 10 and 8.25 × 11 in.' });
    }
    if (cfg.key === 'kdp-pb' && (trimW < 4 || trimW > 8.5 || trimH < 6 || trimH > 11.69)) {
      notices.push({ level: 'warn', text: 'KDP paperbacks require a trim width of 4–8.5 in and a height of 6–11.69 in.' });
    }

    // spine
    var spine, spineNote = '';
    if (cfg.kind === 'hardcover-kdp') {
      spine = pages * paper.factor + 4.8 / 25.4; // 0.189 in case allowance (matches KDP cover calculator)
    } else if (cfg.kind === 'hardcover-lulu') {
      spine = luluHardcoverSpine(pages);
      if (spine === null) {
        spine = 2.125;
        notices.push({ level: 'warn', text: 'Lulu’s hardcover spine table stops at 800 pages.' });
      }
    } else if (cfg.kind === 'hardcover-ingram') {
      // Planning estimate only: paper bulk + 0.125 in case allowance, rounded to nearest 1/16 in.
      spine = Math.round((pages / paper.ppi + 0.125) / 0.0625) * 0.0625;
      spineNote = 'estimate';
      notices.push({ level: 'warn', text: 'IngramSpark publishes no hardcover spine formula. This is a planning estimate (±1/16 in) — confirm the exact width in IngramSpark’s Cover Template Generator before you build the file.' });
    } else if (cfg.printer === 'Lulu') {
      spine = pages / 444 + 0.06;
    } else if (cfg.printer === 'IngramSpark') {
      spine = pages / paper.ppi;
      notices.push({ level: 'info', text: 'IngramSpark sets the final spine from its Cover Template Generator. The figure here is the paper bulk from its official Paper Specifications sheet (pages ÷ PPI).' });
    } else {
      spine = pages * paper.factor;
    }

    // clearance
    var clearance = cfg.clearance;
    if (cfg.clearanceAlt && spine < cfg.clearanceAlt[0]) clearance = cfg.clearanceAlt[1];

    // geometry
    var lay = layout(cfg, spine, trimW, trimH);

    // spine text
    var spineUsable = spine - 2 * clearance;
    var spineTextAllowed = pages >= cfg.spineTextMin && spineUsable >= 0.08;
    if (pages < cfg.spineTextMin) {
      notices.push({ level: 'warn', text: cfg.spineTextRule + '. Below that, leave the spine blank.' });
    } else if (spineUsable < 0.08) {
      notices.push({ level: 'warn', text: 'The spine is too narrow for lettering at this page count — keep it text-free.' });
    } else {
      notices.push({ level: 'ok', text: 'Spine text fits: keep all lettering at least ' + cfg.clearanceText + '. Safe spine width: ' + f3(spineUsable) + ' in (' + fMm(spineUsable) + ' mm).' });
    }

    return {
      cfg: cfg, paper: paper, pages: pages, rawPages: rawPages, spine: spine, spineUsable: spineUsable,
      clearance: clearance, trimW: trimW, trimH: trimH, lay: lay, notices: notices,
      spineTextAllowed: spineTextAllowed, spineNote: spineNote,
      spineSafeHeight: lay.spineSafe ? lay.spineSafe.h : 0
    };
  }

  function layout(cfg, spine, trimW, trimH) {
    var b, panels = [], folds = [], hinges = [], safe = [], spineSafe, fullW, fullH, wrap = cfg.wrap, hinge = cfg.hinge;

    if (cfg.kind === 'paperback') {
      b = cfg.bleed;
      fullW = 2 * trimW + spine + 2 * b;
      fullH = trimH + 2 * b;
      panels = [
        { kind: 'trim', name: 'Back cover', x: b, y: b, w: trimW, h: trimH },
        { kind: 'spine', name: 'Spine', x: b + trimW, y: b, w: spine, h: trimH },
        { kind: 'trim', name: 'Front cover', x: b + trimW + spine, y: b, w: trimW, h: trimH }
      ];
      folds = [b + trimW, b + trimW + spine];
      safe = [
        { x: b + 0.125, y: b + 0.125, w: Math.max(0, trimW - 0.25), h: Math.max(0, trimH - 0.25) },
        { x: b + trimW + spine + 0.125, y: b + 0.125, w: Math.max(0, trimW - 0.25), h: Math.max(0, trimH - 0.25) }
      ];
      spineSafe = { x: b + trimW + cfg.clearance, y: b + 0.125, w: Math.max(0, spine - 2 * cfg.clearance), h: Math.max(0, trimH - 0.25) };
      return { kind: 'paperback', fullW: fullW, fullH: fullH, bleed: b, wrap: 0, hinge: 0, panels: panels, folds: folds, hinges: hinges, safe: safe, spineSafe: spineSafe, boardW: trimW, boardH: trimH };
    }

    if (cfg.kind === 'hardcover-kdp') {
      var boardW = trimW + 5 / 25.4, boardH = trimH + 6 / 25.4;
      fullW = 2 * wrap + 2 * boardW + spine;
      fullH = 2 * wrap + boardH;
      panels = [
        { kind: 'board', name: 'Back cover (board)', x: wrap, y: wrap, w: boardW, h: boardH },
        { kind: 'spine', name: 'Spine', x: wrap + boardW, y: wrap, w: spine, h: boardH },
        { kind: 'board', name: 'Front cover (board)', x: wrap + boardW + spine, y: wrap, w: boardW, h: boardH }
      ];
      folds = [wrap + boardW, wrap + boardW + spine];
      hinges = [
        { x: wrap + boardW - hinge, y: wrap, w: hinge, h: boardH },
        { x: wrap + boardW + spine, y: wrap, w: hinge, h: boardH }
      ];
      safe = [
        { x: wrap + 0.635, y: wrap + 0.635, w: Math.max(0, boardW - 0.635 - hinge), h: Math.max(0, boardH - 1.27) },
        { x: wrap + boardW + spine + hinge, y: wrap + 0.635, w: Math.max(0, boardW - 0.635 - hinge), h: Math.max(0, boardH - 1.27) }
      ];
      spineSafe = { x: wrap + boardW + cfg.clearance, y: wrap + 0.635, w: Math.max(0, spine - 2 * cfg.clearance), h: Math.max(0, boardH - 1.27) };
      return { kind: 'hardcover-kdp', fullW: fullW, fullH: fullH, bleed: 0, wrap: wrap, hinge: hinge, panels: panels, folds: folds, hinges: hinges, safe: safe, spineSafe: spineSafe, boardW: boardW, boardH: boardH };
    }

    if (cfg.kind === 'hardcover-ingram') {
      var g = hinge; // gutter / hinge on each side of the spine
      var bw = trimW - 0.185, bh = trimH + 0.25;
      fullW = 2 * wrap + 2 * bw + 2 * g + spine;
      fullH = 2 * wrap + bh;
      panels = [
        { kind: 'board', name: 'Back cover (board)', x: wrap, y: wrap, w: bw, h: bh },
        { kind: 'spine', name: 'Spine', x: wrap + bw + g, y: wrap, w: spine, h: bh },
        { kind: 'board', name: 'Front cover (board)', x: wrap + bw + g + spine + g, y: wrap, w: bw, h: bh }
      ];
      folds = [wrap + bw, wrap + bw + g, wrap + bw + g + spine, wrap + bw + g + spine + g];
      hinges = [
        { x: wrap + bw, y: wrap, w: g, h: bh },
        { x: wrap + bw + g + spine, y: wrap, w: g, h: bh }
      ];
      safe = [
        { x: wrap + 0.25, y: wrap + 0.25, w: Math.max(0, bw - 0.5), h: Math.max(0, bh - 0.5) },
        { x: wrap + bw + g + spine + g + 0.25, y: wrap + 0.25, w: Math.max(0, bw - 0.5), h: Math.max(0, bh - 0.5) }
      ];
      spineSafe = { x: wrap + bw + g + cfg.clearance, y: wrap + 0.25, w: Math.max(0, spine - 2 * cfg.clearance), h: Math.max(0, bh - 0.5) };
      return { kind: 'hardcover-ingram', fullW: fullW, fullH: fullH, bleed: 0, wrap: wrap, hinge: hinge, panels: panels, folds: folds, hinges: hinges, safe: safe, spineSafe: spineSafe, boardW: bw, boardH: bh };
    }

    // Lulu hardcover (casewrap)
    var oh = 0.125; // overhang on fore-edge, top and bottom
    var pw = trimW + oh, ph = trimH + 2 * oh;
    fullW = 2 * wrap + 2 * pw + spine;
    fullH = 2 * wrap + ph;
    panels = [
      { kind: 'board', name: 'Back cover', x: wrap, y: wrap, w: pw, h: ph },
      { kind: 'spine', name: 'Spine', x: wrap + pw, y: wrap, w: spine, h: ph },
      { kind: 'board', name: 'Front cover', x: wrap + pw + spine, y: wrap, w: pw, h: ph }
    ];
    folds = [wrap + pw, wrap + pw + spine];
    hinges = [
      { x: wrap + pw - hinge, y: wrap, w: hinge, h: ph },
      { x: wrap + pw + spine, y: wrap, w: hinge, h: ph }
    ];
    safe = [
      { x: wrap + 0.125, y: wrap + 0.125, w: Math.max(0, pw - 0.25), h: Math.max(0, ph - 0.25) },
      { x: wrap + pw + spine + 0.125, y: wrap + 0.125, w: Math.max(0, pw - 0.25), h: Math.max(0, ph - 0.25) }
    ];
    spineSafe = { x: wrap + pw + cfg.clearance, y: wrap + 0.125, w: Math.max(0, spine - 2 * cfg.clearance), h: Math.max(0, ph - 0.25) };
    return { kind: 'hardcover-lulu', fullW: fullW, fullH: fullH, bleed: 0, wrap: wrap, hinge: hinge, panels: panels, folds: folds, hinges: hinges, safe: safe, spineSafe: spineSafe, boardW: pw, boardH: ph };
  }

  /* ---------- SVG diagram ---------- */
  function svgDiagram(r) {
    var lay = r.lay, fullW = lay.fullW, fullH = lay.fullH;
    var W = 1000, padL = 14, padR = 34, padTop = 86, padBottom = 76;
    var s = (W - padL - padR) / fullW;
    var x0 = padL, y0 = padTop;
    var H = Math.round(padTop + fullH * s + padBottom);
    var out = [];
    function X(v) { return (x0 + v * s).toFixed(2); }
    function Y(v) { return (y0 + v * s).toFixed(2); }
    function S(v) { return (v * s).toFixed(2); }

    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cover spread diagram: back cover, spine of ' + f3(r.spine) + ' in, and front cover; full cover ' + fT(fullW) + ' by ' + fT(fullH) + ' in." xmlns="http://www.w3.org/2000/svg">');
    out.push('<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#344054"/></marker></defs>');

    // full cover (bleed / wrap area)
    out.push('<rect x="' + x0 + '" y="' + y0 + '" width="' + S(fullW) + '" height="' + S(fullH) + '" fill="#eef2ff" stroke="#a5b4fc" stroke-width="1.5"/>');
    // panels
    lay.panels.forEach(function (p) {
      if (p.kind === 'spine') {
        out.push('<rect x="' + X(p.x) + '" y="' + Y(p.y) + '" width="' + S(p.w) + '" height="' + S(p.h) + '" fill="#c7d2fe" stroke="#4338ca" stroke-width="1.5"/>');
      } else {
        out.push('<rect x="' + X(p.x) + '" y="' + Y(p.y) + '" width="' + S(p.w) + '" height="' + S(p.h) + '" fill="#ffffff" stroke="#94a3b8" stroke-width="1.3"/>');
      }
    });
    // hinge bands (drawn over the cover panels)
    lay.hinges.forEach(function (h) {
      out.push('<rect x="' + X(h.x) + '" y="' + Y(h.y) + '" width="' + S(h.w) + '" height="' + S(h.h) + '" fill="#b45309" fill-opacity="0.22"/>');
    });
    // safe areas
    lay.safe.forEach(function (a) {
      if (a.w > 0 && a.h > 0) out.push('<rect x="' + X(a.x) + '" y="' + Y(a.y) + '" width="' + S(a.w) + '" height="' + S(a.h) + '" fill="none" stroke="#0b7a55" stroke-width="1.3" stroke-dasharray="6 5" opacity="0.85"/>');
    });
    if (lay.spineSafe.w > 0 && lay.spineSafe.h > 0) {
      out.push('<rect x="' + X(lay.spineSafe.x) + '" y="' + Y(lay.spineSafe.y) + '" width="' + S(lay.spineSafe.w) + '" height="' + S(lay.spineSafe.h) + '" fill="#0b7a55" fill-opacity="' + (r.spineTextAllowed ? '0.16' : '0') + '" stroke="#0b7a55" stroke-width="1.2" stroke-dasharray="4 4"/>');
    }
    // fold lines
    lay.folds.forEach(function (f) {
      out.push('<line x1="' + X(f) + '" y1="' + Y(0) + '" x2="' + X(f) + '" y2="' + Y(fullH) + '" stroke="#4338ca" stroke-width="1.1" stroke-dasharray="5 4" opacity="0.9"/>');
    });

    // panel labels
    lay.panels.forEach(function (p) {
      var cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      var pxw = p.w * s;
      if (p.kind === 'spine') {
        if (pxw >= 26) {
          out.push('<text x="' + X(cx) + '" y="' + Y(cy) + '" transform="rotate(-90 ' + X(cx) + ' ' + Y(cy) + ')" text-anchor="middle" dominant-baseline="middle" font-family="Arial, sans-serif" font-size="17" font-weight="700" fill="#312e81" letter-spacing="1">SPINE</text>');
        }
      } else if (pxw >= 120) {
        var nm = p.name.replace(' (board)', '').toUpperCase();
        out.push('<text x="' + X(cx) + '" y="' + Y(cy) + '" text-anchor="middle" dominant-baseline="middle" font-family="Arial, sans-serif" font-size="17" font-weight="700" fill="#64748b" letter-spacing="1.2">' + nm + '</text>');
      }
    });

    // top dim: spine
    var spX1 = x0 + lay.panels[1].x * s, spX2 = spX1 + r.spine * s, dimY = y0 - 30;
    out.push('<line x1="' + spX1.toFixed(2) + '" y1="' + (y0 - 6).toFixed(2) + '" x2="' + spX1.toFixed(2) + '" y2="' + (y0 + 10).toFixed(2) + '" stroke="#344054" stroke-width="1.2"/>');
    out.push('<line x1="' + spX2.toFixed(2) + '" y1="' + (y0 - 6).toFixed(2) + '" x2="' + spX2.toFixed(2) + '" y2="' + (y0 + 10).toFixed(2) + '" stroke="#344054" stroke-width="1.2"/>');
    out.push('<line x1="' + spX1.toFixed(2) + '" y1="' + dimY + '" x2="' + spX2.toFixed(2) + '" y2="' + dimY + '" stroke="#344054" stroke-width="1.6" marker-start="url(#arr)" marker-end="url(#arr)"/>');
    var midSp = (spX1 + spX2) / 2;
    var anchor = midSp < 170 ? 'start' : (midSp > W - 170 ? 'end' : 'middle');
    var tx = midSp < 170 ? Math.max(spX1 - 10, 6) : (midSp > W - 170 ? Math.min(spX2 + 10, W - 6) : midSp);
    out.push('<text x="' + tx.toFixed(2) + '" y="' + (dimY - 12) + '" text-anchor="' + anchor + '" font-family="Arial, sans-serif" font-size="21" font-weight="700" fill="#1e293b">Spine ' + f3(r.spine) + ' in · ' + fMm(r.spine) + ' mm</text>');

    // bottom dim: full width
    var by = y0 + fullH * s + 30;
    out.push('<line x1="' + x0 + '" y1="' + by + '" x2="' + (x0 + fullW * s).toFixed(2) + '" y2="' + by + '" stroke="#344054" stroke-width="1.6" marker-start="url(#arr)" marker-end="url(#arr)"/>');
    out.push('<text x="' + (x0 + fullW * s / 2).toFixed(2) + '" y="' + (by + 27) + '" text-anchor="middle" font-family="Arial, sans-serif" font-size="21" font-weight="700" fill="#1e293b">Full cover ' + f3(fullW) + ' × ' + f3(fullH) + ' in · ' + fMm(fullW) + ' × ' + fMm(fullH) + ' mm</text>');

    // right dim: full height
    var rx = x0 + fullW * s + 20;
    out.push('<line x1="' + rx + '" y1="' + y0 + '" x2="' + rx + '" y2="' + (y0 + fullH * s).toFixed(2) + '" stroke="#344054" stroke-width="1.6" marker-start="url(#arr)" marker-end="url(#arr)"/>');
    out.push('<text x="' + (W - 6) + '" y="28" text-anchor="end" font-family="Arial, sans-serif" font-size="19" font-weight="700" fill="#1e293b">Height ' + fT(fullH) + ' in · ' + fMm(fullH) + ' mm</text>');

    // outer margin label (bleed / wrap)
    var edgeLabel = lay.kind === 'paperback' ? 'Bleed 0.125 in' : 'Wrap ' + f3(lay.wrap) + ' in';
    out.push('<text x="' + (x0 + 6) + '" y="' + (y0 + fullH * s + 16) + '" font-family="Arial, sans-serif" font-size="14" fill="#64748b">' + edgeLabel + '</text>');

    out.push('</svg>');
    return out.join('');
  }

  /* ---------- copy summary ---------- */
  function summaryText(r) {
    var cfg = r.cfg;
    var lines = [];
    lines.push('BOOK SPINE & COVER SPECS — ' + cfg.printer + ' · ' + cfg.binding);
    lines.push('Trim: ' + fT(r.trimW) + ' × ' + fT(r.trimH) + ' in (' + fMm(r.trimW) + ' × ' + fMm(r.trimH) + ' mm)');
    lines.push('Paper: ' + r.paper.name);
    lines.push('Pages: ' + r.pages + (r.pages !== r.rawPages ? ' (rounded up from ' + r.rawPages + ')' : ''));
    lines.push('Spine width: ' + f3(r.spine) + ' in (' + fMm(r.spine) + ' mm · ' + fPx(r.spine) + ' px @ 300 DPI)' + (r.spineNote === 'estimate' ? ' — estimate, confirm with printer template' : ''));
    lines.push('Full cover: ' + fT(r.lay.fullW) + ' × ' + fT(r.lay.fullH) + ' in (' + fMm(r.lay.fullW) + ' × ' + fMm(r.lay.fullH) + ' mm · ' + fPx(r.lay.fullW) + ' × ' + fPx(r.lay.fullH) + ' px @ 300 DPI)');
    if (cfg.kind !== 'paperback') {
      lines.push('Cover board: ' + fT(r.lay.boardW) + ' × ' + fT(r.lay.boardH) + ' in · Wrap ' + fT(cfg.wrap) + ' in · Hinge ' + fT(cfg.hinge) + ' in');
    } else {
      lines.push('Bleed: 0.125 in on every outside edge');
    }
    lines.push(r.spineTextAllowed ? 'Spine text: allowed — ' + cfg.clearanceText : 'Spine text: NOT allowed at this page count — leave the spine blank');
    lines.push('Source: 100412.github.io/book-spine-calculator/ (specs verified 2026-12-19)');
    return lines.join('\n');
  }

  window.SpineCalc = {
    CONFIGS: CONFIGS, TRIMS: TRIMS, calculate: calculate, svgDiagram: svgDiagram, summaryText: summaryText,
    fmt: { f3: f3, fT: fT, f2: f2, fMm: fMm, fPx: fPx, toMm: toMm }
  };
})();
