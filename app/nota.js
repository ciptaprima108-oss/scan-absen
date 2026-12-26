/* WHL App — NOTA BENGKEL untuk PENGAWAS.
 * v3.10 (14 Nov): 1 nota per kirim (bengkel terafiliasi bayar Selasa/Jumat / pengajuan > 3 jt). Admin Input DO: ACC (kode nota) / TOLAK (alasan).
 * v3.11 (15 Nov, Reza: "BISA AJUKAN BANYAK NOTA LANGSUNG DAN VIDEO PERBAIKAN"):
 *   - mode "Banyak nota": isian bersama sekali + banyak baris (tanggal, lambung/unit, uraian, total, foto, video) -> pusatNotaAjukanBanyak.
 *     Kiriman besar dipecah per kelompok baris (cid berbeda); satu baris salah di server = kelompok itu tidak tersimpan (pesan "Baris n: ...").
 *   - video perbaikan (maks 2 per nota, maks 50 MB / ±2 menit): disimpan di HP (IndexedDB), diunggah per potongan 4 MB
 *     (pusatNotaVideoMulai / Potong / Selesai) dengan progres; sinyal putus -> lanjut dari potongan terakhir. Ajuan baru dikirim
 *     sesudah semua videonya punya fileId.
 *   - anti-dobel pakai cid (id klien) yang diterima server: kirim ulang dengan cid sama -> server mengembalikan id lama.
 * KONTRAK (DASHBOARD api pusat, Dodi): pusatNotaOpsi [token]; pusatNotaAjukan [token, d]; pusatNotaAjukanBanyak [token, d];
 *   pusatNotaSaya [token]; pusatNotaVideoMulai [token, {nama, mime, ukuran}] -> upId; pusatNotaVideoPotong [token, upId, ke, base64];
 *   pusatNotaVideoSelesai [token, upId] -> fileId.
 * v3.21 nota-langsung-16nov (KONTRAK Upgrade\nota-admin-16nov\KONTRAK-APP.md, Reza 16 Nov): jenis ke-3 'BAYAR LANGSUNG' = Pengajuan langsung
 *   (bayar langsung / bengkel luar): 1 bukti nota untuk 1-10 unit (tiap unit lambung + uraian dipisah koma + total), foto nota + foto bukti
 *   pengerjaan WAJIB, kode nota dibuat server saat kirim dan ditampilkan; admin cuma transfer + bukti. 1 nota = 1 uraian + 1 total (tanpa rincian item).
 *   Muncul hanya kalau pusatNotaOpsi().masukKe memuat 'BAYAR LANGSUNG'. Foto nota diperkecil 800 px JPEG 0.6.
 */
