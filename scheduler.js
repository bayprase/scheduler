/*
 * Logika inti penjadwalan shift (tanpa dependensi).
 * Bisa dipakai di browser (window.Scheduler) maupun Node (require).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Scheduler = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SHIFTS = {
    P: { code: 'P', name: 'Pagi', start: '07:00', end: '15:00' },
    S: { code: 'S', name: 'Siang', start: '15:00', end: '23:00' },
    M: { code: 'M', name: 'Malam', start: '23:00', end: '07:00' },
    L: { code: 'L', name: 'Libur', start: '', end: '' }
  };
  var WORK_SHIFTS = ['P', 'S', 'M'];

  // Perpindahan shift yang dilarang dari hari ke hari, supaya istirahat
  // minimal 16 jam: Siang -> Pagi, Malam -> Pagi, Malam -> Siang.
  var FORBIDDEN = { S: ['P'], M: ['P', 'S'] };

  var DEFAULTS = {
    days: 7,
    need: { P: 2, S: 2, M: 1 },
    maxConsecutiveWork: 6,
    maxConsecutiveNight: 3,
    seed: 1
  };

  function isForbidden(prev, next) {
    return !!(prev && FORBIDDEN[prev] && FORBIDDEN[prev].indexOf(next) !== -1);
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function addDays(isoDate, n) {
    var d = new Date(isoDate + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function dateList(startDate, days) {
    var out = [];
    for (var i = 0; i < days; i++) out.push(addDays(startDate, i));
    return out;
  }

  function streak(row, dayIdx, predicate) {
    var n = 0;
    for (var i = dayIdx - 1; i >= 0 && predicate(row[i]); i--) n++;
    return n;
  }

  function isWork(code) { return WORK_SHIFTS.indexOf(code) !== -1; }

  /**
   * Membuat jadwal.
   * @param {Object} opts
   *   employees: string[]                  nama karyawan
   *   startDate: 'YYYY-MM-DD'
   *   days: number                          jumlah hari
   *   need: {P,S,M}                         jumlah orang per shift per hari
   *   maxConsecutiveWork: number            maks hari kerja berturut-turut
   *   maxConsecutiveNight: number           maks shift malam berturut-turut
   *   unavailable: { [nama]: ['YYYY-MM-DD'] } tanggal cuti / tidak bisa
   *   seed: number                          untuk hasil yang bisa diulang
   * @returns {{dates, employees, grid, warnings}}
   *   grid[nama][i] = 'P' | 'S' | 'M' | 'L'
   */
  function generate(opts) {
    var o = Object.assign({}, DEFAULTS, opts || {});
    o.need = Object.assign({}, DEFAULTS.need, (opts && opts.need) || {});
    var employees = (o.employees || []).map(function (s) { return String(s).trim(); }).filter(Boolean);
    if (!employees.length) throw new Error('Daftar karyawan kosong');
    if (!o.startDate) throw new Error('Tanggal mulai wajib diisi');

    var dates = dateList(o.startDate, o.days);
    var unavailable = o.unavailable || {};
    var rand = mulberry32(o.seed);
    var tiebreak = {};
    employees.forEach(function (e) { tiebreak[e] = rand(); });

    var grid = {};
    var stats = {};
    employees.forEach(function (e) {
      grid[e] = [];
      stats[e] = { work: 0, P: 0, S: 0, M: 0 };
    });
    var warnings = [];

    dates.forEach(function (date, d) {
      var taken = {};
      employees.forEach(function (e) {
        if ((unavailable[e] || []).indexOf(date) !== -1) taken[e] = true;
      });

      function eligible(e, shift) {
        if (taken[e]) return false;
        var row = grid[e];
        var prev = row[d - 1];
        if (isForbidden(prev, shift)) return false;
        if (streak(row, d, isWork) >= o.maxConsecutiveWork) return false;
        if (shift === 'M' && streak(row, d, function (c) { return c === 'M'; }) >= o.maxConsecutiveNight) return false;
        return true;
      }

      // Isi shift yang paling sedikit kandidatnya lebih dulu.
      var order = WORK_SHIFTS.slice().sort(function (a, b) {
        var ca = employees.filter(function (e) { return eligible(e, a); }).length - o.need[a];
        var cb = employees.filter(function (e) { return eligible(e, b); }).length - o.need[b];
        return ca - cb;
      });

      order.forEach(function (shift) {
        var need = o.need[shift] || 0;
        var candidates = employees.filter(function (e) { return eligible(e, shift); });
        candidates.sort(function (a, b) {
          return score(a, shift) - score(b, shift) || tiebreak[a] - tiebreak[b];
        });
        var picked = candidates.slice(0, need);
        picked.forEach(function (e) {
          taken[e] = true;
          grid[e][d] = shift;
          stats[e].work++;
          stats[e][shift]++;
        });
        if (picked.length < need) {
          warnings.push({
            date: date,
            shift: shift,
            message: SHIFTS[shift].name + ' ' + date + ': kurang ' + (need - picked.length) + ' orang'
          });
        }
      });

      employees.forEach(function (e) {
        if (grid[e][d] === undefined) grid[e][d] = 'L';
      });

      function score(e, shift) {
        var prev = grid[e][d - 1];
        var s = stats[e].work * 10 + stats[e][shift] * 4;
        // Sedikit dorongan agar shift berlanjut dalam blok (rotasi lebih rapi).
        if (prev === shift) s -= 6;
        // Yang wajib libur besok tidak perlu dipaksa; yang baru libur boleh masuk.
        return s;
      }
    });

    return { dates: dates, employees: employees, grid: grid, warnings: warnings, options: o };
  }

  /**
   * Memeriksa jadwal (termasuk yang sudah diedit manual) terhadap aturan.
   * @returns {Array<{type, employee?, date, message}>}
   */
  function validate(schedule) {
    var o = Object.assign({}, DEFAULTS, schedule.options || {});
    var need = Object.assign({}, DEFAULTS.need, o.need || {});
    var issues = [];
    var dates = schedule.dates;

    schedule.employees.forEach(function (e) {
      var row = schedule.grid[e];
      var work = 0, night = 0;
      row.forEach(function (code, d) {
        if (d > 0 && isForbidden(row[d - 1], code)) {
          issues.push({ type: 'rest', employee: e, date: dates[d],
            message: e + ': ' + SHIFTS[row[d - 1]].name + ' lalu ' + SHIFTS[code].name + ' pada ' + dates[d] + ' (istirahat kurang)' });
        }
        work = isWork(code) ? work + 1 : 0;
        night = code === 'M' ? night + 1 : 0;
        if (work === o.maxConsecutiveWork + 1) {
          issues.push({ type: 'consecutive', employee: e, date: dates[d],
            message: e + ': kerja lebih dari ' + o.maxConsecutiveWork + ' hari berturut-turut (s/d ' + dates[d] + ')' });
        }
        if (night === o.maxConsecutiveNight + 1) {
          issues.push({ type: 'night', employee: e, date: dates[d],
            message: e + ': malam lebih dari ' + o.maxConsecutiveNight + ' kali berturut-turut (s/d ' + dates[d] + ')' });
        }
      });
    });

    dates.forEach(function (date, d) {
      WORK_SHIFTS.forEach(function (shift) {
        var count = schedule.employees.filter(function (e) { return schedule.grid[e][d] === shift; }).length;
        if (count < (need[shift] || 0)) {
          issues.push({ type: 'coverage', date: date,
            message: SHIFTS[shift].name + ' ' + date + ': ' + count + '/' + need[shift] + ' orang' });
        }
      });
    });

    return issues;
  }

  function summary(schedule) {
    var out = {};
    schedule.employees.forEach(function (e) {
      var s = { P: 0, S: 0, M: 0, L: 0, hours: 0 };
      schedule.grid[e].forEach(function (c) { s[c]++; if (isWork(c)) s.hours += 8; });
      out[e] = s;
    });
    return out;
  }

  function toCSV(schedule) {
    var esc = function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [['Nama'].concat(schedule.dates).map(esc).join(',')];
    schedule.employees.forEach(function (e) {
      lines.push([e].concat(schedule.grid[e].map(function (c) { return SHIFTS[c].name; })).map(esc).join(','));
    });
    return lines.join('\n');
  }

  return {
    SHIFTS: SHIFTS,
    WORK_SHIFTS: WORK_SHIFTS,
    DEFAULTS: DEFAULTS,
    isForbidden: isForbidden,
    generate: generate,
    validate: validate,
    summary: summary,
    toCSV: toCSV,
    addDays: addDays
  };
});
