/* site-beku.js — dipakai juga di WHL App (pilih-site-appwhl-10des, salinan dari APK WHL multi-site beku-mtb-9des). Dimuat SESUDAH semua modul fitur, SEBELUM app.js.
 * Fitur yang ada di daftar SEMBUNYI / BEKU site aktif (sites.json) dimatikan di pintunya sendiri, jadi semua jalan masuk ikut hilang:
 * ikon Beranda, lembar Lainnya, kartu/banner Beranda, pengingat. Dicek SETIAP kali dipanggil (bukan sekali saat muat), jadi
 * sites.json baru langsung berlaku di gambar berikutnya. Site tanpa daftar (SERVO) = perilaku lama persis.
 *   jalan      Kondisi jalan (+ slide cuaca tidak lagi "Lihat kondisi jalan")
 *   hazard     Lapor / Validasi hazard
 *   poin       Poin WHL (ikon, tiket "Poin WHL saya", peringkat, nilai staf)
 *   kuis       Kuis safety (ikon, kartu "Kuis sesi ...", pengingat)
 *   kuesioner  Kuesioner rekan kerja / driver (ikon, kartu, banner "Kuesioner dibuka tanggal 25", gerbang wajib)
 *   nilai      ikon "Nilai saya" (app.js)          app:<nama>  kartu Aplikasi (app.js)          kartu:<topik>  kartu Ringkasan Beranda (app.js)
 */
(function () {
  'use strict';
  var S = window.WHL_SITE; if (!S || !S.mati) return;
  var mati = function (id) { try { return S.mati(id); } catch (e) { return false; } };
  function bungkus(obj, nama, id, nilaiMati) {
    if (!obj || typeof obj[nama] !== 'function') return;
    var asli = obj[nama];
    obj[nama] = function () { if (mati(id)) return typeof nilaiMati === 'function' ? nilaiMati.apply(this, arguments) : nilaiMati; return asli.apply(this, arguments); };
  }
  var W = window, salah = false, kosong = '', nol = function () { return []; };
  /* lembur-muratara-12des (Reza 12 Des: lembur di MURATARA "Disembunyikan"). SAKLAR PER SITE = sites.json site itu, "FITUR": { "LEMBUR": true } = tampil, false = sembunyi.
     Tidak ditulis: site di LEMBUR_BELUM sembunyi, site lain (SERVO) tampil. Dicek tiap dipanggil. Yang ditutup hanya layar: server dan data lembur tidak berubah. */
  var LEMBUR_BELUM = ['MTB'];
  S.lemburMati = function () { try { var s = S.aktif(); if (!s || s.kode === 'SERVO') return false; var f = (s.FITUR || {}).LEMBUR; return f === true ? false : f === false || LEMBUR_BELUM.indexOf(s.kode) >= 0; } catch (e) { return false; } };
  (function (P) { /* satu pintu: lembur.js, lemburfoto.js, lembursendiri.js, lemburtim.js, izin.js (riwayat) semuanya bertanya ke sini dulu */
    if (!P || !P.punya || !P.daftar) return; var punya = P.punya, daftar = P.daftar, ini = function (f) { return /^pusatLembur/.test(String(f)); };
    P.punya = function (f) { return ini(f) && S.lemburMati() ? false : punya.apply(P, arguments); };
    P.daftar = function () { var d = daftar.apply(P, arguments); return S.lemburMati() ? d.filter(function (f) { return !ini(f); }) : d; };
  })(window.WHL_API && window.WHL_API.Pusat);
  (function (X) { if (!X || !X.ringkas) return; var asli = X.ringkas; X.ringkas = function () { return S.lemburMati() ? { aktif: false, status: '', mulai: '', sampai: '', menunggu: 0, bolehAcc: false, label: '', st: '' } : asli.apply(X, arguments); }; })(window.WHL_LEMBUR);
  bungkus(W.WHL_JALAN, 'boleh', 'jalan', salah);
  bungkus(W.WHL_HAZARD, 'boleh', 'hazard', salah);
  bungkus(W.WHL_HAZARD, 'bolehValidasi', 'hazard', salah);
  bungkus(W.WHL_KUIS, 'aktif', 'kuis', salah);
  bungkus(W.WHL_KUIS, 'kartuHtml', 'kuis', kosong);
  bungkus(W.WHL_KUIS_STAF, 'boleh', 'kuis', salah);
  bungkus(W.WHL_KUIS_STAF, 'pra', 'kuis', salah);
  bungkus(W.WHL_KUIS_STAF, 'periksaPra', 'kuis', salah);
  bungkus(W.WHL_POIN, 'menu', 'poin', nol);
  bungkus(W.WHL_POIN, 'berandaHtml', 'poin', kosong);
  bungkus(W.WHL_POIN_STAF, 'boleh', 'poin', salah);
  bungkus(W.WHL_KSN, 'muat', 'kuesioner', function () { return Promise.resolve(null); });
  bungkus(W.WHL_KSD, 'boleh', 'kuesioner', salah);
  bungkus(W.WHL_KSD, 'menu', 'kuesioner', nol);
  bungkus(W.WHL_KSNW, 'mulai', 'kuesioner', undefined);
  bungkus(W.WHL_KSNW, 'staf', 'kuesioner', undefined);
  bungkus(W.WHL_KSNW, 'cek', 'kuesioner', undefined);
})();
