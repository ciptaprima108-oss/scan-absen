/* WHL App — SLIP GAJI (slip-gaji-staf-24des, Vanesa 24 Des 2026). Server: SlipGaji.gs pusatSlipGaji(token, aksi, data).
 * Pak Fanza: "Fanza masukin 1 file kesitu isinya gaji orang2 itu, langsung masuk di aplikasi orang2 itu. Hanya fanza yang bisa share file nya. Yang lain hanya terima dan bisa export".
 * - Semua orang: slip MILIKNYA sendiri per bulan, simpan PDF / gambar. Tab "Bagikan" tampil hanya kalau server menjawab kelola:true (yang menentukan tetap server).
 * - Bentuk utama file Pak Fanza: .rar berisi satu PDF per orang (lib/slip-berkas.js). Dibuka di perangkatnya; tiap orang menerima PDF ASLI miliknya, apa adanya.
 *   Unggahnya satu per satu dan bisa dilanjutkan; karyawan baru melihat sesudah semuanya lengkap (server menahan). Juga bisa: .zip, beberapa PDF, PDF berisi banyak orang, PDF tabel, Excel.
 * - Excel / PDF tabel dibaca di perangkat (lib/slip-baca.js), file aslinya tidak diunggah.
 * - RAHASIA: angka gaji hanya di memori selama layar dipakai, dibuang di lupakan(). Yang disimpan di HP cuma ya/tidak "driver ini punya slip" supaya menunya muncul.
 * - App tidak menebak pasangan orang: yang ragu harus dipilih tangan. Angka tampil persis seperti di file.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, FN = 'pusatSlipGaji', KUNCI = 'whlSlipAda';
  var CTX = null, el = null, SIAPA = '', GEN = 0, SAYA = null, KELOLA = false, D = null, galat = '', memuat = false, sibuk = '', HAL = 'saya', KLIK = null, CEK = '';
  var F = null, X = null, B = null, SIAP = null, LB = null, cari = '';
  var NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var JENIS = [['nama', 'Nama orang'], ['id', 'ID karyawan'], ['jabatan', 'Jabatan'], ['pendapatan', 'Pendapatan'], ['potongan', 'Potongan'], ['subtotal', 'Jumlah / subtotal'], ['total', 'Total diterima'], ['info', 'Keterangan'], ['sembunyi', 'Jangan tampilkan']];
  var TINGKAT = { saya: 0, bagi: 0, lihat: 1, bulan: 1, kolom: 1, periksa: 2, orang3: 3, orang: 4, riwayat: 2, lihatF: 2, jadi: 3 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); return m ? (+m[3]) + ' ' + NB[+m[2] - 1].slice(0, 3) + ' ' + m[1] + (m[4] ? ' ' + m[4] + '.' + m[5] : '') : '-'; }
  function blnTeks(b) { return NB[+b.slice(5, 7) - 1] + ' ' + b.slice(0, 4); }
  function geser(b, n) { var t = +b.slice(0, 4) * 12 + (+b.slice(5, 7)) - 1 + n; return Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(s) { return s && s.user ? String(s.idProfil || s.user.nrp || s.user.id || '').toUpperCase() : ''; }
  function punya(s) { return !!(s && s.user && s.user.peran !== 'pantau') && !!(API.Pusat.punya && API.Pusat.punya(FN)); }
  function android() { return !!(window.AndroidDownloader && typeof window.AndroidDownloader.simpanFile === 'function'); }

  /* ---------- menu: staf selalu ada; driver baru muncul kalau dia memang punya slip di sini (gaji driver tetap di Gaji & Kasbon) ---------- */
  function ingat(k, v) { try { var o = JSON.parse(localStorage.getItem(KUNCI) || '{}'); if (v === undefined) return o[k] || null; o[k] = v; localStorage.setItem(KUNCI, JSON.stringify(o)); } catch (e) { /* mode privat */ } return null; }
  function boleh(s) {
    s = s || sesi(); if (!punya(s)) return false; if (s.user.peran !== 'driver') return true; var k = akun(s), i = ingat(k);
    if (CTX && CEK !== k && s.tokenPusat && (!i || Date.now() - i.t > 20 * 36e5)) { CEK = k; var g = GEN; setTimeout(function () { API.Pusat.panggil(FN, [s.tokenPusat, 'saya', {}], 30000).then(function (h) { if (g !== GEN || !h || !h.ok) return; tandai(k, h.list.length > 0); }, function () { CEK = ''; }); }, 2500); }
    return !!(i && i.b);
  }
  function tandai(k, b) { var i = ingat(k); ingat(k, { b: b, t: Date.now() }); if (b !== !!(i && i.b) && CTX && CTX.perbarui) CTX.perbarui(); }

  /* ---------- server ---------- */
  function panggil(aksi, data, ms) {
    var s = sesi(), g = GEN; if (!s || !s.tokenPusat) return Promise.reject(new Error('Sesi habis. Silakan masuk lagi.'));
    return API.Pusat.panggil(FN, [s.tokenPusat, aksi, data || {}], ms || 45000).then(function (h) {
      if (g !== GEN) throw new Error('Akun berganti.');
      if (h && h.login === false) { bersih(); tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); throw new Error('Sesi habis. Silakan masuk lagi.'); }
      if (h && h.tolak) { KELOLA = false; D = F = B = null; HAL = 'saya'; throw new Error(h.pesan || 'Bagian ini tidak dibuka untuk akun kamu.'); }
      if (!h || h.ok !== true) { var e = new Error((h && h.pesan) || 'Server belum menjawab.'); e.h = h || {}; throw e; } return h;
    }, function (e) { throw new Error(/failed to fetch|network|load failed/i.test(e.message || '') ? 'Tidak ada sinyal. Coba lagi.' : e.message || 'Server belum menjawab.'); });
  }
  function kerja(nama, janji, beres, gagal) {
    var g = GEN; sibuk = nama; galat = ''; lapis();
    janji().then(function (h) { if (g !== GEN) return; sibuk = ''; beres(h); }, function (e) { if (g !== GEN) return; sibuk = ''; if (gagal && gagal(e)) return; galat = e.message; lapis(); });
  }
  function muatSaya() { var g = GEN; memuat = true; galat = ''; lapis(); return panggil('saya').then(function (h) { if (g !== GEN) return; memuat = false; SAYA = h.list; KELOLA = !!h.kelola; if (sesi().user.peran === 'driver') tandai(akun(sesi()), h.list.length > 0); lapis(); }, function (e) { if (g !== GEN) return; memuat = false; galat = e.message; lapis(); }); }
  function muatAwal() { var g = GEN; memuat = true; galat = ''; lapis(); return panggil('awal', {}, 60000).then(function (h) { if (g !== GEN) return; memuat = false; D = h; lapis(); }, function (e) { if (g !== GEN) return; memuat = false; galat = e.message; lapis(); }); }
  function pustaka(n) { return window.WHL_MUAT_NANTI ? window.WHL_MUAT_NANTI.muat(n) : Promise.resolve(window[n]); }

  /* ---------- file ---------- */
  function pilihFile(t) { var f = Array.prototype.slice.call(t.files || []); t.value = ''; if (f.length) bacaFile(f, ''); }
  function bacaFile(f, sandi) {
    var g = GEN, K = null; galat = ''; if (f.every(function (x) { return !x.size; })) { galat = 'File kosong.'; return lapis(); } sibuk = 'baca'; lapis();
    pustaka('WHL_SLIPBACA').then(function (P) { return pustaka('WHL_SLIPBERKAS').then(function (K0) { K = K0; return K.buka(f, { sandi: sandi, lapor: function (n, m) { if (g === GEN && m > 1) tulisan('sl_file', 'Membaca ' + n + ' dari ' + m + '…'); } }); }).then(function (H) { return olahSemua(P, K, H, f.length === 1 ? f[0].name : f.length + ' file'); }); }).then(function (x) {
      if (g !== GEN) return; sibuk = ''; x.bulan = F && F.bulan || x.bulan; F = x; siapkan(); HAL = F.S ? 'periksa' : 'kolom'; if (!F.S && F.L.length === 1 && !perluKolom()) HAL = 'periksa'; lapis();
    }, function (e) { if (g !== GEN) return; sibuk = ''; if (e && e.sandi) { lapis(); return tanyaSandi(f, e.sandi === 'salah'); } galat = e && e.jelas ? e.message : 'File tidak bisa dibaca. Coba unduh ulang filenya.'; lapis(); });
  }
  function tulisan(id, t) { var e = el && el.querySelector(id === 'sl_file' ? 'label[for="sl_file"] span' : '[data-k="' + id + '"] span'); if (e) e.textContent = t; }
  function tanyaSandi(f, salah) { /* sandi arsip hanya di memori, dibuang sesudah dipakai */
    if (LB) return; var l = W.lembar('<b class="slJ">' + (salah ? 'Sandinya salah' : 'Arsip ini bersandi') + '</b><p class="slKet">Ketik sandi arsipnya. App tidak menyimpannya.</p><input class="w3-isian" id="sl_sandi" type="password" autocomplete="off" aria-label="Sandi arsip"><div class="slDua"><button type="button" class="w3-utama" data-lb="ya"><span>Buka</span></button><button type="button" class="w3-kedua" data-lb="batal"><span>Batal</span></button></div>', { tutup: function () { if (LB === l) LB = null; } }); LB = l;
    l.el.addEventListener('click', function (e) { var b = e.target.closest('[data-lb]'); if (!b) return; var i = l.el.querySelector('#sl_sandi'), s = i.value; if (b.getAttribute('data-lb') === 'ya' && !s) return i.focus(); i.value = ''; l.tutup(); if (s && b.getAttribute('data-lb') === 'ya') setTimeout(function () { LB = null; bacaFile(f, s); }, 0); });
  }
  /** hasil buka file -> bentuk layar periksa. PDF per orang jadi F.S; tabel (Excel / PDF) lewat olah() */
  function olahSemua(P, K, H, nama) {
    var x, tolak = H.tolak.slice();
    if (H.slip.length) { H.lembar.concat(H.excel).forEach(function (l) { tolak.push({ nama: l.nama, sebab: 'Bukan satu PDF per orang, bagikan terpisah' }); }); x = { P: P, nama: nama, L: [], ganda: [], bulanFile: '', O: [], saring: 'semua', setuju: false, bulan: '', S: H.slip, K: K }; var b = H.slip.map(function (s) { return s.bulan; }).filter(function (b, i, A) { return b && A.indexOf(b) === i; }); if (b.length === 1 && [0, -1, -2, -3].some(function (n) { return geser(D.kini, n) === b[0]; })) x.bulan = b[0]; x.tolak = tolak; return x; }
    if (!H.lembar.length && !H.excel.length) { var e = new Error(!tolak.length ? 'Tidak ada PDF atau Excel di dalamnya.' : tolak.length === 1 ? tolak[0].nama + ': ' + tolak[0].sebab : 'Tidak ada file yang bisa dipakai. ' + tolak[0].nama + ': ' + tolak[0].sebab); e.jelas = true; throw e; }
    return H.excel.reduce(function (p, f) { return p.then(function (L) { return P.buka(f.u8).then(function (k) { return L.concat(k.lembar.map(function (s) { if (H.excel.length > 1) s.nama = f.nama + ' / ' + s.nama; return s; })); }); }); }, Promise.resolve(H.lembar)).then(function (L) { x = olah(P, { lembar: L }, nama); x.tolak = tolak; return x; });
  }
  function dasar(l) { return l.replace(/ \([\d.,x RpIDR%-]+\)$/i, ''); }
  /** satu bentuk untuk dua jenis file: L = kelompok kolom + baris orang */
  function olah(P, k, nama) {
    var L = [], per = [], ganda = [];
    k.lembar.forEach(function (s) { var b = P.susun(s); if (!b) return; if (b.bentuk === 'ganda') ganda.push(s.nama); else if (b.bentuk === 'perorang') per.push(b); else L.push({ nama: s.nama, tabel: b, kolom: b.kolom, sembunyi: s.sembunyi, bulan: P.bulanDi(b.judul) || P.bulanDi(s.nama) }); });
    if (per.length) { /* satu lembar per orang: kolomnya = gabungan judul baris */
      var K = [], ada = {}; per.forEach(function (b) { b.orangSatu.isi.forEach(function (x) { var d = dasar(x.l); if (!ada[d]) K.push(ada[d] = { label: d, jenis: x.j, yakin: x.y !== false, contoh: x.t }); else if (x.y === false) ada[d].yakin = false; }); });
      L.push({ nama: per.length === 1 ? per[0].lembar.nama : 'Satu lembar per orang (' + per.length + ' lembar)', per: per, kolom: K, sembunyi: false, bulan: per.map(function (b) { return P.bulanDi(b.judul) || P.bulanDi(b.lembar.nama); }).filter(function (b, i, A) { return b && A.indexOf(b) === i; }).join(',') });
    }
    if (!L.length) { var e = new Error(ganda.length ? 'Lembar "' + ganda[0] + '" berisi lebih dari satu orang tapi bukan bentuk tabel. Pakai satu baris per orang, atau satu lembar per orang.' : 'Tidak ketemu baris judul yang memuat Nama atau ID. Pakai contoh Excel, atau tambahkan baris judul di atas datanya.'); e.jelas = true; throw e; }
    var tampak = L.filter(function (x) { return !x.sembunyi; }); L.forEach(function (x) { x.pakai = L.length === 1 || (tampak.length === 1 && tampak[0] === x); });
    return { P: P, nama: nama, L: L, ganda: ganda, bulanFile: P.bulanDi(nama), O: [], saring: 'semua', setuju: false, bulan: '' };
  }
  function perluKolom() { return F.L.some(function (l) { return l.pakai && (!adaOrang(l) || l.kolom.some(function (k) { return !k.yakin; })); }) || !F.L.some(function (l) { return l.pakai; }); }
  function adaOrang(l) { return !!l.per || l.kolom.some(function (k) { return k.jenis === 'nama' || k.jenis === 'id'; }); }
  /** baris orang dari semua lembar yang dipakai, lalu dipasangkan. Pilihan tangan tetap (kunci lembar + baris) */
  function siapkan() {
    var lama = {}, P = F.P; F.O.forEach(function (o) { lama[o.k] = o; }); F.O = []; F.catat = [];
    if (F.S) { var pr = {}; F.S.forEach(function (s) { if (s.rek) (pr[s.rek] = pr[s.rek] || []).push(s.nama); }); F.S.forEach(function (s, i) { var w = [], kr = s.rek ? pr[s.rek] : [], N = F.K.kNama, lain = F.K.namaLain(s, D.orang.map(function (a) { return a.nama; })); if (s.ke && N(s.ke) !== N(s.nama)) w.push('Transfer ke ' + s.ke + ', beda dari nama di slip'); if (kr.length > 1) w.push('Rekeningnya sama dengan slip ' + kr.filter(function (n) { return n !== s.nama; }).concat(s.nama)[0]); tambah({ k: 'p:' + i, nama: s.nama, id: /whl/i.test(s.no) ? s.no : '', no: s.no, jabatan: s.jabatan, asal: s.berkas + (s.asli ? '' : ', halaman ' + s.hal.join(', ')), baris: [], rusak: [], s: s, awas: w, campur: lain[0] || '', total0: s.total }); }); return pasang2(); }
    F.L.forEach(function (l, li) {
      if (!l.pakai || !adaOrang(l)) return;
      if (l.per) l.per.forEach(function (b, i) { var s = b.orangSatu, m = {}; l.kolom.forEach(function (k) { m[k.label] = k.jenis; }); var br = s.isi.map(function (x) { return { j: m[dasar(x.l)], l: x.l, t: x.t, n: x.n, r: x.rusak }; }).filter(function (x) { return x.j !== 'sembunyi'; }); tambah({ k: li + ':' + i, nama: s.nama, id: s.id, jabatan: s.jabatan, asal: 'Lembar ' + b.lembar.nama, sembunyi: b.lembar.sembunyi, baris: br.filter(function (x) { return !x.r; }), rusak: br.filter(function (x) { return x.r; }).map(function (x) { return x.l; }) }); });
      else { var h = P.orangTabel(l.tabel); h.orang.forEach(function (o) { var s = P.slipTabel(l.tabel, o); tambah({ k: li + ':' + o.baris, nama: o.nama, id: o.id, jabatan: o.jabatan, asal: 'Baris ' + o.baris + (F.L.length > 1 ? ', lembar ' + l.nama : ''), sembunyi: o.sembunyi, baris: s.baris, rusak: s.rusak }); }); F.catat = F.catat.concat(h.lewat.map(function (x) { return 'Baris ' + x.baris + ' (' + x.teks + '): ' + x.sebab; })); }
    });
    function tambah(o) { var x = lama[o.k]; if (x && x.nama === o.nama && x.id === o.id) { o.manual = x.manual; o.lewati = x.lewati; } else if (o.sembunyi) o.lewati = true; o.beda = P.cekJumlah(o.baris); var t = o.baris.filter(function (b) { return b.j === 'total'; }); o.total = o.s ? o.total0 : t.length ? t[t.length - 1].t : ''; o.kosong = !o.s && !o.baris.some(function (b) { return b.j !== 'info'; }); o.awas = o.awas || []; if (x) { o.tanda = x.tanda; o.sidik = x.sidik; o.paksa = x.paksa; } F.O.push(o); }
    pasang2();
  }
  function pasang2() {
    var P = F.P, A = F.O.filter(function (o) { return !o.lewati; }), H = P.pasangkan(A, D.orang), hit = {}; F.setuju = false;
    A.forEach(function (o, i) { var h = H[i]; o.orang = o.manual || h.orang || ''; o.sebab = o.manual ? '' : h.sebab || ''; o.lewat = o.manual ? 'tangan' : h.lewat || ''; if (o.s && !o.manual) pasangPdf(o); if (o.orang) hit[o.orang] = (hit[o.orang] || 0) + 1; });
    A.forEach(function (o) { if (o.orang && hit[o.orang] > 1) { o.sebab = 'Dipasangkan ke orang yang sama dengan baris lain'; o.dobel = true; } else o.dobel = false; if (o.campur) o.sebab = 'Ada nama ' + o.campur + ' juga di halaman ini. Pisahkan dulu halamannya'; if (o.kosong) o.sebab = 'Tidak ada pendapatan, potongan, atau total di slip ini'; o.beres = !!o.orang && !o.dobel && !o.kosong && !o.campur; });
  }
  /** PDF per orang: nama di dalam DAN nama file harus menunjuk orang yang sama; pilihan tangan bulan lalu diingat dari nomor karyawan + nama di slip */
  function pasangPdf(o) {
    var N = F.K.kNama, r = o.no && (D.ingat || []).filter(function (x) { return x.no === o.no; })[0], sari = function (s) { return s.replace(/\b(SLIP|GAJI|PAYSLIP|SALARY|KARYAWAN|HAL|HALAMAN|PDF|SCAN|WHL|JANUARI|FEBRUARI|MARET|APRIL|MEI|JUNI|JULI|AGUSTUS|SEPTEMBER|OKTOBER|NOVEMBER|DESEMBER)\b/g, ' ').replace(/\s+/g, ' ').trim(); }, n0 = N(o.s.berkas.replace(/\.[a-z]+$/i, '')), nf = sari(n0);
    if (r && N(r.nama) === N(o.nama) && orangApp(r.orang)) { o.orang = r.orang; o.lewat = 'ingat'; o.sebab = ''; }
    if (o.s.asli && nf && n0 !== N(o.nama) && nf !== sari(N(o.nama))) { o.orang = ''; o.sebab = 'Nama file ' + o.s.berkas + ' beda dari nama di dalamnya'; }
    if (!o.orang && /^Nama tidak ada/.test(o.sebab)) { var m = F.P.urutMirip(o.nama, D.orang)[0]; if (m && m.dekat) o.sebab = 'Ejaan beda. Mirip ' + m.nama + '?'; }
  }
  function perlu(o) { return !!(o.beda || o.rusak.length || o.awas.length); }
  function orangApp(id) { return D.orang.filter(function (a) { return a.id === id; })[0] || null; }
  function hitung() { var A = F.O.filter(function (o) { return !o.lewati; }), n = function (f) { return A.filter(f).length; }; return { kirim: n(function (o) { return o.beres; }), pilih: n(function (o) { return !o.beres; }), awas: n(function (o) { return o.beres && perlu(o); }), lewat: F.O.length - A.length, nama: n(function (o) { return o.beres && !o.s && o.lewat === 'nama'; }), aw: A.filter(function (o) { return o.beres && o.awas.length; }), beda: n(function (o) { return o.beres && o.beda; }), rusak: n(function (o) { return o.beres && o.rusak.length; }), tanpaAkun: n(function (o) { var a = o.beres && orangApp(o.orang); return a && !a.akun; }) }; }
  function bulanBeda() { var L = [F.bulanFile].concat(F.L.filter(function (l) { return l.pakai; }).map(function (l) { return l.bulan; })).join(',').split(',').filter(function (b, i, A) { return b && b !== F.bulan && A.indexOf(b) === i; }); if (F.S) F.O.forEach(function (o) { var b = o.s.bulan; if (!o.lewati && b && b !== F.bulan && L.indexOf(b) < 0) L.push(b); }); return F.bulan ? L : []; }
  function slipF(o) { var a = orangApp(o.orang); return { nama: a ? a.nama : o.nama, idKartu: a ? a.kode : o.id, jabatan: a ? a.jabatan : o.jabatan, bulanTeks: F.bulan ? blnTeks(F.bulan) : '', versi: 1, dibagikan: '', baris: o.baris.map(function (b) { return [b.j, b.l, F.P.samar(b.l, b.t)]; }) }; }

  /* ---------- gaya ---------- */
  function gaya() {
    if (document.getElementById('slGaya')) return; var st = document.createElement('style'); st.id = 'slGaya';
    st.textContent = '.slLapis .w3-isi{min-width:0;max-width:100%}.slJ{display:block;font-size:17px;font-weight:800;margin-bottom:2px}.slKet{font-size:13px;line-height:1.5;color:var(--w3-rd);font-weight:600;margin:4px 0;overflow-wrap:anywhere}.slBr{display:flex;justify-content:space-between;gap:14px;padding:8px 0;border-top:1px solid var(--w3-gr);font-size:14.5px;line-height:1.4}.slBr:first-of-type{border-top:0}.slBr span{color:var(--w3-rd);min-width:0;overflow-wrap:anywhere}.slBr b{text-align:right;font-variant-numeric:tabular-nums;max-width:58%;overflow-wrap:anywhere}.slBr.t span,.slBr.t b{color:var(--w3-tk);font-weight:800}.slBr.t{border-top:1.5px solid var(--w3-tp)}'
      + '.slTot{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 12px;font-weight:800}.slTot b{font-size:22px;font-variant-numeric:tabular-nums}.slLapis .w3-chips{flex-wrap:wrap}.slLapis .w3-baris .tx{min-width:0}.slLapis .w3-baris .tx b,.slLapis .w3-baris .tx small{overflow-wrap:anywhere;white-space:normal}.slLapis .w3-baris .w3-lenc{align-self:center}.slKn{flex:none;text-align:right;display:grid;gap:4px;justify-items:end;font-weight:800;font-size:14px;font-variant-numeric:tabular-nums}'
      + '.slSetuju{display:flex;gap:12px;align-items:flex-start;font-size:14px;line-height:1.45;font-weight:700;cursor:pointer;padding:4px 0}.slSetuju input{flex:none;width:24px;height:24px;margin:0;accent-color:var(--w3-u2)}.slSetuju ul{margin:4px 0 0;padding-left:18px;font-weight:600;color:var(--w3-rd)}.slFile{position:absolute;opacity:0;width:1px;height:1px}.slLapis label.w3-utama,.slLapis label.w3-kedua{cursor:pointer;width:100%;box-sizing:border-box;margin-top:12px}.slKol{padding:12px 0;border-top:1px solid var(--w3-gr)}.slKol:first-of-type{border-top:0}.slKol b{font-size:14.5px;overflow-wrap:anywhere}.slKol select.w3-isian{margin-top:6px}.slKol.ragu select.w3-isian{border:2px solid #d98a00}.slLapis details summary{font-weight:700;font-size:14px;min-height:44px;display:flex;align-items:center;cursor:pointer}'
      + '.slHal{margin:12px 0 0;overflow:auto;border-radius:14px;background:#fff;border:1px solid var(--w3-gr);-webkit-overflow-scrolling:touch}.slHal button{display:block;width:100%;padding:0;border:0;background:#fff;cursor:pointer}.slHal button+button{border-top:1px solid #ccc}.slHal img{display:block;width:100%;height:auto}.slHal.besar button{width:210%}'
      + '.slKet+.w3-isian,.slKet+.w3-kecilT{margin-top:12px}'
      + '.slFile+.slKet{margin:16px 0 12px}.slLapis .w3-tab{margin-bottom:14px}.slLapis .w3-kotak .w3-chips{margin-top:8px}.slDua{display:grid;gap:10px;margin-top:14px}.slDua .w3-kedua,.slDua .w3-utama,.slDua .w3-bahaya{width:100%}';
    document.head.appendChild(st);
  }
  function kotak(h) { return '<div class="w3-kotak" data-w3u>' + h + '</div>'; }
  function gl() { return galat ? W.pesan('salah', 'Belum berhasil', esc(galat)) : ''; }
  function br(l, v, t) { return '<div class="slBr' + (t ? ' t' : '') + '"><span>' + esc(l) + '</span><b>' + esc(v) + '</b></div>'; }
  function slipHtml(s) {
    if (s.hal) return halHtml(s.hal);
    var A = function (j) { return s.baris.filter(function (b) { return b[0] === j; }); }, pot = function (b) { return /potong|deduct/i.test(b[1]); }, sub = A('subtotal'), h = '', T = A('total');
    if (T.length) h += kotak(T.map(function (b) { return '<div class="slTot"><span>' + esc(b[1]) + '</span><b>' + esc(b[2]) + '</b></div>'; }).join(''));
    var bag = function (j, L, S) { if (L.length || S.length) h += kotak('<b class="slJ">' + j + '</b>' + L.map(function (b) { return br(b[1], b[2]); }).join('') + S.map(function (b) { return br(b[1], b[2], 1); }).join('')); };
    bag('Pendapatan', A('pendapatan'), sub.filter(function (b) { return !pot(b); })); bag('Potongan', A('potongan'), sub.filter(pot)); bag('Keterangan', A('info'), []); return h;
  }
  function tabHtml() { return KELOLA ? W.tab([{ t: 'Slip saya', attr: 'data-k="tab:saya"' }, { t: 'Bagikan', attr: 'data-k="tab:bagi"' }], HAL === 'bagi' ? 1 : 0) : ''; }

  /* ---------- layar ---------- */
  function isiSaya() { return gl() + (SAYA.length ? SAYA.map(function (x) { return W.baris({ attr: 'data-k="buka:' + esc(x.id) + '"', nama: x.bulanTeks, ket: 'Dibagikan ' + tgl(x.dibagikan) + (x.versi > 1 ? ' · versi ' + x.versi : ''), ikon: 'dokumen', kananHtml: x.baru ? W.lencana('Baru', 'hijau') : '' }); }).join('') : W.kosong({ gambar: 'dokumen', ikon: 'dokumen', judul: 'Belum ada slip gaji', ket: 'Slip muncul di sini sesudah dibagikan.' })); }
  function isiBagi() {
    var P = [0, -1, -2, -3].map(function (n) { return geser(D.kini, n); }), b = F ? F.bulan : '';
    return gl() + (D.privat ? '' : W.pesan('salah', 'Penyimpanan slip sedang terbuka untuk akun lain', 'Slip baru ditahan sampai aksesnya ditutup. Hubungi tim App.'))
      + kotak('<b class="slJ">Bagikan slip gaji</b><label class="w3-label">Slip untuk bulan</label>' + W.chip(P.map(function (x) { return { t: blnTeks(x), on: x === b, attr: 'data-k="bulan:' + x + '"' }; }))
        + '<label class="w3-utama" for="sl_file"><span>' + (sibuk === 'baca' ? 'Membaca file…' : 'Pilih file slip gaji') + '</span></label><input class="slFile" id="sl_file" type="file" data-file="1" multiple' + (sibuk ? ' disabled' : '') + '>'
        + '<p class="slKet">Bisa .rar, .zip, PDF, atau Excel. Belum ada yang terkirim sampai kamu periksa dan ketuk Bagikan.</p><p class="slKet">Filenya masih berupa link? Download dulu filenya, lalu pilih di sini.</p><button type="button" class="w3-kecilT" data-k="contoh">Unduh contoh Excel</button>')
      + (D.bulan.length ? '<label class="w3-label">Sudah dibagikan</label>' + D.bulan.map(function (x) { return W.baris({ attr: 'data-k="kebulan:' + x.bulan + '"', nama: x.teks, ket: x.jumlah + ' orang, ' + x.dibuka + ' sudah membuka', ikon: 'jadwal' }); }).join('') : '');
  }
  function isiKolom() {
    var h = gl(), pk = F.L.filter(function (l) { return l.pakai; });
    if (F.L.length > 1) h += kotak('<b class="slJ">Lembar yang dipakai</b><p class="slKet">File ini punya ' + F.L.length + ' lembar berisi gaji. Pilih yang mau dibagikan.</p>' + W.chip(F.L.map(function (l, i) { return { t: l.nama + (l.sembunyi ? ' (tersembunyi)' : ''), on: l.pakai, attr: 'data-k="lembar:' + i + '"' }; })));
    if (F.ganda.length) h += W.pesan('awas', 'Lembar ' + esc(F.ganda.join(', ')) + ' tidak ikut', 'Isinya lebih dari satu orang dan bukan tabel.');
    pk.forEach(function (l) {
      var li = F.L.indexOf(l), K = l.kolom.slice().sort(function (a, b) { return (a.yakin ? 1 : 0) - (b.yakin ? 1 : 0); }), ragu = K.filter(function (k) { return !k.yakin; }).length;
      h += kotak('<b class="slJ">' + (pk.length > 1 ? esc(l.nama) : 'Isi tiap kolom') + '</b><p class="slKet">' + (adaOrang(l) ? ragu ? ragu + ' kolom perlu dicek, ada di urutan atas.' : 'Semua kolom sudah dikenali. Ubah kalau ada yang salah.' : 'Pilih dulu kolom mana yang berisi nama atau ID karyawan.') + '</p>'
        + K.map(function (k) { var i = l.kolom.indexOf(k); return '<div class="slKol' + (k.yakin ? '' : ' ragu') + '"><b>' + esc(k.label) + '</b><p class="slKet">Contoh isi: ' + esc(k.contoh ? F.P.samar(k.label, k.contoh).slice(0, 40) : 'kosong') + (k.mati ? ' · disembunyikan di Excel' : '') + '</p><select class="w3-isian" data-kol="' + li + ':' + i + '" aria-label="Jenis kolom ' + esc(k.label) + '">' + JENIS.filter(function (j) { return !l.per || !/^(nama|id|jabatan)$/.test(j[0]); }).map(function (j) { return '<option value="' + j[0] + '"' + (j[0] === k.jenis ? ' selected' : '') + '>' + j[1] + '</option>'; }).join('') + '</select></div>'; }).join(''));
    }); return h;
  }
  function lencanaO(o) { return o.lewati ? W.lencana('Dilewati', 'abu') : !o.beres ? W.lencana('Pilih orang', 'merah') : perlu(o) ? W.lencana('Cek', '') : W.lencana(o.lewat === 'tangan' ? 'Dipilih' : o.lewat === 'ingat' ? 'Diingat' : 'Cocok', 'hijau'); }
  function daftarO() {
    var L = F.O.filter(function (o) { return F.saring === 'pilih' ? !o.lewati && !o.beres : F.saring === 'awas' ? !o.lewati && o.beres && perlu(o) : F.saring === 'lewat' ? o.lewati : true; }), u = function (o) { return o.lewati ? 3 : !o.beres ? 0 : perlu(o) ? 1 : 2; };
    return L.length ? L.slice().sort(function (a, b) { return u(a) - u(b); }).map(function (o) { var a = !o.lewati && orangApp(o.orang), n = o.nama || o.id || 'Tanpa nama'; return W.baris({ attr: 'data-k="orang3:' + o.k + '"', nama: n, tanpaFoto: 1, ket: o.lewati ? o.asal : !o.beres ? o.sebab || 'Belum dipasangkan' : 'Ke ' + a.nama + ' · ' + a.kode, kananHtml: '<span class="slKn">' + (o.total ? '<span>' + esc(o.total) + '</span>' : '') + lencanaO(o) + '</span>' }); }).join('') : '<p class="slKet">Tidak ada.</p>';
  }
  function awasan(n) { var L = []; if (F.tolak && F.tolak.length) L.push(F.tolak.length + ' file tidak ikut dibagikan'); n.aw.slice(0, 6).forEach(function (o) { L.push(o.nama + ': ' + o.awas.join('. ')); }); if (n.aw.length > 6) L.push((n.aw.length - 6) + ' orang lain juga perlu dicek'); bulanBeda().forEach(function (b) { var c = F.S ? F.O.filter(function (o) { return !o.lewati && o.s.bulan === b; }).length : 0; L.push((c ? c + ' slip tertulis ' : 'File menyebut ') + blnTeks(b) + ', yang dipilih ' + blnTeks(F.bulan)); }); if (n.nama) L.push(n.nama + ' orang dipasangkan dari nama saja, file tidak memuat ID'); if (n.beda) L.push(n.beda + ' orang: total di file tidak sama dengan jumlah komponennya'); if (n.rusak) L.push(n.rusak + ' orang punya sel rumus yang rusak atau kosong, sel itu tidak ikut tampil di slip'); return L; }
  function isiPeriksa() {
    var n = hitung(), Aw = awasan(n), P = [0, -1, -2, -3].map(function (x) { return geser(D.kini, x); });
    return gl() + kotak('<b class="slJ">Slip untuk bulan</b>' + W.chip(P.map(function (x) { return { t: blnTeks(x), on: x === F.bulan, attr: 'data-k="bulan:' + x + '"' }; })))
      + (F.S && !F.bulan && F.S.some(function (s) { return s.bulan && F.S[0].bulan && s.bulan !== F.S[0].bulan; }) ? W.pesan('awas', 'Bulan di dalam slip tidak sama', 'Pilih bulan yang benar di atas.') : '')
      + (F.tolak && F.tolak.length ? W.pesan('awas', F.tolak.length + ' file tidak ikut', F.tolak.slice(0, 12).map(function (x) { return esc(x.nama + ': ' + x.sebab); }).join('<br>') + (F.tolak.length > 12 ? '<br>dan ' + (F.tolak.length - 12) + ' lainnya' : '')) : '')
      + (n.pilih ? W.pesan('salah', n.pilih + ' orang belum cocok', 'Ketuk namanya, lalu pilih orangnya atau lewati.') : '')
      + (Aw.length && n.kirim ? kotak('<label class="slSetuju"><input type="checkbox" data-setuju="1"' + (F.setuju ? ' checked' : '') + '><span>Sudah saya cek, tetap bagikan<ul>' + Aw.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></span></label>') : '')
      + (n.tanpaAkun ? '<p class="slKet">' + n.tanpaAkun + ' orang belum pernah masuk App. Slipnya menunggu sampai mereka masuk.</p>' : '')
      + W.chip([['semua', 'Semua', F.O.length], ['pilih', 'Belum cocok', n.pilih], ['awas', 'Perlu dicek', n.awas], ['lewat', 'Dilewati', n.lewat]].filter(function (x) { return x[0] === 'semua' || x[2]; }).map(function (x) { return { t: x[1], n: x[2], on: F.saring === x[0], attr: 'data-k="saring:' + x[0] + '"' }; }))
      + '<div style="margin-top:12px">' + daftarO() + '</div>'
      + kotak('<p class="slKet">' + esc(F.nama) + '</p>' + (F.catat.length ? '<details><summary>' + F.catat.length + ' baris file tidak dianggap orang</summary>' + F.catat.map(function (t) { return '<p class="slKet">' + esc(t) + '</p>'; }).join('') + '</details>' : '') + (F.S ? '<p class="slKet">Tiap orang menerima PDF aslinya, apa adanya.</p>' : '<button type="button" class="w3-kecilT" data-k="kekolom">Atur kolom</button>'));
  }
  function isiOrang3() {
    var o = X.o, a = !o.lewati && orangApp(o.orang);
    return gl() + (o.lewati ? W.pesan('awas', 'Dilewati', o.sembunyi ? 'Baris ini disembunyikan di Excel, jadi tidak dibagikan kecuali kamu pakai.' : 'Slip ini tidak dibagikan.') : !o.beres ? W.pesan('salah', esc(o.sebab || 'Belum dipasangkan'), 'Pilih orangnya sendiri, App tidak menebak.') : '') + (!o.lewati && o.awas.length ? W.pesan('awas', 'Cek dulu', esc(o.awas.join('. ')) + '.') : '') + (!o.lewati && o.beda ? W.pesan('awas', 'Total tidak sama', esc(o.beda) + '. Slip tetap memakai angka dari file.') : '') + (!o.lewati && o.rusak.length ? W.pesan('awas', 'Sel rusak atau kosong', esc(o.rusak.join(', ')) + ' tidak ikut tampil. Betulkan di Excel lalu pilih file lagi.') : '')
      + kotak('<b class="slJ">Di file</b>' + br('Nama', o.nama || '-') + (o.id || o.no ? br('ID', o.id || o.no) : '') + (o.s && o.s.rek ? br('Rekening', '••••' + o.s.rek.slice(-4)) : '') + (o.jabatan ? br('Jabatan', o.jabatan) : '') + br('Letak', o.asal)) + kotak('<b class="slJ">Dikirim ke</b>' + (a ? br('Nama', a.nama) + br('ID', a.kode) + br('Jabatan', a.jabatan || '-') : '<p class="slKet">Belum ada.</p>') + '<div class="slDua">' + (o.lewati ? '<button type="button" class="w3-kedua" data-k="pakai"><span>Ikut dibagikan</span></button>' : '<button type="button" class="' + (o.beres ? 'w3-kedua' : 'w3-utama') + '" data-k="pilihorang"><span>' + (a ? 'Ganti orang' : 'Pilih orang') + '</span></button><button type="button" class="w3-kedua" data-k="lewati"><span>Lewati, jangan dibagikan</span></button>') + '</div>')
      + '<label class="w3-label">Isi slip yang dilihat penerima</label>' + (o.s ? X.hal ? halHtml(X.hal) : galatHal() : slipHtml(slipF(o)));
  }
  function galatHal() { return X.galatHal ? '<p class="slKet">' + esc(X.galatHal) + '</p>' : W.memuat(2); }
  function muatHal() { var x = X, g = GEN; if (!x.o.s || x.hal) return; F.K.gambar(x.o.s).then(function (h) { x.hal = h; }, function (e) { x.galatHal = e.jelas ? e.message : 'Halaman tidak bisa ditampilkan di HP ini.'; }).then(function () { if (g === GEN && X === x && HAL === 'orang3') lapis(); }); }
  /** halaman slip (gambar dari PDF asli). Ketuk = perbesar */
  function halHtml(H) { return '<div class="slHal' + (X.besar ? ' besar' : '') + '">' + H.map(function (b, i) { return '<button type="button" data-k="besar" aria-label="' + (X.besar ? 'Kecilkan' : 'Perbesar') + ' halaman ' + (i + 1) + '"><img alt="Slip gaji halaman ' + (i + 1) + '" src="data:image/jpeg;base64,' + esc(b) + '"></button>'; }).join('') + '</div><p class="slKet">Ketuk slip untuk ' + (X.besar ? 'mengecilkan' : 'memperbesar') + '.</p>'; }
  function daftarA() { var q = cari.toUpperCase().trim().split(/\s+/).filter(Boolean), pakai = {}; F.O.forEach(function (o) { if (!o.lewati && o !== X.o && o.orang) pakai[o.orang] = 1; }); var L = F.P.urutMirip(X.o.nama, D.orang).filter(function (a) { var t = (a.nama + ' ' + a.kode + ' ' + a.id + ' ' + a.jabatan).toUpperCase(); return q.every(function (k) { return t.indexOf(k) >= 0; }); }); return L.length ? L.slice(0, 60).map(function (a) { return W.baris({ attr: 'data-k="ambil:' + a.id + '"', nama: a.nama, ket: a.kode + ' · ' + (a.jabatan || '-'), kananHtml: pakai[a.id] ? W.lencana('Sudah dipakai', 'abu') : '' }); }).join('') + (L.length > 60 ? '<p class="slKet">Ketik nama atau ID untuk mempersempit.</p>' : '') : '<p class="slKet">Tidak ketemu. Orang yang belum terdaftar di App harus dilewati dulu.</p>'; }
  function isiBulan() {
    var L = B.list, A = L.filter(function (x) { return x.status === 'AKTIF'; }), n = A.filter(function (x) { return x.dibuka; }).length;
    return gl() + W.chip([['semua', 'Semua', A.length], ['belum', 'Belum membuka', A.length - n], ['sudah', 'Sudah membuka', n], ['tutup', 'Diganti / ditarik', L.length - A.length]].map(function (x) { return { t: x[1], n: x[2], on: B.saring === x[0], attr: 'data-k="bsaring:' + x[0] + '"' }; })) + '<div style="margin-top:12px">'
      + (L.filter(function (x) { return B.saring === 'tutup' ? x.status !== 'AKTIF' : x.status === 'AKTIF' && (B.saring === 'semua' || (B.saring === 'sudah') === !!x.dibuka); }).map(function (x) { return W.baris({ attr: 'data-k="lihatF:' + esc(x.id) + '"', nama: x.nama, ket: x.status !== 'AKTIF' ? 'Versi ' + x.versi + ' · ' + tgl(x.ditutup) : x.dibuka ? 'Dibuka ' + tgl(x.dibuka) : x.kode + ' · ' + (x.jabatan || '-'), kananHtml: x.status === 'DITARIK' ? W.lencana('Ditarik', 'merah') : x.status === 'DIGANTI' ? W.lencana('Diganti', 'abu') : x.dibuka ? W.lencana('Dibuka', 'hijau') : W.lencana('Belum', 'abu') }); }).join('') || '<p class="slKet">Tidak ada.</p>') + '</div>'
      + kotak('<b class="slJ">Ada slip yang salah?</b><p class="slKet">Bagikan lagi file yang sudah dibetulkan untuk bulan ini. Hanya orang yang isinya berbeda yang diganti.</p><div class="slDua"><button type="button" class="w3-kedua" data-k="riwayat"><span>Riwayat</span></button>' + (A.length ? '<button type="button" class="w3-bahaya" data-k="tarikSemua"><span>Tarik semua slip bulan ini</span></button>' : '') + '</div>');
  }
  function simpanBawah(o) { return W.bawah([{ t: sibuk === 'png' ? 'Menyiapkan…' : SIAP && SIAP.k === o + 'png' ? 'Ketuk untuk membagikan' : 'Simpan gambar', jenis: 'kedua', attr: 'data-k="berkas:png"', mati: !!sibuk }, { t: sibuk === 'pdf' ? 'Menyiapkan…' : SIAP && SIAP.k === o + 'pdf' ? 'Ketuk untuk membagikan' : 'Simpan PDF', attr: 'data-k="berkas:pdf"', mati: !!sibuk }]); }
  function pasang(d, nama, t, h, dari) {
    var g = d.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, L = d._lay, fn = function () { d.innerHTML = h; };
    if (!L) fn(); else W.ganti(d, fn, { arah: L.n === nama || L.t === t ? 'diam' : t > L.t ? 'maju' : 'mundur', dari: dari }); g = d.querySelector('.w3-gulir'); if (g && L && L.n === nama) g.scrollTop = galat ? 0 : y; d._lay = { n: nama, t: t }; W.paralaks(d);
  }
  function lapis() {
    if (!el) return; var o = { kembali: 'data-k="mundur" data-w3-kembali', kecil: '', judul: 'Slip gaji', pendek: 1 }, isi = '', bw = '', dari = KLIK; KLIK = null;
    if (HAL === 'jadi') { var J = B.hasil, t = J.baru + J.ganti; pasang(el, HAL, TINGKAT[HAL], W.sukses({ judul: t ? 'Slip sudah dibagikan' : 'Tidak ada yang berubah', nama: 'Slip gaji ' + J.bulanTeks, ket: t + ' orang menerima slip', rinci: [['Slip baru', String(J.baru)], ['Diganti', String(J.ganti)], ['Sudah sama, dilewati', String(J.sama)]], bawah: [{ t: 'Lihat siapa sudah membuka', attr: 'data-k="kebulan:' + J.bulan + '"', mati: !!sibuk }] }), dari); return; }
    if (HAL === 'saya') { isi = tabHtml() + (SAYA ? isiSaya() : memuat ? W.memuat(3) : W.gagal({ judul: 'Slip gaji belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-k="ulang"' } })); o.kecil = 'Hanya kamu yang melihat slip ini'; }
    else if (HAL === 'bagi') { isi = tabHtml() + (D ? isiBagi() : memuat ? W.memuat(3) : W.gagal({ judul: 'Belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-k="ulang"' } })); o.kecil = 'Khusus kamu'; }
    else if (HAL === 'lihat') { var s = X.slip; o.judul = s.bulanTeks; o.kecil = 'Slip gaji'; isi = gl() + kotak('<b class="slJ">' + esc(s.nama) + '</b><p class="slKet">' + esc(s.idKartu + (s.jabatan ? ' · ' + s.jabatan : '')) + '</p>') + slipHtml(s) + '<p class="slKet">Dibagikan ' + tgl(s.dibagikan) + (s.versi > 1 ? ', versi ' + s.versi : '') + '.</p>'; bw = simpanBawah(s.id); }
    else if (HAL === 'kolom') { o.judul = 'Cocokkan kolom'; o.kecil = 'Bagikan slip gaji'; isi = isiKolom(); bw = W.bawah([{ t: 'Lanjut periksa', attr: 'data-k="keperiksa"' }]); }
    else if (HAL === 'periksa') { var n = hitung(), Aw = awasan(n), siap = F.bulan && n.kirim && !n.pilih && (!Aw.length || F.setuju); o.judul = 'Periksa dulu'; o.kecil = n.kirim + ' dari ' + (F.O.length - n.lewat) + ' orang cocok'; isi = isiPeriksa(); bw = W.bawah([{ t: sibuk === 'naik' ? 'Mengunggah…' : sibuk ? 'Membagikan…' : !F.bulan ? 'Pilih bulannya dulu' : n.pilih ? n.pilih + ' orang belum cocok' : !n.kirim ? 'Tidak ada yang dibagikan' : Aw.length && !F.setuju ? 'Centang dulu yang di atas' : 'Bagikan ke ' + n.kirim + ' orang', attr: 'data-k="bagikan"', mati: !!sibuk || !siap }]); }
    else if (HAL === 'orang3') { o.judul = X.o.nama || X.o.id || 'Tanpa nama'; o.kecil = 'Periksa slip'; isi = isiOrang3(); }
    else if (HAL === 'orang') { o.judul = 'Pilih orang'; o.kecil = 'Di file: ' + (X.o.nama || X.o.id || 'tanpa nama'); isi = '<input class="w3-isian" id="sl_cari" type="search" autocomplete="off" placeholder="Cari nama atau ID" aria-label="Cari nama atau ID" value="' + esc(cari) + '"><div id="slDaftarA" style="margin-top:12px">' + daftarA() + '</div>'; }
    else if (HAL === 'bulan') { o.judul = B.bulanTeks; o.kecil = 'Slip yang dibagikan'; isi = isiBulan(); }
    else if (HAL === 'lihatF') { var q = X.slip; o.judul = q.nama; o.kecil = 'Slip gaji ' + q.bulanTeks; isi = gl() + (q.status !== 'AKTIF' ? W.pesan('awas', q.status === 'DITARIK' ? 'Sudah ditarik' : 'Sudah diganti', 'Penerima tidak melihat slip ini lagi.') : '') + slipHtml(q); if (q.status === 'AKTIF') bw = W.bawah([{ t: sibuk ? 'Menarik…' : 'Tarik slip ini', jenis: 'bahaya', attr: 'data-k="tarik"', mati: !!sibuk }]); }
    else if (HAL === 'riwayat') { o.judul = 'Riwayat'; o.kecil = 'Slip gaji ' + B.bulanTeks; isi = kotak(B.riwayat.length ? B.riwayat.map(function (r) { return br(tgl(r.waktu) + ' · ' + r.oleh, ({ bagikan: 'Dibagikan ke ', ganti: 'Diganti untuk ', tarik: 'Ditarik dari ' }[r.aksi] || '') + r.nama + ' (' + r.ket + ')'); }).join('') : '<p class="slKet">Belum ada riwayat.</p>'); }
    pasang(el, HAL, TINGKAT[HAL], '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi">' + isi + '</main></div>' + bw, dari);
  }

  /* ---------- aksi ---------- */
  function tanya(j, k, tombol, ya, bahaya) { if (LB) return; var l = W.lembar('<b class="slJ">' + esc(j) + '</b><p class="slKet" style="max-height:40vh;overflow:auto">' + esc(k) + '</p><div class="slDua"><button type="button" class="' + (bahaya ? 'w3-bahaya' : 'w3-utama') + '" data-lb="ya"><span>' + esc(tombol) + '</span></button><button type="button" class="w3-kedua" data-lb="batal"><span>Batal</span></button></div>', { tutup: function () { if (LB === l) LB = null; } }); LB = l; l.el.addEventListener('click', function (e) { var b = e.target.closest('[data-lb]'); if (!b) return; l.tutup(); if (b.getAttribute('data-lb') === 'ya') ya(); }); }
  /** unggah PDF satu per satu (3 jalur). Yang sudah sampai tidak diulang, juga kalau App tertutup lalu file yang sama dipilih lagi. Belum terlihat karyawan. */
  function naikkan(L) {
    var K = F.K, g = GEN, tot = L.length, urut = Promise.resolve(), henti = null, hitungan = function () { if (g === GEN) tulisan('bagikan', 'Mengunggah ' + L.filter(function (o) { return o.tanda; }).length + ' dari ' + tot + '…'); };
    return Promise.all(L.map(function (o) { return o.sidik || !o.s.asli ? null : K.sidik(o.s.u8).then(function (h) { o.sidik = h; }); })).then(function () { var S = L.filter(function (o) { return !o.tanda && o.sidik && !o.paksa; }); return S.length ? panggil('sudah', { sidik: S.map(function (o) { return o.sidik; }) }, 60000).then(function (h) { S.forEach(function (o) { if (h.tanda[o.sidik]) o.tanda = h.tanda[o.sidik]; }); }) : null; }).then(function () {
      hitungan(); var Q = L.filter(function (o) { return !o.tanda; });
      function satu(o, lagi) { var p = urut.then(function () { return K.gambar(o.s); }); urut = p.catch(function () { }); return p.then(function (hal) { return panggil('halaman', { slip: [{ pdf: o.s.asli ? K.b64(o.s.u8) : '', hal: hal }] }, 180000); }).then(function (h) { o.tanda = h.tanda[0]; hitungan(); }).catch(function (e) { if (lagi && g === GEN && !henti && !(e.h && e.h.pesan)) return satu(o, false); throw e; }); }
      function jalur() { var o = Q.shift(); return !o || henti ? Promise.resolve() : satu(o, true).then(jalur, function (e) { henti = henti || e; }); }
      return Promise.all([jalur(), jalur(), jalur()]);
    }).then(function () { if (henti) { var s = L.filter(function (o) { return o.tanda; }).length; throw new Error(henti.message + ' Sudah terunggah ' + s + ' dari ' + tot + ', belum ada yang terlihat karyawan. Ketuk Bagikan untuk melanjutkan.'); } });
  }
  function bagikan(ganti, ulang) {
    var L = F.O.filter(function (o) { return !o.lewati && o.beres; }), bln = F.bulan, kunci = null, kirim = function () { sibuk = 'bagikan'; if (F && F.S) tulisan('bagikan', 'Membagikan…'); return panggil('bagikan', { bulan: bln, ganti: ganti === true, slip: L.map(function (o) { return o.s ? { orang: o.orang, berkas: o.tanda, ingat: (o.manual || o.lewat === 'ingat') && o.no && !/^\d{16}$/.test(o.no.replace(/\D/g, '')) ? { no: o.no, nama: o.nama } : undefined } : { orang: o.orang, baris: slipF(o).baris }; }) }, 180000); };
    if (F.S && navigator.wakeLock) try { navigator.wakeLock.request('screen').then(function (k) { kunci = k; }, function () { }); } catch (e) { /* layar boleh mati */ }
    var lepas = function () { if (kunci) kunci.release().catch(function () { }); };
    kerja(F.S ? 'naik' : 'bagikan', function () { return F.S ? naikkan(L).then(kirim) : kirim(); }, function (h) { lepas(); B = { hasil: h }; F = null; X = null; D = null; HAL = 'jadi'; lapis(); if (W.rayakan) W.rayakan(el); },
      function (e) {
        lepas(); if (e.h && e.h.berkasHilang && !ulang) { L.forEach(function (o) { if (e.h.berkasHilang.indexOf(o.tanda) >= 0) { o.tanda = ''; o.paksa = true; } }); bagikan(ganti, true); return true; }
        if (!(e.h && e.h.perluGanti)) return false; lapis(); tanya(e.message, 'Slip lama hilang dari App mereka: ' + e.h.orang.join(', '), 'Ganti slip lama', function () { bagikan(true); }); return true;
      });
  }
  function bukaBulan(b) { kerja('bulan', function () { return panggil('daftar', { bulan: b }); }, function (h) { B = { bulan: b, bulanTeks: h.bulanTeks, list: h.list, saring: 'semua' }; HAL = 'bulan'; lapis(); }); }
  function tarik(d) { kerja('tarik', function () { return panggil('tarik', d); }, function (h) { roti(h.pesan); D = null; X = null; HAL = 'bulan'; bukaBulan(B.bulan); }); }
  function berkas(tipe) {
    var s = X.slip, k = s.id + tipe, nama = 'Slip Gaji ' + s.bulanTeks + ' - ' + s.nama + '.' + tipe, mime = tipe === 'pdf' ? 'application/pdf' : 'image/png', g = GEN;
    var kirim = function (b) { return window.WHL_EKSPOR.simpan(nama, b, mime).then(function (c) { if (g !== GEN) return; if (c === 'ketuk') { SIAP = { k: k, b: b }; roti('Berkas siap. Ketuk sekali lagi.'); } else { SIAP = null; if (c === 'android' || c === 'unduh') roti('Tersimpan: ' + nama); } lapis(); }); };
    if (s.hal && tipe === 'png' && s.hal.length === 1) { nama = nama.replace(/png$/, 'jpg'); mime = 'image/jpeg'; }
    if (SIAP && SIAP.k === k) return void kirim(SIAP.b).catch(function (e) { galat = e.message; lapis(); }); /* langsung dari ketukan (iPhone) */
    kerja(tipe, function () { if (s.hal && mime === 'image/jpeg') return Promise.resolve(s.hal[0]); if (s.pdf && tipe === 'pdf') return panggil('berkas', { id: s.id }, 90000).then(function (h) { return h.pdf; }); return pustaka('WHL_SLIPPDF').then(function (P) { var d = Object.assign({}, s, { dibagikan: tgl(s.dibagikan) }); return s.hal ? tipe === 'pdf' ? P.b64(P.pdfGambar(s.hal)) : P.sambung(s.hal) : tipe === 'pdf' ? P.b64(P.pdf(d)) : P.png(d); }); }, function (b) { kirim(b).catch(function (e) { galat = e.message; lapis(); }); });
  }
  function contoh() { var K = ['ID', 'Nama', 'Jabatan', 'Hari kerja', 'Gaji pokok', 'Uang makan', 'Tunjangan', 'Lembur', 'BPJS', 'Kasbon', 'Potongan lain', 'Total diterima', 'Keterangan'], L = D.orang.filter(function (a) { return !a.driver; }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; }).map(function (a) { return [a.kode, a.nama, a.jabatan].concat(K.slice(3).map(function () { return ''; })); }); window.WHL_EKSPOR.excel('Contoh slip gaji', [['Slip gaji', [K].concat(L)]], roti); }
  function mundur() {
    if (sibuk) return roti('Tunggu sebentar, masih diproses.'); galat = ''; SIAP = null;
    if (HAL === 'lihat') { HAL = 'saya'; X = null; return muatSaya(); } if (HAL === 'orang') HAL = 'orang3'; else if (HAL === 'orang3') { HAL = 'periksa'; X = null; }
    else if (HAL === 'periksa' || (HAL === 'kolom' && !F.lanjut)) return tanya('Batal membagikan?', 'Pilihan di layar ini akan hilang. Belum ada slip yang terkirim.', 'Ya, batal', function () { F = null; HAL = 'bagi'; lapis(); }); else if (HAL === 'kolom') { return kePeriksa(); }
    else if (HAL === 'lihatF' || HAL === 'riwayat') { HAL = 'bulan'; X = null; } else if (HAL === 'bulan' || HAL === 'jadi') { HAL = 'bagi'; B = null; if (!D) return muatAwal(); } else return tutup();
    lapis();
  }
  function kePeriksa() { galat = ''; var pk = F.L.filter(function (l) { return l.pakai; }); if (!pk.length) galat = 'Pilih dulu lembar yang dipakai.'; else if (!pk.every(adaOrang)) galat = 'Pilih dulu kolom mana yang berisi nama atau ID karyawan.'; if (galat) return lapis(); pk.forEach(function (l) { l.kolom.forEach(function (k) { k.yakin = true; }); }); siapkan(); if (!F.O.length) { galat = 'Tidak ada baris yang berisi angka gaji. Cek jenis kolomnya.'; return lapis(); } F.lanjut = true; HAL = 'periksa'; lapis(); }
  function klik(ev) {
    var b = ev.target.closest('[data-k]'); if (!b || b.disabled) return; var s = b.getAttribute('data-k'), i = s.indexOf(':'), a = i < 0 ? s : s.slice(0, i), n = i < 0 ? '' : s.slice(i + 1);
    if (a === 'mundur') return mundur(); if (sibuk) return; galat = '';
    if (a === 'ulang') return HAL === 'bagi' ? muatAwal() : muatSaya(); if (a === 'tab') { if (HAL === n) return; HAL = n; return n === 'bagi' && !D ? muatAwal() : n === 'saya' ? muatSaya() : lapis(); }
    if (a === 'buka') { KLIK = b; return kerja('isi', function () { return panggil('isi', { id: n }); }, function (h) { X = { slip: h.slip }; SIAP = null; HAL = 'lihat'; lapis(); }, function (e) { if (!(e.h && e.h.hilang)) return false; muatSaya().then(function () { roti(e.message); }); return true; }); }
    if (a === 'berkas') return berkas(n); if (a === 'contoh') return contoh();
    if (a === 'bulan') { if (!F) F = { bulan: n, L: [], O: [] }; else { F.bulan = n; F.setuju = false; } return lapis(); }
    if (a === 'lembar') { F.L[+n].pakai = !F.L[+n].pakai; return lapis(); } if (a === 'kekolom') { HAL = 'kolom'; return lapis(); } if (a === 'keperiksa') return kePeriksa();
    if (a === 'saring') { F.saring = n; return lapis(); } if (a === 'orang3') { KLIK = b; X = { o: F.O.filter(function (o) { return o.k === n; })[0] }; HAL = 'orang3'; lapis(); return muatHal(); }
    if (a === 'pilihorang') { cari = ''; HAL = 'orang'; return lapis(); } if (a === 'ambil') { X.o.manual = n; pasang2(); HAL = 'orang3'; return lapis(); }
    if (a === 'lewati') { X.o.lewati = true; pasang2(); F.saring = 'semua'; HAL = 'periksa'; X = null; return lapis(); } if (a === 'pakai') { X.o.lewati = false; pasang2(); return lapis(); }
    if (a === 'bagikan') return F.S ? tanya('Bagikan slip ' + blnTeks(F.bulan) + '?', hitung().kirim + ' orang menerima PDF masing-masing. Jangan tutup App sampai selesai.', 'Bagikan', function () { bagikan(false); }) : bagikan(false); if (a === 'besar') { X.besar = !X.besar; return lapis(); } if (a === 'kebulan') { KLIK = b; return bukaBulan(n); } if (a === 'bsaring') { B.saring = n; return lapis(); }
    if (a === 'lihatF') { KLIK = b; return kerja('lihatF', function () { return panggil('lihat', { id: n }); }, function (h) { X = { slip: h.slip }; HAL = 'lihatF'; lapis(); }); }
    if (a === 'tarik') return tanya('Tarik slip ' + X.slip.nama + '?', 'Slip ' + X.slip.bulanTeks + ' hilang dari App orangnya. PDF yang sudah dia simpan tidak ikut hilang.', 'Tarik slip', function () { tarik({ id: X.slip.id }); }, true);
    if (a === 'tarikSemua') { var j = B.list.filter(function (x) { return x.status === 'AKTIF'; }).length; return tanya('Tarik ' + j + ' slip ' + B.bulanTeks + '?', 'Semua slip bulan ini hilang dari App. PDF yang sudah disimpan orangnya tidak ikut hilang.', 'Tarik semua', function () { tarik({ bulan: B.bulan, semua: true }); }, true); }
    if (a === 'riwayat') return kerja('riwayat', function () { return panggil('riwayat', { bulan: B.bulan }); }, function (h) { B.riwayat = h.list; HAL = 'riwayat'; lapis(); });
  }
  function ketik(ev) {
    var t = ev.target; if (!t.getAttribute) return; if (t.id === 'sl_cari') { cari = t.value; el.querySelector('#slDaftarA').innerHTML = daftarA(); return; } if (ev.type !== 'change') return;
    if (t.getAttribute('data-file')) return pilihFile(t); if (t.getAttribute('data-setuju')) { F.setuju = t.checked; return lapis(); }
    var k = t.getAttribute('data-kol'); if (k) { k = k.split(':'); var l = F.L[+k[0]], x = l.kolom[+k[1]]; if (/^(nama|id|jabatan)$/.test(t.value)) l.kolom.forEach(function (y) { if (y !== x && y.jenis === t.value) { y.jenis = 'info'; y.yakin = false; } }); x.jenis = t.value; x.yakin = true; galat = ''; lapis(); }
  }
  function tutup() { if (LB) LB.tutup(); if (!el) return false; var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (!F || !F.P) { X = SIAP = B = null; } return true; }
  function bersih() { GEN++; SIAPA = CEK = ''; SAYA = D = F = X = B = SIAP = null; KELOLA = false; cari = galat = sibuk = ''; memuat = false; HAL = 'saya'; }
  function buka(ctx) {
    CTX = ctx || CTX; var s = sesi(), k = akun(s); if (!punya(s)) { roti('Slip gaji belum tersedia untuk akun ini.'); return; } if (k !== SIAPA) { bersih(); SIAPA = k; }
    if (!el) { gaya(); var d = el = document.createElement('div'); el.className = 'lapis ksnLapis slLapis w3-layar'; document.body.appendChild(el); requestAnimationFrame(function () { d.classList.add('tampil'); }); el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ketik); }
    if (sibuk || (F && F.P)) return lapis(); /* pemeriksaan file yang belum selesai tidak hilang */ HAL = 'saya'; muatSaya();
  }
  window.WHL_SLIP = { pasang: function (ctx) { CTX = ctx || CTX; }, boleh: boleh, buka: buka, tutup: tutup, lupakan: function () { tutup(); bersih(); } };
})();
