/* WHL — PDF "DO SUBCON MURATARA" per hari tambang (dosubcon-rinci-19des, Dodi 19 Des 2026). Pustaka LOKAL, tanpa CDN / layanan luar.
 * Reza: "sama inii bisaa lah di klik, dan muncul rincian nyaa dan foto nyaa, sama bisa diexport jg per harinya nnti pdf nyaa, beserta foto do nyaa".
 * A4 tegak, Helvetica. Halaman 1 = ringkasan (jumlah DO + total netto per perusahaan). Lalu tiap DO: tabel rincian + foto SBL/ISP/PSU (JPEG apa adanya, DCTDecode).
 *   WHL_DOS_PDF.pdf({judul, sub, dibuat, ringkas:[{per,jumlah,netto}], list:[{...isian, foto:[{jenis, jpg: Uint8Array|base64}]}]}) -> Uint8Array
 * dosubcon-export-21des: + ringkasLain:[{judul, kolom, baris:[{per,jumlah,netto}]}] (per hari / lambung / driver), tanpaRinci (lewati halaman per DO).
 */
(function (G) {
  'use strict';
  var LB = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  var LT = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  function b64ke(b) { b = String(b || '').replace(/^data:[^,]*,/, ''); if (typeof atob === 'function') { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; } return new Uint8Array(Buffer.from(b, 'base64')); }
  function latin(s) { s = String(s == null ? '' : s); var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); u[i] = c < 256 ? c : 63; } return u; }
  function gabung(p) { var n = 0, i; for (i = 0; i < p.length; i++) n += p[i].length; var o = new Uint8Array(n), q = 0; for (i = 0; i < p.length; i++) { o.set(p[i], q); q += p[i].length; } return o; }
  function bersih(s) { return String(s == null ? '' : s).replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[·•]/g, '-').replace(/\s+/g, ' ').trim(); }
  function lebar(s, tebal, sz) { var L = tebal ? LT : LB, w = 0; s = String(s); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); w += c >= 32 && c < 127 ? L[c - 32] : 556; } return w * sz / 1000; }
  function jpeg(u) { if (!u || u[0] !== 0xFF || u[1] !== 0xD8) return null; var i = 2; while (i < u.length) { if (u[i] !== 0xFF) { i++; continue; } var t = u[i + 1], L = (u[i + 2] << 8) | u[i + 3]; if (t >= 0xC0 && t <= 0xCF && t !== 0xC4 && t !== 0xC8 && t !== 0xCC) return { h: (u[i + 5] << 8) | u[i + 6], w: (u[i + 7] << 8) | u[i + 8], k: u[i + 9] }; i += 2 + L; } return null; }
  function angka(n) { n = Number(n); return isFinite(n) && String(n) !== '' ? Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '-'; }
  function ton(kg) { var n = Number(kg); return isFinite(n) && n ? (n / 1000).toFixed(2).replace('.', ',') : '-'; }
  function f(n) { return (Math.round(n * 100) / 100).toString(); }
  function esc(s) { var u = latin(s), o = ''; for (var i = 0; i < u.length; i++) { var c = u[i]; o += c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + ('00' + c.toString(8)).slice(-3) : String.fromCharCode(c); } return o; }
  /** potong teks supaya muat lebar w (tambah "...") */
  function muat(s, tb, sz, w) { s = bersih(s); if (lebar(s, tb, sz) <= w) return s; while (s.length > 1 && lebar(s + '...', tb, sz) > w) s = s.slice(0, -1); return s + '...'; }
  function bungkus(s, tb, sz, w) { var kata = bersih(s).split(' '), b = [], k = ''; kata.forEach(function (x) { var c = k ? k + ' ' + x : x; if (lebar(c, tb, sz) > w && k) { b.push(k); k = x; } else k = c; }); if (k) b.push(k); return b; }

  function pdf(D) {
    var W = 595.28, H = 841.89, M = 36, hal = [], isi = null, y = 0, gambar = [], nHal = 0;
    function baru() { isi = []; hal.push({ isi: isi, img: [] }); y = M; nHal++; }
    function Y(v) { return H - v; }
    function tx(x, yy, s, o) { o = o || {}; s = bersih(s); if (!s) return; var sz = o.sz || 9, tb = !!o.b; if (o.w) s = muat(s, tb, sz, o.w); var xx = o.kanan != null ? o.kanan - lebar(s, tb, sz) : o.tengah != null ? o.tengah - lebar(s, tb, sz) / 2 : x; isi.push('BT /' + (tb ? 'F2' : 'F1') + ' ' + f(sz) + ' Tf ' + f(xx) + ' ' + f(Y(yy)) + ' Td (' + esc(s) + ') Tj ET'); }
    function gr(x1, y1, x2, y2, lw) { isi.push(f(lw || 0.6) + ' w ' + f(x1) + ' ' + f(Y(y1)) + ' m ' + f(x2) + ' ' + f(Y(y2)) + ' l S'); }
    function kotak(x, yy, w, h, abu) { if (abu) isi.push('0.93 g ' + f(x) + ' ' + f(Y(yy + h)) + ' ' + f(w) + ' ' + f(h) + ' re f 0 g'); isi.push('0.6 w ' + f(x) + ' ' + f(Y(yy + h)) + ' ' + f(w) + ' ' + f(h) + ' re S'); }
    function img(u, x, yy, w, h) { var j = jpeg(u); if (!j) return false; var n = gambar.length; gambar.push({ u: u, j: j }); hal[hal.length - 1].img.push(n); isi.push('q ' + f(w) + ' 0 0 ' + f(h) + ' ' + f(x) + ' ' + f(Y(yy + h)) + ' cm /Im' + n + ' Do Q'); return true; }
    function perlu(h) { if (y + h > H - M - 16) baru(); }
    function kepalaHal() { tx(M, y + 10, D.judul || 'DO SUBCON MURATARA', { b: 1, sz: 13 }); tx(0, y + 10, D.sub || '', { sz: 9, kanan: W - M }); gr(M, y + 16, W - M, y + 16, 1); y += 28; }
    /* ---- halaman ringkasan ---- */
    baru(); kepalaHal();
    tx(M, y + 8, 'Ringkasan', { b: 1, sz: 11 }); y += 18;
    var R = D.ringkas || [], kol = [M, M + 250, M + 340, W - M], tj = 0, tn = 0;
    kotak(M, y, W - 2 * M, 18, 1); tx(kol[0] + 6, y + 12, 'Perusahaan', { b: 1 }); tx(0, y + 12, 'Jumlah DO', { b: 1, kanan: kol[2] - 6 }); tx(0, y + 12, 'Total netto (kg)', { b: 1, kanan: kol[3] - 90 }); tx(0, y + 12, 'Ton', { b: 1, kanan: kol[3] - 6 }); y += 18;
    R.forEach(function (r) { kotak(M, y, W - 2 * M, 16); tx(kol[0] + 6, y + 11, r.per || '-', { w: 230 }); tx(0, y + 11, String(r.jumlah || 0), { kanan: kol[2] - 6 }); tx(0, y + 11, angka(r.netto), { kanan: kol[3] - 90 }); tx(0, y + 11, ton(r.netto), { kanan: kol[3] - 6 }); tj += Number(r.jumlah) || 0; tn += Number(r.netto) || 0; y += 16; });
    kotak(M, y, W - 2 * M, 18, 1); tx(kol[0] + 6, y + 12, 'TOTAL', { b: 1 }); tx(0, y + 12, String(tj), { b: 1, kanan: kol[2] - 6 }); tx(0, y + 12, angka(tn), { b: 1, kanan: kol[3] - 90 }); tx(0, y + 12, ton(tn), { b: 1, kanan: kol[3] - 6 }); y += 30;
    if (D.dibuat) { tx(M, y, D.dibuat, { sz: 8 }); y += 14; }
    /* dosubcon-export-21des: ringkasan tambahan (per hari / per lambung / per driver) untuk Minggu ini, Bulan ini, Rentang */
    (D.ringkasLain || []).forEach(function (T) {
      var B = T.baris || []; if (!B.length) return; if (y + 70 > H - M - 16) { baru(); kepalaHal(); }
      tx(M, y + 8, T.judul || 'Ringkasan', { b: 1, sz: 11 }); y += 18;
      var kep = function () { kotak(M, y, W - 2 * M, 18, 1); tx(kol[0] + 6, y + 12, T.kolom || '-', { b: 1 }); tx(0, y + 12, 'Jumlah DO', { b: 1, kanan: kol[2] - 6 }); tx(0, y + 12, 'Total netto (kg)', { b: 1, kanan: kol[3] - 90 }); tx(0, y + 12, 'Ton', { b: 1, kanan: kol[3] - 6 }); y += 18; };
      kep(); var a = 0, b = 0;
      B.forEach(function (r) { if (y + 16 > H - M - 34) { baru(); kepalaHal(); kep(); } kotak(M, y, W - 2 * M, 16); tx(kol[0] + 6, y + 11, r.per || '-', { w: 240 }); tx(0, y + 11, String(r.jumlah || 0), { kanan: kol[2] - 6 }); tx(0, y + 11, angka(r.netto), { kanan: kol[3] - 90 }); tx(0, y + 11, ton(r.netto), { kanan: kol[3] - 6 }); a += Number(r.jumlah) || 0; b += Number(r.netto) || 0; y += 16; });
      kotak(M, y, W - 2 * M, 18, 1); tx(kol[0] + 6, y + 12, 'TOTAL', { b: 1 }); tx(0, y + 12, String(a), { b: 1, kanan: kol[2] - 6 }); tx(0, y + 12, angka(b), { b: 1, kanan: kol[3] - 90 }); tx(0, y + 12, ton(b), { b: 1, kanan: kol[3] - 6 }); y += 30;
    });
    if (y + 60 > H - M - 16 && (D.list || []).length) { baru(); kepalaHal(); }
    /* daftar singkat */
    var L = D.list || [];
    if (L.length) { tx(M, y + 8, 'Daftar DO', { b: 1, sz: 11 }); y += 18; var dk = [M, M + 26, M + 120, M + 190, M + 260, M + 380];
      var kepD = function () { kotak(M, y, W - 2 * M, 16, 1); ['No', 'Tiket SBL', 'Jam', 'Lambung', 'Perusahaan / driver'].forEach(function (t, i) { tx(dk[i] + 4, y + 11, t, { b: 1, sz: 8.5 }); }); tx(0, y + 11, 'Netto (kg)', { b: 1, sz: 8.5, kanan: W - M - 4 }); y += 16; };
      kepD(); L.forEach(function (o, i) { if (y + 15 > H - M - 16) { baru(); kepalaHal(); kepD(); } kotak(M, y, W - 2 * M, 15); tx(dk[0] + 4, y + 10.5, String(i + 1), { sz: 8.5 }); tx(dk[1] + 4, y + 10.5, o.sbl || o.id || '-', { sz: 8.5, w: 90 }); tx(dk[2] + 4, y + 10.5, [o.tanggal ? o.tanggal.slice(8, 10) + '/' + o.tanggal.slice(5, 7) : '', o.jam].filter(Boolean).join(' '), { sz: 8.5, w: 66 }); tx(dk[3] + 4, y + 10.5, o.lambung || '-', { sz: 8.5, w: 66 }); tx(dk[4] + 4, y + 10.5, [o.per, o.driver].filter(Boolean).join(' - '), { sz: 8.5, w: 200 }); tx(0, y + 10.5, angka(o.netto), { sz: 8.5, kanan: W - M - 4 }); y += 15; }); }
    /* ---- tiap DO ---- (dosubcon-export-21des: tanpaRinci = PDF tanpa foto, cukup ringkasan + daftar DO) */
    if (!D.tanpaRinci) L.forEach(function (o, i) {
      baru(); kepalaHal();
      tx(M, y + 10, 'DO ' + (i + 1) + ' dari ' + L.length + ' - ' + (o.sbl || o.id || ''), { b: 1, sz: 12, w: W - 2 * M }); y += 22;
      var B = [['Tiket SBL', o.sbl], ['Tanggal / jam', [o.tanggal, o.jam].filter(Boolean).join(' ')], ['Lambung', o.lambung], ['Nopol', o.nopol], ['Perusahaan', o.per], ['Driver', o.driver], ['Rute', o.rute],
        ['Bruto (kg)', angka(o.bruto)], ['Tara (kg)', angka(o.tara)], ['Netto (kg)', angka(o.netto) + (o.netto ? '  (' + ton(o.netto) + ' t)' : '')], ['No. ISP', o.isp], ['Tgl / jam ISP', [o.tglIsp, o.jamIsp].filter(Boolean).join(' ')], ['Kode PSU', o.psu],
        ['Status', [o.cek, o.dok].filter(Boolean).join(' / ')], ['Diketik manual', o.manual], ['Keterangan', o.ket], ['Diinput', [o.oleh, o.waktu].filter(Boolean).join(' - ')]];
      var lk = 120, half = (W - 2 * M) / 2;
      B.forEach(function (b, k) { var c = k % 2, x = M + c * half, pj = c === 0 && k === B.length - 1 ? 2 * half : half, yy = y + Math.floor(k / 2) * 17; kotak(x, yy, pj, 17); tx(x + 5, yy + 11.5, b[0], { sz: 8, b: 1, w: lk - 10 }); tx(x + lk, yy + 11.5, b[1] == null || b[1] === '' ? '-' : String(b[1]), { sz: 9, w: pj - lk - 5 }); }); /* baris terakhir sendirian = selebar halaman */
      y += Math.ceil(B.length / 2) * 17 + 14;
      var F = (o.foto || []).filter(function (x) { return x && x.jpg; });
      if (!F.length) { tx(M, y + 8, (o.foto || []).length ? 'Foto DO tidak bisa dimuat.' : 'Tidak ada foto DO.', { sz: 9 }); return; }
      /* foto: SBL / ISP / PSU berjajar 3 kolom supaya 1 DO = 1 halaman; tiap foto dibatasi kotak, rasio asli */
      var KOL = 3, lebarK = (W - 2 * M - 10 * (KOL - 1)) / KOL, tinggiK = Math.max(220, Math.min(380, H - M - 40 - (y + 13))), ci = 0;
      F.forEach(function (x) { var u = x.jpg instanceof Uint8Array ? x.jpg : b64ke(x.jpg), j = jpeg(u); if (!j) return; if (ci % KOL === 0) perlu(tinggiK + 18); var cx = M + (ci % KOL) * (lebarK + 10), sk = Math.min(lebarK / j.w, tinggiK / j.h), w = j.w * sk, h = j.h * sk;
        tx(cx, y + 9, 'Foto ' + (x.jenis || ''), { b: 1, sz: 8.5 }); kotak(cx, y + 13, lebarK, tinggiK); img(u, cx + (lebarK - w) / 2, y + 13 + (tinggiK - h) / 2, w, h); ci++; if (ci % KOL === 0) y += tinggiK + 22; });
      if (ci % KOL) y += tinggiK + 22;
    });
    /* nomor halaman */
    hal.forEach(function (p, i) { p.isi.push('BT /F1 8 Tf ' + f(W / 2 - 20) + ' ' + f(20) + ' Td (' + esc('Halaman ' + (i + 1) + ' / ' + hal.length) + ') Tj ET'); });
    /* ---- rakit ---- */
    var obj = [], tb = function (b) { obj.push(b); return obj.length; };
    var nK = tb(null), nP = tb(null), nF1 = tb(latin('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')), nF2 = tb(latin('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));
    var nIm = gambar.map(function (g) { return tb(gabung([latin('<< /Type /XObject /Subtype /Image /Width ' + g.j.w + ' /Height ' + g.j.h + ' /ColorSpace /' + (g.j.k === 1 ? 'DeviceGray' : g.j.k === 4 ? 'DeviceCMYK' : 'DeviceRGB') + ' /BitsPerComponent 8 /Filter /DCTDecode /Length ' + g.u.length + ' >>\nstream\n'), g.u, latin('\nendstream')])); });
    var kids = hal.map(function (p) { var s = latin(p.isi.join('\n')), nC = tb(gabung([latin('<< /Length ' + s.length + ' >>\nstream\n'), s, latin('\nendstream')]));
      var xo = p.img.length ? ' /XObject << ' + p.img.map(function (n) { return '/Im' + n + ' ' + nIm[n] + ' 0 R'; }).join(' ') + ' >>' : '';
      return tb(latin('<< /Type /Page /Parent ' + nP + ' 0 R /MediaBox [0 0 ' + f(W) + ' ' + f(H) + '] /Resources << /Font << /F1 ' + nF1 + ' 0 R /F2 ' + nF2 + ' 0 R >>' + xo + ' >> /Contents ' + nC + ' 0 R >>')); });
    var nInfo = tb(latin('<< /Title (' + esc(D.judul || 'DO Subcon') + ') /Producer (WHL App) >>'));
    obj[nK - 1] = latin('<< /Type /Catalog /Pages ' + nP + ' 0 R >>'); obj[nP - 1] = latin('<< /Type /Pages /Kids [' + kids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] /Count ' + kids.length + ' >>');
    var parts = [latin('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')], pos = parts[0].length, xr = [];
    obj.forEach(function (b, i) { xr.push(pos); var a = latin((i + 1) + ' 0 obj\n'), z = latin('\nendobj\n'); parts.push(a, b, z); pos += a.length + b.length + z.length; });
    parts.push(latin('xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + xr.map(function (p) { return ('0000000000' + p).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (obj.length + 1) + ' /Root ' + nK + ' 0 R /Info ' + nInfo + ' 0 R >>\nstartxref\n' + pos + '\n%%EOF'));
    return gabung(parts);
  }
  function keB64(u) { var s = '', i; for (i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return typeof btoa === 'function' ? btoa(s) : Buffer.from(u).toString('base64'); }
  G.WHL_DOS_PDF = { pdf: pdf, keB64: keB64, jpeg: jpeg, b64ke: b64ke };
})(typeof window !== 'undefined' ? window : globalThis);
