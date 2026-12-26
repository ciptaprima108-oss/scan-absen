/* kepala-cina-26des (Vanesa; Pak Fanza: "kasi temanya China", kilauan, efek 3D): kepala Beranda = truk Shacman WHL di depan Tembok Besar dan pagoda, 2 lapis bergeser beda laju (kedalaman),
 * kilau menyapu truk, lampion berayun, butir emas, hujan ikut cuaca (suasana.js). Menggantikan kepala-tambang-12des (video tambang). Hanya hiasan: aria-hidden, tidak menangkap sentuhan.
 * Gerak cuma transform / opacity; berhenti saat menu lain terbuka, digulir lewat, app di latar, baterai <= 20%. Mode hemat / kurangi gerak / HP lemah = gambar diam.
 * Tambahan: baris cuaca (data pusatKegiatanBeranda yang SUDAH diminta Beranda, tanpa panggilan baru; tidak ada data sah untuk site itu = tidak tampil) dan tombol suara (bawaan MATI, dibuat di HP, tanpa berkas). */
(function () {
  'use strict';
  var KP = document.getElementById('kpl'), S = window.WHL_SUASANA, SP = document.getElementById('kpSapa'), CR = document.getElementById('tCari');
  if (!KP || !S || !SP || KP.querySelector('.kpTb')) return;
  var U = 'img/cn/', terlihat = true, bat = false, waktu = '', kini = null, w = document.createElement('div'), F = ['latar', 'depan'];
  w.className = 'kpTb cnTb'; w.setAttribute('aria-hidden', 'true'); KP.insertBefore(w, KP.firstChild);
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function malam() { var m = S.mode(); return m === 'otomatis' ? S.kini().malam : m === 'gelap'; }
  /* Boleh bergerak? Kurangi gerak, hemat data, HP kecil (<= 4 inti / <= 2 GB) = selalu diam, sama dengan rasa.js. Selain itu diputus dari ukuran: rasa.js mengukur 0,6 dtk SAAT App masih memuat (HP bagus pun sering kelihatan tersendat),
   * jadi di sini diukur lagi sesudah tenang, lalu sekali lagi dengan gerak menyala. Di bawah 45 gambar/dtk = kembali diam. */
  var H = document.documentElement, LANCAR = null, UKUR = false;
  function dasar() { var c = navigator.connection, n = navigator, m = false; try { m = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* */ } return m || S.lemah() || H.classList.contains('diam') || (n.hardwareConcurrency && n.hardwareConcurrency <= 4) || !!(c && c.saveData); }
  function hemat() { return dasar() || (LANCAR == null ? H.classList.contains('hemat') : !LANCAR); }
  function fps(f) { var a = 0, n = 0; requestAnimationFrame(function u(t) { if (!a) a = t; else n++; if (t - a < 1000) requestAnimationFrame(u); else f(jalan() ? n * 1000 / (t - a) : 0); }); }
  function ukur() { if (UKUR || LANCAR === false || dasar() || !kini || !jalan()) return; UKUR = true; fps(function (a) { if (!a) { UKUR = false; return; } LANCAR = a >= 45; atur(); if (!LANCAR) return; setTimeout(function () { fps(function (b) { if (!b) { UKUR = false; return; } LANCAR = b >= 45; atur(); }); }, 1500); }); }
  setTimeout(ukur, 3500);
  function jalan() { return terlihat && !bat && !document.hidden && !KP.classList.contains('ringkas') && !document.querySelector('body > .lapis.tampil'); }
  function atur() { var h = hemat(); w.classList.toggle('diam', h); H.classList.toggle('cnHalus', !h); w.classList.toggle('jeda', !jalan()); if (!jalan()) SR.henti(); }

  /* ---- gambar: dua lapis dimuat dulu, baru dipasang (larutan 1,2 dtk saat siang <-> malam) ---- */
  function lapisan() {
    return '<div class="cnPg"><div class="cnGs cnJauh"><div class="cnGy"><img alt=""></div></div><div class="cnBl"></div>'
      + '<div class="cnMd"></div><div class="cnDb"><i></i><i></i></div><div class="cnLp a"><img src="' + U + 'lampion.webp" alt=""></div><div class="cnLp b"><img src="' + U + 'lampion.webp" alt=""></div>'
      + '<div class="cnGs cnDkt"><div class="cnGy"><img alt=""><div class="cnKl"><i></i></div><b class="cnSn s1"></b><b class="cnSn s2"></b><u class="cnKp k1"></u><u class="cnKp k2"></u><u class="cnKp k3"></u><u class="cnKp k4"></u></div></div><div class="snHj cnHj"><i></i><i></i></div></div>';
  }
  function pasang() {
    var k = malam() ? 'malam' : 'siang'; if (k === waktu) { cuacaLapis(); return; } waktu = k;
    var d = document.createElement('div'), n = 0, batal = false, I; d.className = 'cnAd ' + k; d.innerHTML = lapisan(); I = [d.querySelector('.cnJauh img'), d.querySelector('.cnDkt img')];
    I.forEach(function (im, i) {
      im.onload = function () { if (batal || waktu !== k || ++n < 2) return; var lama = kini; kini = d; w.appendChild(d); if (lama) d.offsetWidth; else d.classList.add('langsung'); d.classList.add('ada'); KP.classList.add('adaTb', 'cnAda'); KP.classList.toggle('pagiTb', k === 'siang'); if (lama) setTimeout(function () { lama.remove(); }, 1400); cuacaLapis(); atur(); };
      im.onerror = function () { if (batal) return; batal = true; if (waktu === k) waktu = kini ? (kini.classList.contains('malam') ? 'malam' : 'siang') : ''; if (!kini) KP.classList.remove('adaTb', 'cnAda', 'pagiTb'); /* gambar gagal: kepala biru yang lama */ };
      im.src = U + F[i] + '-' + k + '.webp';
    });
  }
  function cuacaLapis() {
    if (!kini) return; var s = S.kini(), h = kini.querySelector('.cnHj'); kini.classList.toggle('hujan', !!s.hujan); kini.classList.toggle('mendung', !!s.mendung);
    if (s.hujan && !h.getAttribute('data-t')) { h.setAttribute('data-t', '1'); var t = S.tetes ? S.tetes() : ''; Array.prototype.forEach.call(h.children, function (x) { x.style.backgroundImage = t; }); } h.style.setProperty('--dr', (.55 + s.deras * .45).toFixed(2)); SR.segar();
  }

  /* ---- baris cuaca + tombol suara ---- */
  var CU = document.createElement('div'), isiCu = ''; CU.className = 'cnCu'; CU.innerHTML = '<button type="button" class="cnCb sembunyi" aria-label="Rincian cuaca"></button><button type="button" class="cnSr" aria-pressed="false" aria-label="Suara suasana, sedang mati"></button>'; SP.insertBefore(CU, CR);
  var CB = CU.children[0], TS = CU.children[1];
  CB.addEventListener('click', function () { if (window.WHL_KEGIATAN && window.WHL_KEGIATAN.bukaCuaca) window.WHL_KEGIATAN.bukaCuaca(false); });
  function koma(n) { return String(n).replace('.', ','); }
  function cuaca() {
    var r = S.rinci ? S.rinci() : null, h = '';
    if (r) { var t = r.t, K = []; if (t.hujanMm != null) K.push(['Hujan', koma(t.hujanMm) + ' mm']); if (t.peluangHujanHariIni != null) K.push(['Peluang', koma(t.peluangHujanHariIni) + '%']); if (t.angin != null) K.push(['Angin', koma(t.angin) + ' km/j']);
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
  if (window.MutationObserver) { var rk = KP.classList.contains('ringkas'); new MutationObserver(function () { var r = KP.classList.contains('ringkas'); if (r !== rk) { rk = r; atur(); } }).observe(KP, { attributes: true, attributeFilter: ['class'] }); new MutationObserver(function () { pasang(); atur(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-tema'] }); }
  document.addEventListener('transitionend', function (e) { var t = e.target; if (t.parentNode === document.body && t.classList && t.classList.contains('lapis')) atur(); });
  document.addEventListener('visibilitychange', atur); S.saat(pasang);
  if (navigator.getBattery) navigator.getBattery().then(function (b) { function c() { bat = !b.charging && b.level <= .2; atur(); } c(); b.addEventListener('levelchange', c); b.addEventListener('chargingchange', c); }, function () { /* */ });
  setInterval(function () { if (!document.hidden && !KP.classList.contains('ringkas')) { cuaca(); atur(); if (LANCAR == null) ukur(); } }, 3000);
  pasang(); cuaca();
  window.WHL_KEPALA = { status: function () { return { gambar: !!kini && KP.classList.contains('adaTb'), waktu: waktu, hujan: !!(kini && kini.classList.contains('hujan')), main: !w.classList.contains('jeda') && !w.classList.contains('diam'), diam: w.classList.contains('diam'), suara: SR.nyala() }; }, segar: function () { pasang(); cuaca(); atur(); } };
})();
