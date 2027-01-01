/* WHL App — MENU INPUT lapangan + INPUT BAN (app-menu-input-12des, Armand 12 Des 2026). Satu modul untuk site SERVO dan MUARATARA.
 * Menggantikan halaman web ?mode=menu di dalam app. Isi: Pos Kontrol (poskontrol.js), P2H Kelengkapan / Serah Terima (poskontrol-p2h.js),
 * P2H Harian (p2h.js), Input Ban (DI SINI), Generator Laporan (window.WHL_GENERATOR kalau paketnya terpasang, kalau belum: halaman web).
 * Server Input Ban: DASHBOARD PkAppBan.gs lewat pusatPosKontrol [token, 'fbn…', data] -> fungsi form web ?mode=ban yang SAMA (data & aturan sama).
 * gaya-a-ban-15des (Gudi): tampilan gaya A dari WHL_3D. Fungsi server, isi kiriman, cid, draf, validasi, dan aturan TIDAK berubah.
 * Yang boleh: sama dengan Pos Kontrol di app (WHL_PK.boleh). Orang lain tetap membuka halaman web seperti sebelumnya.
 * Anti dobel: satu cid per isian, dipakai ulang waktu kirim ulang. Draf isian 24 jam di HP, terpisah per site & akun. PIN tidak pernah disimpan.
 */
