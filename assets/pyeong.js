/* Korean Pyeong ↔ m² / sq ft Calculator — data & engine (ToolShelf tool #7)
   Sources verified 2026-12-22:
   - KRISS (Korea Research Institute of Standards and Science), SI introduction — "단위와 환산":
     pyeong (坪) = the area of a square 6 ja on a side; 1 pyeong = 400/121 m² = 3.3057851 m²
     (1 ja = 10/33 m = 30.303… cm → (6 × 10/33)² = 400/121 m²).
   - Korea Agency for Technology and Standards (KATS), legal units FAQ (법정단위 FAQ):
     m² is the legal unit for area; pyeong is a non-legal unit; 1 pyeong ≈ 3.3058 m².
     1 m² = 0.3025 pyeong exactly (121/400).
   - International foot: 1 ft = 0.3048 m exactly → 1 sq ft = 0.09290304 m², 1 m² = 10.7639104167 sq ft.
   - Ministry of Land, Infrastructure and Transport (국토교통부) area explainer & 2021 pre-sale card news:
     exclusive (전용) = inside the household; residential common + exclusive = supply (공급);
     other common + supply = contract (계약); balconies are service area and not counted in any of them.
     Typical apartment exclusive ratio 70–80%; officetels 30–40%.
   - KB Real Estate / MOLIT / news: an 84 m² exclusive flat (~25.4 pyeong) is called a 34-pyeong type
     because its supply area is about 112 m² (~34 pyeong).
*/
(function () {
  'use strict';

  var M2_PER_PYEONG = 400 / 121;          /* 3.305785123966942 — exact */
  var PYEONG_PER_M2 = 121 / 400;          /* 0.3025 — exact */
  var M2_PER_SQFT = 0.09290304;           /* 0.3048² — exact */
  var SQFT_PER_M2 = 1 / M2_PER_SQFT;      /* 10.763910416709722 */
  var SQFT_PER_PYEONG = M2_PER_PYEONG * SQFT_PER_M2; /* 35.583174931… */

  var UNIT_LABEL = { m2: 'm²', pyeong: 'pyeong', sqft: 'sq ft' };

  var AREA_PRESETS = [
    { v: 1, u: 'pyeong', label: '1 pyeong — 3.31 m² (35.6 sq ft)' },
    { v: 10, u: 'pyeong', label: '10 pyeong — 33.06 m² (355.8 sq ft) · small studio' },
    { v: 18, u: 'pyeong', label: '18 pyeong — 59.50 m² (640.5 sq ft)' },
    { v: 24, u: 'pyeong', label: '24 pyeong — 79.34 m² (854.0 sq ft) · 59 m²-type supply' },
    { v: 34, u: 'pyeong', label: '34 pyeong — 112.40 m² (1,209.8 sq ft) · 84 m²-type supply' },
    { v: 40, u: 'pyeong', label: '40 pyeong — 132.23 m² (1,423.3 sq ft)' },
    { v: 59, u: 'm2', label: '59 m² — 17.85 pyeong (635.1 sq ft)' },
    { v: 84, u: 'm2', label: '84 m² — 25.41 pyeong (904.2 sq ft) · national size' },
    { v: 99, u: 'm2', label: '99 m² — 29.95 pyeong (1,065.6 sq ft)' },
    { v: 110, u: 'm2', label: '110 m² — 33.28 pyeong (1,184.0 sq ft)' },
    { v: 1000, u: 'sqft', label: '1,000 sq ft — 92.90 m² (28.10 pyeong)' }
  ];

  var PRICE_PRESETS = [
    { manwon: 50000, label: '5억 (₩500,000,000)' },
    { manwon: 100000, label: '10억 (₩1,000,000,000)' },
    { manwon: 150000, label: '15억 (₩1,500,000,000)' },
    { manwon: 200000, label: '20억 (₩2,000,000,000)' }
  ];

  var DEFAULTS = {
    value: 84, unit: 'm2', basis: 'exclusive', ratio: 75, other: 0,
    priceManwon: 100000, priceBasis: 'supply'
  };

  /* ---------- helpers ---------- */
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function trimNum(v, d) {
    if (!isNum(v)) return '—';
    var m = Math.pow(10, d === undefined ? 2 : d);
    var r = Math.round(v * m) / m;
    var s = String(r);
    if (s.indexOf('e') >= 0) return s;
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var parts = s.split('.');
    var intp = parts[0], out = '';
    while (intp.length > 3) { out = ',' + intp.slice(-3) + out; intp = intp.slice(0, -3); }
    return (neg ? '-' : '') + intp + out + (parts[1] ? '.' + parts[1] : '');
  }
  function fmtInt(n) {
    if (!isNum(n)) return '—';
    var r = Math.round(n);
    var s = String(Math.abs(r));
    var out = '';
    while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (r < 0 ? '-' : '') + s + out;
  }
  function fmtWon(n) { return '₩' + fmtInt(n); }
  function eokLabel(manwon) {
    if (!isNum(manwon)) return '—';
    var eok = Math.floor(manwon / 10000);
    var rest = Math.round(manwon % 10000);
    if (eok > 0 && rest > 0) return eok + '억 ' + fmtInt(rest) + '만';
    if (eok > 0) return eok + '억';
    return fmtInt(rest) + '만';
  }
  function parsePriceManwon(text) {
    var t = String(text === undefined || text === null ? '' : text).trim().toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ');
    if (!t) return NaN;
    var eok = 0, man = 0, found = false;
    var mEok = t.match(/([0-9]+(?:\.[0-9]+)?)\s*억/);
    if (mEok) { eok = parseFloat(mEok[1]); t = t.replace(mEok[0], ' '); found = true; }
    var mMan = t.match(/([0-9]+(?:\.[0-9]+)?)\s*(만원|만)?/);
    if (mMan && mMan[1] !== '') { man = parseFloat(mMan[1]); found = true; }
    if (!found) return NaN;
    return eok * 10000 + man;
  }

  function toM2(value, unit) {
    if (unit === 'pyeong') return value * M2_PER_PYEONG;
    if (unit === 'sqft') return value * M2_PER_SQFT;
    return value;
  }
  function fromM2(m2, unit) {
    if (unit === 'pyeong') return m2 * PYEONG_PER_M2;
    if (unit === 'sqft') return m2 * SQFT_PER_M2;
    return m2;
  }
  function m2ToPyeong(m2) { return m2 * PYEONG_PER_M2; }
  function m2ToSqft(m2) { return m2 * SQFT_PER_M2; }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    input = input || {};
    var unit = input.unit === 'pyeong' || input.unit === 'sqft' ? input.unit : 'm2';
    var basis = ['exclusive', 'supply', 'contract', 'none'].indexOf(input.basis) >= 0 ? input.basis : 'exclusive';
    var value = Number(input.value);
    var ratio = Number(input.ratio);
    var other = isNum(Number(input.other)) ? Number(input.other) : 0;
    var priceManwon = Number(input.priceManwon);
    var priceBasis = ['exclusive', 'supply', 'contract'].indexOf(input.priceBasis) >= 0 ? input.priceBasis : 'supply';

    if (!isNum(value) || value <= 0) return { error: 'Enter an area greater than 0.' };
    var areaM2 = toM2(value, unit);
    if (areaM2 > 500000) return { error: 'That is over 500,000 m² (about 151,000 pyeong) — enter a smaller area.' };

    if (basis !== 'none') {
      if (!isNum(ratio) || ratio <= 0 || ratio > 100) return { error: 'Exclusive ratio must be greater than 0 and at most 100% (apartments are usually 70–80%, officetels 30–40%).' };
      if (!isNum(other) || other < 0) return { error: 'Other common area must be 0 or greater.' };
      if (basis === 'contract' && other >= areaM2) return { error: 'Other common area must be smaller than the contract area you entered.' };
    }
    if (!isNum(priceManwon) || priceManwon < 0) return { error: 'Enter a price of 0 or more in 만원 (10,000 KRW units).' };

    var excl = NaN, supply = NaN, contract = NaN;
    if (basis === 'exclusive') {
      excl = areaM2;
      supply = areaM2 * 100 / ratio;
      contract = supply + other;
    } else if (basis === 'supply') {
      supply = areaM2;
      excl = areaM2 * ratio / 100;
      contract = supply + other;
    } else if (basis === 'contract') {
      contract = areaM2;
      supply = Math.max(0, contract - other);
      excl = supply * ratio / 100;
    }

    var breakdown = basis !== 'none';
    var pyeong = {
      input: areaM2 * PYEONG_PER_M2,
      exclusive: breakdown ? excl * PYEONG_PER_M2 : NaN,
      supply: breakdown ? supply * PYEONG_PER_M2 : NaN,
      contract: breakdown ? contract * PYEONG_PER_M2 : NaN
    };
    var sqft = {
      input: areaM2 * SQFT_PER_M2,
      exclusive: breakdown ? excl * SQFT_PER_M2 : NaN,
      supply: breakdown ? supply * SQFT_PER_M2 : NaN,
      contract: breakdown ? contract * SQFT_PER_M2 : NaN
    };

    /* price figures */
    var priceKRW = priceManwon * 10000;
    var price = null;
    if (priceKRW > 0 && breakdown) {
      function pp(m2) { return priceKRW / (m2 * PYEONG_PER_M2); }
      price = {
        krw: priceKRW,
        manwon: priceManwon,
        perPyeong: { exclusive: pp(excl), supply: pp(supply), contract: pp(contract) },
        perM2: { exclusive: priceKRW / excl, supply: priceKRW / supply, contract: priceKRW / contract },
        perSqft: { exclusive: priceKRW / (excl * SQFT_PER_M2), supply: priceKRW / (supply * SQFT_PER_M2), contract: priceKRW / (contract * SQFT_PER_M2) },
        chosenBasis: priceBasis,
        chosenPerPyeong: pp(priceBasis === 'exclusive' ? excl : priceBasis === 'contract' ? contract : supply),
        chosenPerM2: priceKRW / (priceBasis === 'exclusive' ? excl : priceBasis === 'contract' ? contract : supply),
        chosenPerSqft: priceKRW / ((priceBasis === 'exclusive' ? excl : priceBasis === 'contract' ? contract : supply) * SQFT_PER_M2)
      };
    }

    /* comparison cards */
    var cards = [];
    if (breakdown) {
      cards.push({
        key: 'exclusive', name: 'Exclusive', ko: '전용면적', active: basis === 'exclusive',
        m2: excl, pyeong: pyeong.exclusive, sqft: sqft.exclusive,
        note: 'Inside your door — room to room, excluding walls and balconies'
      });
      cards.push({
        key: 'supply', name: 'Supply', ko: '공급면적', active: basis === 'supply',
        m2: supply, pyeong: pyeong.supply, sqft: sqft.supply,
        note: 'Exclusive + residential common (stairs, corridors, lift) — the “pyeong type”'
      });
      cards.push({
        key: 'contract', name: 'Contract', ko: '계약면적', active: basis === 'contract',
        m2: contract, pyeong: pyeong.contract, sqft: sqft.contract,
        note: other === 0 ? 'Supply + other common (0 here — contract = supply)' : 'Supply + other common (parking, management office, community rooms)'
      });
    }

    /* notices */
    var notices = [];
    if (!breakdown) {
      notices.push({ level: 'info', code: 'basis-none', text: 'You are converting the number only. Choose what the area describes — exclusive (전용), supply (공급) or contract (계약) — to see the full breakdown.' });
    } else {
      if (ratio < 50 || ratio > 90) {
        notices.push({ level: 'warn', code: 'ratio-unusual', text: 'An exclusive ratio of ' + trimNum(ratio, 1) + '% is outside the usual apartment range (70–80%). Officetels are often 30–40%. Check the listing or the building register before comparing.' });
      }
      if (basis === 'exclusive') {
        notices.push({ level: 'ok', code: 'input-exclusive', text: 'Exclusive ' + trimNum(pyeong.exclusive, 2) + ' pyeong → supply ' + trimNum(pyeong.supply, 2) + ' pyeong at a ' + trimNum(ratio, 1) + '% exclusive ratio. That is why a ' + trimNum(excl, 1) + ' m² flat is sold as roughly a ' + Math.round(pyeong.supply) + '-pyeong type.' });
      } else if (basis === 'supply') {
        notices.push({ level: 'info', code: 'input-supply', text: 'Supply area is not your floor area: the exclusive area is ' + trimNum(excl, 1) + ' m² (' + trimNum(pyeong.exclusive, 2) + ' pyeong) at a ' + trimNum(ratio, 1) + '% exclusive ratio.' });
      } else if (basis === 'contract') {
        notices.push({ level: 'info', code: 'input-contract', text: 'Contract area includes other common areas (parking, management office) on top of supply. At a ' + trimNum(ratio, 1) + '% exclusive ratio the supply area is ' + trimNum(supply, 1) + ' m² (' + trimNum(pyeong.supply, 2) + ' pyeong) and the exclusive area ' + trimNum(excl, 1) + ' m² (' + trimNum(pyeong.exclusive, 2) + ' pyeong).' });
        if (other === 0) {
          notices.push({ level: 'info', code: 'other-zero', text: 'You left “other common area” at 0, so contract area equals supply area here. Enter the other common area to split them.' });
        }
      }
      if (basis !== 'contract' && other > 0) {
        notices.push({ level: 'info', code: 'other-added', text: 'Other common area ' + trimNum(other, 1) + ' m² is added to supply to get the contract area (' + trimNum(contract, 1) + ' m²).' });
      }
    }
    notices.push({ level: 'info', code: 'pyeong-legal', text: 'Pyeong is not a legal unit in Korea. Contracts and official listings state m²; 1 pyeong is exactly 400/121 m² (3.305785… m²), not 3.3 m².' });

    if (price) {
      notices.push({
        level: 'info', code: 'price',
        text: 'At ' + fmtWon(price.krw) + ' (' + eokLabel(price.manwon) + '), the price is ' + fmtWon(price.perPyeong[priceBasis]) + ' per pyeong on the ' + priceBasis + ' area (' + trimNum(pyeong[priceBasis], 2) + ' pyeong) — or ' + fmtWon(price.perPyeong.supply) + ' per supply pyeong and ' + fmtWon(price.perPyeong.exclusive) + ' per exclusive pyeong.'
      });
      if (priceBasis === 'supply') {
        notices.push({ level: 'info', code: 'price-basis', text: 'Korean listings usually quote price per pyeong on the supply (공급) area. For usable floor space, the exclusive-basis figure (' + fmtWon(price.perPyeong.exclusive) + ' / pyeong) is the honest comparison.' });
      } else if (priceBasis === 'exclusive') {
        notices.push({ level: 'info', code: 'price-basis', text: 'You are reading price on the exclusive (전용) area. Korean ads usually quote the supply area, which makes the per-pyeong number smaller (' + fmtWon(price.perPyeong.supply) + ' / pyeong).' });
      }
    } else {
      notices.push({ level: 'info', code: 'price-empty', text: 'Enter a price (in 만원, or as “12억 5000”) to see the price per pyeong, per m² and per sq ft.' });
    }
    if (unit === 'pyeong') {
      notices.push({ level: 'info', code: 'pyeong-entered', text: 'You entered pyeong: ' + trimNum(value, 2) + ' pyeong = ' + trimNum(areaM2, 2) + ' m² (using 3.3 would give ' + trimNum(value * 3.3, 2) + ' m² — off by ' + trimNum(Math.abs(areaM2 - value * 3.3), 2) + ' m²).' });
    }

    var title = trimNum(value, 2) + ' ' + UNIT_LABEL[unit] + ' = ' + trimNum(pyeong.input, 2) + ' pyeong = ' + trimNum(areaM2, 2) + ' m² = ' + trimNum(sqft.input, 1) + ' sq ft';

    return {
      value: value, unit: unit, basis: basis, ratio: ratio, other: other,
      areaM2: areaM2, pyeong: pyeong, sqft: sqft,
      exclM2: excl, supplyM2: supply, contractM2: contract,
      breakdown: breakdown, cards: cards, price: price, priceBasis: priceBasis,
      notices: notices, title: title
    };
  }

  /* ---------- copy summary ---------- */
  function summaryText(r) {
    var L = [];
    L.push('KOREAN PYEONG CONVERTER — ToolShelf');
    L.push(trimNum(r.value, 2) + ' ' + UNIT_LABEL[r.unit] + '  =  ' + trimNum(r.pyeong.input, 2) + ' pyeong  =  ' + trimNum(r.areaM2, 2) + ' m²  =  ' + trimNum(r.sqft.input, 1) + ' sq ft');
    L.push('Factors: 1 pyeong = 400/121 m² = 3.305785 m² = 35.583175 sq ft · 1 m² = 0.3025 pyeong = 10.763910 sq ft');
    if (r.breakdown) {
      L.push('Exclusive ratio: ' + trimNum(r.ratio, 1) + '%');
      L.push('Exclusive (전용): ' + trimNum(r.pyeong.exclusive, 2) + ' pyeong · ' + trimNum(r.exclM2, 1) + ' m² · ' + trimNum(r.sqft.exclusive, 0) + ' sq ft');
      L.push('Supply (공급): ' + trimNum(r.pyeong.supply, 2) + ' pyeong · ' + trimNum(r.supplyM2, 1) + ' m² · ' + trimNum(r.sqft.supply, 0) + ' sq ft');
      L.push('Contract (계약): ' + trimNum(r.pyeong.contract, 2) + ' pyeong · ' + trimNum(r.contractM2, 1) + ' m² · ' + trimNum(r.sqft.contract, 0) + ' sq ft');
    }
    if (r.price) {
      L.push('Price: ' + fmtWon(r.price.krw) + ' (' + eokLabel(r.price.manwon) + ')');
      L.push('Price per pyeong — exclusive ' + fmtWon(r.price.perPyeong.exclusive) + ' · supply ' + fmtWon(r.price.perPyeong.supply) + ' · contract ' + fmtWon(r.price.perPyeong.contract));
      L.push('Price per m² (' + r.priceBasis + ') ' + fmtWon(r.price.chosenPerM2) + ' · per sq ft ' + fmtWon(r.price.chosenPerSqft));
    }
    L.push('Source: 100412.github.io/pyeong-calculator/ (sources verified 2026-12-22)');
    return L.join('\n');
  }

  /* ---------- inline SVG diagram ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function svgDiagram(r) {
    var VW = 1000, VH = 520;
    var out = [];
    out.push('<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="' + esc('Area diagram: ' + r.title + '. Nested exclusive, supply and contract areas and the split of supply area.') + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">');
    out.push('<defs>');
    out.push('<linearGradient id="pgExcl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f4bd8" stop-opacity="0.85"/><stop offset="1" stop-color="#4d63e6" stop-opacity="0.85"/></linearGradient>');
    out.push('</defs>');
    out.push('<rect x="0" y="0" width="' + VW + '" height="' + VH + '" fill="#ffffff"/>');
    out.push('<text x="24" y="30" font-size="18" font-weight="700" fill="#1e293b">' + esc(r.title) + '</text>');
    out.push('<text x="976" y="30" text-anchor="end" font-size="13.5" fill="#475467">1 pyeong = 3.305785 m² = 35.583 sq ft</text>');

    if (r.breakdown) {
      /* ----- left: nested areas to scale ----- */
      var cx = 270, cy = 292, maxSide = 300;
      var sSupply = Math.sqrt(r.supplyM2);
      var sExcl = Math.sqrt(r.exclM2);
      var sCont = Math.sqrt(r.contractM2);
      var pxPerRoot = maxSide / Math.max(sCont, 1e-9);
      var wCont = sCont * pxPerRoot, wSupply = sSupply * pxPerRoot, wExcl = sExcl * pxPerRoot;

      function rect(w, fill, stroke, dash) {
        out.push('<rect x="' + (cx - w / 2).toFixed(1) + '" y="' + (cy - w / 2).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + w.toFixed(1) + '" rx="8" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6"' + (dash ? ' stroke-dasharray="6 5"' : '') + '/>');
      }
      var hasOther = r.other > 0.05;
      if (hasOther) {
        rect(wCont, '#eef1f7', '#98a2b3', true);
      }
      rect(wSupply, '#c7d2fe', '#2f4bd8', false);
      rect(wExcl, 'url(#pgExcl)', '#1e35a8', false);

      if (hasOther) {
        out.push('<text x="' + (cx - wCont / 2).toFixed(1) + '" y="' + (cy - wCont / 2 - 8).toFixed(1) + '" font-size="12.5" font-weight="700" fill="#475467">' + esc('CONTRACT ' + trimNum(r.pyeong.contract, 2) + ' pyeong · ' + trimNum(r.contractM2, 1) + ' m²') + '</text>');
        out.push('<text x="' + (cx - wSupply / 2 + 8).toFixed(1) + '" y="' + (cy - wSupply / 2 + 14).toFixed(1) + '" font-size="12.5" font-weight="700" fill="#1e35a8">' + esc('SUPPLY ' + trimNum(r.pyeong.supply, 2) + ' pyeong · ' + trimNum(r.supplyM2, 1) + ' m²') + '</text>');
      } else {
        out.push('<text x="' + (cx - wSupply / 2 + 8).toFixed(1) + '" y="' + (cy - wSupply / 2 + 14).toFixed(1) + '" font-size="12.5" font-weight="700" fill="#1e35a8">' + esc('SUPPLY = CONTRACT ' + trimNum(r.pyeong.supply, 2) + ' pyeong · ' + trimNum(r.supplyM2, 1) + ' m²') + '</text>');
      }
      out.push('<text x="' + cx + '" y="' + (cy - 4).toFixed(1) + '" text-anchor="middle" font-size="15" font-weight="800" fill="#ffffff" style="paint-order:stroke;stroke:#1e35a8;stroke-width:3px">EXCLUSIVE</text>');
      out.push('<text x="' + cx + '" y="' + (cy + 17).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff" style="paint-order:stroke;stroke:#1e35a8;stroke-width:3px">' + esc(trimNum(r.pyeong.exclusive, 2) + ' pyeong · ' + trimNum(r.exclM2, 1) + ' m²') + '</text>');
      out.push('<text x="24" y="500" font-size="12.5" fill="#667085">' + esc('Nested squares drawn to area scale. Exclusive ratio = exclusive ÷ supply = ' + trimNum(r.ratio, 1) + '%.') + '</text>');

      /* ----- right: supply split (exclusive + residential common + other common) ----- */
      var bx = 560, by = 118, bw = 400, bh = 56;
      var total = r.contractM2 > 0 ? r.contractM2 : 1;
      var wEx = Math.max(2, bw * r.exclM2 / total);
      var wRes = Math.max(0, bw * (r.supplyM2 - r.exclM2) / total);
      var wOther = Math.max(0, bw * r.other / total);
      out.push('<text x="' + bx + '" y="' + (by - 22) + '" font-size="14" font-weight="700" fill="#1e293b">HOW THE ' + esc(trimNum(r.pyeong.contract, 1)) + '-PYEONG CONTRACT AREA SPLITS</text>');
      out.push('<rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="' + bh + '" rx="8" fill="#f1f3f9" stroke="#d0d5dd"/>');
      out.push('<rect x="' + bx + '" y="' + by + '" width="' + wEx.toFixed(1) + '" height="' + bh + '" rx="8" fill="#2f4bd8"/>');
      out.push('<rect x="' + (bx + wEx).toFixed(1) + '" y="' + by + '" width="' + wRes.toFixed(1) + '" height="' + bh + '" fill="#a5b4fc"/>');
      if (wOther > 0) out.push('<rect x="' + (bx + wEx + wRes).toFixed(1) + '" y="' + by + '" width="' + wOther.toFixed(1) + '" height="' + bh + '" rx="8" fill="#cbd5e1"/>');

      out.push('<text x="' + bx + '" y="' + (by + bh + 24) + '" font-size="12.5" font-weight="700" fill="#1e35a8">■ Exclusive ' + esc(trimNum(r.exclM2, 1) + ' m² (' + trimNum(r.pyeong.exclusive, 2) + ' pyeong)') + '</text>');
      out.push('<text x="' + bx + '" y="' + (by + bh + 46) + '" font-size="12.5" fill="#475467">■ Residential common ' + esc(trimNum(Math.max(0, r.supplyM2 - r.exclM2), 1) + ' m² (' + trimNum(Math.max(0, r.pyeong.supply - r.pyeong.exclusive), 2) + ' pyeong)') + '</text>');
      out.push('<text x="' + bx + '" y="' + (by + bh + 68) + '" font-size="12.5" fill="#475467">■ Other common ' + esc(trimNum(r.other, 1) + ' m² (' + trimNum(r.other * PYEONG_PER_M2, 2) + ' pyeong)') + '</text>');

      /* mini bar chart of typical sizes (exclusive vs supply at this ratio) */
      var types = [
        { name: '59 m²', excl: 59 }, { name: '74 m²', excl: 74 }, { name: '84 m²', excl: 84 }, { name: '101 m²', excl: 101 }, { name: '114 m²', excl: 114 }
      ];
      var gx = 548, gy = 312, rowH = 30;
      out.push('<text x="' + gx + '" y="' + (gy - 12) + '" font-size="12.5" font-weight="700" fill="#1e293b">TYPICAL FLAT SIZES — EXCLUSIVE (dark) vs SUPPLY AT ' + esc(trimNum(r.ratio, 0)) + '% (light)</text>');
      var maxSup = 0;
      types.forEach(function (t) { var sup = t.excl * 100 / r.ratio; if (sup > maxSup) maxSup = sup; });
      var barW = 252;
      types.forEach(function (t, i) {
        var yy = gy + i * rowH;
        var ex = t.excl, sup = t.excl * 100 / r.ratio;
        var wE = barW * ex / maxSup, wS = barW * sup / maxSup;
        out.push('<text x="' + gx + '" y="' + (yy + 13) + '" font-size="11.5" fill="#475467">' + esc(t.name) + '</text>');
        out.push('<rect x="' + (gx + 52) + '" y="' + yy + '" width="' + wS.toFixed(1) + '" height="14" rx="3" fill="#c7d2fe"/>');
        out.push('<rect x="' + (gx + 52) + '" y="' + yy + '" width="' + wE.toFixed(1) + '" height="14" rx="3" fill="#2f4bd8"/>');
        out.push('<text x="' + (gx + 52 + barW + 8) + '" y="' + (yy + 12) + '" font-size="11" fill="#475467">' + esc(trimNum(ex * PYEONG_PER_M2, 1) + ' → ' + trimNum(sup * PYEONG_PER_M2, 1) + ' pyeong') + '</text>');
      });
    } else {
      /* ----- no breakdown: 1 pyeong square with a 1 m grid ----- */
      var side = 220; /* px for 1.8182 m */
      var x0 = 120, y0 = 120;
      out.push('<rect x="' + x0 + '" y="' + y0 + '" width="' + side + '" height="' + side + '" fill="#eef1ff" stroke="#2f4bd8" stroke-width="2"/>');
      /* 1 m grid: 1.8182 m side → 1 m = side/1.8182 px */
      var mPx = side / Math.sqrt(M2_PER_PYEONG);
      out.push('<line x1="' + (x0 + mPx) + '" y1="' + y0 + '" x2="' + (x0 + mPx) + '" y2="' + (y0 + side) + '" stroke="#98a2b3" stroke-width="1" stroke-dasharray="4 4"/>');
      out.push('<line x1="' + x0 + '" y1="' + (y0 + mPx) + '" x2="' + (x0 + side) + '" y2="' + (y0 + mPx) + '" stroke="#98a2b3" stroke-width="1" stroke-dasharray="4 4"/>');
      out.push('<text x="' + (x0 + side / 2) + '" y="' + (y0 + side / 2 - 6) + '" text-anchor="middle" font-size="22" font-weight="800" fill="#1e35a8">1 pyeong</text>');
      out.push('<text x="' + (x0 + side / 2) + '" y="' + (y0 + side / 2 + 20) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#1e35a8">1.818 m × 1.818 m = 3.305785 m²</text>');
      out.push('<text x="' + (x0 + mPx / 2) + '" y="' + (y0 + mPx / 2 + 4) + '" text-anchor="middle" font-size="11" fill="#667085">1 m</text>');
      out.push('<text x="24" y="500" font-size="12.5" fill="#667085">' + esc('One pyeong is the area of a square 6 ja on a side (1 ja = 10/33 m). 1 m² = 0.3025 pyeong; 1 pyeong = 35.583 sq ft.') + '</text>');
      out.push('<text x="520" y="150" font-size="15" font-weight="700" fill="#1e293b">' + esc('Your number: ' + trimNum(r.value, 2) + ' ' + UNIT_LABEL[r.unit]) + '</text>');
      out.push('<text x="520" y="184" font-size="28" font-weight="800" fill="#2f4bd8">' + esc(trimNum(r.pyeong.input, 2) + ' pyeong') + '</text>');
      out.push('<text x="520" y="218" font-size="16" fill="#475467">' + esc(trimNum(r.areaM2, 2) + ' m² · ' + trimNum(r.sqft.input, 1) + ' sq ft') + '</text>');
    }
    out.push('</svg>');
    return out.join('');
  }

  window.Pyeong = {
    M2_PER_PYEONG: M2_PER_PYEONG, PYEONG_PER_M2: PYEONG_PER_M2,
    M2_PER_SQFT: M2_PER_SQFT, SQFT_PER_M2: SQFT_PER_M2, SQFT_PER_PYEONG: SQFT_PER_PYEONG,
    AREA_PRESETS: AREA_PRESETS, PRICE_PRESETS: PRICE_PRESETS, DEFAULTS: DEFAULTS,
    UNIT_LABEL: UNIT_LABEL,
    calculate: calculate, summaryText: summaryText, svgDiagram: svgDiagram,
    toM2: toM2, fromM2: fromM2, parsePriceManwon: parsePriceManwon,
    fmt: { trimNum: trimNum, fmtInt: fmtInt, fmtWon: fmtWon, eokLabel: eokLabel, isNum: isNum }
  };
})();
