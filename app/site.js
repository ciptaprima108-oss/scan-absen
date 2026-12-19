/* site.js — WHL App: PILIH SITE di layar depan (pilih-site-appwhl-10des, Andro 10 Des 2026).
 * Dimuat SESUDAH simpan-site.js + konfig.js + sites-bawaan.js, SEBELUM api.js / app.js.
 *  - Daftar site dibaca dari sites.json ONLINE (repo Pages whl-site, alamat tetap). Simpanan HP dipakai saat offline; salinan bawaan
 *    (sites-bawaan.js) dipakai kalau belum pernah terbaca. Nama site, alamat server, SEMBUNYI/BEKU dan MENU per site = dari sites.json.
 *  - SITE SERVO: alamat server TETAP dari konfig.js (tidak pernah diambil dari sites.json) dan semua menu lama tetap -> user Servo tidak
 *    melihat perubahan. Site lain: DASH/ABSEN/INPUTDO/GASPOL milik site itu ditulis ke WHL_KONFIG sehingga semua modul memanggil server site itu.
 *  - Pindah site = whlAppSite diganti lalu halaman dimuat ulang (penyimpanan per site dipasang simpan-site.js saat halaman dimuat).
 */
(function () {
  'use strict';
  var K = window.WHL_KONFIG || (window.WHL_KONFIG = {});
  var BAWAAN = window.WHL_SITES_BAWAAN || { sites: [] };
  var URL_SITES = 'https:' + '/' + '/ciptaprima108-oss.github.io/whl-site/sites.json';
  var POLOS = window.WHL_SIMPAN_POLOS || { ambil: function () { return ''; }, taruh: function () { } };
  var POLOS_SESI = window.WHL_SIMPAN_POLOS_SESI || POLOS;
  var KA = 'whlAppSite', KD = 'whlAppSitesJson', KP = 'whlAppSitePesan';
  var DIMUAT = window.WHL_SITE_KODE || ''; /* kode site saat halaman ini dimuat ('' = belum pilih) */

  function sah(u) { return typeof u === 'string' && /^https?:\/\/[^\s"<>]+$/.test(u) && !/ISI_/.test(u); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function awalan(kode) { return kode && kode !== 'SERVO' ? kode : ''; } /* SERVO & belum pilih = penyimpanan polos yang sama */

  /* ---------- daftar site ---------- */
  function rapikan(d) {
    if (!d || !Array.isArray(d.sites)) return null;
    var L = d.sites.filter(function (s) { return s && /^[A-Z0-9]{2,12}$/.test(String(s.kode || '')) && s.nama && typeof s.DASH === 'string'; });
    return L.length ? { sites: L } : null;
  }
  function muatDaftar() {
    if (K.UJI) { try { var u = rapikan(JSON.parse(POLOS.ambil('whlUjiSites') || 'null')); if (u) { u.uji = true; return u; } } catch (e) { /* */ } }
    try { var s = rapikan(JSON.parse(POLOS.ambil(KD) || 'null')); if (s) return s; } catch (e) { /* */ }
    return rapikan(BAWAAN) || { sites: [] };
  }
  var DAFTAR = muatDaftar();
  function cari(kode) { return DAFTAR.sites.filter(function (s) { return s.kode === kode; })[0] || null; }
  /* site yang bisa dipilih: SERVO selalu (alamatnya dari konfig.js), site lain hanya kalau alamat DASH sudah diisi */
  function siap() { return DAFTAR.sites.filter(function (s) { return s.kode === 'SERVO' || sah(s.DASH); }); }

  var AKTIF = DIMUAT ? cari(DIMUAT) : null;
  if (DIMUAT === 'SERVO' && !AKTIF) AKTIF = { kode: 'SERVO', nama: 'SITE SERVO', label: 'SERVO' };
  function lain() { return !!(AKTIF && AKTIF.kode !== 'SERVO'); }
  function terapkan(s) {
    if (!s) return;
    if (!K.SERVO_ASAL) K.SERVO_ASAL = { INPUTDO: K.INPUTDO || '', DASH: K.DASH || '' }; /* profil-site-driver-19des: alamat SERVO (konfig.js) disimpan sebelum ditimpa alamat site lain */
    if (s.kode !== 'SERVO') ['DASH', 'ABSEN', 'INPUTDO', 'GASPOL'].forEach(function (k) { K[k] = sah(s[k]) ? s[k] : ''; });
    K.SITE = { kode: s.kode, nama: s.nama, label: s.label || s.nama, warna: s.warna || '' };
  }
  terapkan(AKTIF);

  /* sites.json online dibaca di belakang (maks 1x / 30 mnt). Atur menu (SEMBUNYI/BEKU/APP/MENU) baru -> event whlSiteAturBerubah. */
  function segarkan(paksa) {
    if (DAFTAR.uji || !window.fetch) return Promise.resolve(false);
    var t = Number(POLOS.ambil(KD + 'T')) || 0; if (!paksa && Date.now() - t < 30 * 60000) return Promise.resolve(false);
    return fetch(URL_SITES + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (d) {
      var x = rapikan(d); if (!x) return false;
      POLOS.taruh(KD, JSON.stringify(d)); POLOS.taruh(KD + 'T', String(Date.now()));
      var atur = function (s) { return s ? JSON.stringify([s.nama, s.label, s.SEMBUNYI || [], s.BEKU || [], s.APP || {}, s.MENU || [], s.FITUR || {}]) : ''; };
      var lama = atur(AKTIF), alamatLama = AKTIF ? JSON.stringify([AKTIF.DASH, AKTIF.ABSEN, AKTIF.INPUTDO, AKTIF.GASPOL]) : '';
      DAFTAR = x; var baru = AKTIF ? cari(AKTIF.kode) : null;
      if (baru) {
        AKTIF = baru; if (JSON.stringify([baru.DASH, baru.ABSEN, baru.INPUTDO, baru.GASPOL]) !== alamatLama || K.SITE.nama !== baru.nama) terapkan(baru);
        if (atur(baru) !== lama) { try { window.dispatchEvent(new Event('whlSiteAturBerubah')); } catch (e) { /* */ } }
      }
      return true;
    }).catch(function () { return false; });
  }
  setTimeout(function () { segarkan(false); }, 2500);

  /* Pilih / ganti site. -> true kalau halaman dimuat ulang (penyimpanan site lain), false kalau langsung berlaku (tanpa muat ulang). */
  function pakai(kode, pesan) {
    var s = cari(kode) || (kode === 'SERVO' ? { kode: 'SERVO', nama: 'SITE SERVO', label: 'SERVO' } : null); if (!s) return false;
    POLOS.taruh(KA, kode);
    if (pesan) POLOS_SESI.taruh(KP, pesan);
    if (awalan(kode) !== awalan(DIMUAT)) { location.reload(); return true; }
    AKTIF = s; DIMUAT = kode; window.WHL_SITE_KODE = kode; terapkan(s); return false;
  }
  function ambilPesan() { var p = POLOS_SESI.ambil(KP); if (p) POLOS_SESI.taruh(KP, null); return p; }

  /* ---------- lembar pilih site (gaya lembar tanya WHL; dipakai dari menu Akun) ---------- */
  function tombolSite(s, aktif) {
    var T = window.WHL_SITE_TEMA; if (T) { var W = T.warna(s); return '<button type="button" class="app sitePilih sitePrem' + (aktif ? ' aktif' : '') + '" data-site="' + esc(s.kode) + '" style="--sw:' + esc(W.utama) + ';--swt:' + esc(T.rgba(W.utama, 0.14)) + '">' + T.logo(s, 52) + '<span class="tx"><b>' + esc(s.nama) + '</b><small>' + (aktif ? 'Sedang dibuka' : esc(s.wilayah || 'PT. Whale Holder Logistic')) + '</small></span>' + (aktif ? '<span class="siteCek">✓ Aktif</span>' : '<span class="siteMasuk" aria-hidden="true">›</span>') + '</button>'; } /* tombol-site-beranda-11des */
    return '<button type="button" class="app sitePilih" data-site="' + esc(s.kode) + '"><span class="ik" style="padding:0;overflow:hidden"><span style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;border-radius:inherit;background:' + esc(s.warna || '#1565C0') + ';color:#fff;font-weight:900;font-size:12px;letter-spacing:.3px">' + esc(s.kode) + '</span></span><span class="tx"><b>' + esc(s.nama) + '</b><small>' + (aktif ? 'Sedang dibuka' : 'PT. Whale Holder Logistic') + '</small></span>' + (aktif ? '<span class="chip">Aktif</span>' : '') + '</button>';
  }
  /* akses-site-11des: site yang boleh dibuka USER INI (dari login: user.sites). Layar depan sebelum login tetap menampilkan semua site. */
  var KB = 'whlAppSiteBoleh', BOLEH = null;
  try { var b0 = JSON.parse(POLOS.ambil(KB) || 'null'); if (b0 && Array.isArray(b0.s) && b0.s.length) BOLEH = b0.s; } catch (e) { /* */ }
  function aturBoleh(L) { if (!Array.isArray(L) || !L.length) return; L = L.filter(function (k) { return /^[A-Z0-9]{2,12}$/.test(String(k)); }); if (!L.length || JSON.stringify(L) === JSON.stringify(BOLEH)) return; BOLEH = L; POLOS.taruh(KB, JSON.stringify({ s: L, t: Date.now() })); }
  function siapSaya() { return siap().filter(function (s) { return !BOLEH || BOLEH.indexOf(s.kode) >= 0 || (AKTIF && AKTIF.kode === s.kode); }); }
  function daftarHtml(tandai, saya) { return (saya ? siapSaya() : siap()).map(function (s) { return tombolSite(s, tandai && AKTIF && AKTIF.kode === s.kode); }).join(''); }
  function pilih(o) {
    o = o || {};
    return new Promise(function (selesai) {
      var d = document.createElement('div'); d.className = 'tirai buka siteTirai'; d.style.zIndex = '2147483000';
      d.innerHTML = '<div class="lembar"><div class="pegangan"></div>' + (window.WHL_3D && WHL_3D.puncak ? WHL_3D.puncak({ label: AKTIF ? 'Sedang di ' + AKTIF.nama : 'PT. Whale Holder Logistic', angkaHtml: esc(o.judul || 'Pilih site'), teks: 1, ketHtml: esc(o.ket || 'Mau buka site yang mana?'), gambar: 'lokasi' }) : '<h3>' + esc(o.judul || 'Pilih site') + '</h3><div class="kecil" style="margin:4px 0 14px;font-size:14px">' + esc(o.ket || 'Mau buka site yang mana?') + '</div>') /* w3d-site */
        + daftarHtml(true, o.saya) + (o.kelola ? '<button type="button" class="tKecil" data-site="__akses" style="width:100%;margin-top:10px">👥 Atur akses site karyawan</button>' : '') /* akses-site-11des */ + '<button type="button" class="tKecil" data-site="" style="width:100%;margin-top:6px">Batal</button></div>';
      document.body.appendChild(d);
      try { window.WHL_RASA.bunyi('sheet'); } catch (e) { /* */ }
      d.addEventListener('click', function (ev) { var b = ev.target.closest('[data-site]'); if (!b && ev.target !== d) return; d.remove(); selesai(b ? b.getAttribute('data-site') : ''); });
    });
  }

  /* ---------- satu-app-whl-12des: MODE KIOS GASPOL (pindahan APK WHL Site). Hanya site yang punya GASPOL di sites.json & bukan SERVO (sekarang: MURATARA).
     Halaman GASPOL-nya sendiri tetap di repo whl-site/gaspol-mtb, tidak diubah. Pilihan kios milik HP: localStorage polos "whlAppKios". ---------- */
  var KIOS = 'whlAppKios', kiosEl = null;
  function adaKios() { return lain() && sah(AKTIF.GASPOL); }
  function bukaKios() {
    if (!adaKios()) return false;
    tutupKios(true); POLOS.taruh(KIOS, AKTIF.kode);
    var d = document.createElement('div'); d.className = 'kiosGaspol';
    d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483600;background:#0b131c;display:flex;flex-direction:column');
    d.innerHTML = '<iframe title="GASPOL ' + esc(AKTIF.nama) + '" allow="camera; microphone; geolocation; fullscreen; clipboard-write" style="flex:1;border:0;width:100%;background:#0b131c"></iframe>'
      + '<button type="button" class="kiosKeluar" aria-label="Keluar mode kios (tahan 3 detik)" style="position:absolute;right:6px;bottom:calc(6px + env(safe-area-inset-bottom));width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:rgba(255,255,255,.35);font-size:16px">✕</button>'
      + '<div class="kiosPesan" style="position:absolute;left:50%;bottom:calc(50px + env(safe-area-inset-bottom));transform:translateX(-50%);background:rgba(0,0,0,.75);color:#fff;padding:8px 14px;border-radius:12px;font:600 13px system-ui;display:none">Tahan 3 detik untuk keluar mode kios</div>';
    d.querySelector('iframe').src = AKTIF.GASPOL;
    var tb = d.querySelector('.kiosKeluar'), ps = d.querySelector('.kiosPesan'), t = null;
    var henti = function () { clearTimeout(t); setTimeout(function () { ps.style.display = 'none'; }, 900); };
    tb.addEventListener('pointerdown', function (ev) { ev.preventDefault(); clearTimeout(t); ps.style.display = 'block'; t = setTimeout(function () { tutupKios(); }, 3000); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { tb.addEventListener(n, henti); });
    document.body.appendChild(d); kiosEl = d;
    try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () { }); } catch (e) { /* */ }
    return true;
  }
  function tutupKios(diam) {
    if (!diam) POLOS.taruh(KIOS, null);
    if (kiosEl) { kiosEl.remove(); kiosEl = null; try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () { }); } catch (e) { /* */ } }
  }
  /* tablet yang terakhir dalam mode kios -> langsung GASPOL saat app dinyalakan (hanya index.html, hanya di site yang sama) */
  function kiosOtomatis() { if (document.getElementById('layarLogin') && adaKios() && POLOS.ambil(KIOS) === AKTIF.kode) bukaKios(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kiosOtomatis); else setTimeout(kiosOtomatis, 0);

  window.WHL_SITE = {
    URL_SITES: URL_SITES,
    adaKios: adaKios, bukaKios: bukaKios, tutupKios: tutupKios, kios: function () { return !!kiosEl; }, /* satu-app-whl-12des */
    aktif: function () { return AKTIF; }, cari: cari, siap: siap, lain: lain, segarkan: segarkan, pakai: pakai, ambilPesan: ambilPesan, pilih: pilih, daftarHtml: daftarHtml,
    banyak: function () { return siap().length > 1; },
    banyakSaya: function () { return siapSaya().length > 1; }, aturBoleh: aturBoleh, boleh: function () { return BOLEH; }, /* akses-site-11des */
    fitur: function (k) { var f = lain() && AKTIF.FITUR; return !f || f[k] !== false; },
    /* sites.json per site "SEMBUNYI" (dihapus dari site itu) & "BEKU" (dibekukan sementara). Dua-duanya membuat menu/kartu/banner TIDAK tampil.
       id: jalan, hazard, poin, kuis, kuesioner, nilai, app:<nama kartu Aplikasi>, kartu:<topik Beranda> */
    mati: function (id) { if (!AKTIF || !id) return false; var L = [].concat(Array.isArray(AKTIF.SEMBUNYI) ? AKTIF.SEMBUNYI : [], Array.isArray(AKTIF.BEKU) ? AKTIF.BEKU : []); return L.indexOf(String(id)) >= 0; },
    app: function (k) { var a = AKTIF && AKTIF.APP; return a && sah(a[k]) ? a[k] : ''; },
    menu: function () { return lain() && Array.isArray(AKTIF.MENU) ? AKTIF.MENU : []; }
  };
})();
