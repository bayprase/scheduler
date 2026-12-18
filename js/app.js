/* Antarmuka scheduler: vanilla JavaScript, data dari data/db.json. */
(function () {
  'use strict';
  var S = window.Scheduler;
  var DB_URL = 'data/db.json';
  var STORAGE_KEY = 'scheduler-db-v1';
  var CYCLE = ['P', 'S', 'M', 'L'];
  var DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  // Kelas Tailwind ditulis lengkap agar terdeteksi saat build CSS.
  var SHIFT_CLASS = {
    P: 'bg-amber-100 text-amber-800',
    S: 'bg-blue-100 text-blue-800',
    M: 'bg-violet-100 text-violet-800',
    L: 'bg-slate-100 text-slate-400'
  };
  var TH = 'border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-center whitespace-nowrap';
  var TD = 'border border-slate-200 px-2 py-1 text-center whitespace-nowrap';
  var STICKY = 'sticky left-0 bg-white text-left';

  var db = null;   // isi "database" yang sedang dipakai
  var seed = 1;

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- Penyimpanan ----------
  function loadDb() {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try { return Promise.resolve(JSON.parse(saved)); } catch (e) { localStorage.removeItem(STORAGE_KEY); }
    }
    return fetchDefaultDb();
  }
  function fetchDefaultDb() {
    return fetch(DB_URL, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('Gagal memuat ' + DB_URL);
      return r.json();
    });
  }
  function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); }

  function shiftInfo(code) {
    var found = (db.shifts || []).filter(function (s) { return s.code === code; })[0];
    return found || S.SHIFTS[code];
  }
  function employeeName(id) {
    var e = db.employees.filter(function (x) { return x.id === id; })[0];
    return e ? e.name : '?';
  }

  // ---------- Form pengaturan ----------
  function fillSettings() {
    var s = db.settings;
    $('startDate').value = s.startDate || nextMonday();
    $('days').value = s.days;
    $('needP').value = s.need.P;
    $('needS').value = s.need.S;
    $('needM').value = s.need.M;
    $('maxWork').value = s.maxConsecutiveWork;
    $('maxNight').value = s.maxConsecutiveNight;
  }
  function readSettings() {
    db.settings = {
      startDate: $('startDate').value,
      days: Math.min(62, Math.max(1, parseInt($('days').value, 10) || 7)),
      need: { P: +$('needP').value || 0, S: +$('needS').value || 0, M: +$('needM').value || 0 },
      maxConsecutiveWork: +$('maxWork').value || 6,
      maxConsecutiveNight: +$('maxNight').value || 3
    };
  }
  function nextMonday() {
    var d = new Date();
    d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // ---------- Generate ----------
  function build() {
    readSettings();
    var unavailable = {};
    db.leaves.forEach(function (l) {
      var name = employeeName(l.employeeId);
      (unavailable[name] = unavailable[name] || []).push(l.date);
    });
    try {
      var result = S.generate(Object.assign({}, db.settings, {
        employees: db.employees.map(function (e) { return e.name; }),
        unavailable: unavailable,
        seed: seed
      }));
      db.schedule = { dates: result.dates, employees: result.employees, grid: result.grid, options: db.settings };
    } catch (err) {
      alert(err.message);
      return;
    }
    persist();
    renderSchedule();
  }

  // ---------- Render ----------
  function renderLegend() {
    $('legend').innerHTML = ['P', 'S', 'M', 'L'].map(function (c) {
      var s = shiftInfo(c);
      return '<span class="inline-flex items-center gap-1.5"><span class="inline-block w-6 rounded text-center font-bold ' +
        SHIFT_CLASS[c] + '">' + c + '</span>' + esc(s.name) + (s.start ? ' ' + esc(s.start) + '–' + esc(s.end) : '') + '</span>';
    }).join('');
  }

  function renderEmployees() {
    $('employeeCount').textContent = '(' + db.employees.length + ')';
    $('employeeList').innerHTML = db.employees.map(function (e) {
      return '<li class="flex items-center gap-2 py-1.5"><span class="flex-1">' + esc(e.name) +
        (e.position ? ' <span class="text-slate-400">· ' + esc(e.position) + '</span>' : '') +
        '</span><button data-remove-employee="' + e.id + '" class="text-slate-400 hover:text-red-600" title="Hapus">✕</button></li>';
    }).join('') || '<li class="py-2 text-slate-400">Belum ada karyawan.</li>';
    $('leaveEmployee').innerHTML = db.employees.map(function (e) {
      return '<option value="' + e.id + '">' + esc(e.name) + '</option>';
    }).join('');
  }

  function renderLeaves() {
    var sorted = db.leaves.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    $('leaveList').innerHTML = sorted.map(function (l) {
      var i = db.leaves.indexOf(l);
      return '<li class="flex items-center gap-2 py-1.5"><span class="flex-1">' + esc(employeeName(l.employeeId)) +
        ' <span class="text-slate-500">' + esc(l.date) + '</span>' +
        (l.note ? ' <span class="text-slate-400">· ' + esc(l.note) + '</span>' : '') +
        '</span><button data-remove-leave="' + i + '" class="text-slate-400 hover:text-red-600" title="Hapus">✕</button></li>';
    }).join('') || '<li class="py-2 text-slate-400">Tidak ada cuti.</li>';
  }

  function renderSchedule() {
    var sch = db.schedule;
    $('empty').hidden = !!sch;
    if (!sch) { $('table').innerHTML = ''; $('issues').innerHTML = ''; return; }

    var issues = S.validate(sch);
    var bad = {};
    issues.forEach(function (i) { if (i.employee) bad[i.employee + '|' + i.date] = true; });
    var sum = S.summary(sch);
    var need = sch.options.need;

    var h = '<thead><tr><th class="' + TH + ' ' + STICKY + ' bg-slate-50">Nama</th>';
    sch.dates.forEach(function (d) {
      var dow = new Date(d + 'T00:00:00Z').getUTCDay();
      h += '<th class="' + TH + (dow === 0 || dow === 6 ? ' text-red-600' : '') + '">' +
        DAY_NAMES[dow] + '<br>' + d.slice(8) + '/' + d.slice(5, 7) + '</th>';
    });
    h += ['P', 'S', 'M', 'L', 'Jam'].map(function (c) { return '<th class="' + TH + '">' + c + '</th>'; }).join('') + '</tr></thead><tbody>';

    sch.employees.forEach(function (e) {
      h += '<tr><td class="' + TD + ' ' + STICKY + ' font-medium">' + esc(e) + '</td>';
      sch.grid[e].forEach(function (c, d) {
        var flagged = bad[e + '|' + sch.dates[d]] ? ' ring-2 ring-inset ring-red-500' : '';
        h += '<td class="' + TD + ' cursor-pointer select-none font-bold ' + SHIFT_CLASS[c] + flagged +
          '" data-e="' + esc(e) + '" data-d="' + d + '" title="' + esc(shiftInfo(c).name) + '">' + c + '</td>';
      });
      var s = sum[e];
      h += [s.P, s.S, s.M, s.L, s.hours].map(function (v) { return '<td class="' + TD + '">' + v + '</td>'; }).join('') + '</tr>';
    });

    S.WORK_SHIFTS.forEach(function (shift) {
      h += '<tr class="text-xs text-slate-500"><td class="' + TD + ' ' + STICKY + '">Jumlah ' + esc(shiftInfo(shift).name) + '</td>';
      sch.dates.forEach(function (_, d) {
        var n = sch.employees.filter(function (e) { return sch.grid[e][d] === shift; }).length;
        h += '<td class="' + TD + (n < need[shift] ? ' font-bold text-red-600' : '') + '">' + n + '/' + need[shift] + '</td>';
      });
      h += '<td class="' + TD + '" colspan="5"></td></tr>';
    });
    $('table').innerHTML = h + '</tbody>';

    $('issues').innerHTML = issues.length
      ? '<p class="font-semibold text-red-700">' + issues.length + ' masalah:</p><ul class="mt-1 list-disc pl-5 text-red-700">' +
        issues.map(function (i) { return '<li>' + esc(i.message) + '</li>'; }).join('') + '</ul>'
      : '<p class="text-green-700">✓ Semua aturan terpenuhi.</p>';
  }

  function renderAll() {
    fillSettings();
    renderLegend();
    renderEmployees();
    renderLeaves();
    renderSchedule();
  }

  function download(filename, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = filename;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 0);
  }

  // ---------- Event ----------
  function bindEvents() {
    $('settings').addEventListener('submit', function (ev) { ev.preventDefault(); build(); });
    $('reshuffle').addEventListener('click', function () { seed = Math.floor(Math.random() * 1e9); build(); });

    $('employeeForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var name = $('employeeName').value.trim();
      if (!name) return;
      if (db.employees.some(function (e) { return e.name.toLowerCase() === name.toLowerCase(); })) {
        alert('Nama "' + name + '" sudah ada.');
        return;
      }
      var nextId = db.employees.reduce(function (m, e) { return Math.max(m, e.id); }, 0) + 1;
      db.employees.push({ id: nextId, name: name, position: $('employeePosition').value.trim() });
      $('employeeForm').reset();
      persist();
      renderEmployees();
    });
    $('employeeList').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-remove-employee]');
      if (!btn) return;
      var id = +btn.dataset.removeEmployee;
      db.employees = db.employees.filter(function (e) { return e.id !== id; });
      db.leaves = db.leaves.filter(function (l) { return l.employeeId !== id; });
      persist();
      renderEmployees();
      renderLeaves();
    });

    $('leaveForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      db.leaves.push({ employeeId: +$('leaveEmployee').value, date: $('leaveDate').value, note: $('leaveNote').value.trim() });
      $('leaveDate').value = '';
      $('leaveNote').value = '';
      persist();
      renderLeaves();
    });
    $('leaveList').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-remove-leave]');
      if (!btn) return;
      db.leaves.splice(+btn.dataset.removeLeave, 1);
      persist();
      renderLeaves();
    });

    $('table').addEventListener('click', function (ev) {
      var td = ev.target.closest('td[data-d]');
      if (!td) return;
      var row = db.schedule.grid[td.dataset.e];
      var d = +td.dataset.d;
      row[d] = CYCLE[(CYCLE.indexOf(row[d]) + 1) % CYCLE.length];
      persist();
      renderSchedule();
    });

    $('exportCsv').addEventListener('click', function () {
      if (!db.schedule) return alert('Buat jadwal dulu.');
      download('jadwal-shift-' + db.schedule.dates[0] + '.csv', '\ufeff' + S.toCSV(db.schedule), 'text/csv;charset=utf-8');
    });
    $('print').addEventListener('click', function () { window.print(); });

    $('exportJson').addEventListener('click', function () {
      readSettings();
      download('db.json', JSON.stringify(db, null, 2) + '\n', 'application/json');
    });
    $('importJson').addEventListener('change', function (ev) {
      var file = ev.target.files[0];
      if (!file) return;
      file.text().then(function (text) {
        var data = JSON.parse(text);
        if (!Array.isArray(data.employees) || !data.settings) throw new Error('Format JSON tidak dikenali');
        data.leaves = data.leaves || [];
        db = data;
        persist();
        renderAll();
      }).catch(function (err) { alert('Gagal impor: ' + err.message); });
      ev.target.value = '';
    });
    $('resetData').addEventListener('click', function () {
      if (!confirm('Kembalikan semua data ke isi data/db.json? Perubahan di browser ini akan hilang.')) return;
      localStorage.removeItem(STORAGE_KEY);
      fetchDefaultDb().then(function (data) { db = data; renderAll(); });
    });
  }

  bindEvents();
  loadDb().then(function (data) {
    db = data;
    db.leaves = db.leaves || [];
    renderAll();
  }).catch(function (err) {
    document.querySelector('main').innerHTML =
      '<div class="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">' + esc(err.message) +
      '. Buka aplikasi lewat server (mis. <code>npm start</code>), bukan langsung dari file.</div>';
  });
})();
