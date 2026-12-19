/* Book Spine Calculator — UI bindings */
(function () {
  'use strict';
  var SC = window.SpineCalc;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    printer: $('printer'), binding: $('binding'), paper: $('paper'), trim: $('trim'),
    w: $('trimW'), h: $('trimH'), unitIn: $('unitIn'), unitMm: $('unitMm'), pages: $('pages'),
    resSpine: $('resSpine'), resSpineSub: $('resSpineSub'), resCover: $('resCover'), resCoverSub: $('resCoverSub'),
    resCoverPx: $('resCoverPx'), details: $('details'), notices: $('notices'), diagram: $('diagram'),
    copyBtn: $('copyBtn'), copyFeedback: $('copyFeedback'), paperHint: $('paperHint')
  };

  var state = { unit: 'in', last: null };

  function comboKey() {
    var p = els.printer.value === 'ingramspark' ? 'ingram' : els.printer.value;
    return p + '-' + (els.binding.value === 'paperback' ? 'pb' : 'hc');
  }
  function cfg() { return SC.CONFIGS[comboKey()]; }
  function mmToIn(v) { return v / 25.4; }
  function inToDisplay(v) { return state.unit === 'mm' ? Math.round(v * 25.4 * 10) / 10 : Math.round(v * 1000) / 1000; }
  function displayToIn(v) { return state.unit === 'mm' ? mmToIn(v) : v; }
  function unitLabel() { return state.unit === 'mm' ? 'mm' : 'in'; }

  function setUnit(u) {
    if (u === state.unit) return;
    var wIn = displayToIn(parseFloat(els.w.value));
    var hIn = displayToIn(parseFloat(els.h.value));
    state.unit = u;
    els.unitIn.setAttribute('aria-pressed', String(u === 'in'));
    els.unitMm.setAttribute('aria-pressed', String(u === 'mm'));
    $('unitW').textContent = u;
    $('unitH').textContent = u;
    if (isFinite(wIn)) els.w.value = inToDisplay(wIn);
    if (isFinite(hIn)) els.h.value = inToDisplay(hIn);
    update();
  }

  function populatePapers() {
    var c = cfg();
    var prev = els.paper.value;
    els.paper.innerHTML = '';
    c.papers.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p.id; o.textContent = p.name;
      els.paper.appendChild(o);
    });
    var found = c.papers.some(function (p) { return p.id === prev; });
    els.paper.value = found ? prev : c.papers[0].id;
  }

  function populateTrims(resetSelection) {
    var key = comboKey();
    var prev = els.trim.value;
    els.trim.innerHTML = '';
    SC.TRIMS.forEach(function (t) {
      if (t.sup.split(' ').indexOf(key) === -1) return;
      var o = document.createElement('option');
      o.value = t.id; o.textContent = t.label;
      els.trim.appendChild(o);
    });
    var co = document.createElement('option');
    co.value = 'custom'; co.textContent = 'Custom size…';
    els.trim.appendChild(co);

    var ids = Array.prototype.map.call(els.trim.options, function (o) { return o.value; });
    if (!resetSelection && ids.indexOf(prev) !== -1) {
      els.trim.value = prev;
    } else if (ids.indexOf('6x9') !== -1) {
      els.trim.value = '6x9';
      applyTrim('6x9');
    } else {
      els.trim.value = ids[0];
      applyTrim(ids[0]);
    }
  }

  function applyTrim(id) {
    for (var i = 0; i < SC.TRIMS.length; i++) {
      if (SC.TRIMS[i].id === id) {
        els.w.value = inToDisplay(SC.TRIMS[i].w);
        els.h.value = inToDisplay(SC.TRIMS[i].h);
        return;
      }
    }
  }

  function matchTrim() {
    var w = parseFloat(els.w.value), h = parseFloat(els.h.value);
    if (!isFinite(w) || !isFinite(h)) return;
    var wi = displayToIn(w), hi = displayToIn(h);
    for (var i = 0; i < SC.TRIMS.length; i++) {
      if (Math.abs(SC.TRIMS[i].w - wi) < 0.01 && Math.abs(SC.TRIMS[i].h - hi) < 0.01) {
        var ids = Array.prototype.map.call(els.trim.options, function (o) { return o.value; });
        if (ids.indexOf(SC.TRIMS[i].id) !== -1) { els.trim.value = SC.TRIMS[i].id; return; }
      }
    }
    els.trim.value = 'custom';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }

  function update(pushUrl) {
    var c = cfg();
    var w = displayToIn(parseFloat(els.w.value));
    var h = displayToIn(parseFloat(els.h.value));
    var pages = parseInt(els.pages.value, 10);
    var paperId = els.paper.value;

    // paper hint
    var paper = c.papers.filter(function (p) { return p.id === paperId; })[0] || c.papers[0];
    els.paperHint.textContent = paper.note || '';

    if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) {
      renderError('Enter a valid trim width and height.');
      return;
    }

    var r = SC.calculate({ combo: comboKey(), paper: paperId, trimW: w, trimH: h, pages: pages });
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    els.resSpine.textContent = SC.fmt.f3(r.spine) + ' in';
    els.resSpineSub.textContent = SC.fmt.fMm(r.spine) + ' mm · ' + SC.fmt.fPx(r.spine) + ' px @ 300 DPI';
    els.resCover.textContent = SC.fmt.fT(r.lay.fullW) + ' × ' + SC.fmt.fT(r.lay.fullH) + ' in';
    els.resCoverSub.textContent = SC.fmt.fMm(r.lay.fullW) + ' × ' + SC.fmt.fMm(r.lay.fullH) + ' mm';
    els.resCoverPx.textContent = SC.fmt.fPx(r.lay.fullW) + ' × ' + SC.fmt.fPx(r.lay.fullH) + ' px @ 300 DPI';

    // details
    var rows = [];
    rows.push(['Trim size', SC.fmt.fT(r.trimW) + ' × ' + SC.fmt.fT(r.trimH) + ' in (' + SC.fmt.fMm(r.trimW) + ' × ' + SC.fmt.fMm(r.trimH) + ' mm)']);
    rows.push(['Pages used', r.pages === r.rawPages ? r.pages + ' (even)' : r.rawPages + ' → ' + r.pages + ' (rounded up to even)']);
    if (c.kind === 'paperback') {
      rows.push(['Paper thickness', paper.factor ? SC.fmt.f3(paper.factor) + ' in per page' : '1 ÷ ' + paper.ppi + ' in per page (' + paper.ppi + ' PPI)']);
      rows.push(['Bleed', '0.125 in (3.2 mm) on every outside edge']);
      rows.push(['Front / back cover panel', SC.fmt.fT(r.trimW) + ' × ' + SC.fmt.fT(r.trimH) + ' in']);
    } else {
      rows.push(['Paper thickness', (paper.factor ? SC.fmt.f3(paper.factor) + ' in per page' : '1 ÷ ' + paper.ppi + ' in per page (' + paper.ppi + ' PPI)') + (c.kind === 'hardcover-kdp' ? ' + 0.189 in case' : '')]);
      rows.push(['Cover board', SC.fmt.fT(r.lay.boardW) + ' × ' + SC.fmt.fT(r.lay.boardH) + ' in']);
      rows.push(['Wrap / hinge', SC.fmt.fT(c.wrap) + ' in wrap · ' + SC.fmt.fT(c.hinge) + ' in ' + (c.kind === 'hardcover-ingram' ? 'gutter / hinge' : 'hinge') + ' each side']);
    }
    rows.push(['Spine text zone', r.spineTextAllowed ? SC.fmt.f3(r.spineUsable) + ' × ' + SC.fmt.f3(Math.max(0, r.spineSafeHeight)) + ' in safe' : 'Not allowed at this page count']);
    rows.push(['Spine in pixels', SC.fmt.fPx(r.spine) + ' px wide @ 300 DPI']);

    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + escapeHtml(row[0]) + '</dt><dd>' + escapeHtml(row[1]) + '</dd></div>';
    }).join('');

    // notices
    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '">' + escapeHtml(n.text) + '</div>';
    }).join('');

    els.diagram.innerHTML = SC.svgDiagram(r);
    els.copyFeedback.textContent = '';

    if (pushUrl !== false) {
      try {
        var q = new URLSearchParams();
        q.set('printer', els.printer.value);
        q.set('binding', els.binding.value);
        q.set('paper', paperId);
        q.set('trim', els.trim.value);
        if (els.trim.value === 'custom') { q.set('w', String(Math.round(w * 1000) / 1000)); q.set('h', String(Math.round(h * 1000) / 1000)); }
        q.set('pages', String(pages));
        history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
      } catch (e) { /* ignore */ }
    }
  }

  function renderError(msg) {
    state.last = null;
    els.resSpine.textContent = '—';
    els.resSpineSub.textContent = '';
    els.resCover.textContent = '—';
    els.resCoverSub.textContent = '';
    els.resCoverPx.textContent = '—';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
    els.notices.innerHTML = '<div class="notice err">' + escapeHtml(msg) + '</div>';
  }

  /* ---------- events ---------- */
  els.printer.addEventListener('change', function () {
    // KDP hardcover only has paperback-like binding rules; nothing else to fix
    populatePapers();
    populateTrims(true);
    update();
  });
  els.binding.addEventListener('change', function () {
    populatePapers();
    populateTrims(true);
    update();
  });
  els.paper.addEventListener('change', function () { update(); });
  els.trim.addEventListener('change', function () {
    if (els.trim.value !== 'custom') applyTrim(els.trim.value);
    update();
  });
  els.w.addEventListener('input', function () { matchTrim(); update(); });
  els.h.addEventListener('input', function () { matchTrim(); update(); });
  els.pages.addEventListener('input', function () { update(); });
  els.unitIn.addEventListener('click', function () { setUnit('in'); });
  els.unitMm.addEventListener('click', function () { setUnit('mm'); });

  els.copyBtn.addEventListener('click', function () {
    if (!state.last) return;
    var text = SC.summaryText(state.last);
    function done(ok) {
      els.copyFeedback.textContent = ok ? 'Specs copied to your clipboard.' : 'Copy failed — select the text in the results and copy manually.';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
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

  /* ---------- init (with URL params) ---------- */
  (function init() {
    var p = new URLSearchParams(location.search);
    if (p.get('unit') === 'mm') { state.unit = 'mm'; els.unitIn.setAttribute('aria-pressed', 'false'); els.unitMm.setAttribute('aria-pressed', 'true'); $('unitW').textContent = 'mm'; $('unitH').textContent = 'mm'; }
    if (p.get('printer') && ['kdp', 'ingramspark', 'lulu'].indexOf(p.get('printer')) !== -1) els.printer.value = p.get('printer');
    if (p.get('binding') && ['paperback', 'hardcover'].indexOf(p.get('binding')) !== -1) els.binding.value = p.get('binding');
    populatePapers();
    if (p.get('paper')) {
      var has = Array.prototype.some.call(els.paper.options, function (o) { return o.value === p.get('paper'); });
      if (has) els.paper.value = p.get('paper');
    }
    populateTrims(true);
    if (p.get('trim') && p.get('trim') !== 'custom') {
      var ids = Array.prototype.map.call(els.trim.options, function (o) { return o.value; });
      if (ids.indexOf(p.get('trim')) !== -1) { els.trim.value = p.get('trim'); applyTrim(p.get('trim')); }
    } else if (p.get('w') && p.get('h')) {
      els.w.value = inToDisplay(parseFloat(p.get('w')));
      els.h.value = inToDisplay(parseFloat(p.get('h')));
      els.trim.value = 'custom';
    }
    if (p.get('pages')) els.pages.value = p.get('pages');
    update();
  })();
})();
