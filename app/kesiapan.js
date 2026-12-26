/* kesiapan-unit-26des (Vanesa; Pak Fanza): "Kesiapan unit" di Beranda, satu plakat berlivery WHL per unit. BD dulu (paling lama di depan), lalu Ready, lalu Standby.
 * Data: pos.units dari ringkasanPusat yang SUDAH dibaca Beranda (tanpa panggilan baru). Ready = total dikurangi unit yang tiket perbaikannya terbuka (rumus RFU yang sama dengan "Armada hari ini" dan Asisten Saya).
 * Lama BD = umur tiket perbaikan yang terbuka (mnt / u dari server). Server tidak mengirim umurnya = cuma tertulis BD, tidak dikarang. */
(function () {
  'use strict';
  var MULA = 12, BUKA = false, CTX = null, L = [];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function menit(u) { if (u.mnt != null && isFinite(Number(u.mnt))) return Number(u.mnt); var t = String(u.u || ''), m = 0, a, ada = false; if ((a = t.match(/(\d+)\s*hr/))) { m += +a[1] * 1440; ada = true; } if ((a = t.match(/(\d+)\s*jam/))) { m += +a[1] * 60; ada = true; } if ((a = t.match(/(\d+)\s*mnt/))) { m += +a[1]; ada = true; } return ada ? m : null; }
  function jenis(u) { return u.s === 'nunggu' || u.s === 'dikerjakan' ? 'bd' : u.s === 'standby' ? 'standby' : u.s === 'service' ? 'service' : 'siap'; } /* service: hanya dari Ruang Pantau (pantau-gaya-apk-26des) */
  function lama(m) { return m == null ? '' : m >= 1440 ? Math.floor(m / 1440) + ' hari' : m >= 60 ? Math.floor(m / 60) + ' jam' : Math.max(1, Math.round(m)) + ' mnt'; }
  function nomor(l) { return String(l || '').replace(/^WHL\s*[- ]?\s*(?=\d)/i, '').trim(); }
  function susun(U) {
    var R = { bd: 0, service: 1, siap: 2, standby: 3 };
    return (U || []).map(function (u) { var j = jenis(u); return { u: u, j: j, m: j === 'bd' ? menit(u) : null, n: nomor(u.l) }; }).sort(function (a, b) { return R[a.j] - R[b.j] || (a.j === 'bd' ? (b.m == null ? -1 : b.m) - (a.m == null ? -1 : a.m) : 0) || a.n.localeCompare(b.n, 'id', { numeric: true }); });
  }
  function ubin(x, i) {
    var t = x.j === 'bd' ? ('BD ' + lama(x.m)).trim() : x.j === 'standby' ? 'Standby' : x.j === 'service' ? 'Service' : 'Ready';
    return '<button type="button" class="ksU ' + (x.j === 'service' ? 'standby' : x.j) + (x.n.length > 5 ? ' pj' : '') + '" data-ksu="' + i + '" style="--i:' + (i % 12) + '" aria-label="' + esc(x.u.l) + ', ' + esc(t) + '"><img src="img/cn/truk' + (x.j === 'bd' ? '-bd' : '') + '.webp" alt="" decoding="async"><span class="ksP"><b>' + esc(x.n) + '</b><small>' + esc(t) + '</small></span></button>';
  }
  function isi() {
    var bd = L.filter(function (x) { return x.j === 'bd'; }).length, sb = L.filter(function (x) { return x.j === 'standby'; }).length, sv = L.filter(function (x) { return x.j === 'service'; }).length, n = L.length, mula = Math.max(MULA, Math.min(n, Math.ceil(bd / 4) * 4)), T = BUKA ? L : L.slice(0, mula);
    return '<div class="ksJ"><b>Kesiapan unit</b><span><i>' + (n - bd - sv) + '</i> dari ' + n + ' ready</span></div>'
      + '<div class="ksL"><span class="bd">BD ' + bd + '</span><span class="siap">Ready ' + (n - bd - sv) + '</span>' + (sv ? '<span class="standby">Service ' + sv + '</span>' : '') + (sb ? '<span class="standby">' + 'termasuk ' + sb + ' standby</span>' : '') + (CTX && CTX.contoh ? CTX.contoh : '') + '</div>'
      + '<div class="ksG">' + T.map(ubin).join('') + '</div>' + (n > mula ? '<button type="button" class="ksB" data-ksb="1" aria-expanded="' + BUKA + '">' + (BUKA ? 'Ringkas lagi' : 'Lihat semua ' + n + ' unit') + '</button>' : '');
  }
  function html(U, ctx) { CTX = ctx || CTX; L = susun(U); if (!L.length) return ''; return '<section class="kartu ksK" id="ksKartu" aria-label="Kesiapan unit">' + isi() + '</section>'; }
  function rinci(x) {
    var u = x.u, W = window.WHL_3D, B = [], S = { siap: 'Sudah dicek', belum: 'Belum ada catatan Pos Kontrol hari ini', nunggu: 'Menunggu mekanik', dikerjakan: 'Sedang diperbaiki', standby: 'Standby' };
    B.push(['Status', CTX.status ? CTX.status(u) : S[u.s] || u.s || '-']); if (u.a) B.push(['Armada', u.a]); if (x.j === 'bd') B.push(['Lama tiket terbuka', x.m == null ? 'belum tercatat' : CTX.teksMenit(x.m)]);
    if (u.k) B.push([x.j === 'bd' ? 'Keluhan' : 'Catatan', u.k]); if (u.lok) B.push(['Lokasi', u.lok]); if (u.mek) B.push(['Mekanik', u.mek]); if (x.j === 'bd' && u.jamMasuk) B.push(['Masuk Pos Kontrol', u.jamMasuk]);
    var label = x.j === 'bd' ? 'Unit BD' : x.j === 'standby' ? 'Unit standby' : x.j === 'service' ? 'Unit service' : 'Unit ready';
    CTX.lembar((W && W.puncak ? W.puncak({ label: label, angkaHtml: esc(u.l), gambar: 'trukWhl' }) : '<h3>' + label + ' ' + esc(u.l) + '</h3>') + '<div class="ksR">' + B.map(function (b) { return '<div><small>' + esc(b[0]) + '</small><b>' + esc(b[1]) + '</b></div>'; }).join('') + '</div>'
      + (CTX.bolehUnit ? '<button type="button" class="tKecil" data-ke="tab:unit" style="width:100%;margin-top:12px">Buka daftar unit</button>' : '') + '<button type="button" class="tKecil" data-aksi="tutup" style="width:100%;margin-top:8px">Tutup</button>');
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-ksu],[data-ksb]'), K = document.getElementById('ksKartu'); if (!t || !K || !K.contains(t)) return;
    if (t.hasAttribute('data-ksb')) { BUKA = !BUKA; K.innerHTML = isi(); if (!BUKA && K.scrollIntoView) K.scrollIntoView({ block: 'nearest' }); return; }
    var x = L[+t.getAttribute('data-ksu')]; if (x && CTX) rinci(x);
  });
  /* kilau plakat hanya jalan saat kartunya terlihat dan tidak ada menu lain di atasnya */
  var io = null, amati = null; function pantau() { var K = document.getElementById('ksKartu'); if (!K) return; if (K !== amati && window.IntersectionObserver) { if (io) io.disconnect(); amati = K; io = new IntersectionObserver(function (e) { K.setAttribute('data-l', e[e.length - 1].isIntersecting ? '1' : ''); K.classList.toggle('main', !!K.getAttribute('data-l') && !document.hidden); }); io.observe(K); } K.classList.toggle('main', !!K.getAttribute('data-l') && !document.hidden && !document.querySelector('body > .lapis.tampil')); }
  setInterval(function () { if (!document.hidden) pantau(); }, 1500); document.addEventListener('visibilitychange', pantau);
  window.WHL_KESIAPAN = { html: html, susun: susun, lama: lama, lupakan: function () { BUKA = false; L = []; CTX = null; } };
})();
