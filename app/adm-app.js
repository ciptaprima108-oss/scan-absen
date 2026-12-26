/* WHL App — ADMINISTRASI (Input DO & Uang Jalan) di dalam app, TAHAP 1 (app-administrasi-12des, Dodi 12 Des 2026).
 * Isi DO simpel (app-isi-do-simpel-13des): ringkasan "cek lalu simpan", yang terbuka cuma kolom kosong / janggal; scan kamera = adm-scan.js. Server & hasil simpan tidak berubah.
 * Tahap 2 (app-administrasi2-13des): tab Uang jalan = adm-uj.js (form, voucher, ubah, batal, gabung, cetak, antrean GASPOL) lewat UJ().
 * Server: Input DO AdmApp.gs  {api:'admin', fn, args:[token sesi App, data]}. Tanpa password Input DO: hak diperiksa server dari sesi App.
 * Tahap 1: daftar Menunggu DO, isi / ubah DO, kosongkan foto DO, Riwayat + saringan, lihat voucher solar / retur / trip batal / tarif.
 * Uang jalan, voucher, cetak, retur, kejadian, kasbon, gaji, nota: masih tombol ke halaman web (lihat PETA.md paket).
 * Angka borongan & gaji selalu dari server (hitungan lama); layar ini tidak menghitung uang. Pemeriksaan isian DO = salinan halaman web.
 * SERVO & MURATARA memakai file yang sama; alamat server ikut site yang dipilih (WHL_KONFIG.INPUTDO). */
