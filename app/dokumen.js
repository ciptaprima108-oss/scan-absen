/* WHL App — DOKUMEN KASBON & CICILAN (v3.15, kasbon-ttd-impor-15nov, Andro 15 Nov 2026).
 * Reza: "dokumen2nya bisa dicek dimana sama rekapannya". Untuk admin / pimpinan / Pak Fanza / Reza (hak dicek server).
 * KONTRAK (KONTRAK-APP.md, DASHBOARD api pusat):
 *   pusatKasbonDokumen [token, periode] -> {ok, periode, periodes, bolehStaf, ajuan[], rekap[], staf[] (bolehStaf), total, diambil} | {tolak:true}
 *   pusatKasbonRekapPdf [token, periode] -> {ok, nama, b64}
 *   pusatKasbonPdf [token, id] -> {ok, nama, b64}   (form / surat pernyataan + stempel verifikasi elektronik, dibuat server)
 * Excel (.xlsx) disusun di HP dari rekap[] / ajuan[] / staf[] (zip tanpa kompresi, tanpa library). Angka cuma di memori selama app terbuka.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, W = window.WHL_3D;
  var NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var CTX = null, lapisEl = null, H = null, galat = '', memuat = false, urutan = 0, periode = '', tab = 'ajuan', fStatus = 'semua', fJenis = 'semua', HAL = '', KUNCI = '', KLIK = null, AT = 0, DITOLAK = {};
  var SIMPAN = {}, AKUNKE = 0; /* bersih-bug-23des: naik tiap lupakan(), jawaban telat akun lama dibuang */
  var STATUS = { 'MENUNGGU ADMIN': ['kuning', 'Menunggu admin'], 'MENUNGGU PIMPINAN': ['kuning', 'Menunggu Pak Fanza'], DISETUJUI: ['hijau', 'Disetujui'], DITOLAK: ['merah', 'Ditolak'], BATAL: ['merah', 'BATAL'] };
  /* v3.18 kasbon-bukti-transfer-15nov: server baru mengirim buktiUrl (alur pimpinan dulu -> admin transfer + bukti) -> label baru; server lama -> label di atas */
  var STATUS_BARU = { 'MENUNGGU ADMIN': ['kuning', 'Siap ditransfer'], 'MENUNGGU PIMPINAN': ['kuning', 'Menunggu pimpinan'], DISETUJUI: ['hijau', 'Ditransfer'], DITOLAK: ['merah', 'Ditolak'], BATAL: ['merah', 'BATAL'] };
  function alurBaru() { return ((H && H.ajuan) || []).some(function (a) { return a && a.buktiUrl !== undefined; }); }
  function labelSt(a) { var w = (a.buktiUrl !== undefined ? STATUS_BARU : STATUS)[a.status] || ['abu', a.status]; if (a.buktiUrl !== undefined && a.status === 'DISETUJUI' && a.jenis === 'CICILAN HP') w = ['hijau', 'Disetujui']; return w; }
  function urlAman(u) { return /^https:\/\/[^\s"<>]+$/.test(String(u || '')) ? String(u) : ''; }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi(); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '−' : '') + 'Rp ' + Math.abs(n).toLocaleString('id-ID'); }
  function bulan(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? NB[+m[2] - 1] + ' ' + m[1] : String(p || ''); }
  function bulanPendek(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? NB[+m[2] - 1].slice(0, 3) + ' ' + m[1].slice(2) : String(p || ''); }
  function akun(S) { return String((S && (S.idProfil || S.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function serverPunya() { var X = API.Pusat; return !!(X.punya && X.punya('pusatKasbonDokumen')); }
  /* server belum punya flag dokumen di pusatGajiAkses: tampil untuk peran admin/pimpinan atau yang boleh rekap karyawan (Fanza, Reza);
     kalau server menjawab tolak, menu disembunyikan untuk akun itu */
  function boleh(S) {
    S = S || sesi(); if (!S || !S.user || S.user.peran === 'driver' || !serverPunya() || DITOLAK[akun(S)]) return false;
    var A = window.WHL_GAJI && window.WHL_GAJI.akses ? window.WHL_GAJI.akses(S) : null;
    return ['admin', 'pimpinan'].indexOf(S.user.peran) >= 0 || !!(A && A.bolehStaf);
  }

  function pasangGaya() {
    if (document.getElementById('dkGaya')) return;
    var st = document.createElement('style'); st.id = 'dkGaya';
    st.textContent = '.dkLapis .dkPutar .w3-ik{animation:dkPutar 1s linear infinite}@keyframes dkPutar{to{transform:rotate(360deg)}}html.hemat .dkPutar .w3-ik,html.diam .dkPutar .w3-ik{animation:none}.dkLapis .w3-isi.redup{opacity:.55}'
      + '.dkJ{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:18px 4px 10px;font-size:17px;font-weight:800}.dkJ small{font-size:13px;font-weight:700;color:var(--w3-rd)}.dkDl{font-size:17px;font-weight:800;margin:0 0 12px}.dkKet{font-size:13px;line-height:1.5;color:var(--w3-rd);font-weight:600;margin:4px 4px 14px}.dkKn{flex:none;text-align:right;font-weight:800;font-size:15.5px;white-space:nowrap;font-variant-numeric:tabular-nums}'
      + '.dkLapis .w3-tab button{display:flex;align-items:center;justify-content:center;gap:6px;padding:0 6px}.dkLapis .w3-tab button span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dkLapis .w3-tab em{flex:none;margin:0;min-width:20px;line-height:18px;padding:0 6px;box-sizing:border-box;text-align:center}@media(max-width:360px){.dkLapis .w3-tab button{gap:4px;padding:0 2px;font-size:12px}.dkLapis .w3-tab em{font-size:11px;min-width:17px;padding:0 4px;line-height:17px}}.dkDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px;margin-top:12px}.dkLapis input[type=date].w3-isian{-webkit-appearance:none;appearance:none;line-height:1.5;text-align:left;padding:12px 10px;min-width:0;width:100%;box-sizing:border-box}.dkLapis .w3-nominal p{margin-top:4px}.dkMt{margin-top:16px}@media(min-width:900px){.dkGrid{display:grid;grid-template-columns:1fr 1fr;gap:0 16px;align-items:start}}';
    document.head.appendChild(st);
  }
  /** gambar ulang layar. nama sama = tempat gulir tetap; tingkat naik = gerak maju, turun = mundur; arahTab +1/-1 = putar isi tab */
  function pasang(d, nama, tingkat, h, dari, arahTab) {
    var g = d.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, L = d._lay, fn = function () { d.innerHTML = h; };
    if (!L) fn(); else if (arahTab) W.pindahTab(d, fn, arahTab); else W.ganti(d, fn, { arah: L.n === nama || L.t === tingkat ? 'diam' : tingkat > L.t ? 'maju' : 'mundur', dari: dari });
    g = d.querySelector('.w3-gulir'); if (g && L && L.n === nama) g.scrollTop = y; else if (g && L && L.t === 9) g.scrollTop = 0;
    d._lay = { n: nama, t: tingkat }; W.paralaks(d);
  }
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) { pasangGaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis dkLapis w3-layar'; document.body.appendChild(lapisEl); requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); }); lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubahDk); }
    var dari = KLIK, at = AT, o = { kembali: 'data-d="kembali" data-w3-kembali' }, a = HAL === 'ajuan' && H ? (H.ajuan || []).filter(function (x) { return x.id === KUNCI; })[0] : null, g = HAL === 'driver' && H ? (H.rekap || []).filter(function (x) { return x.nama === KUNCI; })[0] : null; KLIK = null; AT = 0;
    if (a) {
      o.judul = a.jenis === 'CICILAN HP' ? 'Cicilan HP' : 'Kasbon'; o.kecil = a.id; o.pendek = 1;
      pasang(lapisEl, 'ajuan', 1, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi">' + isiAjuan(a) + '</main></div>' + W.bawah((bisaBatal(a) ? [{ t: 'Batalkan', jenis: 'kedua', attr: 'data-d="batal:' + esc(a.id) + '"' }] : []).concat([{ t: 'PDF ajuan', attr: 'data-d="pdf:' + esc(a.id) + '"' }])), dari); return;
    }
    if (g) {
      o.judul = g.nama; o.kecil = (g.lambung || '-') + (g.nik ? ' · ' + g.nik : ''); o.label = 'Potongan ' + bulan(H.periode); o.angkaHtml = W.rupiah(g.potongan); o.gambar = 'kasbon'; o.ikon = 'dokumen';
      pasang(lapisEl, 'driver', 1, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi w3-naik">' + isiDriver(g) + '</main></div>', dari); return;
    }
    if (HAL === 'ekspor' && EX && ujMtb()) { o.judul = 'Export ' + exLabel(); o.kecil = 'Dokumen Semua · ' + exTeks(); o.pendek = 1; pasang(lapisEl, 'ekspor', 1, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi">' + eksporHtml() + '</main></div>' + W.bawah([{ t: 'Excel', jenis: 'kedua', attr: 'data-d="exExcel"', mati: EX.jalan }, { t: EX.jalan ? 'Menyiapkan…' : 'PDF', attr: 'data-d="exPdf"', mati: EX.jalan }]), dari); return; } /* dokumen-semua-mtb-22des */
    var nr = HAL === 'nota' && NT.D && kjm() ? kjm().cari(KUNCI) : null;
    if (nr) { o.judul = 'Rincian nota'; o.kecil = nr.kode || kjm().nama[nr.t] || nr.t; o.pendek = 1; pasang(lapisEl, 'nota', 1, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi">' + kjm().rinci(nr) + '</main></div>', dari); return; }
    HAL = KUNCI = ''; o.judul = 'Dokumen kasbon dan cicilan'; o.kecil = 'Arsip dan rekap'; o.gambar = 'dokKasbon'; o.ikon = 'dokumen'; if (ujMtb()) { o.judul = 'Dokumen Semua'; o.kecil = 'Kasbon, UJ, Nota'; } /* dokumen-semua-mtb-22des (dulu Riwayat MURATARA) */
    o.label = !H ? 'Dokumen' : (tab === 'rekap' ? 'Total potongan ' : 'Ajuan ') + bulan(H.periode); o.angkaHtml = !H ? '<b>-</b>' : tab === 'rekap' ? W.rupiah((H.total || {}).potongan) : '<b>' + (H.ajuan || []).length + '</b>';
    if (H && tab === 'rekap') o.ketHtml = ((H.total || {}).orang || 0) + ' driver';
    if (ujMtb() && tab === 'uj') { var Rq = UJ.H ? UJ.H.ringkas : null; o.label = 'UJ belum setor'; ujRentangTeks(); o.angkaHtml = Rq ? W.rupiah(Rq.belumUj) : '<b>-</b>'; o.ketHtml = Rq ? Rq.belum + ' dari ' + Rq.trip + ' UJ belum setor' : ''; } /* riwayat-mtb-21des tahap 2 */
    if (ujMtb() && tab === 'nota') notaKepala(o); /* dokumen-semua-mtb-22des */
    if (ujMtb() && tab === 'gaji') { o.label = 'Gaji driver per driver dan per unit'; o.angkaHtml = '<b>Gaji</b>'; o.ketHtml = ''; } /* gaji-mtb-21des */
    o.kananHtml = '<button type="button" class="w3-bulat' + (memuat ? ' dkPutar' : '') + '" data-d="segar" aria-label="Muat ulang">' + W.ikon('segar') + '</button>';
    pasang(lapisEl, 'utama' + tab, 0, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi w3-naik' + (memuat && H ? ' redup' : '') + '">' + isi() + '</main></div>' + (H && tab === 'rekap' ? W.bawah([{ t: 'Excel', jenis: 'kedua', attr: 'data-d="excel"' }, { t: 'CSV', jenis: 'kedua', attr: 'data-d="csv"' }, { t: 'PDF rekap', attr: 'data-d="rekapPdf"' }]) : ujMtb() && H && tab !== 'gaji' ? W.bawah(exTombol()) /* dokumen-semua-mtb-22des */ : H && tab === 'ajuan' && riwayatMtb() ? W.bawah([{ t: 'Excel riwayat', jenis: 'kedua', attr: 'data-d="exRiwayat"' }, { t: 'PDF bukti kasbon', attr: 'data-d="pdfGabung"', mati: RW.jalan }]) : H && tab === 'uj' && ujMtb() && UJ.H ? W.bawah([{ t: 'Excel UJ', jenis: 'kedua', attr: 'data-d="ujExcel"' }, { t: 'PDF UJ', attr: 'data-d="ujPdf"', mati: UJ.pdf }]) : '') /* kasbon-dokumen-mtb-21des + riwayat-mtb-21des tahap 2 */, dari, at);
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); }
  function buka(ctx) { CTX = ctx || CTX; if (!boleh()) { roti('Dokumen kasbon khusus admin / pimpinan.'); return; } HAL = ''; lapis(); muat(false); }
  function muat(paksa) {
    var k = periode || 'KINI', saya = ++urutan;
    if (!paksa && SIMPAN[k] && Date.now() - SIMPAN[k].t < 5 * 60000) { H = SIMPAN[k].h; galat = ''; memuat = false; lapis(); return; }
    memuat = true; galat = ''; lapis();
    API.Pusat.kasbonDokumen(sesi(), periode).then(function (h) {
      if (saya !== urutan) return; memuat = false;
      if (h && h.login === false) { galat = 'Sesi habis. Keluar lalu masuk lagi.'; H = null; }
      else if (h && h.tolak) { galat = h.pesan || 'Khusus admin / pimpinan.'; H = null; DITOLAK[akun(sesi())] = true; if (CTX && CTX.perbarui) CTX.perbarui(); }
      else if (!h || !h.ok) galat = (h && h.pesan) || 'Dokumen belum bisa dimuat.';
      else { H = h; periode = h.periode; SIMPAN[periode] = SIMPAN[k] = { t: Date.now(), h: h }; }
      if (lapisEl) lapis();
    }, function (e) { if (saya !== urutan) return; memuat = false; galat = String((e && e.message) || 'Gagal memuat.'); if (lapisEl) lapis(); });
  }

  function saringAjuan() { return ((H && H.ajuan) || []).filter(cocokSaring); }
  function cocokSaring(a) {
    {
      if (fStatus === 'admin' && a.status !== 'MENUNGGU ADMIN') return false;
      if (fStatus === 'pimpinan' && a.status !== 'MENUNGGU PIMPINAN') return false;
      if (fStatus === 'setuju' && a.status !== 'DISETUJUI') return false;
      if (fStatus === 'tolak' && a.status !== 'DITOLAK') return false;
      if (fJenis === 'kasbon' && a.jenis !== 'KASBON') return false;
      if (fJenis === 'hp' && a.jenis !== 'CICILAN HP') return false;
      if (fJenis === 'karyawan' && a.untuk !== 'KARYAWAN') return false;
      return true;
    }
  }
  function chip(grup, nilai, label, aktif) { return { t: label, on: aktif === nilai, attr: 'data-d="' + grup + ':' + nilai + '"' }; }
  function kotak(h, j) { return '<div class="w3-kotak" data-w3u>' + (j ? '<h2 class="dkDl">' + j + '</h2>' : '') + h + '</div>'; }
  function lenc(a) { var w = labelSt(a); return [w[1], w[0] === 'kuning' ? '' : w[0]]; }
  function bisaBatal(a) { return !!(H.bolehBatal && window.WHL_KASBON && window.WHL_KASBON.bisaBatal && window.WHL_KASBON.bisaBatal(a, true)); }
  function struk(L, j) { return W.struk(L, j).split('class="rinc"').join('class="rinc tetap"'); }
  function isi() {
    if (ujMtb() && tab === 'rekap') tab = 'ajuan'; /* dokumen-semua-mtb-22des: tab Potongan disembunyikan */
    var h = '', per = (H && H.periodes) || [];
    if (per.length && !ujMtb() && tab !== 'uj' && tab !== 'nota' && tab !== 'gaji') h += W.chip(per.slice(0, 6).map(function (p) { return chip('per', p, bulanPendek(p), H.periode); }));
    if (galat && !H) return h + W.gagal({ judul: 'Dokumen belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-d="ulang"' } });
    if (!H) return h + W.memuat(4);
    if (galat) h += W.pesan('awas', galat);
    var A = H.ajuan || [];
    h += W.tab(tabDaftar(A), tabIndeks()) + '<div class="w3-kubus"><div>';
    if (ujMtb() && per.length && tab === 'ajuan') h += W.chip(per.slice(0, 6).map(function (p) { return chip('per', p, bulanPendek(p), H.periode); })); /* dokumen-semua-mtb-22des: bulan di bawah tab */ /* riwayat-mtb-21des tahap 2: MURATARA + Uang jalan + Nota */
    if (tab === 'rekap') return h + rekapHtml() + '</div></div>';
    if (tab === 'uj' && ujMtb()) return h + ujHtml() + '</div></div>'; /* riwayat-mtb-21des tahap 2 */
    if (tab === 'nota' && ujMtb()) return h + notaHtml() + '</div></div>';
    if (tab === 'gaji' && ujMtb()) return h + gajiMtbHtml() + '</div></div>'; /* gaji-mtb-21des */
    h += W.chip([chip('st', 'semua', 'Semua status', fStatus)].concat(alurBaru() ? [chip('st', 'pimpinan', 'Menunggu pimpinan', fStatus), chip('st', 'admin', 'Siap ditransfer', fStatus), chip('st', 'setuju', 'Ditransfer', fStatus)]
      : [chip('st', 'admin', 'Menunggu admin', fStatus), chip('st', 'pimpinan', 'Menunggu Pak Fanza', fStatus), chip('st', 'setuju', 'Disetujui', fStatus)], [chip('st', 'tolak', 'Ditolak', fStatus)]));
    h += W.chip([chip('jn', 'semua', 'Semua jenis', fJenis), chip('jn', 'kasbon', 'Kasbon', fJenis), chip('jn', 'hp', 'Cicilan HP', fJenis)].concat(H.bolehStaf ? [chip('jn', 'karyawan', 'Karyawan', fJenis)] : []));
    var L = saringAjuan();
    h += '<div class="dkJ"><span>' + esc(bulan(H.periode)) + '</span><small>' + L.length + (L.length !== A.length ? ' dari ' + A.length : '') + ' ajuan</small></div>' + (riwayatMtb() ? kotakRiwayat() : ''); /* kasbon-dokumen-mtb-21des */
    if (!L.length) return h + W.kosong({ gambar: 'dokKasbon', ikon: 'dokumen', judul: A.length ? 'Tidak ada yang cocok' : 'Belum ada ajuan', ket: A.length ? 'Ganti saringan status atau jenis.' : 'di bulan ini' }) + '</div></div>';
    return h + '<div class="w3-kisi">' + L.map(function (a) {
      return W.kartu({ attr: 'data-d="rinci:' + esc(a.id) + '"', nama: a.nama, ket: (a.jenis === 'CICILAN HP' ? 'Cicilan HP · ' + (a.barang || '') : 'Kasbon' + (a.alasan ? ' · ' + a.alasan : '')) + (a.untuk === 'KARYAWAN' ? ' · karyawan' : ''), angkaHtml: W.rupiah(a.nominal), lencana: lenc(a), isiHtml: '<small class="dkKet" style="display:block;margin:4px 0 0">' + esc(a.id) + ' · ' + esc(a.waktu) + (a.lambung ? ' · ' + esc(a.lambung) : '') + '</small>' });
    }).join('') + '</div></div></div>';
  }
  function isiAjuan(a) {
    var hp = a.jenis === 'CICILAN HP', baru = a.buktiUrl !== undefined, st = lenc(a), ub = urlAman(a.buktiUrl), uf = urlAman(a.fotoDriverUrl), J = [['Diajukan', a.pengaju, a.waktu]], ad = ['ACC admin', a.accAdmin, a.accAdminWaktu], pi = [baru ? 'ACC pimpinan' : 'ACC Pak Fanza', a.accPimpinan, a.accPimpinanWaktu];
    (baru ? [pi, ad] : [ad, pi]).forEach(function (x) { if (x[1]) J.push(x); }); if (a.buktiWaktu || a.buktiOleh) J.push(['Ditransfer', a.buktiOleh, a.buktiWaktu]);
    return '<div class="w3-kotak w3-nominal" data-w3u>' + W.lencana(st[0], st[1]) + W.rupiah(a.nominal) + '<p>' + esc(a.nama) + '</p><small>' + esc((a.untuk === 'KARYAWAN' ? 'Karyawan' : 'Driver') + (a.lambung ? ' · ' + a.lambung : '')) + '</small></div>'
      + (a.status === 'DITOLAK' ? W.pesan('salah', 'Ditolak', esc(a.alasanTolak || '-')) : '') + (a.status === 'BATAL' ? W.pesan('salah', 'Dibatalkan' + (a.batalOleh ? ' oleh ' + a.batalOleh : ''), esc(a.batalWaktu || '') + (a.alasanBatal ? '<br>Alasan: ' + esc(a.alasanBatal) : '')) : '')
      + '<div class="dkGrid">' + kotak(struk((hp ? [['HP', esc(a.barang)], ['Cicilan', esc(a.tenor) + 'x ' + rp(a.perBulan)]].concat(a.mulai ? [['Mulai', esc(bulan(a.mulai))]] : []) : [['Alasan', esc(a.alasan || '-')]]).concat(a.idTercatat ? [['Tercatat', esc(a.idTercatat)]] : []).concat(a.rekSamar ? [['Rekening', esc(samarRek(a.rekSamar))]] : [])), 'Isi ajuan')
      + kotak(W.struk(J.map(function (x) { return [x[0], esc(x[1] || '-') + (x[2] ? '<small style="display:block;font-weight:600;font-size:12.5px;color:var(--w3-rd)">' + esc(x[2]) + '</small>' : '')]; })) + (a.alasanTanpaBukti ? '<p class="dkKet" style="margin:10px 0 0">Tanpa bukti: ' + esc(a.alasanTanpaBukti) + '</p>' : ''), 'Perjalanan ajuan') + '</div>'
      + (ub ? W.baris({ attr: 'data-d="url:' + esc(a.id) + ':bukti"', nama: 'Bukti transfer', ket: 'Ketuk untuk melihat', ikon: 'dokumen', kananHtml: W.ikon('kanan') }) : '') + (uf ? W.baris({ attr: 'data-d="url:' + esc(a.id) + ':foto"', nama: 'Foto driver', ket: 'Ketuk untuk melihat', ikon: 'profil', kananHtml: W.ikon('kanan') }) : '');
  }
  function terpotong(x) { var j = (Number(x.dipotong) || 0) + (Number(x.terbawa) || 0); return j > 0 ? '<div class="dkMt">' + W.meter({ persen: x.dipotong / j * 100, kiri: 'Terpotong ' + rp(x.dipotong), kanan: Math.round(x.dipotong / j * 100) + '%', warna: '#17a06a' }) + '<p class="dkKet" style="margin:10px 0 0">Terbawa ke bulan depan <b>' + rp(x.terbawa) + '</b></p></div>' : ''; }
  function ringkas(n) { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : W.ribu(n); }
  function susunan(x) { return W.donat([{ n: x.kasbon, l: 'Kasbon bulan ini', t: ringkas(x.kasbon) }, { n: x.kasbonMasuk, l: 'Terbawa bulan lalu', t: ringkas(x.kasbonMasuk) }, { n: x.cicilan, l: 'Cicilan HP', t: ringkas(x.cicilan) }], { tengah: ringkas(x.potongan), ket: 'potongan', judul: 'Susunan potongan' }); }
  function rekapHtml() {
    var Rk = H.rekap || [], T = H.total || {}, g = susunan(T), h = g ? '<div class="dkGrid">' + kotak(g, 'Susunan potongan') + kotak(struk([['Kasbon bulan ini', rp(T.kasbon)], ['Terbawa bulan lalu', rp(T.kasbonMasuk)], ['Cicilan HP', rp(T.cicilan)]], ['Total potongan', rp(T.potongan)]) + terpotong(T), 'Terpotong dan terbawa') + '</div>' : '';
    h += '<div class="dkJ"><span>Per driver</span><small>' + Rk.length + ' orang</small></div>';
    if (!Rk.length) h += W.kosong({ gambar: 'dokKasbon', ikon: 'dokumen', judul: 'Belum ada potongan', ket: 'di bulan ini' });
    h += '<div class="w3-kisi">' + Rk.map(function (o) { return W.baris({ attr: 'data-d="buka:' + esc(o.nama) + '"', nama: o.nama, ket: (o.lambung || '-') + (o.nik ? ' · ' + o.nik : ''), kananHtml: '<span class="dkKn">' + rp(o.potongan) + '</span>' }); }).join('') + '</div>';
    if (H.bolehStaf && (H.staf || []).length) h += '<div class="dkJ"><span>Cicilan karyawan</span><small>' + H.staf.length + ' orang</small></div><div class="w3-kisi">' + H.staf.map(function (c) { return W.baris({ nama: c.nama, ket: c.barang + (c.ke ? ' ' + c.ke + '/' + c.n : ''), kananHtml: '<span class="dkKn">' + rp(c.potong) + '</span>' }); }).join('') + '</div>';
    return h + '<div class="dkKet" style="margin-top:14px">Excel berisi lembar Rekap driver, Ajuan' + (H.bolehStaf ? ', dan Cicilan karyawan' : '') + '. Diambil ' + esc(H.diambil || '-') + '.</div>';
  }
  function isiDriver(o) {
    var g = susunan(o), K = (o.kasbonRinci || []), C = (o.cicilanRinci || []);
    return '<div class="dkGrid">' + (g ? kotak(g, 'Susunan potongan') : '') + kotak(struk([['Kasbon bulan ini', rp(o.kasbon)], ['Terbawa bulan lalu', rp(o.kasbonMasuk)], ['Cicilan HP', rp(o.cicilan)]], ['Total potongan', rp(o.potongan)]) + terpotong(o), 'Terpotong dan terbawa')
      + (K.length ? kotak(struk(K.map(function (x) { return [(x.tgl || '') + ' ' + (x.jenis || ''), rp(x.jumlah)]; })), 'Catatan kasbon') : '') + (C.length ? kotak(struk(C.map(function (c) { return [c.barang + ' ke-' + c.ke + '/' + c.n, rp(c.potong)]; })), 'Cicilan HP') : '') + '</div>';
  }

  /* ---------- berkas: PDF dari server, Excel dibuat di HP ---------- */
  function simpanBerkas(nama, b64, mime) {
    if (window.WHL_BERKAS) { window.WHL_BERKAS.buka(nama, b64, mime).catch(function (e) { roti(e.message); }); return; } /* v3.20: PDF / Excel / CSV di dalam app */
    var a = window.AndroidDownloader;
    if (a && typeof a.simpanFile === 'function') { a.simpanFile(nama, b64, mime); return; }
    try {
      var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([u8], { type: mime })), l = document.createElement('a');
      if (/pdf/.test(mime)) { var w = window.open(url, '_blank'); if (w) { setTimeout(function () { URL.revokeObjectURL(url); }, 120000); return; } }
      l.href = url; l.download = nama; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
    } catch (e) { roti('Berkas tidak bisa dibuka: ' + e.message); }
  }
  function ambilPdf(janji) { roti('Menyiapkan PDF…'); janji.then(function (h) { if (!h || !h.ok) { roti((h && h.pesan) || 'PDF belum bisa dibuat.'); return; } simpanBerkas(h.nama || 'dokumen.pdf', h.b64, 'application/pdf'); }, function (e) { roti(String((e && e.message) || 'Gagal mengambil PDF.')); }); }

  /* XLSX minimal: zip "stored" + CRC32, sel teks inlineStr, sel angka n. Baris pertama tebal (style 1). */
  var CRC = null;
  function crc32(u8) { if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } var x = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) x = CRC[(x ^ u8[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), bag = [], pusat = [], ofs = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; } function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var nm = enc.encode(f[0]), d = enc.encode(f[1]), c = crc32(d);
      var lok = [].concat(u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(c), u32(d.length), u32(d.length), u16(nm.length), u16(0));
      bag.push(new Uint8Array(lok), nm, d);
      pusat.push([].concat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(c), u32(d.length), u32(d.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(ofs)), nm);
      ofs += lok.length + nm.length + d.length;
    });
    var cdLen = 0, cd = []; pusat.forEach(function (p) { var a = Array.isArray(p) ? new Uint8Array(p) : p; cd.push(a); cdLen += a.length; });
    var akhir = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdLen), u32(ofs), u16(0)));
    var semua = bag.concat(cd, [akhir]), tot = semua.reduce(function (s, a) { return s + a.length; }, 0), out = new Uint8Array(tot), p = 0;
    semua.forEach(function (a) { out.set(a, p); p += a.length; });
    return out;
  }
  function xmlEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kolom(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function lembar(baris) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
      + baris.map(function (r, i) { return '<row r="' + (i + 1) + '">' + r.map(function (v, j) { var ref = kolom(j) + (i + 1), st = i === 0 ? ' s="1"' : '';
        /* v3.18: sel tautan {url, teks} -> rumus =HYPERLINK("url","teks") + nilai tersimpan teks */
        if (v && typeof v === 'object' && v.url) { var fu = String(v.url).replace(/"/g, '""'), ft = String(v.teks || 'Buka').replace(/"/g, '""'); return '<c r="' + ref + '" t="str"><f>' + xmlEsc('HYPERLINK("' + fu + '","' + ft + '")') + '</f><v>' + xmlEsc(v.teks || 'Buka') + '</v></c>'; }
        if (v && typeof v === 'object') v = '';
        return typeof v === 'number' && isFinite(v) ? '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>' : '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>'; }).join('') + '</row>'; }).join('')
      + '</sheetData></worksheet>';
  }
  function xlsx(sheets) {
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
      + sheets.map(function (s, i) { return '<sheet name="' + xmlEsc(s[0]) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>';
    var wbr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('')
      + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    var sty = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>'
      + '<cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>';
    var f = [['[Content_Types].xml', ct], ['_rels/.rels', rels], ['xl/workbook.xml', wb], ['xl/_rels/workbook.xml.rels', wbr], ['xl/styles.xml', sty]];
    sheets.forEach(function (s, i) { f.push(['xl/worksheets/sheet' + (i + 1) + '.xml', lembar(s[1])]); });
    return zip(f);
  }
  function keB64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function bukuExcel() {
    var Rk = (H.rekap || []).map(function (o, i) { return [i + 1, o.nama, o.nik || '', o.lambung || '', o.kasbon || 0, o.kasbonMasuk || 0, o.cicilan || 0, o.potongan || 0, o.dipotong || 0, o.terbawa || 0]; }), T = H.total || {};
    var sh = [['Rekap driver', [['No', 'Driver', 'NIK', 'Lambung', 'Kasbon bulan ini', 'Terbawa bulan lalu', 'Cicilan HP', 'Total potongan', 'Terpotong', 'Terbawa ke bulan depan']].concat(Rk, [['', 'TOTAL ' + (T.orang || Rk.length) + ' driver', '', '', T.kasbon || 0, T.kasbonMasuk || 0, T.cicilan || 0, T.potongan || 0, T.dipotong || 0, T.terbawa || 0]])],
      ['Ajuan', [['ID', 'Waktu', 'Untuk', 'Nama', 'NIK/NRP', 'Lambung', 'Jenis', 'Nominal', 'Alasan / HP', 'Tenor', 'Per bulan', 'Mulai', 'Pengaju', 'Status', 'ACC admin', alurBaru() ? 'ACC pimpinan' : 'ACC Pak Fanza', 'Alasan tolak', 'ID tercatat', 'Bukti transfer', 'Waktu transfer', 'Admin transfer', 'Alasan tanpa bukti', 'Foto driver']].concat((H.ajuan || []).map(function (a) {
        var ub = urlAman(a.buktiUrl), uf = urlAman(a.fotoDriverUrl);
        return [a.id, a.waktu, a.untuk, a.nama, a.nik || '', a.lambung || '', a.jenis, Number(a.nominal) || 0, a.jenis === 'CICILAN HP' ? a.barang : a.alasan, a.tenor === '' ? '' : Number(a.tenor) || '', Number(a.perBulan) || '', a.mulai || '', a.pengaju, a.status,
          a.accAdmin ? a.accAdmin + ' ' + (a.accAdminWaktu || '') : '', a.accPimpinan ? a.accPimpinan + ' ' + (a.accPimpinanWaktu || '') : '', a.alasanTolak || '', a.idTercatat || '',
          ub ? { url: ub, teks: 'Lihat bukti' } : '', a.buktiWaktu || '', a.buktiOleh || '', a.alasanTanpaBukti || '', uf ? { url: uf, teks: 'Lihat foto' } : ''];
      }))]];
    if (H.bolehStaf && (H.staf || []).length) sh.push(['Cicilan karyawan', [['Nama', 'NRP', 'Jabatan', 'HP', 'Harga', 'Tenor', 'Per bulan', 'Mulai', 'Ke', 'Potong bulan ini', 'Sisa utang', 'Status']].concat(H.staf.map(function (c) { return [c.nama, c.nrp, c.jabatan || '', c.barang, Number(c.harga) || 0, Number(c.tenor) || 0, Number(c.perBulan) || 0, c.mulai || '', c.ke ? c.ke + '/' + c.n : '', Number(c.potong) || 0, Number(c.sisa) || 0, c.status]; }))]);
    return xlsx(sh);
  }
  function excel() {
    try { var u8 = bukuExcel(); simpanBerkas('Rekap Kasbon & Cicilan HP - ' + bulan(H.periode) + '.xlsx', keB64(u8), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); roti('Excel disiapkan.'); }
    catch (e) { roti('Excel gagal dibuat: ' + e.message); }
  }

  /* CSV rekap driver (pemisah ; supaya Excel Indonesia langsung rapi, BOM UTF-8) */
  function teksCsv() {
    var T = H.total || {}, q = function (v) { v = v == null ? '' : String(v); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var B = [['No', 'Driver', 'NIK', 'Lambung', 'Kasbon bulan ini', 'Terbawa bulan lalu', 'Cicilan HP', 'Total potongan', 'Terpotong', 'Terbawa ke bulan depan']]
      .concat((H.rekap || []).map(function (o, i) { return [i + 1, o.nama, o.nik || '', o.lambung || '', o.kasbon || 0, o.kasbonMasuk || 0, o.cicilan || 0, o.potongan || 0, o.dipotong || 0, o.terbawa || 0]; }))
      .concat([['', 'TOTAL', '', '', T.kasbon || 0, T.kasbonMasuk || 0, T.cicilan || 0, T.potongan || 0, T.dipotong || 0, T.terbawa || 0]]);
    return '﻿' + B.map(function (r) { return r.map(q).join(';'); }).join('\r\n') + '\r\n';
  }
  function csv() {
    try { var u8 = new TextEncoder().encode(teksCsv()); simpanBerkas('Rekap Kasbon & Cicilan HP - ' + bulan(H.periode) + '.csv', keB64(u8), 'text/csv'); roti('CSV disiapkan.'); }
    catch (e) { roti('CSV gagal dibuat: ' + e.message); }
  }
  /* ---------- kasbon-dokumen-mtb-21des: RIWAYAT KASBON MURATARA (Reza: "samakan cak di servo yang bisa di export lewat input DO ... langsung kamu masukin ke Aplikasi")
   * Hanya kalau server punya pusatKasbonPdfGabung (DASHBOARD MURATARA). Tab Ajuan: PDF bukti kasbon (dokumen A4 SERVO, 1 halaman per kasbon,
   * + bukti TF + foto driver) dan Excel riwayat (kolom = export kasbon Input DO SERVO), mengikuti saringan bulan / status / jenis di layar.
   * Berkas langsung disimpan (WHL_EKSPOR.simpan, pola SERVO). Rekening selalu disamarkan. ---------- */
  var RW = { jalan: false, sisa: [], per: '', siap: null };
  function riwayatMtb() { var X = API.Pusat; return !!(X && X.punya && X.punya('pusatKasbonPdfGabung')); }
  function samarRek(s) { return String(s || '').replace(/\d(?=\d{4})/g, '*'); }
  function stRiwayat(a) { if (a.jenis === 'CICILAN HP') return a.status; if (a.status === 'MENUNGGU ADMIN' && a.accPimpinan) return 'SIAP DITRANSFER'; if (a.status === 'DISETUJUI' && urlAman(a.buktiUrl)) return 'DISETUJUI · DITRANSFER'; return a.status; }
  function daftarPdf() { return saringAjuan().filter(function (a) { return a.jenis === 'KASBON'; }).map(function (a) { return a.id; }); }
  function kotakRiwayat() {
    if (RW.jalan) return W.pesan('awas', 'Menyusun PDF bukti kasbon…', 'Bukti transfer dan foto driver ikut dimasukkan. Bisa 30-90 detik, jangan tutup app.');
    if (RW.siap) return W.pesan('baik', 'Berkas siap', esc(RW.siap.nama), '<button type="button" class="w3-utama" data-d="simpanUlang" style="margin-top:8px">Simpan / kirim</button>');
    if (RW.sisa.length && RW.per === H.periode) return W.pesan('awas', 'PDF dipecah', RW.sisa.length + ' kasbon lagi belum masuk berkas (foto banyak).', '<button type="button" class="w3-utama" data-d="pdfLanjut" style="margin-top:8px">PDF bagian berikut</button>');
    if (ujMtb()) return '<p class="dkKet">Export kasbon: <b>PDF bukti kasbon</b> (1 halaman per kasbon + bukti transfer + foto driver) dan <b>Excel riwayat</b>, pilih hari / minggu / bulan / rentang. Ikut saringan status dan jenis di atas. Rekening disamarkan.</p>'; /* dokumen-semua-mtb-22des */
    return '<p class="dkKet">Riwayat kasbon: <b>PDF bukti kasbon</b> (1 halaman per kasbon + bukti transfer + foto driver) dan <b>Excel riwayat</b> mengikuti saringan di atas. Rekening disamarkan.</p>';
  }
  function simpanLangsung(nama, b64, mime) {
    var E = window.WHL_EKSPOR;
    if (!E || !E.simpan) { simpanBerkas(nama, b64, mime); return; }
    E.simpan(nama, b64, mime).then(function (r) {
      if (r === 'ketuk') { RW.siap = { nama: nama, b64: b64, mime: mime }; roti('Ketuk "Simpan / kirim" untuk menyimpan berkas.'); if (lapisEl) lapis(); }
      else if (r !== 'batal') roti('Berkas disimpan: ' + nama);
    }, function (e) { roti(String((e && e.message) || 'Berkas tidak bisa disimpan.')); });
  }
  function pdfGabung(ids) {
    var ak = AKUNKE; /* bersih-bug-23des */
    ids = (ids || []).slice(); if (!ids.length) { roti('Tidak ada kasbon di saringan ini (cicilan HP tidak ikut).'); return; }
    var kirim = ids.slice(0, 30), antre = ids.slice(30), per = H.periode, S = sesi();
    RW.jalan = true; RW.per = per; RW.siap = null; lapis(); roti('Menyusun ' + kirim.length + ' dokumen kasbon…');
    API.Pusat.panggil('pusatKasbonPdfGabung', [S && S.tokenPusat, per, kirim.join(',')], 240000).then(function (h) {
      if (ak !== AKUNKE) return; RW.jalan = false;
      if (!h || !h.ok) { roti((h && h.pesan) || 'PDF bukti kasbon belum bisa dibuat.'); if (lapisEl) lapis(); return; }
      RW.sisa = (h.sisa ? String(h.sisa).split(',') : []).concat(antre);
      if (lapisEl) lapis(); simpanLangsung(h.nama || 'BUKTI KASBON.pdf', h.b64, 'application/pdf');
    }, function (e) { if (ak !== AKUNKE) return; RW.jalan = false; roti(String((e && e.message) || 'Gagal membuat PDF.')); if (lapisEl) lapis(); });
  }
  function bukuRiwayat() { return xlsx([['Riwayat kasbon', barisRiwayat(saringAjuan())]]); }
  function barisRiwayat(L) {
    var tn = 0;
    var B = [['Waktu', 'ID', 'Nama', 'NIK', 'Lambung', 'Jenis', 'Nominal', 'Keterangan / HP', 'Pengaju', 'Status', 'ACC admin', 'ACC pimpinan', 'Ditolak', 'Rekening (samar)', 'Bukti transfer', 'Waktu transfer', 'Admin transfer', 'Foto driver']];
    L.forEach(function (a) {
      var ub = urlAman(a.buktiUrl), uf = urlAman(a.fotoDriverUrl), hp = a.jenis === 'CICILAN HP';
      if (a.status !== 'BATAL') tn += Number(a.nominal) || 0;
      B.push([a.waktu || '', a.id, (a.nama || '') + (a.untuk === 'KARYAWAN' ? ' (karyawan)' : ''), a.nik || '', (a.untuk === 'KARYAWAN' ? a.jabatan : a.lambung) || '', a.jenis || '', Number(a.nominal) || 0,
        hp ? (a.barang || '') + (a.tenor ? ' · ' + a.tenor + 'x ' + rp(a.perBulan) : '') + (a.mulai ? ' · mulai ' + bulan(a.mulai) : '') : (a.alasan || ''),
        a.pengaju || '', stRiwayat(a), a.accAdmin ? a.accAdmin + ' ' + (a.accAdminWaktu || '') : '', a.accPimpinan ? a.accPimpinan + ' ' + (a.accPimpinanWaktu || '') : (!hp && !a.perluPimpinan ? 'tidak diperlukan (kasbon kecil)' : ''),
        a.status === 'DITOLAK' ? (a.ditolakOleh ? a.ditolakOleh + ': ' : '') + (a.alasanTolak || '') : a.status === 'BATAL' ? 'BATAL ' + (a.batalOleh || '') + ': ' + (a.alasanBatal || '') : '',
        samarRek(a.rekSamar), ub ? { url: ub, teks: 'Lihat bukti transfer' } : '', ub ? a.buktiWaktu || '' : '', ub ? a.buktiOleh || '' : '', uf ? { url: uf, teks: 'Lihat foto driver' } : '']);
    });
    B.push(['TOTAL ' + L.length + ' ajuan', '', '', '', '', '', tn, '', '', '', '', '', '', '', '', '', '', '']);
    return B;
  }
  function excelRiwayat() {
    try { simpanLangsung('Riwayat Kasbon MURATARA - ' + bulan(H.periode) + '.xlsx', keB64(bukuRiwayat()), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }
    catch (e) { roti('Excel gagal dibuat: ' + e.message); }
  }
  /* ---------- riwayat-mtb-21des TAHAP 2: RIWAYAT UANG JALAN MURATARA (Reza: "berapa driver ambil UJ trus brapa yang udh setor brapa yang belum")
   * Hanya kalau server punya pusatUjRiwayat (DASHBOARD MURATARA). Tab "Uang jalan": ringkasan + per driver / per unit / daftar belum setor,
   * rentang tanggal ambil UJ, sumber "UJ dari antrean" (bawaan, sama dengan Administrasi MTB) atau "Semua trip". Sudah setor = status SELESAI Input DO.
   * Tab "Nota" membuka layar Kas Jasa yang sudah ada (nota jasa CPS + kas WHL, lihat bukti, export). ---------- */
  var UJ = { dari: '', sampai: '', rj: 'bulan', semua: false, H: null, memuat: false, galat: '', lihat: 'driver', pdf: false, urut: 0 }, TABS = ['ajuan', 'rekap', 'uj', 'nota', 'gaji'], tabLalu = 'ajuan'; /* gaji-mtb-21des: + tab Gaji */
  function ujMtb() { var X = API.Pusat; return !!(X && X.punya && X.punya('pusatUjRiwayat')); }
  function tabDaftar(A) { var L = [{ t: 'Ajuan', n: A.length || '', attr: 'data-d="tab:ajuan"' }, { t: 'Rekap potongan', attr: 'data-d="tab:rekap"' }]; return ujMtb() ? [{ t: 'Kasbon', n: A.length || '', attr: 'data-d="tab:ajuan"' }, { t: 'UJ', attr: 'data-d="tab:uj"' }, { t: 'Nota', attr: 'data-d="tab:nota"' }] /* dokumen-semua-mtb-22des: tanpa Potongan */.concat(window.WHL_GAJIMTB ? [{ t: 'Gaji', attr: 'data-d="tab:gaji"' }] : []) : L; } /* gaji-mtb-21des */
  function tabIndeks() { var i = (ujMtb() ? TABS_MTB : TABS).indexOf(tab); return ujMtb() ? Math.max(0, i) : (tab === 'rekap' ? 1 : 0); }
  function hariIniW() { return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10); }
  function geserTgl(t, n) { return new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10) + n)).toISOString().slice(0, 10); }
  function ujRentang(j) { var h = hariIniW(); if (j === 'hari') return [h, h]; if (j === '7') return [geserTgl(h, -6), h]; if (j === 'lalu') { var a = geserTgl(h.slice(0, 8) + '01', -1); return [a.slice(0, 8) + '01', a]; } return [h.slice(0, 8) + '01', h]; }
  function tglIndo(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(s || ''); }
  function ujRentangTeks() { if (!UJ.dari) { var r = ujRentang(UJ.rj); UJ.dari = r[0]; UJ.sampai = r[1]; } return UJ.dari === UJ.sampai ? tglIndo(UJ.dari) : tglIndo(UJ.dari) + ' - ' + tglIndo(UJ.sampai); }
  function muatUj() {
    ujRentangTeks(); var saya = ++UJ.urut, S = sesi(); UJ.memuat = true; UJ.galat = ''; if (lapisEl) lapis();
    API.Pusat.panggil('pusatUjRiwayat', [S && S.tokenPusat, UJ.dari, UJ.sampai, UJ.semua], 90000).then(function (h) {
      if (saya !== UJ.urut) return; UJ.memuat = false;
      if (h && h.ok) UJ.H = h; else { UJ.H = null; UJ.galat = h && h.login === false ? 'Sesi habis. Keluar lalu masuk lagi.' : (h && h.pesan) || 'Riwayat uang jalan belum bisa dimuat.'; }
      if (lapisEl) lapis();
    }, function (e) { if (saya !== UJ.urut) return; UJ.memuat = false; UJ.galat = String((e && e.message) || 'Gagal memuat.'); if (lapisEl) lapis(); });
  }
  function ujStatus(t) { return t.g === 'setor' ? 'SUDAH SETOR' : t.g === 'belum' ? 'BELUM SETOR' : (t.st || 'LAIN'); }
  function ujHtml() {
    var h = W.chip([chip('ujr', 'hari', 'Hari ini', UJ.rj), chip('ujr', '7', '7 hari', UJ.rj), chip('ujr', 'bulan', 'Bulan ini', UJ.rj), chip('ujr', 'lalu', 'Bulan lalu', UJ.rj)])
      + W.chip([chip('ujs', 'antre', 'UJ dari antrean', UJ.semua ? 'semua' : 'antre'), chip('ujs', 'semua', 'Semua trip', UJ.semua ? 'semua' : 'antre')]);
    h += '<div class="dkJ"><span>' + esc(ujRentangTeks()) + '</span><small>' + (UJ.memuat ? 'Memuat…' : UJ.H ? 'Diambil ' + esc(UJ.H.diambil || '-') : '') + '</small></div>';
    if (UJ.galat && !UJ.H) return h + W.gagal({ judul: 'Riwayat uang jalan belum bisa dibuka', ket: UJ.galat, tombol: { t: 'Coba lagi', attr: 'data-d="ujUlang"' } });
    if (!UJ.H) return h + W.memuat(3);
    if (UJ.galat) h += W.pesan('awas', UJ.galat);
    var R = UJ.H.ringkas || {}, B = (UJ.H.trip || []).filter(function (t) { return t.g === 'belum'; });
    h += '<div class="dkGrid">' + kotak(struk([['Driver ambil UJ', (R.orang || 0) + ' orang'], ['Unit', (R.unit || 0) + ' unit'], ['Ambil UJ', (R.trip || 0) + ' kali']], ['Total UJ', rp(R.uj)]), 'Ringkasan')
      + kotak(struk([['Sudah setor', (R.setor || 0) + ' · ' + rp(R.setorUj)], ['Belum setor (gantung)', (R.belum || 0) + ' · ' + rp(R.belumUj)]].concat(R.lain ? [['Lain (retur / kejadian)', R.lain + ' · ' + rp(R.lainUj)]] : [])) + ((R.setor || 0) + (R.belum || 0) ? '<div class="dkMt">' + W.meter({ persen: R.setor / (R.setor + R.belum) * 100, kiri: 'Sudah setor ' + R.setor, kanan: Math.round(R.setor / (R.setor + R.belum) * 100) + '%', warna: '#17a06a' }) + '</div>' : ''), 'Setor DO') + '</div>';
    if (UJ.H.tripLebih) h += W.pesan('awas', 'Data banyak', 'Daftar dipotong 1.500 trip. Persempit rentang tanggal.');
    h += W.chip([chip('ujl', 'driver', 'Per driver', UJ.lihat), chip('ujl', 'unit', 'Per unit', UJ.lihat), { t: 'Belum setor', n: B.length, on: UJ.lihat === 'belum', attr: 'data-d="ujl:belum"' }]);
    if (UJ.lihat === 'belum') return h + (B.length ? '<div class="w3-kisi">' + B.map(function (t) { return W.baris({ nama: t.driver || '-', ket: tglIndo(t.tgl) + (t.shift ? ' ' + t.shift : '') + ' · ' + (t.lambung || '-') + (t.rute ? ' · ' + t.rute : '') + (t.kw ? ' · ' + t.kw : ''), kananHtml: '<span class="dkKn">' + rp(t.uj) + '</span>' }); }).join('') + '</div>' : W.kosong({ gambar: 'dokKasbon', ikon: 'dokumen', judul: 'Semua sudah setor', ket: 'tidak ada UJ gantung di rentang ini' }));
    var L = UJ.lihat === 'unit' ? UJ.H.unit || [] : UJ.H.driver || [];
    if (!L.length) return h + W.kosong({ gambar: 'dokKasbon', ikon: 'dokumen', judul: 'Belum ada uang jalan', ket: 'di rentang ini' });
    return h + '<div class="w3-kisi">' + L.map(function (o) { return W.baris({ nama: o.nama, ket: o.trip + 'x ambil · ' + rp(o.uj) + ' · setor ' + o.setor + (UJ.lihat === 'unit' ? (o.driver ? ' · ' + o.driver : '') : (o.lambung ? ' · ' + o.lambung : '')), kananHtml: '<span class="dkKn"' + (o.belum ? ' style="color:#c0392b"' : '') + '>' + (o.belum ? o.belum + ' belum' : 'lunas') + '</span>' }); }).join('') + '</div>';
  }
  function notaHtmlLama() {
    return kotak('<p class="dkKet" style="margin:0 0 10px">Nota jasa CPS dan nota kas WHL MURATARA ada di layar <b>Kas Jasa</b>: daftar per bulan, lihat bukti nota, export PDF dan Excel. Sumbernya satu (tab NOTA dan SALDO KAS Rekap Bayung).</p>'
      + W.baris({ attr: 'data-d="kasjasa"', nama: 'Buka Kas Jasa', ket: 'Nota jasa CPS · nota kas WHL · bukti · export', ikon: 'dokumen', kananHtml: W.ikon('kanan') }), 'Nota');
  }
  /* gaji-mtb-21des: tab Gaji membuka layar Gaji driver MURATARA (gaji-mtb.js, server INPUTDO MTB GajiMtbApp.gs; angka = halaman Gaji Input DO) */
  function gajiMtbHtml() {
    return kotak('<p class="dkKet" style="margin:0 0 10px">Gaji driver MURATARA per driver dan per unit, pilih bulan, rincian rit, gaji kotor, potongan kasbon / cicilan, sisa gaji. Export Excel dan PDF langsung jadi berkas (sama dengan export Gaji Input DO).</p>'
      + W.baris({ attr: 'data-d="gajimtb"', nama: 'Buka Gaji driver', ket: 'Per driver · per unit · slip · export', ikon: 'dokumen', kananHtml: W.ikon('kanan') }), 'Gaji');
  }
  function ujBuku() { return xlsx(ujLembar(UJ.H)); }
  function ujLembar(H2) {
    var R = H2.ringkas || {};
    function rekap(L, j, l, k) { return [[j, l, 'Ambil UJ', 'Total UJ', 'Sudah setor', 'UJ sudah setor', 'Belum setor', 'UJ belum setor', 'Lain', 'Terakhir ambil']].concat(L.map(function (o) { return [o.nama, o[k] || '', o.trip, o.uj, o.setor, o.setorUj, o.belum, o.belumUj, o.lain || 0, tglIndo(o.terakhir)]; }), [['TOTAL ' + L.length, '', R.trip || 0, R.uj || 0, R.setor || 0, R.setorUj || 0, R.belum || 0, R.belumUj || 0, R.lain || 0, '']]); }
    return [['Per driver', rekap(H2.driver || [], 'Driver', 'Lambung', 'lambung')], ['Per unit', rekap(H2.unit || [], 'Lambung', 'Driver', 'driver')],
      ['Daftar UJ', [['Tgl ambil', 'Shift', 'ID trip', 'Lambung', 'Driver', 'Rute', 'Uang jalan', 'Kwitansi', 'Setor DO', 'Status Input DO', 'No. SJB', 'Tgl lapor DO']].concat((H2.trip || []).map(function (t) { return [tglIndo(t.tgl), t.shift || '', t.id, t.lambung, t.driver, t.rute || '', t.uj, t.kw || '', ujStatus(t), t.st || '', t.sjb || '', tglIndo(t.lapor)]; }))]];
  }
  function ujNamaBerkas(x) { return 'Riwayat Uang Jalan MURATARA ' + ujRentangTeks().replace(/\//g, '-') + '.' + x; }
  function ujExcel() { try { simpanLangsung(ujNamaBerkas('xlsx'), keB64(ujBuku()), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } catch (e) { roti('Excel gagal dibuat: ' + e.message); } }
  function ujPdf() {
    var S = sesi(), ak = AKUNKE; /* bersih-bug-23des */ UJ.pdf = true; lapis(); roti('Menyiapkan PDF uang jalan…');
    API.Pusat.panggil('pusatUjRiwayatPdf', [S && S.tokenPusat, UJ.dari, UJ.sampai, UJ.semua], 120000).then(function (h) {
      if (ak !== AKUNKE) return; UJ.pdf = false; if (lapisEl) lapis();
      if (!h || !h.ok) { roti((h && h.pesan) || 'PDF belum bisa dibuat.'); return; }
      simpanLangsung(h.nama || ujNamaBerkas('pdf'), h.b64, 'application/pdf');
    }, function (e) { if (ak !== AKUNKE) return; UJ.pdf = false; if (lapisEl) lapis(); roti(String((e && e.message) || 'Gagal membuat PDF.')); });
  }
  /* ---------- dokumen-semua-mtb-22des (Reza 22 Des: "Kasila semua Dokumen disini broo.. Biar mudah exportnya bro sama namanya gantilah bro 'Dokumen Semua'
   * gitu bro. Kasi bawahnya (Kasbon, UJ, Nota) gitu bro trus potongan itu hapus aja bro untuk apa"). HANYA MURATARA (ujMtb). SERVO tidak berubah.
   * Tab: Kasbon · UJ · Nota · Gaji. Tab Potongan disembunyikan (data & hitungan potongan gaji tidak disentuh).
   * Nota: isi Kas Jasa tampil langsung lewat WHL_KASJASA.mesin (satu sumber: token, simpanan HP, server kasJasaBayung, hitungan = layar Kas Jasa).
   * Export: 1 lembar untuk Kasbon / UJ / Nota / Semua; Hari ini, Minggu ini, Bulan ini, Bulan lalu, Rentang (maks 93 hari); PDF atau Excel.
   *   Kasbon = pusatKasbonDokumen per bulan, disaring tanggal ajuan + saringan status/jenis; PDF = pusatKasbonPdfGabung per bulan (30 per berkas).
   *   UJ = pusatUjRiwayat / pusatUjRiwayatPdf. Nota = kasJasaBayungEkspor (mesin Kas Jasa).
   *   Semua: Excel 1 berkas (Ringkasan + semua lembar); PDF 3 berkas (server belum punya fungsi gabung PDF). Tanpa fungsi server baru. ---------- */
  var TABS_MTB = ['ajuan', 'uj', 'nota', 'gaji'];
  function namaMenu() { return ujMtb() ? 'Dokumen Semua' : 'Dokumen kasbon'; }
  var NT = { buku: 'WHL', bln: '', D: null, memuat: false, galat: '', batas: 60, urut: 0 };
  function kjm() { return window.WHL_KASJASA && window.WHL_KASJASA.mesin; }
  function ctxKj() { return { sesi: sesi, roti: roti, sesiHabis: CTX && CTX.sesiHabis }; }
  function muatNota(segar) {
    var K = kjm(); if (!K) { NT.galat = 'Layar Kas Jasa belum termuat. Tutup lalu buka lagi app.'; if (lapisEl) lapis(); return; }
    var saya = ++NT.urut; NT.memuat = true; NT.galat = '';
    var j = K.muat(ctxKj(), segar); if (K.data()) NT.D = K.data(); if (lapisEl) lapis();
    j.then(function (d) { if (saya !== NT.urut) return; NT.memuat = false; NT.D = d; NT.galat = K.galat() || ''; if (lapisEl) lapis(); },
      function (e) { if (saya !== NT.urut) return; NT.memuat = false; NT.galat = String((e && e.message) || 'Kas Jasa belum bisa dibuka.'); if (lapisEl) lapis(); });
  }
  function ntBulanList() { var D = NT.D; return D ? ((NT.buku === 'CPS' ? D.cpsBulan : D.whlBulan) || []).map(function (x) { return x.bulan; }) : []; }
  function ntBln() { var L = ntBulanList(), kini = String((NT.D && NT.D.hariIni) || '').slice(0, 7); if (NT.bln && L.indexOf(NT.bln) >= 0) return NT.bln; return L.indexOf(kini) >= 0 ? kini : L[0] || kini; }
  function ntBaris() { var D = NT.D, b = ntBln(), c = NT.buku === 'CPS'; return ((c ? D.cps : D.riwayat) || []).map(function (o, i) { return [o, (c ? 'C' : 'W') + i]; }).filter(function (x) { return String(x[0].tgl || '').slice(0, 7) === b; }); }
  function ntRingkas() {
    var D = NT.D, b = ntBln();
    if (NT.buku === 'CPS') { var c = (D.cpsBulan || []).filter(function (x) { return x.bulan === b; })[0] || { n: 0, jasa: 0, kas: 0, total: 0 }; return { c: c, b: b }; }
    return { w: (D.whlBulan || []).filter(function (x) { return x.bulan === b; })[0] || { deposit: 0, kas: 0, kasbon: 0, akhir: 0 }, b: b };
  }
  function notaHtml() {
    var K = kjm(), D = NT.D, h = W.chip([chip('ntb', 'WHL', 'Kas WHL', NT.buku), chip('ntb', 'CPS', 'Jasa CPS', NT.buku)]);
    if (!D) return h + (NT.galat ? W.gagal({ judul: 'Nota belum bisa dibuka', ket: NT.galat, tombol: { t: 'Coba lagi', attr: 'data-d="ntUlang"' } }) : W.memuat(4));
    var BL = ntBulanList(), R = ntRingkas(), b = R.b, L = ntBaris();
    if (BL.length) h += W.chip(BL.slice(0, 6).map(function (p) { return chip('ntm', p, bulanPendek(p), b); }));
    h += '<div class="dkJ"><span>' + esc(bulan(b)) + '</span><small>' + (NT.memuat ? 'Menyegarkan…' : D.dibaca ? 'Data ' + esc(D.dibaca) + (D._lama ? ' (simpanan HP)' : '') : '') + '</small></div>';
    if (NT.galat) h += W.pesan('awas', 'Belum tersegarkan', esc(NT.galat));
    if (R.c) h += kotak(struk([['Nota jasa CPS', rp(R.c.jasa)], ['Kas CPS', rp(R.c.kas)], ['Jumlah nota', (R.c.n || 0) + ' nota']], ['Total CPS', rp(R.c.total)]), 'CPS ' + esc(bulan(b)));
    else {
      h += kotak(struk([['Deposit masuk', rp(R.w.deposit)], ['Nota kas', rp(R.w.kas)], ['Kasbon dari kas', rp(R.w.kasbon)]], ['Sisa kas akhir', rp(R.w.akhir)]), 'Kas WHL ' + esc(bulan(b)));
      if (D.cocok && D.cocok.selisih && b === String(D.hariIni || '').slice(0, 7)) h += W.pesan('awas', 'Nota kas di tab NOTA beda ' + rp(D.cocok.selisih) + ' dengan SALDO KAS', 'Saldo tetap mengikuti SALDO KAS. Rincian tanggalnya ada di layar Kas Jasa.');
    }
    h += '<div class="dkJ"><span>' + (R.c ? 'Nota CPS' : 'Riwayat Kas WHL') + '</span><small>' + L.length + ' catatan</small></div>';
    h += L.length ? '<div class="w3-kisi">' + L.slice(0, NT.batas).map(function (x) { return K.baris(x[0], x[1]); }).join('') + '</div>' + (L.length > NT.batas ? W.baris({ attr: 'data-d="ntLagi"', nama: 'Tampilkan lebih banyak', ket: (L.length - NT.batas) + ' catatan lagi', ikon: 'kanan' }) : '')
      : W.kosong({ gambar: 'dokKasbon', ikon: 'dokumen', judul: 'Belum ada catatan', ket: 'di bulan ini' });
    return h + '<div class="dkMt">' + W.baris({ attr: 'data-d="kasjasa"', nama: 'Catat nota / tambah deposit', ket: 'Buka layar Kas Jasa', ikon: 'dokumen', kananHtml: W.ikon('kanan') }) + '</div>';
  }
  function notaKepala(o) {
    var D = NT.D; if (!D) { o.label = 'Nota jasa CPS dan kas WHL'; o.angkaHtml = '<b>-</b>'; o.ketHtml = ''; return; }
    var R = ntRingkas();
    if (R.c) { o.label = 'CPS ' + bulan(R.b); o.angkaHtml = W.rupiah(R.c.total); o.ketHtml = (R.c.n || 0) + ' nota'; }
    else { o.label = 'Sisa Kas WHL'; o.angkaHtml = W.rupiah(D.saldo); o.ketHtml = (D.saldo < 0 ? 'Kas minus · ' : '') + 'per ' + esc(tglIndo(D.perTanggal || D.hariIni)); }
  }
  /* ---------- export (lembar bersama semua tab) ---------- */
  var EX = null, EX_JENIS = [['kasbon', 'Kasbon', 'Riwayat + bukti kasbon'], ['uj', 'UJ', 'Ambil UJ vs setor DO'], ['nota', 'Nota', 'Kas WHL + Jasa CPS'], ['semua', 'Semua', 'Kasbon + UJ + Nota']];
  function exLabel() { var x = EX_JENIS.filter(function (j) { return j[0] === EX.jenis; })[0]; return x ? x[1] : ''; }
  function exRentang(n) { var h = hariIniW(); if (n === 'hari') return [h, h]; if (n === 'minggu') { var dw = (new Date(h + 'T00:00:00Z').getUTCDay() + 6) % 7; return [geserTgl(h, -dw), h]; } if (n === 'lalu') return ujRentang('lalu'); return ujRentang('bulan'); }
  function exSiap(j) {
    if (!EX) { var r = exRentang('bulan'); EX = { cepat: 'bulan', dari: r[0], sampai: r[1], buku: 'SEMUA', ujSemua: !!UJ.semua, jalan: false, ket: '', hasil: [], antre: [] }; }
    EX.jenis = j; EX.hasil = []; EX.antre = []; EX.ujSemua = !!UJ.semua; /* ikut pilihan layar UJ: jumlah di berkas = jumlah di layar */
  }
  function exHari() { var a = EX.dari, b = EX.sampai; return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5) + 1; }
  function exTeks() { return EX.dari === EX.sampai ? tglIndo(EX.dari) : tglIndo(EX.dari) + ' - ' + tglIndo(EX.sampai); }
  function exCek() { if (!/^\d{4}-\d{2}-\d{2}$/.test(EX.dari || '') || !/^\d{4}-\d{2}-\d{2}$/.test(EX.sampai || '') || EX.dari > EX.sampai) return 'Tanggal Dari / Sampai belum benar.'; if (exHari() > 93) return 'Maksimal 93 hari sekali export. Persempit rentangnya.'; return ''; }
  function teksSaring() { var st = { semua: 'semua status', admin: alurBaru() ? 'siap ditransfer' : 'menunggu admin', pimpinan: 'menunggu pimpinan', setuju: alurBaru() ? 'ditransfer' : 'disetujui', tolak: 'ditolak' }, jn = { semua: 'semua jenis', kasbon: 'kasbon', hp: 'cicilan HP', karyawan: 'karyawan' }; return (st[fStatus] || fStatus) + ' · ' + (jn[fJenis] || fJenis); }
  function exAntreKet() { var x = EX.antre[0]; return x.k === 'kasbon' ? 'Bukti kasbon ' + bulan(x.per) + ': ' + x.ids.length + ' kasbon lagi' : 'Nota: bukti ke-' + (x.mulai + 1) + ' dan seterusnya'; }
  function eksporHtml() {
    var h = kotak(W.pilihan(EX_JENIS.map(function (x) { return { t: x[1], k: x[2], on: EX.jenis === x[0], attr: 'data-d="exj:' + x[0] + '"' }; }), 2), 'Dokumen');
    var nota = EX.jenis === 'nota' || EX.jenis === 'semua', uj = EX.jenis === 'uj' || EX.jenis === 'semua', kb = EX.jenis === 'kasbon' || EX.jenis === 'semua';
    if (nota) h += kotak(W.chip([chip('exb', 'SEMUA', 'Kas WHL + Jasa CPS', EX.buku), chip('exb', 'WHL', 'Kas WHL', EX.buku), chip('exb', 'CPS', 'Jasa CPS', EX.buku)]), 'Nota');
    if (uj) h += kotak(W.chip([chip('exu', 'antre', 'UJ dari antrean', EX.ujSemua ? 'semua' : 'antre'), chip('exu', 'semua', 'Semua trip', EX.ujSemua ? 'semua' : 'antre')]), 'Uang jalan');
    h += kotak(W.chip([chip('exc', 'hari', 'Hari ini', EX.cepat), chip('exc', 'minggu', 'Minggu ini', EX.cepat), chip('exc', 'bulan', 'Bulan ini', EX.cepat), chip('exc', 'lalu', 'Bulan lalu', EX.cepat), chip('exc', 'rentang', 'Rentang', EX.cepat)])
      + '<div class="dkDua"><div><label class="w3-label" for="dk_dari">Dari</label><input class="w3-isian" type="date" id="dk_dari" data-x="dari" value="' + esc(EX.dari) + '"></div><div><label class="w3-label" for="dk_sampai">Sampai</label><input class="w3-isian" type="date" id="dk_sampai" data-x="sampai" value="' + esc(EX.sampai) + '"></div></div>'
      + '<p class="dkKet" style="margin:10px 0 0">' + esc(exTeks()) + ' · ' + exHari() + ' hari (maks 93). Nomor rekening tidak dicetak, di Excel disamarkan.</p>', 'Periode');
    if (kb) h += '<p class="dkKet">Kasbon ikut saringan di tab Kasbon: <b>' + esc(teksSaring()) + '</b>. PDF bukti kasbon = 1 halaman per kasbon + bukti transfer + foto driver (cicilan HP tidak ikut), 30 per berkas.</p>';
    if (EX.jenis === 'semua') h += '<p class="dkKet">Excel: 1 berkas, lembar Ringkasan + Kasbon + UJ + Nota. PDF: 3 berkas (Kasbon, UJ, Nota), ketuk tiap berkas untuk menyimpan.</p>';
    if (EX.jalan) h += W.pesan('awas', esc(EX.ket || 'Menyiapkan…'), 'Bukti dan foto ikut dimasukkan. Bisa 30-90 detik, jangan tutup app.');
    if (EX.hasil.length) h += kotak('<div class="w3-kisi">' + EX.hasil.map(function (x, i) { return W.baris({ attr: 'data-d="exSimpan:' + i + '"', nama: x.nama, ket: x.ketuk ? 'Ketuk di sini untuk menyimpan / mengirim berkas' : x.simpan ? 'Tersimpan · ketuk untuk simpan lagi' : 'Ketuk untuk menyimpan', ikon: 'dokumen', kananHtml: W.ikon('unduh') }); }).join('') + '</div>', 'Berkas');
    if (EX.antre.length && !EX.jalan) h += W.baris({ attr: 'data-d="exLanjut"', nama: 'PDF bagian berikut', ket: exAntreKet(), ikon: 'kanan' });
    return h;
  }
  function exTombol() { var j = tab === 'uj' ? 'uj' : tab === 'nota' ? 'nota' : 'kasbon'; return [{ t: 'Export semua', jenis: 'kedua', attr: 'data-d="ex:semua"' }, { t: 'Export ' + (j === 'uj' ? 'UJ' : j), attr: 'data-d="ex:' + j + '"' }]; }
  function exTaruh(nama, b64, mime, e0) {
    if (!EX || EX !== e0) return Promise.resolve(); /* bersih-bug-23des: akun sudah keluar / berganti */
    var x = { nama: nama, b64: b64, mime: mime }; EX.hasil.push(x); if (lapisEl) lapis();
    var E = window.WHL_EKSPOR; if (!E || !E.simpan) { simpanBerkas(nama, b64, mime); x.simpan = true; return Promise.resolve(); }
    return E.simpan(nama, b64, mime).then(function (r) { if (r === 'ketuk') x.ketuk = true; else if (r !== 'batal') { x.simpan = true; x.ketuk = false; roti('Berkas disimpan: ' + nama); } if (lapisEl) lapis(); }, function (e) { x.ketuk = true; roti(String((e && e.message) || 'Berkas tidak bisa disimpan.')); if (lapisEl) lapis(); });
  }
  function exSimpanLagi(i) { var x = EX && EX.hasil[i], E = window.WHL_EKSPOR; if (!x) return; if (!E || !E.simpan) { simpanBerkas(x.nama, x.b64, x.mime); return; } E.simpan(x.nama, x.b64, x.mime).then(function (r) { x.ketuk = r === 'ketuk'; if (!x.ketuk && r !== 'batal') { x.simpan = true; roti('Berkas disimpan: ' + x.nama); } if (lapisEl) lapis(); }, function (e) { roti(String((e && e.message) || 'Berkas tidak bisa disimpan.')); }); }
  function bulanDi(a, b) { var L = [], y = +a.slice(0, 4), m = +a.slice(5, 7), y2 = +b.slice(0, 4), m2 = +b.slice(5, 7); while (y < y2 || (y === y2 && m <= m2)) { L.push(y + '-' + ('0' + m).slice(-2)); if (++m > 12) { m = 1; y++; } } return L; }
  function tglAjuan(a) { var m = String(a.waktu || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; }
  /** kasbon di rentang: [{a, per}] (per = bulan data server, dipakai PDF bukti kasbon) */
  function kasbonRentang() {
    var SM = SIMPAN, P = bulanDi(EX.dari, EX.sampai), dari = EX.dari, sampai = EX.sampai;
    return Promise.all(P.map(function (p) { var c = SM[p]; if (c && Date.now() - c.t < 5 * 60000) return c.h; return API.Pusat.kasbonDokumen(sesi(), p).then(function (h) { if (h && h.ok && h.periode === p) SM[p] = { t: Date.now(), h: h }; return h; }); }))
      .then(function (L) {
        var out = [], ada = {};
        L.forEach(function (h, i) {
          if (!h || !h.ok) throw new Error(h && h.login === false ? 'Sesi habis. Keluar lalu masuk lagi.' : (h && h.pesan) || 'Kasbon ' + bulan(P[i]) + ' belum bisa dimuat.');
          (h.ajuan || []).forEach(function (a) { var t = tglAjuan(a); if (!t || t < dari || t > sampai || ada[a.id] || !cocokSaring(a)) return; ada[a.id] = 1; out.push({ a: a, per: h.periode || P[i] }); });
        });
        return out;
      });
  }
  function ujRentangData() { var S = sesi(); return API.Pusat.panggil('pusatUjRiwayat', [S && S.tokenPusat, EX.dari, EX.sampai, EX.ujSemua], 90000).then(function (h) { if (!h || !h.ok) throw new Error(h && h.login === false ? 'Sesi habis. Keluar lalu masuk lagi.' : (h && h.pesan) || 'Riwayat uang jalan belum bisa dimuat.'); return h; }); }
  function notaData(pdf, mulai) { var K = kjm(); if (!K) return Promise.reject(new Error('Layar Kas Jasa belum termuat. Tutup lalu buka lagi app.')); return K.ekspor(ctxKj(), { buku: EX.buku, dari: EX.dari, sampai: EX.sampai, pdf: pdf, mulai: mulai || 0 }); }
  function exNama(j, x) { return (j === 'semua' ? 'Dokumen Semua' : j === 'kasbon' ? 'Kasbon' : j === 'uj' ? 'Uang Jalan' : 'Nota') + ' MURATARA ' + exTeks().replace(/\//g, '-') + ((j === 'uj' || j === 'semua') && EX.ujSemua ? ' (UJ semua trip)' : '') + '.' + x; }
  function exMulai(ket) { var g = exCek(); if (g) { roti(g); return false; } EX.jalan = true; EX.ket = ket; EX.hasil = []; EX.antre = []; if (lapisEl) lapis(); return true; }
  function exSelesai(pesan, e0) { if (!EX || EX !== e0) return; /* bersih-bug-23des: keluar akun waktu export berjalan */ EX.jalan = false; EX.ket = ''; if (pesan) roti(pesan); if (lapisEl) lapis(); }
  var MIME_X = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  function exExcel() {
    var e0 = EX, j = EX.jenis; if (!exMulai('Menyiapkan Excel…')) return;
    var kb = j === 'kasbon' || j === 'semua', uj = j === 'uj' || j === 'semua', nt = j === 'nota' || j === 'semua', catat = [];
    function aman(pr, nm) { return pr.then(function (x) { return x; }, function (e) { if (j !== 'semua') throw e; catat.push(nm + ': ' + ((e && e.message) || 'gagal')); return null; }); }
    Promise.all([kb ? aman(kasbonRentang(), 'Kasbon') : null, uj ? aman(ujRentangData(), 'UJ') : null, nt ? aman(notaData(false), 'Nota') : null]).then(function (r) {
      if (EX !== e0) return; /* bersih-bug-23des */
      var K = r[0], U = r[1], N = r[2], sh = [], nl = null;
      if (N) { try { nl = kjm().lembar(N); } catch (e) { if (j !== 'semua') throw e; catat.push('Nota: ' + e.message); } }
      if (j === 'semua') {
        var tk = 0; (K || []).forEach(function (x) { if (x.a.status !== 'BATAL') tk += Number(x.a.nominal) || 0; });
        var R = (U && U.ringkas) || {}, rs = [['DOKUMEN SEMUA MURATARA', exTeks()], ['Kasbon (ikut saringan: ' + teksSaring() + ')', K ? K.length + ' ajuan' : '-'], ['Nominal kasbon (tanpa BATAL)', K ? tk : '-'],
          ['Uang jalan', EX.ujSemua ? 'Semua trip' : 'UJ dari antrean (BORONGAN BAY-)'], ['UJ diambil', U ? (R.trip || 0) + ' kali' : '-'], ['Total UJ', U ? R.uj || 0 : '-'], ['UJ sudah setor DO', U ? R.setorUj || 0 : '-'], ['UJ belum setor', U ? R.belumUj || 0 : '-']];
        if (N && N.whl) rs.push(['Kas WHL: saldo awal', N.whl.rekap.awal], ['Kas WHL: deposit', N.whl.rekap.deposit], ['Kas WHL: nota kas', N.whl.rekap.kas], ['Kas WHL: kasbon', N.whl.rekap.kasbon], ['Kas WHL: saldo akhir', N.whl.rekap.akhir]);
        if (N && N.cps) rs.push(['Jasa CPS: total (tanpa BATAL)', N.cps.total]);
        catat.forEach(function (c) { rs.push(['TIDAK IKUT', c]); });
        sh.push(['Ringkasan', [['Bagian', 'Isi']].concat(rs)]);
      }
      if (K) sh.push(['Kasbon', barisRiwayat(K.map(function (x) { return x.a; }))]);
      if (U) ujLembar(U).forEach(function (x) { sh.push([(j === 'semua' ? 'UJ ' : '') + x[0], x[1]]); });
      if (U && j === 'uj') sh.push(['Keterangan', [['Bagian', 'Isi'], ['Rentang', exTeks()], ['Uang jalan', EX.ujSemua ? 'Semua trip' : 'UJ dari antrean (BORONGAN BAY-)']]]);
      if (nl) nl.forEach(function (x) { sh.push([(j === 'semua' ? 'Nota ' : '') + x[0], x[1]]); });
      if (!sh.length) throw new Error('Tidak ada data di rentang ini.');
      var b64 = keB64(xlsx(sh)); exSelesai(catat.length ? 'Sebagian tidak ikut: ' + catat.join('; ') : '', e0); return exTaruh(exNama(j, 'xlsx'), b64, MIME_X, e0);
    }).catch(function (e) { exSelesai(String((e && e.message) || 'Excel gagal dibuat.'), e0); });
  }
  function kasbonAntre(L) {
    var per = {}, urut = []; L.forEach(function (x) { if (x.a.jenis !== 'KASBON') return; if (!per[x.per]) { per[x.per] = []; urut.push(x.per); } per[x.per].push(x.a.id); });
    var A = []; urut.forEach(function (p) { for (var i = 0; i < per[p].length; i += 30) A.push({ k: 'kasbon', per: p, ids: per[p].slice(i, i + 30) }); }); return A;
  }
  /** satu potong PDF dari antrean: kasbon (per bulan, 30) / uj / nota (mulai) -> berkas; sisa masuk antrean depan */
  function exPotong(x) {
    var S = sesi(), e0 = EX, ganti = function () { if (EX !== e0) throw new Error('Akun berganti.'); }; /* bersih-bug-23des */
    if (x.k === 'kasbon') return API.Pusat.panggil('pusatKasbonPdfGabung', [S && S.tokenPusat, x.per, x.ids.join(',')], 240000).then(function (h) {
      ganti(); if (!h || !h.ok) throw new Error((h && h.pesan) || 'PDF bukti kasbon belum bisa dibuat.');
      if (h.sisa) EX.antre.unshift({ k: 'kasbon', per: x.per, ids: String(h.sisa).split(',') }); return exTaruh(h.nama || 'BUKTI KASBON ' + bulan(x.per) + '.pdf', h.b64, 'application/pdf', e0);
    });
    if (x.k === 'uj') return API.Pusat.panggil('pusatUjRiwayatPdf', [S && S.tokenPusat, EX.dari, EX.sampai, EX.ujSemua], 120000).then(function (h) {
      ganti(); if (!h || !h.ok) throw new Error((h && h.pesan) || 'PDF uang jalan belum bisa dibuat.'); return exTaruh(h.nama || exNama('uj', 'pdf'), h.b64, 'application/pdf', e0);
    });
    return notaData(true, x.mulai).then(function (h) { ganti(); if (h.lanjut) EX.antre.unshift({ k: 'nota', mulai: h.lanjut }); return exTaruh(h.nama || exNama('nota', 'pdf'), h.b64, 'application/pdf', e0); });
  }
  function exPdf() {
    var e0 = EX, j = EX.jenis; if (!exMulai('Menyusun PDF…')) return;
    var kb = j === 'kasbon' || j === 'semua', catat = [];
    (kb ? kasbonRentang() : Promise.resolve([])).then(function (L) {
      var A = kb ? kasbonAntre(L) : [], urut = [];
      if (kb && !A.length) { if (j === 'kasbon') throw new Error('Tidak ada kasbon di rentang ini (cicilan HP tidak ikut PDF).'); catat.push('Kasbon: tidak ada kasbon di rentang ini'); }
      urut = urut.concat(A); /* semua bulan kasbon diproses berurutan; sisa foto banyak dari server -> PDF bagian berikut */
      if (j === 'uj' || j === 'semua') urut.push({ k: 'uj' }); if (j === 'nota' || j === 'semua') urut.push({ k: 'nota', mulai: 0 });
      var jalan = Promise.resolve();
      urut.forEach(function (x) { jalan = jalan.then(function () { if (EX !== e0) throw new Error('Akun berganti.'); /* bersih-bug-23des */ EX.ket = x.k === 'kasbon' ? 'Menyusun PDF bukti kasbon…' : x.k === 'uj' ? 'Menyusun PDF uang jalan…' : 'Menyusun PDF nota…'; if (lapisEl) lapis(); return exPotong(x).catch(function (e) { if (j !== 'semua') throw e; catat.push((x.k === 'uj' ? 'UJ' : x.k === 'nota' ? 'Nota' : 'Kasbon') + ': ' + ((e && e.message) || 'gagal')); }); }); });
      return jalan;
    }).then(function () { if (EX !== e0) return; exSelesai(catat.length ? 'Sebagian tidak ikut: ' + catat.join('; ') : EX.antre.length ? 'PDF bagian ini siap. Masih ada, ketuk "PDF bagian berikut".' : 'PDF siap.', e0); },
      function (e) { exSelesai(String((e && e.message) || 'PDF gagal dibuat.'), e0); });
  }
  function exLanjut() { if (!EX || EX.jalan || !EX.antre.length) return; var e0 = EX, x = EX.antre.shift(); EX.jalan = true; EX.ket = 'Menyusun PDF bagian berikut…'; if (lapisEl) lapis(); exPotong(x).then(function () { if (EX !== e0) return; exSelesai(EX.antre.length ? 'Masih ada, ketuk "PDF bagian berikut".' : 'PDF siap.', e0); }, function (e) { if (EX !== e0) return; EX.antre.unshift(x); exSelesai(String((e && e.message) || 'PDF gagal dibuat.'), e0); }); } /* bersih-bug-23des */
  function ubahDk(ev) { var x = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-x'); if (!x || !EX || EX.jalan) return; EX[x] = ev.target.value; EX.cepat = 'rentang'; EX.hasil = []; EX.antre = []; lapis(); }
  function klik(ev) {
    var b = ev.target.closest('[data-d]'); if (!b || !lapisEl || !lapisEl.contains(b)) return; var n = b.getAttribute('data-d');
    if (n === 'kembali') { kembali(); return; }
    if (n === 'segar') { if (tab === 'nota' && ujMtb()) { muatNota(true); return; } if (tab === 'uj' && ujMtb()) { muatUj(); return; } if (!memuat) muat(true); return; }
    if (n === 'ulang') { muat(false); return; }
    if (n.indexOf('per:') === 0) { periode = n.slice(4); HAL = ''; muat(false); if (R.getar) R.getar(); return; }
    if (n.indexOf('tab:') === 0) { if (tab === n.slice(4)) return; tab = n.slice(4); AT = tab === 'rekap' ? 1 : -1; if (ujMtb()) { var iB = TABS_MTB.indexOf(tab), iL = TABS_MTB.indexOf(tabLalu); AT = iB > iL ? 1 : -1; } tabLalu = tab; lapis(); if (tab === 'uj' && ujMtb() && !UJ.H && !UJ.memuat) muatUj(); if (tab === 'nota' && ujMtb() && !NT.D && !NT.memuat) muatNota(false); return; }
    if (n.indexOf('st:') === 0) { fStatus = n.slice(3); lapis(); return; }
    if (n.indexOf('jn:') === 0) { fJenis = n.slice(3); lapis(); return; }
    if (n.indexOf('buka:') === 0) { HAL = 'driver'; KUNCI = n.slice(5); KLIK = b; lapis(); return; }
    if (n.indexOf('rinci:') === 0) { HAL = 'ajuan'; KUNCI = n.slice(6); KLIK = b; lapis(); return; }
    if (n.indexOf('pdf:') === 0) { ambilPdf(API.Pusat.kasbonPdf(sesi(), n.slice(4))); return; }
    if (n.indexOf('batal:') === 0) { var ib = n.slice(6), xb = ((H && H.ajuan) || []).filter(function (z) { return z.id === ib; })[0]; if (xb && window.WHL_KASBON) window.WHL_KASBON.batalModal(xb, CTX, function () { SIMPAN = {}; muat(true); }); return; }
    if (n.indexOf('url:') === 0) {
      var ip = n.lastIndexOf(':'), idU = n.slice(4, ip), jn = n.slice(ip + 1), aU = ((H && H.ajuan) || []).filter(function (z) { return z.id === idU; })[0];
      var u = aU ? urlAman(jn === 'foto' ? aU.fotoDriverUrl : aU.buktiUrl) : ''; if (!u) return;
      if (CTX && CTX.bukaWeb) CTX.bukaWeb(u); else { try { window.open(u, '_blank', 'noopener'); } catch (e) { /* */ } }
      return;
    }
    if (n === 'rekapPdf') { ambilPdf(API.Pusat.kasbonRekapPdf(sesi(), H ? H.periode : '')); return; }
    if (n === 'excel') { if (H) excel(); return; }
    if (n === 'csv') { if (H) csv(); return; }
    if (n === 'exRiwayat') { if (H) excelRiwayat(); return; } /* kasbon-dokumen-mtb-21des */
    if (n === 'pdfGabung') { if (H && !RW.jalan) pdfGabung(daftarPdf()); return; }
    if (n === 'pdfLanjut') { if (H && !RW.jalan && RW.sisa.length && RW.per === H.periode) pdfGabung(RW.sisa); return; }
    if (n.indexOf('ujr:') === 0) { UJ.rj = n.slice(4); var rr = ujRentang(UJ.rj); UJ.dari = rr[0]; UJ.sampai = rr[1]; muatUj(); return; } /* riwayat-mtb-21des tahap 2 */
    if (n.indexOf('ujs:') === 0) { UJ.semua = n.slice(4) === 'semua'; muatUj(); return; }
    if (n.indexOf('ujl:') === 0) { UJ.lihat = n.slice(4); lapis(); return; }
    if (n === 'ujUlang') { muatUj(); return; }
    if (n === 'ujExcel') { if (UJ.H) ujExcel(); return; }
    if (n === 'ujPdf') { if (UJ.H && !UJ.pdf) ujPdf(); return; }
    if (n === 'gajimtb') { if (window.WHL_GAJIMTB) window.WHL_GAJIMTB.buka({ sesi: sesi, roti: roti, sesiHabis: CTX && CTX.sesiHabis }); else roti('Layar gaji belum termuat. Tutup lalu buka lagi app.'); return; } /* gaji-mtb-21des */
    if (n === 'kasjasa') { var KK = window.WHL_KONFIG || {}; if (KK.INPUTDO && CTX && CTX.bukaWeb) CTX.bukaWeb(KK.INPUTDO + '?mode=kasjasa'); else roti('Kas Jasa belum bisa dibuka dari sini.'); return; }
    if (n.indexOf('ntb:') === 0) { NT.buku = n.slice(4); NT.bln = ''; NT.batas = 60; lapis(); return; } /* dokumen-semua-mtb-22des */
    if (n.indexOf('ntm:') === 0) { NT.bln = n.slice(4); NT.batas = 60; lapis(); return; }
    if (n === 'ntLagi') { NT.batas += 100; lapis(); return; }
    if (n === 'ntUlang') { muatNota(true); return; }
    if (n.indexOf('ntRinci:') === 0) { HAL = 'nota'; KUNCI = n.slice(8); KLIK = b; lapis(); return; }
    if (n.indexOf('bukti:') === 0) { if (kjm()) kjm().bukti(n.slice(6)); return; }
    if (n.indexOf('ex:') === 0) { if (!EX || !EX.jalan) exSiap(n.slice(3)); HAL = 'ekspor'; KLIK = b; lapis(); return; }
    if (n.indexOf('exj:') === 0) { if (EX && !EX.jalan) { EX.jenis = n.slice(4); EX.hasil = []; EX.antre = []; lapis(); } return; }
    if (n.indexOf('exb:') === 0) { if (EX && !EX.jalan) { EX.buku = n.slice(4); EX.hasil = []; EX.antre = []; lapis(); } return; }
    if (n.indexOf('exu:') === 0) { if (EX && !EX.jalan) { EX.ujSemua = n.slice(4) === 'semua'; EX.hasil = []; EX.antre = []; lapis(); } return; }
    if (n.indexOf('exc:') === 0) { if (EX && !EX.jalan) { EX.cepat = n.slice(4); if (EX.cepat !== 'rentang') { var rx = exRentang(EX.cepat); EX.dari = rx[0]; EX.sampai = rx[1]; } EX.hasil = []; EX.antre = []; lapis(); } return; }
    if (n === 'exExcel') { if (EX && !EX.jalan) exExcel(); return; }
    if (n === 'exPdf') { if (EX && !EX.jalan) exPdf(); return; }
    if (n.indexOf('exSimpan:') === 0) { exSimpanLagi(+n.slice(9)); return; }
    if (n === 'exLanjut') { exLanjut(); return; }
    if (n === 'simpanUlang') { var sv = RW.siap; RW.siap = null; if (sv) simpanLangsung(sv.nama, sv.b64, sv.mime); lapis(); return; }
  }
  function kembali() { if (kjm() && kjm().tutupBukti && kjm().tutupBukti()) return true; /* dokumen-semua-mtb-22des: foto bukti nota */ if (window.WHL_KASBON && window.WHL_KASBON.tutupBatal && window.WHL_KASBON.tutupBatal()) return true; if (!lapisEl) return false; if (HAL) { HAL = ''; lapis(); return true; } tutup(); return true; }
  function lupakan() { AKUNKE++; urutan++; memuat = false; UJ.urut++; UJ.memuat = UJ.pdf = false; RW.jalan = false; RW.sisa = []; RW.per = ''; RW.siap = null; /* bersih-bug-23des */ NT.D = null; NT.bln = ''; NT.galat = ''; NT.memuat = false; NT.urut++; EX = null; UJ.H = null; UJ.dari = UJ.sampai = ''; tabLalu = 'ajuan'; SIMPAN = {};H = null; galat = ''; periode = ''; tab = 'ajuan'; fStatus = 'semua'; fJenis = 'semua'; if (lapisEl) tutup(); }
  window.WHL_DOKKAS = { boleh: boleh, nama: namaMenu, buka: buka, kembali: kembali, lupakan: lupakan, _uji: { xlsx: function () { return H ? keB64(bukuExcel()) : ''; }, csv: function () { return H ? teksCsv() : ''; }, riwayat: function () { return H ? keB64(bukuRiwayat()) : ''; } } }; /* kasbon-dokumen-mtb-21des: + riwayat */
})();
