/* WHL App — PEMBUKA FILE SLIP GAJI (slip-gaji-staf-24des, Vanesa 24 Des 2026). Semua dikerjakan di HP / laptop Pak Fanza, tidak ada file yang dikirim ke layanan lain.
 * Bentuk utama = file dari Pak Fanza: .rar berisi satu PDF per orang ("Full Name : ...", "PAYSLIP KARYAWAN - DESEMBER 2026"). Juga: .zip, beberapa PDF sekaligus, PDF berisi banyak orang, PDF tabel, Excel.
 *   WHL_SLIPBERKAS.buka([File], {sandi, lapor}) -> {slip:[PDF per orang], lembar:[tabel untuk slip-baca.js], excel:[{nama, u8}], tolak:[{nama, sebab}]}
 *       e.sandi = 'minta' | 'salah' kalau arsip bersandi. Sandi hanya lewat memori.
 *   .gambar(slip) -> [JPEG base64] halaman milik orang itu ; .sidik(u8) -> sha256 ; .namaLain(slip, [nama]) -> nama orang lain yang ikut tercetak ; .b64(u8)
 * TANPA OCR: PDF hasil foto / scan ditolak. Teks PDF hanya untuk mengenali orang; yang diterima karyawan = berkas aslinya.
 * Pustaka (hanya diambil saat Pak Fanza memilih file, dari situs App sendiri, isi dicek sidiknya): lib/pustaka/ pdf.js 3.11.174 (Apache-2.0), node-unrar-js 2.0.2 (MIT) + UnRAR (gratis untuk membuka arsip). Lihat LISENSI.txt.
 */
