/* WHL App — LAPOR HAZARD + LAPORAN SAYA + VALIDASI HAZARD (tahap 4 rancangan Upgrade\app-beranda-poin-16nov §1 no 9, §3, §7.5).
 * Paket app-tahap36-17nov tim B (Andro, 17 Nov 2026). Server: DASHBOARD PusatHazard.gs (Armand) —
 *   pusatHazardOpsi(token) / pusatHazardKirim(token, d) / pusatHazardSaya(token) / pusatHazardAntre(token) /
 *   pusatHazardPutus(token, id, status, alasan) / pusatHazardAngkatWa(token, idKendala, jenis) / pusatHazardBerkas(token, id, 'foto'|'suara').
 * - Lapor: tombol besar -> kamera langsung (atau galeri), foto WAJIB, lokasi GPS otomatis (wajib), jenis bahaya (chip ikon),
 *   keterangan KETIK atau REKAM SUARA (MediaRecorder 24 kbps, maks 60 dtk). Kirim pakai cid (anti dobel); sinyal putus = antrean di HP, dikirim ulang otomatis.
 * - Laporan saya: Dikirim -> Dicek HSE -> Valid +8 poin (v3.36 kalibrasi; angka dari server OPSI.poin) / Ditolak (+alasan) / Digabung.
 * - Validasi (peran hse, adminhse, pengawas, pimpinan, penuh): Nunggu / Sudah 48 jam / Bot WA (Catatan Kendala WA kategori Jalan, bisa diangkat jadi hazard).
 * Menu tampil hanya kalau pusatPing memuat fungsinya. Tidak menulis ke sheet mana pun selain lewat RPC server di atas.
 * gaya-a-hazard-15des (Gepi): susunan layar gaya A (WHL_3D): tab Lapor / Laporan saya / Validasi di dalam layar, tombol kamera besar (tetap langsung kamera), layar sukses. Panggilan server dan isi yang dikirim tidak berubah.
 * Pemasangan di app.js cuma 3 baris (menu Beranda/Lainnya + notif); klik menu [data-ke="hazard"|"hazardCek"] ditangani file ini sendiri.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA, Simpan = API.Simpan;
  var VALIDATOR = ['hse', 'adminhse', 'pengawas', 'pimpinan', 'penuh'];
  var JENIS0 = ['Jalan licin', 'Jalan berlubang', 'Longsor / tebing', 'Genangan / banjir', 'Debu tebal', 'Rambu rusak / hilang', 'Unit mogok di jalan', 'Material tumpah', 'Penerangan kurang', 'Lainnya'];
  var IKJ = { 'Jalan licin': '💧', 'Jalan berlubang': '🕳️', 'Longsor / tebing': '⛰️', 'Genangan / banjir': '🌊', 'Debu tebal': '🌫️', 'Rambu rusak / hilang': '🚧', 'Unit mogok di jalan': '🚛', 'Material tumpah': '🪨', 'Penerangan kurang': '🔦', 'Lainnya': '⚠️' };
  var ALASAN = ['Foto tidak jelas', 'Bukan hazard', 'Sudah ditangani', 'Lokasi tidak sesuai', 'Laporan dobel'];
  var MAKS_ANTRE = 4, BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  (function () { var K = window.WHL_KONFIG; if (K && K.RILIS_FITUR) { if (!K.RILIS_FITUR.hazard) K.RILIS_FITUR.hazard = '2026-11-18'; if (!K.RILIS_FITUR.hazardCek) K.RILIS_FITUR.hazardCek = '2026-11-18'; } })(); /* label Baru 7 hari; tanggal di konfig.js menang kalau diisi integrator */

  var CTX = null, AKUN = '', OPSI = null, SAYA = null, ANTRE = [], VAL = null, nTunggu = 0;
  var lapisEl = null, layar = '', tabV = 'tunggu', bukaId = '', tolakId = '', kirimJalan = false, antreJalan = false, notifCari = '', BERKAS = {}, REK = null, GPSW = null, AUDIO = null, sibuk = {};
  var F = formBaru(), W3 = window.WHL_3D, tabL = 'lapor';
  function formBaru() { return { foto: '', jenis: '', ket: '', suara: null, lok: null, lokGalat: '', lokCari: false }; }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi(); }
  function punya(fn) { return API.Pusat.asli() && API.Pusat.punya(fn); }
  function boleh(S) { return !!(S || sesi()) && punya('pusatHazardKirim') && !matiAktif(); }
  /* kontrak §umum: {ok:true, aktif:false} = fitur dimatikan admin -> menu DISEMBUNYIKAN (diingat 6 jam per akun; aturFitur(true) dari pusatKegiatanBeranda.fitur.hazard membuka lagi) */
  var MATI = 0, MATI_MS = 6 * 3600000;
  function matiAktif() { return MATI && Date.now() - MATI < MATI_MS; }
  function aturFitur(nyala) { var m = nyala === false ? Date.now() : 0; if (!!m === !!matiAktif()) return; MATI = m; if (AKUN) Simpan.taruh('whlHazardMati_' + AKUN, m ? String(m) : null); if (m && lapisEl) tutup(); else if (CTX && CTX.perbarui) CTX.perbarui(); }
  function bolehValidasi(S) { S = S || sesi(); return !!(S && S.user) && punya('pusatHazardAntre') && VALIDATOR.indexOf(S.user.peran) >= 0 && !(OPSI && OPSI.bolehValidasi === false); }
  function akunDari(S) { return String((S && (S.idProfil || S.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function panggil(fn, args, ms) { return API.Pusat.panggil(fn, [sesi().tokenPusat].concat(args || []), ms || 30000); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function jaringan(e) { return /failed to fetch|networkerror|load failed|network|lama menjawab|HTTP 5\d\d|sibuk|offline|abort/i.test(String((e && e.message) || e)); }
  function hariIni() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function waktu(s) {
    if (typeof s === 'number') { var d = new Date(s); s = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + 'T' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/); if (!m) return esc(s || '');
    return (m[1] + '-' + m[2] + '-' + m[3] === hariIni() ? 'Hari ini' : (+m[3]) + ' ' + BLN[+m[2] - 1]) + ' ' + m[4] + '.' + m[5];
  }
  function durTeks(d) { d = Math.max(0, Math.round(d)); return Math.floor(d / 60) + ':' + ('0' + d % 60).slice(-2); }
  function jenisL() { return (OPSI && Array.isArray(OPSI.jenis) && OPSI.jenis.length) ? OPSI.jenis : JENIS0; }
  function ik(j) { return IKJ[j] || '⚠️'; }
  function peranTeks(p) { return { driver: 'Driver', pengawas: 'Pengawas', hse: 'HSE', adminhse: 'Admin HSE', pimpinan: 'Pimpinan', penuh: 'Admin', admin: 'Admin', mekanik: 'Mekanik' }[p] || (p ? String(p).charAt(0).toUpperCase() + String(p).slice(1) : ''); }
  function tagSumber(x) { return x.sumber === 'WA' ? 'WA grup' : x.peran === 'driver' ? 'App, Driver' : 'App' + (x.peran ? ', ' + peranTeks(x.peran) : ''); }

  function gaya() {
    if (document.getElementById('hzGaya')) return; var st = document.createElement('style'); st.id = 'hzGaya';
    st.textContent = '.hzLapis{font-size:15px;line-height:1.45}'
    + '.hzLapis h2{font-size:16.5px;font-weight:800;line-height:1.3;margin:0 0 12px}'
    + '.hzLapis h2 small{font-size:13px;font-weight:600;color:var(--w3-rd);margin-left:6px}'
    + '.hzLapis .w3-tab{margin-bottom:14px}'
    + '.hzLapis .w3-tab button{padding:0 6px;font-size:13.5px}'
    + '.hzLapis.hzBw .w3-isi{padding-bottom:calc(128px + env(safe-area-inset-bottom))}'
    + '.hzLapis .hzBesar{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-height:238px;padding:20px 16px 22px;box-sizing:border-box;border-radius:30px;text-align:center;color:#fff;cursor:pointer;background:radial-gradient(circle at 50% 34%,#f2635c 0,#cf2f35 46%,#9d1a24 100%);box-shadow:0 1.5px 0 rgba(255,255,255,.5) inset,0 -6px 0 rgba(0,0,0,.22) inset,0 16px 24px -10px rgba(150,20,30,.7);transition:transform .09s;-webkit-tap-highlight-color:transparent}'
    + '.hzLapis .hzBesar:active{transform:translateY(4px) scale(.985)}'
    + '.hzLapis .hzBesar .ikB{position:absolute;left:50%;top:22px;width:112px;height:112px;margin-left:-56px;border-radius:50%;display:grid;place-items:center;color:#b3202a;background:linear-gradient(180deg,#fff,#ffd9d4);box-shadow:0 2px 0 #fff inset,0 -7px 10px -3px rgba(179,32,42,.35) inset,0 12px 16px -4px rgba(70,0,8,.6),0 0 0 11px rgba(255,255,255,.14)}'
    + '.hzLapis .hzBesar .ikB .w3-ik{width:54px;height:54px}'
    + '.hzLapis .hzBesar b{font-size:21px;font-weight:800;line-height:1.25}'
    + '.hzLapis .hzBesar small{font-size:14px;font-weight:600;margin-top:3px}'
    + '.hzLapis .hzGaleri{display:flex;align-items:center;justify-content:center;gap:9px;min-height:56px;margin-top:14px;border-radius:20px;font-weight:700;font-size:15.5px;cursor:pointer;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}'
    + '.hzLapis .hzGaleri:active{transform:translateY(2px)}'
    + '.hzLapis .w3-ik{vertical-align:-4px}'
    + '.hzLapis .hzCatat{text-align:center;font-size:13.5px;line-height:1.5;color:var(--w3-rd);margin:14px 6px 0}'
    + '.hzLapis #hzLokAwal{display:table;margin:14px auto 0;padding:9px 16px;border-radius:99px;font-weight:700;color:var(--w3-tk);background:var(--w3-gr)}'
    + '.hzLapis #hzLokAwal .w3-ik{width:18px;height:18px;margin-right:6px}'
    + '.hzLapis .hzFoto{position:relative;display:block;width:100%;aspect-ratio:16/10;border-radius:24px;overflow:hidden;background:var(--w3-kr2);box-shadow:var(--w3-timbul)}'
    + '.hzLapis .hzFoto img{width:100%;height:100%;object-fit:cover;display:block}'
    + '.hzLapis .hzFoto span{position:absolute;right:10px;top:10px;display:grid;place-items:center;width:38px;height:38px;border-radius:50%;color:#fff;background:rgba(5,14,32,.66)}'
    + '.hzLapis .hzLok{display:flex;align-items:center;gap:11px;margin:12px 0;padding:12px 14px;border-radius:20px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}'
    + '.hzLapis .hzLok>i{flex:none;width:40px;height:40px;border-radius:14px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,#21a866,#0b7c45);box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 3px 4px -1px rgba(0,60,30,.5)}'
    + '.hzLapis .hzLok.cari>i{background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));animation:hzDenyut 1.2s ease-in-out infinite}'
    + '.hzLapis .hzLok.galat>i{background:linear-gradient(180deg,#e2504f,#b3202a)}'
    + '.hzLapis .hzLok div{flex:1;min-width:0}'
    + '.hzLapis .hzLok b{display:block;font-size:14.5px}'
    + '.hzLapis .hzLok small{display:block;color:var(--w3-rd);font-size:13px;line-height:1.4}'
    + '.hzLapis .hzLok button{flex:none}'
    + '.hzLapis .hzGanti{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 14px}'
    + '.hzLapis .hzGanti label,.hzLapis .w3-kecilT{display:flex;align-items:center;justify-content:center;gap:7px;box-sizing:border-box;cursor:pointer}'
    + '.hzLapis .hzGanti label{min-height:48px;border-radius:16px;font-weight:700;font-size:14px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}'
    + '.hzLapis .hzGanti .w3-ik,.hzLapis .w3-kecilT .w3-ik{width:19px;height:19px}'
    + '.hzLapis .hzChips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}'
    + '.hzLapis .hzChip{display:flex;align-items:center;gap:9px;min-width:0;min-height:54px;padding:6px 10px;border-radius:17px;text-align:left;font-weight:700;font-size:13.5px;line-height:1.25;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:0 0 0 1px var(--w3-gr),var(--w3-timbul);transition:transform .08s}'
    + '.hzLapis .hzChip:active{transform:translateY(2px)}'
    + '.hzLapis .hzChip i{flex:none;font-style:normal;font-size:23px;line-height:1;filter:drop-shadow(0 3px 2px rgba(0,0,0,.28))}'
    + '.hzLapis .hzChip.on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))}'
    + '.hzLapis textarea,.hzLapis .isian{display:block;width:100%;min-width:0;min-height:54px;box-sizing:border-box;padding:13px 15px;border-radius:17px;border:1.5px solid var(--w3-tp);background:var(--w3-kr);color:var(--w3-tk);font:600 16px/1.45 "Plus Jakarta Sans",Nunito,sans-serif;box-shadow:0 2px 3px rgba(10,30,70,.08) inset}'
    + '.hzLapis textarea{min-height:92px;resize:vertical}'
    + '.hzLapis textarea::placeholder,.hzLapis .isian::placeholder{font-weight:500;color:var(--w3-rd);opacity:.85}'
    + '.hzLapis textarea:focus,.hzLapis .isian:focus{outline:3px solid var(--w3-tt);outline-offset:1px}'
    + '.hzLapis .hzKet{display:flex;flex-wrap:wrap;gap:10px}'
    + '.hzLapis .hzKet textarea{flex:1 1 100%}'
    + '.hzLapis .hzMic{flex:1 1 100%;display:flex;align-items:center;justify-content:center;gap:10px;min-height:54px;border-radius:18px;font-weight:700;font-size:15px;color:#b3202a;background:#ffe3e1;box-shadow:var(--w3-timbul)}'
    + 'html[data-tema="gelap"] .hzLapis .hzMic:not(.rekam){background:#43191d;color:#ffb3ac}'
    + '.hzLapis .hzMic.rekam{color:#fff;background:linear-gradient(180deg,#dd3f43,#b3202a);animation:hzDenyut 1.2s ease-in-out infinite}'
    + '.hzLapis .hzMic.rekam b{font-size:20px;font-variant-numeric:tabular-nums}'
    + '@keyframes hzDenyut{50%{box-shadow:0 0 0 8px rgba(229,72,77,.24)}}'
    + '.hzLapis .hzSuara{display:flex;align-items:center;gap:8px;margin-top:10px;padding:7px 7px 7px 14px;border-radius:18px;background:var(--w3-gr);font-weight:700;font-size:14px}'
    + '.hzLapis .hzSuara .tx{flex:1;min-width:0}'
    + '.hzLapis .hzSuara button{min-height:44px;padding:0 14px;border-radius:14px;font-weight:700;font-size:13.5px;background:var(--w3-kr);box-shadow:var(--w3-timbul)}'
    + '.hzLapis .hzSuara .hps{color:#b3202a}'
    + 'html[data-tema="gelap"] .hzLapis .hzSuara .hps{color:#ff9d92}'
    + '.hzLapis .hzBatal{display:block;margin:4px auto 0;color:var(--w3-rd)}'
    + '.hzLapis .hzBaris{display:flex;gap:12px;align-items:flex-start}'
    + '.hzLapis .hzIk{flex:none;display:grid;place-items:center;width:48px;height:48px;border-radius:17px;font-size:25px;line-height:1;background:var(--w3-gr);box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 3px 5px -2px rgba(10,30,70,.4)}'
    + '.hzLapis .w3-kartu{display:block;width:100%;box-sizing:border-box;padding:14px;margin-bottom:12px;text-align:left}'
    + '.hzLapis .w3-kartu .tx{flex:1;min-width:0}'
    + '.hzLapis .w3-kartu .tx b{display:block;font-size:15.5px;font-weight:800;line-height:1.3}'
    + '.hzLapis .w3-kartu .tx small{display:block;margin-top:2px;font-size:13px;line-height:1.45;color:var(--w3-rd);overflow-wrap:anywhere}'
    + '.hzLapis .w3-kartu .w3-lenc{flex:none}'
    + '.hzLapis .w3-tahap{margin:14px 0 2px}'
    + '.hzLapis .hzKecil{font-size:13px;line-height:1.5;color:var(--w3-rd);margin:10px 0 0}'
    + '.hzLapis .hzAlasan{margin:12px 0 0;padding:10px 13px;border-radius:15px;font-size:13.5px;font-weight:600;line-height:1.45;background:#ffe0de;color:#8c1212}'
    + '.hzLapis .hzMirip{margin:12px 0 0;padding:10px 13px;border-radius:15px;font-size:13.5px;font-weight:600;line-height:1.45;background:#fff0c9;color:#5c3c00}'
    + '.hzLapis .hzDuaT{display:flex;flex-wrap:wrap;gap:9px;margin-top:12px}'
    + '.hzLapis .hzDuaT>*{flex:1 1 40%;box-shadow:0 0 0 1px var(--w3-gr),var(--w3-timbul)}'
    + '.hzLapis .hzPoin{flex:none;font-size:22px;font-weight:800;color:#0c7a3f}'
    + 'html[data-tema="gelap"] .hzLapis .hzPoin{color:#5fe39a}'
    + '.hzLapis .w3-chips{margin-bottom:12px}'
    + '.hzLapis .hzVk{padding:10px 10px 14px;border-radius:28px}'
    + '.hzLapis .hzVf{border-radius:21px;overflow:hidden;aspect-ratio:4/3;display:grid;place-items:center;color:var(--w3-rd);font-size:13.5px;background:var(--w3-bg);text-align:center}'
    + '.hzLapis .hzVf img{width:100%;height:100%;object-fit:cover;display:block}'
    + '.hzLapis .hzVi{padding:14px 6px 0}'
    + '.hzLapis .hzVj{display:flex;align-items:center;gap:10px;font-size:19px;font-weight:800;line-height:1.25}'
    + '.hzLapis .hzVj span{flex:1;min-width:0}'
    + '.hzLapis .hzVj i{font-style:normal;font-size:27px;line-height:1}'
    + '.hzLapis .hzRin{margin-top:10px}'
    + '.hzLapis .hzRin>div{display:flex;justify-content:space-between;gap:14px;padding:9px 0;border-top:1px dashed var(--w3-gr);font-size:14px}'
    + '.hzLapis .hzRin span{color:var(--w3-rd);font-size:13.5px}'
    + '.hzLapis .hzRin b{font-weight:700;text-align:right;overflow-wrap:anywhere}'
    + '.hzLapis .hzKetV{margin-top:8px;padding:12px 14px;border-radius:17px;background:var(--w3-gr);font-size:14.5px;line-height:1.5;overflow-wrap:anywhere}'
    + '.hzLapis .hzDua{display:grid;grid-template-columns:1fr 1.4fr;gap:10px;margin-top:16px}'
    + '.hzLapis .hzDua.satu{grid-template-columns:1fr}'
    + '.hzLapis .hzDua .ok{background:linear-gradient(180deg,#128446,#0b7038)!important;box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 5px 0 #064a24}'
    + '.hzLapis .hzDua .no{color:#b3202a}'
    + 'html[data-tema="gelap"] .hzLapis .hzDua .no{color:#ff9d92}'
    + '.hzLapis button:disabled{opacity:.6}'
    + '.hzLapis .hzTolak{margin-top:16px;padding-top:14px;border-top:1.5px dashed var(--w3-gr)}'
    + '.hzLapis .hzTolak .isian{margin-top:10px}'
    + '.hzLapis .hzWaT{margin:12px 0;padding:11px 14px;border-radius:4px 16px 16px 16px;background:#dcf8c6;color:#10240f;font-size:14px;line-height:1.5;overflow-wrap:anywhere;box-shadow:0 2px 3px rgba(0,0,0,.16)}'
    + 'html[data-tema="gelap"] .hzLapis .hzWaT{background:#0a5544;color:#eafff5}'
    + '.hzLapis .hzWaAksi{display:flex;gap:9px}'
    + '.hzLapis .hzWaAksi select{flex:1;min-width:0;font-size:14px;padding:8px 12px}'
    + '.hzLapis .hzWaAksi button{flex:none;padding:0 18px!important}'
    + '.hzLapis .hzSukses{position:absolute;inset:0;z-index:50}'
    + '.hzLihat{position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.92);display:grid;place-items:center;padding:16px}'
    + '.hzLihat img{max-width:100%;max-height:100%;border-radius:10px}'
    + '.hzLihat span{position:absolute;top:calc(14px + env(safe-area-inset-top));right:16px;color:#fff;font-size:15px;font-weight:800;background:rgba(60,60,60,.85);padding:10px 16px;border-radius:99px}'
    + '.jlTag{display:inline-block;font-size:11px;font-weight:800;padding:3px 8px;border-radius:7px;margin:4px 4px 0 0;background:var(--panel2);color:var(--redup)}'
    + '.jlTag.tg{background:rgba(32,195,180,.15);color:#0b6f67}'
    + '.jlTag.tp{background:rgba(255,197,48,.2);color:var(--tKuning)}'
    + '.jlTag.tw{background:rgba(22,163,74,.14);color:#126a33}'
    + '.jlTag.tt{background:var(--tint);color:var(--utama)}'
    + '.jlTag.td{background:rgba(122,92,240,.15);color:#5a3fd0}'
    + 'html[data-tema="gelap"] .jlTag.tg{color:#5fe0d2}'
    + 'html[data-tema="gelap"] .jlTag.tw{color:#5fe39a}'
    + 'html[data-tema="gelap"] .jlTag.tt{color:var(--tBiru)}'
    + 'html[data-tema="gelap"] .jlTag.td{color:#b9a8ff}'
    + '@media (min-width:700px){.hzLapis .hzChips{grid-template-columns:repeat(3,minmax(0,1fr))}}'
    + '@media (max-width:350px){.hzLapis .hzChip{font-size:13px;padding:6px 8px;gap:7px}.hzLapis .hzChip i{font-size:20px}.hzLapis .w3-tab button{font-size:12.5px;padding:0 3px}}'
    + '@media (prefers-reduced-motion:reduce){.hzLapis .hzMic.rekam,.hzLapis .hzLok.cari>i{animation:none}}';
    document.head.appendChild(st);
  }

  /* ---------- pasang (dipanggil app.js tiap menu digambar) ---------- */
  function pasang(ctx) {
    CTX = ctx || CTX; var a = akunDari(sesi());
    if (a === AKUN) return;
    AKUN = a; OPSI = null; SAYA = null; VAL = null; nTunggu = 0; ANTRE = []; BERKAS = {}; F = formBaru(); MATI = 0;
    if (!a) return;
    Simpan.ambil('whlHazardMati_' + a).then(function (v) { if (AKUN === a && Number(v) && Date.now() - Number(v) < MATI_MS) { MATI = Number(v); if (CTX && CTX.perbarui) CTX.perbarui(); } });
    Simpan.ambil('whlHazardAntre_' + a).then(function (v) { if (AKUN !== a) return; try { var L = JSON.parse(v || '[]'); ANTRE = Array.isArray(L) ? L : []; } catch (e) { ANTRE = []; } if (ANTRE.length) setTimeout(kirimAntrean, 6000); });
  }
  function simpanAntre() { if (AKUN) Simpan.taruh('whlHazardAntre_' + AKUN, ANTRE.length ? JSON.stringify(ANTRE) : null); }
  function jumlahTunggu() { return nTunggu; }

  /* ---------- lapis ---------- */
  /** o = isi kepala (W3.kepala) + bawah:[tombol]. Layar yang sama digambar ulang di tempat: posisi gulir tetap, tanpa gerak masuk lagi */
  function lapis(judul, sub, isi, o) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis hzLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ganti); lapisEl.addEventListener('input', ketik);
      lapisEl.innerHTML = '<div class="w3-gulir"><div class="hzKp"></div><main class="w3-isi"></main></div><div class="hzBawah"></div>';
    }
    o = o || {}; var g = lapisEl.querySelector('.w3-gulir'), m = g.querySelector('main'), kunci = judul + '|' + (layar === 'val' ? tabV : tabL + !!F.foto), sama = lapisEl.getAttribute('data-k') === kunci, k = { judul: judul, kecil: sub, kembali: 'data-h="tutup"' };
    lapisEl.setAttribute('data-j', judul); lapisEl.setAttribute('data-k', kunci); Object.keys(o).forEach(function (n) { if (n !== 'bawah') k[n] = o[n]; });
    g.querySelector('.hzKp').innerHTML = W3.kepala(k); m.classList.toggle('w3-naik', !o.pendek);
    m.innerHTML = tabHtml() + '<div class="w3-kubus"><div>' + (sama ? isi.replace(/ data-w3u/g, '') : isi) + '</div></div>';
    lapisEl.querySelector('.hzBawah').innerHTML = o.bawah ? W3.bawah(o.bawah) : ''; lapisEl.classList.toggle('hzBw', !!o.bawah);
    if (!sama) g.scrollTop = 0; W3.paralaks(lapisEl);
    isiFoto();
  }
  function tabHtml() {
    var L = [{ t: 'Lapor', attr: 'data-h="ke:lapor"' }, { t: 'Laporan saya', n: ANTRE.length || '', attr: 'data-h="ke:saya"' }];
    if (bolehValidasi()) L.push({ t: 'Validasi', n: nTunggu > 9 ? '9+' : nTunggu || '', attr: 'data-h="ke:val"' });
    return W3.tab(L, layar === 'val' ? 2 : tabL === 'saya' ? 1 : 0);
  }
  /** pindah tab Lapor / Laporan saya / Validasi */
  function keTab(t) {
    var a = layar === 'val' ? 2 : tabL === 'saya' ? 1 : 0, b = t === 'val' ? 2 : t === 'saya' ? 1 : 0; if (a === b) return; R.getar();
    W3.pindahTab(lapisEl, function () {
      if (t === 'val') { hentiRekam(false); hentiAudio(); bukaVal(); if (lapisEl) lapisEl.setAttribute('data-dari', 'lapor'); return; }
      tabL = t; if (a === 2) { tolakId = ''; lapisEl.removeAttribute('data-dari'); bukaLapor(); } else gambarLapor();
    }, b > a ? 1 : -1);
  }
  function layarSukses(o) { if (!lapisEl) return; var d = document.createElement('div'); d.className = 'hzSukses'; d.innerHTML = W3.sukses(o); lapisEl.appendChild(d); W3.rayakan(d); }
  function tutupSukses() { var d = lapisEl && lapisEl.querySelector('.hzSukses'); if (d) { d.remove(); return true; } return false; }
  function tutup() {
    hentiRekam(false); hentiGps(); hentiAudio();
    if (!lapisEl) return false; var d = lapisEl; lapisEl = null; layar = ''; tolakId = ''; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200);
    if (CTX && CTX.perbarui) CTX.perbarui(); return true;
  }
  function gagalHtml(pesan) { return W3.gagal({ ket: pesan, tombol: { t: 'Coba lagi', attr: 'data-h="ulang"' } }); }

  function buka(ctx, jenis) {
    pasang(ctx); gaya();
    if (jenis === 'val' && bolehValidasi()) return bukaVal();
    tabL = 'lapor'; return bukaLapor();
  }

  /* ================= LAPOR ================= */
  function bukaLapor() {
    layar = 'lapor'; gambarLapor(); mulaiGps();
    if (!OPSI) panggil('pusatHazardOpsi', []).then(function (h) {
      if (h && h.login === false) { tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (h && h.ok !== false) { OPSI = h; if (h.aktif === false) { aturFitur(false); return; } if (layar === 'lapor') gambarLapor(); if (CTX && CTX.perbarui && h.bolehValidasi === false) CTX.perbarui(); }
    }, function () { /* jalan terus dengan daftar jenis bawaan */ });
    muatSaya(); kirimAntrean();
  }
  function muatSaya() {
    return panggil('pusatHazardSaya', []).then(function (h) {
      if (h && h.login === false) return;
      if (h && h.ok !== false) { SAYA = h; if (h.aktif === false) { OPSI = { aktif: false, pesan: h.pesan }; aturFitur(false); } }
      else if (!SAYA) SAYA = { galat: (h && h.pesan) || 'Daftar laporan belum bisa dimuat.' };
      if (layar === 'lapor') { if (OPSI && OPSI.aktif === false) gambarLapor(); else gambarSaya(); }
    }, function (e) { if (!SAYA) SAYA = { galat: e.message }; if (layar === 'lapor') gambarSaya(); });
  }
  function gambarLapor() {
    if (OPSI && OPSI.aktif === false) { hentiGps(); roti(OPSI.pesan || 'Lapor hazard sedang ditutup.'); aturFitur(false); return; }
    var h = '', poin = (OPSI && OPSI.poin) || 8, maks = (OPSI && OPSI.maksPoinHari) || 1;
    if (tabL === 'saya') { gambarKepalaSaya(); return; }
    if (!F.foto) {
      h += '<label class="hzBesar" data-w3u><span class="ikB">' + W3.ikon('foto') + '</span><b>Foto bahaya sekarang</b><small>kamera langsung terbuka, lokasi otomatis</small><input type="file" accept="image/*" capture="environment" data-hf="foto" hidden></label>'
        + '<label class="hzGaleri" data-w3u>' + W3.ikon('gambar') + 'Pilih foto dari galeri<input type="file" accept="image/*" data-hf="foto" hidden></label>'
        + '<div id="hzLokAwal">' + lokRingkas() + '</div>'
        + '<p class="hzCatat">Poin cuma kalau divalidasi HSE / pengawas. Tidak melapor = tidak apa-apa.</p>';
      lapis('Lapor hazard', 'Keselamatan bersama', h, { label: 'Poin tiap laporan valid', angkaHtml: '<b>+' + esc(poin) + '</b>', ketHtml: 'maks ' + esc(maks) + ' laporan berpoin per hari', gambar: 'hazard', ikon: 'hazard' }); return;
    }
    h += '<button type="button" class="hzFoto" data-h="lihatFoto" aria-label="Lihat foto besar"><img src="' + F.foto + '" alt="Foto hazard"><span>' + W3.ikon('layar') + '</span></button><div id="hzLok">' + lokHtml() + '</div>'
      + '<div class="hzGanti"><label>' + W3.ikon('foto') + 'Foto ulang<input type="file" accept="image/*" capture="environment" data-hf="foto" hidden></label><label>' + W3.ikon('gambar') + 'Galeri<input type="file" accept="image/*" data-hf="foto" hidden></label></div>'
      + '<section class="w3-kotak" data-w3u><h2>Jenis bahaya <small>pilih satu</small></h2><div class="hzChips" role="radiogroup" aria-label="Jenis bahaya">' + jenisL().map(function (j) { return '<button type="button" class="hzChip' + (F.jenis === j ? ' on' : '') + '" role="radio" aria-checked="' + (F.jenis === j) + '" data-h="jenis" data-j="' + esc(j) + '"><i>' + ik(j) + '</i><span>' + esc(j) + '</span></button>'; }).join('') + '</div></section>'
      + '<section class="w3-kotak" data-w3u><h2>Keterangan <small>pilih ATAU rekam suara</small></h2><div class="hzKet"><textarea id="hzKet" rows="2" maxlength="' + ((OPSI && OPSI.ketMaks) || 500) + '" placeholder="Ketik singkat, mis. tanjakan KM 14 licin" aria-label="Keterangan">' + esc(F.ket) + '</textarea>' + micHtml() + '</div><div id="hzSuaraSlot">' + suaraHtml() + '</div></section>'
      + '<div id="hzGalat"></div><button type="button" class="w3-taut hzBatal" data-h="batalForm">Batal</button>';
    lapis('Lapor hazard', 'Keselamatan bersama', h, { pendek: 1, bawah: [{ html: kirimJalan ? 'Mengirim...' : 'Kirim laporan', attr: 'data-h="kirim"', mati: kirimJalan }] });
  }
  function gambarKepalaSaya() {
    var S = SAYA && !SAYA.galat ? SAYA : null, L = S && Array.isArray(S.daftar) ? S.daftar : [], c = { v: 0, t: 0, n: 0, g: 0 };
    L.forEach(function (x) { c[{ VALID: 'v', DITOLAK: 't', DIGABUNG: 'g' }[x.status] || 'n']++; });
    lapis('Lapor hazard', 'Keselamatan bersama', '<div id="hzSaya">' + sayaHtml() + '</div>', { label: 'Laporan saya', angkaHtml: '<b>' + (S ? L.length : SAYA ? '-' : '...') + '</b>', ketHtml: S && S.maksPoinHari ? 'berpoin hari ini ' + (S.poinHariIni || 0) + ' dari ' + esc(S.maksPoinHari) : '', gambar: 'peta',
      isiHtml: L.length ? W3.palang([[c.n, '#ffd35c', 'Dicek'], [c.v, '#4fdc92', 'Valid'], [c.g, '#9db7e8', 'Digabung'], [c.t, '#f2767b', 'Ditolak']]) : '' });
  }
  function lokRingkas() { return W3.ikon('pin') + (F.lok ? 'Lokasi siap (±' + Math.round(F.lok.ak) + ' m)' : F.lokGalat ? esc(F.lokGalat) : 'Mencari lokasi GPS...'); }
  function lokHtml() {
    var p = '<i>' + W3.ikon('pin') + '</i><div>';
    if (F.lok) return '<div class="hzLok">' + p + '<b>Lokasi didapat</b><small>' + F.lok.lat.toFixed(5) + ', ' + F.lok.lng.toFixed(5) + ' · ±' + Math.round(F.lok.ak) + ' m</small></div></div>';
    if (F.lokGalat) return '<div class="hzLok galat">' + p + '<b>Lokasi belum ada</b><small>' + esc(F.lokGalat) + '</small></div><button type="button" class="w3-kecilT" data-h="gps">Coba lagi</button></div>';
    return '<div class="hzLok cari">' + p + '<b>Mencari lokasi GPS...</b><small>Tetap di tempat sebentar</small></div></div>';
  }
  function gambarLok() {
    if (!lapisEl || layar !== 'lapor') return; var a = lapisEl.querySelector('#hzLok'), b = lapisEl.querySelector('#hzLokAwal');
    if (a) a.innerHTML = lokHtml(); if (b) b.innerHTML = lokRingkas();
  }
  function micHtml() {
    if (REK) return '<button type="button" class="hzMic rekam" data-h="stopRekam" aria-label="Berhenti merekam"><b id="hzDetik">' + durTeks((Date.now() - REK.t0) / 1000) + '</b>Ketuk untuk berhenti</button>';
    return '<button type="button" class="hzMic" data-h="rekam" aria-label="Rekam suara">' + W3.ikon('mik') + (F.suara ? 'Rekam ulang' : 'Rekam suara') + '</button>';
  }
  function suaraHtml() { return F.suara && !REK ? '<div class="hzSuara"><span class="tx">Pesan suara ' + durTeks(F.suara.dur) + '</span><button type="button" data-h="putarSaya">▶ Putar</button><button type="button" class="hps" data-h="hapusSuara" aria-label="Hapus rekaman">Hapus</button></div>' : ''; }
  function gambarSuara() {
    if (!lapisEl || layar !== 'lapor') return; var m = lapisEl.querySelector('.hzMic'), s = lapisEl.querySelector('#hzSuaraSlot');
    if (m) m.outerHTML = micHtml(); if (s) s.innerHTML = suaraHtml();
  }
  function galatForm(t) { var g = lapisEl && lapisEl.querySelector('#hzGalat'); if (g) { g.innerHTML = W3.pesan('salah', t); g.scrollIntoView({ block: 'center', behavior: 'smooth' }); } else roti(t); R.getar('gagal'); }

  /* ---------- Laporan saya ---------- */
  var ST = { DIKIRIM: 0, DICEK: 1, VALID: 2, DITOLAK: 2, DIGABUNG: 2 };
  function alurHtml(x) {
    var s = x.status, k = { DIKIRIM: 1, DICEK: 2, VALID: 3, DITOLAK: 2, DIGABUNG: 3 }[s];
    return W3.tahap(['Dikirim', 'Dicek HSE', s === 'VALID' ? 'Valid' : s === 'DITOLAK' ? 'Ditolak' : s === 'DIGABUNG' ? 'Digabung' : 'Hasil'], k == null ? 1 : k, { gagal: s === 'DITOLAK' });
  }
  function sayaHtml() {
    var h = ANTRE.map(function (a, i) {
      return '<div class="w3-kartu" data-w3u><div class="hzBaris"><span class="hzIk">' + ik(a.d.jenis) + '</span><div class="tx"><b>' + esc(a.d.jenis) + '</b><small>' + waktu(a.t) + (a.d.keterangan ? ' · ' + esc(a.d.keterangan.slice(0, 60)) : a.d.suara ? ' · pesan suara' : '') + '</small></div>' + W3.lencana(a.galat ? 'Ditolak server' : 'Menunggu sinyal', a.galat ? 'merah' : '') + '</div>'
        + (a.galat ? '<p class="hzAlasan">Ditolak server: ' + esc(a.galat) + '</p><div class="hzDuaT"><button type="button" class="w3-kecilT" data-h="hapusAntre:' + i + '">' + W3.ikon('hapus') + 'Hapus</button></div>' : '<p class="hzKecil">Tersimpan di HP, dikirim otomatis saat ada sinyal.</p><div class="hzDuaT"><button type="button" class="w3-kecilT" data-h="kirimAntre">Kirim sekarang</button></div>') + '</div>';
    }).join('');
    if (!SAYA) return h + W3.memuat(3);
    if (SAYA.galat) return h + W3.gagal({ ket: SAYA.galat, tombol: { t: 'Coba lagi', attr: 'data-h="ulangSaya"' } });
    var L = Array.isArray(SAYA.daftar) ? SAYA.daftar : [];
    if (!L.length) return h + (ANTRE.length ? '' : W3.kosong({ gambar: 'hazard', ikon: 'hazard', judul: 'Belum ada laporan', ket: 'Lihat bahaya di jalan? Foto dan laporkan.', tombol: { t: 'Lapor sekarang', attr: 'data-h="ke:lapor"' } }));
    return h + L.map(function (x) {
        return '<div class="w3-kartu" data-w3u><div class="hzBaris"><span class="hzIk">' + ik(x.jenis) + '</span><div class="tx"><b>' + esc(x.jenis) + '</b><small>' + waktu(x.waktu) + (x.keterangan ? ' · ' + esc(String(x.keterangan).slice(0, 70)) : x.adaSuara ? ' · pesan suara' : '') + '</small></div>' + (x.poin ? '<span class="hzPoin">+' + x.poin + '</span>' : '') + '</div>'
          + alurHtml(x)
          + (x.status === 'DITOLAK' && x.alasan ? '<p class="hzAlasan">Alasan: ' + esc(x.alasan) + (x.dicekOleh ? ' (' + esc(x.dicekOleh) + ')' : '') + '</p>' : '')
          + (x.status === 'DIGABUNG' ? '<p class="hzKecil">Bahaya ini sudah dilaporkan orang lain lebih dulu, laporanmu digabung (tanpa poin). Terima kasih!</p>' : '')
          + (x.status === 'VALID' && x.dicekOleh ? '<p class="hzKecil">Divalidasi ' + esc(x.dicekOleh) + (x.waktuCek ? ' · ' + waktu(x.waktuCek) : '') + '</p>' : '')
          + '</div>';
      }).join('') + eksporHtml('saya');
  }
  function gambarSaya() { if (!lapisEl || layar !== 'lapor') return; if (tabL === 'saya') { gambarKepalaSaya(); return; } var t = lapisEl.querySelector('main .w3-tab'); if (t) t.outerHTML = tabHtml(); }

  /* ---------- GPS ---------- */
  function mulaiGps() {
    hentiGps(); F.lokGalat = '';
    if (!navigator.geolocation) { F.lokGalat = 'HP ini tidak memberi lokasi GPS.'; gambarLok(); return; }
    F.lokCari = true; gambarLok();
    try {
      GPSW = navigator.geolocation.watchPosition(function (p) {
        var ak = p.coords.accuracy || 9999, b = { lat: p.coords.latitude, lng: p.coords.longitude, ak: ak, t: Date.now() };
        if (!F.lok || ak <= F.lok.ak + 5 || Date.now() - F.lok.t > 60000) F.lok = b; F.lokCari = false; F.lokGalat = ''; gambarLok();
      }, function (e) {
        F.lokCari = false; if (F.lok) return;
        F.lokGalat = e && e.code === 1 ? 'Izin lokasi ditolak. Izinkan lokasi untuk WHL App di pengaturan HP.' : 'GPS belum dapat sinyal. Nyalakan lokasi (GPS), lalu Coba lagi.'; gambarLok();
      }, { enableHighAccuracy: true, maximumAge: 20000, timeout: 25000 });
    } catch (e) { F.lokGalat = 'Lokasi tidak bisa dibaca.'; gambarLok(); }
  }
  function hentiGps() { if (GPSW != null) { try { navigator.geolocation.clearWatch(GPSW); } catch (e) { /* */ } GPSW = null; } }

  /* ---------- foto ---------- */
  function kecilkan(file) {
    return new Promise(function (ok, gagal) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, s0 = Math.min(1, 1600 / Math.max(w, h));
        var coba = function (sk, q) {
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(h * sk));
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          var u = c.toDataURL('image/jpeg', q), n = Math.round((u.length - 23) * 0.75);
          if (n <= 700 * 1024 || sk < 0.3) { URL.revokeObjectURL(url); ok(u); } else if (q > 0.55) coba(sk, q - 0.1); else coba(sk * 0.8, 0.72);
        };
        coba(s0, 0.8);
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibaca. Coba ambil ulang.')); };
      img.src = url;
    });
  }

  /* ---------- rekam suara (pola pesan suara forum, maks 60 dtk, 24 kbps) ---------- */
  function pilihMime() { var L = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/aac']; for (var i = 0; i < L.length; i++) { try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(L[i])) return L[i]; } catch (e) { /* */ } } return ''; }
  function mulaiRekam() {
    if (REK) return; hentiAudio();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { galatForm('HP ini belum bisa merekam suara. Ketik keterangan saja.'); return; }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
      if (layar !== 'lapor') { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      var mime = pilihMime(), rec;
      try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }); } catch (e) { rec = new MediaRecorder(stream); }
      var maks = (OPSI && OPSI.suaraMaksDetik) || 60, rk = REK = { stream: stream, rec: rec, potong: [], t0: Date.now(), mime: rec.mimeType || mime || 'audio/webm' };
      rec.ondataavailable = function (e) { if (e.data && e.data.size) rk.potong.push(e.data); };
      rk.tik = setInterval(function () { if (REK !== rk) return; var dt = (Date.now() - rk.t0) / 1000, el = lapisEl && lapisEl.querySelector('#hzDetik'); if (el) el.textContent = durTeks(dt); if (dt >= maks) hentiRekam(true); }, 250);
      rec.start(250); R.getar('sedang'); gambarSuara();
    }, function () { galatForm('Mikrofon belum diizinkan. Izinkan mikrofon untuk WHL App di pengaturan HP, atau ketik keterangan.'); });
  }
  function hentiRekam(simpan) {
    if (!REK) return; var r = REK; REK = null; clearInterval(r.tik);
    var selesai = function () {
      r.stream.getTracks().forEach(function (t) { t.stop(); });
      if (!simpan) { gambarSuara(); return; }
      var dur = Math.min((OPSI && OPSI.suaraMaksDetik) || 60, (Date.now() - r.t0) / 1000);
      if (dur < 1) { roti('Rekaman terlalu pendek.'); gambarSuara(); return; }
      var blob = new Blob(r.potong, { type: String(r.mime).split(';')[0] }), maksB = ((OPSI && OPSI.suaraMaksKb) || 1536) * 1024;
      if (blob.size > maksB) { galatForm('Rekaman terlalu besar. Rekam lebih singkat.'); gambarSuara(); return; }
      var fr = new FileReader(); fr.onload = function () { F.suara = { data: String(fr.result).replace(/^data:([^;,]+);[^,]*?base64,/, 'data:$1;base64,'), dur: Math.round(dur) }; R.getar(); gambarSuara(); };
      fr.onerror = function () { galatForm('Rekaman gagal dibaca. Ulangi.'); gambarSuara(); }; fr.readAsDataURL(blob);
    };
    r.rec.onstop = selesai; try { if (r.rec.state !== 'inactive') r.rec.stop(); else selesai(); } catch (e) { selesai(); }
  }
  function hentiAudio() { if (AUDIO) { try { AUDIO.a.pause(); } catch (e) { /* */ } AUDIO = null; } }
  function putar(src, kunci, tombol) {
    if (AUDIO && AUDIO.k === kunci) { hentiAudio(); if (tombol) tombol.textContent = tombol.getAttribute('data-l') || '▶ Putar'; return; }
    hentiAudio(); var a = new Audio(src); AUDIO = { a: a, k: kunci };
    if (tombol) { if (!tombol.getAttribute('data-l')) tombol.setAttribute('data-l', tombol.textContent); tombol.textContent = '■ Stop'; }
    a.onended = function () { if (AUDIO && AUDIO.a === a) AUDIO = null; if (tombol) tombol.textContent = tombol.getAttribute('data-l'); };
    a.play().catch(function () { roti('Suara tidak bisa diputar di HP ini.'); if (tombol) tombol.textContent = tombol.getAttribute('data-l'); });
  }

  /* ---------- kirim + antrean ---------- */
  function cidBaru() { return 'hz-' + AKUN + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function kirim() {
    if (kirimJalan) return; var ket = String(F.ket || '').trim();
    if (!F.foto) return galatForm('Ambil foto dulu.');
    if (!F.jenis) return galatForm('Pilih jenis bahaya.');
    if (!F.lok) return galatForm(F.lokGalat || 'Lokasi GPS belum didapat. Tunggu sebentar di tempat terbuka.');
    if (REK) return galatForm('Hentikan rekaman suara dulu.');
    if (!ket && !F.suara) return galatForm('Isi keterangan (ketik) atau rekam suara.');
    var d = { jenis: F.jenis, keterangan: ket.slice(0, (OPSI && OPSI.ketMaks) || 500), foto: F.foto, suara: F.suara ? F.suara.data : '', lat: F.lok.lat, lng: F.lok.lng, akurasi: Math.round(F.lok.ak), cid: cidBaru() };
    kirimJalan = true; gambarLapor(); R.getar();
    panggil('pusatHazardKirim', [d], 90000).then(function (h) {
      kirimJalan = false;
      if (h && h.login === false) { simpanKeAntre(d); tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (h && h.aktif === false) { aturFitur(false); roti(h.pesan || 'Lapor hazard sedang ditutup.'); return; }
      if (!h || h.ok === false) { gambarLapor(); galatForm((h && h.pesan) || 'Laporan ditolak server.'); return; }
      selesaiKirim(h);
    }, function (e) {
      kirimJalan = false;
      if (jaringan(e)) { simpanKeAntre(d); F = formBaru(); tabL = 'saya'; hentiGps(); roti('Sinyal lemah. Laporan disimpan di HP & dikirim otomatis saat ada sinyal.'); if (layar === 'lapor') { gambarLapor(); mulaiGps(); } return; }
      gambarLapor(); galatForm(e.message || 'Gagal mengirim.');
    });
  }
  function selesaiKirim(h) {
    var f = F; F = formBaru(); R.bunyi('sukses'); R.getar('sukses');
    if (layar === 'lapor') {
      gambarLapor(); mulaiGps();
      layarSukses({ judul: 'Laporan Terkirim', nama: f.jenis, ket: h.pesan || 'Terima kasih sudah melapor!', rinci: [['Waktu', waktu(Date.now())], ['Berikutnya', 'Dicek HSE / pengawas']], bawah: [{ t: 'Laporan saya', jenis: 'kedua', attr: 'data-h="sSaya"' }, { t: 'Selesai', attr: 'data-h="sTutup"' }] });
    } else roti(h.pesan || 'Laporan terkirim. Terima kasih!');
    muatSaya();
  }
  function simpanKeAntre(d) {
    if (ANTRE.some(function (a) { return a.d.cid === d.cid; })) return;
    ANTRE.push({ d: d, t: Date.now() }); while (ANTRE.length > MAKS_ANTRE) ANTRE.shift(); simpanAntre();
  }
  function kirimAntrean() {
    if (antreJalan || !ANTRE.length || !sesi() || !sesi().tokenPusat || !punya('pusatHazardKirim')) return;
    if (navigator.onLine === false) return;
    antreJalan = true;
    var a = ANTRE.filter(function (x) { return !x.galat; })[0]; if (!a) { antreJalan = false; return; }
    panggil('pusatHazardKirim', [a.d], 90000).then(function (h) {
      antreJalan = false;
      if (h && h.login === false) return;
      if (h && h.ok !== false && h.aktif !== false) { ANTRE = ANTRE.filter(function (x) { return x !== a; }); simpanAntre(); roti(h.dobel ? 'Laporan hazard tertunda sudah tercatat.' : 'Laporan hazard tertunda terkirim.'); muatSaya(); setTimeout(kirimAntrean, 800); }
      else { a.galat = (h && h.pesan) || 'Ditolak server.'; simpanAntre(); gambarSaya(); setTimeout(kirimAntrean, 800); }
    }, function () { antreJalan = false; gambarSaya(); });
  }

  /* ================= VALIDASI (HSE / pengawas) ================= */
  function kepVal() { var M = VAL && VAL.menunggu || []; return { label: 'Nunggu dicek', angkaHtml: '<b>' + (VAL ? M.length : '...') + '</b>', ketHtml: VAL ? (VAL.terbaru || []).length + ' sudah diputus 48 jam terakhir' : '', gambar: 'hazardCek', ikon: 'hazardCek', kananHtml: '<button type="button" class="w3-bulat" data-h="segarVal" aria-label="Segarkan">' + W3.ikon('segar') + '</button>' }; }
  function bukaVal(idSorot) {
    layar = 'val'; hentiGps(); if (idSorot) bukaId = idSorot;
    lapis('Validasi hazard', 'HSE / pengawas', VAL ? valHtml() : W3.memuat(3), kepVal());
    muatVal();
  }
  function muatVal() {
    return panggil('pusatHazardAntre', []).then(function (h) {
      if (layar !== 'val') return;
      if (h && h.login === false) { tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (h && h.aktif === false) { aturFitur(false); return; }
      if (!h || h.ok === false) { if (h && h.tolak) { OPSI = Object.assign({}, OPSI || {}, { bolehValidasi: false }); if (CTX.perbarui) CTX.perbarui(); } lapis('Validasi hazard', 'HSE / pengawas', gagalHtml((h && h.pesan) || 'Antrean belum bisa dimuat.'), { label: 'Nunggu dicek', angkaHtml: '<b>-</b>', gambar: 'hazardCek' }); return; }
      VAL = h; nTunggu = (h.menunggu || []).length;
      if (notifCari) { var nc = notifCari; notifCari = ''; if (!cariVal(nc)) { bukaId = ''; tabL = 'saya'; bukaLapor(); return; } } /* notif "laporanmu valid/ditolak" untuk validator yang juga pelapor */
      var M = h.menunggu || [];
      if (!bukaId && tabV === 'tunggu' && M.length) bukaId = M[0].id;
      if (bukaId && tabV !== 'wa') { var ada = M.concat(h.terbaru || []).filter(function (x) { return x.id === bukaId; })[0]; if (ada) { tabV = M.indexOf(ada) >= 0 ? 'tunggu' : 'sudah'; tandaiCek(ada); } }
      gambarVal();
    }, function (e) { if (layar === 'val' && !VAL) lapis('Validasi hazard', 'HSE / pengawas', gagalHtml(e.message), { label: 'Nunggu dicek', angkaHtml: '<b>-</b>', gambar: 'hazardCek' }); else if (layar === 'val') roti(e.message); });
  }
  function tandaiCek(x) {
    if (!x || x.status !== 'DIKIRIM' || x.milikSaya || sibuk['cek' + x.id]) return; sibuk['cek' + x.id] = 1;
    panggil('pusatHazardPutus', [x.id, 'DICEK', '']).then(function (h) { if (h && h.ok !== false) { x.status = 'DICEK'; if (layar === 'val') gambarVal(); } }, function () { delete sibuk['cek' + x.id]; });
  }
  function gambarVal() { if (layar === 'val') lapis('Validasi hazard', 'HSE / pengawas', valHtml(), kepVal()); }
  function valHtml() {
    var V = VAL || {}, M = V.menunggu || [], S = V.terbaru || [], W = V.wa || [];
    var h = W3.chip([['tunggu', 'Nunggu', M.length], ['sudah', 'Sudah', S.length], ['wa', 'Bot WA', W.length]].map(function (t) { return { t: t[1], n: t[2] > 99 ? '99+' : t[2] || '', on: tabV === t[0], attr: 'data-h="tab:' + t[0] + '"' }; }));
    if (tabV === 'wa') {
      h += '<p class="hzCatat" style="margin:0 4px 12px;text-align:left">Catatan grup WA (kategori Jalan, 48 jam) yang ditarik bot. <b>Angkat</b> = langsung tampil di Kondisi jalan sebagai hazard valid (tanpa poin, pelapor WA tidak punya akun app).</p>';
      return h + (W.length ? W.map(function (w) {
        return '<div class="w3-kartu" data-w3u><div class="hzBaris"><span class="hzIk">' + ik(tebakJenis(w.ringkas)) + '</span><div class="tx"><b>' + esc(w.grup || 'Grup WA') + '</b><small>' + esc(w.pelapor || '-') + (w.unit ? ' · ' + esc(w.unit) : '') + ' · ' + waktu((w.tgl || '') + 'T' + (w.jam || '00:00')) + '</small></div></div><div class="hzWaT">' + esc(w.ringkas || '') + '</div>'
          + '<div class="hzWaAksi"><select class="isian" data-wa="' + esc(w.idKendala) + '" aria-label="Jenis bahaya">' + jenisL().map(function (j) { return '<option' + (tebakJenis(w.ringkas) === j ? ' selected' : '') + '>' + esc(j) + '</option>'; }).join('') + '</select><button type="button" class="w3-utama" data-h="angkat:' + esc(w.idKendala) + '"' + (sibuk['wa' + w.idKendala] ? ' disabled' : '') + '>' + (sibuk['wa' + w.idKendala] ? 'Mengangkat...' : 'Angkat') + '</button></div></div>';
      }).join('') : W3.kosong({ gambar: 'centang', ikon: 'centang', judul: 'Tidak ada catatan', ket: 'Tidak ada catatan WA kategori Jalan 48 jam terakhir.' }));
    }
    var L = tabV === 'tunggu' ? M : S;
    if (!L.length) h += tabV === 'tunggu' ? W3.kosong({ gambar: 'centang', ikon: 'centang', judul: 'Beres', ket: 'Semua laporan sudah dicek.' }) : W3.kosong({ gambar: 'jam', ikon: 'jam', judul: 'Belum ada', ket: 'Belum ada yang diputus 48 jam terakhir.' });
    else h += L.map(function (x) { return x.id === bukaId ? kartuVal(x) : barisVal(x); }).join('');
    return h + eksporHtml('val'); /* v3.31 rekap Excel/PDF */
  }
  /* ---------- v3.31 EKSPOR rekap laporan hazard: Excel dibuat di HP dari daftar yang sudah dimuat; PDF dari server kalau ada ---------- */
  /* kontrak Upgrade\katalog-lengkap-17nov\pdf\KONTRAK-APP.md: pusatHazardRekap / pusatHazardRekapPdf (token, {dari?, sampai?, status?, jenis?}); kosong = 7 hari terakhir */
  var FN_PDF = 'pusatHazardRekapPdf', FN_REKAP = 'pusatHazardRekap';
  function srvPunya(fn) { var X = API.Pusat; return !!(X.dikenal && X.dikenal() && X.punya(fn)); }
  function bolehPdf() { return srvPunya(FN_PDF); }
  function eksporHtml(dari) {
    if (!window.WHL_EKSPOR) return '';
    return '<div class="hzDuaT"><button type="button" class="w3-kecilT" data-h="excel:' + dari + '">' + W3.ikon('unduh') + 'Excel</button>' + (dari === 'val' && bolehPdf() ? '<button type="button" class="w3-kecilT" data-h="pdf">' + W3.ikon('kertas') + 'PDF</button>' : '') + '</div>';
  }
  var ST_TEKS = { DIKIRIM: 'Dikirim', DICEK: 'Dicek HSE', VALID: 'Valid', DITOLAK: 'Ditolak', DIGABUNG: 'Digabung' };
  function barisX(x) {
    var peta = x.lat != null && x.lng != null ? { url: 'https:' + '/' + '/maps.google.com/?q=' + x.lat + ',' + x.lng, teks: 'Peta' } : '';
    return [x.id || '', String(x.waktu || '').replace('T', ' ').slice(0, 16), x.jenis || '', x.nama || '', peranTeks(x.peran || ''), x.sumber || '', x.keterangan || (x.adaSuara ? '(pesan suara)' : ''), ST_TEKS[x.status] || x.status || '', x.dicekOleh || '', String(x.waktuCek || '').replace('T', ' ').slice(0, 16), x.alasan || '', Number(x.poin) || 0, x.lat != null ? Number(x.lat) : '', x.lng != null ? Number(x.lng) : '', peta, (x.pelaporGabung || []).length || ''];
  }
  var KEPALA_X = ['ID', 'Waktu', 'Jenis', 'Pelapor', 'Peran', 'Sumber', 'Keterangan', 'Status', 'Dicek oleh', 'Waktu cek', 'Alasan tolak', 'Poin', 'Lat', 'Lng', 'Lokasi', 'Pelapor digabung'];
  function excel(dari) {
    if (!window.WHL_EKSPOR) return; var t = window.WHL_EKSPOR.tgl();
    if (dari === 'saya') { var L = (SAYA && SAYA.daftar) || []; window.WHL_EKSPOR.excel('Laporan Hazard Saya - ' + t, [['Laporan saya', [KEPALA_X].concat(L.map(barisX))]], roti); return; }
    if (srvPunya(FN_REKAP)) { window.WHL_EKSPOR.excelServer(panggil(FN_REKAP, [{}], 120000), 'Rekap Hazard WHL - ' + t, roti, 'Rekap hazard'); return; } /* 7 hari terakhir, semua status */
    var V = VAL || {};
    window.WHL_EKSPOR.excel('Rekap Hazard WHL - ' + t, [['Nunggu dicek', [KEPALA_X].concat((V.menunggu || []).map(barisX))], ['Sudah diputus', [KEPALA_X].concat((V.terbaru || []).map(barisX))],
      ['Ringkas', [['Rekap hazard WHL', ''], ['Nunggu dicek', (V.menunggu || []).length], ['Sudah diputus (48 jam)', (V.terbaru || []).length], ['Dibuat', new Date().toLocaleString('id-ID')]]]], roti);
  }
  function pdf() { if (window.WHL_EKSPOR) window.WHL_EKSPOR.pdf(panggil(FN_PDF, [{}], 120000), 'Rekap Hazard WHL', roti); }
  function tebakJenis(t) {
    t = String(t || '').toLowerCase();
    return /licin|becek|lumpur/.test(t) ? 'Jalan licin' : /lubang|rusak/.test(t) ? 'Jalan berlubang' : /longsor|tebing/.test(t) ? 'Longsor / tebing' : /genang|banjir|air/.test(t) ? 'Genangan / banjir' : /debu/.test(t) ? 'Debu tebal' : /rambu/.test(t) ? 'Rambu rusak / hilang' : /mogok|storing|rusak di jalan/.test(t) ? 'Unit mogok di jalan' : /tumpah|ceceran/.test(t) ? 'Material tumpah' : /lampu|gelap|penerangan/.test(t) ? 'Penerangan kurang' : 'Lainnya';
  }
  function chipStatus(x) {
    var s = { DIKIRIM: ['Baru', 'biru'], DICEK: ['Dicek', ''], VALID: ['Valid' + (x.poin ? ' +' + x.poin : ''), 'hijau'], DITOLAK: ['Ditolak', 'merah'], DIGABUNG: ['Digabung', 'abu'] }[x.status] || [x.status || '-', 'abu']; return W3.lencana(s[0], s[1]);
  }
  function barisVal(x) {
    return '<button type="button" class="w3-kartu" data-h="buka:' + esc(x.id) + '" data-w3u><span class="hzBaris"><span class="hzIk">' + ik(x.jenis) + '</span><span class="tx"><b>' + esc(x.jenis) + '</b><small>' + esc(x.nama || '-') + ' · ' + waktu(x.waktu) + '</small><small>' + esc(tagSumber(x)) + (x.pelaporGabung && x.pelaporGabung.length ? ' · +' + x.pelaporGabung.length + ' pelapor' : '') + '</small></span>' + chipStatus(x) + '</span></button>';
  }
  function kartuVal(x) {
    var gab = x.pelaporGabung || [], poin = (OPSI && OPSI.poin) || 8, sb = sibuk['p' + x.id], rin = [['Pelapor', esc(x.nama || '-') + (x.peran ? ' (' + esc(peranTeks(x.peran)) + ')' : '')], ['Waktu', waktu(x.waktu)], ['Sumber', esc(tagSumber(x))]];
    if (x.akurasi != null) rin.push(['GPS', '±' + esc(x.akurasi) + ' m']); if (x.status === 'VALID' && x.dicekOleh) rin.push(['Divalidasi', esc(x.dicekOleh) + (x.waktuCek ? ' · ' + waktu(x.waktuCek) : '')]);
    var h = '<div class="w3-kartu hzVk" data-w3u>'
      + '<div class="hzVf" data-hzfoto="' + esc(x.id) + '"' + (x.adaFoto ? '' : ' data-kosong="1"') + '>' + (x.adaFoto ? 'Memuat foto...' : 'Tanpa foto (dari WA)') + '</div><div class="hzVi">'
      + '<div class="hzVj"><i>' + ik(x.jenis) + '</i><span>' + esc(x.jenis) + '</span>' + chipStatus(x) + '</div>'
      + (x.keterangan ? '<div class="hzKetV">“' + esc(x.keterangan) + '”</div>' : '')
      + '<div class="hzRin">' + rin.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div>'
      + '<div class="hzDuaT">' + (x.adaSuara ? '<button type="button" class="w3-kecilT" data-h="suara:' + esc(x.id) + '">▶ Putar pesan suara</button>' : '') + (x.lat != null && x.lng != null ? '<button type="button" class="w3-kecilT" data-h="peta:' + x.lat + ',' + x.lng + '">' + W3.ikon('pin') + 'Buka lokasi di peta</button>' : '') + '</div>'
      + (gab.length ? '<div class="hzMirip">Juga dilaporkan: ' + gab.map(esc).join(', ') + ' (digabung, poin ke pelapor pertama).</div>' : '')
      + (x.status === 'DITOLAK' && x.alasan ? '<div class="hzAlasan">Alasan tolak: ' + esc(x.alasan) + (x.dicekOleh ? ' · ' + esc(x.dicekOleh) : '') + '</div>' : '');
    if (x.milikSaya) return h + '<div class="hzMirip">Ini laporanmu sendiri, divalidasi HSE / pengawas lain.</div></div></div>';
    if (tolakId === x.id) return h + '<div class="hzTolak"><h2>Alasan menolak <small>wajib</small></h2><div class="hzChips">' + ALASAN.map(function (a) { return '<button type="button" class="hzChip" data-h="alasan" data-a="' + esc(a) + '">' + esc(a) + '</button>'; }).join('') + '</div>'
      + '<input class="isian" id="hzAlasan" maxlength="200" placeholder="Tulis alasan" aria-label="Alasan menolak"><div class="hzDua"><button type="button" class="w3-kedua" data-h="batalTolak">Batal</button><button type="button" class="w3-bahaya" data-h="kirimTolak:' + esc(x.id) + '"' + (sb ? ' disabled' : '') + '>' + (sb ? 'Mengirim...' : 'Tolak laporan') + '</button></div></div></div></div>';
    if (x.status === 'VALID') return h + '<div class="hzDua satu"><button type="button" class="w3-kedua no" data-h="tolak:' + esc(x.id) + '">Ubah jadi ditolak' + (x.poin ? ' (poin dicabut)' : '') + '</button></div></div></div>';
    return h + '<div class="hzDua"><button type="button" class="w3-kedua no" data-h="tolak:' + esc(x.id) + '"' + (sb ? ' disabled' : '') + '>Tolak</button><button type="button" class="w3-utama ok" data-h="valid:' + esc(x.id) + '"' + (sb ? ' disabled' : '') + '>' + (sb ? 'Mengirim...' : x.status === 'DITOLAK' ? 'Jadikan valid' : x.sumber === 'APP' ? 'Valid +' + poin : 'Valid') + '</button></div></div></div>';
  }
  function cariVal(id) { var V = VAL || {}; return (V.menunggu || []).concat(V.terbaru || []).filter(function (x) { return x.id === id; })[0]; }
  function putus(id, status, alasan) {
    if (sibuk['p' + id]) return; sibuk['p' + id] = 1; gambarVal();
    panggil('pusatHazardPutus', [id, status, alasan || '']).then(function (h) {
      delete sibuk['p' + id];
      if (h && h.login === false) { tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (!h || h.ok === false) { roti((h && h.pesan) || 'Gagal menyimpan.'); R.getar('gagal'); gambarVal(); return; }
      R.bunyi('sukses'); R.getar('sukses'); tolakId = '';
      roti(status === 'VALID' ? 'Laporan VALID' + (h.poin ? ' · +' + h.poin + ' poin ke pelapor' : '') + '. Tampil di Kondisi jalan.' : 'Laporan ditolak' + (h.dicabut ? ' · poin dicabut' : '') + '.');
      var M = (VAL && VAL.menunggu) || [], i = -1; M.forEach(function (x, k) { if (x.id === id) i = k; });
      var lanjut = i >= 0 ? (M[i + 1] || M[i - 1]) : null; bukaId = lanjut ? lanjut.id : '';
      muatVal();
    }, function (e) { delete sibuk['p' + id]; roti(e.message); gambarVal(); });
  }
  function angkat(idK) {
    if (sibuk['wa' + idK]) return; var sel = lapisEl && lapisEl.querySelector('select[data-wa="' + (window.CSS && CSS.escape ? CSS.escape(idK) : idK) + '"]'), jenis = sel ? sel.value : 'Lainnya';
    sibuk['wa' + idK] = 1; gambarVal();
    panggil('pusatHazardAngkatWa', [idK, jenis]).then(function (h) {
      delete sibuk['wa' + idK];
      if (!h || h.ok === false) { roti((h && h.pesan) || 'Gagal mengangkat.'); gambarVal(); return; }
      R.bunyi('sukses'); roti(h.dobel ? 'Catatan ini sudah pernah diangkat.' : 'Diangkat jadi hazard valid (sumber WA).');
      if (VAL && VAL.wa) VAL.wa = VAL.wa.filter(function (w) { return w.idKendala !== idK; }); gambarVal(); muatVal();
    }, function (e) { delete sibuk['wa' + idK]; roti(e.message); gambarVal(); });
  }

  /* ---------- berkas foto / suara (dipakai juga oleh jalan.js) ---------- */
  function berkas(id, jenis) {
    var k = id + '|' + jenis; if (BERKAS[k]) return BERKAS[k];
    var j = BERKAS[k] = panggil('pusatHazardBerkas', [id, jenis], 45000).then(function (h) { if (!h || h.ok === false || !h.b64) throw new Error((h && h.pesan) || 'Berkas tidak ada.'); return 'data:' + (h.mime || (jenis === 'suara' ? 'audio/mp4' : 'image/jpeg')) + ';base64,' + h.b64; });
    j.catch(function () { if (BERKAS[k] === j) delete BERKAS[k]; }); return j;
  }
  function isiFoto() {
    if (!lapisEl) return;
    Array.prototype.forEach.call(lapisEl.querySelectorAll('[data-hzfoto]:not([data-kosong])'), function (el) {
      var id = el.getAttribute('data-hzfoto'); el.setAttribute('data-kosong', '1');
      berkas(id, 'foto').then(function (u) { if (document.body.contains(el)) el.innerHTML = '<img src="' + u + '" alt="Foto hazard" data-h="lihat">'; }, function (e) { if (document.body.contains(el)) el.textContent = 'Foto tidak bisa dimuat: ' + e.message; });
    });
  }
  function lihat(src) {
    if (!lapisEl) return; tutupLihat(); var d = document.createElement('div'); d.className = 'hzLihat'; d.setAttribute('data-h', 'tutupLihat');
    d.innerHTML = '<img src="' + src + '" alt="Foto besar"><span>Tutup</span>'; lapisEl.appendChild(d);
  }
  function tutupLihat() { var d = lapisEl && lapisEl.querySelector('.hzLihat'); if (d) { d.remove(); return true; } return false; }

  /* ---------- kejadian ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-h]'); if (!b || !lapisEl || !lapisEl.contains(b)) return; var n = b.getAttribute('data-h');
    if (n === 'tutup') {
      if (tutupSukses()) return; if (tutupLihat()) return; if (tolakId) { tolakId = ''; gambarVal(); return; }
      R.bunyi('tutup');
      if (layar === 'val' && lapisEl.getAttribute('data-dari') === 'lapor') { keTab(tabL); return; } /* Validasi dibuka dari layar Lapor -> kembali ke Lapor */
      tutup(); return;
    }
    if (n === 'tutupLihat') { tutupLihat(); return; }
    if (n === 'lihat' || n === 'lihatFoto') { lihat(n === 'lihatFoto' ? F.foto : b.getAttribute('src')); return; }
    if (n === 'ulang') { if (layar === 'val') bukaVal(); else bukaLapor(); return; }
    if (n.indexOf('excel:') === 0) { excel(n.slice(6)); return; } /* v3.31 */
    if (n === 'pdf') { pdf(); return; }
    if (n.indexOf('ke:') === 0) { keTab(n.slice(3)); return; }
    if (n === 'sTutup') { tutupSukses(); return; } if (n === 'sSaya') { tutupSukses(); keTab('saya'); return; }
    if (n === 'gps') { mulaiGps(); return; }
    if (n === 'jenis') { F.jenis = b.getAttribute('data-j'); R.getar(); Array.prototype.forEach.call(lapisEl.querySelectorAll('.hzChip[data-h="jenis"]'), function (c) { var on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); }); var g = lapisEl.querySelector('#hzGalat'); if (g) g.innerHTML = ''; return; }
    if (n === 'rekam') { mulaiRekam(); return; }
    if (n === 'stopRekam') { hentiRekam(true); return; }
    if (n === 'hapusSuara') { hentiAudio(); F.suara = null; gambarSuara(); return; }
    if (n === 'putarSaya') { if (F.suara) putar(F.suara.data, 'saya', b); return; }
    if (n === 'kirim') { kirim(); return; }
    if (n === 'batalForm') { hentiRekam(false); hentiAudio(); F = formBaru(); gambarLapor(); mulaiGps(); return; }
    if (n === 'kirimAntre') { ANTRE.forEach(function (a) { delete a.galat; }); kirimAntrean(); roti('Mencoba mengirim…'); return; }
    if (n.indexOf('hapusAntre:') === 0) { ANTRE.splice(+n.slice(11), 1); simpanAntre(); gambarSaya(); return; }
    if (n === 'ulangSaya') { SAYA = null; gambarSaya(); muatSaya(); return; }
    if (n.indexOf('tab:') === 0) { tabV = n.slice(4); tolakId = ''; bukaId = ''; if (tabV === 'tunggu' && VAL && (VAL.menunggu || []).length) { bukaId = VAL.menunggu[0].id; tandaiCek(VAL.menunggu[0]); } R.bunyi('tab'); gambarVal(); return; }
    if (n === 'segarVal') { muatVal(); roti('Menyegarkan…'); return; }
    if (n.indexOf('buka:') === 0) { bukaId = n.slice(5); tolakId = ''; tandaiCek(cariVal(bukaId)); R.getar(); gambarVal(); return; }
    if (n.indexOf('valid:') === 0) { putus(n.slice(6), 'VALID', ''); return; }
    if (n.indexOf('tolak:') === 0) { tolakId = n.slice(6); gambarVal(); var i = lapisEl.querySelector('#hzAlasan'); if (i) i.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (n === 'batalTolak') { tolakId = ''; gambarVal(); return; }
    if (n === 'alasan') { var ia = lapisEl.querySelector('#hzAlasan'); if (ia) ia.value = b.getAttribute('data-a'); R.getar(); Array.prototype.forEach.call(lapisEl.querySelectorAll('.hzChip[data-h="alasan"]'), function (c) { c.classList.toggle('on', c === b); }); return; }
    if (n.indexOf('kirimTolak:') === 0) { var al = lapisEl.querySelector('#hzAlasan'), t = al ? al.value.trim() : ''; if (!t) { roti('Isi alasan penolakan.'); if (al) al.focus(); R.getar('gagal'); return; } putus(n.slice(11), 'DITOLAK', t); return; }
    if (n.indexOf('angkat:') === 0) { angkat(n.slice(7)); return; }
    if (n.indexOf('suara:') === 0) { var id = n.slice(6), tb = b; tb.textContent = 'Memuat suara…'; berkas(id, 'suara').then(function (u) { tb.textContent = '▶ Putar pesan suara'; putar(u, id, tb); }, function (e) { tb.textContent = '▶ Putar pesan suara'; roti(e.message); }); return; }
    if (n.indexOf('peta:') === 0) { var p = n.slice(5); if (CTX && CTX.bukaWeb) CTX.bukaWeb('https:' + '/' + '/www.google.com/maps?q=' + encodeURIComponent(p)); return; }
  }
  function ganti(ev) {
    var t = ev.target; if (t.getAttribute && t.getAttribute('data-hf') === 'foto' && t.files && t.files[0]) {
      var f = t.files[0]; t.value = ''; roti('Menyiapkan foto…');
      kecilkan(f).then(function (u) { F.foto = u; R.getar(); gambarLapor(); if (!F.lok && GPSW == null) mulaiGps(); }, function (e) { roti(e.message); });
    }
  }
  function ketik(ev) { if (ev.target && ev.target.id === 'hzKet') { F.ket = ev.target.value; var g = lapisEl.querySelector('#hzGalat'); if (g && g.innerHTML) g.innerHTML = ''; } }

  /* klik menu Beranda / Lainnya ([data-ke]) — app.js tidak perlu cabang klik baru */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ke]'); if (!b) return; var ke = b.getAttribute('data-ke');
    if ((ke === 'hazard' || ke === 'hazardCek') && CTX && sesi()) { R.getar(); buka(CTX, ke === 'hazardCek' ? 'val' : 'lapor'); }
  });
  window.addEventListener('online', function () { setTimeout(kirimAntrean, 1500); });

  /** notif {jenis:'hazard', id}: validator -> Validasi (sorot id kalau ada di antrean), pelapor -> Lapor hazard (Laporan saya) */
  function bukaNotif(ctx, id) {
    pasang(ctx); gaya();
    if (bolehValidasi()) { tabV = 'tunggu'; bukaId = id || ''; notifCari = id || ''; bukaVal(id); return; }
    tabL = 'saya'; bukaLapor();
  }
  function lupakan() { tutup(); MATI = 0; AKUN = ''; OPSI = null; SAYA = null; VAL = null; nTunggu = 0; ANTRE = []; BERKAS = {}; F = formBaru(); }

  window.WHL_HAZARD = { boleh: boleh, aturFitur: aturFitur, bolehValidasi: bolehValidasi, pasang: pasang, buka: buka, bukaNotif: bukaNotif, jumlahTunggu: jumlahTunggu, kirimAntrean: kirimAntrean, berkas: berkas, tutup: tutup, lupakan: lupakan, gaya: gaya,
    _uji: { F: function () { return F; }, antre: function () { return ANTRE; } } };
})();
