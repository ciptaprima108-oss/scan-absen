/* simpan-site.js — WHL App: PILIH SITE di layar depan (pilih-site-appwhl-10des, Andro 10 Des 2026).
 * WAJIB dimuat PALING AWAL di index.html & absen.html (sebelum konfig.js dan skrip lain yang menyentuh penyimpanan).
 *
 * Site yang dipilih disimpan POLOS di localStorage "whlAppSite" (milik HP, bukan milik site).
 *  - Belum pilih / SITE SERVO  = TIDAK ADA yang berubah: kunci penyimpanan tetap polos, sesi & data Servo yang sudah ada utuh
 *    (user Servo yang sudah login tidak ter-logout).
 *  - Site lain (mis. MTB)     = SEMUA kunci localStorage & sessionStorage halaman ini diberi awalan "site:<KODE>:" sehingga sesi,
 *    token absen, simpanan ringkasan, banner, kuis, dll. milik site itu terpisah total dari Servo (pindah site tidak mencampur data).
 *    Capacitor Preferences (APK) ikut lewat window.WHL_SIMPAN_KUNCI (dipakai api.js Simpan).
 * Kunci milik HP yang TIDAK diberi awalan: whlAppSite, whlAppSitesJson*, whlAppSitePesan, whlUji* (uji lokal).
 * Nama kunci sengaja BEDA dari PWA WHL multi-site (whl-site/app, satu origin github.io: whlSiteAktif/whlSitesJson dihapus di sana).
 */
(function () {
  'use strict';
  var KA = 'whlAppSite', BEBAS = /^(whlUji|whlAppSite$|whlAppSitesJson|whlAppSitePesan$)/;
  var SP, g, s, r, k, LS = null, SS = null;
  try { SP = Storage.prototype; g = SP.getItem; s = SP.setItem; r = SP.removeItem; k = SP.key; LS = window.localStorage; SS = window.sessionStorage; } catch (e) { /* mode privat dsb */ }
  function polos(st) {
    return {
      ambil: function (x) { try { return (st && g.call(st, x)) || ''; } catch (e) { return ''; } },
      taruh: function (x, v) { try { if (!st) return; if (v == null) r.call(st, x); else s.call(st, x, String(v)); } catch (e) { /* */ } }
    };
  }
  window.WHL_SIMPAN_POLOS = polos(LS);       /* akses kunci milik HP tanpa awalan */
  window.WHL_SIMPAN_POLOS_SESI = polos(SS);
  var kode = String(window.WHL_SIMPAN_POLOS.ambil(KA) || '').toUpperCase();
  if (!/^[A-Z0-9]{2,12}$/.test(kode)) kode = '';
  window.WHL_SITE_KODE = kode;                /* '' = belum pernah memilih site di HP ini */
  window.WHL_SIMPAN_KUNCI = function (x) { return x; };
  if (!kode || kode === 'SERVO' || !SP) return; /* SERVO / belum pilih: perilaku lama persis */

  var P = 'site:' + kode + ':';
  var pk = function (x) { x = String(x); return BEBAS.test(x) ? x : P + x; };
  window.WHL_SIMPAN_KUNCI = pk;
  window.WHL_SIMPAN_AWALAN = P;
  var c = SP.clear, dLen = Object.getOwnPropertyDescriptor(SP, 'length');
  function dibungkus(st) { return st === LS || st === SS; }
  function milik(st) { var L = [], n = dLen.get.call(st); for (var i = 0; i < n; i++) { var x = k.call(st, i); if (x != null && x.indexOf(P) === 0) L.push(x.slice(P.length)); } return L; }
  try {
    SP.getItem = function (x) { return dibungkus(this) ? g.call(this, pk(x)) : g.apply(this, arguments); };
    SP.setItem = function (x, v) { return dibungkus(this) ? s.call(this, pk(x), v) : s.apply(this, arguments); };
    SP.removeItem = function (x) { return dibungkus(this) ? r.call(this, pk(x)) : r.apply(this, arguments); };
    SP.key = function (i) { if (!dibungkus(this)) return k.apply(this, arguments); var L = milik(this); return i >= 0 && i < L.length ? L[i] : null; };
    SP.clear = function () { if (!dibungkus(this)) return c.apply(this, arguments); var self = this; milik(this).forEach(function (x) { r.call(self, P + x); }); };
    if (dLen && dLen.configurable) Object.defineProperty(SP, 'length', { configurable: true, enumerable: dLen.enumerable, get: function () { return dibungkus(this) ? milik(this).length : dLen.get.call(this); } });
  } catch (e) { /* */ }
})();
