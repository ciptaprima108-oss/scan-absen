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
  var R = window.WHL_RASA, API = window.WHL_API, Simpan = API.Simpan;
  var CTX = null, OPSI = null, LIST = null, LIST_AKUN = '', lapisEl = null, /* v3.43 (audit 20 Nov #4): LIST milik akun LIST_AKUN saja */ F = null, mengirim = false, tab = 'daftar', mode = 'satu';
  var BENGKEL = 'BENGKEL TETAP', AJU = 'PENGAJUAN > 3 JT', LANGSUNG = 'BAYAR LANGSUNG', MAKS_B64 = 200000, OPSI_T = 0;
  function tanpaAf() { var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); return !!(s && s.kode === 'MTB'); } /* nota-bayung-tanpa-afiliasi-12des */ /* Reza: site Bayung tanpa bengkel terafiliasi */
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
    return '<div class="ntGrup"><label class="lb">' + judul + '</label>'
      + (R.length ? '<select class="isian ntPilihRek" data-rekpil="1"><option value="">Pakai rekening sebelumnya (' + R.length + ')</option>' + R.map(function (r, i) { return '<option value="' + i + '">' + esc(r.teks) + '</option>'; }).join('') + '</select>' : '')
      + '<div class="ntRek">' + tombolPilih('ntBank', 'bank', F.rekBank === 'LAINNYA' ? 'Lainnya' : F.rekBank, 'Bank')
      + '<input class="isian" id="ntNoRek" data-f="rekNo" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="Nomor rekening" value="' + esc(F.rekNo) + '"></div>'
      + (lain ? '<input class="isian kapital" id="ntBankLain" data-f="rekBankLain" placeholder="Nama bank" value="' + esc(F.rekBankLain) + '">' : '')
      + '<input class="isian kapital" id="ntAtasNama" data-f="rekNama" placeholder="Atas nama" value="' + esc(F.rekNama) + '">'
      + (F.rekening && !F.rekNo ? '<div class="kecil">Tersimpan: ' + esc(F.rekening) + '</div>' : '') + '</div>';
  }
  /* v3.23 (Reza 16 Nov 10.40): bengkel = DROPDOWN asli dari daftar server + "➕ Bengkel baru…" (baru muncul kotak ketik); kategori = dropdown SAJA. */
  var BUKAN_BENGKEL = /KWITANSI|\bNOTA\b|PEMBAYARAN|^[^A-Z0-9]*$/; /* entri daftar server yang jelas bukan nama bengkel / toko disembunyikan */
  var KATEGORI0 = { JASA: ['PERBAIKAN', 'STORING', 'BAN', 'KELISTRIKAN', 'SERVIS RUTIN', 'LAS / BODI'], KAS: ['POOL', 'LIGHT VEHICLE', 'ATK', 'KONSUMSI', 'SPAREPART', 'LAIN-LAIN'] };
  function pilihanBengkel(mode2) { /* mode2: 'langsung' (tanpa af) | 'semua' */ var lihat = {}; return daftarBengkel().filter(function (b) { if (mode2 === 'langsung' && b.af && !tanpaAf()) return false; if (BUKAN_BENGKEL.test(b.nama) || lihat[b.nama]) return false; lihat[b.nama] = 1; return true; }).map(function (b) { return b.nama; }); }
  function tokoHtml(judul, mode2, ph) {
    var D = mode2 === 'af' ? afList() : pilihanBengkel(mode2), ada = D.indexOf(hurufBesar(F.toko)) >= 0, baru = mode2 !== 'af' && (!D.length || F.tokoBaru || (F.toko && !ada));
    if (baru) return '<label class="lb" for="ntToko">' + judul + '</label><input class="isian kapital" id="ntToko" data-f="toko" autocomplete="off" placeholder="' + esc(ph) + '" value="' + esc(F.toko) + '">'
      + (D.length ? '<button type="button" class="tKecil" data-n="tokoDaftar" style="margin-top:6px;min-height:38px">Pilih dari daftar (' + D.length + ')</button>' : '');
    return '<label class="lb" for="ntToko">' + judul + '</label>' + tombolPilih('ntToko', 'toko:' + mode2, F.toko, mode2 === 'af' ? 'Pilih bengkel terafiliasi' : 'Pilih bengkel / toko (' + D.length + ')')
      + (mode2 === 'af' && bisaTambahAf() ? '<button type="button" class="tKecil" data-n="tambahAf" style="margin-top:6px;min-height:38px">➕ Tambah bengkel</button>' : ''); /* tambah-bengkel-nota-5des */
  }
  function daftarKat() { var D = daftarKategori(); if (!D.length) D = KATEGORI0[F.jenisNota === 'KAS' ? 'KAS' : 'JASA'].slice(); var k = hurufBesar(F.kategori); if (k && D.indexOf(k) < 0) D.push(k); return D; }
  function kategoriHtml() { return '<label class="lb" for="ntKat">Kategori <span class="kecil">(opsional)</span></label>' + tombolPilih('ntKat', 'kat', F.kategori, 'Pilih kategori'); }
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
    st.textContent = '.ntTAIsi{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px 14px calc(24px + env(safe-area-inset-bottom))}'
      + '.ntTAIsi .isian{display:block;width:100%;max-width:100%;box-sizing:border-box;min-height:50px}.ntTAIsi .lb{display:block;margin:14px 0 6px}'
      + '.ntTAKet{margin:14px 2px 6px;color:var(--redup);font-size:13px;line-height:1.45}.ntTAPesan{min-height:18px;margin:8px 2px;color:#d33;font-weight:700;font-size:13.5px}'
      + '.ntTACek{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 12px;padding:14px;margin-top:4px}.ntTACek b{grid-column:1/-1;font-size:15px}.ntTACek span{color:var(--redup);font-size:13px}.ntTACek strong{font-size:14.5px;word-break:break-word}'
      + '.ntTATombol{display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:6px}.ntTATombol button{min-height:52px;margin:0}';
    document.head.appendChild(st);
  }
  function bukaTambahAf(awal) {
    tutupPemilih(); gayaNota(); gayaTambahAf();
    TA = { nama: hurufBesar(awal), alamat: '', hp: '', tahap: 1, kirim: false, pesan: '' };
    var d = document.createElement('div'); d.className = 'ntLembar ntTA'; lembarPil = d;
    d.addEventListener('click', klikTambahAf);
    document.body.appendChild(d);
    if (window.visualViewport) { d._vv = function () { d.style.height = window.visualViewport.height + 'px'; d.style.top = window.visualViewport.offsetTop + 'px'; }; window.visualViewport.addEventListener('resize', d._vv); d._vv(); }
    gambarTambahAf();
    setTimeout(function () { var i = d.querySelector('[data-ta="nama"]'); if (i) i.focus(); }, 80);
  }
  function bacaTA() { if (!TA || !lembarPil) return; ['nama', 'alamat', 'hp'].forEach(function (k) { var el = lembarPil.querySelector('[data-ta="' + k + '"]'); if (el) TA[k] = el.value; }); }
  function gambarTambahAf() {
    var d = lembarPil; if (!d || !TA) return;
    var h = '<div class="ntLKp"><b>➕ Tambah bengkel terafiliasi</b><button type="button" data-ta-n="tutup">Tutup</button></div><div class="ntTAIsi">';
    if (TA.tahap === 1) {
      h += '<label class="lb" for="ntTANama">Nama bengkel <i class="wajib">wajib</i></label><input class="isian kapital" id="ntTANama" data-ta="nama" maxlength="60" autocomplete="off" autocapitalize="characters" placeholder="mis. BENGKEL LAS SUMBER JAYA" value="' + esc(TA.nama) + '">'
        + '<label class="lb" for="ntTAAlamat">Alamat <span class="kecil">(opsional)</span></label><input class="isian kapital" id="ntTAAlamat" data-ta="alamat" maxlength="150" autocomplete="off" autocapitalize="characters" placeholder="mis. JL. LINTAS PRABUMULIH KM 12" value="' + esc(TA.alamat) + '">'
        + '<label class="lb" for="ntTAHp">No HP <span class="kecil">(opsional)</span></label><input class="isian" id="ntTAHp" data-ta="hp" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="0812xxxxxxxx" value="' + esc(TA.hp) + '">'
        + '<div class="ntTAKet">Bengkel terafiliasi = bengkel tetap, dibayar hari Selasa / Jumat. Bengkel yang ditambah muncul di daftar untuk semua pengawas.</div>'
        + '<div class="ntTAPesan">' + esc(TA.pesan) + '</div>'
        + '<button type="button" class="tUtama" data-ta-n="lanjut">Lanjut</button>';
    } else {
      h += '<div class="kartu ntTACek"><b>Periksa dulu</b><span>Nama bengkel</span><strong>' + esc(TA.namaR) + '</strong>'
        + (TA.alamatR ? '<span>Alamat</span><strong>' + esc(TA.alamatR) + '</strong>' : '') + (TA.hpR ? '<span>No HP</span><strong>' + esc(TA.hpR) + '</strong>' : '') + '</div>'
        + '<div class="ntTAKet">Sesudah ditambah: masuk daftar bengkel terafiliasi (bayar Selasa / Jumat), tidak bisa dipakai lewat Pengajuan langsung, dan namamu dicatat sebagai yang menambah.</div>'
        + '<div class="ntTAPesan">' + esc(TA.pesan) + '</div>'
        + '<div class="ntTATombol"><button type="button" class="tKecil" data-ta-n="ubah"' + (TA.kirim ? ' disabled' : '') + '>‹ Ubah</button><button type="button" class="tUtama" data-ta-n="simpan"' + (TA.kirim ? ' disabled' : '') + '>' + (TA.kirim ? '<span class="putar"></span> Menyimpan...' : 'Ya, tambahkan') + '</button></div>';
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
  function daftarLambung() { var A = (OPSI && (OPSI.lambung || OPSI.unit || OPSI.armada)) || [], lihat = {}; return A.map(function (x) { return hurufBesar(typeof x === 'string' ? x : (x.lambung || x.nama)); }).filter(function (x) { if (!x || lihat[x]) return false; lihat[x] = 1; return true; }); }
  /* v3.24 (Reza 10.51): PEMILIH SENDIRI (lembar penuh + kotak cari) untuk Bengkel / Lambung / Bank / Kategori; "➕ Tambah baru…" untuk bengkel & lambung */
  function tombolPilih(id, kunci, nilai, ph) { return '<button type="button" class="isian ntPilih" id="' + id + '" data-pilih="' + esc(kunci) + '"><span class="' + (nilai ? 'v' : 'ph') + '">' + esc(nilai || ph) + '</span><i>▾</i></button>'; }
  function lambungHtml(key, id, nilai, judul) {
    var D = daftarLambung(), v = hurufBesar(nilai), baru = !D.length || (F.lbBaru && F.lbBaru[key]) || (v && D.indexOf(v) < 0);
    if (baru) return '<label class="lb" for="' + id + '">' + judul + '</label><input class="isian kapital" id="' + id + '" data-f="' + key + '" placeholder="Ketik lambung baru, mis. WHL 1012" autocomplete="off" value="' + esc(nilai) + '">'
      + (D.length ? '<button type="button" class="tKecil" data-n="lbDaftar:' + esc(key) + '" style="margin-top:6px;min-height:38px">Pilih dari daftar (' + D.length + ')</button>' : '');
    return '<label class="lb" for="' + id + '">' + judul + '</label>' + tombolPilih(id, 'lb:' + key, v, 'Pilih lambung (' + D.length + ')');
  }
  var lembarPil = null;
  function tutupPemilih() { if (!lembarPil) return false; var l = lembarPil; lembarPil = null; if (l._vv) window.visualViewport.removeEventListener('resize', l._vv); l.remove(); return true; }
  /** o = {judul, daftar[], nilai, baru:'label tambah' | '', pilih(v), tambah()} */
  function pemilih(o) {
    tutupPemilih(); gayaNota();
    var d = document.createElement('div'); d.className = 'ntLembar'; lembarPil = d;
    d.innerHTML = '<div class="ntLKp"><b>' + esc(o.judul) + '</b><button type="button" data-l="tutup">Tutup</button></div>'
      + '<div class="ntLCari"><input type="search" placeholder="Cari…" autocomplete="off" autocapitalize="characters" enterkeyhint="done"></div><div class="ntLDaftar"></div>';
    var cari = d.querySelector('input'), daf = d.querySelector('.ntLDaftar');
    var gambar = function () {
      var q = String(cari.value || '').toLowerCase().split(/\s+/).filter(Boolean);
      var D = o.daftar.filter(function (x) { var t = String(x).toLowerCase(); return q.every(function (w) { return t.indexOf(w) >= 0; }); });
      daf.innerHTML = D.map(function (x) { return '<button type="button" class="ntLB' + (x === o.nilai ? ' on' : '') + '" data-v="' + esc(x) + '">' + esc(x === 'LAINNYA' && o.lainLabel ? o.lainLabel : x) + (x === o.nilai ? ' <i>✓</i>' : '') + '</button>'; }).join('')
        + (!D.length ? '<div class="ntLKosong">Tidak ada yang cocok' + (o.baru ? '. Pakai tombol di bawah untuk menambah.' : '.') + '</div>' : '')
        + (o.baru ? '<button type="button" class="ntLB baru" data-baru="1">' + esc(o.baru) + '</button>' : '')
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
    if (kunci === 'kat') { pemilih({ judul: 'Kategori ' + (F.jenisNota === 'KAS' ? 'Kas' : 'Jasa'), daftar: [''].concat(daftarKat()).filter(function (x, i) { return i > 0; }), nilai: hurufBesar(F.kategori), baru: '', pilih: function (v) { F.kategori = v; gambarForm(); } }); return; }
    if (kunci === 'bank') { pemilih({ judul: 'Bank', daftar: bankList().concat(['LAINNYA']), lainLabel: 'Lainnya… (ketik nama bank)', nilai: F.rekBank, baru: '', pilih: function (v) { F.rekBank = v; gambarForm(); if (v === 'LAINNYA') setTimeout(function () { var t = document.getElementById('ntBankLain'); if (t) t.focus(); }, 60); } }); return; }
    if (kunci.indexOf('lb:') === 0) {
      var key = kunci.slice(3);
      pemilih({ judul: 'Lambung unit', daftar: daftarLambung(), nilai: hurufBesar(ambilNilai(key)), baru: '➕ Tambah lambung baru…',
        pilih: function (v) { if (F.lbBaru) delete F.lbBaru[key]; setNilai(key, v); if (!/^u\d+:/.test(key)) { var u = unitDari(v); if (u) { var kU = key.replace('lambung', 'unit'), man = key.indexOf(':') > 0 ? F.baris[+key.split(':')[0].slice(1)].unitManual : F.unitManual; if (!man) setNilai(kU, u); } } gambarForm(); },
        tambah: function (q) { F.lbBaru = F.lbBaru || {}; F.lbBaru[key] = true; setNilai(key, q || ''); gambarForm(); } });
    }
  }
  function ambilNilai(key) { if (/^u\d+:/.test(key)) { var pu = key.split(':'); return (F.unitR[+pu[0].slice(1)] || {})[pu[1]]; } if (key.indexOf('b') === 0 && key.indexOf(':') > 0) { var pb = key.split(':'); return (F.baris[+pb[0].slice(1)] || {})[pb[1]]; } return F[key]; }

  function gayaNota() {
    if (document.getElementById('ntGaya322')) return; var st = document.createElement('style'); st.id = 'ntGaya322';
    st.textContent = '.notaForm .isian{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box}'
      + '.notaForm input[type=date].isian{-webkit-appearance:none;appearance:none;min-height:52px;line-height:1.2;text-align:left}'
      + '.notaForm input[type=date]::-webkit-date-and-time-value{text-align:left}'
      + '.notaForm .lb{margin-top:14px;margin-bottom:6px}.notaForm .ntGrup .isian + .isian,.notaForm .ntGrup .ntRek + .isian,.notaForm .ntGrup .isian + .ntRek{margin-top:8px}'
      + '.notaForm .ntRek{display:grid;grid-template-columns:minmax(0,0.9fr) minmax(0,1.4fr);gap:8px}.notaForm .ntRek .isian{margin:0;height:100%;min-height:52px}.notaForm .ntRek{align-items:stretch}.notaForm .ntPilihRek{font-size:14px;margin-bottom:8px}'
      + 'button.isian.ntPilih{display:flex!important}.ntPilih{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;min-height:52px;cursor:pointer;width:100%;max-width:100%;box-sizing:border-box}.ntPilih .ph{color:var(--redup);font-weight:600}.ntPilih .v,.ntPilih .ph{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ntPilih i{font-style:normal;color:var(--redup);flex:none}'
      + '.ntLembar{position:fixed;left:0;right:0;top:0;height:100dvh;z-index:10002;background:var(--latar,#f4f7fb);display:flex;flex-direction:column;padding-top:env(safe-area-inset-top)}'
      + '.ntLKp{display:flex;align-items:center;gap:10px;padding:12px 14px;background:#0f1a2e;color:#fff}.ntLKp b{flex:1;font-size:16px}.ntLKp button{min-height:44px;min-width:80px;border-radius:12px;border:0;background:#fff;color:#0b1a3a;font-weight:800}'
      + '.ntLCari{padding:10px 12px;background:var(--panel,#fff);border-bottom:1px solid var(--garis)}.ntLCari input{width:100%;box-sizing:border-box;min-height:48px;border-radius:12px;border:1.5px solid var(--garis);padding:0 14px;font-size:16px;font-weight:700;background:var(--lembut2,#fff);color:var(--teks);text-transform:uppercase}'
      + '.ntLDaftar{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:6px 10px calc(16px + env(safe-area-inset-bottom))}'
      + '.ntLB{display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;min-height:50px;padding:0 12px;margin:0 0 6px;border-radius:12px;border:1px solid var(--garis);background:var(--panel,#fff);color:var(--teks);font-size:15px;font-weight:700}.ntLB.on{border-color:var(--utama);color:var(--utama)}.ntLB i{font-style:normal}'
      + '.ntLB.baru{border-style:dashed;color:var(--utama);justify-content:center}.ntLKosong{padding:16px;text-align:center;color:var(--redup);font-size:13.5px}.ntLKet{padding:6px 4px 10px;color:var(--redup);font-size:12.5px;text-align:center}';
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
  function lapis(h) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis notaLapis'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('input', ketik); lapisEl.addEventListener('focusout', lepasFokus);
    }
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-n="kembali" aria-label="Kembali">‹</button><div class="nm">Pengawas<b>Nota bengkel</b></div></div>'
      + '<div class="ksnIsi notaIsi"><div class="segmen notaSeg"><button type="button" data-n="tab:daftar" class="' + (tab === 'daftar' ? 'on' : '') + '">' + IK('kotak') + 'Ajuan saya</button><button type="button" data-n="tab:baru" class="' + (tab === 'baru' ? 'on' : '') + '">' + IK('input') + 'Ajukan nota</button></div>' + h + '</div>';
    segarProgres();
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); }

  function buka(ctx, keTab, keMode) {
    CTX = ctx || CTX; if (!boleh()) { CTX.roti('Nota bengkel khusus pengawas.'); return; }
    tab = keTab || 'daftar'; mode = keMode || 'satu'; F = null; lapis('<div class="kecil" style="text-align:center;padding:24px"><span class="putar"></span> Memuat...</div>');
    if (tab === 'daftar') { daftar(); kirimAntrean(); opsiLatar(); return; } /* percepat-app-16nov A3: dulu notaOpsi lalu notaSaya BERURUTAN (5-15 dtk) */
    var siapOpsi = OPSI && (Date.now() - OPSI_T < 5 * 60000 || opsiLatar()) ? Promise.resolve(OPSI) : API.Pusat.notaOpsi(sesi()).then(function (o) {
      if (o && o.login === false) throw new Error('Sesi habis, masuk lagi.');
      if (!o || !o.ok) throw new Error((o && o.pesan) || 'Opsi nota belum tersedia.');
      OPSI = o; OPSI_T = Date.now(); Simpan.taruh('whlNotaOpsi', JSON.stringify(o)); return o;
    }).catch(function (e) { return Simpan.ambil('whlNotaOpsi').then(function (v) { var c = null; try { c = JSON.parse(v || 'null'); } catch (x) { c = null; } if (OPSI) return OPSI; if (c) { OPSI = c; return c; } throw e; }); });
    siapOpsi.then(function () { if (tab === 'baru') { if (F) { simpanIsian(); gambarForm(); } else formBaru(); } else daftar(); kirimAntrean(); }, function (e) {
      lapis('<div class="kartu kosongKm">' + IK('alarm', 'besar') + '<b>Menu nota belum bisa dibuka</b><small>' + esc(e.message) + '</small><button type="button" class="tKecil" data-n="ulangBuka" style="margin-top:10px">Coba lagi</button></div>');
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
  function lupakan() { LIST = null; LIST_AKUN = ''; OPSI = null; OPSI_T = 0; F = null; mengirim = false; tutupPemilih(); tutupRetur(); if (window.WHL_NOTA_EDIT) window.WHL_NOTA_EDIT.tutup(); tutup(); Simpan.taruh('whlNotaOpsi', null); }
  var daftarUrut = 0;
  function pitaSegar() { var el = lapisEl && lapisEl.querySelector('.notaIsi'); if (el && !el.querySelector('.ntSegar')) el.insertAdjacentHTML('afterbegin', '<div class="pitaData ntSegar" style="display:flex;gap:8px;align-items:center"><span class="putar"></span><span>Menyegarkan dari server…</span></div>'); }
  function daftar() {
    tab = 'daftar';
    cekAkun(); var ak = LIST_AKUN, urutD = ++daftarUrut, beres = false; /* v3.43: jawaban untuk akun lain (permintaan lama) dibuang */
    lapis('<div class="kecil" style="text-align:center;padding:20px"><span class="putar"></span> Memuat ajuan...</div>');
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
  function gambarDaftar(A, galat) {
    setTimeout(function () { segarVideo(A); }, 0);
    var h = !fiturBaru() ? '' : '<div class="baris" style="gap:8px;margin-bottom:12px"><button type="button" class="tUtama" data-n="baru:satu" style="margin:0;flex:1">' + IK('input') + ' 1 nota</button><button type="button" class="tUtama notaBanyakT" data-n="baru:banyak" style="margin:0;flex:1">📚 Banyak nota</button></div>';
    if (galat) h += '<div class="pitaData gagal">' + IK('alarm') + '<span>' + esc(galat) + (LIST ? ' Yang tampil daftar terakhir.' : '') + '</span><button type="button" data-n="tab:daftar">Coba lagi</button></div>';
    if (A.length) h += '<h2 class="bagW">Belum terkirim <span>' + A.length + '</span></h2><div class="kartu daftarKm">' + A.map(function (x, i) {
      var nv = jumlahVideo(x), st = x.salah ? '<em class="notaSt merah">Perlu diperbaiki</em>' : '<em class="notaSt kuning">Belum terkirim</em>';
      return '<div class="notaBaris"><div class="tx"><b>' + esc(ringkasAntre(x)) + (nv ? ' · 🎥 ' + nv : '') + '</b><small>' + esc(x.d.masukKe) + (x.salah ? ' · ' + esc(x.salah) : ' · dikirim otomatis saat sinyal ada') + '</small><small data-als="' + esc(x.cid) + '" style="display:block;color:#f59e0b;white-space:normal">' + esc(x.salah ? '' : alasanTeks(x.cid) || (drafLama(x) ? 'Draf lama (' + tglDraf(x.waktu) + '), tidak dikirim otomatis. Ketuk Kirim kalau masih perlu, atau Hapus draf kalau sudah diinput admin.' : '')) + '</small>'
        + '<button type="button" class="tKecil" data-n="hapusAntre:' + i + '" style="margin-top:8px">' + (YAKIN_HAPUS === x.cid ? 'Yakin hapus? Ketuk lagi' : 'Hapus draf') + '</button>'
        + (x.d.nota || [x.d]).map(function (n) { return (n.videoVid || []).map(function (vid) { return '<span class="notaProg" data-prog="' + esc(vid.vid) + '"><i></i><em>menunggu</em></span>'; }) /* fix-nota-macet-16des: dulu objeknya yang tertulis, batang tidak pernah bergerak */.join(''); }).join('') + '</div>' + st
        + (x.salah ? '<button type="button" class="tKecil" data-n="ubahAntre:' + i + '">Perbaiki</button>' : '<button type="button" class="tKecil" data-n="kirimSekarang">Kirim</button>') + '</div>';
    }).join('') + '</div>';
    var L = kelompok(LIST || []);
    h += '<h2 class="bagW">Ajuan saya <span>' + L.length + '</span></h2>';
    h += L.length ? '<div class="kartu notaDaftar">' + L.map(function (G) {
      var x = G[0], w = WARNA[x.status] || ['abu', x.status], vid = G.reduce(function (s, y) { return s + (Array.isArray(y.video) ? y.video.length : Number(y.video) || 0); }, 0), tot = G.reduce(function (s, y) { return s + Number(y.total || 0); }, 0);
      return '<div class="notaKartu ' + w[0] + '"><div class="notaAtas"><b>' + esc(x.toko) + (vid ? ' <span class="notaVidT" title="ada video perbaikan">🎥' + (vid > 1 ? ' ' + vid : '') + '</span>' : '') + '</b><em class="notaSt ' + w[0] + '">' + esc(w[1]) + '</em></div>'
        + (G.length > 1 ? '<div class="notaRinci">' + esc(namaMasuk(x.masukKe)) + ' · <b>' + G.length + ' unit</b> (1 bukti nota)</div>' + G.map(function (y) { return '<div class="kecil notaUraian"><b>' + esc(y.lambung || '-') + '</b>' + (y.uraian ? ' · ' + esc(y.uraian) : '') + ' · ' + rp(y.total) + '</div>'; }).join('')
          : '<div class="notaRinci">' + esc(x.lambung) + (x.unit ? ' · ' + esc(x.unit) : '') + ' · ' + esc(namaMasuk(x.masukKe)) + '</div>')
        + '<div class="notaTotal">' + rp(tot) + '<small>' + esc(x.waktu || '') + ' · ' + esc(G.map(function (y) { return y.id; }).join(', ')) + '</small></div>'
        + (G.length === 1 && x.uraian ? '<div class="kecil notaUraian">' + esc(x.uraian) + '</div>' : '')
        + ((x.status === 'DI-ACC' || x.status === 'MENUNGGU TRANSFER' || x.status === 'DIBAYAR') && x.kode ? '<div class="notaKode">' + IK('centang') + 'Kode nota <b>' + esc(x.kode) + '</b></div>' : '')
        + (x.status === 'MENUNGGU TRANSFER' ? '<div class="kecil" style="margin-top:4px">Tulis kode ini di nota fisik. Admin mentransfer lalu mengunggah bukti.</div>' : '')
        + (x.status === 'DIBAYAR' ? '<div class="kecil" style="margin-top:4px;color:var(--tHijau);font-weight:700">Lunas' + (x.noRef ? ' · ref ' + esc(x.noRef) : '') + (x.dibayarWaktu ? ' · ' + esc(x.dibayarWaktu) : '') + '</div>' : '')
        + returHtml(G, x, tot) + (window.WHL_NOTA_EDIT ? window.WHL_NOTA_EDIT.tombol(G, x) : '') /* nota-edit-ajuan-17nov */
        + (x.status === 'DITOLAK' ? '<div class="notaTolak">' + IK('alarm') + '<span>Alasan: ' + esc(x.alasan || '-') + '</span></div><button type="button" class="tUtama notaUlang" data-n="ulang:' + esc(x.id) + '">' + (x.masukKe === LANGSUNG ? 'Ajukan lagi (kode baru)' : 'Perbaiki &amp; ajukan ulang') + '</button>' : '')
        + (x.status === 'DIBATALKAN' ? '<div class="notaTolak notaBatal">' + IK('alarm') + '<span>' + esc(x.alasan || 'Dibatalkan admin') + '</span></div>' : '')
        + '</div>';
    }).join('') + '</div>' : (R.kosong ? R.kosong('Belum ada ajuan', 'Nota yang kamu ajukan tampil di sini beserta status dari admin.') : '');
    lapis(h);
  }

  /* ---------- nota-retur-16nov: RETUR nota Lunas (spesifikasi Upgrade\nota-retur-16nov\app\SPESIFIKASI-APP.txt; server DASHBOARD pusatNotaRetur, ACC admin di Input DO V310).
     Tombol "↩ Retur" hanya kalau pusatPing memuat pusatNotaRetur; status retur (x.retur dari pusatNotaSaya) tetap ditampilkan. ---------- */
  function returAktif() { return API.Pusat.punya('pusatNotaRetur'); }
  function returDari(G) { var L = [], lihat = {}; G.forEach(function (y) { (Array.isArray(y.retur) ? y.retur : []).forEach(function (r) { var k = r.id || JSON.stringify(r); if (!lihat[k]) { lihat[k] = 1; L.push(r); } }); }); return L; }
  function returSisa(G, tot) { return Math.max(0, tot - returDari(G).filter(function (r) { return r.status === 'DIAJUKAN' || r.status === 'DITERIMA'; }).reduce(function (s, r) { return s + (Number(r.jumlah) || 0); }, 0)); }
  function returHtml(G, x, tot) {
    var L = returDari(G), terima = L.filter(function (r) { return r.status === 'DITERIMA'; }).reduce(function (s, r) { return s + (Number(r.jumlah) || 0); }, 0), h = '';
    if (L.length) h += '<div class="notaRetur">' + L.map(function (r) {
      if (r.status === 'DITERIMA') return '<span class="notaSt hijau">↩ Retur diterima ' + rp(r.jumlah) + (r.tglRetur ? ' · ' + esc(r.tglRetur) : '') + '</span>';
      if (r.status === 'DITOLAK') return '<span class="notaSt merah">↩ Retur ditolak: ' + esc(r.alasanTolak || '-') + '</span>';
      return '<span class="notaSt kuning">↩ Retur diajukan ' + rp(r.jumlah) + '</span>';
    }).join('') + (terima ? '<div class="kecil notaBersih">Nilai bersih <b>' + rp(tot - terima) + '</b></div>' : '') + '</div>';
    if (returAktif() && x.status === 'DIBAYAR' && x.kode && returSisa(G, tot) > 0) h += '<button type="button" class="tKecil notaReturT" data-n="retur:' + esc(x.id) + '">↩ Retur</button>';
    return h;
  }
  var RT = null, rtEl = null;
  function gayaRetur() {
    if (document.getElementById('notaReturGaya')) return; var st = document.createElement('style'); st.id = 'notaReturGaya';
    st.textContent = '.notaRetur{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.notaRetur .notaSt{white-space:normal;text-align:left}.notaBersih{flex-basis:100%;margin-top:2px}.notaReturT{margin-top:10px;width:100%}'
      + '.rtLapis .ksnIsi{padding-bottom:40px}.rtInfo{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:13.5px}.rtInfo span{color:var(--redup)}.rtInfo b{text-align:right}'
      + '.rtAlasan{text-transform:uppercase;min-height:80px;resize:vertical}.rtFoto{display:flex;gap:8px;margin-top:6px}.rtFoto .notaTambah{flex:1}.rtPra{position:relative;margin-top:8px}.rtPra img{width:100%;max-height:260px;object-fit:contain;border-radius:14px;background:var(--panel2)}.rtPra button{position:absolute;top:8px;right:8px;width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff}';
    document.head.appendChild(st);
  }
  function tutupRetur() { if (!rtEl) return false; var d = rtEl; rtEl = null; RT = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bukaRetur(id) {
    var x = (LIST || []).filter(function (y) { return y.id === id; })[0]; if (!x) return;
    var G = (LIST || []).filter(function (y) { return x.grup ? y.grup === x.grup : y.id === x.id; }), tot = G.reduce(function (s, y) { return s + Number(y.total || 0); }, 0), sisa = returSisa(G, tot);
    if (sisa <= 0) { CTX.roti('Nilai nota ini sudah habis diretur.'); return; }
    gayaRetur(); tutupRetur();
    RT = { id: G[0].id, x: x, tot: tot, sisa: sisa, jumlah: sisa, alasan: '', foto: '', cid: 'r' + idAcak(), kirim: false, pesan: '' };
    rtEl = document.createElement('div'); rtEl.className = 'lapis ksnLapis rtLapis'; document.body.appendChild(rtEl);
    requestAnimationFrame(function () { if (rtEl) rtEl.classList.add('tampil'); });
    rtEl.addEventListener('click', klikRetur); rtEl.addEventListener('change', ubahRetur);
    rtEl.addEventListener('focusout', function (ev) { var e = ev.target; if (!RT) return; if (e.id === 'rtJumlah') { RT.jumlah = angka(e.value); e.value = RT.jumlah ? rp(RT.jumlah) : ''; } if (e.id === 'rtAlasan') { RT.alasan = e.value.toUpperCase().replace(/\s+/g, ' ').trim(); e.value = RT.alasan; } });
    gambarRetur(); R.bunyi('sheet');
  }
  function gambarRetur() {
    if (!rtEl || !RT) return; var x = RT.x;
    rtEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-r="tutup" aria-label="Kembali">‹</button><div class="nm">' + esc(x.kode || 'Nota bengkel') + '<b>↩ Retur nota</b></div></div>'
      + '<div class="ksnIsi notaIsi"><div class="kartu rtInfo"><span>Bengkel</span><b>' + esc(x.toko || '-') + '</b><span>Nilai nota</span><b>' + rp(RT.tot) + '</b><span>Bisa diretur</span><b>' + rp(RT.sisa) + '</b></div>'
      + '<label class="lb" for="rtJumlah">Jumlah retur (Rp) <i class="wajib">wajib</i></label><input class="isian" id="rtJumlah" inputmode="numeric" value="' + (RT.jumlah ? rp(RT.jumlah) : '') + '">'
      + '<label class="lb" for="rtAlasan">Alasan retur <i class="wajib">wajib</i></label><textarea class="isian rtAlasan" id="rtAlasan" maxlength="300" placeholder="MIS. BARANG TIDAK SESUAI, DIKEMBALIKAN KE TOKO">' + esc(RT.alasan) + '</textarea>'
      + '<label class="lb">Foto bukti retur <i class="wajib">wajib</i></label>'
      + (RT.foto ? '<div class="rtPra"><img src="' + RT.foto + '" alt="Foto bukti retur"><button type="button" data-r="hapusFoto" aria-label="Hapus foto">✕</button></div>'
        : '<div class="rtFoto"><label class="notaTambah notaKamera">' + IK('absen') + '<small>📷 Kamera</small><input type="file" accept="image/*" capture="environment" data-rtfoto="1" hidden></label><label class="notaTambah notaGaleri">' + IK('kotak') + '<small>🖼️ Galeri</small><input type="file" accept="image/*" data-rtfoto="1" hidden></label></div>')
      + '<div class="pesan" id="rtPesan">' + esc(RT.pesan) + '</div><button type="button" class="tUtama" data-r="kirim"' + (RT.kirim ? ' disabled' : '') + '>' + (RT.kirim ? '<span class="putar"></span> Mengirim...' : 'Kirim retur') + '</button>'
      + '<div class="kecil" style="margin-top:10px;text-align:center">Retur dicek & di-ACC admin. Kalau diterima, nilai nota berkurang.</div></div>';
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
    if (j > RT.sisa) { pesanRetur('Jumlah retur maksimal ' + rp(RT.sisa) + '.'); R.bunyi('gagal'); return; }
    if (!RT.alasan) { pesanRetur('Isi alasan retur.'); R.bunyi('gagal'); return; }
    if (!RT.foto) { pesanRetur('Lampirkan foto bukti retur.'); R.bunyi('gagal'); return; }
    RT.kirim = true; RT.pesan = ''; gambarRetur(); var aku = RT;
    API.Pusat.panggil('pusatNotaRetur', [sesi().tokenPusat, { id: RT.id, jumlah: j, alasan: RT.alasan, foto: RT.foto, cid: RT.cid }], 90000).then(function (h) {
      if (RT !== aku) return; RT.kirim = false;
      if (h && h.ok) { if (API.Pusat.lupakanSimpanan) API.Pusat.lupakanSimpanan(); tutupRetur(); R.bunyi('sukses'); R.getar('sukses'); CTX.roti('Retur terkirim, menunggu ACC admin'); if (lapisEl) daftar(); return; }
      gambarRetur(); pesanRetur(h && h.login === false ? 'Sesi habis, masuk lagi.' : ((h && h.pesan) || 'Retur ditolak server.')); R.bunyi('gagal');
    }, function () { if (RT !== aku) return; RT.kirim = false; gambarRetur(); pesanRetur('Koneksi putus. Ketuk Kirim retur lagi (tidak akan tercatat dobel).'); R.bunyi('gagal'); }); /* cid sama -> server tidak menyimpan dobel */
  }
  function klikRetur(ev) {
    var b = ev.target.closest('[data-r]'); if (!b || !RT) return; var n = b.getAttribute('data-r');
    if (n === 'tutup') { R.bunyi('tutup'); tutupRetur(); } else if (n === 'hapusFoto') { bacaIsianRetur(); RT.foto = ''; gambarRetur(); } else if (n === 'kirim' && !RT.kirim) kirimRetur();
  }

  /** ajuan dengan grup sama (1 bukti nota beberapa unit) dijadikan 1 kartu; urutan dipertahankan */
  function kelompok(L) { var out = [], idx = {}; L.forEach(function (x) { var k = x.grup ? 'g:' + x.grup : 'i:' + x.id; if (idx[k] == null) { idx[k] = out.length; out.push([]); } out[idx[k]].push(x); }); return out; }

  /* ---------- form ---------- */
  function unitKosong() { return { lambung: '', uraian: '', total: 0 }; }
  function barisKosong() { return { tglNota: hariIni(), lambung: '', unit: '', uraian: '', total: 0, foto: [], wa: [], video: [], unitManual: false }; }
  /* nota-banyak-bukti-18nov: tiap nota di mode Banyak punya "Bukti pengerjaan / barang" sendiri (wajib), hanya kalau server sudah mendukung (pusatNotaOpsi.buktiPerNota) */
  function buktiNota() { return !!(OPSI && OPSI.buktiPerNota); }
  function formBaru(isi, keMode) {
    tab = 'baru'; if (keMode) mode = keMode;
    F = Object.assign({ masukKe: adaLangsung() ? LANGSUNG : BENGKEL, kategori: '', kerja: [], unitR: [unitKosong()], rekBank: '', rekBankLain: '', rekNo: '', rekNama: '', jenisNota: 'JASA', tglNota: hariIni(), lambung: '', unit: '', toko: '', rekening: '', hariBayar: '', uraian: '', total: 0, keperluan: '', foto: [], wa: [], ba: [], video: [], baris: [barisKosong()] }, isi || {});
    if (F.masukKe === LANGSUNG && !adaLangsung()) F.masukKe = BENGKEL;
    if (F.masukKe === BENGKEL && tanpaAf()) F.masukKe = LANGSUNG; /* nota-bayung-tanpa-afiliasi-12des */
    if (!Array.isArray(F.unitR) || !F.unitR.length) F.unitR = [unitKosong()];
    gambarForm();
  }
  function pilih(nama, nilai, label) { return '<button type="button" class="' + (F[nama] === nilai ? 'on' : '') + '" data-n="set:' + nama + ':' + nilai + '">' + label + '</button>'; }
  /* lampiran foto: tempat = 'foto' | 'wa' | 'ba' | 'b3:foto' (baris 3) */
  function ambilTempat(t) { if (t.indexOf('b') === 0 && t.indexOf(':') > 0) { var p = t.split(':'); return F.baris[+p[0].slice(1)][p[1]]; } return F[t]; }
  function taruhTempat(t, v) { if (t === 'kerja') { F.kerja = v; return; } if (t.indexOf('b') === 0 && t.indexOf(':') > 0) { var p = t.split(':'); F.baris[+p[0].slice(1)][p[1]] = v; } else F[t] = v; }
  function lampiran(tempat, judul, wajib) {
    var L = ambilTempat(tempat) || [], maks = (OPSI && OPSI.maksFoto) || 3;
    return '<label class="lb">' + judul + (wajib ? ' <i class="wajib">wajib</i>' : '') + ' <span class="kecil">(' + L.length + '/' + maks + ')</span></label><div class="notaFoto">'
      + L.map(function (d, i) { return '<span><img src="' + d + '" alt=""><button type="button" data-n="hapusFoto:' + tempat + ':' + i + '" aria-label="Hapus foto">✕</button></span>'; }).join('')
      + (L.length < maks ? '<label class="notaTambah notaKamera">' + IK('absen') + '<small>📷 Kamera</small><input type="file" accept="image/*" capture="environment" data-foto="' + tempat + '" hidden></label>'
        + '<label class="notaTambah notaGaleri">' + IK('kotak') + '<small>🖼️ Galeri</small><input type="file" accept="image/*" multiple data-foto="' + tempat + '" hidden></label>' : '') + '</div>';
  }
  function bagianVideo(tempat) {
    var L = ambilTempat(tempat) || [];
    return '<label class="lb">Video perbaikan <span class="kecil">(' + L.length + '/' + MAKS_VIDEO_NOTA + ', maks 50 MB / ±2 menit)</span></label><div class="notaVid">'
      + L.map(function (v, i) { return '<div class="notaVidK"><video src="' + (VURL[v.vid] || '') + '" muted playsinline preload="metadata"></video><div class="tx"><b>🎥 ' + esc(v.nama) + '</b><small>' + mb(v.ukuran) + (v.dur ? ' · ' + Math.round(v.dur) + ' dtk' : '') + '</small><span class="notaProg" data-prog="' + v.vid + '"><i></i><em>belum diunggah</em></span></div><button type="button" class="tKecil" data-n="hapusVideo:' + tempat + ':' + i + '" aria-label="Hapus video">✕</button></div>'; }).join('')
      + (L.length < MAKS_VIDEO_NOTA ? '<div class="notaVidTombol"><label class="tKecil">' + IK('absen') + ' Rekam video<input type="file" accept="video/*" capture="environment" data-video="' + tempat + '" hidden></label><label class="tKecil">' + IK('kotak') + ' Dari galeri<input type="file" accept="video/*" data-video="' + tempat + '" hidden></label></div>' : '')
      + '</div>';
  }
  function bersama(b, af) {
    return '<div class="segmen notaJenis"' + (adaLangsung() && !tanpaAf() ? ' style="grid-template-columns:repeat(3,1fr)"' : '') + '>' + (adaLangsung() ? pilih('masukKe', LANGSUNG, '💸 Langsung') : '') + (tanpaAf() ? '' : pilih('masukKe', BENGKEL, IK('monitor') + (adaLangsung() ? 'Terafiliasi' : 'Bengkel terafiliasi'))) + pilih('masukKe', AJU, IK('dokumen') + 'Pengajuan &gt; 3 jt') + '</div>'
      + (F.masukKe === LANGSUNG ? '' : '<div class="kecil" style="margin:-4px 2px 6px">' + (b ? 'Bengkel tetap, dibayar hari Selasa / Jumat.' : 'Nota di atas Rp 3 juta: wajib keperluan, berita acara (BA), dan foto nota.') + '</div>'
      + '<label class="lb">Jenis nota</label><div class="segmen kecilSeg">' + pilih('jenisNota', 'JASA', 'Jasa') + pilih('jenisNota', 'KAS', 'Kas') + '</div>'
      + (b ? tokoHtml('Bengkel <i class="wajib">wajib</i>', 'af', '')
        + rekeningHtml('Rekening <span class="kecil">(opsional)</span>')
        + '<label class="lb">Hari bayar <i class="wajib">wajib</i></label><div class="segmen kecilSeg">' + pilih('hariBayar', 'SELASA', 'Selasa') + pilih('hariBayar', 'JUMAT', 'Jumat') + '</div>'
        : tokoHtml('Vendor <i class="wajib">wajib</i>', 'semua', 'Ketik nama vendor / toko baru')
        + '<label class="lb" for="ntKep">Keperluan / alasan <i class="wajib">wajib</i></label><textarea class="isian bnrTA" id="ntKep" data-f="keperluan" rows="3" placeholder="Kenapa perlu pengajuan ini">' + esc(F.keperluan) + '</textarea>'));
  }
  function lbUnit(idL, idU, fL, fU, vL, vU) {
    return '<div class="baris"><div style="flex:1.2;min-width:0">' + lambungHtml(fL, idL, vL, 'Lambung') + '</div>'
      + '<div style="flex:1;min-width:0"><label class="lb" for="' + idU + '">Unit</label><input class="isian kapital" id="' + idU + '" data-f="' + fU + '" placeholder="otomatis" value="' + esc(vU) + '"></div></div>';
  }

  function formLangsung(dl) {
    var lab = (OPSI && OPSI.labelMasuk && OPSI.labelMasuk[LANGSUNG]) || 'Pengajuan langsung (bayar langsung / bengkel luar)', sub = F.unitR.reduce(function (s, u) { return s + Number(u.total || 0); }, 0), mx = maksUnit(), kas = F.jenisNota === 'KAS';
    var h = '<div class="kartu notaForm">' + bersama(false, [])
      + '<div class="kecil" style="margin:-4px 2px 6px">' + esc(lab) + '. Kode nota langsung dibuat server saat dikirim; admin tinggal transfer + unggah bukti.</div>'
      + '<label class="lb">Jenis nota</label><div class="segmen kecilSeg">' + pilih('jenisNota', 'JASA', 'Jasa') + pilih('jenisNota', 'KAS', 'Kas') + '</div>'
      + '<label class="lb" for="ntTgl">Tanggal nota</label><input class="isian" type="date" id="ntTgl" data-f="tglNota" value="' + esc(F.tglNota) + '">'
      + tokoHtml('Bengkel / toko <i class="wajib">wajib</i>', 'langsung', 'Ketik nama bengkel / toko baru')
      + rekeningHtml('Rekening <span class="kecil">(opsional, untuk admin transfer)</span>')
      + kategoriHtml()
      + '</div>' + dl
      + F.unitR.map(function (u, i) {
        return '<div class="kartu notaForm notaUnitK"><div class="notaAtas"><b>Unit ' + (i + 1) + '</b>' + (F.unitR.length > 1 ? '<button type="button" class="tKecil notaHapusB" data-n="hapusUnit:' + i + '">Hapus</button>' : '') + '</div>'
          + lambungHtml('u' + i + ':lambung', 'ntUL' + i, u.lambung, 'Lambung' + (kas ? ' <span class="kecil">(boleh kosong untuk nota kas)</span>' : ' <i class="wajib">wajib</i>'))
          + '<label class="lb" for="ntUU' + i + '">Uraian <i class="wajib">wajib</i></label><textarea class="isian bnrTA kapital" id="ntUU' + i + '" data-f="u' + i + ':uraian" rows="2" placeholder="Pekerjaan, pisah koma. mis. TAMBAL BAN DALAM, BONGKAR PASANG">' + esc(u.uraian) + '</textarea>'
          + '<label class="lb" for="ntUT' + i + '">Total <i class="wajib">wajib</i></label><input class="isian notaRp" id="ntUT' + i + '" data-f="u' + i + ':total" inputmode="numeric" placeholder="Rp 0" value="' + (u.total ? rp(u.total) : '') + '"></div>';
      }).join('')
      + (F.unitR.length < mx ? '<button type="button" class="tKecil notaTambahB" data-n="tambahUnit">➕ Unit lain di nota yang sama</button>' : '')
      + '<div class="kartu notaSub"><span>' + F.unitR.length + ' unit · 1 bukti nota</span><b id="ntSub">' + rp(sub) + '</b></div>'
      + '<div class="kartu notaForm">' + lampiran('foto', 'Foto nota', true) + lampiran('kerja', 'Foto bukti pengerjaan', true) + (fiturBaru() ? bagianVideo('video') : '')
      + '<label class="lb" for="ntKep">Catatan <span class="kecil">(opsional)</span></label><textarea class="isian bnrTA" id="ntKep" data-f="keperluan" rows="2" placeholder="Catatan untuk admin">' + esc(F.keperluan) + '</textarea>'
      + '<div class="pesan" id="ntPesan"></div><button type="button" class="tUtama" data-n="kirim"' + (mengirim ? ' disabled' : '') + '>' + (mengirim ? '<span class="putar"></span> Mengirim...' : 'Kirim & buat kode nota') + '</button>'
      + '<div class="kecil" style="text-align:center;margin-top:8px">1 nota = 1 uraian + 1 total per unit (tanpa rincian barang). Kalau sinyal putus, ajuan disimpan di HP dan dikirim otomatis (kode nota muncul di Ajuan saya).</div></div>';
    return h;
  }
  function gambarForm() {
    gayaNota(); var b = F.masukKe === BENGKEL, af = ((OPSI && OPSI.bengkelAf) || []).map(hurufBesar); daftarBengkel().forEach(function (x) { if (x.af && af.indexOf(x.nama) < 0) af.push(x.nama); }); /* REVISI: bengkel af:true ikut */
    if (F.masukKe === LANGSUNG && adaLangsung()) { mode = 'satu'; lapis(formLangsung('<datalist id="ntLbDaftar">' + ((OPSI && OPSI.lambung) || []).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>')); return; }
    var dl = '<datalist id="ntLbDaftar">' + ((OPSI && OPSI.lambung) || []).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>';
    if (!fiturBaru()) mode = 'satu';
    var h = !fiturBaru() ? '' : '<div class="segmen notaMode"><button type="button" class="' + (mode === 'satu' ? 'on' : '') + '" data-n="mode:satu">1 nota</button><button type="button" class="' + (mode === 'banyak' ? 'on' : '') + '" data-n="mode:banyak">📚 Banyak nota</button></div>';
    if (mode === 'banyak') {
      var sub = F.baris.reduce(function (s, n) { return s + Number(n.total || 0); }, 0);
      h += '<div class="kartu notaForm"><b class="notaJudulB">Isian bersama</b>' + bersama(b, af) + (b ? '' : lampiran('ba', 'Berita acara (BA)', true)) + '</div>' + dl
        + F.baris.map(function (n, i) {
          var kurangB = buktiNota() && F.cekBukti && !(n.wa || []).length; /* nota-banyak-bukti-18nov */
          return '<div class="kartu notaForm notaBarisK' + (kurangB ? ' notaKurang" style="box-shadow:0 0 0 2px var(--tMerah)' : '') + '"><div class="notaAtas"><b>Nota ' + (i + 1) + '</b>' + (F.baris.length > 1 ? '<button type="button" class="tKecil notaHapusB" data-n="hapusBaris:' + i + '">Hapus</button>' : '') + '</div>'
            + '<label class="lb">Tanggal nota</label><input class="isian" type="date" data-f="b' + i + ':tglNota" value="' + esc(n.tglNota) + '">'
            + lbUnit('ntLb' + i, 'ntUnit' + i, 'b' + i + ':lambung', 'b' + i + ':unit', n.lambung, n.unit)
            + '<label class="lb">Uraian</label><textarea class="isian bnrTA" data-f="b' + i + ':uraian" rows="2" placeholder="Barang / pekerjaan">' + esc(n.uraian) + '</textarea>'
            + '<label class="lb">Total <i class="wajib">wajib</i></label><input class="isian notaRp" data-f="b' + i + ':total" inputmode="numeric" placeholder="Rp 0" value="' + (n.total ? rp(n.total) : '') + '">'
            + lampiran('b' + i + ':foto', 'Foto nota', !b)
            + (buktiNota() ? lampiran('b' + i + ':wa', 'Bukti pengerjaan / barang', true) + (kurangB ? '<div class="kecil notaKurangB" style="color:var(--tMerah);font-weight:700;margin:-2px 2px 6px">Nota ' + (i + 1) + ' belum ada bukti pengerjaan / barang.</div>' : '') : '') /* nota-banyak-bukti-18nov */
            + bagianVideo('b' + i + ':video') + '</div>';
        }).join('')
        + '<button type="button" class="tKecil notaTambahB" data-n="tambahBaris">+ Nota berikutnya</button>'
        + '<div class="kartu notaSub"><span>' + F.baris.length + ' nota</span><b id="ntSub">' + rp(sub) + '</b></div>'
        + '<div class="pesan" id="ntPesan"></div><button type="button" class="tUtama" data-n="kirim"' + (mengirim ? ' disabled' : '') + '>' + (mengirim ? '<span class="putar"></span> Mengirim...' : 'Kirim ' + F.baris.length + ' nota ke admin') + '</button>'
        + '<div class="kecil" style="text-align:center;margin:8px 0 20px">Video diunggah dulu (bisa lanjut kalau sinyal putus), lalu semua nota dikirim. Kiriman besar dipecah otomatis.</div>';
      lapis(h); return;
    }
    h += (F.idUlang ? '<div class="pitaData">' + IK('alarm') + '<span>Memperbaiki ajuan ' + esc(F.idUlang) + '. Lampirkan ulang foto, lalu kirim.</span></div>' : '')
      + '<div class="kartu notaForm">' + bersama(b, af)
      + '<label class="lb" for="ntTgl">Tanggal nota</label><input class="isian" type="date" id="ntTgl" data-f="tglNota" value="' + esc(F.tglNota) + '">'
      + lbUnit('ntLb', 'ntUnit', 'lambung', 'unit', F.lambung, F.unit) + dl
      + '<label class="lb" for="ntUraian">Uraian</label><textarea class="isian bnrTA" id="ntUraian" data-f="uraian" rows="3" placeholder="Barang / pekerjaan">' + esc(F.uraian) + '</textarea>'
      + '<label class="lb" for="ntTotal">Total <i class="wajib">wajib</i></label><input class="isian notaRp" id="ntTotal" data-f="total" inputmode="numeric" placeholder="Rp 0" value="' + (F.total ? rp(F.total) : '') + '"><div class="kecil" id="ntTerbilang">' + (F.total > 3000000 && b ? '<b style="color:var(--tKuning)">Total di atas Rp 3 juta: biasanya lewat Pengajuan &gt; 3 jt.</b>' : '') + '</div>'
      + lampiran('foto', 'Foto nota', !b) + lampiran('wa', 'Bukti pengerjaan / barang', false) + (b ? '' : lampiran('ba', 'Berita acara (BA)', true)) + (fiturBaru() ? bagianVideo('video') : '')
      + '<div class="pesan" id="ntPesan"></div><button type="button" class="tUtama" data-n="kirim"' + (mengirim ? ' disabled' : '') + '>' + (mengirim ? '<span class="putar"></span> Mengirim...' : 'Kirim ke admin') + '</button>'
      + '<div class="kecil" style="text-align:center;margin-top:8px">Admin di Input DO memberi kode nota (ACC) atau menolak dengan alasan. Kalau sinyal putus, ajuan disimpan di HP dan dikirim otomatis.</div></div>';
    lapis(h);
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
      if (F.masukKe === LANGSUNG) { var su = document.getElementById('ntSub'); if (su) su.textContent = rp(F.unitR.reduce(function (a, u) { return a + Number(u.total || 0); }, 0)); return; }
      if (mode === 'banyak') { var s = document.getElementById('ntSub'); if (s) s.textContent = rp(F.baris.reduce(function (a, n) { return a + Number(n.total || 0); }, 0)); }
      else { var t = document.getElementById('ntTerbilang'); if (t) t.innerHTML = F.total ? rp(F.total) + (F.total > 3000000 && F.masukKe === BENGKEL ? ' · <b style="color:var(--tKuning)">di atas Rp 3 juta: biasanya lewat Pengajuan &gt; 3 jt</b>' : '') : ''; }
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
    if (!String(n.lambung || '').trim()) return label + 'isi lambung unit.';
    if (!(Number(n.total) > 0)) return label + 'isi total nota.';
    if (!b && !(n.foto || []).length) return label + 'lampirkan foto nota.';
    return '';
  }
  function sama(a, b2) { var n = function (t) { return String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }; return n(a) && n(a) === n(b2); }
  function periksaRek() {
    var no = String(F.rekNo || '').replace(/\D/g, ''), bank = F.rekBank === 'LAINNYA' ? hurufBesar(F.rekBankLain) : F.rekBank, nm = hurufBesar(F.rekNama);
    if (!no && !bank && !nm) return '';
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
    for (var i = 0; i < F.unitR.length; i++) {
      var u = F.unitR[i], lb = 'Unit ' + (i + 1) + ': ', l = String(u.lambung || '').trim().toUpperCase();
      if (!kas && !l) return lb + 'isi lambung unit.';
      if (l) { if (lihat[l]) return lb + 'lambung ' + l + ' sudah diisi di unit ' + lihat[l] + '.'; lihat[l] = i + 1; }
      if (!String(u.uraian || '').trim()) return lb + 'isi uraian (pekerjaan dipisah koma).';
      if (!(Number(u.total) > 0)) return lb + 'isi total.';
    }
    if (!F.foto.length) return 'Lampirkan foto nota.';
    if (!(F.kerja || []).length) return 'Lampirkan foto bukti pengerjaan.';
    return '';
  }
  function periksa() {
    simpanIsian(); if (F.masukKe === LANGSUNG) return periksaLangsung(); var b = F.masukKe === BENGKEL;
    if (!F.toko.trim()) return b ? 'Pilih bengkel terafiliasi.' : 'Isi nama vendor.';
    if (b && !F.hariBayar) return 'Pilih hari bayar: Selasa atau Jumat.';
    if (b) { var sr2 = periksaRek(); if (sr2) return sr2; }
    if (!b && !F.keperluan.trim()) return 'Isi keperluan / alasan pengajuan.';
    if (!b && !F.ba.length) return 'Lampirkan berita acara (BA).';
    if (mode === 'banyak') { for (var i = 0; i < F.baris.length; i++) { var s = periksaNota(F.baris[i], b, 'Nota ' + (i + 1) + ': '); if (s) return s; }
      if (buktiNota()) { var tanpaB = []; F.baris.forEach(function (n, j) { if (!(n.wa || []).length) tanpaB.push('Nota ' + (j + 1)); }); if (tanpaB.length) { F.cekBukti = true; return 'Lampirkan bukti pengerjaan / barang di ' + tanpaB.join(', ') + '.'; } } /* nota-banyak-bukti-18nov */
      return ''; }
    return periksaNota(F, b, '');
  }
  function vidRingkas(L) { return (L || []).map(function (v) { return { vid: v.vid, nama: v.nama, mime: v.mime, ukuran: v.ukuran }; }); }
  function paketBersama(b) { return { masukKe: F.masukKe, jenisNota: F.jenisNota, toko: F.toko.trim(), rekening: b ? rekeningGabung() : '', rekBank: b ? (F.rekBank === 'LAINNYA' ? hurufBesar(F.rekBankLain) : F.rekBank) : '', rekNo: b ? String(F.rekNo || '').replace(/\D/g, '') : '', rekNama: b ? hurufBesar(F.rekNama) : '', hariBayar: b ? F.hariBayar : '', keperluan: b ? '' : F.keperluan.trim(), wa: F.wa.slice(), ba: b ? [] : F.ba.slice() }; }
  /** -> daftar item antrean (1 untuk "1 nota"; banyak dipecah per kelompok <= ±6 MB foto) */
  function buatItem() {
    var b = F.masukKe === BENGKEL, cid = 'c' + idAcak();
    if (F.masukKe === LANGSUNG) {
      var dl2 = { masukKe: LANGSUNG, jenisNota: F.jenisNota, tglNota: F.tglNota, toko: namaResmi(F.toko), rekening: rekeningGabung(), rekBank: F.rekBank === 'LAINNYA' ? hurufBesar(F.rekBankLain) : F.rekBank, rekNo: String(F.rekNo || '').replace(/\D/g, ''), rekNama: hurufBesar(F.rekNama), kategori: String(F.kategori || '').trim().toUpperCase(), keperluan: F.keperluan.trim(),
        unitRinci: F.unitR.map(function (u) { return { lambung: String(u.lambung || '').trim().toUpperCase(), uraian: String(u.uraian || '').toUpperCase().replace(/\s+/g, ' ').trim(), total: Number(u.total) }; }),
        foto: F.foto.slice(), kerja: (F.kerja || []).slice(), wa: [], videoVid: vidRingkas(F.video), cid: cid };
      return [{ cid: cid, jenis: 'satu', waktu: Date.now(), d: dl2 }];
    }
    if (mode !== 'banyak') {
      var d = Object.assign(paketBersama(b), { tglNota: F.tglNota, lambung: F.lambung.trim().toUpperCase(), unit: (F.unit || '').trim().toUpperCase(), uraian: F.uraian.trim(), total: Number(F.total), foto: F.foto.slice(), videoVid: vidRingkas(F.video), cid: cid });
      if (F.idUlang) d.idUlang = F.idUlang;
      return [{ cid: cid, jenis: 'satu', waktu: Date.now(), d: d }];
    }
    var dasar = paketBersama(b); dasar.wa = []; /* v3.35: Banyak nota tanpa screenshot WA bersama (bukti ada di tiap nota) */
    var perNota = buktiNota(); if (perNota) dasar.buktiPerNota = true; /* nota-banyak-bukti-18nov */
    var ukDasar = dasar.wa.concat(dasar.ba).reduce(function (s, x) { return s + x.length; }, 0), kel = [], kini = [], uk = ukDasar;
    F.baris.forEach(function (n, i) {
      var r = { tglNota: n.tglNota, lambung: String(n.lambung).trim().toUpperCase(), unit: String(n.unit || '').trim().toUpperCase(), uraian: String(n.uraian || '').trim(), total: Number(n.total), kode: '', foto: n.foto.slice(), videoVid: vidRingkas(n.video), _baris: i + 1 };
      if (perNota) r.wa = (n.wa || []).slice(); /* nota-banyak-bukti-18nov */
      var ukR = r.foto.concat(r.wa || []).reduce(function (s, x) { return s + x.length; }, 0);
      if (kini.length && uk + ukR > ((window.WHL_KONFIG && window.WHL_KONFIG.BATAS_KIRIM_NOTA) || BATAS_KIRIM)) { kel.push(kini); kini = []; uk = ukDasar; }
      kini.push(r); uk += ukR;
    });
    if (kini.length) kel.push(kini);
    return kel.map(function (rows, g) { var c = cid + '-' + (g + 1); return { cid: c, jenis: 'banyak', waktu: Date.now(), kelompok: (g + 1) + '/' + kel.length, d: Object.assign({}, dasar, { nota: rows, cid: c }) }; });
  }
  function kirim() {
    var salah = periksa(), p = document.getElementById('ntPesan');
    if (salah) { if (mode === 'banyak' && F.cekBukti && F.masukKe !== LANGSUNG) { gambarForm(); p = document.getElementById('ntPesan'); var kb = /^Lampirkan bukti pengerjaan/.test(salah) && lapisEl && lapisEl.querySelector('.notaKurang'); if (kb) kb.scrollIntoView({ block: 'start', behavior: 'smooth' }); } /* nota-banyak-bukti-18nov */
      if (p) p.textContent = salah; R.bunyi('gagal'); R.getar('awas'); return; }
    var items = buatItem(); mengirim = true; gambarForm();
    antre().then(function (A) { return taruhAntre(A.concat(items)); }).then(function () {
      var hasil = []; return items.reduce(function (pr, it) { return pr.then(function () { return kirimSatu(it).then(function (h) { hasil.push({ it: it, h: h }); }); }); }, Promise.resolve()).then(function () { return hasil; });
    }).then(function (hasil) {
      mengirim = false;
      var ok = hasil.filter(function (x) { return x.h.ok; }), tolak2 = hasil.filter(function (x) { return x.h.ditolak; }), tunda = hasil.filter(function (x) { return x.h.tunda; });
      var ids = [].concat.apply([], ok.map(function (x) { return [].concat(x.h.id); }));
      var kodeL = ok.length && ok[0].it.d.masukKe === LANGSUNG ? ok[0].h.kode : '';
      if (!tolak2.length && !tunda.length && items[0].d.masukKe === LANGSUNG) { R.sukses({ judul: 'Kode nota: ' + (kodeL || '(lihat Ajuan saya)'), sub: 'Tulis kode ini di nota fisik. Admin mentransfer lalu mengunggah bukti.', rinci: [['Kode nota', kodeL || '-'], ['No. ajuan', ids.join(', ')], ['Bengkel', items[0].d.toko], ['Total', rp(items[0].d.unitRinci.reduce(function (s, u) { return s + u.total; }, 0))]], konfeti: false }); F = null; daftar(); return; }
      if (!tolak2.length && !tunda.length) { R.sukses({ judul: ids.length > 1 ? ids.length + ' nota terkirim' : 'Nota terkirim', sub: 'Menunggu admin memberi kode nota (ACC) atau menolak.', rinci: [['No. ajuan', ids.join(', ')], ['Toko', items[0].d.toko]], konfeti: false }); F = null; daftar(); return; }
      if (tolak2.length && !ok.length && !tunda.length && items.length === 1) { hapusAntre(items[0].cid); gambarForm(); var q = document.getElementById('ntPesan'); if (q) q.textContent = 'Server menolak: ' + tolak2[0].h.pesan; R.bunyi('gagal'); return; }
      CTX.roti((ids.length ? ids.length + ' nota terkirim. ' : '') + (tunda.length ? tunda.length + ' kiriman menunggu sinyal / unggah video (otomatis). ' : '') + (tolak2.length ? tolak2.length + ' kiriman ditolak server, cek "Belum terkirim".' : ''));
      F = null; daftar();
    }).catch(function (e) { mengirim = false; if (!F) return; gambarForm(); var q = document.getElementById('ntPesan'); if (q) q.textContent = 'Gagal menyimpan di HP: ' + (e && e.message); });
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
        if (h && h.ok) { delete ALASAN[item.cid]; return Promise.all(semua.map(function (v) { return vHapus(v.vid).catch(function () { }); })).then(function () { return hapusAntre(item.cid); }).then(function () { return { ok: true, id: h.ids || h.id, kode: h.kode || '', total: h.total }; }); }
        if (h && h.login === false) { catat(item, '', 'sesi habis, masuk lagi (nota tetap tersimpan di HP)'); return { tunda: true }; }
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
      return L.reduce(function (p, x) { return p.then(function () { return kirimSatu(x).then(function (h) { if (h.ok) terkirim += [].concat(h.id).length; else if (h.ditolak) { tolakN++; delete ALASAN[x.cid]; } }); }); }, Promise.resolve()).then(function () {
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
    if (n === 'kembali') { if (tab === 'baru' && F) { simpanIsian(); daftar(); } else tutup(); return; }
    if (n === 'ulangBuka') { buka(CTX, tab, mode); return; }
    if (n.indexOf('tab:') === 0) { var t = n.slice(4); if (t === 'baru') formBaru(); else daftar(); return; }
    if (n.indexOf('baru:') === 0) { formBaru(null, n.slice(5)); return; }
    if (n.indexOf('mode:') === 0) { simpanIsian(); mode = n.slice(5); if (mode === 'banyak' && F.baris.length === 1 && !F.baris[0].lambung && F.lambung) F.baris[0] = { tglNota: F.tglNota, lambung: F.lambung, unit: F.unit, uraian: F.uraian, total: F.total, foto: F.foto.slice(), wa: (F.wa || []).slice(), video: F.video.slice() }; gambarForm(); return; }
    if (n.indexOf('set:') === 0) { simpanIsian(); var p = n.split(':'); if (p[1] === 'jenisNota' && F.jenisNota !== p.slice(2).join(':')) F.kategori = ''; if (p[1] === 'masukKe') F.tokoBaru = false; F[p[1]] = p.slice(2).join(':'); if (p[1] === 'masukKe' && F.masukKe === BENGKEL && F.toko && (OPSI.bengkelAf || []).indexOf(F.toko) < 0) F.toko = ''; gambarForm(); R.getar(); return; }
    if (n.indexOf('hapusFoto:') === 0) { simpanIsian(); var q = n.slice(10), i0 = q.lastIndexOf(':'), tp = q.slice(0, i0); var L0 = ambilTempat(tp); L0.splice(+q.slice(i0 + 1), 1); gambarForm(); return; }
    if (n.indexOf('hapusVideo:') === 0) { simpanIsian(); var qv = n.slice(11), iv = qv.lastIndexOf(':'), tv = qv.slice(0, iv), Lv = ambilTempat(tv), x = Lv.splice(+qv.slice(iv + 1), 1)[0]; if (x) vHapus(x.vid).catch(function () { }); gambarForm(); return; }
    if (n === 'tokoDaftar') { simpanIsian(); F.tokoBaru = false; F.toko = ''; gambarForm(); return; }
    if (n === 'tambahAf') { simpanIsian(); bukaTambahAf(''); return; } /* tambah-bengkel-nota-5des */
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
  function kembali() { if (tutupPemilih()) return true; if (tutupRetur()) return true; if (window.WHL_NOTA_EDIT && window.WHL_NOTA_EDIT.tutup()) return true; /* nota-edit-ajuan-17nov */ if (!lapisEl) return false; if (tab === 'baru' && F) { simpanIsian(); daftar(); } else tutup(); return true; }
  window.WHL_PEMILIH = { buka: pemilih, tutup: tutupPemilih, gaya: gayaNota };
  window.WHL_NOTA = { pasang: function (c) { CTX = c; }, boleh: boleh, buka: buka, kirimAntrean: kirimAntrean, kembali: kembali, pramuat: pramuat, lupakan: lupakan, /* v3.43 */ /* percepat-app-16nov A5 */ _uji: { form: function (isi, m) { formBaru(isi, m); }, isi: function () { return F; } } };
})();
