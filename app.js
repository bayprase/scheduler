(function () {
  'use strict';
  var S = window.Scheduler;
  var STORAGE_KEY = 'scheduler-shift-v1';
  var CYCLE = ['P', 'S', 'M', 'L'];
  var DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  var $ = function (id) { return document.getElementById(id); };
  var schedule = null;
  var seed = 1;

  function readForm() {
    return {
      employees: $('employees').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
      startDate: $('startDate').value,
      days: parseInt($('days').value, 10) || 7,
      need: { P: +$('needP').value || 0, S: +$('needS').value || 0, M: +$('needM').value || 0 },
      maxConsecutiveWork: +$('maxWork').value || 6,
      maxConsecutiveNight: +$('maxNight').value || 3,
      unavailable: parseUnavailable($('unavailable').value),
      seed: seed
    };
  }

  function parseUnavailable(text) {
    var out = {};
    text.split('\n').forEach(function (line) {
      var i = line.indexOf(':');
      if (i < 0) return;
      var name = line.slice(0, i).trim();
      var dates = line.slice(i + 1).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      if (name) out[name] = (out[name] || []).concat(dates);
    });
    return out;
  }

  function build() {
    try {
      schedule = S.generate(readForm());
    } catch (err) {
      alert(err.message);
      return;
    }
    render();
    save();
  }

  function render() {
    $('result').hidden = false;
    var issues = S.validate(schedule);
    var bad = {};
    issues.forEach(function (i) { if (i.employee) bad[i.employee + '|' + i.date] = true; });
    var sum = S.summary(schedule);
    var need = schedule.options.need;

    var html = '<thead><tr><th class="name">Nama</th>';
    schedule.dates.forEach(function (d) {
      var dow = new Date(d + 'T00:00:00Z').getUTCDay();
      html += '<th class="' + (dow === 0 || dow === 6 ? 'weekend' : '') + '">' +
        DAY_NAMES[dow] + '<br>' + d.slice(8) + '/' + d.slice(5, 7) + '</th>';
    });
    html += '<th>P</th><th>S</th><th>M</th><th>L</th><th>Jam</th></tr></thead><tbody>';

    schedule.employees.forEach(function (e) {
      html += '<tr><td class="name">' + esc(e) + '</td>';
      schedule.grid[e].forEach(function (c, d) {
        var cls = 'cell ' + c + (bad[e + '|' + schedule.dates[d]] ? ' bad' : '');
        html += '<td class="' + cls + '" data-e="' + esc(e) + '" data-d="' + d + '" title="' + S.SHIFTS[c].name + '">' + c + '</td>';
      });
      var s = sum[e];
      html += '<td>' + s.P + '</td><td>' + s.S + '</td><td>' + s.M + '</td><td>' + s.L + '</td><td>' + s.hours + '</td></tr>';
    });

    S.WORK_SHIFTS.forEach(function (shift) {
      html += '<tr class="count"><td class="name">Jumlah ' + S.SHIFTS[shift].name + '</td>';
      schedule.dates.forEach(function (_, d) {
        var n = schedule.employees.filter(function (e) { return schedule.grid[e][d] === shift; }).length;
        html += '<td class="' + (n < need[shift] ? 'short' : '') + '">' + n + '/' + need[shift] + '</td>';
      });
      html += '<td colspan="5"></td></tr>';
    });
    $('table').innerHTML = html + '</tbody>';

    $('issues').innerHTML = issues.length
      ? '<strong>' + issues.length + ' masalah:</strong><ul>' + issues.map(function (i) { return '<li>' + esc(i.message) + '</li>'; }).join('') + '</ul>'
      : '<span class="ok">✓ Semua aturan terpenuhi.</span>';
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      form: {
        employees: $('employees').value, startDate: $('startDate').value, days: $('days').value,
        needP: $('needP').value, needS: $('needS').value, needM: $('needM').value,
        maxWork: $('maxWork').value, maxNight: $('maxNight').value, unavailable: $('unavailable').value
      },
      seed: seed,
      schedule: schedule
    }));
  }

  function load() {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      $('employees').value = ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fajar', 'Gita', 'Hadi'].join('\n');
      $('startDate').value = nextMonday();
      return;
    }
    try {
      var data = JSON.parse(raw);
      Object.keys(data.form).forEach(function (k) { $(k).value = data.form[k]; });
      seed = data.seed || 1;
      if (data.schedule) { schedule = data.schedule; render(); }
    } catch (e) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  function nextMonday() {
    var d = new Date();
    d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  $('settings').addEventListener('submit', function (ev) { ev.preventDefault(); build(); });
  $('reshuffle').addEventListener('click', function () { seed = Math.floor(Math.random() * 1e9); build(); });

  $('table').addEventListener('click', function (ev) {
    var td = ev.target.closest('td.cell');
    if (!td) return;
    var row = schedule.grid[td.dataset.e];
    var d = +td.dataset.d;
    row[d] = CYCLE[(CYCLE.indexOf(row[d]) + 1) % CYCLE.length];
    render();
    save();
  });

  $('exportCsv').addEventListener('click', function () {
    var blob = new Blob(['\ufeff' + S.toCSV(schedule)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'jadwal-shift-' + schedule.dates[0] + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $('print').addEventListener('click', function () { window.print(); });

  load();
})();
