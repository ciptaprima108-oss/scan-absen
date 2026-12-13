/* WHL App — MENU INPUT lapangan + INPUT BAN (app-menu-input-12des, Armand 12 Des 2026). Satu modul untuk site SERVO dan MUARATARA.
 * Menggantikan halaman web ?mode=menu di dalam app. Isi: Pos Kontrol (poskontrol.js), P2H Kelengkapan / Serah Terima (poskontrol-p2h.js),
 * P2H Harian (p2h.js), Input Ban (DI SINI), Generator Laporan (window.WHL_GENERATOR kalau paketnya terpasang, kalau belum: halaman web).
 * Server Input Ban: DASHBOARD PkAppBan.gs lewat pusatPosKontrol [token, 'fbn…', data] -> fungsi form web ?mode=ban yang SAMA (data & aturan sama).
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

  function boleh(S) { S = S || sesi(); return !!(S && S.user && S.user.peran !== 'driver' && window.WHL_PK && window.WHL_PK.boleh && window.WHL_PK.boleh(S)); }
  function web(q) { var f = CTX && (CTX.lengkap || CTX.bukaWeb); if (f) f(K.DASH + '?mode=' + q); }
  function panggil(aksi, data, ms) {
    var S = sesi();
    return API.Pusat.panggil('pusatPosKontrol', [S && S.tokenPusat, aksi, data || {}], ms || 60000).then(function (h) {
      if (h && h.login === false) { KIRIM = false; tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); throw new Error('Sesi habis. Masuk lagi pakai PIN.'); }
      return h || { ok: false, pesan: 'Server tidak menjawab.' };
    });
  }

  /* ---------- gaya: hanya variabel warna App ---------- */
  function gaya() {
    if (document.getElementById('miGaya')) return;
    var st = document.createElement('style'); st.id = 'miGaya';
    st.textContent = [
      '.miLapis .ksnIsi{overflow-x:hidden}.miLapis .kartu{min-width:0}.miLapis h3{margin:0 0 10px;font-size:16px;font-weight:800;display:flex;gap:8px;align-items:center}.miLapis h3 .chip{margin-left:auto}',
      '.miLbl{display:block;font-size:13px;font-weight:700;color:var(--redup);margin:12px 0 5px}.miKet{font-size:13px;color:var(--redup);line-height:1.5;margin:0}.miKapital{text-transform:uppercase}.miKapital::placeholder{text-transform:none}.miLapis select.isian,.miLapis input.isian{min-height:50px;min-width:0}',
      '.miSgt{width:100%;min-height:48px;margin-top:8px}.miCep{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.miCep button{min-height:44px;flex:1 1 auto;font-size:13px;padding:8px 12px}',
      '.miKaw{border:1px solid var(--kuning);background:var(--panel2);color:var(--teks);border-radius:12px;padding:11px 13px;font-size:13.5px;line-height:1.5;margin:10px 0}.miKaw.merah{border-color:var(--merah)}.miKaw.biru{border-color:var(--aksen)}',
      '.miStat{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.miBar{display:flex;height:8px;border-radius:99px;overflow:hidden;background:var(--track);gap:2px}.miBar i{display:block;height:100%}.miBar .A{background:var(--hijau)}.miBar .S{background:var(--kuning)}.miBar .W{background:var(--merah)}.miBar .K{background:var(--garis)}',
      '.miChs{background:var(--lembut2);border:1px solid var(--garis);border-radius:22px;padding:12px 8px;margin-top:12px}.miKab{width:56%;margin:0 auto 4px;text-align:center;background:var(--panel2);border:1px solid var(--garis);border-radius:22px 22px 10px 10px;padding:9px 6px}.miKab b{display:block;font-size:16px}.miKab small{font-size:12px;color:var(--redup)}',
      '.miAs{font-size:12px;font-weight:700;color:var(--redup);text-align:center;margin:13px 0 6px}.miRow{display:grid;gap:6px;align-items:stretch}.miRow.n1{grid-template-columns:minmax(0,1fr);width:52%;margin:0 auto}.miRow.n2{grid-template-columns:minmax(0,1fr) 12% minmax(0,1fr)}.miRow.n4{grid-template-columns:repeat(2,minmax(0,1fr)) 10px repeat(2,minmax(0,1fr))}.miHub{align-self:center;height:8px;border-radius:9px;background:var(--garis)}',
      '.miBan{position:relative;min-height:106px;min-width:0;width:100%;border:2px solid var(--garis);border-radius:14px;background:var(--panel);color:var(--teks);padding:9px 4px 7px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:3px;text-align:center}',
      '.miBan .sd{font-size:11px;color:var(--redup);font-weight:700}.miBan .sr{font-size:12.5px;font-weight:800;line-height:1.2;overflow-wrap:anywhere}.miBan .ukr{font-size:12px;text-align:center;font-variant-numeric:tabular-nums}.miBan .tr{width:86%;height:5px;border-radius:9px;background:var(--track);overflow:hidden}.miBan .tr i{display:block;height:100%;background:var(--hijau)}.miBan .st{font-size:11.5px;font-weight:800;color:var(--tHijau)}',
      '.miBan.S{border-color:var(--kuning)}.miBan.S .st{color:var(--tKuning)}.miBan.S .tr i{background:var(--kuning)}.miBan.W{border-color:var(--merah)}.miBan.W .st{color:var(--tMerah)}.miBan.W .tr i{background:var(--merah)}.miBan.K{border-style:dashed;background:none}.miBan.K .st,.miBan.R .st{color:var(--redup)}.miBan.K .sr{font-size:22px}.miBan.pl{outline:3px solid var(--aksen);outline-offset:1px;background:var(--tint)}',
      '.miBan .no,.miBan .br{position:absolute;background:var(--teks);color:var(--panel);font-weight:800;display:grid;place-items:center}.miBan .no{top:-9px;left:-5px;min-width:26px;height:26px;border-radius:13px;font-size:13px;padding:0 5px}.miBan .br{top:-8px;right:-3px;font-size:10.5px;border-radius:7px;padding:2px 6px}',
      '.miAk{border:1px solid var(--garis);border-radius:16px;padding:13px;margin-bottom:12px;background:var(--lembut2)}.miAk .isian{background:var(--panel)}.miAk .hd{display:flex;gap:8px;align-items:center}.miAk .hd b{flex:1;min-width:0;font-size:15px}.miX{width:44px;height:44px;flex:none;border-radius:12px;font-size:18px;color:var(--redup);background:var(--panel2)}.miDua{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.miAw{font-size:13px;line-height:1.45;color:var(--tKuning);margin-top:5px}.miAw:empty{display:none}',
      '.miRw{padding:10px 0;font-size:13.5px;line-height:1.5}.miRw+.miRw{border-top:1px solid var(--garis)}.miRw small{display:block;font-size:12px;color:var(--redup)}',
      '.miSimpan{flex:none;background:var(--panel);border-top:1px solid var(--garis);padding:9px 14px calc(10px + env(safe-area-inset-bottom))}.miSimpan>div{max-width:1120px;margin:0 auto}.miSimpan .tUtama{margin-top:6px}.miSimpan .rk{font-size:13px;color:var(--redup);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.miMd{position:absolute;inset:0;z-index:9;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}.miMd .kt{background:var(--panel);color:var(--teks);width:100%;max-width:560px;max-height:88%;overflow-y:auto;border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}.miMd .it{padding:9px 0;border-bottom:1px solid var(--garis);font-size:14px;line-height:1.5}.miPsn{min-height:20px;font-size:13.5px;color:var(--tMerah);margin-top:8px;font-weight:700}',
      '.miTb{display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:10px}.miTb .tUtama{margin-top:0}.miBahaya{background:var(--merah)!important}',
      '@media(min-width:900px){.miLapis.ban .ksnIsi{max-width:1120px}.miLapis.ban .miKol{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;align-items:start}.miMd{align-items:center}.miMd .kt{border-radius:22px}.miLapis:not(.ban) .ksnIsi{max-width:760px}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- rangka ---------- */
  function lapis() {
    if (el && !document.body.contains(el)) el = null;
    if (!el) {
      gaya(); el = document.createElement('div'); document.body.appendChild(el);
      requestAnimationFrame(function () { if (el) el.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ganti);
    }
    var ada = el.classList.contains('tampil'), g = el.querySelector('.ksnIsi'), y = g && el.getAttribute('data-hal') === HAL ? g.scrollTop : 0, m0 = el.querySelector('.miMd .kt'), ym = m0 ? m0.scrollTop : 0;
    el.className = 'lapis ksnLapis miLapis' + (HAL === 'ban' ? ' ban' : '') + (ada ? ' tampil' : ''); el.setAttribute('data-hal', HAL);
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-mi="kembali" aria-label="Kembali">‹</button><div class="nm">' + (HAL === 'ban' ? 'Menu Input' : 'Form lapangan') + '<b>' + (HAL === 'ban' ? 'Input Ban' : 'Menu Input') + '</b></div></div>'
      + '<div class="ksnIsi">' + (HAL === 'ban' ? htmlBan() : htmlMenu()) + '</div>'
      + (HAL === 'ban' && C ? '<div class="miSimpan"><div>' + htmlSimpan() + '</div></div>' : '')
      + (MD ? '<div class="miMd" data-mi="latar"><div class="kt" role="dialog" aria-modal="true">' + htmlMd() + '</div></div>' : '');
    var g2 = el.querySelector('.ksnIsi'), m2 = el.querySelector('.miMd .kt'); if (g2) g2.scrollTop = y; if (m2) m2.scrollTop = ym;
    if (HAL === 'ban' && C) cekSeri();
  }
  function gambar() { if (el) lapis(); }
  function tutup() {
    if (!el) return; simpanDraf(true); var d = el; el = null; MD = null; HAL = 'menu'; urut++; memuat = ''; d.classList.remove('tampil');
    setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui();
  }
  function kembali() {
    if (!el) return false;
    if (KIRIM) { roti('Tunggu, sedang menyimpan.'); return true; }
    if (MD) { MD = null; gambar(); return true; }
    if (HAL === 'ban') { simpanDraf(true); HAL = 'menu'; gambar(); return true; }
    tutup(); return true;
  }
  function bersih() { C = null; PILIH = []; PAS = []; TUNGGU = null; NILAI = {}; BARU = {}; CID = ''; SIDIK = ''; MODE = 'ganti'; MD = null; DRAF = null; }
  function lupakan() { clearTimeout(tDraf); if (el) { el.remove(); el = null; } bersih(); INFO = null; AR = ''; PET = ''; TGL = ''; HAL = 'menu'; SIAPA = ''; KIRIM = false; memuat = ''; galat = ''; belumPasang = false; urut++; }
  function buka(ctx, opsi) {
    CTX = ctx || CTX; if (!boleh()) { roti('Menu Input di app khusus pengawas, mekanik, admin & pimpinan.'); return; }
    var k = situs() + akun(); if (SIAPA !== k) { var x = CTX; lupakan(); CTX = x; SIAPA = k; }
    HAL = 'menu'; lapis(); if (opsi && opsi.ban) bukaBan(opsi.lb);
  }

  /* ---------- daftar Menu Input ---------- */
  function ubin(aksi, ik, n, k, w) {
    return '<button type="button" class="app" data-mi="' + aksi + '"><span class="ik">' + (window.WHL_ILUS ? window.WHL_ILUS(ik) : '') + '</span><span class="tx"><b>' + esc(n) + '</b><small>' + esc(k) + '</small></span><span class="chip' + (w ? ' web">Web' : '">App') + '</span></button>';
  }
  function genApp() { return !!(window.WHL_GENERATOR && window.WHL_GENERATOR.boleh && window.WHL_GENERATOR.boleh(sesi())); }
  function htmlMenu() {
    var S = sesi(), h = '<div class="kartu">';
    h += ubin('pk', 'posKontrol', 'Pos Kontrol unit', 'Unit masuk, tunjuk petugas, pending, selesai') + ubin('p2k', 'p2h', 'P2H Kelengkapan', 'Isi kelengkapan, serah terima, riwayat unit & driver');
    if (window.WHL_P2H && window.WHL_P2H.boleh && window.WHL_P2H.boleh(S)) h += ubin('p2hh', 'p2h', 'P2H Harian', 'P2H driver per hari');
    h += ubin('ban', 'menuInput', 'Input Ban', 'Ganti, pasang, tukar posisi, lepas salah input');
    if (!siteMati('app:Generator Laporan')) h += ubin('gen', 'grafik', 'Generator Laporan', 'Report Hauling, Sub Con & baca form PDF', !genApp());
    return h + '</div><div class="kartu"><h3>Versi web</h3><p class="miKet">Laporan P2H bentuk gambar (JPG) dan antrean kirim P2H tanpa sinyal masih di halaman web.</p>'
      + '<button type="button" class="tKecil miSgt" data-mi="web:p2h">P2H Kelengkapan versi web</button><button type="button" class="tKecil miSgt" data-mi="web:menu">Menu Input versi web</button></div>';
  }
  function keP2k() {
    window.WHL_PK.buka(CTX); var n = 0;
    (function cari() {
      var b = document.querySelector('.pkaLapis [data-p="p2kBuka"]'); if (b) { b.click(); return; }
      if (++n < 75) setTimeout(cari, 200); else if (document.querySelector('.pkaLapis')) roti('Ketuk tombol P2H Kelengkapan di atas papan.');
    })();
  }

  /* ---------- muat ---------- */
  function bukaBan(lb) { HAL = 'ban'; if (!C) galat = ''; tawarkan(); gambar(); if (!INFO) muatInfo(lb); else if (lb) muatUnit(lb); }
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
  function htmlBan() {
    var tWeb = '<button type="button" class="tKecil miSgt" data-mi="web:ban">Buka versi web</button>';
    if (galat && !INFO) return '<div class="kartu"><h3>' + (belumPasang ? 'Input Ban belum tersedia di app' : 'Belum bisa dimuat') + '</h3><p class="miKet">' + esc(galat) + '</p>' + (belumPasang ? '' : '<button type="button" class="tUtama" data-mi="ulangInfo">Coba lagi</button>') + tWeb + '</div>';
    if (!INFO) return '<div class="kartu"><span class="putar"></span> Memuat daftar unit…</div>';
    var h = '', a = armada(AR);
    if (DRAF) h += '<div class="miKaw biru"><b>Ada isian ban yang belum tersimpan</b><br>' + esc(DRAF.lb) + ', ' + (DRAF.mode === 'tukar' ? (DRAF.pas || []).length + ' tukar posisi' : (DRAF.pilih || []).length + ' posisi') + '<div class="miCep"><button type="button" class="tKecil" data-mi="drafLanjut">Lanjutkan</button><button type="button" class="tKecil" data-mi="drafBuang">Buang</button></div></div>';
    h += '<div class="kartu"><h3>Pilih unit</h3>';
    if (INFO.armada.length > 1) h += '<div class="segmen">' + INFO.armada.map(function (x) { return '<button type="button" class="' + (x.kode === AR ? 'on' : '') + '" data-mi="ar:' + x.kode + '">' + esc(x.label) + ' (' + x.unit.length + ')</button>'; }).join('') + '</div>';
    if (!a) h += '<div class="miKaw">Daftar unit di site ini masih kosong.</div>';
    else h += '<label class="miLbl" for="miUnit">No lambung</label><select class="isian" id="miUnit" data-mu="unit"><option value="">Pilih no lambung</option>' + a.unit.map(function (u) { return '<option' + ((C && rapat(C.lambung) === rapat(u)) || memuat === u ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('') + '</select>';
    h += '</div>';
    if (memuat) return h + '<div class="kartu"><span class="putar"></span> Membaca data ban ' + esc(memuat) + '…</div>';
    if (galat) return h + '<div class="kartu"><h3>Data ban belum terbaca</h3><p class="miKet">' + esc(galat) + '</p><button type="button" class="tUtama" data-mi="ulangUnit">Coba lagi</button></div>' + tWeb;
    if (!C) return h + tWeb;
    return h + '<div class="miKol"><div>' + htmlChassis() + '</div><div>' + htmlDetail() + htmlPetugas() + htmlRiwayat() + tWeb + '</div></div>';
  }
  function htmlChassis() {
    var n = { A: 0, S: 0, W: 0, K: 0 }; C.slots.forEach(function (s) { n[kd(s)]++; }); var tot = C.slots.length || 1;
    var h = '<div class="kartu"><h3>' + esc(C.lambung) + ' <span class="chip">' + esc(C.label || C.armada) + '</span></h3><p class="miKet">Data ' + esc(C.updated) + (C.kmOtomatis ? ', KM dihitung per rute' : ', KM dari isi sheet') + '</p>'
      + '<div class="miStat">' + (n.W ? '<span class="chip merah">' + n.W + ' wajib ganti</span>' : '') + (n.S ? '<span class="chip kuning">' + n.S + ' segera ganti</span>' : '') + '<span class="chip hijau">' + n.A + ' aman</span>' + (n.K ? '<span class="chip">' + n.K + ' kosong</span>' : '') + '</div>'
      + '<div class="miBar">' + ['W', 'S', 'A', 'K'].map(function (k) { return n[k] ? '<i class="' + k + '" style="width:' + (n[k] / tot * 100).toFixed(1) + '%"></i>' : ''; }).join('') + '</div>'
      + '<div class="segmen" style="margin-top:14px"><button type="button" class="' + (MODE === 'ganti' ? 'on' : '') + '" data-mi="mode:ganti">Ganti / pasang</button><button type="button" class="' + (MODE === 'tukar' ? 'on' : '') + '" data-mi="mode:tukar">Tukar posisi</button></div>'
      + '<p class="miKet">' + (MODE === 'tukar' ? 'Ketuk 2 ban yang mau ditukar. Boleh lebih dari satu pasangan.' : 'Ketuk ban yang diganti atau posisi kosong yang dipasang. Boleh lebih dari satu.') + '</p>'
      + '<div class="miCep">' + (n.W + n.S ? '<button type="button" class="tKecil" data-mi="cep:aus">Pilih wajib / segera</button>' : '') + (n.K ? '<button type="button" class="tKecil" data-mi="cep:kosong">Pilih yang kosong</button>' : '') + '<button type="button" class="tKecil" data-mi="cep:reset">Reset pilihan</button></div>'
      + '<div class="miChs" role="group" aria-label="Posisi ban"><div class="miKab"><b>' + esc(C.lambung) + '</b><small>Depan</small></div>';
    BARIS.forEach(function (B) {
      if (!B.ban.some(function (b) { return slot(b[0]); })) return;
      var L = B.ban.map(function (b) { return htmlSlot(b[0], b[1]); }), t = L.length / 2;
      h += '<div class="miAs">' + B.as + '</div><div class="miRow n' + L.length + '">' + (L.length === 1 ? L[0] : L.slice(0, t).join('') + '<span class="miHub"></span>' + L.slice(t).join('')) + '</div>';
    });
    h += '</div><p class="miKet" style="margin-top:10px">Batas umur ban ' + ang(C.batasKm) + ' km. Garis di tiap ban = KM terpakai. Segera ganti = sisa 10% atau kurang.</p>';
    if ((C.peringatan || []).length) h += '<div class="miKaw"><b>' + C.peringatan.length + ' baris di sheet DATA BAN tidak tampil di gambar</b>' + C.peringatan.map(function (w) { return '<br>Baris ' + esc(w.sheetRow) + ', ' + esc(w.posisi || 'posisi kosong') + ', seri ' + esc(w.seri) + ': ' + esc(w.sebab); }).join('') + '</div>';
    return h + '</div>';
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
    var n = jml(), h = '<div class="kartu"><h3>Detail perubahan' + (n ? '<span class="chip biru">' + n + '</span>' : '') + '</h3>';
    if (MODE === 'ganti') {
      if (!n) h += '<p class="miKet">Belum ada ban yang dipilih.</p>';
      if (n > 1) h += '<label class="miLbl" for="miTglS">Tanggal pasang untuk semua</label><div class="miDua" style="margin-bottom:12px"><input class="isian" type="date" id="miTglS" value="' + esc(TGL || tglKini()) + '"><button type="button" class="tKecil" data-mi="samakan">Samakan</button></div>';
      h += PILIH.map(function (p, i) {
        var s = slot(p), v = nilai(p), id = 'mi' + i;
        return '<div class="miAk" data-pos="' + esc(p) + '"><div class="hd"><b>' + (i + 1) + '. ' + esc(nama(p)) + '</b><span class="chip ' + (s.ada ? 'kuning">Ganti' : 'hijau">Pasang') + '</span><button type="button" class="miX" data-mi="buang:' + esc(p) + '" aria-label="Batal pilih ' + esc(nama(p)) + '">✕</button></div><p class="miKet">' + lama(s) + '</p>'
          + (s.dobel ? '<div class="miAw">Posisi ini punya ' + esc(s.dobel) + ' baris di sheet. Yang diubah baris paling bawah.</div>' : '')
          + '<label class="miLbl" for="' + id + 's">No seri ban ' + (s.ada ? 'pengganti' : 'yang dipasang') + '</label><input class="isian miKapital" id="' + id + 's" data-mu="seri" autocomplete="off" autocapitalize="characters" maxlength="60" placeholder="mis. GT-12345" value="' + esc(v.seri) + '"><div class="miAw" data-aw></div>'
          + '<div class="miDua"><div><label class="miLbl" for="' + id + 't">Tanggal pasang</label><input class="isian" type="date" id="' + id + 't" data-mu="tgl" value="' + esc(v.tgl) + '"></div>'
          + (s.ada ? '<div><label class="miLbl" for="' + id + 'a">Alasan diganti</label><select class="isian" id="' + id + 'a" data-mu="alasan"><option value="">Pilih</option>' + (C.alasanList || []).map(function (a) { return '<option' + (a === v.alasan ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('') + '</select></div>' : '') + '</div>'
          + '<label class="miLbl" for="' + id + 'k">Keterangan (boleh kosong)</label><input class="isian" id="' + id + 'k" data-mu="ket" maxlength="200" value="' + esc(v.ket) + '">'
          + (s.ada ? '<button type="button" class="tKecil miSgt" data-mi="lepas:' + esc(p) + '">Lepas, salah input (tanpa ban baru)</button>' : '') + '</div>';
      }).join('');
    } else {
      h += PAS.map(function (x, i) {
        var a = slot(x[0]), b = slot(x[1]), k = x.join('|'), v = NILAI[k] || (NILAI[k] = { ket: '' });
        return '<div class="miAk" data-pos="' + esc(k) + '"><div class="hd"><b>' + String.fromCharCode(65 + i) + '. Tukar posisi</b><button type="button" class="miX" data-mi="buangT:' + i + '" aria-label="Batal tukar">✕</button></div><p class="miKet">' + esc(nama(x[0])) + ': ' + esc(a.seri) + ' jadi <b>' + esc(b.seri) + '</b><br>' + esc(nama(x[1])) + ': ' + esc(b.seri) + ' jadi <b>' + esc(a.seri) + '</b><br>Umur dan tanggal pasang ikut pindah bersama bannya.</p><label class="miLbl" for="miT' + i + '">Keterangan (boleh kosong)</label><input class="isian" id="miT' + i + '" data-mu="ket" maxlength="200" value="' + esc(v.ket) + '"></div>';
      }).join('');
      h += TUNGGU ? '<p class="miKet">Dipilih <b>' + esc(nama(TUNGGU)) + '</b>. Ketuk 1 ban lagi untuk pasangannya.</p>' : n ? '' : '<p class="miKet">Ketuk 2 ban untuk ditukar posisinya.</p>';
    }
    return h + '</div>';
  }
  function htmlPetugas() {
    var L = INFO.petugas || [], g = function (k, j) { var a = L.filter(function (x) { return x.grup === k; }); return a.length ? '<optgroup label="' + j + '">' + a.map(function (x) { return '<option' + (x.nama === PET ? ' selected' : '') + '>' + esc(x.nama) + '</option>'; }).join('') + '</optgroup>' : ''; };
    return '<div class="kartu"><h3>Petugas</h3>' + (L.length ? '<select class="isian" data-mu="petugas" aria-label="Petugas yang mengerjakan"><option value="">Pilih petugas</option>' + g('tyreman', 'Tyreman') + g('mekanik', 'Mekanik') + '</select>' : '<div class="miKaw merah">Daftar petugas kosong.</div><button type="button" class="tKecil miSgt" data-mi="ulangInfo">Muat ulang daftar</button>') + '</div>';
  }
  function htmlRiwayat() {
    var r = C.riwayat || [];
    return '<div class="kartu"><h3>Riwayat ban unit ini</h3>' + (r.length ? r.map(function (x) {
      return '<div class="miRw"><small>' + esc(x.waktu) + (x.oleh ? ', ' + esc(x.oleh) : '') + '</small><b>' + esc(x.aksi) + '</b>, ' + esc(x.posisi) + (x.seriLama || x.seriBaru ? '<br>' + esc(x.seriLama || '-') + ' jadi <b>' + esc(x.seriBaru || '-') + '</b>' : '') + (x.km !== '' && x.km != null ? ', ban lama ' + ang(x.km) + ' km' : '') + (x.ket ? '<small>' + esc(x.ket) + '</small>' : '') + '</div>';
    }).join('') : '<p class="miKet">Belum ada riwayat ban untuk unit ini.</p>') + '</div>';
  }
  function htmlSimpan() {
    var n = jml(), t = n ? (MODE === 'ganti' ? PILIH.map(nama) : PAS.map(function (x) { return nama(x[0]) + ' dan ' + nama(x[1]); })).join('; ') : 'Belum ada ban dipilih';
    return '<div class="rk">' + esc(t) + '</div><button type="button" class="tUtama" data-mi="simpan"' + (!n || KIRIM ? ' disabled' : '') + '>' + (KIRIM ? 'Menyimpan…' : n ? 'Simpan ' + n + ' perubahan' : 'Simpan') + '</button>';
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
  function htmlMd() {
    if (MD.j === 'lepas') {
      var s = MD.s;
      return '<h3>Lepas ban, salah input</h3><p class="miKet">' + esc(C.lambung) + ', ' + esc(nama(s.posisi)) + '<br>Seri <b>' + esc(s.seri) + '</b>, pasang ' + esc(s.tgl || '-') + '<br>Posisi jadi kosong lagi. Riwayat lama tidak dihapus. Tercatat atas nama ' + esc(INFO.namaLogin) + '.</p>'
        + (INFO.lepasNyala ? '' : '<div class="miKaw">Fitur ini belum dinyalakan di site ini (PIN belum diatur). Hubungi Reza.</div>')
        + '<div class="miCep">' + (INFO.alasanLepas || []).map(function (a, i) { return '<button type="button" class="tKecil" data-mi="lpA:' + i + '">' + esc(a) + '</button>'; }).join('') + '</div><label class="miLbl" for="miLpA">Alasan dilepas (minimal 5 huruf)</label><textarea class="isian" id="miLpA" rows="2" maxlength="280" data-mu="lpA">' + esc(MD.alasan) + '</textarea>'
        + '<label class="miLbl" for="miLpP">PIN lepas ban</label><input class="isian" id="miLpP" type="password" inputmode="numeric" autocomplete="off" maxlength="12" data-mu="lpP" value="' + esc(MD.pin) + '">'
        + (MD.yakin ? '<div class="miKaw merah"><b>Konfirmasi terakhir.</b> Ketuk tombol merah sekali lagi untuk melepas ban ' + esc(s.seri) + '.</div>' : '') + '<div class="miPsn" role="alert">' + esc(MD.pesan) + '</div>'
        + '<div class="miTb"><button type="button" class="tKecil" data-mi="mdTutup"' + (KIRIM ? ' disabled' : '') + '>Batal</button><button type="button" class="tUtama' + (MD.yakin ? ' miBahaya' : '') + '" data-mi="lpYa"' + (KIRIM || !INFO.lepasNyala ? ' disabled' : '') + '>' + (KIRIM ? 'Melepas…' : MD.yakin ? 'Ya, lepas sekarang' : 'Lanjut') + '</button></div>';
    }
    if (MD.j === 'buangDraf') return '<h3>Buang isian tadi?</h3><p class="miKet">Isian ban ' + esc(DRAF && DRAF.lb) + ' yang belum tersimpan dihapus dari HP ini.</p><div class="miTb"><button type="button" class="tKecil" data-mi="mdTutup">Jangan</button><button type="button" class="tUtama miBahaya" data-mi="drafYa">Ya, buang</button></div>';
    if (MD.j === 'pindah') return '<h3>Ban dipindah dari tempat lain?</h3>' + MD.k.map(function (k) { return '<div class="it"><b>' + esc(k.seri) + '</b> sekarang di <b>' + esc(k.di) + '</b>, mau dipasang di ' + esc(nama(k.posisiBaru)) + '</div>'; }).join('')
      + '<p class="miKet" style="margin-top:10px">Kalau lanjut, posisi lamanya dikosongkan dan dicatat di log. Kalau salah ketik, pilih Batal lalu betulkan no serinya.</p><div class="miTb"><button type="button" class="tKecil" data-mi="mdTutup">Batal</button><button type="button" class="tUtama" data-mi="pindahYa">Ya, pindahkan</button></div>';
    return '<h3>Simpan ' + MD.aksi.length + ' perubahan?</h3>' + MD.aksi.map(function (a) {
      var s2 = slot(a.posisi);
      return '<div class="it">' + (a.jenis === 'TUKAR' ? '<b>Tukar</b> ' + esc(nama(a.posisi)) + ' (' + esc(s2.seri) + ') dengan ' + esc(nama(a.tukarDengan)) + ' (' + esc(slot(a.tukarDengan).seri) + ')'
        : '<b>' + (s2.ada ? 'Ganti' : 'Pasang') + ' ' + esc(nama(a.posisi)) + '</b><br>' + (s2.ada ? esc(s2.seri) + ' (' + ang(s2.km) + ' km) jadi ' : '') + '<b>' + esc(a.seriBaru) + '</b>, pasang ' + esc(dmy(a.tglPasang)) + (a.alasan ? ', ' + esc(a.alasan) : '')) + '</div>';
    }).join('') + '<p class="miKet" style="margin-top:10px">Unit <b>' + esc(C.lambung) + '</b>, petugas ' + esc(PET) + '. Masuk ke sheet DATA BAN.</p><div class="miTb"><button type="button" class="tKecil" data-mi="mdTutup">Batal</button><button type="button" class="tUtama" data-mi="simpanYa">Ya, simpan</button></div>';
  }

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
      buangDraf(); bersih(); A.forEach(function (a) { BARU[a.posisi] = 1; if (a.tukarDengan) BARU[a.tukarDengan] = 1; }); getar('sukses');
      roti((h.dariKirimanUlang ? 'Sudah masuk sebelumnya. ' : '') + (h.pesan || 'Tersimpan.'));
      if (h.chassis) { C = h.chassis; gambar(); var g = el && el.querySelector('.ksnIsi'); if (g) g.scrollTop = 0; } else muatUnit(lb, null, true);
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
    if (a === 'ban' && !v) { bukaBan(); return; }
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
    if (m === 'lpA' || m === 'lpP') {
      if (!MD) return; var lm = MD[m === 'lpA' ? 'alasan' : 'pin']; MD[m === 'lpA' ? 'alasan' : 'pin'] = t.value;
      if (MD.yakin && lm !== t.value) { MD.yakin = false; var b = el.querySelector('[data-mi="lpYa"]'), w = el.querySelector('.miMd .miKaw.merah'); if (b) { b.textContent = 'Lanjut'; b.classList.remove('miBahaya'); } if (w) w.remove(); }
      return;
    }
    var x = t.closest('[data-pos]'); if (!x || !/^(seri|tgl|alasan|ket)$/.test(m)) return;
    var p = x.getAttribute('data-pos'); (NILAI[p] = NILAI[p] || {})[m] = t.value; if (m === 'seri') cekSeri(); simpanDraf();
  }
  function ganti(ev) {
    var t = ev.target, m = t.getAttribute('data-mu'); if (!m) return;
    if (m === 'unit') { if (t.value) { simpanDraf(true); muatUnit(t.value); } return; }
    if (m === 'petugas') { PET = t.value; if (PET) simpanHp(kunciPet(), PET); return; }
    if (m === 'seri') t.value = rapi(t.value); /* huruf besar baru diubah saat keluar kotak */
    ketik(ev);
  }
  window.addEventListener('pagehide', function () { simpanDraf(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) simpanDraf(true); });

  window.WHL_MENUINPUT = { versi: 'app-menu-input-12des', boleh: boleh, buka: buka, kembali: kembali, lupakan: lupakan };
})();
