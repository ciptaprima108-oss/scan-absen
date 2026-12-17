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
 * Data hanya di memori selama app terbuka; dibuang saat Keluar / sesi habis (lupakan()).
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, R = function () { return window.WHL_RASA; };
  var CTX = null, el = null, lembar = null, layar = '', MENU = null, menuMuat = false, menuGalat = '', DATA = {}, MUAT = {}, GALAT = {}, LAP = null, lapMuat = '';
  var POIN = { minggu: 'lalu', papan: 'driver' }, bnrT = 0, bnrI = 0;
  var JUDUL = { ringkasan: 'Ringkasan hari tambang', armada: 'Kesiapan armada', produktivitas: 'Produktivitas', solar: 'Solar', laba: 'Hasil hauling', kpi: 'KPI ringkas per divisi', safety: 'Safety', laporan: 'Laporan PDF', forum: 'Forum umum', poin: 'Poin WHL', lap: 'Laporan' };
  var ST = { hijau: ['Baik', 'hijau'], kuning: ['Waspada', ''], merah: ['Perlu tindakan', 'merah'], netral: ['Belum ada data', 'abu'] };
  var GB = { ringkasan: 'grafik', armada: 'trukWhl', produktivitas: 'monitor', solar: 'solar', laba: 'laba', kpi: 'centang', safety: 'insiden', laporan: 'dokumen', lap: 'dokumen', forum: 'forum', poin: 'peringkat' };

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
  function mode(S) { S = S || sesi(); return !!(S && S.user && S.user.peran === 'pantau'); }

  /* ---------- gaya: token tema app (terang & gelap ikut html[data-tema]), kelas banner app dipakai ulang ---------- */
  function pasangGaya() {
    if (document.getElementById('pntGaya')) return;
    var st = document.createElement('style'); st.id = 'pntGaya';
    st.textContent = [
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
  function mulai(ctx) { CTX = ctx || CTX; if (!mode()) return; layar = ''; gambar(); muatMenu(false); }
  function gambar() {
    if (el && !document.body.contains(el)) el = null;
    if (!el) {
      pasangGaya();
      el = document.createElement('div'); el.className = 'lapis ksnLapis pntLapis pnS w3-layar tampil'; el.setAttribute('role', 'main'); document.body.appendChild(el);
      el.addEventListener('click', klik); pasangMiring(el);
    }
    var g = el.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, S = sesi(), nama = (MENU && MENU.nama) || (S && S.user && S.user.nama) || '', Z = sorot();
    el.innerHTML = '<div class="w3-gulir">' + W.kepala({ judul: sapa() + (namaPak() ? ', ' + namaPak() : ''), kecil: 'Ruang Pantau, lihat saja', kembali: 'hidden', kananHtml: '<button type="button" class="w3-bulat pnAk" data-p="akun" aria-label="Akun">' + esc(inisial(nama)) + '</button>',
      label: MENU ? 'Ritase hari tambang ' + MENU.label : 'Menyambung ke Pusat WHL', angkaHtml: '<b>' + (Z ? ang(Z.rit) + '<i>rit</i>' : '–') + '</b>', ketHtml: Z ? ang(Z.ton) + ' ton, ' + (Z.pctEfektif == null ? '–' : Z.pctEfektif + '%') + ' unit efektif' : 'Hari tambang tutup 06.00', gambar: 'monitor' }).replace('class="w3-bulat kb" hidden', 'class="w3-bulat kb pnTanpa"')
      + '<main class="w3-isi w3-naik">' + isiBeranda() + '</main></div>';
    var g2 = el.querySelector('.w3-gulir'); if (g2) g2.scrollTop = y; W.paralaks(el);
    pasangBanner();
  }
  function inisial(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }

  /* ---------- kartu 3D: miring mengikuti jari / mouse (rAF, tanpa pustaka) ---------- */
  function pasangMiring(akar) {
    var kini = null, raf = 0, px = 0, py = 0;
    var atur = function () { raf = 0; if (!kini) return; var r = kini.getBoundingClientRect(), x = (px - r.left) / r.width, y = (py - r.top) / r.height;
      kini.style.setProperty('--ry', ((x - 0.5) * 14).toFixed(2) + 'deg'); kini.style.setProperty('--rx', ((0.5 - y) * 12).toFixed(2) + 'deg');
      kini.style.setProperty('--gx', (x * 100).toFixed(0) + '%'); kini.style.setProperty('--gy', (y * 100).toFixed(0) + '%'); };
    var lepas = function () { if (!kini) return; kini.classList.remove('gerak'); ['--rx', '--ry'].forEach(function (k) { kini.style.removeProperty(k); }); kini = null; };
    akar.addEventListener('pointermove', function (e) { if (tenang()) return; var k = e.target.closest && e.target.closest('.pnKt'); if (k !== kini) { lepas(); kini = k; if (k) k.classList.add('gerak'); } if (!kini) return; px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(atur); }, { passive: true });
    akar.addEventListener('pointerdown', function (e) { if (tenang()) return; var k = e.target.closest && e.target.closest('.pnKt'); if (!k) return; lepas(); kini = k; k.classList.add('gerak'); px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(atur); }, { passive: true });
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(function (n) { akar.addEventListener(n, function () { setTimeout(lepas, n === 'pointerup' ? 120 : 0); }, { passive: true }); });
  }

  /* ---------- beranda: banner + angka + kartu ---------- */
  function muatMenu(paksa) {
    if (menuMuat || (MENU && !paksa)) return; menuMuat = true; menuGalat = '';
    panggil('menu', {}, 45000).then(function (h) { menuMuat = false; if (h && h.ok) MENU = h; else menuGalat = (h && h.pesan) || 'Belum bisa dimuat.'; if (el) gambar();
      if (h && h.ok && !h.sorot && h.menu.some(function (m) { return m.k === 'ringkasan'; })) muat('ringkasan', false, true); },
    function () { menuMuat = false; menuGalat = 'Belum bisa dimuat. Coba lagi.'; if (el) gambar(); });
  }
  function sorot() { return (MENU && MENU.sorot) || (DATA.ringkasan && DATA.ringkasan.isi ? { rit: DATA.ringkasan.isi.hari.rit, ton: DATA.ringkasan.isi.hari.ton, pctEfektif: DATA.ringkasan.isi.hari.pctEfektif } : null); }
  function namaPak() { var S = sesi(), n = String((MENU && MENU.nama) || (S && S.user && S.user.nama) || '').split(/\s+/)[0] || ''; return n ? 'Pak ' + n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : ''; }
  function banner() {
    var Z = sorot(), L = [];
    if (Z && Z.bdLama) L.push({ w: 'merah', judul: Z.bdLama + ' unit BD lebih dari 3 hari', sub: 'Ketuk untuk lihat alasan dan tindak lanjutnya', ke: 'armada' });
    L.push({ w: '', judul: 'Forum umum', sub: 'Baca obrolan karyawan dan driver', ke: 'forum' });
    L.push({ w: 'emas', judul: 'Poin WHL minggu ini', sub: 'Papan juara driver dan staf', ke: 'poin' });
    var boleh = MENU ? MENU.menu.map(function (m) { return m.k; }) : [];
    L = L.filter(function (b) { return !MENU || boleh.indexOf(b.ke) >= 0; }); if (!L.length) return '';
    return '<div class="pnBnr" id="pnBnrGeser">' + L.map(function (b) { return '<button type="button" class="' + b.w + '" data-p="buka:' + b.ke + '">' + W.gambar(GB[b.ke], '') + '<b>' + esc(b.judul) + '</b><small>' + esc(b.sub) + '</small></button>'; }).join('')
      + '</div>' + (L.length > 1 ? '<div class="pnTitik" id="pnBnrTitik">' + L.map(function (b, i) { return '<i class="' + (i ? '' : 'on') + '"></i>'; }).join('') + '</div>' : '');
  }
  function pasangBanner() {
    clearInterval(bnrT); var g = el && el.querySelector('#pnBnrGeser'), t = el && el.querySelector('#pnBnrTitik'); if (!g) return;
    var n = g.children.length, lebar = function () { return Math.max(1, (g.children[0] ? g.children[0].offsetWidth : 0) + 12); }, titik = function () { var i = Math.round(g.scrollLeft / lebar()); bnrI = i; if (t) Array.prototype.forEach.call(t.children, function (x, j) { x.classList.toggle('on', j === i); }); };
    g.addEventListener('scroll', titik, { passive: true }); if (bnrI) g.scrollLeft = bnrI * lebar();
    if (n > 1 && !tenang()) bnrT = setInterval(function () { if (!document.body.contains(g)) { clearInterval(bnrT); return; } if (lembar || document.hidden) return; g.scrollTo({ left: (g.scrollLeft + g.clientWidth >= g.scrollWidth - 4 ? 0 : bnrI + 1) * lebar(), behavior: 'smooth' }); }, 5500);
  }
  function kartuMenu(L) { return '<div class="pnGrid">' + L.map(function (m) { return '<button type="button" class="pnKt" data-w3u data-p="' + esc(m.p) + '">' + W.gambar(m.g, '') + '<b>' + esc(m.n) + '</b><small>' + esc(m.ket) + '</small></button>'; }).join('') + '</div>'; }
  function isiBeranda() {
    var h = banner();
    if (menuGalat && !MENU) return h + W.gagal({ ket: menuGalat, tombol: { t: 'Coba lagi', attr: 'data-p="menuUlang"' } }) + akun();
    if (!MENU) return h + W.memuat(3);
    var Z = sorot();
    if (Z) h += '<div class="pnRk">' + tile(ang(Z.ton), 'ton') + tile(Z.pctEfektif == null ? '–' : Z.pctEfektif + '%', 'unit efektif') + (Z.bdLama != null ? tile(ang(Z.bdLama), 'BD > 3 hari') : '') + '</div>';
    h += h2('Menu pantau', MENU.menu.length + ' menu') + kartuMenu(MENU.menu.map(function (m) { return { p: 'buka:' + m.k, g: GB[m.k], n: m.n, ket: m.ket }; }));
    return h + ket('Mode lihat saja. Angka dari hari tambang yang sudah tutup dan ringkasan berkala, bukan papan real-time. Tidak ada yang bisa diubah dari akun ini.') + akun();
  }
  function akun() {
    var S = sesi();
    return '<div id="pnAkun">' + h2('Akun ' + ((MENU && MENU.id) || (S && S.idKetik) || ''), 'App WHL ' + ((window.WHL_KONFIG && window.WHL_KONFIG.VERSI) || ''))
      + W.baris({ attr: 'data-p="pin"', nama: 'Ganti PIN saya', ket: 'Perlu PIN lama', ikon: 'profil', tanpaFoto: true, kananHtml: W.ikon('kanan') }) + W.baris({ attr: 'data-p="keluar"', nama: 'Keluar dari akun', ket: 'Masuk lagi perlu nomor akun dan PIN', tanpaFoto: true, kananHtml: W.ikon('kanan') }) + '</div>';
  }

  /* ---------- lembar bawah (pop-up) ---------- */
  function bukaLembar(k) {
    layar = k;
    if (!lembar) {
      var lt = document.createElement('div'); lt.className = 'pnLatar'; lt.setAttribute('data-p', 'tutup');
      var lb = document.createElement('div'); lb.className = 'pnLembar pnS w3-layar'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
      document.body.appendChild(lt); document.body.appendChild(lb); lembar = { latar: lt, el: lb };
      lt.addEventListener('click', function () { tutupLembar(); }); lb.addEventListener('click', klik); pasangSeret(lb);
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
  function subJudul(k) { var D = DATA[k === 'poin' ? 'poin|' + POIN.minggu : k]; if (k === 'forum') return 'Baca saja, ' + (D && D.dihitung ? 'diperbarui ' + D.dihitung : 'memuat…'); if (k === 'poin') return 'Baca saja, papan yang sama dengan karyawan'; if (D && D.label && /undefined|NaN/.test(D.label)) return D.isi && D.isi.bulan ? 'Bulan ' + D.isi.bulan : 'Ringkasan berkala, lihat saja'; return D && D.label ? 'Hari tambang ' + D.label : 'Ringkasan berkala, lihat saja'; }
  function tutupLembar() {
    if (!lembar) return; var L = lembar; lembar = null; layar = ''; if (LAP && LAP.gambar) try { URL.revokeObjectURL(LAP.gambar); } catch (e) { /* */ } LAP = null; lapMuat = '';
    L.latar.classList.remove('buka'); L.el.classList.remove('buka'); setTimeout(function () { try { L.latar.remove(); L.el.remove(); } catch (e) { /* */ } }, tenang() ? 0 : 420);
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
    var kk = kunci(k); if (MUAT[kk] || (DATA[kk] && !paksa)) return; MUAT[kk] = true; GALAT[kk] = ''; if (lembar && !diam) gambarLembar(false);
    panggil(k, k === 'poin' ? { minggu: POIN.minggu === 'berjalan' ? 'berjalan' : '' } : {}, k === 'forum' || k === 'poin' ? 60000 : 280000).then(function (h) {
      MUAT[kk] = false; if (h && h.ok && h.isi) DATA[kk] = h; else GALAT[kk] = (h && h.pesan) || 'Belum bisa dimuat.';
      if (lembar && layar === k) gambarLembar(k === 'forum'); else if (!lembar && el && k === 'ringkasan') gambar();
    }, function () { MUAT[kk] = false; if (!DATA[kk]) GALAT[kk] = 'Belum bisa dimuat. Coba lagi.'; if (lembar && layar === k) gambarLembar(false); });
  }
  function keadaan(k) {
    var kk = kunci(k);
    if (GALAT[kk] && !DATA[kk]) return W.gagal({ ket: GALAT[kk], tombol: { t: 'Coba lagi', attr: 'data-p="segar"' } });
    if (!DATA[kk]) return W.memuat(4) + '<p class="w3-ket" style="text-align:center">Menyiapkan angka. ' + (k === 'forum' || k === 'poin' ? 'Sebentar.' : 'Pembukaan pertama tiap pagi bisa 1 sampai 2 menit, sesudahnya cepat.') + '</p>';
    return GALAT[kk] ? W.pesan('salah', GALAT[kk], 'Yang tampil data terakhir.') : '';
  }
  function catatan(D, isi) {
    var c = [].concat((isi && isi.catatan) || []);
    if (D && D.gagal && D.gagal.length) c.push('Sebagian data belum terbaca: ' + D.gagal.join(', ') + '. Angka yang tampil = yang terbaca.');
    if (D && D.dihitung) c.push('Dihitung ' + D.dihitung + ' WIB.');
    return c.map(function (x) { return ket(esc(x)); }).join('');
  }
  function chip(s) { var x = ST[s] || ST.netral; return W.lencana(x[0], x[1]); }
  function tile(nilai, label, bawah) { return '<div><b>' + nilai + '</b><span>' + esc(label) + '</span>' + (bawah ? '<em>' + bawah + '</em>' : '') + '</div>'; }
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
  function isiRingkasan(I) {
    var H = I.hari, B = I.banding || {}, T = I.target, M = I.mtd, L = I.tren || [];
    var h = '<div class="pnRk">' + tile(ang(H.ton), H.tonEstimasi ? 'ton (sebagian estimasi)' : 'ton', esc(banding(H.ton, B.ton, ' t')))
      + tile(ang(H.efektif) + '/' + ang(H.unit), 'unit efektif', chip(H.pctEfektif >= I.targetEfektif ? 'hijau' : H.pctEfektif >= 70 ? 'kuning' : 'merah') + '<br>' + esc((H.pctEfektif == null ? '–' : H.pctEfektif) + '%, target ' + I.targetEfektif + '%'))
      + tile(ang(H.bd), 'unit BD (tidak muat)') + '</div>';
    h += kotak('Ritase 7 hari', W.kolom(L.map(function (d, i) { return { n: d.rit, t: ang(d.rit), l: hariPendek(d.label), kini: i === L.length - 1 }; }), 'Ritase 7 hari') + (L.length ? ket(esc(tglPendek(L[0].label) + ' sampai ' + tglPendek(L[L.length - 1].label) + '. Patokan efektif: ' + (I.patokan || '') + '.')) : ''));
    var R = [{ n: H.ritBsr, l: 'BSR-107', t: ang(H.ritBsr) }, { n: H.ritPort, l: '107-PORT', t: ang(H.ritPort) }]; if (H.ritLain) R.push({ n: H.ritLain, l: 'Rute lain', t: ang(H.ritLain) });
    h += kotak('Rute', W.donat(R, { judul: 'Rit per rute', ket: 'rit', tengah: ang(H.rit) }) || brs('BSR-107', '', ang(H.ritBsr)) + brs('107-PORT', '', ang(H.ritPort)));
    if (T) h += kotak('Target KM ' + T.bulan, W.meter({ persen: T.persen || 0, kiri: 'Tercapai s/d kemarin', kanan: ang(T.persen) + '%', tanda: T.targetKm ? T.seharusnyaKm / T.targetKm * 100 : null }) + ket('Garis tegak = seharusnya s/d kemarin.')
      + brs('Tercapai s/d kemarin', '', ang(T.kmSdKemarin) + ' km') + brs('Seharusnya s/d kemarin', '', ang(T.seharusnyaKm) + ' km') + brs('Selisih', '', (T.selisihKm >= 0 ? '+' : '') + ang(T.selisihKm) + ' km', chip(T.selisihKm >= 0 ? 'hijau' : 'merah')) + brs('Target bulan', '', ang(T.targetKm) + ' km') + (T.proyeksiPersen != null ? brs('Proyeksi akhir bulan', '', ang(T.proyeksiPersen, 1) + '%') : ''));
    h += kotak('Bulan berjalan (MTD, ' + ang(M.hari) + ' hari)', '<div class="pnRk">' + tile(ang(M.rit), 'rit total', ang(M.ritPerHari, 1) + ' rit / hari') + tile(ang(M.ton), 'ton total', ang(M.tonPerHari) + ' t / hari') + tile(M.pctEfektif == null ? '–' : M.pctEfektif + '%', 'unit efektif') + '</div>');
    return { label: 'Ritase', angka: ang(H.rit) + '<i>rit</i>', ket: esc(banding(H.rit, B.rit, ' rit')), h: h };
  }
  function isiArmada(I) {
    var L = I.bdLama || [], h = '<div class="pnRk">' + tile(ang(I.ready), 'ready', 'dari ' + ang(I.unit) + ' unit') + tile(ang(I.bd), 'breakdown') + tile(ang(I.service), 'service') + tile(I.ua == null ? '–' : I.ua + '%', 'UA (perkiraan)') + '</div>';
    h += h2('BD lebih dari 3 hari', ang(L.length) + ' unit') + (L.length ? L.map(function (b) {
      return '<div class="w3-kotak pnTgr" data-w3u><div class="ats"><span class="nl"><b>' + esc(b.hari) + '</b><small>hari</small></span><span class="tx"><b>' + esc(b.unit) + '</b><small>' + esc(b.armada) + '</small></span></div><p>' + esc(b.kerusakan) + '</p><p>Sejak ' + esc(b.sejak) + '. ' + esc(b.status) + '</p></div>'; }).join('') : W.kosong({ gambar: 'centang', judul: 'Tidak ada unit BD lebih dari 3 hari' }));
    h += kotak('PA 7 hari', batang((I.tren || []).map(function (d) { return { l: tglPendek(d.label), v: d.pa }; }), 100, function (v) { return pct(v); }));
    h += kotak('Perbaikan 7 hari', brs('Tiket BD selesai', '', ang(I.bdSelesai7)) + brs('Rata-rata lama perbaikan', '', I.bdRataJam7 == null ? '–' : ang(I.bdRataJam7, 1) + ' jam') + (I.topUnitBd || []).map(function (u) { return brs(u.unit, 'paling sering BD', ang(u.n) + ' hari BD'); }).join(''), 'pnRapat');
    return { label: 'PA (kesiapan alat)', angka: pct(I.pa), ket: 'rata 7 hari ' + pct(I.paRata7), isi: W.palang([[Number(I.ready) || 0, '#4fdc92', 'ready'], [Number(I.service) || 0, '#f5b942', 'service'], [Number(I.bd) || 0, '#ff7a70', 'breakdown']]), h: h };
  }
  function isiProduktivitas(I) {
    var H = I.hari, K = I.minggu, M = I.mtd, S = I.sebaran || {}, L = I.tren || [];
    var dua = function (n, a, b, d) { return brs(n, 'MTD ' + ang(b, d), ang(a, d), '7 hari'); };
    var h = '<div class="pnRk">' + tile(ang(H.tonPerUnit, 1), 'ton per unit') + tile(ang(H.unit), 'unit dinilai') + '</div>';
    h += kotak('Rit per unit, 7 hari', W.kolom(L.map(function (d, i) { return { n: d.ritPerUnit, t: ang(d.ritPerUnit, 2), l: hariPendek(d.label), kini: i === L.length - 1 }; }), 'Rit per unit 7 hari') + (L.length ? ket(esc(tglPendek(L[0].label) + ' sampai ' + tglPendek(L[L.length - 1].label))) : ''));
    h += kotak('Sebaran unit menurut rit (DO)', batang([{ l: '0 rit', v: S.nol }, { l: '1 rit', v: S.satu }, { l: '2 rit', v: S.dua }, { l: '3+ rit', v: S.tigaPlus }], 0, function (v) { return ang(v) + ' unit'; }));
    h += kotak('Rata-rata per hari', dua('Rit per unit', K.ritPerUnitHari, M.ritPerUnitHari, 2) + dua('Ton per unit', K.tonPerUnitHari, M.tonPerUnitHari, 1) + dua('Rit per driver', K.ritPerDriverHari, M.ritPerDriverHari, 2)
      + (K.armada || []).map(function (a, i) { var b = (M.armada || [])[i] || {}; return dua('Rit per unit jalan, ' + a.nama, a.ritPerUnit, b.ritPerUnit, 2); }).join(''), 'pnRapat');
    return { label: 'Rit per unit', angka: ang(H.ritPerUnit, 2) + '<i>rit</i>', h: h };
  }
  function isiSolar(I) {
    var K = I.minggu, st = K.selisihPct == null ? 'netral' : K.selisihPct <= 0 ? 'hijau' : K.selisihPct <= 10 ? 'kuning' : 'merah';
    var h = '<div class="pnRk">' + tile(K.literPerRit == null ? '–' : ang(K.literPerRit, 1), 'liter per rit', 'standar ' + ang(K.standarPerRit, 1)) + tile(K.selisihPct == null ? '–' : (K.selisihPct > 0 ? '+' : '') + K.selisihPct + '%', 'vs standar', chip(st))
      + (I.stok ? tile(ang(I.stok.sisa), 'sisa tangki (L)', 'perkiraan') : '') + '</div>';
    var sd = (I.tren || []).reduce(function (m, d) { return Math.max(m, d.standarPerRit || 0); }, 0);
    h += kotak('Liter per rit, 7 hari', batang((I.tren || []).map(function (d) { return { l: tglPendek(d.label), v: d.literPerRit }; }), 0, function (v) { return v == null ? '–' : ang(v, 1); }, sd || null) + ket('Garis tegak = standar liter per rit.'));
    var b = function (n, o) { return brs(n, ang(o.liter) + ' liter, ' + ang(o.rit) + ' rit', ang(o.literPerRit, 1), 'L/rit, standar ' + ang(o.standarPerRit, 1)); };
    h += kotak('Liter dan rit', b('Kemarin', I.hari) + b('7 hari', K) + b('MTD', I.mtd) + (I.mtd.voucherLain ? ket('Voucher solar lain (bukan uang jalan) MTD: ' + ang(I.mtd.voucherLain) + ' L.') : ''));
    return { label: 'Solar 7 hari', angka: ang(K.liter) + '<i>liter</i>', h: h };
  }
  function isiLaba(I) {
    var T = I.total, B = I.banding, h = '<div class="pnRk">' + tile(rp(T.omzet), 'pendapatan') + tile(rp(T.biaya), 'biaya') + tile(pct(T.margin), 'margin') + '</div>';
    h += kotak('Per armada', (I.armada || []).map(function (a) { return brs(a.nama, ang(a.unit) + ' unit, ' + ang(a.rit) + ' rit', rp(a.bersih), 'margin ' + pct(a.margin)); }).join(''), 'pnRapat');
    h += kotak('Per rute', (I.rute || []).map(function (r) { return brs(r.rute, ang(r.rit) + ' rit, ' + ang(r.ton) + ' ton', rp(r.bersih), 'laba'); }).join(''), 'pnRapat');
    var daftar = function (j, L) { return kotak(j, (L || []).map(function (u) { return brs(u.unit, u.armada + ', ' + ang(u.rit) + ' rit', rp(u.bersih), 'margin ' + pct(u.margin)); }).join(''), 'pnRapat'); };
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
  function bukaLap(j) {
    LAP = { jenis: j.charAt(0).toUpperCase() + j.slice(1), j: j, gambar: '', data: null, galat: '' }; lapMuat = j; layar = 'lap'; gambarLembar(true);
    panggil('laporan', { jenis: j }).then(function (h) {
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
  function keluar() {
    var Rs = R(), lanjut = function () { if (CTX && CTX.keluar) CTX.keluar(); };
    if (Rs && Rs.tanya) Rs.tanya({ judul: 'Keluar dari akun?', ket: 'Perlu nomor akun dan PIN untuk masuk lagi di HP ini.', ya: 'Keluar', tidak: 'Batal', bahaya: true }).then(function (y) { if (y) lanjut(); }); else lanjut();
  }

  /* ---------- klik (tidak ada aksi tulis) ---------- */
  function klik(e) {
    var b = e.target.closest('[data-p]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-p'), p = a.split(':');
    if (a === 'tutup') { tutupLembar(); return; }
    if (a === 'kembali') { kembali(); return; }
    if (a === 'akun') { var x = el.querySelector('#pnAkun'); if (x) x.scrollIntoView({ behavior: tenang() ? 'auto' : 'smooth', block: 'center' }); return; }
    if (a === 'menuUlang') { muatMenu(true); gambar(); return; }
    if (a === 'segar') { if (layar === 'lap' && LAP) bukaLap(LAP.j); else if (layar && layar !== 'laporan') { GALAT[kunci(layar)] = ''; muat(layar, true, false); } return; }
    if (a === 'pin') { gantiPin(); return; }
    if (a === 'keluar') { keluar(); return; }
    if (a === 'unduh') { unduh(); return; }
    if (p[0] === 'minggu') { if (POIN.minggu === p[1]) return; POIN.minggu = p[1]; W.pindahTab(lembar.el, function () { gambarLembar(false); }, p[1] === 'lalu' ? -1 : 1); muat('poin', false); return; }
    if (p[0] === 'papan') { if (POIN.papan === p[1]) return; POIN.papan = p[1]; W.pindahTab(lembar.el, function () { gambarLembar(false); }, p[1] === 'driver' ? -1 : 1); return; }
    if (p[0] === 'buka') { if (MENU && !MENU.menu.some(function (m) { return m.k === p[1]; })) return; bukaLembar(p[1]); if (p[1] !== 'laporan') muat(p[1], false); return; }
    if (p[0] === 'lap') { bukaLap(p[1]); return; }
  }
  /** Back HP: true = sudah ditangani. Di beranda pantau = false (app.js yang memutuskan keluar app). */
  function kembali() {
    if (!lembar) return false;
    if (layar === 'lap') { if (LAP && LAP.gambar) try { URL.revokeObjectURL(LAP.gambar); } catch (e) { /* */ } LAP = null; lapMuat = ''; layar = 'laporan'; gambarLembar(true); return true; }
    tutupLembar(); return true;
  }
  function lupakan() {
    clearInterval(bnrT); if (lembar) { try { lembar.latar.remove(); lembar.el.remove(); } catch (e0) { /* */ } lembar = null; }
    MENU = null; menuMuat = false; menuGalat = ''; DATA = {}; MUAT = {}; GALAT = {}; if (LAP && LAP.gambar) try { URL.revokeObjectURL(LAP.gambar); } catch (e) { /* */ } LAP = null; lapMuat = ''; layar = ''; POIN = { minggu: 'lalu', papan: 'driver' }; bnrI = 0;
    if (el) { try { el.remove(); } catch (e2) { /* */ } el = null; }
  }

  window.WHL_PANTAU = { mode: mode, mulai: mulai, kembali: kembali, lupakan: lupakan, _uji: { data: function () { return DATA; }, menu: function () { return MENU; }, layar: function () { return layar; } } };
})();
