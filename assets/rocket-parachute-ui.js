/* Model Rocket Parachute Size Calculator — UI bindings (ToolShelf tool #5) */
(function () {
  'use strict';
  var RP = window.RocketParachute;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    weight: $('weight'), speed: $('speed'), cdPreset: $('cdPreset'), cd: $('cd'),
    surface: $('surface'), alt: $('alt'), temp: $('temp'),
    chute: $('chute'), wind: $('wind'), deploy: $('deploy'),
    summaryLine: $('summaryLine'), resD: $('resD'), resDSub: $('resDSub'),
    resStd: $('resStd'), resStdSub: $('resStdSub'),
    notices: $('notices'), compareGrid: $('compareGrid'), altPills: $('altPills'),
    details: $('details'), diagram: $('diagram'),
    copyBtn: $('copyBtn'), linkBtn: $('linkBtn'), copyFeedback: $('copyFeedback'),
    speedHint: $('speedHint'), chuteHint: $('chuteHint'), cdHint: $('cdHint'), rhoHint: $('rhoHint')
  };

  var state = {
    unitMass: 'g', unitSpeed: 'fps', unitAlt: 'm', unitTemp: 'c',
    unitChute: 'in', unitWind: 'mph', unitDeploy: 'ft', last: null
  };

  var CONV = {
    mass: { g: 1, oz: 28.349523125 },                     /* to g */
    speed: { fps: 1, mps: 3.280839895 },                  /* to ft/s */
    alt: { m: 1, ft: 0.3048 },                            /* to m */
    chute: { in: 1, cm: 0.3937007874 },                   /* to in */
    wind: { mph: 1, kmh: 0.621371192, mps: 2.23693629 },  /* to mph */
    deploy: { ft: 1, m: 3.280839895 }                     /* to ft */
  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function num(el) {
    var v = parseFloat(String(el.value).replace(/,/g, '').trim());
    return isFinite(v) ? v : NaN;
  }
  function setSeg(groupAttr, active) {
    Array.prototype.forEach.call(document.querySelectorAll('[' + groupAttr + ']'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute(groupAttr) === active ? 'true' : 'false');
    });
  }
  function roundTo(v, d) { var m = Math.pow(10, d); return Math.round(v * m) / m; }

  /* ---------- field value conversion (display units <-> canonical) ---------- */
  function toCanon(kind, dispValue, unit) { return dispValue * CONV[kind][unit]; }     /* display -> canonical (ft/s, g, m...) */
  function toDisp(kind, canonValue, unit) { return canonValue / CONV[kind][unit]; }

  function writeField(el, v, d) {
    if (!isFinite(v)) { el.value = ''; return; }
    el.value = String(roundTo(v, d === undefined ? 2 : d));
  }

  function syncHints() {
    els.speedHint.textContent = 'Target descent rate just before touchdown. NAR: about 15 ft/s or less is the usual safe final rate.';
    els.cdHint.textContent = 'Cd × reference area (spread diameter). Flat sheet 0.75; domed/hemispherical 1.40–1.50; elliptical 1.60; X-form 0.62.';
    els.chuteHint.textContent = 'A chute you already own or are considering — enter its diameter to see the descent rate, landing energy and drift.';
  }

  function readInput() {
    var massDisp = num(els.weight), speedDisp = num(els.speed);
    var altDisp = num(els.alt), tempDisp = num(els.temp);
    var chuteDisp = num(els.chute), windDisp = num(els.wind), deployDisp = num(els.deploy);
    var cdVal = parseFloat(els.cd.value);
    var tempC = state.unitTemp === 'f' ? (tempDisp - 32) * 5 / 9 : tempDisp;
    return {
      massG: toCanon('mass', massDisp, state.unitMass),
      fps: toCanon('speed', speedDisp, state.unitSpeed),
      cd: cdVal,
      altM: toCanon('alt', altDisp, state.unitAlt),
      tempC: tempC,
      chuteIn: toCanon('chute', chuteDisp, state.unitChute),
      windMps: toCanon('wind', windDisp, state.unitWind) * 0.44704,   /* mph -> m/s */
      deployM: toCanon('deploy', deployDisp, state.unitDeploy) * 0.3048,
      unitMass: state.unitMass, unitSpeed: state.unitSpeed, unitChute: state.unitChute,
      unitWind: state.unitWind, unitDeploy: state.unitDeploy
    };
  }

  function update(pushUrl) {
    syncHints();
    var input = readInput();
    var r = RP.calculate(input);
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    /* summary */
    var lead = 'Chute needed: ';
    els.summaryLine.innerHTML = esc(lead) + '<strong>' + esc(r.dIn.toFixed(1) + '"') + '</strong> (' + esc(r.dCm.toFixed(1) + ' cm') + ')' +
      (r.std ? ' · nearest standard <strong>' + esc(r.std.dIn + '"') + '</strong> → ' + esc(RP.fmt.trimNum(r.std.vFps, 1) + ' ft/s') : ' · over 120" — custom') +
      ' <span style="font-weight:600">· ' + esc(RP.fmt.trimNum(r.massG, 1) + ' g at ' + RP.fmt.trimNum(r.fps, 1) + ' ft/s') + '</span>';

    els.resD.textContent = r.dIn.toFixed(1) + '"';
    els.resDSub.textContent = r.dCm.toFixed(1) + ' cm · ' + RP.fmt.trimNum(r.areaIn2, 0) + ' in² · ' + RP.fmt.trimNum(r.areaM2, 3) + ' m²';

    if (r.std) {
      els.resStd.textContent = r.std.dIn + '" chute';
      els.resStdSub.textContent = 'lands at ' + RP.fmt.trimNum(r.std.vFps, 1) + ' ft/s (' + RP.fmt.trimNum(r.std.vMps, 2) + ' m/s) · +' + RP.fmt.trimNum(r.std.sizePct, 1) + '% diameter';
    } else {
      els.resStd.textContent = 'Custom';
      els.resStdSub.textContent = 'larger than the 120" standard list';
    }

    /* notices */
    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '" data-code="' + esc(n.code) + '">' + esc(n.text) + '</div>';
    }).join('');

    /* compare cards */
    els.compareGrid.innerHTML = r.cards.map(function (c) {
      return '<div class="compare-card' + (c.active ? ' best' : '') + '" data-key="' + esc(c.key) + '">' +
        '<div class="k">' + esc(c.tag) + (c.active ? ' · your Cd' : '') + '</div>' +
        '<div class="t">' + esc(c.title) + '</div>' +
        '<div class="v">' + esc(RP.fmt.trimNum(c.dIn, 1) + '"') + ' <span style="font-size:.8rem;font-weight:600;color:var(--muted)">' + esc(RP.fmt.trimNum(c.dCm, 1) + ' cm') + '</span></div>' +
        '<div class="f">' + esc(c.f) + '</div></div>';
    }).join('');

    /* rule of thumb + candidate pills */
    var pills = [];
    pills.push('Rule of thumb 1 oz / 44 in² (Cd 1.0): ' + RP.fmt.trimNum(r.ruleOfThumb.dIn, 1) + '" → ' + RP.fmt.trimNum(r.ruleOfThumb.vFps, 1) + ' ft/s');
    if (r.cand) pills.push('Your ' + RP.fmt.trimNum(r.cand.dIn, 1) + '" chute → ' + RP.fmt.trimNum(r.cand.vFps, 1) + ' ft/s (' + RP.fmt.trimNum(r.cand.vMps, 2) + ' m/s)');
    pills.push('Air density ' + RP.fmt.fmt(r.rho, 3) + ' kg/m³');
    els.altPills.innerHTML = pills.map(function (t) { return '<span class="pill info">' + esc(t) + '</span>'; }).join(' ');

    /* details */
    var rows = [];
    rows.push(['Rocket weight', RP.fmt.trimNum(r.massG, 1) + ' g · ' + RP.fmt.trimNum(r.massOz, 2) + ' oz · ' + RP.fmt.trimNum(r.massKg, 3) + ' kg']);
    rows.push(['Target landing speed', RP.fmt.trimNum(r.fps, 1) + ' ft/s · ' + RP.fmt.trimNum(r.mps, 2) + ' m/s · ' + RP.fmt.trimNum(r.fps * 0.681818, 1) + ' mph']);
    rows.push(['Canopy drag coefficient', 'Cd ' + RP.fmt.trimNum(r.cd, 2)]);
    rows.push(['Air (altitude / temp)', RP.fmt.trimNum(r.altM, 0) + ' m (' + RP.fmt.trimNum(r.altM * 3.28084, 0) + ' ft) · ' + RP.fmt.trimNum(r.tempC, 1) + ' °C (' + RP.fmt.trimNum(r.tempC * 9 / 5 + 32, 1) + ' °F) → ρ ' + RP.fmt.fmt(r.rho, 3) + ' kg/m³']);
    rows.push(['Chute diameter formula', 'D = √(8·m·g / (π·ρ·Cd·v²)) = √(8 × ' + RP.fmt.trimNum(r.massKg, 4) + ' × 9.80665 / (π × ' + RP.fmt.fmt(r.rho, 3) + ' × ' + RP.fmt.trimNum(r.cd, 2) + ' × ' + RP.fmt.trimNum(r.mps, 2) + '²)) = ' + RP.fmt.trimNum(r.dM, 3) + ' m']);
    rows.push(['Canopy area needed', RP.fmt.trimNum(r.areaM2, 3) + ' m² · ' + RP.fmt.trimNum(r.areaFt2, 2) + ' ft² · ' + RP.fmt.trimNum(r.areaIn2, 0) + ' in²']);
    if (r.std) rows.push(['Nearest standard size', r.std.dIn + '" (' + RP.fmt.trimNum(r.std.dCm, 1) + ' cm) · area ' + RP.fmt.trimNum(r.std.areaIn2, 0) + ' in² · descent ' + RP.fmt.trimNum(r.std.vFps, 1) + ' ft/s']);
    if (r.cand) {
      rows.push(['Candidate chute', RP.fmt.trimNum(r.cand.dIn, 1) + '" (' + RP.fmt.trimNum(r.cand.dCm, 1) + ' cm) · area ' + RP.fmt.trimNum(r.cand.areaIn2, 0) + ' in² · descent ' + RP.fmt.trimNum(r.cand.vFps, 1) + ' ft/s (' + RP.fmt.trimNum(r.cand.vMps, 2) + ' m/s)']);
      rows.push(['Landing energy', RP.fmt.trimNum(r.cand.keJ, 1) + ' J (' + RP.fmt.trimNum(r.cand.keFtLb, 1) + ' ft·lb) · equivalent drop height ' + RP.fmt.trimNum(r.cand.dropM, 1) + ' m (' + RP.fmt.trimNum(r.cand.dropM * 3.28084, 1) + ' ft)']);
      rows.push(['Descent time & drift', RP.fmt.trimNum(r.cand.timeS, 0) + ' s from ' + RP.fmt.trimNum(r.deployM, 0) + ' m (' + RP.fmt.trimNum(r.deployFt, 0) + ' ft) · wind ' + RP.fmt.trimNum(r.windMph, 1) + ' mph (' + RP.fmt.trimNum(r.windKmh, 1) + ' km/h) → drift ' + RP.fmt.trimNum(r.cand.driftM, 0) + ' m (' + RP.fmt.trimNum(r.cand.driftFt, 0) + ' ft)']);
    }
    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');

    /* diagram */
    els.diagram.innerHTML = RP.svgDiagram(r);
    els.copyFeedback.textContent = '';
    if (pushUrl !== false) writeUrl();
  }

  function renderError(msg) {
    state.last = null;
    els.summaryLine.textContent = '—';
    els.resD.textContent = '—'; els.resDSub.textContent = '';
    els.resStd.textContent = '—'; els.resStdSub.textContent = '';
    els.compareGrid.innerHTML = '';
    els.altPills.innerHTML = '';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
    els.notices.innerHTML = '<div class="notice err">' + esc(msg) + '</div>';
  }

  /* ---------- URL state (canonical values + unit flags) ---------- */
  function writeUrl() {
    try {
      var q = new URLSearchParams();
      q.set('m', String(roundTo(num(els.weight), 3)));
      q.set('mu', state.unitMass);
      q.set('v', String(roundTo(num(els.speed), 3)));
      q.set('vu', state.unitSpeed);
      q.set('cd', String(parseFloat(els.cd.value)));
      q.set('a', String(roundTo(num(els.alt), 2)));
      q.set('au', state.unitAlt);
      q.set('t', String(roundTo(num(els.temp), 2)));
      q.set('tu', state.unitTemp);
      q.set('ch', String(roundTo(num(els.chute), 3)));
      q.set('cu', state.unitChute);
      q.set('wi', String(roundTo(num(els.wind), 3)));
      q.set('wu', state.unitWind);
      q.set('dp', String(roundTo(num(els.deploy), 2)));
      q.set('du', state.unitDeploy);
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* ignore */ }
  }

  function applyParams(p) {
    function pick(key, allowed, cur) { var v = p.get(key); return (v && allowed.indexOf(v) >= 0) ? v : cur; }
    state.unitMass = pick('mu', ['g', 'oz'], state.unitMass);
    state.unitSpeed = pick('vu', ['fps', 'mps'], state.unitSpeed);
    state.unitAlt = pick('au', ['m', 'ft'], state.unitAlt);
    state.unitTemp = pick('tu', ['c', 'f'], state.unitTemp);
    state.unitChute = pick('cu', ['in', 'cm'], state.unitChute);
    state.unitWind = pick('wu', ['mph', 'kmh', 'mps'], state.unitWind);
    state.unitDeploy = pick('du', ['ft', 'm'], state.unitDeploy);
    function setNum(key, el, dec) { var x = p.get(key); if (x !== null && isFinite(parseFloat(x))) el.value = String(roundTo(parseFloat(x), dec)); }
    setNum('m', els.weight, 3); setNum('v', els.speed, 3);
    var cd = p.get('cd'); if (cd !== null && isFinite(parseFloat(cd))) els.cd.value = String(parseFloat(cd));
    setNum('a', els.alt, 2); setNum('t', els.temp, 2); setNum('ch', els.chute, 3);
    setNum('wi', els.wind, 3); setNum('dp', els.deploy, 2);
  }

  /* ---------- unit switches ---------- */
  function switchUnit(kind, attrKey, stateKey, fieldEl, decimals) {
    var btn = document.querySelector('[' + attrKey + '][aria-pressed="true"]');
    var oldUnit = state[stateKey];
    var inp = fieldEl;
    Array.prototype.forEach.call(document.querySelectorAll('[' + attrKey + ']'), function (b) {
      b.addEventListener('click', function () {
        var newUnit = b.getAttribute(attrKey);
        if (newUnit === state[stateKey]) return;
        var v = num(inp);
        if (isFinite(v)) {
          var canon = toCanon(kind, v, state[stateKey]);
          writeField(inp, toDisp(kind, canon, newUnit), decimals);
        }
        state[stateKey] = newUnit;
        setSeg(attrKey, newUnit);
        update();
      });
    });
  }

  /* surface preset -> target speed */
  function applySurface() {
    var id = els.surface.value;
    var s = null;
    RP.SURFACES.forEach(function (x) { if (x.id === id) s = x; });
    if (s && s.fps !== null) {
      els.speed.value = String(roundTo(toDisp('speed', s.fps, state.unitSpeed), 2));
    }
  }
  function syncSurfaceFromSpeed() {
    var v = num(els.speed);
    if (!isFinite(v)) return;
    var fps = toCanon('speed', v, state.unitSpeed);
    var match = 'custom';
    RP.SURFACES.forEach(function (s) { if (s.fps !== null && Math.abs(s.fps - fps) < 0.05) match = s.id; });
    els.surface.value = match;
  }

  /* ---------- events ---------- */
  switchUnit('mass', 'data-wunit', 'unitMass', els.weight, 2);
  switchUnit('speed', 'data-sunit', 'unitSpeed', els.speed, 2);
  switchUnit('alt', 'data-aunit', 'unitAlt', els.alt, 1);
  switchUnit('temp', 'data-tunit', 'unitTemp', els.temp, 1);
  switchUnit('chute', 'data-cunit', 'unitChute', els.chute, 2);
  switchUnit('wind', 'data-wnunit', 'unitWind', els.wind, 1);
  switchUnit('deploy', 'data-dunit', 'unitDeploy', els.deploy, 1);

  els.weight.addEventListener('input', function () { update(); });
  els.speed.addEventListener('input', function () { syncSurfaceFromSpeed(); update(); });
  els.surface.addEventListener('change', function () { applySurface(); update(); });
  els.cdPreset.addEventListener('change', function () {
    if (els.cdPreset.value !== 'custom') els.cd.value = els.cdPreset.value;
    update();
  });
  els.cd.addEventListener('input', function () {
    var v = parseFloat(els.cd.value);
    var found = 'custom';
    RP.CD_PRESETS.forEach(function (p) { if (p.value !== 'custom' && Math.abs(Number(p.value) - v) < 1e-9) found = String(p.value); });
    els.cdPreset.value = found;
    update();
  });
  els.alt.addEventListener('input', function () { update(); });
  els.temp.addEventListener('input', function () { update(); });
  els.chute.addEventListener('input', function () { update(); });
  els.wind.addEventListener('input', function () { update(); });
  els.deploy.addEventListener('input', function () { update(); });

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
    copyText(RP.summaryText(state.last), function (ok) {
      els.copyFeedback.textContent = ok ? 'Summary copied to your clipboard.' : 'Copy failed — select the text in the results and copy manually.';
    });
  });
  els.linkBtn.addEventListener('click', function () {
    copyText(location.href, function (ok) {
      els.copyFeedback.textContent = ok ? 'Share link copied — it reopens this exact setup.' : 'Copy failed — copy the address bar URL instead.';
    });
  });

  /* ---------- init ---------- */
  (function init() {
    var D = RP.DEFAULTS;
    els.cdPreset.innerHTML = RP.CD_PRESETS.map(function (p) { return '<option value="' + p.value + '">' + esc(p.label) + '</option>'; }).join('');
    els.surface.innerHTML = RP.SURFACES.map(function (p) { return '<option value="' + p.id + '">' + esc(p.label) + '</option>'; }).join('');
    els.weight.value = String(D.massG);
    els.speed.value = String(D.fps);
    els.cdPreset.value = String(D.cd);
    els.cd.value = String(D.cd);
    els.surface.value = D.surface;
    els.alt.value = String(D.altM);
    els.temp.value = String(D.tempC);
    els.chute.value = String(D.chuteIn);
    els.wind.value = String(roundTo(D.windMps / 0.44704, 2));
    els.deploy.value = String(roundTo(D.deployM / 0.3048, 1));

    var p = new URLSearchParams(location.search);
    if (p.toString()) {
      var hadDefSurface = p.get('v') === null;
      applyParams(p);
      if (hadDefSurface && p.get('v') === null) { /* keep default speed */ }
    }
    ['data-wunit', 'data-sunit', 'data-aunit', 'data-tunit', 'data-cunit', 'data-wnunit', 'data-dunit'].forEach(function () {});
    setSeg('data-wunit', state.unitMass);
    setSeg('data-sunit', state.unitSpeed);
    setSeg('data-aunit', state.unitAlt);
    setSeg('data-tunit', state.unitTemp);
    setSeg('data-cunit', state.unitChute);
    setSeg('data-wnunit', state.unitWind);
    setSeg('data-dunit', state.unitDeploy);
    if (location.search) syncSurfaceFromSpeed();
    update();
  })();
})();
