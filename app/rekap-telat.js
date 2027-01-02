/* WHL App — REKAP TELAT & TEPAT PER BULAN (rekap-telat-app-2jan, 2 Jan 2027). Permintaan: "bisa di download dari app whl untuk rike dan melisa".
 * Kartu di tab Kehadiran (Rike, Melisa, Fanza, Reza; hak sebenarnya diputuskan server RekapTelat.gs). Hanya site yang punya server Absensi.
 * Baca saja. PDF & Excel dirakit di HP (tanpa layanan luar), dibuka lewat WHL_BERKAS. Data hanya di memori layar ini.
 */
(function () {
  'use strict';
  var K = window.WHL_KONFIG || {}, IZIN = ['WHL01001', 'WHL01003', 'WHL01010', 'WHL01042'], MULAI = '2026-12';
  var CTX = null, el = null, D = null, H = null, bulan = '', galat = '', muat = false, sibuk = '', pesan = '', GEN = 0;
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function kunci(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function boleh(S) {
    var u = S && S.user; if (!u || !S.tokenPusat || u.peran === 'driver' || !/^https?:/.test(String(K.ABSEN || ''))) return false;
    return [S.idProfil, S.idKetik, u.nrp, u.id].some(function (x) { return IZIN.indexOf(kunci(x)) >= 0; });
  }
  function kini() { return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 7); }
  function geser(ym, n) { var t = +ym.slice(0, 4) * 12 + +ym.slice(5) - 1 + n; return Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2); }
  function namaBulan(ym) { return BLN[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4); }
  function jamT(j) { return String(j || '').replace(/:/g, '.'); }

  function kartuHtml(kartuHadir) {
    return kartuHadir('dokumen', 'Rekap telat &amp; tepat', 'Siapa yang telat, tepat waktu, dan tidak absen dalam satu bulan.', ['Jam masuk per tanggal, rincian telat dan alfa tiap orang.', 'Unduh <b>PDF</b> atau <b>Excel</b>.'],
      '<div class="hdTombol"><button type="button" class="tKecil" data-rtl="buka">Buka rekap telat</button></div>');
  }

  /* ---------- hitung (sumber: status yang tercatat, tidak dinilai ulang) ---------- */
  function susun(d) {
    var O = d.orang.map(function (p) {
      var o = { nama: p.nama, id: p.id, jabatan: p.jabatan, hari: p.hari, off: p.off || [], alfaH: p.alfa || {}, hadir: 0, tepat: 0, telat: 0, lain: 0, cek: 0, alfa: Object.keys(p.alfa || {}).length };
      Object.keys(p.hari).forEach(function (k) { var x = p.hari[k]; o.hadir++; if (x.s === 'A') o.tepat++; else if (x.s === 'T') { o.telat++; if (x.l >= d.cekMenit) o.cek++; } else o.lain++; });
      o.pct = o.tepat + o.telat ? Math.round(100 * o.tepat / (o.tepat + o.telat)) : null; return o;
    }).sort(function (a, b) { return b.telat - a.telat || b.alfa - a.alfa || (a.nama < b.nama ? -1 : 1); });
    var T = { hadir: 0, tepat: 0, telat: 0, lain: 0, cek: 0, alfa: 0 }, R = [], AL = [];
    O.forEach(function (o) { for (var k in T) T[k] += o[k]; Object.keys(o.hari).forEach(function (h) { var x = o.hari[h]; R.push({ d: +h, o: o, x: x, ket: x.s !== 'T' ? '' : x.l === 0 ? 'Lewat hitungan detik' : x.l >= d.cekMenit ? 'Jadwal perlu dicek' : '' }); }); });
    O.forEach(function (o) { Object.keys(o.alfaH).forEach(function (k) { AL.push({ d: +k, o: o, k: o.alfaH[k] }); }); }); AL.sort(function (a, b) { return a.d - b.d || (a.o.nama < b.o.nama ? -1 : 1); });
    T.pct = T.tepat + T.telat ? Math.round(100 * T.tepat / (T.tepat + T.telat)) : null;
    R.sort(function (a, b) { return a.d - b.d || (a.o.nama < b.o.nama ? -1 : 1); });
    var dt = R.filter(function (r) { return r.x.s === 'T' && r.x.l === 0; }), C = ['Batas telat = 1 jam dari jam masuk shift (shift 06.00: 07.00 masih tepat, 07.01 telat; malam 18.00: 19.00 masih tepat, 19.01 telat).'], b = ' ' + BLN[+d.bulan.slice(5) - 1].slice(0, 3);
    if (dt.length) C.push('CATATAN: ' + dt.length + ' absen tercatat Telat hanya karena lewat beberapa detik di menit batas (tanda *): ' + dt.map(function (r) { return r.o.nama + ' (' + r.d + b + ', ' + jamT(r.x.j) + ')'; }).join('; ') + '. Mulai 2 Januari 2027 yang seperti ini dihitung Tepat; data lama tidak diubah.');
    if (T.cek) C.push('"Perlu dicek" (tanda **) = ' + T.cek + ' telat yang lewat ' + d.cekMenit / 60 + ' jam atau lebih. Kemungkinan jadwal shift di roster berbeda dengan shift sebenarnya; tetap dihitung Telat.');
    C.push('Alfa = terjadwal kerja di roster tapi tidak ada absen masuk sama sekali. Belum tentu bolos: bisa juga lupa absen atau izin yang belum dimasukkan ke roster.');
    O.forEach(function (o) { var p = Math.min.apply(null, Object.keys(o.hari).map(Number)), q = Object.keys(o.alfaH).filter(function (k) { return +k < p; }).length; if (q >= 7) C.push('PERLU DICEK: ' + o.nama + ' ' + q + ' alfa ' + (p < 99 ? 'sebelum absen pertamanya di bulan ini (' + p + b + ')' : 'dan belum pernah absen di bulan ini') + '. Kemungkinan waktu itu belum mulai pakai absen.'); });
    C.push('"-" = tidak ada jadwal di roster, atau harinya masih berjalan. "Lain" = absen saat libur / cuti, tidak dinilai. Staf full time tidak dinilai telat.');
    return { d: d, O: O, T: T, R: R, C: C, AL: AL, telat: R.filter(function (r) { return r.x.s === 'T'; }), judul: d.namaBulan.toUpperCase() + (d.sampai < d.hariBulan ? ' (S/D TANGGAL ' + d.sampai + ')' : '') };
  }
  function sel(h, o, n) { var x = o.hari[n]; if (x) return [jamT(x.j) + (x.s === 'T' ? (x.l === 0 ? '*' : x.l >= h.d.cekMenit ? '**' : '') : ''), x.s]; if (o.alfaH[n]) return ['ALFA', 'L']; var c = o.off[n - 1]; return n > h.d.sampai && !c ? ['', ''] : c ? [c, 'R'] : ['-', '']; }
  function pct(v) { return v == null ? '-' : v + '%'; }

  /* ---------- PDF A4 mendatar ---------- */
  var ABU = '.85 .85 .85', MERAH = '.973 .796 .678', HIJAU = '.886 .937 .855', MUDA = '.93 .93 .93', KUNING = '1 .85 .4';
  function bersih(s) { return String(s == null ? '' : s).replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7e]/g, '?'); }
  function buatPdf(h) {
    var X = window.WHL_LEX, W = 841.89, T = 595.28, M = 24, hal = [], c, y, lb = function (s, t, z) { return X._lebar(s, t ? 'Helvetica-Bold' : 'Helvetica', z); }, f = function (n) { return n.toFixed(2); };
    function teks(x, yy, s, z, t, rt) { s = bersih(s); var w = lb(s, t, z); c.push('BT /F' + (t ? 2 : 1) + ' ' + z + ' Tf ' + f(rt === 'c' ? x - w / 2 : x) + ' ' + f(T - yy) + ' Td (' + s.replace(/[\\()]/g, '\\$&') + ') Tj ET'); }
    function potong(s, t, z, w) { s = bersih(s); while (s.length > 1 && lb(s, t, z) > w) s = s.slice(0, -1); return s; }
    function halaman(j) { c = []; hal.push(c); c.push('.4 w .5 .5 .5 RG'); teks(W / 2, 30, 'PT. WHALE HOLDER LOGISTIC - SITE KM 108', 9, 1, 'c'); teks(W / 2, 46, j, 13, 1, 'c'); y = 56; }
    function baris(x, ws, isi, hh, z, o) { o = o || {}; isi.forEach(function (v, i) { var w = ws[i], a = (o.isi && o.isi(i)) || o.latar, t = o.tebal || (o.tb && o.tb(i)); if (a) c.push(a + ' rg ' + f(x) + ' ' + f(T - y - hh) + ' ' + f(w) + ' ' + f(hh) + ' re f 0 g'); c.push(f(x) + ' ' + f(T - y - hh) + ' ' + f(w) + ' ' + f(hh) + ' re S'); if (v !== '' && v != null) { v = potong(v, t, z, w - 2); var ki = o.kiri && o.kiri.indexOf(i) >= 0; teks(ki ? x + 2.5 : x + w / 2, y + hh / 2 + z * .35, v, z, t, ki ? '' : 'c'); } x += w; }); }
    function catatan(L, z) { y += 4; L.forEach(function (s) { var b = '', put = function () { if (y + z + 3 > T - 16) halaman('CATATAN - ' + h.judul); y += z + 1.8; teks(M, y, b, z); }; bersih(s).split(' ').forEach(function (k) { if (b && lb(b + ' ' + k, 0, z) > W - 2 * M) { put(); b = '   ' + k; } else b = b ? b + ' ' + k : k; }); put(); }); }
    var jl = function (ws) { return ws.reduce(function (a, b) { return a + b; }, 0); };
    /* 1. rekap per orang */
    var w1 = [22, 180, 64, 150, 45, 45, 45, 45, 40, 50, 62], x1 = (W - jl(w1)) / 2, hd = ['No', 'Nama', 'ID', 'Jabatan', 'Hadir', 'Tepat', 'Telat', 'Alfa', 'Lain', '% Tepat', 'Perlu dicek'], kp = function () { baris(x1, w1, hd, 14, 7.5, { tebal: 1, latar: ABU }); y += 14; };
    halaman('REKAP ABSEN TEPAT, TELAT & ALFA - ' + h.judul); kp();
    h.O.forEach(function (o, i) { if (y + 11.3 > T - 20) { halaman('REKAP ABSEN TEPAT, TELAT & ALFA - ' + h.judul); kp(); } baris(x1, w1, [i + 1, o.nama, o.id, o.jabatan, o.hadir, o.tepat, o.telat, o.alfa, o.lain, pct(o.pct), o.cek], 11.3, 7.5, { kiri: [1, 2, 3], isi: function (k) { return k === 6 && o.telat ? MERAH : k === 7 && o.alfa ? KUNING : ''; } }); y += 11.3; });
    baris(x1, w1, ['', 'TOTAL (' + h.O.length + ' orang)', '', '', h.T.hadir, h.T.tepat, h.T.telat, h.T.alfa, h.T.lain, pct(h.T.pct), h.T.cek], 12, 7.5, { tebal: 1, latar: ABU, kiri: [1] }); y += 12;
    catatan(h.C, 6.8);
    /* 2. jam per tanggal */
    var n = h.d.hariBulan, ht = (W - 2 * M - 16 - 100 - 44) / n, w2 = [16, 100], t2 = ['No', 'Nama'], kg = function () { baris(M, w2, t2, 13, 6.5, { tebal: 1, latar: ABU }); y += 13; }, j2 = 'JAM ABSEN MASUK PER TANGGAL - ' + h.judul; for (var i = 1; i <= n; i++) { w2.push(ht); t2.push(i); } w2.push(22, 22); t2.push('Telat', 'Alfa');
    halaman(j2); kg();
    h.O.forEach(function (o, i) { if (y + 11.9 > T - 32) { halaman(j2); kg(); } var s = []; for (var q = 1; q <= n; q++) s.push(sel(h, o, q)); baris(M, w2, [i + 1, o.nama].concat(s.map(function (v) { return v[0]; }), [o.telat, o.alfa]), 11.9, 5.8, { kiri: [1], isi: function (k) { var v = s[k - 2]; return v ? { T: MERAH, A: HIJAU, R: MUDA, L: KUNING }[v[1]] : ''; }, tb: function (k) { var v = s[k - 2]; return v && (v[1] === 'T' || v[1] === 'L'); } }); y += 11.9; });
    catatan(['Merah = telat, hijau = tepat, kuning = ALFA (terjadwal tapi tidak absen), abu-abu = OFF / cuti / sakit / izin / dinas menurut roster, "-" = tidak ada jadwal. * = lewat hitungan detik. ** = jadwal shift perlu dicek.'], 6.8);
    /* 3. rincian telat, 3 kolom */
    var w3 = [32, 122, 30, 34, 36], per = 39, j3 = 'RINCIAN TELAT - ' + h.judul + ' (' + h.telat.length + ' kejadian)', bl = ' ' + BLN[+h.d.bulan.slice(5) - 1].slice(0, 3);
    for (var a = 0; a < Math.max(1, h.telat.length); a += per * 3) {
      halaman(j3); var y0 = y, yb = y; if (!h.telat.length) { y += 14; teks(W / 2, y, 'Tidak ada yang telat.', 9, 0, 'c'); yb = y; }
      for (var b = 0; b < 3; b++) { var L = h.telat.slice(a + b * per, a + (b + 1) * per), xx = M + b * 266; if (!L.length) break; y = y0; baris(xx, w3, ['Tgl', 'Nama', 'Batas', 'Absen', 'Menit'], 13, 7, { tebal: 1, latar: ABU }); y += 13;
        L.forEach(function (r) { var m = batas(r.x); baris(xx, w3, [r.d + bl, r.o.nama, m, jamT(r.x.j), r.x.l == null ? '-' : r.x.l + (r.x.l === 0 ? '*' : r.x.l >= h.d.cekMenit ? '**' : '')], 11.6, 7, { kiri: [0, 1] }); y += 11.6; }); yb = Math.max(yb, y); }
      y = yb;
    }
    catatan(['Menit = lewat dari batas telat (sesudah toleransi 1 jam). * = hanya lewat hitungan detik. ** = ' + h.d.cekMenit / 60 + ' jam atau lebih, jadwal shift perlu dicek.'], 7);
    /* 4. tidak absen per orang */
    var w4 = [22, 180, 64, 150, 40, 330], x4 = (W - jl(w4)) / 2, j4 = 'TIDAK ABSEN (ALFA) - ' + h.judul + ' (' + h.T.alfa + ' hari)', k4 = function () { halaman(j4); baris(x4, w4, ['No', 'Nama', 'ID', 'Jabatan', 'Hari', 'Tanggal'], 14, 7.5, { tebal: 1, latar: ABU }); y += 14; }, O4 = h.O.filter(function (o) { return o.alfa; }).sort(function (a, b) { return b.alfa - a.alfa; }); k4();
    O4.forEach(function (o, i) { if (y + 12 > T - 32) k4(); baris(x4, w4, [i + 1, o.nama, o.id, o.jabatan, o.alfa, Object.keys(o.alfaH).map(Number).sort(function (a, b) { return a - b; }).join(', ')], 12, 7.5, { kiri: [1, 2, 3, 5] }); y += 12; });
    if (!O4.length) { y += 14; teks(W / 2, y, 'Tidak ada yang alfa.', 9, 0, 'c'); }
    catatan(h.C.filter(function (s) { return /^(Alfa|PERLU DICEK)/.test(s); }), 7);
    hal.forEach(function (s, i) { c = s; teks(W - M - 40, T - 10, 'Halaman ' + (i + 1) + ' dari ' + hal.length, 6.5); });
    /* rakit berkas (isi ASCII murni) */
    var ob = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count ' + hal.length + ' /Kids [' + hal.map(function (q, i) { return (5 + i * 2) + ' 0 R'; }).join(' ') + '] >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
    hal.forEach(function (s, i) { var t = s.join('\n'); ob.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + T + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (6 + i * 2) + ' 0 R >>', '<< /Length ' + t.length + ' >>\nstream\n' + t + '\nendstream'); });
    var out = '%PDF-1.4\n', ps = []; ob.forEach(function (s, i) { ps.push(out.length); out += (i + 1) + ' 0 obj\n' + s + '\nendobj\n'; }); var xr = out.length;
    out += 'xref\n0 ' + (ob.length + 1) + '\n0000000000 65535 f \n' + ps.map(function (p) { return ('000000000' + p).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (ob.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF';
    return new TextEncoder().encode(out);
  }
  function batas(x) { var m = String(x.r || '').match(/^(\d{2}):(\d{2})-/); return m ? ('0' + (+m[1] + 1) % 24).slice(-2) + '.' + m[2] : '-'; }

  /* ---------- Excel ---------- */
  function buatXlsx(h) {
    var NS = 'http:/' + '/schemas.openxmlformats.org/', x = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\x00-\x1f]/g, ''); };
    var kol = function (i) { var s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
    /* gaya: 0 biasa, 1 judul, 2 kepala, 3 teks, 4 angka tengah, 5 merah, 6 hijau, 7 abu, 8 persen, 9 total, 10 total persen */
    function lembar(judul, hd, L, lebar, ky, beku, cat, saring) {
      var r = 0, B = [], bar = function (V) { r++; B.push('<row r="' + r + '">' + V.map(function (v, i) { if (v == null) return ''; var s = v[1], a = v[0], ref = kol(i) + r; return a === '' || a == null ? '<c r="' + ref + '" s="' + s + '"/>' : typeof a === 'number' ? '<c r="' + ref + '" s="' + s + '"><v>' + a + '</v></c>' : a.f ? '<c r="' + ref + '" s="' + s + '"><f>' + a.f + '</f><v>' + a.v + '</v></c>' : '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t>' + x(a) + '</t></is></c>'; }).join('') + '</row>'); };
      bar([[judul, 1]]); bar([['PT. Whale Holder Logistic - Site KM 108', 0]]); bar(hd.map(function (t) { return [t, 2]; })); L.forEach(bar); var ak = r; if (cat) { bar([]); cat.forEach(function (c) { bar([[c, 0]]); }); }
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="' + NS + 'spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ' + (beku ? 'xSplit="2" ' : '') + 'ySplit="3" topLeftCell="' + (beku ? 'C4' : 'A4') + '" activePane="' + (beku ? 'bottomRight' : 'bottomLeft') + '" state="frozen"/></sheetView></sheetViews><cols>' + lebar.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + B.join('') + '</sheetData>' + (saring ? '<autoFilter ref="A3:' + kol(hd.length - 1) + ak + '"/>' : '') + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
    }
    var n = h.O.length + 3, T = h.T, L1 = h.O.map(function (o, i) { return [[i + 1, 4], [o.nama, 3], [o.id, 3], [o.jabatan, 3], [o.hadir, 4], [o.tepat, 4], [o.telat, o.telat ? 5 : 4], [o.alfa, o.alfa ? 11 : 4], [o.lain, 4], o.pct == null ? ['-', 4] : [o.pct / 100, 8], [o.cek, 4]]; });
    var jm = function (k, v) { return [{ f: 'SUM(' + k + '4:' + k + n + ')', v: v }, 9]; };
    if (h.O.length) L1.push([['', 9], ['TOTAL (' + h.O.length + ' orang)', 9], ['', 9], ['', 9], jm('E', T.hadir), jm('F', T.tepat), jm('G', T.telat), jm('H', T.alfa), jm('I', T.lain), T.pct == null ? ['-', 9] : [{ f: 'F' + (n + 1) + '/(F' + (n + 1) + '+G' + (n + 1) + ')', v: T.tepat / (T.tepat + T.telat) }, 10], jm('K', T.cek)]);
    var tg = []; for (var i = 1; i <= h.d.hariBulan; i++) tg.push(i);
    var S = [['Rekap', lembar('REKAP ABSEN TEPAT, TELAT & ALFA - ' + h.judul, ['No', 'Nama', 'ID', 'Jabatan', 'Hadir', 'Tepat', 'Telat', 'Alfa', 'Lain', '% Tepat', 'Telat perlu dicek'], L1, [5, 32, 12, 28, 8, 8, 8, 8, 8, 10, 17], 0, false, h.C)],
      ['Per tanggal', lembar('JAM ABSEN MASUK PER TANGGAL - ' + h.judul, ['No', 'Nama'].concat(tg, ['Telat', 'Alfa']), h.O.map(function (o, i) { return [[i + 1, 4], [o.nama, 3]].concat(tg.map(function (q) { var v = sel(h, o, q); return [v[0], { T: 5, A: 6, R: 7, L: 11 }[v[1]] || 4]; }), [[o.telat, 4], [o.alfa, 4]]); }), [5, 30].concat(tg.map(function () { return 7.5; }), [7, 7]), 0, true, ['Merah = telat, hijau = tepat, kuning = ALFA (terjadwal tapi tidak absen), abu-abu = tidak masuk menurut roster. * = lewat hitungan detik. ** = jadwal shift perlu dicek.'])]];
    [['Rincian telat', h.telat], ['Semua absen masuk', h.R]].forEach(function (q) {
      S.push([q[0], lembar(q[0].toUpperCase() + ' - ' + h.judul, ['Tanggal', 'ID', 'Nama', 'Jabatan', 'Jam shift', 'Batas telat', 'Jam absen', 'Status', 'Lewat batas (menit)', 'Catatan'], q[1].map(function (r) { return [[h.d.bulan + '-' + ('0' + r.d).slice(-2), 3], [r.o.id, 3], [r.o.nama, 3], [r.o.jabatan, 3], [jamT(r.x.r), 4], [batas(r.x), 4], [jamT(r.x.j), 4], [r.x.k, r.x.s === 'T' ? 5 : 4], [r.x.l == null ? '' : r.x.l, 4], [r.ket, 3]]; }), [12, 12, 32, 28, 14, 12, 11, 20, 19, 22], 0, false, null, q[1].length > 0)]);
    });
    S.push(['Tidak absen (alfa)', lembar('TIDAK ABSEN (ALFA) - ' + h.judul, ['Tanggal', 'ID', 'Nama', 'Jabatan', 'Jadwal di roster'], h.AL.map(function (r) { return [[h.d.bulan + '-' + ('0' + r.d).slice(-2), 3], [r.o.id, 3], [r.o.nama, 3], [r.o.jabatan, 3], [r.k.length === 1 ? 'Shift ' + r.k : r.k, 4]]; }), [12, 12, 32, 28, 18], 0, false, h.C.filter(function (s) { return /^(Alfa|PERLU DICEK)/.test(s); }), h.AL.length > 0)]);
    var R2 = NS + 'officeDocument/2006/relationships', PK = NS + 'package/2006/', tp = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', kpl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    var isi = function (w) { return '<fill><patternFill patternType="solid"><fgColor rgb="FF' + w + '"/></patternFill></fill>'; }, sisi = ['left', 'right', 'top', 'bottom'].map(function (s) { return '<' + s + ' style="thin"><color rgb="FF999999"/></' + s + '>'; }).join('');
    var xf = function (nf, fo, fi, bo, tg) { return '<xf numFmtId="' + nf + '" fontId="' + fo + '" fillId="' + fi + '" borderId="' + bo + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"' + (tg ? ' horizontal="center"' : '') + (fi === 2 && tg === 2 ? ' wrapText="1"' : '') + '/></xf>'; };
    var gy = kpl + '<styleSheet xmlns="' + NS + 'spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="13"/><name val="Calibri"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + isi('D9D9D9') + isi('F8CBAD') + isi('E2EFDA') + isi('EDEDED') + isi('FFD966') + '</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + sisi + '<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12">'
      + xf(0, 0, 0, 0) + xf(0, 2, 0, 0) + xf(0, 1, 2, 1, 2) + xf(0, 0, 0, 1) + xf(0, 0, 0, 1, 1) + xf(0, 1, 3, 1, 1) + xf(0, 0, 4, 1, 1) + xf(0, 0, 5, 1, 1) + xf(9, 0, 0, 1, 1) + xf(0, 1, 2, 1, 0) + xf(9, 1, 2, 1, 1) + xf(0, 1, 6, 1, 1) + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    var e = new TextEncoder(), F = [['[Content_Types].xml', kpl + '<Types xmlns="' + PK + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + tp + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + tp + 'styles+xml"/>' + S.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + tp + 'worksheet+xml"/>'; }).join('') + '</Types>'],
      ['_rels/.rels', kpl + '<Relationships xmlns="' + PK + 'relationships"><Relationship Id="rId1" Type="' + R2 + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', kpl + '<workbook xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + R2 + '"><sheets>' + S.map(function (s, i) { return '<sheet name="' + s[0] + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><definedNames>' + S.map(function (s, i) { return '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">\'' + s[0] + '\'!$3:$3</definedName>'; }).join('') + '</definedNames></workbook>'],
      ['xl/_rels/workbook.xml.rels', kpl + '<Relationships xmlns="' + PK + 'relationships">' + S.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R2 + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId9" Type="' + R2 + '/styles" Target="styles.xml"/></Relationships>'], ['xl/styles.xml', gy]];
    S.forEach(function (s, i) { F.push(['xl/worksheets/sheet' + (i + 1) + '.xml', s[1]]); });
    return window.WHL_LEX._zip(F.map(function (q) { return { nama: q[0], isi: e.encode(q[1]) }; }));
  }

  /* ---------- layar ---------- */
  function gaya() {
    if (document.getElementById('rtlGaya')) return; var st = document.createElement('style'); st.id = 'rtlGaya';
    st.textContent = '.rtlLapis .ksnIsi{padding-bottom:calc(40px + env(safe-area-inset-bottom))}.rtlB{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}.rtlB b{font-size:17px}.rtlB button{min-width:46px;min-height:44px;border-radius:12px;background:var(--panel2);border:1px solid var(--garis);font-size:20px;font-weight:900;color:var(--tBiru,var(--utama))}.rtlB button:disabled{opacity:.35}'
      + '.rtlA{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:12px}.rtlA div{background:var(--panel);border:1px solid var(--garis);border-radius:14px;padding:9px 6px;text-align:center}.rtlA small{display:block;font-size:12px;color:var(--redup);font-weight:700}.rtlA b{font-size:22px;font-weight:900}.rtlA .h b{color:var(--tHijau,var(--hijau))}.rtlA .m b{color:var(--tMerah,var(--merah))}.rtlA .k b,.rtlO .t i{color:var(--tKuning,#b45309);font-style:normal}html[data-tema=gelap] .rtlA .k b,html[data-tema=gelap] .rtlO .t i{color:#fbbf24}.rtlO .t{text-align:right}.rtlO .t i{display:block;font-size:13px}'
      + '.rtlU{display:flex;gap:8px;margin-bottom:16px}.rtlU button{flex:1;min-height:50px;margin:0}.rtlP{font-size:13px;line-height:1.5;color:var(--redup);margin:0 3px 12px}.rtlP:empty{display:none}.rtlN{font-size:13px;line-height:1.5;background:rgba(240,160,32,.14);border-radius:14px;padding:10px 13px;margin-bottom:12px}'
      + '.rtlO{border-bottom:1px solid var(--garis)}.rtlO:last-child{border:0}.rtlO summary{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 2px;cursor:pointer;list-style:none}.rtlO summary::-webkit-details-marker{display:none}.rtlO .n{flex:1;min-width:0}.rtlO .n b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rtlO .n small{font-size:12.5px;color:var(--redup)}.rtlO .t{font-weight:900;font-size:14px;white-space:nowrap;color:var(--tHijau,var(--hijau))}.rtlO .t.m{color:var(--tMerah,var(--merah))}'
      + '.rtlO ul{margin:0;padding:0 2px 12px;list-style:none;font-size:13.5px}.rtlO li{display:flex;justify-content:space-between;gap:10px;padding:5px 0}.rtlO li span{color:var(--redup);text-align:right}';
    document.head.appendChild(st);
  }
  function gambar() {
    if (!el) return; var g = el.querySelector('.ksnIsi'), K2 = kini(), h = '<div class="rtlB"><button type="button" data-rtl="lalu" aria-label="Bulan sebelumnya"' + (bulan <= MULAI ? ' disabled' : '') + '>‹</button><b>' + namaBulan(bulan) + '</b><button type="button" data-rtl="nanti" aria-label="Bulan berikutnya"' + (bulan >= K2 ? ' disabled' : '') + '>›</button></div>';
    if (muat) h += '<div class="kartu" style="text-align:center;color:var(--redup)">Mengambil data absen…</div>';
    else if (galat) h += '<div class="kartu" style="text-align:center">' + esc(galat) + '<br><button type="button" class="tKecil" data-rtl="ulang" style="margin-top:10px">Coba lagi</button></div>';
    else if (H && !H.O.length) h += '<div class="kartu" style="text-align:center;color:var(--redup)">Belum ada absen masuk di bulan ini.</div>';
    else if (H) {
      var bl = ' ' + BLN[+bulan.slice(5) - 1].slice(0, 3);
      h += '<div class="rtlA"><div><small>Absen masuk</small><b>' + H.T.hadir + '</b></div><div class="h"><small>Tepat</small><b>' + H.T.tepat + '</b></div><div class="m"><small>Telat</small><b>' + H.T.telat + '</b></div><div class="k"><small>Tidak absen (alfa)</small><b>' + H.T.alfa + '</b></div></div>'
        + '<div class="rtlU"><button type="button" class="tUtama" data-rtl="pdf"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'pdf' ? 'Membuat…' : 'Unduh PDF') + '</button><button type="button" class="tUtama" data-rtl="xlsx"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'xlsx' ? 'Membuat…' : 'Unduh Excel') + '</button></div><div class="rtlP" role="status">' + esc(pesan) + '</div>';
      var nd = H.telat.filter(function (r) { return r.x.l === 0; }).length;
      if (nd || H.T.cek) h += '<div class="rtlN">' + (nd ? '<b>' + nd + ' telat</b> cuma lewat hitungan detik. ' : '') + (H.T.cek ? '<b>' + H.T.cek + ' telat</b> lewat ' + H.d.cekMenit / 60 + ' jam lebih, jadwal shift perlu dicek. ' : '') + 'Catatannya ikut di PDF dan Excel.</div>';
      if (H.T.alfa) h += '<div class="rtlN"><b>Alfa</b> = terjadwal di roster tapi tidak ada absen masuk. Belum tentu bolos, bisa juga lupa absen.</div>';
      h += '<div class="kartu">' + H.O.map(function (o) { var L = H.telat.filter(function (r) { return r.o === o; });
        return '<details class="rtlO"><summary><span class="n"><b>' + esc(o.nama) + '</b><small>' + o.hadir + ' masuk · ' + o.tepat + ' tepat' + (o.lain ? ' · ' + o.lain + ' lain' : '') + '</small></span><span class="t' + (o.telat ? ' m' : '') + '">' + (o.telat ? o.telat + ' telat' : 'Tidak telat') + (o.alfa ? '<i>' + o.alfa + ' alfa</i>' : '') + '</span></summary>' + (o.alfa ? '<ul><li><b>Tidak absen</b><span>tgl ' + Object.keys(o.alfaH).map(Number).sort(function (a, b) { return a - b; }).join(', ') + '</span></li></ul>' : '') + (L.length ? '<ul>' + L.map(function (r) { return '<li><b>' + r.d + bl + ', ' + jamT(r.x.j) + '</b><span>' + (r.ket ? esc(r.ket) : r.x.l == null ? '' : 'lewat ' + r.x.l + ' menit') + '</span></li>'; }).join('') + '</ul>' : '<ul><li><span>Tidak ada telat di bulan ini.</span></li></ul>') + '</details>'; }).join('') + '</div>';
    }
    g.innerHTML = h;
  }
  function kirim(isi) {
    return new Promise(function (ok, no) {
      var t = setTimeout(function () { no(new Error('Server lama menjawab. Cek sinyal, coba lagi.')); }, 60000);
      fetch(K.ABSEN, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(isi), redirect: 'follow', cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('Server sedang sibuk, coba lagi sebentar.'); return r.json(); })
        .then(function (b) { clearTimeout(t); if (b && b.ok) ok(b.hasil || {}); else no(new Error(/tidak dikenal/.test((b && b.pesan) || '') ? 'Server Absensi belum diperbarui untuk rekap ini.' : (b && b.pesan) || 'Server menolak.')); })
        .catch(function (e) { clearTimeout(t); no(e instanceof TypeError || e instanceof SyntaxError ? new Error('Tidak ada sinyal atau server sibuk. Coba lagi.') : e); });
    });
  }
  function ambil() {
    var S = sesi(), gen = ++GEN; D = H = null; galat = pesan = ''; sibuk = ''; muat = true; gambar();
    kirim({ api: 'absapp', fn: 'aaRekapTelat', args: [(S && S.tokenPusat) || '', bulan] }).then(function (d) { if (gen !== GEN) return; muat = false; if (!d || !d.ok) galat = (d && d.pesan) || 'Rekap belum bisa diambil.'; else { D = d; H = susun(d); } gambar(); }, function (e) { if (gen !== GEN) return; muat = false; galat = e.message; gambar(); });
  }
  function unduh(j) {
    if (sibuk || !H) return; var gen = GEN, h = H; sibuk = j; pesan = ''; gambar();
    Promise.resolve(window.WHL_LEX || window.WHL_MUAT_NANTI.muat('WHL_LEX')).then(function () {
      if (gen !== GEN) return; var u = j === 'pdf' ? buatPdf(h) : buatXlsx(h), nm = 'Rekap-Telat-Tepat-' + h.d.namaBulan.replace(/ /g, '-') + '.' + j;
      return Promise.resolve(window.WHL_BERKAS.buka(nm, window.WHL_LEX.keB64(u), j === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).then(function () { if (gen !== GEN) return; sibuk = ''; pesan = nm + ' sudah dibuat. Kalau belum terbuka, ketuk tombolnya lagi.'; gambar(); });
    }).catch(function (e) { if (gen !== GEN) return; sibuk = ''; pesan = 'Berkas gagal dibuat: ' + ((e && e.message) || e) + '. Coba lagi.'; gambar(); });
  }
  function buka(ctx) {
    CTX = ctx || CTX; if (el || !boleh(sesi())) return; gaya(); bulan = bulan || (kini() > MULAI && new Date(Date.now() + 7 * 36e5).getUTCDate() <= 7 ? geser(kini(), -1) : kini()); /* awal bulan: yang dicari biasanya bulan lalu */
    el = document.createElement('div'); el.className = 'lapis ksnLapis rtlLapis'; el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-rtl="kembali" aria-label="Kembali">‹</button><div class="nm">Kehadiran<b>Rekap telat &amp; tepat</b></div></div><div class="ksnIsi"></div>'; document.body.appendChild(el);
    requestAnimationFrame(function () { if (el) el.classList.add('tampil'); }); ambil();
  }
  function tutup() { GEN++; D = H = null; bulan = ''; if (!el) return; var e = el; el = null; e.classList.remove('tampil'); setTimeout(function () { e.remove(); }, 200); }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-rtl]'); if (!b || b.disabled) return; var a = b.getAttribute('data-rtl');
    if (a === 'buka') buka(); else if (a === 'kembali') tutup(); else if (a === 'ulang') ambil(); else if (a === 'lalu' || a === 'nanti') { bulan = geser(bulan, a === 'lalu' ? -1 : 1); ambil(); } else unduh(a);
  });
  window.WHL_REKAPTELAT = { boleh: boleh, pasang: function (c) { CTX = c; }, kartuHtml: kartuHtml, buka: buka, lupakan: tutup, kembali: function () { if (!el) return false; tutup(); return true; }, _uji: { susun: susun, pdf: buatPdf, xlsx: buatXlsx } };
})();
