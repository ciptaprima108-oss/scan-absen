/* kepala-cina-26des (Vanesa; Pak Fanza: "kasi temanya China", kilauan, efek 3D): kepala Beranda = truk Shacman WHL di depan Tembok Besar dan pagoda, 2 lapis bergeser beda laju (kedalaman),
 * kilau menyapu truk, lampion berayun, butir emas, hujan ikut cuaca (suasana.js). Menggantikan kepala-tambang-12des (video tambang). Hanya hiasan: aria-hidden, tidak menangkap sentuhan.
 * site-hidup-26des (Pak Fanza: "kasi efek mengkilat2, truk kasi alat gerak muat, ikutin cuaca di site siang malam hujan panas"): ekskavator memuat bak truk,
 *   gambar ikut MATAHARI di site (pagi / siang / sore / malam), lepas dari tema terang / gelap; panas, gerimis, hujan, petir dari data cuaca App; kilau bergiliran di kartu, logo, ikon.
 * exca-utuh-26des (Pak Fanza: "ganti yang baru, besar, caterpillar bagus"): alat UTUH, 40 bingkai foto (rantai, kabin, lengan, ember jadi satu gambar) digambar di kanvas; tidak ada bagian yang diputar sendiri. HP lemah = 1 gambar diam.
 * Gerak cuma transform / opacity; berhenti saat menu lain terbuka, digulir lewat, app di latar, baterai <= 20%. Mode hemat / kurangi gerak / HP lemah = gambar diam.
 * Tambahan: baris cuaca (data pusatKegiatanBeranda yang SUDAH diminta Beranda, tanpa panggilan baru; tidak ada data sah untuk site itu = tidak tampil) dan tombol suara (bawaan MATI, dibuat di HP, tanpa berkas). */
