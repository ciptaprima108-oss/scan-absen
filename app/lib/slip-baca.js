/* WHL App — PEMBACA FILE SLIP GAJI .xlsx (slip-gaji-staf-24des, Vanesa 24 Des 2026). Tanpa CDN, tanpa layanan luar: file dibaca di HP / laptop Pak Fanza saja.
 *   WHL_SLIPBACA.buka(Uint8Array) -> Promise {lembar:[{nama, sembunyi, sel:[[{t, n, u, e}]], barisMati, kolomMati, gabung}]}   t = teks PERSIS seperti tampil di Excel, n = angka mentah (untuk cek jumlah saja)
 *   WHL_SLIPBACA.susun(lembar)    -> {bentuk:'tabel'|'perorang'|null, kolom:[{i, label, jenis, yakin, contoh}], orang:[...], lewat:[...]}
 *   WHL_SLIPBACA.slipTabel(bacaan, orang) -> {baris:[{j, l, t, n}], rusak} ; cekJumlah(baris) -> peringatan ; pasangkan(barisFile, karyawan) -> pasangan
 *   bentuk 'ganda' = satu lembar berisi lebih dari satu orang -> ditolak
 * Angka TIDAK dihitung ulang. Yang tidak yakin ditandai supaya dipilih orang, tidak ditebak.
 */
