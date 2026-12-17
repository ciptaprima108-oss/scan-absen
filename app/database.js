/* WHL App — 🗄️ DATABASE (app-pusat-database-25nov, Vanesa 25 Nov 2026; permintaan Pak Fanza "semua database jadi 1 di dalam app WHL").
 * Satu layar untuk semua spreadsheet WHL: daftar per kelompok, cari satu kotak di semua database, lihat isi tab (saring + halaman).
 * BACA SAJA: tidak ada tombol tulis. Layar ini cuma tampilan; SEMUA hak dicek ulang di server DASHBOARD PusatDatabaseApp.gs
 *   lewat api pusat: pusatDatabase [token, aksi, data]  (aksi: daftar · tab · isi · cari).
 * Siapa yang boleh = field user.pdb ('penuh' | 'lihat') dari server (PDB_AKSES, satu tempat di server). Driver tidak pernah.
 * Kolom pribadi disamarkan di SERVER untuk level "lihat" (app tidak pernah menerima nilai aslinya).
 * Data cuma di memori selama layar terbuka; dibuang lewat lupakan() saat Keluar / ganti akun. Tanpa alert/confirm/prompt.
 */
/* gaya-a-d2-karyawan-15des (Sekar): semua layar memakai WHL_3D. Server, hak, samaran kolom pribadi, dan batas baris tidak berubah. */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, LAYAR = '', DALAM = 0, DARI = null, TINGKAT = { utama: 0, db: 1, tab: 2 };
  var GB = { unit: 'truk', do: 'kertas', pos: 'kunciP', gps: 'pin', gudang: 'kotak', orang: 'helm', kimper: 'kartuN', ban: 'ban', p2h: 'cek', lain: 'lonceng', _arsip: 'kotak', _tabArsip: 'kotak' }, WG = [['#2478d4', '#0d4f9f'], ['#12a68c', '#076356'], ['#8a63e8', '#4a2ba0'], ['#e8762b', '#a83e08'], ['#e2556b', '#981f39'], ['#3aa7c9', '#14607c']];
  var CTX = null, lapisEl = null, layar = 'utama', D = null, galat = '', memuat = false, urutan = 0, urutanCari = 0;
  var Q = '', H = null, DB = null, T = null, MODAL = null, MODE = '', BUKA = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi(); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function angka(n) { n = Number(n) || 0; try { return n.toLocaleString('id-ID'); } catch (e) { return String(n); } }
  function panggil(aksi, data, ms) { var S = sesi(); return API.Pusat.panggil('pusatDatabase', [S && S.tokenPusat, aksi, data || {}], ms || 45000); }
  function rapat(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function sempit() { return (window.innerWidth || 400) < 700; }

  /* ---------- hak (tampilan saja; server tetap menolak orang lain) ---------- */
  function level(S) { S = S || sesi(); var u = S && S.user; return u && u.peran !== 'driver' && (u.pdb === 'penuh' || u.pdb === 'lihat') ? u.pdb : ''; }
  function boleh(S) { var X = API && API.Pusat; return !!(level(S) && X && X.punya && X.punya('pusatDatabase')); }

  /* ---------- ikon menu (ilus3d.js belum punya bentuk database) ---------- */
  (function () {
    var asli = window.WHL_ILUS; if (typeof asli !== 'function' || asli._pdb) return;
    var baru = function (n) {
      if (n !== 'database') return asli.apply(this, arguments);
      return '<svg class="ilus ilus3d" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="59" rx="19" ry="3.2" fill="#0B2F6B" opacity=".16"/>'
        + '<path d="M12 14v36c0 5 9 8 20 8s20-3 20-8V14z" fill="#1E88E5"/><ellipse cx="32" cy="14" rx="20" ry="8" fill="#64B5F6"/>'
        + '<path d="M12 26c0 5 9 8 20 8s20-3 20-8M12 38c0 5 9 8 20 8s20-3 20-8" fill="none" stroke="#0D47A1" stroke-width="2.4" opacity=".55"/>'
        + '<circle cx="46" cy="44" r="11" fill="#FBBF24"/><circle cx="44.5" cy="42.5" r="4.6" fill="none" stroke="#3b2a00" stroke-width="2.6"/><path d="M48 46l4 4" stroke="#3b2a00" stroke-width="2.8" stroke-linecap="round"/></svg>';
    };
    baru._pdb = true; window.WHL_ILUS = baru;
  })();

  /* ---------- gaya (ikut variabel tema app) ---------- */
  function pasangGaya() {
    if (document.getElementById('pdbGaya')) return;
    var st = document.createElement('style'); st.id = 'pdbGaya';
    st.textContent = [
      '.pdbLapis .ksnKp .sp{flex:1}.pdbLapis .ksnKp .kb.segar.putar{animation:pdbPutar 1s linear infinite}@keyframes pdbPutar{to{transform:rotate(360deg)}}',
      '.pdbLapis.pdbLebar .ksnIsi{max-width:1100px}',
      '.pdbLv{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:var(--redup);margin:0 2px 10px;line-height:1.4}.pdbLv b{color:var(--teks)}',
      '.pdbCari{display:flex;gap:8px;margin-bottom:10px}.pdbCari input{flex:1;min-width:0;box-sizing:border-box;font-size:16px;min-height:48px;padding:11px 14px;border-radius:14px}',
      '.pdbCari button{flex:none;min-width:72px;min-height:48px;border-radius:14px;font-size:15px;font-weight:800;background:var(--utama);color:#fff;border:0}',
      '.pdbKet{font-size:12.5px;color:var(--redup);margin:0 2px 10px;line-height:1.45}',
      '.pdbGrup{background:var(--panel);border:1px solid var(--garis);border-radius:16px;margin-bottom:8px;box-shadow:var(--bayang);overflow:hidden}',
      '.pdbGrup>button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:12px 14px;min-height:56px;color:var(--teks);background:none;border:0}',
      '.pdbGrup>button .ik{font-size:22px;width:30px;text-align:center;flex:none}.pdbGrup>button .nm{flex:1;font-size:15px;font-weight:900;min-width:0}.pdbGrup>button .jm{font-size:12px;font-weight:800;color:var(--redup);white-space:nowrap}',
      '.pdbGrup>button .pn{font-size:18px;color:var(--redup);transition:transform .2s}.pdbGrup.buka>button .pn{transform:rotate(90deg)}',
      '.pdbLapis .pdbDb,.pdbLapis .pdbBrs{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:0}',
      '.pdbDb{width:100%;text-align:left;border:0;border-top:1px solid var(--garis);background:none;color:var(--teks);padding:11px 14px;min-height:58px}',
      '.pdbDb b{display:block;font-size:14.5px;line-height:1.3}.pdbDb small{display:block;font-size:12px;color:var(--redup);margin-top:2px;line-height:1.4}',
      '.pdbChips{display:flex;gap:4px;flex-wrap:wrap;margin-top:5px}.pdbC{font-size:11px;font-weight:800;padding:3px 8px;border-radius:999px;background:var(--panel2);color:var(--redup);white-space:nowrap}',
      '.pdbC.ok{background:rgba(31,174,105,.15);color:var(--tHijau,#1fae69)}.pdbC.kng{background:#f59e0b;color:#1a1a1a}.pdbC.mrh{background:rgba(220,76,76,.14);color:#dc4c4c}.pdbC.br{background:rgba(21,101,192,.14);color:var(--utama)}',
      '.pdbKosong{text-align:center;color:var(--redup);padding:28px 12px;font-size:14px;line-height:1.5}',
      '.pdbInfo{font-size:12.5px;line-height:1.5;border-radius:14px;padding:10px 12px;margin-bottom:10px;background:rgba(21,101,192,.09);border:1px solid rgba(21,101,192,.25)}.pdbInfo.kng{background:rgba(245,158,11,.11);border-color:rgba(245,158,11,.4)}.pdbInfo.mrh{background:rgba(220,76,76,.09);border-color:rgba(220,76,76,.35)}',
      '.pdbStat{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;margin:2px 2px 10px}.pdbStat .sp{flex:1}.pdbStat button{font-size:13px;font-weight:800;color:var(--utama);background:none;border:0;min-height:40px;padding:0 6px}',
      '.pdbPutarK{width:16px;height:16px;border-radius:50%;border:2.5px solid var(--garis);border-top-color:var(--utama);animation:pdbPutar .8s linear infinite;flex:none}',
      '.pdbBar{height:4px;border-radius:4px;background:var(--panel2);overflow:hidden;margin:0 2px 10px}.pdbBar i{display:block;height:100%;background:var(--utama);transition:width .3s}',
      '.pdbHasil{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:11px 13px;margin-bottom:8px;box-shadow:var(--bayang)}',
      '.pdbHasil .sb{font-size:11.5px;font-weight:800;color:var(--redup);text-transform:uppercase;letter-spacing:.4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.pdbHasil h4{margin:3px 0 6px;font-size:16px;font-weight:900;line-height:1.25;word-break:break-word}',
      '.pdbF{display:flex;gap:10px;font-size:13px;padding:3px 0;line-height:1.4}.pdbF span{color:var(--redup);flex:0 0 38%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pdbF b{flex:1;min-width:0;word-break:break-word;font-weight:700}',
      '.pdbAksi{display:flex;gap:8px;margin-top:8px}.pdbAksi button{flex:1;min-height:44px;border-radius:12px;font-size:13.5px;font-weight:800;border:1px solid var(--garis);background:var(--panel2);color:var(--teks)}',
      'mark.pdbM{background:rgba(251,191,36,.45);color:inherit;border-radius:3px;padding:0 1px}',
      '.pdbKotak{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:12px 14px;margin-bottom:10px;box-shadow:var(--bayang)}.pdbKotak h1{font-size:18px;font-weight:900;margin:0 0 4px;line-height:1.25}.pdbKotak p{margin:0;font-size:13px;color:var(--redup);line-height:1.45}',
      '.pdbBtn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;border-radius:14px;font-size:15px;font-weight:800;margin:0 0 10px;border:1px solid var(--garis);background:var(--panel);color:var(--teks)}.pdbBtn.utama{background:var(--utama);color:#fff;border-color:transparent}',
      '.pdbH2{font-size:12px;text-transform:uppercase;letter-spacing:1.3px;color:var(--redup);margin:14px 4px 8px;font-weight:700}',
      '.pdbTab{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:var(--panel);border:1px solid var(--garis);border-radius:14px;padding:11px 13px;margin-bottom:8px;color:var(--teks);min-height:56px;box-shadow:var(--bayang)}',
      '.pdbTab .tx{flex:1;min-width:0}.pdbTab b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pdbTab small{display:block;font-size:12px;color:var(--redup);margin-top:2px}.pdbTab .pn{color:var(--redup);font-size:18px}',
      '.pdbAlat{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.pdbSeg{display:flex;gap:3px;background:var(--panel2);border-radius:999px;padding:3px;flex:1;min-width:150px}',
      '.pdbSeg button{flex:1;font-size:12.5px;font-weight:800;padding:7px 6px;border-radius:999px;color:var(--redup);min-height:36px;background:none;border:0}.pdbSeg button.on{background:var(--panel);color:var(--teks);box-shadow:var(--bayang)}',
      '.pdbJml{font-size:12.5px;color:var(--redup);margin:0 2px 8px;line-height:1.4}',
      '.pdbBrs{display:block;width:100%;text-align:left;background:var(--panel);border:1px solid var(--garis);border-radius:14px;padding:10px 12px;margin-bottom:8px;color:var(--teks);box-shadow:var(--bayang)}',
      '.pdbBrs .no{font-size:11px;font-weight:800;color:var(--redup);margin-bottom:3px}',
      '.pdbTbl{overflow:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--garis);border-radius:14px;background:var(--panel);margin-bottom:10px;max-height:62vh}',
      '.pdbTbl table{border-collapse:separate;border-spacing:0;font-size:12.5px;min-width:100%}.pdbTbl th,.pdbTbl td{padding:8px 10px;border-bottom:1px solid var(--garis);text-align:left;white-space:nowrap;max-width:220px;overflow:hidden;text-overflow:ellipsis;vertical-align:top}',
      '.pdbTbl th{position:sticky;top:0;background:var(--panel2);font-weight:800;z-index:2}.pdbTbl td:first-child,.pdbTbl th:first-child{position:sticky;left:0;background:var(--panel);z-index:1;color:var(--redup);font-weight:800}.pdbTbl th:first-child{z-index:3;background:var(--panel2)}',
      '.pdbTbl tr{cursor:pointer}.pdbTbl tbody tr:active td{background:var(--panel2)}',
      '.pdbHal{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;margin:4px 0 12px}.pdbHal button{min-height:46px;border-radius:12px;font-size:14px;font-weight:800;border:1px solid var(--garis);background:var(--panel);color:var(--teks)}.pdbHal button[disabled]{opacity:.4}.pdbHal span{font-size:13px;font-weight:800;color:var(--redup);text-align:center;white-space:nowrap}',
      '.pdbS{color:var(--redup)}.pdbS::after{content:" (samar)";font-size:11px}',
      '.pdbModal{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center}.pdbModal .kt{background:var(--bg);width:100%;max-width:620px;border-radius:22px 22px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.3);max-height:86%;overflow-y:auto}',
      '.pdbModal h3{margin:0 0 2px;font-size:17px;font-weight:900}.pdbModal .sb{font-size:12px;color:var(--redup);font-weight:700;margin-bottom:10px}',
      '.pdbRow{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--garis);font-size:13.5px}.pdbRow:first-of-type{border-top:0}.pdbRow span{color:var(--redup);flex:0 0 40%;word-break:break-word}.pdbRow b{text-align:right;word-break:break-word;flex:1;font-weight:700}',
      '.pdbModal .tb{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.pdbModal .tb button{min-height:50px;border-radius:14px;font-size:15px;font-weight:800;border:0}.pdbModal .tb .batal{background:var(--panel2);color:var(--teks)}.pdbModal .tb .ya{background:var(--utama);color:#fff}',
      '@media (min-width:1000px), (min-width:768px) and (min-height:600px){.pdbModal{align-items:center}.pdbModal .kt{border-radius:22px}}' /* app-lemot-2des (Bugi #11) */,
      /* gaya-a-d2-karyawan-15des */ '.pdbLapis.w3-layar{--panel:var(--w3-kr);--panel2:var(--w3-bg);--teks:var(--w3-tk);--redup:var(--w3-rd);--samar:var(--w3-rd);--garis:var(--w3-gr);--utama:var(--w3-tt);--bg:var(--w3-bg);--bayang:var(--w3-timbul)}.pdbLapis.w3-layar .isian{border:1.5px solid var(--w3-tp);border-radius:16px;background:var(--w3-kr);color:var(--w3-tk);min-height:52px;padding:12px 15px;font-size:16px;font-weight:600;font-family:inherit;box-shadow:0 2px 3px rgba(10,30,70,.1) inset;box-sizing:border-box;max-width:100%}.pdbLapis.w3-layar .isian:focus{outline:3px solid var(--w3-tt);outline-offset:1px}.pdbLapis.w3-layar .tUtama{display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;padding:8px 16px;border-radius:18px;font-weight:800;font-size:15.5px;text-align:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.pdbLapis.w3-layar .tUtama:active{transform:translateY(3px)}.pdbLapis.w3-layar .tUtama:disabled{opacity:.6}.pdbLapis.w3-layar .tKecil{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 14px;border-radius:14px;font-weight:800;font-size:13.5px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.pdbLapis.w3-layar .tKecil:active{transform:translateY(2px)}.pdbLapis.w3-layar .kartu{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:16px 18px;margin:0 0 14px;display:block}.pdbLapis.w3-layar .segar.putar .w3-ik{animation:pdbPutar 1s linear infinite}.pdbLapis.w3-layar .pdbCari{position:relative;gap:10px;margin-bottom:14px}.pdbLapis.w3-layar .pdbCari>.w3-ik{position:absolute;left:15px;top:15px;color:var(--w3-rd);pointer-events:none}.pdbLapis.w3-layar .pdbCari input{min-height:52px;padding-left:46px;border-radius:18px}.pdbLapis.w3-layar .pdbCari button{min-height:52px;min-width:74px;padding:0 16px;border-radius:18px;text-align:center;font-size:15px;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.pdbLapis.w3-layar .pdbCari button:active{transform:translateY(3px)}.pdbLapis.w3-layar .pdbKet,.pdbLapis.w3-layar .pdbJml{font-size:13px;margin:0 4px 12px}.pdbLapis.w3-layar .pdbGrup{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);margin-bottom:12px}.pdbLapis.w3-layar .pdbGrup>button{min-height:68px;padding:12px 16px;gap:13px}.pdbLapis.w3-layar .pdbGrup>button .ik{width:44px;height:44px;border-radius:15px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,var(--pg1),var(--pg2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 -3px 0 rgba(0,0,0,.2) inset,0 8px 12px -6px rgba(8,30,70,.5)}.pdbLapis.w3-layar .pdbGrup>button .ik .w3-ik{width:24px;height:24px}.pdbLapis.w3-layar .pdbGrup>button .nm{font-size:15.5px;font-weight:800}.pdbLapis.w3-layar .pdbGrup>button .jm{min-width:30px;text-align:center;padding:4px 9px;border-radius:99px;background:var(--w3-gr);color:var(--w3-tk);font-size:12.5px}.pdbLapis.w3-layar .pdbGrup .pn .w3-ik{width:20px;height:20px;display:block}.pdbLapis.w3-layar .pdbDb{padding:13px 16px;min-height:64px;border-top:1px solid var(--w3-gr)}.pdbLapis.w3-layar .pdbDb b{font-size:15px}.pdbLapis.w3-layar .pdbDb small{font-size:12.5px}.pdbLapis.w3-layar .pdbChips{gap:6px;margin-top:8px}.pdbLapis.w3-layar .pdbC{font-size:12px;padding:4px 10px;background:var(--w3-gr);color:var(--w3-tk)}.pdbLapis.w3-layar .pdbC.ok{background:#c9f2d9;color:#065c2b}.pdbLapis.w3-layar .pdbC.kng{background:#ffe9b8;color:#7a4700}.pdbLapis.w3-layar .pdbC.mrh{background:#ffd9d9;color:#9b1515}.pdbLapis.w3-layar .pdbInfo{border:0;border-radius:20px;padding:14px 16px;font-size:13.5px;margin-bottom:14px;background:#dfeaff;color:#12305f}.pdbLapis.w3-layar .pdbInfo.kng{background:#fff0cc;color:#5c3600}.pdbLapis.w3-layar .pdbInfo.mrh{background:#ffdede;color:#7c1010}.pdbLapis.w3-layar .pdbStat{font-size:14px;margin:0 4px 10px}.pdbLapis.w3-layar .pdbStat button{min-height:44px;padding:0 14px;border-radius:14px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.pdbLapis.w3-layar .pdbBar{height:12px;border-radius:12px;background:var(--w3-gr);box-shadow:0 2px 3px rgba(10,30,70,.22) inset;margin:0 2px 14px}.pdbLapis.w3-layar .pdbBar i{border-radius:12px;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset}.pdbLapis.w3-layar .pdbHasil{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:16px 18px;margin-bottom:14px}.pdbLapis.w3-layar .pdbHasil .sb{text-transform:none;letter-spacing:0;font-size:12.5px;font-weight:700}.pdbLapis.w3-layar .pdbHasil h4{font-size:17px;font-weight:800}.pdbLapis.w3-layar .pdbF{font-size:13.5px;padding:4px 0}.pdbLapis.w3-layar .pdbAksi{gap:10px;margin-top:12px}.pdbLapis.w3-layar .pdbAksi button{display:flex;align-items:center;justify-content:center;gap:7px;min-height:48px;border:0;border-radius:16px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.pdbLapis.w3-layar .pdbAksi .w3-ik{width:19px;height:19px}.pdbLapis.w3-layar .pdbBtn{min-height:54px;border:0;border-radius:18px;margin:0 0 14px;text-align:center;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.pdbLapis.w3-layar .pdbBtn.utama{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.pdbLapis.w3-layar .pdbBtn:active{transform:translateY(2px)}.pdbLapis.w3-layar .pdbBtn .w3-ik{width:20px;height:20px}.pdbLapis.w3-layar .pdbTabB .w3-meter{margin-top:9px}.pdbTabB .w3-baris .tx b{overflow-wrap:anywhere}.pdbLapis.w3-layar .pdbAlat{gap:10px;margin-bottom:12px}.pdbLapis.w3-layar .pdbSeg{gap:4px;padding:5px;border-radius:18px;background:var(--w3-kr);box-shadow:var(--w3-timbul)}.pdbLapis.w3-layar .pdbSeg button{min-height:44px;border-radius:14px;text-align:center;font-size:13.5px;font-weight:700}.pdbLapis.w3-layar .pdbSeg button.on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 -3px 0 rgba(0,0,0,.25) inset}.pdbLapis.w3-layar .pdbBrs{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);border-radius:20px;padding:13px 16px;margin-bottom:11px}.pdbLapis.w3-layar .pdbBrs .no{font-size:12px;font-weight:700}.pdbLapis.w3-layar :is(.pdbTbl,.pdbVTbl){border:0;border-radius:20px;background:var(--w3-kr);box-shadow:var(--w3-timbul);margin-bottom:14px}.pdbLapis.w3-layar :is(.pdbTbl,.pdbVTbl) thead th:not([data-w]){background:var(--w3-kr2)}.pdbLapis.w3-layar .pdbHal{gap:10px;margin:4px 0 16px}.pdbLapis.w3-layar .pdbHal button{min-height:52px;border:0;border-radius:17px;text-align:center;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.pdbLapis.w3-layar .pdbModal{z-index:8;background:rgba(2,9,22,.62)}.pdbLapis.w3-layar .pdbModal .kt{background:var(--w3-kr);border-radius:28px 28px 0 0;max-width:640px;padding:24px 18px calc(24px + env(safe-area-inset-bottom));box-sizing:border-box;animation:pdbNaik .3s cubic-bezier(.2,.78,.2,1) both}@keyframes pdbNaik{from{transform:perspective(900px) translate3d(0,60%,0) rotateX(-18deg);opacity:0}}.pdbLapis.w3-layar .pdbModal h3{font-size:20px;font-weight:800}.pdbLapis.w3-layar .pdbModal .sb{font-size:13px}.pdbLapis.w3-layar .pdbRow{padding:11px 0;font-size:14.5px}.pdbLapis.w3-layar .pdbModal .tb{gap:10px;margin-top:18px}.pdbLapis.w3-layar .pdbModal .tb button{min-height:56px;border-radius:18px;text-align:center;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.pdbLapis.w3-layar .pdbModal .tb .ya{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}@media (prefers-reduced-motion:reduce){.pdbLapis.w3-layar .pdbModal .kt{animation:none}}@media (min-width:1000px),(min-width:768px) and (min-height:600px){.pdbLapis.w3-layar .pdbModal .kt{border-radius:28px}}@media (min-width:900px){.pdbDua{columns:2;column-gap:14px}.pdbDua>*{break-inside:avoid}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  function kepala() {
    var kb = 'data-p="kembali"';
    if (layar === 'db') {
      var d = DB && (DB.db || DB.x), n = DB && DB.tabs ? DB.tabs.length : 0, bar = DB && DB.tabs ? DB.tabs.reduce(function (a, t) { return a + (Number(t.baris) || 0); }, 0) : 0;
      return W.kepala({ judul: d ? d.n : 'Database', kecil: 'Database', kembali: kb, gambar: 'database', ikon: 'database', label: DB && DB.tabs ? n + ' tab aktif' : 'Isi database', angkaHtml: '<b>' + (DB && DB.tabs ? angka(bar) + ' baris' : DB && DB.galat ? 'Belum terbuka' : 'Memuat…') + '</b>' });
    }
    if (layar === 'tab') return W.kepala({ judul: T ? T.tab : '', kecil: T && T.dbn ? T.dbn : 'Database', kembali: kb, pendek: 1 });
    var A = (D && D.db) || [], nA = A.filter(function (x) { return x.st === 'arsip'; }).length, penuh = level() === 'penuh';
    return W.kepala({ judul: 'Database', kecil: penuh ? 'Semua database WHL, baca saja' : 'Database WHL, baca saja', kembali: kb, gambar: 'database', ikon: 'database', label: D ? 'Database aktif' : 'Daftar database', angkaHtml: '<b>' + (D ? A.length - nA : galat ? 'Belum termuat' : 'Memuat…') + '</b>',
      isiHtml: D ? W.palang([[A.length - nA, '#4fdc92', 'aktif'], [nA, '#ffd35c', 'arsip']]) : '', kananHtml: H ? '' : '<button type="button" class="w3-bulat segar' + (memuat ? ' putar' : '') + '" data-p="segar" aria-label="Muat ulang">' + W.ikon('segar') + '</button>' });
  }
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      pasangGaya(); LAYAR = ''; DALAM = 0;
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis pdbLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('submit', kirimForm);
    }
    lapisEl.classList.toggle('pdbLebar', layar === 'tab');
    var gulir = lapisEl.querySelector('.w3-gulir'), y = gulir ? gulir.scrollTop : 0, a = LAYAR ? TINGKAT[layar] - TINGKAT[LAYAR] : 0, pindah = !!LAYAR && LAYAR !== layar; LAYAR = layar;
    var gambar = function () { lapisEl.innerHTML = '<div class="w3-gulir">' + kepala() + '<main class="w3-isi' + (layar === 'tab' ? '' : ' w3-naik') + '" style="padding-bottom:calc(30px + env(safe-area-inset-bottom))">' + (layar === 'db' ? isiDb() : layar === 'tab' ? isiTab() : isiUtama()) + '</main></div>' + (MODAL ? htmlModal() : ''); };
    if (a > 0) { DALAM++; W.ganti(lapisEl, gambar, { arah: 'maju', dari: DARI }); } else if (a < 0 && DALAM > 0) { DALAM--; W.ganti(lapisEl, gambar, { arah: 'mundur' }); } else gambar();
    DARI = null; var g2 = lapisEl.querySelector('.w3-gulir'); if (g2 && !pindah) g2.scrollTop = y; W.paralaks(lapisEl);
  }
  function keAtas() { var g = lapisEl && lapisEl.querySelector('.w3-gulir'); if (g) g.scrollTop = 0; }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); urutanCari++; H = null; DB = null; T = null; MODAL = null; if (CTX && CTX.perbarui) CTX.perbarui(); }
  function kembali() {
    if (!lapisEl) return false;
    if (MODAL) { MODAL = null; lapis(); return true; }
    if (layar === 'tab') { var dariCari = T && T.dariCari; T = null; layar = dariCari || !DB ? 'utama' : 'db'; lapis(); return true; }
    if (layar === 'db') { layar = 'utama'; DB = null; lapis(); return true; }
    if (H) { urutanCari++; H = null; lapis(); return true; }
    tutup(); return true;
  }

  /* ---------- buka & muat ---------- */
  function buka(ctx) {
    CTX = ctx || CTX;
    if (!boleh()) { roti('Menu Database khusus pimpinan yang ditunjuk.'); return; }
    layar = 'utama'; lapis(); if (!D) muat(false);
  }
  function muat() {
    var saya = ++urutan; memuat = true; galat = ''; if (lapisEl) lapis();
    return panggil('daftar', {}, 45000).then(function (h) {
      if (saya !== urutan) return; memuat = false;
      if (!h || !h.ok) { galat = (h && h.pesan) || 'Daftar database belum bisa dimuat.'; if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); }
      else D = h;
      if (lapisEl) lapis();
    }).catch(function (e) { if (saya !== urutan) return; memuat = false; galat = (e && e.message) || 'Sinyal putus. Coba lagi.'; if (lapisEl) lapis(); });
  }
  function cariDb(k) { return D && (D.db || []).filter(function (x) { return x.k === k; })[0] || null; }
  function bukaSheet(url) {
    if (!url) return; if (navigator.onLine === false) { roti('Tidak ada internet.'); return; }
    var ios = false; try { ios = !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios'); } catch (e) { /* */ }
    var w = null;
    if (!ios) { try { w = window.open(url, '_blank'); if (w) { try { w.opener = null; } catch (e2) { /* */ } } } catch (e) { w = null; } } /* APK: jendela baru -> app Google Sheets / Chrome dengan akun Google HP */
    if (!w && CTX && CTX.bukaWeb) CTX.bukaWeb(url);
  }

  /* ---------- UTAMA: cari + daftar per kelompok ---------- */
  function htmlLevel() {
    return level() === 'penuh' ? W.pesan('baik', 'Akses penuh', 'Semua kolom tampil. Tidak bisa mengubah data.') : W.pesan('awas', 'Akses lihat', 'Kolom pribadi (NIK KTP, alamat, rekening, gaji, no HP) disamarkan.');
  }
  function kotakCari(id, idIsi, t, v, label, tombol) { return '<form class="pdbCari" id="' + id + '" autocomplete="off">' + W.ikon('cari') + '<input type="search" class="isian" id="' + idIsi + '" placeholder="' + t + '" value="' + esc(v) + '" enterkeyhint="search" aria-label="' + label + '"><button type="submit">' + tombol + '</button></form>'; }
  function grup(k, n, jml, isi, no) { var w = WG[no % WG.length], b = !!BUKA[k]; return '<div class="pdbGrup' + (b ? ' buka' : '') + '" style="--pg1:' + w[0] + ';--pg2:' + w[1] + '"><button type="button" data-p="grup:' + esc(k) + '" aria-expanded="' + b + '"><span class="ik">' + W.ikon(GB[k] || 'kertas') + '</span><span class="nm">' + esc(n) + '</span><span class="jm">' + jml + '</span><span class="pn">' + W.ikon('kanan') + '</span></button>' + (b ? isi() : '') + '</div>'; }
  function satuDb(x) { return '<button type="button" class="pdbDb" data-p="db:' + esc(x.k) + '"><b>' + esc(x.n) + '</b><small>' + esc(x.ket) + (x.pm ? ' · ' + esc(x.pm) : '') + '</small><span class="pdbChips">' + chipSt(x) + '</span></button>'; }
  function chipSt(x) {
    if (x.st === 'arsip') return '<span class="pdbC">Arsip · diubah ' + esc(x.diubah || '-') + '</span>'; /* app-database-visual-25nov */
    if (x.st === 'belum') return '<span class="pdbC">Belum terhubung</span>';
    if (x.st === 'kunci') return '<span class="pdbC mrh">Khusus akses penuh</span>';
    if (x.st === 'file') return '<span class="pdbC kng">Excel · buka di Drive</span>';
    return (x.sens ? '<span class="pdbC mrh">Sensitif</span>' : '') + (x.cari ? '<span class="pdbC ok">Ikut dicari</span>' : '<span class="pdbC">Buka saja</span>') + (x.diubah ? '<span class="pdbC">diubah ' + esc(x.diubah) + '</span>' : '');
  }
  function isiDaftar() {
    if (!D) return galat ? W.gagal({ ket: galat, tombol: { t: 'Coba lagi', attr: 'data-p="segar"' } }) : W.memuat(4);
    return '<div class="pdbKet">Aktif = diubah dalam 30 hari. Ketuk kelompok untuk melihat isinya.</div><div class="pdbDua">' /* app-database-visual-25nov: aktif saja, arsip terlipat */
      + (D.grup || []).map(function (g, no) {
        var L = (D.db || []).filter(function (x) { return x.g === g.k && x.st !== 'arsip'; }); if (!L.length) return '';
        return grup(g.k, g.n, L.length, function () { return L.map(satuDb).join(''); }, no);
      }).join('')
      + grupArsip() /* app-database-visual-25nov */
      + '</div><div class="pdbKet" style="margin-top:12px">Dibaca langsung dari Google Sheet aslinya. Menambah atau mengubah data tetap lewat menunya masing-masing.</div>';
  }
  function grupArsip() { /* app-database-visual-25nov: database lama / tidak diubah > 30 hari */
    var A = (D && D.db || []).filter(function (x) { return x.st === 'arsip'; }); if (!A.length) return '';
    return grup('_arsip', 'Arsip (tidak aktif)', A.length, function () { return A.map(satuDb).join(''); }, 5);
  }
  function isiUtama() {
    return '<div class="w3-kotak" data-w3u style="padding:14px 14px 4px">' + kotakCari('pdbForm', 'pdbQ', 'Cari…', Q, 'Cari di semua database', 'Cari') + (H ? '' : '<div class="pdbKet">Contoh: <b>1127</b>, <b>WHL-01003</b>, nama driver, nomor DO atau tiket.</div>') + '</div>'
      + (H ? '<div id="pdbHasil">' + htmlHasil() + '</div>' : isiDaftar() + htmlLevel());
  }

  /* ---------- HASIL CARI ---------- */
  function hl(teks, q) {
    var t = String(teks == null ? '' : teks), tok = String(q || '').trim().split(/\s+/).filter(function (w) { return w.length >= 2; });
    if (!tok.length) return esc(t);
    var re = new RegExp('(' + tok.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'gi');
    return t.split(re).map(function (p, i) { return i % 2 ? '<mark class="pdbM">' + esc(p) + '</mark>' : esc(p); }).join(''); /* sorot di teks asli lalu escape: entity tidak rusak */
  }
  function htmlHasil() {
    var h = H, pr = h.target ? Math.min(100, Math.round(100 * h.dicari / h.target)) : 4;
    var dbAda = {}; h.list.forEach(function (x) { dbAda[x.db] = 1; });
    var st = h.selesai
      ? '<div class="pdbStat"><span>' + (h.list.length ? '<b>' + h.list.length + ' hasil</b> di ' + Object.keys(dbAda).length + ' database' : 'Tidak ada yang cocok') + ' untuk “' + esc(h.q) + '”</span><span class="sp"></span><button type="button" data-p="tutupHasil">Tutup</button></div>'
      : '<div class="pdbStat"><span class="pdbPutarK"></span><span>Mencari… ' + (h.target ? h.dicari + '/' + h.target + ' tab' : '') + ' · ' + h.list.length + ' hasil</span><span class="sp"></span><button type="button" data-p="batalCari">Berhenti</button></div><div class="pdbBar"><i style="width:' + pr + '%"></i></div>';
    return st + (h.galat ? '<div class="pdbInfo mrh">' + esc(h.galat) + '</div>' : '')
      + h.list.map(function (x, i) {
        return '<div class="pdbHasil"><div class="sb">' + esc(x.dbn) + ' · ' + esc(x.tab) + ' · baris ' + esc(x.r) + '</div><h4>' + hl(x.judul || '(tanpa judul)', h.q) + '</h4>'
          + (x.isi || []).map(function (f) { return '<div class="pdbF"><span>' + esc(f[0]) + '</span><b>' + hl(f[1], h.q) + '</b></div>'; }).join('')
          + '<div class="pdbAksi"><button type="button" data-p="hTab:' + i + '">' + W.ikon('kertas') + 'Lihat di tab</button><button type="button" data-p="hSheet:' + i + '">' + W.ikon('layar') + 'Buka sheet</button></div></div>';
      }).join('')
      + (h.selesai && !h.list.length && !h.galat ? W.kosong({ gambar: 'database', judul: 'Tidak ada yang cocok', ket: 'Coba kata lain (mis. angka lambung saja), atau buka database-nya lalu saring per tab.' }) : '')
      + (h.penuh ? '<div class="pdbInfo kng">Hasil dibatasi ' + (h.maks || 60) + '. Ketik lebih lengkap supaya lebih tepat.</div>' : '')
      + (h.gagal.length ? '<div class="pdbInfo kng">Tidak bisa dibuka: ' + esc(h.gagal.join(', ')) + '</div>' : '')
      + (h.selesai ? '<div class="pdbKet">Dicari di ' + angka(h.baris || 3000) + ' baris terbaru tiap tab. Data lebih lama: buka database → tab → saring.</div>' : '');
  }
  function gambarHasil() { var el = lapisEl && lapisEl.querySelector('#pdbHasil'); if (el && H) el.innerHTML = htmlHasil(); else if (lapisEl) lapis(); }
  function cari(q) {
    q = String(q || '').trim(); Q = q;
    if (rapat(q).length < 3) { roti('Ketik minimal 3 huruf / angka.'); return; }
    var saya = ++urutanCari; H = { q: q, list: [], selesai: false, dicari: 0, target: 0, gagal: [], galat: '' }; layar = 'utama'; lapis(); keAtas();
    var inp = lapisEl && lapisEl.querySelector('#pdbQ'); if (inp) inp.blur();
    (function langkah(mulai, n) {
      panggil('cari', { q: q, mulai: mulai, sudah: H.list.length }, 60000).then(function (h) {
        if (saya !== urutanCari || !H) return;
        if (!h || !h.ok) { H.galat = (h && h.pesan) || 'Pencarian gagal.'; H.selesai = true; gambarHasil(); if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
        H.list = H.list.concat(h.hasil || []); H.gagal = H.gagal.concat(h.gagal || []); H.dicari = h.dicari; H.target = h.target; H.penuh = h.penuh; H.maks = h.maks; H.baris = h.baris;
        if (h.selesai || n >= 20 || h.lanjut < 0) H.selesai = true;
        gambarHasil();
        if (!H.selesai) langkah(h.lanjut, n + 1);
      }).catch(function (e) { if (saya !== urutanCari || !H) return; H.galat = ((e && e.message) || 'Sinyal putus.') + ' Hasil di bawah belum lengkap.'; H.selesai = true; gambarHasil(); });
    })(0, 1);
  }

  /* ---------- DB: daftar tab ---------- */
  function isiDb() {
    if (!DB || DB.memuat) return W.memuat(4);
    if (DB.galat) return W.gagal({ ket: DB.galat, tombol: DB.x && DB.x.url ? { t: 'Buka sheet asli', attr: 'data-p="dbSheet"' } : null });
    var d = DB.db, L = DB.tabs || [], maks = Math.max.apply(null, L.map(function (t) { return Number(t.baris) || 0; }).concat([1]));
    return '<div class="w3-kotak" data-w3u><p style="margin:0 0 14px;font-size:14px;line-height:1.5">' + esc(d.ket) + (d.pm ? ' · pemilik ' + esc(d.pm) : '') + '</p><button type="button" class="pdbBtn utama" style="margin:0" data-p="dbSheet">' + W.ikon('layar') + 'Buka sheet asli</button></div>'
      + (L.length ? '<div class="w3-kisi">' + L.map(function (t, i) { return '<div class="pdbTabB">' + W.kartu({ attr: 'data-p="tab:' + i + '"', tanpaFoto: 1, nama: t.n, ket: angka(t.baris) + ' baris · ' + angka(t.kolom) + ' kolom', isiHtml: W.meter({ persen: 100 * (Number(t.baris) || 0) / maks }) }) + '</div>'; }).join('') + '</div>' : W.kosong({ gambar: 'database', judul: 'Tidak ada tab aktif' }))
      + (DB.arsip && DB.arsip.length ? '<div style="margin-top:14px">' + grup('_tabArsip', 'Tab arsip, kosong, atau bulan lalu', DB.arsip.length, function () { return DB.arsip.map(function (t, i) { return '<button type="button" class="pdbDb" data-p="tabA:' + i + '"><b>' + esc(t.n) + '</b><small>' + angka(t.baris) + ' baris</small></button>'; }).join(''); }, 5) + '</div>' : ''); /* app-database-visual-25nov */
  }
  function bukaDb(k) {
    var x = cariDb(k); if (!x) return;
    if (x.st === 'file') { bukaSheet(x.url); return; }
    if (x.st === 'kunci') { roti('Database ini khusus akses penuh.'); return; }
    if (x.st === 'belum') { roti('Database ini belum terhubung di server.'); return; }
    DB = { memuat: true, x: x }; layar = 'db'; lapis(); keAtas();
    panggil('tab', { k: k }, 45000).then(function (h) {
      if (!DB || DB.x !== x) return;
      if (!h || !h.ok) { DB = { galat: (h && h.pesan) || 'Tab belum bisa dimuat.', x: x }; if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); }
      else DB = { x: x, db: h.db, tabs: h.tabs || [], arsip: h.arsip || [] }; /* app-database-visual-25nov */
      if (lapisEl && layar === 'db') lapis();
    }).catch(function (e) { if (DB && DB.x === x) { DB = { galat: (e && e.message) || 'Sinyal putus.', x: x }; if (lapisEl) lapis(); } });
  }

  /* ---------- TAB: isi tabel (saring, halaman) ---------- */
  function bukaTab(k, tab, dbn, cari, dariCari) {
    T = { k: k, tab: tab, dbn: dbn, cari: cari || '', ketik: cari || '', hal: 0, lama: false, data: null, memuat: true, galat: '', dariCari: !!dariCari, urut: 0, vis: null, visMemuat: false, vb: null, vSaring: '', vCap: null, sorot: 0 }; /* app-database-visual-25nov */
    if (!MODE) MODE = sempit() ? 'kartu' : 'tabel';
    layar = 'tab'; lapis(); keAtas(); muatVis();
  }
  /* app-database-visual-25nov: baca tab seperti sheet (aksi 'lihat'); daftar panjang / server lama -> 'isi' berhalaman */
  function muatVis() {
    var t = T; if (!t) return; if (!window.WHL_PDB_VIS) { muatTab(); return; }
    t.visMemuat = true; t.galat = ''; if (lapisEl) lapis();
    panggil('lihat', { k: t.k, tab: t.tab }, 60000).then(function (h) {
      if (T !== t) return; t.visMemuat = false;
      if (h && h.ok) {
        t.vis = h; if (t.cari) t.vSaring = t.cari;
        var bi = -1; (h.blok || []).forEach(function (b, i) { if (bi < 0 && b.pakaiIsi) bi = i; });
        if (bi >= 0) { t.vb = bi; muatTab(); return; }
        if (!(h.blok || []).some(function (b) { return b.kol && b.kol.length; })) { t.vis = null; muatTab(); return; }
        t.memuat = false;
      } else if (h && h.login === false) { if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      else if (!h || /belum dipasang|Aksi tidak dikenal/.test(h.pesan || '')) { muatTab(); return; }
      else t.galat = h.pesan || 'Tab belum bisa dimuat.';
      if (lapisEl && layar === 'tab') lapis();
    }).catch(function () { if (T !== t) return; t.visMemuat = false; muatTab(); });
  }
  function muatTab() {
    if (!T) return; var t = T, saya = ++t.urut; t.memuat = true; t.galat = ''; if (lapisEl) lapis();
    panggil('isi', { k: t.k, tab: t.tab, hal: t.hal, cari: t.cari, lama: t.lama }, 60000).then(function (h) {
      if (T !== t || saya !== t.urut) return; t.memuat = false;
      if (!h || !h.ok) { t.galat = (h && h.pesan) || 'Isi tab belum bisa dimuat.'; if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); }
      else { t.data = h; t.hal = h.hal; }
      if (lapisEl && layar === 'tab') { lapis(); keAtas(); }
    }).catch(function (e) { if (T !== t) return; t.memuat = false; t.galat = (e && e.message) || 'Sinyal putus. Coba lagi.'; if (lapisEl) lapis(); });
  }
  function kolomTerisi(d) { var ada = d.kolom.map(function () { return false; }); d.baris.forEach(function (b) { b.v.forEach(function (s, i) { if (String(s || '').trim()) ada[i] = true; }); }); return ada; }
  function isiTab() {
    var t = T; if (!t) return '';
    if (window.WHL_PDB_VIS && (t.visMemuat || (t.vis && t.vis.ok))) { /* app-database-visual-25nov */
      if (t.visMemuat) return W.memuat(3);
      var V = window.WHL_PDB_VIS, bV = t.vis.blok[t.vb || 0], atasV = V.atas(t.vis, t);
      if (!(bV && bV.pakaiIsi)) return atasV + V.bawah(t.vis, t) + '<button type="button" class="pdbBtn" data-p="tabSheet">' + W.ikon('layar') + 'Buka tab ini di sheet</button>';
      t._atasV = atasV;
    }
    var d = t.data;
    var alat = kotakCari('pdbFormTab', 'pdbQTab', 'Saring di tab ini…', t.ketik, 'Saring isi tab', 'Saring')
      + '<div class="pdbAlat"><div class="pdbSeg"><button type="button" data-p="urut:baru" class="' + (!t.lama ? 'on' : '') + '">Terbaru</button><button type="button" data-p="urut:lama" class="' + (t.lama ? 'on' : '') + '">Terlama</button></div>'
      + '<div class="pdbSeg"><button type="button" data-p="mode:kartu" class="' + (MODE === 'kartu' ? 'on' : '') + '">Kartu</button><button type="button" data-p="mode:tabel" class="' + (MODE === 'tabel' ? 'on' : '') + '">Tabel</button></div></div>';
    if (t.galat) return alat + W.gagal({ ket: t.galat, tombol: { t: 'Coba lagi', attr: 'data-p="ulangTab"' } });
    if (!d) return alat + W.memuat(4);
    var awal = d.total ? d.hal * d.per + 1 : 0, akhir = Math.min(d.total, (d.hal + 1) * d.per);
    var info = '<div class="pdbJml">' + (t.memuat ? 'Memuat… · ' : '') + (d.cari ? 'Cocok “' + esc(d.cari) + '”: ' : '') + (d.total ? 'baris ' + angka(awal) + '–' + angka(akhir) + ' dari ' + angka(d.total) : 'tidak ada baris') + (d.terpotong ? ' · saringan di ' + angka(5000) + ' baris terbaru' : '') + (d.kolomLebih ? ' · 40 kolom pertama' : '') + '</div>';
    var ada = kolomTerisi(d), isi;
    if (!d.baris.length) isi = W.kosong({ gambar: 'database', judul: d.cari ? 'Tidak ada baris yang cocok' : 'Tab ini kosong' });
    else if (MODE === 'tabel') {
      isi = '<div class="pdbTbl"><table><thead><tr><th>#</th>' + d.kolom.map(function (k, i) { return ada[i] ? '<th title="' + esc(k.n) + '">' + esc(k.n) + (k.s ? ' (samar)' : '') + '</th>' : ''; }).join('') + '</tr></thead><tbody>'
        + d.baris.map(function (b, j) { return '<tr data-p="baris:' + j + '"><td>' + esc(b.r) + '</td>' + b.v.map(function (s, i) { return ada[i] ? '<td' + (d.kolom[i].s ? ' class="pdbS"' : '') + '>' + (d.cari ? hl(s, d.cari) : esc(s)) + '</td>' : ''; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    } else {
      isi = d.baris.map(function (b, j) {
        var f = [], n = 0;
        for (var i = 0; i < b.v.length && n < 5; i++) if (String(b.v[i] || '').trim()) { f.push('<div class="pdbF"><span>' + esc(d.kolom[i].n) + '</span><b' + (d.kolom[i].s ? ' class="pdbS"' : '') + '>' + (d.cari ? hl(b.v[i], d.cari) : esc(b.v[i])) + '</b></div>'); n++; }
        return '<button type="button" class="pdbBrs" data-p="baris:' + j + '"><div class="no">Baris ' + esc(b.r) + ' · ketuk untuk semua kolom</div>' + f.join('') + '</button>';
      }).join('');
    }
    var pager = d.jmlHal > 1 ? '<div class="pdbHal"><button type="button" data-p="hal:-1"' + (d.hal <= 0 || t.memuat ? ' disabled' : '') + '>Sebelumnya</button><span>Hal ' + (d.hal + 1) + ' / ' + angka(d.jmlHal) + '</span><button type="button" data-p="hal:1"' + (d.hal >= d.jmlHal - 1 || t.memuat ? ' disabled' : '') + '>Berikutnya</button></div>' : '';
    return (t._atasV || '') + alat + info + isi + pager + '<button type="button" class="pdbBtn" data-p="tabSheet">' + W.ikon('layar') + 'Buka tab ini di sheet</button>';
  }

  /* ---------- MODAL detail baris ---------- */
  function htmlModal() {
    var m = MODAL; if (m.vis) return htmlModalVis(m.vis); /* app-database-visual-25nov */
    var d = T && T.data, b = d && d.baris[m.j]; if (!b) return '';
    return '<div class="pdbModal" data-p="latarModal"><div class="kt" role="dialog" aria-modal="true"><h3>Baris ' + esc(b.r) + '</h3><div class="sb">' + esc(T.dbn) + ' · ' + esc(T.tab) + '</div>'
      + d.kolom.map(function (k, i) { var s = String(b.v[i] || ''); return s.trim() ? '<div class="pdbRow"><span>' + esc(k.n) + '</span><b' + (k.s ? ' class="pdbS"' : '') + '>' + esc(s) + '</b></div>' : ''; }).join('')
      + '<div class="tb"><button type="button" class="batal" data-p="tutupModal">Tutup</button><button type="button" class="ya" data-p="barisSheet">Buka di sheet</button></div></div></div>';
  }
  function urlBaris(r) { var d = T && (T.data || T.vis); return d && d.url ? d.url + '&range=A' + r : ''; }
  function htmlModalVis(x) { /* app-database-visual-25nov: rincian 1 baris tabel visual, nama kolom = header asli bertingkat */
    return '<div class="pdbModal" data-p="latarModal"><div class="kt" role="dialog" aria-modal="true"><h3>' + esc(x.v[0] || ('Baris ' + x.r)) + '</h3><div class="sb">' + esc(T.dbn) + ' · ' + esc(T.tab) + ' · baris ' + esc(x.r) + '</div>'
      + x.kol.map(function (k, i) { var s = String(x.v[i] || ''); return s.trim() ? '<div class="pdbRow"><span>' + esc(k.n) + '</span><b' + (k.s ? ' class="pdbS"' : '') + '>' + esc(s) + '</b></div>' : ''; }).join('')
      + '<div class="tb"><button type="button" class="batal" data-p="tutupModal">Tutup</button><button type="button" class="ya" data-p="barisSheet">Buka di sheet</button></div></div></div>';
  }

  /* ---------- event ---------- */
  function kirimForm(ev) {
    ev.preventDefault();
    var f = ev.target;
    if (f.id === 'pdbForm') { var i = f.querySelector('#pdbQ'); cari(i ? i.value : Q); return; }
    if (f.id === 'pdbFormVis' && T && T.vis) { var iv = f.querySelector('#pdbQVis'); T.vSaring = iv ? iv.value.trim() : ''; if (iv) iv.blur(); var ev2 = lapisEl.querySelector('#pdbVisTbl'); if (ev2) ev2.innerHTML = window.WHL_PDB_VIS.tabel(T.vis, T); return; } /* app-database-visual-25nov */
    if (f.id === 'pdbFormTab' && T) { var j = f.querySelector('#pdbQTab'); T.cari = String(j ? j.value : T.ketik).trim(); T.ketik = T.cari; T.hal = 0; if (j) j.blur(); muatTab(); }
  }
  function ketik(ev) { var t = ev.target; if (t.id === 'pdbQ') Q = t.value; else if (t.id === 'pdbQTab' && T) T.ketik = t.value; else if (t.id === 'pdbQVis' && T && T.vis) { T.vSaring = t.value; var el = lapisEl.querySelector('#pdbVisTbl'); if (el) el.innerHTML = window.WHL_PDB_VIS.tabel(T.vis, T); } } /* nilai kolom tidak diubah saat mengetik (aman di keyboard HP) */
  function klik(ev) {
    var b = ev.target.closest('[data-p]'); if (!b || !lapisEl || !lapisEl.contains(b)) return;
    var d = b.getAttribute('data-p'), i = d.indexOf(':'), n = i < 0 ? d : d.slice(0, i), v = i < 0 ? '' : d.slice(i + 1);
    if (n === 'latarModal') { if (ev.target === b) { MODAL = null; lapis(); } return; }
    if (n === 'kembali') { kembali(); return; }
    if (n.charAt(0) === 'v' && window.WHL_PDB_VIS && T && T.vis) { /* app-database-visual-25nov */
      if (n === 'vbaris') { var pv = v.split(':'), rv = window.WHL_PDB_VIS.rincian(T.vis, Number(pv[0]), Number(pv[1])); if (rv) { MODAL = { vis: rv }; lapis(); } return; }
      var hv = window.WHL_PDB_VIS.klik(n, v, T); if (hv === 'diam') return; if (hv) { lapis(); return; }
    }
    if (n === 'tabA') { var ta = DB && DB.arsip && DB.arsip[Number(v)]; if (ta) bukaTab(DB.db.k, ta.n, DB.db.n, '', false); return; } /* app-database-visual-25nov */
    if (n === 'segar') { muat(true); return; }
    if (n === 'grup') { BUKA[v] = !BUKA[v]; lapis(); return; }
    if (n === 'db') { DARI = b; bukaDb(v); return; }
    if (n === 'dbSheet') { bukaSheet((DB && DB.db && DB.db.url) || (DB && DB.x && DB.x.url)); return; }
    if (n === 'tab') { DARI = b.closest('.w3-kartu') || b; var tb = DB && DB.tabs && DB.tabs[Number(v)]; if (tb) bukaTab(DB.db.k, tb.n, DB.db.n, '', false); return; }
    if (n === 'tutupHasil' || n === 'batalCari') { urutanCari++; if (n === 'tutupHasil') H = null; else if (H) { H.selesai = true; H.galat = H.galat || 'Pencarian dihentikan. Hasil belum lengkap.'; } lapis(); return; }
    if (n === 'hTab') { var x = H && H.list[Number(v)]; if (x) { bukaTab(x.db, x.tab, x.dbn, H.q, true); if (T) T.sorot = x.r; } return; }
    if (n === 'hSheet') { var y = H && H.list[Number(v)]; if (y) bukaSheet(y.url); return; }
    if (n === 'urut' && T) { T.lama = v === 'lama'; T.hal = 0; muatTab(); return; }
    if (n === 'mode') { MODE = v === 'tabel' ? 'tabel' : 'kartu'; lapis(); return; }
    if (n === 'hal' && T && T.data && !T.memuat) { T.hal = Math.max(0, Math.min(T.data.jmlHal - 1, T.data.hal + Number(v))); muatTab(); return; }
    if (n === 'ulangTab') { if (T && !T.data && !T.vis) muatVis(); else muatTab(); return; }
    if (n === 'tabSheet') { bukaSheet(T && ((T.data && T.data.url) || (T.vis && T.vis.url))); return; }
    if (n === 'baris') { MODAL = { j: Number(v) }; lapis(); return; }
    if (n === 'tutupModal') { MODAL = null; lapis(); return; }
    if (n === 'barisSheet') { var bb = T && T.data && T.data.baris[MODAL ? MODAL.j : -1]; if (MODAL && MODAL.vis) bb = { r: MODAL.vis.r }; if (bb) bukaSheet(urlBaris(bb.r)); return; }
  }
  /** Keluar / ganti akun: buang semua data dari memori. */
  function lupakan() { urutan++; urutanCari++; D = null; H = null; DB = null; T = null; MODAL = null; Q = ''; galat = ''; BUKA = {}; if (lapisEl) { try { lapisEl.remove(); } catch (e) { /* */ } lapisEl = null; } }

  window.WHL_PDB = { boleh: boleh, level: level, buka: buka, kembali: kembali, lupakan: lupakan,
    _uji: { hl: hl, isi: function (d) { D = d; }, html: function () { return isiUtama(); }, hasil: function (h) { H = h; return htmlHasil(); }, tab: function (t) { T = t; MODE = MODE || 'kartu'; return isiTab(); }, mode: function (m) { MODE = m; } } };
})();
