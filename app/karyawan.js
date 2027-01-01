/* WHL App — DATA KARYAWAN: karyawan baru + kelengkapan data semua staf & driver (karyawan-baru-21nov, Hesti 21 Nov 2026).
 * Pak Fanza / Reza: masukkan karyawan baru (TYREMAN, MEKANIK MAINTENANCE, dst) dengan data lengkap, langsung tersambung ke semua sistem;
 * plus katalog semua orang (gaya Katalog unit): siapa LENGKAP / BELUM + isian yang kurang, tombol Lengkapi.
 * Foto KTP / SIM -> AI server (kunci Tanya AI WHL) mengisi form -> dikoreksi -> Simpan. Yang diketik manual cukup No HP & Tgl masuk.
 * HAK: menu cuma tampil untuk Fanza WHL-01001, Reza WHL-01003, Rike WHL-01010 DAN server punya pusatKbDaftar; server juga menolak orang lain.
 * Server: DASHBOARD KaryawanBaru.gs lewat api pusat:
 *   pusatKbOpsi [token] · pusatKbDaftar [token, paksa] · pusatKbDetail [token, id] · pusatKbFoto [token, id, 'ID'|'KTP'|'SIM']
 *   pusatKbUnggah [token, {jenis, mime, b64, baca}] · pusatKbSimpan [token, {mode, id, isi, foto, mini, orangBeda}] · pusatKbEkspor [token, {jenis, semua, ids, tandai}]
 * Data pribadi TIDAK disimpan di HP (cuma di memori selama layar terbuka; dibuang saat Keluar lewat lupakan()).
 * v3.47 (23 Nov, Fanza): langkah 3 = FOTO WAJAH (latar apa saja) -> dipotong + latar diputihkan di HP (idcard.js, tanpa AI)
 *   -> disimpan sebagai foto ID card (pusatKbUnggah jenis ID, server tidak berubah) -> KARTU ID CARD resmi dirakit otomatis (depan + QR belakang).
 *   Upload foto ID card jadi (cara lama) tetap ada. Foto di penampil bisa di-zoom (zoom-foto.js).
 */
