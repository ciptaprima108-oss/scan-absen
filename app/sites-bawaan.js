/* DIRAKIT OTOMATIS dari sites.json (repo Pages whl-site) oleh alat/buat-sites-bawaan.mjs — jangan diedit tangan.
 * WHL App pilih-site-appwhl-10des: dipakai hanya kalau sites.json online belum pernah terbaca di HP ini. */
window.WHL_SITES_BAWAAN = {
 "format": 1,
 "diperbarui": "2026-12-10",
 "catatan": "Daftar site APK WHL multi-site. Ganti alamat server / tambah site = ubah file ini di repo Pages whl-site, TANPA build ulang APK. Nilai berawalan ISI_ = belum diisi (site tidak dipakai untuk login).",
 "catatan_menu": "Per site MENU = kartu tambahan khusus site itu: alamat = alamat dasar site (dasar: INPUTDO/DASH/ABSEN) + ?mode=<mode>, tampil untuk peran di daftar peran.",
 "catatan_atur": "Per site: SEMBUNYI = dihapus dari site itu, BEKU = dibekukan sementara (hapus id dari daftar = nyala lagi, tanpa build ulang). Dua-duanya tidak tampil. id: jalan, hazard, poin, kuis, kuesioner, nilai, app:<nama kartu Aplikasi>, kartu:<pos|ritase|gps|subcon|insiden|do|solar|input>.",
 "rilis": "https://ciptaprima108-oss.github.io/whl-site/rilis/",
 "sites": [
  {
   "kode": "SERVO",
   "nama": "SITE SERVO",
   "label": "SERVO",
   "warna": "#1565C0",
   "DASH": "https://script.google.com/macros/s/AKfycbzqJ0nKotpl-TjuTHLTMcOZpYZSeWdE9VWHFw0h712aoMagPDZJMQ--7W-kDtCxPvw/exec",
   "ABSEN": "https://script.google.com/macros/s/AKfycbyJBXvN79b4y9eunDSRigMXmDOS4kW3K5ZF0ZEbGCKT1-WPqi-zEica0r7M__-dqwqhDQ/exec",
   "INPUTDO": "https://script.google.com/macros/s/AKfycbyKhvU4gKQZuD63XdBMpHuBO52c7XX1sYnfkG9eBbZheulntIPJGS8iFdpvhIx8ADSb/exec",
   "GASPOL": "",
   "RILIS": "https://ciptaprima108-oss.github.io/whl-site/rilis/",
   "FITUR": {
    "GPS": true,
    "FORUM": true,
    "KUOTA107": true
   },
   "APP": {
    "GPS": "https://script.google.com/macros/s/AKfycbzqJ0nKotpl-TjuTHLTMcOZpYZSeWdE9VWHFw0h712aoMagPDZJMQ--7W-kDtCxPvw/exec?mode=gps",
    "INSIDEN": "https://script.google.com/macros/s/AKfycbwYC0wJcbDt4jrvuKnWe9L_2Xe1AD25tRTGz-4ffAbi5ojTDgohcIdDsJ_dkaI3WU5e/exec",
    "KUOTA107": "https://script.google.com/macros/s/AKfycbwCMZzfqXSnNpl0wHb9UIaWcmHOuX-4pKmZmP532go0s3jrqh4pxoKM1oeq1IQtAHI/exec",
    "SOLAR": "https://script.google.com/macros/s/AKfycbwtQwcT7H-sRDTULlgzHWZpXg6g1CMzY5LrLG1hvCRVKOsoCvN4PxejxN8XTDD1VGSW/exec",
    "CEKLIS": "https://script.google.com/macros/s/AKfycbwDI5OEtGGN_IDxuN2rk74_5cjP7LSPYWivm8VUCL-2oZQAS9spOGVaEOb57plcU27-Yw/exec",
    "COMMISSIONING": "https://script.google.com/macros/s/AKfycbz9u33XobIts_QZA6jdBZYii5v-iySnej6SzuyyGCm9zGhyqlztUnp3TnT3ifQeUeQNLA/exec",
    "SCANABSEN": ""
   }
  },
  {
   "kode": "MTB",
   "nama": "SITE MURATARA - BAYUNG",
   "label": "MURATARA - BAYUNG",
   "warna": "#00897B",
   "DASH": "https://script.google.com/macros/s/AKfycbyo-2xo1mEcOIJXlEt_AvTmJIJs8ibHMDPsIhHuKB66aCLJQlEmk60cL8V5v7K2GuNJ/exec",
   "ABSEN": "ISI_URL_ABSEN",
   "INPUTDO": "https://script.google.com/macros/s/AKfycbz7cl-4VKGCOem93XC0Ta7mdcsKMX-o96uLJs97O882BaDY2XTb9gjhzsxkfnXAzWNK/exec",
   "GASPOL": "https://ciptaprima108-oss.github.io/whl-site/gaspol-mtb/index.html?inputdo=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FAKfycbz7cl-4VKGCOem93XC0Ta7mdcsKMX-o96uLJs97O882BaDY2XTb9gjhzsxkfnXAzWNK%2Fexec&pages=https%3A%2F%2Fciptaprima108-oss.github.io%2Fwhl-site%2Fgaspol-mtb%2F",
   "RILIS": "https://ciptaprima108-oss.github.io/whl-site/rilis/",
   "FITUR": {
    "GPS": false,
    "FORUM": false,
    "KUOTA107": false
   },
   "APP": {
    "GPS": "",
    "INSIDEN": "ISI_URL_INSIDEN",
    "KUOTA107": "",
    "SOLAR": "ISI_URL_STOKSOLAR",
    "CEKLIS": "https://script.google.com/macros/s/AKfycbz3QH1y6Q8uTv90BFXzP3JlFg2Nc71FN0c0ZFOyljqwiYRzEfntckoOWkZK95z3JCfp/exec",
    "COMMISSIONING": "ISI_URL_COMMISSIONING",
    "SCANABSEN": ""
   },
   "SEMBUNYI": [
    "app:Generator Laporan",
    "app:Analisa Insiden WHL",
    "app:Absensi WHL",
    "app:Commissioning & Kimper",
    "app:Stok Solar WHL",
    "kartu:gps",
    "kartu:insiden",
    "kartu:ritase"
   ],
   "BEKU": [
    "jalan",
    "hazard",
    "poin",
    "kuis",
    "kuesioner",
    "nilai",
    "kartu:do",
    "kartu:solar",
    "kartu:input"
   ],
   "MENU": [
    {
     "n": "DO Subcon",
     "k": "DO sub con: 3 foto + baca otomatis",
     "ikon": "truk",
     "d": "do",
     "dasar": "INPUTDO",
     "mode": "dosubcon",
     "peran": [
      "admin",
      "pimpinan"
     ],
     "kunci": "Login admin Input DO"
    },
    {
     "n": "Kas Jasa",
     "k": "Kas jasa WHL: deposit & pemakaian",
     "ikon": "kotak",
     "d": "do",
     "dasar": "INPUTDO",
     "mode": "kasjasa",
     "peran": [
      "admin",
      "pimpinan"
     ],
     "kunci": "Login admin Input DO"
    }
   ]
  }
 ]
};
