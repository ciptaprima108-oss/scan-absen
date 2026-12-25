/* WHL App — ADMINISTRASI: MINTA UANG JALAN site MURATARA (Bayung) lewat antrean (antrean-bayung-19des, Dodi 19 Des 2026). HANYA site MURATARA.
 * Reza: "uang jalan ini ataupun nota yg dari bayung ini masuk ke antrean gaspol ... pencatatan terpisah jangan campur yg servo",
 *       "boucher solar tidak pakai lagi broo, jadi uang borongannyaa saja standar nya 1,8 jt / rit tapi ttp bisa di ubah ubah", "bikin lebih cepat".
 * Alur: admin / pengawas Bayung membuat permintaan di sini -> antrean server INPUTDO MTB -> admin UJ SERVO ACC / tolak di Antrean GASPOL SERVO
 *       -> trip dibuat di DB MTB (UJ = borongan per rit, solar 0, tanpa voucher) -> Rekap Bayung. Tidak ada data SERVO yang disentuh.
 * Server (AntreanBayung.gs, Dodi-1): fn bayOpsi, bayMinta, baySaya, bayBatal lewat pintu api:'admin' yang sama (panggil di adm-app.js).
 * SALAH MANUSIA: semua isian dipilih dari daftar (kecuali borongan & catatan), konfirmasi sebelum kirim, tombol terkunci saat mengirim,
 *       kirim ulang dengan isi sama = cid sama (server menjawab jawaban pertama), nominal < Rp 500.000 / > Rp 5.000.000 per rit ditanya dulu,
 *       permintaan yang masih MENUNGGU bisa dibatalkan (dengan alasan). Tidak ada data permintaan yang disimpan di HP.
 * rekening-buktitf-19des (4.42): Reza "yg input rekening admin bayung, admin servo hanya acc dan setelah acc dia melampirkan bukti tf nyaa, baru tiket itu selesai bro".
 *       Form wajib Rekening tujuan (bank, no. rekening angka saja, atas nama) + tampil di konfirmasi. Status: MENUNGGU -> ACC (menunggu bukti TF, biru)
 *       -> SELESAI (hijau, bukti TF terlampir; tombol Lihat bukti TF -> fn bayBukti). Nomor rekening di daftar selalu disamarkan (4 digit terakhir).
 * uj-rekening-riwayat-mtb-25des: Pak Fanza "waktu ambil UJ no rekeningnya keluar yang sudah pernah ada riwayatnya, tapi nanti bisa diganti juga".
 *       Pilih driver -> fn bayRek (server) -> rekening terakhir driver itu terisi, bertanda dari riwayat + tanggal terakhir dipakai. Selalu bisa diganti / dikosongkan.
 *       Ganti driver: isian otomatis driver lama langsung dibuang; ketikan admin tidak ditimpa tapi WAJIB dipilih dulu (pakai riwayat / kosongkan / tetap).
 *       Nomor hanya di memori selama form terbuka (tidak disimpan di HP). */
