/* WHL App — KIMPER SEMENTARA (v3.81, kimper-sementara-app-1des, Vanesa 1 Des 2026; permintaan Pak Fanza).
 * Database = Google Sheet "KIMPER SEMENTARA PT.WHL" tab "DATA KIMPER SEMENTARA" (server DASHBOARD KimperSementara.gs).
 * Aturan (Pak Fanza): berlaku 14 hari sejak induksi (otomatis, tidak bisa diubah) · lewat = DIINFOKAN (merah + pengingat), tidak memblokir unit ·
 * tambah/ubah/perpanjang + lihat catatan (MCU/BNN) = admin Rike + pimpinan · pengawas/HSE lihat tanpa catatan · pemegang kimper lihat status sendiri.
 * Server: pusatKimperSementara [token, aksi, data]. Menu muncul kalau pusatPing memuat pusatKimperSementara DAN server menjawab cek (saklar KS_NYALA).
 * Data hanya di memori selama sesi; tidak disimpan di HP.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {};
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
  function inisial(n) { return String(n || '?').trim().split(/\s+/).filter(function (w) { return !/^(M|MUH|MUHAMMAD|MUHAMAD|MOH)\.?$/i.test(w); }).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase() || '?'; }
  function hariAturan() { return (DATA && DATA.hari) || (OPSI && OPSI.hari) || (CEK.h && CEK.h.hari) || 14; }
  function hariIni() { return (DATA && DATA.hariIni) || (OPSI && OPSI.hariIni) || (CEK.h && CEK.h.hariIni) || new Date().toISOString().slice(0, 10); }
  function tahapTeks(t) { return t ? (TAHAP_LABEL[t] || t) : 'Tahap belum diisi'; }
  function pilTeks(o) {
    if (o.status && o.status !== 'AKTIF') return o.status === 'KOP TERBIT' ? 'KOP terbit' : o.status === 'BATAL' ? 'Batal' : 'Diperpanjang';
    if (o.sisa == null) return 'Tgl belum ada';
    return o.sisa < 0 ? 'Lewat ' + (-o.sisa) + ' hari' : o.sisa === 0 ? 'Habis hari ini' : 'Sisa ' + o.sisa + ' hari';
  }
  function pilKelas(o) { return o.warna === 'lewat' ? 'm' : o.warna === 'segera' ? 'k' : o.warna === 'ok' ? 'h' : 'a'; }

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
      '@media (min-width:900px){.ksLapis .ksnIsi{max-width:1180px}.ksDuaKol{display:grid;grid-template-columns:420px 1fr;gap:16px;align-items:start}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  function judulLayar() {
    return { daftar: 'Kimper sementara', rincian: 'Rincian', form: FORM && FORM.mode === 'panjang' ? 'Perpanjang' : FORM && FORM.mode === 'ubah' ? 'Ubah data' : 'Tambah baru', kop: 'KOP terbit', batal: 'Batalkan', saya: 'Kimper saya', jpg: 'Export JPG' /* kimper-jpg-absen-divisi-2des */ }[layar] || 'Kimper sementara';
  }
  function lebar() { return window.innerWidth >= 900; }
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis ksLapis'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('change', ganti);
    }
    var isi;
    if (layar === 'jpg') isi = isiJpg(); /* kimper-jpg-absen-divisi-2des */
    else if (layar === 'saya') isi = isiSaya();
    else if (layar === 'form') isi = isiForm();
    else if (layar === 'kop') isi = isiKop();
    else if (layar === 'batal') isi = isiBatal();
    else if (lebar() && DATA && DATA.siap && layar !== 'daftar-saja') isi = '<div class="ksDuaKol"><div>' + isiDaftar() + '</div><div>' + (pilih && cariKode(pilih) ? isiRincian() : '<div class="kartu ksKosong">Ketuk nama di kiri untuk melihat rincian.</div>') + '</div></div>';
    else isi = layar === 'rincian' ? isiRincian() : isiDaftar();
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-ks="kembali" aria-label="Kembali">‹</button><div class="nm">' + (mode() === 'saya' ? 'Izin tambang' : 'Data karyawan · Izin tambang') + '<b>' + esc(judulLayar()) + '</b></div></div><div class="ksnIsi">' + isi + '</div>';
    var g = lapisEl.querySelector('.ksnIsi'); if (g) g.scrollTop = layar === 'daftar' ? yDaftar : 0;
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); FORM = null; if (CTX && CTX.perbarui) CTX.perbarui(); }
  function simpanGulir() { var g = lapisEl && lapisEl.querySelector('.ksnIsi'); if (g && layar === 'daftar') yDaftar = g.scrollTop; }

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
    var w = o.warna === 'lewat' ? 'var(--merah)' : o.warna === 'segera' ? 'var(--kuning)' : o.warna === 'ok' ? 'var(--hijau)' : 'var(--garis)';
    return '<button type="button" class="ksBr" data-ks="o:' + esc(o.kode) + '"' + (lebar() && pilih === o.kode ? ' style="outline:2.5px solid var(--utama)"' : '') + '><span class="ksAv">' + esc(inisial(o.nama)) + '</span><span class="tx"><b>' + esc(o.nama) + '</b><small>'
      + (o.id ? esc(o.id) : '<span class="ksTag">Belum ada ID</span>' + (o.saranId ? ' mirip ' + esc(o.saranId.nama) + '?' : '')) /* kimper-sementara-id-2des */ + ' · ' + esc(o.vendor || '-') + ' · ' + esc(o.status === 'AKTIF' ? tahapTeks(o.tahap) : 'induksi ' + tgl(o.induksi)) + '</small>'
      + (o.status === 'AKTIF' ? '<span class="ksBar"><i style="width:' + pct + '%;background:' + w + '"></i></span>' : '') + '</span><span class="ksPil ' + pilKelas(o) + '">' + esc(pilTeks(o)) + '</span></button>';
  }
  function daftarHtml() {
    var L = saring();
    return '<div class="ksJml">' + L.length + ' orang' + (F.cari ? ' cocok "' + esc(F.cari) + '"' : '') + (F.seg === 'selesai' ? ' · terbaru dulu' : ' · paling cepat habis dulu') + '</div>'
      + (L.length ? L.map(barisHtml).join('') : '<div class="kartu ksKosong">' + (F.cari ? 'Tidak ada nama yang cocok.' : F.seg === 'perlu' ? 'Tidak ada yang perlu ditindak. 👍' : F.seg === 'selesai' ? 'Belum ada yang selesai (KOP terbit / batal).' : 'Belum ada kimper sementara aktif.') + '</div>');
  }
  function isiDaftar() {
    if (galat && !DATA) return '<div class="kartu ksKosong">' + esc(galat) + '<br><button type="button" class="tKecil" data-ks="ulang" style="margin-top:10px">Coba lagi</button></div>';
    if (!DATA) return '<div class="ksMuat"><i></i><span>Memuat kimper sementara…</span></div>';
    if (!DATA.siap) return '<div class="kartu ksKosong"><b>Database belum siap.</b><br>' + esc(DATA.pesan || '') + '</div>';
    var Rg = DATA.ringkas || {}, ubah = DATA.mode === 'ubah', A = semua().filter(function (o) { return o.status === 'AKTIF'; });
    var h = '<div class="kartu"><div class="ksH3">Kimper sementara hari ini · ' + esc(tglHari(DATA.hariIni)) + '</div><div class="ksUbin"><div class="m"><b>' + (Rg.lewat || 0) + '</b><small>Lewat</small></div><div class="k"><b>' + (Rg.segera || 0) + '</b><small>≤ ' + (DATA.segera || 3) + ' hari</small></div><div class="h"><b>' + (Rg.ok || 0) + '</b><small>Berlaku</small></div><div class="u"><b>' + (Rg.belumId || 0) + '</b><small>Belum ID</small></div></div>'
      + '<div class="ksKet">Berlaku ' + hariAturan() + ' hari sejak induksi (otomatis). Merah = sudah lewat: diinfokan, unit tetap boleh jalan. Kuning = habis ≤ ' + (DATA.segera || 3) + ' hari.' + (DATA.dibaca ? ' Data jam ' + esc(DATA.dibaca) + '.' : '') + '</div></div>';
    h += '<div class="ksTbl"' + (ubah ? '' : ' style="grid-template-columns:1fr"') + '>' + (ubah ? '<button type="button" class="ksB1" data-ks="tambah">＋ Tambah</button>' : '') + '<button type="button" class="ksB2" data-ks="jpg">🖼 Export JPG</button></div>'; /* kimper-jpg-absen-divisi-2des */ /* PDF & Excel dibuang (Reza: "export jpg saja") */
    h += '<input type="search" class="isian ksCari" id="ksCari" placeholder="Cari nama, ID, vendor…" autocomplete="off" value="' + esc(F.cari) + '">';
    var vs = {}; A.forEach(function (o) { vs[o.vendor || '-'] = (vs[o.vendor || '-'] || 0) + 1; });
    h += '<div class="ksChips"><button type="button" class="ksChip' + (F.vendor ? '' : ' on') + '" data-ks="v:">Semua ' + A.length + '</button>' + Object.keys(vs).sort().map(function (v) { return '<button type="button" class="ksChip' + (F.vendor === v ? ' on' : '') + '" data-ks="v:' + esc(v) + '">' + esc(v) + ' ' + vs[v] + '</button>'; }).join('') + '</div>';
    var nP = semua().filter(perlu).length, nS = semua().filter(function (o) { return dalamSeg(o, 'selesai'); }).length;
    h += '<div class="ksSeg">' + [['aktif', 'Aktif ' + A.length], ['perlu', 'Perlu tindakan ' + nP], ['selesai', 'Selesai ' + nS]].map(function (s) { return '<button type="button" data-ks="seg:' + s[0] + '" class="' + (F.seg === s[0] ? 'on' : '') + '">' + esc(s[1]) + '</button>'; }).join('') + '</div>';
    return h + '<div id="ksDaftar">' + daftarHtml() + '</div>';
  }

  /* ---------- rincian ---------- */
  function statusBesar(o) {
    if (o.status !== 'AKTIF') return '<div class="ksBesar a">' + esc(pilTeks(o)) + (o.kop ? ' · no ' + esc(o.kop) : '') + '<small>Induksi ' + esc(tglHari(o.induksi)) + ' · berlaku s/d ' + esc(tgl(o.berlaku)) + '</small></div>';
    var k = pilKelas(o), t = o.sisa == null ? 'Tanggal induksi belum ada' : o.sisa < 0 ? 'Sudah lewat ' + (-o.sisa) + ' hari — berlaku s/d ' + tglHari(o.berlaku) : o.sisa === 0 ? 'Habis HARI INI — ' + tglHari(o.berlaku) : 'Sisa ' + o.sisa + ' hari — berlaku s/d ' + tglHari(o.berlaku);
    return '<div class="ksBesar ' + k + '">' + esc(t) + '<small>Induksi ' + esc(tglHari(o.induksi)) + ' · kimper sementara ' + hariAturan() + ' hari' + (o.sisa != null && o.sisa < 0 ? ' · diinfokan, unit tidak diblokir' : '') + '</small></div>';
  }
  function alurHtml(o) {
    var urut = ['BELUM BNN', 'TUNGGU MCU', 'TUNGGU TTD PJO SLR'], i = urut.indexOf(o.tahap), kop = o.status === 'KOP TERBIT';
    var li = function (cls, ik, judul, sub) { return '<li class="' + cls + '"><div class="d">' + ik + '</div><div><b>' + esc(judul) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div></li>'; };
    var h = li('ok', '✓', 'Induksi', tgl(o.induksi));
    h += li(o.status === 'AKTIF' && o.warna === 'lewat' ? 'ms' : 'ok', o.status === 'AKTIF' && o.warna === 'lewat' ? '!' : '✓', 'Kimper sementara', 's/d ' + tgl(o.berlaku));
    urut.forEach(function (t, j) {
      var cls = kop || (i >= 0 && j < i) ? 'ok' : j === i && o.status === 'AKTIF' ? 'now' : '';
      h += li(cls, cls === 'ok' ? '✓' : cls === 'now' ? '!' : String(j + 3), { 'BELUM BNN': 'BNN', 'TUNGGU MCU': 'MCU', 'TUNGGU TTD PJO SLR': 'TTD PJO SLR' }[t], cls === 'now' ? 'tahap sekarang: ' + TAHAP_LABEL[t] : cls === 'ok' ? 'beres' : '');
    });
    h += li(kop ? 'ok' : '', kop ? '✓' : '6', 'Kimper permanen (KOP) terbit', kop ? 'no ' + (o.kop || '-') : o.kopKimper ? 'DATA KIMPER: no ' + o.kopKimper.kop : 'nomor KOP masuk DATA KIMPER');
    return '<ul class="ksAlur">' + h + '</ul>';
  }
  function isiRincian() {
    var o = cariKode(pilih); if (!o) { layar = 'daftar'; return isiDaftar(); }
    var ubah = DATA.mode === 'ubah', h = '';
    h += '<div class="kartu ksHero"><div class="ksAv">' + esc(inisial(o.nama)) + '</div><h2>' + esc(o.nama) + '</h2><p>' + esc(o.id || 'Belum ada ID WHL') + ' · ' + esc(o.vendor || '-') + ' · ' + esc(o.jabatan || '-') + '</p>' + statusBesar(o) + '</div>';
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
    if (lain.length) h += '<div class="kartu"><div class="ksH3">Periode lain</div>' + lain.map(function (x) { return '<div class="ksKet" style="margin:4px 0">' + esc(dmy(x.induksi)) + ' → ' + esc(dmy(x.berlaku)) + ' · ' + esc(x.status) + '</div>'; }).join('') + '</div>';
    if (ubah && o.riwayat) h += '<div class="kartu"><div class="ksH3">Riwayat</div><div class="ksRw">' + esc(o.riwayat) + '</div></div>';
    if (ubah && o.status === 'AKTIF') h += '<div class="ksTbl"><button type="button" class="ksB1" data-ks="panjang">↻ Perpanjang</button><button type="button" class="ksB2" data-ks="ubah">✎ Ubah</button></div><div class="ksTbl"><button type="button" class="ksB2 h" data-ks="kop">✓ KOP terbit</button><button type="button" class="ksB2 m" data-ks="batal">Batal / keluar</button></div>';
    return h;
  }

  /* ---------- layar pemegang kimper (status sendiri) ---------- */
  function isiSaya() {
    var o = CEK.h && CEK.h.saya; if (!o) return '<div class="kartu ksKosong">Tidak ada kimper sementara aktif atas namamu.</div>';
    return '<div class="kartu ksHero"><div class="ksAv">' + esc(inisial(o.nama)) + '</div><h2>' + esc(o.nama) + '</h2><p>' + esc(o.id || '') + ' · ' + esc(o.vendor || '-') + '</p>' + statusBesar(o) + '</div>'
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
  function pilihHtml() { var L = opsiOrang(); return L.map(function (p) { return '<button type="button" data-ks="pilih:' + esc(p.id) + '"><span class="ksAv" style="width:34px;height:34px;font-size:12px;border-radius:10px">' + esc(inisial(p.nama)) + '</span><span><b>' + esc(p.nama) + '</b><br><small>' + esc(p.id) + ' · ' + esc(p.jabatan || '-') + (p.vendor ? ' · ' + esc(p.vendor) : '') + '</small></span></button>'; }).join('') || (FORM.cariOrang.trim().length >= 2 ? '<div class="ksKet">Tidak ketemu di Data karyawan / DATA KIMPER.</div>' : ''); }
  function orangHtml() {
    var I = FORM.isi;
    if (FORM.mode === 'panjang') return '<div class="ksOrg"><span class="ksAv">' + esc(inisial(I.nama)) + '</span><span class="tx"><b>' + esc(I.nama) + '</b><small>' + esc(I.id || 'Belum ada ID') + ' · ' + esc(I.vendor) + '</small></span></div>';
    if (FORM.manual) return '<input class="isian ksIn ksKap" id="ksNama" placeholder="Nama lengkap" autocomplete="off" value="' + esc(I.nama) + '"><div class="ksKet">Ditandai "Belum ada ID", nanti disambung lewat Ubah. <button type="button" class="ksLink" data-ks="cariOrang">Cari dari Data karyawan</button></div>';
    if (I.nama) return '<div class="ksOrg"><span class="ksAv">' + esc(inisial(I.nama)) + '</span><span class="tx"><b>' + esc(I.nama) + '</b><small>' + esc(I.id || 'Belum ada ID') + ' · ' + esc(I.jabatan || '-') + '</small></span><button type="button" class="tKecil" data-ks="gantiOrang" style="min-height:40px;padding:6px 12px">Ganti</button></div>';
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
    h += '</div><div class="ksTbl"><button type="button" class="ksB1" data-ks="simpan"' + (FORM.kirim ? ' disabled' : '') + '>' + (FORM.kirim ? 'Menyimpan…' : 'Simpan') + '</button><button type="button" class="ksB2" data-ks="kembali">Batal</button></div>';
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
    return '<div class="kartu"><div class="ksH3">' + esc(o.nama) + ' · ' + esc(o.id || 'belum ID') + '</div><span class="ksLab">Nomor KOP (kimper permanen) <em>*</em></span><input class="isian ksIn" id="ksKop" autocomplete="off" value="' + esc(AKSI.nilai) + '">'
      + (o.kopKimper ? '<div class="ksKet">Dari DATA KIMPER: ' + esc(o.kopKimper.kop) + (o.kopKimper.berlaku ? ' (s/d ' + esc(tgl(o.kopKimper.berlaku)) + ')' : '') + '</div>' : '')
      + '<div class="ksInfo">Periode kimper sementara ditutup (STATUS KOP TERBIT). DATA KIMPER tidak diubah dari sini.</div>' + (AKSI.galat ? '<div class="ksGalat">' + esc(AKSI.galat) + '</div>' : '') + '</div>'
      + '<div class="ksTbl"><button type="button" class="ksB1" data-ks="kirimAksi"' + (AKSI.kirim ? ' disabled' : '') + '>' + (AKSI.kirim ? 'Menyimpan…' : 'Simpan KOP terbit') + '</button><button type="button" class="ksB2" data-ks="kembali">Batal</button></div>';
  }
  function isiBatal() {
    var o = cariKode(pilih); if (!o || !AKSI) { layar = 'rincian'; return isiRincian(); }
    return '<div class="kartu"><div class="ksH3">' + esc(o.nama) + ' · ' + esc(o.id || 'belum ID') + '</div><span class="ksLab">Alasan <em>*</em></span><input class="isian ksIn" id="ksAlasan" autocomplete="off" placeholder="mis. keluar / pindah vendor / salah input" value="' + esc(AKSI.nilai) + '">'
      + '<div class="ksInfo">Ditandai BATAL (baris tetap ada di sheet, tidak dihapus).</div>' + (AKSI.galat ? '<div class="ksGalat">' + esc(AKSI.galat) + '</div>' : '') + '</div>'
      + '<div class="ksTbl"><button type="button" class="ksB2 m" data-ks="kirimAksi"' + (AKSI.kirim ? ' disabled' : '') + '>' + (AKSI.kirim ? 'Menyimpan…' : 'Ya, batalkan') + '</button><button type="button" class="ksB2" data-ks="kembali">Kembali</button></div>';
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
    if (JPG.hal.length > 1) h += '<button type="button" class="ksB1" data-ks="jpgSemua" style="width:100%;min-height:50px;border-radius:15px;margin:0 0 10px;font-weight:900">📤 Bagikan semua (' + JPG.hal.length + ' gambar)</button>';
    JPG.hal.forEach(function (p, i) {
      h += '<div class="kartu"><div class="ksH3">' + (p.pt ? esc(p.pt) + ' · ' + p.orang + ' orang' + (p.dari > 1 ? ' · gambar ' + p.ke + ' dari ' + p.dari : '') : JPG.hal.length > 1 ? 'Gambar ' + (i + 1) + ' dari ' + JPG.hal.length : 'Gambar') + '</div><img src="' + p.url + '" alt="Kimper sementara halaman ' + (i + 1) + '" style="width:100%;height:auto;display:block;border-radius:10px;border:1px solid var(--garis)">'
        + '<button type="button" class="ksB1" data-ks="jpgS:' + i + '" style="width:100%;min-height:48px;border-radius:14px;margin-top:10px;font-weight:900">⬇ Simpan / bagikan' + (JPG.hal.length > 1 ? ' gambar ' + (i + 1) : '') + '</button></div>';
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
    if (n.indexOf('o:') === 0) { simpanGulir(); pilih = n.slice(2); layar = lebar() ? 'daftar' : 'rincian'; getar(); lapis(); return; }
    if (n.indexOf('v:') === 0) { F.vendor = n.slice(2); getar(); simpanGulir(); lapis(); return; }
    if (n.indexOf('seg:') === 0) { F.seg = n.slice(4); getar(); simpanGulir(); lapis(); return; }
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
