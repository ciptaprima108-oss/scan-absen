/* scan-do-mtb-10des (Dodi 10 Des, site MUARA TARA - BAYUNG). Baca 3 foto DO (Form PSU + Tiket Keluar ISP + Tiket Timbang SBL) BERLAPIS.
 * Reza: "mana yang kiranya kurang jelas ... coba buat beberapa akal untuk scan, kalo masih gabisa baru bisa input manual mana yang ga kelihatan".
 * Lapisan (berhenti per kolom begitu kolom itu yakin):
 *   L1 barcode (BarcodeDetector bawaan HP; tiket ISP punya barcode)          L2 OCR foto asli (Tesseract.js, mesin yang sama dengan Input DO WHL)
 *   L3 OCR varian: kontras, hitam-putih, penebalan huruf pudar, latar diratakan   L4 OCR potongan: kolom nilai kanan, setengah atas / bawah, diperbesar
 *   L5 putar 90/270/180 (foto miring / terbalik)                              L6 OCR server Google Drive (kalau fungsi server tersedia)
 *   L7 cocokkan: bruto - tara = netto, lambung harus ada di DATA UNIT DO, driver dicocokkan nama di master unit, tanggal dekat hari ini,
 *      ketiga kertas harus satu lambung, tanggal ISP <= tanggal SBL <= ISP + 2 hari, nomor dicek ke DATABASE DO (rekap / dobel).
 * Hasil per kolom: { nilai, yakin 0..1, sumber }. Kolom di bawah ambang -> daftar "ragu" = operator isi MANUAL hanya kolom itu.
 * Bagian murni (parse / gabung / cocokkan) tanpa DOM supaya bisa dites di node. Tidak ada dua garis miring berturut di file ini (aturan HtmlService). */
