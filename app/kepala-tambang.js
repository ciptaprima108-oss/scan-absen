/* kepala-tambang-12des (Vanesa): latar kepala Beranda = truk Shacman WHL dimuat, siang/malam/hujan dari suasana.js. Hanya hiasan: aria-hidden, tidak menangkap sentuhan, tata letak tidak berubah.
 * Gambar diam dulu; video menyusul, disimpan sekali di HP (Cache whl-latar-2). Video gagal -> gambar diam; gambar gagal -> biru seperti dulu. */
(function () {
  'use strict';
  var KP = document.getElementById('kpl'), S = window.WHL_SUASANA, terlihat = true, P;
  if (!KP || !S || KP.querySelector('.kpTb')) return;
  var w = document.createElement('div'); w.className = 'kpTb'; w.setAttribute('aria-hidden', 'true'); KP.insertBefore(w, KP.firstChild);
  P = S.panggung(w, 'beranda', { terlihat: function () { return terlihat && !KP.classList.contains('ringkas') && !document.querySelector('body > .lapis.tampil'); }, siap: function (malam) { KP.classList.add('adaTb'); KP.classList.toggle('pagiTb', !malam); }, gagal: function () { KP.classList.remove('adaTb', 'pagiTb'); w.remove(); } });
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { terlihat = e[e.length - 1].isIntersecting; P.atur(); }, { threshold: .12 }).observe(KP);
  if (window.MutationObserver) { var rk = KP.classList.contains('ringkas'); new MutationObserver(function () { var r = KP.classList.contains('ringkas'); if (r !== rk) { rk = r; P.atur(); } }).observe(KP, { attributes: true, attributeFilter: ['class'] }); }
  document.addEventListener('transitionend', function (e) { var t = e.target; if (t.parentNode === document.body && t.classList && t.classList.contains('lapis')) P.atur(); }); /* menu terbuka di atas Beranda: video berhenti; ditutup: jalan lagi */
  window.WHL_KEPALA = { status: function () { var s = P.status(); s.gambar = s.gambar && KP.classList.contains('adaTb'); return s; } };
})();