(function () {
  'use strict';
  var RK = null, BK = {}, BKL = null, J = null, esc, rp, DSt = 0, memuatD = false, memuatO = false, galatD = '', L = '', O = null, DS = null, F = null, PL = null, BT = null, HS = null, muat = '', galat = '', sibuk = false, pesan = '', salah = '', cid = '', kirimT = '', awal = '', buang = 0, urut = 0, LIHAT = 'saya', putar = null, ARAH = '';
  var IZB = false, IZ = null, IZL = null, IZT = 0, IZIN_LABEL = 'IZIN GANTUNGAN – PERLU ACC PIMPINAN'; /* uj-gantung-izin-21des: IZB = boleh ACC izin (server), IZ = izin menunggu, IZL = layar ACC izin */
  var STD = 1800000, WAJAR = [500000, 5000000], BATAS = [100000, 10000000];
  var ALASAN = ['Salah input', 'Dobel', 'Driver tidak jadi jalan', 'Ganti unit atau driver'];
  var BANK = ['BCA', 'BRI', 'Mandiri', 'BNI', 'BSI'];
  var ST = { MENUNGGU: ['Menunggu ACC', 'kuning', ''], DIPROSES: ['Diproses SERVO', 'kuning', ''], ACC: ['ACC - menunggu bukti TF', 'biru', 'biru'], SELESAI: ['SELESAI', 'hijau', 'hijau'], DITRANSFER: ['Ditransfer', 'hijau', 'hijau'], DITOLAK: ['Ditolak', 'merah', 'merah'], DIBATALKAN: ['Dibatalkan', '', 'abu'], 'MENUNGGU PIMPINAN': ['⛔ IZIN GANTUNGAN – PERLU ACC PIMPINAN', 'merah', 'merah'] }; /* uj-gantung-izin-21des */
  function pasang(j) { J = j; esc = j.esc; rp = j.rp; return api; }
  function W3() { return window.WHL_3D && window.WHL_3D.kepala ? window.WHL_3D : null; }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function angka(s) { var x = String(s == null ? '' : s).replace(/[^\d]/g, ''); return x === '' ? '' : Number(x); }
  function tb(g, t, kls, tambah) { return '<button type="button" class="' + (kls || 'tKecil') + '" data-g="' + esc(g) + '"' + (tambah || '') + '>' + t + '</button>'; }
  function gambar(atas) { J.gambar(atas); }
  function gaya() {
    if (window.WHL_ADMUJ && window.WHL_ADMUJ.gaya) window.WHL_ADMUJ.gaya(); /* .ujPil .ujRit .ujTot .ujDaftar dipakai bersama form Uang jalan */
    if (document.getElementById('admBayGaya')) return; var s = document.createElement('style'); s.id = 'admBayGaya';
    s.textContent = '.bayTot{display:flex;justify-content:space-between;align-items:baseline;gap:10px;border-top:1px solid var(--garis);margin-top:12px;padding-top:10px;font-size:14.5px}.bayTot b{font-size:21px;font-variant-numeric:tabular-nums;text-align:right;overflow-wrap:anywhere}.bayRp{display:flex;align-items:center;gap:8px}.bayRp span{font-weight:800;color:var(--redup)}.bayRp .isian{flex:1;min-width:0;font-size:18px;font-weight:800;font-variant-numeric:tabular-nums}'
      + '.bayItem .bayAksi{display:flex;gap:8px;margin-top:10px}.bayItem .bayAksi button{flex:1;min-height:46px;margin:0}.bayItem .m b{color:var(--teks)}.bayAlasan{display:block;margin-top:6px;font-size:13px;line-height:1.45;font-weight:700;color:var(--tMerah)}.bayLihat{margin:0 0 10px}.bayLihat button{min-height:44px}'
      + '.bayRek label{display:block;font-size:13px;font-weight:700;color:var(--redup);margin:12px 0 6px}.bayRek .isian{width:100%;box-sizing:border-box}.bayRek #bayNoRek{font-size:18px;font-weight:800;letter-spacing:.5px;font-variant-numeric:tabular-nums}.bayRek #bayAn{text-transform:uppercase}.bayRek .admSalah{outline:2px solid var(--tMerah)}'
      + '.bayRwy{margin:12px 0 0;padding:10px 12px;border-radius:12px;border:1.5px solid var(--garis);font-size:13.5px;line-height:1.5;overflow-wrap:anywhere}.bayRwy b{display:block;font-size:14.5px}.bayRwy.ok{border-color:var(--tHijau)}.bayRwy.ok b{color:var(--tHijau)}.bayRwy.awas{border:2px solid var(--tMerah);background:rgba(220,38,38,.1)}.bayRwy.awas b{color:var(--tMerah)}.bayRwy button{display:block;width:100%;min-height:48px;margin-top:8px;text-align:left;overflow-wrap:anywhere;white-space:normal}.bayRwy button small{display:block;opacity:.85;font-weight:500}.bayRwy button[aria-pressed="true"]{outline:2px solid var(--tHijau)}' /* uj-rekening-riwayat-mtb-25des */
      + '.bayItem .bayBukti{display:block;width:100%;min-height:46px;margin-top:10px}.bayFoto{display:block;width:100%;height:auto;border-radius:12px;background:#0002}'
      + '.bayGt{border:3px solid var(--tMerah,#dc2626)!important;background:rgba(220,38,38,.13)!important;box-shadow:0 0 0 3px rgba(220,38,38,.16)}.bayGt .gtJd{color:var(--tMerah,#dc2626);font-size:21px;line-height:1.25;font-weight:900;margin:0 0 8px}.bayGt .gtKet{font-size:14.5px;line-height:1.5;margin:0 0 10px}.bayGt .gtTr{display:block;padding:8px 0;border-top:1px solid rgba(220,38,38,.35)}.bayGt .gtTr b{font-size:17px}.bayGt .gtTr small{display:block;font-size:13.5px;line-height:1.45;opacity:.92;overflow-wrap:anywhere}'
      + '.tUtama.bayIzinT{background:var(--tMerah,#dc2626)!important;border-color:var(--tMerah,#dc2626)!important;color:#fff!important}.bayIzinL{display:block;margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(220,38,38,.14);border:1.5px solid var(--tMerah,#dc2626);font-size:13px;line-height:1.45;overflow-wrap:anywhere}.bayIzinL b{color:var(--tMerah,#dc2626)}.bayIzinOk{display:block;margin-top:6px;font-size:13px;font-weight:700;color:var(--tHijau)}.bayIzinTanya .admTanya .bx,.bayIzinTanya [role="alertdialog"]{border:3px solid var(--tMerah,#dc2626)!important;box-shadow:0 0 0 4px rgba(220,38,38,.25)!important}.bayIzinTanya .admTanya .bx>b{color:var(--tMerah,#dc2626)}' /* uj-gantung-izin-21des */
      + '.w3-layar .bayTot{border-color:var(--w3-gr)}@media(max-width:359px){.bayItem .bayAksi{flex-direction:column}}';
    document.head.appendChild(s);
  }

  /* ---------- jaringan ---------- */
  function galatTeks(e) { return e && e.belum && /tidak dikenal/i.test(e.message || '') ? 'Antrean uang jalan belum dipasang di server MURATARA. Coba lagi nanti.' : (e && e.message) || 'Gagal memuat.'; }
  /** unit, driver, rute (bayOpsi). Disimpan selama layar Administrasi terbuka; juga dimuat diam-diam saat tab Uang jalan dibuka supaya form langsung siap. */
  function muatSemua(segar) {
    var no = ++urut; muat = 'semua'; galat = ''; if (O && !segar) { muat = ''; if (!F) baruForm(); return gambar(); } gambar();
    J.panggil('bayOpsi', {}).then(function (h) {
      if (no !== urut || !J.hidup() || !L) return; muat = ''; if (J.habisSesi(h)) return;
      if (!h.ok) { galat = h.pesan || 'Belum bisa dimuat.'; return gambar(); } O = h; if (!F) baruForm(); gambar();
    }, function (e) { if (no !== urut || !J.hidup() || !L) return; muat = ''; galat = galatTeks(e); gambar(); });
  }
  /** daftar saja, diam-diam (isian yang sedang diketik tidak terganggu) */
  function segarDaftar() {
    if (memuatD) return; memuatD = true; J.panggil('baySaya', {}).then(function (h) { memuatD = false; if (!h || h.login === false) return; if (!h.ok) { galatD = h.pesan || 'Daftar permintaan belum bisa dimuat.'; } else { galatD = ''; DS = h.list || []; DSt = Date.now(); IZB = !!h.izinBoleh; IZ = h.izinTunggu || []; /* uj-gantung-izin-21des */ } pasangDaftar(); jadwal(); }, function (e) { memuatD = false; galatD = galatTeks(e); pasangDaftar(); jadwal(); });
  }
  function pasangDaftar() { var d = document.getElementById('bayDaftar'); if (d) d.innerHTML = izinTab() + daftarHtml(); } /* uj-gantung-izin-21des */
  /** dipanggil adm-uj.js masukTab: daftar permintaan + opsi form (diam-diam) */
  function tabMuat(segar) {
    if (segar || !DS || Date.now() - DSt > 20000) segarDaftar(); else jadwal();
    if (!O && !memuatO) { memuatO = true; J.panggil('bayOpsi', {}).then(function (h) { memuatO = false; if (h && h.ok && !O) O = h; }, function () { memuatO = false; }); }
  }
  /** selama ada yang menunggu ACC dan layar terbuka: cek status tiap 30 detik */
  function jadwal() { clearTimeout(putar); putar = null; if (document.getElementById('bayDaftar') && DS && DS.some(function (x) { return x.status === 'MENUNGGU' || x.status === 'DIPROSES' || x.status === 'ACC' || x.status === 'MENUNGGU PIMPINAN'; })) putar = setTimeout(function () { putar = null; if (document.getElementById('bayDaftar') && !document.hidden) segarDaftar(); }, 30000); }

  /* ---------- form ---------- */
  function baruForm() { RK = null; F = { lambung: '', driver: '', rute: '', rit: 1, borongan: String(rp(O.borongan || STD)), catatan: '', bank: '', bankLain: '', noRek: '', atasNama: '', alasanIzin: '', rekUntuk: '', rekAuto: '' }; awal = JSON.stringify(F); buang = 0; cid = kirimT = ''; salah = ''; }
  function berubah() { return !!F && JSON.stringify(F) !== awal; }
  function bor() { return Number(angka(F.borongan)) || 0; }
  function ritMaks() { return Math.max(1, Number(O && O.ritMaks) || 6); }
  function total() { return bor() * F.rit; }
  /* unit-cps-mtb-19des: Reza "yg uang jalan ini hanya unit cps saja bro" -> hanya unit perusahaan CPS (SLT/BTJ/DIAS = subcon, lewat DO Subcon; tanpa keterangan perusahaan = tidak tampil) */
  function unitCps() { return (O && O.lambung || []).filter(function (x) { return String(x && x.perusahaan || '').trim().toUpperCase() === 'CPS'; }); } /* unit-cps-persis-19des: cocok persis, F-CPS (subcon) / PT CPS ditolak */
  /* ---------- rekening tujuan (rekening-buktitf-19des) ---------- */
  function bankIsi() { return (F.bank === 'Lainnya' ? F.bankLain : F.bank).replace(/\s+/g, ' ').trim(); }
  function noRekIsi() { return String(F.noRek || '').replace(/\s+/g, ''); }
  function anIsi() { return String(F.atasNama || '').replace(/\s+/g, ' ').trim().toUpperCase(); }
  function rekSalah() { if (rekLain()) return 'rekLain'; if (bankIsi().replace(/[^A-Za-z]/g, '').length < 2) return 'bank'; if (!/^\d{6,20}$/.test(noRekIsi())) return 'noRek'; if (anIsi().replace(/[^A-Za-z]/g, '').length < 3) return 'atasNama'; return ''; }
  /** samarkan nomor: setiap deret angka >4 digit tinggal 4 digit terakhir (******7890) */
  function samar(t) { return String(t == null ? '' : t).replace(/\d{5,}/g, function (d) { return new Array(d.length - 3).join('*') + d.slice(-4); }); }
  /* ---------- riwayat rekening driver (uj-rekening-riwayat-mtb-25des) ----------
     F.rekUntuk = driver pemilik isian rekening sekarang, F.rekAuto = sidik isian yang diisi app (sama = belum disentuh admin). RK = {drv, st, L, kembar} */
  function rekKunci() { return [bankIsi().toUpperCase(), noRekIsi(), anIsi()].join('|'); }
  function rekAda() { return !!(F.bank || F.bankLain.trim() || F.noRek.trim() || F.atasNama.trim()); }
  function rekOto() { return !!F.rekAuto && F.rekAuto === rekKunci(); }
  function rekKosong() { F.bank = F.bankLain = F.noRek = F.atasNama = F.rekAuto = F.rekUntuk = ''; }
  /** isian rekening diketik untuk driver lain: harus diputuskan admin sebelum kirim */
  function rekLain() { return !!(F.rekUntuk && F.driver && norm(F.rekUntuk) !== norm(F.driver) && rekAda()); }
  function rekPasang(r) { var b = BANK.filter(function (x) { return norm(x) === norm(r.bank); })[0]; F.bank = b || 'Lainnya'; F.bankLain = b ? '' : r.bank; F.noRek = r.noRek; F.atasNama = r.atasNama; F.rekUntuk = F.driver; F.rekAuto = rekKunci(); if (/^(bank|noRek|atasNama|rekLain)$/.test(salah)) salah = ''; }
  function rekTgl(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? Number(m[3]) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(m[2]) - 1] + ' ' + m[1] : String(s || '-'); }
  /** riwayat yang sama dengan isian sekarang (bank + nomor), null = beda */
  function rekCocok() { return RK && RK.st === 'ada' && norm(RK.drv) === norm(F.driver) ? RK.L.filter(function (r) { return norm(r.bank) === norm(bankIsi()) && r.noRek === noRekIsi(); })[0] || null : null; }
  /** satu-satunya jalan mengganti driver di form */
  function setDriver(v) {
    if (norm(v) === norm(F.driver)) return; if (rekOto()) rekKosong(); /* isian otomatis driver lama tidak pernah terbawa */
    F.driver = v; RK = null; if (v && rekAda() && !F.rekUntuk) F.rekUntuk = v; if (v) muatRek();
  }
  function muatRek() {
    var k = RK = { drv: F.driver, st: 'muat', L: [], kembar: false };
    J.panggil('bayRek', { driver: k.drv }, 30000).then(function (h) {
      if (RK !== k || !F || !J.hidup()) return; if (J.habisSesi(h)) return; if (!h.ok) k.st = 'galat';
      else { k.L = Array.isArray(h.rekening) ? h.rekening : []; k.kembar = !!h.kembar; k.st = k.L.length ? 'ada' : 'kosong'; if (k.L.length && !k.kembar && !rekAda()) rekPasang(k.L[0]); }
      if (L === 'form' && !sibuk) gambar();
    }, function (e) { if (RK !== k || !F || !J.hidup()) return; k.st = e && e.belum && /tidak dikenal/i.test(e.message || '') ? 'belum' : 'galat'; if (L === 'form' && !sibuk) gambar(); });
  }
  function rekTombol(r, i) { return '<button type="button" class="tKecil" data-g="bayRekPakai:' + i + '" aria-pressed="' + (rekCocok() === r && !rekLain()) + '">' + esc(r.bank + ' ' + r.noRek) + '<small>a.n. ' + esc(r.atasNama) + ' · terakhir ' + esc(rekTgl(r.terakhir)) + (r.kali > 1 ? ' · ' + esc(r.kali) + 'x dipakai' : '') + '</small></button>'; }
  function rekInfo() {
    if (!F.driver) return ''; var k = RK && norm(RK.drv) === norm(F.driver) ? RK : null, c = rekCocok(), ada = rekAda(), semua = k && k.st === 'ada' ? k.L.map(rekTombol).join('') : '', kosongkan = ada ? tb('bayRekKosong', 'Kosongkan rekening', 'tKecil') : '';
    if (rekLain()) return '<div class="bayRwy awas" role="alert"><b>Driver sudah diganti, rekening belum</b>Isian di bawah diketik untuk ' + esc(F.rekUntuk) + ', sekarang drivernya ' + esc(F.driver) + '. Pilih salah satu:' + (k && k.st === 'muat' ? '<br>Mencari riwayat ' + esc(F.driver) + '…' : k && k.st === 'kosong' ? '<br>' + esc(F.driver) + ' belum punya riwayat rekening.' : '') + semua + kosongkan + tb('bayRekTetap', 'Tetap pakai rekening ini untuk ' + esc(F.driver), 'tKecil') + '</div>';
    if (!k || k.st === 'belum') return '';
    if (k.st === 'muat') return '<div class="bayRwy" aria-live="polite"><span class="putar"></span> Mencari rekening yang pernah dipakai…</div>';
    if (k.st === 'galat') return '<div class="bayRwy" role="alert"><b>Riwayat rekening belum bisa dibaca</b>Isi manual, atau coba lagi.' + tb('bayRekUlang', 'Coba lagi', 'tKecil') + '</div>';
    if (k.st === 'kosong') return '<div class="bayRwy">Belum ada riwayat rekening untuk ' + esc(F.driver) + '. Isi manual, berikutnya keluar sendiri sesudah di-ACC.</div>';
    if (k.kembar && !c) return '<div class="bayRwy awas" role="alert"><b>Ada lebih dari satu driver bernama ' + esc(F.driver) + '</b>Tidak diisi otomatis. Pastikan orangnya, lalu pilih atau ketik sendiri.' + semua + kosongkan + '</div>';
    if (c) return '<div class="bayRwy ok" aria-live="polite"><b>Dari riwayat, terakhir dipakai ' + esc(rekTgl(c.terakhir)) + '</b>Cek dulu sebelum dikirim. Boleh diganti.' + (norm(c.atasNama) !== norm(anIsi()) ? '<br>Atas nama beda dari riwayat (' + esc(c.atasNama) + ').' : '') + (k.L.length > 1 ? '<br>' + esc(F.driver) + ' pernah pakai ' + k.L.length + ' rekening:' + semua : '') + kosongkan + '</div>';
    return '<div class="bayRwy"><b>' + (ada ? 'Beda dari riwayat' : 'Pernah dipakai ' + esc(F.driver)) + '</b>' + (ada ? 'Rekening yang diketik belum pernah dipakai ' + esc(F.driver) + '. Cek nomornya. Untuk kembali ke riwayat, ketuk:' : 'Ketuk untuk mengisi:') + semua + kosongkan + '</div>';
  }
  /** ketikan admin: pemilik isian = driver yang sedang dipilih. Isian yang masih milik driver lain tetap harus diputuskan. */
  function rekMilik() { if (!rekAda() || !F.rekUntuk) F.rekUntuk = F.driver; }
  function rekSegar() { var e = document.getElementById('bayRwy'); if (e) e.innerHTML = rekInfo(); }
  /** baris tambahan di kotak konfirmasi kirim */
  function rekTeks() { var c = rekCocok(); return c ? ['Rekening dari riwayat, terakhir dipakai ' + rekTgl(c.terakhir) + (norm(c.atasNama) !== norm(anIsi()) ? ', TAPI atas nama beda dari riwayat (' + c.atasNama + ')' : '')] : RK && RK.st === 'ada' && norm(RK.drv) === norm(F.driver) ? ['PERHATIKAN: rekening ini BEDA dari riwayat ' + F.driver + ' (terakhir ' + RK.L[0].bank + ' ' + samar(RK.L[0].noRek) + ')'] : []; }
  function halRek() {
    var f = F, lain = f.bank === 'Lainnya', sb = salah === 'bank', sn = salah === 'noRek', sa = salah === 'atasNama';
    return '<div class="kartu bayRek' + (sb || sn || sa ? ' admSalah' : '') + '" id="bayK_rek"><h3 class="admJd">Rekening tujuan</h3><p class="admUji" style="margin:0">Rekening driver yang menerima transfer. Wajib diisi.</p><div id="bayK_rekLain"><div id="bayRwy">' + rekInfo() + '</div></div>'
      + '<div id="bayK_bank"><label>Bank</label>' + chips(BANK, f.bank, 'bayBank') + '<button type="button" class="lain' + (lain ? ' on' : '') + '" aria-pressed="' + lain + '" data-g="bayBank:Lainnya">Lainnya</button></div>'
      + (lain ? '<input id="bayBankL" class="isian' + (sb ? ' admSalah' : '') + '" data-u="bay:bankLain" maxlength="40" autocomplete="off" placeholder="Nama bank" aria-label="Nama bank lainnya" value="' + esc(f.bankLain) + '" style="margin-top:8px">' : '') + '<p class="admNota">' + (sb ? esc(pesanKolom('bank')) : '') + '</p></div>'
      + '<div id="bayK_noRek"><label for="bayNoRek">No. rekening</label><input id="bayNoRek" class="isian' + (sn ? ' admSalah' : '') + '" data-u="bay:noRek" inputmode="numeric" maxlength="30" autocomplete="off" placeholder="angka saja" value="' + esc(f.noRek) + '"><p class="admNota" id="bayN_noRek">' + (sn ? esc(pesanKolom('noRek')) : '') + '</p></div>'
      + '<div id="bayK_atasNama"><label for="bayAn">Atas nama</label><input id="bayAn" class="isian' + (sa ? ' admSalah' : '') + '" data-u="bay:atasNama" maxlength="60" autocomplete="off" autocapitalize="characters" placeholder="nama di buku rekening" value="' + esc(f.atasNama) + '"><p class="admNota">' + (sa ? esc(pesanKolom('atasNama')) : '') + '</p></div></div>';
  }
  function cariLambung(l) { var n = norm(l); return unitCps().filter(function (x) { return norm(x.lambung) === n; })[0] || null; }
  function driverUnit(l) { var n = norm(l); return (O.driver || []).filter(function (x) { return norm(x.lambung) === n; }).map(function (x) { return x.nama; }); }
  function notaBor() { var b = bor(); if (!b) return 'Isi uang borongan per rit.'; if (b < BATAS[0] || b > BATAS[1]) return 'Di luar batas Rp ' + rp(BATAS[0]) + ' sampai Rp ' + rp(BATAS[1]) + '.'; if (b < WAJAR[0] || b > WAJAR[1]) return 'Tidak wajar, cek nolnya. Standar Rp ' + rp(O.borongan || STD) + '.'; return ''; }
  function chips(D, kini, g) { return '<div class="ujPil">' + D.map(function (x) { var on = norm(x) === norm(kini); return '<button type="button" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '" data-g="' + g + ':' + esc(x) + '">' + esc(x) + '</button>'; }).join(''); }
  function kotak(id, judul, isi, nota) { return '<div class="kartu" id="bayK_' + id + '"><h3 class="admJd">' + judul + '</h3>' + isi + '<p class="admNota" id="bayN_' + id + '">' + esc(nota || '') + '</p></div>'; }
  function halForm() {
    var f = F, u = f.lambung ? cariLambung(f.lambung) : null, dr = f.lambung ? driverUnit(f.lambung) : [], rt = (O.rute || []).slice(0, 6), h = '', nb = notaBor();
    if (f.driver && !dr.some(function (x) { return norm(x) === norm(f.driver); })) dr.unshift(f.driver); if (f.rute && !rt.some(function (x) { return norm(x) === norm(f.rute); })) rt.unshift(f.rute);
    if (pesan) h += '<div class="admInfo m" role="alert">' + esc(pesan) + '</div>';
    h += '<p class="admUji">Masuk antrean, lalu di-ACC admin uang jalan SERVO. Tanpa voucher dan solar: uang borongan ditransfer di depan lalu dipotong dari gaji.</p>';
    h += '<div class="kartu' + (salah === 'lambung' ? ' admSalah' : '') + '" id="bayK_lambung"><div class="admBr"><span class="t"><small>Unit (lambung)</small><span class="n">' + (esc(f.lambung) || 'Belum dipilih') + '</span>' + (u && (u.nopol || u.perusahaan) ? '<small style="margin-top:2px">' + esc([u.nopol, u.perusahaan].filter(Boolean).join(' · ')) + '</small>' : '') + '</span>' + tb('bayUnit', f.lambung ? 'Ganti' : 'Pilih unit') + '</div><p class="admNota">' + (salah === 'lambung' ? esc(pesanKolom('lambung')) : !f.lambung && !unitCps().length ? 'Belum ada unit CPS' : '') + '</p></div>';
    var gt = gantungDi(f.lambung); if (gt.length) h += gantungHtml(f.lambung, gt); /* uj-gantung-izin-21des: peringatan keras merah; form tetap bisa diisi tapi tombolnya jadi Minta izin ACC pimpinan */
    if (f.lambung) h += kotak('driver', 'Driver', chips(dr, f.driver, 'bayDrv') + '<button type="button" class="lain" data-g="bayDrvCari">' + (dr.length ? 'Driver lain' : 'Pilih driver') + '</button></div>', salah === 'driver' ? pesanKolom('driver') : '');
    if (f.lambung) h += kotak('rute', 'Rute', chips(rt, f.rute, 'bayRute') + ((O.rute || []).length > rt.length ? '<button type="button" class="lain" data-g="bayRuteCari">Rute lain</button>' : '') + '</div>', salah === 'rute' ? pesanKolom('rute') : '');
    if (f.lambung) h += kotak('rit', 'Jumlah rit', '<div class="ujRit">' + tb('bayRit:-1', '−', 'tKecil', ' aria-label="Kurangi rit"' + (f.rit <= 1 ? ' disabled' : '')) + '<b aria-live="polite">' + f.rit + ' rit</b>' + tb('bayRit:1', '+', 'tKecil', ' aria-label="Tambah rit"' + (f.rit >= ritMaks() ? ' disabled' : '')) + '</div>', salah === 'rit' ? pesanKolom('rit') : '');
    if (f.lambung) h += kotak('borongan', 'Uang borongan per rit', '<div class="bayRp"><span>Rp</span><input id="bayBor" class="isian' + (salah === 'borongan' || (nb && bor() && (bor() < BATAS[0] || bor() > BATAS[1])) ? ' admSalah' : '') + '" data-u="bay:borongan" inputmode="numeric" autocomplete="off" aria-label="Uang borongan per rit" value="' + esc(f.borongan) + '"></div>'
      + '<div id="bayStd">' + stdTombol() + '</div><div class="bayTot"><span>Total = Rp <span id="bayPer">' + rp(bor()) + '</span> × ' + f.rit + ' rit</span><b id="bayTotal">Rp ' + rp(total()) + '</b></div>', salah === 'borongan' ? pesanKolom('borongan') : nb);
    if (f.lambung) h += halRek();
    if (f.lambung) h += kotak('catatan', 'Catatan (boleh kosong)', '<input id="bayCat" class="isian" data-u="bay:catatan" maxlength="200" autocomplete="off" placeholder="mis. ganti driver, rit tambahan" aria-label="Catatan" value="' + esc(f.catatan) + '" style="width:100%">', '');
    if (f.lambung && gt.length) h += izinAlasanHtml(); /* uj-gantung-izin-21des */
    return '<div class="ujSempit">' + h + '</div>' + (f.lambung ? '<div class="admBawah">' + (gt.length ? tb('bayKirim', sibuk ? 'Mengirim…' : '⛔ Minta izin ACC pimpinan', 'tUtama bayIzinT', sibuk ? ' disabled' : '') : tb('bayKirim', sibuk ? 'Mengirim…' : 'Kirim ke antrean ACC', 'tUtama', sibuk ? ' disabled' : '')) + '</div>' : '');
  }
  /* uj-gantung-21des: Reza "gabisa pencet UJ bro di lambung tsb tulisannya masi ada Tiket / UJ yang belum selesai DO nya". Peta dari bayOpsi (server lama = kosong = tidak ada blok). Server tetap menolak. */
  function gantungDi(l) { var G = (O && O.gantung) || {}, n = norm(l), k = Object.keys(G).filter(function (x) { return norm(x) === n; })[0]; return k && Array.isArray(G[k]) ? G[k] : []; }
  function gantungHtml(l, gt) { /* uj-gantung-izin-21des: Reza "harusnya di warning dengan keras dl bro Jika unit tsb masih ada gantungan harus diselesaikan besar2" */
    return '<div class="kartu bayGt" id="bayK_gantung" role="alert"><p class="gtJd">⛔ UNIT INI MASIH ADA GANTUNGAN – HARUS DISELESAIKAN DULU</p>'
      + '<p class="gtKet"><b>' + esc(l) + '</b> masih punya ' + gt.length + ' Tiket / UJ yang belum selesai DO-nya. Selesaikan DO-nya dulu di Isi DO, lalu ketuk Cek lagi.</p>'
      + gt.map(function (t) { return '<span class="gtTr"><b>' + esc(t.id) + '</b><small>' + esc([t.tgl, t.hari ? t.hari + ' hari' : 'hari ini', t.driver, t.status].filter(Boolean).join(' · ')) + '</small></span>'; }).join('')
      + '<p class="gtKet" style="margin:10px 0 0">Kalau unit harus jalan sekarang: isi form, tulis alasannya, lalu ketuk <b>Minta izin ACC pimpinan</b>. Permintaan masuk antrean berlabel <b>' + IZIN_LABEL + '</b>. Admin SERVO baru bisa bayar sesudah di-ACC pimpinan.</p>'
      + tb('bayUlang', 'Cek lagi', 'tKecil', ' style="margin-top:10px;min-height:46px;width:100%"') + '</div>';
  }
  function izinAlasan() { return String((F && F.alasanIzin) || '').replace(/\s+/g, ' ').trim(); }
  function izinAlasanHtml() {
    var s = salah === 'alasanIzin';
    return '<div class="kartu bayGt' + (s ? ' admSalah' : '') + '" id="bayK_alasanIzin"><h3 class="admJd" style="color:var(--tMerah,#dc2626)">Alasan minta izin (wajib)</h3><input id="bayIzA" class="isian' + (s ? ' admSalah' : '') + '" data-u="bay:alasanIzin" maxlength="200" autocomplete="off" placeholder="mis. DO sudah di driver, belum sempat diinput" aria-label="Alasan minta izin" value="' + esc(F.alasanIzin || '') + '" style="width:100%"><p class="admNota">' + (s ? esc(pesanKolom('alasanIzin')) : 'Dibaca pimpinan sebelum ACC.') + '</p></div>';
  }
  function izinGtTeks(t) { return [t.id, t.tgl, t.hari ? t.hari + ' hari' : 'hari ini', t.driver, t.status].filter(Boolean).join(' · '); }
  /** tombol kirim saat lambung gantung: alasan wajib, lalu dialog peringatan keras (judul + isi), baru kirim berlabel izin */
  function periksaIzin(gt) {
    var f = F, a = izinAlasan(); if (a.replace(/[^A-Za-z]/g, '').length < 5) return tolak('alasanIzin');
    salah = ''; IZT = Date.now(); document.body.classList.add('bayIzinTanya'); var e = document.getElementById('bayK_gantung'); if (e) e.scrollIntoView({ block: 'start' });
    J.tanya({ judul: '⛔ UNIT INI MASIH ADA GANTUNGAN – minta izin ACC pimpinan?', isi: gt.map(function (t) { return 'Gantung: ' + izinGtTeks(t); }).concat([
      'Harus diselesaikan dulu. Ini BUKAN permintaan biasa: masuk antrean berlabel ' + IZIN_LABEL + '.', 'Admin SERVO TIDAK bisa bayar sebelum di-ACC pimpinan.',
      f.lambung + ' · ' + f.driver + ' · rute ' + f.rute + ', ' + f.rit + ' rit × Rp ' + rp(bor()) + ' = Rp ' + rp(total()), 'Transfer ke ' + bankIsi() + ' ' + noRekIsi() + ' a.n. ' + anIsi() + ' (cek nomornya)'], rekTeks(), ['Alasan: ' + a]),
      teksYa: 'Ya, minta izin ACC', ya: kirim });
  }
  /* ---------- pimpinan: Perlu ACC pimpinan (izin gantungan) ---------- */
  function izinTab() {
    if (!IZB || !IZ || !IZ.length) return '';
    return '<div class="kartu bayGt" style="margin-bottom:12px"><p class="gtJd" style="font-size:19px">⛔ Perlu ACC pimpinan · ' + IZ.length + '</p><p class="gtKet">Uang jalan untuk unit yang masih ada gantungan. Admin SERVO baru bisa bayar sesudah kamu ACC.</p>'
      + IZ.map(function (x) { return '<span class="gtTr"><b>' + esc(x.lambung) + ' · ' + esc(x.driver) + '</b><small>Rp ' + rp(x.total) + ' · ' + esc(x.rit) + ' rit · diminta ' + esc(x.diminta) + ' ' + esc(x.waktu) + '</small><small>Gantungan: ' + esc(x.izin) + '</small>' + tb('bayIzinBuka:' + x.id, 'Periksa lalu ACC / tolak', 'tKecil', ' style="margin-top:8px;min-height:46px;width:100%"') + '</span>'; }).join('') + '</div>';
  }
  function izinItem(x) {
    if (!x.izin) return '';
    if (x.status === 'MENUNGGU PIMPINAN') return '<span class="bayIzinL"><b>⛔ ' + IZIN_LABEL + '</b><br>Gantungan: ' + esc(x.izin) + (x.alasanIzin ? '<br>Alasan: ' + esc(x.alasanIzin) : '') + '</span>';
    return x.accPimpinan && !/^DITOLAK/i.test(x.accPimpinan) ? '<span class="bayIzinOk">✅ Izin gantungan di-ACC pimpinan ' + esc(x.accPimpinan) + '</span>' : '';
  }
  function bukaIzin(id) { var x = (IZ || []).filter(function (y) { return y.id === id; })[0]; if (!x) { J.roti('Izin itu sudah tidak menunggu.'); return segarDaftar(); } IZL = { x: x, tolak: false, alasan: '' }; salah = ''; buka('izin'); }
  function halIzin() {
    var x = IZL.x, baris = function (r) { return '<div class="ujTot"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; };
    return '<div class="ujSempit">' + (pesan ? '<div class="admInfo m" role="alert">' + esc(pesan) + '</div>' : '')
      + '<div class="kartu bayGt" role="alert"><p class="gtJd">⛔ ' + esc(x.lambung) + ' MASIH ADA GANTUNGAN</p><p class="gtKet">' + esc(x.id) + ' · diminta ' + esc(x.diminta) + ' · ' + esc(x.waktu) + '</p>'
      + String(x.izin || '').split(' | ').filter(String).map(function (g) { var p = g.split(' '); return '<span class="gtTr"><b>' + esc(p[0]) + '</b><small>' + esc(p.slice(1).join(' ')) + '</small></span>'; }).join('')
      + '<p class="gtKet" style="margin:10px 0 0"><b>Alasan:</b> ' + esc(x.alasanIzin || '-') + '</p></div>'
      + '<div class="kartu">' + [['Driver', esc(x.driver)], ['Rute', esc(x.rute)], ['Rit', esc(x.rit) + ' × Rp ' + rp(x.borongan)], ['Total', 'Rp ' + rp(x.total)], ['Rekening', esc(samar(x.rekening || ''))]].map(baris).join('') + '</div>'
      + (IZL.tolak ? '<div class="kartu" id="bayK_izinAls"><h3 class="admJd">Alasan tolak</h3><input id="bayIzAls" class="isian' + (salah === 'izinAls' ? ' admSalah' : '') + '" data-u="bay:izinAls" maxlength="200" autocomplete="off" aria-label="Alasan tolak" value="' + esc(IZL.alasan) + '" style="width:100%"><p class="admNota">' + (salah === 'izinAls' ? 'Tulis alasan tolak (minimal 3 huruf).' : '') + '</p></div>' : '')
      + '</div><div class="admBawah">' + (IZL.tolak ? tb('bayIzinTolakYa', sibuk ? 'Mengirim…' : 'Tolak izin ini', 'tUtama bayIzinT', sibuk ? ' disabled' : '')
        : '<div class="admDua">' + tb('bayIzinTolak', 'Tolak', 'tKecil', sibuk ? ' disabled' : '') + tb('bayIzinYa', sibuk ? 'Mengirim…' : 'ACC izin – boleh dibayar', 'tUtama', sibuk ? ' disabled' : '') + '</div>') + '</div>';
  }
  function tanyaIzin() { var x = IZL.x; J.tanya({ judul: 'ACC izin gantungan ' + x.lambung + '?', isi: [x.lambung + ' masih ada gantungan: ' + (x.izin || '-'), 'Sesudah ACC, admin SERVO boleh transfer Rp ' + rp(x.total) + ' ke ' + samar(x.rekening || ''), 'Nama kamu tercatat sebagai pemberi izin.'], teksYa: 'Ya, ACC izin', ya: function () { kirimIzin(true); } }); }
  function kirimIzin(setuju) {
    var b = IZL, a, no; if (sibuk || !b) return; a = String(b.alasan || '').replace(/\s+/g, ' ').trim();
    if (!setuju && a.replace(/[^A-Za-z]/g, '').length < 3) { salah = 'izinAls'; return gambar(); }
    salah = ''; no = ++urut; sibuk = true; pesan = ''; gambar();
    J.panggil('bayIzin', { id: b.x.id, setuju: setuju, alasan: a }, 120000).then(function (h) {
      if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== 'izin') return; if (J.habisSesi(h)) return;
      if (!h.ok) { pesan = h.pesan || 'Belum tersimpan.'; return gambar(true); }
      IZ = (IZ || []).filter(function (y) { return y.id !== b.x.id; }); IZL = null; J.roti(setuju ? 'Izin ' + b.x.id + ' di-ACC. Admin SERVO sekarang bisa transfer.' : 'Izin ' + b.x.id + ' ditolak.'); keluar(); DSt = 0; segarDaftar();
    }, function (e) { if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== 'izin') return; pesan = galatTeks(e) + ' Coba lagi.'; gambar(true); });
  }
  /** masuk form lagi: peta gantung disegarkan diam-diam (data bayOpsi lama tidak dipakai buta) */
  function segarGantung() { J.panggil('bayOpsi', {}).then(function (h) { if (!h || !h.ok || !O) return; var sidikO = function () { return JSON.stringify([O.gantung || {}, O.driver, O.lambung, O.rute]); }, lama = sidikO(); O.gantung = h.gantung || {}; ['driver', 'lambung', 'rute'].forEach(function (k) { if (Array.isArray(h[k]) && h[k].length) O[k] = h[k]; }); /* driver-baru-mtb-22des: driver & unit baru ikut segar tiap form dibuka */ if (lama !== sidikO() && J.hidup() && L === 'form' && !sibuk) gambar(); }, function () { /* diam */ }); }
  function stdTombol() { var s = O.borongan || STD; return bor() !== s ? tb('bayStd', 'Pakai standar Rp ' + rp(s), 'tKecil', ' style="margin-top:8px;min-height:46px"') : '<p class="admUji" style="margin:8px 0 0">Standar Rp ' + rp(s) + ' per rit. Boleh diubah.</p>'; }
  function pesanKolom(k) { return { lambung: 'Pilih unitnya.', driver: 'Pilih driver dari daftar.', rute: 'Pilih rutenya.', rit: 'Rit 1 sampai ' + ritMaks() + '.', borongan: notaBor() || 'Cek nominalnya.', bank: 'Isi nama bank tujuan.', rekLain: 'Pilih dulu rekening untuk driver yang baru.', noRek: 'No. rekening hanya angka, 6 sampai 20 digit.', atasNama: 'Isi atas nama rekening.', alasanIzin: 'Tulis alasan minta izin, minimal 5 huruf (mis. DO sudah di driver, belum sempat diinput).' }[k] || ''; }
  /** ganti angka & tanda tanpa menggambar ulang (ketikan tidak hilang) */
  function segarkan() {
    if (L !== 'form' || !F) return; var a = document.getElementById('bayTotal'), p = document.getElementById('bayPer'), n = document.getElementById('bayN_borongan'), s = document.getElementById('bayStd'), k = document.getElementById('bayAngkaK');
    if (a) a.textContent = 'Rp ' + rp(total()); if (p) p.textContent = rp(bor()); if (n) n.textContent = notaBor(); if (s) s.innerHTML = stdTombol(); if (k) k.innerHTML = W3() ? W3().rupiah(total()) : 'Rp ' + rp(total());
  }

  /* ---------- daftar permintaan ---------- */
  /** bagian "Permintaan uang jalan" di tab Uang jalan MURATARA (a = gaya A) */
  function tab(a) {
    gaya(); return (a ? '<h3 class="w3-label admJdA">Permintaan uang jalan</h3><p class="w3-ket">' : '<h2 class="bag">Permintaan uang jalan</h2><p class="admUji">') + 'Yang menunggu ACC bisa diketuk untuk dibatalkan.</p>'
      + '<div class="segmen bayLihat" role="group" aria-label="Tampilkan">' + [['saya', 'Permintaan saya'], ['semua', 'Semua Bayung']].map(function (x) { return '<button type="button" class="' + (LIHAT === x[0] ? 'on' : '') + '" aria-pressed="' + (LIHAT === x[0]) + '" data-g="bayLihat:' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><div class="admDaftar" id="bayDaftar" aria-live="polite">' + izinTab() + daftarHtml() + '</div>';
  }
  function saya() { var S = J.sesi(), u = S && S.user; return u ? norm(u.nama) : ''; }
  function punyaSaya(x) { var s = saya(); return !s || norm(x.diminta) === s; }
  function daftar() { var D = DS || []; return LIHAT === 'saya' && saya() ? D.filter(punyaSaya) : D; }
  function daftarHtml() {
    if (!DS) return galatD ? '<div class="kartu" role="alert"><div class="kosong">' + esc(galatD) + '</div>' + tb('baySegar', 'Coba lagi', 'tKecil', ' style="width:100%;min-height:46px"') + '</div>' : '<div class="kartu"><div class="kosong"><span class="putar"></span> Memuat permintaan…</div></div>';
    var D = daftar(); if (!D.length) return '<div class="kartu"><div class="kosong">' + (LIHAT === 'saya' && DS.length ? 'Belum ada permintaan dari kamu. Ketuk Semua Bayung untuk melihat yang lain.' : 'Belum ada permintaan uang jalan.') + '</div></div>';
    return D.map(itemHtml).join('');
  }
  function itemHtml(x) {
    var s = ST[x.status] || [x.status || '-', '', ''], mn = x.status === 'MENUNGGU' || x.status === 'MENUNGGU PIMPINAN';
    return (mn ? '<div class="admTrip bayItem" role="button" tabindex="0" data-g="bayBatal:' + esc(x.id) + '" aria-label="' + esc(x.id + ', menunggu ACC. Ketuk untuk membatalkan') + '">' : '<div class="admTrip bayItem" style="cursor:default">') + '<span class="a"><b>' + esc(x.lambung) + ' · ' + esc(x.driver) + '</b><span class="chip ' + s[1] + '">' + esc(s[0]) + '</span></span>'
      + '<span class="m" style="display:block"><b>' + esc(x.rute) + '</b> · ' + esc(x.rit) + ' rit × Rp ' + rp(x.borongan) + ' = <b>Rp ' + rp(x.total) + '</b><br>' + esc(x.id) + ' · ' + esc(x.waktu) + (x.shift ? ' · shift ' + esc(x.shift) : '') + (x.diminta ? '<br>Diminta ' + esc(x.diminta) : '')
      + (x.catatan ? '<br>Catatan: ' + esc(x.catatan) : '') + (x.acc ? '<br>' + (x.status === 'DITOLAK' ? 'Ditolak' : 'ACC') + ' ' + esc(x.acc) + (x.waktuAcc ? ' · ' + esc(x.waktuAcc) : '') : '') + (x.rekening || x.transferKe ? '<br>Rekening ' + esc(samar(x.rekening || x.transferKe)) : '') + (x.idTrip ? '<br>Trip ' + esc(x.idTrip) : '') + '</span>'
      + (x.status === 'DITOLAK' || x.status === 'DIBATALKAN' ? (x.catatanAdmin ? '<span class="bayAlasan">Alasan: ' + esc(x.catatanAdmin) + '</span>' : '') : '')
      + (x.status === 'ACC' && !x.adaBukti ? '<span class="bayAlasan" style="color:var(--tBiru,var(--redup))">Menunggu admin SERVO melampirkan bukti transfer</span>' : '')
      + (x.adaBukti ? '<span class="m" style="display:block;margin-top:4px">Bukti TF' + (x.waktuBukti ? ' ' + esc(x.waktuBukti) : '') + (x.buktiOleh ? ' · ' + esc(x.buktiOleh) : '') + '</span>' + tb('bayBukti:' + x.id, 'Lihat bukti TF', 'tKecil bayBukti') : '')
      + izinItem(x) /* uj-gantung-izin-21des */
      + (mn ? '<span class="bayAlasan" style="color:var(--tKuning)">Ketuk untuk membatalkan</span></div>' : '</div>');
  }

  /* ---------- pilih dari daftar ---------- */
  function pilih(judul, isi, jadi, satu, kosong) { PL = { judul: judul, isi: isi, jadi: jadi, cari: '', satu: satu, kosong: kosong || '' }; buka('pilih'); }
  function daftarPilih() {
    if (!PL.isi.length && PL.kosong) return '<p class="admUji">' + esc(PL.kosong) + '</p>';
    var q = norm(PL.cari).replace(/\s+/g, ''), M = PL.isi.filter(function (x) { return !q || norm(x.v + ' ' + (x.s || '')).replace(/\s+/g, '').indexOf(q) > -1; }), T = M.slice(0, 80);
    return T.length ? T.map(function (x) { return '<button type="button" data-g="bayAmbil:' + PL.isi.indexOf(x) + '">' + esc(x.v) + (x.s ? '<small>' + esc(x.s) + '</small>' : '') + '</button>'; }).join('') + (M.length > T.length ? '<p class="admUji">' + (M.length - T.length) + ' lagi, ketik untuk mencari.</p>' : '') : '<p class="admUji">Tidak ada yang cocok. Yang di luar daftar tidak bisa dipakai.</p>';
  }
  function halPilih() { return '<input class="isian" type="search" id="bayCari" data-u="bay:cari" placeholder="Cari" aria-label="Cari" autocomplete="off" value="' + esc(PL.cari) + '" style="width:100%;margin-bottom:12px"><div class="ujDaftar' + (PL.satu ? ' satu' : '') + '" id="bayPilih">' + daftarPilih() + '</div>'; }
  function pilihUnit() { pilih('Pilih unit', unitCps().map(function (x) { return { v: x.lambung, s: [x.nopol, x.perusahaan, gantungDi(x.lambung).length ? 'DO belum selesai' : ''].filter(Boolean).join(' · ') }; }), function (v) { if (norm(v) !== norm(F.lambung)) { F.lambung = v; var d = driverUnit(v); setDriver(d.length === 1 ? d[0] : ''); } salah = salah === 'lambung' ? '' : salah; buka('form'); }, false, 'Belum ada unit CPS'); }
  function pilihDriver() { pilih('Pilih driver', (O.driver || []).map(function (x) { return { v: x.nama, s: x.lambung }; }).filter(function (x, i, A) { return A.map(function (y) { return y.v; }).indexOf(x.v) === i; }), function (v) { setDriver(v); if (salah === 'driver') salah = ''; buka('form'); }, true); }
  function pilihRute() { pilih('Pilih rute', (O.rute || []).map(function (x) { return { v: x }; }), function (v) { F.rute = v; if (salah === 'rute') salah = ''; buka('form'); }, true); }

  /* ---------- kirim ---------- */
  function keKotak(k) { var e = document.getElementById('bayK_' + k); if (e) { e.scrollIntoView({ block: 'center' }); var b = e.querySelector('input,button'); if (b) try { b.focus({ preventScroll: true }); } catch (x) { /* */ } } }
  function tolak(k) { salah = k; pesan = ''; gambar(); keKotak(k); }
  function periksa() {
    var f = F, b = bor(); if (!f.lambung) return tolak('lambung'); if (!f.driver) return tolak('driver'); if (!f.rute) return tolak('rute'); if (!(f.rit >= 1 && f.rit <= ritMaks())) return tolak('rit'); if (!b || b < BATAS[0] || b > BATAS[1]) return tolak('borongan'); var rs = rekSalah(); if (rs) return tolak(rs);
    var gt = gantungDi(f.lambung); if (gt.length) return periksaIzin(gt); /* uj-gantung-izin-21des */
    salah = ''; var isi = [f.lambung + ' · ' + f.driver, 'Rute ' + f.rute + ', ' + f.rit + ' rit × Rp ' + rp(b), 'Total Rp ' + rp(total()) + ' (ditransfer di depan, dipotong dari gaji)', 'Transfer ke ' + bankIsi() + ' ' + noRekIsi() + ' a.n. ' + anIsi() + ' (cek nomornya)'].concat(rekTeks(), f.catatan.trim() ? ['Catatan: ' + f.catatan.trim()] : [], ['Masuk antrean, menunggu ACC admin uang jalan SERVO.']);
    if (b < WAJAR[0] || b > WAJAR[1]) isi.unshift('PERHATIKAN: Rp ' + rp(b) + ' per rit ' + (b < WAJAR[0] ? 'di bawah Rp ' + rp(WAJAR[0]) : 'di atas Rp ' + rp(WAJAR[1])) + '. Standar Rp ' + rp(O.borongan || STD) + '. Sudah benar?');
    J.tanya({ judul: 'Kirim permintaan uang jalan?', isi: isi, teksYa: b < WAJAR[0] || b > WAJAR[1] ? 'Ya, nominal benar' : 'Ya, kirim', ya: kirim });
  }
  function dataKirim() { return { lambung: F.lambung, driver: F.driver, rute: F.rute, rit: F.rit, borongan: bor(), catatan: F.catatan.replace(/\s+/g, ' ').trim().slice(0, 200), bank: bankIsi(), noRek: noRekIsi(), atasNama: anIsi(), izinGantungan: gantungDi(F.lambung).length > 0, alasanIzin: gantungDi(F.lambung).length ? izinAlasan().slice(0, 200) : '' }; } /* uj-gantung-izin-21des */
  /** isi sama = cid sama: kirim ulang sesudah sinyal putus tidak membuat 2 permintaan */
  function kirim() {
    if (sibuk || !F) return; var d = dataKirim(), isi = JSON.stringify(d), no = ++urut; if (kirimT !== isi) { kirimT = isi; cid = J.cidBaru(); } d.cid = cid; sibuk = true; pesan = ''; gambar();
    J.panggil('bayMinta', d, 120000).then(function (h) {
      if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== 'form') return; if (J.habisSesi(h)) return;
      if (!h.ok && Array.isArray(h.gantung) && O) { O.gantung = O.gantung || {}; O.gantung[h.lambung || d.lambung] = h.gantung; pesan = h.kolom === 'alasanIzin' || h.izinAda ? (h.pesan || '') : ''; salah = h.kolom === 'alasanIzin' ? 'alasanIzin' : ''; gambar(true); return keKotak(salah || 'gantung'); } /* uj-gantung-izin-21des */ /* uj-gantung-21des: ditolak server */
      if (!h.ok) { pesan = h.pesan || 'Permintaan belum terkirim.'; salah = h.kolom || ''; gambar(true); if (salah) keKotak(salah); return; }
      RK = null; HS = { id: h.id, total: h.total || d.borongan * d.rit, d: d, status: h.status || 'MENUNGGU' }; kirimT = ''; F = null; DSt = 0; buka('hasil'); segarDaftar();
    }, function (e) { if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== 'form') return; pesan = galatTeks(e) + ' Isian masih ada. Kirim lagi, tidak akan tercatat dua kali.'; gambar(true); });
  }
  function halHasil() {
    var h = HS, d = h.d, W = W3(), rinci = [['Unit', esc(d.lambung)], ['Rute', esc(d.rute)], ['Rit', d.rit + ' × Rp ' + rp(d.borongan)], ['Rekening', esc(d.bank + ' ' + samar(d.noRek) + ' a.n. ' + d.atasNama)], ['Status', h.status === 'MENUNGGU PIMPINAN' ? '⛔ IZIN GANTUNGAN – menunggu ACC pimpinan, baru ACC admin SERVO' : 'Menunggu ACC admin SERVO, lalu bukti TF']]; /* uj-gantung-izin-21des */
    if (W) return W.sukses({ judul: h.status === 'MENUNGGU PIMPINAN' ? 'Izin terkirim ke pimpinan' : 'Permintaan terkirim', nama: d.driver, ket: h.id, angkaHtml: W.rupiah(h.total), rinci: rinci, tombolHtml: tb('bayLagi', 'Uang jalan berikutnya', 'w3-taut'), bawah: [{ t: 'Selesai', attr: 'data-g="bayStatus"' }] });
    return '<div class="ujSempit"><div class="kartu" style="text-align:center"><div style="color:var(--tHijau);font-size:20px;font-weight:800;margin:6px 0">' + (h.status === 'MENUNGGU PIMPINAN' ? 'Izin terkirim ke pimpinan' : 'Permintaan terkirim') + '</div><p style="margin:0 0 4px;line-height:1.5">' + esc(d.lambung) + ' · ' + esc(d.driver) + '<br>' + esc(h.id) + '</p></div><div class="kartu">'
      + rinci.concat([['Total', 'Rp ' + rp(h.total)]]).map(function (x) { return '<div class="ujTot"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' + tb('bayLagi', 'Uang jalan berikutnya', 'tKecil', ' style="width:100%;min-height:50px"') + '</div><div class="admBawah">' + tb('bayStatus', 'Selesai', 'tUtama') + '</div>';
  }

  /* ---------- batal ---------- */
  function bukaBatal(id) { var x = (DS || []).filter(function (y) { return y.id === id; })[0]; if (!x || (x.status !== 'MENUNGGU' && x.status !== 'MENUNGGU PIMPINAN')) { J.roti('Permintaan itu sudah tidak menunggu ACC.'); return segarDaftar(); } BT = { x: x, alasan: '', lain: '', bukaLain: false, cid: '', kirimT: '' }; buka('batal'); }
  function halBatal() {
    var x = BT.x; return '<div class="ujSempit">' + (pesan ? '<div class="admInfo m" role="alert">' + esc(pesan) + '</div>' : '') + '<div class="kartu"><b>' + esc(x.id) + '</b><p class="admUji" style="margin:6px 0 0">' + esc(x.lambung) + ' · ' + esc(x.driver) + ' · ' + esc(x.rute) + '<br>' + esc(x.rit) + ' rit, total Rp ' + rp(x.total) + '. Dikeluarkan dari antrean, tidak jadi ditransfer.</p></div>'
      + '<div class="kartu" id="bayK_alasan"><h3 class="admJd">Alasannya?</h3><div class="ujPil">' + ALASAN.map(function (a) { var on = !BT.bukaLain && BT.alasan === a; return '<button type="button" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '" data-g="bayAlasan:' + esc(a) + '">' + esc(a) + '</button>'; }).join('') + '<button type="button" class="lain' + (BT.bukaLain ? ' on' : '') + '" data-g="bayAlasanLain">Lainnya, ketik sendiri</button></div>'
      + (BT.bukaLain ? '<div style="margin-top:10px"><input id="bayAls" class="isian" data-u="bay:alasan" maxlength="200" autocomplete="off" aria-label="Alasan" value="' + esc(BT.lain) + '" style="width:100%"></div>' : '') + '<p class="admNota">' + (salah === 'alasan' ? 'Pilih atau ketik alasannya (minimal 3 huruf).' : '') + '</p></div></div>'
      + '<div class="admBawah">' + tb('bayBatalYa', sibuk ? 'Membatalkan…' : 'Batalkan permintaan ini', 'tUtama', sibuk ? ' disabled' : '') + '</div>';
  }
  function kirimBatal() {
    var b = BT, a = (b.bukaLain ? b.lain : b.alasan).replace(/\s+/g, ' ').trim(), no; if (sibuk) return; if (a.replace(/[^A-Za-z]/g, '').length < 3) { salah = 'alasan'; return gambar(); } salah = '';
    var isi = JSON.stringify([b.x.id, a]); if (b.kirimT !== isi) { b.kirimT = isi; b.cid = J.cidBaru(); } no = ++urut; sibuk = true; pesan = ''; gambar();
    J.panggil('bayBatal', { id: b.x.id, cid: b.cid, alasan: a }, 120000).then(function (h) {
      if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== 'batal') return; if (J.habisSesi(h)) return;
      if (!h.ok) { pesan = h.pesan || 'Belum bisa dibatalkan.'; return gambar(true); }
      DS = (DS || []).map(function (y) { return y.id === b.x.id ? Object.assign({}, y, { status: 'DIBATALKAN', catatanAdmin: a }) : y; }); BT = null; J.roti('Permintaan ' + b.x.id + ' dibatalkan.'); keluar(); segarDaftar();
    }, function (e) { if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== 'batal') return; pesan = galatTeks(e) + ' Coba lagi, tidak akan tercatat dua kali.'; gambar(true); });
  }

  /* ---------- bukti TF (bayBukti) ---------- */
  function bukaBukti(id) { var x = (DS || []).filter(function (y) { return y.id === id; })[0]; BKL = { id: id, x: x || null, h: BK[id] || null, galat: '' }; buka('bukti'); if (!BKL.h) muatBukti(); }
  function muatBukti() {
    var b = BKL, no = ++urut; b.galat = ''; gambar();
    J.panggil('bayBukti', { id: b.id }, 60000).then(function (h) { if (no !== urut || !J.hidup() || L !== 'bukti' || BKL !== b) return; if (J.habisSesi(h)) return; if (!h.ok) { b.galat = h.pesan || 'Belum ada bukti TF.'; return gambar(); } b.h = h; if (h.dataUrl) BK[b.id] = h; gambar(); },
      function (e) { if (no !== urut || L !== 'bukti' || BKL !== b) return; b.galat = galatTeks(e); gambar(); });
  }
  function halBukti() {
    var b = BKL, x = b.x, h = b.h, k = x ? '<div class="kartu"><b>' + esc(x.id) + '</b><p class="admUji" style="margin:6px 0 0">' + esc(x.lambung) + ' · ' + esc(x.driver) + ' · Rp ' + rp(x.total) + (x.rekening || x.transferKe ? '<br>Rekening ' + esc(samar(x.rekening || x.transferKe)) : '') + '</p></div>' : '';
    if (b.galat) return '<div class="ujSempit">' + k + '<div class="kartu" role="alert"><div class="kosong">' + esc(b.galat) + '</div>' + tb('bayBuktiUlang', 'Coba lagi', 'tKecil', ' style="width:100%;min-height:46px"') + '</div></div>';
    if (!h) return '<div class="ujSempit">' + k + '<div class="kartu" aria-live="polite"><div class="kosong"><span class="putar"></span> Memuat bukti transfer…</div></div></div>';
    var ket = [h.waktu || (x && x.waktuBukti), h.oleh || (x && x.buktiOleh)].filter(Boolean).join(' · ');
    return '<div class="ujSempit">' + k + '<div class="kartu">' + (ket ? '<p class="admUji" style="margin:0 0 10px">Dilampirkan ' + esc(ket) + '</p>' : '')
      + (h.dataUrl && /^data:image\//.test(h.dataUrl) ? '<img class="bayFoto" id="bayFoto" alt="Bukti transfer ' + esc(b.id) + '" src="' + esc(h.dataUrl) + '">' : '<div class="kosong">Gambar bukti tidak bisa ditampilkan di app.</div>' + (h.linkBukti && /^https:/.test(h.linkBukti) ? '<a class="tKecil" style="display:block;text-align:center;min-height:46px;line-height:46px" target="_blank" rel="noopener" href="' + esc(h.linkBukti) + '">Buka di Google Drive</a>' : ''))
      + '</div></div>';
  }

  /* ---------- sambungan ke adm-app.js ---------- */
  var DALAM = { form: 1, pilih: 2, batal: 2, bukti: 2, izin: 2, hasil: 3 };
  function buka(layar) { ARAH = ARAH || (layar === L ? 'diam' : (DALAM[layar] || 0) >= (DALAM[L] || 0) ? 'maju' : 'mundur'); L = layar; pesan = layar === 'form' && sibuk ? pesan : ''; J.masuk(); gambar(true); }
  function masuk() { var ada = !!O; ARAH = 'maju'; L = 'form'; pesan = ''; J.masuk(); gambar(true); muatSemua(false); if (ada) segarGantung(); } /* uj-gantung-izin-21des */
  function keluar() { ARAH = 'mundur'; L = ''; F = PL = BT = HS = BKL = IZL = RK = null; pesan = galat = muat = ''; sibuk = false; urut++; J.keluar(); }
  function bagMuat() { return '<div class="kartu" aria-live="polite"><div class="kosong"><span class="putar"></span> Memuat unit, driver, dan rute…</div></div>'; }
  function bagGalat() { return '<div class="kartu" role="alert"><b>Belum bisa dimuat</b><p style="margin:6px 0 12px;line-height:1.5">' + esc(galat) + '</p>' + tb('bayUlang', 'Coba lagi', 'tKecil', ' style="width:100%;min-height:48px"') + '</div>'; }
  function hal() { gaya(); if (IZT && Date.now() - IZT > 400) { IZT = 0; document.body.classList.remove('bayIzinTanya'); } if (L === 'izin' && IZL) return halIzin(); if (L === 'pilih') return halPilih(); if (L === 'hasil') return halHasil(); if (L === 'batal') return halBatal(); if (L === 'bukti' && BKL) return halBukti(); if (!O || !F) return galat ? bagGalat() : bagMuat(); return (galat ? bagGalat() : '') + halForm(); }
  function judul() { return L === 'pilih' ? PL.judul : L === 'batal' ? 'Batalkan permintaan' : L === 'bukti' ? 'Bukti transfer' : L === 'izin' ? 'ACC izin gantungan' : L === 'hasil' ? 'Masuk antrean ACC' : 'Uang jalan baru'; }
  function w3() {
    var isi = hal(); if (L === 'hasil' && W3()) return { isi: isi, penuh: 1 };
    if (L === 'form' && O && F) return { isi: isi, naik: 1, kepala: { label: 'Uang jalan baru · total', angkaHtml: '<span id="bayAngkaK">' + W3().rupiah(total()) + '</span>', ketHtml: esc([F.lambung, F.driver].filter(Boolean).join(' · ') || 'Antrean ACC admin SERVO'), gambar: 'koin', ikon: 'kasbon' } };
    return { isi: isi };
  }
  function arah() { var a = ARAH || 'diam'; ARAH = ''; return a; }
  function klik(n, v) {
    if (n === 'bayBuka') return masuk(); if (sibuk) return;
    if (n === 'bayUlang') return muatSemua(true); if (n === 'baySegar') { galatD = ''; DS = null; pasangDaftar(); return segarDaftar(); }
    if (n === 'bayLihat') { LIHAT = v === 'semua' ? 'semua' : 'saya'; document.querySelectorAll('.bayLihat button').forEach(function (b) { var on = b.getAttribute('data-g') === 'bayLihat:' + LIHAT; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); return pasangDaftar(); }
    if (n === 'bayAmbil' && PL) { var p = PL; PL = null; L = 'form'; return p.jadi(p.isi[Number(v)].v); }
    if (n === 'bayBukti') return bukaBukti(v); if (n === 'bayBuktiUlang' && BKL) return muatBukti();
    if (n === 'bayIzinBuka') return bukaIzin(v); if (IZL && L === 'izin') { if (n === 'bayIzinYa') return tanyaIzin(); if (n === 'bayIzinTolak') { IZL.tolak = true; gambar(); var ia = document.getElementById('bayIzAls'); if (ia) ia.focus(); return; } if (n === 'bayIzinTolakYa') return kirimIzin(false); } /* uj-gantung-izin-21des */
    if (n === 'bayBatal') return bukaBatal(v); if (n === 'bayStatus') { HS = null; return keluar(); } if (n === 'bayLagi') { HS = null; if (O) baruForm(); return buka('form'); }
    if (BT && L === 'batal') { if (n === 'bayAlasan') { BT.alasan = v; BT.bukaLain = false; salah = ''; return gambar(); } if (n === 'bayAlasanLain') { BT.bukaLain = true; gambar(); var e = document.getElementById('bayAls'); if (e) e.focus(); return; } if (n === 'bayBatalYa') return kirimBatal(); }
    if (F && L === 'form') {
      if (n === 'bayUnit') return pilihUnit(); if (n === 'bayDrvCari') return pilihDriver(); if (n === 'bayRuteCari') return pilihRute();
      if (n === 'bayRekPakai' && RK && RK.L[Number(v)]) { rekPasang(RK.L[Number(v)]); return gambar(); } if (n === 'bayRekKosong') { rekKosong(); if (salah === 'rekLain') salah = ''; return gambar(); } if (n === 'bayRekTetap') { F.rekUntuk = F.driver; if (salah === 'rekLain') salah = ''; return gambar(); } if (n === 'bayRekUlang') { muatRek(); return gambar(); } /* uj-rekening-riwayat-mtb-25des */
      if (n === 'bayDrv') { setDriver(v); if (salah === 'driver') salah = ''; return gambar(); } if (n === 'bayRute') { F.rute = v; if (salah === 'rute') salah = ''; return gambar(); }
      if (n === 'bayRit') { F.rit = Math.max(1, Math.min(ritMaks(), F.rit + Number(v))); if (salah === 'rit') salah = ''; return gambar(); }
      if (n === 'bayStd') { F.borongan = rp(O.borongan || STD); if (salah === 'borongan') salah = ''; return gambar(); }
      if (n === 'bayBank') { rekMilik(); F.bank = v; if (salah === 'bank') salah = ''; gambar(); if (v === 'Lainnya') { var bl = document.getElementById('bayBankL'); if (bl) bl.focus(); } return; }
      if (n === 'bayKirim') return periksa();
    }
  }
  function ketik(u, e, akhir) {
    var k = u.slice(4), d;
    if (k === 'cari' && PL) { PL.cari = e.value; d = document.getElementById('bayPilih'); if (d) d.innerHTML = daftarPilih(); return; }
    if (k === 'alasan' && BT) { BT.lain = e.value; return; } if (k === 'izinAls' && IZL) { IZL.alasan = e.value; return; } if (!F) return;
    if (k === 'catatan') { F.catatan = e.value; return; }
    if (k === 'alasanIzin') { F.alasanIzin = e.value; if (salah === 'alasanIzin' && izinAlasan().replace(/[^A-Za-z]/g, '').length >= 5) { salah = ''; e.classList.remove('admSalah'); } return; } /* uj-gantung-izin-21des */
    if (k === 'bankLain') { rekMilik(); F.bankLain = e.value; rekSegar(); return; }
    if (k === 'noRek') { rekMilik(); F.noRek = e.value; rekSegar(); if (salah === 'noRek' && /^\d{6,20}$/.test(noRekIsi())) { salah = ''; e.classList.remove('admSalah'); var nn = document.getElementById('bayN_noRek'); if (nn) nn.textContent = ''; } return; }
    if (k === 'atasNama') { rekMilik(); F.atasNama = e.value; rekSegar(); if (akhir) F.atasNama = e.value = e.value.replace(/\s+/g, ' ').trim().toUpperCase(); if (salah === 'atasNama' && rekSalah() !== 'atasNama') { salah = ''; e.classList.remove('admSalah'); var na = e.parentNode && e.parentNode.querySelector('.admNota'); if (na) na.textContent = ''; } return; }
    if (k === 'borongan') { F.borongan = e.value; if (akhir && e.value) { var x = angka(e.value); F.borongan = e.value = x === '' ? '' : rp(x); } if (salah === 'borongan' && !notaBor()) { salah = ''; e.classList.remove('admSalah'); } segarkan(); }
  }
  /** true = sudah ditangani di sini */
  function kembali() {
    if (!L) return false; if (sibuk) { J.roti('Masih mengirim, tunggu sebentar.'); return true; } ARAH = 'mundur';
    if (L === 'pilih') { PL = null; buka('form'); return true; } if (L === 'batal') { BT = null; keluar(); return true; } if (L === 'hasil') { HS = null; keluar(); return true; } if (L === 'bukti') { BKL = null; keluar(); return true; } if (L === 'izin') { IZL = null; keluar(); return true; }
    if (berubah() && Date.now() - buang > 4000) { buang = Date.now(); ARAH = ''; J.roti('Permintaan belum dikirim. Tekan Kembali sekali lagi untuk membuangnya.'); return true; }
    F = null; keluar(); return true;
  }
  window.addEventListener('whl-driver-ubah', function () { if (!L) O = null; }); /* driver-baru-mtb-22des */
  function lupakan() { clearTimeout(putar); putar = null; DSt = 0; galatD = ''; memuatD = memuatO = false; O = DS = F = PL = BT = HS = BKL = IZL = IZ = null; IZB = false; IZT = 0; document.body.classList.remove('bayIzinTanya'); RK = null; BK = {}; L = galat = muat = pesan = salah = ''; sibuk = false; LIHAT = 'saya'; urut++; }
  var api = { pasang: pasang, tab: tab, tabMuat: tabMuat, hal: hal, w3: w3, arah: arah, kunci: function () { return 'bay-' + L; }, judul: judul, klik: klik, ketik: ketik, kembali: kembali, lupakan: lupakan, masuk: masuk, aktif: function () { return !!L; },
    _m: { isi: function () { return { L: L, O: O, F: F, DS: DS }; }, dataKirim: function () { return F ? dataKirim() : null; } } };
  window.WHL_ADMBAY = api;
})();