(function (G) {
  'use strict';
  var PUS = { 'pdf.min.js': 'sha384-OemFRmhjDZwhIKuUld0HJozkF2YErsgDaCL41trxGQZt4/WgnopJQqQl2DvDZ07Z', 'pdf.worker.min.js': 'sha384-sS8B4COeBqzQV9DaPpp5cbpF+xz2jPcFbN3L8FL3/dx0RMC6WLUwTUOFm0iFb1lw', 'unrar-whl.js': 'sha384-4PbSX7UiJzmTcUwesdhqUZpNzS+tRywzenLWkWP8NVw1Gc99MHy1po1MTLkG8jxM' }, JANJI = {};
  var MAKS = { arsip: 60e6, isi: 200e6, satu: 12e6, jumlah: 600, pdf: 1.95e6, hal: 6 };
  function galat(p, sandi) { var e = new Error(p); e.jelas = true; if (sandi) e.sandi = sandi; return e; }
  function ambil(f) {
    return JANJI[f] || (JANJI[f] = new Promise(function (ok, no) {
      var s = document.createElement('script'), K = G.WHL_KONFIG || {}; s.src = (K.ASET_JAUH || '') + 'lib/pustaka/' + f + '?v=' + PUS[f].slice(7, 15).replace(/[^A-Za-z0-9]/g, 'x'); s.integrity = PUS[f]; s.crossOrigin = 'anonymous'; s.async = false;
      s.onload = function () { ok(); }; s.onerror = function () { s.remove(); JANJI[f] = null; no(galat('Pembaca file belum terunduh. Cek sinyal lalu pilih file lagi.')); }; document.head.appendChild(s);
    }));
  }
  function b64(u) { var s = '', n = 0x8000; for (var i = 0; i < u.length; i += n) s += String.fromCharCode.apply(null, u.subarray(i, i + n)); return btoa(s); }
  function sidik(u) { return crypto.subtle.digest('SHA-256', u).then(function (d) { return Array.prototype.map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }
  function rapi(s) { return String(s || '').replace(/[\u00a0\s]+/g, ' ').trim(); }
  function ekor(n) { return rapi(String(n).split(/[\\/]/).pop()); }

  /* ---------- arsip ---------- */
  var TC = null; function crc(u) { if (!TC) { TC = new Uint32Array(256); for (var i = 0; i < 256; i++) { var c = i; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TC[i] = c >>> 0; } } var r = -1; for (var j = 0; j < u.length; j++) r = TC[(r ^ u[j]) & 255] ^ (r >>> 8); return (r ^ -1) >>> 0; }
  function jenis(u) { var h = function (s) { for (var i = 0; i < s.length; i++) if (u[i] !== s.charCodeAt(i)) return false; return true; }; if (h('Rar!')) return 'rar'; if (h('PK\x03\x04')) return 'zip'; if (h('\xD0\xCF\x11\xE0')) return 'xls'; if (h('7z\xBC\xAF')) return '7z'; for (var i = 0; i < Math.min(1024, u.length - 4); i++) if (u[i] === 37 && u[i + 1] === 80 && u[i + 2] === 68 && u[i + 3] === 70) return 'pdf'; return ''; }
  function periksaIsi(L) { var t = 0; if (L.length > MAKS.jumlah) throw galat('Arsip ini berisi ' + L.length + ' file, paling banyak ' + MAKS.jumlah + '.'); L.forEach(function (x) { t += x.n; }); if (t > MAKS.isi) throw galat('Isi arsip terlalu besar sesudah dibuka.'); }
  function daftarZip(u) {
    var v = new DataView(u.buffer, u.byteOffset, u.byteLength), i = u.length - 22, L = []; while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw galat('File ZIP rusak atau belum selesai diunduh.');
    var n = v.getUint16(i + 10, true), p = v.getUint32(i + 16, true); if (n === 65535 || p === 0xFFFFFFFF) throw galat('File ZIP ini terlalu besar.');
    for (var k = 0; k < n; k++) { if (p + 46 > u.length || v.getUint32(p, true) !== 0x02014b50) throw galat('File ZIP rusak.'); var f = v.getUint16(p + 8, true), nn = v.getUint16(p + 28, true); L.push({ nama: new TextDecoder(f & 2048 ? 'utf-8' : 'latin1').decode(u.subarray(p + 46, p + 46 + nn)), sandi: !!(f & 1), m: v.getUint16(p + 10, true), crc: v.getUint32(p + 16, true), pj: v.getUint32(p + 20, true), n: v.getUint32(p + 24, true), lk: v.getUint32(p + 42, true) }); p += 46 + nn + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
    return L.filter(function (x) { return !/[\\/]$/.test(x.nama); });
  }
  function bukaZip(u, L) {
    periksaIsi(L); if (L.some(function (x) { return x.sandi; })) throw galat('ZIP bersandi belum bisa dibuka di sini. Extract dulu, lalu pilih semua file di dalamnya sekaligus.'); var v = new DataView(u.buffer, u.byteOffset, u.byteLength);
    return L.map(function (x) { var o = { nama: x.nama }; if (x.n > MAKS.satu) { o.besar = 1; return o; } var a = x.lk + 30 + v.getUint16(x.lk + 26, true) + v.getUint16(x.lk + 28, true), d = u.subarray(a, a + x.pj); if (x.m !== 0 && x.m !== 8) throw galat('Cara kompres ZIP ini belum didukung. Extract dulu, lalu pilih semua file di dalamnya.'); o.u8 = x.m === 8 ? G.WHL_SLIPBACA.urai(d) : d.slice(); if (crc(o.u8) !== x.crc) throw galat('File ' + ekor(x.nama) + ' di dalam ZIP rusak. Unduh ulang arsipnya.'); return o; });
  }
  function bukaRar(u, sandi) {
    var data = u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength), gagal = function (e) {
      if (e && e.jelas) throw e; var r = e && e.reason; if (r === 'ERAR_MISSING_PASSWORD') throw galat('Arsip ini bersandi.', 'minta'); if (r === 'ERAR_BAD_PASSWORD' || (sandi && r === 'ERAR_BAD_DATA')) throw galat('Sandinya salah.', 'salah');
      throw galat(r === 'ERAR_EOPEN' || r === 'ERAR_EREFERENCE' ? 'Arsip ini terpecah beberapa bagian. Gabungkan jadi satu file dulu.' : 'File RAR rusak atau belum selesai diunduh.');
    };
    return ambil('unrar-whl.js').then(function () { return G.WHL_UNRAR(data, sandi); }).then(function (X) {
      var D = X.getFileList(); if (D.arcHeader.flags.volume) throw galat('Arsip ini terpecah beberapa bagian. Gabungkan jadi satu file dulu.'); var H = Array.from(D.fileHeaders).filter(function (h) { return !h.flags.directory; });
      periksaIsi(H.map(function (h) { return { n: h.unpSize }; })); if (!sandi && H.some(function (h) { return h.flags.encrypted; })) throw galat('Arsip ini bersandi.', 'minta');
      var mau = H.filter(function (h) { return h.unpSize <= MAKS.satu; }).map(function (h) { return h.name; }), O = H.filter(function (h) { return h.unpSize > MAKS.satu; }).map(function (h) { return { nama: h.name, besar: 1 }; });
      return G.WHL_UNRAR(data, sandi).then(function (Y) { Array.from(Y.extract({ files: function (h) { return mau.indexOf(h.name) >= 0; } }).files).forEach(function (x) { if (x.extraction) O.push({ nama: x.fileHeader.name, u8: x.extraction.slice() }); }); if (O.length !== H.length) throw galat('Sebagian isi RAR tidak bisa dibuka. Unduh ulang arsipnya.'); return O; });
    }).catch(gagal);
  }

  /* ---------- PDF ---------- */
  function dok(u) { return ambil('pdf.min.js').then(function () { return ambil('pdf.worker.min.js'); }).then(function () { return G.pdfjsLib.getDocument({ data: u.slice(), isEvalSupported: false, verbosity: 0, enableXfa: false, useSystemFonts: true }).promise; }); }
  /** halaman -> baris [{y, sel:[{x, x2, t}]}] urut dari atas */
  function barisHal(isi, vp) {
    var I = [], L = []; isi.items.forEach(function (i) { if (!i.str || !i.str.trim()) return; var a = vp.convertToViewportPoint(i.transform[4], i.transform[5]), h = Math.hypot(i.transform[2], i.transform[3]) || 10, p = i.str.replace(/\s+$/, '').length / i.str.length, x = { x: a[0], y: a[1], h: h, x2: a[0] + i.width * p, xx: a[0] + i.width, t: i.str }; if (!I.some(function (q) { return q.t === x.t && Math.abs(q.x - x.x) < 1.2 && Math.abs(q.y - x.y) < 1.2; })) I.push(x); });
    I.sort(function (a, b) { return a.y - b.y; }).forEach(function (i) { var l = L[L.length - 1]; if (l && Math.abs(i.y - l.y) <= Math.max(2, i.h * 0.3)) l.I.push(i); else L.push({ y: i.y, h: i.h, I: [i] }); });
    return L.map(function (l) { var S = []; l.I.sort(function (a, b) { return a.x - b.x; }).forEach(function (i) { var s = S[S.length - 1], g = s ? i.x - s.xx : 0; if (s && g < i.h * 0.9) { s.t += (g > i.h * 0.12 ? ' ' : '') + i.t; s.x2 = Math.max(s.x2, i.x2); s.xx = Math.max(s.xx, i.xx); } else S.push({ x: i.x, x2: i.x2, xx: i.xx, t: i.t }); }); S.forEach(function (s) { s.t = rapi(s.t); }); return { y: l.y, h: l.h, sel: S.filter(function (s) { return s.t; }) }; });
  }
  /** teks rusak (huruf tidak terbaca) atau teks tersembunyi di atas foto (hasil OCR)? */
  function rusak(L) { var s = L.map(function (l) { return l.sel.map(function (c) { return c.t; }).join(''); }).join(''), n = (s.match(/[\u0000-\u0008\u000e-\u001f\ufffd\ue000-\uf8ff]/g) || []).length; return !s ? 'kosong' : n > s.length * 0.01 || !/[A-Za-z]{3}/.test(s) ? 'rusak' : ''; }
  function ocr(ops) { var O = G.pdfjsLib.OPS; return ops.fnArray.some(function (f, i) { return f === O.setTextRenderingMode && (ops.argsArray[i][0] === 3 || ops.argsArray[i][0] === 7); }); }
  var R = { nama: /^(full ?name|employee ?name|name|nama|nama (lengkap|karyawan|pegawai|staf|staff|driver|pekerja|penerima))$/i, no: /^(employee ?(id|no|number)|emp\.? ?id|id|id (karyawan|pegawai|kartu|staf|staff|driver)|nip|nrp|nik|nik karyawan|no\.? ?(id|induk|karyawan|pegawai))$/i, jab: /^(job ?(position|title)|position|jabatan|posisi)$/i, total: /^(take ?home ?pay|thp|net ?(pay|salary)|total (yang )?(di)?terima|jumlah (yang )?(di)?terima|gaji bersih|penerimaan bersih|total gaji (bersih|diterima)|(pendapatan|penghasilan|upah) bersih)\b/i, ke: /^(transfer (to|ke)|atas nama|a\/n|a\.n\.?|nama (rekening|pemilik rekening))$/i, rek: /^(bca|bri|bni|bsi|btn|cimb|mandiri|bank|rekening|no\.? ?rek|nomor rekening|account)/i, ttd: /mengetahui|disetujui|menyetujui|dibuat oleh|diperiksa|disiapkan|hormat kami|penerima,|prepared|approved|checked|acknowledged/i, bukanNama: /gaji|pokok|jabatan|tunjangan|potongan|\btotal\b|lembur|\bbank\b|rekening|lokasi|\bsite\b|\bbulan\b|salary|position|\bbpjs\b|bersih|jumlah|employee|\bid\b/i };
  function label(t) { return rapi(t).replace(/\s*:$/, ''); }
  /** semua isian "label : nilai" dari satu halaman */
  function isian(L, re) { var O = []; L.forEach(function (l) { l.sel.forEach(function (s, i) { var p = s.t.indexOf(':'), v = '', e = i; if (p > 0 && re.test(label(s.t.slice(0, p)))) { v = rapi(s.t.slice(p + 1)); } else if (!re.test(label(s.t))) return; if (!v) { for (e = i + 1; e < l.sel.length; e++) { v = rapi(l.sel[e].t.replace(/^\s*:\s*/, '')); if (v) break; } } O.push({ v: v || '', l: l, i: i, e: e }); }); }); return O; }
  function angka(t) { return /\d/.test(t) && /^(rp\.? ?)?[-(]?(rp\.? ?)?[\d.,]+\)?(,-)?$/i.test(t); }
  function kNama(s) { return String(s || '').toUpperCase().replace(/[^A-Z]+/g, ' ').trim(); }
  function namaSah(v) { return /[A-Za-z]{2}/.test(v) && !/\d{3}/.test(v) && !R.bukanNama.test(v); }
  function satuHal(L) {
    var N = isian(L, R.nama).filter(function (x) { return namaSah(x.v); }), beda = []; N.forEach(function (x) { if (beda.indexOf(kNama(x.v)) < 0) beda.push(kNama(x.v)); });
    var no = isian(L, R.no).map(function (x) { return x.v; }).filter(function (v) { return /\d/.test(v); }), jb = isian(L, R.jab)[0], ke = isian(L, R.ke)[0], T = [], rek = '', atas = N.length ? L.indexOf(N[0].l) : 0;
    L.forEach(function (l) { l.sel.forEach(function (s, i) { if (R.total.test(s.t)) { var a = l.sel.slice(i).map(function (c) { return (c.t.match(/(?:rp\.? *)?[-(]?\d[\d.,]*\)?(?:,-)?$/i) || [''])[0]; }).filter(Boolean).pop(); if (a) T.push(a); } if (!rek && R.rek.test(s.t)) { var d = l.sel.slice(i).map(function (c) { return c.t; }).join(' ').replace(/(\d)[ .\-](?=\d)/g, '$1').match(/\d{7,}/); if (d) rek = d[0]; } }); });
    var ada = function (l) { return l.sel.map(function (s) { return s.t; }).join(' '); }, bl = L.slice(0, atas).map(ada).join(' \n '); if (!/20\d\d/.test(bl)) bl = L.map(ada).filter(function (t) { return /periode|bulan|slip|month/i.test(t); }).join(' \n ');
    var ttd = L.length; L.forEach(function (l, i) { if (i > atas && ttd === L.length && R.ttd.test(ada(l))) ttd = i; });
    return { nama: N.length ? N[0].v : '', banyak: beda.length > 1 || (no.filter(function (v, i) { return no.indexOf(v) === i && /whl/i.test(v); }).length > 1) || T.length > 1, no: rapi(no[0]), jabatan: jb ? jb.v : '', ke: ke ? ke.v : '', rek: rek, total: T.length === 1 ? rapi(T[0]) : '', bulan: G.WHL_SLIPBACA.bulanDi(bl), teks: L.filter(function (l, i) { return i < ttd && !(ke && l === ke.l); }).map(ada), judul: bl };
  }
  /* PDF tabel -> lembar seperti Excel. Kolom = jarak kosong tegak di antara semua baris angka. Tidak yakin = ditolak, bukan ditebak. */
  function tabel(HL, nama) {
    var A = G.WHL_SLIPBACA.keAngka, data = [], semua = []; HL.forEach(function (L, h) { L.forEach(function (l) { var s = l.sel.filter(function (c) { return !/^rp\.?$/i.test(c.t); }); semua.push({ h: h, y: l.y, t: l.h, s: s }); }); });
    var isData = function (l) { return l.s.length >= 3 && l.s.filter(function (c) { return angka(c.t) && c.t.replace(/\D/g, '').length >= 4; }).length >= 1 && l.s.some(function (c) { return /[A-Za-z]{2}/.test(c.t); }); }, iK = -1; semua.some(function (l, i) { if (l.s.length >= 3 && !isData(l) && l.s.some(function (c) { return R.nama.test(label(c.t)) || R.no.test(label(c.t)); })) { iK = i; return true; } return false; }); if (iK < 0) return null;
    data = semua.filter(function (l, i) { return i > iK && isData(l); }); if (data.length < 2) return null; var mx = Math.max.apply(null, data.map(function (l) { return l.s.length; })), K = [];
    data.filter(function (l) { return l.s.length >= mx * 0.6; }).forEach(function (l) { l.s.forEach(function (c) { var b = { a: c.x, z: c.x2 }; K = K.filter(function (k) { if (k.a <= b.z + 0.5 && k.z >= b.a - 0.5) { b.a = Math.min(b.a, k.a); b.z = Math.max(b.z, k.z); return false; } return true; }); K.push(b); }); }); K.sort(function (p, q) { return p.a - q.a; });
    var kol = function (c) { var O = []; K.forEach(function (k, i) { if (k.a <= c.x2 && k.z >= c.x) O.push(i); }); if (!O.length) { var d = K.map(function (k) { return Math.min(Math.abs(k.a - c.x2), Math.abs(c.x - k.z)); }), m = Math.min.apply(null, d); O = [d.indexOf(m)]; } return O; }, sel = function (t) { return { t: t, n: A(t), u: 0, e: 0 }; }, taruh = function (l) { var r = [], salah = false; l.s.forEach(function (c) { var k = kol(c); if (k.length > 1 || r[k[0]] || /\d[\d.,]{3,} +\d[\d.,]{3,}/.test(c.t) || (/^[\d.,]{5,}$/.test(c.t) && !/^(\d{1,3}([.,]\d{3})+|\d+)([.,]\d{1,2})?$/.test(c.t))) salah = true; r[k[0]] = sel(c.t); }); return salah ? null : r; };
    var d0 = semua.indexOf(data[0]), a0 = iK; while (a0 > 0 && semua[a0 - 1].h === semua[iK].h && semua[iK].y - semua[a0 - 1].y < semua[iK].t * 3.2 && semua[a0 - 1].s.length >= 2) a0--; var jd = K.map(function () { return ''; }), kepalaT = []; for (var i = a0; i < d0; i++) { semua[i].s.forEach(function (c) { kol(c).forEach(function (k) { jd[k] = rapi(jd[k] + ' ' + c.t); }); kepalaT.push(c.t); }); }
    var S = [], judul = semua.slice(0, a0).map(function (l) { return l.s.map(function (c) { return c.t; }).join(' '); }); judul.forEach(function (t) { S.push([sel(t)]); }); S.push(jd.map(function (t) { return { t: t, n: null, u: 0, e: 0 }; })); var kn = jd.findIndex(function (t) { return R.nama.test(label(t)); }), akhir = null;
    for (i = d0; i < semua.length; i++) { var l = semua[i]; if (data.indexOf(l) >= 0) { var r = taruh(l); if (!r) throw galat('Kolom di ' + nama + ' terlalu rapat, angkanya bisa tertukar. Pakai Excel, atau satu PDF per orang.'); for (var c = 0; c < K.length; c++) if (!r[c]) r[c] = null; S.push(r); akhir = { r: r, l: l }; continue; }
      if (!akhir || l.h !== akhir.l.h || l.y - akhir.l.y > l.t * 1.6 || kn < 0) continue; l.s.forEach(function (x) { if (kol(x)[0] === kn && kepalaT.indexOf(x.t) < 0 && !/total|jumlah/i.test(x.t) && akhir.r[kn]) akhir.r[kn] = sel(akhir.r[kn].t + ' ' + x.t + ' (TERLIPAT)'); }); }
    return { nama: nama, sembunyi: false, sel: S, barisMati: {}, kolomMati: {}, gabung: [], rumusKosong: 0 };
  }
  function bacaPdf(u, nama) {
    var D; return dok(u).then(function (d) {
      D = d; if (d.numPages > 400) throw galat('PDF ini lebih dari 400 halaman.'); var H = [], p = Promise.resolve(), foto = 0;
      for (var i = 1; i <= d.numPages; i++) (function (i) { p = p.then(function () { return d.getPage(i); }).then(function (pg) { return Promise.all([pg.getTextContent({ disableCombineTextItems: false }), pg.getOperatorList()]).then(function (x) { var L = barisHal(x[0], pg.getViewport({ scale: 1 })); H.push(L); if (ocr(x[1])) foto++; pg.cleanup(); }); }); })(i);
      return p.then(function () { return Promise.all([d.getAttachments(), d.getJSActions ? d.getJSActions() : null]); }).then(function (x) {
        var R0 = H.map(rusak); if (R0.every(function (r) { return r === 'kosong'; }) || foto) throw galat('Hasil foto / scan, teksnya tidak bisa dipastikan. Pakai PDF dari Excel (Simpan sebagai PDF).'); if (R0.indexOf('rusak') >= 0) throw galat('Tulisan di PDF ini tidak terbaca. Pakai PDF dari Excel (Simpan sebagai PDF).');
        var P = H.map(satuHal), punya = P.filter(function (x) { return x.nama; }); if (!punya.length) { var t = tabel(H, nama); if (t) return { lembar: t }; throw galat('Tidak ketemu nama orangnya di dalam PDF.'); }
        var b = P.findIndex(function (x) { return x.banyak; }); if (b >= 0) throw galat('Halaman ' + (b + 1) + ' memuat lebih dari satu orang. Simpan satu halaman per orang.');
        var teksPdf = new TextDecoder('latin1').decode(u), lama = (teksPdf.match(/startxref/g) || []).length > (/\/Linearized/.test(teksPdf.slice(0, 2048)) ? 2 : 1), S = [];
        var satu = punya.every(function (x) { return kNama(x.nama) === kNama(punya[0].nama) && (!x.no || !punya[0].no || x.no === punya[0].no); });
        P.forEach(function (x, i) { var a = S[S.length - 1]; if (a && (satu || (x.nama && kNama(x.nama) === kNama(a.nama) && x.no === a.no))) { a.hal.push(i + 1); a.teks = a.teks.concat(x.teks); ['total', 'rek', 'ke', 'bulan', 'no', 'jabatan', 'nama'].forEach(function (k) { if (!a[k]) a[k] = x[k]; }); return; } if (!x.nama && !satu) throw galat('Halaman ' + (i + 1) + ' tidak memuat nama. Simpan satu PDF per orang.'); x.hal = [i + 1]; S.push(x); });
        S.forEach(function (s) { s.berkas = ekor(nama); s.u8 = u; s.asli = satu && !x[0] && !x[1] && !lama; if (s.hal.length > MAKS.hal) throw galat('Slip ' + s.nama + ' lebih dari ' + MAKS.hal + ' halaman.'); if (s.asli && u.length > MAKS.pdf) throw galat('PDF lebih dari ' + Math.floor(MAKS.pdf / 1e6 * 10) / 10 + ' MB. Kecilkan dulu.'); }); return { slip: S };
      });
    }).then(function (h) { D.destroy(); return h; }, function (e) { if (D) D.destroy(); if (e && e.jelas) throw e; if (e && e.name === 'PasswordException') throw galat('PDF ini bersandi. Simpan ulang tanpa sandi.'); throw galat('PDF rusak atau belum selesai diunduh.'); });
  }
  /** buang tepi kertas yang kosong supaya tulisannya terbaca di HP (PDF aslinya tidak diubah) */
  function potong(c, x) { var d = x.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height, a = w, b = 0, t = -1, z = 0; for (var i = 0; i < h; i += 2) for (var j = 0; j < w; j += 2) { var p = (i * w + j) * 4; if (d[p] < 235 || d[p + 1] < 235 || d[p + 2] < 235) { if (t < 0) t = i; z = i; if (j < a) a = j; if (j > b) b = j; } } if (t < 0) return c; var m = 40; a = Math.max(0, a - m); t = Math.max(0, t - m); b = Math.min(w, b + m); z = Math.min(h, z + m); var o = document.createElement('canvas'); o.width = b - a; o.height = z - t; o.getContext('2d', { alpha: false }).drawImage(c, a, t, b - a, z - t, 0, 0, b - a, z - t); return o; }
  /** halaman milik orang itu -> JPEG; dipakai untuk tampil di App */
  function gambar(s) {
    var O = [], D; return dok(s.u8).then(function (d) {
      D = d; var p = Promise.resolve(); s.hal.forEach(function (n) { p = p.then(function () { return d.getPage(n); }).then(function (pg) { var v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min((s.asli ? 1700 : 1400) / v0.width, 2400 / v0.height) }), c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height); var x = c.getContext('2d', { alpha: false }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        return pg.render({ canvasContext: x, viewport: v, background: '#fff' }).promise.then(function () { if (s.asli) c = potong(c, x); var b = '', q = [0.86, 0.72, 0.55, 0.4]; for (var i = 0; i < q.length; i++) { b = c.toDataURL('image/jpeg', q[i]).split(',')[1]; if (b.length <= 880000 / (s.hal.length > 3 ? 2 : 1)) break; } c.width = c.height = 1; pg.cleanup(); if (!/^\/9j\//.test(b)) throw galat('Halaman tidak bisa digambar di HP ini. Coba dari laptop.'); O.push(b); }); }); }); return p;
    }).then(function () { D.destroy(); return O; }, function (e) { if (D) D.destroy(); throw e; });
  }
  function namaLain(s, N) { var T = s.teks.map(function (t) { return ' ' + kNama(t) + ' '; }), sendiri = ' ' + kNama(s.nama) + ' '; return N.filter(function (n) { n = kNama(n); return n.indexOf(' ') > 0 && sendiri.indexOf(' ' + n + ' ') < 0 && T.some(function (t) { return t.split(sendiri).join(' ').indexOf(' ' + n + ' ') >= 0; }); }); }

  function buka(F, o) {
    o = o || {}; var H = { slip: [], lembar: [], excel: [], tolak: [] }, lapor = o.lapor || function () {}, tot = F.reduce(function (a, f) { return a + f.size; }, 0); if (tot > MAKS.arsip) return Promise.reject(galat('File terlalu besar, paling banyak ' + MAKS.arsip / 1e6 + ' MB.'));
    var L = [], tolak = function (n, s) { H.tolak.push({ nama: ekor(n), sebab: s }); }, p = Promise.resolve();
    F.forEach(function (f) { p = p.then(function () { return f.arrayBuffer(); }).then(function (b) {
      var u = new Uint8Array(b), j = jenis(u); if (j === '7z') return tolak(f.name, 'File 7z belum didukung. Pakai RAR atau ZIP'); if (j === 'rar') return bukaRar(u, o.sandi).then(function (I) { L = L.concat(I.map(function (x) { x.arsip = 1; return x; })); });
      if (j === 'zip') { var Z = daftarZip(u); if (!Z.some(function (x) { return x.nama === '[Content_Types].xml'; })) { L = L.concat(bukaZip(u, Z).map(function (x) { x.arsip = 1; return x; })); return; } } L.push({ nama: f.name, u8: u });
    }); });
    return p.then(function () {
      if (L.length > MAKS.jumlah) throw galat('Paling banyak ' + MAKS.jumlah + ' file sekaligus.'); var q = Promise.resolve(), n = 0;
      L.forEach(function (x) { q = q.then(function () {
        lapor(++n, L.length); var e = ekor(x.nama); if (x.arsip && (/^(thumbs\.db|desktop\.ini|\.ds_store|\._.*|~\$.*)$/i.test(e) || /(^|[\\/])__MACOSX[\\/]/.test(x.nama))) return; if (x.besar) return tolak(x.nama, 'Terlalu besar'); if (!x.u8.length) return tolak(x.nama, 'File kosong');
        var j = jenis(x.u8); if (j === 'pdf') return bacaPdf(x.u8, x.nama).then(function (h) { if (h.lembar) H.lembar.push(h.lembar); else H.slip = H.slip.concat(h.slip); }, function (er) { if (!er.jelas) throw er; tolak(x.nama, er.message); });
        if (j === 'zip' && daftarZip(x.u8).some(function (z) { return /^xl\//.test(z.nama); })) return void H.excel.push({ nama: e, u8: x.u8 }); tolak(x.nama, j === 'rar' || j === 'zip' ? 'Arsip di dalam arsip tidak dibuka' : j === 'xls' ? 'Excel lama. Buka di Excel, lalu Simpan sebagai .xlsx' : 'Bukan PDF atau Excel');
      }).then(function () { return new Promise(function (r) { setTimeout(r, 0); }); }); });
      return q;
    }).then(function () { return H; });
  }
  G.WHL_SLIPBERKAS = { buka: buka, gambar: gambar, sidik: sidik, namaLain: namaLain, b64: b64, kNama: kNama };
})(window);
