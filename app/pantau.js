/* WHL App — RUANG PANTAU (owner / direksi, LIHAT SAJA) — peran-pantau-owner-28nov (Armand, 28-29 Nov 2026; permintaan Pak Fanza).
 * REVISI 1 (29 Nov, Pak Fanza: "bikin lebih bagus seperti aplikasi WHL, ada bannernya, pop up dan efek 3D, forum umum, poin WHL"):
 *   banner geser gaya Beranda App WHL (kelas .bnrKotak/.bnr tema-whl.css), kartu menu timbul 3D (miring mengikuti jari / mouse, bayangan berlapis,
 *   muncul bertahap), rincian dibuka sebagai LEMBAR BAWAH beranimasi (bukan pindah halaman), Forum Umum (baca saja) dan Poin WHL (baca saja).
 *   Tanpa pustaka 3D: CSS transform + requestAnimationFrame. prefers-reduced-motion / mode hemat = semua gerak dimatikan.
 * Akun berperan "pantau" (OWN-xxx / DIR-xxx, bukan karyawan) langsung masuk layar ini; menu staf, ringkasan real-time, absen, forum tulis,
 * notifikasi, setelan TIDAK dimuat (app.js mulaiApp berhenti di sini). Tidak ada tombol ubah / simpan / kirim; server juga menolak semua fungsi
 * selain pusatPantau (baca saja) dan pusatGantiPin (PIN sendiri): DASHBOARD Pantau.gs pantauGerbang_ + pantauSaringToken_.
 * Forum dibaca LEWAT SERVER (akun pantau tidak pernah masuk Firebase), jadi memang tidak ada jalan untuk mengirim pesan / reaksi.
 * Data hanya di memori selama app terbuka; dibuang saat Keluar / sesi habis (lupakan()).
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = function () { return window.WHL_RASA; };
  var CTX = null, el = null, lembar = null, layar = '', MENU = null, menuMuat = false, menuGalat = '', DATA = {}, MUAT = {}, GALAT = {}, LAP = null, lapMuat = '';
  var POIN = { minggu: 'lalu', papan: 'driver' }, bnrT = 0, bnrI = 0;
  var IKON = { ringkasan: ['grafik', '📊'], armada: ['truk', '🚚'], produktivitas: ['monitor', '⚙️'], solar: ['solar', '⛽'], laba: ['kotak', '💰'], kpi: ['centang', '🎯'], safety: ['insiden', '⛑️'], laporan: ['dokumen', '📄'], forum: ['forum', '💬'], poin: ['kreatif', '🏆'] };
  var WARNA = { ringkasan: 'biru', armada: 'tua', produktivitas: 'biru', solar: 'oranye', laba: 'hijau', kpi: 'ungu', safety: 'merah', laporan: 'tua', forum: 'toska', poin: 'emas' };
  var JUDUL = { ringkasan: 'Ringkasan hari tambang', armada: 'Kesiapan armada', produktivitas: 'Produktivitas', solar: 'Solar', laba: 'Hasil hauling', kpi: 'KPI ringkas per divisi', safety: 'Safety', laporan: 'Laporan PDF', forum: 'Forum umum', poin: 'Poin WHL', lap: 'Laporan' };
  var ST = { hijau: ['✅', 'Baik', 'h'], kuning: ['⚠️', 'Waspada', 'k'], merah: ['⛔', 'Perlu tindakan', 'm'], netral: ['•', 'Belum ada data', ''] };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function ang(n, d) { if (n == null || n === '' || !isFinite(Number(n))) return '–'; return Number(n).toLocaleString('id-ID', { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: 0 }); }
  function rp(n) { if (n == null || !isFinite(Number(n))) return '–'; var x = Number(n), a = Math.abs(x), s = x < 0 ? '−' : '';
    if (a >= 1e9) return s + 'Rp ' + ang(a / 1e9, 2) + ' M'; if (a >= 1e6) return s + 'Rp ' + ang(a / 1e6, 1) + ' jt'; return s + 'Rp ' + ang(a); }
  function pct(n) { return n == null ? '–' : ang(n, 1) + '%'; }
  function sapa() { var j = new Date().getHours(); return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam'; }
  function tenang() { try { return (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('hemat'); } catch (e) { return false; } }
  function ilus(k) { var x = IKON[k] || ['', '•']; try { if (window.WHL_ILUS && x[0]) return window.WHL_ILUS(x[0]); } catch (e) { /* */ } return '<span class="pnEmo">' + x[1] + '</span>'; }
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
      '.pntLapis{z-index:8}.pntLapis .ksnKp .sp{flex:1}.pntLapis .ksnKp .lihat{font-size:10.5px;font-weight:800;background:rgba(255,255,255,.18);padding:3px 8px;border-radius:999px;white-space:nowrap}',
      '.pnAk{width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-weight:900;font-size:13px;flex:none}',
      '@keyframes pntPutar{to{transform:rotate(360deg)}}@keyframes pnMasuk{from{opacity:0;transform:translateY(18px) scale(.96)}to{opacity:1;transform:none}}',
      /* banner */
      '.pnBnr .bnr{cursor:default}.pnBnr .bnrTeks{right:16px}.pnBnr .bnrTeks b{font-size:20px;line-height:1.15}.pnBnr .bnrTeks small{font-size:12.5px;opacity:.92;line-height:1.4}',
      '.pnBnrAng{display:flex;gap:14px;margin-top:6px}.pnBnrAng span{display:flex;flex-direction:column;font-size:10.5px;font-weight:700;opacity:.9}.pnBnrAng b{font-size:22px!important;font-weight:900;letter-spacing:-.4px;line-height:1.05}',
      '.pnBnrIlus{position:absolute;right:-4px;top:8px;width:38%;max-width:150px;opacity:.5;filter:drop-shadow(0 10px 18px rgba(0,0,0,.25));transform:rotate(-6deg)}.pnBnrIlus svg{width:100%;height:auto;display:block}',
      '.bnr.merah{background:linear-gradient(135deg,#9b1c1c 0%,#dc4c4c 100%)}.bnr.hijau{background:linear-gradient(135deg,#0f6b44 0%,#1fae69 100%)}',
      '.pnBnr .bnrTitik i{width:6px;height:6px;border-radius:99px;background:rgba(255,255,255,.5);transition:width .25s}.pnBnr .bnrTitik i.on{width:16px;background:#fff}',
      '.pnPita{display:flex;gap:9px;align-items:flex-start;background:var(--panel2);border:1px solid var(--garis);border-radius:14px;padding:10px 12px;margin-bottom:12px;font-size:12.5px;line-height:1.45;color:var(--teks)}.pnPita i{font-style:normal;font-size:16px;flex:none}',
      /* angka & kartu 3D */
      '.pnRk{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin-bottom:12px}',
      '.pnRk div{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:10px 10px 9px;min-width:0;box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 6px 14px -8px rgba(16,40,80,.35)}',
      '.pnRk b{display:block;font-size:21px;font-weight:900;line-height:1.1;letter-spacing:-.4px;overflow-wrap:anywhere}.pnRk span{display:block;font-size:11px;color:var(--redup);font-weight:700;margin-top:3px;line-height:1.3}',
      '.pnRk em{display:block;font-style:normal;font-size:10.5px;font-weight:800;color:var(--redup);margin-top:4px}',
      '.pnJdl{display:flex;justify-content:space-between;align-items:baseline;margin:4px 4px 10px}.pnJdl b{font-size:16px;font-weight:900}.pnJdl small{font-size:11.5px;color:var(--redup);font-weight:700}',
      '.pnGrid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;perspective:900px}',
      '.pnKt{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;background:linear-gradient(160deg,var(--panel) 0%,var(--panel) 55%,var(--panel2) 100%);border:1px solid var(--garis);border-radius:22px;padding:12px 12px 13px;color:var(--teks);min-height:128px;min-width:0;overflow:hidden;',
      'box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 2px 4px rgba(16,40,80,.06),0 10px 22px -10px rgba(16,40,80,.35),0 22px 40px -26px rgba(16,40,80,.45);transform-style:preserve-3d;transform:perspective(700px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) translateZ(0);transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s;animation:pnMasuk .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 45ms)}',
      '.pnKt.gerak{transition:transform .08s linear}.pnKt:active{transform:perspective(700px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) scale(.97)}',
      '.pnKt::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(120px 90px at var(--gx,30%) var(--gy,0%),rgba(255,255,255,.55),rgba(255,255,255,0) 70%);opacity:.6;mix-blend-mode:soft-light}',
      '.pnKt .ik{width:52px;height:52px;transform:translateZ(28px);filter:drop-shadow(0 8px 10px rgba(16,40,80,.25))}.pnKt .ik svg{width:100%;height:100%}.pnEmo{font-size:34px;line-height:52px}',
      '.pnKt b{font-size:14.5px;font-weight:800;line-height:1.25;transform:translateZ(18px)}.pnKt small{font-size:11.5px;color:var(--redup);line-height:1.4;transform:translateZ(10px)}',
      '.pnKt .gar{position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--wk,var(--utama))}',
      '.pnKt[data-w="merah"]{--wk:var(--merah)}.pnKt[data-w="hijau"]{--wk:var(--hijau)}.pnKt[data-w="oranye"],.pnKt[data-w="emas"]{--wk:var(--kuning)}.pnKt[data-w="toska"]{--wk:#14b8a6}.pnKt[data-w="ungu"]{--wk:#6d5bd0}',
      'html[data-tema="gelap"] .pnKt{box-shadow:0 1px 0 rgba(255,255,255,.06) inset,0 10px 22px -10px rgba(0,0,0,.7),0 22px 40px -26px rgba(0,0,0,.8)}html[data-tema="gelap"] .pnKt::after{opacity:.18}',
      'html[data-tema="gelap"] .pnRk div{box-shadow:0 1px 0 rgba(255,255,255,.04) inset,0 6px 14px -8px rgba(0,0,0,.7)}',
      /* lembar bawah (pop-up) */
      '.pnLatar{position:fixed;inset:0;z-index:12;background:rgba(5,14,28,.5);opacity:0;transition:opacity .28s;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}.pnLatar.buka{opacity:1}',
      '.pnLembar{position:fixed;left:0;right:0;bottom:0;z-index:13;max-height:92vh;max-height:92dvh;display:flex;flex-direction:column;background:var(--bg);border-radius:26px 26px 0 0;box-shadow:0 -18px 40px -12px rgba(0,0,0,.45);',
      'transform:translateY(105%) scale(.98);transform-origin:50% 100%;transition:transform .42s cubic-bezier(.16,1,.3,1);max-width:640px;margin:0 auto}.pnLembar.buka{transform:none}',
      '.pnPegang{width:44px;height:5px;border-radius:99px;background:var(--garis);margin:8px auto 2px;flex:none}',
      '.pnLkp{display:flex;align-items:center;gap:10px;padding:6px 14px 10px;flex:none;border-bottom:1px solid var(--garis)}.pnLkp .ik{width:40px;height:40px;flex:none}.pnLkp .ik svg{width:100%;height:100%}',
      '.pnLkp .nm{flex:1;min-width:0}.pnLkp .nm b{display:block;font-size:17px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pnLkp .nm small{font-size:11.5px;color:var(--redup);font-weight:700}',
      '.pnLkp button{width:40px;height:40px;border-radius:50%;background:var(--panel2);color:var(--teks);font-size:18px;font-weight:900;flex:none}.pnLkp button.putar{animation:pntPutar 1s linear infinite}',
      '.pnLisi{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:12px 14px calc(26px + env(safe-area-inset-bottom))}',
      '.pnLisi > *{animation:pnMasuk .45s cubic-bezier(.2,.8,.2,1) both}.pnLisi > *:nth-child(2){animation-delay:40ms}.pnLisi > *:nth-child(3){animation-delay:80ms}.pnLisi > *:nth-child(4){animation-delay:120ms}.pnLisi > *:nth-child(n+5){animation-delay:160ms}',
      /* isi rincian */
      '.pnBag{background:var(--panel);border:1px solid var(--garis);border-radius:18px;padding:12px 14px;margin-bottom:10px;box-shadow:0 8px 18px -14px rgba(16,40,80,.4)}.pnBag h3{margin:0 0 9px;font-size:12.5px;font-weight:900;letter-spacing:.3px;text-transform:uppercase;color:var(--redup)}',
      '.pnTbl{width:100%;border-collapse:collapse;font-size:12.5px}.pnTbl th{font-size:10.5px;color:var(--redup);text-align:right;font-weight:800;padding:0 0 5px}.pnTbl th:first-child{text-align:left}',
      '.pnTbl td{padding:6px 0;border-top:1px solid var(--garis);text-align:right;font-weight:700;white-space:nowrap}.pnTbl td:first-child{text-align:left;font-weight:800;white-space:normal}.pnTbl td+td{padding-left:8px}',
      '.pnBar{display:grid;grid-template-columns:62px 1fr auto;align-items:center;gap:8px;font-size:12px;margin:5px 0}.pnBar span{color:var(--redup);font-weight:700}.pnBar b{font-weight:800;min-width:44px;text-align:right}',
      '.pnBar i{display:block;height:10px;border-radius:0 4px 4px 0;background:var(--utama);min-width:2px;transform-origin:0 50%;animation:pnTumbuh .6s cubic-bezier(.2,.8,.2,1) both}@keyframes pnTumbuh{from{transform:scaleX(0)}}',
      '.pnBar .jalur{position:relative;background:var(--panel2);border-radius:0 4px 4px 0;height:10px}.pnBar .std{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--teks);opacity:.55}',
      '.pnProg{height:12px;border-radius:999px;background:var(--panel2);overflow:hidden;margin:6px 0 4px}.pnProg i{display:block;height:100%;background:var(--utama);border-radius:999px}',
      '.pnCp{display:inline-flex;align-items:center;gap:3px;font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;background:var(--panel2);color:var(--redup);white-space:nowrap}',
      '.pnCp.m{background:rgba(220,76,76,.14);color:var(--merah)}.pnCp.k{background:rgba(224,161,0,.16);color:var(--tKuning,var(--kuning))}.pnCp.h{background:rgba(31,174,105,.14);color:var(--hijau)}',
      '.pnBr{background:var(--panel);border:1px solid var(--garis);border-radius:14px;padding:10px 12px;margin-bottom:7px}.pnBr .a{display:flex;justify-content:space-between;gap:8px;align-items:center}.pnBr b{font-size:14px;font-weight:900}',
      '.pnBr small{display:block;font-size:12px;color:var(--redup);line-height:1.45;margin-top:3px;overflow-wrap:anywhere}.pnBr.m{border-left:4px solid var(--merah)}',
      '.pnKet{font-size:11.5px;color:var(--redup);line-height:1.5;margin:8px 2px 4px}.pnKet p{margin:0 0 4px}',
      '.pnMuat{display:flex;align-items:center;gap:10px;color:var(--redup);font-size:13px;padding:22px 6px;line-height:1.45}.pnMuat i{width:18px;height:18px;border-radius:50%;border:3px solid var(--garis);border-top-color:var(--utama);animation:pntPutar 1s linear infinite;flex:none}',
      '.pnGalat{background:rgba(220,76,76,.1);border:1px solid rgba(220,76,76,.35);color:var(--teks);border-radius:14px;padding:12px 14px;font-size:13px;line-height:1.5;margin-bottom:10px}.pnGalat button{display:block;margin-top:8px;font-weight:800;color:var(--utama)}',
      '.pnDiv{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--garis)}.pnDiv:first-of-type{border-top:0}.pnDiv .tx{min-width:0}.pnDiv .tx b{display:block;font-size:13px;font-weight:800}.pnDiv .tx small{font-size:11px;color:var(--redup)}',
      '.pnDiv .nl{text-align:right;flex:none}.pnDiv .nl b{display:block;font-size:17px;font-weight:900}',
      '.pnLap img{width:100%;border-radius:10px;border:1px solid var(--garis);background:#fff;display:block}.pnTombol{display:block;width:100%;min-height:48px;border-radius:14px;background:var(--utama);color:#fff;font-weight:900;font-size:15px;margin:10px 0 4px;box-shadow:0 10px 20px -10px var(--utama)}',
      '.pnSeg{display:flex;gap:4px;background:var(--panel2);border-radius:999px;padding:3px;margin-bottom:10px}.pnSeg button{flex:1;font-size:12.5px;font-weight:800;padding:8px 4px;border-radius:999px;color:var(--redup);min-height:36px}.pnSeg button.on{background:var(--panel);color:var(--teks);box-shadow:var(--bayang)}',
      /* forum (baca saja) */
      '.pnBaca{display:flex;gap:8px;align-items:center;background:rgba(20,184,166,.12);border:1px solid rgba(20,184,166,.35);color:var(--teks);border-radius:14px;padding:9px 12px;font-size:12.5px;font-weight:700;margin-bottom:10px}',
      '.pnSemat{background:var(--panel);border:1px solid var(--garis);border-left:4px solid var(--kuning);border-radius:14px;padding:10px 12px;margin-bottom:10px;font-size:13px;line-height:1.45}.pnSemat small{display:block;color:var(--redup);font-size:11px;font-weight:700;margin-bottom:3px}',
      '.pnPsn{display:flex;gap:9px;margin:0 0 10px;align-items:flex-start}.pnPsn .pnAv{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:900;color:#fff;background:var(--wa,#1E88E5);box-shadow:0 4px 10px -4px rgba(0,0,0,.35)}',
      '.pnPsn .pnGel{background:var(--panel);border:1px solid var(--garis);border-radius:4px 16px 16px 16px;padding:8px 11px;min-width:0;max-width:85%;box-shadow:0 6px 14px -12px rgba(16,40,80,.5)}',
      '.pnPsn .pnGel b{display:block;font-size:12.5px;font-weight:900;color:var(--wa,#1E88E5)}.pnPsn .pnGel p{margin:2px 0 0;font-size:14px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}.pnPsn .pnGel small{display:block;text-align:right;font-size:10.5px;color:var(--redup);margin-top:3px}',
      '.pnPsn .pnGel .pnHps{font-style:italic;color:var(--redup)}.pnPsn .pnGel .pnBls{border-left:3px solid var(--garis);padding:3px 8px;margin:3px 0 4px;font-size:12px;color:var(--redup);border-radius:4px;background:var(--panel2)}',
      /* poin */
      '.pnPodium{display:grid;grid-template-columns:1fr 1.15fr 1fr;align-items:end;gap:8px;margin:6px 0 10px}.pnPodium div{text-align:center;background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--garis);border-radius:16px 16px 8px 8px;padding:10px 6px 8px;min-width:0}',
      '.pnPodium div:nth-child(2){padding-top:16px;box-shadow:0 12px 24px -14px rgba(224,161,0,.8)}.pnPodium i{font-style:normal;font-size:24px;display:block}.pnPodium b{display:block;font-size:12.5px;font-weight:900;overflow-wrap:anywhere;line-height:1.2;margin-top:2px}.pnPodium small{font-size:11px;color:var(--redup);font-weight:800}',
      '.pnPr{display:grid;grid-template-columns:30px 1fr auto;gap:8px;align-items:center;padding:7px 0;border-top:1px solid var(--garis);font-size:13px}.pnPr .u{font-weight:900;color:var(--redup);text-align:center}.pnPr b{font-weight:800;display:block;min-width:0;overflow-wrap:anywhere}.pnPr small{color:var(--redup);font-size:11px}.pnPr .n{text-align:right;font-weight:900;white-space:nowrap}',
      /* akun */
      '.pnAkun{background:var(--panel);border:1px solid var(--garis);border-radius:18px;padding:6px 14px;margin:14px 0}.pnAkun button{display:flex;width:100%;justify-content:space-between;align-items:center;min-height:46px;font-size:14px;font-weight:800;color:var(--teks);border-top:1px solid var(--garis)}',
      '.pnAkun button:first-of-type{border-top:0}.pnAkun button.keluar{color:var(--tMerah,var(--merah))}.pnAkun .id{font-size:12px;color:var(--redup);padding:10px 0 6px}',
      /* gerak dimatikan */
      '@media (prefers-reduced-motion: reduce){.pnKt,.pnLisi > *,.pnBar i{animation:none!important}.pnKt{transition:none!important;transform:none!important}.pnLembar,.pnLatar{transition:none!important}}',
      'html.hemat .pnKt,html.hemat .pnLisi > *,html.hemat .pnBar i{animation:none!important}html.hemat .pnKt{transform:none!important;transition:none!important}html.hemat .pnLembar,html.hemat .pnLatar{transition:none!important}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- kerangka ---------- */
  function mulai(ctx) { CTX = ctx || CTX; if (!mode()) return; layar = ''; gambar(); muatMenu(false); }
  function gambar() {
    if (el && !document.body.contains(el)) el = null;
    if (!el) {
      pasangGaya();
      el = document.createElement('div'); el.className = 'lapis ksnLapis pntLapis tampil'; el.setAttribute('role', 'main'); document.body.appendChild(el);
      el.addEventListener('click', klik); pasangMiring(el);
    }
    var g = el.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0, S = sesi(), nama = (MENU && MENU.nama) || (S && S.user && S.user.nama) || '';
    el.innerHTML = '<div class="ksnKp"><div class="nm">Ruang Pantau<b>PT. Whale Holder Logistic</b></div><span class="sp"></span><span class="lihat">👁️ lihat saja</span>'
      + '<button type="button" class="pnAk" data-p="akun" aria-label="Akun">' + esc(inisial(nama)) + '</button></div><div class="ksnIsi">' + isiBeranda() + '</div>';
    var g2 = el.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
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
    L.push({ w: 'tua', ik: 'grafik', judul: sapa() + (namaPak() ? ', ' + namaPak() : ''), sub: MENU ? 'Hari tambang ' + MENU.label + ' · tutup 06.00' : 'Menyambung ke Pusat WHL…',
      ang: Z ? [[ang(Z.rit), 'ritase'], [ang(Z.ton), 'ton'], [Z.pctEfektif == null ? '–' : Z.pctEfektif + '%', 'efektif']] : null, ke: 'ringkasan' });
    if (Z && Z.bdLama) L.push({ w: 'merah', ik: 'truk', judul: Z.bdLama + ' unit BD lebih dari 3 hari', sub: 'Ketuk untuk lihat alasan & tindak lanjutnya', ke: 'armada' });
    L.push({ w: 'biru', ik: 'forum', judul: 'Forum Umum', sub: 'Baca obrolan karyawan & driver (mode baca)', ke: 'forum' });
    L.push({ w: 'hijau', ik: 'kreatif', judul: 'Poin WHL minggu ini', sub: 'Papan juara driver & staf', ke: 'poin' });
    var boleh = MENU ? MENU.menu.map(function (m) { return m.k; }) : [];
    L = L.filter(function (b) { return !MENU || boleh.indexOf(b.ke) >= 0; });
    return '<div class="bnrKotak pnBnr"><div class="bnrGeser" id="pnBnrGeser">' + L.map(function (b, i) {
      return '<button type="button" class="bnr ' + b.w + '" data-p="buka:' + b.ke + '" aria-label="' + esc(b.judul) + '"><span class="pnBnrIlus">' + ilus(b.ke === 'ringkasan' ? 'ringkasan' : b.ke) + '</span><div class="bnrTeks"><b>' + esc(b.judul) + '</b><small>' + esc(b.sub) + '</small>'
        + (b.ang ? '<div class="pnBnrAng">' + b.ang.map(function (a) { return '<span><b>' + esc(a[0]) + '</b>' + esc(a[1]) + '</span>'; }).join('') + '</div>' : '') + '</div></button>'; }).join('')
      + '</div><div class="bnrTitik" id="pnBnrTitik">' + L.map(function (b, i) { return '<i class="' + (i ? '' : 'on') + '"></i>'; }).join('') + '</div></div>';
  }
  function pasangBanner() {
    clearInterval(bnrT); var g = el && el.querySelector('#pnBnrGeser'), t = el && el.querySelector('#pnBnrTitik'); if (!g) return;
    var n = g.children.length, titik = function () { var i = Math.round(g.scrollLeft / Math.max(1, g.clientWidth)); bnrI = i; if (t) Array.prototype.forEach.call(t.children, function (x, j) { x.classList.toggle('on', j === i); }); };
    g.addEventListener('scroll', titik, { passive: true }); if (bnrI) g.scrollLeft = bnrI * g.clientWidth;
    if (n > 1 && !tenang()) bnrT = setInterval(function () { if (!document.body.contains(g)) { clearInterval(bnrT); return; } if (lembar || document.hidden) return; g.scrollTo({ left: ((bnrI + 1) % n) * g.clientWidth, behavior: 'smooth' }); }, 5500);
  }
  function isiBeranda() {
    var h = banner();
    h += '<div class="pnPita"><i>👁️</i><span><b>Mode lihat saja.</b> Angka dari hari tambang yang sudah tutup dan ringkasan berkala, bukan papan real-time. Tidak ada yang bisa diubah dari akun ini.</span></div>';
    if (menuGalat && !MENU) return h + '<div class="pnGalat">' + esc(menuGalat) + '<button type="button" data-p="menuUlang">Coba lagi</button></div>' + akun();
    if (!MENU) return h + '<div class="pnMuat"><i></i><span>Memuat menu…</span></div>';
    var Z = sorot();
    if (Z) h += '<div class="pnRk">' + tile(ang(Z.rit), 'ritase') + tile(ang(Z.ton), 'ton') + tile(Z.pctEfektif == null ? '–' : Z.pctEfektif + '%', 'unit efektif') + (Z.bdLama != null ? tile(ang(Z.bdLama), 'BD > 3 hari') : '') + '</div>';
    h += '<div class="pnJdl"><b>Menu pantau</b><small>' + MENU.menu.length + ' menu · ketuk untuk buka</small></div>';
    h += '<div class="pnGrid">' + MENU.menu.map(function (m, i) { return '<button type="button" class="pnKt" style="--i:' + i + '" data-w="' + (WARNA[m.k] || 'biru') + '" data-p="buka:' + esc(m.k) + '"><span class="gar"></span><span class="ik">' + ilus(m.k) + '</span><b>' + esc(m.n) + '</b><small>' + esc(m.ket) + '</small></button>'; }).join('') + '</div>';
    return h + akun();
  }
  function akun() {
    var S = sesi();
    return '<div class="pnAkun" id="pnAkun"><div class="id">Akun ' + esc((MENU && MENU.id) || (S && S.idKetik) || '') + ' · App WHL ' + esc((window.WHL_KONFIG && window.WHL_KONFIG.VERSI) || '') + '</div>'
      + '<button type="button" data-p="pin">🔑 Ganti PIN saya <span>›</span></button><button type="button" class="keluar" data-p="keluar">Keluar dari akun <span>›</span></button></div>';
  }

  /* ---------- lembar bawah (pop-up) ---------- */
  function bukaLembar(k) {
    layar = k;
    if (!lembar) {
      var lt = document.createElement('div'); lt.className = 'pnLatar'; lt.setAttribute('data-p', 'tutup');
      var lb = document.createElement('div'); lb.className = 'pnLembar'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
      document.body.appendChild(lt); document.body.appendChild(lb); lembar = { latar: lt, el: lb };
      lt.addEventListener('click', function () { tutupLembar(); }); lb.addEventListener('click', klik); pasangSeret(lb);
      requestAnimationFrame(function () { requestAnimationFrame(function () { if (!lembar) return; lt.classList.add('buka'); lb.classList.add('buka'); }); });
    }
    gambarLembar(true);
  }
  function gambarLembar(atas) {
    if (!lembar) return; var lb = lembar.el, isi = lb.querySelector('.pnLisi'), y = isi && !atas ? isi.scrollTop : 0, k = layar;
    var di = k === 'lap' ? !!lapMuat : !!MUAT[k + (k === 'poin' ? '|' + POIN.minggu : '')];
    lb.setAttribute('aria-label', JUDUL[k] || '');
    lb.innerHTML = '<div class="pnPegang"></div><div class="pnLkp">' + (k === 'lap' ? '<button type="button" data-p="kembali" aria-label="Kembali">‹</button>' : '<span class="ik">' + ilus(k) + '</span>')
      + '<div class="nm"><b>' + esc(k === 'lap' && LAP ? 'Laporan ' + LAP.jenis : JUDUL[k] || '') + '</b><small>' + esc(subJudul(k)) + '</small></div>'
      + (k !== 'laporan' ? '<button type="button" class="' + (di ? 'putar' : '') + '" data-p="segar" aria-label="Muat ulang">⟳</button>' : '') + '<button type="button" data-p="tutup" aria-label="Tutup">✕</button></div>'
      + '<div class="pnLisi">' + (k === 'lap' ? isiLap() : isiBagian(k)) + '</div>';
    var i2 = lb.querySelector('.pnLisi'); if (i2) i2.scrollTop = y;
    if (k === 'forum' && atas && i2) setTimeout(function () { i2.scrollTop = i2.scrollHeight; }, 60);
  }
  function subJudul(k) { var D = DATA[k === 'poin' ? 'poin|' + POIN.minggu : k]; if (k === 'forum') return 'Baca saja · ' + (D && D.dihitung ? 'diperbarui ' + D.dihitung : 'memuat…'); if (k === 'poin') return 'Baca saja · papan yang sama dengan karyawan'; return D && D.label ? 'Hari tambang ' + D.label : 'Ringkasan berkala, lihat saja'; }
  function tutupLembar() {
    if (!lembar) return; var L = lembar; lembar = null; layar = ''; if (LAP && LAP.gambar) try { URL.revokeObjectURL(LAP.gambar); } catch (e) { /* */ } LAP = null; lapMuat = '';
    L.latar.classList.remove('buka'); L.el.classList.remove('buka'); setTimeout(function () { try { L.latar.remove(); L.el.remove(); } catch (e) { /* */ } }, tenang() ? 0 : 420);
  }
  function pasangSeret(lb) { /* tarik pegangan ke bawah = tutup */
    var y0 = null, dy = 0;
    lb.addEventListener('touchstart', function (e) { if (!e.target.closest('.pnPegang, .pnLkp')) return; y0 = e.touches[0].clientY; dy = 0; lb.style.transition = 'none'; }, { passive: true });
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
    if (GALAT[kk] && !DATA[kk]) return '<div class="pnGalat">' + esc(GALAT[kk]) + '<button type="button" data-p="segar">Coba lagi</button></div>';
    if (!DATA[kk]) return '<div class="pnMuat"><i></i><span>Menyiapkan angka…<br><small>' + (k === 'forum' || k === 'poin' ? 'Sebentar.' : 'Pembukaan pertama tiap pagi bisa 1–2 menit, sesudahnya cepat.') + '</small></span></div>';
    return '';
  }
  function catatan(D, isi) {
    var c = [].concat((isi && isi.catatan) || []);
    if (D && D.gagal && D.gagal.length) c.push('Sebagian data belum terbaca: ' + D.gagal.join(', ') + '. Angka yang tampil = yang terbaca.');
    if (D && D.dihitung) c.push('Dihitung ' + D.dihitung + ' WIB.');
    return c.length ? '<div class="pnKet">' + c.map(function (x) { return '<p>ⓘ ' + esc(x) + '</p>'; }).join('') + '</div>' : '';
  }
  function chip(s) { var x = ST[s] || ST.netral; return '<span class="pnCp ' + x[2] + '">' + x[0] + ' ' + esc(x[1]) + '</span>'; }
  function tile(nilai, label, bawah) { return '<div><b>' + nilai + '</b><span>' + esc(label) + '</span>' + (bawah ? '<em>' + bawah + '</em>' : '') + '</div>'; }
  function banding(n, b, satuan) { if (b == null || n == null) return ''; var d = n - b; if (!d) return 'sama dengan hari sebelumnya'; return (d > 0 ? '▲ ' : '▼ ') + ang(Math.abs(d), 1) + (satuan || '') + ' vs hari sebelumnya'; }
  /* batang satu warna (satu seri, tanpa legenda), label angka di ujung, garis standar opsional */
  function batang(baris, maks, fmt, std) {
    maks = maks || Math.max.apply(null, baris.map(function (r) { return Math.max(Number(r.v) || 0, std || 0); }).concat([1]));
    return baris.map(function (r) { var w = Math.max(0, Math.min(100, (Number(r.v) || 0) / maks * 100));
      return '<div class="pnBar" title="' + esc(r.l + ': ' + fmt(r.v)) + '"><span>' + esc(r.l) + '</span><div class="jalur"><i style="width:' + w.toFixed(1) + '%"></i>' + (std ? '<em class="std" style="left:' + Math.min(100, std / maks * 100).toFixed(1) + '%"></em>' : '') + '</div><b>' + fmt(r.v) + '</b></div>'; }).join('');
  }
  function tglPendek(l) { return String(l || '').replace(/ 20\d\d$/, ''); }
  function isiBagian(k) {
    if (k === 'laporan') return isiLaporan();
    var s = keadaan(k); if (s) return s;
    var D = DATA[kunci(k)], I = D.isi, f = { ringkasan: isiRingkasan, armada: isiArmada, produktivitas: isiProduktivitas, solar: isiSolar, laba: isiLaba, kpi: isiKpi, safety: isiSafety, forum: isiForum, poin: isiPoin }[k];
    return (f ? f(I, D) : '') + catatan(D, I);
  }
  function isiRingkasan(I) {
    var H = I.hari, B = I.banding || {}, h = '<div class="pnRk">' + tile(ang(H.rit), 'ritase', esc(banding(H.rit, B.rit, ' rit'))) + tile(ang(H.ton), H.tonEstimasi ? 'ton (sebagian estimasi)' : 'ton', esc(banding(H.ton, B.ton, ' t')))
      + tile(ang(H.efektif) + '/' + ang(H.unit), 'unit efektif', chip(H.pctEfektif >= I.targetEfektif ? 'hijau' : H.pctEfektif >= 70 ? 'kuning' : 'merah') + ' ' + esc((H.pctEfektif == null ? '–' : H.pctEfektif) + '% · target ' + I.targetEfektif + '%'))
      + tile(ang(H.bd), 'unit BD (tidak muat)') + '</div>';
    h += '<div class="pnBag"><h3>Rute</h3><table class="pnTbl"><tr><th>Rute</th><th>Rit</th></tr><tr><td>BSR-107</td><td>' + ang(H.ritBsr) + '</td></tr><tr><td>107-PORT</td><td>' + ang(H.ritPort) + '</td></tr>' + (H.ritLain ? '<tr><td>Rute lain</td><td>' + ang(H.ritLain) + '</td></tr>' : '') + '</table></div>';
    var T = I.target; if (T) h += '<div class="pnBag"><h3>Target KM ' + esc(T.bulan) + '</h3><div class="pnProg" role="img" aria-label="' + esc(T.persen + '% dari target') + '"><i style="width:' + Math.min(100, T.persen || 0) + '%"></i></div>'
      + '<table class="pnTbl"><tr><td>Tercapai s/d kemarin</td><td>' + ang(T.kmSdKemarin) + ' km (' + ang(T.persen) + '%)</td></tr><tr><td>Target bulan</td><td>' + ang(T.targetKm) + ' km</td></tr><tr><td>Seharusnya s/d kemarin</td><td>' + ang(T.seharusnyaKm) + ' km</td></tr>'
      + '<tr><td>Selisih</td><td>' + (T.selisihKm >= 0 ? '+' : '') + ang(T.selisihKm) + ' km ' + chip(T.selisihKm >= 0 ? 'hijau' : 'merah') + '</td></tr>' + (T.proyeksiPersen != null ? '<tr><td>Proyeksi akhir bulan</td><td>' + ang(T.proyeksiPersen, 1) + '%</td></tr>' : '') + '</table></div>';
    var M = I.mtd; h += '<div class="pnBag"><h3>Bulan berjalan (MTD, ' + ang(M.hari) + ' hari)</h3><div class="pnRk">' + tile(ang(M.rit), 'rit total', ang(M.ritPerHari, 1) + ' rit / hari') + tile(ang(M.ton), 'ton total', ang(M.tonPerHari) + ' t / hari') + tile(M.pctEfektif == null ? '–' : M.pctEfektif + '%', 'unit efektif') + '</div></div>';
    h += '<div class="pnBag"><h3>Ritase 7 hari</h3>' + batang((I.tren || []).map(function (d) { return { l: tglPendek(d.label), v: d.rit }; }), 0, function (v) { return ang(v); }) + '<div class="pnKet">Patokan efektif: ' + esc(I.patokan || '') + '.</div></div>';
    return h;
  }
  function isiArmada(I) {
    var h = '<div class="pnRk">' + tile(ang(I.ready), 'ready', 'dari ' + ang(I.unit) + ' unit') + tile(ang(I.bd), 'breakdown') + tile(ang(I.service), 'service') + tile(pct(I.pa), 'PA', 'rata 7 hari ' + pct(I.paRata7)) + tile(I.ua == null ? '–' : I.ua + '%', 'UA (perkiraan)') + '</div>';
    h += '<div class="pnBag"><h3>BD lebih dari 3 hari (' + ang((I.bdLama || []).length) + ')</h3>' + ((I.bdLama || []).length ? I.bdLama.map(function (b) {
      return '<div class="pnBr m"><div class="a"><b>' + esc(b.unit) + ' · ' + esc(b.armada) + '</b><span class="pnCp m">' + esc(b.hari) + ' hari</span></div><small>' + esc(b.kerusakan) + '</small><small>Sejak ' + esc(b.sejak) + ' · <b style="font-size:12px">' + esc(b.status) + '</b></small></div>'; }).join('')
      : '<div class="pnKet">Tidak ada unit BD lebih dari 3 hari.</div>') + '</div>';
    h += '<div class="pnBag"><h3>PA 7 hari</h3>' + batang((I.tren || []).map(function (d) { return { l: tglPendek(d.label), v: d.pa }; }), 100, function (v) { return pct(v); }) + '</div>';
    h += '<div class="pnBag"><h3>Perbaikan 7 hari</h3><table class="pnTbl"><tr><td>Tiket BD selesai</td><td>' + ang(I.bdSelesai7) + '</td></tr><tr><td>Rata-rata lama perbaikan</td><td>' + (I.bdRataJam7 == null ? '–' : ang(I.bdRataJam7, 1) + ' jam') + '</td></tr>'
      + (I.topUnitBd || []).map(function (u) { return '<tr><td>' + esc(u.unit) + '</td><td>' + ang(u.n) + ' hari BD</td></tr>'; }).join('') + '</table></div>';
    return h;
  }
  function isiProduktivitas(I) {
    var H = I.hari, W = I.minggu, M = I.mtd;
    var h = '<div class="pnRk">' + tile(ang(H.ritPerUnit, 2), 'rit per unit') + tile(ang(H.tonPerUnit, 1), 'ton per unit') + tile(ang(H.unit), 'unit dinilai') + '</div>';
    h += '<div class="pnBag"><h3>Rata-rata per hari</h3><table class="pnTbl"><tr><th></th><th>7 hari</th><th>MTD</th></tr><tr><td>Rit per unit</td><td>' + ang(W.ritPerUnitHari, 2) + '</td><td>' + ang(M.ritPerUnitHari, 2) + '</td></tr>'
      + '<tr><td>Ton per unit</td><td>' + ang(W.tonPerUnitHari, 1) + '</td><td>' + ang(M.tonPerUnitHari, 1) + '</td></tr><tr><td>Rit per driver</td><td>' + ang(W.ritPerDriverHari, 2) + '</td><td>' + ang(M.ritPerDriverHari, 2) + '</td></tr>'
      + (W.armada || []).map(function (a, i) { var b = (M.armada || [])[i] || {}; return '<tr><td>Rit per unit jalan · ' + esc(a.nama) + '</td><td>' + ang(a.ritPerUnit, 2) + '</td><td>' + ang(b.ritPerUnit, 2) + '</td></tr>'; }).join('') + '</table></div>';
    var S = I.sebaran || {}; h += '<div class="pnBag"><h3>Sebaran unit menurut rit (DO)</h3>' + batang([{ l: '0 rit', v: S.nol }, { l: '1 rit', v: S.satu }, { l: '2 rit', v: S.dua }, { l: '3+ rit', v: S.tigaPlus }], 0, function (v) { return ang(v) + ' unit'; }) + '</div>';
    h += '<div class="pnBag"><h3>Rit per unit, 7 hari</h3>' + batang((I.tren || []).map(function (d) { return { l: tglPendek(d.label), v: d.ritPerUnit }; }), 0, function (v) { return ang(v, 2); }) + '</div>';
    return h;
  }
  function isiSolar(I) {
    var W = I.minggu, st = W.selisihPct == null ? 'netral' : W.selisihPct <= 0 ? 'hijau' : W.selisihPct <= 10 ? 'kuning' : 'merah';
    var h = '<div class="pnRk">' + tile(ang(W.liter), 'liter 7 hari') + tile(W.literPerRit == null ? '–' : ang(W.literPerRit, 1), 'liter per rit', 'standar ' + ang(W.standarPerRit, 1)) + tile(W.selisihPct == null ? '–' : (W.selisihPct > 0 ? '+' : '') + W.selisihPct + '%', 'vs standar', chip(st))
      + (I.stok ? tile(ang(I.stok.sisa), 'sisa tangki (L)', 'perkiraan') : '') + '</div>';
    var baris = function (n, o) { return '<tr><td>' + n + '</td><td>' + ang(o.liter) + '</td><td>' + ang(o.rit) + '</td><td>' + ang(o.literPerRit, 1) + '</td><td>' + ang(o.standarPerRit, 1) + '</td></tr>'; };
    h += '<div class="pnBag"><h3>Liter & rit</h3><table class="pnTbl"><tr><th></th><th>Liter</th><th>Rit</th><th>L/rit</th><th>Std</th></tr>' + baris('Kemarin', I.hari) + baris('7 hari', W) + baris('MTD', I.mtd) + '</table>'
      + (I.mtd.voucherLain ? '<div class="pnKet">Voucher solar lain (bukan uang jalan) MTD: ' + ang(I.mtd.voucherLain) + ' L.</div>' : '') + '</div>';
    var sd = (I.tren || []).reduce(function (m, d) { return Math.max(m, d.standarPerRit || 0); }, 0);
    h += '<div class="pnBag"><h3>Liter per rit, 7 hari</h3>' + batang((I.tren || []).map(function (d) { return { l: tglPendek(d.label), v: d.literPerRit }; }), 0, function (v) { return v == null ? '–' : ang(v, 1); }, sd || null) + '<div class="pnKet">Garis tipis = standar liter per rit.</div></div>';
    return h;
  }
  function isiLaba(I) {
    var T = I.total, B = I.banding, h = '<div class="pnKet" style="margin-top:0"><b>' + esc(I.bulan) + '</b> (sudah ditutup)</div><div class="pnRk">' + tile(rp(T.omzet), 'pendapatan') + tile(rp(T.biaya), 'biaya') + tile(rp(T.bersih), 'laba bersih', B ? esc('bulan sebelumnya ' + rp(B.bersih)) : '') + tile(pct(T.margin), 'margin') + '</div>';
    h += '<div class="pnBag"><h3>Per armada</h3><table class="pnTbl"><tr><th>Armada</th><th>Unit</th><th>Rit</th><th>Laba</th><th>Margin</th></tr>' + (I.armada || []).map(function (a) { return '<tr><td>' + esc(a.nama) + '</td><td>' + ang(a.unit) + '</td><td>' + ang(a.rit) + '</td><td>' + rp(a.bersih) + '</td><td>' + pct(a.margin) + '</td></tr>'; }).join('') + '</table></div>';
    h += '<div class="pnBag"><h3>Per rute</h3><table class="pnTbl"><tr><th>Rute</th><th>Rit</th><th>Ton</th><th>Laba</th></tr>' + (I.rute || []).map(function (r) { return '<tr><td>' + esc(r.rute) + '</td><td>' + ang(r.rit) + '</td><td>' + ang(r.ton) + '</td><td>' + rp(r.bersih) + '</td></tr>'; }).join('') + '</table></div>';
    var daftar = function (j, L) { return '<div class="pnBag"><h3>' + j + '</h3><table class="pnTbl"><tr><th>Unit</th><th>Rit</th><th>Laba</th><th>Margin</th></tr>' + (L || []).map(function (u) { return '<tr><td>' + esc(u.unit) + ' <small style="color:var(--redup)">' + esc(u.armada) + '</small></td><td>' + ang(u.rit) + '</td><td>' + rp(u.bersih) + '</td><td>' + pct(u.margin) + '</td></tr>'; }).join('') + '</table></div>'; };
    h += daftar('5 unit laba tertinggi', I.terbaik) + daftar('5 unit laba terendah', I.terendah) + (T.rugi ? '<div class="pnKet">' + ang(T.rugi) + ' dari ' + ang(T.unit) + ' unit rugi di bulan ini.</div>' : '');
    return h;
  }
  function isiKpi(I) {
    return (I.divisi || []).map(function (d) { return '<div class="pnBag"><h3>' + esc(d.divisi) + '</h3>' + d.butir.map(function (b) {
      return '<div class="pnDiv"><div class="tx"><b>' + esc(b.nama) + '</b><small>target ' + esc(b.target) + '</small></div><div class="nl"><b>' + (b.nilai == null ? '–' : ang(b.nilai, 1) + (b.satuan === '%' ? '%' : ' ' + esc(b.satuan))) + '</b>' + chip(b.status) + '</div></div>'; }).join('') + '</div>'; }).join('');
  }
  function isiSafety(I) {
    var h = '<div class="pnRk">' + tile(ang(I.hariTanpaInsiden), 'hari tanpa insiden') + tile(I.hariTanpaLti == null ? '–' : ang(I.hariTanpaLti), 'hari tanpa LTI', I.ltiTercatat ? '' : 'belum ada LTI tercatat') + tile(ang(I.bulanIni), 'insiden bulan ini')
      + tile(ang(I.tahunIni), 'insiden ' + esc(I.tahun)) + tile(ang(I.belumTutup), 'belum ditutup', I.pica ? 'PICA terbuka ' + ang(I.pica.buka) : '') + '</div>';
    var kartu = function (x) { return '<div class="pnBr' + (x.tutup ? '' : ' m') + '"><div class="a"><b>' + esc(x.jenis || 'Insiden') + '</b>' + (x.tutup ? '<span class="pnCp h">✅ ' + esc(x.status) + '</span>' : '<span class="pnCp m">⏳ ' + esc(x.status) + '</span>') + '</div><small>' + esc(x.label) + (x.unit ? ' · unit ' + esc(x.unit) : '') + (x.kategori ? ' · ' + esc(x.kategori) : '') + '</small></div>'; };
    h += '<div class="pnBag"><h3>Insiden serius / LTI ' + esc(I.tahun) + '</h3>' + ((I.serius || []).length ? I.serius.map(kartu).join('') : '<div class="pnKet">Tidak ada insiden berkategori serius / LTI tahun ini.</div>') + '</div>';
    h += '<div class="pnBag"><h3>Belum ditutup (tindak lanjut berjalan)</h3>' + ((I.terbuka || []).length ? I.terbuka.map(kartu).join('') : '<div class="pnKet">Semua insiden tahun ini sudah ditutup.</div>') + '</div>';
    var BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    h += '<div class="pnBag"><h3>Insiden per bulan</h3>' + batang((I.perBulan || []).map(function (b) { return { l: BL[+b.bulan.slice(5, 7) - 1] + ' ' + b.bulan.slice(2, 4), v: b.n }; }), 0, function (v) { return ang(v); }) + '</div>';
    return h;
  }
  /* forum umum: BACA SAJA (tidak ada kolom tulis, tombol balas, reaksi, atau hapus) */
  var WNAMA = ['#1E88E5', '#14b8a6', '#e0a100', '#6d5bd0', '#dc4c4c', '#1fae69', '#c2410c', '#0f766e'];
  function warnaNama(n) { var h = 0; String(n || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 997; }); return WNAMA[h % WNAMA.length]; }
  function isiForum(I) {
    var h = '<div class="pnBaca">👁️ Mode baca. Akun ini tidak bisa mengirim, membalas, atau bereaksi.</div>';
    if (I.sematan) h += '<div class="pnSemat"><small>📌 Disematkan · ' + esc(I.sematan.oleh) + ' · ' + esc(I.sematan.waktu) + '</small>' + esc(I.sematan.teks) + '</div>';
    if (!(I.pesan || []).length) return h + '<div class="pnKet">Belum ada pesan.</div>';
    return h + I.pesan.map(function (p) { var w = warnaNama(p.nama);
      return '<div class="pnPsn" style="--wa:' + w + '"><span class="pnAv">' + esc(inisial(p.nama)) + '</span><div class="pnGel"><b>' + esc(p.nama) + '</b>'
        + (p.balas ? '<div class="pnBls">↩️ ' + esc(p.balas.nama) + ': ' + esc(p.balas.teks) + '</div>' : '')
        + (p.hapus ? '<p class="pnHps">pesan dihapus</p>' : (p.jenis === 'foto' ? '<p>📷 Foto' + (p.teks ? ': ' + esc(p.teks) : '') + '</p>' : p.jenis === 'suara' ? '<p>🎤 Pesan suara</p>' : '<p>' + esc(p.teks) + '</p>'))
        + '<small>' + esc(p.waktu) + '</small></div></div>'; }).join('');
  }
  /* poin WHL: papan yang sama dengan karyawan (tanpa pengurang) */
  function isiPoin(I) {
    var h = '<div class="pnSeg">' + [['lalu', 'Minggu lalu (final)'], ['berjalan', 'Minggu berjalan']].map(function (x) { return '<button type="button" data-p="minggu:' + x[0] + '" class="' + (POIN.minggu === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'
      + '<div class="pnSeg">' + [['driver', '🚚 Driver'], ['staf', '👷 Staf']].map(function (x) { return '<button type="button" data-p="papan:' + x[0] + '" class="' + (POIN.papan === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var P = I[POIN.papan]; if (!P || P.ok === false) return h + '<div class="pnKet">' + esc((P && P.pesan) || 'Papan poin belum tersedia.') + '</div>';
    h += '<div class="pnKet" style="margin-top:0">' + esc(P.label || '') + (P.final ? ' · final' : P.berjalan ? ' · berjalan' : '') + '</div>';
    return h + (P.papan || []).map(function (p) {
      var L = p.daftar || [], sat = p.satuan ? ' ' + p.satuan : '', nil = function (x) { return x.nilai == null ? (x.poin != null ? ang(x.poin) + ' poin' : '') : ang(x.nilai, 2) + sat; };
      var pod = L.length >= 3 && L[0].nilai != null ? '<div class="pnPodium">' + [1, 0, 2].map(function (i) { var x = L[i]; return '<div><i>' + ['🥇', '🥈', '🥉'][i] + '</i><b>' + esc(x.nama) + '</b><small>' + esc(nil(x)) + '</small></div>'; }).join('') + '</div>' : '';
      var sisa = pod ? L.slice(3) : L;
      return '<div class="pnBag"><h3>' + esc(p.judul) + '</h3>' + pod + (sisa.length ? sisa.map(function (x, i) { return '<div class="pnPr"><span class="u">' + (x.urut || (pod ? i + 4 : i + 1)) + '</span><span><b>' + esc(x.nama) + '</b>' + (x.peran ? '<small>' + esc(x.peran) + '</small>' : '') + '</span><span class="n">' + esc(nil(x)) + (x.poin ? '<small> · +' + ang(x.poin) + ' poin</small>' : '') + '</span></div>'; }).join('') : (L.length ? '' : '<div class="pnKet">Belum ada.</div>'))
        + (p.keterangan ? '<div class="pnKet">' + esc(p.keterangan) + '</div>' : '') + '</div>'; }).join('');
  }
  function isiLaporan() {
    return '<div class="pnGrid">' + [['harian', 'Harian', 'Hari tambang yang sudah tutup, 1 halaman'], ['mingguan', 'Mingguan', '7 hari terakhir'], ['bulanan', 'Bulanan', 'Bulan berjalan s/d kemarin']].map(function (x, i) {
      return '<button type="button" class="pnKt" style="--i:' + i + '" data-w="tua" data-p="lap:' + x[0] + '"><span class="gar"></span><span class="ik">' + ilus('laporan') + '</span><b>Laporan ' + x[1] + '</b><small>' + x[2] + '</small></button>'; }).join('') + '</div>'
      + '<div class="pnKet">Laporan berisi angka ringkas tanpa nama orang. Bisa dilihat dan diunduh sebagai PDF.</div>';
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
    if (LAP.galat) return '<div class="pnGalat">' + esc(LAP.galat) + '<button type="button" data-p="lap:' + esc(LAP.j) + '">Coba lagi</button></div>';
    if (!LAP.gambar) return '<div class="pnMuat"><i></i><span>Menyusun laporan ' + esc(LAP.jenis.toLowerCase()) + '…</span></div>';
    return '<div class="pnLap"><img src="' + esc(LAP.gambar) + '" alt="Laporan ' + esc(LAP.jenis) + ' halaman 1"></div><button type="button" class="pnTombol" data-p="unduh">⬇️ Unduh PDF</button><div class="pnKet">Pratinjau halaman 1. PDF berisi semua halaman.</div>';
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
    if (p[0] === 'minggu') { POIN.minggu = p[1]; gambarLembar(false); muat('poin', false); return; }
    if (p[0] === 'papan') { POIN.papan = p[1]; gambarLembar(false); return; }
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
