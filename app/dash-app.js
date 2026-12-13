/* WHL App — 📊 DASHBOARD WHL VERSI APP (dashboard-app-native-11des, Vanesa 11 Des 2026).
 * Reza: "kenapa aku cek dashboard nya jg masih lari ke google script" -> "Buat versi app".
 * Kartu Dashboard WHL / Dashboard Produksi (alamat K.DASH tanpa ?mode) sekarang membuka layar ini DI DALAM app, bukan halaman Apps Script.
 * Tahap 1 (paling sering dilihat): ringkasan unit jalan / BD / standby / siap, ritase & tonase hari tambang (06.00-06.00) + s/d hari ini,
 *   rit GPS live (SERVO), daftar unit + status. Bagian berat lain (ban, perawatan, P2H, breakdown, Sub Con, tahunan, agenda, peta GPS)
 *   = tombol "Buka versi lengkap" (halaman web lama, seperti sebelumnya).
 * Server = DASHBOARD site aktif (WHL_KONFIG.DASH; SERVO dari konfig.js, MURATARA dari sites.json) lewat api pusat:
 *   pusatDashApp [token, 'ringkas', ''|'paksa'] (DashApp.gs). Server belum punya fungsi itu -> boleh() false -> halaman web seperti dulu.
 * Site hanya Tronton (MURATARA - BAYUNG, Reza 11 Des: "di muaratara tidak ada trintin bro, hanya tronton"): tidak ada label/saringan Trintin.
 * dashboard-app-rombak-12des (Vanesa 12 Des; Reza: "jelek bangeett yg di app tapilannya"): satu angka ritase besar yang selalu berarti,
 *   status unit berbahasa biasa, ikon 3D, halaman dalam (unit, rute, ban, oli, riwayat rusak, Sub Con, tanggal). Tonase kosong TIDAK ditulis 0.
 *   Ubin bagian baru muncul hanya kalau server mengirim D.fitur; server lama tetap jalan.
 * app-3d-premium-12des (Vanesa 13 Des; Reza: "Pakai, terapkan"): adegan truk Shacman WHL ikut siang/malam/hujan (suasana.js), bahan bersama gaya-3d.css, papan nomor unit.
 *   Hanya tampilan: cara mengambil data, urutan, simpanan HP, hak akses, dan rumus angka TIDAK berubah. Tanpa suasana.js / gambar tetap jalan dengan latar polos.
 * Tanpa alert/confirm/prompt. Isian cari tidak mengubah value (huruf besar lewat CSS).
 */