(function (G) {
  'use strict';
  /* ---------- zip ---------- */
  function galat(p) { var e = new Error(p); e.jelas = true; return e; }
  function urai(u) { /* inflate (RFC 1951) kecil, supaya jalan juga di HP yang belum punya DecompressionStream */
    var o = new Uint8Array(Math.max(1024, u.length * 5)), n = 0, p = 0, b = 0, k = 0;
    function lega(x) { if (n + x > 80e6) throw galat('File terlalu besar.'); if (n + x > o.length) { var q = new Uint8Array(Math.max(o.length * 2, n + x)); q.set(o); o = q; } }
    function bit(x) { while (k < x) { if (p >= u.length) throw galat('File rusak atau belum selesai diunduh.'); b |= u[p++] << k; k += 8; } var r = b & ((1 << x) - 1); b >>>= x; k -= x; return r; }
    function pohon(L) { var c = new Uint16Array(16), s = new Uint16Array(L.length), o1 = new Uint16Array(16), i; for (i = 0; i < L.length; i++) c[L[i]]++; c[0] = 0; for (i = 1; i < 16; i++) o1[i] = o1[i - 1] + c[i - 1]; for (i = 0; i < L.length; i++) if (L[i]) s[o1[L[i]]++] = i; return { c: c, s: s }; }
    function simbol(T) { var kode = 0, awal = 0, idx = 0; for (var i = 1; i < 16; i++) { kode |= bit(1); var c = T.c[i]; if (kode - c < awal) return T.s[idx + kode - awal]; idx += c; awal = (awal + c) << 1; kode <<= 1; } throw galat('File rusak.'); }
    var LD = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    var JD = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], JE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], UR = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    for (var akhir = 0; !akhir;) {
      akhir = bit(1); var jns = bit(2), P1, P2, i;
      if (jns === 0) { b = k = 0; var L = u[p] | (u[p + 1] << 8); p += 4; if (p + L > u.length) throw galat('File rusak atau belum selesai diunduh.'); lega(L); o.set(u.subarray(p, p + L), n); n += L; p += L; continue; }
      if (jns === 3) throw galat('File rusak.');
      if (jns === 1) { var a = new Uint8Array(288); for (i = 0; i < 288; i++) a[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; P1 = pohon(a); a = new Uint8Array(30); for (i = 0; i < 30; i++) a[i] = 5; P2 = pohon(a); }
      else { var hl = bit(5) + 257, hd = bit(5) + 1, hc = bit(4) + 4, cl = new Uint8Array(19); for (i = 0; i < hc; i++) cl[UR[i]] = bit(3); var PC = pohon(cl), B = new Uint8Array(hl + hd); for (i = 0; i < hl + hd;) { var s = simbol(PC); if (s < 16) { B[i++] = s; continue; } var pr = s === 16 ? B[i - 1] : 0, r = s === 16 ? 3 + bit(2) : s === 17 ? 3 + bit(3) : 11 + bit(7); while (r-- && i < hl + hd) B[i++] = pr; } P1 = pohon(B.subarray(0, hl)); P2 = pohon(B.subarray(hl)); }
      for (;;) { var y = simbol(P1); if (y < 256) { lega(1); o[n++] = y; continue; } if (y === 256) break; y -= 257; var pj = LD[y] + bit(LE[y]), d = simbol(P2), jr = JD[d] + bit(JE[d]); if (jr > n) throw galat('File rusak.'); lega(pj); while (pj--) { o[n] = o[n - jr]; n++; } }
    }
    return o.subarray(0, n);
  }
  function zip(u) {
    var v = new DataView(u.buffer, u.byteOffset, u.byteLength), i = u.length - 22, isi = {}; while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw galat('File ini bukan Excel .xlsx yang utuh.');
    var n = v.getUint16(i + 10, true), p = v.getUint32(i + 16, true), T = new TextDecoder('utf-8');
    for (var k = 0; k < n; k++) { if (v.getUint32(p, true) !== 0x02014b50) throw galat('File rusak.'); var m = v.getUint16(p + 10, true), pj = v.getUint32(p + 20, true), nn = v.getUint16(p + 28, true), nx = v.getUint16(p + 30, true), nk = v.getUint16(p + 32, true), lk = v.getUint32(p + 42, true), nm = T.decode(u.subarray(p + 46, p + 46 + nn)); isi[nm] = { m: m, pj: pj, lk: lk }; p += 46 + nn + nx + nk; }
    return function (nm) { var f = isi[nm]; if (!f) return null; var a = f.lk + 30 + v.getUint16(f.lk + 26, true) + v.getUint16(f.lk + 28, true), d = u.subarray(a, a + f.pj); return T.decode(f.m === 8 ? urai(d) : d); };
  }
  /* ---------- xml ---------- */
  function huruf(s) { return s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, function (a, k) { return k.charAt(0) === '#' ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[k.toLowerCase()]; }).replace(/_x([0-9A-F]{4})_/g, function (a, h) { return String.fromCharCode(parseInt(h, 16)); }); }
  function atr(s, k) { var m = s.match(new RegExp('(?:^|\\s)' + k + '="([^"]*)"')); return m ? huruf(m[1]) : null; }
  function tiap(x, tag, f) { var r = new RegExp('<(?:\\w+:)?' + tag + '(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?' + tag + '>)', 'g'), m; while ((m = r.exec(x))) f(m[1] || '', m[2] || ''); }
  function teksT(x) { var s = ''; tiap(x.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't', function (a, i) { s += huruf(i); }); return s; }
  /* ---------- angka -> teks seperti di Excel (pemisah Indonesia) ---------- */
  var BAWAAN = { 0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 14: 'dd/mm/yyyy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm', 19: 'h:mm:ss', 20: 'h:mm', 21: 'h:mm:ss', 22: 'dd/mm/yyyy h:mm', 37: '#,##0;(#,##0)', 38: '#,##0;(#,##0)', 39: '#,##0.00;(#,##0.00)', 40: '#,##0.00;(#,##0.00)', 41: '#,##0;(#,##0);"-"', 42: '"Rp"#,##0;("Rp"#,##0);"-"', 43: '#,##0.00;(#,##0.00);"-"', 44: '"Rp"#,##0.00;("Rp"#,##0.00);"-"', 49: '@' };
  var BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function titik(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function bulat(n, d) { var x = Math.abs(n), s = Number(Math.round(Number(x + 'e' + d)) + 'e-' + d); return (isFinite(s) ? s : x).toFixed(d); } /* Excel membulatkan 0,5 menjauhi nol */
  function polosFmt(f) { return f.replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"/g, '').replace(/\\./g, '').replace(/_./g, '').replace(/\*./g, ''); }
  function format(n, f, d1904) {
    f = f || 'General'; if (f === '@') f = 'General'; var P = f.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/), neg = n < 0;
    if (/^\s*(\[[^\]]*\])*\s*general/i.test(P[0])) { var a = Math.abs(n), g = a >= 1e11 || a === 0 ? String(Math.round(a)) : String(Number(a.toPrecision(11))); if (/e/.test(g)) g = a.toFixed(10).replace(/\.?0+$/, ''); return (neg ? '-' : '') + g.replace('.', ','); }
    if (/[ymdhs]/i.test(polosFmt(P[0])) && !/[0#]/.test(polosFmt(P[0]))) { var t = new Date(Math.round((n - (d1904 ? 24107 : 25569)) * 86400) * 1000), pf = polosFmt(P[0]), h2 = function (x) { return ('0' + x).slice(-2); }, tg = t.getUTCDate() + ' ' + BL[t.getUTCMonth()] + ' ' + t.getUTCFullYear(), jm = h2(t.getUTCHours()) + '.' + h2(t.getUTCMinutes()); return /[yd]/i.test(pf) ? (/d/i.test(pf) ? tg : BL[t.getUTCMonth()] + ' ' + t.getUTCFullYear()) + (/h/i.test(pf) ? ' ' + jm : '') : /\[h+\]/i.test(P[0]) ? Math.floor(n * 24 + 1e-9) + '.' + h2(t.getUTCMinutes()) : jm; }
    var pilih = neg && P.length > 1 ? P[1] : n === 0 && P.length > 2 ? P[2] : P[0], tanda = neg && P.length < 2 ? '-' : '', pp = polosFmt(pilih), kata = function (s) { return s.replace(/\[\$([^\]\-]*)[^\]]*\]/g, '$1').replace(/\[[^\]]*\]/g, '').replace(/"([^"]*)"/g, '$1').replace(/\\(.)/g, '$1').replace(/_./g, '').replace(/\*./g, ' ').replace(/\?/g, ''); };
    if (!/[0#?]/.test(pp)) return kata(pilih).trim();
    if (/[0#]\s+\?+\/|E[+-]/i.test(pp)) return format(n, 'General');
    var m = pilih.replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g, function (x) { return new Array(x.length + 1).join('\u0001'); }), i0 = m.search(/[0#?]/), i1 = m.length - 1; while (!/[0#?]/.test(m.charAt(i1))) i1--;
    var pola = m.slice(i0, i1 + 1), ekor = (m.slice(i1 + 1).match(/^,+/) || [''])[0].length, x = Math.abs(n) * (/%/.test(pp) ? 100 : 1) / Math.pow(1000, ekor), ds = (pola.split('.')[1] || '').replace(/[^0#?]/g, ''), s = bulat(x, Math.min(ds.length, 10)), q = s.split('.'), wajib = (pola.split('.')[0].match(/0/g) || []).length;
    while (q[0].length < wajib) q[0] = '0' + q[0]; if (!wajib && q[0] === '0' && !q[1]) q[0] = ''; if (/,/.test(pola.split('.')[0])) q[0] = titik(q[0]); if (q[1]) { var min = ds.replace(/[#?]+$/, '').length; while (q[1].length > min && /0$/.test(q[1])) q[1] = q[1].slice(0, -1); }
    var hasil = q[0] + (q[1] ? ',' + q[1] : ''); if (tanda && !/[1-9]/.test(hasil)) tanda = '';
    return (tanda + kata(pilih.slice(0, i0)) + hasil + kata(pilih.slice(i1 + 1 + ekor))).replace(/\s+/g, ' ').trim();
  }
  /** teks "Rp 4.470.000" / "(1,000.50)" -> angka; bukan angka = null */
  function keAngka(t) {
    var s = String(t == null ? '' : t).replace(/\u00a0/g, ' ').trim(), neg = /^\(.*\)$/.test(s) || /^-|^rp\.?\s*-|-$/i.test(s); s = s.replace(/^\(|\)$/g, '').replace(/^-/, '').replace(/^(rp|idr)\.?\s*/i, '').replace(/^-|-$/g, '').replace(/\s/g, '').replace(/,-$|,\u2013$/, '');
    if (!/^\d[\d.,]*$/.test(s)) return null;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); else if (/^\d+,\d+$/.test(s)) s = s.replace(',', '.'); else if (!/^\d+(\.\d+)?$/.test(s)) return null;
    return neg ? -Number(s) : Number(s);
  }
  /* ---------- buku kerja ---------- */
  function kol(r) { var n = 0; for (var i = 0; i < r.length; i++) { var c = r.charCodeAt(i) - 64; if (c < 1 || c > 26) break; n = n * 26 + c; } return n - 1; }
  function baca(u) {
    if (u.length > 15e6) throw galat('File terlalu besar (maks 15 MB).');
    if (u[0] === 0xD0 && u[1] === 0xCF) throw galat('File ini Excel lama (.xls) atau diberi kata sandi. Buka di Excel, hapus sandinya, lalu Simpan sebagai .xlsx.');
    if (u[0] !== 0x50 || u[1] !== 0x4B) throw galat('File ini bukan Excel .xlsx.');
    var f = zip(u), wb = f('xl/workbook.xml'); if (!wb) throw galat('File ini bukan Excel .xlsx.');
    var rel = {}; tiap(f('xl/_rels/workbook.xml.rels') || '', 'Relationship', function (a) { rel[atr(a, 'Id')] = atr(a, 'Target'); });
    var SS = []; tiap(f('xl/sharedStrings.xml') || '', 'si', function (a, i) { SS.push(teksT(i)); });
    var st = f('xl/styles.xml') || '', nf = {}, XF = []; tiap(st, 'numFmt', function (a) { nf[atr(a, 'numFmtId')] = atr(a, 'formatCode'); }); tiap((st.match(/<(?:\w+:)?cellXfs[\s\S]*?<\/(?:\w+:)?cellXfs>/) || [''])[0], 'xf', function (a) { var k = atr(a, 'numFmtId') || 0; XF.push(nf[k] || BAWAAN[k] || 'General'); });
    var d1904 = /date1904="(1|true)"/.test(wb), L = [];
    tiap(wb, 'sheet', function (a) {
      var t = rel[atr(a, 'r:id')] || '', x = f(t.charAt(0) === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '')); if (!x || !/<(?:\w+:)?sheetData/.test(x)) return;
      var o = { nama: atr(a, 'name') || '', sembunyi: /hidden/i.test(atr(a, 'state') || ''), sel: [], barisMati: {}, kolomMati: {}, gabung: [], rumusKosong: 0 }, rr = -1;
      tiap((x.match(/<(?:\w+:)?cols>[\s\S]*?<\/(?:\w+:)?cols>/) || [''])[0], 'col', function (c) { if (/^(1|true)$/.test(atr(c, 'hidden') || '') || atr(c, 'width') === '0') for (var i = +atr(c, 'min') - 1; i < Math.min(+atr(c, 'max'), 400); i++) o.kolomMati[i] = 1; });
      tiap(x, 'mergeCell', function (c) { var m = (atr(c, 'ref') || '').match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/); if (m) o.gabung.push([+m[2] - 1, kol(m[1]), +m[4] - 1, kol(m[3])]); });
      tiap((x.match(/<(?:\w+:)?sheetData[\s\S]*<\/(?:\w+:)?sheetData>/) || [''])[0], 'row', function (ra, ri) {
        rr = atr(ra, 'r') ? +atr(ra, 'r') - 1 : rr + 1; if (rr > 5000) return; if (/^(1|true)$/.test(atr(ra, 'hidden') || '')) o.barisMati[rr] = 1; var B = o.sel[rr] = [], cc = -1;
        tiap(ri, 'c', function (ca, ci) {
          cc = atr(ca, 'r') ? kol(atr(ca, 'r')) : cc + 1; if (cc > 400) return; var tp = atr(ca, 't') || 'n', vm = ci.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/), v = vm ? huruf(vm[1]) : '', s = { t: '', n: null };
          if (tp === 'inlineStr') s.t = teksT(ci); else if (tp === 's') s.t = SS[+v] || ''; else if (tp === 'str') s.t = v; else if (tp === 'e') { s.t = v; s.e = 1; } else if (tp === 'b') s.t = v === '1' ? 'Ya' : 'Tidak'; else if (tp === 'd') s.t = v.slice(0, 10);
          else if (v !== '') { s.n = Number(v); s.f = XF[+(atr(ca, 's') || 0)] || 'General'; s.t = format(s.n, s.f, d1904); s.u = /^\s*general/i.test(s.f) || s.f === '@'; s.w = /[ymdhs]/i.test(polosFmt(s.f)) && !/[0#]/.test(polosFmt(s.f)) && !s.u; } else if (/<(?:\w+:)?f[\s>]/.test(ci)) { s.kosongRumus = 1; o.rumusKosong++; }
          s.t = s.t.replace(/\s+/g, ' ').trim(); if (s.n == null && s.t && !s.e) { var g = keAngka(s.t); if (g != null) { s.n = g; s.teks = 1; } } if (s.t || s.kosongRumus) B[cc] = s;
        });
      });
      for (var i = 0; i < o.sel.length; i++) if (!o.sel[i]) o.sel[i] = [];
      L.push(o);
    });
    if (!L.length) throw galat('Tidak ada lembar yang bisa dibaca di file ini.');
    return { lembar: L };
  }

  /* ---------- mengenali kolom ---------- */
  function N(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim(); }
  var R_NAMA = /^(nama|nama (karyawan|lengkap|pegawai|staf|staff|pekerja|driver|crew|kru|penerima)( .*)?|employee name|name|karyawan|driver|pegawai)$/, R_ID = /^(id|id (karyawan|kartu|card|pegawai|staf|staff|driver|whl)|employee id|emp id|nrp|nip|no (id|nrp|nip|kartu|karyawan|induk)( .*)?|nomor (kartu|induk)( .*)?|nik karyawan|kode karyawan)$/, R_JAB = /^(jabatan|posisi|position|job title|jabatan .*)$/;
  var R_POT = /potong|bpjs|jamsostek|\bjht\b|\bjp\b|\bjkk\b|\bjkm\b|\bjkn\b|pph|pajak|kasbon|kas bon|pinjam|cicil|angsur|denda|hutang|utang|alpa|alpha|mangkir|deduction|koperasi|iuran|voucher|retur/, R_DAPAT = /gaji|gapok|upah|tunj|lembur|overtime|insentif|bonus|premi|uang|makan|transport|thr|rapel|komisi|ritase|allowance|salary|kompensasi|pendapatan|penghasilan|penerimaan|fee|honor|kehadiran|shift/;
  var R_TOTAL = /^(total )?(gaji|upah|pendapatan|penghasilan|jumlah)? ?(yang )?(di)?(terima|bersih|dibayar|dibayarkan|transfer)( .*)?$|take ?home|\bthp\b|\bnett?o?\b|gaji bersih|total (gaji|dibayar|transfer|bayar|diterima)|jumlah (diterima|dibayar|transfer)|sisa gaji|grand total/, R_SUB = /^(sub ?)?(total|jumlah|jml)\b|\btotal$|gaji kotor|\bbruto\b|\bgross\b/, R_INFO = /^(status|tanggal|tgl|masa|periode|bulan|divisi|bagian|dept|departemen|lokasi|site|keterangan|ket|catatan|npwp|unit|lambung|grade|gol|golongan|ptkp)\b|\b(hari|jam|hk|rit|ritase|menit|x|%)$|^(hari|jam|hk|jml|jumlah|total) (kerja|hadir|hari|jam|masuk|off|rit|lembur|sakit|izin|cuti|alpa)|bank|rek|account/, R_KTP = /ktp|^nik$|no ?hp|telp|telepon|email|alamat|kartu keluarga|^no kk|lahir/;
  function jenisKolom(label, grup, sel) {
    var l = N(label), g = N(grup), isi = sel.filter(function (s) { return s && s.t && !s.e; }), ang = isi.filter(function (s) { return s.n != null && !s.w; }).length, uang = isi.length > 0 && ang / isi.length >= 0.6;
    if (!l && !g) return { j: 'sembunyi', y: !isi.length }; if (/^(no|no urut|nomor|nomer|#|num)$/.test(l)) return { j: 'sembunyi', y: true };
    if (/tanda tangan|^ttd|paraf/.test(l)) return { j: 'sembunyi', y: true }; if (/bank|rek|account/.test(l)) return { j: 'info', y: true }; if (R_KTP.test(l)) return { j: 'sembunyi', y: true };
    if (R_INFO.test(l) && !/uang|tunj|premi|insentif|potong|gaji|upah|nominal|rp/.test(l)) return { j: 'info', y: true };
    if (!uang) return { j: 'info', y: !isi.length || !/potong|gaji|tunj|total/.test(l) };
    if (R_TOTAL.test(l) && !/potong|kotor|bruto|pokok/.test(l)) return { j: 'total', y: true }; if (R_SUB.test(l)) return { j: 'subtotal', y: /potong|pendapatan|penghasilan|penerimaan|tunj|kotor|bruto|gross/.test(l + ' ' + g) };
    if (/potong|deduct|pengurang/.test(g)) return { j: 'potongan', y: true }; if (/pendapatan|penghasilan|penerimaan|tunj|earning|tambah/.test(g)) return { j: 'pendapatan', y: true };
    if (R_POT.test(l)) return { j: 'potongan', y: !/perusahaan|tunj|pengembalian/.test(l) }; if (R_DAPAT.test(l)) return { j: 'pendapatan', y: true };
    return { j: 'pendapatan', y: false };
  }
  function gabungDi(L, r, c) { for (var i = 0; i < L.gabung.length; i++) { var g = L.gabung[i]; if (r >= g[0] && r <= g[2] && c >= g[1] && c <= g[3]) return g; } return null; }
  function selG(L, r, c) { var g = gabungDi(L, r, c); return g ? (L.sel[g[0]] || [])[g[1]] : (L.sel[r] || [])[c]; }
  function T(s) { return s && s.t ? s.t : ''; }
  function kepala(L) { /* baris judul = baris (40 teratas) yang punya sel Nama / ID dan paling banyak judul */
    var B = null; for (var r = 0; r < Math.min(L.sel.length, 40); r++) { var S = L.sel[r], nm = 0, id = 0, jml = 0; if (S.some(function (s) { return s && (/:\s*$/.test(s.t) || /^whl[-\s]?d?[-\s]?\d/i.test(s.t)); })) continue; /* 'Nama : BUDI' = slip per orang, bukan judul tabel */ for (var c = 0; c < S.length; c++) { var t = N(T(S[c])); if (!t || (S[c].n != null)) continue; jml++; if (R_NAMA.test(t)) nm = 1; else if (R_ID.test(t)) id = 1; } if ((nm || id) && jml >= 3 && (!B || nm * 5 + id * 3 + jml * 0.1 > B.s)) B = { r: r, s: nm * 5 + id * 3 + jml * 0.1 }; } return B ? B.r : -1;
  }
  function susunTabel(L, r0) {
    var lebar = 0, i, c; L.sel.forEach(function (S) { if (S.length > lebar) lebar = S.length; });
    var bawah = L.sel[r0 + 1] || [], cn = -1; for (c = 0; c < lebar; c++) if (R_NAMA.test(N(T(L.sel[r0][c]))) || (cn < 0 && R_ID.test(N(T(L.sel[r0][c]))))) { cn = c; if (R_NAMA.test(N(T(L.sel[r0][c])))) break; }
    var tb = bawah.filter(function (s) { return s && s.t; }), dua = tb.length > 0 && !tb.some(function (s) { return s.n != null; }) && cn >= 0 && (!bawah[cn] || !bawah[cn].t); /* judul 2 baris: di bawah kolom Nama kosong, isinya teks semua */
    var akhirK = dua ? r0 + 1 : r0, K = [];
    for (c = 0; c < lebar; c++) {
      var a = T(selG(L, r0, c)), b = dua ? T(bawah[c]) : '', g = ''; if (dua) { if (b && a !== b) { g = a; if (!a) for (i = c - 1; i >= 0; i--) { if (T(L.sel[r0][i])) { if (T(bawah[i])) g = T(L.sel[r0][i]); break; } } } else b = ''; } else { var ga = gabungDi(L, r0 - 1, c); if (ga && ga[3] > ga[1] && ga[3] - ga[1] < lebar - 2) g = T((L.sel[ga[0]] || [])[ga[1]]); else if (!ga) g = ''; }
      var label = b || (dua && a && gabungDi(L, r0, c) && gabungDi(L, r0, c)[1] !== c ? '' : a), sel = []; for (i = akhirK + 1; i < L.sel.length; i++) sel.push((L.sel[i] || [])[c]);
      if (!label && !sel.some(function (s) { return s && s.t; })) continue; K.push({ i: c, label: label, grup: g, sel: sel });
    }
    var pakai = { nama: 0, id: 0, jabatan: 0 };
    K.forEach(function (k) {
      var l = N(k.label), x = R_NAMA.test(l) ? { j: 'nama', y: true } : R_ID.test(l) ? { j: 'id', y: true } : R_JAB.test(l) ? { j: 'jabatan', y: true } : l === 'nik' && k.sel.some(function (s) { return /^whl/i.test(T(s)); }) ? { j: 'id', y: true } : jenisKolom(k.label, k.grup, k.sel);
      if (pakai[x.j] === 1) x = { j: 'info', y: false }; else if (pakai[x.j] === 0) pakai[x.j] = 1; if (L.kolomMati[k.i] && !/^(nama|id)$/.test(x.j)) x = { j: 'sembunyi', y: true, mati: 1 };
      k.jenis = x.j; k.yakin = x.y; k.mati = !!L.kolomMati[k.i]; var cs = k.sel.filter(function (s) { return s && s.t; })[0]; k.contoh = cs ? cs.t : ''; k.tanpaJudul = !k.label; if (!k.label) k.label = 'Kolom ' + huruf26(k.i);
      delete k.sel;
    });
    /* judul kembar -> ditambah nama kelompoknya supaya jelas */
    var hit = {}; K.forEach(function (k) { hit[k.label] = (hit[k.label] || 0) + 1; }); K.forEach(function (k) { if (hit[k.label] > 1 && k.grup) k.label = k.label + ' (' + k.grup + ')'; });
    return { bentuk: 'tabel', lembar: L, kolom: K, mulai: akhirK + 1, judul: L.sel.slice(0, r0).map(function (S) { return S.map(T).join(' '); }).join(' ') };
  }
  function huruf26(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function kolomJenis(B, j) { return B.kolom.filter(function (k) { return k.jenis === j; })[0] || null; }
  /** baris orang dari tabel, memakai jenis kolom TERBARU (boleh diubah di layar Cocokkan kolom) */
  function orangTabel(B) {
    var kn = kolomJenis(B, 'nama'), ki = kolomJenis(B, 'id'), kj = kolomJenis(B, 'jabatan'), KU = B.kolom.filter(function (k) { return /^(pendapatan|potongan|subtotal|total)$/.test(k.jenis); }), O = [], X = [];
    for (var r = B.mulai; r < B.lembar.sel.length; r++) {
      var S = B.lembar.sel[r]; if (!S.some(function (s) { return s && s.t; })) continue;
      var nm = kn ? T(S[kn.i]) : '', id = ki ? T(S[ki.i]) : '', uang = KU.some(function (k) { return S[k.i] && (S[k.i].n != null || S[k.i].e || S[k.i].kosongRumus); }), semua = S.map(T).filter(Boolean).join(' '), awal = S.map(T).filter(function (t) { return t && keAngka(t) == null; })[0] || '';
      if (kn && R_NAMA.test(N(nm))) continue; /* judul yang diulang */
      if (/^\s*(grand |sub ?)?(total|jumlah|jml)\b/i.test(awal) && !id) { X.push({ baris: r + 1, teks: awal, sebab: 'baris jumlah' }); continue; }
      if (!uang) { X.push({ baris: r + 1, teks: semua.slice(0, 60), sebab: nm || id ? 'tidak ada angka gaji' : 'bukan baris gaji' }); continue; }
      O.push({ baris: r + 1, nama: nm, id: id, jabatan: kj ? T(S[kj.i]) : '', sembunyi: !!B.lembar.barisMati[r], r: r });
    }
    return { orang: O, lewat: X };
  }
  function slipTabel(B, o) {
    var S = B.lembar.sel[o.r], out = [], kosong = []; B.kolom.forEach(function (k) {
      if (!/^(pendapatan|potongan|subtotal|total|info)$/.test(k.jenis)) return; var s = S[k.i]; if (!s) return; if (s.e || s.kosongRumus) { kosong.push(k.label); return; } if (!s.t) return;
      out.push({ j: k.jenis, l: k.label, t: k.jenis !== 'info' && s.u && s.n != null ? s.t.replace(/^(-?)(\d+)/, function (a, m, d) { return m + titik(d); }) : s.t, n: s.n });
    }); return { baris: out, rusak: kosong };
  }
  /* ---------- satu lembar per orang ---------- */
  function susunPerOrang(L) {
    var o = { nama: '', id: '', jabatan: '' }, P = [], jd = {}, ketemu = -1, ganda = false;
    for (var r = 0; r < L.sel.length; r++) {
      var S = L.sel[r], label = '', nLabel = -1, angka = []; if (L.barisMati[r]) continue;
      for (var c = 0; c <= S.length; c++) {
        var s = S[c], t = T(s), n = N(t); if (c < S.length && (!t || /^(:|rp\.?|=|-)$/i.test(t)) && !(s && (s.e || s.kosongRumus))) continue;
        if (c < S.length && L.kolomMati[c]) continue;
        if (c === S.length || (s.n == null && !s.e && !s.kosongRumus)) { if (label && angka.length) { tambah(label, nLabel, angka); label = ''; angka = []; } if (c === S.length) break; }
        if (s.n != null || s.e || s.kosongRumus) { if (label) angka.push(s); continue; }
        var pisah = t.match(/^\s*(nama(?: karyawan| lengkap)?|id(?: karyawan| kartu)?|nrp|nik|jabatan|posisi)\s*:\s*(.+)$/i); if (pisah && isiDiri(pisah[1], pisah[2])) { ketemu = r; label = ''; continue; }
        if (label && isiDiri(label, t)) { ketemu = r; label = ''; continue; }
        if (/^(pendapatan|penghasilan|penerimaan|potongan|pengurangan|deduction|earning)s?\b/.test(n) && !/total|jumlah/.test(n)) { jd[c] = /potong|kurang|deduct/.test(n) ? 'potongan' : 'pendapatan'; label = ''; nLabel = -1; if (/ /.test(n)) { label = t; nLabel = c; } continue; }
        if (label && ketemu >= 0 && !angka.length && P.length < 90 && !/^(tanda|ttd|mengetahui|diterima oleh|dibuat|disetujui)/.test(N(label)) && t.length < 60 && P.every(function (x) { return x.j === 'info'; })) P.push({ j: 'info', l: label.replace(/\s*:\s*$/, ''), t: t, n: null });
        label = t; nLabel = c;
      }
    }
    function isiDiri(l, v) { var k = N(l), w = R_NAMA.test(k) ? 'nama' : R_ID.test(k) || (k === 'nik' && /^whl/i.test(v)) ? 'id' : R_JAB.test(k) ? 'jabatan' : k === 'nik' ? 'x' : ''; if (!w) return false; v = String(v).replace(/^\s*:\s*/, ''); if (w !== 'x' && !o[w]) o[w] = v; else if ((w === 'nama' || w === 'id') && N(o[w]) !== N(v)) ganda = true; return true; } /* dua orang dalam satu lembar: ditolak, supaya angka orang lain tidak ikut masuk */
    function tambah(l, c, A) { var s = A[A.length - 1], g = '', best = -1; Object.keys(jd).forEach(function (k) { if (+k <= c + 1 && +k > best) { best = +k; g = jd[k]; } }); l = l.replace(/\s*:\s*$/, ''); if (R_NAMA.test(N(l)) || R_JAB.test(N(l)) || (/^(id|nrp|nik|no|nomor)\b/.test(N(l)) && !g)) { if (R_ID.test(N(l)) && !o.id) o.id = s.t; return; }
      var x = jenisKolom(l, g, [s]); if (x.j === 'sembunyi') return; if (A.length > 1) l += ' (' + A.slice(0, -1).map(T).join(' x ') + ')'; P.push({ j: x.j, l: l, t: s.u && x.j !== 'info' && s.n != null ? s.t.replace(/^(-?)(\d+)/, function (a, m, d) { return m + titik(d); }) : s.t, n: s.n, rusak: s.e || s.kosongRumus ? 1 : 0, y: x.y }); }
    if (ganda) return { ganda: 1 }; if (!o.nama && !o.id) return null; if (!P.some(function (x) { return x.j !== 'info' && x.n != null; })) return null;
    return { nama: o.nama, id: o.id, jabatan: o.jabatan, isi: P, judul: L.sel.slice(0, 6).map(function (S) { return S.map(T).join(' '); }).join(' ') };
  }
  function susun(L) {
    var r0 = kepala(L), B, O; if (r0 >= 0) { B = susunTabel(L, r0); O = orangTabel(B).orang; if (O.length && O.filter(function (o) { var l = N(o.nama); return R_JAB.test(l) || R_POT.test(l) || R_DAPAT.test(l) || R_TOTAL.test(l); }).length * 2 < O.length) return B; }
    var o = susunPerOrang(L); if (o) return o.ganda ? { bentuk: 'ganda', lembar: L, judul: '' } : { bentuk: 'perorang', lembar: L, orangSatu: o, judul: o.judul };
    /* judul kolom tidak dikenal: baris teks pertama yang diikuti baris berangka dipakai sebagai judul, semua kolom dicocokkan di layar */
    for (var r = 0; r < Math.min(L.sel.length - 1, 40); r++) { var S = L.sel[r].filter(function (s) { return s && s.t; }); if (S.length < 3 || S.some(function (s) { return s.n != null; }) || L.sel[r + 1].filter(function (s) { return s && s.n != null; }).length < 1) continue; B = susunTabel(L, r); if (B.kolom.some(function (k) { return /^(pendapatan|potongan|total|subtotal)$/.test(k.jenis); })) { B.kolom.forEach(function (k) { k.yakin = false; }); return B; } }
    return null;
  }
  /** jumlah komponen vs total di file. Kembalikan '' kalau cocok / tidak bisa dicek. Hanya untuk layar Pak Fanza. */
  function cekJumlah(baris) {
    var j = function (k) { return baris.filter(function (b) { return b.j === k && b.n != null; }); }, s = function (L) { return L.reduce(function (a, b) { return a + b.n; }, 0); }, rp = function (n) { return (n < 0 ? '-' : '') + titik(String(Math.round(Math.abs(n)))); }, D = s(j('pendapatan')), P = j('potongan').reduce(function (a, b) { return a + Math.abs(b.n); }, 0), T0 = j('total'), W = [];
    if (T0.length === 1 && (j('pendapatan').length || j('potongan').length) && Math.abs(D - P - T0[0].n) > 1) W.push(T0[0].l + ' di file ' + T0[0].t + ', jumlah komponennya ' + rp(D - P));
    j('subtotal').forEach(function (b) { var l = N(b.l), h = /potong/.test(l) ? P : /pendapatan|penghasilan|penerimaan|kotor|bruto|gross/.test(l) ? D : null; if (h != null && Math.abs(Math.abs(b.n) - h) > 1) W.push(b.l + ' di file ' + b.t + ', jumlah komponennya ' + rp(h)); });
    return W.join('. ');
  }
  /** bulan yang disebut di teks judul / nama file -> '2026-12'; tidak jelas = '' */
  function bulanDi(t) { var B = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, ags: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 }, m, r = /\b(jan|feb|mar|apr|mei|may|jun|jul|agu|ags|aug|sep|okt|oct|nov|des|dec)[a-z]*[\s\-_.,']*(20\d{2}|\d{2})\b/gi, h = {}; while ((m = r.exec(String(t || '').replace(/_/g, ' ')))) h[(m[2].length === 2 ? '20' + m[2] : m[2]) + '-' + ('0' + B[m[1].toLowerCase()]).slice(-2)] = 1; var K = Object.keys(h); return K.length === 1 ? K[0] : ''; }
  function samar(l, t) { return /rek|bank|account/i.test(l) ? t.replace(/\d(?:[\s.\-]?\d){5,}/g, function (m) { return '••••' + m.replace(/\D/g, '').slice(-4); }) : t; }

  /* ---------- memasangkan baris file ke karyawan App ---------- */
  function kId(s) { s = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^\d{1,5}$/.test(s) ? 'WHL' + ('00000' + s).slice(-5) : s; }
  function kNama(s) { return String(s || '').toUpperCase().replace(/[^A-Z]+/g, ' ').trim(); }
  function namaSama(a, b) { a = kNama(a); b = kNama(b); if (!a || !b) return false; if (a === b) return true; var x = a.split(' '), y = b.split(' '); if (x.length > y.length) { var z = x; x = y; y = z; } return x.length >= 2 && x.every(function (k) { return y.indexOf(k) >= 0; }); }
  /** L = [{nama, id}], A = karyawan App [{id, nama}]. Hasil per baris: {orang, st:'cocok'|'pilih', sebab, lewat:'id'|'nama'}. Yang ragu SELALU 'pilih' dengan orang kosong. */
  function pasangkan(L, A) {
    var adaId = L.some(function (o) { return !!kId(o.id); }), perId = {}, perNama = {}; A.forEach(function (a) { perId[a.id] = a; var n = kNama(a.nama); (perNama[n] = perNama[n] || []).push(a); });
    var H = L.map(function (o) {
      var id = kId(o.id), n = kNama(o.nama), a = id && Object.prototype.hasOwnProperty.call(perId, id) ? perId[id] : null, s = perNama[n] || [];
      if (a) return !n ? { st: 'pilih', sebab: 'Nama kosong di file' } : namaSama(o.nama, a.nama) ? { st: 'cocok', orang: a.id, lewat: 'id' } : { st: 'pilih', sebab: 'ID ini di App milik ' + a.nama };
      if (id) return { st: 'pilih', sebab: 'ID tidak ada di App' }; if (adaId) return { st: 'pilih', sebab: 'ID kosong di file' };
      if (s.length > 1) return { st: 'pilih', sebab: 'Ada ' + s.length + ' orang bernama sama di App' }; return s.length === 1 && n ? { st: 'cocok', orang: s[0].id, lewat: 'nama' } : { st: 'pilih', sebab: n ? 'Nama tidak ada di App' : 'Nama kosong di file' };
    }), hit = {}; H.forEach(function (h) { if (h.orang) hit[h.orang] = (hit[h.orang] || 0) + 1; });
    return H.map(function (h) { return h.orang && hit[h.orang] > 1 ? { st: 'pilih', sebab: 'Orang ini muncul ' + hit[h.orang] + ' kali di file' } : h; });
  }
  /** urutan calon di layar pilih orang: yang namanya mirip di atas (hanya urutan, tidak dipilihkan) */
  function jarak(a, b) { var P = [], i, j; for (j = 0; j <= b.length; j++) P[j] = j; for (i = 1; i <= a.length; i++) { var q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(P[j] + 1, q[j - 1] + 1, P[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); P = q; } return P[b.length]; }
  function urutMirip(nama, A) { /* dekat = beda ejaan sedikit saja (untuk ditawarkan, tetap dipilih orang) */
    var x = kNama(nama), K = x.split(' ').filter(function (k) { return k.length > 2; }); return A.map(function (a) { var y = kNama(a.nama), Y = y.split(' '), r = x && y ? 1 - jarak(x, y) / Math.max(x.length, y.length) : 0, n = K.reduce(function (s, k) { return s + (Y.indexOf(k) >= 0 ? 3 : Y.some(function (z) { return z.length > 2 && z.indexOf(k.slice(0, 4)) === 0; }) ? 1 : 0); }, 0); a.dekat = r >= 0.78 || namaSama(nama, a.nama); a.mirip = n > 0 || a.dekat; return { a: a, n: n + (r > 0.6 ? r * 12 : 0) }; }).sort(function (p, q) { return q.n - p.n || (p.a.nama < q.a.nama ? -1 : 1); }).map(function (o) { return o.a; });
  }

  G.WHL_SLIPBACA = { urai: urai, pasangkan: pasangkan, urutMirip: urutMirip, buka: function (u) { return new Promise(function (ok) { ok(baca(u)); }); }, susun: susun, orangTabel: orangTabel, slipTabel: slipTabel, cekJumlah: cekJumlah, bulanDi: bulanDi, samar: samar, format: format, keAngka: keAngka };
})(typeof window !== 'undefined' ? window : globalThis);
