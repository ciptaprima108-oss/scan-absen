/* WHL App — SCAN KERTAS DO lewat kamera HP (app-isi-do-simpel-13des, Dodi 13 Des 2026). SERVO + MURATARA.
 * WHL_ADMSCAN.buka({ terima(teks) -> {kenal, selesai, html}, dua(teks) -> true = harus terbaca sama 2x, judul, html, tutup() }) : kamera langsung
 * WHL_ADMSCAN.foto(berkas) -> Promise<[teks]> : baca barcode dari foto.
 * Pembaca = zxing-wasm versi yang sama dengan halaman web Input DO, dijalankan di bingkai terpisah (sandbox) yang tidak bisa menyentuh
 * sesi / data App; yang dikirim ke sana cuma gambar. Pustaka gagal dimuat -> pembaca bawaan HP (BarcodeDetector) kalau ada.
 * Foto & gambar kamera hanya di memori HP, tidak diunggah. Tanpa alert/confirm/prompt. */
(function () {
  'use strict';
  var SRC = 'https:' + '/' + '/cdn.jsdelivr.net/npm/zxing-wasm@2.2.4/dist/iife/reader/index.js';
  var OPSI = { tryHarder: true, maxNumberOfSymbols: 8, formats: ['Code128', 'Code39', 'Code93', 'Codabar', 'ITF', 'EAN-13', 'EAN-8', 'UPC-A', 'UPC-E', 'QRCode'] };
  var el = null, O = null, stream = null, giliran = 0, kali = {}, sibuk = false, kotak = null, siapJanji = null, tunggu = {}, no = 0, W3 = window.WHL_3D, JAGA = null; /* bersih-bug-23des */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- pembaca ---------- */
  function siap() {
    if (siapJanji) return siapJanji;
    siapJanji = new Promise(function (ok, gagal) {
      var t = setTimeout(function () { gagal(new Error('pustaka')); }, 15000);
      kotak = document.createElement('iframe'); kotak.setAttribute('sandbox', 'allow-scripts'); kotak.setAttribute('aria-hidden', 'true'); kotak.tabIndex = -1; kotak.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden';
      window.addEventListener('message', function terimaPesan(ev) {
        if (!kotak || ev.source !== kotak.contentWindow || !ev.data) return; var d = ev.data;
        if (d.siap === 1) { clearTimeout(t); ok('zxing'); } else if (d.siap === 0) { clearTimeout(t); gagal(new Error('pustaka')); }
        else if (tunggu[d.no]) { var j = tunggu[d.no]; delete tunggu[d.no]; if (d.galat) j[1](new Error(String(d.galat).slice(0, 120))); else j[0]((d.teks || []).map(String)); }
      });
      kotak.srcdoc = '<!DOCTYPE html><meta charset="utf-8"><body><script src="' + SRC + '"><\/script><script>(function(){var P=parent;if(typeof ZXingWASM==="undefined"){P.postMessage({siap:0},"*");return;}'
        + 'addEventListener("message",function(e){if(e.source!==P)return;var d=e.data;ZXingWASM.readBarcodes(d.g,' + JSON.stringify(OPSI) + ').then(function(h){P.postMessage({no:d.no,teks:h.filter(function(r){return r.isValid&&r.text;}).map(function(r){return r.text;})},"*");},function(x){P.postMessage({no:d.no,galat:String(x&&x.message||x)},"*");});});'
        + 'P.postMessage({siap:1},"*");})();<\/script></body>';
      document.body.appendChild(kotak);
    }).catch(function (e) {
      if (kotak) { kotak.remove(); kotak = null; }
      if (window.BarcodeDetector) return 'hp';
      siapJanji = null; throw e;
    });
    return siapJanji;
  }
  function baca(g) {
    return siap().then(function (cara) {
      if (cara === 'hp') return new window.BarcodeDetector({ formats: ['code_128', 'qr_code'] }).detect(g).then(function (h) { return h.map(function (x) { return x.rawValue; }); });
      return new Promise(function (ok, gagal) { var n = ++no; tunggu[n] = [ok, gagal]; kotak.contentWindow.postMessage({ no: n, g: g }, '*', g.data && g.data.buffer ? [g.data.buffer] : []); setTimeout(function () { if (tunggu[n]) { delete tunggu[n]; gagal(new Error('Pembacaan terlalu lama.')); } }, 20000); });
    });
  }
  function potong(sumber, sx, sy, sw, sh, skala) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * skala)); c.height = Math.max(1, Math.round(sh * skala)); var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(sumber, sx, sy, sw, sh, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height); }
  /** foto: beberapa ukuran + potongan 3x3, sama dengan varianGambar() halaman web. cukup(teks[]) = true -> berhenti lebih cepat. */
  function foto(berkas, cukup) {
    return new Promise(function (ok, gagal) { var i = new Image(), u = URL.createObjectURL(berkas); i.onload = function () { URL.revokeObjectURL(u); ok(i); }; i.onerror = function () { URL.revokeObjectURL(u); gagal(new Error('Foto tidak bisa dibuka.')); }; i.src = u; }).then(function (g) {
      var W = g.naturalWidth, H = g.naturalHeight, M = Math.max(W, H), L = [[0, 0, W, H, Math.min(1600 / M, 2)], [0, 0, W, H, Math.min(2600 / M, 2)]], w = W / 2, h = H / 2, T = [];
      for (var y = 0; y <= 2; y++) for (var x = 0; x <= 2; x++) L.push([x * w / 2, y * h / 2, w, h, Math.min(1400 / Math.max(w, h), 3)]);
      return L.reduce(function (p, a) { return p.then(function () { if (T.length && cukup && cukup(T)) return; return baca(potong(g, a[0], a[1], a[2], a[3], a[4])).then(function (t) { t.forEach(function (z) { if (T.indexOf(z) < 0) T.push(z); }); }); }); }, Promise.resolve()).then(function () { return T; });
    });
  }

  /* ---------- kamera ---------- */
  function gaya() {
    if (document.getElementById('ascGaya')) return; var s = document.createElement('style'); s.id = 'ascGaya';
    s.textContent = 'html body > .lapis.ascLapis{z-index:2147482400;left:0;background:#0b1622;color:#fff;transform:none;opacity:1}.ascLapis .w3-kilau{display:none}.ascLapis .w3-kepala{flex:none}.ascLihat{flex:1;min-height:0;background:#000;margin:14px 14px 10px;border-radius:26px;box-shadow:0 0 0 3px rgba(255,255,255,.14),0 14px 30px rgba(0,0,0,.45);overflow:hidden;position:relative}.ascLihat video{width:100%;height:100%;object-fit:cover;display:block}'
      + '.ascGaris{position:absolute;left:7%;right:7%;top:34%;height:32%;border:3px solid #fff;border-radius:20px;box-shadow:0 0 0 2000px rgba(0,0,0,.35);pointer-events:none}.ascInfo{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font-size:15.5px;line-height:1.55;font-weight:700;white-space:pre-line}'
      + '.ascKet{flex:none;min-height:66px;box-sizing:border-box;padding:12px 16px;margin:0 14px 10px;border-radius:20px;background:rgba(255,255,255,.1);font-weight:600;font-size:15px;line-height:1.5;text-align:center;overflow-wrap:anywhere}.ascBwh{flex:none;display:grid;grid-template-columns:1fr 1.4fr;gap:10px;padding:4px 14px calc(16px + env(safe-area-inset-bottom));max-width:560px;width:100%;margin:0 auto;box-sizing:border-box}.ascBwh button{min-height:54px;border-radius:19px;font:inherit;font-weight:800;font-size:16px;border:0;color:#fff;background:linear-gradient(180deg,#3a4c63,#26364a);box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 5px 0 #131f2e}.ascBwh button.u{background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 5px 0 var(--w3-u3)}.ascBwh button:active{transform:translateY(3px);box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 2px 0 #131f2e}.ascBwh button:focus-visible{outline:3px solid #fff}';
    document.head.appendChild(s);
  }
  function henti() { giliran++; if (stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* */ } stream = null; } }
  /* bersih-bug-23des: layar dibuang dari luar (kunci 4 jam / sesi habis) -> kamera ikut mati saat itu juga, tombol Scan hidup lagi */
  function jagaSapu() { if (!window.MutationObserver) return; JAGA = new MutationObserver(function () { if (el && !document.body.contains(el)) tutup(); }); JAGA.observe(document.body, { childList: true }); }
  function tutup() { if (!el) return false; if (JAGA) { JAGA.disconnect(); JAGA = null; } henti(); document.removeEventListener('visibilitychange', tampak); el.remove(); el = null; var o = O; O = null; if (o && o.tutup) o.tutup(); return true; }
  function ket(h) { var k = el && el.querySelector('.ascKet'); if (k) k.innerHTML = h; }
  function gagal(e) {
    henti(); if (!el) return; var P = window.WHL_LEMBURKAM && window.WHL_LEMBURKAM.pesan, n = e && e.name, t = e && e.message === 'pustaka' ? 'Pembaca barcode belum termuat. Cek internet, lalu ketuk Coba lagi.' : P && n && n !== 'NotFoundError' ? P(e) : n === 'NotFoundError' ? 'Kamera tidak ditemukan di perangkat ini.' : 'Kamera belum bisa dibuka. Ketuk Coba lagi.';
    el.querySelector('.ascLihat').innerHTML = '<div class="ascInfo" role="alert">' + esc(t) + '</div>'; ket('Bisa juga pakai <b>Foto kertas</b>, atau ketik angkanya di isian.');
    el.querySelector('.ascBwh').innerHTML = '<button type="button" data-m="tutup">Kembali</button><button type="button" class="u" data-m="ulang">Coba lagi</button>';
  }
  function olah(T) {
    var dapat = 0, jadi = false; T.forEach(function (t) { if (!O) return; if (O.dua && O.dua(t)) { var k = t.replace(/\s+/g, ''); kali[k] = (kali[k] || 0) + 1; if (kali[k] !== 2) return; } else { var k2 = 'x' + t; if (kali[k2]) return; kali[k2] = 1; }
      var h = O.terima(t) || {}; if (h.kenal) { dapat++; if (h.html) ket(h.html); } if (h.selesai) jadi = true; });
    if (dapat && navigator.vibrate) try { navigator.vibrate(60); } catch (e) { /* */ }
    if (jadi) { var g = giliran; setTimeout(function () { if (g === giliran) tutup(); }, 700); } return dapat;
  }
  function nyala() {
    henti(); var g = giliran; kali = {};
    el.querySelector('.ascLihat').innerHTML = '<video playsinline muted autoplay></video><div class="ascGaris"></div><div class="ascInfo">Menyalakan kamera…</div>'; ket(O.html || '');
    el.querySelector('.ascBwh').innerHTML = '<button type="button" data-m="tutup">Selesai</button><button type="button" class="u" data-m="jepret">Baca lebih teliti</button>';
    var M = navigator.mediaDevices; if (!M || !M.getUserMedia) return gagal({ name: 'TidakAda' });
    M.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }).then(function (s) {
      if (g !== giliran || !el) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; var v = el.querySelector('video'); v.muted = true; v.srcObject = s; var p = v.play(); if (p && p.catch) p.catch(function () { /* */ });
      siap().then(function () {
        (function putar() {
          if (g !== giliran || !el) return; if (!v.videoWidth || sibuk) return void setTimeout(putar, 200);
          var i = el.querySelector('.ascInfo'); if (i) i.remove();
          baca(potong(v, 0, 0, v.videoWidth, v.videoHeight, 1)).then(function (T) { if (g !== giliran) return; olah(T); setTimeout(putar, 200); }, function () { if (g === giliran) setTimeout(putar, 500); });
        })();
      }, function (e) { if (g === giliran) gagal(e); });
    }, function (e) { if (g === giliran) gagal(e); });
  }
  function jepret() {
    var v = el && el.querySelector('video'); if (!v || !v.videoWidth || sibuk) return; sibuk = true; ket('Membaca lebih teliti, tahan HP sebentar…'); var g = giliran, W = v.videoWidth, H = v.videoHeight, L = [potong(v, 0, 0, W, H, 1.5)], n = 0;
    for (var y = 0; y <= 2; y++) for (var x = 0; x <= 2; x++) L.push(potong(v, x * W / 4, y * H / 4, W / 2, H / 2, 2));
    L.reduce(function (p, G) { return p.then(function () { if (g !== giliran || n > 1) return; return baca(G).then(function (T) { if (g === giliran) n += olah(T); }, function () { /* */ }); }); }, Promise.resolve()).then(function () { sibuk = false; if (g === giliran && !n) ket('Belum terbaca. Dekatkan barcodenya, cari tempat terang, jangan miring.'); });
  }
  function klik(ev) { var b = ev.target.closest('[data-m]'); if (!b) return; ev.stopPropagation(); var m = b.getAttribute('data-m'); if (m === 'tutup') tutup(); else if (m === 'ulang') nyala(); else if (m === 'jepret') jepret(); }
  function tampak() { if (!el) return; if (document.hidden) henti(); else if (!stream) nyala(); }
  function buka(o) {
    if (el && !document.body.contains(el)) tutup(); /* bersih-bug-23des */ if (el) return; O = o || {}; gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis ascLapis w3-layar tampil';
    el.innerHTML = W3.kepala({ judul: O.judul || 'Scan kertas DO', kecil: O.judul ? 'Scan kertas DO' : '', kembali: 'data-m="tutup" data-w3-kembali', pendek: 1 }) + '<div class="ascLihat"></div><div class="ascKet" aria-live="polite"></div><div class="ascBwh"></div>';
    el.addEventListener('click', klik); document.body.appendChild(el); jagaSapu(); document.addEventListener('visibilitychange', tampak); nyala();
  }
  window.WHL_ADMSCAN = { buka: buka, tutup: tutup, foto: foto, aktif: function () { return !!el; } };
})();
