/* WHL App — KELOLA USER (app-kelola-user-24nov, Vanesa 24 Nov 2026; permintaan Pak Fanza "pimpinan bisa kelola user").
 * Menu khusus pengelola akun (server KU_PENGELOLA = Pak Fanza WHL-01001, Reza WHL-01003, Rike WHL-01010). Layar ini cuma tampilan:
 * SEMUA hak dicek ulang di server DASHBOARD KelolaUser.gs lewat api pusat: pusatKelolaUser [token, aksi, data].
 *   daftar · ubah (peran/divisi/izin Nota bengkel) · buatAkun (orang dari data karyawan yang belum punya akun) · resetPin (sistem / sendiri)
 *   · nonaktif (alasan wajib, tanpa hapus permanen) · aktifkan · riwayat (log siapa-kapan-apa).
 * Konfirmasi pakai lembar sendiri di halaman (bukan alert/confirm bawaan). PIN lama tidak pernah tampil; PIN buatan sistem tampil sekali.
 * Data orang lain cuma di memori selama layar terbuka; dibuang lewat lupakan() saat Keluar / ganti akun.
 */
/* gaya-a-d2-karyawan-15des (Sekar): semua layar memakai WHL_3D. Server, hak, dan konfirmasi tidak berubah. */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, LAYAR = '', DALAM = 0, DARI = null, MODAL_TAMPIL = null, TINGKAT = { daftar: 0, detail: 1, tambah: 1, riwayat: 1, buat: 2 };
  var CTX = null, lapisEl = null, layar = 'daftar', D = null, galat = '', memuat = false, urutan = 0, sibukAksi = false;
  var F = { cari: '', status: 'SEMUA', jenis: 'SEMUA', peran: '', divisi: '' };
  var U = null, FORM = null, MODAL = null, LOG = null, LOG_SAYA = null, TCARI = '';
  var IZIN = ['WHL01001', 'WHL01003', 'WHL01010']; /* Fanza, Reza, Rike (revisi 24 Nov); server KU_PENGELOLA yang menentukan */
  var STATUS = { aktif: ['Aktif', 'hijau'], belum: ['Belum punya PIN', ''], nonaktif: ['Nonaktif', 'merah'] };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi(); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function panggil(aksi, data, ms) { var S = sesi(); return API.Pusat.panggil('pusatKelolaUser', [S && S.tokenPusat, aksi, data || {}], ms || 45000); }
  function namaPeran(k) { var p = D && (D.peran || []).filter(function (x) { return x.k === k; })[0]; return p ? p.n : k; }

  /* ---------- hak (tampilan saja; server tetap menolak orang lain) ---------- */
  function boleh(S) {
    S = S || sesi(); var u = S && S.user, X = API && API.Pusat;
    var k = function (x) { return String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    return !!(u && u.peran !== 'driver' && [S.idProfil, S.idKetik, u.nrp, u.id].some(function (x) { return x && IZIN.indexOf(k(x)) >= 0; }) && X && X.punya && X.punya('pusatKelolaUser'));
  }

  /* ---------- gaya (ikut variabel tema app) ---------- */
  function pasangGaya() {
    if (document.getElementById('kuGaya')) return;
    var st = document.createElement('style'); st.id = 'kuGaya';
    st.textContent = [
      '.kuLapis .ksnKp .sp{flex:1}.kuLapis .ksnKp .kb.segar.putar{animation:kuPutar 1s linear infinite}@keyframes kuPutar{to{transform:rotate(360deg)}}',
      '.kuRk{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px}.kuRk button{background:var(--panel);border:1px solid var(--garis);border-radius:14px;padding:8px 4px;text-align:center;color:var(--teks);min-height:58px;box-shadow:var(--bayang)}',
      '.kuRk b{display:block;font-size:20px;font-weight:900;line-height:1.1}.kuRk small{display:block;font-size:11px;font-weight:700;color:var(--redup);margin-top:2px;line-height:1.2}.kuRk button.on{border-color:var(--utama);box-shadow:0 0 0 2px var(--utama) inset}',
      '.kuBaru{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;border-radius:14px;margin:0 0 10px;font-size:15.5px;font-weight:800}',
      '.kuCari input,.kuF select,.kuF textarea,.kuF input{width:100%;box-sizing:border-box;font-size:16px;min-height:46px;padding:11px 14px;border-radius:14px}',
      '.kuCari{margin:2px 0 8px}.kuSeg{display:flex;gap:4px;background:var(--panel2);border-radius:999px;padding:3px;margin-bottom:8px}',
      '.kuSeg button{flex:1;font-size:13px;font-weight:800;padding:8px 6px;border-radius:999px;color:var(--redup);min-height:38px}.kuSeg button.on{background:var(--panel);color:var(--teks);box-shadow:var(--bayang)}',
      '.kuSaring{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}.kuSaring select{width:100%;min-height:44px;font-size:15px;border-radius:12px;padding:8px 10px}',
      '.kuJml{font-size:12.5px;color:var(--redup);margin:0 2px 8px}',
      '.kuBrs{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:10px 12px;margin-bottom:8px;color:var(--teks);box-shadow:var(--bayang);min-height:64px}',
      '.kuAv{width:42px;height:42px;border-radius:13px;flex:none;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px;background:var(--panel2);color:var(--redup)}.kuAv.drv{background:rgba(124,58,237,.14);color:#7c3aed}',
      '.kuBrs .tx{flex:1;min-width:0}.kuBrs .nm{font-size:15px;font-weight:900;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.kuBrs .sb{font-size:12px;color:var(--redup);font-weight:700;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.kuChips{display:flex;gap:4px;flex-wrap:wrap;margin-top:5px}.kuC{font-size:11px;font-weight:800;padding:3px 8px;border-radius:999px;background:var(--panel2);color:var(--redup);white-space:nowrap}',
      '.kuC.ok{background:#1fae69;color:#fff}.kuC.blm{background:#f59e0b;color:#1a1a1a}.kuC.mati{background:#dc4c4c;color:#fff}.kuC.pr{background:rgba(21,101,192,.14);color:var(--utama)}.kuC.ung{background:rgba(124,58,237,.14);color:#7c3aed}',
      '.kuKosong{text-align:center;color:var(--redup);padding:30px 12px;font-size:14px;line-height:1.5}',
      '.kuKotak{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:12px 14px;margin-bottom:10px;box-shadow:var(--bayang)}',
      '.kuAtas{display:flex;gap:12px;align-items:center}.kuAtas .kuAv{width:58px;height:58px;font-size:20px;border-radius:17px}.kuAtas h1{font-size:19px;font-weight:900;margin:0;line-height:1.2}.kuAtas .sb{font-size:13px;color:var(--redup);font-weight:700;margin-top:3px}',
      '.kuRow{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--garis);font-size:14px}.kuRow:first-child{border-top:0}.kuRow span{color:var(--redup)}.kuRow b{text-align:right;word-break:break-word}',
      '.kuH2{font-size:12px;text-transform:uppercase;letter-spacing:1.3px;color:var(--redup);margin:16px 4px 8px;font-weight:700}',
      '.kuF label{display:block;font-size:13px;font-weight:800;margin:10px 0 5px}.kuF .ket{font-size:12px;color:var(--redup);margin-top:4px;line-height:1.45}',
      '.kuTgl{display:flex;align-items:center;gap:10px;min-height:48px;font-size:14.5px;font-weight:700}.kuTgl input{width:24px;height:24px;min-height:0;flex:none}',
      '.kuAksi{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}.kuAksi button{min-height:48px;border-radius:14px;font-size:14px;font-weight:800;border:1px solid var(--garis);background:var(--panel);color:var(--teks)}',
      '.kuAksi button.bahaya{color:#dc4c4c;border-color:rgba(220,76,76,.45)}.kuAksi button.hijau{color:var(--tHijau);border-color:rgba(31,174,105,.45)}.kuAksi button[disabled]{opacity:.45}',
      '.kuInfo{font-size:12.5px;line-height:1.5;border-radius:14px;padding:10px 12px;margin-bottom:10px;background:rgba(21,101,192,.09);border:1px solid rgba(21,101,192,.25)}.kuInfo.kng{background:rgba(245,158,11,.11);border-color:rgba(245,158,11,.4)}.kuInfo.mrh{background:rgba(220,76,76,.09);border-color:rgba(220,76,76,.35)}',
      '.kuPilih{display:block;width:100%;text-align:left;border:1px solid var(--garis);background:var(--panel);border-radius:14px;padding:11px 12px;margin-bottom:8px;color:var(--teks);min-height:56px}.kuPilih.on{border-color:var(--utama);box-shadow:0 0 0 2px var(--utama) inset}.kuPilih b{display:block;font-size:14.5px}.kuPilih small{display:block;font-size:12px;color:var(--redup);margin-top:2px;line-height:1.4}',
      '.kuLog{font-size:13px;padding:9px 0;border-top:1px solid var(--garis);line-height:1.45}.kuLog:first-child{border-top:0}.kuLog small{display:block;color:var(--redup);font-weight:700;font-size:11.5px}',
      '.kuModal{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center}.kuModal .kt{background:var(--bg);width:100%;max-width:560px;border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.3);max-height:88%;overflow-y:auto}',
      '.kuModal h3{margin:0 0 8px;font-size:18px;font-weight:900}.kuModal p{margin:0 0 10px;font-size:14px;line-height:1.5}.kuModal .tb{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.kuModal .tb button{min-height:50px;border-radius:14px;font-size:15px;font-weight:800}',
      '.kuModal .tb .batal{background:var(--panel2);color:var(--teks)}.kuModal .tb .ya{background:var(--utama);color:#fff}.kuModal .tb .ya.bahaya{background:#dc4c4c}',
      '.kuPin{font-size:44px;font-weight:900;letter-spacing:14px;text-align:center;padding:14px 0 10px;font-variant-numeric:tabular-nums}',
      '@media (min-width:1000px), (min-width:768px) and (min-height:600px){.kuModal{align-items:center}.kuModal .kt{border-radius:22px}}' /* app-lemot-2des (Bugi #11) */,
      /* gaya-a-d2-karyawan-15des */ '.kuLapis.w3-layar{--panel:var(--w3-kr);--panel2:var(--w3-bg);--teks:var(--w3-tk);--redup:var(--w3-rd);--samar:var(--w3-rd);--garis:var(--w3-gr);--utama:var(--w3-tt);--bg:var(--w3-bg);--bayang:var(--w3-timbul)}.kuLapis.w3-layar .isian{border:1.5px solid var(--w3-tp);border-radius:16px;background:var(--w3-kr);color:var(--w3-tk);min-height:52px;padding:12px 15px;font-size:16px;font-weight:600;font-family:inherit;box-shadow:0 2px 3px rgba(10,30,70,.1) inset;box-sizing:border-box;max-width:100%}.kuLapis.w3-layar .isian:focus{outline:3px solid var(--w3-tt);outline-offset:1px}.kuLapis.w3-layar .tUtama{display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;padding:8px 16px;border-radius:18px;font-weight:800;font-size:15.5px;text-align:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.kuLapis.w3-layar .tUtama:active{transform:translateY(3px)}.kuLapis.w3-layar .tUtama:disabled{opacity:.6}.kuLapis.w3-layar .tKecil{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 14px;border-radius:14px;font-weight:800;font-size:13.5px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kuLapis.w3-layar .tKecil:active{transform:translateY(2px)}.kuLapis.w3-layar .kartu{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:16px 18px;margin:0 0 14px;display:block}.kuLapis.w3-layar .segar.putar .w3-ik{animation:kuPutar 1s linear infinite}.kuLapis.w3-layar .kuCari{position:relative;margin:0 0 12px}.kuLapis.w3-layar .kuCari>.w3-ik{position:absolute;left:15px;top:15px;color:var(--w3-rd);pointer-events:none}.kuLapis.w3-layar .kuCari input{min-height:52px;padding-left:46px;border-radius:18px}.kuLapis.w3-layar .kuSaring{gap:10px;margin-bottom:12px}.kuLapis.w3-layar .kuSaring select{min-height:50px;border-radius:16px;padding:8px 12px;font-size:14.5px}.kuLapis.w3-layar .kuJml{font-size:13px;margin:0 4px 10px}.kuOrg .w3-kartu{padding:13px 14px;margin:0}.kuOrg .w3-foto{width:50px;height:50px;font-size:20px}.kuOrg.mati .w3-foto{filter:grayscale(1)}.kuOrg .kuKr{display:block;margin-top:9px;font-size:12.5px;color:var(--w3-rd)}.kuLapis.w3-layar .kuChips{gap:6px;margin-top:10px}.kuSiapa .w3-foto.besar{width:92px;height:92px;font-size:38px;box-shadow:0 14px 22px -8px rgba(0,10,35,.6)}.kuSiapa .kuChips{justify-content:center}.kuLapis.w3-layar .kuKotak{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:16px 18px;margin-bottom:14px}.kuLapis.w3-layar .kuRow{padding:11px 0;font-size:14.5px}.kuLapis.w3-layar .kuRow b{font-weight:700}.kuLapis.w3-layar .kuH2{display:flex;align-items:center;gap:9px;margin:22px 4px 10px;font-size:15.5px;font-weight:800;letter-spacing:-.1px;text-transform:none;color:var(--w3-tk)}.kuH2 .kuIk{width:34px;height:34px;border-radius:12px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 3px 0 var(--w3-u3)}.kuH2 .kuIk .w3-ik{width:19px;height:19px}.kuLapis.w3-layar .kuF label{font-size:14px;font-weight:700;margin:14px 2px 6px}.kuLapis.w3-layar .kuF>label:first-child{margin-top:0}.kuLapis.w3-layar .kuF .isian{min-height:52px;border-radius:16px}.kuLapis.w3-layar .kuF .ket{font-size:13px;margin:6px 2px 0}.kuLapis.w3-layar .kuTgl{min-height:52px;margin:10px 0 0!important;font-weight:600!important}.kuLapis.w3-layar .kuTgl input{width:26px;height:26px;min-height:0;padding:0;accent-color:var(--w3-u1)}.kuLapis.w3-layar .kuAksi{gap:10px}.kuLapis.w3-layar .kuAksi button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:56px;border:0;border-radius:18px;font-size:14.5px;text-align:center;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kuLapis.w3-layar .kuAksi button.bahaya{color:#fff;background:linear-gradient(180deg,#c9302c,#a31515);box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 4px 0 #650b0b}.kuLapis.w3-layar .kuAksi button.hijau{color:#fff;background:linear-gradient(180deg,#1c9c58,#0b7038);box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 4px 0 #064a24}.kuLapis.w3-layar .kuAksi button:active{transform:translateY(3px)}.kuLapis.w3-layar .kuAksi .w3-ik{width:20px;height:20px}.kuLapis.w3-layar .kuInfo{border:0;border-radius:20px;padding:14px 16px;font-size:13.5px;margin-bottom:14px;background:#dfeaff;color:#12305f}html[data-site="MTB"] .kuLapis.w3-layar .kuInfo{background:#ffe6e2;color:#5f1512}.kuLapis.w3-layar .kuInfo.kng{background:#fff0cc;color:#5c3600}html[data-site="MTB"] .kuLapis.w3-layar .kuInfo.kng{background:#fff0cc;color:#5c3600}.kuLapis.w3-layar .kuInfo.mrh{background:#ffdede;color:#7c1010}.kuLapis.w3-layar .kuPilih{display:flex;align-items:center;gap:13px;border:0;border-radius:20px;padding:15px 16px;margin-bottom:12px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kuLapis.w3-layar .kuPilih .tx{flex:1;min-width:0}.kuLapis.w3-layar .kuPilih b{font-size:15px}.kuLapis.w3-layar .kuPilih small{font-size:13px}.kuLapis.w3-layar .kuPilih .bl{flex:none;width:28px;height:28px;border-radius:50%;background:var(--w3-gr);box-shadow:0 2px 3px rgba(10,30,70,.25) inset;display:grid;place-items:center;color:#fff}.kuLapis.w3-layar .kuPilih .bl .w3-ik{width:17px;height:17px;stroke-width:3.4;opacity:0}.kuLapis.w3-layar .kuPilih.on{box-shadow:0 0 0 3px var(--w3-u1) inset,var(--w3-timbul)}.kuLapis.w3-layar .kuPilih.on .bl{background:linear-gradient(180deg,#25b866,#0c8a43)}.kuLapis.w3-layar .kuPilih.on .bl .w3-ik{opacity:1}.kuLapis.w3-layar .kuLog{position:relative;padding:0 0 16px 24px;border-top:0;font-size:14px}.kuLapis.w3-layar .kuLog::before{content:"";position:absolute;left:0;top:5px;width:12px;height:12px;border-radius:50%;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 2px 4px rgba(8,30,70,.4)}.kuLapis.w3-layar .kuLog::after{content:"";position:absolute;left:5px;top:20px;bottom:-2px;width:2px;background:var(--w3-gr)}.kuLapis.w3-layar .kuLog:last-child{padding-bottom:0}.kuLapis.w3-layar .kuLog:last-child::after{display:none}.kuLapis.w3-layar .kuLog small{font-size:12.5px;margin-bottom:2px}.kuLapis.w3-layar .kuKosong{color:var(--w3-rd)}.kuLapis.w3-layar .kuModal{z-index:8;background:rgba(2,9,22,.62)}.kuLapis.w3-layar .kuModal .kt{background:var(--w3-kr);border-radius:28px 28px 0 0;max-width:640px;padding:24px 18px calc(24px + env(safe-area-inset-bottom));box-sizing:border-box}.kuLapis.w3-layar .kuModal.baru .kt{animation:kuNaik .3s cubic-bezier(.2,.78,.2,1) both}@keyframes kuNaik{from{transform:perspective(900px) translate3d(0,60%,0) rotateX(-18deg);opacity:0}}.kuLapis.w3-layar .kuModal h3{font-size:20px;font-weight:800}.kuLapis.w3-layar .kuModal p{font-size:15px}.kuLapis.w3-layar .kuModal .tb{gap:10px;margin-top:18px}.kuLapis.w3-layar .kuModal .tb button{min-height:56px;border-radius:18px;text-align:center;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kuLapis.w3-layar .kuModal .tb .ya{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.kuLapis.w3-layar .kuModal .tb .ya.bahaya{color:#fff;background:linear-gradient(180deg,#c9302c,#a31515);box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 4px 0 #650b0b}.kuLapis.w3-layar .kuModal .tb button:disabled{opacity:.6}.kuLapis.w3-layar .kuPin{font-size:52px;font-weight:800;letter-spacing:12px;text-indent:12px;margin:10px 0;border-radius:22px;background:var(--w3-bg);box-shadow:0 2px 5px rgba(10,30,70,.2) inset}@media (prefers-reduced-motion:reduce){.kuLapis.w3-layar .kuModal.baru .kt{animation:none}}@media (min-width:1000px),(min-width:768px) and (min-height:600px){.kuLapis.w3-layar .kuModal .kt{border-radius:28px}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  function lapis(tab) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      pasangGaya(); LAYAR = ''; DALAM = 0;
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis kuLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('change', ubah);
    }
    var gulir = lapisEl.querySelector('.w3-gulir'), y = gulir ? gulir.scrollTop : 0, a = LAYAR ? TINGKAT[layar] - TINGKAT[LAYAR] : 0, pindah = !!LAYAR && LAYAR !== layar; LAYAR = layar;
    var gambar = function () { lapisEl.innerHTML = isiLayar() + (MODAL ? htmlModal() : ''); };
    if (tab === 1 || tab === -1) W.pindahTab(lapisEl, gambar, tab);
    else if (a > 0) { DALAM++; W.ganti(lapisEl, gambar, { arah: 'maju', dari: DARI }); }
    else if (a < 0 && (layar === 'daftar' ? DALAM > 0 : DALAM > 1)) { DALAM--; W.ganti(lapisEl, gambar, { arah: 'mundur' }); }
    else gambar();
    DARI = null; var g2 = lapisEl.querySelector('.w3-gulir'); if (g2 && !pindah) g2.scrollTop = y; W.paralaks(lapisEl);
    var m = lapisEl.querySelector('.kuModal'); if (m && MODAL !== MODAL_TAMPIL) m.classList.add('baru'); MODAL_TAMPIL = MODAL; /* lembar naik sekali saja, tidak tiap gambar ulang */
  }
  function siapa(u) { return '<div class="w3-siapa kuSiapa">' + W.foto(u.nama, { besar: 1 }) + '<b>' + esc(u.nama) + '</b><small>' + esc(u.jabatan || '-') + ' · ' + esc(u.idSamar) + '</small><div class="kuChips">' + chipStatus(u) + W.lencana(namaPeran(u.peran), 'biru') + '</div></div>'; }
  function isiLayar() {
    var kb = 'data-l="kembali"', susun = function (kp, badan, naik, bawah) { return '<div class="w3-gulir">' + kp + '<main class="w3-isi' + (naik ? ' w3-naik' : '') + '">' + badan + '</main></div>' + (bawah || ''); }, R = (D && D.ringkas) || {};
    if (layar === 'daftar') {
      var segar = '<button type="button" class="w3-bulat segar' + (memuat ? ' putar' : '') + '" data-l="segar" aria-label="Muat ulang">' + W.ikon('segar') + '</button>';
      return susun(W.kepala({ judul: 'Kelola user', kecil: 'Khusus pengelola akun', kembali: kb, kananHtml: segar, gambar: 'akun', ikon: 'akun', label: D ? 'Akun aktif' : 'Daftar user', angkaHtml: '<b>' + (D ? (R.aktif || 0) + ' dari ' + (R.total || 0) : galat ? 'Belum termuat' : 'Memuat…') + '</b>', isiHtml: D ? W.palang([[R.aktif || 0, '#4fdc92', 'aktif'], [R.belum || 0, '#ffd35c', 'belum punya PIN'], [R.nonaktif || 0, '#ff8a80', 'nonaktif']]) : '' }), isiDaftar(), true,
        D ? W.bawah([{ t: 'Riwayat', jenis: 'kedua', attr: 'data-l="riwayat"' }, { t: 'Tambah user', attr: 'data-l="tambah"' }]) : '');
    }
    if (layar === 'detail') return susun(W.kepala({ judul: 'Kelola user', kecil: 'Akun', kembali: kb, isiHtml: U ? siapa(U) : '' }), isiDetail(), !!U);
    if (layar === 'buat') return susun(W.kepala({ judul: 'Akun baru', kecil: 'Tambah user', kembali: kb, isiHtml: FORM && FORM.u ? siapa(FORM.u) : '' }), isiBuat(), !!(FORM && FORM.u), W.bawah([{ t: 'Buat akun', attr: 'data-l="buatAkun"' }]));
    if (layar === 'tambah') return susun(W.kepala({ judul: 'Tambah user', kecil: 'Kelola user', kembali: kb, gambar: 'akun', ikon: 'akun', label: 'Belum punya akun', angkaHtml: '<b>' + calon().length + ' orang</b>' }), isiTambah(), true);
    return susun(W.kepala({ judul: 'Riwayat perubahan', kecil: 'Kelola user', kembali: kb, pendek: 1 }), isiRiwayat(), false);
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); U = null; FORM = null; MODAL = null; LOG = null; LOG_SAYA = null; if (CTX && CTX.perbarui) CTX.perbarui(); }
  function kembali() {
    if (!lapisEl) return false;
    if (MODAL) { if (!sibukAksi) { MODAL = null; lapis(); } return true; }
    if (layar === 'buat') { layar = 'tambah'; FORM = null; lapis(); return true; }
    if (layar === 'detail' || layar === 'tambah' || layar === 'riwayat') { layar = 'daftar'; U = null; LOG_SAYA = null; lapis(); return true; }
    tutup(); return true;
  }

  /* ---------- buka & muat ---------- */
  function buka(ctx) {
    CTX = ctx || CTX;
    if (!boleh()) { roti('Kelola user khusus Pak Fanza, Reza & Rike.'); return; }
    layar = 'daftar'; lapis(); muat(false);
  }
  function muat(paksa) {
    var saya = ++urutan; memuat = true; galat = ''; if (lapisEl) lapis();
    return panggil('daftar', { paksa: !!paksa }, 60000).then(function (h) {
      if (saya !== urutan) return; memuat = false;
      if (!h || !h.ok) { galat = (h && h.pesan) || 'Daftar user belum bisa dimuat.'; if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); }
      else { D = h; if (U) U = cariRef(U.ref) || U; }
      if (lapisEl) lapis();
    }).catch(function (e) { if (saya !== urutan) return; memuat = false; galat = (e && e.message) || 'Sinyal putus. Coba lagi.'; if (lapisEl) lapis(); });
  }
  function cariRef(ref) { return D && (D.users || []).filter(function (x) { return x.ref === ref; })[0] || null; }
  function ganti(baru) { if (!D || !baru) return; D.users = D.users.map(function (x) { return x.ref === baru.ref ? baru : x; }); hitungUlang(); if (U && U.ref === baru.ref) U = baru; }
  function hitungUlang() { var R = { total: 0, aktif: 0, belum: 0, nonaktif: 0, driver: 0, staf: 0 }; D.users.forEach(function (x) { R.total++; R[x.status]++; R[x.jenis === 'DRIVER' ? 'driver' : 'staf']++; }); D.ringkas = R; }

  /* ---------- DAFTAR ---------- */
  function cocok(p, f) {
    f = f || F;
    if (f.status !== 'SEMUA' && p.status !== f.status) return false;
    if (f.jenis !== 'SEMUA' && p.jenis !== f.jenis) return false;
    if (f.peran && p.peran !== f.peran) return false;
    if (f.divisi && p.divisi !== f.divisi) return false;
    var q = String(f.cari || '').trim().toUpperCase(); if (!q) return true;
    return q.split(/\s+/).every(function (w) { return [p.nama, p.jabatan, p.idSamar, namaPeran(p.peran), p.divisi].join(' ').toUpperCase().indexOf(w) >= 0; });
  }
  function chipStatus(p) { var s = STATUS[p.status] || [p.status, 'abu']; return W.lencana(s[0], s[1]); }
  function baris(p, aksi) {
    return '<div class="kuOrg' + (p.status === 'nonaktif' ? ' mati' : '') + '">' + W.kartu({ attr: 'data-l="' + (aksi || 'orang') + ':' + esc(p.ref) + '"', nama: p.nama + (p.saya ? ' (kamu)' : ''), fotoNama: p.nama, ket: (p.jabatan || '-') + ' · ' + p.idSamar,
      isiHtml: '<span class="kuChips">' + chipStatus(p) + W.lencana(namaPeran(p.peran), 'biru') + W.lencana(p.divisi, 'abu') + (p.pinSementara ? W.lencana('PIN dari admin', '') : '') + (p.pengelola ? W.lencana('Pengelola', 'biru') : '') + '</span>'
        + '<span class="kuKr">' + (p.terakhir ? 'Terakhir ' + esc(p.terakhir) + ' (' + esc(p.terakhirJenis) + ')' : 'Terakhir masuk belum tercatat') + '</span>' }) + '</div>';
  }
  function daftarHtml() {
    var L = (D.users || []).filter(function (p) { return cocok(p); });
    return '<div class="kuJml">' + L.length + ' dari ' + D.users.length + ' orang</div>'
      + (L.length ? '<div class="w3-kisi">' + L.slice(0, 300).map(function (p) { return baris(p); }).join('') + '</div>' + (L.length > 300 ? '<div class="kuKosong">Ketik nama untuk mempersempit (tampil 300 pertama).</div>' : '') : W.kosong({ gambar: 'akun', ikon: 'akun', judul: 'Tidak ada yang cocok', ket: 'Coba nama lain atau longgarkan saringannya.' }));
  }
  function isiDaftar() {
    if (!D) return galat ? W.gagal({ ket: galat, tombol: { t: 'Coba lagi', attr: 'data-l="segar"' } }) : W.memuat(5);
    var R = D.ringkas || {}, J = ['SEMUA', 'STAF', 'DRIVER'], peranAda = {}, divAda = {}; D.users.forEach(function (x) { peranAda[x.peran] = 1; divAda[x.divisi] = 1; });
    return W.tab([{ t: 'Semua', attr: 'data-l="jenis:SEMUA"' }, { t: 'Staf ' + (R.staf || 0), attr: 'data-l="jenis:STAF"' }, { t: 'Driver ' + (R.driver || 0), attr: 'data-l="jenis:DRIVER"' }], J.indexOf(F.jenis)) + '<div class="w3-kubus"><div>'
      + (galat ? '<div class="kuInfo mrh">' + esc(galat) + '</div>' : '') + (D.sumberGagal ? '<div class="kuInfo kng">' + esc(D.sumberGagal) + '</div>' : '')
      + '<div class="kuCari">' + W.ikon('cari') + '<input type="search" class="isian" id="kuCari" placeholder="Cari nama / jabatan" aria-label="Cari user" value="' + esc(F.cari) + '" autocomplete="off" enterkeyhint="search"></div>'
      + W.chip([['SEMUA', 'Semua', R.total], ['aktif', 'Aktif', R.aktif], ['belum', 'Belum PIN', R.belum], ['nonaktif', 'Nonaktif', R.nonaktif]].map(function (x) { return { t: x[1], n: x[2] || 0, attr: 'data-l="status:' + x[0] + '"', on: F.status === x[0] }; }))
      + '<div class="kuSaring"><select class="isian" id="kuSarPeran" aria-label="Saring peran"><option value="">Semua peran</option>' + (D.peran || []).filter(function (p) { return peranAda[p.k]; }).map(function (p) { return '<option value="' + esc(p.k) + '"' + (F.peran === p.k ? ' selected' : '') + '>' + esc(p.n) + '</option>'; }).join('') + '</select>'
      + '<select class="isian" id="kuSarDiv" aria-label="Saring divisi"><option value="">Semua divisi</option>' + (D.divisi || []).filter(function (d) { return divAda[d]; }).map(function (d) { return '<option' + (F.divisi === d ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select></div>'
      + '<div id="kuList">' + daftarHtml() + '</div>'
      + (D.wajibAktivasi ? '' : '<div class="kuInfo" style="margin-top:14px">Orang yang ada di data karyawan bisa membuat PIN sendiri saat pertama masuk. Supaya tidak didahului orang lain, pakai <b>PIN dibuat sistem</b> untuk akun baru.</div>') + '</div></div>';
  }
  function judul(ik, t) { return '<div class="kuH2"><span class="kuIk">' + W.ikon(ik) + '</span>' + t + '</div>'; }

  /* ---------- DETAIL ---------- */
  function opsiPeran(pilih, ikut) {
    return '<option value=""' + (!pilih ? ' selected' : '') + '>Ikut jabatan (' + esc(namaPeran(ikut)) + ')</option>' + (D.peran || []).map(function (p) { return '<option value="' + esc(p.k) + '"' + (pilih === p.k ? ' selected' : '') + '>' + esc(p.n) + '</option>'; }).join('');
  }
  function opsiDivisi(pilih) { return '<option value=""' + (!pilih ? ' selected' : '') + '>Ikut jabatan</option>' + (D.divisi || []).map(function (d) { return '<option' + (pilih === d ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join(''); }
  function ketPeran(k) { var p = (D.peran || []).filter(function (x) { return x.k === k; })[0]; return p ? p.ket : ''; }
  function htmlKas(u, nilai) { /* kasjasa-tanpa-login-12des */
    if (!u.kasJasa) return '';
    return '<label class="kuTgl"><input type="checkbox" id="kuKas"' + ((u.kasJasa.tetap || nilai) ? ' checked' : '') + (u.kasJasa.tetap ? ' disabled' : '') + '> Boleh buka Kas Jasa</label>'
      + '<div class="ket">' + (u.kasJasa.tetap ? 'Selalu boleh (pimpinan).' : 'Tanpa login lagi. Tambah deposit tetap hanya untuk peran admin & pimpinan.') + '</div>';
  }
  function htmlNota(u, nilai) {
    if (!u.nota) return '';
    var dis = u.nota.viaPeran || u.nota.tetap;
    return '<label class="kuTgl"><input type="checkbox" id="kuNota"' + ((dis ? u.nota.boleh : nilai) ? ' checked' : '') + (dis ? ' disabled' : '') + '> Boleh ajukan Nota bengkel</label>'
      + (dis ? '<div class="ket">' + (u.nota.tetap ? 'Selalu boleh (ditetapkan di server).' : 'Sudah boleh karena perannya.') + '</div>' : '');
  }
  function isiDetail() {
    var u = U; if (!u) return W.kosong({ gambar: 'akun', ikon: 'akun', judul: 'Pilih orang dari daftar' });
    var kunci = u.saya || u.pengelola, pin = u.status === 'belum' ? 'Belum punya PIN' : u.pinSementara ? 'PIN dari admin (' + esc(u.pinOleh) + '), belum diganti orangnya' : 'Sudah dibuat sendiri' + (u.pinDibuat ? ' · ' + esc(u.pinDibuat) : '');
    var h = (u.status === 'nonaktif' && u.nonaktif ? '<div class="kuInfo mrh"><b>Nonaktif</b>' + (u.nonaktif.alasan ? ': ' + esc(u.nonaktif.alasan) : '') + (u.nonaktif.oleh ? '<br>oleh ' + esc(u.nonaktif.oleh) + ' · ' + esc(u.nonaktif.waktu) : '') + '<br>Tidak bisa masuk app / Pusat WHL sampai diaktifkan lagi.</div>' : '')
      + '<div class="kuKotak"><div class="kuRow"><span>PIN</span><b>' + pin + '</b></div><div class="kuRow"><span>Terakhir</span><b>' + (u.terakhir ? esc(u.terakhir) + ' (' + esc(u.terakhirJenis) + ')' : 'Belum tercatat') + '</b></div>'
      + '<div class="kuRow"><span>Divisi</span><b>' + esc(u.divisi) + (u.divisiDiatur ? ' (diatur)' : '') + '</b></div><div class="kuRow"><span>Jenis</span><b>' + esc(u.jenis === 'DRIVER' ? 'Driver' : 'Staf') + '</b></div>' + (u.dibuat ? '<div class="kuRow"><span>Akun dibuat</span><b>' + esc(u.dibuat) + '</b></div>' : '') + '</div>';
    if (u.saya) h += '<div class="kuInfo">Ini akun kamu sendiri. Ganti PIN lewat menu <b>Akun &gt; Ganti PIN</b>.</div>';
    else if (u.pengelola) h += '<div class="kuInfo">Akun pengelola lain: peran & status tidak bisa diubah dari sini (supaya tidak saling mengunci). Reset PIN tetap bisa.</div>';
    if (!kunci) {
      var pr = u.peranDiatur ? u.peran : '', dv = u.divisiDiatur ? u.divisi : '';
      h += judul('gembok', 'Peran & akses') + '<div class="kuKotak kuF"><label for="kuPeran">Peran</label><select class="isian" id="kuPeran">' + opsiPeran(pr, u.peranJabatan) + '</select><div class="ket" id="kuKetPeran">' + esc(ketPeran(pr || u.peranJabatan)) + '</div>'
        + '<label for="kuDivisi">Divisi</label><select class="isian" id="kuDivisi">' + opsiDivisi(dv) + '</select>' + htmlNota(u, u.nota && u.nota.boleh) + htmlKas(u, u.kasJasa && u.kasJasa.boleh)
        + '<button type="button" class="tUtama" style="margin-top:18px;width:100%" data-l="simpan">Simpan perubahan</button></div>';
    }
    if (!u.saya) {
      h += judul('orang', 'Akun') + '<div class="kuAksi"><button type="button" data-l="resetPin">' + W.ikon('gembok') + 'Reset PIN</button>'
        + (u.pengelola ? '' : u.status === 'nonaktif' ? '<button type="button" class="hijau" data-l="aktifkan">' + W.ikon('cek') + 'Aktifkan lagi</button>' : '<button type="button" class="bahaya" data-l="nonaktif">' + W.ikon('larang') + 'Nonaktifkan</button>') + '</div>';
    }
    h += judul('jam', 'Riwayat orang ini') + '<div class="kuKotak">' + (LOG_SAYA ? (LOG_SAYA.length ? LOG_SAYA.map(htmlLog).join('') : '<div class="kuKosong" style="padding:12px">Belum ada perubahan lewat Kelola user.</div>') : W.memuat(1)) + '</div>';
    return h;
  }
  function htmlLog(x) { return '<div class="kuLog"><small>' + esc(x.w) + ' · ' + esc(x.o) + '</small><b>' + esc(labelAksi(x.a)) + '</b> ' + esc(x.t || '') + (x.x ? ' — ' + esc(x.x) : '') + '</div>'; }
  function labelAksi(a) { return { ubah: 'Ubah', buatAkun: 'Akun baru', resetPin: 'Reset PIN', nonaktif: 'Nonaktifkan', aktifkan: 'Aktifkan' }[a] || a; }
  function bukaOrang(ref) {
    U = cariRef(ref); if (!U) return; layar = 'detail'; LOG_SAYA = null; lapis();
    var r0 = U.ref;
    panggil('riwayat', { ref: r0 }, 30000).then(function (h) { if (U && U.ref === r0 && h && h.ok) { LOG_SAYA = h.log || []; if (lapisEl && layar === 'detail') lapis(); } }).catch(function () { LOG_SAYA = []; if (lapisEl && layar === 'detail') lapis(); });
  }

  /* ---------- TAMBAH (orang dari data karyawan yang belum punya akun) ---------- */
  function calon() { return (D && D.users || []).filter(function (p) { return p.status === 'belum' && !p.saya; }); }
  function isiTambah() {
    if (!D) return W.memuat(4);
    var C = calon(), q = TCARI.trim().toUpperCase(), L = C.filter(function (p) { return !q || [p.nama, p.jabatan].join(' ').toUpperCase().indexOf(q) >= 0; });
    var adaKaryawan = window.WHL_KARYAWAN && window.WHL_KARYAWAN.boleh && window.WHL_KARYAWAN.boleh(sesi());
    return '<div class="kuInfo">Pilih orang dari <b>data karyawan</b> (KARTU DRIVER, daftar staf, karyawan baru) yang <b>belum punya akun</b>. Nama tidak diketik bebas.</div>'
      + '<div class="kuCari">' + W.ikon('cari') + '<input type="search" class="isian" id="kuTCari" aria-label="Cari calon user" placeholder="Cari nama / jabatan" value="' + esc(TCARI) + '" autocomplete="off"></div>'
      + '<div id="kuTList">' + tambahList(L, C.length) + '</div>'
      + '<div class="kuInfo kng">Orangnya belum ada di daftar? Tambahkan dulu lewat menu <b>Data karyawan</b> (karyawan baru), lalu kembali ke sini.' + (adaKaryawan ? '<br><button type="button" class="tUtama" style="margin-top:8px" data-l="keKaryawan">Buka Data karyawan</button>' : '') + '</div>';
  }
  function tambahList(L, n) { return '<div class="kuJml">' + L.length + ' dari ' + n + ' orang belum punya akun</div>' + (L.length ? '<div class="w3-kisi" style="margin-bottom:14px">' + L.slice(0, 200).map(function (p) { return baris(p, 'pilihBaru'); }).join('') + '</div>' : W.kosong({ gambar: 'akun', ikon: 'akun', judul: 'Tidak ada' })); }
  function isiBuat() {
    var f = FORM, u = f && f.u; if (!u) return '';
    return '<div class="kuKotak kuF"><label for="kuPeran">Peran</label><select class="isian" id="kuPeran">' + opsiPeran(f.peran, u.peranJabatan) + '</select><div class="ket" id="kuKetPeran">' + esc(ketPeran(f.peran || u.peranJabatan)) + '</div>'
      + '<label for="kuDivisi">Divisi</label><select class="isian" id="kuDivisi">' + opsiDivisi(f.divisi) + '</select>' + htmlNota(u, f.nota) + htmlKas(u, f.kas) + '</div>'
      + judul('gembok', 'PIN pertama')
      + '<button type="button" class="kuPilih' + (f.cara === 'sistem' ? ' on' : '') + '" data-l="cara:sistem"><span class="bl">' + W.ikon('cek') + '</span><span class="tx"><b>PIN dibuat sistem (disarankan)</b><small>4 angka acak tampil sekali di layar ini. Sampaikan langsung ke orangnya, minta dia ganti di Akun &gt; Ganti PIN.</small></span></button>'
      + '<button type="button" class="kuPilih' + (f.cara === 'sendiri' ? ' on' : '') + '" data-l="cara:sendiri"><span class="bl">' + W.ikon('cek') + '</span><span class="tx"><b>Orangnya buat PIN sendiri</b><small>Saat pertama masuk dengan nomor ID card. Siapa pun yang tahu nomornya bisa membuat PIN duluan, jadi minta orangnya segera masuk.</small></span></button>';
  }

  /* ---------- RIWAYAT ---------- */
  function isiRiwayat() {
    if (!LOG) return W.memuat(4);
    return '<div class="kuKotak">' + (LOG.length ? LOG.map(htmlLog).join('') : W.kosong({ gambar: 'akun', ikon: 'akun', judul: 'Belum ada perubahan', ket: 'Perubahan akun lewat Kelola user akan tercatat di sini.' })) + '</div><div class="kecil" style="text-align:center;color:var(--redup)">40 catatan terakhir. Arsip lengkap di tab LOG KELOLA USER (DATA KARYAWAN WHL).</div>';
  }
  function bukaRiwayat() { layar = 'riwayat'; LOG = null; lapis(); panggil('riwayat', {}, 30000).then(function (h) { LOG = h && h.ok ? h.log || [] : []; if (!h || !h.ok) roti((h && h.pesan) || 'Riwayat belum bisa dimuat.'); if (lapisEl && layar === 'riwayat') lapis(); }).catch(function (e) { LOG = []; roti(e.message || 'Sinyal putus.'); if (lapisEl) lapis(); }); }

  /* ---------- MODAL konfirmasi (pengganti confirm/prompt bawaan) ---------- */
  function htmlModal() {
    var m = MODAL;
    if (m.pin) return '<div class="kuModal"><div class="kt" role="dialog" aria-modal="true"><h3>PIN baru ' + esc(m.nama) + '</h3><p>Sampaikan langsung ke orangnya (jangan lewat grup). PIN ini <b>tidak bisa dilihat lagi</b> sesudah ditutup.</p><div class="kuPin">' + esc(m.pin) + '</div><p class="kecil">Minta dia masuk lalu ganti di Akun &gt; Ganti PIN. Daftar akan menandai "PIN dari admin" sampai diganti.</p><div class="tb"><button type="button" class="batal" data-l="salinPin">Salin</button><button type="button" class="ya" data-l="tutupModal">Sudah dicatat</button></div></div></div>';
    return '<div class="kuModal" data-l="latarModal"><div class="kt" role="dialog" aria-modal="true"><h3>' + esc(m.judul) + '</h3><p>' + m.isi + '</p>' + (m.alasan ? '<div class="kuF"><label for="kuAlasan">Alasan (wajib)</label><textarea class="isian" id="kuAlasan" rows="2" maxlength="120" placeholder="mis. KELUAR / PINDAH SITE / CUTI PANJANG"></textarea></div>' : '')
      + (m.pilihan ? m.pilihan.map(function (p) { return '<button type="button" class="kuPilih' + (m.pilih === p[0] ? ' on' : '') + '" data-l="mPilih:' + p[0] + '"><span class="bl">' + W.ikon('cek') + '</span><span class="tx"><b>' + esc(p[1]) + '</b><small>' + esc(p[2]) + '</small></span></button>'; }).join('') : '')
      + '<div class="tb"><button type="button" class="batal" data-l="tutupModal"' + (sibukAksi ? ' disabled' : '') + '>Batal</button><button type="button" class="ya' + (m.bahaya ? ' bahaya' : '') + '" data-l="yaModal"' + (sibukAksi ? ' disabled' : '') + '>' + (sibukAksi ? 'Menyimpan…' : esc(m.tombol || 'Ya')) + '</button></div></div></div>';
  }
  function tanya(m) { MODAL = m; lapis(); }

  /* ---------- aksi ke server ---------- */
  function kirim(aksi, data, ok) {
    if (sibukAksi) return; sibukAksi = true; if (lapisEl) lapis();
    panggil(aksi, data, 45000).then(function (h) {
      sibukAksi = false;
      if (!h || !h.ok) { MODAL = null; roti((h && h.pesan) || 'Gagal disimpan.'); if (h && h.login === false && CTX && CTX.sesiHabis) { CTX.sesiHabis(); return; } if (h && h.muatUlang) muat(true); if (lapisEl) lapis(); return; }
      if (h.user) ganti(h.user);
      MODAL = null; ok(h); if (lapisEl) lapis();
      if (U && layar === 'detail') bukaOrang(U.ref);
    }).catch(function (e) { sibukAksi = false; MODAL = null; roti((e && e.message) || 'Sinyal putus. Belum tersimpan, coba lagi.'); if (lapisEl) lapis(); });
  }
  function nilaiForm() {
    var q = function (id) { return lapisEl && lapisEl.querySelector('#' + id); }, n = q('kuNota'), kj = q('kuKas');
    return { peran: q('kuPeran') ? q('kuPeran').value : '', divisi: q('kuDivisi') ? q('kuDivisi').value : '', nota: n && !n.disabled ? !!n.checked : null, kas: kj && !kj.disabled ? !!kj.checked : null };
  }
  function simpan() {
    var u = U, v = nilaiForm(), beda = [];
    var prLama = u.peranDiatur ? u.peran : '', dvLama = u.divisiDiatur ? u.divisi : '';
    if (v.peran !== prLama) beda.push('Peran: <b>' + esc(namaPeran(prLama || u.peranJabatan)) + '</b> → <b>' + esc(v.peran ? namaPeran(v.peran) : 'ikut jabatan (' + namaPeran(u.peranJabatan) + ')') + '</b>');
    if (v.divisi !== dvLama) beda.push('Divisi: <b>' + esc(u.divisi) + '</b> → <b>' + esc(v.divisi || 'ikut jabatan') + '</b>');
    if (v.kas !== null && u.kasJasa && v.kas !== u.kasJasa.boleh) beda.push('Kas Jasa: <b>' + (v.kas ? 'diizinkan' : 'dicabut') + '</b>');
    if (v.nota !== null && u.nota && v.nota !== u.nota.boleh) beda.push('Nota bengkel: <b>' + (v.nota ? 'diizinkan' : 'dicabut') + '</b>');
    if (!beda.length) { roti('Tidak ada yang berubah.'); return; }
    var data = { ref: u.ref }; if (v.peran !== prLama) data.peran = v.peran; if (v.divisi !== dvLama) data.divisi = v.divisi; if (v.nota !== null) data.nota = v.nota; if (v.kas !== null) data.kasJasa = v.kas;
    var kuat = v.peran === 'pimpinan' || v.peran === 'penuh';
    tanya({ judul: 'Simpan perubahan ' + u.nama + '?', isi: beda.join('<br>') + (kuat ? '<br><br>Perhatian: peran ini bisa melihat semua data termasuk angka uang.' : '') + '<br><br>Berlaku saat app orangnya dibuka lagi (≤ 5 menit).', tombol: 'Simpan', bahaya: kuat,
      jalan: function () { kirim('ubah', data, function (h) { roti(h.sama ? 'Tidak ada yang berubah.' : 'Tersimpan.'); }); } });
  }
  function resetPin() {
    var u = U;
    tanya({ judul: 'Reset PIN ' + u.nama + '?', isi: 'PIN lama tidak ditampilkan dan langsung tidak berlaku. Semua HP yang sedang masuk dengan akun ini akan keluar. Hitungan salah PIN juga dibuka.', tombol: 'Reset PIN', bahaya: true, pilih: 'sistem',
      pilihan: [['sistem', 'PIN baru dibuat sistem', 'Tampil sekali di layar ini untuk disampaikan ke orangnya.'], ['sendiri', 'Orangnya buat PIN sendiri', 'Saat masuk berikutnya dengan nomor ID card.']],
      jalan: function () { var cara = MODAL.pilih; kirim('resetPin', { ref: u.ref, cara: cara }, function (h) { if (h.pin) { MODAL = { pin: h.pin, nama: u.nama }; } else roti('PIN dikosongkan. Minta orangnya masuk & buat PIN baru.'); }); } });
  }
  function nonaktif() {
    var u = U;
    tanya({ judul: 'Nonaktifkan ' + u.nama + '?', isi: 'Orangnya tidak bisa masuk App WHL / Pusat WHL, sesi di semua HP-nya langsung keluar. Data tidak dihapus dan akun bisa diaktifkan lagi kapan saja.', alasan: true, tombol: 'Nonaktifkan', bahaya: true,
      jalan: function () { var t = lapisEl.querySelector('#kuAlasan'), al = t ? t.value.trim() : ''; if (al.length < 3) { roti('Tulis alasan dulu (min. 3 huruf).'); return false; } kirim('nonaktif', { ref: u.ref, alasan: al.toUpperCase() }, function () { roti('Akun dinonaktifkan.'); }); } });
  }
  function aktifkan() {
    var u = U;
    tanya({ judul: 'Aktifkan lagi ' + u.nama + '?', isi: 'Orangnya bisa masuk lagi dengan PIN lamanya (kalau sudah punya). Kalau lupa PIN, pakai Reset PIN.', tombol: 'Aktifkan',
      jalan: function () { kirim('aktifkan', { ref: u.ref }, function () { roti('Akun aktif lagi.'); }); } });
  }
  function pilihBaru(ref) { var u = cariRef(ref); if (!u) return; FORM = { u: u, peran: '', divisi: '', nota: !!(u.nota && u.nota.boleh), kas: !!(u.kasJasa && u.kasJasa.boleh), cara: 'sistem' }; layar = 'buat'; lapis(); }
  function buatAkun() {
    var f = FORM, u = f.u, v = nilaiForm(); f.peran = v.peran; f.divisi = v.divisi; if (v.nota !== null) f.nota = v.nota; if (v.kas !== null) f.kas = v.kas;
    var data = { ref: u.ref, peran: f.peran, divisi: f.divisi, cara: f.cara }; if (v.nota !== null) data.nota = v.nota; if (v.kas !== null) data.kasJasa = v.kas;
    var kuat = f.peran === 'pimpinan' || f.peran === 'penuh';
    tanya({ judul: 'Buat akun ' + u.nama + '?', isi: 'Peran: <b>' + esc(f.peran ? namaPeran(f.peran) : 'ikut jabatan (' + namaPeran(u.peranJabatan) + ')') + '</b><br>Divisi: <b>' + esc(f.divisi || 'ikut jabatan') + '</b><br>PIN: <b>' + (f.cara === 'sistem' ? 'dibuat sistem, tampil sekali' : 'dibuat orangnya sendiri') + '</b>' + (kuat ? '<br><br>Perhatian: peran ini bisa melihat semua data termasuk angka uang.' : ''), tombol: 'Buat akun', bahaya: kuat,
      jalan: function () { kirim('buatAkun', data, function (h) { var nm = u.nama; FORM = null; U = cariRef(u.ref); layar = U ? 'detail' : 'daftar'; if (h.pin) MODAL = { pin: h.pin, nama: nm }; else roti('Akun dibuat. Minta orangnya masuk & buat PIN.'); }); } });
  }

  /* ---------- event ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-l]'); if (!b || !lapisEl || !lapisEl.contains(b)) return;
    var d = b.getAttribute('data-l'), i = d.indexOf(':'), n = i < 0 ? d : d.slice(0, i), v = i < 0 ? '' : d.slice(i + 1);
    if (n === 'latarModal') { if (ev.target === b && !sibukAksi && !MODAL.pin) { MODAL = null; lapis(); } return; }
    if (n === 'kembali') { kembali(); return; }
    if (n === 'segar') { muat(true); return; }
    if (n === 'status') { F.status = v; lapis(); return; }
    if (n === 'jenis') { var JN = ['SEMUA', 'STAF', 'DRIVER'], beda = JN.indexOf(v) - JN.indexOf(F.jenis); if (!beda) return; F.jenis = v; lapis(beda > 0 ? 1 : -1); return; }
    if (n === 'orang') { DARI = b.closest('.w3-kartu') || b; bukaOrang(v); return; }
    if (n === 'tambah') { TCARI = ''; layar = 'tambah'; lapis(); return; }
    if (n === 'pilihBaru') { DARI = b.closest('.w3-kartu') || b; pilihBaru(v); return; }
    if (n === 'cara') { if (FORM) { var nv = nilaiForm(); FORM.peran = nv.peran; FORM.divisi = nv.divisi; if (nv.nota !== null) FORM.nota = nv.nota; if (nv.kas !== null) FORM.kas = nv.kas; FORM.cara = v; } lapis(); return; }
    if (n === 'buatAkun') { buatAkun(); return; }
    if (n === 'simpan') { simpan(); return; }
    if (n === 'resetPin') { resetPin(); return; }
    if (n === 'nonaktif') { nonaktif(); return; }
    if (n === 'aktifkan') { aktifkan(); return; }
    if (n === 'riwayat') { bukaRiwayat(); return; }
    if (n === 'keKaryawan') { var c = CTX; tutup(); if (window.WHL_KARYAWAN) window.WHL_KARYAWAN.buka(c, 'baru'); return; }
    if (n === 'mPilih') { if (MODAL) { MODAL.pilih = v; lapis(); } return; }
    if (n === 'tutupModal') { if (!sibukAksi) { MODAL = null; lapis(); } return; }
    if (n === 'yaModal') { if (MODAL && MODAL.jalan && !sibukAksi) MODAL.jalan(); return; }
    if (n === 'salinPin') { var p = MODAL && MODAL.pin; if (p && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(p).then(function () { roti('PIN disalin.'); }, function () { roti('Catat manual: ' + p); }); return; }
  }
  function ketik(ev) {
    var t = ev.target;
    if (t.id === 'kuCari') { F.cari = t.value; var L = lapisEl.querySelector('#kuList'); if (L && D) L.innerHTML = daftarHtml(); return; } /* cuma daftar yang digambar ulang: kolom ketik tidak kehilangan fokus */
    if (t.id === 'kuTCari') { TCARI = t.value; var C = calon(), q = TCARI.trim().toUpperCase(), T = lapisEl.querySelector('#kuTList'); if (T) T.innerHTML = tambahList(C.filter(function (p) { return !q || [p.nama, p.jabatan].join(' ').toUpperCase().indexOf(q) >= 0; }), C.length); }
  }
  function ubah(ev) {
    var t = ev.target;
    if (t.id === 'kuSarPeran') { F.peran = t.value; lapis(); return; }
    if (t.id === 'kuSarDiv') { F.divisi = t.value; lapis(); return; }
    if (t.id === 'kuPeran') { var k = lapisEl.querySelector('#kuKetPeran'), u = layar === 'buat' ? FORM && FORM.u : U; if (k && u) k.textContent = ketPeran(t.value || u.peranJabatan); }
  }
  /** Keluar / ganti akun: buang semua data orang lain dari memori. */
  function lupakan() { D = null; U = null; FORM = null; MODAL = null; LOG = null; LOG_SAYA = null; F.cari = ''; TCARI = ''; galat = ''; if (lapisEl) { try { lapisEl.remove(); } catch (e) { /* */ } lapisEl = null; } }

  window.WHL_KU = { boleh: boleh, buka: buka, kembali: kembali, lupakan: lupakan, _uji: { cocok: cocok, F: F, isi: function (d) { D = d; }, daftarHtml: function () { return daftarHtml(); }, isiDetail: function (u) { U = u; return isiDetail(); }, modal: function (m) { MODAL = m; return htmlModal(); } } };
})();
