/* WHL â€” PEMBUAT PDF & EXCEL "PENGAJUAN LEMBUR" (lembur-export-1des, Hesti 1 Des 2026). Pustaka LOKAL, tanpa CDN / layanan luar:
 * data lembur karyawan tidak pernah keluar dari HP selain ke server WHL sendiri.
 *   WHL_LEX.pdf(D, kop)  -> Uint8Array  (A4 landscape; hal 1 kalender per orang, hal 2+ rincian per orang + foto bukti, TTD)
 *   WHL_LEX.xlsx(D, kop) -> Uint8Array  (sheet "Pengajuan Lembur" kalender berumus + sheet "Rincian Lembur" berumus + link foto)
 *   D = jawaban server pusatLemburTimEkspor (LemburEkspor.gs); kop = window.WHL_KOP_JPG {b64, w, h} (boleh kosong).
 * Aturan (dari server): dasar = jam ACC, maks D.maks jam/hari/orang (ajuan berikut dapat sisa), tarif D.tarif/jam semua jabatan,
 * hanya ajuan DISETUJUI yang sudah ada foto bukti (yang belum ada foto tidak ikut, jumlahnya di D.tanpaFoto).
 * Format POLOS dokumen resmi WHL: kop asli, garis hitam, tanpa warna.
 */
