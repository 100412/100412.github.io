/* Model Rocket Parachute Size Calculator — data & engine (ToolShelf tool #5)
   Sources verified 2026-12-21:
   - The Rocketmime — Parachute Descent Calculations (rocketmime.com/rockets/descent.html, 2008):
     F_D = 1/2 rho Cd A v^2; at steady descent A = 2 m g / (rho Cd v^2);
     D = sqrt(8 m g / (pi rho Cd v^2)); Cd = 0.75 for a parasheet (flat sheet, Estes style),
     1.5 for a true dome-shaped chute; worked example: Estes Big Bertha 62.3 g, Cd 0.75, 3 m/s -> 17 in (kit has 18 in).
   - NAR eRocketeer, September 2025 — Steve Lubliner, NAR Safety Committee Chairman, "Model Rocket Parachute Sizing":
     no NAR-mandated chute size; 1 oz per 44 sq in is a rule of thumb (about 13 ft/s at Cd 1.0, sea level);
     acceptable final descent rate for model rockets is generally 15 ft/s or less; hot temperatures and high
     altitudes reduce air density and increase descent rate; Fruity Chutes states Cd 1.5-1.6 for semi-ellipsoid canopies.
   - RocketPy docs (NASA SP-8066 typical values): Cd 1.4 hemispherical, 0.75 flat circular, 1.5 extended-skirt.
   - Rocketry Forum recovery calculator: flat sheet / parasheet Cd ~0.75, cruciform ~0.8, domed / elliptical / toroidal ~1.5.
   - Mountain Man Rockets — Parachute Drag Coefficient Master List (26 makers): Aeotech/Apogee/ASP/Estes/Custom/
     Madcow/Rocketarium flat nylon 0.75; Dragon hemispherical 1.47; Fruity Chutes elliptical 1.60,
     hemispherical 1.50; ASP X-form ~0.62; Spherachutes modified cruciform 0.61; parabolic cupped 0.45.
   - Rocketry Forum threads: 15 ft/s typical hard-surface target, ~20 ft/s acceptable on grass; 13 ft/s for
     dry lakebed / playa; drogue descent ~60-80 ft/s, main under 20 ft/s.
   - Rule of thumb table (info-central.rocketlabdelta.com, Dean Roth): 15 ft/s circular chute
     d(in) = sqrt(weight_lb * 0.454) * 39.6; X-form * 51.5 (5 lb rocket -> 60 in / 78 in).
   - ISA standard atmosphere for air density: T = 288.15 - 0.0065 h (K), p = 101325 (T/288.15)^5.25588,
     rho = p / (287.05 T); at sea level 15 C = 1.225 kg/m3.
*/
(function () {
  'use strict';

  var G = 9.80665;
  var R_AIR = 287.05;
  var MM_PER_IN = 25.4;
  var FT_PER_M = 3.280839895;
  var MPS_PER_FPS = 0.3048;
  var G_PER_OZ = 28.349523125;

  /* Standard commercial model-rocket parachute diameters (inches), 6" to 120" */
  var STD_IN = [6, 8, 9, 10, 12, 15, 18, 21, 24, 30, 36, 42, 48, 54, 60, 72, 84, 96, 120];

  var CD_PRESETS = [
    { value: 0.75, label: 'Flat sheet / parasheet — Cd 0.75 (Estes, Apogee, Aerotech)' },
    { value: 1.4, label: 'Hemispherical / domed — Cd 1.40 (NASA SP-8066)' },
    { value: 1.6, label: 'Elliptical / semi-ellipsoid — Cd 1.60 (Fruity Chutes)' },
    { value: 0.62, label: 'X-form / cruciform — Cd 0.62 (ASP)' },
    { value: 'custom', label: 'Custom Cd — type your own' }
  ];

  var SURFACES = [
    { id: 'asphalt', label: 'Hard surface — asphalt, packed dirt, dry lakebed (11 ft/s)', fps: 11 },
    { id: 'mixed', label: 'Mixed / typical — short grass, gravel, frozen field (15 ft/s)', fps: 15 },
    { id: 'grass', label: 'Soft grass or snow (20 ft/s)', fps: 20 },
    { id: 'drogue', label: 'Drogue (apogee) chute (70 ft/s)', fps: 70 },
    { id: 'custom', label: 'Custom target speed', fps: null }
  ];

  var DEFAULTS = {
    massG: 100,
    unitMass: 'g',        /* g | oz */
    fps: 15,
    unitSpeed: 'fps',     /* fps | mps */
    cd: 0.75,
    surface: 'mixed',
    altM: 0,
    unitAlt: 'm',         /* m | ft */
    tempC: 15,
    unitTemp: 'c',        /* c | f */
    chuteIn: 15,
    unitChute: 'in',      /* in | cm */
    windMps: 2.2352,      /* 5 mph */
    unitWind: 'mph',      /* mph | kmh | mps */
    deployM: 152.4,       /* 500 ft: typical single-deployment apogee of a mid-power rocket */
    unitDeploy: 'ft'      /* ft | m */
  };

  /* ---------- helpers ---------- */
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function trimNum(v, d) {
    var m = Math.pow(10, d === undefined ? 2 : d);
    return String(Math.round(v * m) / m);
  }
  function fmt(v, d) {
    if (!isNum(v)) return '—';
    return v.toFixed(d === undefined ? 1 : d);
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* Standard atmosphere air density (kg/m3) from field elevation (m) and air temperature (C):
     ISA pressure and temperature at the field elevation, then the density corrected for the actual
     temperature at that pressure (rho = rho_ISA x T_ISA / T_actual). Sea level 15 C = 1.225 kg/m3. */
  function airDensity(altM, tempC) {
    var h = isNum(altM) ? clamp(altM, -500, 11000) : 0;
    var tC = isNum(tempC) ? tempC : 15;
    var Tisa = 288.15 - 0.0065 * h;
    var p = 101325 * Math.pow(Tisa / 288.15, 5.25588);
    var rhoIsa = p / (R_AIR * Tisa);
    var T = Math.max(180, Tisa + (tC - 15));
    return rhoIsa * (Tisa / T);
  }

  /* Required canopy diameter (m) for a steady descent at v (m/s) */
  function chuteDiameterM(massKg, vMps, rho, cd) {
    return Math.sqrt((8 * massKg * G) / (Math.PI * rho * cd * vMps * vMps));
  }
  /* Steady descent speed (m/s) for a canopy of diameter D (m) */
  function descentSpeedMps(massKg, Dm, rho, cd) {
    return Math.sqrt((8 * massKg * G) / (Math.PI * rho * cd * Dm * Dm));
  }

  function nextStandardIn(dIn) {
    for (var i = 0; i < STD_IN.length; i++) {
      if (STD_IN[i] >= dIn - 1e-9) return STD_IN[i];
    }
    return null;
  }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    input = input || {};
    var massG = Number(input.massG);
    var vFps = Number(input.fps);
    var cd = Number(input.cd);
    var altM = Number(input.altM);
    var tempC = Number(input.tempC);
    var chuteIn = Number(input.chuteIn);
    var windMps = Number(input.windMps);
    var deployM = Number(input.deployM);

    if (!isNum(massG) || massG <= 0) return { error: 'Enter the rocket weight (with motor and recovery) — greater than 0 g.' };
    if (massG < 2 || massG > 20000) return { error: 'This calculator handles rockets from 2 g to 20,000 g (44 lb).' };
    if (!isNum(vFps) || vFps <= 0.5) return { error: 'Enter a target landing speed — greater than 0.5 ft/s.' };
    if (vFps > 200) return { error: 'Target landing speed must be 200 ft/s or less (drogue chutes are usually 60–80 ft/s).' };
    if (!isNum(cd) || cd <= 0.1 || cd > 3) return { error: 'Drag coefficient (Cd) must be between 0.1 and 3.' };
    if (!isNum(altM) || altM < -500 || altM > 6000) return { error: 'Field elevation must be between 0 and 6,000 m (20,000 ft).' };
    if (!isNum(tempC) || tempC < -40 || tempC > 55) return { error: 'Air temperature must be between −40 °C and 55 °C.' };
    if (!isNum(windMps) || windMps < 0 || windMps > 40) return { error: 'Wind speed must be between 0 and 40 m/s.' };
    if (!isNum(deployM) || deployM <= 0) return { error: 'Enter the chute deployment height above ground (greater than 0).' };

    var massKg = massG / 1000;
    var vMps = vFps * MPS_PER_FPS;
    var rho = airDensity(altM, tempC);
    var Dm = chuteDiameterM(massKg, vMps, rho, cd);
    var DIn = Dm * 1000 / MM_PER_IN;
    var DCm = Dm * 100;
    var areaM2 = Math.PI * Dm * Dm / 4;
    var areaIn2 = areaM2 / (0.0254 * 0.0254);
    var areaFt2 = areaM2 * 10.7639104;

    /* next standard commercial size */
    var stdIn = nextStandardIn(DIn);
    var std = null;
    if (stdIn !== null) {
      var stdM = stdIn * MM_PER_IN / 1000;
      var stdV = descentSpeedMps(massKg, stdM, rho, cd);
      std = {
        dIn: stdIn, dCm: stdIn * 2.54,
        vMps: stdV, vFps: stdV * FT_PER_M,
        sizePct: (stdM / Dm - 1) * 100,
        areaIn2: Math.PI * stdIn * stdIn / 4
      };
    }

    /* candidate chute — defaults to the standard size when empty */
    var cand = null;
    var candIn = chuteIn;
    if (isNum(candIn) && candIn > 0) {
      var candM = candIn * MM_PER_IN / 1000;
      var cV = descentSpeedMps(massKg, candM, rho, cd);
      var cT = deployM / cV;                    /* seconds from deployment to touchdown */
      var drift = windMps * cT;                 /* metres */
      var ke = 0.5 * massKg * cV * cV;          /* joules */
      cand = {
        dIn: candIn, dCm: candIn * 2.54,
        vMps: cV, vFps: cV * FT_PER_M,
        areaIn2: Math.PI * candIn * candIn / 4,
        areaM2: Math.PI * (candM * candM) / 4,
        keJ: ke, keFtLb: ke * 0.737562149,
        dropM: (cV * cV) / (2 * G),
        timeS: cT, driftM: drift, driftFt: drift * FT_PER_M
      };
    }

    /* comparison cards: same weight + target speed, different canopy shapes */
    var cards = [];
    function card(key, tag, title, d, note, active) {
      var dm = chuteDiameterM(massKg, vMps, rho, d);
      cards.push({
        key: key, tag: tag, title: title,
        dIn: dm * 1000 / MM_PER_IN, dCm: dm * 100,
        f: note, active: !!active
      });
    }
    card('flat', 'Flat parasheet', 'Cd 0.75 — Estes-style plastic or nylon sheet', 0.75,
      'Flat sheet used by most low-power kits (Estes, Apogee, Aerotech).', Math.abs(cd - 0.75) < 1e-6);
    card('hemi', 'Hemispherical', 'Cd 1.40 — domed canopy (NASA SP-8066)', 1.4,
      'A shaped dome packs smaller for the same drag.', Math.abs(cd - 1.4) < 1e-6);
    card('elliptical', 'Elliptical', 'Cd 1.60 — Fruity Chutes semi-ellipsoid', 1.6,
      'High-drag shaped canopy; use the maker’s own Cd when given.', Math.abs(cd - 1.6) < 1e-6);
    card('xform', 'X-form', 'Cd 0.62 — cruciform / X-form', 0.62,
      'ASP X-form and modified cruciform chutes.', Math.abs(cd - 0.62) < 1e-6);

    /* rule of thumb from the Handbook of Model Rocketry: 1 oz per 44 sq in */
    var massOz = massG / G_PER_OZ;
    var roAreaIn2 = massOz * 44;
    var roDIn = Math.sqrt(4 * roAreaIn2 / Math.PI);
    var roDM = roDIn * MM_PER_IN / 1000;
    var roV = descentSpeedMps(massKg, roDM, rho, 1.0);
    var ruleOfThumb = {
      dIn: roDIn, dCm: roDIn * 2.54, areaIn2: roAreaIn2,
      vFps: roV * FT_PER_M, vMps: roV, cd: 1.0
    };

    /* notices */
    var notices = [];
    var fpsAfter = std ? std.vFps : vFps;
    if (vFps > 22) {
      notices.push({ level: 'warn', code: 'hard-landing', text: 'A ' + fmt(vFps, 1) + ' ft/s (' + fmt(vMps, 2) + ' m/s) landing speed is a hard hit — NAR’s safety committee cites about 15 ft/s or less as the generally acceptable final descent rate for model rockets, and only rugged rockets land faster. Use this speed only for a drogue chute.' });
    } else if (vFps > 15 + 1e-6) {
      notices.push({ level: 'warn', code: 'above-15', text: 'Your target of ' + fmt(vFps, 1) + ' ft/s is above the 15 ft/s guidance (NAR eRocketeer, Sept 2025: generally acceptable final descent rate is 15 ft/s or less). It is common on soft grass, but fins and balsa tubes can break on harder ground.' });
    } else if (vFps <= 22) {
      notices.push({ level: 'ok', code: 'within-15', text: 'Target ' + fmt(vFps, 1) + ' ft/s (' + fmt(vMps, 2) + ' m/s) is at or below the 15 ft/s guidance from NAR’s Safety Committee — the usual safe final descent rate for model rockets.' });
    }
    if (vFps < 11 && vFps > 0.5) {
      notices.push({ level: 'info', code: 'slow-drift', text: 'Slower than 11 ft/s means a long walk: drift grows with descent time. If the wind is up, open the chute lower (dual deploy or a chute-release) rather than shrinking the chute.' });
    }
    if (std) {
      notices.push({
        level: 'info', code: 'standard-size',
        text: 'Nearest standard chute at or above the exact size: ' + std.dIn + '" (' + fmt(std.dCm, 1) + ' cm) — a ' + fmt(std.sizePct, 1) + '% larger diameter than needed, landing at ' + fmt(std.vFps, 1) + ' ft/s (' + fmt(std.vMps, 2) + ' m/s). A chute may be sized one standard step down if you want a faster, shorter-walk descent.'
      });
    } else {
      notices.push({ level: 'info', code: 'no-standard', text: 'The exact size (' + fmt(DIn, 1) + '") is larger than the 120" standard list — this is a custom or heavy-lift recovery; use a certified canopy maker’s sizing.' });
    }
    if (rho < 1.12) {
      notices.push({ level: 'info', code: 'thin-air', text: 'At ' + fmt(altM, 0) + ' m and ' + fmt(tempC, 0) + ' °C the air density is ' + fmt(rho, 3) + ' kg/m³ (vs 1.225 at sea level, 15 °C), so the same chute descends faster. The calculator already sizes for this air.' });
    }
    if (cand) {
      if (cand.driftM > 400) {
        notices.push({ level: 'warn', code: 'big-drift', text: 'Drift estimate: ' + fmt(cand.driftM, 0) + ' m (' + fmt(cand.driftFt, 0) + ' ft) in a ' + fmt(windMps * 2.23694, 1) + ' mph wind over a ' + fmt(deployM, 0) + ' m (' + fmt(deployM * FT_PER_M, 0) + ' ft) drop — a long walk, or a lost rocket on a small field. Open the chute at ' + fmt(Math.min(deployM, 400 / Math.max(windMps, 0.01)), 0) + ' m or less to keep it near the pad.' });
      } else if (windMps > 0) {
        notices.push({ level: 'info', code: 'drift', text: 'Drift estimate: about ' + fmt(cand.driftM, 0) + ' m (' + fmt(cand.driftFt, 0) + ' ft) in a ' + fmt(windMps * 2.23694, 1) + ' mph wind, descending ' + fmt(cand.timeS, 0) + ' s from a ' + fmt(deployM, 0) + ' m chute opening. Pick a clear, large field.' });
      }
      if (cand.vFps > 22) {
        notices.push({ level: 'warn', code: 'cand-hard', text: 'A ' + fmt(cand.dIn, 1) + '" chute lands at ' + fmt(cand.vFps, 1) + ' ft/s (' + fmt(cand.vMps, 2) + ' m/s) — a hard hit. Go up at least one chute size.' });
      } else if (cand.vFps < 8) {
        notices.push({ level: 'info', code: 'cand-slow', text: 'A ' + fmt(cand.dIn, 1) + '" chute lands at only ' + fmt(cand.vFps, 1) + ' ft/s — gentle, but a very long drift in any wind.' });
      }
    }
    /* kinetic energy hint */
    if (cand && cand.keJ > 5) {
      notices.push({ level: 'info', code: 'energy', text: 'Landing energy at this speed: ' + fmt(cand.keJ, 1) + ' J (' + fmt(cand.keFtLb, 1) + ' ft·lb) — the same as dropping ' + fmt(cand.dropM, 1) + ' m (' + fmt(cand.dropM * FT_PER_M, 1) + ' ft) onto the ground. Halving the speed cuts the energy by three quarters.' });
    }

    var r = {
      massG: massG, massKg: massKg, massOz: massOz,
      fps: vFps, mps: vMps, cd: cd,
      altM: altM, tempC: tempC, rho: rho,
      windMps: windMps, windMph: windMps * 2.23693629, windKmh: windMps * 3.6,
      deployM: deployM, deployFt: deployM * FT_PER_M,
      dM: Dm, dIn: DIn, dCm: DCm, areaM2: areaM2, areaIn2: areaIn2, areaFt2: areaFt2,
      std: std, cand: cand, cards: cards, ruleOfThumb: ruleOfThumb, notices: notices,
      /* keep unit context for the summary */
      units: { unitMass: input.unitMass || 'g', unitSpeed: input.unitSpeed || 'fps', unitChute: input.unitChute || 'in', unitWind: input.unitWind || 'mph', unitDeploy: input.unitDeploy || 'ft' },
      title: 'Parachute for ' + trimNum(massG, 1) + ' g rocket at ' + trimNum(vFps, 1) + ' ft/s'
    };
    return r;
  }

  /* ---------- copy summary ---------- */
  function fmtLen(m, system) {
    if (system === 'metric') return trimNum(m * 100, 1) + ' cm (' + trimNum(m * 1000 / MM_PER_IN, 1) + '")';
    return trimNum(m * 1000 / MM_PER_IN, 1) + '" (' + trimNum(m * 100, 1) + ' cm)';
  }

  function summaryText(r) {
    var L = [];
    L.push('MODEL ROCKET PARACHUTE SIZE — ToolShelf');
    L.push('Rocket weight: ' + trimNum(r.massG, 1) + ' g (' + trimNum(r.massOz, 2) + ' oz) · including motor and recovery');
    L.push('Target landing speed: ' + trimNum(r.fps, 1) + ' ft/s (' + trimNum(r.mps, 2) + ' m/s)');
    L.push('Canopy: Cd ' + trimNum(r.cd, 2) + ' · air ' + trimNum(r.tempC, 0) + ' °C, ' + trimNum(r.altM, 0) + ' m → density ' + fmt(r.rho, 3) + ' kg/m³');
    L.push('CHUTE DIAMETER NEEDED: ' + trimNum(r.dIn, 1) + '" · ' + trimNum(r.dCm, 1) + ' cm  (area ' + trimNum(r.areaIn2, 0) + ' in² = ' + trimNum(r.areaM2, 3) + ' m²)');
    if (r.std) {
      L.push('Nearest standard size UP: ' + r.std.dIn + '" (' + trimNum(r.std.dCm, 1) + ' cm) → lands at ' + trimNum(r.std.vFps, 1) + ' ft/s (' + trimNum(r.std.vMps, 2) + ' m/s)');
    } else {
      L.push('Nearest standard size UP: none (larger than 120" — custom canopy)');
    }
    if (r.cand) {
      L.push('Candidate chute ' + trimNum(r.cand.dIn, 1) + '": descent ' + trimNum(r.cand.vFps, 1) + ' ft/s (' + trimNum(r.cand.vMps, 2) + ' m/s) · landing energy ' + trimNum(r.cand.keJ, 1) + ' J (' + trimNum(r.cand.keFtLb, 1) + ' ft·lb) · drop height equivalent ' + trimNum(r.cand.dropM, 1) + ' m');
      L.push('Drift: ' + trimNum(r.cand.driftM, 0) + ' m (' + trimNum(r.cand.driftFt, 0) + ' ft) in ' + trimNum(r.windMph, 1) + ' mph wind over a ' + trimNum(r.deployM, 0) + ' m drop (' + trimNum(r.cand.timeS, 0) + ' s descent)');
    }
    L.push('By canopy shape (same weight & speed): flat 0.75 → ' + trimNum(r.cards[0].dIn, 1) + '" · hemi 1.40 → ' + trimNum(r.cards[1].dIn, 1) + '" · elliptical 1.60 → ' + trimNum(r.cards[2].dIn, 1) + '" · X-form 0.62 → ' + trimNum(r.cards[3].dIn, 1) + '"');
    L.push('Rule of thumb (1 oz per 44 in², Cd 1.0): ' + trimNum(r.ruleOfThumb.dIn, 1) + '" → about ' + trimNum(r.ruleOfThumb.vFps, 1) + ' ft/s');
    L.push('Source: 100412.github.io/rocket-parachute-calculator/ (sources verified 2026-12-21)');
    return L.join('\n');
  }

  /* ---------- inline SVG diagram ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }

  function svgDiagram(r) {
    var VW = 1000, VH = 520;
    var out = [];
    var useChute = r.cand ? r.cand.dIn : r.dIn;     /* inches shown on the canopy */
    var showV = r.cand ? r.cand.vFps : r.fps;
    var showVm = r.cand ? r.cand.vMps : r.mps;

    /* canopy radius in px: keep legible for 6"-120" */
    var rad = clamp(58 + Math.sqrt(Math.max(useChute, 4)) * 21, 80, 165);
    var cx = 430, cy = 170;
    var rocketTop = cy + 140;
    var groundY = 436;

    out.push('<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="' + esc('Parachute diagram: a ' + trimNum(useChute, 1) + ' inch parachute on a ' + trimNum(r.massG, 1) + ' gram rocket descending at ' + trimNum(showV, 1) + ' feet per second.') + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">');
    out.push('<defs>');
    out.push('<marker id="rpArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#475467"/></marker>');
    out.push('<marker id="rpArrB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#2f4bd8"/></marker>');
    out.push('<marker id="rpArrW" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#b45309"/></marker>');
    out.push('<linearGradient id="rpHat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1ff"/><stop offset="1" stop-color="#c7d2fe"/></linearGradient>');
    out.push('</defs>');
    out.push('<rect x="0" y="0" width="' + VW + '" height="' + VH + '" fill="#ffffff"/>');

    /* title */
    out.push('<text x="24" y="30" font-size="18" font-weight="700" fill="#1e293b">MODEL ROCKET PARACHUTE — ' + esc(trimNum(r.massG, 1) + ' g · ' + trimNum(r.fps, 1) + ' ft/s target') + '</text>');
    out.push('<text x="976" y="30" text-anchor="end" font-size="14.5" fill="#475467">Cd ' + esc(trimNum(r.cd, 2)) + ' · air ' + esc(fmt(r.rho, 3)) + ' kg/m³</text>');

    /* ground */
    out.push('<rect x="0" y="' + groundY + '" width="' + VW + '" height="' + (VH - groundY) + '" fill="#e7f7ef"/>');
    out.push('<line x1="0" y1="' + groundY + '" x2="' + VW + '" y2="' + groundY + '" stroke="#0b7a55" stroke-width="2"/>');
    out.push('<text x="24" y="' + (groundY + 26) + '" font-size="14" font-weight="700" fill="#085c40">LANDING ZONE</text>');
    out.push('<text x="24" y="' + (groundY + 46) + '" font-size="12.5" fill="#085c40">' + esc('Wind ' + trimNum(r.windMph, 1) + ' mph (' + trimNum(r.windKmh, 1) + ' km/h) → drift ≈ ' + (r.cand ? trimNum(r.cand.driftM, 0) + ' m / ' + trimNum(r.cand.driftFt, 0) + ' ft' : '—') + ' from ' + trimNum(r.deployM, 0) + ' m opening') + '</text>');

    /* canopy dome */
    var dTop = 'M ' + (cx - rad).toFixed(1) + ' ' + cy + ' A ' + rad.toFixed(1) + ' ' + (rad * 0.78).toFixed(1) + ' 0 0 1 ' + (cx + rad).toFixed(1) + ' ' + cy + ' Z';
    out.push('<path d="' + dTop + '" fill="url(#rpHat)" stroke="#2f4bd8" stroke-width="2.4"/>');
    /* gores */
    for (var g = 1; g <= 5; g++) {
      var gx = cx - rad + (2 * rad * g / 6);
      out.push('<path d="M ' + gx.toFixed(1) + ' ' + cy + ' Q ' + ((gx + cx) / 2).toFixed(1) + ' ' + (cy - rad * 0.75).toFixed(1) + ' ' + cx.toFixed(1) + ' ' + (cy - rad * 0.78).toFixed(1) + '" fill="none" stroke="#2f4bd8" stroke-width="1.1" opacity="0.45"/>');
    }
    /* canopy skirt line */
    out.push('<line x1="' + (cx - rad).toFixed(1) + '" y1="' + cy + '" x2="' + (cx + rad).toFixed(1) + '" y2="' + cy + '" stroke="#2f4bd8" stroke-width="1.6" opacity="0.5"/>');

    /* shroud lines */
    var shroudEnds = [cx - rad, cx - rad * 0.55, cx - rad * 0.18, cx + rad * 0.18, cx + rad * 0.55, cx + rad];
    shroudEnds.forEach(function (sx) {
      out.push('<line x1="' + sx.toFixed(1) + '" y1="' + cy + '" x2="' + cx + '" y2="' + (rocketTop + 18) + '" stroke="#98a2b3" stroke-width="1.3"/>');
    });

    /* rocket body */
    var rw = 20, rh = 78;
    out.push('<path d="M ' + (cx - rw / 2) + ' ' + (rocketTop + 18) + ' L ' + cx + ' ' + rocketTop + ' L ' + (cx + rw / 2) + ' ' + (rocketTop + 18) + ' Z" fill="#b45309" stroke="#7a4a00" stroke-width="1.4"/>');
    out.push('<rect x="' + (cx - rw / 2) + '" y="' + (rocketTop + 18) + '" width="' + rw + '" height="' + rh + '" rx="3" fill="#ffffff" stroke="#344054" stroke-width="1.8"/>');
    out.push('<line x1="' + (cx - rw / 2) + '" y1="' + (rocketTop + 40) + '" x2="' + (cx + rw / 2) + '" y2="' + (rocketTop + 40) + '" stroke="#2f4bd8" stroke-width="3"/>');
    /* fins */
    out.push('<path d="M ' + (cx - rw / 2) + ' ' + (rocketTop + 78) + ' L ' + (cx - rw / 2 - 18) + ' ' + (rocketTop + 104) + ' L ' + (cx - rw / 2) + ' ' + (rocketTop + 100) + ' Z" fill="#e6e9f0" stroke="#344054" stroke-width="1.5"/>');
    out.push('<path d="M ' + (cx + rw / 2) + ' ' + (rocketTop + 78) + ' L ' + (cx + rw / 2 + 18) + ' ' + (rocketTop + 104) + ' L ' + (cx + rw / 2) + ' ' + (rocketTop + 100) + ' Z" fill="#e6e9f0" stroke="#344054" stroke-width="1.5"/>');

    /* diameter dimension line under canopy */
    var dimY = cy + 34;
    out.push('<line x1="' + (cx - rad) + '" y1="' + dimY + '" x2="' + (cx + rad) + '" y2="' + dimY + '" stroke="#2f4bd8" stroke-width="1.5" marker-start="url(#rpArrB)" marker-end="url(#rpArrB)"/>');
    out.push('<line x1="' + (cx - rad) + '" y1="' + cy + '" x2="' + (cx - rad) + '" y2="' + (dimY + 8) + '" stroke="#98a2b3" stroke-width="1"/>');
    out.push('<line x1="' + (cx + rad) + '" y1="' + cy + '" x2="' + (cx + rad) + '" y2="' + (dimY + 8) + '" stroke="#98a2b3" stroke-width="1"/>');
    out.push('<rect x="' + (cx - 128) + '" y="' + (dimY - 15) + '" width="256" height="26" rx="6" fill="#ffffff" opacity="0.92"/>');
    out.push('<text x="' + cx + '" y="' + (dimY + 4) + '" text-anchor="middle" font-size="15" font-weight="700" fill="#1e35a8">' + esc(trimNum(useChute, 1) + '" × ' + trimNum(useChute * 2.54, 1) + ' cm') + '</text>');

    /* descent velocity arrow (right of rocket) */
    var vx = cx + 82;
    out.push('<line x1="' + vx + '" y1="' + (rocketTop + 10) + '" x2="' + vx + '" y2="' + (rocketTop + 96) + '" stroke="#2f4bd8" stroke-width="3" marker-end="url(#rpArrB)"/>');
    out.push('<text x="' + (vx + 10) + '" y="' + (rocketTop + 46) + '" font-size="15" font-weight="700" fill="#1e35a8">' + esc(trimNum(showV, 1) + ' ft/s') + '</text>');
    out.push('<text x="' + (vx + 10) + '" y="' + (rocketTop + 64) + '" font-size="13" fill="#475467">' + esc('(' + trimNum(showVm, 2) + ' m/s)') + '</text>');

    /* wind arrow from left */
    out.push('<line x1="60" y1="' + (cy + 120) + '" x2="' + (cx - rad - 24) + '" y2="' + (cy + 120) + '" stroke="#b45309" stroke-width="2.6" marker-end="url(#rpArrW)"/>');
    out.push('<text x="60" y="' + (cy + 108) + '" font-size="13.5" font-weight="700" fill="#b45309">' + esc('wind ' + trimNum(r.windMph, 1) + ' mph') + '</text>');

    /* drift dashed path from rocket to landing point */
    if (r.cand) {
      var driftPx = clamp(r.cand.driftM * 1.6, 0, 190);
      var lx = cx + driftPx;
      out.push('<path d="M ' + cx + ' ' + (rocketTop + 104) + ' Q ' + ((cx + lx) / 2) + ' ' + (groundY - 20) + ' ' + lx + ' ' + groundY + '" fill="none" stroke="#b45309" stroke-width="1.8" stroke-dasharray="6 5"/>');
      out.push('<circle cx="' + lx + '" cy="' + groundY + '" r="5" fill="#b45309"/>');
      out.push('<text x="' + Math.min(lx + 8, 960) + '" y="' + (groundY - 10) + '" font-size="13" font-weight="700" fill="#b45309" style="paint-order:stroke;stroke:#fff;stroke-width:3px">' + esc('landing ≈ +' + trimNum(r.cand.driftM, 0) + ' m') + '</text>');
    }

    /* info box: needed size & standard size */
    var bx = 700, by = 70;
    out.push('<rect x="' + bx + '" y="' + by + '" width="276" height="214" rx="12" fill="#f8f9fd" stroke="#d0d5dd"/>');
    out.push('<text x="' + (bx + 16) + '" y="' + (by + 26) + '" font-size="12.5" font-weight="700" letter-spacing="1" fill="#2f4bd8">CHUTE NEEDED</text>');
    out.push('<text x="' + (bx + 16) + '" y="' + (by + 58) + '" font-size="28" font-weight="800" fill="#101828">' + esc(trimNum(r.dIn, 1) + '"') + '</text>');
    out.push('<text x="' + (bx + 16) + '" y="' + (by + 80) + '" font-size="14" fill="#475467">' + esc(trimNum(r.dCm, 1) + ' cm · area ' + trimNum(r.areaIn2, 0) + ' in²') + '</text>');
    out.push('<line x1="' + (bx + 16) + '" y1="' + (by + 98) + '" x2="' + (bx + 260) + '" y2="' + (by + 98) + '" stroke="#d0d5dd"/>');
    out.push('<text x="' + (bx + 16) + '" y="' + (by + 120) + '" font-size="12.5" font-weight="700" letter-spacing="1" fill="#0b7a55">NEAREST STANDARD SIZE UP</text>');
    if (r.std) {
      out.push('<text x="' + (bx + 16) + '" y="' + (by + 150) + '" font-size="24" font-weight="800" fill="#101828">' + esc(r.std.dIn + '" chute') + '</text>');
      out.push('<text x="' + (bx + 16) + '" y="' + (by + 173) + '" font-size="14" fill="#475467">' + esc('lands at ' + trimNum(r.std.vFps, 1) + ' ft/s (' + trimNum(r.std.vMps, 2) + ' m/s)') + '</text>');
      out.push('<text x="' + (bx + 16) + '" y="' + (by + 194) + '" font-size="14" fill="#475467">' + esc(trimNum(r.std.sizePct, 1) + '% wider diameter · ' + trimNum(r.std.dCm, 1) + ' cm') + '</text>');
    } else {
      out.push('<text x="' + (bx + 16) + '" y="' + (by + 150) + '" font-size="20" font-weight="800" fill="#101828">Custom (over 120")</text>');
      out.push('<text x="' + (bx + 16) + '" y="' + (by + 174) + '" font-size="14" fill="#475467">Use a certified canopy maker.</text>');
    }

    /* formula footer */
    out.push('<text x="24" y="' + (VH - 14) + '" font-size="13" fill="#475467">' + esc('D = √( 8·m·g / (π·ρ·Cd·v²) )  →  v = ' + trimNum(r.fps, 1) + ' ft/s · m = ' + trimNum(r.massG, 1) + ' g · Cd ' + trimNum(r.cd, 2) + ' → D = ' + trimNum(r.dIn, 1) + '"') + '</text>');

    out.push('</svg>');
    return out.join('');
  }

  window.RocketParachute = {
    G: G, STD_IN: STD_IN, CD_PRESETS: CD_PRESETS, SURFACES: SURFACES, DEFAULTS: DEFAULTS,
    airDensity: airDensity, chuteDiameterM: chuteDiameterM, descentSpeedMps: descentSpeedMps,
    nextStandardIn: nextStandardIn, calculate: calculate, summaryText: summaryText, svgDiagram: svgDiagram,
    fmt: { trimNum: trimNum, fmt: fmt, clamp: clamp, isNum: isNum }
  };
})();