(function () {
  'use strict';
  var K = window.WHL_KONFIG || {}, API = window.WHL_API, PERAN = ['pimpinan', 'penuh', 'admin'], FN = 'pusatAdmAkses';
  var CTX = null, el = null, TAB = 'antre', SUB = '', D = null, RW = null, LH = null, F = null, RC = null, memuat = '', galat = '', SARING = '', CARI = '', PERIODE = '', TANYA = null, YAKIN = '', yakinT = null, HASIL = null, urut = 0, SIAPA = '';
  var SR = { status: '', dari: '', sampai: '', shift: '', rute: '', lambung: '', cari: '' }, srBuka = false, cariT = null, sjbT = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function ikon(n) { return window.WHL_IKON ? window.WHL_IKON(n) : ''; }
  /* ---------- tahap 2: jembatan ke adm-uj.js (app-administrasi2-13des) ---------- */
  var UJM = null, UK = null, ADMIN = false;
  function UJ() {
    if (!UJM && window.WHL_ADMUJ) UJM = window.WHL_ADMUJ.pasang({ esc: esc, rp: rp, liter: liter, des: des, tglPendek: tglPendek, shiftKerja: shiftKerja, ejaanShift: ejaanShift, cidBaru: cidBaru, sesi: sesi, roti: roti, panggil: panggil, habisSesi: habisSesi, gambar: gambar, chipSt: chipSt, lencSt: lencSt, ringkasTrip: ringkasTrip, isiBoleh: isiBoleh, bayTab: function (a) { return bayBoleh() ? BAY().tab(a) : ''; }, bayMuat: function (segar) { if (bayBoleh()) BAY().tabMuat(segar); }, bayBuka: function () { if (bayBoleh()) BAY().masuk(); }, saringBaru: saringBaru, /* antrean-bayung-19des, mulai-baru-mtb-19des */
      ctx: function () { return CTX; }, periode: function () { return PERIODE; }, hidup: function () { return !!el; }, tanya: function (t) { TANYA = t; gambar(); }, masuk: function () { SUB = 'uj'; },
      terimaKepala: function (h) { UK = h; PERIODE = h.periode || PERIODE; },
      berubah: function (h) { D = RW = null; if (LH) LH.d = null; if (RC) RC = (h.trip || []).filter(function (x) { return x.id === RC.id; })[0] || null; },
      keluar: function (ke) { SUB = ke === 'lihat' && LH ? 'lihat' : ke === 'rinci' && RC ? 'rinci' : ''; gambar(true); if (SUB === 'lihat' ? !LH.d : !SUB) muatKurang(); } });
    return UJM;
  }
  /* kasbon admin: jembatan ke adm-kb.js (app-administrasi4-kasbon-14des) */
  var KBM = null;
  function KB() {
    if (!KBM && window.WHL_ADMKB) KBM = window.WHL_ADMKB.pasang({ esc: esc, rp: rp, tglPendek: tglPendek, cidBaru: cidBaru, sesi: sesi, roti: roti, panggil: panggil, habisSesi: habisSesi, gambar: gambar, periode: function () { return PERIODE; }, hidup: function () { return !!el && SUB === 'kb'; },
      tanya: function (t) { TANYA = t; gambar(); }, masuk: function () { SUB = 'kb'; }, keluar: function () { SUB = ''; gambar(true); } });
    return KBM;
  }
  /* minta uang jalan site MURATARA lewat antrean: jembatan ke adm-bay.js (antrean-bayung-19des, HANYA site MURATARA) */
  var BAYM = null;
  function BAY() {
    if (!BAYM && window.WHL_ADMBAY) BAYM = window.WHL_ADMBAY.pasang({ esc: esc, rp: rp, cidBaru: cidBaru, sesi: sesi, roti: roti, panggil: panggil, habisSesi: habisSesi, gambar: gambar, hidup: function () { return !!el && SUB === 'bay'; },
      tanya: function (t) { TANYA = t; gambar(); }, masuk: function () { SUB = 'bay'; }, keluar: function () { SUB = ''; gambar(true); muatKurang(); } });
    return BAYM;
  }
  function bayBoleh() { return !!(cpsMtb() && ADMIN && BAY()); } /* antrean-bayung-19des */
  /* export-bayung-20des: tombol Export DO & Nota Bayung (PDF / Excel) di Riwayat, HANYA MURATARA. Layar & logika di export-bay.js. SERVO tidak terpengaruh. */
  function gajiMtbTombol(a) { if (!cpsMtb() || !window.WHL_GAJIMTB) return ''; return '<button type="button" class="' + (a ? 'w3-kedua admBesarA' : 'tKecil') + '" data-g="gajiMtb"' + (a ? '' : ' style="width:100%;min-height:50px;margin-bottom:12px"') + '>Gaji driver MURATARA (per driver / per unit)</button>'; } /* gaji-mtb-21des */
  function eksBayTombol(a) { if (!cpsMtb() || !window.WHL_EKSBAY) return ''; return '<button type="button" class="' + (a ? 'w3-kedua admBesarA' : 'tKecil') + '" data-g="eksBay"' + (a ? '' : ' style="width:100%;min-height:50px;margin-bottom:12px"') + '>Export DO &amp; Nota Bayung (PDF / Excel)</button>'; }
  /* mulai-baru-mtb-19des: Reza "terkahir dinput di kosongin dlu karena mulai dari kosong yg otomatis ini", "dan riwayanya jg kosong yaa", "sama isi do itu jg kosong dlu".
     Site MURATARA: Isi DO, Uang jalan (Terakhir diinput), dan Riwayat hanya MENAMPILKAN trip alur antrean (Keterangan "BORONGAN BAY-..."). Tampilan saja: tidak ada data yang dihapus,
     server & gaji tidak berubah. Saklar balik: MTB_MULAI_BARU = false -> trip lama tampil lagi. SERVO tidak terpengaruh. */
  var MTB_MULAI_BARU = true;
  /* mtb-lainnya-sembunyi-19des: Reza "sama yg ini di take out semua saha dari muratara" -> di MURATARA seluruh isi tab Lainnya + tombol tabnya disembunyikan (tampilan saja, server tidak berubah). Saklar balik: MTB_LAINNYA_SEMBUNYI = false. SERVO tidak terpengaruh. */
  var MTB_LAINNYA_SEMBUNYI = true;
  function lainSembunyi() { return MTB_LAINNYA_SEMBUNYI && cpsMtb(); }
  function mulaiBaru() { return MTB_MULAI_BARU && cpsMtb(); }
  function tripBaru(r) { return /^BORONGAN BAY-/i.test(String((r && r.keterangan) || '').trim()); }
  function saringBaru(L) { return mulaiBaru() ? (L || []).filter(tripBaru) : L; }
  function antreL() { return saringBaru(D.antre); }
  function hitungD() { if (!mulaiBaru()) return D.hitung; var L = antreL(); return { tunggu: L.length, lama: L.filter(function (r) { return r.umur >= 3; }).length, foto: L.filter(function (r) { return !!r.foto; }).length, pending: L.filter(function (r) { return !!r.pending; }).length }; }
  function riwayatBaru(a) { var L = saringBaru(RW.trip), kos = 'Belum ada riwayat dari antrean.'; return (a ? '<p class="w3-ket" aria-live="polite">' : '<p class="admUji" aria-live="polite">') + (memuat ? 'Memuat… ' : '') + L.length + ' trip dari antrean ' + namaBulan(RW.periode) + '</p>' + (a ? '<div>' + (L.length ? L.map(kartuRiwayatA).join('') : kosongA(kos)) + '</div>' : '<div class="admDaftar">' + (L.length ? L.map(kartuRiwayat).join('') : kosong(kos)) + '</div>') + (RW.adaLagi ? '<button type="button" class="' + (a ? 'w3-kedua admBesarA' : 'tKecil') + '" data-g="lagi"' + (a ? '' : ' style="width:100%;min-height:50px;margin-top:12px"') + (memuat ? ' disabled' : '') + '>Cari di trip berikutnya</button>' : ''); }
  /** muat daftar yang sedang dibuka kalau belum ada / sudah basi */
  function muatKurang() { if (SUB === 'lihat') return muatLihat(LH.jenis); if (TAB === 'uj') return UJ().masukTab(); if (TAB === 'riwayat' && (!RW || RW.periode !== PERIODE)) { RW = null; return muatRiwayat(0); } if (TAB === 'antre' && (!D || D.periode !== PERIODE)) { D = null; return muatAntre(); } }

  /* ---------- aturan isian DO: SALINAN halaman web Input DO (diuji sama terhadap index.html lama, uji/uji-klien.mjs) ---------- */
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function rp(n) { return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 }); }
  function des(n) { return n === '' || n == null ? '' : Number(n).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function liter(n) { return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' L'; }
  function tglPendek(s) { if (!s) return ''; var p = String(s).split('-'); return Number(p[2]) + ' ' + BLN[Number(p[1]) - 1] + ' ' + p[0]; }
  function namaBulan(p) { var a = String(p || '').split('-'); return a.length === 2 ? BULAN[Number(a[1]) - 1] + ' ' + a[0] : ''; }
  function bacaDes(s) { s = String(s).trim().replace(/\s/g, '').replace(',', '.'); if (s === '') return ''; var n = parseFloat(s); return isNaN(n) ? '' : n; }
  function jam24(v) {
    v = String(v == null ? '' : v).trim(); if (!v) return '';
    var m = v.match(/^(\d{1,2})\s*[:.,]\s*(\d{1,2})$/) || v.replace(/\D/g, '').match(/^(\d{1,2}?)(\d{2})$/), h, mi;
    if (m) { h = Number(m[1]); mi = Number(m[2]); } else if (/^\d{1,2}$/.test(v)) { h = Number(v); mi = 0; } else return null;
    if (isNaN(h) || isNaN(mi) || h > 23 || mi > 59) return null; return ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2);
  }
  function isoTgl(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function shiftKerja(waktu) {
    var d = waktu ? new Date(waktu) : new Date(), h = d.getHours(), shift = h >= 8 && h < 16 ? 'SHIFT 1' : h >= 16 ? 'SHIFT 2' : 'SHIFT 3', jam = ('0' + h).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), t = d;
    if (shift === 'SHIFT 3' && isoTgl(d) + ' ' + jam >= '2026-11-15 00:00') t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return { tgl: isoTgl(t), shift: shift, jam: jam };
  }
  function ejaanShift(l, shift) { var n = String(shift).replace(/\s+/g, '').toLowerCase(); l = l || []; for (var i = 0; i < l.length; i++) if (String(l[i]).replace(/\s+/g, '').toLowerCase() === n) return l[i]; return shift; }
  function polos(s) { return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function cleanCode(s) { return String(s || '').toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9.,;\/-]/g, ''); }
  function tglSjbValid(t) { var n = t.match(/../g).map(Number), d = new Date(2000 + n[0], n[1] - 1, n[2], n[3], n[4], n[5]); return d.getMonth() === n[1] - 1 && d.getDate() === n[2] && n[3] < 24 && n[4] < 60 && n[5] < 60; }
  function parseBarcode1(raw) {
    var s = cleanCode(raw).replace(',', '.'), hasil = null;
    [5, 4, 6].some(function (n) {
      var m = s.match(new RegExp('^([A-Z][A-Z0-9](\\d{12}))(\\d{' + n + '})(\\d{1,3}\\.\\d{1,3})$')); if (!m || !tglSjbValid(m[2])) return false;
      var berat = parseFloat(m[4]); if (!(berat >= 1 && berat <= 150)) return false;
      hasil = { sjb: m[1], waktu: m[2], kodeTransportir: m[3], beratBersih: berat, bulat: /\.0+$/.test(m[4]) || berat < 20 }; return true;
    });
    return hasil;
  }
  var KODE_RUTE = ['Z11', 'XT1', 'XU7', 'Z32'];
  function parseBarcode2(raw) {
    var s = cleanCode(raw), p = null;
    for (var i = 0; i < KODE_RUTE.length && !p; i++) { var m = s.match(new RegExp('^([A-Z]{1,2}\\d{1,4}[A-Z]{0,3}|WHL\\d{3,4})' + KODE_RUTE[i] + '(\\d{6,10}?)([A-Z].*)?$')); if (m) p = { noPolisi: m[1], kodeRute: KODE_RUTE[i], kodeProduk: m[2], sopir: m[3] || '' }; }
    if (!p) { var m2 = s.match(/^([A-Z]{1,2}\d{1,4}[A-Z]{0,3}|WHL\d{3,4})([A-Z0-9]{3})(\d{8})([A-Z].*)?$/); if (!m2) return null; p = { noPolisi: m2[1], kodeRute: m2[2], kodeProduk: m2[3], sopir: m2[4] || '' }; }
    var asli = String(raw || '').toUpperCase().replace(/\s+/g, ' '), j = asli.lastIndexOf(p.kodeProduk), sisa = j >= 0 ? asli.slice(j + p.kodeProduk.length).trim() : '';
    if (p.sopir && sisa.replace(/ /g, '') === p.sopir) p.sopir = sisa; return p;
  }
  function unitScanBeda(p2, r) { var n = polos(p2 && p2.noPolisi); if (!n || !r) return false; if (/^WHL\d/.test(n)) return !!r.lambung && polos(r.lambung) !== n; return !!r.nopol && polos(r.nopol) !== n; }
  function nTon(v) { return (v === '' || v == null || isNaN(Number(v))) ? '' : Number(v); }
  function raguTonase(d, lama) {
    var kunci = ['tonMuat', 'tonBongkar', 'tonKm45'], label = { tonMuat: 'Tonase muat', tonBongkar: 'Tonase bongkar', tonKm45: 'Tonase KM 45' }, akhir = Object.assign({}, lama || {}, d), pesan = [];
    if (!kunci.some(function (k) { return d[k] !== undefined && nTon(d[k]) !== nTon(lama ? lama[k] : ''); })) return [];
    kunci.forEach(function (k) { var v = nTon(akhir[k]); if (v !== '' && v < 20) pesan.push(label[k] + ' ' + des(v) + ' t di bawah batas wajar 20 t.'); });
    var m = nTon(akhir.tonMuat), b = nTon(akhir.tonBongkar);
    if (m !== '' && b !== '' && Math.abs(m - b) > 5) pesan.push('Muat ' + des(m) + ' t vs bongkar ' + des(b) + ' t, selisih ' + des(Math.round(Math.abs(m - b) * 100) / 100) + ' t (lebih dari 5 t).');
    return pesan;
  }
  function selisih(d) { var m = Number(d.tonMuat) || 0, b = Number(d.tonBongkar) || 0; return (m && b) ? Math.round((m - b) * 100) / 100 : 0; }
  function ruteMip(r) { return /^\s*mip\b/i.test((r && r.rute) || ''); }
  function ruteBsr107(r) { return /^\s*bsr\s*-\s*107/i.test(r.rute || ''); }
  function sjbJamBongkar(r) { return /^s*bsr/i.test((r && r.rute) || ''); } /* sama persis dengan halaman web */
  /** Periksa isian (urutan & kalimat = kirimDO halaman web). Balik {galat, kolom} = belum bisa; {d, ragu:[...], yakinTonase} = boleh, tanyakan dulu kalau ada ragu. */
  function periksa(r, d, scan, cekTon, shiftList, kini) {
    d = Object.assign({}, d); var ubah = {};
    if (d.tonMuat > 100 || d.tonBongkar > 100) return { galat: 'Tonase di atas 100 ton — cek koma desimalnya (mis. 57,12).', kolom: 'tonBongkar' };
    if ((d.sjb !== '' || d.tonBongkar !== '') && !d.tglLapor) {
      var sk = shiftKerja(kini); ubah.tglLapor = sk.tgl; if (!d.shiftLapor) ubah.shiftLapor = ejaanShift(shiftList, sk.shift);
      return { galat: 'Tanggal lapor DO kosong — diisi otomatis ' + tglPendek(sk.tgl) + ' ' + sk.shift + '. Periksa lalu simpan lagi.', kolom: 'tglLapor', isi: ubah };
    }
    var pS = ruteMip(r) ? null : parseBarcode1(scan && scan.b1) || (function () { var m = String(d.sjb || '').toUpperCase().match(/^[A-Z][A-Z0-9](\d{6})(\d{6})$/); return m && tglSjbValid(m[1] + m[2]) ? { waktu: m[1] + m[2] } : null; })();
    if (pS) { var w = pS.waktu.match(/../g), kS = sjbJamBongkar(r) ? 'tglBongkar' : 'tglMuat'; if (!d[kS]) d[kS] = '20' + w[0] + '-' + w[1] + '-' + w[2]; }
    var salah = ['jamMuat', 'jamBongkar'].filter(function (k) { return jam24(d[k]) === null; });
    if (salah.length) return { galat: 'Jam ' + salah.map(function (k) { return k === 'jamMuat' ? 'muat' : 'bongkar'; }).join(' & ') + ' belum benar — pakai format 24 jam, mis. 06:30 / 18:45.', kolom: salah[0] };
    ['jamMuat', 'jamBongkar'].forEach(function (k) { d[k] = jam24(d[k]); });
    var ragu = [], o = r.opsi;
    if (o && !d.jalur && o.wajib) ragu.push('Jalur (' + o.pilihan.map(function (x) { return x.j; }).join(' / ') + ') belum dipilih.');
    if (ruteBsr107(r) && !d.noDoManual && (d.sjb !== '' || d.tonBongkar !== '')) return { galat: 'No. DO Manual wajib diisi untuk rute BSR - 107.', kolom: 'noDoManual' };
    if (ruteMip(r)) {
      if (d.tonKm45 > 100) return { galat: 'Tonase KM 45 di atas 100 ton — cek koma desimalnya.', kolom: 'tonKm45' };
      var kosong = []; if (d.sjbMuat === '' && d.tonMuat !== '') kosong.push('No. SJB Muat'); if (d.sjbKm45 === '' && d.tonKm45 !== '') kosong.push('No. SJB KM 45'); if (d.sjbKm45 !== '' && d.tonKm45 === '') kosong.push('Tonase KM 45');
      if (kosong.length) ragu.push('Timbangan MIP belum lengkap: ' + kosong.join(', ') + '.');
    }
    if (d.sjb === '' && d.tonBongkar === '') ragu.push('No. SJB dan tonase bongkar masih kosong — trip ini akan tetap berstatus belum lapor DO.');
    else if (d.sjb === '') ragu.push('Tonase bongkar diisi tapi No. SJB masih kosong.');
    else if (d.tonBongkar === '') ragu.push('No. SJB diisi tapi tonase bongkar masih kosong.');
    var ton = raguTonase(d, r), s = selisih(Object.assign({}, r, d));
    if (!ton.length && Math.abs(s) > 2) ragu.push('Selisih tonase ' + des(s) + ' ton (muat ' + des(d.tonMuat) + ' vs bongkar ' + des(d.tonBongkar) + ').');
    if (d.tglBongkar && r.tglAmbil && d.tglBongkar < r.tglAmbil) ragu.push('Tanggal bongkar lebih awal dari tanggal ambil UJ.');
    if (cekTon && polos(d.sjb) === polos(cekTon.sjb) && d.tonBongkar !== '' && Math.abs(Number(d.tonBongkar) - cekTon.nilai) < 0.005) ragu.push('Tonase bongkar ' + des(d.tonBongkar) + ' t SAMA dengan berat barcode yang angka komanya hilang. Sudah dicek di kertas DO memang ' + des(d.tonBongkar) + ' t?');
    var s2 = parseBarcode2(scan && scan.b2); if (s2 && unitScanBeda(s2, r)) ragu.push('No. Polisi di DO hasil scan (' + s2.noPolisi + ') beda dengan unit trip ini (' + (r.nopol || r.lambung) + ').');
    return { d: d, ragu: ragu, ton: ton, yakinTonase: ton.length > 0 };
  }

  /* ---------- jaringan ---------- */
  function punya() { return !!(K.INPUTDO && API && API.Pusat && API.Pusat.punya && API.Pusat.punya(FN)); }
  function pengawasMtb(u) { var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); return !!(u && u.peran === 'pengawas' && s && s.kode === 'MTB'); } /* pengawas-inputdo-mtb-19des: Reza "admin dan pengawas bro" - pengawas ikut, HANYA site MURATARA */
  function boleh(S) { S = S || sesi(); var u = S && S.user; return !!(u && (PERAN.indexOf(u.peran) >= 0 || pengawasMtb(u)) && punya()); }
  function panggil(fn, data, ms, siapa) {
    var S = siapa || sesi() /* bersih-bug-23des: kiriman tetap atas nama yang mengetuk Simpan */, habis = new Promise(function (_, g) { setTimeout(function () { g(new Error('Server lama menjawab. Cek sinyal lalu coba lagi.')); }, ms || 60000); });
    return Promise.race([fetch(K.INPUTDO, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ api: 'admin', fn: fn, args: [S && S.tokenPusat, data || {}] }), redirect: 'follow', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('Server tidak menjawab (' + r.status + ').'); return r.json(); }, function () { throw new Error('Tidak tersambung. Cek sinyal lalu coba lagi.'); })
      .then(function (b) { if (b && b.ok && b.hasil) return b.hasil; var e = new Error((b && (b.pesan || b.error)) || 'Layar Administrasi belum aktif di server.'); e.belum = !(b && b.sibuk); e.pasti = !!(b && (b.sibuk || b.mati || /terlalu besar/i.test(b.pesan || ''))); /* bersih-bug-23des: pasti = server menolak sebelum menyimpan */ throw e; }), habis]);
  }
  function habisSesi(h) { if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return true; } return false; }
  function ambil(fn, data, jadi) {
    var no = ++urut; memuat = fn; galat = ''; gambar();
    return panggil(fn, data).then(function (h) { if (no !== urut || !el) return; memuat = ''; if (habisSesi(h)) return; if (!h.ok) { galat = h.pesan || 'Gagal memuat.'; } else { PERIODE = h.periode || PERIODE; jadi(h); } gambar(); },
      function (e) { if (no !== urut || !el) return; memuat = ''; galat = e.message; gambar(); });
  }
  function muatAntre(segar) { return ambil('awal', { periode: PERIODE, segar: !!segar }, function (h) { D = h; rkpMuat(segar); /* rekap-bayung-hilang-22des */ }); }
  function muatRiwayat(hal, segar) { return ambil('riwayat', { periode: PERIODE, saring: SR, hal: hal || 0, segar: !!segar }, function (h) { if (hal && RW) h.trip = RW.trip.concat(h.trip); RW = h; }); }
  function muatLihat(j, segar) { LH = LH && LH.jenis === j ? LH : { jenis: j, d: null }; return ambil('lihat', { periode: PERIODE, jenis: j, segar: !!segar }, function (h) { LH = { jenis: j, d: h }; }); }
  function muatUlang(segar) { if (SUB === 'lihat') return muatLihat(LH.jenis, segar); if (TAB === 'uj') return UJ().masukTab(segar); if (TAB === 'riwayat') return muatRiwayat(0, segar); return muatAntre(segar); }
  function K_() { var k = (TAB === 'uj' && UK) || D || RW || (LH && LH.d) || UK || {}; if (k.saya) ADMIN = !!k.saya.isi; return k; }
  function isiBoleh() { var k = K_(); return !!(k.saya && k.saya.isi); }

  /* ---------- gaya ---------- */
  function gaya() {
    if (document.getElementById('admGaya')) return; var s = document.createElement('style'); s.id = 'admGaya';
    s.textContent = '.admLapis .ksnIsi{padding-bottom:calc(96px + env(safe-area-inset-bottom));overflow-x:hidden}.admLapis .kartu{min-width:0;box-sizing:border-box;max-width:100%}.admSeg{grid-template-columns:repeat(3,1fr);margin:0 0 12px}.admSeg button{min-width:0}'
      + '.admAtas{display:flex;gap:8px;align-items:center;margin-bottom:10px}.admAtas select{flex:1;min-width:0}.admLapis select.isian,.admLapis input.isian{font-size:16px;min-height:48px;padding:10px 12px;box-sizing:border-box}.admAtas .tKecil{flex:none;min-height:48px}'
      + '.admHit{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:10px}.admHit button{background:var(--panel);color:var(--teks);border:2px solid transparent;border-radius:16px;padding:10px 4px;box-shadow:var(--bayang);min-height:64px}.admHit button.on{border-color:var(--utama)}.admHit b{display:block;font-size:22px;font-variant-numeric:tabular-nums}.admHit span{font-size:11.5px;color:var(--redup);line-height:1.25;display:block}'
      + '.admDaftar{display:grid;gap:10px}.admTrip{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;width:100%;text-align:left;background:var(--panel);color:var(--teks);border:0;border-radius:18px;padding:13px 14px;box-shadow:var(--bayang);font:inherit;min-width:0;cursor:pointer}'
      + '.admTrip .a{display:flex;gap:8px;align-items:flex-start;justify-content:space-between}.admTrip .a b{font-size:16px;overflow-wrap:anywhere}.admTrip .m{font-size:13px;color:var(--redup);line-height:1.5;margin-top:3px;overflow-wrap:anywhere}.admTrip .m strong{color:var(--teks)}.admTrip .chip{font-size:11.5px;padding:4px 8px;flex:none}.admTanda{font-size:12.5px;line-height:1.45;margin-top:6px;font-weight:650}.admTanda.k{color:var(--tKuning)}.admTanda.m{color:var(--tMerah)}.admTanda.h{color:var(--tHijau)}'
      + '.admGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 10px}.admGrid .penuh{grid-column:1/-1}.admGrid label,.admLb{display:block;font-size:12.5px;font-weight:700;color:var(--redup);margin:0 0 5px}.admGrid .isian{width:100%;min-width:0}.admGrid input[type=date]{-webkit-appearance:none;appearance:none}.admKap{text-transform:uppercase}.admSalah{border-color:var(--merah)!important}.admOto{border-color:var(--hijau)!important}'
      + '.admRinci{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px;margin-top:10px}.admRinci small{display:block;font-size:12px;color:var(--redup)}.admRinci b{font-size:14.5px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.admInfo{border-radius:14px;background:var(--panel2);padding:11px 13px;font-size:13.5px;line-height:1.5;margin:0 0 12px;overflow-wrap:anywhere;border:1px solid var(--garis)}.admInfo.k{border-color:var(--kuning)}.admInfo.m{border-color:var(--merah)}.admInfo.h{border-color:var(--hijau)}'
      + '.admBawah{position:absolute;left:0;right:0;bottom:0;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:var(--nav);border-top:1px solid var(--garis);z-index:3}.admBawah .tUtama{margin:0 auto;max-width:1150px;display:block}.admPintu{display:flex;width:100%;align-items:center;gap:10px;min-height:56px;text-align:left;background:none;border:0;border-top:1px solid var(--garis);color:var(--teks);font:inherit;padding:8px 0;border-radius:0;cursor:pointer}.admPintu:first-of-type{border-top:0}.admPintu .t{flex:1;min-width:0}.admPintu b{display:block;font-size:15px}.admPintu small{color:var(--redup);font-size:12.5px;line-height:1.4;display:block}'
      + '.admTanya{position:absolute;inset:0;background:rgba(8,14,22,.55);display:flex;align-items:flex-end;justify-content:center;z-index:9}.admTanya .bx{background:var(--panel);border-radius:24px 24px 0 0;padding:18px 16px calc(16px + env(safe-area-inset-bottom));width:100%;max-width:560px;max-height:82%;overflow:auto}.admTanya li{margin:0 0 8px;line-height:1.5;font-size:14.5px}.admTanya ul{margin:10px 0 14px;padding-left:20px}.admDua{display:grid;grid-template-columns:1fr 1fr;gap:10px}.admDua button{min-height:50px;margin:0}'
      + '.admUji{color:var(--redup);font-size:13px;margin:2px 2px 10px;line-height:1.45}.admLapis button:focus-visible,.admLapis .isian:focus-visible{outline:3px solid var(--aksen);outline-offset:2px}.admAngka{font-variant-numeric:tabular-nums;white-space:nowrap}'
      + '.admLapis .tUtama.admScan{width:100%;min-height:58px;font-size:17px;margin:2px 0 8px}.admPil{display:grid;grid-template-columns:1fr 1fr;gap:8px}.admPil button{min-height:46px;margin:0}.admPil .satu:last-child:nth-child(odd){grid-column:1/-1}.admBr{display:flex;gap:10px;align-items:center;border-top:1px solid var(--garis);padding:10px 0;min-height:44px}.admBr:first-of-type{border-top:0}.admBr .t{flex:1;min-width:0}.admBr small{display:block;font-size:12.5px;color:var(--redup);font-weight:700;margin-bottom:1px}.admBr .n{display:block;font-size:18px;font-weight:800;line-height:1.3;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.admBr .chip{display:inline-block;margin:5px 5px 0 0;font-size:12px;padding:4px 9px}.admBr .tKecil{flex:none;min-height:44px;margin:0}.admBr.admFt .n{color:var(--tKuning)}'
      + '.admNota{font-size:13px;line-height:1.45;font-weight:700;color:var(--tMerah);margin:5px 0 0}.admNota:empty{display:none}.admAsal{color:var(--tKuning);font-weight:800}.admJam{display:grid;grid-template-columns:1fr auto 1fr;gap:5px;align-items:center}.admGrid .admJam .isian{padding:10px 4px;text-align:center;text-align-last:center}.admCocok{display:flex;gap:12px;align-items:center;width:100%;text-align:left;font:inherit;font-weight:750;font-size:15.5px;line-height:1.4;color:var(--teks);background:var(--panel);border:2px solid var(--kuning);border-radius:16px;padding:12px 13px;min-height:60px;margin:0 0 12px;cursor:pointer}.admCocok i{flex:none;width:28px;height:28px;border-radius:8px;border:2px solid var(--kuning);display:grid;place-items:center;font-style:normal;font-size:20px;line-height:1}.admCocok.on,.admCocok.on i{border-color:var(--hijau)}.admCocok.on i{color:var(--tHijau)}.admLapis .admMalam{border:2px solid var(--kuning);font-size:14.5px;line-height:1.5}.admMalam .admDua{margin-top:10px}.admLapis .admMalam:empty{display:none}.admLapis h3.admJd{font-size:16.5px;margin:0 0 10px}@media(max-width:359px){.admLapis .admGrid{grid-template-columns:minmax(0,1fr)}}'
      + '@media(min-width:900px){.admDaftar{grid-template-columns:repeat(auto-fill,minmax(340px,1fr))}.admGrid{grid-template-columns:repeat(4,minmax(0,1fr))}.admRinci{grid-template-columns:repeat(4,minmax(0,1fr))}.admSaring{grid-template-columns:repeat(3,minmax(0,1fr))}.admTanya{align-items:center}.admTanya .bx{border-radius:24px}.admHit{max-width:640px}.admSeg{max-width:560px}}'
      + '@media(max-width:359px){.admHit{grid-template-columns:repeat(2,1fr)}}@media(prefers-reduced-motion:reduce){.admLapis *{animation:none!important;transition:none!important}}';
    document.head.appendChild(s);
  }

  /* ---------- gambar ---------- */
  function chipSt(r) { return r.st === 'retur' ? '<span class="chip merah">Retur</span>' : r.st === 'kejadian' ? '<span class="chip kuning">Kejadian ' + esc(r.kej.toLowerCase()) + '</span>' : r.st === 'tunggu' ? '<span class="chip kuning">Belum lapor</span>' : '<span class="chip hijau">Selesai</span>'; }
  function chipUmur(r) { return r.pending ? '<span class="chip merah">Kejadian pending</span>' : '<span class="chip' + (r.umur >= 3 ? ' kuning' : '') + '">' + (r.umur > 0 ? r.umur + ' hari' : 'Hari ini') + '</span>'; }
  function kartuAntre(r) {
    return '<button type="button" class="admTrip' + (r.pending ? ' pending' : r.umur >= 3 ? ' lama' : '') + '" data-g="isi:' + esc(r.id) + '"><span class="a"><b>' + esc(r.lambung) + ' · ' + esc(r.driver) + '</b>' + chipUmur(r) + '</span>'
      + '<span class="m" style="display:block"><strong>' + esc(r.ruteLabel) + (r.opsi && r.jalur ? ' · ' + esc(r.jalur) : '') + '</strong> · ambil UJ ' + tglPendek(r.tglAmbil) + (r.shiftAmbil ? ' · ' + esc(r.shiftAmbil) : '') + '<br>' + esc(r.id) + (r.plat ? ' · ' + esc(r.plat) : '') + (r.periode !== PERIODE ? ' · periode ' + namaBulan(r.periode) : '')
      + '<br>UJ Rp ' + rp(r.uangJalan) + ' (kwt ' + esc(r.kwitansi || '-') + ') · solar ' + liter(r.solar) + ' (vcr ' + esc(r.voucher || '-') + (r.vcr ? ', rit ' + r.vcr.ke + '/' + r.vcr.n + ' voucher sama' : '') + ')</span>'
      + (r.foto ? '<span class="admTanda ' + (/^Data driver lengkap/.test(r.infoFoto) ? 'h' : 'k') + '" style="display:block">Foto DO ada. ' + esc(r.infoFoto) + '</span>' : '')
      + (r.lewat ? '<span class="admTanda m" style="display:block">' + r.lewat.n + ' trip lebih baru driver ini sudah lapor DO' + (r.lewat.sama ? ' (' + r.lewat.sama + ' rute sama)' : ' (rute lain)') + '. DO trip ini tertinggal, cek kertasnya.</span>' : '')
      + (r.pending ? '<span class="admTanda k" style="display:block">' + (r.sjb ? 'DO sudah masuk, tinggal selesaikan kejadian di halaman web.' : 'Menunggu DO sampai pool.') + '</span>' : '') + '</button>';
  }
  function kosong(t, s) { return '<div class="kartu"><div class="kosong">' + esc(t) + (s ? '<br><small>' + esc(s) + '</small>' : '') + '</div></div>'; }
  function bagGalat() { return '<div class="kartu" role="alert"><b>Belum bisa dimuat</b><p style="margin:6px 0 12px;line-height:1.5">' + esc(galat) + '</p><div class="admDua"><button type="button" class="tKecil" data-g="ulang">Coba lagi</button>' + (cpsMtb() ? '' : '<button type="button" class="tKecil" data-g="web">Buka versi web</button>') + '</div></div>'; /* isido-cps-mtb-19des */ }
  function bagMuat() { return '<div class="kartu" aria-live="polite"><div class="kosong"><span class="putar"></span> Memuat data DO…<br><small>Bisa 5 sampai 15 detik kalau datanya baru berubah.</small></div></div>'; }
  function atas() {
    var k = K_(), P = k.periodes || (PERIODE ? [PERIODE] : []);
    return '<div class="admAtas"><select class="isian" data-s="periode" aria-label="Bulan">' + (P.length ? P.map(function (p) { return '<option value="' + esc(p) + '"' + (p === PERIODE ? ' selected' : '') + '>' + namaBulan(p) + '</option>'; }).join('') : '<option>Memuat…</option>') + '</select><button type="button" class="tKecil" data-g="segar"' + (memuat ? ' disabled' : '') + '>Muat ulang</button></div>'
      + (k.saya ? '<p class="admUji">' + (k.saya.isi ? 'Masuk sebagai admin <b>' + esc(k.saya.nama) + '</b>.' : 'Akun kamu <b>hanya bisa melihat</b>.') + (k.tutup ? ' Bulan ini <b>sudah tutup buku</b>.' : '') + '</p>' : '');
  }
  function seg() { K_(); var uj = ADMIN && UJ(), ls = lainSembunyi(); return '<div class="segmen admSeg' + (uj && !ls ? ' empat' : '') + '" role="tablist"' + (ls && !uj ? ' style="grid-template-columns:repeat(2,minmax(0,1fr))"' : '') + '>' + [['antre', 'Isi DO']].concat(uj ? [['uj', 'Uang jalan']] : [], [['riwayat', 'Riwayat']], ls ? [] : [['lain', 'Lainnya']]).map(function (t) { return '<button type="button" role="tab" aria-selected="' + (TAB === t[0]) + '" class="' + (TAB === t[0] ? 'on' : '') + '" data-g="tab:' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>'; }
  function saringAntre() {
    var q = CARI.replace(/\s+/g, ' ').trim().toLowerCase();
    return antreL().filter(function (r) { if (SARING === 'lama' && r.umur < 3) return false; if (SARING === 'pending' && !r.pending) return false; if (SARING === 'foto' && !r.foto) return false;
      return !q || (r.id + ' ' + r.lambung + ' ' + r.driver + ' ' + r.kwitansi + ' ' + r.voucher).toLowerCase().indexOf(q) > -1; });
  }
  function daftarAntre() { var L = saringAntre(); return L.length ? L.map(kartuAntre).join('') : kosong(antreL().length ? 'Tidak ada yang cocok dengan pencarian / saringan.' : mulaiBaru() ? 'Belum ada trip dari antrean yang menunggu DO.' : 'Semua trip sudah lapor DO.'); }
  function halAntre() {
    if (!D) return galat ? bagGalat() : bagMuat(); var h = hitungD();
    return (galat ? bagGalat() : '') + rkpKotak() + '<div class="admHit">' + [['', h.tunggu, 'Menunggu DO'], ['lama', h.lama, '3 hari atau lebih'], ['foto', h.foto, 'Ada foto DO'], ['pending', h.pending, 'Kejadian pending']].map(function (x) { return '<button type="button" data-g="saring:' + x[0] + '" aria-pressed="' + (SARING === x[0]) + '" class="' + (SARING === x[0] ? 'on' : '') + '"><b>' + x[1] + '</b><span>' + x[2] + '</span></button>'; }).join('') + '</div>'
      + '<input class="isian" type="search" data-s="cari" placeholder="Cari lambung, driver, trip, kwitansi, voucher" aria-label="Cari trip" value="' + esc(CARI) + '" style="margin-bottom:12px"><div class="admDaftar" id="admAntre">' + daftarAntre() + '</div>';
  }
  function pilihan(k, L, semua) { return '<select class="isian" data-s="' + k + '">' + '<option value="">' + semua + '</option>' + L.map(function (o) { var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (SR[k] === v ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>'; }
  function ton(n) { var t = des(n); return t ? t + ' t' : '-'; }
  function estTeks(r) { return r.est === null || r.est === '' || r.est === undefined ? '-' : 'Rp ' + rp(r.est) + (r.kej === 'KANTOR' ? ' (KANTOR)' : ''); }
  function kartuRiwayat(r) {
    return '<button type="button" class="admTrip ' + (r.st === 'beres' ? 'beres' : r.st === 'tunggu' ? 'lama' : 'pending') + '" data-g="rinci:' + esc(r.id) + '"><span class="a"><b>' + esc(r.lambung) + ' · ' + (r.kej === 'KANTOR' ? 'KANTOR (' + esc(r.driver) + ')' : esc(r.driver)) + '</b>' + chipSt(r) + '</span><span class="m" style="display:block"><strong>' + esc(r.rute) + '</strong> · ' + esc(r.id) + ' · UJ ' + tglPendek(r.tglAmbil) + (r.tglBongkar ? ' · bongkar ' + tglPendek(r.tglBongkar) : '')
      + '<br>SJB ' + esc(r.sjb || '-') + ' · muat ' + ton(r.tonMuat) + ' · bongkar ' + ton(r.tonBongkar) + '<br>Est. gaji <strong>' + estTeks(r) + '</strong>' + (r.bayar ? ' · sudah dibayar' : r.adaDo ? ' · belum dibayar' : '') + '</span></button>';
  }
  function halRiwayat() {
    var P = (RW && RW.pilihan) || { rute: [], lambung: [], shift: [] }, n = ['status', 'dari', 'sampai', 'shift', 'rute', 'lambung'].filter(function (k) { return SR[k]; }).length;
    return gajiMtbTombol(false) + eksBayTombol(false) + '<input class="isian" type="search" data-s="rcari" placeholder="Cari trip, lambung, driver, SJB, kwitansi, voucher" aria-label="Cari riwayat" value="' + esc(SR.cari) + '" style="margin-bottom:10px"><button type="button" class="tKecil" data-g="saringBuka" aria-expanded="' + srBuka + '" style="margin-bottom:12px;min-height:44px">' + (srBuka ? 'Tutup saringan' : 'Saringan' + (n ? ' (' + n + ' aktif)' : '')) + '</button>'
      + (srBuka ? '<div class="kartu"><div class="admGrid admSaring"><div><label>Status</label>' + pilihan('status', [['tunggu', 'Belum lapor DO'], ['beres', 'Selesai'], ['retur', 'Retur'], ['kejadian', 'Kejadian'], ['belumbayar', 'Belum dibayar'], ['sudahbayar', 'Sudah dibayar']], 'Semua status') + '</div><div><label>Shift input</label>' + pilihan('shift', P.shift, 'Semua shift') + '</div><div><label>Tanggal input dari</label><input class="isian" type="date" data-s="dari" value="' + esc(SR.dari) + '"></div><div><label>Sampai</label><input class="isian" type="date" data-s="sampai" value="' + esc(SR.sampai) + '"></div><div><label>Rute</label>' + pilihan('rute', P.rute, 'Semua rute') + '</div><div><label>Lambung</label>' + pilihan('lambung', P.lambung, 'Semua lambung') + '</div></div><p class="admUji" style="margin:10px 0 0">Tanggal input = tanggal ambil UJ atau tanggal lapor DO.</p><div class="admDua" style="margin-top:12px"><button type="button" class="tKecil" data-g="saringHapus">Kosongkan</button><button type="button" class="tUtama" style="min-height:50px;font-size:16px" data-g="saringPakai">Terapkan</button></div></div>' : '')
      + (galat ? bagGalat() : !RW ? bagMuat() : mulaiBaru() ? riwayatBaru(false) : '<p class="admUji" aria-live="polite">' + (memuat && RW ? 'Memuat… ' : '') + RW.jumlah + ' trip ' + namaBulan(RW.periode) + (n || SR.cari ? ' (tersaring)' : '') + '</p><div class="admDaftar">' + (RW.trip.length ? RW.trip.map(kartuRiwayat).join('') : kosong('Tidak ada trip yang cocok.')) + '</div>' + (RW.adaLagi ? '<button type="button" class="tKecil" data-g="lagi" style="width:100%;min-height:50px;margin-top:12px"' + (memuat ? ' disabled' : '') + '>Tampilkan lagi (' + (RW.jumlah - RW.trip.length) + ' trip)</button>' : ''));
  }
  var LIHAT = [['voucher', 'Voucher solar saja', 'Voucher solar di luar trip'], ['retur', 'Retur ke kantor', 'Saldo solar & uang jalan yang belum ditarik'], ['batal', 'Trip dibatalkan', 'Daftar & riwayat pembatalan'], ['tarif', 'Tarif rute', 'Uang jalan, borongan, solar standar']];
  function pintu(g, b, s) { return '<button type="button" class="admPintu" data-g="' + g + '"><span class="t"><b>' + esc(b) + '</b><small>' + esc(s) + '</small></span>' + (g === 'web' ? '<span class="chip web">Web</span>' : '') + ikon('kanan') + '</button>'; }
  function halLain() {
    if (lainSembunyi()) return '';
    var kb = ADMIN && KB();
    if (cpsMtb()) return (kb ? '<h2 class="bag">Kerjakan di app</h2><div class="kartu">' + pintu('kasbon', 'Kasbon & cicilan HP', 'ACC dan bukti transfer ajuan, catat kasbon, cicilan HP') + '</div>' : '') + '<h2 class="bag">Lihat di app</h2><div class="kartu">' + LIHAT.map(function (x) { return pintu('lihat:' + x[0], x[1], x[2]); }).join('') + '</div>'; /* isido-cps-mtb-19des */
    return (kb ? '<h2 class="bag">Kerjakan di app</h2><div class="kartu">' + pintu('kasbon', 'Kasbon & cicilan HP', 'ACC dan bukti transfer ajuan, catat kasbon, cicilan HP') + '</div>' : '') + '<h2 class="bag">Lihat di app</h2><div class="kartu">' + LIHAT.map(function (x) { return pintu('lihat:' + x[0], x[1], x[2]); }).join('') + '</div><h2 class="bag">Masih di halaman web</h2><div class="kartu">'
      + (ADMIN && UJ() ? [] : [['Uang jalan & voucher', 'Input uang jalan, cetak kwitansi & voucher, edit / batal trip']]).concat([['Retur & kejadian', 'Catat retur, kejadian, dan biaya tambahan'], ['HP jadi scanner', 'Scan kamera & foto sudah ada di Isi DO'], ['Kasbon & cicilan HP', 'Input admin. Ajuan & persetujuan sudah ada di menu Kasbon app']].filter(function (x) { return !(kb && /^Kasbon/.test(x[0])); }).concat([['Gaji, tutup buku & buku besar', 'Hitung gaji, slip, status bayar, bonus BSR-107'], ['Nota kas & jasa', 'Bayar, revisi, laporan. Ajuan sudah ada di menu Nota app'], ['Export & laporan shift', 'Excel dan PDF']])).map(function (x) { return pintu('web', x[0], x[1]); }).join('') + '</div><p class="admUji">Halaman web membuka login admin seperti biasa.</p>';
  }
  function halLihat() {
    var j = LH.jenis, d = LH.d; if (!d) return galat ? bagGalat() : bagMuat(); var R = d.ringkas, t = galat ? bagGalat() : '';
    function baris(a, b, m, kls, ke) { var t = ke && ADMIN && UJ() ? 'button' : 'div'; return '<' + t + ' class="admTrip ' + (kls || '') + '"' + (t === 'button' ? ' type="button" data-g="' + esc(ke) + '"' : ' style="cursor:default"') + '><span class="a"><b>' + a + '</b>' + (b || '') + '</span><span class="m" style="display:block">' + m + '</span></' + t + '>'; }
    if (j === 'voucher') return t + '<div class="kartu"><div class="admRinci" style="margin:0"><div><small>Catatan</small><b>' + R.n + '</b></div><div><small>Ditanggung driver</small><b>' + liter(R.driver.liter) + ' · Rp ' + rp(R.driver.rp) + '</b></div><div><small>Ditanggung kantor</small><b>' + liter(R.kantor.liter) + ' · Rp ' + rp(R.kantor.rp) + '</b></div></div></div><div class="admDaftar">' + (d.isi.length ? d.isi.map(function (v) { return baris(esc(v.lambung) + ' · ' + liter(v.solar), v.batal === true ? '<span class="chip merah">Batal</span>' : '<span class="chip' + (v.tanggung === 'KANTOR' ? ' kuning' : '') + '">' + esc(v.tanggung) + '</span>', tglPendek(v.tgl) + (v.shift ? ' · ' + esc(v.shift) : '') + ' · ' + esc(v.driver || '—') + '<br>Voucher ' + esc(v.voucher || '-') + (v.ket ? '<br>' + esc(v.ket) : ''), '', 'ujVcr:' + v.id); }).join('') : kosong('Belum ada voucher solar lepas bulan ini.')) + '</div>';
    if (j === 'retur') return t + '<div class="admInfo">Saldo belum ditarik: solar <b>' + liter(R.solar) + '</b> (di tangki unit masing-masing), uang jalan <b>Rp ' + rp(R.uj) + '</b> (di kantor).</div><div class="admDaftar">' + (d.isi.length ? d.isi.map(function (r) { var kt = /^DITANGGUNG KANTOR/i.test(r.catatan || ''); return baris(esc(r.lambung) + ' · ' + esc(r.driver), r.batal === true ? '<span class="chip merah">Batal</span>' : kt ? '<span class="chip kuning">Kantor</span>' : '', tglPendek(r.tgl) + ' · ' + esc(r.idTrip) + '<br>Solar harus ' + liter(r.solarHarus) + ', fisik ' + liter(r.solarFisik) + (r.selL ? ', selisih ' + (r.selL > 0 ? '+' : '') + liter(r.selL) + (kt ? ' (kantor)' : ' · ' + (r.selRp > 0 ? '+' : '−') + 'Rp ' + rp(Math.abs(r.selRp))) : ', pas') + '<br>UJ harus Rp ' + rp(r.ujHarus) + ', kembali Rp ' + rp(r.ujKembali) + (r.kasbon > 0 ? ', kasbon Rp ' + rp(r.kasbon) : '') + '<br><strong>Saldo ' + liter(r.saldoSolar) + ' · Rp ' + rp(r.saldoUj) + '</strong>' + (r.riwayat ? '<br>' + esc(r.riwayat) : '') + (r.catatan ? '<br>' + esc(r.catatan) : '')); }).join('') : kosong('Belum ada retur.')) + '</div>';
    if (j === 'batal') return t + '<div class="admDaftar">' + (d.isi.length ? d.isi.map(function (r) { return baris(esc(r.lambung) + ' · ' + esc(r.driver), '<span class="chip merah">Batal</span>', esc(r.id) + ' · ' + tglPendek(r.tglAmbil) + ' · ' + esc(r.rute) + '<br>UJ Rp ' + rp(r.uangJalan) + ' (kwt ' + esc(r.kwitansi || '-') + ') · solar ' + liter(r.solar) + (r.sjb ? ' · SJB ' + esc(r.sjb) : '') + '<br>' + esc(String(r.keterangan || '').replace(/^DIBATALKAN:\s*/, '')), '', 'ujDariBatal:' + r.id); }).join('') : kosong('Tidak ada trip dibatalkan bulan ini.')) + '</div>' + (d.log.length ? '<h2 class="bag">Riwayat batal & pulih</h2><div class="admDaftar">' + d.log.map(function (x) { return baris(esc(x.id) + ' · ' + esc(x.lambung), '<span class="chip ' + (x.aksi === 'BATAL' ? 'merah' : 'hijau') + '">' + (x.aksi === 'BATAL' ? 'Dibatalkan' : 'Dipulihkan') + '</span>', esc(x.waktu) + ' · ' + esc(x.admin || '—') + '<br>' + esc(x.driver) + (x.alasan ? '<br>' + esc(x.alasan) : '')); }).join('') + '</div>' : '');
    return t + '<div class="admDaftar">' + (d.isi.length ? d.isi.map(function (x) { var B = [x.b1, x.b2, x.b3].filter(function (v) { return Number(v) > 0; }).map(function (v) { return 'Rp ' + rp(v); }).join(' / '); return baris(esc(x.rute), x.tebakan ? '<span class="chip kuning">Tebakan</span>' : '', [x.jenis || 'Semua jenis unit', x.jalur ? 'jalur ' + x.jalur : 'semua jalur'].map(esc).join(' · ') + '<br>Uang jalan <strong>Rp ' + rp(x.uangJalan) + '</strong> · solar standar ' + liter(x.solarStandar) + '<br>Borongan ' + (B || '-') + ' per ton'); }).join('') : kosong('Belum ada tarif rute.')) + '</div>';
  }
  function kotak(a, b) { return '<div><small>' + a + '</small><b>' + b + '</b></div>'; }
  function ringkasTrip(r) {
    return '<div class="admRinci">' + kotak('Ambil UJ', tglPendek(r.tglAmbil) + (r.shiftAmbil ? ' · ' + esc(r.shiftAmbil) : '')) + kotak('Rute', esc(r.rute) + (r.opsi && r.jalur ? ' · ' + esc(r.jalur) : '')) + kotak('Plat nomor', esc(r.plat || '-') + (r.platOto ? ' (otomatis)' : '')) + kotak('Uang jalan', 'Rp ' + rp(r.uangJalan) + (r.kwitansi ? '<br>' + esc(r.kwitansi) : '')) + kotak('Solar diambil', liter(r.solar) + (Number(r.solarKantor) ? ' (kantor ' + liter(r.solarKantor) + ')' : '') + (r.voucher ? '<br>' + esc(r.voucher) : '')) + kotak('Borongan', 'Rp ' + rp(r.hargaBorongan) + ' per ton') + '</div>';
  }
  function halRinci() {
    var r = RC; return '<div class="kartu"><div class="admTrip" style="box-shadow:none;border:0;padding:0;cursor:default"><span class="a"><b>' + esc(r.lambung) + ' · ' + esc(r.driver) + '</b>' + chipSt(r) + '</span></div>' + ringkasTrip(r) + (r.keterangan ? '<div class="admInfo" style="margin:12px 0 0">' + esc(r.keterangan) + '</div>' : '') + '</div>'
      + '<h2 class="bag">Data DO</h2><div class="kartu"><div class="admRinci" style="margin:0">' + kotak('Lapor DO', r.tglLapor ? tglPendek(r.tglLapor) + (r.shiftLapor ? ' · ' + esc(r.shiftLapor) : '') : '-') + kotak('No. SJB', esc(r.sjb || '-')) + kotak('Muat', (r.tglMuat ? tglPendek(r.tglMuat) : '-') + (r.jamMuat ? ' ' + esc(r.jamMuat) : '')) + kotak('Bongkar', (r.tglBongkar ? tglPendek(r.tglBongkar) : '-') + (r.jamBongkar ? ' ' + esc(r.jamBongkar) : '')) + kotak('Tonase muat', ton(r.tonMuat)) + kotak('Tonase bongkar', ton(r.tonBongkar)) + kotak('Selisih', (des(r.selisih) || '0,00') + ' t')
      + (r.opsi ? kotak('No. DO manual', esc(r.noDoManual || '-')) + kotak('ROOM', esc(r.room || '-')) : '') + (r.sjbMuat || r.sjbKm45 ? kotak('SJB muat', esc(r.sjbMuat || '-')) + kotak('SJB KM 45', esc(r.sjbKm45 || '-') + (r.tonKm45 !== '' ? ' · ' + des(r.tonKm45) + ' t' : '')) : '') + '</div></div>'
      + '<h2 class="bag">Hitungan</h2><div class="kartu"><div class="admRinci" style="margin:0">' + kotak('Total borongan', 'Rp ' + rp(r.kej === 'DRIVER' ? 0 : r.totalBorongan)) + kotak('Harga solar', 'Rp ' + rp(r.hargaSolar)) + kotak('Est. gaji', estTeks(r)) + kotak('Status bayar', r.bayar ? 'Dibayar ' + namaBulan(r.bayar.periode) + (r.bayar.oleh ? '<br>oleh ' + esc(r.bayar.oleh) : '') : r.adaDo ? 'Belum dibayar' : '-') + (r.periodeUj && r.periodeUj !== r.periode ? kotak('Periode', 'UJ ' + namaBulan(r.periodeUj) + ', gaji ' + namaBulan(r.periode)) : '') + kotak('Jam input', 'UJ ' + esc(r.jamUj || '-') + '<br>DO ' + esc(r.jamDo || '-')) + '</div></div>'
      + (r.foto ? '<button type="button" class="tKecil" data-g="foto" style="width:100%;min-height:50px;margin-bottom:10px">Lihat foto DO dari driver</button>' : '') + (ADMIN && UJ() ? '<button type="button" class="tKecil" data-g="ujDariRinci:' + esc(r.id) + '" style="width:100%;min-height:50px;margin-bottom:10px">Cetak, ubah uang jalan, batalkan</button><button type="button" class="tKecil" data-g="web" style="width:100%;min-height:50px">Retur dan kejadian: versi web</button>' : '<button type="button" class="tKecil" data-g="web" style="width:100%;min-height:50px">Edit uang jalan, cetak, retur, batal: versi web</button>') + (isiBoleh() && r.st !== 'retur' ? '<div class="admBawah"><button type="button" class="tUtama" data-g="isiRinci">Ubah data DO</button></div>' : '');
  }
  function kolom(k, l, o) {
    o = o || {}; var v = F.v[k] == null ? '' : F.v[k], kls = 'isian' + (o.kap ? ' admKap' : '') + (F.salah === k ? ' admSalah' : F.asal[k] ? ' admOto' : ''), id = 'adm_' + k, isi;
    if (o.pilih) isi = '<select id="' + id + '" class="' + kls + '" data-f="' + k + '"><option value="">— pilih —</option>' + (v && o.pilih.indexOf(v) < 0 ? [v] : []).concat(o.pilih).map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>';
    else if (o.jam) { var j = /^(\d\d)?:(\d\d)?$/.exec(v) || []; isi = '<div class="admJam">' + pilihJam(k, 'h', 24, j[1], id, kls, l) + '<b>:</b>' + pilihJam(k, 'm', 60, j[2], id + '_m', kls, l) + '</div>'; }
    else isi = '<input id="' + id + '" class="' + kls + '" data-f="' + k + '" autocomplete="off"' + (o.tgl ? ' type="date"' : o.des ? ' inputmode="decimal" placeholder="mis. 54,32"' : ' autocapitalize="characters" spellcheck="false"') + ' value="' + esc(v) + '">';
    return '<div' + (o.penuh ? ' class="penuh"' : '') + '><label for="' + id + '">' + esc(l) + (F.asal[k] === 'foto' && ada(k) ? ' <span class="admAsal" id="admA_' + k + '">dari foto, cek</span>' : '') + '</label>' + isi + '<p class="admNota" id="admN_' + k + '"></p></div>';
  }
  /* jam dipilih (24 jam), bukan diketik. Baru salah satu dipilih = '18:' -> ditolak pemeriksaan jam, tidak ditebak. */
  function pilihJam(k, p, n, v, id, kls, l) { var h = '<option value="">' + (p === 'h' ? 'Jam' : 'Mnt') + '</option>'; for (var i = 0; i < n; i++) { var x = ('0' + i).slice(-2); h += '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>'; } return '<select id="' + id + '" class="' + kls + '" data-j="' + k + '" data-p="' + p + '" aria-label="' + esc(l) + (p === 'h' ? ', jam' : ', menit') + '">' + h + '</select>'; }
  function infoJalur() { var o = F.r.opsi, j = F.v.jalur; if (!o) return ''; var p = o.pilihan.filter(function (x) { return x.j === j; })[0]; return !j ? (o.wajib ? 'Pilih jalur yang dilewati.' : '') : (p && p.solar ? 'Solar standar ' + liter(p.solar) + ' per rit' : '') + (j !== F.r.jalur ? ' (sebelumnya ' + (F.r.jalur || 'kosong') + ')' : ''); }
  function infoTon() { var m = bacaDes(F.v.tonMuat), b = bacaDes(F.v.tonBongkar), k = ruteMip(F.r) ? bacaDes(F.v.tonKm45) : '', t = []; if (k !== '') { if (m !== '') t.push('Muat ke KM 45: ' + des(Math.round((m - k) * 100) / 100) + ' t'); if (b !== '') t.push('KM 45 ke bongkar: ' + des(Math.round((k - b) * 100) / 100) + ' t'); } if (m !== '' && b !== '') t.push('Selisih tonase ' + des(selisih({ tonMuat: m, tonBongkar: b })) + ' t'); return t.join(' · ') || 'Borongan & gaji dihitung server sesudah disimpan.'; }
  /* ---------- isi DO simpel (app-isi-do-simpel-13des) ----------
   * F.asal[k] : 'foto' (foto / kiriman driver, WAJIB dicek) | 'scan' | 'oto' | 'ikut' | 'malam' ; kosong = diketik atau sudah tersimpan.
   * F.buka[k] : kolom terbuka (kosong, janggal, atau diminta Ubah). Sisanya tampil di ringkasan. */
  var NAMA = { tglLapor: 'Tanggal lapor', shiftLapor: 'Shift lapor', tglMuat: 'Tanggal muat', jamMuat: 'Jam muat', tglBongkar: 'Tanggal bongkar', jamBongkar: 'Jam bongkar', sjb: 'No. SJB', tonMuat: 'Tonase muat', tonBongkar: 'Tonase bongkar', noDoManual: 'No. DO manual', room: 'ROOM', jalur: 'Jalur', sjbMuat: 'No. SJB muat', sjbKm45: 'No. SJB KM 45', tonKm45: 'Tonase KM 45' };
  function kelompok() {
    var r = F.r, p = /port/i.test(r.rute) ? 'port' : 'bongkar';
    return [['Lapor DO', ['tglLapor', 'shiftLapor']]].concat(r.opsi ? [['No. DO manual', ['noDoManual']], ['ROOM', ['room']], ['Jalur', ['jalur']]] : [], [['Muat', ['tglMuat', 'jamMuat']], ['Bongkar', ['tglBongkar', 'jamBongkar']]],
      ruteMip(r) ? [['1. No. SJB muat', ['sjbMuat']], ['1. Tonase muat', ['tonMuat']], ['2. No. SJB KM 45', ['sjbKm45']], ['2. Tonase KM 45', ['tonKm45']], ['3. No. SJB ' + p, ['sjb']], ['3. Tonase ' + p, ['tonBongkar']]] : [['No. SJB', ['sjb']], ['Tonase muat', ['tonMuat']], ['Tonase bongkar', ['tonBongkar']]]);
  }
  function terlihat() { return kelompok().reduce(function (a, g) { return a.concat(g[1]); }, []); }
  function ada(k) { return String(F.v[k] == null ? '' : F.v[k]).trim() !== ''; }
  function geserTgl(t, n) { var p = String(t).split('-'); return isoTgl(new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + n)); }
  /** Jam bongkar lebih awal dari jam muat di tanggal yang sama = mungkin lewat tengah malam. Cuma ditawarkan. */
  function lewatMalam() { var v = F.v, a = jam24(v.jamMuat), b = jam24(v.jamBongkar); return !!(v.tglMuat && v.tglMuat === v.tglBongkar && a && b && b < a); }
  /** Tanggal bongkar kosong mengikuti tanggal muat, hanya kalau sudah ada data bongkar lain. */
  function ikutiTanggal() {
    var v = F.v, A = F.asal, s = A.tglBongkar; if (v.tglBongkar && s !== 'ikut' && s !== 'malam') return;
    if (!v.tglMuat || !(ada('sjb') || ada('tonBongkar') || ada('jamBongkar'))) { if (s === 'ikut' || s === 'malam') { v.tglBongkar = ''; delete A.tglBongkar; } return; }
    var a = jam24(v.jamMuat), b = jam24(v.jamBongkar); if (s === 'malam' && a && b && b < a) { v.tglBongkar = geserTgl(v.tglMuat, 1); return; }
    v.tglBongkar = v.tglMuat; A.tglBongkar = 'ikut';
  }
  /** Tanda di kolom. Batas = batas yang sudah dipakai periksa() & server; di sini hanya ditampilkan lebih awal. */
  function janggal() {
    var v = F.v, r = F.r, J = {}, m = bacaDes(v.tonMuat), b = bacaDes(v.tonBongkar), besok = geserTgl(isoTgl(new Date()), 1);
    ['tonMuat', 'tonKm45', 'tonBongkar'].forEach(function (k) { if (k === 'tonKm45' && !ruteMip(r)) return; var t = bacaDes(v[k]); if (t === '') { if (ada(k)) J[k] = 'Bukan angka.'; return; } if (t > 100) J[k] = 'Di atas 100 ton, cek komanya.'; else if (t < 20) J[k] = 'Di bawah batas wajar 20 t, cek komanya.'; });
    if (m !== '' && b !== '' && !J.tonMuat && !J.tonBongkar) { var s = Math.round((m - b) * 100) / 100; if (Math.abs(s) > 5) J.tonBongkar = 'Beda ' + des(Math.abs(s)) + ' t dengan muat (lebih dari 5 t).'; else if (b > m) J.tonBongkar = 'Lebih besar dari muat (+' + des(-s) + ' t).'; else if (s > 2) J.tonBongkar = 'Selisih ' + des(s) + ' t dari muat.'; }
    if (!J.tonBongkar && F.cekTon && polos(v.sjb) === polos(F.cekTon.sjb) && b !== '' && Math.abs(b - F.cekTon.nilai) < 0.005) J.tonBongkar = 'Angka komanya hilang di barcode, cek kertas.';
    ['jamMuat', 'jamBongkar'].forEach(function (k) { if (jam24(v[k]) === null) J[k] = /^\d\d:$/.test(v[k]) ? 'Pilih menitnya juga.' : /^:\d\d$/.test(v[k]) ? 'Pilih jamnya juga.' : 'Jam "' + v[k] + '" belum benar, pilih ulang.'; });
    ['tglLapor', 'tglMuat', 'tglBongkar'].forEach(function (k) { if (!v[k]) return; if (v[k] > besok) J[k] = 'Lewat dari besok, cek lagi.'; else if (r.tglAmbil && v[k] < geserTgl(r.tglAmbil, -1)) J[k] = 'Lebih awal dari ambil UJ ' + tglPendek(r.tglAmbil) + '.'; });
    if (!J.tglBongkar && v.tglBongkar) { if (v.tglMuat && v.tglBongkar < v.tglMuat) J.tglBongkar = 'Lebih awal dari tanggal muat.'; else if (r.tglAmbil && v.tglBongkar < r.tglAmbil) J.tglBongkar = 'Lebih awal dari ambil UJ ' + tglPendek(r.tglAmbil) + '.'; }
    if (!J.jamBongkar && lewatMalam()) J.jamBongkar = 'Lebih awal dari jam muat ' + jam24(v.jamMuat) + '.';
    if (F.pakai && F.pakai.sjb === kunciSjb(v.sjb)) J.sjb = 'Sudah dipakai di trip ' + F.pakai.id + ' (' + F.pakai.siapa + ').';
    return J;
  }
  function kunciSjb(s) { return String(s || '').replace(/\s+/g, ' ').trim().toUpperCase(); }
  /** No. SJB sudah dipakai? Ditanya ke server lewat pencarian Riwayat yang sudah ada (bulan ini). Gagal = diam; penolakan server tetap berlaku. */
  function cekSjb(tunggu) {
    var f = F, s = kunciSjb(f.v.sjb); clearTimeout(sjbT); if (f.pakai && f.pakai.sjb !== s) { f.pakai = null; f.sudahCek = ''; } if (s.length < 6 || s === kunciSjb(f.r.sjb) || f.sudahCek === s || !isiBoleh()) return;
    sjbT = setTimeout(function () {
      if (F !== f || !el || f.sibuk) return; f.sudahCek = s;
      panggil('riwayat', { periode: f.periode, saring: { cari: s } }, 45000).then(function (h) {
        if (F !== f || !el || !h || !h.ok || kunciSjb(f.v.sjb) !== s) return; var x = (h.trip || []).filter(function (t) { return t.id !== f.r.id && kunciSjb(t.sjb) === s; })[0]; if (!x) return;
        f.pakai = { sjb: s, id: x.id, siapa: x.lambung + ' / ' + x.driver }; segarkan();
      }, function () { f.sudahCek = ''; });
    }, tunggu || 0);
  }
  /** Tentukan kolom terbuka. ulang = sesudah scan / foto: yang sudah terisi & tidak janggal ditutup lagi. */
  function aturBuka(ulang) { var J = janggal(); terlihat().forEach(function (k) { var perlu = !ada(k) || !!J[k]; F.buka[k] = isiBoleh() && (perlu || (ulang ? !!F.tangan[k] : !!F.buka[k])); }); }
  function teksNilai(k) { var v = F.v[k]; if (!ada(k)) return ''; return /^tgl/.test(k) ? tglPendek(v) : DESIMAL[k] ? (bacaDes(v) === '' ? v : des(bacaDes(v)) + ' t') : /^jam/.test(k) ? jam24(v) || v : String(v).toUpperCase(); }
  function tandaAsal(L) { var A = F.asal, p = function (a) { return L.some(function (k) { return A[k] === a && ada(k); }); }; return (p('foto') ? '<span class="chip kuning">Dari foto, perlu dicek</span>' : '') + (p('scan') ? '<span class="chip hijau">Dari scan</span>' : '') + (p('oto') ? '<span class="chip">Otomatis</span>' : '') + (p('ikut') ? '<span class="chip">Tanggal ikut muat</span>' : '') + (p('malam') ? '<span class="chip">Lewat tengah malam</span>' : ''); }
  function adaFoto() { return terlihat().some(function (k) { return F.asal[k] === 'foto' && ada(k); }); }
  function isiBaris(g) { var J = janggal(), L = g[1].filter(function (k) { return !F.buka[k]; }), n = L.map(function (k) { return J[k] || ''; }).filter(Boolean).join(' '); return '<span class="t"><small>' + esc(g[0]) + '</small><span class="n">' + (L.map(teksNilai).filter(Boolean).map(esc).join(' · ') || '-') + '</span>' + tandaAsal(L) + '<span class="admNota" style="display:' + (n ? 'block' : 'none') + '">' + esc(n) + '</span></span>' + (isiBoleh() ? '<button type="button" class="tKecil" data-g="ubah:' + g[1].join(',') + '" aria-label="Ubah ' + esc(g[0]) + '">Ubah</button>' : ''); }
  function ringkasIsi() { return kelompok().map(function (g, i) { return g[1].some(function (k) { return !F.buka[k]; }) ? '<div class="admBr' + (g[1].some(function (k) { return !F.buka[k] && F.asal[k] === 'foto' && ada(k); }) ? ' admFt' : '') + '" id="admB_' + i + '">' + isiBaris(g) + '</div>' : ''; }).join(''); }
  function malamHtml() {
    if (!lewatMalam() || !isiBoleh()) return ''; var v = F.v, mundur = sjbJamBongkar(F.r) && /scan|foto/.test(F.asal.tglBongkar || ''), t = mundur ? geserTgl(v.tglMuat, -1) : geserTgl(v.tglBongkar, 1);
    return '<b>Muat ' + jam24(v.jamMuat) + ', bongkar ' + jam24(v.jamBongkar) + '. Lewat tengah malam?</b><br>Kedua tanggal sekarang sama-sama ' + tglPendek(v.tglMuat) + '.<div class="admDua"><button type="button" class="tKecil" data-g="malamTidak">Tidak, jamnya salah</button><button type="button" class="tKecil" data-g="malam:' + (mundur ? 'muat' : 'bongkar') + '">Ya, ' + (mundur ? 'muat ' : 'bongkar ') + tglPendek(t) + '</button></div>';
  }
  /** Perbarui tanda & ringkasan TANPA menggambar ulang form (fokus & ketukan tombol tidak hilang saat pindah kolom). */
  function segarkan() {
    if (SUB !== 'isi' || !F || !el) return; ikutiTanggal(); var J = janggal();
    terlihat().forEach(function (k) { var n = document.getElementById('admN_' + k), e = document.getElementById('adm_' + k); if (n && n.textContent !== (J[k] || '')) n.textContent = J[k] || ''; if (e && k === 'tglBongkar' && e.value !== F.v[k]) e.value = F.v[k]; });
    kelompok().forEach(function (g, i) { var b = document.getElementById('admB_' + i); if (!b) return; var t = b.querySelector('.t'), w = document.createElement('div'); w.innerHTML = isiBaris(g); if (t && t.outerHTML !== w.firstChild.outerHTML) t.replaceWith(w.firstChild); });
    var m = document.getElementById('admMalam'), h = malamHtml(); if (m && m._isi !== h) { m._isi = h; m.innerHTML = h; } var t2 = document.getElementById('admTon'); if (t2) t2.textContent = infoTon();
  }
  function kartuScan() {
    var mip = ruteMip(F.r), S = window.WHL_ADMSCAN, lengkap = mip ? ada('sjbMuat') && ada('sjbKm45') && ada('sjb') : ada('sjb'), info = F.baca || F.infoBar;
    return '<div class="kartu"><h3 class="admJd">' + (lengkap ? 'Barcode DO' : mip ? 'Scan 3 tiket: muat, KM 45, port' : 'Scan barcode di kertas DO') + '</h3>' + (info ? '<div class="admInfo ' + (/BEDA/.test(F.infoBar) ? 'm' : F.baca ? '' : /tidak dikenali|ketik tonase/.test(info) ? 'k' : 'h') + '" style="margin:0 0 8px" role="status">' + esc(info) + '</div>' : '')
      + (S && !lengkap ? '<button type="button" class="tUtama admScan" data-g="kamera">Scan pakai kamera</button>' : '') + '<div class="admPil">' + (S ? (lengkap ? '<button type="button" class="tKecil" data-g="kamera">Scan ulang</button>' : '') + '<button type="button" class="tKecil" data-g="fotoBar"' + (F.baca ? ' disabled' : '') + '>Foto kertas</button>' : '') + '<button type="button" class="tKecil' + (S && !lengkap ? '' : ' satu') + '" data-g="barBuka" aria-expanded="' + !!F.barBuka + '">Alat scan / tempel</button></div>'
      + (F.barBuka ? '<div class="baris" style="margin-top:10px"><input id="admBar" class="isian admKap" data-f="_bar" aria-label="Isi barcode" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(F.v._bar || '') + '" placeholder="Arahkan alat scan ke sini"><button type="button" class="tKecil" data-g="bar" style="flex:none">Pakai</button></div>' : '') + '</div>';
  }
  /* ---------- data tiket timbang CPS di Isi DO (isido-cps-mtb-19des, HANYA site MURATARA) ----------
   * Reza: "cps itu nnti ada tmpt inputnyaa sendiri", "tapi akan masuk jg ke sheet yg sama itu", "nnti yg cps disini bro".
   * Kolom & alur lama Isi DO tidak berubah. Tambahan: Bruto, Tara, No ISP, Kode PSU, Tgl & Jam Keluar ISP + foto 3 kertas (Kamera / Galeri,
   * komponen kamera DO Subcon) + Baca otomatis (lib/scan-do-mtb.js). Server: AdmAppCps.gs -> DATABASE DO (sumber ADMIN CPS) -> Rekap Bayung. */
  var CPS_K = ['bruto', 'tara', 'isp', 'psu', 'tglIsp', 'jamIsp'], CPS_J = ['PSU', 'ISP', 'SBL'], CPS_NM = { PSU: ['Form PSU', 'kode 6 angka'], ISP: ['Tiket ISP', 'ISP-xxxxxx'], SBL: ['Tiket SBL', 'nomor + berat'] };
  var CPS_L = { bruto: 'Bruto (kg)', tara: 'Tara (kg)', isp: 'No. Tiket Keluar (ISP)', psu: 'Kode PSU (No. DO)', tglIsp: 'Tgl Keluar ISP', jamIsp: 'Jam Keluar ISP' };
  function cpsMtb() { var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); return !!(s && s.kode === 'MTB'); }
  function cpsAktif() { return !!(F && F.r && cpsMtb() && !ruteMip(F.r)); }
  function cpsC() { if (!F.cps) F.cps = { v: {}, foto: {}, file: {}, asal: {}, baca: '', sibuk: '', cocok: false, dobel: '' }; return F.cps; }
  function cpsAngka(v) { var s = String(v == null ? '' : v).replace(/[^\d]/g, ''); return s ? String(Number(s)) : ''; }
  function cpsNetto() { var c = cpsC().v, b = cpsAngka(c.bruto), t = cpsAngka(c.tara); return b && t ? Number(b) - Number(t) : ''; }
  function cpsNettoTeks() { var n = cpsNetto(); return n === '' ? 'Netto = Bruto - Tara (isi dua-duanya)' : n <= 0 ? 'Bruto harus lebih besar dari Tara' : 'Netto ' + Number(n).toLocaleString('id-ID') + ' kg (' + (n / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' t)'; }
  function cpsIsi() { var c = cpsC(); return CPS_K.some(function (k) { return String(c.v[k] || '').trim() !== ''; }) || CPS_J.some(function (j) { return !!c.foto[j]; }); }
  function cpsAdaFoto() { var c = cpsC(); return CPS_K.some(function (k) { return c.asal[k] === 'foto' && String(c.v[k] || '').trim() !== ''; }); }
  function cpsGaya() {
    if (document.getElementById('admCpsGaya')) return; var st = document.createElement('style'); st.id = 'admCpsGaya';
    st.textContent = '.admCpsFt{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px;margin-top:8px;border-radius:14px;border:2px dashed var(--garis,#c8d1dc)}.admCpsFt.ada{border:2px solid #1c9c58}'
      + '.admCpsFt>span{flex:1 1 110px;min-width:0;font-weight:800}.admCpsFt small{display:block;font-weight:600;opacity:.75}.admCpsFt img{width:48px;height:48px;object-fit:cover;border-radius:10px;display:block}'
      + '.admCpsFt .lh{padding:0;border:0;background:none;border-radius:10px;flex:none}.admCpsFt .kc{min-height:44px;border-radius:12px;padding:0 12px;font-weight:900;border:0;color:#fff;background:#1565c0}'
      + '.admCpsFt .gl{min-height:44px;display:inline-grid;place-items:center;border-radius:12px;padding:0 10px;font-weight:800;border:1px solid var(--garis,#c8d1dc);cursor:pointer}.admCpsFt input[type=file]{position:absolute;opacity:0;width:1px;height:1px}'
      + '.admCpsFt .hp{min-height:44px;min-width:44px;border-radius:12px;border:1px solid var(--garis,#c8d1dc);background:none;font-weight:900;color:var(--tMerah,#c62828)}'
      + '#admCpsNetto{grid-column:1/-1;margin:0;font-weight:800}#admCpsProg{margin:8px 0 0}';
    document.head.appendChild(st);
  }
  /* ---------- isido-3foto-mtb-22des: Reza "Pake 3 foto itu aja broo gausah pake yng otomatis.. dari 3 foto itu kam data udh lengksp nah yang ga kebaca baru manual" ----------
     Urutan layar: 3 foto -> "Belum terbaca, isi manual" -> "Cek hasil foto" -> satu centang -> Simpan. Tanpa scan barcode. */
  var CPS_URUT = ['sjb', 'tglBongkar', 'jamBongkar', 'c:bruto', 'c:tara', 'tonBongkar', 'c:isp', 'c:tglIsp', 'c:jamIsp', 'c:psu', 'tglMuat', 'jamMuat', 'tonMuat'];
  var CPS_SBL = { sjb: 'No. tiket SBL', tglBongkar: 'Tgl tiket SBL (bongkar)', jamBongkar: 'Jam tiket SBL (bongkar)', tonBongkar: 'Tonase bongkar (netto SBL)' };
  function cpsNilai(k) { return String((k.indexOf('c:') ? F.v[k] : cpsC().v[k.slice(2)]) || '').trim(); }
  /** Kolom mana yang manual. Dihitung sekali (buka layar / habis dibaca) supaya kotak tidak pindah waktu diketik. */
  function cpsKelompok(ulang) { var c = cpsC(), M = c.manual || {}, dariFoto = function (k) { return (k.indexOf('c:') ? F.asal[k] : c.asal[k.slice(2)]) === 'foto'; }; if (!c.manual || ulang) { c.manual = {}; CPS_URUT.forEach(function (k) { if (!cpsNilai(k) || (M[k] && !dariFoto(k))) c.manual[k] = 1; }); } return c.manual; } /* isido-baca-cepat-22des: yang diketik admin tetap di tempatnya */
  function cpsFotoHtml(bol) {
    var c = cpsC(), n = CPS_J.filter(function (j) { return c.foto[j]; }).length; cpsGaya();
    return '<div class="kartu" id="admCps"><h3 class="admJd">Foto 3 kertas</h3><p class="admUji" style="margin:-4px 0 6px">Tiap foto langsung dibaca begitu diambil. Kertasnya kurang? Tidak apa, sisanya diketik.</p>' + CPS_J.map(function (j) { return cpsSlot(j, bol); }).join('')
      + (bol && n ? '<button type="button" class="tKecil" data-g="cps:' + (cpsProses().length ? 'stop' : 'baca') + '" style="width:100%;min-height:48px;margin-top:10px"' + '>' + (cpsProses().length ? 'Isi manual saja, tidak menunggu' : 'Baca ulang ' + n + ' foto') + '</button>' : '')
      + '<p class="admUji" id="admCpsProg" role="status">' + (cpsProses().length ? '<span class="putar"></span> ' : '') + esc(cpsKabar()) + '</p>' + (c.dobel ? '<div class="admInfo m" role="alert">' + esc(c.dobel) + '</div>' : '') + '</div>';
  }
  function cpsIsiHtml(bol, satu, lapor) {
    var c = cpsC(), M = cpsKelompok(), satuK = function (k) { return k.indexOf('c:') ? satu(k, CPS_SBL[k]) : cpsKolom(k.slice(2), bol); }, a = CPS_URUT.filter(function (k) { return M[k] && !cpsTunda(k); }), P = cpsProses().length, b = CPS_URUT.filter(function (k) { return !M[k]; }), net = '<p class="admUji" id="admCpsNetto" aria-live="polite">' + esc(cpsNettoTeks()) + '</p>', diA = a.indexOf('c:tara') > -1;
    var kartu = function (j, ket, L, n) { return L.length || lapor && !n ? '<div class="kartu"><h3 class="admJd">' + j + '</h3>' + (ket ? '<p class="admUji" style="margin:-4px 0 8px">' + ket + '</p>' : '') + '<div class="admGrid">' + (n ? '' : lapor) + L.map(satuK).join('') + (L.length && diA === !n ? net : '') + '</div></div>' : ''; };
    return kartu(P ? 'Isi manual sambil menunggu' : c.dibaca ? 'Belum terbaca, isi manual' : 'Isi manual', P ? 'Yang ini tidak tercetak atau sering tidak terbaca. Kotak lain muncul begitu fotonya selesai dibaca.' : c.dibaca ? 'Lihat angkanya di kertas, lalu ketik.' + (M.tonMuat ? ' Tonase muat tidak tercetak di 3 kertas itu.' : '') : 'Foto 3 kertas dulu, sebagian besar terisi sendiri. Tanpa foto, ketik di sini.', a, 0)
      + kartu(c.dibaca || P ? 'Cek hasil foto' : 'Sudah terisi', c.dibaca || P ? 'Cocokkan dengan kertasnya. Salah? Ketik yang benar.' : '', b, 1)
      + (bol && (adaFoto() || cpsAdaFoto()) ? '<button type="button" id="adm_cocok" role="checkbox" aria-checked="' + cpsCocok() + '" class="admCocok' + (cpsCocok() ? ' on' : '') + (F.salah === 'cocok' ? ' admSalah' : '') + '" data-g="cps:semua"><i aria-hidden="true">' + (cpsCocok() ? '✓' : '') + '</i><span>Semua yang bertanda “dari foto” sudah saya cocokkan dengan kertasnya</span></button>' : '');
  }
  function cpsCocok() { return (!adaFoto() || F.cocok) && (!cpsAdaFoto() || cpsC().cocok); }
  function cpsSlot(j, bol) {
    var c = cpsC(), dis = !bol || c.sibuk ? ' disabled' : '', inp = '<input type="file" accept="image/*" data-c="foto:' + j + '" aria-label="Foto ' + CPS_NM[j][0] + ' dari galeri"' + dis + '>';
    return '<div class="admCpsFt' + (c.foto[j] ? ' ada' : '') + '">' + (c.foto[j] ? '<button type="button" class="lh" data-g="cps:lihat:' + j + '" aria-label="Lihat foto ' + CPS_NM[j][0] + '"><img alt="" src="' + c.foto[j] + '"></button>' : '')
      + '<span>' + CPS_NM[j][0] + '<small>' + (c.foto[j] ? (c.proses && c.proses[j] ? 'Sedang dibaca…' : c.per && c.per[j] ? 'Sudah dibaca' : 'Foto siap') : CPS_NM[j][1]) + '</small></span>'
      + (bol ? '<button type="button" class="kc" data-g="cps:kam:' + j + '"' + dis + ' aria-label="Kamera ' + CPS_NM[j][0] + '">Kamera</button><label class="gl">Galeri' + inp + '</label>' + (c.foto[j] ? '<button type="button" class="hp" data-g="cps:hapus:' + j + '" aria-label="Hapus foto ' + CPS_NM[j][0] + '">×</button>' : '') : '') + '</div>';
  }
  function cpsKolom(k, bol) {
    var c = cpsC(), v = c.v[k] == null ? '' : c.v[k], id = 'admC_' + k, kls = 'isian' + (k === 'isp' ? ' admKap' : '') + (c.asal[k] === 'foto' && v !== '' ? ' admOto' : ''), t = k === 'tglIsp' ? ' type="date"' : k === 'jamIsp' ? ' type="time"' : /^(bruto|tara|psu)$/.test(k) ? ' inputmode="numeric" pattern="[0-9]*"' : ' autocapitalize="characters" spellcheck="false"';
    var ph = { bruto: 'mis. 68250', tara: 'mis. 22020', isp: 'ISP-378571', psu: 'mis. 006161' }[k];
    return '<div><label for="' + id + '">' + esc(CPS_L[k]) + (c.asal[k] === 'foto' && v !== '' ? ' <span class="admAsal">dari foto, cek</span>' : '') + '</label><input id="' + id + '" class="' + kls + '" data-c="' + k + '" autocomplete="off"' + t + (ph ? ' placeholder="' + ph + '"' : '') + ' value="' + esc(v) + '"' + (bol ? '' : ' disabled') + '></div>';
  }
  function cpsHtml(bol) {
    var c = cpsC(), ada = CPS_J.some(function (j) { return c.foto[j]; }); cpsGaya();
    return '<div class="kartu" id="admCps"><h3 class="admJd">Data tiket timbang (untuk Rekap Bayung)</h3><p class="admUji" style="margin:-4px 0 6px">Unit CPS. Foto 3 kertas lalu Baca otomatis, atau ketik sendiri. Angka dari foto wajib dicek dengan kertasnya.</p>'
      + CPS_J.map(function (j) { return cpsSlot(j, bol); }).join('')
      + (bol ? '<button type="button" class="tKecil" data-g="cps:baca" style="width:100%;min-height:48px;margin-top:10px"' + (ada && !c.sibuk ? '' : ' disabled') + '>' + (c.sibuk === 'baca' ? 'Membaca foto…' : 'Baca otomatis dari foto') + '</button>' : '')
      + '<p class="admUji" id="admCpsProg" role="status">' + esc(c.baca) + '</p>' + (c.dobel ? '<div class="admInfo m" role="alert">' + esc(c.dobel) + '</div>' : '')
      + '<div class="admGrid" style="margin-top:10px">' + CPS_K.map(function (k) { return cpsKolom(k, bol); }).join('') + '<p class="admUji" id="admCpsNetto" aria-live="polite">' + esc(cpsNettoTeks()) + '</p></div>'
      + (bol && cpsAdaFoto() ? '<button type="button" role="checkbox" aria-checked="' + !!c.cocok + '" class="admCocok' + (c.cocok ? ' on' : '') + '" data-g="cps:cocok" style="margin-top:10px"><i aria-hidden="true">' + (c.cocok ? '✓' : '') + '</i><span>Angka tiket timbang dari foto sudah saya cocokkan dengan kertasnya</span></button>' : '') + '</div>';
  }
  /** '' = boleh simpan. Isian lama DO tetap diperiksa periksa(); ini hanya kotak tambahan. */
  function cpsPeriksa(d) {
    if (!cpsIsi()) return ''; var c = cpsC().v, b = cpsAngka(c.bruto), t = cpsAngka(c.tara), p = String(c.psu || '').replace(/\D/g, ''), isp = String(c.isp || '').replace(/\D/g, '');
    if (String(d.sjb || '').replace(/\D/g, '').length !== 7) return 'Unit CPS: No. SJB harus No. Tiket Timbang (SBL) 7 angka supaya masuk Rekap Bayung.';
    if (isp && isp.length !== 6) return 'No. ISP harus 6 angka, sekarang ' + isp.length + ' angka. Cek kertasnya.'; /* rekap-bayung-hilang-22des */
    if (c.tglIsp && d.tglBongkar && c.tglIsp > d.tglBongkar) return 'Tanggal ISP (' + tglPendek(c.tglIsp) + ') lewat dari tanggal tiket SBL (' + tglPendek(d.tglBongkar) + ').';
    var LM = cpsC().lama || {}, hl = CPS_K.filter(function (k) { return LM[k] && !String(c[k] || '').trim(); }); if (hl.length) return CPS_L[hl[0]] + ' sudah tersimpan ' + LM[hl[0]] + '. Tidak bisa dikosongkan, ketik angka yang benar.';
    if (b && t && Number(b) <= Number(t)) return 'Bruto (' + b + ' kg) harus lebih besar dari Tara (' + t + ' kg). Cek lagi tiket SBL.';
    var n = Number(b) - Number(t); if (b && t && (n < 5000 || n > 70000)) return 'Netto ' + n + ' kg tidak wajar (bruto ' + b + ', tara ' + t + '). Cek angka di tiket SBL, mungkin kurang / lebih satu angka.';
    if (p.length > 6) return 'Kode PSU paling banyak 6 angka (nol di depan ikut).';
    if (String(c.isp || '').trim() && !isp) return 'No. ISP harus berisi angka, mis. ISP-378571.';
    if (!!c.tglIsp !== !!c.jamIsp) return 'Tgl dan Jam Keluar ISP diisi dua-duanya, atau dua-duanya kosong.';
    var tb = bacaDes(d.tonBongkar); if (b && t && tb !== '' && Math.abs(tb * 1000 - n) > 1000) return 'Tonase bongkar ' + des(tb) + ' t beda jauh dengan Netto tiket SBL ' + (n / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' t. Cek salah satunya.';
    if ((cpsAdaFoto() && !cpsC().cocok) || (adaFoto() && !F.cocok)) { F.salah = 'cocok'; return 'Centang dulu di bawah: semua yang bertanda “dari foto” sudah dicocokkan dengan kertasnya.'; } /* isido-3foto-mtb-22des */
    return '';
  }
  /* ---------- rekap-bayung-hilang-22des (Reza: "di mtb udh upload tapi gaada di spreadsheet") ----------
     Angka salah ditolak. Angka kosong boleh disimpan sebagai draf, tapi jelas BELUM masuk Rekap Bayung. Sesudah simpan App menanyakan hasil sebenarnya ke server. */
  var RKP = { list: null, muat: false, galat: '', buka: false, mati: false, no: 0 };
  function cpsKurang(d) {
    if (!String(d.sjb || '').trim()) return []; var c = cpsC(), K = [];
    if (!d.tglBongkar) K.push('Tanggal tiket SBL'); if (!d.jamBongkar) K.push('Jam tiket SBL'); if (c.lamaGagal && !cpsIsi()) return K;
    if (!cpsAngka(c.v.bruto)) K.push('Bruto'); if (!cpsAngka(c.v.tara)) K.push('Tara'); return K;
  }
  /** Angka tiket yang sudah tersimpan dimunculkan lagi waktu "Ubah data DO". Ketikan & hasil foto baru tidak ditimpa. */
  function cpsMuatLama() {
    var f = F, c = cpsC(); if (RKP.mati || !f.r.sjb) return; c.muat = true;
    panggil('cpsIsi', { idTrip: f.r.id }, 45000).then(function (h) {
      if (F !== f) return; c.muat = false; if (!h || !h.ok) { c.lamaGagal = true; return cpsSantai(); } if (!h.ada) return cpsSantai();
      c.lama = h.v || {}; c.fotoLama = h.foto || []; CPS_K.forEach(function (k) { if (c.lama[k] && !String(c.v[k] || '').trim()) c.v[k] = c.lama[k]; }); cpsKelompok(true); cpsSantai();
    }, function (e) { if (F !== f) return; c.muat = false; c.lamaGagal = true; if (e && e.belum && /tidak dikenal/i.test(e.message)) RKP.mati = true; cpsSantai(); });
  }
  function rkpMuat(segar) {
    if (!cpsMtb() || RKP.mati || !isiBoleh()) return; var no = ++RKP.no; RKP.muat = true;
    panggil('rekapBelum', { segar: !!segar }, 60000).then(function (h) { if (no !== RKP.no) return; RKP.muat = false; if (h && h.ok) { RKP.list = h.list || []; RKP.galat = ''; } else RKP.galat = (h && h.pesan) || 'Belum bisa dicek.'; rkpGambar(); },
      function (e) { if (no !== RKP.no) return; RKP.muat = false; if (e && e.belum && /tidak dikenal/i.test(e.message)) RKP.mati = true; else RKP.galat = e.message; rkpGambar(); });
  }
  function rkpGambar() { var b = el && el.querySelector('#admRkp'); if (b) b.innerHTML = rkpIsi(); }
  function rkpKotak() { return cpsMtb() && !RKP.mati && isiBoleh() ? '<div id="admRkp">' + rkpIsi() + '</div>' : ''; }
  function rkpIsi() {
    var L = RKP.list; if (!L) return RKP.galat ? '<div class="admInfo k">Rekap Bayung belum bisa dicek. ' + esc(RKP.galat) + ' <button type="button" class="tKecil" data-g="rkpSegar" style="min-height:44px">Cek lagi</button></div>' : '';
    if (!L.length) return '<div class="admInfo h">Semua DO sudah masuk Rekap Bayung.</div>';
    var n = L.filter(function (x) { return x.st !== 'beda'; }).length, m = L.length - n;
    return '<div class="admInfo m" style="padding:10px 12px"><b style="display:block;font-size:15.5px">' + [n ? n + ' DO belum masuk Rekap Bayung' : '', m ? m + ' DO isinya beda dengan sheet' : ''].filter(Boolean).join(', ') + '</b>'
      + '<div class="admDua" style="margin-top:8px"><button type="button" class="tKecil" data-g="rkpBuka" aria-expanded="' + RKP.buka + '" style="min-height:44px">' + (RKP.buka ? 'Tutup daftar' : 'Lihat daftar') + '</button><button type="button" class="tKecil" data-g="rkpSegar" style="min-height:44px"' + (RKP.muat ? ' disabled' : '') + '>' + (RKP.muat ? 'Mengecek…' : 'Cek lagi') + '</button></div>'
      + (RKP.buka ? '<div class="admDaftar" style="margin-top:10px">' + L.map(function (x, i) { return (x.st === 'hilang' ? '<div>' : '') + '<button type="button" class="admTrip" style="padding:11px 12px;width:100%" data-g="rkpIsi:' + i + '"><span class="a"><b>' + esc(x.lambung || '-') + ' · ' + esc(x.driver || '-') + '</b><span class="chip">' + (x.st === 'beda' ? 'Baris ' + x.baris : x.st === 'tunggu' ? 'Antre' : x.st === 'hilang' ? 'Baris hilang' : 'Belum masuk') + '</span></span><span class="m" style="display:block">' + esc(x.sbl || 'Tanpa No. SBL') + ' · ' + esc(x.per) + (x.tanggal ? ' · ' + tglPendek(x.tanggal) : '') + '</span><span class="admTanda ' + (x.st === 'tunggu' ? 'k' : 'm') + '" style="display:block">' + x.alasan.map(esc).join('<br>') + '</span></button>' + (x.st === 'hilang' ? '<button type="button" class="tKecil" data-g="rkpTulis:' + esc(x.id) + '" style="width:100%;min-height:46px;margin:6px 0 2px"' + (RKP.tulis ? ' disabled' : '') + '>' + (RKP.tulis === x.id ? 'Menulis…' : 'Tulis lagi ke Rekap Bayung') + '</button></div>' : ''); }).join('') + '</div>' : '') + '</div>';
  }
  function rkpBukaDo(x) {
    if (!x) return; if (x.sumber === 'SUBCON') { var X = window.WHL_DOSUBCON; return X && X.rinci ? X.rinci(CTX, x.id) : roti('Buka DO Subcon untuk memperbaiki DO ini.'); }
    if (!x.idTrip) return roti('DO ini belum punya nomor trip. Cek di Riwayat.');
    roti('Membuka ' + x.idTrip + '…'); panggil('trip', { id: x.idTrip, periode: String(x.tanggal || '').slice(0, 7), segar: true }, 60000).then(function (h) { if (!el || habisSesi(h)) return; if (!h.ok || !h.trip) return roti(h.pesan || 'Trip tidak ditemukan. Cari di Riwayat.'); bukaIsi(h.trip); }, function (e) { roti(e.message); });
  }
  /* rekap-tulis-lagi-26des: baris yang hilang dari sheet ditulis lagi; server menolak dobel */
  function rkpTulis(id) {
    if (RKP.tulis) return; var no = RKP.no; RKP.tulis = id; rkpGambar();
    panggil('rekapTulisLagi', { idDo: id }, 120000).then(function (h) { if (no !== RKP.no) return; RKP.tulis = ''; if (habisSesi(h)) return; var k = h.rekap || {}; roti(!h.ok ? (/tidak dikenal/i.test(h.pesan || '') ? 'Server belum diperbarui. Coba lagi nanti.' : h.pesan || 'Belum tertulis.') : k.st === 'masuk' ? k.sbl + ' sudah masuk Rekap Bayung, baris ' + k.baris + '.' : 'Belum masuk: ' + (k.alasan || []).join(' ')); rkpGambar(); rkpMuat(true); },
      function (e) { if (no !== RKP.no) return; RKP.tulis = ''; roti(/tidak dikenal/i.test(e.message) ? 'Server belum diperbarui. Coba lagi nanti.' : 'Belum pasti tertulis. Ketuk lagi, tidak akan dobel.'); rkpGambar(); rkpMuat(true); });
  }
  /** hasil sebenarnya sesudah Simpan DO */
  function rkpHasil(h) {
    if (!cpsMtb() || RKP.mati || !h || !h.id || (h.trip && !h.trip.sjb)) return; h.rkp = { st: 'cek' };
    panggil('rekapStatus', { idTrip: h.id }, 90000).then(function (r) { h.rkp = r && r.ok ? r.rekap : { st: 'gagal' }; }, function (e) { if (e && e.belum && /tidak dikenal/i.test(e.message)) { RKP.mati = true; h.rkp = null; } else h.rkp = { st: 'gagal' }; }).then(function () { if (HASIL === h && SUB === 'hasil') gambar(); rkpMuat(true); });
  }
  function rkpHasilHtml(x) {
    if (!x || x.st === 'lewat') return ''; var A = (x.alasan || []).map(esc).join('<br>');
    if (x.st === 'cek') return '<div class="admInfo" role="status"><span class="putar"></span> Mengecek Rekap Bayung…</div>';
    if (x.st === 'masuk') return '<div class="admInfo h" role="status"><b>Sudah masuk Rekap Bayung, baris ' + x.baris + '.</b></div>';
    if (x.st === 'beda') return '<div class="admInfo m" role="alert"><b>Ada di Rekap Bayung baris ' + x.baris + ', tapi isinya beda:</b><br>' + A + '<br>Cocokkan dengan kertas. Baris di sheet tidak diubah otomatis.</div>';
    if (x.st === 'belum' || x.st === 'hapus') return '<div class="admInfo m" role="alert"><b>BELUM masuk Rekap Bayung.</b><br>' + A + '<br><button type="button" class="tKecil" data-g="rkpBetul" style="margin-top:8px;min-height:44px">Lengkapi sekarang</button></div>';
    if (x.st === 'tunggu') return '<div class="admInfo k" role="status"><b>Belum masuk Rekap Bayung.</b><br>' + A + '</div>'; if (x.st === 'hilang') return '<div class="admInfo m" role="alert"><b>Barisnya hilang dari Rekap Bayung.</b><br>' + A + '<br>Tekan Tulis lagi di daftar Isi DO.</div>'; /* rekap-tulis-lagi-26des */
    return '<div class="admInfo k" role="status">DO tersimpan, tapi Rekap Bayung belum bisa dicek. Lihat daftarnya di Isi DO.</div>';
  }
  function cpsData() {
    if (!cpsAktif() || !cpsIsi()) return null; var c = cpsC(), o = {}, f = {};
    CPS_K.forEach(function (k) { o[k] = String(c.v[k] == null ? '' : c.v[k]).trim(); }); o.psu = o.psu.replace(/\D/g, ''); if (o.psu) o.psu = ('000000' + o.psu).slice(-6); o.isp = o.isp.toUpperCase();
    CPS_J.forEach(function (j) { if (c.foto[j]) f[j] = c.foto[j]; }); o.foto = f; o.draf = !!F.draf; o.cekUrut = !F.yakinUrut; /* rekap-bayung-hilang-22des */ return o;
  }
  function cpsSidik(o) { return o ? JSON.stringify([o.bruto, o.tara, o.isp, o.psu, o.tglIsp, o.jamIsp].concat(CPS_J.map(function (j) { return o.foto[j] ? o.foto[j].length + o.foto[j].slice(-24) : ''; }))) : ''; }
  /* isido-foto-besar-22des: server menolak SELURUH kiriman Administrasi di atas 200.000 huruf (AdmApp.gs ADMAPP_ISI_MAKS), jadi foto dikecilkan bertahap sampai muat.
     Yang paling besar dikecilkan dulu; mutu lalu lebar. Foto asli di layar & pembaca di HP tidak berubah. */
  function cpsRuang() { var m = D && Number(D.cpsMaks); return m > CPS_MUAT ? Math.floor(m * 0.9) : CPS_MUAT; } /* isido-3foto-mtb-22des: server baru memberi tahu batasnya, server lama tetap 185.000 */
  var CPS_MUAT = 185000, CPS_TAHAP = [[1600, 0.7], [1600, 0.5], [1400, 0.42], [1300, 0.34], [1200, 0.28], [1100, 0.26], [1000, 0.26], [900, 0.26], [800, 0.26], [700, 0.26]];
  function cpsUbah(u, t) {
    return new Promise(function (ok, gagal) {
      var i = new Image(); i.onerror = function () { gagal(new Error('Foto tidak bisa dibuka. Hapus lalu ambil ulang fotonya.')); };
      i.onload = function () {
        try {
          var s = Math.min(1, t[0] / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'), x; c.width = Math.max(1, Math.round(i.naturalWidth * s)); c.height = Math.max(1, Math.round(i.naturalHeight * s));
          x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', t[1]));
        } catch (e) { gagal(e); }
      }; i.src = u;
    });
  }
  /** foto {PSU,ISP,SBL} -> salinan yang jumlah hurufnya <= ruang. Tidak muat = galat yang menyebut fotonya. */
  function cpsMuatkan(foto, ruang) {
    var J = Object.keys(foto || {}), asal = {}, kini = {}, tk = {}; J.forEach(function (j) { asal[j] = kini[j] = foto[j]; tk[j] = -1; });
    var langkah = function () {
      var jml = J.reduce(function (a, j) { return a + kini[j].length; }, 0); if (!J.length || jml <= ruang) return Promise.resolve(kini);
      var urut = J.filter(function (j) { return tk[j] < CPS_TAHAP.length - 1; }).sort(function (a, b) { return kini[b].length - kini[a].length; }), j = urut[0];
      if (!j) { j = J.slice().sort(function (a, b) { return kini[b].length - kini[a].length; })[0]; return Promise.reject(Object.assign(new Error('Foto ' + (CPS_NM[j] || [j])[0] + ' masih terlalu besar untuk dikirim. Ambil ulang lebih dekat ke kertasnya, atau hapus fotonya (×) lalu simpan; angka yang sudah terisi tetap ada.'), { foto: j })); }
      tk[j]++; return cpsUbah(asal[j], CPS_TAHAP[tk[j]]).then(function (u) { if (/^data:image\/jpeg/.test(u) && u.length < kini[j].length) kini[j] = u; return langkah(); });
    };
    return langkah();
  }
  function cpsMesin() { var X = window.WHL_DOSUBCON; return X && X.mesin ? X.mesin() : Promise.reject(new Error('Pembaca foto belum termuat. Muat ulang App.')); }
  function cpsFoto(j, file) {
    var f = F, c = cpsC(); c.baca = 'Menyiapkan foto…'; gambar();
    cpsMesin().then(function (m) { return m.kecilkan(file); }).then(function (d) { if (F !== f) return; c.foto[j] = d; c.file[j] = file; c.baca = ''; cpsMulai(j); }, /* isido-baca-cepat-22des: dibaca begitu diambil, tidak menunggu foto ketiga */
      function (e) { if (F !== f) return; c.baca = (e && e.message) || 'Foto tidak bisa dibuka.'; gambar(); });
  }
  function cpsDariUrl(u, nama) { var b = atob(u.split(',')[1]), a = new Uint8Array(b.length), f; for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); try { f = new File([a], nama, { type: 'image/jpeg' }); } catch (e) { f = new Blob([a], { type: 'image/jpeg' }); f.name = nama; } return f; }
  function cpsGaleri(j) { var i = el && el.querySelector('input[data-c="foto:' + j + '"]'); if (i) i.click(); }
  function cpsKamera(j) {
    var X = window.WHL_DOSUBCON, f = F; if (!X || !X.kamera) return cpsGaleri(j);
    if (!X.kamera(j, function (u) { if (F === f) cpsFoto(j, cpsDariUrl(u, 'kamera_' + j + '.jpg')); }, function () { cpsGaleri(j); })) cpsGaleri(j);
  }
  /* ---------- isido-baca-cepat-22des: tiap kertas dibaca di belakang sejak fotonya diambil; hasil masuk per kertas, ketikan admin tidak ditimpa ---------- */
  var CPS_DARI = { SBL: ['sjb', 'tglBongkar', 'jamBongkar', 'c:bruto', 'c:tara', 'tonBongkar'], ISP: ['c:isp', 'c:tglIsp', 'c:jamIsp'], PSU: ['c:psu', 'tglMuat'] };
  function cpsProses() { var p = (F && F.cps && F.cps.proses) || {}; return CPS_J.filter(function (j) { return p[j]; }); }
  function cpsTunda(k) { return k !== 'tglMuat' && !cpsNilai(k) && cpsProses().some(function (j) { return CPS_DARI[j].indexOf(k) > -1; }); }
  function cpsBatal(j) { var c = cpsC(); c.no = c.no || {}; c.no[j] = (c.no[j] || 0) + 1; if (c.proses && c.proses[j]) { var b = c.proses[j]; delete c.proses[j]; if (b.batal) b.batal(); } }
  function cpsKosongkan(j) { var c = cpsC(); CPS_DARI[j].forEach(function (k) { if (k.indexOf('c:')) { if (F.asal[k] === 'foto') { F.v[k] = ''; delete F.asal[k]; F.oto[k] = 0; } } else { k = k.slice(2); if (c.asal[k] === 'foto') { c.v[k] = ''; delete c.asal[k]; } } }); if (c.per) delete c.per[j]; }
  function cpsMulai(j) {
    var f = F, c = cpsC(), no; cpsBatal(j); cpsKosongkan(j); no = c.no[j]; c.proses = c.proses || {}; c.per = c.per || {}; c.proses[j] = {}; c.dibaca = false; c.dobel = ''; cpsKelompok(true); cpsSantai();
    var sama = function () { return F === f && c.no[j] === no; }, usai = function (h) { if (!sama()) return; delete c.proses[j]; if (h) c.per[j] = h; cpsMesin().then(function (m) { if (F === f) cpsTerapkan(m); }); };
    cpsMesin().then(function (m) {
      if (!sama()) return; var b = m.bacaCepat(c.file[j], { jenis: j, kon: { unit: [], hariIni: isoTgl(new Date()) }, hidup: function () { return sama() && !!el; }, ocrServer: function (d) { return cpsMuatkan({ foto: d }, cpsRuang()).then(function (k) { return sama() ? panggil('cpsOcr', { foto: k.foto }, 25000) : null; }).then(function (r) { return r && r.ok ? r.teks || '' : ''; }, function () { return ''; }); } });
      c.proses[j] = b; return b.janji;
    }).then(usai, function (e) { if (!sama()) return; c.baca = ((e && e.message) || 'Foto belum bisa dibaca.') + ' Ketik sendiri dari kertasnya.'; usai(null); });
  }
  /** Gambar ulang tanpa mengganggu orang yang sedang mengetik / memilih jam. */
  function cpsSantai(n) {
    if (!el || SUB !== 'isi' || !F) return; var f = F, a = document.activeElement, isi = a && el.contains(a) && a.type !== 'file' && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName); n = n || 0;
    if (isi && (a.tagName === 'SELECT' || n < 8)) { if (n === 0 || n % 4 === 0) { var e = document.getElementById('admCpsProg'); if (e) e.textContent = cpsKabar(); } clearTimeout(f._cpsT); f._cpsT = setTimeout(function () { if (F === f) cpsSantai(n + 1); }, 600); return; }
    clearTimeout(f._cpsT); gambar();
  }
  function cpsKabar() { var c = cpsC(), P = cpsProses(); if (!P.length && c.muat) return 'Memuat angka tiket yang tersimpan…'; if (!P.length && !c.baca && c.fotoLama && c.fotoLama.length) return 'Foto tersimpan: ' + c.fotoLama.join(', ') + '. Tidak perlu difoto ulang.'; /* rekap-bayung-hilang-22des */ return P.length ? 'Membaca ' + P.map(function (j) { return CPS_NM[j][0]; }).join(', ') + '… Sambil menunggu, isi yang di bawah.' : c.baca; }
  function cpsBaca() { var c = cpsC(); CPS_J.forEach(function (j) { if (c.file[j]) cpsMulai(j); }); }
  function cpsTerapkan(m) {
    var f = F, c = cpsC(), per = c.per || {}, h = m.cocokkan({ SBL: per.SBL && per.SBL.kolom, ISP: per.ISP && per.ISP.kolom, PSU: per.PSU && per.PSU.kolom }, { unit: [], hariIni: isoTgl(new Date()) }); h.perKertas = per;
      if (F !== f) return; var k = h.kolom || {}, nilai = function (x) { var y = k[x]; return y && y.nilai && y.yakin !== undefined && (y.yakin < 0.6 || /\?/.test(y.nilai) || /tulisan tangan/.test(y.sumber || '')) ? '' : y && y.nilai ? String(y.nilai) : ''; }, isi = 0; /* isido-3foto-mtb-22des: hasil ragu tidak diisi, diketik manual */
      CPS_K.forEach(function (x) { var v = nilai(x); if (!v || (String(c.v[x] || '').trim() && c.asal[x] !== 'foto')) return; c.v[x] = x === 'psu' ? ('000000' + v.replace(/\D/g, '')).slice(-6) : x === 'jamIsp' ? (jam24(v) || v) : x === 'isp' ? v.toUpperCase() : x === 'bruto' || x === 'tara' ? cpsAngka(v) : v; c.asal[x] = 'foto'; isi++; });
      var sbl = nilai('sbl').replace(/\D/g, ''), tg = nilai('tanggal'), jm = jam24(nilai('jam')), nt = cpsNetto();
      var isiDo = function (x, v) { if (v === '' || v == null || (String(F.v[x] == null ? '' : F.v[x]).trim() !== '' && !(F.asal[x] === 'foto' && c.dibaca))) return; /* isido-3foto-mtb-22des: baca ulang memperbarui hasil foto, bukan ketikan */ F.v[x] = v; F.oto[x] = 1; F.asal[x] = 'foto'; isi++; };
      if (sbl.length === 7) isiDo('sjb', sbl); if (/^\d{4}-\d{2}-\d{2}$/.test(tg)) isiDo('tglBongkar', tg); if (jm) isiDo('jamBongkar', jm); if (nt !== '' && nt > 0) isiDo('tonBongkar', keIsian('tonBongkar', Math.round(nt / 10) / 100));
      /* Tanggal muat: tulisan tangan di Form PSU, dipakai HANYA kalau sama dengan tanggal cetak Tiket Keluar ISP. Jam & tonase muat tidak ada di kolom cetak -> manual. */
      var tm = ((((h.perKertas || {}).PSU || {}).kolom || {}).tglMuat || {}).nilai; if (tm && tm === nilai('tglIsp') && (!F.v.tglMuat || F.asal.tglMuat === 'foto')) isiDo('tglMuat', tm);
      var sisa = cpsProses().length; if (isi) F.cocok = c.cocok = false; c.dibaca = !sisa; cpsKelompok(true); /* isido-3foto-mtb-22des + isido-baca-cepat-22des */
      var nFoto = CPS_K.filter(function (x) { return c.asal[x] === 'foto'; }).length + Object.keys(F.asal).filter(function (x) { return F.asal[x] === 'foto'; }).length;
      if (!sisa && !/Ketik sendiri/.test(c.baca)) c.baca = nFoto ? nFoto + ' kotak terisi dari foto. Isi yang belum terbaca, lalu cocokkan sisanya dengan kertas.' : 'Tidak ada angka yang terbaca. Foto lebih dekat & terang, atau ketik sendiri.'; aturBuka(true); cpsSantai(); if (!sisa) cpsCekDobel();
  }
  function cpsCekDobel() {
    var f = F, c = cpsC(); if (!cpsAktif()) return;
    panggil('cpsCari', { idTrip: F.r.id, sbl: F.v.sjb, isp: c.v.isp, psu: c.v.psu }, 30000).then(function (h) { if (F !== f || !h || !h.ok) return; c.dobel = (h.dobel || []).join(' '); if (c.dobel) gambar(); }, function () { /* server tetap menolak dobel saat simpan */ });
  }
  function cpsLihat(j) { /* foto layar penuh; tombol kembali / Back Android menutup */
    var d = document.createElement('div'); d.className = 'lapis ksnLapis tampil admCpsLihat'; d.style.cssText = 'z-index:2147482300;background:#0b1622;color:#fff;display:flex;flex-direction:column;left:0;transform:none;opacity:1';
    d.innerHTML = '<div class="ksnKp"><button type="button" class="kb" aria-label="Kembali">‹</button><div class="nm">Foto<b>' + esc(CPS_NM[j][0]) + '</b></div></div><div style="flex:1;min-height:0;overflow:auto;padding:10px"><img alt="Foto ' + esc(CPS_NM[j][0]) + '" style="width:100%;height:auto;display:block;border-radius:12px" src="' + cpsC().foto[j] + '"></div>';
    d.querySelector('.kb').addEventListener('click', function (ev) { ev.stopPropagation(); d.remove(); }); document.body.appendChild(d);
  }
  function cpsKlik(v) {
    var c = cpsC(), i = v.indexOf(':'), a = i < 0 ? v : v.slice(0, i), j = i < 0 ? '' : v.slice(i + 1);
    if (a === 'lihat' && c.foto[j]) return cpsLihat(j);
    if (!isiBoleh() || F.sibuk || c.sibuk) return;
    if (a === 'kam' && CPS_J.indexOf(j) > -1) return cpsKamera(j);
    if (a === 'hapus') { cpsBatal(j); delete c.foto[j]; delete c.file[j]; c.baca = ''; if (!cpsProses().length && c.per && Object.keys(c.per).length) c.dibaca = true; cpsKelompok(true); return gambar(); } /* isido-baca-cepat-22des */
    if (a === 'stop') { cpsProses().forEach(cpsBatal); c.dibaca = true; c.baca = 'Pembacaan dihentikan. Ketik yang belum terisi.'; cpsKelompok(true); return gambar(); }
    if (a === 'baca') return cpsBaca();
    if (a === 'cocok') { c.cocok = !c.cocok; return gambar(); }
    if (a === 'semua') { c.cocok = F.cocok = !(c.cocok || F.cocok); if (F.salah === 'cocok') F.salah = ''; return gambar(); } /* isido-3foto-mtb-22des */
  }
  function cpsKetik(k, e, ev) {
    var c = cpsC();
    if (k.indexOf('foto:') === 0) { if (ev.type === 'change' && e.files && e.files[0]) cpsFoto(k.slice(5), e.files[0]); return; }
    c.v[k] = e.value; if (c.asal[k]) { delete c.asal[k]; e.classList.remove('admOto'); }
    if (ev.type === 'change' && (k === 'bruto' || k === 'tara') && (!ada('tonBongkar') || /^(foto|oto)$/.test(F.asal.tonBongkar || '')) && Number(cpsNetto()) > 0) { F.v.tonBongkar = keIsian('tonBongkar', Math.round(cpsNetto() / 10) / 100); F.asal.tonBongkar = 'oto'; var tb = document.getElementById('adm_tonBongkar'); if (tb) tb.value = F.v.tonBongkar; segarkan(); } /* isido-3foto-mtb-22des: tonase bongkar = Netto tiket SBL */
    var n = document.getElementById('admCpsNetto'); if (n) n.textContent = cpsNettoTeks();
    if (ev.type === 'change' && (k === 'isp' || k === 'psu')) cpsCekDobel();
  }
  function halIsi() {
    var r = F.r, mip = ruteMip(r), p = /port/i.test(r.rute) ? 'port' : 'bongkar', bol = isiBoleh(), O = { tglLapor: { tgl: 1 }, shiftLapor: { pilih: F.shift }, noDoManual: { kap: 1 }, room: { pilih: r.opsi && r.opsi.room }, tglMuat: { tgl: 1 }, jamMuat: { jam: 1 }, tglBongkar: { tgl: 1 }, jamBongkar: { jam: 1 }, sjbMuat: { kap: 1 }, sjbKm45: { kap: 1 }, sjb: { kap: 1, penuh: !mip }, tonMuat: { des: 1 }, tonBongkar: { des: 1 }, tonKm45: { des: 1 } };
    var L = mip ? { sjbMuat: '1. No. SJB muat', tonMuat: '1. Tonase muat', sjbKm45: '2. No. SJB KM 45', tonKm45: '2. Tonase KM 45', sjb: '3. No. SJB ' + p, tonBongkar: '3. Tonase ' + p } : {}; if (ruteBsr107(r)) L.noDoManual = 'No. DO manual (wajib)';
    ikutiTanggal(); aturBuka(false); if (F.salah && F.salah !== 'cocok' && bol) F.buka[F.salah] = true; if (cpsAktif()) CPS_URUT.forEach(function (k) { if (k.indexOf('c:')) F.buka[k] = true; }); /* isido-3foto-mtb-22des */ var buka = terlihat().filter(function (k) { return F.buka[k]; }), ring = ringkasIsi();
    return '<div class="kartu"><div class="admTrip" style="box-shadow:none;border:0;padding:0;cursor:default"><span class="a"><b>' + esc(r.lambung) + ' · ' + esc(r.driver) + '</b>' + chipSt(r) + '</span><span class="m"><strong>' + esc(r.ruteLabel || r.rute) + '</strong> · ambil UJ ' + tglPendek(r.tglAmbil) + (r.shiftAmbil ? ' · ' + esc(r.shiftAmbil) : '') + (r.plat ? ' · ' + esc(r.plat) : '') + '<br>UJ Rp ' + rp(r.uangJalan) + (r.kwitansi ? ' (' + esc(r.kwitansi) + ')' : '') + ' · solar ' + liter(r.solar) + (r.voucher ? ' (' + esc(r.voucher) + ')' : '') + '</span></div></div>'
      + (r.kej === 'PENDING' ? '<div class="admInfo m">Kejadian masih PENDING. Isi DO di sini, lalu selesaikan kejadiannya di halaman web.</div>' : '') + (F.pesan ? '<div class="admInfo ' + (F.pesanKls || 'm') + '" role="alert">' + esc(F.pesan) + (F.bentrok ? '<br><button type="button" class="tKecil" data-g="isiUlang" style="margin-top:8px;min-height:44px">Muat ulang trip ini</button>' : '') + '</div>' : '')
      + (r.foto ? '<div class="kartu"><h3 class="admJd">Foto DO dari driver</h3><p class="admUji" style="margin:-4px 0 10px">' + esc(r.foto.waktu) + (F.dariDriver.length ? '. Isinya sudah dipakai, yang kuning perlu dicek.' : '. Buka fotonya untuk mengisi DO.') + '</p><div class="admPil"><button type="button" class="tKecil" data-g="foto">Buka foto</button><button type="button" class="tKecil" data-g="fotoKosong" style="color:var(--tMerah)">' + (YAKIN === 'foto' ? 'Ketuk lagi: kosongkan' : 'Salah foto, kosongkan') + '</button></div></div>' : '') + (cpsAktif() ? cpsFotoHtml(bol) : bol && !cpsMtb() ? kartuScan() : '') /* isido-3foto-mtb-22des */
      + (cpsAktif() ? cpsIsiHtml(bol, function (k, l) { return kolom(k, l || L[k] || NAMA[k], Object.assign({}, O[k], { penuh: 0 })); }, buka.filter(function (k) { return CPS_URUT.indexOf(k) < 0; }).map(function (k) { return kolom(k, L[k] || NAMA[k], O[k]); }).join('')) : buka.length ? '<div class="kartu"><h3 class="admJd">Isi yang ini</h3><div class="admGrid">' + buka.map(function (k) { return k === 'jalur' ? '<div class="penuh">' + kolom('jalur', 'Jalur', { pilih: r.opsi.pilihan.map(function (x) { return x.j; }) }) + '<p class="admUji" id="admJalur" style="margin:6px 0 0">' + esc(infoJalur()) + '</p></div>' : kolom(k, L[k] || NAMA[k], O[k]); }).join('') + '</div></div>' : '')
      + '<div class="admMalam kartu" id="admMalam" role="status"></div>'
      + (ring ? '<div class="kartu"><h3 class="admJd">' + (bol ? 'Cek, lalu simpan' : 'Data DO') + '</h3>' + ring + '</div>' : '') + '<p class="admUji" id="admTon" aria-live="polite">' + esc(infoTon()) + '</p>'
      + (bol && !cpsAktif() && adaFoto() ? '<button type="button" id="adm_cocok" role="checkbox" aria-checked="' + !!F.cocok + '" class="admCocok' + (F.cocok ? ' on' : '') + (F.salah === 'cocok' ? ' admSalah' : '') + '" data-g="cocok"><i aria-hidden="true">' + (F.cocok ? '✓' : '') + '</i><span>Yang dari foto (kuning) sudah saya cocokkan dengan kertas DO</span></button>' : '')
      + (bol ? '<div class="admBawah"><button type="button" class="tUtama" data-g="simpan"' + (F.sibuk ? ' disabled' : '') + '>' + (F.sibuk ? 'Menyimpan…' : 'Simpan DO') + '</button></div>' : '<div class="admInfo k">Akun kamu hanya bisa melihat. Yang mengisi DO: admin yang punya akun Input DO.</div>');
  }
  function halHasil() {
    var r = HASIL.trip; return '<div class="kartu" style="text-align:center"><div style="color:var(--tHijau);font-size:20px;font-weight:800;margin:6px 0">DO tersimpan</div><p style="margin:0 0 4px">' + esc(HASIL.id) + (r ? ' · ' + esc(r.lambung) + ' · ' + esc(r.driver) : '') + '</p></div>' + rkpHasilHtml(HASIL.rkp) + (HASIL.peringatan ? '<div class="admInfo k">' + esc(HASIL.peringatan) + '</div>' : '')
      + (r && r.kej === 'PENDING' && !cpsMtb() ? '<div class="admInfo m">Kejadian trip ini masih pending. Selesaikan di halaman web (centang kondisi & jarak).<br><button type="button" class="tKecil" data-g="web" style="margin-top:8px;min-height:44px">Buka versi web</button></div>' : '')
      + (r ? '<div class="kartu"><div class="admRinci" style="margin:0">' + kotak('No. SJB', esc(r.sjb || '-')) + kotak('Tonase bongkar', ton(r.tonBongkar)) + kotak('Selisih', des(r.selisih) + ' t') + kotak('Total borongan', 'Rp ' + rp(r.kej === 'DRIVER' ? 0 : r.totalBorongan)) + kotak('Harga solar', 'Rp ' + rp(r.hargaSolar)) + kotak('Est. gaji', estTeks(r)) + '</div></div>' : '') + '<div class="admBawah"><button type="button" class="tUtama" data-g="kembali">Selesai</button></div>';
  }
  function tanyaHtml() { return '<div class="admTanya" data-g="tidak"><div class="bx" role="alertdialog" aria-modal="true" aria-label="Periksa lagi" data-g="diam"><b style="font-size:18px">' + esc(TANYA.judul) + '</b><ul>' + TANYA.isi.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><div class="admDua"><button type="button" class="tKecil" data-g="tidak">Periksa lagi</button><button type="button" class="tUtama" style="font-size:16px;min-height:50px" data-g="ya">' + esc(TANYA.teksYa || 'Tetap simpan') + '</button></div></div></div>'; }
  function judul() { return SUB === 'bay' ? BAY().judul() : SUB === 'kb' ? KB().judul() : SUB === 'uj' ? UJ().judul() : SUB === 'isi' ? 'Isi DO ' + F.r.id : SUB === 'rinci' ? 'Trip ' + RC.id : SUB === 'hasil' ? 'Hasil simpan' : SUB === 'lihat' ? LIHAT.filter(function (x) { return x[0] === LH.jenis; })[0][1] : 'Administrasi'; }
  function gambar(keAtas) {
    if (el && !document.body.contains(el)) el = null;
    if (keAtas) { var rt = document.getElementById('roti'); if (rt && /sekali lagi untuk membuang/.test(rt.textContent)) rt.classList.remove('tampil'); } /* app-administrasi4-kasbon-14des */
    if (!el) { gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis admLapis'; document.body.appendChild(el); var e = el; requestAnimationFrame(function () { e.classList.add('tampil'); }); el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ketik); el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.id === 'admBar') { ev.preventDefault(); pakaiBar(); } }); }
    var g = el.querySelector('.ksnIsi'), y = g && !keAtas ? g.scrollTop : 0, fok = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id || document.activeElement.getAttribute('data-s') : '';
    var modA = SUB === 'bay' ? BAY() : SUB === 'kb' ? KB() : SUB === 'uj' ? UJ() : SUB === 'isi' ? null : W3() ? DEPAN : null; /* gaya-a-depan-17des */
    if (!modA && W3() && el.classList.contains('w3-layar') && keAtas && el.classList.contains('tampil')) W3().ganti(el, function () { el.classList.remove('w3-layar'); }, { arah: 'maju' }); /* masuk Isi DO (layar lama) = gerak maju */
    if (window.WHL_ADM3D && window.WHL_ADM3D.coba(el, modA, keAtas, TANYA ? tanyaHtml() : '')) return; /* gaya A, app-administrasi24-gabungan-14des */
    var isi = SUB === 'bay' ? BAY().hal() : SUB === 'kb' ? KB().hal() : SUB === 'uj' ? UJ().hal() : SUB === 'isi' ? halIsi() : SUB === 'rinci' ? halRinci() : SUB === 'hasil' ? halHasil() : SUB === 'lihat' ? atas() + halLihat() : seg() + (TAB === 'lain' && !lainSembunyi() ? halLain() : TAB === 'uj' ? atas() + UJ().halTab() : atas() + (TAB === 'riwayat' ? halRiwayat() : halAntre()));
    var site = window.WHL_SITE && K.SITE && K.SITE.nama ? K.SITE.nama : 'Input DO & Uang Jalan';
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-g="kembali" aria-label="Kembali">‹</button><div class="nm">' + esc(site) + '<b>' + esc(judul()) + '</b></div></div><div class="ksnIsi">' + isi + '</div>' + (TANYA ? tanyaHtml() : '');
    if (SUB === 'isi') segarkan(); /* isi tanda & tawaran lewat tengah malam */
    var bw = el.querySelector('.ksnIsi .admBawah'); if (bw) el.appendChild(bw);
    var g2 = el.querySelector('.ksnIsi'); g2.scrollTop = y; if (TANYA) { var t = el.querySelector('.admTanya [data-g="ya"]'); if (t) t.focus(); } else if (fok) { var f2 = document.getElementById(fok) || el.querySelector('[data-s="' + fok + '"]'); if (f2 && f2.tagName === 'INPUT') try { f2.focus(); if (f2.type === 'search' || f2.type === 'text') f2.setSelectionRange(f2.value.length, f2.value.length); } catch (e2) { /* */ } }
  }

  /* ---------- gaya-a-depan-17des: daftar depan Administrasi gaya A (Isi DO, Uang jalan, Riwayat, Lainnya) + Lihat, Rincian trip, Hasil.
     Data, saringan, tombol, dan panggilan server sama dengan layar lama. Isi DO (formulir) tetap layar lama. */
  function W3() { return window.WHL_3D && window.WHL_3D.kepala ? window.WHL_3D : null; }
  function lencSt(r) { return r.st === 'retur' ? ['Retur', 'merah'] : r.st === 'kejadian' ? ['Kejadian ' + String(r.kej || '').toLowerCase(), ''] : r.st === 'tunggu' ? ['Belum lapor', ''] : ['Selesai', 'hijau']; }
  function gayaA() {
    if (document.getElementById('admDepanGaya')) return; var s = document.createElement('style'); s.id = 'admDepanGaya';
    s.textContent = '.admMA{display:block;font-size:12.5px;line-height:1.5;opacity:.85;margin-top:6px;text-align:left;font-weight:500;overflow-wrap:anywhere}.admMA strong{font-weight:800}.w3-layar .w3-kartu .admTanda{display:block;text-align:left}'
      + '.admBesarA{width:100%;min-height:58px;font-size:17px;margin:4px 0 10px}.admDuaA{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:6px}.admDuaA button{min-width:0;min-height:48px}.admJdA{margin:16px 2px 6px}'
      + '.admPerA{display:flex;gap:8px;margin:2px 0 4px}.admPerA select{flex:1;min-width:0;min-height:48px;font-size:16px}.admPintuA{padding:4px 12px;margin-bottom:10px}.admCariA{width:100%;box-sizing:border-box;min-height:48px;font-size:16px;margin:4px 0 12px}'
      + '.w3-layar .admSaringA{min-height:44px;margin:0 0 12px}@media(max-width:360px){.admDuaA{grid-template-columns:1fr}}';
    document.head.appendChild(s);
  }
  function tabsA() { K_(); var uj = ADMIN && UJ(); return [['antre', 'Isi DO']].concat(uj ? [['uj', 'Uang jalan']] : [], [['riwayat', 'Riwayat']], lainSembunyi() ? [] : [['lain', 'Lainnya']]); }
  function atasA() {
    var k = K_(), P = k.periodes || (PERIODE ? [PERIODE] : []);
    return '<div class="admPerA"><select class="w3-isian" id="admPerA" data-s="periode" aria-label="Bulan">' + (P.length ? P.map(function (p) { return '<option value="' + esc(p) + '"' + (p === PERIODE ? ' selected' : '') + '>' + namaBulan(p) + '</option>'; }).join('') : '<option>Memuat…</option>') + '</select></div>'
      + (k.saya ? '<p class="w3-ket">' + (k.saya.isi ? 'Masuk sebagai admin <b>' + esc(k.saya.nama) + '</b>.' : 'Akun kamu <b>hanya bisa melihat</b>.') + (k.tutup ? ' Bulan ini <b>sudah tutup buku</b>.' : '') + '</p>' : '');
  }
  function galatA() { return W3().gagal({ ket: galat, tombol: { t: 'Coba lagi', attr: 'data-g="ulang"' } }) + (cpsMtb() ? '' : '<button type="button" class="w3-kedua admBesarA" data-g="web">Buka versi web</button>'); } /* isido-cps-mtb-19des */
  function muatA() { return '<p class="w3-ket">Memuat data DO… Bisa 5 sampai 15 detik kalau datanya baru berubah.</p>' + W3().memuat(3); }
  function kosongA(t, s) { return W3().kosong({ gambar: 'dokumen', judul: t, ket: s || '' }); }
  function kartuAntreA(r) {
    return W3().kartu({ attr: 'data-g="isi:' + esc(r.id) + '"', nama: r.lambung + ' · ' + r.driver, fotoNama: r.driver, ket: r.ruteLabel + (r.opsi && r.jalur ? ' · ' + r.jalur : '') + ' · ambil UJ ' + tglPendek(r.tglAmbil) + (r.shiftAmbil ? ' · ' + r.shiftAmbil : ''),
      lencana: r.pending ? ['Kejadian pending', 'merah'] : [r.umur > 0 ? r.umur + ' hari' : 'Hari ini', r.umur >= 3 ? '' : 'abu'],
      isiHtml: '<span class="admMA">' + esc(r.id) + (r.plat ? ' · ' + esc(r.plat) : '') + (r.periode !== PERIODE ? ' · periode ' + namaBulan(r.periode) : '') + '<br>UJ Rp ' + rp(r.uangJalan) + ' (kwt ' + esc(r.kwitansi || '-') + ') · solar ' + liter(r.solar) + ' (vcr ' + esc(r.voucher || '-') + (r.vcr ? ', rit ' + r.vcr.ke + '/' + r.vcr.n + ' voucher sama' : '') + ')</span>'
        + (r.foto ? '<span class="admTanda ' + (/^Data driver lengkap/.test(r.infoFoto) ? 'h' : 'k') + '">Foto DO ada. ' + esc(r.infoFoto) + '</span>' : '')
        + (r.lewat ? '<span class="admTanda m">' + r.lewat.n + ' trip lebih baru driver ini sudah lapor DO' + (r.lewat.sama ? ' (' + r.lewat.sama + ' rute sama)' : ' (rute lain)') + '. DO trip ini tertinggal, cek kertasnya.</span>' : '')
        + (r.pending ? '<span class="admTanda k">' + (r.sjb ? 'DO sudah masuk, tinggal selesaikan kejadian di halaman web.' : 'Menunggu DO sampai pool.') + '</span>' : '') });
  }
  function daftarAntreA() { var L = saringAntre(); return L.length ? L.map(kartuAntreA).join('') : kosongA(antreL().length ? 'Tidak ada yang cocok' : mulaiBaru() ? 'Belum ada trip dari antrean yang menunggu DO.' : 'Semua trip sudah lapor DO', antreL().length ? 'Tidak ada yang cocok dengan pencarian / saringan.' : ''); }
  function kartuRiwayatA(r) {
    return W3().kartu({ attr: 'data-g="rinci:' + esc(r.id) + '"', nama: r.lambung + ' · ' + (r.kej === 'KANTOR' ? 'KANTOR (' + r.driver + ')' : r.driver), fotoNama: r.driver, ket: r.rute + ' · ' + r.id + ' · UJ ' + tglPendek(r.tglAmbil) + (r.tglBongkar ? ' · bongkar ' + tglPendek(r.tglBongkar) : ''), lencana: lencSt(r),
      isiHtml: '<span class="admMA">SJB ' + esc(r.sjb || '-') + ' · muat ' + ton(r.tonMuat) + ' · bongkar ' + ton(r.tonBongkar) + '<br>Est. gaji <strong>' + estTeks(r) + '</strong>' + (r.bayar ? ' · sudah dibayar' : r.adaDo ? ' · belum dibayar' : '') + '</span>' });
  }
  function pintuA(g, b, s) { var W = W3(); return W.baris({ attr: 'data-g="' + esc(g) + '"', nama: b, ket: s, tanpaFoto: true, kananHtml: (g === 'web' ? '<span class="w3-lenc abu">Web</span>' : '') + W.ikon('kanan') }); }
  function halRiwayatA() {
    var P = (RW && RW.pilihan) || { rute: [], lambung: [], shift: [] }, n = ['status', 'dari', 'sampai', 'shift', 'rute', 'lambung'].filter(function (k) { return SR[k]; }).length;
    return gajiMtbTombol(true) + eksBayTombol(true) + '<input class="w3-isian admCariA" id="admRcariA" type="search" data-s="rcari" placeholder="Cari trip, lambung, driver, SJB, kwitansi, voucher" aria-label="Cari riwayat" value="' + esc(SR.cari) + '"><button type="button" class="w3-kedua admSaringA" data-g="saringBuka" aria-expanded="' + srBuka + '">' + (srBuka ? 'Tutup saringan' : 'Saringan' + (n ? ' (' + n + ' aktif)' : '')) + '</button>'
      + (srBuka ? '<div class="kartu"><div class="admGrid admSaring"><div><label>Status</label>' + pilihan('status', [['tunggu', 'Belum lapor DO'], ['beres', 'Selesai'], ['retur', 'Retur'], ['kejadian', 'Kejadian'], ['belumbayar', 'Belum dibayar'], ['sudahbayar', 'Sudah dibayar']], 'Semua status') + '</div><div><label>Shift input</label>' + pilihan('shift', P.shift, 'Semua shift') + '</div><div><label>Tanggal input dari</label><input class="isian" type="date" data-s="dari" value="' + esc(SR.dari) + '"></div><div><label>Sampai</label><input class="isian" type="date" data-s="sampai" value="' + esc(SR.sampai) + '"></div><div><label>Rute</label>' + pilihan('rute', P.rute, 'Semua rute') + '</div><div><label>Lambung</label>' + pilihan('lambung', P.lambung, 'Semua lambung') + '</div></div><p class="admUji" style="margin:10px 0 0">Tanggal input = tanggal ambil UJ atau tanggal lapor DO.</p><div class="admDua" style="margin-top:12px"><button type="button" class="tKecil" data-g="saringHapus">Kosongkan</button><button type="button" class="tUtama" style="min-height:50px;font-size:16px" data-g="saringPakai">Terapkan</button></div></div>' : '')
      + (galat ? galatA() : !RW ? muatA() : mulaiBaru() ? riwayatBaru(true) : '<p class="w3-ket" aria-live="polite">' + (memuat && RW ? 'Memuat… ' : '') + RW.jumlah + ' trip ' + namaBulan(RW.periode) + (n || SR.cari ? ' (tersaring)' : '') + '</p><div>' + (RW.trip.length ? RW.trip.map(kartuRiwayatA).join('') : kosongA('Tidak ada trip yang cocok.')) + '</div>' + (RW.adaLagi ? '<button type="button" class="w3-kedua admBesarA" data-g="lagi"' + (memuat ? ' disabled' : '') + '>Tampilkan lagi (' + (RW.jumlah - RW.trip.length) + ' trip)</button>' : ''));
  }  function halLainA() {
    if (lainSembunyi()) return '';
    var kb = ADMIN && KB();
    if (cpsMtb()) return (kb ? '<h3 class="w3-label admJdA">Kerjakan di app</h3><div class="w3-kotak admPintuA">' + pintuA('kasbon', 'Kasbon & cicilan HP', 'ACC dan bukti transfer ajuan, catat kasbon, cicilan HP') + '</div>' : '') + '<h3 class="w3-label admJdA">Lihat di app</h3><div class="w3-kotak admPintuA">' + LIHAT.map(function (x) { return pintuA('lihat:' + x[0], x[1], x[2]); }).join('') + '</div>'; /* isido-cps-mtb-19des */ /* Reza: "yg masih web web itu ga usah di tampilin" (MURATARA) */
    return (kb ? '<h3 class="w3-label admJdA">Kerjakan di app</h3><div class="w3-kotak admPintuA">' + pintuA('kasbon', 'Kasbon & cicilan HP', 'ACC dan bukti transfer ajuan, catat kasbon, cicilan HP') + '</div>' : '') + '<h3 class="w3-label admJdA">Lihat di app</h3><div class="w3-kotak admPintuA">' + LIHAT.map(function (x) { return pintuA('lihat:' + x[0], x[1], x[2]); }).join('') + '</div><h3 class="w3-label admJdA">Masih di halaman web</h3><div class="w3-kotak admPintuA">'
      + (ADMIN && UJ() ? [] : [['Uang jalan & voucher', 'Input uang jalan, cetak kwitansi & voucher, edit / batal trip']]).concat([['Retur & kejadian', 'Catat retur, kejadian, dan biaya tambahan'], ['HP jadi scanner', 'Scan kamera & foto sudah ada di Isi DO'], ['Kasbon & cicilan HP', 'Input admin. Ajuan & persetujuan sudah ada di menu Kasbon app']].filter(function (x) { return !(kb && /^Kasbon/.test(x[0])); }).concat([['Gaji, tutup buku & buku besar', 'Hitung gaji, slip, status bayar, bonus BSR-107'], ['Nota kas & jasa', 'Bayar, revisi, laporan. Ajuan sudah ada di menu Nota app'], ['Export & laporan shift', 'Excel dan PDF']])).map(function (x) { return pintuA('web', x[0], x[1]); }).join('') + '</div><p class="w3-ket">Halaman web membuka login admin seperti biasa.</p>';
  }  function halAntreA() {
    if (!D) return galat ? galatA() : muatA(); var h = hitungD();
    return (galat ? galatA() : '') + rkpKotak() + W3().chip([['', h.tunggu, 'Menunggu DO'], ['lama', h.lama, '3 hari atau lebih'], ['foto', h.foto, 'Ada foto DO'], ['pending', h.pending, 'Kejadian pending']].map(function (x) { return { t: x[2], n: x[1], attr: 'data-g="saring:' + x[0] + '"', on: SARING === x[0] }; }))
      + '<input class="w3-isian admCariA" id="admCariA" type="search" data-s="cari" placeholder="Cari lambung, driver, trip, kwitansi, voucher" aria-label="Cari trip" value="' + esc(CARI) + '"><div id="admAntre">' + daftarAntreA() + '</div>';
  }
  var DEPAN = {
    judul: function () { return judul(); },
    kunci: function () { return 'depan-' + (SUB || TAB); },
    arah: function () {
      if (SUB === 'hasil') return 'maju'; if (!el || !el.classList.contains('w3-layar')) return 'mundur';
      var k0 = el._w3k || ''; if (k0.indexOf('depan-') !== 0) return 'mundur';
      var a0 = k0.slice(6), b0 = SUB || TAB, dalam = function (x) { return ['lihat', 'rinci', 'hasil'].indexOf(x) > -1; };
      if (a0 === b0) return 'diam'; if (dalam(b0) && !dalam(a0)) return 'maju'; if (dalam(a0) && !dalam(b0)) return 'mundur'; if (dalam(a0) && dalam(b0)) return 'diam';
      var T = tabsA().map(function (x) { return x[0]; }); return T.indexOf(b0) > T.indexOf(a0) ? 'tab+' : 'tab-';
    },
    w3: function () {
      var W = W3(); gayaA(); var segar = '<button type="button" class="w3-pilK" data-g="segar" aria-label="Muat ulang"' + (memuat ? ' disabled' : '') + '>' + W.ikon('segar') + '</button>';
      if (SUB === 'lihat') return { isi: atasA() + halLihat(), kepala: { gambar: 'dokumen', ikon: 'dokumen', kananHtml: segar } };
      if (SUB === 'rinci') return { isi: halRinci(), naik: true, kepala: { gambar: 'truk', ikon: 'truk', label: 'Est. gaji trip ini', angkaHtml: '<b>' + esc(estTeks(RC)) + '</b>', ketHtml: esc(RC.lambung + ' · ' + RC.driver) } };
      if (SUB === 'hasil') return { isi: halHasil(), kepala: { gambar: 'centang', ikon: 'centang' } };
      var T = tabsA(), ai = Math.max(0, T.map(function (x) { return x[0]; }).indexOf(TAB)), kp = { kananHtml: segar }, isi;
      if (TAB === 'uj') { var U = UJ(), nU = U.jumlahTab ? U.jumlahTab() : null; isi = U.halTabA ? U.halTabA() : U.halTab(); kp.gambar = 'jalan'; kp.ikon = 'truk'; if (nU != null) { kp.label = 'Uang jalan terakhir diinput · ' + namaBulan(PERIODE); kp.angkaHtml = '<b>' + nU + '</b>'; kp.ketHtml = 'trip'; } }
      else if (TAB === 'riwayat') { isi = halRiwayatA(); kp.gambar = 'dokumen'; kp.ikon = 'dokumen'; if (RW) { kp.label = 'Trip ' + namaBulan(RW.periode); kp.angkaHtml = '<b>' + (mulaiBaru() ? saringBaru(RW.trip).length : RW.jumlah) + '</b>'; kp.ketHtml = esc(mulaiBaru() ? 'dari antrean' : ['status', 'dari', 'sampai', 'shift', 'rute', 'lambung'].some(function (k) { return SR[k]; }) || SR.cari ? 'tersaring' : 'semua trip'); } }
      else if (TAB === 'lain' && !lainSembunyi()) { isi = halLainA(); kp.gambar = 'menuInput'; kp.ikon = 'dokumen'; }
      else { isi = halAntreA(); kp.gambar = 'input'; kp.ikon = 'dokumen'; if (D) { kp.label = 'Menunggu DO · ' + namaBulan(D.periode || PERIODE); var hD = hitungD(); kp.angkaHtml = '<b>' + hD.tunggu + '</b>'; kp.ketHtml = esc(hD.lama + ' trip 3 hari atau lebih · ' + hD.pending + ' kejadian pending'); } }
      return { isi: atasA() + W.tab(T.map(function (t) { return { t: t[1], attr: 'data-g="tab:' + t[0] + '"' }; }), ai) + '<div class="w3-kubus"><div>' + isi + '</div></div>', kepala: kp, naik: !!kp.angkaHtml };
    }
  };

  /* ---------- isi DO ---------- */
  var KOLOM = ['tglLapor', 'shiftLapor', 'tglMuat', 'jamMuat', 'tglBongkar', 'jamBongkar', 'sjb', 'tonMuat', 'tonBongkar', 'noDoManual', 'room', 'jalur', 'sjbMuat', 'sjbKm45', 'tonKm45'], DESIMAL = { tonMuat: 1, tonBongkar: 1, tonKm45: 1 };
  function keIsian(k, v) { return v === '' || v == null ? '' : DESIMAL[k] ? String(v).replace('.', ',') : String(v); }
  function bukaIsi(r) {
    var k = K_(), sk = shiftKerja(); F = { r: r, v: {}, oto: {}, shift: k.shift || [], periode: k.periode || PERIODE, scan: { b1: '', b2: '' }, cekTon: null, dariDriver: [], infoBar: '', salah: '', pesan: '', sibuk: false, cid: '', kirim: '', asal: {}, buka: {}, tangan: {}, cocok: false, baca: '', barBuka: !window.WHL_ADMSCAN || window.innerWidth >= 900, pakai: null, sudahCek: '' };
    KOLOM.forEach(function (c) { F.v[c] = keIsian(c, r[c]); }); ['jamMuat', 'jamBongkar'].forEach(function (c) { F.v[c] = jam24(F.v[c]) || F.v[c]; });
    if (!r.tglLapor) { F.v.tglLapor = sk.tgl; F.oto.tglLapor = 1; F.asal.tglLapor = 'oto'; } if (!r.shiftLapor) { F.v.shiftLapor = ejaanShift(F.shift, sk.shift); F.oto.shiftLapor = 1; F.asal.shiftLapor = 'oto'; }
    var f = r.foto; if (f && f.barcode && !r.sjb) { /* DO yang sudah terisi tidak ditimpa barcode foto */ if (terimaDari(f.barcode, 'foto')) F.dariDriver.push('barcode'); }
    if (f && f.isian) { var I = f.isian; [['tglMuat', 'tgl muat'], ['jamMuat', 'jam muat'], ['tglBongkar', 'tgl bongkar'], ['jamBongkar', 'jam bongkar'], ['tonMuat', 'tonase muat'], ['sjb', 'No. SJB'], ['tonBongkar', 'tonase bongkar']].concat(r.opsi ? [['noDoManual', 'No. DO manual'], ['room', 'ROOM']] : []).forEach(function (x) { var v = I[x[0]]; if (v === '' || v == null || String(F.v[x[0]]).trim() !== '') return; F.v[x[0]] = keIsian(x[0], v); if (/^jam/.test(x[0])) F.v[x[0]] = jam24(F.v[x[0]]) || F.v[x[0]]; F.oto[x[0]] = 1; F.asal[x[0]] = 'foto'; F.dariDriver.push(x[1] + ' ' + (/^tgl/.test(x[0]) ? String(v).split('-').reverse().join('/') : String(v).replace('.', ','))); }); }
    var lalu = LALU[r.id]; if (lalu && lalu.kabar && lalu.sidik === r.sidik) F.pesan = lalu.kabar; /* bersih-bug-23des */
    ikutiTanggal(); F.awal = JSON.stringify(F.v); SUB = 'isi'; YAKIN = ''; gambar(true); cekSjb();
    if (cpsAktif() && isiBoleh()) cpsMuatLama(); /* rekap-bayung-hilang-22des */
    if (cpsAktif() && isiBoleh()) cpsMesin().then(function (m) { if (m.siapkan) m.siapkan(); }, function () { /* dicoba lagi waktu foto diambil */ }); /* isido-baca-cepat-22des: pembaca disiapkan duluan */
  }
  /** terima() + catat asal nilainya: 'foto' (foto driver, wajib dicek) atau 'scan' (barcode dibaca admin dari kertas). */
  function terimaDari(txt, asal) {
    var lama = F.oto, n; F.oto = {}; n = terima(txt); Object.keys(F.oto).forEach(function (k) { if (F.oto[k]) F.asal[k] = asal; else delete F.asal[k]; delete F.tangan[k]; }); F.oto = Object.assign(lama, F.oto); return n;
  }
  function scanSelesai() { return ruteMip(F.r) ? ada('sjbMuat') && ada('sjbKm45') && ada('sjb') : !!(parseBarcode1(F.scan.b1) && parseBarcode2(F.scan.b2)); }
  function sesudahScan() { F.salah = ''; F.pesan = ''; ikutiTanggal(); aturBuka(true); gambar(); cekSjb(); }
  function kamera() {
    var f = F; if (f.sibuk || !window.WHL_ADMSCAN) return; var mip = ruteMip(f.r), n = 0;
    window.WHL_ADMSCAN.buka({ judul: f.r.lambung + ' · ' + f.r.driver, html: mip ? 'Arahkan ke barcode tiket muat, KM 45, lalu port.' : 'Arahkan ke barcode di kertas DO.',
      dua: function (t) { return !!parseBarcode1(t); },
      terima: function (t) { if (F !== f || !el || f.sibuk) return {}; var k = terimaDari(t, 'scan'); if (!k) return {}; n++; var sudah = scanSelesai(); return { kenal: true, selesai: sudah, html: esc(f.infoBar) + (sudah ? '' : '<br>' + (mip ? 'Lanjut tiket berikutnya, atau ketuk Selesai.' : 'Arahkan juga ke barcode satunya, atau ketuk Selesai.')) }; },
      tutup: function () { if (F === f && el && n) sesudahScan(); } });
  }
  function fotoBar() {
    var f = F, i = document.createElement('input'); if (f.sibuk || f.baca) return; i.type = 'file'; i.accept = 'image/*'; i.id = 'admBerkas'; i.style.display = 'none'; document.body.appendChild(i);
    i.addEventListener('change', function () {
      var b = i.files && i.files[0]; i.remove(); if (!b || F !== f || !el) return; f.baca = 'Membaca barcode dari foto…'; f.pesan = ''; gambar();
      window.WHL_ADMSCAN.foto(b, function (T) { return !ruteMip(f.r) && T.some(parseBarcode1) && T.some(parseBarcode2); }).then(function (T) { f.baca = ''; if (F !== f || !el || f.sibuk) return; var n = 0; T.forEach(function (t) { n += terimaDari(t, 'scan') ? 1 : 0; }); if (n) return sesudahScan(); f.pesan = 'Barcode tidak terbaca di foto itu. Foto lebih dekat dan terang, atau ketik angkanya di bawah.'; gambar(true); },
        function (e) { f.baca = ''; if (F !== f || !el) return; f.pesan = (e && e.message === 'pustaka' ? 'Pembaca barcode belum termuat, cek internet.' : (e && e.message) || 'Foto tidak bisa dibaca.') + ' Angkanya bisa diketik di bawah.'; gambar(true); });
    }); i.click();
  }
  /* tiket rute MIP: salinan scanMip() halaman web. QR muat = No. SJB Muat; barcode 1 = No. SJB + berat; barcode 2 (XU7 / Z32) menentukan tiket KM 45 atau port, boleh datang belakangan. */
  var MIP_KODE = { XU7: 'km45', Z32: 'port' }, MIP_AWALAN = { GF: 'km45', G5: 'port' };
  function isiMip(f, slot, sjb, ton) { var a = slot === 'km45' ? 'sjbKm45' : 'sjb', b = slot === 'km45' ? 'tonKm45' : 'tonBongkar'; f.v[a] = sjb; f.v[b] = keIsian(b, ton); f.oto[a] = sjb ? 1 : 0; f.oto[b] = ton === '' ? 0 : 1; }
  function scanMip(f, c) {
    var kini = Date.now(), M = f.mip || (f.mip = { slot: '', sjb: '', ton: '', t: 0, kode: '', tk: 0 }), pc = cleanCode(c), nm = function (x) { return x === 'km45' ? 'KM 45' : 'Port'; };
    if (/^SJB-?\d{6,}$/.test(pc)) { f.v.sjbMuat = pc; f.oto.sjbMuat = 1; f.infoBar = 'Tiket muat: No. SJB ' + pc + '. Tonase muat ketik dari kertas.'; return 'muat'; }
    var p1 = parseBarcode1(c), p2 = !p1 && parseBarcode2(c);
    if (p1) {
      var slot = (M.kode && kini - M.tk < 20000 && MIP_KODE[M.kode]) || MIP_AWALAN[p1.sjb.slice(0, 2)] || (!f.v.sjbKm45 ? 'km45' : 'port'), ton = p1.bulat ? '' : p1.beratBersih; M.kode = '';
      isiMip(f, slot, p1.sjb, ton); M.slot = slot; M.sjb = p1.sjb; M.ton = ton; M.t = kini;
      f.infoBar = 'Tiket ' + nm(slot) + ': No. SJB ' + p1.sjb + (p1.bulat ? '. Angka koma tonase hilang di barcode, ketik tonase dari kertas.' : ', ' + des(p1.beratBersih) + ' t'); return slot;
    }
    if (p2 && MIP_KODE[p2.kodeRute]) {
      var benar = MIP_KODE[p2.kodeRute];
      if (M.sjb && kini - M.t < 20000) { if (M.slot !== benar) { isiMip(f, M.slot, '', ''); isiMip(f, benar, M.sjb, M.ton); M.slot = benar; } M.sjb = ''; f.infoBar = 'Tiket ' + nm(benar) + ' terisi.'; }
      else { M.kode = p2.kodeRute; M.tk = kini; f.infoBar = 'Barcode tiket ' + nm(benar) + ' terbaca. Scan juga barcode No. SJB + beratnya.'; }
      if (unitScanBeda(p2, f.r)) f.infoBar += ' No. polisi di tiket (' + p2.noPolisi + ') BEDA dengan unit trip ini.'; return 'unit';
    }
    return '';
  }
  /** barcode DO -> isian (sama dengan terimaScan + terapkanScan) */
  function terima(txt) {
    var kenal = 0, mip = 0, rm = ruteMip(F.r); String(txt || '').replace(/^.*BARCODE\s*:/i, '').split(/[;|]/).forEach(function (p) { var c = p.toUpperCase().replace(/\s+/g, ' ').trim(); if (!cleanCode(c)) return; if (rm && scanMip(F, c)) { kenal++; mip++; return; } if (parseBarcode1(c)) { F.scan.b1 = c; kenal++; } else if (parseBarcode2(c)) { F.scan.b2 = c; kenal++; } });
    if (!kenal) return 0; if (mip && mip === kenal) return kenal; var p1 = parseBarcode1(F.scan.b1);
    if (p1) { var w = p1.waktu.match(/../g), kb = sjbJamBongkar(F.r); F.cekTon = p1.bulat ? { sjb: p1.sjb, nilai: p1.beratBersih } : null; F.v.sjb = p1.sjb; F.oto.sjb = 1; F.v.tonBongkar = p1.bulat ? '' : keIsian('tonBongkar', p1.beratBersih); F.oto.tonBongkar = p1.bulat ? 0 : 1; var kt = kb ? 'tglBongkar' : 'tglMuat', kj = kb ? 'jamBongkar' : 'jamMuat'; F.v[kt] = '20' + w[0] + '-' + w[1] + '-' + w[2]; F.v[kj] = w[3] + ':' + w[4]; F.oto[kt] = F.oto[kj] = 1; }
    var p2 = parseBarcode2(F.scan.b2); F.infoBar = (p1 ? 'SJB ' + p1.sjb + (p1.bulat ? '. Angka koma tonase hilang di barcode, ketik tonase dari kertas.' : ', ' + des(p1.beratBersih) + ' t') : '') + (p2 ? (p1 ? ' · ' : '') + 'No. polisi ' + p2.noPolisi + (unitScanBeda(p2, F.r) ? ' BEDA dengan unit trip ini' : '') : ''); return kenal;
  }
  function pakaiBar() { if (!String(F.v._bar || '').trim()) return; if (terimaDari(F.v._bar, 'scan')) { F.v._bar = ''; return sesudahScan(); } F.infoBar = 'Barcode tidak dikenali. Cek ketikannya atau isi manual di bawah.'; gambar(); }
  function dataIsian() { var d = {}; KOLOM.forEach(function (k) { var v = F.v[k] == null ? '' : F.v[k]; d[k] = DESIMAL[k] ? bacaDes(v) : String(v).trim().toUpperCase(); }); if (!F.r.opsi) { delete d.noDoManual; delete d.room; delete d.jalur; } if (!ruteMip(F.r)) { delete d.sjbMuat; delete d.sjbKm45; delete d.tonKm45; } return d; }
  function simpan() {
    if (F.sibuk) return; if (cpsAktif() && cpsProses().length) return roti('Foto masih dibaca, tunggu sebentar. Atau ketuk Isi manual saja.'); /* isido-baca-cepat-22des */ F.pesan = ''; F.salah = ''; F.bentrok = false; F.pesanKls = ''; ikutiTanggal();
    var h = periksa(F.r, dataIsian(), F.scan, F.cekTon, F.shift);
    if (h.galat) { F.pesan = h.galat; F.salah = h.kolom || ''; if (h.isi) Object.keys(h.isi).forEach(function (k) { F.v[k] = h.isi[k]; F.oto[k] = 1; F.asal[k] = 'oto'; }); gambar(true); keKolom(F.salah); return; }
    var cg = cpsAktif() ? cpsPeriksa(h.d) : ''; if (cg) { F.pesan = cg; gambar(true); if (F.salah === 'cocok') { roti(cg); keKolom('cocok'); } /* selain itu tetap di atas, pesannya terlihat */ return; } /* isido-cps-mtb-19des */
    if (cpsAktif() && cpsC().muat) return roti('Angka tiket yang tersimpan masih dimuat, tunggu sebentar.'); var kr = cpsAktif() ? cpsKurang(h.d) : []; F.draf = kr.length > 0; if (kr.length) h.ragu.unshift('Masih kosong: ' + kr.join(', ') + '. DO tersimpan, tapi BELUM masuk Rekap Bayung sampai dilengkapi.'); /* rekap-bayung-hilang-22des */
    if (adaFoto() && !F.cocok) { F.salah = 'cocok'; gambar(); keKolom('cocok'); roti('Cocokkan dulu yang kuning dengan kertas DO, lalu centang.'); return; }
    if (lewatMalam()) h.ragu.push('Jam bongkar ' + h.d.jamBongkar + ' lebih awal dari jam muat ' + h.d.jamMuat + ' di tanggal yang sama. Kalau lewat tengah malam, ketuk Periksa lagi lalu pilih tanggalnya.');
    if (F.pakai && F.pakai.sjb === kunciSjb(h.d.sjb)) h.ragu.push('No. SJB ' + h.d.sjb + ' sudah dipakai di trip ' + F.pakai.id + ' (' + F.pakai.siapa + '). Server akan menolaknya.');
    if (h.ton.length || h.ragu.length) { TANYA = { judul: h.ton.length ? 'Cek tonase ' + F.r.id : F.draf ? 'BELUM bisa masuk Rekap Bayung' : 'Periksa lagi sebelum simpan', teksYa: F.draf ? 'Simpan draf' : '', isi: h.ton.concat(h.ton.length ? ['Kemungkinan koma bergeser atau salah ketik. Angka di kertas DO memang begitu?'] : [], h.ragu), ya: function () { kirim(h); } }; gambar(); return; }
    kirim(h);
  }
  function keKolom(k) { var e = document.getElementById('adm_' + k); if (e) { e.scrollIntoView({ block: 'center' }); e.focus(); } }
  /* bersih-bug-23des: kiriman terakhir per DO { isi, cid, sidik, jalan, ragu, kabar }. Tetap diingat walau layar terkunci: isi sama = kode kiriman sama,
     isi beda sesudah hasil yang belum pasti = DO dicek dulu ke server, jadi DO dan fotonya tidak terkirim dobel. Hasil selalu dikabarkan walau isiannya sudah tertutup. */
  var LALU = {};
  function kabarkan(f, L, t) { L.kabar = t; roti(t); if (el && D) muatDiam(); }
  function kirim(h) {
    var f = F, S = sesi(), lama = LALU[f.r.id], cpsD = cpsData(), isi = JSON.stringify([f.r.id, f.r.sidik, h.d, h.yakinTonase].concat(cpsD ? [cpsSidik(cpsD)] : [])); /* isido-cps-mtb-19des */ if (lama && lama.jalan) { f.pesan = 'Kiriman DO ini yang tadi masih diproses. Tunggu kabarnya sebentar, lalu ketuk Simpan DO lagi.'; gambar(true); return; } /* bersih-bug-23des */ if (f.kirim !== isi) { f.kirim = isi; f.cid = lama && lama.isi === isi ? lama.cid : cidBaru(); } /* isi sama = cid sama: kirim ulang sesudah sinyal putus tidak mencatat dua kali */
    var cek = !!(lama && lama.ragu && lama.isi !== isi && lama.sidik === f.r.sidik), L = LALU[f.r.id] = { isi: isi, cid: f.cid, sidik: f.r.sidik, jalan: true, ragu: cek, kabar: '' }, nm = 'DO ' + f.r.id + ' tadi '; /* bersih-bug-23des */
    f.sibuk = true; gambar();
    var kirimD = { id: f.r.id, periode: f.periode, sidik: f.r.sidik, data: h.d, yakinTonase: h.yakinTonase, cid: f.cid, cps: cpsD || undefined }, fotoK = (cpsD && cpsD.foto) || {}; if (cpsD) cpsD.foto = {};
    var lepas = function (ruang) { if (cpsD) cpsD.foto = {}; return cpsMuatkan(fotoK, ruang - JSON.stringify(kirimD).length - 1500).then(function (k) { if (cpsD) cpsD.foto = k; return panggil('simpanDo', kirimD, 120000, S); }); }; /* isido-foto-besar-22des */
    (cek ? panggil('trip', { id: f.r.id, periode: f.periode, segar: true }, 60000, S).then(function (t) { /* bersih-bug-23des */
      if (t && t.login === false) return t; if (t && t.ok && t.trip && t.trip.sidik === f.r.sidik) return lepas(cpsRuang());
      return { ok: false, bentrok: true, pesan: 'Isian DO ini di server sudah berubah, kiriman sebelumnya kemungkinan sudah masuk. Yang barusan BELUM dikirim. Muat ulang, cek isinya, lalu betulkan kalau perlu.' };
    }) : lepas(cpsRuang())).then(null, function (e) { if (cpsRuang() > CPS_MUAT && !e.foto && /terlalu besar/i.test(e.message)) return lepas(CPS_MUAT); throw e; }) /* isido-3foto-mtb-22des: server dikembalikan ke versi lama -> kirim lagi yang kecil, kode kiriman sama */.then(function (j) {
      f.sibuk = false; L.jalan = false; L.ragu = !!(j.ok || j.proses || j.bentrok); /* bersih-bug-23des */
      if (F !== f || !el) return kabarkan(f, L, j.ok ? nm + 'sudah tersimpan.' + (j.peringatan ? ' ' + j.peringatan : '') : j.proses ? nm + 'belum pasti tersimpan: masih diproses server. Buka lagi DO-nya dan cek.' : nm + 'BELUM tersimpan: ' + (j.login === false ? 'sesi habis.' : j.pesan || 'server menolak.'));
      if (habisSesi(j)) return kabarkan(f, L, nm + 'BELUM tersimpan: sesi habis. Masuk lagi lalu isi ulang.');
      if (!j.ok && j.urut) { TANYA = { judul: 'Cek No. tiket SBL', isi: [j.pesan], teksYa: 'Sudah benar', ya: function () { if (F !== f) return; f.yakinUrut = true; kirim(h); } }; return gambar(); } /* rekap-bayung-hilang-22des */
      if (!j.ok) { f.pesan = j.pesan || 'Gagal menyimpan.'; f.bentrok = !!j.bentrok; gambar(true); return; }
      HASIL = j; F = null; SUB = 'hasil'; rkpHasil(j); /* rekap-bayung-hilang-22des */ pasangHasil(j); if (UJM) UJM.basi(); gambar(true); if (!j.trip) { if (D) D.antre = D.antre.filter(function (x) { return x.id !== f.r.id; }); muatDiam(); } /* trip bulan lain yang selesai tidak ikut daftar bulan ini */
    }, function (e) { f.sibuk = false; L.jalan = false; if (!e.foto && !e.pasti) L.ragu = true; L.kabar = e.foto || e.pasti ? nm + 'BELUM tersimpan: ' + e.message : nm + 'belum pasti tersimpan: ' + e.message + ' Buka lagi DO-nya dan cek.'; if (F !== f || !el) return kabarkan(f, L, L.kabar); /* bersih-bug-23des */ f.pesan = e.foto ? e.message : /terlalu besar/i.test(e.message) ? 'Kiriman masih terlalu besar untuk server. Hapus fotonya (×) lalu simpan; angka yang sudah terisi tetap ada.' /* isido-foto-besar-22des: mengetuk lagi tidak menolong */ : e.message + ' Isian masih ada di sini; ketuk Simpan DO lagi, tidak akan tercatat dua kali.'; gambar(true); });
  }
  function cidBaru() { try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* */ } return 'adm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12); }
  function pasangHasil(j) {
    var t = j.trip; if (!t) return;
    if (D) { D.antre = D.antre.filter(function (x) { if (x.id !== t.id) return true; if (t.st !== 'tunggu' && t.kej !== 'PENDING') return false; Object.assign(x, t); x.pending = t.kej === 'PENDING'; return true; }); if (j.hitung) D.hitung = j.hitung; }
    if (RW) RW.trip = RW.trip.map(function (x) { return x.id === t.id ? t : x; }); if (RC && RC.id === t.id) RC = t;
  }
  function muatDiam() { var siapa = SIAPA; panggil('awal', { periode: PERIODE }).then(function (h) { if (siapa !== SIAPA || !el) return; /* bersih-bug-23des */ if (h && h.ok) { D = h; if (el && !SUB) gambar(); } }, function () { /* daftar lama tetap dipakai */ }); }
  function kosongkanFoto() {
    if (YAKIN !== 'foto') { YAKIN = 'foto'; clearTimeout(yakinT); yakinT = setTimeout(function () { YAKIN = ''; if (el && SUB === 'isi' && !F.sibuk) gambar(); }, 4000); gambar(); return; }
    YAKIN = ''; clearTimeout(yakinT); var f = F; if (f.sibuk) return; f.sibuk = true; f.cidFoto = f.cidFoto || cidBaru(); gambar(); var nm = 'Foto DO ' + f.r.id + ' tadi '; /* bersih-bug-23des */
    panggil('kosongkanFoto', { id: f.r.id, cid: f.cidFoto }, 120000).then(function (j) { f.sibuk = false; if (F !== f || !el) { roti(j.ok ? nm + 'sudah dikosongkan.' : nm + 'BELUM dikosongkan: ' + (j.login === false ? 'sesi habis.' : j.pesan || 'server menolak.')); if (el && D) muatDiam(); return; } if (habisSesi(j)) return roti(nm + 'BELUM dikosongkan: sesi habis.'); if (!j.ok) { f.pesan = j.pesan; gambar(true); return; } roti('Foto DO ' + f.r.id + ' dikosongkan' + (j.catatan ? '. ' + j.catatan : '')); SUB = ''; F = null; muatUlang(); }, function (e) { f.sibuk = false; if (F !== f || !el) return roti(nm + 'belum pasti dikosongkan: ' + e.message + ' Buka lagi DO-nya dan cek.'); f.pesan = e.message; gambar(true); });
  }

  /* ---------- ketukan ---------- */
  function cariTrip(id) { var L = SUB === '' && TAB === 'antre' ? (D && D.antre) || [] : (RW && RW.trip) || []; return L.filter(function (x) { return x.id === id; })[0]; }
  function web() { if (cpsMtb()) return roti('Bagian ini belum ada di App site MURATARA.'); /* isido-cps-mtb-19des */ if (CTX && CTX.lengkap) CTX.lengkap(K.INPUTDO); }
  function klik(ev) {
    var b = ev.target.closest('[data-g]'); if (!b || !el.contains(b)) return; var g = b.getAttribute('data-g'), i = g.indexOf(':'), n = i < 0 ? g : g.slice(0, i), v = i < 0 ? '' : g.slice(i + 1);
    if (n === 'diam') return; if (n === 'kembali') return kembali();
    if (n === 'tidak') { if (TANYA) { TANYA = null; gambar(); } return; }
    if (n === 'ya') { var t = TANYA; TANYA = null; if (t) t.ya(); return; }
    if (/^uj[A-Z]/.test(n)) return UJ().klik(n, v);
    if (/^kb[A-Z]/.test(n)) return KB().klik(n, v); if (n === 'kasbon') return lainSembunyi() ? void 0 : KB().masuk();
    if (/^bay[A-Z]/.test(n)) { if (bayBoleh()) BAY().klik(n, v); return; } /* antrean-bayung-19des */
    if (n === 'gajiMtb') { if (cpsMtb() && window.WHL_GAJIMTB) window.WHL_GAJIMTB.buka({ sesi: sesi, roti: roti, sesiHabis: CTX && CTX.sesiHabis }); return; } /* gaji-mtb-21des */
    if (n === 'eksBay') { if (cpsMtb() && window.WHL_EKSBAY) window.WHL_EKSBAY.buka({ panggil: panggil, roti: roti, habisSesi: habisSesi }); return; } /* export-bayung-20des */
    if (n === 'tab') { if (v === 'lain' && lainSembunyi()) v = 'antre'; TAB = v; galat = ''; memuat = ''; urut++; gambar(true); if (v === 'uj') return UJ().masukTab(); if (v === 'antre' && (!D || D.periode !== PERIODE)) { D = null; muatAntre(); } if (v === 'riwayat' && (!RW || RW.periode !== PERIODE)) { RW = null; muatRiwayat(0); } return; }
    if (n === 'saring') { SARING = v; return gambar(); } if (n === 'segar') return muatUlang(true); if (n === 'ulang') return muatUlang(false); if (n === 'web') return web();
    if (n === 'saringBuka') { srBuka = !srBuka; return gambar(); } if (n === 'saringPakai') { srBuka = false; return muatRiwayat(0); } if (n === 'saringHapus') { SR = { status: '', dari: '', sampai: '', shift: '', rute: '', lambung: '', cari: SR.cari }; return muatRiwayat(0); }
    if (n === 'lagi') return muatRiwayat(RW.hal + 1); if (n === 'lihat') { if (lainSembunyi()) return; SUB = 'lihat'; LH = null; gambarLihat(v); return; }
    if (n === 'rkpBuka') { RKP.buka = !RKP.buka; return rkpGambar(); } if (n === 'rkpSegar') { rkpMuat(true); return rkpGambar(); } if (n === 'rkpIsi') return rkpBukaDo(RKP.list && RKP.list[Number(v)]); if (n === 'rkpTulis') return rkpTulis(v); if (n === 'rkpBetul') { if (HASIL && HASIL.trip) bukaIsi(HASIL.trip); return; } /* rekap-bayung-hilang-22des */
    if (n === 'isi') { var r = cariTrip(v); if (r) bukaIsi(r); return; } if (n === 'rinci') { RC = cariTrip(v); if (RC) { SUB = 'rinci'; gambar(true); } return; } if (n === 'isiRinci') return bukaIsi(RC);
    if (n === 'isiUlang') { var id = F.r.id, pr = F.periode, fU = F; /* bersih-bug-23des */ F.sibuk = true; gambar(); panggil('trip', { id: id, periode: pr, segar: true }).then(function (h) { if (!el || F !== fU) return; if (habisSesi(h)) return; if (!h.ok) { F.sibuk = false; F.pesan = h.pesan; return gambar(true); } pasangHasil({ trip: h.trip }); bukaIsi(h.trip); }, function (e) { if (el && F === fU) { F.sibuk = false; F.pesan = e.message; gambar(true); } }); return; }
    if (n === 'cps') { if (F && SUB === 'isi') cpsKlik(v); return; } /* isido-cps-mtb-19des */
    if (F && SUB === 'isi' && !F.sibuk) { /* app-isi-do-simpel-13des */
      if (n === 'ubah') { var ks = v.split(','); ks.forEach(function (k) { F.buka[k] = F.tangan[k] = true; }); gambar(); return keKolom(ks[0]); }
      if (n === 'cocok') { F.cocok = !F.cocok; if (F.salah === 'cocok') F.salah = ''; return gambar(); }
      if (n === 'malam') { if (!lewatMalam()) return; if (v === 'muat') { F.v.tglMuat = geserTgl(F.v.tglMuat, -1); delete F.asal.tglMuat; } else { F.v.tglBongkar = geserTgl(F.v.tglBongkar, 1); F.asal.tglBongkar = 'malam'; } return gambar(); }
      if (n === 'malamTidak') { ['jamMuat', 'jamBongkar'].forEach(function (k) { F.buka[k] = F.tangan[k] = true; }); gambar(); return keKolom('jamBongkar'); }
      if (n === 'kamera') return kamera(); if (n === 'fotoBar') return fotoBar(); if (n === 'barBuka') { F.barBuka = !F.barBuka; gambar(); var ib = document.getElementById('admBar'); if (ib) ib.focus(); return; }
    }
    if (n === 'bar') return pakaiBar(); if (n === 'simpan') return simpan(); if (n === 'fotoKosong') return kosongkanFoto(); if (n === 'foto') { var ft = (SUB === 'isi' ? F.r : RC).foto; if (ft && /^https:/.test(ft.url) && CTX.lengkap) CTX.lengkap(ft.url); }
  }
  function gambarLihat(j) { LH = { jenis: j, d: null }; gambar(true); muatLihat(j); }
  function ketik(ev) {
    var e = ev.target, f = e.getAttribute('data-f'), s = e.getAttribute('data-s'), jm = e.getAttribute('data-j'), uj = e.getAttribute('data-u');
    var cc = e.getAttribute('data-c'); if (cc && F && SUB === 'isi') return cpsKetik(cc, e, ev); /* isido-cps-mtb-19des */
    if (uj && uj.slice(0, 4) === 'bay:') return BAY().ketik(uj, e, ev.type === 'change'); /* antrean-bayung-19des */
    if (uj && uj.slice(0, 3) === 'kb:') return KB().ketik(uj, e, ev.type === 'change');
    if (uj) return UJ().ketik(uj, e, ev.type === 'change');
    if (jm && F) { var w = e.closest('.admJam').querySelectorAll('select'), x = w[0].value + ':' + w[1].value; F.v[jm] = x === ':' ? '' : x; Array.prototype.forEach.call(w, function (q) { q.classList.remove('admOto', 'admSalah'); }); if (F.salah === jm) F.salah = ''; ketikan(jm); return; }
    if (f && F) { F.v[f] = e.value; e.classList.remove('admOto'); /* asal nilai diurus ketikan() */ if (F.salah === f) { F.salah = ''; e.classList.remove('admSalah'); } if (f !== '_bar') { ketikan(f); if (f === 'sjb') cekSjb(900); } var j = document.getElementById('admJalur'); if (j && f === 'jalur') j.textContent = infoJalur(); return; }
    if (!s) return;
    if (s === 'periode') { if (ev.type !== 'change' || e.value === PERIODE) return; PERIODE = e.value; D = RW = null; if (LH) LH.d = null; SR.dari = SR.sampai = ''; muatUlang(); return; }
    if (s === 'cari') { if (ev.type !== 'input') return; CARI = e.value; var a = document.getElementById('admAntre'); if (a && D) a.innerHTML = el.classList.contains('w3-layar') && W3() ? daftarAntreA() : daftarAntre(); return; }
    if (s === 'rcari') { if (ev.type !== 'input') return; SR.cari = e.value; clearTimeout(cariT); cariT = setTimeout(function () { if (el && TAB === 'riwayat' && !SUB) muatRiwayat(0); }, 700); return; }
    SR[s] = e.value;
  }
  function ketikan(k) { delete F.asal[k]; F.oto[k] = 0; F.tangan[k] = true; var a = document.getElementById('admA_' + k); if (a) a.remove(); segarkan(); }
  function tutup() { if (!el) return false; if (window.WHL_ADMSCAN) window.WHL_ADMSCAN.tutup(); clearTimeout(sjbT); var d = el; el = null; urut++; memuat = ''; TANYA = null; F = null; SUB = ''; if (UJM) UJM.lupakan(); if (KBM) KBM.lupakan(); if (BAYM) BAYM.lupakan(); d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  /** Kembali: kotak tanya, lalu isian (2 ketukan kalau ada ketikan yang belum disimpan), rincian, daftar, lalu tutup. */
  function kembali() {
    if (!el) return false; if (window.WHL_ADMSCAN && window.WHL_ADMSCAN.tutup()) return true; if (TANYA) { TANYA = null; gambar(); return true; }
    if (SUB === 'uj' && UJ().kembali()) return true;
    if (SUB === 'kb' && KB().kembali()) { if (!SUB) muatKurang(); return true; }
    if (SUB === 'bay' && BAY().kembali()) return true; /* antrean-bayung-19des */
    if (SUB === 'isi') { if (F.sibuk) { roti('Masih menyimpan, tunggu sebentar.'); return true; } if (JSON.stringify(F.v) !== F.awal && YAKIN !== 'buang') { YAKIN = 'buang'; clearTimeout(yakinT); yakinT = setTimeout(function () { YAKIN = ''; }, 4000); roti('Isian belum disimpan. Tekan Kembali sekali lagi untuk membuangnya.'); return true; } YAKIN = ''; F = null; SUB = RC && TAB === 'riwayat' ? 'rinci' : ''; gambar(true); return true; }
    if (SUB) { SUB = ''; RC = null; HASIL = null; galat = ''; gambar(true); muatKurang(); return true; }
    if (TAB !== 'antre') { TAB = 'antre'; galat = ''; gambar(true); if (!D || D.periode !== PERIODE) { D = null; muatAntre(); } return true; }
    return tutup();
  }
  function buka(c) { CTX = c || CTX; var S = sesi(), id = S && S.user ? String(S.user.nrp || S.user.nama || '') + '|' + (S.site || '') : ''; if (id !== SIAPA) lupakan(); SIAPA = id; TAB = 'antre'; SUB = ''; galat = ''; if (!boleh(S)) { web(); return; } gambar(true); muatAntre(); }
  function lupakan() { RKP.no++; RKP.tulis = ''; RKP.list = null; RKP.muat = RKP.buka = RKP.mati = false; RKP.galat = ''; /* rekap-bayung-hilang-22des */ UK = null; ADMIN = false; D = RW = LH = F = RC = HASIL = TANYA = null; PERIODE = ''; CARI = ''; SARING = ''; SR = { status: '', dari: '', sampai: '', shift: '', rute: '', lambung: '', cari: '' }; SIAPA = ''; tutup(); }
  function cocok(u, S) { return !!u && u === K.INPUTDO && boleh(S); } /* alamat Administrasi site ini -> layar app */
  window.WHL_ADMAPP = { boleh: boleh, cocok: cocok, buka: buka, kembali: kembali, lupakan: lupakan,
    _uji: { periksa: periksa, jam24: jam24, parseBarcode1: parseBarcode1, parseBarcode2: parseBarcode2, unitScanBeda: unitScanBeda, raguTonase: raguTonase, shiftKerja: shiftKerja, bacaDes: bacaDes, selisih: selisih, scanMip: scanMip, isi: function () { return F; } } };
})();
