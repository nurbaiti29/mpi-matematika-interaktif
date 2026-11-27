# Misi Rahasia: Dunia Geometri

Media pembelajaran interaktif Matematika untuk kelas 3 SD. Materi mencakup sisi, sudut, garis sejajar, dan garis tegak lurus, dikemas sebagai petualangan "Perburuan Kunci Geometri".

**Versi online:** https://nurbaiti29.github.io/mpi-matematika-interaktif/

## Cara membuka

1. Buka versi online di atas, atau klik dua kali `Buka MPI.bat` untuk memakai versi offline.
2. Versi offline tidak perlu internet. Semua gambar, audio, video, dan font tersimpan di folder ini.
3. Jika suara tidak otomatis berbunyi, klik tombol **Dengarkan** pada layar. Browser modern membatasi pemutaran audio otomatis.

## Isi media

| Bagian | Isi |
| --- | --- |
| Beranda | Judul, nama detektif, video intro, dan tombol mulai |
| Tujuan Pembelajaran | Empat tujuan sesuai slide sumber, dengan narasi |
| Peta Misi | Tiga stasiun materi dan peti harta karun untuk misi keempat |
| Misi 1 | Mengenali sisi dan sudut pada persegi dan segitiga secara interaktif |
| Misi 2 | Garis sejajar: menggeser panjang garis, jarak tetap, dan tantangan |
| Misi 3 | Garis tegak lurus: video, pemutar sudut hingga 90°, dan contoh |
| Misi 4 | Detektif garis: mengklasifikasi garis pada enam benda sehari-hari |
| Video Pembelajaran | Tiga video: pengantar, pintu rahasia, dan garis tegak lurus |
| Kuis | Tiga soal dengan audio, umpan balik, dan bintang |
| Sertifikat | Nama siswa, jumlah misi, nilai kuis, bintang, tanggal, dan tombol cetak |

## Kontrol

- **Klik/ketuk** sisi dan titik sudut bangun datar untuk menghitung.
- **Geser penggeser** pada Misi 2 dan Misi 3.
- **Klik kartu jawaban** pada kuis dan tantangan.
- Tombol **Dengarkan** membacakan teks dengan suara bahasa Indonesia bila tersedia di perangkat.
- Tombol speaker di kanan atas menyalakan atau mematikan narasi dan efek suara.
- **Cetak Sertifikat** membuka dialog cetak browser. Pilih orientasi lanskap.

## Penyimpanan kemajuan

Kemajuan (nama, misi selesai, bintang kuis, video ditonton) disimpan di `localStorage` browser pada perangkat yang sama. Tombol **Main Lagi** di layar sertifikat menghapus kemajuan setelah konfirmasi.

Jika browser memblokir penyimpanan untuk file lokal, media tetap berjalan, tetapi kemajuan tidak tersimpan. Dalam kasus itu, jalankan lewat server statis lokal atau gunakan browser lain.

## Struktur folder

```
mpi-matematika/
├── index.html
├── Buka MPI.bat
├── README.md
├── css/style.css
├── js/app.js
└── assets/
    ├── audio/      narasi menu, tujuan, dan tiga soal
    ├── fonts/      Baloo 2 (latin)
    ├── img/        karakter, peta, latar menu, poster video
    └── video/      tiga video pembelajaran (8 detik)
```

## Sumber aset

Aset visual, audio, dan video berasal dari folder materi `MPI-Matematika` yang diberikan pengguna:

- `slide 2.jpg` → latar menu (diblur)
- `slide10.jpg` → peta misi
- `karakter (2).jpg` → karakter pemandu dan avatar
- `slide1.mp4`, `slide4.mp4`, `slide7.mp4` → video pembelajaran
- `audioslide2.wav`, `audioslide3.wav`, `audioslide11.wav`, `audioslide12.wav`, `audioslide13.wav` → narasi
- Poster video diekstrak dari ketiga video.

Tampilan materi, diagram, kuis, dan sertifikat dibangun ulang dengan HTML, CSS, dan SVG agar interaktif dan responsif. Slide asli tetap tersimpan di folder sumber.

## Catatan teknis

- Satu halaman statis, tanpa dependensi eksternal atau koneksi internet.
- Navigasi memakai hash (`#menu`, `#misi1`, dan seterusnya) sehingga tombol kembali browser bekerja.
- Efek suara dibuat dengan Web Audio API.
- Sudah diperiksa pada lebar desktop 1440 px dan ponsel 390 px.

## Publikasi GitHub Pages

- Repositori: https://github.com/nurbaiti29/mpi-matematika-interaktif
- Sumber Pages: branch `main`, folder root, dengan `.nojekyll`.
- Situs: https://nurbaiti29.github.io/mpi-matematika-interaktif/
- Setiap push ke `main` memicu build ulang GitHub Pages.