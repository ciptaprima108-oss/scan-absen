/* WHL App — SLIP GAJI jadi PDF / gambar di HP (slip-gaji-staf-24des, Vanesa 24 Des 2026). Pustaka LOKAL, tanpa CDN / layanan luar, angka gaji tidak keluar dari HP.
 * Dokumen resmi: polos hitam putih, kop asli WHL (window.WHL_KOP_JPG). PDF dan gambar digambar dari perintah yang SAMA, jadi isinya identik.
 *   WHL_SLIPPDF.pdf(slip) -> Uint8Array ; WHL_SLIPPDF.png(slip) -> Promise<b64> (satu gambar memanjang) ; WHL_SLIPPDF.b64(u8)
 *   slip = {nama, idKartu, jabatan, bulanTeks, versi, dibagikan, baris:[[jenis, label, teks]]} ; teks dicetak persis, tidak dihitung ulang.
 */
(function (G) {
  'use strict';
  var LB = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  var LT = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  var W = 595.28, H = 841.89, M = 48;
  function latin(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); u[i] = c < 256 ? c : 63; } return u; }
  function gabung(p) { var n = 0, i; for (i = 0; i < p.length; i++) n += p[i].length; var o = new Uint8Array(n), q = 0; for (i = 0; i < p.length; i++) { o.set(p[i], q); q += p[i].length; } return o; }
  function bersih(s) { return String(s == null ? '' : s).replace(/[\u2013\u2014\u2212]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2022\u00b7]/g, '*').replace(/\s+/g, ' ').trim(); }
  function lebar(s, tb, sz) { var L = tb ? LT : LB, w = 0; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); w += c >= 32 && c < 127 ? L[c - 32] : 556; } return w * sz / 1000; }
  function f(n) { return (Math.round(n * 100) / 100).toString(); }
  function esc(s) { var u = latin(s), o = ''; for (var i = 0; i < u.length; i++) { var c = u[i]; o += c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + ('00' + c.toString(8)).slice(-3) : String.fromCharCode(c); } return o; }
  function bungkus(s, tb, sz, w) { var b = [], k = ''; bersih(s).split(' ').forEach(function (x) { while (lebar(x, tb, sz) > w && x.length > 1) { var n = x.length; while (n > 1 && lebar(x.slice(0, n), tb, sz) > w) n--; if (k) { b.push(k); k = ''; } b.push(x.slice(0, n)); x = x.slice(n); } var c = k ? k + ' ' + x : x; if (lebar(c, tb, sz) > w && k) { b.push(k); k = x; } else k = c; }); if (k) b.push(k); return b.length ? b : ['']; }

  /** perintah gambar per halaman: {t:'teks'|'garis'|'kotak'|'kop'} dalam titik, y dari atas. satu = satu halaman panjang (untuk gambar) */
  function susun(D, satu) {
    var hal = [], P = null, y = 0, R = W - M, bawah = satu ? 1e9 : H - 58, kop = G.WHL_KOP_JPG;
    function tx(x, yy, s, o) { o = o || {}; s = bersih(s); if (!s) return; var sz = o.sz || 10, w = lebar(s, o.b, sz); P.push({ t: 'teks', x: o.kanan != null ? o.kanan - w : o.tengah != null ? o.tengah - w / 2 : x, y: yy, s: s, sz: sz, b: !!o.b }); }
    function gr(yy, lw) { P.push({ t: 'garis', x1: M, x2: R, y: yy, lw: lw || 0.6 }); }
    function baru(lanjut) {
      P = []; hal.push(P); y = 36; if (kop) { var w = R - M, h = w * kop.h / kop.w; P.push({ t: 'kop', x: M, y: y, w: w, h: h }); y += h + 22; }
      tx(0, y, 'SLIP GAJI', { b: 1, sz: 14, tengah: W / 2 }); y += 16; tx(0, y, 'Bulan ' + D.bulanTeks + (lanjut ? ' (lanjutan)' : ''), { sz: 10.5, tengah: W / 2 }); y += 24;
    }
    function perlu(h) { if (y + h > bawah) { baru(true); gr(y - 10); } }
    function baris(l, v, o) { /* label & nilai panjang dilipat, tidak dipotong */
      o = o || {}; var sz = 10, lv = Math.min(lebar(bersih(v), o.b, sz), 220), V = bungkus(v, o.b, sz, 222), L = bungkus(l, o.b, sz, R - M - lv - 24), n = Math.max(L.length, V.length); perlu(n * 13 + 4);
      L.forEach(function (s, i) { tx(M + 6, y + 11 + i * 13, s, { b: o.b }); }); V.forEach(function (s, i) { tx(0, y + 11 + i * 13, s, { b: o.b, kanan: R - 6 }); }); y += n * 13 + 4;
    }
    baru(); [['Nama', D.nama], ['ID karyawan', D.idKartu], ['Jabatan', D.jabatan]].forEach(function (x) { if (!x[1]) return; bungkus(x[1], x[0] === 'Nama', 10.5, R - M - 110).forEach(function (s, i) { if (!i) { tx(M + 6, y, x[0], { sz: 10.5 }); tx(M + 96, y, ':', { sz: 10.5 }); } tx(M + 106, y, s, { sz: 10.5, b: x[0] === 'Nama' }); y += 15; }); });
    y += 6; var B = D.baris || [], ambil = function (j) { return B.filter(function (b) { return b[0] === j; }); }, potong = function (b) { return /potong|deduct/i.test(b[1]); }, sub = ambil('subtotal');
    function bagian(judul, L, S) { if (!L.length && !S.length) return; perlu(44); P.push({ t: 'kotak', x: M, y: y, w: R - M, h: 18 }); tx(M + 6, y + 12.5, judul, { b: 1, sz: 10 }); y += 21; L.forEach(function (b) { baris(b[1], b[2]); }); if (S.length) { gr(y + 1, 0.4); y += 3; S.forEach(function (b) { baris(b[1], b[2], { b: 1 }); }); } y += 9; }
    bagian('KETERANGAN', ambil('info'), []); bagian('PENDAPATAN', ambil('pendapatan'), sub.filter(function (b) { return !potong(b); })); bagian('POTONGAN', ambil('potongan'), sub.filter(potong));
    ambil('total').forEach(function (b) { perlu(30); gr(y, 1.1); y += 4; baris(b[1], b[2], { b: 1 }); gr(y + 1, 1.1); y += 10; });
    perlu(46); y += 14; tx(M, y, 'Dibagikan lewat App WHL ' + (D.dibagikan || '') + (D.versi > 1 ? ', versi ' + D.versi : '') + '.', { sz: 8.5 }); y += 12; tx(M, y, 'Slip ini rahasia, hanya untuk ' + bersih(D.nama) + '.', { sz: 8.5 }); y += 20;
    if (hal.length > 1) hal.forEach(function (p, i) { P = p; tx(0, H - 32, 'Halaman ' + (i + 1) + ' dari ' + hal.length, { sz: 8.5, kanan: R }); });
    return { hal: hal, tinggi: y };
  }
  function u8(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function ukur(j) { for (var i = 2; i < j.length - 9;) { if (j[i] !== 255) { i++; continue; } var m = j[i + 1]; if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { h: j[i + 5] * 256 + j[i + 6], w: j[i + 7] * 256 + j[i + 8] }; i += 2 + j[i + 2] * 256 + j[i + 3]; } throw new Error('Gambar slip rusak.'); }
  /** halaman JPEG (base64) -> PDF, satu gambar per halaman */
  function pdfGambar(L) {
    var obj = [null, null], tb = function (b) { obj.push(b); return obj.length; }, kids = L.map(function (b) { var j = u8(b), k = ukur(j), h = k.h * W / k.w, nI = tb(gabung([latin('<< /Type /XObject /Subtype /Image /Width ' + k.w + ' /Height ' + k.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + j.length + ' >>\nstream\n'), j, latin('\nendstream')])), s = 'q ' + f(W) + ' 0 0 ' + f(h) + ' 0 0 cm /Im0 Do Q', nC = tb(latin('<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream')); return tb(latin('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(W) + ' ' + f(h) + '] /Resources << /XObject << /Im0 ' + nI + ' 0 R >> >> /Contents ' + nC + ' 0 R >>')); });
    obj[0] = latin('<< /Type /Catalog /Pages 2 0 R >>'); obj[1] = latin('<< /Type /Pages /Kids [' + kids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] /Count ' + kids.length + ' >>'); return rakit(obj, '/Root 1 0 R');
  }
  /** beberapa halaman JPEG -> satu JPEG memanjang */
  function sambung(L) { return Promise.all(L.map(function (b) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('Gambar slip rusak.')); }; i.src = 'data:image/jpeg;base64,' + b; }); })).then(function (I) { var c = document.createElement('canvas'), y = 0; c.width = I[0].width; c.height = I.reduce(function (a, i) { return a + Math.round(i.height * c.width / i.width); }, 0); var x = c.getContext('2d'); I.forEach(function (i) { var h = Math.round(i.height * c.width / i.width); x.drawImage(i, 0, y, c.width, h); y += h; }); return c.toDataURL('image/png').split(',')[1]; }); }
  function rakit(obj, akar) {
    var parts = [latin('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')], pos = parts[0].length, xr = [];
    obj.forEach(function (b, i) { xr.push(pos); var a = latin((i + 1) + ' 0 obj\n'), z = latin('\nendobj\n'); parts.push(a, b, z); pos += a.length + b.length + z.length; });
    parts.push(latin('xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + xr.map(function (p) { return ('0000000000' + p).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (obj.length + 1) + ' ' + akar + ' >>\nstartxref\n' + pos + '\n%%EOF')); return gabung(parts);
  }
  function pdf(D) {
    var S = susun(D).hal, kop = G.WHL_KOP_JPG, obj = [], tb = function (b) { obj.push(b); return obj.length; }, Y = function (v) { return H - v; };
    var nK = tb(null), nP = tb(null), F = ['Helvetica', 'Helvetica-Bold'].map(function (n) { return tb(latin('<< /Type /Font /Subtype /Type1 /BaseFont /' + n + ' /Encoding /WinAnsiEncoding >>')); }), nI = 0;
    if (kop) { var j = u8(kop.b64); nI = tb(gabung([latin('<< /Type /XObject /Subtype /Image /Width ' + kop.w + ' /Height ' + kop.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + j.length + ' >>\nstream\n'), j, latin('\nendstream')])); }
    var kids = S.map(function (p) {
      var s = latin(p.map(function (c) {
        if (c.t === 'teks') return 'BT /F' + (c.b ? 2 : 1) + ' ' + f(c.sz) + ' Tf ' + f(c.x) + ' ' + f(Y(c.y)) + ' Td (' + esc(c.s) + ') Tj ET'; if (c.t === 'garis') return f(c.lw) + ' w ' + f(c.x1) + ' ' + f(Y(c.y)) + ' m ' + f(c.x2) + ' ' + f(Y(c.y)) + ' l S';
        if (c.t === 'kotak') return '0.6 w ' + f(c.x) + ' ' + f(Y(c.y + c.h)) + ' ' + f(c.w) + ' ' + f(c.h) + ' re S'; return 'q ' + f(c.w) + ' 0 0 ' + f(c.h) + ' ' + f(c.x) + ' ' + f(Y(c.y + c.h)) + ' cm /Im0 Do Q';
      }).join('\n')), nC = tb(gabung([latin('<< /Length ' + s.length + ' >>\nstream\n'), s, latin('\nendstream')]));
      return tb(latin('<< /Type /Page /Parent ' + nP + ' 0 R /MediaBox [0 0 ' + f(W) + ' ' + f(H) + '] /Resources << /Font << /F1 ' + F[0] + ' 0 R /F2 ' + F[1] + ' 0 R >>' + (nI ? ' /XObject << /Im0 ' + nI + ' 0 R >>' : '') + ' >> /Contents ' + nC + ' 0 R >>'));
    });
    var nInfo = tb(latin('<< /Title (' + esc('Slip gaji ' + bersih(D.bulanTeks)) + ') /Producer (WHL App) >>'));
    obj[nK - 1] = latin('<< /Type /Catalog /Pages ' + nP + ' 0 R >>'); obj[nP - 1] = latin('<< /Type /Pages /Kids [' + kids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] /Count ' + kids.length + ' >>');
    return rakit(obj, '/Root ' + nK + ' 0 R /Info ' + nInfo + ' 0 R');
  }
  function png(D) {
    var S = susun(D, true), kop = G.WHL_KOP_JPG, k = 2;
    return new Promise(function (ok) { if (!kop) return ok(null); var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = 'data:image/jpeg;base64,' + kop.b64; }).then(function (im) {
      var c = document.createElement('canvas'), t = Math.ceil(S.tinggi + 16); c.width = Math.round(W * k); c.height = Math.round(t * k); var q = c.getContext('2d'); if (!q) throw new Error('Gambar tidak bisa dibuat di HP ini.'); q.scale(k, k); q.fillStyle = '#fff'; q.fillRect(0, 0, W, t); q.fillStyle = q.strokeStyle = '#000';
      S.hal[0].forEach(function (p) { if (p.t === 'teks') { q.font = (p.b ? 'bold ' : '') + p.sz + 'px Arial, Helvetica, sans-serif'; var a = q.measureText(p.s).width, l = lebar(p.s, p.b, p.sz); q.save(); q.translate(p.x, p.y); if (a > 0 && Math.abs(a - l) > 0.5) q.scale(l / a, 1); q.fillText(p.s, 0, 0); q.restore(); } else if (p.t === 'garis') { q.lineWidth = p.lw; q.beginPath(); q.moveTo(p.x1, p.y); q.lineTo(p.x2, p.y); q.stroke(); } else if (p.t === 'kotak') { q.lineWidth = 0.6; q.strokeRect(p.x, p.y, p.w, p.h); } else if (im) q.drawImage(im, p.x, p.y, p.w, p.h); });
      var s = c.toDataURL('image/png'); c.width = c.height = 1; return s.slice(s.indexOf(',') + 1);
    });
  }
  function b64(u) { var s = '', i; for (i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  G.WHL_SLIPPDF = { pdfGambar: pdfGambar, sambung: sambung, pdf: pdf, png: png, b64: b64, _susun: susun };
})(typeof window !== 'undefined' ? window : globalThis);