/* gaya-a-d2-karyawan-15des (Sekar): daftar, rincian, kartu, ekspor, nonaktif, dan form memakai WHL_3D. Server, isi kiriman, hak, dan aturan tidak berubah. */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, W = window.WHL_3D;
  var TAMPIL = 40, DARI = null, LB = null, LAYAR = '', DALAM = 0, TINGKAT = { daftar: 0, detail: 1, ekspor: 1, kartu: 2, form: 2, nonaktif: 2 }; /* LB = lembar bawah yang terbuka */
  var IZIN = ['WHL01001', 'WHL01003', 'WHL01010', 'WHL01041', 'WHL01009', 'WHL01042']; /* hak-enam-orang-13des: + Puput, Melisa */
  var IZIN_MTB = ['WHL01001', 'WHL01003', 'WHL01009']; /* karyawan-mtb-puput-1jan: + Puput */ /* Muratara: sama dengan KB_IZIN di DASHBOARD MTB (Reza 9 Des). Kalau server ditambah, tambah juga di sini. */
  function diMtb() { var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); return !!(s && s.kode === 'MTB'); } /* adel-data-karyawan-2des */
  var NB = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var CTX = null, lapisEl = null, layar = 'daftar', D = null, OPSI = null, galat = '', memuat = false, urutan = 0;
  var F = { cari: '', jenis: 'SEMUA', divisi: '', kurang: false, status: 'AKTIF', pt: '', vendorBaru: false }; /* kimper-app-cek-3des */ /* karyawan-nonaktif-30nov: status AKTIF | NONAKTIF | SEMUA */
  var U = null, uMuat = false, uGalat = '', FOTO = {}, FORM = null, EK = null, ekMuat = false;
  var DOPSI = null, DINFO = {}; /* app-tambah-driver-29nov: opsi driver + status sinkron per driver */
  var NON = null; /* karyawan-nonaktif-30nov: form nonaktif / aktifkan lagi */

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi(); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function kunci(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function panggil(fn, args, ms) { /* form-karyawan-lengkap-13des */
    var S = sesi(), sudah = window.WHL_KFORM ? window.WHL_KFORM.sebelum(FORM, fn, args) : null, J = API.Pusat.panggil(fn, [S && S.tokenPusat].concat(args || []), ms || 45000);
    return sudah ? J.then(function (h) { sudah(h); return h; }) : J;
  }
  function tglID(t) { if (!/^\d{4}-\d{2}-\d{2}$/.test(t || '')) return t || ''; return (+t.slice(8, 10)) + ' ' + NB[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4); }
  function inisial(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }

  /* ---------- hak ---------- */
  function sayaBoleh(S) {
    var u = S && S.user; if (!u || u.peran === 'driver') return false;
    return [S.idProfil, S.idKetik, u.nrp, u.id].some(function (x) { return x && IZIN.indexOf(kunci(x)) >= 0 && (!diMtb() || IZIN_MTB.indexOf(kunci(x)) >= 0); }); /* form-karyawan-lengkap-13des */
  }
  function boleh(S) { S = S || sesi(); var X = API.Pusat; return sayaBoleh(S) && !!(X.punya && X.punya('pusatKbDaftar')); }
  /* app-tambah-driver-29nov: tombol driver hanya kalau server punya fungsinya (hak sebenarnya dicek server: KB_IZIN_DRIVER) */
  function bolehDriver() { var X = API.Pusat; return boleh() && !!(X.punya && X.punya('pusatKbDriverSimpan')) && !(DOPSI && DOPSI.saklar && DOPSI.saklar.FITUR === false); }

  /* ---------- gaya (ikut variabel tema app; pola Katalog unit) ---------- */
  function pasangGaya() {
    if (document.getElementById('kryGaya')) return;
    var st = document.createElement('style'); st.id = 'kryGaya'; /* driver-baru-mtb-22des: dulu 'kbGaya', sama dengan kasbon.js -> yang dibuka belakangan tampil tanpa gaya */
    st.textContent = [
      '.kryLapis .ksnKp .sp{flex:1}.kryLapis .ksnKp .kb.segar.putar{animation:kbPutar 1s linear infinite}@keyframes kbPutar{to{transform:rotate(360deg)}}',
      '.kbProg{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:12px 14px;margin-bottom:10px;box-shadow:var(--bayang)}',
      '.kbProg .ag{font-size:26px;font-weight:900;letter-spacing:-.4px}.kbProg small{color:var(--redup);font-weight:700;font-size:12.5px}',
      '.kbProg .bar{height:9px;border-radius:9px;background:var(--panel2);margin-top:8px;overflow:hidden}.kbProg .bar i{display:block;height:100%;background:var(--hijau);border-radius:9px}',
      '.kbProg .ket{font-size:12px;color:var(--redup);margin-top:6px;line-height:1.45}',
      '.kbProg .kbRk{font-size:12.5px;margin-top:8px;line-height:1.55}.kbProg .kbRk i{font-style:normal;font-weight:900;color:var(--tKuning)}',
      '.kbBaru{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;border-radius:14px;margin:0 0 10px;font-size:15.5px;font-weight:800}',
      '.kbCari{position:relative;margin:2px 0 8px}.kbCari input{width:100%;box-sizing:border-box;font-size:16px;min-height:46px;padding:11px 14px;border-radius:14px}',
      '.kbSeg{display:flex;gap:4px;background:var(--panel2);border-radius:999px;padding:3px;margin-bottom:8px}.kbSeg button{flex:1;font-size:13px;font-weight:800;padding:8px 6px;border-radius:999px;color:var(--redup);min-height:36px}',
      '.kbSeg button.on{background:var(--panel);color:var(--teks);box-shadow:var(--bayang)}',
      '.kbChips{display:flex;gap:6px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}.kbChips::-webkit-scrollbar{display:none}',
      '.kbChip{flex:none;font-size:12.5px;font-weight:700;padding:7px 12px;border-radius:999px;border:1px solid var(--garis);color:var(--redup);background:var(--panel);min-height:34px;white-space:nowrap}',
      '.kbChip.on{background:var(--utama);border-color:var(--utama);color:#fff}.kbChip.mrh.on{background:#dc4c4c;border-color:#dc4c4c}',
      '.kbJml{font-size:12.5px;color:var(--redup);margin:0 2px 8px}',
      '.kbGrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
      '.kbKartu{display:block;width:100%;text-align:left;padding:0;border-radius:16px;overflow:hidden;background:var(--panel);border:1px solid var(--garis);color:var(--teks);box-shadow:var(--bayang);min-width:0}',
      '.kbKartu .fo{position:relative;aspect-ratio:1/1;background:var(--panel2);display:flex;align-items:center;justify-content:center;overflow:hidden}',
      '.kbKartu .fo img{width:100%;height:100%;object-fit:cover;display:block}.kbKartu .fo .ini{font-size:34px;font-weight:900;color:var(--samar)}',
      '.kbKartu .jn{position:absolute;left:7px;top:7px;font-size:10.5px;font-weight:800;padding:3px 7px;border-radius:999px;background:rgba(21,101,192,.88);color:#fff}.kbKartu .jn.drv{background:rgba(124,58,237,.88)}',
      '.kbKartu .lc{position:absolute;right:7px;top:7px;font-size:10.5px;font-weight:800;padding:3px 7px;border-radius:999px;background:#1fae69;color:#fff}.kbKartu .lc.blm{background:#f59e0b;color:#1a1a1a}',
      '.kbKartu .br{position:absolute;left:7px;bottom:7px;font-size:10.5px;font-weight:800;padding:3px 7px;border-radius:999px;background:#dc4c4c;color:#fff}',
      '.kbKartu .mg{position:absolute;right:7px;bottom:7px;font-size:10.5px;font-weight:800;padding:3px 7px;border-radius:999px;background:#0f766e;color:#fff}.kbTag.mg{background:#0f766e;color:#fff}', /* status-magang-13des */
      '.kbKartu .bw{padding:9px 10px 10px}.kbKartu .nm{font-size:14.5px;font-weight:900;line-height:1.2;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
      '.kbKartu .id{font-size:12px;color:var(--redup);font-weight:700;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.kbKartu .kr{font-size:11.5px;color:var(--tKuning);font-weight:700;margin-top:4px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}.kbKartu .kr.ok{color:var(--tHijau)}',
      '.kbKartu .bar{height:4px;border-radius:9px;background:var(--panel2);margin-top:6px;overflow:hidden}.kbKartu .bar i{display:block;height:100%;background:var(--hijau);border-radius:9px}',
      '.kbKosong{text-align:center;color:var(--redup);padding:36px 12px;font-size:14px}',
      '.kbAtas{display:flex;gap:12px;align-items:center;margin-bottom:12px}.kbAtas .pp{width:92px;height:92px;border-radius:18px;overflow:hidden;background:var(--panel2);flex:none;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:900;color:var(--samar)}',
      '.kbAtas .pp img{width:100%;height:100%;object-fit:cover}.kbAtas h1{font-size:21px;font-weight:900;margin:0;line-height:1.15}.kbAtas .sub{font-size:13px;color:var(--redup);font-weight:700;margin-top:3px}',
      '.kbTags{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}.kbTag{font-size:11.5px;font-weight:800;padding:4px 9px;border-radius:999px;background:var(--panel2);color:var(--redup)}.kbTag.ok{background:#1fae69;color:#fff}.kbTag.blm{background:#f59e0b;color:#1a1a1a}',
      '.kbKurang{background:rgba(245,158,11,.11);border:1px solid rgba(245,158,11,.4);border-radius:14px;padding:10px 12px;font-size:13px;margin-bottom:10px;line-height:1.5}',
      '.kbH2{font-size:12px;text-transform:uppercase;letter-spacing:1.3px;color:var(--redup);margin:16px 4px 8px;font-weight:700}',
      '.kbRow{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--garis);font-size:14px}.kbRow:first-child{border-top:0}.kbRow span{color:var(--redup)}.kbRow b{text-align:right;word-break:break-word}.kbRow b.kos{color:var(--samar);font-weight:600}',
      '.kryLapis .kartu{padding:4px 16px;display:block}',
      '.kbDok{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.kbDok button{border-radius:14px;overflow:hidden;background:var(--panel2);aspect-ratio:4/3;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;color:var(--redup);border:1px dashed var(--garis);padding:0;position:relative}',
      '.kbDok button:disabled{opacity:1}.kfSek .kfL>.kbUp{margin-top:10px}.kbFs{display:flex;align-items:center;gap:12px;margin-top:10px}.kbFs>div{min-width:0;font-size:14px;line-height:1.35}.kbFs small{display:block;font-size:12.5px;color:var(--redup);margin-top:2px}.kbFs b.ok{color:var(--tHijau)}.kbFs b.mrh{color:var(--tMerah)}',
      '.kbKl{padding:10px 12px calc(12px + env(safe-area-inset-bottom));background:#0b1220;color:#fff;font-size:15px;line-height:1.4}.kbKl .br{display:grid;grid-template-columns:repeat(auto-fit,minmax(74px,1fr));gap:8px}.kbKl button,.kbKl label{display:flex;align-items:center;justify-content:center;min-height:48px;padding:4px 8px;border-radius:12px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.08);color:#fff;font:inherit;font-size:14px;font-weight:800;text-align:center;box-sizing:border-box}.kbKl .hps{background:#b91c1c;border-color:#b91c1c}.kbKl .ya{background:#1d5fc4;border-color:#1d5fc4}.kbKl button:disabled{opacity:.5}.kbKl p{margin:0 0 10px}.kbKl .glt{color:#fecaca;font-weight:700}.kbKl .br+.br{margin-top:8px}@media(max-width:359px){.kbKl .br{grid-template-columns:1fr 1fr}}',
      '.kbFk{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.kbFk button{min-height:46px;margin:0}.kbFk .hps,.kbSmp .hps{color:var(--tMerah)}.kbFs .kbBtn2{margin-top:8px;min-height:44px}.kbSmp{margin-top:10px}.kbSmp .it{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--garis)}.kbSmp .it:first-child{border-top:0}.kbSmp .it>span{flex:1;min-width:0;font-weight:800}.kbSmp small{display:block;font-weight:500;color:var(--redup)}.kbSmp .kbBtn2{flex:none;width:auto;min-height:44px;margin:0;padding:0 14px}',
      '.kbTh{flex:none;width:96px;height:72px;margin:0;padding:0;border-radius:12px;overflow:hidden;background:var(--panel);border:1px solid var(--garis);color:var(--redup);font-size:12px;font-weight:800}.kbTh:disabled{opacity:1}.kbTh img{display:block;width:100%;height:100%;object-fit:cover}.kbGanti{margin-top:10px}.kbGanti summary{display:flex;align-items:center;justify-content:center;list-style:none;cursor:pointer}.kbGanti summary::-webkit-details-marker{display:none}.kbUp .kbTh+.st,.kbUp .kbGanti+.kbTh{margin-top:10px}', /* fix-foto-kk-14des */
      '.kbDok button img{width:100%;height:100%;object-fit:cover}.kbDok button i{position:absolute;left:6px;bottom:6px;font-style:normal;font-size:10.5px;padding:2px 7px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff}',
      '.kbAksi{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}.kbAksi button{min-height:50px;margin:0;font-size:15px;border-radius:14px}',
      '.kbBtn2{border-radius:14px;font-weight:800;font-size:14px;background:var(--panel2);color:var(--teks);border:1px solid var(--garis);min-height:46px;padding:0 12px}',
      /* form */
      '.kbF label{display:block;font-size:12.5px;font-weight:800;color:var(--redup);margin:11px 0 5px}.kbF .isian{width:100%;box-sizing:border-box;min-height:46px;font-size:16px}',
      '.kbF .kapital{text-transform:uppercase}.kbF .ai{font-size:10.5px;font-weight:800;color:#fff;background:#7c3aed;border-radius:999px;padding:1px 7px;margin-left:6px;vertical-align:1px}',
      '.kbF .wajib{color:#dc4c4c}.kbF .dua{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.kbUp{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:12px;margin-bottom:10px}.kbUp h3{margin:0 0 3px;font-size:15.5px;font-weight:900}.kbUp .kc{font-size:12.5px;color:var(--redup);line-height:1.45}',
      '.kbUp .tb{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:9px}.kbUp .tb label{display:flex;align-items:center;justify-content:center;margin:0;min-height:46px}',
      '.kbUp .prev{margin-top:9px;border-radius:12px;overflow:hidden;background:var(--panel2);position:relative}.kbUp .prev img{display:block;width:100%;max-height:200px;object-fit:contain}',
      '.kbUp .st{font-size:12.5px;font-weight:700;margin-top:7px}.kbUp .st.ok{color:var(--tHijau)}.kbUp .st.blm{color:var(--tKuning)}.kbUp .st.mrh{color:var(--tMerah)}',
      '.kbIdBaru{background:var(--tint);border-radius:14px;padding:10px 12px;font-size:13.5px;margin-bottom:10px}.kbIdBaru b{font-size:17px}',
      '.kbGalat{background:rgba(220,76,76,.10);border:1px solid rgba(220,76,76,.35);border-radius:14px;padding:10px 12px;font-size:13.5px;margin-top:10px;line-height:1.45}',
      '.kbCent{display:flex;gap:9px;align-items:center;font-size:14px;font-weight:700;margin-top:12px}.kbCent input{width:22px;height:22px}',
      '.kbSimpan{position:sticky;bottom:0;padding:10px 0 calc(8px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(0,0,0,0),var(--bg) 30%)}',
      /* ID card */
      '.kbIdc{width:240px;aspect-ratio:54/85.6;margin:6px auto 12px;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 6px 24px rgba(0,0,0,.25);display:flex;flex-direction:column;align-items:center;font-family:Arial,sans-serif;color:#0b1a33}',
      '.kbIdc .ka{width:100%;background:#0b1a33;color:#fff;text-align:center;padding:10px 0 7px;font-weight:900;letter-spacing:.3px;font-size:11.5px;border-bottom:4px solid #f5b400}.kbIdc .ka small{display:block;font-size:6.5px;letter-spacing:1.6px;font-weight:800;color:#f5c24a;margin-top:2px}',
      '.kbIdc .kbPita{width:100%;background:#0d4fa8;color:#fff;text-align:center;font-size:7.5px;font-weight:800;letter-spacing:1.6px;padding:4px 0}',
      '.kbIdc .fo{width:50%;aspect-ratio:376/466;margin-top:9px;border:3px solid #0b1a33;outline:4px solid #f5b400;border-radius:2px;overflow:hidden;background:#fff;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:900;color:#94a3b8}',
      '.kbIdc .fo img{width:100%;height:100%;object-fit:cover}.kbIdc .nm{font-weight:900;font-size:13px;margin-top:9px;text-align:center;padding:0 8px;line-height:1.15}',
      '.kbIdc .jb{background:#f5b400;border-radius:99px;padding:3px 12px;font-weight:900;font-size:9.5px;letter-spacing:.8px;margin-top:5px}.kbIdc .nk{font-size:7.5px;letter-spacing:1.4px;color:#64748b;font-weight:800;margin-top:7px}.kbIdc .id{font-family:Consolas,monospace;font-weight:900;font-size:16px}',
      '.kbTsv{width:100%;box-sizing:border-box;min-height:120px;font-family:Consolas,monospace;font-size:12px}',
      '.kbLihat{position:fixed;inset:0;z-index:10;background:#000;display:flex;flex-direction:column}.kbLihat .ats{display:flex;align-items:center;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;color:#fff}.kbLihat .ats b{flex:1}',
      '.kbAtur{position:fixed;inset:0;z-index:11;background:#0b0f16;color:#fff;display:flex;flex-direction:column}.kbAtur .ats{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 12px 6px}.kbAtur .ats b{flex:1;font-size:16px}.kbAtur .ats button{color:#fff;font-size:24px;min-width:44px;min-height:44px}',
      '.kbAtur .isi{flex:1;overflow:auto;padding:4px 16px calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:10px}.kbAtur .bk{width:min(70vw,290px);flex:none;margin-top:10px;border:5px solid #0b1a33;outline:7px solid #f5b400;background:#fff}.kbAtur .bk canvas{display:block;width:100%;height:auto;touch-action:none}',
      '.kbAtur .tip{font-size:12.5px;color:#cbd5e1;text-align:center;max-width:380px;line-height:1.45}.kbAtur .tbl{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.kbAtur .tbl button{min-width:52px;min-height:44px;border-radius:12px;background:rgba(255,255,255,.14);color:#fff;font-weight:900;font-size:17px;padding:0 14px}',
      '.kbAtur .kbCent{color:#fff;margin-top:2px}.kbAtur .tUtama{width:100%;max-width:380px;min-height:52px;margin:4px 0 0}',
      '.kbKartuMini{margin-top:9px;text-align:center}.kbKartuMini img{width:150px;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.25)}.kbIdJadi{display:block;margin:10px 0 0;font-size:12px;color:var(--redup);text-align:center;font-weight:600}.kbIdJadi u{color:var(--utama);font-weight:800}',
      '.kbKartuJadi{display:grid;grid-template-columns:1fr 1fr;gap:10px;max-width:520px;margin:4px auto}.kbKartuJadi img{width:100%;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.25)}.kbKartuJadi .kbKosong{grid-column:1/-1}',
      '.kbLihat .ats button{color:#fff;font-size:26px;min-width:44px;min-height:44px}.kbLihat .tg{flex:1;min-height:0;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center}.kbLihat .tg img{max-width:100%;max-height:100%;object-fit:contain}'
      /* app-tambah-driver-29nov */
      , '.kbDuaBaru{display:grid;grid-template-columns:1fr 1fr;gap:8px}.kbDuaBaru .kbBaru{margin-bottom:10px;font-size:15px}.kbDrvBaru{background:#7c3aed!important;border-color:#7c3aed!important;color:#fff!important}'
      , '.kbBelum{border-color:rgba(220,76,76,.45);background:rgba(220,76,76,.09)}.kbBelum .bs{display:flex;gap:8px;align-items:center;justify-content:space-between;border-top:1px solid var(--garis);padding-top:8px;margin-top:8px}.kbBelum .bs span{min-width:0;font-weight:800;font-size:13px}.kbBelum .bs small{display:block;font-weight:600;color:var(--redup);font-size:11.5px;line-height:1.35}.kbBelum .bs button{flex:none;min-height:40px}'
      , '.kbSink{border-radius:14px;padding:10px 12px;font-size:13px;margin-bottom:10px;line-height:1.45;border:1px solid var(--garis);background:var(--panel)}.kbSink.ok{border-color:rgba(31,174,105,.45)}.kbSink.blm{border-color:rgba(220,76,76,.45);background:rgba(220,76,76,.09)}.kbSink small{display:block;color:var(--redup);font-size:11.5px;margin-top:3px}.kbSink button{width:100%;margin-top:8px}'
      /* karyawan-nonaktif-30nov */
      , '.kbKartu.kbNon{filter:grayscale(1);opacity:.6}.kbKartu .lc.non{background:#6b7280;color:#fff}.kbNonBan{background:rgba(107,114,128,.14);border:1px solid rgba(107,114,128,.45);border-radius:14px;padding:10px 12px;margin-bottom:10px;font-size:13.5px;line-height:1.45}.kbNonBan small{display:block;color:var(--redup);margin-top:3px;font-size:12px}'
      , '.kbBtnMrh{background:#dc4c4c;color:#fff;border:0;border-radius:14px;font-weight:800;font-size:15px;min-height:50px;width:100%}.kbBtnMrh:disabled{opacity:.6}.kbAlasan{display:flex;flex-wrap:wrap;gap:6px}.kbAlasan .kbChip{min-height:40px}.kbYakin{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:12px 14px;font-size:14px;line-height:1.5}.kbYakin ul{margin:8px 0 0 18px;padding:0}.kbYakin li{margin:3px 0}.kbDua2{display:grid;grid-template-columns:1fr 1.4fr;gap:8px;margin-top:12px}'
      /* gaya-a-d2-karyawan-15des */
      , '.kryLapis.w3-layar{--panel:var(--w3-kr);--panel2:var(--w3-bg);--teks:var(--w3-tk);--redup:var(--w3-rd);--samar:var(--w3-rd);--garis:var(--w3-gr);--utama:var(--w3-tt);--bg:var(--w3-bg);--bayang:var(--w3-timbul)}.kryLapis.w3-layar .isian{border:1.5px solid var(--w3-tp);border-radius:16px;background:var(--w3-kr);color:var(--w3-tk);min-height:52px;padding:12px 15px;font-size:16px;font-weight:600;font-family:inherit;box-shadow:0 2px 3px rgba(10,30,70,.1) inset;box-sizing:border-box;max-width:100%}.kryLapis.w3-layar .isian:focus{outline:3px solid var(--w3-tt);outline-offset:1px}.kryLapis.w3-layar .tUtama{display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;padding:8px 16px;border-radius:18px;font-weight:800;font-size:15.5px;text-align:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.kryLapis.w3-layar .tUtama:active{transform:translateY(3px)}.kryLapis.w3-layar .tUtama:disabled{opacity:.6}.kryLapis.w3-layar .tKecil{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 14px;border-radius:14px;font-weight:800;font-size:13.5px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kryLapis.w3-layar .tKecil:active{transform:translateY(2px)}.kryLapis.w3-layar .kartu{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:16px 18px;margin:0 0 14px;display:block}.kryLapis.w3-layar .segar.putar .w3-ik{animation:kbPutar 1s linear infinite}.kryLapis.w3-layar .w3-isi.kbFm{padding-bottom:0}.kbAlat{display:flex;gap:10px;margin:0 0 12px}.kbAlat .kbCari{flex:1;min-width:0;margin:0}.kbCari>.w3-ik{position:absolute;left:15px;top:15px;color:var(--w3-rd);pointer-events:none}.kryLapis.w3-layar .kbCari input{padding-left:46px;border-radius:18px}.kryLapis.w3-layar .kbSar{flex:none;position:relative;width:54px;height:52px;display:grid;place-items:center;border-radius:18px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kryLapis.w3-layar .kbSar.on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.kbSar em{position:absolute;right:-5px;top:-6px;min-width:22px;height:22px;box-sizing:border-box;border-radius:99px;background:#c9252f;color:#fff;font-size:12px;font-style:normal;text-align:center;font-weight:800;line-height:22px}.kbNonB .w3-foto{filter:grayscale(1)}.kbNonB .w3-kartu{opacity:.82}.kbOrg .w3-foto{width:54px;height:54px;font-size:21px}.kbOrg .w3-kartu{padding:13px 14px;margin:0}.kbOrg .w3-meter{margin-top:11px}.kbOrg .kbKr{display:block;margin-top:8px;font-size:12.5px;line-height:1.4;color:var(--w3-rd)}.kbOrg .kbKr b{color:var(--w3-tk);font-weight:700}.kryLapis.w3-layar .kbJml{color:var(--w3-rd);font-size:13px;margin:0 4px 10px}.kryLapis.w3-layar .kbH2{display:flex;align-items:center;gap:9px;margin:22px 4px 10px;font-size:15.5px;font-weight:800;letter-spacing:-.1px;text-transform:none;color:var(--w3-tk)}.kryLapis.w3-layar .kartu>.kbH2{margin:0 0 6px}.kbH2 .kbIk{flex:none;width:34px;height:34px;border-radius:12px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 3px 0 var(--w3-u3)}.kbH2 .kbIk .w3-ik{width:19px;height:19px}.kryLapis.w3-layar .kbRow{padding:11px 0;font-size:14.5px;border-top:1px solid var(--w3-gr)}.kryLapis.w3-layar .kbRow:first-child,.kryLapis.w3-layar .kbH2+.kbRow{border-top:0}.kryLapis.w3-layar .kbRow b{font-weight:700;color:var(--w3-tk)}.kryLapis.w3-layar .kbRow b.kos{color:var(--w3-rd);font-weight:500;font-style:italic}.kbLkp{display:flex;align-items:center;gap:16px}.kbLkp>div:last-child{flex:1;min-width:0}.kbLkp>div>b{font-size:16px}.kryLapis.w3-layar .kbLkp p{font-size:13.5px;line-height:1.5;color:var(--w3-rd);margin-top:4px}.kbSiapa .kbTags{justify-content:center;margin-top:10px}.kbSiapa .w3-foto.besar{width:104px;height:104px;font-size:42px;box-shadow:0 14px 22px -8px rgba(0,10,35,.6)}.kryLapis.w3-layar .kbDok{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.kryLapis.w3-layar .kbDok button{border:0;border-radius:18px;padding:0 4px 24px;text-align:center;font-size:12px;line-height:1.3;color:var(--w3-rd);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kryLapis.w3-layar .kbDok button:has(img){padding:0}.kryLapis.w3-layar .kbDok button.ks{box-shadow:none;background:none;outline:2px dashed var(--w3-tp);outline-offset:-2px}.kryLapis.w3-layar .kbDok button i{left:0;right:0;bottom:0;border-radius:0;font-size:12px;font-weight:700;padding:5px 4px;background:linear-gradient(180deg,rgba(6,18,44,.72),rgba(6,18,44,.9));color:#fff}.kryLapis.w3-layar .kbDok button.ks i{background:none;color:var(--w3-tk)}.kryLapis.w3-layar .kbBtn2{display:flex;align-items:center;justify-content:center;gap:7px;min-height:48px;padding:6px 12px;border:0;border-radius:16px;font-size:14px;font-weight:800;text-align:center;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kryLapis.w3-layar .kbBtn2:active{transform:translateY(2px)}.kryLapis.w3-layar .kbBtn2:disabled{opacity:.6}.kryLapis.w3-layar .kbBtn2 .w3-ik{width:20px;height:20px}.kryLapis.w3-layar .kbBtn2.hps{color:var(--tMerah)}.kryLapis.w3-layar .kbBtnMrh{display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;border-radius:18px;font-weight:800;font-size:15.5px;text-align:center;color:#fff;background:linear-gradient(180deg,#c9302c,#a31515);box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 4px 0 #650b0b}.kryLapis.w3-layar .kbUp{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:18px;margin-bottom:14px}.kryLapis.w3-layar .kbUp h3{font-size:16.5px;font-weight:800}.kryLapis.w3-layar .kbUp .kc{font-size:13.5px;line-height:1.5}.kryLapis.w3-layar .kbUp .st{font-size:13px}.kryLapis.w3-layar .kbTh{width:104px;height:80px;border:0;border-radius:16px;display:grid;place-items:center;text-align:center;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kryLapis.w3-layar .kbTh img{border-radius:16px}.kryLapis.w3-layar :is(.kbKurang,.kbSink,.kbNonBan,.kbIdBaru,.kbGalat){border:0;border-radius:20px;padding:14px 16px;margin:0 0 14px;font-size:14px;line-height:1.5;box-shadow:0 6px 14px -8px rgba(10,35,85,.3)}.kryLapis.w3-layar .kbKurang{background:#fff0cc;color:#5c3600}.kryLapis.w3-layar .kbGalat,.kryLapis.w3-layar .kbBelum,.kryLapis.w3-layar .kbSink.blm{background:#ffdede;color:#7c1010}.kryLapis.w3-layar .kbSink.ok{background:#d5f5e2;color:#05512a}.kryLapis.w3-layar .kbNonBan{background:var(--w3-gr);color:var(--w3-tk)}.kryLapis.w3-layar .kbIdBaru{background:#dfeaff;color:#12305f}html[data-site="MTB"] .kryLapis.w3-layar .kbIdBaru{background:#ffe6e2;color:#5f1512}.kryLapis.w3-layar :is(.kbSink,.kbBelum,.kbNonBan) small{color:inherit;opacity:.85;font-size:12.5px}.kryLapis.w3-layar .kbIdBaru b{font-size:inherit}.kryLapis.w3-layar .kbBelum .bs{border-top:1px solid rgba(124,16,16,.2)}.kryLapis.w3-layar .kbYakin{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:18px;margin-bottom:14px}.kbYakin li{margin:6px 0}.kryLapis.w3-layar .kbF label{font-size:14px;font-weight:700;color:var(--w3-tk);margin:14px 2px 6px}.kryLapis.w3-layar .kbF .isian{min-height:52px}.kryLapis.w3-layar .kbF .tb label,.kryLapis.w3-layar .kbF label.kbBtn2{margin:0}.kryLapis.w3-layar .kbF .ai{background:#6d3fd1;font-size:11.5px}.kryLapis.w3-layar .kbF .wajib{color:var(--tMerah)}.kryLapis.w3-layar .kbCent{min-height:44px;margin:6px 0 0;font-size:14.5px;font-weight:600}.kbCent input{flex:none;accent-color:var(--w3-u1)}.kryLapis.w3-layar .kbSimpan{margin:0 -14px;padding:16px 14px calc(16px + env(safe-area-inset-bottom));background:linear-gradient(180deg,transparent,var(--w3-bg) 36%);z-index:3}.kryLapis.w3-layar .kbSimpan button{min-height:58px!important;border-radius:19px;font-size:16px}.kryLapis.w3-layar .kbAlasan{display:grid;grid-template-columns:1fr 1fr;gap:10px}.kryLapis.w3-layar .kbAlasan .kbChip{min-height:54px;border:0;border-radius:18px;font-size:14px;text-align:center;white-space:normal;padding:6px 10px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kryLapis.w3-layar .kbAlasan .kbChip.on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.kryLapis.w3-layar .kbDua2{display:grid;grid-template-columns:1fr 1.4fr;gap:10px}.kryLapis.w3-layar .kbDua2 button{min-height:56px!important}.kryLapis.w3-layar .kbKartuJadi{gap:14px;margin:6px auto 4px}.kryLapis.w3-layar .kbKartuJadi img{border-radius:14px;box-shadow:0 5px 0 var(--w3-tebal),0 22px 26px -10px rgba(8,28,70,.55);cursor:zoom-in}.kryLapis.w3-layar .kbKartuMini img{width:168px;border-radius:12px;box-shadow:0 4px 0 var(--w3-tebal),0 18px 22px -8px rgba(8,28,70,.5)}.kryLapis.w3-layar .kbKosong{color:var(--w3-rd)}.kryLapis.w3-layar .kbIdJadi{font-size:13px;min-height:44px;display:grid;place-items:center;align-content:center}.kryLapis.w3-layar .kbLihat .ats button,.kryLapis.w3-layar .kbAtur .ats button{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;color:#fff;background:rgba(255,255,255,.16)}.kryLapis.w3-layar .kbKl{background:linear-gradient(180deg,#16233d,#0a1222);border-radius:24px 24px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}.kryLapis.w3-layar .kbKl p{margin:0 0 10px}.kryLapis.w3-layar .kbKl .br+.br{margin-top:10px}.kryLapis.w3-layar .kbKl .br button,.kryLapis.w3-layar .kbKl .br label{gap:6px;min-height:52px;padding:4px 8px;border:0;border-radius:16px;font-weight:800;font-size:13.5px;color:#fff;text-align:center;background:linear-gradient(180deg,#33466d,#22314f);box-shadow:0 1px 0 rgba(255,255,255,.25) inset,0 4px 0 #0a1222}.kryLapis.w3-layar .kbKl .br .w3-ik{width:19px;height:19px}.kryLapis.w3-layar .kbKl .br .hps{background:linear-gradient(180deg,#c9302c,#a31515);box-shadow:0 1px 0 rgba(255,255,255,.35) inset,0 4px 0 #650b0b}.kryLapis.w3-layar .kbKl .br .ya{background:linear-gradient(180deg,#1c9c58,#0b7038);box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 4px 0 #064a24}.kryLapis.w3-layar .kbAtur .tbl button{display:grid;place-items:center;border-radius:16px;min-height:50px;min-width:58px;color:#fff;font-weight:800;font-size:17px;padding:0 16px;background:linear-gradient(180deg,#33466d,#22314f);box-shadow:0 1px 0 rgba(255,255,255,.25) inset,0 4px 0 #0a1222}.kryLapis.w3-layar .kbAtur .kbCent{color:#fff}.kbLbr h4{margin:20px 2px 10px;font-size:14px;font-weight:700;color:var(--w3-rd)}.kbLbr .kbCps{display:flex;flex-wrap:wrap;gap:9px}.kbLbr .kbCps button{min-height:46px;padding:4px 15px;border:0;border-radius:99px;font-family:inherit;font-size:14px;font-weight:700;line-height:1.2;display:inline-flex;align-items:center;gap:7px;cursor:pointer;white-space:normal;text-align:left;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kbLbr .kbCps button.on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.kbLbr .kbCps .w3-ik{width:19px;height:19px}.kbLbr .kbCps em{font-style:normal;font-size:12.5px;opacity:.75}.kbLbr .kbBtn2{display:flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:18px;min-height:54px;font-family:inherit;font-weight:800;font-size:14.5px;cursor:pointer;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kbLbr .w3-meterK{margin-top:14px}.kbLbr .w3-duaB button{cursor:pointer;border:0;font-family:inherit}@media (min-width:900px){.kryLapis.w3-layar .kbDok{grid-template-columns:repeat(6,minmax(0,1fr))}.kbDua3{columns:2;column-gap:16px}.kbDua3>*{break-inside:avoid}.kryLapis.w3-layar .kbF{max-width:760px;margin:0 auto}}@media (max-width:340px){.kryLapis.w3-layar .kbDok{grid-template-columns:1fr 1fr}.kbLkp{gap:12px}.kryLapis.w3-layar .kbLkp .w3-cincin{margin:0 -4px}}'
    ].join('').replace(/\.kb(Kartu|Atas)(?![A-Za-z])/g, '.kryLapis .kb$1').replace(/\.kbSeg(?![A-Za-z])/g, '.kbmLapis .kbSeg'); /* driver-baru-mtb-22des: 3 nama kelas ini juga dipakai Kasbon, jadi dibatasi ke layar Data karyawan */
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  var LIHAT = null, ATUR = null, KARTU = {};
  function lapis(tab) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      pasangGaya(); LAYAR = ''; DALAM = 0;
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis kryLapis w3-layar'; /* 23 Nov: dulu kbLapis = kelas Kasbon -> hub.js menempel tab Gaji/Kasbon/Dokumen */ document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('focusout', kapitalkan, true);
    }
    var gulir = lapisEl.querySelector('.w3-gulir'), y = gulir ? gulir.scrollTop : 0, a = LAYAR ? TINGKAT[layar] - TINGKAT[LAYAR] : 0, pindah = !!LAYAR && LAYAR !== layar, arah = a > 0 ? 'maju' : a < 0 && (layar === 'daftar' ? DALAM > 0 : DALAM > 1) ? 'mundur' : '';
    LAYAR = layar; if (pindah) tutupLb();
    var gambar = function () {
      lapisEl.innerHTML = isiLayar() + (LIHAT ? '<div class="kbLihat" data-l="tutupLihat"><div class="ats"><b>' + esc(LIHAT.judul) + '</b><button type="button" data-l="tutupLihat" aria-label="Tutup">' + W.ikon('silang') + '</button></div><div class="tg"><img src="' + LIHAT.src + '" alt=""></div>' + htmlKelola() + '</div>' : '') + htmlAtur();
    };
    if (tab === 1 || tab === -1) W.pindahTab(lapisEl, gambar, tab);
    else if (arah) { DALAM += arah === 'maju' ? 1 : -1; W.ganti(lapisEl, gambar, { arah: arah, dari: DARI }); }
    else gambar();
    DARI = null; var g2 = lapisEl.querySelector('.w3-gulir'); if (g2 && !pindah) g2.scrollTop = y;
    W.paralaks(lapisEl); segarLb();
    if (LIHAT && window.WHL_ZOOM) WHL_ZOOM.pasang(lapisEl.querySelector('.kbLihat .tg'), LIHAT.src); /* v3.47 foto bisa di-zoom */
    if (layar === 'form' && FORM && window.WHL_KFORM) window.WHL_KFORM.susun(lapisEl, FORM, KF); /* form-karyawan-lengkap-13des */
    if (ATUR) pasangAtur(); if (layar === 'form') kartuForm(); if (layar === 'kartu') buatKartu();
  }
  function tempat() { return diMtb() ? 'SITE MURATARA' : 'SITE SERVO'; }
  function orangU() { return U && D && D.orang ? D.orang.filter(function (p) { return p.id === U.id; })[0] : null; }
  function kepalaOrang(nama, id, src, lencanaHtml) { return '<div class="w3-siapa kbSiapa">' + W.foto(nama, { besar: 1, src: src }) + '<b>' + esc(nama) + '</b><small>' + esc(id) + '</small>' + (lencanaHtml ? '<div class="kbTags">' + lencanaHtml + '</div>' : '') + '</div>'; }
  function isiLayar() {
    var kb = 'data-l="kembali"', isi = function (kepala, badan, naik, bawah) { return '<div class="w3-gulir">' + kepala + '<main class="w3-isi' + (naik ? ' ' + naik : '') + '">' + badan + '</main></div>' + (bawah || ''); };
    if (layar === 'daftar') return layarDaftar(kb, isi);
    if (layar === 'detail') return layarDetail(kb, isi);
    var nm = U ? U.o.nama || U.namaSistem : '', ket = function (t) { return '<div class="w3-untuk">' + t + '</div>'; };
    if (layar === 'form') { var baru = !FORM || FORM.mode === 'baru' || FORM.sub === 'baru'; return isi(W.kepala({ judul: FORM && FORM.mode === 'driver' ? (baru ? 'Driver baru' : 'Ubah data driver') : baru ? 'Karyawan baru' : 'Lengkapi data', kecil: tempat(), kembali: kb, pendek: 1, isiHtml: !baru && FORM ? ket('untuk <b>' + esc(FORM.isi.nama || nm) + '</b>, ' + esc(FORM.id)) : '' }), isiForm(), 'kbFm'); }
    if (layar === 'kartu') return isi(W.kepala({ judul: 'ID card', kecil: 'Pratinjau', kembali: kb, pendek: 1, isiHtml: ket('<b>' + esc(nm) + '</b>, ' + esc(U ? U.id : '')) }), isiKartu(), '', W.bawah([{ t: (U && fotoSrc(U.id, 'ID') ? 'Ganti foto wajah' : 'Ambil foto wajah'), attr: 'data-l="lengkapi"', jenis: diMtb() && U && fotoSrc(U.id, 'ID') ? 'kedua' : '' }].concat(diMtb() && U && fotoSrc(U.id, 'ID') && window.WHL_IDCETAK && window.WHL_IDCETAK.boleh() ? [{ t: 'Cetak PDF', attr: 'data-l="cetakSatu"' }] : [])) /* driver-baru-mtb-22des */);
    if (layar === 'nonaktif') return isi(W.kepala({ judul: NON && NON.aksi === 'aktif' ? 'Aktifkan lagi' : 'Nonaktifkan', kecil: 'Data karyawan', kembali: kb, isiHtml: kepalaOrang(nm, U ? U.id + (U.kartu ? ' · kartu ' + U.kartu : '') + ' · ' + U.jenis : '', U ? fotoSrc(U.id, 'ID') : '', '') + W.langkah(NON ? NON.langkah - 1 : 0, [NON && NON.aksi === 'aktif' ? 'Keterangan' : 'Alasan', 'Periksa']) }), isiNonaktif(), 'w3-naik kbFm');
    return isi(W.kepala({ judul: EK && EK.jenis === 'kimper' ? 'Baris DATA KIMPER' : 'Paket ID card', kecil: 'Data karyawan', kembali: kb, pendek: 1 }), isiEkspor(), '');
  }
  /* ---- lembar bawah: saringan, yang paling banyak kosong, cetak & ekspor ---- */
  function tutupLb() { if (LB) { var l = LB; LB = null; l.h.tutup(); } }
  function bukaLb(j) { tutupLb(); var l = { j: j }; l.h = W.lembar(isiLb(j), { tutup: function () { if (LB === l) LB = null; } }); LB = l; l.h.el.addEventListener('click', klikLb); }
  function segarLb() { if (LB) { var e = LB.h.el.querySelector('.w3-lembar'), y = e.scrollTop; e.innerHTML = isiLb(LB.j); e.scrollTop = y; } }
  function klikLb(ev) {
    var b = ev.target.closest('[data-l],[data-kbeks],[data-kbm]'); if (!b) return; var a = b.getAttribute('data-l') || '';
    if (a === 'tutupLb') { tutupLb(); return; }
    if (!/^(status|pt|divisi|kurang|vendorBaru|bersih)/.test(a)) tutupLb(); /* saringan: lembar tetap terbuka */
    if (a) klik(ev);
  }
  function tanpaEmoji(h) { return [['📄', 'kertas'], ['📊', 'grafik'], ['📗', 'grafik'], ['📥', 'unduh'], ['🪪', 'kartuN'], ['🖨️', 'cetak'], ['📋', 'kertas'], ['🏦', 'uang'], ['💳', 'uang'], ['🏢', 'pabrik']].reduce(function (t, x) { return t.split(x[0] + ' ').join(W.ikon(x[1])); }, h || ''); }
  function isiLb(j) {
    var Rg = (D && D.ringkas) || {}, nC = D ? D.orang.filter(cocok).length : 0, tutupB = '<div class="w3-duaB"><button type="button" class="w3-kedua" data-l="tutupLb">Tutup</button></div>', cp = function (attr, t, n, on) { return '<button type="button" class="' + (on ? 'on' : '') + '" aria-pressed="' + !!on + '" data-l="' + esc(attr) + '">' + esc(t) + (n != null ? ' <em>' + n + '</em>' : '') + '</button>'; };
    if (j === 'kosong') return '<div class="kbLbr"><h3>Yang paling banyak belum ada</h3><p>Dihitung dari ' + (Rg.total || 0) + ' orang di daftar. BPJS dan KK tidak wajib untuk driver.</p>' + ringkasKurang() + tutupB + '</div>';
    if (j === 'alat') {
      var rek = window.WHL_REKDRV ? window.WHL_REKDRV.tombol(CTX) : '';
      return '<div class="kbLbr"><h3>Cetak dan ekspor</h3><h4>ID card</h4><div class="kbCps">' + (window.WHL_IDCETAK && window.WHL_IDCETAK.boleh() ? '<button type="button" class="on" data-l="cetakId">' + W.ikon('cetak') + 'Cetak ID card</button>' : '') /* app-cetak-idcard-27nov */ + '<button type="button" data-l="ekspor:idcard">' + W.ikon('kartuN') + 'Paket ID card</button></div>'
        + '<h4>Berkas</h4><div class="kbCps"><button type="button" data-l="ekspor:kimper">' + W.ikon('kertas') + 'Baris DATA KIMPER</button>' + tanpaEmoji((window.WHL_KBEKS ? window.WHL_KBEKS.tombol() : '') + (window.WHL_KBMASTER ? window.WHL_KBMASTER.tombol() : '')) /* master-karyawan-3des */ /* karyawan-ekspor-2des */ + '</div>'
        + (window.WHL_KBMASTER && window.WHL_KBMASTER.tombolFormulir ? '<div style="margin-top:12px">' + tanpaEmoji(window.WHL_KBMASTER.tombolFormulir()) + '</div>' : '') /* ekspor-formulir-13des */
        + (rek ? '<h4>Rekening dan vendor</h4><div class="kbCps">' + tanpaEmoji(rek) + '</div>' : '') /* rekening-vendor-otomatis-12des */ + tutupB + '</div>';
    }
    var div = Object.keys(Rg.divisi || {}).sort();
    return '<div class="kbLbr"><h3>Saring daftar</h3>' + (Rg.nonaktif == null ? '' : '<h4>Status</h4><div class="kbCps">' + [['AKTIF', 'Aktif', Rg.total], ['NONAKTIF', 'Nonaktif', Rg.nonaktif], ['SEMUA', 'Semua', Rg.total + Rg.nonaktif]].map(function (x) { return cp('status:' + x[0], x[1], x[2], F.status === x[0]); }).join('') + '</div>') /* karyawan-nonaktif-30nov */
      + '<h4>Kelengkapan</h4><div class="kbCps">' + cp('kurang', 'Belum lengkap saja', Rg.total - Rg.lengkap, F.kurang) + '</div>' + kvdChipPt(Rg, cp) /* kimper-app-cek-3des */
      + '<h4>Divisi</h4><div class="kbCps">' + cp('divisi:', 'Semua divisi', null, !F.divisi) + div.map(function (d) { return cp('divisi:' + d, d, Rg.divisi[d], F.divisi === d); }).join('') + '</div>'
      + '<div class="w3-duaB">' + (nSaring() ? '<button type="button" class="w3-kedua" data-l="bersih">Hapus saringan</button>' : '') + '<button type="button" class="w3-utama" data-l="tutupLb">Lihat ' + nC + ' orang</button></div></div>';
  }
  function nSaring() { return (F.status !== 'AKTIF' ? 1 : 0) + (F.kurang ? 1 : 0) + (F.pt ? 1 : 0) + (F.vendorBaru ? 1 : 0) + (F.divisi ? 1 : 0); }
  function tutup() { if (!lapisEl) return; tutupLb(); var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); FORM = null; U = null; EK = null; LIHAT = null; ATUR = null; if (CTX && CTX.perbarui) CTX.perbarui(); }
  function kembali() {
    if (window.WHL_REKDRV && window.WHL_REKDRV.kembali()) return true; /* rekening-vendor-otomatis-12des */
    if (!lapisEl) return false;
    if (LB) { tutupLb(); return true; }
    if (LIHAT) { if (LIHAT.sibuk) return true; if (LIHAT.tanya) { LIHAT.tanya = ''; lapis(); return true; } LIHAT = null; lapis(); return true; } /* fix-foto-kk-14des */
    if (ATUR) { ATUR = null; lapis(); return true; }
    if (layar === 'form' && window.WHL_KFORM) window.WHL_KFORM.keluar(FORM); /* form-karyawan-lengkap-13des */
    if (layar === 'form') { layar = FORM && (FORM.mode === 'lengkapi' || FORM.sub === 'ubah') && U ? 'detail' : 'daftar'; FORM = null; lapis(); return true; }
    if (layar === 'nonaktif') { if (NON && NON.langkah === 2 && !NON.kirim) { NON.langkah = 1; } else { layar = 'detail'; NON = null; } lapis(); return true; } /* karyawan-nonaktif-30nov */
    if (layar === 'kartu') { layar = U ? 'detail' : 'daftar'; lapis(); return true; }
    if (layar === 'detail' || layar === 'ekspor') { layar = 'daftar'; U = null; EK = null; lapis(); return true; }
    tutup(); return true;
  }

  /* ---------- buka & muat ---------- */
  function buka(ctx, awal) {
    CTX = ctx || CTX;
    if (!boleh()) { roti('Data karyawan khusus Fanza, Reza, Rike, Melisa, Puput & Adel.'); return; }
    layar = 'daftar'; TAMPIL = 40; lapis(); muat(false);
    if (!OPSI) muatOpsi();
    if (bolehDriver() && !DOPSI) muatDriverOpsi(); /* app-tambah-driver-29nov */
    if (awal === 'baru') setTimeout(bukaBaru, 50);
    if (awal && awal.baru) setTimeout(function () { bukaBaru(awal.baru); }, 50); /* dokumen-ol-22des: dari Offering Letter yang diterima; hanya mengisi form, tidak menyimpan */
    if (awal === 'driver') setTimeout(function () { bukaDriver('baru'); }, 50);
    if (window.WHL_SIDIK) setTimeout(function () { window.WHL_SIDIK.otomatis(sesi(), roti); }, 1500); /* absen-foto-karyawan-baru-24nov */
  }
  /* driver-baru-mtb-22des: MURATARA - daftar & perkiraan ID diambil di belakang sesudah app dibuka (app.js pramuatMenu), cuma di memori */
  function pramuat(ctx) {
    CTX = ctx || CTX; if (!diMtb() || !boleh() || lapisEl) return;
    if (!D) panggil('pusatKbDaftar', [false], 90000).then(function (h) { if (h && h.ok && !D) { D = h; if (lapisEl && layar === 'daftar') lapis(); } }).catch(function () { /* diam */ });
    if (!OPSI) muatOpsi(); if (bolehDriver() && !DOPSI) muatDriverOpsi();
  }
  /** daftar driver di form lain (uang jalan, kasbon) dianggap basi */
  function kabarkan() { try { window.dispatchEvent(new Event('whl-driver-ubah')); } catch (e) { /* form lain menyegarkan sendiri */ } }
  function muatOpsi() { return panggil('pusatKbOpsi', [], 40000).then(function (h) { if (h && h.ok) OPSI = h; return OPSI; }).catch(function () { return null; }); }
  function muat(paksa) {
    var saya = ++urutan; memuat = true; galat = ''; if (lapisEl) lapis();
    panggil('pusatKbDaftar', [!!paksa], 90000).then(function (h) {
      if (saya !== urutan) return; memuat = false;
      if (!h || !h.ok) { galat = (h && h.pesan) || 'Data karyawan belum bisa dimuat.'; if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); }
      else D = h;
      if (lapisEl && layar === 'daftar') lapis();
    }).catch(function (e) { if (saya !== urutan) return; memuat = false; galat = (e && e.message) || 'Sinyal putus. Coba lagi.'; if (lapisEl) lapis(); });
  }

  /* ---------- DAFTAR (gaya katalog) ---------- */
  function cocok(p) {
    if (F.status === 'AKTIF' ? p.nonaktif : F.status === 'NONAKTIF' ? !p.nonaktif : false) return false; /* karyawan-nonaktif-30nov */
    if (F.jenis !== 'SEMUA' && p.jenis !== F.jenis) return false;
    if (F.divisi && p.divisi !== F.divisi) return false;
    if (F.pt && (p.perusahaan || 'PT.WHL') !== F.pt) return false; if (F.vendorBaru && !p.vendorKimper) return false; /* kimper-app-cek-3des */
    if (F.kurang && !p.nKurang) return false;
    var q = F.cari.trim().toUpperCase(); if (!q) return true;
    var rapat = function (s) { return String(s || '').toUpperCase().replace(/[\s\-]+/g, ''); }, qr = rapat(q); /* driver-resign-app-4des */
    return [p.nama, p.id, p.kartu, p.jabatan, p.lambung, p.magang ? 'MAGANG' : ''].join(' ').toUpperCase().indexOf(q) >= 0 || (!!qr && [p.nama, p.id, p.kartu, p.jabatan, p.lambung].some(function (s) { return rapat(s).indexOf(qr) >= 0; }));
  }
  function kartu(p) {
    var persen = Math.round(100 * (p.dari - p.nKurang) / (p.dari || 1)), v = p.perusahaan || 'PT.WHL', gsp = p.jenis === 'DRIVER' && !!p.kartu && !p.tanpaKartu && !p.nonaktif; /* profil-site-driver-19des */
    return '<div class="kbOrg' + (p.nonaktif ? ' kbNonB' : '') + '">' + W.kartu({
      attr: 'data-l="orang:' + esc(p.id) + '"', nama: p.nama, src: p.mini,
      ket: p.id + (p.lambung ? ' · ' + p.lambung : '') + ' · ' + p.jabatan + (p.jenis !== 'DRIVER' && p.divisi && kunci(p.divisi) !== kunci(p.jabatan) ? ' · ' + p.divisi : '') + (v !== 'PT.WHL' ? ' · ' + kvdNamaPt(v) : '') + (p.tanpaKartu ? ' · ' + (p.perusahaan && p.perusahaan !== 'PT.WHL' ? 'vendor' : 'tanpa kartu GASPOL aktif') : '') /* kimper-app-cek-3des */,
      lencana: p.nonaktif ? [p.resign ? 'RESIGN' : 'NONAKTIF', 'abu'] : p.nKurang ? ['Kurang ' + p.nKurang, ''] : ['Lengkap', 'hijau'],
      isiHtml: (p.baru || p.magang || gsp ? '<span class="kbTags">' + (p.baru ? W.lencana('BARU', 'merah') : '') + (p.magang ? W.lencana('MAGANG', 'biru') : '') + (gsp ? W.lencana('GASPOL ' + p.kartu, 'hijau') + (p.lambung ? '' : W.lencana('Unit belum diisi', '')) : '') + '</span>' : '') /* status-magang-13des */ /* profil-site-driver-19des: tersambung kartu GASPOL */
        + (p.resign ? '<span class="kbKr">Resign ' + (p.keluar ? esc(tglID(p.keluar)) : '· tanggal tidak tercatat') + ' · tab RESIGN</span>' : p.nonaktif ? '<span class="kbKr">Keluar ' + esc(tglID(p.keluar) || '-') + (p.alasanKeluar ? ' · ' + esc(String(p.alasanKeluar).split(' · ')[0]) : '') + '</span>'
          : p.nKurang ? W.meter({ persen: persen, warna: persen < 50 ? '#d9822b' : '' }) + '<span class="kbKr">' + (gsp ? 'Data pribadi belum diisi: ' : 'Belum ada: ') + '<b>' /* profil-site-driver-19des */ + esc(p.kurang.slice(0, 4).join(', ')) + '</b>' + (p.kurang.length > 4 ? ' dan ' + (p.kurang.length - 4) + ' lagi' : '') + '</span>' : '')
    }) + '</div>';
  }
  function htmlGrid() {
    if (!D) return '';
    var L = D.orang.filter(cocok), ada = F.cari || F.jenis !== 'SEMUA' || nSaring();
    return '<div class="kbJml">' + L.length + ' orang' + (ada ? ' cocok' : '') + '</div>'
      + (L.length ? '<div class="w3-kisi">' + L.slice(0, TAMPIL).map(kartu).join('') + '</div>' + (L.length > TAMPIL ? '<button type="button" class="kbBtn2" data-l="semuaOrang" style="width:100%;margin-top:14px">Tampilkan ' + (L.length - TAMPIL) + ' orang lagi</button>' : '')
        : W.kosong({ gambar: 'kartuId', judul: 'Tidak ada yang cocok', ket: 'Coba nama atau ID lain, atau longgarkan saringannya.', tombol: nSaring() ? { t: 'Hapus saringan', attr: 'data-l="bersih"' } : null }));
  }
  /* 23 Nov: isian yang paling banyak belum ada (dihitung dari daftar yang sudah dimuat) */
  function ringkasKurang() {
    if (!D || !D.orang) return '';
    var n = {}; D.orang.forEach(function (p) { (p.kurang || []).forEach(function (k) { n[k] = (n[k] || 0) + 1; }); });
    var L = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
    return L.map(function (k) { return W.meter({ persen: 100 * n[k] / (D.ringkas.total || 1), kiri: k, kanan: n[k] + ' orang', warna: '#d9822b' }); }).join('');
  }
  /* kimper-app-cek-3des: perusahaan (PT WHL / vendor) - sumber DATA KIMPER; driver vendor tanpa kartu GASPOL ikut tampil */
  function kvdNamaPt(v) { return String(v || 'PT.WHL').replace(/^PT\./, '') === 'WHL' ? 'PT WHL' : String(v).replace(/^PT\./, ''); }
  function kvdChipPt(Rg, cp) {
    var P = (Rg && Rg.perusahaan) || {}, L = Object.keys(P).sort(function (a, b) { return a === 'PT.WHL' ? -1 : b === 'PT.WHL' ? 1 : a.localeCompare(b); }); if (L.length < 2) return '';
    var nV = D && D.orang ? D.orang.filter(function (p) { return p.vendorKimper && !p.nonaktif; }).length : 0;
    return '<h4>Perusahaan</h4><div class="kbCps">' + cp('pt:', 'Semua perusahaan', null, !F.pt) + L.map(function (v) { return cp('pt:' + v, kvdNamaPt(v), P[v], F.pt === v); }).join('') + (nV ? cp('vendorBaru', 'Dari DATA KIMPER', nV, F.vendorBaru) : '') + '</div>';
  }
  function kvdInfoDetail(U) {
    var p = D && D.orang ? D.orang.filter(function (x) { return x.id === U.id; })[0] : null; if (!p || !p.tanpaKartu) return '';
    var vendor = p.perusahaan && p.perusahaan !== 'PT.WHL';
    return '<div class="kbIdBaru"><b>' + (vendor ? 'Driver vendor ' + esc(kvdNamaPt(p.perusahaan)) : 'Driver PT WHL tanpa kartu GASPOL aktif') + '</b> · sumber DATA KIMPER.<br>'
      + (vendor ? 'Tidak ikut gaji, kasbon, absensi, kartu GASPOL, ID card WHL, login App. Rekening, BPJS, KK, foto ID card & tgl masuk tidak wajib.'
        : '<b>Belum punya kartu driver.</b> ' + (bolehDriver() && !p.kartuLama ? '<div style="margin:8px 0"><input id="kvdLambung" class="isian" placeholder="Lambung (boleh kosong, isi belakangan)" style="width:100%;text-transform:uppercase"></div><button type="button" class="tUtama" data-l="buatKartu:' + esc(U.id) + '" style="width:100%">Buatkan kartu driver</button><div style="margin-top:6px">ID tetap ' + esc(U.id) + ', nomor kartu WHL-D berikutnya. Sesudah itu bisa login / absen / gaji.</div>' : '') + 'Belum bisa login App / absen / gaji karena belum punya kartu GASPOL aktif' + (p.kartuLama ? ' (ID ini tercatat di kartu lama ' + esc(p.kartuLama) + ' yang nonaktif - cek apakah ID-nya benar)' : '') + '. Kalau sudah tidak bekerja: <b>Nonaktifkan</b>. Kalau masih aktif: ketuk <b>Buatkan kartu driver</b> di atas (jangan pakai ＋ Driver baru, nanti ID-nya dobel).') + '</div>';
  }
  function layarDaftar(kb, isi) {
    var segar = '<button type="button" class="w3-bulat segar' + (memuat ? ' putar' : '') + '" data-l="segar" aria-label="Muat ulang">' + W.ikon('segar') + '</button>', dasar = { judul: 'Data karyawan', kecil: tempat(), kembali: kb, kananHtml: segar };
    if (!D) return isi(W.kepala(Object.assign(dasar, { gambar: 'kartuId', label: 'Data karyawan', angkaHtml: '<b>' + (memuat ? 'Memuat…' : 'Belum termuat') + '</b>' })), memuat ? W.memuat(5) : W.gagal({ ket: galat || 'Belum termuat.', tombol: { t: 'Coba lagi', attr: 'data-l="segar"' } }), memuat ? 'w3-naik' : '');
    var Rg = D.ringkas, belum = Rg.total - Rg.lengkap, drv = bolehDriver(), nS = nSaring(), J = ['SEMUA', 'STAF', 'DRIVER'];
    return isi(W.kepala(Object.assign(dasar, { gambar: 'kartuId', label: 'Data sudah lengkap', angkaHtml: '<b>' + Rg.lengkap + ' dari ' + Rg.total + '</b>', isiHtml: W.palang([[Rg.lengkap, '#4fdc92', 'lengkap'], [belum, '#ffd35c', 'belum lengkap']]) })),
      W.tab([{ t: 'Semua ' + Rg.total, attr: 'data-l="jenis:SEMUA"' }, { t: 'Staf ' + Rg.staf, attr: 'data-l="jenis:STAF"' }, { t: 'Driver ' + Rg.driver, attr: 'data-l="jenis:DRIVER"' }], J.indexOf(F.jenis))
      + '<div class="w3-kubus"><div>' + (drv ? htmlBelumSinkron() : '') /* app-tambah-driver-29nov */ + htmlStatusNon() /* karyawan-nonaktif-30nov */
      + '<div class="kbAlat"><div class="kbCari">' + W.ikon('cari') + '<input id="kbCari" class="isian" type="search" placeholder="Nama, ID, jabatan, lambung" aria-label="Cari karyawan" value="' + esc(F.cari) + '" autocomplete="off"></div><button type="button" class="kbSar' + (nS ? ' on' : '') + '" data-l="lembar:saring" aria-label="Saring daftar' + (nS ? ', ' + nS + ' saringan aktif' : '') + '">' + W.ikon('saring') + (nS ? '<em>' + nS + '</em>' : '') + '</button></div>'
      + W.chip([{ t: 'Belum lengkap', n: belum, attr: 'data-l="kurang"', on: F.kurang }, { t: 'Cetak dan ekspor', attr: 'data-l="lembar:alat"' }, { t: 'Apa yang kosong?', attr: 'data-l="lembar:kosong"' }])
      + '<div id="kbGrid">' + htmlGrid() + '</div></div></div>', 'w3-naik',
      W.bawah(drv ? [{ t: 'Staf baru', attr: 'data-l="baru"', jenis: 'kedua' }, { t: 'Driver baru', attr: 'data-l="driverBaru"' }] : [{ t: 'Karyawan baru', attr: 'data-l="baru"' }]));
  }

  /* ---------- DETAIL ---------- */
  var KE_KARTU = ''; /* driver-baru-mtb-22des */
  var DETAIL = ''; /* orang yang sedang dibuka: namanya tampil sebelum rinciannya datang */
  function bukaOrang(id) {
    DETAIL = id; layar = 'detail'; U = null; uGalat = ''; uMuat = true; lapis();
    panggil('pusatKbDetail', [id], 45000).then(function (h) {
      uMuat = false; if (!h || !h.ok) uGalat = (h && h.pesan) || 'Data belum bisa dimuat.'; else { U = h; if (KE_KARTU === id && layar === 'detail') layar = 'kartu'; KE_KARTU = ''; /* driver-baru-mtb-22des: driver baru -> ID card langsung tampil */ muatFoto(); if (U.jenis === 'DRIVER' && bolehDriver()) muatDriverInfo(U.id); /* app-tambah-driver-29nov */ }
      if (lapisEl && (layar === 'detail' || (layar === 'kartu' && U && U.id === id))) lapis();
    }).catch(function (e) { uMuat = false; uGalat = (e && e.message) || 'Sinyal putus.'; if (lapisEl) lapis(); });
  }
  /* fix-foto-kk-14des: SEMUA foto dokumen diperlakukan sama. Yang tersimpan tampil di lihat data & form (jalur privat pusatKbFoto, cuma di memori halaman).
     FOTO[id|jenis] = gambar (teks data:) / objek penanda (sedang dimuat) / 'gagal'. */
  var EKOR = {}, SAMPAH = null; /* ekor ID foto yang sedang dilihat; foto di arsip orang yang sedang dibuka */
  var DOKF = { ID: ['id', 'Foto ID card'], KTP: ['ktp', 'KTP'], SIM: ['sim', 'SIM'], KK: ['kk', 'KK'], NPWP: ['npwp', 'NPWP'], IJAZAH: ['ijazah', 'Ijazah'], TRANSKRIP: ['transkrip', 'Transkrip'], SIMPER: ['simper', 'Simper'] };
  function adaFoto(j) { return !!(U && U.foto && U.foto[DOKF[j][0]] === 'ada'); }
  function muatFoto(ulang) {
    if (!U) return; var id = U.id, kartu = U.kartu, antre = [];
    Object.keys(DOKF).forEach(function (j) { var kk = id + '|' + j; if (!adaFoto(j) || (FOTO[kk] && !(ulang === j && FOTO[kk] === 'gagal'))) return; antre.push([j, kk, FOTO[kk] = {}]); });
    function ambil(no, j) { return panggil('pusatKbFoto', [no, j], 45000).then(function (h) { if (h && h.ok) { EKOR[id + '|' + j] = [h.ekor || '', no]; return 'data:' + h.mime + ';base64,' + h.b64; } if (no === id && kartu && kartu !== id) return ambil(kartu, j); /* baris lama tercatat di nomor kartu */ return 'gagal'; }); }
    function maju() {
      var q = antre.shift(); if (!q) return;
      if (!U || U.id !== id) { antre.concat([q]).forEach(function (x) { if (FOTO[x[1]] === x[2]) delete FOTO[x[1]]; }); antre = []; return; } /* pindah orang: sisanya tidak diambil */
      var selesai = function (v) { if (FOTO[q[1]] === q[2]) { FOTO[q[1]] = v; tampilFoto(id, q[0]); } maju(); }; /* sudah keluar akun / sudah diganti: dibuang */
      ambil(id, q[0]).then(selesai, function () { selesai('gagal'); });
    }
    maju(); maju(); maju();
  }
  function tampilFoto(id, j) {
    if (!lapisEl || !U || U.id !== id) return; var s = fotoSrc(id, j);
    if (j === 'ID' && s && (layar === 'detail' || layar === 'kartu')) { lapis(); return; }
    var wajah = j === 'ID' && s && layar === 'form' && FORM && FORM.id === id && !FORM.prev.ID; if (wajah) FORM.prev.ID = s;
    Array.prototype.forEach.call(lapisEl.querySelectorAll('[data-fs="' + j + '"]'), function (e) { e.outerHTML = !e.classList.contains('kbTh') ? ubinFoto(j) : wajah && window.WHL_IDCARD ? kartuMini(s) : kecilFoto(j); }); /* isian yang sedang diketik tidak terganggu */
    if (wajah) kartuForm();
  }
  function fotoSrc(id, j) { var v = FOTO[id + '|' + j]; return typeof v === 'string' && v !== 'gagal' ? v : ''; }
  /* kotak di lihat data */
  function ubinFoto(j) {
    var s = fotoSrc(U.id, j), v = U.foto[DOKF[j][0]], g = FOTO[U.id + '|' + j] === 'gagal';
    return '<button type="button" data-fs="' + j + '"' + (v ? '' : ' class="ks"') + (s ? ' data-l="lihat:' + j + '"' : v === 'ada' ? (g ? ' data-l="ulangFoto:' + j + '"' : ' disabled') : ' data-l="lengkapi"') + '>' + (s ? '<img src="' + s + '" alt="Foto ' + DOKF[j][1] + '">' : v === 'KARTU' ? 'Foto kartu GASPOL' : v === 'ada' ? (g ? '<span>Gagal dimuat.<br>Ketuk lagi</span>' : 'Memuat…') : '<span>' + W.ikon('foto') + '<br>Belum ada foto</span>') + '<i>' + DOKF[j][1] + '</i></button>';
  }
  /* gambar kecil di form: foto baru, atau yang sudah tersimpan */
  function fotoBaru(j) { var p = FORM.prev[j]; return p && !(U && U.id === FORM.id && p === fotoSrc(U.id, j)) ? p : ''; }
  function simpananFoto(j) { return !!(FORM.id && U && U.id === FORM.id && adaFoto(j)); }
  function kecilFoto(j) {
    var p = fotoBaru(j), ada = simpananFoto(j), s = p || (ada && !FORM.foto[DOKF[j][0]] ? fotoSrc(U.id, j) : ''), g = ada && FOTO[U.id + '|' + j] === 'gagal';
    return '<button type="button" class="kbTh" data-fs="' + j + '"' + (s ? ' data-l="' + (p ? 'lihatBaru:' : 'lihat:') + j + '" aria-label="Perbesar foto ' + DOKF[j][1] + '"' : g ? ' data-l="ulangFoto:' + j + '"' : ' disabled') + '>' + (s ? '<img src="' + s + '" alt="Foto ' + DOKF[j][1] + '">' : FORM.foto[DOKF[j][0]] ? '✓' : g ? 'Muat lagi' : ada ? 'Memuat…' : '–') + '</button>';
  }
  function tombolFoto(j, ada) {
    var t = '<div class="tb"><label class="kbBtn2">' + W.ikon('foto') + 'Kamera<input type="file" accept="image/*" capture="environment" data-f="' + j + '" hidden></label><label class="kbBtn2">' + W.ikon('gambar') + 'Galeri<input type="file" accept="image/*" data-f="' + j + '" hidden></label></div>', st = FORM.st[j === 'WAJAH' ? 'ID' : j];
    return ada ? '<details class="kbGanti"' + (st && st[0] === 'mrh' ? ' open' : '') + '><summary class="kbBtn2">Ganti foto</summary>' + t + '</details>' : t;
  }
  function isiFoto(j) {
    var p = fotoBaru(j), b = FORM.foto[DOKF[j][0]], ada = simpananFoto(j), pr = FORM.proses[j];
    return '<div class="kbFs">' + kecilFoto(j) + '<div>' + (pr ? '<b>Foto baru</b>' : b ? '<b class="ok">Foto baru, belum disimpan</b><small>Tekan Simpan di bawah supaya tersimpan.</small>' : p ? '<b class="mrh">Foto baru belum terunggah</b>' : ada ? '<b class="ok">Sudah tersimpan</b><small>Ketuk gambar untuk memperbesar.</small>' : '<b>Belum ada foto</b>' + tombolUrung(j)) + '</div></div>' + tombolFoto(j, p || b || ada) + tombolKelola(j, p || b, ada);
  }
  /* ---- fix-foto-kk-14des: kelola foto (layar foto + tombol di form). Hapus & ganti tidak pernah permanen: server memindahkan foto ke arsip. ---- */
  function namaFoto() { return (layar === 'form' && FORM && FORM.isi.nama) || (U && ((U.o && U.o.nama) || U.namaSistem)) || 'karyawan baru'; }
  function bisaKelola() { return !!(U && U.arsipFoto && !U.nonaktif); }
  function tombolKelola(j, baru, ada) {
    if (FORM.proses[j] || !(baru || (ada && bisaKelola()))) return '';
    return '<div class="kbFk"><button type="button" class="kbBtn2" data-l="' + (baru ? 'lihatBaru:' : 'kfBuka:') + j + '">Lihat / putar</button><button type="button" class="kbBtn2 hps" data-l="' + (baru ? 'kfBuang:' : 'kfTanya:') + j + '">' + (baru ? 'Batalkan foto baru' : 'Hapus') + '</button></div>';
  }
  function arsipTerakhir(j) { var k = DOKF[j][0]; return bisaKelola() && SAMPAH && SAMPAH.id === U.id ? SAMPAH.L.filter(function (x) { return x.j === k; })[0] : null; }
  function tombolUrung(j) { if (simpananFoto(j) || FORM.foto[DOKF[j][0]] || FORM.id !== (U && U.id)) return ''; var x = arsipTerakhir(j); return x ? '<button type="button" class="kbBtn2" data-l="kfUrung:' + x.kode + '">Urungkan hapus</button>' : ''; }
  function jenisDari(k) { return Object.keys(DOKF).filter(function (j) { return DOKF[j][0] === k; })[0]; }
  function htmlSampah() {
    if (!bisaKelola()) return ''; var S = SAMPAH && SAMPAH.id === U.id ? SAMPAH : null;
    if (!S || S.muat) return '<button type="button" class="kbBtn2" data-l="kfArsip" style="width:100%;margin-top:10px"' + (S ? ' disabled' : '') + '>' + (S ? 'Memuat…' : W.ikon('sampah') + 'Foto yang dihapus / diganti') + '</button>';
    return '<div class="kartu kbSmp">' + (S.L.length ? S.L.map(function (x) { var j = jenisDari(x.j); return '<div class="it"><span>' + esc(j ? DOKF[j][1] : x.j) + '<small>' + (x.sebab === 'DIGANTI' ? 'Diganti ' : 'Dihapus ') + esc(x.oleh) + ', ' + esc(x.waktu) + '</small></span><button type="button" class="kbBtn2" data-l="kfUrung:' + esc(x.kode) + '"' + (S.sibuk ? ' disabled' : '') + '>' + (x.sebab === 'DIGANTI' ? 'Pakai lagi' : 'Urungkan') + '</button></div>'; }).join('') : '<div class="it"><span>Tidak ada foto yang dihapus atau diganti.</span></div>') + '</div>';
  }
  function tujuanPindah(j) { return Object.keys(DOKF).filter(function (k) { return k !== j && k !== 'ID' && (U && U.jenis === 'DRIVER' || (FORM && layar === 'form' && FORM.jenis === 'DRIVER') ? !/^(KK|NPWP|IJAZAH|TRANSKRIP)$/.test(k) : k !== 'SIMPER'); }); }
  function htmlKelola() {
    var L = LIHAT; if (!L || !L.j || !(L.baru ? FORM : bisaKelola())) return '';
    var t = DOKF[L.j][1], g = L.galat ? '<p class="glt">' + esc(L.galat) + '</p>' : '', m = L.sibuk ? ' disabled' : '', h = '<div class="kbKl"><p><b>' + esc(t) + '</b> milik <b>' + esc(namaFoto()) + '</b>' + (L.baru ? ', belum disimpan' : '') + '</p>' + g;
    if (L.sibuk) return h + '<p><span class="putar"></span> ' + esc(L.sibuk) + '</p></div>';
    if (L.tanya === 'hapus') return h + '<p>Hapus foto ini? Foto masuk arsip dan bisa dikembalikan lewat Urungkan.</p><div class="br"><button type="button" data-l="kfBatal">Batal</button><button type="button" class="hps" data-l="kfHapus">Ya, hapus ' + esc(t) + '</button></div></div>';
    if (L.tanya === 'pindah') return h + '<p>Sebenarnya ini foto apa?</p><div class="br">' + tujuanPindah(L.j).map(function (k) { var isi = L.baru ? FORM.foto[DOKF[k][0]] : adaFoto(k); return '<button type="button" data-l="kfKe:' + k + '">' + esc(DOKF[k][1]) + (isi ? ' (ganti)' : '') + '</button>'; }).join('') + '</div><div class="br"><button type="button" data-l="kfBatal">Batal</button></div></div>';
    if (L.putar || L.ganti) return h + '<p>' + (L.ganti ? 'Cek fotonya: jenis dan orangnya sudah benar, tulisannya terbaca?' : 'Sudah tegak?') + '</p><div class="br"><button type="button" data-l="kfPutar">' + W.ikon('segar') + 'Putar</button><button type="button" data-l="kfBatal">Batal</button><button type="button" class="ya" data-l="kfPakai">Simpan foto ini</button></div></div>';
    return h + '<div class="br">' + (L.baru ? '' : L.j === 'ID' ? (layar === 'form' ? '' : '<button type="button" data-l="kfForm">Ganti</button>') : '<label>' + W.ikon('foto') + 'Ganti<input type="file" accept="image/*" data-fg="1" hidden></label>') + '<button type="button" data-l="kfPutar"' + m + '>' + W.ikon('segar') + 'Putar</button>' + (L.baru && L.j === 'ID' ? '' : '<button type="button" data-l="kfJenis"' + m + '>Salah jenis</button>') + '<button type="button" class="hps" data-l="' + (L.baru ? 'kfBuang:' + L.j : 'kfTanya:' + L.j) + '">' + W.ikon('sampah') + (L.baru ? 'Batalkan' : 'Hapus') + '</button></div></div>';
  }
  function putar90(src) {
    return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { try { var c = document.createElement('canvas'); c.width = im.naturalHeight; c.height = im.naturalWidth; var x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(im, 0, 0); ok(c.toDataURL('image/jpeg', 0.9)); } catch (e) { no(e); } }; im.onerror = function () { no(new Error('Foto tidak bisa dibaca.')); }; im.src = src; });
  }
  function ekorFoto(j) { return EKOR[U.id + '|' + j] || null; }
  /* kirim satu aksi. Ekor ID = foto yang benar-benar sedang dilihat; server menolak kalau sudah diganti orang lain. Aman diulang. */
  function aksiFoto(kfl, d, sibuk, beres) {
    var orang = U, id = U.id, L = LIHAT; d.kfl = kfl; d.id = d.id || id; if (L) { L.sibuk = sibuk; L.galat = ''; lapis(); }
    return panggil(U.jenis === 'DRIVER' && bolehDriver() ? 'pusatKbDriverSimpan' : 'pusatKbSimpan', [d], 60000).then(function (h) {
      if (U !== orang || !lapisEl) return; if (L) L.sibuk = ''; if (SAMPAH) SAMPAH.sibuk = false;
      if (h && h.tanda) { Object.keys(DOKF).forEach(function (j) { var k = DOKF[j][0], t = h.tanda[k], e = EKOR[id + '|' + j]; if (!(k in U.foto) && !t) return; U.foto[k] = t === 'KARTU' ? 'KARTU' : t ? 'ada' : ''; if (!t || (e && e[0] !== t)) { delete FOTO[id + '|' + j]; delete EKOR[id + '|' + j]; } }); SAMPAH = { id: id, L: h.arsip || [] }; if (h.kurang) U.kurang = h.kurang; delete KARTU[id];
        if (FORM && FORM.id === id) { if (window.WHL_KFORM && window.WHL_KFORM.fotoUbah) window.WHL_KFORM.fotoUbah(FORM, h.tanda); if (FORM.prev.ID && !FORM.foto.id) { delete FORM.prev.ID; FORM.kartuSrc = ''; FORM.kartuKey = ''; } } }
      if (h && h.ok) { if (beres) beres(h); if (LIHAT === L) LIHAT = null; if (R.getar) R.getar('sukses'); roti(h.pesan); if (layar !== 'form') muat(false); }
      else { var p = (h && h.pesan) || 'Belum berubah.'; if (/Aksi tidak dikenal/.test(p)) p = 'Server belum diperbarui untuk fitur ini.'; if (L && LIHAT === L && !(h && h.beda)) L.galat = p; else { if (LIHAT === L) LIHAT = null; roti(p); } }
      lapis(); muatFoto();
    }).catch(function (e) { if (U !== orang || !lapisEl) return; var p = 'Sinyal putus. Tekan lagi, aman diulang. ' + ((e && e.message) || ''); if (L) { L.sibuk = ''; L.galat = p; } else { if (SAMPAH) SAMPAH.sibuk = false; roti(p); } lapis(); });
  }
  function buangBaru(j) {
    var k = DOKF[j][0], A = (FORM.bacaan || {})[j]; delete FORM.foto[k]; if (A) { Object.keys(A.baca).forEach(function (x) { if (x in FORM.isi && FORM.isi[x] === A.baca[x] && A.dulu[x] !== A.baca[x]) { FORM.isi[x] = A.dulu[x] || ''; delete FORM.ai[x]; } }); delete FORM.bacaan[j]; } /* isian yang tadi diisi AI dari foto ini kembali seperti semula */
    delete FORM.prev[j]; delete FORM.st[j]; if (j === 'ID') { FORM.mini = ''; FORM.kartuSrc = ''; FORM.kartuKey = ''; if (simpananFoto('ID') && fotoSrc(U.id, 'ID')) FORM.prev.ID = fotoSrc(U.id, 'ID'); }
  }
  function gantiLangsung(f) {
    var L = LIHAT; if (!L || L.baru || L.sibuk) return; if (!/^image\//.test(f.type || 'image/')) { L.galat = 'Ini bukan foto. Pilih JPG atau PNG, bukan PDF.'; lapis(); return; }
    bacaFile(f).then(function (a) { return kecilkan(a, 1600, 0.85); }).then(function (s) { if (LIHAT !== L) return; if (window.WHL_ZOOM) WHL_ZOOM.lupakan(); L.asal = L.asal || L.src; L.src = s; L.ganti = true; L.galat = ''; lapis(); }).catch(function (e) { if (LIHAT === L) { L.galat = (e && e.message) || 'Foto tidak bisa dibaca.'; lapis(); } });
  }
  function klikKelola(n, v) {
    var L = LIHAT; if (L && L.sibuk) return;
    if (n === 'kfArsip') { if (!U) return; var o = U; SAMPAH = { id: U.id, L: [], muat: true }; lapis(); panggil(U.jenis === 'DRIVER' && bolehDriver() ? 'pusatKbDriverSimpan' : 'pusatKbSimpan', [{ kfl: 'fotoArsip', id: U.id }], 45000).then(function (h) { if (U !== o) return; SAMPAH = h && h.ok ? { id: o.id, L: h.arsip } : null; if (!SAMPAH) roti((h && h.pesan) || 'Belum bisa dimuat.'); if (lapisEl) lapis(); }, function () { if (U !== o) return; SAMPAH = null; roti('Sinyal putus, coba lagi.'); if (lapisEl) lapis(); }); return; }
    if (n === 'kfUrung') { if (!bisaKelola() || !SAMPAH || SAMPAH.sibuk) return; SAMPAH.sibuk = true; lapis(); aksiFoto('fotoUrung', { kode: v }, ''); return; }
    if (n === 'kfBuka' || n === 'kfTanya') { var s = fotoSrc(U && U.id, v); if (!s) { roti(FOTO[U.id + '|' + v] === 'gagal' ? 'Fotonya gagal dimuat. Ketuk gambarnya untuk memuat lagi.' : 'Fotonya masih dimuat, tunggu sebentar.'); return; } if (window.WHL_ZOOM && !L) WHL_ZOOM.lupakan(); LIHAT = { src: s, judul: DOKF[v][1], j: v, tanya: n === 'kfTanya' ? 'hapus' : '' }; lapis(); return; }
    if (n === 'kfBuang') { if (!FORM) return; buangBaru(v); LIHAT = null; lapis(); roti('Foto baru dibatalkan.' + (simpananFoto(v) ? ' Foto yang tersimpan tetap dipakai.' : '')); return; }
    if (!L || !L.j) return; var k = DOKF[L.j][0];
    if (n === 'kfForm') { LIHAT = null; if (U.jenis === 'DRIVER' && bolehDriver()) bukaDriver('ubah'); else bukaLengkapi(); return; }
    if (n === 'kfBatal') { if (L.asal) { L.src = L.asal; L.asal = ''; } L.tanya = ''; L.putar = L.ganti = false; L.galat = ''; lapis(); return; }
    if (n === 'kfJenis') { L.tanya = 'pindah'; L.galat = ''; lapis(); return; }
    if (n === 'kfPutar') { putar90(L.src).then(function (s) { if (LIHAT !== L) return; if (window.WHL_ZOOM) WHL_ZOOM.lupakan(); L.asal = L.asal || L.src; L.src = s; L.putar = true; L.galat = ''; lapis(); }).catch(function (e) { roti(e.message); }); return; }
    if (n === 'kfPakai' && L.baru) { var form = FORM, j = L.j, src = L.src; LIHAT = null; delete form.foto[k]; kirimFoto(form, j, j === 'ID' ? kecilkan(src, 120, 0.6, true).then(function (m) { return [src, m]; }) : Promise.resolve([src, ''])); return; }
    if (n === 'kfKe' && L.baru) { var ke = DOKF[v][0]; FORM.foto[ke] = FORM.foto[k]; FORM.prev[v] = FORM.prev[L.j]; FORM.st[v] = ['ok', '✓ Dipindah dari ' + DOKF[L.j][1] + '.']; if (!FORM.foto[ke]) { roti('Foto ini belum selesai diunggah.'); delete FORM.foto[ke]; delete FORM.prev[v]; delete FORM.st[v]; return; } buangBaru(L.j); LIHAT = null; lapis(); roti('Dipindah ke ' + DOKF[v][1] + '. Tekan Simpan supaya tersimpan.'); return; }
    var e = ekorFoto(L.j); if (!e || !e[0]) { L.galat = 'Foto belum dikenali server. Tutup lalu buka lagi data orang ini.'; lapis(); return; }
    if (n === 'kfHapus') { aksiFoto('fotoHapus', { id: e[1], j: k, ekor: e[0] }, 'Menghapus…'); return; }
    if (n === 'kfKe') { var t = ekorFoto(v), d = { id: e[1], j: k, ke: DOKF[v][0], ekor: e[0] }; if (!adaFoto(v)) d.ekorKe = ''; else if (t && t[0]) d.ekorKe = t[0]; aksiFoto('fotoPindah', d, 'Memindahkan ke ' + DOKF[v][1] + '…'); return; }
    if (n === 'kfPakai') {
      var orang = U, nj = L.j; L.sibuk = 'Menyimpan foto…'; L.galat = ''; lapis();
      (L.fileId && L.fileSrc === L.src ? Promise.resolve({ ok: true, fileId: L.fileId }) : panggil(U.jenis === 'DRIVER' && bolehDriver() ? 'pusatKbDriverUnggah' : 'pusatKbUnggah', [{ jenis: nj, mime: 'image/jpeg', b64: L.src.split(',')[1], baca: false }], 120000)).then(function (h) {
        if (U !== orang || LIHAT !== L) return; if (!h || !h.ok) { L.sibuk = ''; L.galat = (h && h.pesan) || 'Gagal mengunggah.'; lapis(); return; } L.fileId = h.fileId; L.fileSrc = L.src;
        return (nj === 'ID' ? kecilkan(L.src, 120, 0.6, true) : Promise.resolve('')).then(function (m) { return aksiFoto('fotoPasang', { id: e[1], j: k, ekor: e[0], fileId: h.fileId, mini: m }, 'Menyimpan foto…'); });
      }).catch(function () { if (U !== orang || LIHAT !== L) return; L.sibuk = ''; L.galat = 'Sinyal putus. Tekan Simpan foto ini lagi, aman diulang.'; lapis(); });
    }
  }
  /* KTP / SIM yang baru diunggah ternyata atas nama orang lain? (nama dari AI lawan nama di form) */
  function orangLain(form, b) {
    var kata = function (t) { return String(t || '').toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(function (x) { return x.length > 2; }); }, A = kata(b && b.nama), B = kata(form.ai.nama ? '' : form.isi.nama);
    return A.length && B.length && !A.some(function (x) { return B.indexOf(x) >= 0; }) ? 'Nama di foto: ' + A.join(' ') + '. Data ini milik ' + B.join(' ') + '. Kalau salah orang, tekan Batalkan foto baru: isian dari foto ini ikut dikembalikan.' : '';
  }
  function kartuMini(p) { return '<div class="kbKartuMini"><img id="kbKartuForm" src="' + (FORM.kartuSrc || p) + '" alt="Kartu ID card"></div>'; }
  function baris(lbl, v) { return '<div class="kbRow"><span>' + esc(lbl) + '</span>' + (v ? '<b>' + esc(v) + '</b>' : '<b class="kos">belum diisi</b>') + '</div>'; }
  function kotak(ik, judul, isi) { return '<div class="kartu"><div class="kbH2"><span class="kbIk">' + W.ikon(ik) + '</span>' + judul + '</div>' + isi + '</div>'; }
  function layarDetail(kb, isi) {
    var p0 = !U && DETAIL && D && D.orang ? D.orang.filter(function (x) { return x.id === DETAIL; })[0] : null, kp = function (h) { return W.kepala({ judul: 'Data karyawan', kecil: tempat(), kembali: kb, isiHtml: h }); };
    if (!U) return isi(kp(p0 ? kepalaOrang(p0.nama, p0.id, p0.mini, '') : ''), uMuat ? W.memuat(4) : W.gagal({ ket: uGalat, tombol: DETAIL ? { t: 'Coba lagi', attr: 'data-l="orang:' + esc(DETAIL) + '"' } : null }), uMuat ? 'w3-naik' : '');
    var o = U.o, pf = fotoSrc(U.id, 'ID'), SK = U.statusKerja || {}, p = orangU(), nama = o.nama || U.namaSistem; /* status-magang-13des */
    var lc = W.lencana(U.jenis, 'biru') + (SK.magang ? W.lencana('Magang', 'biru') : '') + (U.lambung ? W.lencana(U.lambung, 'abu') : '') + (U.baru ? W.lencana('Dari app', 'abu') : '') + (U.nonaktif || U.resign ? W.lencana(U.resign ? 'RESIGN' : 'NONAKTIF', 'merah') : '') + W.lencana(U.kurang.length ? 'Kurang ' + U.kurang.length : 'Lengkap', U.kurang.length ? '' : 'hijau');
    var dari = p && p.dari >= U.kurang.length ? p.dari : 0;
    var h = '<div class="w3-kotak kbLkp" data-w3u>' + (dari ? W.cincin({ isi: dari - U.kurang.length, dari: dari, ket: 'data terisi' }) : '') + '<div><b>' + (U.kurang.length ? 'Yang masih kurang' : 'Datanya sudah lengkap') + '</b><p>' + (U.kurang.length ? esc(U.kurang.join(', ')) : 'Tidak ada isian wajib yang kosong.') + '</p></div></div>';
    h += htmlNonaktifInfo(); /* karyawan-nonaktif-30nov */
    h += kvdInfoDetail(U); /* kimper-app-cek-3des */
    h += htmlDriverInfo(); /* app-tambah-driver-29nov */
    h += '<div class="kbH2">Dokumen</div><div class="kbDok">' + Object.keys(DOKF).filter(function (j) { var v = U.foto[DOKF[j][0]]; return v !== undefined && (j !== 'SIMPER' || v || U.jenis === 'DRIVER') && (v || U.jenis !== 'DRIVER' || !/^(KK|NPWP|IJAZAH|TRANSKRIP)$/.test(j)); }).map(ubinFoto).join('') + '</div>' + htmlSampah() + '<div style="height:18px"></div>'; /* fix-foto-kk-14des */
    if (window.WHL_BPJS && U.jenis !== 'DRIVER') h += window.WHL_BPJS.kartu(sesi(), U.id); /* bpjs-karyawan-1des: BPJS orang ini (server: khusus Fanza/Reza/Rike) */
    h += '<div class="kbDua3">' + kotak('helm', 'Identitas', baris('Jabatan', o.jabatan) + baris('Divisi', o.divisi) + baris('Tgl masuk', tglID(o.tglMasuk)) + baris('No HP', o.hp) + (U.jenis !== 'DRIVER' && !o.vendor ? '' : baris('Vendor', o.vendor)) + baris('No KOP', o.kop) + baris('Employee ID', o.hrId) + (SK.magang ? baris('Status', SK.label) + (SK.beda ? '<div class="kbRow"><span>' + esc(SK.beda + ' Minta HR cek mana yang benar.') + '</span></div>' : '') : '') + /* status-magang-13des */ (U.jenis === 'DRIVER' ? '' : baris('Nama ibu kandung', o.ibu))); /* master-karyawan-3des */
    h += htmlKontakDetail(o); /* kontak-darurat-13des */
    h += kotak('orang', 'KTP', baris('NIK KTP', o.nikKtp) + baris('Nama di KTP', o.nama) + baris('Tempat, tgl lahir', [o.tempatLahir, tglID(o.tglLahir)].filter(Boolean).join(', ')) + baris('Jenis kelamin', o.jk) + baris('Agama', o.agama) + baris('Alamat', o.alamat));
    h += kotak('kartuN', 'SIM', baris('No SIM', o.noSim) + baris('Golongan', o.golSim) + baris('Berlaku s/d', tglID(o.simBerlaku)));
    var dp = !String(o.vendor || '').trim() ? p : null, rekT = !!o.noRek || ptWhl(o.vendor || (dp && dp.perusahaan)); /* vendor-tanpa-rekening-14des */
    var kkT = U.jenis !== 'DRIVER'; /* driver tidak diminta KK */
    h += !rekT ? (kkT ? kotak('kertas', 'KK', baris('No KK', o.noKk)) : '') : kotak('uang', kkT ? 'KK dan rekening' : 'Rekening', (kkT ? baris('No KK', o.noKk) : '') + baris('Bank', 'BCA') + baris('No rekening', o.noRek) + baris('Nama rekening', o.namaRek)); /* kk-rekening-2des */
    if (window.WHL_KFORM) h += window.WHL_KFORM.detail(U, baris); /* form-karyawan-lengkap-13des */
    h += '</div>' + htmlTombolNon(); /* karyawan-nonaktif-30nov */
    if (o.diubah) h += '<div class="kbJml" style="margin-top:16px;text-align:center">Terakhir diubah ' + esc(o.diubah + (o.diubahOleh ? ' oleh ' + o.diubahOleh : '')) + (o.cetak ? ' · ID card diekspor ' + esc(o.cetak) : '') + '</div>';
    return isi(kp(kepalaOrang(nama, U.id + (U.kartu && U.kartu !== U.id ? ' · kartu ' + U.kartu : ''), pf || (p && p.mini), lc)), h, 'w3-naik', U.nonaktif ? '' : W.bawah([{ t: 'ID card', attr: 'data-l="kartu"', jenis: 'kedua' }, { t: 'Lengkapi data', attr: 'data-l="lengkapi"' }]));
  }

  /* ---------- FORM (baru / lengkapi) ---------- */
  var ISIAN = ['ibu', 'hrId', /* master-karyawan-3des */ 'noKk', 'noRek', 'namaRek', /* kk-rekening-2des */ 'nama', 'panggilan', 'jabatan', 'nikKtp', 'tempatLahir', 'tglLahir', 'jk', 'agama', 'golDarah', 'kawin', 'alamat', 'hp', 'tglMasuk', 'noSim', 'golSim', 'simBerlaku', 'vendor', 'kop', 'kopBerlaku', 'catatan', 'darNama', 'darHub', 'darHp', 'email'];
  /* ---------- kontak-darurat-13des: EMAIL & KONTAK DARURAT (staf + driver). Boleh kosong. Server lama tanpa KontakDarurat.gs = kotaknya tidak tampil. ---------- */
  var KD_ISI = ['darNama', 'darHub', 'darHp', 'email'], KD_HUB = ['Orang Tua', 'Pasangan', 'Kakak/Adik', 'Sepupu', 'Rekan', 'Lainnya'];
  function kdHp(v) { v = String(v || '').trim(); var d = v.replace(/\D/g, ''); return d ? d.replace(/^(0062|62)0?(?=[1-9])/, '0').replace(/^8/, '08') : v; }
  function kdLama(form) { return form.id && U && U.id === form.id && U.o && U.o.darHp !== undefined ? U.o : null; }
  function kdSiap(form) { return form.id ? !!kdLama(form) : !!((OPSI && OPSI.kontakDarurat) || (DOPSI && DOPSI.kontakDarurat)); }
  function kdIngatTeks() { var a = kdHp(FORM.isi.hp), b = kdHp(FORM.isi.darHp); return /^0\d{8,}$/.test(b) && a === b ? 'Nomor ini sama dengan No HP orangnya sendiri. Sebaiknya nomor keluarga.' : ''; }
  function kdIngat() { var e = lapisEl && lapisEl.querySelector('#kbDarIngat'); if (e) { e.textContent = kdIngatTeks(); e.style.display = e.textContent ? '' : 'none'; } }
  function htmlKontak() {
    if (!kdSiap(FORM)) return ''; FORM.isi.darHub = KD_HUB.filter(function (x) { return x.toUpperCase() === String(FORM.isi.darHub || '').trim().toUpperCase(); })[0] || FORM.isi.darHub; var t = kdIngatTeks();
    return '<div class="kbH2">Email & kontak darurat (boleh kosong)</div>' + inp('email', 'Email', { tipe: 'email', max: 80 }).replace('autocapitalize="characters"', 'inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="nama@gmail.com"')
      + '<div class="dua"><div>' + inp('darNama', 'Nama kontak darurat', { max: 60 }) + '</div><div>' + inp('darHub', 'Hubungan', { pilih: KD_HUB }) + '</div></div>'
      + inp('darHp', 'No kontak darurat', { tipe: 'tel', num: true, max: 20 }) + '<div class="kbKurang" id="kbDarIngat" role="status" style="margin-top:8px' + (t ? '' : ';display:none') + '">' + esc(t) + '</div>';
  }
  /** Rapikan 4 isian sebelum kirim; yang tidak diubah TIDAK dikirim (isi lama yang bentuknya aneh tidak menghalangi simpan). Balas daftar yang salah. */
  function kdRapi(form, isi) {
    var siap = kdSiap(form), L = kdLama(form), salah = [];
    KD_ISI.forEach(function (k) {
      var v = String(form.isi[k] || '').trim(), l = L ? String(L[k] || '').trim() : '';
      if (!siap || (k === 'darHub' ? v.toUpperCase() === l.toUpperCase() : v === l)) { delete isi[k]; return; }
      isi[k] = k === 'darHp' ? kdHp(v) : k === 'email' ? v.replace(/\s+/g, '').toLowerCase() : k === 'darHub' ? v : v.toUpperCase();
    });
    if (isi.darHp && !/^0\d{8,13}$/.test(isi.darHp)) salah.push('No kontak darurat tidak sah (1 nomor saja, contoh 081234567890)');
    if (isi.email && !/^[a-z0-9._%+\-]+@[a-z0-9\-]+(\.[a-z0-9\-]+)*\.[a-z]{2,}$/.test(isi.email)) salah.push('Email tidak sah (contoh nama@gmail.com)');
    return salah;
  }
  function kdTaut(lbl, v, href) { return '<div class="kbRow"><span>' + esc(lbl) + '</span>' + (v && href ? '<a href="' + esc(href) + '" style="color:var(--utama);font-weight:800;text-decoration:underline;text-align:right;word-break:break-word;padding:10px 0 10px 16px;margin:-10px 0">' + esc(v) + '</a>' : v ? '<b>' + esc(v) + '</b>' : '<b class="kos">belum diisi</b>') + '</div>'; }
  function htmlKontakDetail(o) {
    if (o.darHp === undefined) return ''; var n = kdHp(o.darHp), e = String(o.email || '').trim();
    return kotak('hp', 'Email & kontak darurat', kdTaut('Email', e, /^[^\s@?&]+@[^\s@?&]+$/.test(e) ? 'mailto:' + e : '') + baris('Nama', o.darNama) + baris('Hubungan', o.darHub) + kdTaut('No kontak darurat', n, /^0\d{8,13}$/.test(n) ? 'tel:' + n : ''));
  }
  function bukaBaru(dari) {
    FORM = { mode: 'baru', isi: { tglMasuk: (OPSI && OPSI.hariIni) || '', vendor: 'PT.WHL' }, ai: {}, foto: {}, prev: {}, proses: {}, st: {}, mini: '', orangBeda: false, kirim: false, galat: '' };
    if (dari && dari.nama) ['nama', 'jabatan', 'lokasi', 'tglMasuk'].forEach(function (k) { if (dari[k]) FORM.isi[k] = dari[k]; FORM.dari = dari; }); /* dokumen-ol-22des */
    layar = 'form'; lapis(); if (!OPSI) muatOpsi().then(function () { if (FORM && !FORM.isi.tglMasuk && OPSI) FORM.isi.tglMasuk = OPSI.hariIni; if (lapisEl && layar === 'form') lapis(); });
  }
  function bukaLengkapi() {
    if (!U) return; var isi = {}; ISIAN.forEach(function (k) { isi[k] = U.o[k] || ''; }); if (!isi.nama) isi.nama = U.namaSistem; if (!isi.namaRek) isi.namaRek = isi.nama; /* kk-rekening-2des */
    FORM = { mode: 'lengkapi', id: U.id, jenis: U.jenis, bolehIdentitas: U.bolehIdentitas, isi: isi, ai: {}, foto: {}, prev: {}, proses: {}, st: {}, mini: '', kirim: false, galat: '' };
    if (fotoSrc(U.id, 'ID')) FORM.prev.ID = fotoSrc(U.id, 'ID'); /* fix-foto-kk-14des */
    layar = 'form'; lapis(); if (!OPSI) muatOpsi().then(function () { if (lapisEl && layar === 'form') lapis(); });
  }
  function vendorPilih(dari) { return window.WHL_REKDRV ? window.WHL_REKDRV.pilihan(dari, D, FORM.isi.vendor) : ['PT.WHL']; } /* rekening-vendor-otomatis-12des */
  function ptWhl(v) { return /^(PT)?(WHL)?$/.test(String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '')); } /* vendor-tanpa-rekening-14des */
  function driverWhl() { var v = String(FORM.isi.vendor || '').trim(), p = !v && FORM.id && D && D.orang ? D.orang.filter(function (q) { return q.id === FORM.id; })[0] : null; return ptWhl(v || (p && p.perusahaan)); } /* kolom vendor kosong = perusahaan menurut DATA KIMPER */
  function htmlRekBeda() { return FORM.rekBeda && driverWhl() ? '<label class="kbCent"><input type="checkbox" id="kbGantiRek"' + (FORM.gantiRek ? ' checked' : '') + '> Ya, pakai rekening ini</label>' : ''; }
  function inp(k, lbl, o) {
    o = o || {}; var v = FORM.isi[k] || '', ai = FORM.ai[k] ? '<span class="ai">AI</span>' : '', w = o.wajib ? ' <span class="wajib">*</span>' : '';
    var atr = ' id="kbF_' + k + '" data-k="' + k + '"' + (o.dis ? ' disabled' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.list ? ' list="' + o.list + '"' : ''); /* app-tambah-driver-29nov: datalist lambung */
    if (o.pilih) return '<label for="kbF_' + k + '">' + esc(lbl) + w + ai + '</label><select class="isian"' + atr + '><option value="">— pilih —</option>' + o.pilih.map(function (p) { return '<option' + (p === v ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + (v && o.pilih.indexOf(v) < 0 ? '<option selected>' + esc(v) + '</option>' : '') + '</select>';
    if (o.panjang) return '<label for="kbF_' + k + '">' + esc(lbl) + w + ai + '</label><textarea class="isian kapital" rows="3"' + atr + '>' + esc(v) + '</textarea>';
    return '<label for="kbF_' + k + '">' + esc(lbl) + w + ai + '</label><input class="isian' + (o.tipe ? '' : ' kapital') + '" type="' + (o.tipe || 'text') + '"' + (o.num ? ' inputmode="numeric"' : '') + atr + ' value="' + esc(v) + '" autocomplete="off" autocapitalize="characters">';
  }
  function kotakUnggah(j, judul, ket) {
    var pr = FORM.proses[j], st = FORM.st[j];
    return '<div class="kbUp"><h3>' + judul + '</h3><div class="kc">' + ket + '</div>' + isiFoto(j) /* fix-foto-kk-14des */
      + (pr ? '<div class="st blm"><span class="putar"></span> ' + (j === 'ID' ? 'Mengunggah…' : 'Mengunggah & AI membaca… (±10–30 dtk)') + '</div>' : st ? '<div class="st ' + st[0] + '">' + esc(st[1]) + '</div>' : '') + '</div>';
  }
  /* ---------- v3.47: FOTO WAJAH -> ID card otomatis ---------- */
  function statusFoto(j) { var pr = FORM.proses[j], st = FORM.st[j]; return pr ? '<div class="st blm"><span class="putar"></span> Mengunggah…</div>' : st ? '<div class="st ' + st[0] + '">' + esc(st[1]) + '</div>' : ''; }
  function kotakWajah() {
    var p = FORM.prev.ID, ada = !!window.WHL_IDCARD;
    if (!ada) return kotakUnggah('ID', '3. Foto ID card', 'Format ID card: <b>latar putih, seragam hitam</b>, badan tegak, wajah jelas.');
    return '<div class="kbUp"><h3>3. Foto wajah → ID card jadi otomatis</h3><div class="kc">Cukup foto wajah / setengah badan, <b>latar apa saja</b>. App memotong foto & memutihkan latarnya (wajah & baju tidak diubah), lalu kartu ID card resmi (nama, jabatan, ID, QR) dibuat otomatis.</div>'
      + tombolFoto('WAJAH', p || simpananFoto('ID')) + (p ? kartuMini(p) : simpananFoto('ID') ? kecilFoto('ID') : '') + tombolUrung('ID') + tombolKelola('ID', fotoBaru('ID') || FORM.foto.id, simpananFoto('ID')) + statusFoto('ID') /* fix-foto-kk-14des */
      + '<label class="kbIdJadi">Sudah punya foto ID card jadi (latar putih)? <u>Unggah langsung</u><input type="file" accept="image/*" data-f="ID" hidden></label></div>';
  }
  function kartuForm() {
    if (!FORM || !FORM.prev.ID || !window.WHL_IDCARD) return;
    var form = FORM, p = form.prev.ID, drv = form.mode === 'driver', jab = drv ? 'DRIVER' : form.isi.jabatan || (U && U.o && U.o.jabatan) || '', id = form.id || (drv ? (DOPSI && DOPSI.idBerikut) || 'WHL-04???' : (OPSI && OPSI.idBerikut)) || 'WHL-01???'; /* app-tambah-driver-29nov */
    var key = [id, form.isi.nama, jab, p.length, p.slice(-24)].join('|'); if (form.kartuKey === key) return; form.kartuKey = key;
    WHL_IDCARD.kartu({ id: id, nama: form.isi.nama || '', jabatan: jab, jenis: drv ? 'DRIVER' : 'STAF', kartu: drv ? (form.id ? (U && U.id === form.id && U.kartu) || '' : (DOPSI && DOPSI.kartuBerikut) || '') : '' }, p).then(function (r) { /* idcard-gaspol-3des */
      if (FORM !== form || form.kartuKey !== key) return; form.kartuSrc = r.depan; var im = lapisEl && lapisEl.querySelector('#kbKartuForm'); if (im) im.src = r.depan;
    }).catch(function () { /* pratinjau saja */ });
  }
  function sumberAtur() { return ATUR ? (ATUR.putih && ATUR.info.putih ? ATUR.info.putih : ATUR.info.asli) : null; }
  function htmlAtur() {
    if (!ATUR) return ''; var bisaPutih = !!ATUR.info.putih;
    return '<div class="kbAtur"><div class="ats"><button type="button" data-l="tutupAtur" aria-label="Batal">' + W.ikon('silang') + '</button><b>Atur foto ID card</b></div><div class="isi">'
      + '<div class="bk"><canvas id="kbAturKv" width="752" height="936"></canvas></div>'
      + '<div class="tip">Geser & cubit 2 jari supaya pas: <b>kepala di atas, bahu kelihatan</b>. Foto cuma dipotong' + (bisaPutih ? ' & latarnya diputihkan' : '') + ', wajah & baju tidak diubah.</div>'
      + '<div class="tbl"><button type="button" data-l="aturZoom:-" aria-label="Perkecil">−</button><button type="button" data-l="aturZoom:+" aria-label="Perbesar">+</button><button type="button" data-l="aturZoom:0">Otomatis</button></div>'
      + (bisaPutih ? '<label class="kbCent"><input type="checkbox" id="kbAturPutih"' + (ATUR.putih ? ' checked' : '') + '> Latar putih</label>' : '<div class="tip">Latar terlalu ramai untuk diputihkan otomatis. Tetap bisa dipakai, atau foto ulang di depan dinding polos.</div>')
      + '<button type="button" class="tUtama" data-l="pakaiAtur">Pakai foto ini</button></div></div>';
  }
  function gambarAtur() { var cv = lapisEl && lapisEl.querySelector('#kbAturKv'), s = sumberAtur(); if (!cv || !s) return; WHL_IDCARD.gambarBingkai(cv.getContext('2d'), cv.width, cv.height, s, ATUR.at); }
  function pasangAtur() {
    var cv = lapisEl.querySelector('#kbAturKv'); if (!cv) return;
    WHL_IDCARD.pasangEditor(cv, function () { return ATUR ? { at: ATUR.at, sumber: sumberAtur() } : null; }, gambarAtur); gambarAtur();
  }
  function bukaAtur(form, f) {
    bacaFile(f).then(function (a) { return kecilkan(a, 1600, 0.92); }).then(WHL_IDCARD.muat).then(function (im) {
      if (FORM !== form) return; var info = WHL_IDCARD.siapkan(im);
      ATUR = { form: form, info: info, putih: !!(info.putih && info.sarankanPutih) }; ATUR.at = WHL_IDCARD.aturAwal(info); lapis();
    }).catch(function (e) { roti((e && e.message) || 'Foto tidak bisa dibaca.'); });
  }
  function pakaiAtur() {
    if (!ATUR) return; var A = ATUR, form = A.form, besar; ATUR = null;
    try { besar = WHL_IDCARD.potret(A.putih && A.info.putih ? A.info.putih : A.info.asli, A.at); } catch (e) { roti('Foto gagal diproses.'); lapis(); return; }
    kirimFoto(form, 'ID', Promise.all([besar, kecilkan(besar, 120, 0.6, true)]));
  }
  function buatKartu() {
    if (!U || !window.WHL_IDCARD) return; var id = U.id, o = U.o, f = fotoSrc(id, 'ID');
    if (U.foto.id === 'ada' && !f) return; /* foto masih dimuat: muatFoto memanggil lapis lagi */
    var qd = D && D.orang ? D.orang.filter(function (x) { return x.id === id; })[0] : null, jenisK = U.jenis === 'DRIVER' && !U.kartu && qd && qd.perusahaan && qd.perusahaan !== 'PT.WHL' ? 'VENDOR' : U.jenis; /* idcard-gaspol-3des */ /* driver vendor tanpa kartu GASPOL: tidak diubah */
    var key = [f.length, f.slice(-24), o.nama || U.namaSistem, o.jabatan, jenisK, U.kartu || ''].join('|'); if (KARTU[id] && KARTU[id].key === key) return;
    KARTU[id] = { key: key };
    WHL_IDCARD.kartu({ id: id, nama: o.nama || U.namaSistem, jabatan: o.jabatan || '', jenis: jenisK, kartu: U.kartu || '' }, f).then(function (r) { /* idcard-gaspol-3des */
      if (!KARTU[id] || KARTU[id].key !== key) return; KARTU[id] = { key: key, depan: r.depan, belakang: r.belakang };
      if (lapisEl && layar === 'kartu' && U && U.id === id) lapis();
    }).catch(function () { delete KARTU[id]; roti('Kartu gagal dibuat.'); });
  }
  function simpanKartu(sisi) {
    var k = U && KARTU[U.id]; if (!k || !k[sisi]) return;
    var nama = U.id + ' - ' + String(U.o.nama || U.namaSistem || '').toUpperCase() + ' - ' + (sisi === 'depan' ? 'DEPAN' : 'BELAKANG') + '.png', b64 = k[sisi].split(',')[1];
    if (window.WHL_BERKAS && window.WHL_BERKAS.buka) { window.WHL_BERKAS.buka(nama, b64, 'image/png').then(function () { roti('Kartu disimpan.'); }, function (e) { roti((e && e.message) || 'Gagal menyimpan.'); }); return; }
    var a = document.createElement('a'); a.href = k[sisi]; a.download = nama; document.body.appendChild(a); a.click(); a.remove();
  }
  function isiForm() {
    if (!FORM) return '';
    if (FORM.mode === 'driver') return isiFormDriver(); /* app-tambah-driver-29nov */
    var baru = FORM.mode === 'baru', idn = baru || FORM.bolehIdentitas, J = OPSI ? OPSI.jabatan.map(function (x) { return x.j; }) : ['TYREMAN', 'MEKANIK MAINTENANCE'];
    var h = '<div class="kbF">';
    h += baru ? '<div class="kbIdBaru">ID karyawan dibuat <b>otomatis</b> saat Simpan' + (OPSI && OPSI.idBerikut ? ' (perkiraan <b>' + esc(OPSI.idBerikut) + '</b>)' : '') + '. Tidak perlu diketik.' + (OPSI && OPSI.empBerikut ? ' Employee ID HR juga otomatis (perkiraan <b>' + esc(OPSI.empBerikut) + '</b>) kalau kotaknya dikosongkan.' : '') + '</div>' /* empid-otomatis-foto-staf-7des */
      : '<div class="kbIdBaru">Melengkapi <b>' + esc(FORM.id) + '</b>' + (idn ? '' : ' · nama & jabatan di sistem tidak diubah dari sini') + '</div>';
    h += kotakUnggah('KTP', '1. Foto KTP', 'Foto KTP lurus, terang, tidak silau. AI ' + (OPSI && OPSI.ai ? '(' + esc(OPSI.ai) + ') ' : '') + 'mengisi NIK, nama, lahir, alamat. Cek lagi sebelum simpan.');
    h += kotakUnggah('SIM', '2. Foto SIM' + (FORM.jenis === 'DRIVER' ? ' <span class="wajib">*</span>' : ' (kalau ada)'), 'No SIM, golongan, dan masa berlaku terisi otomatis.');
    h += kotakWajah();
    if (FORM.jenis !== 'DRIVER') h += kotakUnggah('KK', '4. Foto KK', 'Foto Kartu Keluarga lurus & terang. AI ' + (OPSI && OPSI.ai ? '(' + esc(OPSI.ai) + ') ' : '') + 'mengisi No KK. Cek lagi sebelum simpan.'); /* kk-rekening-2des */
    h += '<div class="kbH2">Isian (bisa dikoreksi)</div>';
    h += inp('nama', 'Nama lengkap (sesuai KTP)', { wajib: baru, dis: !idn && false, max: 60 });
    if (idn) h += inp('jabatan', 'Jabatan / divisi', { wajib: true, pilih: J });
    h += inp('panggilan', 'Nama panggilan', { max: 30 });
    h += '<div class="dua"><div>' + inp('hp', 'No HP (manual)', { wajib: baru, tipe: 'tel', num: true, max: 16 }) + '</div><div>' + inp('tglMasuk', 'Tgl masuk kerja (manual)', { wajib: baru, tipe: 'date' }) + '</div></div>';
    h += inp('nikKtp', 'NIK KTP (16 angka)', { tipe: 'text', num: true, max: 16 });
    if (FORM.jenis !== 'DRIVER') h += inp('noKk', 'No KK (16 angka)', { tipe: 'text', num: true, max: 16 }); /* kk-rekening-2des */
    h += '<div class="dua"><div>' + inp('ibu', 'Nama ibu kandung', { max: 60 }) + '</div><div>' + inp('hrId', FORM.mode === 'baru' ? 'Employee ID HR (kosongkan = otomatis' + (OPSI && OPSI.empBerikut ? ' ' + OPSI.empBerikut : '') + ')' : 'Employee ID HR (contoh 2026-040, magang 2026-011-M)', { max: 12 }) + '</div></div>'; /* master-karyawan-3des */
    h += '<div class="dua"><div>' + inp('tempatLahir', 'Tempat lahir', { max: 40 }) + '</div><div>' + inp('tglLahir', 'Tgl lahir', { tipe: 'date' }) + '</div></div>';
    h += '<div class="dua"><div>' + inp('jk', 'Jenis kelamin', { pilih: ['LAKI-LAKI', 'PEREMPUAN'] }) + '</div><div>' + inp('agama', 'Agama', { pilih: ['ISLAM', 'KRISTEN', 'KATOLIK', 'HINDU', 'BUDDHA', 'KONGHUCU'] }) + '</div></div>';
    h += inp('alamat', 'Alamat (sesuai KTP)', { panjang: true });
    h += '<div class="dua"><div>' + inp('noSim', 'No SIM', { max: 20 }) + '</div><div>' + inp('golSim', 'Gol SIM', { pilih: ['A', 'B1', 'B1 UMUM', 'B2', 'B2 UMUM', 'C'] }) + '</div></div>';
    h += inp('simBerlaku', 'SIM berlaku s/d', { tipe: 'date' });
    h += '<div class="dua"><div>' + inp('vendor', 'Vendor / perusahaan', { pilih: vendorPilih(OPSI) }) /* rekening-vendor-otomatis-12des */ + '</div><div>' + inp('kop', 'No KOP (kalau ada)', { max: 40 }) + '</div></div>';
    if (FORM.isi.kop) h += inp('kopBerlaku', 'KOP berlaku s/d', { tipe: 'date' });
    h += htmlKontak(); /* kontak-darurat-13des */
    if (driverWhl()) h += '<div class="kbH2">Rekening Bank</div><label>Bank</label><input class="isian" type="text" value="BCA" disabled aria-readonly="true" style="font-weight:800">'
      + inp('noRek', 'No rekening BCA (10 angka)', { wajib: true, tipe: 'text', num: true, max: 10 }) + inp('namaRek', 'Nama pemilik rekening', { max: 60 }); /* kk-rekening-2des: bank selalu BCA */
    h += inp('catatan', 'Catatan (boleh kosong)', { max: 200 }) + htmlRekBeda(); /* rekening-vendor-otomatis-12des */
    if (baru && FORM.namaSama) h += '<label class="kbCent"><input type="checkbox" id="kbOrangBeda"' + (FORM.orangBeda ? ' checked' : '') + '> Orang berbeda (nama sama dengan karyawan lain)</label>';
    if (FORM.galat) h += '<div class="kbGalat">' + esc(FORM.galat) + '</div>';
    var sibuk = FORM.kirim || Object.keys(FORM.proses).some(function (k) { return FORM.proses[k]; });
    h += '<div class="kbSimpan"><button type="button" class="tUtama" data-l="simpan"' + (sibuk ? ' disabled' : '') + ' style="width:100%;min-height:52px;margin:0">' + (FORM.kirim ? 'Menyimpan…' : baru ? 'Simpan & buat ID' : 'Simpan') + '</button></div></div>';
    return h;
  }
  var KF = { form: function () { return lapisEl && layar === 'form' ? FORM : null; }, opsi: function () { return OPSI; }, orang: function () { return U; }, daftar: function () { return D; }, inp: inp, lapis: lapis, roti: roti, panggil: panggil, foto: function (j) { return DOKF[j] ? isiFoto(j) + statusFoto(j) : ''; } /* fix-foto-kk-14des */ }; /* form-karyawan-lengkap-13des */
  /* kompres: tunggu gambar selesai dimuat (pelajaran foto nota putih 16 Nov) */
  function kecilkan(src, maks, q, persegi) {
    return new Promise(function (ok, gagal) {
      var im = new Image();
      im.onload = function () {
        try {
          var w = im.naturalWidth, hh = im.naturalHeight, sx = 0, sy = 0, sw = w, sh = hh;
          if (persegi) { var s0 = Math.min(w, hh); sx = (w - s0) / 2; sy = Math.max(0, (hh - s0) * 0.25); sw = sh = s0; }
          var s = Math.min(1, maks / Math.max(sw, sh)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(sw * s)); c.height = Math.max(1, Math.round(sh * s));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
          ok(c.toDataURL('image/jpeg', q));
        } catch (e) { gagal(e); }
      };
      im.onerror = function () { gagal(new Error('Foto tidak bisa dibaca. Coba foto lain.')); };
      im.src = src;
    });
  }
  function bacaFile(f) { return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { gagal(new Error('File tidak bisa dibaca.')); }; r.readAsDataURL(f); }); }
  function ubah(ev) {
    var t = ev.target; if (!t) return;
    if (t.id === 'kbGantiRek' && FORM) { FORM.gantiRek = t.checked ? FORM.rekBeda : ''; return; } /* rekening-vendor-otomatis-12des */
    if (t.id === 'kbOrangBeda' && FORM) { FORM.orangBeda = !!t.checked; return; }
    if (t.id === 'kbAturPutih' && ATUR) { ATUR.putih = !!t.checked; gambarAtur(); return; }
    if (t.getAttribute('data-k') && FORM) { FORM.isi[t.getAttribute('data-k')] = t.value; delete FORM.ai[t.getAttribute('data-k')]; if (/^(kop|vendor)$/.test(t.getAttribute('data-k')) /* rekening-vendor-otomatis-12des */) { if (t.getAttribute('data-k') === 'vendor') FORM.galat = ''; lapis(); } kartuForm(); return; } /* vendor-tanpa-rekening-14des */
    if (t.hasAttribute('data-fg')) { var fg = t.files && t.files[0]; t.value = ''; if (fg) gantiLangsung(fg); return; } /* fix-foto-kk-14des */
    var j = t.getAttribute('data-f'); if (!j || !FORM) return;
    var f = t.files && t.files[0]; t.value = ''; if (!f) return;
    if (!/^image\//.test(f.type || 'image/')) { roti('Pilih file foto.'); return; }
    var form = FORM;
    if (j === 'WAJAH') { if (window.WHL_IDCARD) bukaAtur(form, f); return; }
    kirimFoto(form, j, bacaFile(f).then(function (asli) {
      return Promise.all([kecilkan(asli, 1600, 0.85), j === 'ID' ? kecilkan(asli, 120, 0.6, true) : Promise.resolve('')]);
    }));
  }
  function kirimFoto(form, j, janji) {
    form.proses[j] = true; form.st[j] = null; form.galat = ''; if (lapisEl && FORM === form) lapis();
    janji.then(function (hs) {
      form.prev[j] = hs[0]; if (j === 'ID') form.mini = hs[1]; if (lapisEl && FORM === form) lapis();
      return panggil(form.mode === 'driver' ? 'pusatKbDriverUnggah' : 'pusatKbUnggah', [{ jenis: j, /* app-tambah-driver-29nov */ mime: 'image/jpeg', b64: hs[0].split(',')[1], baca: j !== 'ID' }], 120000);
    }).then(function (h) {
      form.proses[j] = false;
      if (!h || !h.ok) { form.st[j] = ['mrh', (h && h.pesan) || 'Gagal mengunggah.']; }
      else {
        form.foto[j.toLowerCase()] = h.fileId; var beda = orangLain(form, h.baca); if (h.baca) { form.bacaan = form.bacaan || {}; form.bacaan[j] = { baca: h.baca, dulu: Object.assign({}, form.isi) }; } /* fix-foto-kk-14des */
        var n = 0;
        if (h.baca) Object.keys(h.baca).forEach(function (k) { if (k.charAt(0) === '_' || !h.baca[k] || ISIAN.indexOf(k) < 0) return; if (k === 'nama' && form.mode === 'lengkapi' && !form.bolehIdentitas && form.isi.nama && j === 'SIM') return; if (!form.isi[k] || form.ai[k] || k === 'nikKtp' || k === 'noSim') { if (form.isi[k] !== h.baca[k]) n++; form.isi[k] = h.baca[k]; form.ai[k] = 1; } });
        form.st[j] = [h.baca ? 'ok' : j === 'ID' ? 'ok' : 'blm', j === 'ID' ? '✓ Foto tersimpan.' : h.baca ? '✓ ' + (h.pesanAi || 'Terbaca.') + ' ' + n + ' isian diisi AI.' + (h.baca._cek ? ' ' + h.baca._cek : '') + (h.baca._catatan ? ' (' + h.baca._catatan + ')' : '') : '✓ Foto tersimpan. ' + (h.pesanAi || 'Isi manual.')];
        if (beda) form.st[j] = ['mrh', beda]; /* fix-foto-kk-14des */
        if (R.getar) R.getar('sukses');
      }
      if (lapisEl && FORM === form) lapis();
    }).catch(function (e) { form.proses[j] = false; form.st[j] = ['mrh', (e && e.message) || 'Sinyal putus, coba lagi.']; if (lapisEl && FORM === form) lapis(); });
  }
  function ketik(ev) {
    var t = ev.target; if (!t) return;
    if (t.id === 'kbCari') { F.cari = t.value; var g = lapisEl.querySelector('#kbGrid'); if (g) g.innerHTML = htmlGrid(); return; }
    var k = t.getAttribute('data-k'); if (k && FORM) { FORM.isi[k] = t.value; delete FORM.ai[k]; if (k === 'hp' || k === 'darHp') kdIngat(); /* kontak-darurat-13des */ }
  }
  /* kapital dibuat saat keluar kolom (BUKAN tiap ketikan: keyboard HP menghapus teks) */
  function kapitalkan(ev) { var t = ev.target; if (!t || !t.classList || !t.classList.contains('kapital') || !FORM) return; var v = String(t.value || '').toUpperCase(); if (v !== t.value) t.value = v; var k = t.getAttribute('data-k'); if (k) FORM.isi[k] = v; }
  function simpan() {
    if (!FORM || FORM.kirim) return;
    if (FORM.mode === 'driver') { simpanDriver(); return; } /* app-tambah-driver-29nov */
    var form = FORM, isi = {};
    ISIAN.forEach(function (k) { var v = String(form.isi[k] == null ? '' : form.isi[k]).trim(); isi[k] = /^(tglLahir|tglMasuk|simBerlaku|kopBerlaku|hp|nikKtp)$/.test(k) ? v : v.toUpperCase(); });
    if (form.mode === 'lengkapi' && !form.bolehIdentitas) delete isi.jabatan;
    var kurang = [];
    if (form.mode === 'baru') { if (isi.nama.length < 3) kurang.push('Nama lengkap'); if (!isi.jabatan) kurang.push('Jabatan'); if (!isi.hp) kurang.push('No HP'); if (!isi.tglMasuk) kurang.push('Tgl masuk'); }
    isi.noKk = isi.noKk.replace(/\D/g, ''); var rekW = driverWhl(); if (rekW) { isi.noRek = isi.noRek.replace(/\D/g, ''); if (!isi.namaRek) isi.namaRek = isi.nama; } else { delete isi.noRek; delete isi.namaRek; } /* kk-rekening-2des */ /* vendor-tanpa-rekening-14des */
    if (window.WHL_KFORM) kurang = kurang.concat(window.WHL_KFORM.rapi(form, isi)); /* form-karyawan-lengkap-13des */
    if (isi.noKk && isi.noKk.length !== 16) kurang.push('No KK harus 16 angka'); if (!rekW) { /* tanpa rekening */ } else if (!isi.noRek) kurang.push('No rekening BCA'); else if (isi.noRek.length !== 10) kurang.push('No rekening BCA harus 10 angka');
    if (isi.nikKtp && isi.nikKtp.replace(/\D/g, '').length !== 16) kurang.push('NIK KTP harus 16 angka');
    kurang = kurang.concat(kdRapi(form, isi)); /* kontak-darurat-13des */
    if (kurang.length) { form.galat = 'Belum lengkap: ' + kurang.join(', ') + '.'; lapis(); return; }
    form.kirim = true; form.galat = ''; lapis();
    panggil('pusatKbSimpan', [{ mode: form.mode, id: form.id || '', isi: isi, foto: form.foto, mini: form.mini, orangBeda: !!form.orangBeda, gantiRek: form.gantiRek || '' /* rekening-vendor-otomatis-12des */ }], 90000).then(function (h) {
      form.kirim = false;
      form.rekBeda = h && h.rekBeda ? isi.noRek : ''; form.gantiRek = ''; /* rekening-vendor-otomatis-12des */
      if (!h || !h.ok) { form.galat = (h && h.pesan) || 'Gagal simpan.'; if (h && h.namaSama) form.namaSama = true; if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); if (lapisEl && FORM === form) lapis(); return; }
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan + (h.kurang && h.kurang.length ? ' Masih kurang: ' + h.kurang.join(', ') + '.' : ''));
      Object.keys(FOTO).forEach(function (k) { if (k.indexOf(h.id + '|') === 0) delete FOTO[k]; });
      if (window.WHL_SIDIK && form.foto && form.foto.id && form.prev && form.prev.ID) window.WHL_SIDIK.setelahSimpan(sesi(), h.id, form.prev.ID, form.foto.id, roti); /* absen-foto-karyawan-baru-24nov */
      FORM = null; OPSI = null; muatOpsi(); muat(false); bukaOrang(h.id);
    }).catch(function (e) { form.kirim = false; form.galat = (e && e.message) || 'Sinyal putus. Data belum tersimpan, coba lagi.'; if (lapisEl && FORM === form) lapis(); });
  }

  /* ---------- pratinjau ID card (tampilan saja; kartu cetak tetap dari skrip IDCardWHL) ---------- */
  function isiKartu() {
    if (!U) return '';
    if (window.WHL_IDCARD) {
      var k = KARTU[U.id], f0 = fotoSrc(U.id, 'ID'), h0 = '<div class="kbKartuJadi">' + (k && k.depan ? '<img src="' + k.depan + '" alt="ID card depan" data-l="lihatKartu:depan"><img src="' + k.belakang + '" alt="ID card belakang" data-l="lihatKartu:belakang">' : '<div style="grid-column:1/-1">' + W.memuat(2) + '<div class="kbKosong">Membuat kartu…</div></div>') + '</div>';
      if (k && k.depan) h0 += '<div class="kbAksi"><button type="button" class="kbBtn2" data-l="simpanKartu:depan">' + W.ikon('unduh') + 'Simpan depan</button><button type="button" class="kbBtn2" data-l="simpanKartu:belakang">' + W.ikon('unduh') + 'Simpan belakang</button></div>';
      if (!f0) h0 += '<div class="kbKurang" style="margin-top:10px">' + (U.foto.id === 'KARTU' ? 'Foto dari kartu GASPOL belum bisa dipakai di sini.' : U.foto.id ? 'Foto ID card sedang dimuat…' : 'Foto ID card belum ada.') + ' Tekan <b>Ambil foto wajah</b>: cukup foto wajah, kartu jadi otomatis.</div>';
      return h0 + '<div class="kbJml" style="text-align:center;margin-top:10px">Kartu dibuat otomatis dari data + foto (desain resmi WHL, QR ke profil ' + esc(U.id) + '). Ketuk kartu untuk memperbesar. Cetak banyak sekaligus tetap bisa lewat Ekspor → Paket ID card.</div>';
    }
    var o = U.o, f = fotoSrc(U.id, 'ID'), jab = o.jabatan || '-';
    return '<div class="kbIdc"><div class="ka">PT. WHALE HOLDER LOGISTIC<small>COAL HAULING · MINING LOGISTICS</small></div><div class="kbPita">KARTU IDENTITAS KARYAWAN</div><div class="fo">' + (f ? '<img src="' + f + '" alt="">' : esc(inisial(o.nama || U.namaSistem))) + '</div>'
      + '<div class="nm">' + esc(o.nama || U.namaSistem) + '</div><div class="jb">' + esc(jab) + '</div><div class="nk">NIK KARYAWAN</div><div class="id">' + esc(U.id) + '</div></div>'
      + '<div class="kbJml" style="text-align:center">Pratinjau sederhana. Kartu cetak (depan + QR profil di belakang) dibuat dari menu Ekspor → Paket ID card lalu skrip IDCardWHL di laptop.</div>'
      + (f ? '' : '<div class="kbKurang">Foto ID card belum ada. Tekan Lengkapi → 3. Foto ID card.</div>');
  }

  /* ---------- EKSPOR ---------- */
  function bukaEkspor(jenis) { layar = 'ekspor'; EK = { jenis: jenis, semua: false, tandai: true, hasil: null, galat: '' }; lapis(); }
  function jalankanEkspor() {
    if (!EK || ekMuat) return; ekMuat = true; EK.galat = ''; EK.hasil = null; lapis();
    var e = EK;
    panggil('pusatKbEkspor', [{ jenis: e.jenis, semua: e.semua, tandai: e.tandai }], 120000).then(function (h) {
      ekMuat = false; if (!h || !h.ok) e.galat = (h && h.pesan) || 'Ekspor gagal.'; else e.hasil = h;
      if (lapisEl && EK === e) lapis();
    }).catch(function (x) { ekMuat = false; e.galat = (x && x.message) || 'Sinyal putus.'; if (lapisEl) lapis(); });
  }
  function isiEkspor() {
    if (!EK) return ''; var k = EK.jenis === 'kimper', h = '';
    h += '<div class="kbUp"><h3>' + (k ? 'Siap tempel ke DATA KIMPER' : 'ZIP foto dan data ID card') + '</h3><div class="kc">' + (k
      ? 'Baris siap tempel ke tab DATA KIMPER (file xlsx di Drive). Kolom A–R; kolom rumus (UMUR, SISA WAKTU) dikosongkan → salin rumus dari baris di atasnya. App TIDAK menulis ke xlsx.'
      : 'ZIP berisi karyawan.csv (ID, nama, jabatan) + foto ID card, disimpan di folder Drive privat. Unduh ke laptop lalu jalankan skrip <b>buat_idcard_karyawan_baru.py</b> di IDCardWHL → PNG + PDF cetak (biasa & MIRROR).') + '</div>'
      + '<label class="kbCent"><input type="checkbox" data-e="semua"' + (EK.semua ? ' checked' : '') + '> ' + (k ? 'Semua staf yang punya data (bukan cuma karyawan baru yang belum diekspor)' : 'Semua staf berfoto (termasuk yang sudah pernah diekspor)') + '</label>'
      + '<label class="kbCent"><input type="checkbox" data-e="tandai"' + (EK.tandai ? ' checked' : '') + '> Tandai ' + (k ? 'sudah diekspor ke Kimper' : 'sudah dicetak') + '</label>'
      + '<button type="button" class="tUtama" data-l="jalanEkspor" style="width:100%;margin-top:12px"' + (ekMuat ? ' disabled' : '') + '>' + (ekMuat ? 'Menyiapkan…' : 'Buat sekarang') + '</button></div>';
    if (EK.galat) h += '<div class="kbGalat">' + esc(EK.galat) + '</div>';
    var H = EK.hasil;
    if (H && H.jenis === 'kimper') h += '<div class="kbUp"><h3>' + H.jumlah + ' baris</h3>' + (H.jumlah ? '<textarea class="isian kbTsv" id="kbTsv" readonly>' + esc(H.tsv) + '</textarea><button type="button" class="kbBtn2" data-l="salin" style="width:100%;margin-top:8px">' + W.ikon('kertas') + 'Salin semua</button>' : '<div class="kc">Tidak ada karyawan baru yang belum diekspor.</div>') + '</div>';
    if (H && H.jenis === 'idcard') h += '<div class="kbUp"><h3>' + H.jumlah + ' kartu siap</h3><div class="kc">' + esc(H.nama) + '<br>' + esc((H.ids || []).join(', ')) + '</div><button type="button" class="tUtama" data-l="bukaZip" style="width:100%;margin-top:10px">Buka di Drive (unduh ZIP)</button></div>';
    return h;
  }

  /* ---------- app-tambah-driver-29nov: DRIVER BARU / UBAH DRIVER ----------
   * Satu simpan -> DATA KARYAWAN + REGISTER ID + KARTU DRIVER (GASPOL / Input DO / uang jalan) + DATA KIMPER (antre ±1-15 mnt).
   * Server: KaryawanDriverBaru.gs (pusatKbDriverOpsi / Unggah / Simpan / Sinkron / Info). Gagal sebagian = "BELUM SINKRON" + tombol Coba lagi. */
  var ISIAN_DRV = ['noRek', 'namaRek', /* rekening-vendor-otomatis-12des */ 'nama', 'panggilan', 'nikKtp', 'tempatLahir', 'tglLahir', 'jk', 'agama', 'golDarah', 'kawin', 'alamat', 'hp', 'tglMasuk', 'noSim', 'golSim', 'simBerlaku', 'vendor', 'kop', 'kopBerlaku', 'catatan', 'darNama', 'darHub', 'darHp', 'email' /* kontak-darurat-13des */];
  function muatDriverOpsi() {
    return panggil('pusatKbDriverOpsi', [], 40000).then(function (h) { if (h && h.ok) { DOPSI = h; gambarSantai(); } return DOPSI; }).catch(function () { return null; });
  }
  /* driver-baru-mtb-22des: perkiraan ID yang datang belakangan tidak memutus ketikan; form digambar ulang sesudah keluar dari kotak isian */
  function gambarSantai() {
    if (!lapisEl || (layar !== 'daftar' && layar !== 'form')) return; var a = document.activeElement;
    if (a && lapisEl.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { setTimeout(gambarSantai, 1200); return; }
    lapis();
  }
  function muatDriverInfo(id) {
    panggil('pusatKbDriverInfo', [id], 40000).then(function (h) { if (h && h.ok) { DINFO[id] = h; if (lapisEl && U && U.id === id && layar === 'detail') lapis(); } }).catch(function () { /* info saja */ });
  }
  function ringkasSinkron(t) {
    t = String(t || ''); var b = t.split(' · '); if (/^MENYIMPAN/.test(t)) return 'Simpan terputus sebelum sinkron selesai.';
    var r = b.slice(4).join(' · '); return r || b.slice(1, 4).join(' · ');
  }
  function htmlBelumSinkron() {
    var L = (DOPSI && DOPSI.belumSinkron) || []; if (!L.length) return '';
    return '<div class="kbKurang kbBelum"><b>' + L.length + ' driver BELUM SINKRON</b> ke GASPOL / register / Kimper. Data di Data karyawan aman; tekan Coba lagi.'
      + L.map(function (p) { return '<div class="bs"><span>' + esc(p.nama) + ' · ' + esc(p.id) + '<small>' + esc(ringkasSinkron(p.sinkron)) + '</small></span><button type="button" class="kbBtn2" data-l="sinkronDriver:' + esc(p.id) + '">Coba lagi</button></div>'; }).join('') + '</div>';
  }
  function htmlDriverInfo() {
    if (!U || U.jenis !== 'DRIVER' || !bolehDriver()) return '';
    var I = DINFO[U.id]; if (!I) return '<div class="kbJml"><span class="putar"></span> Memeriksa sambungan GASPOL…</div>';
    if (I.tanpaKartu && !I.perluSinkron) return '<div class="kbSink ok"><b>' + (I.vendor ? 'Driver vendor · tidak perlu kartu GASPOL' : 'Belum punya kartu GASPOL') + '</b><small>' + (I.vendor ? 'Data tersimpan di Data karyawan & DATA KIMPER. Kartu GASPOL & register tidak dipakai untuk driver vendor.' : 'Data tersimpan. Kartu dibuat lewat tombol Buatkan kartu driver.') + '</small></div>'; /* sinkron-tanpa-kartu-4des */
    var ok = !I.perluSinkron;
    return '<div class="kbSink ' + (ok ? 'ok' : 'blm') + '"><b>' + (ok ? 'Tersambung GASPOL' : 'BELUM SINKRON') + '</b> · kartu ' + esc(I.idKartu || '-') + (I.lambung ? ' · ' + esc(I.lambung) : '')
      + '<small>' + esc(I.sinkron ? ringkasSinkron(I.sinkron) : I.milikApp ? '' : 'Driver dari GASPOL. Ubah di sini ikut memperbarui kartu GASPOL & DATA KIMPER.') + '</small>'
      + (ok && I.idKartu ? '<small>Uang jalan di tablet GASPOL ' + esc(tempat()) + ': pindai QR ID card atau ketik nomor kartu ' + esc(I.idKartu) + '.' + (I.lambung ? '' : ' Unit (lambung) di kartu belum diisi: isi lewat Ubah data driver.') + '</small>' : '')
      + (ok && U.kurang && U.kurang.length ? '<small>Nama, panggilan, unit & NIK WHL sudah dari kartu GASPOL. Yang masih kurang (' + U.kurang.length + ') adalah data pribadi dari KTP / SIM / KK, diisi admin atau HR dari dokumen asli lewat Ubah data driver. Kartu GASPOL tidak menyimpan data itu.</small>' : '') /* profil-site-driver-19des */
      + (I.perluSinkron ? '<button type="button" class="tUtama" data-l="sinkronDriver:' + esc(U.id) + '">Coba sinkron lagi</button>' : '') + '</div>';
  }
  function bukaDriver(sub) {
    var isi = { tglMasuk: (DOPSI && DOPSI.hariIni) || (OPSI && OPSI.hariIni) || '', vendor: 'PT.WHL' }, I = U ? DINFO[U.id] : null;
    if (sub === 'ubah' && U) { ISIAN_DRV.forEach(function (k) { isi[k] = U.o[k] || ''; }); if (!isi.nama) isi.nama = U.namaSistem; isi.lambung = (I && I.lambung) || U.lambung || ''; if (I && I.panggilan && !isi.panggilan) isi.panggilan = I.panggilan; }
    FORM = { mode: 'driver', sub: sub, id: sub === 'ubah' && U ? U.id : '', jenis: 'DRIVER', isi: isi, ai: {}, foto: {}, prev: {}, proses: {}, st: {}, mini: '', orangBeda: false, kirim: false, galat: '' };
    if (sub === 'ubah' && U && fotoSrc(U.id, 'ID')) FORM.prev.ID = fotoSrc(U.id, 'ID'); /* fix-foto-kk-14des */
    layar = 'form'; lapis(); if (!DOPSI) muatDriverOpsi();
  }
  function isiFormDriver() {
    var baru = FORM.sub === 'baru', Sk = (DOPSI && DOPSI.saklar) || {}, mati = ['REGISTER', 'KARTU', 'KIMPER'].filter(function (t) { return Sk[t] === false; });
    var h = '<div class="kbF">';
    h += baru ? '<div class="kbIdBaru">ID driver dibuat <b>otomatis</b> saat Simpan' + (DOPSI ? ' (perkiraan <b>' + esc(DOPSI.idBerikut) + '</b> · kartu GASPOL <b>' + esc(DOPSI.kartuBerikut) + '</b>)' : '') + (diMtb() ? '. Begitu tersimpan langsung bisa dipakai: <b>ID card</b> (kartunya langsung tampil), <b>uang jalan</b>, <b>kasbon</b>, Input DO, dan GASPOL. Gaji muncul sesudah ada tripnya.</div>' : '. Langsung masuk Data karyawan, GASPOL (tablet, Input DO, uang jalan), REGISTER ID & DATA KIMPER.</div>') /* driver-baru-mtb-22des */
      : '<div class="kbIdBaru">Mengubah <b>' + esc(FORM.id) + '</b>' + (U && U.kartu ? ' · kartu ' + esc(U.kartu) : '') + '. Perubahan ikut ke GASPOL & DATA KIMPER (baris yang sama).</div>';
    if (mati.length) h += '<div class="kbKurang">Sinkron ke <b>' + esc(mati.join(', ')) + '</b> sedang dimatikan: data tetap tersimpan, ditandai BELUM SINKRON.</div>';
    h += kotakUnggah('KTP', '1. Foto KTP', 'Foto KTP lurus, terang. AI ' + (DOPSI && DOPSI.ai ? '(' + esc(DOPSI.ai) + ') ' : '') + 'mengisi NIK, nama, lahir, alamat. Cek lagi sebelum simpan.');
    h += kotakUnggah('SIM', '2. Foto SIM <span class="wajib">*</span>', 'No SIM, golongan, dan masa berlaku terisi otomatis.');
    h += kotakWajah();
    h += '<div class="kbH2">Data driver (bisa dikoreksi)</div>';
    h += inp('nama', 'Nama lengkap (sesuai KTP)', { wajib: true, max: 60 });
    h += inp('panggilan', 'Nama panggilan / nama di DO', { max: 30 });
    h += inp('nikKtp', 'NIK KTP (16 angka)', { wajib: baru, num: true, max: 16 });
    h += '<div class="dua"><div>' + inp('tempatLahir', 'Tempat lahir', { max: 40 }) + '</div><div>' + inp('tglLahir', 'Tgl lahir', { wajib: baru, tipe: 'date' }) + '</div></div>';
    h += '<div class="dua"><div>' + inp('jk', 'Jenis kelamin', { pilih: ['LAKI-LAKI', 'PEREMPUAN'] }) + '</div><div>' + inp('tglMasuk', 'Tgl masuk kerja', { wajib: baru, tipe: 'date' }) + '</div></div>';
    h += '<div class="dua"><div>' + inp('noSim', 'No SIM', { wajib: baru, max: 20 }) + '</div><div>' + inp('golSim', 'Gol SIM', { pilih: ['B1', 'B1 UMUM', 'B2', 'B2 UMUM', 'A', 'C'] }) + '</div></div>';
    h += inp('simBerlaku', 'SIM berlaku s/d', { wajib: baru, tipe: 'date' });
    h += '<div class="dua"><div>' + inp('lambung', 'Lambung (kalau sudah ada)', { max: 20, list: 'kbdLambung' }) + '</div><div>' + inp('hp', 'No HP', { tipe: 'tel', num: true, max: 16 }) + '</div></div>';
    h += '<datalist id="kbdLambung">' + ((DOPSI && DOPSI.lambung) || []).map(function (l) { return '<option value="' + esc(l) + '">'; }).join('') + '</datalist>';
    h += '<div class="dua"><div>' + inp('kop', 'No KOP / Kimper (kalau ada)', { max: 40 }) + '</div><div>' + inp('vendor', 'Vendor / perusahaan', { pilih: vendorPilih(DOPSI || OPSI) }) /* rekening-vendor-otomatis-12des */ + '</div></div>';
    if (FORM.isi.kop) h += inp('kopBerlaku', 'KOP berlaku s/d', { tipe: 'date' });
    h += inp('alamat', 'Alamat (sesuai KTP)', { panjang: true });
    h += htmlKontak(); /* kontak-darurat-13des */
    if (driverWhl()) h += '<div class="kbH2">Rekening gaji (khusus driver PT WHL)</div><label>Bank</label><input class="isian" type="text" value="BCA" disabled aria-readonly="true" style="font-weight:800">'
      + inp('noRek', 'No rekening BCA (10 angka, boleh menyusul)', { tipe: 'text', num: true, max: 10 }) + inp('namaRek', 'Nama pemilik rekening', { max: 60 }); /* rekening-vendor-otomatis-12des */
    h += inp('catatan', 'Catatan (boleh kosong)', { max: 200 }) + htmlRekBeda();
    if (FORM.namaSama) h += '<label class="kbCent"><input type="checkbox" id="kbOrangBeda"' + (FORM.orangBeda ? ' checked' : '') + '> Orang berbeda (nama sama / mirip driver lain)</label>';
    if (FORM.galat) h += '<div class="kbGalat">' + esc(FORM.galat) + '</div>';
    var sibuk = FORM.kirim || Object.keys(FORM.proses).some(function (k) { return FORM.proses[k]; });
    h += '<div class="kbSimpan"><button type="button" class="tUtama kbDrvBaru" data-l="simpan"' + (sibuk ? ' disabled' : '') + ' style="width:100%;min-height:52px;margin:0">' + (FORM.kirim ? 'Menyimpan & sinkron…' : baru ? 'Simpan & buat ID driver' : 'Simpan & sinkron') + '</button></div></div>';
    return h;
  }
  function simpanDriver() {
    var form = FORM, isi = {}, baru = form.sub === 'baru', kurang = [];
    ISIAN_DRV.forEach(function (k) { var v = String(form.isi[k] == null ? '' : form.isi[k]).trim(); isi[k] = /^(tglLahir|tglMasuk|simBerlaku|kopBerlaku|hp|nikKtp)$/.test(k) ? v : v.toUpperCase(); });
    var lambung = String(form.isi.lambung || '').trim().toUpperCase();
    if (!driverWhl()) { delete isi.noRek; delete isi.namaRek; } else { isi.noRek = isi.noRek.replace(/\D/g, ''); if (isi.noRek && isi.noRek.length !== 10) kurang.push('No rekening BCA harus 10 angka'); if (!isi.noRek) delete isi.namaRek; else if (!isi.namaRek) isi.namaRek = isi.nama; } /* rekening-vendor-otomatis-12des */
    if (window.WHL_KFORM) kurang = kurang.concat(window.WHL_KFORM.rapi(form, isi)); /* form-karyawan-lengkap-13des */
    if (isi.nama.length < 3) kurang.push('Nama lengkap');
    if (baru) { [['nikKtp', 'NIK KTP'], ['tglLahir', 'Tgl lahir'], ['tglMasuk', 'Tgl masuk'], ['noSim', 'No SIM'], ['simBerlaku', 'SIM berlaku']].forEach(function (x) { if (!isi[x[0]]) kurang.push(x[1]); }); if (!form.foto.id) kurang.push('Foto wajah (ID card)'); }
    if (isi.nikKtp && isi.nikKtp.replace(/\D/g, '').length !== 16) kurang.push('NIK KTP harus 16 angka');
    kurang = kurang.concat(kdRapi(form, isi)); /* kontak-darurat-13des */
    if (kurang.length) { form.galat = 'Belum lengkap: ' + kurang.join(', ') + '.'; lapis(); return; }
    form.kirim = true; form.galat = ''; lapis();
    panggil('pusatKbDriverSimpan', [{ mode: form.sub, id: form.id || '', isi: isi, lambung: lambung, foto: form.foto, mini: form.mini, orangBeda: !!form.orangBeda, gantiRek: form.gantiRek || '' /* rekening-vendor-otomatis-12des */ }], 90000).then(function (h) {
      form.kirim = false;
      form.rekBeda = h && h.rekBeda ? isi.noRek : ''; form.gantiRek = ''; /* rekening-vendor-otomatis-12des */
      if (!h || !h.ok) { form.galat = (h && h.pesan) || 'Gagal simpan.'; if (h && h.namaSama) form.namaSama = true; if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); if (lapisEl && FORM === form) lapis(); return; }
      if (R.bunyi) R.bunyi(h.perluSinkron ? 'gagal' : 'sukses'); roti(h.pesan);
      Object.keys(FOTO).forEach(function (k) { if (k.indexOf(h.id + '|') === 0) delete FOTO[k]; }); delete DINFO[h.id];
      if (window.WHL_SIDIK && form.foto && form.foto.id && form.prev && form.prev.ID) window.WHL_SIDIK.setelahSimpan(sesi(), h.id, form.prev.ID, form.foto.id, roti);
      FORM = null; DOPSI = null; muatDriverOpsi(); muat(false); kabarkan(); if (baru && diMtb() && !h.perluSinkron) KE_KARTU = h.id; /* driver-baru-mtb-22des */
      if (baru && h.perluSinkron) { layar = 'daftar'; U = null; lapis(); } else bukaOrang(h.id);
    }).catch(function (e) { form.kirim = false; form.galat = (e && e.message) || 'Sinyal putus. Cek daftar: kalau driver sudah muncul, jangan simpan dua kali.'; if (lapisEl && FORM === form) lapis(); });
  }
  function sinkronLagi(id) {
    roti('Menyinkronkan ' + id + '…');
    panggil('pusatKbDriverSinkron', [id], 90000).then(function (h) {
      roti((h && h.pesan) || 'Sinkron gagal.'); delete DINFO[id]; DOPSI = null; muatDriverOpsi(); kabarkan(); /* driver-baru-mtb-22des */
      if (U && U.id === id) muatDriverInfo(id); else if (h && h.ok && !h.perluSinkron) muat(false);
    }).catch(function (e) { roti((e && e.message) || 'Sinyal putus, coba lagi.'); });
  }

  /* ---------- karyawan-nonaktif-30nov: NONAKTIFKAN / AKTIFKAN LAGI ----------
   * Server KaryawanNonaktif.gs: pusatKbNonaktif [token, {id, aksi, alasan, ket, tgl}] · pusatKbNonaktifSinkron [token, id]. Konfirmasi 2 langkah. */
  var ALASAN_NON = [['RESIGN', 'Resign'], ['PHK', 'PHK'], ['PINDAH PERUSAHAAN', 'Pindah perusahaan'], ['MENINGGAL', 'Meninggal'], ['LAINNYA', 'Lainnya']];
  var STATUS_REG = { RESIGN: 'RESIGN', PHK: 'PHK', 'PINDAH PERUSAHAAN': 'RESIGN', MENINGGAL: 'MENINGGAL', LAINNYA: 'NONAKTIF' };
  function bolehNonaktif() { var X = API.Pusat; return boleh() && !!(X.punya && X.punya('pusatKbNonaktif')); }
  function hariIniLokal() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function ringkasNon(t) { t = String(t || ''); if (/^MENYIMPAN/.test(t)) return 'Simpan terputus sebelum sinkron selesai.'; var b = t.split(' · '); return b.slice(5).join(' · ') || b.slice(1, 5).join(' · '); }
  function htmlStatusNon() {
    if (!D || !D.ringkas || D.ringkas.nonaktif == null) return '';
    var h = ''; /* pilihan Aktif / Nonaktif / Semua ada di lembar Saring */
    var L = (D.nonBelum || []); if (L.length && bolehNonaktif()) h += '<div class="kbKurang kbBelum"><b>' + L.length + ' nonaktif / aktif lagi BELUM SINKRON</b>' + L.map(function (p) { return '<div class="bs"><span>' + esc(p.nama) + ' · ' + esc(p.id) + '<small>' + esc(ringkasNon(p.sinkron)) + '</small></span><button type="button" class="kbBtn2" data-l="sinkronNon:' + esc(p.id) + '">Coba lagi</button></div>'; }).join('') + '</div>';
    return h;
  }
  function htmlNonaktifInfo() {
    if (!U) return ''; var h = '';
    if (U.resign) h += '<div class="kbNonBan"><b>RESIGN</b> ' + (U.nonaktif && U.nonaktif.tgl ? 'sejak ' + esc(tglID(U.nonaktif.tgl)) : '(tanggal tidak tercatat)') + '<small>Tercatat di tab DATA KARYAWAN RESIGN (DATA KIMPER)' + (U.resign.vendor && U.resign.vendor !== 'PT.WHL' ? ' · vendor ' + esc(U.resign.vendor) : '') + '.' + (U.resign.bisaAktif ? ' Kalau kerja lagi: tekan Aktifkan lagi (ID sama).' : '') + '</small></div>'; /* driver-resign-app-4des */
    else if (U.nonaktif) h += '<div class="kbNonBan"><b>NONAKTIF</b> sejak ' + esc(tglID(U.nonaktif.tgl) || '-') + '<small>' + esc(String(U.nonaktif.alasan || '').split(' · ').join(' · ')) + '. ID ' + esc(U.id) + ' tidak akan dipakai orang lain.' + (U.kartu ? ' Kartu GASPOL ' + esc(U.kartu) + ' ditutup.' : '') + '</small></div>';
    var S = U.nonSinkron; if (S && S.perlu) h += '<div class="kbSink blm"><b>BELUM SINKRON</b> ' + (U.nonaktif ? 'nonaktif' : 'aktif lagi') + '<small>' + esc(ringkasNon(S.teks)) + '</small>' + (bolehNonaktif() ? '<button type="button" class="tUtama" data-l="sinkronNon:' + esc(U.id) + '">Coba sinkron lagi</button>' : '') + '</div>';
    return h;
  }
  function htmlTombolNon() {
    if (!U || !bolehNonaktif()) return '';
    return '<div class="kbH2">Status karyawan</div>' + (U.resign && !U.resign.bisaAktif ? '<div class="kbIdBaru">Staf / mekanik dari tab RESIGN: aktifkan lewat Tambah karyawan atau admin.</div>' : U.nonaktif ? '<button type="button" class="tUtama" data-l="aktifkan" style="width:100%;min-height:50px;margin:0">Aktifkan lagi (ID sama)</button>'
      : '<button type="button" class="kbBtnMrh" data-l="nonaktifkan">Nonaktifkan ' + (U.jenis === 'DRIVER' ? 'driver' : 'karyawan') + '</button>');
  }
  function bukaNon(aksi) { if (!U) return; NON = { aksi: aksi, langkah: 1, alasan: '', ket: '', tgl: hariIniLokal(), kirim: false, galat: '' }; layar = 'nonaktif'; lapis(); }
  function simpanIsianNon() { if (!NON || !lapisEl) return; var k = lapisEl.querySelector('#kbNonKet'), t = lapisEl.querySelector('#kbNonTgl'); if (k) NON.ket = String(k.value || '').trim().toUpperCase(); if (t) NON.tgl = t.value; }
  function lanjutNon() {
    if (!NON) return; simpanIsianNon(); var g = [];
    if (NON.aksi === 'nonaktif') { if (!NON.alasan) g.push('pilih alasan'); if (NON.alasan === 'LAINNYA' && NON.ket.length < 3) g.push('isi keterangan'); if (!NON.tgl) g.push('isi tanggal keluar'); }
    NON.galat = g.length ? 'Belum lengkap: ' + g.join(', ') + '.' : ''; if (!g.length) NON.langkah = 2; lapis();
  }
  function isiNonaktif() {
    if (!NON || !U) return '';
    var nm = U.o.nama || U.namaSistem, non = NON.aksi === 'nonaktif', h = '<div class="kbF">';
    if (NON.langkah === 1) {
      if (non) {
        h += '<div class="kbIdBaru">Data & riwayat (DO, uang jalan, absen, kasbon) <b>tetap ada</b>. ID <b>' + esc(U.id) + '</b> tidak akan dipakai orang lain.</div>';
        h += '<label>Alasan <span class="wajib">*</span></label><div class="kbAlasan">' + ALASAN_NON.map(function (a) { return '<button type="button" class="kbChip' + (NON.alasan === a[0] ? ' on' : '') + '" data-l="alasanNon:' + a[0] + '">' + esc(a[1]) + '</button>'; }).join('') + '</div>';
        h += '<label for="kbNonKet">Keterangan' + (NON.alasan === 'LAINNYA' ? ' <span class="wajib">*</span>' : ' (boleh kosong)') + '</label><input class="isian kapital" id="kbNonKet" maxlength="200" value="' + esc(NON.ket) + '" autocomplete="off" autocapitalize="characters">';
        h += '<label for="kbNonTgl">Tanggal keluar <span class="wajib">*</span></label><input class="isian" type="date" id="kbNonTgl" value="' + esc(NON.tgl) + '">';
      } else {
        h += '<div class="kbIdBaru">Aktif lagi dengan ID yang <b>SAMA</b> (' + esc(U.id) + ')' + (U.kartu ? ', kartu GASPOL ' + esc(U.kartu) + ' dibuka lagi' : '') + (U.resign ? '. Untuk driver bekas (tab RESIGN) yang kerja lagi.' + (U.kartu ? '' : ' Belum punya kartu GASPOL: sesudah aktif, buat lewat "Buatkan kartu driver".') : '. Pakai ini kalau salah nonaktif.') + '</div>'; /* driver-resign-app-4des */
        h += '<label for="kbNonKet">Keterangan (boleh kosong)</label><input class="isian kapital" id="kbNonKet" maxlength="200" value="' + esc(NON.ket) + '" autocomplete="off" autocapitalize="characters">';
      }
      if (NON.galat) h += '<div class="kbGalat">' + esc(NON.galat) + '</div>';
      h += '<div class="kbSimpan"><button type="button" class="' + (non ? 'kbBtnMrh' : 'tUtama') + '" data-l="nonLanjut" style="width:100%;min-height:52px;margin:0">Lanjut</button></div>';
    } else {
      var al = (ALASAN_NON.filter(function (a) { return a[0] === NON.alasan; })[0] || ['', ''])[1];
      h += '<div class="kbYakin"><b>' + (non ? 'Yakin menonaktifkan ' : 'Yakin mengaktifkan lagi ') + esc(nm) + '?</b>' + (non ? '<div>Alasan: <b>' + esc(al) + '</b>' + (NON.ket ? ' · ' + esc(NON.ket) : '') + ' · keluar <b>' + esc(tglID(NON.tgl)) + '</b></div>' : '') + '<ul>'
        + (non ? ['Data karyawan: <b>NONAKTIF</b> (tetap bisa dilihat, abu-abu)', U.kartu ? 'Kartu GASPOL <b>' + esc(U.kartu) + '</b> ditutup: hilang dari tablet, Input DO & uang jalan' : '', 'REGISTER ID: <b>' + esc(STATUS_REG[NON.alasan] || 'NONAKTIF') + '</b>, ID ' + esc(U.id) + ' tidak dipakai lagi', 'Login App ditolak', 'DATA KIMPER: pindah ke tab RESIGN']
          : ['Data karyawan: <b>AKTIF</b>', U.kartu ? 'Kartu GASPOL <b>' + esc(U.kartu) + '</b> dibuka lagi' : '', 'REGISTER ID: AKTIF lagi (ID sama)', 'Login App dibuka lagi (PIN lama)', 'DATA KIMPER: disalin ke daftar aktif, baris di tab RESIGN ditandai <b>AKTIF LAGI</b> (tidak dihapus)']).filter(String).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>';
      if (NON.galat) h += '<div class="kbGalat">' + esc(NON.galat) + '</div>';
      h += '<div class="kbDua2"><button type="button" class="kbBtn2" data-l="nonBatal"' + (NON.kirim ? ' disabled' : '') + '>Kembali</button><button type="button" class="' + (non ? 'kbBtnMrh' : 'tUtama') + '" data-l="nonYa"' + (NON.kirim ? ' disabled' : '') + ' style="margin:0;min-height:50px">' + (NON.kirim ? 'Menyimpan & sinkron…' : non ? 'Ya, nonaktifkan' : 'Ya, aktifkan lagi') + '</button></div>';
    }
    return h + '</div>';
  }
  function kirimNon() {
    var n = NON, d = { id: U.id, aksi: n.aksi, alasan: n.alasan, ket: n.ket, tgl: n.tgl }; n.kirim = true; n.galat = ''; lapis();
    panggil('pusatKbNonaktif', [d], 90000).then(function (h) {
      n.kirim = false;
      if (!h || !h.ok) { n.galat = (h && h.pesan) || 'Gagal.'; if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); if (lapisEl && NON === n) lapis(); return; }
      if (R.bunyi) R.bunyi(h.perluSinkron ? 'gagal' : 'sukses'); roti(h.pesan);
      NON = null; muat(false); bukaOrang(h.id);
    }).catch(function (e) { n.kirim = false; n.galat = (e && e.message) || 'Sinyal putus. Cek dulu statusnya sebelum mengulang.'; if (lapisEl && NON === n) lapis(); });
  }
  function sinkronNon(id) {
    roti('Menyinkronkan ' + id + '…');
    panggil('pusatKbNonaktifSinkron', [id], 90000).then(function (h) { roti((h && h.pesan) || 'Sinkron gagal.'); muat(false); if (U && U.id === id && layar === 'detail') bukaOrang(id); })
      .catch(function (e) { roti((e && e.message) || 'Sinyal putus, coba lagi.'); });
  }

  /* ---------- klik ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-l],[data-e]'); if (!b) return;
    if (b.hasAttribute('data-e')) { if (EK) EK[b.getAttribute('data-e')] = !!b.checked; return; }
    var a = b.getAttribute('data-l'), i = a.indexOf(':'), n = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (n === 'kembali') { kembali(); return; }
    if (n === 'tutupLihat') { if (LIHAT && LIHAT.sibuk) return; if (ev.target === b || b.tagName === 'BUTTON') { LIHAT = null; lapis(); } return; }
    if (n === 'segar') { muat(true); return; }
    if (n === 'lembar') { bukaLb(v); return; }
    if (n === 'semuaOrang') { TAMPIL = 9999; lapis(); return; }
    if (n === 'bersih') { F.status = 'AKTIF'; F.kurang = F.vendorBaru = false; F.pt = F.divisi = ''; lapis(); return; }
    if (n === 'jenis') { var JN = ['SEMUA', 'STAF', 'DRIVER'], beda = JN.indexOf(v) - JN.indexOf(F.jenis); if (!beda) return; F.jenis = v; TAMPIL = 40; lapis(beda > 0 ? 1 : -1); return; }
    if (n === 'status') { F.status = v; lapis(); return; } /* karyawan-nonaktif-30nov */
    if (n === 'nonaktifkan') { bukaNon('nonaktif'); return; }
    if (n === 'aktifkan') { bukaNon('aktif'); return; }
    if (n === 'alasanNon') { simpanIsianNon(); if (NON) NON.alasan = v; lapis(); return; }
    if (n === 'nonLanjut') { lanjutNon(); return; }
    if (n === 'nonBatal') { if (NON && !NON.kirim) NON.langkah = 1; lapis(); return; }
    if (n === 'nonYa') { if (NON && !NON.kirim) kirimNon(); return; }
    if (n === 'sinkronNon') { sinkronNon(v); return; }
    if (n === 'lengkapi' && U && U.nonaktif) { roti('Karyawan NONAKTIF. Aktifkan lagi dulu kalau mau mengubah data.'); return; }
    if (n === 'divisi') { F.divisi = v; lapis(); return; }
    if (n === 'buatKartu') { var lb = document.getElementById('kvdLambung'), lbv = lb ? String(lb.value || '').toUpperCase().trim() : ''; b.disabled = true; b.textContent = 'Membuat kartu…'; /* kvd-cepat-3des */
      panggil('pusatKbDriverSimpan', [{ mode: 'kartu', id: v, lambung: lbv, isi: {} }], 60000).then(function (h) { roti((h && h.pesan) || 'Gagal.'); if (h && h.ok) { layar = 'daftar'; U = null; muat(true); } else { b.disabled = false; b.textContent = 'Buatkan kartu driver'; } }).catch(function (e) { roti((e && e.message) || 'Sinyal putus.'); b.disabled = false; b.textContent = 'Buatkan kartu driver'; }); return; }
    if (n === 'pt') { F.pt = v; lapis(); return; } if (n === 'vendorBaru') { F.vendorBaru = !F.vendorBaru; lapis(); return; } /* kimper-app-cek-3des */
    if (n === 'kurang') { F.kurang = !F.kurang; lapis(); return; }
    if (n === 'orang') { DARI = b.closest('.w3-kartu') || b; bukaOrang(v); return; }
    if (n === 'baru') { bukaBaru(); return; }
    if (n === 'driverBaru') { bukaDriver('baru'); return; } /* app-tambah-driver-29nov */
    if (n === 'sinkronDriver') { sinkronLagi(v); return; }
    if (n === 'lengkapi') { if (U && U.jenis === 'DRIVER' && bolehDriver()) bukaDriver('ubah'); else bukaLengkapi(); return; }
    if (n === 'kartu') { layar = 'kartu'; lapis(); return; }
    if (n === 'lihat') { var s = fotoSrc(U && U.id, v); if (s) { if (window.WHL_ZOOM) WHL_ZOOM.lupakan(); LIHAT = { src: s, judul: DOKF[v][1], j: v }; lapis(); } return; }
    if (n === 'lihatBaru') { if (FORM && FORM.prev[v]) { if (window.WHL_ZOOM) WHL_ZOOM.lupakan(); LIHAT = { src: FORM.prev[v], judul: DOKF[v][1] + ' (foto baru)', j: v, baru: true }; lapis(); } return; } /* fix-foto-kk-14des */
    if (/^kf[A-Z]/.test(n)) { klikKelola(n, v); return; }
    if (n === 'ulangFoto') { muatFoto(v); tampilFoto(U && U.id, v); return; }
    if (n === 'tutupAtur') { ATUR = null; lapis(); return; }
    if (n === 'aturZoom') { if (!ATUR) return; if (v === '0') ATUR.at = WHL_IDCARD.aturAwal(ATUR.info); else WHL_IDCARD.zoom({ at: ATUR.at, sumber: sumberAtur() }, v === '+' ? 1.25 : 0.8); gambarAtur(); return; }
    if (n === 'pakaiAtur') { pakaiAtur(); return; }
    if (n === 'lihatKartu') { var kk = U && KARTU[U.id]; if (kk && kk[v]) { if (window.WHL_ZOOM) WHL_ZOOM.lupakan(); LIHAT = { src: kk[v], judul: 'ID card ' + v }; lapis(); } return; }
    if (n === 'simpanKartu') { simpanKartu(v); return; }
    if (n === 'simpan') { simpan(); return; }
    if (n === 'rekDriver' || n === 'rekVendor') { if (window.WHL_REKDRV) window.WHL_REKDRV[n === 'rekDriver' ? 'buka' : 'bukaVendor'](CTX, function () { if (!lapisEl) return; if (n === 'rekVendor') { OPSI = null; DOPSI = null; muatOpsi(); if (bolehDriver()) muatDriverOpsi(); } else muat(false); }); return; } /* rekening-vendor-otomatis-12des */
    if (n === 'cetakSatu') { if (U && window.WHL_IDCETAK) window.WHL_IDCETAK.buka(CTX, { ids: [U.id] }); return; } /* driver-baru-mtb-22des */
    if (n === 'cetakId') { if (window.WHL_IDCETAK) window.WHL_IDCETAK.buka(CTX); return; } /* app-cetak-idcard-27nov */
    if (n === 'ekspor') { bukaEkspor(v); return; }
    if (n === 'jalanEkspor') { jalankanEkspor(); return; }
    if (n === 'bukaZip') { if (EK && EK.hasil && EK.hasil.url && CTX && CTX.bukaWeb) CTX.bukaWeb(EK.hasil.url); return; }
    if (n === 'salin') { var t = lapisEl.querySelector('#kbTsv'); if (!t) return; var ok = function () { roti('Disalin. Tempel di sel A baris kosong DATA KIMPER.'); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(ok, function () { t.select(); document.execCommand('copy'); ok(); }); else { t.select(); document.execCommand('copy'); ok(); } return; }
  }
  /** Keluar / ganti akun: buang semua data pribadi dari memori. */
  function lupakan() { if (window.WHL_KFORM) window.WHL_KFORM.lupakan(); /* form-karyawan-lengkap-13des */ if (window.WHL_REKDRV) window.WHL_REKDRV.lupakan(); /* rekening-vendor-otomatis-12des */ if (window.WHL_IDCETAK) window.WHL_IDCETAK.lupakan(); /* app-cetak-idcard-27nov */ if (window.WHL_SIDIK) window.WHL_SIDIK.lupakan(); EKOR = {}; SAMPAH = null; D = null; OPSI = null; DOPSI = null; DINFO = {}; /* app-tambah-driver-29nov */ NON = null; /* karyawan-nonaktif-30nov */ U = null; FORM = null; EK = null; FOTO = {}; LIHAT = null; ATUR = null; KARTU = {}; tutupLb(); if (lapisEl) { try { lapisEl.remove(); } catch (e) { /* */ } lapisEl = null; } }

  window.WHL_KARYAWAN = { boleh: boleh, buka: buka, pramuat: pramuat, /* driver-baru-mtb-22des */ kembali: kembali, lupakan: lupakan, ekspor: function () { return { semua: D ? D.orang : [], /* ekspor-formulir-13des */ L: D ? D.orang.filter(cocok) : [], F: F, S: sesi(), ctx: CTX }; } /* karyawan-ekspor-2des: daftar yang sedang tampil */, _uji: { sayaBoleh: sayaBoleh, cocok: cocok, F: F } };
})();
