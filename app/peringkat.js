/* WHL App — PAPAN PERINGKAT MINGGUAN (tahap 6 rancangan Upgrade\app-beranda-poin-16nov §1 no 6; server Armand PusatPoin.gs pusatPeringkat). Andro tim C, 17 Nov 2026.
 * 4 papan: Ritase (tiket Input DO saja), P2H rajin, Nol insiden (daftar kehormatan), Pelapor hazard (valid). Minggu = Senin 06.00 – Senin 06.00.
 * "Minggu ini" = berjalan (cache server 30 mnt), "Minggu lalu" = final (dihitung Senin 06.00, top 3 +30/+20/+10, nol insiden +10).
 * Lencana 🎂 untuk yang berulang tahun hari ini (x.ultah dari server). Posisi saya disorot. Tanpa angka uang.
 * v3.36 (poin karyawan): tab Driver | Staf. Staf = pusatPeringkatStaf (API-APP.md §2): Staf teladan (% capaian peran), Divisi terbaik, Hadir sempurna.
 * gaya-a-poin-15des (Vanesa 15 Des; gaya A "Brankas biru"): kepala bergambar, tab dan podium 3D dari pustaka whl3d.js. Panggilan server, urutan, dan angka TIDAK berubah.
 * Driver hanya melihat papan Driver (tanpa bilah tab). Pimpinan & penyetuju ACC tidak ikut papan staf (disaring server).
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, R = window.WHL_RASA;
  var CTX = null, lapisEl = null, MODE = 'berjalan', PAPAN = 'ritase', DATA = {}, MATI = false;
  var JENIS = 'driver', DATA_S = {}, PAPAN_S = 'staf', FN_S = 'pusatPeringkatStaf'; /* v3.36 tab Staf */
  function bolehStaf() { var S = CTX && CTX.sesi ? CTX.sesi() : null; return !!(S && S.user && S.user.peran !== 'driver' && API.Pusat.asli() && API.Pusat.punya(FN_S)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var DES = 0; /* v3.31: desimal papan dari server (ritase setara 107-PORT = 1) */
  function ang(n, des) { var v = Number(n); if (!isFinite(v)) return '–'; var d = des == null ? 0 : des; return d ? v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }) : v.toLocaleString('id-ID', { maximumFractionDigits: 1 }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  /** "BAYU SAPUTRA WIJAYA" -> "Bayu S." (papan dilihat semua orang: cukup nama depan + inisial) */
  function pendek(n) { var p = String(n || '').trim().toLowerCase().split(/\s+/).filter(Boolean).map(function (w) { return w[0].toUpperCase() + w.slice(1); }); if (!p.length) return '-'; return p.length === 1 ? p[0] : p[0] + ' ' + p[1][0] + '.'; }
  var SINGKAT = { ritase: 'Ritase', p2h: 'P2H', nolinsiden: 'Nol insiden', hazard: 'Hazard' };
  function gaya() {
    if (document.getElementById('prkGaya')) return; var st = document.createElement('style'); st.id = 'prkGaya';
    st.textContent = '.prkLapis h2{font-size:19px;font-weight:800;letter-spacing:-.3px;margin:22px 4px 12px}.prkLapis .w3-ket{text-align:left;line-height:1.5;margin:4px 6px 14px!important}.prkLapis .w3-ket b{color:var(--w3-tk)}.prkLapis .w3-kepala .w3-benda{top:calc(env(safe-area-inset-top,0px) + 84px);bottom:auto;width:auto;height:88px;max-width:120px;object-fit:contain}@media(max-width:350px){.prkLapis .w3-kepala .w3-benda{height:74px;max-width:96px;top:calc(env(safe-area-inset-top,0px) + 90px)}}.prkLapis .w3-total>b{font-size:50px}.prkLapis .w3-total>b.teks{font-size:30px;letter-spacing:-.8px}.prkLapis .w3-total>b i{font-style:normal;font-size:18px;font-weight:700;letter-spacing:0;margin-left:7px;color:var(--w3-sub)}.prkLapis .w3-total p{margin-top:3px;line-height:1.4}.prkLapis .w3-tab{margin-bottom:12px}.prkLapis .w3-kubus{margin-top:0}'
      /* Driver | Staf di kepala */
      + '.prkJenis{position:relative;z-index:1;display:flex;gap:10px;max-width:640px;margin:16px auto 0}.prkLapis .prkJenis button{flex:1;min-height:46px;border-radius:15px;text-align:center;font-weight:700;font-size:15px;color:#fff;background:rgba(0,12,40,.28);box-shadow:0 1px 0 rgba(255,255,255,.28) inset}.prkLapis .prkJenis button.on{background:linear-gradient(180deg,#fff,#dbe7f7);color:#0b2a5c;box-shadow:0 -3px 0 rgba(11,42,92,.2) inset,0 8px 14px -6px rgba(0,8,30,.7)}'
      /* podium 3D */
      + '.prkPanggung{padding:20px 14px 0!important;overflow:hidden}.prkPodium{display:grid;grid-template-columns:1fr 1.16fr 1fr;align-items:end;gap:9px;perspective:700px}.prkPd{display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}.prkPd .w3-foto{width:58px;height:58px;font-size:23px;box-shadow:0 0 0 3px #cfd9e6,0 8px 14px -4px rgba(0,0,0,.45)}.prkPd.satu .w3-foto{width:76px;height:76px;font-size:31px;box-shadow:0 0 0 4px #ffd35c,0 10px 18px -4px rgba(120,66,0,.6)}.prkPd.tiga .w3-foto{box-shadow:0 0 0 3px #dd9a66,0 8px 14px -4px rgba(0,0,0,.45)}'
      + '.prkPd>b{font-size:14.5px;line-height:1.2;margin-top:10px;max-width:100%;overflow-wrap:anywhere}.prkPd>small{display:block;font-size:13px;font-weight:700;line-height:1.3;color:var(--w3-rd);margin-top:2px;overflow-wrap:anywhere}.prkPd .w3-lenc{align-self:center;margin-top:6px;white-space:normal}'
      + '.prkBlok{position:relative;width:100%;margin-top:18px;display:grid;place-items:center;font-size:30px;font-weight:800;color:#26364c;text-shadow:0 1px 0 rgba(255,255,255,.5);background:linear-gradient(180deg,#dbe4ee,#93a5bc);box-shadow:0 -3px 0 rgba(0,0,0,.08) inset}.prkBlok::before{content:"";position:absolute;left:0;right:0;bottom:100%;height:11px;background:#eff4f9;clip-path:polygon(9% 0,91% 0,100% 100%,0 100%)}.satu .prkBlok{font-size:42px;color:#4c2e00;background:linear-gradient(180deg,#ffd261,#cf860f)}.satu .prkBlok::before{background:#ffe9ab}.tiga .prkBlok{font-size:25px;color:#3f1c00;background:linear-gradient(180deg,#eba878,#a9622c)}.tiga .prkBlok::before{background:#f7cdac}'
      + '.prkPd:not(.diam) .prkBlok{animation:prkNaik .5s cubic-bezier(.2,.9,.25,1) both;transform-origin:50% 100%}.prkPd.satu .prkBlok{animation-delay:.16s}.prkPd.tiga .prkBlok{animation-delay:.08s}@keyframes prkNaik{from{transform:scaleY(.15)}to{transform:none}}html.hemat .prkPd .prkBlok,html.diam .prkPd .prkBlok{animation:none}@media (prefers-reduced-motion: reduce){.prkPd .prkBlok{animation:none!important}}'
      /* baris */
      + '.prkRapat{padding-top:6px!important;padding-bottom:6px!important}.prkBrs{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--w3-gr);min-width:0}.prkBrs:first-child{border-top:0}.prkBrs .rk{flex:none;width:30px;text-align:center;font-size:17px;font-weight:800;color:var(--w3-rd)}.prkBrs .rk .w3-ik{color:#1f9d57;stroke-width:3}.prkBrs .tx>b{font-size:15px}.prkBrs .nil{flex:none;text-align:right;font-size:20px;font-weight:800;letter-spacing:-.4px;line-height:1.1}.prkBrs .nil small{display:block;font-size:12.5px;font-weight:700;letter-spacing:0;color:var(--w3-rd)}'
      + '.prkBrs.saya{margin:4px -8px;padding:12px 10px;border:0;border-radius:18px;color:#fff;background:linear-gradient(150deg,var(--w3-u1),var(--w3-u3));box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 -3px 0 rgba(0,0,0,.2) inset,0 10px 16px -10px rgba(8,28,70,.8)}.prkLapis .prkBrs.saya small,.prkBrs.saya .rk,.prkBrs.saya .rk .w3-ik{color:#fff}.prkBrs.saya+.prkBrs{border-top:0}'
      /* hadiah */
      + '.prkHd{display:flex;align-items:center;gap:12px}.prkHd .w3-gb{width:74px;flex:none;margin:-6px 0 -6px -6px}.prkHd b{display:block;font-size:16px;margin-bottom:3px}.prkHd p{font-size:14px;line-height:1.5;color:var(--w3-rd)}.prkEks{display:flex;gap:10px;margin:0 0 14px}.prkLapis .prkEks button{min-height:52px;font-size:15px}'
      + '@media(min-width:900px){.prkLapis .w3-isi{max-width:860px}}@media(max-width:350px){.prkLapis .w3-total>b{font-size:40px}.prkLapis .w3-total>b.teks{font-size:26px}.prkPd .w3-foto{width:50px;height:50px}.prkPd.satu .w3-foto{width:64px;height:64px}.prkPd>b{font-size:13.5px}.prkPodium{gap:6px}}';
    document.head.appendChild(st);
  }
  var KPL = null; /* {label, angkaHtml, ketHtml}: isi kepala untuk gambar berikutnya */
  /** kepala: posisi saya di papan yang sedang dibuka; kalau tidak ada, nama papannya */
  function isiKepala(sub, p, judulP, bagian) {
    var s = p && p.saya, u = s && Number(s.urut) > 0 ? s.urut : ((p && p.daftar) || []).filter(function (x) { return x.saya; }).map(function (x) { return x.urut; })[0];
    KPL = u ? { label: bagian + ' di ' + judulP, angkaHtml: '<b><i style="margin:0 5px 0 0">nomor</i>' + ang(u) + '</b>', ketHtml: esc(sub) } : { label: 'Papan', angkaHtml: '<b class="teks">' + esc(judulP) + '</b>', ketHtml: esc(sub) };
  }
  function modeHtml() { return W.tab([{ t: 'Minggu ini', attr: 'data-k="mode:berjalan"' }, { t: 'Minggu lalu', attr: 'data-k="mode:lalu"' }], MODE === 'berjalan' ? 0 : 1); }
  function kotak(isi, kls) { return '<div class="w3-kotak ' + (kls || '') + '" data-w3u>' + isi + '</div>'; }
  function ket(t) { return '<p class="w3-ket">' + t + '</p>'; }
  function gagal(d) { return W.gagal({ ket: d.pesan, tombol: { t: 'Coba lagi', attr: 'data-k="ulang"' } }); }
  function punya() { return API.Pusat.asli() && API.Pusat.punya('pusatPeringkat'); }
  function lapis(judul, sub, isi) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    var baru = !lapisEl;
    if (baru) {
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis prkLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik);
    }
    var k = KPL || { label: 'Papan mingguan', angkaHtml: '<b class="teks">' + (JENIS === 'staf' ? 'Papan staf' : 'Papan driver') + '</b>', ketHtml: esc(sub) }, c = lapisEl.querySelector('.w3-chips'), gs = c ? c.scrollLeft : 0; KPL = null;
    lapisEl.innerHTML = '<div class="ksnKp" style="display:none"><button type="button" class="kb" data-k="tutup" aria-label="Kembali"></button></div><div class="w3-gulir">'
      + W.kepala({ judul: judul, kecil: 'Senin 06.00 sampai Senin 06.00', kembali: 'data-k="tutup"', gambar: 'peringkat', ikon: 'peringkat', label: k.label, angkaHtml: k.angkaHtml, ketHtml: k.ketHtml, isiHtml: jenisHtml() })
      + '<main class="w3-isi' + (baru ? ' w3-naik' : '') + '" style="' + (baru ? '' : 'margin-top:-32px;padding-top:0') + '">' + modeHtml() + '<div class="w3-kubus"><div>' + isi + '</div></div></main></div>';
    var c2 = lapisEl.querySelector('.w3-chips'); if (c2 && gs) c2.scrollLeft = gs; W.paralaks(lapisEl);
  }
  function tutup() { if (!lapisEl) return false; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function buka(ctx) { CTX = ctx || CTX; gaya(); if (!bolehStaf()) JENIS = 'driver'; else if (!punya()) JENIS = 'staf'; if (!punya() && !bolehStaf()) { roti('Peringkat belum tersedia di server.'); return; } gambar(); muat(); }
  function muat(paksa) {
    if (JENIS === 'staf') { muatStaf(paksa); return; }
    var m = MODE, c = DATA[m];
    if (c && !paksa && Date.now() - c.t < 10 * 60000) { gambar(); return; }
    var S = sesi(); if (!S || !S.tokenPusat) return;
    API.Pusat.panggil('pusatPeringkat', [S.tokenPusat, m === 'berjalan' ? 'berjalan' : ''], 60000).then(function (h) {
      if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (h && h.aktif === false) MATI = true;
      DATA[m] = { d: h, t: Date.now() }; if (lapisEl && MODE === m) gambar();
    }, function (e) { DATA[m] = { d: { ok: false, pesan: e.message }, t: 0 }; if (lapisEl && MODE === m) gambar(); });
  }
  function jenisHtml() { if (!(bolehStaf() && punya())) return ''; return '<div class="prkJenis" role="tablist" aria-label="Papan">' + [['driver', 'Driver'], ['staf', 'Staf']].map(function (x) { return '<button type="button" role="tab" aria-selected="' + (JENIS === x[0]) + '" data-k="jenis:' + x[0] + '" class="' + (JENIS === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  function gambar() {
    if (JENIS === 'staf') { gambarStaf(); return; }
    var c = DATA[MODE], d = c && c.d;
    if (!d) { lapis('Peringkat', 'Senin 06.00 – Senin 06.00', W.memuat(3)); return; }
    if (d.aktif === false) { lapis('Peringkat', 'Papan mingguan', kosong('Peringkat belum dibuka', d.pesan || 'Sedang disiapkan.')); return; }
    if (d.ok === false) { lapis('Peringkat', 'Papan mingguan', gagal(d)); return; }
    var Pp = Array.isArray(d.papan) ? d.papan : [], p = Pp.filter(function (x) { return x.id === PAPAN; })[0] || Pp[0];
    if (p) PAPAN = p.id;
    var sub = (d.label || '') + (d.berjalan ? ' · tutup Senin 06.00' : d.final === false ? ' · belum final' : ' · final');
    var h = W.chip(Pp.map(function (x) { return { t: SINGKAT[x.id] || x.judul, on: x.id === PAPAN, attr: 'data-k="papan:' + esc(x.id) + '"' }; }));
    if (p) isiKepala(sub, p, SINGKAT[p.id] || p.judul, 'Posisimu');
    if (!p) { lapis('Peringkat', sub, h + kosong('Belum ada papan', '')); return; }
    var L = Array.isArray(p.daftar) ? p.daftar : [], sat = p.satuanPendek || p.satuan || (p.id === 'ritase' ? 'rit' : ''), nol = p.id === 'nolinsiden'; /* v3.31: satuan pendek di podium */
    DES = p.desimal != null && isFinite(Number(p.desimal)) ? Math.max(0, Math.min(2, Number(p.desimal))) : 0;
    if (!d.berjalan && d.final === false) h += W.pesan('awas', 'Belum final', 'Hasil final minggu lalu dihitung otomatis Senin 06.00. Sementara lihat tab Minggu ini.');
    if (p.gagal && !L.length) { lapis('Peringkat', sub, h + kosong('Papan ' + (SINGKAT[p.id] || p.judul) + ' belum bisa dihitung', 'Data sumber sedang tidak terbaca. Coba lagi nanti.')); return; }
    if (!L.length) { lapis('Peringkat', sub, h + kosong('Belum ada nama di papan ini', d.berjalan ? 'Minggu baru dimulai. Ayo jadi yang pertama!' : '') + hadiah(d)); return; }
    h += kotak(podium(L.slice(0, 3), sat, nol), 'prkPanggung') + ket('<b>' + esc(nol ? 'Daftar kehormatan, tanpa insiden' : p.judul) + '</b>' + (p.keterangan ? '<br>' + esc(p.keterangan) : ''));
    var sisa = L.slice(3), saya = p.saya, adaSaya = L.some(function (x) { return x.saya; });
    if (sisa.length) h += kotak(sisa.map(function (x) { return baris(x, sat, nol); }).join(''), 'prkRapat');
    if (saya && !adaSaya) h += kotak(baris({ urut: saya.urut, nama: (sesi() && (sesi().namaLengkap || sesi().user.nama)) || 'Kamu', nilai: saya.nilai, saya: true }, sat, nol), 'prkRapat');
    else if (!saya && sesi() && sesi().user.peran === 'driver') h += ket('Kamu belum masuk papan ini ' + (d.berjalan ? 'minggu ini' : 'minggu lalu') + '.');
    h += hadiah(d) + eksporHtml() + ket('Periode ' + esc(d.periode || 'Senin 06.00 – Senin 06.00') + '. ' + esc(ketRitase(Pp)) + ' Pelapor hazard = laporan yang sudah divalidasi HSE/pengawas.');
    lapis('Peringkat', sub, h);
  }
  function nm(x) { return esc(x.saya ? 'Kamu · ' + pendek(x.nama) : pendek(x.nama)) + ((x.ultah || (window.WHL_ULTAH && window.WHL_ULTAH.lencana && window.WHL_ULTAH.lencana(x.uid, x.nama))) ? ' · ultah' : ''); } /* integrator v3.30: lencana juga dari daftar ultah Beranda */
  function nilaiTeks(x, sat, nol) { return ang(x.nilai, nol ? 0 : DES) + ' ' + esc(nol ? 'hari kerja' : sat); }
  function ketRitase(Pp) { var r = (Pp || []).filter(function (x) { return x.id === 'ritase'; })[0]; return r && r.keterangan ? String(r.keterangan).replace(/\.?\s*$/, '.') : 'Ritase dari tiket Input DO.'; }
  function podium(T, sat, nol) {
    var urut = [T[1], T[0], T[2]], tinggi = [72, 108, 50], no = [2, 1, 3], kls = [' dua', ' satu', ' tiga'];
    return '<div class="prkPodium">' + urut.map(function (x, i) {
      if (!x) return '<div class="prkPd"></div>';
      return '<div class="prkPd' + kls[i] + (x.saya ? ' saya' : '') + '">' + W.foto(x.nama) + '<b>' + nm(x) + '</b><small>' + nilaiTeks(x, sat, nol) + '</small>' + (Number(x.poin) > 0 ? W.lencana('+' + ang(x.poin) + ' poin', 'hijau') : '') + '<span class="prkBlok" style="height:' + tinggi[i] + 'px">' + no[i] + '</span></div>';
    }).join('') + '</div>';
  }
  function baris(x, sat, nol) {
    return '<div class="prkBrs' + (x.saya ? ' saya' : '') + '"><span class="rk">' + ang(x.urut) + '</span>' + W.foto(x.nama) + '<div class="tx"><b>' + nm(x) + '</b>' + (Number(x.poin) > 0 ? '<small>+' + ang(x.poin) + ' poin Senin pagi</small>' : '') + '</div><span class="nil">' + ang(x.nilai, nol ? 0 : DES) + (nol ? '<small>hari kerja</small>' : sat ? '<small>' + esc(sat) + '</small>' : '') + '</span></div>';
  }
  function hadiah(d) {
    var H = d.hadiah || { top: [30, 20, 10], nolInsiden: 10 }, t = H.top || [30, 20, 10];
    return kotakHadiah('Juara 1 +' + t[0] + ', juara 2 +' + t[1] + ', juara 3 +' + t[2] + ' di tiap papan. Semua di daftar Nol insiden +' + (H.nolInsiden || 10) + '.');
  }
  function kotakHadiah(t) { return '<div style="height:2px"></div>' + kotak('<div class="prkHd">' + W.gambar('poin', '', 'poin') + '<div><b>Hadiah poin Senin pagi</b><p>' + t + '</p></div></div>'); }
  /* ---------- v3.31 ekspor: Excel dibuat di HP dari data papan yang sudah dimuat; PDF dari server (kalau server punya fungsinya) ---------- */
  var FN_PDF = 'pusatPeringkatPdf';
  function bolehPdf() { return API.Pusat.asli() && API.Pusat.punya(FN_PDF); }
  function eksporHtml() { return window.WHL_EKSPOR ? '<div class="prkEks"><button type="button" class="w3-kedua" data-k="excel">Excel</button>' + (bolehPdf() ? '<button type="button" class="w3-kedua" data-k="pdf">PDF</button>' : '') + '</div>' : ''; }
  function excel() {
    var S0 = sesi(); if (S0 && window.WHL_EKSPOR && API.Pusat.asli() && API.Pusat.punya('pusatPeringkatRekap')) { window.WHL_EKSPOR.excelServer(API.Pusat.panggil('pusatPeringkatRekap', [S0.tokenPusat, MODE === 'berjalan' ? 'berjalan' : ''], 120000), 'Peringkat WHL', roti, 'Peringkat'); return; } /* kontrak katalog-lengkap-17nov\pdf */
    var c = DATA[MODE], d = c && c.d; if (!d || !Array.isArray(d.papan) || !window.WHL_EKSPOR) return;
    var sh = d.papan.map(function (p) {
      var nol = p.id === 'nolinsiden', sat = nol ? 'hari kerja' : (p.satuanPendek || p.satuan || ''), des = nol ? 0 : (p.desimal != null ? Number(p.desimal) || 0 : 0);
      var rows = (p.daftar || []).map(function (x) { var v = Number(x.nilai); return [Number(x.urut) || '', x.nama || '', isFinite(v) ? (des ? Math.round(v * Math.pow(10, des)) / Math.pow(10, des) : v) : '', sat, Number(x.poin) || 0]; });
      return [SINGKAT[p.id] || p.judul || p.id, [['Urut', 'Nama', 'Nilai', 'Satuan', 'Poin Senin']].concat(rows, p.keterangan ? [[], ['Keterangan', p.keterangan]] : [])];
    });
    sh.unshift(['Ringkas', [['Peringkat WHL', d.label || ''], ['Periode', d.periode || 'Senin 06.00 – Senin 06.00'], ['Status', d.berjalan ? 'Minggu berjalan (belum final)' : d.final === false ? 'Belum final' : 'Final'], ['Dibuat', new Date().toLocaleString('id-ID')]]]);
    window.WHL_EKSPOR.excel('Peringkat WHL - ' + (d.label || (MODE === 'berjalan' ? 'Minggu ini' : 'Minggu lalu')), sh, roti);
  }
  function pdf() {
    var S = sesi(); if (!S || !window.WHL_EKSPOR) return;
    window.WHL_EKSPOR.pdf(API.Pusat.panggil(FN_PDF, [S.tokenPusat, MODE === 'berjalan' ? 'berjalan' : ''], 120000), 'Peringkat WHL', roti);
  }
  function kosong(j, k) { return W.kosong({ gambar: 'peringkat', ikon: 'peringkat', judul: j, ket: k }); }
  function klik(ev) {
    var b = ev.target.closest('[data-k]'); if (!b || !lapisEl || !lapisEl.contains(b)) return; var n = b.getAttribute('data-k');
    if (n === 'tutup') { if (R && R.bunyi) R.bunyi('tutup'); tutup(); return; }
    if (n === 'ulang') { muat(true); gambar(); return; }
    if (n.indexOf('mode:') === 0) { var kini = n.slice(5) === 'berjalan'; if (kini === (MODE === 'berjalan')) return; MODE = n.slice(5); W.pindahTab(lapisEl, gambar, kini ? -1 : 1); muat(); return; }
    if (n.indexOf('jenis:') === 0) { JENIS = n.slice(6) === 'staf' && bolehStaf() ? 'staf' : 'driver'; if (R && R.getar) R.getar(); gambar(); muat(); return; }
    if (n.indexOf('papanS:') === 0) { PAPAN_S = n.slice(7); if (R && R.getar) R.getar(); gambar(); return; }
    if (n.indexOf('papan:') === 0) { PAPAN = n.slice(6); if (R && R.getar) R.getar(); gambar(); }
    if (n === 'excel') { excel(); return; }
    if (n === 'pdf') { pdf(); return; }
  }
  /* ---------- v3.36 papan STAF (pusatPeringkatStaf) ---------- */
  var SINGKAT_S = { staf: 'Staf teladan', divisi: 'Divisi terbaik', hadir: 'Hadir sempurna' };
  function muatStaf(paksa) {
    var m = MODE, c = DATA_S[m];
    if (c && !paksa && Date.now() - c.t < 10 * 60000) { gambar(); return; }
    var S = sesi(); if (!S || !S.tokenPusat) return;
    API.Pusat.panggil(FN_S, [S.tokenPusat, m === 'berjalan' ? 'berjalan' : ''], 60000).then(function (h) {
      if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      DATA_S[m] = { d: h || { ok: false }, t: Date.now() }; if (lapisEl && MODE === m && JENIS === 'staf') gambar();
    }, function (e) { DATA_S[m] = { d: { ok: false, pesan: e.message }, t: 0 }; if (lapisEl && MODE === m && JENIS === 'staf') gambar(); });
  }
  function gambarStaf() {
    var c = DATA_S[MODE], d = c && c.d;
    if (!d) { lapis('Peringkat', 'Papan staf', W.memuat(3)); return; }
    if (d.aktif === false) { lapis('Peringkat', 'Papan staf', kosong('Papan staf belum dibuka', d.pesan || 'Sedang disiapkan.')); return; }
    if (d.ok === false) { lapis('Peringkat', 'Papan staf', gagal(d)); return; }
    var Pp = Array.isArray(d.papan) ? d.papan : [], p = Pp.filter(function (x) { return x.id === PAPAN_S; })[0] || Pp[0]; if (p) PAPAN_S = p.id;
    var sub = (d.label || '') + (d.berjalan ? ' · tutup Senin 06.00' : d.final === false ? ' · belum final' : ' · final') + (d.uji ? ' · MASA UJI' : '');
    var h = W.chip(Pp.map(function (x) { return { t: SINGKAT_S[x.id] || x.judul, on: x.id === PAPAN_S, attr: 'data-k="papanS:' + esc(x.id) + '"' }; }));
    if (d.keterangan) h += ket(esc(d.keterangan));
    if (p && p.id !== 'hadir') isiKepala(sub, p, SINGKAT_S[p.id] || p.judul, p.id === 'divisi' ? 'Posisi divisimu' : 'Posisimu');
    if (!p) { lapis('Peringkat', sub, h + kosong('Belum ada papan', '')); return; }
    var L = Array.isArray(p.daftar) ? p.daftar : [], hadir = p.id === 'hadir', div = p.id === 'divisi', sat = p.satuan == null ? '%' : p.satuan;
    if (!L.length) { lapis('Peringkat', sub, h + kosong('Belum ada nama di papan ini', d.berjalan ? 'Minggu baru dimulai.' : '') + hadiahS(d)); return; }
    if (hadir) h += ket('<b>Daftar kehormatan</b><br>Hadir tepat semua hari roster.') + kotak(L.map(function (x) { return barisS(x, '', true, false); }).join(''), 'prkRapat');
    else {
      h += kotak(podiumS(L.slice(0, 3), sat, div), 'prkPanggung') + ket('<b>' + esc(p.judul || SINGKAT_S[p.id] || '') + '</b>');
      if (L.length > 3) h += kotak(L.slice(3).map(function (x) { return barisS(x, sat, false, div); }).join(''), 'prkRapat');
      var saya = p.saya, adaSaya = L.some(function (x) { return x.saya; });
      if (saya && !adaSaya) h += kotak(barisS({ urut: saya.urut, nama: div ? 'Divisimu' : 'Kamu', nilai: saya.nilai, saya: true }, sat, false, true), 'prkRapat');
    }
    h += hadiahS(d) + ket('Periode ' + esc(d.periode || 'Senin 06.00 – Senin 06.00') + '. Pimpinan dan penyetuju ACC tidak ikut papan staf.');
    lapis('Peringkat', sub, h);
  }
  function nmS(x, div) { return esc(div ? (x.saya ? 'Divisimu · ' : '') + (x.nama || '') : (x.saya ? 'Kamu · ' : '') + pendek(x.nama)); }
  function subS(x, div) { return esc(div ? (x.anggota ? x.anggota + ' orang' : '') : [x.peranLabel, x.hari ? x.hari + ' hari' : ''].filter(Boolean).join(' · ')); }
  function podiumS(T, sat, div) {
    var urut = [T[1], T[0], T[2]], tinggi = [72, 108, 50], no = [2, 1, 3], kls = [' dua', ' satu', ' tiga'];
    return '<div class="prkPodium">' + urut.map(function (x, i) {
      if (!x) return '<div class="prkPd"></div>';
      return '<div class="prkPd' + kls[i] + (x.saya ? ' saya' : '') + '">' + W.foto(x.nama) + '<b>' + nmS(x, div) + '</b><small>' + subS(x, div) + '</small><small>' + ang(x.nilai) + esc(sat) + '</small>' + (Number(x.poin) > 0 ? W.lencana('+' + ang(x.poin) + ' poin' + (div ? ' per orang' : ''), 'hijau') : '') + '<span class="prkBlok" style="height:' + tinggi[i] + 'px">' + no[i] + '</span></div>';
    }).join('') + '</div>';
  }
  function barisS(x, sat, hadir, div) {
    return '<div class="prkBrs' + (x.saya ? ' saya' : '') + '"><span class="rk">' + (hadir ? W.ikon('cek') : ang(x.urut)) + '</span>' + W.foto(x.nama) + '<div class="tx"><b>' + nmS(x, div) + '</b><small>' + subS(x, div) + (Number(x.poin) > 0 ? ' · +' + ang(x.poin) + ' poin' : '') + '</small></div>' + (hadir ? '' : '<span class="nil">' + ang(x.nilai) + '<small>' + esc(sat) + '</small></span>') + '</div>';
  }
  function hadiahS(d) {
    var H = d.hadiah || {}, t = H.top || [20, 15, 10];
    return kotakHadiah('Staf teladan 1 +' + t[0] + ', 2 +' + t[1] + ', 3 +' + t[2] + '. Divisi juara +' + (H.divisi || 10) + ' per anggota (hadir minimal 4 hari).');
  }
  function lupakan() { DATA = {}; DATA_S = {}; MATI = false; MODE = 'berjalan'; PAPAN = 'ritase'; PAPAN_S = 'staf'; JENIS = 'driver'; tutup(); }
  window.WHL_PERINGKAT = { buka: buka, tutup: tutup, lupakan: lupakan, mati: function () { return MATI && !bolehStaf(); }, _uji: { pendek: pendek, data: function () { return DATA; } } };
})();