(function (G) {
  'use strict';
  var LEBAR = {"Helvetica":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],"Helvetica-Bold":[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556],"Helvetica-Oblique":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500]}; /* lebar huruf Helvetica / Bold / Oblique (per 1000), kode 32..255, dari metrik standar PDF */
  var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  /* ---------- umum ---------- */
  function b64ke(b64) {
    if (typeof atob === 'function') { var s = atob(b64), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
    return new Uint8Array(Buffer.from(b64, 'base64')); /* node (tes) */
  }
  function utf8(s) { if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s); return new Uint8Array(Buffer.from(s, 'utf8')); }
  function latin(s) { s = String(s == null ? '' : s); var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); u[i] = c < 256 ? c : 63; } return u; }
  function gabung(parts) { var n = 0, i; for (i = 0; i < parts.length; i++) n += parts[i].length; var o = new Uint8Array(n), p = 0; for (i = 0; i < parts.length; i++) { o.set(parts[i], p); p += parts[i].length; } return o; }
  function ribu(n) { var s = String(Math.round(Number(n) || 0)), o = ''; while (s.length > 3) { o = '.' + s.slice(-3) + o; s = s.slice(0, -3); } return s + o; }
  function tglMulai(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/), B = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']; return m ? (+m[3]) + ' ' + B[+m[2] - 1] + ' ' + m[1] : ''; } /* lembur-sisa-4des */
  function ketWeb(D) { return D.webN ? ' Kecuali ' + D.webN + ' lembur lama dari web Absensi.' : ''; } /* lembur-aturan-12des */
  function catMulai(D) { return D.mulai ? 'Lembur dihitung mulai tanggal kerja ' + tglMulai(D.mulai) + '; lembur sebelum tanggal itu tidak dihitung (data tetap tersimpan).' : ''; }
  function jamT(n) { var v = Math.round((Number(n) || 0) * 10) / 10; return String(v).replace('.', ','); }
  function mntT(m) { m = Math.max(0, Math.round(Number(m) || 0)); var j = Math.floor(m / 60), s = m % 60; return j && s ? j + ' j ' + s + ' m' : j ? j + ' j' : s + ' mnt'; } /* lembur-per-jam-17des */
  function catJam(D) { return D.perJam ? ' Dihitung per jam penuh per hari (dibulatkan ke bawah); kurang dari 1 jam = 0 (tanda *), tidak dihitung.' : ''; } /* lembur-per-jam-17des */
  function hariKe(th, bl, tg) { return new Date(Date.UTC(th, bl - 1, tg)).getUTCDay(); }
  function bersih(s) { return String(s == null ? '' : s).replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim(); } /* lembur-export-tanpa-kop-1des: perbaikan huruf rusak */

  /* hitung ulang per orang dari D (sumber kebenaran angka = jamHitung server) */
  function susun(D) {
    var m = String(D.bulan || '').match(/^(\d{4})-(\d{2})$/), th = m ? +m[1] : 2026, bl = m ? +m[2] : 1;
    var nHari = D.hariBulan || new Date(Date.UTC(th, bl, 0)).getUTCDate();
    var orang = (D.orang || []).map(function (o) {
      var kal = {}, tot = 0;
      (o.rinci || []).forEach(function (r) { var t = +String(r.tanggal).slice(8, 10); kal[t] = (kal[t] || 0) + (Number(r.jamHitung) || 0); tot += Number(r.jamHitung) || 0; });
      return { nama: bersih(o.nama), jabatan: bersih(o.jabatan || '-'), rinci: o.rinci || [], kal: kal, total: Math.round(tot * 10) / 10 };
    }).filter(function (o) { return o.rinci.length; });
    var gJam = 0; orang.forEach(function (o) { gJam += o.total; });
    return { th: th, bl: bl, nHari: nHari, orang: orang, gJam: Math.round(gJam * 10) / 10, tarif: Number(D.tarif) || 15000, maks: Number(D.maks) || 5 };
  }

  /* ======================= PDF ======================= */
  function lebarTeks(s, f, sz) { var L = LEBAR[f] || LEBAR.Helvetica, w = 0; s = String(s); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); w += (c >= 32 && c < 256 ? L[c - 32] : 556); } return w * sz / 1000; }
  function pecah(s, f, sz, maks) {
    var kata = String(s || '').split(' '), out = [], b = '';
    kata.forEach(function (k) {
      var c = b ? b + ' ' + k : k;
      if (lebarTeks(c, f, sz) <= maks) { b = c; return; }
      if (b) out.push(b);
      while (lebarTeks(k, f, sz) > maks && k.length > 1) { var n = k.length; while (n > 1 && lebarTeks(k.slice(0, n), f, sz) > maks) n--; out.push(k.slice(0, n)); k = k.slice(n); }
      b = k;
    });
    if (b) out.push(b); return out.length ? out : [''];
  }
  function jpegUkuran(u) { /* cari penanda SOFn */
    var i = 2; while (i < u.length) { if (u[i] !== 0xFF) { i++; continue; } var t = u[i + 1], L = (u[i + 2] << 8) | u[i + 3];
      if ((t >= 0xC0 && t <= 0xCF) && t !== 0xC4 && t !== 0xC8 && t !== 0xCC) return { h: (u[i + 5] << 8) | u[i + 6], w: (u[i + 7] << 8) | u[i + 8], k: u[i + 9] };
      i += 2 + L; }
    return null;
  }
  function PDF() {
    var W = 841.89, H = 595.28, hal = [], cur = null, gbr = [], gIdx = {};
    var F = { Helvetica: 'F1', 'Helvetica-Bold': 'F2', 'Helvetica-Oblique': 'F3' };
    function f(n) { return (Math.round(n * 100) / 100).toString(); }
    function esc(s) { var u = latin(s), o = ''; for (var i = 0; i < u.length; i++) { var c = u[i]; o += c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + ('00' + c.toString(8)).slice(-3) : String.fromCharCode(c); } return o; }
    var api = {
      W: W, H: H,
      halaman: function () { cur = { isi: [], img: {} }; hal.push(cur); return api; },
      garis: function (lw) { cur.isi.push(f(lw || 0.5) + ' w'); return api; },
      kotak: function (x, y, w, h) { cur.isi.push(f(x) + ' ' + f(H - y - h) + ' ' + f(w) + ' ' + f(h) + ' re S'); return api; },  /* y = dari ATAS */
      garisH: function (x1, y, x2) { cur.isi.push(f(x1) + ' ' + f(H - y) + ' m ' + f(x2) + ' ' + f(H - y) + ' l S'); return api; },
      teks: function (x, y, s, font, sz, rata) {  /* y = garis dasar dari ATAS */
        font = font || 'Helvetica'; sz = sz || 8; s = String(s == null ? '' : s); var w = lebarTeks(s, font, sz);
        var xx = rata === 'c' ? x - w / 2 : rata === 'r' ? x - w : x;
        cur.isi.push('BT /' + F[font] + ' ' + f(sz) + ' Tf ' + f(xx) + ' ' + f(H - y) + ' Td (' + esc(s) + ') Tj ET'); return api;
      },
      gambar: function (b64, x, y, w, h) {
        var key = b64.length + ':' + b64.slice(0, 64) + b64.slice(-64), g = gIdx[key];
        if (g == null) { var u = b64ke(b64), z = jpegUkuran(u); if (!z) return api; g = gbr.length; gbr.push({ u: u, w: z.w, h: z.h, k: z.k }); gIdx[key] = g; }
        cur.img['Im' + g] = g;
        cur.isi.push('q ' + f(w) + ' 0 0 ' + f(h) + ' ' + f(x) + ' ' + f(H - y - h) + ' cm /Im' + g + ' Do Q'); return api;
      },
      ukuranGambar: function (b64) { var z = jpegUkuran(b64ke(b64)); return z ? { w: z.w, h: z.h } : null; },
      selesai: function (judul) {
        var obj = [], tambah = function (b) { obj.push(b); return obj.length; };
        var nKat = tambah(null), nPages = tambah(null);
        var nF1 = tambah(latin('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
        var nF2 = tambah(latin('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));
        var nF3 = tambah(latin('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>'));
        var nImg = gbr.map(function (g) {
          return tambah(gabung([latin('<< /Type /XObject /Subtype /Image /Width ' + g.w + ' /Height ' + g.h + ' /ColorSpace /' + (g.k === 1 ? 'DeviceGray' : g.k === 4 ? 'DeviceCMYK' : 'DeviceRGB') + ' /BitsPerComponent 8 /Filter /DCTDecode /Length ' + g.u.length + ' >>\nstream\n'), g.u, latin('\nendstream')]));
        });
        var kids = [];
        hal.forEach(function (p) {
          var s = latin(p.isi.join('\n')), nS = tambah(gabung([latin('<< /Length ' + s.length + ' >>\nstream\n'), s, latin('\nendstream')]));
          var xo = Object.keys(p.img).map(function (k) { return '/' + k + ' ' + nImg[p.img[k]] + ' 0 R'; }).join(' ');
          var nP = tambah(latin('<< /Type /Page /Parent ' + nPages + ' 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Contents ' + nS + ' 0 R /Resources << /Font << /F1 ' + nF1 + ' 0 R /F2 ' + nF2 + ' 0 R /F3 ' + nF3 + ' 0 R >>' + (xo ? ' /XObject << ' + xo + ' >>' : '') + ' >> >>'));
          kids.push(nP + ' 0 R');
        });
        obj[nKat - 1] = latin('<< /Type /Catalog /Pages ' + nPages + ' 0 R' + (kids.length ? ' /OpenAction [' + kids[0] + ' /Fit] /PageLayout /SinglePage' : '') + ' >>'); /* lembur-export-tanpa-kop-1des */
        obj[nPages - 1] = latin('<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>');
        var nInfo = tambah(latin('<< /Title (' + esc(judul || 'Pengajuan Lembur') + ') /Producer (App WHL) >>'));
        var parts = [latin('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')], pos = parts[0].length, xref = [];
        obj.forEach(function (b, i) { xref.push(pos); var a = latin((i + 1) + ' 0 obj\n'), z = latin('\nendobj\n'); parts.push(a, b, z); pos += a.length + b.length + z.length; });
        var x = 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + xref.map(function (p) { return ('0000000000' + p).slice(-10) + ' 00000 n \n'; }).join('');
        parts.push(latin(x + 'trailer\n<< /Size ' + (obj.length + 1) + ' /Root ' + nKat + ' 0 R /Info ' + nInfo + ' 0 R >>\nstartxref\n' + pos + '\n%%EOF\n'));
        return gabung(parts);
      }
    };
    return api;
  }

  function buatPdf(D, kop) {
    var S = susun(D), p = PDF(), mm = 72 / 25.4, m = 10 * mm, W = p.W, H = p.H, bawah = H - m;
    var judulBulan = 'Bulan ' + (D.namaBulan || '') + '  -  Periode 1 s/d ' + S.nHari + ' ' + String(D.namaBulan || '').replace(/\s*\d{4}$/, '') + ' ' + S.th;

    function sel(x0, x1, yt, h, teks, opt) {
      opt = opt || {}; p.kotak(x0, yt, x1 - x0, h);
      if (teks == null || teks === '') return;
      var L = Array.isArray(teks) ? teks : [teks], fonts = opt.font || 'Helvetica', szs = opt.sz || 7;
      var baris = [];
      L.forEach(function (t, i) {
        var fo = Array.isArray(fonts) ? fonts[i] : fonts, sz = Array.isArray(szs) ? szs[i] : szs;
        (opt.wrap ? pecah(t, fo, sz, x1 - x0 - 2.6 * mm) : [String(t)]).forEach(function (q) { baris.push({ t: q, f: fo, s: sz }); });
      });
      var tot = 0; baris.forEach(function (b) { tot += b.s + 1.5; });
      var y = yt + h / 2 - tot / 2 + baris[0].s - 0.5;
      baris.forEach(function (b) {
        var x = opt.rata === 'l' ? x0 + 1.3 * mm : opt.rata === 'r' ? x1 - 1.3 * mm : (x0 + x1) / 2;
        p.teks(x, y, b.t, b.f, b.s, opt.rata === 'l' ? 'l' : opt.rata === 'r' ? 'r' : 'c'); y += b.s + 1.5;
      });
    }
    function kepala(judul) {
      var y = m;
      if (kop && kop.b64) { var tw = W - 2 * m, th = tw * kop.h / kop.w; if (th > 28 * mm) { th = 28 * mm; tw = th * kop.w / kop.h; } p.gambar(kop.b64, (W - tw) / 2, y, tw, th); y += th; }
      y += 7 * mm; p.teks(W / 2, y, judul, 'Helvetica-Bold', 14, 'c');
      y += 5.5 * mm; p.teks(W / 2, y, judulBulan, 'Helvetica', 10, 'c');
      if (D.contoh) p.teks(W - m, y, 'CONTOH - data contoh', 'Helvetica-Oblique', 7.5, 'r');
      return y + 4 * mm;
    }
    function lanjut(judul) { p.halaman().garis(0.5); var y = m + 4 * mm; p.teks(m, y, judul + ' - ' + (D.namaBulan || '') + ' (lanjutan)', 'Helvetica-Bold', 9, 'l'); return y + 3 * mm; }
    function kolom(ws) { var xs = [m], t = 0; ws.forEach(function (w) { t += w; }); var off = (W - 2 * m - t) / 2; xs[0] = m + off; ws.forEach(function (w, i) { xs.push(xs[i] + w); }); return xs; }

    /* ---------- HALAMAN 1: kalender ---------- */
    p.halaman().garis(0.5);
    var y = kepala('PENGAJUAN LEMBUR'), n = S.nHari;
    var ws = [7 * mm, 46 * mm]; for (var d = 0; d < n; d++) ws.push(5.15 * mm); ws.push(13 * mm, 17 * mm, 24 * mm);
    var xs = kolom(ws), rh1 = 5 * mm, rh2 = 4.2 * mm, hb = rh1 + rh2, rb = 8.5 * mm, cT = 2 + n;
    function kepalaKal() {
      sel(xs[0], xs[1], y, hb, 'No', { font: 'Helvetica-Bold', sz: 7.5 }); sel(xs[1], xs[2], y, hb, 'Nama / Jabatan', { font: 'Helvetica-Bold', sz: 7.5 });
      for (var d = 1; d <= n; d++) { var wd = hariKe(S.th, S.bl, d); sel(xs[1 + d], xs[2 + d], y, rh1, String(d), { font: 'Helvetica-Bold', sz: 7 }); sel(xs[1 + d], xs[2 + d], y + rh1, rh2, HARI[wd], { font: wd === 0 ? 'Helvetica-Bold' : 'Helvetica', sz: 5.3 }); }
      sel(xs[cT], xs[cT + 1], y, hb, ['Total', 'jam'], { font: 'Helvetica-Bold', sz: 7 }); sel(xs[cT + 1], xs[cT + 2], y, hb, ['Tarif', 'per jam'], { font: 'Helvetica-Bold', sz: 7 });
      sel(xs[cT + 2], xs[cT + 3], y, hb, ['Jumlah', '(Rp)'], { font: 'Helvetica-Bold', sz: 7 }); y += hb;
    }
    kepalaKal();
    if (!S.orang.length) { sel(xs[0], xs[cT + 3], y, 8 * mm, (D.ketMulai ? D.ketMulai + '. Lembur bulan ini tidak dihitung.' : D.fotoWajib === false ? 'Belum ada lembur yang di-ACC di bulan ini.' : 'Belum ada lembur yang di-ACC dan berfoto bukti di bulan ini.'), { sz: 8 }); y += 8 * mm; }
    S.orang.forEach(function (o, i) {
      if (y + rb > bawah - 8 * mm) { y = lanjut('PENGAJUAN LEMBUR'); kepalaKal(); }
      sel(xs[0], xs[1], y, rb, String(i + 1), { sz: 7.5 });
      sel(xs[1], xs[2], y, rb, [o.nama, o.jabatan], { font: ['Helvetica-Bold', 'Helvetica'], sz: [7, 6], rata: 'l' });
      for (var d = 1; d <= n; d++) sel(xs[1 + d], xs[2 + d], y, rb, o.kal[d] ? jamT(o.kal[d]) : '', { font: 'Helvetica-Bold', sz: 7.5 });
      sel(xs[cT], xs[cT + 1], y, rb, jamT(o.total), { font: 'Helvetica-Bold', sz: 7.5 }); sel(xs[cT + 1], xs[cT + 2], y, rb, ribu(S.tarif), { sz: 7, rata: 'r' });
      sel(xs[cT + 2], xs[cT + 3], y, rb, ribu(o.total * S.tarif), { sz: 7.5, rata: 'r' }); y += rb;
    });
    sel(xs[0], xs[cT], y, 6 * mm, 'TOTAL KESELURUHAN', { font: 'Helvetica-Bold', sz: 7.5, rata: 'r' }); sel(xs[cT], xs[cT + 1], y, 6 * mm, jamT(S.gJam), { font: 'Helvetica-Bold', sz: 7.5 });
    sel(xs[cT + 1], xs[cT + 2], y, 6 * mm, ''); sel(xs[cT + 2], xs[cT + 3], y, 6 * mm, 'Rp ' + ribu(S.gJam * S.tarif), { font: 'Helvetica-Bold', sz: 7.5, rata: 'r' }); y += 6 * mm;
    var cat = ['1. Angka di kalender = jam lembur yang di-ACC pimpinan pada tanggal kerja tersebut. Maks ' + S.maks + ' jam/hari dihitung.' + catJam(D), /* lembur-per-jam-17des */
      '2. Tarif lembur Rp ' + ribu(S.tarif) + '/jam untuk semua jabatan. Jumlah = Total jam x Tarif. Ajuan ditolak / menunggu tidak dihitung.',
      (D.fotoWajib === false ? '3. Foto bukti tidak wajib: ajuan ACC tanpa foto tetap dihitung. Rincian per ajuan di halaman Rincian Lembur.' : '3. Hanya lembur yang sudah ada foto bukti yang dihitung' + (D.tanpaFoto ? ' (' + D.tanpaFoto + ' ajuan ACC belum ada foto, tidak dihitung)' : '') + '.' + ketWeb(D) + ' Rincian per ajuan di halaman Rincian Lembur.')].concat(catMulai(D) ? ['4. ' + catMulai(D)] : []); /* lembur-sisa-4des */
    if (y + 4.5 * mm + cat.length * 3.8 * mm + 40 * mm > bawah) { y = lanjut('PENGAJUAN LEMBUR'); }
    y += 4.5 * mm; p.teks(xs[0], y, 'Catatan:', 'Helvetica-Bold', 7.5, 'l');
    cat.forEach(function (t) { y += 3.8 * mm; p.teks(xs[0] + 2 * mm, y, t, 'Helvetica', 7.5, 'l'); });
    ttd(y + 7 * mm);

    function ttd(y0) {
      var T = D.ttd && D.ttd.length ? D.ttd : [{ ket: 'Diajukan oleh,', nama: '', jabatan: '' }, { ket: 'Diverifikasi oleh,', nama: '', jabatan: '' }];
      var cx = [W / 2 - 70 * mm, W / 2 + 70 * mm];
      p.teks(cx[1], y0, (D.kota || 'Muara Enim') + ', ' + (D.tglCetak || ''), 'Helvetica', 8.5, 'c'); y0 += 4.5 * mm;
      T.slice(0, 2).forEach(function (t, i) {
        p.teks(cx[i], y0, t.ket, 'Helvetica', 8.5, 'c'); var yy = y0 + 18 * mm;
        p.teks(cx[i], yy, t.nama, 'Helvetica-Bold', 8.5, 'c'); var nw = lebarTeks(t.nama, 'Helvetica-Bold', 8.5); p.garisH(cx[i] - nw / 2, yy + 1, cx[i] + nw / 2);
        p.teks(cx[i], yy + 4 * mm, t.jabatan, 'Helvetica', 8, 'c');
      });
    }

    /* ---------- HALAMAN 2+: rincian per orang ---------- */
    p.halaman().garis(0.5); y = kepala('RINCIAN LEMBUR');
    var w2 = [8, 22, 28, 15, 17, 147, 40].map(function (x) { return x * mm; }), x2 = kolom(w2), hh = 8 * mm, rf = 17 * mm, rs = 6 * mm;
    function kepalaRin() { ['No', 'Tanggal', ['Jam', 'mulai - selesai'], ['Jam', 'ACC'], ['Jam', 'dihitung'], 'Keterangan pekerjaan', 'Foto bukti'].forEach(function (t, i) { sel(x2[i], x2[i + 1], y, hh, t, { font: 'Helvetica-Bold', sz: 7.5 }); }); y += hh; }
    kepalaRin();
    var no = 0;
    S.orang.forEach(function (o) {
      if (y + rs + rf > bawah) { y = lanjut('RINCIAN LEMBUR'); kepalaRin(); }
      sel(x2[0], x2[7], y, rs, o.nama + '  -  ' + o.jabatan, { font: 'Helvetica-Bold', sz: 8, rata: 'l' }); y += rs;
      o.rinci.forEach(function (r) {
        if (y + rf > bawah) { y = lanjut('RINCIAN LEMBUR'); kepalaRin(); }
        no++;
        var t = String(r.tanggal || ''), tg = t.slice(8, 10) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4);
        sel(x2[0], x2[1], y, rf, String(no), { sz: 7.5 }); sel(x2[1], x2[2], y, rf, tg, { sz: 7.5 });
        sel(x2[2], x2[3], y, rf, (r.mulai || '-') + ' - ' + (r.sampai || '-'), { sz: 7.5 }); sel(x2[3], x2[4], y, rf, D.perJam && r.menit != null ? mntT(r.menit) : jamT(r.jamAcc), { sz: 7.5 }); /* lembur-per-jam-17des */
        sel(x2[4], x2[5], y, rf, jamT(r.jamHitung) + (D.perJam && !(Number(r.jamHitung) > 0) && Number(r.menit) > 0 ? '*' : ''), { font: 'Helvetica-Bold', sz: 7.5 }); sel(x2[5], x2[6], y, rf, bersih(r.ket) || '-', { sz: 7.5, rata: 'l', wrap: true });
        sel(x2[6], x2[7], y, rf, '');
        if (r.foto) { var z = p.ukuranGambar(r.foto); if (z) { var bh = rf - 3 * mm, bw = bh * z.w / z.h; if (bw > w2[6] - 3 * mm) { bw = w2[6] - 3 * mm; bh = bw * z.h / z.w; } p.gambar(r.foto, (x2[6] + x2[7]) / 2 - bw / 2, y + (rf - bh) / 2, bw, bh); } }
        else sel(x2[6], x2[7], y, rf, r.fotoUrl ? 'lihat link di Excel' : '-', { font: 'Helvetica-Oblique', sz: 6.5 });
        y += rf;
      });
      if (y + rs > bawah) { y = lanjut('RINCIAN LEMBUR'); kepalaRin(); }
      sel(x2[0], x2[4], y, rs, 'Total ' + o.nama, { font: 'Helvetica-Bold', sz: 7.5, rata: 'r' }); sel(x2[4], x2[5], y, rs, jamT(o.total), { font: 'Helvetica-Bold', sz: 7.5 });
      sel(x2[5], x2[7], y, rs, jamT(o.total) + ' jam x Rp ' + ribu(S.tarif) + ' = Rp ' + ribu(o.total * S.tarif), { font: 'Helvetica-Bold', sz: 7.5, rata: 'l' }); y += rs;
    });
    if (y + 7 * mm > bawah) { y = lanjut('RINCIAN LEMBUR'); }
    sel(x2[0], x2[4], y, 7 * mm, 'JUMLAH KESELURUHAN', { font: 'Helvetica-Bold', sz: 8, rata: 'r' }); sel(x2[4], x2[5], y, 7 * mm, jamT(S.gJam), { font: 'Helvetica-Bold', sz: 8 });
    sel(x2[5], x2[7], y, 7 * mm, jamT(S.gJam) + ' jam x Rp ' + ribu(S.tarif) + ' = Rp ' + ribu(S.gJam * S.tarif), { font: 'Helvetica-Bold', sz: 8, rata: 'l' }); y += 7 * mm;
    if (y + 5 * mm < bawah) p.teks(x2[0], y + 4 * mm, (D.perJam ? '* = kurang dari 1 jam, tidak dihitung (lembur dihitung per jam penuh per hari). ' : '') + 'Foto bukti = foto yang diunggah karyawan di App. Di file Excel foto berupa link Drive (hanya akun kantor).' + (D.dihitung ? ' Data jam ' + D.dihitung + '.' : ''), 'Helvetica-Oblique', 7, 'l');
    return p.selesai('Pengajuan Lembur ' + (D.namaBulan || ''));
  }

  /* ======================= ZIP (tanpa kompresi) ======================= */
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) { /* files: [{nama, isi: Uint8Array}] */
    var lokal = [], pusat = [], pos = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; } function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var nm = utf8(f.nama), c = crc32(f.isi), n = f.isi.length;
      var h = new Uint8Array([].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(n), u32(n), u16(nm.length), u16(0)));
      lokal.push(h, nm, f.isi);
      pusat.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(n), u32(n), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(pos))), nm);
      pos += h.length + nm.length + n;
    });
    var cd = gabung(pusat), akhir = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cd.length), u32(pos), u16(0)));
    return gabung(lokal.concat([cd, akhir]));
  }

  /* ======================= XLSX ======================= */
  function x(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kol(n) { var s = ''; n++; while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; } /* 0 -> A */
  function serial(th, bl, tg) { return Math.round((Date.UTC(th, bl - 1, tg) - Date.UTC(1899, 11, 30)) / 864e5); }
  /* gaya (indeks xf) */
  var GY = { biasa: 0, tebal: 1, selKiri: 2, selKepala: 3, selTengah: 4, selTebalT: 5, selRibu: 6, selRpTebal: 7, selTglD: 8, selJam: 9, judul: 10, sub: 11, selLabelKanan: 12, selTgl: 13, selLink: 14, miring: 15, ttdNama: 16, selOrang: 17, selKaliRp: 18, paramRp: 19, selHari: 20, selHariMin: 21, selTebalKiri: 22, selJamAngka: 23 };
  function gayaXml(tarif) {
    var fmtKali = '"x Rp ' + ribu(tarif) + ' = Rp "#,##0';
    var nf = '<numFmts count="6"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="&quot;Rp &quot;#,##0"/><numFmt numFmtId="166" formatCode="General;-General;&quot;&quot;"/><numFmt numFmtId="167" formatCode="dd/mm/yyyy"/><numFmt numFmtId="168" formatCode="d"/><numFmt numFmtId="169" formatCode="' + x(fmtKali) + '"/></numFmts>';
    var fonts = ['<font><sz val="9"/><name val="Calibri"/></font>', '<font><b/><sz val="9"/><name val="Calibri"/></font>', '<font><b/><sz val="14"/><name val="Calibri"/></font>', '<font><sz val="10"/><name val="Calibri"/></font>',
      '<font><u/><sz val="9"/><color rgb="FF0000FF"/><name val="Calibri"/></font>', '<font><i/><sz val="9"/><name val="Calibri"/></font>', '<font><b/><u/><sz val="10"/><name val="Calibri"/></font>', '<font><sz val="7"/><name val="Calibri"/></font>', '<font><b/><sz val="7"/><name val="Calibri"/></font>'];
    var A = function (h, v, w) { return '<alignment' + (h ? ' horizontal="' + h + '"' : '') + ' vertical="' + (v || 'center') + '"' + (w ? ' wrapText="1"' : '') + '/>'; };
    var xf = function (font, border, fmt, al) { return '<xf numFmtId="' + (fmt || 0) + '" fontId="' + font + '" fillId="0" borderId="' + border + '" xfId="0"' + (fmt ? ' applyNumberFormat="1"' : '') + ' applyFont="1" applyBorder="1" applyAlignment="1">' + (al || '') + '</xf>'; };
    var X = [xf(0, 0, 0, ''), xf(1, 0, 0, ''), xf(0, 1, 0, A('left', 'center', 1)), xf(1, 1, 0, A('center', 'center', 1)), xf(0, 1, 0, A('center', 'center', 1)), xf(1, 1, 0, A('center')),
      xf(0, 1, 164, A('right')), xf(1, 1, 165, A('right')), xf(1, 1, 168, A('center')), xf(1, 1, 166, A('center')), xf(2, 0, 0, A('center')), xf(3, 0, 0, A('center')), xf(1, 1, 0, A('right')),
      xf(0, 1, 167, A('center')), xf(4, 1, 0, A('center')), xf(5, 0, 0, ''), xf(6, 0, 0, ''), xf(1, 1, 0, A('left', 'center', 1)), xf(1, 1, 169, A('left')), xf(1, 0, 165, A('left')), xf(7, 1, 0, A('center')), xf(8, 1, 0, A('center')),
      xf(1, 1, 0, A('left', 'center', 1)), xf(1, 1, 0, A('center'))];
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + nf + '<fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts>'
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
      + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF000000"/></left><right style="thin"><color rgb="FF000000"/></right><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + X.length + '">' + X.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }
  function Lembar(nama) {
    var sel = {}, tinggi = {}, lebar = {}, gab = [], link = [];
    var L = {
      nama: nama,
      set: function (c, r, v, s, f) { sel[r] = sel[r] || {}; sel[r][c] = { v: v, s: s || 0, f: f }; return L; },  /* c,r 0-based; f = rumus tanpa '=' */
      gabung: function (c1, r1, c2, r2, s) { gab.push(kol(c1) + (r1 + 1) + ':' + kol(c2) + (r2 + 1)); if (s != null) for (var r = r1; r <= r2; r++) for (var c = c1; c <= c2; c++) if (!(sel[r] && sel[r][c])) L.set(c, r, null, s); return L; },
      tinggi: function (r, h) { tinggi[r] = h; return L; }, lebar: function (c, w) { lebar[c] = w; return L; },
      link: function (c, r, url) { link.push({ ref: kol(c) + (r + 1), url: url }); return L; },
      xml: function (adaGambar, fitTinggi) {
        var rows = Object.keys(sel).map(Number).concat(Object.keys(tinggi).map(Number)).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
        var sd = rows.map(function (r) {
          var cs = sel[r] ? Object.keys(sel[r]).map(Number).sort(function (a, b) { return a - b; }) : [];
          return '<row r="' + (r + 1) + '"' + (tinggi[r] ? ' ht="' + tinggi[r] + '" customHeight="1"' : '') + '>' + cs.map(function (c) {
            var o = sel[r][c], ref = kol(c) + (r + 1);
            if (o.f) return '<c r="' + ref + '" s="' + o.s + '"><f>' + x(o.f) + '</f></c>';
            if (o.v == null || o.v === '') return '<c r="' + ref + '" s="' + o.s + '"/>';
            if (typeof o.v === 'number') return '<c r="' + ref + '" s="' + o.s + '"><v>' + o.v + '</v></c>';
            return '<c r="' + ref + '" s="' + o.s + '" t="inlineStr"><is><t xml:space="preserve">' + x(o.v) + '</t></is></c>';
          }).join('') + '</row>';
        }).join('');
        var cols = Object.keys(lebar).map(Number).sort(function (a, b) { return a - b; }).map(function (c) { return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + lebar[c] + '" customWidth="1"/>'; }).join('');
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
          + '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>'
          + (cols ? '<cols>' + cols + '</cols>' : '') + '<sheetData>' + sd + '</sheetData>'
          + (gab.length ? '<mergeCells count="' + gab.length + '">' + gab.map(function (g) { return '<mergeCell ref="' + g + '"/>'; }).join('') + '</mergeCells>' : '')
          + (link.length ? '<hyperlinks>' + link.map(function (h, i) { return '<hyperlink ref="' + h.ref + '" r:id="rIdL' + (i + 1) + '"/>'; }).join('') + '</hyperlinks>' : '')
          + '<printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>'
          + '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="' + (fitTinggi ? 1 : 0) + '"/>'
          + (adaGambar ? '<drawing r:id="rIdG"/>' : '') + '</worksheet>';
      },
      rels: function (adaGambar, idx) {
        var R = link.map(function (h, i) { return '<Relationship Id="rIdL' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="' + x(h.url) + '" TargetMode="External"/>'; });
        if (adaGambar) R.push('<Relationship Id="rIdG" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing' + idx + '.xml"/>');
        return R.length ? '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + R.join('') + '</Relationships>' : '';
      }
    };
    return L;
  }
  function gambarXml(cx, cy) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + '<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="' + cx + '" cy="' + cy + '"/>'
      + '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Kop WHL"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdK"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>'
      + '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>';
  }

  function buatXlsx(D, kop) {
    var S = susun(D), n = S.nHari, adaKop = !!(kop && kop.b64);
    var judulBulan = 'Bulan ' + (D.namaBulan || '') + '  -  Periode 1 s/d ' + n + ' ' + String(D.namaBulan || '').replace(/\s*\d{4}$/, '') + ' ' + S.th + (D.contoh ? '   (CONTOH)' : '');
    var A = Lembar('Pengajuan Lembur'), B = Lembar('Rincian Lembur');
    var R0 = adaKop ? 9 : 0; /* baris judul (0-based); kop di atasnya */
    var nKol = 2 + n + 3, cT = 2 + n;
    /* --- parameter (dipakai rumus kedua sheet) --- */
    A.gabung(0, R0, nKol - 1, R0).set(0, R0, 'PENGAJUAN LEMBUR', GY.judul).gabung(0, R0 + 1, nKol - 1, R0 + 1).set(0, R0 + 1, judulBulan, GY.sub);
    var rP = R0 + 2;
    A.set(0, rP, 'Tarif / jam:', GY.tebal).gabung(0, rP, 1, rP).set(2, rP, S.tarif, GY.paramRp).gabung(2, rP, 5, rP).set(7, rP, 'Maks jam / hari:', GY.tebal).gabung(7, rP, 11, rP).set(12, rP, S.maks, GY.tebal);
    var TAR = "'Pengajuan Lembur'!$C$" + (rP + 1), MK = "'Pengajuan Lembur'!$M$" + (rP + 1);

    /* --- sheet Rincian (dulu, supaya rentang diketahui) --- */
    B.gabung(0, R0, 8, R0).set(0, R0, 'RINCIAN LEMBUR', GY.judul).gabung(0, R0 + 1, 8, R0 + 1).set(0, R0 + 1, judulBulan, GY.sub);
    var r0 = R0 + 3, r = r0 + 1;
    ['No', 'Tanggal', 'Nama', 'Jabatan', 'Jam mulai - selesai', 'Jam ACC', 'Jam dihitung', 'Keterangan pekerjaan', 'Foto bukti'].forEach(function (t, j) { B.set(j, r0, t, GY.selKepala); });
    var no = 0, subTot = [];
    S.orang.forEach(function (o) {
      var awal = r;
      o.rinci.forEach(function (q) {
        no++; var t = String(q.tanggal || ''), sr = serial(+t.slice(0, 4), +t.slice(5, 7), +t.slice(8, 10)), R = r + 1;
        B.set(0, r, no, GY.selTengah).set(1, r, sr, GY.selTgl).set(2, r, o.nama, GY.selKiri).set(3, r, o.jabatan, GY.selKiri)
          .set(4, r, (q.mulai || '-') + ' - ' + (q.sampai || '-'), GY.selTengah).set(5, r, D.perJam && q.menit != null ? Math.round(q.menit / 60 * 100) / 100 : Number(q.jamAcc) || 0, GY.selTengah) /* lembur-per-jam-17des */
          .set(6, r, D.perJam ? Number(q.jamHitung) || 0 : null, GY.selJamAngka, D.perJam ? null : r === awal ? 'MAX(0,MIN(F' + R + ',' + MK + '))' : 'MAX(0,MIN(F' + R + ',' + MK + '-SUMIFS(G$' + (awal + 1) + ':G' + r + ',B$' + (awal + 1) + ':B' + r + ',B' + R + ')))')
          .set(7, r, bersih(q.ket) || '-', GY.selKiri);
        if (q.fotoUrl) B.set(8, r, 'Lihat foto', GY.selLink).link(8, r, q.fotoUrl); else B.set(8, r, '-', GY.selTengah);
        B.tinggi(r, 30); r++;
      });
      var R = r + 1;
      B.gabung(0, r, 5, r, GY.selLabelKanan).set(0, r, 'Total ' + o.nama, GY.selLabelKanan).set(6, r, null, GY.selJamAngka, 'SUM(G' + (awal + 1) + ':G' + r + ')')
        .gabung(7, r, 8, r, GY.selKaliRp).set(7, r, null, GY.selKaliRp, 'G' + R + '*' + TAR);
      B.tinggi(r, 18); subTot.push(R); r++;
    });
    var RT = r + 1;
    B.gabung(0, r, 5, r, GY.selLabelKanan).set(0, r, 'JUMLAH KESELURUHAN', GY.selLabelKanan).set(6, r, null, GY.selJamAngka, subTot.length ? subTot.map(function (z) { return 'G' + z; }).join('+') : '0')
      .gabung(7, r, 8, r, GY.selKaliRp).set(7, r, null, GY.selKaliRp, 'G' + RT + '*' + TAR);
    B.set(0, r + 2, 'Foto bukti: klik "Lihat foto" (link Drive, hanya akun kantor). ' + (D.fotoWajib === false ? 'Foto bukti tidak wajib: ajuan ACC tanpa foto tetap dihitung.' : 'Ajuan ACC tanpa foto tidak dihitung' + (D.tanpaFoto ? ' (' + D.tanpaFoto + ' ajuan).' : '.')), GY.miring); /* lembur-sisa-4des */
    [5, 11, 24, 18, 15, 8, 9, 50, 12].forEach(function (w, j) { B.lebar(j, w); });
    var rl = Math.max(r0 + 1, r - 1);
    var rN = "'Rincian Lembur'!$C$" + (r0 + 2) + ":$C$" + (rl + 1), rTg = "'Rincian Lembur'!$B$" + (r0 + 2) + ":$B$" + (rl + 1), rJ = "'Rincian Lembur'!$G$" + (r0 + 2) + ":$G$" + (rl + 1);

    /* --- sheet kalender --- */
    A.lebar(0, 4.5).lebar(1, 26); for (var d = 1; d <= n; d++) A.lebar(1 + d, 4.2); A.lebar(cT, 7).lebar(cT + 1, 9).lebar(cT + 2, 13);
    var h1 = rP + 2, h2 = h1 + 1;
    A.gabung(0, h1, 0, h2, GY.selKepala).set(0, h1, 'No', GY.selKepala).gabung(1, h1, 1, h2, GY.selKepala).set(1, h1, 'Nama / Jabatan', GY.selKepala);
    for (d = 1; d <= n; d++) { var wd = hariKe(S.th, S.bl, d); A.set(1 + d, h1, serial(S.th, S.bl, d), GY.selTglD).set(1 + d, h2, HARI[wd], wd === 0 ? GY.selHariMin : GY.selHari); }
    ['Total jam', 'Tarif per jam', 'Jumlah (Rp)'].forEach(function (t, k) { A.gabung(cT + k, h1, cT + k, h2, GY.selKepala).set(cT + k, h1, t, GY.selKepala); });
    A.tinggi(h1, 15).tinggi(h2, 12);
    var rr = h2 + 1, first = rr;
    S.orang.forEach(function (o, i) {
      var R = rr + 1;
      A.set(0, rr, i + 1, GY.selTengah).set(1, rr, o.nama + '\n' + o.jabatan, GY.selTebalKiri).tinggi(rr, 26);
      for (var d = 1; d <= n; d++) { var Lc = kol(1 + d); A.set(1 + d, rr, null, GY.selJam, 'SUMIFS(' + rJ + ',' + rN + ',"' + o.nama.replace(/"/g, '""') + '",' + rTg + ',' + Lc + '$' + (h1 + 1) + ')'); }
      A.set(cT, rr, null, GY.selJamAngka, 'SUM(C' + R + ':' + kol(1 + n) + R + ')').set(cT + 1, rr, null, GY.selRibu, '$C$' + (rP + 1)).set(cT + 2, rr, null, GY.selRibu, kol(cT) + R + '*' + kol(cT + 1) + R);
      rr++;
    });
    var last = rr;
    A.gabung(0, rr, cT - 1, rr, GY.selLabelKanan).set(0, rr, 'TOTAL KESELURUHAN', GY.selLabelKanan)
      .set(cT, rr, null, GY.selJamAngka, S.orang.length ? 'SUM(' + kol(cT) + (first + 1) + ':' + kol(cT) + last + ')' : '0').set(cT + 1, rr, null, GY.selTengah)
      .set(cT + 2, rr, null, GY.selRpTebal, S.orang.length ? 'SUM(' + kol(cT + 2) + (first + 1) + ':' + kol(cT + 2) + last + ')' : '0');
    var rc = rr + 2;
    A.set(0, rc, 'Catatan:', GY.tebal);
    ['1. Angka di kalender = jam lembur ACC pimpinan per tanggal kerja. Maks ' + S.maks + ' jam/hari dihitung.' + catJam(D), /* lembur-per-jam-17des */
      '2. Tarif Rp ' + ribu(S.tarif) + '/jam semua jabatan. Jumlah = Total jam x Tarif. Ajuan ditolak / menunggu tidak dihitung.',
      (D.fotoWajib === false ? '3. Foto bukti tidak wajib: ajuan ACC tanpa foto tetap dihitung. Rincian, jam mulai-selesai & link foto di sheet "Rincian Lembur".' : '3. Hanya lembur yang sudah ada foto bukti yang dihitung.' + ketWeb(D) + ' Rincian, jam mulai-selesai & link foto di sheet "Rincian Lembur".')].concat(catMulai(D) ? ['4. ' + catMulai(D)] : []).forEach(function (t, k) { A.set(1, rc + 1 + k, t, GY.biasa); });
    var rt = rc + 5, T = D.ttd && D.ttd.length ? D.ttd : [];
    A.set(19, rt, (D.kota || 'Muara Enim') + ', ' + (D.tglCetak || ''), GY.biasa);
    T.slice(0, 2).forEach(function (t, k) { var c = k ? 19 : 1; A.set(c, rt + 1, t.ket, GY.biasa).set(c, rt + 6, t.nama, GY.ttdNama).set(c, rt + 7, t.jabatan, GY.biasa); });

    /* --- rakit --- */
    var kopU = adaKop ? b64ke(kop.b64) : null, cx = 720 * 9525, cy = adaKop ? Math.round(720 * kop.h / kop.w) * 9525 : 0;
    var F = [], ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + (adaKop ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/drawings/drawing2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : '') + '</Types>';
    F.push({ nama: '[Content_Types].xml', isi: utf8(ct) });
    F.push({ nama: '_rels/.rels', isi: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') });
    F.push({ nama: 'xl/workbook.xml', isi: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Pengajuan Lembur" sheetId="1" r:id="rId1"/><sheet name="Rincian Lembur" sheetId="2" r:id="rId2"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>') });
    F.push({ nama: 'xl/_rels/workbook.xml.rels', isi: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') });
    F.push({ nama: 'xl/styles.xml', isi: utf8(gayaXml(S.tarif)) });
    [A, B].forEach(function (L, i) {
      F.push({ nama: 'xl/worksheets/sheet' + (i + 1) + '.xml', isi: utf8(L.xml(adaKop, i === 0)) });
      var rl = L.rels(adaKop, i + 1); if (rl) F.push({ nama: 'xl/worksheets/_rels/sheet' + (i + 1) + '.xml.rels', isi: utf8(rl) });
      if (adaKop) {
        F.push({ nama: 'xl/drawings/drawing' + (i + 1) + '.xml', isi: utf8(gambarXml(cx, cy)) });
        F.push({ nama: 'xl/drawings/_rels/drawing' + (i + 1) + '.xml.rels', isi: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdK" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/kop.jpeg"/></Relationships>') });
      }
    });
    if (adaKop) F.push({ nama: 'xl/media/kop.jpeg', isi: kopU });
    return zip(F);
  }

  function keB64(u) {
    if (typeof btoa === 'function') { var s = '', i, k = 0x8000; for (i = 0; i < u.length; i += k) s += String.fromCharCode.apply(null, u.subarray(i, i + k)); return btoa(s); }
    return Buffer.from(u).toString('base64');
  }
  G.WHL_LEX = { pdf: buatPdf, xlsx: buatXlsx, keB64: keB64, susun: susun, _zip: zip, _crc32: crc32, _jpeg: jpegUkuran, _lebar: lebarTeks };
})(typeof window !== 'undefined' ? window : globalThis);
