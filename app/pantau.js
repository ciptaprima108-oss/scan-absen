/* WHL App — RUANG PANTAU (owner / direksi, LIHAT SAJA) — peran-pantau-owner-28nov (Armand, 28-29 Nov 2026; permintaan Pak Fanza).
 * REVISI 1 (29 Nov, Pak Fanza: "bikin lebih bagus seperti aplikasi WHL, ada bannernya, pop up dan efek 3D, forum umum, poin WHL"):
 *   banner geser gaya Beranda App WHL (kelas .bnrKotak/.bnr tema-whl.css), kartu menu timbul 3D (miring mengikuti jari / mouse, bayangan berlapis,
 *   muncul bertahap), rincian dibuka sebagai LEMBAR BAWAH beranimasi (bukan pindah halaman), Forum Umum (baca saja) dan Poin WHL (baca saja).
 *   Tanpa pustaka 3D: CSS transform + requestAnimationFrame. prefers-reduced-motion / mode hemat = semua gerak dimatikan.
 * Akun berperan "pantau" (OWN-xxx / DIR-xxx, bukan karyawan) langsung masuk layar ini; menu staf, ringkasan real-time, absen, forum tulis,
 * notifikasi, setelan TIDAK dimuat (app.js mulaiApp berhenti di sini). Tidak ada tombol ubah / simpan / kirim; server juga menolak semua fungsi
 * selain pusatPantau (baca saja) dan pusatGantiPin (PIN sendiri): DASHBOARD Pantau.gs pantauGerbang_ + pantauSaringToken_.
 * Forum dibaca LEWAT SERVER (akun pantau tidak pernah masuk Firebase), jadi memang tidak ada jalan untuk mengirim pesan / reaksi.
 * gaya-a-pantau-15des (Vanesa 15 Des; gaya A "Brankas biru"): beranda dan semua lembar memakai pustaka whl3d.js (kepala bergambar dengan angka utama, kartu timbul, grafik pustaka).
 *   Rincian TETAP lembar bawah seperti permintaan Pak Fanza. Panggilan server, hak lihat saja, dan semua angka TIDAK berubah.
 * pantau-gaya-apk-26des (Pak Fanza: "yang APK WHL sekarang udah keren, ikutin yang APK sekarang"; "liatin yang Trintin aja CPS dan WHL"):
 *   Beranda owner tidak punya layar sendiri lagi, tetapi memakai kepala Beranda App yang asli (#kpl: truk, ekskavator, lampion, cuaca), kartu .hiKartu, plakat WHL_KESIAPAN, dan grid ikon .ly.
 *   Tombol karyawan (cari, kotak masuk, site, bilah bawah) disembunyikan lewat html.pntMode dan dikembalikan saat keluar. app.js tidak menggambar Beranda karyawan selama mode ini.
 * pantau-cepat-gps-26des (Pak Fanza: "kenapa lama betul, samain seperti APK WHL; GPS masukkan"): angka terakhir disimpan di HP (per akun, dihapus saat Keluar) dan langsung tampil,
 *   angka baru menyusul diam-diam. Menu GPS = layar GPS App (WHL_GPSAPP), disaring server jadi Trintin WHL + CPS saja.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, R = function () { return window.WHL_RASA; };
  var CTX = null, el = null, lembar = null, layar = '', MENU = null, menuMuat = false, menuGalat = '', DATA = {}, MUAT = {}, GALAT = {}, LAP = null, lapMuat = '';
  var POIN = { minggu: 'lalu', papan: 'driver' };
  var JUDUL = { ringkasan: 'Ringkasan hari tambang', armada: 'Kesiapan armada', produktivitas: 'Produktivitas', solar: 'Solar', laba: 'Hasil hauling', kpi: 'KPI ringkas per divisi', safety: 'Safety', laporan: 'Laporan PDF', forum: 'Forum umum', poin: 'Poin WHL', lap: 'Laporan' };
  var ST = { hijau: ['Baik', 'hijau'], kuning: ['Waspada', ''], merah: ['Perlu tindakan', 'merah'], netral: ['Belum ada data', 'abu'] };
  var GB = { ringkasan: 'grafik', armada: 'trukWhl', produktivitas: 'proyeksi', solar: 'solar', laba: 'laba', kpi: '', safety: 'insiden', laporan: 'dokumen', lap: 'dokumen', forum: 'forum', poin: 'peringkat' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function ang(n, d) { if (n == null || n === '' || !isFinite(Number(n))) return '–'; return Number(n).toLocaleString('id-ID', { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: 0 }); }
  function rp(n) { if (n == null || !isFinite(Number(n))) return '–'; var x = Number(n), a = Math.abs(x), s = x < 0 ? '−' : '';
    if (a >= 1e9) return s + 'Rp ' + ang(a / 1e9, 2) + ' M'; if (a >= 1e6) return s + 'Rp ' + ang(a / 1e6, 1) + ' jt'; return s + 'Rp ' + ang(a); }
  function pct(n) { return n == null ? '–' : ang(n, 1) + '%'; }
  function sapa() { var j = new Date().getHours(); return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam'; }
  function tenang() { try { return (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('hemat'); } catch (e) { return false; } }
  function panggil(aksi, data, ms) {
    var S = sesi();
    if (!S || !S.tokenPusat) return Promise.resolve({ ok: false, pesan: 'Sesi habis. Silakan masuk lagi.' });
    return API.Pusat.panggil('pusatPantau', [S.tokenPusat, aksi, data || {}], ms || 280000).then(function (h) {
      if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis();
      return h || { ok: false, pesan: 'Server tidak menjawab.' };
    }, function (e) { return { ok: false, pesan: String((e && e.message) || 'Tidak tersambung. Cek internet lalu coba lagi.').slice(0, 160) }; });
  }
  /* ---------- simpanan di HP: angka terakhir langsung tampil saat app dibuka ---------- */
  var SEMUA = ['ringkasan', 'armada', 'produktivitas', 'solar', 'laba', 'kpi', 'safety', 'lap:harian', 'lap:mingguan', 'lap:bulanan'], SIMPAN = 'whlPantauSimpan', tMenu = 0, tSegar = {}, JANJI = {};
  function idAkun() { var S = sesi(), u = S && S.user; return u ? String(u.id || S.idKetik || u.nama || '') : ''; }
  function simpanHp() { try { if (!idAkun() || !MENU) return; var d = {}; SEMUA.forEach(function (k) { if (DATA[k]) d[k] = DATA[k]; }); localStorage.setItem(SIMPAN, JSON.stringify({ u: idAkun(), m: MENU, d: d })); } catch (e) { /* penuh: tidak apa */ } }
  function ambilHp() { try { var c = JSON.parse(localStorage.getItem(SIMPAN) || 'null'); if (!c) return; if (c.u !== idAkun()) { buangHp(); return; } if (!MENU && c.m && c.m.menu) { MENU = c.m; DATA = c.d || {}; Object.keys(DATA).forEach(function (k) { DATA[k].hp = 1; }); } } catch (e) { /* */ } }
  function buangHp() { try { localStorage.removeItem(SIMPAN); } catch (e) { /* */ } }
  function mode(S) { S = S || sesi(); return !!(S && S.user && S.user.peran === 'pantau'); }

  /* ---------- gaya: token tema app (terang & gelap ikut html[data-tema]), kelas banner app dipakai ulang ---------- */
  function pasangGaya() {
    if (document.getElementById('pntGaya')) return;
    var st = document.createElement('style'); st.id = 'pntGaya';
    st.textContent = [
      'html.pntMode #tCari,html.pntMode #siteLabel,html.pntMode #tKotakAtas,html.pntMode #pills,html.pntMode #kpDiri,html.pntMode .nav,html.pntMode #melayang,html.pntMode #pitaContoh{display:none!important}html.pntMode #layarApp{padding-bottom:calc(24px + env(safe-area-inset-bottom))}',
      '@media(max-width:374px){html.pntMode .hiStrip{grid-template-columns:1fr 1fr}}.pnKel{padding:14px}.pnKel h3{margin:0 0 10px;font-size:15px;font-weight:800;display:flex;justify-content:space-between;align-items:baseline;gap:8px}.pnKel h3 small{font-size:12px;font-weight:700;color:var(--redup)}.pnKelG{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pnKelG>div{min-width:0;border-radius:14px;padding:11px 12px;background:var(--panel2);border:1px solid rgba(201,146,54,.35)}.pnKelG b{display:block;font-size:13px;font-weight:800}.pnKelG strong{display:block;font-size:25px;line-height:1.15;font-weight:900;letter-spacing:-.5px;margin:3px 0 2px}.pnKelG strong em{font-style:normal;font-size:12px;font-weight:800;color:var(--redup);margin-left:3px;letter-spacing:0}.pnKelG span{display:block;font-size:12.5px;line-height:1.45;font-weight:600;color:var(--redup)}',
      '.pnKelG .pnPc{display:inline-block;margin:4px 0;padding:3px 9px;border-radius:99px;font-size:13px;color:#2a1a00;background:linear-gradient(180deg,#ffd98a,#d9a94e)}.pnSbP{display:flex;gap:2px;height:16px;border-radius:99px;overflow:hidden;margin:4px 0 10px;box-shadow:inset 0 2px 4px rgba(0,0,0,.35)}.pnSbP i{display:block;min-width:3px;background-image:linear-gradient(180deg,rgba(255,255,255,.35),rgba(0,0,0,.14))!important}.pnSar button[data-p^="sebab"]{display:flex;align-items:center;justify-content:center;text-align:center;padding:0 6px}.pnSb{display:flex;align-items:center;gap:11px;padding:10px 0;border-top:1px solid var(--garis)}.pnSb>i{flex:none;width:12px;height:12px;border-radius:4px}.pnSb span{flex:1;min-width:0}.pnSb b{display:block;font-size:14.5px;font-weight:800}.pnSb small{display:block;font-size:12.5px;line-height:1.45;color:var(--redup)}.pnSb strong{font-size:20px;font-weight:900}.pnSar{display:flex;gap:8px;margin:0 0 10px}.pnSar button{flex:1;min-height:44px;border-radius:13px;border:1px solid var(--garis);background:var(--panel);color:var(--teks);font:inherit;font-size:13.5px;font-weight:800;cursor:pointer}.pnSar button[aria-pressed="true"]{background:linear-gradient(180deg,#b3262a,#7f1215);border-color:#d9a94e;color:#fff}',
      '.pnAkn{padding:6px 14px 14px}.pnAkn h3{margin:12px 0 4px;font-size:15px;font-weight:800}.pnAkn button{display:flex;width:100%;min-height:54px;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border:0;border-top:1px solid var(--garis);background:none;color:var(--teks);font:inherit;text-align:left;cursor:pointer}.pnAkn button b{display:block;font-size:14.5px}.pnAkn button small{display:block;font-size:12.5px;color:var(--redup)}.pnCat{font-size:12.5px;line-height:1.5;color:var(--redup);margin:2px 6px 14px}.pnGal{padding:16px}.pnGal p{margin:0 0 12px;line-height:1.5}',
      /* pantau-cepat-gps-26des: rincian & GPS owner segaya Beranda App (merah, emas, latar tambang) */
      'html.pntMode .w3-layar{--w3-a:#7d1518;--w3-b:#1d0709;--w3-c:#c8462f;--w3-d:#5a0e11;--w3-u1:#b3262a;--w3-u2:#861518;--w3-u3:#4a090b;--w3-sub:#ffe9c9;--w3-g1:#ffe3a3;--w3-g2:#d9a94e;--w3-g3:#fff3d2;--w3-tt:#a0191d}html.pntMode[data-tema="gelap"] .w3-layar{--w3-tt:#f3c977;--w3-kr:#141d2f;--w3-kr2:#0f1726;--w3-gr:#2b3449}',
      'html.pntMode .w3-layar .w3-kepala{background:linear-gradient(180deg,rgba(30,8,14,.30),rgba(44,8,12,.62) 55%,rgba(20,5,9,.94)),url(img/cn/latar-sore.webp?v=2d72b9d3) 50% 62%/cover no-repeat,#2a0a0e}html.pntMode .w3-layar .w3-kepala::before{background:none}html.pntMode .gpa .w3-kepala.pendek{padding-bottom:46px}html.pntMode .pnS .w3-meter i{background-color:#d9a94e}',
      'html.pntMode .w3-layar .w3-kepala h1,html.pntMode .w3-layar .w3-kepala small,html.pntMode .w3-layar .w3-kepala p,html.pntMode .w3-layar .w3-total>b{text-shadow:0 1px 3px rgba(0,0,0,.65)}html.pntMode .w3-layar .w3-bulat{background:rgba(20,6,10,.5)!important;box-shadow:inset 0 0 0 1.5px rgba(231,189,102,.75)}',
      'html.pntMode .w3-layar .w3-kotak,html.pntMode .w3-layar .pnRk>div,html.pntMode .gpa .gpaK,html.pntMode .gpa .gpaAng>*,html.pntMode .w3-layar .w3-tab,html.pntMode .w3-layar .w3-baris{outline:1px solid rgba(217,169,78,.38);outline-offset:-1px}html.pntMode .w3-layar .w3-kotak .pnRk>div{outline:0}html.pntMode .gpa .gpaAng .on,html.pntMode .w3-layar .w3-pil{outline:1px solid #d9a94e;outline-offset:-1px}',
      'html.pntMode .w3-layar .w3-kotak>h3,html.pntMode .w3-layar h2{letter-spacing:-.2px}html.pntMode .pnS .pnRk em .w3-lenc{color:#7a4700;padding:4px 7px;font-size:11px;letter-spacing:-.1px}html.pntMode .pnS .pnRk em .w3-lenc.hijau{color:#065c2b}html.pntMode .pnS .pnRk em .w3-lenc.merah{color:#9b1515}html.pntMode .pnS .pnRk em .w3-lenc.abu{color:var(--w3-tk)}',
      'html.pntMode .pnS .pnRk{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}html.pntMode .pnS .pnRk:has(>:nth-child(4)),html.pntMode .pnS .pnRk:has(>:nth-child(2):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}html.pntMode .pnS .pnRk>div{padding:13px 12px}html.pntMode .pnS .pnRk b{font-size:clamp(17px,5.6vw,25px);white-space:nowrap}html.pntMode .pnS .w3-kotak .pnRk>div{padding:0}',
      '.pnPrh{padding:14px 14px 6px}.pnPrh h3{margin:0 0 6px;font-size:15px;font-weight:800}.pnPrh p{margin:0 0 8px;font-size:14px;color:var(--redup)}.pnPrh button{display:flex;width:100%;min-height:54px;align-items:center;gap:11px;padding:8px 0;border:0;border-top:1px solid var(--garis);background:none;color:var(--teks);font:inherit;text-align:left;cursor:pointer}.pnPrh i{flex:none;width:10px;height:10px;border-radius:50%;background:#f0b429;box-shadow:0 0 0 4px rgba(240,180,41,.2)}.pnPrh i.m{background:#e5484d;box-shadow:0 0 0 4px rgba(229,72,77,.22)}.pnPrh span{flex:1;min-width:0}.pnPrh b{display:block;font-size:14.5px}.pnPrh small{display:block;font-size:12.5px;color:var(--redup);line-height:1.35}.pnPrh em{font-style:normal;font-size:20px;color:var(--redup)}',
      'html.pntMode .gpa .gpaPeta{height:min(70vh,640px);box-shadow:0 0 0 1.5px #d9a94e,0 18px 34px -12px rgba(0,0,0,.7)}',
      'html.pntMode .gpa .gpaPeta::after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;box-shadow:0 0 46px rgba(0,0,0,.5) inset,0 1px 0 rgba(255,240,200,.45) inset}',
      'html.pntMode .gpa .gpaPeta .alat{z-index:3}',
      '.gpaPeta .tk{position:absolute;width:0;height:0;z-index:1}',
      '.gpaPeta .tk em{position:absolute;left:0;top:0;width:var(--u);transform:translate(-50%,-50%) rotate(var(--r));filter:drop-shadow(0 3px 2px rgba(0,0,0,.65))}',
      '.gpa .gpaPeta .tk em svg{position:static;display:block;width:100%;height:auto}',
      '.gpaPeta .tk s{position:absolute;left:-17px;top:-17px;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle,var(--c),transparent 68%);opacity:.5}',
      '.gpaPeta .tk.jln s{animation:pnDenyut 1.9s ease-out infinite}',
      '@keyframes pnDenyut{0%{transform:scale(.4);opacity:.9}100%{transform:scale(1.5);opacity:0}}',
      '.gpaPeta .tk.off{filter:grayscale(.8);opacity:.75}',
      '.gpaPeta .tk.pil{z-index:4}.gpaPeta .tk.pil s{opacity:1;box-shadow:0 0 0 2px #ffe08a}',
      '.gpa .gpaPeta .ti button.no{z-index:2;min-width:0;height:18px;line-height:15px;padding:0 5px;border:1px solid rgba(255,255,255,.9);border-radius:6px;font-size:11px;color:#fff;background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,0) 55%),#33415c;background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,0) 55%),color-mix(in srgb,var(--c) 62%,#000);box-shadow:0 2px 0 rgba(0,0,0,.5),0 4px 7px rgba(0,0,0,.45)}',
      '.gpa .gpaPeta .ti button.no::after{inset:-7px -3px}',
      '.gpa .gpaPeta .ti button.no.off{border-style:dashed;opacity:.9}',
      '.gpa .gpaPeta .ti button.no.pil{z-index:5;background:#ffd86b;color:#3a1a00;transform:translate(-50%,-50%) scale(1.25)}',
      '.gpaPeta .ti.halus .tk,.gpaPeta .ti.halus .no{transition:left 1.2s linear,top 1.2s linear}',
      '.gpaPeta .ktu{position:absolute;z-index:6;left:10px;right:10px;bottom:10px;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:18px;color:#fff;background:linear-gradient(160deg,rgba(94,18,22,.96),rgba(24,8,13,.97));box-shadow:0 0 0 1.5px #d9a94e,0 1px 0 rgba(255,240,200,.5) inset,0 16px 26px -8px rgba(0,0,0,.8);animation:pnKartu .45s cubic-bezier(.2,1.3,.4,1)}',
      '@keyframes pnKartu{from{transform:perspective(600px) translateY(40px) rotateX(-35deg);opacity:0}}',
      '.ktu img{width:74px;filter:drop-shadow(0 8px 6px rgba(0,0,0,.6))}.ktu>div{flex:1;min-width:0}.ktu b{display:block;font-size:17px;font-weight:800}',
      '.ktu span{display:block;font-size:13px;font-weight:800;color:#ffe3a3}.ktu span::before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:var(--c)}',
      '.ktu small{display:block;font-size:12px;line-height:1.35;color:#f2dccb}',
      '.gpa .ktu button{min-height:44px;padding:0 12px;border-radius:13px;font-size:13px;font-weight:800;color:#3a1a00;background:linear-gradient(180deg,#ffe9ae,#d9a94e);box-shadow:0 3px 0 #7d5614}',
      '.gpa .ktu button.x{position:absolute;right:-2px;top:-16px;min-height:36px;width:36px;padding:0;border-radius:50%;font-size:20px;text-align:center}',
      'html.pntMode .gpa .gpaU i{width:66px;height:46px;border-radius:14px;background:url(img/cn/truk.webp?v=5cab093a) 50% 40%/60px auto no-repeat,radial-gradient(ellipse 60% 26% at 50% 84%,var(--c),transparent 78%);box-shadow:none}',
      'html.pntMode .gpa .gpaU i::after{display:none}',
      'html.pntMode .w3-layar .w3-kepala{animation:pnGeser 22s ease-in-out infinite alternate}',
      '@keyframes pnGeser{from{background-position:50% 50%,50% 40%}to{background-position:50% 50%,50% 85%}}',
      'html.pntMode .w3-layar .w3-kepala::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 12% 88%,#ffd27a 0 1.4px,transparent 2.4px),radial-gradient(circle at 34% 70%,#ff9d4d 0 1.2px,transparent 2.2px),radial-gradient(circle at 57% 92%,#ffe6ad 0 1.5px,transparent 2.6px),radial-gradient(circle at 76% 66%,#ffb35c 0 1.1px,transparent 2px),radial-gradient(circle at 90% 84%,#ffd27a 0 1.4px,transparent 2.4px);animation:pnBara 5.5s linear infinite}',
      '@keyframes pnBara{0%{transform:translateY(18px);opacity:0}25%{opacity:.95}100%{transform:translateY(-120px);opacity:0}}',
      'html.pntMode .w3-layar .w3-kilau{animation-iteration-count:infinite}',
      'html.pntMode .w3-layar .w3-benda{animation:pnApung 4.6s ease-in-out infinite;filter:drop-shadow(0 16px 12px rgba(0,0,0,.6))}',
      '@keyframes pnApung{0%,100%{transform:perspective(500px) translateY(3px) rotateY(-13deg)}50%{transform:perspective(500px) translateY(-6px) rotateY(13deg)}}',
      '.pnLembar .w3-kepala.adaB .w3-benda{top:92px;bottom:auto;max-height:100px}',
      'html.pntMode .w3-layar .w3-kepala.pendek .w3-benda{animation:none}',
      'html.pntMode .w3-layar .w3-total>b{color:transparent;background:linear-gradient(180deg,#fff 34%,#ffe3a3 66%,#e2a94a);-webkit-background-clip:text;background-clip:text;text-shadow:none;filter:drop-shadow(0 2px 0 rgba(70,20,8,.9)) drop-shadow(0 6px 8px rgba(0,0,0,.5))}',
      'html.pntMode .w3-layar .w3-total>b *{color:#ffe9c9;text-shadow:none}',
      'html.pntMode{--pnT:0 1px 0 #fff inset,0 4px 0 #dcc89d,0 16px 24px -10px rgba(70,35,10,.4)}',
      'html.pntMode[data-tema="gelap"]{--pnT:0 1px 0 rgba(255,226,160,.34) inset,0 -10px 18px -12px rgba(217,169,78,.22) inset,0 4px 0 #6b4a17,0 18px 26px -10px rgba(0,0,0,.85)}',
      'html.pntMode .w3-layar .w3-kotak,html.pntMode .pnS .pnRk>div,html.pntMode .gpa .gpaK,html.pntMode .gpa .gpaAng>*:not(.on),html.pntMode .pnPrh{box-shadow:var(--pnT)}',
      'html.pntMode .pnS .w3-kotak .pnRk>div{box-shadow:none}',
      '@keyframes pnNaik3{from{opacity:0;transform:perspective(800px) translateY(26px) rotateX(-16deg)}}',
      'html.pntMode .pnS>*,html.pntMode .gpa.baru .w3-isi>*:not(.gpaPeta){animation:pnNaik3 .55s cubic-bezier(.2,.9,.3,1.1) backwards}',
      'html.pntMode .pnS>*:nth-child(2),html.pntMode .gpa.baru .w3-isi>*:nth-child(2){animation-delay:.07s}',
      'html.pntMode .pnS>*:nth-child(3),html.pntMode .gpa.baru .w3-isi>*:nth-child(3){animation-delay:.14s}',
      'html.pntMode .pnS>*:nth-child(n+4),html.pntMode .gpa.baru .w3-isi>*:nth-child(n+4){animation-delay:.2s}',
      '@keyframes pnTumbuh{from{transform:scaleY(.04)}}',
      'html.pntMode .pnS .w3-kolom i,html.pntMode .gpa.baru .gpaG i{transform-origin:50% 100%;animation:pnTumbuh .8s .2s cubic-bezier(.2,1.1,.4,1) backwards}',
      '@keyframes pnIsi{from{transform:scaleX(.02)}}',
      'html.pntMode .pnS .w3-meter i{transform-origin:0 50%;animation:pnIsi .9s .2s cubic-bezier(.2,.9,.3,1) backwards}',
      'html.pntMode #isi .ly{transition:transform .18s}',
      'html.pntMode #isi .ly:active,html.pntMode .pnPrh button:active{transform:perspective(400px) rotateX(12deg) scale(.95)}',
      'html.pntMode .pnPrh i.m{animation:pnNyala 1.6s ease-in-out infinite}',
      '@keyframes pnNyala{50%{box-shadow:0 0 0 7px rgba(229,72,77,.08),0 0 14px rgba(229,72,77,.9)}}',
      '@media (prefers-reduced-motion:reduce){html.pntMode .w3-layar *,html.pntMode .w3-layar *::after,html.pntMode .w3-layar .w3-kepala,html.pntMode .pnPrh i{animation:none!important}}',
      '.pntLapis{z-index:8}.pntLapis .pnTanpa{display:none}.pnAk{font-weight:800;font-size:14px;color:#fff!important;text-align:center!important}',
      '@keyframes pnMasuk{from{opacity:0;transform:translateY(18px) scale(.97)}to{opacity:1;transform:none}}@keyframes pntPutar{to{transform:rotate(360deg)}}',
      '.pnS .w3-total>b{font-size:50px}.pnS .w3-total>b.teks{font-size:34px;letter-spacing:-.9px}.pnS .w3-total>b i{font-style:normal;font-size:18px;font-weight:700;letter-spacing:0;margin-left:7px;color:var(--w3-sub)}.pnS .w3-total p{margin-top:3px;line-height:1.4}',
      '.pnS h2{font-size:19px;font-weight:800;letter-spacing:-.3px;margin:24px 4px 12px;display:flex;align-items:baseline;gap:8px}.pnS h2 small{font-size:13px;font-weight:700;letter-spacing:0;color:var(--w3-rd)}.pnS .w3-ket{text-align:left;margin:4px 6px 12px!important;line-height:1.5}.pnS .w3-kotak>.w3-ket{margin:10px 0 0!important}',
      '.pnS .w3-kotak>.w3-meter+.w3-meterK{margin-top:15px}.pnS .w3-meter{margin-bottom:0}.pnS .w3-meterK{font-size:14px;align-items:baseline}.pnS .w3-meterK b{font-size:16px;white-space:nowrap}.pnS .w3-kolom{height:190px}.pnS .w3-kolom .kini b{font-size:15px}',
      /* sorotan geser */
      '.pnBnr{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -14px;padding:0 14px 16px;scrollbar-width:none}.pnBnr::-webkit-scrollbar{display:none}',
      '.pntLapis .pnBnr button{position:relative;flex:none;width:100%;min-height:118px;scroll-snap-align:center;border-radius:26px;padding:18px 138px 18px 18px;color:#fff;background:linear-gradient(150deg,var(--w3-u1),var(--w3-u3));box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 -3px 0 rgba(0,0,0,.2) inset,0 14px 22px -12px rgba(8,28,70,.7)}.pntLapis .pnBnr .merah{background:linear-gradient(150deg,#cf3a35,#8c1212)}.pntLapis .pnBnr .emas{background:linear-gradient(150deg,#a86a06,#6a3e00)}',
      '.pnBnr b{display:block;font-size:19px;line-height:1.2}.pnBnr small{display:block;font-size:13.5px;line-height:1.4;margin-top:4px;color:#fff}.pnBnr .w3-gb{position:absolute;right:10px;top:50%;width:116px;transform:translateY(-50%);filter:drop-shadow(0 10px 9px rgba(0,10,35,.45))}html.hemat .pnBnr .w3-gb{filter:none}',
      '.pnTitik{display:flex;justify-content:center;gap:6px;margin:-4px 0 14px}.pnTitik i{width:7px;height:7px;border-radius:99px;background:var(--w3-tp);transition:width .25s}.pnTitik i.on{width:20px;background:var(--w3-tt)}',
      /* angka berjajar & kartu 3D */
      '.pnRk{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:12px;margin-bottom:14px}.pnRk>div{padding:15px 14px;border-radius:22px;min-width:0;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}.w3-kotak .pnRk{margin:8px 0 0}.w3-kotak .pnRk>div{padding:0;background:none;box-shadow:none;border-radius:0}',
      'html.pntMode .pnS .pnRk b.pj{font-size:clamp(13px,4vw,19px);letter-spacing:-.5px;line-height:1.5}html.pntMode .pnKelG .srK{display:block;margin-top:6px;font-weight:700}html.pntMode .pnKelG .srK b{display:inline!important;font-size:16px!important}.ggR{display:grid;grid-template-columns:1fr auto;gap:5px 12px;padding:11px 0;border-top:1px solid var(--w3-garis,rgba(140,150,175,.25))}.ggR:first-of-type{border-top:0;padding-top:2px}.ggR b{font-size:15.5px}.ggR strong{font-size:16px}.ggTg b,.ggTg small{display:block}.ggTg small{margin-top:4px;opacity:.75;font-size:14px}.ggTg .tUtama{margin-top:12px}.ggH{padding:13px 0;border-top:1px solid var(--w3-garis,rgba(140,150,175,.25))}.ggH>div{display:flex;justify-content:space-between;align-items:baseline;gap:12px}.ggH b{font-size:15.5px}.ggH strong{font-size:17px;white-space:nowrap}.ggH p{margin:4px 0 0!important;font-size:14px;line-height:1.55;opacity:.85;text-align:left}.ggH .ggS{font-weight:700}.ggH ul,.ggC{margin:6px 0 0;padding-left:18px;font-size:14px;line-height:1.6;text-align:left}.ggH li,.ggC li{margin:2px 0}.ggD .w3-ket{text-align:left}.ggP{font-style:normal;font-weight:800;color:#f0b64a;display:inline-block;min-width:46px;text-align:right}html[data-tema=terang] .ggP{color:#8a5200}.ggR i{grid-column:1/-1;height:8px;border-radius:99px;background:var(--w3-kr2,rgba(130,140,165,.22));overflow:hidden}.ggR i u{display:block;height:100%;border-radius:99px;min-width:8px}.ggD summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:12px;min-height:48px}.ggD summary::-webkit-details-marker{display:none}.ggD summary span{flex:1;min-width:0}.ggD summary b{display:block;font-size:17px;font-weight:800}.ggD summary small{display:block;margin-top:3px;font-size:14px;opacity:.75}.ggD summary em{flex:none;width:11px;height:11px;margin:0 6px 5px 0;border:solid currentColor;border-width:0 2.5px 2.5px 0;transform:rotate(45deg);transition:transform .2s}.ggD[open] summary em{transform:rotate(225deg);margin-bottom:-5px}.ggD[open] summary{margin-bottom:14px}.ggDp .pnBr{display:flex!important;justify-content:space-between;align-items:center;gap:12px;width:auto;padding:11px 0;border-top:1px solid var(--w3-garis,rgba(140,150,175,.25))}.ggDp .pnBr .tx{flex:1;min-width:0}.ggDp .pnBr .tx b,.ggDp .pnBr .tx small{display:block}.ggDp .pnBr .nl{flex:none;white-space:nowrap;text-align:right}.pnS .ggJ,.ggJ{margin:22px 0 8px!important;font-size:14px;font-weight:800;opacity:.8}.srB{display:grid;gap:10px;margin-bottom:14px}.srB .w3-tab{margin:0!important}.srB .w3-tab button{font-size:13.5px;padding:0 2px}.srN{display:flex;align-items:center;gap:8px;min-height:52px;padding:4px;border-radius:20px;background:var(--w3-kr);box-shadow:var(--w3-timbul)}.srN>b,.srN>label{flex:1;min-width:0;text-align:center;font-size:16px;font-weight:800}.srN .srG{flex:none;width:46px;height:44px;border-radius:15px;font-size:26px;line-height:1;text-align:center;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}.srN .srG:disabled{opacity:.3}.srN input,.srN select{width:100%;min-width:0;height:44px;box-sizing:border-box;border:0;background:transparent;color:var(--w3-tk);font-family:inherit;font-size:16px;font-weight:800;text-align:center;text-align-last:center;-webkit-appearance:none;appearance:none}.srN select option{color:#0a1b38;background:#fff}html[data-tema=gelap] .srN input,html[data-tema=gelap] .srN select{color-scheme:dark}.srN.dua{padding:8px 12px}.srN.dua small{display:block;font-size:12.5px;font-weight:700;color:var(--w3-rd)}.srP{padding:12px 0;border-top:1px solid var(--w3-gr)}h3+.srP{border-top:0;padding-top:4px}.srP>div{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}.srP b{display:block;font-size:15px}.srP small{font-size:13px;color:var(--w3-rd)}.srP strong{font-size:25px;line-height:1;letter-spacing:-.6px;white-space:nowrap}.srP>i{display:block;height:12px;margin:9px 0 7px;border-radius:99px;overflow:hidden;background:rgba(120,140,175,.28);box-shadow:inset 0 2px 4px rgba(0,0,0,.25)}.srP u{display:block;height:100%;border-radius:99px;background:linear-gradient(180deg,#ffe0a0,#d9a94e 55%,#b98529)}.srP p{display:flex;justify-content:space-between;align-items:center;margin:0;font-size:13.5px;font-weight:700;color:var(--w3-rd)}',
      '.pnRk b{display:block;font-size:25px;line-height:1.1;letter-spacing:-.7px;overflow-wrap:anywhere}.pnRk span{display:block;font-size:13px;color:var(--w3-rd);font-weight:700;margin-top:3px;line-height:1.3}.pnRk em{display:block;font-style:normal;font-size:12.5px;font-weight:600;color:var(--w3-rd);margin-top:6px;line-height:1.35}.pnRk em .w3-lenc{display:inline-block;margin:0 0 4px}',
      '.pnGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:14px;margin-bottom:14px;perspective:900px}',
      '.pnS .pnKt{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:172px;min-width:0;overflow:hidden;padding:0 14px 15px;border-radius:26px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul);transform:perspective(700px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .35s cubic-bezier(.2,.8,.2,1)}',
      '.pnS .pnKt.gerak{transition:transform .08s linear}.pnS .pnKt:active{transform:perspective(700px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) scale(.97)}.pnKt .w3-gb{width:104px;height:104px;object-fit:contain;margin:8px 0 2px -6px;filter:drop-shadow(0 10px 8px rgba(8,28,70,.35))}html.hemat .pnKt .w3-gb{filter:none}.pnKt b{font-size:16px;line-height:1.25}.pnKt small{font-size:13px;color:var(--w3-rd);line-height:1.4;margin-top:2px}',
      /* lembar bawah */
      '.pnLatar{position:fixed;inset:0;z-index:12;background:rgba(2,9,22,.62);opacity:0;transition:opacity .28s}.pnLatar.buka{opacity:1}',
      '.pnLembar{position:fixed;left:0;right:0;bottom:0;z-index:13;height:94vh;height:94dvh;display:flex;flex-direction:column;overflow:hidden;background:var(--w3-bg);color:var(--w3-tk);border-radius:28px 28px 0 0;transform:perspective(1100px) translate3d(0,104%,0) rotateX(-12deg);transform-origin:50% 100%;transition:transform .4s cubic-bezier(.16,1,.3,1);max-width:720px;margin:0 auto}.pnLembar.buka{transform:none}',
      '.pnPegang{position:absolute;z-index:3;left:50%;top:7px;width:46px;height:5px;margin-left:-23px;border-radius:99px;background:rgba(255,255,255,.55);pointer-events:none}.pnLembar .w3-kepala{padding-top:22px}.pnLembar .w3-isi{padding-bottom:calc(30px + env(safe-area-inset-bottom))}.pnLembar .putar .w3-ik{animation:pntPutar 1s linear infinite}',
      '.pnLembar.baru .w3-isi>*{animation:pnMasuk .42s cubic-bezier(.2,.8,.2,1) both}.pnLembar.baru .w3-isi>:nth-child(2){animation-delay:50ms}.pnLembar.baru .w3-isi>:nth-child(n+3){animation-delay:100ms}',
      /* daftar */
      '.pnBr{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--w3-gr);min-width:0}.pnBr:first-child,h3+.pnBr{border-top:0}.pnS h3{font-size:16px;font-weight:800;margin:0 0 8px}.pnBr .tx>b{font-size:15px}.pnBr .nl{flex:none;text-align:right;font-size:13px;color:var(--w3-rd);max-width:48%}.pnBr .nl>b{display:block;font-size:17px;color:var(--w3-tk);white-space:nowrap;letter-spacing:-.3px}.pnBr .nl .w3-lenc{display:inline-block;margin-top:4px}.pnRapat{padding-top:6px!important;padding-bottom:6px!important}.pnRapat h3{margin:12px 0 2px}',
      '.pnTgr{padding:15px 16px!important}.pnTgr .ats{display:flex;align-items:center;gap:12px}.pnTgr .nl{flex:none;min-width:66px;box-sizing:border-box;padding:8px;border-radius:12px;text-align:center;color:#fff;background:linear-gradient(168deg,#d8393a,#8c1212);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 3px 0 #560606}.pnTgr .nl b{display:block;font-size:20px;line-height:1}.pnTgr .nl small{font-size:12px;font-weight:700}.pnTgr p{font-size:14px;line-height:1.45;margin-top:10px;overflow-wrap:anywhere}.pnTgr p+p{margin-top:2px;color:var(--w3-rd);font-size:13px}',
      '.pnLap img{width:100%;border-radius:14px;background:#fff;display:block;box-shadow:0 14px 26px -12px rgba(8,28,70,.5)}.pnS .w3-utama.pnUtm{width:100%;margin:18px 0 8px}.pnS .w3-tab{margin-bottom:12px}',
      /* forum (baca saja) */
      '.pnPsn{display:flex;gap:10px;margin:0 0 12px;align-items:flex-start}.pnPsn .w3-foto{width:38px;height:38px;font-size:16px}.pnGel{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border-radius:6px 20px 20px 20px;padding:11px 14px;min-width:0;max-width:84%;box-shadow:var(--w3-timbul)}.pnGel>b{display:block;font-size:13.5px}.pnGel p{margin-top:2px;font-size:15px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}.pnGel>small{display:block;text-align:right;font-size:12px;color:var(--w3-rd);margin-top:3px}.pnGel .pnHps{font-style:italic;color:var(--w3-rd)}.pnBls{border-radius:10px;padding:6px 10px;margin:5px 0;font-size:13px;line-height:1.4;color:var(--w3-rd);background:var(--w3-gr)}',
      /* poin */
      '.pnPod{display:grid;grid-template-columns:1fr 1.12fr 1fr;align-items:end;gap:8px;margin:4px 0 10px}.pnPod>div{text-align:center;min-width:0}.pnPod .w3-foto{margin:0 auto 6px;width:52px;height:52px;font-size:21px}.pnPod b{display:block;font-size:13.5px;line-height:1.2;overflow-wrap:anywhere}.pnPod small{display:block;font-size:12.5px;font-weight:700;color:var(--w3-rd);margin:2px 0 6px}.pnPod i{display:grid;place-items:center;font-style:normal;font-weight:800;font-size:22px;border-radius:12px 12px 4px 4px;height:46px;color:#3b2500;background:linear-gradient(180deg,#e3e9f1,#9fb0c4);box-shadow:0 2px 0 rgba(255,255,255,.7) inset,0 -4px 0 rgba(0,0,0,.16) inset}.pnPod .s1 i{height:74px;font-size:30px;background:linear-gradient(180deg,#ffd873,#d8931a)}.pnPod .s3 i{height:36px;background:linear-gradient(180deg,#eab083,#b06a35)}.pnPod .s1 .w3-foto{width:62px;height:62px;font-size:25px;box-shadow:0 0 0 3px #ffd35c,0 6px 12px -4px rgba(0,0,0,.5)}',
      '.pnUr{flex:none;width:30px;text-align:center;font-weight:800;font-size:15px;color:var(--w3-rd)}',
      '@media(min-width:900px){.pntLapis .w3-isi{max-width:1080px}.pntLapis .pnBnr button{width:calc(50% - 6px)}.pnGrid{grid-template-columns:repeat(auto-fill,minmax(190px,1fr))}}@media(max-width:350px){.pnS .w3-total>b{font-size:40px}.pnS .w3-total>b.teks{font-size:27px}.pnGrid{gap:10px;grid-template-columns:1fr 1fr}.pnS .pnKt{padding:0 11px 13px}.pnKt b{font-size:15px}.pntLapis .pnBnr button{padding-right:112px}.pnBnr .w3-gb{width:94px}.pnRk{gap:10px}}',
      '@media (prefers-reduced-motion: reduce){.pnLembar .w3-isi>*{animation:none!important}.pnS .pnKt,.pnLembar,.pnLatar{transition:none!important}}html.hemat .pnLembar .w3-isi>*{animation:none!important}html.hemat .pnS .pnKt{transform:none!important;transition:none!important}html.hemat .pnLembar,html.hemat .pnLatar{transition:none!important}'
    ].join('');
    document.head.appendChild(st);
  }
  function h2(t, k) { return '<h2>' + esc(t) + (k ? '<small>' + esc(k) + '</small>' : '') + '</h2>'; }
  function kotak(j, isi, kls) { return '<div class="w3-kotak ' + (kls || '') + '" data-w3u>' + (j ? '<h3>' + esc(j) + '</h3>' : '') + isi + '</div>'; }
  function ket(t) { return '<p class="w3-ket">' + t + '</p>'; }
  /** satu baris angka: nama, keterangan, angka besar, tulisan / lencana di bawah angka */
  function brs(n, k, v, b) { return '<div class="pnBr"><span class="tx"><b>' + esc(n) + '</b>' + (k ? '<small>' + esc(k) + '</small>' : '') + '</span><span class="nl"><b>' + v + '</b>' + (b || '') + '</span></div>'; }

  /* ---------- kerangka ---------- */
  function mulai(ctx) { CTX = ctx || CTX; if (!mode()) return; layar = ''; ambilHp(); gambar(); muatMenu(true); }
  /* wadah: #isi dan kepala #kpl milik App, bukan lapisan tersendiri */
  function siapkan() {
    pasangGaya(); el = document.getElementById('isi'); if (!el) return false;
    var H = document.documentElement; if (!H.classList.contains('pntMode')) { H.classList.add('pntMode'); el.innerHTML = ''; var K = document.getElementById('kpl'); if (K) K.classList.remove('ringkas'); try { window.scrollTo(0, 0); } catch (e) { /* */ } }
    if (!el._pnt) { el._pnt = true; el.addEventListener('click', function (e) { if (mode()) klik(e); }); }
    var A = document.getElementById('tAkun'); if (A && !A._pnt) { A._pnt = true; A.addEventListener('click', function (e) { if (!mode()) return; e.preventDefault(); e.stopPropagation(); keAkun(); }, true); }
    return true;
  }
  function keAkun() { var x = document.getElementById('pnAkun'); if (x) x.scrollIntoView({ behavior: tenang() ? 'auto' : 'smooth', block: 'center' }); }
  function tulisKe(id, t) { var x = document.getElementById(id); if (x) x.textContent = t; }
  function gambar() {
    if (!mode() || !siapkan()) return;
    var S = sesi(), nama = (MENU && MENU.nama) || (S && S.user && S.user.nama) || '', kb = document.getElementById('tKembali'); if (kb) kb.hidden = true;
    tulisKe('judulTab', 'Ruang Pantau'); tulisKe('tAkun', inisial(nama)); tulisKe('sapa', sapa() + (namaPak() ? ', ' + namaPak() : '')); tulisKe('subTab', MENU ? 'Hari tambang ' + MENU.label : 'Menyambung ke Pusat WHL');
    if (MENU && MENU.cuaca && MENU.cuaca.ok !== false) { window.WHL_SUASANA_CUACA = { cuaca: MENU.cuaca, pnt: true }; try { if (window.WHL_SUASANA) window.WHL_SUASANA.segar(); if (window.WHL_KEPALA) window.WHL_KEPALA.segar(); } catch (e) { /* */ } }
    el.innerHTML = isiBeranda();
  }
  function inisial(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }

  /* ---------- beranda: angka hari tutup, WHL dan CPS, kesiapan unit, menu ---------- */
  function muatMenu(paksa) {
    if (menuMuat || (MENU && !paksa)) return; menuMuat = true; menuGalat = ''; tMenu = Date.now();
    panggil('menu', {}, 45000).then(function (h) { menuMuat = false; if (h && h.ok) terimaMenu(h); else menuGalat = (h && h.pesan) || 'Belum bisa dimuat.'; if (el) gambar();
      if (h && h.ok && (!h.sorot || h.sorot.lama) && punya('ringkasan')) segarkan('ringkasan'); },
    function () { menuMuat = false; menuGalat = 'Belum bisa dimuat. Coba lagi.'; if (el) gambar(); });
  }
  function terimaMenu(h) { /* peta-gps-26des */ setTimeout(function () { try { if (mode() && punya('gps') && window.WHL_GPSAPP && window.WHL_GPSAPP.siapkan) window.WHL_GPSAPP.siapkan(ctxGps()); } catch (e) { /* menu GPS mengambil sendiri */ } }, 2500);
    if (!h.sorot && MENU && MENU.sorot) { h.sorot = MENU.sorot; h.sorot.lama = true; h.hari = MENU.hari; h.label = MENU.label; }
    MENU = h; SEMUA.forEach(function (k) { if (DATA[k] && (DATA[k].hari !== h.hari && k !== 'laba' || DATA[k].hp)) DATA[k].usang = 1; }); simpanHp(); siapkanSemua();
  }
  /** owner-siap-26des: begitu app dibuka, isi semua menu diambil diam-diam (2 sekaligus) dan disimpan di HP, jadi menu dibuka langsung tampil. */
  var antre = [], jalanAntre = 0;
  function siapkanSemua() {
    antre = SEMUA.filter(function (k) { return punya(k.indexOf('lap:') ? k : 'laporan') && (!DATA[k] || DATA[k].usang) && !MUAT[k]; }); while (jalanAntre < 2 && antre.length) lanjutAntre();
  }
  function lanjutAntre() {
    var k; do { k = antre.shift(); } while (k && (MUAT[k] || DATA[k] && !DATA[k].usang)); if (!k || !mode()) return; jalanAntre++; var u = idAkun();
    ambil(k).then(function () { jalanAntre--; if (mode() && u === idAkun()) { if (lembar && layar === k) gambarLembar(false); if (el && (k === 'armada' || k === 'ringkasan') && !lembar) gambar(); } lanjutAntre(); });
  }
  /** satu permintaan per bagian: yang sedang jalan dipakai bersama, tidak dikirim dua kali */
  function ambil(k) {
    if (JANJI[k]) return JANJI[k]; var lp = k.indexOf('lap:') === 0, u = idAkun(); MUAT[k] = true;
    return (JANJI[k] = panggil(lp ? 'laporan' : k, lp ? { jenis: k.slice(4) } : {}).then(function (h) {
      delete JANJI[k]; MUAT[k] = false; if (!mode() || u !== idAkun()) return h;
      if (h && h.ok && h.isi) { DATA[k] = h; GALAT[k] = ''; simpanHp(); if (h.lama && !lp) segarkan(k); } return h; }));
  }
  /** Minta hitungan baru tanpa mengganggu layar; sesudah angka utama selesai, kepala & plakat diambil ulang. */
  function segarkan(k) {
    if (MUAT['~' + k] || Date.now() - (tSegar[k] || 0) < 60000) return; MUAT['~' + k] = true; tSegar[k] = Date.now();
    panggil(k, { segar: 1 }).then(function (h) {
      MUAT['~' + k] = false; if (!mode()) return;
      if (h && h.ok && h.isi) { DATA[k] = h; GALAT[k] = ''; simpanHp(); if (lembar && layar === k) gambarLembar(false); if (k === 'ringkasan') { muatMenu(true); } }
      else if (k === 'ringkasan' && !sorot()) { GALAT[k] = (h && h.pesan) || 'Belum bisa dimuat.'; if (el) gambar(); }
    });
  }
  function sorot() { return (MENU && MENU.sorot) || (DATA.ringkasan && DATA.ringkasan.isi ? { rit: DATA.ringkasan.isi.hari.rit, ton: DATA.ringkasan.isi.hari.ton, targetPct: DATA.ringkasan.isi.target ? DATA.ringkasan.isi.target.proyeksiPersen : null, unit: DATA.ringkasan.isi.hari.unit, efektif: DATA.ringkasan.isi.hari.efektif, kelompok: DATA.ringkasan.isi.kelompok || [], bdLama: DATA.armada && DATA.armada.isi ? (DATA.armada.isi.bdLama || []).length : null, units: DATA.armada && DATA.armada.isi ? DATA.armada.isi.units || [] : [] } : null); }
  function namaPak() { var S = sesi(), n = String((MENU && MENU.nama) || (S && S.user && S.user.nama) || '').split(/\s+/)[0] || ''; return n ? 'Pak ' + n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : ''; }
  function kotakAngka(l, n, dari, w, ke, sat) { return '<' + (ke ? 'button type="button" data-p="buka:' + ke + '" style="border:0;font:inherit;color:inherit;text-align:left;min-height:48px;cursor:pointer"' : 'div') + ' class="hs ' + w + '"><small>' + esc(l) + '</small><b>' + (n == null ? '–' : ang(n)) + (n != null && dari != null ? '<em>/' + ang(dari) + '</em>' : '') + (n != null && sat ? sat : '') + '</b></' + (ke ? 'button' : 'div') + '>'; }
  function punya(k) { return !!MENU && MENU.menu.some(function (m) { return m.k === k; }); }
  var SARING = '';
  /** plakat Kesiapan unit App; keadaan unit di jam tutup hari tambang (06.00), bukan papan real-time */
  function kesiapan(Z) {
    var U = (Z && Z.units) || [], KS = window.WHL_KESIAPAN; if (!U.length || !KS) return '';
    var L = U.map(function (u) { return { l: u.l, a: 'Trintin', k: u.k || '', mnt: u.mnt, s: u.s === 'bd' ? 'dikerjakan' : u.s, st: u.st || '' }; });
    return KS.html(L, { lembar: bukaRinci, teksMenit: KS.lama, bolehUnit: false, status: function (u) { return u.st || (u.s === 'siap' ? 'Siap jalan saat tutup 06.00' : u.s === 'service' ? 'Sedang service' : 'Breakdown'); } });
  }
  function bukaRinci(h) { if (CTX && CTX.lembar) CTX.lembar(h); }
  function perhatian(Z) {
    var L = Z && Z.perhatian; if (!L) return ''; L = L.filter(function (x) { return punya(x.k); });
    return '<div class="kartu pnPrh"><h3>Perlu perhatian</h3>' + (L.length ? L.map(function (x) { return '<button type="button" data-p="buka:' + esc(x.k) + '"><i class="' + (x.w === 'merah' ? 'm' : '') + '"></i><span><b>' + esc(x.t) + '</b><small>' + esc(x.s) + '</small></span><em aria-hidden="true">›</em></button>'; }).join('') : '<p>Semua dalam batas wajar.</p>') + '</div>';
  }
  function kelompok(Z) {
    var L = (Z && Z.kelompok) || [], jm = function (f) { return L.reduce(function (t, k) { return t + (Number(k[f]) || 0); }, 0); }; if (!L.length) return '';
    return '<div class="kartu pnKel"><h3>Trintin<small>' + esc((MENU && MENU.label) || '') + '</small></h3><div class="pnKelG satu"><div><strong>' + ang(jm('rit')) + '<em>rit</em></strong><span>' + ang(jm('ton')) + ' ton, ' + ang(jm('unit')) + ' unit</span></div><div><strong>' + ang(jm('mtdRit')) + '<em>rit</em></strong><span>bulan ini</span></div></div></div>';
  }
  function grid() { return '<div class="kartu kLayanan"><div class="layanan"' + (MENU.menu.length % 3 === 0 || MENU.menu.length === 5 ? ' style="grid-template-columns:repeat(' + (MENU.menu.length === 5 ? 5 : 3) + ',1fr)"' : '') + '>' + MENU.menu.map(function (m) { return '<button type="button" class="ly" data-p="buka:' + esc(m.k) + '"><span style="background:none!important">' + (window.WHL_ILUS ? window.WHL_ILUS(IK[m.k] || 'dokumen') : '') + '</span><b>' + esc(NM[m.k] || m.n) + '</b></button>'; }).join('') + '</div></div>'; }
  var IK = { ringkasan: 'grafik', armada: 'truk', produktivitas: 'proyeksi', solar: 'solar', laba: 'laba', kpi: 'centang', safety: 'insiden', laporan: 'dokumen', gps: 'lokasi', forum: 'forum', poin: 'peringkat' }, NM = { gps: 'GPS', ringkasan: 'Ringkasan', armada: 'Armada', laba: 'Hasil hauling', kpi: 'KPI divisi', laporan: 'Laporan PDF' };
  function isiBeranda() {
    if (menuGalat && !MENU) return '<div class="kartu pnGal"><p>' + esc(menuGalat) + '</p><button type="button" class="tUtama" data-p="menuUlang">Coba lagi</button></div>' + akun();
    if (!MENU) return '<div class="kartu pnGal"><p>Memuat ringkasan…</p></div>';
    var Z = sorot(), h = grid(), pr = perhatian(Z);
    if (!Z) h += punya('ringkasan') ? '<div class="kartu pnGal">' + (GALAT.ringkasan ? '<p>' + esc(GALAT.ringkasan) + '</p><button type="button" class="tUtama" data-p="angkaUlang">Coba lagi</button>' : '<p style="margin:0">Menyiapkan angka…</p>') + '</div>' : '';
    else h += '<div class="kartu hiKartu" role="group" aria-label="Hari tambang terakhir"><div class="hiBar"><b>Hari tambang ' + esc(MENU.label) + '</b><span>06.00–06.00</span></div><div class="hiStrip">'
      + kotakAngka('Ritase', Z.rit, null, 'biru', 'ringkasan') + kotakAngka('Ton', Z.ton, null, 'toska', 'ringkasan') + kotakAngka('Target KM', Z.targetPct, null, 'kuning', 'ringkasan', '%') + (punya('armada') ? kotakAngka('BD > 3 hari', Z.bdLama, null, Z.bdLama > (Z.bdBatas || 0) ? 'merah' : '', 'armada') : '') + '</div></div>' + ggDepan() + pr + kelompok(Z) + (punya('armada') ? kesiapan(Z) : '');
    return h + '<p class="pnCat">Mode lihat saja. Angka operasi dan hasil hauling = Trintin. Safety = semua unit. Keadaan unit dihitung saat hari tambang tutup jam 06.00.</p>' + akun();
  }
  /** tambahan-bos-26des: cek versi di server, pasang di belakang, lalu buka ulang sendiri. APK memasang versi baru sendiri saat dibuka. */
  var baru = false;
  function cekBaru() {
    if (baru) return; baru = true; var K = window.WHL_KONFIG || {}, C = window.Capacitor, asli = !!(C && C.isNativePlatform && C.isNativePlatform()), sw = navigator.serviceWorker; roti('Mengecek versi baru…');
    fetch((asli ? 'https://ciptaprima108-oss.github.io/scan-absen/app/' : '') + 'konfig.js?v=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (x) {
      var m = /VERSI: '([\d.]+)', KODE: (\d+)/.exec(x); if (!m) throw 0;
      if (+m[2] <= +K.KODE) { baru = false; roti('Sudah versi terbaru, ' + K.VERSI + '.'); return; }
      if (asli) { baru = false; roti('Ada versi ' + m[1] + '. Tutup App, lalu buka lagi.'); return; }
      roti('Memasang versi ' + m[1] + ', tunggu sebentar…');
      var pasang = sw ? sw.getRegistration().then(function (g) { return g && g.update().then(function () { var w = g.installing || g.waiting; return w && w.state !== 'activated' && new Promise(function (ok) { var t = setTimeout(ok, 90000); w.addEventListener('statechange', function () { if (w.state === 'activated' || w.state === 'redundant') { clearTimeout(t); ok(); } }); }); }); }) : Promise.resolve();
      return pasang.then(function () { location.reload(); });
    }).catch(function () { baru = false; roti('Belum bisa mengecek. Periksa internet, lalu coba lagi.'); });
  }
  function akun() {
    var S = sesi(), br = function (p, n, k) { return '<button type="button" data-p="' + p + '"><span><b>' + n + '</b><small>' + k + '</small></span><span aria-hidden="true">›</span></button>'; };
    return '<div class="kartu pnAkn" id="pnAkun"><h3>Akun ' + esc((MENU && MENU.id) || (S && S.idKetik) || '') + '</h3>' + br('cekBaru', 'Cek pembaruan', 'Versi terpasang ' + esc((window.WHL_KONFIG && window.WHL_KONFIG.VERSI) || '')) + br('pin', 'Ganti PIN saya', 'Perlu PIN lama') + br('keluar', 'Keluar dari akun', 'Masuk lagi perlu nomor akun dan PIN') + '</div><p class="pnCat">App WHL ' + esc((window.WHL_KONFIG && window.WHL_KONFIG.VERSI) || '') + '</p>';
  }

  /* ---------- lembar bawah (pop-up) ---------- */
  function bukaLembar(k) {
    layar = k;
    if (!lembar) {
      var lt = document.createElement('div'); lt.className = 'pnLatar'; lt.setAttribute('data-p', 'tutup');
      var lb = document.createElement('div'); lb.className = 'pnLembar pnS w3-layar'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
      document.body.appendChild(lt); document.body.appendChild(lb); lembar = { latar: lt, el: lb }; var td = document.createElement('i'); td.className = 'lapis tampil'; td.style.cssText = 'display:none!important'; document.body.appendChild(td); lembar.tanda = td; /* gambar bergerak di kepala berhenti selama rincian terbuka */
      lt.addEventListener('click', function () { tutupLembar(); }); lb.addEventListener('click', klik); lb.addEventListener('change', ubahSortir); pasangSeret(lb);
      requestAnimationFrame(function () { requestAnimationFrame(function () { if (!lembar) return; lt.classList.add('buka'); lb.classList.add('buka'); }); });
    }
    gambarLembar(true);
  }
  function gambarLembar(atas) {
    if (!lembar) return; var lb = lembar.el, isi = lb.querySelector('.w3-gulir'), y = isi && !atas ? isi.scrollTop : 0, k = layar, X = k === 'lap' ? { h: isiLap() } : isiBagian(k);
    var di = k === 'lap' ? !!lapMuat : !!MUAT[k + (k === 'poin' ? '|' + POIN.minggu : '')];
    lb.setAttribute('aria-label', JUDUL[k] || ''); lb.classList.toggle('baru', !!atas);
    lb.innerHTML = '<div class="pnPegang"></div><div class="w3-gulir">' + W.kepala({ judul: k === 'lap' && LAP ? 'Laporan ' + LAP.jenis : JUDUL[k] || '', kecil: subJudul(k), kembali: 'data-p="' + (k === 'lap' ? 'kembali' : 'tutup') + '"',
      kananHtml: k !== 'laporan' ? '<button type="button" class="w3-bulat ' + (di ? 'putar' : '') + '" data-p="segar" aria-label="Muat ulang">' + W.ikon('segar') + '</button>' : '', label: X.label, angkaHtml: X.angka == null ? '' : '<b' + (X.teks ? ' class="teks"' : '') + '>' + X.angka + '</b>', ketHtml: X.ket || '', gambar: X.angka == null ? '' : GB[k], isiHtml: X.isi || '', pendek: X.angka == null })
      + '<main class="w3-isi' + (X.angka == null ? '' : ' w3-naik') + '">' + X.h + '</main></div>';
    var i2 = lb.querySelector('.w3-gulir'); if (i2) i2.scrollTop = y; W.paralaks(lb);
    if (k === 'forum' && atas && i2) setTimeout(function () { i2.scrollTop = i2.scrollHeight; }, 60);
  }
  function subJudul(k) { var D = DATA[k === 'poin' ? 'poin|' + POIN.minggu : k]; if (SRT[k] && D && D.isi && D.isi.harian) return 'Data ' + nmTgl(D.isi.harian.mulai, 1) + ' s/d ' + nmTgl(D.isi.harian.sampai, 1); if (k === 'forum') return 'Baca saja, ' + (D && D.dihitung ? 'diperbarui ' + D.dihitung : 'memuat…'); if (k === 'poin') return 'Baca saja, papan yang sama dengan karyawan'; if (D && D.label && /undefined|NaN/.test(D.label)) return D.isi && D.isi.bulan ? 'Bulan ' + D.isi.bulan : 'Ringkasan berkala, lihat saja'; return D && D.label ? 'Hari tambang ' + D.label : 'Ringkasan berkala, lihat saja'; }
  function tutupLembar() {
    if (!lembar) return; var L = lembar; lembar = null; layar = ''; if (LAP && LAP.gambar) try { URL.revokeObjectURL(LAP.gambar); } catch (e) { /* */ } LAP = null; lapMuat = '';
    L.latar.classList.remove('buka'); L.el.classList.remove('buka'); L.tanda.remove(); setTimeout(function () { try { L.latar.remove(); L.el.remove(); } catch (e) { /* */ } }, tenang() ? 0 : 420);
  }
  function pasangSeret(lb) { /* tarik pegangan ke bawah = tutup */
    var y0 = null, dy = 0;
    lb.addEventListener('touchstart', function (e) { var g = lb.querySelector('.w3-gulir'); if (!e.target.closest('.w3-kepala') || (g && g.scrollTop > 2)) return; y0 = e.touches[0].clientY; dy = 0; lb.style.transition = 'none'; }, { passive: true });
    lb.addEventListener('touchmove', function (e) { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); lb.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    lb.addEventListener('touchend', function () { if (y0 == null) return; y0 = null; lb.style.transition = ''; lb.style.transform = ''; if (dy > 110) tutupLembar(); }, { passive: true });
  }

  /* ---------- muat data ---------- */
  function kunci(k) { return k === 'poin' ? 'poin|' + POIN.minggu : k; }
  function muat(k, paksa, diam) {
    var kk = kunci(k); if (JANJI[k]) { if (lembar && !diam) gambarLembar(false); JANJI[k].then(function (h) { if (!(h && h.ok && h.isi) && !DATA[k]) GALAT[k] = (h && h.pesan) || 'Belum bisa dimuat.'; if (lembar && layar === k) gambarLembar(false); }); return; } if (MUAT[kk] || (DATA[kk] && !paksa)) return; MUAT[kk] = true; GALAT[kk] = ''; if (lembar && !diam) gambarLembar(false);
    panggil(k, k === 'poin' ? { minggu: POIN.minggu === 'berjalan' ? 'berjalan' : '' } : {}, k === 'forum' || k === 'poin' ? 60000 : 280000).then(function (h) {
      MUAT[kk] = false; if (h && h.ok && h.isi) { DATA[kk] = h; simpanHp(); if (h.lama) segarkan(k); } else GALAT[kk] = (h && h.pesan) || 'Belum bisa dimuat.';
      if (lembar && layar === k) gambarLembar(k === 'forum'); if (el && (k === 'ringkasan' || k === 'armada')) { gambar(); if (k === 'ringkasan' && DATA.ringkasan && punya('armada') && !(MENU.sorot && MENU.sorot.units && MENU.sorot.units.length)) muat('armada', false, true); }
    }, function () { MUAT[kk] = false; if (!DATA[kk]) GALAT[kk] = 'Belum bisa dimuat. Coba lagi.'; if (lembar && layar === k) gambarLembar(false); if (el && k === 'ringkasan') gambar(); });
  }
  function keadaan(k) {
    var kk = kunci(k);
    if (GALAT[kk] && !DATA[kk]) return W.gagal({ ket: GALAT[kk], tombol: { t: 'Coba lagi', attr: 'data-p="segar"' } });
    if (!DATA[kk]) return W.memuat(4) + '<p class="w3-ket" style="text-align:center">Menyiapkan angka. ' + (k === 'forum' || k === 'poin' ? 'Sebentar.' : 'Sebentar.') + '</p>';
    return GALAT[kk] ? W.pesan('salah', GALAT[kk], 'Yang tampil data terakhir.') : '';
  }
  function catatan(D, isi) {
    var c = [].concat((isi && isi.catatan) || []).map(function (x) { return String(x).replace(/Trintin WHL dan CPS/g, 'Trintin'); });
    if (D && D.gagal && D.gagal.length) c.push('Sebagian data belum terbaca: ' + D.gagal.join(', ') + '. Angka yang tampil = yang terbaca.');
    if (D && D.dihitung) c.push('Dihitung ' + D.dihitung + ' WIB.');
    return c.map(function (x) { return ket(esc(x)); }).join('');
  }
  function chip(s) { var x = ST[s] || ST.netral; return W.lencana(x[0], x[1]); }
  function tile(nilai, label, bawah) { return '<div><b' + (String(nilai).length > 7 ? ' class="pj"' : '') + '>' + nilai + '</b><span>' + esc(label) + '</span>' + (bawah ? '<em>' + bawah + '</em>' : '') + '</div>'; }
  function banding(n, b, satuan) { if (b == null || n == null) return ''; var d = n - b; if (!d) return 'sama dengan hari sebelumnya'; return (d > 0 ? 'naik ' : 'turun ') + ang(Math.abs(d), 1) + (satuan || '') + ' dari hari sebelumnya'; }
  /* batang satu warna (satu seri, tanpa legenda), label angka di ujung, garis standar opsional */
  function batang(baris, maks, fmt, std) {
    maks = maks || Math.max.apply(null, baris.map(function (r) { return Math.max(Number(r.v) || 0, std || 0); }).concat([1]));
    return baris.map(function (r) { return W.meter({ persen: Math.max(0, Math.min(100, (Number(r.v) || 0) / maks * 100)).toFixed(1), kiri: r.l, kanan: fmt(r.v), tanda: std ? Math.min(100, std / maks * 100).toFixed(1) : null }); }).join('');
  }
  function hariPendek(l) { return String(l || '').split(' ').slice(0, 1)[0]; } /* '14 Des 2026' -> '14' untuk kaki tiang */
  function tglPendek(l) { return String(l || '').replace(/ 20\d\d$/, ''); }
  function isiBagian(k) {
    if (k === 'laporan') return { h: isiLaporan() };
    var s = keadaan(k); if (!DATA[kunci(k)]) return { h: (k === 'poin' ? pilihPoin() : '') + s };
    var D = DATA[kunci(k)], I = D.isi, X = { ringkasan: isiRingkasan, armada: isiArmada, produktivitas: isiProduktivitas, solar: isiSolar, laba: isiLaba, kpi: isiKpi, safety: isiSafety, forum: isiForum, poin: isiPoin }[k](I, D);
    X.h = s + X.h + catatan(D, I); return X;
  }
  function stKm(T) { return chip(T.proyeksiPersen >= (T.baik || 80) ? 'hijau' : T.proyeksiPersen >= 70 ? 'kuning' : 'merah'); }
  /* ---------- sortir-bos-26des: pilih armada (WHL / CPS) dan waktu (hari, minggu, bulan, rentang). Semua dijumlah di HP dari baris harian, jadi langsung tampil ---------- */
  var SRT = {}, BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function geser(t, n) { return new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)) + n * 864e5).toISOString().slice(0, 10); }
  function jarakHari(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1; }
  function ujung(ym) { return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).toISOString().slice(0, 10); }
  function geserBln(ym, n) { return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7); }
  function nmBln(ym) { return BLN[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); }
  function nmTgl(t, thn) { return +t.slice(8, 10) + ' ' + BLN[+t.slice(5, 7) - 1].slice(0, 3) + (thn ? ' ' + t.slice(0, 4) : ''); }
  function jepit(t, H) { return t < H.mulai ? H.mulai : t > H.sampai ? H.sampai : t; }
  function srt(k, H) {
    var s = SRT[k]; if (!s) { var bl = geserBln(H.sampai.slice(0, 7), -1); s = SRT[k] = { kel: '', j: k === 'laba' && bl + '-01' >= H.mulai.slice(0, 8) + '01' ? 'bulan' : 'hari', t: k === 'laba' && ujung(bl) >= H.mulai ? ujung(bl) : H.sampai, akhir: H.sampai, a: H.sampai.slice(0, 8) + '01', b: H.sampai }; }
    if (s.akhir !== H.sampai) { if (s.t === s.akhir) s.t = H.sampai; if (s.b === s.akhir) s.b = H.sampai; s.akhir = H.sampai; }
    s.t = jepit(s.t, H); s.a = jepit(s.a, H); s.b = jepit(s.b, H); return s;
  }
  /** rentang yang dipilih + rentang pembanding yang sama panjang */
  function rentang(s, H) {
    var a, b, pa, pb, n; if (s.j === 'hari') { a = b = s.t; n = nmTgl(a, 1); } else if (s.j === 'minggu') { b = s.t; a = geser(b, -6); if (a < H.mulai) a = H.mulai; n = nmTgl(a) + ' – ' + nmTgl(b, 1); }
    else if (s.j === 'bulan') { a = s.t.slice(0, 8) + '01'; b = jepit(ujung(s.t.slice(0, 7)), H); n = nmBln(a); } else { a = s.a <= s.b ? s.a : s.b; b = s.a <= s.b ? s.b : s.a; n = nmTgl(a, a.slice(0, 4) !== b.slice(0, 4)) + ' – ' + nmTgl(b, 1); }
    if (s.j === 'bulan') { var pm = geserBln(a.slice(0, 7), -1); pa = pm + '-01'; pb = ujung(pm); if (b < ujung(a.slice(0, 7)) && +pb.slice(8) > +b.slice(8)) pb = pm + b.slice(7); } else { pb = geser(a, -1); pa = geser(pb, 1 - jarakHari(a, b)); }
    return { a: a, b: b, n: n, hari: jarakHari(a, b), jalan: s.j === 'bulan' && b < ujung(a.slice(0, 7)), pa: pa, pb: pb, padaLalu: pa >= H.mulai, kata: s.j === 'hari' ? 'hari sebelumnya' : s.j === 'minggu' ? '7 hari sebelumnya' : s.j === 'bulan' ? (b < ujung(a.slice(0, 7)) ? 'tanggal yang sama bulan lalu' : 'bulan sebelumnya') : 'rentang sebelumnya' };
  }
  function bilahSortir(k, H) {
    var s = srt(k, H), r = rentang(s, H), J = [['hari', 'Harian'], ['minggu', 'Mingguan'], ['bulan', 'Bulanan'], ['rentang', 'Rentang']], idx = function (L, v) { return L.map(function (x) { return x[0]; }).indexOf(v); };
    var tb = function (d, mati) { return '<button type="button" class="srG" data-p="sgeser:' + d + '"' + (mati ? ' disabled' : '') + ' aria-label="' + (d < 0 ? 'Mundur' : 'Maju') + '">' + (d < 0 ? '‹' : '›') + '</button>'; }, inp = function (n, v, l) { return '<label><small>' + l + '</small><input type="date" data-s="' + n + '" value="' + v + '" min="' + H.mulai + '" max="' + H.sampai + '"></label>'; }, tengah;
    if (s.j === 'rentang') return '<div class="srB">' + W.tab(J.map(function (x) { return { t: x[1], attr: 'data-p="sjen:' + x[0] + '"' }; }), 3) + '<div class="srN dua">' + inp('a', s.a, 'Dari') + inp('b', s.b, 'Sampai') + '</div></div>';
    if (s.j === 'bulan') { var o = '', m = H.sampai.slice(0, 7); for (; m >= H.mulai.slice(0, 7); m = geserBln(m, -1)) o += '<option value="' + m + '"' + (m === s.t.slice(0, 7) ? ' selected' : '') + '>' + nmBln(m) + (m === H.sampai.slice(0, 7) && H.sampai < ujung(m) ? ' (berjalan)' : '') + '</option>'; tengah = '<label><select data-s="bulan" aria-label="Pilih bulan">' + o + '</select></label>'; }
    else tengah = s.j === 'hari' ? '<label><input type="date" aria-label="Pilih tanggal" data-s="t" value="' + s.t + '" min="' + H.mulai + '" max="' + H.sampai + '"></label>' : '<b>' + r.n + '</b>';
    return '<div class="srB">' + W.tab(J.map(function (x) { return { t: x[1], attr: 'data-p="sjen:' + x[0] + '"' }; }), idx(J, s.j)) + '<div class="srN">' + tb(-1, r.a <= H.mulai) + tengah + tb(1, r.b >= H.sampai) + '</div></div>';
  }
  function bandingLalu(n, b, r, fmt) { if (!r.padaLalu || b == null) return ''; var d = n - b; return d ? (d > 0 ? 'naik ' : 'turun ') + fmt(Math.abs(d)) + ' dari ' + r.kata : 'sama dengan ' + r.kata; }
  function klikSortir(p) {
    var H = DATA[layar] && DATA[layar].isi.harian, s = H && srt(layar, H), arah = 0; if (!s) return;
    if (p[0] === 'skel') { if (s.kel === p[1]) return; s.kel = p[1] || ''; } else if (p[0] === 'sjen') { if (s.j === p[1]) return; s.j = p[1]; }
    else { arah = +p[1]; s.t = s.j === 'hari' ? geser(s.t, arah) : s.j === 'minggu' ? geser(s.t, arah * 7) : ujung(geserBln(s.t.slice(0, 7), arah)); s.t = jepit(s.t, H); }
    gambarLembar(false);
  }
  function ubahSortir(e) {
    var i = e.target, n = i.getAttribute && i.getAttribute('data-s'), H = DATA[layar] && DATA[layar].isi && DATA[layar].isi.harian; if (!n || !H || !i.value) return; var s = srt(layar, H);
    if (n === 'bulan') s.t = jepit(ujung(i.value), H); else s[n] = jepit(i.value, H); gambarLembar(false);
  }
  /** jumlah ringkasan satu rentang. target = target KM bulan dibagi rata per hari, lalu menurut jumlah unit armada */
  /* rute-alr-26des (Pak Fanza: "jangan rute lain, kasi rutenya apa"). Dicek dari Database Input DO: Des 2026 cuma PORT-ALR, Okt cuma MIP-PORT, Nov tidak ada. Ada rute baru = tambah di sini. */
  function namaRute(t) { return t >= '2026-12-01' ? 'PORT-ALR' : t >= '2026-10-01' ? 'MIP-PORT' : 'Rute lain'; }
  function jumlahR(H, a, b, kel) {
    var o = { lainR: {}, bsr: 0, port: 0, lain: 0, ton: 0, km: 0, target: 0, d: 0 }, U = H.unit, bagi = (kel === 'WHL' ? U[0] : kel === 'CPS' ? U[1] : U[0] + U[1]) / (U[0] + U[1]), t, penuh = true;
    H.baris.forEach(function (x) { if (x[0] < a || x[0] > b || (kel === 'WHL' && x[1]) || (kel === 'CPS' && !x[1])) return; o.bsr += x[2]; o.port += x[3]; o.lain += x[4]; if (x[4]) { var nr = namaRute(x[0]); o.lainR[nr] = (o.lainR[nr] || 0) + x[4]; } o.ton += x[5]; o.km += x[6]; if (x[7] === 'D') o.d = 1; });
    for (t = a; t <= b; t = geser(t, 1)) { var m = H.target[t.slice(0, 7)] || 0; if (!m) penuh = false; o.target += m / +ujung(t.slice(0, 7)).slice(8) * bagi; }
    o.rit = o.bsr + o.port + o.lain; o.pct = penuh && o.target ? Math.round(o.km / o.target * 100) : null; return o;
  }
  function kolomRit(H, a, b, kel) {
    var L = [], n = jarakHari(a, b), t, u; if (n < 7) { a = geser(b, -6); if (a < H.mulai) a = H.mulai; n = 7; }
    if (n <= 8) for (t = a; t <= b; t = geser(t, 1)) L.push([t, t, '' + +t.slice(8)]);
    else if (n <= 62) for (t = a; t <= b; t = geser(u, 1)) { u = geser(t, 6); if (u > b) u = b; L.push([t, u, +t.slice(8) + '–' + +u.slice(8)]); }
    else for (t = a; t <= b; t = geser(u, 1)) { u = ujung(t.slice(0, 7)); if (u > b) u = b; L.push([t, u, BLN[+t.slice(5, 7) - 1].slice(0, 3)]); }
    return kotak(n <= 8 ? 'Ritase per hari' : n <= 62 ? 'Ritase per 7 hari' : 'Ritase per bulan', W.kolom(L.map(function (x, i) { var r = jumlahR(H, x[0], x[1], kel).rit; return { n: r, t: ang(r), l: x[2], kini: i === L.length - 1 }; }), 'Ritase') + ket(esc(nmTgl(a) + ' sampai ' + nmTgl(b, 1) + '.')));
  }
  /* gangguan-bos-26des (Pak Fanza: "biar bos tau oh ada faktor hujan faktor macet"). gg[tgl] = [mm, jam, hujan 0/1/2 lebat, macet, ditutup, stop 0/1/2 cuma PORT-ALR, antre]. Tanpa unit efektif. */
  function namaGg(g, rinci) {
    var o = []; if (g[4]) o.push('jalan ditutup / longsor'); if (g[5]) o.push(g[5] === 2 ? 'stop muat PORT-ALR' : 'stop muat'); if (g[2]) o.push((g[2] === 2 ? 'hujan lebat' : 'hujan') + (rinci && g[0] >= 20 ? ' ' + ang(Math.round(g[0])) + ' mm' : '')); if (g[3]) o.push('jalan macet / licin'); if (g[6]) o.push('antre panjang');
    var s = o.join(', '); return s.charAt(0).toUpperCase() + s.slice(1);
  }
  var ARTI = { 'Hujan': 'Jalan hauling jadi licin dan berlumpur. Truk jalan pelan atau berhenti dulu sampai aman, jadi satu rit makan waktu lebih lama. Setelah hujan reda, jalan masih perlu waktu untuk kering atau dirapikan.',
    'Jalan macet / licin': 'Truk menumpuk di jalan, misalnya di tanjakan atau karena ada unit yang tertahan. Waktu jalan bertambah, jumlah rit per unit bisa turun.',
    'Jalan ditutup / longsor': 'Truk tidak bisa lewat sampai jalan dibuka atau diperbaiki. Unit yang sudah siap pun ikut menunggu.',
    'Stop muat': 'Muatan dihentikan sementara dari lokasi muat, jadi truk menunggu walau unit dan jalannya siap. Kalau tertulis PORT-ALR, yang berhenti hanya rute itu, rute lain tetap jalan.',
    'Antre panjang': 'Truk menunggu giliran muat atau bongkar. Waktu habis di antrean, bukan di jalan.' };
  function nmHari(t) { return ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date(t + 'T12:00:00Z').getUTCDay()] + ', ' + +t.slice(8, 10) + ' ' + BLN[+t.slice(5, 7) - 1]; }
  function ceritaGg(g) {
    var o = []; if (g[2]) o.push((g[2] === 2 ? 'Hujan lebat' : 'Hujan') + (g[0] ? ', total ' + ang(g[0]) + ' mm' : '') + (g[1] ? ', turun sekitar ' + ang(g[1]) + ' jam' : '') + '.');
    if (g[4]) o.push('Ada laporan jalan ditutup atau longsor.'); if (g[3]) o.push('Ada laporan jalan macet atau licin.'); if (g[5]) o.push(g[5] === 2 ? 'Ada stop muat di rute PORT-ALR saja.' : 'Ada laporan stop muat.'); if (g[6]) o.push('Ada laporan antre panjang.'); return o;
  }
  /** gangguan-depan-26des (Pak Fanza: "kluarin di depan sini, tulis 1-2 baris, pencet baru kluar semua"): kartu bulan berjalan di Beranda, tepat di bawah Hari tambang. */
  function ggDepan() {
    var D = DATA.ringkasan, H = D && D.isi && D.isi.harian; if (!punya('ringkasan') || (H && !H.gg)) return ''; if (!H) return '<div class="kartu ggDp ggTg"><b>Gangguan lapangan</b>' + (menuMuat || MUAT.ringkasan || antre.indexOf('ringkasan') >= 0 ? '<small>Memuat gangguan…</small>' : '<small>Belum bisa dimuat.</small><button type="button" class="tUtama" data-p="angkaUlang">Coba lagi</button>') + '</div>'; /* tambahan-bos-26des */ var a = H.sampai.slice(0, 8) + '01', x = document.querySelector('#isi .ggDp');
    var h = kotakGg(H, { a: a < H.mulai ? H.mulai : a, b: H.sampai }, '', 1); return h && x && x.open ? h.replace('<details ', '<details open ') : h;
  }
  function kotakGg(H, r, kel, depan) {
    var G = H.gg; if (!G) return ''; var hr = r.a === r.b && !depan ? r.a : ''; /* Harian: ringkasnya hari itu, dipencet keluar hari itu + sebulan (Pak Fanza: "gabisa di pencet") */
    if (hr) { var a1 = hr.slice(0, 8) + '01'; r = { a: a1 < H.mulai ? H.mulai : a1, b: hr }; if (!G[hr]) r.a = hr; }
    var L = Object.keys(G).filter(function (t) { return t >= r.a && t <= r.b; }).sort(), n = L.length, judul = 'Gangguan lapangan'; if (!n) return kotak(judul, ket('Belum ada catatan untuk periode ini. Gangguan mulai dicatat 25 November 2026.'));
    var ada = L.filter(function (t) { return G[t].slice(2).some(Boolean); }); if (!ada.length) return kotak(judul, ket('Tidak ada laporan hujan, macet, jalan ditutup, stop muat, atau antre di periode ini.'));
    var psn = function (j) { return Math.round(j / n * 100) + '%'; };
    var hit = function (f) { return L.filter(function (t) { return f(G[t]); }).length; }, lb = hit(function (g) { return g[2] === 2; });
    var B = [['Hujan', hit(function (g) { return g[2]; }), '#3f8fe0'], ['Jalan macet / licin', hit(function (g) { return g[3]; }), '#e0962c'], ['Jalan ditutup / longsor', hit(function (g) { return g[4]; }), '#c8434b'], ['Stop muat', hit(function (g) { return g[5]; }), '#8b6fd6'], ['Antre panjang', hit(function (g) { return g[6]; }), '#2a9d78']].filter(function (x) { return x[1]; }).sort(function (a, b) { return b[1] - a[1]; });
    var h = B.map(function (x) { return '<div class="ggR"><b>' + x[0] + (x[0] === 'Hujan' && lb ? ', ' + lb + ' hari lebat' : '') + '</b><strong>' + x[1] + ' hari <em class="ggP">' + psn(x[1]) + '</em></strong><i><u style="width:' + (x[1] / n * 100).toFixed(1) + '%;background:' + x[2] + '"></u></i></div>'; }).join('');
    var R = ada.map(function (t) { return [t, jumlahR(H, t, t, kel).rit]; }).sort(function (a, b) { return a[1] - b[1]; }).slice(0, 5);
    if (hr) h = brs(nmTgl(hr), G[hr].slice(2).some(Boolean) ? namaGg(G[hr], 1) + (G[hr][1] ? '. Hujan sekitar ' + ang(G[hr][1]) + ' jam' : '') : 'Tidak ada gangguan', ang(jumlahR(H, hr, hr, kel).rit) + ' rit') + '<p class="ggJ">Bulan ini s/d ' + nmTgl(hr) + '</p>' + h;
    if (n > 3) { /* jelas-gangguan-26des: per hari ditulis fakta yang tercatat; sebab-akibat tidak dipastikan karena ritase juga ikut unit siap */
      var rt = Math.round(jumlahR(H, r.a, r.b, kel).rit / jarakHari(r.a, r.b));
      h += '<p class="ggJ">' + R.length + ' hari dengan ritase terendah saat ada gangguan</p><p class="w3-ket">Rata-rata periode ini <b>' + ang(rt) + ' rit sehari</b>. Ini hari yang paling rendah, dan kejadian yang tercatat hari itu.</p>'
        + R.map(function (x) { var g = G[x[0]], s = rt - x[1], bs = geser(x[0], 1), J = jumlahR(H, x[0], x[0], kel);
          return '<div class="ggH"><div><b>' + nmHari(x[0]) + '</b><strong>' + ang(x[1]) + ' rit</strong></div><p class="ggS">' + (s > 0 ? ang(s) + ' rit di bawah rata-rata' : s < 0 ? ang(-s) + ' rit di atas rata-rata' : 'Sama dengan rata-rata') + ', ' + ang(J.ton) + ' ton</p><ul>' + ceritaGg(g).map(function (c) { return '<li>' + c + '</li>'; }).join('') + (bs <= H.sampai ? '<li>Besoknya ' + ang(jumlahR(H, bs, bs, kel).rit) + ' rit.</li>' : '') + '</ul></div>'; }).join('');
      h += '<p class="ggJ">Pengaruh tiap gangguan di lapangan</p>' + B.map(function (x) { return '<div class="ggH"><div><b>' + x[0] + '</b></div><p>' + ARTI[x[0]] + '</p></div>'; }).join('');
    }
    /* rincian baru terbuka saat dipencet (Pak Fanza) */
    var pendek = B.slice(0, 3).map(function (x, i) { var s = x[0].split(' / ')[0].replace('Jalan macet', 'Macet').replace(' panjang', ''); return (i ? s.toLowerCase() : s) + ' ' + x[1] + ' hari (' + psn(x[1]) + ')'; }).join(', ');
    if (depan) judul += ' ' + nmBln(r.b); if (hr) pendek = G[hr].slice(2).some(Boolean) ? namaGg(G[hr], 1) : 'Tidak ada gangguan di hari ini';
    return '<details class="' + (depan ? 'kartu ggDp' : 'w3-kotak') + ' ggD"' + (depan ? '' : ' data-w3u') + '><summary><span><b>' + judul + '</b><small>' + pendek + '</small></span><em aria-hidden="true"></em></summary>' + (h + '<p class="ggJ">Cara membaca</p><ul class="ggC"><li>Ada gangguan di <b>' + ada.length + ' dari ' + n + ' hari</b>.</li><li>Persen = jumlah hari kena gangguan dibagi ' + n + ' hari. Contoh: ' + B[0][0].split(' / ')[0].toLowerCase() + ' ' + B[0][1] + ' hari dari ' + n + ' hari = ' + psn(B[0][1]) + '.</li><li>Satu hari bisa kena lebih dari satu gangguan, jadi kalau dijumlah bisa lebih dari 100%.</li><li>Satu hari dihitung dari jam 06.00 sampai 06.00 besoknya.</li><li>Sumber: laporan grup WA lapangan dan data hujan di sekitar KM 107.</li><li>Gangguan bukan satu-satunya penyebab ritase turun. Jumlah unit yang siap juga berpengaruh.</li></ul>') + '</details>';
  }
  function isiRingkasanS(I) {
    var H = I.harian, s = srt('ringkasan', H), r = rentang(s, H), A = jumlahR(H, r.a, r.b, s.kel), Z = r.padaLalu ? jumlahR(H, r.pa, r.pb, s.kel) : null, hr = s.j === 'hari', ta = hr ? r.a.slice(0, 8) + '01' : r.a, T = hr ? jumlahR(H, ta, r.b, s.kel) : A, ym = r.b.slice(0, 7), jh = +ujung(ym).slice(8), sebulan = hr || s.j === 'bulan', jalan = sebulan && r.b < ujung(ym);
    var nmP = jalan ? 'proyeksi target KM' : 'target KM tercapai', stP = function (p) { return stKm({ proyeksiPersen: p, baik: (I.target || {}).baik || 80 }); };
    var h = bilahSortir('ringkasan', H) + '<div class="pnRk">' + tile(ang(A.ton), 'ton') + (T.pct != null ? tile(T.pct + '%', nmP, stP(T.pct)) : tile(ang(A.km), 'km tempuh'))
      + (hr && !s.kel && r.b === H.sampai ? tile(ang(I.hari.bd), 'unit BD (tidak muat)') : hr ? tile(ang(A.km), 'km tempuh') : tile(ang(A.rit / r.hari, 1), 'rit per hari')) + '</div>';
    var bar = function (n, kc, p, v) { return '<div class="srP"><div><span><b>' + n + '</b><small>' + kc + '</small></span><strong>' + (p == null ? v : p + '%') + '</strong></div>' + (p == null ? '' : '<i><u style="width:' + Math.min(100, p) + '%"></u></i><p><span>' + v + '</span>' + stP(p) + '</p>') + '</div>'; };
    /* gabung-pa-26des (Pak Fanza): WHL + CPS satu angka, tidak dipisah */
    var nU = s.kel ? H.unit[s.kel === 'WHL' ? 0 : 1] : H.unit[0] + H.unit[1];
    h += kotak('Trintin', bar(ang(nU) + ' unit', ang(A.ton) + ' ton', T.pct, ang(A.rit) + ' rit')
      + (T.pct != null ? ket((jalan ? 'Persen = proyeksi target KM ' + nmBln(ym) + ' kalau rata-rata per hari tetap.' : 'Persen = KM tempuh dibanding target KM ' + (sebulan ? nmBln(ym) : esc(r.n)) + '.') + (s.kel ? ' Target dibagi menurut jumlah unit.' : '')) : ket('Target KM periode ini belum ada angkanya, jadi persennya tidak dihitung.')));
    h += kolomRit(H, r.a, r.b, s.kel);
    var R = [{ n: A.bsr, l: 'BSR-107', t: ang(A.bsr) }, { n: A.port, l: '107-PORT', t: ang(A.port) }]; Object.keys(A.lainR).sort().reverse().forEach(function (k) { R.push({ n: A.lainR[k], l: k, t: ang(A.lainR[k]) }); });
    h += kotak('Rute', W.donat(R, { judul: 'Rit per rute', ket: 'rit', tengah: ang(A.rit) }) || brs('BSR-107', '', ang(A.bsr)) + brs('107-PORT', '', ang(A.port)));
    if (T.pct != null) { var pn = sebulan ? T.target / (+r.b.slice(8)) * jh : T.target, se = T.target, sl = Math.round(T.km - se);
      h += kotak('Target KM ' + (sebulan ? nmBln(ym) : esc(r.n)) + (s.kel ? ', ' + s.kel : ''), W.meter({ persen: Math.min(100, T.km / pn * 100).toFixed(1), kiri: jalan ? 'Tercapai s/d ' + nmTgl(r.b) : 'Tercapai', kanan: Math.round(T.km / pn * 100) + '%', tanda: jalan ? (se / pn * 100).toFixed(1) : null }) + (jalan ? ket('Garis tegak = seharusnya s/d ' + nmTgl(r.b) + '.') : '')
        + brs('Tercapai', '', ang(T.km) + ' km') + (jalan ? brs('Seharusnya s/d ' + nmTgl(r.b), '', ang(Math.round(se)) + ' km') : '') + brs('Selisih', '', (sl >= 0 ? '+' : '') + ang(sl) + ' km') + brs(sebulan ? 'Target bulan' : 'Target periode', '', ang(Math.round(pn)) + ' km') + (jalan ? brs('Proyeksi akhir bulan', ang(Math.round(T.km / +r.b.slice(8) * jh)) + ' km kalau rata-rata per hari tetap', T.pct + '%', stP(T.pct)) : '')); }
    h += kotakGg(H, r, s.kel);
    if (jalan) { var d = +r.b.slice(8); h += kotak('Bulan berjalan (' + d + ' hari)', '<div class="pnRk">' + tile(ang(T.rit), 'rit total', ang(T.rit / d, 1) + ' rit / hari') + tile(ang(T.ton), 'ton total', ang(T.ton / d) + ' t / hari') + '</div>') + kotak('Perkiraan akhir bulan', '<div class="pnRk">' + tile(ang(Math.round(T.rit / d * jh)), 'rit') + tile(ang(Math.round(T.ton / d * jh)), 'ton') + '</div>' + ket('Kalau rata-rata per hari tetap seperti sekarang, ' + jh + ' hari.')); }
    if (A.d) h += ket('Sebagian atau semua angka periode ini dari DO.');
    return { label: 'Ritase' + (s.kel ? ' ' + s.kel : '') + ', ' + r.n, angka: ang(A.rit) + '<i>rit</i>', ket: Z ? esc(bandingLalu(A.rit, Z.rit, r, function (n) { return ang(n) + ' rit'; })) : '', h: h };
  }
  function isiLabaS(I) {
    var H = I.harian, s = srt('laba', H), r = rentang(s, H), ok = function (g) { return !s.kel || H.armada[g].indexOf(s.kel) >= 0; }, nol = function () { return { rit: 0, ton: 0, om: 0, bi: 0 }; };
    var tb = function (o, x) { o.rit += x[3]; o.ton += x[4]; o.om += x[5]; o.bi += x[6]; }, A = nol(), Z = nol(), G = {}, R = {}, mg = function (o) { return o.om ? (o.om - o.bi) / o.om * 100 : null; };
    H.baris.forEach(function (x) { if (!ok(x[1])) return; if (x[0] >= r.a && x[0] <= r.b) { tb(A, x); tb(G[x[1]] = G[x[1]] || nol(), x); tb(R[x[2]] = R[x[2]] || nol(), x); } else if (x[0] >= r.pa && x[0] <= r.pb) tb(Z, x); });
    var B = s.j === 'bulan' ? H.bulan[r.a.slice(0, 7)] : null, u = B && B['k' + s.kel], tutup = r.b < H.sampai.slice(0, 8) + '01', bersih = A.om - A.bi;
    var h = bilahSortir('laba', H) + '<div class="pnRk">' + tile(rp(A.om), 'pendapatan') + tile(rp(A.bi), 'biaya') + tile(pct(mg(A)), 'margin') + '</div>';
    if (!A.rit) return { label: 'Laba bersih, ' + r.n, angka: rp(0), teks: 1, ket: '', h: h + W.kosong({ gambar: 'laba', judul: 'Belum ada DO di periode ini' }) };
    h += kotak('Trintin', brs(B ? ang(Object.keys(G).reduce(function (n, g) { return n + (B.g[g] || 0); }, 0)) + ' unit' : 'Semua unit', ang(A.rit) + ' rit, ' + ang(A.ton) + ' ton', rp(bersih), 'margin ' + pct(mg(A))), 'pnRapat');
    h += kotak('Per rute', Object.keys(R).sort(function (a, b) { return R[b].rit - R[a].rit; }).map(function (q) { var o = R[q]; return brs(H.rute[q], ang(o.rit) + ' rit, ' + ang(o.ton) + ' ton', rp(o.om - o.bi), 'laba'); }).join(''), 'pnRapat');
    var daftar = function (j, L) { return kotak(j, L.map(function (x) { return brs(x[0], ang(x[2]) + ' rit', rp(x[3]), 'margin ' + pct(x[4])); }).join(''), 'pnRapat'); };
    h += u && u.n ? daftar('5 unit laba tertinggi', u.atas) + daftar('5 unit laba terendah', u.bawah) + (u.rugi ? ket(ang(u.rugi) + ' dari ' + ang(u.n) + ' unit rugi di bulan ini.') : '') : ket('Daftar unit laba tertinggi dan terendah ada di pilihan Bulanan.');
    return { label: 'Laba bersih' + (s.kel ? ' ' + s.kel : '') + ', ' + r.n + (tutup ? '' : ' (belum ditutup)'), angka: rp(bersih), teks: 1, ket: Z.rit ? esc(r.kata + ' ' + rp(Z.om - Z.bi)) : '', h: h };
  }
  function isiRingkasan(I) {
    if (I.harian && I.harian.baris && I.harian.baris.length) return isiRingkasanS(I);
    var H = I.hari, B = I.banding || {}, T = I.target, M = I.mtd, L = I.tren || [];
    var h = '<div class="pnRk">' + tile(ang(H.ton), H.tonEstimasi ? 'ton (sebagian estimasi)' : 'ton', esc(banding(H.ton, B.ton, ' t')))
      + (T ? tile(ang(T.proyeksiPersen) + '%', 'proyeksi target KM', stKm(T)) : '')
      + tile(ang(H.bd), 'unit BD (tidak muat)') + '</div>';
    if ((I.kelompok || []).length) h += kotak('Trintin', I.kelompok.map(function (k) { return brs('Trintin ' + k.nama, ang(k.ton) + ' ton, ' + ang(k.unit) + ' unit', ang(k.rit) + ' rit', 'bulan ini ' + ang(k.mtdRit) + ' rit, ' + ang(k.mtdTon) + ' ton'); }).join(''), 'pnRapat');
    h += kotak('Ritase 7 hari', W.kolom(L.map(function (d, i) { return { n: d.rit, t: ang(d.rit), l: hariPendek(d.label), kini: i === L.length - 1 }; }), 'Ritase 7 hari') + (L.length ? ket(esc(tglPendek(L[0].label) + ' sampai ' + tglPendek(L[L.length - 1].label) + '.')) : ''));
    var R = [{ n: H.ritBsr, l: 'BSR-107', t: ang(H.ritBsr) }, { n: H.ritPort, l: '107-PORT', t: ang(H.ritPort) }]; if (H.ritLain) R.push({ n: H.ritLain, l: 'PORT-ALR', t: ang(H.ritLain) });
    h += kotak('Rute', W.donat(R, { judul: 'Rit per rute', ket: 'rit', tengah: ang(H.rit) }) || brs('BSR-107', '', ang(H.ritBsr)) + brs('107-PORT', '', ang(H.ritPort)));
    if (T) h += kotak('Target KM ' + ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][+String(T.bulan).slice(5, 7) - 1] + ' ' + String(T.bulan).slice(0, 4), W.meter({ persen: T.persen || 0, kiri: 'Tercapai s/d kemarin', kanan: ang(T.persen) + '%', tanda: T.targetKm ? T.seharusnyaKm / T.targetKm * 100 : null }) + ket('Garis tegak = seharusnya s/d kemarin.')
      + brs('Tercapai s/d kemarin', '', ang(T.kmSdKemarin) + ' km') + brs('Seharusnya s/d kemarin', '', ang(T.seharusnyaKm) + ' km') + brs('Selisih', '', (T.selisihKm >= 0 ? '+' : '') + ang(T.selisihKm) + ' km') + brs('Target bulan', '', ang(T.targetKm) + ' km') + (T.proyeksiPersen != null ? brs('Proyeksi akhir bulan', ang(T.proyeksiKm) + ' km kalau rata-rata per hari tetap', ang(T.proyeksiPersen) + '%', stKm(T)) : ''));
    h += kotak('Bulan berjalan (MTD, ' + ang(M.hari) + ' hari)', '<div class="pnRk">' + tile(ang(M.rit), 'rit total', ang(M.ritPerHari, 1) + ' rit / hari') + tile(ang(M.ton), 'ton total', ang(M.tonPerHari) + ' t / hari') + '</div>');
    if (M.kiraRit) h += kotak('Perkiraan akhir bulan', '<div class="pnRk">' + tile(ang(M.kiraRit), 'rit') + tile(ang(M.kiraTon), 'ton') + '</div>' + ket('Kalau rata-rata per hari tetap seperti sekarang, ' + ang(M.jmlHari) + ' hari.'));
    return { label: 'Ritase', angka: ang(H.rit) + '<i>rit</i>', ket: esc(banding(H.rit, B.rit, ' rit')), h: h };
  }
  function isiArmada(I) {
    var L = I.bdLama || [], h = '<div class="pnRk">' + tile(ang(I.ready), 'ready', 'dari ' + ang(I.unit) + ' unit') + tile(ang(I.bd), 'breakdown') + tile(ang(I.service), 'service') + tile(I.ua == null ? '–' : I.ua + '%', 'UA (unit kerja)') + '</div>';
    h += h2('BD lebih dari 3 hari', ang(L.length) + ' unit') + (L.length ? L.map(function (b) {
      return '<div class="w3-kotak pnTgr" data-w3u><div class="ats"><span class="nl"><b>' + esc(b.hari) + '</b><small>hari</small></span><span class="tx"><b>' + esc(b.unit) + '</b><small>Trintin</small></span></div><p>' + esc(b.kerusakan) + '</p><p>Sejak ' + esc(b.sejak) + '. ' + esc(b.status) + '</p></div>'; }).join('') : W.kosong({ gambar: 'centang', judul: 'Tidak ada unit BD lebih dari 3 hari' }));
    h += kotak('PA 7 hari', batang((I.tren || []).map(function (d) { return { l: tglPendek(d.label), v: d.pa }; }), 100, function (v) { return pct(v); }));
    h += kotak('Perbaikan 7 hari', brs('Tiket BD selesai', '', ang(I.bdSelesai7)) + brs('Rata-rata lama perbaikan', '', I.bdRataJam7 == null ? '–' : ang(I.bdRataJam7, 1) + ' jam') + (I.topUnitBd || []).map(function (u) { return brs(u.unit, 'paling sering BD', ang(u.n) + ' hari BD'); }).join(''), 'pnRapat');
    return { label: 'PA (kesiapan alat)', angka: pct(I.pa), ket: 'rata 7 hari ' + pct(I.paRata7), isi: W.palang([[Number(I.ready) || 0, '#4fdc92', 'ready'], [Number(I.service) || 0, '#f5b942', 'service'], [Number(I.bd) || 0, '#ff7a70', 'breakdown']]), h: h };
  }
  function isiProduktivitas(I) {
    var H = I.hari, K = I.minggu, M = I.mtd, L = I.tren || [];
    var dua = function (n, a, b, d) { return brs(n, 'MTD ' + ang(b, d), ang(a, d), '7 hari'); };
    var h = '<div class="pnRk">' + tile(ang(H.tonPerUnit, 1), 'ton per unit') + tile(ang(H.unit), 'unit') + '</div>';
    h += kotak('Rit per unit, 7 hari', W.kolom(L.map(function (d, i) { return { n: d.ritPerUnit, t: ang(d.ritPerUnit, 2), l: hariPendek(d.label), kini: i === L.length - 1 }; }), 'Rit per unit 7 hari') + (L.length ? ket(esc(tglPendek(L[0].label) + ' sampai ' + tglPendek(L[L.length - 1].label))) : ''));
    h += kotak('Rata-rata per hari', dua('Rit per unit', K.ritPerUnitHari, M.ritPerUnitHari, 2) + dua('Ton per unit', K.tonPerUnitHari, M.tonPerUnitHari, 1) + dua('Rit per driver', K.ritPerDriverHari, M.ritPerDriverHari, 2)
      + (K.armada || []).map(function (a, i) { var b = (M.armada || [])[i] || {}; return dua('Rit per unit jalan, ' + a.nama, a.ritPerUnit, b.ritPerUnit, 2); }).join(''), 'pnRapat');
    return { label: 'Rit per unit', angka: ang(H.ritPerUnit, 2) + '<i>rit</i>', h: h };
  }
  function isiSolar(I) {
    var K = I.minggu, st = K.selisihPct == null ? 'netral' : K.selisihPct < 5 ? 'hijau' : K.selisihPct <= 7 ? 'kuning' : 'merah';
    var h = '<div class="pnRk">' + tile(K.literPerRit == null ? '–' : ang(K.literPerRit, 1), 'liter per rit', 'standar ' + ang(K.standarPerRit, 1)) + tile(K.selisihPct == null ? '–' : (K.selisihPct > 0 ? '+' : '') + K.selisihPct + '%', 'vs standar', chip(st))
      + (I.stok ? tile(ang(I.stok.sisa), 'sisa tangki (L)', 'perkiraan') : '') + '</div>';
    var sd = (I.tren || []).reduce(function (m, d) { return Math.max(m, d.standarPerRit || 0); }, 0);
    h += kotak('Liter per rit, 7 hari', batang((I.tren || []).map(function (d) { return { l: tglPendek(d.label), v: d.literPerRit }; }), 0, function (v) { return v == null ? '–' : ang(v, 1); }, sd || null) + ket('Garis tegak = standar liter per rit.'));
    var b = function (n, o) { return brs(n, ang(o.liter) + ' liter, ' + ang(o.rit) + ' rit', ang(o.literPerRit, 1), 'L/rit, standar ' + ang(o.standarPerRit, 1)); };
    h += kotak('Liter dan rit', (I.harian ? b('Hari tambang terakhir', I.harian) : '') + b('7 hari', K) + b('MTD', I.mtd) + (I.mtd.voucherLain ? ket('Voucher solar lain (bukan uang jalan) MTD: ' + ang(I.mtd.voucherLain) + ' L.') : ''));
    return { label: 'Solar 7 hari', angka: ang(K.liter) + '<i>liter</i>', h: h };
  }
  function isiLaba(I) {
    if (I.harian && I.harian.baris && I.harian.baris.length) return isiLabaS(I);
    var T = I.total, B = I.banding, h = '<div class="pnRk">' + tile(rp(T.omzet), 'pendapatan') + tile(rp(T.biaya), 'biaya') + tile(pct(T.margin), 'margin') + '</div>';
    h += kotak('Per armada', (I.armada || []).map(function (a) { return brs(a.nama, ang(a.unit) + ' unit, ' + ang(a.rit) + ' rit', rp(a.bersih), 'margin ' + pct(a.margin)); }).join(''), 'pnRapat');
    h += kotak('Per rute', (I.rute || []).map(function (r) { return brs(r.rute, ang(r.rit) + ' rit, ' + ang(r.ton) + ' ton', rp(r.bersih), 'laba'); }).join(''), 'pnRapat');
    var daftar = function (j, L) { return kotak(j, (L || []).map(function (u) { return brs(u.unit, ang(u.rit) + ' rit', rp(u.bersih), 'margin ' + pct(u.margin)); }).join(''), 'pnRapat'); };
    h += daftar('5 unit laba tertinggi', I.terbaik) + daftar('5 unit laba terendah', I.terendah) + (T.rugi ? ket(ang(T.rugi) + ' dari ' + ang(T.unit) + ' unit rugi di bulan ini.') : '');
    return { label: 'Laba bersih ' + I.bulan + ' (sudah ditutup)', angka: rp(T.bersih), teks: 1, ket: B ? esc('bulan sebelumnya ' + rp(B.bersih)) : '', h: h };
  }
  function isiKpi(I) {
    var C = { hijau: 0, kuning: 0, merah: 0, netral: 0 }, n = 0; (I.divisi || []).forEach(function (d) { d.butir.forEach(function (b) { n++; C[ST[b.status] ? b.status : 'netral']++; }); });
    return { label: 'Butir KPI yang baik', angka: ang(C.hijau) + '<i>dari ' + ang(n) + '</i>', isi: W.palang([[C.hijau, '#4fdc92', 'baik'], [C.kuning, '#f5b942', 'waspada'], [C.merah, '#ff7a70', 'perlu tindakan'], [C.netral, '#c3cede', 'belum ada data']]),
      h: (I.divisi || []).map(function (d) { return kotak(d.divisi, d.butir.map(function (b) { return brs(b.nama, 'target ' + b.target, b.nilai == null ? '–' : ang(b.nilai, 1) + (b.satuan === '%' ? '%' : ' ' + esc(b.satuan)), chip(b.status)); }).join(''), 'pnRapat'); }).join('') };
  }
  function isiSafety(I) {
    var h = '<div class="pnRk">' + tile(I.hariTanpaLti == null ? '–' : ang(I.hariTanpaLti), 'hari tanpa LTI', I.ltiTercatat ? '' : 'belum ada LTI tercatat') + tile(ang(I.bulanIni), 'insiden bulan ini')
      + tile(ang(I.tahunIni), 'insiden ' + I.tahun) + tile(ang(I.belumTutup), 'belum ditutup', I.pica ? 'PICA terbuka ' + ang(I.pica.buka) : '') + '</div>';
    var kartu = function (x) { return '<div class="pnBr"><span class="tx"><b>' + esc(x.jenis || 'Insiden') + '</b><small>' + esc(x.label) + (x.unit ? ', unit ' + esc(x.unit) : '') + (x.kategori ? ', ' + esc(x.kategori) : '') + '</small></span>' + W.lencana(x.status, x.tutup ? 'hijau' : 'merah') + '</div>'; };
    h += h2('Insiden serius / LTI ' + I.tahun) + ((I.serius || []).length ? kotak('', I.serius.map(kartu).join(''), 'pnRapat') : kotak('', W.pesan('baik', 'Tidak ada insiden berkategori serius / LTI tahun ini')));
    h += h2('Belum ditutup', 'tindak lanjut berjalan') + ((I.terbuka || []).length ? kotak('', I.terbuka.map(kartu).join(''), 'pnRapat') : kotak('', W.pesan('baik', 'Semua insiden tahun ini sudah ditutup')));
    var BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    h += kotak('Insiden per bulan', batang((I.perBulan || []).map(function (b) { return { l: BL[+b.bulan.slice(5, 7) - 1] + ' ' + b.bulan.slice(2, 4), v: b.n }; }), 0, function (v) { return ang(v); }));
    return { label: 'Tanpa insiden', angka: ang(I.hariTanpaInsiden) + '<i>hari</i>', h: h };
  }
  /* forum umum: BACA SAJA (tidak ada kolom tulis, tombol balas, reaksi, atau hapus) */
  function isiForum(I) {
    var h = W.pesan('baik', 'Mode baca', 'Akun ini tidak bisa mengirim, membalas, atau bereaksi.');
    if (I.sematan) h += kotak('', '<small style="font-size:13px;font-weight:700;color:var(--w3-rd)">Disematkan ' + esc(I.sematan.oleh) + ', ' + esc(I.sematan.waktu) + '</small><p style="margin-top:4px;line-height:1.5;overflow-wrap:anywhere">' + esc(I.sematan.teks) + '</p>');
    if (!(I.pesan || []).length) return { h: h + W.kosong({ gambar: 'forum', judul: 'Belum ada pesan' }) };
    return { h: h + I.pesan.map(function (p) {
      return '<div class="pnPsn">' + W.foto(p.nama) + '<div class="pnGel"><b>' + esc(p.nama) + '</b>'
        + (p.balas ? '<div class="pnBls">Membalas ' + esc(p.balas.nama) + ': ' + esc(p.balas.teks) + '</div>' : '')
        + (p.hapus ? '<p class="pnHps">pesan dihapus</p>' : (p.jenis === 'foto' ? '<p>Foto' + (p.teks ? ': ' + esc(p.teks) : '') + '</p>' : p.jenis === 'suara' ? '<p>Pesan suara</p>' : '<p>' + esc(p.teks) + '</p>'))
        + '<small>' + esc(p.waktu) + '</small></div></div>'; }).join('') };
  }
  /* poin WHL: papan yang sama dengan karyawan (tanpa pengurang) */
  function pilihPoin() {
    return W.tab([{ t: 'Minggu lalu (final)', attr: 'data-p="minggu:lalu"' }, { t: 'Minggu berjalan', attr: 'data-p="minggu:berjalan"' }], POIN.minggu === 'lalu' ? 0 : 1)
      + W.pilihan([{ t: 'Driver', ikon: 'truk', on: POIN.papan === 'driver', attr: 'data-p="papan:driver"' }, { t: 'Staf', ikon: 'profil', on: POIN.papan === 'staf', attr: 'data-p="papan:staf"' }], 2);
  }
  function isiPoin(I) {
    var P = I[POIN.papan]; if (!P || P.ok === false) return { h: pilihPoin() + W.kosong({ gambar: 'peringkat', judul: 'Belum ada papan', ket: (P && P.pesan) || 'Papan poin belum tersedia.' }) };
    return { h: pilihPoin() + '<div class="w3-kubus"><div>' + ket(esc(P.label || '') + (P.final ? ', final' : P.berjalan ? ', berjalan' : '')) + (P.papan || []).map(function (p) {
      var L = p.daftar || [], sat = p.satuan ? ' ' + p.satuan : '', nil = function (x) { return x.nilai == null ? (x.poin != null ? ang(x.poin) + ' poin' : '') : ang(x.nilai, 2) + sat; };
      var pod = L.length >= 3 && L[0].nilai != null ? '<div class="pnPod">' + [1, 0, 2].map(function (i) { var x = L[i]; return '<div class="s' + (i + 1) + '">' + W.foto(x.nama) + '<b>' + esc(x.nama) + '</b><small>' + esc(nil(x)) + '</small><i>' + (i + 1) + '</i></div>'; }).join('') + '</div>' : '';
      var sisa = pod ? L.slice(3) : L;
      return kotak(p.judul, pod + (sisa.length ? sisa.map(function (x, i) { return '<div class="pnBr"><span class="pnUr">' + (x.urut || (pod ? i + 4 : i + 1)) + '</span><span class="tx"><b>' + esc(x.nama) + '</b>' + (x.peran ? '<small>' + esc(x.peran) + '</small>' : '') + '</span><span class="nl"><b>' + esc(nil(x)) + '</b>' + (x.poin ? '+' + ang(x.poin) + ' poin' : '') + '</span></div>'; }).join('') : (L.length ? '' : ket('Belum ada.')))
        + (p.keterangan ? ket(esc(p.keterangan)) : '')); }).join('') + '</div></div>' };
  }
  function isiLaporan() {
    return [['harian', 'Harian', 'Hari tambang yang sudah tutup, 1 halaman'], ['mingguan', 'Mingguan', '7 hari terakhir'], ['bulanan', 'Bulanan', 'Bulan berjalan s/d kemarin']].map(function (x) {
      return W.baris({ attr: 'data-p="lap:' + x[0] + '"', nama: 'Laporan ' + x[1], ket: x[2], ikon: 'dokumen', kananHtml: W.ikon('kanan') }); }).join('')
      + ket('Laporan berisi angka ringkas tanpa nama orang. Bisa dilihat dan diunduh sebagai PDF.');
  }

  /* ---------- laporan PDF (pakai laporan-direksi.js yang sudah ada; tanpa kolom pesan WA / catatan) ---------- */
  /** pembuat laporan (laporan-direksi.js) dimuat belakangan oleh muat-nanti.js: ditunggu, bukan dianggap tidak ada */
  function mesinLap() { var L = window.WHL_LAPORAN_DIREKSI, N = window.WHL_MUAT_NANTI; if ((L && L.gambar) || !N) return Promise.resolve(); return N.muat('WHL_ASISTEN').then(function () {}, function () {}); }
  function bukaLap(j, segar) {
    LAP = { jenis: j.charAt(0).toUpperCase() + j.slice(1), j: j, gambar: '', data: null, galat: '' }; lapMuat = j; layar = 'lap'; gambarLembar(true); var sd = DATA['lap:' + j];
    (sd && !sd.usang && !sd.hp && !segar ? Promise.resolve(sd) : ambil('lap:' + j)).then(function (h) { return mesinLap().then(function () { return h; }); }).then(function (h) {
      if (!LAP || LAP.j !== j) return;
      if (!h || !h.ok || !h.isi) { lapMuat = ''; LAP.galat = (h && h.pesan) || 'Laporan belum bisa dibuat.'; gambarLembar(false); return; }
      LAP.data = h.isi; var L = window.WHL_LAPORAN_DIREKSI;
      if (!L || !L.gambar) { lapMuat = ''; LAP.galat = 'Versi app ini belum punya pembuat laporan.'; gambarLembar(false); return; }
      L.gambar(JSON.parse(JSON.stringify(h.isi))).then(function (b) { if (!LAP || LAP.j !== j) return; lapMuat = ''; LAP.gambar = URL.createObjectURL(b); gambarLembar(false); }, function (e) { lapMuat = ''; LAP.galat = 'Laporan gagal digambar: ' + ((e && e.message) || e); gambarLembar(false); });
    });
  }
  function isiLap() {
    if (!LAP) return '';
    if (LAP.galat) return W.gagal({ ket: LAP.galat, tombol: { t: 'Coba lagi', attr: 'data-p="lap:' + esc(LAP.j) + '"' } });
    if (!LAP.gambar) return W.memuat(3) + '<p class="w3-ket" style="text-align:center">Menyusun laporan ' + esc(LAP.jenis.toLowerCase()) + '…</p>';
    return '<div class="pnLap"><img src="' + esc(LAP.gambar) + '" alt="Laporan ' + esc(LAP.jenis) + ' halaman 1"></div><button type="button" class="w3-utama pnUtm" data-p="unduh">' + W.ikon('unduh') + 'Unduh PDF</button>' + ket('Pratinjau halaman 1. PDF berisi semua halaman.');
  }
  function unduh() {
    var L = window.WHL_LAPORAN_DIREKSI; if (!LAP || !LAP.data || !L || !L.pdf) return;
    roti('Menyiapkan PDF…');
    L.pdf(JSON.parse(JSON.stringify(LAP.data))).then(function (b) {
      var r = new FileReader(); r.onload = function () { var b64 = String(r.result || '').split(',')[1] || ''; var nama = 'Laporan-' + LAP.jenis + '-WHL-' + String(LAP.data.periode || '').replace(/[^0-9A-Za-z]+/g, '-') + '.pdf';
        if (window.WHL_BERKAS) window.WHL_BERKAS.buka(nama, b64, 'application/pdf'); }; r.readAsDataURL(b);
    }, function () { roti('PDF gagal dibuat. Coba lagi.'); });
  }

  /* ---------- akun: ganti PIN sendiri & keluar (satu-satunya hal yang "mengubah", milik akun sendiri) ---------- */
  function gantiPin() {
    var Rs = R(); if (!Rs) return; var lama = '', baru = '';
    Rs.mintaPin({ judul: 'PIN lama', ket: 'Ketik PIN yang sekarang.' }, function (p) { lama = p; return null; }).then(function (y) {
      return y && Rs.mintaPin({ judul: 'PIN baru', ket: 'Pilih 4 angka baru (jangan 1234 / 0000).' }, function (p) { baru = p; return null; });
    }).then(function (y) {
      return y && Rs.mintaPin({ judul: 'Ulangi PIN baru', ket: 'Ketik sekali lagi PIN baru.' }, function (p) {
        if (p !== baru) return 'PIN tidak sama. Ketik ulang.';
        var S = sesi(); return API.Pusat.gantiPin(S.tokenPusat, lama, baru).then(function (r) { if (!r.ok) return r.pesan || 'Gagal mengganti PIN.'; if (CTX && CTX.tokenBaru) CTX.tokenBaru(r.token); return null; });
      });
    }).then(function (jadi) { if (jadi) roti('PIN berhasil diganti.'); });
  }
  function ctxGps() { return { sesi: sesi, roti: roti, sesiHabis: function () { if (CTX && CTX.sesiHabis) CTX.sesiHabis(); } }; }
  function bukaGps() {
    var X = window.WHL_GPSAPP; if (!X) { roti('Menu GPS belum ada di versi ini.'); return; }
    X.buka(ctxGps(), '');
  }
  function keluar() {
    var Rs = R(), lanjut = function () { buangHp(); if (CTX && CTX.keluar) CTX.keluar(); };
    if (Rs && Rs.tanya) Rs.tanya({ judul: 'Keluar dari akun?', ket: 'Perlu nomor akun dan PIN untuk masuk lagi di HP ini.', ya: 'Keluar', tidak: 'Batal', bahaya: true }).then(function (y) { if (y) lanjut(); }); else lanjut();
  }

  /* ---------- klik (tidak ada aksi tulis) ---------- */
  function klik(e) {
    var b = e.target.closest('[data-p]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-p'), p = a.split(':');
    if (a === 'tutup') { tutupLembar(); return; }
    if (a === 'kembali') { kembali(); return; }
    if (a === 'angkaUlang') { GALAT.ringkasan = ''; muat('ringkasan', true, true); gambar(); return; }
    if (p[0] === 'saring') { SARING = p[1] || ''; if (window.WHL_KESIAPAN) window.WHL_KESIAPAN.lupakan(); gambar(); return; }
    if (a === 'menuUlang') { muatMenu(true); gambar(); return; }
    if (a === 'segar') { if (layar === 'lap' && LAP) bukaLap(LAP.j, true); else if (layar && layar !== 'laporan') { GALAT[kunci(layar)] = ''; muat(layar, true, false); } return; }
    if (a === 'cekBaru') { cekBaru(); return; }
    if (a === 'pin') { gantiPin(); return; }
    if (a === 'keluar') { keluar(); return; }
    if (a === 'unduh') { unduh(); return; }
    if (p[0] === 'minggu') { if (POIN.minggu === p[1]) return; POIN.minggu = p[1]; W.pindahTab(lembar.el, function () { gambarLembar(false); }, p[1] === 'lalu' ? -1 : 1); muat('poin', false); return; }
    if (p[0] === 'papan') { if (POIN.papan === p[1]) return; POIN.papan = p[1]; W.pindahTab(lembar.el, function () { gambarLembar(false); }, p[1] === 'driver' ? -1 : 1); return; }
    if (p[0] === 'buka') { if (MENU && !MENU.menu.some(function (m) { return m.k === p[1]; })) return; if (p[1] === 'gps') { bukaGps(); return; } bukaLembar(p[1]); if (p[1] !== 'laporan') { if (DATA[p[1]] && DATA[p[1]].hp) muat(p[1], true, true); else muat(p[1], false); } return; }
    if (p[0] === 'lap') { bukaLap(p[1]); return; }
    if (p[0] === 'skel' || p[0] === 'sjen' || p[0] === 'sgeser') { klikSortir(p); return; }
  }
  /** Back HP: true = sudah ditangani. Di beranda pantau = false (app.js yang memutuskan keluar app). */
  function kembali() {
    if (mode() && window.WHL_GPSAPP && window.WHL_GPSAPP.kembali()) return true;
    if (!lembar) return false;
    if (layar === 'lap') { if (LAP && LAP.gambar) try { URL.revokeObjectURL(LAP.gambar); } catch (e) { /* */ } LAP = null; lapMuat = ''; layar = 'laporan'; gambarLembar(true); return true; }
    tutupLembar(); return true;
  }
  function lupakan() {
    if (lembar) { try { lembar.latar.remove(); lembar.el.remove(); lembar.tanda.remove(); } catch (e0) { /* */ } lembar = null; }
    MENU = null; antre = []; JANJI = {}; tSegar = {}; menuMuat = false; menuGalat = ''; DATA = {}; MUAT = {}; GALAT = {}; if (LAP && LAP.gambar) try { URL.revokeObjectURL(LAP.gambar); } catch (e) { /* */ } LAP = null; lapMuat = ''; layar = ''; SRT = {}; POIN = { minggu: 'lalu', papan: 'driver' };
    SARING = ''; var H = document.documentElement; if (H.classList.contains('pntMode')) { H.classList.remove('pntMode'); if (el) el.innerHTML = ''; ['sapa', 'subTab'].forEach(function (i) { tulisKe(i, ''); }); if (window.WHL_SUASANA_CUACA && window.WHL_SUASANA_CUACA.pnt) delete window.WHL_SUASANA_CUACA; if (window.WHL_KESIAPAN) window.WHL_KESIAPAN.lupakan(); }
    el = null; /* kepala dan #isi milik App: isinya dikosongkan, elemennya tetap */
  }

  /* app dibuka lagi sesudah lama di latar: angka diperiksa ulang diam-diam */
  document.addEventListener('visibilitychange', function () { if (!document.hidden && mode() && el && MENU && Date.now() - tMenu > 300000) muatMenu(true); });
  window.WHL_PANTAU = { punya: punya,  mode: mode, mulai: mulai, kembali: kembali, lupakan: lupakan, _uji: { data: function () { return DATA; }, menu: function () { return MENU; }, layar: function () { return layar; } } };
})();
