/* Korean Age Calculator — data & engine (ToolShelf tool #10)
   Sources verified 2026-12-22:
   - 행정기본법 제7조의2 (신설 2022-12-27, 시행 2023-06-28): administrative age is international age (만 나이)
     from the date of birth, stated in years, unless another statute says otherwise.
   - 민법 제158조 (전문개정 2022-12-27, 시행 2023-06-28): age is counted by including the date of birth,
     as international age in years. 민법 제4조: a person reaches majority (성년) at 19.
   - 청소년 보호법 제2조제1호 (시행 2026-10-08, 법률 제21537호): "청소년" = under 19, excluding a person
     who has reached 1 January of the year in which they turn 19 → alcohol/tobacco age is 19 by birth year.
     Gender Equality and Family Ministry card news 2026-01-07: in 2026 born 2007 or earlier can buy alcohol
     and tobacco; born 2008 or later cannot.
   - 병역법 제2조제2항 ("○○세부터" = from 1 January of that year), 제8조 (draft pool from 18),
     제11조 (physical examination in the year the person turns 19; some may be examined in the year they turn 20).
     MMA 2026-01-15 press release: 2026 exam cohort is born 2007; born 2006 may take the "20-year exam then enlist" option.
   - 초·중등교육법 제13조: elementary school entry on 1 March of the year after the child turns 6
     (born year + 7); early (5) or delayed (7) entry is allowed.
   - 공직선거법: voting age 18 by international age (Korean citizens).
   - International age = current year − birth year (− 1 before the birthday).
     Year age (연 나이) = current year − birth year. Counting age (세는 나이) = year age + 1 (no legal effect).
*/
(function () {
  'use strict';

  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var YEAR_MIN = 1900, YEAR_MAX = 2100;

  var PRESETS = [
    { v: '2007-01-01', label: 'Born 2007 — the 2026 drinking line' },
    { v: '2008-01-01', label: 'Born 2008 — turns 19 by birth year on 1 Jan 2027' },
    { v: '2000-01-01', label: 'Born 2000 — 27 counting age in 2026' },
    { v: '1995-06-15', label: 'Born 15 June 1995 — birthday mid-year' },
    { v: '1981-09-27', label: 'Born 27 September 1981' },
    { v: '2020-03-01', label: 'Born 2020 — school entry in 2027' }
  ];
  var DEFAULTS = { birth: '2000-01-01' };

  /* ---------- helpers ---------- */
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) {
    var t = [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return t[m - 1];
  }
  function parseISO(s) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
    return { y: y, m: mo, d: d };
  }
  function toISO(y, m, d) {
    return String(y) + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
  }
  function dayNumber(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / 86400000); }
  function weekdayOf(y, m, d) { return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; }
  function longDate(dt) { return dt.d + ' ' + MONTHS[dt.m - 1] + ' ' + dt.y; }
  function shortDate(dt) { return dt.d + ' ' + MONTHS[dt.m - 1].slice(0, 3) + ' ' + dt.y; }
  function trimNum(v, d) {
    if (!isNum(v)) return '—';
    var m = Math.pow(10, d === undefined ? 2 : d);
    return String(Math.round(v * m) / m);
  }
  function fmtInt(n) {
    if (!isNum(n)) return '—';
    var r = Math.round(n), s = String(Math.abs(r)), out = '';
    while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (r < 0 ? '-' : '') + s + out;
  }

  /* Fallback for a 29 February birth: in non-leap years the anniversary is taken as 1 March. */
  function realBirthday(y, b) {
    if (b.m === 2 && b.d === 29 && !isLeap(y)) return { m: 3, d: 1, shifted: true };
    return { m: b.m, d: b.d, shifted: false };
  }

  /* ---------- core calculation ---------- */
  function calculate(input) {
    input = input || {};
    var b = parseISO(input.birth);
    var a = parseISO(input.asOf);
    if (!b) return { error: 'Enter a valid birth date (year, month and day).' };
    if (!a) return { error: 'Enter a valid "as of" date.' };
    if (b.y < YEAR_MIN || b.y > YEAR_MAX) return { error: 'Enter a birth year between ' + YEAR_MIN + ' and ' + YEAR_MAX + '.' };
    var bNum = dayNumber(b.y, b.m, b.d), aNum = dayNumber(a.y, a.m, a.d);
    if (bNum > aNum) return { error: 'The birth date is after the "as of" date — check the year and the as-of date.' };
    if (a.y - b.y > 130) return { error: 'That birth date is more than 130 years before the as-of date — check the year.' };

    var bdThis = realBirthday(a.y, b);
    var passed = (a.m > bdThis.m) || (a.m === bdThis.m && a.d >= bdThis.d);
    var isBirthdayToday = (a.m === bdThis.m && a.d === bdThis.d);

    var intlAge = a.y - b.y - (passed ? 0 : 1);
    var yearAge = a.y - b.y;
    var countingAge = yearAge + 1;
    var daysLived = aNum - bNum;
    var months = (a.y - b.y) * 12 + (a.m - b.m) - (a.d < b.d ? 1 : 0);

    /* next birthday */
    var nextBD;
    if (isBirthdayToday) nextBD = { y: a.y + 1, m: realBirthday(a.y + 1, b).m, d: realBirthday(a.y + 1, b).d };
    else if (aNum < dayNumber(a.y, bdThis.m, bdThis.d)) nextBD = { y: a.y, m: bdThis.m, d: bdThis.d };
    else { var nb1 = realBirthday(a.y + 1, b); nextBD = { y: a.y + 1, m: nb1.m, d: nb1.d }; }
    var daysToNextBD = dayNumber(nextBD.y, nextBD.m, nextBD.d) - aNum;
    var nextBDWeekday = weekdayOf(nextBD.y, nextBD.m, nextBD.d);

    /* what happens on 1 January of next year */
    var nextJan1 = { y: a.y + 1, yearAge: yearAge + 1, countingAge: countingAge + 1 };

    /* legal milestones (Korean law) */
    var drinkYear = b.y + 19;                 /* from 1 January of the year they turn 19 */
    var canDrink = a.y >= drinkYear;
    var draftYear = b.y + 18;                 /* draft pool from 18 — 1 January */
    var examYear = b.y + 19;                  /* physical exam in the year they turn 19 */
    var entryYear = b.y + 7;                  /* elementary school, 1 March */
    var academicYear = a.m >= 3 ? a.y : a.y - 1;
    var level = academicYear - entryYear + 1;

    var adultBd = realBirthday(b.y + 19, b);
    var adultDate = { y: b.y + 19, m: adultBd.m, d: adultBd.d };
    var isAdult = aNum >= dayNumber(adultDate.y, adultDate.m, adultDate.d);
    var voteBd = realBirthday(b.y + 18, b);
    var voteDate = { y: b.y + 18, m: voteBd.m, d: voteBd.d };
    var canVote = aNum >= dayNumber(voteDate.y, voteDate.m, voteDate.d);

    function gradeLabel(lv) {
      if (lv <= 0) return 'before elementary school';
      if (lv <= 6) return 'elementary school, grade ' + lv;
      if (lv <= 9) return 'middle school, grade ' + (lv - 6);
      if (lv <= 12) return 'high school, grade ' + (lv - 9);
      return 'after high school (standard graduation Feb ' + (entryYear + 12) + ')';
    }
    var gradeText = gradeLabel(level);

    var examStatus;
    if (examYear < a.y) examStatus = 'in ' + examYear + ' (past)';
    else if (examYear === a.y) examStatus = 'in ' + examYear + ' (this year)';
    else examStatus = 'in ' + examYear;

    /* ---------- cards ---------- */
    var cards = [
      {
        key: 'alcohol', k: 'ALCOHOL & TOBACCO · 19 BY BIRTH YEAR', t: 'Youth Protection Act Art. 2(1)',
        v: canDrink ? 'Eligible' : 'Not yet',
        f: canDrink ? 'Since 1 Jan ' + drinkYear + ' — in ' + a.y + ' the line is born ' + (a.y - 19) + ' or earlier'
                    : 'From 1 Jan ' + drinkYear + ' — in ' + a.y + ' the line is born ' + (a.y - 19) + ' or earlier',
        note: 'Counted by birth year: from 1 January of the year you turn 19, regardless of your birthday. Visitors show their passport.',
        ok: canDrink
      },
      {
        key: 'military', k: 'MILITARY SERVICE · KOREAN MEN', t: 'Military Service Act Art. 2(2), 8, 11',
        v: 'Draft pool ' + draftYear + ' · exam ' + examStatus,
        f: 'Draft pool (병역준비역) from 1 Jan ' + draftYear + ' · physical exam (병역판정검사) ' + examStatus + ' · 20-year exam option possible',
        note: 'Korean male citizens only — not visitors or foreign residents.',
        ok: examYear <= a.y
      },
      {
        key: 'school', k: 'ELEMENTARY SCHOOL ENTRY', t: 'Elementary and Secondary Education Act Art. 13',
        v: 'March ' + entryYear,
        f: 'School year ' + academicYear + ' on the standard track: ' + gradeText,
        note: 'Standard entry is 1 March of the year after the child turns 6 (born year + 7). Early or delayed entry is allowed.',
        ok: true
      },
      {
        key: 'adult', k: 'LEGAL ADULT · 19TH BIRTHDAY', t: 'Civil Code Art. 4',
        v: isAdult ? 'Adult' : 'Minor',
        f: isAdult ? 'Adult since ' + longDate(adultDate) : 'Turns 19 on ' + longDate(adultDate),
        note: '만 19세 — contracts, phone plans, leases.',
        ok: isAdult
      },
      {
        key: 'vote', k: 'VOTING · 18TH BIRTHDAY', t: 'Public Official Election Act',
        v: canVote ? 'Can vote' : 'Not yet',
        f: canVote ? 'Voting age since ' + longDate(voteDate) : 'Turns 18 on ' + longDate(voteDate),
        note: 'Korean citizens only — 만 18세.',
        ok: canVote
      },
      {
        key: 'birthday', k: 'NEXT BIRTHDAY', t: 'International age +1 on your birthday',
        v: 'D-' + daysToNextBD,
        f: (isBirthdayToday ? 'Today — you turn ' : longDate(nextBD) + ' — you turn ') + (intlAge + 1) + ' (만 나이)',
        note: nextBDWeekday + ' · ' + daysToNextBD + ' day' + (daysToNextBD === 1 ? '' : 's') + ' from ' + longDate(a),
        ok: isBirthdayToday
      }
    ];

    /* ---------- notices ---------- */
    var notices = [];
    notices.push({ level: 'info', code: 'principle', text: 'Since 28 June 2023, Korean law counts age as international age (만 나이) unless a statute says otherwise — Framework Act on Public Administration Art. 7-2; Civil Code Art. 158. An age in a contract or official document means 만 나이.' });
    if (isBirthdayToday) {
      notices.push({ level: 'ok', code: 'birthday-today', text: 'Happy birthday! Your international age rises to ' + intlAge + ' today (생일 당일 0시부터). 연 나이 (' + yearAge + ') and counting age (' + countingAge + ') do not change today.' });
    } else if (!passed) {
      notices.push({ level: 'info', code: 'birthday-upcoming', text: 'Your birthday (' + longDate({ y: nextBD.y, m: nextBD.m, d: nextBD.d }) + ') is in ' + daysToNextBD + ' days: international age is still ' + intlAge + ', while 연 나이 is already ' + yearAge + ' and counting age ' + countingAge + '.' });
    } else {
      notices.push({ level: 'info', code: 'birthday-passed', text: 'You already had your birthday this year: international age = 연 나이 = ' + yearAge + ' until 1 January ' + nextJan1.y + '. Your next birthday is ' + longDate(nextBD) + ' (' + daysToNextBD + ' days away), when you turn ' + (intlAge + 1) + '.' });
    }
    notices.push({ level: 'info', code: 'jan1-jump', text: 'On 1 January ' + nextJan1.y + ': 연 나이 ' + yearAge + ' → ' + nextJan1.yearAge + ' and counting age ' + countingAge + ' → ' + nextJan1.countingAge + ' (both rise together). International age stays ' + intlAge + ' until ' + shortDate(nextBD) + ', when it becomes ' + (intlAge + 1) + '.' });
    notices.push({
      level: canDrink ? 'ok' : 'info', code: 'alcohol-rule',
      text: 'Alcohol and tobacco: 19 by birth year (Youth Protection Act Art. 2(1)). In ' + a.y + ' that means born ' + (a.y - 19) + ' or earlier; in ' + (a.y + 1) + ', born ' + (a.y - 18) + ' or earlier.' +
        (yearAge === 18 ? ' You turn 19 by birth year on 1 January ' + (a.y + 1) + ' — from that day you can buy alcohol and tobacco in Korea, even if your birthday comes later.' : '')
    });
    notices.push({ level: 'info', code: 'military-rule', text: 'Military service (Korean male citizens only): the draft pool (병역준비역) starts at 18 — 1 January ' + draftYear + ' for you — and the physical exam (병역판정검사) is in the year you turn 19 (' + examYear + '). Some conscripts may be examined in the year they turn 20 — in 2026, born 2006 could choose the “20-year exam then enlist” option alongside the born-2007 cohort.' });
    notices.push({ level: 'info', code: 'school-rule', text: 'Elementary school: standard entry is 1 March of the year after you turn 6 → March ' + entryYear + '. Early entry (turn 5) or delayed entry (turn 7) is allowed (초·중등교육법 제13조). In the ' + academicYear + ' school year you are on the standard track at: ' + gradeText + '.' });
    notices.push({ level: 'info', code: 'counting-age', text: 'Counting age (세는 나이) has no legal effect: it starts at 1 at birth and adds 1 every 1 January. It is an informal traditional count — you will still hear it from older relatives and in older K-dramas.' });
    if (b.m === 2 && b.d === 29) {
      notices.push({ level: 'info', code: 'feb29', text: 'Born on 29 February: in non-leap years this calculator treats 1 March as the birthday (that is when the international age rises). Your counting age and 연 나이 still change on 1 January.' });
    }
    notices.push({ level: 'info', code: 'foreigner', text: 'These are Korean-law rules. Visitors and foreign residents follow the alcohol/tobacco age by passport; voting and military service apply to Korean citizens only.' });

    var title = 'Born ' + longDate(b) + ' → on ' + longDate(a) + ': 만 나이 ' + intlAge + ' · 연 나이 ' + yearAge + ' · 세는 나이 ' + countingAge;

    return {
      birth: b, asOf: a, birthISO: toISO(b.y, b.m, b.d), asOfISO: toISO(a.y, a.m, a.d),
      intlAge: intlAge, yearAge: yearAge, countingAge: countingAge,
      passed: passed, isBirthdayToday: isBirthdayToday,
      daysLived: daysLived, months: Math.max(0, months),
      nextBirthday: { y: nextBD.y, m: nextBD.m, d: nextBD.d, iso: toISO(nextBD.y, nextBD.m, nextBD.d), weekday: nextBDWeekday, days: daysToNextBD, ageThen: intlAge + 1 },
      nextJan1: nextJan1,
      drinkYear: drinkYear, canDrink: canDrink, draftYear: draftYear, examYear: examYear, examStatus: examStatus,
      entryYear: entryYear, academicYear: academicYear, level: level, gradeText: gradeText,
      adultDate: adultDate, isAdult: isAdult, voteDate: voteDate, canVote: canVote,
      cards: cards, notices: notices, title: title, feb29: b.m === 2 && b.d === 29
    };
  }

  /* ---------- copy summary ---------- */
  function summaryText(r) {
    var L = [];
    L.push('KOREAN AGE CALCULATOR — ToolShelf');
    L.push('Born ' + longDate(r.birth) + ' · as of ' + longDate(r.asOf));
    L.push('International age (만 나이): ' + r.intlAge);
    L.push('Korean year age (연 나이): ' + r.yearAge + '  = ' + r.asOf.y + ' − ' + r.birth.y);
    L.push('Traditional counting age (세는 나이): ' + r.countingAge + '  = year age + 1');
    L.push('Next birthday: ' + longDate(r.nextBirthday) + ' (' + r.nextBirthday.weekday + ', D-' + r.nextBirthday.days + ') → international age ' + r.nextBirthday.ageThen);
    L.push('On 1 Jan ' + r.nextJan1.y + ': 연 나이 ' + r.nextJan1.yearAge + ' · counting age ' + r.nextJan1.countingAge);
    L.push('Alcohol & tobacco (19 by birth year): ' + (r.canDrink ? 'eligible since 1 Jan ' + r.drinkYear : 'from 1 Jan ' + r.drinkYear));
    L.push('Military (Korean men): draft pool 1 Jan ' + r.draftYear + ' · physical exam ' + r.examStatus);
    L.push('Elementary school entry: 1 March ' + r.entryYear + ' · ' + r.academicYear + ' school year: ' + r.gradeText);
    L.push('Legal adult (만 19): ' + longDate(r.adultDate) + ' · Voting (만 18, citizens): ' + longDate(r.voteDate));
    L.push('Source: 100412.github.io/korean-age-calculator/ (sources verified 2026-12-22)');
    return L.join('\n');
  }

  /* ---------- inline SVG diagram ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function svgDiagram(r) {
    var VW = 1000, VH = 520;
    var a = r.asOf, b = r.birth;
    var out = [];
    out.push('<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="' + esc('Age diagram: ' + r.title + '. Three step timelines across ' + a.y + ' showing when international age, year age and counting age change.') + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">');
    out.push('<rect x="0" y="0" width="' + VW + '" height="' + VH + '" fill="#ffffff"/>');
    out.push('<text x="24" y="30" font-size="18" font-weight="700" fill="#1e293b">' + esc(r.title) + '</text>');
    out.push('<text x="976" y="30" text-anchor="end" font-size="13" fill="#475467">Three ages across ' + a.y + ' · verified 22 Dec 2026</text>');

    var x0 = 292, x1 = 946;
    var jan1 = dayNumber(a.y, 1, 1), dec31 = dayNumber(a.y, 12, 31);
    function xd(y, m, d) { return x0 + (dayNumber(y, m, d) - jan1) / (dec31 - jan1) * (x1 - x0); }
    /* month ticks */
    for (var mi = 1; mi <= 12; mi++) {
      var mx = xd(a.y, mi, 1);
      out.push('<line x1="' + mx.toFixed(1) + '" y1="76" x2="' + mx.toFixed(1) + '" y2="430" stroke="#eef0f6" stroke-width="1"/>');
      out.push('<text x="' + (mx + 3).toFixed(1) + '" y="444" font-size="10.5" fill="#667085">' + esc(MONTHS[mi - 1].slice(0, 3)) + '</text>');
    }
    out.push('<text x="24" y="444" font-size="11" fill="#667085">' + a.y + '</text>');

    /* three lanes */
    var lanes = [
      { key: 'intl', y: 104, label: 'International age', ko: '만 나이', color: '#2f4bd8', soft: '#c7d2fe', value: r.intlAge },
      { key: 'year', y: 214, label: 'Year age', ko: '연 나이', color: '#b45309', soft: '#fde3b5', value: r.yearAge },
      { key: 'count', y: 324, label: 'Counting age', ko: '세는 나이', color: '#0b7a55', soft: '#bfe9d6', value: r.countingAge }
    ];
    var laneH = 58;

    /* Birthday x in this year (adjusted for Feb 29) */
    var bdThis = realBirthday(a.y, b);
    var bdIsJan1 = (bdThis.m === 1 && bdThis.d === 1);
    var bx = xd(a.y, bdThis.m, bdThis.d);
    var asx = xd(a.y, a.m, a.d);

    lanes.forEach(function (ln) {
      out.push('<text x="24" y="' + (ln.y + 18) + '" font-size="13.5" font-weight="700" fill="#1e293b">' + esc(ln.label) + '</text>');
      out.push('<text x="24" y="' + (ln.y + 36) + '" font-size="12" fill="#667085">' + esc(ln.ko) + ' · now ' + ln.value + '</text>');
      out.push('<rect x="' + x0 + '" y="' + ln.y + '" width="' + (x1 - x0) + '" height="' + laneH + '" rx="9" fill="#f8f9fd" stroke="#e4e7ec"/>');

      if (ln.key === 'intl') {
        if (bdIsJan1) {
          out.push('<rect x="' + x0 + '" y="' + (ln.y + 4) + '" width="' + (x1 - x0 - 8) + '" height="' + (laneH - 8) + '" rx="7" fill="' + ln.color + '"/>');
          out.push('<text x="' + ((x0 + x1) / 2) + '" y="' + (ln.y + 36) + '" text-anchor="middle" font-size="15" font-weight="800" fill="#ffffff">' + esc('만 나이 ' + ln.value + ' all year — born on 1 January (steps up on 1 Jan)') + '</text>');
        } else {
          var before = ln.value - (r.passed ? 1 : 0);
          var after = before + 1;
          out.push('<rect x="' + (x0 + 4) + '" y="' + (ln.y + 4) + '" width="' + Math.max(0, bx - x0 - 8).toFixed(1) + '" height="' + (laneH - 8) + '" rx="7" fill="' + ln.soft + '"/>');
          out.push('<rect x="' + (bx + 4).toFixed(1) + '" y="' + (ln.y + 4) + '" width="' + Math.max(0, x1 - bx - 8).toFixed(1) + '" height="' + (laneH - 8) + '" rx="7" fill="' + ln.color + '"/>');
          if (bx - x0 > 150) out.push('<text x="' + ((x0 + bx) / 2).toFixed(1) + '" y="' + (ln.y + 36) + '" text-anchor="middle" font-size="15" font-weight="800" fill="#1e35a8">' + esc(before) + '</text>');
          if (x1 - bx > 120) out.push('<text x="' + ((bx + x1) / 2).toFixed(1) + '" y="' + (ln.y + 36) + '" text-anchor="middle" font-size="15" font-weight="800" fill="#ffffff">' + esc(after) + '</text>');
          out.push('<line x1="' + bx.toFixed(1) + '" y1="' + (ln.y - 8) + '" x2="' + bx.toFixed(1) + '" y2="' + (ln.y + laneH + 8) + '" stroke="#b45309" stroke-width="1.8" stroke-dasharray="5 4"/>');
          out.push('<text x="' + bx.toFixed(1) + '" y="' + (ln.y - 12) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="#8a4b08">' + esc('Birthday ' + shortDate({ y: a.y, m: bdThis.m, d: bdThis.d }) + ': 만 나이 +1') + '</text>');
        }
      } else {
        var prevVal = ln.value - 1;
        out.push('<rect x="' + (x0 + 4) + '" y="' + (ln.y + 4) + '" width="' + (x1 - x0 - 8) + '" height="' + (laneH - 8) + '" rx="7" fill="' + ln.color + '"/>');
        out.push('<text x="' + ((x0 + x1) / 2) + '" y="' + (ln.y + 36) + '" text-anchor="middle" font-size="15" font-weight="800" fill="#ffffff">' + esc(ln.value + ' all year — 1 January: ' + prevVal + ' → ' + ln.value + ' (+1)') + '</text>');
        out.push('<line x1="' + (x0 + 2) + '" y1="' + (ln.y - 8) + '" x2="' + (x0 + 2) + '" y2="' + (ln.y + laneH + 8) + '" stroke="' + ln.color + '" stroke-width="1.8" stroke-dasharray="5 4"/>');
      }
    });

    /* as-of marker */
    out.push('<line x1="' + asx.toFixed(1) + '" y1="70" x2="' + asx.toFixed(1) + '" y2="430" stroke="#101828" stroke-width="1.6"/>');
    var tagTxt = 'As of ' + shortDate(a);
    var tagW = 104;
    var tagX = clamp(asx - tagW / 2, x0 - 40, x1 - tagW + 40);
    out.push('<rect x="' + tagX.toFixed(1) + '" y="58" width="' + tagW + '" height="22" rx="6" fill="#101828"/>');
    out.push('<text x="' + (tagX + tagW / 2).toFixed(1) + '" y="73" text-anchor="middle" font-size="11.5" font-weight="700" fill="#ffffff">' + esc(tagTxt) + '</text>');
    out.push('<circle cx="' + asx.toFixed(1) + '" cy="' + (lanes[0].y + laneH + 2) + '" r="4" fill="#101828"/>');

    /* next 1 January callout */
    out.push('<text x="24" y="476" font-size="12.5" font-weight="700" fill="#1e293b">' + esc('Next change · 1 Jan ' + r.nextJan1.y + ': 연 나이 ' + r.nextJan1.yearAge + ' · 세는 나이 ' + r.nextJan1.countingAge + ' · 만 나이 stays ' + r.intlAge + ' until ' + shortDate(r.nextBirthday)) + '</text>');
    out.push('<text x="24" y="498" font-size="11.5" fill="#667085">' + esc('Counting age = 연 나이 + 1. International age steps up on the birthday (0 at birth). Year age and counting age both step up on 1 January.') + '</text>');
    out.push('</svg>');
    return out.join('');
  }

  window.KoreanAge = {
    DEFAULTS: DEFAULTS, PRESETS: PRESETS, WEEKDAYS: WEEKDAYS, MONTHS: MONTHS,
    calculate: calculate, summaryText: summaryText, svgDiagram: svgDiagram,
    parseISO: parseISO, toISO: toISO, realBirthday: realBirthday, daysInMonth: daysInMonth,
    dayNumber: dayNumber, longDate: longDate, shortDate: shortDate,
    fmt: { trimNum: trimNum, fmtInt: fmtInt, isNum: isNum }
  };
})();
