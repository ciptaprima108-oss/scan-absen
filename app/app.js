/* WHL App v2 — layar asli Pusat WHL (login, beranda, unit, absen, aplikasi, akun/profil & KPI). */
(function () {
  'use strict';
  var K = window.WHL_KONFIG, T = window.WHL_TIRUAN, API = window.WHL_API, Simpan = API.Simpan, R = window.WHL_RASA;
  var KUNCI_SESI = 'whlV2Sesi', KUNCI_TEMA = 'whlV2Tema', KUNCI_ABM = 'abmToken';
  var $ = function (i) { return document.getElementById(i); };
  var SITE = window.WHL_SITE, LAIN = !!(SITE && SITE.lain()), SU = function (k) { return SITE ? SITE.app(k) : ''; }, GPSU = function (u) { return LAIN ? SU('GPS') : u; }; /* pilih-site-appwhl-10des: LAIN = site selain SERVO (SERVO = perilaku lama) */
  var SESI = null, D = {}, tab = 'beranda', ABSEN = null, KPI = null, PROFIL = null, saringUnit = 'semua', cariUnit = '', cariApp = '', KSN = null, FORUM = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function angka(n) { return Number(n || 0).toLocaleString('id-ID'); }
  function roti(t) { var r = $('roti'); r.textContent = t; r.classList.add('tampil'); clearTimeout(roti.t); roti.t = setTimeout(function () { r.classList.remove('tampil'); }, String(t || '').length > 70 ? 7000 : 2800); /* bersih-bug-23des: kabar panjang sempat dibaca */ }
  function inisial(n) { var p = String(n || '?').trim().split(/\s+/); return ((p[0] || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase(); }
  function contoh() { return API.Pusat.asli() ? '' : '<span class="chip contoh">contoh</span>'; }
  function layar(nama) { ['layarMuat', 'layarLogin', 'layarApp'].forEach(function (l) { $(l).classList.toggle('sembunyi', l !== nama); }); }
  function jalanJam() { var d = new Date(Date.now() + (7 * 60 + new Date().getTimezoneOffset()) * 60000), p = function (n) { return ('0' + n).slice(-2); }; $('jam').textContent = p(d.getHours()) + '.' + p(d.getMinutes()); }
  function hariIniWib() { var d = new Date(Date.now() + (7 * 60 + new Date().getTimezoneOffset()) * 60000), p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function geserTgl(t, n) { var d = new Date(t + 'T12:00:00'); d.setDate(d.getDate() + n); var p = function (x) { return ('0' + x).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  /* ---------- tema ---------- */
  function pasangTema(t) { var gelap = t === 'gelap'; document.documentElement.setAttribute('data-tema', gelap ? 'gelap' : 'terang'); var mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.setAttribute('content', gelap ? '#0D2A55' : '#1565C0'); var b = document.getElementById('btnTema'); if (b) b.textContent = gelap ? '☀️' : '🌙'; }
  function pasangSuara() { var b = document.getElementById('btnSuara'); if (b) { b.textContent = R.setel.suara ? '🔊' : '🔇'; b.setAttribute('aria-pressed', R.setel.suara ? 'true' : 'false'); } }
  var IK = window.WHL_IKON;
  Array.prototype.forEach.call(document.querySelectorAll('[data-ikon]'), function (e) { e.innerHTML = IK(e.getAttribute('data-ikon')); });
  var temaUji = false;
  var SN = window.WHL_SUASANA; /* suasana-12des: tema Otomatis ikut siang/malam (sumber sama dengan GPS 3D) */
  if (SN) { SN.saat(function () { if (!temaUji && document.documentElement.getAttribute('data-tema') !== SN.tema()) pasangTema(SN.tema()); }); if (!temaUji) pasangTema(SN.tema()); }
  Simpan.ambil('whlV2TemaVer').then(function (v) {
    if (SN) return Simpan.ambil(KUNCI_TEMA).then(function (t) { if (!SN.pernah()) SN.aturMode(v === 'superapp' && t === 'gelap' ? 'gelap' : 'otomatis'); if (!temaUji) pasangTema(SN.tema()); });
    if (v === 'superapp') return Simpan.ambil(KUNCI_TEMA).then(function (t) { if (!temaUji) pasangTema(t); });
    /* v2.18: pertama kali buka tampilan super-app -> setelan tema lama diganti terang (biru-putih WHL); sesudah itu pilihan orang dipakai lagi */
    if (!temaUji) pasangTema('terang'); Simpan.taruh(KUNCI_TEMA, 'terang'); Simpan.taruh('whlV2TemaVer', 'superapp');
  });

  /* ---------- sesi ---------- */
  var KUNCI_TERBUKA = 'whlV2SesiTerbuka';
  function simpanSesi() {
    try { if (SESI && SESI.tokenAbm) localStorage.setItem(KUNCI_ABM, SESI.tokenAbm); else localStorage.removeItem(KUNCI_ABM); } catch (e) { /* */ }
    /* v3.9: akun dengan masuk biometrik -> sesi hanya hidup selama app terbuka (sessionStorage); di HP tersimpan TERENKRIPSI (biometrik.js) */
    try { if (SESI && SESI.bio) sessionStorage.setItem(KUNCI_TERBUKA, JSON.stringify(SESI)); else sessionStorage.removeItem(KUNCI_TERBUKA); } catch (e) { /* */ }
    try { if (window.WHL_LAYAR) window.WHL_LAYAR.simpanSesi(SESI && SESI.bio ? SESI : null); } catch (e) { /* */ } /* v3.33 layar.js */
    return Simpan.taruh(KUNCI_SESI, SESI && !SESI.bio ? JSON.stringify(SESI) : null);
  }
  /* v3.43 (audit 20 Nov #4/#5): data modul akun lama dibuang dari memori (Keluar, sesi habis, kunci 4 jam) */
  function bersihModul() {
    try { if (window.WHL_MENUINPUT) window.WHL_MENUINPUT.lupakan(); } catch (e) { /* */ } /* app-menu-input-12des */
    HI = null; /* angka Hari ini */
    try { if (window.WHL_GENERATOR) window.WHL_GENERATOR.lupakan(); } catch (e) { /* */ } /* app-generator-12des */
    try { if (API.Pusat.lupakanSimpanan) API.Pusat.lupakanSimpanan(); } catch (e) { /* */ }
    ['WHL_SOLAR' /* app-solar-12des */, 'WHL_HRD' /* app-peran-hrd-26nov */, 'WHL_DRIVER', 'WHL_P2H', 'WHL_GAJI', 'WHL_KASBON', 'WHL_DOKKAS', 'WHL_GAJIMTB', 'WHL_GAJIPSU', 'WHL_EKSBAY', 'WHL_LSD', 'WHL_LUPA', 'WHL_NOTA_EDIT', 'WHL_LEMBURTIM', 'WHL_BPJS' /* bersih-bug-23des */, 'WHL_ABSENAPP' /* app-absensi-12des */, 'WHL_REKAPTELAT' /* rekap-telat-app-2jan */, 'WHL_LEMBUR', 'WHL_LABA', 'WHL_KOMAPP' /* app-commissioning-12des */, 'WHL_KATALOG', 'WHL_POIN', 'WHL_ADMAPP' /* app-administrasi-12des */, 'WHL_INSAPP' /* app-insiden-12des */, 'WHL_PERINGKAT', 'WHL_IZIN', 'WHL_ASISTEN', 'WHL_NOTA', 'WHL_ROSTER', 'WHL_CUTI4X' /* cuti-4x-hardi-alna-24des */, 'WHL_KUIS', 'WHL_KUIS_STAF', 'WHL_POIN_STAF', 'WHL_KSD', 'WHL_KASJASA' /* app-kasjasa-12des */, 'WHL_ARUSDANA' /* arus-dana-cps-21des */, 'WHL_OL' /* dokumen-ol-22des */, 'WHL_SLIP' /* slip-gaji-staf-24des */, 'WHL_KARYAWAN', 'WHL_KU', 'WHL_DOSUBCON' /* app-dosubcon-12des */, 'WHL_PDB', 'WHL_PK', 'WHL_KSNW', 'WHL_GPSAPP' /* app-gps-12des */, 'WHL_KS' /* kimper-sementara-app-1des */, 'WHL_KUOTA' /* app-kuota107-12des */, 'WHL_GA' /* ceklis-ga-hardi-11des */, 'WHL_INV' /* inventaris-ke-app-11des */].forEach(function (n) {
      try { var m = window[n]; if (m && typeof m.lupakan === 'function') m.lupakan(); } catch (e) { /* satu modul gagal, yang lain tetap dibersihkan */ }
    });
  }
  function keLogin(pesan) {
    LOGIN_PESAN = pesan || ''; if (/^Sesi habis/.test(LOGIN_PESAN) && SESI && SESI.tokenPusat) TOKEN_TOLAK = SESI.tokenPusat; /* sesi-habis-jelas-23des */
    if (window.WHL_PANTAU) try { window.WHL_PANTAU.lupakan(); } catch (eP) { /* */ } /* peran-pantau-owner-28nov */
    var adaSesi = !!SESI; bersihModul(); if (adaSesi) tutupLapisSemua(); /* bersih-bug-23des: layar yang masih terbuka (mis. Gaji MURATARA) tidak menutupi layar masuk; panggilan kedua tidak menyapu keypad PIN */ SESI = null; D = {}; ABSEN = null; KPI = null; PROFIL = null; KSN = null; if (window.WHL_KSN) window.WHL_KSN.lupa(); if (window.WHL_FORUM) window.WHL_FORUM.keluar(); FORUM = null; lepasPush(); simpanSesi();
    $('pesanLogin').textContent = pesan || ''; sibuk(false); layar('layarLogin'); gambarBioLogin(); gambarSiteLogin(); /* pilih-site-appwhl-10des */
  }

  /* ---------- v3.9 MASUK BIOMETRIK (Face ID / Touch ID / sidik jari HP) ---------- */
  var BIO = null, bioGanti = false, LOGIN_PESAN = '', TOKEN_TOLAK = '';
  /* sesi-habis-jelas-23des: masa berlaku tertulis di token (id|batas|versi); lewat = Face ID tidak memulihkan sesi mati, langsung minta PIN */
  function tokenLewat(t) { try { var a = String(t || '').split('.')[0].replace(/-/g, '+').replace(/_/g, '/'); while (a.length % 4) a += '='; var n = Number(atob(a).split('|')[1]); return n > 0 && n < Date.now(); } catch (e) { return false; } }
  function bioLabel() { return BIO && BIO.label ? BIO.label : 'biometrik HP'; }
  function bioJudul() { return /Face ID/.test(bioLabel()) ? 'Face ID' : 'sidik jari / wajah'; }
  function gambarBioLogin() {
    var el = $('bioMasuk'); if (!el || !window.WHL_BIO) return;
    window.WHL_BIO.daftar().then(function (L) {
      var x = L[0];
      if (!x || bioGanti) { el.innerHTML = L.length && bioGanti ? '<button type="button" class="tKecil bioKembali" data-bio="kembali">← Kembali ke ' + esc(String(x.nama).split(' ')[0]) + '</button>' : ''; $('kartuLogin').classList.remove('sembunyi'); return; }
      $('kartuLogin').classList.add('sembunyi');
      el.innerHTML = '<div class="kartu bioKartu"><span class="bioAva">' + esc(inisial(x.nama)) + '</span><div class="kecil">Masuk sebagai</div><b class="bioNama">' + esc(x.nama) + '</b><div class="kecil">' + esc(x.id) + '</div>'
        + '<button type="button" class="tUtama bioTombol" data-bio="masuk">' + IK('absen') + ' Masuk dengan ' + esc(x.mode === 'android' ? 'sidik jari / wajah' : 'Face ID') + '</button>'
        + '<div class="bioBaris"><button type="button" class="tKecil" data-bio="pin">Pakai PIN</button><button type="button" class="tKecil" data-bio="ganti">Ganti akun</button></div>'
        + '<div class="pesan" id="bioPesan">' + esc(LOGIN_PESAN) + '</div></div>'; /* sesi-habis-jelas-23des: alasan keluar ikut tampil di kartu Face ID */
    });
  }
  function bioMasuk() {
    window.WHL_BIO.daftar().then(function (L) {
      var x = L[0]; if (!x) return; var ps = $('bioPesan'); if (ps) ps.textContent = '';
      window.WHL_BIO.buka(x.id).then(function (teks) {
        var s = JSON.parse(teks);
        if (s.tokenPusat && (s.tokenPusat === TOKEN_TOLAK || tokenLewat(s.tokenPusat))) { pesanKunci = 'Sesi masuk sudah habis, masukkan PIN sekali.'; $('inId').value = x.id; bioGanti = true; gambarBioLogin(); lanjut(); return; } /* sesi-habis-jelas-23des */
        LOGIN_PESAN = ''; s.bio = true; SESI = s; simpanSesi(); R.bunyi('sukses'); R.getar('sukses'); mulaiApp();
      }, function (e) {
        var m = String(e && e.message || e);
        if (/dibatalkan/.test(m)) return;
        if (/berubah|hilang|tidak ada|tidak bisa dipakai/.test(m)) window.WHL_BIO.hapus(x.id).then(function () { $('inId').value = x.id; bioGanti = false; gambarBioLogin(); });
        R.bunyi('gagal'); if (ps) ps.textContent = 'Biometrik gagal: ' + m + '. Pakai PIN.';
      });
    });
  }
  /* sesi server habis / PIN diganti / akun nonaktif / keluar -> kunci biometrik akun itu dibuang */
  function bioGugur(id) { if (window.WHL_BIO && id) return window.WHL_BIO.hapus(id); return Promise.resolve(); }
  function bioTawarkan() {
    if (!window.WHL_BIO || !SESI || SESI.mode !== 'asli' || SESI.bio) return;
    var id = SESI.idProfil || SESI.idKetik, k = window.WHL_BIO.kunciAkun(id);
    Promise.all([window.WHL_BIO.tersedia(), Simpan.ambil('whlBioTolak_' + k), window.WHL_BIO.info(id)]).then(function (r) {
      BIO = r[0]; if (!r[0].ada || r[1] || r[2]) return;
      setTimeout(function () {
        R.tanya({ judul: 'Masuk pakai ' + bioJudul() + ' berikutnya?', ket: 'Tidak perlu ketik PIN tiap buka app. Yang memeriksa ' + bioLabel() + ' adalah HP kamu sendiri; data wajah / sidik jari tidak dikirim ke mana pun. Bisa dimatikan di Akun.', ya: 'Aktifkan', tidak: 'Nanti saja' }).then(function (y) {
          if (y) bioAktifkan(); else Simpan.taruh('whlBioTolak_' + k, '1');
        });
      }, 1600);
    });
  }
  function bioAktifkan() {
    if (!SESI) return; var id = SESI.idProfil || SESI.idKetik, salin = JSON.parse(JSON.stringify(SESI)); delete salin.bio;
    return window.WHL_BIO.aktifkan(id, SESI.namaLengkap || SESI.user.nama, JSON.stringify(salin)).then(function (mode) {
      SESI.bio = true; SESI.bioMode = mode; simpanSesi(); R.bunyi('sukses'); R.getar('sukses');
      roti(mode === 'gerbang' ? 'Aktif. Catatan: peramban ini belum mendukung kunci passkey penuh, Face ID dipakai sebagai gerbang app.' : 'Masuk biometrik aktif. Buka app berikutnya cukup ' + bioJudul() + '.');
      if (tab === 'akun') gambar();
    }, function (e) { if (!/dibatalkan/.test(String(e && e.message))) { R.bunyi('gagal'); roti('Biometrik belum bisa diaktifkan: ' + (e && e.message || e)); } });
  }
  function bioMatikan() {
    if (!SESI) return; var id = SESI.idProfil || SESI.idKetik;
    bioGugur(id).then(function () { SESI.bio = false; delete SESI.bioMode; simpanSesi(); roti('Masuk biometrik dimatikan. App tetap masuk otomatis di HP ini.'); if (tab === 'akun') gambar(); });
  }
  function barisOnline() {
    if (!window.WHL_ONLINE || !forumTampil()) return '';
    var on = window.WHL_ONLINE.tampil();
    return '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Tampilkan status online saya</b><div class="kecil">Kalau nyala, staf & driver lain bisa melihat kamu sedang online / terakhir aktif.</div></div><button type="button" class="saklar' + (on ? ' on' : '') + '" data-aksi="online" role="switch" aria-checked="' + on + '" aria-label="Tampilkan status online"><i></i></button></div>';
  }
  function barisBio() {
    if (!window.WHL_BIO || !SESI || SESI.mode !== 'asli') return '';
    var ada = BIO && BIO.ada;
    return '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Masuk pakai ' + esc(bioJudul()) + '</b><div class="kecil">'
      + (SESI.bio ? 'Aktif. Tiap app dibuka, cukup ' + esc(bioLabel()) + '. Gugur sendiri kalau PIN diganti atau sesi habis.' : ada ? 'Tanpa ketik PIN tiap buka app. Data biometrik tetap di HP.' : esc((BIO && BIO.alasan) || 'Memeriksa...')) + '</div></div>'
      + '<button type="button" class="saklar' + (SESI.bio ? ' on' : '') + '" data-aksi="bio" role="switch" aria-checked="' + !!SESI.bio + '" aria-label="Masuk biometrik"' + (ada || SESI.bio ? '' : ' disabled') + '><i></i></button></div>';
  }

  /* ---------- LOGIN: nomor kartu -> keypad PIN (pola app bank: PIN diketik di keypad sendiri, bukan keyboard HP) ---------- */
  function pesanLogin(t) { $('pesanLogin').textContent = t || ''; if (t) { R.bunyi('gagal'); R.getar('awas'); } }
  function sibuk(y) { $('tMasuk').disabled = y; $('tMasuk').innerHTML = y ? '<span class="putar"></span> &nbsp;Memeriksa...' : 'Lanjut'; }
  function lanjut() {
    if (SITE && !SITE.aktif()) { gambarSiteLogin(); return; } /* pilih-site-appwhl-10des: pilih site dulu */
    var id = $('inId').value.trim().toUpperCase(); $('inId').value = id; $('inId').blur();
    if (id.replace(/[^A-Z0-9]/g, '').length < 4) { pesanLogin('Isi dulu nomor ID card / NRP kamu, contoh WHL-01003.'); return; }
    if (!navigator.onLine) { pesanLogin('Tidak ada internet. Nyalakan data / WiFi lalu coba lagi.'); return; }
    sibuk(true); $('pesanLogin').textContent = '';
    API.Pusat.deteksi().then(function (asli) { return asli ? API.Pusat.cekKartu(id) : { ok: true }; }).then(function (c) {
      sibuk(false);
      if (!c.ok) { pesanLogin(pesanSite(c.pesan || 'Nomor tidak dikenal. Cek lagi nomor di ID card.')); return; } /* pilih-site-appwhl-10des: salah site = pesan jelas */
      if (c.buatPin) return alurBuatPin(id, c.nama);
      var pk = pesanKunci; pesanKunci = ''; /* v3.34 */
      return R.mintaPin({ judul: 'Masukkan PIN', ket: (pk ? pk + ' ' : '') + (c.nama ? 'Halo ' + c.nama + '. ' : '') + 'PIN Pusat WHL kamu (4 angka)' }, function (pin) { return cobaMasuk(id, pin); });
    }).catch(function (e) { sibuk(false); pesanLogin('Koneksi gagal: ' + e.message + '. Cek internet lalu coba lagi.'); });
  }
  function alurBuatPin(id, nama) {
    var pertama = '';
    return R.mintaPin({ judul: 'Buat PIN baru', ket: 'Halo ' + (nama || '') + '. Pilih 4 angka yang gampang kamu ingat (jangan 1234 / 0000).' }, function (p) { pertama = p; return null; }).then(function (lanjutkan) {
      if (!lanjutkan) return;
      return R.mintaPin({ judul: 'Ulangi PIN baru', ket: 'Ketik sekali lagi PIN yang tadi.' }, function (p) { return p !== pertama ? 'PIN tidak sama. Ketik ulang.' : cobaMasuk(id, p); });
    });
  }
  /** -> Promise<string|null>: pesan salah (keypad bergetar), atau null kalau berhasil masuk */
  /* v3.34 (Reza 17 Nov): akun PIN, app >= JAM_KUNCI jam tidak dibuka -> minta PIN lagi lewat alur masuk biasa (ID terisi, keypad PIN langsung muncul; Batal = layar masuk, lupa PIN tetap jalur lama).
     Tidak dikunci kalau: akun biometrik (punya alurnya sendiri), sesi bukan Pusat asli / ID tidak diketahui, atau HP sedang tanpa internet (dicoba lagi lain kali). */
  function tutupLapisSemua() { Array.prototype.forEach.call(document.querySelectorAll('body > .lapis'), function (l) { l.remove(); }); } /* v3.34: layar yang masih terbuka tidak menutupi layar masuk */
  var pesanKunci = '';
  function kunciPin() {
    if (!SESI || SESI.bio || SESI.mode !== 'asli' || !navigator.onLine) return false;
    var id = String(SESI.idKetik || SESI.idProfil || '').trim().toUpperCase(); if (!id) return false;
    var jam = window.WHL_LAYAR ? window.WHL_LAYAR.jam : 4;
    tutupLapisSemua();
    pesanKunci = 'Sudah lebih dari ' + jam + ' jam tidak dibuka, masukkan PIN lagi.'; keLogin(pesanKunci); $('inId').value = id; setTimeout(lanjut, 250); return true;
  }
  function cobaMasuk(id, pin) { return API.Pusat.deteksi().then(function () { return API.Pusat.asli() ? masukAsli(id, pin) : masukSementara(id, pin); }); } /* app-lemot-2des: layar masuk bisa tampil sebelum ping selesai -> tunggu deteksi dulu */
  /* Pusat sudah punya API: login Pusat (peran & hak dari server), lalu sesi absen mandiri dengan PIN yang sama. */
  function masukAsli(id, pin) {
    return API.Pusat.login(id, pin).then(function (r) {
      if (!r.ok) return r.pesan || 'Gagal masuk.';
      if (r.peran === 'driver' && !driverSiap()) return pastikanDriver().then(function (st) { return st === 'siap' ? lanjutMasukAsli(r, id, pin) : st === 'tidak' ? PESAN_DRIVER_TIDAK : PESAN_SINYAL + ' Ketik PIN lagi untuk coba lagi.'; }); /* v3.38: daftar fungsi belum terbaca (4G lemah) -> ping ulang dulu, bukan langsung ditolak */
      return lanjutMasukAsli(r, id, pin);
    });
  }
  function lanjutMasukAsli(r, id, pin) {
    {
      var token = r.token; delete r.token; delete r.ok;
      var s = { mode: 'asli', tokenPusat: token, tokenAbm: '', abmPesan: '', user: r, idKetik: id, namaLengkap: r.namaLengkap || r.nama, jabatan: r.jabatan || '',
        idProfil: /^WHL-?D/i.test(r.idKartu || '') ? r.idKartu : (r.nrp || r.idKartu || id) };
      if (LAIN) s.site = K.SITE.kode; /* pilih-site-appwhl-10des: sesi bertanda site (SERVO tanpa tanda = sesi lama tetap sah) */
      if (r.peran === 'pantau') { selesaiMasuk(s); return null; } /* peran-pantau-owner-28nov: akun pantau tanpa absen mandiri */
      if (r.peran === 'driver') { selesaiMasuk(s); return null; } /* v3.29: driver tanpa absen mandiri */
      return API.Absen.login(id, pin).then(function (h) {
        if (h.ok) { s.tokenAbm = h.token; s.jabatan = s.jabatan || h.jabatan || ''; } else s.abmPesan = h.pesan || 'Absen mandiri belum bisa dipakai.';
      }, function (e) { s.abmPesan = 'Absen mandiri belum tersambung (' + e.message + ').'; }).then(function () { selesaiMasuk(s); return null; });
    }
  }
  /* Pusat BELUM punya API: identitas & PIN tetap diperiksa server sungguhan (Absensi, api abm). Ringkasan Pusat = data contoh. */
  function masukSementara(id, pin) {
    return API.Absen.login(id, pin).then(function (h) {
      if (!h.ok) return (h.pesan || 'Gagal masuk.') + (/PIN salah/i.test(h.pesan || '') ? '' : '');
      var peran = T.tebakPeran(h.jabatan);
      selesaiMasuk({ mode: 'tiruan', tokenPusat: '', tokenAbm: h.token, abmPesan: '', user: T.infoUser(h.namaLengkap || h.nama, peran), idKetik: id, namaLengkap: h.namaLengkap || h.nama, jabatan: h.jabatan || '' });
      return null;
    });
  }
  /* v3.29 tahap2 (kontrak Armand app-tahap12-16nov §6): driver masuk app; menu driver saja (tanpa Kehadiran, gaji, kasbon, menu admin) */
  function driverSiap() { return !!window.WHL_DRIVER && window.WHL_DRIVER.siap(); }
  /* v3.38 (bug HENDI 18 Nov): ping gagal / lewat 15 dtk di 4G lemah -> daftar fungsi server kosong -> driver dulu ditolak "khusus staf".
     Sekarang: ping ulang sampai 3x (batas 20/25/30 dtk). 'siap' = fungsi driver ada; 'tidak' = server baru terbaca & memang tanpa fungsi driver; 'sinyal' = tetap tidak terbaca. */
  var PESAN_SINYAL = 'Sinyal lemah, daftar fitur server belum terbaca. Cek internet lalu coba lagi.';
  var PESAN_DRIVER_TIDAK = 'Fitur driver belum aktif di server Pusat WHL. Hubungi admin WHL.';
  function pastikanDriver(coba) {
    coba = coba || 0;
    if (driverSiap()) return Promise.resolve('siap');
    if (coba > 0 && API.Pusat.dikenal() && API.Pusat.baruDicek()) return Promise.resolve('tidak');
    if (coba >= 3) return Promise.resolve(API.Pusat.dikenal() && API.Pusat.baruDicek() ? 'tidak' : 'sinyal');
    var jeda = coba ? new Promise(function (ok) { setTimeout(ok, 1500); }) : Promise.resolve();
    return jeda.then(function () { return API.Pusat.cekUlang(true, 20000 + coba * 5000); }).then(function () { return pastikanDriver(coba + 1); }, function () { return pastikanDriver(coba + 1); });
  }
  function pesanSinyalCoba(ulang) { /* layar masuk: pesan sinyal + tombol Coba lagi (sesi tersimpan tidak dibuang) */
    var p = $('pesanLogin'); p.textContent = PESAN_SINYAL + ' ';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'tUtama'; b.id = 'tCobaDriver'; b.style.marginTop = '10px'; b.textContent = 'Coba lagi';
    b.onclick = function () { p.textContent = ''; ulang(); }; p.appendChild(b);
  }
  function adalahDriver() { return !!SESI && SESI.user.peran === 'driver'; }
  function ctxDriver() { return { sesi: function () { return SESI; }, roti: roti, bukaWeb: bukaWeb, formP2h: function () { bukaWeb(K.DASH + '?mode=p2hharian'); } /* v3.37 cadangan */, sesiHabis: function () { keLogin('Sesi habis. Silakan masuk lagi pakai PIN.'); }, perbarui: function () { try { if (SESI && tab === 'beranda' && !$('layarApp').classList.contains('sembunyi')) gambar(); } catch (e) { /* */ } } }; }
  function ctxPantau() { return { sesi: function () { return SESI; }, roti: roti, lembar: bukaLembar, sesiHabis: function () { keLogin('Sesi habis. Silakan masuk lagi pakai PIN.'); }, keluar: function () { try { if (SESI) bioGugur(SESI.idProfil || SESI.idKetik); } catch (e) { /* */ } keLogin(''); }, tokenBaru: function (t) { if (SESI && t) { SESI.tokenPusat = t; if (SESI.bio) { try { bioGugur(SESI.idProfil || SESI.idKetik); } catch (e) { /* */ } SESI.bio = false; } simpanSesi(); } } }; } /* peran-pantau-owner-28nov */
  var lewatiKenal = false;
  function selesaiMasuk(s) {
    SESI = s;
    return simpanSesi().then(function () { return Simpan.ambil('whlV2Kenal'); }).then(function (kenal) {
      mulaiApp();
      if (kenal || lewatiKenal) { R.bunyi('sukses'); R.getar('sukses'); } else { Simpan.taruh('whlV2Kenal', '1'); if (!(window.WHL_PANTAU && window.WHL_PANTAU.mode(s))) R.onboarding(); /* peran-pantau-owner-28nov */ }
      bioGanti = false;
      /* masuk pakai PIN: kalau akun ini sudah pakai biometrik -> simpan ulang sesi baru (minta biometrik sekali); kalau belum -> tawarkan */
      if (window.WHL_BIO) window.WHL_BIO.info(s.idProfil || s.idKetik).then(function (x) { if (x) setTimeout(function () { R.tanya({ judul: 'Perbarui masuk biometrik?', ket: 'Sesi baru dari PIN disimpan untuk masuk biometrik berikutnya.', ya: 'Perbarui', tidak: 'Matikan' }).then(function (y) { if (y) bioAktifkan(); else bioGugur(s.idProfil || s.idKetik); }); }, 1500); else if (!kenal) setTimeout(bioTawarkan, 9000); else bioTawarkan(); });
    });
  }

  /* ---------- APLIKASI ---------- */
  var APPS = [
    { n: 'Dashboard Produksi', ic: '📊', d: 'ritase', g: 'dash', ik: 'dashProduksi', k: 'Ritase & tonase harian', u: K.DASH },
    { n: 'Generator Laporan', ic: '🖨️', d: 'generator', k: 'Report Hauling, Sub Con & baca form PDF', u: K.DASH + '?mode=generator' },
    { n: 'Menu Input', ic: '📋', d: 'pos', ik: 'menuInput', k: 'Form lapangan: Pos Kontrol, P2H Kelengkapan, Ban, Generator' /* pending-pisah-gantung-1des: Driver Baru pindah ke Data karyawan */, u: K.DASH + '?mode=menu', pkSamping: 1 /* pk-4-jenis-petugas-26nov */ },
    { n: 'Input Pos Kontrol Unit', ic: '🖥️', d: 'pos', ik: 'posKontrol', k: 'Papan live: tunjuk, selesaikan, pending · 📺 layar penuh', u: K.DASH + '?mode=maintenance', ke: 'posKontrol', sembunyiApp: 1 /* pk-4-jenis-petugas-26nov */ /* pending-pisah-gantung-1des: Live Monitor diarahkan ke Input Pos Kontrol Unit */ },
    { n: 'GPS TrackSolid', ic: '📍', d: 'gps', k: 'Posisi live, muat/kosong, KM jalan', u: 'https://script.google.com/macros/s/AKfycbzqJ0nKotpl-TjuTHLTMcOZpYZSeWdE9VWHFw0h712aoMagPDZJMQ--7W-kDtCxPvw/exec?mode=gps' /* GPS_KE_DASHBOARD_4DES */ },
    { n: 'Analisa Insiden WHL', ic: '🦺', d: 'insiden', g: 'analisa', k: 'Insiden, PICA, Laporan Awal', id: 'AKfycbwYC0wJcbDt4jrvuKnWe9L_2Xe1AD25tRTGz-4ffAbi5ojTDgohcIdDsJ_dkaI3WU5e' },
    { n: 'Administrasi WHL', ic: '🧮', d: 'do', g: 'inputdo', k: 'DO, uang jalan, voucher, kwitansi & nota', u: K.INPUTDO, kunci: 'Login admin' },
    { n: 'Kuota 107', ic: '🚚', d: 'ritase', ik: 'kuota107', k: 'Bagi kuota 107 ke PORT per vendor', id: 'AKfycbwCMZzfqXSnNpl0wHb9UIaWcmHOuX-4pKmZmP532go0s3jrqh4pxoKM1oeq1IQtAHI' },
    { n: 'Stok Solar WHL', ic: '⛽', d: 'solar', k: 'Solar masuk/keluar tangki POOL 108', id: 'AKfycbwtQwcT7H-sRDTULlgzHWZpXg6g1CMzY5LrLG1hvCRVKOsoCvN4PxejxN8XTDD1VGSW' },
    { n: 'Ceklis Inventaris', ic: '✅', d: 'inventaris', k: 'Aset kantor per ruangan', id: 'AKfycbwDI5OEtGGN_IDxuN2rk74_5cjP7LSPYWivm8VUCL-2oZQAS9spOGVaEOb57plcU27-Yw' },
    { n: 'Absensi WHL', ic: '🪪', d: 'absensi', k: 'Rekap absen, roster', u: K.ABSEN },
    { n: 'Commissioning & Kimper', ic: '📝', d: 'insiden', k: 'Form vendor commissioning & kimper', id: 'AKfycbz9u33XobIts_QZA6jdBZYii5v-iySnej6SzuyyGCm9zGhyqlztUnp3TnT3ifQeUeQNLA' }
  ];
  var INPUT = [
    /* menu-insiden-satu-1des (Fanza: 'hapus aja 1'): INPUT[0] Laporan Awal Kejadian tidak dipakai di INPUT_PERAN lagi (0 data dari menu ini; Laporan Awal tetap ada di dalam Analisa Insiden). Baris dibiarkan supaya nomor urut menu lain tidak bergeser. */
    { ic: '📣', n: 'Laporan Awal Kejadian', k: 'Analisa Insiden · pilih menu 📣 Laporan Awal', id: 'AKfycbwYC0wJcbDt4jrvuKnWe9L_2Xe1AD25tRTGz-4ffAbi5ojTDgohcIdDsJ_dkaI3WU5e' },
    { ic: '🦺', n: 'Input Insiden', k: 'Analisa Insiden · pilih menu ➕ Input Insiden', id: 'AKfycbwYC0wJcbDt4jrvuKnWe9L_2Xe1AD25tRTGz-4ffAbi5ojTDgohcIdDsJ_dkaI3WU5e' },
    { ic: '📇', n: 'Scan Absen (tablet briefing)', k: 'Operator: scan ID card, kamera live', u: 'https://ciptaprima108-oss.github.io/scan-absen/' },
    { ic: '📝', n: 'Commissioning & Kimper', k: 'Form vendor: pilih vendor lalu isi', id: 'AKfycbz9u33XobIts_QZA6jdBZYii5v-iySnej6SzuyyGCm9zGhyqlztUnp3TnT3ifQeUeQNLA' },
    { ic: '🧮', n: 'Administrasi WHL', k: 'DO, uang jalan, voucher, kwitansi & nota', u: K.INPUTDO, kunci: 'Login admin' },
    { ic: '📋', n: 'Menu Input lapangan', k: 'Pos Kontrol, P2H Kelengkapan, Ban, Generator' /* pending-pisah-gantung-1des */, u: K.DASH + '?mode=menu', pkSamping: 1 /* pk-4-jenis-petugas-26nov */ },
    { ic: '🖥️', n: 'Input Pos Kontrol Unit', k: 'Papan live: tunjuk, selesaikan, pending · 📺 layar penuh', u: K.DASH + '?mode=maintenance', ke: 'posKontrol', sembunyiApp: 1 /* pk-4-jenis-petugas-26nov */ /* pending-pisah-gantung-1des */ },
    { ic: '📝', n: 'Pengajuan Izin', k: 'Izin / sakit / cuti', u: K.ABSEN + '?mode=izin', aksi: 'izinAju', ikn: 'dokumen' /* app-lemot-2des (Bugi #4): form web ?mode=izin ditutup sejak Absensi V62 -> form izin di app */ }
  ];
  var INPUT_PERAN = { pimpinan: [6, 5, 4, 1, 2, 3, 7], penuh: [4, 6, 5, 1, 2, 3, 7], pengawas: [6, 5, 7], mekanik: [5, 7], tyreman: [5, 7], karyawan: [7], hrd: [7] /* app-hrd-seperti-karyawan-27nov: seperti karyawan umum */, admin: [4, 7], adminhse: [1, 2, 3, 7], hse: [1, 6, 5, 7], logistik: [7], fuelman: [7], kreatif: [7], driver: [] };
  /* ---------- pilih-site-appwhl-10des: PILIH SITE (SERVO / MURATARA - BAYUNG, daftar dari sites.json) ----------
     Site dipilih di layar depan SEBELUM login dan diingat di HP. HP yang sudah punya sesi (user Servo lama) otomatis = SERVO tanpa ditanya.
     Site selain SERVO: alamat app lain dari sites.json (APP), menu khusus site (MENU), menu SEMBUNYI/BEKU disembunyikan. SERVO = daftar lama persis. */
  if (LAIN) {
    var PETA_APP = { 'GPS TrackSolid': 'GPS', 'Analisa Insiden WHL': 'INSIDEN', 'Kuota 107': 'KUOTA107', 'Stok Solar WHL': 'SOLAR', 'Ceklis Inventaris': 'CEKLIS', 'Commissioning & Kimper': 'COMMISSIONING', 'Laporan Awal Kejadian': 'INSIDEN', 'Input Insiden': 'INSIDEN', 'Scan Absen (tablet briefing)': 'SCANABSEN' };
    APPS.concat(INPUT).forEach(function (a) { var k = PETA_APP[a.n]; if (k) { a.u = SU(k); delete a.id; } });
    APPS.push({ n: 'Mode Kios GASPOL', ic: '📟', d: 'pos', k: 'Tablet pos: GASPOL layar penuh, terbuka otomatis', u: SITE.adaKios && SITE.adaKios() ? K.GASPOL : '' }); /* satu-app-whl-12des: pindahan APK WHL Site, alamat kosong = tidak tampil */
    SITE.menu().forEach(function (m) { /* sites.json MENU: { n, k, ikon, d, dasar: INPUTDO|DASH|ABSEN, mode, peran: [...], kunci } */
      if (!m || !m.n) return; var dasar = String(K[m.dasar || 'INPUTDO'] || ''); if (dasar.indexOf('http') !== 0) return;
      APPS.push({ n: String(m.n), ic: m.ic || '', ik: m.ikon || '', ikn: m.ikon || '', d: m.d || 'do', k: String(m.k || ''), u: m.mode ? dasar + (dasar.indexOf('?') < 0 ? '?' : '&') + 'mode=' + encodeURIComponent(m.mode) : dasar, kunci: m.mode === 'kasjasa' || (m.mode === 'dosubcon' && window.WHL_DOSUBCON) /* app-dosubcon-12des */ ? '' : m.kunci || '', izin: m.mode === 'kasjasa' ? 'kasJasa' : '', peran: Array.isArray(m.peran) ? m.peran : null }); /* kasjasa-tanpa-login-12des */
    });
  }
  function bukanMati(x) { if (!SITE || !x) return true; var id = x[1] === 'Nilai saya' ? 'nilai' : (x[4] || x[2]); return !(SITE.mati(id) || (x[4] && SITE.mati(x[4])) || (x[2] === 'ksn' && SITE.mati('kuesioner')) || (x[2] === 'kg:kuis' && SITE.mati('kuis'))); }
  function pesanSite(p) {
    if (!SITE || !SITE.aktif() || !SITE.banyak() || !/tidak ditemukan|tidak dikenal|tidak terdaftar|belum terdaftar/i.test(String(p || ''))) return p;
    return 'Nomor ini tidak terdaftar di ' + SITE.aktif().nama + '. Kalau kamu kerja di site lain, ketuk "Ganti site" di atas lalu pilih site kamu.';
  }
  function gambarSiteLogin() {
    var ks = $('kartuSite'), tl = $('tSiteLogin'); if (!SITE || !ks) return;
    var s = SITE.aktif(), buka = !s || !!gambarSiteLogin.buka;
    var tk = $('tKiosGaspol'); if (tk) { tk.classList.toggle('sembunyi', buka || !(SITE.adaKios && SITE.adaKios())); tk.onclick = function () { R.getar(); SITE.bukaKios(); }; } /* satu-app-whl-12des: tablet pos, tanpa login */
    ks.classList.toggle('sembunyi', !buka); $('layarLogin').classList.toggle('pilihSite', buka); /* kotak ID & biometrik disembunyikan lewat kelas induk (gambarBioLogin tidak bisa menimpanya) */
    if (buka) $('daftarSite').innerHTML = SITE.daftarHtml(!!s) + (s ? '<button type="button" class="tKecil" data-site-batal="1" style="width:100%">Batal</button>' : '');
    else if (tl) { tl.innerHTML = '<span class="siteTitik" style="box-shadow:none;background:' + esc(s.warna || '#1565C0') + '"></span><span>' + esc(s.nama) + '</span>' + (SITE.banyak() ? '<b>Ganti site ⇄</b>' : ''); tl.classList.remove('sembunyi'); }
  }
  function pasangSiteLogin() {
    if (!SITE) return;
    $('daftarSite').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-site],[data-site-batal]'); if (!b) return; R.getar();
      gambarSiteLogin.buka = false;
      if (b.hasAttribute('data-site-batal')) { gambarSiteLogin(); return; }
      var kode = b.getAttribute('data-site'), lama = SITE.aktif() ? SITE.aktif().kode : '';
      if (kode !== lama) $('pesanLogin').textContent = '';
      if (SITE.pakai(kode)) return; /* site dengan penyimpanan lain -> halaman dimuat ulang */
      gambarSiteLogin(); gambarBioLogin();
    });
    $('tSiteLogin').onclick = function () { if (!SITE.banyak()) return; R.getar(); gambarSiteLogin.buka = true; gambarSiteLogin(); };
    if (!SITE.fitur('FORUM')) { var nf = $('navForum'); if (nf) { nf.style.display = 'none'; if (nf.parentNode) nf.parentNode.style.gridTemplateColumns = 'repeat(4,1fr)'; } } /* site tanpa forum: tombol Forum disembunyikan */
  }
  /* HP yang sudah punya sesi / akun biometrik dari sebelum ada pilih site = user SERVO lama -> SERVO otomatis, tidak ditanya, tidak ter-logout */
  function cekSiteAwal() {
    var ada = false;
    try { var t0 = JSON.parse(sessionStorage.getItem(KUNCI_TERBUKA) || 'null'); ada = !!(t0 && t0.user); } catch (e) { /* */ }
    if (!ada && window.WHL_LAYAR) { try { var t1 = window.WHL_LAYAR.ambilSesi(); ada = !!(t1 && t1.user); } catch (e) { /* */ } }
    return Promise.all([Simpan.ambil(KUNCI_SESI), Simpan.ambil('whlBioDaftar')]).then(function (v) {
      try { var s0 = JSON.parse(v[0] || 'null'); if (s0 && s0.user) ada = true; } catch (e) { /* */ }
      try { var b = JSON.parse(v[1] || '[]'); if (Array.isArray(b) && b.length) ada = true; } catch (e) { /* */ }
      if (ada) SITE.pakai('SERVO');
    });
  }
  function gantiSite() {
    if (!SITE) return;
    SITE.pilih({ saya: true, kelola: !!(SESI && SESI.user && SESI.user.aksesKelola && window.WHL_AKSES_SITE), /* akses-site-11des */ judul: 'Ganti site', ket: 'Pilih site yang mau dibuka. Sesi tiap site disimpan terpisah; site yang belum pernah dibuka minta ID & PIN site itu.' }).then(function (kode) {
      if (kode === '__akses') { if (window.WHL_AKSES_SITE && SESI) window.WHL_AKSES_SITE.buka({ sesi: SESI, api: API.Pusat, roti: roti }); return; } /* akses-site-11des */
      if (!kode || (SITE.aktif() && kode === SITE.aktif().kode)) return;
      var s = SITE.cari(kode) || { nama: kode };
      simpanSesi().then(function () { if (!SITE.pakai(kode, 'Masuk untuk membuka ' + s.nama + '.')) location.reload(); });
    });
  }
  /* profil-site-driver-19des: keterangan site aktif di Akun (Reza 19 Des: "kasih keterangan aktif di site mana") + asal profil bila diambil dari site asal */
  function chipSiteAkun(P, polos) {
    if (!SITE) return '';
    /* tulisan-site-19des: "Aktif di" dikira tempat kerja. Baris 1 = site yang sedang dibuka. Baris 2 "Site asal" HANYA kalau diketahui (profil diambil dari site lain,
       P.siteAsal dari api.js) dan beda dengan site yang dibuka; tidak ditebak. Baris asal profil yang lama digabung ke sini supaya tidak dobel. */
    var s = SITE.aktif() || SITE.cari('SERVO') || { kode: 'SERVO', nama: 'SITE SERVO' }, kA = P && P.siteAsal && P.siteAsal !== s.kode ? P.siteAsal : '', sA = kA ? SITE.cari(kA) : null, asal = kA ? 'Site asal: ' + ((sA && sA.label) || kA) : '';
    if (polos) return '<span class="chip biru chipSiteAktif">📍 Sedang membuka ' + esc(s.nama) + '</span>' + (asal ? '<span class="chip chipSiteAsal">' + esc(asal) + '</span>' : '');
    return '<span class="chipSiteAktif" style="display:inline-flex;align-items:center;gap:6px;margin:10px auto 0;padding:6px 14px;border-radius:999px;background:rgba(0,0,0,.30);border:1px solid rgba(255,255,255,.40);color:#fff;font-size:13.5px;font-weight:800;line-height:1.3;max-width:calc(100% - 12px);display:inline-block;text-align:center">📍 Sedang membuka ' + esc(s.nama) + '</span>' + (asal ? '<span class="chipSiteAsal" style="margin-top:5px;color:#fff;opacity:.9;font-size:13px;font-weight:700">' + esc(asal) + '</span>' : '');
  }
  function barisSite() {
    if (!SITE || !SITE.banyak()) return ''; var s = SITE.aktif() || { nama: 'SITE SERVO' };
    return '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Site: ' + esc(s.nama) + '</b><div class="kecil">Pindah ke site lain. Sesi & data tiap site disimpan terpisah.</div></div><button type="button" class="tKecil" data-aksi="gantiSite">Ganti site ⇄</button></div>';
  }
  function alamat(a) { if (LAIN && a.u && String(a.u).charAt(0) === '?') return ''; /* pilih-site-appwhl-10des: alamat dasar site kosong + '?mode=..' = tidak ada */ return a.u || (a.id ? 'https://script.google.com/macros/s/' + a.id + '/exec' : ''); }
  function appsSaya() { var A = (SESI && SESI.user.apps) || []; return APPS.filter(function (a) {
    if (LAIN && !alamat(a)) return false; /* pilih-site-appwhl-10des: app yang tidak ada di site ini disembunyikan */
    if (SITE && SITE.mati('app:' + a.n)) return false; /* pilih-site-appwhl-10des: sites.json SEMBUNYI/BEKU */
    if (a.g === 'inputdo' && SESI && SESI.user.peran === 'pengawas' && SITE && SITE.aktif && (SITE.aktif() || {}).kode === 'MTB') return true; /* pengawas-inputdo-mtb-19des: Reza "admin dan pengawas bro" - pengawas ikut, HANYA site MURATARA */
    if (a.izin && SESI && typeof SESI.user[a.izin] === 'boolean') return SESI.user[a.izin]; /* kasjasa-tanpa-login-12des: izin per orang (Kelola user) */
    if (a.peran) return A.indexOf('*') >= 0 || (!!SESI && a.peran.indexOf(SESI.user.peran) >= 0); /* pilih-site-appwhl-10des: menu khusus site = per peran */
    return A.indexOf('*') >= 0 || A.indexOf(a.d) >= 0 || (a.g && A.indexOf(a.g) >= 0); }); }
  function bolehUnit() { return !!SESI && ((SESI.user.rinci || []).indexOf('unit') >= 0 || SESI.user.admin || T.UNIT_PERAN.indexOf(SESI.user.peran) >= 0); }
  /* Buka sistem lain yang masih halaman web.
     APK: di WebView yang sama (tombol Back kembali). App web terpasang (iPhone/Android): keluar dari lingkup app -> HP membukanya di
     peramban dalam-app dengan tombol Selesai/tutup untuk kembali. Browser biasa: tab baru, app tetap terbuka di tab ini. */
  function ctxDashApp() { return { lap: function () { window.WHL_PK.buka(ctxDriver(), { lap: 1 }); return true; }, /* laporan-di-dashboard-27des */ km: function () { return hitungProyeksi(); }, /* dashboard-target-km-27des */ sesi: function () { return SESI; }, roti: roti, sesiHabis: function () { keLogin('Sesi habis. Silakan masuk lagi pakai PIN.'); }, lengkap: function (u) { bukaWeb.lengkap = true; try { bukaWeb(u || K.DASH); } finally { bukaWeb.lengkap = false; } }, p2h: function () { window.WHL_P2H.buka(ctxDriver()); }, /* dashboard-app-rombak-12des */ pk: function (l) { if (!(window.WHL_PK && window.WHL_PK.boleh(SESI))) return false; window.WHL_PK.buka(ctxDriver(), { lb: l }); return true; } }; } /* dashboard-app-native-11des */
  function bukaWeb(url) {
    if (!url) return; if (!bukaWeb.lengkap && window.WHL_KOMAPP && window.WHL_KOMAPP.punyaUrl(url, SESI)) { window.WHL_KOMAPP.buka(ctxDashApp()); return; } /* app-commissioning-12des */ if (LAIN && K.GASPOL && url === K.GASPOL) { SITE.bukaKios(); return; } /* satu-app-whl-12des: GASPOL = mode kios layar penuh */ if (!bukaWeb.lengkap && window.WHL_INSAPP && window.WHL_INSAPP.punyaUrl(url, SESI)) { window.WHL_INSAPP.buka(ctxDashApp()); return; } /* app-insiden-12des */ if (window.WHL_SOLAR && window.WHL_SOLAR.cocok(url, SESI)) { window.WHL_SOLAR.buka(ctxNota()); return; } /* app-solar-12des */ if (url === K.DASH && !bukaWeb.lengkap && window.WHL_DASHAPP && window.WHL_DASHAPP.boleh(SESI)) { window.WHL_DASHAPP.buka(ctxDashApp()); return; } /* dashboard-app-native-11des: Dashboard WHL tampil di dalam app, versi web lewat tombol Buka versi lengkap */
    if (!bukaWeb.lengkap && window.WHL_GPSAPP && window.WHL_GPSAPP.cocok(url, SESI)) { window.WHL_GPSAPP.buka(ctxDashApp(), url); return; } /* app-gps-12des */
    if (!bukaWeb.lengkap && window.WHL_ABSENAPP && window.WHL_ABSENAPP.punyaUrl(url, SESI)) { window.WHL_ABSENAPP.buka(ctxDashApp()); return; } /* app-absensi-12des */
    if (!navigator.onLine) { roti('Tidak ada internet.'); return; }
    if (LAIN && SESI && K.INPUTDO && url === K.INPUTDO + '?mode=dosubcon' && !bukaWeb.lengkap && window.WHL_DOSUBCON) { window.WHL_DOSUBCON.buka(ctxDashApp()); return; } /* app-dosubcon-12des */
    if (LAIN && SESI && K.INPUTDO && url === K.INPUTDO + '?mode=kasjasa' && !bukaWeb.lengkap && window.WHL_KASJASA) { window.WHL_KASJASA.kait = { nota: function (t) { if (window.WHL_NOTA) window.WHL_NOTA.buka(ctxNota(), t || 'daftar'); }, deposit: function () { if (window.WHL_NOTA && window.WHL_NOTA.deposit) window.WHL_NOTA.deposit(ctxNota()); } }; window.WHL_KASJASA.buka(ctxDashApp()); return; } /* app-kasjasa-12des */ /* kasjasa-mtb-21des: Catat nota / Tambah deposit = alur Nota bengkel */
    if (LAIN && SESI && K.INPUTDO && url === K.INPUTDO + '?mode=kasjasa') { /* kasjasa-tanpa-login-12des: tiket acak 1x pakai didaftarkan dengan sesi app, halaman dibuka saat itu juga (jendela baru tidak diblokir iPhone) */
      var acak = new Uint8Array(24); window.crypto.getRandomValues(acak); var tiket = Array.prototype.map.call(acak, function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
      API.Pusat.menuTiket(SESI, 'kasjasa', tiket).then(function (h) { if (h && h.login === false) keLogin('Sesi habis. Silakan masuk lagi pakai PIN.'); else if (h && !h.ok) roti(h.pesan || 'Kas Jasa belum bisa dibuka.'); }, function () { roti('Sinyal lemah. Buka Kas Jasa sekali lagi.'); });
      url += '&tiket=' + tiket;
    }
    if (!bukaWeb.lengkap && window.WHL_KUOTA && window.WHL_KUOTA.cocok(url, SESI)) { window.WHL_KUOTA.buka(ctxDashApp(), url); return; } /* app-kuota107-12des: Kuota 107 tampil di dalam app */
    if (url === K.DASH + '?mode=generator' && !bukaWeb.lengkap && window.WHL_GENERATOR && window.WHL_GENERATOR.boleh(SESI)) { var cGn = ctxDriver(); cGn.lengkap = ctxDashApp().lengkap; window.WHL_GENERATOR.buka(cGn); return; } /* app-generator-12des */
    if (!bukaWeb.lengkap && window.WHL_ADMAPP && window.WHL_ADMAPP.cocok(url, SESI)) { window.WHL_ADMAPP.buka(ctxDashApp()); return; } /* app-administrasi-12des: Administrasi tampil di dalam app */
    try { sessionStorage.setItem('whlV2Tab', tab); } catch (e) { /* */ }
    if (url === K.DASH + '?mode=menu' && !bukaWeb.lengkap && window.WHL_MENUINPUT && window.WHL_MENUINPUT.boleh(SESI)) { var cMi = ctxDriver(); cMi.lengkap = ctxDashApp().lengkap; window.WHL_MENUINPUT.buka(cMi); return; } /* app-menu-input-12des */
    var AD = window.AndroidDownloader; if (AD && typeof AD.bukaWeb === 'function') { try { AD.bukaWeb(url); return; } catch (e) { /* */ } } /* v3.6 (audit T2): APK -> WebView terpisah tanpa token */
    try { var CI = window.Capacitor; if (CI && CI.getPlatform && CI.getPlatform() === 'ios' && CI.Plugins && CI.Plugins.WhlAsli) { CI.Plugins.WhlAsli.bukaWeb({ url: url }); return; } } catch (e) { /* */ } /* app iPhone: peramban terpisah (SFSafariViewController) */
    var P = window.WHL_PASANG; // hanya ada di browser (bukan APK)
    /* v3.9.2: SELALU coba jendela baru dulu (juga saat app web terpasang di Layar Utama). Dulu di PWA terpasang halaman app diganti
       halaman web -> kembali = app dimuat ulang dari nol di 4G lemah (Beranda kerangka abu-abu lama, forum masuk ulang). */
    if (P) { var w = null; try { w = window.open(url, '_blank', 'noopener'); } catch (e) { w = null; } if (w || P.berdiri()) return; }
    window.location.href = url;
  }
  function kartuApp(a) {
    var u = alamat(a);
    if (LAIN && !u && !a.ke && !a.aksi) return ''; /* pilih-site-appwhl-10des: alamat kosong di site ini (mis. GPS di MTB) = kartu tidak tampil */
    if (a.aksi && window.WHL_IZIN && window.WHL_IZIN.aktif && window.WHL_IZIN.aktif()) return '<button type="button" class="app" data-aksi="' + esc(a.aksi) + '" data-tutup-lembar="1"><span class="ik">' + window.WHL_ILUS(a.ikn || IKON_DIV[a.d] || 'web') + '</span><span class="tx"><b>' + esc(a.n) + '</b><small>' + esc(a.k) + '</small></span><span class="chip">App</span>' + IK('kanan', 'kmP') + '</button>'; /* app-lemot-2des (Bugi #4) */
    if (u === K.DASH + '?mode=generator' && window.WHL_GENERATOR && window.WHL_GENERATOR.boleh(SESI)) return '<button type="button" class="app" data-web="' + esc(u) + '"><span class="ik">' + window.WHL_ILUS(a.ikn || IKON_DIV[a.d] || 'web') + '</span><span class="tx"><b>' + esc(a.n) + '</b><small>' + esc(a.k) + '</small></span><span class="chip">App</span>' + IK('kanan', 'kmP') + '</button>'; /* app-generator-12des */
    var pkAsli = !!(window.WHL_PK && window.WHL_PK.boleh(SESI)); /* pk-4-jenis-petugas-26nov */
    if (a.pkSamping && pkAsli && !a.pkSudah) { var a2 = {}; Object.keys(a).forEach(function (k) { a2[k] = a[k]; }); a2.pkSudah = 1; /* Pak Fanza 26 Nov: Menu Input tetap ke web, kartu Pos Kontrol native di sebelahnya */
      return kartuApp({ n: 'Pos Kontrol', ic: '🛠️', d: 'pos', k: 'Tiket, tunjuk petugas, selesaikan — di dalam app', ke: 'posKontrol', u: K.DASH + '?mode=maintenance', webTeks: '🌐 Input Pos Kontrol Unit (versi web)' /* pending-pisah-gantung-1des */ }) + kartuApp(a2); }
    if (a.ke === 'posKontrol' && pkAsli) {
      if (a.sembunyiApp) return '';
      return '<button type="button" class="app" data-ke="posKontrol"' + (a.lb ? ' data-pklb="' + esc(a.lb) + '"' : '') + '><span class="ik">' + window.WHL_ILUS(a.ikn || IKON_DIV[a.d] || 'web') + '</span><span class="tx"><b>' + esc(a.nApp || a.n) + '</b><small>' + esc(a.kApp || a.k) + '</small></span><span class="chip">App</span>' + IK('kanan', 'kmP') + '</button>'
        + (u ? '<button type="button" class="tKecil" data-web="' + esc(u) + '" style="display:block;width:100%;margin:2px 0 8px;font-size:12px;opacity:.75">' + esc(a.webTeks || '🌐 Buka versi web') + '</button>' : '');
    }
    if (u === K.DASH + '?mode=menu' && window.WHL_MENUINPUT && window.WHL_MENUINPUT.boleh(SESI)) return '<button type="button" class="app" data-web="' + esc(u) + '"><span class="ik">' + window.WHL_ILUS(a.ikn || IKON_DIV[a.d] || 'web') + '</span><span class="tx"><b>' + esc(a.n) + '</b><small>' + esc(a.k) + '</small></span><span class="chip">App</span>' + IK('kanan', 'kmP') + '</button>'; /* app-menu-input-12des */
    return '<button type="button" class="app' + (u ? '' : ' mati') + '" data-web="' + esc(u) + '"><span class="ik">' + window.WHL_ILUS(a.ikn || IKON_DIV[a.d] || 'web') + '</span><span class="tx"><b>' + esc(a.n) + '</b><small>' + esc(a.k) + (a.kunci && !(window.WHL_ADMAPP && window.WHL_ADMAPP.cocok(u, SESI)) /* app-administrasi-12des */ ? ' · 🔒 ' + esc(a.kunci) : '') + '</small></span>' + (u === K.DASH && window.WHL_DASHAPP && window.WHL_DASHAPP.boleh(SESI) || (a.izin === 'kasJasa' && window.WHL_KASJASA) /* app-kasjasa-12des */ ? '<span class="chip">App</span>' : window.WHL_ADMAPP && window.WHL_ADMAPP.cocok(u, SESI) /* app-administrasi-12des */ || window.WHL_SOLAR && window.WHL_SOLAR.cocok(u, SESI) ? '<span class="chip">App</span>' /* app-solar-12des */ : window.WHL_INSAPP && window.WHL_INSAPP.punyaUrl(u, SESI) ? '<span class="chip">App</span>' /* app-insiden-12des */ : window.WHL_KOMAPP && window.WHL_KOMAPP.punyaUrl(u, SESI) ? '<span class="chip">App</span>' /* app-commissioning-12des */ : window.WHL_KUOTA && window.WHL_KUOTA.cocok(u, SESI) ? '<span class="chip">App</span>' /* app-kuota107-12des */ : window.WHL_GPSAPP && window.WHL_GPSAPP.cocok(u, SESI) ? '<span class="chip">App</span>' /* app-gps-12des */ : window.WHL_ABSENAPP && window.WHL_ABSENAPP.punyaUrl(u, SESI) ? '<span class="chip">App</span>' /* app-absensi-12des */ : LAIN && window.WHL_DOSUBCON && u === K.INPUTDO + '?mode=dosubcon' ? '<span class="chip">App</span>' /* app-dosubcon-12des */ : '<span class="chip web">Web</span>') /* dashboard-app-native-11des */ + '' + IK('kanan', 'kmP') + '</button>';
  }

  function mulaiApp() {
    if (window.WHL_PANTAU && window.WHL_PANTAU.mode(SESI)) { layar('layarApp'); window.WHL_PANTAU.mulai(ctxPantau()); setTimeout(function () { if (window.WHL_RILIS) window.WHL_RILIS.cekOtomatis(); }, 4000); return; } /* peran-pantau-owner-28nov */
    try { var jk = window.AndroidDownloader; if (jk && jk.aturSuaraKeras && jk.suaraKeras() !== suaraKeras()) jk.aturSuaraKeras(suaraKeras()); } catch (e) { /* */ }
    layar('layarApp');
    $('tAkun').textContent = inisial(SESI.namaLengkap || SESI.user.nama);
    $('pitaContoh').classList.toggle('sembunyi', API.Pusat.asli());
    var navAkt = document.querySelector('.nav button[data-tab="aktivitas"]'); if (navAkt) navAkt.classList.toggle('sembunyi', adalahDriver() || !!(window.WHL_HRD && window.WHL_HRD.mode(SESI) && !window.WHL_HRD.pribadi())); /* app-peran-hrd-26nov */ /* v3.29: driver tanpa Aktivitas (unit/absen) */
    if (adalahDriver() && window.WHL_DRIVER) window.WHL_DRIVER.muat(ctxDriver());
    var t0 = ''; try { t0 = sessionStorage.getItem('whlV2Tab') || ''; } catch (e) { /* */ }
    var LT = !t0 && window.WHL_LAYAR ? window.WHL_LAYAR.layarTerakhir() : null; if (LT && LT.tab) t0 = LT.tab; /* v3.33 layar.js: layar terakhir (< 4 jam) walau app dimatikan HP */
    if (LT && LT.forum) setTimeout(function () { var bf = $('navForum'); if (bf && SESI && !(window.WHL_FORUM && window.WHL_FORUM.terbuka && window.WHL_FORUM.terbuka())) bf.click(); }, 1500);
    var h = (location.hash || '').replace('#', ''); if (/^(beranda|unit|absen|apps|akun|kotak|aktivitas)$/.test(h)) t0 = h;
    keTab(/^(beranda|unit|absen|apps|akun|kotak|aktivitas)$/.test(t0) ? t0 : 'beranda');
    muatIkonPilih().then(function () { if (tab === 'beranda' && IKON_PILIH) gambar(); }); /* v3.14 ikon Beranda pilihan sendiri */
    KETUK_T = 0; API.Pusat.beranda(SESI, rkBagianSite()); /* v3.20 perf-dashboard-16nov: 1 RPC gabungan (kalau server punya) mengisi simpanan gajiAkses/izin/lembur/KPI; tanpa itu panggilan baca tetap dibagi-pakai (api.js) */
    muatCacheRingkas().then(function () { muatRingkasan(false); }); muatAbsen(); muatProfil(false); muatKsn(); if (window.WHL_KSNW) window.WHL_KSNW.mulai({ sesi: function () { return SESI; }, ctxKsn: ctxKsn, ctxDriver: ctxDriver, roti: roti }); /* kuesioner-wajib-25nov */ if (window.WHL_LSD) window.WHL_LSD.mulai({ sesi: function () { return SESI; }, roti: roti }); /* v3.85 lembur-aju-sendiri-1des: layar absen pulang dulu */ setTimeout(muatForum, 1200);
    setTimeout(function () { if (NOTIF.tiket && bolehUnit()) aturNotif(true); }, 1500); // pastikan jadwal cek latar terpasang
    setTimeout(function () { if (SESI && API.Pusat.asli()) pasangPush(); }, 2500); // notif-push-13nov
    setTimeout(function () { if (window.WHL_RILIS) window.WHL_RILIS.cekOtomatis(); }, 4000);
    muatAksesGaji(); /* v3.14 akses-gaji-15nov: flag menu Gaji/Kasbon dari server (pusatGajiAkses) */
    muatLembur();
    setTimeout(function () { if (window.WHL_NOTA && window.WHL_NOTA.boleh(SESI)) { window.WHL_NOTA.pasang(ctxNota()); window.WHL_NOTA.kirimAntrean(); } if (window.WHL_KASBON && window.WHL_KASBON.boleh(SESI)) { window.WHL_KASBON.pasang(ctxNota()); window.WHL_KASBON.kirimAntrean(); } }, 6000); /* v3.10: kirim ulang ajuan nota tertunda */ // v3.3: ada versi baru? (maks 1x per 6 jam)
    bukaDariAlamat();
    setTimeout(pramuatMenu, 8000); /* percepat-app-16nov A5 */
  }
  /* percepat-app-16nov A5: data menu yang sering dibuka diambil di BELAKANG (bukan saat diketuk) -> buka Nota / Kasbon / Gaji langsung terisi.
     Maks 1x per 10 menit, cuma kalau online & app di depan. Server: notaOpsi+notaSaya / kasbonSaya+kasbonOpsi / gajiDriver (cache server 10 mnt). */
  var pramuatT = 0;
  function pramuatMenu() {
    if (!SESI || !navigator.onLine || document.hidden || !API.Pusat.asli() || Date.now() - pramuatT < 10 * 60000) return;
    pramuatT = Date.now();
    var coba = function (M, jeda) { setTimeout(function () { try { if (SESI && M && M.pramuat && M.boleh(SESI)) M.pramuat(ctxNota()); } catch (e) { /* abaikan */ } }, jeda); };
    coba(window.WHL_NOTA, 0); coba(window.WHL_KASBON, 1500); if (K.PRAMUAT_GAJI !== false) coba(window.WHL_GAJI, 3000); coba({ boleh: function (s) { var m = window.WHL_KARYAWAN; return !!(m && m.pramuat && m.boleh(s)); }, pramuat: function (c) { window.WHL_KARYAWAN.pramuat(c); } }, 9000); /* driver-baru-mtb-22des: Data karyawan (hanya MURATARA) */
  }
  var URUT = ['beranda', 'apps', 'unit', 'absen', 'kotak', 'akun'], AKT = 'unit', RIWAYAT = [], mundur = false, tekanKeluar = 0;
  var NAV_DARI = { beranda: 'beranda', apps: 'beranda', unit: 'aktivitas', absen: 'aktivitas', kotak: 'kotak', akun: 'akun' };
  function keTab(t) {
    if (modePantau()) return;
    if (t === 'kehadiran') t = 'absen'; /* v3.15 */
    if (t === 'aktivitas') t = bolehUnit() ? AKT : 'absen'; /* v2.16: Aktivitas = Unit + Absen saya (segmen di atas) */
    if (t === 'unit' && !bolehUnit()) t = 'absen';
    if (window.WHL_HRD && window.WHL_HRD.mode(SESI)) t = window.WHL_HRD.tabBoleh(t); /* app-peran-hrd-26nov */
    if (t === 'unit' || t === 'absen') AKT = t;
    if (t !== tab && !mundur) { RIWAYAT.push(tab); if (RIWAYAT.length > 20) RIWAYAT.shift(); }
    if (t === 'beranda') RIWAYAT = [];
    if (tab === 'kotak' && t !== 'kotak') bacaSemuaKotak();
    if (t === 'akun' && SESI && API.Pusat.asli() && !PUSH.aktif) setTimeout(function () { pasangPush(false); }, 300);
    if (t === 'akun' && window.WHL_BIO && !BIO) window.WHL_BIO.tersedia().then(function (h) { BIO = h; if (tab === 'akun') gambar(); });
    if (!pluginPush() && !mundur && t !== tab) try { history.pushState({ whl: t }, ''); } catch (e) { /* */ } // keluar dari Kotak masuk = semua dianggap sudah dibaca
    var arah = URUT.indexOf(t) >= URUT.indexOf(tab) ? 'masukKanan' : 'masukKiri', pindah = t !== tab;
    tab = t; try { sessionStorage.setItem('whlV2Tab', t); } catch (e) { /* */ }
    Array.prototype.forEach.call(document.querySelectorAll('.nav button[data-tab]'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === NAV_DARI[t]); });
    var J = { beranda: 'Pusat WHL', unit: 'Aktivitas', absen: 'Kehadiran', apps: 'Semua layanan', akun: 'Akun saya', kotak: 'Kotak masuk' }[t];
    $('judulTab').textContent = J; $('kpl').classList.toggle('ringkas', t !== 'beranda'); if ($('tKembali')) $('tKembali').hidden = t === 'beranda';
    gambar(true); window.scrollTo(0, 0);
    var el = $('isi'); el.classList.remove('masukKanan', 'masukKiri'); if (pindah && el.animate) { if (!document.documentElement.classList.contains('hemat') && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) el.animate([{ opacity: 0, transform: 'translateX(' + (arah === 'masukKanan' ? 18 : -18) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); } else if (pindah) { void el.offsetWidth; el.classList.add(arah); } /* w3d-tabcepat: gerak masuk tab tanpa hitung tata letak paksa (lebih cepat di HP lemah) */
  }
  /* v3.0 tombol Back HP (dipanggil MainActivity): 'ok' = sudah ditangani, 'keluar' = tutup app */
  function tanyaKeluar() { if (Date.now() - tekanKeluar < 2000) return 'keluar'; tekanKeluar = Date.now(); roti('Tekan sekali lagi untuk keluar'); return 'ok'; }
  window.WHL_KEMBALI = function () {
    try {
      if (window.WHL_RILIS && window.WHL_RILIS.wajib && window.WHL_RILIS.wajib()) return 'keluar'; /* apk-paksa-update-25nov: layar Update wajib tidak bisa ditutup, Back cuma keluar app */
      if (window.WHL_PANTAU && window.WHL_PANTAU.kembali && window.WHL_PANTAU.kembali()) return 'ok'; /* peran-pantau-owner-28nov */
      if (window.WHL_PEMILIH && window.WHL_PEMILIH.tutup()) return 'ok'; /* v3.24 pemilih cari */
      if (window.WHL_ONLINE && window.WHL_ONLINE.tutupRinci && window.WHL_ONLINE.tutupRinci()) return 'ok'; /* v3.29 lembar siapa online */
      if (window.WHL_BERKAS && window.WHL_BERKAS.tutup()) return 'ok'; /* v3.20: lembar pratinjau PDF */
      if (window.WHL_KASBON && window.WHL_KASBON.tutupBatal && window.WHL_KASBON.tutupBatal()) return 'ok'; /* v3.19: modal Batalkan kasbon */
      if (document.querySelector('.izLihat') && window.WHL_IZIN) { window.WHL_IZIN.kembali(); return 'ok'; } /* v3.19: lampiran izin layar penuh */
      var w3t = document.querySelectorAll('.w3-tirai'); w3t = w3t[w3t.length - 1]; if (w3t && !w3t.inert) { w3t.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 'ok'; } /* w3d-tirai: lembar WHL_3D ditutup dulu */
      var tr = document.querySelectorAll('.tirai.buka'), atas = tr[tr.length - 1];
      if (atas) { if (atas.id === 'tirai') tutupLembar(); else atas.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 'ok'; }
      var L = document.querySelectorAll('.lapis.tampil'), lp = L[L.length - 1];
      if (lp) { var b = lp.querySelector('.ksnKp .kb'); if (!b) { b = [].filter.call(lp.querySelectorAll('.w3-atas .kb, [data-w3-kembali]'), function (x) { return !x.closest('[inert]') && !x.disabled; }).pop(); } /* w3d-back: layar gaya A bertumpuk dalam satu lapis -> tombol kembali TERAKHIR yang tidak inert */ if (!b) b = lp.querySelector('.pinBatal, .suksesBawah button, [data-o="lewati"]'); if (b) { b.click(); return 'ok'; } }
      if (!SESI || $('layarApp').classList.contains('sembunyi')) return tanyaKeluar();
      if (tab !== 'beranda') { var p = RIWAYAT.pop(); while (p && p === tab) p = RIWAYAT.pop(); mundur = true; keTab(p || 'beranda'); mundur = false; return 'ok'; }
      if (window.scrollY > 300) { window.scrollTo({ top: 0, behavior: 'smooth' }); }
      return tanyaKeluar();
    } catch (e) { return 'ok'; }
  };
  /* PWA / browser: tombol Kembali peramban & gestur iPhone = sama dengan tombol Back Android */
  if (!pluginPush()) {
    try { history.replaceState({ whlAkar: 1 }, ''); history.pushState({ whl: 1 }, ''); } catch (e) { /* */ }
    window.addEventListener('popstate', function () { var r = window.WHL_KEMBALI(); if (r === 'keluar') { try { history.back(); } catch (e) { /* */ } } else { try { history.pushState({ whl: 1 }, ''); } catch (e) { /* */ } } });
  }
  /* notifikasi web diketuk -> app dibuka dengan ?buka=forum:umum / tiket:WHL 902 */
  function bukaDariAlamat() { var m = /[?&]buka=([^&#]+)/.exec(location.search); if (!m) return; var p = decodeURIComponent(m[1]).split(':'); try { history.replaceState(history.state, '', location.pathname); } catch (e) { /* */ } setTimeout(function () { bukaDariNotif(p[0] === 'tiket' ? { jenis: 'tiket', l: p.slice(1).join(':') } : p[0] === 'lembur' ? { jenis: 'lembur', id: p[1] || '' } : p[0] === 'izin' ? { jenis: 'izin', id: p[1] || '' } : { jenis: 'forum', ruang: p[1] || 'umum' }); }, 1800); }
  /* keyboard HP terbuka -> navigasi bawah & kartu melayang disembunyikan, kolom ketik forum pas di atas keyboard */
  var tinggiMaks = window.innerHeight;
  window.addEventListener('resize', function () { tinggiMaks = Math.max(tinggiMaks, window.innerHeight); document.documentElement.classList.toggle('kb-buka', window.innerHeight < tinggiMaks * 0.78); });

  /* titik / angka kecil di navigasi bawah (pola badge notifikasi) */
  function aturTanda() {
    var a = $('tandaAbsen'), u = $('tandaUnit'); if (!a || !u || !SESI) return;
    var belumMasuk = SESI.user.peran !== 'driver' && ABSEN && ABSEN.ok && !(ABSEN.hari || []).some(function (x) { return x.tipe === 'Masuk'; });
    a.classList.toggle('sembunyi', !belumMasuk);
    var n = daftarTindak().total;
    u.textContent = n > 9 ? '9+' : String(n); u.classList.toggle('sembunyi', !n || !bolehUnit());
    var fa = $('tandaApps'), fn = forumBaru(); if (fa) { fa.textContent = fn > 9 ? '9+' : String(fn); fa.classList.toggle('sembunyi', !fn); }
    var nk = kotakBelum(), tk = $('tandaKotak'), tl = $('tandaLonceng');
    [tk, tl].forEach(function (e) { if (e) { e.textContent = nk > 9 ? '9+' : String(nk); e.classList.toggle('sembunyi', !nk); } });
    if (n && bolehUnit()) a.classList.add('sembunyi'); // satu tanda saja di Aktivitas: angka unit, kalau tidak ada baru titik absen
  }

  /* ---------- v2.16 Kotak masuk: notifikasi yang pernah masuk di HP ini (push, tiket baru, pengumuman) + yang perlu tindakan sekarang ---------- */
  var KOTAK = [];
  Simpan.ambil('whlV2Kotak').then(function (v) { try { var a = JSON.parse(v || '[]'); if (Array.isArray(a)) KOTAK = a.concat(KOTAK).slice(0, 40); } catch (e) { /* */ } aturTanda(); });
  function simpanKotak() { Simpan.taruh('whlV2Kotak', JSON.stringify(KOTAK.slice(0, 40))); }
  function catatKotak(jenis, judul, isi, data) {
    var id = (data && (data.pesan || data.id || data.l) || '') + ':' + judul;
    if (KOTAK.some(function (x) { return x.id === id && Date.now() - x.w < 3600000; })) return;
    KOTAK.unshift({ id: id, j: jenis, t: String(judul || '').slice(0, 90), i: String(isi || '').slice(0, 200), d: data || {}, w: Date.now(), b: false });
    KOTAK = KOTAK.slice(0, 40); simpanKotak(); aturTanda(); if (tab === 'kotak') gambar();
  }
  function kotakBelum() { return KOTAK.filter(function (x) { return !x.b; }).length; }
  function bacaSemuaKotak() { if (tab !== 'kotak' || !kotakBelum()) return; KOTAK.forEach(function (x) { x.b = true; }); simpanKotak(); aturTanda(); }
  function waktuLalu(w) { var m = Math.max(0, Math.round((Date.now() - w) / 60000)); return m < 1 ? 'baru saja' : m < 60 ? m + ' mnt lalu' : m < 1440 ? Math.floor(m / 60) + ' jam lalu' : Math.floor(m / 1440) + ' hr lalu'; }
  var IKON_KOTAK = { tiket: ['alarm', 'merah'], forum: ['forum', 'biru'], sebut: ['forum', 'biru'], pengumuman: ['pengumuman', 'biru'], absen: ['absen', 'biru'], ksn: ['kuesioner', 'kuning'], lembur: ['jam', 'kuning'], info: ['lonceng', ''] };
  function barisKotak(ik, warna, judul, isi, kanan, attr, belum) {
    return '<button type="button" class="km' + (belum ? ' belum' : '') + '" ' + attr + '><span class="kmI ' + warna + '">' + window.WHL_ILUS(ik) + '</span><span class="tx"><b>' + esc(String(judul || '').replace(/^[^A-Za-z0-9@]+/, '')) + '</b>' + (isi ? '<small>' + esc(isi) + '</small>' : '') + '</span><em>' + esc(kanan || '') + '</em>' + IK('kanan', 'kmP') + '</button>';
  }
  function gambarKotak() {
    var h = '', P = [], T2 = daftarTindak();
    if (T2.storing.length) P.push(['alarm', 'merah', T2.storing.length + ' unit perlu storing', 'Unit mogok di jalan, perlu didatangi', 'data-ke="tab:unit"']);
    if (T2.gantung.length) P.push(['jam', 'kuning', T2.gantung.length + ' tiket gantung', 'Lebih dari 2 jam belum selesai', 'data-ke="tab:unit"']);
    if (T2.tunjuk.length) P.push(['truk', 'kuning', T2.tunjuk.length + ' unit menunggu mekanik', 'Belum ada mekanik ditunjuk', 'data-ke="tab:unit"']);
    if (T2.grup.length) P.push(['forum', 'kuning', T2.grup.length + ' laporan grup WA belum beres', 'Tiket belum sesuai laporan grup', 'data-ke="tab:unit"']);
    var fb = forumBaru(); if (fb) P.push(['forum', 'biru', fb + ' pesan forum belum dibaca', 'Ketuk untuk buka Forum WHL', 'data-ke="forum"']);
    if (KSN && KSN.ada && KSN.buka && KSN.sisa) P.push(['kuesioner', 'kuning', 'Kuesioner: ' + KSN.sisa + ' rekan belum dinilai', 'Anonim, boleh dicicil', 'data-ke="ksn"']);
    if (SESI.user.peran !== 'driver' && ABSEN && ABSEN.ok && !(ABSEN.hari || []).some(function (x) { return x.tipe === 'Masuk'; })) P.push(['absen', 'biru', 'Kamu belum absen masuk hari ini', 'Absen pakai pindai wajah + GPS', 'data-ke="tab:absen"']);
    if (W3) h += W3.panggung({ label: 'Perlu tindakan', angkaHtml: P.length ? String(P.length) : 'Semua beres', teks: !P.length, ketHtml: P.length ? 'urusan menunggu kamu' : 'Tidak ada yang perlu kamu tindak sekarang.', gambar: 'kotak', ikon: 'kotak' }); /* w3a-kotak */ else
    h += '<h2 class="bagW">Perlu tindakan <span>' + (P.length ? P.length : '') + '</span></h2>';
    h += P.length ? '<div class="kartu daftarKm">' + P.map(function (x) { return barisKotak(x[0], x[1], x[2], x[3], '', x[4], false); }).join('') + '</div>' : '<div class="kartu kosongKm">' + (W3 ? W3.gambar('centang', '', 'centang') : IK('centang', 'besar')) /* w3a-beres */ + '<b>Semua beres</b><small>Tidak ada yang perlu kamu tindak sekarang.</small></div>';
    h += '<h2 class="bagW">Notifikasi <span>' + (KOTAK.length ? '<button type="button" class="chip" data-aksi="kotakHapus">Bersihkan</button>' : '') + '</span></h2>';
    h += KOTAK.length ? '<div class="kartu daftarKm">' + KOTAK.map(function (x, i) { var ik = IKON_KOTAK[x.j] || IKON_KOTAK.info; return barisKotak(ik[0], ik[1], x.t, x.i, waktuLalu(x.w), 'data-kotak="' + i + '"', !x.b); }).join('') + '</div>'
      : '<div class="kartu kosongKm">' + (W3 ? W3.gambar('lonceng', '', 'lonceng') : IK('kotak', 'besar')) /* w3a-kosongkm */ + '<b>Belum ada notifikasi</b><small>Pesan forum, pengumuman, dan tiket Pos Kontrol yang masuk ke HP ini tampil di sini.</small></div>';
    return h;
  }
  /* kartu "sedang berjalan" melayang di atas navigasi (Beranda) */
  function gambarMelayang() {
    var el = $('melayang'); if (!el) return;
    if (tab !== 'beranda' || !SESI) { el.classList.add('sembunyi'); document.documentElement.classList.remove('ml-absen'); return; }
    var T2 = daftarTindak(), h = '';
    if (T2.storing.length) { var x = T2.storing[0]; h = '<button type="button" class="mlI merah" data-ke="tab:unit">' + IK('alarm') + '</button><button type="button" class="mlT" data-ke="tab:unit"><b>' + T2.storing.length + ' unit storing sedang ditangani</b><small>' + esc(x.l) + (x.mek ? ' · ' + x.mek : ' · belum ada mekanik') + (x.umur ? ' · ' + x.umur : '') + '</small></button><button type="button" class="mlB" data-ke="tab:unit">Lihat</button>'; }
    else if (kotakAbsen()) { el.innerHTML = kotakAbsen(); el.classList.remove('sembunyi'); el.classList.add('mlAbsen'); document.documentElement.classList.add('ml-absen'); requestAnimationFrame(function () { try { document.documentElement.style.setProperty('--mlTinggi', Math.ceil(el.offsetHeight + 96) + 'px'); } catch (e) { /* */ } }); return; } /* v3.32: jarak bawah Beranda = tinggi kotak absen sebenarnya (kartu terakhir mis. Poin WHL saya tidak tertutup) */
    el.classList.remove('mlAbsen'); document.documentElement.classList.remove('ml-absen');
    el.innerHTML = h; el.classList.toggle('sembunyi', !h);
  }
  /* v3.15 kotak absen (Reza: "tombolnya dekatan dengan absen aja ... jadi bisa absen atau lembur"): 2 tombol sama besar berdampingan.
     Tampil melayang di Beranda; kalau tempat melayang dipakai kabar storing, kotak ini ikut di Beranda di bawah grid ikon. */
  /* v3.32 (Reza 17 Nov): akun full time tanpa kewajiban absen (Pak Fanza WHL-01001) tidak dapat kotak Absen/Lembur di Beranda; menu Kehadiran tetap bisa dibuka.
     Daftar = konfig.js TANPA_KOTAK_ABSEN (NRP/ID, tanda baca diabaikan) ATAU field server opsional user.tanpaKotakAbsen === true. */
  function tanpaKotakAbsen() {
    var u = SESI && SESI.user; if (!u) return false; if (window.WHL_HRD && window.WHL_HRD.mode(SESI) && !window.WHL_HRD.pribadi()) return true; /* app-peran-hrd-26nov */ if (u.tanpaKotakAbsen === true) return true; if (u.tanpaKotakAbsen === false) return false;
    var R = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }, D = ((window.WHL_KONFIG || {}).TANPA_KOTAK_ABSEN || []).map(R);
    return [SESI.idProfil, SESI.idKetik, u.nrp, u.id, u.nik].some(function (x) { return x && D.indexOf(R(x)) >= 0; });
  }
  function lemburMati() { return !!(SITE && SITE.lemburMati && SITE.lemburMati()); } /* lembur-muratara-12des */
  function kotakAbsen() {
    if (!SESI || SESI.user.peran === 'driver' || !ABSEN || !ABSEN.ok || tanpaKotakAbsen()) return '';
    var h = '';
    {
      var c = ABSEN.hari || [], m = c.filter(function (y) { return y.tipe === 'Masuk'; })[0], pl = c.filter(function (y) { return /^Pulang/.test(y.tipe); })[0];
      var LB = window.WHL_LEMBUR ? window.WHL_LEMBUR.ringkas() : { aktif: false }, jt = function (j) { return esc(String(j || '').replace(':', '.')); };
      var sub = m ? (m.status === 'Telat' ? 'Masuk tercatat telat' : 'Absen masuk tercatat') + (pl ? '' : ' · absen pulang nanti') : 'Pindai wajah + GPS di lokasi site';
      if (LB.status === 'DISETUJUI') sub = 'Lembur s/d ' + jt(LB.sampai) + ' (di-ACC)'; else if (LB.status === 'MENUNGGU') sub = 'Lembur s/d ' + jt(LB.sampai) + ' menunggu ACC'; else if (LB.status === 'DICABUT') sub = 'Lembur dicabut pimpinan'; else if (LB.status === 'DITOLAK') sub = 'Lembur ditolak';
      if (LB.label) sub = esc(LB.label); /* v3.16: badge status kerja dari server (sama dengan Pos Kontrol) */
      var tbAbsen = pl ? '' : '<button type="button" class="mlB" data-aksi="absen">' + (m ? 'Absen pulang' : 'Absen') + '</button>';
      var tbLembur = lemburMati() ? '' /* lembur-muratara-12des */ : LB.status === 'DISETUJUI' ? '<button type="button" class="mlB mlB2 hijau" data-aksi="lembur">Lembur s/d ' + jt(LB.sampai) + '</button>'
        : '<button type="button" class="mlB mlB2" data-aksi="lembur">' + (m && LB.aktif && LB.status !== 'MENUNGGU' ? 'Ajukan lembur' : LB.status === 'MENUNGGU' ? 'Lembur menunggu' : 'Lembur') + '</button>';
      var tbAcc = LB.bolehAcc && LB.menunggu ? '<button type="button" class="mlAcc" data-aksi="lemburAcc">ACC lembur (' + LB.menunggu + ')</button>' : '';
      h = '<div class="mlBaris"><button type="button" class="mlI" data-ke="tab:absen">' + IK(m ? 'jam' : 'absen') + '</button><button type="button" class="mlT" data-ke="tab:absen"><b>' + (m ? (pl ? 'Sudah pulang ' + jt(pl.jam) : 'Sedang bertugas sejak ' + jt(m.jam)) : 'Belum absen masuk') + '</b><small>' + sub + '</small></button></div>'
        + '<div class="mlTombol">' + tbAbsen + tbLembur + '</div>' + tbAcc;
    }
    return h;
  }
  var W3 = window.WHL_3D || null; /* w3a-wadah */ /* gaya A kelompok a: tanpa pustaka = tampilan lama */
  function panggungAkt() {
    if (!W3) return ''; if (tab === 'absen') {
      var c = (ABSEN && ABSEN.ok && ABSEN.hari) || [], m = c.filter(function (x) { return x.tipe === 'Masuk'; })[0], p = c.filter(function (x) { return /^Pulang/.test(x.tipe); })[0], dr = SESI.user.peran === 'driver';
      return W3.panggung({ label: dr ? 'Kehadiran' : 'Absen hari ini', teks: !m, angkaHtml: dr ? 'Absen saya' : !ABSEN ? 'Memuat' : ABSEN.ok ? (p ? 'Sudah pulang' : m ? esc(String(m.jam).replace(':', '.')) : 'Belum masuk') : 'Belum terbaca', ketHtml: dr ? '' : p ? 'Masuk ' + esc(String((m || {}).jam || '-').replace(':', '.')) + ', pulang ' + esc(String(p.jam).replace(':', '.')) : m ? 'Jam masuk' + (m.status === 'Telat' ? ', telat' : '') + '. Belum absen pulang.' : '', gambar: 'absen', ikon: 'absen' });
    }
    if (!ok('pos')) return W3.panggung({ label: 'Unit siap jalan', teks: true, angkaHtml: D.galat ? 'Belum terbaca' : 'Memuat', gambar: 'trukWhl', ikon: 'truk', lebar: true });
    var H = hitungUnit(), P = D.pos, pb = (H.nunggu || 0) + (H.dikerjakan || 0), r = H.rfu != null ? H.rfu : Math.max(0, (P.total || 0) - pb);
    return W3.panggung({ label: 'Unit siap jalan', angkaHtml: naik(r), ketHtml: 'dari ' + rp(P.total) + ' unit', gambar: 'trukWhl', ikon: 'truk', lebar: true, isiHtml: W3.palang([[H.siap || 0, '#3ddc84', 'sudah dicek'], [H.belum || 0, '#a5b0ff', 'belum masuk'], [H.standby || 0, '#cfd8e6', 'standby'], [H.nunggu || 0, '#ffd04a', 'nunggu mekanik'], [H.dikerjakan || 0, '#ff9149', 'diperbaiki']]) });
  }
  function segmenAkt() {
    if (!bolehUnit()) return panggungAkt() ? panggungAkt() + '<div style="height:20px"></div>' : ''; /* w3a-segmen */
    return panggungAkt() + '<div class="segmen" role="tablist"><button type="button" role="tab" data-ke="tab:unit" class="' + (tab === 'unit' ? 'on' : '') + '">' + IK('truk') + 'Unit hari ini</button><button type="button" role="tab" data-ke="tab:absen" class="' + (tab === 'absen' ? 'on' : '') + '">' + IK('absen') + 'Kehadiran</button></div>';
  }
  /* kartu sorotan yang bisa digeser (pola kartu promo super-app; isinya informasi kerja) */
  function sorotan() {
    var L = [], T2 = daftarTindak(), N = nilaiSaya();
    if (T2.total) L.push(['merah', 'alarm', T2.total + ' unit perlu ditindak', [T2.storing.length ? T2.storing.length + ' storing' : '', T2.gantung.length ? T2.gantung.length + ' tiket gantung' : '', T2.tunjuk.length ? T2.tunjuk.length + ' tunggu mekanik' : '', T2.grup.length ? T2.grup.length + ' grup WA' : ''].filter(Boolean).join(' · '), 'tab:unit', 'Tindak sekarang']);
    var fb = forumBaru(); if (forumTampil()) L.push(['biru', 'forum', fb ? fb + ' pesan baru di Forum' : 'Forum WHL', fb ? 'Ada obrolan tim yang belum kamu baca.' : 'Ngobrol, kirim foto & pesan suara dengan tim.', 'forum', fb ? 'Baca' : 'Buka forum']);
    if (KSN && KSN.ada && KSN.buka) L.push(['ungu', 'kuesioner', KSN.sisa ? 'Kuesioner rekan kerja' : 'Kuesioner selesai', KSN.sisa ? 'Belum diisi ' + KSN.sisa + ' orang. Anonim, boleh dicicil.' : 'Terima kasih, semua rekan sudah kamu nilai.', 'ksn', KSN.sisa ? 'Isi sekarang' : 'Lihat']);
    if (KSN && KSN.ada && KSN.k3) L.push(['ungu', 'insiden', 'Penilaian K3 staf', 'Isi insiden, pelanggaran & temuan APD bulan ini.', 'k3', 'Isi']);
    if (N && N.nilai != null) L.push(['tua', 'profil', 'Nilai bulan ini ' + N.nilai, (N.kategori || '') + (N.label ? ' · ' + N.label : ''), 'tab:akun', 'Lihat rincian']);
    if (!L.length) return '';
    return '<div class="geser">' + L.map(function (x) { return '<button type="button" class="sorot ' + x[0] + '" data-ke="' + x[4] + '"><span class="soI">' + IK(x[1]) + '</span><b>' + esc(x[2]) + '</b><small>' + esc(x[3]) + '</small><em>' + esc(x[5]) + ' ' + IK('kanan') + '</em>' + (W3 ? W3.gambar(x[1], '', x[1]) : '<span class="soBesar">' + IK(x[1]) + '</span>') /* w3a-sorot */ + '</button>'; }).join('') + '</div>';
  }

  /* ---------- Kuesioner (v2.10): layar asli di kuesioner.js; di sini cuma kartu Beranda + lencana ---------- */
  function ctxKsn() { return { sesi: SESI, simpanSesi: simpanSesi, roti: roti, selesai: function (r) { if (r && r.ada) KSN = r; gambar(); } }; }
  function muatKsn() {
    if (!SESI || !window.WHL_KSN || SESI.user.peran === 'driver') { KSN = null; return; } // driver: server menolak (bukan staf) -> pintunya disembunyikan
    var s0 = SESI; window.WHL_KSN.muat(ctxKsn()).then(function (r) { if (SESI !== s0) return; /* bersih-bug-23des */ KSN = r; gambar(); if (window.WHL_KSNW) window.WHL_KSNW.staf(r); }); /* kuesioner-wajib-25nov */
  }
  function kartuKsn() {
    if (!KSN || SESI.user.peran === 'driver') return '';
    var h = '';
    if (KSN.ada && KSN.buka) h += '<button type="button" class="uh ksnK' + (KSN.sisa ? ' perlu' : '') + '" data-ke="ksn"><div class="uh-atas"><b>📝 Kuesioner rekan kerja</b><span>' + (KSN.sisa ? '<i class="chip merah">belum diisi ' + KSN.sisa + ' orang</i>' : '<i class="chip hijau">✓ selesai</i>') + ' ›</span></div><div class="kecil" style="margin-top:6px">Saling menilai sikap & kepatuhan SOP, <b>anonim</b>. ' + esc(KSN.alasan || '') + ' Boleh dicicil.</div></button>';
    else if (KSN.ada) h += '<button type="button" class="uh ksnK tutupK" data-ke="ksn"><div class="uh-atas"><b>📝 Kuesioner rekan kerja</b><span>›</span></div><div class="kecil" style="margin-top:4px">🗓️ ' + esc(KSN.alasan || 'Belum dibuka.') + '</div></button>';
    else if (KSN.perluPin) h += '<button type="button" class="uh ksnK tutupK" data-ke="ksn"><div class="uh-atas"><b>📝 Kuesioner rekan kerja</b><span>masuk ›</span></div><div class="kecil" style="margin-top:4px">Ketuk lalu isi PIN sekali untuk melihat jadwal kuesioner.</div></button>';
    if (KSN.ada && KSN.k3) h += '<button type="button" class="uh ksnK" data-ke="k3"><div class="uh-atas"><b>🦺 Penilaian K3 staf</b><span>HSE Officer ›</span></div><div class="kecil" style="margin-top:4px">Isi jumlah insiden, pelanggaran, dan temuan APD tiap staf bulan ini.</div></button>';
    return h;
  }

  /* ---------- Forum (v2.11): forum.js; di sini cuma pintu + lencana ---------- */
  API.Pusat.saatBerubah = function () { if (SESI && FORUM && FORUM.disiapkan && API.Pusat.punya('pusatForumToken')) { FORUM = null; muatForum(); } try { if (SESI && tab === 'beranda' && !$('layarApp').classList.contains('sembunyi')) gambar(); } catch (e) { /* gaji-driver-app-15nov: menu baru muncul sesudah ping ulang */ } muatAksesGaji(); muatLembur(); };
  function ctxForum() { return { sesi: SESI, roti: roti, perbarui: function () { aturTanda(); if (tab === 'beranda' || tab === 'apps') gambar(); } }; }
  /* ---------- v2.14 Notifikasi tiket perlu ditindak ---------- */
  var NOTIF = { tiket: false }, TINDAK_LALU = null;
  function jembatan() { var a = window.AndroidDownloader; return a && typeof a.aturNotifTiket === 'function' ? a : null; }
  Simpan.ambil('whlV2Notif').then(function (v) { try { NOTIF = JSON.parse(v || '{}') || { tiket: false }; } catch (e) { /* */ } });
  function aturNotif(nyala) { NOTIF.tiket = !!nyala; Simpan.taruh('whlV2Notif', JSON.stringify(NOTIF)); var j = jembatan(); if (j) try { j.aturNotifTiket(!!nyala); } catch (e) { /* */ } }
  /* saat app terbuka: bandingkan daftar perlu ditindak tiap kali ringkasan dimuat ulang -> yang BARU dibunyikan */
  function cekTindakBaru() {
    if (!bolehUnit()) return; var T2 = daftarTindak(), kini = {}, baru = [];
    ['storing', 'gantung', 'tunjuk'] /* fix: nama kelompok di daftarTindak = tunjuk */.forEach(function (g) { T2[g].forEach(function (x) { var k = g + ':' + (x.id || x.l); kini[k] = x; if (TINDAK_LALU && !TINDAK_LALU[k]) baru.push(x); }); });
    var adaLalu = !!TINDAK_LALU; TINDAK_LALU = kini; if (!baru.length) return;
    if (adaLalu) baru.slice(0, 5).forEach(function (y) { catatKotak('tiket', (y.grup === 'storing' ? 'Storing ' : y.grup === 'gantung' ? 'Tiket gantung ' : 'Tunggu mekanik ') + y.l, (y.ket || '') + (y.lok ? ' · ' + y.lok : ''), { jenis: 'tiket', l: y.l }); });
    var x = baru[0]; R.bunyi('tiketWhl'); R.getar('awas');
    roti((x.grup === 'storing' ? '🚨 Storing ' : x.grup === 'gantung' ? '⏰ Tiket gantung ' : '🔧 Tunggu mekanik ') + x.l + (baru.length > 1 ? ' (+' + (baru.length - 1) + ' lagi)' : '') + ' — buka tab Unit');
  }
  /* dipanggil MainActivity saat notifikasi diketuk */
  window.WHL_TINDAK = function (lb) {
    if (!SESI || $('layarApp').classList.contains('sembunyi')) return false;
    keTab('unit'); muatRingkasan(false); /* bersih-bug-23des: notifikasi diketuk = data selalu diambil lagi */ if (lb === '*') return true;
    var tunggu = function (n) {
      if (!ok('pos')) { if (n < 30) setTimeout(function () { tunggu(n + 1); }, 500); return; }
      gambar(); var i = TINDAK_SEKARANG.map(function (x) { return kunciLb(x.l); }).indexOf(kunciLb(lb));
      if (i >= 0) lembarTindak(TINDAK_SEKARANG[i]); else roti('Tiket ' + lb + ' sudah tidak ada di daftar perlu ditindak.');
    };
    tunggu(0); return true;
  };
  /* ---------- notif-push-13nov: notifikasi PUSH (FCM) — muncul + bunyi walau app TERTUTUP ----------
   * Hanya jalan di APK yang punya google-services.json (MainActivity.adaFcm) DAN server sudah punya pusatDaftarPerangkat.
   * Kalau belum, app tetap memakai cek tiket berkala (v2.14) sebagai cadangan. */
  var PUSH = { aktif: false, status: 'belum', token: '', galat: '' }, pushPasang = false;
  function pluginPush() { try { return window.Capacitor && window.Capacitor.isNativePlatform() && window.Capacitor.Plugins.PushNotifications; } catch (e) { return null; } }
  function adaFcm() { var a = window.AndroidDownloader; try { return !!(a && typeof a.adaFcm === 'function' && a.adaFcm()); } catch (e) { return false; } }
  var KANAL_PUSH = [
    { id: 'whl_forum', name: 'Forum WHL', description: 'Pesan baru di ruang forum', sound: 'whl_pop' },
    { id: 'whl_sebut', name: 'Forum: kamu disebut', description: 'Seseorang menyebut @namamu', sound: 'whl_aman' },
    { id: 'whl_pengumuman', name: 'Pengumuman', description: 'Pengumuman yang disematkan di forum', sound: 'whl_aman' },
    { id: 'whl_tiket', name: 'Tiket Pos Kontrol', description: 'Storing, tiket gantung, tunggu mekanik', sound: 'whl_alarm' }
  ];
  function bukaDariNotif(d) {
    d = d || {};
    if (d.jenis === 'rilis' && window.WHL_RILIS) { window.WHL_RILIS.cekManual(roti); return; } /* apk-paksa-update-25nov: notif "Update App WHL wajib" -> langsung cek & tampilkan layar pasang */
    if (!SESI) return;
    if (d.jenis === 'forum' && window.WHL_FORUM) window.WHL_FORUM.bukaKe(ctxForum(), String(d.ruang || 'umum'));
    else if (d.jenis === 'kuis' && window.WHL_KUIS) window.WHL_KUIS.buka(ctxDriver()); /* tahap5 Andro-A */
    else if (d.jenis === 'slipgaji' && window.WHL_SLIP) window.WHL_SLIP.buka(ctxAsisten()); /* slip-gaji-staf-24des */
    else if (d.jenis === 'tiket' && d.l) window.WHL_TINDAK(String(d.l));
    else if (/^kasbon_/.test(String(d.jenis || '')) && window.WHL_KASBON && window.WHL_KASBON.boleh(SESI)) window.WHL_KASBON.buka(ctxNota(), d.jenis === 'kasbon_pimpinan' ? 'acc' : 'daftar'); /* gaji-driver-app-15nov; v3.18 kasbon_transfer (admin: siap ditransfer) -> layar kasbon */
    else if (d.jenis === 'kasbon_transfer' && window.WHL_DOKKAS && window.WHL_DOKKAS.boleh(SESI)) window.WHL_DOKKAS.buka(ctxNota()); /* v3.18: akun tanpa menu Ajuan kasbon -> Dokumen kasbon */
    else if (d.jenis === 'izin' && d.cuti === 'aju' && window.WHL_IZIN && window.WHL_IZIN.bukaCuti && window.WHL_IZIN.aktif()) window.WHL_IZIN.bukaCuti(ctxIzin()); /* cuti-1tahun-bukti-1des: notif pengingat cuti */
    else if (d.jenis === 'izin' && window.WHL_IZIN) window.WHL_IZIN.bukaNotif(ctxIzin(), String(d.id || '')); /* v3.19: penyetuju -> Persetujuan (kalau id ada di antrean), pengaju -> Riwayat saya; server lama -> web ?mode=izin */
    else if (d.jenis === 'roster' && window.WHL_ROSTER && window.WHL_ROSTER.boleh(SESI)) window.WHL_ROSTER.buka(ctxAsisten(), 'staf', String(d.bulan || '')); /* cuti-4x-hardi-alna-24des */
    else if (d.jenis === 'lembur' && d.foto && window.WHL_LEMBURFOTO && !lemburMati()) window.WHL_LEMBURFOTO.buka(ctxLembur()); /* lembur-minta-foto-28des */
    else if (d.jenis === 'lembur' && window.WHL_LEMBUR) bukaLemburNotif(String(d.id || '')); /* v3.16 lembur-acc-15nov: pimpinan -> Persetujuan, staf -> Lembur saya */
    else if (d.jenis === 'poin' && window.WHL_POIN) window.WHL_POIN.bukaNotif(ctxDriver(), String(d.id || '')); /* app-tahap36 C: tukar poin */
    else if (d.jenis === 'hazard' && window.WHL_HAZARD && window.WHL_HAZARD.boleh(SESI)) window.WHL_HAZARD.bukaNotif(ctxDriver(), String(d.id || '')); /* tahap36-17nov B: validator -> Validasi hazard, pelapor -> Laporan saya */
  }
  /* v2.18: alur aktifkan notifikasi per langkah dengan status & galat ASLI: cek app -> ping server ulang -> izin -> token FCM -> daftar ke server.
     Dijalankan otomatis tiap app dibuka / kembali dari latar / buka Akun (kalau belum aktif), dan manual lewat tombol "Aktifkan notifikasi". */
  var pushJalan = null, pushTunggu = null;
  function pushSet(st, galat) { PUSH.status = st; PUSH.galat = galat || ''; PUSH.aktif = st === 'aktif'; if (tab === 'akun') gambar(); }
  function pasangPendengar(PN) {
    if (pushPasang) return; pushPasang = true;
    PN.addListener('registration', function (t) {
      clearTimeout(pushTunggu); PUSH.token = t.value; if (!SESI) return;
      pushSet('mendaftar', 'Token HP didapat, mendaftarkan ke server...');
      API.Pusat.daftarPerangkat(SESI, t.value, platformPush(), versiApk()).then(function (h) {
        if (h && h.ok) { pushSet('aktif'); if (NOTIF.tiket) aturNotif(false); /* server sudah kirim notifikasi tiket -> cek berkala dimatikan supaya tidak dobel */ }
        else if (h && h.login === false) pushSet('gagal', 'Server menolak: sesi habis. Keluar lalu masuk lagi.');
        else pushSet('gagal', 'Server menolak: ' + ((h && h.pesan) || 'tanpa keterangan'));
      }, function (e) { pushSet('gagal', 'Gagal menghubungi server: ' + ((e && e.message) || e)); });
    });
    PN.addListener('registrationError', function (e) { clearTimeout(pushTunggu); pushSet('gagal', 'Gagal ambil token notifikasi: ' + ((e && (e.error || e.message)) || 'tanpa keterangan')); });
    /* app sedang dibuka: Android tidak menampilkan notifikasi -> tampilkan sendiri + bunyi */
    PN.addListener('pushNotificationReceived', function (n) {
      var d = n.data || {}; catatKotak(d.jenis === 'tiket' ? 'tiket' : /^📌/.test(n.title || '') ? 'pengumuman' : /menyebutmu/.test(n.title || '') ? 'sebut' : d.jenis === 'forum' ? 'forum' : d.jenis === 'lembur' ? 'lembur' : 'info', n.title, n.body, d);
      if (d.jenis === 'forum' && window.WHL_FORUM && window.WHL_FORUM.siap()) return; // forum tersambung sudah membunyikan sendiri
      if (d.jenis === 'kuis' && d.pra && window.WHL_KUIS_STAF) window.WHL_KUIS_STAF.pra(d); else R.bunyi(d.jenis === 'tiket' ? 'tiketWhl' : 'pesanWhl'); /* kuis-karyawan-24nov */ R.getar('awas'); roti((n.title ? n.title + ' — ' : '') + (n.body || ''));
      if (d.jenis === 'tiket') muatRingkasan(false);
      if (d.jenis === 'rilis' && window.WHL_RILIS) window.WHL_RILIS.cekManual(roti); /* apk-paksa-update-25nov */
      if (d.jenis === 'lembur' || d.jenis === 'izin') muatLembur(); /* v3.19: + izin */ /* v3.16: badge ACC lembur / status lembur langsung diperbarui */
    });
    PN.addListener('pushNotificationActionPerformed', function (a) { var d = (a.notification && a.notification.data) || {}; catatKotak(d.jenis === 'tiket' ? 'tiket' : d.jenis === 'forum' ? 'forum' : d.jenis === 'lembur' ? 'lembur' : 'info', a.notification && a.notification.title, a.notification && a.notification.body, d); if (KOTAK[0]) KOTAK[0].b = true; setTimeout(function () { bukaDariNotif(d); }, 400); });
    KANAL_PUSH.forEach(function (k) { PN.createChannel({ id: k.id, name: k.name, description: k.description, sound: k.sound, importance: 5, visibility: 1, vibration: true, lights: true, lightColor: '#1E88E5' }).catch(function () { }); });
  }
  /* ---------- PWA (iPhone iOS 16.4+ dipasang ke layar utama / Chrome Android): WEB PUSH lewat Firebase Messaging + VAPID ---------- */
  var webPesan = null;
  function webPushBisa() { return !pluginPush() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && location.protocol === 'https:'; }
  function muatJs(src) { return new Promise(function (ok, gagal) { if (document.querySelector('script[src="' + src + '"]') && (src.indexOf('app-compat') < 0 || window.firebase)) return ok(); var e = document.createElement('script'); e.src = src; e.setAttribute('data-src', src); e.onload = function () { e.dataset.siap = '1'; ok(); }; e.onerror = function () { gagal(new Error('gagal memuat ' + src)); }; document.head.appendChild(e); }); }
  function muatMessaging() { return (window.firebase ? Promise.resolve() : muatJs('lib/firebase/firebase-app-compat.js')).then(function () { return window.firebase.messaging ? null : muatJs('lib/firebase/firebase-messaging-compat.js'); }); }
  function iosBelumDipasang() { var ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); return ios && !(window.WHL_PASANG && window.WHL_PASANG.berdiri()); }
  function pasangWebPush(manual) {
    var KF = window.WHL_FORUM_KONFIG || {};
    if (iosBelumDipasang()) { pushSet('pasangDulu'); return Promise.resolve(); }
    if (!webPushBisa()) { pushSet('webTidak'); return Promise.resolve(); }
    if (!KF.vapid) { pushSet('server', 'Kunci Web Push belum dipasang di app. Notifikasi untuk iPhone menyusul.'); return Promise.resolve(); }
    if (Notification.permission === 'denied') { pushSet('ditolak', 'Notifikasi untuk WHL diblokir. iPhone: Setelan > Notifikasi > WHL > Izinkan Notifikasi.'); return Promise.resolve(); }
    if (Notification.permission !== 'granted' && !manual) { pushSet('belum'); return Promise.resolve(); } // iOS wajib dari ketukan pengguna
    if (pushJalan) return pushJalan;
    pushSet('mendaftar', 'Memeriksa server...');
    pushJalan = API.Pusat.cekUlang().then(function () {
      if (!API.Pusat.punya('pusatDaftarPerangkat')) { pushSet('server', 'Server belum punya fungsi notifikasi (atau tidak terjangkau). Coba lagi nanti.'); return; }
      return (Notification.permission === 'granted' ? Promise.resolve('granted') : Notification.requestPermission()).then(function (iz) {
        if (iz !== 'granted') { pushSet('ditolak', 'Izin notifikasi tidak diberikan. iPhone: Setelan > Notifikasi > WHL > Izinkan Notifikasi, lalu coba lagi.'); return; }
        pushSet('mendaftar', 'Mengambil token notifikasi...');
        return muatMessaging().then(function () {
        var fb = (window.firebase.apps || []).filter(function (x) { return x.name === 'pesan-whl'; })[0] || window.firebase.initializeApp(KF.firebase, 'pesan-whl');
        webPesan = webPesan || fb.messaging();
        return navigator.serviceWorker.ready.then(function (reg) { return webPesan.getToken({ vapidKey: KF.vapid, serviceWorkerRegistration: reg }); }).then(function (tok) {
          if (!tok) throw new Error('token kosong');
          PUSH.token = tok; pushSet('mendaftar', 'Token didapat, mendaftarkan ke server...');
          if (!webPesan._dengar) { webPesan._dengar = true; webPesan.onMessage(function (m) { var n = m.notification || {}, d = m.data || {}; catatKotak(d.jenis === 'tiket' ? 'tiket' : d.jenis === 'forum' ? 'forum' : d.jenis === 'lembur' ? 'lembur' : 'info', n.title, n.body, d); if (d.jenis === 'kuis' && d.pra && window.WHL_KUIS_STAF) window.WHL_KUIS_STAF.pra(d); else R.bunyi(d.jenis === 'tiket' ? 'tiketWhl' : 'pesanWhl'); /* kuis-karyawan-24nov */ roti((n.title ? n.title + ' — ' : '') + (n.body || '')); }); }
          return API.Pusat.daftarPerangkat(SESI, tok, 'web', versiApk()).then(function (h) {
            if (h && h.ok) pushSet('aktif'); else if (h && h.login === false) pushSet('gagal', 'Server menolak: sesi habis. Keluar lalu masuk lagi.'); else pushSet('gagal', 'Server menolak: ' + ((h && h.pesan) || 'tanpa keterangan'));
          });
        });
        });
      });
    }).catch(function (e) { pushSet('gagal', 'Gagal: ' + ((e && e.message) || e)); }).then(function () { pushJalan = null; });
    return pushJalan;
  }
  function pasangPush(manual) {
    var PN = pluginPush();
    if (!PN) { if (!SESI || (PUSH.aktif && !manual)) return Promise.resolve(); return pasangWebPush(manual); }
    if (!adaFcm()) { pushSet('tanpaFcm'); return Promise.resolve(); }
    if (!SESI) return Promise.resolve();
    if (PUSH.aktif && !manual) return Promise.resolve();
    if (pushJalan) return pushJalan;
    pushSet('mendaftar', 'Memeriksa server...');
    pushJalan = API.Pusat.cekUlang().then(function () {
      if (!API.Pusat.punya('pusatDaftarPerangkat')) { pushSet('server', 'Server belum punya fungsi notifikasi (atau tidak terjangkau). Coba lagi nanti.'); return; }
      pasangPendengar(PN);
      pushSet('mendaftar', 'Memeriksa izin notifikasi...');
      return PN.checkPermissions().then(function (p) {
        if (p.receive === 'granted') return p;
        if (p.receive === 'denied' && !manual) return p; // jangan ganggu tiap buka app; tombol Aktifkan meminta lagi
        return PN.requestPermissions();
      }).then(function (p) {
        if (p.receive !== 'granted') { pushSet('ditolak', 'Izin notifikasi untuk WHL ditolak di HP ini.'); return; }
        pushSet('mendaftar', 'Mengambil token notifikasi dari Google...');
        clearTimeout(pushTunggu); pushTunggu = setTimeout(function () { if (PUSH.status === 'mendaftar') pushSet('gagal', 'Token notifikasi tidak datang dalam 25 detik. Pastikan Layanan Google Play aktif & ada internet, lalu coba lagi.'); }, 25000);
        return PN.register();
      });
    }).catch(function (e) { pushSet('gagal', 'Gagal: ' + ((e && e.message) || e)); }).then(function () { pushJalan = null; });
    return pushJalan;
  }
  function lepasPush() { var PN = pluginPush(); PUSH.aktif = false; PUSH.status = 'belum'; PUSH.galat = ''; if (PN && adaFcm() && pushPasang) try { PN.unregister(); } catch (e) { /* */ } }
  /* app kembali dari latar -> ping ulang + coba lagi kalau belum aktif */
  document.addEventListener('visibilitychange', function () { if (!document.hidden && SESI && API.Pusat.asli() && !PUSH.aktif && !(window.WHL_PANTAU && window.WHL_PANTAU.mode(SESI))) pasangPush(false); /* peran-pantau-owner-28nov */ if (!document.hidden && SESI && window.WHL_RILIS) window.WHL_RILIS.cekOtomatis(); });
  function suaraKeras() { return R.setel.keras !== false; }
  /* apk-paksa-update-25nov: versi APK ikut dikirim saat daftar HP -> server tahu siapa yang masih APK lama. APK = versionCode Android (angka), web/PWA = "w" + KODE. */
  function versiApk() { try { var a = window.AndroidDownloader; if (a && typeof a.kodeVersi === 'function') return String(Number(a.kodeVersi()) || K.KODE); } catch (e) { /* */ } return 'w' + K.KODE; }
  function platformPush() { return suaraKeras() ? 'andr-whl4' : 'andr-biasa'; } /* v3.7: andr-whl4 = saluran whl4_* (suara "We Ha El") */
  function barisSuaraKeras() {
    return '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Suara notifikasi keras</b><div class="kecil">Suara WHL: perempuan berkata "Pesan, We Ha El" / "Tiket, We Ha El" + jingle, keras & jelas, getar panjang. Juga di dalam app.</div></div><button type="button" class="saklar' + (suaraKeras() ? ' on' : '') + '" data-aksi="suaraKeras" role="switch" aria-checked="' + suaraKeras() + '" aria-label="Suara notifikasi keras"><i></i></button></div>'
      + '<button type="button" class="tKecil" data-aksi="ujiBunyi" style="width:100%;margin-top:10px">' + IK('lonceng') + ' Uji bunyi notifikasi</button>';
  }
  function pushBaris() {
    if (PUSH.status === 'belum' && pluginPush() && !adaFcm()) PUSH.status = 'tanpaFcm';
    if (PUSH.status === 'belum' && !pluginPush()) PUSH.status = iosBelumDipasang() ? 'pasangDulu' : webPushBisa() ? 'belum' : 'webTidak';
    var t = { aktif: ['Aktif', 'Notifikasi forum & tiket muncul dengan bunyi walau app ditutup.'], mendaftar: ['Menyambungkan...', ''],
      ditolak: ['Izin ditolak', 'Buka setelan notifikasi, nyalakan "Izinkan notifikasi" untuk WHL, lalu kembali ke sini.'], gagal: ['Gagal', ''],
      server: ['Belum tersedia', ''], tanpaFcm: ['Belum tersedia', 'Versi app ini belum tersambung ke layanan notifikasi.'],
      bukanApp: ['Hanya di app Android', 'Notifikasi langsung hanya ada di app Android WHL.'], pasangDulu: ['Pasang dulu', 'Di iPhone, notifikasi hanya bisa kalau WHL sudah ditambahkan ke Layar Utama (Bagikan > Tambahkan ke Layar Utama), lalu dibuka dari ikonnya. Butuh iOS 16.4 ke atas.'],
      webTidak: ['Tidak didukung', 'Peramban / versi iOS ini belum mendukung notifikasi web (perlu iOS 16.4+).'], belum: ['Belum aktif', 'Ketuk "Aktifkan notifikasi".'] }[PUSH.status] || ['Belum aktif', ''];
    var ket = PUSH.galat || t[1], bisa = (pluginPush() && adaFcm()) || (!pluginPush() && webPushBisa() && !iosBelumDipasang());
    return '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Notifikasi langsung</b><div class="kecil" id="pushKet">' + esc(ket) + '</div></div>'
      + '<span class="kecil" style="white-space:nowrap;font-weight:800;color:' + (PUSH.aktif ? 'var(--utama)' : PUSH.status === 'gagal' || PUSH.status === 'ditolak' ? 'var(--tMerah)' : 'var(--redup)') + '">' + esc(t[0]) + '</span></div>'
      + (bisa && !PUSH.aktif && PUSH.status !== 'mendaftar' ? '<button type="button" class="tUtama" data-aksi="pushUlang" style="margin-top:10px;min-height:48px;font-size:15px">Aktifkan notifikasi</button>' : '')
      + (PUSH.status === 'ditolak' && window.AndroidDownloader && window.AndroidDownloader.bukaSetelanNotif ? '<button type="button" class="tKecil" data-aksi="pushSetelan" style="width:100%;margin-top:8px">Buka setelan notifikasi HP</button>' : '')
      + (PUSH.aktif ? '<button type="button" class="tKecil" data-aksi="pushUlang" style="width:100%;margin-top:10px">Daftarkan ulang HP ini</button>' : '')
      + (pluginPush() ? '<button type="button" class="tKecil" data-aksi="pushTips" style="width:100%;margin-top:8px">Notifikasi telat / tidak bunyi?</button>' : '');
  }
  function lembarTipsNotif() {
    bukaLembar((W3 ? W3.puncak({ label: 'Cukup sekali', angkaHtml: 'Supaya notifikasi selalu muncul', teks: 1, gambar: 'lonceng' }) : '<h3>Supaya notifikasi selalu muncul</h3>') /* w3d-notif */
      + '<p class="kecil">Beberapa merek HP mematikan app di latar untuk hemat baterai. Lakukan sekali saja:</p>'
      + '<ol class="kecil" style="padding-left:18px;line-height:1.55"><li><b>Semua HP:</b> Setelan &gt; Aplikasi &gt; WHL &gt; Notifikasi = <b>Izinkan</b>, semua kategori nyala (Forum, Tiket, Pengumuman).</li>'
      + '<li><b>Baterai:</b> Setelan &gt; Aplikasi &gt; WHL &gt; Baterai = <b>Tidak dibatasi</b>.</li>'
      + '<li><b>Xiaomi / Redmi / POCO:</b> Setelan &gt; Aplikasi &gt; Kelola aplikasi &gt; WHL &gt; <b>Mulai otomatis</b> nyala, Penghemat baterai = <b>Tanpa batasan</b>. Di menu Terbaru, tahan kartu WHL lalu ketuk ikon gembok.</li>'
      + '<li><b>Oppo / Realme:</b> Setelan &gt; Baterai &gt; WHL &gt; <b>Izinkan aktivitas latar</b> + <b>Izinkan mulai otomatis</b>.</li>'
      + '<li><b>Vivo / iQOO:</b> Setelan &gt; Baterai &gt; Konsumsi daya latar tinggi &gt; WHL nyala; Setelan &gt; Aplikasi &gt; Izin &gt; <b>Mulai otomatis</b> nyala.</li>'
      + '<li><b>Samsung:</b> Setelan &gt; Baterai &gt; Batas penggunaan latar &gt; pastikan WHL <b>tidak</b> ada di "Aplikasi tidur".</li>'
      + '<li>Di HP merek di atas, jangan geser-tutup WHL dari menu Terbaru.</li></ol>'
      + '<p class="kecil">HP mati / tanpa sinyal: notifikasi menyusul begitu HP tersambung lagi (maks 1 jam).</p>'
      + '<button type="button" class="tKecil" data-aksi="tutup" style="width:100%;margin-top:12px">Mengerti</button>');
  }
  setInterval(function () { if (SESI && !document.hidden && API.Pusat.asli()) muatRingkasan(false); }, 300000); // app terbuka: segarkan ringkasan tiap 5 menit

  /* v3.9.2: forum gagal / lama tersambung -> coba ulang otomatis (20 dtk, 1 mnt, 2 mnt, lalu tiap 5 mnt) + status kecil di Beranda */
  var forumCoba = 0, forumTunda = null, FORUM_ST = '';
  function forumUlang() { clearTimeout(forumTunda); var j = [20, 60, 120][forumCoba] || 300; forumCoba++; forumTunda = setTimeout(function () { if (SESI && !(window.WHL_FORUM && window.WHL_FORUM.siap())) API.Pusat.cekUlang(true).then(muatForum); }, j * 1000); }
  function forumStatus() {
    if (SITE && !SITE.fitur('FORUM')) return ''; /* pilih-site-appwhl-10des */
    if (!window.WHL_FORUM || !API.Pusat.asli() || (FORUM && (FORUM.ditolak || (FORUM.disiapkan && API.Pusat.dikenal()))) || window.WHL_FORUM.siap()) return '';
    return '<div class="forumSt">' + (FORUM_ST === 'gagal' ? IK('forum') + '<span>Forum belum tersambung (sinyal lemah?). Mencoba lagi otomatis.</span><button type="button" data-aksi="forumUlang">Coba lagi</button>' : '<span class="putar"></span><span>Menyambung ke Forum…</span>') + '</div>';
  }
  function muatForum() { if (!SESI || !window.WHL_FORUM || !API.Pusat.asli()) return; if (SITE && !SITE.fitur('FORUM')) return; /* pilih-site-appwhl-10des: forum Firebase WHL tidak dipakai di site tanpa FORUM (banner/forum Servo tidak ikut) */ /* app-hrd-seperti-karyawan-27nov: hrd ikut forum */ FORUM_ST = 'menyambung'; window.WHL_FORUM.mulai(ctxForum()).then(function (h) { FORUM = h; FORUM_ST = h && h.ok ? 'ok' : (h && h.disiapkan && !API.Pusat.dikenal()) || !(h && h.disiapkan) ? 'gagal' : 'disiapkan'; if (h && h.ok) { forumCoba = 0; clearTimeout(forumTunda); } else if (!h || (!h.ditolak && !h.disiapkan)) forumUlang(); else if (h.disiapkan) forumUlang(); gambar(); if (h && h.ok && window.WHL_BANNER) window.WHL_BANNER.muat().then(function (ada) { if (ada && tab === 'beranda') gambar(); }); if (h && h.ok && window.WHL_ONLINE) window.WHL_ONLINE.mulai({ sesi: function () { return SESI; }, perbarui: function () { if (tab === 'beranda') gambar(); } }); }); }
  /* v3.9: nama staf yang sedang bertugas (absen hari ini) untuk mengisi peserta banner — hanya dipakai admin di Kelola banner */
  function bertugasNama() { return API.Pusat.ringkasan(SESI, 'bertugas', true).then(function (r) { var P = (r && r.bertugas && r.bertugas.petugas) || []; return P.map(function (x) { return String(x.nama || '').trim(); }).filter(Boolean); }); }
  function muatAksesGaji() { if (!window.WHL_GAJI || !SESI) return; window.WHL_GAJI.muatAkses(ctxNota()).then(function () { try { if (SESI && tab === 'beranda' && !$('layarApp').classList.contains('sembunyi')) gambar(); } catch (e) { /* */ } }); }
  function ctxNota() { return { sesi: function () { return SESI; }, roti: roti, bukaWeb: bukaWeb, perbarui: function () { if (tab === 'beranda') gambar(); } }; }
  if (window.WHL_MUAT_NANTI) window.WHL_MUAT_NANTI.saatTermuat(function () { try { if (SESI && !$('layarApp').classList.contains('sembunyi') && (tab === 'beranda' || tab === 'apps' || tab === 'akun')) gambar(); } catch (e) { /* */ } }); /* app-lemot-2des */ /* v3.18: bukaWeb untuk tautan bukti transfer / foto driver */
  function ctxAsisten() { var c = ctxNota(); c.bukaNotif = bukaDariNotif; c.sesiHabis = function () { keLogin('Sesi habis. Silakan masuk lagi pakai PIN.'); }; return c; } /* v3.39 asisten-fanza-19nov: ACC dibuka lewat layar yang sudah ada */
  function ctxLembur() { return { sesi: function () { return SESI; }, roti: roti, perbarui: function () { try { if (SESI && (tab === 'beranda' || tab === 'absen') && !$('layarApp').classList.contains('sembunyi')) gambar(); } catch (e) { /* */ } } }; }
  function bukaLemburNotif(idL) { /* layar-lembur-diputus-13des: ajuan dari notifikasi; lsd_ = pengingat untuk diri sendiri */
    if (lemburMati()) { roti('Lembur belum dipakai di site ini.'); return; } /* lembur-muratara-12des */
    var L = window.WHL_LEMBUR, buka = function () { if (L.ringkas().bolehAcc && !/^lsd_/.test(idL || '')) L.bukaAcc(ctxLembur(), idL); else if (window.WHL_LUPA && window.WHL_LUPA.khusus(idL) && window.WHL_LUPA.saya(ctxLembur())) return; else L.bukaAju(ctxLembur()); }; /* putus-lupa-absen-13des */
    if (!L.aktif()) { API.Pusat.cekUlang(true).then(function () { L.muat(ctxLembur()).then(buka); }); return; }
    L.muat(ctxLembur()).then(buka, buka);
  }
  function ctxIzin() { var c = ctxLembur(); c.bukaWeb = bukaWeb; return c; } /* v3.19 izin native */
  function muatIzin() { if (window.WHL_IZIN && SESI) window.WHL_IZIN.muat(ctxIzin()); }
  function muatLembur() { muatIzin(); if (window.WHL_LEMBUR && SESI) window.WHL_LEMBUR.muat(ctxLembur()); } /* v3.15: status lembur hari ini + jumlah menunggu ACC (kalau server lembur sudah ada) */
  function ctxBanner() { return { bertugas: bertugasNama, roti: roti, perbarui: function () { if (tab === 'beranda') gambar(); }, tab: function (t) { keTab(t); }, web: bukaWeb,
    forum: function (r) { if (window.WHL_FORUM) window.WHL_FORUM.bukaKe(ctxForum(), r); }, aksi: function (n) { if (n === 'ksn' && window.WHL_KSN) window.WHL_KSN.buka(ctxKsn()); } }; }
  function forumTampil() { return !!window.WHL_FORUM && (!SITE || SITE.fitur('FORUM')) /* pilih-site-appwhl-10des */ && API.Pusat.asli() && !(FORUM && FORUM.ditolak); } /* app-hrd-seperti-karyawan-27nov: hrd ikut forum */
  function forumBaru() { return window.WHL_FORUM && window.WHL_FORUM.siap() ? window.WHL_FORUM.totalBaru() : 0; }

  /* ---------- muat data ---------- */
  var sedangMuat = false;
  var KETUK_T = 0, KEMBALI_MS = 90000, rkSegarT = 0, absenT = 0, kembaliTunda = null, absenTunda = null; /* bersih-bug-23des */
  /* v3.9.2: ringkasan terakhir disimpan di HP per akun -> Beranda langsung terisi saat app dibuka, lalu disegarkan di belakang */
  function kunciRingkas() { return 'whlV2Ringkas_' + String((SESI && (SESI.idProfil || SESI.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function muatCacheRingkas() {
    if (!SESI || D.serverJam) return Promise.resolve(); var s0 = SESI; /* bersih-bug-23des */
    return Simpan.ambil(kunciRingkas()).then(function (v) {
      var c = null; try { c = JSON.parse(v || 'null'); } catch (e) { c = null; }
      if (c && c.serverJam && !D.serverJam && SESI === s0) { D = c; D.dariCache = true; if (window.WHL_DASHAPP) window.WHL_DASHAPP.rapikanSite(D); /* dashboard-app-native-11des */ gambar(true); }
    });
  }
  function simpanCacheRingkas(r) { try { var t = JSON.stringify(r); if (t.length < 1500000) Simpan.taruh(kunciRingkas(), t); } catch (e) { /* */ } }
  /* segar-beranda-22des: 7 kartu tidak lagi diminta dalam 1 panggilan (server mengerjakan berurutan, sering > 30 dtk = semua dianggap gagal).
     Sekarang maksimal 3 panggilan, BERGANTIAN (jatah eksekusi serentak Google dipakai bersama semua app): kartu ringan dulu, lalu Target KM, lalu Sub Con + Ritase GPS
     (Sub Con juga membaca sheet trip GPS). Kartu tampil begitu datang; yang gagal tetap data lama + disebut namanya di pita. */
  var RK_SEMUA = 'pos,gps,target,subcon,insiden,do,solar', RK_RINGAN = 'pos,insiden,do,solar', RK_BERAT = ['target', 'subcon,gps'];
  /* bersih-bug-23des: kartu yang SEMBUNYI/BEKU di site aktif tidak diminta (MURATARA: tinggal pos,subcon). SERVO tetap tujuh kartu. */
  function rkDaftar() {
    var mati = function (k) { return !!(SITE && SITE.mati('kartu:' + k)); }, tanpaGps = mati('gps') && mati('ritase');
    return RK_SEMUA.split(',').filter(function (b) { return b === 'gps' || b === 'target' ? !tanpaGps : b === 'pos' || !mati(b); });
  }
  function rkBagianSite() { var d = rkDaftar().join(','); return d === RK_SEMUA ? '' : d; }
  function rkSaring(teks, ada) { return teks.split(',').filter(function (b) { return ada.indexOf(b) >= 0; }).join(','); }
  var RK_BATAS = 55000, RK_CEPAT = 20000; /* < 60 dtk (batas iPhone) */
  /* permintaan yang belum dijawab dianggap masih dikerjakan server selama ini -> tidak ada permintaan baru untuk kartu itu, juga sesudah app ditutup-buka (dicatat di HP) */
  var RK_TAHAN_RINGAN = 60000, RK_TAHAN_BERAT = 180000;
  var rkGagal = false, rkJanji = null, rkToken = '', rkRinganLagi = null, rkPergi = false;
  window.addEventListener('pagehide', function () { rkPergi = true; }); window.addEventListener('pageshow', function () { rkPergi = false; });
  function rkKunci() { var s = (window.WHL_KONFIG || {}).SITE; return 'whlV2RkJalan_' + ((s && s.kode) || '') + '_' + kunciRingkas(); }
  function rkCatatan() { try { return JSON.parse(localStorage.getItem(rkKunci()) || '{}') || {}; } catch (e) { return {}; } }
  function rkCatat(bagian, t) { try { var c = rkCatatan(); bagian.split(',').forEach(function (b) { if (t) c[b] = t; else delete c[b]; }); /* bersih-bug-23des: dicatat per kartu */ localStorage.setItem(rkKunci(), JSON.stringify(c)); } catch (e) { /* */ } }
  function rkSisaTahan(bagian) { var c = rkCatatan(); return bagian.split(',').reduce(function (n, b) { var th = RK_RINGAN.split(',').indexOf(b) >= 0 ? RK_TAHAN_RINGAN : RK_TAHAN_BERAT, u = Date.now() - (Number(c[b]) || 0); return Math.max(n, u >= 0 && u < th ? th - u : 0); }, 0); }
  function muatRingkasan(paksa) {
    if (!SESI) return Promise.resolve();
    var token = SESI.tokenPusat;
    if (sedangMuat && rkJanji && rkToken === token) return rkRinganLagi ? rkRinganLagi(!!paksa) : rkJanji; /* putaran masih jalan: ikut menunggu; kartu ringan boleh disegarkan lagi kalau sudah selesai */
    paksa = !!paksa && !rkGagal && !D.dariCache; /* sesudah gagal: pakai hasil yang sudah dihitung server, jangan memaksa hitung dari nol lagi */
    var sisa = {}, galat = '', selesai = false, habis = false, awal = !D.serverJam || !!(D.dariCache || D.segarGagal || D.menyegar), pertama = !D.serverJam || D.dariCache;
    var DAFTAR = rkDaftar(), RINGAN = rkSaring(RK_RINGAN + (DAFTAR.indexOf('gps') < 0 ? ',subcon' : ''), DAFTAR), BERAT = RK_BERAT.map(function (g) { return rkSaring(g, DAFTAR.filter(function (b) { return RINGAN.split(',').indexOf(b) < 0; })); }).filter(Boolean), gabung = null, mulaiT = Date.now(); /* bersih-bug-23des */
    sedangMuat = true; rkToken = token; rkRinganLagi = null; DAFTAR.forEach(function (b) { sisa[b] = 1; });
    var masih = function () { return !habis && !!SESI && SESI.tokenPusat === token; };
    var masuk = function (r, bagian, basi) { /* bersih-bug-23des: basi = kartu gps/target/subcon salinan server, ditampilkan dengan jamnya & tetap diminta ulang */
      if (!masih()) return;
      if (r && r.login === false) { habis = true; sedangMuat = false; if (SESI && SESI.bio) bioGugur(SESI.idProfil || SESI.idKetik); keLogin('Sesi habis. Silakan masuk lagi pakai PIN.'); return; }
      if (!r || !r.serverJam) throw new Error('Jawaban server kosong');
      if (r.user && SESI.mode === 'asli') { SESI.user = r.user; simpanSesi(); }
      var jamLama = D.serverJam ? jamData() : '', lamaD = D.bagianLama || {}, N = D.serverJam ? Object.assign({}, D) : {}, L = {};
      bagian.split(',').forEach(function (b) { N[b] = r[b]; delete sisa[b]; });
      Object.keys(sisa).forEach(function (b) { L[b] = lamaD[b] || jamLama; });
      RK_SEMUA.split(',').forEach(function (b) { if (DAFTAR.indexOf(b) < 0) delete N[b]; }); /* bersih-bug-23des: kartu yang tidak dipakai site ini tidak menyisakan data lama */
      if (basi && !(D.serverJam && Date.now() - epochData() < 1800000)) basi.split(',').forEach(function (b) { if (b && sisa[b] && r[b] && r[b].ok && r[b].jam) { N[b] = r[b]; L[b] = String(r[b].jam).replace(':', '.'); } });
      N.serverJam = r.serverJam; N.serverEpoch = r.serverEpoch; N.hariTambang = r.hariTambang; N.user = r.user || D.user;
      var kurang = Object.keys(sisa).length > 0;
      N.bagianLama = L; N.dariCache = false; N.segarGagal = selesai && kurang ? galat : ''; N.menyegar = !selesai && awal && kurang; delete N.galat;
      D = N; if (window.WHL_DASHAPP) window.WHL_DASHAPP.rapikanSite(D); /* dashboard-app-native-11des */
      simpanCacheRingkas(Object.assign({}, D, { menyegar: false })); gambar(pertama); pertama = false; if (window.WHL_DASHAPP && window.WHL_DASHAPP.segarKm && bagian.split(',').indexOf('target') >= 0) window.WHL_DASHAPP.segarKm(); /* dashboard-target-km-27des */
      if (bagian.split(',').indexOf('pos') >= 0 && ok('pos')) cekTindakBaru();
    };
    /* satu permintaan: menunggu dulu kalau permintaan sebelumnya untuk kartu yang sama belum dijawab */
    var minta = function (bagian, pk) {
      var tunda = rkSisaTahan(bagian);
      return new Promise(function (lanjut) { setTimeout(lanjut, tunda); }).then(function () {
        if (!masih()) return;
        var t = Date.now(); rkCatat(bagian, t);
        return API.Pusat.ringkasan(SESI, bagian, !!pk && !tunda, RK_BATAS).then(function (r) { rkCatat(bagian, 0); masuk(r, bagian); }, function (e) {
          var ms = Date.now() - t, putus = e instanceof TypeError || /lama menjawab/.test(String(e && e.message)); /* putus = tidak tahu apakah server masih mengerjakan */
          if (!putus || (ms < 3000 && !rkPergi)) rkCatat(bagian, 0);
          if (ms < RK_CEPAT && e && typeof e === 'object') e.cepat = 1; /* cepat gagal = tidak ada jaringan / ditolak: langsung beri tahu, tidak diulang sendiri */
          throw e;
        });
      });
    };
    var catatGalat = function (e) { galat = String((e && e.message) || e); };
    var ringan = function (pk) { var b = rkSaring(RINGAN, Object.keys(sisa)); if (!b) return Promise.resolve(); return minta(b, pk).catch(function (e) { if (!masih() || (e && e.cepat)) throw e; return minta(b, false); }); }; /* ulangan otomatis cukup 1x */
    var berat = function () {
      var ulang = [], antre = function (L, f) { return L.reduce(function (p, b) { return p.then(function () { return masih() ? f(b) : null; }); }, Promise.resolve()); };
      var G = BERAT.map(function (g) { return rkSaring(g, Object.keys(sisa)); }).filter(Boolean), semua = G.join(','), lamaMs = gabung ? semua.split(',').reduce(function (n, b) { return n + (Number(gabung[b]) || Infinity); }, 0) : Infinity; /* bersih-bug-23des: sisa kartu berat 1 panggilan HANYA kalau server menaksir totalnya < 20 dtk (gps pernah 204 dtk); gagal = dipecah lagi seperti dulu */
      return antre(G.length > 1 && lamaMs < 20000 && !rkSisaTahan(semua) ? [semua] : G.sort(function (a, b) { return rkSisaTahan(a) - rkSisaTahan(b); }), function (b) { return minta(b, paksa).catch(function (e) { catatGalat(e); if (!(e && e.cepat)) ulang = ulang.concat(b === semua ? G : [b]); }); })
        .then(function () { return antre(ulang, function (b) { return minta(b, false).catch(catatGalat); }); });
    };
    /* pusatBeranda (1 panggilan saat app dibuka) kadang sudah membawa ketujuh kartu dari cache server -> tidak perlu meminta lagi */
    rkJanji = Promise.all([API.Pusat.ringkasanSiap(SESI, DAFTAR.join(',')), API.Pusat.ringkasanSebagian()]).then(function (a) {
      var r = a[0], sb = a[1]; if (!masih()) return;
      if (r && r.serverJam && !paksa) { masuk(r, DAFTAR.join(',')); return; }
      if (sb && sb.isi && !paksa) { gabung = sb.taksir || {}; var sg = rkSaring(String(sb.segar || ''), DAFTAR); if (sg && sb.isi.serverJam) masuk(sb.isi, sg, String(sb.basi || '')); }
      return ringan(paksa).then(function () {
        if (!masih()) return;
        rkRinganLagi = function (pk) { rkRinganLagi = null; var buka = rkRinganLagiAsli; return minta(RINGAN, pk).catch(function () { /* data tadi tetap tampil */ }).then(function () { if (masih() && !selesai) rkRinganLagi = buka; }); };
        var rkRinganLagiAsli = rkRinganLagi;
        return berat();
      }, catatGalat); /* kartu ringan gagal -> kartu berat tidak dikirim */
    }).then(function () {
      if (!masih()) return;
      selesai = true; sedangMuat = false; rkRinganLagi = null; rkGagal = Object.keys(sisa).length > 0;
      if (!rkGagal) { rkSegarT = mulaiT; if (D.menyegar) { D.menyegar = false; gambar(); } return; }
      if (D.serverJam) { D.segarGagal = galat || 'Server lama menjawab'; D.menyegar = false; } else D = { galat: galat || 'Server lama menjawab. Cek sinyal, coba lagi.' };
      gambar(); /* v3.9.2: data lama tidak dibuang saat gagal */
    });
    return rkJanji;
  }
  /* pita di atas Beranda: sebut kartu mana yang masih data lama + jam datanya */
  function pitaSegar() {
    if (!D.serverJam || !(D.dariCache || D.segarGagal || D.menyegar)) return '';
    var NM = { pos: 'Pos Kontrol', gps: 'Ritase GPS', target: 'Target KM', subcon: 'Sub Con', insiden: 'Insiden', 'do': 'DO', solar: 'Solar' }, L = D.bagianLama || {}, K = Object.keys(L), hak = (SESI && SESI.user && SESI.user.kartu) || [];
    K = K.filter(function (b) { return !(b === 'do' || b === 'solar') || hak.indexOf(b) >= 0; });
    var jam = function (j) { return (j.length > 5 ? '' : 'jam ') + j; }, per = {}; K.forEach(function (b) { (per[L[b]] = per[L[b]] || []).push(NM[b] || b); });
    var rinci = Object.keys(per).map(function (j) { return per[j].join(', ') + (j ? ' (data ' + jam(j) + ')' : ''); }).join('; '), lama = 'data ' + (dataBasi() ? 'lama ' : '') + jam(jamData());
    var teks;
    if (D.segarGagal) teks = K.length ? 'Belum tersegarkan: ' + rinci + '. Kartu lain data ' + jam(jamData()) + '.' : 'Belum bisa menyegarkan data (' + D.segarGagal + '). Yang tampil ' + lama + '.';
    else if (D.dariCache) teks = 'Menyegarkan… yang tampil ' + lama + (K.length ? '; ' + rinci : '');
    else teks = K.length ? 'Masih memuat: ' + rinci + '. Kartu lain sudah terbaru.' : 'Menyegarkan… yang tampil ' + lama;
    return '<div class="pitaData' + (D.segarGagal ? ' gagal' : '') + '">' + (D.segarGagal ? IK('alarm') : '<span class="putar"></span>') + '<span>' + esc(teks) + '</span>' + (D.segarGagal ? '<button type="button" data-aksi="segar">Coba lagi</button>' : '') + '</div>';
  }
  /* percepat-app-16nov A2: status absen terakhir (HP ini) tampil dulu kalau masih hari tambang yang sama (06.00-06.00 WIB) & < 3 jam, lalu disegarkan */
  function kunciAbsen() { return 'whlV2Absen_' + String((SESI && (SESI.idProfil || SESI.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function hariTambangKe(t) { return Math.floor((t + 3600000) / 864e5); } /* WIB (+7) dikurangi 6 jam = +1 jam UTC */
  function muatAbsen() {
    var mulaiT = Date.now(); /* bersih-bug-23des */
    if (!SESI || !SESI.tokenAbm) { ABSEN = { tanpa: true }; gambar(); return; }
    var s0 = SESI; /* bersih-bug-23des: jawaban telat milik akun sebelumnya diabaikan */
    if (!ABSEN && location.hash !== '#sukses') Simpan.ambil(kunciAbsen()).then(function (v) {
      var c = null; try { c = JSON.parse(v || 'null'); } catch (e) { c = null; }
      if (c && c.h && c.h.ok && !ABSEN && SESI === s0 && Date.now() - c.t < 3 * 3600000 && hariTambangKe(c.t) === hariTambangKe(Date.now())) { ABSEN = c.h; ABSEN.dariHp = true; gambar(); }
    });
    API.Absen.status(SESI.tokenAbm).then(function (h) {
      if (SESI !== s0) return;
      if (h && h.ok) Simpan.taruh(kunciAbsen(), JSON.stringify({ t: Date.now(), h: h }));
      if (h.login === false) {
        SESI.tokenAbm = ''; SESI.abmPesan = 'Sesi absen habis. Ketuk "Aktifkan absen" lalu isi PIN.'; simpanSesi();
        if (SESI.mode === 'tiruan') { keLogin('Sesi habis. Silakan masuk lagi.'); return; } // di mode sementara sesi absen = sesi app
        ABSEN = { tanpa: true };
      } else { ABSEN = h; if (h.ok) absenT = mulaiT; }
      gambar();
    }, function (e) { if (SESI !== s0) return; ABSEN = { galat: e.message }; gambar(); });
  }
  /* Profil asli (Input DO ?mode=profiljson). KPI ikut di dalam profil; kalau profil gagal, KPI dicoba dari ?mode=kpi. */
  /* percepat-app-16nov A1: profil terakhir disimpan di HP per akun -> Beranda / Akun langsung terisi (Input DO profiljson 2,6-9 dtk), disegarkan di belakang */
  function kunciProfil() { return 'whlV2Profil_' + String((SESI && (SESI.idProfil || SESI.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function muatProfil(paksa) {
    if (!SESI) return; var s0 = SESI; /* bersih-bug-23des */
    if (!PROFIL || PROFIL.galat) Simpan.ambil(kunciProfil()).then(function (v) {
      var c = null; try { c = JSON.parse(v || 'null'); } catch (e) { c = null; }
      if (!c || !c.ok || SESI !== s0 || (PROFIL && !PROFIL.galat)) return;
      PROFIL = c; PROFIL.dariHp = true;
      var k0 = c.kpi || null; if (!KPI || KPI.galat) KPI = { bulan: (k0 && k0.bulan) || '', dibuat: (k0 && k0.dibuat) || '', persenBulan: k0 && k0.persenBulan, staf: k0 && !k0.error ? k0 : null, pesan: k0 && k0.error };
      gambar();
    });
    API.Profil.ambil(SESI.idProfil || SESI.idKetik, paksa, (SESI.user && SESI.user.nama) || SESI.namaLengkap || '').then(function (p) {
      if (SESI !== s0) return; window.WHL_PROFIL_ASAL = (p && p.siteAsalNama) || ''; /* profil-site-driver-19des: dipakai kartu BPJS */
      PROFIL = p; try { var tp = JSON.stringify(p); if (tp.length < 400000) Simpan.taruh(kunciProfil(), tp); } catch (eS) { /* penyimpanan penuh: tidak apa-apa */ }
      var k = p.kpi || null;
      KPI = { bulan: (k && k.bulan) || '', dibuat: (k && k.dibuat) || '', persenBulan: k && k.persenBulan, staf: k && !k.error ? k : null, pesan: k && k.error };
      if (kpiLewatPusat() && (p.jenis === 'staf' || !k || k.pribadi)) muatKpiSaya(); /* v3.6: nilai dari pusatKpiSaya (profil publik tidak lagi berisi nilai) */
      cekCapaianBaru(p);
      var nm = p.namaLengkap || p.nama || p.driver; if (nm && SESI) { SESI.namaLengkap = nm; if (p.jabatan) SESI.jabatan = p.jabatan; simpanSesi(); $('tAkun').textContent = inisial(nm); }
      gambar();
    }, function (e) {
      if (SESI !== s0) return; PROFIL = { galat: e.message }; gambar();
      if (kpiLewatPusat()) { muatKpiSaya(); return; }
      API.Kpi.untuk(SESI.idProfil || SESI.idKetik, SESI.namaLengkap || SESI.user.nama, paksa).then(function (k) { if (SESI !== s0) return; KPI = k; gambar(); }, function (e2) { if (SESI !== s0) return; KPI = { galat: e2.message }; gambar(); });
    });
  }
  function kpiLewatPusat() { return API.Pusat.asli() && API.Pusat.punya('pusatKpiSaya'); }
  function muatKpiSaya() {
    if (!SESI) return; var s0 = SESI; /* bersih-bug-23des */
    API.Kpi.saya(SESI).then(function (k) {
      if (SESI !== s0) return;
      if (k && k.login === false) { keLogin('Sesi habis. Silakan masuk lagi.'); return; }
      KPI = { bulan: (k && k.bulan) || '', dibuat: (k && k.dibuat) || '', persenBulan: k && k.persenBulan, staf: k && k.ok ? k.kpi : null, pesan: k && k.ok ? k.ket : (k && k.pesan) };
      if (PROFIL && !PROFIL.galat && k && k.ok) PROFIL.kpi = k.kpi;
      gambar();
    }, function (e) { if (SESI !== s0) return; KPI = { galat: e.message }; gambar(); });
  }
  /* Bandingkan lencana/achievement dengan yang terakhir dilihat di HP ini; kalau ada yang baru / naik tingkat -> rayakan. */
  function cekCapaianBaru(p) {
    if (!SESI) return;
    var kini = {}; (p.pencapaian || []).forEach(function (x) { kini['a:' + (x.id || x.nm)] = x.tier || '1'; }); (p.lencana || []).forEach(function (x) { kini['l:' + x.nm] = x.tier || '1'; });
    var kunci = 'whlV2Capai_' + String(SESI.idProfil || SESI.idKetik).replace(/[^A-Z0-9]/g, '');
    Simpan.ambil(kunci).then(function (v) {
      var lama = null; try { lama = JSON.parse(v || 'null'); } catch (e) { lama = null; }
      Simpan.taruh(kunci, JSON.stringify(kini));
      if (!lama) return; // pertama kali: jangan rayakan semuanya sekaligus
      var baru = Object.keys(kini).filter(function (k) { return lama[k] !== kini[k]; });
      if (!baru.length) return;
      R.konfeti(); R.bunyi('achievement'); R.getar('sukses'); roti('🏆 ' + (baru.length > 1 ? baru.length + ' pencapaian baru!' : 'Pencapaian baru: ' + baru[0].slice(2)));
    });
  }
  /* ---------- potongan tampilan ---------- */
  function chipAbsen() {
    if (SESI && SESI.user.peran === 'driver') return '';
    if (!ABSEN) return '<span class="chip"><span class="putar"></span> Memuat absen...</span>';
    if (ABSEN.tanpa) return '<span class="chip kuning">Absen mandiri belum aktif</span>';
    if (ABSEN.galat) return '<span class="chip merah">Absen: ' + esc(ABSEN.galat) + '</span>';
    if (!ABSEN.ok) return '<span class="chip merah">' + esc(ABSEN.pesan || 'Gagal memuat absen') + '</span>';
    var c = ABSEN.hari || [], m = c.filter(function (x) { return x.tipe === 'Masuk'; })[0], p = c.filter(function (x) { return /^Pulang/.test(x.tipe); })[0];
    return (m ? '<span class="chip ' + (m.status === 'Telat' ? 'kuning' : 'hijau') + '">Masuk ' + esc(String(m.jam).replace(':', '.')) + (m.status === 'Telat' ? ' · telat' : '') + '</span>' : '<span class="chip">Belum masuk</span>')
      + (p ? '<span class="chip biru">Pulang ' + esc(String(p.jam).replace(':', '.')) + '</span>' : (m ? '<span class="chip">Belum pulang</span>' : ''));
  }
  function tombolAbsen() {
    if (ABSEN && ABSEN.tanpa) return '<div class="kecil" style="margin-top:10px">' + esc((SESI && SESI.abmPesan) || 'Absen mandiri belum aktif di HP ini.') + '</div>' + (SESI && SESI.mode === 'asli' ? '<button type="button" class="tKecil" data-aksi="aktifAbsen" style="margin-top:10px;width:100%">Aktifkan absen (isi PIN)</button>' : '');
    return '<button type="button" class="tUtama tHijau" data-aksi="absen" style="margin-top:12px">🤳 ABSEN SEKARANG</button><div class="kecil" style="margin-top:8px;text-align:center">GPS maks ' + esc((ABSEN && ABSEN.titik && ABSEN.titik.radius) || 100) + ' m dari titik site + cek wajah.</div>';
  }
  function naik(n, des) { var v = Number(n) || 0; return '<span data-naik="' + v + '" data-des="' + (des || 0) + '">' + v.toLocaleString('id-ID', { minimumFractionDigits: des || 0, maximumFractionDigits: des || 0 }) + '</span>'; }
  function ring(ik, jd, ag, kt, ekstra) { return '<div class="ring' + (ekstra && ekstra.lebar ? ' lebar' : '') + '"><span class="ik">' + ik + '</span><span class="jd">' + esc(jd) + '</span><span class="ag">' + ag + '</span><span class="kt">' + kt + '</span>' + contoh() + ((ekstra && ekstra.html) || '') + '</div>'; }
  function ok(b) { return D[b] && D[b].ok; }
  function hitungUnit() { var h = {}; ((D.pos && D.pos.units) || []).filter(function (u) { return !u.tk; }) /* hitung-unit-hauling-26des: Tronton sewa / tidak hauling tidak dihitung */.forEach(function (u) { h[u.s] = (h[u.s] || 0) + 1; }); var x = (D.pos && D.pos.hit) || {}; Object.keys(x).forEach(function (k) { if (typeof x[k] === 'number' && !(k in h)) h[k] = x[k]; }); return h; }
  var STATUS = { siap: ['Sudah dicek', '#16a34a'], belum: ['Belum masuk', '#6366f1'], nunggu: ['Nunggu mekanik', '#eab308'], dikerjakan: ['Lagi diperbaiki', '#f97316'], standby: ['Standby', '#a3acb9'] };
  var WARNA_TINDAK = { tindak: '#dc2626' };

  /* v3.14 ATUR BERANDA (Reza: "ikon itu mungkin bisa di edit semua aja sesuai selera"): pengguna memilih ikon grid Beranda + urutannya.
     Disimpan per akun di HP (whlBerandaIkon_<akun>, daftar id). Hanya menu yang boleh untuk akun itu yang bisa dipilih; ikon "Lainnya" selalu terakhir.
     item = [ikon, label, ke (aksi), lencana, id simpan] */
  var IKON_PILIH = null, IKON_MAKS = 11, IKON_BAWAAN = 7;
  function kunciIkon() { return 'whlBerandaIkon_' + String((SESI && (SESI.idProfil || SESI.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function muatIkonPilih() {
    IKON_PILIH = null;
    return Simpan.ambil(kunciIkon()).then(function (v) {
      try { var a = JSON.parse(v || 'null'); IKON_PILIH = Array.isArray(a) && a.length ? a : null; } catch (e) { IKON_PILIH = null; }
      /* v3.15: id lama "absen" (v3.14) -> "kehadiran", posisinya tetap; disimpan ulang sekali */
      if (IKON_PILIH && IKON_PILIH.indexOf('absen') >= 0) { var b = []; IKON_PILIH.forEach(function (id) { id = id === 'absen' ? 'kehadiran' : id; if (b.indexOf(id) < 0) b.push(id); }); IKON_PILIH = b; Simpan.taruh(kunciIkon(), JSON.stringify(b)); }
      /* v3.31 hub: id lama gaji/kasbon/dokkas/hazard/hazardCek/poin/peringkat/poinAcc/poinRekap -> hubGaji/hubHazard/hubPoin; disimpan ulang sekali */
      var mg = IKON_PILIH && window.WHL_HUB && window.WHL_HUB.migrasi(IKON_PILIH); if (mg) { IKON_PILIH = mg; Simpan.taruh(kunciIkon(), JSON.stringify(mg)); }
    });
  }
  function lemburTanda() { var L = window.WHL_LEMBUR ? window.WHL_LEMBUR.ringkas() : null, I = window.WHL_IZIN ? window.WHL_IZIN.ringkas() : null; return (L && L.bolehAcc ? L.menunggu : 0) + (I && I.bolehAcc ? I.menungguAcc : 0); } /* v3.19: + izin menunggu ACC */
  function kandidatLayanan() {
    var L = [], tambah = function (x) { if (!L.some(function (y) { return y[4] === x[4]; })) L.push(x); };
    if (SESI.user.peran !== 'driver') tambah(['absen', 'Kehadiran', 'tab:absen', lemburTanda(), 'kehadiran']); /* v3.15 (Reza): menu Absen diganti hub Kehadiran (absen, izin/cuti, lembur) */
    if (bolehUnit()) tambah(['truk', 'Unit', 'tab:unit', daftarTindak().total, 'unit']);
    if (forumTampil()) tambah(['forum', 'Forum', 'forum', forumBaru(), 'forum']);
    if (adalahDriver()) { if (driverPunya('pusatProfilDriver')) { tambah(['idcard', 'ID card', 'drvProfil', 0, 'drvProfil']); tambah(['dokSaya', 'Dokumen saya', 'drvDok', 0, 'drvDok']); } if (driverPunya('pusatDoSaya')) tambah(['doSaya', 'DO saya', 'drvDo', 0, 'drvDo']); tambah(driverPunya('pusatP2hSaya') ? ['p2h', 'P2H saya', 'drvP2h', 0, 'p2h'] : ['p2h', 'P2H harian', 'web:' + K.DASH + '?mode=p2hharian', 0, 'p2h']); /* v3.37: riwayat P2H GASPOL kalau server siap */ } /* v3.29 menu driver */
    else tambah(['input', 'Input', 'lapor', 0, 'input']);
    if (window.WHL_MENUINPUT && window.WHL_MENUINPUT.bolehCepat && window.WHL_MENUINPUT.bolehCepat(SESI)) tambah(['ban', 'Input ban', 'inputBan', 0, 'inputBan']); /* input-ban-cepat-1jan: Reza, Rike, Melisa */
    if (window.WHL_KUIS && window.WHL_KUIS.aktif(SESI)) tambah(['kuis', 'Kuis safety', 'kg:kuis', 0, 'kuis']); /* tahap5 Andro-A: khusus driver; ketuk ditangani kuis.js (data-ke="kg:kuis") */
    if (window.WHL_NOTA && window.WHL_NOTA.boleh(SESI)) tambah(['notaBengkel', 'Nota bengkel', 'nota', 0, 'nota']); /* v3.10 khusus pengawas / admin / pimpinan */
    if (window.WHL_LABA && window.WHL_LABA.boleh(SESI)) tambah(['laba', 'Laba unit', 'laba', 0, 'laba']); /* laba-pimpinan-15nov: khusus pimpinan / penuh */
    if (window.WHL_ARUSDANA && window.WHL_ARUSDANA.boleh(SESI)) tambah(['gaji', 'Arus dana CPS', 'arusDana', 0, 'arusDana']); /* arus-dana-cps-21des: khusus Fanza (flag server user.arusDana) */
    if (window.WHL_OL && window.WHL_OL.boleh(SESI)) tambah(['dokumen', 'Offering Letter', 'offering', 0, 'offering']); /* dokumen-ol-22des: khusus peran pimpinan (server menolak yang lain) */
    if (window.WHL_SLIP) { window.WHL_SLIP.pasang(ctxAsisten()); if (window.WHL_SLIP.boleh(SESI)) tambah(['dokKasbon', 'Slip gaji', 'slipGaji', 0, 'slipGaji']); } /* slip-gaji-staf-24des: slip milik sendiri; bagikan hanya ID Pak Fanza (server) */
    if (window.WHL_GA) { window.WHL_GA.pasang(ctxNota()); if (window.WHL_GA.boleh(SESI)) tambah(['centang', 'Ceklis GA', 'ga', window.WHL_GA.tanda(), 'ga']); } /* ceklis-ga-hardi-11des */
    if (window.WHL_SOLAR) window.WHL_SOLAR.pasang(ctxNota()); /* app-solar-12des: kiriman solar yang tertunda */
    if (window.WHL_INV) { window.WHL_INV.pasang(ctxNota()); if (window.WHL_INV.boleh(SESI)) tambah(['gudang', 'Ceklis Inventaris', 'inv', 0, 'inv']); } /* inventaris-ke-app-11des */
    if (window.WHL_KATALOG && window.WHL_KATALOG.boleh(SESI) && !(window.WHL_HRD && window.WHL_HRD.mode(SESI))) /* app-hrd-seperti-karyawan-27nov */ tambah(['katalog', 'Katalog unit', 'katalog', 0, 'katalog']); /* katalog-unit-16nov: pimpinan / admin / pengawas */
    if (window.WHL_KARYAWAN && window.WHL_KARYAWAN.boleh(SESI)) tambah(['idcard', 'Data karyawan', 'karyawan', 0, 'karyawan']); /* karyawan-baru-21nov: khusus Fanza/Reza/Rike */
    if (window.WHL_KS && window.WHL_KS.boleh(SESI, ctxDriver())) tambah(window.WHL_KS.ubin()); /* kimper-sementara-app-1des: admin Rike + pimpinan (ubah), pengawas/HSE (lihat), pemegang kimper (status sendiri) */
    if (window.WHL_KU && window.WHL_KU.boleh(SESI)) tambah(['akun', 'Kelola user', 'kelolaUser', 0, 'kelolaUser']); /* app-kelola-user-24nov: khusus pengelola akun */
    if (window.WHL_PDB && window.WHL_PDB.boleh(SESI)) tambah(['database', 'Database', 'database', 0, 'database']); /* app-pusat-database-25nov: khusus PDB_AKSES (server user.pdb) */
    if (window.WHL_PK && window.WHL_PK.boleh(SESI)) tambah(['posKontrol', 'Pos Kontrol', 'posKontrol', 0, 'posKontrol']); /* app-poskontrol-25nov: pengawas/mekanik/admin/pimpinan (server user.pk) */
    if (window.WHL_P2H && window.WHL_P2H.boleh(SESI)) tambah(['p2h', window.WHL_P2H.judul(SESI), 'p2hIsi', window.WHL_P2H.antre(), 'p2hIsi']); /* app-p2h-harian-26nov: driver mengisi, pengawas melihat; angka = belum terkirim */
    if (window.WHL_JALAN && window.WHL_JALAN.boleh(SESI)) { window.WHL_JALAN.pasang(ctxDriver()); tambah(['jalan', 'Kondisi jalan', 'jalan', 0, 'jalan']); } if (window.WHL_HAZARD && window.WHL_HAZARD.boleh(SESI)) { window.WHL_HAZARD.pasang(ctxDriver()); tambah(['hazard', 'Lapor hazard', 'hazard', 0, 'hazard']); if (window.WHL_HAZARD.bolehValidasi(SESI)) tambah(['hazardCek', 'Validasi hazard', 'hazardCek', window.WHL_HAZARD.jumlahTunggu(), 'hazardCek']); } /* tahap36-17nov B: Kondisi jalan / Lapor hazard / Validasi hazard; klik [data-ke] ditangani jalan.js & hazard.js sendiri */
    if (window.WHL_GAJI && window.WHL_GAJI.boleh(SESI)) tambah(['gaji', window.WHL_GAJI.judul(SESI), 'gaji', 0, 'gaji']); /* gaji-driver-app-15nov (v3.14: hak dari pusatGajiAkses) */
    if (KSN && (KSN.ada || KSN.perluPin) && SESI.user.peran !== 'driver') tambah(['kuesioner', 'Kuesioner', 'ksn', KSN.ada && KSN.buka ? KSN.sisa : 0, 'ksn']);
    tambah(['profil', 'Nilai saya', 'tab:akun', 0, 'profil']);
    if (window.WHL_KASBON && window.WHL_KASBON.boleh(SESI)) tambah(['kasbon', 'Ajuan kasbon', 'kasbon', 0, 'kasbon']); /* gaji-driver-app-15nov: semua staf (cicilan HP diri sendiri) */
    if (window.WHL_DOKKAS && window.WHL_DOKKAS.boleh(SESI)) tambah(['dokKasbon', (window.WHL_DOKKAS.nama ? window.WHL_DOKKAS.nama() : 'Dokumen kasbon'), 'dokkas', 0, 'dokkas']); /* dokumen-semua-mtb-22des */ /* v3.15: arsip ajuan + rekap potongan (admin/pimpinan/Fanza/Reza) */
    if (window.WHL_POIN) window.WHL_POIN.menu(SESI).forEach(function (x) { tambah(x); }); /* app-tahap36 C: Poin WHL, Peringkat, ACC & Rekap tukar poin */
    appsSaya().forEach(function (a) { if (a.ke === 'posKontrol' && window.WHL_PK && window.WHL_PK.boleh(SESI)) return; /* pk-4-jenis-petugas-26nov */ tambah([a.ik || IKON_DIV[a.d] || 'web', a.n.replace(/ WHL$/, '').replace(/^Live Monitor /, '').replace(/^Dashboard /, ''), 'web:' + alamat(a), 0, 'app:' + a.n]); });
    /* tambahan yang biasanya cuma di "Lainnya" (boleh dipasang di Beranda juga) */
    tambah(['kotak', 'Kotak masuk', 'tab:kotak', kotakBelum(), 'kotak']);
    if (hitungProyeksi() && !adalahDriver()) tambah(['proyeksi', 'Proyeksi', 'proyeksi', 0, 'proyeksi']);
    if (KSN && KSN.ada && KSN.k3) tambah(['insiden', 'Penilaian K3', 'k3', 0, 'k3']);
    if (window.WHL_BANNER && window.WHL_BANNER.admin()) tambah(['kreatif', 'Kelola banner', 'kelolaBanner', 0, 'kelolaBanner']);
    L = L.filter(bukanMati); /* pilih-site-appwhl-10des: ubin SEMBUNYI/BEKU site aktif */
    return window.WHL_HUB ? window.WHL_HUB.gabung(L) : L; /* v3.31 hub: Hazard / Gaji & Kasbon / Poin WHL jadi 1 ikon */
  }
  /** bawaan: urutan lama (7 ikon pertama) tanpa tambahan "Lainnya"; pimpinan/penuh: Ajuan kasbon ikut tampil (Reza 15 Nov) */
  function driverPunya(fn) { return !!window.WHL_DRIVER && window.WHL_DRIVER.punya(fn); }
  function bawaanLayanan(K) {
    var ekstra = ['kotak', 'proyeksi', 'k3', 'kelolaBanner'], U = K.filter(function (x) { return ekstra.indexOf(x[4]) < 0; });
    if (['pimpinan', 'penuh'].indexOf(SESI.user.peran) >= 0) {
      var kb = U.filter(function (x) { return x[4] === 'kasbon' || x[4] === 'hubGaji'; })[0]; /* v3.31: kasbon ada di ikon Gaji & Kasbon */
      if (kb && U.indexOf(kb) >= IKON_BAWAAN) { U = U.filter(function (x) { return x !== kb; }); U.splice(IKON_BAWAAN - 1, 0, kb); }
    }
    return U.slice(0, IKON_BAWAAN);
  }
  function layananBeranda() {
    var K = kandidatLayanan(), L = null;
    if (IKON_PILIH) { var peta = {}; K.forEach(function (x) { peta[x[4]] = x; }); L = IKON_PILIH.map(function (id) { return peta[id]; }).filter(Boolean).slice(0, IKON_MAKS); }
    return L && L.length ? L : bawaanLayanan(K);
  }
  /* Grid ikon bulat "layanan" (pola beranda app dompet/belanja). v3.14: isi & urutan bisa diatur sendiri (tombol "Atur ikon" / tekan lama ikon). */
  function layanan() {
    var L = layananBeranda().concat([['lainnya', 'Lainnya', 'lainnya']]); // ikon terakhir selalu "Lainnya" (lembar bawah semua layanan)
    return '<div class="layanan" id="gridBeranda">' + L.map(function (x) { return '<button type="button" class="ly" data-ke="' + esc(x[2]) + '"' + (x[4] ? ' data-fitur="' + esc(x[4]) + '"' : '') + '><span>' + ILUS(x[0]) + (x[3] ? '<i class="tanda angka">' + (x[3] > 9 ? '9+' : x[3]) + '</i>' : (labelBaru(x[4]) ? '<i class="baru">Baru</i>' : '')) + '</span><b>' + esc(x[1]) + '</b></button>'; }).join('') + '</div>'
      + '<div class="atrBaris"><button type="button" class="atrTombol" data-ke="aturBeranda" aria-label="Atur ikon Beranda">✏️ Atur ikon</button></div>';
  }
  /* layar Atur Beranda */
  var atrEl = null, ATR = [];
  function gayaAtur() {
    if (document.getElementById('atrGaya')) return;
    var st = document.createElement('style'); st.id = 'atrGaya';
    st.textContent = '.atrBaris{display:flex;justify-content:flex-end;margin:-2px 0 2px}.lembarLy .atrBaris{margin:0 0 -34px}.atrTombol{font-size:12px;font-weight:700;color:var(--redup);padding:6px 10px;border-radius:99px;min-height:32px;background:var(--panel2)}'
      + '.atrLapis .ksnIsi{padding-bottom:30px}.atrBar{display:flex;align-items:center;gap:8px;padding:8px 2px;border-top:1px solid var(--garis)}.atrBar:first-child{border-top:0}'
      + '.atrBar .ik{width:40px;height:40px;flex:none}.atrBar .ik .ilus{width:40px;height:40px}.atrBar b{flex:1;min-width:0;font-size:14.5px}.atrBar .no{width:20px;color:var(--redup);font-size:12px;font-weight:800;text-align:center;flex:none}'
      + '.atrBar button{width:40px;height:40px;border-radius:12px;background:var(--panel2);font-size:17px;font-weight:800;color:var(--teks);flex:none}.atrBar button:disabled{opacity:.3}'
      + '.atrBar button.tbh{width:auto;padding:0 12px;font-size:13px;color:var(--utama)}.atrBar button.hps{color:var(--tMerah)}.atrBar.geser{background:var(--tint);border-radius:12px}';
    document.head.appendChild(st);
  }
  function bukaAturBeranda() {
    gayaAtur(); ATR = layananBeranda().map(function (x) { return x[4]; });
    if (atrEl) atrEl.remove();
    atrEl = document.createElement('div'); atrEl.className = 'lapis ksnLapis atrLapis'; document.body.appendChild(atrEl);
    requestAnimationFrame(function () { if (atrEl) atrEl.classList.add('tampil'); });
    atrEl.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-t]'); if (!b) return; var n = b.getAttribute('data-t'), id = b.getAttribute('data-id'), i = ATR.indexOf(id);
      if (n === 'tutup') { tutupAtur(); return; }
      if (n === 'naik' && i > 0) { ATR.splice(i, 1); ATR.splice(i - 1, 0, id); }
      else if (n === 'turun' && i >= 0 && i < ATR.length - 1) { ATR.splice(i, 1); ATR.splice(i + 1, 0, id); }
      else if (n === 'hapus' && i >= 0) { if (ATR.length <= 1) { roti('Sisakan minimal 1 ikon.'); return; } ATR.splice(i, 1); }
      else if (n === 'tambah' && i < 0) { if (ATR.length >= IKON_MAKS) { roti('Maksimal ' + IKON_MAKS + ' ikon di Beranda.'); return; } ATR.push(id); }
      else if (n === 'simpan') { IKON_PILIH = ATR.slice(); Simpan.taruh(kunciIkon(), JSON.stringify(IKON_PILIH)); R.bunyi('sukses'); R.getar('sukses'); roti('Ikon Beranda disimpan.'); tutupAtur(); return; }
      else if (n === 'bawaan') { IKON_PILIH = null; Simpan.taruh(kunciIkon(), null); R.getar(); roti('Ikon Beranda kembali ke bawaan.'); tutupAtur(); return; }
      else return;
      R.getar(); gambarAtur(id);
    });
    gambarAtur();
  }
  function gambarAtur(sorot) {
    if (!atrEl) return;
    var K = kandidatLayanan(), peta = {}; K.forEach(function (x) { peta[x[4]] = x; }); ATR = ATR.filter(function (id) { return peta[id]; });
    var gulir = atrEl.querySelector('.ksnIsi'), y = gulir ? gulir.scrollTop : 0;
    var baris = function (x, i) {
      return '<div class="atrBar' + (x[4] === sorot ? ' geser' : '') + '"><span class="no">' + (i + 1) + '</span><span class="ik">' + ILUS(x[0]) + '</span><b>' + esc(x[1]) + '</b>'
        + '<button type="button" data-t="naik" data-id="' + esc(x[4]) + '" aria-label="Naik"' + (i === 0 ? ' disabled' : '') + '>↑</button><button type="button" data-t="turun" data-id="' + esc(x[4]) + '" aria-label="Turun"' + (i === ATR.length - 1 ? ' disabled' : '') + '>↓</button>'
        + '<button type="button" class="hps" data-t="hapus" data-id="' + esc(x[4]) + '" aria-label="Sembunyikan dari Beranda">✕</button></div>';
    };
    var sisa = K.filter(function (x) { return ATR.indexOf(x[4]) < 0; });
    atrEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-t="tutup" aria-label="Kembali">‹</button><div class="nm">Sesuai selera<b>Atur ikon Beranda</b></div></div>'
      + '<div class="ksnIsi">' + (W3 ? W3.panggung({ label: 'Tampil di Beranda', angkaHtml: ATR.length + '<small> dari ' + IKON_MAKS + '</small>', isiHtml: '<div class="w3-jejer" aria-hidden="true">' + ATR.map(function (id) { return '<span class="ik">' + ILUS(peta[id][0]) + '</span>'; }).join('') + '</div>' }) : '') /* w3d-atur */ + '<div class="kecil" style="margin:0 4px 10px;line-height:1.5">Pilih ikon yang tampil di Beranda (maks ' + IKON_MAKS + ') dan urutannya dengan ↑ ↓. Ikon <b>Lainnya</b> selalu di paling akhir. Tersimpan di HP ini untuk akunmu.</div>'
      + '<h2 class="bagW">Tampil di Beranda <span>' + ATR.length + '/' + IKON_MAKS + '</span></h2><div class="kartu">' + ATR.map(function (id, i) { return baris(peta[id], i); }).join('') + '</div>'
      + (sisa.length ? '<h2 class="bagW">Bisa ditambahkan <span>' + sisa.length + '</span></h2><div class="kartu">' + sisa.map(function (x) { return '<div class="atrBar"><span class="ik">' + ILUS(x[0]) + '</span><b>' + esc(x[1]) + '</b><button type="button" class="tbh" data-t="tambah" data-id="' + esc(x[4]) + '">+ Tambah</button></div>'; }).join('') + '</div>' : '')
      + '<button type="button" class="tUtama" data-t="simpan">Simpan</button><button type="button" class="tKecil" data-t="bawaan" style="width:100%;margin-top:10px">Kembalikan bawaan</button></div>';
    var g2 = atrEl.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
  }
  function tutupAtur() { if (!atrEl) return; var d = atrEl; atrEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (tab === 'beranda') gambar(); }
  /* tekan lama ikon grid Beranda (0,6 dtk) = buka Atur ikon */
  (function () {
    var t = null, lama = false;
    document.addEventListener('pointerdown', function (e) { var b = e.target.closest && e.target.closest('#gridBeranda .ly'); if (!b) return; lama = false; clearTimeout(t); t = setTimeout(function () { lama = true; R.getar('sedang'); bukaAturBeranda(); }, 600); });
    ['pointerup', 'pointercancel', 'pointerleave', 'pointermove'].forEach(function (n) { document.addEventListener(n, function (e) { if (n === 'pointermove' && Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) < 6) return; clearTimeout(t); }, true); });
    document.addEventListener('click', function (e) { if (lama && e.target.closest && e.target.closest('#gridBeranda')) { lama = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('#gridBeranda')) e.preventDefault(); });
  })();
  /* v3.0 lembar "Lainnya": semua layanan asli + aplikasi web WHL, ikon ilustrasi berwarna (buatan sendiri, palet WHL) */
  var ILUS = window.WHL_ILUS;
  /* tahap1-16nov: x[4] = id fitur (sama dengan id Atur Beranda). Label "Baru" dari labelBaru(): 7 hari sejak K.RILIS_FITUR[id] dan belum pernah dibuka di HP ini. */
  function petakLy(x) { return '<button type="button" class="ly lyL" data-ke="' + esc(x[2]) + '"' + (x[4] ? ' data-fitur="' + esc(x[4]) + '"' : '') + '><span>' + ILUS(x[0]) + (x[3] ? '<i class="tanda angka">' + (x[3] > 9 ? '9+' : x[3]) + '</i>' : '') + (labelBaru(x[4]) ? '<i class="baru">Baru</i>' : '') + '</span><b>' + esc(x[1]) + '</b></button>'; }
  var BARU_KUNCI = 'whlBaruDibuka';
  function baruDibuka() { try { var o = JSON.parse(localStorage.getItem(BARU_KUNCI) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function labelBaru(id) {
    var R0 = K.RILIS_FITUR || {}, t = id && R0[id]; if (!t) return false;
    var umur = (Date.now() - Date.parse(t + 'T06:00:00+07:00')) / 864e5;
    var dibuka = baruDibuka()[id]; return umur >= 0 && umur < 7 && !(dibuka && dibuka >= Date.parse(t + 'T06:00:00+07:00')); /* app-lemot-2des: dibuka SEBELUM tanggal rilis terbaru = label Baru lagi */
  }
  function tandaiDibuka(id) { if (!id || !(K.RILIS_FITUR || {})[id]) return; var o = baruDibuka(); if (o[id]) return; o[id] = Date.now(); try { localStorage.setItem(BARU_KUNCI, JSON.stringify(o)); } catch (e) { /* mode privat: label tetap tampil, tidak apa-apa */ } }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-fitur]'); if (!b) return; tandaiDibuka(b.getAttribute('data-fitur')); var i = b.querySelector('.baru'); if (i) i.remove(); }, true);
  function lembarLainnya() {
    var A = [], T2 = daftarTindak();
    if (SESI.user.peran !== 'driver') A.push(['absen', 'Kehadiran', 'tab:absen', lemburTanda(), 'kehadiran']); /* v3.15: absen + izin/cuti + lembur */
    if (bolehUnit()) A.push(['truk', 'Unit hari ini', 'tab:unit', T2.total]);
    if (forumTampil()) A.push(['forum', 'Forum', 'forum', forumBaru()]);
    if (adalahDriver()) { if (driverPunya('pusatProfilDriver')) { A.push(['idcard', 'ID card', 'drvProfil', 0, 'drvProfil']); A.push(['dokSaya', 'Dokumen saya', 'drvDok', 0, 'drvDok']); } if (driverPunya('pusatDoSaya')) A.push(['doSaya', 'DO saya', 'drvDo', 0, 'drvDo']); A.push(driverPunya('pusatP2hSaya') ? ['p2h', 'P2H saya', 'drvP2h', 0, 'p2h'] : ['p2h', 'P2H harian', 'web:' + K.DASH + '?mode=p2hharian', 0, 'p2h']); /* v3.37 */ } /* v3.29 menu driver */
    else A.push(['input', 'Input cepat', 'lapor']);
    if (window.WHL_MENUINPUT && window.WHL_MENUINPUT.bolehCepat && window.WHL_MENUINPUT.bolehCepat(SESI)) A.push(['ban', 'Input ban', 'inputBan', 0, 'inputBan']); /* input-ban-cepat-1jan */
    if (window.WHL_KUIS && window.WHL_KUIS.aktif(SESI)) A.push(['kuis', 'Kuis safety', 'kg:kuis', 0, 'kuis']); /* tahap5 Andro-A */
    if (window.WHL_NOTA && window.WHL_NOTA.boleh(SESI)) A.push(['notaBengkel', 'Nota bengkel', 'nota', 0, 'nota']);
    if (window.WHL_LABA && window.WHL_LABA.boleh(SESI)) A.push(['laba', 'Laba unit', 'laba', 0, 'laba']); /* laba-pimpinan-15nov */
    if (window.WHL_ARUSDANA && window.WHL_ARUSDANA.boleh(SESI)) A.push(['gaji', 'Arus dana CPS', 'arusDana', 0, 'arusDana']); /* arus-dana-cps-21des */
    if (window.WHL_OL && window.WHL_OL.boleh(SESI)) A.push(['dokumen', 'Offering Letter', 'offering', 0, 'offering']); /* dokumen-ol-22des */
    if (window.WHL_SLIP && window.WHL_SLIP.boleh(SESI)) A.push(['dokKasbon', 'Slip gaji', 'slipGaji', 0, 'slipGaji']); /* slip-gaji-staf-24des */
    if (window.WHL_GA && window.WHL_GA.boleh(SESI)) A.push(['centang', 'Ceklis GA', 'ga', window.WHL_GA.tanda(), 'ga']); /* ceklis-ga-hardi-11des */
    if (window.WHL_INV && window.WHL_INV.boleh(SESI)) A.push(['gudang', 'Ceklis Inventaris', 'inv', 0, 'inv']); /* inventaris-ke-app-11des */
    if (window.WHL_KATALOG && window.WHL_KATALOG.boleh(SESI) && !(window.WHL_HRD && window.WHL_HRD.mode(SESI))) /* app-hrd-seperti-karyawan-27nov */ A.push(['katalog', 'Katalog unit', 'katalog', 0, 'katalog']); /* katalog-unit-16nov */
    if (window.WHL_KARYAWAN && window.WHL_KARYAWAN.boleh(SESI)) A.push(['idcard', 'Data karyawan', 'karyawan', 0, 'karyawan']); /* karyawan-baru-21nov */
    if (window.WHL_KS && window.WHL_KS.boleh(SESI, ctxDriver())) A.push(window.WHL_KS.ubin()); /* kimper-sementara-app-1des */
    if (window.WHL_KU && window.WHL_KU.boleh(SESI)) A.push(['akun', 'Kelola user', 'kelolaUser', 0, 'kelolaUser']); /* app-kelola-user-24nov */
    if (window.WHL_PDB && window.WHL_PDB.boleh(SESI)) A.push(['database', 'Database', 'database', 0, 'database']); /* app-pusat-database-25nov */
    if (window.WHL_PK && window.WHL_PK.boleh(SESI)) A.push(['posKontrol', 'Pos Kontrol', 'posKontrol', 0, 'posKontrol']); /* app-poskontrol-25nov */
    if (window.WHL_P2H && window.WHL_P2H.boleh(SESI)) A.push(['p2h', window.WHL_P2H.judul(SESI), 'p2hIsi', window.WHL_P2H.antre(), 'p2hIsi']); /* app-p2h-harian-26nov */
    if (window.WHL_JALAN && window.WHL_JALAN.boleh(SESI)) { window.WHL_JALAN.pasang(ctxDriver()); A.push(['jalan', 'Kondisi jalan', 'jalan', 0, 'jalan']); } if (window.WHL_HAZARD && window.WHL_HAZARD.boleh(SESI)) { window.WHL_HAZARD.pasang(ctxDriver()); A.push(['hazard', 'Lapor hazard', 'hazard', 0, 'hazard']); if (window.WHL_HAZARD.bolehValidasi(SESI)) A.push(['hazardCek', 'Validasi hazard', 'hazardCek', window.WHL_HAZARD.jumlahTunggu(), 'hazardCek']); } /* tahap36-17nov B */
    if (window.WHL_GAJI && window.WHL_GAJI.boleh(SESI)) A.push(['gaji', window.WHL_GAJI.judul(SESI), 'gaji', 0, 'gaji']); /* gaji-driver-app-15nov */
    if (window.WHL_KASBON && window.WHL_KASBON.boleh(SESI)) A.push(['kasbon', 'Ajuan kasbon', 'kasbon', 0, 'kasbon']); /* gaji-driver-app-15nov */
    if (window.WHL_DOKKAS && window.WHL_DOKKAS.boleh(SESI)) A.push(['dokKasbon', (window.WHL_DOKKAS.nama ? window.WHL_DOKKAS.nama() : 'Dokumen kasbon'), 'dokkas', 0, 'dokkas']); /* v3.15 */ /* dokumen-semua-mtb-22des */
    if (window.WHL_POIN) window.WHL_POIN.menu(SESI).forEach(function (x) { A.push(x); }); /* app-tahap36 C */
    A.push(['kotak', 'Kotak masuk', 'tab:kotak', kotakBelum(), 'kotak']);
    if (hitungProyeksi() && !adalahDriver()) A.push(['proyeksi', 'Proyeksi target', 'proyeksi', 0, 'proyeksi']);
    if (KSN && (KSN.ada || KSN.perluPin)) A.push(['kuesioner', 'Kuesioner', 'ksn', KSN.ada && KSN.buka ? KSN.sisa : 0]);
    if (KSN && KSN.ada && KSN.k3) A.push(['insiden', 'Penilaian K3', 'k3']);
    A.push(['profil', 'Nilai saya', 'tab:akun']);
    A.push(['akun', 'Akun', 'tab:akun']);
    if (window.WHL_BANNER && window.WHL_BANNER.admin()) A.push(['kreatif', 'Kelola banner', 'kelolaBanner', 0, 'kelolaBanner']);
    A = A.filter(bukanMati); /* pilih-site-appwhl-10des */
    var W = appsSaya().filter(function (a) { return !(a.ke === 'posKontrol' && window.WHL_PK && window.WHL_PK.boleh(SESI)); }) /* pk-4-jenis-petugas-26nov */.map(function (a) { return [a.ik || IKON_DIV[a.d] || 'web', a.n.replace(/ WHL$/, '').replace(/^Live Monitor /, ''), 'web:' + alamat(a), 0, 'app:' + a.n]; });
    /* app-ubin-pusatweb-27nov: ubin "Pusat WHL web" DIBUANG untuk semua peran (halaman webnya sendiri tidak diubah) */
    bukaLembar('<div class="lembarLy"><div class="atrBaris"><button type="button" class="atrTombol" data-ke="aturBeranda">✏️ Atur ikon Beranda</button></div>' + (W3 ? W3.puncak({ label: 'Semua menu untukmu', angkaHtml: 'Layanan WHL', teks: 1, gambar: 'kotak' }) : '<h3>Layanan WHL</h3>') /* w3d-lainnya */ + '<div class="layanan">' + (window.WHL_HUB ? window.WHL_HUB.gabung(A) : A).map(petakLy).join('') + '</div>'
      + (W.length ? '<h3>Aplikasi WHL</h3><div class="kecil" style="margin:-4px 0 10px">Halaman web, dibuka di dalam app. Tombol Kembali membawa kamu ke sini lagi.</div><div class="layanan">' + W.map(petakLy).join('') + '</div>' : '') /* app-ubin-pusatweb-27nov: tanpa ubin = tanpa judul */ + '</div>');
  }

  /* ---------- Beranda: susunan & istilah mengikuti Pusat WHL web (pusat.html) ---------- */
  var DIV = { pos: ['Pos Kontrol', '🔧', '#ea580c', '#fff1e8'], ritase: ['Ritase', '🚚', '#2563eb', '#eaf1ff'], gps: ['GPS', '📍', '#0891b2', '#e6f7fb'], subcon: ['Ritase Harian per Rute', '🛣️', '#db2777', '#fdeef6'],
    insiden: ['Insiden', '🦺', '#be123c', '#fdecef'], 'do': ['DO & Uang Jalan', '🧾', '#7c3aed', '#f2ecff'], solar: ['Solar', '⛽', '#b45309', '#fdf3e4'], gudang: ['Gudang', '📦', '#0f766e', '#e6f6f3'],
    input: ['Input cepat', '➕', '#15803d', '#e8f7ee'], kreatif: ['Kreatif (Bot AI)', '🎬', '#9333ea', '#f5ecff'], absensi: ['Absensi & Roster', '🪪', '#0369a1', '#e0f2fe'], apps: ['Semua Aplikasi', '🧭', '#475569', '#eef1f5'] };
  var IKON_DIV = { pos: 'monitor', ritase: 'grafik', gps: 'lokasi', subcon: 'peta', insiden: 'insiden', 'do': 'dokumen', solar: 'solar', gudang: 'gudang', input: 'input', kreatif: 'kreatif', absensi: 'kartuId', apps: 'lainnya', inventaris: 'centang' };
  var IKON_BESAR = { pos: '🛠️', ritase: '🚛', gps: '🛰️', subcon: '🛣️', insiden: '🦺', 'do': '🧾', solar: '⛽', gudang: '📦', input: '✍️', kreatif: '🎬', absensi: '🪪', apps: '🧭' };
  var URUT_KARTU = ['pos', 'ritase', 'gps', 'subcon', 'insiden', 'do', 'solar', 'absensi', 'input', 'kreatif', 'apps']; /* v2.12: kartu gudang dibuang (keputusan Reza) */
  var KELOMPOK = { pimpinan: ['⭐', 'Pimpinan'], pengawas: ['🦺', 'Pengawas'], mekanik: ['🔧', 'Mekanik'], admin: ['🗂️', 'Admin & logistik'], hse: ['⛑️', 'HSE'], lain: ['👷', 'Lainnya'] };
  function sapa() { var d = new Date(Date.now() + (7 * 60 + new Date().getTimezoneOffset()) * 60000), h = d.getHours(); return h >= 4 && h < 11 ? 'Selamat pagi' : h >= 11 && h < 15 ? 'Selamat siang' : h >= 15 && h < 18 ? 'Selamat sore' : 'Selamat malam'; }
  function rp(n) { return Number(n || 0).toLocaleString('id-ID'); }
  function vbar(seg) { return '<div class="vbar">' + seg.map(function (x) { return x[0] ? '<i style="flex:' + x[0] + ';background:' + x[1] + '"></i>' : ''; }).join('') + '</div>'; }
  function vleg(seg) { return '<div class="vleg">' + seg.map(function (x) { return '<span><b style="background:' + x[1] + '"></b>' + esc(x[2]) + '</span>'; }).join('') + '</div>'; }
  /* kartu-solar-2jan: kini.sampai = tanggal lapor (ganti jam 07.00). Data simpanan kemarin tidak boleh ditulis "hari ini". */
  function solarKapan(Q) {
    var j = String(Q.jam || ''), t = String(Q.kini.sampai || ''), ini = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(t) && /^\d{2}:/.test(j) && +j.slice(0, 2) < 7) t = new Date(Date.parse(t + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
    return !t || t === ini ? 'per hari ini jam ' + j.replace(':', '.') : 'tanggal ' + tglPendek(t) + ' jam ' + j.replace(':', '.') + ', belum diperbarui';
  }
  /* kartu-solar-2jan: lembar Solar mengambil angka dari sumber yang sama dengan layar Stok Solar */
  function segarSolar() {
    var s0 = SESI, p = window.WHL_SOLAR && window.WHL_SOLAR.stokKini ? window.WHL_SOLAR.stokKini(ctxNota()) : null; if (!p) return;
    p.then(function (r) {
      if (!r || r.error || r.sisa == null || !isFinite(r.sisa) || +r.sisa < 0 || SESI !== s0 || !ok('solar')) return;
      var Q = Object.assign({}, D.solar); Q.kini = Object.assign({}, Q.kini, { sisa: Math.round(+r.sisa), sampai: r.tgl }); Q.jam = new Date(Date.now() + 7 * 36e5).toISOString().slice(11, 16);
      D.solar = Q;
      if ($('tirai').classList.contains('buka') && $('lembar').querySelector('[data-topik="solar"]')) lembarTopik('solar', true); if (tab === 'beranda') gambar();
    }, function () { /* angka lama tetap tampil dengan tanggalnya */ });
  }
  /** Isi satu kartu topik: angka besar, arti, 2 baris kecil. Kalimatnya sama dengan fungsi kartu() di pusat.html. */
  function isiKartu(k) {
    var x = { ang: '', sat: '', art: '', mini: [], vis: '', mati: false, v: null };
    var muat = function () { x.ang = '…'; x.art = 'memuat'; }, gagalK = function (t) { x.mati = true; x.ang = '–'; x.art = t; };
    if (k === 'pos') {
      if (!D.pos) muat(); else if (!ok('pos')) gagalK('Live Monitor tidak terbaca');
      else { var P = D.pos, h = hitungUnit(); x.v = (h.nunggu || 0) + (h.dikerjakan || 0); x.sat = ' unit'; x.art = 'lagi di bengkel Pos Kontrol'; x.mini = [(h.nunggu || 0) + ' nunggu mekanik', (h.dikerjakan || 0) + ' lagi diperbaiki']; if (P.perluTindak) x.mini.unshift('🚨 ' + P.perluTindak + ' perlu ditindak');
        var sg = [[(h.siap || 0) + (h.belum || 0), '#bbf7d0', 'RFU ' + ((h.siap || 0) + (h.belum || 0) + (h.standby || 0))], [h.standby || 0, '#e5e7eb', 'standby ' + (h.standby || 0)], [h.nunggu || 0, '#fde047', 'nunggu ' + (h.nunggu || 0)], [h.dikerjakan || 0, '#7c2d12', 'diperbaiki ' + (h.dikerjakan || 0)]]; x.vis = vbar(sg) + vleg(sg); }
    } else if (k === 'ritase') {
      if (!D.gps) muat(); else if (!ok('gps')) gagalK('Ritase GPS tidak terbaca');
      else { var G = D.gps, TG = ok('target') ? D.target : null; x.v = G.totalRit; x.sat = ' rit'; x.art = 'rit GPS hari ini sejak 06.00';
        x.mini = TG && TG.target ? ['KM bulan ini ' + rp(TG.kmMtd) + ' dari ' + rp(TG.target) + ' (' + String(TG.persen).replace('.', ',') + '%)', 'Perlu ±' + rp(TG.sisaRitHari != null ? TG.sisaRitHari : TG.butuhRitHari) + ' rit/hari'] : (G.rute || []).slice(0, 2).map(function (r) { return r[0] + ': ' + r[1] + ' rit'; });
        if (!x.mini.length) x.mini = ['Belum ada rit hari ini'];
        if (TG && TG.target) x.vis = '<div class="vbar"><i style="flex:' + Math.max(0.5, TG.persen) + ';background:#bbf7d0"></i><i style="flex:' + Math.max(0, 100 - TG.persen) + ';background:rgba(255,255,255,.12)"></i></div><div class="vleg"><span>' + String(TG.persen).replace('.', ',') + '% target KM bulan ini</span></div>'; }
    } else if (k === 'insiden') {
      if (!D.insiden) muat(); else if (!ok('insiden')) gagalK('Data insiden tidak terbaca');
      else { var I = D.insiden; if (I.hariSejak == null) { x.ang = '–'; x.art = 'belum ada insiden tercatat'; } else { x.v = I.hariSejak; x.sat = ' hari'; x.art = 'aman sejak kejadian terakhir'; var hs = Math.min(30, I.hariSejak); x.vis = vbar([[hs, '#bbf7d0'], [30 - hs, 'rgba(255,255,255,.12)']]) + '<div class="vleg"><span>menuju 30 hari tanpa insiden</span></div>'; }
        x.mini = [I.tahunIni + ' insiden tahun ' + I.tahun, I.belumClose ? I.belumClose + ' belum close' : 'Semua sudah close']; }
    } else if (k === 'gps') {
      if (!D.gps) muat(); else if (!ok('gps')) gagalK('GPS tidak terbaca');
      else { var G2 = D.gps; x.v = G2.sudahMuat; x.sat = ' unit'; x.art = 'sudah muat sejak 06.00'; x.mini = [G2.unitGps + ' unit terbaca GPS', (G2.jalanMuat || 0) + ' jalan bermuatan']; }
    } else if (k === 'do') {
      if (!D['do']) muat(); else if (!ok('do')) gagalK(D['do'].tolak ? 'khusus peran lain' : 'Input DO tidak terbaca');
      else { var O = D['do'].hariIni; x.v = O.tiket; x.sat = ' tiket'; x.art = 'uang jalan diambil hari ini'; x.mini = [O.menunggu + ' nunggu DO · ' + O.lengkap + ' DO lengkap', O.uj != null ? 'Rp ' + rp(O.uj) + ' uang jalan' : '🔒 nominal khusus admin'];
        var sd = [[O.lengkap, '#bbf7d0', O.lengkap + ' DO lengkap'], [O.menunggu, '#fde047', O.menunggu + ' nunggu DO']]; x.vis = vbar(sd) + vleg(sd); }
    } else if (k === 'solar') {
      if (!D.solar) muat(); else if (!ok('solar')) gagalK(D.solar.tolak ? 'khusus peran lain' : 'Data solar tidak terbaca');
      else { var Q = D.solar; x.sat = ' L';
        if (Q.kini) { x.v = Q.kini.sisa; x.art = 'sisa tangki POOL ' + solarKapan(Q); } /* kartu-solar-2jan */
        else if (Q.stok) { x.v = Q.stok.sisa; x.art = 'sisa tangki POOL (catatan ' + tglPendek(Q.stok.tgl) + ')'; }
        else { x.v = Q.trip ? Q.trip.liter : 0; x.art = 'solar keluar lewat voucher hari ini'; }
        var hT = new Date(Date.now() + 36e5).toISOString().slice(0, 10) /* hari tambang 06.00 */, hV = Q.trip && Q.trip.hari && Q.trip.hari !== hT ? 'tanggal ' + tglPendek(Q.trip.hari) : 'hari ini'; x.mini = Q.trip ? [rp(Q.trip.liter) + ' L voucher ' + hV, Q.trip.voucher + ' voucher'] : ['Voucher hari ini belum terbaca']; }
    } else if (k === 'gudang') {
      if (!D.pos) muat(); else if (!ok('pos')) gagalK('Cek Selip tidak terbaca');
      else { var CS = D.pos.cekSelip || { belum: 0 }; x.v = CS.belum; x.sat = ' barang'; x.art = 'keluar gudang tanpa laporan'; x.mini = ['Rincian di Warehouse IPP']; }
    } else if (k === 'subcon') {
      if (!D.subcon) muat(); else if (!ok('subcon')) gagalK('Ritase harian tidak terbaca');
      else { var S = D.subcon; if (S.rit != null) { x.v = Math.round(Number(S.rit) * 100) / 100; x.sat = ' rit'; } else x.ang = '–'; x.art = S.hariData ? 'total Sub Con tgl ' + S.hariData : (S.adaData === false ? 'belum ada ritase bulan ini' : 'ritase harian per rute'); x.mini = [(S.vendor != null ? S.vendor + ' vendor Sub Con' : 'Sub Con') + (S.jalan != null ? ' · ' + S.jalan + ' unit jalan' : ''), 'Rincian per rute di Dashboard WHL']; }
    } else if (k === 'input') {
      var IL = (INPUT_PERAN[SESI.user.peran] || []); x.v = IL.length; x.sat = ' form'; x.art = 'langsung ke aplikasi input'; x.mini = IL.slice(0, 2).map(function (i) { return INPUT[i].ic + ' ' + INPUT[i].n; });
    } else if (k === 'absensi') {
      x.ang = 'Absen saya'; x.art = 'status absen kamu hari ini';
    } else if (k === 'kreatif') { x.ang = 'Buat konten'; x.art = 'Poster & caption media sosial WHL oleh bot AI';
    } else { var AP = appsSaya(); x.v = AP.length; x.art = 'aplikasi untuk peranmu'; x.mini = AP.slice(0, 2).map(function (a) { return a.ic + ' ' + a.n; }); }
    return x;
  }
  function kartuTopik(k) {
    var d = DIV[k] || DIV.apps, x = isiKartu(k);
    return '<button type="button" class="kt' + (x.mati ? ' mati' : '') + '" data-kt="' + k + '" style="--a:' + d[2] + '"><span class="ic">' + (W3 ? W3.gambar(IKON_DIV[k] || 'dokumen', '', IKON_DIV[k]) : IK(IKON_DIV[k] || 'lainnya')) /* w3a-topik */ + '</span><span class="jd">' + esc(d[0]) + '</span>' + (x.vis ? '<span class="vis">' + x.vis + '</span>' : '')
      + '<span class="ang">' + (x.v != null ? naik(x.v, x.v % 1 ? 2 : 0) + (x.sat ? '<small>' + esc(x.sat) + '</small>' : '') : esc(x.ang)) + '</span><span class="art">' + esc(x.art) + '</span></button>';
  }
  /* Rincian singkat satu topik (lembar bawah): baris kecil seperti di kartu web + tombol ke aplikasinya */
  function lembarTopik(k, diam) {
    if (k === 'pos') { keTab('unit'); return; } if (k === 'absensi') { keTab('absen'); return; } if (k === 'apps') { keTab('apps'); return; } if (k === 'input') { lembarLapor(); return; }
    var d = DIV[k] || DIV.apps, x = isiKartu(k), TUJU = { ritase: K.DASH, gps: alamat(APPS[4]), subcon: K.DASH, insiden: alamat(APPS[5]), 'do': K.INPUTDO, solar: alamat(APPS[8]), gudang: alamat(APPS[9]), /* 15 Nov: DO & Kendala + Inputan DO dihapus, indeks geser 2 */ kreatif: K.DASH + '?mode=kreatif' };
    bukaLembar((W3 ? W3.puncak({ label: d[0], angkaHtml: x.v != null ? rp(x.v) + '<small>' + esc(x.sat) + '</small>' : esc(x.ang), teks: x.v == null, ketHtml: esc(x.art), gambar: { ritase: 'trukWhl', gps: 'lokasi', subcon: 'jalan', insiden: 'insiden', 'do': 'doSaya', solar: 'solar', gudang: 'gudang', kreatif: 'pengumuman' }[k] || 'grafik' }) : '<h3>' + d[1] + ' ' + esc(d[0]) + '</h3><div class="dt-angka" style="color:' + d[2] + '">' + (x.v != null ? rp(x.v) + esc(x.sat) : esc(x.ang)) + '</div><div class="kecil" style="font-size:14px;margin-bottom:10px">' + esc(x.art) + '</div>') /* w3d-topik */
      + x.mini.map(function (m) { return '<div class="dt-mini" style="background:' + d[3] + ';color:#1f2430">' + esc(m) + '</div>'; }).join('')
      + (TUJU[k] ? '<button type="button" class="app" data-web="' + esc(TUJU[k]) + '" style="margin-top:12px"><span class="ik" style="background:' + d[3] + '">' + d[1] + '</span><span class="tx"><b>Buka rinciannya</b><small>Halaman web, dibuka di dalam app</small></span><span class="chip web">Web</span></button>' : '')
      + '<button type="button" class="tKecil" data-aksi="tutup" style="width:100%;margin-top:6px" data-topik="' + k + '">Tutup</button>', diam);
    if (k === 'solar' && !diam) segarSolar(); /* kartu-solar-2jan */
  }
  /* Kepala: sapaan besar + hari tambang + pil status (gaya kepala Pusat web) */
  /* app-tablet-laptop-1des: umur data ringkasan (serverJam "dd/MM/yyyy HH:mm" WIB). Basi = lebih dari 60 menit lalu; jamData() menyebut tanggal kalau bukan hari ini. */
  function epochData() { var m = /(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2})[:.](\d{2})/.exec(String(D.serverJam || '')); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] - 7, +m[5]) : NaN; }
  function dataBasi() { var t = epochData(); return !isNaN(t) && Date.now() - t > 3600000; }
  function jamData() {
    var j = String(D.serverJam || ''), jam = j.slice(-5).replace(':', '.'), t = epochData(); if (isNaN(t)) return jam;
    var a = new Date(t + 7 * 3600000), b = new Date(Date.now() + 7 * 3600000);
    return a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10) ? jam : ('0' + a.getUTCDate()).slice(-2) + '/' + ('0' + (a.getUTCMonth() + 1)).slice(-2) + ' ' + jam;
  }
  function gambarKepala() {
    if (!SESI || modePantau()) return; var u = SESI.user, P = D.pos && D.pos.ok ? D.pos : null, nama = String(SESI.namaLengkap || u.nama || '').split(/\s+/)[0];
    pasangSuara();
    $('sapa').textContent = (window.WHL_ULTAH && window.WHL_ULTAH.saya() ? 'Hari spesialmu' : sapa()) + ', ' + (nama ? nama.charAt(0).toUpperCase() + nama.slice(1).toLowerCase() : '') + (window.WHL_ULTAH && window.WHL_ULTAH.saya() ? '! 🎉' : ''); /* tahap3 Andro-A: sapaan hari ulang tahun */
    $('subTab').textContent = D.serverJam ? ((D.dariCache || D.segarGagal) && dataBasi() ? 'Data tersimpan ' + jamData() + ' WIB · ' + (D.segarGagal ? 'belum tersegarkan' : 'memuat data terbaru…') : 'Hari tambang ' + String(D.hariTambang || '') + ' · ' + String(D.serverJam).slice(-5).replace(':', '.') + ' WIB') : 'PT. Whale Holder Logistic'; /* app-tablet-laptop-1des: data simpanan HP yang sudah lama (mis. 1 minggu) jangan tampil seperti data hari ini */
    var pil = '';
    if (P && bolehUnit() && (P.perluTindakUmum != null ? P.perluTindakUmum : P.perluTindak)) pil += '<button type="button" class="pill merah" data-ke="tab:unit">🚨 ' + (daftarTindak().total || (P.perluTindakUmum != null ? P.perluTindakUmum : P.perluTindak)) + ' perlu ditindak</button>';
    if (u.peran !== 'driver' && ABSEN && ABSEN.ok) { var c = ABSEN.hari || [], m = c.filter(function (x) { return x.tipe === 'Masuk'; })[0], pl = c.filter(function (x) { return /^Pulang/.test(x.tipe); })[0]; pil += '<button type="button" class="pill' + (m ? ' hijau' : '') + '" data-ke="tab:absen">' + (m ? '✅ Masuk ' + esc(String(m.jam).replace(':', '.')) + (m.status === 'Telat' ? ' · telat' : '') : '🕘 Belum absen masuk') + (pl ? ' · pulang ' + esc(String(pl.jam).replace(':', '.')) : '') + '</button>'; }
    var NS = nilaiSaya(); if (NS && NS.nilai != null) pil += '<button type="button" class="pill" data-ke="tab:akun">🏅 Nilai ' + esc(NS.nilai) + ' · ' + esc(NS.kategori || '') + (NS.label ? ' (sementara)' : '') + '</button>';
    $('pills').innerHTML = pil;
    if (SITE && SITE.aturBoleh && SESI && SESI.user) SITE.aturBoleh(SESI.user.sites); /* akses-site-11des */
    var sl = $('siteLabel'); if (sl && SITE) { var sA = SITE.aktif() || SITE.cari('SERVO') || { kode: 'SERVO', nama: 'SITE SERVO', warna: '#1565C0' }, sN = (SITE.banyakSaya ? SITE.banyakSaya() : SITE.banyak()) || !!(SESI && SESI.user && SESI.user.aksesKelola && window.WHL_AKSES_SITE), sT = window.WHL_SITE_TEMA; sl.innerHTML = (sT ? sT.logo(sA, 40) : '') + '<span class="siteTeks"><small>Sedang membuka</small><span class="siteNama">' + esc(sT ? sT.namaPendek(sA) : sA.nama) + '</span></span>' + (sN ? '<span class="sitePanah" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10l5 5 5-5"/></svg></span>' : ''); sl.setAttribute('aria-label', 'Sedang membuka ' + sA.nama /* tulisan-site-19des */ + (sN ? '. Ketuk untuk ganti site' : '')); if (sN) sl.setAttribute('data-aksi', 'gantiSite'); else sl.removeAttribute('data-aksi'); sl.style.cursor = sN ? 'pointer' : 'default'; sl.classList.remove('sembunyi'); } /* tombol-site-beranda-11des: tombol site tampil di SEMUA site (dulu cuma selain SERVO); daftar site dari sites.json lewat SITE.pilih */
    $('kpDiri').innerHTML = '<button type="button" class="diriChip" data-ke="tab:akun">' + ((T.NAMA_PERAN[u.peran] && { pimpinan: '⭐', penuh: '🔓', pengawas: '🦺', mekanik: '🔧', tyreman: '⚙️', hrd: '🗃️', admin: '🗂️', adminhse: '🧑‍💼', hse: '⛑️', logistik: '📦', fuelman: '⛽', kreatif: '🎬', driver: '🚚' }[u.peran]) || '👤') + ' ' + esc(nama.toUpperCase()) + (window.WHL_ULTAH && window.WHL_ULTAH.saya() ? ' 🎂' : '') + ' · ' + esc(T.NAMA_PERAN[u.peran] || u.peran) + '</button>';
  }
  /* ---------- tahap1-16nov KARTU "HARI INI" RINGKAS (pengawas/staf): 1 strip, 4 angka kecil. Data RPC pusatHariIniPengawas(token) (Armand,
     kontrak Upgrade\app-tahap12-16nov\KONTRAK-APP.md). Server belum punya fungsi itu (pusatPing) / menolak / gagal tanpa data lama = kartu TIDAK tampil.
     Simpan 5 menit di memori; tanpa uang. ---------- */
  var HI = null, HI_JALAN = false, HI_MS = 5 * 60000;
  function muatHariIni() {
    if (HI_JALAN || !SESI || !SESI.tokenPusat) return; HI_JALAN = true; var s0 = SESI; /* bersih-bug-23des */
    API.Pusat.panggil('pusatHariIniPengawas', [SESI.tokenPusat], 20000).then(function (h) {
      HI_JALAN = false; if (SESI !== s0) { if (SESI && tab === 'beranda') gambar(); return; } /* bersih-bug-23des */
      if (h && h.login === false) return;
      if (h && h.nungguAcc && ACC_BARU && Date.now() - ACC_BARU.t < HI_MS && JSON.stringify(h.nungguAcc) === ACC_BARU.lama) h.nungguAcc = JSON.parse(ACC_BARU.baru); /* acc-dari-beranda-22des */
      if (h && h.ok !== false) HI = { d: h, t: Date.now() }; else if (!HI) HI = { d: null, t: Date.now() };
      if (SESI && tab === 'beranda') gambar();
    }, function () { HI_JALAN = false; if (SESI !== s0) return; if (!HI) HI = { d: null, t: Date.now() }; else HI.t = Date.now(); });
  }
  /* kontrak app-tahap12-16nov §1: unit{jalan,total} · p2h{masuk,total} · nungguAcc{angka,mode} · tiketGantung{angka}; bagian gagal = null -> "–" */
  function angkaHariIni(d) {
    var U = d.unit, P = d.p2h, A = d.nungguAcc, G = d.tiketGantung, tg = G ? Number(G.angka) : null;
    if (!U && !P && !A && !G) return [];
    return [{ l: 'Unit jalan', v: U ? U.jalan : null, dari: U ? U.total : null, w: 'biru' }, { l: 'P2H', v: P ? P.masuk : null, dari: P ? P.total : null, w: 'toska' },
      { l: A && A.mode === 'saya' ? 'Ajuanku' : 'Nunggu ACC', v: A && A.ok !== false ? A.angka : null, w: 'kuning', acc: !!tujuanAcc(A).length /* acc-dari-beranda-22des */ }, { l: 'Tiket gantung', v: tg, w: tg > 0 ? 'merah' : '' }];
  }
  /* acc-dari-beranda-22des (Reza: "Tulisannya nunggu bro tapi gada yang bisa di acc"): kotak Nunggu ACC / Ajuanku langsung membuka daftarnya */
  function tujuanAcc(A) {
    if (!A || A.ok === false || !(Number(A.angka) > 0)) return []; var saya = A.mode === 'saya', L = [], n = function (x) { return Number(x && x[saya ? 'saya' : 'perluAcc']) || 0; };
    var kb = !!(window.WHL_KASBON && window.WHL_KASBON.boleh(SESI)); if (kb && n(A.kasbon)) L.push(['kasbon', 'Kasbon', n(A.kasbon)]);
    if (n(A.izin) && ((window.WHL_IZIN && window.WHL_IZIN.aktif()) || /^https/.test(String(K.ABSEN || '')))) L.push(['izin', 'Izin dan cuti', n(A.izin)]);
    if (!L.length && kb && !A.kasbon && !A.izin) L.push(['kasbon', 'Kasbon', Number(A.angka)]);
    return L;
  }
  /* server menyimpan hitungan ini 5 menit: sesudah ACC / Tolak, angka Beranda ikut jumlah antrean yang baru dibaca layarnya */
  var ACC_BARU = null, ACC_DARI = '';
  function sesuaikanAcc(j) {
    var A = HI && HI.d && HI.d.nungguAcc, IZ = window.WHL_IZIN && window.WHL_IZIN.ringkas(), n = j === 'kasbon' ? window.WHL_KASBON.jumlahAcc() : IZ && IZ.bolehAcc ? IZ.menungguAcc : null; if (!A || !A[j] || n == null || n === A[j].perluAcc) return;
    var lama = ACC_BARU && Date.now() - ACC_BARU.t < HI_MS ? ACC_BARU.lama : JSON.stringify(A); A[j].perluAcc = n; A.angka = (Number(A.kasbon && A.kasbon.perluAcc) || 0) + (Number(A.izin && A.izin.perluAcc) || 0); ACC_BARU = { t: Date.now(), lama: lama, baru: JSON.stringify(A) };
  }
  function bukaTujuanAcc(j) {
    var A = HI && HI.d && HI.d.nungguAcc, saya = !!A && A.mode === 'saya', c = j === 'izin' ? ctxIzin() : ctxNota(); ACC_DARI = saya ? '' : j; /* dihitung lagi saat Beranda digambar sesudah layarnya ditutup */
    if (j === 'kasbon') window.WHL_KASBON.buka(c, saya ? 'daftar' : 'acc');
    else if (window.WHL_IZIN && window.WHL_IZIN.aktif()) window.WHL_IZIN.buka(c, saya ? 'saya' : 'acc'); else bukaWeb(K.ABSEN + '?mode=izin');
  }
  function bukaNungguAcc() {
    var A = HI && HI.d && HI.d.nungguAcc, L = tujuanAcc(A), saya = !!A && A.mode === 'saya'; if (!L.length) return; if (L.length === 1) { bukaTujuanAcc(L[0][0]); return; }
    bukaLembar((W3 ? W3.puncak({ label: saya ? 'Ajuan saya' : 'Nunggu ACC', angkaHtml: String(A.angka), ketHtml: 'Pilih yang mau dibuka', gambar: 'lonceng' }) : '<h3>' + (saya ? 'Ajuan saya' : 'Nunggu ACC') + '</h3>')
      + L.map(function (x) { return '<button type="button" class="app" data-nacc="' + x[0] + '"><span class="ik">' + window.WHL_ILUS(x[0] === 'izin' ? 'jadwal' : x[0]) + '</span><span class="tx"><b>' + x[1] + '</b><small>' + x[2] + (saya ? ' ajuan belum diputus' : ' menunggu keputusan') + '</small></span>' + IK('kanan', 'kmP') + '</button>'; }).join('')
      + '<button type="button" class="tKecil" data-aksi="tutup" style="width:100%;margin-top:6px">Tutup</button>');
  }
  function kartuHariIni() {
    if (!SESI || SESI.user.peran === 'driver' || !API.Pusat.asli() || !API.Pusat.punya('pusatHariIniPengawas')) return '';
    if (!HI || Date.now() - HI.t > HI_MS) muatHariIni();
    var d = HI && HI.d; if (!d) return '';
    if (ACC_DARI) { sesuaikanAcc(ACC_DARI); if (!document.querySelector('body > .lapis.tampil')) ACC_DARI = ''; } /* acc-dari-beranda-22des */
    var L = angkaHariIni(d); if (!L.length) return '';
    var ke = bolehUnit() ? ' data-ke="tab:unit"' : '';
    return '<div class="kartu hiKartu"' + ke + ' role="group" aria-label="Ringkasan hari ini"><div class="hiBar"><b>Hari ini</b><span>' + (d.dibangun ? 'update ' + esc(String(d.dibangun).replace(':', '.')) : 'hari tambang 06.00–06.00') + (ke ? ' ›' : '') + '</span></div>'
      + '<div class="hiStrip" style="grid-template-columns:repeat(' + L.length + ',1fr)">' + L.map(function (a) { var n = a.v == null || a.v === '' ? NaN : Number(a.v), ada = isFinite(n); return (a.acc ? '<button type="button" data-nacc="buka" aria-label="' + esc(a.l) + ' ' + n + ', buka daftarnya" style="border:0;font:inherit;color:inherit;text-align:left;min-height:48px;cursor:pointer;outline:2px solid var(--tKuning);outline-offset:-2px"' : '<div') /* acc-dari-beranda-22des */ + ' class="hs ' + esc(a.w) + '"><small' + (a.acc ? ' style="white-space:normal;line-height:1.15"' : '') + '>' + esc(a.l) + '</small><b>' + (ada ? esc(n.toLocaleString('id-ID')) : '–') + (ada && a.dari != null && a.dari !== '' ? '<em>/' + esc(a.dari) + '</em>' : '') + (a.acc ? '<em> ›</em></b></button>' : '</b></div>'); }).join('') + '</div></div>';
  }
  function gambarBeranda() {
    var u = SESI.user, kartu = u.kartu || [], h = '';
    /* v2.16 pola super-app: grid layanan -> kartu sorotan geser -> ringkasan. Perlu ditindak ada di kartu sorotan + Aktivitas + Kotak masuk. */
    h += pitaSegar(); /* segar-beranda-22des */
    if (window.WHL_ASISTEN && window.WHL_ASISTEN.boleh(SESI)) h += window.WHL_ASISTEN.kartuHtml(ctxAsisten()); /* v3.39 asisten-fanza-19nov: khusus Pak Fanza */
    var ksU = window.WHL_KESIAPAN && !adalahDriver() && ok('pos') && (kartu.indexOf('pos') >= 0 || bolehUnit()) ? window.WHL_KESIAPAN.html((D.pos.units || []).filter(function (u) { return !u.tk; }), { lembar: bukaLembar, teksMenit: teksMenit, bolehUnit: bolehUnit(), contoh: contoh() }) : ''; /* kesiapan-unit-26des: pimpinan pemakai Asisten Saya = di bawah kartu Asisten; peran lain = di bawah ikon menu */
    var ksAtas = !!(window.WHL_ASISTEN && window.WHL_ASISTEN.boleh(SESI)); if (ksAtas) h += ksU;
    if (window.WHL_BANNER) h += window.WHL_BANNER.html(); /* v3.6 banner pengumuman (karusel) */
    if (window.WHL_IZIN && window.WHL_IZIN.berandaHtml) h += window.WHL_IZIN.berandaHtml(); /* cuti-1tahun-bukti-1des: tanda cuti roster H-14 s/d diajukan */
    if (window.WHL_HRD && window.WHL_HRD.mode(SESI)) h += window.WHL_HRD.berandaHtml(ctxDriver()); /* app-hrd-seperti-karyawan-27nov: kartu Ruang HRD di Beranda staf */
    if (adalahDriver() && window.WHL_DRIVER) h += window.WHL_DRIVER.hariIniHtml(); /* v3.29: Hari ini driver (ritase, KM dari DO, tonase, target KM bulanan) */
    if (window.WHL_KEGIATAN) h += window.WHL_KEGIATAN.berandaHtml(ctxDriver(), ctxBanner()); /* tahap3-5 Andro-A: kartu Ucapan dari rekan (yang ulang tahun) + kartu Kuis safety (driver); juga memuat slide cuaca/ulang tahun */
    h += kartuHariIni(); /* tahap1-16nov: strip ringkas 4 angka (pengawas/staf), tersembunyi kalau server belum punya pusatHariIniPengawas */
    if (window.WHL_POIN) h += window.WHL_POIN.berandaHtml(ctxDriver()); /* app-tahap36 C: tiket Poin WHL saya */
    h += '<div class="kartu kLayanan">' + layanan() + forumStatus() + '</div>'; if (!ksAtas) h += ksU; /* kesiapan-unit-26des */
    if (daftarTindak().storing.length && kotakAbsen()) h += '<div class="kartu kAbsenIn" id="kotakAbsen">' + kotakAbsen() + '</div>'; /* v3.15: tempat melayang dipakai kabar storing */
    if (window.WHL_ONLINE) h += window.WHL_ONLINE.htmlBeranda(); /* v3.9: siapa online (v3.29: staf + driver, ringkas ala WA/IG) */
    if (adalahDriver()) return h; /* v3.29: driver tidak melihat ringkasan operasional / unit / proyeksi */
    h += sorotan();
    if (D.serverJam && (kartu.indexOf('ritase') >= 0 || bolehPimpinan())) h += kartuProyeksi(); /* v3.0: proyeksi target di atas, seperti Pusat web */
    if (ABSEN && ABSEN.tanpa && u.peran !== 'driver') h += '<div class="kartu absenK"><b>Absen mandiri belum aktif</b>' + tombolAbsen() + '</div>';
    if (KSN && !KSN.ada && KSN.perluPin) h += kartuKsn();
    if (D.galat) return h + '<div class="kartu"><b>Ringkasan gagal dimuat</b><div class="kecil">' + esc(D.galat) + '</div><button type="button" class="tKecil" data-aksi="segar" style="margin-top:10px">Coba lagi</button></div>';
    if (!D.serverJam) return h + R.kerangka('kisi') + R.kerangka('daftar');
    /* Unit hari ini (kartu putih + palang bertumpuk + kotak bergaris kiri, seperti web) */
    if (ok('pos') && (kartu.indexOf('pos') >= 0 || bolehUnit())) {
      var P = D.pos, H = hitungUnit(), perbaikan = (H.nunggu || 0) + (H.dikerjakan || 0), rfu = H.rfu != null ? H.rfu : Math.max(0, (P.total || 0) - perbaikan), A = P.armada || {};
      h += '<h2 class="bagW">Armada hari ini</h2><button type="button" class="uh" data-ke="tab:unit"><div class="uh-atas"><b>Unit hari ini</b><span>' + esc(P.tanggal ? 'hari tambang ' + P.tanggal : '') + contoh() + '</span></div>'
        + (W3 ? '<div class="w3-judulT">' + W3.gambar('trukWhl', '', 'truk') + '<div class="uh-tot" style="flex-wrap:wrap">' : '<div><div class="uh-tot">') /* w3a-armada */ + '<b>' + naik(P.total) + '</b><span>unit total</span><em' + (W3 ? ' style="margin:0;width:100%;text-align:left"' : '') + '>' + (window.WHL_DASHAPP && window.WHL_DASHAPP.hanyaTronton() ? 'Tronton ' + rp((Number(A.trintin) || 0) + (Number(A.tronton) || 0)) : 'Trintin ' + rp(A.trintin) + ' · Tronton ' + rp(A.tronton)) /* dashboard-app-native-11des */ + '</em></div></div>' /* w3a-armada2 */
        + '<div class="stack">' + ['siap', 'belum', 'standby', 'nunggu', 'dikerjakan'].map(function (k) { return H[k] ? '<i style="flex:' + H[k] + ';background:' + STATUS[k][1] + '"></i>' : ''; }).join('') + '</div>'
        + '<div class="uh-kotak lebar" style="--s:#16a34a"><b>' + naik(rfu) + '</b><span>RFU (siap jalan)</span><small>Total ' + rp(P.total) + ' unit – ' + perbaikan + ' unit perbaikan' + (H.standby ? ' · termasuk ' + H.standby + ' standby' : '') + '</small></div>'
        + '<div class="uh-grid"><div class="uh-kotak" style="--s:#16a34a"><b>' + naik(P.sudahMasuk != null ? P.sudahMasuk : (P.total || 0) - (H.belum || 0)) + '</b><span>Sudah masuk Pos Kontrol</span><small>Ada catatan Pos Kontrol sejak 06.00</small></div>'
        + '<div class="uh-kotak" style="--s:#6366f1"><b>' + naik(H.belum) + '</b><span>Belum masuk</span><small>Belum ada catatan Pos Kontrol hari ini</small></div>'
        + '<div class="uh-kotak" style="--s:#f97316"><b>' + naik(perbaikan) + '</b><span>Perbaikan</span><small>' + (H.nunggu || 0) + ' nunggu mekanik · ' + (H.dikerjakan || 0) + ' lagi diperbaiki</small></div>'
        + '<div class="uh-kotak" style="--s:#a3acb9"><b>' + naik(H.standby) + '</b><span>Standby</span><small>Diparkir, tidak dijalankan</small></div></div>'
        + (P.tiket && P.tiket.lewat ? '<div class="uh-masuk">⏰ ' + P.tiket.lewat + ' tiket perbaikan terbuka lebih dari 2 jam <em>lihat Cek sekarang</em></div>' : '')
        + '<div class="uh-ket">RFU = total unit dikurangi unit yang tiket perbaikannya masih terbuka. Ketuk untuk lihat semua unit.</div></button>';
    }
    /* Kartu topik berwarna per divisi, urutan = URUT_KARTU web, disaring hak peran (user.kartu dari server) */
    var L = URUT_KARTU.filter(function (k) { return kartu.indexOf(k) >= 0 && k !== 'kreatif' && k !== 'absensi' && !(SITE && SITE.mati('kartu:' + k)) /* pilih-site-appwhl-10des */; }); /* v2.6: kartu Absensi (jumlah hadir/telat/belum) tidak ditampilkan */
    if (L.length) h += '<h2 class="bagW">Ringkasan hari ini <span><button type="button" class="chip" data-aksi="segar">' + IK('segar') + ' Segarkan</button></span></h2><div class="gridKt">' + L.map(kartuTopik).join('') + '</div>';
    return h;
  }

  /* ---------- v3.0 PROYEKSI target bulan (rumus sama dengan Dashboard WHL web: proyeksi = realisasi + rata-rata harian x sisa hari;
     >=100% TEMBUS TARGET, >=90% MEPET, selain itu MELESET). Data: ringkasanPusat 'target' (KM GPS). Target rit/tonase belum dikirim server. ---------- */
  function bolehPimpinan() { return !!SESI && (SESI.user.peran === 'pimpinan' || SESI.user.peran === 'penuh' || SESI.user.admin === true); }
  function hitungProyeksi() {
    if (!ok('target') || !Number(D.target.target)) return null;
    var TG = D.target, PR = TG.proyeksi || {}, target = Number(TG.target), capai = Number(TG.kmMtd) || 0, jml = Number(TG.jmlHari) || 30, hb = Math.max(1, Math.min(Number(TG.hariKe) || 1, jml));
    var pace = PR.paceKmHari != null ? Number(PR.paceKmHari) : capai / hb, proy = PR.proyeksiKm != null ? Number(PR.proyeksiKm) : capai + pace * Math.max(jml - hb, 0);
    var pp = proy / target * 100, persen = capai / target * 100, harus = target * hb / jml;
    return { TG: TG, target: target, capai: capai, jml: jml, hb: hb, pace: pace, proy: proy, pp: pp, persen: persen, harus: harus, sisa: Math.max(0, target - capai), sisaHari: Math.max(jml - hb, 0),
      lab: pp >= 100 ? ['TEMBUS TARGET', 'tembus'] : pp >= 90 ? ['MEPET', 'mepet'] : ['MELESET', 'meleset'] };
  }
  function pr1(x) { return (Math.round(x * 10) / 10).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  /* v3.1: baris RIT Trintin dari ringkasanPusat target.ritTon.rit (ritase sheet servo, sama Dashboard WHL). Realisasi = ritSheetMtd,
     BUKAN ritMtd (itu rit GPS). Angka persen/proyeksi/status/butuhPerHari dari server. Tonase SENGAJA tidak ditampilkan (keputusan Reza:
     target tonase lama basi) sampai ada keputusan baru. ok:false / tidak ada -> baris rit disembunyikan. */
  function barisRit(TG) {
    var RT = TG && TG.ritTon; if (!RT || RT.ok !== true || !RT.rit) return '';
    var r = RT.rit, real = TG.ritSheetMtd != null ? Number(TG.ritSheetMtd) : Number(r.realisasi) || 0;
    var h = '<div class="ritP"><div class="ritAtas"><b>' + IK('truk') + 'Rit Trintin</b>';
    if (r.status === 'BELUM ADA TARGET' || !Number(r.target)) return h + '<span class="lencanaP kosongT">Target rit belum diatur</span></div><div class="kecil">Realisasi ' + rp(real) + ' rit s/d hari ke-' + esc(RT.hariBerjalan || '') + '. Target diatur di Command Center Dashboard WHL.</div></div>';
    var st = r.status === 'TEMBUS TARGET' ? 'tembus' : r.status === 'MEPET' ? 'mepet' : 'meleset', pc = Math.min(100, Number(r.persen) || 0), pj = Math.min(100, Number(r.proyeksiPersen) || 0), ph = Math.min(100, (Number(r.seharusnya) || 0) / Number(r.target) * 100);
    return h + '<span class="lencanaP ' + st + '">' + esc(r.status) + '</span></div>'
      + '<div class="ritAngka"><b>' + rp(real) + '</b><span>dari target ' + rp(r.target) + ' rit · ' + pr1(Number(r.persen) || 0) + '%</span></div>'
      + '<div class="proyBar kecilB"><i class="isi" style="width:' + pc + '%"></i><i class="proyeksi" style="width:' + pj + '%"></i>' + (r.seharusnya ? '<span class="harus" style="left:' + ph + '%"></span>' : '') + '</div>'
      + '<div class="proyGrid"><div><small>Proyeksi akhir bulan</small><b>' + rp(Math.round(Number(r.proyeksi) || 0)) + ' <i>rit · ' + pr1(Number(r.proyeksiPersen) || 0) + '%</i></b></div><div><small>Butuh per hari</small><b>' + (r.butuhPerHari != null ? pr1(Number(r.butuhPerHari)) : '–') + ' <i>rit/hari</i></b></div>'
      + '<div><small>Rata-rata harian</small><b>' + (r.rataHari != null ? pr1(Number(r.rataHari)) : '–') + ' <i>rit/hari</i></b></div><div><small>Hari berjalan</small><b>' + esc(RT.hariBerjalan || '–') + ' <i>dari ' + esc(RT.jmlHari || '') + '</i></b></div></div></div>';
  }
  function kartuProyeksi() {
    var X = hitungProyeksi(); if (!X) return '';
    var TG = X.TG, pc = Math.min(100, X.persen), ph = Math.min(100, X.harus / X.target * 100), pj = Math.min(100, X.pp), perHari = X.sisaHari ? X.sisa / X.sisaHari : 0;
    return '<h2 class="bagW">Proyeksi bulan ini <span>' + esc(TG.bulan || '') + (TG.targetIkut ? ' · <small>' + esc(TG.targetKet || 'target ikut bulan lalu') + '</small>' : '') /* target-km-bulan-baru-2des */ + contoh() + '</span></h2><button type="button" class="uh proy" data-kt="ritase">'
      + '<div class="proyAtas"><div class="cincin" style="--p:' + pc + '"><div><b>' + pr1(X.persen) + '%</b><small>tercapai</small></div></div>'
      + '<div class="proyKanan"><span class="lencanaP ' + X.lab[1] + '">' + IK(X.lab[1] === 'tembus' ? 'centang' : X.lab[1] === 'mepet' ? 'alarm' : 'grafik') + X.lab[0] + '</span>'
      + '<small>Proyeksi KM akhir bulan</small><b class="proyAngka">' + rp(Math.round(X.proy)) + ' <i>km</i></b><em>' + pr1(X.pp) + '% dari target ' + rp(X.target) + ' km</em></div></div>'
      + '<div class="proyBar"><i class="isi" style="width:' + pc + '%"></i><i class="proyeksi" style="width:' + pj + '%"></i><span class="harus" style="left:' + ph + '%"></span></div>'
      + '<div class="proyLeg"><span><i class="lg1"></i>Realisasi ' + rp(Math.round(X.capai)) + ' km</span><span><i class="lg2"></i>Proyeksi</span><span><i class="lg3"></i>Seharusnya hari ini ' + rp(Math.round(X.harus)) + '</span></div>'
      + '<div class="proyGrid"><div><small>Rata-rata harian</small><b>' + rp(Math.round(X.pace)) + ' <i>km/hari</i></b></div><div><small>Butuh per hari</small><b>' + (X.sisaHari ? rp(Math.round(perHari)) + ' <i>km/hari</i>' : '–') + '</b></div>'
      + '<div><small>Hari ke</small><b>' + X.hb + ' <i>dari ' + X.jml + '</i></b></div><div><small>Rit hari ini</small><b>' + rp(TG.ritHariIni || 0) + (TG.butuhRitHari || TG.sisaRitHari ? ' <i>/ perlu ±' + rp(TG.sisaRitHari != null ? TG.sisaRitHari : TG.butuhRitHari) + '</i>' : '') + '</b></div></div>'
      /* v3.2: baris Rit Trintin dibuang (Reza: "proyeksi rit ga usah"); fungsi barisRit dibiarkan, tidak dipanggil */
      + '<div class="uh-ket" style="text-align:left">Proyeksi = realisasi + rata-rata harian × sisa ' + X.sisaHari + ' hari (rumus sama dengan Dashboard WHL).</div></button>';
  }

  /* ---------- PERLU DITINDAK (v2.7): disusun dari data yang SUDAH ada di ringkasanPusat (pos.units, pos.tindak, gps.perUnit) ---------- */
  function kunciLb(x) { return String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^WHL(?=\d)/, ''); }
  function menitUmur(u) { var t = String(u || ''), m = 0, a; if ((a = t.match(/(\d+)\s*hr/))) m += +a[1] * 1440; if ((a = t.match(/(\d+)\s*jam/))) m += +a[1] * 60; if ((a = t.match(/(\d+)\s*mnt/))) m += +a[1]; return m; }
  var GRUP_TINDAK = [['storing', '🚨', 'Perlu storing', 'Unit mogok di jalan, perlu didatangi'], ['gantung', '⏰', 'Tiket gantung', 'Lebih dari 2 jam belum ditunjuk / belum selesai'], ['tunjuk', '🔧', 'Menunggu penunjukan mekanik', 'Tiket baru, belum ada mekanik'], ['grup', '💬', 'Laporan grup WA belum beres', 'Dilapor / dibereskan di grup, tiket belum sesuai']];
  function teksMenit(m) { m = Math.max(0, Math.round(Number(m) || 0)); var h = Math.floor(m / 1440), j = Math.floor((m % 1440) / 60), n = m % 60; return h ? h + ' hr ' + j + ' jam' : j ? j + ' jam' + (n ? ' ' + n + ' mnt' : '') : n + ' mnt'; }
  var TEKS_TP = { CLOSE_GRUP: 'beres di grup, tiket belum ditutup', LAPOR_GRUP: 'dilapor di grup, belum ada tiket', ANTRI: 'kelamaan nunggu mekanik', GANTUNG: 'tiket gantung' };
  /** -> { storing:[], gantung:[], tunjuk:[], grup:[], total } ; tiap unit masuk SATU kelompok (urutan prioritas: storing > gantung > tunjuk).
   *  v2.9: memakai kolom rinci Pos Kontrol (DASHBOARD V479): storing/jenis ASLI dari kolom JENIS, mek, oleh, lok, mnt, mntTunggu, mntKerja, id, tp, q.
   *  Cadangan kalau kolom itu tidak ada (server lama): storing ditebak dari awalan "STORING:" dan menit diurai dari teks umur. */
  function daftarTindak() {
    var out = { storing: [], gantung: [], tunjuk: [], grup: [], pending: [], total: 0 }; /* pending-pisah-gantung-1des: pending terpisah, tidak masuk total */
    if (!ok('pos') || !bolehUnit()) return out;
    var P = D.pos, PU = (ok('gps') && D.gps.perUnit) || {}, sudah = {}, batas = (P.tiket && Number(P.tiket.lewatMenit)) || 120;
    (P.units || []).forEach(function (u) {
      if (u.s !== 'nunggu' && u.s !== 'dikerjakan') return;
      var k = String(u.k || ''), rinci = u.storing !== undefined || u.jenis !== undefined, mnt = u.mnt != null ? Number(u.mnt) : menitUmur(u.u), gp = PU[kunciLb(u.l)] || null;
      var storing = rinci ? u.storing === true || String(u.jenis || '').toUpperCase() === 'STORING' : /^\s*STORING/i.test(k);
      if (u.pd && u.s === 'dikerjakan') { sudah[kunciLb(u.l)] = 1; out.pending.push(dataPendingT(u, gp, storing, k)); return; } /* pending-pisah-gantung-1des */
      var grup = storing ? 'storing' : (u.lw || u.gantung || u.lama || /tiket lama/i.test(k) ? 'gantung' : (u.s === 'nunggu' ? 'tunjuk' : ''));
      if (!grup) return; sudah[kunciLb(u.l)] = 1;
      var jenis = String(u.jenis || (k.match(/^\s*([A-Z]{3,}):/) || [])[1] || '');
      out[grup].push({ l: u.l, a: u.a || '', s: u.s, ket: k.replace(/^\s*[A-Z]{3,}\s*:\s*/, '') || (u.s === 'nunggu' ? 'Belum ada rincian keluhan' : ''), lok: u.lok || '', gps: gp ? gp.pos : '', umur: u.mnt != null ? teksMenit(u.mnt) : (u.u || ''), mnt: mnt, merah: !!u.lw || mnt >= batas, grup: grup,
        id: u.id || '', jenis: jenis, st: u.st || '', mek: u.mek || '', oleh: u.oleh || '', jamMasuk: u.jamMasuk || '', jamTunjuk: u.jamTunjuk || '', mntTunggu: u.mntTunggu, mntKerja: u.mntKerja, tp: u.tp || '', q: u.q || '', rinci: rinci });
    });
    (P.tindak || []).forEach(function (t) {
      if (t.s !== 'tindak') return; var j = String(t.judul || ''), lb = t.l || j.split(' ').slice(0, /^(WHL|CONTOH)\s/i.test(j) ? 2 : 1).join(' ');
      var tipe = t.tipe || (/kelamaan nunggu mekanik/i.test(j) ? 'ANTRI' : /belum ada tiket/i.test(j) ? 'LAPOR_GRUP' : /belum ditutup/i.test(j) ? 'CLOSE_GRUP' : '');
      if (sudah[kunciLb(lb)]) return; // unitnya sudah tampil di kelompok tiket; tanda peringatannya ikut di baris itu (tp)
      sudah[kunciLb(lb)] = 1;
      var g2 = PU[kunciLb(lb)] || null, mnt2 = t.mnt != null ? Number(t.mnt) : menitUmur(t.umur);
      out[tipe === 'ANTRI' ? 'tunjuk' : 'grup'].push({ l: lb, a: t.a || '', s: tipe === 'ANTRI' ? 'nunggu' : 'tindak', judul: j, ket: t.ket || j.replace(lb, '').trim(), lok: t.lok || '', gps: g2 ? g2.pos : '', umur: t.mnt != null ? teksMenit(t.mnt) : (t.umur || ''), mnt: mnt2, merah: tipe !== 'ANTRI' || mnt2 >= batas, grup: tipe === 'ANTRI' ? 'tunjuk' : 'grup',
        id: t.id || '', jenis: t.jenis || '', st: '', mek: t.mek || '', oleh: '', jamMasuk: t.jamMasuk || '', jamTunjuk: t.jamTunjuk || '', tp: tipe, jamGrup: t.jamGrup || '', q: t.q || '', rinci: t.tipe !== undefined });
    });
    ['storing', 'gantung', 'tunjuk', 'grup'].forEach(function (k) { out[k].sort(function (a, b) { return b.mnt - a.mnt; }); out.total += out[k].length; });
    out.pending.sort(function (a, b) { return (b.mnt || 0) - (a.mnt || 0); }); /* pending-pisah-gantung-1des */
    return out;
  }
  var TINDAK_SEKARANG = [], IKON_GRUP = { storing: 'alarm', gantung: 'jam', tunjuk: 'truk', grup: 'forum' };
  /* pending-pisah-gantung-1des (Pak Fanza 1 Des: "udh di pending kok disini masih gantung"): tiket PENDING (server pos.units[].pd dari
     PendingPisah.gs) punya kotak sendiri "⏸ Pending" + alasan tunggu, sejak kapan, siapa yang menahan; tidak masuk Tiket gantung / angka merah. */
  function dataPendingT(u, gp, storing, k) { var pd = u.pd || {}; return { l: u.l, a: u.a || '', s: 'dikerjakan', ket: String(k || '').replace(/^\s*[A-Z]{3,}\s*:\s*/, '') || '-', lok: u.lok || '', gps: gp ? gp.pos : '', umur: pd.mnt != null ? teksMenit(pd.mnt) : (u.u || ''), mnt: pd.mnt != null ? Number(pd.mnt) : 0, merah: false, grup: 'pending',
    id: u.id || '', jenis: String(u.jenis || ''), st: 'PENDING', mek: u.mek || '', oleh: u.oleh || '', jamMasuk: u.jamMasuk || '', jamTunjuk: u.jamTunjuk || '', mntTunggu: u.mntTunggu, mntKerja: null, tp: u.tp || '', q: u.q || '', rinci: true, pd: pd, storingPd: !!storing }; }
  var IKON_PDT = { 'Tunggu sparepart': '📦', 'Tunggu mekanik': '🧑‍🔧', 'Tunggu unit lain': '🚚', 'Bengkel luar': '🏭', 'Asuransi': '🛡', 'Tunggu keputusan': '⚖️' }; /* pending-alasan-baru-1des */
  function teksPendingT(pd) { var a = pd && pd.a && pd.a !== 'Lainnya' ? (IKON_PDT[pd.a] ? IKON_PDT[pd.a] + ' ' : '') + pd.a : '', c = (pd && pd.c) || ''; return [a, c].filter(Boolean).join(' — ') || 'alasan belum diisi'; }
  function jamPdT(s) { s = String(s || ''); return s.length >= 16 ? s.slice(0, 5) + ' ' + s.slice(11, 16).replace(':', '.') : s; }
  function barisPendingT(x, i) {
    var pd = x.pd || {};
    return '<button type="button" class="ti tiT" data-tindak="' + i + '"><span class="tic" style="--s:#9333ea;background:rgba(147,51,234,.13);color:#9333ea;font-size:19px;font-weight:900">⏸</span><span class="tx"><b>' + esc(x.l) + (x.jenis ? ' <i class="tagT i">' + esc(x.jenis.toLowerCase()) + '</i>' : '') + (x.storingPd ? ' <i class="tagT m">storing</i>' : '') + '</b>'
      + '<small><i class="tagT" style="margin-left:0;background:rgba(147,51,234,.14);color:#7e22ce">⏸ Pending · ' + esc(teksPendingT(pd)) + '</i>' + (pd.tag || []).map(function (t) { return ' <i class="tagT k">' + esc(t) + '</i>'; }).join('') + '</small>'
      + '<small>' + esc(x.ket || '-') + '</small>'
      + '<small>' + (pd.sejak ? 'sejak ' + esc(jamPdT(pd.sejak)) : 'sejak: belum tercatat') + (pd.oleh ? ' · ditahan ' + esc(pd.oleh) : '') + (x.mek ? ' · 🧑‍🔧 ' + esc(x.mek) : '') + '</small>'
      + '</span><em style="color:#7e22ce">' + esc(x.umur || '') + '</em></button>';
  }
  function kotakPendingT(T2) {
    var L = (T2 && T2.pending) || []; if (!L.length) return '';
    return '<div class="kartu grupT" style="box-shadow:inset 0 0 0 1px rgba(147,51,234,.25)"><div class="gtAtas"><b><span class="gtI" style="background:rgba(147,51,234,.13);color:#9333ea;font-weight:900;display:inline-grid;place-items:center">⏸</span>Pending <em style="background:#7e22ce">' + L.length + '</em></b><small>Ditahan dengan alasan tunggu (sparepart, bengkel luar, asuransi, dll) — tidak dihitung tiket gantung</small></div>'
      + L.map(function (x) { TINDAK_SEKARANG.push(x); return barisPendingT(x, TINDAK_SEKARANG.length - 1); }).join('') + '</div>';
  }
  function barisTindak(x, i) {
    if (x.grup === 'pending') return barisPendingT(x, i); /* pending-pisah-gantung-1des */
    return '<button type="button" class="ti tiT" data-tindak="' + i + '"><span class="tic' + (x.merah ? ' merah' : ' kuning') + '" style="--s:' + (x.merah ? '#e5484d' : '#f0a020') + '">' + IK(IKON_GRUP[x.grup] || 'truk') + '</span><span class="tx"><b>' + esc(x.l)
      + (x.jenis && x.grup !== 'storing' ? ' <i class="tagT i">' + esc(x.jenis.toLowerCase()) + '</i>' : '') + (x.tp && x.tp !== 'ANTRI' && x.grup !== 'grup' ? ' <i class="tagT m">⚠ ' + esc(TEKS_TP[x.tp] || x.tp) + '</i>' : '') + '</b><small>' + esc(x.ket || '-') + '</small>'
      + (x.lok || x.gps ? '<small>📍 ' + esc(x.lok || '') + (x.lok && x.gps ? ' · ' : '') + (x.gps ? 'GPS: ' + esc(x.gps) : '') + '</small>' : '')
      + (x.s === 'tindak' ? '' : '<small>' + (x.mek ? '🧑‍🔧 ' + esc(x.mek) + (x.oleh ? ' · ditunjuk ' + esc(x.oleh) : '') : (x.s === 'nunggu' ? '<i class="tagT k">belum ada mekanik</i>' : (x.rinci ? '<i class="tagT k">mekanik belum tercatat</i>' : '<i class="tagT">lagi diperbaiki</i>'))) + '</small>')
      + '</span><em style="color:' + (x.merah ? '#b91c1c' : '#a16207') + '">' + esc(x.umur || '') + '</em></button>';
  }
  function lembarTindak(x) {
    var G = GRUP_TINDAK.filter(function (g) { return g[0] === x.grup; })[0] || (x.grup === 'pending' ? ['pending', '⏸', 'Pending', ''] : ['', '', '', '']), B = []; /* pending-pisah-gantung-1des */
    if (x.id) B.push(['No. tiket', x.id]);
    if (x.jenis) B.push(['Jenis', x.jenis]);
    B.push(['Status tiket', x.st || (x.s === 'nunggu' ? 'Belum ada mekanik' : x.s === 'dikerjakan' ? 'Lagi diperbaiki' : 'Belum ada tiket')]);
    B.push(['Keluhan', x.ket || '-']);
    if (x.lok) B.push(['Lokasi (dari keterangan)', x.lok]);
    B.push(['Posisi GPS sekarang', x.gps || 'tidak terbaca']);
    if (x.jamMasuk) B.push(['Masuk', String(x.jamMasuk).slice(0, 5) + ' ' + String(x.jamMasuk).slice(11).replace(':', '.')]);
    if (x.s !== 'tindak') B.push(['Mekanik', x.mek || 'belum ditunjuk']);
    if (x.jamTunjuk || x.oleh) B.push(['Ditunjuk', (x.jamTunjuk ? String(x.jamTunjuk).slice(11).replace(':', '.') : '') + (x.oleh ? ' oleh ' + x.oleh : '')]);
    if (x.mntTunggu != null) B.push([x.s === 'nunggu' ? 'Sudah menunggu' : 'Lama tunggu ditunjuk', teksMenit(x.mntTunggu)]);
    if (x.mntKerja != null) B.push(['Sudah dikerjakan', teksMenit(x.mntKerja)]);
    if (x.umur) B.push(['Umur tiket', x.umur]);
    if (x.pd) { B.push(['Alasan pending', teksPendingT(x.pd)]); if (x.pd.sejak) B.push(['Pending sejak', jamPdT(x.pd.sejak)]); if (x.pd.mnt != null) B.push(['Lama pending', teksMenit(x.pd.mnt)]); if (x.pd.oleh) B.push(['Ditahan oleh', x.pd.oleh]); if ((x.pd.tag || []).length) B.push(['Keterangan', x.pd.tag.join(' · ')]); if (x.pd.ke) B.push(['Tanggung jawab tunggu', x.pd.ke]); } /* pending-alasan-baru-1des */ /* pending-pisah-gantung-1des */
    if (x.tp) B.push(['Peringatan', (TEKS_TP[x.tp] || x.tp) + (x.jamGrup ? ' (grup jam ' + String(x.jamGrup).replace(':', '.') + ')' : '')]);
    var form = x.q ? K.DASH + '?' + x.q : '', aksi = x.s === 'nunggu' ? 'Tunjuk mekanik' : x.s === 'dikerjakan' ? 'Update / selesaikan tiket' : 'Catat Unit Masuk';
    bukaLembar((W3 ? W3.puncak({ label: G[2], angkaHtml: esc(x.l), ketHtml: [x.a, x.umur].filter(Boolean).map(esc).join(' · '), gambar: { storing: 'alarm', gantung: 'jam', tunjuk: 'trukWhl', grup: 'forum', pending: 'jam' }[x.grup] || 'trukWhl' }) : '<h3>' + G[1] + ' ' + esc(x.l) + '</h3><div class="status" style="margin:6px 0 10px"><span class="chip ' + (x.merah ? 'merah' : 'kuning') + '">' + esc(G[2]) + '</span>' + (x.umur ? '<span class="chip">' + esc(x.umur) + '</span>' : '') + (x.a ? '<span class="chip">' + esc(x.a) + '</span>' : '') + '</div>') /* w3d-tiket */
      + '<div class="rinci" style="max-width:none;margin-top:0">' + B.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>'
      + '<div class="kecil" style="margin:12px 2px 8px">' + (window.WHL_PK && window.WHL_PK.boleh(SESI) ? 'Tombol di bawah membuka <b>Pos Kontrol di app</b>, langsung ke tiket <b>' + esc(x.l) + '</b>.' : form ? 'Tombol di bawah membuka form Pos Kontrol dengan lambung <b>' + esc(x.l) + '</b> sudah terpilih (halaman web, di dalam app). Pilih tiketnya lalu ' + esc(aksi.toLowerCase()) + '.' : 'Tindakan dilakukan di form Pos Kontrol (halaman web, di dalam app). Cari lambung <b>' + esc(x.l) + '</b> di sana.') + '</div>'
      + (form ? kartuApp({ n: aksi, ic: '📋', d: 'pos', k: 'Form Pos Kontrol · ' + x.l, u: form, ke: 'posKontrol', lb: x.l, kApp: 'Pos Kontrol di app · ' + x.l }) : kartuApp({ n: aksi, ic: '📋', d: 'pos', k: 'Menu Input: Pos Kontrol', u: K.DASH + '?mode=menu', ke: 'posKontrol', lb: x.l, kApp: 'Pos Kontrol di app · ' + x.l })) /* pk-4-jenis-petugas-26nov */
      + kartuApp({ n: 'Layar penuh / TV Pos Kontrol', ic: '📺', d: 'pos', k: 'Papan semua tiket layar penuh (bagian dari Input Pos Kontrol Unit)', u: K.DASH + '?mode=monitor', ke: 'posKontrol', sembunyiApp: 1 /* pending-pisah-gantung-1des */ })
      + kartuApp({ n: 'Lihat posisi di GPS', ic: '📍', d: 'gps', k: 'Tracking GPS WHL', u: GPSU('https://script.google.com/macros/s/AKfycbzqJ0nKotpl-TjuTHLTMcOZpYZSeWdE9VWHFw0h712aoMagPDZJMQ--7W-kDtCxPvw/exec?mode=gps') /* GPS_KE_DASHBOARD_4DES */ })
      + '<button type="button" class="tKecil" data-aksi="tutup" style="width:100%;margin-top:6px">Tutup</button>');
  }
  function bagianTindak(ringkas) {
    var T2 = daftarTindak(); TINDAK_SEKARANG = [];
    var TK = (ok('pos') && D.pos.tiket) || {}, tanpaRinci = ok('pos') && bolehUnit() && !(D.pos.units || []).some(function (u) { return u.k !== undefined; });
    if (!T2.total && tanpaRinci && (TK.storing || TK.lewat || TK.nunggu)) return '<div class="kartu tindakK"><b>🚨 Pos Kontrol sekarang</b><div class="tdHit">' + (TK.storing ? '<button type="button" class="m" data-ke="tab:unit"><b>' + TK.storing + '</b><span>🚨 storing</span></button>' : '') + (TK.lewat ? '<button type="button" class="m" data-ke="tab:unit"><b>' + TK.lewat + '</b><span>⏰ lewat 2 jam</span></button>' : '') + (TK.nunggu ? '<button type="button" class="k" data-ke="tab:unit"><b>' + TK.nunggu + '</b><span>🔧 tunggu mekanik</span></button>' : '') + '</div><div class="kecil">Rincian tiket hanya untuk pengawas, mekanik, HSE dan pimpinan.</div></div>';
    if (!T2.total) return ringkas ? '' : '<div class="kartu amanK"><b>✅ Tidak ada yang perlu ditindak</b><div class="kecil">Tidak ada storing, tiket gantung, atau unit menunggu mekanik saat ini.</div></div>' + kotakPendingT(T2); /* pending-pisah-gantung-1des */
    var h = '';
    if (ringkas) { /* kartu Beranda: jumlah per kelompok + 3 terlama */
      var semua = T2.storing.concat(T2.gantung, T2.tunjuk, T2.grup).sort(function (a, b) { return (b.grup === 'storing') - (a.grup === 'storing') || b.mnt - a.mnt; });
      h += '<div class="kartu tindakK"><button type="button" class="tdAtas" data-ke="tab:unit"><b>🚨 Perlu ditindak sekarang</b><span>' + T2.total + ' unit ›</span></button><div class="tdHit">'
        + GRUP_TINDAK.map(function (g) { var n = T2[g[0]].length; return n ? '<button type="button" data-ke="tab:unit" class="' + (g[0] === 'storing' || g[0] === 'gantung' ? 'm' : 'k') + '"><b>' + n + '</b><span>' + g[1] + ' ' + esc(g[2].replace('Menunggu penunjukan mekanik', 'Tunggu mekanik').replace('Laporan grup WA belum beres', 'Grup WA')) + '</span></button>' : ''; }).join('') + '</div>';
      semua.slice(0, 3).forEach(function (x) { TINDAK_SEKARANG.push(x); h += barisTindak(x, TINDAK_SEKARANG.length - 1); });
      return h + (semua.length > 3 ? '<button type="button" class="tKecil" data-ke="tab:unit" style="width:100%;margin-top:6px">Lihat semua ' + semua.length + ' di tab Unit</button>' : '') + '</div>';
    }
    h += '<h2 class="bagW">Perlu ditindak <span>' + T2.total + ' unit' + contoh() + '</span></h2>';
    GRUP_TINDAK.forEach(function (g) {
      var L = T2[g[0]]; if (!L.length) return;
      h += '<div class="kartu grupT"><div class="gtAtas"><b><span class="gtI g-' + g[0] + '">' + IK(IKON_GRUP[g[0]]) + '</span>' + esc(g[2]) + ' <em>' + L.length + '</em></b><small>' + esc(g[3]) + '</small></div>' + L.map(function (x) { TINDAK_SEKARANG.push(x); return barisTindak(x, TINDAK_SEKARANG.length - 1); }).join('') + '</div>';
    });
    return h + kotakPendingT(T2); /* pending-pisah-gantung-1des */
  }
  /* ---------- SKEMA RUTE (v2.7): skema sederhana dari gps.peta (zona sekarang tiap unit + muat/kosong + asal). Posisi di jalan = perkiraan arah. ---------- */
  /* v2.12: skema rute SAMA dengan panel "🗺️ Jalur hauling sekarang · GPS nyata" Pusat WHL web (kode disalin utuh ke skema-rute.js
     oleh alat/salin-skema.mjs; data gps.skema dari ringkasanPusat; spesifikasi Gepi). Kalau server belum kirim gps.skema -> skema zona lama. */
  function bagianSkema() {
    if (!D.gps || !ok('gps')) return bagianSkemaZona();
    var GS = D.gps; if (!window.WHL_SKEMA || !GS.skema || !GS.skema.u || !GS.skema.u.length) return bagianSkemaZona();
    var lebar = Math.min(window.innerWidth || 390, 560), md = lebar < 600 ? 'tegak' : 'lebar', k = window.WHL_SKEMA.gambar(GS, md);
    var perb = ok('pos') && D.pos.hit ? (D.pos.hit.nunggu || 0) + (D.pos.hit.dikerjakan || 0) : '–', sb = ok('pos') && D.pos.hit ? D.pos.hit.standby : '–';
    return '<section class="peta-k"><div class="peta-top"><h2>Jalur hauling sekarang</h2><span class="tg-n">GPS nyata</span>' + contoh() + '</div>'
      + '<div class="lgds"><span class="lgd">🚚 ' + k.jalan + ' di jalan</span><span class="lgd"><i style="background:#22c55e"></i>' + k.muat + ' bermuatan</span><span class="lgd"><i style="background:#cbd5e1"></i>' + k.kosong + ' kosong</span><span class="lgd"><i style="background:#ef4444"></i>' + perb + ' perbaikan</span><span class="lgd"><i style="background:#7b8a9e"></i>' + sb + ' standby</span></div>'
      + '<div class="peta-isi" id="petaIsiApp" data-mode="' + md + '">' + k.svg + '</div><div class="peta-pop" id="petaPopApp" role="status"></div>'
      + '<div class="peta-ket">Skema rute GPS (sama dengan halaman GPS) · ' + k.unit + ' unit · truk di jalan = posisi GPS 5 menitan ditaruh di ruas terdekat' + (k.tdk.length ? ' · ' + k.tdk.length + ' belum terpetakan: ' + k.tdk.map(function (u) { return esc(u.pendek); }).join(', ') : '') + (GS.updated ? ' · ' + esc(GS.updated) : '') + '</div>'
      + kartuApp({ n: 'Buka skema lengkap', ikn: 'peta', d: 'gps', k: 'Tracking GPS WHL · tab Skema Rute', u: GPSU('https://script.google.com/macros/s/AKfycbzqJ0nKotpl-TjuTHLTMcOZpYZSeWdE9VWHFw0h712aoMagPDZJMQ--7W-kDtCxPvw/exec?mode=gps') /* GPS_KE_DASHBOARD_4DES */ }) + '</section>';
  }
  function bagianSkemaZona() {
    if (!D.gps) return ''; if (!ok('gps')) return '<h2 class="bagW">🛣️ Skema rute</h2><div class="kartu"><div class="kecil">GPS tidak terbaca.</div></div>';
    var PT = D.gps.peta || [], titik = {}, jalanIsi = [], jalanKosong = [], lain = [];
    PT.forEach(function (u) {
      var z = String(u.z || '').toUpperCase();
      if (z.indexOf('DI ') === 0) { var n = z.slice(3).trim() || '?'; (titik[n] = titik[n] || []).push(u); }
      else if (z === 'JALAN') (String(u.m || '').toUpperCase() === 'MUAT' ? jalanIsi : jalanKosong).push(u);
      else lain.push(u);
    });
    var JENIS = function (n) { return /POOL|WORKSHOP|BENGKEL/.test(n) ? ['🅿️', 'pool'] : /PORT|JETTY|PELABUHAN/.test(n) ? ['⚓', 'pelabuhan'] : /^1?07$|KM ?107|STOCK/.test(n) ? ['🏔️', 'stockpile'] : ['⛏️', 'tempat muat']; };
    var URUTT = function (n) { var j = JENIS(n)[1]; return j === 'pool' ? 0 : j === 'tempat muat' ? 1 : j === 'stockpile' ? 3 : 5; };
    var chipU = function (u) { return '<span class="skU' + (String(u.m || '').toUpperCase() === 'MUAT' ? ' isi' : '') + '">' + esc(String(u.l).replace(/^WHL\s*/i, '')) + '</span>'; };
    var baris = function (ik, nama, ket, L, kelas) { return '<div class="skB ' + kelas + '"><span class="skI">' + ik + '</span><div class="skT"><b>' + esc(nama) + ' <em>' + L.length + '</em></b><small>' + esc(ket) + '</small><div class="skL">' + (L.length ? L.slice(0, 40).map(chipU).join('') : '<i>tidak ada unit</i>') + '</div></div></div>'; };
    var urut = Object.keys(titik).sort(function (a, b) { return URUTT(a) - URUTT(b) || (a < b ? -1 : 1); }), h = '', sudahIsi = false, sudahKosong = false;
    urut.forEach(function (n, i) {
      var j = JENIS(n);
      if (!sudahIsi && URUTT(n) >= 3) { h += baris('🚛', 'Jalan bermuatan', 'menuju stockpile / pelabuhan', jalanIsi, 'jalan isi'); sudahIsi = true; }
      h += baris(j[0], n, j[1], titik[n], 'titik');
    });
    if (!sudahIsi) h += baris('🚛', 'Jalan bermuatan', 'menuju stockpile / pelabuhan', jalanIsi, 'jalan isi');
    h += baris('🚚', 'Jalan kosong', 'kembali ke tempat muat / pool', jalanKosong, 'jalan');
    if (lain.length) h += baris('❔', 'Belum terbaca', 'GPS belum mengirim posisi', lain, 'jalan');
    return '<h2 class="bagW">🛣️ Skema rute <span>' + PT.length + ' unit GPS' + contoh() + '</span></h2><div class="kartu skema"><div class="skLeg"><span class="skU isi">123</span> bermuatan <span class="skU">123</span> kosong' + (D.gps.updated ? ' · data ' + esc(String(D.gps.updated).slice(-5).replace(':', '.')) : '') + '</div>' + h
      + '<div class="kecil" style="margin-top:8px">Skema sederhana dari zona GPS tiap unit. Jarak & posisi persis di jalan ada di skema lengkap.</div>'
      + kartuApp({ n: 'Buka skema lengkap', ic: '🗺️', d: 'gps', k: 'Skema rute & peta di Tracking GPS', u: GPSU('https://script.google.com/macros/s/AKfycbzqJ0nKotpl-TjuTHLTMcOZpYZSeWdE9VWHFw0h712aoMagPDZJMQ--7W-kDtCxPvw/exec?mode=gps') /* GPS_KE_DASHBOARD_4DES */ }) + '</div>';
  }
  function gambarUnit() {
    if (!ok('pos')) return segmenAkt() + (D.galat ? R.kosong('Unit gagal dimuat', D.galat) : R.kerangka('daftar') + R.kerangka('daftar'));
    var U = D.pos.units || [], nHit = U.filter(function (x) { return !x.tk; }).length, H = hitungUnit(), q = cariUnit.toLowerCase();
    var h = segmenAkt() + (bolehPimpinan() ? kartuProyeksi() : '') + bagianTindak(false) + bagianSkema();
    h += '<h2 class="bagW">' + (W3 ? '' : '🚛 ') + 'Semua unit <span>'/* w3a-semuaunit */ + nHit + ' unit' + contoh() + '</span></h2><input id="cariUnit" class="isian" type="search" placeholder="Cari lambung..." value="' + esc(cariUnit) + '" autocomplete="off" style="margin-bottom:10px">';
    h += '<div class="saring"><button type="button" data-saring="semua" class="' + (saringUnit === 'semua' ? 'on' : '') + '">Semua ' + nHit + '</button>' + Object.keys(STATUS).map(function (st) { return '<button type="button" data-saring="' + st + '" class="' + (saringUnit === st ? 'on' : '') + '">' + STATUS[st][0] + ' ' + (H[st] || 0) + '</button>'; }).join('') + '</div>';
    var L = U.filter(function (x) { return (saringUnit === 'semua' || (x.s === saringUnit && !x.tk)) && (!q || String(x.l).toLowerCase().indexOf(q) >= 0); });
    h += L.length ? '<div class="unitGrid">' + L.map(function (x) { var S = STATUS[x.s] || STATUS.standby; return '<div class="unit" style="--st:' + S[1] + '"><b>' + esc(x.l) + (x.storing === true && x.s !== 'siap' ? ' <i class="tagT m">storing</i>' : '') + (x.tk ? ' <i class="tagT">' + (x.tk === 'sewa' ? 'sewa' : x.tk === 'luar' ? 'di luar daftar' : 'tidak hauling') + '</i>' : '') + '</b><em>' + S[0] + '</em><small>' + esc(x.a || '') + (x.k ? ' · ' + esc(x.k) : '') + (x.mnt != null && x.s !== 'siap' ? ' · ' + esc(teksMenit(x.mnt)) : (x.u ? ' · ' + esc(x.u) : '')) + '</small>' + (x.mek ? '<small>🧑‍🔧 ' + esc(x.mek) + '</small>' : '') + (x.tp && TEKS_TP[x.tp] ? '<small style="color:#b91c1c;font-weight:800">⚠ ' + esc(TEKS_TP[x.tp]) + '</small>' : '') + '</div>'; }).join('') + '</div>' : R.kosong('Tidak ada unit di sini', 'Coba ganti saringan atau hapus kata pencarian.');
    return h;
  }

  /* Tab Absen (v2.6, permintaan Reza): HANYA status absen diri sendiri hari ini + tombol ABSEN. Tidak ada riwayat, rekap bulan,
     daftar belum absen, atau cuti/izin orang lain, untuk semua peran. */
  /* v3.15 HUB KEHADIRAN (Reza: "absen, cuti, lembur sekalian di sana aja, tulisin apa fiturnya"): kartu besar + keterangan singkat.
     Riwayat absen TETAP tidak ditampilkan (aturan Reza v2.6). Lembur aktif otomatis kalau pusatPing memuat fungsi pusatLembur*. */
  function gayaHadir() {
    if (document.getElementById('hdGaya')) return;
    var st = document.createElement('style'); st.id = 'hdGaya';
    st.textContent = '.hdK{display:block;width:100%;text-align:left;color:var(--teks);margin-bottom:12px}.hdAtas{display:flex;gap:12px;align-items:center}.hdAtas .ik{width:52px;height:52px;flex:none}.hdAtas .ik .ilus{width:52px;height:52px}'
      + '.hdAtas .tx{flex:1;min-width:0}.hdAtas .tx b{display:block;font-size:16.5px;font-weight:800}.hdAtas .tx small{display:block;font-size:12.5px;color:var(--redup);line-height:1.45;margin-top:2px}'
      + '.hdFitur{margin:10px 0 0;padding-left:18px;font-size:12.5px;color:var(--redup);line-height:1.6}.hdFitur b{color:var(--teks)}.hdTombol{display:flex;gap:8px;margin-top:12px}.hdTombol button{flex:1;margin:0;min-height:46px}'
      + '.hdSegera{opacity:.92}.hdSegera .chip{margin-left:6px}';
    document.head.appendChild(st);
  }
  function kartuHadir(ik, judul, sub, fitur, tombol, ekstra) {
    return '<div class="kartu hdK' + (ekstra || '') + '"><div class="hdAtas"><span class="ik">' + (W3 ? W3.gambar({ dokumen: 'jadwal' }[ik] || ik, '', ik) : ILUS(ik)) /* w3a-hadir */ + '</span><span class="tx"><b>' + judul + '</b><small>' + sub + '</small></span></div>'
      + (fitur && fitur.length ? '<ul class="hdFitur">' + fitur.map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul>' : '') + (tombol || '') + '</div>';
  }
  function gambarAbsen() {
    gayaHadir();
    var h = segmenAkt();
    if (SESI.user.peran === 'driver') return h + '<div class="kartu absenK"><div class="judulK">Absen saya hari ini</div><div class="status">' + chipAbsen() + '</div></div>';
    h += '<div class="kecil" style="margin:0 6px 12px;line-height:1.5">Semua urusan kehadiranmu di satu tempat: ' + (lemburMati() ? 'absen dan izin / cuti.' : 'absen, izin / cuti, dan lembur.') + '</div>'; /* lembur-muratara-12des */
    /* 1. Absen masuk / pulang */
    h += kartuHadir('absen', 'Absen masuk / pulang', 'Pindai wajah + GPS di lokasi site.', ['Absen pertama hari ini tercatat <b>Masuk</b>, berikutnya (minimal 2 jam kemudian) <b>Pulang</b>.', 'Jarak maks ' + esc((ABSEN && ABSEN.titik && ABSEN.titik.radius) || 100) + ' m dari titik site.'],
      '<div class="status" style="margin-top:10px">' + chipAbsen() + '</div>' + tombolAbsen());
    /* 2. Izin / cuti: v3.19 layar app (kehadiran-izin-15nov) kalau server punya pusatIzin*, kalau belum halaman web Absensi ?mode=izin */
    var IZ = window.WHL_IZIN ? window.WHL_IZIN.ringkas() : { aktif: false }, bdg = function (n) { return n ? ' <i class="izAngka" style="background:var(--merah);color:#fff;border-radius:99px;font-size:11px;padding:1px 6px;font-style:normal">' + n + '</i>' : ''; };
    if (IZ.aktif) {
      h += kartuHadir('dokumen', 'Izin / Sakit / Cuti / OFF', 'Ajukan langsung dari app, pantau ACC atasan.', [IZ.lampiranTeks || 'Pilih jenis, tanggal, dan alasan; lampiran (foto / PDF) wajib untuk semua jenis.', IZ.lampiranTeks ? 'Cuti roster 14 hari ajukan paling lambat H-7; riwayat: status, siapa ACC, alasan tolak; batalkan yang masih menunggu.' : 'Riwayat: status, siapa ACC, alasan tolak, sisa cuti; batalkan yang masih menunggu.'] /* cuti-1tahun-bukti-1des */.concat(IZ.bolehAcc ? ['<b>Penyetuju:</b> ACC / tolak izin tim, lihat siapa lain yang izin di tanggal sama.'] : []),
        (IZ.chipHtml != null ? IZ.chipHtml : IZ.cuti && IZ.cuti.sisa != null ? '<div class="status" style="margin-top:10px"><span class="chip">Sisa cuti ' + esc(IZ.cuti.sisa) + ' hari</span></div>' : '') /* cuti-1tahun-bukti-1des: server baru = tanpa "Sisa cuti 12 hari" */
        + '<div class="hdTombol">' + (IZ.bolehAju ? '<button type="button" class="tUtama" data-aksi="' + (IZ.tandaCuti ? 'izinAjuCuti' : 'izinAju') + '">Ajukan' + bdg(IZ.tandaCuti ? '!' : 0) + '</button>' : '') + '<button type="button" class="tKecil" data-aksi="izinSaya">Riwayat saya' + bdg(IZ.menungguSaya) + '</button></div>'
        + (IZ.bolehAcc ? '<div class="hdTombol" style="margin-top:8px"><button type="button" class="tKecil" data-aksi="izinAcc">Persetujuan izin' + bdg(IZ.menungguAcc) + '</button></div>' : ''));
    } else {
      h += kartuHadir('dokumen', 'Izin / Cuti', 'Ajukan izin, sakit, atau cuti ke atasan.', ['Pilih jenis, tanggal, dan alasan; lampirkan surat dokter kalau sakit.', 'Dibuka sebagai halaman web Absensi WHL di dalam app.'],
        '<div class="hdTombol"><button type="button" class="tKecil" data-aksi="izin">Ajukan izin / cuti</button></div>');
    }
    /* 3. Lembur */
    var L = window.WHL_LEMBUR ? window.WHL_LEMBUR.ringkas() : { aktif: false };
    if (lemburMati()) { /* lembur-muratara-12des: tanpa kartu Lembur, juga tanpa "Segera hadir" */ }
    else if (L.aktif) {
      var st = L.status === 'DISETUJUI' ? '<span class="chip hijau">Lembur s/d ' + esc(String(L.sampai).replace(':', '.')) + '</span>' : L.status === 'MENUNGGU' ? '<span class="chip kuning">Lembur ' + esc(String(L.mulai).replace(':', '.')) + '–' + esc(String(L.sampai).replace(':', '.')) + ' menunggu ACC</span>' : L.status === 'DITOLAK' ? '<span class="chip merah">Lembur hari ini ditolak</span>' : L.status === 'DICABUT' ? '<span class="chip merah">Lembur dicabut</span>' : L.status === 'KEDALUWARSA' ? '<span class="chip">Lembur kedaluwarsa</span>' : '';
      if (L.label) st = '<span class="chip' + (L.st === 'habis' ? ' merah' : L.st === 'lembur' ? ' hijau' : L.st === 'tunggu' ? ' kuning' : '') + '">' + esc(L.label) + '</span>';
      h += kartuHadir('jam', 'Lembur', 'Ajukan jam lembur, pantau ACC pimpinan.', ['Untuk shift yang sedang berjalan; minta berapa jam, pimpinan menentukan jam saat ACC.', 'Status: menunggu ACC, disetujui, ditolak, dicabut, atau kedaluwarsa.'].concat(L.bolehAcc ? ['<b>Pimpinan:</b> setujui / tolak lembur tim.'] : []),
        (st ? '<div class="status" style="margin-top:10px">' + st + '</div>' : '') + '<div class="hdTombol"><button type="button" class="tUtama" data-aksi="lembur">Ajukan lembur</button>' + (L.bolehAcc ? '<button type="button" class="tKecil" data-aksi="lemburAcc">ACC lembur' + (L.menunggu ? ' (' + L.menunggu + ')' : '') + '</button>' : '') + '</div>'
        + (window.WHL_IZIN && window.WHL_IZIN.lemburAktif() ? '<div class="hdTombol" style="margin-top:8px"><button type="button" class="tKecil" data-aksi="lemburRiwayat">Riwayat lembur per bulan</button></div>' : '')
        + (window.WHL_LEMBURTIM ? window.WHL_LEMBURTIM.tombolKehadiran(ctxIzin(), L) : '')); /* v3.19 */ /* v3.71 lembur-tim-30nov: tombol hanya untuk HRD + penyetuju */
    } else {
      h += kartuHadir('jam', 'Lembur <span class="chip kuning">Segera hadir</span>', 'Pengajuan & persetujuan lembur langsung dari app.', ['Karyawan: ajukan jam lembur + pekerjaannya.', 'Pimpinan: setujui / tolak lembur tim, dapat notifikasi.', 'Aktif otomatis begitu server lembur siap (cukup buka ulang app).'],
        '<div class="hdTombol"><button type="button" class="tKecil" data-aksi="lembur">Lembur</button></div>', ' hdSegera');
    }
    /* 3b. perjalanan-dinas-9des: kartu Perjalanan Dinas (perdin.js), tampil kalau server punya pusatPerdin */
    if (window.WHL_PERDIN && window.WHL_PERDIN.boleh(SESI)) { window.WHL_PERDIN.pasang(ctxLembur()); h += window.WHL_PERDIN.kartuHtml(kartuHadir); }
    /* 4. v3.32 Roster (roster-app-17nov): tampil kalau server punya pusatRosterSaya */
    if (window.WHL_CUTI4X) { window.WHL_CUTI4X.pasang(ctxAsisten()); if (window.WHL_CUTI4X.boleh(SESI)) h += window.WHL_CUTI4X.kartuHtml(kartuHadir); } /* cuti-4x-hardi-alna-24des: hanya Hardi & Alnawia */
    if (window.WHL_REKAPTELAT && window.WHL_REKAPTELAT.boleh(SESI)) { window.WHL_REKAPTELAT.pasang(ctxLembur()); h += window.WHL_REKAPTELAT.kartuHtml(kartuHadir); } /* rekap-telat-app-2jan: Rike, Melisa, Fanza, Reza */
    if (window.WHL_ROSTER && window.WHL_ROSTER.boleh(SESI)) { window.WHL_ROSTER.pasang(ctxNota()); h += window.WHL_ROSTER.kartuHtml(); }
    return h;
  }

  function gambarApps() {
    var A = appsSaya(), q = cariApp.toLowerCase();
    var h = '<div class="cariBaris">' + IK('cari') + '<input id="cariApp" type="search" placeholder="Cari aplikasi atau menu..." value="' + esc(cariApp) + '" autocomplete="off"></div>';
    var L = A.filter(function (a) { return !q || (a.n + ' ' + a.k).toLowerCase().indexOf(q) >= 0; });
    h += '<h2 class="bagW">Layanan di app</h2><div class="bingkai">' + (forumTampil() ? '<button type="button" class="app" data-ke="forum"><span class="ik">' + window.WHL_ILUS('forum') + '</span><span class="tx"><b>Forum WHL</b><small>Obrolan, foto & pesan suara antar karyawan</small></span>' + (forumBaru() ? '<span class="fmN">' + forumBaru() + '</span>' : (window.WHL_FORUM.disiapkan() ? '<span class="chip kuning">Segera</span>' : '<span class="chip asli">Asli</span>')) + IK('kanan', 'kmP') + '</button>' : '')
      + '<button type="button" class="app" data-ke="lapor"><span class="ik">' + window.WHL_ILUS('input') + '</span><span class="tx"><b>Input cepat</b><small>Form lapangan sesuai peranmu</small></span>' + IK('kanan', 'kmP') + '</button></div>';
    h += '<h2 class="bagW">Aplikasi web <span>' + L.length + '</span></h2><div class="kecil bingkaiKet">' + IK('web') + '<span>Belum punya tampilan asli. Dibuka sebagai halaman web di dalam app; tombol Kembali membawa kamu ke sini lagi.</span></div>';
    h += L.length ? '<div class="bingkai">' + L.map(kartuApp).join('') + '</div>' : R.kosong(A.length ? 'Tidak ketemu' : 'Belum ada aplikasi untuk peranmu', A.length ? 'Coba kata lain.' : 'Aplikasi muncul sesuai peran di Pusat WHL.');
    /* app-ubin-pusatweb-27nov: kartu "Pusat WHL versi web" DIBUANG */
    return h;
  }

  var TIER = { emas: '#e0a100', perak: '#9fb2c6', perunggu: '#c98a55', berlian: '#58c8ff', platinum: '#b9a6ff', legenda: '#ff8f5a' };
  function tglPendek(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/); return m ? m[3] + '/' + m[2] + (m[4] ? ' ' + m[4].replace(':', '.') : '') : String(t || ''); }
  function fotoProfil(P, nama, px) {
    var f = P && typeof P.foto === 'string' ? P.foto : '';
    if (/^(data:image\/|https:\/\/)/.test(f)) return '<img class="foto" src="' + esc(f) + '" alt="" onerror="this.style.visibility=&quot;hidden&quot;" style="width:' + px + 'px;height:' + px + 'px;flex-basis:' + px + 'px">';
    return '<div class="bulat" style="width:' + px + 'px;height:' + px + 'px;flex-basis:' + px + 'px;font-size:' + Math.round(px * 0.36) + 'px">' + esc(inisial(nama)) + '</div>';
  }
  /* ---------- PENILAIAN BULAN INI · 5 ASPEK (v2.8; Input DO V259: aspek[], nilaiAkhir, nilaiAkhirLabel, kategoriAkhir) ----------
     Hanya nilai milik orang yang login (dari profilnya sendiri). Tiap baris bisa diketuk -> lembar "Dari mana angka ini?". */
  var WARNA_NILAI = { hijau: '#16a34a', biru: '#2563eb', kuning: '#eab308', merah: '#dc2626', abu: '#a3acb9' };
  var PENJELAS = [];
  function nilaiSaya() { var s = KPI && KPI.staf; if (!s) return null; var ada = Array.isArray(s.aspek) && s.aspek.length; return { s: s, ada: !!ada, nilai: ada && s.nilaiAkhir != null ? s.nilaiAkhir : s.nilai, kategori: ada ? (s.kategoriAkhir || s.kategori) : s.kategori, warna: ada ? (s.warnaAkhir || s.warna) : s.warna, label: ada ? (s.nilaiAkhirLabel || '') : '' }; }
  function persenTeks(n) { return String(Math.round(Number(n) * 10) / 10).replace('.', ',') + '%'; }
  function barisKpi(k) {
    var info = k.info || k.status === 'info', okk = k.status === 'ok'; PENJELAS.push({ jenis: 'kpi', d: k });
    return '<button type="button" class="kpi kpiB" data-jelas="' + (PENJELAS.length - 1) + '"><div class="at"><b>' + esc(k.nm) + (k.usulan ? ' <i class="tagT k">usulan</i>' : '') + '</b>' + (info ? '<i class="tagT i">Info saja</i>' : '<span>' + (okk ? esc(k.nilai) : '–') + '</span>') + '</div><small>'
      + (okk || info ? 'Aktual ' + esc(k.aktual) + (k.standar ? ' · standar ' + esc(k.standar) : '') + (!info && (k.bobotPakai || k.bobot) ? ' · bobot ' + esc(Math.round(k.bobotPakai || k.bobot)) + '%' : '') : esc(k.ket || k.belum || 'Belum ada data'))
      + (k.jenis === 'tim' ? ' · nilai tim' : '') + ' <u>ⓘ</u></small></button>';
  }
  function kotakKpi() {
    PENJELAS = [];
    var N = nilaiSaya(), h = '<h2 class="bagW">Penilaian bulan ini <span>' + (N && N.ada ? '5 aspek' : 'KPI') + ' <i class="chip asli">data asli</i></span></h2><div class="kartu">';
    if (!KPI) return h + R.kerangka('daftar').replace('<div class="kartu">', '<div>') + '</div>';
    if (KPI.galat) return h + '<div class="kecil">Penilaian gagal dimuat: ' + esc(KPI.galat) + '</div><button type="button" class="tKecil" data-aksi="kpiUlang" style="margin-top:10px">Coba lagi</button></div>';
    if (!N) return h + '<div class="kecil">' + esc(KPI.pesan || 'Belum ada penilaian untuk nomor ' + (SESI.idProfil || SESI.idKetik) + '.') + '</div></div>';
    var s = N.s, W = WARNA_NILAI[N.warna] || '#2563eb';
    h += '<div class="nilai"><div class="lingkar" style="--p:' + (Number(N.nilai) || 0) + ';--w:' + W + '"><div>' + (N.nilai == null ? '–' : esc(N.nilai)) + '</div></div><div><div class="judulK">' + esc(N.kategori || '') + '</div>'
      + (N.label ? '<div class="chip kuning" style="margin:4px 0">' + esc(N.label) + '</div>' : '') + '<div class="kecil">' + esc(s.peranNm || s.jabatan || '') + ' · ' + esc(s.bulan || KPI.bulan || '') + (KPI.persenBulan != null ? ' (bulan berjalan ' + esc(KPI.persenBulan) + '%)' : '') + '</div><div class="kecil">Dihitung ' + esc(s.dibuat || KPI.dibuat || '') + (s.pedoman ? ' · Pedoman ' + esc(s.pedoman) : '') + '</div></div></div>';
    if (N.ada) {
      h += '<div class="aspekL">' + s.aspek.map(function (a) {
        var ada = a.nilai != null; PENJELAS.push({ jenis: 'aspek', d: a, catatan: s.aspekCatatan || '' });
        return '<button type="button" class="aspek' + (ada ? '' : ' tunggu') + '" data-jelas="' + (PENJELAS.length - 1) + '"><div class="at"><b>' + esc(a.nm) + '</b><em>bobot ' + esc(a.bobot) + '%</em>' + (ada ? '<span>' + esc(a.nilai) + '</span>' : '') + '</div>'
          + (ada ? '<div class="palang"><i style="width:' + Math.max(2, Math.min(100, Number(a.nilai) || 0)) + '%"></i></div><small>' + esc(a.rinci || '') + (a.bobotPakai != null && Math.round(a.bobotPakai) !== Math.round(a.bobot) ? (a.rinci ? ' · ' : '') + 'sementara dihitung ' + persenTeks(a.bobotPakai) : '') + ' <u>ⓘ</u></small>'
            : '<small><i class="tagT k">⏳ ' + esc(a.tag || a.ket || 'Menunggu') + '</i> <u>ⓘ</u></small>') + '</button>';
      }).join('') + '</div>';
      if (s.aspekCatatan) h += '<div class="kecil" style="margin-top:8px">' + esc(s.aspekCatatan) + '</div>';
    }
    var L = s.kpi || [];
    if (L.length) h += '<div class="kpiJudul">' + (N.ada ? 'Isi aspek Kinerja (KPI)' : 'Rincian KPI') + (s.nilai != null && N.ada ? ' <em>nilai ' + esc(s.nilai) + '</em>' : '') + '</div>' + L.map(barisKpi).join('');
    if (s.catatan || s.ket) h += '<div class="kecil" style="margin-top:10px">' + esc(s.catatan || s.ket) + '</div>';
    return h + '</div>';
  }
  /* Lembar bawah "Dari mana angka ini?" — teks diambil dari data server kalau ada */
  function lembarJelas(x) {
    var d = x.d, B = [], bobot = Number(d.bobot) || 0, pakai = d.bobotPakai == null ? null : Number(d.bobotPakai);
    if (x.jenis === 'aspek') {
      B.push(['Nilai', d.nilai != null ? String(d.nilai) : 'belum ada']); B.push(['Bobot di pedoman', bobot + '%']);
      if (pakai != null) B.push(['Bobot yang dipakai sekarang', d.nilai != null ? persenTeks(pakai) : 'belum ikut dihitung']);
    } else {
      var info = d.info || d.status === 'info';
      B.push(['Angka kamu bulan ini', d.aktual || '–']); if (d.standar) B.push(['Standar (pembanding)', d.standar]);
      B.push(['Nilai', info ? 'tidak dinilai (info saja)' : d.status === 'ok' ? String(d.nilai) : 'belum ada']);
      if (!info && bobot) B.push(['Bobot', bobot + '%' + (pakai != null && Math.round(pakai) !== Math.round(bobot) ? ' → dipakai ' + persenTeks(pakai) : '')]);
      if (d.n != null) B.push(['Jumlah data', String(d.n)]);
    }
    var nW = d.nilai != null && isFinite(Number(d.nilai)) && d.nilai !== '' ? Number(d.nilai) : null; /* w3d-jelas */
    var h = (W3 ? W3.puncak({ label: d.nm + (d.jenis === 'tim' ? ' · nilai tim' : ''), angkaHtml: nW != null ? esc(d.nilai) : d.aktual ? esc(d.aktual) : 'Belum ada nilai', teks: nW == null, ketHtml: 'Dari mana angka ini?', gambar: 'grafik' }) + (nW != null && nW >= 0 && nW <= 100 ? W3.meter({ persen: nW, kiri: 'Nilai', kanan: String(d.nilai) + ' dari 100' }) : '') : '<h3>Dari mana angka ini?</h3><div class="kecil" style="font-size:15px;font-weight:800;color:var(--teks);margin:2px 0 10px">' + esc(d.nm) + (d.jenis === 'tim' ? ' · nilai tim' : '') + '</div>')
      + '<div class="rinci" style="max-width:none;margin-top:0">' + B.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>';
    var P = [];
    if (d.sumber) P.push(['📂 Sumber data', d.sumber]);
    if (d.rinci) P.push(['🧮 Hitungan', d.rinci]);
    if (d.standarDasar) P.push(['📏 Arti standar', 'Standar = ' + d.standarDasar + '. Jadi pembandingnya data WHL sendiri, bukan angka karangan.' + (d.sementara ? ' Masih sementara karena datanya baru sedikit.' : '')]);
    if (d.ket) P.push(['ℹ️ Keterangan', d.ket]);
    if (d.catatan) P.push(['📝 Catatan', d.catatan]);
    if (d.usulan) P.push(['🧪 Masih usulan', typeof d.usulan === 'string' ? d.usulan : 'KPI ini masih usulan, belum ditetapkan.']);
    if (typeof d.info === 'string') P.push(['ℹ️ Info', d.info]);
    if (pakai != null && Math.round(pakai) > Math.round(bobot) && (x.jenis !== 'aspek' || d.nilai != null)) P.push(['⚖️ Kenapa bobotnya membesar?', x.catatan || 'Bagian lain yang belum punya data tidak ikut dihitung, jadi bobotnya dibagi ke bagian yang sudah ada datanya. Kalau data lain sudah masuk, bobot kembali ke ' + bobot + '%.']);
    else if (x.jenis === 'aspek' && d.nilai == null) P.push(['⏳ Kenapa belum ada nilai?', (d.ket || d.tag || 'Datanya belum masuk.') + ' Selama belum ada, aspek ini tidak mengurangi nilai akhir kamu.']);
    h += P.map(function (p) { return '<div class="jelasP"><b>' + p[0] + '</b><span>' + esc(p[1]) + '</span></div>'; }).join('');
    bukaLembar(h + '<button type="button" class="tKecil" data-aksi="tutup" style="width:100%;margin-top:12px">Mengerti</button>');
  }
  /* Kartu ringkas di Beranda */
  function kartuNilaiBeranda() {
    var N = nilaiSaya(); if (!N || N.nilai == null) return '';
    var W = WARNA_NILAI[N.warna] || '#2563eb', s = N.s;
    return '<button type="button" class="uh nilaiB" data-ke="tab:akun"><div class="uh-atas"><b>🏅 Penilaian bulan ini</b><span>' + (N.ada ? '5 aspek' : 'KPI') + ' ›</span></div><div class="nilai" style="margin-top:10px"><div class="lingkar kecilL" style="--p:' + (Number(N.nilai) || 0) + ';--w:' + W + '"><div>' + esc(N.nilai) + '</div></div><div style="min-width:0;flex:1"><b style="font-size:17px">' + esc(N.kategori || '') + '</b>' + (N.label ? '<div class="kecil" style="font-weight:800;color:var(--tKuning)">' + esc(N.label) + '</div>' : '')
      + (N.ada ? '<div class="aspekMini">' + s.aspek.map(function (a) { return '<span class="' + (a.nilai != null ? 'ada' : '') + '" title="' + esc(a.nm) + '"><i style="height:' + (a.nilai != null ? Math.max(8, Math.min(100, Number(a.nilai))) : 0) + '%"></i><em>' + esc(String(a.nm).split(/[\s(/]/)[0].slice(0, 7)) + '</em></span>'; }).join('') + '</div>' : '') + '</div></div></button>';
  }
  function kotakLencana(P) {
    var L = P.lencana || []; if (!L.length) return '';
    return '<h2 class="bag">Lencana <span class="chip">' + L.length + '</span></h2><div class="lencana">' + L.map(function (x) { return '<div class="lc" style="--tr:' + (TIER[x.tier] || '#8fa2b7') + '"><span>' + esc(x.ik || '🏅') + '</span><b>' + esc(x.nm) + '</b><small>' + esc(x.ket || '') + '</small></div>'; }).join('') + '</div>';
  }
  function kotakPencapaian(P) {
    var L = P.pencapaian || []; if (!L.length) return '';
    return '<h2 class="bag">Achievement</h2><div class="kartu" style="padding:4px 15px">' + L.map(function (x) {
      var w = TIER[x.tier] || '#3aa0ff', p = Math.max(0, Math.min(100, Number(x.persen) || 0));
      return '<div class="capai"><span class="ci" style="--tr:' + w + '">' + esc(x.ik || '⭐') + '</span><div><div class="at"><b>' + esc(x.nm) + '</b>' + (x.tierNm ? '<em style="color:' + w + '">' + esc(x.tierNm) + '</em>' : '') + '</div><div class="palang"><i style="width:' + p + '%;background:' + w + '"></i></div><small>' + esc(x.ket || '') + (x.berikut && x.berikut.kurang != null ? ' · kurang ' + esc(x.berikut.kurang) + ' lagi ke ' + esc(x.berikut.tierNm || x.berikut.nm || 'tingkat berikut') : '') + '</small></div></div>';
    }).join('') + '</div>';
  }
  function barisAkt(kiri, judul, ket, kanan) { return '<div class="orang"><div class="tglK">' + esc(kiri) + '</div><div style="min-width:0;flex:1"><b>' + esc(judul) + '</b><span>' + esc(ket) + '</span></div>' + (kanan ? '<div class="kn">' + esc(kanan) + '</div>' : '') + '</div>'; }
  function profilStaf(P) {
    var h = '', A = P.aktivitas || {}, pr = P.predikat;
    if (pr) h += '<div class="kartu predikat" style="--tr:' + (TIER[pr.tier] || '#3aa0ff') + '"><span class="pi">' + esc(pr.ik || '🎖️') + '</span><div style="min-width:0;flex:1"><b>' + esc(pr.nm) + '</b><small>' + esc(pr.ket || '') + (pr.tingkat ? ' · tingkat ' + esc(pr.tingkat) + ' dari ' + esc(pr.dari) : '') + '</small>' + (pr.berikut && pr.berikut.nm ? '<small>Berikutnya: ' + esc(pr.berikut.nm) + (pr.berikut.kurang != null ? ' (kurang ' + esc(pr.berikut.kurang) + ')' : '') + '</small>' : '') + '</div></div>';
    h += kotakLencana(P) + kotakPencapaian(P) + kotakKpi();
    if (A && (A.total || (A.terakhir || []).length)) {
      h += '<h2 class="bag">Aktivitas</h2><div class="grid3"><div><b>' + angka(A.bulanIni) + '</b><small>bulan ini</small></div><div><b>' + angka(A.total) + '</b><small>total</small></div><div><b>' + angka(A.unit) + '</b><small>unit ditangani</small></div></div>';
      var Tk = A.terakhir || [];
      if (Tk.length) h += '<div class="kartu" style="padding:6px 15px">' + Tk.slice(0, 8).map(function (x) { return barisAkt(tglPendek(x.t), (x.lambung ? x.lambung + ' · ' : '') + (x.jenis || ''), x.ket || '', x.status || ''); }).join('') + '</div>';
    }
    return h;
  }
  function gambarAkun() {
    var u = SESI.user, P = PROFIL && !PROFIL.galat ? PROFIL : null, h = '';
    var nama = (P && (P.namaLengkap || P.nama || P.driver)) || SESI.namaLengkap || u.nama, jab = (P && P.jabatan) || SESI.jabatan || '-';
    h += (W3 ? W3.panggung({ isiHtml: '<div class="w3-diri">' + fotoProfil(P, nama, 104) + '<b>' + esc(nama) + '</b><span>' + esc(jab) + (P && P.bagian && P.bagian !== jab ? ' · ' + esc(P.bagian) : '') + '</span><span>' + esc((P && (P.nik || P.kartu)) || SESI.idProfil || SESI.idKetik) + ' · peran ' + esc(T.NAMA_PERAN[u.peran] || u.peran) + '</span>' + chipSiteAkun(P) /* profil-site-driver-19des */ + '</div>' }) + '<div class="w3-ket">' : '<div class="kartu"><div class="diri">' + fotoProfil(P, nama, 72) + '<div class="nama"><b style="white-space:normal">' + esc(nama) + '</b><span>' + esc(jab) + (P && P.bagian && P.bagian !== jab ? ' · ' + esc(P.bagian) : '') + '</span><span>' + esc((P && (P.nik || P.kartu)) || SESI.idProfil || SESI.idKetik) + ' · peran ' + esc(T.NAMA_PERAN[u.peran] || u.peran) + '</span></div></div>') /* w3a-akun */
      + '<div class="status"><span class="chip biru">Versi ' + esc(K.VERSI) + (window.AndroidDownloader && window.AndroidDownloader.versiApk ? ' · APK ' + esc(window.AndroidDownloader.versiApk()) : '') + '</span><span class="chip asli">profil data asli</span>' + (W3 ? '' : chipSiteAkun(P, 1)) /* profil-site-driver-19des */ + (P && P.sejak ? '<span class="chip">sejak ' + esc(tglPendek(P.sejak)) + '</span>' : '') + '</div></div>' + (window.WHL_BPJS ? window.WHL_BPJS.kartu(SESI) : ''); /* v3.86 bpjs-karyawan-1des: kartu BPJS di bawah kartu profil */
    if (!PROFIL) h += R.kerangka() + R.kerangka('daftar') + '<div class="kecil" style="text-align:center">Memuat profil, bisa ±30 detik...</div>';
    else if (PROFIL.galat) h += '<div class="kartu"><b>Profil belum bisa dimuat</b><div class="kecil">' + esc(PROFIL.galat) + (LAIN && /tidak terdaftar/i.test(PROFIL.galat) ? ' (di ' + esc((SITE.aktif() || {}).nama || 'site ini') + '). Minta HR mendaftarkan di site ini, atau buka site asalmu lewat Ganti site.' : '') /* profil-site-driver-19des */ + '</div><button type="button" class="tKecil" data-aksi="kpiUlang" style="margin-top:10px">Coba lagi</button></div>' + kotakKpi();
    else h += profilStaf(P);
    h += '<h2 class="bag">Pengaturan</h2><div class="kartu">'
      + (SN ? '<div><b>Tema</b><div class="kecil">Otomatis mengikuti siang dan malam di site, sama dengan GPS 3D</div><div class="temaPilih" role="group" aria-label="Tema">' + [['otomatis', 'Otomatis'], ['terang', 'Terang'], ['gelap', 'Gelap']].map(function (x) { var on = SN.mode() === x[0]; return '<button type="button" data-aksi="tema" data-mode="' + x[0] + '" aria-pressed="' + on + '" class="' + (on ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div>'
        : '<div class="baris" style="align-items:center"><div style="flex:1"><b>Tema</b><div class="kecil">Gelap / terang</div></div><button type="button" class="tKecil" data-aksi="tema">' + (document.documentElement.getAttribute('data-tema') === 'gelap' ? '☀️ Terang' : '🌙 Gelap') + '</button></div>')
      + '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Efek suara</b><div class="kecil">Bunyi ketuk, pindah layar, berhasil, gagal</div></div><button type="button" class="saklar' + (R.setel.suara ? ' on' : '') + '" data-aksi="suara" role="switch" aria-checked="' + R.setel.suara + '" aria-label="Suara"><i></i></button></div>'
      + '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Getar</b><div class="kecil">Getar saat berhasil / PIN salah</div></div><button type="button" class="saklar' + (R.setel.getar ? ' on' : '') + '" data-aksi="getarSetel" role="switch" aria-checked="' + R.setel.getar + '" aria-label="Getar"><i></i></button></div>'
      + barisSite() /* pilih-site-appwhl-10des */ + barisBio() + barisOnline() + barisSuaraKeras() + pushBaris() + (bolehUnit() && !PUSH.aktif && jembatan() ? '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Cek tiket berkala</b><div class="kecil">Storing, tiket gantung, tunggu mekanik. Dicek ±15 menit sekali walau app ditutup' + (jembatan() ? '' : ' (hanya di app Android)') + '.</div></div><button type="button" class="saklar' + (NOTIF.tiket ? ' on' : '') + '" data-aksi="notifTiket" role="switch" aria-checked="' + !!NOTIF.tiket + '" aria-label="Notifikasi tiket"><i></i></button></div>'
        + (NOTIF.tiket && jembatan() ? '<button type="button" class="tKecil" data-aksi="ujiNotif" style="width:100%;margin-top:10px">Periksa tiket sekarang</button><div class="kecil" style="margin-top:6px">Notifikasi hanya muncul untuk tiket BARU sejak pemeriksaan sebelumnya. Android bisa menunda pemeriksaan saat hemat baterai; izinkan WHL "tanpa batasan baterai" supaya lebih tepat waktu.</div>' : '') : '')
      + '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Ganti PIN</b><div class="kecil">' + (API.Pusat.asli() ? 'PIN Pusat WHL (dipakai di semua tempat)' : 'Sementara lewat Pusat WHL versi web') + '</div></div><button type="button" class="tKecil" data-aksi="gantiPin">' + (API.Pusat.asli() ? 'Ganti' : 'Buka web') + '</button></div>'
      + (window.WHL_PASANG && window.WHL_PASANG.bisa() ? '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Pasang di layar utama</b><div class="kecil">Buka WHL seperti aplikasi</div></div><button type="button" class="tKecil" data-aksi="pasang">Caranya</button></div>' : '')
      + (!window.WHL_RILIS ? '' : '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Pembaruan app</b><div class="kecil">Versi terpasang ' + esc(K.VERSI) + '. Versi baru bisa diunduh langsung dari sini.</div></div><button type="button" class="tKecil" data-aksi="cekRilis">Cek pembaruan</button></div>')
      + '<div class="baris" style="align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><div style="flex:1"><b>Muat ulang profil</b><div class="kecil">Ambil data terbaru dari server</div></div><button type="button" class="tKecil" data-aksi="kpiUlang">⟳</button></div>'
      + '</div>';
    h += '<button type="button" class="tKecil" data-aksi="keluar" style="width:100%;color:var(--tMerah);padding:14px">Keluar dari akun</button>';
    h += '<div class="kecil" style="text-align:center;margin-top:14px">WHL App v' + esc(K.VERSI) + ' · sesi disimpan ' + (Simpan.native() ? 'di penyimpanan app' : 'di browser (mode uji)') + '<br>Pusat WHL: ' + (API.Pusat.asli() ? 'tersambung' : 'belum tersambung (data contoh)') + '</div>';
    return h;
  }

  function modePantau() { return !!(window.WHL_PANTAU && window.WHL_PANTAU.mode(SESI)); } /* pantau-gaya-apk-26des: owner memakai kepala & #isi yang sama, jadi Beranda / tab karyawan tidak boleh digambar */
  function gambar(animasi) {
    if (modePantau()) return;
    if (!SESI) return;
    var fokus = document.activeElement && document.activeElement.id, pos = fokus && document.activeElement.selectionStart, el = $('isi');
    var bg = $('bnrGeser'), bnrI = bg ? Math.round(bg.scrollLeft / Math.max(1, bg.clientWidth)) : 0;
    el.innerHTML = tab === 'unit' ? gambarUnit() : tab === 'absen' ? gambarAbsen() : tab === 'apps' ? gambarApps() : tab === 'akun' ? gambarAkun() : tab === 'kotak' ? gambarKotak() : gambarBeranda();
    gambarMelayang();
    if (tab === 'beranda' && window.WHL_BANNER && $('bnrGeser')) { window.WHL_BANNER.pasang(ctxBanner()); if (bnrI) $('bnrGeser').scrollLeft = bnrI * $('bnrGeser').clientWidth; }
    if (fokus && (fokus === 'cariUnit' || fokus === 'cariApp') && $(fokus)) { $(fokus).focus(); try { $(fokus).setSelectionRange(pos, pos); } catch (e) { /* */ } }
    gambarKepala();
    if (animasi) { R.hitungNaik(el); R.hitungNaik($('kpl')); el.classList.add('anim'); clearTimeout(gambar.t); gambar.t = setTimeout(function () { el.classList.remove('anim'); }, 1100); }
    aturTanda();
  }

  /* ---------- lembar bawah ---------- */
  function bukaLembar(html, diam) { $('lembar').innerHTML = '<div class="pegangan"></div>' + html; $('tirai').classList.add('buka'); if (!diam) R.bunyi('sheet'); }
  function tutupLembar() { if ($('tirai').classList.contains('buka')) R.bunyi('tutup'); $('tirai').classList.remove('buka'); $('lembar').innerHTML = ''; }
  function lembarLapor() {
    var L = (INPUT_PERAN[SESI.user.peran] || []).map(function (i) { return INPUT[i]; });
    bukaLembar((W3 ? W3.puncak({ label: 'Form untuk peranmu', angkaHtml: 'Input cepat', teks: 1, ketHtml: 'Halaman web, dibuka di dalam app.', gambar: 'input' }) : '<h3>➕ Input cepat</h3><div class="kecil" style="margin-bottom:12px">Form di bawah masih halaman web, dibuka di dalam app.</div>') /* w3d-input */ + (window.WHL_MENUINPUT && window.WHL_MENUINPUT.bolehCepat && window.WHL_MENUINPUT.bolehCepat(SESI) ? '<button type="button" class="app" data-ke="inputBan"><span class="ik">' + window.WHL_ILUS('ban') + '</span><span class="tx"><b>Input data ban</b><small>Ganti, pasang, tukar posisi, isi nomor seri</small></span><span class="chip">App</span>' + IK('kanan', 'kmP') + '</button>' : '') /* input-ban-cepat-1jan */ + (L.length ? L.map(kartuApp).join('') : R.kosong('Belum ada form untuk peranmu', '')) + '<button type="button" class="tKecil" data-aksi="tutup" style="width:100%;margin-top:6px">Tutup</button>');
  }
  function aktifAbsen() {
    R.mintaPin({ judul: 'Aktifkan absen', ket: 'Isi PIN Pusat WHL sekali lagi untuk absen di HP ini.' }, function (pin) {
      return API.Absen.login(SESI.idKetik, pin).then(function (h) {
        if (!h.ok) return h.pesan || 'Gagal.';
        SESI.tokenAbm = h.token; SESI.abmPesan = ''; SESI.jabatan = h.jabatan || SESI.jabatan; simpanSesi(); if (SESI.bio) setTimeout(bioAktifkan, 800); return null;
      });
    }).then(function (jadi) { if (jadi) { ABSEN = null; gambar(); muatAbsen(); R.bunyi('sukses'); R.getar('sukses'); roti('Absen mandiri aktif.'); } });
  }
  function gantiPin() {
    var lama = '', baru = '';
    R.mintaPin({ judul: 'PIN lama', ket: 'Ketik PIN yang sekarang.' }, function (p) { lama = p; return null; }).then(function (y) {
      return y && R.mintaPin({ judul: 'PIN baru', ket: 'Pilih 4 angka baru (jangan 1234 / 0000).' }, function (p) { baru = p; return null; });
    }).then(function (y) {
      return y && R.mintaPin({ judul: 'Ulangi PIN baru', ket: 'Ketik sekali lagi PIN baru.' }, function (p) {
        if (p !== baru) return 'PIN tidak sama. Ketik ulang.';
        return API.Pusat.gantiPin(SESI.tokenPusat, lama, baru).then(function (r) {
          if (!r.ok) return r.pesan || 'Gagal mengganti PIN.';
          if (SESI.bio) { bioGugur(SESI.idProfil || SESI.idKetik); SESI.bio = false; } /* v3.9: PIN diganti -> masuk biometrik gugur */
          SESI.tokenPusat = r.token; SESI.tokenAbm = '';
          return API.Absen.login(SESI.idKetik, baru).then(function (h) { if (h.ok) SESI.tokenAbm = h.token; else SESI.abmPesan = h.pesan || ''; }, function () { SESI.abmPesan = 'Aktifkan lagi absen mandiri.'; }).then(function () { simpanSesi(); return null; });
        });
      });
    }).then(function (jadi) { if (jadi) { ABSEN = null; muatAbsen(); R.sukses({ judul: 'PIN berhasil diganti', sub: 'PIN baru berlaku di Pusat WHL, tablet briefing dan absen mandiri.', rinci: [['HP lain', 'diminta masuk lagi']], konfeti: false }); } });
  }
  function segarSemua() { muatAbsen(); return muatRingkasan(true); }

  /* ---------- satu pendengar klik ---------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target, b;
    if (t.closest('.lapis')) return; // keypad PIN / sukses / onboarding / kuesioner punya pendengar sendiri
    if (t.closest('button') && !t.closest('[data-aksi="tutup"]') && !t.closest('#btnSuara')) R.bunyi('ketuk');
    if (t === $('tirai')) { tutupLembar(); return; }
    b = t.closest('.nav button[data-tab]'); if (b) { R.getar(); if (window.WHL_FORUM && window.WHL_FORUM.terbuka()) window.WHL_FORUM.tutup(); keTab(b.getAttribute('data-tab')); return; }
    if (t.closest('#navForum') && window.WHL_FORUM && window.WHL_FORUM.terbuka()) { window.WHL_FORUM.keDaftar(); return; }
    if (t.closest('#tLapor')) { R.getar(); lembarLapor(); return; }
    if (t.closest('#tAkun')) { keTab('akun'); return; }
    b = t.closest('[data-bio]'); if (b) { var bk = b.getAttribute('data-bio');
      if (bk === 'masuk') bioMasuk(); else if (bk === 'pin') { window.WHL_BIO.daftar().then(function (L) { if (L[0]) { $('inId').value = L[0].id; bioGanti = true; gambarBioLogin(); lanjut(); } }); }
      else if (bk === 'ganti') { bioGanti = true; $('inId').value = ''; gambarBioLogin(); setTimeout(function () { $('inId').focus(); }, 200); } else if (bk === 'kembali') { bioGanti = false; gambarBioLogin(); }
      return; }
    if (t.closest('#tKembali')) { R.getar(); window.WHL_KEMBALI(); return; }
    if (t.closest('#tKotakAtas')) { R.getar(); keTab('kotak'); return; }
    if (t.closest('#tCari')) { keTab('apps'); setTimeout(function () { var c = $('cariApp'); if (c) c.focus(); }, 60); return; }
    b = t.closest('[data-kotak]'); if (b) { var xk = KOTAK[+b.getAttribute('data-kotak')]; if (xk) { xk.b = true; simpanKotak(); aturTanda(); if (xk.d && xk.d.jenis) bukaDariNotif(xk.d); else if (xk.j === 'tiket') keTab('unit'); } return; }
    b = t.closest('#petaIsiApp [data-info]'); if (b) { var pp = $('petaPopApp'), kt = $('petaIsiApp').getBoundingClientRect(); if (pp) { pp.textContent = b.getAttribute('data-info'); pp.style.display = 'block'; pp.style.left = Math.max(8, Math.min(kt.width - 240, ev.clientX - kt.left - 110)) + 'px'; pp.style.top = Math.max(40, ev.clientY - kt.top + 30) + 'px'; clearTimeout(pp._t); pp._t = setTimeout(function () { pp.style.display = 'none'; }, 4000); } return; }
    b = t.closest('[data-jelas]'); if (b) { var xj = PENJELAS[+b.getAttribute('data-jelas')]; if (xj) { R.getar(); lembarJelas(xj); } return; }
    b = t.closest('[data-tindak]'); if (b) { var xt = TINDAK_SEKARANG[+b.getAttribute('data-tindak')]; if (xt) { R.getar(); lembarTindak(xt); } return; }
    b = t.closest('[data-kt]'); if (b) { R.getar(); lembarTopik(b.getAttribute('data-kt')); return; }
    if (t.closest('#btnTema')) { var tb = document.documentElement.getAttribute('data-tema') === 'gelap' ? 'terang' : 'gelap'; if (SN) SN.aturMode(tb); pasangTema(tb); Simpan.taruh(KUNCI_TEMA, tb); gambar(); return; }
    if (t.closest('#btnSuara')) { R.aturSetel('suara', !R.setel.suara); pasangSuara(); if (R.setel.suara) R.bunyi('notifikasi'); if (tab === 'akun') gambar(); return; }
    b = t.closest('[data-nacc]'); if (b) { var jA = b.getAttribute('data-nacc'); R.getar(); if (jA === 'buka') bukaNungguAcc(); else { tutupLembar(); bukaTujuanAcc(jA); } return; } /* acc-dari-beranda-22des */
    b = t.closest('[data-ke]'); if (b) { var ke = b.getAttribute('data-ke'); if (b.closest('#lembar') && ke !== 'lainnya') tutupLembar(); if (ke === 'drvProfil' || ke === 'drvDo' || ke === 'drvDok' || ke === 'drvP2h') { if (window.WHL_DRIVER) window.WHL_DRIVER.buka(ctxDriver(), ke === 'drvDo' ? 'do' : ke === 'drvDok' ? 'dok' : ke === 'drvP2h' ? 'p2h' : 'profil'); } else if (ke === 'nota') window.WHL_NOTA.buka(ctxNota()); else if (ke === 'ga') { if (window.WHL_GA) window.WHL_GA.buka(ctxNota()); } /* ceklis-ga-hardi-11des */ else if (ke === 'inv') { if (window.WHL_INV) window.WHL_INV.buka(ctxNota()); } /* inventaris-ke-app-11des */ else if (ke === 'laba') window.WHL_LABA.buka(ctxNota()); else if (ke === 'arusDana' && window.WHL_ARUSDANA) window.WHL_ARUSDANA.buka(ctxNota()); /* arus-dana-cps-21des */ else if (ke === 'offering' && window.WHL_OL) window.WHL_OL.buka(ctxAsisten()); /* dokumen-ol-22des */ else if (ke === 'slipGaji' && window.WHL_SLIP) window.WHL_SLIP.buka(ctxAsisten()); /* slip-gaji-staf-24des */ else if (ke === 'katalog') window.WHL_KATALOG.buka(ctxNota()); /* katalog-unit-16nov */ else if (ke === 'karyawan') window.WHL_KARYAWAN.buka(ctxNota()); /* karyawan-baru-21nov */ else if (ke === 'kelolaUser') window.WHL_KU.buka(ctxDriver()); /* app-kelola-user-24nov */ else if (ke === 'database') window.WHL_PDB.buka(ctxDriver()); /* app-pusat-database-25nov */ else if (ke === 'posKontrol') window.WHL_PK.buka(ctxDriver(), { lb: b.getAttribute('data-pklb') || '' }); /* pk-4-jenis-petugas-26nov */ /* app-poskontrol-25nov */ else if (ke === 'p2hIsi') window.WHL_P2H.buka(ctxDriver()); /* app-p2h-harian-26nov */ else if (window.WHL_POIN && window.WHL_POIN.buka(ke, ctxDriver())) { /* app-tahap36 C: poin, poinKatalog, poinAcc, poinRekap, peringkat */ } else if (ke === 'gaji') window.WHL_GAJI.buka(ctxNota()); else if (ke === 'aturBeranda') bukaAturBeranda(); else if (ke === 'kasbon') window.WHL_KASBON.buka(ctxNota()); else if (ke === 'dokkas') window.WHL_DOKKAS.buka(ctxNota()); else if (ke === 'lainnya') lembarLainnya(); else if (ke === 'kelolaBanner') { window.WHL_BANNER.pasang(ctxBanner()); window.WHL_BANNER.kelola(); } else if (ke === 'proyeksi') { keTab('beranda'); setTimeout(function () { var pq = document.querySelector('.proy'); if (pq) pq.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 120); } else if (ke === 'lapor') lembarLapor(); else if (ke === 'inputBan' && window.WHL_MENUINPUT) window.WHL_MENUINPUT.bukaCepat(ctxDriver()); /* input-ban-cepat-1jan */ else if (ke === 'forum') window.WHL_FORUM.buka(ctxForum()); else if (ke === 'ksn') window.WHL_KSN.buka(ctxKsn()); else if (ke === 'k3') window.WHL_KSN.bukaK3(ctxKsn()); else if (ke.indexOf('tab:') === 0) keTab(ke.slice(4)); else if (ke.indexOf('web:') === 0) bukaWeb(ke.slice(4)); return; }
    b = t.closest('[data-web]'); if (b) { var u = b.getAttribute('data-web'); if (u && b.closest('#lembar')) tutupLembar(); /* kartu-solar-2jan: layar asli terbuka DI BAWAH lembar, jadi lembar ditutup dulu */ if (u) bukaWeb(u); else roti('Link belum tersedia.'); return; }
    b = t.closest('[data-saring]'); if (b) { saringUnit = b.getAttribute('data-saring'); gambar(); return; }
    b = t.closest('[data-aksi]'); if (!b) return;
    if (b.hasAttribute('data-tutup-lembar') && b.closest('#lembar')) tutupLembar(); /* app-lemot-2des */
    var a = b.getAttribute('data-aksi');
    if (a === 'absen') { if (!navigator.onLine) { R.bunyi('gagal'); roti('Tidak ada internet. Nyalakan data / WiFi dulu.'); return; } R.getar('sedang'); try { sessionStorage.setItem('whlV2Tab', 'absen'); } catch (e) { /* */ } window.location.href = 'absen.html'; }
    else if (a === 'aktifAbsen') aktifAbsen();
    else if (/^lembur/.test(a || '') && lemburMati()) roti('Lembur belum dipakai di site ini.'); /* lembur-muratara-12des */
    else if (a === 'lembur') { if (window.WHL_LEMBUR) window.WHL_LEMBUR.bukaAju(ctxNota()); } /* v3.15: tanpa server lembur -> "Fitur lembur segera hadir" */
    else if (a === 'lemburAcc') { if (window.WHL_LEMBUR) window.WHL_LEMBUR.bukaAcc(ctxNota()); }
    else if (a === 'izin') { R.getar(); bukaWeb(K.ABSEN + '?mode=izin'); }
    else if (a === 'izinAjuCuti' && window.WHL_IZIN && window.WHL_IZIN.bukaCuti && window.WHL_IZIN.aktif()) { R.getar(); window.WHL_IZIN.bukaCuti(ctxIzin()); } /* cuti-1tahun-bukti-1des */
    else if (a === 'izinAju' || a === 'izinAjuCuti' || a === 'izinSaya' || a === 'izinAcc') { R.getar(); if (window.WHL_IZIN && window.WHL_IZIN.aktif()) window.WHL_IZIN.buka(ctxIzin(), a === 'izinAju' ? 'aju' : a === 'izinAcc' ? 'acc' : 'saya'); else bukaWeb(K.ABSEN + '?mode=izin'); } /* v3.19 */
    else if (a === 'lemburRiwayat') { R.getar(); if (window.WHL_IZIN) window.WHL_IZIN.bukaLembur(ctxIzin()); }
    else if (a === 'segar') { if (D.serverJam) { D.segarGagal = ''; D.menyegar = true; } else D = {}; gambar(); segarSemua(); } /* v3.9.2: segarkan tanpa menghapus data yang sedang tampil */
    else if (a === 'kpiUlang') { KPI = null; PROFIL = null; gambar(); muatProfil(true); }
    else if (a === 'tema') { var md = SN && b.getAttribute('data-mode'), baru = document.documentElement.getAttribute('data-tema') === 'gelap' ? 'terang' : 'gelap'; if (md) { SN.aturMode(md); baru = SN.tema(); } pasangTema(baru); Simpan.taruh(KUNCI_TEMA, baru); gambar(); }
    else if (a === 'suara') { R.aturSetel('suara', !R.setel.suara); pasangSuara(); gambar(); if (R.setel.suara) R.bunyi('notifikasi'); }
    else if (a === 'kotakHapus') { KOTAK = []; simpanKotak(); gambar(); aturTanda(); roti('Notifikasi dibersihkan.'); }
    else if (a === 'online') { var on2 = !window.WHL_ONLINE.tampil(); window.WHL_ONLINE.aturTampil(on2); gambar(); roti(on2 ? 'Status online kamu ditampilkan.' : 'Status online disembunyikan.'); }
    else if (a === 'bio') { if (SESI && SESI.bio) bioMatikan(); else bioAktifkan(); }
    else if (a === 'gantiSite') { R.getar(); gantiSite(); } /* pilih-site-appwhl-10des */
    else if (a === 'forumUlang') { forumCoba = 0; FORUM_ST = 'menyambung'; gambar(); API.Pusat.cekUlang(true).then(muatForum); }
    else if (a === 'cekRilis') { if (window.WHL_RILIS) window.WHL_RILIS.cekManual(roti); }
    else if (a === 'suaraKeras') {
      var kn = !suaraKeras(); R.aturSetel('keras', kn); var jb2 = window.AndroidDownloader; if (jb2 && jb2.aturSuaraKeras) try { jb2.aturSuaraKeras(kn); } catch (e) { /* */ }
      if (PUSH.token && SESI) API.Pusat.daftarPerangkat(SESI, PUSH.token, platformPush()).catch(function () { }); // server ikut pakai saluran keras/biasa
      gambar(); R.bunyi('notifikasi'); roti(kn ? 'Suara notifikasi keras dinyalakan.' : 'Suara notifikasi biasa.');
    }
    else if (a === 'ujiBunyi') { R.bunyi('pesanWhl'); R.getar('awas'); var jb3 = window.AndroidDownloader; if (jb3 && jb3.ujiBunyi) { try { jb3.ujiBunyi(); } catch (e) { /* */ } roti('Notifikasi uji dikirim ke HP ini.'); } else roti('Uji bunyi notifikasi hanya di app Android.'); }
    else if (a === 'pushUlang') { pasangPush(true); roti('Mengaktifkan notifikasi...'); }
    else if (a === 'pushSetelan') { try { window.AndroidDownloader.bukaSetelanNotif(); } catch (e) { roti('Buka Setelan HP > Aplikasi > WHL > Notifikasi.'); } }
    else if (a === 'pushTips') lembarTipsNotif();
    else if (a === 'notifTiket') { aturNotif(!NOTIF.tiket); gambar(); roti(NOTIF.tiket ? 'Notifikasi tiket dinyalakan.' : 'Notifikasi tiket dimatikan.'); }
    else if (a === 'ujiNotif') { var jb = jembatan(); if (jb) { jb.cekTiketSekarang(); roti('Memeriksa tiket di latar... notifikasi muncul kalau ada tiket baru.'); } }
    else if (a === 'getarSetel') { R.aturSetel('getar', !R.setel.getar); gambar(); if (R.setel.getar) R.getar('sukses'); }
    else if (a === 'gantiPin') { if (API.Pusat.asli()) gantiPin(); else bukaWeb(K.DASH + '?mode=pusat'); }
    else if (a === 'pasang') { if (window.WHL_PASANG) window.WHL_PASANG.tampil(); }
    else if (a === 'tutup') tutupLembar();
    else if (a === 'keluar') {
      R.tanya({ judul: 'Keluar dari akun?', ket: 'Kamu perlu nomor ID card dan PIN untuk masuk lagi di HP ini.', ya: 'Keluar', tidak: 'Batal', bahaya: true }).then(function (y) {
        if (!y) return; if (SESI && SESI.tokenAbm) API.Absen.keluar(SESI.tokenAbm);
        /* v3.6 (audit T5): HP ini berhenti menerima notifikasi akun ini (server + perangkat), kotak masuk & cache dibersihkan */
        if (SESI && PUSH.token && API.Pusat.punya('pusatLepasPerangkat')) API.Pusat.lepasPerangkat(SESI, PUSH.token).catch(function () { });
        try { if (webPesan) webPesan.deleteToken().catch(function () { }); } catch (e) { /* */ }
        KOTAK = []; simpanKotak(); Simpan.taruh('whlBanner', null); HI = null; /* tahap1-16nov: angka Hari ini dibuang */ if (window.WHL_DRIVER) window.WHL_DRIVER.lupakan(); /* v3.29 */
        bersihModul(); /* v3.43 (audit 20 Nov #5): pembersihan modul dipindah ke bersihModul(), juga dipanggil saat sesi habis */
        if (SESI) bioGugur(SESI.idProfil || SESI.idKetik); /* v3.9 */
        var habis = function () { keLogin(''); }; if (window.WHL_ONLINE) { var tunda = setTimeout(habis, 2500); window.WHL_ONLINE.berhenti().then(function () { clearTimeout(tunda); habis(); }); } else habis();
      });
    }
  });
  document.addEventListener('input', function (ev) {
    if (ev.target.id === 'cariUnit') { cariUnit = ev.target.value; gambar(); }
    if (ev.target.id === 'cariApp') { cariApp = ev.target.value; gambar(); }
    if (ev.target.id === 'cariBeranda' && ev.target.value.trim()) { cariApp = ev.target.value; keTab('apps'); var c = $('cariApp'); if (c) { c.focus(); try { c.setSelectionRange(cariApp.length, cariApp.length); } catch (e) { /* */ } } }
  });
  $('tMasuk').onclick = lanjut;
  pasangSiteLogin(); /* pilih-site-appwhl-10des */
  $('inId').addEventListener('keydown', function (e) { if (e.key === 'Enter') lanjut(); });
  $('inId').addEventListener('focusout', function () { this.value = this.value.trim().toUpperCase(); });
  Array.prototype.forEach.call(document.querySelectorAll('.versi'), function (e) { e.textContent = K.VERSI; });
  setInterval(jalanJam, 10000); jalanJam();
  /* bersih-bug-23des: kembali ke app. Data < 90 dtk & tidak ada tombol/isian yang disentuh sejak diambil -> tidak diminta lagi sekarang, dijadwalkan tepat di umur 90 dtk.
     Ada yang disentuh (mungkin mengubah data: tiket, absen, halaman web) -> selalu diambil lagi. Tarik-segarkan & notifikasi tidak lewat sini. */
  document.addEventListener('click', function (e) { var x = e.target; if (x && x.closest && !x.closest('.nav') && x.closest('button,a,input,select,textarea,label,[data-ke],[data-web],[data-aksi],.lapis,.tirai')) KETUK_T = Date.now(); }, true);
  function masihBaru(t) { var fk = document.activeElement; return !!t && !(fk && fk.tagName === 'IFRAME') /* sedang mengisi halaman web di dalam app = selalu ambil lagi */ && Date.now() - t < KEMBALI_MS && KETUK_T + 30000 < t; }
  function bolehSegar() { return !document.hidden && !!SESI && !(window.WHL_PANTAU && window.WHL_PANTAU.mode(SESI)); } /* peran-pantau-owner-28nov */
  function segarKembali() {
    clearTimeout(kembaliTunda); clearTimeout(absenTunda);
    var r0 = rkSegarT, a0 = absenT, sisa = function (x) { return Math.max(500, KEMBALI_MS - (Date.now() - x)); };
    if (!masihBaru(r0)) muatRingkasan(false);
    else kembaliTunda = setTimeout(function () { if (bolehSegar() && rkSegarT === r0) muatRingkasan(false); }, sisa(r0));
    if (!masihBaru(a0) || !ABSEN || !ABSEN.ok || hariTambangKe(a0) !== hariTambangKe(Date.now())) muatAbsen();
    else absenTunda = setTimeout(function () { if (bolehSegar() && absenT === a0) muatAbsen(); }, sisa(a0));
  }
  document.addEventListener('visibilitychange', function () { if (!bolehSegar() || sedangMuat) return; segarKembali(); setTimeout(pramuatMenu, 4000); }); /* percepat-app-16nov A5 */
  if (window.WHL_LAYAR) window.WHL_LAYAR.saatLama(function () { if (SESI && SESI.bio) { tutupLapisSemua(); keLogin('Sudah lebih dari ' + window.WHL_LAYAR.jam + ' jam tidak dibuka. Masuk lagi dengan ' + bioJudul() + '.'); } else kunciPin(); /* v3.34 akun PIN */ }); /* v3.33 layar.js */
  R.pasangTarik(function () { return !!SESI && !$('layarApp').classList.contains('sembunyi') && !$('tirai').classList.contains('buka') && !document.querySelector('.lapis'); }, segarSemua);

  /* Layar sukses penuh sesudah absen (halaman absen menitip hasilnya lalu kembali ke sini). */
  function tampilSuksesAbsen() {
    var h = null; try { h = JSON.parse(sessionStorage.getItem('whlV2Sukses') || 'null'); sessionStorage.removeItem('whlV2Sukses'); } catch (e) { h = null; }
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* */ }
    if (!h) return;
    R.sukses({ judul: (h.tipe || 'Absen') + ' tercatat', sub: (h.nama ? h.nama + ' · ' : '') + 'pukul ' + String(h.jam || '').replace(':', '.') + (h.status && h.status !== 'Tepat' ? ' · ' + h.status : ''),
      rinci: [['Jarak dari titik site', h.jarak != null ? h.jarak + ' m' : ''], ['Cocok wajah', h.wajah != null ? String(h.wajah) : ''], ['Lembur', h.lembur && !lemburMati() ? 'menunggu konfirmasi' : ''] /* lembur-muratara-12des */] }).then(function () { ABSEN = null; gambar(); Simpan.taruh(kunciAbsen(), null).then(muatAbsen, muatAbsen); }); /* percepat-app-16nov A2 */
  }

  /* ---------- mulai ---------- */
  function mulai() {
    if (SITE && !SITE.aktif() && !mulai.cekSite) { mulai.cekSite = 1; cekSiteAwal().then(mulai, mulai); return; } /* pilih-site-appwhl-10des: user lama = SERVO otomatis */
    /* app-lemot-2des (Bugi #14b): belum ada sesi di HP ini -> layar masuk langsung tampil, tidak menunggu pusatPing (maks 15 dtk). Tombol Lanjut tetap menunggu deteksi. */
    var det = API.Pusat.deteksi();
    Simpan.ambil(KUNCI_SESI).then(function (v) {
      var ada = false; try { var s0 = JSON.parse(v || 'null'); ada = !!(s0 && s0.user); } catch (e) { ada = false; }
      if (!ada) { try { var t0 = JSON.parse(sessionStorage.getItem(KUNCI_TERBUKA) || 'null'); ada = !!(t0 && t0.user); } catch (e) { /* */ } }
      if (!ada && window.WHL_LAYAR) { try { var t1 = window.WHL_LAYAR.ambilSesi(); ada = !!(t1 && t1.user); } catch (e) { /* */ } }
      if (!ada) { bukaSesi([v, null]); return; }
      det.then(function (x) { bukaSesi([v, x]); }, function () { bukaSesi([v, null]); });
    }, function () { det.then(function (x) { bukaSesi([null, x]); }); });
  }
  function bukaSesi(r) {
    {
      var s = null; try { s = JSON.parse(r[0] || 'null'); } catch (e) { s = null; }
      var pesan = ''; try { pesan = sessionStorage.getItem('whlV2Pesan') || ''; sessionStorage.removeItem('whlV2Pesan'); } catch (e) { /* */ }
      if (!s || !s.user) { var t0 = null; try { t0 = JSON.parse(sessionStorage.getItem(KUNCI_TERBUKA) || 'null'); } catch (e) { t0 = null; } if (t0 && t0.user) s = t0; }
      if ((!s || !s.user) && window.WHL_LAYAR) { var t1 = window.WHL_LAYAR.ambilSesi(); if (t1 && t1.user) s = t1; } /* v3.33 layar.js: akun biometrik, HP mematikan app di latar < 4 jam -> langsung masuk */
      if (SITE) pesan = pesan || SITE.ambilPesan(); /* pilih-site-appwhl-10des */
      if (!s || !s.user) { keLogin(pesan); return; }
      if (SITE && (s.site || 'SERVO') !== ((K.SITE && K.SITE.kode) || 'SERVO')) { keLogin('Masuk lagi ya.'); return; } /* pilih-site-appwhl-10des: sesi milik site lain tidak dipakai */
      if (s.user.peran === 'driver' && !driverSiap()) { /* v3.38: ping ulang dulu; sinyal lemah = pesan + Coba lagi (sesi tetap tersimpan) */
        var r2 = [JSON.stringify(s), r[1]];
        layar('layarLogin'); sibuk(true); $('pesanLogin').textContent = 'Menyambung ke server Pusat WHL...';
        pastikanDriver().then(function (st) { sibuk(false); $('pesanLogin').textContent = ''; if (st === 'siap') bukaSesi(r2); else if (st === 'tidak') keLogin(PESAN_DRIVER_TIDAK); else pesanSinyalCoba(function () { bukaSesi(r2); }); });
        return;
      }
      if (s.mode === 'tiruan' && r[1]) { keLogin('Pusat WHL sudah tersambung ke app. Masuk sekali lagi ya.'); return; }
      SESI = s;
      /* halaman absen menghapus token-nya sendiri kalau sesi absen habis -> samakan */
      var tokLokal = ''; try { tokLokal = localStorage.getItem(KUNCI_ABM) || ''; } catch (e) { /* */ }
      if (location.hash === '#keluar-absen') { SESI.tokenAbm = ''; SESI.abmPesan = pesan || 'Sesi absen habis.'; if (SESI.mode === 'tiruan') { keLogin(pesan || 'Sesi habis. Silakan masuk lagi.'); return; } }
      else if (SESI.tokenAbm && !tokLokal) { try { localStorage.setItem(KUNCI_ABM, SESI.tokenAbm); } catch (e) { /* */ } }
      var sukses = location.hash === '#sukses';
      if (!sukses && window.WHL_LAYAR && window.WHL_LAYAR.lama && window.WHL_LAYAR.lama() && kunciPin()) return; /* v3.34: dibuka lagi sesudah >= 4 jam -> PIN */
      simpanSesi(); mulaiApp(); if (sukses) { keTab('absen'); tampilSuksesAbsen(); }
    }
  }
  /* Kait uji (HANYA di server uji lokal, K.UJI): ?ujiMasuk=ID:PIN&tab=unit&tema=terang -> login otomatis ke server tiruan untuk potret layar. */
  if (K.UJI && /[?&]ujiMasuk=/.test(location.search)) {
    var q = {}; location.search.slice(1).split('&').forEach(function (p) { var i = p.indexOf('='); q[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1)); });
    if (q.tema) { temaUji = true; pasangTema(q.tema); }
    var ip = q.ujiMasuk.split(':'); if (q.tab) { try { sessionStorage.setItem('whlV2Tab', q.tab); } catch (e) { /* */ } }
    lewatiKenal = q.layar !== 'onboarding'; if (q.diam) R.paksaHemat(); if (q.suara === 'mati') R.aturSetel('suara', false);
    Simpan.taruh(KUNCI_SESI, null).then(function () { return Simpan.taruh('whlV2Kenal', null); }).then(function () {
      layar('layarLogin'); $('inId').value = ip[0];
      if (q.layar === 'login') return;
      if (q.layar === 'pin' || q.layar === 'pinSalah') { API.Pusat.deteksi().then(function () { R.mintaPin({ judul: 'Masukkan PIN', ket: 'PIN Pusat WHL kamu (4 angka)' }, function (p) { return cobaMasuk(ip[0], p); }); setTimeout(function () { var L = document.querySelector('.pinLapis'); (q.layar === 'pinSalah' ? ['1', '1', '1', '1'] : ['2', '5']).forEach(function (k) { L._tekan(k); }); }, 400); }); return; }
      if (q.layar === 'kerangka') { API.Pusat.ringkasan = function () { return new Promise(function () { }); }; API.Profil.ambil = function () { return new Promise(function () { }); }; }
      API.Pusat.deteksi().then(function () { return cobaMasuk(ip[0], ip[1]); }).then(function (salah) { if (salah) pesanLogin(salah);
        setTimeout(function () {
          if (!SESI) return;
          if (q.lembar === 'lapor') lembarLapor();
          if (q.layar === 'keluar') R.tanya({ judul: 'Keluar dari akun?', ket: 'Kamu perlu nomor ID card dan PIN untuk masuk lagi di HP ini.', ya: 'Keluar', tidak: 'Batal', bahaya: true });
          if (q.layar === 'ksn' || q.layar === 'ksnForm' || q.layar === 'k3') { setTimeout(function () { if (q.layar === 'k3') window.WHL_KSN.bukaK3(ctxKsn()); else { window.WHL_KSN.buka(ctxKsn()); if (q.layar === 'ksnForm') setTimeout(function () { window.WHL_KSN._form(); var L = document.querySelectorAll('.ksnLapis [data-butir][data-n="4"]'); if (L[0]) L[0].click(); var M = document.querySelector('.ksnLapis [data-butir="T2"][data-n="2"]'); if (M) M.click(); }, 500); } }, 1300); }
          if (/^forum/.test(q.layar)) { setTimeout(function () { var F = window.WHL_FORUM; F.buka(ctxForum()); var tunggu = function (f) { var i = setInterval(function () { if (F.siap()) { clearInterval(i); f(); } }, 200); };
            if (q.layar !== 'forum') tunggu(function () { F._uji.bukaRuang('umum'); setTimeout(function () {
              if (q.layar === 'forumKirim') F._uji.kirimTeks('Siap, dicek dari app WHL 👍 @Contoh Mekanik');
              if (q.layar === 'forumSuara') { F._uji.rekam(); setTimeout(function () { F._uji.henti(true); }, 2600); }
              if (q.layar === 'forumAksi') setTimeout(F._uji.aksi, 400);
            }, 1500); }); }, 900); }
          if (q.layar === 'notifTindak') setTimeout(function () { NOTIF.tiket = true; window.WHL_TINDAK('WHL 901'); }, 1200);
          if (/^rilis/.test(q.layar)) fetch(location.origin + '/api/uji?rilis=baru');
          if (q.layar === 'rilis') setTimeout(function () { window.WHL_RILIS.cekManual(roti); }, 1500);
          if (q.layar === 'rilisUnduh') setTimeout(function () { window.WHL_RILIS.cek(true).then(function (h) { if (!h.ada) return; window.WHL_RILIS.tawarkan(h.info); var t = document.querySelector('.rilisProg'); if (t) t.hidden = false; window.WHL_UNDUH('progres', '64'); }); }, 1500);
          if (q.layar === 'bannerDetail') setTimeout(function () { var c = document.createElement('canvas'); c.width = 1200; c.height = 600; var x = c.getContext('2d'); var gr = x.createLinearGradient(0, 0, 1200, 600); gr.addColorStop(0, '#0D2A55'); gr.addColorStop(1, '#1E88E5'); x.fillStyle = gr; x.fillRect(0, 0, 1200, 600); x.fillStyle = '#FFC857'; x.beginPath(); x.arc(1000, 170, 110, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 70px sans-serif'; x.fillText('BRIEFING SORE', 70, 290); x.font = '42px sans-serif'; x.fillText('13/11/2026 · Brief sore team', 70, 360);
            window.WHL_BANNER.pasang(ctxBanner()); window.WHL_BANNER.detail({ judul: 'Briefing sore 13/11/2026', sub: 'Brief sore team', gambar: c.toDataURL('image/jpeg', 0.8), mulai: '2026-11-13', isi: 'Pokok bahasan:\n- Unit storing KM 40 (WHL 902) dikawal mekanik malam\n- Wajib APD lengkap di area loading\n- Target ritase malam 120 rit\nCatatan: laporan kendala lewat Forum ruang Pengawas.', peserta: ['BUDI CONTOH SANTOSO', 'MEKANIK CONTOH', 'ANDI PENGAWAS', 'RINA HSE', 'DEDI FUELMAN'], oleh: 'REZA CONTOH', dibuat: '2026-11-13T09:30:00Z', tujuan: { jenis: 'forum', nilai: 'pengawas' } }); }, 1500);
          if (q.layar === 'bioLogin') { Simpan.taruh('whlBioDaftar', JSON.stringify([{ k: 'WHL09001', id: 'WHL-09001', nama: 'BUDI CONTOH SANTOSO', mode: 'prf' }])).then(function () { setTimeout(function () { keLogin(''); }, 600); }); }
          if (q.layar === 'bioTawar') setTimeout(function () { BIO = { ada: true, label: 'Face ID / Touch ID', jenis: 'web' }; R.tanya({ judul: 'Masuk pakai Face ID berikutnya?', ket: 'Tidak perlu ketik PIN tiap buka app. Yang memeriksa Face ID / Touch ID adalah HP kamu sendiri; data wajah / sidik jari tidak dikirim ke mana pun. Bisa dimatikan di Akun.', ya: 'Aktifkan', tidak: 'Nanti saja' }); }, 1500);
          if (q.layar === 'nota') setTimeout(function () { window.WHL_NOTA.buka(ctxNota(), q.notaTab || 'daftar'); }, 1500);
          if (q.layar === 'kelolaBanner') setTimeout(function () { var t0 = Date.now(), i = setInterval(function () { if (window.WHL_BANNER.admin() || Date.now() - t0 > 20000) { clearInterval(i); window.WHL_BANNER.pasang(ctxBanner()); window.WHL_BANNER.kelola(); setTimeout(function () { window.WHL_BANNER._uji.form(null); }, 2500); } }, 400); }, 800);
          if (q.layar === 'lainnya') setTimeout(lembarLainnya, 1500);
          if (q.layar === 'proyeksi') setTimeout(function () { var pq = document.querySelector('.proy'); if (pq) window.scrollTo(0, pq.getBoundingClientRect().top + window.scrollY - 90); }, 2200);
          if (q.layar === 'kotakIsi') setTimeout(function () { catatKotak('pengumuman', '📌 Pengumuman · Umum WHL', 'Briefing K3 besok jam 06.30 di POOL 108, semua pengawas hadir.', { jenis: 'forum', ruang: 'umum', pesan: 'contoh1' }); catatKotak('tiket', '🚨 Storing WHL 902', 'Ban lepas di KM 11 · belum ada mekanik', { jenis: 'tiket', l: 'WHL 902' }); catatKotak('sebut', '@ Andi menyebutmu', 'Andi: @Budi tolong cek unit 905 di KM 40', { jenis: 'forum', ruang: 'pengawas', pesan: 'contoh2' }); KOTAK[2].b = true; KOTAK[2].w -= 3 * 3600000; simpanKotak(); keTab('kotak'); }, 900);
          if (q.layar === 'pushTips') setTimeout(function () { keTab('akun'); setTimeout(lembarTipsNotif, 900); }, 600);
          if (q.layar === 'notifSetel') setTimeout(function () { NOTIF.tiket = true; keTab('akun'); setTimeout(function () { var x = document.querySelector('[data-aksi="notifTiket"]'); if (x) x.scrollIntoView(); }, 1500); }, 600);
          if (q.layar === 'skemaInfo') setTimeout(function () { var x = document.querySelector('#petaIsiApp .trk[data-info]'); if (x) x.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 200, clientY: 1300 })); }, 1600);
          if (q.layar === 'ksnKirim') { setTimeout(function () { window.WHL_KSN.buka(ctxKsn()); setTimeout(function () { window.WHL_KSN._form(); ['T1', 'T2', 'T3', 'T4', 'S1', 'S2'].forEach(function (id) { var b = document.querySelector('.ksnLapis [data-butir="' + id + '"][data-n="4"]'); if (b) b.click(); }); document.querySelector('.ksnLapis [data-k="kirim"]').click(); setTimeout(function () { var y = document.querySelector('.tirai.buka [data-j="1"]'); if (y) y.click(); }, 500); }, 500); }, 1300); }
          if (q.layar === 'tindak') { setTimeout(function () { if (TINDAK_SEKARANG[0]) lembarTindak(TINDAK_SEKARANG[0]); }, 1200); }
          if (q.layar === 'jelas') { setTimeout(function () { var i = 0; for (var n = 0; n < PENJELAS.length; n++) if (PENJELAS[n].jenis === 'kpi') { i = n; break; } if (PENJELAS[i]) lembarJelas(PENJELAS[i]); }, 1200); }
          if (q.layar === 'gantiPin') { gantiPin(); var urutan = (ip[1] + '1357' + '1357').split(''), i = 0; var ketik = function () { var L = document.querySelector('.pinLapis.tampil') || document.querySelector('.pinLapis'); if (L && i < urutan.length) { L._tekan(urutan[i++]); } if (i < urutan.length) setTimeout(ketik, i % 4 === 0 ? 600 : 60); }; setTimeout(ketik, 500); }
          if (q.layar === 'sukses') { try { sessionStorage.setItem('whlV2Sukses', JSON.stringify({ tipe: 'Masuk', jam: '06:54', nama: 'Budi', status: 'Tepat', jarak: 41, wajah: 0.31 })); } catch (e) { /* */ } keTab('absen'); tampilSuksesAbsen(); }
        }, 1500);
      });
    });
  } else mulai();
})();
