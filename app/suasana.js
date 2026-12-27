/* suasana-12des (Vanesa): siang/malam dan hujan untuk latar App, SUMBER SAMA dengan GPS 3D (blok JAM & CUACA BENERAN di gps.html):
 * - siang/malam = posisi matahari dihitung dari jam + koordinat site (rumus gmPosisiMatahari_, bukan jam tetap, bukan citra satelit).
 * - cuaca = Open-Meteo, dibaca dari balasan pusatKegiatanBeranda yang SUDAH diminta Beranda (titik KM 107). TIDAK ada panggilan baru.
 * - cuaca tak ada / gagal / lebih dari 2 jam / titik bukan milik site aktif = cerah sesuai jam.
 * Tema: 'otomatis' (bawaan) ikut siang/malam; 'gelap' / 'terang' pilihan orang dihormati. */
(function () {
  'use strict';
  var K_MODE = 'whlTemaMode', K_CUACA = 'whlSuasana', BASI = 2 * 3600000, RAD = Math.PI / 180;
  /* titik: nama titik di balasan server yang sah untuk site itu. MTB = 'Bayung Lencir' (cuaca-mtb-26des); titik bernama 'Site' TIDAK diterima di MTB karena itu cuaca SERVO dari server lama. Server lama / titik lain = jam saja. */
  var SITE = { SERVO: { lat: -3.67, lng: 103.68, titik: ['KM 107', 'Site'] }, MTB: { lat: -2.162, lng: 103.712, titik: ['Bayung Lencir'], tempat: 'Telang, Bayung Lencir' } /* cuaca-telang-27des: titik Pak Fanza, simpang B80 Telang */ };
  var HUJAN = [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99]; /* daftar hujanKode GPS 3D */
  function baca(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function tulis(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } }
  function matahari(ms, lat, lng) { /* = gmPosisiMatahari_ : tinggi matahari (radian) */
    var n = ms / 86400000 + 2440587.5 - 2451545, L = (280.46 + .9856474 * n) % 360, g = ((357.528 + .9856003 * n) % 360) * RAD;
    var lam = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 4e-7 * n) * RAD, ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var H = ((((18.697374558 + 24.06570982441908 * n) % 24 + 24) % 24) * 15 + lng) * RAD - ra, p = lat * RAD;
    return Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
  }
  function siteKode() { if (window.WHL_SUASANA_SITE) return window.WHL_SUASANA_SITE; var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); return (s && s.kode) || 'SERVO'; }
  function kini() { return window.WHL_SUASANA_UJI_MS || Date.now(); }
  function cuaca(kode) { /* { kode, hujan, ms } atau null */
    var S = SITE[kode], d = window.WHL_SUASANA_CUACA || (window.WHL_KEGIATAN && window.WHL_KEGIATAN.data && window.WHL_KEGIATAN.data()), c = d && (d.cuaca || (d.titik && d)), h = null;
    if (!S || !S.titik.length) return null;
    if (c) {
      if (c.ok === false || c.basi || !(c.titik || []).length) { tulis(K_CUACA + kode, ''); return null; }
      var t = c.titik.filter(function (x) { return S.titik.indexOf(x.nama) >= 0; })[0], ms = Date.parse(String(c.diperbarui || '') + (/(Z|[+-]\d\d:?\d\d)$/.test(c.diperbarui || '') ? '' : '+07:00'));
      if (t && t.kode != null && ms) { h = { kode: +t.kode, hujan: +t.hujanMm || 0, suhu: t.suhu == null ? null : +t.suhu, ms: ms }; tulis(K_CUACA + kode, JSON.stringify(h)); }
    } else { try { h = JSON.parse(baca(K_CUACA + kode) || 'null'); } catch (e) { h = null; } } /* App baru dibuka: cuaca terakhir, supaya latar tidak berganti sesudah tampil */
    return h && kini() - h.ms < BASI && h.ms - kini() < 600000 ? h : null;
  }
  function hitung() {
    var kode = siteKode(), S = SITE[kode] || SITE.SERVO, el = matahari(kini(), S.lat, S.lng), c = cuaca(kode), k = c ? c.kode : 1, hj = HUJAN.indexOf(k) >= 0, jam = new Date(kini() + 7 * 3600000).getUTCHours();
    /* site-hidup-26des: fase = pagi / siang / sore / malam menurut tinggi matahari di site (batas ± 24 derajat); badai hanya kode petir 95 ke atas; panas hanya kalau ADA data cuaca cerah >= 31 derajat di siang hari */
    var fase = el < .01 ? 'malam' : el >= .42 ? 'siang' : jam < 12 ? 'pagi' : 'sore';
    return { site: kode, fase: fase, badai: hj && k >= 95, gerimis: hj && k <= 57, cerah: k <= 2, panas: !!c && k <= 2 && c.suhu >= 31 && (fase === 'siang' || fase === 'sore'), malam: el < .01, senja: el >= .01 && el < .2, hujan: hj, deras: hj ? Math.max(.15, Math.min(1, c.hujan / 4 + (k >= 63 ? .4 : 0) + (k >= 95 ? .3 : 0))) : 0, mendung: !hj && (k === 3 || k === 45 || k === 48), cuacaJam: c ? new Date(c.ms).toISOString() : '', sumber: c ? 'matahari + Open-Meteo' : 'matahari saja' };
  }
  /* ---- tema ---- */
  function mode() { var m = baca(K_MODE); return m === 'gelap' || m === 'terang' ? m : 'otomatis'; }
  function tema() { var m = mode(); return m === 'otomatis' ? (kini_.malam ? 'gelap' : 'terang') : m; }
  var kini_ = hitung(), dengar = [];
  function kunci(s) { return [tema(), s.malam, s.senja, s.hujan, Math.round(s.deras * 4), s.mendung, s.fase, s.badai, s.gerimis, s.panas].join(); }
  var akhir = kunci(kini_);
  function segar() { kini_ = hitung(); var k = kunci(kini_); if (k === akhir) return; akhir = k; dengar.forEach(function (f) { try { f(kini_); } catch (e) { /* */ } }); }
  setInterval(function () { if (!document.hidden) segar(); }, 20000); [1500, 4000, 9000].forEach(function (t) { setTimeout(segar, t); }); /* hitungan di HP saja, tidak memanggil server */
  document.addEventListener('visibilitychange', function () { if (!document.hidden) segar(); });

  /* ---- panggung: gambar diam -> video -> lapisan hujan. Berganti dengan larutan 1,2 dtk. ---- */
  function pelan() { var c = navigator.connection; return !!(c && (c.saveData || /2g/.test(c.effectiveType || ''))); }
  function tanpaGerak() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches); }
  function lemah() { return (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2); }
  var ubin = null;
  function tetes() { /* ubin tetes hujan dibuat sekali di HP, tanpa berkas */
    if (ubin) return ubin; var c = document.createElement('canvas'), W = 300, H = 400, g, i, r = 7; c.width = W; c.height = H; g = c.getContext('2d'); if (!g) return '';
    function acak() { r = (r * 16807) % 2147483647; return r / 2147483647; } g.lineCap = 'round';
    for (i = 0; i < 74; i++) { var x = acak() * W, y = acak() * H, p = 16 + acak() * 34, a = .25 + acak() * .6; g.lineWidth = .7 + acak() * .9;
      [0, -H].forEach(function (dy) { [0, W].forEach(function (dx) { var G = g.createLinearGradient(0, y + dy, 0, y + dy + p); G.addColorStop(0, 'rgba(235,243,252,0)'); G.addColorStop(1, 'rgba(235,243,252,' + a + ')'); g.strokeStyle = G; g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx - p * .12, y + dy + p); g.stroke(); }); }); }
    ubin = 'url(' + c.toDataURL() + ')'; return ubin;
  }
  function Panggung(w, nama, o) { /* w = wadah, nama = 'beranda' | 'dash', o = { terlihat(), siap(malam), gagal() } */
    o = o || {}; var U = o.folder || window.WHL_KEPALA_FOLDER || 'img/', hemat = false, gagalV = false, kulit = null, apa = '', hancur = false, bat = null, SIMPAN = 'whl-latar-2';
    function lepas(k) { var v = k && k.querySelector('video'), u = v && v.src; if (v) { v.pause(); v.removeAttribute('src'); v.load(); } if (u && /^blob:/.test(u)) URL.revokeObjectURL(u); if (k) k.remove(); } /* video dan gambarnya benar-benar dilepas dari ingatan */
    function pakaiMalam(s) { var m = mode(); return m === 'otomatis' ? s.malam : m === 'gelap'; }
    function boleh() { return !gagalV && !hemat && !document.hidden && !tanpaGerak() && (!o.terlihat || o.terlihat()); }
    function ambil(u) {
      if (!window.caches || !window.fetch || /^file/.test(location.protocol)) return Promise.resolve(u);
      return caches.open(SIMPAN).then(function (c) { return c.match(u).then(function (r) { return r || fetch(u).then(function (b) { if (!b.ok) throw new Error('video'); return c.put(u, b.clone()).then(function () { return b; }, function () { return b; }); }); }); }).then(function (r) { return r.blob(); }).then(function (b) { return URL.createObjectURL(b); });
    }
    function pasang(s) {
      var mlm = pakaiMalam(s), wk = mlm ? 'malam' : 'siang', dasar = U + 'whl-' + nama + '-' + wk, baru = document.createElement('div'), im = new Image(), lama = kulit;
      if (apa !== wk) { apa = wk; kulit = baru; baru.className = 'snLt'; im.alt = ''; baru.appendChild(im);
        im.onload = function () { if (hancur || kulit !== baru) return; w.appendChild(baru); if (lama) { baru.offsetWidth; } baru.classList.add('snAda'); if (!lama) baru.classList.add('snLs'); if (o.siap) o.siap(mlm); cuacaLapis(baru, dasar); if (lama) setTimeout(function () { lepas(lama); }, 1400); setTimeout(function () { if (kulit === baru) putar(baru, dasar); }, 600); };
        im.onerror = function () { if (kulit !== baru) return; if (lama) { kulit = lama; } else { kulit = null; if (o.gagal) o.gagal(); } }; im.src = dasar + '.webp';
      } else if (kulit && kulit.parentNode) cuacaLapis(kulit, dasar);
    }
    function cuacaLapis(k, dasar) {
      var s = kini_, b = k.querySelector('.snBs'), h = k.querySelector('.snHj');
      if (s.hujan && !b) { b = new Image(); b.className = 'snBs'; b.alt = ''; h = document.createElement('div'); h.className = 'snHj'; h.innerHTML = '<i></i><i></i>'; k.appendChild(b); k.appendChild(h);
        var t = tetes(); Array.prototype.forEach.call(h.children, function (x) { x.style.backgroundImage = t; }); b.onload = function () { k.classList.add('hujan'); }; b.onerror = function () { b.remove(); h.remove(); }; b.src = ((window.WHL_KONFIG || {}).ASET_JAUH || '') + dasar + '-basah.webp'; /* fix-apk-macet-14des */ }
      else k.classList.toggle('hujan', !!s.hujan);
      if (h) h.style.setProperty('--dr', (.5 + s.deras * .5).toFixed(2)); k.classList.toggle('mendung', s.mendung); k.classList.toggle('senja', s.senja && !s.hujan && !s.mendung && mode() === 'otomatis'); atur();
    }
    function putar(k, dasar) {
      if (gagalV || pelan() || tanpaGerak() || lemah()) return; var v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.disableRemotePlayback = true; v.tabIndex = -1;
      ['muted', 'playsinline', 'webkit-playsinline', 'loop'].forEach(function (a) { v.setAttribute(a, ''); }); v.addEventListener('playing', function () { v.classList.add('snMain'); }); function batal() { if (hancur || !k.contains(v) && v.src) return; if (kulit === k) gagalV = true; if (/^blob:/.test(v.src)) URL.revokeObjectURL(v.src); v.remove(); } v.addEventListener('error', batal);
      ambil(((window.WHL_KONFIG || {}).ASET_JAUH || '') + dasar + '.mp4').then(function (u) { if (kulit !== k || hancur) { if (/^blob:/.test(u)) URL.revokeObjectURL(u); return; } v.src = u; k.insertBefore(v, k.children[1] || null); atur(); }, batal);
    }
    function atur() { if (!kulit || hancur) return; var b = boleh(), v = kulit.querySelector('video'); w.classList.toggle('jeda', !b && !(gagalV && !document.hidden && !hemat && !tanpaGerak()) || pelan() || !!lemah()); if (v && v.src) { if (b) { var p = v.play(); if (p && p.catch) p.catch(function () { /* mode daya rendah iPhone */ }); } else v.pause(); } }
    function ganti(s) { if (hancur) return; if (!document.contains(w)) { buang(); return; } pasang(s); }
    function cekBat() { hemat = !bat.charging && bat.level <= .2; atur(); }
    function buang() { if (hancur) return; hancur = true; lepas(kulit); kulit = null; dengar = dengar.filter(function (f) { return f !== ganti; }); document.removeEventListener('visibilitychange', atur); if (bat) { bat.removeEventListener('levelchange', cekBat); bat.removeEventListener('chargingchange', cekBat); } w.innerHTML = ''; }
    dengar.push(ganti); document.addEventListener('visibilitychange', atur);
    if (navigator.getBattery) navigator.getBattery().then(function (b) { if (hancur) return; bat = b; cekBat(); b.addEventListener('levelchange', cekBat); b.addEventListener('chargingchange', cekBat); }, function () { /* */ });
    pasang(kini_);
    return { atur: atur, buang: buang, status: function () { var v = kulit && kulit.querySelector('video'); return { gambar: !!(kulit && kulit.parentNode), waktu: apa, hujan: !!(kulit && kulit.classList.contains('hujan')), video: !!v, main: !!(v && !v.paused), gagal: gagalV }; } };
  }
  if (baca(K_MODE) && document.documentElement) document.documentElement.setAttribute('data-tema', tema()); /* sebelum layar pertama digambar: tidak berkedip */
  /* kepala-cina-26des: rincian cuaca untuk baris di kepala Beranda; syarat sama dengan cuaca(): titik milik site aktif, tidak basi */
  function rinci() { var kode = siteKode(), S = SITE[kode], d = window.WHL_SUASANA_CUACA || (window.WHL_KEGIATAN && window.WHL_KEGIATAN.data && window.WHL_KEGIATAN.data()), c = d && (d.cuaca || (d.titik && d)), t = S && S.titik.length && c && c.ok !== false && cuaca(kode) ? (c.titik || []).filter(function (x) { return S.titik.indexOf(x.nama) >= 0; })[0] : null; return t ? { t: t, jam: c.jam || '' } : null; }
  window.WHL_SUASANA = { tetes: tetes, rinci: rinci, tempat: function () { return (SITE[siteKode()] || {}).tempat || ''; }, kini: function () { return kini_; }, segar: segar, mode: mode, tema: tema, pernah: function () { return !!baca(K_MODE); }, aturMode: function (m) { tulis(K_MODE, m); segar(); }, saat: function (f) { dengar.push(f); }, pendengar: function () { return dengar.length; }, lemah: function () { return lemah() || tanpaGerak(); }, panggung: Panggung, hitung: hitung, matahari: matahari };
})();
