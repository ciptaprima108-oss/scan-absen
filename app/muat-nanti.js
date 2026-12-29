/* WHL App — MUAT NANTI (app-lemot-2des, Vanesa 2 Des 2026; Bugi audit-app-whl-1des #7 "lazy load modul khusus").
 * Modul besar yang cuma dipakai segelintir orang TIDAK lagi dimuat & dijalankan saat app dibuka:
 *   Pos Kontrol (poskontrol + ban + setara), Data karyawan (+ idcard editor + sidik), Katalog unit, Kelola user,
 *   Asisten Fanza (+ laporan direksi), pustaka export lembur.
 * Teks <script> modul itu dipindah apa adanya ke <template id="muatNanti"> di index.html (tidak dijalankan browser; ?v= tetap ikut buat-pwa).
 * Untuk tiap modul dipasang PENGGANTI window.WHL_X yang kecil:
 *   boleh(S)  driver -> false (semua modul ini memang bukan untuk driver, tanpa memuat apa pun).
 *             staf  -> jawaban modul ASLI terakhir untuk orang ini (disimpan di HP). Belum pernah tahu = false dulu, modul dimuat
 *                      diam-diam saat HP senggang, lalu Beranda digambar ulang kalau ternyata boleh. Jawaban dicek ulang (saat senggang)
 *                      kalau versi app / peran / hak Pos Kontrol berubah atau sudah > 3 hari.
 *             Yang boleh: modul dimuat saat senggang sesudah Beranda tampil -> ketuk menu tetap instan.
 *   buka(...) / fungsi lain: modul dimuat dulu, lalu fungsi ASLI dipanggil dengan argumen yang sama.
 *   kartuHtml -> '' sambil memuat (Beranda digambar ulang sesudah termuat), kembali -> false, lupakan -> tidak ada data.
 * Modul asli menimpa window.WHL_X sendiri saat termuat, jadi kode lain langsung memakai yang asli (pengganti tidak dipakai lagi).
 * PENTING untuk paket berikutnya: kalau syarat boleh() modul berubah, TIDAK perlu ubah file ini (jawaban selalu dari modul asli).
 *   Modul baru yang mau dimuat belakangan: tambah ke MODUL di bawah + pindahkan <script>-nya ke <template id="muatNanti">.
 */
