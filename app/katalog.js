/* WHL App — KATALOG UNIT (katalog-unit-16nov, Armand 16 Nov 2026).
 * Reza: "fitur katalog Unit kita, isinya data unit trus fotonya, semua data2nya. Bukan data perbaikan." + "Unit kita aja (Trintin, Tronton), vendor gausah."
 * Lihat: pimpinan / akses penuh / admin / admin HR&HSE / pengawas. Ubah (foto, dokumen, isi kolom kosong): admin & pimpinan (server yang memutuskan: bolehUbah).
 * Server DASHBOARD (KatalogUnit.gs) lewat api pusat:
 *   pusatKatalogDaftar [token, paksa] · pusatKatalogDetail [token, lambung] · pusatKatalogFoto [token, lambung, fileId]
 *   pusatKatalogSimpan [token, {lambung, isian, cid}] · pusatKatalogUnggah [token, {lambung, jenis, mime, b64, mini, ket, sampul, cid}]
 *   pusatKatalogSampul [token, {lambung, fotoId, mini}] · pusatKatalogHapusFoto [token, lambung, fotoId]
 * Menu muncul kalau peran cocok DAN pusatPing server sudah memuat pusatKatalogDaftar. Layar asli app, ikut tema terang/gelap (variabel CSS app).
 * Foto unit disimpan di folder Drive PRIVAT; gambarnya diambil lewat server (bukan link Drive). Data cuma di memori selama app terbuka.
 * Tidak memakai alert/confirm: hapus foto = ketuk 2x.
 * v3.46 unit-nonaktif-23nov (Pak Fanza): detail unit -> "Nonaktifkan unit" (alasan Dijual / Tidak dipakai / Lainnya + catatan, ketuk 2x) &
 *   "Aktifkan lagi"; chip filter "Nonaktif". Khusus Fanza/Reza/Rike (server: bolehNonaktif). RPC pusatUnaNonaktif / pusatUnaAktifkan (UnitNonaktif.gs).
 */