(function () {
  'use strict';
  var K = window.WHL_KONFIG || {}, API = window.WHL_API, UMUR_DRAF = 24 * 3600000;
  var BARIS = [
    { as: 'As depan', ban: [['Depan Kiri', 'Kiri'], ['Depan Kanan', 'Kanan']] },
    { as: 'As trintin', ban: [['Trintin Kiri', 'Kiri'], ['Trintin Kanan', 'Kanan']] },
    { as: 'Ban serap', ban: [['Ban Serap', 'Cadangan']] },
    { as: 'As belakang 1', ban: [['Belakang 1 Kiri Luar', 'Kiri luar'], ['Belakang 1 Kiri Dalam', 'Kiri dalam'], ['Belakang 1 Kanan Dalam', 'Kanan dalam'], ['Belakang 1 Kanan Luar', 'Kanan luar']] },
    { as: 'As belakang 2', ban: [['Belakang 2 Kiri Luar', 'Kiri luar'], ['Belakang 2 Kiri Dalam', 'Kiri dalam'], ['Belakang 2 Kanan Dalam', 'Kanan dalam'], ['Belakang 2 Kanan Luar', 'Kanan luar']] }
  ];
  var CTX = null, el = null, HAL = 'menu', urut = 0, SIAPA = '';
  var INFO = null, AR = '', C = null, memuat = '', galat = '', GAGAL = '', belumPasang = false;
  var MODE = 'ganti', PILIH = [], PAS = [], TUNGGU = null, NILAI = {}, PET = '', TGL = '', BARU = {}, CID = '', SIDIK = '', KIRIM = false, MD = null, DRAF = null, tDraf = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ang(n) { return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(S) { S = S || sesi(); var u = S && S.user; return u ? String(u.nrp || u.id || u.nama || '').toUpperCase() : ''; }
  function tglKini() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dmy(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(s || ''); }
  function rapi(s) { return String(s || '').trim().toUpperCase().replace(/\s+/g, ' '); }
  function rapat(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function jaringan(e) { var t = String((e && e.message) || e || ''); return !t || navigator.onLine === false || /load failed|failed to fetch|network|jaringan|koneksi|internet|timed out|lama menjawab|HTTP|abort/i.test(t); }
  function getar(j) { try { if (window.WHL_RASA && window.WHL_RASA.getar) window.WHL_RASA.getar(j); } catch (e) { /* */ } }
  function situs() { return String(K.DASH || '').replace(/\/exec.*$/, '').slice(-12); }
  function simpanHp(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function bacaHp(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function kunciDraf() { return 'whlBanDraf:' + situs() + ':' + akun(); }
  function kunciPet() { return 'whlBanPetugas:' + situs() + ':' + akun(); }
  function siteMati(id) { try { return !!(window.WHL_SITE && window.WHL_SITE.mati && window.WHL_SITE.mati(id)); } catch (e) { return false; } }

  function boleh(S) { S = S || sesi(); return bolehCepat(S) || !!(S && S.user && S.user.peran !== 'driver' && window.WHL_PK && window.WHL_PK.boleh && window.WHL_PK.boleh(S)); }
  /* input-ban-cepat-1jan: pintu langsung ke Input Ban, hanya Reza, Rike, Melisa (server tetap memeriksa hak lewat pusatPosKontrol) */
  var IZIN_CEPAT = ['WHL01003', 'WHL01010', 'WHL01042'], LANGSUNG = false;
  function bolehCepat(S) {
    S = S || sesi(); var X = API && API.Pusat, u = S && S.user; if (!u || u.peran === 'driver' || !X || !X.punya || !X.punya('pusatPosKontrol')) return false;
    if (u.pk && !u.pk.g) return false; /* hak dijawab langsung, tidak menunggu modul Pos Kontrol selesai dimuat */
    var k = [S.user.nrp, S.user.id, S.idProfil, S.idKetik].map(function (x) { return String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    return IZIN_CEPAT.some(function (x) { return k.indexOf(x) >= 0; });
  }
  function bukaCepat(ctx) { buka(ctx, { ban: 1 }); if (el) LANGSUNG = true; }
  function web(q) { var f = CTX && (CTX.lengkap || CTX.bukaWeb); if (f) f(K.DASH + '?mode=' + q); }
  function panggil(aksi, data, ms) {
    var S = sesi();
    return API.Pusat.panggil('pusatPosKontrol', [S && S.tokenPusat, aksi, data || {}], ms || 60000).then(function (h) {
      if (h && h.login === false) { KIRIM = false; tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); throw new Error('Sesi habis. Masuk lagi pakai PIN.'); }
      return h || { ok: false, pesan: 'Server tidak menjawab.' };
    });
  }

  /* ---------- gaya A (gaya-a-ban-15des): bahan dari whl3d.css, di sini hanya yang khas Menu Input & ban ---------- */
  var W = window.WHL_3D, RASA = window.WHL_RASA || {}, TAHAN = 0, ATAS = false, SUK = null, GANTIU = false, CARIU = '', MDKINI = null;
  function gaya() {
    if (document.getElementById('miGaya')) return;
    var st = document.createElement('style'); st.id = 'miGaya';
    st.textContent = [
      '.miLapis .w3-isi{padding-bottom:calc(40px + env(safe-area-inset-bottom))}.miLapis.simpan .w3-isi{padding-bottom:calc(160px + env(safe-area-inset-bottom))}.miLapis .w3-kotak{padding:16px;min-width:0;box-sizing:border-box}.miLapis h3{margin:0 0 12px;font-size:17px;font-weight:800;letter-spacing:-.2px;display:flex;gap:8px;align-items:center}.miLapis h3 .w3-lenc{margin-left:auto}.miTk .w3-kilau{display:none}',
      '.miLapis .w3-total>b i{font-style:normal;font-size:20px;letter-spacing:0}.miLapis .w3-total>b.teks{font-size:27px;letter-spacing:-.6px}.miLbl{display:block;font-size:13.5px;font-weight:700;color:var(--w3-rd);margin:15px 2px 7px}.miLapis .miKet{font-size:13.5px;color:var(--w3-rd);line-height:1.5}.miKet b{color:var(--w3-tk)}.miKapital{text-transform:uppercase}.miKapital::placeholder{text-transform:none}',
      '.miLapis .isian{font-family:inherit;width:100%;min-width:0;min-height:52px;padding:12px 14px;box-sizing:border-box;font-weight:700;font-size:16px;border-radius:16px;border:1.5px solid var(--w3-tp);background:var(--w3-kr);color:var(--w3-tk);scroll-margin:90px 0 180px}.miLapis .isian:focus{outline:none;border-color:var(--w3-tt);box-shadow:0 0 0 3px rgba(60,140,230,.3)}.miLapis .isian.miSeri{font-size:22px;letter-spacing:.2px;min-height:60px}',
      '.miUbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;margin-bottom:18px}.miUb{position:relative;display:flex!important;flex-direction:column;align-items:center;text-align:center!important;padding:16px 10px 16px!important;border-radius:26px!important;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2))!important;box-shadow:var(--w3-timbul),0 5px 0 var(--w3-tebal)!important;color:var(--w3-tk)}.miUb .w3-gb{width:92px;height:92px;object-fit:contain;display:block;margin-bottom:8px}.miUb .w3-gb svg{width:100%;height:100%}.miUb b{display:block;font-size:16px;line-height:1.25}.miUb small{display:block;font-size:12.5px;line-height:1.4;color:var(--w3-rd);margin-top:4px}.miUb .w3-lenc{position:absolute;right:10px;top:10px}.miUb:active{transform:translateY(4px);box-shadow:var(--w3-timbul),0 1px 0 var(--w3-tebal)!important}',
      '.miUn{display:flex;gap:2px;overflow-x:auto;margin:10px -16px 0;padding:8px 12px 6px;scrollbar-width:none}.miUn::-webkit-scrollbar{display:none}.miUn button{flex:none;width:68px;text-align:center!important}.miUn .w3-foto{margin:0 auto;width:54px;height:54px}.miDk b{font-size:15px;letter-spacing:-.4px}.miDk b.pj{font-size:12.5px}.miUn .on .w3-foto{box-shadow:0 0 0 3px var(--w3-kr),0 0 0 6px #f0a21d}',
      '.miCep{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.miLapis .w3-kecilT{box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr);text-align:center}.miLapis .w3-chips{flex-wrap:wrap;overflow:visible;margin:0;padding:0}.miLapis .w3-chip{box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}.miLapis .w3-kedua.miSgt{width:100%;min-height:50px;font-size:14.5px;margin-top:10px;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr),0 3px 0 var(--w3-tebal)}.miLapis .w3-pesan{margin:0 0 14px}.miLapis .w3-pesan .w3-kecilT{margin:10px 8px 0 0;background:rgba(255,255,255,.75)!important;color:inherit}.miMrh{color:var(--tMerah)!important}',
      /* truk dilihat dari atas */
      '.miChs{position:relative;background:var(--w3-bg);border-radius:26px;padding:14px 8px 16px;margin-top:14px;box-shadow:0 3px 7px rgba(8,28,70,.2) inset}.miChs:before{content:"";position:absolute;left:50%;top:60px;bottom:26px;width:26px;margin-left:-13px;border-radius:8px;background:linear-gradient(90deg,#5d6b80,#b9c5d4 30%,#8290a5 55%,#4a566a);opacity:.55}.miKab{position:relative;width:58%;margin:0 auto 6px;text-align:center;color:#fff;border-radius:26px 26px 12px 12px;padding:12px 6px 10px;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 2px 0 rgba(255,255,255,.45) inset,0 5px 0 var(--w3-u3),0 12px 18px -8px rgba(8,28,70,.6)}.miKab b{display:block;font-size:18px}.miKab small{font-size:12.5px;font-weight:700}',
      '.miAs{position:relative;width:max-content;max-width:90%;margin:18px auto 10px;font-size:12.5px;font-weight:700;text-align:center;color:var(--w3-rd);background:var(--w3-kr);border-radius:99px;padding:3px 12px;box-shadow:var(--w3-timbul)}.miRow{position:relative;display:grid;gap:6px;align-items:stretch}.miRow.n1{grid-template-columns:minmax(0,1fr);width:46%;margin:0 auto}.miRow.n2{grid-template-columns:minmax(0,1fr) 16% minmax(0,1fr);width:86%;margin:0 auto}.miRow.n4{grid-template-columns:repeat(2,minmax(0,1fr)) 16px repeat(2,minmax(0,1fr))}.miHub{align-self:center;height:13px;margin:0 -10px;border-radius:9px;background:linear-gradient(180deg,#c9d4e2,#6f7d92 60%,#465267);box-shadow:0 3px 5px rgba(8,28,70,.4)}',
      '.miBan{position:relative;min-height:118px;min-width:0;width:100%;border-radius:17px!important;color:#fff!important;padding:11px 5px 9px!important;display:flex!important;flex-direction:column;align-items:center;justify-content:space-between;gap:3px;text-align:center!important;background:linear-gradient(90deg,rgba(0,0,0,.5),rgba(255,255,255,.13) 24%,rgba(255,255,255,.07) 70%,rgba(0,0,0,.55)),repeating-linear-gradient(180deg,#2a313c 0 7px,#1d232c 7px 10px)!important;box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 0 0 2.5px var(--miS,#2fbf71),0 6px 0 #10151c,0 13px 16px -6px rgba(4,12,28,.65)!important}.miBan:active{transform:translateY(4px)}',
      '.miBan.S{--miS:#f0a21d}.miBan.W{--miS:#f0524a}.miBan.R{--miS:#8fa3bd}.miBan .sd{font-size:12px;color:#d5deea;font-weight:700;line-height:1.2}.miBan .sr{font-size:13px;font-weight:800;line-height:1.2;overflow-wrap:anywhere}.miBan .ukr{font-size:12px;font-weight:600;font-variant-numeric:tabular-nums}.miBan .tr{width:86%;height:7px;border-radius:9px;background:rgba(255,255,255,.22);overflow:hidden}.miBan .tr i{display:block;height:100%;border-radius:9px;background:linear-gradient(180deg,rgba(255,255,255,.55),transparent 60%),var(--miS,#2fbf71)}.miBan .st{font-size:12px;font-weight:800;color:#8df0b8}.miBan.S .st{color:#ffd27a}.miBan.W .st{color:#ffb0aa}.miBan.R .st{color:#d5deea}',
      '.miBan.K{background:var(--w3-kr)!important;color:var(--w3-tk)!important;border:2.5px dashed var(--w3-tp)!important;box-shadow:none!important;padding:9px 3px 7px!important}.miBan.K .sd,.miBan.K .st{color:var(--w3-rd)}.miBan.K .sr{font-size:26px}.miBan.pl{outline:4px solid #ffc445;outline-offset:3px}.miBan .no,.miBan .br{position:absolute;font-weight:800;display:grid;place-items:center;box-shadow:0 2px 5px rgba(0,0,0,.45)}.miBan .no{top:-13px;left:-7px;min-width:30px;height:30px;border-radius:15px;font-size:15px;padding:0 5px;background:linear-gradient(180deg,#ffd878,#f0a21d);color:#3d2400}.miBan .br{top:-9px;right:-3px;font-size:12px;border-radius:8px;padding:2px 7px;background:#1c9c58;color:#fff}',
      '.miNo{width:46px;height:46px;font-size:19px;flex:none}.miAk .hd{display:flex;gap:12px;align-items:center;margin-bottom:10px}.miAk .hd>span.tx{flex:1;min-width:0}.miAk .hd b{display:block;font-size:16px;line-height:1.3}.miX{width:44px;height:44px;flex:none;border-radius:50%!important;display:grid!important;place-items:center;color:var(--w3-rd);background:var(--w3-bg)!important}.miX svg{width:20px}.miDua{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.miAw{font-size:13.5px;font-weight:600;line-height:1.45;color:var(--tKuning);margin-top:7px}.miAw:empty{display:none}.miTk2{display:grid;grid-template-columns:minmax(0,1fr) 34px minmax(0,1fr);gap:6px;align-items:center;text-align:center;margin:4px 0 10px}.miTk2>span{background:var(--w3-bg);border-radius:16px;padding:10px 6px;font-size:12.5px;color:var(--w3-rd);font-weight:600;overflow-wrap:anywhere;box-shadow:0 1px 3px rgba(8,28,70,.16) inset}.miTk2 b{display:block;font-size:16px;color:var(--w3-tk)}.miTk2 svg{width:26px;color:var(--w3-tt)}',
      '.miWk{list-style:none;margin:0;padding:0}.miWk li{position:relative;padding:0 0 16px 30px;font-size:14px;line-height:1.5}.miWk li:before{content:"";position:absolute;left:4px;top:5px;width:13px;height:13px;border-radius:50%;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 2px 4px rgba(8,28,70,.4)}.miWk li:not(:last-child):after{content:"";position:absolute;left:9.5px;top:22px;bottom:-2px;width:2px;background:var(--w3-gr)}.miWk small{display:block;font-size:12.5px;color:var(--w3-rd)}.miWk li:last-child{padding-bottom:2px}',
      '.miDs{flex-direction:column;gap:8px}.miDs .w3-utama{flex:none;width:100%}.miDs>p{font-size:13.5px;font-weight:600;color:var(--w3-rd);text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.miLapis button:disabled{opacity:.6}',
      '.miMd .it{padding:11px 0;border-bottom:1.5px dashed var(--w3-gr);font-size:14.5px;line-height:1.5}.miPsn{min-height:20px;font-size:14px;color:var(--tMerah);margin-top:10px;font-weight:700}.miMd.msk{animation:miPu .2s ease-out}.miMd.msk .w3-lembar{animation:miNa .34s cubic-bezier(.2,.9,.3,1.06)}@keyframes miPu{from{background:rgba(2,9,22,0)}}@keyframes miNa{from{transform:translateY(60%)}}@media(prefers-reduced-motion:reduce){.miMd.msk,.miMd.msk .w3-lembar{animation:none}}.miGr{font-size:13.5px;font-weight:700;color:var(--w3-rd);margin:16px 2px 8px}.miMd .w3-baris{min-height:56px}.miMd .w3-baris.on{box-shadow:0 0 0 3px #f0a21d!important}',
      '@media(min-width:900px){.miLapis .miKol{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;align-items:start}.miUbs{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}.miMd{align-items:center!important}.miMd .w3-lembar{border-radius:28px}}@media(max-width:350px){.miUbs{gap:10px;grid-template-columns:repeat(2,minmax(0,1fr))}.miUb{padding:12px 6px 14px!important}.miUb .w3-gb{width:76px;height:76px}.miBan .sr{font-size:12px}.miRow.n4{gap:4px;grid-template-columns:repeat(2,minmax(0,1fr)) 10px repeat(2,minmax(0,1fr))}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- rangka ---------- */
  function lapis() {
    if (el && !document.body.contains(el)) el = null;
    if (!el) {
      gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis miLapis w3-layar'; document.body.appendChild(el); var e0 = el;
      requestAnimationFrame(function () { if (el) el.classList.add('tampil'); }); setTimeout(function () { e0.classList.add('miTk'); }, 7000);
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ganti);
    }
    if (SUK) { if (!el.hasAttribute('data-suk')) { el.setAttribute('data-suk', '1'); el.innerHTML = W.sukses(SUK); } return; } el.removeAttribute('data-suk');
    var g = el.querySelector('.w3-gulir'), y = g && !ATAS && el.getAttribute('data-hal') === HAL ? g.scrollTop : 0, m0 = el.querySelector('.miMd .w3-lembar'), ym = m0 ? m0.scrollTop : 0, s0 = el.querySelector('.miUn'), xs = s0 ? s0.scrollLeft : -1;
    el.classList.toggle('ban', HAL === 'ban'); el.classList.toggle('simpan', HAL === 'ban' && !!C); el.setAttribute('data-hal', HAL);
    el.innerHTML = '<div class="w3-gulir">' + (function (k) { return k + '<main class="w3-isi' + (/w3-total/.test(k) ? ' w3-naik' : '') + '">'; })(htmlKepala()) + (HAL === 'ban' ? htmlBan() : htmlMenu()) + '</main></div>'
      + (HAL === 'ban' && C ? '<div class="w3-dasar miDs">' + htmlSimpan() + '</div>' : '')
      + (MD ? '<div class="w3-tirai miMd' + (MD !== MDKINI ? ' msk' : '') + '" data-mi="latar"><div class="w3-lembar" role="dialog" aria-modal="true">' + htmlMd() + '</div></div>' : '');
    if (MD && MD !== MDKINI && RASA.bunyi) try { RASA.bunyi('lembar'); } catch (e) { /* */ } MDKINI = MD;
    var g2 = el.querySelector('.w3-gulir'), m2 = el.querySelector('.miMd .w3-lembar'), s2 = el.querySelector('.miUn'); if (g2) g2.scrollTop = y; if (m2) m2.scrollTop = ym; if (s2 && xs >= 0) s2.scrollLeft = xs;
    if (HAL === 'ban' && C) cekSeri(); W.paralaks(el);
  }
  function gambar() { if (el && !TAHAN) lapis(); }
  /** pindah layar: fn mengubah keadaan dulu (gambar() di dalamnya ditahan), lalu layar baru digambar sekali bersama geraknya */
  function gerakPindah(arah, dari, fn) { TAHAN++; try { if (fn) fn(); } finally { TAHAN--; } if (!el) return; var e0 = el; W.ganti(el, function () { if (el !== e0) return; ATAS = arah === 'maju'; lapis(); ATAS = false; }, { arah: arah, dari: dari }); }
  function htmlKepala() {
    if (HAL !== 'ban') return W.kepala({ judul: 'Menu Input', kecil: 'Form lapangan', kembali: 'data-mi="kembali"', gambar: 'menuInput', ikon: 'menuInput', label: 'Form lapangan', angkaHtml: '<b class="teks">Mau input apa?</b>' });
    var o = { judul: 'Input Ban', kecil: 'Ganti, pasang, tukar posisi', kembali: 'data-mi="kembali"', gambar: 'ban', ikon: 'ban' };
    if (!C) { o.label = memuat && memuat !== 'info' ? 'Membaca data ban' : 'Mulai dari nomor lambung'; o.angkaHtml = '<b class="teks">' + (memuat && memuat !== 'info' ? esc(memuat) : 'Pilih unit') + '</b>'; return W.kepala(o); }
    var n = hitung(), p = n.W + n.S; o.judul = 'Ban ' + C.lambung; o.kecil = C.label || C.armada; o.label = p ? 'Perlu diganti' : 'Kondisi ban'; o.angkaHtml = p ? '<b>' + p + ' <i>ban</i></b>' : '<b class="teks">Semua aman</b>';
    o.ketHtml = 'Data ' + esc(C.updated) + (C.kmOtomatis ? ', KM dihitung per rute' : ', KM dari isi sheet'); o.isiHtml = W.palang([[n.W, '#ff7468', 'wajib ganti'], [n.S, '#ffc445', 'segera ganti'], [n.A, '#4fdc92', 'aman'], [n.K, '#b7c7da', 'kosong']]); return W.kepala(o);
  }
  function hitung() { var n = { A: 0, S: 0, W: 0, K: 0 }; C.slots.forEach(function (s) { n[kd(s)]++; }); return n; }
  function disk(l) { var s = String(l || ''), m = /(\d+)\D*$/.exec(s), t = m ? m[1].slice(-4) : s.charAt(0) || '?', h = 0, i; for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997; return '<span class="w3-foto miDk w3-w' + h % 6 + '" aria-hidden="true"><b' + (t.length > 3 ? ' class="pj"' : '') + '>' + esc(t) + '</b></span>'; }
  function tutup() {
    if (!el) return; simpanDraf(true); var d = el; el = null; MD = null; SUK = null; HAL = 'menu'; urut++; memuat = ''; d.classList.remove('tampil');
    setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui();
  }
  function kembali() {
    if (!el) return false;
    if (KIRIM) { roti('Tunggu, sedang menyimpan.'); return true; }
    if (SUK) { SUK = null; gerakPindah('mundur'); return true; }
    if (MD) { MD = null; gambar(); return true; }
    if (HAL === 'ban' && LANGSUNG) { tutup(); return true; } /* input-ban-cepat-1jan: kembali ke Beranda, tidak lewat Menu Input */
    if (HAL === 'ban') { simpanDraf(true); gerakPindah('mundur', null, function () { HAL = 'menu'; }); return true; }
    tutup(); return true;
  }
  function bersih() { C = null; PILIH = []; PAS = []; TUNGGU = null; NILAI = {}; BARU = {}; CID = ''; SIDIK = ''; MODE = 'ganti'; MD = null; DRAF = null; GANTIU = false; CARIU = ''; }
  function lupakan() { clearTimeout(tDraf); if (el) { el.remove(); el = null; } bersih(); SUK = null; INFO = null; AR = ''; PET = ''; TGL = ''; HAL = 'menu'; SIAPA = ''; KIRIM = false; memuat = ''; galat = ''; belumPasang = false; urut++; }
  function buka(ctx, opsi) {
    CTX = ctx || CTX; if (!W) { roti('Tutup lalu buka lagi App WHL, layarnya belum lengkap termuat.'); return; } if (!boleh()) { roti('Menu Input di app khusus pengawas, mekanik, admin & pimpinan.'); return; }
    var k = situs() + akun(); if (SIAPA !== k) { var x = CTX; lupakan(); CTX = x; SIAPA = k; }
    LANGSUNG = false; HAL = 'menu'; SUK = null; lapis(); if (opsi && opsi.ban) bukaBan(opsi.lb);
  }

  /* ---------- daftar Menu Input ---------- */
  function ubin(aksi, ik, n, k, w) { return '<button type="button" class="miUb" data-w3u data-mi="' + aksi + '">' + W.gambar(ik, '', ik) + '<b>' + esc(n) + '</b><small>' + esc(k) + '</small>' + (w ? W.lencana('Web', 'abu') : '') + '</button>'; }
  function genApp() { return !!(window.WHL_GENERATOR && window.WHL_GENERATOR.boleh && window.WHL_GENERATOR.boleh(sesi())); }
  function htmlMenu() {
    var S = sesi(), h = '<div class="miUbs">';
    h += ubin('pk', 'posKontrol', 'Pos Kontrol unit', 'Unit masuk, tunjuk petugas, pending, selesai') + ubin('p2k', 'p2h', 'P2H Kelengkapan', 'Isi kelengkapan, serah terima, riwayat');
    if (window.WHL_P2H && window.WHL_P2H.boleh && window.WHL_P2H.boleh(S)) h += ubin('p2hh', 'cek-putar', 'P2H Harian', 'P2H driver per hari');
    h += ubin('ban', 'ban', 'Input Ban', 'Ganti, pasang, tukar posisi, lepas salah input');
    if (!siteMati('app:Generator Laporan')) h += ubin('gen', 'grafik', 'Generator Laporan', 'Report Hauling, Sub Con, baca form PDF', !genApp());
    return h + '</div><div class="w3-kotak" data-w3u><h3>Versi web</h3><p class="miKet">Laporan P2H bentuk gambar (JPG) dan antrean kirim P2H tanpa sinyal masih di halaman web.</p>'
      + tSgt('web:p2h', 'P2H Kelengkapan versi web') + tSgt('web:menu', 'Menu Input versi web') + '</div>';
  }
  function tSgt(a, t, kls) { return '<button type="button" class="w3-kedua miSgt' + (kls || '') + '" data-mi="' + esc(a) + '">' + t + '</button>'; }
  function keP2k() {
    window.WHL_PK.buka(CTX); var n = 0;
    (function cari() {
      var b = document.querySelector('.pkaLapis [data-p="p2kBuka"]'); if (b) { b.click(); if (window.WHL_PK.dariMenu) window.WHL_PK.dariMenu(); /* p2h-balik-menu-27des */ return; }
      if (++n < 75) setTimeout(cari, 200); else if (document.querySelector('.pkaLapis')) roti('Ketuk tombol P2H Kelengkapan di atas papan.');
    })();
  }

  /* ---------- muat ---------- */
  function bukaBan(lb, dari) { gerakPindah('maju', dari, function () { HAL = 'ban'; if (!C) galat = ''; tawarkan(); if (!INFO) muatInfo(lb); else if (lb) muatUnit(lb); }); }
  function muatInfo(lb) {
    var aku = ++urut; memuat = 'info'; galat = ''; belumPasang = false; gambar();
    panggil('fbnInfo', {}, 45000).then(function (h) {
      if (aku !== urut) return; memuat = '';
      if (!h.ok) { galat = h.pesan || 'Daftar unit belum bisa dimuat.'; belumPasang = !!h.mati || /tidak dikenal|belum dipasang/i.test(galat); gambar(); return; }
      INFO = h; if (!armada(AR)) AR = h.armada && h.armada[0] ? h.armada[0].kode : '';
      var p = bacaHp(kunciPet()); PET = ada(p) ? p : ada(PET) ? PET : h.saya || '';
      gambar(); if (lb) muatUnit(lb);
    }, function (e) { if (aku !== urut) return; memuat = ''; galat = jaringan(e) ? 'Tidak ada sinyal atau server lambat.' : e.message; gambar(); });
  }
  function ada(n) { return !!n && ((INFO && INFO.petugas) || []).some(function (x) { return x.nama === n; }); }
  function armada(k) { return ((INFO && INFO.armada) || []).filter(function (a) { return a.kode === k; })[0] || null; }
  function cariUnit(lb) { var k = rapat(lb), hs = null; ((INFO && INFO.armada) || []).forEach(function (a) { a.unit.forEach(function (u) { if (!hs && rapat(u) === k) hs = { ar: a.kode, lb: u }; }); }); return hs; }
  function muatUnit(lb, draf, jagaBaru) {
    var u = cariUnit(lb); if (!u) { roti('Unit ' + lb + ' tidak ada di daftar.'); return; }
    var aku = ++urut, br = BARU; AR = u.ar; bersih(); if (jagaBaru) BARU = br; memuat = u.lb; galat = ''; GAGAL = u.lb; gambar();
    panggil('fbnUnit', { lambung: u.lb, armada: u.ar }, 60000).then(function (h) {
      if (aku !== urut) return; memuat = '';
      if (!h.ok) { galat = h.pesan || 'Data ban belum terbaca.'; tawarkan(); gambar(); return; }
      C = h.chassis; AR = C.armada; if (draf) pulihkan(draf); else tawarkan(); gambar();
    }, function (e) { if (aku !== urut) return; memuat = ''; galat = jaringan(e) ? 'Tidak ada sinyal atau server lambat.' : e.message; tawarkan(); gambar(); });
  }

  /* ---------- draf di HP ---------- */
  function berisi() { return !!(C && (PILIH.length || PAS.length)); }
  function simpanDraf(langsung) {
    clearTimeout(tDraf); if (!berisi()) return;
    var f = function () { if (berisi()) simpanHp(kunciDraf(), JSON.stringify({ t: Date.now(), lb: C.lambung, mode: MODE, pilih: PILIH, pas: PAS, nilai: NILAI, cid: CID, sidik: SIDIK })); };
    if (langsung) f(); else tDraf = setTimeout(f, 350);
  }
  function buangDraf() { clearTimeout(tDraf); DRAF = null; simpanHp(kunciDraf(), null); }
  function tawarkan() {
    if (berisi()) return; var d = null; try { d = JSON.parse(bacaHp(kunciDraf()) || 'null'); } catch (e) { d = null; }
    if (d && (!d.lb || Date.now() - d.t > UMUR_DRAF)) { buangDraf(); d = null; } DRAF = d;
  }
  function pulihkan(d) {
    var ok = function (p) { return !!slot(p); }, isi = function (p) { return ok(p) && slot(p).ada; };
    MODE = d.mode === 'tukar' ? 'tukar' : 'ganti'; NILAI = d.nilai || {}; PILIH = (d.pilih || []).filter(ok); PAS = (d.pas || []).filter(function (x) { return x && isi(x[0]) && isi(x[1]); }); CID = d.cid || ''; SIDIK = d.sidik || ''; DRAF = null;
    var n = (d.pilih || []).length + (d.pas || []).length - PILIH.length - PAS.length;
    roti('Isian tadi dipulihkan' + (n > 0 ? ', ' + n + ' posisi dilewati karena sudah berubah' : '') + '. Cek lagi lalu simpan.');
  }

  /* ---------- Input Ban: tampilan ---------- */
  function slot(p) { return ((C && C.slots) || []).filter(function (s) { return s.posisi === p; })[0] || null; }
  function kd(s) { return !s.ada ? 'K' : s.status === 'WAJIB GANTI' ? 'W' : s.status === 'SEGERA GANTI' ? 'S' : 'A'; }
  function nama(p) { for (var i = 0; i < BARIS.length; i++) for (var j = 0; j < BARIS[i].ban.length; j++) if (BARIS[i].ban[j][0] === p) return BARIS[i].ban.length === 1 ? 'Ban serap' : BARIS[i].as + ', ' + BARIS[i].ban[j][1].toLowerCase(); return p; }
  function nilai(p) { if (!NILAI[p]) { var s = slot(p) || {}; NILAI[p] = { seri: '', tgl: TGL || tglKini(), alasan: s.ada && s.status !== 'AMAN' ? 'Aus / KM habis' : '', ket: '' }; } return NILAI[p]; }
  function unitHtml(a) { var q = rapat(CARIU), L = a.unit.filter(function (u) { return rapat(u).indexOf(q) >= 0; }); return L.length ? L.map(function (u) { var on = !!C && rapat(C.lambung) === rapat(u); return '<button type="button" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '" aria-label="' + esc(u) + '" data-mi="unit:' + esc(u) + '">' + disk(u) + '</button>'; }).join('') : '<p class="miKet" style="padding:12px 6px">Tidak ada unit dengan nomor itu.</p>'; }
  function htmlBan() {
    var tWeb = tSgt('web:ban', 'Buka versi web');
    if (galat && !INFO) return '<div class="w3-kotak">' + W.gagal({ judul: belumPasang ? 'Input Ban belum tersedia di app' : 'Belum bisa dimuat', ket: galat, tombol: belumPasang ? null : { t: 'Coba lagi', attr: 'data-mi="ulangInfo"' } }) + tWeb + '</div>';
    if (!INFO) return '<p class="miKet" role="status" style="margin:0 4px 14px">Memuat daftar unit…</p>' + W.memuat(3);
    var h = '', a = armada(AR);
    if (DRAF) h += W.pesan('awas', 'Ada isian ban yang belum tersimpan', esc(DRAF.lb) + ', ' + (DRAF.mode === 'tukar' ? (DRAF.pas || []).length + ' tukar posisi' : (DRAF.pilih || []).length + ' posisi'), '<div><button type="button" class="w3-kecilT" data-mi="drafLanjut">Lanjutkan</button><button type="button" class="w3-kecilT" data-mi="drafBuang">Buang</button></div>');
    if (C && !GANTIU) h += '<button type="button" class="w3-baris" data-mi="gantiU" data-w3u>' + disk(C.lambung) + '<span class="tx"><b>' + esc(C.lambung) + '</b><small>' + esc(C.label || C.armada) + '</small></span><span class="w3-kecilT">Ganti unit</span></button>';
    else {
      h += '<div class="w3-kotak" data-w3u><h3>Pilih unit</h3>';
      if (INFO.armada.length > 1) h += W.pilihan(INFO.armada.map(function (x) { return { t: x.label, k: x.unit.length + ' unit', on: x.kode === AR, attr: 'data-mi="ar:' + esc(x.kode) + '"' }; }), Math.min(3, INFO.armada.length)) + '<div style="height:12px"></div>';
      if (!a || !a.unit.length) h += W.pesan('awas', 'Daftar unit di site ini masih kosong.');
      else h += '<input class="isian" data-mu="cariU" inputmode="numeric" autocomplete="off" maxlength="10" aria-label="Cari nomor lambung" placeholder="Ketik nomor, misal 062" value="' + esc(CARIU) + '"><div class="miUn" data-geser>' + unitHtml(a) + '</div>';
      h += '</div>';
    }
    if (memuat) return h + '<p class="miKet" role="status" style="margin:0 4px 14px">Membaca data ban ' + esc(memuat) + '…</p>' + W.memuat(2);
    if (galat) return h + '<div class="w3-kotak">' + W.gagal({ judul: 'Data ban belum terbaca', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-mi="ulangUnit"' } }) + '</div>' + tWeb;
    if (!C) return h + tWeb;
    return h + '<div class="miKol"><div>' + htmlChassis() + '</div><div>' + htmlDetail() + htmlPetugas() + htmlRiwayat() + tWeb + '</div></div>';
  }
  function htmlChassis() {
    var n = hitung(), h = '<div class="w3-kotak" data-w3u>' + W.pilihan([{ t: 'Ganti / pasang', on: MODE === 'ganti', attr: 'data-mi="mode:ganti"' }, { t: 'Tukar posisi', on: MODE === 'tukar', attr: 'data-mi="mode:tukar"' }], 2)
      + '<p class="miKet" style="margin-top:12px">' + (MODE === 'tukar' ? 'Ketuk 2 ban yang mau ditukar. Boleh lebih dari satu pasangan.' : 'Ketuk ban yang diganti atau posisi kosong yang dipasang. Boleh lebih dari satu.') + '</p>'
      + '<div class="miCep">' + (n.W + n.S ? '<button type="button" class="w3-kecilT" data-mi="cep:aus">Pilih wajib / segera</button>' : '') + (n.K ? '<button type="button" class="w3-kecilT" data-mi="cep:kosong">Pilih yang kosong</button>' : '') + '<button type="button" class="w3-kecilT" data-mi="cep:reset">Reset pilihan</button></div>'
      + '<div class="miChs" role="group" aria-label="Posisi ban"><div class="miKab"><b>' + esc(C.lambung) + '</b><small>Depan</small></div>';
    BARIS.forEach(function (B) {
      if (!B.ban.some(function (b) { return slot(b[0]); })) return;
      var L = B.ban.map(function (b) { return htmlSlot(b[0], b[1]); }), t = L.length / 2;
      h += '<div class="miAs">' + B.as + '</div><div class="miRow n' + L.length + '">' + (L.length === 1 ? L[0] : L.slice(0, t).join('') + '<span class="miHub"></span>' + L.slice(t).join('')) + '</div>';
    });
    h += '</div><p class="miKet" style="margin-top:14px">Batas umur ban ' + ang(C.batasKm) + ' km. Garis di tiap ban = KM terpakai. Segera ganti = sisa 10% atau kurang.</p></div>';
    if ((C.peringatan || []).length) h += W.pesan('awas', C.peringatan.length + ' baris di sheet DATA BAN tidak tampil di gambar', C.peringatan.map(function (w) { return 'Baris ' + esc(w.sheetRow) + ', ' + esc(w.posisi || 'posisi kosong') + ', seri ' + esc(w.seri) + ': ' + esc(w.sebab); }).join('<br>'));
    return h;
  }
  function tanda(p) {
    if (MODE === 'ganti') { var i = PILIH.indexOf(p); return i < 0 ? '' : String(i + 1); }
    for (var k = 0; k < PAS.length; k++) if (PAS[k].indexOf(p) >= 0) return String.fromCharCode(65 + k);
    return TUNGGU === p ? '?' : '';
  }
  function htmlSlot(p, sisi) {
    var s = slot(p); if (!s) return '<span></span>'; var k = kd(s), t = tanda(p);
    return '<button type="button" class="miBan ' + (s.ada && s.serap ? 'R' : k) + (t ? ' pl' : '') + '" data-mi="ban:' + esc(p) + '" aria-pressed="' + !!t + '" aria-label="' + esc(nama(p) + (s.ada ? ', seri ' + s.seri + ', ' + (s.serap ? 'cadangan' : ang(s.km) + ' km, ' + s.status.toLowerCase()) : ', kosong')) + '">'
      + (t ? '<span class="no">' + t + '</span>' : '') + (BARU[p] ? '<span class="br">Baru</span>' : '') + '<span class="sd">' + esc(sisi) + '</span>'
      + (!s.ada ? '<span class="sr">+</span><span class="st">Pasang</span>'
        : '<span class="sr">' + esc(s.seri) + '</span>' + (s.serap ? '<span class="ukr">pasang ' + esc(s.tgl || '-') + '</span><span class="st">Serap</span>'
          : '<span class="ukr">' + ang(s.km) + ' km</span><span class="tr"><i style="width:' + Math.min(100, Number(s.persen) || 0).toFixed(0) + '%"></i></span><span class="st">' + (k === 'W' ? 'Wajib' : k === 'S' ? 'Segera' : 'Aman') + '</span>')) + '</button>';
  }
  function lama(s) { return !s.ada ? 'Posisi kosong' : 'Terpasang <b>' + esc(s.seri) + '</b>, pasang ' + esc(s.tgl || '-') + (s.serap ? ', ban serap (KM tidak dihitung)' : ', ' + ang(s.km) + ' km (' + Math.round(s.persen) + '%), ' + esc(s.status.toLowerCase())); }
  function jml() { return MODE === 'ganti' ? PILIH.length : PAS.length; }
  function htmlDetail() {
    var n = jml(), h = '<h3 style="margin:8px 4px 12px">Detail perubahan' + (n ? W.lencana(n, 'biru') : '') + '</h3>';
    if (MODE === 'ganti') {
      if (!n) h += '<div class="w3-kotak">' + W.kosong({ gambar: 'ban', ikon: 'ban', judul: 'Belum ada ban yang dipilih', ket: 'Ketuk ban di gambar truk.' }) + '</div>';
      if (n > 1) h += '<div class="w3-kotak"><label class="miLbl" for="miTglS" style="margin-top:0">Tanggal pasang untuk semua</label><div class="miDua"><input class="isian" type="date" id="miTglS" value="' + esc(TGL || tglKini()) + '"><button type="button" class="w3-kecilT" data-mi="samakan">Samakan</button></div></div>';
      return h + PILIH.map(function (p, i) {
        var s = slot(p), v = nilai(p), id = 'mi' + i;
        return '<div class="w3-kotak miAk" data-pos="' + esc(p) + '"><div class="hd"><span class="w3-foto miNo w3-w' + (s.ada ? 3 : 1) + '" aria-hidden="true"><b>' + (i + 1) + '</b></span><span class="tx"><b>' + esc(nama(p)) + '</b>' + W.lencana(s.ada ? 'Ganti' : 'Pasang', s.ada ? '' : 'hijau') + '</span><button type="button" class="miX" data-mi="buang:' + esc(p) + '" aria-label="Batal pilih ' + esc(nama(p)) + '">' + W.ikon('silang') + '</button></div><p class="miKet">' + lama(s) + '</p>'
          + (s.dobel ? '<div class="miAw">Posisi ini punya ' + esc(s.dobel) + ' baris di sheet. Yang diubah baris paling bawah.</div>' : '')
          + '<label class="miLbl" for="' + id + 's">No seri ban ' + (s.ada ? 'pengganti' : 'yang dipasang') + '</label><input class="isian miKapital miSeri" id="' + id + 's" data-mu="seri" autocomplete="off" autocapitalize="characters" maxlength="60" placeholder="mis. GT-12345" value="' + esc(v.seri) + '"><div class="miAw" data-aw></div>'
          + (s.ada ? '<span class="miLbl">Alasan diganti</span><div class="w3-chips">' + (C.alasanList || []).map(function (a, j) { var on = a === v.alasan; return '<button type="button" class="w3-chip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-mi="als:' + j + '">' + esc(a) + '</button>'; }).join('') + '</div>' : '')
          + '<label class="miLbl" for="' + id + 't">Tanggal pasang</label><input class="isian" type="date" id="' + id + 't" data-mu="tgl" value="' + esc(v.tgl) + '">'
          + '<label class="miLbl" for="' + id + 'k">Keterangan (boleh kosong)</label><input class="isian" id="' + id + 'k" data-mu="ket" maxlength="200" value="' + esc(v.ket) + '">'
          + (s.ada ? tSgt('lepas:' + p, 'Lepas, salah input (tanpa ban baru)', ' miMrh') : '') + '</div>';
      }).join('');
    }
    h += PAS.map(function (x, i) {
      var a = slot(x[0]), b = slot(x[1]), k = x.join('|'), v = NILAI[k] || (NILAI[k] = { ket: '' });
      return '<div class="w3-kotak miAk" data-pos="' + esc(k) + '"><div class="hd"><span class="w3-foto miNo w3-w4" aria-hidden="true"><b>' + String.fromCharCode(65 + i) + '</b></span><span class="tx"><b>Tukar posisi</b></span><button type="button" class="miX" data-mi="buangT:' + i + '" aria-label="Batal tukar">' + W.ikon('silang') + '</button></div><div class="miTk2"><span><b>' + esc(a.seri) + '</b>dari ' + esc(nama(x[0])) + '</span>' + W.ikon('kanan') + '<span>ke<b>' + esc(nama(x[1])) + '</b></span></div><div class="miTk2"><span><b>' + esc(b.seri) + '</b>dari ' + esc(nama(x[1])) + '</span>' + W.ikon('kanan') + '<span>ke<b>' + esc(nama(x[0])) + '</b></span></div><p class="miKet">Umur dan tanggal pasang ikut pindah bersama bannya.</p><label class="miLbl" for="miT' + i + '">Keterangan (boleh kosong)</label><input class="isian" id="miT' + i + '" data-mu="ket" maxlength="200" value="' + esc(v.ket) + '"></div>';
    }).join('');
    return h + (TUNGGU ? W.pesan('awas', 'Dipilih ' + nama(TUNGGU), 'Ketuk 1 ban lagi untuk pasangannya.') : n ? '' : '<div class="w3-kotak">' + W.kosong({ gambar: 'ban', ikon: 'ban', judul: 'Belum ada yang ditukar', ket: 'Ketuk 2 ban untuk ditukar posisinya.' }) + '</div>');
  }
  function htmlPetugas() {
    var L = INFO.petugas || []; if (!L.length) return W.pesan('salah', 'Daftar petugas kosong.', '', '<button type="button" class="w3-kecilT" data-mi="ulangInfo">Muat ulang daftar</button>');
    return '<h3 style="margin:8px 4px 12px">Petugas</h3><button type="button" class="w3-baris" data-mi="petBuka" data-w3u>' + (PET ? W.foto(PET) : '<span class="w3-foto w3-w0" aria-hidden="true">' + W.ikon('orang') + '</span>') + '<span class="tx"><b>' + esc(PET || 'Pilih petugas') + '</b><small>' + (PET ? 'Yang mengerjakan' : 'Siapa yang mengerjakan?') + '</small></span><span class="w3-kecilT">' + (PET ? 'Ganti' : 'Pilih') + '</span></button>';
  }
  function htmlRiwayat() {
    var r = C.riwayat || [];
    return '<div class="w3-kotak" data-w3u><h3>Riwayat ban unit ini</h3>' + (r.length ? '<ol class="miWk">' + r.map(function (x) {
      return '<li><b>' + esc(x.aksi) + '</b>, ' + esc(x.posisi) + (x.seriLama || x.seriBaru ? '<br>' + esc(x.seriLama || '-') + ' jadi <b>' + esc(x.seriBaru || '-') + '</b>' : '') + (x.km !== '' && x.km != null ? ', ban lama ' + ang(x.km) + ' km' : '') + (x.ket ? '<small>' + esc(x.ket) + '</small>' : '') + '<small>' + esc(x.waktu) + (x.oleh ? ', ' + esc(x.oleh) : '') + '</small></li>';
    }).join('') + '</ol>' : '<p class="miKet">Belum ada riwayat ban untuk unit ini.</p>') + '</div>';
  }
  function htmlSimpan() {
    var n = jml(), t = n ? (MODE === 'ganti' ? PILIH.map(nama) : PAS.map(function (x) { return nama(x[0]) + ' dan ' + nama(x[1]); })).join('; ') : 'Belum ada ban dipilih';
    return '<p>' + esc(t) + '</p><button type="button" class="w3-utama" data-mi="simpan"' + (!n || KIRIM ? ' disabled' : '') + '><span>' + (KIRIM ? 'Menyimpan…' : n ? 'Simpan ' + n + ' perubahan' : 'Simpan') + '</span></button>';
  }
  function cekSeri() {
    if (MODE !== 'ganti' || !el) return; var pakai = {};
    Array.prototype.forEach.call(el.querySelectorAll('.miAk[data-pos]'), function (x) {
      var p = x.getAttribute('data-pos'), s = rapi((NILAI[p] || {}).seri), w = x.querySelector('[data-aw]'), t = '';
      if (s) {
        var l = (C.seriLain || {})[s], u = C.slots.filter(function (y) { return y.ada && y.posisi !== p && rapi(y.seri) === s; })[0];
        if (pakai[s]) t = 'Seri ini sudah diisi di ' + nama(pakai[s]) + '.';
        else if (l) t = 'Ban ini sekarang terpasang di ' + l + '. Kalau disimpan, posisi itu dikosongkan (ban dipindah).';
        else if (u) t = 'Ban ini terpasang di ' + nama(u.posisi) + ' unit ini. Posisi itu akan dikosongkan. Kalau maksudnya rotasi, pakai Tukar posisi.';
        pakai[s] = p;
      }
      if (w) w.textContent = t;
    });
  }

  /* ---------- pop-up ---------- */
  function dua(a, ya, t, o) { o = o || {}; return '<div class="w3-duaB"><button type="button" class="w3-kedua" data-mi="mdTutup"' + (KIRIM ? ' disabled' : '') + '>' + a + '</button><button type="button" class="w3-' + (o.bahaya ? 'bahaya' : 'utama') + '" data-mi="' + ya + '"' + (KIRIM || o.mati ? ' disabled' : '') + '><span>' + t + '</span></button></div>'; }
  function htmlMd() {
    if (MD.j === 'petugas') return '<h3>Siapa yang mengerjakan?</h3>' + [['tyreman', 'Tyreman'], ['mekanik', 'Mekanik']].map(function (g) { var a = (INFO.petugas || []).filter(function (x) { return x.grup === g[0]; }); return a.length ? '<p class="miGr">' + g[1] + '</p>' + a.map(function (x) { return '<button type="button" class="w3-baris' + (x.nama === PET ? ' on' : '') + '" aria-pressed="' + (x.nama === PET) + '" data-mi="pet:' + INFO.petugas.indexOf(x) + '">' + W.foto(x.nama) + '<span class="tx"><b>' + esc(x.nama) + '</b></span></button>'; }).join('') : ''; }).join('');
    if (MD.j === 'lepas') {
      var s = MD.s;
      return '<h3>Lepas ban, salah input</h3><p class="miKet">' + esc(C.lambung) + ', ' + esc(nama(s.posisi)) + '<br>Seri <b>' + esc(s.seri) + '</b>, pasang ' + esc(s.tgl || '-') + '<br>Posisi jadi kosong lagi. Riwayat lama tidak dihapus. Tercatat atas nama ' + esc(INFO.namaLogin) + '.</p>'
        + (INFO.lepasNyala ? '' : '<div style="height:14px"></div>' + W.pesan('awas', 'Fitur ini belum dinyalakan di site ini', 'PIN belum diatur. Hubungi Reza.'))
        + '<div class="miCep">' + (INFO.alasanLepas || []).map(function (a, i) { return '<button type="button" class="w3-chip" data-mi="lpA:' + i + '">' + esc(a) + '</button>'; }).join('') + '</div><label class="miLbl" for="miLpA">Alasan dilepas (minimal 5 huruf)</label><textarea class="isian" id="miLpA" rows="2" maxlength="280" data-mu="lpA">' + esc(MD.alasan) + '</textarea>'
        + '<label class="miLbl" for="miLpP">PIN lepas ban</label><input class="isian" id="miLpP" type="password" inputmode="numeric" autocomplete="off" maxlength="12" data-mu="lpP" value="' + esc(MD.pin) + '">'
        + (MD.yakin ? '<div class="miYk" style="margin-top:14px">' + W.pesan('salah', 'Konfirmasi terakhir', 'Ketuk tombol merah sekali lagi untuk melepas ban ' + esc(s.seri) + '.') + '</div>' : '') + '<div class="miPsn" role="alert">' + esc(MD.pesan) + '</div>'
        + dua('Batal', 'lpYa', KIRIM ? 'Melepas…' : MD.yakin ? 'Ya, lepas sekarang' : 'Lanjut', { bahaya: MD.yakin, mati: !INFO.lepasNyala });
    }
    if (MD.j === 'buangDraf') return '<h3>Buang isian tadi?</h3><p class="miKet">Isian ban ' + esc(DRAF && DRAF.lb) + ' yang belum tersimpan dihapus dari HP ini.</p>' + dua('Jangan', 'drafYa', 'Ya, buang', { bahaya: true });
    if (MD.j === 'pindah') return '<h3>Ban dipindah dari tempat lain?</h3>' + MD.k.map(function (k) { return '<div class="it"><b>' + esc(k.seri) + '</b> sekarang di <b>' + esc(k.di) + '</b>, mau dipasang di ' + esc(nama(k.posisiBaru)) + '</div>'; }).join('')
      + '<p class="miKet" style="margin-top:12px">Kalau lanjut, posisi lamanya dikosongkan dan dicatat di log. Kalau salah ketik, pilih Batal lalu betulkan no serinya.</p>' + dua('Batal', 'pindahYa', 'Ya, pindahkan');
    return '<h3>Simpan ' + MD.aksi.length + ' perubahan?</h3>' + MD.aksi.map(function (a) {
      var s2 = slot(a.posisi);
      return '<div class="it">' + (a.jenis === 'TUKAR' ? '<b>Tukar</b> ' + esc(nama(a.posisi)) + ' (' + esc(s2.seri) + ') dengan ' + esc(nama(a.tukarDengan)) + ' (' + esc(slot(a.tukarDengan).seri) + ')'
        : '<b>' + (s2.ada ? 'Ganti' : 'Pasang') + ' ' + esc(nama(a.posisi)) + '</b><br>' + (s2.ada ? esc(s2.seri) + ' (' + ang(s2.km) + ' km) jadi ' : '') + '<b>' + esc(a.seriBaru) + '</b>, pasang ' + esc(dmy(a.tglPasang)) + (a.alasan ? ', ' + esc(a.alasan) : '')) + '</div>';
    }).join('') + '<p class="miKet" style="margin-top:12px">Unit <b>' + esc(C.lambung) + '</b>, petugas ' + esc(PET) + '. Masuk ke sheet DATA BAN.</p>' + dua('Batal', 'simpanYa', 'Ya, simpan');
  }
  /* layar sukses: dirangkum SEBELUM isian dibersihkan */
  function rangkum(A) { return A.map(function (a) { var s = slot(a.posisi); return a.jenis === 'TUKAR' ? [esc(nama(a.posisi)), 'tukar dengan ' + esc(nama(a.tukarDengan))] : [esc(nama(a.posisi)), (s && s.ada ? esc(s.seri) + ' jadi ' : '') + '<b>' + esc(a.seriBaru) + '</b>']; }); }
  function suksesO(lb, h, A, R) { return { judul: h.dariKirimanUlang ? 'Sudah tersimpan sebelumnya' : 'Tersimpan', nama: lb, ket: 'Petugas ' + PET, angkaHtml: '<span class="w3-rp">' + A.length + (A[0] && A[0].jenis === 'TUKAR' ? ' pasang ditukar' : ' ban') + '</span>', rinci: R, tombolHtml: h.pesan ? '<p class="miKet" style="text-align:center;max-width:340px;margin:14px auto 0">' + esc(h.pesan) + '</p>' : '', bawah: [{ t: 'Unit lain', jenis: 'kedua', attr: 'data-mi="sukLain"' }, { t: 'Lihat bannya', attr: 'data-mi="sukLihat"' }] }; }

  /* ---------- simpan ---------- */
  function kumpul() {
    return MODE === 'ganti' ? PILIH.map(function (p) { var v = nilai(p), s = slot(p); return { jenis: s.ada ? 'GANTI' : 'PASANG', posisi: p, seriBaru: rapi(v.seri), tglPasang: v.tgl, alasan: s.ada ? v.alasan : '', ket: String(v.ket || '').trim() }; })
      : PAS.map(function (x) { return { jenis: 'TUKAR', posisi: x[0], tukarDengan: x[1], ket: String((NILAI[x.join('|')] || {}).ket || '').trim() }; });
  }
  function periksa() {
    var A = kumpul(), lihat = {}; if (!A.length || KIRIM) return;
    for (var i = 0; i < A.length; i++) {
      if (A[i].jenis === 'TUKAR') continue;
      if (!A[i].seriBaru) { roti('No seri ' + nama(A[i].posisi) + ' belum diisi.'); return; }
      if (!A[i].tglPasang) { roti('Tanggal pasang ' + nama(A[i].posisi) + ' belum diisi.'); return; }
      if (lihat[A[i].seriBaru]) { roti('No seri ' + A[i].seriBaru + ' diisi di 2 posisi.'); return; }
      lihat[A[i].seriBaru] = 1;
    }
    if (!PET) { roti('Pilih nama petugas dulu.'); return; }
    simpanHp(kunciPet(), PET); MD = { j: 'periksa', aksi: A }; gambar();
  }
  function sidik(A, pindah) { return JSON.stringify([C.lambung, A, PET, !!pindah]); }
  function kirim(A, pindah) {
    if (KIRIM) return;
    if (!pindah && CID && SIDIK === sidik(A, true)) pindah = true; /* kirim ulang isian yang tadi sudah disetujui "pindahkan": cid & jawaban sama, supaya tidak tercatat dobel */
    var sd = sidik(A, pindah); if (!CID || sd !== SIDIK) { CID = 'fbn' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); SIDIK = sd; }
    KIRIM = true; MD = null; simpanDraf(true); gambar(); var lb = C.lambung;
    panggil('fbnSimpan', { cid: CID, lambung: lb, armada: C.armada, petugas: PET, pindahkan: !!pindah, aksi: A }, 120000).then(function (h) {
      KIRIM = false;
      if (h.konflik && h.konflik.length) { MD = { j: 'pindah', aksi: A, k: h.konflik }; gambar(); return; }
      if (!h.ok) { roti(h.pesan || 'Gagal menyimpan.'); gambar(); return; }
      var R = rangkum(A); gerakPindah('maju', null, function () { buangDraf(); bersih(); A.forEach(function (a) { BARU[a.posisi] = 1; if (a.tukarDengan) BARU[a.tukarDengan] = 1; });
        SUK = suksesO(lb, h, A, R); if (h.chassis) C = h.chassis; else muatUnit(lb, null, true); });
      if (el) W.rayakan(el); else { SUK = null; roti(h.pesan || 'Tersimpan.'); }
    }, function (e) { KIRIM = false; gambar(); roti(jaringan(e) ? 'Sinyal putus, belum pasti tersimpan. Isian aman di HP. Tekan Simpan lagi, tidak akan tercatat dobel.' : (e && e.message) || 'Gagal menyimpan.'); });
  }
  function lepasYa() {
    if (KIRIM) return; var m = MD; m.alasan = String(m.alasan || '').trim(); m.pesan = '';
    if (m.alasan.length < 5) m.pesan = 'Alasan wajib diisi, minimal 5 huruf.'; else if (!m.pin) m.pesan = 'PIN wajib diisi.';
    if (m.pesan) { m.yakin = false; gambar(); return; }
    if (!m.yakin) { m.yakin = true; gambar(); return; }
    KIRIM = true; gambar(); var lb = C.lambung;
    panggil('fbnLepas', { lambung: lb, armada: C.armada, posisi: m.s.posisi, seri: m.s.seri, alasan: m.alasan, pin: m.pin }, 90000).then(function (h) {
      KIRIM = false; m.pin = '';
      if (!h.ok) { m.yakin = false; m.pesan = h.pesan || 'Gagal.'; gambar(); return; }
      PILIH = PILIH.filter(function (p) { return p !== m.s.posisi; }); delete NILAI[m.s.posisi]; MD = null; BARU = {};
      if (h.chassis) C = h.chassis; if (berisi()) simpanDraf(true); else buangDraf();
      roti(h.pesan || 'Ban dilepas.'); if (h.chassis) gambar(); else muatUnit(lb);
    }, function (e) { KIRIM = false; m.yakin = false; m.pin = ''; m.pesan = jaringan(e) ? 'Sinyal putus. Buka ulang unitnya dulu untuk cek apakah sudah terlepas.' : e.message; gambar(); });
  }

  /* ---------- ketukan & isian ---------- */
  function catat() { DRAF = null; if (berisi()) simpanDraf(); else buangDraf(); gambar(); }
  function ketukBan(p) {
    var s = slot(p); if (!s) return; getar();
    if (MODE === 'ganti') { var i = PILIH.indexOf(p); if (i >= 0) PILIH.splice(i, 1); else { PILIH.push(p); nilai(p); } catat(); return; }
    if (!s.ada) { roti('Posisi ini kosong. Tukar posisi hanya untuk ban yang terpasang.'); return; }
    var x = PAS.filter(function (y) { return y.indexOf(p) >= 0; })[0];
    if (x) PAS.splice(PAS.indexOf(x), 1); else if (TUNGGU === p) TUNGGU = null; else if (TUNGGU) { PAS.push([TUNGGU, p]); TUNGGU = null; } else TUNGGU = p;
    if (berisi() || x) catat(); else gambar();
  }
  function klik(ev) {
    var b = ev.target.closest ? ev.target.closest('[data-mi]') : null; if (!b) return;
    var d = b.getAttribute('data-mi'), i = d.indexOf(':'), a = i < 0 ? d : d.slice(0, i), v = i < 0 ? '' : d.slice(i + 1);
    if (a === 'kembali') { kembali(); return; }
    if (KIRIM) return;
    if (a === 'latar') { if (ev.target === b) { MD = null; gambar(); } return; }
    if (a === 'mdTutup') { MD = null; gambar(); return; }
    if (a === 'pk') { window.WHL_PK.buka(CTX); return; }
    if (a === 'p2k') { keP2k(); return; }
    if (a === 'p2hh') { window.WHL_P2H.buka(CTX); return; }
    if (a === 'ban' && !v) { bukaBan(null, b); return; }
    if (a === 'sukLihat') { SUK = null; gerakPindah('mundur'); var g0 = el.querySelector('.w3-gulir'); if (g0) g0.scrollTop = 0; return; }
    if (a === 'sukLain') { gerakPindah('mundur', null, function () { SUK = null; urut++; memuat = ''; galat = ''; bersih(); }); return; }
    if (a === 'gantiU') { GANTIU = true; gambar(); return; }
    if (a === 'unit') { getar(); simpanDraf(true); muatUnit(v); return; }
    if (a === 'petBuka') { MD = { j: 'petugas' }; gambar(); return; }
    if (a === 'pet') { PET = (INFO.petugas[+v] || {}).nama || PET; if (PET) simpanHp(kunciPet(), PET); MD = null; getar(); gambar(); return; }
    if (a === 'als') { var ps = b.closest('[data-pos]'), nv = ps && nilai(ps.getAttribute('data-pos')), al0 = (C.alasanList || [])[+v]; if (nv) { nv.alasan = nv.alasan === al0 ? '' : al0; catat(); } return; }
    if (a === 'gen') { if (genApp()) window.WHL_GENERATOR.buka(CTX); else web('generator'); return; }
    if (a === 'web') { web(v === 'ban' && C ? 'ban&armada=' + encodeURIComponent(C.armada) + '&unit=' + encodeURIComponent(C.lambung) : v); return; }
    if (a === 'ulangInfo') { var lb0 = C && C.lambung; simpanDraf(true); INFO = null; muatInfo(lb0); return; }
    if (a === 'ulangUnit') { muatUnit(GAGAL); return; }
    if (a === 'ar') { if (AR !== v) { simpanDraf(true); AR = v; bersih(); galat = ''; memuat = ''; urut++; tawarkan(); gambar(); } return; }
    if (a === 'mode') { if (MODE !== v) { MODE = v; PILIH = []; PAS = []; TUNGGU = null; gambar(); } return; }
    if (a === 'cep') {
      if (v === 'reset') { PILIH = []; PAS = []; TUNGGU = null; NILAI = {}; catat(); return; }
      if (MODE !== 'ganti') { MODE = 'ganti'; PAS = []; TUNGGU = null; }
      C.slots.forEach(function (s) { if ((v === 'kosong' ? !s.ada : s.ada && s.status !== 'AMAN') && PILIH.indexOf(s.posisi) < 0) { PILIH.push(s.posisi); nilai(s.posisi); } }); catat(); return;
    }
    if (a === 'ban') { ketukBan(v); return; }
    if (a === 'buang') { PILIH = PILIH.filter(function (p) { return p !== v; }); catat(); return; }
    if (a === 'buangT') { PAS.splice(+v, 1); catat(); return; }
    if (a === 'samakan') { var t = el.querySelector('#miTglS'); if (t && t.value) { TGL = t.value; PILIH.forEach(function (p) { nilai(p).tgl = TGL; }); catat(); roti('Tanggal pasang disamakan: ' + dmy(TGL)); } return; }
    if (a === 'simpan') { periksa(); return; }
    if (a === 'simpanYa') { kirim(MD.aksi, false); return; }
    if (a === 'pindahYa') { kirim(MD.aksi, true); return; }
    if (a === 'lepas') { MD = { j: 'lepas', s: slot(v), alasan: '', pin: '', pesan: '', yakin: false }; gambar(); return; }
    if (a === 'lpA') { var al = INFO.alasanLepas[+v], lm = String(MD.alasan || '').trim(); MD.alasan = al + (lm ? ', ' + lm : ''); MD.yakin = false; gambar(); return; }
    if (a === 'lpYa') { lepasYa(); return; }
    if (a === 'drafLanjut') { var dr = DRAF; muatUnit(dr.lb, dr); return; }
    if (a === 'drafBuang') { MD = { j: 'buangDraf' }; gambar(); return; }
    if (a === 'drafYa') { buangDraf(); MD = null; gambar(); }
  }
  function ketik(ev) {
    var t = ev.target, m = t.getAttribute('data-mu'); if (!m) return;
    if (m === 'cariU') { CARIU = t.value; var du = el.querySelector('.miUn'), au = armada(AR); if (du && au) { du.innerHTML = unitHtml(au); du.scrollLeft = 0; } return; }
    if (m === 'lpA' || m === 'lpP') {
      if (!MD) return; var lm = MD[m === 'lpA' ? 'alasan' : 'pin']; MD[m === 'lpA' ? 'alasan' : 'pin'] = t.value;
      if (MD.yakin && lm !== t.value) { MD.yakin = false; var b = el.querySelector('[data-mi="lpYa"]'), w = el.querySelector('.miMd .miYk'); if (b) { b.innerHTML = '<span>Lanjut</span>'; b.className = 'w3-utama'; } if (w) w.remove(); }
      return;
    }
    var x = t.closest('[data-pos]'); if (!x || !/^(seri|tgl|alasan|ket)$/.test(m)) return;
    var p = x.getAttribute('data-pos'); (NILAI[p] = NILAI[p] || {})[m] = t.value; if (m === 'seri') cekSeri(); simpanDraf();
  }
  function ganti(ev) {
    var t = ev.target, m = t.getAttribute('data-mu'); if (!m) return;
    if (m === 'cariU') return;
    if (m === 'seri') t.value = rapi(t.value); /* huruf besar baru diubah saat keluar kotak */
    ketik(ev);
  }
  window.addEventListener('pagehide', function () { simpanDraf(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) simpanDraf(true); });

  /* input-ban-cepat-1jan: ikon menu 'ban' = gambar ban yang sama dengan di Menu Input */
  (function () {
    var asli = window.WHL_ILUS; if (typeof asli !== 'function' || !W || !W.gambar) return;
    window.WHL_ILUS = function (n) { var m = n === 'ban' && /src="([^"]+)"/.exec(W.gambar('ban', '', 'input')); return m ? '<svg class="ilus ilus3d i3G" viewBox="0 0 64 64" aria-hidden="true"><image href="' + m[1] + '" x="2" y="2" width="60" height="60"/></svg>' : asli(n === 'ban' ? 'input' : n); };
  })();
  window.WHL_MENUINPUT = { versi: 'app-menu-input-12des', boleh: boleh, buka: buka, kembali: kembali, lupakan: lupakan, bolehCepat: bolehCepat, bukaCepat: bukaCepat };
})();
