/* WHL App — STOK SOLAR POOL 108, layar asli (app-solar-12des, Gudi 12 Des 2026). Menggantikan halaman web Apps Script di dalam app.
 * Server: project Stok Solar, SolarApp.gs doPost -> fungsi LAMA yang sama dengan halaman web (angka sisa tangki = REKAP POOL 108, satu sumber).
 * Layar: Keluar | Masuk | Stok | Voucher | Laporan (+ rincian hari, ubah voucher, ubah catatan).
 * Sinyal putus: isian + foto disimpan DULU di HP (IndexedDB whlSolar, per akun) sebelum dikirim, ID kiriman dibuat sekali -> server tidak mencatat dobel.
 * Yang boleh: peran dengan kartu "Stok Solar WHL" (pimpinan, penuh, fuelman). Diperiksa lagi di server tiap permintaan.
 * gaya-a-solar-15des (Gudi): tampilan gaya A dari WHL_3D. Fungsi server, isi kiriman, cid, validasi, dan aturan TIDAK berubah.
 * Halaman web lama tetap ada: tombol "Halaman web" di tab Laporan.
 */
(function () {
  'use strict';
  var K = window.WHL_KONFIG || {}, URL_SERVO = 'https://script.google.com/macros/s/AKfycbwtQwcT7H-sRDTULlgzHWZpXg6g1CMzY5LrLG1hvCRVKOsoCvN4PxejxN8XTDD1VGSW/exec';
  var TABS = [['keluar', 'Keluar'], ['masuk', 'Masuk'], ['stok', 'Stok'], ['voucher', 'Voucher'], ['laporan', 'Laporan']];
  var MODE = [['VS', 'Voucher VS', 'dari Input DO'], /* solar-tanpa-manual-14des: pilihan MN disembunyikan (Reza 14 Des); catatan MN- lama dan kiriman MN yang masih antre tetap jalan */ ['SC', 'Unit vendor', 'DZM / TTA / SUN'], ['CPS', 'CPS lama', 'ketik nomor']];
  var JENIS = [['MASUK', 'Masuk', 'solar datang'], ['OPNAME', 'Opname', 'hasil ukur tangki'], ['SUSUT PENGISIAN', 'Susut isi', 'saat bongkar'], ['SUSUT PEMAKAIAN', 'Susut pakai', 'bukan lewat voucher']];
  var AWAL_DATA = '2026-07-31'; /* sama dengan tombol "Semua" di halaman web */
  var CTX = null, lapisEl = null, SIAPA = '', TAB = 'keluar', SUB = '', YAKIN = '', yakinT = null, SIBUK = '', URUT = 0;
  var AW = null, awLama = false, MA = null, SM = null, PR = null, HR = null, RV = null, CR = null, GALAT = {}, MUAT = {}, STOK = null;
  var FK = null, FM = null, ED = null, SUKSES = null, PESAN = '', ANTRE = [], antreJalan = false;
  var ST = { bln: '', cari: '', saring: '', tgl: '' }, VS = { saring: 'belum', hari: '', cari: '' }, LP = { p: '7', a: '', b: '', rinci: false, bln: '', hasil: null }, MASUK_SEMUA = false;

  /* ---------- kecil-kecil ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString('id-ID'); } /* sama dengan form HP lama */
  function lt(n) { return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 }); }
  function angkaSaja(s) { return String(s || '').replace(/\D/g, ''); }
  /* "10.000" = sepuluh ribu, "10,5" = sepuluh koma lima; NaN = tidak dikenali */
  function bacaLiter(s) { s = String(s == null ? '' : s).replace(/\s/g, ''); if (!s) return 0; if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /^\d+(,\d+)?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.')); return NaN; }
  function tgl(s) { var p = String(s || '').split('-'); return p.length === 3 ? +p[2] + '/' + p[1] + '/' + p[0] : String(s || ''); }
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function namaBln(b) { var m = /^(\d{4})-(\d{2})/.exec(b || ''); return m ? BLN[+m[2] - 1] + ' ' + m[1] : ''; }
  function wib() { return new Date(Date.now() + 7 * 36e5); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function geser(s, n) { return iso(new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5)); }
  function hariIni() { return iso(wib()); }
  function jamTambang() { var w = wib(), j = w.getUTCHours(); return { lapor: j < 7 ? geser(iso(w), -1) : iso(w), shift: j >= 7 && j < 19 ? 'Shift 1' : 'Shift 2', jam: w.toISOString().slice(11, 16) }; }
  function jml(L, k) { return (L || []).reduce(function (a, o) { return a + (Number(o[k]) || 0); }, 0); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(S) { return S && S.user ? String(S.user.nrp || S.user.id || S.idProfil || S.idKetik || '').toUpperCase() : ''; }
  function getar(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* */ } }
  function cidBaru() { var a = new Uint8Array(8), s = ''; try { window.crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 8; i++) a[i] = Math.random() * 256; } for (var j = 0; j < 8; j++) s += ('0' + a[j].toString(16)).slice(-2); return 'a' + Date.now().toString(36) + s.slice(0, 10); }
  function alamat() { var S = window.WHL_SITE; if (K.UJI && K.SOLAR) return K.SOLAR; return S && S.lain && S.lain() ? (S.app ? S.app('SOLAR') : '') : URL_SERVO; }
  function boleh(S) {
    S = S || sesi(); if (!S || !S.user || !S.tokenPusat || !/^http/.test(alamat() || '')) return false;
    if (/^(driver|pantau|hrd)$/.test(S.user.peran || '')) return false;
    if (window.WHL_SITE && window.WHL_SITE.mati && window.WHL_SITE.mati('app:Stok Solar WHL')) return false;
    var A = S.user.apps || []; return A.indexOf('*') >= 0 || A.indexOf('solar') >= 0;
  }
  function cocok(u, S) { return !!u && u === alamat() && boleh(S); }
  function cekSiapa() { var k = akun(sesi()); if (k === SIAPA) return; kosongkan(); SIAPA = k; }
  function kosongkan() { URUT++; AW = MA = SM = PR = HR = RV = CR = STOK = FK = FM = ED = SUKSES = null; GALAT = {}; MUAT = {}; ANTRE = []; PESAN = ''; SIBUK = ''; TAB = 'keluar'; SUB = ''; MASUK_SEMUA = false; LP.hasil = null; }

  /* ---------- server ---------- */
  function rpc(aksi, data, ms) {
    var S = sesi(), jalan = null, jam = null;
    if (!S || !S.tokenPusat) return Promise.reject(new Error('Belum masuk / sesi habis.'));
    var P = fetch(alamat(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ api: 'solar', token: S.tokenPusat, aksi: aksi, data: data || {} }), redirect: 'follow', credentials: 'omit' })
      .then(function (r) { return r.text(); }, function () { throw galatJaringan('Tidak tersambung ke server. Cek sinyal.'); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { var g = galatJaringan('Server Stok Solar belum menjawab dengan benar.'); g.bukanJson = true; throw g; } });
    var W = new Promise(function (ok, gagal) { jam = setTimeout(function () { gagal(galatJaringan('Sinyal lambat, belum ada jawaban server.')); }, ms || 60000); });
    jalan = Promise.race([P, W]); jalan.then(function () { clearTimeout(jam); }, function () { clearTimeout(jam); }); return jalan;
  }
  function galatJaringan(t) { var e = new Error(t); e.jaringan = true; return e; }
  /** untuk baca & ubah: hasil, atau Error dengan pesan yang bisa dibaca orang. */
  function minta(aksi, data, ms) { return rpc(aksi, data, ms).then(function (h) { if (h && h.ok) return h.hasil; var e = new Error((h && h.pesan) || 'Gagal.'); e.h = h; throw e; }); }
  function muat(kunci, aksi, data, taruh, ms) {
    if (MUAT[kunci]) return MUAT[kunci]; var u = URUT; delete GALAT[kunci];
    var p = MUAT[kunci] = minta(aksi, data, ms).then(function (h) { if (u !== URUT) return; delete MUAT[kunci]; taruh(h); gambar(); }, function (e) { if (u !== URUT) return; delete MUAT[kunci]; GALAT[kunci] = e.message; gambar(); });
    return p;
  }
  function muatAwal() { return muat('awal', 'awal', null, function (h) { pakaiAwal(h, false); simpanLokal('awal|' + SIAPA, h); }); }
  function pakaiAwal(h, lama) { AW = h; awLama = !!lama; if (h.stok && !h.stok.error) STOK = { s: h.stok, lama: !!lama }; }
  function pakaiHari(r) { if (!AW) return; ['hariIniList', 'hariIniJumlah', 'hariIniLiter', 'unitHari'].forEach(function (k) { if (r[k] != null) AW[k] = r[k]; }); AW.listTgl = r.tglLapor || AW.listTgl; if (r.stok && !r.stok.error) STOK = { s: r.stok, lama: false }; SM = null; PR = null; }
  function muatMasuk() { return muat('masuk', 'masukAwal', null, function (h) { MA = h; if (FM && !FM.sumber && !FM.ubahSumber && h.sumber && h.sumber[0]) FM.sumber = h.sumber[0]; }); }
  function muatSemua() { return muat('semua', 'semua', null, function (h) { SM = h; var b = bulanAda(); if (b.indexOf(ST.bln) < 0) ST.bln = b.indexOf(h.hariIni.slice(0, 7)) >= 0 ? h.hariIni.slice(0, 7) : b[0] || ''; }, 120000); }
  function muatPeriode() { var r = rentang(); if (!r) return; PR = null; delete MUAT.periode; var t = r.a + r.b; muat('periode', 'periode', r, function (h) { var k = rentang(); if (k && k.a + k.b === t) PR = h; }, 90000); gambar(); }
  function muatHari(t) { HR = { tgl: t, d: null }; delete MUAT.hari; SUB = 'hari'; muat('hari', 'hari', { tgl: t }, function (h) { if (HR && HR.tgl === h.iso) HR.d = h; }); gambar(); keAtas(); }

  /* ---------- simpanan HP (IndexedDB) ---------- */
  var DBP = null;
  function db() {
    if (!DBP) DBP = new Promise(function (ok, gagal) {
      if (!window.indexedDB) { gagal(new Error('tidak ada')); return; }
      var r = indexedDB.open('whlSolar', 1); r.onupgradeneeded = function () { r.result.createObjectStore('antre', { keyPath: 'cid' }); r.result.createObjectStore('kv'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { DBP = null; gagal(r.error); };
    });
    return DBP;
  }
  function toko(nama, mode, f) { return db().then(function (d) { return new Promise(function (ok, gagal) { var t = d.transaction(nama, mode), q = f(t.objectStore(nama)); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { gagal(t.error); }; }); }); }
  function simpanLokal(k, v) { return toko('kv', 'readwrite', function (s) { return s.put(v, k); }).catch(function () { /* */ }); }
  function bacaLokal(k) { return toko('kv', 'readonly', function (s) { return s.get(k); }).catch(function () { return null; }); }
  function antreTaruh(x) { return toko('antre', 'readwrite', function (s) { return s.put(x); }); }
  function antreHapus(cid) { return toko('antre', 'readwrite', function (s) { return s.delete(cid); }); }
  function antreBaca() { var a = SIAPA; return toko('antre', 'readonly', function (s) { return s.getAll(); }).then(function (L) { if (a === SIAPA) ANTRE = (L || []).filter(function (x) { return x.akun === a; }).sort(function (p, q) { return p.t - q.t; }); return ANTRE; }, function () { return ANTRE; }); }

  /** Simpan ke HP -> kirim. Balas {status:'ok'|'tolak'|'antre'|'login'|'gagal', h, pesan}. */
  function kirimBaru(x) {
    return antreTaruh(x).then(function () { return true; }, function () { return false; }).then(function (tersimpan) { return kirimSatu(x).then(function (r) { if (r.status === 'antre' && !tersimpan) r.status = 'gagal'; return antreBaca().then(function () { return r; }); }); });
  }
  var DIKIRIM = {};
  function kirimSatu(x) {
    if (DIKIRIM[x.cid]) return DIKIRIM[x.cid];
    if (x.akun !== akun(sesi())) return Promise.resolve({ status: 'antre', pesan: 'Akun lain sedang masuk.' });
    var p = DIKIRIM[x.cid] = rpc(x.jenis === 'keluar' ? 'keluarSimpan' : 'masukSimpan', x.data, 90000).then(function (h) {
      if (h && h.ok) return antreHapus(x.cid).catch(function () { /* */ }).then(function () { return { status: 'ok', h: h.hasil }; });
      if (h && h.login === false) return { status: 'login', pesan: h.pesan };
      if (!h || h.sementara || h.mati || h.tolak) return { status: 'antre', pesan: (h && h.pesan) || 'Server sibuk.' };
      return { status: 'tolak', pesan: h.pesan || 'Ditolak server.' };
    }, function (e) { return { status: 'antre', pesan: e.message }; }).then(function (r) { delete DIKIRIM[x.cid]; return r; });
    return p;
  }
  function dorong() {
    if (antreJalan || SIBUK === 'simpan' || !boleh() || navigator.onLine === false) return Promise.resolve(); antreJalan = true; cekSiapa();
    return antreBaca().then(function (L) {
      return L.filter(function (x) { return !x.galat && !DIKIRIM[x.cid]; }).reduce(function (p, x) {
        return p.then(function (henti) {
          if (henti) return true;
          return kirimSatu(x).then(function (r) {
            if (r.status === 'ok') { if (SUKSES && SUKSES.tunda) SUKSES = { j: 'Sudah terkirim', v: r.h.voucher || namaJenis(x.data.jenis), t: x.data.lambung || tgl(x.data.tgl), l: x.data.liter, k: '' }; roti('Kiriman tertunda masuk: ' + (r.h.voucher || namaJenis(x.data.jenis)) + (x.data.lambung ? ' · ' + x.data.lambung : '')); if (x.jenis === 'keluar') pakaiHari(r.h); else { MA = null; SM = null; if (r.h.stok && !r.h.stok.error) STOK = { s: r.h.stok, lama: false }; } return false; }
            if (r.status === 'tolak') { x.galat = r.pesan; return antreTaruh(x).then(function () { return false; }, function () { return false; }); }
            return true;
          });
        });
      }, Promise.resolve(false));
    }).then(antreBaca).then(function () { antreJalan = false; if (lapisEl) gambar(); }, function () { antreJalan = false; });
  }
  window.addEventListener('online', function () { setTimeout(dorong, 1200); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { setTimeout(dorong, 1500); if (lapisEl) gambar(); } });
  setInterval(function () { if (ANTRE.some(function (x) { return !x.galat; })) dorong(); }, 45000);

  /* ---------- formulir ---------- */
  function fkBaru(mode) { var o = FK || {}; FK = { mode: mode || o.mode || 'VS', vs: '', vsH: null, cari: '', unit: null, driver: '', nopol: '', kode: 'WHL', voucher: '', liter: '', rute: mode && mode !== o.mode ? '' : o.rute || '', shift: mode && mode !== o.mode ? '' : o.shift || '', lapor: o.lapor || '', tglV: '', vendor: '', lamSC: '', pengawas: '', foto: null, cid: '', lain: false }; if (FK.mode === 'VS') FK.rute = ''; return FK; }
  function fmBaru() { FM = { jenis: FM ? FM.jenis : 'MASUK', liter: '', tgl: '', jam: '', noDo: '', sumber: MA && MA.sumber && MA.sumber[0] || '', ket: '', cid: '', lain: false }; return FM; }
  function lapor() { return FK.lapor || jamTambang().lapor; }
  function tglV() { return FK.tglV || lapor(); }
  function shift() { return FK.shift || jamTambang().shift; }
  function unitWhl() { var V = AW && AW.vendor && AW.vendor.vendor || ['DZM', 'TTA', 'SUN']; return (AW && AW.units || []).filter(function (u) { return V.indexOf(String(u.unit || '').toUpperCase()) < 0; }); }
  function tebak(q) {
    var d = angkaSaja(q), U = unitWhl(); if (!d) return null;
    var m = U.filter(function (u) { return angkaSaja(u.lambung) === d; })[0] || U.filter(function (u) { return angkaSaja(u.lambung).replace(/^0+/, '') === d.replace(/^0+/, ''); })[0]; if (m) return m;
    return { lambung: 'WHL ' + (d.length < 3 ? ('00' + d).slice(-3) : d), nopol: 'B ' + (d.length <= 3 ? '8' + ('00' + d).slice(-3) : d) + ' WHL', driver: '', unit: 'WHL', baru: true };
  }
  function pilihUnit(u) { FK.unit = u; FK.driver = u.driver || ''; FK.nopol = u.nopol || ''; FK.kode = u.unit || 'WHL'; FK.cid = ''; }
  function namaJenis(j) { var x = JENIS.filter(function (a) { return a[0] === j; })[0]; return x ? x[1] : String(j || ''); }
  function kurang() { /* '' = siap disimpan */
    var n = bacaLiter(FK.liter);
    if (FK.mode === 'VS' && !(FK.vsH && FK.vsH.ok)) return angkaSaja(FK.vs).length < 8 ? 'Ketik 8 angka nomor voucher VS dulu.' : 'Voucher VS belum lolos cek.';
    if (FK.mode === 'SC') { if (!FK.vendor) return 'Pilih vendor dulu.'; if (!FK.lamSC) return 'Pilih lambung vendor dulu.'; } else if (!FK.unit) return 'Pilih unit dulu.';
    if (FK.mode === 'CPS' && !FK.voucher) return 'Isi nomor voucher dulu.';
    if (FK.mode === 'MN' && !FK.driver.trim()) return 'Nama driver wajib diisi.';
    if (!(n > 0)) return isNaN(n) ? 'Jumlah liter tidak terbaca.' : 'Isi jumlah liter dulu.';
    if (n > 2000) return 'Jumlah liter tidak masuk akal.';
    if (FK.mode !== 'SC' && !FK.rute.trim()) return 'Pilih rute / keperluan dulu.';
    if (FK.mode === 'MN' && !FK.pengawas.trim()) return 'Nama pengawas yang TTD wajib diisi.';
    if (!FK.foto) return 'Foto bukti voucher wajib.';
    return '';
  }
  function dataKeluar() {
    var m = FK.mode, sc = m === 'SC'; if (!FK.cid) FK.cid = cidBaru();
    return { mode: m, cid: FK.cid, foto: { b64: FK.foto.b64, mime: FK.foto.mime }, tglLapor: lapor(), tglVoucher: sc ? lapor() : tglV(), shift: shift(), lambung: sc ? FK.lamSC : FK.unit.lambung, nopol: sc ? '' : atas(FK.nopol), driver: atas(FK.driver),
      unit: sc ? FK.vendor : FK.kode || 'WHL', vendor: sc ? FK.vendor : '', voucher: m === 'VS' ? FK.vsH.voucher : m === 'CPS' ? FK.voucher : '', liter: bacaLiter(FK.liter), rute: atas(FK.rute), pengawas: m === 'MN' ? atas(FK.pengawas) : '' };
  }
  function atas(s) { return String(s || '').trim().toUpperCase(); }
  function kembar(d) { /* voucher tanpa nomor: unit + liter sama hari ini sudah ada / masih antre */
    if (d.mode !== 'SC' && d.mode !== 'MN') return ''; var f = function (o) { return o.lambung === d.lambung && Number(o.liter) === d.liter && o.tglLapor === d.tglLapor; };
    if (ANTRE.some(function (x) { return x.jenis === 'keluar' && x.cid !== d.cid && f(x.data); })) return d.lambung + ' ' + lt(d.liter) + ' L sudah ada di daftar yang menunggu sinyal.';
    var o = (AW && AW.hariIniList || []).filter(f)[0]; return o ? d.lambung + ' ' + lt(d.liter) + ' L sudah tercatat hari ini (' + o.voucher + ').' : '';
  }
  function simpanKeluar() {
    if (SIBUK) return; PESAN = kurang(); if (PESAN) { gambar(); getar([60, 40, 60]); return; }
    var d = dataKeluar(), k = kembar(d); if (k && YAKIN !== 'simpanKeluar') { PESAN = k + ' Ketuk Simpan sekali lagi kalau ini memang pengisian lain.'; yakin('simpanKeluar'); return; }
    YAKIN = ''; clearTimeout(yakinT); kirimForm({ cid: d.cid, akun: SIAPA, jenis: 'keluar', data: d, t: Date.now() });
  }
  function simpanMasuk() {
    if (SIBUK) return; var n = bacaLiter(FM.liter); PESAN = '';
    if (isNaN(n)) PESAN = 'Jumlah liter tidak terbaca.'; else if (FM.jenis !== 'OPNAME' && !(n > 0)) PESAN = 'Isi jumlah liter dulu.'; else if (FM.jenis === 'OPNAME' && FM.liter === '') PESAN = 'Isi hasil ukur tangki dulu (boleh 0).'; else if (n > 200000) PESAN = 'Jumlah liter tidak masuk akal.';
    if (PESAN) { gambar(); getar([60, 40, 60]); return; }
    if (!FM.cid) FM.cid = cidBaru();
    var d = { cid: FM.cid, jenis: FM.jenis, liter: n, tgl: FM.tgl || hariIni(), jam: FM.jam || jamTambang().jam, noDo: atas(FM.noDo), sumber: atas(FM.sumber), ket: atas(FM.ket) };
    kirimForm({ cid: d.cid, akun: SIAPA, jenis: 'masuk', data: d, t: Date.now() });
  }
  function kirimForm(x) {
    SIBUK = 'simpan'; PESAN = ''; gambar(); var u = URUT, keluar = x.jenis === 'keluar';
    kirimBaru(x).then(function (r) {
      if (u !== URUT) return; SIBUK = '';
      if (r.status === 'ok') {
        SUKSES = keluar ? { penuh: true, keluar: true, d: x.data.driver, r: x.data.mode === 'SC' ? '' : x.data.rute, j: r.h.sudahTerkirim ? 'Sudah tersimpan sebelumnya' : 'Tersimpan', v: r.h.voucher, t: r.h.lambung, l: r.h.liter, k: tgl(x.data.tglLapor) + ', ' + x.data.shift, tanda: !!(r.h.tandaAdmin && r.h.tandaAdmin.n) } : { penuh: true, j: r.h.sudahTerkirim ? 'Sudah tersimpan sebelumnya' : 'Tersimpan', v: namaJenis(r.h.jenis), t: namaJenis(r.h.jenis) + ', ' + tgl(r.h.tgl), l: r.h.liter, k: '' };
        pindah('maju', null, function () { if (keluar) { pakaiHari(r.h); fkBaru(); } else { if (r.h.stok && !r.h.stok.error) STOK = { s: r.h.stok, lama: false }; fmBaru(); SM = null; PR = null; muatMasuk(); } });
        if (lapisEl) W3.rayakan(lapisEl); return;
      }
      if (r.status === 'tolak') { antreHapus(x.cid).catch(function () { /* */ }).then(antreBaca).then(function () { gambar(); }); if (keluar) FK.cid = ''; else FM.cid = ''; PESAN = r.pesan; gambar(); getar([60, 40, 60]); return; }
      if (r.status === 'gagal') { PESAN = r.pesan + ' Isian masih di layar ini. Jangan diubah, ketuk Simpan lagi.'; gambar(); return; } /* HP tidak bisa menyimpan antrean: ID kiriman tetap sama */
      SUKSES = { tunda: true, j: 'Disimpan di HP', v: keluar ? x.data.voucher || x.data.mode : namaJenis(x.data.jenis), t: x.data.lambung || tgl(x.data.tgl), l: x.data.liter, k: r.status === 'login' ? 'Sesi habis. Masuk lagi, lalu kiriman jalan sendiri.' : 'Belum terkirim. Jalan sendiri saat ada sinyal, jangan diketik ulang.' };
      if (keluar) fkBaru(); else fmBaru(); gambar(); keAtas();
    });
  }
  function fotoBaca(file) {
    if (!file) return; if (String(file.type || 'image').indexOf('image') !== 0) { PESAN = 'File harus gambar.'; gambar(); return; }
    var f = FK, url = URL.createObjectURL(file), img = new Image(); f.fotoMuat = true; gambar();
    img.onload = function () {
      var W = img.naturalWidth, H = img.naturalHeight, s = Math.min(1, 1280 / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * s)); c.height = Math.max(1, Math.round(H * s));
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      var q = 0.72, du = c.toDataURL('image/jpeg', q); while (du.length > 1100000 && q > 0.4) { q -= 0.12; du = c.toDataURL('image/jpeg', q); }
      URL.revokeObjectURL(url); f.fotoMuat = false; f.foto = { b64: du.split(',')[1], mime: 'image/jpeg', kb: Math.round(du.length * 0.75 / 1024) }; PESAN = ''; gambar();
    };
    img.onerror = function () { URL.revokeObjectURL(url); f.fotoMuat = false; f.foto = null; PESAN = 'Foto tidak bisa dibaca. Coba ambil ulang.'; gambar(); };
    img.src = url;
  }
  function cekVS() {
    var d = angkaSaja(FK.vs), f = FK; f.vsH = null; f.cid = ''; if (d.length < 8) { gambar(); return; }
    f.vsH = { cari: true }; gambar();
    minta('cekVS', { no: d }, 45000).then(function (r) {
      if (FK !== f || angkaSaja(f.vs) !== d) return; f.vsH = r;
      if (r.ok && r.vs) { var v = r.vs, u = unitWhl().filter(function (x) { return x.lambung === v.lambung; })[0]; if (v.lambung) pilihUnit({ lambung: v.lambung, nopol: v.nopol || (u && u.nopol) || '', driver: v.driver || (u && u.driver) || '', unit: (u && u.unit) || 'WHL' });
        if (v.liter > 0) f.liter = lt(Math.round(v.liter)); if (v.rute) f.rute = v.rute; if (v.tgl) { f.tglV = v.tgl; if (v.tgl > lapor()) f.lapor = v.tgl; } getar([20, 30, 20]); } else getar([60, 40, 60]);
      gambar();
    }, function (e) { if (FK !== f || angkaSaja(f.vs) !== d) return; f.vsH = { galat: e.message }; gambar(); });
  }

  /* ---------- gaya A (gaya-a-solar-15des): bahan dari whl3d.css, di sini hanya yang khas solar ---------- */
  function gaya() {
    if (document.getElementById('slrGaya')) return; var s = document.createElement('style'); s.id = 'slrGaya';
    s.textContent = '.slrLapis .w3-isi{padding-bottom:calc(150px + env(safe-area-inset-bottom))}.slrLapis .w3-kotak{padding:16px;min-width:0;box-sizing:border-box}.slrLapis .w3-kotak>h3,.slrH{margin:0 0 12px;font-size:17px;font-weight:800;letter-spacing:-.2px}.slrH{margin:22px 4px 12px}.slrTk .w3-kilau{display:none}'
      + '.slrLapis .w3-total>b i{font-style:normal;font-size:20px;letter-spacing:0}.slrLapis .w3-total>b.teks{font-size:27px;letter-spacing:-.6px}.slrLapis .w3-total .w3-lenc{display:inline-block;margin:4px 0 2px}.slrLapis .adaG .w3-benda{width:132px;bottom:40px}.slrCap{position:relative;font-size:12.5px;font-weight:600;color:var(--w3-sub);margin:-12px 0 2px!important;padding-top:2px}'
      + '.slrLapis .slrBl .w3-chips{margin:0 -14px 14px;padding-left:14px;padding-right:14px}.slrTab .w3-tab button{font-size:13.5px;padding:0!important}.slrK{font-size:13.5px;color:var(--w3-rd);line-height:1.5}.slrK b{color:var(--w3-tk)}.slrL{display:block;font-size:13.5px;font-weight:700;color:var(--w3-rd);margin:16px 2px 7px}.slrLapis p.slrRk{margin:0 4px 14px}'
      + '.slrLapis .w3-pilihan{margin-bottom:0}.slrTiga .w3-pilihan button{flex-direction:column;text-align:center!important;justify-content:center;padding:10px 4px!important;min-height:66px}.slrTiga .w3-pilihan b{font-size:13.5px}.slrTiga .w3-pilihan small{font-size:12px}'
      + '.slrLapis .w3-chips{margin:10px -16px 0;padding:2px 16px 8px}.slrLapis .w3-chips.muatS{flex-wrap:wrap;overflow:visible}.slrLapis .w3-kubus>div>.w3-chips{margin-left:-14px;margin-right:-14px}.slrSegar .w3-cincin>b{font-size:25px;padding-top:35px;letter-spacing:-.8px}.slrSegar .w3-cincin>b small{font-size:14px}.slrLapis .w3-chip{box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}'
      + '.slrDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.slrLapis .isian{font-family:inherit;width:100%;min-width:0;min-height:52px;padding:12px 14px;box-sizing:border-box;font-weight:700;font-size:16px;border-radius:16px;border:1.5px solid var(--w3-tp);background:var(--w3-kr);color:var(--w3-tk);scroll-margin:90px 0 180px}.slrLapis .isian:focus{outline:none;border-color:var(--w3-tt);box-shadow:0 0 0 3px rgba(60,140,230,.3)}.slrLapis .isian:disabled{opacity:.65}.slrKap{text-transform:uppercase}.slrKap::placeholder{text-transform:none}'
      + '.slrLapis .isian.slrBesar{text-align:center;font-size:40px;font-weight:800;letter-spacing:-1.2px;min-height:72px;padding:6px 10px;font-variant-numeric:tabular-nums}.slrLapis .isian.slrBesar::placeholder{color:var(--w3-tp);opacity:.55}.slrLt{position:relative}.slrLt>span{position:absolute;right:18px;bottom:22px;font-weight:800;font-size:18px;color:var(--w3-rd);pointer-events:none}'
      + '.slrUn{display:flex;gap:2px;overflow-x:auto;margin:10px -16px 0;padding:8px 12px 6px;scrollbar-width:none}.slrUn::-webkit-scrollbar{display:none}.slrUn button{position:relative;flex:none;width:70px;text-align:center!important}.slrUn .w3-foto{margin:0 auto 6px;width:54px;height:54px}.slrUn small{display:block;font-size:12px;font-weight:700;color:var(--w3-rd);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 2px}.slrUn .on .w3-foto{box-shadow:0 0 0 3px var(--w3-kr),0 0 0 6px #f0a21d}.slrUn .on small{color:var(--w3-tk)}.slrUn em{position:absolute;right:4px;top:-5px;font-style:normal;font-size:12px;font-weight:800;border-radius:99px;padding:1px 7px;background:#ffe9b8;color:#7a4700;box-shadow:0 1px 3px rgba(0,0,0,.3)}'
      + '.slrDk b{font-size:15px;letter-spacing:-.4px}.slrDk b.pj{font-size:12.5px}.slrDk.besar b{font-size:25px}.slrTx{border-radius:20px;margin-top:14px;padding:14px;background:var(--w3-bg);box-shadow:0 2px 4px rgba(8,28,70,.16) inset}.slrTx.baik{box-shadow:0 0 0 2px #1c9c58}.slrTx .k1{display:flex;gap:12px;align-items:center}.slrLapis .w3-pesan{margin:14px 0 0}.slrLapis .w3-isi>.w3-pesan,.slrLapis .w3-kubus>div>.w3-pesan{margin:0 0 14px}.slrLapis .w3-pesan .w3-kecilT{margin-top:10px;background:rgba(255,255,255,.75)!important;color:inherit}'
      + '.slrJl{flex:none;font-size:18px;letter-spacing:-.4px;white-space:nowrap;font-variant-numeric:tabular-nums}.slrV .k1{align-items:flex-start}.slrKk{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;margin-top:11px}.slrKk .w3-lenc{align-self:center}.slrKk .w3-lenc:last-of-type{margin-right:auto}.slrLapis .w3-kecilT{box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr);text-align:center}.slrV.batal{opacity:.7}.slrV.batal .tx>b,.slrV.batal .slrJl{text-decoration:line-through}'
      + '.slrTg{flex:none;width:48px;height:52px;border-radius:14px;overflow:hidden;text-align:center;background:var(--w3-kr);box-shadow:0 0 0 1px var(--w3-gr),0 5px 9px -4px rgba(8,28,70,.45)}.slrTg i{display:block;font:800 12px/18px "Plus Jakarta Sans",sans-serif;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))}.slrTg b{display:block;font-size:20px;line-height:33px}.slrPs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 10px;margin-top:12px;padding-top:11px;border-top:1.5px dashed var(--w3-gr);font-size:13.5px;font-weight:800;font-variant-numeric:tabular-nums}.slrPs small{display:block;font-size:12px;font-weight:600;color:var(--w3-rd)}.slrHr .k1>.w3-ik{color:var(--w3-rd)}.slrHr .tx>b{font-size:18px;letter-spacing:-.4px}'
      + '.slrAng{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.slrAng div{background:var(--w3-bg);border-radius:16px;padding:11px 13px;min-width:0;box-shadow:0 1px 3px rgba(8,28,70,.16) inset}.slrAng span{display:block;font-size:12.5px;font-weight:600;color:var(--w3-rd)}.slrAng b{font-size:18px;letter-spacing:-.4px;font-variant-numeric:tabular-nums}.slrMin{color:var(--tMerah)}'
      + '.slrBtg{display:block;height:11px;border-radius:99px;overflow:hidden;margin-top:7px;background:var(--w3-gr);box-shadow:0 2px 3px rgba(8,28,70,.28) inset}.slrBtg i{display:block;height:100%;border-radius:99px;background:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,.1) 45%,rgba(0,0,0,.24)),var(--w3-u1)}.slrBtg i.h{background:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,.1) 45%,rgba(0,0,0,.24)),#1c9c58}'
      + '.slrGr{display:block;width:100%;height:170px}.slrGr .a{fill:var(--w3-u1)}.slrGr .b{fill:#e8a224}.slrGr .g{stroke:#1c9c58;stroke-width:3;fill:none;vector-effect:non-scaling-stroke}.slrGr rect.k{fill:transparent;cursor:pointer}.slrKet{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:12.5px;font-weight:600;color:var(--w3-rd);margin-top:10px}.slrKet i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:6px;background:var(--w3-u1)}.slrKet i.b{background:#e8a224}.slrKet i.g{background:#1c9c58}'
      + '.slrLapis .slrPnuh{width:100%;margin-top:4px}.slrBar{display:flex;gap:10px}.slrBar>*{flex:1 1 0;min-width:0}.slrLapis .slrBar .w3-kedua,.slrLapis .w3-kedua.slrPnuh{min-height:52px;font-size:14.5px;padding:6px 8px!important;gap:6px;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr),0 3px 0 var(--w3-tebal)}.slrLapis button:disabled{opacity:.6}.slrLapis .slrBhy{color:var(--tMerah)!important}.slrKos{text-align:center;color:var(--w3-rd);padding:20px 10px;font-size:14px;line-height:1.5}'
      + '.slrF{display:flex;gap:14px;align-items:center;border-radius:22px;border:2px dashed var(--w3-tp);padding:14px;margin-top:4px}.slrF.ada{border:2px solid #1c9c58}.slrF .bIk{width:56px;height:56px;flex:none;border-radius:18px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 4px 0 var(--w3-u3)}.slrF .gb{width:92px;height:92px;flex:none;border-radius:16px;overflow:hidden}.slrF .gb img{width:100%;height:100%;object-fit:cover;display:block}.slrF>div{flex:1;min-width:0}.slrF>div>b{font-size:15px}.slrTbF{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px}.slrTbF label{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-sizing:border-box}.slrTbF input{position:absolute;opacity:0;width:1px;height:1px}'
      + '.slrDs{flex-direction:column;gap:8px}.slrDs .w3-utama{flex:none;width:100%}.slrDs>p{text-align:center;font-size:13.5px;font-weight:600;color:var(--w3-rd);line-height:1.4}.slrDs>p:empty{display:none}.slrLapis .slrDs .w3-pesan{margin:0;box-shadow:0 8px 20px -6px rgba(8,28,70,.45)}.slrSegar{display:flex;gap:16px;align-items:center}.slrLihat img{display:block;width:100%;max-height:68vh;object-fit:contain;border-radius:18px;background:#000;margin-top:12px}'
      + '@media(min-width:900px){.slrKol{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:16px;align-items:start}.slrAng{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.slrKs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}.slrKs>*{margin:0!important}}@media(max-width:350px){.slrTab .w3-tab{padding:4px}.slrTab .w3-tab button{font-size:12px;letter-spacing:-.2px}.slrLapis .adaG .w3-benda{width:108px}.slrF{gap:10px;padding:12px}.slrF .gb{width:76px;height:76px}.slrPs{gap:8px 6px;font-size:13px}.slrLapis .isian.slrBesar{font-size:34px}.slrLapis .slrDua .isian{font-size:14px;padding:10px 8px}}';
    document.head.appendChild(s);
  }

  /* ---------- lapis ---------- */
  var W3 = window.WHL_3D, TAHAN = 0, ATAS = false, LB = null;
  function keAtas() { var g = lapisEl && lapisEl.querySelector('.w3-gulir'); if (g) g.scrollTop = 0; }
  function yakin(k) { if (YAKIN === k) { YAKIN = ''; clearTimeout(yakinT); return true; } YAKIN = k; clearTimeout(yakinT); yakinT = setTimeout(function () { YAKIN = ''; if (lapisEl) gambar(); }, 5000); gambar(); return false; }
  function terbuka() { if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null; return !!lapisEl; }
  /** gambar ulang di tempat (data baru, pilihan berubah): tanpa gerak */
  function gambar() { if (TAHAN || !terbuka()) return; lukis(); W3.paralaks(lapisEl); }
  /** pindah layar: fn mengubah keadaan dulu (gambar() di dalamnya ditahan), lalu layar baru digambar sekali bersama geraknya */
  function pindah(arah, dari, fn) { TAHAN++; try { if (fn) fn(); } finally { TAHAN--; } if (!terbuka()) return; W3.ganti(lapisEl, function () { ATAS = arah === 'maju'; lukis(); ATAS = false; }, { arah: arah, dari: dari }); W3.paralaks(lapisEl); }
  function lukis() {
    if (SUKSES && SUKSES.penuh && !SUB) { if (lapisEl.hasAttribute('data-suk')) return; lapisEl.setAttribute('data-suk', '1'); lapisEl.innerHTML = suksesLayar(); return; } lapisEl.removeAttribute('data-suk');
    var g = lapisEl.querySelector('.w3-gulir'), y = g && !ATAS ? g.scrollTop : 0, f = document.activeElement, fk = f && lapisEl.contains(f) ? f.getAttribute('data-f') : '', a = null, b = null, gx = {};
    if (fk) try { a = f.selectionStart; b = f.selectionEnd; } catch (e) { /* */ }
    [].forEach.call(lapisEl.querySelectorAll('[data-gx]'), function (x) { gx[x.getAttribute('data-gx')] = x.scrollLeft; });
    lapisEl.innerHTML = '<div class="w3-gulir">' + (function (k) { return k + '<main class="w3-isi' + (/w3-total/.test(k) ? ' w3-naik' : '') + '">'; })(kepala()) + isi() + '</main></div>' + dasar();
    g = lapisEl.querySelector('.w3-gulir'); if (g) g.scrollTop = y;
    [].forEach.call(lapisEl.querySelectorAll('[data-gx]'), function (x) { x.scrollLeft = gx[x.getAttribute('data-gx')] || 0; });
    if (fk) { var n = lapisEl.querySelector('[data-f="' + fk + '"]'); if (n) { if (fk === 'k.vs') a = b = n.value.length; try { n.focus({ preventScroll: true }); if (a != null && n.type !== 'date' && n.type !== 'time') n.setSelectionRange(a, b); } catch (e) { /* */ } } }
  }
  function kepala() {
    var L = function (n, id) { return '<b' + (id ? ' id="' + id + '"' : '') + '>' + fmt(n) + ' <i>L</i></b>'; }, o = { judul: 'Stok Solar', kecil: 'Tangki POOL 108', kembali: 'data-g="kembali"', gambar: 'solar', ikon: 'solar' };
    if (SUB === 'edV' || SUB === 'edM') {
      var e = ED.lama, v = SUB === 'edV'; o.judul = v ? 'Ubah voucher' : 'Ubah catatan'; o.gambar = o.ikon = '';
      o.isiHtml = '<div class="w3-siapa">' + (v ? disk(e.lambung) : ikonJ(e.jenis)).replace('w3-foto', 'w3-foto besar') + '<b>' + esc(v ? e.lambung : namaJenis(e.jenis)) + '</b><small>' + esc(v ? e.voucher : tgl(e.tgl)) + ', ' + lt(e.liter) + ' L</small></div>'; return W3.kepala(o);
    }
    if (SUB === 'hari') {
      var r = HR.d && HR.d.rekap; o.judul = 'Rincian ' + tgl(HR.tgl); o.label = 'Sisa akhir hari'; o.angkaHtml = r ? L(r.sisa) : '<b class="teks">' + (HR.d ? 'Belum ada rekap' : GALAT.hari ? 'Belum terbaca' : 'Memuat') + '</b>'; return W3.kepala(o);
    }
    var s = STOK && STOK.s, h = s && s.hariCukup; o.label = !s ? 'Sisa di tangki' : STOK.lama ? 'Sisa di tangki (memperbarui…)' : 'Sisa di tangki per ' + tgl(s.tgl);
    o.angkaHtml = s ? L(s.sisa, 'slrSisa') : '<b class="teks">' + (GALAT.awal ? 'Belum terbaca' : 'Memuat') + '</b>';
    if (s && s.rata7) o.ketHtml = '<span class="w3-lenc ' + (h < 2 ? 'merah' : h < 4 ? '' : 'hijau') + '">' + (h < 2 ? 'Segera isi, cukup ' : 'Cukup ') + 'sekitar ' + esc(String(h).replace('.', ',')) + ' hari</span><br>Rata-rata ' + fmt(s.rata7) + ' L per hari';
    var T = s && s.tren || []; if (T.some(function (x) { return x.keluar > 0; })) { o.batang = T.map(function (x, i) { return { n: x.keluar, l: x.iso ? String(+x.iso.slice(8)) : '', kini: i === T.length - 1 }; }); o.batangJudul = 'Solar keluar ' + T.length + ' hari terakhir'; o.isiHtml = '<p class="slrCap">Solar keluar, ' + T.length + ' hari terakhir</p>'; }
    return W3.kepala(o);
  }
  function isi() {
    if (SUB === 'hari') return hariHtml(); if (SUB === 'edV' || SUB === 'edM') return edHtml();
    return '<div class="slrTab">' + W3.tab(TABS.map(function (t) { return { t: t[1], attr: 'data-g="tab:' + t[0] + '"' }; }), TABS.map(function (t) { return t[0]; }).indexOf(TAB)) + '</div><div class="w3-kubus"><div>'
      + (TAB === 'keluar' ? keluarHtml() : TAB === 'masuk' ? masukHtml() : TAB === 'stok' ? stokHtml() : TAB === 'voucher' ? voucherHtml() : laporanHtml()) + '</div></div>';
  }
  function dasar() {
    var ket = PESAN ? W3.pesan('salah', PESAN) : '', t = '', g = '';
    if (SUB === 'edV' || SUB === 'edM') { g = 'edSimpan'; t = SIBUK === 'ed' ? 'Menyimpan…' : 'Simpan perubahan'; }
    else if (SUB) return ''; else if (TAB === 'keluar' && AW && FK) { var n = bacaLiter(FK.liter); g = 'simpanKeluar'; t = SIBUK === 'simpan' ? 'Menyimpan…' : YAKIN === 'simpanKeluar' ? 'Simpan lagi, ini pengisian lain' : 'Simpan' + (n > 0 ? ' ' + lt(n) + ' L' : ''); ket = ket || '<p id="slrKurang">' + esc(kurang()) + '</p>'; }
    else if (TAB === 'masuk' && FM) { g = 'simpanMasuk'; t = SIBUK === 'simpan' ? 'Menyimpan…' : 'Simpan ' + namaJenis(FM.jenis).toLowerCase(); } else return '';
    return '<div class="w3-dasar slrDs">' + ket + '<button type="button" class="w3-utama" id="slrSimpan" data-g="' + g + '"' + (SIBUK ? ' disabled' : '') + '><span>' + t + '</span></button></div>';
  }
  function tunggu(kunci, t) { return GALAT[kunci] ? '<div class="w3-kotak">' + W3.gagal({ ket: GALAT[kunci], tombol: { t: 'Coba lagi', attr: 'data-g="ulang:' + kunci + '"' } }) + '<button type="button" class="w3-kedua slrPnuh" data-g="web">Buka halaman web</button></div>' : '<p class="slrK slrRk" role="status">' + t + '</p>' + W3.memuat(3); }
  function gerakHtml() { /* awal, masuk, keluar, susut hari ini: satu baris */
    if (!STOK) return ''; var r = STOK.s; return '<p class="slrK slrRk">Hari ini awal <b>' + fmt(r.awal) + ' L</b>, masuk <b>' + fmt(r.masukHariIni) + ' L</b>, keluar <b>' + fmt(r.keluarHariIni) + ' L</b>' + (r.susutHariIni ? ', susut <b>' + fmt(r.susutHariIni) + ' L</b>' : '') + '</p>';
  }
  function antreHtml() {
    if (!ANTRE.length) return '';
    var t = ANTRE.filter(function (x) { return x.galat; }).length;
    return '<div class="w3-kotak"><h3>Belum terkirim: ' + ANTRE.length + '</h3><p class="slrK">Data dan foto aman di HP ini. Jangan diketik ulang.</p>' + ANTRE.map(function (x) { var d = x.data, k = x.jenis === 'keluar';
      return '<div class="slrTx slrV"><div class="k1">' + (k ? disk(d.lambung) : ikonJ(d.jenis)) + '<span class="tx"><b>' + esc(k ? d.lambung + (d.voucher ? ' · ' + d.voucher : ' · ' + (d.mode === 'SC' ? 'Vendor ' + d.vendor : 'Manual')) : namaJenis(d.jenis)) + '</b><small>' + (x.galat ? 'Ditolak: ' + esc(x.galat) : tgl(d.tglLapor || d.tgl) + ', menunggu sinyal') + '</small></span><b class="slrJl">' + lt(d.liter) + ' L</b></div>' + (x.galat ? '<div class="slrKk"><button type="button" class="w3-kecilT slrBhy" data-g="buang:' + esc(x.cid) + '">' + (YAKIN === 'buang:' + x.cid ? 'Ketuk lagi untuk membuang' : 'Buang') + '</button></div>' : '') + '</div>'; }).join('')
      + '<button type="button" class="w3-kedua slrPnuh" data-g="kirimUlang" style="margin-top:16px"' + (antreJalan ? ' disabled' : '') + '>' + (antreJalan ? 'Mengirim…' : t ? 'Coba kirim lagi' : 'Kirim sekarang') + '</button></div>';
  }
  /* terkirim = layar sukses penuh; disimpan di HP / kiriman susulan = pemberitahuan di atas formulir */
  function suksesHtml() { if (!SUKSES || SUKSES.penuh) return ''; var s = SUKSES; return W3.pesan(s.tunda ? 'awas' : 'baik', s.j, esc(s.v) + ', ' + esc(s.t) + ', <b>' + lt(s.l) + ' L</b>' + (s.k ? '<br>' + esc(s.k) : '')); }
  function strukO() { var s = SUKSES, R = [[s.keluar ? 'Voucher' : 'Catatan', esc(s.v)]]; if (s.k) R.push(['Lapor', esc(s.k)]); if (s.r) R.push(['Rute', esc(s.r)]); if (STOK) R.push(['Sisa di tangki', fmt(STOK.s.sisa) + ' L']); if (s.tanda) R.push(['REKAP SOLAR admin', 'sudah ditandai']); return { judul: s.j, nama: s.t, ket: s.d || (s.keluar ? 'Solar keluar' : 'Tangki POOL 108'), angkaHtml: '<span class="w3-rp">' + lt(s.l) + ' L</span>', rinci: R }; }
  function suksesLayar() { var o = strukO(); o.tombolHtml = '<div class="w3-duaT"><button type="button" data-g="sukBagi">' + W3.ikon('bagi') + 'Bagikan struk</button><button type="button" data-g="sukGambar">' + W3.ikon('unduh') + 'Simpan gambar</button></div><button type="button" class="w3-taut" data-g="sukLihat">Lihat catatannya (ubah atau batalkan)</button>'; o.bawah = [{ t: 'Lihat stok', jenis: 'kedua', attr: 'data-g="sukStok"' }, { t: 'Catat lagi', attr: 'data-g="sukLagi"' }]; return W3.sukses(o); }
  function isian(f, v, o) { o = o || {}; return '<input class="isian ' + (o.kls || '') + '" data-f="' + f + '" value="' + esc(v) + '" type="' + (o.tipe || 'text') + '"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.maks ? ' maxlength="' + o.maks + '"' : '') + (o.daftar ? ' list="' + o.daftar + '"' : '') + ' autocomplete="off" aria-label="' + esc(o.lb || o.ph || f) + '"' + (o.mati ? ' disabled' : '') + '>'; }
  function isianL(f, v, o) { o.mode = 'decimal'; o.kls = 'slrBesar'; o.ph = '0'; return '<div class="slrLt">' + isian(f, v, o) + '<span>L</span></div>'; }
  function lb(t) { return '<span class="slrL">' + t + '</span>'; }
  function pil(L, nilai, g, kolom) { var h = W3.pilihan(L.map(function (m) { return { t: m[1], k: m[2], on: nilai === m[0], attr: 'data-g="' + g + ':' + esc(m[0]) + '"' }; }), kolom || 2); return kolom === 3 ? '<div class="slrTiga">' + h + '</div>' : h; }
  function chips(L, nilai, g, gx) { return '<div class="w3-chips' + (gx ? '" data-gx="' + gx : ' muatS') + '">' + L.map(function (x) { var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : esc(x), on = String(nilai) === String(v); return '<button type="button" aria-pressed="' + on + '" class="w3-chip' + (on ? ' on' : '') + '" data-g="' + g + ':' + esc(v) + '">' + t + '</button>'; }).join('') + '</div>'; }
  function kosong(t) { return '<div class="slrKos">' + t + '</div>'; }
  function kosongK(j, k, g) { return '<div class="w3-kotak">' + W3.kosong({ gambar: g || 'solar', ikon: 'solar', judul: j, ket: k }) + '</div>'; }
  /* nomor lambung di bulatan berwarna; warna tetap per unit */
  function disk(l) { var s = String(l || ''), m = /(\d+)\D*$/.exec(s), t = m ? m[1].slice(-4) : s.charAt(0) || '?', h = 0, i; for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997; return '<span class="w3-foto slrDk w3-w' + h % 6 + '" aria-hidden="true"><b' + (t.length > 3 ? ' class="pj"' : '') + '>' + esc(t) + '</b></span>'; }
  function ikonJ(j) { return '<span class="w3-foto ' + (j === 'MASUK' ? 'w3-w1' : j === 'OPNAME' ? 'w3-w0' : 'w3-w3') + '" aria-hidden="true">' + W3.ikon(j === 'MASUK' ? 'unduh' : j === 'OPNAME' ? 'target' : 'tetes') + '</span>'; }
  function kartuV(o) { return '<div class="w3-kartu slrV' + (o.kls || '') + '" data-w3u><div class="k1">' + o.bulat + '<span class="tx"><b>' + o.a + '</b><small>' + o.b + '</small></span><b class="slrJl">' + lt(o.l) + ' L</b></div>' + (o.kaki ? '<div class="slrKk">' + o.kaki + '</div>' : '') + '</div>'; }
  function tbFoto(u) { return u ? '<button type="button" class="w3-kecilT" data-foto="' + esc(u) + '">Foto</button>' : ''; }
  function lagi(t, g) { return '<button type="button" class="w3-kedua slrPnuh" data-g="' + g + '">' + t + '</button>'; }
  function tanggalan(t) { return '<span class="slrTg"><i>' + BLN[+t.slice(5, 7) - 1].slice(0, 3) + '</i><b>' + +t.slice(8) + '</b></span>'; }

  /* ---------- KELUAR ---------- */
  function keluarHtml() {
    if (!AW) return antreHtml() + tunggu('awal', 'Memuat data solar…');
    if (!FK) fkBaru(); var m = FK.mode, n = bacaLiter(FK.liter);
    var H = '<div class="w3-kotak" data-w3u><h3>Catat solar keluar</h3>' + pil(MODE, m, 'mode', 3) + (m === 'VS' ? vsHtml() : '') + (m === 'SC' ? scHtml() : (m !== 'VS' || (FK.vsH && FK.vsH.ok)) ? unitHtml() : '');
    if (m === 'CPS') H += lb('Nomor voucher') + isian('k.voucher', FK.voucher, { mode: 'numeric', maks: 12, lb: 'Nomor voucher', ph: AW.voucherBerikut ? String(AW.voucherBerikut) : '' }) + (AW.voucherBerikut ? '<div class="w3-chips muatS"><button type="button" class="w3-chip" data-g="noBerikut">Pakai ' + esc(AW.voucherBerikut) + '</button></div>' : '');
    if (m === 'MN' || m === 'SC') H += '<div class="slrK" style="margin-top:12px">Nomor voucher ' + (m === 'MN' ? 'MN-' : 'SC-') + ' dibuat otomatis saat tersimpan.</div>';
    H += '</div><div class="w3-kotak" data-w3u><h3>Liter yang masuk tangki unit</h3>' + isianL('k.liter', FK.liter, { lb: 'Jumlah liter', maks: 8 }) + chips(['35', '65', '130', '140', '195', '260', '280'], String(n || ''), 'liter', 'lt');
    var bd = beda(); H += '<div id="slrBeda"' + (bd ? '' : ' hidden') + '>' + (bd ? W3.pesan('awas', bd) : '') + '</div>';
    if (m !== 'SC') H += lb('Rute / keperluan') + isian('k.rute', FK.rute, { kls: 'slrKap', lb: 'Rute', maks: 80 }) + chips((AW.rutes || []).slice(0, 14), atas(FK.rute), 'rute', 'rute');
    if (m === 'MN') H += lb('Pengawas yang TTD di kertas') + isian('k.pengawas', FK.pengawas, { kls: 'slrKap', lb: 'Pengawas yang TTD', maks: 60 });
    H += '</div><div class="w3-kotak" data-w3u><h3>Foto kertas voucher (wajib)</h3>' + fotoHtml()
      + '<div class="slrDua"><div>' + lb('Tanggal lapor') + isian('k.lapor', lapor(), { tipe: 'date', lb: 'Tanggal lapor' }) + '</div><div>' + (m === 'SC' ? '' : lb(m === 'MN' ? 'Tanggal di kertas' : 'Tanggal voucher') + isian('k.tglV', tglV(), { tipe: 'date', lb: 'Tanggal voucher', mati: m === 'VS' })) + '</div></div><div style="margin-top:14px">' + pil([['Shift 1', 'Shift 1'], ['Shift 2', 'Shift 2']], shift(), 'shift') + '</div>'
      + (lapor() !== jamTambang().lapor ? W3.pesan('awas', 'Tanggal lapor bukan hari ini', 'Hari ini ' + tgl(jamTambang().lapor) + '.', '<button type="button" class="w3-kecilT" data-g="laporKini">Pakai hari ini</button>') : '') + '</div><div id="slrStruk">' + strukHtml() + '</div>';
    var L = AW.hariIniList || [];
    return suksesHtml() + antreHtml() + gerakHtml() + '<div class="slrKol"><div>' + H + '</div><div id="slrDaftar"><h3 class="slrH">Tercatat, lapor ' + tgl(AW.listTgl || AW.hariLapor) + '</h3><p class="slrK slrRk"><b>' + fmt(AW.hariIniJumlah) + '</b> voucher, <b>' + fmt(AW.hariIniLiter) + ' L</b></p>' + (L.length ? L.map(function (o) { return itV(o, 'k'); }).join('') : kosongK('Belum ada voucher', 'Belum ada voucher untuk tanggal ini.')) + '</div></div>';
  }
  function strukHtml() { /* ringkasan sebelum simpan, hanya dari isian yang sudah ada */
    var n = bacaLiter(FK.liter), sc = FK.mode === 'SC', u = sc ? FK.lamSC : FK.unit && FK.unit.lambung, v = FK.mode === 'VS' ? FK.vsH && FK.vsH.ok && FK.vsH.voucher : FK.mode === 'CPS' ? FK.voucher : ''; if (!u || !(n > 0)) return '';
    return W3.struk([['Unit', esc(u)]].concat(FK.driver ? [['Driver', esc(atas(FK.driver))]] : [], v ? [['Voucher', esc(v)]] : [], FK.rute && !sc ? [['Rute', esc(atas(FK.rute))]] : [], [['Lapor', tgl(lapor()) + ', ' + esc(shift())]]), ['Solar keluar', lt(n) + ' L']) + '<div style="height:18px"></div>';
  }
  function beda() { var v = FK.mode === 'VS' && FK.vsH && FK.vsH.ok && FK.vsH.vs, n = bacaLiter(FK.liter); return v && v.liter > 0 && n > 0 && n !== Math.round(v.liter) ? (n > v.liter ? 'Lebih banyak' : 'Beda') + ' dari liter voucher (' + lt(v.liter) + ' L). Isi liter yang benar-benar masuk tangki unit.' : ''; }
  function segarSimpan() { /* sambil mengetik: tanpa menggambar ulang, supaya keyboard & ketukan tidak terganggu */
    var a = document.getElementById('slrKurang'), b = document.querySelector('#slrSimpan span'), c = document.getElementById('slrBeda'), d = document.getElementById('slrStruk'), p = lapisEl && lapisEl.querySelector('.slrDs .w3-pesan'), n = bacaLiter(FK.liter), x = beda();
    if (p) p.remove(); if (a) a.textContent = kurang(); if (b && !SIBUK) b.textContent = 'Simpan' + (n > 0 ? ' ' + lt(n) + ' L' : ''); if (c) { c.innerHTML = x ? W3.pesan('awas', x) : ''; c.hidden = !x; } if (d) d.innerHTML = strukHtml();
  }
  function itV(o, asal) { return kartuV({ bulat: disk(o.lambung), a: esc(o.lambung) + ' · ' + esc(o.driver || '-'), b: esc(o.voucher) + ' · ' + (asal === 'c' ? tgl(o.tglLapor) + ' · ' : '') + esc(o.shift || '') + (o.jam ? ' · ' + esc(o.jam) : '') + ' · ' + esc(o.rute || '-'), l: o.liter, kaki: tbFoto(o.foto) + '<button type="button" class="w3-kecilT" data-g="edV:' + asal + ':' + o.baris + '" aria-label="Ubah voucher ' + esc(o.voucher) + '">Ubah</button>' }); }
  function vsHtml() {
    var h = FK.vsH, d = angkaSaja(FK.vs), r = '';
    if (h && h.cari) r = '<div class="slrTx"><div class="k1"><span class="putar"></span><span class="tx"><b>Mencari VS-' + d.slice(0, 4) + '-' + d.slice(4) + '</b><small>di Input DO…</small></span></div></div>';
    else if (h && h.galat) r = W3.pesan('salah', 'Nomor belum bisa dicek', esc(h.galat), '<button type="button" class="w3-kecilT" data-g="cekVS">Coba lagi</button>');
    else if (h && h.ok) { var v = h.vs || {}; r = '<div class="slrTx baik"><div class="k1">' + disk(v.lambung) + '<span class="tx"><b>' + esc(v.lambung || '-') + ' · ' + esc(v.driver || '-') + '</b><small>' + esc(h.voucher) + ' terdaftar</small></span><b class="slrJl">' + lt(v.liter) + ' L</b></div><div class="slrK" style="margin-top:10px">' + tgl(v.tgl) + (v.shift ? ' · ' + esc(v.shift) : '') + ' · ' + (v.sumber === 'TRIP' ? 'Trip ' : 'Voucher solar saja ') + esc(v.id || '') + (v.kantor ? ' (KANTOR)' : '') + (v.rute ? ' · ' + esc(v.rute) : '') + '</div></div>'; }
    else if (h) r = W3.pesan('salah', h.sudah ? 'Sudah pernah diisi' : h.batal ? 'Voucher dibatalkan' : h.tidakAda ? 'Nomor tidak ditemukan' : 'Nomor salah', esc(h.pesan || ''));
    return lb('Nomor VS (8 angka)') + isian('k.vs', d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d, { mode: 'numeric', kls: 'slrBesar', ph: '2612-0001', maks: 9, lb: 'Nomor VS' }) + r;
  }
  function unitHtml() {
    var U = unitWhl(), q = angkaSaja(FK.cari), L = q ? U.filter(function (u) { return angkaSaja(u.lambung).indexOf(q) >= 0; }) : U, u = FK.unit, uh = u && AW.unitHari && AW.unitHari[u.lambung], D = {};
    (AW.units || []).forEach(function (x) { if (x.driver) D[x.driver] = 1; });
    var H = FK.mode === 'VS' && u && !FK.ganti ? '<div class="w3-chips muatS"><button type="button" class="w3-chip" data-g="gantiUnit">Ganti unit (' + esc(u.lambung) + ')</button></div>'
      : lb('Unit') + isian('k.cari', FK.cari, { mode: 'numeric', ph: 'Nomor lambung, misal 062', lb: 'Cari unit', maks: 6 }) + '<div class="slrUn" data-gx="unit">' + (L.length ? L : U).slice(0, 30).map(function (x) { var h = (AW.unitHari || {})[x.lambung], on = !!u && x.lambung === u.lambung; return '<button type="button" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '" aria-label="' + esc(x.lambung) + '" data-g="unit:' + esc(x.lambung) + '">' + disk(x.lambung) + (h ? '<em>' + h.n + 'x</em>' : '') + '<small>' + esc(String(x.driver || '-').trim().split(/\s+/)[0]) + '</small></button>'; }).join('') + '</div>';
    if (u) H += (FK.mode === 'VS' && !FK.ganti ? '' : '<div class="slrTx"><div class="k1">' + disk(u.lambung) + '<span class="tx"><b>' + esc(u.lambung) + '</b><small>' + esc(FK.driver || '-') + ' · ' + esc(FK.nopol || '-') + '</small></span></div></div>')
      + (uh ? W3.pesan('awas', u.lambung + ' sudah isi ' + uh.n + 'x', 'untuk tanggal lapor ini, total ' + lt(uh.liter) + ' L.') : u.baru ? W3.pesan('awas', u.lambung + ' (unit baru)', 'Lengkapi driver dan nopol.') : '')
      + '<div class="slrDua"><div>' + lb('Driver' + (FK.mode === 'MN' ? ' (wajib)' : '')) + isian('k.driver', FK.driver, { kls: 'slrKap', daftar: 'slrDrv', lb: 'Driver', maks: 60 }) + '</div><div>' + lb('No polisi') + isian('k.nopol', FK.nopol, { kls: 'slrKap', lb: 'No polisi', maks: 20 }) + '</div></div><datalist id="slrDrv">' + Object.keys(D).sort().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>';
    return H;
  }
  function scHtml() {
    var V = AW.vendor || {}, L = (V.units || {})[FK.vendor] || [], h = FK.lamSC && AW.unitHari && AW.unitHari[FK.lamSC];
    return lb('Vendor') + pil((V.vendor || ['DZM', 'TTA', 'SUN']).map(function (x) { return [x, x]; }), FK.vendor, 'vendor', 3) + (V.error ? W3.pesan('salah', V.error) : '')
      + (FK.vendor ? lb('Lambung ' + esc(FK.vendor)) + '<select class="isian" data-f="k.lamSC" aria-label="Lambung vendor"><option value="">Pilih dari ' + L.length + ' unit</option>' + L.map(function (x) { return '<option' + (x === FK.lamSC ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>' : '')
      + (h ? W3.pesan('awas', FK.lamSC + ' sudah isi ' + h.n + 'x', 'untuk tanggal lapor ini, total ' + lt(h.liter) + ' L.') : '') + lb('Driver (boleh kosong)') + isian('k.driver', FK.driver, { kls: 'slrKap', lb: 'Driver', maks: 60 });
  }
  function fotoHtml() {
    var ada = !!FK.foto, tb = '<div class="slrTbF"><label class="w3-kecilT">' + (ada ? 'Ambil ulang' : 'Kamera') + '<input type="file" accept="image/*" capture="environment" data-foto-in="1"></label><label class="w3-kecilT">Galeri<input type="file" accept="image/*" data-foto-in="1"></label>' + (ada ? '<button type="button" class="w3-kecilT slrBhy" data-g="fotoHapus">Hapus</button>' : '') + '</div>';
    if (FK.fotoMuat) return '<div class="slrF"><span class="putar"></span><div><b>Memproses foto…</b></div></div>';
    return ada ? '<div class="slrF ada"><button type="button" class="gb" data-g="fotoLihat" aria-label="Lihat foto voucher"><img alt="Foto voucher" src="data:' + FK.foto.mime + ';base64,' + FK.foto.b64 + '"></button><div><b>Foto terpasang</b>' + tb + '</div></div>' : '<div class="slrF"><span class="bIk">' + W3.ikon('foto') + '</span><div><b>Pasang foto voucher</b>' + tb + '</div></div>';
  }

  /* ---------- MASUK ---------- */
  function masukHtml() {
    if (!FM) fmBaru(); var M = MA || {};
    var op = FM.jenis === 'OPNAME', su = /SUSUT/.test(FM.jenis), L = MASUK_SEMUA && SM ? SM.masuk.slice().sort(function (a, b) { return a.tgl + a.jam < b.tgl + b.jam ? 1 : -1; }) : M.terakhir || [];
    return suksesHtml() + antreHtml() + gerakHtml() + '<div class="slrKol"><div><div class="w3-kotak" data-w3u><h3>Catat solar masuk, opname, susut</h3>' + pil(JENIS, FM.jenis, 'jenis') + '</div><div class="w3-kotak" data-w3u><h3>' + (op ? 'Isi tangki hasil ukur' : su ? 'Jumlah susut' : 'Jumlah masuk') + '</h3>' + isianL('m.liter', FM.liter, { lb: 'Jumlah liter', maks: 12 })
      + chips([['1000', '+1.000'], ['5000', '+5.000'], ['10000', '+10.000'], ['20000', '+20.000'], ['0', 'Kosongkan']], '', 'tambah', 'tb') + (op ? W3.pesan('awas', 'Opname = hasil ukur akhir hari itu', 'Sisa tangki diganti angka ini.') : '') + '</div><div class="w3-kotak" data-w3u><h3>Keterangan</h3>'
      + (su ? '' : lb('Pengirim / sumber') + isian('m.sumber', FM.sumber, { kls: 'slrKap', lb: 'Pengirim atau sumber', maks: 60 }) + ((M.sumber || []).length ? chips(M.sumber, atas(FM.sumber), 'sumber', 'sb') : ''))
      + '<div class="slrDua"><div>' + lb('Tanggal') + isian('m.tgl', FM.tgl || hariIni(), { tipe: 'date', lb: 'Tanggal' }) + '</div><div>' + lb('Jam') + isian('m.jam', FM.jam || jamTambang().jam, { tipe: 'time', lb: 'Jam' }) + '</div></div>' + (su ? '' : lb('No DO / surat jalan') + isian('m.noDo', FM.noDo, { kls: 'slrKap', lb: 'No DO atau surat jalan', maks: 60 })) + lb('Catatan (boleh kosong)') + isian('m.ket', FM.ket, { kls: 'slrKap', lb: 'Keterangan', maks: 160 }) + '</div></div><div id="slrDaftar">'
      + (!MA ? tunggu('masuk', 'Memuat catatan…') : '<h3 class="slrH">' + (MASUK_SEMUA ? 'Semua catatan' : 'Catatan terakhir') + '</h3><p class="slrK slrRk">Masuk ' + esc(MA.bulanLabel || '') + ': <b>' + fmt(MA.masukBulanIni) + ' L</b></p>' + (L.length ? L.map(function (o) { return itM(o, MASUK_SEMUA ? 's' : 'm'); }).join('') : kosongK('Belum ada catatan', 'Solar masuk, opname, dan susut muncul di sini.')) + (MASUK_SEMUA ? '' : lagi(MUAT.semua ? 'Memuat…' : 'Lihat semua, termasuk yang batal', 'masukSemua'))) + '</div></div>';
  }
  function itM(o, asal) { return kartuV({ kls: o.batal ? ' batal' : '', bulat: ikonJ(o.jenis), a: esc(namaJenis(o.jenis)) + ' · ' + tgl(o.tgl) + (o.jam ? ' · ' + esc(o.jam) : ''), b: [o.sumber, o.noDo && 'DO ' + o.noDo, o.ket, o.batal ? 'DIBATALKAN' : ''].filter(Boolean).map(esc).join(' · '), l: o.liter, kaki: o.batal ? '' : '<button type="button" class="w3-kecilT" data-g="edM:' + asal + ':' + esc(o.id) + '">Ubah</button>' }); }

  /* ---------- STOK (per bulan) ---------- */
  function bulanAda() { var b = {}; (SM && SM.harian || []).forEach(function (h) { b[h.tgl.slice(0, 7)] = 1; }); return Object.keys(b).sort().reverse(); }
  function pilihBulan() { return '<div class="slrBl">' + chips(bulanAda().map(function (b) { return [b, namaBln(b)]; }), ST.bln, 'bln', 'bln') + '</div>'; }
  function angka(L) { return '<div class="slrAng">' + L.map(function (x) { return '<div><span>' + x[0] + '</span><b class="' + (x[2] || '') + '">' + x[1] + '</b></div>'; }).join('') + '</div>'; }
  function peringatan() { return (SM.peringatanSumber || []).concat(SM.galat || []).map(function (t) { return W3.pesan('awas', t); }).join(''); }
  /* satu hari = satu kartu: sisa besar, batang keluar, lalu semua angkanya. Ketuk = rincian */
  function kartuHari(t, sisa, keluar, maks, P) {
    return '<div class="w3-kartu slrHr" data-w3u><button type="button" class="isiK" data-g="hari:' + t + '"><span class="k1">' + tanggalan(t) + '<span class="tx"><b class="' + (sisa < 0 ? 'slrMin' : '') + '">Sisa ' + lt(sisa) + ' L</b>' + (maks > 0 ? '<span class="slrBtg"><i style="width:' + (keluar > 0 ? Math.max(2, Math.round(keluar / maks * 100)) : 0) + '%"></i></span>' : '') + '</span>' + W3.ikon('kanan') + '</span><span class="slrPs">'
      + P.filter(function (x) { return x[1] !== ''; }).map(function (x) { return '<span class="' + (x[2] || '') + '"><small>' + x[0] + '</small>' + x[1] + '</span>'; }).join('') + '</span></button></div>';
  }
  function stokHtml() {
    if (!SM) return gerakHtml() + tunggu('semua', 'Memuat stok dan semua voucher, sekitar 10 detik…');
    var b = ST.bln, H = SM.harian.filter(function (h) { return h.tgl.slice(0, 7) === b; }), kel = SM.keluar.filter(function (o) { return o.tgl.slice(0, 7) === b; }), ops = SM.masuk.filter(function (m) { return !m.batal && m.jenis === 'OPNAME'; }).sort(function (x, y) { return x.tgl + x.jam < y.tgl + y.jam ? 1 : -1; })[0];
    var akhir = H[H.length - 1], sel = jml(H, 'selisih'), kat = {}, U = {}, belum = kel.filter(function (o) { return !o.diInputDO; }).length, mk = Math.max.apply(null, H.map(function (h) { return h.keluar || 0; }).concat([0])), HB = H.slice().reverse();
    kel.forEach(function (o) { kat[o.kat] = (kat[o.kat] || 0) + o.liter; var k = o.lambung || '(tanpa lambung)', u = U[k] = U[k] || { l: k, d: {}, n: 0, h: 0, x: 0 }; u.n++; u[o.kat === 'HAULING' ? 'h' : 'x'] += o.liter; if (o.driver) u.d[o.driver] = 1; });
    var LU = Object.keys(U).map(function (k) { return U[k]; }).sort(function (x, y) { return y.h + y.x - x.h - x.x; }), q = ST.cari.toLowerCase().trim(), mxU = LU.length ? LU[0].h + LU[0].x : 1, KT = Object.keys(kat).sort();
    var R = SM.keluar.filter(function (o) { if (ST.tgl ? o.tgl !== ST.tgl : o.tgl.slice(0, 7) !== b) return false; if (ST.saring === 'belum' && (o.diInputDO || o.vendor || /^MANUAL/.test(o.jenis || ''))) return false; if (ST.saring === 'dobel' && !o.dobel) return false; if (ST.saring === 'lain' && o.kat === 'HAULING') return false; return !q || (o.lambung + ' ' + o.driver + ' ' + o.voucher + ' ' + o.rute + ' ' + o.nopol).toLowerCase().indexOf(q) >= 0; });
    return gerakHtml() + peringatan() + pilihBulan() + '<div class="slrKol"><div class="w3-kotak" data-w3u><h3>Sisa tangki per hari</h3>' + W3.garis(H.map(function (h) { return { n: h.sisa, l: String(+h.tgl.slice(8)) }; }), { judul: 'Sisa tangki per hari, ' + namaBln(b), satuan: 'L' }) + '</div><div class="w3-kotak" data-w3u><h3>Gerak tangki, ' + namaBln(b) + '</h3>'
      + W3.kolom([{ n: jml(H, 'masuk'), l: 'Masuk', t: lt(jml(H, 'masuk')), warna: '#1c9c58' }, { n: jml(H, 'keluar'), l: 'Keluar', t: lt(jml(H, 'keluar')) }, { n: jml(H, 'susut'), l: 'Susut', t: lt(jml(H, 'susut')), warna: '#d1574b' }, { n: akhir ? akhir.sisa : null, l: 'Sisa akhir', t: akhir ? lt(akhir.sisa) : '-', kini: true }], 'Gerak tangki ' + namaBln(b) + ', liter') + '<div style="height:14px"></div>'
      + angka([['Selisih ukur', lt(sel) + ' L', sel < 0 ? 'slrMin' : ''], ['Opname terakhir', ops ? lt(ops.liter) + ' L' : 'belum ada']].concat(SM.cekInputDO === false ? [] : [['Belum ada di Input DO', belum + ' voucher']])) + '</div></div>'
      + '<h3 class="slrH">Stok per hari</h3><p class="slrK slrRk">Ketuk tanggal untuk melihat dan mengubah isinya. Batang = solar keluar hari itu.</p><div class="slrKs">' + (HB.length ? HB.slice(0, ST.hariSemua ? 99 : 6).map(function (h) { return kartuHari(h.tgl, h.sisa, h.keluar, mk, [['Awal', h.sebelumAwal ? '-' : lt(h.awal)], ['Masuk', nol(h.masuk)], ['Keluar', nol(h.keluar)], ['Susut', nol(h.susut)], ['Hitungan', lt(h.hitung)], ['Opname', h.opname === '' ? '' : lt(h.opname)], ['Selisih', h.selisih === '' ? '' : lt(h.selisih), h.selisih < 0 ? 'slrMin' : '']]); }).join('') : kosong('Belum ada catatan di bulan ini.')) + '</div>' + (HB.length > 6 ? '<div style="height:14px"></div>' + lagi(ST.hariSemua ? 'Ringkas' : 'Lihat semua ' + HB.length + ' hari', 'hariSemua') : '')
      + '<div class="slrKol"><div><h3 class="slrH">Pengeluaran per unit, ' + namaBln(b) + '</h3>' + (KT.length ? '<div class="w3-kotak">' + (KT.length > 1 && KT.length < 7 ? W3.donat(KT.map(function (k) { return { n: kat[k], l: k, t: lt(kat[k]) + ' L' }; }), { tengah: lt(jml(kel, 'liter')), ket: 'liter', judul: 'Pengeluaran per keperluan' }) : angka(KT.map(function (k) { return [esc(k), lt(kat[k]) + ' L']; }))) + '</div>' : '') + (LU.length ? LU.slice(0, ST.unitSemua ? 999 : 8).map(function (u) { return barisUnit(u.l, esc(Object.keys(u.d).join(', ') || '-') + ' · ' + u.n + ' voucher' + (u.x && u.h ? ' · lainnya ' + lt(u.x) + ' L' : ''), u.h + u.x, mxU); }).join('') : kosongK('Belum ada pengeluaran', 'Belum ada solar keluar di bulan ini.')) + (LU.length > 8 ? lagi(ST.unitSemua ? 'Ringkas' : 'Lihat semua ' + LU.length + ' unit', 'unitSemua') : '') + '</div>'
      + '<div><h3 class="slrH">Rincian pengeluaran</h3><div class="w3-kotak">' + isian('s.cari', ST.cari, { ph: 'Lambung, driver, voucher, rute', maks: 40 }) + chips([['', 'Semua'], ['belum', 'Belum di Input DO'], ['dobel', 'Nomor dobel'], ['lain', 'Bukan hauling']], ST.saring, 'saring', 'sr') + '<div class="slrDua" style="margin:10px 0 12px">' + isian('s.tgl', ST.tgl, { tipe: 'date', lb: 'Satu tanggal' }) + (ST.tgl ? '<button type="button" class="w3-kecilT" data-g="tglKosong">Semua tanggal</button>' : '<span></span>') + '</div><div class="slrK"><b>' + R.length + '</b> voucher, <b>' + lt(jml(R, 'liter')) + ' L</b></div></div>'
      + (R.length ? R.slice().reverse().slice(0, ST.rinciN || 40).map(function (o) { return kartuV({ bulat: disk(o.lambung), a: esc(o.lambung) + ' · ' + esc(o.driver || '-'), b: esc(o.voucher) + ' · ' + tgl(o.tgl) + (o.tglVoucher && o.tglVoucher !== o.tgl ? ' (voucher ' + tgl(o.tglVoucher) + ')' : '') + ' · ' + esc(o.rute || '-'), l: o.liter, kaki: (o.dobel ? W3.lencana('dobel', 'merah') : '') + (o.vendor ? W3.lencana('vendor ' + o.vendor, 'abu') : /^MANUAL/.test(o.jenis || '') ? W3.lencana('manual', 'abu') : SM.cekInputDO === false ? '' : o.diInputDO ? '' : W3.lencana('belum di Input DO', '')) + tbFoto(o.foto) }); }).join('') + (R.length > (ST.rinciN || 40) ? lagi('Tampilkan 100 lagi', 'rinciLagi') : '') : kosongK('Tidak ada yang cocok', 'Tidak ada pengeluaran yang cocok dengan saringan ini.')) + '</div></div>';
  }
  function barisUnit(l, ket, n, maks) { return '<div class="w3-baris" data-w3u>' + disk(l) + '<span class="tx"><b>' + esc(l) + '</b><small>' + ket + '</small><span class="slrBtg"><i style="width:' + Math.max(2, Math.round(n / (maks || 1) * 100)) + '%"></i></span></span><b class="slrJl">' + lt(n) + ' L</b></div>'; }
  function nol(n) { return n ? lt(n) : ''; }

  /* ---------- VOUCHER VS + cari ---------- */
  function voucherHtml() {
    var H = '<div class="w3-kotak" data-w3u><h3>Cari dan ubah voucher</h3><div class="slrDua" style="grid-template-columns:minmax(0,1fr) auto">' + isian('c.q', CR ? CR.q : '', { kls: 'slrKap', ph: 'Nomor, lambung, driver', maks: 40 }) + '<button type="button" class="w3-kecilT" data-g="cari">Cari</button></div>' + (CR && CR.muat ? kosong('<span class="putar"></span> Mencari…') : CR && CR.galat ? W3.pesan('salah', CR.galat) : '') + '</div>' + (CR && CR.list && !CR.muat ? (CR.list.length ? CR.list.map(function (o) { return itV(o, 'c'); }).join('') : kosong('Tidak ada voucher yang cocok.')) : '');
    if (!SM) return H + tunggu('semua', 'Memuat voucher dari Input DO…');
    var b = ST.bln, S = (SM.vs || []).filter(function (v) { return v.tgl.slice(0, 7) === b; }), A = S.filter(function (v) { return !v.batal; }), sd = A.filter(function (v) { return v.diisi; }), bl = A.filter(function (v) { return !v.diisi; }), bt = S.filter(function (v) { return v.batal; }), as = (SM.vsAsing || []).filter(function (v) { return v.tgl.slice(0, 7) === b; }), P = {}, q = VS.cari.toLowerCase().trim(), mati = SM.cekInputDO === false;
    A.forEach(function (v) { var p = P[v.tgl] = P[v.tgl] || { n: 0, s: 0, b: 0, l: 0 }; p.n++; if (v.diisi) p.s++; else { p.b++; p.l += v.liter; } });
    var L = (VS.saring === 'asing' ? as : VS.saring === 'sudah' ? sd : VS.saring === 'belum' ? bl : VS.saring === 'batal' ? bt : A).filter(function (v) { return (!VS.hari || v.tgl === VS.hari) && (!q || (v.voucher + ' ' + v.lambung + ' ' + (v.driver || '')).toLowerCase().indexOf(q) >= 0); }), T = Object.keys(P).sort().reverse(), beres = VS.saring === 'belum' && A.length;
    return H + peringatan() + pilihBulan() + '<div class="slrKol"><div><div class="w3-kotak" data-w3u><h3>Voucher VS: terbit dan sudah diisi</h3>' + (mati ? W3.pesan('awas', 'Input DO sedang tidak terbaca', 'Rekap VS belum bisa ditampilkan.') : (A.length ? '<div class="slrSegar">' + W3.cincin({ isi: sd.length, dari: A.length, ket: 'sudah diisi' }) + '<div class="slrK"><b>' + lt(jml(bl, 'liter')) + ' L</b> dari ' + bl.length + ' voucher belum diisi.</div></div><div style="height:16px"></div>' : '') + pil([['semua', A.length + ' terbit', lt(jml(A, 'liter')) + ' L'], ['sudah', sd.length + ' sudah diisi', lt(jml(sd, 'liter')) + ' L'], ['belum', bl.length + ' belum diisi', lt(jml(bl, 'liter')) + ' L'], ['asing', as.length + ' tidak terdaftar', 'diisi, tak ada di Input DO']].concat(bt.length ? [['batal', bt.length + ' dibatalkan', 'di Input DO']] : []), VS.saring, 'vsS'))
      + '</div>' + (T.length ? '<h3 class="slrH">Per tanggal terbit</h3>' + T.slice(0, VS.tglSemua ? 99 : 6).map(function (t) { var p = P[t], on = VS.hari === t; return '<button type="button" class="w3-baris" aria-pressed="' + on + '"' + (on ? ' style="box-shadow:0 0 0 3px #f0a21d"' : '') + ' data-w3u data-g="vsH:' + t + '">' + tanggalan(t) + '<span class="tx"><b>' + p.s + ' dari ' + p.n + ' sudah diisi</b><span class="slrBtg"><i class="h" style="width:' + Math.round(p.s / p.n * 100) + '%"></i></span><small style="margin-top:5px">' + (p.b ? p.b + ' belum, ' + lt(p.l) + ' L' : 'Semua sudah') + '</small></span></button>'; }).join('') + (T.length > 6 ? lagi(VS.tglSemua ? 'Ringkas' : 'Lihat semua ' + T.length + ' tanggal', 'vsTgl') : '') : '')
      + '<button type="button" class="w3-kedua slrPnuh" style="margin:12px 0 4px" data-g="sinkron"' + (SIBUK ? ' disabled' : '') + '>' + (SIBUK === 'sinkron' ? 'Menandai…' : YAKIN === 'sinkron' ? 'Ketuk lagi: warnai ulang tab REKAP SOLAR admin' : 'Sinkron tanda di sheet admin') + '</button></div>'
      + '<div><h3 class="slrH">Daftar voucher' + (VS.hari ? ' ' + tgl(VS.hari) : '') + '</h3><div class="w3-kotak">' + isian('v.cari', VS.cari, { ph: 'Nomor, lambung, driver', maks: 40 }) + '<div class="slrK" style="margin-top:10px"><b>' + L.length + '</b> voucher, <b>' + lt(jml(L, 'liter')) + ' L</b></div>' + (VS.hari ? '<div class="w3-chips muatS"><button type="button" class="w3-chip" data-g="vsH:">Semua tanggal</button></div>' : '') + '</div>' + (L.length ? L.slice().reverse().slice(0, VS.n || 60).map(function (v) { var d = v.diisi;
        return kartuV({ bulat: disk(v.lambung), a: esc(v.lambung || '-') + (v.driver ? ' · ' + esc(v.driver) : ''), b: esc(v.voucher) + ' · ' + tgl(v.tgl) + (v.id ? ' · ' + (v.sumber === 'TRIP' ? 'Trip ' : 'Solar saja ') + esc(v.id) : '') + (v.kantor ? ' (KANTOR)' : '') + (d ? ' · diisi ' + tgl(d.tgl) + (d.jam ? ' ' + esc(d.jam) : '') + ', ' + lt(d.liter) + ' L' + (d.lambung && d.lambung !== v.lambung ? ', ' + esc(d.lambung) : '') : ''), l: v.liter, kaki: (VS.saring === 'asing' ? W3.lencana('tidak ada di Input DO', 'merah') : v.batal ? W3.lencana('batal', 'merah') : d ? W3.lencana('sudah', 'hijau') : W3.lencana('belum', '')) + (v.dobel > 1 ? W3.lencana('nomor dobel ' + v.dobel + 'x', 'merah') : '') }); }).join('') + (L.length > (VS.n || 60) ? lagi('Tampilkan 100 lagi', 'vsLagi') : '') : beres ? kosongK('Semua sudah diisi', 'Semua voucher VS sudah diisi.', 'centang') : kosongK('Tidak ada yang cocok', 'Tidak ada voucher yang cocok.')) + '<p class="slrK slrRk">Dihitung mulai ' + tgl(SM.vsMulai) + ' (tanggal terbit di Input DO).</p></div></div>';
  }

  /* ---------- LAPORAN ---------- */
  function rentang() {
    var t = hariIni(), y = +t.slice(0, 4), m = +t.slice(5, 7), p = LP.p;
    if (p === 'bebas') return LP.a && LP.b ? { a: LP.a <= LP.b ? LP.a : LP.b, b: LP.a <= LP.b ? LP.b : LP.a } : null;
    if (p === '1') return { a: t, b: t }; if (p === '7') return { a: geser(t, -6), b: t }; if (p === '30') return { a: geser(t, -29), b: t };
    if (p === 'minggu') { var w = (new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7; return { a: geser(t, -w), b: geser(t, 6 - w) }; }
    if (p === 'bln') return { a: t.slice(0, 8) + '01', b: t }; if (p === 'lalu') return { a: iso(new Date(Date.UTC(y, m - 2, 1))), b: iso(new Date(Date.UTC(y, m - 1, 0))) };
    return { a: AWAL_DATA, b: t };
  }
  function laporanHtml() {
    var r = rentang(), H = '<div class="w3-kotak" data-w3u><h3>Laporan</h3>' + chips([['1', 'Hari ini'], ['7', '7 hari'], ['minggu', 'Minggu ini'], ['30', '30 hari'], ['bln', 'Bulan ini'], ['lalu', 'Bulan lalu'], ['semua', 'Semua']], LP.p, 'per', 'per') + '<div class="slrDua"><div>' + lb('Dari') + isian('l.a', r ? r.a : LP.a, { tipe: 'date', lb: 'Dari tanggal' }) + '</div><div>' + lb('Sampai') + isian('l.b', r ? r.b : LP.b, { tipe: 'date', lb: 'Sampai tanggal' }) + '</div></div><div style="height:16px"></div>' + eksporHtml('') + '</div>';
    if (!PR) H += r ? tunggu('periode', 'Memuat laporan…') : '';
    else {
      var t = PR.total, mxU = PR.units.length ? PR.units[0].liter : 1, mk = Math.max.apply(null, PR.perHari.map(function (h) { return h.keluar || 0; }).concat([0])), HB = PR.perHari.slice().reverse();
      H += '<div class="slrKol"><div class="w3-kotak" data-w3u><h3>' + (PR.a === PR.b ? tgl(PR.a) : tgl(PR.a) + ' sampai ' + tgl(PR.b)) + '</h3>' + W3.kolom([{ n: PR.awal, l: 'Awal', t: lt(PR.awal), warna: '#7d8ea8' }, { n: t.masuk, l: 'Masuk', t: lt(t.masuk), warna: '#1c9c58' }, { n: t.keluar, l: 'Keluar', t: lt(t.keluar) }, { n: t.susut, l: 'Susut', t: lt(t.susut), warna: '#d1574b' }, { n: PR.akhir, l: 'Sisa', t: lt(PR.akhir), kini: true }], 'Gerak tangki, liter') + '<div style="height:14px"></div>' + angka([['Voucher', fmt(t.voucher)], ['Rata-rata per hari', lt(t.rata) + ' L']]) + '</div>'
        + '<div class="w3-kotak" data-w3u><h3>Keluar per hari</h3>' + grafik(PR.perHari) + '</div>' + (window.WHL_EFEK && PR.perHari.length > 1 ? '<div class="w3-kotak" data-w3u><h3>Peta solar keluar</h3>' + window.WHL_EFEK.petaKalender(PR.perHari.map(function (o) { return { iso: o.iso, n: o.keluar }; }), 'L') + '</div>' : '') /* efek-app-1jan */ + '</div><div class="slrKs">' + HB.slice(0, LP.hariSemua ? 999 : 5).map(function (h) { return kartuHari(h.iso, h.sisa, h.keluar, mk, [['Keluar', lt(h.keluar)], ['Shift 1', nol(h.s1)], ['Shift 2', nol(h.s2)], ['Masuk', nol(h.masuk)], ['Susut', nol(h.susut)], ['Voucher', nol(h.voucher)]]); }).join('') + '</div>' + (HB.length > 5 ? '<div style="height:14px"></div>' + lagi(LP.hariSemua ? 'Ringkas' : 'Lihat semua ' + HB.length + ' hari', 'lpHari') : '')
        + '<h3 class="slrH">Unit terbanyak</h3>' + (PR.units.length ? PR.units.map(function (u) { return barisUnit(u.lambung, esc(u.driver || '-') + ' · ' + u.n + 'x', u.liter, mxU); }).join('') : kosongK('Belum ada pengeluaran', 'Tidak ada solar keluar pada periode ini.'));
    }
    return H + rekapHtml() + '<h3 class="slrH">Halaman web</h3><div class="w3-kotak"><div class="slrK" style="margin-bottom:14px">Cadangan kalau layar ini bermasalah. Excel bulanan per unit dan kategori masih di sana.</div><div class="slrBar"><button type="button" class="w3-kedua" data-g="web:hp">Form input</button><button type="button" class="w3-kedua" data-g="web:laporan">Dashboard</button><button type="button" class="w3-kedua" data-g="web:stok">Stok bulanan</button></div></div>';
  }
  function eksporHtml(t) {
    var h = LP.hasil && LP.hasil.t === t ? LP.hasil : null;
    return (t ? '' : '<div class="w3-chips muatS" style="margin:0 0 12px;padding:0"><button type="button" class="w3-chip' + (LP.rinci ? ' on' : '') + '" aria-pressed="' + LP.rinci + '" data-g="rinci">' + (LP.rinci ? 'Daftar voucher ikut dicetak' : 'Sertakan daftar voucher') + '</button></div>')
      + '<div class="slrBar">' + [['pdf', 'PDF'], ['xlsx', 'Excel'], ['jpg', 'Gambar']].map(function (x) { return '<button type="button" class="w3-kedua" data-g="eks:' + x[0] + ':' + t + '"' + (SIBUK ? ' disabled' : '') + '>' + (SIBUK === 'eks:' + x[0] + ':' + t ? 'Membuat…' : x[1]) + '</button>'; }).join('') + '</div>' + (h ? W3.pesan(h.galat ? 'salah' : 'baik', h.galat || h.nama + ' siap.', '', h.drive ? '<button type="button" class="w3-kecilT" data-foto="' + esc(h.drive) + '">Buka di Drive</button>' : '') : '');
  }
  function grafik(P) {
    if (!P.length) return kosong('Tidak ada data pada periode ini.');
    var W = 800, T = 170, mk = Math.max.apply(null, P.map(function (o) { return o.keluar; }).concat([1])), ms = Math.max.apply(null, P.map(function (o) { return Math.max(0, o.sisa); }).concat([1])), w = W / P.length, g = Math.min(w * 0.28, 8), tg = T - 8;
    return '<svg class="slrGr" viewBox="0 0 ' + W + ' ' + T + '" preserveAspectRatio="none" role="img" aria-label="Keluar per hari dan sisa tangki">' + P.map(function (o, i) { var a = o.s1 / mk * tg, b = o.s2 / mk * tg, x = i * w + g / 2; return '<rect class="a" x="' + x.toFixed(1) + '" y="' + (T - a).toFixed(1) + '" width="' + (w - g).toFixed(1) + '" height="' + a.toFixed(1) + '"/><rect class="b" x="' + x.toFixed(1) + '" y="' + (T - a - b).toFixed(1) + '" width="' + (w - g).toFixed(1) + '" height="' + b.toFixed(1) + '"/>' + (window.WHL_3D ? '<rect x="' + (x + (w - g) * 0.55).toFixed(1) + '" y="' + (T - a - b).toFixed(1) + '" width="' + ((w - g) * 0.45).toFixed(1) + '" height="' + (a + b).toFixed(1) + '" fill="#000" opacity=".2"/><rect x="' + x.toFixed(1) + '" y="' + (T - a - b).toFixed(1) + '" width="' + (w - g).toFixed(1) + '" height="' + Math.min(4, a + b).toFixed(1) + '" fill="#fff" opacity=".45"/>' : ''); /* w3g-solar */ }).join('')
      + (P.length > 1 ? '<polyline class="g" points="' + P.map(function (o, i) { return (i * w + w / 2).toFixed(1) + ',' + (T - Math.max(0, o.sisa) / ms * tg).toFixed(1); }).join(' ') + '"/>' : '') + P.map(function (o, i) { return '<rect class="k" data-g="hari:' + o.iso + '" x="' + (i * w).toFixed(1) + '" y="0" width="' + w.toFixed(1) + '" height="' + T + '"><title>' + tgl(o.iso) + ': ' + lt(o.keluar) + ' L</title></rect>'; }).join('') + '</svg><div class="slrKet"><span><i></i>Shift 1</span><span><i class="b"></i>Shift 2</span><span><i class="g"></i>Sisa tangki (skala sendiri, tertinggi ' + lt(ms) + ' L)</span></div>';
  }
  function rekapHtml() {
    var b = LP.bln || hariIni().slice(0, 7), R = RV && RV.bulan === b ? RV : null, H = '<h3 class="slrH">Rekap unit vendor dan voucher manual</h3><div class="w3-kotak"><div class="slrDua">' + isian('l.bln', b, { tipe: 'month', lb: 'Bulan rekap' }) + '<button type="button" class="w3-kecilT" data-g="rekap">' + (MUAT.rekap ? 'Memuat…' : 'Tampilkan') + '</button></div>' + (GALAT.rekap ? W3.pesan('salah', GALAT.rekap) : '');
    if (!R) return H + '</div>';
    return H + '<div style="height:14px"></div>' + angka(R.vendor.map(function (v) { return [esc(v.vendor) + ' (' + v.voucher + ')', lt(v.liter) + ' L']; }).concat([['Total vendor', lt(R.total) + ' L'], ['Manual', lt(R.totalManual) + ' L'], ['Manual lama (0-8)', lt(R.totalManualLama) + ' L']])) + '</div>'
      + '<h3 class="slrH">Unit vendor</h3>' + (R.rows.length ? R.rows.map(function (o) { return itR(o, o.vendor + (o.lama ? ' · data lama tanpa nomor SC' : '') + ' · ' + tgl(o.tgl) + ' · ' + (o.shift || '')); }).join('') : kosong('Belum ada solar unit vendor.')) + '<h3 class="slrH">Voucher manual</h3>' + ((R.manual || []).length ? R.manual.map(function (o) { return itR(o, 'kertas ' + tgl(o.tglVoucher || o.tgl) + ' · lapor ' + tgl(o.tgl) + (o.pengawas ? ' · TTD ' + o.pengawas : '') + ' · ' + (o.rute || '')); }).join('') : kosong('Belum ada voucher manual.'));
  }
  function itR(o, k) { return kartuV({ bulat: disk(o.lambung), a: esc(o.lambung) + ' · ' + esc(o.driver || '-'), b: esc(o.voucher) + ' · ' + esc(k), l: o.liter, kaki: tbFoto(o.foto) }); }
  function hariHtml() {
    var d = HR.d, nav = '<div class="slrBar" style="margin-bottom:16px"><button type="button" class="w3-kedua" data-g="hari:' + geser(HR.tgl, -1) + '">' + W3.ikon('kiri') + tgl(geser(HR.tgl, -1)).slice(0, -5) + '</button><button type="button" class="w3-kedua" data-g="hari:' + geser(HR.tgl, 1) + '"' + (HR.tgl >= hariIni() ? ' disabled' : '') + '>' + tgl(geser(HR.tgl, 1)).slice(0, -5) + W3.ikon('kanan') + '</button></div>';
    if (!d) return nav + tunggu('hari', 'Memuat rincian…');
    var r = d.rekap, ss = r && r.susutIsi + r.susutPakai; return nav + '<div class="w3-kotak" data-w3u>' + (r ? W3.kolom([{ n: r.s1, l: 'Shift 1', t: lt(r.s1) }, { n: r.s2, l: 'Shift 2', t: lt(r.s2), kini: true }, { n: r.masuk, l: 'Masuk', t: lt(r.masuk), warna: '#1c9c58' }, { n: ss, l: 'Susut', t: lt(ss), warna: '#d1574b' }], 'Gerak tangki hari itu, liter') + '<div class="slrK" style="margin:12px 0 14px;text-align:center">Keluar <b>' + lt(r.s1 + r.s2) + ' L</b> dari dua shift</div>' : kosong('Belum ada baris rekap tanggal ini.')) + eksporHtml(HR.tgl) + '</div>'
      + '<div class="slrKol"><div><h3 class="slrH">Voucher keluar (' + d.voucher.length + ')</h3>' + (d.voucher.length ? d.voucher.map(function (o) { return itV(o, 'h'); }).join('') : kosongK('Tidak ada voucher', 'Tidak ada solar keluar di tanggal ini.')) + '</div><div><h3 class="slrH">Masuk, opname, susut</h3>' + (d.masuk.length ? d.masuk.map(function (o) { return itM(o, 'h'); }).join('') : kosong('Tidak ada catatan.')) + '</div></div>';
  }

  /* ---------- UBAH ---------- */
  function edHtml() {
    var e = ED, v = SUB === 'edV', kunci = v && /^(SC|MN)-/.test(e.lama.voucher), H = '<div class="w3-kotak" data-w3u>';
    if (v) H += '<h3>Liter dan unit</h3>' + isianL('e.liter', e.liter, { lb: 'Liter' }) + '<div class="slrDua"><div>' + lb('Lambung') + isian('e.lambung', e.lambung, { kls: 'slrKap', lb: 'Lambung' }) + '</div><div>' + lb('No polisi') + isian('e.nopol', e.nopol, { kls: 'slrKap', lb: 'No polisi' }) + '</div></div>' + lb('Driver') + isian('e.driver', e.driver, { kls: 'slrKap', lb: 'Driver' }) + lb('Unit') + isian('e.unit', e.unit, { kls: 'slrKap', lb: 'Unit' })
      + '</div><div class="w3-kotak" data-w3u><h3>Voucher</h3>' + lb('Nomor voucher' + (kunci ? ' (otomatis, terkunci)' : '')) + isian('e.voucher', e.voucher, { kls: 'slrKap', lb: 'Nomor voucher', mati: kunci }) + lb('Rute / keperluan') + isian('e.rute', e.rute, { kls: 'slrKap', lb: 'Rute' }) + '<div style="height:14px"></div>' + pil([['Shift 1', 'Shift 1'], ['Shift 2', 'Shift 2']], e.shift, 'eShift') + '<div class="slrDua"><div>' + lb('Tanggal lapor') + isian('e.tglLapor', e.tglLapor, { tipe: 'date', lb: 'Tanggal lapor' }) + '</div><div>' + lb('Tanggal voucher') + isian('e.tglVoucher', e.tglVoucher, { tipe: 'date', lb: 'Tanggal voucher' }) + '</div></div>';
    else H += '<h3>Jenis dan liter</h3>' + pil(JENIS, e.jenis, 'eJenis') + '<div style="height:14px"></div>' + isianL('e.liter', e.liter, { lb: 'Liter' }) + '</div><div class="w3-kotak" data-w3u><h3>Keterangan</h3><div class="slrDua"><div>' + lb('Tanggal') + isian('e.tgl', e.tgl, { tipe: 'date', lb: 'Tanggal' }) + '</div><div>' + lb('Jam') + isian('e.jam', e.jam, { tipe: 'time', lb: 'Jam' }) + '</div></div>' + lb('Pengirim / sumber') + isian('e.sumber', e.sumber, { kls: 'slrKap', lb: 'Sumber' }) + lb('No DO / surat jalan') + isian('e.noDo', e.noDo, { kls: 'slrKap', lb: 'No DO' }) + lb('Catatan') + isian('e.ket', e.ket, { kls: 'slrKap', lb: 'Keterangan' });
    return H + '</div>' + (e.lama.diinput ? '<p class="slrK slrRk" style="text-align:center">' + esc(e.lama.diinput) + '</p>' : '') + '<button type="button" class="w3-kedua slrPnuh slrBhy" data-g="edHapus"' + (SIBUK ? ' disabled' : '') + '>' + (YAKIN === 'edHapus' ? 'Ketuk lagi untuk ' + (v ? 'menghapus ' : 'membatalkan ') + lt(e.lama.liter) + ' L' : v ? 'Hapus voucher' : 'Batalkan catatan') + '</button><div class="slrK" style="margin-top:14px;text-align:center">' + (v ? 'Voucher yang dihapus tetap tersimpan di LOG HAPUS.' : 'Catatan yang dibatalkan tetap terlihat, tapi tidak dihitung.') + '</div>';
  }
  function bukaEd(jenis, o) { if (!o) return; PESAN = ''; ED = jenis === 'edV' ? { lama: o, balik: SUB, lambung: o.lambung, nopol: o.nopol, driver: o.driver, unit: o.unit || 'WHL', liter: lt(o.liter), voucher: o.voucher, rute: o.rute, shift: o.shift || 'Shift 1', tglLapor: o.tglLapor, tglVoucher: o.tglV || o.tglLapor } : { lama: o, balik: SUB, jenis: o.jenis, liter: lt(o.liter), tgl: o.tgl, jam: o.jam || '', sumber: o.sumber, noDo: o.noDo, ket: o.ket }; SUB = jenis; }
  function edKirim(hapus) {
    var e = ED, v = SUB === 'edV', n = bacaLiter(e.liter), d, u = URUT; if (SIBUK) return; PESAN = '';
    if (!hapus && (isNaN(n) || (!(n > 0) && e.jenis !== 'OPNAME'))) { PESAN = 'Jumlah liter belum benar.'; gambar(); return; }
    if (v) d = hapus ? { baris: e.lama.baris, voucher: e.lama.voucher } : { baris: e.lama.baris, voucherLama: e.lama.voucher, lambung: atas(e.lambung), nopol: atas(e.nopol), driver: atas(e.driver), unit: atas(e.unit), liter: n, voucher: atas(e.voucher), rute: atas(e.rute), shift: e.shift, tglLapor: e.tglLapor, tglVoucher: e.tglVoucher };
    else d = hapus ? { id: e.lama.id } : { id: e.lama.id, jenis: e.jenis, liter: n, tgl: e.tgl, jam: e.jam, sumber: atas(e.sumber), noDo: atas(e.noDo), ket: atas(e.ket) };
    if (v) d.hariLapor = AW && (AW.listTgl || AW.hariLapor) || jamTambang().lapor;
    SIBUK = 'ed'; gambar();
    minta(v ? (hapus ? 'keluarHapus' : 'keluarUbah') : (hapus ? 'masukBatal' : 'masukUbah'), d, 90000).then(function (r) {
      if (u !== URUT) return; SIBUK = ''; pindah('mundur', null, function () { SUB = e.balik; ED = null; if (v) pakaiHari(r); else { if (r.stok && !r.stok.error) STOK = { s: r.stok, lama: false }; SM = null; PR = null; }
      roti(v ? (hapus ? 'Voucher dihapus.' : 'Voucher diperbarui.') : (hapus ? 'Catatan dibatalkan.' : 'Catatan diperbarui.')); segarkan(); });
    }, function (x) { if (u !== URUT) return; SIBUK = ''; PESAN = x.jaringan ? x.message + ' Perubahan mungkin sudah masuk. Kembali dan cek daftarnya sebelum mencoba lagi.' : x.message; if (x.jaringan) { SM = null; PR = null; if (TAB === 'keluar') muatAwal(); } gambar(); });
  }
  /** muat ulang data tab yang sedang tampil */
  function segarkan() {
    if (SUB === 'hari') { muatHari(HR.tgl); return; }
    if (TAB === 'masuk') { muatMasuk(); if (MASUK_SEMUA && !SM) muatSemua(); } if ((TAB === 'stok' || TAB === 'voucher') && !SM) muatSemua(); if (TAB === 'laporan' && !PR) muatPeriode(); if (TAB === 'voucher' && CR && CR.q) cari(); if (!AW) muatAwal(); gambar();
  }
  function cari() { var q = CR && CR.q || ''; if (!q.trim()) return; CR = { q: q, muat: true }; var c = CR; gambar(); minta('cari', { q: q }).then(function (h) { if (CR === c) { CR = { q: q, list: h.list || [] }; gambar(); } }, function (e) { if (CR === c) { CR = { q: q, galat: e.message }; gambar(); } }); }

  /* ---------- ekspor ---------- */
  function ekspor(f, t) {
    if (SIBUK) return; var r = t ? { a: t, b: t } : rentang(), u = URUT; if (!r) return; SIBUK = 'eks:' + f + ':' + t; LP.hasil = null; gambar();
    var d = { a: r.a, b: r.b, format: f, rinci: t ? true : LP.rinci }, simpan = function (nama, b64, mime, drive) { if (u !== URUT) return; SIBUK = ''; LP.hasil = { t: t, nama: nama, drive: drive || '' }; gambar(); if (window.WHL_BERKAS && window.WHL_BERKAS.buka) return window.WHL_BERKAS.buka(nama, b64, mime); };
    (f === 'jpg' ? minta('gambar', d, 120000).then(function (h) { return keGambar(h.html).then(function (b) { return simpan(h.name, b, 'image/jpeg'); }); }) : minta('ekspor', d, 150000).then(function (h) { return simpan(h.name, h.b64, h.mime, h.driveUrl); }))
      .catch(function (e) { if (u !== URUT) return; SIBUK = ''; LP.hasil = { t: t, galat: 'Gagal membuat berkas: ' + ((e && e.message) || e) }; gambar(); });
  }
  function pustaka() { return window.html2canvas ? Promise.resolve() : new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'; s.onload = function () { ok(); }; s.onerror = function () { s.remove(); gagal(new Error('pembuat gambar tidak termuat, pakai PDF dulu')); }; document.head.appendChild(s); }); } /* sama dengan halaman web */
  function keGambar(html) {
    return pustaka().then(function () { return new Promise(function (ok, gagal) {
      var f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1123px;height:900px;border:0;background:#fff'; document.body.appendChild(f);
      f.onload = function () { setTimeout(function () { var d = f.contentDocument, h = Math.max(d.body.scrollHeight, d.documentElement.scrollHeight); f.style.height = h + 'px';
        window.html2canvas(d.body, { scale: Math.min(2, 15000 / h), backgroundColor: '#ffffff', width: 1123, height: h, windowWidth: 1123, windowHeight: h, logging: false }).then(function (c) { f.remove(); ok(c.toDataURL('image/jpeg', 0.92).split(',')[1]); }, function (e) { f.remove(); gagal(e); }); }, 150); };
      f.srcdoc = html;
    }); });
  }

  /* ---------- kejadian ---------- */
  function ketik(ev) {
    var t = ev.target, f = t.getAttribute && t.getAttribute('data-f'); if (!f) return; var v = t.value, p = f.split('.'), k = p[1];
    if (p[0] === 'k') {
      FK[k] = v; FK.cid = ''; PESAN = ''; SUKSES = null;
      if (k === 'vs') { var d = angkaSaja(v).slice(0, 8), sebelum = FK.vsD || ''; FK.vs = d; FK.vsD = d; if (d !== sebelum) { if (FK.unit) { FK.unit = null; FK.liter = ''; FK.rute = ''; } FK.ganti = false; cekVS(); } return; }
      if (k === 'cari') { var u = tebak(v); if (u) pilihUnit(u); else FK.unit = null; gambar(); return; }
      if (k === 'voucher') { FK.voucher = angkaSaja(v); if (FK.voucher !== v) t.value = FK.voucher; return; }
      if (k === 'lapor' && v && FK.tglV > v) FK.tglV = v; if (k === 'tglV' && v > lapor()) FK.lapor = v;
      if (k === 'lamSC') { gambar(); return; } segarSimpan(); return;
    }
    if (p[0] === 'm') { FM[k] = v; FM.cid = ''; PESAN = ''; SUKSES = null; if (k === 'sumber') FM.ubahSumber = true; return; }
    if (p[0] === 'e') { ED[k] = v; return; }
    if (p[0] === 'c') { CR = { q: v, list: CR && CR.list }; return; }
    if (f === 's.cari') { ST.cari = v; ST.rinciN = 0; gambar(); } else if (f === 'v.cari') { VS.cari = v; VS.n = 0; gambar(); }
  }
  function ubah(ev) {
    var t = ev.target, f = t.getAttribute && t.getAttribute('data-f'); if (t.getAttribute && t.getAttribute('data-foto-in')) { fotoBaca(t.files && t.files[0]); return; } if (!f) return;
    if (f === 's.tgl') { ST.tgl = t.value; gambar(); } else if (f === 'l.bln') { LP.bln = t.value; gambar(); }
    else if (f === 'l.a' || f === 'l.b') { var r = rentang() || {}; LP.a = r.a || ''; LP.b = r.b || ''; LP[f.slice(2)] = t.value; LP.p = 'bebas'; LP.hasil = null; muatPeriode(); } else if (/^k\.(lapor|tglV|lamSC)$/.test(f)) { ketik(ev); gambar(); }
  }
  function lepas(ev) { /* kapital & titik ribuan baru dirapikan saat kolom ditinggal, bukan tiap ketikan */
    var t = ev.target, f = t.getAttribute && t.getAttribute('data-f'); if (!f) return; var p = f.split('.'), o = p[0] === 'k' ? FK : p[0] === 'm' ? FM : p[0] === 'e' ? ED : null; if (!o) return;
    if (p[1] === 'liter') { var n = bacaLiter(t.value); if (t.value !== '' && !isNaN(n)) { o.liter = lt(n); t.value = o.liter; } } else if (t.classList.contains('slrKap')) { o[p[1]] = t.value.toUpperCase(); t.value = o[p[1]]; }
  }
  function tekan(ev) { if (ev.key !== 'Enter') return; var f = ev.target.getAttribute && ev.target.getAttribute('data-f'); if (f === 'c.q') { ev.preventDefault(); cari(); } }
  function klik(ev) {
    var ft = ev.target.closest('[data-foto]'); if (ft) { if (CTX && CTX.bukaWeb) CTX.bukaWeb(ft.getAttribute('data-foto')); return; }
    var b = ev.target.closest('[data-g]'); if (!b || b.disabled) return; var n = b.getAttribute('data-g'), i = n.indexOf(':'), a = i < 0 ? n : n.slice(0, i), v = i < 0 ? '' : n.slice(i + 1), x;
    if (a === 'kembali') { kembali(); return; }
    if (a === 'tab') { if (SIBUK === 'simpan') return; keTab(v); if (v === 'stok') minta('stok').then(function (r) { STOK = { s: r, lama: false }; gambar(); }, function () { /* */ }); return; }
    if (a === 'ulang') { ({ awal: muatAwal, masuk: muatMasuk, semua: muatSemua, periode: muatPeriode, hari: function () { muatHari(HR.tgl); } })[v](); gambar(); return; }
    if (a === 'web') { CTX.bukaWeb(alamat() + (v === 'stok' ? '?mode=stok' : v === 'laporan' ? '?mode=laporan' : '?mode=hp')); return; }
    if (a === 'mode') { if (v === FK.mode || SIBUK) return; x = FK.foto; fkBaru(v); FK.foto = x; PESAN = ''; SUKSES = null; gambar(); return; }
    if (a === 'cekVS') { cekVS(); return; }
    if (a === 'gantiUnit') { FK.ganti = true; gambar(); return; }
    if (a === 'unit') { x = unitWhl().filter(function (u) { return u.lambung === v; })[0]; if (x) { FK.cari = ''; pilihUnit(x); PESAN = ''; gambar(); } return; }
    if (a === 'noBerikut') { FK.voucher = String(AW.voucherBerikut); FK.cid = ''; gambar(); return; }
    if (a === 'liter') { FK.liter = v; FK.cid = ''; PESAN = ''; gambar(); return; }
    if (a === 'rute') { FK.rute = v; FK.cid = ''; PESAN = ''; gambar(); return; }
    if (a === 'shift') { FK.shift = v; FK.cid = ''; gambar(); return; }
    if (a === 'laporKini') { FK.lapor = ''; FK.tglV = ''; FK.shift = ''; FK.cid = ''; gambar(); return; }
    if (a === 'vendor') { FK.vendor = v; FK.lamSC = ''; FK.cid = ''; PESAN = ''; gambar(); return; }
    if (a === 'simpanKeluar') { simpanKeluar(); return; }
    if (a === 'jenis') { FM.jenis = v; FM.cid = ''; PESAN = ''; gambar(); return; }
    if (a === 'tambah') { x = bacaLiter(FM.liter) || 0; FM.liter = v === '0' ? '' : lt(x + +v); FM.cid = ''; gambar(); return; }
    if (a === 'sumber') { FM.sumber = v; FM.cid = ''; gambar(); return; }
    if (a === 'simpanMasuk') { simpanMasuk(); return; }
    if (a === 'masukSemua') { MASUK_SEMUA = true; if (!SM) muatSemua(); gambar(); return; }
    if (a === 'kirimUlang') { Promise.all(ANTRE.filter(function (q) { return q.galat; }).map(function (q) { delete q.galat; return antreTaruh(q); })).then(dorong, dorong); gambar(); return; }
    if (a === 'buang') { if (yakin(n)) antreHapus(v).catch(function () { /* */ }).then(antreBaca).then(gambar); return; }
    if (a === 'hari') { if (SUB === 'hari') muatHari(v); else pindah('maju', b.closest('.w3-kartu'), function () { muatHari(v); }); return; }
    if (a === 'sukLagi' || a === 'sukLihat') { SUKSES = null; pindah('mundur'); keAtas(); x = a === 'sukLihat' && document.getElementById('slrDaftar'); if (x) x.scrollIntoView(); return; }
    if (a === 'sukStok') { SUKSES = null; pindah('mundur'); keTab('stok'); return; }
    if (a === 'sukBagi' || a === 'sukGambar') { x = strukO(); W3[a === 'sukBagi' ? 'bagikanStruk' : 'simpanStruk'](x, 'solar-' + String(x.nama).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png').catch(function (e) { roti((e && e.message) || 'Gambar struk gagal dibuat.'); }); return; }
    if (a === 'fotoHapus') { FK.foto = null; gambar(); return; }
    if (a === 'fotoLihat') { if (FK.foto) LB = W3.lembar('<h3>Foto voucher</h3><div class="slrLihat"><img alt="Foto voucher" src="data:' + FK.foto.mime + ';base64,' + FK.foto.b64 + '"></div>', { tutup: function () { LB = null; } }); return; }
    if (a === 'bln') { ST.bln = v; ST.tgl = ''; ST.rinciN = 0; VS.hari = ''; VS.n = 0; gambar(); return; }
    if (a === 'hariSemua') { ST.hariSemua = !ST.hariSemua; gambar(); return; } if (a === 'vsTgl') { VS.tglSemua = !VS.tglSemua; gambar(); return; } if (a === 'lpHari') { LP.hariSemua = !LP.hariSemua; gambar(); return; }
    if (a === 'saring') { ST.saring = v; ST.rinciN = 0; gambar(); return; }
    if (a === 'tglKosong') { ST.tgl = ''; gambar(); return; }
    if (a === 'unitSemua') { ST.unitSemua = !ST.unitSemua; gambar(); return; }
    if (a === 'rinciLagi') { ST.rinciN = (ST.rinciN || 40) + 100; gambar(); return; }
    if (a === 'vsLagi') { VS.n = (VS.n || 60) + 100; gambar(); return; }
    if (a === 'vsS') { VS.saring = v; VS.n = 0; gambar(); return; }
    if (a === 'vsH') { VS.hari = VS.hari === v ? '' : v; VS.n = 0; gambar(); return; }
    if (a === 'cari') { cari(); return; }
    if (a === 'sinkron') { if (SIBUK || !yakin('sinkron')) return; SIBUK = 'sinkron'; gambar(); minta('sinkronTanda', null, 150000).then(function (r) { SIBUK = ''; roti('Selesai: ' + r.tandai + ' ditandai, ' + r.belum + ' belum diisi.'); gambar(); }, function (e) { SIBUK = ''; roti(e.message); gambar(); }); return; }
    if (a === 'per') { LP.p = v; LP.hasil = null; muatPeriode(); return; }
    if (a === 'rinci') { LP.rinci = !LP.rinci; gambar(); return; }
    if (a === 'eks') { x = v.split(':'); ekspor(x[0], x[1] || ''); return; }
    if (a === 'rekap') { RV = null; muat('rekap', 'rekapVendor', { bln: LP.bln || hariIni().slice(0, 7) }, function (h) { RV = h; }); gambar(); return; }
    if (a === 'edV' || a === 'edM') { x = v.split(':'); var asal = x[0], id = x.slice(1).join(':'), L = a === 'edV' ? (asal === 'k' ? AW.hariIniList : asal === 'c' ? CR.list : HR.d.voucher) : (asal === 'm' ? MA.terakhir : asal === 's' ? SM.masuk : HR.d.masuk); x = (L || []).filter(function (o) { return String(a === 'edV' ? o.baris : o.id) === id; })[0]; if (x) pindah('maju', b.closest('.w3-kartu'), function () { bukaEd(a, x); }); return; }
    if (a === 'eShift') { ED.shift = v; gambar(); return; } if (a === 'eJenis') { ED.jenis = v; gambar(); return; }
    if (a === 'edSimpan') { edKirim(false); return; } if (a === 'edHapus') { if (!SIBUK && yakin('edHapus')) edKirim(true); }
  }
  function keTab(v) { /* isi tab berputar seperti kubus: data dimuat dulu (gambar ditahan), layar baru digambar sekali */
    var N = TABS.map(function (t) { return t[0]; }), a = N.indexOf(v) - N.indexOf(TAB); TAHAN++; try { TAB = v; PESAN = ''; SUKSES = null; segarkan(); } finally { TAHAN--; } if (!terbuka()) return; if (!a) { gambar(); keAtas(); return; }
    W3.pindahTab(lapisEl, function () { ATAS = true; lukis(); ATAS = false; }, a > 0 ? 1 : -1); W3.paralaks(lapisEl);
  }
  function kembali() {
    if (LB) { LB.tutup(); return true; } if (!lapisEl) return false; if (SIBUK === 'ed') return true; PESAN = '';
    if (SUB === 'edV' || SUB === 'edM') { pindah('mundur', null, function () { SUB = ED.balik; ED = null; }); return true; }
    if (SUB) { pindah('mundur', null, function () { SUB = ''; HR = null; segarkan(); }); return true; }
    if (SUKSES && SUKSES.penuh) { SUKSES = null; pindah('mundur'); return true; }
    return tutup();
  }
  function tutup() { if (LB) LB.tutup(); if (!lapisEl) return false; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); return true; }
  function buka(ctx) {
    CTX = ctx || CTX; if (!W3) { roti('Tutup lalu buka lagi App WHL, layarnya belum lengkap termuat.'); return; } if (!boleh()) { roti('Stok Solar khusus fuelman dan pimpinan.'); return; } cekSiapa();
    if (!lapisEl || !document.body.contains(lapisEl)) { gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis slrLapis w3-layar'; document.body.appendChild(lapisEl); var el = lapisEl; setTimeout(function () { el.classList.add('slrTk'); }, 7000); requestAnimationFrame(function () { el.classList.add('tampil'); }); lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('focusout', lepas); lapisEl.addEventListener('keydown', tekan); }
    SUB = ''; SUKSES = null; PESAN = ''; gambar(); var u = URUT;
    antreBaca().then(function () { gambar(); dorong(); }); if (!AW) bacaLokal('awal|' + SIAPA).then(function (c) { if (c && !AW && u === URUT) { pakaiAwal(c, true); gambar(); } }); muatAwal(); if (TAB !== 'keluar') segarkan();
  }
  var sudahPasang = '';
  window.WHL_SOLAR = { stokKini: function (c) { CTX = CTX || c; return boleh() ? minta('stok', null, 45000) : null; }, /* kantor-3d-1jan: sisa tangki untuk Kantor 3D, baca saja */ boleh: boleh, cocok: cocok, buka: buka, kembali: kembali, tutup: tutup, dorong: dorong,
    pasang: function (c) { CTX = c || CTX; if (!boleh()) return; cekSiapa(); if (sudahPasang !== SIAPA) { sudahPasang = SIAPA; setTimeout(dorong, 4000); } }, /* kiriman tertunda jalan walau layar Solar tidak dibuka */
    lupakan: function () { var k = SIAPA; tutup(); kosongkan(); SIAPA = ''; sudahPasang = ''; if (k) toko('kv', 'readwrite', function (s) { return s.delete('awal|' + k); }).catch(function () { /* */ }); } }; /* antrean kiriman TIDAK dihapus saat keluar: dikirim saat akun yang sama masuk lagi */
})();
