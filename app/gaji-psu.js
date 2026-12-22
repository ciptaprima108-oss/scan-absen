/* gaji-psu.js — gaji-mudah-mtb-22des (Dodi, 22 Des 2026). HANYA MURATARA, dibuka dari layar Gaji driver MURATARA (gaji-mtb.js).
   Unggah, bereskan yang beda, klop, dan tutup bulan pindah ke halaman Gaji Input DO MURATARA. Di sini cuma melihat keadaannya + tombol ke sana.
   Reza: "pokoknya tergsntung dia ada ngga di file ... Begitupun nanti di bayung dengan file Psu".
   Server: gjPsuDaftar (GajiPsuMtb.gs, INPUTDO MTB), baca saja. SERVO tidak terpengaruh. */
(function () {
  'use strict';
  var K = window.WHL_KONFIG || {}, O = null, el = null, per = '', D = null, galat = '', memuat = false, urut = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function bulan(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? NB[+m[2] - 1] + ' ' + m[1] : String(p || '-'); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? +m[3] + ' ' + NB[+m[2] - 1].slice(0, 3) : String(t || '-'); }
  function muat() {
    var no = ++urut; memuat = true; galat = ''; gambar();
    O.panggil('gjPsuDaftar', { bulan: per }, 60000).then(function (h) { if (no !== urut) return; memuat = false; if (!h || !h.ok) galat = (h && h.pesan) || 'Belum bisa dimuat.'; else D = h; gambar(); },
      function (e) { if (no !== urut) return; memuat = false; galat = e.message || 'Belum bisa dimuat.'; gambar(); });
  }
  function keInputDo() {
    var u = K.INPUTDO, A = window.AndroidDownloader, w = null; if (!u) { if (O.roti) O.roti('Alamat Input DO belum ada.'); return; } u += (u.indexOf('?') < 0 ? '?' : '&') + 'hal=gaji';
    if (!navigator.onLine) { if (O.roti) O.roti('Tidak ada internet.'); return; }
    if (A && typeof A.bukaWeb === 'function') { try { A.bukaWeb(u); return; } catch (e) { /* lanjut */ } }
    try { var C = window.Capacitor; if (C && C.getPlatform && C.getPlatform() === 'ios' && C.Plugins && C.Plugins.WhlAsli) { C.Plugins.WhlAsli.bukaWeb({ url: u }); return; } } catch (e2) { /* lanjut */ }
    try { w = window.open(u, '_blank'); if (w) w.opener = null; } catch (e3) { w = null; } if (!w) window.location.href = u;
  }
  function baris(a, b, k) { return '<div class="gjmR"><span>' + esc(a) + (k ? '<small>' + esc(k) + '</small>' : '') + '</span><b>' + esc(b) + '</b></div>'; }
  function hal() {
    var G = D && D.gm, n = (G && G.n) || {}, h = '<div class="kartu"><span class="gjmSub" style="display:block;margin-top:0">Rekonsil PSU ' + esc(bulan(per)) + '</span>'
      + '<p class="gjmKet">Gaji ikut file PSU: rit yang ada di file bulan ini dibayar bulan ini. Yang tidak ada dibawa ke bulan depan waktu bulannya ditutup.</p>'
      + '<button type="button" class="tUtama" data-p="buka" style="width:100%;min-height:54px;margin-top:10px">Buka halaman Gaji di Input DO</button><p class="gjmKet">Unggah file, bereskan yang beda, dan tutup bulan semuanya di sana. Masuk pakai login admin Input DO.</p></div>';
    if (galat) h += '<div class="kartu gjmGalat" role="alert"><p>' + esc(galat) + '</p><button type="button" class="tKecil" data-p="ulang" style="min-height:44px;margin-top:8px">Coba lagi</button></div>';
    if (memuat && !D) return h + '<div class="kartu"><p class="gjmKet" style="margin:0" role="status">Memuat…</p></div>';
    if (!D) return h;
    if (G) h += '<div class="kartu"><span class="gjmSub" style="display:block;margin-top:0">Keadaan sekarang</span>' + baris('Status', G.ditutup ? 'Sudah ditutup' : G.klop ? 'Klop sampai ' + tgl(G.klop.sampai) : 'Belum klop', G.klop && !G.ditutup ? 'oleh ' + G.klop.oleh : '') + baris('File masuk sampai', G.sampai > G.lewat ? 'tanggal ' + G.sampai : 'belum ada', G.lewat ? 'tanggal 1 sampai ' + G.lewat + ' sebelum sistem App' : '')
      + baris('Klop', (n.K || 0) + ' DO') + baris('Beda', (n.B || 0) + ' DO', n.B ? 'perlu dibereskan di Input DO' : '') + (n.S ? baris('Beda, dibiarkan', n.S + ' DO', 'sudah diputuskan admin') : '') + baris('Belum di rekap', (n.N || 0) + ' DO') + (n.D ? baris('Ada di file, DO belum balik', n.D + ' trip') : '') + (n.T ? baris('Terbawa ke bulan depan', n.T + ' DO') : '') + '</div>';
    h += '<div class="kartu"><span class="gjmSub" style="display:block;margin-top:0">File PSU ' + esc(bulan(per)) + '</span>' + (D.nyala === false ? '<p class="gjmKet">Rekonsil sedang dimatikan.</p>' : '')
      + (D.file && D.file.length ? D.file.map(function (f) { var kr = f.rit && f.terbaca !== f.rit; return '<div class="gjmRinci">' + baris(tgl(f.awal) + ' – ' + tgl(f.akhir), f.terbaca + ' rit' + (f.rit ? ' dari ' + f.rit : ''), f.nama) + (kr ? '<p class="gjmMinusKet">Jumlah rit tidak sama dengan BA.</p>' : '') + '<p class="gjmKet" style="margin-top:4px">' + (/PDF|FOTO/i.test(f.jenis) ? 'Dari foto / PDF' : 'Excel') + ' · ' + esc(f.oleh || '') + ' · ' + esc(tgl(f.diunggah)) + '</p></div>'; }).join('') : '<p class="gjmKet">Belum ada file bulan ini.</p>') + '</div>';
    return h;
  }
  function gambar() { if (!el) return; var g = el.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0; el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-p="tutup" aria-label="Kembali">‹</button><div class="nm">MURATARA<b>Rekonsil PSU</b></div></div><div class="ksnIsi">' + hal() + '</div>'; g = el.querySelector('.ksnIsi'); if (g) g.scrollTop = y; }
  function klik(ev) { var b = ev.target.closest('[data-p]'), n; if (!b || !el || !el.contains(b)) return; n = b.getAttribute('data-p'); if (n === 'tutup') tutup(); else if (n === 'buka') keInputDo(); else if (n === 'ulang') muat(); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && el && !memuat) muat(); }); /* kembali dari Input DO: segarkan */
  function buka(o) { if (el && !document.body.contains(el)) lupakan(); O = o || {}; per = O.periode || per; D = null; galat = ''; if (!el) { el = document.createElement('div'); el.className = 'lapis ksnLapis gjmLapis'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Rekonsil PSU'); document.body.appendChild(el); var e = el; requestAnimationFrame(function () { e.classList.add('tampil'); }); el.addEventListener('click', klik); } gambar(); muat(); }
  function tutup() { if (!el) return false; var e = el; el = null; urut++; memuat = false; e.remove(); if (O && O.berubah) O.berubah(); return true; }
  /** bersih-bug-23des: dibuang tanpa memuat ulang layar gaji (O.berubah tidak dipanggil) */
  function lupakan() { if (el) { el.remove(); el = null; } urut++; memuat = false; O = D = null; per = galat = ''; }
  window.WHL_GAJIPSU = { buka: buka, tutup: tutup, lupakan: lupakan, terbuka: function () { return !!el; }, _uji: { hal: hal, set: function (d, x) { D = d; per = x || per; } } };
})();
