/* WHL App — GAJI DRIVER MURATARA (gaji-mtb-21des, Dodi 21 Des 2026). HANYA site MURATARA.
 * Reza: "Gaji skalian buatlah bro seperti di input DO tu tapi versi di App Mtb per unit dan per Driver bro" · "Minta bisa di export jg lho bro bisa yaa excel dan pdf"
 * Dibuka dari Riwayat MURATARA (tab Gaji) dan Administrasi > Riwayat. Server INPUTDO MTB (GajiMtbApp.gs) lewat pintu api 'admin':
 *   gjMtbData  -> per driver + per unit (angka = hitungGaji halaman Gaji Input DO, sama dengan cekGajiRilis; sidik ikut)
 *   gjMtbBerkas -> berkas export Gaji Input DO (Excel Gaji, PDF rekap, Excel/PDF per unit, slip PDF), langsung disimpan (WHL_EKSPOR.simpan, pola SERVO).
 * BACA SAJA. Rekening sudah disamarkan server (******1234). Salah manusia: tombol terkunci saat menyiapkan, galat tampil di layar (tanpa alert),
 *   ketuk dobel tidak membuat 2 berkas, pindah bulan membatalkan jawaban lama. */
(function () {
  'use strict';
  var K = window.WHL_KONFIG || {}, J = null, el = null, H = null, galat = '', info = '', memuat = false, sibuk = '', urut = 0, urutB = 0 /* bersih-bug-23des */, periode = '', lihat = 'driver', cari = '', buka = {}, HASIL = null, KETUK = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function roti(t) { if (J && J.roti) J.roti(t); }
  function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '−' : '') + 'Rp ' + Math.abs(n).toLocaleString('id-ID'); }
  function num(n, d) { return (Number(n) || 0).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  var NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function bulan(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? NB[+m[2] - 1] + ' ' + m[1] : String(p || ''); }
  function bulanPendek(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? NB[+m[2] - 1].slice(0, 3) + ' ' + m[1].slice(2) : String(p || ''); }
  function norm(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  /* gaji-minus-mtb-22des (Reza: "Ohh tapi kok ga masuk -100?" · "- 100 kasi merah gitu"). HANYA TAMPILAN: cara potong, tutup bulan, cekGajiRilis, export server tidak berubah.
     Sisa gaji tampil = bersih − terbawa (kasbon App lebih besar dari gaji -> minus MERAH). Harus dibayar = bersih (tidak dikurangi minus driver lain),
     utang kasbon = terbawa (dipotong gaji bulan depan). Unit "-" -> unit dari trip gantung driver itu (bayOpsi, baca saja), kalau tidak ada "Belum ada unit". */
  var GT = null, GT_NO = 0, TANPA_UNIT = 'Belum ada unit';
  function sisaT(o) { return (Number(o && o.bersih) || 0) - (Number(o && o.terbawa) || 0); }
  function blnDep() { var m = String((H && H.periode) || '').match(/^(\d{4})-(\d{2})$/); if (!m) return ''; var y = +m[1], b = +m[2] + 1; if (b > 12) { b = 1; y++; } return y + '-' + ('0' + b).slice(-2); }
  function ketMinus(o) { var k = (Number(o.dipotong) || 0) + (Number(o.terbawa) || 0); return o.driver + ': kasbon ' + rp(k) + ', ' + ((Number(o.gajiKotor) || 0) > 0 ? 'gaji kurang (gaji ' + rp(o.gajiKotor) + ')' : 'gaji belum ada'); }
  function lmbGantung(o) { return (!o.lambung && GT && GT[norm(o.driver)]) || ''; }
  function lmbLabel(o) { return o.lambung || (lmbGantung(o) ? lmbGantung(o) + ' (trip gantung)' : TANPA_UNIT); }
  function muatGantung(no) {
    panggil('bayOpsi', {}, 60000).then(function (h) {
      if (no !== GT_NO || !h || !h.ok) return; var G = h.gantung || {}, P = {};
      Object.keys(G).forEach(function (l) { (Array.isArray(G[l]) ? G[l] : []).forEach(function (x) { var k = norm(x && x.driver); if (k && !P[k]) P[k] = l; }); });
      GT = P; if (el && H) gambar();
    }, function () { /* tanpa peta gantung: tampil "Belum ada unit" */ });
  }
  function unitList() {
    var U = [], by = {};
    (H.unit || []).forEach(function (u) { if (u.lambung === '-' && !u.rit) return; var c = {}; for (var k in u) c[k] = u[k]; c.utama = null; U.push(c); by[norm(u.lambung)] = c; });
    (H.driver || []).forEach(function (o) {
      var l = o.lambung || lmbGantung(o) || TANPA_UNIT, u = by[norm(l)];
      if (!u) { u = by[norm(l)] = { lambung: l, rit: 0, ton: 0, borongan: 0, uj: 0, gajiRit: 0, bonusKm: 0, km: 0, driver: [], utama: null, buatan: true, gantung: l !== TANPA_UNIT }; U.push(u); }
      var x = u.utama || (u.utama = { n: 0, gajiKotor: 0, dipotong: 0, bersih: 0, terbawa: 0, minus: [] });
      x.n++; x.gajiKotor += Number(o.gajiKotor) || 0; x.dipotong += Number(o.dipotong) || 0; x.bersih += Number(o.bersih) || 0; x.terbawa += Number(o.terbawa) || 0; if (o.terbawa > 0) x.minus.push(ketMinus(o));
    });
    return U;
  }
  /* gaji-psu-mtb-21des: dasar gaji = mulai sistem App + rekonsil PSU (server gjPsuRingkas_, layar unggah gaji-psu.js) */
  function psuDrv(o) { var P = H && H.psu && H.psu.dibawa; if (!P) return null; var k = norm(o.driver); for (var n in P) if (norm(n) === k) return P[n]; return null; }
  /* gaji-mudah-mtb-22des: keadaan rekonsil dari server (sama dengan halaman Gaji Input DO) */
  function gmHtml(Ps, nb, nm) {
    var G = Ps.gm, n = G.n || {}, ada = Ps.file && Ps.file.length; if (Ps.nyala === false) return '<p class="gjmKet">Rekonsil PSU sedang dimatikan.</p>'; if (!ada) return '<p class="gjmKet">Belum ada file PSU bulan ini. Angka di layar ini masih sementara.</p>';
    return '<p class="gjmKet"><b>' + (G.ditutup ? 'Bulan sudah ditutup' : G.klop ? 'Klop sampai tanggal ' + (+String(G.klop.sampai).slice(8, 10)) : 'Belum klop') + '</b> · file sampai tanggal ' + G.sampai + '</p><p class="gjmKet">Klop ' + num(n.K) + ' · Beda ' + num(n.B) + (n.S ? ' · Beda, dibiarkan ' + num(n.S) : '') + ' · Belum di rekap ' + num(n.N) + (n.D ? ' · DO belum balik ' + num(n.D) : '') + (nb ? ' · Terbawa ke bulan depan ' + num(nb) : '') + (nm ? ' · Masuk dari bulan lalu ' + num(nm) : '') + '</p>' + (!G.ditutup && (n.B || n.N) ? '<p class="gjmKet">Angka di layar ini masih sementara: DO yang belum ada di file PSU ikut dihitung sampai bulannya ditutup.</p>' : '');
  }
  function psuHtml() {
    var Ps = H.psu, M = H.mulai, nb = 0, nm = 0, k; if (!Ps && !M) return '';
    if (Ps && Ps.dibawa) for (k in Ps.dibawa) nb += Ps.dibawa[k].n; if (Ps && Ps.masuk) for (k in Ps.masuk) nm += Ps.masuk[k].n;
    var tg = M && M.tgl ? String(M.tgl).split('-') : null;
    return '<div class="kartu"><span class="gjmSub" style="display:block;margin-top:0">Dasar gaji ' + esc(bulan(H.periode)) + '</span>'
      + (M && M.aktif ? '<p class="gjmKet">Hanya trip yang UJ-nya diambil lewat sistem App (antrean UJ Bayung, borongan 1.800.000) mulai ' + esc(tg ? +tg[2] + ' ' + NB[+tg[1] - 1] + ' ' + tg[0] : '') + '. Trip & kasbon di luar App tidak dihitung; trip yang DO-nya belum masuk menunggu.</p>' : '')
      + (Ps && Ps.berlaku === false ? '<p class="gjmKet">Rekonsil PSU berlaku mulai gaji ' + esc(bulan(Ps.mulai)) + ' (bulan ini tidak memakai PSU).</p>' : '')
      + (Ps && Ps.gm ? gmHtml(Ps, nb, nm) : Ps && !Ps.galat && Ps.berlaku !== false ? '<p class="gjmKet">Rekonsil PSU: ' + (Ps.file && Ps.file.length ? Ps.file.length + ' file' + (Ps.lengkap ? ' · LENGKAP' : ' · belum lengkap (trip belum dipindah)') : 'belum ada file bulan ini') + (nb ? ' · <b>' + num(nb) + ' trip belum rekonsil PSU dibawa ke bulan depan</b>' : '') + (nm ? ' · ' + num(nm) + ' trip masuk dari bulan lalu' : '') + (Ps.nyala === false ? ' · rekonsil DIMATIKAN' : '') + '</p>' : '')
      + '<button type="button" class="tKecil" data-m="psu" style="width:100%;min-height:44px">Rekonsil PSU</button></div>';
  }
  function mtb() { var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); return !!(s && s.kode === 'MTB'); }
  function sesi() { return J && J.sesi ? J.sesi() : null; }

  function panggil(fn, data, ms) {
    var S = sesi(), habis = new Promise(function (_, g) { setTimeout(function () { g(new Error('Server lama menjawab. Cek sinyal lalu coba lagi.')); }, ms || 90000); });
    return Promise.race([fetch(K.INPUTDO, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ api: 'admin', fn: fn, args: [S && S.tokenPusat, data || {}] }), redirect: 'follow', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('Server tidak menjawab (' + r.status + ').'); return r.json(); }, function () { throw new Error('Tidak tersambung. Cek sinyal lalu coba lagi.'); })
      .then(function (b) { if (b && b.ok && b.hasil) { if (b.hasil.login === false) { var e0 = new Error('Sesi habis. Keluar lalu masuk lagi.'); e0.sesi = true; if (J && J.sesiHabis && (sesi() || {}).tokenPusat === (S || {}).tokenPusat) J.sesiHabis(); /* bersih-bug-23des: jawaban telat akun lama tidak mengeluarkan akun baru */ throw e0; } return b.hasil; }
        var e = new Error(b && /tidak dikenal/i.test(b.pesan || '') ? 'Gaji MURATARA belum dipasang di server. Coba lagi nanti.' : (b && (b.pesan || b.error)) || 'Server tidak menjawab.'); throw e; }), habis]);
  }

  function gaya() {
    if (document.getElementById('gjmGaya')) return;
    var s = document.createElement('style'); s.id = 'gjmGaya';
    s.textContent = '.gjmLapis{z-index:8}.gjmPer{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.gjmPer button{min-height:42px;padding:8px 12px;font-size:14px}.gjmPer button.on,.gjmSeg button.on{background:var(--utama,#2f8ef0);color:#fff;border-color:transparent}'
      + '.gjmRing{display:grid;grid-template-columns:1fr 1fr;gap:8px}.gjmRing div{background:var(--sel,rgba(127,127,127,.08));border-radius:12px;padding:10px 12px}.gjmRing small{display:block;font-size:12.5px;color:var(--redup);font-weight:700}.gjmRing b{font-size:17px}.gjmRing .lebar{grid-column:1/-1}.gjmRing .lebar b{font-size:22px}'
      + '.gjmSeg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.gjmSeg button{min-height:48px;font-size:15px}'
      + '.gjmBaris{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--garis,rgba(127,127,127,.2));padding:12px 2px;font:inherit;color:inherit;min-height:56px;cursor:pointer}.gjmBaris:first-child{border-top:0}'
      + '.gjmBaris span{flex:1 1 auto;min-width:0}.gjmBaris span b{display:block;font-size:15.5px;overflow-wrap:anywhere}.gjmBaris span small{display:block;font-size:12.5px;color:var(--redup);margin-top:2px}.gjmBaris em{font-style:normal;font-weight:800;white-space:nowrap;font-size:15px}.gjmMinus{color:var(--tMerah,#d33)!important;font-weight:800}.gjmMinusKet{display:block;font-size:13px;line-height:1.45;color:var(--tMerah,#d33);font-weight:700;margin-top:3px}'
      + '.gjmRinci{background:var(--sel,rgba(127,127,127,.06));border-radius:12px;padding:8px 12px;margin:0 0 10px}.gjmR{display:flex;justify-content:space-between;gap:10px;padding:5px 0;font-size:14px;border-bottom:1px dashed var(--garis,rgba(127,127,127,.2))}.gjmR:last-child{border-bottom:0}.gjmR small{display:block;color:var(--redup);font-size:12px}.gjmR b{white-space:nowrap}.gjmR.t{font-weight:800}.gjmSub{font-size:12.5px;font-weight:800;color:var(--redup);margin:10px 0 2px;text-transform:uppercase;letter-spacing:.04em}'
      + '.gjmAksi{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:4px}.gjmAksi button{margin:0;min-height:54px;font-size:15.5px}.gjmAksi button:disabled,.gjmKecil button:disabled{opacity:.55}.gjmKecil{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.gjmKecil button{flex:1 1 auto;min-height:44px;font-size:14px}'
      + '.gjmKet{font-size:13px;line-height:1.5;color:var(--redup);margin:8px 2px 0}.gjmGalat{border-left:5px solid var(--tMerah,#d33);font-weight:700}.gjmInfo{border-left:5px solid var(--tHijau,#1a9b5b)}.gjmGalat p,.gjmInfo p{margin:0;font-size:14.5px;line-height:1.5}'
      + '.gjmBerkas{display:block;width:100%;margin:10px 0 0;min-height:54px;font-size:15.5px}.gjmBerkas.ketuk{outline:3px solid var(--utama,#2f8ef0)}@media(max-width:359px){.gjmRing,.gjmAksi{grid-template-columns:1fr}}';
    document.head.appendChild(s);
  }

  /* ---------- data ---------- */
  function muat(segar) {
    var no = ++urut; memuat = true; galat = ''; gambar();
    panggil('gjMtbData', { periode: periode, segar: !!segar }, 120000).then(function (h) {
      if (no !== urut) return; memuat = false;
      if (h && h.ok) { H = h; periode = h.periode; GT = null; muatGantung(++GT_NO); } else galat = (h && h.pesan) || 'Gaji belum bisa dimuat.'; /* gaji-minus-mtb-22des */
      gambar();
    }, function (e) { if (no !== urut) return; memuat = false; galat = e.message || 'Gagal memuat.'; gambar(); });
  }
  function berkas(jenis, x) {
    if (sibuk) return roti('Tunggu, berkas masih disiapkan.');
    if (!H) return; if (!window.WHL_EKSPOR) { galat = 'Modul simpan berkas belum termuat. Tutup lalu buka lagi app.'; return gambar(); }
    var q = { periode: H.periode, jenis: jenis }; if (/^unit/.test(jenis)) q.lambung = x || ''; if (/^slip/.test(jenis)) q.driver = x || '';
    var no = ++urutB; /* bersih-bug-23des: hitungan sendiri, tidak berbagi dengan muat() */ sibuk = jenis + ':' + (x || ''); galat = info = ''; HASIL = null; KETUK = false; gambar();
    panggil('gjMtbBerkas', q, 240000).then(function (h) {
      if (no !== urutB) return; sibuk = '';
      if (!h || !h.ok || !h.b64) { galat = (h && h.pesan) || 'Berkas belum bisa dibuat.'; if (!el) roti(galat); return gambar(); }
      HASIL = { nama: h.nama, b64: h.b64, mime: h.mime }; info = 'Berkas <b>' + esc(h.nama) + '</b> siap (' + h.kb + ' KB).'; gambar(); simpanBerkas();
    }, function (e) { if (no !== urutB) return; sibuk = ''; galat = e.message || 'Gagal.'; if (!el) roti(galat); gambar(); });
  }
  function simpanBerkas() {
    if (!HASIL || !window.WHL_EKSPOR) return; var h = HASIL;
    window.WHL_EKSPOR.simpan(h.nama, h.b64, h.mime).then(function (c) { if (HASIL !== h) return; var k = c === 'ketuk'; if (k !== KETUK) { KETUK = k; gambar(); } if (k && !el) roti('Berkas gaji siap. Buka lagi Gaji driver untuk menyimpannya.'); /* bersih-bug-23des */ if (!k && c !== 'batal') roti(c === 'android' ? 'Berkas tersimpan: ' + h.nama : 'Berkas siap: ' + h.nama); }, function (e) { roti(e.message); });
  }

  /* ---------- layar ---------- */
  function r(a, b, k, kls) { return '<div class="gjmR' + (kls ? ' ' + kls : '') + '"><span>' + esc(a) + (k ? '<small>' + esc(k) + '</small>' : '') + '</span><b' + (/^−/.test(b) ? ' class="gjmMinus"' : '') + '>' + esc(b) + '</b></div>'; }
  function tombol(jenis, x, teks, utama) { var s = sibuk === jenis + ':' + (x || ''); return '<button type="button" class="' + (utama ? 'tUtama' : 'tKecil') + '" data-m="b:' + jenis + ':' + esc(x || '') + '"' + (sibuk ? ' disabled' : '') + '>' + (s ? 'Menyiapkan…' : teks) + '</button>'; }
  function cocok(o, nama, lain) { var q = norm(cari); if (!q) return true; return norm(nama).indexOf(q) >= 0 || (lain || []).some(function (l) { return norm(l).indexOf(q) >= 0; }); }
  function rinciDriver(o) {
    var h = '<div class="gjmRinci">' + r('Rit', num(o.rit) + ' rit', o.lambungList.map(function (l) { return l[0] + ' (' + l[1] + ')'; }).join(', ')) + r('Ton dibayar', num(o.ton, 2) + ' t')
      + r('Borongan', rp(o.borongan)) + r('Uang jalan', rp(-o.uj)) + r('Solar', rp(-o.solar)) + (o.bonus ? r('Bonus rit', rp(o.bonus)) : '') + (o.bonusKm ? r('Bonus KM unit', rp(o.bonusKm)) : '')
      + (o.returVcr ? r('Retur / voucher solar', rp(o.returVcr)) : '') + (o.beban ? r('Beban', rp(-o.beban)) : '') + r('Gaji kotor', rp(o.gajiKotor), '', 't')
      + '<div class="gjmSub">Potongan</div>' + (o.potong.length ? o.potong.map(function (p) { return r(p.label, rp(-p.jumlah), [p.ket, p.teks].filter(String).join(' · ')); }).join('') : r('Kasbon', rp(-o.kasbon)) + r('Cicilan HP', rp(-o.cicilan)) + (o.masuk ? r('Terbawa bulan lalu', rp(-o.masuk)) : ''))
      + r('Dipotong dari gaji', rp(-o.dipotong), '', 't') + r('Sisa gaji', rp(sisaT(o)), o.terbawa > 0 ? ketMinus(o) : '', 't') + (o.terbawa > 0 ? r('Harus dibayar bulan ini', rp(o.bersih)) + r('Utang kasbon', rp(-o.terbawa), 'dipotong dari gaji ' + bulan(blnDep())) : '') /* gaji-minus-mtb-22des */
      + (psuDrv(o) ? r('Trip belum rekonsil PSU (dibawa ke bulan depan)', num(psuDrv(o).n) + ' trip', 'ke gaji ' + bulan(psuDrv(o).ke) + ' · ' + psuDrv(o).id.slice(0, 8).join(', ')) : '') /* gaji-psu-mtb-21des */
      + (o.tunggu ? r('UJ belum lapor DO', num(o.tunggu) + ' trip · ' + rp(o.tungguUj), 'belum dihitung gaji') : '')
      + r('Rekening', o.rek ? (o.bank || 'BANK') + ' ' + o.rek : 'belum ada', o.nik || '')
      + '<div class="gjmKecil">' + tombol('slippdf', o.driver, 'Slip PDF') + tombol('slipxlsx', o.driver, 'Slip Excel') + '</div></div>';
    return h;
  }
  function daftarDriver() {
    var L = H.driver.filter(function (o) { return cocok(o, o.driver, [o.lambung].concat(o.lambungList.map(function (l) { return l[0]; }))); });
    if (!L.length) return '<p class="gjmKet">' + (cari ? 'Tidak ada yang cocok.' : 'Belum ada gaji driver di bulan ini.') + '</p>';
    return L.map(function (o) { var k = 'd:' + o.driver;
      return '<button type="button" class="gjmBaris" data-m="buka:' + esc(k) + '" aria-expanded="' + !!buka[k] + '"><span><b>' + esc(o.driver) + '</b><small>' + esc(lmbLabel(o) + ' · ' + num(o.rit) + ' rit · kotor ' + rp(o.gajiKotor) + (o.dipotong ? ' · potong ' + rp(o.dipotong) : '') + (psuDrv(o) ? ' · ' + psuDrv(o).n + ' trip belum rekonsil PSU' : '')) + '</small></span><em' + (sisaT(o) < 0 ? ' class="gjmMinus"' : '') + '>' + esc(rp(sisaT(o))) + '</em></button>' + (buka[k] ? rinciDriver(o) : ''); }).join('');
  }
  function daftarUnit() {
    var L = unitList().filter(function (u) { return cocok(u, u.lambung, u.driver.map(function (x) { return x[0]; }).concat(u.utama ? H.driver.filter(function (o) { return (o.lambung || lmbGantung(o) || TANPA_UNIT) === u.lambung; }).map(function (o) { return o.driver; }) : [])); }); /* gaji-minus-mtb-22des */
    if (!L.length) return '<p class="gjmKet">' + (cari ? 'Tidak ada yang cocok.' : 'Belum ada unit di bulan ini.') + '</p>';
    return L.map(function (u) { var k = 'u:' + u.lambung, U = u.utama;
      return '<button type="button" class="gjmBaris" data-m="buka:' + esc(k) + '" aria-expanded="' + !!buka[k] + '"><span><b>' + esc(u.lambung) + '</b><small>' + esc(u.buatan ? (u.gantung ? 'unit dari trip gantung (DO belum masuk) · ' : 'driver tanpa trip & tanpa trip gantung · ') + U.n + ' driver' : num(u.rit) + ' rit · ' + u.driver.length + ' driver · gaji rit ' + rp(u.gajiRit)) + '</small></span><em' + (U && sisaT(U) < 0 ? ' class="gjmMinus"' : '') + '>' + esc(U ? rp(sisaT(U)) : '-') + '</em></button>'
        + (buka[k] ? '<div class="gjmRinci">' + r('Rit', num(u.rit) + ' rit') + r('Ton dibayar', num(u.ton, 2) + ' t') + r('Borongan', rp(u.borongan)) + r('Uang jalan', rp(-u.uj)) + r('Gaji rit (borongan − UJ − solar)', rp(u.gajiRit)) + (u.bonusKm ? r('Bonus KM', rp(u.bonusKm), num(u.km) + ' km') : '')
          + '<div class="gjmSub">Driver yang membawa</div>' + u.driver.map(function (x) { return r(x[0], num(x[1]) + ' rit', 'gaji rit ' + rp(x[2])); }).join('')
          + (U ? '<div class="gjmSub">Driver dengan unit utama ini (' + U.n + ')</div>' + r('Gaji kotor', rp(U.gajiKotor)) + r('Dipotong', rp(-U.dipotong)) + r('Sisa gaji', rp(sisaT(U)), '', 't') + (U.terbawa > 0 ? r('Harus dibayar bulan ini', rp(U.bersih)) + r('Utang kasbon', rp(-U.terbawa), U.minus.join(' · ') + ' · dipotong dari gaji ' + bulan(blnDep())) : '') : '') /* gaji-minus-mtb-22des */
          + (u.buatan ? '' : '<div class="gjmKecil">' + tombol('unitpdf', u.lambung, 'PDF unit') + tombol('unitxlsx', u.lambung, 'Excel unit') + '</div>') + '</div>' : ''); }).join(''); /* gaji-minus-mtb-22des: unit buatan (gantung / belum ada unit) tidak punya export unit */
  }
  function hal() {
    var h = '';
    var per = (H && H.periodes) || (periode ? [periode] : []);
    if (per.length) h += '<div class="gjmPer" role="group" aria-label="Bulan">' + per.slice(0, 6).map(function (p) { var on = p === (H && H.periode); return '<button type="button" class="tKecil' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-m="per:' + esc(p) + '"' + (memuat ? ' disabled' : '') + '>' + esc(bulanPendek(p)) + '</button>'; }).join('') + '</div>';
    if (galat) h += '<div class="kartu gjmGalat" role="alert"><p>' + esc(galat) + '</p>' + (!H ? '<button type="button" class="tKecil" data-m="ulang" style="margin-top:10px;min-height:44px;width:100%">Coba lagi</button>' : '') + '</div>';
    if (!H) return h + (memuat ? '<div class="kartu"><p class="gjmKet" style="margin:0">Menghitung gaji… (pertama kali bisa 20–40 detik)</p></div>' : '');
    var T = H.total;
    h += '<div class="kartu"><div class="gjmRing"><div class="lebar"><small>Sisa gaji ' + esc(bulan(H.periode)) + (H.tutupBuku ? ' · tutup buku' : ' · draf') + '</small><b' + (sisaT(T) < 0 ? ' class="gjmMinus"' : '') + '>' + esc(rp(sisaT(T))) + '</b></div>'
      + '<div><small>Driver</small><b>' + num(T.driver) + '</b></div><div><small>Rit</small><b>' + num(T.rit) + '</b></div><div><small>Gaji kotor</small><b>' + esc(rp(T.gajiKotor)) + '</b></div><div><small>Dipotong (kasbon + cicilan)</small><b>' + esc(rp(T.dipotong)) + '</b></div>'
      + (T.terbawa ? '<div><small>Harus dibayar ke driver</small><b>' + esc(rp(T.bersih)) + '</b></div><div><small>Utang kasbon (dipotong gaji ' + esc(bulan(blnDep())) + ')</small><b class="gjmMinus">' + esc(rp(-T.terbawa)) + '</b></div>' + '<div class="lebar"><small>Kasbon lebih besar dari gaji</small><span class="gjmMinusKet">' + H.driver.filter(function (o) { return o.terbawa > 0; }).map(function (o) { return esc(ketMinus(o)); }).join('<br>') + '</span></div>' : '') + '</div>' /* gaji-minus-mtb-22des */
      + '<p class="gjmKet">Hitungan = halaman Gaji Input DO MURATARA' + (H.cek && H.cek.tunggu ? ' · ' + num(H.cek.tunggu) + ' trip belum lapor DO belum dihitung' : '') + ' · diambil ' + esc(H.diambil || '') + (memuat ? ' · memuat ulang…' : '') + ' · <button type="button" class="tKecil" data-m="segar" style="min-height:34px;padding:4px 10px"' + (memuat ? ' disabled' : '') + '>Muat ulang</button></p></div>';
    h += psuHtml(); /* gaji-psu-mtb-21des */
    h += '<div class="gjmSeg" role="tablist">' + [['driver', 'Per driver (' + H.driver.length + ')'], ['unit', 'Per unit (' + unitList().length + ')']].map(function (x) { return '<button type="button" role="tab" aria-selected="' + (lihat === x[0]) + '" class="tKecil' + (lihat === x[0] ? ' on' : '') + '" data-m="lihat:' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    h += '<input class="isian" type="search" id="gjmCari" placeholder="Cari driver atau lambung" aria-label="Cari" value="' + esc(cari) + '" style="margin-bottom:10px">';
    h += '<div class="kartu" id="gjmDaftar">' + (lihat === 'unit' ? daftarUnit() : daftarDriver()) + '</div>';
    if (info) h += '<div class="kartu gjmInfo" aria-live="polite"><p>' + info + '</p></div>';
    h += '<div class="kartu"><span class="gjmSub" style="display:block;margin-top:0">Export ' + esc(bulan(H.periode)) + '</span><div class="gjmAksi">'
      + (lihat === 'unit' ? tombol('unitxlsx', '', 'Excel per unit') + tombol('unitpdf', '', 'PDF per unit', true) : tombol('xlsx', '', 'Excel gaji') + tombol('pdf', '', 'PDF gaji', true)) + '</div>'
      + '<div class="gjmKecil">' + (lihat === 'unit' ? tombol('xlsx', '', 'Excel gaji per driver') + tombol('pdf', '', 'PDF gaji per driver') : tombol('unitxlsx', '', 'Excel per unit') + tombol('unitpdf', '', 'PDF per unit')) + tombol('slippdf', '', 'Slip semua driver (PDF)') + '</div>'
      + (HASIL ? '<button type="button" class="tKecil gjmBerkas' + (KETUK ? ' ketuk' : '') + '" data-m="simpan">' + (KETUK ? 'Ketuk di sini: simpan / kirim ' : 'Simpan lagi: ') + esc(HASIL.nama) + '</button>' : '')
      + '<p class="gjmKet">Berkas = export halaman Gaji Input DO (Excel: rekap + rekening + per unit + rincian trip + kasbon). Rekening disamarkan. Langsung tersimpan jadi berkas.</p></div>';
    return h;
  }
  function gambar() {
    if (!el) return; var g = el.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0;
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-m="tutup" aria-label="Kembali">‹</button><div class="nm">MURATARA<b>Gaji driver</b></div></div><div class="ksnIsi">' + hal() + '</div>';
    var g2 = el.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
  }
  function klik(ev) {
    var b = ev.target.closest('[data-m]'); if (!b || !el || !el.contains(b) || b.disabled) return;
    var g = b.getAttribute('data-m'), i = g.indexOf(':'), n = i < 0 ? g : g.slice(0, i), v = i < 0 ? '' : g.slice(i + 1);
    if (n === 'tutup') return tutup();
    if (n === 'per') { if (memuat || sibuk || (H && v === H.periode)) return; periode = v; H = null; buka = {}; HASIL = null; info = ''; return muat(false); }
    if (n === 'ulang') return muat(false);
    if (n === 'segar') return muat(true);
    if (n === 'lihat') { lihat = v === 'unit' ? 'unit' : 'driver'; return gambar(); }
    if (n === 'buka') { buka[v] = !buka[v]; return gambar(); }
    if (n === 'psu') { if (window.WHL_GAJIPSU) window.WHL_GAJIPSU.buka({ panggil: panggil, roti: roti, periode: (H && H.periode) || periode, berubah: function () { HASIL = null; muat(true); } }); else roti('Layar rekonsil belum termuat. Tutup lalu buka lagi app.'); return; } /* gaji-psu-mtb-21des */
    if (n === 'simpan') return simpanBerkas();
    if (n === 'b') { var j = v.indexOf(':'); return berkas(v.slice(0, j), v.slice(j + 1)); }
  }
  function ketik(ev) { if (ev.target && ev.target.id === 'gjmCari') { cari = ev.target.value; var d = el.querySelector('#gjmDaftar'); if (d) d.innerHTML = lihat === 'unit' ? daftarUnit() : daftarDriver(); } }
  function bukaLayar(j) {
    if (el && !document.body.contains(el)) lupakan(); /* bersih-bug-23des: layar disapu dari luar */
    J = j || J || {}; if (!mtb()) { roti('Gaji ini khusus site MURATARA.'); return; }
    gaya(); galat = ''; info = '';
    if (!el) { el = document.createElement('div'); el.className = 'lapis ksnLapis gjmLapis'; document.body.appendChild(el); var e = el; requestAnimationFrame(function () { e.classList.add('tampil'); }); el.addEventListener('click', klik); el.addEventListener('input', ketik); }
    gambar(); if (!H && !memuat) muat(false);
  }
  function tutup() { if (window.WHL_GAJIPSU && window.WHL_GAJIPSU.terbuka()) return window.WHL_GAJIPSU.tutup(); /* gaji-psu-mtb-21des */ if (!el) return false; if (sibuk) roti('Berkas tetap disiapkan, tersimpan sendiri kalau sudah jadi.'); /* bersih-bug-23des: layar selalu bisa ditutup */ var e = el; el = null; urut++; memuat = false; e.classList.remove('tampil'); setTimeout(function () { e.remove(); }, 260); return true; }

  /** bersih-bug-23des: keluar akun / sesi habis / kunci 4 jam. Layar dibuang saat itu juga, data gaji akun lama dikosongkan, jawaban yang masih jalan diabaikan. */
  function lupakan() {
    if (window.WHL_GAJIPSU && window.WHL_GAJIPSU.lupakan) window.WHL_GAJIPSU.lupakan();
    if (el) { el.remove(); el = null; } urut++; urutB++; GT_NO++; memuat = false; sibuk = ''; J = H = GT = HASIL = null; KETUK = false; galat = info = periode = cari = ''; lihat = 'driver'; buka = {};
  }

  window.WHL_GAJIMTB = { buka: bukaLayar, tutup: tutup, lupakan: lupakan, terbuka: function () { return !!el; }, mtb: mtb, _uji: { hal: hal, set: function (h) { H = h; periode = h.periode; }, lihat: function (x) { lihat = x; }, gantung: function (p) { GT = p; }, unitList: function () { return unitList(); } } };
})();