(function () {
  'use strict';
  var API = window.WHL_API, K = window.WHL_KONFIG || {};
  var CTX = null, el = null, D = null, galat = '', memuat = false, urut = 0, tPoll = null, UL = '';
  var SARING = 'semua', ARMADA = '', CARI = '';
  var POLL_MS = 90000, CACHE = 'whlDashApp', CACHE_MS = 12 * 3600000, JEDA = [2500, 6000];
  /* dashboard-app-rombak-12des: halaman dalam, hari grafik terpilih, tanggal, lembar arti, bagian yang sudah diambil */
  var HAL = 'utama', HARI = 0, TGL = '', ARTI = false, B = {};
  var HR = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], HRP = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var URUTAN = ['jalan', 'siap', 'standby', 'bd'];
  var ST = { jalan: { n: 'Jalan', c: '--jl', ik: 'jalan', arti: 'Sudah ada rit hari ini, atau GPS melihat unitnya sedang jalan.' },
    siap: { n: 'Siap', c: '--sp', ik: 'siap', arti: 'Tidak ada laporan rusak, tapi belum ada rit hari ini.' },
    standby: { n: 'Parkir', c: '--pk', ik: 'parkir', arti: 'Sengaja tidak dijalankan (standby), misalnya driver cuti.' },
    bd: { n: 'Rusak', c: '--rs', ik: 'kunci', arti: 'Ada laporan kerusakan (BD) yang belum selesai.' } };
  var SUB = { nunggu: 'Menunggu mekanik', dikerjakan: 'Sedang diperbaiki', pending: 'Ditunda' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function getar() { try { if (window.WHL_RASA && window.WHL_RASA.getar) window.WHL_RASA.getar(); } catch (e) { /* */ } }
  function ang(n, d) { n = Number(n) || 0; return n.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: d == null ? 2 : d }); }

  /* ---------- site ---------- */
  function siteAktif() { var S = window.WHL_SITE; try { return S && S.aktif ? S.aktif() : null; } catch (e) { return null; } }
  function hanyaTronton() { var S = window.WHL_SITE, s = null; try { s = S && S.lain && S.lain() ? S.aktif() : null; } catch (e) { s = null; } return !!(s && (s.kode === 'MTB' || (s.FITUR && s.FITUR.TRINTIN === false))); }
  /** Ringkasan Beranda (ringkasanPusat) untuk site hanya Tronton: label Trintin dibuang. Dipanggil app.js sesudah data diterima. */
  function rapikanSite(R) {
    if (!R || !hanyaTronton()) return R;
    var P = R.pos; if (!P || typeof P !== 'object') return R;
    (P.units || []).forEach(function (u) { if (u && u.a) u.a = 'Tronton'; });
    (P.tindak || []).forEach(function (t) { if (t && t.a) t.a = 'Tronton'; });
    if (P.armada) { var n = Number(P.total) || (P.units || []).length || ((Number(P.armada.trintin) || 0) + (Number(P.armada.tronton) || 0)); P.armada = { total: n, trintin: 0, tronton: n }; } /* jumlah = unit roster site (total kartu), bukan jumlah dua armada lama */
    if (P.perArmada && P.perArmada.Trintin) {
      var a = P.perArmada.Trintin, b = P.perArmada.Tronton || {}, g = {};
      Object.keys(a).concat(Object.keys(b)).forEach(function (k) { g[k] = (Number(a[k]) || 0) + (Number(b[k]) || 0); });
      P.perArmada = { Tronton: g };
    }
    return R;
  }

  /* ---------- hak (tampilan saja; server menolak lagi kalau tidak boleh) ---------- */
  function boleh(S) {
    S = S || sesi(); var u = S && S.user, X = API && API.Pusat;
    if (!u || u.peran === 'driver' || !X || !X.punya || !X.punya('pusatDashApp')) return false;
    var A = u.apps || []; return A.indexOf('*') >= 0 || A.indexOf('dash') >= 0 || A.indexOf('ritase') >= 0;
  }
  function lengkap() { if (CTX && CTX.lengkap) CTX.lengkap(K.DASH); }

  /* ikon 3D: pakai WHL_ILUS app; yang belum ada (ban, oli, kunci, parkir, siap, jalan, truk vendor) digambar di sini dengan cahaya & bayangan yang sama */
  var ikN = 0, IK3 = {
    ban: '<circle cx="32" cy="31" r="24" fill="url(#ab)"/><circle cx="32" cy="31" r="21" fill="none" stroke="#8b98ad" stroke-opacity=".6" stroke-width="2.6" stroke-dasharray="4 4.2"/><circle cx="32" cy="31" r="13" fill="url(#pt)"/><circle cx="32" cy="31" r="4.4" fill="url(#ku)"/><g fill="#7b8aa3"><circle cx="32" cy="23" r="1.9"/><circle cx="39.6" cy="28.5" r="1.9"/><circle cx="36.7" cy="37.5" r="1.9"/><circle cx="27.3" cy="37.5" r="1.9"/><circle cx="24.4" cy="28.5" r="1.9"/></g>',
    oli: '<path d="M14 22h22l5 6 11-5 4 5-12 9v13a5 5 0 0 1-5 5H15a6 6 0 0 1-6-6V27a5 5 0 0 1 5-5z" fill="url(#ku)"/><rect x="17" y="12" width="15" height="11" rx="4" fill="url(#ab)"/><path d="M25 31c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill="url(#ab)"/><path d="M55 35c2 3 3.6 5 3.6 7a3.6 3.6 0 0 1-7.2 0c0-2 1.6-4 3.6-7z" fill="url(#or)"/>',
    kunci: '<g transform="rotate(45 32 32)"><rect x="27" y="20" width="10" height="38" rx="5" fill="url(#mr)"/><path d="M27 5.500v10.500l5 3 5-3V5.500a12 12 0 1 1-10 0z" fill="url(#mr)"/><circle cx="32" cy="52" r="2.6" fill="#fff" fill-opacity=".85"/></g>',
    parkir: '<rect x="9" y="7" width="46" height="46" rx="14" fill="url(#ab)"/><path d="M25 43V18h9a8.5 8.5 0 0 1 0 17h-9" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
    siap: '<circle cx="32" cy="31" r="24" fill="url(#bi)"/><path d="M21 32l8 8 15-17" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>',
    jalan: '<circle cx="32" cy="31" r="24" fill="url(#hj)"/><path d="M27 20l13 11-13 11z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>',
    trukVendor: '<path d="M4 15h26v18H4z" fill="url(#or)"/><path d="M30 20h9l6 7v6H30z" fill="url(#pt)"/><rect x="18" y="30" width="26" height="17" rx="3" fill="url(#hj)"/><path d="M44 34h8l7 8v5H44z" fill="url(#pt)"/><circle cx="12" cy="36" r="5.5" fill="url(#ab)"/><circle cx="27" cy="49" r="6" fill="url(#ab)"/><circle cx="51" cy="49" r="6" fill="url(#ab)"/><g fill="#dce6f5"><circle cx="12" cy="36" r="2"/><circle cx="27" cy="49" r="2.3"/><circle cx="51" cy="49" r="2.3"/></g>'
  };
  var IKW = { ab: ['#8a97ad', '#4a5872', '#2b3448'], pt: ['#fff', '#eef3fa', '#c9d6e8'], ku: ['#ffe58a', '#ffc530', '#e99a00'], or: ['#ffb27a', '#ff7a33', '#d9480f'], mr: ['#ff9a9a', '#f2484d', '#b71c2c'], bi: ['#7cc0ff', '#1e88e5', '#1257b3'], hj: ['#86efac', '#22b35e', '#0f7a3c'] };
  function ikon(n) {
    if (!IK3[n]) return window.WHL_ILUS ? window.WHL_ILUS(n) : '';
    var u = 'dsi' + (++ikN), g = '', s = IK3[n];
    Object.keys(IKW).forEach(function (k) { if (s.indexOf('#' + k + ')') < 0) return; var c = IKW[k]; g += '<linearGradient id="' + u + k + '" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".55" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></linearGradient>'; });
    g += '<filter id="' + u + 'f" x="-20%" y="-20%" width="140%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="a"/><feSpecularLighting in="a" surfaceScale="2.6" specularConstant=".75" specularExponent="20" lighting-color="#fff" result="s"><feDistantLight azimuth="225" elevation="50"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".6" k4="0" result="t"/><feGaussianBlur in="SourceAlpha" stdDeviation="1.5"/><feOffset dy="2" result="o"/><feFlood flood-color="#0b2f6b" flood-opacity=".32"/><feComposite in2="o" operator="in" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="t"/></feMerge></filter>';
    return '<svg class="ilus ilus3d" viewBox="0 0 64 64" aria-hidden="true"><defs>' + g + '</defs><g filter="url(#' + u + 'f)">' + s.replace(/url\(#/g, 'url(#' + u) + '</g></svg>';
  }

  /* ---------- gaya (ikut variabel tema app) ---------- */
  function pasangGaya() { /* gaya layar ini ada di gaya-3d.css (dimuat bersama app, supaya membuka Dashboard tidak mengukur ulang seluruh halaman) */ }

  /* app-3d-premium-12des: ikon foto-3D (img/b-*.webp); gagal dimuat -> ikon gambar vektor yang lama */
  var PG = null, tLatar = 0, RINCI = '', SY = 0, rAF = 0, GB = { truk: 'unit', peta: 'rute', centang: 'p2h', ban: 'ban', oli: 'oli', kunci: 'bd', trukVendor: 'subcon', jadwal: 'tanggal', jalan: 'jalan', siap: 'siap', parkir: 'parkir' };
  function gbr(n, st) { var f = st && n === 'kunci' ? 'rusak' : GB[n]; return f ? '<img class="d3Ik" src="img/b-' + f + '.webp" data-ik="' + n + '" alt="" width="96" height="96" decoding="' + (PG ? 'sync' : 'async') + '">' : ikon(n); }
  function gambarGagal(ev) { var t = ev.target; if (t && t.tagName === 'IMG' && t.getAttribute('data-ik') && t.parentNode) t.parentNode.innerHTML = ikon(t.getAttribute('data-ik')); }
  /* latar adegan: dibuat SEKALI per buka, hidup terus walau isi digambar ulang; berhenti saat digulir lewat atau di halaman dalam */
  function latar() { var S = window.WHL_SUASANA, w = el && el.querySelector('.d3Gb'); if (PG || !S || !S.panggung || !w) return; try { PG = S.panggung(w, 'dash', { terlihat: function () { return !!el && HAL === 'utama' && SY < 430; } }); } catch (e) { PG = null; } }
  function gulir(ev) {
    var t = ev.target; if (!el || !t || !t.classList || !t.classList.contains('ksnIsi')) return; var a = SY < 430; SY = t.scrollTop; el.classList.toggle('pdt', HAL !== 'utama' || SY > 300); if (a !== (SY < 430) && PG) PG.atur();
    if (!rAF && SY < 560 && !(window.WHL_SUASANA && window.WHL_SUASANA.lemah())) rAF = requestAnimationFrame(function () { rAF = 0; var g = el && el.querySelector('.d3Gb'); if (g) g.style.transform = SY ? 'translate3d(0,' + (SY * .32).toFixed(1) + 'px,0)' : ''; });
  }

  /* ---------- lapis ---------- */
  function lebar() { return (window.innerWidth || 400) >= 700; }
  function namaSite() { var s = siteAktif(); return (D && D.site && D.site.kode !== 'SERVO' ? (s && s.nama) || D.site.nama : (s && s.kode !== 'SERVO' ? s.nama : '')) || ''; }
  function lapis() {
    if (el && !document.body.contains(el)) el = null;
    var bikin = !el;
    if (!el) {
      pasangGaya(); SY = 0; tLatar = 0;
      el = document.createElement('div'); el.className = 'lapis ksnLapis dsaLapis'; document.body.appendChild(el);
      requestAnimationFrame(function () { if (el) el.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ganti); el.addEventListener('scroll', gulir, true); el.addEventListener('error', gambarGagal, true);
      warnaSite().forEach(function (w) { el.style.setProperty(w[0], w[1]); });
    }
    var ut = HAL === 'utama';
    el.classList.toggle('dsaLebar', lebar()); el.classList.toggle('utm', ut);
    var kecil = ut ? [namaSite(), D && D.hariTambang ? namaHari() + (D.jam ? ', data jam ' + String(D.jam).replace(':', '.') : '') : ''].filter(Boolean).map(esc).join('<br>') || 'Ritase dan unit' : 'Dashboard WHL';
    var kepala = '<div class="ksnKp"><button type="button" class="kb" data-d="kembali" aria-label="Kembali">‹</button><div class="nm">' + (ut ? '<b>Dashboard WHL</b>' + kecil : kecil + '<b>' + esc(JUDUL[HAL]) + '</b>') + '</div><span class="sp"></span>'
      + '<button type="button" class="kb segar' + (memuat ? ' putar' : '') + '" data-d="segar" aria-label="Muat ulang">⟳</button></div>';
    var g = el.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0;
    if (!el.querySelector('.ksnKp')) el.innerHTML = kepala + '<div class="ksnIsi"><div class="d3Ln" aria-hidden="true"><div class="d3Gb"></div></div><div class="d3Is"></div></div>'; else el.querySelector('.ksnKp').outerHTML = kepala;
    (el.querySelector('.d3Is') || el.querySelector('.ksnIsi')).innerHTML = isi();
    var g2 = el.querySelector('.ksnIsi'); if (g2) { g2.scrollTop = y; SY = g2.scrollTop; }
    el.classList.toggle('pdt', !ut || SY > 300);
    if (PG) PG.atur(); else if (D && !tLatar) tLatar = setTimeout(latar, 250); else if (bikin) setTimeout(latar, 1500); /* rangka dan ANGKA dulu, adegan menyusul; data lama datang -> adegan tampil sendiri */
  }
  function tutup() {
    if (!el) return; var d = el; el = null; RINCI = ''; if (PG && PG.buang) setTimeout(PG.buang, 220); PG = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200);
    berhentiPoll(); urut++; memuat = false; SUSUL = [];
  }
  function kembali() { if (!el) return false; if (!mundur()) tutup(); return true; }

  /* ---------- muat ---------- */
  function kunciCache() { var S = sesi(), u = S && S.user; return u ? String(u.id || u.nrp || u.nama || '') : ''; }
  function simpanCache(h) { try { var k = kunciCache(); if (!k || !h) return; var s = JSON.stringify({ u: k, t: Date.now(), d: h }); if (s.length < 1500000) localStorage.setItem(CACHE, s); } catch (e) { /* penuh / mode privat */ } }
  function ambilCache() { try { var c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (!c || !c.d || !c.d.ok || c.u !== kunciCache() || Date.now() - c.t > CACHE_MS) return null; c.d.dariHp = true; c.d.hpT = c.t; return c.d; } catch (e) { return null; } }
  function buangCache() { try { localStorage.removeItem(CACHE); } catch (e) { /* */ } }
  function galatJaringan(e) { var t = String((e && e.message) || e || ''); return !t || /load failed|failed to fetch|networkerror|network request failed|network connection was lost|internet connection appears|timed out|lama menjawab|sibuk|HTTP 5\d\d|HTTP 429|abort/i.test(t); }
  function jamHp(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + '.' + ('0' + d.getMinutes()).slice(-2); }
  /* dashboard-app-cepat-12des */
  /* Server cepat: 'ringkas' arg 'cepat' = simpanan server apa adanya + daftar bagian yang lama (basi) / belum ada (belum). Bagian itu diambil
   * berbarengan lewat 'siap'; tiap jawaban = gabungan terbaru, hitungannya di server. Server lama (tanpa h.cepat) tetap jalan seperti dulu. */
  var SUSUL = [], SISA = [], NB = { pos: 'Pos Kontrol', gps: 'GPS', sheet: 'catatan ritase', ton: 'timbangan DO' };
  function belum(b) { return !!(D && D.belum && D.belum.indexOf(b) >= 0); }
  function terima(h) {
    SISA = h.belum || [];
    if (D && D.ok && D.hariTambang === h.hariTambang && (D.site || {}).kode === (h.site || {}).kode) {
      var n = SISA.length, m = (D.belum || []).length;
      if (n > m || (n === m && D.cepat && !D.dariHp && n0(D.serverEpoch) > n0(h.serverEpoch))) return; /* jangan mengganti layar lengkap dengan yang belum lengkap / lebih lama */
    }
    D = h; if (!SISA.length) simpanCache(h);
  }
  function susul(L, paksa, aku, ke) {
    SUSUL = L.slice(); memuat = true; var putus = 0; if (el && !sedangKetik()) lapis();
    return Promise.all(L.map(function (b) {
      var S = sesi(), usai = function () { SUSUL = SUSUL.filter(function (x) { return x !== b; }); if (el && !sedangKetik()) lapis(); };
      return API.Pusat.panggil('pusatDashApp', [S && S.tokenPusat, 'siap', b + (paksa ? '!' : '')], 60000).then(function (h) {
        if (aku !== urut) return;
        if (h && h.login === false) { memuat = false; SUSUL = []; buangCache(); tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
        if (h && h.ok && h.cepat) terima(h); usai();
      }, function () { if (aku !== urut) return; putus++; usai(); });
    })).then(function () {
      if (aku !== urut) return;
      if (SISA.length && ke < 8) return new Promise(function (ok) { setTimeout(ok, 4000); }).then(function () { if (aku !== urut || !el) { return; } return susul(SISA.slice(), false, aku, ke + 1); });
      memuat = false; if (putus === L.length) galat = 'Sinyal / server lambat, data terbaru belum terambil.';
      if (el && !sedangKetik()) lapis();
    });
  }
  function muat(paksa, diam) {
    var aku = ++urut, maks = diam ? 2 : 3; memuat = true; UL = ''; SUSUL = []; if (!diam) galat = ''; if (el) lapis();
    if (!D) { var c = ambilCache(); if (c) { D = c; if (el) lapis(); } }
    function ulang(ke) {
      UL = 'Sinyal / server lambat, mencoba lagi… (' + (ke + 1) + '/' + maks + ')'; if (el) lapis();
      return new Promise(function (ok) { setTimeout(ok, JEDA[ke - 1] || 6000); }).then(function () { if (aku !== urut || !el) { memuat = false; return; } return coba(ke + 1); });
    }
    var cara = 'cepat';
    function coba(ke) {
      var S = sesi();
      return API.Pusat.panggil('pusatDashApp', [S && S.tokenPusat, 'ringkas', cara], 60000).then(function (h) {
        if (aku !== urut) return;
        if (h && h.sibuk && ke < maks) return ulang(ke);
        if (h && h.ok && h.cepat) { UL = ''; galat = ''; terima(h); var L = paksa ? (h.semua || []) : (h.belum || []).concat(h.basi || []); if (L.length) return susul(L, paksa, aku, 1); memuat = false; if (el) lapis(); return; }
        if (h && h.ok && paksa && cara === 'cepat') { cara = 'paksa'; return coba(ke); } /* server lama: tombol muat ulang tetap baca ulang */
        memuat = false; UL = '';
        if (!h || !h.ok) {
          galat = (h && h.pesan) || 'Dashboard belum bisa dimuat.';
          if (h && h.login === false) { buangCache(); tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
          if (h && (h.mati || h.tolak)) { tutup(); roti(galat); lengkap(); return; }
        } else { D = h; galat = ''; simpanCache(h); }
        if (el) lapis();
      }, function (e) {
        if (aku !== urut) return;
        if (galatJaringan(e) && ke < maks) return ulang(ke);
        memuat = false; UL = ''; galat = galatJaringan(e) ? 'Sinyal / server lambat — belum tersambung ke server.' : String((e && e.message) || 'Dashboard belum bisa dimuat.');
        if (el) lapis();
      });
    }
    return coba(1);
  }
  function sedangKetik() { var a = document.activeElement; return !!(a && el && el.contains(a) && a.tagName === 'INPUT'); } /* jangan gambar ulang saat orang mengetik */
  function mulaiPoll() { berhentiPoll(); tPoll = setInterval(function () { if (!el) { berhentiPoll(); return; } if (document.hidden || memuat || sedangKetik()) return; muat(false, true); }, POLL_MS); }
  function berhentiPoll() { if (tPoll) clearInterval(tPoll); tPoll = null; }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && el && !memuat) setTimeout(function () { if (!document.hidden && el && !memuat) muat(false, true); }, 1200); });

  function buka(ctx) {
    CTX = ctx || CTX;
    if (!boleh()) { lengkap(); return; }
    SARING = 'semua'; ARMADA = ''; CARI = ''; HAL = 'utama'; HARI = 0; TGL = ''; ARTI = false; RINCI = ''; B = {};
    lapis(); muat(false); mulaiPoll();
  }

  /* ---------- angka bantu ---------- */
  function n0(x) { return Number(x) || 0; }
  function tronSaja() { return !!(D && D.hanyaTronton) || hanyaTronton(); }
  function labelA(a) { return tronSaja() ? 'Tronton' : (a || ''); }
  function punya(f) { return !!(D && D.fitur && D.fitur.indexOf(f) >= 0); }
  function tglKe(ymd, geser) { var p = String(ymd || '').split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + (geser || 0))); }
  function namaTgl(h) { var P = D.produksi || {}, x = tglKe(D.hariTambang, h - n0(P.hari)); return HR[x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + BL[x.getUTCMonth()]; }
  /** Rit semua armada per tanggal (dari seri 7 hari). null = tanggal itu di luar seri. */
  function ritTgl(h) { var ada = false, t = 0; ((D.produksi || {}).armada || []).forEach(function (x) { (x.seri || []).forEach(function (s) { if (+s.t === h) { ada = true; t += n0(s.rit); } }); }); return ada ? t : null; }
  /** Tanggal terakhir yang sudah diisi admin (armada mana pun). */
  function terisi() { return ((D.produksi || {}).armada || []).reduce(function (m, x) { return Math.max(m, n0(x.hariData)); }, 0); }
  /** Tonase satu armada bulan ini: {v, ket} atau null kalau memang belum tercatat. TIDAK pernah menampilkan 0 ton palsu. */
  function tonase(x) {
    if (n0(x.tonMtd) > 0) return { v: n0(x.tonMtd), ket: '' };
    var T = x.tonDo; if (!T || !(n0(T.asli) + n0(T.kira) > 0)) return null;
    return { v: n0(T.asli) + n0(T.kira), kira: n0(T.kira) > 0, ket: n0(T.kira) > 0 ? ang(T.ritKira, 0) + ' rit masih perkiraan' : (n0(T.ritAsli) < n0(x.ritMtd) ? 'baru dari ' + ang(T.ritAsli, 0) + ' rit yang sudah ditimbang' : 'dari timbangan DO') };
  }

  /* ---------- halaman ---------- */
  function isi() {
    if (!D) {
      var tg = '<div class="dsaHero polos"><div class="jd">Ritase hari ini</div><div class="bs"><b>–</b><span>rit</span></div></div><div class="d3Bd">', rk = '<div class="d3Rk" style="height:96px"></div><div class="dsaJd">Status unit</div><div class="dsaKotak" aria-hidden="true">' + URUTAN.map(function () { return '<div class="d3Rk" style="height:122px"></div>'; }).join('') + '</div>';
      return tg + (UL ? '<div class="dsaPita">' + esc(UL) + '</div>' + rk + keWeb()
        : galat ? '<div class="dsaPita mrh">' + esc(galat) + '</div><button type="button" class="dsaTbl" data-d="segar">Coba lagi</button>' + keWeb()
        : '<div class="dsaKosong" role="status" style="padding:0 0 14px"><span class="putar"></span> Memuat Dashboard WHL…</div>' + rk) + '</div>';
    }
    var h = '';
    if (D.dariHp) h += '<div class="dsaPita">Data tersimpan di HP, jam ' + esc(jamHp(D.hpT)) + '. ' + esc(UL || (memuat ? 'Sedang mengambil yang terbaru…' : 'Belum tersambung ke server.')) + '</div>';
    else if (UL) h += '<div class="dsaPita">' + esc(UL) + '</div>';
    if (galat) h += '<div class="dsaPita mrh">' + esc(galat) + ' Yang tampil data terakhir.</div>';
    if (HAL !== 'utama') return '<div class="d3Bd">' + h + (HALAMAN[HAL] ? HALAMAN[HAL]() : '') + '</div>' + (HAL === 'unit' ? lembarRinci() : '');
    if (D.galat && D.galat.length) h += '<div class="dsaPita">Sebagian data belum terbaca: ' + esc(D.galat.join(' · ')) + '</div>';
    return bagianHero() + '<div class="d3Bd">' + h + bagianAngka() + bagianUnit() + bagianRusak() + '<div class="d3Dua"><div>' + bagianSeri() + '</div><div>' + bagianBulan() + '</div></div>' + bagianUbin() + '</div>' + lembarArti();
  }

  /* Kartu utama: SATU angka besar yang selalu berarti. Urutan sumber: catatan admin hari ini -> GPS hari ini -> hari terakhir yang terisi. */
  function utama() {
    if (belum('sheet') || (belum('gps') && !(n0(((D.produksi || {}).total || {}).ritHari) > 0))) return { v: null, jd: 'Ritase hari ini', nt: 'Sedang mengambil ' + (belum('sheet') ? NB.sheet : 'hitungan GPS') + '…', sb: 0 };
    var P = D.produksi || {}, G = D.gps || {}, hari = n0(P.hari), T = P.total || {}, akhir = terisi();
    if (P.ok && n0(T.ritHari) > 0) return { v: n0(T.ritHari), jd: 'Ritase hari ini', nt: G.ok && n0(G.totalRit) ? 'Dari catatan admin. GPS mencatat ' + ang(G.totalRit, 0) + ' rit.' : 'Dari catatan admin, bisa masih bertambah.', sb: hari - 1 };
    if (G.ok && n0(G.totalRit) > 0) return { v: n0(G.totalRit), jd: 'Ritase hari ini', nt: 'Hitungan GPS. Catatan admin hari ini belum diisi.', sb: hari - 1 };
    if (P.ok && akhir) return { v: ritTgl(akhir), jd: akhir === hari - 1 ? 'Ritase kemarin' : 'Ritase ' + namaTgl(akhir), nt: 'Catatan hari ini belum diisi admin.', sb: akhir - 1 };
    return { v: 0, jd: 'Ritase hari ini', nt: P.ok ? 'Bulan ini belum ada ritase yang tercatat.' : (P.pesan || 'Catatan ritase belum bisa dibaca.'), sb: 0 };
  }
  /* Adegan: satu angka besar + rambu rit per rute dari GPS (nama rute apa adanya dari server; lebih dari dua rute -> rute pertama + jumlah sisanya). */
  function bagianHero() {
    var U = utama(), G = D.gps || {}, R = (G.ok && G.rute) || [];
    function rambu(n, v, aria) { return '<button type="button" data-d="hal:rute" aria-label="' + esc(aria) + ', ' + ang(v, 0) + ' rit menurut GPS"><span class="rn">' + n + '</span><span class="ra">' + ang(v, 0) + '<small>rit</small></span></button>'; }
    function ujung(n) { var p = String(n).split(/\s+-\s+/); return p.length > 1 ? esc(p[0]) + '<i>ke ' + esc(p.slice(1).join(' - ')) + '</i>' : esc(n); }
    return '<div class="dsaHero' + (R.length ? '' : ' polos') + '"><div class="jd">' + esc(U.jd) + '</div><div class="bs"><b>' + (U.v == null ? '–' : ang(U.v, 0)) + '</b><span>rit</span></div>'
      + (R.length ? '<div class="d3Rmb' + (R.length === 1 ? ' satu' : '') + '">' + R.slice(0, R.length > 2 ? 1 : 2).map(function (r) { return rambu(ujung(r[0]), r[1], r[0]); }).join('')
        + (R.length > 2 ? rambu((R.length - 1) + ' rute<i>lainnya</i>', R.slice(1).reduce(function (t, r) { return t + n0(r[1]); }, 0), (R.length - 1) + ' rute lainnya') : '') + '</div>' : '') + '</div>';
  }
  function bagianAngka() {
    var P = D.produksi || {}, U = utama(), hari = n0(P.hari), sb = U.sb > 0 ? ritTgl(U.sb) : null, blm = sb === 0 && U.sb > terisi();
    return '<div class="dsaDua g3Pelat"><div><span>' + (U.sb > 0 && U.sb !== hari - 1 ? esc(namaTgl(U.sb)) : 'Kemarin') + '</span><b>' + (sb == null ? '–' : blm ? '<i class="sdr">belum diisi</i>' : ang(sb, 0) + ' <i>rit</i>') + '</b></div>'
      + '<div><span>Bulan ini</span><b>' + (P.ok ? ang((P.total || {}).ritMtd, 0) + ' <i>rit</i>' : '–') + '</b></div></div>'
      + '<p class="dsaJam">' + esc(U.nt) + ' Hari tambang 06.00–06.00.' + (SUSUL.length ? ' Sedang mengambil ' + esc(SUSUL.map(function (b) { return NB[b] || b; }).join(', ')) + '…' : '') + '</p>';
  }
  function namaHari() { var x = tglKe(D.hariTambang); return isNaN(x) ? (D.hariLabel || '') : HRP[x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + BL[x.getUTCMonth()]; }
  function warnaSite() { var T = window.WHL_SITE_TEMA, W = T && T.warna ? T.warna(siteAktif() || K.SITE || { kode: tronSaja() ? 'MTB' : 'SERVO' }) : { utama: '#1565C0', tua: '#0D3C7A' }; return [['--dA', W.utama], ['--dB', W.tua], ['--dP', W.utama], ['--dT', tronSaja() ? '#e2605c' : '#3f86dd']]; }

  function tungguUnit() { return '<div class="dsaKartu"><div class="dsaKosong"><span class="putar"></span> Mengambil status unit…</div></div>'; }
  function bagianUnit() {
    if (D.cepat && !D.ringkas) return '<div class="dsaJd">Status unit</div>' + tungguUnit();
    var R = D.ringkas || {}, tot = n0(R.total), PA = R.perArmada || {}, AR = Object.keys(PA).filter(function (a) { return a && a !== 'Lain'; });
    return '<div class="dsaJd">' + tot + ' unit<small>' + (tronSaja() ? 'Tronton' : AR.map(function (a) { return esc(a) + ' ' + PA[a].total; }).join(', ')) + '</small><button type="button" data-d="arti">Arti status</button></div>'
      + '<div class="dsaKotak">'
      + URUTAN.map(function (k) { return '<button type="button" class="g3Tekan" data-d="unit-st:' + k + '" style="--c:var(' + ST[k].c + ')"><span class="ik">' + gbr(ST[k].ik, 1) + '</span><em>' + ST[k].n + '</em><b>' + n0(R[k]) + '</b></button>'; }).join('') + '</div>' + (!n0(R.jalan) && !(D.gps && D.gps.ok) && terisi() < n0((D.produksi || {}).hari) ? '<div class="dsaKecil">Jalan masih 0 karena catatan ritase hari ini belum diisi.</div>' : '');
  }
  function lembarArti() {
    if (!ARTI) return ''; var R = D.ringkas || {}, rinci = [R.nunggu ? R.nunggu + ' menunggu mekanik' : '', R.dikerjakan ? R.dikerjakan + ' sedang diperbaiki' : '', R.pending ? R.pending + ' ditunda' : ''].filter(Boolean).join(', ');
    return '<div class="dsaTirai" data-d="arti-tutup"><div class="dsaLembar" role="dialog" aria-label="Arti status unit" data-d="diam"><h3>Arti status unit</h3>'
      + URUTAN.map(function (k) { return '<div class="dsaArti" style="--c:var(' + ST[k].c + ')"><span class="ik">' + gbr(ST[k].ik, 1) + '</span><div><b>' + ST[k].n + ' ' + n0(R[k]) + '</b>' + (k === 'jalan' && !(D.gps && D.gps.ok) ? 'Sudah ada rit hari ini.' : ST[k].arti) + (k === 'bd' && rinci ? ' Sekarang ' + rinci + '.' : '') + '</div></div>'; }).join('')
      + '<button type="button" class="dsaTbl" data-d="arti-tutup">Mengerti</button></div></div>';
  }
  function bagianRusak() {
    var L = (D.units || []).filter(function (u) { return u.st === 'bd'; }); if (!L.length) return '';
    var ur = { nunggu: 0, pending: 1, dikerjakan: 2 }; L = L.slice().sort(function (a, b) { return (ur[a.sub] || 0) - (ur[b.sub] || 0); });
    return '<div class="dsaJd">Unit rusak sekarang' + (L.length > 3 ? '<button type="button" data-d="unit-st:bd">Lihat ' + L.length + ' unit</button>' : '') + '</div><div class="dsaKartu" style="padding:2px 14px"><div class="dsaDaftar">' + L.slice(0, 3).map(kartuUnit).join('') + '</div></div>';
  }

  function bagianSeri() {
    var P = D.produksi || {}, A = P.armada || []; if (!P.ok || !A.length) return '';
    var akhir = terisi(), T = (A[0].seri || []).map(function (s) { return +s.t; }), mx = Math.max.apply(null, T.map(ritTgl).concat([1])), pl = T.indexOf(HARI) >= 0 ? HARI : (T.indexOf(akhir) >= 0 ? akhir : T[T.length - 1]);
    var h = '<div class="dsaJd">Ritase ' + T.length + ' hari' + (punya('tanggal') ? '<button type="button" data-d="hal:tanggal">Pilih tanggal</button>' : '') + '</div><div class="dsaKartu g3Pelat" style="padding:0"><div class="dsaSeri">'
      + T.map(function (t) { var v = ritTgl(t), ks = t > akhir, x = tglKe(D.hariTambang, t - n0(P.hari)); return '<button type="button" data-d="hari:' + t + '" class="' + (t === pl ? 'on' : '') + (ks ? ' ks' : '') + '" aria-label="' + esc(namaTgl(t)) + ', ' + (ks ? 'belum diisi' : v + ' rit') + '"><u>' + (ks ? '' : ang(v, 0)) + '</u><i' + (ks ? '' : ' style="height:' + Math.max(3, Math.round(v / mx * 104)) + 'px"') + '></i><em>' + HR[x.getUTCDay()] + ' ' + t + '</em></button>'; }).join('') + '</div>';
    h += '<div class="dsaPilih"><b>' + esc(namaTgl(pl)) + '</b>: ' + (pl > akhir ? 'belum diisi admin.' : A.map(function (x) { var s = (x.seri || []).filter(function (y) { return +y.t === pl; })[0] || {}; return esc(labelA(x.a)) + ' <b>' + ang(s.rit, 0) + ' rit</b>' + (n0(s.ton) ? ' (' + ang(s.ton, 0) + ' ton)' : ''); }).join(', ') + '.') + '</div>';
    return h + '</div>';
  }
  function bagianBulan() {
    var P = D.produksi || {}; if (!P.ok) return '';
    var h = '<div class="dsaJd">' + esc(P.bulan || 'Bulan ini') + '</div><div class="dsaKartu">', kosong = 0;
    (P.armada || []).forEach(function (x) {
      var T = tonase(x); if (!T) kosong++;
      h += '<div class="dsaBln"><div class="dsaBaris"><span>' + esc(labelA(x.a)) + '</span><b>' + ang(x.ritMtd, 0) + ' rit</b></div>' + (T ? '<div class="dsaBaris kc"><span>' + esc(T.ket) + '</span><b>' + (T.kira ? '± ' : '') + ang(T.v, 0) + ' ton</b></div>' : '');
      if (x.target && T) { var ps = T.v / x.target * 100; h += '<div class="dsaBar g3Ceruk"><i style="width:' + Math.min(100, ps) + '%"></i></div><div class="dsaBaris kc"><span>dari target ' + ang(x.target, 0) + ' ton</span><b>' + (T.kira ? '± ' : '') + ang(ps, 1) + '%</b></div>'; }
      h += '</div>';
    });
    if (kosong && belum('ton')) h += '<div class="dsaKecil">Tonase sedang dihitung dari timbangan DO…</div>';
    else if (kosong) h += '<div class="dsaKecil">Tonase belum tercatat di sheet ritase, jadi tidak ditampilkan.</div>';
    return h + '</div>';
  }

  function daftarUbin() {
    var G = D.gps || {}, L = [['hal:unit', 'truk', 'Daftar unit']];
    if (G.ok && (G.rute || []).length) L.push(['hal:rute', 'peta', 'Rit per rute']);
    if (window.WHL_P2H && CTX && CTX.p2h && window.WHL_P2H.boleh(sesi())) L.push(['p2h', 'centang', 'P2H']);
    if (punya('ban')) L.push(['hal:ban', 'ban', 'Umur ban']);
    if (punya('oli')) L.push(['hal:oli', 'oli', 'Ganti oli']);
    if (punya('bd')) L.push(['hal:bd', 'kunci', 'Riwayat rusak']);
    if (punya('subcon') && !tronSaja()) L.push(['hal:subcon', 'trukVendor', 'Sub Con']);
    if (punya('tanggal')) L.push(['hal:tanggal', 'jadwal', 'Pilih tanggal']);
    return L;
  }
  function bagianUbin() {
    return '<div class="dsaJd">Lihat lebih rinci</div><div class="dsaUbin">' + daftarUbin().map(function (x) { return '<button type="button" class="g3Tekan" data-d="' + x[0] + '"><span class="ik">' + gbr(x[1]) + '</span>' + x[2] + '</button>'; }).join('') + '</div>' + keWeb();
  }
  function keWeb() {
    var L = D ? [punya('ban') ? '' : 'umur ban', punya('oli') ? '' : 'ganti oli', punya('bd') ? '' : 'riwayat rusak', punya('subcon') || tronSaja() ? '' : 'Sub Con', 'agenda', 'ringkasan tahunan', tronSaja() ? '' : 'peta GPS'].filter(Boolean) : [];
    return '<button type="button" class="dsaTaut" data-d="lengkap"><span>' + (L.length ? 'Masih di halaman web: ' + L.join(', ') + '.' : 'Halaman web Dashboard WHL') + '</span><b>Buka web ›</b></button>';
  }

  /* ---------- halaman dalam ---------- */
  var JUDUL = { unit: 'Daftar unit', rute: 'Rit per rute', ban: 'Umur ban', oli: 'Ganti oli', bd: 'Riwayat rusak', subcon: 'Sub Con', tanggal: 'Pilih tanggal' };
  var HALAMAN = { unit: halUnit, rute: halRute, ban: function () { return dari('ban', halBan); }, oli: function () { return dari('oli', halOli); }, bd: function () { return dari('bd', halBd); }, subcon: function () { return dari('subcon', halSubcon); }, tanggal: halTanggal };
  function bukaHal(h) { HAL = h; RINCI = ''; var g = el && el.querySelector('.ksnIsi'); if (g) g.scrollTop = 0; if (['ban', 'oli', 'bd', 'subcon'].indexOf(h) >= 0) ambilBagian(h, ''); lapis(); }
  function kunciB(n, arg) { return n + '|' + (arg || ''); }
  function ambilBagian(n, arg, ulang) {
    var k = kunciB(n, arg), o = B[k], aku = B; if (o && (o.memuat || (!ulang && o.d && Date.now() - o.t < 300000))) return;
    o = B[k] = { d: o && o.d, t: Date.now(), memuat: true, galat: '' }; if (el) lapis();
    var S = sesi();
    API.Pusat.panggil('pusatDashApp', [S && S.tokenPusat, n, arg || ''], 60000).then(function (h) {
      if (aku !== B) return; o.memuat = false; o.t = Date.now();
      if (h && h.login === false) { buangCache(); tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (h && h.ok) o.d = h; else o.galat = (h && h.pesan) || 'Data belum bisa dibaca.';
      if (el) lapis();
    }, function (e) { if (aku !== B) return; o.memuat = false; o.galat = galatJaringan(e) ? 'Sinyal atau server sedang lambat.' : String((e && e.message) || 'Data belum bisa dibaca.'); if (el) lapis(); });
  }
  function dari(n, gambar, arg) {
    var o = B[kunciB(n, arg)] || { memuat: true }, h = '';
    if (o.galat) h += '<div class="dsaPita mrh">' + esc(o.galat) + '</div><button type="button" class="dsaTbl" data-d="ulang:' + n + '">Coba lagi</button>';
    if (o.d) return h + gambar(o.d) + (o.d.jam ? '<p class="dsaJam">Data jam ' + esc(String(o.d.jam).replace(':', '.')) + '</p>' : '');
    return h || '<div class="dsaKosong"><span class="putar"></span> Mengambil data…</div>';
  }
  function tiga(L) { return '<div class="dsaTiga g3Pelat">' + L.map(function (x) { return '<div' + (x[2] ? ' style="--c:var(' + x[2] + ')"' : '') + '><b>' + ang(x[0], 0) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>'; }
  function baris(c, judul, ket, kiri, kanan, sat) { return '<div class="dsaU" style="--c:var(' + c + ')"><span class="tt"></span><span class="dsaKr"><span class="dsaLb">' + esc(judul) + (ket ? '<small>' + esc(ket) + '</small>' : '') + '</span>' + (kiri ? '<span class="dsaKt">' + esc(kiri) + '</span>' : '') + '</span>' + (kanan != null ? '<span class="dsaRt"><b>' + esc(kanan) + '</b>' + esc(sat || '') + '</span>' : '') + '</div>'; }
  function daftarKartu(H, kosong) { return '<div class="dsaKartu" style="padding:3px 14px">' + (H.length ? '<div class="dsaDaftar">' + H.join('') + '</div>' : '<div class="dsaKosong">' + esc(kosong) + '</div>') + '</div>'; }

  function halRute() {
    var G = D.gps || {}, R = G.rute || [], mx = Math.max.apply(null, R.map(function (r) { return n0(r[1]); }).concat([1]));
    return tiga([[G.totalRit, 'rit hari ini'], [G.sudahMuat, 'unit sudah muat'], [G.jalanMuat, 'bermuatan']]) + '<div class="dsaKartu">' + R.map(function (r) { return '<div class="dsaBaris"><span>' + esc(r[0]) + '</span><b>' + ang(r[1], 0) + ' rit</b></div><div class="dsaBar g3Ceruk"><i style="width:' + n0(r[1]) / mx * 100 + '%"></i></div>'; }).join('') + '</div><p class="dsaJam">Dihitung otomatis dari GPS. Terakhir diperbarui ' + esc(G.updated || G.jam || '') + '.</p>';
  }
  function halGanti(d, kosong, ket, catatan) {
    var H = d.hit || {}; return tiga([[H.wajib, 'Wajib ganti', '--rs'], [H.segera, 'Segera ganti', '--sg'], [H.aman, 'Aman', '--jl']])
      + daftarKartu((d.list || []).map(function (x) { var w = x.st === 'WAJIB GANTI'; return baris(w ? '--rs' : '--sg', x.l, w ? 'Wajib ganti' : 'Segera ganti', ket(x), ang(x.km, 0), 'km'); }), kosong)
      + '<p class="dsaJam">Batas ganti ' + ang(d.batas, 0) + ' km.' + catatan + '</p>';
  }
  function halBan(d) { return halGanti(d, 'Semua ban masih aman.', function (x) { return x.p + (x.tgl ? ', dipasang ' + x.tgl : ''); }, d.lain ? ' ' + d.lain + ' ban lain tidak ditampilkan.' : ''); }
  function halOli(d) { return halGanti(d, 'Semua oli masih aman.', function (x) { return x.tgl ? 'Ganti terakhir ' + x.tgl : ''; }, (d.hit || {}).belum ? ' ' + d.hit.belum + ' unit belum punya tanggal ganti oli.' : ''); }
  function halBd(d) {
    return tiga([[d.kejadian, 'kali rusak'], [d.jamHenti, 'jam berhenti'], [d.unitN, 'unit']])
      + '<div class="dsaJd">Paling sering rusak</div>' + daftarKartu((d.units || []).map(function (x) { return baris('--rs', x.l, '', ang(x.jam, 1) + ' jam berhenti', x.n, 'kali'); }), 'Belum ada catatan bulan ini.')
      + '<div class="dsaJd">Catatan terakhir</div>' + daftarKartu((d.log || []).map(function (x) { return baris('--pk', x.l, x.tgl, x.ket, x.jam ? ang(x.jam, 1) : null, 'jam'); }), 'Belum ada catatan bulan ini.');
  }
  function halSubcon(d) {
    return tiga([[d.rit, 'rit' + (d.hariData ? ' tanggal ' + d.hariData : '')], [d.jalan, 'unit jalan'], [d.ritBulan, 'rit bulan ini']])
      + daftarKartu((d.vendor || []).map(function (x) { return baris(x.jalan ? '--jl' : '--pk', x.v, '', x.jalan + ' dari ' + x.unit + ' unit jalan, bulan ini ' + ang(x.ritBulan, 0) + ' rit', ang(x.rit, 0), 'rit'); }), 'Belum ada data Sub Con bulan ini.');
  }
  function halTanggal() {
    var h = '<input type="date" class="dsaCari" data-d="tgl" aria-label="Pilih tanggal" max="' + esc(D.hariTambang || '') + '" value="' + esc(TGL || '') + '">';
    if (!TGL) return h + '<div class="dsaKosong">Pilih tanggal untuk melihat ritase hari itu.</div>';
    return h + dari('tanggal', function (d) {
      var A = (d.produksi && d.produksi.armada) || [], tot = A.reduce(function (t, x) { return t + n0(x.ritHari); }, 0);
      return tiga([[tot, 'rit']].concat(A.length > 1 ? A.map(function (x) { return [x.ritHari, labelA(x.a)]; }) : []).concat([[(d.units || []).length, 'unit jalan']]))
        + daftarKartu((d.units || []).map(function (u) { return baris('--jl', u.l, '', '', ang(u.rit, 0), 'rit'); }), 'Tidak ada ritase yang tercatat di tanggal ini.');
    }, TGL);
  }

  function saringUnit() {
    var q = CARI.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return (D.units || []).filter(function (u) {
      if (SARING !== 'semua' && u.st !== SARING) return false;
      if (ARMADA && !tronSaja() && u.a !== ARMADA) return false;
      if (q && String(u.l || '').toUpperCase().replace(/[^A-Z0-9]/g, '').indexOf(q) < 0) return false;
      return true;
    });
  }
  function ketUnit(u) {
    if (u.st === 'bd') return (u.sub === 'pending' && u.pd && u.pd.alasan ? u.pd.alasan + '. ' : '') + (u.k || '') + (u.u ? (u.k ? ', ' : '') + 'sudah ' + u.u : '') + (u.storing ? ' (storing)' : '');
    if (u.st === 'standby') return u.k || 'Diparkir, tidak dijalankan';
    return (u.pos ? u.pos + (u.sejak ? ' sejak ' + u.sejak : '') : '') || (u.st === 'jalan' ? 'Sudah ada rit hari ini' : 'Belum ada rit hari ini');
  }
  function subUnit(u) { var S = ST[u.st] || ST.siap; return u.st === 'bd' ? (SUB[u.sub] || S.n) : S.n; }
  function kelasUnit(u) { return 's-' + (ST[u.st] ? u.st : 'siap'); }
  function nomor(u) { return String(u.l || '').replace(/^WHL\s*/i, '') || String(u.l || ''); }
  function kartuUnit(u) {
    var S = ST[u.st] || ST.siap, ket = ketUnit(u), sub = subUnit(u), r = n0(u.rit) || n0(u.ritGps), kanan = r ? '<span class="dsaRt"><b>' + ang(r, 0) + '</b>rit</span>' : '';
    return '<button type="button" class="dsaU ' + kelasUnit(u) + '" data-d="unit:' + esc(u.l) + '" style="--c:var(' + S.c + ')"><span class="nl">' + esc(nomor(u)) + '</span><span class="dsaKr"><span class="dsaLb st">' + esc(sub) + '</span>' + (ket ? '<span class="dsaKt">' + esc(ket) + '</span>' : '') + '</span>' + kanan + '</button>';
  }
  /* papan nomor: rusak = baris lengkap; status lain = ubin nomor, ketuk untuk rincian. Saat mencari semua jadi baris. */
  function ubinUnit(u) { var r = n0(u.rit) || n0(u.ritGps); return '<button type="button" class="' + kelasUnit(u) + '" data-d="unit:' + esc(u.l) + '" aria-label="' + esc(u.l + ', ' + subUnit(u)) + (r ? ', ' + ang(r, 0) + ' rit' : '') + '">' + esc(nomor(u)) + (r ? '<small>' + ang(r, 0) + ' rit</small>' : '') + '</button>'; }
  function htmlDaftar() {
    var L = saringUnit(); if (!L.length) return '<div class="dsaKosong">Tidak ada unit yang cocok.</div>';
    if (CARI) return '<div class="dsaKartu" style="padding:2px 14px"><div class="dsaDaftar">' + L.map(kartuUnit).join('') + '</div></div>';
    return ['bd', 'jalan', 'siap', 'standby'].map(function (k) {
      var X = L.filter(function (u) { return (ST[u.st] ? u.st : 'siap') === k; }); if (!X.length) return '';
      return '<div class="dsaJd">' + ST[k].n + '<small>' + X.length + ' unit</small></div>' + (k === 'bd' ? '<div class="dsaKartu" style="padding:2px 14px"><div class="dsaDaftar">' + X.map(kartuUnit).join('') + '</div></div>' : '<div class="d3Papan">' + X.map(ubinUnit).join('') + '</div>');
    }).join('');
  }
  function lembarRinci() {
    var u = RINCI && (D.units || []).filter(function (x) { return x.l === RINCI; })[0]; if (!u) return '';
    var S = ST[u.st] || ST.siap, r = n0(u.rit) || n0(u.ritGps);
    return '<div class="dsaTirai" data-d="rinci-tutup"><div class="dsaLembar" role="dialog" aria-label="Rincian ' + esc(u.l) + '" data-d="diam"><h3>' + esc(u.l) + '<small>' + esc(labelA(u.a)) + '</small></h3>'
      + '<div class="dsaArti" style="--c:var(' + S.c + ')"><span class="ik">' + gbr(S.ik, 1) + '</span><div><b>' + esc(subUnit(u)) + '</b>' + esc(ketUnit(u)) + '</div></div>'
      + '<div class="dsaBaris"><span>Hari ini</span><b>' + (r ? ang(r, 0) + ' rit' : '–') + '</b></div>' + (u.ritMtd != null ? '<div class="dsaBaris"><span>Bulan ini</span><b>' + ang(u.ritMtd, 0) + ' rit' + (n0(u.tonMtd) ? ', ' + ang(u.tonMtd, 0) + ' ton' : '') + '</b></div>' : '')
      + '<button type="button" class="dsaTbl" data-d="rinci-tutup">Tutup</button></div></div>';
  }
  function halUnit() {
    if (D.cepat && !D.ringkas) return tungguUnit();
    var R = D.ringkas || {}, AR = Object.keys(R.perArmada || {}).filter(function (a) { return a && a !== 'Lain'; });
    var h = '<div class="dsaSaring">' + [['semua', 'Semua', R.total]].concat(['bd', 'jalan', 'siap', 'standby'].map(function (k) { return [k, ST[k].n, R[k]]; })).map(function (x) { return '<button type="button" data-d="saring:' + x[0] + '" class="' + (SARING === x[0] ? 'on' : '') + '">' + x[1] + ' ' + n0(x[2]) + '</button>'; }).join('') + '</div>';
    if (!tronSaja() && AR.length > 1) h += '<div class="dsaSaring">' + [''].concat(AR).map(function (a) { return '<button type="button" data-d="armada:' + esc(a) + '" class="' + (ARMADA === a ? 'on' : '') + '">' + (a ? esc(a) : 'Semua armada') + '</button>'; }).join('') + '</div>';
    h += '<input type="search" class="dsaCari hb" data-d="cari" placeholder="Cari nomor lambung, mis. 1019" value="' + esc(CARI) + '" autocomplete="off" inputmode="search">';
    return h + '<div class="dsaSemua">' + htmlDaftar() + '</div>';
  }

  /* ---------- aksi ---------- */
  function mundur() { if (RINCI) { RINCI = ''; lapis(); return true; } if (ARTI) { ARTI = false; lapis(); return true; } if (HAL !== 'utama') { bukaHal('utama'); return true; } return false; }
  function klik(ev) {
    var b = ev.target.closest('[data-d]'); if (!b || b.tagName === 'INPUT') return;
    var d = b.getAttribute('data-d'); if (d === 'diam') return; getar();
    if (d === 'kembali') { if (!mundur()) tutup(); return; }
    if (d === 'segar') { if (!memuat) { var ag = HAL === 'tanggal' ? TGL : ''; if (B[kunciB(HAL, ag)]) ambilBagian(HAL, ag, true); muat(true); } return; }
    if (d === 'lengkap') { lengkap(); return; }
    if (d === 'arti') { ARTI = true; lapis(); return; }
    if (d === 'arti-tutup') { ARTI = false; lapis(); return; }
    if (d === 'rinci-tutup') { RINCI = ''; lapis(); return; }
    if (d === 'p2h') { CTX.p2h(); return; }
    if (d.indexOf('hal:') === 0) { if (d === 'hal:unit') { SARING = 'semua'; ARMADA = ''; CARI = ''; } bukaHal(d.slice(4)); return; }
    if (d.indexOf('ulang:') === 0) { ambilBagian(d.slice(6), d === 'ulang:tanggal' ? TGL : '', true); return; }
    if (d.indexOf('unit-st:') === 0) { SARING = d.slice(8); ARMADA = ''; CARI = ''; bukaHal('unit'); return; }
    if (d.indexOf('hari:') === 0) { HARI = +d.slice(5); lapis(); return; }
    if (d.indexOf('saring:') === 0) { SARING = d.slice(7); lapis(); return; }
    if (d.indexOf('armada:') === 0) { ARMADA = d.slice(7); lapis(); return; }
    if (d.indexOf('unit:') === 0) {
      var l = d.slice(5), u = (D && D.units || []).filter(function (x) { return x.l === l; })[0];
      if (u && u.st === 'bd' && CTX && CTX.pk && CTX.pk(l)) return;
      if (u) { if (HAL !== 'unit') { SARING = u.st; ARMADA = ''; CARI = ''; bukaHal('unit'); } RINCI = l; lapis(); }
    }
  }
  function ketik(ev) {
    var t = ev.target, d = t && t.getAttribute('data-d'); if (d !== 'cari') return;
    CARI = String(t.value || ''); /* value tidak diubah (huruf besar lewat CSS) */
    var w = el && el.querySelector('.dsaSemua'); if (w) w.innerHTML = htmlDaftar();
  }
  function ganti(ev) { var t = ev.target; if (!t || t.getAttribute('data-d') !== 'tgl' || !/^\d{4}-\d{2}-\d{2}$/.test(t.value) || t.value > D.hariTambang) return; TGL = t.value; ambilBagian('tanggal', TGL); lapis(); }

  window.WHL_DASHAPP = { boleh: boleh, buka: buka, kembali: kembali, hanyaTronton: hanyaTronton, rapikanSite: rapikanSite,
    _uji: { isi: function (d) { D = d; galat = ''; UL = ''; HAL = 'utama'; HARI = 0; RINCI = ''; }, panggung: function () { return PG; }, html: function () { return D ? isi() : ''; }, utama: function () { return utama(); }, saring: function (s, a, q) { SARING = s || 'semua'; ARMADA = a || ''; CARI = q || ''; }, unit: function () { return saringUnit(); } } };
})();
