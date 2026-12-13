/* WHL App — EXPORT PDF & EXCEL DATA KARYAWAN (v3.86, karyawan-ekspor-2des, Armand 2 Des 2026).
 * Reza: "Sama tambahin esport pdf dan excelnya bro" (halaman Data karyawan) + "Ikutin bro karena kan kita yang pegang otoritas saja yang bisa".
 *   Isi = daftar yang SEDANG TAMPIL (ikut saringan Semua/Staf/Driver, Aktif/Nonaktif, Belum lengkap, divisi, pencarian).
 *   Kolom: No, ID, Nama, Jabatan, Divisi, Lambung, Status, Tgl masuk, No HP, NIK KTP, No KK, No SIM, Gol SIM, SIM berlaku, Bank, No rekening, BPJS TK, BPJS Kesehatan,
 *   Kelengkapan, Data belum ada. Total per divisi di bawah. Polos tanpa kop, judul "Data Karyawan PT. Whale Holder Logistic" + tanggal cetak.
 *   Isian tambahan (HP, NIK, SIM, BPJS, tgl masuk) dari server pusatKbEksporData = HANYA Fanza/Reza/Rike/Adel (server menolak lainnya).
 *   Berkas dirakit di HP (tanpa CDN / layanan luar), dibuka lewat WHL_BERKAS (sama seperti export lembur). Data tidak disimpan di HP.
 * Mesin PDF & ZIP = salinan dari lib/lembur-ekspor.js (Hesti), berkas itu sendiri TIDAK diubah.
 */
