/* WHL App — DOKUMEN > OFFERING LETTER (khusus pimpinan). dokumen-ol-22des (Sekar, 22 Des 2026).
 * Reza: "masukin jg aja ke app untuk peran pimpinan dokumen offering letter" + "jadi bisa kirim ketika menerima karywan baru".
 * - Menu tampil untuk user.peran === 'pimpinan'. Yang menentukan tetap SERVER (OfferingLetter.gs pusatOfferingLetter menolak peran lain).
 * - RAHASIA: berkas ini TIDAK memuat template, isi surat, nama calon, atau angka gaji (repo publik). Semuanya dari server, cuma di memori, tidak disimpan di HP.
 * - Pratinjau = perintah gambar dari mesin PDF di server (yang dilihat = yang jadi PDF).
 * - App tidak mengirim apa pun ke calon: pimpinan sendiri yang membagikan PDF, lalu menandai statusnya.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, FN = 'pusatOfferingLetter';
  var CTX = null, el = null, SIAPA = '', GEN = 0, D = null, galat = '', memuat = false, sibuk = '', HAL = 'utama', KLIK = null;
  var S = { cari: '', saring: 'semua' }, F = null, U = null, R = null, P = null, SIAP = null, LB = null;
  var NB = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], WARNA = { Draf: 'kuning', Terkirim: 'biru', Diterima: 'hijau', Ditolak: 'merah', Template: 'abu' };
  var LABEL = { tpl: 'Jabatan', nama: 'Nama calon', jabatan: 'Jabatan di surat', divisi: 'Departemen / divisi', atasan: 'Atasan langsung', lokasi: 'Lokasi kerja', mulai: 'Tanggal mulai bekerja', pokok1: 'Gaji pokok tahap 1', pokok2: 'Gaji pokok tahap 2', tanggal: 'Tanggal surat', batas: 'Penawaran berlaku sampai', tglGaji: 'Tanggal gaji dibayar', hrdNama: 'Penanda tangan HRD', sumber: 'Acuan uraian tugas', tahuNama: 'Nama yang mengetahui', tahuJabatan: 'Jabatan yang mengetahui', tugas: 'Uraian tugas' };
  var LANJUTAN = ['jabatan', 'divisi', 'sumber', 'tugas', 'tahuNama', 'tahuJabatan'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function titik(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function angka(v) { return Number(String(v == null ? '' : v).replace(/\D/g, '').slice(0, 10)) || 0; }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); return m ? (+m[3]) + ' ' + NB[+m[2] - 1] + ' ' + m[1] + (m[4] ? ' ' + m[4] + '.' + m[5] : '') : '-'; }
  function acak() { var a = new Uint8Array(10); window.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function salin(o) { return JSON.parse(JSON.stringify(o)); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(s) { return s && s.user ? String(s.idProfil || s.user.nrp || s.user.id || '').toUpperCase() : ''; }
  function boleh(s) { s = s || sesi(); return !!(s && s.user && s.user.peran === 'pimpinan') && !!(API.Pusat.punya && API.Pusat.punya(FN)); }

  /* ---------- server ---------- */
  function panggil(aksi, data, ms) {
    var s = sesi(), g = GEN; if (!s || !s.tokenPusat) return Promise.reject(new Error('Sesi habis. Silakan masuk lagi.'));
    return API.Pusat.panggil(FN, [s.tokenPusat, aksi, data || {}], ms || 45000).then(function (h) {
      if (g !== GEN) throw new Error('Akun berganti.');
      if (h && h.login === false) { bersih(); tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); throw new Error('Sesi habis. Silakan masuk lagi.'); }
      if (h && h.tolak) { bersih(); tutup(); throw new Error(h.pesan || 'Khusus pimpinan.'); }
      if (!h || h.ok !== true) { var e = new Error((h && h.pesan) || 'Server belum menjawab.'); e.h = h || {}; throw e; }
      return h;
    }, function (e) { throw new Error(/failed to fetch|network|load failed/i.test(e.message || '') ? 'Tidak ada sinyal. Isian masih ada, coba lagi.' : e.message || 'Server belum menjawab.'); });
  }
  function muat() {
    var g = GEN; galat = ''; memuat = true; lapis();
    return panggil('awal').then(function (h) { if (g !== GEN) return; memuat = false; D = h; lapis(); }, function (e) { if (g !== GEN) return; memuat = false; galat = e.message; if (D) roti('Daftar belum tersegarkan: ' + galat); lapis(); });
  }
  /** jalankan satu pekerjaan; tombol terkunci selama berjalan, galat selalu tampil di layar */
  function kerja(nama, janji, beres, gagal) {
    var g = GEN; sibuk = nama; galat = ''; lapis();
    janji().then(function (h) { if (g !== GEN) return; sibuk = ''; beres(h); }, function (e) { if (g !== GEN) return; sibuk = ''; if (gagal) gagal(e); else { galat = e.message; roti(e.message); } lapis(); });
  }
  function taruh(x) { if (!D || !x) return; var L = D.list.filter(function (y) { return y.id !== x.id; }); L.unshift(x); D.list = L; if (R && R.data && R.data.id === x.id) R.data = x; }
  function tpl(k) { return ((D && D.template) || []).filter(function (t) { return t.k === k; })[0] || null; }

  /* ---------- gaya ---------- */
  function gaya() {
    if (document.getElementById('olGaya')) return; var st = document.createElement('style'); st.id = 'olGaya';
    st.textContent = '.olLapis .w3-isi{min-width:0;max-width:100%}.olDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px}.olLapis input[type=date].w3-isian{-webkit-appearance:none;appearance:none;line-height:1.5;text-align:left;padding:12px 10px}.olUp{text-transform:uppercase}.olLapis textarea.w3-isian{min-height:190px;resize:vertical;font-weight:500}'
      + '.olJ{display:block;font-size:17px;font-weight:800;margin-bottom:2px}.olKet{font-size:13px;line-height:1.5;color:var(--w3-rd);font-weight:600}.olSal{color:#b01c1c;font-size:13px;font-weight:700;margin:5px 2px 0}html[data-tema="gelap"] .olSal{color:#ff9d92}.olTot{display:flex;justify-content:space-between;gap:10px;margin-top:12px;padding-top:10px;border-top:1.5px dashed var(--w3-gr);font-weight:800;font-size:15px;font-variant-numeric:tabular-nums}'
      + '.olHal{background:#fff;border-radius:6px;box-shadow:0 6px 18px rgba(10,35,85,.22);margin:0 0 14px;overflow:hidden}.olHal svg{display:block;width:100%;height:auto}.olGeser{overflow-x:auto;-webkit-overflow-scrolling:touch}.olGeser.besar .olHal{width:190%}'
      + '.olBr{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--w3-gr)}.olBr:first-of-type{border-top:0}.olBr b{display:block;font-size:14.5px}.olBr small{display:block;font-size:12.5px;color:var(--w3-rd);line-height:1.4}.olTb{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.olLog{font-size:12.5px;line-height:1.55;color:var(--w3-rd);word-break:break-word}'
      + '.olLapis .w3-kecilT{flex:none;white-space:nowrap;word-break:normal;max-width:100%}.olLapis label.w3-kecilT{display:inline-flex;align-items:center;justify-content:center;cursor:pointer}.olLapis .w3-kecilT:disabled{opacity:.5}.olLapis .w3-chips{flex-wrap:wrap}.olBuka{width:100%;min-height:48px;margin-top:4px;font-weight:800;text-align:left!important;display:flex;justify-content:space-between;align-items:center}.olBrk{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;font-size:14px;font-weight:700;word-break:break-word}'
      + '@media(min-width:900px){.olGeser .olHal,.olGeser.besar .olHal{width:100%;max-width:760px;margin-left:auto;margin-right:auto}}';
    document.head.appendChild(st);
  }
  function kotak(h) { return '<div class="w3-kotak" data-w3u>' + h + '</div>'; }
  function tb(aksi, t, mati) { return '<button type="button" class="w3-kecilT" data-k="' + aksi + '"' + (mati || sibuk ? ' disabled' : '') + '>' + esc(t) + '</button>'; }
  function pesanGalat() { return galat ? W.pesan('salah', 'Belum berhasil', esc(galat)) : ''; }
  function judulOl(x) { return x.jenis === 'TEMPLATE' ? x.jabatan : x.nama || 'Calon belum diisi'; }
  function ketOl(x) { return (x.jenis === 'TEMPLATE' ? 'Template' : x.jabatan || '-') + ' · ' + (x.nomor || 'belum bernomor') + ' · ' + tgl(x.tanggal || x.dibuat); }

  /* ---------- daftar ---------- */
  function saringan() {
    var L = D.list, A = L.filter(function (x) { return !x.arsip; }), n = function (f) { return A.filter(f).length; };
    return [['semua', 'Semua', A.length], ['calon', 'Calon', n(function (x) { return x.jenis === 'CALON'; })], ['Draf', 'Draf', n(function (x) { return x.status === 'Draf'; })], ['Terkirim', 'Terkirim', n(function (x) { return x.status === 'Terkirim'; })], ['Diterima', 'Diterima', n(function (x) { return x.status === 'Diterima'; })], ['template', 'Template', n(function (x) { return x.jenis === 'TEMPLATE'; })], ['arsip', 'Arsip', L.length - A.length]];
  }
  function terpilih() {
    var q = S.cari.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return D.list.filter(function (x) {
      if (S.saring === 'arsip' ? !x.arsip : x.arsip) return false; if (S.saring === 'calon' && x.jenis !== 'CALON') return false; if (S.saring === 'template' && x.jenis !== 'TEMPLATE') return false;
      if (/^(Draf|Terkirim|Diterima)$/.test(S.saring) && x.status !== S.saring) return false;
      var t = [x.nama, x.jabatan, x.nomor, x.status, x.jenis, tgl(x.tanggal)].join(' ').toLowerCase(); return q.every(function (k) { return t.indexOf(k) >= 0; });
    });
  }
  function daftarHtml() {
    var L = terpilih();
    if (!D.list.length) return W.kosong({ gambar: 'dokumen', ikon: 'dokumen', judul: 'Belum ada Offering Letter', ket: 'Buat dari template, atau unggah Offering Letter yang sudah jadi.' });
    if (!L.length) return W.kosong({ ikon: 'dokumen', judul: 'Tidak ketemu', ket: 'Tidak ada yang cocok dengan pencarian atau saringan ini.' });
    return L.map(function (x) { return W.kartu({ attr: 'data-k="rinci:' + esc(x.id) + '"', nama: judulOl(x), tanpaFoto: x.jenis === 'TEMPLATE', ket: ketOl(x), lencana: [x.arsip ? 'Arsip' : x.status, x.arsip ? 'abu' : WARNA[x.status]] }); }).join('');
  }
  function isiUtama() {
    return pesanGalat() + '<input class="w3-isian" id="ol_cari" data-c="cari" type="search" autocomplete="off" placeholder="Cari nama, jabatan, atau nomor" aria-label="Cari Offering Letter" value="' + esc(S.cari) + '" style="margin-bottom:12px">'
      + W.chip(saringan().map(function (x) { return { t: x[1], n: x[2], on: S.saring === x[0], attr: 'data-k="saring:' + x[0] + '"' }; })) + '<div id="olDaftar">' + daftarHtml() + '</div>' + '<div class="olTb" style="justify-content:center;margin:6px 0 16px">' + tb('unggah', 'Unggah Offering Letter yang sudah jadi') + '</div>';
  }

  /* ---------- buat ---------- */
  function isiPilih() {
    return '<p class="olKet" style="margin:0 4px 12px">Isi surat mengikuti Offering Letter terakhir (7 Des 2026). Semua isian masih bisa diubah.</p>'
      + W.pilihan(D.template.map(function (t) { return { t: t.n, k: t.isi.pokok1 ? 'Gaji awal dari template' : 'Gaji diisi sendiri', attr: 'data-k="tpl:' + esc(t.k) + '"' }; }), 1);
  }
  function bukaForm(k, x, isi) {
    var t = tpl(k); if (!t && !isi) return;
    var i = isi ? salin(isi) : Object.assign({}, salin(D.bawaan), salin(t.isi), { tpl: k, nama: '', mulai: '', batas: '', tglGaji: '' });
    i.tugas = Array.isArray(i.tugas) ? i.tugas.join('\n') : i.tugas || '';
    F = { id: x ? x.id : '', rev: x ? x.rev : '', nomor: x ? x.nomor : '', versi: x ? x.versi : 0, cid: acak(), isi: i, awal: '', salah: {}, lanjut: false }; F.awal = JSON.stringify(i); galat = ''; HAL = 'form'; lapis();
  }
  function salahHtml(k) { return F.salah[k] ? '<div class="olSal" id="ol_s_' + k + '">' + esc(F.salah[k]) + '</div>' : ''; }
  function inp(k, o) {
    o = o || {}; var v = F.isi[k] == null ? '' : F.isi[k], uang = /^(pokok|tunj)/.test(k);
    return '<div><label class="w3-label" for="ol_' + k + '">' + esc(o.label || LABEL[k]) + '</label><input class="w3-isian' + (o.up ? ' olUp' : '') + (F.salah[k] ? ' salah' : '') + '" id="ol_' + k + '" data-f="' + k + '" type="' + (o.tipe || 'text') + '"' + (uang || o.num ? ' inputmode="numeric"' : '') + ' autocomplete="off" maxlength="' + (o.maks || 160) + '" value="' + esc(uang ? (v ? titik(v) : '') : v) + '" placeholder="' + esc(o.ph || '') + '"' + (F.salah[k] ? ' aria-describedby="ol_s_' + k + '"' : '') + '>' + salahHtml(k) + '</div>';
  }
  function totalHtml(n) { var a = angka(F.isi['pokok' + n]), b = angka(F.isi['tunj' + n]); return 'Rp ' + titik(a + b); }
  function isiForm() {
    var i = F.isi, h = pesanGalat();
    if (F.nomor) h += W.pesan('awas', 'Nomor ' + F.nomor + ' tetap dipakai', F.versi ? 'Menyimpan perubahan membuat versi ' + (F.versi + 1) + '. Versi lama tetap tersimpan.' : 'Nomor sudah dipesan, PDF belum jadi.');
    h += kotak('<b class="olJ">Calon</b><label class="w3-label">Sapaan</label>' + W.chip(['Sdr.', 'Sdri.'].map(function (s) { return { t: s, on: i.sapaan === s, attr: 'data-k="sapaan:' + s + '"' }; })) + inp('nama', { up: 1, maks: 60, ph: 'Nama lengkap sesuai KTP' }) + inp('atasan', { maks: 110, ph: 'mis. Manager Operation' }) + inp('lokasi', { maks: 160 }) + inp('mulai', { tipe: 'date' }));
    h += kotak('<b class="olJ">Tahap 1, 3 bulan pertama</b>' + '<div class="olDua">' + inp('pokok1', { label: 'Gaji pokok (Rp)', ph: 'wajib' }) + inp('tunj1', { label: 'Tunjangan site (Rp)', ph: 'boleh kosong' }) + '</div><div class="olTot"><span>Total per bulan</span><span id="olTot1">' + totalHtml(1) + '</span></div>');
    h += kotak('<b class="olJ">Tahap 2, PKWT 6 bulan</b>' + '<div class="olDua">' + inp('pokok2', { label: 'Gaji pokok (Rp)', ph: 'wajib' }) + inp('tunj2', { label: 'Tunjangan site (Rp)', ph: 'boleh kosong' }) + '</div><div class="olTot"><span>Total per bulan</span><span id="olTot2">' + totalHtml(2) + '</span></div>' + inp('tglGaji', { num: 1, maks: 2, label: 'Gaji dibayar tiap tanggal', ph: '1 sampai 31' }));
    h += kotak('<b class="olJ">Surat</b><div class="olDua">' + inp('tanggal', { tipe: 'date' }) + inp('batas', { tipe: 'date', label: 'Berlaku sampai' }) + '</div>' + inp('hrdNama', { up: 1, maks: 40, ph: 'Nama yang tanda tangan sebagai HRD' }));
    h += kotak('<button type="button" class="olBuka" data-k="lanjutan" aria-expanded="' + F.lanjut + '"><span>Jabatan, uraian tugas & yang mengetahui</span><span>' + (F.lanjut ? 'Tutup' : 'Ubah') + '</span></button>' + (F.lanjut ? inp('jabatan', { maks: 80 }) + inp('divisi', { maks: 90 }) + '<div><label class="w3-label" for="ol_tugas">Uraian tugas (satu baris satu tugas)</label><textarea class="w3-isian' + (F.salah.tugas ? ' salah' : '') + '" id="ol_tugas" data-f="tugas">' + esc(i.tugas) + '</textarea>' + salahHtml('tugas') + '</div>' + inp('sumber', { maks: 80 }) + inp('tahuNama', { up: 1, maks: 40 }) + inp('tahuJabatan', { maks: 50 }) : '<p class="olKet">' + esc(i.jabatan) + ' · mengetahui ' + esc(i.tahuNama) + '</p>'));
    return h;
  }
  function tandaiSalah(L) {
    F.salah = {}; L.forEach(function (x) { if (!F.salah[x[0]]) F.salah[x[0]] = x[1]; }); if (L.some(function (x) { return LANJUTAN.indexOf(x[0]) >= 0; })) F.lanjut = true;
    galat = L.length + ' isian perlu dibetulkan. Yang pertama: ' + L[0][1] + '.'; HAL = 'form'; lapis();
    setTimeout(function () { var e = el && el.querySelector('[data-f="' + L[0][0] + '"]'); if (e) { e.scrollIntoView({ block: 'center' }); try { e.focus({ preventScroll: true }); } catch (x) { /* */ } } }, 380);
  }
  function kosongDulu() {
    var L = []; ['nama', 'atasan', 'lokasi', 'mulai', 'pokok1', 'pokok2', 'tglGaji', 'tanggal', 'batas', 'hrdNama'].concat(LANJUTAN).forEach(function (k) { if (!String(F.isi[k] || '').trim()) L.push([k, LABEL[k] + ' belum diisi']); }); return L;
  }
  function kirimIsi() { return { id: F.id, rev: F.rev, cid: F.cid, isi: F.isi }; }
  /* bersih-bug-23des: kode kiriman sama + isian sudah diubah = server menjawab "sudah tersimpan" dengan isian LAMA. dikirim() mencatat isi tiap percobaan. */
  function dikirim(o, isi) { (o.kirim = o.kirim || []).push(isi); }
  function gagalKirim(o, e) { if (e.h && !/gagal diproses/i.test(e.message || '')) o.kirim.pop(); else o.coba = true; }
  function telanjur(o, h, isi) { return !!h.dobel && o.kirim.some(function (x) { return x !== isi; }); }
  function gagalForm(e) { var h = e.h || {}; if (h.id) { F.id = h.id; F.rev = h.rev; } if (h.kurang && h.kurang.length) return tandaiSalah(h.kurang); galat = e.message; }
  function pratinjau() { var L = kosongDulu(); if (L.length) return tandaiSalah(L); F.salah = {}; kerja('pratinjau', function () { return panggil('pratinjau', kirimIsi(), 60000); }, function (h) { P = { dari: 'form', h: h, besar: false }; HAL = 'lihat'; lapis(); }, gagalForm); }
  function simpanDraf(lalu) { kerja('draf', function () { return panggil('simpan', kirimIsi(), 60000); }, function (h) { taruh(h.data); F = null; roti(h.pesan); HAL = 'utama'; lapis(); if (lalu) lalu(); }, gagalForm); }
  function terbit() {
    var f = F, si = JSON.stringify(F.isi); dikirim(f, si); /* bersih-bug-23des */
    kerja('terbit', function () { return panggil('terbit', kirimIsi(), 90000); }, function (h) {
      if (F === f && telanjur(f, h, si)) { /* bersih-bug-23des */
        var x = h.data; taruh(x); f.id = x.id; f.rev = x.rev; f.nomor = x.nomor; f.versi = x.versi; f.cid = acak(); f.kirim = []; f.coba = true; P = null; HAL = 'form';
        galat = 'Kiriman pertama ternyata sudah jadi PDF ' + x.nomor + ' dengan isian SEBELUM diubah. Jangan dibagikan dulu. Cek isian ini, ketuk Lihat surat lalu Jadikan PDF: jadi versi ' + (x.versi + 1) + ', nomornya tetap.'; return lapis();
      }
      taruh(h.data); SIAP = h.b64 ? { k: h.id + '|' + h.data.versi + '|pdf', nama: h.nama, b64: h.b64, mime: h.mime } : null; R = { data: h.data }; F = null; P = null; HAL = 'jadi'; lapis(); if (W.rayakan) W.rayakan(el);
    }, function (e) { gagalKirim(f, e); gagalForm(e); }); /* bersih-bug-23des */
  }

  /* ---------- pratinjau: gambar perintah dari server ---------- */
  function halamanSvg(h) {
    var c = function (a) { return 'rgb(' + a.map(Number).join(',') + ')'; };
    return h.halaman.map(function (O, n) {
      return '<div class="olHal"><svg viewBox="0 0 ' + Number(h.lebar) + ' ' + Number(h.tinggi) + '" role="img" aria-label="Halaman ' + (n + 1) + '" text-rendering="geometricPrecision">' + O.map(function (o) {
        if (o.r) return '<rect x="' + Number(o.x) + '" y="' + Number(o.y) + '" width="' + Number(o.w) + '" height="' + Number(o.h) + '" fill="' + c(o.c) + '"/>';
        return '<text x="' + Number(o.x) + '" y="' + Number(o.y) + '" font-size="' + Number(o.z) + '" fill="' + c(o.c) + '" textLength="' + Number(o.w) + '" xml:space="preserve" style="white-space:pre;font-family:' + (o.f === 3 ? '\'Times New Roman\',Times,serif' : 'Arial,Helvetica,\'Liberation Sans\',sans-serif') + (o.f === 1 ? ';font-weight:700' : ';font-weight:400') + (o.f === 2 ? ';font-style:italic' : '') + '">' + esc(o.s) + '</text>';
      }).join('') + '</svg></div>';
    }).join('');
  }
  function isiLihat() {
    var h = P.h, dariForm = P.dari === 'form';
    return pesanGalat() + (dariForm ? W.pesan('awas', h.nomorTetap ? 'Nomor surat ' + h.nomor : 'Nomor surat nanti ' + h.nomor, h.nomorTetap ? 'Periksa nama, gaji, dan tanggal sebelum dijadikan PDF.' : 'Nomor baru dipakai setelah Jadikan PDF. Periksa nama, gaji, dan tanggal dulu.') : '')
      + '<div class="olTb" style="margin:0 0 12px">' + tb('besar', P.besar ? 'Kecilkan' : 'Perbesar tulisan') + '</div><div class="olGeser' + (P.besar ? ' besar' : '') + '">' + halamanSvg(h) + '</div>';
  }

  /* ---------- berkas: unduh / bagikan ---------- */
  function android() { return !!(window.AndroidDownloader && typeof window.AndroidDownloader.simpanFile === 'function'); }
  function hidangkan(s) {
    var g = GEN; return window.WHL_EKSPOR.simpan(s.nama, s.b64, s.mime).then(function (c) {
      if (g !== GEN) return; if (c === 'ketuk') { s.ketuk = true; roti('Berkas siap. Ketuk sekali lagi untuk membagikan.'); lapis(); return; } if (s.ketuk) { s.ketuk = false; lapis(); }
      if (c === 'android') roti('Tersimpan di Download/WHL. Buka PDF-nya, lalu Bagikan ke WA.'); else if (c === 'unduh') roti('Berkas terunduh: ' + s.nama);
    }, function (e) { galat = e.message; lapis(); });
  }
  function berkas(id, v, tipe) {
    var k = id + '|' + v + '|' + tipe; if (SIAP && SIAP.k === k) return hidangkan(SIAP);
    kerja('berkas', function () { return panggil('berkas', { id: id, versi: v, tipe: tipe }, 90000); }, function (h) { SIAP = { k: k, nama: h.nama, b64: h.b64, mime: h.mime }; lapis(); hidangkan(SIAP); });
  }
  function siapKetuk(x, v, tipe) { return !!(SIAP && SIAP.ketuk && SIAP.k === x.id + '|' + v + '|' + tipe); }

  /* ---------- rincian ---------- */
  function bukaRinci(id) {
    var x = D.list.filter(function (y) { return y.id === id; })[0]; if (!x) return; R = { data: x }; galat = ''; HAL = 'rinci'; lapis();
    var g = GEN, r = R; panggil('rinci', { id: id }).then(function (h) { if (g !== GEN || R !== r) return; R = h; taruh(h.data); lapis(); }, function (e) { if (g !== GEN || R !== r) return; R.galat = e.message; lapis(); });
  }
  function bisaRevisi(x) { return x.asal === 'BUAT' && !x.arsip && x.status !== 'Diterima' && x.status !== 'Ditolak'; }
  function karyawanBoleh() { var K = window.WHL_KARYAWAN; try { return !!(K && K.boleh && K.boleh(sesi())); } catch (e) { return false; } }
  function isiRinci() {
    var x = R.data, h = pesanGalat(), v = x.versi;
    if (x.arsip) h += W.pesan('awas', 'Dokumen ini di arsip', 'Berkas dan nomornya tetap tersimpan.', '<div class="olTb">' + tb('arsip:', 'Keluarkan dari arsip') + '</div>');
    if (x.status === 'Diterima' && !x.arsip && x.jenis === 'CALON' && karyawanBoleh()) h += W.pesan('baik', 'Calon sudah menerima', 'Lanjutkan ke form Karyawan baru. Nama, jabatan, dan lokasi sudah terisi; karyawan baru tersimpan kalau Anda menyimpannya di sana.', '<div class="olTb">' + tb('karyawan', 'Isi form Karyawan baru') + '</div>');
    h += kotak('<b class="olJ">' + esc(x.nomor || 'Belum bernomor') + '</b><p class="olKet">' + esc(x.jabatan || '-') + '<br>Tanggal surat ' + esc(tgl(x.tanggal)) + ' · ' + (x.asal === 'BUAT' ? 'dibuat' : 'diunggah') + ' ' + esc(x.dibuatOleh) + ' ' + esc(tgl(x.dibuat)) + '</p><div class="olTb">'
      + (x.asal === 'BUAT' && v ? tb('lihat', 'Lihat surat', !R.isi) : '') + (x.pdf ? tb('berkas:' + v + ':pdf', siapKetuk(x, v, 'pdf') ? 'Ketuk untuk membagikan' : android() ? 'Simpan & buka PDF' : 'Unduh / bagikan PDF') : '') + (x.docx ? tb('berkas:' + v + ':docx', siapKetuk(x, v, 'docx') ? 'Ketuk untuk membagikan' : 'Word (.docx)') : '')
      + (bisaRevisi(x) ? tb('ubah', v ? 'Revisi surat' : 'Lanjut mengisi', !R.isi) : '') + '</div>' + (R.galat ? '<p class="olSal">Rincian belum termuat: ' + esc(R.galat) + '</p>' : ''));
    if (x.jenis === 'CALON' && !x.arsip) h += kotak('<b class="olJ">Status</b><p class="olKet" style="margin-bottom:10px">' + (v ? 'Dicatat sendiri oleh pimpinan. App tidak mengirim apa pun ke calon.' : 'Status bisa diubah setelah PDF jadi.') + '</p>' + W.chip(D.status.map(function (s) { return { t: s, on: x.status === s, attr: (v && !sibuk ? '' : 'disabled ') + 'data-k="status:' + s + '"' }; })));
    if (R.versi) h += kotak('<b class="olJ">Versi</b>' + (R.versi.length ? R.versi.map(function (r) { return '<div class="olBr"><span><b>Versi ' + r.v + (r.v === v ? ' (terpakai)' : '') + '</b><small>' + esc(tgl(r.waktu)) + ' · ' + esc(r.oleh) + ' · ' + esc(r.ket) + '</small></span><span class="olTb" style="margin:0;flex-wrap:nowrap">' + (r.pdf ? tb('berkas:' + r.v + ':pdf', siapKetuk(x, r.v, 'pdf') ? 'Ketuk lagi' : 'PDF') : '') + (r.docx ? tb('berkas:' + r.v + ':docx', siapKetuk(x, r.v, 'docx') ? 'Ketuk lagi' : 'Word') : '') + '</span></div>'; }).join('') : '<p class="olKet">Belum ada PDF.</p>') + (x.arsip ? '' : '<div class="olTb">' + (v || x.asal !== 'BUAT' ? tb('versiBaru', x.asal === 'BUAT' ? 'Unggah yang sudah ditandatangani' : 'Unggah versi baru') : '') + '</div>'));
    else if (!R.galat) h += W.memuat(1);
    if (R.log && R.log.length) h += kotak('<b class="olJ">Riwayat</b><div class="olLog">' + R.log.map(function (t) { var a = t.split(' | '); return esc(tgl(a[0]) + ' · ' + a.slice(1).join(' · ')); }).join('<br>') + '</div>');
    if (!x.arsip) h += '<div class="olTb" style="justify-content:center;margin:4px 0 16px">' + tb('arsip:1', 'Arsipkan') + '</div>';
    return h;
  }
  function ubahData(aksi, d) { var x = R.data; kerja(aksi, function () { return panggil(aksi, Object.assign({ id: x.id, rev: x.rev, cid: acak() }, d)); }, function (h) { taruh(h.data); roti(h.pesan); bukaRinci(x.id); }, function (e) {
    galat = e.message; if (!(e.h && e.h.beda)) return; var g = GEN; /* bersih-bug-23des: rincian ikut dimuat ulang supaya nomor revisinya baru dan bisa dicoba lagi */
    muat().then(function () { if (g !== GEN || !R || !R.data || R.data.id !== x.id || (HAL !== 'rinci' && HAL !== 'jadi')) return; bukaRinci(x.id); galat = e.message + ' Rincian ini sudah dimuat ulang, cek dulu lalu coba lagi.'; lapis(); });
  }); }
  function keKaryawan() {
    var x = R.data, i = R.isi || {}, t = tpl(x.tpl), isi = { nama: x.nama, tglMasuk: i.mulai || '' };
    if (t && t.isi.jabatan === i.jabatan && t.kb) isi.jabatan = t.kb; if (t && t.isi.lokasi === i.lokasi && t.kbl) isi.lokasi = t.kbl;
    var K = window.WHL_KARYAWAN, c = CTX; tutup(); K.buka(c, { baru: isi });
    if (!isi.jabatan) roti('Pilih jabatannya di form. Di surat: ' + (x.jabatan || '-'));
  }

  /* ---------- unggah ---------- */
  function bukaUnggah(x) { U = { id: x ? x.id : '', rev: x ? x.rev : '', cid: acak(), judul: x ? judulOl(x) : '', jenis: 'CALON', nama: '', jabatan: '', nomor: '', tanggal: '', status: 'Draf', ket: x && x.asal === 'BUAT' ? 'sudah ditandatangani' : '', pdf: null, docx: null }; galat = ''; HAL = 'unggah'; lapis(); }
  function uInp(k, label, o) { o = o || {}; return '<div><label class="w3-label" for="olu_' + k + '">' + esc(label) + '</label><input class="w3-isian' + (o.up ? ' olUp' : '') + '" id="olu_' + k + '" data-u="' + k + '" type="' + (o.tipe || 'text') + '" autocomplete="off" maxlength="' + (o.maks || 80) + '" value="' + esc(U[k]) + '" placeholder="' + esc(o.ph || '') + '"></div>'; }
  function isiUnggah() {
    var brk = function (k, n) { var b = U[k]; return b ? '<div class="olBrk"><span>' + esc(n) + ': ' + esc(b.nama) + ' (' + (b.b64.length * 0.75 / 1048576).toFixed(1).replace('.', ',') + ' MB)</span><span class="olTb" style="margin:0;flex-wrap:nowrap">' + tb('cekBerkas:' + k, 'Lihat') + tb('buang:' + k, 'Hapus') + '</span></div>' : ''; };
    var h = pesanGalat() + kotak('<b class="olJ">Berkas</b><p class="olKet">PDF, Word (.docx), atau keduanya sekaligus. Maksimal ' + (D.maksMb || 4) + ' MB per berkas.</p><div class="olTb"><label class="w3-kecilT" for="olu_file">' + (U.pdf || U.docx ? 'Ganti / tambah berkas' : 'Pilih berkas') + '</label></div><input type="file" id="olu_file" data-file="1" multiple accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" style="position:absolute;opacity:0;width:1px;height:1px">' + (U.baca ? '<p class="olKet">Membaca berkas…</p>' : '') + brk('pdf', 'PDF') + brk('docx', 'Word'));
    if (U.id) return h + kotak('<b class="olJ">' + esc(U.judul) + '</b><p class="olKet">Versi lama tetap tersimpan, tercatat siapa dan kapan.</p>' + uInp('ket', 'Keterangan versi', { ph: 'mis. sudah ditandatangani' }));
    return h + kotak('<b class="olJ">Keterangan</b><label class="w3-label">Jenis</label>' + W.chip([['CALON', 'Untuk calon'], ['TEMPLATE', 'Template']].map(function (x) { return { t: x[1], on: U.jenis === x[0], attr: 'data-k="jenis:' + x[0] + '"' }; }))
      + (U.jenis === 'CALON' ? uInp('nama', 'Nama calon', { up: 1, maks: 60 }) : '') + uInp('jabatan', 'Jabatan') + uInp('nomor', 'Nomor surat (kosongkan kalau tidak ada)', { up: 1, maks: 40, ph: '001/HRD-WHL/XII/2026' }) + uInp('tanggal', 'Tanggal surat', { tipe: 'date' })
      + (U.jenis === 'CALON' ? '<label class="w3-label">Status sekarang</label>' + W.chip(D.status.map(function (s) { return { t: s, on: U.status === s, attr: 'data-k="ustatus:' + s + '"' }; })) : ''));
  }
  function pilihBerkas(t) {
    var L = Array.prototype.slice.call(t.files || []), u = U, maks = (D.maksMb || 4) * 1048576, salah = []; t.value = ''; if (!L.length) return; galat = ''; u.baca = true; lapis();
    Promise.all(L.map(function (f) {
      var k = /\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? 'pdf' : /\.docx$/i.test(f.name) ? 'docx' : ''; if (!k) { salah.push(f.name + ' bukan PDF atau Word (.docx)'); return null; } if (f.size > maks) { salah.push(f.name + ' lebih dari ' + (D.maksMb || 4) + ' MB'); return null; } if (!f.size) { salah.push(f.name + ' kosong'); return null; }
      return new Promise(function (ok) { var r = new FileReader(); r.onerror = function () { salah.push(f.name + ' tidak bisa dibaca'); ok(); }; r.onload = function () { var s = String(r.result || ''), b = s.slice(s.indexOf('base64,') + 7); if (b.indexOf(k === 'pdf' ? 'JVBER' : 'UEsDB') !== 0) salah.push(f.name + ' rusak atau bukan ' + (k === 'pdf' ? 'PDF' : 'Word') + ' asli'); else u[k] = { nama: f.name, b64: b }; ok(); }; r.readAsDataURL(f); });
    })).then(function () { if (U !== u) return; u.baca = false; galat = salah.join('. '); lapis(); });
  }
  function kirimUnggah() {
    if (!U.pdf && !U.docx) { galat = 'Pilih berkas PDF atau Word dulu.'; return lapis(); }
    if (!U.id) { var p = U.jenis === 'CALON' && U.nama.trim().length < 3 ? 'Nama calon belum diisi.' : !U.jabatan.trim() ? 'Jabatan belum diisi.' : !U.tanggal ? 'Tanggal surat belum diisi.' : ''; if (p) { galat = p; return lapis(); } }
    var d = { id: U.id, rev: U.rev, cid: U.cid, jenis: U.jenis, nama: U.nama, jabatan: U.jabatan, nomor: U.nomor, tanggal: U.tanggal, status: U.status, ket: U.ket, pdf: U.pdf ? U.pdf.b64 : '', docx: U.docx ? U.docx.b64 : '' };
    var u = U, si = JSON.stringify([d.jenis, d.nama, d.jabatan, d.nomor, d.tanggal, d.status, d.ket, d.pdf.length, d.pdf.slice(-120), d.docx.length, d.docx.slice(-120)]); dikirim(u, si); /* bersih-bug-23des */
    kerja('unggah', function () { return panggil('unggah', d, 150000); }, function (h) {
      var lama = telanjur(u, h, si); taruh(h.data); U = null; if (!lama) roti(h.pesan); bukaRinci(h.id);
      if (lama) { galat = 'Kiriman pertama ternyata sudah tersimpan dengan berkas / isian SEBELUM diubah. Cek di sini. Berkas salah: Unggah versi baru. Nama atau nomor salah: arsipkan lalu unggah ulang.'; lapis(); } /* bersih-bug-23des */
    }, function (e) {
      gagalKirim(u, e); galat = e.message; if (!(e.h && e.h.beda)) return; var g = GEN; /* bersih-bug-23des: bentrok -> revisi terbaru diambil, unggah menambah versi (tidak menimpa) */
      muat().then(function () { var x = D && D.list.filter(function (y) { return y.id === u.id; })[0]; if (g !== GEN || U !== u || !x) return; u.rev = x.rev; if (R && R.data && R.data.id === x.id) R.data = x; galat = e.message + ' Kalau tetap mau mengunggah versi baru, ketuk Simpan sekali lagi.'; lapis(); });
    });
  }

  /* ---------- gambar layar ---------- */
  function pasang(d, nama, tingkat, h, dari) {
    var g = d.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, L = d._lay, fn = function () { d.innerHTML = h; };
    if (!L) fn(); else W.ganti(d, fn, { arah: L.n === nama || L.t === tingkat ? 'diam' : tingkat > L.t ? 'maju' : 'mundur', dari: dari });
    g = d.querySelector('.w3-gulir'); if (g && L && L.n === nama) g.scrollTop = galat && !(F && Object.keys(F.salah).length && HAL === 'form') ? 0 : y; d._lay = { n: nama, t: tingkat }; W.paralaks(d);
  }
  function lapis() {
    if (!el) return; var o = { kembali: 'data-k="mundur" data-w3-kembali', kecil: 'Khusus pimpinan', judul: 'Offering Letter' }, isi = '', bawah = '', t = { utama: 0, pilih: 1, rinci: 1, form: 2, unggah: 2, lihat: 3, jadi: 4 }[HAL], dari = KLIK; KLIK = null;
    if (!D) { isi = memuat ? W.memuat(4) : W.gagal({ judul: 'Offering Letter belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-k="ulang"' } }); o.pendek = 1; }
    else if (HAL === 'utama') { o.gambar = 'dokumen'; o.ikon = 'dokumen'; o.label = 'Aktif'; o.angkaHtml = '<b>' + D.list.filter(function (x) { return !x.arsip; }).length + '</b>'; o.ketHtml = 'Nomor berikutnya ' + esc(D.nomorBerikut) + (memuat ? ' · menyegarkan…' : ''); isi = isiUtama(); bawah = W.bawah([{ t: 'Buat Offering Letter', attr: 'data-k="buat"' }]); }
    else if (HAL === 'jadi') {
      var x = R.data, s = SIAP; pasang(el, HAL, t, W.sukses({ judul: 'PDF sudah jadi', nama: x.nama, ket: x.jabatan, rinci: [['Nomor', esc(x.nomor)], ['Versi', String(x.versi)], ['Status', esc(x.status)]], tombolHtml: (galat ? '<p style="margin-top:12px;text-align:center">' + esc(galat) + '</p>' : '') + '<div class="w3-duaT">' + (x.status === 'Terkirim' ? '' : '<button type="button" data-k="tandaiKirim"' + (sibuk ? ' disabled' : '') + '>Tandai sudah terkirim</button>') + '<button type="button" data-k="keRinci">Lihat rincian</button></div>',
        bawah: [{ t: sibuk ? 'Menyiapkan…' : s && s.ketuk ? 'Ketuk untuk membagikan' : android() ? 'Simpan & buka PDF' : 'Unduh / bagikan PDF', attr: 'data-k="berkas:' + x.versi + ':pdf"', mati: sibuk }] }), dari); return;
    }
    else {
      o.pendek = 1;
      if (HAL === 'pilih') { o.judul = 'Pilih jabatan'; o.kecil = 'Buat Offering Letter'; isi = isiPilih(); }
      else if (HAL === 'form') { var tp = tpl(F.isi.tpl); o.judul = tp ? tp.n : 'Isi surat'; o.kecil = F.nomor || 'Offering Letter baru'; isi = isiForm(); bawah = W.bawah((F.versi ? [] : [{ t: sibuk === 'draf' ? 'Menyimpan…' : 'Simpan draf', jenis: 'kedua', attr: 'data-k="draf"', mati: sibuk }]).concat([{ t: sibuk === 'pratinjau' ? 'Menyiapkan…' : 'Lihat surat', attr: 'data-k="pratinjau"', mati: sibuk }])); }
      else if (HAL === 'lihat') { o.judul = 'Pratinjau surat'; o.kecil = P.h.nomor; isi = isiLihat(); if (P.dari === 'form') bawah = W.bawah([{ t: 'Ubah isian', jenis: 'kedua', attr: 'data-k="mundur"', mati: sibuk }, { t: sibuk ? 'Membuat PDF…' : 'Jadikan PDF', attr: 'data-k="terbit"', mati: sibuk }]); }
      else if (HAL === 'rinci') { o.judul = judulOl(R.data); o.kecil = R.data.arsip ? 'Arsip' : R.data.status; isi = isiRinci(); }
      else if (HAL === 'unggah') { o.judul = U.id ? 'Unggah versi baru' : 'Unggah Offering Letter'; isi = isiUnggah(); bawah = W.bawah([{ t: sibuk ? 'Mengunggah…' : 'Simpan', attr: 'data-k="kirimUnggah"', mati: sibuk || U.baca }]); }
    }
    pasang(el, HAL, t, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi' + (o.pendek ? '' : ' w3-naik') + '">' + isi + '</main></div>' + bawah, dari);
  }

  /* ---------- ketukan ---------- */
  function tanyaKeluar() {
    if (LB) return; var isi = '<b class="olJ">Isian belum disimpan</b><p class="olKet" style="margin:4px 0 14px">' + (F.versi ? 'Revisi ini belum dijadikan PDF.' : 'Simpan sebagai draf supaya bisa dilanjutkan nanti.') + '</p>'
      + '<div style="display:grid;gap:10px">' + (F.versi ? '' : '<button type="button" class="w3-utama" data-lb="draf"><span>Simpan draf</span></button>') + '<button type="button" class="w3-kedua" data-lb="lanjut"><span>Lanjut mengisi</span></button><button type="button" class="w3-kedua" data-lb="buang"><span>Buang perubahan</span></button></div>';
    var l = W.lembar(isi, { tutup: function () { if (LB === l) LB = null; } }); LB = l;
    l.el.addEventListener('click', function (e) { var b = e.target.closest('[data-lb]'); if (!b) return; var a = b.getAttribute('data-lb'); l.tutup(); if (a === 'draf') simpanDraf(); else if (a === 'buang') { var cb = F && F.coba; F = null; galat = ''; HAL = 'utama'; if (cb) muat(); else lapis(); } }); /* bersih-bug-23des: kiriman yang belum pasti -> daftar disegarkan supaya tidak dibuat dobel */
  }
  function mundur() {
    if (sibuk) return roti('Tunggu sebentar, masih diproses.'); galat = ''; var cb = !!((HAL === 'form' && F && F.coba) || (HAL === 'unggah' && U && U.coba)); /* bersih-bug-23des */
    if (HAL === 'lihat') { HAL = P.dari === 'form' ? 'form' : 'rinci'; P = null; } else if (HAL === 'form') { if (JSON.stringify(F.isi) !== F.awal) return tanyaKeluar(); F = null; HAL = 'utama'; }
    else if (HAL === 'unggah') { var id = U.id; U = null; HAL = id && R ? 'rinci' : 'utama'; } else if (HAL !== 'utama') { HAL = 'utama'; R = null; SIAP = null; } else return tutup();
    if (cb) return void muat(); lapis(); /* bersih-bug-23des */
  }
  function klik(ev) {
    var b = ev.target.closest('[data-k]'); if (!b || b.disabled) return; var s = b.getAttribute('data-k'), i = s.indexOf(':'), a = i < 0 ? s : s.slice(0, i), n = i < 0 ? '' : s.slice(i + 1);
    if (a === 'mundur') return mundur(); if (a === 'ulang') return muat(); if (sibuk) return;
    if (a === 'saring') { S.saring = n; return lapis(); }
    if (a === 'buat') { galat = ''; HAL = 'pilih'; return lapis(); }
    if (a === 'tpl') { KLIK = b; return bukaForm(n); }
    if (a === 'unggah') return bukaUnggah(null);
    if (a === 'rinci') { KLIK = b; return bukaRinci(n); }
    if (a === 'sapaan') { F.isi.sapaan = n; return lapis(); }
    if (a === 'lanjutan') { F.lanjut = !F.lanjut; return lapis(); }
    if (a === 'draf') return simpanDraf(); if (a === 'pratinjau') return pratinjau(); if (a === 'terbit') return terbit();
    if (a === 'besar') { P.besar = !P.besar; return lapis(); }
    if (a === 'berkas') { var p = n.split(':'); galat = ''; return berkas(R.data.id, +p[0], p[1]); }
    if (a === 'lihat') return kerja('pratinjau', function () { return panggil('pratinjau', { id: R.data.id, isi: R.isi }, 60000); }, function (h) { P = { dari: 'rinci', h: h, besar: false }; HAL = 'lihat'; lapis(); });
    if (a === 'ubah') return bukaForm(R.isi.tpl, R.data, R.isi);
    if (a === 'status') return R.data.status === n ? null : ubahData('status', { status: n });
    if (a === 'tandaiKirim') { return ubahData('status', { status: 'Terkirim' }); }
    if (a === 'keRinci') return bukaRinci(R.data.id);
    if (a === 'arsip') return ubahData('arsip', { arsip: n === '1' });
    if (a === 'karyawan') return keKaryawan();
    if (a === 'versiBaru') return bukaUnggah(R.data);
    if (a === 'jenis') { U.jenis = n; return lapis(); } if (a === 'ustatus') { U.status = n; return lapis(); }
    if (a === 'buang') { U[n] = null; return lapis(); }
    if (a === 'cekBerkas') return void window.WHL_BERKAS.buka(U[n].nama, U[n].b64, n === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document').catch(function (e) { roti(e.message); });
    if (a === 'kirimUnggah') return kirimUnggah();
  }
  function ketik(ev) {
    var t = ev.target; if (!t.getAttribute) return; if (t.getAttribute('data-file')) { if (ev.type === 'change') pilihBerkas(t); return; }
    var f = t.getAttribute('data-f'), u = t.getAttribute('data-u');
    if (t.getAttribute('data-c')) { S.cari = t.value; var L = el.querySelector('#olDaftar'); if (L) L.innerHTML = daftarHtml(); return; }
    if (f && F) {
      if (/^(pokok|tunj)/.test(f)) { F.isi[f] = angka(t.value); if (ev.type === 'change') t.value = F.isi[f] ? titik(F.isi[f]) : ''; [1, 2].forEach(function (n) { var e = el.querySelector('#olTot' + n); if (e) e.textContent = totalHtml(n); }); }
      else { if (ev.type === 'change' && t.classList.contains('olUp')) t.value = t.value.toUpperCase(); F.isi[f] = t.value; }
      if (F.salah[f]) { delete F.salah[f]; t.classList.remove('salah'); var e = el.querySelector('#ol_s_' + f); if (e) e.remove(); }
    }
    if (u && U) { if (ev.type === 'change' && t.classList.contains('olUp')) t.value = t.value.toUpperCase(); U[u] = t.value; galat = ''; }
  }
  function tutup() { if (LB) LB.tutup(); if (!el) return false; var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bersih() { GEN++; SIAPA = ''; D = F = U = R = P = SIAP = null; S = { cari: '', saring: 'semua' }; galat = sibuk = ''; memuat = false; HAL = 'utama'; }
  function buka(ctx) {
    CTX = ctx || CTX; var s = sesi(), k = akun(s); if (!boleh(s)) { roti('Offering Letter khusus pimpinan.'); return; }
    if (k !== SIAPA) { bersih(); SIAPA = k; }
    if (!el) { gaya(); var d = el = document.createElement('div'); el.className = 'lapis ksnLapis olLapis w3-layar'; document.body.appendChild(el); requestAnimationFrame(function () { d.classList.add('tampil'); }); el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ketik); }
    if (sibuk || F || U) return lapis(); /* isian yang belum selesai tidak hilang */ HAL = 'utama'; galat = ''; muat();
  }
  window.WHL_OL = { boleh: boleh, buka: buka, tutup: tutup, lupakan: function () { tutup(); bersih(); } };
})();
