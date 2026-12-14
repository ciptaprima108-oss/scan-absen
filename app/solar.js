/* WHL App — STOK SOLAR POOL 108, layar asli (app-solar-12des, Gudi 12 Des 2026). Menggantikan halaman web Apps Script di dalam app.
 * Server: project Stok Solar, SolarApp.gs doPost -> fungsi LAMA yang sama dengan halaman web (angka sisa tangki = REKAP POOL 108, satu sumber).
 * Layar: Keluar | Masuk | Stok | Voucher | Laporan (+ rincian hari, ubah voucher, ubah catatan).
 * Sinyal putus: isian + foto disimpan DULU di HP (IndexedDB whlSolar, per akun) sebelum dikirim, ID kiriman dibuat sekali -> server tidak mencatat dobel.
 * Yang boleh: peran dengan kartu "Stok Solar WHL" (pimpinan, penuh, fuelman). Diperiksa lagi di server tiap permintaan.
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
  var FK = null, FM = null, ED = null, SUKSES = null, PESAN = '', ANTRE = [], antreJalan = false, RASA = window.WHL_RASA || {};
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
        getar([20, 30, 20]); if (RASA.sukses) try { RASA.sukses(); } catch (e) { /* */ }
        SUKSES = keluar ? { j: r.h.sudahTerkirim ? 'Sudah tersimpan sebelumnya' : 'Tersimpan', v: r.h.voucher, t: r.h.lambung, l: r.h.liter, k: 'Lapor ' + tgl(x.data.tglLapor) + ' · ' + x.data.shift, tanda: !!(r.h.tandaAdmin && r.h.tandaAdmin.n) } : { j: r.h.sudahTerkirim ? 'Sudah tersimpan sebelumnya' : 'Tersimpan', v: namaJenis(r.h.jenis), t: tgl(r.h.tgl), l: r.h.liter, k: '' };
        if (keluar) { pakaiHari(r.h); fkBaru(); } else { if (r.h.stok && !r.h.stok.error) STOK = { s: r.h.stok, lama: false }; fmBaru(); SM = null; PR = null; muatMasuk(); }
        gambar(); keAtas(); return;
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

  /* ---------- gaya ---------- */
  function gaya() {
    if (document.getElementById('slrGaya')) return; var s = document.createElement('style'); s.id = 'slrGaya';
    s.textContent = '.slrLapis .ksnIsi{overflow-x:hidden;padding-bottom:110px}.slrLapis .kartu{min-width:0;max-width:100%;box-sizing:border-box}.slrLapis .kartu>h3{margin:0 0 10px;font-size:16px;font-weight:800}.slrLapis button{font-family:inherit}'
      + '.slrTab{grid-template-columns:repeat(5,1fr)}.slrTab button{min-width:0;padding:4px 0;font-size:13px}'
      + '.slrSisa{display:flex;justify-content:space-between;gap:12px;align-items:flex-end}.slrSisa b{display:block;font-size:34px;line-height:1.1;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.slrSisa b.min{color:var(--tMerah)}.slrSisa b small{font-size:17px;font-weight:700}'
      + '.slrTren{display:flex;align-items:flex-end;gap:4px;height:46px;flex:none}.slrTren i{width:9px;border-radius:3px 3px 0 0;background:var(--tint2,var(--garis));display:block}.slrTren i.t{background:var(--utama)}'
      + '.slrK{font-size:13px;color:var(--redup);line-height:1.5}.slrK b{color:var(--teks)}.slrL{display:block;font-size:13px;font-weight:700;color:var(--redup);margin:14px 0 6px}'
      + '.slrPil{display:grid;grid-template-columns:1fr 1fr;gap:8px}.slrPil button,.slrCh button{border:1.5px solid var(--garis);background:var(--panel2);color:var(--teks);border-radius:14px;min-height:44px;font-weight:700;font-size:14px;padding:8px 10px}.slrPil small{display:block;font-size:12px;font-weight:500;color:var(--redup)}'
      + '.slrPil button.on,.slrCh button.on{background:var(--tint);border-color:var(--utama);color:var(--utama)}.slrPil button.on small{color:inherit}'
      + '.slrCh{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.slrCh.geser{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;scrollbar-width:thin}.slrCh button{flex:none;padding:6px 12px}.slrCh button small{color:var(--redup);font-weight:600;margin-left:4px}'
      + '.slrDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}.slrBesar{font-size:24px!important;font-weight:800!important;font-variant-numeric:tabular-nums}.slrKap{text-transform:uppercase}.slrKap::placeholder{text-transform:none}.slrLapis .isian{font-family:inherit}.slrLapis .isian{min-width:0;box-sizing:border-box}'
      + '.slrKotak{border-radius:14px;padding:12px;margin-top:10px;background:var(--panel2);font-size:14px;line-height:1.5}.slrKotak.baik{box-shadow:inset 4px 0 0 var(--hijau)}.slrKotak.awas{box-shadow:inset 4px 0 0 var(--kuning)}.slrKotak.salah{box-shadow:inset 4px 0 0 var(--merah)}.slrKotak h4{margin:0 0 2px;font-size:15px}'
      + '.slrFoto{display:flex;gap:10px;align-items:center;margin-top:8px}.slrFoto img{width:84px;height:84px;object-fit:cover;border-radius:12px;flex:none}.slrFoto .tb{flex:1;display:grid;gap:8px}.slrTbF{display:grid;grid-template-columns:1fr 1fr;gap:8px}.slrLapis label.tKecil{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;cursor:pointer;min-height:48px;box-sizing:border-box}.slrLapis label.tKecil input{position:absolute;opacity:0;width:1px;height:1px}'
      + '.slrIt{display:flex;gap:10px;align-items:center;padding:11px 0;width:100%;text-align:left;background:none;border:0;color:var(--teks);font-size:14px}.slrIt+.slrIt{border-top:1px solid var(--garis)}.slrIt .tx{flex:1;min-width:0;line-height:1.45}.slrIt .tx b{display:block}.slrIt .tx span{color:var(--redup);font-size:13px;overflow-wrap:anywhere}.slrIt .jl{flex:none;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}.slrIt i.chip{font-style:normal}.slrIt.batal{opacity:.55}.slrIt.batal b{text-decoration:line-through}'
      + '.slrIk{flex:none;min-width:44px;min-height:44px;border-radius:12px;border:1.5px solid var(--garis);background:var(--panel2);color:var(--teks);font-weight:700;font-size:13px;padding:0 8px}'
      + '.slrAng{display:grid;grid-template-columns:repeat(auto-fit,minmax(138px,1fr));gap:8px}.slrAng div{background:var(--panel2);border-radius:14px;padding:10px 12px;min-width:0}.slrAng span{display:block;font-size:12.5px;color:var(--redup)}.slrAng b{font-size:18px;font-variant-numeric:tabular-nums}.slrMin{color:var(--tMerah)}.slrPlus{color:var(--tHijau,var(--hijau))}'
      + '.slrTw{overflow-x:auto;margin:0 -16px;padding:0 16px}.slrTw table{border-collapse:collapse;width:100%;font-size:13.5px;font-variant-numeric:tabular-nums}.slrTw th{font-size:12.5px;color:var(--redup);font-weight:700;text-align:right;padding:8px;white-space:nowrap;border-bottom:1.5px solid var(--garis)}.slrTw td{text-align:right;padding:10px 8px;white-space:nowrap;border-bottom:1px solid var(--garis)}.slrTw th:first-child,.slrTw td:first-child{text-align:left;position:sticky;left:0;background:var(--panel);padding-left:0}.slrTw .ki{text-align:left}.slrTw tfoot td{font-weight:800;border-bottom:0}.slrTw tr[data-g]{cursor:pointer}'
      + '.slrTbl{border:0;background:none;color:var(--utama);font-weight:800;font-size:inherit;padding:0;min-height:30px}'
      + '.slrGr{display:block;width:100%;height:170px}.slrGr .a{fill:var(--utama)}.slrGr .b{fill:var(--utama2,var(--aksen))}.slrGr .g{stroke:var(--hijau);stroke-width:2.5;fill:none;vector-effect:non-scaling-stroke}.slrGr rect.k{fill:transparent;cursor:pointer}.slrKet{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;color:var(--redup);margin-top:6px}.slrKet i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;background:var(--utama)}.slrKet i.b{background:var(--utama2,var(--aksen))}.slrKet i.g{background:var(--hijau)}'
      + '.slrBtg{height:7px;border-radius:9px;background:var(--panel2);overflow:hidden;margin-top:5px}.slrBtg i{display:block;height:100%;background:var(--utama)}'
      + '.slrKos{text-align:center;color:var(--redup);padding:22px 10px;font-size:14px;line-height:1.5}.slrLapis .tKecil.bhy{color:var(--tMerah)}.slrBar{display:flex;gap:8px;flex-wrap:wrap}.slrBar>*{flex:1 1 130px}.slrBar .tKecil{margin:0}'
      + '@media(min-width:900px){.slrKol{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;align-items:start}.slrPil.em{grid-template-columns:repeat(3,1fr)}}@media(max-width:899px){.slrPil.em button:last-child{grid-column:1/-1}}';
    document.head.appendChild(s);
  }

  /* ---------- lapis ---------- */
  function keAtas() { var g = lapisEl && lapisEl.querySelector('.ksnIsi'); if (g) g.scrollTop = 0; }
  function yakin(k) { if (YAKIN === k) { YAKIN = ''; clearTimeout(yakinT); return true; } YAKIN = k; clearTimeout(yakinT); yakinT = setTimeout(function () { YAKIN = ''; if (lapisEl) gambar(); }, 5000); gambar(); return false; }
  function gambar() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null; if (!lapisEl) return;
    var g = lapisEl.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0, f = document.activeElement, fk = f && lapisEl.contains(f) ? f.getAttribute('data-f') : '', a = null, b = null, gx = {};
    if (fk) try { a = f.selectionStart; b = f.selectionEnd; } catch (e) { /* */ }
    [].forEach.call(lapisEl.querySelectorAll('[data-gx]'), function (x) { gx[x.getAttribute('data-gx')] = x.scrollLeft; });
    var judul = SUB === 'hari' ? 'Rincian ' + tgl(HR.tgl) : SUB === 'edV' ? 'Ubah voucher' : SUB === 'edM' ? 'Ubah catatan' : 'Stok Solar';
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-g="kembali" aria-label="Kembali">‹</button><div class="nm">Tangki POOL 108<b>' + esc(judul) + '</b></div></div><div class="ksnIsi">' + isi() + '</div>';
    g = lapisEl.querySelector('.ksnIsi'); if (g) g.scrollTop = y;
    [].forEach.call(lapisEl.querySelectorAll('[data-gx]'), function (x) { x.scrollLeft = gx[x.getAttribute('data-gx')] || 0; });
    if (fk) { var n = lapisEl.querySelector('[data-f="' + fk + '"]'); if (n) { if (fk === 'k.vs') a = b = n.value.length; try { n.focus({ preventScroll: true }); if (a != null && n.type !== 'date' && n.type !== 'time') n.setSelectionRange(a, b); } catch (e) { /* */ } } }
  }
  function isi() {
    if (SUB === 'hari') return hariHtml(); if (SUB === 'edV' || SUB === 'edM') return edHtml();
    return '<div class="segmen slrTab" role="tablist">' + TABS.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (TAB === t[0]) + '" data-g="tab:' + t[0] + '" class="' + (TAB === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>'
      + (TAB === 'keluar' ? keluarHtml() : TAB === 'masuk' ? masukHtml() : TAB === 'stok' ? stokHtml() : TAB === 'voucher' ? voucherHtml() : laporanHtml());
  }
  function tunggu(kunci, t) { return GALAT[kunci] ? '<div class="kartu slrKos">' + esc(GALAT[kunci]) + '<div class="slrBar" style="margin-top:12px"><button type="button" class="tKecil" data-g="ulang:' + kunci + '">Coba lagi</button><button type="button" class="tKecil" data-g="web">Buka halaman web</button></div></div>' : '<div class="kartu slrKos"><span class="putar"></span> ' + t + '</div>'; }
  function sisaHtml() {
    if (!STOK) return '';
    var r = STOK.s, h = r.hariCukup, mx = Math.max.apply(null, (r.tren || []).map(function (x) { return x.keluar; }).concat([1]));
    return '<div class="kartu"><div class="slrSisa"><div><div class="slrK">Sisa di tangki' + (STOK.lama ? ' (memperbarui…)' : ' per ' + esc(tgl(r.tgl))) + '</div><b id="slrSisa" class="' + (r.sisa < 0 ? 'min' : '') + '">' + fmt(r.sisa) + ' <small>L</small></b></div><div class="slrTren" aria-hidden="true">' + (r.tren || []).map(function (x, i, A) { return '<i class="' + (i === A.length - 1 ? 't' : '') + '" style="height:' + Math.max(6, Math.round(x.keluar / mx * 100)) + '%"></i>'; }).join('') + '</div></div>'
      + '<div class="slrK" style="margin-top:8px">Awal ' + fmt(r.awal) + ' L · masuk ' + fmt(r.masukHariIni) + ' L · keluar ' + fmt(r.keluarHariIni) + ' L' + (r.susutHariIni ? ' · susut ' + fmt(r.susutHariIni) + ' L' : '') + '</div>'
      + (r.rata7 ? '<div style="margin-top:8px"><span class="chip ' + (h < 2 ? 'merah' : h < 4 ? 'kuning' : 'hijau') + '">' + (h < 2 ? 'Segera isi, cukup ' : 'Cukup ') + 'sekitar ' + String(h).replace('.', ',') + ' hari</span> <span class="slrK">rata-rata ' + fmt(r.rata7) + ' L/hari</span></div>' : '') + '</div>';
  }
  function antreHtml() {
    if (!ANTRE.length) return '';
    var t = ANTRE.filter(function (x) { return x.galat; }).length;
    return '<div class="kartu"><h3>Belum terkirim: ' + ANTRE.length + '</h3><div class="slrK">Data dan foto aman di HP ini. Jangan diketik ulang.</div>' + ANTRE.map(function (x) { var d = x.data;
      return '<div class="slrIt"><div class="tx"><b>' + esc(x.jenis === 'keluar' ? d.lambung + (d.voucher ? ' · ' + d.voucher : ' · ' + (d.mode === 'SC' ? 'Vendor ' + d.vendor : 'Manual')) : namaJenis(d.jenis)) + '</b><span>' + (x.galat ? 'Ditolak: ' + esc(x.galat) : tgl(d.tglLapor || d.tgl) + ' · menunggu sinyal') + '</span></div><div class="jl">' + lt(d.liter) + ' L</div>' + (x.galat ? '<button type="button" class="slrIk" data-g="buang:' + esc(x.cid) + '">' + (YAKIN === 'buang:' + x.cid ? 'Yakin?' : 'Buang') + '</button>' : '') + '</div>'; }).join('')
      + '<button type="button" class="tKecil" data-g="kirimUlang" style="width:100%;margin-top:8px"' + (antreJalan ? ' disabled' : '') + '>' + (antreJalan ? 'Mengirim…' : t ? 'Coba kirim lagi' : 'Kirim sekarang') + '</button></div>';
  }
  function suksesHtml() { if (!SUKSES) return ''; var s = SUKSES; return '<div class="slrKotak ' + (s.tunda ? 'awas' : 'baik') + '" role="status" style="margin:0 0 12px"><h4>' + esc(s.j) + '</h4>' + esc(s.v) + ' · ' + esc(s.t) + ' · <b>' + lt(s.l) + ' L</b>' + (s.k ? '<div class="slrK">' + esc(s.k) + '</div>' : '') + (s.tanda ? '<div class="slrK">Ditandai di REKAP SOLAR admin.</div>' : '') + '</div>'; }
  function pesanHtml() { return PESAN ? '<div class="slrKotak salah" role="alert">' + esc(PESAN) + '</div>' : ''; }
  function isian(f, v, o) { o = o || {}; return '<input class="isian ' + (o.kls || '') + '" data-f="' + f + '" value="' + esc(v) + '" type="' + (o.tipe || 'text') + '"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.maks ? ' maxlength="' + o.maks + '"' : '') + (o.daftar ? ' list="' + o.daftar + '"' : '') + ' autocomplete="off" aria-label="' + esc(o.lb || o.ph || f) + '"' + (o.mati ? ' disabled' : '') + '>'; }
  function lb(t) { return '<span class="slrL">' + t + '</span>'; }
  function pil(L, nilai, g, kls) { return '<div class="slrPil ' + (kls || '') + '">' + L.map(function (m) { return '<button type="button" aria-pressed="' + (nilai === m[0]) + '" class="' + (nilai === m[0] ? 'on' : '') + '" data-g="' + g + ':' + m[0] + '">' + m[1] + (m[2] ? '<small>' + m[2] + '</small>' : '') + '</button>'; }).join('') + '</div>'; }
  function chips(L, nilai, g, gx) { return '<div class="slrCh' + (gx ? ' geser" data-gx="' + gx : '') + '">' + L.map(function (x) { var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : esc(x); return '<button type="button" class="' + (String(nilai) === String(v) ? 'on' : '') + '" data-g="' + g + ':' + esc(v) + '">' + t + '</button>'; }).join('') + '</div>'; }
  function kosong(t) { return '<div class="slrKos">' + t + '</div>'; }

  /* ---------- KELUAR ---------- */
  function keluarHtml() {
    if (!AW) return antreHtml() + tunggu('awal', 'Memuat data solar…');
    if (!FK) fkBaru(); var m = FK.mode, n = bacaLiter(FK.liter), k = kurang();
    var H = '<div class="kartu"><h3>Catat solar keluar</h3>' + pil(MODE, m, 'mode', 'em') + (m === 'VS' ? vsHtml() : '') + (m === 'SC' ? scHtml() : (m !== 'VS' || (FK.vsH && FK.vsH.ok)) ? unitHtml() : '');
    if (m === 'CPS') H += lb('Nomor voucher') + isian('k.voucher', FK.voucher, { mode: 'numeric', maks: 12, lb: 'Nomor voucher', ph: AW.voucherBerikut ? String(AW.voucherBerikut) : '' }) + (AW.voucherBerikut ? '<div class="slrCh"><button type="button" data-g="noBerikut">Pakai ' + esc(AW.voucherBerikut) + '</button></div>' : '');
    if (m === 'MN' || m === 'SC') H += '<div class="slrK" style="margin-top:10px">Nomor voucher ' + (m === 'MN' ? 'MN-' : 'SC-') + ' dibuat otomatis saat tersimpan.</div>';
    H += lb('Liter yang masuk tangki unit') + isian('k.liter', FK.liter, { mode: 'decimal', kls: 'slrBesar', lb: 'Jumlah liter', maks: 8 }) + chips(['35', '65', '130', '140', '195', '260', '280'], String(n || ''), 'liter');
    var bd = beda(); H += '<div class="slrKotak awas" id="slrBeda"' + (bd ? '' : ' hidden') + '>' + bd + '</div>';
    if (m !== 'SC') H += lb('Rute / keperluan') + isian('k.rute', FK.rute, { kls: 'slrKap', lb: 'Rute', maks: 80 }) + chips((AW.rutes || []).slice(0, 14), atas(FK.rute), 'rute', 'rute');
    if (m === 'MN') H += lb('Pengawas yang TTD di kertas') + isian('k.pengawas', FK.pengawas, { kls: 'slrKap', lb: 'Pengawas yang TTD', maks: 60 });
    H += '<div class="slrDua"><div>' + lb('Tanggal lapor') + isian('k.lapor', lapor(), { tipe: 'date', lb: 'Tanggal lapor' }) + '</div><div>' + (m === 'SC' ? '' : lb(m === 'MN' ? 'Tanggal di kertas' : 'Tanggal voucher') + isian('k.tglV', tglV(), { tipe: 'date', lb: 'Tanggal voucher', mati: m === 'VS' })) + '</div></div>' + '<div style="margin-top:10px">' + pil([['Shift 1', 'Shift 1'], ['Shift 2', 'Shift 2']], shift(), 'shift') + '</div>' + (lapor() !== jamTambang().lapor ? '<div class="slrKotak awas">Tanggal lapor bukan hari ini (' + tgl(jamTambang().lapor) + '). <button type="button" class="slrTbl" data-g="laporKini">Pakai hari ini</button></div>' : '');
    H += lb('Foto kertas voucher (wajib)') + fotoHtml() + pesanHtml()
      + '<button type="button" class="tUtama" id="slrSimpan" data-g="simpanKeluar"' + (SIBUK ? ' disabled' : '') + '>' + (SIBUK === 'simpan' ? 'Menyimpan…' : YAKIN === 'simpanKeluar' ? 'Simpan lagi, ini pengisian lain' : 'Simpan' + (n > 0 ? ' ' + lt(n) + ' L' : '')) + '</button><div class="slrK" id="slrKurang" style="text-align:center;margin-top:8px">' + (PESAN ? '' : esc(k)) + '</div></div>';
    var L = AW.hariIniList || [];
    return suksesHtml() + antreHtml() + sisaHtml() + '<div class="slrKol"><div>' + H + '</div><div><div class="kartu"><h3>Tercatat, lapor ' + tgl(AW.listTgl || AW.hariLapor) + '</h3><div class="slrK"><b>' + fmt(AW.hariIniJumlah) + '</b> voucher · <b>' + fmt(AW.hariIniLiter) + ' L</b></div>' + (L.length ? L.map(function (o) { return itV(o, 'k'); }).join('') : kosong('Belum ada voucher untuk tanggal ini.')) + '</div></div></div>';
  }
  function beda() { var v = FK.mode === 'VS' && FK.vsH && FK.vsH.ok && FK.vsH.vs, n = bacaLiter(FK.liter); return v && v.liter > 0 && n > 0 && n !== Math.round(v.liter) ? (n > v.liter ? 'Lebih banyak' : 'Beda') + ' dari liter voucher (' + lt(v.liter) + ' L). Isi liter yang benar-benar masuk tangki unit.' : ''; }
  function segarSimpan() { /* sambil mengetik: tanpa menggambar ulang, supaya keyboard & ketukan tidak terganggu */
    var a = document.getElementById('slrKurang'), b = document.getElementById('slrSimpan'), c = document.getElementById('slrBeda'), n = bacaLiter(FK.liter), x = beda();
    if (a) a.textContent = kurang(); if (b && !SIBUK) b.textContent = 'Simpan' + (n > 0 ? ' ' + lt(n) + ' L' : ''); if (c) { c.textContent = x; c.hidden = !x; }
  }
  function itV(o, asal) { return '<div class="slrIt"><div class="tx"><b>' + esc(o.lambung) + ' · ' + esc(o.driver || '-') + '</b><span>' + esc(o.voucher) + ' · ' + (asal === 'c' ? tgl(o.tglLapor) + ' · ' : '') + esc(o.shift || '') + (o.jam ? ' · ' + esc(o.jam) : '') + ' · ' + esc(o.rute || '-') + '</span></div><div class="jl">' + lt(o.liter) + ' L</div>' + (o.foto ? '<button type="button" class="slrIk" data-foto="' + esc(o.foto) + '">Foto</button>' : '') + '<button type="button" class="slrIk" data-g="edV:' + asal + ':' + o.baris + '" aria-label="Ubah voucher ' + esc(o.voucher) + '">Ubah</button></div>'; }
  function vsHtml() {
    var h = FK.vsH, d = angkaSaja(FK.vs), r = '';
    if (h && h.cari) r = '<div class="slrKotak"><span class="putar"></span> Mencari VS-' + d.slice(0, 4) + '-' + d.slice(4) + ' di Input DO…</div>';
    else if (h && h.galat) r = '<div class="slrKotak salah"><h4>Nomor belum bisa dicek</h4>' + esc(h.galat) + '<div class="slrCh"><button type="button" data-g="cekVS">Coba lagi</button></div></div>';
    else if (h && h.ok) { var v = h.vs || {}; r = '<div class="slrKotak baik"><h4>' + esc(h.voucher) + ' terdaftar</h4>' + esc(v.lambung || '-') + ' · ' + esc(v.driver || '-') + ' · <b>' + lt(v.liter) + ' L</b>' + (v.kantor ? ' (KANTOR)' : '') + '<div class="slrK">' + tgl(v.tgl) + (v.shift ? ' · ' + esc(v.shift) : '') + ' · ' + (v.sumber === 'TRIP' ? 'Trip ' : 'Voucher solar saja ') + esc(v.id || '') + (v.rute ? ' · ' + esc(v.rute) : '') + '</div></div>'; }
    else if (h) r = '<div class="slrKotak salah"><h4>' + (h.sudah ? 'Sudah pernah diisi' : h.batal ? 'Voucher dibatalkan' : h.tidakAda ? 'Nomor tidak ditemukan' : 'Nomor salah') + '</h4>' + esc(h.pesan || '') + '</div>';
    return lb('Nomor VS (8 angka)') + isian('k.vs', d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d, { mode: 'numeric', kls: 'slrBesar', ph: '2612-0001', maks: 9, lb: 'Nomor VS' }) + r;
  }
  function unitHtml() {
    var U = unitWhl(), q = angkaSaja(FK.cari), L = q ? U.filter(function (u) { return angkaSaja(u.lambung).indexOf(q) >= 0; }) : U, u = FK.unit, uh = u && AW.unitHari && AW.unitHari[u.lambung], D = {};
    (AW.units || []).forEach(function (x) { if (x.driver) D[x.driver] = 1; });
    var H = FK.mode === 'VS' && u && !FK.ganti ? '<div class="slrCh"><button type="button" data-g="gantiUnit">Ganti unit (' + esc(u.lambung) + ')</button></div>'
      : lb('Unit') + isian('k.cari', FK.cari, { mode: 'numeric', ph: 'Nomor lambung, misal 062', lb: 'Cari unit', maks: 6 }) + chips((L.length ? L : U).slice(0, 30).map(function (x) { var h = (AW.unitHari || {})[x.lambung]; return [x.lambung, esc(x.lambung.replace(/^WHL\s*/, '')) + (h ? '<small>' + h.n + 'x</small>' : '')]; }), u ? u.lambung : '', 'unit', 'unit');
    if (u) H += '<div class="slrKotak' + (uh ? ' awas' : '') + '"><h4>' + esc(u.lambung) + (u.baru ? ' (unit baru, lengkapi driver dan nopol)' : '') + '</h4>' + (uh ? 'Sudah isi ' + uh.n + 'x untuk tanggal lapor ini, total ' + lt(uh.liter) + ' L.' : esc(FK.driver || '-') + ' · ' + esc(FK.nopol || '-')) + '</div>'
      + '<div class="slrDua"><div>' + lb('Driver' + (FK.mode === 'MN' ? ' (wajib)' : '')) + isian('k.driver', FK.driver, { kls: 'slrKap', daftar: 'slrDrv', lb: 'Driver', maks: 60 }) + '</div><div>' + lb('No polisi') + isian('k.nopol', FK.nopol, { kls: 'slrKap', lb: 'No polisi', maks: 20 }) + '</div></div><datalist id="slrDrv">' + Object.keys(D).sort().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>';
    return H;
  }
  function scHtml() {
    var V = AW.vendor || {}, L = (V.units || {})[FK.vendor] || [], h = FK.lamSC && AW.unitHari && AW.unitHari[FK.lamSC];
    return lb('Vendor') + chips(V.vendor || ['DZM', 'TTA', 'SUN'], FK.vendor, 'vendor') + (V.error ? '<div class="slrKotak salah">' + esc(V.error) + '</div>' : '')
      + (FK.vendor ? lb('Lambung ' + esc(FK.vendor)) + '<select class="isian" data-f="k.lamSC" aria-label="Lambung vendor"><option value="">Pilih dari ' + L.length + ' unit</option>' + L.map(function (x) { return '<option' + (x === FK.lamSC ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>' : '')
      + (h ? '<div class="slrKotak awas">' + esc(FK.lamSC) + ' sudah isi ' + h.n + 'x untuk tanggal lapor ini, total ' + lt(h.liter) + ' L.</div>' : '') + lb('Driver (boleh kosong)') + isian('k.driver', FK.driver, { kls: 'slrKap', lb: 'Driver', maks: 60 });
  }
  function fotoHtml() {
    var tb = '<label class="tKecil">' + (FK.foto ? 'Ambil ulang' : 'Kamera') + '<input type="file" accept="image/*" capture="environment" data-foto-in="1"></label><label class="tKecil">Galeri<input type="file" accept="image/*" data-foto-in="1"></label>';
    if (FK.fotoMuat) return '<div class="slrKotak"><span class="putar"></span> Memproses foto…</div>';
    return FK.foto ? '<div class="slrFoto"><img alt="Foto voucher" src="data:' + FK.foto.mime + ';base64,' + FK.foto.b64 + '"><div class="tb">' + tb + '</div></div>' : '<div class="slrTbF">' + tb + '</div>';
  }

  /* ---------- MASUK ---------- */
  function masukHtml() {
    if (!FM) fmBaru(); var M = MA || {};
    var op = FM.jenis === 'OPNAME', su = /SUSUT/.test(FM.jenis), L = MASUK_SEMUA && SM ? SM.masuk.slice().sort(function (a, b) { return a.tgl + a.jam < b.tgl + b.jam ? 1 : -1; }) : M.terakhir || [];
    return suksesHtml() + antreHtml() + sisaHtml() + '<div class="slrKol"><div class="kartu"><h3>Catat solar masuk, opname, susut</h3>' + pil(JENIS, FM.jenis, 'jenis') + lb(op ? 'Isi tangki hasil ukur (liter)' : su ? 'Jumlah susut (liter)' : 'Jumlah masuk (liter)') + isian('m.liter', FM.liter, { mode: 'decimal', kls: 'slrBesar', lb: 'Jumlah liter', maks: 12 })
      + chips([['1000', '+1.000'], ['5000', '+5.000'], ['10000', '+10.000'], ['20000', '+20.000'], ['0', 'Kosongkan']], '', 'tambah') + (op ? '<div class="slrK" style="margin-top:8px">Opname dianggap hasil ukur akhir hari itu. Sisa tangki diganti angka ini.</div>' : '')
      + (su ? '' : lb('Pengirim / sumber') + isian('m.sumber', FM.sumber, { kls: 'slrKap', lb: 'Pengirim atau sumber', maks: 60 }) + ((M.sumber || []).length ? chips(M.sumber, atas(FM.sumber), 'sumber') : ''))
      + '<div class="slrDua"><div>' + lb('Tanggal') + isian('m.tgl', FM.tgl || hariIni(), { tipe: 'date', lb: 'Tanggal' }) + '</div><div>' + lb('Jam') + isian('m.jam', FM.jam || jamTambang().jam, { tipe: 'time', lb: 'Jam' }) + '</div></div>' + (su ? '' : lb('No DO / surat jalan') + isian('m.noDo', FM.noDo, { kls: 'slrKap', lb: 'No DO atau surat jalan', maks: 60 })) + lb('Keterangan') + isian('m.ket', FM.ket, { kls: 'slrKap', lb: 'Keterangan', maks: 160 }) + pesanHtml()
      + '<button type="button" class="tUtama" data-g="simpanMasuk"' + (SIBUK ? ' disabled' : '') + '>' + (SIBUK === 'simpan' ? 'Menyimpan…' : 'Simpan ' + namaJenis(FM.jenis).toLowerCase()) + '</button></div><div>'
      + (!MA ? tunggu('masuk', 'Memuat catatan…') : '<div class="kartu"><h3>' + (MASUK_SEMUA ? 'Semua catatan' : 'Catatan terakhir') + '</h3><div class="slrK">Masuk ' + esc(MA.bulanLabel || '') + ': <b>' + fmt(MA.masukBulanIni) + ' L</b></div>' + (L.length ? L.map(function (o) { return itM(o, MASUK_SEMUA ? 's' : 'm'); }).join('') : kosong('Belum ada catatan.')) + (MASUK_SEMUA ? '' : '<button type="button" class="tKecil" style="width:100%;margin-top:8px" data-g="masukSemua">' + (MUAT.semua ? 'Memuat…' : 'Lihat semua, termasuk yang batal') + '</button>') + '</div>') + '</div></div>';
  }
  function itM(o, asal) { return '<div class="slrIt' + (o.batal ? ' batal' : '') + '"><div class="tx"><b>' + esc(namaJenis(o.jenis)) + ' · ' + tgl(o.tgl) + (o.jam ? ' · ' + esc(o.jam) : '') + '</b><span>' + [o.sumber, o.noDo && 'DO ' + o.noDo, o.ket, o.batal ? 'DIBATALKAN' : ''].filter(Boolean).map(esc).join(' · ') + '</span></div><div class="jl">' + lt(o.liter) + ' L</div>' + (o.batal ? '' : '<button type="button" class="slrIk" data-g="edM:' + asal + ':' + esc(o.id) + '">Ubah</button>') + '</div>'; }

  /* ---------- STOK (per bulan) ---------- */
  function bulanAda() { var b = {}; (SM && SM.harian || []).forEach(function (h) { b[h.tgl.slice(0, 7)] = 1; }); return Object.keys(b).sort().reverse(); }
  function pilihBulan() { return '<select class="isian" data-f="s.bln" aria-label="Bulan">' + bulanAda().map(function (b) { return '<option value="' + b + '"' + (b === ST.bln ? ' selected' : '') + '>' + namaBln(b) + '</option>'; }).join('') + '</select>'; }
  function angka(L) { return '<div class="slrAng">' + L.map(function (x) { return '<div><span>' + x[0] + '</span><b class="' + (x[2] || '') + '">' + x[1] + '</b></div>'; }).join('') + '</div>'; }
  function peringatan() { return (SM.peringatanSumber || []).concat(SM.galat || []).map(function (t) { return '<div class="slrKotak awas" style="margin:0 0 12px">' + esc(t) + '</div>'; }).join(''); }
  function stokHtml() {
    if (!SM) return sisaHtml() + tunggu('semua', 'Memuat stok dan semua voucher, sekitar 10 detik…');
    var b = ST.bln, H = SM.harian.filter(function (h) { return h.tgl.slice(0, 7) === b; }), kel = SM.keluar.filter(function (o) { return o.tgl.slice(0, 7) === b; }), ops = SM.masuk.filter(function (m) { return !m.batal && m.jenis === 'OPNAME'; }).sort(function (x, y) { return x.tgl + x.jam < y.tgl + y.jam ? 1 : -1; })[0];
    var akhir = H[H.length - 1], sel = jml(H, 'selisih'), kat = {}, U = {}, belum = kel.filter(function (o) { return !o.diInputDO; }).length;
    kel.forEach(function (o) { kat[o.kat] = (kat[o.kat] || 0) + o.liter; var k = o.lambung || '(tanpa lambung)', u = U[k] = U[k] || { l: k, d: {}, n: 0, h: 0, x: 0 }; u.n++; u[o.kat === 'HAULING' ? 'h' : 'x'] += o.liter; if (o.driver) u.d[o.driver] = 1; });
    var LU = Object.keys(U).map(function (k) { return U[k]; }).sort(function (x, y) { return y.h + y.x - x.h - x.x; }), q = ST.cari.toLowerCase().trim();
    var R = SM.keluar.filter(function (o) { if (ST.tgl ? o.tgl !== ST.tgl : o.tgl.slice(0, 7) !== b) return false; if (ST.saring === 'belum' && (o.diInputDO || o.vendor || /^MANUAL/.test(o.jenis || ''))) return false; if (ST.saring === 'dobel' && !o.dobel) return false; if (ST.saring === 'lain' && o.kat === 'HAULING') return false; return !q || (o.lambung + ' ' + o.driver + ' ' + o.voucher + ' ' + o.rute + ' ' + o.nopol).toLowerCase().indexOf(q) >= 0; });
    return sisaHtml() + peringatan() + '<div class="kartu"><h3>Stok per hari</h3>' + pilihBulan() + '<div style="height:10px"></div>' + angka([['Sisa akhir', akhir ? lt(akhir.sisa) + ' L' : '-', akhir && akhir.sisa < 0 ? 'slrMin' : ''], ['Masuk', lt(jml(H, 'masuk')) + ' L'], ['Keluar', lt(jml(H, 'keluar')) + ' L'], ['Susut', lt(jml(H, 'susut')) + ' L'], ['Selisih ukur', lt(sel) + ' L', sel < 0 ? 'slrMin' : ''], ['Opname terakhir', ops ? lt(ops.liter) + ' L' : 'belum ada']].concat(SM.cekInputDO === false ? [] : [['Belum ada di Input DO', belum + ' voucher']]))
      + '<div class="slrTw" data-gx="hr"><table><thead><tr><th>Tanggal</th><th>Sisa</th><th>Awal</th><th>Masuk</th><th>Keluar</th><th>Susut</th><th>Hitungan</th><th>Opname</th><th>Selisih</th></tr></thead><tbody>' + H.slice().reverse().map(function (h) { return '<tr><td><button type="button" class="slrTbl" data-g="hari:' + h.tgl + '">' + tgl(h.tgl).slice(0, -5) + '</button></td><td class="' + (h.sisa < 0 ? 'slrMin' : '') + '"><b>' + lt(h.sisa) + '</b></td><td>' + (h.sebelumAwal ? '-' : lt(h.awal)) + '</td><td>' + nol(h.masuk) + '</td><td>' + nol(h.keluar) + '</td><td>' + nol(h.susut) + '</td><td>' + lt(h.hitung) + '</td><td>' + (h.opname === '' ? '' : lt(h.opname)) + '</td><td class="' + (h.selisih < 0 ? 'slrMin' : '') + '">' + (h.selisih === '' ? '' : lt(h.selisih)) + '</td></tr>'; }).join('') + '</tbody></table></div><div class="slrK" style="margin-top:8px">Ketuk tanggal untuk melihat dan mengubah isinya.</div></div>'
      + '<div class="slrKol"><div class="kartu"><h3>Pengeluaran per unit, ' + namaBln(b) + '</h3>' + angka(Object.keys(kat).sort().map(function (k) { return [esc(k), lt(kat[k]) + ' L']; })) + (LU.length ? LU.slice(0, ST.unitSemua ? 999 : 10).map(function (u) { return '<div class="slrIt"><div class="tx"><b>' + esc(u.l) + '</b><span>' + esc(Object.keys(u.d).join(', ') || '-') + ' · ' + u.n + ' voucher' + (u.x && u.h ? ' · lainnya ' + lt(u.x) + ' L' : '') + '</span></div><div class="jl">' + lt(u.h + u.x) + ' L</div></div>'; }).join('') + (LU.length > 10 ? '<button type="button" class="tKecil" style="width:100%;margin-top:8px" data-g="unitSemua">' + (ST.unitSemua ? 'Ringkas' : 'Lihat semua ' + LU.length + ' unit') + '</button>' : '') : kosong('Belum ada pengeluaran.')) + '</div>'
      + '<div class="kartu"><h3>Rincian pengeluaran</h3>' + isian('s.cari', ST.cari, { ph: 'Lambung, driver, voucher, rute', maks: 40 }) + chips([['', 'Semua'], ['belum', 'Belum di Input DO'], ['dobel', 'Nomor dobel'], ['lain', 'Bukan hauling']], ST.saring, 'saring') + '<div class="slrDua" style="margin:8px 0">' + isian('s.tgl', ST.tgl, { tipe: 'date', lb: 'Satu tanggal' }) + (ST.tgl ? '<button type="button" class="tKecil" data-g="tglKosong">Semua tanggal</button>' : '<span></span>') + '</div><div class="slrK"><b>' + R.length + '</b> voucher · <b>' + lt(jml(R, 'liter')) + ' L</b></div>'
      + (R.length ? R.slice().reverse().slice(0, ST.rinciN || 40).map(function (o) { return '<div class="slrIt"><div class="tx"><b>' + esc(o.lambung) + ' · ' + esc(o.driver || '-') + '</b><span>' + esc(o.voucher) + ' · ' + tgl(o.tgl) + (o.tglVoucher && o.tglVoucher !== o.tgl ? ' (voucher ' + tgl(o.tglVoucher) + ')' : '') + ' · ' + esc(o.rute || '-') + '</span> ' + (o.dobel ? '<i class="chip merah">dobel</i> ' : '') + (o.vendor ? '<i class="chip">vendor ' + esc(o.vendor) + '</i>' : /^MANUAL/.test(o.jenis || '') ? '<i class="chip">manual</i>' : SM.cekInputDO === false ? '' : o.diInputDO ? '' : '<i class="chip kuning">belum di Input DO</i>') + '</div><div class="jl">' + lt(o.liter) + ' L</div>' + (o.foto ? '<button type="button" class="slrIk" data-foto="' + esc(o.foto) + '">Foto</button>' : '') + '</div>'; }).join('') + (R.length > (ST.rinciN || 40) ? '<button type="button" class="tKecil" style="width:100%;margin-top:8px" data-g="rinciLagi">Tampilkan 100 lagi</button>' : '') : kosong('Tidak ada pengeluaran yang cocok.')) + '</div></div>';
  }
  function nol(n) { return n ? lt(n) : ''; }

  /* ---------- VOUCHER VS + cari ---------- */
  function voucherHtml() {
    var H = '<div class="kartu"><h3>Cari dan ubah voucher</h3><div class="slrDua" style="grid-template-columns:minmax(0,1fr) auto">' + isian('c.q', CR ? CR.q : '', { kls: 'slrKap', ph: 'Nomor, lambung, driver', maks: 40 }) + '<button type="button" class="tKecil" data-g="cari">Cari</button></div>' + (CR && CR.muat ? kosong('<span class="putar"></span> Mencari…') : CR && CR.galat ? '<div class="slrKotak salah">' + esc(CR.galat) + '</div>' : CR && CR.list ? (CR.list.length ? CR.list.map(function (o) { return itV(o, 'c'); }).join('') : kosong('Tidak ada voucher yang cocok.')) : '') + '</div>';
    if (!SM) return H + tunggu('semua', 'Memuat voucher dari Input DO…');
    var b = ST.bln, S = (SM.vs || []).filter(function (v) { return v.tgl.slice(0, 7) === b; }), A = S.filter(function (v) { return !v.batal; }), sd = A.filter(function (v) { return v.diisi; }), bl = A.filter(function (v) { return !v.diisi; }), bt = S.filter(function (v) { return v.batal; }), as = (SM.vsAsing || []).filter(function (v) { return v.tgl.slice(0, 7) === b; }), P = {}, q = VS.cari.toLowerCase().trim();
    A.forEach(function (v) { var p = P[v.tgl] = P[v.tgl] || { n: 0, s: 0, b: 0, l: 0 }; p.n++; if (v.diisi) p.s++; else { p.b++; p.l += v.liter; } });
    var L = (VS.saring === 'asing' ? as : VS.saring === 'sudah' ? sd : VS.saring === 'belum' ? bl : VS.saring === 'batal' ? bt : A).filter(function (v) { return (!VS.hari || v.tgl === VS.hari) && (!q || (v.voucher + ' ' + v.lambung + ' ' + (v.driver || '')).toLowerCase().indexOf(q) >= 0); });
    return peringatan() + '<div class="slrKol"><div class="kartu"><h3>Voucher VS: terbit dan sudah diisi</h3>' + pilihBulan() + (SM.cekInputDO === false ? '<div class="slrKotak awas">Input DO sedang tidak terbaca, rekap VS belum bisa ditampilkan.</div>' : pil([['semua', A.length + ' terbit', lt(jml(A, 'liter')) + ' L'], ['sudah', sd.length + ' sudah diisi', lt(jml(sd, 'liter')) + ' L'], ['belum', bl.length + ' belum diisi', lt(jml(bl, 'liter')) + ' L'], ['asing', as.length + ' tidak terdaftar', 'diisi, tak ada di Input DO']].concat(bt.length ? [['batal', bt.length + ' dibatalkan', 'di Input DO']] : []), VS.saring, 'vsS').replace('slrPil ', 'slrPil" style="margin-top:10px'))
      + '<div class="slrTw" data-gx="vs" style="margin-top:10px"><table><thead><tr><th>Terbit</th><th>Jumlah</th><th>Sudah</th><th>Belum</th><th>Liter belum</th></tr></thead><tbody>' + Object.keys(P).sort().reverse().map(function (t) { var p = P[t]; return '<tr><td><button type="button" class="slrTbl" data-g="vsH:' + t + '">' + (VS.hari === t ? '● ' : '') + tgl(t).slice(0, -5) + '</button></td><td>' + p.n + '</td><td>' + p.s + '</td><td class="' + (p.b ? 'slrMin' : '') + '"><b>' + p.b + '</b></td><td>' + nol(p.l) + '</td></tr>'; }).join('') + '</tbody></table></div>'
      + '<button type="button" class="tKecil" style="width:100%;margin-top:12px" data-g="sinkron"' + (SIBUK ? ' disabled' : '') + '>' + (SIBUK === 'sinkron' ? 'Menandai…' : YAKIN === 'sinkron' ? 'Ketuk lagi: warnai ulang tab REKAP SOLAR admin' : 'Sinkron tanda di sheet admin') + '</button></div>'
      + '<div class="kartu"><h3>Daftar voucher' + (VS.hari ? ' ' + tgl(VS.hari) : '') + '</h3>' + isian('v.cari', VS.cari, { ph: 'Nomor, lambung, driver', maks: 40 }) + '<div class="slrK" style="margin-top:8px"><b>' + L.length + '</b> voucher · <b>' + lt(jml(L, 'liter')) + ' L</b>' + (VS.hari ? ' · <button type="button" class="slrTbl" data-g="vsH:">semua tanggal</button>' : '') + '</div>' + (L.length ? L.slice().reverse().slice(0, VS.n || 60).map(function (v) { var d = v.diisi;
        return '<div class="slrIt"><div class="tx"><b>' + esc(v.lambung || '-') + (v.driver ? ' · ' + esc(v.driver) : '') + '</b><span>' + esc(v.voucher) + ' · ' + tgl(v.tgl) + (v.id ? ' · ' + (v.sumber === 'TRIP' ? 'Trip ' : 'Solar saja ') + esc(v.id) : '') + (v.kantor ? ' (KANTOR)' : '') + (d ? ' · diisi ' + tgl(d.tgl) + (d.jam ? ' ' + esc(d.jam) : '') + ', ' + lt(d.liter) + ' L' + (d.lambung && d.lambung !== v.lambung ? ', ' + esc(d.lambung) : '') : '') + '</span> ' + (VS.saring === 'asing' ? '<i class="chip merah">tidak ada di Input DO</i>' : v.batal ? '<i class="chip merah">batal</i>' : d ? '<i class="chip hijau">sudah</i>' : '<i class="chip kuning">belum</i>') + (v.dobel > 1 ? ' <i class="chip merah">nomor dobel ' + v.dobel + 'x</i>' : '') + '</div><div class="jl">' + lt(v.liter) + ' L</div></div>'; }).join('') + (L.length > (VS.n || 60) ? '<button type="button" class="tKecil" style="width:100%;margin-top:8px" data-g="vsLagi">Tampilkan 100 lagi</button>' : '') : kosong(VS.saring === 'belum' && A.length ? 'Semua voucher VS sudah diisi.' : 'Tidak ada voucher yang cocok.')) + '<div class="slrK">Dihitung mulai ' + tgl(SM.vsMulai) + ' (tanggal terbit di Input DO).</div></div></div>' + H;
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
    var r = rentang(), H = '<div class="kartu"><h3>Laporan</h3>' + chips([['1', 'Hari ini'], ['7', '7 hari'], ['minggu', 'Minggu ini'], ['30', '30 hari'], ['bln', 'Bulan ini'], ['lalu', 'Bulan lalu'], ['semua', 'Semua']], LP.p, 'per', 'per') + '<div class="slrDua"><div>' + lb('Dari') + isian('l.a', r ? r.a : LP.a, { tipe: 'date', lb: 'Dari tanggal' }) + '</div><div>' + lb('Sampai') + isian('l.b', r ? r.b : LP.b, { tipe: 'date', lb: 'Sampai tanggal' }) + '</div></div><div style="height:12px"></div>' + eksporHtml('') + '</div>';
    if (!PR) H += r ? tunggu('periode', 'Memuat laporan…') : '';
    else {
      var t = PR.total, mxU = PR.units.length ? PR.units[0].liter : 1;
      H += '<div class="kartu"><h3>' + (PR.a === PR.b ? tgl(PR.a) : tgl(PR.a) + ' sampai ' + tgl(PR.b)) + '</h3>' + angka([['Stok awal', lt(PR.awal) + ' L'], ['Masuk', lt(t.masuk) + ' L'], ['Keluar', lt(t.keluar) + ' L'], ['Susut', lt(t.susut) + ' L'], ['Sisa akhir', lt(PR.akhir) + ' L', PR.akhir < 0 ? 'slrMin' : ''], ['Voucher', fmt(t.voucher)], ['Rata-rata / hari', lt(t.rata) + ' L']]) + '</div>'
        + '<div class="slrKol"><div class="kartu"><h3>Keluar per hari</h3>' + grafik(PR.perHari) + '<div class="slrTw" data-gx="lp" style="margin-top:10px"><table><thead><tr><th>Tanggal</th><th>Keluar</th><th>Shift 1</th><th>Shift 2</th><th>Masuk</th><th>Susut</th><th>Voucher</th><th>Sisa</th></tr></thead><tbody>' + PR.perHari.slice().reverse().map(function (h) { return '<tr><td><button type="button" class="slrTbl" data-g="hari:' + h.iso + '">' + tgl(h.iso).slice(0, -5) + '</button></td><td><b>' + lt(h.keluar) + '</b></td><td>' + nol(h.s1) + '</td><td>' + nol(h.s2) + '</td><td>' + nol(h.masuk) + '</td><td>' + nol(h.susut) + '</td><td>' + nol(h.voucher) + '</td><td>' + lt(h.sisa) + '</td></tr>'; }).join('') + '</tbody></table></div></div>'
        + '<div class="kartu"><h3>Unit terbanyak</h3>' + (PR.units.length ? PR.units.map(function (u) { return '<div class="slrIt"><div class="tx"><b>' + esc(u.lambung) + '</b><span>' + esc(u.driver || '-') + ' · ' + u.n + 'x</span><div class="slrBtg"><i style="width:' + Math.max(2, Math.round(u.liter / mxU * 100)) + '%"></i></div></div><div class="jl">' + lt(u.liter) + ' L</div></div>'; }).join('') : kosong('Belum ada pengeluaran.')) + '</div></div>';
    }
    return H + rekapHtml() + '<div class="kartu"><h3>Halaman web</h3><div class="slrK">Cadangan kalau layar ini bermasalah. Excel bulanan per unit dan kategori masih di sana.</div><div class="slrBar" style="margin-top:10px"><button type="button" class="tKecil" data-g="web:hp">Form input</button><button type="button" class="tKecil" data-g="web:laporan">Dashboard</button><button type="button" class="tKecil" data-g="web:stok">Stok bulanan</button></div></div>';
  }
  function eksporHtml(t) {
    var h = LP.hasil && LP.hasil.t === t ? LP.hasil : null;
    return (t ? '' : '<button type="button" class="tKecil" aria-pressed="' + LP.rinci + '" style="width:100%;margin-bottom:8px" data-g="rinci">' + (LP.rinci ? '✓ Daftar voucher ikut dicetak' : 'Sertakan daftar voucher') + '</button>')
      + '<div class="slrBar" style="flex-wrap:nowrap">' + [['pdf', 'PDF'], ['xlsx', 'Excel'], ['jpg', 'Gambar']].map(function (x) { return '<button type="button" class="tKecil" style="flex:1 1 0" data-g="eks:' + x[0] + ':' + t + '"' + (SIBUK ? ' disabled' : '') + '>' + (SIBUK === 'eks:' + x[0] + ':' + t ? 'Membuat…' : x[1]) + '</button>'; }).join('') + '</div>' + (h ? '<div class="slrKotak ' + (h.galat ? 'salah' : 'baik') + '">' + esc(h.galat || h.nama + ' siap.') + (h.drive ? ' <button type="button" class="slrTbl" data-foto="' + esc(h.drive) + '">Buka di Drive</button>' : '') + '</div>' : '');
  }
  function grafik(P) {
    if (!P.length) return kosong('Tidak ada data pada periode ini.');
    var W = 800, T = 170, mk = Math.max.apply(null, P.map(function (o) { return o.keluar; }).concat([1])), ms = Math.max.apply(null, P.map(function (o) { return Math.max(0, o.sisa); }).concat([1])), w = W / P.length, g = Math.min(w * 0.28, 8), tg = T - 8;
    return '<svg class="slrGr" viewBox="0 0 ' + W + ' ' + T + '" preserveAspectRatio="none" role="img" aria-label="Keluar per hari dan sisa tangki">' + P.map(function (o, i) { var a = o.s1 / mk * tg, b = o.s2 / mk * tg, x = i * w + g / 2; return '<rect class="a" x="' + x.toFixed(1) + '" y="' + (T - a).toFixed(1) + '" width="' + (w - g).toFixed(1) + '" height="' + a.toFixed(1) + '"/><rect class="b" x="' + x.toFixed(1) + '" y="' + (T - a - b).toFixed(1) + '" width="' + (w - g).toFixed(1) + '" height="' + b.toFixed(1) + '"/>'; }).join('')
      + (P.length > 1 ? '<polyline class="g" points="' + P.map(function (o, i) { return (i * w + w / 2).toFixed(1) + ',' + (T - Math.max(0, o.sisa) / ms * tg).toFixed(1); }).join(' ') + '"/>' : '') + P.map(function (o, i) { return '<rect class="k" data-g="hari:' + o.iso + '" x="' + (i * w).toFixed(1) + '" y="0" width="' + w.toFixed(1) + '" height="' + T + '"><title>' + tgl(o.iso) + ': ' + lt(o.keluar) + ' L</title></rect>'; }).join('') + '</svg><div class="slrKet"><span><i></i>Shift 1</span><span><i class="b"></i>Shift 2</span><span><i class="g"></i>Sisa tangki (skala sendiri, tertinggi ' + lt(ms) + ' L)</span></div>';
  }
  function rekapHtml() {
    var b = LP.bln || hariIni().slice(0, 7), R = RV && RV.bulan === b ? RV : null, H = '<div class="kartu"><h3>Rekap unit vendor dan voucher manual</h3><div class="slrDua">' + isian('l.bln', b, { tipe: 'month', lb: 'Bulan rekap' }) + '<button type="button" class="tKecil" data-g="rekap">' + (MUAT.rekap ? 'Memuat…' : 'Tampilkan') + '</button></div>' + (GALAT.rekap ? '<div class="slrKotak salah">' + esc(GALAT.rekap) + '</div>' : '');
    if (R) H += '<div style="height:10px"></div>' + angka(R.vendor.map(function (v) { return [esc(v.vendor) + ' (' + v.voucher + ')', lt(v.liter) + ' L']; }).concat([['Total vendor', lt(R.total) + ' L'], ['Manual', lt(R.totalManual) + ' L'], ['Manual lama (0-8)', lt(R.totalManualLama) + ' L']]))
      + lb('Unit vendor') + (R.rows.length ? R.rows.map(function (o) { return itR(o, o.vendor + (o.lama ? ' · data lama tanpa nomor SC' : '') + ' · ' + tgl(o.tgl) + ' · ' + (o.shift || '')); }).join('') : kosong('Belum ada solar unit vendor.')) + lb('Voucher manual') + ((R.manual || []).length ? R.manual.map(function (o) { return itR(o, 'kertas ' + tgl(o.tglVoucher || o.tgl) + ' · lapor ' + tgl(o.tgl) + (o.pengawas ? ' · TTD ' + o.pengawas : '') + ' · ' + (o.rute || '')); }).join('') : kosong('Belum ada voucher manual.'));
    return H + '</div>';
  }
  function itR(o, k) { return '<div class="slrIt"><div class="tx"><b>' + esc(o.lambung) + ' · ' + esc(o.driver || '-') + '</b><span>' + esc(o.voucher) + ' · ' + esc(k) + '</span></div><div class="jl">' + lt(o.liter) + ' L</div>' + (o.foto ? '<button type="button" class="slrIk" data-foto="' + esc(o.foto) + '">Foto</button>' : '') + '</div>'; }
  function hariHtml() {
    var d = HR.d, nav = '<div class="slrBar" style="margin-bottom:12px;flex-wrap:nowrap"><button type="button" class="tKecil" style="flex:1" data-g="hari:' + geser(HR.tgl, -1) + '">‹ ' + tgl(geser(HR.tgl, -1)).slice(0, -5) + '</button><button type="button" class="tKecil" style="flex:1" data-g="hari:' + geser(HR.tgl, 1) + '"' + (HR.tgl >= hariIni() ? ' disabled' : '') + '>' + tgl(geser(HR.tgl, 1)).slice(0, -5) + ' ›</button></div>';
    if (!d) return nav + tunggu('hari', 'Memuat rincian…');
    var r = d.rekap; return nav + '<div class="kartu">' + (r ? angka([['Sisa akhir hari', lt(r.sisa) + ' L', r.sisa < 0 ? 'slrMin' : ''], ['Keluar', lt(r.s1 + r.s2) + ' L'], ['Masuk', lt(r.masuk) + ' L'], ['Susut', lt(r.susutIsi + r.susutPakai) + ' L'], ['Shift 1', lt(r.s1) + ' L'], ['Shift 2', lt(r.s2) + ' L']]) : kosong('Belum ada baris rekap tanggal ini.')) + '<div style="height:12px"></div>' + eksporHtml(HR.tgl) + '</div>'
      + '<div class="slrKol"><div class="kartu"><h3>Voucher keluar (' + d.voucher.length + ')</h3>' + (d.voucher.length ? d.voucher.map(function (o) { return itV(o, 'h'); }).join('') : kosong('Tidak ada voucher.')) + '</div><div class="kartu"><h3>Masuk, opname, susut</h3>' + (d.masuk.length ? d.masuk.map(function (o) { return itM(o, 'h'); }).join('') : kosong('Tidak ada catatan.')) + '</div></div>';
  }

  /* ---------- UBAH ---------- */
  function edHtml() {
    var e = ED, v = SUB === 'edV', kunci = v && /^(SC|MN)-/.test(e.lama.voucher), H = '<div class="kartu"><div class="slrK">' + esc((v ? e.lama.voucher + ' · ' : '') + (e.lama.diinput || '')) + '</div>';
    if (v) H += '<div class="slrDua"><div>' + lb('Lambung') + isian('e.lambung', e.lambung, { kls: 'slrKap', lb: 'Lambung' }) + '</div><div>' + lb('No polisi') + isian('e.nopol', e.nopol, { kls: 'slrKap', lb: 'No polisi' }) + '</div></div>' + lb('Driver') + isian('e.driver', e.driver, { kls: 'slrKap', lb: 'Driver' }) + '<div class="slrDua"><div>' + lb('Unit') + isian('e.unit', e.unit, { kls: 'slrKap', lb: 'Unit' }) + '</div><div>' + lb('Liter') + isian('e.liter', e.liter, { mode: 'decimal', lb: 'Liter' }) + '</div></div>'
      + lb('Nomor voucher' + (kunci ? ' (otomatis, terkunci)' : '')) + isian('e.voucher', e.voucher, { kls: 'slrKap', lb: 'Nomor voucher', mati: kunci }) + lb('Rute / keperluan') + isian('e.rute', e.rute, { kls: 'slrKap', lb: 'Rute' }) + '<div style="height:12px"></div>' + pil([['Shift 1', 'Shift 1'], ['Shift 2', 'Shift 2']], e.shift, 'eShift') + '<div class="slrDua"><div>' + lb('Tanggal lapor') + isian('e.tglLapor', e.tglLapor, { tipe: 'date', lb: 'Tanggal lapor' }) + '</div><div>' + lb('Tanggal voucher') + isian('e.tglVoucher', e.tglVoucher, { tipe: 'date', lb: 'Tanggal voucher' }) + '</div></div>';
    else H += '<div style="height:10px"></div>' + pil(JENIS, e.jenis, 'eJenis') + lb('Liter') + isian('e.liter', e.liter, { mode: 'decimal', kls: 'slrBesar', lb: 'Liter' }) + '<div class="slrDua"><div>' + lb('Tanggal') + isian('e.tgl', e.tgl, { tipe: 'date', lb: 'Tanggal' }) + '</div><div>' + lb('Jam') + isian('e.jam', e.jam, { tipe: 'time', lb: 'Jam' }) + '</div></div>' + lb('Pengirim / sumber') + isian('e.sumber', e.sumber, { kls: 'slrKap', lb: 'Sumber' }) + lb('No DO / surat jalan') + isian('e.noDo', e.noDo, { kls: 'slrKap', lb: 'No DO' }) + lb('Keterangan') + isian('e.ket', e.ket, { kls: 'slrKap', lb: 'Keterangan' });
    return H + pesanHtml() + '<button type="button" class="tUtama" data-g="edSimpan"' + (SIBUK ? ' disabled' : '') + '>' + (SIBUK === 'ed' ? 'Menyimpan…' : 'Simpan perubahan') + '</button><button type="button" class="tKecil bhy" style="width:100%;margin-top:10px" data-g="edHapus"' + (SIBUK ? ' disabled' : '') + '>' + (YAKIN === 'edHapus' ? 'Ketuk lagi untuk ' + (v ? 'menghapus ' : 'membatalkan ') + lt(e.lama.liter) + ' L' : v ? 'Hapus voucher' : 'Batalkan catatan') + '</button><div class="slrK" style="margin-top:8px">' + (v ? 'Voucher yang dihapus tetap tersimpan di LOG HAPUS.' : 'Catatan yang dibatalkan tetap terlihat, tapi tidak dihitung.') + '</div></div>';
  }
  function bukaEd(jenis, o) { if (!o) return; PESAN = ''; ED = jenis === 'edV' ? { lama: o, balik: SUB, lambung: o.lambung, nopol: o.nopol, driver: o.driver, unit: o.unit || 'WHL', liter: lt(o.liter), voucher: o.voucher, rute: o.rute, shift: o.shift || 'Shift 1', tglLapor: o.tglLapor, tglVoucher: o.tglV || o.tglLapor } : { lama: o, balik: SUB, jenis: o.jenis, liter: lt(o.liter), tgl: o.tgl, jam: o.jam || '', sumber: o.sumber, noDo: o.noDo, ket: o.ket }; SUB = jenis; gambar(); keAtas(); }
  function edKirim(hapus) {
    var e = ED, v = SUB === 'edV', n = bacaLiter(e.liter), d, u = URUT; if (SIBUK) return; PESAN = '';
    if (!hapus && (isNaN(n) || (!(n > 0) && e.jenis !== 'OPNAME'))) { PESAN = 'Jumlah liter belum benar.'; gambar(); return; }
    if (v) d = hapus ? { baris: e.lama.baris, voucher: e.lama.voucher } : { baris: e.lama.baris, voucherLama: e.lama.voucher, lambung: atas(e.lambung), nopol: atas(e.nopol), driver: atas(e.driver), unit: atas(e.unit), liter: n, voucher: atas(e.voucher), rute: atas(e.rute), shift: e.shift, tglLapor: e.tglLapor, tglVoucher: e.tglVoucher };
    else d = hapus ? { id: e.lama.id } : { id: e.lama.id, jenis: e.jenis, liter: n, tgl: e.tgl, jam: e.jam, sumber: atas(e.sumber), noDo: atas(e.noDo), ket: atas(e.ket) };
    if (v) d.hariLapor = AW && (AW.listTgl || AW.hariLapor) || jamTambang().lapor;
    SIBUK = 'ed'; gambar();
    minta(v ? (hapus ? 'keluarHapus' : 'keluarUbah') : (hapus ? 'masukBatal' : 'masukUbah'), d, 90000).then(function (r) {
      if (u !== URUT) return; SIBUK = ''; SUB = e.balik; ED = null; if (v) pakaiHari(r); else { if (r.stok && !r.stok.error) STOK = { s: r.stok, lama: false }; SM = null; PR = null; }
      roti(v ? (hapus ? 'Voucher dihapus.' : 'Voucher diperbarui.') : (hapus ? 'Catatan dibatalkan.' : 'Catatan diperbarui.')); segarkan();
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
    if (f === 's.bln') { ST.bln = t.value; ST.tgl = ''; ST.rinciN = 0; VS.hari = ''; VS.n = 0; gambar(); } else if (f === 's.tgl') { ST.tgl = t.value; gambar(); } else if (f === 'l.bln') { LP.bln = t.value; gambar(); }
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
    if (a === 'tab') { if (SIBUK === 'simpan') return; TAB = v; PESAN = ''; SUKSES = null; segarkan(); if (v === 'stok') minta('stok').then(function (r) { STOK = { s: r, lama: false }; gambar(); }, function () { /* */ }); keAtas(); return; }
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
    if (a === 'hari') { muatHari(v); return; }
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
    if (a === 'edV' || a === 'edM') { x = v.split(':'); var asal = x[0], id = x.slice(1).join(':'), L = a === 'edV' ? (asal === 'k' ? AW.hariIniList : asal === 'c' ? CR.list : HR.d.voucher) : (asal === 'm' ? MA.terakhir : asal === 's' ? SM.masuk : HR.d.masuk); bukaEd(a, (L || []).filter(function (o) { return String(a === 'edV' ? o.baris : o.id) === id; })[0]); return; }
    if (a === 'eShift') { ED.shift = v; gambar(); return; } if (a === 'eJenis') { ED.jenis = v; gambar(); return; }
    if (a === 'edSimpan') { edKirim(false); return; } if (a === 'edHapus') { if (!SIBUK && yakin('edHapus')) edKirim(true); }
  }
  function kembali() {
    if (!lapisEl) return false; if (SIBUK === 'ed') return true; PESAN = '';
    if (SUB === 'edV' || SUB === 'edM') { SUB = ED.balik; ED = null; gambar(); return true; }
    if (SUB) { SUB = ''; HR = null; segarkan(); return true; }
    return tutup();
  }
  function tutup() { if (!lapisEl) return false; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); return true; }
  function buka(ctx) {
    CTX = ctx || CTX; if (!boleh()) { roti('Stok Solar khusus fuelman dan pimpinan.'); return; } cekSiapa();
    if (!lapisEl || !document.body.contains(lapisEl)) { gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis slrLapis'; document.body.appendChild(lapisEl); var el = lapisEl; requestAnimationFrame(function () { el.classList.add('tampil'); }); lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('focusout', lepas); lapisEl.addEventListener('keydown', tekan); }
    SUB = ''; SUKSES = null; PESAN = ''; gambar(); var u = URUT;
    antreBaca().then(function () { gambar(); dorong(); }); if (!AW) bacaLokal('awal|' + SIAPA).then(function (c) { if (c && !AW && u === URUT) { pakaiAwal(c, true); gambar(); } }); muatAwal(); if (TAB !== 'keluar') segarkan();
  }
  var sudahPasang = '';
  window.WHL_SOLAR = { boleh: boleh, cocok: cocok, buka: buka, kembali: kembali, tutup: tutup, dorong: dorong,
    pasang: function (c) { CTX = c || CTX; if (!boleh()) return; cekSiapa(); if (sudahPasang !== SIAPA) { sudahPasang = SIAPA; setTimeout(dorong, 4000); } }, /* kiriman tertunda jalan walau layar Solar tidak dibuka */
    lupakan: function () { var k = SIAPA; tutup(); kosongkan(); SIAPA = ''; sudahPasang = ''; if (k) toko('kv', 'readwrite', function (s) { return s.delete('awal|' + k); }).catch(function () { /* */ }); } }; /* antrean kiriman TIDAK dihapus saat keluar: dikirim saat akun yang sama masuk lagi */
})();