(function (G) {
  'use strict';
  /* ---- mesin disalin dari lib/lembur-ekspor.js (sha 2460b528) ---- */
  var LEBAR = {"Helvetica":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],"Helvetica-Bold":[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556],"Helvetica-Oblique":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500]}; /* lebar huruf Helvetica / Bold / Oblique (per 1000), kode 32..255, dari metrik standar PDF */
  function b64ke(b64) {
    if (typeof atob === 'function') { var s = atob(b64), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
    return new Uint8Array(Buffer.from(b64, 'base64')); /* node (tes) */
  }
  function utf8(s) { if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s); return new Uint8Array(Buffer.from(s, 'utf8')); }
  function latin(s) { s = String(s == null ? '' : s); var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); u[i] = c < 256 ? c : 63; } return u; }
  function gabung(parts) { var n = 0, i; for (i = 0; i < parts.length; i++) n += parts[i].length; var o = new Uint8Array(n), p = 0; for (i = 0; i < parts.length; i++) { o.set(parts[i], p); p += parts[i].length; } return o; }
  function bersih(s) { return String(s == null ? '' : s).replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim(); } /* lembur-export-tanpa-kop-1des: perbaikan huruf rusak */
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

  var KOLOM = [ /* lebar w (pt PDF; kolom terakhir = sisa dari 794 pt isi A4 mendatar) & x (lebar kolom Excel) */
    { k: 'no', j: 'No', w: 14, x: 5, r: 'c' }, { k: 'id', j: 'ID', w: 38, x: 12 }, { k: 'nama', j: 'Nama', w: 64, x: 28 }, { k: 'jabatan', j: 'Jabatan', w: 52, x: 20 },
    { k: 'divisi', j: 'Divisi', w: 46, x: 14 }, { k: 'lambung', j: 'Lambung', w: 26, x: 10 }, { k: 'status', j: 'Status', w: 30, x: 11 }, { k: 'tglMasuk', j: 'Tgl masuk', w: 36, x: 11, r: 'c' },
    { k: 'hp', j: 'No HP', w: 42, x: 15 }, { k: 'nik', j: 'NIK KTP', w: 56, x: 19 }, { k: 'noKk', j: 'No KK', w: 56, x: 19 }, { k: 'noSim', j: 'No SIM', w: 48, x: 16 },
    { k: 'golSim', j: 'Gol SIM', w: 18, x: 8, r: 'c' }, { k: 'simBerlaku', j: 'SIM berlaku', w: 36, x: 11, r: 'c' }, { k: 'bank', j: 'Bank', w: 18, x: 7, r: 'c' }, { k: 'noRek', j: 'No rekening', w: 36, x: 13 },
    { k: 'kpj', j: 'BPJS TK', w: 38, x: 14 }, { k: 'jkn', j: 'BPJS Kesehatan', w: 46, x: 16 }, { k: 'lengkap', j: 'Kelengkapan', w: 32, x: 12, r: 'c' }, { k: 'kurang', j: 'Data belum ada', w: 0, x: 40 }];
  (function () { var t = 0; KOLOM.forEach(function (c) { t += c.w; }); KOLOM[KOLOM.length - 1].w = 794 - t; })();
  var KOLOM_X = KOLOM.concat([{ k: 'email', j: 'Email', x: 28 }, { k: 'darNama', j: 'Kontak darurat', x: 24 }, { k: 'darHub', j: 'Hubungan', x: 14 }, { k: 'darHp', j: 'No kontak darurat', x: 17 }]); /* kontak-darurat-13des: Excel saja, PDF sudah penuh */
  var JUDUL = 'Data Karyawan PT. Whale Holder Logistic';

  function dmy(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(t || ''); }
  /** L = daftar tampil (pusatKbDaftar), X = {ID -> isian tambahan} (pusatKbEksporData). */
  function susun(L, X, saringan, tglCetak) {
    var per = {};
    var baris = (L || []).map(function (p, i) {
      var e = (X || {})[p.id] || {}, dv = p.divisi || (p.jenis === 'DRIVER' ? 'DRIVER' : 'LAINNYA'); per[dv] = (per[dv] || 0) + 1;
      return { no: i + 1, id: p.id || '', nama: bersih(p.nama), jabatan: bersih(p.jabatan), divisi: dv, lambung: p.lambung || '', status: (p.nonaktif ? 'NONAKTIF' : 'AKTIF') + (p.magang ? ', MAGANG' : ''), /* status-magang-13des */
        tglMasuk: dmy(e.tglMasuk), hp: e.hp || '', nik: e.nik || '', noSim: e.noSim || '', golSim: e.golSim || '', simBerlaku: dmy(e.simBerlaku), noKk: e.noKk || '', bank: e.noRek ? (e.bank || 'BCA') : '', noRek: e.noRek || '', kpj: e.kpj || '', jkn: e.jkn || '', email: e.email || '', darNama: e.darNama || '', darHub: e.darHub || '', darHp: e.darHp || '', /* kontak-darurat-13des */
        lengkap: p.nonaktif ? '-' : p.nKurang ? 'Kurang ' + p.nKurang : 'Lengkap', kurang: p.nonaktif ? '' : (p.kurang || []).join(', ') };
    });
    return { baris: baris, perDivisi: Object.keys(per).sort().map(function (d) { return [d, per[d]]; }), saringan: saringan || 'Semua', tglCetak: tglCetak || '' };
  }

  /* ======================= PDF (A4 mendatar) ======================= */
  function buatPdf(S) {
    var p = PDF(), W = p.W, H = p.H, m = 24, fs = 5.5, lh = 6.6, top = 70, bawah = H - 26;
    var xs = [m]; KOLOM.forEach(function (c, i) { xs.push(xs[i] + c.w); });
    var tinggiKepala = 14;
    /* pecah teks + tata halaman dulu (supaya "hal x dari n" benar) */
    var R = S.baris.map(function (b) {
      var sel = KOLOM.map(function (c) { return pecah(String(b[c.k] == null ? '' : b[c.k]), 'Helvetica', fs, c.w - 4); });
      return { b: b, sel: sel, h: Math.max.apply(null, sel.map(function (s) { return s.length; })) * lh + 3 };
    });
    var hal = [[]], y = top + tinggiKepala;
    R.forEach(function (r) { if (y + r.h > bawah) { hal.push([]); y = top + tinggiKepala; } hal[hal.length - 1].push(r); y += r.h; });
    var tinggiDiv = 16 + (S.perDivisi.length + 1) * 11 + 14, perluHalDiv = y + tinggiDiv > bawah;
    var nHal = hal.length + (perluHalDiv ? 1 : 0);
    function kepalaHal(i) {
      p.halaman().garis(0.5);
      p.teks(m, 30, JUDUL, 'Helvetica-Bold', 13, 'l');
      p.teks(m, 44, 'Saringan: ' + S.saringan + '  |  ' + S.baris.length + ' orang  |  dicetak ' + S.tglCetak, 'Helvetica', 7.5, 'l');
      p.teks(m, 55, 'RAHASIA - berisi data pribadi (NIK, KK, SIM, rekening, BPJS, No HP). Hanya untuk pengelola data karyawan.', 'Helvetica-Oblique', 6.5, 'l');
      p.teks(W - m, 30, 'Hal ' + (i + 1) + ' / ' + nHal, 'Helvetica', 7.5, 'r');
    }
    function kepalaTabel(y0) {
      KOLOM.forEach(function (c, i) { p.kotak(xs[i], y0, c.w, tinggiKepala); var L = pecah(c.j, 'Helvetica-Bold', fs, c.w - 3); L.forEach(function (t, k) { p.teks(xs[i] + c.w / 2, y0 + (L.length > 1 ? 5.6 + k * 6.4 : 9.2), t, 'Helvetica-Bold', L.length > 1 ? 5.4 : fs, 'c'); }); });
    }
    hal.forEach(function (isi, i) {
      kepalaHal(i); kepalaTabel(top); var yy = top + tinggiKepala;
      isi.forEach(function (r) {
        KOLOM.forEach(function (c, j) {
          p.kotak(xs[j], yy, c.w, r.h);
          r.sel[j].forEach(function (t, k) { var by = yy + 6.6 + k * lh; if (c.r === 'c') p.teks(xs[j] + c.w / 2, by, t, 'Helvetica', fs, 'c'); else p.teks(xs[j] + 1.8, by, t, 'Helvetica', fs, 'l'); });
        });
        yy += r.h;
      });
      if (i === hal.length - 1) y = yy;
    });
    if (!S.baris.length) { p.teks(m, top + tinggiKepala + 12, 'Tidak ada orang yang cocok dengan saringan.', 'Helvetica-Oblique', 8, 'l'); y = top + tinggiKepala + 16; }
    /* total per divisi */
    if (perluHalDiv) { kepalaHal(nHal - 1); y = top; }
    var y0 = y + 14, x0 = m, w1 = 110, w2 = 50;
    p.teks(x0, y0, 'Total per divisi', 'Helvetica-Bold', 8, 'l'); y0 += 5;
    S.perDivisi.concat([['TOTAL', S.baris.length]]).forEach(function (d, k, A) {
      var tebal = k === A.length - 1; p.kotak(x0, y0, w1, 11).kotak(x0 + w1, y0, w2, 11);
      p.teks(x0 + 3, y0 + 8, d[0], tebal ? 'Helvetica-Bold' : 'Helvetica', 7, 'l').teks(x0 + w1 + w2 / 2, y0 + 8, String(d[1]), tebal ? 'Helvetica-Bold' : 'Helvetica', 7, 'c'); y0 += 11;
    });
    return p.selesai(JUDUL);
  }

  /* ======================= XLSX ======================= */
  function x(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kol(n) { var s = ''; n++; while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; }
  function gaya() {
    var fonts = '<fonts count="4"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><i/><sz val="9"/><name val="Calibri"/></font></fonts>';
    var A = function (h, w) { return '<alignment' + (h ? ' horizontal="' + h + '"' : '') + ' vertical="center"' + (w ? ' wrapText="1"' : '') + '/>'; };
    var xf = function (f, b, al) { return '<xf numFmtId="0" fontId="' + f + '" fillId="0" borderId="' + b + '" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">' + al + '</xf>'; };
    var X = [xf(0, 0, ''), xf(1, 0, ''), xf(0, 1, A('left', 1)), xf(1, 1, A('center', 1)), xf(0, 1, A('center')), xf(2, 0, ''), xf(0, 0, ''), xf(1, 1, A('left')), xf(1, 1, A('center')), xf(3, 0, ''),
      '<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1">' + A('left') + '</xf>'];
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + fonts
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
      + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF000000"/></left><right style="thin"><color rgb="FF000000"/></right><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + X.length + '">' + X.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }
  var GY = { biasa: 0, tebal: 1, sel: 2, kepala: 3, tengah: 4, judul: 5, sub: 6, tebalSel: 7, tebalTengah: 8, miring: 9, teks: 10 };
  var TEKS = { id: 1, hp: 1, nik: 1, noKk: 1, noSim: 1, noRek: 1, kpj: 1, jkn: 1, darHp: 1, email: 1 }; /* angka panjang = teks (0 di depan & 16 digit tidak rusak) */
  function buatXlsx(S) {
    var rows = [], gab = [];
    function sel(c, r, v, s, f) { (rows[r] = rows[r] || [])[c] = { v: v, s: s, f: f }; }
    var KOLOM = KOLOM_X, nK = KOLOM.length; /* kontak-darurat-13des */
    sel(0, 0, JUDUL, GY.judul); gab.push('A1:' + kol(nK - 1) + '1');
    sel(0, 1, 'Saringan: ' + S.saringan + '  |  ' + S.baris.length + ' orang  |  dicetak ' + S.tglCetak, GY.sub); gab.push('A2:' + kol(nK - 1) + '2');
    sel(0, 2, 'RAHASIA - berisi data pribadi (NIK, KK, SIM, rekening, BPJS, No HP). Hanya untuk pengelola data karyawan.', GY.miring);
    var rh = 3; KOLOM.forEach(function (c, j) { sel(j, rh, c.j, GY.kepala); });
    S.baris.forEach(function (b, i) { KOLOM.forEach(function (c, j) { var v = b[c.k]; sel(j, rh + 1 + i, c.k === 'no' ? Number(v) : v, c.k === 'no' || c.r === 'c' ? GY.tengah : TEKS[c.k] ? GY.teks : GY.sel); }); });
    var akhir = rh + S.baris.length, rD = akhir + 2, cDiv = 4, colDiv = kol(cDiv);
    sel(0, rD, 'Total per divisi', GY.tebal);
    S.perDivisi.forEach(function (d, k) { var r = rD + 1 + k; sel(0, r, d[0], GY.sel); gab.push('A' + (r + 1) + ':B' + (r + 1)); sel(1, r, '', GY.sel); sel(2, r, null, GY.tengah, S.baris.length ? 'COUNTIF($' + colDiv + '$' + (rh + 2) + ':$' + colDiv + '$' + (akhir + 1) + ',A' + (r + 1) + ')' : '0'); });
    var rT = rD + 1 + S.perDivisi.length; sel(0, rT, 'TOTAL', GY.tebalSel); sel(1, rT, '', GY.tebalSel); gab.push('A' + (rT + 1) + ':B' + (rT + 1));
    sel(2, rT, null, GY.tebalTengah, S.perDivisi.length ? 'SUM(C' + (rD + 2) + ':C' + rT + ')' : '0');
    var sd = rows.map(function (R, r) {
      if (!R) return '';
      return '<row r="' + (r + 1) + '"' + (r === rh ? ' ht="30" customHeight="1"' : '') + '>' + R.map(function (o, c) {
        if (!o) return ''; var ref = kol(c) + (r + 1);
        if (o.f) return '<c r="' + ref + '" s="' + o.s + '"><f>' + x(o.f) + '</f></c>';
        if (o.v == null || o.v === '') return '<c r="' + ref + '" s="' + o.s + '"/>';
        if (typeof o.v === 'number') return '<c r="' + ref + '" s="' + o.s + '"><v>' + o.v + '</v></c>';
        return '<c r="' + ref + '" s="' + o.s + '" t="inlineStr"><is><t xml:space="preserve">' + x(o.v) + '</t></is></c>';
      }).join('') + '</row>';
    }).join('');
    var cols = KOLOM.map(function (c, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + c.x + '" customWidth="1"/>'; }).join('');
    var lembar = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="' + (rh + 1) + '" topLeftCell="A' + (rh + 2) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>'
      + '<cols>' + cols + '</cols><sheetData>' + sd + '</sheetData>'
      + (S.baris.length ? '<autoFilter ref="A' + (rh + 1) + ':' + kol(nK - 1) + (akhir + 1) + '"/>' : '')
      + '<mergeCells count="' + gab.length + '">' + gab.map(function (g) { return '<mergeCell ref="' + g + '"/>'; }).join('') + '</mergeCells>'
      + '<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
    return berkasXlsx(lembar, gaya(), 'Data Karyawan', S.baris.length ? '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'Data Karyawan\'!$A$' + (rh + 1) + ':$' + kol(nK - 1) + '$' + (akhir + 1) + '</definedName></definedNames>' : '');
  }
  /** Bungkus 1 lembar jadi .xlsx (dipakai Export Excel & format formulir). tambah = [{nama, isi}], jenis = Override tambahan. ekspor-formulir-13des */
  function berkasXlsx(lembar, gy, namaSheet, dn, tambah, jenis) {
    var F = [];
    F.push({ nama: '[Content_Types].xml', isi: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' + (jenis || '') + '</Types>') });
    F.push({ nama: '_rels/.rels', isi: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') });
    F.push({ nama: 'xl/workbook.xml', isi: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + namaSheet + '" sheetId="1" r:id="rId1"/></sheets>' + dn + '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>') });
    F.push({ nama: 'xl/_rels/workbook.xml.rels', isi: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') });
    F.push({ nama: 'xl/styles.xml', isi: utf8(gy) });
    F.push({ nama: 'xl/worksheets/sheet1.xml', isi: utf8(lembar) });
    (tambah || []).forEach(function (t) { F.push({ nama: t.nama, isi: utf8(t.isi) }); });
    return zip(F);
  }
  /* ======================= FORMAT FORMULIR DATA DIRI (ekspor-formulir-13des, Hesti 13 Des 2026) =======================
   * Judul = salinan persis hasil Google Form (ejaan & spasinya dibiarkan). Urutan = KFM_ISI di server KaryawanFormulir.gs. [judul, lebar, jenis]
   * jenis: w = waktu, d = tanggal, t = teks (angka panjang & nol depan utuh), u = tautan berkas. */
  var KFM_KOLOM = [['Timestamp', 18.88, 'w'], ['Nama sesuai KTP', 25.13, 't'], ['No KTP', 18.88, 't'], ['No Simper  (wajib diisi driver)', 26.5, 't'], ['Alamat sesuai KTP ', 89.75, 't'],
    ['Alamat Domisi (Kost/Kontrak) Copy Paste Alamat KTP jika sama', 37.63, 't'], ['Agama', 18.88, 't'], ['No SIM (wajib diisi driver)', 23.88, 't'], ['Email Pribadi', 18.88, 't'], ['Tanggal Lahir', 18.88, 'd'],
    ['Jabatan di Perusahaan', 22, 't'], ['Tempat Lahir', 18.88, 't'], ['Tanggal Join', 18.88, 'd'], ['Penempatan', 18.88, 't'], ['Nama Emergency Contact', 24.25, 't'], ['Nomor HP Emergency Contact', 27.5, 't'],
    ['No Handphone', 18.88, 't'], ['Hubungan dengen Emergency Contact', 33.13, 't'], ['Status Pernikahan', 18.88, 't'], ['Nama Suami/Istri (Jika sudah menikah)', 34.13, 't'], ['No Kartu Keluarga', 22, 't'],
    ['No NPWP (Jika ada)', 20.13, 't'], ['Status PTKP', 18.88, 't'], ['No BPJS Kesehatan', 19.75, 't'], ['No BPJS Ketenagakerjaan', 24.13, 't'], ['Nama Rekening Bank untuk Gajian ', 37.63, 't'],
    ['Foto Formal Tampak Depan', 25.38, 'u'], ['Scan KTP ', 18.88, 'u'], ['Scan Kartu Keluarga', 20.13, 'u'], ['Scan NPWP', 18.88, 'u'], ['Scan Ijazah Terakhir dan Transkrip Nilai', 33.75, 'u'],
    ['Scan SIM (Wajib diisi driver)', 25.63, 'u'], ['Scan Simper (Wajib diisi driver)', 27.88, 'u'], ['Nomor Rekening', 18.88, 't'], ['Atas Nama', 18.88, 't'], ['Nama Ibu Kandung', 18.88, 't'], ['No Kartu Keluarga 2', 19, 't']];
  /** 'yyyy-MM-dd' / 'dd/MM/yyyy[ HH:mm[:ss]]' -> nomor tanggal Excel; bentuk lain -> null (ditulis apa adanya sebagai teks). */
  function nomorTgl(v) {
    var s = String(v || ''), m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/), k = !m && s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[ ,]+(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
    if (k) m = [0, k[3], k[2], k[1], k[4], k[5], k[6]]; if (!m) return null;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 86400000 + 25569;
  }
  function gayaFormulir() {
    var xf = function (f, isi, nf, h) { return '<xf numFmtId="' + nf + '" fontId="' + f + '" fillId="' + isi + '" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment' + (h ? ' horizontal="left"' : '') + ' vertical="center"/></xf>'; };
    var isi = function (c) { return '<fill><patternFill patternType="solid"><fgColor rgb="' + c + '"/><bgColor rgb="' + c + '"/></patternFill></fill>'; }, hrf = function (x) { return '<font>' + x + '<name val="Arial"/></font>'; };
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="m/d/yyyy h:mm:ss"/></numFmts>'
      + '<fonts count="3">' + hrf('<sz val="10"/><color rgb="FF000000"/>') + hrf('<sz val="10"/><color rgb="FFFFFFFF"/>') + hrf('<u/><sz val="10"/><color rgb="FF0000FF"/>') + '</fonts>'
      + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + isi('FF5B3F86') + '</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">' + xf(0, 0, 0) + xf(1, 2, 0, 1) + xf(0, 0, 49) + xf(0, 0, 164) + xf(0, 0, 14) + xf(2, 0, 49) + '</cellXfs>'
      + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="3"><dxf>' + isi('FF5B3F86') + '</dxf><dxf>' + isi('FFFFFFFF') + '</dxf><dxf>' + isi('FFF8F9FA') + '</dxf></dxfs>'
      + '<tableStyles count="1"><tableStyle count="3" pivot="0" name="Form Responses 1-style"><tableStyleElement dxfId="0" type="headerRow"/><tableStyleElement dxfId="1" type="firstRowStripe"/><tableStyleElement dxfId="2" type="secondRowStripe"/></tableStyle></tableStyles></styleSheet>';
  }
  /** B = [[37 isian teks dari server]] -> byte .xlsx */
  function buatFormulir(B) {
    var GF = { t: 2, w: 3, d: 4, u: 5 }, taut = [], aR = kol(KFM_KOLOM.length - 1) + (B.length + 1), XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/';
    var teks = function (ref, s, v) { return '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>'; };
    var baris = function (r, isi) { return '<row r="' + r + '" ht="22.5" customHeight="1">' + isi.join('') + '</row>'; };
    var sd = baris(1, KFM_KOLOM.map(function (c, j) { return teks(kol(j) + '1', 1, c[0]); })) + B.map(function (b, i) {
      return baris(i + 2, KFM_KOLOM.map(function (c, j) {
        var ref = kol(j) + (i + 2), v = b[j] == null ? '' : String(b[j]), n = c[2] === 'w' || c[2] === 'd' ? nomorTgl(v) : null;
        if (!v) return '<c r="' + ref + '" s="' + GF[c[2]] + '"/>';
        if (n !== null) return '<c r="' + ref + '" s="' + GF[c[2]] + '"><v>' + n + '</v></c>';
        if (c[2] === 'u' && /^https:\/\//.test(v)) taut.push([ref, v]);
        return teks(ref, c[2] === 'u' ? GF.u : GF.t, v);
      }));
    }).join('');
    var idT = 'rId' + (taut.length + 1);
    var lembar = XML + '<worksheet xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + NS + 'officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
      + '<sheetFormatPr customHeight="1" defaultColWidth="12.63" defaultRowHeight="15.75"/><cols>' + KFM_KOLOM.map(function (c, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + c[1] + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + sd + '</sheetData>'
      + (taut.length ? '<hyperlinks>' + taut.map(function (t, i) { return '<hyperlink ref="' + t[0] + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</hyperlinks>' : '')
      + '<ignoredErrors><ignoredError sqref="A1:' + aR + '" numberStoredAsText="1"/></ignoredErrors><tableParts count="1"><tablePart r:id="' + idT + '"/></tableParts></worksheet>';
    return berkasXlsx(lembar, gayaFormulir(), 'Form Responses 1', '', [
      { nama: 'xl/worksheets/_rels/sheet1.xml.rels', isi: XML + '<Relationships xmlns="' + NS + 'package/2006/relationships">' + taut.map(function (t, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + NS + 'officeDocument/2006/relationships/hyperlink" Target="' + x(t[1]) + '" TargetMode="External"/>'; }).join('')
        + '<Relationship Id="' + idT + '" Type="' + NS + 'officeDocument/2006/relationships/table" Target="../tables/table1.xml"/></Relationships>' },
      { nama: 'xl/tables/table1.xml', isi: XML + '<table xmlns="' + NS + 'spreadsheetml/2006/main" id="1" name="Form_Responses" displayName="Form_Responses" ref="A1:' + aR + '"><tableColumns count="' + KFM_KOLOM.length + '">' + KFM_KOLOM.map(function (c, j) { return '<tableColumn id="' + (j + 1) + '" name="' + x(c[0]) + '"/>'; }).join('')
        + '</tableColumns><tableStyleInfo name="Form Responses 1-style" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>' }
    ], '<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>');
  }
  function keB64(u) {
    if (typeof btoa === 'function') { var s = '', i, k = 0x8000; for (i = 0; i < u.length; i += k) s += String.fromCharCode.apply(null, u.subarray(i, i + k)); return btoa(s); }
    return Buffer.from(u).toString('base64');
  }

  /* ======================= tombol + alur di halaman Data karyawan ======================= */
  var FN = 'pusatKbEksporData', sibuk = '', X = null, Xwaktu = 0;
  function punya() { var A = G.WHL_API; return !!(A && A.Pusat && A.Pusat.punya && A.Pusat.punya(FN)); }
  function tombol() {
    if (!punya() || !G.WHL_BERKAS) return '';
    return '<button type="button" class="kbChip" data-kbeks="pdf"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'pdf' ? 'Membuat PDF…' : '📄 Export PDF') + '</button>'
      + '<button type="button" class="kbChip" data-kbeks="xlsx"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'xlsx' ? 'Membuat Excel…' : '📊 Export Excel') + '</button>';
  }
  function teksSaringan(F) {
    if (!F) return 'Semua';
    var a = [F.jenis === 'STAF' ? 'Staf' : F.jenis === 'DRIVER' ? 'Driver' : 'Staf + Driver', F.status === 'NONAKTIF' ? 'Nonaktif' : F.status === 'SEMUA' ? 'Aktif + Nonaktif' : 'Aktif'];
    if (F.kurang) a.push('Belum lengkap'); if (F.divisi) a.push('Divisi ' + F.divisi); if (F.cari && F.cari.trim()) a.push('Cari "' + F.cari.trim() + '"');
    return a.join(' · ');
  }
  function segarTombol() { var b = document.querySelectorAll('[data-kbeks]'); for (var i = 0; i < b.length; i++) { var j = b[i].getAttribute('data-kbeks'); b[i].disabled = !!sibuk; b[i].textContent = sibuk === j ? (j === 'pdf' ? 'Membuat PDF…' : 'Membuat Excel…') : j === 'pdf' ? '📄 Export PDF' : '📊 Export Excel'; } }
  function roti(t, ctx) { if (ctx && ctx.roti) ctx.roti(t); }
  function jalan(jenis) {
    var K = G.WHL_KARYAWAN, info = K && K.ekspor ? K.ekspor() : null; if (!info || sibuk) return;
    var S0 = info.S, ctx = info.ctx;
    if (!S0 || !S0.tokenPusat) { roti('Sesi habis. Masuk lagi.', ctx); return; }
    sibuk = jenis; segarTombol();
    var ambil = X && Date.now() - Xwaktu < 300000 ? Promise.resolve({ ok: true, orang: X.orang, tglCetak: '' }) : G.WHL_API.Pusat.panggil(FN, [S0.tokenPusat], 90000);
    ambil.then(function (h) {
      if (!h || !h.ok) { sibuk = ''; segarTombol(); roti((h && h.pesan) || 'Data export belum bisa diambil.', ctx); return; }
      if (h.tglCetak) { X = h; Xwaktu = Date.now(); }
      try {
        var d = new Date(), tgl = ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
        var S = susun(info.L, h.orang, teksSaringan(info.F), tgl), u = jenis === 'pdf' ? buatPdf(S) : buatXlsx(S);
        var nama = 'Data-Karyawan-WHL-' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + (jenis === 'pdf' ? '.pdf' : '.xlsx');
        sibuk = ''; segarTombol();
        G.WHL_BERKAS.buka(nama, keB64(u), jenis === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        roti(S.baris.length + ' orang diekspor', ctx);
      } catch (e) { sibuk = ''; segarTombol(); roti('Gagal membuat berkas: ' + ((e && e.message) || e), ctx); }
    }, function (e) { sibuk = ''; segarTombol(); roti((e && e.message) || 'Gagal. Cek internet lalu coba lagi.', ctx); });
  }
  if (typeof document !== 'undefined') document.addEventListener('click', function (ev) { var b = ev.target && ev.target.closest ? ev.target.closest('[data-kbeks]') : null; if (!b || b.disabled) return; ev.preventDefault(); jalan(b.getAttribute('data-kbeks')); });
  G.WHL_KBEKS = { formulir: buatFormulir, kolomFormulir: KFM_KOLOM, /* ekspor-formulir-13des */ tombol: tombol, pdf: buatPdf, xlsx: buatXlsx, susun: susun, keB64: keB64, saringan: teksSaringan, lupakan: function () { X = null; Xwaktu = 0; } };
})(typeof window !== 'undefined' ? window : globalThis);
