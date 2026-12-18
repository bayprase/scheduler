const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/scheduler.js');

const team = ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fajar', 'Gita', 'Hadi'];

test('jadwal 7 hari memenuhi semua aturan', () => {
  const sch = S.generate({ employees: team, startDate: '2026-01-05', days: 7 });
  assert.strictEqual(sch.dates.length, 7);
  assert.deepStrictEqual(sch.warnings, []);
  assert.deepStrictEqual(S.validate(sch), []);
});

test('jadwal 30 hari tetap valid dan adil', () => {
  const sch = S.generate({ employees: team, startDate: '2026-01-01', days: 30 });
  assert.deepStrictEqual(S.validate(sch), []);
  const sum = S.summary(sch);
  const works = team.map((e) => sum[e].P + sum[e].S + sum[e].M);
  assert.ok(Math.max(...works) - Math.min(...works) <= 2, 'beban kerja timpang: ' + works);
  const nights = team.map((e) => sum[e].M);
  assert.ok(Math.max(...nights) - Math.min(...nights) <= 2, 'shift malam timpang: ' + nights);
});

test('tidak ada Malam -> Pagi/Siang atau Siang -> Pagi', () => {
  const sch = S.generate({ employees: team, startDate: '2026-02-01', days: 28, seed: 42 });
  for (const e of team) {
    const row = sch.grid[e];
    for (let i = 1; i < row.length; i++) {
      assert.ok(!S.isForbidden(row[i - 1], row[i]), `${e} ${row[i - 1]}->${row[i]}`);
    }
  }
});

test('cuti dihormati', () => {
  const sch = S.generate({
    employees: team, startDate: '2026-01-05', days: 7,
    unavailable: { Andi: ['2026-01-06', '2026-01-07'] }
  });
  assert.strictEqual(sch.grid.Andi[1], 'L');
  assert.strictEqual(sch.grid.Andi[2], 'L');
});

test('memberi peringatan bila karyawan tidak cukup', () => {
  const sch = S.generate({ employees: ['A', 'B', 'C'], startDate: '2026-01-05', days: 3 });
  assert.ok(sch.warnings.length > 0);
  assert.ok(S.validate(sch).some((i) => i.type === 'coverage'));
});

test('validate mendeteksi edit manual yang melanggar', () => {
  const sch = S.generate({ employees: team, startDate: '2026-01-05', days: 7 });
  const e = team[0];
  sch.grid[e][0] = 'M';
  sch.grid[e][1] = 'P';
  assert.ok(S.validate(sch).some((i) => i.type === 'rest' && i.employee === e));
});

test('CSV berisi header dan satu baris per karyawan', () => {
  const sch = S.generate({ employees: team, startDate: '2026-01-05', days: 3 });
  const lines = S.toCSV(sch).split('\n');
  assert.strictEqual(lines.length, team.length + 1);
  assert.ok(lines[0].startsWith('Nama,2026-01-05'));
});

test('data/db.json valid dan bisa dipakai untuk membuat jadwal', () => {
  const db = require('../data/db.json');
  assert.ok(Array.isArray(db.employees) && db.employees.length > 0);
  assert.deepStrictEqual(db.shifts.map((s) => s.code), ['P', 'S', 'M', 'L']);
  const ids = new Set(db.employees.map((e) => e.id));
  assert.strictEqual(ids.size, db.employees.length, 'id karyawan harus unik');
  db.leaves.forEach((l) => assert.ok(ids.has(l.employeeId), 'cuti merujuk karyawan yang tidak ada'));
  const sch = S.generate({ ...db.settings, employees: db.employees.map((e) => e.name) });
  assert.deepStrictEqual(S.validate(sch), []);
});