(function () {
  'use strict';
  /* gaya-a-katalog-15des (Gepi): susunan layar gaya A (WHL_3D): cari di kepala, angka dokumen, kartu foto, rincian tiga bagian (Ringkas / Foto / Data). Panggilan server, isian, dan hak akses tidak berubah. */
  var W = window.WHL_3D, API = window.WHL_API, R = window.WHL_RASA || {}, TABU = 0, KUNCI = '', KL = '', UL = '';
  var PERAN = ['pimpinan', 'penuh', 'admin', 'adminhse', 'pengawas'];
  var CTX = null, lapisEl = null, D = null, galat = '', memuat = false, urutan = 0;
  var layar = 'daftar', U = null, uGalat = '', uMuat = false, lembar = null, lihat = null, hapusSiap = '', kirim = false;
  var F = { cari: '', armada: 'SEMUA', merk: '', dok: '', keluar: false };
  var FOTO = {}; // fileId -> dataURL (memori saja)
  var JENIS_UNIT = ['UNIT', 'DEPAN', 'BELAKANG', 'KIRI', 'KANAN', 'KABIN'], JENIS_DOK = ['STNK', 'KIR', 'PAJAK'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi(); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function getar() { if (R.getar) R.getar(); }
  function panggil(fn, args, ms) { var S = sesi(); return API.Pusat.panggil(fn, [S && S.tokenPusat].concat(args || []), ms || 45000); }
  function serverPunya() { var X = API.Pusat; return !(X.dikenal && X.dikenal()) || X.punya('pusatKatalogDaftar'); }
  function boleh(S) { S = S || sesi(); if (!S || !S.user) return false; var X = API.Pusat; if (X.dikenal && X.dikenal() && X.punya('pusatKatalogRiwayat')) return S.user.peran !== 'driver'; /* v3.31 edit-semua (V526): semua staf selain driver */ return PERAN.indexOf(S.user.peran) >= 0 && serverPunya(); }
  function adminK() { return !U || U.bolehAdmin == null ? true : U.bolehAdmin === true; } /* server lama tanpa bolehAdmin: hapus ikut bisaHapus seperti dulu */
  var NB = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tglID(t) { return /^\d{4}-\d{2}-\d{2}/.test(t || '') ? (+t.slice(8, 10)) + ' ' + NB[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4) : (t || ''); }
  function cid() { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function namaArmada(a) { return a === 'TRONTON' ? 'Tronton' : 'Trintin'; }

  /* ---------- gaya ---------- */
  function pasangGaya() {
    if (document.getElementById('ktlGaya')) return;
    var st = document.createElement('style'); st.id = 'ktlGaya';
    st.textContent = '.ktlLapis{font-size:15px;line-height:1.45}'
    + '.ktlLapis .w3-isi{padding-bottom:calc(120px + env(safe-area-inset-bottom))}'
    + '.ktlLapis .w3-tab{margin-bottom:14px}'
    + '.ktlLapis .w3-tab em{background:var(--w3-gr);color:var(--w3-tk)}'
    + '.ktlLapis .w3-tab .on em{background:#fff;color:#0c2a5c}'
    + '.ktlLapis .segar.putar .w3-ik{animation:ktlPutar 1s linear infinite}'
    + '@keyframes ktlPutar{to{transform:rotate(360deg)}}'
    + '.ktlLapis .ktlCari{position:relative;max-width:640px;margin:14px auto 0}'
    + '.ktlLapis .ktlCari input{display:block;width:100%;box-sizing:border-box;height:54px;padding:0 16px 0 48px;border:0;border-radius:19px;font:700 16px/1.3 "Plus Jakarta Sans",Nunito,sans-serif;color:#0a1b38;background:linear-gradient(180deg,#fff,#e8eef9);box-shadow:0 1px 0 #fff inset,0 -3px 0 rgba(12,42,92,.12) inset,0 9px 14px -6px rgba(0,8,30,.6)}'
    + '.ktlLapis .ktlCari input::placeholder{color:#516079;font-weight:600;opacity:1}'
    + '.ktlLapis .ktlCari input:focus{outline:3px solid #ffd35c;outline-offset:2px}'
    + '.ktlLapis .ktlCari .w3-ik{position:absolute;left:16px;top:16px;color:#1059b4}'
    + '.ktlLapis .ktlPitaP{display:grid;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column;gap:11px;margin-bottom:14px}'
    + '.ktlLapis .ktlPita{display:block;min-width:0;padding:13px 14px;border-radius:22px;text-align:left;font-weight:700;font-size:13.5px;line-height:1.35;color:#8c1212;background:linear-gradient(180deg,#ffe9e7,#ffd9d6);box-shadow:var(--w3-timbul)}'
    + '.ktlLapis .ktlPita b{display:flex;align-items:center;justify-content:space-between;font-size:33px;font-weight:800;letter-spacing:-1.2px;line-height:1.1}'
    + '.ktlLapis .ktlPita .w3-ik{width:24px;height:24px}'
    + '.ktlLapis .ktlPita.org{color:#6b4000;background:linear-gradient(180deg,#fff3d4,#ffe7b0)}'
    + '.ktlLapis .ktlPita.on{box-shadow:0 0 0 3px currentColor,var(--w3-timbul)}'
    + 'html[data-tema="gelap"] .ktlLapis .ktlPita{color:#ffb3ac;background:linear-gradient(180deg,#45191d,#341216)}'
    + 'html[data-tema="gelap"] .ktlLapis .ktlPita.org{color:#ffd98a;background:linear-gradient(180deg,#3d2f10,#2f240c)}'
    + '.ktlLapis .ktlJml{font-size:14px;font-weight:700;color:var(--w3-rd);margin:0 4px 10px}'
    + '.ktlLapis .ktlGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:13px}'
    + '.ktlLapis .ktlKartu{display:block;width:100%;min-width:0;text-align:left;border-radius:24px;overflow:hidden;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul);transition:transform .1s}'
    + '.ktlLapis .ktlKartu:active{transform:translateY(3px) scale(.985)}'
    + '.ktlLapis .ktlKartu .fo{position:relative;aspect-ratio:4/3;display:flex;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(90% 90% at 80% 10%,var(--w3-c),rgba(0,0,0,0) 70%),linear-gradient(160deg,var(--w3-a),var(--w3-b))}'
    + '.ktlLapis .ktlKartu .fo>img{width:100%;height:100%;object-fit:cover;display:block}'
    + '.ktlLapis .ktlKartu .kos{display:flex;flex-direction:column;align-items:center;color:#fff;font-size:12px;font-weight:700}'
    + '.ktlLapis .ktlKartu .kos .w3-gb{width:104px;height:70px;object-fit:contain;opacity:.9}'
    + '.ktlLapis .ktlKartu .ar{position:absolute;left:9px;top:9px;font-size:12px;font-weight:800;padding:4px 10px;border-radius:99px;color:#fff;background:rgba(4,20,56,.78)}'
    + '.ktlLapis .ktlKartu .ar.tron{background:#6a35c9}'
    + '.ktlLapis .ktlKartu .td{position:absolute;right:10px;top:11px;width:17px;height:17px;border-radius:50%;border:3px solid #fff;box-sizing:border-box;box-shadow:0 2px 4px rgba(0,0,0,.4)}'
    + '.ktlLapis .ktlKartu .ns{position:absolute;right:9px;bottom:9px;font-size:12px;font-weight:800;padding:3px 9px;border-radius:99px;color:#fff;background:rgba(4,12,30,.78)}'
    + '.ktlLapis .ktlKartu .ns.ok{background:#0e7a3c}'
    + '.ktlLapis .ktlKartu .kl{position:absolute;left:0;right:0;bottom:0;padding:6px;font-size:12px;font-weight:800;text-align:center;color:#fff;background:rgba(62,74,94,.95)}'
    + '.ktlLapis .ktlKartu .kl.na{background:rgba(163,21,21,.95)}'
    + '.ktlLapis .ktlKartu.na .fo>img{filter:grayscale(1);opacity:.75}'
    + '.ktlLapis .ktlKartu .bw{padding:11px 13px 14px}'
    + '.ktlLapis .ktlKartu .lb{font-size:20px;font-weight:800;letter-spacing:-.5px;line-height:1.2}'
    + '.ktlLapis .ktlKartu .mk,.ktlLapis .ktlKartu .dr{font-size:13px;color:var(--w3-rd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.ktlLapis .ktlKartu .mk{font-weight:700}'
    + '.ktlLapis .ktlKartu .dr{margin-top:3px}'
    + '.ktlLapis .ktlKartu .bar{display:flex;align-items:center;gap:8px;margin-top:9px;font-size:12px;font-weight:800;color:var(--w3-rd)}'
    + '.ktlLapis .ktlKartu .bar u{flex:1;height:8px;border-radius:8px;background:var(--w3-gr);overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,.16) inset;text-decoration:none}'
    + '.ktlLapis .ktlKartu .bar i{display:block;height:100%;border-radius:8px;background:linear-gradient(180deg,#35c777,#12924a)}'
    + '.ktlD-merah{background:#d0353a}'
    + '.ktlD-oranye{background:#f0a020}'
    + '.ktlD-hijau{background:#1ca35a}'
    + '.ktlD-abu{background:#8fa0b8}'
    + '.ktlLapis .ktlEks{display:flex;gap:9px;margin:2px 0 14px}'
    + '.ktlLapis .ktlEks button{flex:1;min-width:0;min-height:46px;padding:0 6px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:15px;font-weight:700;font-size:13px;text-align:center;background:var(--w3-kr);box-shadow:var(--w3-timbul)}'
    + '.ktlLapis .ktlEks .w3-ik{width:17px;height:17px}'
    + '.ktlLapis .ktlTags{position:relative;display:flex;flex-wrap:wrap;gap:7px;max-width:640px;margin:10px auto 0}'
    + '.ktlLapis .ktlTag{font-size:12.5px;font-weight:700;padding:5px 11px;border-radius:99px;color:#fff;background:rgba(255,255,255,.17);box-shadow:0 1px 0 rgba(255,255,255,.28) inset}'
    + '.ktlLapis .ktlTag.tron{background:#7140d1}'
    + '.ktlLapis .ktlTag.kel{background:#b3202a}'
    + '.ktlLapis .ktlGal{display:flex;gap:11px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -14px 14px;padding:0 14px 6px;scrollbar-width:none}'
    + '.ktlLapis .ktlGal::-webkit-scrollbar{display:none}'
    + '.ktlLapis .ktlGal .gf{position:relative;flex:none;width:86%;max-width:430px;aspect-ratio:4/3;border-radius:26px;overflow:hidden;scroll-snap-align:center;background:var(--w3-kr2);box-shadow:var(--w3-timbul)}'
    + '.ktlLapis .ktlGal.kisi{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));margin:0 0 14px;padding:0;overflow:visible}'
    + '.ktlLapis .ktlGal.kisi .gf{width:auto;border-radius:20px}'
    + '.ktlLapis .ktlGal .gf img{width:100%;height:100%;object-fit:cover;display:block}'
    + '.ktlLapis .ktlGal .lbl{position:absolute;left:10px;bottom:10px;font-size:12.5px;font-weight:800;padding:5px 11px;border-radius:99px;color:#fff;background:rgba(4,12,30,.75)}'
    + '.ktlLapis .ktlGal .sp1{position:absolute;right:10px;top:10px;font-size:12px;font-weight:800;padding:4px 10px;border-radius:99px;color:#3d2400;background:#ffd35c}'
    + '.ktlLapis .ktlGal .mu{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:var(--w3-rd);font-size:13.5px;font-weight:700}'
    + '.ktlLapis .ktlGal .mu .w3-gb{width:170px;max-width:70%;height:110px;object-fit:contain}'
    + '.ktlLapis .ktlGal .tambah{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:44%;border:2px dashed var(--w3-tp);box-sizing:border-box;font-weight:700;font-size:14px;color:var(--w3-tt);text-align:center}'
    + '.ktlLapis .ktlGal.kisi .tambah{width:auto}'
    + '.ktlLapis .ktlGal .tambah .w3-ik{width:30px;height:30px}'
    + '.ktlLapis .ktlH2{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:44px;margin:4px 4px 6px;font-size:17px;font-weight:800}'
    + '.ktlLapis .ktlH2 small{font-size:13.5px;font-weight:700;color:var(--w3-rd)}'
    + '.ktlLapis .ktlH2 button{min-height:44px;font-weight:700;font-size:14px;color:var(--w3-tt)}'
    + '.ktlLapis .ktlH2 .lipat{display:flex;align-items:center;gap:8px;font-size:17px;font-weight:800;color:var(--w3-tk)}'
    + '.ktlLapis .ktlH2 .w3-ik{width:19px;height:19px;transition:transform .2s}'
    + '.ktlLapis .ktlH2 .buka .w3-ik{transform:rotate(180deg)}'
    + '.ktlLapis .ktlDok{display:grid;gap:11px;margin-bottom:16px}'
    + '.ktlLapis .ktlDok .dk{position:relative;display:flex;align-items:center;gap:13px;width:100%;min-height:74px;padding:11px 15px 11px 12px;border-radius:22px;text-align:left;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}'
    + '.ktlLapis .dk>i{flex:none;display:grid;place-items:center;width:48px;height:48px;border-radius:16px;color:#fff;background:linear-gradient(180deg,#92a3bb,#6b7d97);box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 4px 6px -2px rgba(10,30,70,.45)}'
    + '.ktlLapis .dk.habis>i{background:linear-gradient(180deg,#e2575a,#b3202a)}'
    + '.ktlLapis .dk.segera>i{background:linear-gradient(180deg,#f5b440,#c97a06)}'
    + '.ktlLapis .dk.aman>i{background:linear-gradient(180deg,#2fbf70,#0e8344)}'
    + '.ktlLapis .dk div{flex:1;min-width:0}'
    + '.ktlLapis .dk small{display:block;font-size:13px;font-weight:700;color:var(--w3-rd)}'
    + '.ktlLapis .dk b{display:block;font-size:16.5px;font-weight:800;line-height:1.3}'
    + '.ktlLapis .dk em{display:block;font-style:normal;font-size:13px;font-weight:700;color:var(--w3-tt)}'
    + '.ktlLapis .kartu{display:block;padding:6px 16px;margin:0 0 16px;border:0;border-radius:24px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}'
    + '.ktlLapis .ktlRow{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;padding:12px 0;border-top:1px solid var(--w3-gr);font-size:14.5px}'
    + '.ktlLapis .ktlRow:first-child{border-top:0}'
    + '.ktlLapis .ktlRow span{flex:0 1 auto;min-width:0;color:var(--w3-rd)}'
    + '.ktlLapis .ktlRow b{flex:1 1 auto;min-width:0;text-align:right;overflow-wrap:anywhere}'
    + '.ktlLapis .ktlRow small{display:block;font-size:12.5px;font-weight:600;color:var(--w3-rd);line-height:1.4}'
    + '.ktlLapis .ktlRow small.kor{color:#8a5200}'
    + 'html[data-tema="gelap"] .ktlLapis .ktlRow small.kor{color:#ffd35c}'
    + '.ktlLapis .ktlRow b.kosong{font-weight:600;color:var(--w3-rd)}'
    + '.ktlLapis .ktlRow .isi{min-height:44px;margin:-11px 0 -11px 4px;padding:0 4px 0 8px;font-size:14px;font-weight:800;color:var(--w3-tt)}'
    + '.ktlLapis .ktlRow .isi.mrh{color:#b3202a}'
    + 'html[data-tema="gelap"] .ktlLapis .ktlRow .isi.mrh{color:#ff9d92}'
    + '.ktlLapis .ktlSisi{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 16px}'
    + '.ktlLapis .ktlSisi .ss{position:relative;aspect-ratio:4/3;min-width:0;border-radius:22px;overflow:hidden;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;font-size:14px;font-weight:700;text-align:center;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul);border:2px dashed var(--w3-tp)}'
    + '.ktlLapis .ktlSisi .ss.ada{border:0}'
    + '.ktlLapis .ktlSisi .ss small{font-size:12.5px;color:var(--w3-rd)}'
    + '.ktlLapis .ktlSisi .ss>.w3-ik{width:30px;height:30px;color:var(--w3-tt)}'
    + '.ktlLapis .ktlSisi .isi{position:absolute;inset:0;display:grid;place-items:center;width:100%;color:var(--w3-rd)}'
    + '.ktlLapis .ktlSisi img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}'
    + '.ktlLapis .ktlSisi .nm{position:absolute;left:0;right:0;bottom:0;padding:7px 10px;font-size:13px;font-weight:800;text-align:left;color:#fff;background:linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.8));text-shadow:0 1px 2px #000;pointer-events:none}'
    + '.ktlLapis .ktlSisi .gt{position:absolute;z-index:2;top:6px;right:6px;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;color:#fff;background:rgba(4,12,30,.72)}'
    + '.ktlLapis .ktlSisi .gt .w3-ik{width:20px;height:20px}'
    + '.ktlLapis .ktlSisi .gt.hp{right:auto;left:6px}'
    + '.ktlLapis .ktlSisi .gt.yakin{width:auto;padding:0 13px;border-radius:99px;font-size:13px;font-weight:800;background:#b3202a}'
    + '.ktlLapis .ktlBtn2{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;padding:0 12px;border-radius:17px;box-sizing:border-box;font-weight:800;font-size:15px;text-align:center;cursor:pointer;color:var(--w3-tk);background:var(--w3-kr);box-shadow:0 0 0 1px var(--w3-gr),0 3px 0 var(--w3-tebal)}'
    + '.ktlLapis .ktlBtnNa{color:#b3202a}'
    + 'html[data-tema="gelap"] .ktlLapis .ktlBtnNa{color:#ffb3ac}'
    + '.ktlLapis .ktlLmb .ktlBtnMerah{color:#fff;background:linear-gradient(180deg,#c9302c,#a31515);box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 4px 0 #650b0b}'
    + '.ktlLapis .ktlNaAksi{margin:0 0 14px}'
    + '.ktlLapis .ktlNaAksi .w3-utama{width:100%}'
    + '.ktlLapis .ktlNa{padding:14px 16px;margin:0 0 14px;border-radius:22px;font-size:14px;color:#8c1212;background:#ffdede}'
    + '.ktlLapis .ktlNa b,.ktlLapis .ktlNa span,.ktlLapis .ktlNa small{display:block}'
    + '.ktlLapis .ktlNa b{font-size:16.5px}'
    + '.ktlLapis .ktlNa span{font-weight:700}'
    + '.ktlLapis .ktlNa small{font-size:13px;margin-top:3px}'
    + '.ktlLapis .ktlLmb{position:fixed;inset:0;z-index:9;display:flex;align-items:flex-end;justify-content:center;background:rgba(4,12,32,.62)}'
    + '.ktlLapis .ktlLmb .in{width:100%;max-width:600px;max-height:90vh;overflow-y:auto;box-sizing:border-box;padding:22px 18px calc(20px + env(safe-area-inset-bottom));border-radius:30px 30px 0 0;background:var(--w3-bg)}'
    + '.ktlLapis .ktlLmb.baru .in{animation:ktlNaik .34s cubic-bezier(.2,.9,.3,1.08) both}'
    + '@keyframes ktlNaik{from{transform:translateY(70%)}}'
    + '.ktlLapis .ktlLmb h3{margin:0 0 5px;font-size:20px;font-weight:800;line-height:1.3}'
    + '.ktlLapis .ktlLmb .kc{font-size:13.5px;line-height:1.5;color:var(--w3-rd);margin-bottom:12px}'
    + '.ktlLapis .ktlLmb label{display:block;font-size:14px;font-weight:700;margin:14px 2px 6px}'
    + '.ktlLapis .ktlLmb .oto{display:block;font-size:13px;color:var(--w3-rd);margin:-3px 2px 6px}'
    + '.ktlLapis .ktlLmb .isian{display:block;width:100%;box-sizing:border-box;min-height:54px;padding:13px 16px;border-radius:17px;border:1.5px solid var(--w3-tp);background:var(--w3-kr);color:var(--w3-tk);font:700 16px/1.4 "Plus Jakarta Sans",Nunito,sans-serif}'
    + '.ktlLapis .ktlLmb .kapital{text-transform:uppercase}'
    + '.ktlLapis .ktlLmb .dua{display:grid;grid-template-columns:1fr 1fr;gap:11px;margin-top:16px}'
    + '.ktlLapis .ktlLmb .dua>*{margin:0;min-height:56px}'
    + '.ktlLapis .ktlLmb .dua>label{display:flex}'
    + '.ktlLapis .ktlLmb .w3-chips{flex-wrap:wrap;margin:0;padding:2px 0 4px;overflow:visible}'
    + '.ktlLapis .ktlLmb .prev{margin-top:14px;border-radius:20px;overflow:hidden;background:var(--w3-kr);box-shadow:var(--w3-timbul);text-align:center;font-weight:700}'
    + '.ktlLapis .ktlLmb .prev img{display:block;width:100%;max-height:260px;object-fit:contain}'
    + '.ktlLapis .ktlLmb .prev div{padding:22px}'
    + '.ktlLapis .ktlLmb .cent{display:flex;gap:11px;align-items:center;min-height:48px;font-size:15px}'
    + '.ktlLapis .ktlLmb .cent input{width:25px;height:25px;flex:none;accent-color:var(--w3-u2)}'
    + '.ktlLapis .ktlLmb button[disabled]{opacity:.55}'
    + '.ktlLapis .ktlNaDr{margin-top:14px;padding:13px 15px;border-radius:18px;font-size:14px;line-height:1.5;background:var(--w3-kr)}'
    + '.ktlLapis .ktlNaDr small{font-size:13px;color:var(--w3-rd)}'
    + '.ktlLapis .ktlLihat{position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;background:#02060f;color:#fff}'
    + '.ktlLapis .ktlLihat .ats{display:flex;align-items:center;gap:12px;padding:calc(12px + env(safe-area-inset-top)) 14px 10px}'
    + '.ktlLapis .ktlLihat .ats b{flex:1;font-size:17px}'
    + '.ktlLapis .ktlLihat .tg{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto}'
    + '.ktlLapis .ktlLihat .tg img{max-width:100%;max-height:100%;object-fit:contain}'
    + '.ktlLapis .ktlLihat .tg iframe{width:100%;height:100%;border:0;background:#fff}'
    + '.ktlLapis .ktlLihat .ket{padding:8px 16px;font-size:13.5px;color:#d3deef}'
    + '.ktlLapis .ktlLihat .bwh{display:flex;gap:10px;padding:10px 14px calc(14px + env(safe-area-inset-bottom))}'
    + '.ktlLapis .ktlLihat .bwh button{flex:1;min-height:52px;border-radius:17px;display:flex;align-items:center;justify-content:center;gap:8px;font-weight:800;font-size:14.5px;text-align:center;background:rgba(255,255,255,.18)}'
    + '.ktlLapis .ktlLihat .bwh button.mrh{background:#b3202a}'
    + '@media (min-width:700px){.ktlLapis .w3-isi{max-width:1060px}.ktlLapis .ktlGrid{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}.ktlLapis .ktlDok{grid-template-columns:repeat(3,1fr)}.ktlLapis .ktlGal .gf{width:46%}.ktlLapis .ktlSisi{grid-template-columns:repeat(4,1fr)}.ktlLapis .ktlLmb{align-items:center}.ktlLapis .ktlLmb .in{border-radius:28px}}'
    + '@media (max-width:350px){.ktlLapis .ktlGrid{gap:10px;grid-template-columns:repeat(2,minmax(0,1fr))}.ktlLapis .ktlEks button{font-size:12.5px}.ktlLapis .ktlEks .w3-ik{display:none}}'
    + '@media (prefers-reduced-motion:reduce){.ktlLapis .ktlLmb.baru .in{animation:none}}';
    document.head.appendChild(st);
  }
  var TRUK = '<svg viewBox="0 0 64 40" fill="currentColor" aria-hidden="true"><rect x="2" y="8" width="36" height="20" rx="3"/><path d="M40 14h12l8 9v5H40z"/><circle cx="14" cy="32" r="5"/><circle cx="48" cy="32" r="5"/></svg>';
  var LUP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
  var WARNA_DOK = { habis: 'merah', segera: 'oranye', aman: 'hijau', kosong: 'abu' };

  /* ---------- lapis ---------- */
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      pasangGaya();
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis ktlLapis w3-layar'; document.body.appendChild(lapisEl); KUNCI = ''; KL = '';
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('change', ubahFile);
    }
    var gulir = lapisEl.querySelector('.w3-gulir'), det = layar === 'detail', k = layar + '|' + (det ? (U && U.unit ? U.unit.l : '') + TABU : (D ? 1 : 0) + F.armada), sama = k === KUNCI, y = gulir && sama ? gulir.scrollTop : 0;
    var gal = lapisEl.querySelector('.ktlGal'), gx = gal && sama ? gal.scrollLeft : 0, li = lapisEl.querySelector('.ktlLmb .in'), ly = li ? li.scrollTop : 0, kl = lembar ? lembar.jenis : '', f = document.activeElement && document.activeElement.id === 'ktlCari';
    var isi = kepalaHtml(det) + '<main class="w3-isi w3-naik">' + (det ? isiDetail() : isiDaftar()) + '</main>';
    lapisEl.innerHTML = '<div class="w3-gulir">' + (sama ? isi.replace(/ data-w3u/g, '') : isi) + '</div>' + (det && U && U.bolehUbah ? W.bawah([{ t: 'Ubah data', jenis: 'kedua', attr: 'data-l="isi"' }, { html: W.ikon('foto') + 'Tambah foto', attr: 'data-l="unggah:UNIT"' }]) : '') + htmlLembar().replace('class="ktlLmb"', 'class="ktlLmb' + (kl !== KL ? ' baru' : '') + '"') + htmlLihat();
    KUNCI = k; KL = kl; W.paralaks(lapisEl);
    var g2 = lapisEl.querySelector('.w3-gulir'); g2.scrollTop = y; gal = lapisEl.querySelector('.ktlGal'); if (gal && gx) gal.scrollLeft = gx; li = lapisEl.querySelector('.ktlLmb .in'); if (li) li.scrollTop = ly;
    if (f && !det) { var c = lapisEl.querySelector('#ktlCari'); if (c) { c.focus(); try { c.setSelectionRange(c.value.length, c.value.length); } catch (e) { /* */ } } }
    if (lihat && window.WHL_ZOOM) { var zt = lapisEl.querySelector('.ktlLihat .tg'), zi = zt && zt.querySelector('img'); if (zi) WHL_ZOOM.pasang(zt, zi.getAttribute('src')); } /* v3.47 foto bisa di-zoom */
    if (det) muatFotoGaleri();
  }
  function kepalaHtml(det) {
    var sg = '<button type="button" class="w3-bulat segar' + ((det ? uMuat : memuat) ? ' putar' : '') + '" data-l="segar" aria-label="Muat ulang">' + W.ikon('segar') + '</button>', Rg = (D && D.ringkas) || {};
    if (!det) return W.kepala({ judul: 'Katalog unit', kecil: 'Trintin & Tronton', kembali: 'data-l="kembali"', kananHtml: sg, label: 'Unit aktif', angkaHtml: '<b>' + (D ? esc(Rg.aktif != null ? Rg.aktif : D.unit.filter(function (u) { return u.st === 'AKTIF'; }).length) : memuat ? '...' : '-') + '</b>', gambar: 'trukWhl', ikon: 'katalog',
      isiHtml: D ? '<div class="ktlCari">' + W.ikon('cari') + '<input id="ktlCari" type="search" placeholder="Cari lambung, plat, driver" aria-label="Cari lambung, plat, driver, merk" value="' + esc(F.cari) + '" autocomplete="off"></div>' : '' });
    if (!U) return W.kepala({ judul: 'Rincian unit', kecil: 'Katalog unit', kembali: 'data-l="kembali"', kananHtml: sg, label: 'Unit', angkaHtml: '<b>' + (uMuat ? '...' : '-') + '</b>', gambar: 'trukWhl', ikon: 'katalog' });
    var u = U.unit;
    return W.kepala({ judul: 'Rincian unit', kecil: 'Katalog unit', kembali: 'data-l="kembali"', kananHtml: sg, label: [u.merk, u.tipe, u.tahun].filter(Boolean).join(' · ') || 'Merk / tipe belum diisi', angkaHtml: '<b>' + esc(u.l) + '</b>', gambar: u.a === 'TRONTON' ? 'truk' : 'trukWhl', ikon: 'katalog',
      isiHtml: '<div class="ktlTags"><span class="ktlTag ' + (u.a === 'TRONTON' ? 'tron' : 'trin') + '">' + namaArmada(u.a) + '</span><span class="ktlTag' + (u.st !== 'AKTIF' ? ' kel' : '') + '">' + (u.st !== 'AKTIF' ? esc(u.st) : 'Aktif') + '</span>' + (u.nopol ? '<span class="ktlTag">' + esc(u.nopol) + '</span>' : '') + (u.lama ? '<span class="ktlTag">Dulu ' + esc(u.lama) + '</span>' : '') + '</div>' });
  }
  function keTabu(n) { if (n === TABU || !U) return; var d = n > TABU ? 1 : -1; W.pindahTab(lapisEl, function () { TABU = n; lapis(); }, d); }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); }

  /* ---------- DAFTAR ---------- */
  function cocok(u) {
    if (F.na) { if (u.st !== 'NONAKTIF') return false; } else if (!F.keluar && u.st !== 'AKTIF') return false; /* unit-nonaktif-23nov */
    if (F.armada !== 'SEMUA' && u.a !== F.armada) return false;
    if (F.merk && u.merk !== F.merk) return false;
    if (F.dok === 'habis' && u.dokBuruk !== 'habis') return false;
    if (F.dok === 'segera' && u.dokBuruk !== 'segera') return false;
    var q = F.cari.trim().toUpperCase(); if (!q) return true;
    var angka = q.replace(/[^0-9]/g, '');
    if (angka && angka.length >= 2 && String(Number(angka)) === u.k) return true;
    return [u.l, u.nopol, u.merk, u.tipe, u.lama].concat(u.driver || []).join(' ').toUpperCase().indexOf(q) >= 0;
  }
  function kartu(u) {
    var w = WARNA_DOK[u.dokBuruk] || 'abu', persen = Math.round(100 * (u.lengkap || 0) / (u.dari || 10));
    return '<button type="button" class="ktlKartu' + (u.st === 'NONAKTIF' ? ' na' : '') + '" data-l="unit:' + esc(u.l) + '"><div class="fo">'
      + (u.mini ? '<img src="' + esc(u.mini) + '" alt="Foto ' + esc(u.l) + '" loading="lazy">' : '<span class="kos">' + W.gambar(u.a === 'TRONTON' ? 'truk' : 'trukWhl', '', 'katalog') + 'Belum ada foto</span>')
      + '<span class="ar ' + (u.a === 'TRONTON' ? 'tron' : 'trin') + '">' + namaArmada(u.a) + '</span>'
      + '<span class="td ktlD-' + w + '" title="Dokumen"></span>' + (u.nSisi != null ? '<span class="ns' + (Number(u.nSisi) >= 4 ? ' ok' : '') + '">' + Number(u.nSisi) + '/4 sisi</span>' : '') + (u.st !== 'AKTIF' ? '<span class="kl' + (u.st === 'NONAKTIF' ? ' na' : '') + '">' + esc(u.st === 'NONAKTIF' && u.na && u.na.alasan ? 'NONAKTIF · ' + u.na.alasan : u.st) + '</span>' : '') + '</div>'
      + '<div class="bw"><div class="lb">' + esc(u.l) + '</div><div class="mk">' + esc([u.merk || 'Merk belum diisi', u.nopol].filter(Boolean).join(' · ')) + '</div>'
      + '<div class="dr">' + (u.driver && u.driver.length ? esc(u.driver.join(', ')) : 'Driver tetap belum ada') + '</div>'
      + '<div class="bar" title="Kelengkapan data ' + persen + '%"><u><i style="width:' + persen + '%"></i></u>' + persen + '%</div></div></button>';
  }
  function htmlGrid() {
    if (!D) return '';
    var L = D.unit.filter(cocok);
    return '<div class="ktlJml">' + L.length + ' unit' + (F.cari || F.merk || F.dok || F.armada !== 'SEMUA' ? ' cocok' : '') + '</div>'
      + (L.length ? '<div class="ktlGrid">' + L.map(kartu).join('') + '</div>' : W.kosong({ gambar: 'katalog', ikon: 'katalog', judul: 'Tidak ada unit yang cocok', ket: 'Ganti kata cari atau saringannya.' }));
  }
  function isiDaftar() {
    if (!D) return memuat ? W.memuat(4) : W.gagal({ ket: galat || 'Katalog belum termuat.', tombol: { t: 'Coba lagi', attr: 'data-l="segar"' } });
    var Rg = D.ringkas || {}, merk = Object.keys(Rg.merk || {}).sort(), A = ['SEMUA', 'TRINTIN', 'TRONTON'], pt = function (k, n, t, c, ik) { return n ? '<button type="button" class="ktlPita' + c + (F.dok === k ? ' on' : '') + '" data-l="dok:' + (F.dok === k ? '' : k) + '" data-w3u><b>' + n + W.ikon(ik) + '</b>' + t + '</button>' : ''; };
    var h = W.tab([{ t: 'Semua', n: Rg.aktif || '', attr: 'data-l="armada:SEMUA"' }, { t: 'Trintin', attr: 'data-l="armada:TRINTIN"' }, { t: 'Tronton', attr: 'data-l="armada:TRONTON"' }], Math.max(0, A.indexOf(F.armada))) + '<div class="w3-kubus"><div>';
    if (Rg.habis || Rg.segera) h += '<div class="ktlPitaP">' + pt('habis', Rg.habis, 'unit, dokumen sudah habis', '', 'awas') + pt('segera', Rg.segera, 'unit, habis ≤ ' + (D.segeraHari || 30) + ' hari', ' org', 'jam') + '</div>';
    h += W.chip([{ t: 'Semua merk', on: !F.merk && !F.dok, attr: 'data-l="merk:"' }].concat(merk.map(function (m) { return { t: m, n: Rg.merk[m], on: F.merk === m, attr: 'data-l="merk:' + esc(m) + '"' }; }), [{ t: 'Unit keluar', on: F.keluar, attr: 'data-l="keluar"' }], chipNa()));
    h += eksporHtml(); /* v3.31 Excel (dibuat di HP) + PDF (server) */
    return h + '<div id="ktlGrid">' + htmlGrid() + '</div>' + (D.galat && D.galat.length ? W.pesan('awas', 'Sebagian data otomatis belum terbaca', esc(D.galat.join(' · '))) : '') + '</div></div>';
  }
  function ketik(ev) { if (ev.target && ev.target.id === 'ktlCari') { F.cari = ev.target.value; var g = lapisEl.querySelector('#ktlGrid'); if (g) g.innerHTML = htmlGrid(); } }

  function muat(paksa) {
    var saya = ++urutan; memuat = true; galat = ''; lapis();
    panggil('pusatKatalogDaftar', [!!paksa], 60000).then(function (h) {
      if (saya !== urutan) return; memuat = false;
      if (!h || !h.ok) { galat = (h && h.pesan) || 'Katalog belum bisa dimuat.'; if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); }
      else D = h;
      if (lapisEl) lapis();
    }).catch(function (e) { if (saya !== urutan) return; memuat = false; galat = (e && e.message) || 'Sinyal putus. Coba lagi.'; if (lapisEl) lapis(); });
  }

  /* ---------- DETAIL ---------- */
  function bukaUnit(l) { TABU = 0; RW.semua = null; RW.yakin = ''; RW.buka = false; layar = 'detail'; U = null; uGalat = ''; hapusSiap = ''; muatUnit(l); }
  function muatUnit(l) {
    uMuat = true; UL = l; lapis();
    panggil('pusatKatalogDetail', [l], 45000).then(function (h) {
      uMuat = false; if (!h || !h.ok) uGalat = (h && h.pesan) || 'Data unit belum bisa dimuat.'; else { U = h; uGalat = ''; setTimeout(sampulOtomatis, 1500); }
      if (lapisEl && layar === 'detail') lapis();
    }).catch(function (e) { uMuat = false; uGalat = (e && e.message) || 'Sinyal putus.'; if (lapisEl) lapis(); });
  }
  function sisaTeks(d) {
    if (d.s === 'kosong') return 'Belum diisi';
    if (d.s === 'habis') return 'Habis ' + Math.abs(d.sisa) + ' hari lalu';
    if (d.sisa === 0) return 'Habis hari ini';
    return 'Sisa ' + d.sisa + ' hari';
  }
  function isiDetail() {
    if (!U) return uMuat ? W.memuat(3) : W.gagal({ ket: uGalat, tombol: { t: 'Coba lagi', attr: 'data-l="ulangUnit"' } });
    var ub = U.bolehUbah, fotoUnit = U.foto.filter(function (f) { return JENIS_DOK.indexOf(f.jenis) < 0; }), gal = function (c) {
      return '<div class="ktlGal' + c + '">' + fotoUnit.map(function (f) {
        var src = FOTO[f.fileId];
        return '<button type="button" class="gf" data-l="lihat:' + esc(f.id) + '">' + (src ? '<img src="' + src + '" alt="' + esc(f.label) + '">' : '<span class="mu">' + (f.sumber === 'p2h' || f.mime.indexOf('image') === 0 ? 'Memuat foto...' : 'PDF') + '</span>')
          + '<span class="lbl">' + esc(f.label) + '</span>' + (f.sampul ? '<span class="sp1">Sampul</span>' : '') + '</button>';
      }).join('') + (ub ? '<button type="button" class="gf tambah" data-l="unggah:UNIT">' + W.ikon('foto') + 'Tambah foto</button>' : '')
        + (!fotoUnit.length && !ub ? '<div class="gf"><span class="mu">' + W.gambar('trukWhl', '', 'katalog') + 'Belum ada foto unit</span></div>' : '') + '</div>'; };
    var h = W.tab([{ t: 'Ringkas', attr: 'data-l="bag:0"' }, { t: 'Foto', n: fotoUnit.length || '', attr: 'data-l="bag:1"' }, { t: 'Data', attr: 'data-l="bag:2"' }], TABU) + '<div class="w3-kubus"><div>';
    if (TABU === 1) h += sisiHtml(fotoUnit, ub) + '<div class="ktlH2">Semua foto</div>' + gal(' kisi'); /* v3.31 foto 4 sisi */
    else if (TABU === 2) {
      h += '<div class="ktlH2">Data unit' + (ub ? '<button type="button" data-l="isi">Ubah</button>' : '') + '</div><div class="kartu">'
        + U.data.filter(function (x) { return ['stnk', 'pajak', 'kir'].indexOf(x.k) < 0; }).map(function (x) {
          return '<div class="ktlRow"><span>' + esc(x.label) + '</span>' + (x.v ? '<b>' + esc(x.v) + (x.koreksi ? '<small class="kor">dikoreksi admin · asli: ' + esc(x.asli) + '</small>' : x.src ? '<small>' + esc(x.src === 'Admin' ? 'diisi admin' : 'otomatis · ' + x.src) + '</small>' : '') + diubahHtml(x.k) + '</b>' : '<b class="kosong">belum diisi' + (x.bisaIsi ? '<button type="button" class="isi" data-l="isi">Isi</button>' : '') + '</b>') + '</div>';
        }).join('') + '</div>' + riwayatHtml(); /* v3.31 edit-semua (V526) */
    } else {
      h += gal('') + naHtml(); /* unit-nonaktif-23nov */
      h += '<div class="ktlH2">Dokumen' + (ub ? '<button type="button" data-l="unggah:STNK">Foto dokumen</button>' : '') + '</div><div class="ktlDok">' + U.dok.map(function (d) {
        return '<button type="button" class="dk ' + d.s + '" data-w3u data-l="' + (d.fotoId ? 'lihat:' + esc(d.fotoId) : ub && !d.tgl ? 'isi' : 'x') + '"><i>' + W.ikon(d.s === 'aman' ? 'cek' : d.s === 'habis' ? 'awas' : d.s === 'segera' ? 'jam' : 'kertas') + '</i><div><small>' + esc(d.label) + (d.tgl ? ' · ' + esc(tglID(d.tgl)) : '') + '</small><b>' + sisaTeks(d) + '</b>'
          + (d.fotoId ? '<em>Lihat dokumen</em>' : ub && !d.tgl ? '<em>Isi tanggal</em>' : '') + '</div>' + (d.fotoId || (ub && !d.tgl) ? W.ikon('kanan') : '') + '</button>';
      }).join('') + '</div>';
      h += '<div class="ktlH2">Driver tetap</div><div class="kartu">' + (U.driver && U.driver.length ? U.driver.map(function (d) { return '<div class="ktlRow"><span>' + esc(d.n) + '</span><b>' + esc(d.id || '') + '</b></div>'; }).join('') : '<div class="ktlRow"><span>Belum ada kartu driver dengan lambung utama ini</span></div>') + '</div>';
      h += '<div class="ktlH2">GPS dan P2H</div><div class="kartu">'
        + '<div class="ktlRow"><span>IMEI GPS</span>' + (U.gps ? '<b>' + esc(U.gps.imei) + '<small>' + esc(U.gps.nama + (U.gps.akun ? ' · akun ' + U.gps.akun : '')) + '</small></b>' : '<b class="kosong">belum terpasang / belum di-mapping</b>') + '</div>'
        + '<div class="ktlRow"><span>P2H kelengkapan terakhir</span>' + (U.p2h ? '<b>' + esc(U.p2h.tgl || '-') + '<small>' + esc(U.p2h.oleh ? 'oleh ' + U.p2h.oleh : '') + '</small></b>' : '<b class="kosong">belum ada</b>') + '</div></div>';
      if (bolehPdf() && window.WHL_EKSPOR) h += '<div class="ktlEks"><button type="button" data-l="pdfUnit">' + W.ikon('unduh') + 'PDF unit ini (foto 4 sisi + data)</button></div>'; /* v3.31 */
      h += naAksiHtml(); /* unit-nonaktif-23nov */
    }
    return h + '</div></div>';
  }
  function muatFotoGaleri() {
    if (!U) return;
    U.foto.forEach(function (f) {
      if (FOTO[f.fileId] || f.memuat || JENIS_DOK.indexOf(f.jenis) >= 0 || (f.mime && f.mime.indexOf('image') !== 0)) return;
      f.memuat = true; var l = U.unit.l;
      panggil('pusatKatalogFoto', [l, f.fileId], 45000).then(function (h) { f.memuat = false; if (h && h.ok) { FOTO[f.fileId] = 'data:' + h.mime + ';base64,' + h.b64; if (lapisEl && U && U.unit.l === l && !lembar) lapis(); } }).catch(function () { f.memuat = false; });
    });
  }

  /* ---------- lembar: isi data ---------- */
  function htmlLembar() {
    if (!lembar || !U) return '';
    if (lembar.jenis === 'na' || lembar.jenis === 'ak') return naLembarHtml(); /* unit-nonaktif-23nov */
    if (lembar.jenis === 'isi') {
      var kolom = U.data.filter(function (x) { return x.bisaIsi; });
      return '<div class="ktlLmb" data-l="tutupLembar"><div class="in" data-l="x"><h3>Ubah / lengkapi ' + esc(U.unit.l) + '</h3><div class="kc">Isi yang kosong, atau koreksi data otomatis. Nilai asli di sheet sumber tetap tersimpan dan tiap koreksi dicatat. Kosongkan koreksi untuk kembali ke nilai otomatis.</div>'
        + (kolom.length ? kolom.map(function (x) {
          var t = x.jenis === 'tgl' ? 'date' : x.jenis === 'tahun' ? 'number' : 'text', kap = x.jenis === 'kode' || x.jenis === 'teks';
          return '<label for="ktlF_' + x.k + '">' + esc(x.label) + '</label>' + (x.otomatis ? '<span class="oto">otomatis: ' + esc(x.otomatis) + (x.otomatisSrc ? ' (' + esc(x.otomatisSrc) + ')' : '') + '</span>' : '') + (x.jenis === 'panjang' ? '<textarea id="ktlF_' + x.k + '" class="isian" rows="3">' + esc(lembar.nilai && x.k in lembar.nilai ? lembar.nilai[x.k] : x.v) + '</textarea>'
            : '<input id="ktlF_' + x.k + '" class="isian' + (kap ? ' kapital' : '') + '" type="' + t + '"' + (t === 'number' ? ' inputmode="numeric" min="1980" max="2100"' : '') + ' value="' + esc(lembar.nilai && x.k in lembar.nilai ? lembar.nilai[x.k] : x.v) + '" autocomplete="off">');
        }).join('') : '<div class="kc">Semua kolom sudah lengkap.</div>')
        + '<div class="dua"><button type="button" class="ktlBtn2" data-l="tutupLembar">Batal</button><button type="button" class="w3-utama" data-l="simpan"' + (kirim ? ' disabled' : '') + '>' + (kirim ? 'Menyimpan…' : 'Simpan') + '</button></div></div></div>';
    }
    var dok = JENIS_DOK.indexOf(lembar.pilih) >= 0, J = U.jenisFoto || {};
    return '<div class="ktlLmb" data-l="tutupLembar"><div class="in" data-l="x"><h3>' + (dok ? 'Foto dokumen' : 'Tambah foto') + ' · ' + esc(U.unit.l) + '</h3><div class="kc">Foto disimpan di folder Drive privat WHL, cuma bisa dilihat lewat app.</div>'
      + '<label>Jenis</label>' + W.chip((dok ? JENIS_DOK : JENIS_UNIT.concat(['LAIN'])).map(function (j) { return { t: J[j] || j, on: lembar.pilih === j, attr: 'data-l="jenis:' + j + '"' }; }))
      + '<div class="dua"><label class="ktlBtn2">' + W.ikon('foto') + 'Kamera<input type="file" accept="image/*" capture="environment" data-f="foto" hidden></label>'
      + '<label class="ktlBtn2">' + W.ikon('gambar') + 'Galeri' + (dok ? ' / PDF' : '') + '<input type="file" accept="image/*' + (dok ? ',application/pdf' : '') + '" data-f="foto" hidden></label></div>'
      + (lembar.pratinjau ? '<div class="prev">' + (lembar.mime === 'application/pdf' ? '<div>' + esc(lembar.nama || 'PDF') + '</div>' : '<img src="' + lembar.pratinjau + '" alt="Pratinjau">') + '</div>' : '')
      + (lembar.proses ? '<div class="kc" style="margin-top:8px"><span class="putar"></span> Menyiapkan foto…</div>' : '')
      + '<label for="ktlKet">Keterangan (boleh kosong)</label><input id="ktlKet" class="isian" maxlength="120" value="' + esc(lembar.ket || '') + '">'
      + (!dok ? '<label class="cent"><input type="checkbox" id="ktlSampul"' + (lembar.sampul ? ' checked' : '') + '> Jadikan foto sampul katalog</label>' : '')
      + '<div class="dua"><button type="button" class="ktlBtn2" data-l="tutupLembar">Batal</button><button type="button" class="w3-utama" data-l="kirimFoto"' + (!lembar.b64 || kirim ? ' disabled' : '') + '>' + (kirim ? 'Mengirim…' : 'Simpan foto') + '</button></div></div></div>';
  }
  /* kompres: tunggu gambar BENAR-BENAR selesai dimuat sebelum digambar (pelajaran foto nota putih 16 Nov) */
  function kecilkan(src, maks, q) {
    return new Promise(function (ok, gagal) {
      var im = new Image();
      im.onload = function () {
        try {
          var s = Math.min(1, maks / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.naturalWidth * s)); c.height = Math.max(1, Math.round(im.naturalHeight * s));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
          ok(c.toDataURL('image/jpeg', q));
        } catch (e) { gagal(e); }
      };
      im.onerror = function () { gagal(new Error('Foto tidak bisa dibaca. Coba foto lain.')); };
      im.src = src;
    });
  }
  function bacaFile(f) { return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { gagal(new Error('File tidak bisa dibaca.')); }; r.readAsDataURL(f); }); }
  function ubahFile(ev) {
    var inp = ev.target; if (!inp || inp.getAttribute('data-f') !== 'foto' || !lembar) return;
    var f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
    simpanKet();
    if (f.type === 'application/pdf') {
      if (f.size > 2500000) { roti('PDF maksimal 2,5 MB.'); return; }
      lembar.proses = true; lapis();
      bacaFile(f).then(function (d) { lembar.proses = false; lembar.mime = 'application/pdf'; lembar.b64 = d.split(',')[1]; lembar.mini = ''; lembar.pratinjau = 'pdf'; lembar.nama = f.name; lapis(); }).catch(function (e) { lembar.proses = false; roti(e.message); lapis(); });
      return;
    }
    lembar.proses = true; lapis();
    var url = URL.createObjectURL(f);
    kecilkan(url, 1280, 0.72).then(function (besar) {
      return kecilkan(besar, 240, 0.6).then(function (mini) {
        URL.revokeObjectURL(url);
        var b64 = besar.split(',')[1];
        if (b64.length * 0.75 < 6000) throw new Error('Foto kosong / putih. Ulangi ambil foto.');
        lembar.proses = false; lembar.mime = 'image/jpeg'; lembar.b64 = b64; lembar.mini = mini; lembar.pratinjau = besar; lapis();
      });
    }).catch(function (e) { URL.revokeObjectURL(url); lembar.proses = false; roti((e && e.message) || 'Foto gagal disiapkan.'); lapis(); });
  }
  function simpanKet() { var k = lapisEl && lapisEl.querySelector('#ktlKet'), s = lapisEl && lapisEl.querySelector('#ktlSampul'); if (lembar) { if (k) lembar.ket = k.value; if (s) lembar.sampul = s.checked; } }
  function kirimFoto() {
    simpanKet(); if (!lembar || !lembar.b64 || kirim) return;
    kirim = true; lapis(); var l = U.unit.l;
    if (!lembar.cid) lembar.cid = cid();
    panggil('pusatKatalogUnggah', [{ lambung: l, jenis: lembar.pilih, mime: lembar.mime, b64: lembar.b64, mini: lembar.mini || '', ket: lembar.ket || '', sampul: !!lembar.sampul, cid: lembar.cid }], 120000).then(function (h) {
      kirim = false;
      if (!h || !h.ok) { roti((h && h.pesan) || 'Foto belum tersimpan.'); lapis(); return; }
      if (lembar.pratinjau && lembar.mime !== 'application/pdf') FOTO[h.foto.fileId] = lembar.pratinjau;
      lembar = null; roti(h.pesan || 'Foto tersimpan.'); getar(); D = null; muatUnit(l); muat(false);
    }).catch(function (e) { kirim = false; roti(((e && e.message) || 'Sinyal putus') + '. Ketuk Simpan lagi (tidak akan dobel).'); lapis(); });
  }
  function simpanIsian() {
    if (kirim || !U) return;
    var isian = {}, ada = 0;
    U.data.forEach(function (x) { if (!x.bisaIsi) return; var el = lapisEl.querySelector('#ktlF_' + x.k); if (!el) return; var v = String(el.value || '').trim(); if (x.jenis === 'kode' || x.jenis === 'teks') v = v.toUpperCase(); if (v !== (x.v || '')) { isian[x.k] = v; ada++; } });
    if (!ada) { lembar = null; lapis(); return; }
    lembar.nilai = isian; // isian tetap ada kalau simpan gagal (layar digambar ulang)
    kirim = true; lapis(); var l = U.unit.l;
    panggil('pusatKatalogSimpan', [{ lambung: l, isian: isian, cid: lembar.cid || (lembar.cid = cid()) }], 45000).then(function (h) {
      kirim = false;
      if (!h || !h.ok) { roti((h && h.pesan) || 'Belum tersimpan.'); lapis(); return; }
      roti(h.pesan + (h.dilewati && h.dilewati.length ? ' Dilewati: ' + h.dilewati.join(', ') : '')); getar(); lembar = null; D = null; muatUnit(l); muat(false);
    }).catch(function (e) { kirim = false; roti((e && e.message) || 'Sinyal putus. Coba lagi.'); lapis(); });
  }

  /* ---------- penampil foto / dokumen ---------- */
  function htmlLihat() {
    if (!lihat || !U) return '';
    var f = U.foto.filter(function (x) { return x.id === lihat; })[0]; if (!f) return '';
    var src = FOTO[f.fileId], pdf = f.mime === 'application/pdf';
    var bisaSampul = U.bolehUbah && f.sumber === 'katalog' && !f.sampul && JENIS_DOK.indexOf(f.jenis) < 0 && !pdf;
    return '<div class="ktlLihat"><div class="ats"><button type="button" class="w3-bulat" data-l="tutupLihat" aria-label="Tutup">' + W.ikon('kiri') + '</button><b>' + esc(f.label) + ' · ' + esc(U.unit.l) + '</b></div>'
      + '<div class="tg">' + (src ? (pdf ? '<iframe src="' + src + '" title="Dokumen"></iframe>' : '<img src="' + src + '" alt="' + esc(f.label) + '">') : '<span><span class="putar"></span> Memuat...</span>') + '</div>'
      + '<div class="ket">' + esc([f.waktu, f.oleh ? 'oleh ' + f.oleh : '', f.ket].filter(Boolean).join(' · ')) + '</div>'
      + (U.bolehUbah && (bisaSampul || f.bisaHapus) ? '<div class="bwh">' + (bisaSampul ? '<button type="button" data-l="sampul:' + esc(f.id) + '">' + W.ikon('bintang') + 'Jadikan sampul</button>' : '')
        + (f.bisaHapus && adminK() ? '<button type="button" class="' + (hapusSiap === f.id ? 'mrh' : '') + '" data-l="hapus:' + esc(f.id) + '">' + (hapusSiap === f.id ? 'Ketuk lagi untuk hapus' : W.ikon('hapus') + 'Hapus') + '</button>' : '') + '</div>' : '') + '</div>';
  }
  function bukaLihat(id) {
    if (window.WHL_ZOOM) WHL_ZOOM.lupakan(); lihat = id; hapusSiap = ''; lapis();
    var f = U.foto.filter(function (x) { return x.id === id; })[0]; if (!f || FOTO[f.fileId]) return;
    panggil('pusatKatalogFoto', [U.unit.l, f.fileId], 60000).then(function (h) {
      if (h && h.ok) { FOTO[f.fileId] = 'data:' + h.mime + ';base64,' + h.b64; if (lihat === id) lapis(); } else { roti((h && h.pesan) || 'Foto tidak bisa dibuka.'); }
    }).catch(function () { roti('Sinyal putus. Coba lagi.'); });
  }
  function jadikanSampul(id) {
    var f = U.foto.filter(function (x) { return x.id === id; })[0], src = f && FOTO[f.fileId]; if (!src || kirim) return;
    kirim = true; var l = U.unit.l;
    kecilkan(src, 240, 0.6).then(function (mini) { return panggil('pusatKatalogSampul', [{ lambung: l, fotoId: id, mini: mini }], 45000); }).then(function (h) {
      kirim = false; roti((h && h.pesan) || 'Belum berhasil.'); if (h && h.ok) { lihat = null; D = null; muatUnit(l); muat(false); }
    }).catch(function (e) { kirim = false; roti((e && e.message) || 'Gagal.'); });
  }
  function hapusFoto(id) {
    if (hapusSiap !== id) { hapusSiap = id; lapis(); setTimeout(function () { if (hapusSiap === id) { hapusSiap = ''; if (lapisEl) lapis(); } }, 4000); return; }
    hapusSiap = ''; var l = U.unit.l;
    panggil('pusatKatalogHapusFoto', [l, id], 45000).then(function (h) { roti((h && h.pesan) || 'Belum terhapus.'); if (h && h.ok) { lihat = null; D = null; muatUnit(l); muat(false); } }).catch(function () { roti('Sinyal putus. Coba lagi.'); });
  }

  /* ---------- v3.31: FOTO 4 SISI (Depan/Belakang/Kiri/Kanan, slot per sisi; unggah lewat pusatKatalogUnggah jenis = sisi) ---------- */
  var SISI = [['DEPAN', 'Depan'], ['BELAKANG', 'Belakang'], ['KIRI', 'Kiri'], ['KANAN', 'Kanan']];
  function gayaV331() { /* gaya ikut pasangGaya (gaya A) */ }
  var SISI_MUAT = {}, SAMPUL_SUDAH = {};
  function muatSisi(fid) { if (!U || SISI_MUAT[fid]) return; SISI_MUAT[fid] = 1; var l = U.unit.l; panggil('pusatKatalogFoto', [l, fid], 45000).then(function (h) { if (h && h.ok) { FOTO[fid] = 'data:' + h.mime + ';base64,' + h.b64; if (lapisEl && U && U.unit.l === l && !lembar && layar === 'detail') lapis(); } }).catch(function () { SISI_MUAT[fid] = 0; }); }
  /** sampul otomatis (kontrak §Sampul otomatis): admin/pimpinan, sekali per unit, diam-diam */
  function sampulOtomatis() {
    if (!U || !U.bolehUbah || !U.sampulSaran || SAMPUL_SUDAH[U.unit.l]) return; var l = U.unit.l, id = U.sampulSaran; SAMPUL_SUDAH[l] = 1;
    var f = (U.foto || []).filter(function (x) { return x.id === id; })[0] || ((U.sisi || []).map(function (s) { return s.foto; }).filter(function (x) { return x && x.id === id; })[0]); if (!f || !f.fileId) return;
    (FOTO[f.fileId] ? Promise.resolve({ ok: true, src: FOTO[f.fileId] }) : panggil('pusatKatalogFoto', [l, f.fileId], 45000)).then(function (h) { if (!h || !h.ok) return; var src = h.src || ('data:' + h.mime + ';base64,' + h.b64); return kecilkan(src, 240, 0.6).then(function (mini) { return panggil('pusatKatalogSampul', [{ lambung: l, fotoId: id, mini: mini }], 45000).then(function (r) { if (r && r.ok && D) { D.unit.forEach(function (u) { if (u.l === l) { u.mini = mini0(r) || mini; u.perluSampul = false; } }); } }); }); }).catch(function () { /* abaikan */ });
  }
  function mini0(r) { return r && r.mini ? r.mini : ''; }
  function sisiHtml(fotoUnit, ub) {
    gayaV331();
    /* server katalog-lengkap-17nov (V525): U.sisi [{k, label, foto:{id, fileId, sumber, bisaHapus}|null}]; server lama: foto terbaru per jenis dari U.foto */
    var SV = U && Array.isArray(U.sisi) && U.sisi.length ? U.sisi : null;
    var ada = 0, h = SISI.map(function (s) {
      var f = null, sv = SV && SV.filter(function (x) { return x.k === s[0]; })[0];
      if (SV) { if (sv && sv.foto) f = { id: sv.foto.id, fileId: sv.foto.fileId, sumber: sv.foto.sumber, bisaHapus: !!sv.foto.bisaHapus }; }
      else f = fotoUnit.filter(function (x) { return x.jenis === s[0]; }).slice(-1)[0];
      if (f) { ada++; var src = FOTO[f.fileId]; if (!src && f.fileId && SV) muatSisi(f.fileId);
        return '<div class="ss ada"><button type="button" class="isi" data-l="lihat:' + esc(f.id) + '" data-fid="' + esc(f.fileId || '') + '">' + (src ? '<img src="' + src + '" alt="' + esc(s[1]) + '">' : '<span>Memuat…</span>') + '</button><span class="nm">' + esc((sv && sv.label) || s[1]) + (f.sumber === 'commissioning' ? ' · Commissioning' : '') + '</span>'
          + (ub ? '<button type="button" class="gt" data-l="unggah:' + s[0] + '" aria-label="Ganti foto ' + s[1] + '">' + W.ikon('foto') + '</button>' : '')
          + (ub && f.bisaHapus && adminK() && f.sumber !== 'commissioning' ? '<button type="button" class="gt hp' + (hapusSiap === f.id ? ' yakin' : '') + '" data-l="hapus:' + esc(f.id) + '" aria-label="Hapus foto ' + s[1] + '">' + (hapusSiap === f.id ? 'Yakin?' : W.ikon('hapus')) + '</button>' : '') + '</div>'; }
      var lb = esc((sv && sv.label) || s[1]);
      return ub ? '<button type="button" class="ss" data-l="unggah:' + s[0] + '">' + W.ikon('foto') + lb + '</button>' : '<div class="ss"><span>' + lb + '</span><small>belum ada</small></div>';
    }).join('');
    return '<div class="ktlH2">Foto 4 sisi <small>' + ada + ' dari 4</small></div><div class="ktlSisi">' + h + '</div>';
  }
  /* ---------- v3.31: EKSPOR daftar unit (yang sedang tersaring) ---------- */
  /* kontrak Upgrade\katalog-lengkap-17nov\pdf\KONTRAK-APP.md: pusatKatalogPdf(token, {lambung?|armada?, status?, foto?}), pusatKatalogRekap(token, {armada?, status?}) */
  var FN_PDF = 'pusatKatalogPdf', FN_REKAP = 'pusatKatalogRekap';
  function srvPunya(fn) { var X = API.Pusat; return !!(X.punya && X.dikenal && X.dikenal() && X.punya(fn)); }
  function bolehPdf() { return srvPunya(FN_PDF); }
  function eksporHtml() {
    if (!window.WHL_EKSPOR || !D) return ''; gayaV331();
    return '<div class="ktlEks"><button type="button" data-l="excel">' + W.ikon('unduh') + 'Excel</button>' + (bolehPdf() ? '<button type="button" data-l="pdf">PDF ringkas</button><button type="button" data-l="pdf4">PDF + foto</button>' : '') + '</div>';
  }
  function saringSrv() { var s = {}; if (F.armada !== 'SEMUA') s.armada = F.armada; if (F.na) s.status = 'NONAKTIF'; else if (!F.keluar) s.status = 'AKTIF'; return s; } /* unit-nonaktif-23nov */
  function dokTeks(s) { return s === 'habis' ? 'Ada yang habis' : s === 'segera' ? 'Segera habis' : s === 'kosong' ? 'Belum diisi' : 'Aman'; }
  function excel() {
    if (!window.WHL_EKSPOR) return;
    if (srvPunya(FN_REKAP)) { window.WHL_EKSPOR.excelServer(panggil(FN_REKAP, [saringSrv()], 120000), 'Katalog Unit WHL - ' + window.WHL_EKSPOR.tgl(), roti, 'Katalog unit'); return; } /* lengkap: rangka, mesin, warna, STNK/pajak/KIR, foto 4 sisi */
    if (!D) return;
    var L = D.unit.filter(cocok);
    var rows = L.map(function (u) { return [u.l, namaArmada(u.a), u.st || '', u.nopol || '', u.merk || '', u.tipe || '', u.tahun || '', (u.driver || []).join(', '), dokTeks(u.dokBuruk), Math.round(100 * (u.lengkap || 0) / (u.dari || 10)), u.lama || '']; });
    var saring = [F.armada !== 'SEMUA' ? namaArmada(F.armada) : 'Semua armada', F.merk || '', F.dok === 'habis' ? 'dokumen habis' : F.dok === 'segera' ? 'segera habis' : '', F.na ? 'unit nonaktif' : F.keluar ? 'termasuk unit keluar' : 'unit aktif', F.cari ? 'cari "' + F.cari + '"' : ''].filter(Boolean).join(' · ');
    window.WHL_EKSPOR.excel('Katalog Unit WHL - ' + window.WHL_EKSPOR.tgl(), [
      ['Unit', [['Lambung', 'Armada', 'Status', 'Nopol', 'Merk', 'Tipe', 'Tahun', 'Driver tetap', 'Dokumen', 'Kelengkapan data (%)', 'Lambung lama']].concat(rows)],
      ['Ringkas', [['Katalog unit WHL', ''], ['Saringan', saring], ['Jumlah unit', L.length], ['Dibuat', new Date().toLocaleString('id-ID')]]]
    ], roti);
  }
  function pdf(jenis) {
    if (!window.WHL_EKSPOR) return;
    if (jenis === '4sisi') return pdf4(); /* katalog-pdf-foto-24nov */
    var s = jenis === 'unit' && U ? { lambung: U.unit.l } : saringSrv(); if (jenis !== 'unit') { s.foto = 'sampul'; var dk = daftarKunci(); if (dk) s.daftar = dk; } /* katalog-pdf-foto-24nov: saringan merk/cari ikut */
    window.WHL_EKSPOR.pdf(panggil(FN_PDF, [s], 120000), 'Katalog Unit WHL' + (s.lambung ? ' - ' + s.lambung : ''), roti);
  }
  /* katalog-pdf-foto-24nov MULAI (Pak Fanza 24 Nov: "PDF + foto" di iPhone cuma "Menyiapkan PDF…" lalu tidak jadi).
   * Dulu: 1 panggilan untuk SEMUA unit (saringan merk tidak terkirim) + foto asli -> lewat batas 2 menit, pesan hilang.
   * Sekarang bertahap: (1) tiap unit: server memperkecil foto 4 sisi (800 px, > 20 unit 600 px) & menyimpannya, progres "Foto unit 5/13…";
   * (2) PDF disusun dari foto kecil itu; (3) dibuka lewat WHL_BERKAS (iPhone: lembar pratinjau + Bagikan / Simpan). Gagal = pesan jelas. */
  var P4 = { jalan: false, teks: '' }, PDF4_MAKS = 40, PDF4_KECIL = 20, PDF4_PARALEL = 2;
  function daftarKunci() { if (!D || !Array.isArray(D.unit)) return null; var L = D.unit.filter(cocok); return L.length && L.length < D.unit.length ? L.map(function (u) { return String(u.k || u.l); }) : null; }
  function pdf4() {
    if (P4.jalan) { roti('PDF + foto masih disiapkan… ' + P4.teks); return; }
    var L = D && Array.isArray(D.unit) ? D.unit.filter(cocok) : [];
    if (!L.length) { roti('Tidak ada unit yang cocok dengan saringan.'); return; }
    if (L.length > PDF4_MAKS) { roti('PDF + foto maksimal ' + PDF4_MAKS + ' unit (sekarang ' + L.length + '). Saring dulu per merk / armada, atau pakai PDF ringkas.'); return; }
    var px = L.length > PDF4_KECIL ? 600 : 800, kk = L.map(function (u) { return String(u.k || u.l); }), i = 0, selesai = 0, unitGagal = 0, fotoGagal = 0, lama = false;
    P4.jalan = true;
    var kabar = function () { P4.teks = 'Foto unit ' + selesai + '/' + kk.length + '…'; roti('Menyiapkan ' + P4.teks); };
    var satu = function (k, ke) {
      return panggil(FN_PDF, [{ siap: k, armada: '-', px: px }], 60000).then(function (h) {
        if (h && h.siap === true) { if (h.ok === false) unitGagal++; else fotoGagal += Number(h.gagal) || 0; return; }
        lama = true; /* server lama tidak kenal tahap siap -> {ok:false} "tidak ada unit" (armada '-') */
      }, function () { if (!ke) return satu(k, 1); unitGagal++; }); /* sinyal putus: ulang 1x */
    };
    var kerja = function () { if (lama || i >= kk.length) return Promise.resolve(); var k = kk[i++]; return satu(k, 0).then(function () { selesai++; kabar(); return kerja(); }); };
    var akhir = function (t) { P4.jalan = false; P4.teks = ''; if (t) roti(t); };
    kabar();
    var pekerja = []; for (var p = 0; p < PDF4_PARALEL; p++) pekerja.push(kerja());
    return Promise.all(pekerja).then(function () {
      if (lama) { akhir('PDF + foto butuh server terbaru (belum dipasang). Sementara: buka unitnya lalu "PDF unit ini".'); return; }
      P4.teks = 'menyusun PDF ' + kk.length + ' unit…'; roti('Menyusun PDF ' + kk.length + ' unit (foto ikut)…');
      var s = saringSrv(); s.foto = '4sisi'; s.daftar = kk; s.px = px;
      return panggil(FN_PDF, [s], 170000).then(function (h) {
        if (!h || h.ok === false || !h.b64) { akhir('PDF + foto gagal: ' + ((h && h.pesan) || 'server tidak mengirim PDF.')); return; }
        var ket = (h.jumlah || kk.length) + ' unit, ' + (h.fotoTertanam || 0) + ' foto', kurang = (Number(h.fotoDilewati) || 0) + (Number(h.fotoWaktu) || 0) + fotoGagal;
        return window.WHL_EKSPOR.buka(h.nama || ('Katalog Unit WHL - ' + window.WHL_EKSPOR.tgl() + '.pdf'), h.b64, 'application/pdf', roti).then(function () {
          akhir('PDF siap: ' + ket + (kurang ? ' (' + kurang + ' foto tidak bisa dimuat)' : '') + (unitGagal ? ', ' + unitGagal + ' unit fotonya gagal disiapkan' : '') + '.');
        });
      }, function (e) { akhir('PDF + foto gagal: ' + String((e && e.message) || 'sinyal putus') + ' Coba lagi (foto yang sudah siap disimpan 1 jam).'); });
    }).catch(function (e) { akhir('PDF + foto gagal: ' + String((e && e.message) || e)); });
  }
  /* katalog-pdf-foto-24nov SELESAI */

  /* ---------- v3.31 EDIT SEMUA (kontrak Upgrade\katalog-lengkap-17nov\edit-semua\KONTRAK-APP.md, V526): diubah per kolom, riwayat, Kembalikan (admin) ---------- */
  var RW = { buka: false, semua: null, yakin: '' };
  function tglJam(w) { var m = String(w || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); return m ? (+m[3]) + ' ' + NB[+m[2] - 1] + ' ' + m[4] + '.' + m[5] : esc(w || ''); }
  function diubahHtml(k) { var d = U && U.diubah && U.diubah[k]; if (!d) return ''; return '<small class="ktlUbah">diubah oleh ' + esc(d.oleh || '-') + (d.waktu ? ' · ' + tglJam(d.waktu) : '') + (d.sebelumnya ? ' · sebelumnya ' + esc(d.sebelumnya) : '') + '</small>'; }
  function riwayatHtml() {
    var L = (RW.semua && U && RW.semua.l === U.unit.l ? RW.semua.d : (U && U.riwayat)) || []; if (!U || !Array.isArray(U.riwayat)) return '';
    var adm = U.bolehAdmin === true;
    return '<div class="ktlH2"><button type="button" class="lipat' + (RW.buka ? ' buka' : '') + '" data-l="riwayat" aria-expanded="' + !!RW.buka + '">Riwayat perubahan' + W.ikon('bawah') + '</button><small>' + L.length + '</small></div>'
      + (!RW.buka ? '' : '<div class="kartu">' + (L.length ? L.map(function (r) {
        var bisa = adm && r.bisaKembali;
        return '<div class="ktlRow" style="align-items:flex-start"><span>' + esc(r.label || r.kolom || r.aksi || '') + '<small style="display:block">' + tglJam(r.waktu) + ' · ' + esc(r.oleh || '-') + '</small></span><b>' + esc(r.baru != null && r.baru !== '' ? r.baru : r.aksi || '') + (r.lamaTampil || r.lama ? '<small>sebelumnya ' + esc(r.lamaTampil || r.lama) + '</small>' : '')
          + (bisa ? '<button type="button" class="isi' + (RW.yakin === String(r.id) ? ' mrh' : '') + '" data-l="kembali:' + esc(r.id) + '">' + (RW.yakin === String(r.id) ? 'Kembalikan ' + esc(r.label || '') + ' ke ' + esc(r.lamaTampil || r.lama || '(kosong)') + '?' : 'Kembalikan') + '</button>' : '') + '</b></div>';
      }).join('') : '<div class="ktlRow"><span>Belum ada perubahan</span></div>') + (!RW.semua && srvPunya('pusatKatalogRiwayat') ? '<button type="button" class="ktlBtn2" style="width:100%;margin-top:8px" data-l="riwayatSemua">Lihat semua</button>' : '') + '</div>');
  }
  function riwayatSemua() {
    if (!U) return; var l = U.unit.l;
    panggil('pusatKatalogRiwayat', [l], 45000).then(function (h) { if (h && h.ok && U && U.unit.l === l) { RW.semua = { l: l, d: h.riwayat || [] }; if (h.bolehAdmin != null) U.bolehAdmin = h.bolehAdmin; lapis(); } else roti((h && h.pesan) || 'Riwayat belum bisa dimuat.'); }).catch(function () { roti('Sinyal putus. Coba lagi.'); });
  }
  function kembalikan(id) {
    if (!U || kirim) return;
    if (RW.yakin !== String(id)) { RW.yakin = String(id); lapis(); setTimeout(function () { if (RW.yakin === String(id)) { RW.yakin = ''; if (lapisEl) lapis(); } }, 5000); return; }
    var l = U.unit.l; RW.yakin = ''; kirim = true; lapis();
    panggil('pusatKatalogKembalikan', [l, id], 45000).then(function (h) { kirim = false; roti((h && h.pesan) || 'Belum berhasil.'); RW.semua = null; muatUnit(l); if (h && h.ok) muat(false); }).catch(function () { kirim = false; roti('Sinyal putus. Coba lagi.'); lapis(); });
  }

  /* ---------- unit-nonaktif-23nov (Pak Fanza): NONAKTIFKAN UNIT (soft delete) — khusus Fanza/Reza/Rike (server: bolehNonaktif) ---------- */
  function bolehNa() { return !!(U && U.bolehNonaktif === true && srvPunya('pusatUnaNonaktif')); }
  function gayaNa() { /* gaya ikut pasangGaya (gaya A) */ }
  function chipNa() {
    if (!D) return [];
    var n = D.unit.filter(function (u) { return u.st === 'NONAKTIF'; }).length; if (!n && !D.bolehNonaktif) return [];
    return [{ t: 'Nonaktif', n: n || '0', on: F.na, attr: 'data-l="naFilter"' }];
  }
  function naHtml() {
    if (!U || !U.unit || U.unit.st !== 'NONAKTIF') return ''; gayaNa();
    var a = U.na || {}, dr = a.driver || [];
    return '<div class="ktlNa"><b>Unit nonaktif</b><span>' + esc(a.alasan || 'Nonaktif') + (a.catatan ? ' · ' + esc(a.catatan) : '') + '</span>'
      + '<small>sejak ' + esc(tglID(a.tgl || '')) + (a.oleh ? ' · oleh ' + esc(a.oleh) : '') + '</small>'
      + (dr.length ? '<small>Driver tetap yang dilepas: ' + esc(dr.join(', ')) + '</small>' : '')
      + '<small>Unit tidak muncul di daftar & pilihan unit mana pun. Riwayat lama tetap utuh.</small></div>';
  }
  function naAksiHtml() {
    if (!bolehNa()) return ''; gayaNa();
    return U.unit.st === 'NONAKTIF'
      ? '<div class="ktlNaAksi"><button type="button" class="w3-utama" data-l="akBuka">Aktifkan lagi</button></div>'
      : '<div class="ktlNaAksi"><button type="button" class="ktlBtn2 ktlBtnNa" data-l="naBuka">Nonaktifkan unit (dijual / tidak dipakai)</button></div>';
  }
  function naLembarHtml() {
    var u = U.unit, yk = !!lembar.yakin;
    var tombol = function (aksi, teks, teksYakin) { return '<div class="dua"><button type="button" class="ktlBtn2" data-l="tutupLembar">Batal</button><button type="button" class="ktlBtn2 ' + (yk ? 'ktlBtnMerah' : 'ktlBtnNa') + '" data-l="' + aksi + '"' + (kirim || (aksi === 'naKirim' && !lembar.alasan) ? ' disabled' : '') + '>' + (kirim ? 'Menyimpan…' : yk ? teksYakin : teks) + '</button></div>'; };
    if (lembar.jenis === 'na') {
      var dr = U.driver || [], al = lembar.alasan || '';
      return '<div class="ktlLmb" data-l="tutupLembar"><div class="in" data-l="x"><h3>Nonaktifkan ' + esc(u.l) + '?</h3>'
        + '<div class="kc">Unit hilang dari semua daftar & pilihan unit (P2H, Pos Kontrol, Ban, GASPOL, Input DO, GPS, briefing, laporan). Riwayat lama (ritase, tiket, laporan) tetap utuh. Bisa diaktifkan lagi kapan saja.</div>'
        + '<label>Alasan</label>' + W.chip([['DIJUAL', 'Dijual'], ['TIDAK DIPAKAI', 'Tidak dipakai'], ['LAINNYA', 'Lainnya']].map(function (x) { return { t: x[1], on: al === x[0], attr: 'data-l="naAlasan:' + x[0] + '"' }; }))
        + '<label for="ktlNaCat">Catatan' + (al === 'LAINNYA' ? ' (wajib)' : ' (boleh kosong)') + '</label><textarea id="ktlNaCat" class="isian" rows="2" maxlength="200" placeholder="mis. dijual ke …, tanggal serah terima">' + esc(lembar.catatan || '') + '</textarea>'
        + '<div class="ktlNaDr">' + (dr.length ? 'Driver tetap yang dilepas dari unit ini: <b>' + esc(dr.map(function (d) { return d.n; }).join(', ')) + '</b><br><small>Driver TIDAK dinonaktifkan, cuma lambung utamanya dikosongkan.</small>' : 'Unit ini tidak punya driver tetap.') + '</div>'
        + tombol('naKirim', 'Nonaktifkan', 'Ketuk lagi: Ya, nonaktifkan ' + esc(u.l)) + '</div></div>';
    }
    var dl = (U.na && U.na.driver) || [];
    return '<div class="ktlLmb" data-l="tutupLembar"><div class="in" data-l="x"><h3>Aktifkan lagi ' + esc(u.l) + '?</h3><div class="kc">Unit muncul lagi di semua daftar & pilihan unit.</div>'
      + (dl.length ? '<label class="cent"><input type="checkbox" id="ktlAkDr"' + (lembar.drv !== false ? ' checked' : '') + '> Kembalikan driver tetap: ' + esc(dl.join(', ')) + '</label><div class="kc" style="margin-top:6px">Hanya kalau driver itu belum pegang unit lain.</div>' : '')
      + tombol('akKirim', 'Aktifkan lagi', 'Ketuk lagi: Ya, aktifkan ' + esc(u.l)) + '</div></div>';
  }
  function naSimpanKetik() { if (!lembar || !lapisEl) return; var t = lapisEl.querySelector('#ktlNaCat'), c = lapisEl.querySelector('#ktlAkDr'); if (t) lembar.catatan = t.value; if (c) lembar.drv = c.checked; }
  function naKirim(jenis) {
    naSimpanKetik(); if (!lembar || kirim || !U || !bolehNa()) return;
    if (jenis === 'na') {
      if (!lembar.alasan) { roti('Pilih alasan dulu.'); return; }
      if (lembar.alasan === 'LAINNYA' && !String(lembar.catatan || '').trim()) { roti('Alasan Lainnya: tulis catatannya dulu.'); return; }
    }
    if (!lembar.yakin) { var lb0 = lembar; lb0.yakin = true; lapis(); setTimeout(function () { if (lembar === lb0 && lb0.yakin && !kirim) { naSimpanKetik(); lb0.yakin = false; if (lapisEl) lapis(); } }, 5000); return; } /* pola ketuk 2x (tanpa confirm) */
    kirim = true; lapis(); var l = U.unit.l; if (!lembar.cid) lembar.cid = cid();
    var fn = jenis === 'na' ? 'pusatUnaNonaktif' : 'pusatUnaAktifkan';
    var arg = jenis === 'na' ? { lambung: l, alasan: lembar.alasan, catatan: String(lembar.catatan || '').trim().slice(0, 200), cid: lembar.cid } : { lambung: l, kembalikanDriver: lembar.drv !== false, cid: lembar.cid };
    panggil(fn, [arg], 60000).then(function (h) {
      kirim = false;
      if (!h || !h.ok) { if (lembar) lembar.yakin = false; roti((h && h.pesan) || 'Belum berhasil.'); lapis(); return; }
      lembar = null; roti(h.pesan || 'Tersimpan.'); getar(); D = null; muatUnit(l); muat(false);
    }).catch(function (e) { kirim = false; if (lembar) lembar.yakin = false; roti(((e && e.message) || 'Sinyal putus') + '. Ketuk lagi (tidak akan dobel).'); lapis(); });
  }

  /* ---------- klik ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-l]'); if (!b || !lapisEl || !lapisEl.contains(b)) return;
    var n = b.getAttribute('data-l');
    if (n === 'x') return;
    if (n === 'kembali') { kembali(); return; }
    if (n.indexOf('bag:') === 0) { getar(); keTabu(Number(n.slice(4))); return; }
    if (n === 'ulangUnit') { if (UL) muatUnit(UL); return; }
    if (n === 'segar') { if (layar === 'detail' && U) muatUnit(U.unit.l); else if (!memuat) muat(true); return; }
    if (n.indexOf('armada:') === 0) { var A = ['SEMUA', 'TRINTIN', 'TRONTON'], ar = n.slice(7), da = A.indexOf(ar) - A.indexOf(F.armada); if (!da) return; W.pindahTab(lapisEl, function () { F.armada = ar; lapis(); }, da); getar(); return; }
    if (n.indexOf('merk:') === 0) { F.merk = n.slice(5); if (!F.merk) F.dok = ''; lapis(); return; }
    if (n.indexOf('dok:') === 0) { F.dok = n.slice(4); lapis(); return; }
    if (n === 'keluar') { F.keluar = !F.keluar; if (F.keluar) F.na = false; lapis(); return; }
    if (n.indexOf('unit:') === 0) { bukaUnit(n.slice(5)); return; }
    if (n.indexOf('lihat:') === 0) { bukaLihat(n.slice(6)); return; }
    if (n === 'tutupLihat') { lihat = null; hapusSiap = ''; lapis(); return; }
    if (n.indexOf('sampul:') === 0) { jadikanSampul(n.slice(7)); return; }
    if (n.indexOf('hapus:') === 0) { hapusFoto(n.slice(6)); return; }
    if (n === 'riwayat') { RW.buka = !RW.buka; lapis(); return; }
    if (n === 'riwayatSemua') { riwayatSemua(); return; }
    if (n.indexOf('kembali:') === 0) { kembalikan(n.slice(8)); return; }
    if (n === 'isi') { if (U && U.bolehUbah) { lembar = { jenis: 'isi' }; lapis(); } return; }
    if (n.indexOf('unggah:') === 0) { if (U && U.bolehUbah) { lembar = { jenis: 'foto', pilih: n.slice(7) }; lapis(); } return; }
    if (n.indexOf('jenis:') === 0) { simpanKet(); lembar.pilih = n.slice(6); if (lembar.mime === 'application/pdf' && JENIS_DOK.indexOf(lembar.pilih) < 0) { lembar.b64 = ''; lembar.pratinjau = ''; } lapis(); return; }
    if (n === 'tutupLembar') { if (b.classList.contains('ktlLmb') && ev.target !== b) return; if (!kirim) { lembar = null; lapis(); } return; }
    if (n === 'kirimFoto') { kirimFoto(); return; }
    if (n === 'excel') { excel(); return; }
    if (n === 'pdf') { pdf(); return; }
    if (n === 'pdf4') { pdf('4sisi'); return; }
    if (n === 'pdfUnit') { pdf('unit'); return; }
    if (n === 'simpan') { simpanIsian(); return; }
    if (n === 'naFilter') { F.na = !F.na; if (F.na) F.keluar = false; lapis(); getar(); return; } /* unit-nonaktif-23nov */
    if (n === 'naBuka') { if (bolehNa()) { lembar = { jenis: 'na', alasan: '' }; lapis(); } return; }
    if (n === 'akBuka') { if (bolehNa()) { lembar = { jenis: 'ak', drv: true }; lapis(); } return; }
    if (n.indexOf('naAlasan:') === 0) { if (lembar) { naSimpanKetik(); lembar.alasan = n.slice(9); lembar.yakin = false; lapis(); } return; }
    if (n === 'naKirim') { naKirim('na'); return; }
    if (n === 'akKirim') { naKirim('ak'); return; }
  }
  /* tombol Back HP: penampil -> lembar -> detail -> daftar -> tutup */
  function kembali() {
    if (!lapisEl) return false;
    if (lihat) { lihat = null; hapusSiap = ''; lapis(); return true; }
    if (lembar) { if (!kirim) { lembar = null; lapis(); } return true; }
    if (layar === 'detail') { layar = 'daftar'; U = null; lapis(); if (!D) muat(false); return true; }
    tutup(); return true;
  }
  function buka(ctx) {
    CTX = ctx || CTX;
    if (!boleh()) { roti('Katalog unit khusus pimpinan, admin, dan pengawas.'); return; }
    layar = 'daftar'; lembar = null; lihat = null; lapis();
    if (!D) muat(false);
  }
  function lupakan() { D = null; U = null; FOTO = {}; galat = ''; F = { cari: '', armada: 'SEMUA', merk: '', dok: '', keluar: false }; if (lapisEl) tutup(); }
  window.WHL_KATALOG = { boleh: boleh, buka: buka, kembali: kembali, lupakan: lupakan, _uji: { setData: function (d) { D = d; }, bukaUnit: bukaUnit, F: F } };
})();
