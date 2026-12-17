/* WHL App — KIMPER SEMENTARA (v3.81, kimper-sementara-app-1des, Vanesa 1 Des 2026; permintaan Pak Fanza).
 * Database = Google Sheet "KIMPER SEMENTARA PT.WHL" tab "DATA KIMPER SEMENTARA" (server DASHBOARD KimperSementara.gs).
 * Aturan (Pak Fanza): berlaku 14 hari sejak induksi (otomatis, tidak bisa diubah) · lewat = DIINFOKAN (merah + pengingat), tidak memblokir unit ·
 * tambah/ubah/perpanjang + lihat catatan (MCU/BNN) = admin Rike + pimpinan · pengawas/HSE lihat tanpa catatan · pemegang kimper lihat status sendiri.
 * Server: pusatKimperSementara [token, aksi, data]. Menu muncul kalau pusatPing memuat pusatKimperSementara DAN server menjawab cek (saklar KS_NYALA).
 * Data hanya di memori selama sesi; tidak disimpan di HP.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, W = window.WHL_3D, LAYAR = '', DALAM = 0, DARI = null, TINGKAT = { daftar: 0, saya: 0, rincian: 1, jpg: 1, form: 2, kop: 2, batal: 2 }; /* gaya-a-d2-karyawan-15des (Sekar): layar memakai WHL_3D; server, hak, aturan 14 hari, dan gambar JPG tidak berubah */
  var FN = 'pusatKimperSementara';
  var CTX = null, lapisEl = null, DATA = null, OPSI = null, galat = '', layar = 'daftar', pilih = '', yDaftar = 0, urutan = 0;
  var F = { cari: '', vendor: '', seg: 'aktif' }, FORM = null;
  var CEK = { token: '', h: null, jalan: false };
  var NB = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], NH = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  var TAHAP_LABEL = { 'BARU INDUKSI': 'Baru induksi', 'BELUM BNN': 'Belum BNN', 'TUNGGU MCU': 'Tunggu MCU', 'TUNGGU TTD PJO SLR': 'Tunggu TTD PJO SLR' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function aktif() { return !!(API && API.Pusat && API.Pusat.punya && API.Pusat.punya(FN)); }
  function tokenKini() { var S = sesi(); return (S && S.tokenPusat) || ''; }
  function panggil(aksi, data, ms) { return API.Pusat.panggil(FN, [tokenKini(), aksi, data || null], ms || 45000); }
  function getar() { if (R.getar) try { R.getar(); } catch (e) { /* */ } }
  function ymdOk(t) { return /^\d{4}-\d{2}-\d{2}$/.test(String(t || '')); }
  function utc(t) { return Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)); }
  function tambahHari(t, n) { var d = new Date(utc(t) + n * 86400000); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
  function tgl(t) { return ymdOk(t) ? (+t.slice(8, 10)) + ' ' + NB[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4) : '-'; }
  function tglHari(t) { return ymdOk(t) ? NH[new Date(utc(t)).getUTCDay()] + ' ' + tgl(t) : '-'; }
  function dmy(t) { return ymdOk(t) ? t.slice(8, 10) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4) : '-'; }
  function hariAturan() { return (DATA && DATA.hari) || (OPSI && OPSI.hari) || (CEK.h && CEK.h.hari) || 14; }
  function hariIni() { return (DATA && DATA.hariIni) || (OPSI && OPSI.hariIni) || (CEK.h && CEK.h.hariIni) || new Date().toISOString().slice(0, 10); }
  function tahapTeks(t) { return t ? (TAHAP_LABEL[t] || t) : 'Tahap belum diisi'; }
  function pilTeks(o) {
    if (o.status && o.status !== 'AKTIF') return o.status === 'KOP TERBIT' ? 'KOP terbit' : o.status === 'BATAL' ? 'Batal' : 'Diperpanjang';
    if (o.sisa == null) return 'Tgl belum ada';
    return o.sisa < 0 ? 'Lewat ' + (-o.sisa) + ' hari' : o.sisa === 0 ? 'Habis hari ini' : 'Sisa ' + o.sisa + ' hari';
  }
  function pilKelas(o) { return o.warna === 'lewat' ? 'm' : o.warna === 'segera' ? 'k' : o.warna === 'ok' ? 'h' : 'a'; }
  function pil(o) { return [pilTeks(o), { m: 'merah', k: '', h: 'hijau', a: 'abu' }[pilKelas(o)]]; }

  /* ---------- hak & ubin menu (cek latar 1x per sesi) ---------- */
  function cekLatar() {
    var t = tokenKini(); if (!t || CEK.jalan) return;
    /* app-lemot-2des (Bugi #6): jeda tanya ulang. Sudah dapat menu = tidak tanya lagi. Server menjawab TIDAK berhak = 45 menit, saklar mati = 10 menit,
       galat / sinyal = makin lama (1, 5, 15 menit). Dulu: tiap 2 menit untuk semua orang tanpa menu, dan tiap layar digambar kalau gagal. */
    var jeda = CEK.h && CEK.h.mode ? Infinity : CEK.h ? (CEK.h.nyala ? 2700000 : 600000) : [60000, 300000, 900000][Math.min(2, Math.max(0, (CEK.gagal || 1) - 1))];
    if (CEK.token === t && Date.now() - (CEK.waktu || 0) < jeda) return; /* kimper-sementara-cek-ulang-1des: belum dapat menu (saklar baru dinyalakan / server galat) -> tanya ulang tiap 2 menit, bukan sekali per sesi */
    CEK.jalan = true; if (CEK.token !== t) { CEK.gagal = 0; CEK.h = null; } CEK.token = t; CEK.waktu = Date.now();
    panggil('cek', null, 25000).then(function (h) { CEK.jalan = false; CEK.h = h && h.ok ? h : null; CEK.gagal = CEK.h ? 0 : (CEK.gagal || 0) + 1; if (CEK.h && CEK.h.mode && CTX && CTX.perbarui) CTX.perbarui(); },
      function () { CEK.jalan = false; CEK.h = null; CEK.gagal = (CEK.gagal || 0) + 1; /* token tetap: jeda galat berlaku */ });
  }
  function mode() { return (CEK.h && CEK.h.ok && CEK.h.nyala && CEK.h.mode) || ''; }
  function boleh(S, ctx) {
    if (ctx) CTX = ctx; pasangKlik();
    if (!S || !S.user || !aktif()) return false;
    if (CEK.token && CEK.token !== tokenKini()) { CEK = { token: '', h: null, jalan: false }; DATA = null; OPSI = null; }
    cekLatar();
    return !!mode();
  }
  function judulMenu() { return mode() === 'saya' ? 'Kimper saya' : 'Kimper sementara'; }
  function tanda() { var h = CEK.h || {}; if (mode() === 'saya') return h.saya && h.saya.warna !== 'ok' ? 1 : 0; return (h.lewat || 0) + (h.segera || 0); }
  function ubin() { return ['dokSaya', judulMenu(), 'kimperSementara', tanda(), 'kimperSementara']; }

  /* ---------- gaya ---------- */
  function gaya() {
    if (document.getElementById('ksGaya')) return;
    var st = document.createElement('style'); st.id = 'ksGaya';
    st.textContent = [
      '.ksLapis .ksnIsi{padding-bottom:40px}',
      '.ksUbin{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.ksUbin div{border-radius:14px;padding:9px 4px;text-align:center;background:var(--panel2);min-width:0}',
      '.ksUbin b{display:block;font-size:23px;font-weight:900;line-height:1.1;font-variant-numeric:tabular-nums}.ksUbin small{font-size:11px;font-weight:800;color:var(--redup)}',
      '.ksUbin .m{background:rgba(229,72,77,.13)}.ksUbin .m b{color:var(--tMerah,var(--merah))}.ksUbin .k{background:rgba(240,160,32,.16)}.ksUbin .k b{color:var(--tKuning,var(--kuning))}',
      '.ksUbin .h{background:rgba(22,163,74,.13)}.ksUbin .h b{color:var(--hijau)}.ksUbin .u{background:rgba(124,58,237,.12)}.ksUbin .u b{color:#7c3aed}',
      '.ksKet{font-size:12.5px;color:var(--redup);line-height:1.5;margin:9px 2px 0}',
      '.ksTbl{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px}.ksTbl button{min-height:50px;border-radius:15px;font-weight:900;font-size:15px}',
      '.ksB1{background:var(--utama);color:#fff;border:0}.ksB2{background:var(--panel);color:var(--utama);border:1.5px solid var(--garis)}.ksB2.h{color:var(--hijau)}.ksB2.m{color:var(--tMerah,var(--merah))}',
      '.ksCari{width:100%;box-sizing:border-box;font-size:16px;min-height:48px;padding:11px 14px;border-radius:14px;margin:0 0 9px}',
      '.ksChips{display:flex;gap:7px;overflow-x:auto;margin:0 0 9px;padding-bottom:2px;scrollbar-width:none}.ksChips::-webkit-scrollbar{display:none}',
      '.ksChip{flex:none;border:1.5px solid var(--garis);background:var(--panel);border-radius:999px;padding:7px 12px;font-weight:800;font-size:13px;color:var(--redup);min-height:38px}.ksChip.on{background:var(--utama);border-color:var(--utama);color:#fff}',
      '.ksSeg{display:flex;gap:4px;background:var(--panel2);border-radius:999px;padding:3px;margin-bottom:8px}.ksSeg button{flex:1;font-size:12.5px;font-weight:800;padding:8px 2px;border-radius:999px;color:var(--redup);min-height:40px;white-space:nowrap}.ksSeg button.on{background:var(--panel);color:var(--teks);box-shadow:var(--bayang)}',
      '.ksJml{font-size:12px;color:var(--redup);margin:2px 2px 8px;font-weight:700}',
      '.ksBr{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:10px 11px;margin-bottom:8px;color:var(--teks);min-width:0;box-shadow:var(--bayang)}',
      '.ksAv{flex:none;width:42px;height:42px;border-radius:13px;background:var(--tint,var(--panel2));display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;color:var(--utama)}',
      '.ksBr .tx{flex:1;min-width:0}.ksBr .tx b{display:block;font-size:14.5px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.ksBr .tx small{display:block;font-size:12px;color:var(--redup);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}',
      '.ksBar{height:6px;background:var(--track,var(--panel2));border-radius:9px;margin-top:6px;overflow:hidden}.ksBar i{display:block;height:100%;border-radius:9px}',
      '.ksPil{flex:none;font-size:11.5px;font-weight:900;padding:5px 8px;border-radius:999px;white-space:nowrap}',
      '.ksPil.m,.ksBesar.m{background:rgba(229,72,77,.13);color:var(--tMerah,var(--merah))}.ksPil.k,.ksBesar.k{background:rgba(240,160,32,.16);color:var(--tKuning,var(--kuning))}.ksPil.h,.ksBesar.h{background:rgba(22,163,74,.13);color:var(--hijau)}.ksPil.a,.ksBesar.a{background:var(--panel2);color:var(--redup)}',
      '.ksTag{display:inline-block;font-size:10.5px;font-weight:900;padding:1px 6px;border-radius:6px;background:rgba(124,58,237,.12);color:#7c3aed;margin-right:3px}',
      '.ksHero{text-align:center}.ksHero .ksAv{width:64px;height:64px;border-radius:20px;font-size:22px;margin:0 auto 8px}.ksHero h2{margin:0;font-size:19px;font-weight:900}.ksHero p{margin:3px 0 0;color:var(--redup);font-size:13px;font-weight:700}',
      '.ksBesar{border-radius:15px;padding:11px 12px;margin-top:12px;font-weight:900;font-size:16.5px;line-height:1.3}.ksBesar small{display:block;font-size:12.5px;font-weight:700;opacity:.9;margin-top:3px}',
      '.ksAlur{list-style:none;margin:0;padding:0}.ksAlur li{display:flex;gap:10px;align-items:flex-start;padding:6px 0;position:relative}',
      '.ksAlur li:not(:last-child):after{content:"";position:absolute;left:11px;top:30px;bottom:-4px;width:2px;background:var(--garis)}',
      '.ksAlur .d{width:24px;height:24px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;background:var(--panel2);color:var(--redup);border:2px solid var(--garis)}',
      '.ksAlur .ok .d{background:var(--hijau);border-color:var(--hijau);color:#fff}.ksAlur .now .d{background:var(--kuning);border-color:var(--kuning);color:#fff}.ksAlur .ms .d{background:var(--merah);border-color:var(--merah);color:#fff}',
      '.ksAlur b{font-size:14px;font-weight:900;display:block}.ksAlur span{font-size:12.5px;color:var(--redup)}',
      '.ksDl{display:grid;grid-template-columns:auto 1fr;gap:7px 12px;font-size:14px;margin:0}.ksDl dt{color:var(--redup);font-weight:700}.ksDl dd{margin:0;font-weight:800;text-align:right;overflow-wrap:anywhere}',
      '.ksH3{margin:0 0 9px;font-size:13.5px;color:var(--redup);font-weight:800}',
      '.ksRw{font-size:12px;color:var(--redup);line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow-y:auto}',
      '.ksInfo{background:var(--tint,var(--panel2));color:var(--utama);border-radius:14px;padding:10px 12px;font-size:12.5px;font-weight:700;line-height:1.45;margin:10px 0}',
      '.ksPeringat{border-radius:14px;padding:10px 12px;background:rgba(229,72,77,.11);color:var(--tMerah,var(--merah));font-weight:800;font-size:13px;margin-bottom:10px;line-height:1.45;border:1px solid rgba(229,72,77,.3)}',
      '.ksLab{font-size:13px;font-weight:800;color:var(--redup);margin:12px 0 5px;display:block}.ksLab em{color:var(--merah);font-style:normal}',
      '.ksIn{width:100%;box-sizing:border-box;font-size:16px;min-height:50px}.ksKap{text-transform:uppercase}textarea.ksIn{min-height:80px;resize:vertical;font-family:inherit}',
      '.ksDua{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ksOtom{font-size:12px;color:var(--hijau);font-weight:800;margin-top:4px}',
      '.ksTetap{min-height:50px;display:flex;align-items:center;padding:0 13px;border-radius:14px;background:var(--panel2);font-weight:900;font-size:16px}',
      '.ksOrg{display:flex;gap:10px;align-items:center;border:1.5px solid var(--utama);background:var(--tint,var(--panel2));border-radius:14px;padding:9px 11px}.ksOrg .ksAv{width:38px;height:38px;border-radius:12px;font-size:13px;background:var(--panel)}',
      '.ksOrg .tx{flex:1;min-width:0}.ksOrg b{display:block;font-weight:900;font-size:14.5px}.ksOrg small{display:block;color:var(--redup);font-size:12px}',
      '.ksPilih{display:flex;flex-direction:column;gap:6px;margin-top:6px}.ksPilih button{display:flex;gap:9px;align-items:center;text-align:left;background:var(--panel);border:1px solid var(--garis);border-radius:12px;padding:8px 10px;color:var(--teks);min-height:46px}',
      '.ksPilih button small{color:var(--redup);font-size:12px}.ksLink{background:none;border:0;color:var(--utama);font-weight:900;padding:6px 0;min-height:40px;font-size:13.5px}',
      '.ksGalat{color:var(--tMerah,var(--merah));font-weight:800;font-size:13.5px;margin-top:10px}',
      '.ksKosong{text-align:center;padding:22px 12px;color:var(--redup);font-size:13.5px;line-height:1.5}',
      '.ksMuat{display:flex;align-items:center;gap:10px;color:var(--redup);font-size:13px;padding:22px 6px}.ksMuat i{width:18px;height:18px;border-radius:50%;border:3px solid var(--garis);border-top-color:var(--utama);animation:ksPutar 1s linear infinite;flex:none}@keyframes ksPutar{to{transform:rotate(360deg)}}',
      '@media (min-width:900px){.ksLapis .ksnIsi{max-width:1180px}.ksDuaKol{display:grid;grid-template-columns:420px 1fr;gap:16px;align-items:start}}',
      /* gaya-a-d2-karyawan-15des */ '.ksLapis.w3-layar{--panel:var(--w3-kr);--panel2:var(--w3-bg);--teks:var(--w3-tk);--redup:var(--w3-rd);--samar:var(--w3-rd);--garis:var(--w3-gr);--utama:var(--w3-tt);--bg:var(--w3-bg);--bayang:var(--w3-timbul)}.ksLapis.w3-layar .isian{border:1.5px solid var(--w3-tp);border-radius:16px;background:var(--w3-kr);color:var(--w3-tk);min-height:52px;padding:12px 15px;font-size:16px;font-weight:600;font-family:inherit;box-shadow:0 2px 3px rgba(10,30,70,.1) inset;box-sizing:border-box;max-width:100%}.ksLapis.w3-layar .isian:focus{outline:3px solid var(--w3-tt);outline-offset:1px}.ksLapis.w3-layar .tUtama{display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;padding:8px 16px;border-radius:18px;font-weight:800;font-size:15.5px;text-align:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.ksLapis.w3-layar .tUtama:active{transform:translateY(3px)}.ksLapis.w3-layar .tUtama:disabled{opacity:.6}.ksLapis.w3-layar .tKecil{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 14px;border-radius:14px;font-weight:800;font-size:13.5px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.ksLapis.w3-layar .tKecil:active{transform:translateY(2px)}.ksLapis.w3-layar .kartu{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:16px 18px;margin:0 0 14px;display:block}.ksLapis.w3-layar{--tint:var(--w3-bg);--track:var(--w3-gr)}.ksLapis.w3-layar .segar .w3-ik{width:22px;height:22px}\n.ksLapis.w3-layar .ksCariB{position:relative;margin:0 0 12px}.ksLapis.w3-layar .ksCariB>.w3-ik{position:absolute;left:15px;top:15px;color:var(--w3-rd);pointer-events:none}.ksLapis.w3-layar .ksCariB .ksCari{width:100%;min-height:52px;padding-left:46px;border-radius:18px;margin:0}\n.ksLapis.w3-layar .ksKet,.ksLapis.w3-layar .ksJml{font-size:13px;color:var(--w3-rd)}.ksLapis.w3-layar .ksJml{margin:2px 4px 10px;font-weight:600}.ksLapis.w3-layar .ksH3{font-size:16px;font-weight:800;color:var(--w3-tk);margin-bottom:12px}\n.ksBr{position:relative}.ksBr .w3-kartu{margin:0}.ksBr .w3-foto{width:50px;height:50px;font-size:20px}.ksBr.on .w3-kartu{box-shadow:0 0 0 3px var(--w3-u1),var(--w3-timbul)}.ksBr .w3-meter{margin-top:11px}.ksBr .ksKr{display:block;margin-top:10px;font-size:13px;font-weight:600;color:var(--w3-rd)}.ksBr .ksKr em{font-style:normal;font-weight:800;color:var(--w3-tk)}.ksLapis.w3-layar .ksBr{display:block;padding:0;margin:0;background:none;border:0;border-radius:0;box-shadow:none}\n.ksSisa{display:flex;align-items:center;gap:16px}.ksSisa .tx{flex:1;min-width:0}.ksSisa .tx b{display:block;font-size:17.5px;font-weight:800;line-height:1.3;letter-spacing:-.2px}.ksSisa .tx small{display:block;margin-top:6px;font-size:13px;line-height:1.5;color:var(--w3-rd)}.ksSisa.k .w3-cincin .isi{stroke:#e8a224}.ksSisa.m .w3-cincin .isi{stroke:#d23c3c}.ksSisa .w3-cincin{width:104px;height:104px}.ksSisa .w3-cincin>b{padding-top:25px;font-size:30px}@media (max-width:340px){.ksSisa{gap:12px}.ksSisa .w3-cincin{width:86px;height:86px}.ksSisa .w3-cincin>b{padding-top:19px;font-size:25px}.ksSisa .w3-cincin>span{font-size:11px}}\n.ksLapis.w3-layar .ksAlur li{gap:14px;padding:8px 0}.ksLapis.w3-layar .ksAlur li:not(:last-child):after{left:14px;top:38px;bottom:-8px;width:3px;border-radius:3px;background:var(--w3-gr)}.ksLapis.w3-layar .ksAlur li.ok:not(:last-child):after{background:#25b866}.ksLapis.w3-layar .ksAlur .d{width:31px;height:31px;border:0;font-size:13.5px;font-weight:800;background:var(--w3-gr);color:var(--w3-rd);box-shadow:0 1px 2px rgba(0,0,0,.2) inset}.ksLapis.w3-layar .ksAlur .d .w3-ik{width:18px;height:18px;stroke-width:3.2}.ksLapis.w3-layar .ksAlur .ok .d{background:linear-gradient(180deg,#25b866,#0c8a43);box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 3px 5px rgba(12,138,67,.45)}.ksLapis.w3-layar .ksAlur .now .d{color:#3a2600;background:linear-gradient(180deg,#ffd76b,#f0a21d);box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 0 0 5px rgba(240,162,29,.25)}.ksLapis.w3-layar .ksAlur .ms .d{background:linear-gradient(180deg,#e25555,#b01c1c);box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 3px 5px rgba(150,20,20,.45)}.ksLapis.w3-layar .ksAlur b{font-size:15px;font-weight:700}.ksLapis.w3-layar .ksAlur span{font-size:13px}.ksLapis.w3-layar .ksAlur li:not(.ok):not(.now):not(.ms) b{color:var(--w3-rd)}\n.ksLapis.w3-layar .ksDl{font-size:14.5px;gap:0}.ksLapis.w3-layar .ksDl dt,.ksLapis.w3-layar .ksDl dd{padding:10px 0;border-top:1px solid var(--w3-gr)}.ksLapis.w3-layar .ksDl dt{font-weight:500;padding-right:14px}.ksLapis.w3-layar .ksDl dd{font-weight:700}.ksLapis.w3-layar .ksDl dt:first-of-type,.ksLapis.w3-layar .ksDl dd:first-of-type{border-top:0;padding-top:0}.ksLapis.w3-layar .ksRw{font-size:13px}\n.ksLapis.w3-layar .ksInfo{border-radius:20px;padding:14px 16px;margin:0 0 14px;font-size:13.5px;font-weight:500;background:#dfeaff;color:#12305f}html[data-site="MTB"] .ksLapis.w3-layar .ksInfo{background:#ffe6e2;color:#5f1512}.ksLapis.w3-layar .kartu .ksInfo{margin:16px 0 0}.ksLapis.w3-layar .ksInfo .ksLink{color:inherit;text-decoration:underline}.ksLapis.w3-layar .ksLink{font-weight:700;color:var(--w3-tt);min-height:44px}\n.ksLapis.w3-layar .ksLab{font-size:14px;font-weight:700;color:var(--w3-tk);margin:18px 2px 7px}.ksLapis.w3-layar .ksLab em{color:#c9302c}.ksLapis.w3-layar .ksIn{min-height:54px}.ksLapis.w3-layar textarea.ksIn{min-height:96px}.ksLapis.w3-layar .ksTetap{min-height:54px;border-radius:16px;background:var(--w3-bg);box-shadow:0 2px 4px rgba(10,30,70,.14) inset;font-weight:800}.ksLapis.w3-layar .ksOtom{font-size:12.5px;font-weight:700;color:#0b7038}html[data-tema="gelap"] .ksLapis.w3-layar .ksOtom{color:#6fe0a4}\n.ksLapis.w3-layar .ksOrg{border:0;border-radius:20px;padding:13px 15px;background:var(--w3-bg);box-shadow:0 0 0 2.5px var(--w3-u1) inset}.ksLapis.w3-layar .ksOrg b{font-size:15.5px;font-weight:800}.ksLapis.w3-layar .ksOrg small{font-size:13px}.ksLapis.w3-layar .ksPilih{gap:10px;margin-top:10px}.ksLapis.w3-layar .ksPilih button{border:0;border-radius:18px;padding:10px 13px;min-height:58px;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.ksLapis.w3-layar .ksPilih .w3-foto{width:40px;height:40px;font-size:16px}.ksLapis.w3-layar .ksPilih button small{font-size:12.5px}\n.ksLapis.w3-layar .ksGalat{border-radius:16px;padding:12px 15px;margin-top:16px;background:#ffdede;color:#7c1010;font-weight:700}\n.ksLapis.w3-layar .ksTbl{gap:12px;margin:0 0 14px}.ksLapis.w3-layar .ksTbl button,.ksLapis.w3-layar .ksLebarB{display:flex;align-items:center;justify-content:center;gap:8px;min-height:56px;border:0;border-radius:18px;font-size:15px;font-weight:800;text-align:center}.ksLapis.w3-layar .ksLebarB{width:100%}.ksLapis.w3-layar .ksB1{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3),0 13px 18px -8px rgba(8,30,70,.55)}.ksLapis.w3-layar .ksB2{color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.ksLapis.w3-layar .ksB2.h{color:#fff;background:linear-gradient(180deg,#1c9c58,#0b7038);box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 4px 0 #064a24}.ksLapis.w3-layar .ksB2.m{color:#fff;background:linear-gradient(180deg,#c9302c,#a31515);box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 4px 0 #650b0b}.ksLapis.w3-layar .ksTbl button:active,.ksLapis.w3-layar .ksLebarB:active{transform:translateY(3px)}.ksLapis.w3-layar .ksTbl button:disabled{opacity:.6}.ksLapis.w3-layar .ksTbl .w3-ik,.ksLapis.w3-layar .ksLebarB .w3-ik{width:20px;height:20px}\n@media (min-width:900px){.ksLapis.w3-layar .ksDuaKol{grid-template-columns:minmax(0,440px) minmax(0,1fr);gap:22px}.ksLapis.w3-layar .ksDuaKol .w3-kisi{display:block}.ksLapis.w3-layar .ksDuaKol .ksBr{margin-bottom:12px}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  function judulLayar() {
    return { daftar: 'Kimper sementara', rincian: 'Rincian', form: FORM && FORM.mode === 'panjang' ? 'Perpanjang' : FORM && FORM.mode === 'ubah' ? 'Ubah data' : 'Tambah baru', kop: 'KOP terbit', batal: 'Batalkan', saya: 'Kimper saya', jpg: 'Export JPG' /* kimper-jpg-absen-divisi-2des */ }[layar] || 'Kimper sementara';
  }
  function lebar() { return window.innerWidth >= 900; }
  function lapis(tab) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); LAYAR = ''; DALAM = 0; lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis ksLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('change', ganti);
    }
    var g0 = lapisEl.querySelector('.w3-gulir'), y = g0 ? g0.scrollTop : 0, html = isiLayar(), a = LAYAR ? TINGKAT[layar] - TINGKAT[LAYAR] : 0, sama = LAYAR === layar; LAYAR = layar; /* isiLayar bisa mengembalikan layar ke daftar kalau orangnya sudah tidak ada */
    var gambar = function () { lapisEl.innerHTML = html; }, g;
    if (tab === 1 || tab === -1) W.pindahTab(lapisEl, gambar, tab);
    else if (a > 0) { DALAM++; W.ganti(lapisEl, gambar, { arah: 'maju', dari: DARI }); }
    else if (a < 0 && DALAM > 0) { DALAM = layar === 'daftar' ? 0 : DALAM - 1; W.ganti(lapisEl, gambar, { arah: 'mundur' }); }
    else gambar();
    DARI = null; g = lapisEl.querySelector('.w3-gulir'); if (g) g.scrollTop = sama ? y : layar === 'daftar' ? yDaftar : 0; W.paralaks(lapisEl);
  }
  function siapa(o, ket) { return '<div class="w3-siapa">' + W.foto(o.nama, { besar: 1 }) + '<b>' + esc(o.nama) + '</b><small>' + ket + '</small></div>'; }
  function isiLayar() {
    var kb = 'data-ks="kembali"', o = cariKode(pilih), susun = function (kp, badan, naik, bawah) { return '<div class="w3-gulir">' + kp + '<main class="w3-isi' + (naik ? ' w3-naik' : '') + '">' + badan + '</main></div>' + (bawah || ''); };
    var badan = layar === 'jpg' ? isiJpg() : layar === 'saya' ? isiSaya() : layar === 'form' ? isiForm() : layar === 'kop' ? isiKop() : layar === 'batal' ? isiBatal() : layar === 'rincian' && !lebar() ? isiRincian() : null;
    if (layar === 'jpg' && JPG) return susun(W.kepala({ judul: 'Gambar siap dibagikan', kecil: 'Kimper sementara', kembali: kb, gambar: 'kimper', ikon: 'dokSaya', label: (JPG.nPt || 1) + ' PT, ' + JPG.jml + ' orang', angkaHtml: '<b>' + JPG.hal.length + ' gambar</b>' }), badan, true, JPG.hal.length > 1 ? W.bawah([{ t: 'Bagikan semua (' + JPG.hal.length + ' gambar)', attr: 'data-ks="jpgSemua"' }]) : '');
    if (layar === 'saya') { var s = CEK.h && CEK.h.saya; return susun(W.kepala({ judul: 'Kimper saya', kecil: 'Izin tambang', kembali: kb, isiHtml: s ? siapa(s, esc(s.id || '') + ' · ' + esc(s.vendor || '-')) : '' }), badan, !!s); }
    if (layar === 'form' && FORM) return susun(W.kepala({ judul: judulLayar(), kecil: 'Kimper sementara', kembali: kb, pendek: 1 }), badan, false, W.bawah([{ t: 'Batal', jenis: 'kedua', attr: kb }, { t: FORM.kirim ? 'Menyimpan…' : 'Simpan', attr: 'data-ks="simpan"', mati: FORM.kirim }]));
    if ((layar === 'kop' || layar === 'batal') && AKSI && o) return susun(W.kepala({ judul: judulLayar(), kecil: 'Kimper sementara', kembali: kb, isiHtml: siapa(o, esc(o.id || 'belum ID') + ' · ' + esc(o.vendor || '-')) }), badan, true, W.bawah([{ t: layar === 'kop' ? 'Batal' : 'Kembali', jenis: 'kedua', attr: kb }, { t: AKSI.kirim ? 'Menyimpan…' : layar === 'kop' ? 'Simpan KOP terbit' : 'Ya, batalkan', jenis: layar === 'kop' ? 'utama' : 'bahaya', attr: 'data-ks="kirimAksi"', mati: AKSI.kirim }]));
    if (layar === 'rincian' && o && badan !== null) return susun(W.kepala({ judul: 'Rincian', kecil: 'Kimper sementara', kembali: kb, isiHtml: siapa(o, esc(o.id || 'Belum ada ID WHL') + ' · ' + esc(o.vendor || '-') + ' · ' + esc(o.jabatan || '-')) }), badan, true);
    var Rg = (DATA && DATA.ringkas) || {}, siap = !!(DATA && DATA.siap), ubah = siap && DATA.mode === 'ubah', A = siap ? semua().filter(function (x) { return x.status === 'AKTIF'; }).length : 0;
    var kp = W.kepala({ judul: 'Kimper sementara', kecil: 'Izin tambang', kembali: kb, gambar: 'kimper', ikon: 'dokSaya', label: siap ? 'Aktif, ' + tglHari(DATA.hariIni) : 'Kimper sementara', angkaHtml: '<b>' + (siap ? A + ' orang' : DATA || galat ? 'Belum termuat' : 'Memuat…') + '</b>',
      isiHtml: siap ? W.palang([[Rg.lewat || 0, '#ff8a80', 'lewat'], [Rg.segera || 0, '#ffd35c', 'habis ≤ ' + (DATA.segera || 3) + ' hari'], [Rg.ok || 0, '#4fdc92', 'berlaku']]) : '' });
    var isi = isiDaftar(); if (siap && lebar()) isi = '<div class="ksDuaKol"><div>' + isi + '</div><div>' + (o ? '<div class="kartu">' + '<div class="ksH3" style="font-size:20px;margin:0">' + esc(o.nama) + '</div><div class="ksKet">' + esc(o.id || 'Belum ada ID WHL') + ' · ' + esc(o.vendor || '-') + ' · ' + esc(o.jabatan || '-') + '</div></div>' + isiRincian() : W.kosong({ gambar: 'kimper', ikon: 'dokSaya', judul: 'Pilih orang', ket: 'Ketuk nama di kiri untuk melihat rincian.' })) + '</div></div>';
    return susun(kp, isi, true, siap ? W.bawah((ubah ? [{ t: 'Tambah', attr: 'data-ks="tambah"' }] : []).concat([{ t: 'Export JPG', jenis: ubah ? 'kedua' : 'utama', attr: 'data-ks="jpg"' }])) : '');
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); FORM = null; if (CTX && CTX.perbarui) CTX.perbarui(); }
  function simpanGulir() { var g = lapisEl && lapisEl.querySelector('.w3-gulir'); if (g && layar === 'daftar') yDaftar = g.scrollTop; }

  /* ---------- daftar ---------- */
  function semua() { return (DATA && DATA.orang) || []; }
  function cariKode(k) { return semua().filter(function (o) { return o.kode === k; })[0]; }
  function perlu(o) { return o.status === 'AKTIF' && (o.warna === 'lewat' || o.warna === 'segera' || !o.id || !o.tahap); }
  function dalamSeg(o, seg) { return seg === 'aktif' ? o.status === 'AKTIF' : seg === 'perlu' ? perlu(o) : o.status === 'KOP TERBIT' || o.status === 'BATAL'; }
  function saring() {
    var q = F.cari.trim().toUpperCase();
    var L = semua().filter(function (o) { return dalamSeg(o, F.seg) && (!F.vendor || o.vendor === F.vendor) && (!q || (o.nama + ' ' + (o.id || '') + ' ' + o.vendor + ' ' + o.jabatan).toUpperCase().indexOf(q) >= 0); });
    if (F.seg === 'selesai') L.sort(function (a, b) { return String(b.diubah || '').localeCompare(String(a.diubah || '')) || a.nama.localeCompare(b.nama); });
    else L.sort(function (a, b) { var x = a.sisa == null ? -999 : a.sisa, y = b.sisa == null ? -999 : b.sisa; return (x - y) || a.nama.localeCompare(b.nama); });
    return L;
  }
  function barisHtml(o) {
    var hr = hariAturan(), lewat = o.sisa == null ? hr : hr - o.sisa, pct = Math.max(4, Math.min(100, Math.round(lewat / hr * 100)));
    var w = o.warna === 'lewat' ? '#d23c3c' : o.warna === 'segera' ? '#e8a224' : o.warna === 'ok' ? '#1c9c58' : 'var(--w3-rd)';
    return '<div class="ksBr' + (lebar() && pilih === o.kode ? ' on' : '') + '">' + W.kartu({ attr: 'data-ks="o:' + esc(o.kode) + '"', nama: o.nama, ket: (o.id || 'Belum ada ID') + ' · ' + (o.vendor || '-'), lencana: pil(o),
      isiHtml: (o.status === 'AKTIF' ? W.meter({ persen: pct, warna: w }) : '') + '<span class="ksKr">' + (o.status === 'AKTIF' ? '<em>' + esc(tahapTeks(o.tahap)) + '</em>, s/d ' + esc(tgl(o.berlaku)) : 'Induksi ' + esc(tgl(o.induksi))) + (!o.id && o.saranId ? '<br>Mirip ' + esc(o.saranId.nama) + '?' : '') + '</span>' }) + '</div>';
  }
  function daftarHtml() {
    var L = saring();
    return '<div class="ksJml">' + L.length + ' orang' + (F.cari ? ' cocok "' + esc(F.cari) + '"' : '') + (F.seg === 'selesai' ? ' · terbaru dulu' : ' · paling cepat habis dulu') + '</div>'
      + (L.length ? '<div class="w3-kisi">' + L.map(barisHtml).join('') + '</div>' : W.kosong({ gambar: 'kimper', ikon: 'dokSaya', judul: F.cari ? 'Tidak ada nama yang cocok.' : F.seg === 'perlu' ? 'Tidak ada yang perlu ditindak' : F.seg === 'selesai' ? 'Belum ada yang selesai (KOP terbit / batal).' : 'Belum ada kimper sementara aktif.' }));
  }
  function isiDaftar() {
    if (galat && !DATA) return W.gagal({ ket: galat, tombol: { t: 'Coba lagi', attr: 'data-ks="ulang"' } });
    if (!DATA) return W.memuat(4);
    if (!DATA.siap) return W.kosong({ gambar: 'kimper', ikon: 'dokSaya', judul: 'Database belum siap', ket: DATA.pesan || '' });
    var Rg = DATA.ringkas || {}, A = semua().filter(function (o) { return o.status === 'AKTIF'; }), SG = ['aktif', 'perlu', 'selesai'];
    var nP = semua().filter(perlu).length, nS = semua().filter(function (o) { return dalamSeg(o, 'selesai'); }).length, vs = {}; A.forEach(function (o) { vs[o.vendor || '-'] = (vs[o.vendor || '-'] || 0) + 1; });
    return W.tab([{ t: 'Aktif ' + A.length, attr: 'data-ks="seg:aktif"' }, { t: 'Perlu ' + nP, attr: 'data-ks="seg:perlu"' }, { t: 'Selesai ' + nS, attr: 'data-ks="seg:selesai"' }], SG.indexOf(F.seg)) + '<div class="w3-kubus"><div>'
      + '<div class="ksCariB">' + W.ikon('cari') + '<input type="search" class="isian ksCari" id="ksCari" placeholder="Cari nama, ID, vendor" aria-label="Cari kimper" autocomplete="off" value="' + esc(F.cari) + '"></div>'
      + W.chip([{ t: 'Semua', n: A.length, attr: 'data-ks="v:"', on: !F.vendor }].concat(Object.keys(vs).sort().map(function (v) { return { t: v, n: vs[v], attr: 'data-ks="v:' + esc(v) + '"', on: F.vendor === v }; })))
      + '<div id="ksDaftar">' + daftarHtml() + '</div>'
      + '<div class="ksKet" style="margin:14px 4px 0">Berlaku ' + hariAturan() + ' hari sejak induksi, dihitung otomatis. Yang sudah lewat diinfokan, unit tetap boleh jalan.' + (Rg.belumId ? ' Belum punya ID: ' + Rg.belumId + ' orang.' : '') + (DATA.dibaca ? ' Data jam ' + esc(DATA.dibaca) + '.' : '') + '</div></div></div>';
  }

  /* ---------- rincian ---------- */
  function statusBesar(o) {
    var hr = hariAturan(), k = pilKelas(o);
    if (o.status !== 'AKTIF') return '<div class="kartu ksSisa a"><span class="tx"><b>' + esc(pilTeks(o)) + (o.kop ? ', no ' + esc(o.kop) : '') + '</b><small>Induksi ' + esc(tglHari(o.induksi)) + '<br>Berlaku s/d ' + esc(tgl(o.berlaku)) + '</small></span></div>';
    var t = o.sisa == null ? 'Tanggal induksi belum ada' : o.sisa < 0 ? 'Sudah lewat ' + (-o.sisa) + ' hari' : o.sisa === 0 ? 'Habis hari ini' : 'Sisa ' + o.sisa + ' hari';
    return '<div class="kartu ksSisa ' + k + '" data-w3u>' + (o.sisa == null ? '' : W.cincin({ isi: o.sisa < 0 ? hr : Math.max(0, hr - o.sisa), dari: hr, besarHtml: String(Math.abs(o.sisa)), ket: o.sisa < 0 ? 'hari lewat' : 'hari lagi' })) + '<span class="tx"><b>' + esc(t) + '</b><small>Berlaku s/d ' + esc(tglHari(o.berlaku)) + '<br>Induksi ' + esc(tglHari(o.induksi)) + (o.sisa != null && o.sisa < 0 ? '<br>Diinfokan, unit tidak diblokir' : '') + '</small></span></div>';
  }
  function alurHtml(o) {
    var urut = ['BELUM BNN', 'TUNGGU MCU', 'TUNGGU TTD PJO SLR'], i = urut.indexOf(o.tahap), CK = W.ikon('cek'), kop = o.status === 'KOP TERBIT';
    var li = function (cls, ik, judul, sub) { return '<li class="' + cls + '"><div class="d">' + ik + '</div><div><b>' + esc(judul) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div></li>'; };
    var h = li('ok', CK, 'Induksi', tgl(o.induksi));
    h += li(o.status === 'AKTIF' && o.warna === 'lewat' ? 'ms' : 'ok', o.status === 'AKTIF' && o.warna === 'lewat' ? '!' : CK, 'Kimper sementara', 's/d ' + tgl(o.berlaku));
    urut.forEach(function (t, j) {
      var cls = kop || (i >= 0 && j < i) ? 'ok' : j === i && o.status === 'AKTIF' ? 'now' : '';
      h += li(cls, cls === 'ok' ? CK : cls === 'now' ? '!' : String(j + 3), { 'BELUM BNN': 'BNN', 'TUNGGU MCU': 'MCU', 'TUNGGU TTD PJO SLR': 'TTD PJO SLR' }[t], cls === 'now' ? 'tahap sekarang: ' + TAHAP_LABEL[t] : cls === 'ok' ? 'beres' : '');
    });
    h += li(kop ? 'ok' : '', kop ? CK : '6', 'Kimper permanen (KOP) terbit', kop ? 'no ' + (o.kop || '-') : o.kopKimper ? 'DATA KIMPER: no ' + o.kopKimper.kop : 'nomor KOP masuk DATA KIMPER');
    return '<ul class="ksAlur">' + h + '</ul>';
  }
  function isiRincian() {
    var o = cariKode(pilih); if (!o) { layar = 'daftar'; return isiDaftar(); }
    var ubah = DATA.mode === 'ubah', h = '';
    h += statusBesar(o);
    if (ubah && o.status === 'AKTIF' && o.kopKimper && o.kopKimper.kop) h += '<div class="ksInfo">DATA KIMPER sudah mencatat KOP no <b>' + esc(o.kopKimper.kop) + '</b>' + (o.kopKimper.berlaku ? ' (berlaku s/d ' + esc(tgl(o.kopKimper.berlaku)) + ')' : '') + '. Kalau benar sudah terbit, ketuk <b>KOP terbit</b>.</div>';
    if (ubah && o.berlakuSheet) h += '<div class="ksInfo">Di sheet tertulis berlaku s/d ' + esc(dmy(o.berlakuSheet)) + '. Aturan 14 hari: ' + esc(dmy(o.berlaku)) + ' (App pakai aturan). Simpan sekali untuk menyamakan sheet.</div>';
    if (o.idOtomatis) h += '<div class="ksInfo">ID <b>' + esc(o.id) + '</b> diambil otomatis dari data karyawan (nama sama persis).' + (ubah ? ' Ketuk <b>Ubah</b> lalu <b>Simpan</b> sekali kalau mau ID ini tersimpan di sheet.' : '') + '</div>'; /* kimper-sementara-id-2des */
    if (!o.id && o.saranId) h += '<div class="ksInfo">Belum ada ID. Di data karyawan ada yang mirip: <b>' + esc(o.saranId.namaData || o.saranId.nama) + '</b> (' + esc(o.saranId.id) + ').' + (ubah ? ' Kalau orangnya sama: <button type="button" class="ksLink" data-ks="pakaiSaran">Pakai ID ini</button> lalu Simpan.' : ' Admin Rike / pimpinan yang memastikan.') + '</div>';
    if (ubah && o.status === 'AKTIF' && !o.tahap) h += '<div class="ksInfo">Tahap belum diisi (data impor). Ketuk <b>Ubah</b> lalu pilih tahap.</div>';
    h += '<div class="kartu"><div class="ksH3">Proses sampai kimper permanen</div>' + alurHtml(o) + '</div>';
    h += '<div class="kartu"><div class="ksH3">Data</div><dl class="ksDl"><dt>ID WHL</dt><dd>' + esc(o.id || 'belum ada') + '</dd><dt>Vendor</dt><dd>' + esc(o.vendor || '-') + '</dd><dt>Jabatan</dt><dd>' + esc(o.jabatan || '-') + '</dd><dt>Tgl induksi</dt><dd>' + esc(dmy(o.induksi)) + '</dd><dt>Berlaku s/d</dt><dd>' + esc(dmy(o.berlaku)) + '</dd><dt>Tahap</dt><dd>' + esc(o.status === 'AKTIF' ? tahapTeks(o.tahap) : o.status) + '</dd>'
      + (o.kop ? '<dt>No KOP</dt><dd>' + esc(o.kop) + '</dd>' : '') + (ubah ? '<dt>Catatan</dt><dd>' + esc(o.catatan || '-') + '</dd><dt>Diubah</dt><dd>' + esc((o.diubahOleh || '-') + (o.diubah ? ' · ' + o.diubah : '')) + '</dd>' : '') + '</dl>'
      + (ubah ? '' : '<div class="ksKet">Catatan MCU/BNN hanya untuk admin Rike & pimpinan.</div>') + '</div>';
    var lain = semua().filter(function (x) { return x.kunci === o.kunci && x.kode !== o.kode; });
    if (lain.length) h += '<div class="kartu"><div class="ksH3">Periode lain</div>' + lain.map(function (x) { return '<div class="ksKet" style="margin:4px 0">' + esc(dmy(x.induksi)) + ' s/d ' + esc(dmy(x.berlaku)) + ' · ' + esc(x.status) + '</div>'; }).join('') + '</div>';
    if (ubah && o.riwayat) h += '<div class="kartu"><div class="ksH3">Riwayat</div><div class="ksRw">' + esc(o.riwayat) + '</div></div>';
    if (ubah && o.status === 'AKTIF') h += '<div class="ksTbl"><button type="button" class="ksB1" data-ks="panjang">' + W.ikon('segar') + 'Perpanjang</button><button type="button" class="ksB2" data-ks="ubah">' + W.ikon('ubah') + 'Ubah</button></div><div class="ksTbl"><button type="button" class="ksB2 h" data-ks="kop">' + W.ikon('cek') + 'KOP terbit</button><button type="button" class="ksB2 m" data-ks="batal">Batal / keluar</button></div>';
    return h;
  }

  /* ---------- layar pemegang kimper (status sendiri) ---------- */
  function isiSaya() {
    var o = CEK.h && CEK.h.saya; if (!o) return W.kosong({ gambar: 'kimper', ikon: 'dokSaya', judul: 'Tidak ada kimper sementara', ket: 'Tidak ada kimper sementara aktif atas namamu.' });
    return statusBesar(o)
      + '<div class="kartu"><div class="ksH3">Proses sampai kimper permanen</div>' + alurHtml(o) + '</div>'
      + '<div class="ksKet">Kimper sementara berlaku ' + hariAturan() + ' hari sejak induksi. Kalau sudah lewat atau mau habis, lapor admin Rike supaya diperpanjang / KOP diurus.</div>';
  }

  /* ---------- form tambah / ubah / perpanjang ---------- */
  function isiDari(o) { return { id: o.id || '', nama: o.nama || '', vendor: o.vendor || '', jabatan: o.jabatan || 'DRIVER', induksi: o.induksi || '', tahap: o.tahap || '', catatan: o.catatan || '' }; }
  function bukaForm(m) {
    var o = m === 'baru' ? null : cariKode(pilih);
    FORM = { mode: m, kode: o ? o.kode : '', versi: o ? (o.diubah || '') : null, isi: o ? isiDari(o) : { id: '', nama: '', vendor: F.vendor || '', jabatan: 'DRIVER', induksi: hariIni(), tahap: 'BARU INDUKSI', catatan: '' }, cariOrang: '', manual: false, kirim: false, galat: '' };
    if (m === 'panjang') { FORM.isi.induksi = hariIni(); }
    simpanGulir(); layar = 'form'; lapis();
    if (!OPSI) muatOpsi();
  }
  function muatOpsi() {
    panggil('opsi', null, 40000).then(function (h) { if (h && h.ok) { OPSI = h; if (lapisEl && layar === 'form') lapis(); } else if (FORM) { FORM.galat = (h && h.pesan) || 'Daftar orang gagal dimuat.'; if (lapisEl) lapis(); } }, function () { if (FORM) { FORM.galat = 'Daftar orang gagal dimuat. Cek internet.'; if (lapisEl) lapis(); } });
  }
  function opsiOrang() { var q = FORM.cariOrang.trim().toUpperCase(); if (!OPSI || q.length < 2) return []; return OPSI.orang.filter(function (p) { return (p.nama + ' ' + p.id).toUpperCase().indexOf(q) >= 0; }).slice(0, 8); }
  function pilihHtml() { var L = opsiOrang(); return L.map(function (p) { return '<button type="button" data-ks="pilih:' + esc(p.id) + '">' + W.foto(p.nama) + '<span><b>' + esc(p.nama) + '</b><br><small>' + esc(p.id) + ' · ' + esc(p.jabatan || '-') + (p.vendor ? ' · ' + esc(p.vendor) : '') + '</small></span></button>'; }).join('') || (FORM.cariOrang.trim().length >= 2 ? '<div class="ksKet">Tidak ketemu di Data karyawan / DATA KIMPER.</div>' : ''); }
  function orangHtml() {
    var I = FORM.isi;
    if (FORM.mode === 'panjang') return '<div class="ksOrg">' + W.foto(I.nama) + '<span class="tx"><b>' + esc(I.nama) + '</b><small>' + esc(I.id || 'Belum ada ID') + ' · ' + esc(I.vendor) + '</small></span></div>';
    if (FORM.manual) return '<input class="isian ksIn ksKap" id="ksNama" placeholder="Nama lengkap" autocomplete="off" value="' + esc(I.nama) + '"><div class="ksKet">Ditandai "Belum ada ID", nanti disambung lewat Ubah. <button type="button" class="ksLink" data-ks="cariOrang">Cari dari Data karyawan</button></div>';
    if (I.nama) return '<div class="ksOrg">' + W.foto(I.nama) + '<span class="tx"><b>' + esc(I.nama) + '</b><small>' + esc(I.id || 'Belum ada ID') + ' · ' + esc(I.jabatan || '-') + '</small></span><button type="button" class="tKecil" data-ks="gantiOrang" style="min-height:40px;padding:6px 12px">Ganti</button></div>';
    return '<input type="search" class="isian ksIn" id="ksCariOrang" placeholder="Ketik nama / ID (min 2 huruf)…" autocomplete="off" value="' + esc(FORM.cariOrang) + '">' + (OPSI ? '' : '<div class="ksKet">Memuat daftar orang…</div>')
      + '<div class="ksPilih" id="ksPilih">' + pilihHtml() + '</div><button type="button" class="ksLink" data-ks="manual">Belum ada di Data karyawan? Tulis nama saja</button>';
  }
  function isiForm() {
    if (!FORM) { layar = 'daftar'; return isiDaftar(); }
    var I = FORM.isi, panjang = FORM.mode === 'panjang', vs = ((OPSI && OPSI.vendor) || (DATA && DATA.vendor) || []).slice(); if (I.vendor && vs.indexOf(I.vendor) < 0) vs.unshift(I.vendor);
    var tahap = (OPSI && OPSI.tahap) || (DATA && DATA.tahap) || Object.keys(TAHAP_LABEL), b = ymdOk(I.induksi) ? tambahHari(I.induksi, hariAturan()) : '';
    var h = '<div class="kartu"><span class="ksLab" style="margin-top:0">Orang <em>*</em></span>' + orangHtml();
    if (!panjang) h += '<span class="ksLab">Vendor <em>*</em></span><select class="isian ksIn" id="ksVendor"><option value="">Pilih vendor…</option>' + vs.map(function (v) { return '<option' + (v === I.vendor ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select>';
    h += '<div class="ksDua"><div><span class="ksLab">' + (panjang ? 'Tgl induksi baru' : 'Tgl induksi') + ' <em>*</em></span><input type="date" class="isian ksIn" id="ksInduksi" value="' + esc(I.induksi) + '" max="' + esc(tambahHari(hariIni(), 7)) + '"></div>'
      + '<div><span class="ksLab">Berlaku s/d</span><div class="ksTetap" id="ksBerlaku">' + esc(b ? dmy(b) : '-') + '</div><div class="ksOtom">otomatis +' + hariAturan() + ' hari</div></div></div>';
    h += '<span class="ksLab">Tahap <em>*</em></span><select class="isian ksIn" id="ksTahap"><option value="">Pilih tahap…</option>' + tahap.map(function (t) { return '<option value="' + esc(t) + '"' + (t === I.tahap ? ' selected' : '') + '>' + esc(TAHAP_LABEL[t] || t) + '</option>'; }).join('') + '</select>';
    h += '<span class="ksLab">Catatan</span><textarea class="isian ksIn" id="ksCatatan" maxlength="300" placeholder="mis. berkas ke PJO, BNN belum, hasil MCU…">' + esc(I.catatan) + '</textarea><div class="ksKet">Catatan (termasuk MCU/BNN) hanya terlihat oleh admin Rike & pimpinan.</div>';
    h += '<div class="ksInfo">' + (panjang ? 'Periode lama ditutup (DIPERPANJANG), periode baru dibuat. ' : '') + 'Disimpan ke Google Sheet KIMPER SEMENTARA, tab DATA KIMPER SEMENTARA. Tab per vendor lama tidak diubah.</div>';
    if (FORM.galat) h += '<div class="ksGalat">' + esc(FORM.galat) + '</div>';
    h += '</div>';
    return h;
  }
  function bacaForm() {
    if (!FORM || !lapisEl) return; var I = FORM.isi, q = function (id) { return lapisEl.querySelector('#' + id); };
    if (q('ksNama')) I.nama = String(q('ksNama').value || '').toUpperCase().replace(/\s+/g, ' ').trim();
    if (q('ksVendor')) I.vendor = q('ksVendor').value; if (q('ksInduksi')) I.induksi = q('ksInduksi').value; if (q('ksTahap')) I.tahap = q('ksTahap').value; if (q('ksCatatan')) I.catatan = q('ksCatatan').value;
  }
  function kirimForm() {
    bacaForm(); var I = FORM.isi, kurang = [];
    if (!I.nama) kurang.push('orang'); if (FORM.mode !== 'panjang' && !I.vendor) kurang.push('vendor'); if (!ymdOk(I.induksi)) kurang.push('tgl induksi'); if (!I.tahap) kurang.push('tahap');
    if (kurang.length) { FORM.galat = 'Belum lengkap: ' + kurang.join(', ') + '.'; lapis(); return; }
    FORM.kirim = true; FORM.galat = ''; lapis();
    var aksi = FORM.mode === 'panjang' ? 'perpanjang' : 'simpan', d = { kode: FORM.mode === 'baru' ? '' : FORM.kode, versi: FORM.versi, id: I.id, nama: I.nama, vendor: I.vendor, jabatan: I.jabatan, induksi: I.induksi, tahap: I.tahap, catatan: I.catatan };
    if (FORM.mode === 'baru') delete d.versi;
    panggil(aksi, d, 60000).then(function (h) {
      if (!FORM) return; FORM.kirim = false;
      if (h && h.ok) { roti(h.pesan || 'Tersimpan.'); pilih = h.kode || pilih; FORM = null; layar = lebar() ? 'daftar' : 'rincian'; muat(true, true); segarkanCek(); return; }
      FORM.galat = (h && h.pesan) || 'Gagal menyimpan.'; lapis();
    }, function (e) { if (!FORM) return; FORM.kirim = false; FORM.galat = (e && e.message) || 'Gagal menyimpan. Cek internet lalu coba lagi.'; lapis(); });
  }

  /* ---------- KOP terbit / batal ---------- */
  var AKSI = null;
  function isiKop() {
    var o = cariKode(pilih); if (!o || !AKSI) { layar = 'rincian'; return isiRincian(); }
    return '<div class="kartu"><span class="ksLab" style="margin-top:0">Nomor KOP (kimper permanen) <em>*</em></span><input class="isian ksIn" id="ksKop" autocomplete="off" value="' + esc(AKSI.nilai) + '">'
      + (o.kopKimper ? '<div class="ksKet">Dari DATA KIMPER: ' + esc(o.kopKimper.kop) + (o.kopKimper.berlaku ? ' (s/d ' + esc(tgl(o.kopKimper.berlaku)) + ')' : '') + '</div>' : '')
      + '<div class="ksInfo">Periode kimper sementara ditutup (STATUS KOP TERBIT). DATA KIMPER tidak diubah dari sini.</div>' + (AKSI.galat ? '<div class="ksGalat" role="alert">' + esc(AKSI.galat) + '</div>' : '') + '</div>';
  }
  function isiBatal() {
    var o = cariKode(pilih); if (!o || !AKSI) { layar = 'rincian'; return isiRincian(); }
    return '<div class="kartu"><span class="ksLab" style="margin-top:0">Alasan <em>*</em></span><input class="isian ksIn" id="ksAlasan" autocomplete="off" placeholder="mis. keluar / pindah vendor / salah input" value="' + esc(AKSI.nilai) + '">'
      + '<div class="ksInfo">Ditandai BATAL (baris tetap ada di sheet, tidak dihapus).</div>' + (AKSI.galat ? '<div class="ksGalat" role="alert">' + esc(AKSI.galat) + '</div>' : '') + '</div>';
  }
  function kirimAksi() {
    var o = cariKode(pilih), el = lapisEl.querySelector(layar === 'kop' ? '#ksKop' : '#ksAlasan'); AKSI.nilai = String((el && el.value) || '').trim();
    if (!AKSI.nilai) { AKSI.galat = layar === 'kop' ? 'Nomor KOP wajib diisi.' : 'Alasan wajib diisi.'; lapis(); return; }
    AKSI.kirim = true; AKSI.galat = ''; lapis();
    var d = { kode: o.kode, versi: o.diubah || '' }; if (layar === 'kop') d.kop = AKSI.nilai; else d.alasan = AKSI.nilai;
    panggil(layar === 'kop' ? 'kop' : 'batal', d, 60000).then(function (h) {
      AKSI.kirim = false;
      if (h && h.ok) { roti(h.pesan || 'Tersimpan.'); AKSI = null; layar = lebar() ? 'daftar' : 'rincian'; muat(true, true); segarkanCek(); return; }
      AKSI.galat = (h && h.pesan) || 'Gagal menyimpan.'; lapis();
    }, function (e) { AKSI.kirim = false; AKSI.galat = (e && e.message) || 'Gagal. Cek internet.'; lapis(); });
  }

  /* ---------- ekspor JPG (kimper-jpg-absen-divisi-2des, Hesti 2 Des 2026; Reza: "data kimper itu bisa export jpg saja, terus export nya bikin yang bagus dan rapi",
     "data kimper itu data kimper sementara yaa"). PDF & Excel DIGANTI JPG. Isi = daftar yang SEDANG TAMPIL (chip vendor, Aktif / Perlu tindakan / Selesai,
     kotak cari), urutan sama dengan layar. Maks KS_JPG_BARIS orang per gambar; lebih = beberapa JPG (Hal 1 dari N). Gambar dibuat DI HP (canvas),
     tidak dikirim ke server / layanan luar. Catatan MCU/BNN TIDAK ikut gambar (gambar biasanya dikirim ke grup WA). ---------- */
  var KS_JPG_BARIS = 18, KS_JPG_FONT = '"Plus Jakarta Sans", "Segoe UI", Roboto, Arial, sans-serif', JPG = null, LOGO_KS = null;
  var SEG_LABEL = { aktif: 'Aktif', perlu: 'Perlu tindakan', selesai: 'Selesai (KOP terbit / batal)' };
  function jpgLogo(cb) {
    if (LOGO_KS) { cb(LOGO_KS); return; }
    var i = new Image(); i.onload = function () { LOGO_KS = i; cb(i); }; i.onerror = function () { cb(null); }; i.src = 'img/logo-whl-biru.png';
  }
  function jpgWarna(o) { /* [latar, teks] */
    if (o.status !== 'AKTIF') return o.status === 'KOP TERBIT' ? ['#dbeafe', '#1e3a8a'] : ['#eef2f6', '#475569'];
    return o.warna === 'lewat' ? ['#fee2e2', '#b91c1c'] : o.warna === 'segera' ? ['#fef3c7', '#92400e'] : o.warna === 'ok' ? ['#dcfce7', '#166534'] : ['#eef2f6', '#475569'];
  }
  function jpgStatus(o) {
    if (o.status !== 'AKTIF') return o.status === 'KOP TERBIT' ? 'KOP TERBIT' : o.status === 'BATAL' ? 'BATAL' : 'DIPERPANJANG';
    if (o.sisa == null) return 'TGL BELUM ADA';
    return o.sisa < 0 ? 'HABIS · LEWAT ' + (-o.sisa) + ' HR' : o.sisa === 0 ? 'HABIS HARI INI' : o.warna === 'segera' ? 'HAMPIR HABIS · ' + o.sisa + ' HR' : 'AKTIF · SISA ' + o.sisa + ' HR';
  }
  function jpgKet() { return (F.vendor ? 'Vendor ' + F.vendor : 'Semua vendor') + ' · ' + (SEG_LABEL[F.seg] || F.seg) + (F.cari.trim() ? ' · cari "' + F.cari.trim() + '"' : ''); }
  function jpgHalaman(L, hal, nHal, logo, ket, oleh) {
    var pt = arguments[6] || ''; /* kimper-jpg-per-pt-2des */ /* argumen ke-7 = nama vendor/PT gambar ini (L = orang PT itu saja); baris fungsi di atas = penanda wajib, tidak diubah */
    var W = 1080, P = 28, KOP = 120, KH = 84, HH = 40, RH = 58, mulai = hal * KS_JPG_BARIS, B = L.slice(mulai, mulai + KS_JPG_BARIS);
    var K = [46, 290, 130, 112, 124, 140], KS = W - P * 2 - K.reduce(function (a, b) { return a + b; }, 0); K.push(KS);
    var yT = KOP + 20 + KH + 18, H = yT + HH + RH * Math.max(B.length, 1) + 20 + 78;
    var sc = 2, cv = document.createElement('canvas'); cv.width = W * sc; cv.height = H * sc;
    var c = cv.getContext('2d'); c.scale(sc, sc); c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.textBaseline = 'middle';
    var fnt = function (w, px) { c.font = w + ' ' + px + 'px ' + KS_JPG_FONT; };
    var potong = function (t, maks) { t = String(t == null ? '' : t); if (c.measureText(t).width <= maks) return t; while (t.length > 1 && c.measureText(t + '…').width > maks) t = t.slice(0, -1); return t + '…'; };
    var bulat = function (x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    /* kop: pita biru tua + logo + judul (gaya sama dengan export roster JPG Absensi) */
    var g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#0b2233'); g.addColorStop(1, '#0f4c63'); c.fillStyle = g; c.fillRect(0, 0, W, KOP);
    c.fillStyle = '#22b8cf'; c.fillRect(0, KOP - 6, W, 6);
    var x = P; if (logo) { c.fillStyle = '#ffffff'; bulat(x, 20, 76, 76, 16); c.fill(); c.drawImage(logo, x + 6, 26, 64, 64); x += 94; }
    var kanan = tgl(hariIni()); fnt('800', 22); var lw = c.measureText(kanan).width + 36;
    var jdl = 'DATA KIMPER SEMENTARA' + (pt ? ' · ' + pt : ''), jpx = 31, jmax = W - P - lw - 16 - x; /* kimper-jpg-per-pt-2des */
    c.textAlign = 'left'; c.fillStyle = '#ffffff'; fnt('800', jpx); while (jpx > 20 && c.measureText(jdl).width > jmax) { jpx -= 1; fnt('800', jpx); } c.fillText(potong(jdl, jmax), x, 44);
    c.fillStyle = '#a9dbe6'; fnt('600', 16); c.fillText(potong('PT. WHALE HOLDER LOGISTIC · ' + ket, W - P - lw - 16 - x), x, 82);
    fnt('800', 22); bulat(W - P - lw, 36, lw, 44, 22); c.fillStyle = '#22b8cf'; c.fill(); c.fillStyle = '#04252b'; c.textAlign = 'center'; c.fillText(kanan, W - P - lw / 2, 59); c.textAlign = 'left';
    /* kotak angka (semua orang di export, bukan cuma halaman ini) */
    var selesai = F.seg === 'selesai', hit = function (f) { return L.filter(f).length; };
    var KT = selesai
      ? [['KOP TERBIT', hit(function (o) { return o.status === 'KOP TERBIT'; }), '#1e3a8a', '#dbeafe'], ['BATAL', hit(function (o) { return o.status === 'BATAL'; }), '#475569', '#eef2f6'], ['DIPERPANJANG', hit(function (o) { return o.status !== 'KOP TERBIT' && o.status !== 'BATAL'; }), '#475569', '#f8fafc'], ['TOTAL', L.length, '#0f4c63', '#e0f2fe']]
      : [['HABIS', hit(function (o) { return o.status === 'AKTIF' && o.warna === 'lewat'; }), '#b91c1c', '#fee2e2'], ['HAMPIR HABIS', hit(function (o) { return o.status === 'AKTIF' && o.warna === 'segera'; }), '#92400e', '#fef3c7'], ['AKTIF', hit(function (o) { return o.status === 'AKTIF' && o.warna === 'ok'; }), '#166534', '#dcfce7'], ['TOTAL', L.length, '#0f4c63', '#e0f2fe']];
    var tw = (W - P * 2 - 12 * 3) / 4, yK = KOP + 20;
    KT.forEach(function (t, i) { var xx = P + i * (tw + 12); bulat(xx, yK, tw, KH, 14); c.fillStyle = t[3]; c.fill(); c.textAlign = 'center'; c.fillStyle = t[2]; fnt('800', 36); c.fillText(String(t[1]), xx + tw / 2, yK + 34); fnt('800', 13.5); c.fillText(t[0] + ' (orang)', xx + tw / 2, yK + 66); });
    c.textAlign = 'left';
    /* kepala tabel */
    c.fillStyle = '#0f2a3a'; c.fillRect(P, yT, W - P * 2, HH); c.fillStyle = '#ffffff'; fnt('800', 12.5);
    var JD = ['NO', 'NAMA · ID WHL · JABATAN', 'VENDOR', 'INDUKSI', 'BERLAKU S/D', selesai ? 'NO KOP / KET' : 'TAHAP', 'STATUS'], cx = P;
    JD.forEach(function (t, i) { if (i === 0) { c.textAlign = 'center'; c.fillText(t, cx + K[0] / 2, yT + HH / 2); c.textAlign = 'left'; } else c.fillText(t, cx + 10, yT + HH / 2); cx += K[i]; });
    /* baris */
    var y = yT + HH;
    B.forEach(function (o, i) {
      var yy = y + i * RH, cx2 = P, wr = jpgWarna(o);
      c.fillStyle = i % 2 ? '#f6f9fb' : '#ffffff'; c.fillRect(P, yy, W - P * 2, RH);
      c.fillStyle = wr[1]; c.fillRect(P, yy + 6, 4, RH - 12); /* garis warna status di kiri */
      c.textAlign = 'center'; fnt('700', 14); c.fillStyle = '#64748b'; c.fillText(String(mulai + i + 1), cx2 + K[0] / 2, yy + RH / 2); c.textAlign = 'left'; cx2 += K[0];
      fnt('800', 16); c.fillStyle = '#0f172a'; c.fillText(potong(o.nama, K[1] - 18), cx2 + 10, yy + 21);
      fnt('600', 12.5); c.fillStyle = o.id ? '#475569' : '#b91c1c'; c.fillText(potong((o.id || 'BELUM ADA ID') + ' · ' + (o.jabatan || '-'), K[1] - 18), cx2 + 10, yy + 41); cx2 += K[1];
      fnt('700', 13.5); c.fillStyle = '#334155'; c.fillText(potong(o.vendor || '-', K[2] - 16), cx2 + 10, yy + RH / 2); cx2 += K[2];
      fnt('600', 13.5); c.fillText(dmy(o.induksi), cx2 + 10, yy + RH / 2); cx2 += K[3];
      fnt('800', 14); c.fillStyle = o.status === 'AKTIF' && o.warna === 'lewat' ? '#b91c1c' : '#0f172a'; c.fillText(dmy(o.berlaku), cx2 + 10, yy + RH / 2); cx2 += K[4];
      fnt('600', 12.5); c.fillStyle = '#334155'; c.fillText(potong(o.status === 'AKTIF' ? tahapTeks(o.tahap) : o.kop ? 'KOP ' + o.kop : '-', K[5] - 16), cx2 + 10, yy + RH / 2); cx2 += K[5];
      var st = jpgStatus(o); fnt('800', 12); var pw = Math.min(K[6] - 16, c.measureText(st).width + 22);
      bulat(cx2 + 8, yy + 15, pw, 28, 14); c.fillStyle = wr[0]; c.fill(); c.fillStyle = wr[1]; c.textAlign = 'center'; c.fillText(potong(st, pw - 12), cx2 + 8 + pw / 2, yy + 29.5); c.textAlign = 'left';
    });
    if (!B.length) { fnt('600', 15); c.fillStyle = '#64748b'; c.fillText('Tidak ada data di daftar ini.', P + 14, y + RH / 2); }
    var yb = y + RH * Math.max(B.length, 1);
    c.strokeStyle = '#d5dee5'; c.lineWidth = 1;
    for (var r = 1; r < Math.max(B.length, 1); r++) { c.beginPath(); c.moveTo(P, y + r * RH + 0.5); c.lineTo(W - P, y + r * RH + 0.5); c.stroke(); }
    var gx = P; K.slice(0, -1).forEach(function (k) { gx += k; c.beginPath(); c.moveTo(gx + 0.5, yT); c.lineTo(gx + 0.5, yb); c.stroke(); });
    c.strokeStyle = '#0f2a3a'; c.lineWidth = 1.5; c.strokeRect(P, yT, W - P * 2, yb - yT);
    /* kaki: arti warna + halaman */
    var yk = yb + 20, lg = [['#b91c1c', '#fee2e2', 'Habis / lewat'], ['#92400e', '#fef3c7', 'Hampir habis (≤ ' + ((DATA && DATA.segera) || 3) + ' hari)'], ['#166534', '#dcfce7', 'Aktif']], lx = P;
    fnt('700', 12.5); lg.forEach(function (t) { bulat(lx, yk, 18, 18, 5); c.fillStyle = t[1]; c.fill(); c.strokeStyle = t[0]; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#334155'; c.fillText(t[2], lx + 26, yk + 9.5); lx += 26 + c.measureText(t[2]).width + 22; });
    c.fillStyle = '#334155'; c.fillText('Berlaku ' + hariAturan() + ' hari sejak induksi', lx, yk + 9.5);
    c.textAlign = 'right'; fnt('800', 13.5); c.fillStyle = '#0f4c63'; c.fillText('Hal ' + (hal + 1) + ' dari ' + nHal, W - P, yk + 9.5);
    c.fillStyle = '#e2e8f0'; c.textAlign = 'left'; c.fillRect(P, yk + 30, W - P * 2, 1);
    fnt('500', 12.5); c.fillStyle = '#64748b'; var d = new Date();
    c.fillText(potong('Dicetak ' + tgl(hariIni()) + ' ' + ('0' + d.getHours()).slice(-2) + '.' + ('0' + d.getMinutes()).slice(-2) + (oleh ? ' oleh ' + oleh : '') + (DATA && DATA.dibaca ? ' · data jam ' + DATA.dibaca : ''), W / 2), P, yk + 50);
    c.textAlign = 'right'; c.fillText('App WHL · PT. Whale Holder Logistic', W - P, yk + 50); c.textAlign = 'left';
    return cv;
  }
  function jpg() {
    if (!DATA || !DATA.siap) { roti('Data kimper sementara belum termuat.'); return; }
    var L = saring(); if (!L.length) { roti('Tidak ada data di daftar ini. Ganti saringan dulu.'); return; }
    var S = sesi(), u = (S && S.user) || {}, oleh = String(u.namaLengkap || u.nama || '').trim(), ket = jpgKet();
    roti('Membuat gambar…'); simpanGulir();
    jpgLogo(function (logo) {
      setTimeout(function () {
        try {
          /* kimper-jpg-per-pt-2des: dipecah per vendor/PT, urutan PT abjad (sama dengan chip vendor), di dalam PT urutan daftar tetap (status lalu nama) */
          var grup = {}, hal = [], ptL = [], seg = (SEG_LABEL[F.seg] || F.seg) + (F.cari.trim() ? ' · cari "' + F.cari.trim() + '"' : '');
          L.forEach(function (o) { var v = o.vendor || 'TANPA VENDOR'; (grup[v] = grup[v] || []).push(o); });
          ptL = Object.keys(grup).sort(function (a, b) { return (a === 'TANPA VENDOR') - (b === 'TANPA VENDOR') || a.localeCompare(b); });
          ptL.forEach(function (pt) {
            var G = grup[pt], n = Math.ceil(G.length / KS_JPG_BARIS), dasar = 'Kimper-Sementara-' + pt.replace(/[^A-Za-z0-9]+/g, '-') + '-' + F.seg + '-' + hariIni();
            for (var i = 0; i < n; i++) hal.push({ pt: pt, ke: i + 1, dari: n, orang: G.length, url: jpgHalaman(G, i, n, logo, 'Vendor ' + pt + ' · ' + seg, oleh, pt).toDataURL('image/jpeg', 0.9), nama: dasar + (n > 1 ? '-hal' + (i + 1) + 'dari' + n : '') + '.jpg' });
          });
          JPG = { hal: hal, jml: L.length, nPt: ptL.length, ket: ket }; layar = 'jpg'; lapis();
        } catch (e) { roti('Gagal membuat gambar: ' + ((e && e.message) || e)); }
      }, 30);
    });
  }
  function isiJpg() {
    if (!JPG) { layar = 'daftar'; return isiDaftar(); }
    var h = '<div class="ksInfo">' + JPG.hal.length + ' gambar JPG · ' + (JPG.nPt || 1) + ' PT · ' + JPG.jml + ' orang · ' + esc(JPG.ket) + ' · 1 PT = gambar sendiri, maks ' + KS_JPG_BARIS + ' orang per gambar. Catatan MCU/BNN tidak ikut. Kalau tombol simpan tidak jalan: tekan lama gambar → Simpan / Bagikan.</div>'; /* kimper-jpg-per-pt-2des */
    JPG.hal.forEach(function (p, i) {
      h += '<div class="kartu"><div class="ksH3">' + (p.pt ? esc(p.pt) + ' · ' + p.orang + ' orang' + (p.dari > 1 ? ' · gambar ' + p.ke + ' dari ' + p.dari : '') : JPG.hal.length > 1 ? 'Gambar ' + (i + 1) + ' dari ' + JPG.hal.length : 'Gambar') + '</div><img src="' + p.url + '" alt="Kimper sementara halaman ' + (i + 1) + '" style="width:100%;height:auto;display:block;border-radius:10px;border:1px solid var(--garis)">'
        + '<button type="button" class="ksB1 ksLebarB" data-ks="jpgS:' + i + '" style="margin-top:14px">' + W.ikon('unduh') + 'Simpan / bagikan' + (JPG.hal.length > 1 ? ' gambar ' + (i + 1) : '') + '</button></div>';
    });
    return h;
  }
  function jpgSemua() { /* kimper-jpg-per-pt-2des */
    if (!JPG || !JPG.hal.length) return;
    var F2 = JPG.hal.map(function (p) { var s = atob(p.url.split(',')[1]), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new File([a], p.nama, { type: 'image/jpeg' }); });
    var bisa = false; try { bisa = !!(navigator.share && navigator.canShare && navigator.canShare({ files: F2 })); } catch (e) { bisa = false; }
    if (bisa) { navigator.share({ files: F2, title: 'Kimper sementara' }).catch(function () { }); return; }
    roti('Menyimpan ' + JPG.hal.length + ' gambar satu per satu…'); var k = 0;
    (function lanjut() { if (!JPG || k >= JPG.hal.length) return; simpanJpg(k++); setTimeout(lanjut, 900); })();
  }
  function simpanJpg(i) {
    var p = JPG && JPG.hal[i]; if (!p) return;
    if (window.WHL_EKSPOR && window.WHL_EKSPOR.buka) { window.WHL_EKSPOR.buka(p.nama, p.url.split(',')[1], 'image/jpeg', roti); return; }
    var a = document.createElement('a'); a.href = p.url; a.download = p.nama; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- muat ---------- */
  function muat(paksa, diam) {
    if (!diam) { DATA = null; galat = ''; } var saya = ++urutan; if (!diam) lapis();
    panggil('daftar', { paksa: !!paksa }, 60000).then(function (h) {
      if (saya !== urutan) return;
      if (h && h.login === false) { galat = 'Sesi habis. Keluar lalu masuk lagi.'; DATA = null; }
      else if (h && h.ok && h.nyala === false) { galat = 'Kimper sementara belum dinyalakan di server.'; DATA = null; }
      else if (h && h.tolak) { galat = h.pesan || 'Kamu tidak punya akses kimper sementara.'; DATA = null; }
      else if (!h || !h.ok) { galat = (h && h.pesan) || 'Kimper sementara belum bisa dimuat.'; if (!diam) DATA = null; }
      else { DATA = h; galat = ''; }
      if (lapisEl) lapis();
    }, function (e) { if (saya !== urutan) return; galat = (e && e.message) || 'Gagal memuat. Cek internet lalu coba lagi.'; if (lapisEl) lapis(); });
  }
  function segarkanCek() { CEK.token = ''; cekLatar(); }
  function buka(ctx) {
    if (ctx) CTX = ctx;
    if (!aktif()) { roti('Kimper sementara belum tersedia di server.'); return; }
    var m = mode();
    if (m === 'saya') { layar = 'saya'; lapis(); segarkanCek(); return; }
    if (!m) { roti('Kimper sementara belum tersedia untuk akunmu.'); return; }
    F = { cari: '', vendor: '', seg: 'aktif' }; layar = 'daftar'; pilih = ''; yDaftar = 0; muat(false);
  }

  /* ---------- klik & ketik ---------- */
  function kembali() {
    if (layar === 'form') { FORM = null; layar = pilih && cariKode(pilih) && !lebar() ? 'rincian' : 'daftar'; lapis(); return true; }
    if (layar === 'kop' || layar === 'batal') { AKSI = null; layar = lebar() ? 'daftar' : 'rincian'; lapis(); return true; }
    if (layar === 'jpg') { JPG = null; layar = 'daftar'; lapis(); return true; } /* kimper-jpg-absen-divisi-2des */
    if (layar === 'rincian') { layar = 'daftar'; lapis(); return true; }
    tutup(); return true;
  }
  function klik(ev) {
    var b = ev.target.closest('[data-ks]'); if (!b || !lapisEl || !lapisEl.contains(b)) return; var n = b.getAttribute('data-ks');
    if (n === 'kembali') { kembali(); return; }
    if (n === 'ulang') { muat(true); return; }
    if (n.indexOf('o:') === 0) { simpanGulir(); DARI = b.closest('.w3-kartu') || b; pilih = n.slice(2); layar = lebar() ? 'daftar' : 'rincian'; getar(); lapis(); return; }
    if (n.indexOf('v:') === 0) { F.vendor = n.slice(2); getar(); simpanGulir(); lapis(); return; }
    if (n.indexOf('seg:') === 0) { var SG = ['aktif', 'perlu', 'selesai'], sg = n.slice(4), bd = SG.indexOf(sg) - SG.indexOf(F.seg); if (!bd) return; F.seg = sg; getar(); simpanGulir(); lapis(bd > 0 ? 1 : -1); return; }
    if (n === 'tambah') { bukaForm('baru'); return; }
    if (n === 'ubah') { bukaForm('ubah'); return; }
    if (n === 'pakaiSaran') { var so = cariKode(pilih); if (!so || !so.saranId) return; bukaForm('ubah'); FORM.isi.id = so.saranId.id; FORM.isi.nama = so.saranId.namaData || so.saranId.nama; FORM.manual = false; lapis(); return; } /* kimper-sementara-id-2des */
    if (n === 'panjang') { bukaForm('panjang'); return; }
    if (n === 'kop' || n === 'batal') { var o = cariKode(pilih); AKSI = { nilai: n === 'kop' && o && o.kopKimper ? o.kopKimper.kop : '', kirim: false, galat: '' }; layar = n; lapis(); return; }
    if (n === 'kirimAksi') { kirimAksi(); return; }
    if (n === 'simpan') { kirimForm(); return; }
    if (n === 'jpg') { jpg(); return; } /* kimper-jpg-absen-divisi-2des */
    if (n.indexOf('jpgS:') === 0) { simpanJpg(+n.slice(5)); return; }
    if (n === 'jpgSemua') { jpgSemua(); return; } /* kimper-jpg-per-pt-2des */
    if (n === 'manual') { bacaForm(); FORM.galat = ''; FORM.manual = true; FORM.isi.id = ''; FORM.isi.nama = ''; lapis(); return; }
    if (n === 'cariOrang' || n === 'gantiOrang') { bacaForm(); FORM.manual = false; FORM.isi.nama = ''; FORM.isi.id = ''; FORM.cariOrang = ''; lapis(); return; }
    if (n.indexOf('pilih:') === 0) {
      bacaForm(); var p = (OPSI && OPSI.orang || []).filter(function (x) { return x.id === n.slice(6); })[0]; if (!p) return;
      FORM.isi.id = p.id; FORM.isi.nama = p.nama; FORM.isi.jabatan = p.jabatan || 'DRIVER'; if (p.vendor) FORM.isi.vendor = p.vendor; FORM.cariOrang = ''; FORM.galat = ''; getar(); lapis(); return;
    }
  }
  function ketik(ev) {
    var t = ev.target; if (!t) return;
    if (t.id === 'ksCari') { F.cari = t.value || ''; var d = lapisEl.querySelector('#ksDaftar'); if (d) d.innerHTML = daftarHtml(); return; } /* kotak cari tidak digambar ulang: fokus & papan ketik tetap */
    if (t.id === 'ksCariOrang' && FORM) { FORM.cariOrang = t.value || ''; var p = lapisEl.querySelector('#ksPilih'); if (p) p.innerHTML = pilihHtml(); return; }
  }
  function ganti(ev) {
    var t = ev.target; if (!t || !FORM) return;
    if (t.id === 'ksInduksi') { FORM.isi.induksi = t.value; var b = lapisEl.querySelector('#ksBerlaku'); if (b) b.textContent = ymdOk(t.value) ? dmy(tambahHari(t.value, hariAturan())) : '-'; }
  }
  var klikTerpasang = false;
  function pasangKlik() {
    if (klikTerpasang) return; klikTerpasang = true;
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-ke="kimperSementara"]') : null; if (!b) return;
      getar(); buka(CTX);
    });
  }
  function lupakan() { JPG = null; /* kimper-jpg-absen-divisi-2des */ DATA = null; OPSI = null; galat = ''; FORM = null; AKSI = null; CEK = { token: '', h: null, jalan: false }; tutup(); }

  window.WHL_KS = { aktif: aktif, boleh: boleh, ubin: ubin, buka: buka, kembali: kembali, lupakan: lupakan, _uji: { saring: saring, F: F, cek: function () { return CEK; }, tambahHari: tambahHari } };
})();
