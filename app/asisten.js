/* WHL App v3.39 — ASISTEN SAYA khusus Pak FANZA (WHL-01001) — asisten-fanza-19nov (Vanesa, 19 Nov 2026).
 *   Server DASHBOARD PusatAsistenFanza.gs: pusatAsistenFanza(token, req)
 *     req {aksi:'data'} -> {ok, hari, label, fanza, acc:[{jenis,id,nama,ringkas,sejak,menitTunggu,lama,halaman}], unit, tidakEfektif, briefing:{pagi,sore},
 *                           evaluasi:{mingguan,bulanan}, laporan:{harian,mingguan,mingguanAda,bulanan,bulananAda}, jadwal, vendorRiwayat, catatanSumber}
 *     req {aksi:'centang', tanggal, id, selesai} | {aksi:'vendor', vendor, catatan, foto:[dataUrl], cid} | {aksi:'vendorRiwayat'} | {aksi:'vendorFoto', foto}
 *   Tampil HANYA untuk akun Fanza dan HANYA kalau pusatPing memuat pusatAsistenFanza (server menolak akun lain juga).
 *   Kartu laporan direksi = laporan-direksi.js (WHL_LAPORAN_DIREKSI.buka(data.laporan.harian|mingguan|bulanan)).
 *   ACC dibuka lewat layar ACC yang SUDAH ADA (ctx.bukaNotif = bukaDariNotif app.js): kasbon_pimpinan / lembur / izin / poin.
 *   asisten-acc-langsung-20nov (3.41): Setujui / Tolak LANGSUNG di kartu lewat RPC lama yang sama (pusatKasbonPutus / pusatLemburPutus / pusatIzinPutus /
 *   pusatTukarPutus) -> cek hak, catatan, notifikasi, potong gaji sama dengan halaman aslinya. Konfirmasi di dalam kartu (bukan confirm() browser), anti dobel klik,
 *   kartu hilang tanpa muat ulang. Percepat: req {aksi:'acc'} (antrean saja, cache server 2 mnt) jalan paralel dengan {aksi:'data'} (cache server 10 mnt);
 *   gaya-a-asisten-15des (Vanesa 15 Des; gaya A): semua tab + kunjungan vendor memakai pustaka whl3d.js. RPC, hak, antrean, cache, ekspor gambar, dan teks WA TIDAK berubah.
 *   data lama di HP tampil dulu, pembaruan di belakang (batas tunggu 150 dtk karena hitung penuh di server bisa 60-90 dtk).
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, W = window.WHL_3D;
  var MILIK = ['WHL01001']; /* Pak FANZA DWIYAN PRASETYA */
  var CTX = null, lapisEl = null, TAB = 'acc', SUB = { brf: 'pagi', eva: 'mingguan' }, DATA = null, DATA_T = 0, MUAT = null, GALAT = '', VENDOR = null, SIBUK = {};
  var SEGAR_MS = 180000, KUNCI = 'whlAsistenFanza1', TERBUKA = false;
  var SIBUK_ACC = {}, ACC_UI = {}, HILANG = {}, MUAT_ACC = null, ACC_T = 0, HILANG_MS = 600000; /* asisten-acc-langsung-20nov */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function getar() { try { if (R.getar) R.getar(); } catch (e) { /* */ } }
  function rapat(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function punya() { try { return API.Pusat.asli() && API.Pusat.punya('pusatAsistenFanza'); } catch (e) { return false; } }
  function milik(S) { S = S || sesi(); var u = S && S.user; if (!u || u.peran === 'driver') return false; return [S.idProfil, S.idKetik, u.nrp, u.id].some(function (x) { return x && MILIK.indexOf(rapat(x)) >= 0; }); }
  function boleh(S) { return milik(S) && punya(); }
  /* acc-dari-beranda-22des: server bilang {mati:true} = tidak dipakai di site ini -> kartu hilang, tanpa teks server, tidak ditanya lagi sampai app dibuka ulang */
  var MATI = false;
  function siteLain() { try { return !!(window.WHL_SITE && window.WHL_SITE.lain && window.WHL_SITE.lain()); } catch (e) { return false; } }
  function tandaiMati(h) {
    if (!h || h.mati !== true) return false;
    MATI = true; DATA = null; DATA_T = 0; GALAT = ''; try { localStorage.removeItem(KUNCI); } catch (e) { /* */ }
    if (TERBUKA) { tutup(); roti('Asisten Saya belum dipakai di site ini.'); }
    return true;
  }
  function panggil(req, ms) { var S = sesi(); return API.Pusat.panggil('pusatAsistenFanza', [S && S.tokenPusat, req], ms || 60000); }
  function angka(n) { return n == null || n === '' || !isFinite(Number(n)) ? '–' : Number(n).toLocaleString('id-ID'); }

  /* ---------- simpan di HP (tampil instan saat app dibuka) ---------- */
  function simpanLokal() { try { localStorage.setItem(KUNCI, JSON.stringify({ t: DATA_T, d: DATA })); } catch (e) { /* penuh / diblokir */ } }
  function ambilLokal() { try { var o = JSON.parse(localStorage.getItem(KUNCI) || 'null'); if (o && o.d && o.d.ok) { DATA = o.d; DATA_T = o.t || 0; saringHilang(); /* lembur-muratara-12des */ } } catch (e) { /* */ } }

  function muat(paksa) {
    if (MUAT) return MUAT;
    if (!paksa && DATA && Date.now() - DATA_T < SEGAR_MS) return Promise.resolve(DATA);
    var mulai = Date.now(); muatUj(false); /* asisten-saya-mtb-25des */
    MUAT = panggil({ aksi: 'data' }, 150000).then(function (h) { /* asisten-acc-langsung-20nov: hitung penuh server bisa 60-90 dtk -> jangan putus di 60 dtk */
      MUAT = null;
      if (h && h.login === false) { if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return null; }
      if (tandaiMati(h)) return null; /* acc-dari-beranda-22des */
      if (!h || h.ok === false) { GALAT = (h && h.pesan) || 'Asisten belum bisa dimuat.'; return DATA; }
      var accBaru = DATA && ACC_T > mulai ? { acc: DATA.acc, accGagal: DATA.accGagal, accJam: DATA.accJam } : null; /* antrean dari aksi 'acc' lebih baru */
      DATA = h; DATA_T = Date.now(); GALAT = ''; if (accBaru) { DATA.acc = accBaru.acc; DATA.accGagal = accBaru.accGagal; DATA.accJam = accBaru.accJam; } saringHilang(); simpanLokal(); return DATA;
    }, function (e) { MUAT = null; GALAT = String((e && e.message) || e || 'Jaringan gagal').slice(0, 120); return DATA; })
      .then(function (d) { gambarUlang(); if (CTX && CTX.perbarui) CTX.perbarui(); return d; });
    return MUAT;
  }
  /* asisten-acc-langsung-20nov: antrean ACC saja (server cache 2 mnt; paksa = hitung ulang sesudah ACC). Server lama tanpa aksi 'acc' -> diam. */
  function muatAcc(paksa) {
    muatUj(paksa); /* asisten-saya-mtb-25des */ if (MUAT_ACC) return MUAT_ACC;
    MUAT_ACC = panggil({ aksi: 'acc', paksa: !!paksa }, 60000).then(function (h) {
      MUAT_ACC = null;
      if (h && h.login === false) { if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (tandaiMati(h)) { if (CTX && CTX.perbarui) CTX.perbarui(); return; } /* acc-dari-beranda-22des */
      if (!h || h.ok === false || !Array.isArray(h.acc)) return;
      if (!DATA) DATA = { ok: true, sebagian: true, label: '', acc: [] };
      DATA.acc = h.acc; DATA.accGagal = h.accGagal || {}; DATA.accJam = h.accJam || ''; ACC_T = Date.now(); saringHilang(); if (!DATA.sebagian) simpanLokal();
      gambarUlang(); if (CTX && CTX.perbarui) CTX.perbarui();
    }, function () { MUAT_ACC = null; });
    return MUAT_ACC;
  }
  /* asisten-saya-mtb-25des: izin uang jalan unit gantung (MURATARA) = RPC Administrasi yang sudah ada (baySaya / bayIzin di INPUTDO MTB). Data rekening dari server TIDAK disalin / disimpan. */
  var UJ = null, UJ_T = 0, UJ_MUAT = null, UJ_GAGAL = false, ACC_AWAL = false;
  function mtb() { try { return window.WHL_SITE.aktif().kode === 'MTB'; } catch (e) { return false; } }
  function panggilUj(fn, data) {
    var S = sesi(), K = window.WHL_KONFIG || {}, habis = new Promise(function (_, g) { setTimeout(function () { g(new Error('server lama menjawab')); }, 45000); });
    return Promise.race([fetch(K.INPUTDO, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ api: 'admin', fn: fn, args: [S && S.tokenPusat, data || {}] }), redirect: 'follow', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('server tidak menjawab (' + r.status + ')'); return r.json(); }).then(function (b) { if (b && b.ok && b.hasil) return b.hasil; throw new Error((b && b.pesan) || 'server belum siap'); }), habis]);
  }
  function lamaTeks(m) { return m < 60 ? m + ' mnt' : m < 1440 ? Math.floor(m / 60) + ' jam' + (m % 60 ? ' ' + m % 60 + ' mnt' : '') : Math.floor(m / 1440) + ' hari' + (Math.floor(m % 1440 / 60) ? ' ' + Math.floor(m % 1440 / 60) + ' jam' : ''); }
  function kartuUj(x) {
    var w = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/.exec(String(x.waktu || '')), m = w ? Math.max(0, Math.floor((Date.now() - Date.UTC(+w[3], w[2] - 1, +w[1], w[4] - 7, +w[5])) / 60000)) : 0;
    return { jenis: 'ujgantung', id: String(x.id), nama: String(x.driver || x.lambung || '-'), menitTunggu: m, lama: lamaTeks(m), lambung: String(x.lambung || ''), total: Number(x.total) || 0,
      ringkas: [x.lambung, x.rute, x.rit ? x.rit + ' rit' : '', rpAcc(x.total)].filter(Boolean).join(' · ') + '. Masih gantung: ' + (x.izin || '-') + '. Alasan: ' + (x.alasanIzin || '-') + '. Diminta ' + (x.diminta || '-') + '.' };
  }
  function muatUj(paksa) {
    if (!mtb() || !(window.WHL_KONFIG || {}).INPUTDO) return Promise.resolve(); if (UJ_MUAT) return UJ_MUAT; if (!paksa && Date.now() - UJ_T < 30000) return Promise.resolve();
    UJ_T = Date.now();
    UJ_MUAT = panggilUj('baySaya', {}).then(function (h) {
      UJ_MUAT = null; if (h.login === false || h.mati || h.tolak) { UJ = []; UJ_GAGAL = false; } else if (!h.ok) UJ_GAGAL = true; else { UJ_GAGAL = false; UJ = h.izinBoleh ? (h.izinTunggu || []).map(kartuUj) : []; }
    }, function () { UJ_MUAT = null; UJ_GAGAL = true; }).then(function () { if (!DATA) return; saringHilang(); if (!DATA.sebagian) simpanLokal(); gambarUlang(); if (CTX && CTX.perbarui) CTX.perbarui(); });
    return UJ_MUAT;
  }
  function gabungUj() {
    if (!mtb() || !DATA || !DATA.acc) return; DATA.accGagal = DATA.accGagal || {}; if (UJ_GAGAL) DATA.accGagal['izin uang jalan'] = 'belum terbaca'; else delete DATA.accGagal['izin uang jalan'];
    if (UJ) DATA.acc = DATA.acc.filter(function (a) { return a.jenis !== 'ujgantung'; }).concat(UJ).sort(function (a, b) { return (b.menitTunggu || 0) - (a.menitTunggu || 0); });
  }
  function kunciAcc(a) { return a.jenis + '|' + a.id; }
  function tanpaLembur() { var s = window.WHL_SITE; return !!(s && s.lemburMati && s.lemburMati()); } /* lembur-muratara-12des */
  function saringHilang() { if (!DATA || !DATA.acc) return; gabungUj(); /* asisten-saya-mtb-25des */ var k = Date.now(); if (tanpaLembur()) { DATA.acc = DATA.acc.filter(function (a) { return a.jenis !== 'lembur'; }); if (DATA.accGagal) delete DATA.accGagal.lembur; } /* lembur-muratara-12des */ DATA.acc = DATA.acc.filter(function (a) { var t = HILANG[kunciAcc(a)]; return !(t && k - t < HILANG_MS); }); }

  /* ---------- gaya ---------- */
  function gaya() {
    if (document.getElementById('afGaya')) return; var st = document.createElement('style'); st.id = 'afGaya';
    st.textContent = '.kartu.afKartu{cursor:pointer;position:relative;overflow:hidden;border:0;color:#fff;background:radial-gradient(120% 90% at 92% 8%,var(--w3-c) 0,rgba(0,0,0,0) 52%),linear-gradient(160deg,var(--w3-a),var(--w3-b) 82%);box-shadow:0 1.5px 0 rgba(255,255,255,.35) inset,0 -3px 0 rgba(0,0,0,.25) inset,0 16px 24px -12px rgba(8,28,70,.65)}'
      + '.afKartu .afAtas{display:flex;align-items:center;gap:12px;min-height:70px;padding-right:92px}.afKartu .w3-gb{position:absolute;right:8px;top:2px;width:92px;filter:drop-shadow(0 10px 8px rgba(0,10,35,.5))}html.hemat .afKartu .w3-gb{filter:none}.afKartu .afJd{flex:1;min-width:0}.afKartu .afJd b{display:block;font-size:19px;font-weight:800}.afKartu .afJd small{display:block;color:var(--w3-sub);font-size:13.5px;line-height:1.4}'
      + '.afStrip{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}.afStrip div{border-radius:14px;padding:9px 4px 8px;text-align:center;background:rgba(0,12,40,.32);box-shadow:0 1px 0 rgba(255,255,255,.22) inset}.afStrip small{display:block;font-size:12px;color:var(--w3-sub);font-weight:700}.afStrip b{font-size:21px;font-weight:800;color:#fff}.afStrip .merah b{color:#ffb3ab}.afStrip .hijau b{color:#8df0bb}.afStrip .kuning b{color:#ffd873}'
      /* layar */
      + '.afLapis .w3-total>b{font-size:50px}.afLapis .w3-total>b.teks{font-size:29px;letter-spacing:-.8px;line-height:1.2}.afLapis .w3-total>b i{font-style:normal;font-size:19px;font-weight:700;letter-spacing:0;margin-left:7px;color:var(--w3-sub)}.afLapis .putar .w3-ik{animation:afPutar 1s linear infinite}@keyframes afPutar{to{transform:rotate(360deg)}}'
      + '.afLapis h2{font-size:19px;font-weight:800;letter-spacing:-.3px;margin:24px 4px 12px;display:flex;align-items:center;gap:8px}.afLapis h2 span{flex:1;min-width:0}.afLapis h2 small{font-size:13px;font-weight:700;letter-spacing:0;color:var(--w3-rd)}.afLapis h3{font-size:16px;font-weight:800;margin:0 0 8px}.afLapis .w3-ket{text-align:left;margin:4px 6px 12px!important;line-height:1.5}.afLapis .w3-kotak>.w3-ket{margin:10px 0 0!important}.afLapis .w3-kubus{margin-top:0}.afLapis .w3-tab{margin-bottom:14px}'
      + '.afLapis .w3-kotak>.w3-meter+.w3-meterK{margin-top:15px}.afLapis .w3-meterK{font-size:14px;align-items:baseline}.afLapis .w3-meterK b{font-size:16px;white-space:nowrap}.afLapis .w3-meter{margin-bottom:0}'
      + '.afBr{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--w3-gr);min-width:0}.afBr:first-child,h3+.afBr{border-top:0}.afBr .tx>b{font-size:15px}.afBr .nl{flex:none;max-width:46%;text-align:right;font-size:13px;color:var(--w3-rd)}.afBr .nl>b{display:block;font-size:16.5px;color:var(--w3-tk);letter-spacing:-.2px}.afBr .w3-lenc{display:inline-block;vertical-align:2px;margin-left:6px;padding:3px 8px}.afRapat{padding-top:6px!important;padding-bottom:6px!important}.afRapat h3{margin:12px 0 2px}'
      + '.afRk{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:12px;margin-bottom:14px}.afRk>div{padding:15px 14px;border-radius:22px;min-width:0;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}.afRk b{display:block;font-size:25px;line-height:1.1;letter-spacing:-.7px;overflow-wrap:anywhere}.afRk span{display:block;font-size:13px;color:var(--w3-rd);font-weight:700;margin-top:3px;line-height:1.3}.afRk em{display:block;font-style:normal;font-size:12.5px;color:var(--w3-rd);margin-top:6px;line-height:1.35}'
      /* ACC */
      + '.afAcc{transition:opacity .25s,transform .25s}.afAcc.afHilang{opacity:0;transform:perspective(900px) translate3d(60px,0,-120px) rotateY(-24deg)}.afAcc.sibuk{opacity:.75}.afAcc .ats{display:flex;align-items:center;gap:12px}.afAcc .rk{display:block;font-size:15px;line-height:1.45;margin:12px 0 0;overflow-wrap:anywhere}'
      + '.afAksi{display:flex;gap:10px;margin-top:15px}.afAksi button{flex:1;min-height:50px;padding:0 10px!important;border-radius:16px;font-weight:800;font-size:15px;text-align:center!important;transition:transform .08s}.afAksi button:active{transform:translateY(3px)}.afAksi button[disabled]{opacity:.55}.afLapis .afYa{color:#fff;background:linear-gradient(180deg,#128446,#0b7038);box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 4px 0 #064a24}.afLapis .afNo{color:#fff;background:linear-gradient(180deg,#c9302c,#a31515);box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 4px 0 #650b0b}.afLapis .afDet{background:var(--w3-kr);color:var(--w3-tk);box-shadow:var(--w3-timbul),0 4px 0 var(--w3-tebal)}'
      + '.afKonf{margin-top:14px;padding-top:14px;border-top:1.5px dashed var(--w3-gr);font-size:14.5px;line-height:1.5}.afKonf textarea{min-height:92px;margin-top:8px;resize:vertical}.afKonf .w3-pilihan{margin:12px 0 0}.afGalat{display:block;margin-top:10px;color:#b42323;font-weight:700;font-size:13.5px;line-height:1.4}html[data-tema="gelap"] .afGalat{color:#ff9d96}'
      /* briefing */
      + '.afSbP{display:flex;gap:2px;height:16px;border-radius:99px;overflow:hidden;margin:2px 0 10px;box-shadow:inset 0 2px 4px rgba(0,0,0,.25)}.afSbP i{display:block;min-width:3px;background-image:linear-gradient(180deg,rgba(255,255,255,.38),rgba(0,0,0,.12))}.afSb{display:flex;align-items:center;gap:11px;padding:11px 0;border-top:1px solid var(--w3-gr)}.afSb>i{flex:none;width:13px;height:13px;border-radius:4px}.afSb span{flex:1;min-width:0;overflow-wrap:anywhere}.afSb b{display:block;font-size:15.5px;font-weight:800}.afSb small{display:block;font-size:13px;line-height:1.45;opacity:.78}.afSb strong{font-size:21px;font-weight:900}'
      + '.afBrf{counter-reset:n;margin:0;padding:0;list-style:none}.afBrf li{counter-increment:n;position:relative;padding:12px 0 12px 44px;border-top:1px solid var(--w3-gr);font-size:15px;line-height:1.5;overflow-wrap:anywhere}.afBrf li:first-child{border-top:0}.afBrf li::before{content:counter(n);position:absolute;left:0;top:10px;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;color:#fff;font-size:14px;font-weight:800;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 3px 0 var(--w3-u3)}'
      + '.afLapis .afBesar{width:100%;margin:0 0 10px}'
      /* jadwal */
      + '.afItem{display:flex;gap:13px;align-items:center;min-height:56px;padding:9px 0;border-top:1px solid var(--w3-gr);font-size:15px;line-height:1.4;cursor:pointer}.afItem:first-child{border-top:0}.afCb{flex:none;width:32px;height:32px;border-radius:11px;display:grid;place-items:center;color:#fff;background:var(--w3-kr);box-shadow:0 2px 4px rgba(8,28,70,.3) inset,0 0 0 1.5px var(--w3-tp)}.afItem.ok .afCb{background:linear-gradient(180deg,#25b866,#0c8a43);box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 3px 0 #075a2b}.afItem.ok .afTx{color:var(--w3-rd);text-decoration:line-through}.afItem.lewat .afCb{box-shadow:0 0 0 2.5px #e8a224}.afItem .afTx{flex:1;min-width:0;overflow-wrap:anywhere}.afItem .afTx small{display:block;font-size:13px;color:var(--w3-rd)}.afItem.sibuk{opacity:.55}'
      /* laporan + vendor */
      + '.afKpi{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:14px 0 16px}.afKpi div{border-radius:14px;padding:10px 12px;min-width:0;background:var(--w3-bg);border-left:5px solid var(--w3-tp)}.afKpi .hijau{border-color:#17a06a}.afKpi .kuning{border-color:#e8a224}.afKpi .merah{border-color:#d8393a}.afKpi small{display:block;font-size:12.5px;font-weight:700;color:var(--w3-rd);line-height:1.3}.afKpi b{font-size:19px;letter-spacing:-.4px}.afKpi em{display:block;font-style:normal;font-size:12px;color:var(--w3-rd)}'
      + '.afFoto{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}.afFoto .sl{position:relative;width:92px;text-align:center}.afFoto img{width:92px;height:92px;object-fit:cover;border-radius:16px;display:block;box-shadow:0 8px 14px -6px rgba(8,28,70,.5)}.afFoto .sl .w3-kecilT{width:100%;margin-top:8px;padding:0!important;text-align:center!important}.afForm textarea{min-height:130px;resize:vertical}'
      + '@media(max-width:350px){.afLapis .w3-total>b{font-size:42px}.afAksi{gap:7px}.afAksi button{font-size:14px;padding:0 6px!important}.afRk{gap:10px}}@media(min-width:900px){.afKisi{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:0 16px;align-items:start}}';
    document.head.appendChild(st);
  }
  /* bagian kecil */
  function h2(t, k, kananHtml) { return '<h2><span>' + esc(t) + (k || k === 0 ? ' <small>' + esc(k) + '</small>' : '') + '</span>' + (kananHtml || '') + '</h2>'; }
  function kotak(j, isi, kls) { return '<div class="w3-kotak ' + (kls || '') + '" data-w3u>' + (j ? '<h3>' + esc(j) + '</h3>' : '') + isi + '</div>'; }
  function ket(h) { return '<p class="w3-ket">' + h + '</p>'; }
  function brs(nHtml, kHtml, vHtml, b) { return '<div class="afBr"><span class="tx"><b>' + nHtml + '</b>' + (kHtml ? '<small>' + kHtml + '</small>' : '') + '</span>' + (vHtml == null ? '' : '<span class="nl"><b>' + vHtml + '</b>' + (b || '') + '</span>') + '</div>'; }
  function ubin(v, l, k) { return '<div><b>' + v + '</b><span>' + esc(l) + '</span>' + (k ? '<em>' + esc(k) + '</em>' : '') + '</div>'; }
  var LPeny = { driver: 'biru', mekanik: 'merah', jalan: '' };
  function chipPeny(x) { return W.lencana(x, LPeny[x] == null ? 'abu' : LPeny[x]); }
  function rapi(t) { try { if (window.WHL_SISA && window.WHL_SISA.rapi) return window.WHL_SISA.rapi(t); } catch (e) { /* */ } return t; }

  /* ---------- kartu Beranda (paling atas untuk Fanza) ---------- */
  function kartuHtml(ctx) {
    CTX = ctx || CTX; if (MATI || !boleh()) return ''; gaya(); pasangKlikGlobal(); /* acc-dari-beranda-22des */
    if (!DATA) ambilLokal();
    if (!DATA && mtb() && !ACC_AWAL) { ACC_AWAL = true; muatAcc(false); } /* asisten-saya-mtb-25des: jumlah ACC tampil dulu, angka lain menyusul */
    if (!DATA || Date.now() - DATA_T > SEGAR_MS) muat();
    var d = DATA;
    if (!d && siteLain()) return ''; /* acc-dari-beranda-22des */
    if (!d) return '<div class="kartu afKartu" data-af-buka="acc">' + W.gambar('lonceng', '') + '<div class="afAtas"><div class="afJd"><b>Asisten Saya</b><small>' + (GALAT ? esc(GALAT) : 'Memuat antrean ACC dan briefing…') + '</small></div></div></div>';
    var acc = d.acc || [], lama = acc.filter(function (a) { return (a.menitTunggu || 0) >= 120; }).length, U = d.unit || {}, J = d.jadwal || {};
    var sub = acc.length ? acc.length + ' ACC menunggu, paling lama ' + esc(acc[0].lama || '') : 'Tidak ada ACC yang menunggu';
    return '<div class="kartu afKartu" data-af-buka="' + (acc.length ? 'acc' : 'brf') + '" role="button" aria-label="Buka Asisten Saya">' + W.gambar('lonceng', '') + '<div class="afAtas"><div class="afJd"><b>Asisten Saya</b><small>' + sub + '</small></div></div>'
      + '<div class="afStrip"><div class="' + (lama ? 'merah' : acc.length ? 'kuning' : 'hijau') + '"><small>ACC</small><b>' + acc.length + '</b></div><div class="hijau"><small>Ready</small><b>' + angka(U.rfu) + '</b></div><div class="' + (U.perbaikan ? 'merah' : '') + '"><small>BD</small><b>' + angka(U.perbaikan) + '</b></div><div><small>Jadwal</small><b>' + (J.aktif ? (J.selesai || 0) + '/' + (J.total || 0) : '–') + '</b></div></div></div>';
  }
  var klikGlobal = false;
  function pasangKlikGlobal() {
    if (klikGlobal) return; klikGlobal = true;
    document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-af-buka]'); if (!b || (lapisEl && lapisEl.contains(b))) return; getar(); buka(CTX, b.getAttribute('data-af-buka')); });
  }

  /* ---------- lapis ---------- */
  function buka(ctx, tab) {
    CTX = ctx || CTX; if (!boleh()) { roti('Asisten Saya khusus Pak Fanza.'); return; } if (MATI) { roti('Asisten Saya belum dipakai di site ini.'); return; } /* acc-dari-beranda-22des */ gaya(); pasangKlikGlobal();
    if (tab) TAB = tab; TERBUKA = true; if (!DATA) ambilLokal(); saringHilang(); gambarUlang(); muat(!DATA || Date.now() - DATA_T > 60000); if (Date.now() - ACC_T > 30000) muatAcc(false); /* asisten-acc-langsung-20nov */
  }
  function tutup() { TERBUKA = false; if (!lapisEl) return false; var d = lapisEl; lapisEl = null; VENDOR = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function kembali() { if (VENDOR) { W.ganti(lapisEl, function () { VENDOR = null; gambarUlang(); }, { arah: 'mundur' }); return true; } return tutup(); }
  function lapisSiap() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis afLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ganti);
      lapisEl.addEventListener('input', function (ev) { var t = ev.target, k = t && t.getAttribute && t.getAttribute('data-af-alasan'); if (k && ACC_UI[k]) ACC_UI[k].alasan = t.value; }); /* asisten-acc-langsung-20nov */
    }
    return lapisEl;
  }
  var TABS = ['acc', 'brf', 'jdw', 'eva', 'lap'];
  /** kepala per tab: satu angka utama */
  function isiKepala(d) {
    if (VENDOR) return { label: 'Catatan dan foto per vendor', angka: 'Kunjungan vendor', teks: 1, gambar: 'gudang' };
    var U = d.unit || {}, J = d.jadwal || {}, acc = d.acc || [], E = (d.evaluasi || {})[SUB.eva], L = (d.laporan || {}).harian;
    if (TAB === 'acc') return { label: 'Menunggu ACC Bapak', angka: String(acc.length), ket: acc.length ? 'paling lama ' + esc(acc[0].lama || '-') : 'semua sudah beres', gambar: acc.length ? 'lonceng' : 'centang' };
    if (d.sebagian) return null;
    if (TAB === 'brf') return { label: 'Unit ready', angka: angka(U.rfu) + '<i>unit</i>', gambar: 'trukWhl', isi: U.rfu == null ? '' : W.palang([[Number(U.rfu) || 0, '#4fdc92', 'ready'], [Number(U.standby) || 0, '#c3cede', 'standby'], [Number(U.perbaikan) || 0, '#ff7a70', 'BD / perbaikan']]) };
    if (TAB === 'jdw') return { label: 'Jadwal selesai hari ini', angka: J.aktif ? (J.selesai || 0) + '<i>dari ' + (J.total || 0) + '</i>' : '–', ket: J.kelewat ? J.kelewat + ' kelewat' : '', gambar: 'jadwal' };
    if (TAB === 'eva') return E ? { label: 'Ritase ' + E.label, angka: angka(E.rit) + '<i>rit</i>', ket: E.hari + ' hari tambang', gambar: 'grafik' } : null;
    return { label: 'Laporan ke direksi', angka: esc((L && L.periode) || 'Laporan'), teks: 1, gambar: 'dokumen' };
  }
  function gambarUlang() {
    if (!TERBUKA) return;
    var el = lapisSiap(), d = DATA, acc = d ? d.acc || [] : [], J = d && d.jadwal || {};
    var tabs = [['acc', 'Antrean ACC', acc.length], ['brf', 'Briefing'], ['jdw', 'Jadwal', J.kelewat || 0], ['eva', 'Evaluasi'], ['lap', 'Laporan']];
    var seg = W.chip(tabs.map(function (t) { return { t: t[1], n: t[2] || '', on: TAB === t[0], attr: 'data-af="tab:' + t[0] + '"' }; }));
    var pita = '';
    if (d && d.sebagian) pita = GALAT && !MUAT ? W.pesan('salah', 'Belum bisa memuat briefing', esc(GALAT), '<button type="button" class="w3-kecilT" style="margin-top:8px" data-af="segar">Coba lagi</button>') : MUAT ? ket('Antrean ACC sudah terbaru. Briefing, jadwal, dan evaluasi sedang dimuat.') : ''; /* asisten-acc-langsung-20nov */
    else if (d) pita = (GALAT ? W.pesan('awas', 'Belum bisa menyegarkan', esc(GALAT)) : '') + ket(esc(d.label || '') + ', data jam ' + esc(String(d.jamServer || '').replace(':', '.')) + (TAB === 'acc' && d.accJam ? ', antrean ACC jam ' + esc(String(d.accJam).replace(':', '.')) : '') + (MUAT ? '. Memperbarui di belakang…' : '.'));
    var tunggu = W.memuat(4), K = d && isiKepala(d);
    var isi = !d ? (GALAT ? W.gagal({ judul: 'Asisten belum bisa dimuat', ket: GALAT, tombol: { t: 'Coba lagi', attr: 'data-af="segar"' } }) : tunggu)
      : VENDOR ? htmlVendor() : d.sebagian && TAB !== 'acc' ? tunggu : TAB === 'acc' ? htmlAcc(d) : TAB === 'brf' ? htmlBrf(d) : TAB === 'jdw' ? htmlJadwal(d) : TAB === 'eva' ? htmlEva(d) : htmlLap(d);
    if (isi.indexOf('class="w3-kubus"') < 0) isi = '<div class="w3-kubus"><div>' + isi + '</div></div>';
    var hal = VENDOR ? 'vendor' : TAB, gulir = el.querySelector('.w3-gulir'), y = gulir && gulir.getAttribute('data-hal') === hal ? gulir.scrollTop : 0, fk = document.activeElement, fA = fk && el.contains(fk) && (fk.id || ''), fS = fA && fk.selectionStart;
    var nm = d && d.fanza ? String(d.fanza.nama).split(' ')[0] : 'Fanza';
    el.innerHTML = '<div class="ksnKp" style="display:none"><button type="button" class="kb" data-af="tutup" aria-label="Kembali"></button></div><div class="w3-gulir" data-hal="' + hal + '">' + W.kepala({ judul: 'Asisten Saya', kecil: 'Pak ' + nm.charAt(0) + nm.slice(1).toLowerCase(), kembali: 'data-af="tutup"',
      kananHtml: d && !d.sebagian && !VENDOR ? '<button type="button" class="w3-bulat" data-af="gambar" aria-label="Simpan jadi gambar">' + W.ikon('bagi') + '</button><button type="button" class="w3-bulat' + (MUAT ? ' putar' : '') + '" data-af="segar" aria-label="Segarkan">' + W.ikon('segar') + '</button>' : '',
      label: K && K.label, angkaHtml: K ? '<b' + (K.teks ? ' class="teks"' : '') + '>' + K.angka + '</b>' : '', ketHtml: K && K.ket, gambar: K && K.gambar, isiHtml: K && K.isi, pendek: !K }) + '<main class="w3-isi' + (K ? ' w3-naik' : '') + '">' + (VENDOR ? '' : seg) + (VENDOR ? '' : pita) + isi + '</main></div>';
    var g2 = el.querySelector('.w3-gulir'); if (g2 && y) g2.scrollTop = y; W.paralaks(el); var on = el.querySelector('.w3-chip.on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 60;
    if (fA) { var f2 = document.getElementById(fA); if (f2 && f2 !== document.activeElement) try { f2.focus({ preventScroll: true }); if (fS != null) f2.setSelectionRange(fS, fS); } catch (e) { /* ketikan tidak terputus saat data baru datang */ } }
  }

  /* ---------- 1. Antrean ACC ---------- */
  var JN = { kasbon: ['Kasbon / cicilan HP', 'Halaman kasbon'], lembur: ['Lembur', 'Halaman lembur'], izin: ['Izin / sakit / cuti', 'Halaman izin'], tukar: ['Tukar poin', 'Halaman tukar poin'], ujgantung: ['Izin uang jalan, unit masih gantung', ''] }; /* asisten-saya-mtb-25des */
  /* asisten-acc-langsung-20nov: RPC lama per jenis (sama dengan halaman aslinya). Tombol langsung hanya kalau server punya RPC-nya. */
  var FN_PUTUS = { kasbon: 'pusatKasbonPutus', lembur: 'pusatLemburPutus', izin: 'pusatIzinPutus', tukar: 'pusatTukarPutus' };
  function bisaLangsung(j) { if (j === 'ujgantung') return true; try { return !!FN_PUTUS[j] && API.Pusat.punya(FN_PUTUS[j]); } catch (e) { return false; } }
  function rpAcc(n) { return 'Rp ' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function teksKonf(a) {
    var nm = '<b>' + esc(a.nama) + '</b>';
    if (a.jenis === 'kasbon') return 'ACC ' + (a.cicilanHp ? 'cicilan HP ' : 'kasbon ') + nm + (a.nominal ? ' ' + rpAcc(a.nominal) : '') + (a.alurBaru === true ? '. Sesudah ACC, admin mentransfer dan mengunggah bukti, lalu mulai dipotong dari gaji.' : a.alurBaru === false ? '. Catatan diaktifkan dan mulai dipotong dari gaji.' : '. Diproses sama seperti ACC di halaman kasbon.');
    if (a.jenis === 'lembur') return 'ACC lembur ' + nm + (a.jamMinta ? ' sesuai jam yang diminta (' + esc(a.jamMinta) + ' jam).' : ' (ajuan otomatis = 2 jam).') + ' Mau atur jam lain? Pakai tombol Detail.';
    if (a.jenis === 'ujgantung') return 'Izinkan uang jalan ' + nm + ' ' + esc(a.lambung) + ' ' + rpAcc(a.total) + ' walau unit masih punya gantungan. Sesudah ini admin SERVO mentransfer.'; /* asisten-saya-mtb-25des */
    if (a.jenis === 'izin') return 'Setujui ' + nm + ': ' + esc(rapi(a.ringkas)) + '. Roster diisi otomatis.';
    return 'ACC tukar poin ' + nm + ': ' + esc(rapi(a.ringkas)) + '. Penerima dapat notifikasi siap ambil.';
  }
  function htmlKartuAcc(a, J) {
    var k = kunciAcc(a), U = ACC_UI[k] || {}, sib = !!SIBUK_ACC[k], dis = sib ? ' disabled' : '', h = '';
    h += '<div class="w3-kotak afAcc' + (sib ? ' sibuk' : '') + '" data-w3u data-acc-k="' + esc(k) + '"><div class="ats">' + W.foto(a.nama) + '<span class="tx"><b>' + esc(a.nama) + '</b><small>' + esc(J[0]) + '</small></span>' + W.lencana('menunggu ' + (a.lama || '-'), (a.menitTunggu || 0) >= 120 ? 'merah' : '') + '</div><p class="rk">' + esc(rapi(a.ringkas)) + '</p>';
    if (!bisaLangsung(a.jenis)) return h + '<div class="afAksi"><button type="button" class="afDet" data-af="acc:' + a.jenis + ':' + esc(a.id) + '" aria-label="Buka ACC ' + esc(a.nama) + '">Buka ACC</button></div></div>';
    if (U.mode === 'setuju') {
      var perluP = a.perluPilihPotong || U.perluPotong, hariP = a.potongUsulHari || U.potongHari || '';
      h += '<div class="afKonf" role="group" aria-label="Konfirmasi ACC">' + teksKonf(a)
        + (perluP ? W.pilihan([{ t: 'Potong gaji', k: hariP ? hariP + ' hari' : '', on: U.potong === 'POTONG', attr: 'data-af="potong:POTONG:' + esc(k) + '"' + dis }, { t: 'Tidak dipotong', on: U.potong === 'TIDAK', attr: 'data-af="potong:TIDAK:' + esc(k) + '"' + dis }], 2) : '')
        + (U.pesan ? '<span class="afGalat" role="alert">' + esc(U.pesan) + '</span>' : '')
        + '<div class="afAksi"><button type="button" class="afDet" data-af="batalAcc:' + esc(k) + '"' + dis + '>Batal</button><button type="button" class="afYa" data-af="kirimYa:' + esc(k) + '"' + dis + '>' + (sib ? 'Menyimpan…' : 'Ya, setujui') + '</button></div></div>';
    } else if (U.mode === 'tolak') {
      h += '<div class="afKonf" role="group" aria-label="Alasan tolak"><label for="afAl-' + esc(a.id) + '">Alasan menolak ' + (a.jenis === 'izin' ? 'pengajuan' : 'ajuan') + ' <b>' + esc(a.nama) + '</b> (wajib, dikirim ke pengaju)</label>'
        + '<textarea class="w3-isian" id="afAl-' + esc(a.id) + '" data-af-alasan="' + esc(k) + '" maxlength="200" placeholder="Contoh: sisa gaji tidak cukup, ajukan bulan depan"' + dis + '>' + esc(U.alasan || '') + '</textarea>'
        + (U.pesan ? '<span class="afGalat" role="alert">' + esc(U.pesan) + '</span>' : '')
        + '<div class="afAksi"><button type="button" class="afDet" data-af="batalAcc:' + esc(k) + '"' + dis + '>Batal</button><button type="button" class="afNo" data-af="kirimTolak:' + esc(k) + '"' + dis + '>' + (sib ? 'Menyimpan…' : 'Kirim tolak') + '</button></div></div>';
    } else {
      h += (U.pesan ? '<span class="afGalat" role="alert">' + esc(U.pesan) + '</span>' : '') + '<div class="afAksi">' + (a.jenis === 'ujgantung' ? '' : '<button type="button" class="afDet" data-af="acc:' + a.jenis + ':' + esc(a.id) + '" aria-label="Detail ' + esc(a.nama) + '"' + dis + '>Detail</button>') + '<button type="button" class="afNo" data-af="tolak:' + esc(k) + '" aria-label="Tolak ' + esc(a.nama) + '"' + dis + '>Tolak</button>'
        + '<button type="button" class="afYa" data-af="ya:' + esc(k) + '" aria-label="Setujui ' + esc(a.nama) + '"' + dis + '>Setujui</button></div>';
    }
    return h + '</div>';
  }
  function cariAcc(k) { return ((DATA && DATA.acc) || []).filter(function (a) { return kunciAcc(a) === k; })[0]; }
  function pesanSukses(a, setuju, h) {
    if (a.jenis === 'kasbon') return setuju ? (h.status === 'MENUNGGU ADMIN' ? 'Di-ACC. Menunggu transfer admin.' : 'Disetujui. Mulai dipotong dari gaji.') : 'Ajuan ditolak.';
    if (a.jenis === 'ujgantung') return h.sudah ? 'Sudah di-ACC sebelumnya.' : setuju ? 'Uang jalan diizinkan. Menunggu transfer admin SERVO.' : 'Permintaan uang jalan ditolak.'; /* asisten-saya-mtb-25des */
    if (a.jenis === 'lembur') return h.pesan || (setuju ? 'Lembur di-ACC' + (h.sampai ? ' s/d ' + String(h.sampai).slice(-5).replace(':', '.') : '') + '.' : h.status === 'DICABUT' ? 'Lembur dicabut.' : 'Lembur ditolak.');
    if (a.jenis === 'izin') return (h.pesan && !(!setuju && /disetujui/i.test(h.pesan)) ? h.pesan : '') || (setuju ? 'Izin disetujui' + (h.catRoster ? ' · roster ' + h.catRoster : '') + '.' : 'Izin ditolak.');
    return setuju ? 'Di-ACC. Penerima dapat notifikasi "siap ambil".' : 'Ditolak. Poin dikembalikan ke pemiliknya.';
  }
  /** keputusan lewat RPC LAMA (hak & efek sama persis). Anti dobel: SIBUK_ACC + tombol nonaktif; server menolak ajuan yang sudah diputus. */
  function putusAcc(k, setuju) {
    var a = cariAcc(k), U = ACC_UI[k] = ACC_UI[k] || {}, S = sesi(); if (!a || SIBUK_ACC[k]) return;
    if (!S || !S.tokenPusat) { roti('Belum masuk.'); return; }
    var al = String(U.alasan || '').trim(), kep = setuju ? 'ACC' : 'TOLAK', janji;
    if (!setuju && al.length < 3) { U.pesan = 'Tulis alasan penolakan (minimal 3 huruf).'; gambarUlang(); var ta = lapisEl && lapisEl.querySelector('[data-af-alasan="' + k.replace(/"/g, '') + '"]'); if (ta) ta.focus(); return; }
    if (setuju && (a.perluPilihPotong || U.perluPotong) && U.potong !== 'POTONG' && U.potong !== 'TIDAK') { U.pesan = 'Pilih dulu: Potong gaji atau Tidak dipotong.'; try { if (R.getar) R.getar('awas'); } catch (e) { /* */ } gambarUlang(); return; }
    SIBUK_ACC[k] = 1; U.pesan = ''; gambarUlang();
    if (a.jenis === 'kasbon' && API.Pusat.kasbonPutus) janji = API.Pusat.kasbonPutus(S, a.id, kep, setuju ? '' : al);
    else if (a.jenis === 'ujgantung') janji = panggilUj('bayIzin', { id: a.id, setuju: !!setuju, alasan: setuju ? '' : al }); /* asisten-saya-mtb-25des: kunci + cek status di server, sama dengan ACC WA */
    else if (a.jenis === 'tukar') janji = API.Pusat.panggil('pusatTukarPutus', [S.tokenPusat, a.id, !!setuju, setuju ? '' : al], 45000);
    else { var arg = [S.tokenPusat, a.id, kep, setuju ? '' : al]; if (a.jenis === 'izin' && setuju && (a.perluPilihPotong || U.perluPotong)) arg.push(U.potong); janji = API.Pusat.panggil(FN_PUTUS[a.jenis], arg, 45000); }
    janji.then(function (h) {
      delete SIBUK_ACC[k];
      if (h && h.login === false) { if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (h && h.perluPilihPotong) { U.mode = 'setuju'; U.perluPotong = true; U.potongHari = h.potongUsulHari; U.pesan = h.pesan || 'Pilih dulu: Potong gaji atau Tidak dipotong.'; gambarUlang(); return; }
      if (!h || !h.ok) { U.pesan = (h && h.pesan) || 'Keputusan belum tersimpan.'; try { if (R.bunyi) R.bunyi('gagal'); } catch (e) { /* */ } gambarUlang(); setTimeout(function () { muatAcc(true); }, 800); return; }
      HILANG[k] = Date.now(); delete ACC_UI[k];
      try { if (R.bunyi) R.bunyi('sukses'); if (R.getar) R.getar('sukses'); } catch (e) { /* */ }
      roti(pesanSukses(a, setuju, h));
      var el = lapisEl && lapisEl.querySelector('[data-acc-k="' + k.replace(/"/g, '') + '"]'); if (el) el.classList.add('afHilang');
      setTimeout(function () { saringHilang(); simpanLokal(); gambarUlang(); if (CTX && CTX.perbarui) CTX.perbarui(); }, el ? 260 : 0);
      setTimeout(function () { muatAcc(true); }, 1500); /* segarkan cache ACC server (data inti ikut memakai antrean baru) */
    }, function (e) { delete SIBUK_ACC[k]; U.pesan = 'Belum terkirim: ' + String((e && e.message) || 'cek sinyal').slice(0, 100) + '. Coba lagi — kalau ternyata sudah tersimpan, server menolak dobel.'; try { if (R.bunyi) R.bunyi('gagal'); } catch (e2) { /* */ } gambarUlang(); setTimeout(function () { muatAcc(true); }, 3000); });
  }
  function htmlAcc(d) {
    var acc = d.acc || [];
    if (!acc.length) return W.kosong({ gambar: 'centang', judul: 'Semua ACC beres', ket: 'Tidak ada kasbon, ' + (tanpaLembur() ? '' : 'lembur, ') + (mtb() ? 'izin, tukar poin, atau izin uang jalan' : 'izin, atau tukar poin') + ' yang menunggu Bapak.' }) + gagalAcc(d);
    var h = '', grup = {};
    acc.forEach(function (a) { (grup[a.jenis] = grup[a.jenis] || []).push(a); });
    ['ujgantung', 'kasbon', 'lembur', 'izin', 'tukar'].forEach(function (j) {
      var L = grup[j]; if (!L) return; var J = JN[j];
      h += h2(J[0], L.length, J[1] ? '<button type="button" class="w3-kecilT" data-af="acc:' + j + '">' + J[1] + '</button>' : '') + '<div class="afKisi">';
      L.forEach(function (a) { h += htmlKartuAcc(a, J); }); /* asisten-acc-langsung-20nov */ h += '</div>';
    });
    return h + gagalAcc(d) + ket('Paling lama di atas. Merah = lebih dari 2 jam. Detail = halaman lengkap (lampiran' + (tanpaLembur() ? '' : ', atur jam lembur') + '). Nota pengajuan di-ACC admin Input DO, bukan antrean Bapak.');
  }
  function gagalAcc(d) { var g = d.accGagal || {}, k = Object.keys(g); return k.length ? W.pesan('awas', 'Sebagian antrean belum terbaca', esc(k.join(', ')) + '. Coba segarkan.') : ''; }
  function bukaAcc(j, id) {
    if (!CTX || !CTX.bukaNotif) { roti('Buka menu ACC dari Beranda.'); return; }
    var p = { kasbon: { jenis: 'kasbon_pimpinan' }, lembur: { jenis: 'lembur' }, izin: { jenis: 'izin', id: id || '' }, tukar: { jenis: 'poin', id: id || '' } }[j];
    if (!p) return; DATA_T = 0; CTX.bukaNotif(p);
    /* segarkan otomatis begitu layar ACC ditutup & Asisten di atas lagi */
    var n = 0, t = setInterval(function () { n++; var L = document.querySelectorAll('.lapis.tampil'), atas = L[L.length - 1]; if (!lapisEl || n > 600) { clearInterval(t); return; } if (n > 3 && atas === lapisEl) { clearInterval(t); muat(true); } }, 1000);
  }

  /** owner-siap-26des: kenapa unit efektif cuma segitu (hitungan sama dengan layar owner). '' = server lama / MURATARA. */
  function kartuSebab(s, hr) {
    if (!s || !s.unit || mtb()) return ''; var st = hr ? ' unit' : ' unit-hari', p = function (n) { return Math.round(n / s.unit * 100); };
    var N = [['hujan', s.lpHujan], ['jalan ditutup / longsor', s.lpTutup], ['stop muat', s.lpStop], ['macet', s.lpMacet], ['antre', s.lpAntre], ['lainnya', s.lpLain]].filter(function (x) { return x[1]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return x[0] + ' ' + x[1]; }).join(', ');
    var G = [['hujan', s.hrHujan], ['macet', s.hrMacet], ['jalan ditutup / longsor', s.hrTutup], ['stop muat', s.hrStop], ['antre panjang', s.hrAntre]].filter(function (x) { return x[1]; }).map(function (x) { return x[0] + (hr ? '' : ' ' + x[1] + ' hari'); }).join(', ');
    var H = s.hujanAda ? (s.mm ? 'Hujan ' + (hr ? angka(Math.round(s.mm)) + ' mm, ' : '') + s.jam + ' jam.' : 'Tidak hujan.') : 'Data hujan belum terbaca.';
    var L = [['Kondisi lapangan', s.lapangan, (N ? N.charAt(0).toUpperCase() + N.slice(1) + '. ' : '') + (G ? 'Laporan grup WA: ' + G + '. ' : 'Tidak ada laporan di grup WA. ') + H, '#4aa8ff'], ['Driver', s.driver, s.driver ? 'Unit siap tapi tidak muat' + (s.tanpaP2h ? ', ' + s.tanpaP2h + ' tanpa P2H (driver tidak masuk?)' : '') : 'Tidak ada', '#f5b942'], ['Unit rusak', s.rusak, s.rusak ? 'Ada tiket rusak di Pos Kontrol' : 'Tidak ada', '#ff7a70']].sort(function (a, b) { return b[1] - a[1]; });
    var h = h2('Kenapa ' + p(s.efektif) + '% efektif?', (hr ? 'kemarin, ' : '') + 'target 80%') + kotak('', '<div class="afSbP"><i style="width:' + (s.efektif / s.unit * 100).toFixed(1) + '%;background-color:#2fbf7a"></i>' + L.map(function (x) { return x[1] ? '<i style="width:' + (x[1] / s.unit * 100).toFixed(1) + '%;background-color:' + x[3] + '"></i>' : ''; }).join('') + '</div>'
      + [['Efektif', s.efektif, s.antar ? '(' + angka(s.efektif - s.antar) + ' muat, ' + angka(s.antar) + ' bongkar muatan hari sebelumnya)' : 'muat minimal 1 rit', '#2fbf7a']].concat(L).map(function (x, i) { return '<div class="afSb"><i style="background-color:' + x[3] + '"></i><span><b>' + x[0] + '</b><small>' + (i ? angka(x[1]) + st + '. ' : angka(x[1]) + ' dari ' + angka(s.unit) + st + ' ') + esc(x[2]) + '</small></span><strong>' + p(x[1]) + '%</strong></div>'; }).join(''));
    if (hr && s.laporan && s.laporan.length) h += h2('Laporan lapangan dari grup WA', s.laporan.length + ' laporan') + kotak('', s.laporan.map(function (x) { return brs(esc(x[1].split(': ')[0]), esc(x[1].split(': ').slice(1).join(': ')), esc(x[0])); }).join(''), 'afRapat');
    return h;
  }

  /* ---------- 2. Briefing ---------- */
  function htmlBrf(d) {
    var B = d.briefing || {}, L = SUB.brf === 'sore' ? B.sore || [] : B.pagi || [], U = d.unit || {}, T = d.tidakEfektif || {};
    var h = W.tab([{ t: 'Briefing pagi', attr: 'data-af="brf:pagi"' }, { t: 'Briefing sore', attr: 'data-af="brf:sore"' }], SUB.brf === 'sore' ? 1 : 0) + '<div class="w3-kubus"><div>';
    h += kotak('', '<ol class="afBrf">' + L.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>', 'afRapat') + '<button type="button" class="w3-utama afBesar" data-af="bagiBrf">' + W.ikon('bagi') + 'Bagikan briefing ke WA</button>';
    if (U.bd && U.bd.length) h += h2('Unit BD sekarang', U.bd.length + ' unit') + kotak('', U.bd.map(function (b) { return brs(esc(b.lambung), esc(b.status) + (b.storing ? ', storing' : ''), '<span' + (b.lamaJam >= 24 ? ' class="afGalat" style="margin:0;font-size:inherit"' : '') + '>' + esc(b.lama) + '</span>'); }).join(''), 'afRapat');
    h += h2('Unit tidak efektif kemarin', T.label || '');
    if (!T.total) h += ket('Belum ada data unit kemarin.');
    else {
      var P = T.perPenyebab || {}, pil = SUB.peny || '', NP = [['driver', 'Driver'], ['mekanik', 'Mekanik'], ['jalan', 'Jalan']];
      var KS = kartuSebab(T.sebab, true); if (KS) NP[2][1] = 'Lapangan';
      h += KS || kotak('', W.donat([{ n: T.efektif || 0, l: 'Efektif', warna: '#17a06a' }, { n: P.driver || 0, l: 'Driver', warna: 'var(--w3-u1)' }, { n: P.mekanik || 0, l: 'Mekanik', warna: '#d8393a' }, { n: P.jalan || 0, l: 'Jalan', warna: '#e8a224' }], { tengah: (T.efektif || 0) + '/' + T.total, ket: 'efektif', judul: 'Unit kemarin' }) + ket('Target ' + esc(T.patokan || ('≥ ' + T.kmMin + ' km dari DO per hari tambang')) + '.'));
      h += W.chip([{ t: 'Semua penyebab', on: !pil, attr: 'data-af="peny:' + esc(pil) + '"' }].concat(NP.map(function (p) { return { t: p[1], n: P[p[0]] || 0, on: pil === p[0], attr: 'data-af="peny:' + p[0] + '"' }; })));
      var D = (T.daftar || []).filter(function (x) { return !pil || x.penyebab === pil; });
      h += D.length ? kotak('', D.map(function (x) { return brs(esc(x.lambung) + chipPeny(x.penyebab), (x.driver ? esc(x.driver) + '<br>' : '') + esc(x.alasan) + (mtb() ? '' : '<br>' + esc(x.km) + ' km DO' + (x.gps != null ? ', GPS ' + esc(x.gps) + ' km' : '') + (x.p2h ? ', P2H ada' : ', tanpa P2H')), esc(x.rit) + ' rit'); }).join(''), 'afRapat') : ket('Tidak ada unit untuk penyebab ini.');
      if (T.patokan) h += ket('Rit dari ' + esc(T.sumberRit || 'DO admin') + (T.dataJam ? ', data jam ' + esc(String(T.dataJam).replace(':', '.')) : '') + '.' + (T.tanpaDo || (T.menungguDo && T.menungguDo.length) ? ' <b>DO belum lengkap</b>: ' + esc(T.tanpaDo) + ' unit belum ada DO' + (T.menungguDo && T.menungguDo.length ? '; menunggu DO admin (tidak dinilai): ' + T.menungguDo.slice(0, 12).map(function (x) { return esc(x.lambung); }).join(', ') : '') + '.' : '') + (T.ritEstimasi ? ' Tonase estimasi untuk ' + esc(T.ritEstimasi) + ' rit tanpa tonase DO (Trintin 55 t, Tronton 35 t per rit).' : '') + (T.tidakDihitung && T.tidakDihitung.length ? ' Tidak dihitung (' + T.tidakDihitung.length + '): ' + T.tidakDihitung.slice(0, 12).map(function (x) { return esc(x.lambung) + ' ' + esc(x.alasan.split(' (')[0].split(' —')[0]); }).join(', ') + (T.tidakDihitung.length > 12 ? ' …' : '') + '.' : '')); /* revisi2 */
      if (T.readyTidakMuat && T.readyTidakMuat.length) h += h2('Ready tapi tidak muat kemarin', T.readyTidakMuat.length + ' unit') + ket(mtb() ? 'Unit tanpa tiket BD yang belum ada DO di Rekap DO, dicocokkan dengan UJ dan P2H.' : 'Unit tanpa tiket BD tapi 0 rit di laporan muat, dengan dugaan sebabnya dari DO/UJ, P2H, GPS, dan kendala.') + kotak('', T.readyTidakMuat.map(function (x) { return brs(esc(x.lambung), (x.driver ? esc(x.driver) + '<br>' : '') + esc(x.dugaan)); }).join(''), 'afRapat'); /* revisi3 */
      if (T.sumberKurang && T.sumberKurang.length) h += ket('Sumber belum lengkap: ' + esc(T.sumberKurang.join(', ')) + '.');
    }
    return h + '</div></div>';
  }

  /* ---------- 3. Jadwal centang ---------- */
  function htmlJadwal(d) {
    var J = d.jadwal || {};
    if (!J.aktif) return W.kosong({ gambar: 'jadwal', judul: 'Jadwal belum aktif', ket: J.pesan || '' });
    var h = kotak('', W.meter({ persen: J.persen || 0, kiri: 'Selesai hari ini', kanan: (J.selesai || 0) + ' dari ' + (J.total || 0), warna: '#17a06a' }) + ket('Yang kelewat (tepi kuning) ikut muncul sampai dicentang.'));
    var grup = {}; (J.item || []).forEach(function (it) { (grup[it.bagian] = grup[it.bagian] || []).push(it); });
    ['Kelewat', 'Pagi', 'Lapangan', 'Sore', 'Bulanan'].forEach(function (b) {
      var L = grup[b]; if (!L) return;
      h += h2(b, L.filter(function (x) { return x.selesai; }).length + '/' + L.length) + '<div class="w3-kotak afRapat" data-w3u>';
      L.forEach(function (it) {
        var k = it.tanggal + '|' + it.id;
        h += '<div class="afItem' + (it.selesai ? ' ok' : '') + (it.kelewat ? ' lewat' : '') + (SIBUK[k] ? ' sibuk' : '') + '" role="checkbox" aria-checked="' + (it.selesai ? 'true' : 'false') + '" data-af="cek:' + esc(k) + '" tabindex="0"><span class="afCb">' + (it.selesai ? W.ikon('cek') : '') + '</span><span class="afTx">' + esc(it.teks)
          + (it.dariTgl ? '<small>dari ' + esc(it.dariTgl) + '</small>' : it.waktu && it.selesai ? '<small>selesai ' + esc(String(it.waktu).replace(':', '.')) + '</small>' : '') + '</span>' + (it.vendor ? '<button type="button" class="w3-kecilT" data-af="vendor:' + esc(it.vendor) + '">Catat</button>' : '') + '</div>';
      });
      h += '</div>';
    });
    if (J.vendorHariIni === false) h += W.baris({ attr: 'data-af="vendor:"', nama: 'Riwayat kunjungan vendor', ket: 'Catatan dan foto per vendor', ikon: 'gudang', kananHtml: W.ikon('kanan') });
    return h;
  }
  function centang(k) {
    var J = DATA && DATA.jadwal; if (!J || SIBUK[k]) return; var it = (J.item || []).filter(function (x) { return x.tanggal + '|' + x.id === k; })[0]; if (!it) return;
    var baru = !it.selesai; it.selesai = baru; SIBUK[k] = 1; getar(); gambarUlang();
    panggil({ aksi: 'centang', tanggal: it.tanggal, id: it.id, selesai: baru }, 30000).then(function (h) {
      delete SIBUK[k];
      if (h && h.ok && h.jadwal) { DATA.jadwal = h.jadwal; simpanLokal(); if (baru && R.bunyi) try { R.bunyi('sukses'); } catch (e) { /* */ } }
      else { it.selesai = !baru; roti((h && h.pesan) || 'Gagal menyimpan centang.'); }
      gambarUlang(); if (CTX && CTX.perbarui) CTX.perbarui();
    }, function () { delete SIBUK[k]; it.selesai = !baru; roti('Tidak tersambung. Centang belum tersimpan.'); gambarUlang(); });
  }

  /* ---------- 3b. Kunjungan vendor (Kamis) ---------- */
  function bukaVendor(v) { VENDOR = { vendor: v || '', catatan: '', foto: [], riwayat: (DATA && DATA.vendorRiwayat) || [], cid: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), lihat: {} }; W.ganti(lapisEl, gambarUlang, { arah: 'maju' }); muatRiwayat(); }
  function muatRiwayat() { panggil({ aksi: 'vendorRiwayat' }, 30000).then(function (h) { if (VENDOR && h && h.ok) { simpanTeks(); VENDOR.riwayat = h.riwayat || []; gambarUlang(); } }, function () { /* */ }); }
  function htmlVendor() {
    var V = VENDOR, h = W.tab(['TTA', 'SUN', 'MSMS'].map(function (v) { return { t: v, attr: 'data-af="vpilih:' + v + '"' }; }), ['TTA', 'SUN', 'MSMS'].indexOf(V.vendor)).replace(V.vendor ? ' ' : '<i class="w3-pil"></i>', V.vendor ? ' ' : '');
    if (V.vendor) {
      h += '<div class="w3-kotak afForm"><label class="w3-label" style="margin-top:0" for="afVCat">Catatan kunjungan ' + esc(V.vendor) + '</label><textarea class="w3-isian" id="afVCat" maxlength="1500" placeholder="Contoh: cek 2 unit di workshop, ban 1127 perlu ganti minggu ini, PIC: Pak ...">' + esc(V.catatan) + '</textarea>' + ket('Unit dicek, temuan, janji perbaikan, dan PIC vendor.')
        + '<span class="w3-label">Foto (' + V.foto.length + ' dari 3)</span><div class="afFoto">' + V.foto.map(function (f, i) { return '<div class="sl"><img src="' + f + '" alt="foto ' + (i + 1) + '"><button type="button" class="w3-kecilT" data-af="vhapus:' + i + '" aria-label="Hapus foto ' + (i + 1) + '">Hapus</button></div>'; }).join('') + (V.foto.length < 3 ? '<button type="button" class="w3-kecilT" data-af="vfoto:kamera">Kamera</button><button type="button" class="w3-kecilT" data-af="vfoto:galeri">Galeri</button>' : '') + '</div>'
        + '<input type="file" accept="image/*" capture="environment" id="afVKam" hidden><input type="file" accept="image/*" multiple id="afVGal" hidden>'
        + '<button type="button" class="w3-utama afBesar" data-af="vsimpan"' + (V.sibuk ? ' disabled' : '') + '>' + (V.sibuk ? 'Menyimpan…' : 'Simpan kunjungan ' + esc(V.vendor)) + '</button></div>';
    } else h += ket('Pilih vendor untuk mencatat kunjungan.');
    h += h2('Riwayat kunjungan', V.riwayat.length);
    h += V.riwayat.length ? V.riwayat.map(function (r) { return '<div class="w3-kotak" data-w3u><h3 style="margin:0">' + esc(r.vendor) + '</h3><small style="font-size:13px;color:var(--w3-rd)">' + esc(r.label || r.tanggal) + ', jam ' + esc(String(r.waktu || '').slice(11, 16).replace(':', '.')) + '</small><p style="margin-top:8px;font-size:15px;line-height:1.5;overflow-wrap:anywhere">' + esc(r.catatan) + '</p>'
      + (r.nFoto ? '<div class="afFoto" style="margin-bottom:0">' + (r.foto || []).map(function (f) { return V.lihat[f] ? '<img src="' + V.lihat[f] + '" alt="foto kunjungan">' : '<button type="button" class="w3-kecilT" data-af="vlihat:' + esc(f) + '">Lihat foto</button>'; }).join('') + '</div>' : '') + '</div>'; }).join('') : W.kosong({ gambar: 'gudang', judul: 'Belum ada kunjungan tercatat' });
    return '<div class="w3-kubus"><div>' + h + '</div></div>';
  }
  function kompres(file) {
    return new Promise(function (ok, gagal) {
      var fr = new FileReader(); fr.onerror = function () { gagal(new Error('Foto tidak terbaca')); };
      fr.onload = function () { var im = new Image(); im.onerror = function () { gagal(new Error('Foto rusak')); }; im.onload = function () {
        var s = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.75)); }; im.src = fr.result; };
      fr.readAsDataURL(file);
    });
  }
  function tambahFoto(files) {
    var V = VENDOR; if (!V) return; var L = Array.prototype.slice.call(files || [], 0, 3 - V.foto.length);
    L.reduce(function (p, f) { return p.then(function () { return kompres(f).then(function (u) { if (VENDOR && VENDOR.foto.length < 3) VENDOR.foto.push(u); }); }); }, Promise.resolve())
      .then(function () { gambarUlang(); }, function (e) { roti(String((e && e.message) || e)); gambarUlang(); });
  }
  function simpanVendor() {
    var V = VENDOR, ta = lapisEl && lapisEl.querySelector('#afVCat'); if (ta) V.catatan = ta.value;
    if (String(V.catatan).trim().length < 3) { roti('Tulis catatan kunjungan dulu.'); return; }
    V.sibuk = true; gambarUlang();
    panggil({ aksi: 'vendor', vendor: V.vendor, catatan: V.catatan, foto: V.foto, cid: V.cid }, 90000).then(function (h) {
      if (!VENDOR) return; VENDOR.sibuk = false;
      if (h && h.ok) { roti('Kunjungan ' + V.vendor + ' tersimpan.'); VENDOR.riwayat = h.riwayat || VENDOR.riwayat; if (h.jadwal && DATA) DATA.jadwal = h.jadwal; VENDOR.vendor = ''; VENDOR.catatan = ''; VENDOR.foto = []; VENDOR.cid = 'v' + Date.now().toString(36); simpanLokal(); }
      else roti((h && h.pesan) || 'Gagal menyimpan.');
      gambarUlang();
    }, function () { if (VENDOR) VENDOR.sibuk = false; roti('Tidak tersambung. Coba simpan lagi (data tidak dobel).'); gambarUlang(); });
  }
  function lihatFoto(fid) {
    panggil({ aksi: 'vendorFoto', foto: fid }, 45000).then(function (h) { if (VENDOR && h && h.ok) { simpanTeks(); VENDOR.lihat[fid] = 'data:' + h.mime + ';base64,' + h.b64; gambarUlang(); } else roti((h && h.pesan) || 'Foto belum bisa dibuka.'); }, function () { roti('Tidak tersambung.'); });
  }

  /* ---------- 4. Evaluasi ---------- */
  function htmlEva(d) {
    var j = SUB.eva, E = (d.evaluasi || {})[j], per = j === 'bulanan' ? 'bulan ini' : '7 hari';
    var h = W.tab([{ t: '7 hari terakhir', attr: 'data-af="eva:mingguan"' }, { t: 'Bulan ini', attr: 'data-af="eva:bulanan"' }], j === 'bulanan' ? 1 : 0) + '<div class="w3-kubus"><div>';
    if (!E) return h + W.kosong({ gambar: 'grafik', judul: mtb() ? 'Belum ada data' : 'Evaluasi belum tersedia', ket: mtb() ? 'Belum ada DO di Rekap DO untuk periode ini.' : '' }) + '</div></div>';
    var P = E.perPenyebab || {}, tot = (P.driver || 0) + (P.mekanik || 0) + (P.jalan || 0), PN = E.p2hNilai;
    h += '<div class="afRk">' + ubin(angka(Math.round(E.ton)), E.tonEstimasi ? 'Ton (estimasi)' : 'Tonase') + ubin(angka(E.persenEfektif) + '%', 'Unit efektif') + ubin(E.p2hPersen == null ? '–' : angka(E.p2hPersen) + '%', 'Kepatuhan P2H', E.p2hPersen == null ? 'belum ada data' : '') + ubin(angka(E.bdTiket), 'Tiket BD') + ubin(E.bdRataJam != null ? angka(E.bdRataJam) + ' j' : '–', 'Rata perbaikan') + '</div>';
    h += kartuSebab(E.sebab, false) || h2('Unit tidak efektif per penyebab', tot + ' unit-hari') + kotak('', [['driver', 'Driver', ''], ['mekanik', 'Mekanik', '#d8393a'], ['jalan', 'Jalan', '#e8a224']].map(function (p) { var n = P[p[0]] || 0; return W.meter({ persen: tot ? Math.round(n / tot * 100) : 0, kiri: p[1], kanan: String(n), warna: p[2] }); }).join(''));
    function daftar(jd, L, f, k) { return L && L.length ? h2(jd, k) + kotak('', L.map(f).join(''), 'afRapat') : ''; }
    h += daftar('Unit paling sering tidak efektif', E.topUnit, function (u) { return brs(esc(u.lambung) + chipPeny(u.penyebab), '', u.n + ' hari'); });
    h += daftar('Driver paling sering tidak muat', E.topDriver, function (u) { return brs(esc(u.nama), esc(u.lambung), u.n + 'x'); }, 'unit 0 rit, tanpa BD');
    if (E.mekanikTiket && E.mekanikTiket.length) { h += daftar('Mekanik paling banyak menangani BD', E.mekanikTiket, function (u) { return brs(esc(u.nama), 'rata-rata perbaikan ' + (u.rataJam != null ? esc(String(u.rataJam).replace('.', ',')) + ' jam' : '–') + (u.terbuka ? ', ' + u.terbuka + ' masih dikerjakan' : '') + '<br>unit: ' + esc((u.unit || []).join(', ')) + (u.nUnit > 6 ? ' …' : ''), u.tiket, 'tiket BD'); }, per); h += ket('Jumlah tiket BD = beban kerja, bukan nilai baik atau buruk. Kinerja lihat rata-rata lama perbaikan (makin kecil makin cepat).'); }
    else h += daftar('Mekanik / BD terbanyak', E.topMekanik, function (u) { return brs(esc(u.nama), esc((u.unit || []).join(', ')), u.n + 'x'); });
    if (E.unitBd && E.unitBd.length) h += daftar('Unit paling sering BD', E.unitBd, function (u) { return brs(esc(u.lambung), 'total ' + u.jam + ' jam perbaikan' + (u.terbuka ? ', ' + u.terbuka + ' belum selesai' : ''), u.tiket, 'tiket'); }); /* revisi3 */
    if (PN) { /* revisi2: penilaian P2H driver & mekanik */
      h += h2('Penilaian P2H', 'target ' + PN.target + '%') + kotak('', W.meter({ persen: PN.driver.persen, kiri: 'Driver P2H sebelum jalan', kanan: PN.driver.persen + '%', tanda: PN.target, warna: PN.driver.persen >= PN.target ? '#17a06a' : '#d8393a' })
        + W.meter({ persen: PN.mekanik.persen || 0, kiri: 'Temuan ditindak ≤ ' + PN.tindakJam + ' jam', kanan: PN.mekanik.persen == null ? '–' : PN.mekanik.persen + '%' }) + ket('Garis tegak = target. Hari unit jalan yang ada P2H (24 jam).')
        + brs('Temuan kritis', 'rem / ban / kemudi, unit tetap jalan tanpa tiket', String(PN.mekanik.kritis), W.lencana(PN.mekanik.kritis ? 'perlu tindakan' : 'aman', PN.mekanik.kritis ? 'merah' : 'hijau')));
      h += daftar('Driver paling sering jalan tanpa P2H', (PN.driver.terendah || []).filter(function (u) { return u.jalan > u.p2h; }), function (u) { return brs(esc(u.nama), esc(u.lambung) + ', jalan ' + u.jalan + ' hari, P2H ' + u.p2h + ' hari', (u.jalan - u.p2h) + 'x', 'tanpa P2H'); }, per);
      if (PN.driver.tanpaP2h != null) h += ket('Dihitung per hari unit jalan: sudah P2H kalau ada P2H GASPOL unit itu atau driver-nya di hari itu / hari sebelumnya (≤ 24 jam sebelum muat). Total ' + PN.driver.tanpaP2h + ' hari jalan tanpa P2H.'); /* revisi3 */
      h += daftar('Temuan P2H yang belum ditindak mekanik', PN.mekanik.belum, function (u) { var um = DATA && DATA.hari ? Math.max(0, Math.round((Date.parse(DATA.hari + 'T00:00:00Z') - Date.parse(u.hari + 'T00:00:00Z')) / 864e5)) : null; return brs(esc(u.lambung) + (u.kritis ? W.lencana('kritis', 'merah') : ''), esc(u.item) + '<br>dicatat ' + esc(u.hari.slice(8, 10) + '/' + u.hari.slice(5, 7)) + ' ' + esc(String(u.jam).replace(':', '.')) + (u.kritis ? ', unit tetap jalan' : ''), um == null ? '' : um === 0 ? 'hari ini' : um + ' hari', um ? 'belum ditindak' : ''); });
      h += ket(esc(PN.aturan)); }
    var A = E.acc || {}, Ab = E.absen, V = E.vendor, J = E.jadwal;
    h += h2('Lain-lain') + kotak('', brs('Kasbon / lembur / izin di-ACC', '', angka(A.kasbon) + ' / ' + angka(A.lembur) + ' / ' + angka(A.izin)) + brs('Diputus Bapak sendiri', '', angka(A.olehFanza)) + brs('Absensi staf', 'rata hadir / telat', Ab ? angka(Ab.rataHadir) + ' / ' + angka(Ab.telat) : '–')
      + (mtb() ? '' : brs('Kunjungan vendor', V && V.n ? esc(Object.keys(V.perVendor || {}).join(', ')) : '', V ? String(V.n) : '–')) + brs('Jadwal centang selesai', '', J ? J.selesai + '/' + J.total + ' (' + J.persen + '%)' : '–'), 'afRapat');
    if (d.catatanSumber && d.catatanSumber.length) h += ket(d.catatanSumber.map(esc).join('<br>'));
    return h + '</div></div>';
  }

  /* ---------- 5. Laporan direksi ---------- */
  function htmlLap(d) {
    var L = d.laporan || {}, h = '';
    [['harian', 'Harian', true], ['mingguan', 'Mingguan', L.mingguanAda], ['bulanan', 'Bulanan', L.bulananAda]].forEach(function (x) {
      var o = L[x[0]]; if (!o) return;
      h += '<div class="w3-kotak" data-w3u><div style="display:flex;gap:10px;align-items:center"><span class="tx"><b style="font-size:18px">Laporan ' + x[1] + '</b><small>' + esc(o.periode) + '</small></span>' + W.lencana(x[2] ? 'siap dibagikan' : 'masih berjalan', x[2] ? 'hijau' : 'abu') + '</div><p style="margin-top:10px;font-size:15px;line-height:1.5">' + esc(o.kesimpulan) + '</p><div class="afKpi">' + (o.kpi || []).map(function (k) { return '<div class="' + esc(k.status) + '"><small>' + esc(k.label) + '</small><b>' + angka(k.nilai) + (k.satuan === '%' ? '%' : '') + '</b>' + (k.arah === 'naik' || k.arah === 'turun' ? '<em>' + k.arah + '</em>' : '') + '</div>'; }).join('') + '</div>'
        + '<button type="button" class="' + (x[2] ? 'w3-utama' : 'w3-kedua') + ' afBesar" data-af="lap:' + x[0] + '">' + (x[2] ? 'Buat gambar dan bagikan ke WA' : 'Lihat (periode belum selesai)') + '</button></div>';
    });
    return (h ? '<div class="afKisi">' + h + '</div>' : W.kosong({ gambar: 'dokumen', judul: 'Laporan belum tersedia' })) + ket('Gambar + teks WA singkat. Bapak bisa tambah catatan sebelum bagikan, tidak dikirim otomatis.');
  }
  function bukaLap(j) {
    var o = DATA && DATA.laporan && DATA.laporan[j]; if (!o) return;
    if (!window.WHL_LAPORAN_DIREKSI || !window.WHL_LAPORAN_DIREKSI.buka) { roti('Kartu laporan belum ada di versi app ini.'); return; }
    var x = JSON.parse(JSON.stringify(o)); if (!x.nama) x.nama = 'Fanza'; window.WHL_LAPORAN_DIREKSI.buka(x);
  }
  function salin(t) {
    var jadi = function () { roti('Poin briefing disalin.'); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(jadi, cad); return; } } catch (e) { /* */ }
    cad();
    function cad() { try { var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); jadi(); } catch (e2) { roti('Tidak bisa menyalin.'); } }
  }

  /* ---------- revisi2: EKSPOR GAMBAR per tab (canvas sendiri, huruf besar, gaya laporan) ---------- */
  function modelTab() {
    var d = DATA || {}, M = { judul: '', sub: (d.label || '') + ' · data jam ' + String(d.jamServer || '').replace(':', '.'), blok: [] };
    var nmJ = { kasbon: 'Kasbon', lembur: 'Lembur', izin: 'Izin', tukar: 'Tukar poin', ujgantung: 'Izin uang jalan' };
    if (TAB === 'acc') { M.judul = 'Antrean ACC'; var A = d.acc || []; M.blok.push({ t: 'kpi', item: [['Menunggu', A.length], ['> 2 jam', A.filter(function (a) { return (a.menitTunggu || 0) >= 120; }).length]] });
      M.blok.push({ t: 'daftar', j: A.length ? 'Daftar (paling lama di atas)' : 'Semua ACC beres', baris: A.map(function (a) { return [nmJ[a.jenis] + ' · ' + a.nama, a.lama, (a.menitTunggu || 0) >= 120 ? 'merah' : '', a.ringkas]; }) }); }
    else if (TAB === 'brf') { var B = d.briefing || {}, sore = SUB.brf === 'sore'; M.judul = sore ? 'Briefing Sore' : 'Briefing Pagi'; var U = d.unit || {};
      M.blok.push({ t: 'kpi', item: [['Ready', U.rfu], ['BD', U.perbaikan], ['Standby', U.standby]] }); M.blok.push({ t: 'poin', j: 'Poin briefing', item: (sore ? B.sore : B.pagi) || [] }); }
    else if (TAB === 'jdw') { var J = d.jadwal || {}; M.judul = 'Jadwal Hari Ini'; M.blok.push({ t: 'kpi', item: [['Selesai', (J.selesai || 0) + '/' + (J.total || 0)], ['Kelewat', J.kelewat || 0]] });
      M.blok.push({ t: 'daftar', j: 'Checklist', baris: (J.item || []).map(function (it) { return [(it.selesai ? '✓ ' : '☐ ') + it.teks, it.bagian, it.selesai ? 'hijau' : it.kelewat ? 'kuning' : '', it.dariTgl ? 'dari ' + it.dariTgl : '']; }) }); }
    else if (TAB === 'eva') { var E = (d.evaluasi || {})[SUB.eva] || {}, P = E.perPenyebab || {}, PN = E.p2hNilai; M.judul = 'Evaluasi ' + (SUB.eva === 'bulanan' ? 'Bulan Ini' : '7 Hari'); M.sub = (E.label || '') + ' · ' + M.sub;
      M.blok.push({ t: 'kpi', item: [['Ritase', E.rit], [E.tonEstimasi ? 'Ton (estimasi)' : 'Tonase', E.ton == null && mtb() ? null : Math.round(E.ton || 0)], ['Unit efektif', E.persenEfektif == null && mtb() ? null : (E.persenEfektif || 0) + '%'], ['P2H', E.p2hPersen == null && mtb() ? null : (E.p2hPersen || 0) + '%']] });
      M.blok.push({ t: 'daftar', j: 'Tidak efektif per penyebab (unit-hari)', baris: [['Driver', P.driver || 0, ''], ['Mekanik', P.mekanik || 0, 'merah'], ['Jalan', P.jalan || 0, 'kuning']] });
      if (E.topUnit && E.topUnit.length) M.blok.push({ t: 'daftar', j: 'Unit paling sering tidak efektif', baris: E.topUnit.map(function (u) { return [u.lambung + ' · ' + u.penyebab, u.n + ' hari', '']; }) });
      if (PN) M.blok.push({ t: 'daftar', j: 'Penilaian P2H', baris: [['Hari unit jalan dengan P2H', PN.driver.persen + '%', PN.driver.persen >= PN.target ? 'hijau' : 'merah'], ['Temuan P2H ditindak mekanik', PN.mekanik.persen == null ? '–' : PN.mekanik.persen + '%', ''], ['Temuan kritis unit tetap jalan', PN.mekanik.kritis, PN.mekanik.kritis ? 'merah' : 'hijau']] }); }
    else if (TAB === 'lap') { M.judul = 'Laporan'; var L = (d.laporan || {}).harian || {}; M.blok.push({ t: 'poin', j: L.periode || '', item: [L.kesimpulan || ''].concat(L.perhatian || []) }); }
    if (TAB === 'brf' || TAB === 'tdk') { var T = d.tidakEfektif || {}, pil = SUB.peny || '';
      M.blok.push({ t: 'daftar', j: 'Unit tidak efektif ' + (T.label || '') + ' · ' + (T.efektif || 0) + '/' + (T.total || 0) + ' efektif', baris: (T.daftar || []).filter(function (x) { return !pil || x.penyebab === pil; }).map(function (x) { return [x.lambung + ' · ' + x.penyebab + (x.driver ? ' · ' + x.driver : ''), x.rit + ' rit', x.penyebab === 'mekanik' ? 'merah' : x.penyebab === 'jalan' ? 'kuning' : '', x.alasan]; }) });
      if (T.patokan) M.blok.push({ t: 'catat', item: ['Target: ' + T.patokan + '. Rit dari ' + (T.sumberRit || 'DO admin') + '. ' + (T.menungguDo && T.menungguDo.length ? T.menungguDo.length + ' unit menunggu DO admin (tidak dinilai). ' : '') + (T.tidakDihitung && T.tidakDihitung.length ? T.tidakDihitung.length + ' unit standby/off tidak dihitung.' : '') + (T.ritEstimasi ? ' Tonase estimasi untuk ' + T.ritEstimasi + ' rit tanpa tonase DO.' : '')] }); }
    return M;
  }
  function lukisTab(M) {
    var W = 1080, P = 56, cv = document.createElement('canvas'), c = cv.getContext('2d'), FN = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    var WR = { merah: '#dc2c2c', kuning: '#d97706', hijau: '#15a34a' };
    function f(px, b) { c.font = (b ? '700 ' : '400 ') + px + 'px ' + FN; }
    function bungkus(t, px, b, lebar) { f(px, b); var k = String(t == null ? '' : t).split(/\s+/), L = [], s = ''; k.forEach(function (w) { var u = s ? s + ' ' + w : w; if (c.measureText(u).width > lebar && s) { L.push(s); s = w; } else s = u; }); if (s) L.push(s); return L.length ? L : ['']; }
    function jalan(gambar) {
      var y = 0; if (gambar) { c.fillStyle = '#eef3f9'; c.fillRect(0, 0, W, cv.height); c.fillStyle = '#0b2f63'; c.fillRect(0, 0, W, 190); }
      if (gambar) { c.fillStyle = '#fff'; f(56, 1); c.fillText(M.judul, P, 92); f(28); c.fillStyle = '#c9d8f0'; c.fillText(M.sub, P, 140, W - 2 * P); }
      y = 230;
      M.blok.forEach(function (b) {
        if (b.t === 'kpi') { var n = b.item.length, g = 16, w = (W - 2 * P - g * (n - 1)) / n;
          b.item.forEach(function (it, i) { var x = P + i * (w + g); if (gambar) { c.fillStyle = '#fff'; c.fillRect(x, y, w, 150); c.fillStyle = '#5b6b82'; f(28, 1); c.fillText(String(it[0]), x + 20, y + 46, w - 30); c.fillStyle = '#0f1b2d'; f(60, 1); c.fillText(it[1] == null ? '–' : String(typeof it[1] === 'number' ? it[1].toLocaleString('id-ID') : it[1]), x + 20, y + 120, w - 30); } });
          y += 180; return; }
        if (b.j) { if (gambar) { c.fillStyle = '#0b2f63'; f(36, 1); c.fillText(b.j, P, y + 36, W - 2 * P); } y += 60; }
        if (b.t === 'poin' || b.t === 'catat') { (b.item || []).forEach(function (t, i) { var px = b.t === 'catat' ? 26 : 32, L = bungkus((b.t === 'poin' ? (i + 1) + '. ' : '') + t, px, false, W - 2 * P - 20);
          if (gambar) { c.fillStyle = b.t === 'catat' ? '#5b6b82' : '#0f1b2d'; L.forEach(function (s, j) { f(px); c.fillText(s, P + 10, y + px + j * (px + 12)); }); } y += L.length * (px + 12) + 14; }); y += 10; return; }
        if (b.t === 'daftar') { (b.baris || []).slice(0, 40).forEach(function (r) { var L = bungkus(r[0], 32, true, W - 2 * P - 260), L2 = r[3] ? bungkus(r[3], 26, false, W - 2 * P - 40) : [], h = L.length * 42 + L2.length * 34 + 28;
          if (gambar) { c.fillStyle = '#fff'; c.fillRect(P, y, W - 2 * P, h - 8); if (r[2]) { c.fillStyle = WR[r[2]] || '#7a8aa3'; c.fillRect(P, y, 10, h - 8); }
            c.fillStyle = '#0f1b2d'; L.forEach(function (s, j) { f(32, 1); c.fillText(s, P + 28, y + 44 + j * 42); }); c.fillStyle = WR[r[2]] || '#0f1b2d'; f(32, 1); c.textAlign = 'right'; c.fillText(String(r[1] == null ? '' : r[1]), W - P - 20, y + 44); c.textAlign = 'left';
            c.fillStyle = '#5b6b82'; L2.forEach(function (s, j) { f(26); c.fillText(s, P + 28, y + 44 + L.length * 42 + j * 34 - 6); }); }
          y += h; }); y += 16; }
      });
      if (gambar) { c.fillStyle = '#7a8aa3'; f(24); c.fillText('Asisten Saya · Fanza · App WHL', P, y + 40); }
      return y + 80;
    }
    cv.width = W; cv.height = 400; var H = jalan(false); cv.height = Math.max(600, Math.min(H, 14000)); jalan(true); return cv;
  }
  function eksporGambar() {
    var M = modelTab(), cv; try { cv = lukisTab(M); } catch (e) { roti('Gambar gagal dibuat.'); return; }
    var nama = 'Asisten-' + M.judul.replace(/[^A-Za-z0-9]+/g, '-') + '-' + String((DATA && DATA.hari) || '') + '.png';
    cv.toBlob(function (bl) {
      if (!bl) { roti('Gambar gagal dibuat.'); return; }
      var file = null; try { file = new File([bl], nama, { type: 'image/png' }); } catch (e) { file = null; }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: M.judul }).catch(function () { /* dibatalkan */ }); return; }
      var fr = new FileReader(); fr.onload = function () { var b64 = String(fr.result).split(',')[1];
        if (window.WHL_BERKAS && window.WHL_BERKAS.buka) { window.WHL_BERKAS.buka(nama, b64, 'image/png').then(function () { roti('Gambar disimpan.'); }, function () { roti('Gambar gagal disimpan.'); }); return; }
        var a = document.createElement('a'); a.href = fr.result; a.download = nama; document.body.appendChild(a); a.click(); a.remove(); roti('Gambar diunduh.'); };
      fr.readAsDataURL(bl);
    }, 'image/png');
  }
  window.__afModelTab = modelTab; window.__afLukisTab = lukisTab;

  /* ---------- revisi3: BAGIKAN BRIEFING KE WA (gambar + teks rapi) ---------- */
  var EMO_BRF = [[/^PR besok/i, '📌'], [/^Unit hari ini/i, '🚛'], [/^Kemarin/i, '📊'], [/^Tidak efektif/i, '⚠️'], [/^Ready tapi/i, '🅿️'], [/^Target/i, '🎯'], [/^Fokus BD/i, '🔧'], [/^Fokus/i, '📌'],
    [/KUNJUNGAN VENDOR|SAFETY TALK|JUMAT BERSIH|^Senin|^Selasa|^Sabtu|rekap/i, '🏭'], [/Kimper|SIMPER|MCU/i, '🪪'], [/^Safety/i, '🦺'], [/^ACC/i, '✍️'], [/^Hasil hari ini/i, '📊'], [/^Mekanik/i, '🔧'], [/^Jalan/i, '🛣️'], [/^Driver/i, '👷'], [/^Catatan kendala/i, '📝'], [/^PR besok/i, '📌']];
  function emoBrf(s) { for (var i = 0; i < EMO_BRF.length; i++) if (EMO_BRF[i][0].test(s)) return EMO_BRF[i][1]; return '▪️'; }
  function tebalWa(s) { return String(s).replace(/\d+(?:[.,]\d+)?(?:\/\d+)?\s?(?:%|rit|unit|ton|jam)(?![A-Za-z])|\d+\/\d+/g, function (m) { return '*' + m + '*'; }); } /* angka penting (%, rit, unit, ton, jam, x/y) ditebalkan, tanggal tidak */
  function teksWaBrf() {
    var d = DATA || {}, B = d.briefing || {}, sore = SUB.brf === 'sore', L = (sore ? B.sore : B.pagi) || [], G = '━━━━━━━━━━━━';
    return '*' + (sore ? '🌇 BRIEFING SORE' : '☀️ BRIEFING PAGI') + '*\n' + (d.label || '') + '\n' + G + '\n\n' + L.map(function (x) { return emoBrf(x) + ' ' + tebalWa(x); }).join('\n\n')
      + '\n\n' + G + '\n— Fanza Dwiyan Prasetya, Manager Operation';
  }
  function bagiBrf() {
    var tks = teksWaBrf(), lama = TAB; TAB = 'brf'; var cv; try { cv = lukisTab(modelTab()); } catch (e) { cv = null; } TAB = lama;
    var nama = 'Briefing-' + (SUB.brf === 'sore' ? 'Sore' : 'Pagi') + '-' + String((DATA && DATA.hari) || '') + '.png';
    function cadangan(bl) {
      salin(tks);
      var buka = function () { try { window.open('https:' + '/' + '/wa.me/?text=' + encodeURIComponent(tks), '_blank'); } catch (e) { /* */ } };
      if (!bl) { buka(); return; }
      var fr = new FileReader(); fr.onload = function () { var b64 = String(fr.result).split(',')[1];
        var lanjut = function () { roti('Gambar disimpan & teks disalin. Lampirkan gambar di WA.'); setTimeout(buka, 700); };
        if (window.WHL_BERKAS && window.WHL_BERKAS.buka) window.WHL_BERKAS.buka(nama, b64, 'image/png').then(lanjut, lanjut);
        else { var a = document.createElement('a'); a.href = fr.result; a.download = nama; document.body.appendChild(a); a.click(); a.remove(); lanjut(); } };
      fr.readAsDataURL(bl);
    }
    if (!cv) { cadangan(null); return; }
    cv.toBlob(function (bl) {
      var file = null; try { file = bl ? new File([bl], nama, { type: 'image/png' }) : null; } catch (e) { file = null; }
      if (file && navigator.canShare && navigator.canShare({ files: [file], text: tks })) { navigator.share({ files: [file], text: tks, title: 'Briefing' }).then(function () { salin(tks); }, function (e) { if (!e || e.name !== 'AbortError') cadangan(bl); }); return; }
      cadangan(bl);
    }, 'image/png');
  }
  window.__afTeksWaBrf = teksWaBrf;

  /* ---------- klik ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-af]'); if (!b || !lapisEl || !lapisEl.contains(b)) return;
    var n = b.getAttribute('data-af'), p = n.split(':'), a = p[0], v = p.slice(1).join(':');
    if (a === 'tutup') { kembali(); return; }
    if (a === 'segar') { muat(true); muatAcc(false); gambarUlang(); return; }
    if (a === 'gambar') { getar(); eksporGambar(); return; } /* revisi2 */
    if (a === 'tab') { var dr = TABS.indexOf(v) < TABS.indexOf(TAB) ? -1 : 1; getar(); W.pindahTab(lapisEl, function () { TAB = v; VENDOR = null; gambarUlang(); }, dr); if (v === 'acc' && Date.now() - ACC_T > 60000) muatAcc(false); return; }
    if (a === 'acc') { getar(); bukaAcc(p[1], p.slice(2).join(':')); return; }
    if (a === 'ya' || a === 'tolak') { if (SIBUK_ACC[v]) return; getar(); var Ux = ACC_UI[v] = ACC_UI[v] || {}; Ux.mode = a === 'ya' ? 'setuju' : 'tolak'; Ux.pesan = ''; gambarUlang(); if (a === 'tolak') setTimeout(function () { var ta = lapisEl && lapisEl.querySelector('[data-af-alasan="' + v.replace(/"/g, '') + '"]'); if (ta) ta.focus(); }, 60); return; } /* asisten-acc-langsung-20nov */
    if (a === 'batalAcc') { if (SIBUK_ACC[v]) return; delete ACC_UI[v]; gambarUlang(); return; }
    if (a === 'potong') { var kP = p.slice(2).join(':'); if (SIBUK_ACC[kP]) return; var Up = ACC_UI[kP] = ACC_UI[kP] || {}; Up.potong = p[1]; Up.pesan = ''; gambarUlang(); return; }
    if (a === 'kirimYa') { putusAcc(v, true); return; }
    if (a === 'kirimTolak') { var taT = lapisEl.querySelector('[data-af-alasan="' + v.replace(/"/g, '') + '"]'); if (taT && ACC_UI[v]) ACC_UI[v].alasan = taT.value; putusAcc(v, false); return; }
    if (a === 'brf') { if (SUB.brf !== v) W.pindahTab(lapisEl, function () { SUB.brf = v; gambarUlang(); }, v === 'pagi' ? -1 : 1); return; }
    if (a === 'peny') { SUB.peny = SUB.peny === v ? '' : v; gambarUlang(); return; }
    if (a === 'eva') { if (SUB.eva !== v) W.pindahTab(lapisEl, function () { SUB.eva = v; gambarUlang(); }, v === 'mingguan' ? -1 : 1); return; }
    if (a === 'lap') { getar(); bukaLap(v); return; }
    if (a === 'bagiBrf') { getar(); bagiBrf(); return; } /* revisi3 */
    if (a === 'salinBrf') { var B = DATA && DATA.briefing || {}, L = SUB.brf === 'sore' ? B.sore || [] : B.pagi || []; salin((SUB.brf === 'sore' ? 'Briefing sore ' : 'Briefing pagi ') + (DATA.label || '') + '\n' + L.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n')); return; }
    if (a === 'vendor') { ev.stopPropagation(); bukaVendor(v); return; }
    if (a === 'cek') { centang(v); return; }
    if (a === 'vpilih') { simpanTeks(); VENDOR.vendor = v; gambarUlang(); return; }
    if (a === 'vfoto') { simpanTeks(); var inp = lapisEl.querySelector(v === 'kamera' ? '#afVKam' : '#afVGal'); if (inp) inp.click(); return; }
    if (a === 'vhapus') { simpanTeks(); VENDOR.foto.splice(+v, 1); gambarUlang(); return; }
    if (a === 'vsimpan') { if (!VENDOR.sibuk) simpanVendor(); return; }
    if (a === 'vlihat') { lihatFoto(v); return; }
  }
  function simpanTeks() { var ta = lapisEl && lapisEl.querySelector('#afVCat'); if (ta && VENDOR) VENDOR.catatan = ta.value; }
  function ganti(ev) { var t = ev.target; if (t.id === 'afVKam' || t.id === 'afVGal') { simpanTeks(); tambahFoto(t.files); t.value = ''; } }
  function lupakan() { UJ = null; UJ_T = 0; UJ_GAGAL = false; ACC_AWAL = false; /* asisten-saya-mtb-25des */ MATI = false; DATA = null; DATA_T = 0; GALAT = ''; VENDOR = null; SIBUK_ACC = {}; ACC_UI = {}; HILANG = {}; ACC_T = 0; tutup(); try { localStorage.removeItem(KUNCI); } catch (e) { /* */ } }

  window.WHL_ASISTEN = { boleh: boleh, milik: milik, kartuHtml: kartuHtml, buka: buka, muat: muat, muatAcc: muatAcc, kembali: kembali, tutup: tutup, lupakan: lupakan,
    _uji: { data: function () { return DATA; }, atur: function (d) { DATA = d; DATA_T = Date.now(); gambarUlang(); }, tab: function (t) { TAB = t; gambarUlang(); }, sub: SUB } };
})();
