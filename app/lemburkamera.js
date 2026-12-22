/* WHL App — KAMERA FOTO LEMBUR (v4.20, lembur-aturan-12des, Hesti 12 Des 2026; Reza "4 wajib": foto lembur wajib dari kamera, bukan galeri).
 * WHL_LEMBURKAM.ambil({maks, mutu}) -> Promise: { besar, kecil } (b64 JPG tanpa awalan) atau null (dibatalkan). Kamera belakang dibuka DI DALAM App
 * (getUserMedia, sama seperti absen.html) sehingga tidak ada tombol galeri / berkas di Android maupun iPhone. Foto diberi cap waktu HP.
 * Izin ditolak / kamera dipakai App lain -> pesan cara membuka izin + Coba lagi. Layar absen pulang TIDAK memakai file ini.
 * Tombol Back Android = .ksnKp .kb (app.js WHL_KEMBALI). Tanpa alert/confirm/prompt. Foto hanya di memori. */
(function () {
  'use strict';
  var el = null, stream = null, putus = null, OPS = null, HASIL = null, JAGA = null /* bersih-bug-23des */, giliran = 0, senter = false, jam = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function gaya() {
    if (document.getElementById('lkmGaya')) return; var st = document.createElement('style'); st.id = 'lkmGaya';
    st.textContent = 'html body > .lapis.lkmLapis{z-index:2147482500;left:0;background:#0b1622;color:#fff;transform:none;opacity:1}'
      + '.lkmLihat{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:#000;margin:10px;border-radius:18px;overflow:hidden;position:relative}.lkmLihat video,.lkmLihat img{width:100%;height:100%;object-fit:contain;display:block}'
      + '.lkmInfo{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:22px;font-size:15px;line-height:1.55;font-weight:700;color:#fff;white-space:pre-line}'
      + '.lkmBwh{flex:none;display:flex;gap:10px;padding:4px 14px calc(18px + env(safe-area-inset-bottom));max-width:560px;width:100%;margin:0 auto;box-sizing:border-box}.lkmBwh button{flex:1;min-height:56px;border-radius:16px;font-weight:900;font-size:16px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff}.lkmBwh button.u{background:#1565c0;border:0;flex:2}.lkmBwh button:disabled{opacity:.45}'
      + '.lkmKet{flex:none;text-align:center;font-size:12.5px;line-height:1.45;opacity:.85;padding:0 18px 10px}';
    document.head.appendChild(st);
  }
  function henti() {
    giliran++; if (jam) { clearTimeout(jam); jam = 0; }
    if (stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* */ } stream = null; }
    senter = false;
  }
  /* bersih-bug-23des: layar dibuang dari luar (kunci 4 jam / sesi habis) -> kamera ikut mati saat itu juga, tombol Buka kamera hidup lagi */
  function jagaSapu() { if (!window.MutationObserver) return; JAGA = new MutationObserver(function () { if (el && !document.body.contains(el)) selesai(null); }); JAGA.observe(document.body, { childList: true }); }
  function selesai(h) { if (JAGA) { JAGA.disconnect(); JAGA = null; } henti(); document.removeEventListener('visibilitychange', tampak); if (el) { el.remove(); el = null; } HASIL = null; var p = putus; putus = null; if (p) p(h || null); }
  function pesanGalat(e) {
    var n = String((e && e.name) || ''), ios = /iPhone|iPad|iPod/.test(navigator.userAgent || '');
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return 'Izin kamera ditolak, jadi foto belum bisa diambil.\n\n' + (ios ? 'iPhone: buka Pengaturan, cari Safari (atau App WHL), lalu Kamera > Izinkan.' : 'Android: Setelan HP > Aplikasi > App WHL (atau Chrome) > Izin > Kamera > Izinkan.') + '\n\nSesudah itu kembali ke sini dan ketuk Coba lagi.';
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') return 'Kamera tidak ditemukan di perangkat ini. Ajukan lembur dari HP yang ada kameranya.';
    if (n === 'NotReadableError' || n === 'AbortError' || n === 'TrackStartError') return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi kamera / video call, lalu ketuk Coba lagi.';
    if (n === 'TidakAda') return 'Kamera di dalam App tidak didukung di sini. Perbarui App WHL, atau buka lewat Chrome / Safari terbaru.';
    return 'Kamera belum bisa dibuka. Ketuk Coba lagi. Kalau tetap gagal, tutup App lalu buka lagi.';
  }
  function bingkai(tengah, bawah, ket) {
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-m="batal" aria-label="Kembali">‹</button><div class="nm">Foto bukti lembur<b>Ambil dari kamera</b></div></div><div class="lkmLihat">' + tengah + '</div><div class="lkmKet">' + ket + '</div><div class="lkmBwh">' + bawah + '</div>';
  }
  function kotakPesan(teks, ket) { henti(); if (el) bingkai('<div class="lkmInfo" role="alert">' + esc(teks) + '</div>', '<button type="button" data-m="batal">Kembali</button><button type="button" class="u" data-m="ulang">Coba lagi</button>', ket); }
  function gagal(e) { kotakPesan(pesanGalat(e), 'Absen pulang tetap bisa. Lembur masih bisa diajukan susulan sesudah izin kamera dibuka.'); }
  function nyalakan() {
    henti(); HASIL = null; var g = giliran;
    bingkai('<video playsinline muted autoplay></video><div class="lkmInfo">Menyalakan kamera…\nIzinkan kamera kalau diminta.</div>', '<button type="button" data-m="senter" style="display:none">🔦 Senter</button><button type="button" class="u" data-m="jepret" disabled>📷 Jepret</button>', 'Foto pekerjaan / unit / lokasi lembur sekarang. Galeri dan foto lama tidak bisa dipakai.');
    var M = navigator.mediaDevices; if (!M || !M.getUserMedia) { gagal({ name: 'TidakAda' }); return; }
    M.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }).then(function (s) {
      if (g !== giliran || !el) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; var v = el.querySelector('video'), n = 0; v.muted = true; v.srcObject = s; var p = v.play(); if (p && p.catch) p.catch(function () { /* */ });
      (function cek() {
        if (g !== giliran || !el) return;
        if (v.videoWidth > 0 && v.readyState >= 2) {
          var i = el.querySelector('.lkmInfo'), b = el.querySelector('[data-m="jepret"]'); if (i) i.remove(); if (b) b.disabled = false;
          try {
            var t = s.getVideoTracks()[0], c = t.getCapabilities ? t.getCapabilities() : {}; if (c.torch) el.querySelector('[data-m="senter"]').style.display = '';
            t.onended = function () { if (g === giliran && !HASIL) gagal({ name: 'NotReadableError' }); };
          } catch (e) { /* */ }
          return;
        }
        if (++n > 60) { gagal({ name: 'NotReadableError' }); return; }
        jam = setTimeout(cek, 200);
      })();
    }, function (e) { if (g === giliran) gagal(e); });
  }
  function gelap(c) { /* kamera diblokir dari setelan privasi = gambar hitam total */
    var k = document.createElement('canvas'); k.width = 32; k.height = 32; var x = k.getContext('2d'); x.drawImage(c, 0, 0, 32, 32);
    var d = x.getImageData(0, 0, 32, 32).data, m = 0; for (var i = 0; i < d.length; i += 4) m = Math.max(m, d[i], d[i + 1], d[i + 2]); return m < 12;
  }
  function dua(n) { return ('0' + n).slice(-2); }
  function gambar(v, maks, cap) {
    var s = Math.min(1, maks / Math.max(v.videoWidth, v.videoHeight)), w = Math.max(1, Math.round(v.videoWidth * s)), h = Math.max(1, Math.round(v.videoHeight * s)), c = document.createElement('canvas');
    c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(v, 0, 0, w, h); if (gelap(c)) return null;
    if (cap) { var f = Math.max(13, Math.round(w / 34)); g.font = 'bold ' + f + 'px sans-serif'; var lw = g.measureText(cap).width + f; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, h - f * 1.8, lw, f * 1.8); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(cap, f / 2, h - f * 0.9); }
    return c;
  }
  function jepret() {
    var v = el && el.querySelector('video'); if (!v || !v.videoWidth) return;
    var d = new Date(), cap = 'Kamera App WHL · ' + dua(d.getDate()) + '/' + dua(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + dua(d.getHours()) + '.' + dua(d.getMinutes()), a, b;
    try { a = gambar(v, OPS.maks || 1024, cap); b = gambar(v, 360, ''); } catch (e) { gagal(e); return; }
    if (!a || !b) { kotakPesan('Foto hitam total. Cek lensa tidak tertutup, kamera tidak diblokir di setelan HP, dan ada cahaya.', ''); return; }
    HASIL = { besar: a.toDataURL('image/jpeg', OPS.mutu || 0.68).split(',')[1], kecil: b.toDataURL('image/jpeg', 0.6).split(',')[1] };
    henti();
    bingkai('<img alt="Foto yang baru diambil" src="data:image/jpeg;base64,' + HASIL.besar + '">', '<button type="button" data-m="ulang">Foto ulang</button><button type="button" class="u" data-m="pakai">✓ Pakai foto ini</button>', 'Pastikan pekerjaan / unit terlihat jelas.');
  }
  function klik(ev) {
    var t = ev.target.closest('[data-m]'); if (!t) return; ev.stopPropagation(); var a = t.getAttribute('data-m');
    if (a === 'batal') selesai(null); else if (a === 'ulang') nyalakan(); else if (a === 'jepret') jepret(); else if (a === 'pakai' && HASIL) selesai(HASIL);
    else if (a === 'senter' && stream) { senter = !senter; try { stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: senter }] }).catch(function () { /* */ }); } catch (e) { /* */ } }
  }
  /* App ke latar = kamera dimatikan; kembali = dinyalakan lagi (juga sesudah izin dibuka di Setelan). */
  function tampak() { if (!el || HASIL) return; if (document.hidden) { if (stream) henti(); } else if (!stream && !jam) nyalakan(); }
  function ambil(o) {
    if (el && !document.body.contains(el)) selesai(null); /* bersih-bug-23des */
    if (el) return Promise.resolve(null);
    OPS = o || {}; gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis lkmLapis tampil'; el.addEventListener('click', klik); document.body.appendChild(el); jagaSapu();
    document.addEventListener('visibilitychange', tampak);
    return new Promise(function (ok) { putus = ok; nyalakan(); });
  }
  window.WHL_LEMBURKAM = { versi: 'lembur-aturan-12des', ambil: ambil, tutup: function () { if (el) selesai(null); }, pesan: pesanGalat };
})();
