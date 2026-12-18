# Scheduler Shift Pagi, Siang, Malam

Aplikasi web sederhana (tanpa server, tanpa build) untuk membuat jadwal shift karyawan.

| Kode | Shift | Jam |
|------|-------|-----|
| P | Pagi | 07:00–15:00 |
| S | Siang | 15:00–23:00 |
| M | Malam | 23:00–07:00 |
| L | Libur | – |

![Tampilan](docs/screenshot.png)

## Cara pakai

1. Buka `index.html` di browser (cukup klik dua kali file-nya).
2. Isi nama karyawan, tanggal mulai, jumlah hari, dan kebutuhan orang per shift.
3. Klik **Buat jadwal**. Klik **Acak ulang** untuk variasi lain.
4. Klik sel di tabel untuk mengubah shift secara manual. Pelanggaran aturan langsung ditandai merah.
5. **Unduh CSV** untuk dibuka di Excel/Google Sheets, atau **Cetak**.

Data tersimpan otomatis di browser (localStorage).

## Aturan yang dipakai

- Setiap shift terisi sesuai jumlah orang yang dibutuhkan.
- Istirahat cukup: tidak boleh **Siang → Pagi**, **Malam → Pagi**, atau **Malam → Siang** di hari berikutnya.
- Maksimal hari kerja berturut-turut (default 6) dan shift malam berturut-turut (default 3).
- Tanggal cuti per karyawan dihormati.
- Beban kerja dan jumlah shift malam dibagi serata mungkin.

Kalau karyawan tidak cukup untuk memenuhi aturan, aplikasi menampilkan shift mana yang kekurangan orang.

## Struktur

- `scheduler.js` — logika penjadwalan (bisa dipakai di browser maupun Node).
- `app.js`, `index.html`, `style.css` — antarmuka.
- `test/` — tes otomatis, jalankan dengan `npm test` (Node 18+).
