/* WHL App — PERJALANAN DINAS di Kehadiran (perjalanan-dinas-9des, Hesti 9 Des 2026; Reza: "Tambahkan Perjalanan dinas ... langsung jadi pdf mentahnya ..
 * trus nanti bisa upload lagi lampiran yang sudah ada ttd nya (mintakan ttd ke adel dan bos steven manual)").
 * perdin-sambung-absen-13des (Reza 13 Des): bagian pengeluaran dibuang; HRD Terima / Tolak di "Daftar HRD"; diterima = tanggalnya otomatis tercatat di absensi.
 * Server: DASHBOARD PerjalananDinas.gs  pusatPerdin(token, aksi, data)  aksi awal|simpan|lampiran|lihat|batal|hrd|putus|ubahtgl|cabut|ulang.
 * Alur: isi form -> Buat PDF (dibuat di HP lewat lib/perdin-pdf.js, TTD kosong) -> TTD basah Adel + Pak Steven -> Unggah lampiran TTD.
 * gaya-a-perdin-15des (Gudi): tampilan gaya A dari WHL_3D. Fungsi server, isi kiriman, cid, validasi, PDF, dan hak TIDAK berubah.
 * Status: DRAF -> MENUNGGU TTD -> TTD DIUNGGAH -> DITERIMA / DITOLAK. Tombol keputusan hanya untuk peran hrd (server yang memeriksa), lainnya lihat saja.
 * Kartu tampil hanya kalau pusatPing memuat pusatPerdin (server sudah dipasang) dan bukan driver.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, FN = 'pusatPerdin';
  var CTX = null, lapisEl = null, lihatEl = null, TAB = 'form', AWAL = null, HRD = null, F = null, CID = '', sibuk = false, PESAN = '', galat = '', batalYakin = '', SIAPA = '', UNGGAH_ID = '', PIL = null, KERJA_ID = '', PAD = null, padEl = null, EKSPOR_ID = '', GAGAL = {}; /* perdin-ttd-app-17des */
  var FIN = {}, BUKA_FIN = ''; /* perdin-ttd-pdf-22des: berkas PDF final yang sudah dipilih HRD tapi belum terkirim, per nomor perdin */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function punya() { return !!(API && API.Pusat && API.Pusat.asli && API.Pusat.asli() && API.Pusat.punya(FN)); }
  function boleh(S) { S = S || sesi(); return !!(S && S.user && S.user.peran !== 'driver') && punya(); }
  function panggil(aksi, data, ms) { var S = sesi(); return API.Pusat.panggil(FN, [S && S.tokenPusat, aksi, data || null], ms || 45000); }
  function hariAntara(a, b) { var x = Date.parse(a + 'T00:00:00Z'), y = Date.parse((b || a) + 'T00:00:00Z'); return isFinite(x) && isFinite(y) ? Math.round((y - x) / 864e5) + 1 : 0; }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : '-'; }
  function cidBaru() { return 'PD' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function cekSiapa() { var S = sesi(), k = S && S.user ? String(S.user.nrp || S.user.id || '') : ''; if (k !== SIAPA) { SIAPA = k; AWAL = null; HRD = null; F = null; CID = ''; GAGAL = {}; FIN = {}; BUKA_FIN = ''; tutupPad(); HAL = ''; SUK = null; PIL = null; } }

  /* ---------- pustaka PDF dimuat saat perlu (dari <template id="muatNanti">, ?v= sidik ikut buat-pwa) ---------- */
  var JANJI_LIB = null;
  function muatLib() {
    if (window.WHL_PDN_PDF) return Promise.resolve(window.WHL_PDN_PDF);
    if (JANJI_LIB) return JANJI_LIB;
    var src = 'lib/perdin-pdf.js?v=' + encodeURIComponent((window.WHL_KONFIG || {}).VERSI || '1');
    try { var t = document.getElementById('muatNanti'), isi = t && (t.content || t), s0 = isi && isi.querySelector('script[src^="lib/perdin-pdf.js"]'); if (s0) src = s0.getAttribute('src'); } catch (e) { /* pakai bawaan */ }
    JANJI_LIB = new Promise(function (ok, gagal) {
      var s = document.createElement('script'); s.src = src; s.async = false;
      s.onload = function () { window.WHL_PDN_PDF ? ok(window.WHL_PDN_PDF) : gagal(new Error('Pustaka PDF belum siap.')); };
      s.onerror = function () { JANJI_LIB = null; try { s.remove(); } catch (e) { /* */ } gagal(new Error('Pustaka PDF gagal dimuat. Cek internet lalu coba lagi.')); };
      document.body.appendChild(s);
    });
    return JANJI_LIB;
  }
  function bukaPdf(d) { return bukaPdfJanji(d).catch(function (e) { roti((e && e.message) || 'PDF gagal dibuat.'); }); }
  function bukaPdfJanji(d) { /* perdin-ttd-app-17des: gagal diteruskan ke pemanggil supaya pesannya menetap */
    return muatLib().then(function (L) {
      var nama = 'Perjalanan-Dinas-' + String(d.nama || '').replace(/[^A-Za-z0-9]+/g, '-').slice(0, 30) + '-' + (d.id || 'draf') + (d.belum ? '-PRATINJAU' : '') + '.pdf';
      var b64 = L.keB64(L.pdf(d));
      if (window.WHL_BERKAS) return window.WHL_BERKAS.buka(nama, b64, 'application/pdf');
      var a = document.createElement('a'); a.href = 'data:application/pdf;base64,' + b64; a.download = nama; document.body.appendChild(a); a.click(); a.remove();
    });
  }

  /* ---------- gaya A (gaya-a-perdin-15des): bahan dari whl3d.css, di sini hanya yang khas Perjalanan Dinas ---------- */
  var W = window.WHL_3D, TAHAN = 0, ATAS = false, HAL = '', SUK = null, SUKD = null, SARING = '';
  function gaya() {
    if (document.getElementById('pdGaya')) return; var st = document.createElement('style'); st.id = 'pdGaya';
    st.textContent = '.pdLapis .w3-kotak{padding:16px;min-width:0;box-sizing:border-box}.pdLapis h3{margin:0 0 12px;font-size:17px;font-weight:800;letter-spacing:-.2px}.pdLapis .w3-total>b i{font-style:normal;font-size:21px;letter-spacing:0}.pdLapis .w3-total>b.teks{font-size:26px;letter-spacing:-.6px;line-height:1.2}.pdLapis .w3-kubus{margin-top:14px}.pdLapis .w3-pesan{margin:0 0 14px}.pdLapis .w3-kotak .w3-pesan{margin:12px 0 0}.pdLapis .w3-chips{margin-bottom:12px}'
      + '.pdLb{display:block;font-size:13.5px;font-weight:700;color:var(--w3-rd);margin:16px 2px 7px}.pdLb i{font-style:normal;font-size:12px;font-weight:800;color:var(--tMerah);margin-left:5px}.pdLapis .w3-isian{font-family:inherit;min-width:0}.pdDua{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.pdKet{font-size:13.5px;color:var(--w3-rd);line-height:1.55}.pdKet b{color:var(--w3-tk)}.pdPsn{min-height:20px;margin:12px 2px 0;font-size:14px;font-weight:700;color:var(--tMerah)}.pdPsn:empty{min-height:0;margin:0}.pdMrh{color:var(--tMerah)!important}'
      /* kartu pegawai dengan lubang tali */
      + '.pdId{position:relative;overflow:hidden;border-radius:24px;padding:34px 16px 16px;margin-bottom:14px;color:#fff;background:linear-gradient(150deg,var(--w3-u1),var(--w3-u2) 58%,var(--w3-u3));box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 6px 0 var(--w3-u3),0 18px 24px -12px rgba(8,30,70,.6)}.pdId:before{content:"";position:absolute;top:13px;left:50%;width:54px;height:10px;margin-left:-27px;border-radius:9px;background:var(--w3-bg);box-shadow:0 2px 3px rgba(0,0,0,.45) inset}.pdId .or{display:flex;gap:13px;align-items:center}.pdId .or b{font-size:17.5px;color:#fff}.pdId .tx small{color:rgba(255,255,255,.88)!important}.pdId .br{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:14px}.pdId .br span{background:rgba(255,255,255,.15);border-radius:13px;padding:8px 11px;font-size:14px;font-weight:700;overflow-wrap:anywhere}.pdId .br small{display:block;font-size:12.5px;font-weight:600;color:rgba(255,255,255,.88)}.pdId p{margin:12px 0 0;font-size:13px;color:rgba(255,255,255,.9)}'
      /* tiket perjalanan: dua lembar kalender dengan garis jalan */
      + '.pdTk{display:grid;grid-template-columns:minmax(0,1fr) 62px minmax(0,1fr);gap:6px;align-items:center}.pdKl{position:relative;display:block;text-align:center;border-radius:20px;overflow:hidden;background:var(--w3-kr);box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr),0 5px 0 var(--w3-tebal);cursor:pointer}.pdKl small{display:block;font-size:12.5px;font-weight:800;color:#fff;padding:6px 4px;background:linear-gradient(180deg,#e2554f,#b3201c)}.pdKl b{display:block;font-size:36px;line-height:1.1;letter-spacing:-1.2px;padding-top:7px;font-weight:800;color:var(--w3-tk)}.pdKl em{display:block;font-style:normal;font-size:13px;font-weight:700;color:var(--w3-rd);padding:1px 4px 10px}.pdKl input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px}.pdKl:focus-within{outline:3px solid var(--w3-tt);outline-offset:2px}.pdJl{text-align:center;font-size:13px;font-weight:800;color:var(--w3-tk);line-height:1.2}.pdJl i{display:block;height:0;border-top:3px dashed var(--w3-tp);margin:7px 0}.pdJl.salah{color:var(--tMerah)}'
      /* kartu pengajuan */
      + '.pdK{width:100%;display:block!important;text-align:left!important;margin-bottom:13px;padding:15px 15px 13px!important;border-radius:24px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2))!important;box-shadow:var(--w3-timbul)}.pdK .k1{display:flex;gap:12px;align-items:center}.pdK .tgl{display:block;margin:12px 0 4px;font-size:14.5px;font-weight:700}.pdK .tgl em{font-style:normal;color:var(--w3-rd);font-weight:600}.pdK .w3-tahap{margin-top:12px}.pdLm{flex:none;width:52px;height:54px;border-radius:15px;text-align:center;display:grid;align-content:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1.5px 0 rgba(255,255,255,.5) inset,0 4px 0 var(--w3-u3)}.pdLm b{font-size:22px;line-height:1;display:block;color:#fff}.pdLm small{font-size:12px!important;font-weight:700;color:#fff!important}'
      + '.pdTb{display:grid;grid-template-columns:repeat(auto-fit,minmax(138px,1fr));gap:10px;margin-top:14px}.pdTb>*{min-height:50px;box-sizing:border-box;display:flex!important;align-items:center;justify-content:center;gap:7px;text-align:center!important;border-radius:16px;padding:6px 12px!important;font-weight:800;font-size:14px;line-height:1.2;cursor:pointer;color:var(--w3-tk);background:var(--w3-kr)!important;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr),0 3px 0 var(--w3-tebal)}.pdTb>.utama{color:#fff!important;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))!important;box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3)}.pdTb>.merah{color:var(--tMerah)!important}.pdTb>*:active{transform:translateY(3px)}.pdTb svg{width:20px}.pdTb>:disabled{opacity:.6}'
      + '.pdLapis .w3-sukses .pdTb{max-width:400px;margin:16px auto 0}.w3-sukses .pdTb>*{background:rgba(255,255,255,.16)!important;color:#fff!important;box-shadow:0 1px 0 rgba(255,255,255,.35) inset,0 4px 0 rgba(0,0,0,.3)!important}.pdLihat{position:fixed;inset:0;z-index:9999;background:rgba(3,9,20,.94)!important;display:flex;flex-direction:column;color:#fff}.pdLihat .ats{display:flex;align-items:center;gap:12px;padding:calc(12px + env(safe-area-inset-top)) 14px 12px}.pdLihat .ats button{width:48px;height:48px;flex:none;border-radius:50%;border:0;display:grid;place-items:center;color:#fff;background:rgba(255,255,255,.2);box-shadow:0 1px 0 rgba(255,255,255,.35) inset}.pdLihat .ats svg{width:24px}.pdLihat .ats b{font-size:16px;color:#fff!important}.pdLihat .gb{flex:1;min-height:0;overflow:auto;display:flex;align-items:center;justify-content:center;padding:8px 14px calc(20px + env(safe-area-inset-bottom))}.pdLihat img{max-width:100%;max-height:100%;object-fit:contain;background:#fff;border-radius:14px}'
      /* perdin-ttd-app-17des: kotak TTD jari, tetap PUTIH dengan tinta hitam juga di tema gelap */
      + '.pdAkW{margin:-3px 0 16px}.pdAkW .pdTb{margin-top:0}.pdAkW .pdPsn{margin:8px 4px 0}.pdTr{margin:8px 4px 0!important;font-size:13px!important}.w3-kotak .pdAkW{margin:14px 0 0}'
      + '.pdKanvas{position:relative;background:#fff;border:2px dashed #9aa3b5;border-radius:20px;height:230px;margin:14px 0 6px;touch-action:none;overflow:hidden;box-shadow:inset 0 3px 8px rgba(0,0,0,.1),0 4px 0 var(--w3-tebal)}.pdKanvas canvas{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none;cursor:crosshair}'
      + '.pdKanvas .gr{position:absolute;left:18px;right:18px;bottom:54px;border-bottom:1px solid #b9c0cc;pointer-events:none}.pdKanvas .hint{position:absolute;left:0;right:0;top:42%;text-align:center;color:#8a93a6;font-size:15px;font-weight:700;pointer-events:none}.pdKanvas.ada .hint{display:none}.pdKanvas .x{position:absolute;left:18px;bottom:58px;font-size:18px;font-weight:800;color:#b9c0cc;pointer-events:none}'
      + '.pdPad .pdTb{margin-top:10px;grid-template-columns:repeat(2,minmax(0,1fr))}.pdPad .pdTb>:disabled{opacity:.45}.pdPad .w3-dasar>:disabled{opacity:.6}'
      + '@media(min-width:900px){.pdKol{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:16px;align-items:start}.pdGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px;align-items:start}}@media(max-width:350px){.pdLapis .w3-tahap>span{font-size:12px}.pdTk{grid-template-columns:minmax(0,1fr) 50px minmax(0,1fr)}.pdKl b{font-size:31px}}';
    document.head.appendChild(st);
  }
  /* perdin-ttd-pdf-22des: status DITERIMA tidak diganti; SELESAI / menunggu PDF final cuma dibaca dari ada tidaknya PDF final */
  function finalOn() { return !!(AWAL && AWAL.final); }
  function dok(x) { return finalOn() && x && x.status === 'DITERIMA' ? (x.final ? 'SELESAI' : 'TUNGGU') : ''; }
  function jmlFinal() { return !finalOn() ? 0 : HRD && !HRD.muat && HRD.ok !== false ? HRD.list.filter(function (q) { return dok(q) === 'TUNGGU'; }).length : AWAL.perluFinal || 0; }
  function chip(s, x, hrd) { if (dok(x)) return !hrd ? W.lencana('Clear', 'hijau') : x.final ? W.lencana('Selesai', 'hijau') : W.lencana('Tunggu PDF final'); return s === 'DITERIMA' ? W.lencana('Diterima', 'hijau') : s === 'DITOLAK' ? W.lencana('Ditolak', 'merah') : s === 'DIBATALKAN' ? W.lencana('Dibatalkan', 'merah') : s === 'TTD DIUNGGAH' ? W.lencana('Menunggu HRD', 'biru') : s === 'MENUNGGU TTD' ? W.lencana('Menunggu TTD') : s === 'DRAF' ? W.lencana('Draf', 'abu') : W.lencana(s || '-', 'merah'); }
  /** Langkah kertas: formulir, TTD, HRD */
  function tahapPd(s, x, hrd) { if (hrd && finalOn() && s !== 'DITOLAK' && s !== 'DIBATALKAN') return W.tahap(['Formulir', 'TTD', 'HRD', 'PDF final'], s === 'DRAF' ? 0 : s === 'MENUNGGU TTD' ? 1 : s === 'DITERIMA' ? (x && x.final ? 4 : 3) : 2); var k = s === 'DRAF' ? 0 : s === 'MENUNGGU TTD' ? 1 : s === 'DITERIMA' ? 3 : 2; return W.tahap(['Formulir', 'TTD', 'HRD'], k, { gagal: s === 'DITOLAK' || s === 'DIBATALKAN' }); }
  function tglBln(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/), B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']; return m ? [+m[3], B[+m[2] - 1], m[1]] : ['-', '', '']; }
  function rentangT(a, b) { var x = tglBln(a), y = tglBln(b); return x[0] + (x[1] !== y[1] || x[2] !== y[2] ? ' ' + x[1] + (x[2] !== y[2] ? ' ' + x[2] : '') : '') + (a === b ? ' ' + y[1] : ' - ' + y[0] + ' ' + y[1]) + ' ' + y[2]; }

  /* ---------- kartu di Kehadiran (dipanggil app.js gambarAbsen; kartuHadir = fungsi kartu yang sama dengan Izin/Lembur) ---------- */
  function kartuHtml(kartuHadir) {
    cekSiapa(); if (!AWAL && !MUAT_AWAL) muatAwal(false);
    var L = (AWAL && AWAL.list) || [], tunggu = L.filter(function (x) { return x.status === 'MENUNGGU TTD' || x.status === 'DITOLAK'; }).length, putus = (AWAL && AWAL.perluPutus) || 0;
    var tombol = '<div class="hdTombol"><button type="button" class="tUtama" data-pd-buka="form">Buat formulir</button><button type="button" class="tKecil" data-pd-buka="saya">Riwayat saya' + (tunggu ? ' (' + tunggu + ')' : '') + '</button></div>'
      + (AWAL && AWAL.bolehHrd ? '<div class="hdTombol" style="margin-top:8px"><button type="button" class="tKecil" data-pd-buka="hrd">Daftar perjalanan dinas (HRD)' + (putus ? ' · ' + putus + ' menunggu' : '') + (AWAL.final && AWAL.perluFinal ? ' · ' + AWAL.perluFinal + ' PDF final' : '') + '</button></div>' : '');
    var fitur = ttdApp() ? ['Isi formulir lalu <b>tanda tangan langsung di layar HP</b>, tanpa cetak.', 'Diverifikasi <b>Adel (HRD)</b> di App.', finalOn() ? 'Sesudah diverifikasi: <b>clear</b>. Tanggalnya tercatat di absensi, <b>tidak perlu absen</b>. TTD Pak Steven dan PDF final diurus HRD.' : 'Sesudah diverifikasi: <b>Export PDF</b> ber-TTD untuk diteruskan ke Pak Steven, bisa di-export ulang dari Riwayat. Tanggalnya tercatat di absensi, <b>tidak perlu absen</b>.'] : ['Isi formulir, tekan <b>Buat PDF</b>: PDF siap cetak dengan kolom TTD kosong.', 'Minta TTD <b>Adel (HRD)</b> dan <b>Pak Steven</b>, lalu unggah foto / PDF yang sudah ber-TTD.', 'Sesudah diterima HRD, tanggalnya otomatis tercatat di absensi: <b>tidak perlu absen</b>.'];
    if (typeof kartuHadir === 'function') return kartuHadir('peta', 'Perjalanan Dinas', (ttdApp() ? 'Formulir perjalanan dinas, TTD di App, PDF terverifikasi HRD.' : 'Formulir perjalanan dinas jadi PDF, TTD manual.'), fitur, tombol);
    return '<div class="kartu"><b>Perjalanan Dinas</b>' + tombol + '</div>';
  }
  var MUAT_AWAL = false;
  function muatAwal(gambar) {
    MUAT_AWAL = true;
    return panggil('awal', null, 30000).then(function (h) {
      MUAT_AWAL = false;
      if (h && h.login === false) { galat = 'Sesi habis. Keluar lalu masuk lagi.'; if (lapisEl) lapis(); return; }
      if (!h || h.ok === false) { galat = (h && h.pesan) || 'Perjalanan dinas belum bisa dimuat.'; if (lapisEl) lapis(); return; }
      var lama = AWAL; AWAL = h; galat = '';
      if (lapisEl) lapis(); else if (gambar !== false || (!lama && h.bolehHrd)) { if (CTX && CTX.perbarui) CTX.perbarui(); }
    }, function (e) { MUAT_AWAL = false; galat = (e && e.message) || 'Tidak tersambung.'; if (lapisEl) lapis(); });
  }

  /* ---------- lapis ---------- */
  function lapis() {
    if (TAHAN) return;
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis pdLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('input', ketik);
    }
    if (SUK) { if (!lapisEl.hasAttribute('data-suk')) { lapisEl.setAttribute('data-suk', '1'); lapisEl.innerHTML = W.sukses(SUK); } return; } lapisEl.removeAttribute('data-suk');
    var siap = AWAL && AWAL.nyala !== false, hrd = TAB === 'hrd', x = siap && HAL ? (hrd ? cariHrd(HAL) : cari(HAL)) : null, dasar = '';
    if (HAL && siap && !x && !(hrd && HRD && HRD.muat)) HAL = '';
    var hal = !siap ? '-' : HAL && x ? 'rinci' : TAB, g = lapisEl.querySelector('.w3-gulir'), y = g && !ATAS && lapisEl.getAttribute('data-hal') === hal ? g.scrollTop : 0; lapisEl.setAttribute('data-hal', hal);
    var isi = galat && !AWAL ? W.gagal({ judul: 'Perjalanan dinas belum bisa dimuat', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-p="ulang"' } })
      : !AWAL ? W.memuat(3)
      : AWAL.nyala === false ? W.kosong({ gambar: 'peta', ikon: 'peta', judul: 'Belum dibuka', ket: AWAL.pesan || 'Perjalanan dinas belum dibuka.' })
      : hal === 'rinci' ? rinciHtml(x, hrd) : '';
    if (siap && hal !== 'rinci') {
      var T = [['form', F && F.id ? 'Ubah ' + F.id.slice(-4) : 'Formulir'], ['saya', 'Riwayat']]; if (AWAL.bolehHrd) T.push(['hrd', 'Daftar HRD']);
      var dalam = TAB === 'hrd' ? isiHrd() : TAB === 'saya' ? isiSaya() : isiForm();
      isi = W.tab(T.map(function (t) { return { t: t[1], n: t[0] === 'hrd' ? AWAL.perluPutus || 0 : 0, attr: 'data-p="tab:' + t[0] + '"' }; }), T.map(function (t) { return t[0]; }).indexOf(TAB)) + '<div class="w3-kubus"><div>' + dalam + '</div></div>';
      if (TAB === 'form') dasar = W.bawah([{ html: sibuk && ttdApp() ? '<span class="putar"></span> Menyimpan…' : 'Simpan draf', attr: 'data-p="draf"', jenis: 'kedua', mati: sibuk }, ttdApp() ? { t: 'Tanda tangan & kirim', attr: 'data-p="kirimTtd"', mati: sibuk } : { html: sibuk ? '<span class="putar"></span> Menyimpan…' : 'Buat PDF', attr: 'data-p="pdf"', mati: sibuk }]);
    }
    lapisEl.innerHTML = '<div class="w3-gulir">' + (function (k) { return k + '<main class="w3-isi' + (/w3-total/.test(k) ? ' w3-naik' : '') + '">'; })(kepalaHtml(hal, x)) + isi + '</main></div>' + dasar;
    var g2 = lapisEl.querySelector('.w3-gulir'); if (g2) g2.scrollTop = y; W.paralaks(lapisEl);
  }
  /** pindah layar: fn mengubah keadaan dulu (gambar di dalamnya ditahan), lalu layar baru digambar sekali bersama geraknya */
  function pindah(arah, dari, fn) { TAHAN++; try { if (fn) fn(); } finally { TAHAN--; } if (!lapisEl) return; var e0 = lapisEl; W.ganti(lapisEl, function () { if (lapisEl !== e0) return; ATAS = arah === 'maju'; lapis(); ATAS = false; }, { arah: arah, dari: dari }); }
  function kepalaHtml(hal, x) {
    var o = { judul: 'Perjalanan Dinas', kecil: 'Kehadiran', kembali: 'data-p="kembali"' }, L = (AWAL && AWAL.list) || [], n;
    if (hal === 'rinci') { o.judul = TAB === 'hrd' ? x.nama : x.tujuan; o.kecil = x.id; o.pendek = true; return W.kepala(o); }
    o.gambar = 'peta'; o.ikon = 'peta';
    if (hal === '-') { o.label = galat && !AWAL ? 'Belum tersambung' : AWAL ? 'Formulir dinas' : 'Memuat'; o.angkaHtml = '<b class="teks">' + (galat && !AWAL ? 'Coba lagi' : AWAL ? 'Belum dibuka' : 'Sebentar ya') + '</b>'; return W.kepala(o); }
    if (TAB === 'form') { n = hariAntara(F ? F.mulai : AWAL.hariIni, F ? F.selesai : AWAL.hariIni); o.label = 'Lama perjalanan'; o.angkaHtml = n > 0 ? '<b>' + n + ' <i>hari</i></b>' : '<b class="teks">Cek tanggal</b>'; if (n > 0 && F) o.ketHtml = esc(rentangT(F.mulai, F.selesai)); }
    else if (TAB === 'saya') { n = L.filter(function (q) { return q.status === 'MENUNGGU TTD' || q.status === 'DITOLAK'; }).length; o.label = n ? 'Perlu dilanjutkan' : 'Pengajuan saya'; o.angkaHtml = '<b>' + (n || L.length) + ' <i>formulir</i></b>'; }
    else { n = HRD && !HRD.muat && HRD.ok !== false ? HRD.list.filter(function (q) { return q.status === 'TTD DIUNGGAH'; }).length : AWAL.perluPutus || 0; o.label = 'Menunggu HRD'; o.angkaHtml = '<b>' + n + ' <i>pengajuan</i></b>'; if (jmlFinal()) o.ketHtml = jmlFinal() + ' menunggu PDF final'; }
    return W.kepala(o);
  }
  function tutup() { tutupLihat(); HAL = ''; SUK = null; PIL = null; if (!lapisEl) return false; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); return true; }
  function kembali() {
    if (tutupPad() || tutupLihat()) return true; if (!lapisEl) return false; if (sibuk || Object.keys(FIN).some(function (k) { return FIN[k].sibuk; })) { roti('Tunggu, sedang menyimpan.'); return true; }
    if (SUK) { pindah('mundur', null, function () { SUK = null; SUKD = null; }); return true; }
    if (PIL) { PIL = null; lapis(); return true; }
    if (HAL) { pindah('mundur', null, function () { HAL = ''; batalYakin = ''; }); return true; }
    return tutup();
  }

  /* ---------- FORM ---------- */
  function formKosong() {
    var hi = (AWAL && AWAL.hariIni) || new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    return { id: '', tujuan: '', mulai: hi, selesai: hi, kota: (AWAL && AWAL.kota) || 'Tangerang', tglSurat: hi };
  }
  function dariData(d) { return { id: d.id, tujuan: d.tujuan, mulai: d.mulai, selesai: d.selesai, kota: d.kota || 'Tangerang', tglSurat: d.tglSurat || '' }; }
  function kalender(l, f, v, attr) { var t = tglBln(v); return '<label class="pdKl"><small>' + l + '</small><b>' + t[0] + '</b><em>' + t[1] + ' ' + t[2] + '</em><input type="date" ' + (attr || 'data-f="' + f + '"') + ' value="' + esc(v) + '" aria-label="' + l + '"></label>'; }
  function tiket(a, b, fa, fb) { var n = hariAntara(a, b); return '<div class="pdTk">' + kalender('Berangkat', '', a, fa) + '<span class="pdJl' + (n > 0 ? '' : ' salah') + '">' + (n > 0 ? n : 'cek') + '<i></i>' + (n > 0 ? 'hari' : 'tanggal') + '</span>' + kalender('Sampai', '', b, fb) + '</div>'; }
  function isiForm() {
    if (!F) F = formKosong();
    var s = AWAL.saya || {}, n = hariAntara(F.mulai, F.selesai);
    return '<div class="pdKol"><div><div class="pdId" data-w3u><div class="or">' + W.foto(s.nama, { besar: true }) + '<span class="tx"><b>' + esc(s.nama || '-') + '</b><small>' + esc(s.jabatan || '-') + '</small></span></div><div class="br"><span><small>Employee ID</small>' + esc(s.empId || '-') + '</span><span><small>Divisi</small>' + esc(s.divisi || '-') + '</span></div><p>Terisi otomatis dari data karyawan. Salah? Hubungi HRD.</p></div></div><div>'
      + '<div class="w3-kotak" data-w3u><h3>Ke mana dan kapan</h3><label class="pdLb" style="margin-top:0">Tujuan perjalanan dinas<i>wajib</i></label><input class="w3-isian" data-f="tujuan" maxlength="150" value="' + esc(F.tujuan) + '" placeholder="mis. Rapat di HO Tangerang" aria-label="Tujuan">'
      + '<div style="height:16px"></div>' + tiket(F.mulai, F.selesai, 'data-f="mulai"', 'data-f="selesai"') + (n > 0 ? '' : '<div class="pdPsn">Tanggal s/d tidak boleh sebelum tanggal mulai.</div>') + '</div>'
      + '<div class="w3-kotak" data-w3u><h3>Untuk surat</h3><div class="pdDua"><div><label class="pdLb" style="margin-top:0">Kota</label><input class="w3-isian" data-f="kota" maxlength="40" value="' + esc(F.kota) + '" aria-label="Kota"></div><div><label class="pdLb" style="margin-top:0">Tanggal surat</label><input class="w3-isian" type="date" data-f="tglSurat" value="' + esc(F.tglSurat) + '" aria-label="Tanggal surat"></div></div>'
      + '<div class="pdPsn" id="pdPesan" role="alert">' + esc(PESAN) + '</div></div>'
      + (ttdApp() ? '<div class="w3-kotak" data-w3u><h3>Sesudah dikirim</h3>' + W.tahap(['TTD di App', 'HRD', finalOn() ? 'Clear' : 'Export'], 0) + '<p class="pdKet" style="margin-top:12px">Tanda tangan langsung di layar HP, tanpa cetak. Sesudah itu diverifikasi <b>' + esc((AWAL.pemeriksa || {}).nama || 'Adella RP') + '</b> (HRD) di App' + (finalOn() ? ' dan perjalanan dinasmu <b>clear</b>. TTD <b>' + esc((AWAL.penyetuju || {}).nama || 'Steven Salim') + '</b> diurus HRD.' : '. Yang sudah diverifikasi bisa di-<b>Export PDF</b> dari Riwayat untuk diteruskan ke <b>' + esc((AWAL.penyetuju || {}).nama || 'Steven Salim') + '</b>.') + '</p></div></div></div>' /* perdin-ttd-app-17des */
      : '<div class="w3-kotak" data-w3u><h3>Sesudah PDF jadi</h3>' + W.tahap(['Cetak', 'TTD', 'HRD'], 0) + '<p class="pdKet" style="margin-top:12px">PDF dicetak, lalu minta TTD <b>' + esc((AWAL.pemeriksa || {}).nama || 'Adella RP') + '</b> (diperiksa) dan <b>' + esc((AWAL.penyetuju || {}).nama || 'Steven Salim') + '</b> (disetujui). Sesudah itu unggah hasil TTD di Riwayat dan tunggu diterima HRD.</p></div></div></div>');
  }
  function pesan(t) { PESAN = t || ''; var p = document.getElementById('pdPesan'); if (p) p.textContent = PESAN; }
  function ketik(ev) {
    var e = ev.target; if (!F || !e.getAttribute) return;
    var f = e.getAttribute('data-f'); if (f && f !== 'mulai' && f !== 'selesai' && f !== 'tglSurat') F[f] = e.value;
  }
  function ubah(ev) {
    var e = ev.target; if (!e.getAttribute) return;
    var u = e.getAttribute('data-unggah'); if (u) { unggah(u, e); return; }
    var fn = e.getAttribute('data-final'); if (fn) { pilihFinal(fn, e); return; }
    var pt = e.getAttribute('data-t'); if (pt && PIL) { PIL[pt] = e.value; if (pt === 'mulai' && PIL.selesai < PIL.mulai) PIL.selesai = PIL.mulai; lapis(); return; }
    if (!F) return;
    var f = e.getAttribute('data-f');
    if (f === 'mulai' || f === 'selesai' || f === 'tglSurat') {
      F[f] = e.value; if (f === 'mulai' && F.selesai < F.mulai) F.selesai = F.mulai;
      lapis(); return;
    }
  }
  function periksa() {
    if (String(F.tujuan || '').trim().length < 3) return 'Isi tujuan perjalanan dinas.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(F.mulai)) return 'Isi tanggal mulai.';
    if (hariAntara(F.mulai, F.selesai) < 1) return 'Tanggal s/d tidak boleh sebelum tanggal mulai.';
    return '';
  }
  function simpan(final) {
    var s = periksa(); if (s) { pesan(s); if (R.bunyi) R.bunyi('gagal'); return; }
    if (!CID) CID = cidBaru();
    var d = { cid: CID, id: F.id || '', final: !!final, tujuan: F.tujuan, mulai: F.mulai, selesai: F.selesai, kota: F.kota, tglSurat: F.tglSurat };
    sibuk = true; lapis();
    panggil('simpan', d, 60000).then(function (h) {
      sibuk = false;
      if (h && h.login === false) { pesan('Sesi habis. Keluar lalu masuk lagi.'); lapis(); return; }
      if (!h || !h.ok) { lapis(); pesan((h && h.pesan) || 'Belum tersimpan.'); return; }
      if (!final) { if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Tersimpan.'); F.id = h.id; muatAwal(); lapis(); return; }
      var f0 = F; pindah('maju', null, function () {
        SUKD = h.data; SUK = { judul: 'PDF siap dicetak', nama: f0.tujuan, ket: rentangT(f0.mulai, f0.selesai), angkaHtml: '<span class="w3-rp">' + hariAntara(f0.mulai, f0.selesai) + ' hari</span>', rinci: [['Nomor', esc(h.id || '-')], ['Berikutnya', 'Cetak, minta TTD, unggah'], ['Keterangan', esc(h.pesan || 'Tersimpan.')]], tombolHtml: '<div class="pdTb">' + tb('sukPdf', 'Buka PDF lagi') + '</div>', bawah: [{ t: 'Ke riwayat', attr: 'data-p="sukTutup"' }] };
        F = null; CID = ''; PESAN = ''; TAB = 'saya'; HAL = '';
      });
      if (lapisEl) W.rayakan(lapisEl); else SUK = null;
      bukaPdf(h.data); muatAwal();
    }, function (e) { sibuk = false; lapis(); pesan('Belum tersimpan: ' + ((e && e.message) || 'cek sinyal') + '. Ketuk lagi (tidak akan dobel).'); });
  }

  /* ---------- RIWAYAT SAYA ---------- */
  /* perdin-sambung-absen-13des */
  /** Keterangan keputusan HRD + keadaan absensi di bawah tiap pengajuan. */
  function ketPutus(x, hrd) {
    var a = x.absen, k = '', w = esc(x.oleh) + ' ' + tgl(x.waktuPutus) + ' ' + esc(String(x.waktuPutus || '').slice(11, 16));
    if (x.status === 'DITERIMA') k = 'Diterima ' + w + '.' + (hrd ? '' : ' Tanggal ini tercatat perjalanan dinas di absensi, tidak perlu absen.');
    else if (x.status === 'DITOLAK') k = 'Ditolak ' + w + ': <b>' + esc(x.alasan) + '</b>.' + (hrd ? '' : ' Perbaiki, lalu unggah lagi.');
    else if (x.status === 'DIBATALKAN') k = 'Dibatalkan ' + w + ': <b>' + esc(x.alasan) + '</b>.';
    else if (x.status === 'TTD DIUNGGAH' && !hrd) k = 'Menunggu diterima ' + (x.pemutus === 'FANZA' ? 'Fanza' : 'HRD') + '.';
    if (k && a && (a.status !== 'BERES' || a.catatan)) k += '<br>' + (a.status === 'BERES' ? 'Catatan absensi: ' : 'Absensi belum lengkap: ') + esc(a.catatan || 'belum tercatat') + '.';
    return k;
  }
  function tb(p, teks, kls) { return '<button type="button" data-p="' + esc(p) + '"' + (kls ? ' class="' + kls + '"' : '') + '>' + teks + '</button>'; }
  /** Tombol keputusan (hak per pengajuan dari server: HRD, atau Fanza untuk perdin milik HRD). */
  function putusHtml(x) {
    if (!HRD) return '';
    var belum = !!x.absen && x.absen.status !== 'BERES', perlu = x.status === 'TTD DIUNGGAH' || x.status === 'DITERIMA' || belum; if (!perlu) return '';
    if (!x.bisaPutus) return x.sendiri || x.pemutus === 'FANZA' ? W.pesan('awas', x.sendiri ? 'Ini perjalanan dinasmu sendiri' : 'Perjalanan dinas HRD', x.pemutus === 'FANZA' ? 'Diputuskan Fanza.' : 'Diputuskan HRD.') : '';
    if (KERJA_ID === x.id) return '<div class="w3-kotak"><div class="pdTb" style="margin:0"><button type="button" disabled><span class="putar"></span> Menyimpan…</button></div></div>';
    var P = PIL && PIL.id === x.id ? PIL : null, tutupP = tb('tutupPil', 'Tidak jadi'), kotak = function (j, isi, t) { return '<div class="w3-kotak"><h3>' + j + '</h3>' + isi + '<div class="pdTb">' + t + '</div></div>'; };
    if (P && P.aksi === 'bentrok') return kotak('Ada yang bentrok', '<p class="pdKet"><b>' + esc(P.pesan) + '</b></p>', tutupP + tb('lanjut:' + x.id, 'Tetap terima', 'utama'));
    if (P && P.aksi === 'tgl') return kotak('Tanggal yang benar', tiket(P.mulai, P.selesai, 'data-t="mulai"', 'data-t="selesai"') + '<p class="pdKet" style="margin-top:12px">Absensi tanggal lama dikembalikan, tanggal baru dicatat.</p>', tutupP + tb('simpanTgl:' + x.id, 'Simpan tanggal', 'utama'));
    if (P) return kotak(P.aksi === 'tolak' ? 'Kenapa ditolak?' : 'Kenapa dibatalkan?', '', ((P.aksi === 'tolak' ? HRD.alasanTolak : HRD.alasanBatal) || []).map(function (a, i) { return tb('alasan:' + i, esc(a), 'merah'); }).join('') + tutupP);
    var h = '';
    if (x.status === 'TTD DIUNGGAH') h = tb('pil:tolak:' + x.id, 'Tolak', 'merah') + tb('terima:' + x.id, batalYakin === 'T' + x.id ? 'Ketuk lagi untuk terima' : 'Terima', 'utama');
    if (belum || (x.absen && /tutup buku/.test(x.absen.catatan))) h += tb('ulangAbsen:' + x.id, 'Ulangi catat absensi', 'utama');
    if (x.status === 'DITERIMA') h += tb('pil:tgl:' + x.id, 'Ubah tanggal') + tb('pil:cabut:' + x.id, 'Batalkan', 'merah');
    return h ? '<div class="w3-kotak"><h3>Keputusan HRD</h3><div class="pdTb" style="margin:0">' + h + '</div></div>' : '';
  }
  function putus(aksi, data) {
    if (KERJA_ID) return; KERJA_ID = data.id; var P0 = PIL; PIL = null; lapis();
    panggil(aksi, data, 90000).then(function (h) {
      KERJA_ID = '';
      if (h && h.bentrok) { PIL = { id: data.id, aksi: 'bentrok', pesan: h.pesan, fn: aksi, data: data }; lapis(); return; }
      if (!h || !h.ok) { PIL = P0; roti((h && h.pesan) || 'Belum tersimpan.'); lapis(); return; }
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Tersimpan.');
      if (h.data && HRD && HRD.list) HRD.list = HRD.list.map(function (y) { return y.id === h.id ? h.data : y; });
      if (AWAL && aksi === 'putus' && !h.dobel && AWAL.perluPutus) AWAL.perluPutus--;
      lapis();
    }, function (e) { KERJA_ID = ''; PIL = P0; roti('Belum pasti tersimpan: ' + ((e && e.message) || 'cek sinyal') + '. Ketuk lagi, tidak akan dobel.'); lapis(); });
  }
  function itemHtml(x, hrd) {
    var n = hariAntara(x.mulai, x.selesai);
    return '<div class="pdKw"><button type="button" class="pdK" data-w3u data-p="rinci:' + esc(x.id) + '"><span class="k1">' + (hrd ? W.foto(x.nama) : '<span class="pdLm"><b>' + n + '</b><small>hari</small></span>') + '<span class="tx"><b>' + esc(hrd ? x.nama : x.tujuan) + '</b><small>' + (hrd ? esc(x.jabatan) : esc(x.id)) + '</small></span>' + chip(x.status, x, hrd) + '</span>'
      + '<span class="tgl">' + esc(rentangT(x.mulai, x.selesai)) + (hrd ? ' <em>' + n + ' hari, ' + esc(x.tujuan) + '</em>' : '') + '</span>' + tahapPd(x.status, x, hrd) + '</button>' + (ttdApp() ? aksiTtd(x, hrd, true) : '') + '</div>';
  }
  /** perdin-ttd-app: tombol Tanda tangan di App / Export PDF + pesan gagal yang menetap + keterangan teruskan ke direktur */
  function aksiTtd(x, hrd, daftar) {
    var t = tombolFinal(x, hrd && daftar) + (hrd ? '' : tombolTtd(x)) + (hrd && daftar && x.status !== 'DITERIMA' ? '' : tombolPdf(x)), h = '';
    if (t) h += '<div class="pdTb pdAk">' + t + '</div>';
    if (GAGAL[x.id]) h += '<div class="pdPsn" role="alert">' + esc(GAGAL[x.id]) + '</div>';
    var foto = x.adaLampiran && !x.ttdApp && !x.susulWaktu, sv = esc(((AWAL && AWAL.penyetuju) || {}).nama || 'Steven Salim'); /* perdin-ttd-pdf-22des */
    if (x.status === 'DITERIMA' && !hrd) h += '<p class="pdKet pdTr">' + (finalOn() ? (x.final ? '<b>Clear.</b> Dokumen lengkap ber-TTD ' + sv + ' sudah ada.' : '<b>Clear.</b> TTD ' + sv + ' dan PDF final diurus HRD.') : (foto ? 'PDF terverifikasi, lampiran TTD ikut di halaman 2' : 'PDF sudah ber-TTD dan terverifikasi') + ': teruskan ke ' + sv + '. Bisa di-export ulang kapan saja.') + (bisaSusul(x) ? ' TTD-mu masih berupa foto lampiran: ketuk <b>Tanda tangan di App</b> supaya masuk ke kolom formulir.' : '') + '</p>';
    if (hrd && dok(x)) h += '<p class="pdKet pdTr">' + (x.final ? 'Selesai, PDF final diunggah ' + esc(x.final.oleh) + ' ' + tgl(x.final.waktu) + '.' : '<b>Menunggu TTD Direktur / unggah PDF final.</b>') + (!daftar && foto && !x.final ? ' TTD pemohon masih foto lampiran, ikut jadi halaman 2 saat Export PDF.' : '') + '</p>';
    return h ? '<div class="pdAkW">' + h + '</div>' : '';
  }
  /* ---------- rincian satu pengajuan ---------- */
  function rinciHtml(x, hrd) {
    var buka = x.status === 'DRAF' || x.status === 'MENUNGGU TTD' || x.status === 'DITOLAK', L = [], h, K = '', kp = ketPutus(x, hrd);
    if (hrd) L.push(['Jabatan', esc(x.jabatan || '-')]); L.push(['Tujuan', esc(x.tujuan)]); L.push(['Tanggal', esc(rentangT(x.mulai, x.selesai))]); if (x.lampiranDiunggah) L.push(['TTD diunggah', esc(x.lampiranDiunggah.slice(0, 16))]); L.push(['Nomor', esc(x.id)]);
    h = '<div class="w3-kotak" data-w3u><div style="display:flex;gap:12px;align-items:center;margin-bottom:14px">' + (hrd ? W.foto(x.nama) : '') + '<span class="tx"><b>' + esc(hrd ? x.nama : 'Status pengajuan') + '</b></span>' + chip(x.status, x, hrd) + '</div>' + tahapPd(x.status, x, hrd) + '<div style="height:12px"></div>' + W.struk(L, ['Lama', hariAntara(x.mulai, x.selesai) + ' hari']) + '</div>';
    if (kp) h += W.pesan(x.status === 'DITERIMA' ? 'baik' : x.status === 'DITOLAK' || x.status === 'DIBATALKAN' ? 'salah' : 'awas', x.status === 'DITERIMA' ? (dok(x) && !hrd ? 'Clear, sudah diverifikasi' : 'Diterima HRD') : x.status === 'DITOLAK' ? 'Ditolak' : x.status === 'DIBATALKAN' ? 'Dibatalkan' : 'Menunggu keputusan', kp);
    if (ttdApp()) { if (x.status !== 'DRAF' && x.status !== 'DIBATALKAN') h += '<div class="w3-kotak" data-w3u><h3>' + (x.status === 'DITERIMA' ? 'PDF terverifikasi' : hrd ? 'PDF formulir' : x.status === 'TTD DIUNGGAH' ? 'Tanda tangan terkirim' : 'Tanda tangan di App') + '</h3><p class="pdKet">' + (x.status === 'DITERIMA' ? 'Sudah ber-TTD dan diverifikasi HRD.' : !hrd && x.status === 'TTD DIUNGGAH' ? 'Menunggu verifikasi HRD. Sebelum diputuskan, tanda tangan masih bisa diulang.' : hrd ? 'Pratinjau belum bercap verifikasi.' : 'Tanda tangan dengan jari langsung di layar HP, tanpa cetak.') + '</p>' + aksiTtd(x, hrd, false) + '</div>'; }
    else if (!hrd && (x.status === 'MENUNGGU TTD' || x.status === 'TTD DIUNGGAH' || x.status === 'DITOLAK')) h += '<div class="w3-kotak" data-w3u><h3>' + (x.adaLampiran ? 'Ganti lampiran ber-TTD' : 'Unggah yang sudah ber-TTD') + '</h3><p class="pdKet">Foto kertasnya, atau pilih berkas PDF hasil scan.</p><div class="pdTb">' + (UNGGAH_ID === x.id ? '<button type="button" disabled><span class="putar"></span> Mengunggah…</button>' : '<label class="utama">' + W.ikon('foto') + (x.adaLampiran ? 'Ganti foto' : 'Foto TTD') + '<input type="file" accept="image/*" data-unggah="' + esc(x.id) + '" hidden></label><label class="utama">' + W.ikon('unduh') + 'PDF ber-TTD<input type="file" accept="application/pdf" data-unggah="' + esc(x.id) + '" hidden></label>') + '</div></div>';
    if (x.status !== 'DRAF' && !ttdApp()) K += tb('pdf1:' + x.id, 'Buka PDF formulir'); if (x.adaLampiran) K += tb('lihat:' + x.id, 'Lihat lampiran TTD');
    if (!hrd && buka) K += tb('ubah:' + x.id, x.status === 'DRAF' ? 'Lanjut isi' : 'Ubah isi', x.status === 'DRAF' ? 'utama' : '') + tb('batal:' + x.id, batalYakin === x.id ? 'Ketuk lagi untuk batal' : 'Batalkan', 'merah');
    if (hrd && dok(x)) h += finalHtml(x);
    if (hrd) h += putusHtml(x);
    return h + (K ? '<div class="w3-kotak" data-w3u><h3>Dokumen</h3><div class="pdTb" style="margin:0">' + K + '</div></div>' : '') + (hrd || ttdApp() ? '' : '<p class="pdKet" style="margin:0 6px 14px">Ubah sesudah PDF dibuat = cetak PDF baru lagi. Sesudah TTD diunggah, data terkunci. Tanggal berubah sesudah diterima? Hubungi HRD.</p>');
  }
  function isiSaya() {
    var L = AWAL.list || [];
    return L.length ? '<div class="pdGrid">' + L.map(function (x) { return itemHtml(x, false); }).join('') + '</div>' : W.kosong({ gambar: 'peta', ikon: 'peta', judul: 'Belum ada formulir', ket: 'Formulir perjalanan dinas yang kamu buat muncul di sini.', tombol: { t: 'Isi formulir', attr: 'data-p="tab:form"' } });
  }
  /* ---------- DAFTAR HRD ---------- */
  var KEL_HRD = [['ttd', 'Menunggu HRD', 'var(--w3-u1)'], ['tunggu', 'Menunggu TTD', '#e8a224'], ['final', 'Menunggu PDF final', '#8a5cd6'], ['terima', 'Selesai', '#17a06a'], ['lain', 'Lainnya', '#7b8ba5']];
  function kelHrd(x) { return x.status === 'MENUNGGU TTD' ? 'tunggu' : x.status === 'TTD DIUNGGAH' ? 'ttd' : x.status === 'DITERIMA' ? (dok(x) === 'TUNGGU' ? 'final' : 'terima') : 'lain'; }
  function isiHrd() {
    if (!HRD) { panggil('hrd', null, 45000).then(function (h) { HRD = h && h.ok ? h : { ok: false, list: [], pesan: (h && h.pesan) || 'Gagal memuat.' }; if (lapisEl && TAB === 'hrd') lapis(); }, function (e) { HRD = { ok: false, list: [], pesan: (e && e.message) || 'Gagal memuat.' }; if (lapisEl) lapis(); }); HRD = { muat: true, list: [] }; }
    if (HRD.muat) return W.memuat(3);
    if (HRD.ok === false) return W.gagal({ judul: 'Daftar belum bisa dimuat', ket: HRD.pesan, tombol: { t: 'Coba lagi', attr: 'data-p="ulangHrd"' } });
    if (!HRD.list.length) return W.kosong({ gambar: 'peta', ikon: 'peta', judul: 'Belum ada pengajuan', ket: 'Perjalanan dinas karyawan muncul di sini.', tombol: { t: 'Muat ulang', attr: 'data-p="ulangHrd"' } });
    var k = {}; HRD.list.forEach(function (x) { var g = kelHrd(x); k[g] = (k[g] || 0) + 1; }); /* dihitung dari daftar: ikut berubah sesudah Terima / Tolak */
    if (SARING && !k[SARING]) SARING = '';
    var L = HRD.list.filter(function (x) { return !SARING || kelHrd(x) === SARING; });
    return '<div class="w3-kotak" data-w3u><h3>Semua pengajuan</h3>' + W.donat(KEL_HRD.map(function (g) { return { n: k[g[0]] || 0, l: g[1], warna: g[2] }; }), { tengah: String(HRD.list.length), ket: 'pengajuan', judul: 'Status pengajuan perjalanan dinas' }) + '</div>'
      + W.chip([{ t: 'Semua', n: HRD.list.length, attr: 'data-p="saring:"', on: !SARING }].concat(KEL_HRD.filter(function (g) { return k[g[0]]; }).map(function (g) { return { t: g[1], n: k[g[0]], attr: 'data-p="saring:' + g[0] + '"', on: SARING === g[0] }; })))
      + '<div class="pdGrid">' + L.map(function (x) { return itemHtml(x, true); }).join('') + '</div><button type="button" class="w3-kedua" style="width:100%;min-height:50px;font-size:14.5px;margin-top:4px" data-p="ulangHrd"><span>Muat ulang</span></button>';
  }
  function cari(id) { return ((AWAL && AWAL.list) || []).concat((HRD && HRD.list) || []).filter(function (x) { return x.id === id; })[0]; }

  /* ---------- lampiran ---------- */
  function kompres(file) {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { var w = img.naturalWidth, hh = img.naturalHeight, sk = Math.min(1, 1800 / Math.max(w, hh)), q = 0.8, d = '';
        for (var i = 0; i < 6; i++) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(hh * sk)); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', q); if (d.length <= 1400000) break; if (q > 0.55) q -= 0.1; else sk *= 0.85; }
        URL.revokeObjectURL(url); ok(d); };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibaca.')); };
      img.src = url;
    });
  }
  function bacaPdf(file) { return new Promise(function (ok, gagal) { if (file.size > 5 * 1048576) { gagal(new Error('PDF lebih dari 5 MB.')); return; } var r = new FileReader(); r.onload = function () { ok(String(r.result || '').replace(/^data:[^;,]*;base64,/, 'data:application/pdf;base64,')); }; r.onerror = function () { gagal(new Error('PDF tidak bisa dibaca.')); }; r.readAsDataURL(file); }); }
  function unggah(id, el) {
    var bk = el.files && el.files[0]; el.value = ''; if (!bk || UNGGAH_ID) return;
    var pdf = /pdf/i.test(bk.type) || /\.pdf$/i.test(bk.name || ''); UNGGAH_ID = id; lapis();
    (pdf ? bacaPdf(bk) : kompres(bk)).then(function (d) { return panggil('lampiran', { id: id, file: d }, 120000); }).then(function (h) {
      UNGGAH_ID = ''; if (!h || !h.ok) { roti((h && h.pesan) || 'Lampiran belum tersimpan.'); lapis(); return; }
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Lampiran TTD tersimpan.'); HRD = null; muatAwal();
    }, function (e) { UNGGAH_ID = ''; roti('Lampiran gagal: ' + ((e && e.message) || 'cek sinyal')); lapis(); });
  }
  function tutupLihat() { if (lihatEl) { lihatEl.remove(); lihatEl = null; return true; } return false; }
  function lihat(id) {
    roti('Membuka lampiran…');
    panggil('lihat', { id: id, berkas: true }, 90000).then(function (h) {
      if (!h || !h.ok || !h.src) { roti((h && h.pesan) || 'Lampiran gagal dibuka.'); return; }
      if (h.pdf) { var b64 = h.src.replace(/^data:[^,]*,/, ''); if (window.WHL_BERKAS) window.WHL_BERKAS.buka('TTD-' + id + '.pdf', b64, 'application/pdf'); return; }
      tutupLihat(); lihatEl = document.createElement('div'); lihatEl.className = 'pdLihat lapis tampil';
      lihatEl.innerHTML = '<div class="ats"><button type="button" data-tutup aria-label="Tutup">' + W.ikon('silang') + '</button><b>Lampiran TTD</b></div><div class="gb"><img alt="Lampiran TTD"></div>'; document.body.appendChild(lihatEl);
      lihatEl.querySelector('img').src = h.src; lihatEl.addEventListener('click', function (ev) { if (ev.target.closest('[data-tutup]') || ev.target.classList.contains('gb')) tutupLihat(); });
    }, function (e) { roti((e && e.message) || 'Lampiran gagal dibuka.'); });
  }

  /* ---------- perdin-ttd-app-17des (Hesti 17 Des 2026): TTD di App + Export PDF terverifikasi + export ulang dari riwayat ----------
   * Reza: "perdin itu langsung ttd di app saja, terus adel verifikasi ... kasih lah export pdf nya yg sdh di ttd dan diverifikasi adel,
   *        agar dia bisa teruskan ke direktur steven, sama riwayat simpan dan bisa export kembali".
   * Server lama (tanpa AWAL.ttd) = alur lama (Buat PDF + unggah foto TTD) tetap dipakai, jadi urutan pasang web/server aman. */
  function ttdApp() { return !!(AWAL && AWAL.ttd); }
  function tombolTtd(x) {
    if (x.status === 'MENUNGGU TTD' || x.status === 'DITOLAK') return '<button type="button" class="utama" data-p="ttd:' + esc(x.id) + '">Tanda tangan di App</button>';
    if (x.status === 'TTD DIUNGGAH') return '<button type="button" data-p="ttd:' + esc(x.id) + '">' + (x.ttdApp ? 'Ulangi tanda tangan' : 'Tanda tangan di App') + '</button>';
    if (x.status === 'DITERIMA' && bisaSusul(x)) return '<button type="button" class="utama" data-p="ttd:' + esc(x.id) + '">Tanda tangan di App</button>'; /* perdin-ttd-pdf-22des */
    return '';
  }
  /** perdin-ttd-pdf-22des: sudah diterima tapi TTD-nya cuma lampiran foto. Hanya milik sendiri, hanya kalau server mendukung (AWAL.ttdSusul); verifikasi, tanggal, absensi tetap. */
  function bisaSusul(x) { return !!(AWAL && AWAL.ttdSusul && x.sendiri && x.adaLampiran && !x.ttdApp && !x.susulWaktu && !x.final); }
  function tombolPdf(x) {
    if (x.status === 'DRAF') return '';
    var on = x.status === 'DITERIMA', k = on ? ' class="utama"' : '';
    if (EKSPOR_ID === x.id) return '<button type="button"' + k + ' disabled><span class="putar"></span> Menyiapkan PDF…</button>';
    return '<button type="button"' + k + ' data-p="ekspor:' + esc(x.id) + '">' + (on ? 'Export PDF' : 'Pratinjau PDF') + '</button>';
  }
  function formTtdHtml() {
    return '<div class="pesan" id="pdPesan">' + esc(PESAN) + '</div>'
      + '<button type="button" class="tUtama" data-p="kirimTtd"' + (sibuk ? ' disabled' : '') + '>Tanda tangan &amp; kirim</button>'
      + '<button type="button" class="tKecil" data-p="draf" style="width:100%;margin-top:8px"' + (sibuk ? ' disabled' : '') + '>' + (sibuk ? '<span class="putar"></span> Menyimpan…' : 'Simpan draf dulu') + '</button>'
      + '<div class="pdKet" style="text-align:center;margin-top:8px">Tanda tangan langsung di layar HP, tanpa cetak. Sesudah itu diverifikasi <b>' + esc((AWAL.pemeriksa || {}).nama || 'Adella RP') + '</b> (HRD) di App. Yang sudah diverifikasi bisa di-<b>Export PDF</b> dari Riwayat saya untuk diteruskan ke <b>' + esc((AWAL.penyetuju || {}).nama || 'Steven Salim') + '</b>.</div></div>';
  }
  /* kotak TTD: garis disimpan dalam angka 0..1 terhadap kotak, jadi tetap utuh saat layar diputar */
  function tutupPad() { if (!padEl) return false; var d = padEl; padEl = null; PAD = null; d.remove(); return true; }
  function bukaPad(id) {
    tutupPad(); var x = id ? cari(id) : null; if (id && !x) return; if (!id && !F) return;
    PAD = { id: id || '', garis: [], sibuk: false, pesan: '' };
    var nm = (AWAL && AWAL.saya && AWAL.saya.nama) || '', tj = x ? x.tujuan : F.tujuan, a = x ? x.mulai : F.mulai, b = x ? x.selesai : F.selesai;
    gaya(); padEl = document.createElement('div'); padEl.className = 'lapis ksnLapis pdLapis pdPad w3-layar';
    padEl.innerHTML = '<div class="w3-gulir">' + W.kepala({ judul: 'Tanda tangan', kecil: 'Perjalanan Dinas', kembali: 'data-q="tutup"', pendek: true }) + '<main class="w3-isi">'
      + '<div class="w3-kotak" data-w3u><div style="display:flex;gap:12px;align-items:center">' + W.foto(nm) + '<span class="tx"><b>' + esc(nm) + '</b><small>' + esc(tj) + '</small></span></div><div style="height:12px"></div>' + W.struk([['Tujuan', esc(tj)]], [esc(rentangT(a, b)), hariAntara(a, b) + ' hari']) + '</div>'
      + '<div class="w3-kotak" data-w3u><h3>Tanda tangan dengan jari</h3><p class="pdKet">Salah? Ketuk <b>Urungkan</b> (coretan terakhir) atau <b>Hapus</b> (semua), lalu ulangi.</p>'
      + '<div class="pdKanvas"><canvas aria-label="Kotak tanda tangan"></canvas><div class="gr"></div><div class="x">×</div><div class="hint">Tanda tangan di sini</div></div>'
      + '<div class="pdTb"><button type="button" data-q="urung">' + W.ikon('kiri') + 'Urungkan</button><button type="button" class="merah" data-q="hapus">' + W.ikon('sampah') + 'Hapus</button></div>'
      + '<div class="pdPsn" id="pdPadPesan" role="alert"></div></div>'
      + '<p class="pdKet" style="margin:0 6px 14px;text-align:center">' + (x && x.status === 'DITERIMA' ? 'Verifikasi HRD, tanggal, dan absensi tidak berubah. Tanda tangan susulan hanya bisa dikirim sekali, dan waktunya tercetak di PDF.' : 'Sesudah dikirim, formulir menunggu verifikasi HRD. Sebelum diputuskan, tanda tangan masih bisa diulang dari Riwayat.') + '</p></main></div>'
      + W.bawah([{ t: 'Batal', attr: 'data-q="batal"', jenis: 'kedua' }, { t: 'Kirim tanda tangan', attr: 'data-q="kirim"' }]);
    document.body.appendChild(padEl); requestAnimationFrame(function () { if (padEl) padEl.classList.add('tampil'); });
    padEl.addEventListener('click', klikPad); pasangKanvas(padEl.querySelector('canvas')); statusPad();
  }
  function pasangKanvas(cv) {
    var aktif = null, P = PAD;
    function titik(ev) { var r = cv.getBoundingClientRect(); return [Math.min(1, Math.max(0, (ev.clientX - r.left) / (r.width || 1))), Math.min(1, Math.max(0, (ev.clientY - r.top) / (r.height || 1)))]; }
    cv.addEventListener('pointerdown', function (ev) { if (PAD !== P || P.sibuk) return; ev.preventDefault(); try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* */ } aktif = [titik(ev)]; P.garis.push(aktif); P.pesan = ''; lukis(); statusPad(); });
    cv.addEventListener('pointermove', function (ev) { if (!aktif) return; ev.preventDefault(); aktif.push(titik(ev)); lukis(); });
    var henti = function () { aktif = null; };
    cv.addEventListener('pointerup', henti); cv.addEventListener('pointercancel', henti);
    P.cv = cv; ukurPad();
  }
  function ukurPad() { if (!PAD || !PAD.cv) return; var cv = PAD.cv, r = cv.getBoundingClientRect(), dp = window.devicePixelRatio || 1; cv.width = Math.max(1, Math.round(r.width * dp)); cv.height = Math.max(1, Math.round(r.height * dp)); lukis(); }
  window.addEventListener('resize', ukurPad);
  function gambarGaris(c, garis, sx, sy, ox, oy, lebar) {
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#111'; c.fillStyle = '#111'; c.lineWidth = lebar;
    garis.forEach(function (g) {
      if (g.length === 1) { c.beginPath(); c.arc(g[0][0] * sx - ox, g[0][1] * sy - oy, lebar / 2, 0, 7); c.fill(); return; }
      c.beginPath(); c.moveTo(g[0][0] * sx - ox, g[0][1] * sy - oy); for (var i = 1; i < g.length; i++) c.lineTo(g[i][0] * sx - ox, g[i][1] * sy - oy); c.stroke();
    });
  }
  function lukis() { if (!PAD || !PAD.cv) return; var cv = PAD.cv, c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); gambarGaris(c, PAD.garis, cv.width, cv.height, 0, 0, 2.6 * (window.devicePixelRatio || 1)); }
  function jumlahTitik() { var n = 0; (PAD ? PAD.garis : []).forEach(function (g) { n += g.length; }); return n; }
  /** JPEG putih, dipotong rapat ke coretan (+ sedikit tepi) supaya TTD di PDF tidak kecil. */
  function keJpeg() {
    var r = PAD.cv.getBoundingClientRect(), W = r.width || 360, H = r.height || 230, x1 = 1, y1 = 1, x2 = 0, y2 = 0;
    PAD.garis.forEach(function (g) { g.forEach(function (p) { x1 = Math.min(x1, p[0]); y1 = Math.min(y1, p[1]); x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]); }); });
    var tp = 14, bw = (x2 - x1) * W + tp * 2, bh = (y2 - y1) * H + tp * 2, s = Math.min(3, 720 / bw, 360 / bh), k = document.createElement('canvas');
    k.width = Math.max(40, Math.round(bw * s)); k.height = Math.max(24, Math.round(bh * s));
    var c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height);
    gambarGaris(c, PAD.garis, W * s, H * s, (x1 * W - tp) * s, (y1 * H - tp) * s, 2.6 * s);
    return k.toDataURL('image/jpeg', 0.88);
  }
  function statusPad() {
    if (!padEl || !PAD) return; var ada = PAD.garis.length > 0, q = function (s) { return padEl.querySelector('[data-q="' + s + '"]'); };
    padEl.querySelector('.pdKanvas').classList.toggle('ada', ada); q('urung').disabled = !ada || PAD.sibuk; q('hapus').disabled = !ada || PAD.sibuk; q('batal').disabled = PAD.sibuk;
    var k = q('kirim'); k.disabled = PAD.sibuk; k.innerHTML = PAD.sibuk ? '<span class="putar"></span> Mengirim…' : 'Kirim tanda tangan';
    var p = document.getElementById('pdPadPesan'); if (p) p.textContent = PAD.pesan || '';
  }
  function klikPad(ev) {
    var b = ev.target.closest && ev.target.closest('[data-q]'); if (!b || !PAD) return; var q = b.getAttribute('data-q'); if (R.getar) R.getar();
    if (q === 'tutup' || q === 'batal') { if (!PAD.sibuk) tutupPad(); return; }
    if (PAD.sibuk) return;
    if (q === 'urung') { PAD.garis.pop(); PAD.pesan = ''; lukis(); statusPad(); return; }
    if (q === 'hapus') { PAD.garis = []; PAD.pesan = ''; lukis(); statusPad(); return; }
    if (q === 'kirim') kirimPad();
  }
  function simpanFinal() {
    var s = periksa(); if (s) return Promise.resolve({ ok: false, pesan: s }); if (!CID) CID = cidBaru();
    return panggil('simpan', { cid: CID, id: F.id || '', final: true, tujuan: F.tujuan, mulai: F.mulai, selesai: F.selesai, kota: F.kota, tglSurat: F.tglSurat }, 60000);
  }
  /** Formulir baru: simpan dulu (cid = tidak dobel), lalu kirim TTD. Gagal = TTD tetap di kotak, ketuk Kirim lagi hanya mengulang langkah yang belum. */
  function kirimPad() {
    if (jumlahTitik() < 6) { PAD.pesan = 'Tanda tangan dulu di kotak putih.'; statusPad(); if (R.bunyi) R.bunyi('gagal'); return; }
    var P = PAD, jpg = keJpeg(); P.sibuk = true; P.pesan = ''; statusPad();
    (P.id ? Promise.resolve({ ok: true, id: P.id }) : simpanFinal()).then(function (h) {
      if (h && h.login === false) throw new Error('Sesi habis. Keluar lalu masuk lagi');
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'Formulir belum tersimpan');
      P.id = h.id; if (F && !F.id) F.id = h.id;
      return panggil('ttd', { id: h.id, ttd: jpg }, 90000);
    }).then(function (h) {
      if (h && h.login === false) throw new Error('Sesi habis. Keluar lalu masuk lagi');
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'Tanda tangan belum tersimpan');
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Tanda tangan tersimpan.');
      delete GAGAL[P.id]; if (PAD === P) tutupPad(); if (F && F.id === P.id) { F = null; CID = ''; PESAN = ''; } TAB = 'saya'; muatAwal(); if (lapisEl) lapis();
    }).catch(function (e) {
      P.sibuk = false; P.pesan = 'Belum terkirim: ' + String((e && e.message) || 'cek sinyal').replace(/\.\s*$/, '') + '. Tanda tanganmu masih ada, ketuk Kirim lagi (tidak akan dobel).';
      if (PAD === P) statusPad(); else if (P.id) { GAGAL[P.id] = 'Tanda tangan belum terkirim. Ketuk Tanda tangan di App lagi.'; if (lapisEl) lapis(); }
      if (R.bunyi) R.bunyi('gagal');
    });
  }
  /** perdin-ttd-pdf-22des: gambar lampiran -> base64 JPEG apa adanya (PNG digambar ulang jadi JPEG putih). */
  function srcJpeg(src) {
    if (/^data:image\/jpeg;base64,/.test(src)) return Promise.resolve(src.replace(/^data:[^,]*,/, ''));
    return new Promise(function (ok, gagal) { var im = new Image(); im.onload = function () { var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; var k = c.getContext('2d'); k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height); k.drawImage(im, 0, 0); ok(c.toDataURL('image/jpeg', 0.88).replace(/^data:[^,]*,/, '')); }; im.onerror = function () { gagal(new Error('Lampiran TTD tidak bisa dibaca')); }; im.src = src; });
  }
  /** Export PDF (DITERIMA = terverifikasi) / Pratinjau (belum). Data dari server, waktu verifikasi = waktu keputusan: export ulang hasilnya sama. */
  function ekspor(id) {
    var x = cari(id); if (!x || EKSPOR_ID) return; EKSPOR_ID = id; delete GAGAL[id]; lapis();
    var D = {}; Object.keys(x).forEach(function (k) { D[k] = x[k]; }); D.belum = x.status !== 'DITERIMA'; if (D.belum) D.verif = null;
    var app = x.ttdApp || !!x.susulWaktu, catat = ''; /* perdin-ttd-pdf-22des: TTD lewat lampiran foto = fotonya ikut jadi halaman 2 */
    (x.adaLampiran ? panggil('lihat', { id: id, berkas: true, ttd: !!x.susulWaktu }, 90000) : Promise.resolve(null)).then(function (h) {
      if (h) {
        if (h.login === false) throw new Error('Sesi habis. Keluar lalu masuk lagi');
        if (!h.ok || !h.src) throw new Error((h && h.pesan) || (app ? 'Tanda tangan gagal diambil' : 'Lampiran TTD gagal diambil'));
        if (app) { D.ttd = String(h.src).replace(/^data:[^,]*,/, ''); return null; }
        D.ttdLampiran = true;
        if (h.pdf) { catat = 'PDF formulir jadi. Lampiran TTD-nya berkas PDF terpisah: buka rincian, ketuk Lihat lampiran TTD, lalu teruskan dua-duanya.'; return null; }
        return srcJpeg(h.src).then(function (b) { D.lampiran = b; });
      }
      return null;
    }).then(function () { return bukaPdfJanji(D); }).then(function () { EKSPOR_ID = ''; if (catat) GAGAL[id] = catat; if (lapisEl) lapis(); }, function (e) {
      EKSPOR_ID = ''; GAGAL[id] = 'PDF belum jadi: ' + String((e && e.message) || 'cek sinyal').replace(/\.\s*$/, '') + '. Ketuk lagi.'; if (lapisEl) lapis();
    });
  }

  /* ---------- perdin-ttd-pdf-22des: PDF final ber-TTD lengkap (HRD unggah sesudah TTD Pak Steven) ---------- */
  function tombolFinal(x, daftarHrd) {
    if (!dok(x)) return ''; if (!x.final) return daftarHrd && x.bisaFinal ? '<button type="button" class="utama" data-p="rinci:' + esc(x.id) + '">Unggah PDF final</button>' : '';
    return tbFinal(x.id, 0, 'Lihat PDF final', 'utama');
  }
  function tbFinal(id, n, t, kls) { var k = id + ':' + n; return BUKA_FIN === k ? '<button type="button"' + (kls ? ' class="' + kls + '"' : '') + ' disabled><span class="putar"></span> Membuka…</button>' : tb('finLihat:' + k, t, kls); }
  function finalHtml(x) {
    var f = FIN[x.id] || {}, sv = esc((x.penyetuju || {}).nama || 'Steven Salim'), h = '', inp = function (t, k) { return '<label' + (k ? ' class="' + k + '"' : '') + '>' + t + '<input type="file" accept="application/pdf,image/*" data-final="' + esc(x.id) + '" hidden></label>'; }, R0 = x.finalRiwayat || [];
    if (f.data) h += '<p class="pdKet" style="overflow-wrap:anywhere"><b>' + esc(f.nama) + '</b><br>' + esc(f.ukuran) + '. Belum terkirim, lihat dulu sebelum kirim.</p><div class="pdTb">' + (f.sibuk ? '<button type="button" class="utama" disabled><span class="putar"></span> Mengirim…</button>' : tb('finCek:' + x.id, 'Lihat dulu') + inp('Pilih berkas lain') + tb('finBuang:' + x.id, 'Tidak jadi', 'merah') + tb('finKirim:' + x.id, x.final ? 'Kirim pengganti' : 'Kirim PDF final', 'utama')) + '</div>';
    else h += '<p class="pdKet">' + (x.final ? 'Dokumen <b>selesai</b>. Salah unggah? Ganti di sini, versi lama tetap tersimpan.' : x.bisaFinal ? '1. <b>Export PDF</b> di atas. 2. Minta TTD <b>' + sv + '</b>. 3. Unggah hasilnya di sini.' : 'PDF final diunggah HRD sesudah TTD ' + sv + '.') + (x.bisaFinal ? ' PDF atau foto, maksimal 5 MB.' : '') + '</p>' + (x.bisaFinal ? '<div class="pdTb">' + (f.baca ? '<button type="button" disabled><span class="putar"></span> Membaca berkas…</button>' : inp(x.final ? 'Ganti PDF final' : 'Pilih PDF final', x.final ? '' : 'utama')) + '</div>' : '');
    if (f.psn) h += '<div class="pdPsn" role="alert">' + esc(f.psn) + '</div>';
    if (R0.length > 1 || (R0.length && !x.final)) h += '<p class="pdKet" style="margin-top:14px"><b>Riwayat unggahan</b></p>' + R0.slice().reverse().map(function (r) { return '<p class="pdKet" style="margin:8px 0 0">Versi ' + r.n + ', ' + esc(r.oleh) + ' ' + tgl(r.waktu) + ' ' + esc(String(r.waktu).slice(11, 16)) + '</p><div class="pdTb" style="margin-top:6px">' + tbFinal(x.id, r.n, 'Lihat versi ' + r.n) + '</div>'; }).join('');
    return '<div class="w3-kotak" data-w3u><h3>PDF final ber-TTD lengkap</h3>' + h + '</div>';
  }
  function ukuranB64(b) { var n = b.length * 0.75; return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function pilihFinal(id, el) {
    var bk = el.files && el.files[0], lama = FIN[id] || {}; el.value = ''; if (!bk || lama.sibuk) return; var pdf = /pdf/i.test(bk.type) || /\.pdf$/i.test(bk.name || '');
    FIN[id] = { baca: true }; var F0 = FIN[id]; lapis();
    (pdf ? bacaPdf(bk) : /^image\//i.test(bk.type) || /\.(jpe?g|png|heic|webp)$/i.test(bk.name || '') ? kompres(bk) : Promise.reject(new Error('Pilih berkas PDF atau foto.'))).then(function (d) {
      if (FIN[id] !== F0) return; if (pdf && d.indexOf('data:application/pdf;base64,JVBERi') !== 0) throw new Error('Berkas ini bukan PDF yang bisa dibuka.');
      FIN[id] = { data: d, nama: bk.name || (pdf ? 'PDF final' : 'Foto'), ukuran: (pdf ? 'PDF, ' : 'Foto, ') + ukuranB64(d), cid: cidBaru() }; lapis();
    }).catch(function (e) { if (FIN[id] !== F0) return; lama.psn = ((e && e.message) || 'Berkas tidak bisa dibaca.') + (lama.data ? ' Berkas sebelumnya masih dipakai.' : ''); FIN[id] = lama; if (lapisEl) lapis(); });
  }
  /** PDF: dibuka lewat WHL_BERKAS (lihat + simpan). Foto: tampil penuh di App + tombol Unduh. */
  function bukaFinal(id, src, akhir) {
    var x = cari(id) || {}, m = /^data:([^;,]+)/.exec(src), mime = m ? m[1] : 'application/pdf', pdf = mime === 'application/pdf', nama = 'Perjalanan-Dinas-FINAL-' + String(x.nama || '').replace(/[^A-Za-z0-9]+/g, '-').slice(0, 30) + '-' + id + (akhir || '') + (pdf ? '.pdf' : mime === 'image/png' ? '.png' : '.jpg'), simpanB = function () { return window.WHL_BERKAS.buka(nama, src.replace(/^data:[^,]*,/, ''), mime); };
    if (pdf) return simpanB();
    tutupLihat(); lihatEl = document.createElement('div'); lihatEl.className = 'pdLihat lapis tampil';
    lihatEl.innerHTML = '<div class="ats"><button type="button" data-tutup aria-label="Tutup">' + W.ikon('silang') + '</button><b style="flex:1">PDF final (foto)</b><button type="button" data-unduh aria-label="Unduh">' + W.ikon('unduh') + '</button></div><div class="gb"><img alt="PDF final"></div>'; document.body.appendChild(lihatEl);
    lihatEl.querySelector('img').src = src; lihatEl.addEventListener('click', function (ev) { if (ev.target.closest('[data-unduh]')) simpanB(); else if (ev.target.closest('[data-tutup]') || ev.target.classList.contains('gb')) tutupLihat(); });
  }
  function lihatFinal(id, n) {
    if (BUKA_FIN) return; BUKA_FIN = id + ':' + n; delete GAGAL[id]; lapis();
    panggil('lihat', { id: id, berkas: true, final: true, versi: n || 0 }, 90000).then(function (h) { if (!h || !h.ok || !h.src) throw new Error((h && h.pesan) || 'PDF final gagal diambil'); return bukaFinal(id, h.src, n ? '-v' + n : ''); })
      .then(function () { BUKA_FIN = ''; if (lapisEl) lapis(); }, function (e) { BUKA_FIN = ''; GAGAL[id] = 'PDF final belum terbuka: ' + String((e && e.message) || 'cek sinyal').replace(/\.\s*$/, '') + '. Ketuk lagi.'; if (lapisEl) lapis(); });
  }
  function kirimFinal(id) {
    var f = FIN[id]; if (!f || !f.data || f.sibuk) return; f.sibuk = true; f.psn = ''; lapis();
    panggil('final', { id: id, file: f.data, cid: f.cid }, 120000).then(function (h) {
      if (h && h.login === false) throw new Error('Sesi habis. Keluar lalu masuk lagi'); if (!h || !h.ok) throw new Error((h && h.pesan) || 'PDF final belum tersimpan');
      if (FIN[id] === f) delete FIN[id]; if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'PDF final tersimpan.');
      var dulu = cariHrd(id), g = function (y) { return y.id === id ? h.data : y; }; if (AWAL && dulu && !dulu.final && AWAL.perluFinal) AWAL.perluFinal--;
      if (HRD && HRD.list) HRD.list = HRD.list.map(g); if (AWAL && AWAL.list) AWAL.list = AWAL.list.map(g); if (lapisEl) lapis();
    }).catch(function (e) { f.sibuk = false; f.psn = 'Belum terkirim: ' + String((e && e.message) || 'cek sinyal').replace(/\.\s*$/, '') + '. Berkasnya masih ada di sini, ketuk Kirim lagi (tidak akan dobel).'; if (R.bunyi) R.bunyi('gagal'); if (lapisEl) lapis(); });
  }

  function yakin(k) { batalYakin = k; lapis(); setTimeout(function () { if (batalYakin === k) { batalYakin = ''; if (lapisEl) lapis(); } }, 4000); }
  function cariHrd(id) { return ((HRD && HRD.list) || []).filter(function (x) { return x.id === id; })[0]; }
  function klik(ev) {
    var b = ev.target.closest && ev.target.closest('[data-p]'); if (!b) return; var n = b.getAttribute('data-p'); if (R.getar) R.getar();
    if (n === 'tutup') { tutup(); return; }
    if (n === 'kembali' || n === 'sukTutup') { kembali(); return; }
    if (n === 'sukPdf') { if (SUKD) bukaPdf(SUKD); return; }
    if (n.indexOf('rinci:') === 0) { pindah('maju', b, function () { HAL = n.slice(6); PIL = null; }); return; }
    if (n.indexOf('saring:') === 0) { SARING = n.slice(7); lapis(); return; }
    if (n === 'ulang') { galat = ''; AWAL = null; lapis(); muatAwal(); return; }
    if (n === 'ulangHrd') { HRD = null; PIL = null; lapis(); return; }
    if (n.indexOf('tab:') === 0) { var tk = n.slice(4), U = ['form', 'saya', 'hrd'], ar = U.indexOf(tk) > U.indexOf(TAB) ? 1 : -1; if (tk === TAB) return; W.pindahTab(lapisEl, function () { TAB = tk; HAL = ''; PIL = null; if (TAB === 'hrd') HRD = null; lapis(); }, ar); return; }
    if (n === 'tutupPil') { PIL = null; lapis(); return; }
    if (n.indexOf('pil:') === 0) { var pp = n.split(':'), pz = cariHrd(pp[2]); if (pz) { PIL = { aksi: pp[1], id: pz.id, mulai: pz.mulai, selesai: pz.selesai }; lapis(); } return; }
    if (n.indexOf('terima:') === 0) { var ti = n.slice(7); if (batalYakin !== 'T' + ti) { yakin('T' + ti); return; } batalYakin = ''; putus('putus', { id: ti, keputusan: 'TERIMA' }); return; }
    if (n.indexOf('alasan:') === 0) { if (!PIL) return; var tl = PIL.aksi === 'tolak', al = ((tl ? HRD.alasanTolak : HRD.alasanBatal) || [])[+n.slice(7)]; putus(tl ? 'putus' : 'cabut', tl ? { id: PIL.id, keputusan: 'TOLAK', alasan: al } : { id: PIL.id, alasan: al }); return; }
    if (n.indexOf('simpanTgl:') === 0) { if (!PIL) return; if (hariAntara(PIL.mulai, PIL.selesai) < 1) { roti('Tanggal s/d tidak boleh sebelum tanggal mulai.'); return; } putus('ubahtgl', { id: PIL.id, mulai: PIL.mulai, selesai: PIL.selesai }); return; }
    if (n.indexOf('lanjut:') === 0) { if (!PIL || !PIL.data) return; var dl = {}; Object.keys(PIL.data).forEach(function (k) { dl[k] = PIL.data[k]; }); dl.lewati = true; putus(PIL.fn, dl); return; }
    if (n.indexOf('ulangAbsen:') === 0) { putus('ulang', { id: n.slice(11) }); return; }
    if (n === 'kirimTtd') { var s1 = periksa(); if (s1) { pesan(s1); if (R.bunyi) R.bunyi('gagal'); return; } pesan(''); bukaPad(''); return; } /* perdin-ttd-app-17des */
    if (n.indexOf('ttd:') === 0) { bukaPad(n.slice(4)); return; }
    if (n.indexOf('finLihat:') === 0) { var fl = n.split(':'); lihatFinal(fl[1], +fl[2] || 0); return; }
    if (n.indexOf('finCek:') === 0) { var fc = FIN[n.slice(7)]; if (fc && fc.data) bukaFinal(n.slice(7), fc.data, '-CEK'); return; }
    if (n.indexOf('finBuang:') === 0) { delete FIN[n.slice(9)]; lapis(); return; }
    if (n.indexOf('finKirim:') === 0) { kirimFinal(n.slice(9)); return; }
    if (n.indexOf('ekspor:') === 0) { ekspor(n.slice(7)); return; }
    if (n === 'pdf' || n === 'draf') { if (!sibuk) simpan(n === 'pdf'); return; }
    if (n.indexOf('pdf1:') === 0) { var x = cari(n.slice(5)); if (x) bukaPdf(x); return; }
    if (n.indexOf('lihat:') === 0) { lihat(n.slice(6)); return; }
    if (n.indexOf('ubah:') === 0) { var y = cari(n.slice(5)); if (y) pindah('mundur', null, function () { F = dariData(y); CID = ''; PESAN = ''; TAB = 'form'; HAL = ''; }); return; }
    if (n.indexOf('batal:') === 0) {
      var id = n.slice(6); if (batalYakin !== id) { yakin(id); return; }
      batalYakin = ''; panggil('batal', { id: id }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (F && F.id === id) F = null; muatAwal(); }, function (e) { roti((e && e.message) || 'Gagal.'); });
    }
  }
  function buka(ctx, tab) {
    CTX = ctx || CTX; if (!W) { roti('Tutup lalu buka lagi App WHL, layarnya belum lengkap termuat.'); return; } cekSiapa(); if (!boleh()) { roti('Perjalanan dinas belum tersedia di server.'); return; }
    HAL = ''; SUK = null; PIL = null; SARING = ''; TAB = tab === 'hrd' || tab === 'saya' ? tab : 'form'; if (TAB === 'hrd') HRD = null; lapis(); muatAwal();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-pd-buka]'); if (!b) return; if (R.getar) R.getar(); buka(CTX, b.getAttribute('data-pd-buka')); });
  window.WHL_PERDIN = { boleh: boleh, buka: buka, tutup: tutup, kartuHtml: kartuHtml, pasang: function (c) { CTX = c || CTX; }, kembali: kembali, lupakan: function () { AWAL = null; HRD = null; F = null; CID = ''; SIAPA = ''; GAGAL = {}; FIN = {}; BUKA_FIN = ''; tutupPad(); tutup(); } };
})();