(function () {
  'use strict';
  var R = window.WHL_RASA, API = window.WHL_API, Simpan = API.Simpan, W = window.WHL_3D; /* gaya-a-nota-15des */
  var KMB = 'data-n="kembali" data-w3-kembali'; /* data-w3-kembali = tombol yang diketuk Back HP (WHL_KEMBALI di app.js) */
  var LAYAR = '', RINCI = null, SUK = null, SARING = '', AKHIR = { A: [], galat: '' }, LB = null;
  var CTX = null, OPSI = null, LIST = null, LIST_AKUN = '', lapisEl = null, /* v3.43 (audit 20 Nov #4): LIST milik akun LIST_AKUN saja */ F = null, mengirim = false, tab = 'daftar', mode = 'satu';
  var REK_LAMA = null; /* nota-pengajuan-rekening-17des: rekening yang baru dikosongkan (untuk Urungkan) */
  var BENGKEL = 'BENGKEL TETAP', AJU = 'PENGAJUAN > 3 JT', LANGSUNG = 'BAYAR LANGSUNG', MAKS_B64 = 200000, OPSI_T = 0;
  function tanpaAf() { var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); return !!(s && s.kode === 'MTB'); } /* nota-bayung-tanpa-afiliasi-12des */ /* Reza: site Bayung tanpa bengkel terafiliasi */
  /* nota-bayung-rekening-19des: Reza "sama nota jg penginput yg tulis rekening yaa kyk fitur nota biasanya" -> di MURATARA rekening tujuan WAJIB diisi penginput
     (Langsung & Pengajuan > 3 jt); admin SERVO ACC lalu lampirkan bukti TF. Label status MURATARA: DIBAYAR = SELESAI, MENUNGGU TRANSFER = menunggu bukti TF,
     DI-ACC = SELESAI hanya kalau server membawa tanda bayar (dibayarWaktu / statusBayar DIBAYAR), selain itu "Di-ACC" apa adanya. SERVO tidak berubah. */
  function rekWajib() { return tanpaAf(); }
  function labelRek(ops) { return rekWajib() ? 'Rekening tujuan <i class="wajib">wajib</i>' : 'Rekening <span class="ntKecil">(' + ops + ')</span>'; }
  function lunasMtb(x) { return x.status === 'DIBAYAR' || (x.status === 'DI-ACC' && (!!x.dibayarWaktu || /^(DIBAYAR|LUNAS)$/i.test(String(x.statusBayar || '')))); }
  function warnaNota(x) {
    var w = WARNA[x.status] || ['abu', x.status]; if (!tanpaAf()) return w;
    if (kasNota(x) && w[0] !== 'merah') return lunasMtb(x) ? ['hijau', 'LUNAS (petty cash)'] : ['biru', 'Diproses otomatis']; /* kas-whl-petty-web-20des */
    if (lunasMtb(x)) return ['hijau', 'SELESAI']; if (x.status === 'MENUNGGU TRANSFER' || (x.status === 'DI-ACC' && /^MENUNGGU/i.test(String(x.statusBayar || '')))) return ['biru', 'ACC - menunggu bukti TF'];
    return w;
  }
  function adaLangsung() { return tanpaAf() || !!(OPSI && Array.isArray(OPSI.masukKe) && OPSI.masukKe.indexOf(LANGSUNG) >= 0); }
  /* v3.22 (Reza 16 Nov 10.20): bengkel & kategori dari daftar server (combobox: pilih atau ketik baru), rekening terstruktur + riwayat per bengkel.
     Bentuk server dibaca longgar: OPSI.bengkel = [teks | {nama, alias[], terafiliasi|af, rekening[]}], OPSI.kategori = [teks] | {JASA:[], KAS:[]},
     OPSI.rekening / OPSI.riwayatRekening = {NAMA:[...]} | [{bengkel, bank, nomor|no, nama|atasNama}]. Belum ada = kosong -> ketik bebas. */
  var BANK0 = ['BCA', 'BRI', 'MANDIRI', 'BNI', 'BSI'];
  function bankList() { var b = OPSI && Array.isArray(OPSI.bank) && OPSI.bank.length ? OPSI.bank : BANK0; return b.map(hurufBesar); } /* REVISI nota-form-16nov: OPSI.bank */
  function hurufBesar(t) { return String(t || '').toUpperCase().replace(/\s+/g, ' ').trim(); }
  function kunciNama(t) { return String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function daftarBengkel() {
    var B = (OPSI && (OPSI.bengkel || OPSI.daftarBengkel)) || [];
    return (Array.isArray(B) ? B : []).map(function (x) { return typeof x === 'string' ? { nama: hurufBesar(x), alias: [], af: false, rek: [] } : { nama: hurufBesar(x.nama || x.bengkel), alias: (x.alias || []).map(hurufBesar), af: !!(x.terafiliasi || x.af), rek: Array.isArray(x.rekening) ? x.rekening : [] }; }).filter(function (x) { return x.nama; });
  }
  function daftarKategori() { var K = OPSI && OPSI.kategori; if (Array.isArray(K)) return K.map(hurufBesar); if (K && typeof K === 'object') return (K[F && F.jenisNota] || K.JASA || []).map(hurufBesar); return []; }
  function rekObj(r) { if (!r) return null; if (typeof r === 'string') return { bank: '', nomor: '', nama: '', teks: hurufBesar(r) }; var o = { bank: hurufBesar(r.bank), nomor: String(r.nomor || r.no || r.norek || '').replace(/\D/g, ''), nama: hurufBesar(r.nama || r.atasNama || r.an) }; o.teks = rekTeks(o); return o; }
  function rekTeks(o) { return o ? [o.bank, o.nomor, o.nama ? 'A.N ' + o.nama : ''].filter(Boolean).join(' ') : ''; }
  function riwayatRek(toko) {
    var k = kunciNama(toko), out = [], lihat = {}; if (!k) return out;
    var tambah = function (r) { var o = rekObj(r); if (o && o.teks && !lihat[o.teks]) { lihat[o.teks] = 1; out.push(o); } };
    daftarBengkel().forEach(function (b) { if (kunciNama(b.nama) === k || b.alias.some(function (a) { return kunciNama(a) === k; })) b.rek.forEach(tambah); });
    var R = OPSI && (OPSI.rekeningRiwayat || OPSI.riwayatRekening || OPSI.rekening);
    if (Array.isArray(R)) R.forEach(function (r) { if (r && kunciNama(r.bengkel || r.toko) === k) tambah(r); });
    else if (R && typeof R === 'object') Object.keys(R).forEach(function (n) { if (kunciNama(n) === k) [].concat(R[n]).forEach(tambah); });
    return out;
  }
  function bengkelAf(t) { if (tanpaAf()) return false; var k = kunciNama(t); if (!k) return false; if (((OPSI && OPSI.bengkelAf) || []).some(function (x) { return kunciNama(x) === k; })) return true; return daftarBengkel().some(function (b) { return b.af && (kunciNama(b.nama) === k || b.alias.some(function (a) { return kunciNama(a) === k; })); }); }
  function namaResmi(t) { var k = kunciNama(t), b = daftarBengkel().filter(function (x) { return kunciNama(x.nama) === k || x.alias.some(function (a) { return kunciNama(a) === k; }); })[0]; return b ? b.nama : hurufBesar(t); }
  function rekeningGabung() { var bank = F.rekBank === 'LAINNYA' ? hurufBesar(F.rekBankLain) : F.rekBank; return rekTeks({ bank: bank || '', nomor: String(F.rekNo || '').replace(/\D/g, ''), nama: hurufBesar(F.rekNama) }) || String(F.rekening || '').trim(); }
  function isiRek(o) { if (!o) return; if (o.bank || o.nomor) { var bk = bankList().indexOf(o.bank) >= 0 ? o.bank : (o.bank ? 'LAINNYA' : ''); F.rekBank = bk; F.rekBankLain = bk === 'LAINNYA' ? o.bank : ''; F.rekNo = o.nomor; F.rekNama = o.nama; F.rekening = ''; } else { F.rekBank = ''; F.rekNo = ''; F.rekNama = ''; F.rekening = o.teks; } }
  function rekeningHtml(judul) {
    var R = riwayatRek(F.toko), lain = F.rekBank === 'LAINNYA';
    return '<div class="ntGrup"><div class="w3-label">' + judul + '</div>'
      + (R.length ? '<select class="w3-isian ntPilihRek" data-rekpil="1"><option value="">Pakai rekening sebelumnya (' + R.length + ')</option>' + R.map(function (r, i) { return '<option value="' + i + '">' + esc(r.teks) + '</option>'; }).join('') + '</select>' : '')
      + '<div class="ntRek">' + tombolPilih('ntBank', 'bank', F.rekBank === 'LAINNYA' ? 'Lainnya' : F.rekBank, 'Bank')
      + '<input class="w3-isian" id="ntNoRek" data-f="rekNo" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="Nomor rekening" value="' + esc(F.rekNo) + '"></div>'
      + (lain ? '<input class="w3-isian kapital" id="ntBankLain" data-f="rekBankLain" placeholder="Nama bank" value="' + esc(F.rekBankLain) + '">' : '')
      + '<input class="w3-isian kapital" id="ntAtasNama" data-f="rekNama" placeholder="Atas nama" value="' + esc(F.rekNama) + '">'
      + (F.rekening && !F.rekNo ? '<div class="ntKecil">Tersimpan: ' + esc(F.rekening) + '</div>' : '')
      + (F.rekBank || F.rekNo || F.rekNama || F.rekening ? '<button type="button" class="w3-kecilT ntBawahT" data-n="kosongRek">Kosongkan rekening</button>' : (REK_LAMA ? '<button type="button" class="w3-kecilT ntBawahT" data-n="urungRek">Urungkan, kembalikan rekening</button>' : '')) + '</div>'; /* nota-pengajuan-rekening-17des */
  }
  /* v3.23 (Reza 16 Nov 10.40): bengkel = DROPDOWN asli dari daftar server + "➕ Bengkel baru…" (baru muncul kotak ketik); kategori = dropdown SAJA. */
  var BUKAN_BENGKEL = /KWITANSI|\bNOTA\b|PEMBAYARAN|^[^A-Z0-9]*$/; /* entri daftar server yang jelas bukan nama bengkel / toko disembunyikan */
  var KATEGORI0 = { JASA: ['PERBAIKAN', 'STORING', 'BAN', 'KELISTRIKAN', 'SERVIS RUTIN', 'LAS / BODI'], KAS: ['POOL', 'LIGHT VEHICLE', 'ATK', 'KONSUMSI', 'SPAREPART', 'LAIN-LAIN'] };
  function pilihanBengkel(mode2) { /* mode2: 'langsung' (tanpa af) | 'semua' */ var lihat = {}; return daftarBengkel().filter(function (b) { if (mode2 === 'langsung' && b.af && !tanpaAf()) return false; if (BUKAN_BENGKEL.test(b.nama) || lihat[b.nama]) return false; lihat[b.nama] = 1; return true; }).map(function (b) { return b.nama; }); }
  function tokoHtml(judul, mode2, ph) {
    var D = mode2 === 'af' ? afList() : pilihanBengkel(mode2), ada = D.indexOf(hurufBesar(F.toko)) >= 0, baru = mode2 !== 'af' && (!D.length || F.tokoBaru || (F.toko && !ada));
    if (baru) return '<label class="w3-label" for="ntToko">' + judul + '</label><input class="w3-isian kapital" id="ntToko" data-f="toko" autocomplete="off" placeholder="' + esc(ph) + '" value="' + esc(F.toko) + '">'
      + (D.length ? '<button type="button" class="w3-kecilT ntBawahT" data-n="tokoDaftar">Pilih dari daftar (' + D.length + ')</button>' : '');
    return '<label class="w3-label" for="ntToko">' + judul + '</label>' + tombolPilih('ntToko', 'toko:' + mode2, F.toko, mode2 === 'af' ? 'Pilih bengkel terafiliasi' : 'Pilih bengkel / toko (' + D.length + ')')
      + (mode2 === 'af' && bisaTambahAf() ? '<button type="button" class="w3-kecilT ntBawahT" data-n="tambahAf">' + W.ikon('tambah') + 'Tambah bengkel</button>' : ''); /* tambah-bengkel-nota-5des */
  }
  function daftarKat() { var D = daftarKategori(); if (!D.length) D = KATEGORI0[F.jenisNota === 'KAS' ? 'KAS' : 'JASA'].slice(); var k = hurufBesar(F.kategori); if (k && D.indexOf(k) < 0) D.push(k); return D; }
  function kategoriHtml() { return '<label class="w3-label" for="ntKat">Kategori <span class="ntKecil">(opsional)</span></label>' + tombolPilih('ntKat', 'kat', F.kategori, 'Pilih kategori'); }
  /* tambah-bengkel-nota-5des (Reza 5 Des: "sama tambahin fitur tambah bengkel di ajuan nota bengkel terafiliasi"): tombol "➕ Tambah bengkel"
     di jenis Bengkel terafiliasi (di bawah pemilih + di dalam daftar pilihan) -> lembar isian (nama wajib, alamat & no HP opsional) -> kotak
     "Periksa dulu" -> "Ya, tambahkan" -> server pusatNotaBengkelTambah menyimpan ke daftar bengkel terafiliasi (dicatat siapa & kapan) -> langsung
     terpilih. Nama kembar (beda spasi / huruf / BKL-BENGKEL) tidak ditambah, langsung dipilih yang sudah ada. Tanpa alert/confirm. Server lama =
     tombol tidak tampil (API.Pusat.punya). Lembar memakai lembarPil -> ikut tertutup oleh tutupPemilih / lupakan. */
  var AF_UMUM = ['BENGKEL', 'BKL', 'TOKO', 'TK', 'CV', 'UD', 'PT', 'TB', 'BENGKAL'], AF_SINGKAT = { DS: 'DESA', JL: 'JALAN', JLN: 'JALAN', KEC: 'KECAMATAN', KAB: 'KABUPATEN', KEL: 'KELURAHAN', SP: 'SIMPANG', SIMP: 'SIMPANG', BKL: 'BENGKEL', TK: 'TOKO', BENGKAL: 'BENGKEL', MTR: 'MOTOR', ELEKTRIK: 'ELECTRIC' };
  function kunciAf(t) { var w = hurufBesar(t).replace(/^[\s.,;:\-]+|[\s.,;:\-]+$/g, '').replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean).map(function (x) { return AF_SINGKAT[x] || x; }), k = w.filter(function (x) { return AF_UMUM.indexOf(x) < 0; }); return (k.length ? k : w).join('').replace(/[^A-Z0-9]/g, ''); }
  function bisaTambahAf() { var P = API.Pusat; return !!(P && P.punya && P.dikenal && P.dikenal() && P.punya('pusatNotaBengkelTambah')); }
  var TA = null;
  function gayaTambahAf() {
    if (document.getElementById('ntGayaTA')) return; var st = document.createElement('style'); st.id = 'ntGayaTA';
    st.textContent = '.ntTAIsi{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;width:100%;max-width:640px;margin:0 auto;box-sizing:border-box;padding:12px 16px calc(24px + env(safe-area-inset-bottom))}'
      + '.ntTAKet{margin:14px 2px 8px;color:var(--w3-rd);font-size:13.5px;line-height:1.45}.ntTAPesan{margin:8px 2px 12px;color:#b01c1c;font-weight:700;font-size:14px}.ntTAPesan:empty{display:none}html[data-tema="gelap"] .ntTAPesan{color:#ff9d92}.ntTAIsi>.w3-utama{width:100%}'
      + '.ntTATombol{display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:10px}';
    document.head.appendChild(st);
  }
  function bukaTambahAf(awal) {
    tutupPemilih(); gayaNota(); gayaTambahAf();
    TA = { nama: hurufBesar(awal), alamat: '', hp: '', tahap: 1, kirim: false, pesan: '' };
    var d = document.createElement('div'); d.className = 'ntLembar ntTA w3-layar'; lembarPil = d;
    d.addEventListener('click', klikTambahAf);
    document.body.appendChild(d);
    if (window.visualViewport) { d._vv = function () { d.style.height = window.visualViewport.height + 'px'; d.style.top = window.visualViewport.offsetTop + 'px'; }; window.visualViewport.addEventListener('resize', d._vv); d._vv(); }
    gambarTambahAf();
    setTimeout(function () { var i = d.querySelector('[data-ta="nama"]'); if (i) i.focus(); }, 80);
  }
  function bacaTA() { if (!TA || !lembarPil) return; ['nama', 'alamat', 'hp'].forEach(function (k) { var el = lembarPil.querySelector('[data-ta="' + k + '"]'); if (el) TA[k] = el.value; }); }
  function gambarTambahAf() {
    var d = lembarPil; if (!d || !TA) return;
    var h = '<div class="ntLKp"><b>Tambah bengkel terafiliasi</b><button type="button" data-ta-n="tutup">Tutup</button></div><div class="ntTAIsi">';
    if (TA.tahap === 1) {
      h += '<label class="w3-label" for="ntTANama">Nama bengkel <i class="wajib">wajib</i></label><input class="w3-isian kapital" id="ntTANama" data-ta="nama" maxlength="60" autocomplete="off" autocapitalize="characters" placeholder="mis. BENGKEL LAS SUMBER JAYA" value="' + esc(TA.nama) + '">'
        + '<label class="w3-label" for="ntTAAlamat">Alamat <span class="ntKecil">(opsional)</span></label><input class="w3-isian kapital" id="ntTAAlamat" data-ta="alamat" maxlength="150" autocomplete="off" autocapitalize="characters" placeholder="mis. JL. LINTAS PRABUMULIH KM 12" value="' + esc(TA.alamat) + '">'
        + '<label class="w3-label" for="ntTAHp">No HP <span class="ntKecil">(opsional)</span></label><input class="w3-isian" id="ntTAHp" data-ta="hp" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="0812xxxxxxxx" value="' + esc(TA.hp) + '">'
        + '<div class="ntTAKet">Bengkel terafiliasi = bengkel tetap, dibayar hari Selasa / Jumat. Bengkel yang ditambah muncul di daftar untuk semua pengawas.</div>'
        + '<div class="ntTAPesan">' + esc(TA.pesan) + '</div>'
        + '<button type="button" class="w3-utama" data-ta-n="lanjut">Lanjut</button>';
    } else {
      h += '<div class="w3-kotak"><b class="ntJ">Periksa dulu</b>' + W.struk([['Nama bengkel', esc(TA.namaR)]].concat(TA.alamatR ? [['Alamat', esc(TA.alamatR)]] : [], TA.hpR ? [['No HP', esc(TA.hpR)]] : [])) + '</div>'
        + '<div class="ntTAKet">Sesudah ditambah: masuk daftar bengkel terafiliasi (bayar Selasa / Jumat), tidak bisa dipakai lewat Pengajuan langsung, dan namamu dicatat sebagai yang menambah.</div>'
        + '<div class="ntTAPesan">' + esc(TA.pesan) + '</div>'
        + '<div class="ntTATombol"><button type="button" class="w3-kedua" data-ta-n="ubah"' + (TA.kirim ? ' disabled' : '') + '>Ubah</button><button type="button" class="w3-utama" data-ta-n="simpan"' + (TA.kirim ? ' disabled' : '') + '>' + (TA.kirim ? '<span class="putar"></span> Menyimpan...' : 'Ya, tambahkan') + '</button></div>';
    }
    d.innerHTML = h + '</div>';
  }
  function pakaiAf(nm) { if (!F) return; F.tokoBaru = false; F.toko = nm; var rw = riwayatRek(nm); if (rw.length && !F.rekNo && !F.rekening) isiRek(rw[0]); gambarForm(); if (R.getar) R.getar(); }
  function terimaAf(h) {
    if (!OPSI) return; var nm = hurufBesar(h.nama), k = kunciAf(nm), kena = false;
    OPSI.bengkelAf = (Array.isArray(h.bengkelAf) && h.bengkelAf.length ? h.bengkelAf : (OPSI.bengkelAf || [])).map(hurufBesar);
    if (OPSI.bengkelAf.indexOf(nm) < 0) OPSI.bengkelAf.push(nm);
    var B = Array.isArray(OPSI.bengkel) ? OPSI.bengkel : (OPSI.bengkel = []);
    B.forEach(function (x, i) { var n0 = typeof x === 'string' ? x : (x && (x.nama || x.bengkel)); if (n0 && kunciAf(n0) === k) { if (typeof x === 'string') B[i] = { nama: nm, af: true }; else { x.nama = nm; x.af = true; } kena = true; } });
    if (!kena) B.unshift({ nama: nm, af: true });
    try { Simpan.taruh('whlNotaOpsi', JSON.stringify(OPSI)); } catch (e) { /* simpanan HP gagal: daftar tetap ada di memori */ }
  }
  function simpanAf() {
    var aku = TA, S = sesi(); if (!S || !S.tokenPusat) { aku.pesan = 'Sesi habis, masuk lagi.'; gambarTambahAf(); return; }
    aku.kirim = true; aku.pesan = ''; gambarTambahAf();
    API.Pusat.panggil('pusatNotaBengkelTambah', [S.tokenPusat, aku.namaR, aku.alamatR, aku.hpR], 30000).then(function (h) {
      if (TA !== aku) return; aku.kirim = false;
      if (h && h.ok && h.nama) { terimaAf(h); TA = null; tutupPemilih(); pakaiAf(hurufBesar(h.nama)); if (R.bunyi) R.bunyi('sukses'); if (R.getar) R.getar('sukses'); CTX.roti(h.ada ? 'Sudah ada di daftar, langsung dipilih: ' + hurufBesar(h.nama) : 'Bengkel ' + hurufBesar(h.nama) + ' ditambahkan & dipilih'); return; }
      aku.pesan = h && h.login === false ? 'Sesi habis, masuk lagi.' : ((h && h.pesan) || 'Ditolak server.'); gambarTambahAf(); if (R.bunyi) R.bunyi('gagal');
    }, function () { if (TA !== aku) return; aku.kirim = false; aku.pesan = 'Koneksi putus. Ketuk "Ya, tambahkan" lagi (tidak akan dobel).'; gambarTambahAf(); if (R.bunyi) R.bunyi('gagal'); });
  }
  function klikTambahAf(ev) {
    var b = ev.target.closest('[data-ta-n]'); if (!b || !TA) return; var n = b.getAttribute('data-ta-n');
    if (n === 'tutup') { if (TA.kirim) return; TA = null; tutupPemilih(); return; }
    if (n === 'ubah') { if (TA.kirim) return; TA.tahap = 1; TA.pesan = ''; gambarTambahAf(); return; }
    if (n === 'lanjut') {
      bacaTA(); var nm = hurufBesar(TA.nama).replace(/^[\s.,;:\-]+|[\s.,;:\-]+$/g, ''), al = hurufBesar(TA.alamat).slice(0, 150), hp = String(TA.hp || '').replace(/[^\d+]/g, '');
      var salah = nm.length < 3 ? 'Nama bengkel minimal 3 huruf.' : nm.length > 60 ? 'Nama bengkel maksimal 60 huruf.' : !/[A-Z]/.test(nm) ? 'Nama bengkel harus ada hurufnya.' : /(^|[^A-Z])(KWITANSI|KUITANSI|NOTA|PEMBAYARAN|STRUK|TRANSFER|BUKTI|INVOICE|FAKTUR)([^A-Z]|$)/.test(nm) ? 'Isi nama bengkelnya, bukan jenis dokumen.' : '';
      if (!salah && hp) { hp = hp.replace(/^\+?62/, '0'); if (!/^0\d{8,13}$/.test(hp)) salah = 'No HP tidak valid (contoh 0812xxxxxxxx).'; }
      if (salah) { TA.pesan = salah; gambarTambahAf(); if (R.bunyi) R.bunyi('gagal'); return; }
      var k = kunciAf(nm), ada = afList().filter(function (x) { return kunciAf(x) === k; })[0];
      if (ada) { TA = null; tutupPemilih(); pakaiAf(ada); CTX.roti('Sudah ada di daftar, langsung dipilih: ' + ada); return; }
      TA.namaR = TA.nama = nm; TA.alamatR = TA.alamat = al; TA.hpR = TA.hp = hp; TA.tahap = 2; TA.pesan = ''; gambarTambahAf(); return;
    }
    if (n === 'simpan' && !TA.kirim) simpanAf();
  }
  function afList() { var af = ((OPSI && OPSI.bengkelAf) || []).map(hurufBesar); daftarBengkel().forEach(function (x) { if (x.af && af.indexOf(x.nama) < 0) af.push(x.nama); }); return af; }
  function daftarLambung() { var A = (OPSI && (OPSI.lambung || OPSI.unit || OPSI.armada)) || [], lihat = {}; return A.map(function (x) { return hurufBesar(typeof x === 'string' ? x : (x.lambung || x.nama)); }).filter(function (x) { if (!x || lihat[x]) return false; lihat[x] = 1; return true; }).filter(function (x) { return !jasaMtb() || lbCps(x); }).sort(function (a, b) { return tanpaAf() ? (a === 'KANTOR') - (b === 'KANTOR') : 0; }); }
  /* nota-jasa-cps-kas-whl-19des (Reza: "samap tampilan nota jg di ubah jadi jasa cps dan kas whl"): di MURATARA jenis JASA tampil "Jasa CPS" (nota ada lambung unit CPS),
     KAS tampil "Kas WHL" (tanpa lambung: LV, mess, akomodasi). Nilai yang dikirim tetap JASA / KAS; blok sheet Rekap Bayung ditentukan dari ada/tidaknya lambung.
     Kas WHL: lambung disembunyikan + dikosongkan. Jasa CPS: lambung wajib, KANTOR dibuang, hanya unit perusahaan persis CPS kalau server membawa per di lambungInfo. SERVO tidak berubah. */
  function labelJenis(j) { var k = String(j || '').toUpperCase() === 'KAS'; return tanpaAf() ? (k ? 'Kas WHL' : 'Jasa CPS') : (k ? 'Kas' : 'Jasa'); }
  function kasMtb() { return tanpaAf() && F && F.jenisNota === 'KAS'; }
  function jasaMtb() { return tanpaAf() && F && F.jenisNota !== 'KAS'; }
  /* kelompok-cps-20des: Jasa CPS = unit kelompok CPS (CPS, F-CPS, BTJ; daftar di konfig / server) + KANTOR paling bawah. Nomor tampil 4 digit (WHL 0537), nilai dikirim tetap format server (WHL 537). */
  function kelompokCps(per) { var D = OPSI && Array.isArray(OPSI.kelompokCps) ? OPSI.kelompokCps : null; return window.WHL_KELOMPOK_CPS ? window.WHL_KELOMPOK_CPS(per, D) : String(per == null ? '' : per).trim().toUpperCase() === 'CPS'; }
  function tampilLb(l) { l = String(l == null ? '' : l); return tanpaAf() ? l.replace(/^(WHL)\s*-?\s*(\d{1,3})$/i, function (m, a, n) { return a.toUpperCase() + ' ' + ('000' + n).slice(-4); }) : l; }
  function lbCps(l) { l = hurufBesar(l); if (!l) return false; if (l === 'KANTOR') return true; var LI = OPSI && Array.isArray(OPSI.lambungInfo) ? OPSI.lambungInfo : [], adaPer = LI.some(function (x) { return x && (x.per != null || x.perusahaan != null) && x.perAda !== false; }); /* perAda false = DATA UNIT DO gagal dibaca -> tidak disaring */ if (!adaPer) return true;
    return LI.some(function (x) { return x && hurufBesar(x.lambung) === l && kelompokCps(x.per != null ? x.per : x.perusahaan); }); }
  function jenisDari(x) { var j = String((x && (x.jenisNota || x.jenis)) || '').toUpperCase(); if (j === 'JASA' || j === 'KAS') return j; return String((x && x.lambung) || '').trim() ? 'JASA' : 'KAS'; }
  /* kas-whl-petty-web-20des (Reza: Kas WHL = petty cash tunai, tanpa ACC SERVO, tanpa rekening, ada deposit, saldo sisa tampil; deposit "admin sajaa"):
     nota Kas WHL dikenali dari lambung kosong / kode "NOTA KAS"; rekening tidak ditampilkan & tidak dikirim. SERVO tidak berubah. */
  function kasNota(x) { return tanpaAf() && !!x && (jenisDari(x) === 'KAS' || /^NOTA KAS/i.test(String(x.kode || ''))); }
  function tanpaRek(d) { if (kasMtb() && d) { d.rekening = ''; d.rekBank = ''; d.rekNo = ''; d.rekNama = ''; } return d; }
  function kosongkanLb() { (F.unitR || []).forEach(function (u) { u.lambung = ''; }); F.lambung = ''; F.unit = ''; (F.baris || []).forEach(function (b) { b.lambung = ''; b.unit = ''; }); if (F.lbBaru) F.lbBaru = {}; }
  /* v3.24 (Reza 10.51): PEMILIH SENDIRI (lembar penuh + kotak cari) untuk Bengkel / Lambung / Bank / Kategori; "➕ Tambah baru…" untuk bengkel & lambung */
  function tombolPilih(id, kunci, nilai, ph) { return '<button type="button" class="w3-isian ntPilih" id="' + id + '" data-pilih="' + esc(kunci) + '"><span class="' + (nilai ? 'v' : 'ph') + '">' + esc(nilai || ph) + '</span>' + W.ikon('bawah') + '</button>'; }
  function lambungHtml(key, id, nilai, judul) {
    var D = daftarLambung(), v = hurufBesar(nilai), baru = !D.length || (F.lbBaru && F.lbBaru[key]) || (v && D.indexOf(v) < 0);
    if (baru) return '<label class="w3-label" for="' + id + '">' + judul + '</label><input class="w3-isian kapital" id="' + id + '" data-f="' + key + '" placeholder="Ketik lambung baru, mis. WHL 1012" autocomplete="off" value="' + esc(nilai) + '">'
      + (D.length ? '<button type="button" class="w3-kecilT ntBawahT" data-n="lbDaftar:' + esc(key) + '">Pilih dari daftar (' + D.length + ')</button>' : '');
    return '<label class="w3-label" for="' + id + '">' + judul + '</label>' + tombolPilih(id, 'lb:' + key, tampilLb(v), 'Pilih (' + D.length + ')');
  }
  var lembarPil = null;
  function tutupPemilih() { if (!lembarPil) return false; var l = lembarPil; lembarPil = null; if (l._vv) window.visualViewport.removeEventListener('resize', l._vv); l.remove(); return true; }
  /** o = {judul, daftar[], nilai, baru:'label tambah' | '', pilih(v), tambah()} */
  function pemilih(o) {
    tutupPemilih(); gayaNota();
    var d = document.createElement('div'); d.className = 'ntLembar w3-layar'; lembarPil = d;
    d.innerHTML = '<div class="ntLKp"><b>' + esc(o.judul) + '</b><button type="button" data-l="tutup">Tutup</button></div>'
      + '<div class="ntLCari"><input type="search" placeholder="Cari…" autocomplete="off" autocapitalize="characters" enterkeyhint="done"></div><div class="ntLDaftar"></div>';
    var cari = d.querySelector('input'), daf = d.querySelector('.ntLDaftar');
    var gambar = function () {
      var q = String(cari.value || '').toLowerCase().split(/\s+/).filter(Boolean);
      var D = o.daftar.filter(function (x) { var t = (String(x) + (o.tampil ? ' ' + o.tampil(x) : '')).toLowerCase(); return q.every(function (w) { return t.indexOf(w) >= 0; }); });
      daf.innerHTML = D.map(function (x) { return '<button type="button" class="ntLB' + (x === o.nilai ? ' on' : '') + '" data-v="' + esc(x) + '">' + esc(x === 'LAINNYA' && o.lainLabel ? o.lainLabel : o.tampil ? o.tampil(x) : x) + (x === o.nilai ? W.ikon('cek') : '') + '</button>'; }).join('')
        + (!D.length ? '<div class="ntLKosong">Tidak ada yang cocok' + (o.baru ? '. Pakai tombol di bawah untuk menambah.' : '.') + '</div>' : '')
        + (o.baru ? '<button type="button" class="ntLB baru" data-baru="1">' + W.ikon('tambah') + esc(String(o.baru).replace(/^➕\s*/, '')) + '</button>' : '')
        + (o.ket ? '<div class="ntLKet">' + esc(o.ket) + '</div>' : '');
    };
    gambar();
    cari.addEventListener('input', gambar);
    d.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      if (b.getAttribute('data-l') === 'tutup') { tutupPemilih(); return; }
      if (b.getAttribute('data-baru')) { var q2 = hurufBesar(cari.value); tutupPemilih(); if (o.tambah) o.tambah(q2); return; }
      var v = b.getAttribute('data-v'); if (v != null) { tutupPemilih(); o.pilih(v); if (R.getar) R.getar(); }
    });
    document.body.appendChild(d);
    if (window.visualViewport) { d._vv = function () { d.style.height = window.visualViewport.height + 'px'; d.style.top = window.visualViewport.offsetTop + 'px'; }; window.visualViewport.addEventListener('resize', d._vv); d._vv(); } /* keyboard iPhone tidak menutup daftar */
    setTimeout(function () { if (o.daftar.length > 8) cari.focus(); }, 80);
  }
  function bukaPilih(kunci) {
    simpanIsian();
    if (kunci.indexOf('toko:') === 0) {
      var m2 = kunci.slice(5);
      pemilih({ judul: m2 === 'af' ? 'Bengkel terafiliasi' : 'Bengkel / toko', daftar: m2 === 'af' ? afList() : pilihanBengkel(m2), nilai: hurufBesar(F.toko), baru: m2 === 'af' ? (bisaTambahAf() ? '➕ Tambah bengkel' : '') : '➕ Tambah bengkel baru…', /* tambah-bengkel-nota-5des */
        pilih: function (v) { F.tokoBaru = false; F.toko = v; var rw = riwayatRek(v); if (rw.length && !F.rekNo && !F.rekening) isiRek(rw[0]); gambarForm(); },
        tambah: function (q) { if (m2 === 'af') { bukaTambahAf(q); return; } /* tambah-bengkel-nota-5des */ F.tokoBaru = true; F.toko = q || ''; gambarForm(); setTimeout(function () { var t = document.getElementById('ntToko'); if (t) t.focus(); }, 60); } });
      return;
    }
    if (kunci === 'kat') { pemilih({ judul: 'Kategori ' + labelJenis(F.jenisNota), daftar: [''].concat(daftarKat()).filter(function (x, i) { return i > 0; }), nilai: hurufBesar(F.kategori), baru: '', pilih: function (v) { F.kategori = v; gambarForm(); } }); return; }
    if (kunci === 'bank') { pemilih({ judul: 'Bank', daftar: bankList().concat(['LAINNYA']), lainLabel: 'Lainnya… (ketik nama bank)', nilai: F.rekBank, baru: '', pilih: function (v) { F.rekBank = v; gambarForm(); if (v === 'LAINNYA') setTimeout(function () { var t = document.getElementById('ntBankLain'); if (t) t.focus(); }, 60); } }); return; }
    if (kunci.indexOf('lb:') === 0) {
      var key = kunci.slice(3);
      pemilih({ judul: jasaMtb() ? 'Lambung unit CPS' : 'Lambung unit', daftar: daftarLambung(), nilai: hurufBesar(ambilNilai(key)), baru: '➕ Tambah lambung baru…', tampil: tanpaAf() ? tampilLb : null,
        pilih: function (v) { if (F.lbBaru) delete F.lbBaru[key]; setNilai(key, v); if (!/^u\d+:/.test(key)) { var u = unitDari(v); if (u) { var kU = key.replace('lambung', 'unit'), man = key.indexOf(':') > 0 ? F.baris[+key.split(':')[0].slice(1)].unitManual : F.unitManual; if (!man) setNilai(kU, u); } } gambarForm(); },
        tambah: function (q) { F.lbBaru = F.lbBaru || {}; F.lbBaru[key] = true; setNilai(key, q || ''); gambarForm(); } });
    }
  }
  function ambilNilai(key) { if (/^u\d+:/.test(key)) { var pu = key.split(':'); return (F.unitR[+pu[0].slice(1)] || {})[pu[1]]; } if (key.indexOf('b') === 0 && key.indexOf(':') > 0) { var pb = key.split(':'); return (F.baris[+pb[0].slice(1)] || {})[pb[1]]; } return F[key]; }

  function gayaNota() {
    if (document.getElementById('ntGaya322')) return; var st = document.createElement('style'); st.id = 'ntGaya322';
    st.textContent = '.w3-isian.ntPilih{display:flex!important;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:12px 14px 12px 16px!important;border:1.5px solid var(--w3-tp)!important;background:var(--w3-kr)!important}.ntPilih .ph{color:var(--w3-rd)}.ntPilih .v,.ntPilih .ph{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ntPilih .w3-ik{color:var(--w3-rd)}'
      + '.notaLapis input[type=date].w3-isian{-webkit-appearance:none;appearance:none;line-height:1.5;text-align:left}.notaLapis input[type=date]::-webkit-date-and-time-value{text-align:left}'
      + '.w3-isian.notaRp{font-size:22px;font-weight:800}.ntJ{display:block;font-size:17px;margin-bottom:4px}.ntJB{display:flex;align-items:center;justify-content:space-between;gap:10px}.ntJB .ntJ{margin:0}.ntKecil{font-size:13px;line-height:1.45;color:var(--w3-rd);font-weight:600}'
      + '.ntGrup .w3-isian + .w3-isian,.ntGrup .ntRek + .w3-isian,.ntGrup .w3-isian + .ntRek{margin-top:8px}.ntRek{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.4fr);gap:8px}.ntLU{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:8px}@media(max-width:360px){.ntRek{grid-template-columns:1fr}}.notaLapis .wajib{font-size:12px;padding:1px 8px}.notaLapis .w3-tahap{font-size:12px}'
      + '.notaLapis .ntBawahT,.ntLembar .ntBawahT{display:inline-flex;align-items:center;gap:6px;margin-top:8px}.ntBawahT .w3-ik,.ntAmbil .w3-ik{width:20px;height:20px}.notaLapis .notaKurang{box-shadow:0 0 0 2.5px #d13b3b,var(--w3-timbul)}.ntMerah{color:#b01c1c;font-weight:700;margin-top:8px}html[data-tema="gelap"] .ntMerah{color:#ff9d92}.ntKuning{color:#8a5200}html[data-tema="gelap"] .ntKuning{color:#ffd873}'
      + '.ntFoto{display:flex;flex-wrap:wrap;gap:10px}.ntFoto>span{position:relative;width:88px;height:88px;border-radius:18px;overflow:hidden;box-shadow:var(--w3-timbul);background:var(--w3-gr)}.ntFoto .lht{display:block;width:100%;height:100%}.ntFoto img{width:100%;height:100%;object-fit:cover;display:block}.ntFoto .hps{position:absolute;right:0;top:0;width:44px;height:44px;display:grid;place-items:start end;padding:5px!important;color:#fff}.ntFoto .hps .w3-ik{width:26px;height:26px;padding:5px;box-sizing:border-box;border-radius:50%;background:rgba(5,20,45,.78);stroke-width:3}'
      + '.ntAmbil{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;width:88px;height:88px;box-sizing:border-box;border-radius:18px;border:2px dashed var(--w3-tp);background:var(--w3-kr);color:var(--w3-tt);font-weight:700;font-size:13px;cursor:pointer}.ntFoto.kosongF .ntAmbil{flex:1;width:auto}.ntAmbil.lebar{flex-direction:row;width:auto;flex:1;height:52px}.ntAmbil:active{transform:translateY(2px)}'
      + '.ntVid{display:flex;flex-direction:column;gap:10px}.ntVidK{display:flex;align-items:center;gap:12px;border-radius:18px;padding:10px;background:var(--w3-bg)}.ntVidK video{width:72px;height:72px;object-fit:cover;border-radius:12px;background:#000;flex:none}.ntVidT{display:flex;gap:10px}'
      + '.ntTambahB{display:flex!important;align-items:center;justify-content:center;gap:8px;width:100%;min-height:56px;margin-bottom:14px;border:2px dashed var(--w3-tp)!important;border-radius:22px;font-weight:800;font-size:15px;color:var(--w3-tt)!important;background:var(--w3-kr)!important}'
      + '.ntDasar{flex-wrap:wrap}.ntPesan{flex:1 0 100%;border-radius:16px;padding:10px 14px;background:#ffdede;color:#8c1212;font-weight:700;font-size:14px;line-height:1.35;box-sizing:border-box}.ntPesan:empty{display:none}'
      + '.ntBag{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:800;margin:4px 4px 10px!important}.ntBag em{font-style:normal;font-size:13px;background:var(--w3-gr);border-radius:99px;padding:2px 9px}.ntAls{display:block;color:#a35f00;font-weight:700;white-space:normal;margin-top:4px}.ntAls:empty{display:none}html[data-tema="gelap"] .ntAls{color:#ffc36b}.ntAntreT{display:flex;gap:8px;width:100%}.ntAntreT>*{flex:1}.ntAntre{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.ntAntre .tx{flex:1 1 100%}.ntAntre .w3-lenc{align-self:center;margin-right:auto}'
      + '.ntSegarT:empty{display:none}.ntSegarT{display:flex;align-items:center;gap:8px;width:max-content;max-width:100%;margin:0 0 10px;padding:8px 14px;border-radius:99px;font-size:13px;font-weight:700;background:var(--w3-kr);color:var(--w3-rd);box-shadow:var(--w3-timbul)}'
      + '.ntKodeB{display:block;font-size:28px;letter-spacing:-.5px;line-height:1.2;overflow-wrap:anywhere}.ntUnitR{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--w3-gr)}.ntJ + .ntUnitR{border-top:0}.notaLapis .ntStatus{display:flex;flex-direction:column;align-items:flex-start;gap:8px}.ntStatus .w3-lenc{white-space:normal;font-size:13px;line-height:1.35;border-radius:14px;padding:7px 12px}'
      + '.ntKas{position:relative}.ntKas .ntKasA{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}.ntKas .ntKasA b{font-size:24px;font-weight:800;letter-spacing:-.02em}.ntKas .ntKasA b.min{color:#d93636}.ntKasR{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}.ntKasR span{display:block;border-radius:12px;padding:6px 8px;background:rgba(127,127,127,.13);font-size:12px;line-height:1.3;overflow-wrap:anywhere}.ntKasR span b{display:block;font-size:13px}.ntKasT{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}'
      + '.ntDpI{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;padding:10px 0;border-top:1px solid var(--w3-tp,rgba(127,127,127,.18))}.ntDpI:first-of-type{border-top:0}.ntDpI .tx{min-width:0;flex:1}.ntDpI .tx b{display:block;overflow-wrap:anywhere}.ntDpI .tx small{display:block;opacity:.75;overflow-wrap:anywhere}.ntDpI.batal .tx{opacity:.55;text-decoration:line-through}.ntDpI .kn{text-align:right;flex:none;display:flex;flex-direction:column;gap:6px;align-items:flex-end}'
      + '.ntTengah{text-align:center}.ntTengah .w3-lenc{display:inline-block;margin-top:6px}.ntBtf .w3-pesan{margin-top:6px}.ntBtfI{margin:10px 0}.ntBtfI>b{display:block;font-size:14px;margin-bottom:6px;overflow-wrap:anywhere}.ntBtfZ{height:56vh;border-radius:16px;overflow:hidden;background:#000}.ntBtfZ img{display:block;width:100%;height:100%;object-fit:contain}.ntBtfP{width:100%;display:flex;align-items:center;justify-content:center;gap:8px}.ntLihat img{display:block;width:100%;max-height:62vh;object-fit:contain;border-radius:18px;background:#0a1428}.rtAlasan{text-transform:uppercase}.rtAlasan::placeholder{text-transform:none}.ntSuk{position:relative;max-width:330px;text-align:center;font-size:14px;line-height:1.45;margin-top:14px!important}.w3-kertas .ntKecil{color:#516079}.ntSela{height:14px}.notaLapis .notaProg{height:20px;margin-top:6px}.notaLapis .notaProg em{font-size:12px;line-height:20px}'
      + '.ntLembar{position:fixed;left:0;right:0;top:0;height:100dvh;z-index:10002;background:var(--w3-bg);color:var(--w3-tk);display:flex;flex-direction:column}'
      + '.ntLKp{position:relative;display:flex;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top)) 16px 14px;color:#fff;background:radial-gradient(120% 130% at 92% 0,var(--w3-c) 0,rgba(0,0,0,0) 55%),linear-gradient(160deg,var(--w3-a),var(--w3-b))}.ntLKp b{flex:1;font-size:19px;font-weight:800;min-width:0}.ntLKp button{min-height:44px;padding:0 18px!important;border-radius:99px;font-weight:800;font-size:14px;color:#fff!important;background:rgba(0,12,40,.3)!important;box-shadow:0 1px 0 rgba(255,255,255,.35) inset}'
      + '.ntLCari{width:100%;max-width:640px;margin:0 auto;box-sizing:border-box;padding:14px 14px 8px}.ntLCari input{width:100%;box-sizing:border-box;min-height:54px;border-radius:18px;border:1.5px solid var(--w3-tp);padding:0 18px;font:700 16px "Plus Jakarta Sans",Nunito,sans-serif;background:var(--w3-kr);color:var(--w3-tk);text-transform:uppercase}.ntLCari input::placeholder{text-transform:none}'
      + '.ntLDaftar{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;width:100%;max-width:640px;margin:0 auto;box-sizing:border-box;padding:6px 14px calc(20px + env(safe-area-inset-bottom))}'
      + '.ntLDaftar .ntLB{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;text-align:left;min-height:54px;padding:8px 16px!important;margin:0 0 9px;border-radius:18px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2))!important;box-shadow:var(--w3-timbul);color:var(--w3-tk);font-size:15px;font-weight:700}.ntLDaftar .ntLB.on{color:#fff!important;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))!important}'
      + '.ntLDaftar .ntLB.baru{border:2px dashed var(--w3-tp)!important;color:var(--w3-tt)!important;justify-content:center;box-shadow:none}.ntLKosong{padding:22px 16px;text-align:center;color:var(--w3-rd);font-size:14px}.ntLKet{padding:6px 4px 10px;color:var(--w3-rd);font-size:13px;text-align:center}';
    document.head.appendChild(st);
  }
  function maksUnit() { return (OPSI && Number(OPSI.maksUnit)) || 10; }
  var POTONG = 4 * 1024 * 1024, MAKS_VIDEO = 50 * 1024 * 1024, MAKS_DETIK = 135, MAKS_VIDEO_NOTA = 2, BATAS_KIRIM = 6 * 1024 * 1024;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function IK(n) { return window.WHL_IKON ? window.WHL_IKON(n) : ''; }
  function rp(n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); }
  function mb(b) { return (Math.round(b / 104857.6) / 10).toLocaleString('id-ID') + ' MB'; }
  function angka(t) { return Number(String(t || '').replace(/[^0-9]/g, '')) || 0; }
  function hariIni() { var d = new Date(Date.now() + (7 * 60 + new Date().getTimezoneOffset()) * 60000), p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function idAcak() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function sesi() { return CTX && CTX.sesi(); }
  /* server lama (belum dipasang paket v3.11) -> sembunyikan Banyak nota & video supaya tidak menggantung di antrean */
  function fiturBaru() { var P = API.Pusat; return !(P.dikenal && P.dikenal()) || P.punya('pusatNotaAjukanBanyak'); }
  function boleh(S) { S = S || sesi(); if (!S || !S.user) return false; return !!S.user.admin || ['pengawas', 'pimpinan', 'penuh', 'admin'].indexOf(S.user.peran) >= 0 || !!S.user.nota; } /* v3.25 nota-izin-orang-16nov: izin per orang dari server (user.nota) */
  function akun() { var S = sesi(); return String((S && (S.idProfil || S.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function kunciAntre() { return 'whlNotaAntre_' + akun(); }
  function antre() { return Simpan.ambil(kunciAntre()).then(function (v) { try { var a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }); }
  function taruhAntre(a) { return Simpan.taruh(kunciAntre(), a.length ? JSON.stringify(a) : null); }
  /* bersih-bug-23des #1: Simpan.taruh diam saja kalau penyimpanan HP penuh -> dibaca ulang. true = semua kiriman benar-benar ada di antrean */
  function tambahAntre(L) { return antre().then(function (A) { return taruhAntre(A.concat(L)); }).then(antre).then(function (A) { return L.every(function (it) { return A.some(function (x) { return x.cid === it.cid; }); }); }).catch(function () { return false; }); }
  function sidik(o) { var s = JSON.stringify(o, function (k, v) { return k === '_baris' ? undefined : v; }) || '', h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return s.length + ':' + h; }
  /* bersih-bug-23des #5: kiriman retur / deposit yang belum pasti sampai diingat (kode kiriman + isinya, TANPA foto) supaya sesudah layar / app ditutup tetap memakai kode yang sama */
  var RAGU = {}, IDK = []; /* IDK = id retur / deposit yang sudah pasti tercatat dari HP ini */
  function raguKunci(j) { return 'whlRagu' + j + '_' + akun(); }
  function raguAmbil(k) { return RAGU[k] ? Promise.resolve(RAGU[k]) : Simpan.ambil(k).then(function (v) { try { var o = JSON.parse(v || 'null'); return o && o.cid && Array.isArray(o.kirim) && o.kirim.length ? o : null; } catch (e) { return null; } }); }
  function raguTaruh(k, o) { if (o && o.kirim.length) RAGU[k] = o; else { delete RAGU[k]; o = null; } Simpan.taruh(k, o ? JSON.stringify(o) : null); }
  function unitDari(lambung) {
    var LI = OPSI && Array.isArray(OPSI.lambungInfo) ? OPSI.lambungInfo : [], kL = String(lambung || '').toUpperCase().replace(/\s+/g, ' ').trim(), hit = LI.filter(function (x) { return String(x.lambung || '').toUpperCase() === kL; })[0]; if (hit && hit.tipe) return String(hit.tipe).toUpperCase(); /* REVISI 10.51: lambungInfo */
    var n = Number(String(lambung || '').replace(/^\D+/, '').replace(/\D.*$/, '')); if (!n || !OPSI) return '';
    var t = (OPSI.tipeUnit || []).filter(function (x) { return n >= x[0] && n <= x[1]; })[0]; return t ? t[2] : '';
  }

  /* ---------- foto: kamera/galeri -> JPEG <= 300 KB (dataUrl) ---------- */
  function kompres(file) {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, sk = Math.min(1, 800 / Math.max(w, h)), q = 0.6, d = ''; /* v3.21 (Reza): 800 px JPEG 0.6 */
        for (var i = 0; i < 10; i++) {
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(h * sk));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          d = c.toDataURL('image/jpeg', q); if (d.length <= MAKS_B64) break;
          if (q > 0.45) q -= 0.08; else sk *= 0.85;
        }
        URL.revokeObjectURL(url);
        if (d.length > MAKS_B64) gagal(new Error('foto terlalu besar')); else ok(d);
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('gambar tidak bisa dibaca')); };
      img.src = url;
    });
  }

  /* ---------- VIDEO: simpan di HP (IndexedDB) + unggah per potongan 4 MB, bisa lanjut ---------- */
  var VDB = null, VURL = {}, PROGRES = {};
  function vdb() { if (VDB) return VDB; VDB = new Promise(function (ok, gagal) { var r = indexedDB.open('whl-nota-video', 1); r.onupgradeneeded = function () { r.result.createObjectStore('blob'); r.result.createObjectStore('unggah'); }; var w = setTimeout(function () { gagal(new Error('penyimpanan HP tidak bisa dibuka')); }, 10000); r.onsuccess = function () { clearTimeout(w); var d = r.result; d.onclose = d.onversionchange = function () { try { d.close(); } catch (e) { /* */ } VDB = null; }; ok(d); }; r.onerror = function () { clearTimeout(w); gagal(r.error || new Error('penyimpanan HP gagal dibuka')); }; r.onblocked = function () { clearTimeout(w); gagal(new Error('penyimpanan HP sedang dipakai')); }; }); return VDB; } /* fix-nota-macet-16des */
  function vtx1(toko, mode2, fn) { return vdb().then(function (d) { return new Promise(function (ok, gagal) { var w = setTimeout(function () { gagal(new Error('penyimpanan HP tidak menjawab')); }, 15000), t = d.transaction(toko, mode2), s = t.objectStore(toko), r = fn(s); t.oncomplete = function () { clearTimeout(w); ok(r && r.result); }; t.onerror = function () { clearTimeout(w); gagal(t.error || new Error('penyimpanan HP gagal')); }; t.onabort = function () { clearTimeout(w); gagal(t.error || new Error('penyimpanan HP dibatalkan')); }; }); }); }
  /* fix-nota-macet-16des: sambungan IndexedDB putus (iPhone sesudah app ke belakang) -> buka ulang 1x, bukan gagal selamanya */
  function vtx(toko, mode2, fn) { return vtx1(toko, mode2, fn).catch(function () { var lama = VDB; VDB = null; if (lama) lama.then(function (d) { try { d.close(); } catch (e) { /* */ } }, function () { }); return vtx1(toko, mode2, fn); }); }
  function vSimpanBlob(vid, b) { return vtx('blob', 'readwrite', function (s) { return s.put(b, vid); }); }
  function vBlob(vid) { return vtx('blob', 'readonly', function (s) { return s.get(vid); }); }
  function vInfo(vid) { return vtx('unggah', 'readonly', function (s) { return s.get(vid); }); }
  function vTaruhInfo(vid, x) { return vtx('unggah', 'readwrite', function (s) { return s.put(x, vid); }); }
  var BATAL_V = {}; /* percepat-app-20nov: vid yang dihapus -> unggahan di belakang berhenti */
  function vHapus(vid) { BATAL_V[vid] = 1; return vtx('blob', 'readwrite', function (s) { return s.delete(vid); }).then(function () { return vtx('unggah', 'readwrite', function (s) { return s.delete(vid); }); }); }
  function durasi(file) {
    return new Promise(function (ok) {
      var v = document.createElement('video'), u = URL.createObjectURL(file), t = setTimeout(function () { ok(null); }, 6000);
      v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = function () { clearTimeout(t); var d = v.duration; URL.revokeObjectURL(u); ok(isFinite(d) ? d : null); };
      v.onerror = function () { clearTimeout(t); URL.revokeObjectURL(u); ok(null); }; v.src = u;
    });
  }
  /** pilih video -> {vid, nama, ukuran, mime, dur} (blob disimpan di HP) */
  function tambahVideo(file) {
    var mime = file.type || (/\.mov$/i.test(file.name) ? 'video/quicktime' : /\.webm$/i.test(file.name) ? 'video/webm' : 'video/mp4');
    if (['video/mp4', 'video/quicktime', 'video/webm'].indexOf(mime.split(';')[0]) < 0) return Promise.reject(new Error('format video belum didukung (pakai MP4 / MOV / WEBM)'));
    if (file.size > MAKS_VIDEO) return Promise.reject(new Error('video terlalu besar (' + mb(file.size) + ', maks 50 MB). Rekam lebih pendek / resolusi lebih kecil.'));
    return durasi(file).then(function (dur) {
      if (dur && dur > MAKS_DETIK) throw new Error('video terlalu panjang (' + Math.round(dur) + ' dtk, maks ±2 menit). Rekam lebih pendek.');
      var x = { vid: 'v' + idAcak(), nama: file.name || 'video.mp4', ukuran: file.size, mime: mime.split(';')[0], dur: dur };
      return vSimpanBlob(x.vid, file).then(function () { return vTaruhInfo(x.vid, { ke: 0, upId: '', fileId: '', total: Math.ceil(file.size / POTONG) }); }).then(function () { VURL[x.vid] = URL.createObjectURL(file); return x; });
    });
  }
  function keBase64(b) { return new Promise(function (ok, gagal) { var r = new FileReader(), w = setTimeout(function () { gagal(new Error('baca berkas terlalu lama')); }, 60000); r.onload = function () { clearTimeout(w); var s = String(r.result); ok(s.slice(s.indexOf(',') + 1)); }; r.onerror = r.onabort = function () { clearTimeout(w); gagal(r.error || new Error('berkas tidak terbaca')); }; r.readAsDataURL(b); }); }
  /* percepat-app-20nov: 1 video = 1 unggahan berjalan (pramuat saat dipilih + Kirim / antrean memakai janji yang sama, tidak kirim potongan dobel) */
  var JALAN_V = {};
  function unggahVideo(v) { if (JALAN_V[v.vid]) return JALAN_V[v.vid]; var p = unggahVideoInti(v), lepas = function () { if (JALAN_V[v.vid] === p) delete JALAN_V[v.vid]; }; JALAN_V[v.vid] = p; p.then(lepas, lepas); return p; }
  /** percepat-app-20nov: video mulai diunggah di belakang begitu dipilih; gagal = diam (diulang saat Kirim). WHL_KONFIG.VIDEO_DULUAN = false = mati. */
  function videoDuluan(x) {
    var K2 = window.WHL_KONFIG || {}; if (!x || !x.vid || K2.VIDEO_DULUAN === false || !navigator.onLine || !sesi() || !boleh()) return;
    unggahVideo(x).catch(function () { /* diulang saat Kirim */ });
  }
  /** unggah 1 video sampai selesai (lanjut dari potongan terakhir) -> fileId */
  function unggahVideoInti(v) {
    return vInfo(v.vid).then(function (st) {
      st = st || { ke: 0, upId: '', fileId: '' }; if (st.fileId) return st.fileId;
      return vBlob(v.vid).then(function (blob) {
        if (!blob) throw tolak('berkas video "' + String(v.nama || '').slice(0, 40) + '" hilang dari HP, pilih ulang video itu'); /* fix-nota-macet-16des */
        var total = Math.ceil(blob.size / POTONG);
        var mulai = st.upId ? Promise.resolve(st.upId) : API.Pusat.notaVideoMulai(sesi(), { nama: v.nama, mime: v.mime, ukuran: blob.size }).then(function (h) {
          if (!h || !h.ok) throw tolak((h && h.pesan) || 'unggah video ditolak'); st.upId = h.upId; return vTaruhInfo(v.vid, st).then(function () { return h.upId; });
        });
        return mulai.then(function (upId) {
          var lanjut = function () {
            if (BATAL_V[v.vid] && st.ke < total) throw new Error('video dihapus'); /* percepat-app-20nov */
            PROGRES[v.vid] = st.ke / total; segarProgres();
            if (st.ke >= total) return API.Pusat.notaVideoSelesai(sesi(), upId).then(function (h) {
              if (!h || !h.ok) throw tolak((h && h.pesan) || 'video gagal diselesaikan'); st.fileId = h.fileId; PROGRES[v.vid] = 1; segarProgres();
              return vTaruhInfo(v.vid, st).then(function () { return vtx('blob', 'readwrite', function (s) { return s.delete(v.vid); }); }).then(function () { return h.fileId; });
            });
            return keBase64(blob.slice(st.ke * POTONG, Math.min(blob.size, (st.ke + 1) * POTONG))).then(null, function (eB) { throw tolak('video "' + String(v.nama || '').slice(0, 40) + '" tidak terbaca di HP (' + ((eB && eB.message) || 'galat') + '), pilih ulang video itu'); }).then(function (b64) { return API.Pusat.notaVideoPotong(sesi(), upId, st.ke, b64); }).then(function (h) {
              if (!h || !h.ok) throw tolak((h && h.pesan) || 'potongan video ditolak'); st.ke++; return vTaruhInfo(v.vid, st).then(lanjut);
            });
          };
          return lanjut();
        });
      });
    });
  }
  function tolak(pesan) { var e = new Error(pesan); e.server = true; return e; }
  function segarProgres() {
    if (!lapisEl) return;
    Object.keys(PROGRES).forEach(function (vid) { var el = lapisEl.querySelector('[data-prog="' + vid + '"]'); if (el) { var p = Math.round(PROGRES[vid] * 100); el.querySelector('i').style.width = p + '%'; el.querySelector('em').textContent = p >= 100 ? 'terunggah' : (JALAN_V[vid] ? 'mengunggah ' : 'baru ') + p + '%'; } });
  }

  /* ---------- lapis ---------- */
  function namaSite() { return tanpaAf() ? 'SITE MURATARA' : 'SITE SERVO'; }
  function kepala(o) { o.kembali = KMB; o.kecil = o.kecil || namaSite(); return W.kepala(o); }
  var TINGKAT = { daftar: 0, rinci: 1, baru: 1, sukses: 2 };
  /** lay = daftar | rinci | baru | sukses. Layar yang sama digambar ulang = tempat gulir tetap; pindah layar = gerak maju / mundur */
  function lapis(lay, h, dari) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    var baruB = !lapisEl; gayaNota();
    if (baruB) {
      LAYAR = ''; lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis notaLapis w3-layar';
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('focusout', lepasFokus);
    }
    var lama = LAYAR, g = lapisEl.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, a = TINGKAT[lay] - TINGKAT[lama]; LAYAR = lay;
    if (baruB) { lapisEl.innerHTML = h; document.body.appendChild(lapisEl); requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); }); }
    else W.ganti(lapisEl, function () { lapisEl.innerHTML = h; }, { arah: !a ? 'diam' : a > 0 ? 'maju' : 'mundur', dari: dari });
    g = lapisEl.querySelector('.w3-gulir'); if (g && lama === lay) g.scrollTop = y; else if (g && lama === 'sukses') g.scrollTop = 0;
    W.paralaks(lapisEl); segarProgres();
  }
  function layarTunggu(lay) { lapis(lay, '<div class="w3-gulir">' + (lay === 'baru' ? kepala({ judul: 'Ajukan nota', pendek: 1 }) + '<main class="w3-isi">' : kepala({ judul: 'Nota bengkel', gambar: 'notaBengkel', ikon: 'dokumen', label: 'Menunggu admin', angkaHtml: '<b>-</b>' }) + '<main class="w3-isi w3-naik">') + W.memuat(3) + '</main></div>'); }
  function tutup() { if (LB) LB.tutup(); RINCI = null; SUK = null; LAYAR = ''; if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); }

  function buka(ctx, keTab, keMode) {
    CTX = ctx || CTX; if (!boleh()) { CTX.roti('Nota bengkel khusus pengawas.'); return; }
    tab = keTab || 'daftar'; mode = (F && F.belum && F.belum.mode) || keMode || 'satu'; if (!(F && F.belum)) F = null; /* bersih-bug-23des #1: isian yang belum tersimpan tidak dibuang */ RINCI = null; SUK = null; SARING = ''; layarTunggu(tab === 'baru' ? 'baru' : 'daftar');
    if (tab === 'daftar') { daftar(); kirimAntrean(); opsiLatar(); return; } /* percepat-app-16nov A3: dulu notaOpsi lalu notaSaya BERURUTAN (5-15 dtk) */
    var siapOpsi = OPSI && (Date.now() - OPSI_T < 5 * 60000 || opsiLatar()) ? Promise.resolve(OPSI) : API.Pusat.notaOpsi(sesi()).then(function (o) {
      if (o && o.login === false) throw new Error('Sesi habis, masuk lagi.');
      if (!o || !o.ok) throw new Error((o && o.pesan) || 'Opsi nota belum tersedia.');
      OPSI = o; OPSI_T = Date.now(); Simpan.taruh('whlNotaOpsi', JSON.stringify(o)); return o;
    }).catch(function (e) { return Simpan.ambil('whlNotaOpsi').then(function (v) { var c = null; try { c = JSON.parse(v || 'null'); } catch (x) { c = null; } if (OPSI) return OPSI; if (c) { OPSI = c; return c; } throw e; }); });
    siapOpsi.then(function () { if (tab === 'baru') { if (F) { simpanIsian(); gambarForm(); } else formBaru(); } else daftar(); kirimAntrean(); }, function (e) {
      lapis(tab === 'baru' ? 'baru' : 'daftar', '<div class="w3-gulir">' + kepala({ judul: 'Nota bengkel', pendek: 1 }) + '<main class="w3-isi">' + W.gagal({ judul: 'Menu nota belum bisa dibuka', ket: e.message, tombol: { t: 'Coba lagi', attr: 'data-n="ulangBuka"' } }) + '</main></div>');
    });
  }

  /* ---------- daftar "Ajuan saya" + antrean di HP ---------- */
  var WARNA = { DIAJUKAN: ['kuning', 'Menunggu ACC'], 'DI-ACC': ['hijau', 'Di-ACC'], DITOLAK: ['merah', 'Ditolak'], DIBATALKAN: ['merah', 'Dibatalkan'], 'MENUNGGU TRANSFER': ['kuning', 'Menunggu transfer'], DIBAYAR: ['hijau', 'Lunas'] }; /* v3.27: DIBATALKAN = nota dibatalkan admin di Input DO (V309), alasan dari server, TANPA ajukan ulang */
  function namaMasuk(m) { return m === LANGSUNG ? 'Pengajuan langsung' : m === BENGKEL ? 'Bengkel terafiliasi' : m === AJU ? 'Pengajuan > 3 jt' : String(m || ''); }
  /* percepat-app-16nov A3: opsi form disegarkan di belakang (opsi lama dari HP dipakai dulu). Selalu true (dipakai di kondisi siapOpsi). */
  var opsiJalan = null;
  function opsiLatar() {
    if (opsiJalan) return true;
    var lama = OPSI ? Promise.resolve() : Simpan.ambil('whlNotaOpsi').then(function (v) { try { var c = JSON.parse(v || 'null'); if (c && c.ok !== false && !OPSI) OPSI = c; } catch (e) { /* */ } });
    opsiJalan = lama.then(function () { return API.Pusat.notaOpsi(sesi()); }).then(function (o) { if (o && o.ok) { OPSI = o; OPSI_T = Date.now(); Simpan.taruh('whlNotaOpsi', JSON.stringify(o)); } }, function () { /* opsi lama tetap dipakai */ }).then(function () { opsiJalan = null; });
    return true;
  }
  /** percepat-app-16nov A5: dipanggil app.js di belakang (bukan saat diketuk) */
  function pramuat(ctx) {
    CTX = ctx || CTX; if (!boleh()) return;
    opsiLatar();
    cekAkun(); var ak = akun();
    API.Pusat.notaSaya(sesi()).then(function (h) { if (h && h.ok && ak === akun()) { LIST = h.list || []; LIST_AKUN = ak; Simpan.taruh('whlNotaSaya_' + ak, JSON.stringify(LIST)); } }, function () { /* diam */ });
  }
  /* v3.43 (audit 20 Nov #4): HP dipakai bergantian -> daftar "Ajuan saya" akun lain tidak boleh terbawa */
  function cekAkun() { var a = akun(); if (LIST_AKUN !== a) { LIST = null; LIST_AKUN = a; } }
  function lupakan() { LIST = null; LIST_AKUN = ''; OPSI = null; OPSI_T = 0; F = null; AKHIR = { A: [], galat: '' }; mengirim = false; tutupPemilih(); tutupRetur(); tutupDeposit(); KS = { data: null, muat: false, galat: '', t: 0 }; if (window.WHL_NOTA_EDIT) window.WHL_NOTA_EDIT.tutup(); tutup(); Simpan.taruh('whlNotaOpsi', null); }
  var daftarUrut = 0;
  function pitaSegar() { var el = lapisEl && lapisEl.querySelector('.ntSegarT'); if (el) el.innerHTML = '<span class="putar"></span><span>Menyegarkan dari server</span>'; }
  function daftar() {
    tab = 'daftar'; if (tanpaAf()) muatSaldoKas(); /* kas-whl-petty-web-20des */
    cekAkun(); var ak = LIST_AKUN, urutD = ++daftarUrut, beres = false; /* v3.43: jawaban untuk akun lain (permintaan lama) dibuang */
    if (!SUK) { if (LIST) { gambarDaftar(AKHIR.A, ''); pitaSegar(); } else layarTunggu('daftar'); }
    /* percepat-app-16nov A3: daftar terakhir (memori / HP) tampil langsung, lalu diganti hasil server */
    Promise.all([antre(), LIST ? Promise.resolve() : Simpan.ambil('whlNotaSaya_' + ak).then(function (v) { try { var c = JSON.parse(v || 'null'); if (Array.isArray(c) && !LIST && LIST_AKUN === ak) LIST = c; } catch (x) { /* */ } })]).then(function (r0) {
      if (beres || urutD !== daftarUrut || tab !== 'daftar' || !lapisEl || !LIST || LIST_AKUN !== ak) return;
      gambarDaftar(r0[0], ''); pitaSegar();
    });
    Promise.all([antre(), API.Pusat.notaSaya(sesi()).then(function (h) { beres = true; if (ak !== akun() || LIST_AKUN !== ak) return 'Akun berganti.'; if (h && h.ok) { LIST = h.list || []; Simpan.taruh('whlNotaSaya_' + ak, JSON.stringify(LIST)); return null; } return (h && h.pesan) || 'Daftar belum bisa dimuat.'; }, function (e) {
      return Simpan.ambil('whlNotaSaya_' + ak).then(function (v) { try { if (LIST_AKUN === ak) LIST = JSON.parse(v || 'null') || LIST; } catch (x) { /* */ } return e.message; });
    })]).then(function (r) { if (tab === 'daftar' && lapisEl && urutD === daftarUrut) gambarDaftar(r[0], r[1]); }); /* jangan menimpa form kalau pengguna sudah pindah ke Ajukan nota */
  }
  function ringkasAntre(x) { var d = x.d; if (d.unitRinci) return d.toko + ' · ' + d.unitRinci.map(function (u) { return u.lambung || '-'; }).join(' + ') + ' · ' + rp(d.unitRinci.reduce(function (s, u) { return s + Number(u.total || 0); }, 0)); if (x.jenis === 'banyak') return d.toko + ' · ' + d.nota.length + ' nota · ' + rp(d.nota.reduce(function (s, n) { return s + Number(n.total || 0); }, 0)); return d.toko + ' · ' + d.lambung + ' · ' + rp(d.total); }
  function jumlahVideo(x) { var d = x.d; return x.jenis === 'banyak' ? d.nota.reduce(function (s, n) { return s + (n.videoVid || []).length; }, 0) : (d.videoVid || []).length; }
  /* fix-nota-macet-16des: sebab gagal terakhir + tahap kirim tampil per kiriman; status video dibaca dari HP tiap daftar digambar */
  var ALASAN = {}, YAKIN_HAPUS = '';
  function drafLama(x) { return !!(x && x.waktu && Date.now() - Number(x.waktu) > 6 * 3600000); } /* draf > 6 jam: tunggu orangnya memilih Kirim atau Hapus, supaya tidak dobel dengan yang sudah diinput admin */
  function tglDraf(w) { var d = new Date(Number(w)); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + ' ' + jamAls(w); }
  function jamAls(w) { var d = new Date(w); return ('0' + d.getHours()).slice(-2) + '.' + ('0' + d.getMinutes()).slice(-2); }
  function alasanTeks(cid) { var a = ALASAN[cid]; if (!a) return ''; return a.gagal ? 'Belum terkirim (' + jamAls(a.w) + '): ' + a.gagal + '. Dicoba lagi otomatis.' : a.tahap ? a.tahap + '… (' + jamAls(a.w) + ')' : ''; }
  function catat(item, tahap, gagal) { sedangAntreT = Date.now(); ALASAN[item.cid] = { tahap: tahap || '', gagal: String(gagal || '').slice(0, 220), w: Date.now() }; if (!lapisEl) return; var L = lapisEl.querySelectorAll('[data-als]'); for (var i = 0; i < L.length; i++) if (L[i].getAttribute('data-als') === item.cid) L[i].textContent = alasanTeks(item.cid); }
  function segarVideo(A) { (A || []).forEach(function (x) { (x.d.nota || [x.d]).forEach(function (n) { (n.videoVid || []).forEach(function (v) { vInfo(v.vid).then(function (st) { if (st && st.fileId) PROGRES[v.vid] = 1; else if (st && PROGRES[v.vid] == null) PROGRES[v.vid] = st.total ? Math.min(0.99, (st.ke || 0) / st.total) : 0; segarProgres(); }, function () { }); }); }); }); }
  var WL = { kuning: '', hijau: 'hijau', merah: 'merah', abu: 'abu', biru: 'biru' };
  function jmlG(G) { return G.reduce(function (s, y) { return s + Number(y.total || 0); }, 0); }
  function golongan(x) { return x.status === 'DIAJUKAN' || x.status === 'MENUNGGU TRANSFER' ? 'tunggu' : x.status === 'DI-ACC' ? 'acc' : x.status === 'DIBAYAR' ? 'lunas' : x.status === 'DITOLAK' || x.status === 'DIBATALKAN' ? 'tolak' : 'lain'; }
  function berkode(x) { return !!x.kode && /^(DI-ACC|MENUNGGU TRANSFER|DIBAYAR)$/.test(x.status); }
  function tahapNota(x) {
    if (x.status === 'DITOLAK' || x.status === 'DIBATALKAN') return W.tahap(['Diajukan', x.status === 'DITOLAK' ? 'Ditolak' : 'Dibatalkan'], 1, { gagal: true });
    if (kasNota(x)) return W.tahap(['Diajukan', 'Lunas'], lunasMtb(x) ? 2 : 1); /* kas-whl-petty-web-20des */
    if (x.masukKe === LANGSUNG || x.status === 'MENUNGGU TRANSFER') return W.tahap(['Diajukan', 'Transfer admin', 'Lunas'], x.status === 'DIBAYAR' ? 3 : 1);
    if (x.status === 'DIBAYAR') return W.tahap(['Diajukan', 'ACC admin', 'Lunas'], 3);
    return WARNA[x.status] ? W.tahap(['Diajukan', 'ACC admin'], x.status === 'DI-ACC' ? 2 : 1) : '';
  }
  function gambarDaftar(A, galat, dari) {
    setTimeout(function () { segarVideo(A); }, 0);
    AKHIR = { A: A, galat: galat }; if (SUK) return; if (RINCI && gambarRinci(dari)) return; RINCI = null;
    var L = kelompok(LIST || []), N = { tunggu: 0, acc: 0, lunas: 0, tolak: 0, lain: 0 }, rpT = 0; L.forEach(function (G) { var g = golongan(G[0]); N[g]++; if (g === 'tunggu') rpT += jmlG(G); });
    if (SARING && !N[SARING] && !(tanpaAf() && (SARING === 'jasa' || SARING === 'kas'))) SARING = '';
    var h = '<div class="ntSegarT"></div>' + (tanpaAf() ? kartuKas(true) : ''); /* kas-whl-petty-web-20des */
    if (galat) h += W.pesan('awas', 'Daftar belum segar', esc(galat) + (LIST ? ' Yang tampil daftar terakhir.' : ''), '<button type="button" class="w3-kecilT ntBawahT" data-n="tab:daftar">' + W.ikon('segar') + 'Coba lagi</button>');
    if (A.length) h += '<h2 class="ntBag">Belum terkirim <em>' + A.length + '</em></h2>' + A.map(function (x, i) {
      var nv = jumlahVideo(x);
      return '<div class="w3-kotak" data-w3u><div class="ntAntre"><div class="tx"><b>' + esc(ringkasAntre(x)) + (nv ? ' · ' + nv + ' video' : '') + '</b><small>' + esc(namaMasuk(x.d.masukKe)) + (x.salah ? ' · ' + esc(x.salah) : ' · dikirim otomatis saat sinyal ada') + '</small>'
        + '<small class="ntAls" data-als="' + esc(x.cid) + '">' + esc(x.salah ? '' : alasanTeks(x.cid) || (drafLama(x) ? 'Draf lama (' + tglDraf(x.waktu) + '), tidak dikirim otomatis. Ketuk Kirim kalau masih perlu, atau Hapus draf kalau sudah diinput admin.' : '')) + '</small>'
        + (x.d.nota || [x.d]).map(function (n) { return (n.videoVid || []).map(function (vid) { return '<span class="notaProg" data-prog="' + esc(vid.vid) + '"><i></i><em>menunggu</em></span>'; }) /* fix-nota-macet-16des: dulu objeknya yang tertulis, batang tidak pernah bergerak */.join(''); }).join('') + '</div>'
        + (x.salah ? W.lencana('Perlu diperbaiki', 'merah') : W.lencana('Belum terkirim', ''))
        + '<div class="ntAntreT"><button type="button" class="w3-kecilT" data-n="hapusAntre:' + i + '">' + (YAKIN_HAPUS === x.cid ? 'Yakin hapus? Ketuk lagi' : 'Hapus draf') + '</button>'
        + (x.salah ? '<button type="button" class="w3-kecilT" data-n="ubahAntre:' + i + '">Perbaiki</button>' : '<button type="button" class="w3-kecilT" data-n="kirimSekarang">Kirim</button>') + '</div></div></div>';
    }).join('');
    if (L.length) {
      h += W.chip([['', 'Semua', L.length], ['tunggu', 'Menunggu', N.tunggu], ['acc', 'Di-ACC', N.acc], ['lunas', 'Lunas', N.lunas], ['tolak', 'Ditolak', N.tolak]].concat(tanpaAf() ? [['jasa', 'Jasa CPS', L.filter(function (G) { return jenisDari(G[0]) === 'JASA'; }).length], ['kas', 'Kas WHL', L.filter(function (G) { return jenisDari(G[0]) === 'KAS'; }).length]] : []).filter(function (c) { return !c[0] || c[2]; }).map(function (c) { return { t: c[1], n: c[2], on: SARING === c[0], attr: 'data-n="saring:' + c[0] + '"' }; }));
      h += '<div class="w3-kisi">' + L.filter(function (G) { return !SARING || (SARING === 'jasa' || SARING === 'kas' ? jenisDari(G[0]) === SARING.toUpperCase() : golongan(G[0]) === SARING); }).map(function (G) {
        var x = G[0], w = warnaNota(x);
        return W.kartu({ attr: 'data-n="rinci:' + esc(x.id) + '"', nama: x.toko, ket: (tanpaAf() ? labelJenis(jenisDari(x)) + ' · ' : '') + (G.length > 1 ? G.length + ' unit, 1 bukti nota' : [tampilLb(x.lambung), x.unit].filter(Boolean).join(' · ')) + ' · ' + namaMasuk(x.masukKe) + (berkode(x) ? ' · kode ' + x.kode : ''), angkaHtml: W.rupiah(jmlG(G)), lencana: [w[1], WL[w[0]]], isiHtml: tahapNota(x) });
      }).join('') + '</div>';
    } else if (LIST) h += W.kosong({ gambar: 'notaBengkel', ikon: 'dokumen', judul: 'Belum ada ajuan', ket: 'Nota yang kamu ajukan tampil di sini beserta status dari admin.' });
    lapis('daftar', '<div class="w3-gulir">' + kepala({ judul: 'Nota bengkel', gambar: 'notaBengkel', ikon: 'dokumen', label: 'Menunggu admin', angkaHtml: LIST ? W.rupiah(rpT) : '<b>-</b>', ketHtml: !LIST ? '' : N.tunggu ? N.tunggu + ' nota belum selesai' : 'Tidak ada nota yang menunggu' })
      + '<main class="w3-isi w3-naik">' + h + '</main></div>' + W.bawah(fiturBaru() ? [{ t: 'Banyak nota', jenis: 'kedua', attr: 'data-n="baru:banyak"' }, { t: 'Ajukan 1 nota', attr: 'data-n="baru:satu"' }] : [{ t: 'Ajukan nota', attr: 'data-n="baru:satu"', gambar: 'notaBengkel' }]), dari);
  }
  /** rincian 1 ajuan (1 grup = 1 bukti nota). false = ajuannya sudah tidak ada di daftar */
  function gambarRinci(dari) {
    var G = kelompok(LIST || []).filter(function (g) { return g.some(function (y) { return y.id === RINCI; }); })[0]; if (!G) return false;
    var x = G[0], w = warnaNota(x), tot = jmlG(G), vid = G.reduce(function (s, y) { return s + (Array.isArray(y.video) ? y.video.length : Number(y.video) || 0); }, 0), T = [];
    var E = window.WHL_NOTA_EDIT && window.WHL_NOTA_EDIT.bagian ? window.WHL_NOTA_EDIT.bagian(G, x) : { status: '', tombol: '' }, st = returHtml(G, x, tot) + E.status;
    if (returAktif() && x.status === 'DIBAYAR' && x.kode && returSisa(G, tot) > 0) T.push({ t: 'Retur', jenis: 'kedua', attr: 'data-n="retur:' + esc(x.id) + '"' });
    if (E.tombol && window.WHL_NOTA_EDIT.bolehBatal && window.WHL_NOTA_EDIT.bolehBatal(G)) T.push({ t: 'Batalkan ajuan', jenis: 'kedua', attr: 'data-n="batal:' + esc(x.id) + '"' }); /* nota-batal-sendiri-26des */
    if (E.tombol) T.push({ t: E.tombol, attr: 'data-n="edit:' + esc(x.id) + '"' });
    if (buktiBoleh(x)) T.push({ t: 'Lihat bukti TF', jenis: 'kedua', attr: 'data-n="buktiTf:' + esc(x.id) + '"' }); /* nota-bukti-tf-mtb-19des */
    if (x.status === 'DITOLAK') T.push({ t: x.masukKe === LANGSUNG ? 'Ajukan lagi (kode baru)' : 'Perbaiki & ajukan ulang', attr: 'data-n="ulang:' + esc(x.id) + '"' });
    var wkt = [x.waktu ? 'Diajukan ' + esc(x.waktu) : '', x.status === 'DIBAYAR' ? 'Lunas' + (x.dibayarWaktu ? ' ' + esc(x.dibayarWaktu) : '') + (x.noRef ? ' · ref ' + esc(x.noRef) : '') : ''].filter(Boolean).join('<br>');
    lapis('rinci', '<div class="w3-gulir">' + kepala({ judul: 'Rincian nota', kecil: (tanpaAf() ? labelJenis(jenisDari(x)) + ' · ' : '') + namaMasuk(x.masukKe), isiHtml: '<div class="w3-siapa">' + W.foto(x.toko, { besar: 1 }) + '<b>' + esc(x.toko) + '</b><small>' + esc(G.map(function (y) { return y.id; }).join(', ')) + '</small></div>' })
      + '<main class="w3-isi w3-naik"><div class="w3-kotak w3-nominal" data-w3u><small>Total nota</small>' + W.rupiah(tot) + '<div class="ntTengah">' + W.lencana(w[1], WL[w[0]]) + '</div></div>'
      + (x.status === 'DITOLAK' ? W.pesan('salah', 'Ditolak admin', 'Alasan: ' + esc(x.alasan || '-')) : x.status === 'DIBATALKAN' ? W.pesan('salah', 'Dibatalkan', esc(x.alasan || 'Dibatalkan admin')) : '')
      + (berkode(x) ? '<div class="w3-kotak w3-nominal" data-w3u><small>Kode nota</small><b class="ntKodeB">' + esc(x.kode) + '</b>' + (kasNota(x) ? '<p class="ntKecil">Tulis kode ini di nota fisik. Kas WHL dibayar tunai dari petty cash, lunas otomatis.</p>' : x.status === 'MENUNGGU TRANSFER' ? '<p class="ntKecil">Tulis kode ini di nota fisik. Admin mentransfer lalu mengunggah bukti.</p>' : '') + '</div>' : '')
      + '<div class="w3-kotak" data-w3u>' + tahapNota(x) + (wkt ? '<p class="w3-ket">' + wkt + '</p>' : '') + '</div>'
      + (st ? '<div class="w3-kotak ntStatus" data-w3u>' + st + '</div>' : '')
      + '<div class="w3-kotak" data-w3u><b class="ntJ">' + (G.length > 1 ? G.length + ' unit, 1 bukti nota' : 'Unit dan pekerjaan') + '</b>' + G.map(function (y) { return '<div class="ntUnitR"><span class="tx"><b>' + esc([tampilLb(y.lambung) || '-', y.unit].filter(Boolean).join(' · ')) + '</b><small>' + esc(y.uraian || 'Tanpa uraian') + '</small></span>' + W.rupiah(y.total) + '</div>'; }).join('') + (vid ? '<p class="w3-ket">' + vid + ' video perbaikan terlampir</p>' : '') + '</div>'
      + '</main></div>' + (T.length ? W.bawah(T) : ''), dari);
    return true;
  }

  /* nota-bukti-tf-mtb-19des: tombol "Lihat bukti TF" di rincian nota MURATARA (status SELESAI / DIBAYAR / LUNAS / DI-ACC). Server DASHBOARD MTB
     pusatNotaBukti(token, idAjuan) (Dodi-1) -> {ok, ada, kode, statusBayar, tglBayar, dibayarWaktu, bukti:[{ke, nama, mime, dataUrl, pesan}], lebih, pesan}.
     Diambil saat tombol diketuk. Bukti TF bisa memuat nomor rekening: dataUrl TIDAK disimpan (HP / cache / log), hanya di lembar, dibuang saat ditutup. */
  var BTF = 0;
  function buktiServo(x) { return !tanpaAf() && !!x && x.masukKe === LANGSUNG && x.status === 'DIBAYAR' && API.Pusat.punya('pusatNotaBukti'); } /* nota-bukti-tf-servo-26des: SERVO hanya nota langsung yang sudah lunas, dan hanya kalau server sudah punya fungsinya */
  function buktiBoleh(x) { return buktiServo(x) || tanpaAf() && !!x && !kasNota(x) && (/^(SELESAI|DIBAYAR|LUNAS|DI-ACC)$/i.test(String(x.status || '')) || lunasMtb(x)); }
  function bukaBuktiTf(id) {
    var S = sesi(); if (LB) LB.tutup(); var g = ++BTF, isi = null;
    LB = W.lembar('<h3>Bukti transfer</h3><div class="ntBtf" aria-live="polite">' + W.memuat(1) + '</div><div class="w3-duaB"><button type="button" class="w3-kedua" data-lb="tutup">Tutup</button></div>',
      { tutup: function () { LB = null; BTF++; isi = null; } });
    var L = LB, kotakB = L.el.querySelector('.ntBtf');
    L.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-lb]') && LB === L) return L.tutup();
      var b = e.target.closest('[data-btf-pdf]'); if (!b || !isi) return; var it = isi[+b.getAttribute('data-btf-pdf')]; if (!it || !it.dataUrl) return;
      var m = String(it.dataUrl).match(/^data:([^;,]+)[^,]*,(.*)$/); if (!m || !window.WHL_BERKAS) return CTX.roti('Bukti PDF belum bisa dibuka di HP ini.');
      Promise.resolve(window.WHL_BERKAS.buka(String(it.nama || 'Bukti transfer.pdf').replace(/[\\/:*?"<>|]+/g, ' '), m[2], m[1])).catch(function () { CTX.roti('Bukti PDF gagal dibuka.'); });
    });
    var tampil = function (h) { if (g === BTF && LB === L && kotakB) kotakB.innerHTML = h; };
    if (!S || !S.tokenPusat) return tampil(W.pesan('salah', 'Sesi habis', 'Silakan masuk lagi pakai PIN.'));
    API.Pusat.panggil('pusatNotaBukti', [S.tokenPusat, id], 60000).then(function (r) {
      if (g !== BTF || LB !== L) return;
      if (r && r.login === false) return tampil(W.pesan('salah', 'Sesi habis', 'Silakan masuk lagi pakai PIN.'));
      if (!r || r.ok === false || r.error) return tampil(W.pesan('salah', 'Bukti belum bisa dibuka', esc((r && (r.pesan || r.error)) || 'Server belum menjawab.')));
      var info = [r.kode ? 'Kode ' + esc(r.kode) : '', r.tglBayar ? 'Dibayar ' + esc(r.tglBayar) : (r.dibayarWaktu ? 'Dibayar ' + esc(r.dibayarWaktu) : '')].filter(Boolean).join(' · ');
      var B = Array.isArray(r.bukti) ? r.bukti : [];
      if (!r.ada || !B.length) return tampil((info ? '<p class="ntKecil">' + info + '</p>' : '') + W.pesan('awas', r.judul || 'Belum ada bukti', esc(r.pesan || 'Admin belum melampirkan bukti transfer.')));
      isi = B;
      tampil((info ? '<p class="ntKecil">' + info + '</p>' : '') + B.map(function (it, i) {
        var nm = esc(it.nama || ('Bukti ' + (i + 1))), du = String(it.dataUrl || '');
        if (!du) return '<div class="ntBtfI"><b>' + nm + '</b><p class="ntKecil">' + esc(it.pesan || 'File bukti tidak bisa ditampilkan.') + '</p></div>';
        if (/^data:image\//.test(du)) return '<div class="ntBtfI"><b>' + nm + '</b><div class="ntBtfZ"><img alt="' + nm + '" src="' + esc(du) + '"></div></div>';
        if (/^data:application\/pdf/.test(du)) return '<div class="ntBtfI"><b>' + nm + '</b><button type="button" class="w3-kedua ntBtfP" data-btf-pdf="' + i + '">' + W.ikon('dokumen') + 'Buka PDF bukti</button></div>';
        return '<div class="ntBtfI"><b>' + nm + '</b><p class="ntKecil">Jenis file tidak bisa ditampilkan.</p></div>';
      }).join('') + (r.lebih ? '<p class="ntKecil">Ditampilkan 3 bukti terbaru.</p>' : '') + '<p class="ntKecil">Cubit 2 jari atau ketuk 2x untuk memperbesar.</p>');
      if (window.WHL_ZOOM && kotakB) [].forEach.call(kotakB.querySelectorAll('.ntBtfZ'), function (z, i) { window.WHL_ZOOM.pasang(z, 'btf' + g + '-' + i); });
    }, function (e) { tampil(W.pesan('salah', 'Bukti belum bisa dibuka', esc((e && e.message) || 'Periksa sinyal lalu coba lagi.'))); });
  }

  /* ---------- nota-retur-16nov: RETUR nota Lunas (spesifikasi Upgrade\nota-retur-16nov\app\SPESIFIKASI-APP.txt; server DASHBOARD pusatNotaRetur, ACC admin di Input DO V310).
     Tombol "↩ Retur" hanya kalau pusatPing memuat pusatNotaRetur; status retur (x.retur dari pusatNotaSaya) tetap ditampilkan. ---------- */
  function returAktif() { return API.Pusat.punya('pusatNotaRetur'); }
  function returDari(G) { var L = [], lihat = {}; G.forEach(function (y) { (Array.isArray(y.retur) ? y.retur : []).forEach(function (r) { var k = r.id || JSON.stringify(r); if (!lihat[k]) { lihat[k] = 1; L.push(r); } }); }); return L; }
  function returSisa(G, tot) { return Math.max(0, tot - returDari(G).filter(function (r) { return r.status === 'DIAJUKAN' || r.status === 'DITERIMA'; }).reduce(function (s, r) { return s + (Number(r.jumlah) || 0); }, 0)); }
  function returHtml(G, x, tot) {
    var L = returDari(G), terima = L.filter(function (r) { return r.status === 'DITERIMA'; }).reduce(function (s, r) { return s + (Number(r.jumlah) || 0); }, 0), h = '';
    if (L.length) h += L.map(function (r) {
      if (r.status === 'DITERIMA') return '<span class="w3-lenc hijau">Retur diterima ' + rp(r.jumlah) + (r.tglRetur ? ' · ' + esc(r.tglRetur) : '') + '</span>';
      if (r.status === 'DITOLAK') return '<span class="w3-lenc merah">Retur ditolak: ' + esc(r.alasanTolak || '-') + '</span>';
      return '<span class="w3-lenc">Retur diajukan ' + rp(r.jumlah) + '</span>';
    }).join('') + (terima ? '<div class="ntKecil">Nilai bersih <b>' + rp(tot - terima) + '</b></div>' : '');
    return h;
  }
  var RT = null, rtEl = null;
  function stRetur(s) { return s === 'DITERIMA' ? 'sudah diterima admin' : s === 'DITOLAK' ? 'ditolak admin' : 'menunggu ACC admin'; }
  function tutupRetur() { if (!rtEl) return false; var d = rtEl; rtEl = null; RT = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bukaRetur(id) {
    var x = (LIST || []).filter(function (y) { return y.id === id; })[0]; if (!x) return;
    var G = (LIST || []).filter(function (y) { return x.grup ? y.grup === x.grup : y.id === x.id; }), tot = G.reduce(function (s, y) { return s + Number(y.total || 0); }, 0), sisa = returSisa(G, tot);
    if (sisa <= 0) { CTX.roti('Nilai nota ini sudah habis diretur.'); return; }
    gayaNota(); tutupRetur();
    RT = { id: G[0].id, x: x, tot: tot, sisa: sisa, jumlah: sisa, alasan: '', foto: '', cid: 'r' + idAcak(), kirim: false, pesan: '', ragu: [], tahu: IDK.concat(returDari(G).map(function (r) { return r.id; })) };
    var aku0 = RT; raguAmbil(raguKunci('Retur_' + RT.id)).then(function (g) { /* bersih-bug-23des #5: kiriman sebelumnya belum pasti sampai */
      if (!g || RT !== aku0 || RT.kirim || RT.ragu.length) return;
      var masuk = returDari(G).filter(function (r) { return (g.tahu || []).indexOf(r.id) < 0 && g.kirim.some(function (k) { return k.j === Number(r.jumlah) && k.a === r.alasan; }); })[0];
      if (masuk) { raguTaruh(raguKunci('Retur_' + RT.id), null); RT.pesan = 'Kiriman sebelumnya sudah tercatat: ' + rp(masuk.jumlah) + ' (' + stRetur(masuk.status) + '). Yang diisi di sini jadi retur BARU.'; }
      else { var a = g.kirim[g.kirim.length - 1]; RT.cid = g.cid; RT.ragu = g.kirim; RT.tahu = g.tahu || []; RT.jumlah = a.j; RT.alasan = a.a; RT.pesan = 'Kiriman sebelumnya belum pasti sampai. Lampirkan fotonya lalu Kirim retur lagi (tidak akan tercatat dobel).'; }
      gambarRetur();
    });
    rtEl = document.createElement('div'); rtEl.className = 'lapis ksnLapis rtLapis notaLapis w3-layar'; document.body.appendChild(rtEl);
    requestAnimationFrame(function () { if (rtEl) rtEl.classList.add('tampil'); });
    rtEl.addEventListener('click', klikRetur); rtEl.addEventListener('change', ubahRetur);
    rtEl.addEventListener('focusout', function (ev) { var e = ev.target; if (!RT) return; if (e.id === 'rtJumlah') { RT.jumlah = angka(e.value); e.value = RT.jumlah ? rp(RT.jumlah) : ''; } if (e.id === 'rtAlasan') { RT.alasan = e.value.toUpperCase().replace(/\s+/g, ' ').trim(); e.value = RT.alasan; } });
    gambarRetur(); R.bunyi('sheet');
  }
  function gambarRetur() {
    if (!rtEl || !RT) return; var x = RT.x;
    var g = rtEl.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0;
    rtEl.innerHTML = '<div class="w3-gulir">' + W.kepala({ judul: 'Retur nota', kecil: x.kode || 'Nota bengkel', kembali: 'data-r="tutup" data-w3-kembali', label: 'Bisa diretur', angkaHtml: W.rupiah(RT.sisa), ketHtml: esc(x.toko || '-') + '<br>Nilai nota ' + rp(RT.tot), gambar: 'notaBengkel', ikon: 'dokumen' })
      + '<main class="w3-isi w3-naik"><div class="w3-kotak" data-w3u><label class="w3-label" for="rtJumlah">Jumlah retur (Rp) <i class="wajib">wajib</i></label><input class="w3-isian notaRp" id="rtJumlah" inputmode="numeric" value="' + (RT.jumlah ? rp(RT.jumlah) : '') + '">'
      + '<label class="w3-label" for="rtAlasan">Alasan retur <i class="wajib">wajib</i></label><textarea class="w3-isian rtAlasan" id="rtAlasan" rows="3" maxlength="300" placeholder="Mis. barang tidak sesuai, dikembalikan ke toko">' + esc(RT.alasan) + '</textarea></div>'
      + '<div class="w3-kotak" data-w3u><div class="w3-label">Foto bukti retur <i class="wajib">wajib</i></div>'
      + (RT.foto ? '<div class="ntFoto"><span><button type="button" class="lht" data-r="lihat" aria-label="Lihat foto"><img src="' + RT.foto + '" alt="Foto bukti retur"></button><button type="button" class="hps" data-r="hapusFoto" aria-label="Hapus foto">' + W.ikon('silang') + '</button></span></div>'
        : '<div class="ntFoto kosongF"><label class="ntAmbil notaKamera">' + W.ikon('foto') + 'Kamera<input type="file" accept="image/*" capture="environment" data-rtfoto="1" hidden></label><label class="ntAmbil notaGaleri">' + W.ikon('gambar') + 'Galeri<input type="file" accept="image/*" data-rtfoto="1" hidden></label></div>')
      + '</div><p class="w3-ket">Retur dicek dan di-ACC admin. Kalau diterima, nilai nota berkurang.</p></main></div>'
      + '<div class="w3-dasar ntDasar"><div class="ntPesan" id="rtPesan" role="alert">' + esc(RT.pesan) + '</div>' + (RT.kunci ? '<button type="button" class="w3-utama" data-r="tutup"><span>Tutup</span></button></div>' /* bersih-bug-23des #5 */ : '<button type="button" class="w3-utama" data-r="kirim"' + (RT.kirim ? ' disabled' : '') + '>' + (RT.kirim ? '<span class="putar"></span><span>Mengirim...</span>' : '<span>Kirim retur</span>') + '</button></div>');
    g = rtEl.querySelector('.w3-gulir'); g.scrollTop = y; W.paralaks(rtEl);
  }
  function bacaIsianRetur() { if (!rtEl || !RT) return; var j = document.getElementById('rtJumlah'), a = document.getElementById('rtAlasan'); if (j) RT.jumlah = angka(j.value); if (a) RT.alasan = a.value.toUpperCase().replace(/\s+/g, ' ').trim(); }
  function pesanRetur(t) { if (!RT) return; RT.pesan = t; var p = document.getElementById('rtPesan'); if (p) p.textContent = t; }
  /* foto bukti: sisi terpanjang 1600 px, JPEG 0.8, SESUDAH gambar onload; < 9000 karakter = foto kosong/putih (kasus K569) */
  function kompresRetur(file) {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, sk = Math.min(1, 1600 / Math.max(w || 1, h || 1)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(h * sk)); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        var d = c.toDataURL('image/jpeg', 0.8); URL.revokeObjectURL(url);
        if (!w || !h || d.length < 9000) gagal(new Error('Foto kosong/putih, ulangi')); else ok(d);
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('gambar tidak bisa dibaca')); };
      img.src = url;
    });
  }
  function ubahRetur(ev) {
    var e = ev.target; if (!RT || !e.getAttribute || !e.getAttribute('data-rtfoto') || !e.files || !e.files[0]) return;
    var f = e.files[0]; e.value = ''; bacaIsianRetur(); pesanRetur('Menyiapkan foto...');
    kompresRetur(f).then(function (d) { if (!RT) return; RT.foto = d; RT.pesan = ''; gambarRetur(); R.getar(); }, function (x) { pesanRetur(x.message); R.bunyi('gagal'); });
  }
  function kirimRetur() {
    bacaIsianRetur(); var j = RT.jumlah;
    if (!(j > 0)) { pesanRetur('Isi jumlah retur.'); R.bunyi('gagal'); return; }
    if (j > RT.sisa && !RT.ragu.length /* kirim ulang: server yang menentukan */) { pesanRetur('Jumlah retur maksimal ' + rp(RT.sisa) + '.'); R.bunyi('gagal'); return; }
    if (!RT.alasan) { pesanRetur('Isi alasan retur.'); R.bunyi('gagal'); return; }
    if (!RT.foto) { pesanRetur('Lampirkan foto bukti retur.'); R.bunyi('gagal'); return; }
    RT.kirim = true; RT.pesan = ''; gambarRetur(); var aku = RT;
    /* bersih-bug-23des #5: kode kiriman SELALU sama selama belum pasti (jadi tidak pernah 2 retur); kalau server bilang sudah ada, isinya dibandingkan dengan kiriman yang belum pasti tadi */
    var kc = raguKunci('Retur_' + aku.id), kini = { j: j, a: aku.alasan, f: sidik(aku.foto) }, lalu = aku.ragu, ingat = function (L) { aku.ragu = L; raguTaruh(kc, { cid: aku.cid, tahu: aku.tahu, kirim: L }); }; ingat(lalu.concat([kini]));
    API.Pusat.panggil('pusatNotaRetur', [sesi().tokenPusat, { id: RT.id, jumlah: j, alasan: RT.alasan, foto: RT.foto, cid: RT.cid }], 90000).then(function (h) {
      if (h && h.id) IDK.push(String(h.id)); if (h && (h.ok || h.beda || h.gugur)) ingat([]); else if (h && !/^Gagal/.test(String(h.pesan || ''))) ingat(lalu);
      if (RT !== aku) return; RT.kirim = false;
      if (h && h.gugur) { RT.cid = 'r' + idAcak(); gambarRetur(); pesanRetur(h.pesan); R.bunyi('gagal'); return; }
      var L2 = lalu.filter(function (k) { return (k.j !== j || k.a !== kini.a || k.f !== kini.f) && (!h || h.jumlah == null || (k.j === j && k.a === kini.a)); });
      if (h && (h.beda || (h.ok && h.dobel && L2.length))) {
        RT.kunci = true; RT.pesan = h.beda ? h.pesan : 'Kiriman pertama ternyata sudah tercatat' + (L2.every(function (k) { return k.j === L2[0].j; }) ? ' (' + rp(L2[0].j) + ')' : '') + '. Koreksi yang ini' + (L2[0].j !== j ? ' (' + rp(j) + ')' : '') + ' BELUM tercatat. Cek di Ajuan saya; kalau salah, minta admin menolak retur itu lalu ajukan lagi.';
        if (API.Pusat.lupakanSimpanan) API.Pusat.lupakanSimpanan(); gambarRetur(); R.bunyi('gagal'); R.getar('awas'); if (lapisEl) daftar(); return;
      }
      if (h && h.ok) { if (API.Pusat.lupakanSimpanan) API.Pusat.lupakanSimpanan(); tutupRetur(); R.bunyi('sukses'); R.getar('sukses'); CTX.roti('Retur terkirim, menunggu ACC admin'); if (lapisEl) daftar(); return; }
      gambarRetur(); pesanRetur(h && h.login === false ? 'Sesi habis, masuk lagi.' : ((h && h.pesan) || 'Retur ditolak server.')); R.bunyi('gagal');
    }, function () { if (RT !== aku) return; RT.kirim = false; gambarRetur(); pesanRetur('Koneksi putus. Ketuk Kirim retur lagi (tidak akan tercatat dobel).'); R.bunyi('gagal'); }); /* cid sama -> server tidak menyimpan dobel */
  }
  function klikRetur(ev) {
    var b = ev.target.closest('[data-r]'); if (!b || !RT) return; var n = b.getAttribute('data-r');
    if (n === 'tutup') { if (LB) { LB.tutup(); return; } tutupRetur(); } else if (n === 'lihat') { bacaIsianRetur(); lihatGambar(RT.foto, 'Foto bukti retur'); } else if (n === 'hapusFoto') { bacaIsianRetur(); RT.foto = ''; gambarRetur(); } else if (n === 'kirim' && !RT.kirim && !RT.kunci) kirimRetur();
  }

  /* ---------- kas-whl-petty-web-20des: Sisa Kas WHL + deposit (admin saja) ----------
     pusatKasWhlSaldo(token) dibaca siapa saja yang boleh input nota; tombol Deposit hanya kalau server bilang bisaDeposit.
     Foto deposit hanya di memori layar (tidak disimpan di HP / cache / log). */
  var KS = { data: null, muat: false, galat: '', t: 0 }, ksUrut = 0;
  function muatSaldoKas(paksa) {
    var S = sesi(); if (!tanpaAf() || !S || !S.tokenPusat) return;
    if (KS.muat || (!paksa && KS.data && Date.now() - KS.t < 60000)) return;
    KS.muat = true; KS.galat = ''; var u = ++ksUrut, ak = akun(); segarKas();
    API.Pusat.panggil('pusatKasWhlSaldo', [S.tokenPusat], 30000).then(function (r) {
      if (u !== ksUrut || ak !== akun()) return; KS.muat = false;
      if (r && r.ok) { KS.data = r; KS.t = Date.now(); } else KS.galat = (r && r.login === false) ? 'Sesi habis, masuk lagi.' : ((r && (r.pesan || r.error)) || 'Sisa kas belum bisa dibaca.');
      segarKas();
    }, function (e) { if (u !== ksUrut) return; KS.muat = false; KS.galat = (e && e.message) || 'Sisa kas belum bisa dibaca.'; segarKas(); });
  }
  function segarKas() {
    if (lapisEl) [].forEach.call(lapisEl.querySelectorAll('[data-kassaldo]'), function (el) { el.outerHTML = kartuKas(el.getAttribute('data-kassaldo') === '1'); });
    if (dpEl && DP && !DP.kirim) { var fk = document.activeElement && document.activeElement.id; bacaDeposit(); cekRaguDeposit(); gambarDeposit(); fk = /^dp(Nom|Ket)$/.test(fk || '') && document.getElementById(fk); if (fk) fk.focus(); } /* bersih-bug-23des #5: yang sedang diketik tidak hilang */
  }
  function rpKas(n) { n = Number(n || 0); return (n < 0 ? '- ' : '') + rp(Math.abs(n)); }
  function tglId(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(t || ''); }
  function kartuKas(tombol) {
    if (!tanpaAf()) return '';
    if (!KS.data && !KS.muat && !KS.galat) setTimeout(function () { muatSaldoKas(); }, 0);
    var D = KS.data, h = '<div class="w3-kotak ntKas" data-w3u data-kassaldo="' + (tombol ? 1 : 0) + '"><b class="ntJ">Sisa Kas WHL</b>';
    if (!D) return h + (KS.galat ? '<p class="ntKecil">' + esc(KS.galat) + '</p><div class="ntKasT"><button type="button" class="w3-kecilT" data-n="kasSegar">Coba lagi</button></div>' : W.memuat(1)) + '</div>';
    var hr = D.hari || {}, bl = D.bulan || {}, sal = Number(D.saldo || 0);
    h += '<div class="ntKasA"><b class="' + (sal < 0 ? 'min' : '') + '">' + rpKas(sal) + '</b><span class="ntKecil">per ' + esc(tglId(D.perTanggal || D.hariIni)) + (KS.muat ? ' · memperbarui…' : '') + '</span></div>'
      + (sal < 0 ? '<p class="ntKecil" style="color:#d93636">Kas minus: minta admin menambah deposit.</p>' : '')
      + '<div class="ntKasR"><span>Deposit hari ini<b>' + rpKas(hr.deposit) + '</b></span><span>Nota kas hari ini<b>' + rpKas(hr.kas) + '</b></span><span>Kasbon hari ini<b>' + rpKas(hr.kasbon) + '</b></span></div>'
      + '<div class="ntKasR"><span>Deposit bulan ini<b>' + rpKas(bl.deposit) + '</b></span><span>Nota kas bulan ini<b>' + rpKas(bl.kas) + '</b></span><span>Kasbon bulan ini<b>' + rpKas(bl.kasbon) + '</b></span></div>';
    if (tombol) h += '<div class="ntKasT"><button type="button" class="w3-kecilT" data-n="kasSegar">' + W.ikon('segar') + 'Segarkan</button>' + (D.bisaDeposit ? '<button type="button" class="w3-kecilT" data-n="kasDeposit">' + W.ikon('tambah') + 'Deposit kas</button>' : '') + '</div>';
    return h + '</div>';
  }
  var DP = null, dpEl = null;
  function dpBaru() { var D = KS.data || {}; return { tanggal: D.perTanggal && D.perTanggal <= hariIni() ? D.perTanggal : hariIni(), nominal: 0, ket: '', foto: '', cid: 'd' + idAcak(), kirim: false, pesan: '', yakin: '', batal: '', ragu: [], tahu: [] }; }
  /** bersih-bug-23des #5: kiriman yang tadi belum pasti ternyata ada di Riwayat deposit -> jangan sampai koreksinya jadi deposit kedua */
  function cekRaguDeposit() {
    if (!DP || DP.kirim || !DP.ragu.length) return; var L = (KS.data && Array.isArray(KS.data.deposit)) ? KS.data.deposit : [];
    var x = L.filter(function (d) { return DP.tahu.indexOf(String(d.id)) < 0 && DP.ragu.some(function (k) { return k.j === Number(d.nominal) && k.t === d.tanggal && k.a === d.ket; }); })[0]; if (!x) return;
    raguTaruh(raguKunci('Kas'), null);
    if (String(x.status || '').toUpperCase() === 'BATAL') { DP.ragu = []; DP.cid = 'd' + idAcak(); DP.pesan = 'Kiriman tadi sudah dibatalkan. Isi yang benar lalu Simpan deposit.'; return; }
    DP = dpBaru(); DP.pesan = 'Kiriman tadi sudah tercatat: ' + rp(x.nominal) + ' tanggal ' + tglId(x.tanggal) + '. Kalau salah, ketuk Batalkan di Riwayat deposit lalu isi ulang.';
  }
  function tutupDeposit() { if (!dpEl) return false; var d = dpEl; dpEl = null; DP = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bukaDeposit() {
    if (!KS.data || !KS.data.bisaDeposit) { CTX.roti('Deposit Kas WHL khusus admin.'); return; }
    gayaNota(); tutupDeposit(); DP = dpBaru();
    dpEl = document.createElement('div'); dpEl.className = 'lapis ksnLapis dpLapis notaLapis w3-layar'; document.body.appendChild(dpEl);
    requestAnimationFrame(function () { if (dpEl) dpEl.classList.add('tampil'); });
    dpEl.addEventListener('click', klikDeposit); dpEl.addEventListener('change', ubahDeposit);
    dpEl.addEventListener('focusout', function (ev) { var e = ev.target; if (!DP) return; if (e.id === 'dpNom') { DP.nominal = angka(e.value); e.value = DP.nominal ? rp(DP.nominal) : ''; } if (e.id === 'dpKet') { DP.ket = e.value.toUpperCase().replace(/\s+/g, ' ').trim(); e.value = DP.ket; } });
    var aku0 = DP; raguAmbil(raguKunci('Kas')).then(function (g) { /* bersih-bug-23des #5 */
      if (!g || DP !== aku0 || DP.kirim || DP.ragu.length) return; var a = g.kirim[g.kirim.length - 1];
      DP.cid = g.cid; DP.ragu = g.kirim; DP.tahu = g.tahu || []; DP.nominal = a.j; DP.tanggal = a.t; DP.ket = a.a; DP.pesan = 'Kiriman sebelumnya belum pasti sampai. Cek isinya lalu Simpan deposit lagi (tidak akan tercatat dobel).'; cekRaguDeposit(); gambarDeposit();
    });
    gambarDeposit(); R.bunyi('sheet'); muatSaldoKas(true);
  }
  /* kasjasa-mtb-21des: dibuka dari Kas Jasa (tombol Tambah deposit) -> layar deposit yang sama, saldo dibaca dulu */
  function bukaDepositLuar(ctx) {
    CTX = ctx || CTX; var S = sesi(); if (!S || !S.tokenPusat) { CTX.roti('Sesi habis, masuk lagi.'); return; }
    if (KS.data && Date.now() - KS.t < 60000) { bukaDeposit(); return; }
    CTX.roti('Membuka deposit Kas WHL…');
    API.Pusat.panggil('pusatKasWhlSaldo', [S.tokenPusat], 30000).then(function (r) { if (r && r.ok) { KS.data = r; KS.t = Date.now(); bukaDeposit(); } else CTX.roti((r && (r.pesan || r.error)) || 'Sisa kas belum bisa dibaca.'); }, function (e) { CTX.roti((e && e.message) || 'Sisa kas belum bisa dibaca.'); });
  }
  function batasTgl() { var D = KS.data || {}, hi = hariIni(), mx = D.tglAkhir && D.tglAkhir < hi ? D.tglAkhir : hi; return { min: D.tglAwal || '', max: mx }; }
  function gambarDeposit() {
    if (!dpEl || !DP) return; var D = KS.data || {}, L = Array.isArray(D.deposit) ? D.deposit : [], bt = batasTgl();
    var g = dpEl.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0;
    dpEl.innerHTML = '<div class="w3-gulir">' + W.kepala({ judul: 'Deposit Kas WHL', kecil: namaSite(), kembali: 'data-d="tutup" data-w3-kembali', label: 'Sisa Kas WHL', angkaHtml: KS.data ? W.rupiah(Number(D.saldo || 0)) : '<b>-</b>', ketHtml: KS.data ? 'per ' + esc(tglId(D.perTanggal || D.hariIni)) + (D.tglAwal ? '<br>Periode ' + esc(tglId(D.tglAwal)) + ' s/d ' + esc(tglId(D.tglAkhir || D.hariIni)) : '') : 'Membaca saldo…', gambar: 'notaBengkel', ikon: 'dokumen' })
      + '<main class="w3-isi w3-naik">' + kartuKas(false)
      + '<div class="w3-kotak" data-w3u><b class="ntJ">Tambah deposit</b>'
      + '<label class="w3-label" for="dpTgl">Tanggal <i class="wajib">wajib</i></label><input class="w3-isian" type="date" id="dpTgl" value="' + esc(DP.tanggal) + '"' + (bt.min ? ' min="' + esc(bt.min) + '"' : '') + ' max="' + esc(bt.max) + '">'
      + '<label class="w3-label" for="dpNom">Nominal (Rp) <i class="wajib">wajib</i></label><input class="w3-isian notaRp" id="dpNom" inputmode="numeric" placeholder="Rp 0" value="' + (DP.nominal ? rp(DP.nominal) : '') + '">'
      + '<label class="w3-label" for="dpKet">Keterangan <i class="wajib">wajib</i></label><textarea class="w3-isian bnrTA kapital" id="dpKet" rows="2" maxlength="200" placeholder="Mis. setor kas dari kantor">' + esc(DP.ket) + '</textarea>'
      + '<div class="w3-label">Foto bukti <span class="ntKecil">(opsional)</span></div>'
      + (DP.foto ? '<div class="ntFoto"><span><button type="button" class="lht" data-d="lihat" aria-label="Lihat foto"><img src="' + DP.foto + '" alt="Foto bukti deposit"></button><button type="button" class="hps" data-d="hapusFoto" aria-label="Hapus foto">' + W.ikon('silang') + '</button></span></div>'
        : '<div class="ntFoto kosongF"><label class="ntAmbil notaKamera">' + W.ikon('foto') + 'Kamera<input type="file" accept="image/*" capture="environment" data-dpfoto="1" hidden></label><label class="ntAmbil notaGaleri">' + W.ikon('gambar') + 'Galeri<input type="file" accept="image/*" data-dpfoto="1" hidden></label></div>')
      + '</div>'
      + '<div class="w3-kotak" data-w3u><b class="ntJ">Riwayat deposit' + (L.length ? ' <em class="ntKecil">' + L.length + '</em>' : '') + '</b>'
      + (L.length ? L.map(function (x) {
        var bat = String(x.status || '').toUpperCase() === 'BATAL', id = String(x.id || '');
        return '<div class="ntDpI' + (bat ? ' batal' : '') + '"><div class="tx"><b>' + esc(rp(x.nominal)) + ' · ' + esc(tglId(x.tanggal)) + '</b><small>' + esc(x.ket || '-') + '</small><small>' + esc([x.oleh, x.waktu].filter(Boolean).join(' · ')) + (x.adaFoto ? ' · ada foto' : '') + '</small></div><div class="kn">'
          + (bat ? W.lencana('Batal', 'abu') : W.lencana('Aktif', 'hijau'))
          + (!bat && x.bisaBatal ? '<button type="button" class="w3-kecilT" data-d="batal:' + esc(id) + '"' + (DP.batal ? ' disabled' : '') + '>' + (DP.batal === id ? 'Membatalkan…' : DP.yakin === id ? 'Yakin batal? Ketuk lagi' : 'Batalkan') + '</button>' : '') + '</div></div>';
      }).join('') : '<p class="ntKecil">' + (KS.data ? 'Belum ada deposit di periode ini.' : 'Memuat…') + '</p>') + '</div>'
      + '<p class="w3-ket">Sisa Kas WHL = saldo awal + deposit - nota Kas WHL - kasbon. Deposit yang salah bisa dibatalkan (ketuk 2x).</p></main></div>'
      + '<div class="w3-dasar ntDasar"><div class="ntPesan" id="dpPesan" role="alert">' + esc(DP.pesan) + '</div><button type="button" class="w3-utama" data-d="kirim"' + (DP.kirim ? ' disabled' : '') + '>' + (DP.kirim ? '<span class="putar"></span><span>Menyimpan...</span>' : '<span>Simpan deposit</span>') + '</button></div>';
    g = dpEl.querySelector('.w3-gulir'); if (g) g.scrollTop = y; W.paralaks(dpEl);
  }
  function bacaDeposit() { if (!dpEl || !DP) return; var t = document.getElementById('dpTgl'), n = document.getElementById('dpNom'), k = document.getElementById('dpKet'); if (t) DP.tanggal = t.value; if (n) DP.nominal = angka(n.value); if (k) DP.ket = k.value.toUpperCase().replace(/\s+/g, ' ').trim(); }
  function pesanDeposit(t) { if (!DP) return; DP.pesan = t; var p = document.getElementById('dpPesan'); if (p) p.textContent = t; }
  function ubahDeposit(ev) {
    var e = ev.target; if (!DP || !e.getAttribute) return;
    if (e.id === 'dpTgl') { DP.tanggal = e.value; return; }
    if (!e.getAttribute('data-dpfoto') || !e.files || !e.files[0]) return;
    var f = e.files[0]; e.value = ''; bacaDeposit();
    if (f.type && !/^image\//i.test(f.type)) { pesanDeposit('Pilih file foto (JPG / PNG).'); return; } /* dikirim selalu sebagai JPG */
    pesanDeposit('Menyiapkan foto...');
    kompresRetur(f).then(function (d) { if (!DP) return; DP.foto = d; DP.pesan = ''; gambarDeposit(); R.getar(); }, function (x) { pesanDeposit(x.message); R.bunyi('gagal'); });
  }
  function kirimDeposit() {
    bacaDeposit(); var bt = batasTgl(), t = String(DP.tanggal || '');
    var salah = !/^\d{4}-\d{2}-\d{2}$/.test(t) ? 'Isi tanggal deposit.' : t > hariIni() ? 'Tanggal deposit tidak boleh lewat hari ini.' : (bt.min && t < bt.min) ? 'Tanggal di luar periode (mulai ' + tglId(bt.min) + ').' : t > bt.max ? 'Tanggal di luar periode (sampai ' + tglId(bt.max) + ').'
      : !(DP.nominal > 0) ? 'Isi nominal deposit.' : DP.ket.length < 3 ? 'Isi keterangan (minimal 3 huruf).' : '';
    if (salah) { pesanDeposit(salah); R.bunyi('gagal'); R.getar('awas'); return; }
    var S = sesi(); if (!S || !S.tokenPusat) { pesanDeposit('Sesi habis, masuk lagi.'); return; }
    var aku = DP, isi = { tanggal: t, nominal: DP.nominal, ket: DP.ket, cid: DP.cid }; if (DP.foto) isi.foto = DP.foto;
    DP.kirim = true; DP.pesan = ''; gambarDeposit();
    var kc = raguKunci('Kas'), kini = { j: isi.nominal, t: t, a: isi.ket, f: sidik(aku.foto) }, lalu = aku.ragu, ingat = function (L) { aku.ragu = L; raguTaruh(kc, { cid: aku.cid, tahu: aku.tahu, kirim: L }); }; /* bersih-bug-23des #5 */
    if (!lalu.length) aku.tahu = IDK.concat((KS.data && Array.isArray(KS.data.deposit) ? KS.data.deposit : []).map(function (x) { return String(x.id); })); ingat(lalu.concat([kini]));
    API.Pusat.panggil('pusatKasWhlDeposit', [S.tokenPusat, isi], 90000).then(function (h) {
      if (h && h.id) IDK.push(String(h.id)); if (h && (h.ok || h.beda || h.gugur)) ingat([]); else if (h && !/^Gagal/.test(String(h.pesan || ''))) ingat(lalu);
      if (DP !== aku) return; DP.kirim = false;
      if (h && h.gugur) { DP.cid = 'd' + idAcak(); gambarDeposit(); pesanDeposit(h.pesan); R.bunyi('gagal'); return; }
      var L2 = lalu.filter(function (k) { var isiSama = k.j === kini.j && k.t === kini.t && k.a === kini.a; return !(isiSama && k.f === kini.f) && (!h || h.nominal == null || isiSama); });
      if (h && (h.beda || (h.ok && h.dobel && L2.length))) {
        DP = dpBaru(); DP.pesan = h.beda ? h.pesan : 'Kiriman pertama ternyata sudah tercatat' + (L2.every(function (k) { return k.j === L2[0].j; }) ? ' (' + rp(L2[0].j) + ', ' + tglId(L2[0].t) + ')' : '') + '. Koreksi yang ini (' + rp(kini.j) + ') BELUM tercatat. Kalau salah, ketuk Batalkan di Riwayat deposit lalu isi ulang.';
        gambarDeposit(); R.bunyi('gagal'); R.getar('awas'); muatSaldoKas(true); return;
      }
      if (h && h.ok) {
        if (KS.data && h.saldo != null) { KS.data.saldo = Number(h.saldo); if (h.perTanggal) KS.data.perTanggal = h.perTanggal; }
        DP = dpBaru(); R.bunyi('sukses'); R.getar('sukses'); CTX.roti(h.pesan || (h.dobel ? 'Deposit ini sudah tercatat.' : 'Deposit tersimpan.')); gambarDeposit(); muatSaldoKas(true); return;
      }
      gambarDeposit(); pesanDeposit(h && h.login === false ? 'Sesi habis, masuk lagi.' : ((h && h.pesan) || 'Deposit ditolak server.')); R.bunyi('gagal');
    }, function () { if (DP !== aku) return; DP.kirim = false; gambarDeposit(); pesanDeposit('Koneksi putus. Ketuk Simpan deposit lagi (tidak akan tercatat dobel).'); R.bunyi('gagal'); muatSaldoKas(true); /* bersih-bug-23des #5: kalau ternyata sudah tercatat langsung ketahuan */ }); /* cid sama -> server tidak menyimpan dobel */
  }
  function batalDeposit(id) {
    if (!DP || DP.batal) return;
    if (DP.yakin !== id) { bacaDeposit(); DP.yakin = id; gambarDeposit(); return; } /* klik dua kali, tanpa confirm() */
    var S = sesi(); if (!S || !S.tokenPusat) { pesanDeposit('Sesi habis, masuk lagi.'); return; }
    bacaDeposit(); DP.yakin = ''; DP.batal = id; gambarDeposit(); var aku = DP;
    API.Pusat.panggil('pusatKasWhlBatal', [S.tokenPusat, id], 60000).then(function (h) {
      if (DP !== aku) return; DP.batal = '';
      if (h && h.ok) { if (KS.data && h.saldo != null) KS.data.saldo = Number(h.saldo); CTX.roti(h.pesan || 'Deposit dibatalkan.'); R.getar(); gambarDeposit(); muatSaldoKas(true); return; }
      gambarDeposit(); pesanDeposit(h && h.login === false ? 'Sesi habis, masuk lagi.' : ((h && h.pesan) || 'Batal ditolak server.')); R.bunyi('gagal');
    }, function () { if (DP !== aku) return; DP.batal = ''; gambarDeposit(); pesanDeposit('Koneksi putus, coba batalkan lagi.'); R.bunyi('gagal'); });
  }
  function klikDeposit(ev) {
    var b = ev.target.closest('[data-d]'); if (!b || !DP) { if (DP && DP.yakin && !ev.target.closest('[data-d]')) { DP.yakin = ''; gambarDeposit(); } return; } var n = b.getAttribute('data-d');
    if (n === 'tutup') { if (LB) { LB.tutup(); return; } tutupDeposit(); if (lapisEl && LAYAR === 'daftar') gambarDaftar(AKHIR.A, AKHIR.galat); }
    else if (n === 'lihat') { bacaDeposit(); lihatGambar(DP.foto, 'Foto bukti deposit'); }
    else if (n === 'hapusFoto') { bacaDeposit(); DP.foto = ''; gambarDeposit(); }
    else if (n === 'kirim' && !DP.kirim) kirimDeposit();
    else if (n.indexOf('batal:') === 0) batalDeposit(n.slice(6));
  }

  /** ajuan dengan grup sama (1 bukti nota beberapa unit) dijadikan 1 kartu; urutan dipertahankan */
  function kelompok(L) { var out = [], idx = {}; L.forEach(function (x) { var k = x.grup ? 'g:' + x.grup : 'i:' + x.id; if (idx[k] == null) { idx[k] = out.length; out.push([]); } out[idx[k]].push(x); }); return out; }

  /* ---------- form ---------- */
  function unitKosong() { return { lambung: '', uraian: '', total: 0 }; }
  function barisKosong() { return { tglNota: hariIni(), lambung: '', unit: '', uraian: '', total: 0, foto: [], wa: [], video: [], unitManual: false }; }
  /* nota-banyak-bukti-18nov: tiap nota di mode Banyak punya "Bukti pengerjaan / barang" sendiri (wajib), hanya kalau server sudah mendukung (pusatNotaOpsi.buktiPerNota) */
  function buktiNota() { return !!(OPSI && OPSI.buktiPerNota); }
  function formBaru(isi, keMode) {
    tab = 'baru'; RINCI = null; if (keMode) mode = keMode;
    REK_LAMA = null; F = Object.assign({ masukKe: adaLangsung() ? LANGSUNG : BENGKEL, kategori: '', kerja: [], unitR: [unitKosong()], rekBank: '', rekBankLain: '', rekNo: '', rekNama: '', jenisNota: 'JASA', tglNota: hariIni(), lambung: '', unit: '', toko: '', rekening: '', hariBayar: '', uraian: '', total: 0, keperluan: '', foto: [], wa: [], ba: [], video: [], baris: [barisKosong()] }, isi || {});
    if (F.masukKe === LANGSUNG && !adaLangsung()) F.masukKe = BENGKEL;
    if (F.masukKe === BENGKEL && tanpaAf()) F.masukKe = LANGSUNG; /* nota-bayung-tanpa-afiliasi-12des */
    if (!Array.isArray(F.unitR) || !F.unitR.length) F.unitR = [unitKosong()];
    gambarForm();
  }
  function opsiP(nama, nilai, label, ket, ikon) { return { t: label, k: ket, ikon: ikon, on: F[nama] === nilai, attr: 'data-n="set:' + nama + ':' + nilai + '"' }; }
  function kotak(judul, isi, kelas) { return '<div class="w3-kotak notaForm' + (kelas || '') + '">' + (judul ? '<b class="ntJ">' + judul + '</b>' : '') + isi + '</div>'; }
  function lihatGambar(src, judul) {
    if (!src) return; if (LB) LB.tutup();
    LB = W.lembar('<h3>' + esc(judul) + '</h3><div class="ntLihat"><img src="' + esc(src) + '" alt="' + esc(judul) + '"></div><div class="w3-duaB"><button type="button" class="w3-kedua" data-lb="tutup">Tutup</button></div>', { tutup: function () { LB = null; } });
    LB.el.addEventListener('click', function (e) { if (e.target.closest('[data-lb]') && LB) LB.tutup(); });
  }
  /* lampiran foto: tempat = 'foto' | 'wa' | 'ba' | 'b3:foto' (baris 3) */
  function ambilTempat(t) { if (t.indexOf('b') === 0 && t.indexOf(':') > 0) { var p = t.split(':'); return F.baris[+p[0].slice(1)][p[1]]; } return F[t]; }
  function taruhTempat(t, v) { if (t === 'kerja') { F.kerja = v; return; } if (t.indexOf('b') === 0 && t.indexOf(':') > 0) { var p = t.split(':'); F.baris[+p[0].slice(1)][p[1]] = v; } else F[t] = v; }
  function lampiran(tempat, judul, wajib) {
    var L = ambilTempat(tempat) || [], maks = (OPSI && OPSI.maksFoto) || 3;
    return '<div class="w3-label">' + judul + (wajib ? ' <i class="wajib">wajib</i>' : '') + ' <span class="ntKecil">(' + L.length + '/' + maks + ')</span></div><div class="ntFoto' + (L.length ? '' : ' kosongF') + '">'
      + L.map(function (d, i) { return '<span><button type="button" class="lht" data-n="lihatFoto:' + tempat + ':' + i + '" aria-label="Lihat foto"><img src="' + d + '" alt=""></button><button type="button" class="hps" data-n="hapusFoto:' + tempat + ':' + i + '" aria-label="Hapus foto">' + W.ikon('silang') + '</button></span>'; }).join('')
      + (L.length < maks ? '<label class="ntAmbil notaKamera">' + W.ikon('foto') + 'Kamera<input type="file" accept="image/*" capture="environment" data-foto="' + tempat + '" hidden></label>'
        + '<label class="ntAmbil notaGaleri">' + W.ikon('gambar') + 'Galeri<input type="file" accept="image/*" multiple data-foto="' + tempat + '" hidden></label>' : '') + '</div>';
  }
  function bagianVideo(tempat) {
    var L = ambilTempat(tempat) || [];
    return '<div class="w3-label">Video perbaikan <span class="ntKecil">(' + L.length + '/' + MAKS_VIDEO_NOTA + ', maks 50 MB / ±2 menit)</span></div><div class="ntVid">'
      + L.map(function (v, i) { return '<div class="ntVidK"><video src="' + (VURL[v.vid] || '') + '" muted playsinline preload="metadata"></video><div class="tx"><b>' + esc(v.nama) + '</b><small>' + mb(v.ukuran) + (v.dur ? ' · ' + Math.round(v.dur) + ' dtk' : '') + '</small><span class="notaProg" data-prog="' + v.vid + '"><i></i><em>belum diunggah</em></span></div><button type="button" class="w3-kecilT" data-n="hapusVideo:' + tempat + ':' + i + '" aria-label="Hapus video">Hapus</button></div>'; }).join('')
      + (L.length < MAKS_VIDEO_NOTA ? '<div class="ntVidT"><label class="ntAmbil lebar">' + W.ikon('foto') + 'Rekam<input type="file" accept="video/*" capture="environment" data-video="' + tempat + '" hidden></label><label class="ntAmbil lebar">' + W.ikon('gambar') + 'Galeri<input type="file" accept="video/*" data-video="' + tempat + '" hidden></label></div>' : '')
      + '</div>';
  }
  function jenisMasuk() {
    return W.pilihan([].concat(adaLangsung() ? [opsiP('masukKe', LANGSUNG, 'Langsung', 'Bengkel luar, kode nota langsung jadi', 'input')] : [], tanpaAf() ? [] : [opsiP('masukKe', BENGKEL, 'Bengkel terafiliasi', 'Dibayar hari Selasa / Jumat', 'gudang')], [opsiP('masukKe', AJU, 'Pengajuan > 3 jt', 'Wajib keperluan, BA, dan foto nota', 'dokumen')]), 1);
  }
  function jenisNota() { var m = tanpaAf(); return '<div class="w3-label">Jenis nota</div>' + W.pilihan([opsiP('jenisNota', 'JASA', labelJenis('JASA'), m ? 'Ada lambung unit CPS' : undefined), opsiP('jenisNota', 'KAS', labelJenis('KAS'), m ? 'Tanpa lambung: LV, mess, akomodasi' : undefined)], 2); }
  function catatanKas() { return '<div class="ntKecil" style="margin:4px 0 10px">Nota Kas WHL tanpa lambung (LV, mess, akomodasi). Kalau untuk unit, pilih Jasa CPS.</div>'; }
  function bersama(b) {
    return jenisNota()
      + (b ? tokoHtml('Bengkel <i class="wajib">wajib</i>', 'af', '')
        + rekeningHtml('Rekening <span class="ntKecil">(opsional)</span>')
        + '<div class="w3-label">Hari bayar <i class="wajib">wajib</i></div>' + W.pilihan([opsiP('hariBayar', 'SELASA', 'Selasa'), opsiP('hariBayar', 'JUMAT', 'Jumat')], 2)
        : tokoHtml('Vendor <i class="wajib">wajib</i>', 'semua', 'Ketik nama vendor / toko baru')
        + (kasMtb() ? '' : rekeningHtml(labelRek('opsional'))) /* nota-pengajuan-rekening-17des; kas-whl-petty-web-20des: Kas WHL tanpa rekening */
        + '<label class="w3-label" for="ntKep">Keperluan / alasan <i class="wajib">wajib</i></label><textarea class="w3-isian bnrTA" id="ntKep" data-f="keperluan" rows="3" placeholder="Kenapa perlu pengajuan ini">' + esc(F.keperluan) + '</textarea>');
  }
  /** layar form: kepala dengan jumlah berjalan; tombol kirim + pesan salah menempel di bawah (selalu terlihat) */
  function layarForm(judul, total, ket, isi, tombol) {
    lapis('baru', '<div class="w3-gulir">' + kepala({ judul: judul, label: 'Total', angkaHtml: '<b id="ntSub">' + rp(total) + '</b>', ketHtml: ket, gambar: 'notaBengkel', ikon: 'dokumen' }) + '<main class="w3-isi w3-naik">' + (kasMtb() ? kartuKas(true) : '') /* kas-whl-petty-web-20des (Reza: saldo "diatasnya itu biar kliatan") */ + isi + '</main></div>'
      + '<div class="w3-dasar ntDasar"><div class="ntPesan" id="ntPesan" role="alert"></div><button type="button" class="w3-utama" data-n="kirim"' + (mengirim ? ' disabled' : '') + '>' + (mengirim ? '<span class="putar"></span><span>Mengirim...</span>' : '<span>' + tombol + '</span>') + '</button></div>');
  }
  function lbUnit(idL, idU, fL, fU, vL, vU) {
    if (kasMtb()) return catatanKas();
    return '<div class="ntLU"><div>' + lambungHtml(fL, idL, vL, 'Lambung') + '</div><div><label class="w3-label" for="' + idU + '">Unit</label><input class="w3-isian kapital" id="' + idU + '" data-f="' + fU + '" placeholder="otomatis" value="' + esc(vU) + '"></div></div>';
  }

  function formLangsung(dl) {
    var lab = (OPSI && OPSI.labelMasuk && OPSI.labelMasuk[LANGSUNG]) || 'Pengajuan langsung (bayar langsung / bengkel luar)', sub = F.unitR.reduce(function (s, u) { return s + Number(u.total || 0); }, 0), mx = maksUnit(), kas = F.jenisNota === 'KAS';
    layarForm('Ajukan nota', sub, F.unitR.length + ' unit · 1 bukti nota', jenisMasuk()
      + kotak('Nota dari mana', '<div class="ntKecil">' + esc(lab) + (kasMtb() ? '. Kas WHL dibayar tunai dari petty cash: kode nota dibuat server, lunas otomatis tanpa transfer.' : '. Kode nota langsung dibuat server saat dikirim; admin tinggal transfer + unggah bukti.') + '</div>' + jenisNota()
      + '<label class="w3-label" for="ntTgl">Tanggal nota</label><input class="w3-isian" type="date" id="ntTgl" data-f="tglNota" value="' + esc(F.tglNota) + '">'
      + tokoHtml('Bengkel / toko <i class="wajib">wajib</i>', 'langsung', 'Ketik nama bengkel / toko baru')
      + (kasMtb() ? '' : rekeningHtml(labelRek('opsional, untuk admin transfer')))
      + kategoriHtml()) + dl
      + F.unitR.map(function (u, i) {
        return kotak('', '<div class="ntJB"><b class="ntJ">' + (kasMtb() ? 'Rincian' : 'Unit ' + (i + 1)) + '</b>' + (F.unitR.length > 1 ? '<button type="button" class="w3-kecilT" data-n="hapusUnit:' + i + '">Hapus</button>' : '') + '</div>'
          + (kasMtb() ? catatanKas() : lambungHtml('u' + i + ':lambung', 'ntUL' + i, u.lambung, (jasaMtb() ? 'Lambung unit CPS' : 'Lambung') + (kas ? ' <span class="ntKecil">(boleh kosong untuk nota kas)</span>' : ' <i class="wajib">wajib</i>')))
          + '<label class="w3-label" for="ntUU' + i + '">Uraian <i class="wajib">wajib</i></label><textarea class="w3-isian bnrTA kapital" id="ntUU' + i + '" data-f="u' + i + ':uraian" rows="2" placeholder="Pekerjaan, pisah koma. Mis. tambal ban dalam, bongkar pasang">' + esc(u.uraian) + '</textarea>'
          + '<label class="w3-label" for="ntUT' + i + '">Total <i class="wajib">wajib</i></label><input class="w3-isian notaRp" id="ntUT' + i + '" data-f="u' + i + ':total" inputmode="numeric" placeholder="Rp 0" value="' + (u.total ? rp(u.total) : '') + '">', ' notaUnitK');
      }).join('')
      + (F.unitR.length < mx && !kasMtb() ? '<button type="button" class="ntTambahB" data-n="tambahUnit">' + W.ikon('tambah') + 'Unit lain di nota yang sama</button>' : '')
      + kotak('Bukti', lampiran('foto', 'Foto nota', true) + lampiran('kerja', 'Foto bukti pengerjaan', true) + (fiturBaru() ? bagianVideo('video') : '')
      + '<label class="w3-label" for="ntKep">Catatan <span class="ntKecil">(opsional)</span></label><textarea class="w3-isian bnrTA" id="ntKep" data-f="keperluan" rows="2" placeholder="Catatan untuk admin">' + esc(F.keperluan) + '</textarea>')
      + '<p class="w3-ket">1 nota = 1 uraian + 1 total per unit (tanpa rincian barang). Kalau sinyal putus, ajuan disimpan di HP dan dikirim otomatis (kode nota muncul di daftar ajuan).</p>', 'Kirim & buat kode nota');
  }

  function gambarForm() {
    var b = F.masukKe === BENGKEL;
    var dl = '<datalist id="ntLbDaftar">' + ((OPSI && OPSI.lambung) || []).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>';
    if (F.masukKe === LANGSUNG && adaLangsung()) { mode = 'satu'; formLangsung(dl); return; }
    if (!fiturBaru()) mode = 'satu';
    var h = !fiturBaru() ? '' : W.tab([{ t: '1 nota', attr: 'data-n="mode:satu"' }, { t: 'Banyak nota', attr: 'data-n="mode:banyak"' }], mode === 'banyak' ? 1 : 0) + '<div class="ntSela"></div>';
    h += jenisMasuk();
    if (mode === 'banyak') {
      var sub = F.baris.reduce(function (s, n) { return s + Number(n.total || 0); }, 0);
      h += kotak('Isian bersama', bersama(b) + (b ? '' : lampiran('ba', 'Berita acara (BA)', true))) + dl
        + F.baris.map(function (n, i) {
          var kurangB = buktiNota() && F.cekBukti && !(n.wa || []).length; /* nota-banyak-bukti-18nov */
          return kotak('', '<div class="ntJB"><b class="ntJ">Nota ' + (i + 1) + '</b>' + (F.baris.length > 1 ? '<button type="button" class="w3-kecilT" data-n="hapusBaris:' + i + '">Hapus</button>' : '') + '</div>'
            + '<label class="w3-label" for="ntTg' + i + '">Tanggal nota</label><input class="w3-isian" type="date" id="ntTg' + i + '" data-f="b' + i + ':tglNota" value="' + esc(n.tglNota) + '">'
            + lbUnit('ntLb' + i, 'ntUnit' + i, 'b' + i + ':lambung', 'b' + i + ':unit', n.lambung, n.unit)
            + '<label class="w3-label" for="ntUr' + i + '">Uraian</label><textarea class="w3-isian bnrTA" id="ntUr' + i + '" data-f="b' + i + ':uraian" rows="2" placeholder="Barang / pekerjaan">' + esc(n.uraian) + '</textarea>'
            + '<label class="w3-label" for="ntTt' + i + '">Total <i class="wajib">wajib</i></label><input class="w3-isian notaRp" id="ntTt' + i + '" data-f="b' + i + ':total" inputmode="numeric" placeholder="Rp 0" value="' + (n.total ? rp(n.total) : '') + '">'
            + lampiran('b' + i + ':foto', 'Foto nota', !b)
            + (buktiNota() ? lampiran('b' + i + ':wa', 'Bukti pengerjaan / barang', true) + (kurangB ? '<div class="ntKecil ntMerah">Nota ' + (i + 1) + ' belum ada bukti pengerjaan / barang.</div>' : '') : '') /* nota-banyak-bukti-18nov */
            + bagianVideo('b' + i + ':video'), ' notaBarisK' + (kurangB ? ' notaKurang' : ''));
        }).join('')
        + '<button type="button" class="ntTambahB" data-n="tambahBaris">' + W.ikon('tambah') + 'Nota berikutnya</button>'
        + '<p class="w3-ket">Video diunggah dulu (bisa lanjut kalau sinyal putus), lalu semua nota dikirim. Kiriman besar dipecah otomatis.</p>';
      layarForm('Ajukan banyak nota', sub, F.baris.length + ' nota', h, 'Kirim ' + F.baris.length + ' nota ke admin'); return;
    }
    h += (F.idUlang ? W.pesan('awas', 'Memperbaiki ajuan ' + F.idUlang, 'Lampirkan ulang foto, lalu kirim.') : '')
      + kotak(b ? 'Bengkel dan rekening' : 'Vendor dan keperluan', bersama(b))
      + kotak('Isi nota', '<label class="w3-label" for="ntTgl">Tanggal nota</label><input class="w3-isian" type="date" id="ntTgl" data-f="tglNota" value="' + esc(F.tglNota) + '">'
      + lbUnit('ntLb', 'ntUnit', 'lambung', 'unit', F.lambung, F.unit) + dl
      + '<label class="w3-label" for="ntUraian">Uraian</label><textarea class="w3-isian bnrTA" id="ntUraian" data-f="uraian" rows="3" placeholder="Barang / pekerjaan">' + esc(F.uraian) + '</textarea>'
      + '<label class="w3-label" for="ntTotal">Total <i class="wajib">wajib</i></label><input class="w3-isian notaRp" id="ntTotal" data-f="total" inputmode="numeric" placeholder="Rp 0" value="' + (F.total ? rp(F.total) : '') + '"><div class="ntKecil" id="ntTerbilang">' + (F.total > 3000000 && b ? '<b class="ntKuning">Total di atas Rp 3 juta: biasanya lewat Pengajuan &gt; 3 jt.</b>' : '') + '</div>')
      + kotak('Bukti', lampiran('foto', 'Foto nota', !b) + lampiran('wa', 'Bukti pengerjaan / barang', false) + (b ? '' : lampiran('ba', 'Berita acara (BA)', true)) + (fiturBaru() ? bagianVideo('video') : ''))
      + '<p class="w3-ket">Admin di Input DO memberi kode nota (ACC) atau menolak dengan alasan. Kalau sinyal putus, ajuan disimpan di HP dan dikirim otomatis.</p>';
    layarForm(F.idUlang ? 'Perbaiki nota' : 'Ajukan nota', F.total, '', h, 'Kirim ke admin');
  }
  function setNilai(k, v) { if (/^u\d+:/.test(k)) { var pu = k.split(':'), uu = F.unitR[+pu[0].slice(1)]; if (uu) uu[pu[1]] = pu[1] === 'total' ? angka(v) : v; return; } if (k.indexOf('b') === 0 && k.indexOf(':') > 0) { var p = k.split(':'), n = F.baris[+p[0].slice(1)]; if (n) n[p[1]] = p[1] === 'total' ? angka(v) : v; } else F[k] = k === 'total' ? angka(v) : v; }
  function simpanIsian() { if (!lapisEl || !F) return; Array.prototype.forEach.call(lapisEl.querySelectorAll('[data-f]'), function (e) { setNilai(e.getAttribute('data-f'), e.value); }); }
  function isiUnit(kL, nilai) {
    var u = unitDari(nilai); if (!u) return;
    var kU = kL.replace('lambung', 'unit'), el = lapisEl.querySelector('[data-f="' + kU + '"]'), manual = kL.indexOf(':') > 0 ? F.baris[+kL.split(':')[0].slice(1)].unitManual : F.unitManual;
    if (el && !manual) { el.value = u; setNilai(kU, u); }
  }
  function ketik(ev) {
    var e = ev.target; if (!e.getAttribute || !F) return; var k = e.getAttribute('data-f'); if (!k) return;
    setNilai(k, e.value);
    if (/total$/.test(k)) {
      if (F.masukKe === LANGSUNG) { var su = document.getElementById('ntSub'); if (su) su.textContent = rp(F.unitR.reduce(function (a, u) { return a + Number(u.total || 0); }, 0)); tandaNyangkut(); return; }
      if (mode === 'banyak') { var s = document.getElementById('ntSub'); if (s) s.textContent = rp(F.baris.reduce(function (a, n) { return a + Number(n.total || 0); }, 0)); }
      else { var su1 = document.getElementById('ntSub'); if (su1) su1.textContent = rp(F.total); var t = document.getElementById('ntTerbilang'); if (t) t.innerHTML = F.total ? rp(F.total) + (F.total > 3000000 && F.masukKe === BENGKEL ? ' · <b class="ntKuning">di atas Rp 3 juta: biasanya lewat Pengajuan &gt; 3 jt</b>' : '') : ''; }
      return;
    }
    if (/lambung$/.test(k) && !/^u\d+:/.test(k)) isiUnit(k, e.value);
    if (/unit$/.test(k)) { if (k.indexOf(':') > 0) F.baris[+k.split(':')[0].slice(1)].unitManual = !!e.value; else F.unitManual = !!e.value; }
  }
  /* huruf besar & format Rp hanya saat kolom ditinggalkan (keyboard HP tidak terganggu) */
  function lepasFokus(ev) {
    var e = ev.target; if (!e.getAttribute || !F) return; var k = e.getAttribute('data-f'); if (!k) return;
    if (/total$/.test(k)) { var n = angka(e.value); e.value = n ? rp(n) : ''; }
    if (k === 'rekNo') { e.value = e.value.replace(/\D/g, ''); setNilai(k, e.value); }
    if (k === 'toko') { var tk = namaResmi(e.value), rw = riwayatRek(tk); e.value = tk; simpanIsian(); setNilai('toko', tk); if (rw.length && !F.rekNo && !F.rekening) isiRek(rw[0]); gambarForm(); return; }
    if (e.classList && e.classList.contains('kapital')) { e.value = e.value.toUpperCase().replace(/\s+/g, ' ').trim(); setNilai(k, e.value); if (/lambung$/.test(k) && !/^u\d+:/.test(k)) isiUnit(k, e.value); }
  }
  function ubah(ev) {
    var e = ev.target; if (!e.getAttribute) return;
    if (e.getAttribute('data-tokopil')) { simpanIsian(); if (e.value === '__BARU__') { F.tokoBaru = true; F.toko = ''; gambarForm(); setTimeout(function () { var t = document.getElementById('ntToko'); if (t) t.focus(); }, 60); return; }
      F.tokoBaru = false; F.toko = e.value; var rw4 = riwayatRek(F.toko); if (rw4.length && !F.rekNo && !F.rekening) isiRek(rw4[0]); gambarForm(); return; }
    if (e.getAttribute('data-rekpil')) { var rw2 = riwayatRek(F.toko)[+e.value]; if (rw2) { simpanIsian(); isiRek(rw2); gambarForm(); } return; }
    if (e.getAttribute('data-f')) { setNilai(e.getAttribute('data-f'), e.value); if (e.getAttribute('data-f') === 'rekBank' || e.tagName === 'SELECT' && e.getAttribute('data-f') === 'toko') { simpanIsian(); if (e.getAttribute('data-f') === 'toko') { var rw3 = riwayatRek(F.toko); if (rw3.length && !F.rekNo && !F.rekening) isiRek(rw3[0]); } gambarForm(); } return; }
    var p = document.getElementById('ntPesan');
    var j = e.getAttribute('data-foto');
    if (j && e.files && e.files[0]) {
      /* kamera = 1 foto; galeri boleh pilih beberapa sekaligus (dipotong sampai sisa kuota, dikompres satu per satu) */
      var mksF = (OPSI && OPSI.maksFoto) || 3, sisaF = Math.max(0, mksF - (ambilTempat(j) || []).length);
      var daftarF = Array.prototype.slice.call(e.files, 0, sisaF || 1); e.value = ''; simpanIsian(); if (p) p.textContent = 'Mengompres foto' + (daftarF.length > 1 ? ' (' + daftarF.length + ')' : '') + '...';
      daftarF.reduce(function (rantai, berkas) {
        return rantai.then(function () { return kompres(berkas).then(function (d) { taruhTempat(j, (ambilTempat(j) || []).concat([d]).slice(0, mksF)); }); });
      }, Promise.resolve()).then(function () { gambarForm(); R.getar(); }, function (x) { gambarForm(); var p2 = document.getElementById('ntPesan'); if (p2) p2.textContent = 'Foto gagal: ' + x.message; R.bunyi('gagal'); });
      return;
    }
    var v = e.getAttribute('data-video');
    if (v && e.files && e.files[0]) {
      var fv = e.files[0]; e.value = ''; simpanIsian(); if (p) p.textContent = 'Memeriksa video...';
      tambahVideo(fv).then(function (x) { taruhTempat(v, (ambilTempat(v) || []).concat([x]).slice(0, MAKS_VIDEO_NOTA)); gambarForm(); R.getar(); videoDuluan(x); /* percepat-app-20nov */ }, function (x) { if (p) p.textContent = 'Video: ' + x.message; R.bunyi('gagal'); R.getar('awas'); });
    }
  }
  function periksaNota(n, b, label) {
    if (!n.tglNota) return label + 'isi tanggal nota.';
    if (!kasMtb() && !String(n.lambung || '').trim()) return label + 'isi lambung unit.';
    if (jasaMtb() && !lbCps(n.lambung)) return label + hurufBesar(n.lambung) + ' bukan unit CPS. Nota Jasa CPS hanya untuk unit CPS.';
    if (!(Number(n.total) > 0)) return label + 'isi total nota.';
    if (!b && !(n.foto || []).length) return label + 'lampirkan foto nota.';
    return '';
  }
  function sama(a, b2) { var n = function (t) { return String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }; return n(a) && n(a) === n(b2); }
  function periksaRek() {
    if (kasMtb()) return ''; /* kas-whl-petty-web-20des */
    var no = String(F.rekNo || '').replace(/\D/g, ''), bank = F.rekBank === 'LAINNYA' ? hurufBesar(F.rekBankLain) : F.rekBank, nm = hurufBesar(F.rekNama);
    if (!no && !bank && !nm) return rekWajib() && !String(F.rekening || '').trim() ? 'Rekening tujuan wajib diisi (bank, nomor, atas nama).' : '';
    if (!bank) return 'Rekening: pilih bank.'; if (!no) return 'Rekening: isi nomor rekening.'; if (no.length < 6) return 'Nomor rekening terlalu pendek.'; if (!nm) return 'Rekening: isi atas nama.';
    return '';
  }
  function periksaLangsung() {
    var af = (OPSI && OPSI.bengkelAf) || [], kas = F.jenisNota === 'KAS', lihat = {};
    if (!F.tglNota) return 'Isi tanggal nota.';
    if (!F.toko.trim()) return 'Isi nama bengkel / toko.';
    if (bengkelAf(F.toko)) return F.toko.trim().toUpperCase() + ' bengkel terafiliasi: pilih jenis "Terafiliasi".';
    var sr = periksaRek(); if (sr) return sr;
    if (F.unitR.length > maksUnit()) return 'Maksimal ' + maksUnit() + ' unit dalam 1 nota.';
    if (kasMtb() && F.unitR.length > 1) return 'Nota Kas WHL cukup 1 rincian (tanpa lambung). Hapus rincian lain atau pilih Jasa CPS.';
    for (var i = 0; i < F.unitR.length; i++) {
      var u = F.unitR[i], lb = 'Unit ' + (i + 1) + ': ', l = String(u.lambung || '').trim().toUpperCase();
      if (!kas && !l) return lb + 'isi lambung unit.';
      if (jasaMtb() && l && !lbCps(l)) return lb + l + ' bukan unit CPS. Nota Jasa CPS hanya untuk unit CPS.';
      if (l) { if (lihat[l]) return lb + 'lambung ' + l + ' sudah diisi di unit ' + lihat[l] + '.'; lihat[l] = i + 1; }
      if (!String(u.uraian || '').trim()) return lb + 'isi uraian (pekerjaan dipisah koma).';
      if (!(Number(u.total) > 0)) return lb + 'isi total.';
    }
    if (!F.foto.length) return 'Lampirkan foto nota.';
    if (!(F.kerja || []).length) return 'Lampirkan foto bukti pengerjaan.';
    return '';
  }
  function periksa() {
    simpanIsian(); if (kasMtb()) kosongkanLb(); /* nota-jasa-cps-kas-whl-19des: Kas WHL selalu tanpa lambung */ if (F.masukKe === LANGSUNG) return periksaLangsung(); var b = F.masukKe === BENGKEL;
    if (!F.toko.trim()) return b ? 'Pilih bengkel terafiliasi.' : 'Isi nama vendor.';
    if (b && !F.hariBayar) return 'Pilih hari bayar: Selasa atau Jumat.';
    if (b || F.masukKe === AJU) { var sr2 = periksaRek(); if (sr2) return sr2; } /* nota-pengajuan-rekening-17des */
    if (!b && !F.keperluan.trim()) return 'Isi keperluan / alasan pengajuan.';
    if (!b && !F.ba.length) return 'Lampirkan berita acara (BA).';
    if (mode === 'banyak') { for (var i = 0; i < F.baris.length; i++) { var s = periksaNota(F.baris[i], b, 'Nota ' + (i + 1) + ': '); if (s) return s; }
      if (buktiNota()) { var tanpaB = []; F.baris.forEach(function (n, j) { if (!(n.wa || []).length) tanpaB.push('Nota ' + (j + 1)); }); if (tanpaB.length) { F.cekBukti = true; return 'Lampirkan bukti pengerjaan / barang di ' + tanpaB.join(', ') + '.'; } } /* nota-banyak-bukti-18nov */
      return ''; }
    return periksaNota(F, b, '');
  }
  function vidRingkas(L) { return (L || []).map(function (v) { return { vid: v.vid, nama: v.nama, mime: v.mime, ukuran: v.ukuran }; }); }
  function paketBersama(b) { var rk = (b || F.masukKe === AJU) && !kasMtb(); /* nota-pengajuan-rekening-17des; kas-whl-petty-web-20des */ return { masukKe: F.masukKe, jenisNota: F.jenisNota, toko: F.toko.trim(), rekening: rk ? rekeningGabung() : '', rekBank: rk ? (F.rekBank === 'LAINNYA' ? hurufBesar(F.rekBankLain) : F.rekBank) : '', rekNo: rk ? String(F.rekNo || '').replace(/\D/g, '') : '', rekNama: rk ? hurufBesar(F.rekNama) : '', hariBayar: b ? F.hariBayar : '', keperluan: b ? '' : F.keperluan.trim(), wa: F.wa.slice(), ba: b ? [] : F.ba.slice() }; }
  /** -> daftar item antrean (1 untuk "1 nota"; banyak dipecah per kelompok <= ±6 MB foto) */
  function buatItem() {
    var b = F.masukKe === BENGKEL, cid = (mode !== 'banyak' || F.masukKe === LANGSUNG) && F.cidK || 'c' + idAcak(); /* bersih-bug-23des #1: kirim ulang yang belum pasti = kode sama */
    if (F.masukKe === LANGSUNG) {
      var dl2 = { masukKe: LANGSUNG, jenisNota: F.jenisNota, tglNota: F.tglNota, toko: namaResmi(F.toko), rekening: rekeningGabung(), rekBank: F.rekBank === 'LAINNYA' ? hurufBesar(F.rekBankLain) : F.rekBank, rekNo: String(F.rekNo || '').replace(/\D/g, ''), rekNama: hurufBesar(F.rekNama), kategori: String(F.kategori || '').trim().toUpperCase(), keperluan: F.keperluan.trim(),
        unitRinci: F.unitR.map(function (u) { return { lambung: String(u.lambung || '').trim().toUpperCase(), uraian: String(u.uraian || '').toUpperCase().replace(/\s+/g, ' ').trim(), total: Number(u.total) }; }),
        foto: F.foto.slice(), kerja: (F.kerja || []).slice(), wa: [], videoVid: vidRingkas(F.video), cid: cid };
      tanpaRek(dl2); /* kas-whl-petty-web-20des */
      return [{ cid: cid, jenis: 'satu', waktu: Date.now(), d: dl2 }];
    }
    if (mode !== 'banyak') {
      var d = Object.assign(paketBersama(b), { tglNota: F.tglNota, lambung: F.lambung.trim().toUpperCase(), unit: (F.unit || '').trim().toUpperCase(), uraian: F.uraian.trim(), total: Number(F.total), foto: F.foto.slice(), videoVid: vidRingkas(F.video), cid: cid });
      if (F.idUlang) d.idUlang = F.idUlang;
      return [{ cid: cid, jenis: 'satu', waktu: Date.now(), d: d }];
    }
    var dasar = paketBersama(b); dasar.wa = []; /* v3.35: Banyak nota tanpa screenshot WA bersama (bukti ada di tiap nota) */
    var perNota = buktiNota(); if (perNota) dasar.buktiPerNota = true; /* nota-banyak-bukti-18nov */
    var ukDasar = dasar.wa.concat(dasar.ba).reduce(function (s, x) { return s + x.length; }, 0), kel = [], kini = [], uk = ukDasar, kelL = [], kodeL = []; /* bersih-bug-23des #1: baris yang pernah dikirim tetap di kelompok & kodenya */
    F.baris.forEach(function (n, i) {
      var r = { tglNota: n.tglNota, lambung: String(n.lambung).trim().toUpperCase(), unit: String(n.unit || '').trim().toUpperCase(), uraian: String(n.uraian || '').trim(), total: Number(n.total), kode: '', foto: n.foto.slice(), videoVid: vidRingkas(n.video), _baris: i + 1 };
      if (perNota) r.wa = (n.wa || []).slice(); /* nota-banyak-bukti-18nov */
      if (n.kel) { var ik = kodeL.indexOf(n.kel); if (ik < 0) { ik = kodeL.push(n.kel) - 1; kelL.push([]); } kelL[ik].push(r); return; }
      var ukR = r.foto.concat(r.wa || []).reduce(function (s, x) { return s + x.length; }, 0);
      if (kini.length && uk + ukR > ((window.WHL_KONFIG && window.WHL_KONFIG.BATAS_KIRIM_NOTA) || BATAS_KIRIM)) { kel.push(kini); kini = []; uk = ukDasar; }
      kini.push(r); uk += ukR;
    });
    if (kini.length) kel.push(kini);
    var nL = kelL.length; kel = kelL.concat(kel);
    return kel.map(function (rows, g) { var c = g < nL ? kodeL[g] : cid + '-' + (g - nL + 1); return { cid: c, jenis: 'banyak', waktu: Date.now(), kelompok: (g + 1) + '/' + kel.length, d: Object.assign({}, dasar, { nota: rows, cid: c }) }; });
  }
  function sukses(o) {
    SUK = o; RINCI = null; tab = 'daftar'; o.tombolHtml = '<p class="ntSuk">' + esc(o.pesan) + '</p>'; o.bawah = [{ t: 'Selesai', attr: 'data-n="selesai" data-w3-kembali' }];
    lapis('sukses', W.sukses(o)); W.rayakan(lapisEl);
  }
  /* nota-nyangkut-3jt-25des: Pengajuan langsung di atas Rp 3 juta berhenti dulu (NYANGKUT) sampai pengirim menjawab yakin */
  var BATAS_NYANGKUT = 3000000;
  function totalLangsung() { return F && F.masukKe === LANGSUNG ? F.unitR.reduce(function (a, u) { return a + Number(u.total || 0); }, 0) : 0; }
  function tandaNyangkut() {
    var n = totalLangsung(), q = document.getElementById('ntPesan'); if (!q || !F || F.masukKe !== LANGSUNG) return;
    if (n > BATAS_NYANGKUT) q.textContent = TX_NYANGKUT; else if (q.textContent === TX_NYANGKUT) q.textContent = '';
  }
  var TX_NYANGKUT = 'NYANGKUT: total lebih dari Rp 3 juta. Yakin lebih dari Rp 3 juta?';
  function tanyaNyangkut() {
    var n = totalLangsung(); if (LB) LB.tutup();
    LB = W.lembar('<h3>NYANGKUT: nota lebih dari Rp 3 juta</h3><p style="text-align:center;font-size:30px;font-weight:800;margin:2px 0 10px;color:#d13b3b">' + rp(n) + '</p><p class="w3-ket"><b>Yakin lebih dari Rp 3 juta?</b> Cek angka nol dan totalnya di nota. Kalau benar, nota di atas Rp 3 juta biasanya lewat jenis <b>Pengajuan &gt; 3 jt</b>.</p><div class="w3-duaB"><button type="button" class="w3-kedua" data-lb="yakin">Yakin, kirim</button><button type="button" class="w3-utama" data-lb="cek"><span>Cek lagi</span></button></div>', { tutup: function () { LB = null; } });
    var L = LB; L.el.addEventListener('click', function (e) { var b = e.target.closest('[data-lb]'); if (!b || LB !== L) return; var ya = b.getAttribute('data-lb') === 'yakin'; L.tutup(); if (ya && F && !mengirim && totalLangsung() === n) kirim(true); });
    R.bunyi('gagal'); R.getar('awas');
  }
  function kirim(yakin) {
    var salah = periksa(), p = document.getElementById('ntPesan');
    if (salah) { if (mode === 'banyak' && F.cekBukti && F.masukKe !== LANGSUNG) { gambarForm(); p = document.getElementById('ntPesan'); var kb = /^Lampirkan bukti pengerjaan/.test(salah) && lapisEl && lapisEl.querySelector('.notaKurang'); if (kb) kb.scrollIntoView({ block: 'start', behavior: 'smooth' }); } /* nota-banyak-bukti-18nov */
      if (p) p.textContent = salah; R.bunyi('gagal'); R.getar('awas'); return; }
    if (yakin !== true && totalLangsung() > BATAS_NYANGKUT) { tandaNyangkut(); tanyaNyangkut(); return; } /* nota-nyangkut-3jt-25des */
    var items = buatItem(), aman = false; mengirim = true; gambarForm();
    items.forEach(function (it) { var l = (F.lalu || {})[it.cid], s = sidik(it.d); if (l && l.some(function (y) { return y !== s; })) it.beda = true; });
    tambahAntre(items).then(function (ya) { aman = ya; /* bersih-bug-23des #1: tidak muat di HP -> tetap dicoba kirim, tapi isian tidak dikosongkan */
      var hasil = []; return items.reduce(function (pr, it) { return pr.then(function () { return kirimSatu(it).then(function (h) { hasil.push({ it: it, h: h }); }); }); }, Promise.resolve()).then(function () { return hasil; });
    }).then(function (hasil) {
      mengirim = false;
      var ok = hasil.filter(function (x) { return x.h.ok; }), tolak2 = hasil.filter(function (x) { return x.h.ditolak; }), tunda = hasil.filter(function (x) { return x.h.tunda; });
      var ids = [].concat.apply([], ok.map(function (x) { return [].concat(x.h.id); }));
      if (!aman && ok.length < hasil.length) { tahanForm(hasil, ids); return; } /* bersih-bug-23des #1 */
      if (ok.some(function (x) { return x.h.dobel && x.it.beda; })) { F = null; sukses({ judul: 'Yang tercatat isian pertama', nama: items[0].d.toko, angkaHtml: '', rinci: [['No. ajuan', esc(ids.join(', '))]], pesan: TX_PERTAMA + (ok[0].h.kode ? ' Kode nota: ' + ok[0].h.kode + '.' : '') + (tunda.length ? ' ' + tunda.length + ' kiriman lain masih di antrean HP.' : '') }); daftar(); return; }
      var kodeL = ok.length && ok[0].it.d.masukKe === LANGSUNG ? ok[0].h.kode : '';
      var kw = tanpaAf() && ok.length && (ok[0].h.kasWhl || String(ok[0].it.d.jenisNota || '').toUpperCase() === 'KAS') ? (ok[0].h.kasWhl || {}) : null; /* kas-whl-petty-web-20des */
      if (kw) { if (kw.saldo != null && KS.data) KS.data.saldo = Number(kw.saldo); muatSaldoKas(true); }
      var kwTeks = kw ? (kw.lunas ? 'LUNAS (petty cash).' : 'Sedang diproses otomatis (maks 10 menit).') + (kw.saldo != null ? ' Sisa Kas WHL ' + rp(kw.saldo) + '.' : '') : '';
      if (!tolak2.length && !tunda.length && items[0].d.masukKe === LANGSUNG) { F = null; sukses({ judul: 'Nota terkirim', nama: items[0].d.toko, ket: 'No. ajuan ' + ids.join(', '), angkaHtml: '<span class="ntKecil">Kode nota</span><b class="ntKodeB">' + esc(kodeL || 'lihat di daftar ajuan') + '</b>', rinci: [['Total', rp(items[0].d.unitRinci.reduce(function (s, u) { return s + u.total; }, 0))], kw ? ['Status', kw.lunas ? 'LUNAS (petty cash)' : 'Diproses otomatis'] : ['Unit', String(items[0].d.unitRinci.length)]], pesan: kw ? 'Tulis kode ini di nota fisik. ' + kwTeks : 'Tulis kode ini di nota fisik. Admin mentransfer lalu mengunggah bukti.' }); daftar(); return; }
      if (!tolak2.length && !tunda.length) { F = null; sukses({ judul: ids.length > 1 ? ids.length + ' nota terkirim' : 'Nota terkirim', nama: items[0].d.toko, angkaHtml: W.rupiah(items.reduce(function (s, it) { return s + (it.d.nota || [it.d]).reduce(function (a, n) { return a + Number(n.total || 0); }, 0); }, 0)), rinci: [['No. ajuan', esc(ids.join(', '))]], pesan: kw ? kwTeks : 'Menunggu admin memberi kode nota (ACC) atau menolak.' }); daftar(); return; }
      if (tolak2.length && !ok.length && !tunda.length && items.length === 1) { hapusAntre(items[0].cid); F.cidK = ''; F.lalu = null; F.belum = null; F.baris.forEach(function (b) { b.kel = ''; }); /* bersih-bug-23des #1 */ gambarForm(); var q = document.getElementById('ntPesan'); if (q) q.textContent = 'Server menolak: ' + tolak2[0].h.pesan; R.bunyi('gagal'); return; }
      CTX.roti((ids.length ? ids.length + ' nota terkirim. ' : '') + (tunda.length ? (tunda.some(function (x) { return x.h.sesi; }) ? 'Sesi habis: ' + tunda.length + ' kiriman aman di HP, masuk lagi untuk mengirim. ' /* bersih-bug-23des #9 */ : tunda.length + ' kiriman menunggu sinyal / unggah video (otomatis). ') : '') + (tolak2.length ? tolak2.length + ' kiriman ditolak server, cek "Belum terkirim".' : ''));
      F = null; daftar();
    }).catch(function (e) { mengirim = false; if (!F) return; gambarForm(); var q = document.getElementById('ntPesan'); if (q) q.textContent = 'Gagal menyimpan di HP: ' + (e && e.message); });
  }
  var TX_PERTAMA = 'Kiriman pertama ternyata sudah sampai. Perubahan sesudahnya BELUM tercatat: cek di Ajuan saya, betulkan lewat Edit ajuan atau minta admin menolak.';
  function pesanForm(t) { var q = document.getElementById('ntPesan'); if (q) q.textContent = t; }
  /** bersih-bug-23des #1: ada kiriman yang tidak tersimpan di HP dan belum diterima server -> isiannya tetap di layar. Yang belum pasti sampai memakai kode kiriman yang sama. */
  function tahanForm(hasil, ids) {
    var sesiH = false, tolak = '', n = 0, buang = [], lalu = {}; if (!F) return;
    hasil.forEach(function (x) {
      var baris = x.it.jenis === 'banyak' ? x.it.d.nota.map(function (r) { return F.baris[r._baris - 1]; }) : null;
      if (x.h.ok) { if (baris) buang = buang.concat(baris); hapusAntre(x.it.cid); return; }
      n += baris ? baris.length : 1; if (x.h.sesi) sesiH = true; if (x.h.ditolak) tolak = x.h.pesan;
      if (x.h.tunda) lalu[x.it.cid] = ((F.lalu || {})[x.it.cid] || []).concat([sidik(x.it.d)]);
      if (baris) baris.forEach(function (b) { b.kel = x.h.tunda ? x.it.cid : ''; }); else F.cidK = x.h.tunda ? x.it.cid : '';
    });
    F.lalu = lalu; if (buang.length) F.baris = F.baris.filter(function (b) { return buang.indexOf(b) < 0; });
    var t = (ids.length ? ids.length + ' nota sudah terkirim. ' : '') + (tolak ? 'Server menolak: ' + tolak + '. ' : sesiH ? 'Sesi habis. ' : 'Sinyal putus. ') + 'Penyimpanan HP penuh, jadi ' + n + ' nota BELUM tersimpan dan BELUM terkirim. Isian & foto tetap di layar ini, jangan tutup app. '
      + (tolak ? 'Perbaiki lalu ketuk Kirim lagi.' : sesiH ? 'Kurangi foto lalu ketuk Kirim lagi supaya muat di HP, baru masuk ulang.' : 'Ketuk Kirim lagi kalau sinyal sudah bagus.');
    F.belum = { mode: mode, pesan: t }; if (tab === 'baru' && lapisEl) { gambarForm(); pesanForm(t); } else CTX.roti(t); R.bunyi('gagal'); R.getar('awas');
  }
  /** kirim 1 item antrean: unggah videonya dulu, lalu ajuan dengan cid -> {ok,id} | {ditolak,pesan} | {tunda} */
  function kirimSatu(item) {
    var rows = item.jenis === 'banyak' ? item.d.nota : [item.d], semua = [], brs = [];
    rows.forEach(function (n, i) { (n.videoVid || []).forEach(function (v) { semua.push(v); brs.push(i + 1); }); });
    return semua.reduce(function (pr, v, j) { return pr.then(function (peta) {
      catat(item, 'Mengunggah video ' + (j + 1) + ' dari ' + semua.length);
      return unggahVideo(v).then(function (fid) { peta[v.vid] = fid; return peta; }, function (e) { var e2 = new Error((rows.length > 1 ? 'nota ke-' + brs[j] + ', ' : '') + ((e && e.message) || 'gagal')); e2.server = !!(e && e.server); throw e2; });
    }); }, Promise.resolve({})).then(function (peta) {
      var d = JSON.parse(JSON.stringify(item.d));
      (item.jenis === 'banyak' ? d.nota : [d]).forEach(function (n) { n.video = (n.videoVid || []).map(function (v) { return peta[v.vid]; }); delete n.videoVid; delete n._baris; });
      catat(item, 'Mengirim nota ke server');
      return (item.jenis === 'banyak' ? API.Pusat.notaAjukanBanyak(sesi(), d) : API.Pusat.notaAjukan(sesi(), d)).then(function (h) {
        if (h && h.ok) { delete ALASAN[item.cid]; return Promise.all(semua.map(function (v) { return vHapus(v.vid).catch(function () { }); })).then(function () { return hapusAntre(item.cid); }).then(function () { return { ok: true, id: h.ids || h.id, kode: h.kode || '', total: h.total, kasWhl: h.kasWhl || null, dobel: !!h.dobel }; }); }
        if (h && h.login === false) { catat(item, '', 'sesi habis, masuk lagi (nota tetap tersimpan di HP)'); return { tunda: true, sesi: true }; }
        item.salah = (h && h.pesan) || 'ditolak server'; return ubahAntre(item).then(function () { return { ditolak: true, pesan: item.salah }; });
      }, function (e) { catat(item, '', 'server belum menerima nota (' + ((e && e.message) || 'tidak ada jawaban') + ')'); return { tunda: true }; }); // jaringan: kirim ulang nanti dengan cid yang SAMA -> server tidak menyimpan dobel
    }, function (e) {
      if (e && e.server) { item.salah = 'Video: ' + e.message; return ubahAntre(item).then(function () { return { ditolak: true, pesan: item.salah }; }); }
      catat(item, '', 'video belum terunggah (' + ((e && e.message) || 'gagal') + ')'); return { tunda: true }; // lanjut nanti dari potongan terakhir
    });
  }
  function ubahAntre(item) { return antre().then(function (A) { A = A.map(function (x) { return x.cid === item.cid ? item : x; }); return taruhAntre(A); }); }
  function hapusAntre(cid) { return antre().then(function (A) { return taruhAntre(A.filter(function (x) { return x.cid !== cid; })); }); }
  var sedangAntre = false, sedangAntreT = 0;
  function kirimAntrean(paksa) {
    paksa = paksa === true; /* fix-nota-macet-16des: tombol Kirim tidak ikut terkunci; kunci yang macet > 15 menit dilepas */
    if (sedangAntre && Date.now() - sedangAntreT > 900000) sedangAntre = false;
    if (sedangAntre || (mengirim && !paksa) || !sesi() || !boleh() || !navigator.onLine) return Promise.resolve();
    sedangAntre = true; sedangAntreT = Date.now();
    return antre().then(function (A) {
      var L = A.filter(function (x) { return !x.salah && (paksa || !drafLama(x)); }), terkirim = 0, tolakN = 0;
      return L.reduce(function (p, x) { return p.then(function () { return kirimSatu(x).then(function (h) { if (h.ok) { terkirim += [].concat(h.id).length; if (h.dobel && x.beda && CTX) setTimeout(function () { CTX.roti(TX_PERTAMA); }, 3500); } else if (h.ditolak) { tolakN++; delete ALASAN[x.cid]; } }); }); }, Promise.resolve()).then(function () {
        sedangAntre = false; if (terkirim) CTX && CTX.roti(terkirim + ' nota tertunda berhasil dikirim.');
        if ((terkirim || tolakN) && lapisEl && tab === 'daftar') daftar(); /* fix-nota-macet-16des: yang perlu diperbaiki langsung tampil */
      });
    }).catch(function () { sedangAntre = false; });
  }
  window.addEventListener('online', function () { setTimeout(kirimAntrean, 1500); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kirimAntrean(); });
  setInterval(kirimAntrean, 60000);

  function klik(ev) {
    var pp = ev.target.closest('[data-pilih]'); if (pp && lapisEl && lapisEl.contains(pp)) { bukaPilih(pp.getAttribute('data-pilih')); return; }
    var b = ev.target.closest('[data-n]'); if (!b) return; var n = b.getAttribute('data-n');
    if (n.indexOf('lbDaftar:') === 0) { simpanIsian(); var kl = n.slice(9); if (F.lbBaru) delete F.lbBaru[kl]; setNilai(kl, ''); gambarForm(); return; }
    if (n === 'kembali' || n === 'selesai') { mundur(); return; }
    if (n.indexOf('saring:') === 0) { SARING = n.slice(7); R.bunyi('ketuk'); gambarDaftar(AKHIR.A, AKHIR.galat); return; }
    if (n.indexOf('rinci:') === 0) { RINCI = n.slice(6); gambarRinci(b.closest('.w3-kartu') || b); return; }
    if (n.indexOf('lihatFoto:') === 0) { simpanIsian(); var ql = n.slice(10), il = ql.lastIndexOf(':'); lihatGambar((ambilTempat(ql.slice(0, il)) || [])[+ql.slice(il + 1)], 'Foto'); return; }
    if (n === 'ulangBuka') { buka(CTX, tab, mode); return; }
    if (/^(tab:baru$|baru:|ulang:|ubahAntre:)/.test(n) && F && F.belum) { tab = 'baru'; RINCI = null; mode = F.belum.mode; gambarForm(); pesanForm(F.belum.pesan); return; } /* bersih-bug-23des #1: isian yang belum tersimpan dibuka lagi */
    if (n.indexOf('tab:') === 0) { var t = n.slice(4); if (t === 'baru') formBaru(); else daftar(); return; }
    if (n.indexOf('baru:') === 0) { formBaru(null, n.slice(5)); return; }
    if (n.indexOf('mode:') === 0) { simpanIsian(); mode = n.slice(5); if (mode === 'banyak' && F.baris.length === 1 && !F.baris[0].lambung && F.lambung) F.baris[0] = { tglNota: F.tglNota, lambung: F.lambung, unit: F.unit, uraian: F.uraian, total: F.total, foto: F.foto.slice(), wa: (F.wa || []).slice(), video: F.video.slice() }; gambarForm(); return; }
    if (n.indexOf('set:') === 0) { simpanIsian(); var p = n.split(':'); if (p[1] === 'jenisNota' && F.jenisNota !== p.slice(2).join(':')) { F.kategori = ''; if (tanpaAf() && p.slice(2).join(':') === 'KAS') { F.jenisNota = 'KAS'; kosongkanLb(); } } if (p[1] === 'masukKe') F.tokoBaru = false; F[p[1]] = p.slice(2).join(':'); if (p[1] === 'masukKe' && F.masukKe === BENGKEL && F.toko && (OPSI.bengkelAf || []).indexOf(F.toko) < 0) F.toko = ''; gambarForm(); R.getar(); return; }
    if (n.indexOf('hapusFoto:') === 0) { simpanIsian(); var q = n.slice(10), i0 = q.lastIndexOf(':'), tp = q.slice(0, i0); var L0 = ambilTempat(tp); L0.splice(+q.slice(i0 + 1), 1); gambarForm(); return; }
    if (n.indexOf('hapusVideo:') === 0) { simpanIsian(); var qv = n.slice(11), iv = qv.lastIndexOf(':'), tv = qv.slice(0, iv), Lv = ambilTempat(tv), x = Lv.splice(+qv.slice(iv + 1), 1)[0]; if (x) vHapus(x.vid).catch(function () { }); gambarForm(); return; }
    if (n === 'tokoDaftar') { simpanIsian(); F.tokoBaru = false; F.toko = ''; gambarForm(); return; }
    if (n === 'tambahAf') { simpanIsian(); bukaTambahAf(''); return; } /* tambah-bengkel-nota-5des */
    if (n === 'kosongRek') { simpanIsian(); REK_LAMA = { rekBank: F.rekBank, rekBankLain: F.rekBankLain, rekNo: F.rekNo, rekNama: F.rekNama, rekening: F.rekening }; F.rekBank = ''; F.rekBankLain = ''; F.rekNo = ''; F.rekNama = ''; F.rekening = ''; gambarForm(); return; } /* nota-pengajuan-rekening-17des */
    if (n === 'urungRek') { simpanIsian(); if (REK_LAMA) Object.assign(F, REK_LAMA); REK_LAMA = null; gambarForm(); return; }
    if (n === 'tambahUnit') { simpanIsian(); if (F.unitR.length < maksUnit()) F.unitR.push(unitKosong()); gambarForm(); setTimeout(function () { var k = lapisEl && lapisEl.querySelectorAll('.notaUnitK'); if (k && k.length) k[k.length - 1].scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); return; }
    if (n.indexOf('hapusUnit:') === 0) { simpanIsian(); F.unitR.splice(+n.slice(10), 1); if (!F.unitR.length) F.unitR = [unitKosong()]; gambarForm(); return; }
    if (n === 'tambahBaris') { simpanIsian(); var akhir = F.baris[F.baris.length - 1] || barisKosong(); var nb = barisKosong(); nb.tglNota = akhir.tglNota || hariIni(); F.baris.push(nb); gambarForm(); setTimeout(function () { var k = lapisEl && lapisEl.querySelectorAll('.notaBarisK'); if (k && k.length) k[k.length - 1].scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); return; }
    if (n.indexOf('hapusBaris:') === 0) { simpanIsian(); var hb = F.baris.splice(+n.slice(11), 1)[0]; (hb && hb.video || []).forEach(function (v) { vHapus(v.vid).catch(function () { }); }); gambarForm(); return; }
    if (n === 'kirim') { if (!mengirim) kirim(); return; }
    if (n.indexOf('hapusAntre:') === 0) { /* fix-nota-macet-16des: draf bisa dibuang (2 ketukan) */
      var ih = +n.slice(11); antre().then(function (A) {
        var it = A[ih]; if (!it) return;
        if (YAKIN_HAPUS !== it.cid) { YAKIN_HAPUS = it.cid; daftar(); setTimeout(function () { if (YAKIN_HAPUS === it.cid) { YAKIN_HAPUS = ''; if (lapisEl && tab === 'daftar') daftar(); } }, 8000); return; }
        YAKIN_HAPUS = ''; var vv = []; (it.d.nota || [it.d]).forEach(function (r) { (r.videoVid || []).forEach(function (v) { vv.push(v.vid); }); });
        return hapusAntre(it.cid).then(function () { delete ALASAN[it.cid]; vv.forEach(function (id) { vHapus(id).catch(function () { }); }); CTX.roti('Draf dihapus dari HP. Tidak ada yang dikirim.'); daftar(); });
      }); return; }
    if (n === 'kirimSekarang') { /* fix-nota-macet-16des: tombol Kirim selalu memberi kabar */
      if (!navigator.onLine) { CTX.roti('HP sedang tidak tersambung internet.'); return; }
      if (sedangAntre) { antre().then(function (A) { var x0 = (A || []).filter(function (y) { return !y.salah; })[0], a0 = x0 && ALASAN[x0.cid]; CTX.roti('Masih proses' + (a0 && a0.tahap ? ': ' + a0.tahap : '') + '. Tunggu sebentar.'); }); return; }
      CTX.roti('Mengirim…');
      kirimAntrean(true).then(function () { daftar(); return antre(); }).then(function (A) { var x1 = (A || []).filter(function (y) { return !y.salah; })[0], a1 = x1 && ALASAN[x1.cid]; if (x1) CTX.roti(a1 && a1.gagal ? 'Belum terkirim: ' + a1.gagal : 'Belum terkirim, dicoba lagi otomatis.'); else if (A && A.length) CTX.roti('Ada kiriman yang perlu diperbaiki, ketuk Perbaiki.'); });
      return; }
    if (n.indexOf('retur:') === 0) { bukaRetur(n.slice(6)); return; } /* nota-retur-16nov */
    if (n.indexOf('buktiTf:') === 0) { bukaBuktiTf(n.slice(8)); return; } /* nota-bukti-tf-mtb-19des */
    if (n === 'kasDeposit') { bukaDeposit(); return; } if (n === 'kasSegar') { muatSaldoKas(true); return; } /* kas-whl-petty-web-20des */
    if (n.indexOf('batal:') === 0 && window.WHL_NOTA_EDIT) { var gB = kelompok(LIST || []).filter(function (g) { return g.some(function (y) { return y.id === n.slice(6); }); })[0]; if (gB) window.WHL_NOTA_EDIT.batal(gB, { ctx: CTX, opsi: OPSI, kompres: kompres, sesudah: function () { if (lapisEl) daftar(); } }); return; } /* nota-batal-sendiri-26des */
    if (n.indexOf('edit:') === 0 && window.WHL_NOTA_EDIT) { window.WHL_NOTA_EDIT.buka(n.slice(5), { ctx: CTX, opsi: OPSI, kompres: kompres, sesudah: function () { if (lapisEl) daftar(); } }); return; } /* nota-edit-ajuan-17nov */
    if (n.indexOf('ulang:') === 0) {
      var id = n.slice(6), xu = (LIST || []).filter(function (y) { return y.id === id; })[0]; if (!xu) return;
      if (xu.masukKe === LANGSUNG) { var gr = (LIST || []).filter(function (y) { return xu.grup ? y.grup === xu.grup : y.id === xu.id; }); formBaru({ masukKe: LANGSUNG, toko: xu.toko, unitR: gr.map(function (y) { return { lambung: y.lambung || '', uraian: y.uraian || '', total: Number(y.total) || 0 }; }) }, 'satu'); return; } /* kontrak: tanpa idUlang, kode baru */
      formBaru({ idUlang: id, masukKe: xu.masukKe, toko: xu.toko, lambung: xu.lambung, unit: xu.unit, total: Number(xu.total) || 0, uraian: xu.uraian || '' }, 'satu'); return;
    }
    if (n.indexOf('ubahAntre:') === 0) {
      var ia = +n.slice(10); antre().then(function (A) {
        var it = A[ia]; if (!it) return;
        return hapusAntre(it.cid).then(function () {
          var d = it.d, pulih = function (L) { return (L || []).map(function (v) { return Object.assign({}, v); }); };
          if (it.jenis === 'banyak') formBaru(Object.assign({}, d, { baris: d.nota.map(function (r) { return { tglNota: r.tglNota, lambung: r.lambung, unit: r.unit, uraian: r.uraian, total: r.total, foto: r.foto || [], wa: r.wa || [], video: pulih(r.videoVid) }; }) }), 'banyak');
          else formBaru(Object.assign({}, d, { video: pulih(d.videoVid) }, d.unitRinci ? { unitR: d.unitRinci.map(function (u) { return Object.assign({}, u); }) } : {}), 'satu');
        });
      });
    }
  }
  /** untuk tombol Back HP */
  function mundur() {
    if (LB) { LB.tutup(); return; }
    if (SUK) { SUK = null; gambarDaftar(AKHIR.A, AKHIR.galat); return; }
    if (tab === 'baru' && F) { simpanIsian(); daftar(); return; }
    if (RINCI) { RINCI = null; gambarDaftar(AKHIR.A, AKHIR.galat); return; }
    tutup();
  }
  function kembali() { if (LB) { LB.tutup(); return true; } if (tutupPemilih()) return true; if (tutupRetur()) return true; if (tutupDeposit()) return true; if (window.WHL_NOTA_EDIT && window.WHL_NOTA_EDIT.tutup()) return true; /* nota-edit-ajuan-17nov */ if (!lapisEl) return false; mundur(); return true; }
  /* nominal-bertitik-24des: titik ribuan muncul SAAT mengetik di semua kolom .notaRp (nota, retur, deposit, ubah nota, kasbon). Pembaca nilai sudah membuang selain angka. */
  document.addEventListener('input', function (ev) {
    var e = ev.target; if (!e || !e.classList || !e.classList.contains('notaRp') || ev.isComposing) return;
    var v = e.value, p = e.selectionStart == null ? v.length : e.selectionStart, kanan = v.slice(p).replace(/\D/g, '').length;
    var d = v.replace(/\D/g, ''), b = d ? 'Rp ' + d.replace(/\B(?=(\d{3})+$)/g, '.') : '';
    if (b === v) return;
    e.value = b; var i = b.length, n = 0; while (i > 3 && n < kanan) { i--; if (b.charAt(i) !== '.') n++; }
    if (document.activeElement === e) { try { e.setSelectionRange(i, i); } catch (x) { /* */ } }
  }, true);
  window.WHL_PEMILIH = { buka: pemilih, tutup: tutupPemilih, gaya: gayaNota };
  window.WHL_NOTA = { pasang: function (c) { CTX = c; }, boleh: boleh, buka: buka, deposit: bukaDepositLuar, /* kasjasa-mtb-21des */ kirimAntrean: kirimAntrean, kembali: kembali, pramuat: pramuat, lupakan: lupakan, /* v3.43 */ /* percepat-app-16nov A5 */ _uji: { form: function (isi, m) { formBaru(isi, m); }, isi: function () { return F; } } };
})();
