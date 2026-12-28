/* WHL — LAPORAN HARIAN di Pos Kontrol App (pk-laporan-harian-27des, Posko 27 Des 2026).
 * Pak Fanza: "laporan export harian ... masukin itu juga agar admin bisa laporan ambil dari app jg ga dari web", "termasuk untuk laporan ritase induk,tronton, dan sub con".
 * Satu pintu: pilih laporan + tanggal -> lihat dulu -> JPG / PDF. Gambar dan PDF dibuat di HP (tanpa pustaka luar), isinya sama dengan laporan halaman web.
 * Server: PkAppLaporan.gs (pklTiket, pklRitase, pklTeks), hanya membaca. "Menunggu" dan "Sedang dikerjakan" memakai data papan yang sedang terbuka.
 */
(function () {
  'use strict';
  var URUT = 0, AKHIR = { ar: 'TRINTIN', tgl: '' };
  var JL = { SERVICE: 'Ganti Oli', PERBAIKAN: 'Perbaikan', STORING: 'Storing', READY: 'Ready', GREASE: 'Greasing', STANDBY: 'Standby', 'GANTI BAN': 'Ganti Ban' };
  var JW = { STORING: '#c82828', PERBAIKAN: '#be6e00', SERVICE: '#145faa', GREASE: '#783caa', READY: '#148250', STANDBY: '#6e7678', 'GANTI BAN': '#be6e00' };
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], HR = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var LAP = [
    { k: 'bd', g: 'pk', n: 'Report Breakdown & Service', s: 'tiket selesai, siap tanda tangan', ik: '🧾' },
    { k: 'selesai', g: 'pk', n: 'Riwayat selesai', s: 'tabel lengkap dengan KM', ik: '✅' },
    { k: 'batal', g: 'pk', n: 'Dibatalkan', s: 'tiket batal dan alasannya', ik: '❌' },
    { k: 'menunggu', g: 'pk', n: 'Menunggu penunjukan', s: 'kondisi sekarang, tidak ikut tanggal', ik: '⏳', kini: 1 },
    { k: 'aktif', g: 'pk', n: 'Sedang dikerjakan', s: 'kondisi sekarang, tidak ikut tanggal', ik: '🔧', kini: 1 },
    { k: 'INDUK', g: 'rit', n: 'Ritase Induk', s: 'armada WHL Trintin, per unit', ik: '🚛' },
    { k: 'TRONTON', g: 'rit', n: 'Ritase Tronton', s: 'per unit', ik: '🚚' },
    { k: 'SUBCON', g: 'rit', n: 'Ritase Sub Con', s: 'per vendor dan per unit', ik: '🤝' }
  ];
  function cari(k) { return LAP.filter(function (x) { return x.k === k; })[0]; }

  /* ---------- tanggal (WIB, tidak ikut jam HP yang salah zona) ---------- */
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function wib(jam) { return new Date(Date.now() + (7 + (jam || 0)) * 3600000).toISOString(); }
  function hariTambang() { return wib(-6).slice(0, 10); }
  function geser(t, n) { return new Date(Date.parse(t + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
  function tglP(t) { return t.slice(8, 10) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4); }
  function tglN(t) { return +t.slice(8, 10) + ' ' + BLN[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4); }
  function hari(t) { return HR[new Date(t + 'T00:00:00Z').getUTCDay()]; }
  function kiniP() { var w = wib(); return tglP(w.slice(0, 10)) + ' ' + w.slice(11, 16); }
  function sah(t) { return /^20\d{2}-\d{2}-\d{2}$/.test(t || '') && !isNaN(Date.parse(t + 'T00:00:00Z')); }
  function menit(s) { var m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) / 60000 : 0; }
  function lama(m) { if (!(m > 0)) return '-'; var j = Math.floor(m / 60), s = Math.round(m % 60); return j ? (j + ' j ' + (s ? s + ' m' : '')).trim() : s + ' m'; }
  function lamaP(m) { m = Math.max(0, Math.round(Number(m) || 0)); var j = Math.floor(m / 60); return j ? j + ' jam ' + (m % 60) + ' menit' : m + ' menit'; }
  function ang(n) { n = Math.round((Number(n) || 0) * 100) / 100; var p = String(n).split('.'); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p[1] ? ',' + p[1] : ''); }

  /* laporan-perbaikan-saja-28des (Pak Fanza: "laporan harian itu bisa filter yg perbaikan sajaa, g ready ambil uang jalan ga usah").
     Yang keluar HANYA jenis READY / STANDBY tanpa tanda perbaikan. Jenis lain, jenis kosong, dan READY yang teksnya menyebut perbaikan tetap masuk. */
  var KATA_RUSAK = /ganti|perbaik|servis|service|grease|gris|oli\b|ban\b|bocor|rusak|pecah|meledak|putus|patah|lepas|longgar|retak|aus\b|macet|bunyi|panas|error|tidak baik|kendala|trouble|mogok|storing|las\b|setel|tambal|rem\b|lampu|klakson|aki\b|mati\b/;
  function perbaikan(t) {
    var j = String(t.jenis || '').trim().toUpperCase(); if (j !== 'READY' && j !== 'STANDBY') return true;
    var h = String(t.st === 'SELESAI' ? t.ket || '' : '').trim(); if (h && h !== '-' && !/^ready\b/i.test(h)) return true; /* ada hasil pekerjaan */
    return KATA_RUSAK.test(String(t.ker || '').toLowerCase().replace(/(tidak|tdk|gak|tanpa) ada perbaikan|ganti (driver|supir|sopir|shift|unit)/g, ' '));
  }
  function saring(m, L) { if (m.semua) { m.buang = 0; return L; } var o = L.filter(perbaikan); m.buang = L.length - o.length; return o; }
  function tandai(m, d) { /* keterangan saringan ikut tercetak di JPG / PDF */
    if (m.semua) d.nama += '-Semua';
    if (d.filter) d.filter = 'Filter: Status: Selesai · Jenis: ' + (m.semua ? 'Semua' : 'Perbaikan saja (tanpa ready / ambil uang jalan)');
    else d.periode = d.periode.replace('   •   ', '   •   ' + (m.semua ? 'Semua tiket' : 'Perbaikan saja') + '   •   ');
    return d;
  }

  /* ---------- susunan laporan (data -> dokumen) ---------- */
  function docBreakdown(T, tgl, ar) { /* = buatPDFReportBreakdown di index.html web */
    var D = T.map(function (x) { var a = menit(x.masuk), b = menit(x.selesai); return { x: x, a: a, d: a && b && b >= a ? b - a : 0, t: String(x.masuk || '').slice(0, 10) || '-' }; }).sort(function (p, q) { return p.a - q.a; });
    var unit = {}, nB = 0, nS = 0, tot = 0, nD = 0;
    D.forEach(function (d) { var x = d.x; unit[x.lb] = 1; if (x.jenis === 'PERBAIKAN' || x.jenis === 'STORING' || x.jenis === 'GANTI BAN') { nB++; if (d.d) { tot += d.d; nD++; } } else if (x.jenis === 'SERVICE' || x.jenis === 'GREASE') nS++; });
    var B = [{ g: 'Tanggal masuk ' + tglP(tgl) + '   ·   ' + D.length + ' tiket' }];
    D.forEach(function (d, i) {
      var x = d.x, s = x.selesai;
      B.push({ s: [i + 1, { t: x.lb + (x.drv && x.drv !== '-' ? '\n' + x.drv : ''), b: 1 }, { t: JL[x.jenis] || x.jenis || '-', c: JW[x.jenis], b: 1 }, x.ker || '-', x.ket || '-', x.mek || '-', String(x.masuk).slice(11) || '-', s ? (s.slice(0, 10) === d.t ? s.slice(11) : s.slice(0, 5) + ' ' + s.slice(11)) : '-', lama(d.d), { t: 'Selesai', c: '#148250', b: 1 }] });
    });
    return { nama: 'Report-Breakdown-' + (ar === 'TRONTON' ? 'Tronton' : 'Trintin') + '-' + tgl, W: 842, judul: 'REPORT BREAKDOWN & SERVICE UNIT ' + ar, periode: 'Tanggal ' + tglP(tgl), sub: 'Site Lahat — Pos Kontrol Unit / Workshop',
      kotak: [['Total tiket', D.length], ['Unit terlibat', Object.keys(unit).length], ['Breakdown', nB], ['Service / grease', nS], ['Total jam breakdown', lama(tot)], ['Rata-rata breakdown', lama(nD ? Math.round(tot / nD) : 0)]], filter: 'Filter: Status: Selesai · Jenis: Semua', ttd: 1,
      tabel: [{ kolom: [['No', 24, 'c'], ['Unit / Driver', 80], ['Jenis', 58], ['Kerusakan / Keluhan', 150], ['Tindakan Perbaikan', 0], ['Mekanik', 74], ['Masuk', 38, 'c'], ['Selesai', 50, 'c'], ['Durasi', 46, 'c'], ['Status', 46, 'c']], baris: B }] };
  }
  function docTabel(jd, nama, ket, kolom, baris, rekap) { /* = exportMaintenanceJPG di web: kepala gelap */
    return { nama: nama, W: 1000, gelap: 1, judul: jd, periode: ket + '   •   Dicetak ' + kiniP() + '   •   Total data: ' + baris.length, rekap: rekap || '', tabel: [{ kolom: [['No', 30, 'c']].concat(kolom), baris: baris.map(function (b, i) { return { s: [i + 1].concat(b) }; }) }] };
  }
  var NAR = function (ar) { return ar === 'TRONTON' ? 'Tronton' : 'Trintin'; };
  function lb(t) { return { t: t || '-', b: 1 }; }
  function jn(j) { return { t: JL[j] || j || '-', c: JW[j], b: 1 }; }
  function docSelesai(T, tgl, ar) {
    return docTabel('Pos Kontrol Unit ' + NAR(ar) + ' — Riwayat Selesai', 'Pos-Kontrol-Selesai-' + NAR(ar) + '-' + tgl, 'Tanggal masuk ' + tglP(tgl),
      [['No Lambung', 72], ['Driver', 88], ['Jenis', 66], ['Yang Melaporkan', 88], ['Keterangan', 0], ['Jam Masuk', 70, 'c'], ['Yang Mengerjakan', 92], ['Jam Selesai', 70, 'c'], ['Status', 60, 'c'], ['KM', 54, 'c'], ['Pekerjaan / Hasil', 164]],
      T.map(function (x) { return [lb(x.lb), x.drv || '-', jn(x.jenis), x.lapor || '-', x.ker || '-', x.masuk || '-', x.mek || '-', x.selesai || '-', { t: 'Selesai', c: '#0f785a', b: 1 }, x.km || '-', x.ket || '-']; }), 'Rekap Status — Selesai: ' + T.length);
  }
  function docBatal(T, tgl, ar) {
    return docTabel('Pos Kontrol Unit ' + NAR(ar) + ' — Dibatalkan', 'Pos-Kontrol-Batal-' + NAR(ar) + '-' + tgl, 'Tanggal masuk ' + tglP(tgl),
      [['No Lambung', 78], ['Driver', 100], ['Jenis', 70], ['Yang Melaporkan', 100], ['Keterangan', 0], ['Jam Masuk', 74, 'c'], ['Yang Mengerjakan', 100], ['Jam Dibatalkan', 78, 'c'], ['Alasan Batal', 180]],
      T.map(function (x) { return [lb(x.lb), x.drv || '-', jn(x.jenis), x.lapor || '-', x.ker || '-', x.masuk || '-', x.mek || '-', x.selesai || '-', { t: x.ket || '-', c: '#be1e1e' }]; }));
  }
  function docKini(k, T, ar) {
    var w = wib(), nm = w.slice(0, 10) + '-' + w.slice(11, 16).replace(':', '');
    if (k === 'menunggu') return docTabel('Pos Kontrol Unit ' + NAR(ar) + ' — Menunggu Penunjukan', 'Pos-Kontrol-Menunggu-' + NAR(ar) + '-' + nm, 'Kondisi sekarang',
      [['No Lambung', 80], ['Driver', 120], ['Jenis', 80], ['Yang Melaporkan', 120], ['Keterangan', 0], ['Jam Masuk', 84, 'c'], ['Menunggu', 100, 'c']],
      T.map(function (t) { return [lb(t.lb), t.drv || '-', jn(t.jenis), t.lapor || '-', t.ker || '-', t.jamMasuk || '-', lamaP(t.mnt)]; }));
    var nP = T.filter(function (t) { return t.g === 'pending'; }).length;
    return docTabel('Pos Kontrol Unit ' + NAR(ar) + ' — Sedang Dikerjakan', 'Pos-Kontrol-Dikerjakan-' + NAR(ar) + '-' + nm, 'Kondisi sekarang',
      [['No Lambung', 72], ['Driver', 88], ['Jenis', 66], ['Yang Melaporkan', 88], ['Keterangan', 0], ['Jam Masuk', 70, 'c'], ['Durasi Berjalan', 74, 'c'], ['Status', 58, 'c'], ['Yang Mengerjakan', 92], ['Ditunjuk Oleh', 70], ['Keterangan Pending', 140]],
      T.map(function (t) { var p = t.g === 'pending'; return [lb(t.lb), t.drv || '-', jn(t.jenis), t.lapor || '-', t.ker || '-', t.jamMasuk || '-', lamaP(t.mnt), { t: p ? 'Pending' : 'Berjalan', c: p ? '#b45309' : '#be1e1e', b: 1 }, t.mek || '-', t.oleh || '-', p && t.kp ? t.kp + (t.jamUpdate ? ' (' + t.jamUpdate + ')' : '') : '-']; }), 'Rekap Status — Berjalan: ' + (T.length - nP) + '   |   Pending: ' + nP);
  }
  function docRitase(r, tgl) {
    var tr = r.kelompok === 'TRONTON', R = (r.rute || []).map(function (x, i) { return { n: x.n, rit: x.rit, i: i }; }).filter(function (x) { return x.rit > 0; }), ton = r.ton > 0, B, K;
    var kot = [['Total ritase', ang(r.rit) + ' rit'], ['Unit jalan', r.jalan + ' dari ' + r.jml]]; if (ton) kot.push(['Total tonase', ang(r.ton) + ' MT']); if (r.cuaca) kot.push(['Cuaca', r.cuaca]);
    K = [['No', 26, 'c'], ['No Lambung', 0]].concat(R.map(function (x) { return [x.n, 78, 'c']; }), [['Total Rit', 60, 'c']], ton ? [['Tonase (MT)', 72, 'c']] : []);
    B = r.unit.map(function (u, i) { return { s: [i + 1, { t: u.l + (u.luar ? ' *' : ''), b: 1 }].concat(R.map(function (x) { return u.r[x.i] ? ang(u.r[x.i]) : '-'; }), [{ t: ang(u.rit), b: 1 }], ton ? [ang(u.ton)] : []) }; });
    B.push({ j: 1, s: ['', 'TOTAL'].concat(R.map(function (x) { return ang(x.rit); }), [ang(r.rit)], ton ? [ang(r.ton)] : []) });
    return { nama: 'Ritase-' + (tr ? 'Tronton' : 'Induk') + '-' + tgl, W: 595, judul: 'RITASE HARIAN ' + (tr ? 'TRONTON' : 'INDUK'), periode: hari(tgl) + ', ' + tglN(tgl), sub: tr ? 'Armada Tronton' : 'Armada induk WHL (Trintin)', kotak: kot, tabel: [{ kolom: K, baris: B }],
      cat: r.luar ? '* ' + r.luar + ' unit ada ritasenya di sheet tetapi tidak ada di daftar armada, tetap dihitung di total.' : '' };
  }
  function docSubCon(r, tgl) {
    var ton = r.ton > 0, kot = [['Total ritase', ang(r.rit) + ' rit'], ['Vendor jalan', r.vendor.length], ['Unit jalan', r.jalan + ' dari ' + r.jml]], Tb = []; if (ton) kot.push(['Tonase (estimasi)', ang(r.ton) + ' MT']);
    Tb.push({ judul: 'Per vendor', kolom: [['No', 26, 'c'], ['Vendor', 0], ['Unit jalan', 74, 'c'], ['Jumlah unit', 74, 'c'], ['Ritase', 70, 'c']].concat(ton ? [['Tonase est. (MT)', 96, 'c']] : []),
      baris: r.vendor.map(function (v, i) { return { s: [i + 1, { t: v.v, b: 1 }, v.jalan, v.jml, { t: ang(v.rit), b: 1 }].concat(ton ? [ang(v.ton)] : []) }; }).concat([{ j: 1, s: ['', 'TOTAL', r.jalan, '', ang(r.rit)].concat(ton ? [ang(r.ton)] : []) }]) });
    if (r.rute && r.rute.length) Tb.push({ judul: 'Per rute', kolom: [['Rute', 0], ['Ritase', 90, 'c']], baris: r.rute.map(function (x) { return { s: [{ t: x.n, b: 1 }, ang(x.rit)] }; }) });
    var B = [], v0 = null; r.unit.forEach(function (u) { if (u.v !== v0) { v0 = u.v; var l = r.unit.filter(function (x) { return x.v === v0; }); B.push({ g: v0 + '   ·   ' + l.length + ' unit   ·   ' + ang(l.reduce(function (s, x) { return s + x.rit; }, 0)) + ' rit' }); } B.push({ s: [B.filter(function (b) { return b.s; }).length + 1, { t: u.l, b: 1 }, ang(u.rit)] }); });
    if (B.length) Tb.push({ judul: 'Per unit', kolom: [['No', 26, 'c'], ['No Lambung', 0], ['Ritase', 90, 'c']], baris: B });
    return { nama: 'Ritase-SubCon-' + tgl, W: 595, judul: 'RITASE HARIAN SUB CON', periode: hari(tgl) + ', ' + tglN(tgl), sub: 'Vendor Sub Con', kotak: kot, tabel: Tb, cat: ton ? 'Tonase Sub Con adalah perkiraan (ritase x rata-rata per rit), sama seperti di Dashboard web.' : '' };
  }

  /* ---------- mesin gambar: 1 lembar panjang (JPG) atau halaman A4 (PDF) ---------- */
  var FT = 'Arial,Helvetica,"Liberation Sans",sans-serif';
  function lembar(d, perHal) {
    var u = document.createElement('canvas').getContext('2d'), M = d.gelap ? 22 : 36, W = d.W, H = perHal ? Math.round(d.W > 600 ? W * 595 / 842 : W * 842 / 595) : 0, z = d.gelap ? 10.5 : W < 600 ? 10 : 8.4, BR = z * 1.32, P = d.gelap ? 6 : 5, hal = [], cur, y;
    function f(g, b, s) { g.font = (b ? 'bold ' : '') + s + 'px ' + FT; }
    function pecah(t, w, b, s) {
      f(u, b, s); var out = [];
      String(t == null ? '-' : t).split('\n').forEach(function (br) {
        var a = ''; br.split(/\s+/).forEach(function (k) {
          var c = a ? a + ' ' + k : k; if (u.measureText(c).width <= w) { a = c; return; }
          if (a) out.push(a); a = k;
          while (u.measureText(a).width > w && a.length > 1) { var n = a.length - 1; while (n > 1 && u.measureText(a.slice(0, n)).width > w) n--; out.push(a.slice(0, n)); a = a.slice(n); }
        }); out.push(a);
      }); return out;
    }
    function op(h, fn) { var y0 = y; cur.push(function (g) { fn(g, y0); }); y += h; }
    function tulis(g, t, x, yy, c, r) { g.fillStyle = c; g.textAlign = r === 'c' ? 'center' : r === 'r' ? 'right' : 'left'; g.fillText(t, x, yy); }
    function pasF(g, t, b, s, w) { f(g, b, s); while (s > 7 && g.measureText(t).width > w) { s -= .5; f(g, b, s); } }
    function kop() {
      if (d.gelap) { op(78, function (g, a) { g.fillStyle = '#0f1719'; g.fillRect(0, a, W, 70); f(g, 0, 10); tulis(g, 'PT. WHALE HOLDER LOGISTIC', M, a + 20, '#a9bdba'); f(g, 1, 18); tulis(g, d.judul, M, a + 41, '#fff'); f(g, 0, 11); tulis(g, d.periode, M, a + 58, '#c8d6d4'); }); return; }
      op(78, function (g, a) {
        f(g, 1, 13); tulis(g, 'PT. WHALE HOLDER LOGISTIC', M, a + 40, '#14181a'); f(g, 0, 8.5); tulis(g, d.sub, M, a + 53, '#6e7678');
        pasF(g, d.judul, 1, 15, W - 2 * M - 210); tulis(g, d.judul, W - M, a + 40, '#14181a', 'r'); f(g, 0, 9); tulis(g, d.periode, W - M, a + 54, '#14181a', 'r');
        g.fillStyle = '#14181a'; g.fillRect(M, a + 62.3, W - 2 * M, 1.4); g.fillRect(M, a + 65.8, W - 2 * M, .5);
      });
    }
    function baru() { cur = []; hal.push(cur); y = 0; kop(); }
    var batas = perHal ? H - 34 : 1e9;
    baru();
    if (d.kotak) { var n = d.kotak.length, kw = (W - 2 * M - 8 * (n - 1)) / n;
      op(50, function (g, a) { d.kotak.forEach(function (k, i) { var x = M + i * (kw + 8); g.strokeStyle = '#c8cdce'; g.lineWidth = .6; g.strokeRect(x, a, kw, 40); pasF(g, String(k[0]).toUpperCase(), 0, 7.5, kw - 12); tulis(g, String(k[0]).toUpperCase(), x + 8, a + 13, '#6e7678'); pasF(g, String(k[1]), 1, 14, kw - 14); tulis(g, String(k[1]), x + 8, a + 32, '#14181a'); }); }); }
    if (d.filter) op(12, function (g, a) { f(g, 0, 8); tulis(g, d.filter, M, a + 5, '#6e7678'); });
    if (d.rekap) op(42, function (g, a) { g.fillStyle = '#f3f9f8'; g.fillRect(M, a + 4, W - 2 * M, 28); g.strokeStyle = '#e1e6e5'; g.lineWidth = 1; g.strokeRect(M, a + 4, W - 2 * M, 28); f(g, 1, 11.5); tulis(g, d.rekap, M + 12, a + 22, '#0f785a'); });
    d.tabel.forEach(function (T) {
      var L = W - 2 * M, s = T.kolom.reduce(function (a, k) { return a + k[1]; }, 0), K = T.kolom.map(function (k) { return { t: k[0], w: k[1] || L - s, r: k[2] || 'l' }; }), G = d.gelap ? '#dde5e4' : '#c8cdce';
      function sel(isi, o) {
        var B = isi.map(function (c, i) { var q = c && typeof c === 'object' ? c : { t: c }, b = o.b || q.b; return { c: o.c || q.c || '#14181a', b: b, l: pecah(q.t, K[i].w - 2 * P, b, o.z || z) }; }), h = Math.max.apply(null, B.map(function (x) { return x.l.length; })) * BR + 2 * P;
        return { h: h, g: function (g, a) { var x = M; if (o.isi) { g.fillStyle = o.isi; g.fillRect(M, a, L, h); } B.forEach(function (q, i) { g.strokeStyle = o.isi === '#0f1719' ? '#0f1719' : G; g.lineWidth = .6; g.strokeRect(x, a, K[i].w, h); f(g, q.b, o.z || z); q.l.forEach(function (t, j) { tulis(g, t, K[i].r === 'c' ? x + K[i].w / 2 : x + P, a + P + z * .92 + j * BR, q.c, K[i].r); }); x += K[i].w; }); } };
      }
      var kepala = sel(K.map(function (k) { return d.gelap ? k.t.toUpperCase() : k.t; }), { b: 1, c: '#fff', isi: d.gelap ? '#0f1719' : '#14181a', z: d.gelap ? 9.5 : z });
      function head() { op(kepala.h, kepala.g); }
      if (T.judul) { if (y + 24 + kepala.h + 40 > batas) baru(); op(24, function (g, a) { f(g, 1, 11); tulis(g, T.judul, M, a + 16, '#14181a'); }); }
      head(); var z0 = 0;
      T.baris.forEach(function (b) {
        if (b.g) { if (y + 18 + 2 * BR + 2 * P > batas) { baru(); head(); } op(BR + 8, function (g, a) { g.fillStyle = '#eceff0'; g.fillRect(M, a, L, BR + 8); g.strokeStyle = G; g.lineWidth = .6; g.strokeRect(M, a, L, BR + 8); f(g, 1, z); tulis(g, b.g, M + P, a + z + 5, '#14181a'); }); return; }
        var q = sel(b.s, b.j ? { b: 1, isi: '#eceff0' } : { isi: d.gelap && z0++ % 2 ? '#f3f9f8' : '' }); if (y + q.h > batas) { baru(); head(); } op(q.h, q.g);
      });
      op(10, function () { });
    });
    if (d.cat) { var c = pecah(d.cat, W - 2 * M, 0, 8.5); if (y + c.length * 12 > batas) baru(); op(c.length * 12 + 4, function (g, a) { f(g, 0, 8.5); c.forEach(function (t, i) { tulis(g, t, M, a + 9 + i * 12, '#6e7678'); }); }); }
    if (d.ttd) { if (y + 112 > batas) baru(); op(112, function (g, a) { var tw = 150, sp = (W - 2 * M - 450) / 2, w = wib().slice(0, 10); a += 14; f(g, 0, 9); tulis(g, 'Lahat, ' + p2(+w.slice(8, 10)) + ' ' + BLN[+w.slice(5, 7) - 1] + ' ' + w.slice(0, 4), W - M, a, '#14181a', 'r');
      [['Dibuat oleh,', 'Admin Pos Kontrol'], ['Diperiksa oleh,', 'Foreman / Pengawas'], ['Diketahui oleh,', 'PJO']].forEach(function (t, i) { var x = M + i * (tw + sp); f(g, 0, 9); tulis(g, t[0], x + tw / 2, a + 16, '#14181a', 'c'); g.fillStyle = '#14181a'; g.fillRect(x + 10, a + 70, tw - 20, .6); f(g, 0, 8); tulis(g, t[1], x + tw / 2, a + 82, '#6e7678', 'c'); }); }); }
    var tinggi = perHal ? H : Math.ceil(y + 34), sk = Math.min(2, Math.sqrt(15e6 / (W * tinggi)), 12000 / tinggi), cetak = kiniP();
    return hal.map(function (ops, i) {
      return function () {
        var c = document.createElement('canvas'), g; c.width = Math.round(W * sk); c.height = Math.round(tinggi * sk); g = c.getContext('2d'); g.scale(sk, sk); g.fillStyle = '#fff'; g.fillRect(0, 0, W, tinggi); g.textBaseline = 'alphabetic';
        ops.forEach(function (o) { o(g); });
        g.fillStyle = '#c8cdce'; g.fillRect(M, tinggi - 26, W - 2 * M, .6); f(g, 0, 7.5); tulis(g, 'App WHL — ' + (d.kakiP || 'Pos Kontrol Unit') + ' · dicetak ' + cetak + ' WIB', M, tinggi - 14, '#6e7678'); if (perHal) tulis(g, 'Halaman ' + (i + 1) + ' dari ' + hal.length, W - M, tinggi - 14, '#6e7678', 'r');
        var url = c.toDataURL('image/jpeg', perHal ? .86 : .9), o = { url: url, w: c.width, h: c.height }; c.width = c.height = 1; /* iPhone: lepas memori kanvas */
        if (url.length < 2000) throw new Error('gambar kosong'); return o;
      };
    });
  }
  /** Halaman JPEG dibungkus jadi PDF A4 (tanpa pustaka). -> base64 */
  function pdf(d) {
    var P = lembar(d, 1).map(function (f) { return f(); }), mdr = d.W > 600, A = mdr ? [842, 595] : [595, 842], o = ['%PDF-1.4\n'], pos = [], p = o[0].length;
    function tambah(s) { o.push(s); p += s.length; } function obj(n, s) { pos[n] = p; tambah(n + ' 0 obj\n' + s + '\nendobj\n'); }
    obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Count ' + P.length + '/Kids[' + P.map(function (x, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + ']>>');
    P.forEach(function (x, i) {
      var n = 3 + i * 3, j = atob(x.url.split(',')[1]), s = 'q ' + A[0] + ' 0 0 ' + A[1] + ' 0 0 cm /G Do Q';
      obj(n, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + A[0] + ' ' + A[1] + ']/Resources<</XObject<</G ' + (n + 1) + ' 0 R>>>>/Contents ' + (n + 2) + ' 0 R>>');
      obj(n + 1, '<</Type/XObject/Subtype/Image/Width ' + x.w + '/Height ' + x.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + j.length + '>>\nstream\n' + j + '\nendstream');
      obj(n + 2, '<</Length ' + s.length + '>>\nstream\n' + s + '\nendstream');
    });
    var N = pos.length, x0 = p, t = 'xref\n0 ' + N + '\n0000000000 65535 f \n'; for (var i = 1; i < N; i++) t += ('0000000000' + pos[i]).slice(-10) + ' 00000 n \n';
    tambah(t + 'trailer<</Size ' + N + '/Root 1 0 R>>\nstartxref\n' + x0 + '\n%%EOF'); return btoa(o.join(''));
  }

  /* ---------- layar ---------- */
  function gaya() {
    if (document.getElementById('lpGaya')) return; var s = document.createElement('style'); s.id = 'lpGaya';
    s.textContent = '.lpTg{display:grid;grid-template-columns:48px 1fr 48px;gap:8px}.lpTg button,.lpDua button{min-height:48px;border-radius:12px;border:1px solid var(--garis);background:var(--panel);color:var(--teks);font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 6px}.lpTg button:disabled{opacity:.35}.lpDua button{font-size:14px}'
      + '.lpTg .pkaIn{text-align:center;font-weight:800}.lpHr{text-align:center;font-size:12.5px;color:var(--redup);margin:6px 0 12px}.lpDua{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 8px}.lpDua button.on{background:rgba(21,101,192,.14);border-color:var(--utama);color:var(--utama)}'
      + '.lpB{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;text-align:left;border:1px solid var(--garis);background:var(--panel);color:var(--teks);border-radius:14px;padding:9px 12px;margin-bottom:8px}.lpB i{font-style:normal;font-size:22px;width:28px;text-align:center;flex:none}.lpB span{flex:1;min-width:0;font-size:15px;font-weight:800;line-height:1.3}.lpB small{display:block;font-size:12.5px;font-weight:600;color:var(--redup)}.lpB em{font-style:normal;font-size:20px;color:var(--redup)}'
      + '.lpKt{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin:12px 0}.lpKt div{background:var(--panel);border:1px solid var(--garis);border-radius:12px;padding:9px 10px;font-size:12px;color:var(--redup);line-height:1.3}.lpKt b{display:block;font-size:17px;color:var(--teks);font-weight:900}'
      + '.lpGb{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--garis);border-radius:12px;background:#fff;margin-top:10px}.lpGb img{display:block;width:100%}.lpGb.lb img{width:max(100%,900px);max-width:none}.lpTx{white-space:pre-wrap;word-break:break-word;font:13px/1.5 inherit;background:var(--panel);border:1px solid var(--garis);border-radius:12px;padding:12px;max-height:340px;overflow:auto;margin:8px 0}.lpC{font-size:12.5px;color:var(--redup);line-height:1.5;margin:8px 2px}';
    document.head.appendChild(s);
  }
  function boleh(A) { return !!A.saya().semua; }
  /* laporan-di-dashboard-27des (Pak Fanza: "kenapa kamu masukin ke pos kontrol, masukin ke dashboard yg di app"): pintunya di Dashboard WHL App.
     Tombol di Pos Kontrol tinggal untuk yang TIDAK punya Dashboard di App (mis. peran admin), supaya mereka tetap bisa ambil laporan. */
  function diDash(A) { try { var S = A.ctx().sesi(); return !!(window.WHL_DASHAPP && window.WHL_DASHAPP.bolehLap && window.WHL_DASHAPP.bolehLap(S)); } catch (e) { return false; } }
  function mulai(A) { A.bukaModal('lap', null, { tgl: hariTambang(), ar: AKHIR.ar, lihat: '', dariMenu: true, dariDash: true }); }
  function tombol(A) { return boleh(A) && !diDash(A) ? '<button type="button" data-p="lpBuka">📊 Laporan harian<small>breakdown · ritase induk, tronton, sub con</small></button>' : ''; }
  function kepala(A, j, k) { return '<h3>' + j + '<button type="button" class="tutupX" data-p="tutupModal" aria-label="Tutup">✕</button></h3>' + (k ? '<div class="sb">' + k + '</div>' : ''); }
  function pilihTgl(A, m) {
    var mx = wib().slice(0, 10);
    return '<div class="lpTg"><button type="button" data-p="lpHari:-1" aria-label="Hari sebelumnya">‹</button><input class="pkaIn" id="lpTgl" type="date" aria-label="Tanggal laporan" value="' + m.tgl + '" max="' + mx + '"><button type="button" data-p="lpHari:1" aria-label="Hari berikutnya"' + (m.tgl >= mx ? ' disabled' : '') + '>›</button></div><div class="lpHr" id="lpHr">' + ketHari(m.tgl) + '</div>';
  }
  function ketHari(t) { var h = hariTambang(); return hari(t) + ', ' + tglN(t) + (t === h ? ' · hari ini' : t === geser(h, -1) ? ' · kemarin' : ''); }
  function html(m, A) {
    gaya(); if (m.lihat) return htmlLihat(m, A);
    var e = A.esc, b = function (x) { return '<button type="button" class="lpB" data-p="lpLihat:' + x.k + '"><i>' + x.ik + '</i><span>' + e(x.n) + '<small>' + e(x.s) + '</small></span><em>›</em></button>'; }, ada = function (g) { return LAP.filter(function (x) { return x.g === g; }).map(b).join(''); };
    return kepala(A, 'Laporan harian', 'Pilih tanggal, lalu ketuk laporannya. Laporan bisa dilihat dulu sebelum disimpan.') + pilihTgl(A, m) + '<div class="pkaLbl">Pos Kontrol</div><div class="lpDua">' + ['TRINTIN', 'TRONTON'].map(function (a) { return '<button type="button" data-p="lpAr:' + a + '" class="' + (m.ar === a ? 'on' : '') + '">' + NAR(a) + '</button>'; }).join('') + '</div>' + ada('pk') + '<div class="pkaLbl">Ritase</div>' + ada('rit') + '<div class="pkaMsg"></div>';
  }
  function htmlLihat(m, A) {
    var e = A.esc, x = cari(m.lihat), h = kepala(A, e(x.n), (x.g === 'pk' ? NAR(m.ar) + ' · ' : '') + (x.kini ? 'kondisi sekarang' : tglP(m.tgl)));
    if (!x.kini) h += pilihTgl(A, m);
    if (x.g === 'pk') h += '<div class="lpDua">' + [['', 'Perbaikan saja'], ['1', 'Semua tiket']].map(function (q) { return '<button type="button" data-p="lpSmua:' + q[0] + '" aria-pressed="' + (!!m.semua === !!q[0]) + '" class="' + (!!m.semua === !!q[0] ? 'on' : '') + '"' + (m.muat ? ' disabled' : '') + '>' + q[1] + '</button>'; }).join('') + '</div>';
    if (m.muat) return h + '<div class="pkaKosong"><span class="putar"></span> ' + (m.muat === 2 ? 'Menyusun laporan…' : 'Mengambil data…') + '</div><div class="pkaMsg"></div>';
    if (m.galat) return h + '<div class="pkaPita mrh">⚠️ ' + e(m.galat) + '</div><button type="button" class="pkaTombol" data-p="lpUlang">Coba lagi</button><div class="pkaMsg"></div>';
    if (m.kosong) h += '<div class="pkaKosong">' + e(m.kosong) + '</div>';
    if (m.doc) {
      h += '<div class="lpKt">' + (m.doc.kotak || [['Total data', m.doc.tabel[0].baris.length]]).map(function (k) { return '<div><b>' + e(k[1]) + '</b>' + e(k[0]) + '</div>'; }).join('') + '</div>' + (m.awas ? '<div class="pkaPita">⚠️ ' + e(m.awas) + '</div>' : '')
        + '<div class="pkaAksiD"><button type="button" class="pkaTombol" data-p="lpSimpan:jpg">Simpan / kirim JPG</button><button type="button" class="pkaTombol hj" data-p="lpSimpan:pdf">Simpan / kirim PDF</button></div>'
        + '<div class="lpGb' + (m.doc.W > 600 ? ' lb' : '') + '"><img alt="' + e(m.doc.judul) + '" src="' + m.gb + '"></div>' + (m.doc.W > 600 ? '<div class="lpC">Geser gambar ke samping untuk melihat semua kolom.</div>' : '');
    }
    if (x.g === 'pk' && m.buang) h += '<div class="lpC">' + m.buang + ' tiket ready / ambil uang jalan tidak ikut.</div>';
    if (x.g === 'pk' && !x.kini) h += '<div class="lpC">Tiket dihitung dari tanggal unit masuk, pukul 00.00 sampai 23.59, sama seperti halaman web.</div>';
    if (x.k === 'INDUK' || x.k === 'TRONTON') {
      h += '<div class="pkaLbl">Teks WhatsApp <small>Report Hauling Unit</small></div>';
      h += m.teks ? '<div class="lpTx">' + e(m.teks) + '</div><div class="lpDua"><button type="button" data-p="lpTeks:salin">Salin teks</button><button type="button" data-p="lpTeks:bagi">Bagikan</button></div>' : '<div class="lpDua" style="grid-template-columns:1fr"><button type="button" data-p="lpTeks:ambil"' + (m.teksMuat ? ' disabled' : '') + '>' + (m.teksMuat ? 'Mengambil teks…' : 'Lihat teks laporan') + '</button></div>';
    }
    return h + '<div class="pkaMsg"></div>';
  }
  function pesanGalat(x) { x = String((x && (x.pesan || x.message)) || x || ''); return /tidak dikenal|belum dipasang/i.test(x) && !/tanggal/i.test(x) ? 'Laporan harian belum dipasang di server. Untuk sementara ambil dari halaman web.' : x || 'Laporan gagal diambil. Coba lagi.'; }
  function muat(m, A, segar) {
    var x = cari(m.lihat), no = ++URUT, tgl = m.tgl, hidup = function () { return no === URUT && A.modal() === m && m.lihat === x.k; };
    m.doc = null; m.gb = ''; m.galat = ''; m.kosong = ''; m.awas = ''; m.teks = ''; m.teksMuat = 0; m.buang = 0; m.muat = 1; A.gambarModal();
    var jadi = function (d) { m.muat = 2; A.gambarModal(); setTimeout(function () { if (!hidup()) return; try { m.gb = lembar(d)[0]().url; m.doc = d; } catch (q) { m.galat = 'Gambar laporan gagal dibuat di HP ini. Coba lagi.'; } m.muat = 0; A.gambarModal(); }, 40); };
    var habis = function (t) { m.muat = 0; m.kosong = t; A.gambarModal(); }, salah = function (q) { if (!hidup()) return; m.muat = 0; m.galat = pesanGalat(q); A.gambarModal(); };
    if (x.kini && m.dariDash && !segar && A.segar) { var lama0 = A.data(), lanjut = function () { if (!hidup()) return; if (A.data() === lama0) salah('Kondisi terbaru belum bisa diambil dari server. Coba lagi.'); else muat(m, A, 1); }; A.segar().then(lanjut, lanjut); return; } /* laporan-di-dashboard-27des */ /* papan diambil dulu, bukan menunggu */
    if (x.kini) {
      var D = A.data(); if (!D || !D.tiket || D.dariCache) { salah('Papan belum tersambung ke server. Tunggu papan segar, lalu coba lagi.'); return; }
      var L = D.tiket.filter(function (t) { return (t.ar || 'TRINTIN') === m.ar && (x.k === 'menunggu' ? t.g === 'menunggu' : t.g === 'dikerjakan' || t.g === 'pending'); }).sort(function (a, b) { return (b.mnt || 0) - (a.mnt || 0); });
      L = saring(m, L);
      if (!L.length) habis((m.buang ? 'Tidak ada perbaikan unit ' : 'Tidak ada unit ') + NAR(m.ar) + (x.k === 'menunggu' ? ' yang menunggu penunjukan sekarang.' : ' yang sedang dikerjakan sekarang.')); else jadi(tandai(m, docKini(x.k, L, m.ar)));
      return;
    }
    A.panggil(x.g === 'pk' ? 'pklTiket' : 'pklRitase', x.g === 'pk' ? { tanggal: tgl, armada: m.ar } : { tanggal: tgl, kelompok: x.k }, 60000).then(function (r) {
      if (!hidup()) return; if (!r || !r.ok) { salah(r || 'Server tidak menjawab. Coba lagi.'); return; }
      if (x.g === 'pk') {
        var T = (r.tiket || []).filter(function (t) { return x.k === 'batal' ? t.st === 'DIBATALKAN' : t.st === 'SELESAI'; });
        if (r.penuh) m.awas = 'Tiket hari ini melewati 500 baris, sisanya tidak ikut (batas yang sama dengan web).';
        T = saring(m, T);
        if (!T.length) { habis((m.buang ? 'Tidak ada tiket perbaikan ' : 'Tidak ada tiket ') + NAR(m.ar) + (x.k === 'batal' ? ' yang dibatalkan' : ' yang selesai') + ' untuk unit masuk tanggal ' + tglP(tgl) + '.'); return; }
        jadi(tandai(m, (x.k === 'bd' ? docBreakdown : x.k === 'batal' ? docBatal : docSelesai)(T, tgl, m.ar))); return;
      }
      if (r.gagal && r.gagal.length) m.awas = 'Data vendor ' + r.gagal.join(', ') + ' gagal dibaca, jadi totalnya belum lengkap.';
      if (r.kosong || !(r.rit > 0)) { habis(r.kosong || 'Ritase ' + tglP(tgl) + ' belum diisi di sheet.' + (m.awas ? ' ' + m.awas : '')); return; }
      var d = x.k === 'SUBCON' ? docSubCon(r, tgl) : docRitase(r, tgl); d.kakiP = 'Laporan ritase harian'; jadi(d);
    }, salah);
  }
  function simpan(m, A, j) {
    if (!m.doc) return; if (!window.WHL_EKSPOR || !window.WHL_EKSPOR.simpan) { A.msg('Tekan lama gambar laporan untuk menyimpan.', 'err'); return; }
    var b; try { b = j === 'pdf' ? pdf(m.doc) : m.gb.split(',')[1]; } catch (q) { A.msg('PDF gagal dibuat di HP ini. Coba simpan JPG.', 'err'); return; }
    window.WHL_EKSPOR.simpan(m.doc.nama + '.' + j, b, j === 'pdf' ? 'application/pdf' : 'image/jpeg').then(function (h) { if (h === 'ketuk') A.msg('Ketuk sekali lagi untuk membagikan.', 'err'); else { A.msg(''); if (h === 'android' || h === 'unduh') A.roti('Laporan tersimpan di HP.'); } }, function (q) { A.msg((q && q.message) || 'Laporan gagal disimpan.', 'err'); });
  }
  function teks(m, A, v) {
    if (v === 'ambil') {
      if (m.teksMuat) return; var no = URUT; m.teksMuat = 1; A.gambarModal();
      A.panggil('pklTeks', { tanggal: m.tgl, kelompok: m.lihat }, 60000).then(function (r) { if (no !== URUT || A.modal() !== m) return; m.teksMuat = 0; if (r && r.ok && r.teks) m.teks = r.teks; A.gambarModal(); if (!m.teks) A.msg(pesanGalat(r), 'err'); }, function (q) { if (no !== URUT || A.modal() !== m) return; m.teksMuat = 0; A.gambarModal(); A.msg(pesanGalat(q), 'err'); });
      return;
    }
    if (v === 'bagi') { if (navigator.share) { navigator.share({ text: m.teks }).catch(function () { /* dibatalkan */ }); return; } var c = A.ctx(); if (c && c.bukaWeb) { c.bukaWeb('https:' + '/' + '/wa.me/?text=' + encodeURIComponent(m.teks)); return; } }
    var ok = false; try { var ta = document.createElement('textarea'); ta.value = m.teks; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (q) { ok = false; }
    if (!ok && navigator.clipboard) { navigator.clipboard.writeText(m.teks).then(function () { A.roti('Teks tersalin.'); }, function () { A.roti('Gagal menyalin. Tekan lama teksnya.'); }); return; }
    A.roti(ok ? 'Teks tersalin.' : 'Gagal menyalin. Tekan lama teksnya.');
  }
  function gantiTgl(m, A, t) { if (!sah(t)) return; var mx = wib().slice(0, 10); if (t > mx) t = mx; m.tgl = AKHIR.tgl = t; if (m.lihat) muat(m, A); else A.gambarModal(); }
  function klik(n, v, b, ev, A) {
    if (n === 'lpBuka') { if (!boleh(A)) return true; A.bukaModal('lap', null, { tgl: hariTambang(), ar: AKHIR.ar, lihat: '' }); return true; }
    var m = A.modal(); if (!m || m.jenis !== 'lap') return true;
    if (n === 'lpHari') gantiTgl(m, A, geser(m.tgl, +v)); else if (n === 'lpAr') { m.ar = AKHIR.ar = v; A.gambarModal(); }
    else if (n === 'lpLihat' && cari(v)) { m.lihat = v; m.semua = 0; muat(m, A); atas(A); } else if (n === 'lpSmua') { if (!!m.semua !== !!v) { m.semua = v ? 1 : 0; muat(m, A); } } else if (n === 'lpUlang') muat(m, A); else if (n === 'lpSimpan') simpan(m, A, v); else if (n === 'lpTeks') teks(m, A, v);
    return true;
  }
  function atas(A) { var g = A.el() && A.el().querySelector('.pkaModal .w3-gulir, .pkaModal .kt'); if (g) g.scrollTop = 0; }
  function ubah(ev, A) { var x = ev.target, m = A.modal(); if (x.id !== 'lpTgl') return true; if (ev.type === 'change' && sah(x.value) && x.value !== m.tgl) gantiTgl(m, A, x.value); return true; }
  function mundur(m, A) { if (!m || m.jenis !== 'lap' || !m.lihat) return false; URUT++; m.lihat = ''; m.doc = null; m.gb = ''; m.muat = 0; A.gambarModal(); atas(A); return true; }
  window.WHL_PK_LAP = { mulai: mulai, html: html, klik: klik, ubah: ubah, tombol: tombol, mundur: mundur, lupakan: function () { URUT++; AKHIR = { ar: 'TRINTIN', tgl: '' }; }, _uji: { perbaikan: perbaikan, pdf: pdf, lembar: lembar } };
})();
