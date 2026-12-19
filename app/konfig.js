/* Alamat mesin (API) di belakang WHL App v2. Semua web app Apps Script milik WHL; app ini cuma klien.
 * Di dalam app (https://localhost tanpa port / capacitor://localhost) alamat ini TIDAK bisa dialihkan.
 * Pengalihan ke server tiruan hanya berlaku saat halaman dibuka dari server uji lokal (ada nomor port),
 * lewat localStorage "whlUji" = {"DASH":"...","ABSEN":"...","INPUTDO":"..."} (lihat uji/server-tiruan.mjs).
 */
(function () {
  var S = 'https://script.google.com/macros/s/';
  var K = {
    VERSI: '4.40', KODE: 457, /* profil-site-driver-19des */ /* app-gaya-a-4.39 */ /* nota-pengajuan-rekening-17des: Pengajuan > 3 jt ikut isian rekening */ /* lembur-per-jam-17des: lembur dihitung per jam penuh */ /* app-gaya-a-4.38 */ /* app-gaya-a-4.37 */ /* app-gaya-a-4.36 */ /* perdin-ttd-app-17des: TTD perdin di App + verifikasi HRD + Export PDF */ /* app-gaya-a-4.35 */ /* app-gaya-a-4.34 */ /* app-gaya-a-4.33 */ /* app-gaya-a-4.32 */ /* app-gaya-a-431-15des */ /* fix-lembur-token-17des: export lembur dari Ruang HRD tidak lagi 'Sesi habis' */ /* fix-lembur-ekspor-17des: export lembur tim PDF/Excel jadi berkas + pesan tetap */ /* app-administrasi24-gabungan-14des */ /* fix-nota-macet-16des: nota macet di Belum terkirim tampil sebabnya + hapus draf */ /* fix-apk-macet-14des: web diterima lagi oleh APK Android + hrd-export-rentang-14des */ /* fix-foto-kk-14des: foto dokumen + form driver */ /* storing-tombol-depan-14des: tombol Storing langsung di papan + keterangan pengawas */ /* rilis-web-428-14des: export rekap HRD + solar tanpa Manual + tanda bot generator */ /* rilis-web-427-14des: putus-lupa-absen + vendor-tanpa-rekening */ /* perdin-sambung-absen-13des */ /* app-generator-12des */ /* app-menu-input-12des */ /* poskontrol-sos-pengawas-12des */ /* app-solar-12des */ /* rekening-vendor-otomatis-12des */ /* nota-bayung-tanpa-afiliasi-12des */ /* kasjasa-tanpa-login-12des */ /* lembur-aturan-12des */ /* dashboard-app-rombak-12des */ /* rilis-gabungan-2-12des: fix-lembur-bugi-7des + hrd-lihat-kasbon-9des */ /* satu-app-whl-12des */ /* rilis-gabungan-11des: dashboard-app-native + ceklis-ga + inventaris + p2h-poskontrol + akses-site */ /* tombol-site-beranda-11des */ /* pilih-site-appwhl-10des */ /* perjalanan-dinas-9des */ /* resign-roster-9des */ /* empid-otomatis-foto-staf-7des */ /* poskontrol-load-failed-6des */ /* lembur-susulan-6des */ /* lembur-foto-ajukan-6des */ /* tambah-bengkel-nota-5des */ /* revisi-ban-tiket-5des */ /* storing-aktif-cetak-4des */ /* lembur-foto-wajib-4des */ /* lembur-sisa-4des */ /* sinkron-tanpa-kartu-4des */ /* driver-resign-app-4des */ /* peran-pantau-owner-rev2-4des */ /* gps-tambah-area-fix-4des */ /* lembur-5jam-semua-3des */ /* lembur-rinci-cek-3des */ /* hrd-kasbon-per-unit-3des */ /* hrd-kasbon-driver-gabung-3des */ /* idcard-gaspol-3des */ /* master-karyawan-3des */ /* kvd-cepat-3des */ /* kimper-app-cek-3des */ /* tutup-buku-otomatis-2des */ /* gaji-app-ikut-gpe-2des */ /* kimper-sementara-id-2des */ /* revisi-tiket-km-2des */ /* kimper-jpg-per-pt-2des */ /* kimper-jpg-absen-divisi-2des */ /* app-lemot-2des */ /* bpjs-karyawan-1des */ /* lembur-aju-sendiri-1des */ /* lembur-export-tanpa-kop-1des */ /* lembur-export-1des */ /* kimper-sementara-cek-ulang-1des */ /* kimper-sementara-app-1des */ /* pending-alasan-baru-1des */ /* cuti-1tahun-bukti-1des */ /* KODE = versionCode APK (dipakai cek pembaruan di browser; di APK dibaca dari Android) */
    RILIS: 'https:' + '/' + '/ciptaprima108-oss.github.io/scan-absen/rilis/', /* v3.3 pembaruan dari dalam app: versi.json + APK */
    DASH: S + 'AKfycbzqJ0nKotpl-TjuTHLTMcOZpYZSeWdE9VWHFw0h712aoMagPDZJMQ--7W-kDtCxPvw/exec',     /* DASHBOARD: Pusat WHL */
    ABSEN: S + 'AKfycbyJBXvN79b4y9eunDSRigMXmDOS4kW3K5ZF0ZEbGCKT1-WPqi-zEica0r7M__-dqwqhDQ/exec',  /* Absensi Tambang: api abm */
    INPUTDO: S + 'AKfycbyKhvU4gKQZuD63XdBMpHuBO52c7XX1sYnfkG9eBbZheulntIPJGS8iFdpvhIx8ADSb/exec', /* Input DO: ?mode=kpi, profil */
    ASET_JAUH: (function () { try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) { return false; } })() ? 'https:' + '/' + '/ciptaprima108-oss.github.io/scan-absen/app/' : '', /* fix-apk-macet-14des: gambar hiasan yang tidak ikut diunduh APK (video kepala, hujan, ikon MURATARA) diambil dari Pages; web/iPhone = '' (tidak berubah) */
    UJI: false,
    JAM_KUNCI: 4, /* v3.33 (Reza 17 Nov): app tidak dibuka >= 4 jam -> akun biometrik masuk lagi; < 4 jam langsung kembali ke layar terakhir (layar.js) */
    /* v3.32 (Reza 17 Nov): akun full time tanpa kotak Absen/Lembur melayang di Beranda (menu Kehadiran tetap ada). Server boleh juga kirim user.tanpaKotakAbsen. */
    TANPA_KOTAK_ABSEN: ['WHL-01001'], /* Pak FANZA DWIYAN PRASETYA (pimpinan, full time) */
    /* tahap1-16nov: label "Baru" = 7 hari sejak tanggal rilis (06.00 WIB) DAN belum pernah dibuka di HP ini (localStorage whlBaruDibuka).
       Fitur tanpa tanggal di sini tidak pernah dapat label. id = id ikon Atur Beranda (kehadiran, nota, laba, gaji, kasbon, dokkas, kotak, proyeksi, kelolaBanner, app:<nama>). */
    KSN_WAJIB: true, /* kuesioner-wajib-25nov: false = gerbang kuesioner wajib mati dari app (sakelar utama tetap di server: KSN_WAJIB / KSD_WAJIB) */
    RILIS_FITUR: {
      nota: '2026-11-14', laba: '2026-11-15', gaji: '2026-11-15', kasbon: '2026-11-15', dokkas: '2026-11-15', kehadiran: '2026-12-01' /* app-lemot-2des: cuti H-7, export/foto/ajuan lembur (dulu 2026-11-15) */,
      kuis: '2026-11-24', /* kuis-karyawan-24nov: Kuis safety kini juga karyawan -> label "Baru" 7 hari; ganti ke tanggal rilis */
      drvProfil: '2026-11-17', drvDo: '2026-11-17', p2h: '2026-11-18' /* v3.37 P2H saya */, drvDok: '2026-11-17', katalog: '2026-11-17', jalan: '2026-11-17', hazard: '2026-11-17', hazardCek: '2026-11-17' /* v3.30 tahap 3-6 */, poin: '2026-11-17', peringkat: '2026-11-17', poinAcc: '2026-11-17', poinRekap: '2026-11-17', hubHazard: '2026-11-17', hubGaji: '2026-11-17', hubPoin: '2026-11-17' /* v3.31 ikon gabungan */, roster: '2026-11-17' /* app-tahap36 C */, nilaiRekan: '2026-11-17', ksd: '2026-11-17', kelolaUser: '2026-11-24' /* v3.51 Kelola user (ganti ke tanggal rilis) */, database: '2026-11-25' /* v3.54 Database (ganti ke tanggal rilis) */, posKontrol: '2026-12-01' /* v3.56 Pos Kontrol di app; app-lemot-2des: ⏸ Pending (dulu 2026-11-25) */, kimperSementara: '2026-12-01' /* app-lemot-2des */, p2hIsi: '2026-11-26' /* v3.60 Isi P2H di app (ganti ke tanggal rilis) */ /* v3.36 poin karyawan: Nilai rekan (staf) + Nilai staf (kuesioner driver) */ /* v3.29 menu driver: isi tanggal sesuai hari rilis */
    }
  };
  try {
    if (location.port && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      var u = JSON.parse(localStorage.getItem('whlUji') || 'null');
      if (u) { ['DASH', 'ABSEN', 'INPUTDO'].forEach(function (k) { if (u[k]) K[k] = u[k]; }); K.UJI = true; }
    }
  } catch (e) { /* abaikan */ }
  window.WHL_KONFIG = K;
})();
