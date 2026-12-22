/* Korean Age Calculator — UI bindings (ToolShelf tool #10) */
(function () {
  'use strict';
  var KA = window.KoreanAge;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    birthPreset: $('birthPreset'), birthYear: $('birthYear'), birthMonth: $('birthMonth'), birthDay: $('birthDay'),
    asOfDate: $('asOfDate'), todayBtn: $('todayBtn'), nextJanBtn: $('nextJanBtn'),
    birthHint: $('birthHint'), asOfHint: $('asOfHint'),
    summaryLine: $('summaryLine'),
    resIntl: $('resIntl'), resIntlSub: $('resIntlSub'),
    resYear: $('resYear'), resYearSub: $('resYearSub'),
    resCount: $('resCount'), resCountSub: $('resCountSub'),
    notices: $('notices'), ageCards: $('ageCards'), details: $('details'),
    diagram: $('diagram'), copyBtn: $('copyBtn'), linkBtn: $('linkBtn'), copyFeedback: $('copyFeedback')
  };

  var state = { last: null };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function yearNow() { return new Date().getFullYear(); }

  function fillYears() {
    var cur = Math.max(yearNow(), 2026);
    var html = '';
    for (var y = cur; y >= 1900; y--) html += '<option value="' + y + '">' + y + '</option>';
    els.birthYear.innerHTML = html;
  }
  function fillMonths() {
    var html = '';
    for (var m = 1; m <= 12; m++) html += '<option value="' + m + '">' + KA.MONTHS[m - 1] + '</option>';
    els.birthMonth.innerHTML = html;
  }
  function fillDays(preserve) {
    var y = parseInt(els.birthYear.value, 10), m = parseInt(els.birthMonth.value, 10);
    var max = KA.daysInMonth(y, m);
    var cur = preserve ? parseInt(els.birthDay.value, 10) : 1;
    if (!isFinite(cur) || cur > max) cur = max;
    var html = '';
    for (var d = 1; d <= max; d++) html += '<option value="' + d + '">' + d + '</option>';
    els.birthDay.innerHTML = html;
    els.birthDay.value = String(cur);
  }
  function birthISO() {
    return els.birthYear.value + '-' + pad2(parseInt(els.birthMonth.value, 10)) + '-' + pad2(parseInt(els.birthDay.value, 10));
  }
  function setBirth(iso) {
    var p = KA.parseISO(iso);
    if (!p) return;
    els.birthYear.value = String(p.y);
    els.birthMonth.value = String(p.m);
    fillDays(false);
    els.birthDay.value = String(p.d);
  }

  function syncHints() {
    els.birthHint.textContent = 'Pick your date of birth. Everything stays in your browser; nothing is sent anywhere.';
    els.asOfHint.textContent = 'Default is today. Try 1 January next year to see 연 나이 and counting age jump by one.';
  }

  function readInput() { return { birth: birthISO(), asOf: els.asOfDate.value || todayISO() }; }

  function update(pushUrl) {
    var r = KA.calculate(readInput());
    if (r.error) { renderError(r.error); return; }
    state.last = r;

    els.summaryLine.innerHTML = 'Born <strong>' + esc(KA.longDate(r.birth)) + '</strong> → on ' + esc(KA.longDate(r.asOf)) + ': international age <strong>' + r.intlAge + '</strong> · year age <strong>' + r.yearAge + '</strong> · counting age <strong>' + r.countingAge + '</strong>';

    els.resIntl.textContent = r.intlAge;
    els.resIntlSub.textContent = '만 나이 — ' + (r.isBirthdayToday ? 'birthday today! turns ' + (r.intlAge + 1) + ' next year' : 'turns ' + r.nextBirthday.ageThen + ' on ' + KA.shortDate(r.nextBirthday) + ' (D-' + r.nextBirthday.days + ')');
    els.resYear.textContent = r.yearAge;
    els.resYearSub.textContent = '연 나이 = ' + r.asOf.y + ' − ' + r.birth.y + ' · rises to ' + r.nextJan1.yearAge + ' on 1 Jan ' + r.nextJan1.y;
    els.resCount.textContent = r.countingAge;
    els.resCountSub.textContent = '세는 나이 = year age + 1 · rises to ' + r.nextJan1.countingAge + ' on 1 Jan ' + r.nextJan1.y + ' · traditional, no legal effect';

    els.notices.innerHTML = r.notices.map(function (n) {
      return '<div class="notice ' + n.level + '" data-code="' + esc(n.code) + '">' + esc(n.text) + '</div>';
    }).join('');

    els.ageCards.innerHTML = r.cards.map(function (c) {
      return '<div class="compare-card' + (c.ok ? ' best' : '') + '" data-key="' + esc(c.key) + '">' +
        '<div class="k">' + esc(c.k) + '</div>' +
        '<div class="t">' + esc(c.t) + '</div>' +
        '<div class="v">' + esc(c.v) + '</div>' +
        '<div class="f">' + esc(c.f) + '</div>' +
        '<div class="f" style="margin-top:.3rem">' + esc(c.note) + '</div>' +
        '</div>';
    }).join('');

    var rows = [];
    rows.push(['Born', KA.longDate(r.birth) + ' (' + r.birthISO + ')']);
    rows.push(['As of', KA.longDate(r.asOf) + ' (' + r.asOfISO + ')']);
    rows.push(['International age (만 나이)', r.intlAge + ' · ' + r.asOf.y + ' − ' + r.birth.y + (r.passed ? ' (birthday passed)' : ' − 1 (birthday not yet)')]);
    rows.push(['Year age (연 나이)', r.yearAge + ' · ' + r.asOf.y + ' − ' + r.birth.y]);
    rows.push(['Counting age (세는 나이)', r.countingAge + ' · year age + 1']);
    rows.push(['Next birthday', KA.longDate(r.nextBirthday) + ' (' + r.nextBirthday.weekday + ') · D-' + r.nextBirthday.days + ' · turns ' + r.nextBirthday.ageThen]);
    rows.push(['On 1 Jan ' + r.nextJan1.y, '연 나이 ' + r.nextJan1.yearAge + ' · counting age ' + r.nextJan1.countingAge]);
    rows.push(['Age in months (completed)', r.months + ' months']);
    rows.push(['Days lived', KA.fmt.fmtInt(r.daysLived) + ' days']);
    rows.push(['Alcohol & tobacco (19 by birth year)', r.canDrink ? 'Eligible since 1 Jan ' + r.drinkYear : 'From 1 Jan ' + r.drinkYear]);
    rows.push(['Military service (Korean men)', 'Draft pool 1 Jan ' + r.draftYear + ' · physical exam ' + r.examStatus]);
    rows.push(['Elementary school entry', '1 March ' + r.entryYear + ' · ' + r.academicYear + ' school year: ' + r.gradeText]);
    rows.push(['Legal adult (만 19세)', (r.isAdult ? 'Adult since ' : 'Turns 19 on ') + KA.longDate(r.adultDate)]);
    rows.push(['Voting (만 18세, citizens)', (r.canVote ? 'Since ' : 'From ') + KA.longDate(r.voteDate)]);
    els.details.innerHTML = rows.map(function (row) {
      return '<div class="detail"><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');

    els.diagram.innerHTML = KA.svgDiagram(r);
    els.copyFeedback.textContent = '';
    if (pushUrl !== false) writeUrl();
  }

  function renderError(msg) {
    state.last = null;
    els.summaryLine.textContent = '—';
    els.resIntl.textContent = '—'; els.resIntlSub.textContent = '';
    els.resYear.textContent = '—'; els.resYearSub.textContent = '';
    els.resCount.textContent = '—'; els.resCountSub.textContent = '';
    els.notices.innerHTML = '<div class="notice err">' + esc(msg) + '</div>';
    els.ageCards.innerHTML = '';
    els.details.innerHTML = '';
    els.diagram.innerHTML = '';
  }

  /* ---------- URL state ---------- */
  function writeUrl() {
    try {
      var q = new URLSearchParams();
      q.set('b', birthISO());
      q.set('a', els.asOfDate.value || todayISO());
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* ignore */ }
  }
  function applyParams(p) {
    var b = p.get('b'); if (b && KA.parseISO(b)) setBirth(b);
    var a = p.get('a'); if (a && KA.parseISO(a)) els.asOfDate.value = a;
    els.birthPreset.value = 'custom';
  }

  /* ---------- events ---------- */
  els.birthPreset.addEventListener('change', function () {
    var v = els.birthPreset.value;
    if (v === 'custom') return;
    setBirth(v);
    update();
  });
  els.birthYear.addEventListener('change', function () { fillDays(true); els.birthPreset.value = 'custom'; update(); });
  els.birthMonth.addEventListener('change', function () { fillDays(true); els.birthPreset.value = 'custom'; update(); });
  els.birthDay.addEventListener('change', function () { els.birthPreset.value = 'custom'; update(); });
  els.asOfDate.addEventListener('input', function () { update(); });
  els.asOfDate.addEventListener('change', function () { update(); });
  els.todayBtn.addEventListener('click', function () { els.asOfDate.value = todayISO(); update(); });
  els.nextJanBtn.addEventListener('click', function () {
    var base = KA.parseISO(els.asOfDate.value || todayISO());
    var y = (base ? base.y : yearNow()) + 1;
    els.asOfDate.value = y + '-01-01';
    update();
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
    } else { fallbackCopy(text, done); }
  }
  els.copyBtn.addEventListener('click', function () {
    if (!state.last) return;
    copyText(KA.summaryText(state.last), function (ok) {
      els.copyFeedback.textContent = ok ? 'Age summary copied to your clipboard.' : 'Copy failed — select the text in the results and copy manually.';
    });
  });
  els.linkBtn.addEventListener('click', function () {
    copyText(location.href, function (ok) {
      els.copyFeedback.textContent = ok ? 'Share link copied — it reopens this exact setup.' : 'Copy failed — copy the address bar URL instead.';
    });
  });

  /* ---------- init ---------- */
  (function init() {
    fillYears();
    fillMonths();
    els.birthPreset.innerHTML = '<option value="custom">Pick a sample date</option>' + KA.PRESETS.map(function (p) {
      return '<option value="' + p.v + '">' + esc(p.label) + '</option>';
    }).join('');
    setBirth(KA.DEFAULTS.birth);
    els.asOfDate.value = todayISO();
    els.birthPreset.value = KA.DEFAULTS.birth;

    var p = new URLSearchParams(location.search);
    if (p.toString()) applyParams(p);
    syncHints();
    update();
  })();
})();