(function (akar) {
  var BLN = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, MEI: 5, JUN: 6, JUL: 7, AUG: 8, AGU: 8, AGT: 8, SEP: 9, OCT: 10, OKT: 10, NOV: 11, DEC: 12, DES: 12 };
  var KE_ANGKA = { O: '0', Q: '0', D: '0', U: '0', I: '1', L: '1', T: '1', '|': '1', '!': '1', Z: '2', S: '5', B: '8', G: '6', A: '4', E: '6' };
  var AMBANG = 0.6;
  function angka(s) { return String(s || '').toUpperCase().replace(/[OQDUILT|!ZSBGAE]/g, function (c) { return KE_ANGKA[c] || c; }); }
  function bersih(s) { return String(s || '').toUpperCase().replace(/\s+/g, ' ').trim(); }
  function lev(a, b) {
    a = String(a); b = String(b); var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; } for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function mirip(a, b) { a = bersih(a).replace(/[^A-Z ]/g, ''); b = bersih(b).replace(/[^A-Z ]/g, ''); if (!a || !b) return 0; return 1 - lev(a, b) / Math.max(a.length, b.length); }
  /** kemiripan nama terbaik di dalam teks (jendela kata sepanjang nama) */
  function cariNama(teks, nama) {
    var kata = bersih(teks).replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(String), n = bersih(nama).split(' ').length, best = 0;
    for (var i = 0; i < kata.length; i++) for (var w = Math.max(1, n - 1); w <= n + 1; w++) { var s = kata.slice(i, i + w).join(' '); if (s) best = Math.max(best, mirip(s, nama)); }
    return best;
  }

  /* ---------- jenis kertas ---------- */
  function deteksiJenis(t) {
    t = bersih(t); var s = { SBL: 0, ISP: 0, PSU: 0 };
    if (/TIMBANG/.test(t)) s.SBL += 2; if (/SRIWIJAYA|BARA LOG/.test(t)) s.SBL += 2; if (/BRUTO|TARA|NETTO/.test(t)) s.SBL += 1; if (/S[B8][LI1|]?[-\/|\s]*\d{5}/.test(t)) s.SBL += 1;
    if (/KELUAR/.test(t)) s.ISP += 2; if (/GORBY|PUTRA UTAMA/.test(t)) s.ISP += 2; if (/PRODUK|PETUGAS\s*:?\s*POS/.test(t)) s.ISP += 1;
    if (/PADA SEMESTA|SEMESTA/.test(t)) s.PSU += 3; if (/TRANSAKSI|TRANSPORT|ASAL BATU|SEAL/.test(t)) s.PSU += 1; if (/\bPSU\s*0\d{5}/.test(t)) s.PSU += 2;
    var j = Object.keys(s).sort(function (a, b) { return s[b] - s[a]; })[0];
    return s[j] ? j : '';
  }

  /* ---------- parse 1 teks OCR -> calon nilai per kolom ---------- */
  function tanggal(t, hariIni) {
    var m, th = (hariIni || '').slice(0, 4), out = [];
    var re = /(\d{1,2})\s*[-\/ .]\s*(JAN|FEB|MAR|APR|MAY|MEI|JUN|JUL|AUG|AGU|AGT|SEP|OCT|OKT|NOV|DEC|DES)[A-Z]*\s*[-\/ .]?\s*(\d{0,4})/g;
    while ((m = re.exec(t))) {
      var bl = ('0' + BLN[m[2]]).slice(-2), tg = ('0' + m[1]).slice(-2), y = m[3].length === 4 && /^20[2-3]\d$/.test(m[3]) ? m[3] : th, lengkap = y === m[3];
      /* tahun hasil OCR dipercaya cuma kalau tanggalnya <= 40 hari dari hari ini; selain itu tahun hari ini (ragu) */
      if (hariIni && lengkap && Math.abs(Date.parse(y + '-' + bl + '-' + tg) - Date.parse(hariIni)) > 40 * 864e5) { y = th; lengkap = false; }
      if (hariIni && !lengkap && Date.parse(y + '-' + bl + '-' + tg) - Date.parse(hariIni) > 40 * 864e5) y = String(Number(th) - 1); /* tiket Des dibaca Jan */
      out.push({ v: y + '-' + bl + '-' + tg, tahunDitebak: !lengkap });
    }
    return out;
  }
  function parse(jenis, teks, kon) {
    kon = kon || {}; var t = bersih(teks), h = {}, m;
    function taruh(k, v, ragu) { if (v != null && v !== '') h[k] = { v: v, ragu: !!ragu }; }
    var tg = tanggal(t, kon.hariIni);
    var jam = [], rj = /(?:^|[^0-9:])([01]\d|2[0-3])\s*:\s*([0-5][0-9OI])(?:\s*:\s*[0-5]\d)?(?![0-9])/g; /* jam tiket selalu 2 angka; '1:30' (detik terpotong) ditolak */
    while ((m = rj.exec(t))) jam.push(('0' + m[1]).slice(-2) + ':' + angka(m[2]));
    if (!jam.length) { var rj1 = /(?:^|[^0-9:])([1-9])\s*[:;]\s*([0-5]\d)\s*[:;°'\-]\s*[0-5][0-9C](?![0-9])/g; while ((m = rj1.exec(t))) jam.push('0' + m[1] + ':' + m[2]); } /* scan-do-bayung-11des */ /* jam ISP 9:41:20 (1 angka + detik) */
    /* lambung: token 4 angka (huruf mirip angka dibetulkan) yang ada di DATA UNIT; kalau 1 angka beda -> ragu */
    var unit = (kon.unit || []).map(function (u) { return String(u.lambung || '').replace(/\D/g, ''); }).filter(String);
    var tok = t.split(/[^A-Z0-9±?]+/).filter(function (x) { return x.length === 4; }).map(angka);
    var lb = '', lbRagu = false;
    tok.some(function (x) { if (unit.indexOf(x) > -1) { lb = x; return true; } return false; });
    if (!lb) tok.some(function (x) { var c = unit.filter(function (u) { return lev(u, x) === 1; }); if (c.length === 1 && /^\d?[0-9±?]{3}$/.test(x)) { lb = c[0]; lbRagu = true; return true; } return false; });
    if (lb) taruh('lambung', lb, lbRagu);
    if (jenis === 'SBL') {
      m = t.match(/(?:S|\$|§|5|S5|S\$)\s*[B8]\s*[LI1|]?\s*[-\/|\\]*\s*([0-9OIL]{7})(?!\d)/); /* scan-do-bayung-11des */
      if (m) taruh('sbl', 'SBL/' + angka(m[1]));
      if (tg.length) taruh('tanggal', tg[0].v, tg[0].tahunDitebak);
      if (jam.length) taruh('jam', jam[0]);
      var kg = [], rk = /(\d{2})\s*[,.\/' ]?\s*(\d{3})\s*K\s*[G9]/g; while ((m = rk.exec(t))) kg.push(Number(m[1] + m[2]));
      var lab = function (nama) { var r = new RegExp(nama + '[^0-9]{0,12}(\\d{2})\\s*[,.\\/\' ]?\\s*(\\d{3})'); var x = t.match(r); return x ? Number(x[1] + x[2]) : null; };
      var br = lab('BRUTO') || lab('BRITO') || lab('BRUT'), ta = lab('TARA'), ne = lab('NETTO') || lab('NETO');
      if (kg.length >= 3) { br = br || kg[kg.length - 3]; ta = ta || kg[kg.length - 2]; ne = ne || kg[kg.length - 1]; }
      else if (kg.length === 2 && !br) { ta = ta || kg[0]; ne = ne || kg[1]; }
      if (br) taruh('bruto', br); if (ta) taruh('tara', ta); if (ne) taruh('netto', ne);
      if (/WHL\s*-?\s*P\s*S/.test(t)) taruh('subcon', 'WHL-PSU');
    } else if (jenis === 'ISP') {
      m = t.match(/[I1L|\[]\s*[S5]\s*P\s*[-–]?\s*([0-9OILCQ]{6})(?![0-9C])/) || t.match(/[I1L|\[]\s*[S5]\s*P?\s*[-–]\s*([0-9OILCQ]{5,6})/) || t.match(/\b[1I][9S5]\s*[-–]\s*([0-9OILCQ]{5,6})/); /* scan-do-bayung-11des */
      if (m) m[1] = m[1].replace(/[CQ]/g, '0');
      if (m) { var n = angka(m[1]); taruh('isp', 'ISP-' + (n.length === 6 ? n : n + '?'), n.length !== 6); }
      if (tg.length) taruh('tglIsp', tg[0].v, tg[0].tahunDitebak);
      if (jam.length) taruh('jamIsp', jam[0]);
      if (/GE\s*-?\s*K\s*-?\s*P\s*S/.test(t)) taruh('produk', 'GE-K-PSU-RC');
    } else if (jenis === 'PSU') {
      m = t.match(/P\s*S\s*U\s*[:.]?\s*([0-9OIL]{6})(?!\d)/) || t.match(/\b(0[0-9OIL]{5})\b/);
      if (m) taruh('psu', angka(m[1]));
      m = t.match(/(\d{1,2})\s*[\/\-. ]\s*(1[0-2]|0?[1-9])\s*[\/\-. ]\s*(\d{2,4})/);
      if (m) taruh('tglMuat', (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2), true);
      m = t.match(/\b(B[G6]?|BK)\s*(\d{4})\s*([A-Z]{1,3})\b/); if (m) taruh('nopol', m[1].replace('6', 'G') + ' ' + m[2] + ' ' + m[3], true);
    }
    /* driver: nama master unit paling mirip di teks */
    var best = null;
    (kon.unit || []).forEach(function (u) { if (!u.driver) return; var s = cariNama(t, u.driver); if (!best || s > best.s) best = { s: s, d: u.driver, l: String(u.lambung || '').replace(/\D/g, '') }; });
    if (best && best.s >= (best.d.length < 8 ? 0.8 : 0.55)) taruh('driver', best.d, best.s < 0.75); /* nama pendek (GOVAL, DODI) wajib lebih mirip */
    return h;
  }

  /* ---------- gabung hasil banyak varian 1 kertas: suara terbanyak per kolom ---------- */
  function gabung(daftar) {
    var suara = {}, out = {};
    daftar.forEach(function (x) { Object.keys(x.h || {}).forEach(function (k) {
      var v = x.h[k]; suara[k] = suara[k] || {}; var s = suara[k][v.v] = suara[k][v.v] || { n: 0, ragu: 0, sumber: [] };
      s.n += v.ragu ? 0.5 : 1; s.ragu += v.ragu ? 1 : 0; s.sumber.push(x.lapis);
    }); });
    Object.keys(suara).forEach(function (k) {
      var c = Object.keys(suara[k]).map(function (v) { return { v: v, s: suara[k][v] }; }).sort(function (a, b) { return b.s.n - a.s.n; });
      var tot = c.reduce(function (a, b) { return a + b.s.n; }, 0), top = c[0];
      var yakin = Math.min(1, (top.s.n / Math.max(tot, 1)) * Math.min(1, 0.45 + 0.2 * top.s.n));
      if (/\?/.test(top.v)) yakin = Math.min(yakin, 0.3);
      out[k] = { nilai: top.v, yakin: Math.round(yakin * 100) / 100, sumber: top.s.sumber[0] + (top.s.sumber.length > 1 ? ' +' + (top.s.sumber.length - 1) : ''), calon: c.slice(0, 3).map(function (x) { return x.v; }) };
    });
    return out;
  }

  /* ---------- cocokkan 3 kertas + master -> 1 baris DATABASE DO ---------- */
  function cocokkan(hasil, kon) {
    kon = kon || {}; var P = hasil.PSU || {}, I = hasil.ISP || {}, S = hasil.SBL || {}, r = {}, cat = [];
    function ambil(k, x, sumber) { if (x && x.nilai) r[k] = { nilai: x.nilai, yakin: x.yakin, sumber: sumber + ' ' + (x.sumber || '') }; }
    ambil('sbl', S.sbl, 'SBL'); ambil('tanggal', S.tanggal, 'SBL'); ambil('jam', S.jam, 'SBL'); ambil('bruto', S.bruto, 'SBL'); ambil('tara', S.tara, 'SBL'); ambil('netto', S.netto, 'SBL');
    ambil('isp', I.isp, 'ISP'); ambil('tglIsp', I.tglIsp, 'ISP'); ambil('jamIsp', I.jamIsp, 'ISP'); ambil('psu', P.psu, 'PSU');
    /* lambung: suara 3 kertas */
    var l = {}; [S, I, P].forEach(function (x, i) { if (x.lambung) { l[x.lambung.nilai] = (l[x.lambung.nilai] || 0) + x.lambung.yakin + (i < 2 ? 0.3 : 0); } });
    var lb = Object.keys(l).sort(function (a, b) { return l[b] - l[a]; })[0];
    if (lb) { var n = [S, I, P].filter(function (x) { return x.lambung && x.lambung.nilai === lb; }).length; r.lambung = { nilai: 'WHL ' + lb, yakin: Math.min(1, 0.5 + 0.25 * n), sumber: n + ' kertas sama' }; if (Object.keys(l).length > 1) cat.push('Lambung beda antar kertas: ' + Object.keys(l).join(' / ') + ' -> dipakai ' + lb + ' (suara terbanyak)'); }
    var u = lb ? (kon.unit || []).filter(function (x) { return String(x.lambung || '').replace(/\D/g, '') === lb; })[0] : null;
    if (u) { r.perusahaan = { nilai: u.per || '', yakin: 1, sumber: 'DATA UNIT DO' }; r.nopol = { nilai: u.nopol || '', yakin: u.nopol ? 1 : 0, sumber: 'DATA UNIT DO' }; }
    /* driver: master unit kalau teks mirip, kalau tidak = driver pengganti (ragu) */
    var d = [S.driver, I.driver].filter(Boolean).sort(function (a, b) { return b.yakin - a.yakin; })[0];
    if (u && u.driver && (!d || d.nilai === u.driver)) r.driver = { nilai: u.driver, yakin: d ? Math.max(0.8, d.yakin) : 0.65, sumber: d ? 'kertas = master unit' : 'master unit (nama di kertas tidak terbaca)' };
    else if (d) { r.driver = { nilai: d.nilai, yakin: Math.min(d.yakin, 0.5), sumber: 'kertas (beda dengan driver tetap unit, cek pengganti?)' }; }
    /* berat: bruto - tara = netto */
    var B = r.bruto && Number(r.bruto.nilai), T = r.tara && Number(r.tara.nilai), N = r.netto && Number(r.netto.nilai);
    var ok = function (x) { return x > 5000 && x < 90000; };
    if (B && T && N && B - T === N) { r.bruto.yakin = r.tara.yakin = r.netto.yakin = 1; }
    else if (B && T && N && [['tara', B - N], ['netto', B - T], ['bruto', T + N]].filter(function (x) { return ok(x[1]) && lev(String(r[x[0]].nilai), String(x[1])) <= 1; }).length > 1) {
      /* satu angka salah tapi bisa di tara ATAU netto ATAU bruto: pilih yang didukung calon OCR lain; kalau tetap seri -> manual */
      var opsi = [['tara', B - N], ['netto', B - T], ['bruto', T + N]].filter(function (x) { return ok(x[1]) && lev(String(r[x[0]].nilai), String(x[1])) <= 1; });
      var dukung = opsi.filter(function (x) { return (r[x[0]].calon || []).indexOf(String(x[1])) > -1; });
      if (dukung.length === 1) { var d = dukung[0], lamaD = r[d[0]].nilai; r[d[0]] = { nilai: String(d[1]), yakin: 0.9, sumber: 'calon OCR lain cocok timbangan (OCR ' + lamaD + ')' }; ['bruto', 'tara', 'netto'].forEach(function (k) { if (k !== d[0]) r[k].yakin = Math.max(r[k].yakin, 0.85); }); }
      else { opsi.forEach(function (x) { r[x[0]].yakin = Math.min(r[x[0]].yakin, 0.5); }); cat.push('Bruto - tara tidak sama dengan netto: cek ' + opsi.map(function (x) { return x[0]; }).join(' / ') + ' di kertas'); }
    }
    else if (B && N && ok(B - N) && B - N >= 9000 && B - N <= 26000 && (!T || lev(String(T), String(B - N)) <= 1)) { r.tara = { nilai: String(B - N), yakin: 0.9, sumber: 'dihitung bruto - netto' + (T ? ' (OCR ' + T + ')' : '') }; if (T) { r.bruto.yakin = Math.max(r.bruto.yakin, 0.85); r.netto.yakin = Math.max(r.netto.yakin, 0.85); } }
    else if (T && N && (!B || lev(String(B), String(T + N)) <= 1)) { r.bruto = { nilai: String(T + N), yakin: 0.9, sumber: 'dihitung tara + netto' + (B ? ' (OCR ' + B + ')' : '') }; }
    else if (B && T && (!N || lev(String(N), String(B - T)) <= 1)) { r.netto = { nilai: String(B - T), yakin: 0.85, sumber: 'dihitung bruto - tara' + (N ? ' (OCR ' + N + ')' : '') }; }
    else if (B || T || N) { ['bruto', 'tara', 'netto'].forEach(function (k) { if (r[k]) r[k].yakin = Math.min(r[k].yakin, 0.4); }); cat.push('Bruto - tara tidak sama dengan netto'); }
    if (r.netto) { var ton = Number(r.netto.nilai) / 1000; if (ton < 15 || ton > 60) { r.netto.yakin = Math.min(r.netto.yakin, 0.3); cat.push('Netto ' + ton + ' t di luar 15-60 t'); } }
    /* tanggal: tahun ditebak dari hari ini; ISP <= SBL <= ISP + 2 hari; tidak boleh lewat hari ini */
    var hari = function (s) { return s ? Math.round(Date.parse(s + 'T00:00:00Z') / 864e5) : NaN; };
    if (r.tanggal && kon.hariIni) { var sel = hari(kon.hariIni) - hari(r.tanggal.nilai); if (sel < 0 || sel > 10) { r.tanggal.yakin = Math.min(r.tanggal.yakin, 0.3); cat.push('Tanggal SBL ' + r.tanggal.nilai + ' jauh dari hari ini'); } }
    if (r.tanggal && r.tglIsp) { var g = hari(r.tanggal.nilai) - hari(r.tglIsp.nilai); if (g >= 0 && g <= 2) { r.tanggal.yakin = Math.max(r.tanggal.yakin, 0.85); r.tglIsp.yakin = Math.max(r.tglIsp.yakin, 0.85); } else { r.tglIsp.yakin = Math.min(r.tglIsp.yakin, 0.4); cat.push('Tanggal ISP ' + r.tglIsp.nilai + ' tidak cocok dengan SBL ' + r.tanggal.nilai); } }
    if (!r.tglIsp && P.tglMuat && r.tanggal) { var g2 = hari(r.tanggal.nilai) - hari(P.tglMuat.nilai); if (g2 >= 0 && g2 <= 2) r.tglIsp = { nilai: P.tglMuat.nilai, yakin: 0.6, sumber: 'PSU tulisan tangan' }; }
    /* data rekap / database (kon.cariDo: fungsi nomor -> baris DATABASE DO atau null) */
    if (kon.cariDo) {
      var kenal = (r.sbl && kon.cariDo('SBL', r.sbl.nilai)) || (r.psu && kon.cariDo('PSU', r.psu.nilai)) || (r.isp && !/\?/.test(r.isp.nilai) && kon.cariDo('ISP', r.isp.nilai));
      if (kenal) {
        r.dobel = { nilai: kenal.idDo || 'ADA', yakin: 1, sumber: 'DATABASE DO' };
        [['sbl', 'sbl'], ['isp', 'isp'], ['psu', 'psu'], ['tglIsp', 'tglIsp'], ['jamIsp', 'jamIsp'], ['tanggal', 'tanggal'], ['jam', 'jam'], ['netto', 'netto'], ['bruto', 'bruto'], ['tara', 'tara']].forEach(function (p) {
          var a = kenal[p[1]]; if (!a) return;
          if (!r[p[0]] || r[p[0]].yakin < AMBANG) r[p[0]] = { nilai: String(a), yakin: 0.95, sumber: 'DATABASE DO (rekap)' };
          else if (String(r[p[0]].nilai).replace(/\D/g, '') === String(a).replace(/\D/g, '')) r[p[0]].yakin = 1;
        });
      }
    }
    var WAJIB = ['sbl', 'tanggal', 'jam', 'lambung', 'driver', 'netto', 'bruto', 'tara', 'isp', 'psu', 'tglIsp', 'jamIsp'];
    var ragu = WAJIB.filter(function (k) { return !r[k] || !r[k].nilai || r[k].yakin < AMBANG; });
    return { kolom: r, ragu: ragu, catatan: cat };
  }

  var API = { deteksiJenis: deteksiJenis, parse: parse, gabung: gabung, cocokkan: cocokkan, mirip: mirip, AMBANG: AMBANG,
    LABEL: { sbl: 'No. Tiket Timbang (SBL)', tanggal: 'Tanggal (SBL)', jam: 'Jam (SBL)', lambung: 'No. Lambung', driver: 'Driver', bruto: 'Bruto (kg)', tara: 'Tara (kg)',
      netto: 'Netto (kg)', isp: 'No. Tiket Keluar (ISP)', psu: 'Kode PSU (No. DO)', tglIsp: 'Tgl Keluar ISP', jamIsp: 'Jam Keluar ISP', perusahaan: 'Perusahaan', nopol: 'No. Polisi' } };

  /* =================== bagian BROWSER (kanvas, OCR, barcode) =================== */
  if (typeof document !== 'undefined') {
    var TESS = null, TESS_URL = 'https:' + '/' + '/cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    function muat(src) { return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Mesin baca tulisan gagal dimuat (cek internet).')); }; document.head.appendChild(s); }); }
    function siapOcr() {
      if (TESS) return TESS;
      TESS = (typeof Tesseract === 'undefined' ? muat(TESS_URL) : Promise.resolve()).then(function () { return Tesseract.createWorker('eng'); })
        .then(function (w) { return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }).then(function () { return w; }); });
      TESS.catch(function () { TESS = null; }); /* app-dosubcon-12des */
      return TESS;
    }
    function gambar(file) { return new Promise(function (ok, gagal) { var u = URL.createObjectURL(file), i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { gagal(new Error('Foto tidak bisa dibuka.')); }; i.src = u; }); }
    function kanvas(src, opsi) {
      opsi = opsi || {}; var W = src.naturalWidth || src.width, H = src.naturalHeight || src.height, p = opsi.potong || [0, 0, 1, 1];
      var sx = W * p[0], sy = H * p[1], sw = W * (p[2] - p[0]), sh = H * (p[3] - p[1]), sk = (opsi.lebar || 1600) / Math.max(sw, sh);
      var w = Math.round(sw * sk), h = Math.round(sh * sk), deg = opsi.putar || 0, rot = deg === 90 || deg === 270;
      var c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      c.width = rot ? h : w; c.height = rot ? w : h; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(src, sx, sy, sw, sh, -w / 2, -h / 2, w, h); x.setTransform(1, 0, 0, 1, 0, 0);
      if (opsi.olah) olah(c, opsi.olah);
      return c;
    }
    /* olah piksel: 'kontras' (regang histogram), 'hitamputih' (ambang Otsu), 'tebal' (huruf pudar ditebalkan), 'latar' (bayangan / kertas lusuh diratakan) */
    function olah(c, cara) {
      var x = c.getContext('2d', { willReadFrequently: true }), im = x.getImageData(0, 0, c.width, c.height), d = im.data, n = c.width * c.height, g = new Float32Array(n), i;
      for (i = 0; i < n; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
      if (cara === 'latar' || cara === 'tebal') {
        var W = c.width, H = c.height, r = Math.max(8, Math.round(W / 60)), bg = new Float32Array(n), tmp = new Float32Array(n), y, xx;
        for (y = 0; y < H; y++) { var s = 0, k = 0; for (xx = -r; xx < W; xx++) { if (xx + r < W) { s += g[y * W + xx + r]; k++; } if (xx - r - 1 >= 0) { s -= g[y * W + xx - r - 1]; k--; } if (xx >= 0) tmp[y * W + xx] = s / k; } }
        for (xx = 0; xx < W; xx++) { var s2 = 0, k2 = 0; for (y = -r; y < H; y++) { if (y + r < H) { s2 += tmp[(y + r) * W + xx]; k2++; } if (y - r - 1 >= 0) { s2 -= tmp[(y - r - 1) * W + xx]; k2--; } if (y >= 0) bg[y * W + xx] = s2 / k2; } }
        for (i = 0; i < n; i++) g[i] = Math.max(0, Math.min(255, 255 - (bg[i] - g[i]) * 3));
        if (cara === 'tebal') { var t2 = new Float32Array(g); for (y = 1; y < H - 1; y++) for (xx = 1; xx < W - 1; xx++) { var j = y * W + xx; t2[j] = Math.min(g[j], g[j - 1], g[j + 1], g[j - W], g[j + W]); } g = t2; }
      }
      var lo = 255, hi = 0; for (i = 0; i < n; i += 7) { lo = Math.min(lo, g[i]); hi = Math.max(hi, g[i]); }
      var amb = 128;
      if (cara === 'hitamputih' || cara === 'tebal') { var hist = new Array(256).fill(0); for (i = 0; i < n; i++) hist[g[i] | 0]++; var sum = 0, sB = 0, wB = 0, mx = 0; for (i = 0; i < 256; i++) sum += i * hist[i]; for (i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; var wF = n - wB; if (!wF) break; sB += i * hist[i]; var mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > mx) { mx = v; amb = i; } } }
      for (i = 0; i < n; i++) { var o = cara === 'hitamputih' || cara === 'tebal' ? (g[i] > amb ? 255 : 0) : Math.max(0, Math.min(255, (g[i] - lo) * 255 / Math.max(1, hi - lo))); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = o; }
      x.putImageData(im, 0, 0);
    }
    function barcode(c) {
      if (typeof BarcodeDetector === 'undefined') return Promise.resolve([]);
      try { return new BarcodeDetector().detect(c).then(function (r) { return r.map(function (b) { return b.rawValue; }); }, function () { return []; }); } catch (e) { return Promise.resolve([]); }
    }
    function teksKe(c) { return siapOcr().then(function (w) { return w.recognize(c); }).then(function (r) { return r.data.text || ''; }); }
    function keDataUrl(c) { return c.toDataURL('image/jpeg', 0.85); }
    /** Baca SATU foto. opsi: { jenis (paksa PSU/ISP/SBL), kon, ocrServer: fn(dataUrl)->Promise<teks>, prog: fn(pesan) }
     *  -> Promise { jenis, kolom (hasil gabung), lapis: [daftar lapis yang dicoba], teks: [] } */
    function bacaFoto(file, opsi) {
      opsi = opsi || {}; var kon = opsi.kon || {}, prog = opsi.prog || function () {}, varian = [], lapis = [], jenis = opsi.jenis || '', img;
      /* cepat-muaratara-20des: opsi.ocrJanji = Promise teks OCR server yang SUDAH dikirim di belakang sejak foto diambil. Teks masuk sebagai lapis
         'OCR server' (bobot sama dengan lapis server lama); Tesseract di HP hanya jalan kalau hasil server belum cukup / gagal / lewat 25 dtk. */
      var ocrSelesai = !opsi.ocrJanji, ocrTunggu = null;
      if (opsi.ocrJanji) ocrTunggu = Promise.resolve(opsi.ocrJanji).then(function (t) { t = typeof t === 'string' ? t : (t && t.teks) || ''; ocrSelesai = true; if (!t) return; lapis.push('OCR server (awal)'); if (!jenis) jenis = deteksiJenis(t); varian.push({ lapis: 'OCR server', h: parse(jenis, t, kon), teks: t }, { lapis: 'OCR server', h: parse(jenis, t, kon) }); }, function () { ocrSelesai = true; });
      var PENTING = { SBL: ['sbl', 'tanggal', 'jam', 'lambung', 'netto'], ISP: ['isp', 'tglIsp', 'jamIsp', 'lambung'], PSU: ['psu'] };
      function cukup() { var g = gabung(varian), p = PENTING[jenis] || []; return jenis && p.every(function (k) { return g[k] && g[k].yakin >= 0.75; }); }
      function satu(nama, opsiKanvas) {
        if (cukup()) return Promise.resolve();
        prog('Membaca ' + (jenis || 'kertas') + ': ' + nama + '…'); lapis.push(nama);
        var c = kanvas(img, opsiKanvas);
        return teksKe(c).then(function (t) {
          if (!jenis) jenis = deteksiJenis(t);
          varian.push({ lapis: nama, h: parse(jenis, t, kon), teks: t });
        }, function () {});
      }
      return gambar(file).then(function (i) { img = i; prog('Mencari barcode…'); lapis.push('barcode');
        return Promise.all([barcode(kanvas(img, {})), barcode(kanvas(img, { olah: 'kontras', lebar: 1200 }))]).then(function (r) {
          [].concat(r[0], r[1]).forEach(function (b) { var t = bersih(b); if (/^ISP-?\d{6}$/.test(t)) { jenis = jenis || 'ISP'; varian.push({ lapis: 'barcode', h: { isp: { v: 'ISP-' + t.replace(/\D/g, '') } } }, { lapis: 'barcode', h: { isp: { v: 'ISP-' + t.replace(/\D/g, '') } } }); } });
        });
      })
        .then(function () { if (ocrSelesai || cukup()) return; prog('Menunggu hasil baca server ' + (jenis || '') + '…'); return Promise.race([ocrTunggu, new Promise(function (ok) { setTimeout(ok, 25000); })]); }) /* cepat-muaratara-20des */
        .then(function () { return satu('foto asli', {}); })
        .then(function () { return satu('kontras', { olah: 'kontras' }); })
        .then(function () { return satu('hitam-putih', { olah: 'hitamputih' }); })
        .then(function () { return satu('latar diratakan', { olah: 'latar' }); })
        .then(function () { return satu('huruf pudar ditebalkan', { olah: 'tebal', lebar: 1300 }); })
        .then(function () { return satu('kolom kanan diperbesar', { potong: [0.38, 0.15, 1, 0.8], olah: 'latar', lebar: 1800 }); })
        .then(function () { return satu('setengah atas', { potong: [0, 0, 1, 0.55], olah: 'kontras', lebar: 1800 }); })
        .then(function () { return satu('setengah bawah', { potong: [0, 0.45, 1, 1], olah: 'kontras', lebar: 1800 }); })
        .then(function () { if (varian.some(function (v) { return Object.keys(v.h).length > 2; })) return; return satu('putar 90', { putar: 90, olah: 'kontras' }).then(function () { return satu('putar 270', { putar: 270, olah: 'kontras' }); }).then(function () { return satu('putar 180', { putar: 180, olah: 'kontras' }); }); })
        .then(function () {
          if (cukup() || !opsi.ocrServer || opsi.ocrJanji) return; /* cepat-muaratara-20des: server sudah dimintai di awal */
          prog('Membaca lewat server (OCR Google)…'); lapis.push('OCR server');
          return opsi.ocrServer(keDataUrl(kanvas(img, { lebar: 2000 }))).then(function (t) { if (!jenis) jenis = deteksiJenis(t); varian.push({ lapis: 'OCR server', h: parse(jenis, t, kon), teks: t }, { lapis: 'OCR server', h: parse(jenis, t, kon) }); }, function () {});
        })
        .then(function () { return { jenis: jenis, kolom: gabung(varian), lapis: lapis, teks: varian.map(function (v) { return v.teks; }).filter(Boolean) }; });
    }
    /** Baca 3 foto { PSU: File, ISP: File, SBL: File } -> Promise hasil cocokkan() + hasil per kertas */
    function bacaTiga(file3, opsi) {
      opsi = opsi || {}; var per = {}, urut = ['SBL', 'ISP', 'PSU'], awal = {};
      urut.forEach(function (j) { if (!file3[j]) return; if (opsi.ocrJanji && opsi.ocrJanji[j]) awal[j] = opsi.ocrJanji[j]; else if (opsi.ocrAwal && opsi.ocrServer) { awal[j] = API.ocrAwal(file3[j], opsi.ocrServer); awal[j].catch(function () {}); } }); /* cepat-muaratara-20des */
      return urut.reduce(function (p, j) { return p.then(function () { if (!file3[j]) return; return bacaFoto(file3[j], { jenis: j, kon: opsi.kon, ocrServer: opsi.ocrServer, prog: opsi.prog, ocrJanji: awal[j] }).then(function (h) { per[j] = h; }); }); }, Promise.resolve())
        .then(function () { var c = cocokkan({ SBL: per.SBL && per.SBL.kolom, ISP: per.ISP && per.ISP.kolom, PSU: per.PSU && per.PSU.kolom }, opsi.kon); c.perKertas = per; return c; });
    }
    /* ---------- isido-baca-cepat-22des (Isi DO MURATARA; DO Subcon & GASPOL tidak memakai ini) ----------
     * bacaCepat(file, { jenis, kon, ocrServer, hidup }) -> { janji: Promise<{jenis, kolom, lapis, ms}>, batal() } : satu kertas, dipanggil begitu fotonya diambil.
     * Beda dengan bacaFoto: 2 pembaca jalan bersamaan, mulai dari potongan tempat nomornya, berhenti begitu semua kolom kertas itu yakin
     * (bacaFoto selalu menghabiskan 8 cara di SBL / ISP karena menunggu no. lambung yang tidak diminta di sini).
     * Aturan yakin nomor (SBL / ISP / PSU) DIPERKETAT: unggul minimal 2 suara dari bacaan lain, PSU 3 suara (angka 6 cap PSU sering terbaca 8). Kurang dari itu = dikosongkan, diketik admin. */
    var KOLAM = null, NOMOR = { sbl: 2, isp: 2, psu: 3 }, ATAS = [0, 0.15, 1, 0.62], KIRI = [0, 0, 0.65, 0.45];
    var URUT = {
      SBL: [['utuh kontras kecil', { olah: 'kontras', lebar: 1200 }], ['utuh', {}], ['utuh kontras', { olah: 'kontras' }], ['utuh latar', { olah: 'latar' }], ['utuh kontras besar', { olah: 'kontras', lebar: 2000 }]],
      ISP: [['atas', { potong: ATAS, lebar: 1600 }], ['atas kontras', { potong: ATAS, olah: 'kontras', lebar: 1300 }], ['utuh', {}], ['utuh kontras besar', { olah: 'kontras', lebar: 2000 }], ['utuh latar', { olah: 'latar' }]],
      PSU: [['kiri latar', { potong: KIRI, olah: 'latar', lebar: 1400 }], ['kiri besar', { potong: KIRI, lebar: 1900 }], ['kiri kontras', { potong: KIRI, olah: 'kontras', lebar: 1400 }], ['utuh', {}], ['utuh latar', { olah: 'latar' }]] };
    var PUTAR = [['putar 90', { putar: 90, olah: 'kontras' }], ['putar 270', { putar: 270, olah: 'kontras' }], ['putar 180', { putar: 180, olah: 'kontras' }]];
    function kolam() {
      if (KOLAM) return KOLAM; var hemat = (navigator.deviceMemory && navigator.deviceMemory < 3) || (navigator.hardwareConcurrency || 4) < 4, K = KOLAM = { maks: hemat ? 1 : 2, bebas: [], antre: [], mati: '' };
      var masuk = function (p) { K.bebas.push(p); giliran(); };
      siapOcr().then(function (p) { masuk(p); if (K.maks > 1) Tesseract.createWorker('eng').then(function (q) { return q.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }).then(function () { masuk(q); }); }).catch(function () { K.maks = 1; }); },
        function (e) { KOLAM = null; K.mati = (e && e.message) || 'gagal'; K.antre.splice(0).forEach(function (a) { a.ok(''); }); });
      return K;
    }
    function giliran() {
      var K = KOLAM; if (!K) return; while (K.bebas.length && K.antre.length) { (function (a, p) {
        var usai = function (t) { a.ok(t || ''); K.bebas.push(p); giliran(); }, c = null; if (!a.perlu()) return usai('');
        try { c = a.gambar(); } catch (e) { return usai(''); } p.recognize(c).then(function (r) { usai(r.data.text); }, function () { usai(''); });
      })(K.antre.shift(), K.bebas.shift()); }
    }
    function antreBaca(gambarKan, perlu) { return new Promise(function (ok) { var K = kolam(); if (K.mati) return ok(''); K.antre.push({ gambar: gambarKan, perlu: perlu, ok: ok }); giliran(); }); }
    function hitungSuara(varian) { var S = {}; varian.forEach(function (x) { Object.keys(x.h || {}).forEach(function (k) { var v = x.h[k]; (S[k] = S[k] || {})[v.v] = (S[k][v.v] || 0) + (v.ragu ? 0.5 : 1); }); }); return S; }
    function unggul(S, k) { var c = Object.keys(S[k] || {}).map(function (v) { return [v, S[k][v]]; }).sort(function (a, b) { return b[1] - a[1]; }); return { v: c[0] ? c[0][0] : '', n: c[0] ? c[0][1] : 0, beda: c[0] ? c[0][1] - (c[1] ? c[1][1] : 0) : 0 }; }
    /* cap PSU: angka 6 terbaca 8 berulang kali di pembaca HP -> kode ber-angka 8 hanya dipakai kalau pembaca server membaca sama */
    function psuRawan(v, varian) { return /8/.test(v) && !varian.some(function (x) { return x.lapis === 'OCR server' && x.h.psu && x.h.psu.v === v; }); }
    function sudahCukup(jenis, varian, nLapis) {
      var S = hitungSuara(varian), nomor = function (k) { return unggul(S, k).beda >= NOMOR[k]; }, jam = function (k) { var u = unggul(S, k); return u.beda >= 2 || (nLapis >= 3 && u.n >= 1 && u.beda >= 1); }, tgl = function (k) { return unggul(S, k).beda >= 1; };
      if (jenis === 'PSU') return nomor('psu') && !psuRawan(unggul(S, 'psu').v, varian); if (jenis === 'ISP') return nomor('isp') && tgl('tglIsp') && jam('jamIsp');
      var b = Number(unggul(S, 'bruto').v), t = Number(unggul(S, 'tara').v), n = Number(unggul(S, 'netto').v); return nomor('sbl') && tgl('tanggal') && jam('jam') && b > 0 && t > 0 && b - t === n;
    }
    function bacaCepat(file, opsi) {
      var jenis = opsi.jenis, kon = opsi.kon || {}, varian = [], lapis = [], batal = false, beres = false, t0 = Date.now(), selesai, L = URUT[jenis].slice(), no = 0, jalan = 0, nLapis = 0, server = opsi.ocrServer ? 'jalan' : 'tidak';
      var hidup = function () { return !batal && !beres && (!opsi.hidup || opsi.hidup()); };
      var janji = new Promise(function (ok) { selesai = ok; }), tamat = function () {
        if (beres) return; beres = true; clearTimeout(batas); var g = gabung(varian), S = hitungSuara(varian);
        Object.keys(NOMOR).forEach(function (k) { if (!g[k]) return; var u = unggul(S, k); g[k].nilai = u.v; g[k].yakin = u.beda >= NOMOR[k] ? Math.max(0.9, g[k].yakin) : Math.min(0.4, g[k].yakin); });
        if (g.psu && psuRawan(g.psu.nilai, varian)) g.psu.yakin = Math.min(0.4, g.psu.yakin);
        selesai({ jenis: jenis, kolom: g, lapis: lapis, ms: Date.now() - t0, batal: batal });
      }, batas = setTimeout(tamat, 60000), img = null;
      function periksa() { if (!hidup()) return tamat(); if (sudahCukup(jenis, varian, nLapis)) return tamat(); maju(); }
      function maju() {
        if (!img) return; if (no >= L.length && !jalan && L.length === URUT[jenis].length && !varian.some(function (v) { return Object.keys(v.h).length > 0; })) L = L.concat(PUTAR); /* tidak ada yang terbaca = mungkin foto rebah */
        while (hidup() && jalan < 2 && no < L.length) satu(L[no++]);
        if (!jalan && no >= L.length && server !== 'jalan') tamat();
      }
      function satu(x) { jalan++; antreBaca(function () { return kanvas(img, x[1]); }, hidup).then(function (t) { jalan--; if (beres) return; nLapis++; lapis.push(x[0]); if (t) varian.push({ lapis: x[0], h: parse(jenis, t, kon) }); periksa(); }); }
      if (opsi.ocrServer) API.ocrAwal(file, opsi.ocrServer).then(function (t) { return t || ''; }, function () { return ''; }).then(function (t) { server = 'usai'; if (beres) return; if (t) { lapis.push('server'); varian.push({ lapis: 'OCR server', h: parse(jenis, t, kon) }, { lapis: 'OCR server', h: parse(jenis, t, kon) }); } periksa(); });
      gambar(file).then(function (i) {
        img = i; maju(); if (jenis !== 'ISP') return;
        barcode(kanvas(img, {})).then(function (r) { if (beres) return; r.forEach(function (b) { var t = bersih(b), h = { isp: { v: 'ISP-' + t.replace(/\D/g, '') } }; if (/^ISP-?\d{6}$/.test(t)) { lapis.push('barcode'); varian.push({ lapis: 'barcode', h: h }, { lapis: 'barcode', h: h }, { lapis: 'barcode', h: h }); } }); periksa(); });
      }, tamat);
      return { janji: janji, batal: function () { batal = true; tamat(); } };
    }
    API.bacaCepat = bacaCepat; API.siapkan = function () { kolam(); };
    API.bacaFoto = bacaFoto; API.bacaTiga = bacaTiga; API.kanvas = kanvas; API.keDataUrl = keDataUrl;
    /** cepat-muaratara-20des: foto -> JPEG 1600 px 0,8 (sama dengan kecilkan) -> kirim(dataUrl) ke OCR server. Hasil = apa pun yang dikembalikan kirim. */
    API.ocrAwal = function (file, kirim) { return gambar(file).then(function (i) { return kirim(kanvas(i, { lebar: 1600 }).toDataURL('image/jpeg', 0.8)); }); };
    /** Kecilkan foto untuk dikirim ke server (maks 1600 px, JPEG 0,8) */
    API.kecilkan = function (file) { return gambar(file).then(function (i) { return kanvas(i, { lebar: 1600 }).toDataURL('image/jpeg', 0.8); }); };
  }
  akar.ScanDoMtb = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : this);