(function () {
  'use strict';
  var KP = document.getElementById('kpl'), S = window.WHL_SUASANA, SP = document.getElementById('kpSapa'), CR = document.getElementById('tCari');
  if (!KP || !S || !SP || KP.querySelector('.kpTb')) return;
  var U = 'img/cn/', terlihat = true, bat = false, waktu = '', kini = null, IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), w = document.createElement('div');
  w.className = 'kpTb cnTb'; w.setAttribute('aria-hidden', 'true'); KP.insertBefore(w, KP.firstChild);
  /* latar-buram-26des: alamat gambar membawa sidik isinya, supaya gambar rilis lama di HP tidak pernah tercampur dengan gambar rilis baru (ekskavator baru di atas latar lama = bercak buram). Ditulis alat sidik-gambar.cjs. */
  var SG = /*SG*/{"alat-jatuh-siang":"35654041","alat-muat-malam":"1ea12269","alat-muat-siang":"00b11174","basah-malam":"16c408a2","basah-siang":"a00e387b","exca-1":"ed03ed4f","exca-2":"ad2cdfaa","exca-3":"338591cc","exca-4":"47a521eb","exca-diam":"e5a0ad49","lampion-malam":"5fc212d5","lampion-siang":"1c4f50de","latar-malam":"72835ffc","latar-pagi":"ea84fbce","latar-siang":"a3cdbea2","latar-sore":"2d72b9d3","plakat-bd":"bd26900f","plakat-siap":"fa023aaf","plakat-standby":"a23b8b80","tanah-malam":"8937424d","tanah-siang":"10f11cec","topeng":"7d30e80a","truk-bd":"804bcf33","truk-malam":"e8a09dd4","truk-siang":"63d042e7","truk":"5cab093a"}/*GS*/;
  function gbr(n) { return U + n + '.webp' + (SG[n] ? '?v=' + SG[n] : ''); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* Boleh bergerak? Kurangi gerak, hemat data = selalu diam. HP Android kecil (<= 4 inti / <= 2 GB) juga diam.
   * iPhone TIDAK dinilai dari jumlah inti: WebKit selalu melaporkan paling banyak 2 inti di iOS, jadi iPhone baru pun terbaca "HP lemah" (inilah sebab kilau mati di iPhone sampai web 4.43.36).
   * Sesudah tenang, diukur dari TENGAH selang antar gambar (bukan rata-rata: sekali tersendat karena data masuk tidak dihitung). Baru dianggap berat sesudah 3 ukuran berturut-turut jelek, lalu dicoba lagi tiap 2 menit; satu ukuran jelek tidak mematikan selamanya. Mode Daya Rendah iPhone = 30 gambar/dtk yang rata, tetap jalan. */
  var H = document.documentElement, LANCAR = IOS ? true : null, UKUR = false, buruk = 0, coba = 0, lagi = 0;
  function dasar() { var c = navigator.connection, n = navigator, m = false; try { m = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* */ } return m || H.classList.contains('diam') || !!(c && c.saveData) || (!IOS && (S.lemah() || (n.hardwareConcurrency && n.hardwareConcurrency <= 4))); }
  function hemat() { return dasar() || (LANCAR == null ? H.classList.contains('hemat') : !LANCAR); }
  function selang(f) { var L = [], a = 0; requestAnimationFrame(function u(t) { if (a) L.push(t - a); a = t; if (L.length < 70) requestAnimationFrame(u); else { L.sort(function (x, y) { return x - y; }); f(jalan() ? L[35] : 0); } }); }
  function ukur() { if (UKUR || coba >= 8 || dasar() || !kini || !jalan() || Date.now() < lagi) return; UKUR = true; selang(function (m) { UKUR = false; if (!m) return; coba++; if (m <= (IOS ? 37 : 22)) { buruk = 0; LANCAR = true; lagi = Date.now() + 60000; } else { buruk++; lagi = Date.now() + (buruk < 3 ? 5000 : 120000); if (buruk >= 3 || LANCAR == null) LANCAR = false; } atur(); }); }
  setTimeout(ukur, 3500);
  function jalan() { return terlihat && !bat && !document.hidden && !KP.classList.contains('ringkas') && !document.querySelector('body > .lapis.tampil'); }
  function atur() { var h = hemat(); w.classList.toggle('diam', h); H.classList.toggle('cnHalus', !h); w.classList.toggle('jeda', !jalan()); if (!jalan()) SR.henti(); EX.segar(); }

  /* ---- gambar: dua lapis dimuat dulu, baru dipasang (larutan 1,2 dtk saat siang <-> malam) ---- */
  function gb(n, k, c) { return '<img' + (c ? ' class="' + c + '"' : '') + ' data-g="' + n + (k ? '-' + k : '') + '" alt="">'; }
  function ulang(n, t) { var h = ''; for (var i = 0; i < n; i++) h += t; return h; }
  function lapisan(k) {
    return '<div class="cnPg"><div class="cnGs cnJauh"><div class="cnGy"><img alt=""><div class="cnUd"><i></i><i></i></div></div></div><div class="cnBl"></div><div class="cnSi"><i></i></div>'
      + '<div class="cnMd"></div><div class="cnPt"><svg viewBox="0 0 60 150"><path d="M38 0L22 44l13 3-21 40 12 4L10 150"/><path d="M27 88l17 20-4 18" /></svg></div><div class="cnDb"><i></i><i></i></div><div class="cnLp a">' + gb('lampion', k) + '</div><div class="cnLp b">' + gb('lampion', k) + '</div>'
      + '<div class="cnGs cnDkt"><div class="cnGy"><img class="cnTn" alt=""><div class="exJ">' + gb('alat-jatuh', 'siang') + '</div><div class="exP"><i></i><i></i><i></i></div><div class="exA"><img data-g="exca-diam" alt=""><canvas width="620" height="482"></canvas></div>'
      + '<div class="cnFt"><div class="exH">' + gb('alat-muat', k) + '</div><div class="cnTr"><div class="cnTk"><img alt=""><div class="cnKl"><i></i></div></div><b class="cnSn s1"></b><b class="cnSn s2"></b><u class="cnKp k1"></u><u class="cnKp k2"></u><u class="cnKp k3"></u><u class="cnKp k4"></u><img class="cnBs" alt=""></div></div><div class="cnPc">' + ulang(14, '<i></i>') + '</div><div class="cnKb"><i></i></div></div></div>'
      + '<div class="snHj cnHj"><i></i><i></i></div><div class="cnFl"></div></div>';
  }
  function pasang() {
    var fz = S.kini().fase, k = fz === 'malam' ? 'malam' : 'siang'; if (fz === waktu) { cuacaLapis(); return; } waktu = fz;
    var d = document.createElement('div'), n = 0, batal = false, I, G; d.className = 'cnAd ' + k + ' f-' + fz; d.innerHTML = lapisan(k); I = [d.querySelector('.cnJauh img'), d.querySelector('.cnTn'), d.querySelector('.cnTk img')]; G = ['latar-' + fz, 'tanah-' + k, 'truk-' + k];
    I.forEach(function (im, i) {
      im.onload = function () { if (batal || waktu !== fz || ++n < 3) return; var lama = kini; kini = d; w.appendChild(d); if (lama) d.offsetWidth; else d.classList.add('langsung'); d.classList.add('ada'); KP.classList.add('adaTb', 'cnAda'); KP.classList.toggle('pagiTb', k === 'siang'); if (lama) setTimeout(function () { lama.remove(); }, 1400); EX.baru(); alat(d); cuacaLapis(); atur(); };
      im.onerror = function () { if (batal) return; batal = true; if (waktu === fz) waktu = kini ? kini.className.replace(/^.*\bf-(\w+).*$/, '$1') : ''; if (!kini) KP.classList.remove('adaTb', 'cnAda', 'pagiTb'); /* gambar gagal: kepala biru yang lama */ };
      im.src = gbr(G[i]);
    });
  }
  /* ekskavator menyusul sesudah kepala tampil: gambar diam utuh dulu, lalu 4 lembar bingkai. Waktunya memakai jam animasi truk (.cnTr, 9,6 dtk) supaya selalu cocok dengan batu bara jatuh dan ikut berhenti saat jeda. */
  var EX = (function () {
    var N = 40, L = [], muat = 0, gagal = false, raf = 0, akhir = -1, cv = null, W = 620, T = 482;
    function lunak(x) { return (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2; }
    /* 0 = ember tertutup di dekat badan, 39 = ember terbuka di atas bak */
    function pose(p) { return p < .24 ? 0 : p < .57 ? 36 * lunak((p - .24) / .33) : p < .72 ? 36 + 3 * lunak((p - .57) / .15) : 39 * (1 - lunak((p - .72) / .28)); }
    function ambil() { if (muat || gagal) return; muat = 1; for (var i = 1; i <= 4; i++) (function (i) { var im = new Image(); im.onload = function () { function ok() { L[i - 1] = im; if (++muat === 5) segar(); } if (im.decode) im.decode().then(ok, ok); else ok(); }; im.onerror = function () { gagal = true; }; im.src = gbr('exca-' + i); })(i); }
    function jam() { var t = kini && kini.querySelector('.cnTr'), a = t && t.getAnimations ? t.getAnimations()[0] : null, m = a && a.currentTime != null ? a.currentTime : performance.now(); return (m % 9600) / 9600; }
    /* lampu kerja di lengan (titik tengah x,y tiap bingkai) dan di badan, untuk malam */
    var LB = [234,387,237,387,241,387,243,387,248,387,250,388,252,388,254,388,255,388,257,388,259,388,260,389,263,389,265,390,266,390,268,390,269,390,271,391,272,391,273,391,274,391,274,391,275,392,275,392,275,391,275,391,275,391,275,391,275,391,275,391,275,391,275,391,275,391,276,392,276,392,276,392,276,392,276,392,276,392,276,392];
    var LM = [302,136,302,140,304,145,305,148,307,155,308,156,309,155,312,154,313,154,314,153,318,148,319,146,320,149,321,151,323,152,324,155,325,155,328,157,330,158,330,159,332,161,333,161,334,162,334,163,335,164,335,164,335,164,334,164,334,164,334,164,335,165,335,165,336,166,337,167,338,168,339,168,340,169,340,170,340,171,340,171], LO = [-11,-8,-40,5,16,9,35,-6];
    function pijar(c, x, y, r, k) { var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,248,226,' + k + ')'); g.addColorStop(.12, 'rgba(255,236,190,' + k * .8 + ')'); g.addColorStop(.3, 'rgba(255,206,120,' + k * .24 + ')'); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    /* n = nomor bingkai, atau -1 = gambar diam (ember terbuka) */
    function gambar(n) { var mlm = kini.classList.contains('malam'), kc = n + (mlm ? 'm' : 's'), b = kini.querySelector('.exA canvas'); if (!b || (kc === akhir && cv === b)) return; var im = n < 0 ? kini.querySelector('.exA img') : L[Math.floor(n / 10)], k = n % 10, c = b.getContext('2d'), i; if (!im || !im.complete || !im.naturalWidth) return;
      function t() { if (n < 0) c.drawImage(im, 0, 0, W, T); else c.drawImage(im, (k % 5) * W, Math.floor(k / 5) * T, W, T, 0, 0, W, T); }
      c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, T); if (mlm) { c.fillStyle = '#000'; c.fillRect(0, 0, W, T); } t();
      if (mlm) { c.globalCompositeOperation = 'multiply'; c.fillStyle = '#7e86a4'; c.fillRect(0, 0, W, T); c.globalCompositeOperation = 'destination-in'; t(); c.globalCompositeOperation = 'lighter'; var p = n < 0 ? N - 1 : n; for (i = 0; i < 4; i++) pijar(c, LM[p * 2] + LO[i * 2], LM[p * 2 + 1] + LO[i * 2 + 1], 74, .8); pijar(c, LB[p * 2], LB[p * 2 + 1], 60, .85); }
      cv = b; akhir = kc; }
    /* pergantian dari gambar diam ke bergerak terjadi saat ember terbuka, supaya tidak melompat; siklus (truk, batu bara, debu) dimajukan bersama ke saat itu supaya alat tidak lama diam */
    function maju() { if (!kini.getAnimations) return; var d = ((.7 - jam() + 1) % 1) * 9600; kini.getAnimations({ subtree: true }).forEach(function (a) { if (/^(cnTurun|ekH|ekJ|ekJg|ekD)$/.test(a.animationName || '') && a.currentTime != null) a.currentTime += d; }); }
    function putar() { raf = 0; if (muat < 5 || !kini || !kini.classList.contains('adaAlat') || hemat() || !jalan()) return; var f = Math.round(pose(jam())); if (f <= 37 && !kini.classList.contains('exGerak')) { maju(); f = Math.round(pose(jam())); } if (kini.classList.contains('exGerak') || f > 37) { gambar(f); kini.classList.add('exGerak'); } else gambar(-1); raf = requestAnimationFrame(putar); }
    function segar() { if (!kini || !kini.classList.contains('adaAlat')) return; if (hemat()) { kini.classList.remove('exGerak'); gambar(-1); return; } if (muat < 5) { gambar(-1); ambil(); return; } if (!raf) raf = requestAnimationFrame(putar); }
    return { segar: segar, baru: function () { akhir = -1; cv = null; }, status: function () { return { siap: muat === 5, bingkai: akhir, jalan: !!raf }; } };
  })();
  function alat(d) { var L = Array.prototype.slice.call(d.querySelectorAll('img[data-g]')), n = L.length; L.forEach(function (im) { im.onload = function () { if (!--n) { d.classList.add('adaAlat'); EX.segar(); } }; im.src = gbr(im.getAttribute('data-g')); }); }
  function cuacaLapis() {
    if (!kini) return; var s = S.kini(), h = kini.querySelector('.cnHj'), b = kini.querySelector('.cnBs'), T = kini.classList; T.toggle('hujan', !!s.hujan); T.toggle('mendung', !!s.mendung); T.toggle('gerimis', !!s.gerimis); T.toggle('badai', !!s.badai); T.toggle('cerah', !!s.cerah); T.toggle('panas', !!s.panas); KP.classList.toggle('hujanTb', !!s.hujan);
    if (s.hujan && !h.getAttribute('data-t')) { h.setAttribute('data-t', '1'); var t = S.tetes ? S.tetes() : ''; Array.prototype.forEach.call(h.children, function (x) { x.style.backgroundImage = t; }); }
    if (s.hujan && !b.getAttribute('src')) { b.onload = function () { b.classList.add('ada'); }; b.src = gbr('basah-' + (T.contains('malam') ? 'malam' : 'siang')); }
    if (s.panas) { var u = kini.querySelector('.cnUd'); if (!u.getAttribute('data-t')) { u.setAttribute('data-t', '1'); Array.prototype.forEach.call(u.children, function (x) { x.style.backgroundImage = 'url(' + gbr('latar-' + waktu) + ')'; }); } }
    h.style.setProperty('--dr', (.6 + s.deras * .4).toFixed(2)); SR.segar();
  }

  /* ---- kilau bergiliran: satu benda sekali jalan, hanya yang sedang kelihatan. Lapisan kilau dibuat, lewat, lalu dibuang; tidak menangkap sentuhan. ---- */
  var KL = (function () {
    var no = 0, ik = 0, hit = 0;
    function lihat(e) { if (!e) return false; var r = e.getBoundingClientRect(), t = window.innerHeight; return r.width > 0 && r.bottom > 70 && r.top < t - 80; }
    function siap() { return H.classList.contains('cnHalus') && !bat && !document.hidden && !KP.classList.contains('ringkas') && !document.querySelector('body > .lapis.tampil'); }
    function buat(e, k, lama, tunda) {
      if (!e || !e.animate || e.querySelector(':scope > .cnSk')) return; var s = document.createElement('span'), i = document.createElement('i'), an, z = k === 'tepi' ? ' scale(' + (Math.hypot(e.offsetWidth, e.offsetHeight) / 150).toFixed(2) + ')' : ''; s.className = 'cnSk ' + k; s.setAttribute('aria-hidden', 'true'); s.appendChild(i);
      if (getComputedStyle(e).position === 'static') e.classList.add('cnRel'); e.appendChild(s); hit++;
      an = i.animate(k === 'tepi' ? [{ transform: 'rotate(-60deg)' + z, opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .85 }, { transform: 'rotate(300deg)' + z, opacity: 0 }] : [{ transform: 'translate3d(-130%,0,0) skewX(-18deg)' }, { transform: 'translate3d(330%,0,0) skewX(-18deg)' }], { duration: lama, delay: tunda || 0, easing: k === 'tepi' ? 'linear' : 'cubic-bezier(.35,.1,.45,1)', fill: 'both' });
      function habis() { s.remove(); } an.onfinish = habis; setTimeout(habis, lama + (tunda || 0) + 900);
    }
    function semua(q) { return Array.prototype.filter.call(document.querySelectorAll(q), lihat); }
    var G = [
      function () { var i = kini && jalan() && kini.querySelector('.cnKl i'); if (!i || !i.animate) return false; hit++; i.animate([{ transform: 'translate3d(-140%,0,0) skewX(-14deg)' }, { transform: 'translate3d(660%,0,0) skewX(-14deg)' }], { duration: 2100, easing: 'cubic-bezier(.4,.1,.5,1)' }); return true; },
      function () { var a = semua('#kpl .kp-top .av')[0]; buat(a, 'kuat', 1000); return !!a; },
      function () { var a = semua('#isi .pnBeranda')[0]; buat(a, 'kuat', 1500); return !!a; },
      function () { var L = semua('#isi .kartu'); if (!L.length) return false; buat(L[no++ % L.length], 'tepi', 2600); return true; },
      function () { var L = semua('#gridBeranda .ly > span').slice(0, 12); L.forEach(function (x, i) { buat(x, 'ikon', 800, i * 130); }); return L.length > 0; },
      function () { var a = semua('#isi .afKartu')[0]; buat(a, 'lembut', 1700); return !!a; }
    ];
    function langkah() { var jeda = 1700; if (siap()) for (var c = 0; c < G.length; c++) { var g = ik++ % G.length; if (G[g]()) { jeda = g === 4 ? 2600 : g === 3 ? 2300 : 1900; break; } } setTimeout(langkah, jeda); }
    setTimeout(langkah, 1800); return { hitung: function () { return hit; } };
  })();

  /* ---- baris cuaca + tombol suara ---- */
  var CU = document.createElement('div'), isiCu = ''; CU.className = 'cnCu'; CU.innerHTML = '<button type="button" class="cnCb sembunyi" aria-label="Rincian cuaca"></button><button type="button" class="cnSr" aria-pressed="false" aria-label="Suara suasana, sedang mati"></button>'; SP.insertBefore(CU, CR);
  var CB = CU.children[0], TS = CU.children[1];
  CB.addEventListener('click', function () { if (window.WHL_KEGIATAN && window.WHL_KEGIATAN.bukaCuaca) window.WHL_KEGIATAN.bukaCuaca(false); });
  function koma(n) { return String(n).replace('.', ','); }
  /* cuaca-telang-27des: nama tempat cuaca di bawah sapaan (hanya site yang punya 'tempat', yaitu MURATARA) */
  var LK = document.createElement('div'), isiLk = ''; LK.className = 'cnLk sembunyi'; SP.insertBefore(LK, CU);
  function lokasi(r) {
    var n = S.tempat ? S.tempat() : '', h = n ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z"/></svg><span><b>' + esc(n) + '</b>' + (r && r.jam ? '<small>Cuaca jam ' + esc(String(r.jam).slice(0, 5).replace(':', '.')) + ' WIB</small>' : '') + '</span>' : '';
    if (h !== isiLk) { isiLk = h; LK.innerHTML = h; LK.classList.toggle('sembunyi', !h); }
  }
  function cuaca() {
    var r = S.rinci ? S.rinci() : null, h = ''; lokasi(r);
    if (r) { var t = r.t, K = []; if (t.hujanMm != null) K.push(['Hujan', koma(t.hujanMm) + ' mm']); var pl = t.peluangKini != null ? t.peluangKini : t.peluangHujanHariIni; if (pl != null) K.push(['Peluang', koma(pl) + '%']); /* cuaca-gabung-27des: peluang jam ini, bukan puncak seharian */ if (t.angin != null) K.push(['Angin', koma(t.angin) + ' km/j']);
      h = '<span class="cnU"><b>' + (t.suhu != null ? esc(koma(t.suhu)) + '°' : '–') + '</b><small>' + esc(t.label || 'Cuaca') + '</small></span>' + K.map(function (x) { return '<span class="cnK"><small>' + x[0] + '</small><b>' + esc(x[1]) + '</b></span>'; }).join('');
      CB.setAttribute('aria-label', 'Cuaca ' + (t.nama || '') + ': ' + (t.label || '') + ' ' + (t.suhu != null ? t.suhu + ' derajat' : '') + (r.jam ? ', data jam ' + r.jam : '') + '. Ketuk untuk rincian'); }
    if (h !== isiCu) { isiCu = h; CB.innerHTML = h; CB.classList.toggle('sembunyi', !h); }
  }

  /* ---- suara suasana: petikan kecapi nada pentatonik + rintik hujan kalau sedang hujan. Dibuat di HP. ---- */
  var SR = (function () {
    var AC = null, G = null, hj = null, jam = 0, nyala = false, N = [220, 246.94, 293.66, 329.63, 392, 440, 493.88, 587.33], di = 4;
    var IK = ['<path d="M4 9.5v5h3.2L12 19V5L7.2 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>', '<path d="M4 9.5v5h3.2L12 19V5L7.2 9.5z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/>'];
    function gambar() { TS.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + IK[nyala ? 1 : 0] + '</svg>'; TS.setAttribute('aria-pressed', String(nyala)); TS.setAttribute('aria-label', 'Suara suasana, sedang ' + (nyala ? 'nyala' : 'mati')); }
    function petik(f, v, t) { var sr = AC.sampleRate, n = Math.round(sr / f), L = Math.round(sr * 2.4), b = AC.createBuffer(1, L, sr), d = b.getChannelData(0), i, s = AC.createBufferSource(), g = AC.createGain(); for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1); for (i = 1; i < n; i++) d[i] = (d[i] + d[i - 1]) * .5; for (i = n; i < L; i++) d[i] = (d[i - n] + d[i - n + 1 > 0 ? i - n + 1 : 0]) * .4985; for (i = L - 2000; i < L; i++) d[i] *= (L - i) / 2000; s.buffer = b; g.gain.value = v; s.connect(g); g.connect(G); s.start(t); }
    function langkah() { if (!nyala || !AC) return; var t = AC.currentTime + .05; di = Math.max(0, Math.min(N.length - 1, di + Math.floor(Math.random() * 5) - 2)); petik(N[di], .5, t); if (Math.random() < .35) petik(N[di] / 2, .3, t + .02); if (Math.random() < .3) petik(N[Math.min(N.length - 1, di + 1)], .3, t + .22); jam = setTimeout(langkah, 520 + Math.floor(Math.random() * 3) * 430); }
    function rintik() { if (!AC || !nyala) return; var ada = !!S.kini().hujan; if (ada && !hj) { var L = AC.sampleRate * 3, b = AC.createBuffer(1, L, AC.sampleRate), d = b.getChannelData(0), i, f = AC.createBiquadFilter(), g = AC.createGain(); for (i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (.35 + (Math.random() > .9993 ? 2 : 0)); hj = AC.createBufferSource(); hj.buffer = b; hj.loop = true; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .5; g.gain.value = .32; hj.connect(f); f.connect(g); g.connect(G); hj.start(); } else if (!ada && hj) { hj.stop(); hj = null; } }
    function mulai() { var A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { AC = new A(); G = AC.createGain(); G.gain.value = .0001; G.gain.exponentialRampToValueAtTime(.3, AC.currentTime + .8); G.connect(AC.destination); if (AC.resume) AC.resume(); nyala = true; gambar(); rintik(); langkah(); } catch (e) { henti(); } }
    function henti() { if (!nyala && !AC) return; nyala = false; clearTimeout(jam); hj = null; var a = AC; AC = null; if (a) try { a.close(); } catch (e) { /* */ } gambar(); }
    TS.addEventListener('click', function () { if (nyala) henti(); else mulai(); }); gambar();
    return { henti: henti, segar: rintik, nyala: function () { return nyala; } };
  })();

  /* ---- kedalaman saat digulir: gunung tertinggal, truk ikut layar ---- */
  var raf = 0; function gulir() { if (raf || !kini || w.classList.contains('diam') || w.classList.contains('jeda')) return; raf = requestAnimationFrame(function () { raf = 0; if (!kini) return; var y = Math.max(0, Math.min(500, window.pageYOffset || document.documentElement.scrollTop || 0)), G = kini.querySelectorAll('.cnGy'); G[0].style.transform = 'translate3d(0,' + (y * .22).toFixed(1) + 'px,0)'; G[1].style.transform = 'translate3d(0,' + (y * .05).toFixed(1) + 'px,0)'; }); }
  window.addEventListener('scroll', gulir, { passive: true });

  if (window.IntersectionObserver) new IntersectionObserver(function (e) { terlihat = e[e.length - 1].isIntersecting; atur(); }, { threshold: .08 }).observe(KP);
  if (window.MutationObserver) { var rk = KP.classList.contains('ringkas'); new MutationObserver(function () { var r = KP.classList.contains('ringkas'); if (r !== rk) { rk = r; atur(); } }).observe(KP, { attributes: true, attributeFilter: ['class'] }); new MutationObserver(function () { pasang(); atur(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); }
  document.addEventListener('transitionend', function (e) { var t = e.target; if (t.parentNode === document.body && t.classList && t.classList.contains('lapis')) atur(); });
  document.addEventListener('visibilitychange', atur); S.saat(pasang);
  if (navigator.getBattery) navigator.getBattery().then(function (b) { function c() { bat = !b.charging && b.level <= .2; atur(); } c(); b.addEventListener('levelchange', c); b.addEventListener('chargingchange', c); }, function () { /* */ });
  setInterval(function () { if (!document.hidden && !KP.classList.contains('ringkas')) { cuaca(); atur(); ukur(); } }, 3000);
  pasang(); cuaca();
  window.WHL_KEPALA = { status: function () { return { gambar: !!kini && KP.classList.contains('adaTb'), waktu: waktu, alat: !!(kini && kini.classList.contains('adaAlat')), kelas: kini ? kini.className : '', ios: IOS, lancar: LANCAR, kilau: KL.hitung(), hujan: !!(kini && kini.classList.contains('hujan')), main: !w.classList.contains('jeda') && !w.classList.contains('diam'), diam: w.classList.contains('diam'), suara: SR.nyala(), exca: EX.status() }; }, segar: function () { pasang(); cuaca(); atur(); } };
})();
