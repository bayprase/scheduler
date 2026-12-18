# Scheduler Shift Pagi, Siang, Malam

Aplikasi web statis untuk membuat jadwal shift karyawan, dibuat dengan **HTML**, **Tailwind CSS**, dan **vanilla JavaScript**. Datanya disimpan di file JSON (`data/db.json`).

**Demo:** https://bayprase.github.io/scheduler/

| Kode | Shift | Jam |
|------|-------|-----|
| P | Pagi | 07:00–15:00 |
| S | Siang | 15:00–23:00 |
| M | Malam | 23:00–07:00 |
| L | Libur | – |

![Tampilan](docs/screenshot.png)

## Fitur

- Kelola karyawan (nama, jabatan) dan cuti langsung dari halaman.
- Atur tanggal mulai, jumlah hari (maks 62), dan jumlah orang per shift.
- Jadwal dibuat otomatis dengan aturan:
  - tidak boleh **Siang → Pagi**, **Malam → Pagi**, atau **Malam → Siang** di hari berikutnya (istirahat cukup);
  - maksimal hari kerja beruntun (default 6) dan shift malam beruntun (default 3);
  - tanggal cuti dihormati;
  - beban kerja dan shift malam dibagi serata mungkin.
- Klik sel untuk mengganti shift secara manual; pelanggaran aturan ditandai merah.
- Unduh CSV (Excel / Google Sheets) dan cetak.

## Database JSON

`data/db.json` adalah data awal aplikasi:

```json
{
  "settings":  { "startDate": "2026-12-21", "days": 14, "need": { "P": 2, "S": 2, "M": 1 }, ... },
  "shifts":    [ { "code": "P", "name": "Pagi", "start": "07:00", "end": "15:00" }, ... ],
  "employees": [ { "id": 1, "name": "Andi", "position": "Operator" }, ... ],
  "leaves":    [ { "employeeId": 1, "date": "2026-12-25", "note": "Cuti Natal" } ],
  "schedule":  null
}
```

Karena situsnya statis (GitHub Pages), browser tidak bisa menulis langsung ke file tersebut. Alurnya:

1. Saat dibuka pertama kali, aplikasi membaca `data/db.json`.
2. Setiap perubahan disimpan otomatis di browser (localStorage).
3. Klik **Ekspor db.json** untuk mengunduh data terbaru, lalu ganti `data/db.json` di repo dan commit supaya jadi data bersama.
4. **Impor JSON** memuat file db.json lain; **Reset data** kembali ke isi `data/db.json`.

## Menjalankan di komputer

Karena data dibaca dengan `fetch`, buka lewat server lokal (bukan klik dua kali file):

```bash
npm install
npm start          # http://localhost:3000
```

Kalau mengubah kelas Tailwind di `index.html` atau `js/`, build ulang CSS:

```bash
npm run build      # sekali
npm run dev        # otomatis saat file berubah
```

Tes otomatis: `npm test` (Node 18+).

## Struktur

```
index.html              halaman (kelas Tailwind)
src/input.css           sumber Tailwind
assets/css/style.css    hasil build Tailwind (di-commit agar bisa langsung dipakai GitHub Pages)
js/scheduler.js         logika penjadwalan (browser & Node)
js/app.js               antarmuka
data/db.json            database JSON
test/                   tes otomatis
```