(function () {
  'use strict';
  var K = window.WHL_KONFIG || {}, API = window.WHL_API;
  var KUNCI = 'whlHakModul', UMUR = 3 * 864e5;
  /* generator-langsung-app-29des: syarat SAMA dengan boleh() di generator.js (server tetap memeriksa ulang) */
  function hakGenerator(S) {
    try { if (window.WHL_SITE && window.WHL_SITE.mati && window.WHL_SITE.mati('app:Generator Laporan')) return false; } catch (e) { /* */ }
    var A = (S && S.user && S.user.apps) || []; return A.indexOf('*') >= 0 || A.indexOf('generator') >= 0;
  }
  /* nama global -> berkas (urutan = urutan lama di index.html) + fungsi yang dipanggil kode lain */
  var MODUL = {
    WHL_PK: { berkas: ['poskontrol.js', 'poskontrol-banmudah.js', 'poskontrol-ban.js', 'poskontrol-setara.js', 'poskontrol-banrevisi.js', 'poskontrol-kws.js', 'poskontrol-p2h.js', 'poskontrol-laporan.js'], fn: ['buka', 'urlLama'] }, /* pk-laporan-harian-27des */ /* p2h-balik-menu-27des: 3 berkas ini dulu tidak pernah dimuat */
    WHL_KARYAWAN: { berkas: ['idcard.js', 'rekening-driver.js', 'karyawan-form.js', 'karyawan.js', 'sidik-karyawan.js'], fn: ['buka'] },
    WHL_KATALOG: { berkas: ['katalog.js'], fn: ['buka'] },
    WHL_KU: { berkas: ['kelola-user.js'], fn: ['buka'] },
    WHL_ASISTEN: { berkas: ['laporan-direksi.js', 'asisten.js'], fn: ['buka', 'muat', 'muatAcc', 'milik'], kartu: true },
    WHL_GENERATOR: { berkas: ['generator.js'], fn: ['buka'], cepat: hakGenerator }, /* bersih-bug-23des */ /* generator-langsung-app-29des: hak dijawab langsung, dulu ketukan pertama jatuh ke halaman web */
    WHL_SLIPBACA: { berkas: ['lib/slip-baca.js'], tanpaPengganti: true }, WHL_SLIPBERKAS: { berkas: ['lib/slip-berkas.js'], tanpaPengganti: true }, WHL_SLIPPDF: { berkas: ['lib/kop-whl-jpg.js', 'lib/slip-pdf.js'], tanpaPengganti: true }, /* slip-gaji-staf-24des */
    WHL_LEX: { berkas: ['lib/lembur-ekspor.js'], tanpaPengganti: true }
  };
  var JANJI = {}, JADWAL = {}, SESI_AKHIR = {}, PERBARUI = [];

  /* ---------- alamat berkas dari <template id="muatNanti"> (di PWA ?v= = sidik isi berkas) ---------- */
  var ALAMAT = null;
  function alamat(f) {
    if (!ALAMAT) {
      ALAMAT = {};
      try {
        var t = document.getElementById('muatNanti'), isi = t && (t.content || t);
        Array.prototype.forEach.call(isi ? isi.querySelectorAll('script[src]') : [], function (s) { var a = s.getAttribute('src'); ALAMAT[a.split('?')[0]] = a; });
      } catch (e) { /* tanpa template: pakai versi app */ }
    }
    return ALAMAT[f] || (f + '?v=' + encodeURIComponent(K.VERSI || '1'));
  }
  function asli(nama) { var m = window[nama]; return m && !m._nanti ? m : null; }
  function satuBerkas(f) {
    return new Promise(function (ok, gagal) {
      var s = document.createElement('script'); s.src = alamat(f); s.async = false; s.setAttribute('data-nanti', f);
      s.onload = function () { ok(); };
      s.onerror = function () { try { s.remove(); } catch (e) { /* */ } gagal(new Error('Berkas ' + f + ' gagal dimuat. Cek internet lalu coba lagi.')); };
      document.body.appendChild(s);
    });
  }
  /** -> Promise<modul asli>. Dipakai bersama; gagal = boleh dicoba lagi. */
  function muat(nama) {
    var M = MODUL[nama]; if (!M) return Promise.reject(new Error('Modul tidak dikenal: ' + nama));
    if (asli(nama)) return Promise.resolve(asli(nama));
    if (JANJI[nama]) return JANJI[nama];
    var p = M.berkas.reduce(function (pr, f) { return pr.then(function () { return document.querySelector('script[data-nanti="' + f + '"]') ? null : satuBerkas(f); }); }, Promise.resolve());
    JANJI[nama] = p.then(function () {
      var m = asli(nama); if (!m) throw new Error('Modul ' + nama + ' belum siap.');
      return m;
    }).catch(function (e) { JANJI[nama] = null; throw e; });
    return JANJI[nama];
  }

  /* ---------- ingatan hak per orang (localStorage, hanya ya/tidak; tidak ada data pribadi) ---------- */
  function baca() { try { var o = JSON.parse(localStorage.getItem(KUNCI) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function tulis(o) { try { localStorage.setItem(KUNCI, JSON.stringify(o)); } catch (e) { /* mode privat: tetap jalan, cuma dicek ulang */ } }
  function siapa(S) { var u = S.user; return String(S.idProfil || S.idKetik || u.nrp || u.id || '').toUpperCase(); }
  function tanda(S) { var u = S.user; return [K.VERSI || '', u.peran || '', u.pk ? JSON.stringify(u.pk) : ''].join('|'); }
  function dikenal() { try { return !!(API && API.Pusat && API.Pusat.dikenal && API.Pusat.dikenal()); } catch (e) { return false; } }
  function senggang(fn) { if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 4000 }); else setTimeout(fn, 1200); }
  function perbarui() { PERBARUI.forEach(function (f) { try { f(); } catch (e) { /* */ } }); }

  /** muat diam-diam saat senggang, lalu simpan jawaban boleh() ASLI; gambar ulang Beranda kalau jawabannya beda dengan yang tampil. */
  function jadwal(nama, tampil) {
    if (JADWAL[nama]) return; JADWAL[nama] = true;
    senggang(function () {
      setTimeout(function () {
        muat(nama).then(function (m) {
          var S = SESI_AKHIR[nama], b = null;
          if (S && S.user && typeof m.boleh === 'function') {
            try { b = !!m.boleh(S); } catch (e) { b = null; }
            if (b !== null && dikenal()) { var o = baca(); o[nama + '|' + siapa(S)] = { b: b, s: tanda(S), t: Date.now() }; tulis(o); }
          }
          if (b !== tampil || MODUL[nama].kartu) perbarui();
        }, function () { JADWAL[nama] = false; /* sinyal: dicoba lagi lain kali Beranda digambar */ });
      }, 300);
    });
  }
  function boleh(nama, S) {
    var m = asli(nama); if (m) return m.boleh(S);
    var u = S && S.user; if (!u || u.peran === 'driver') return false;
    if (MODUL[nama].cepat) return MODUL[nama].cepat(S);
    SESI_AKHIR[nama] = S;
    var x = baca()[nama + '|' + siapa(S)];
    if (x && typeof x.b === 'boolean') {
      if (x.b || x.s !== tanda(S) || Date.now() - (x.t || 0) > UMUR) jadwal(nama, x.b); /* boleh -> siapkan; berubah/kedaluwarsa -> cek ulang */
      return x.b;
    }
    jadwal(nama, false); return false;
  }
  function lewat(nama, fn) {
    return function () {
      var a = arguments, c = a[0], t = setTimeout(function () { if (c && c.roti) c.roti('Memuat menu…'); }, 500);
      return muat(nama).then(function (m) { clearTimeout(t); return typeof m[fn] === 'function' ? m[fn].apply(m, a) : undefined; },
        function (e) { clearTimeout(t); if (c && c.roti) c.roti((e && e.message) || 'Menu gagal dimuat. Cek internet lalu coba lagi.'); });
    };
  }
  Object.keys(MODUL).forEach(function (nama) {
    var M = MODUL[nama]; if (M.tanpaPengganti || window[nama]) return;
    var p = { _nanti: true, boleh: function (S) { return boleh(nama, S); }, kembali: function () { return false; }, lupakan: function () { /* belum termuat = belum ada data */ } };
    (M.fn || []).forEach(function (f) { p[f] = lewat(nama, f); });
    if (M.kartu) p.kartuHtml = function () { return ''; }; /* boleh() sudah menjadwalkan muat; Beranda digambar ulang sesudah termuat */
    window[nama] = p;
  });
  window.WHL_MUAT_NANTI = { muat: muat, termuat: function (nama) { return !!asli(nama); }, saatTermuat: function (f) { if (typeof f === 'function') PERBARUI.push(f); },
    _uji: { MODUL: MODUL, alamat: alamat, baca: baca, tanda: tanda, reset: function () { JANJI = {}; JADWAL = {}; ALAMAT = null; } } };
})();
