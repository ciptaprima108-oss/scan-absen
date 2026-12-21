/* WHL App — DO SUBCON site MURATARA (app-dosubcon-12des, 12 Des 2026). Reza: "semuaa nya jadi APP".
 * Pilih subcon -> unit -> foto 3 kertas (Form PSU, Tiket Keluar ISP, Tiket Timbang SBL) -> baca otomatis -> cek kolom -> simpan.
 * Pembaca foto = lib/scan-do-mtb.js (sama dengan GASPOL Bayung). Server: INPUTDO MTB DoSubconApp.gs (pintu) + DoSubcon.gs (aturan).
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, LB = null, SUK = null, CTX = null, el = null, TOKEN = '', SIAPA = '', D = null, galat = '', memuat = false, HAL = 'foto', sibuk = '', prog = '', GEN = 0, NOBACA = 0;
  var S = null, N = {}, URUT = ['PSU', 'ISP', 'SBL'], NAMA = { PSU: ['Form PSU', 'kode 6 angka'], ISP: ['Tiket ISP', 'ISP-xxxxxx'], SBL: ['Tiket SBL', 'nomor + berat'] };
  var KOLOM = ['sbl', 'tanggal', 'jam', 'lambung', 'driver', 'bruto', 'tara', 'netto', 'isp', 'tglIsp', 'jamIsp', 'psu'];
  var LABEL = { sbl: 'No. Tiket Timbang (SBL)', tanggal: 'Tanggal (SBL)', jam: 'Jam (SBL)', lambung: 'No. Lambung', driver: 'Driver', bruto: 'Bruto (kg)', tara: 'Tara (kg)', netto: 'Netto (kg)', isp: 'No. Tiket Keluar (ISP)', tglIsp: 'Tgl Keluar ISP', jamIsp: 'Jam Keluar ISP', psu: 'Kode PSU (No. DO)' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function acak(n) { var a = new Uint8Array(n); window.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+m[2] - 1] + ' ' + m[1] : t || '-'; }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(x) { return x && x.user ? String(x.user.nrp || x.user.id || '').toUpperCase() : ''; }
  function ulang(sub) { NOBACA++; S = { subcon: sub || '', unit: '', file: {}, foto: {}, pra: {}, hasil: null, isi: {}, ket: '', baru: {}, basi: false, kosongOk: '' }; prog = ''; if (sibuk === 'baca') sibuk = ''; }

  /* ---------- cepat-muaratara-20des (Reza: "Coba kamu beneri semua loading2nya minta cepat") ----------
   * 1) Token DO Subcon diingat di sessionStorage (<= 100 menit; server 2 jam) -> buka ulang tidak lewat 2 server lagi.
   * 2) Daftar subcon/unit/riwayat terakhir diingat di HP (3 hari) -> layar langsung tampil, disegarkan diam-diam.
   * 3) Begitu foto siap, foto dikirim di belakang ke doSubconOcrPra: server MENYIMPAN foto (folder sementara) + OCR Google.
   *    Baca otomatis memakai hasil itu (Tesseract HP hanya cadangan); Simpan DO cukup mengirim 'pra:<id>' (tanpa foto lagi).
   *    Server lama (belum punya doSubconOcrPra) -> jatuh ke doSubconOcr + foto dikirim saat Simpan seperti dulu.
   * 4) Simpan membalas tanpa menunggu tulis Rekap Bayung (rekapNanti); rekap ditulis panggilan doSubconRekap di belakang (cadangan: pemicu 15 menit). */
  var KC = 'whl_dsa_', KC_HARI = 3 * 864e5, KT_MS = 100 * 60000;
  function simpanan(k) { try { return window.localStorage ? JSON.parse(localStorage.getItem(k) || 'null') : null; } catch (e) { return null; } }
  function taruh(k, v) { try { if (window.localStorage) localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* penuh / mode privat */ } }
  function tokenLama() { try { var x = JSON.parse(localStorage.getItem(KC + 'tok_' + SIAPA) || 'null'); /* loading-mtb-21des: dulu sessionStorage */ return x && x.token && Date.now() - x.t < KT_MS ? x.token : ''; } catch (e) { return ''; } }
  function tokenTaruh(t) { try { if (t) localStorage.setItem(KC + 'tok_' + SIAPA, JSON.stringify({ token: t, t: Date.now() })); else localStorage.removeItem(KC + 'tok_' + SIAPA); } catch (e) { /* */ } }
  function lupaSemua() { try { [localStorage, sessionStorage].forEach(function (st) { for (var i = st.length - 1; i >= 0; i--) { var k = st.key(i); if (k && k.indexOf(KC) === 0) st.removeItem(k); } }); } catch (e) { /* */ } }
  function praMulai(j, d) {
    if (!d || !S) return; var g = GEN, X = S, o = { d: d, st: 'unggah', hasil: null };
    o.janji = panggil('doSubconOcrPra', { foto: d, jenis: j }, 90000).then(function (r) { return { teks: r.teks || '', pra: /^[A-Za-z0-9_-]{10,}$/.test(r.pra || '') ? r.pra : '' }; },
      function (e) { if (/tidak dikenal/i.test(String(e && e.message))) return panggil('doSubconOcr', { foto: d }, 60000).then(function (r) { return { teks: r.teks || '', pra: '' }; }); throw e; });
    o.janji.then(function (h) { o.hasil = h; o.st = h.pra ? 'ok' : 'baca'; praTanda(g, X, j, o); }, function () { o.st = 'gagal'; praTanda(g, X, j, o); });
    X.pra[j] = o; return o;
  }
  function praTeks(o) { return !o ? 'Foto siap' : o.st === 'unggah' ? 'Foto siap · mengirim & membaca di belakang…' : o.st === 'ok' ? 'Foto siap · sudah terkirim' : o.st === 'baca' ? 'Foto siap · sudah dibaca' : 'Foto siap · dikirim saat Simpan'; }
  function praTanda(g, X, j, o) { if (g !== GEN || X !== S || S.pra[j] !== o) return; var e = el && el.querySelector('#dsaSt_' + j); if (e) e.textContent = praTeks(o); }
  function praOk(j) { var o = S.pra[j]; return o && o.d === S.foto[j] ? o : null; }

  /* ---------- server ---------- */
  function masuk() {
    var t = acak(24), U = sesi(); if (!U || !U.tokenPusat) return Promise.reject(new Error('Sesi habis. Silakan masuk lagi.'));
    return API.Pusat.menuTiket(U, 'dosubcon', t).then(function (h) {
      if (h && h.login === false) { tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); throw new Error('Sesi habis. Silakan masuk lagi.'); }
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'DO Subcon belum bisa dibuka.');
      return API.Pusat.doSubcon('doSubconMasuk', { tiket: t });
    }).then(function (h) { if (!h || !h.ok) throw new Error((h && h.error) || 'Server sedang sibuk. Coba lagi sebentar.'); TOKEN = h.token; tokenTaruh(TOKEN); });
  }
  /* LOGIN = ditolak sebelum ada yang ditulis, jadi aman masuk ulang lalu mengirim lagi */
  function panggil(fn, p, ms, ulangi) {
    var g = GEN, kirim = function () { if (g !== GEN) throw new Error('Akun berganti.'); var x = { token: TOKEN }; Object.keys(p || {}).forEach(function (k) { x[k] = p[k]; }); return API.Pusat.doSubcon(fn, x, ms); };
    return (TOKEN ? Promise.resolve() : masuk()).then(kirim).then(function (h) {
      if (h && h.error === 'LOGIN' && !ulangi) { TOKEN = ''; tokenTaruh(''); return panggil(fn, p, ms, true); }
      if (!h || h.error) { var e = new Error((h && (h.pesan || h.error)) || 'Server belum menjawab.'); e.tolak = !!h; throw e; }
      return h;
    });
  }
  function muat() {
    var g = GEN, kc = KC + 'awal_' + SIAPA; galat = '';
    if (!D) { var c = simpanan(kc); if (c && c.d && c.d.unit && Date.now() - c.t < KC_HARI) D = c.d; } /* cepat-muaratara-20des: tampil dulu dari HP */
    var diam = !!D; memuat = !diam; lapis();
    return panggil('doSubconAwal').then(function (h) { if (g !== GEN) return; memuat = false; D = h; taruh(kc, { t: Date.now(), d: h }); if (!diam || (!sibuk && !S.hasil && (HAL === 'foto' || HAL === 'riwayat'))) lapis(); }, function (e) { if (g !== GEN) return; memuat = false; galat = e.message || 'Gagal memuat.'; if (D) roti(diam ? 'Daftar belum tersegarkan: ' + galat : galat); lapis(); });
  }
  var MESIN = null;
  function mesin() {
    if (window.ScanDoMtb) return Promise.resolve(window.ScanDoMtb); if (MESIN) return MESIN;
    MESIN = new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = 'lib/scan-do-mtb.js?v=' + encodeURIComponent((window.WHL_KONFIG || {}).VERSI || '1'); /* cepat-muaratara-20des: versi baru langsung terpakai */ s.onload = function () { ok(window.ScanDoMtb); }; s.onerror = function () { MESIN = null; s.remove(); gagal(new Error('Pembaca foto gagal dimuat. Cek internet.')); }; document.head.appendChild(s); });
    return MESIN;
  }

  /* ---------- dosubcon-rinci-19des: rincian DO + foto + Export PDF per hari (Reza: "sama inii bisaa lah di klik, dan muncul rincian nyaa dan foto nyaa,
     sama bisa diexport jg per harinya nnti pdf nyaa, beserta foto do nyaa"). Server INPUTDO MTB (Dodi-1): doSubconRinci {id}, doSubconFoto {id, jenis},
     doSubconHari {tanggal, per}. PDF dibuat di HP (lib/dosubcon-pdf.js, tanpa CDN), dibuka / dibagikan lewat WHL_BERKAS (APK Android + iPhone). ---------- */
  var RC = null, EX = null, FOTO_C = {}, PDFL = null, JENIS = ['SBL', 'ISP', 'PSU'];
  function hariIni() { var d = new Date(Date.now() - 6 * 3600000); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); } /* hari tambang 06.00-06.00 */
  function rk(n) { n = Number(n); return isFinite(n) && n ? Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''; }
  function fotoAda(d) { var F = (d && d.foto) || []; return JENIS.filter(function (j) { return F.some(function (x) { return x && x.jenis === j && x.ada !== false; }); }); }
  function pustakaPdf() {
    if (window.WHL_DOS_PDF) return Promise.resolve(window.WHL_DOS_PDF); if (PDFL) return PDFL;
    PDFL = new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = 'lib/dosubcon-pdf.js?v=' + encodeURIComponent((window.WHL_KONFIG || {}).VERSI || '1'); s.onload = function () { window.WHL_DOS_PDF ? ok(window.WHL_DOS_PDF) : gagal(new Error('Pustaka PDF belum siap.')); }; s.onerror = function () { PDFL = null; s.remove(); gagal(new Error('Pustaka PDF gagal dimuat. Cek internet.')); }; document.head.appendChild(s); });
    return PDFL;
  }
  /** foto -> JPEG kecil (sisi terpanjang <= maks px) supaya PDF 40 DO tetap ringan */
  function kecilJpg(src, maks, mutu) {
    return new Promise(function (ok, gagal) { var im = new Image(); im.onload = function () { try { var k = Math.min(1, maks / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', mutu)); } catch (e) { gagal(e); } }; im.onerror = function () { gagal(new Error('Foto rusak.')); }; im.src = src; });
  }
  function ambilFoto(id, j) { var k = id + '|' + j; if (FOTO_C[k]) return Promise.resolve(FOTO_C[k]); return panggil('doSubconFoto', { id: id, jenis: j }, 60000).then(function (r) { if (!r || !r.dataUrl || !/^data:image\//.test(r.dataUrl)) { var e = new Error((r && r.pesan) || 'Foto belum ada.'); e.tolak = true; throw e; } FOTO_C[k] = r.dataUrl; return r.dataUrl; }); }
  function bukaRinci(id) {
    var o = (D && D.riwayat || []).filter(function (x) { return String(x.idDo || x.sbl) === id; })[0] || null, g = GEN; RC = { id: id, o: o, d: null, galat: '', muat: true, foto: {} }; HAL = 'rinci'; lapis();
    panggil('doSubconRinci', { id: id }, 60000).then(function (r) { if (!r || r.ok === false || !r.do) throw new Error((r && r.pesan) || 'DO tidak ditemukan.'); return r; }).then(function (r) { if (g !== GEN || !RC || RC.id !== id) return; RC.muat = false; RC.d = r.do; var J = fotoAda(r); JENIS.forEach(function (j) { if (J.indexOf(j) > -1) RC.foto[j] = { muat: true }; }); lapis(); J.forEach(function (j) { muatFotoRinci(id, j); }); },
      function (e) { if (g !== GEN || !RC || RC.id !== id) return; RC.muat = false; RC.galat = e.message || 'Rincian belum bisa dimuat.'; lapis(); });
  }
  function muatFotoRinci(id, j) { var g = GEN; RC.foto[j] = { muat: true }; ambilFoto(id, j).then(function (u) { if (g !== GEN || !RC || RC.id !== id) return; RC.foto[j] = { src: u }; gambarFoto(); }, function (e) { if (g !== GEN || !RC || RC.id !== id) return; RC.foto[j] = { galat: e.message || 'Foto gagal dimuat.' }; gambarFoto(); }); }
  function gambarFoto() { var b = el && el.querySelector('#dsaRcFoto'); if (b) b.innerHTML = fotoRinciHtml(); }
  function fotoRinciHtml() {
    var J = JENIS.filter(function (j) { return RC.foto[j]; }); if (!J.length) return '<p class="dsaKet">' + (RC.d ? 'Tidak ada foto DO.' : 'Foto belum bisa dimuat.') + '</p>';
    return '<div class="dsaRcF">' + J.map(function (j) { var x = RC.foto[j]; return x.src ? '<button type="button" class="dsaRcT" data-d="rcLihat:' + j + '" aria-label="Perbesar foto ' + j + '"><img alt="Foto ' + j + '" src="' + x.src + '"><span>' + j + '</span></button>'
      : '<div class="dsaRcT kosong">' + (x.galat ? '<span class="g">' + esc(x.galat) + '</span><button type="button" class="w3-kecilT" data-d="rcUlang:' + j + '">Coba lagi</button>' : '<span class="putar"></span>') + '<span>' + j + '</span></div>'; }).join('') + '</div>';
  }
  function isiRinci() {
    var d = RC.d || {}, o = RC.o || {}, v = function (k, k2) { var a = d[k]; if (a == null || a === '') a = o[k2 || k]; return a == null ? '' : String(a); };
    var B = [['Tiket SBL', v('sbl')], ['Tanggal / jam', [v('tanggal') ? tgl(v('tanggal')) : '', v('jam')].filter(Boolean).join(' ')], ['Lambung', v('lambung')], ['Nopol', v('nopol')], ['Perusahaan', v('per')], ['Driver', v('driver')], ['Rute', v('rute')],
      ['Bruto (kg)', rk(d.bruto)], ['Tara (kg)', rk(d.tara)], ['Netto (kg)', d.netto ? rk(d.netto) + ' (' + (Number(d.netto) / 1000).toFixed(2).replace('.', ',') + ' t)' : (o.ton ? o.ton + ' t' : '')], ['No. ISP', v('isp')], ['Tgl / jam ISP', [v('tglIsp') ? tgl(v('tglIsp')) : '', v('jamIsp')].filter(Boolean).join(' ')], ['Kode PSU', v('psu')],
      ['Status', [v('cek'), v('dok')].filter(Boolean).join(' / ')], ['Diketik manual', v('manual')], ['Keterangan', v('ket')], ['Diinput', [v('oleh'), v('waktu')].filter(Boolean).join(' · ')]];
    return (RC.muat ? W.memuat(2) : (RC.galat ? W.pesan('awas', 'Rincian lengkap belum bisa dimuat', esc(RC.galat) + (RC.o ? ' Yang tampil di bawah adalah data dari daftar.' : ''), '<button type="button" class="w3-kecilT" data-d="rcMuat" style="margin-top:8px">Coba lagi</button>') : '')
      + kotak('<div class="dsaRc">' + B.map(function (b) { return '<div class="r"><small>' + b[0] + '</small><b>' + (esc(b[1]) || '-') + '</b></div>'; }).join('') + '</div>', 'Rincian DO')
      + kotak('<div id="dsaRcFoto">' + fotoRinciHtml() + '</div>', 'Foto DO'));
  }
  function lihatFotoRc(j) {
    var x = RC && RC.foto[j]; if (!x || !x.src) return;
    LB = W.lembar('<h2 class="dsaJ">Foto ' + esc(j) + ' · ' + esc((RC.d && RC.d.sbl) || (RC.o && RC.o.sbl) || RC.id) + '</h2><div class="dsaZm"><img alt="Foto ' + esc(j) + '" src="' + x.src + '"></div><p class="dsaKet" style="margin:8px 0 0">Cubit 2 jari atau ketuk 2x untuk memperbesar.</p><button type="button" class="w3-kedua" style="width:100%;margin-top:12px" data-tutup>Tutup</button>', { tutup: function () { LB = null; } });
    LB.el.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]') && LB) LB.tutup(); }); var z = LB.el.querySelector('.dsaZm'); if (z && window.WHL_ZOOM) window.WHL_ZOOM.pasang(z, x.src.slice(-40));
  }
  /* ---- Export PDF per hari ---- */
  function bukaEkspor() { EX = EX || { tanggal: hariIni(), per: '', jalan: false, prog: '', galat: '' }; HAL = 'ekspor'; lapis(); }
  function isiEkspor() {
    var P = (D && D.subcon) || [];
    return kotak('<label class="w3-label" for="dsaExTgl">Tanggal (hari tambang 06.00 sampai 06.00 besoknya)</label><input class="w3-isian" type="date" id="dsaExTgl" data-x="tanggal" value="' + esc(EX.tanggal) + '"' + (EX.jalan ? ' disabled' : '') + '>'
      + '<label class="w3-label" for="dsaExPer">Perusahaan</label><select class="w3-isian" id="dsaExPer" data-x="per"' + (EX.jalan ? ' disabled' : '') + '><option value="">Semua perusahaan</option>' + P.map(function (s) { return '<option value="' + esc(s.kode) + '"' + (s.kode === EX.per ? ' selected' : '') + '>' + esc(s.kode + (s.nama ? ' · ' + s.nama : '')) + '</option>'; }).join('') + '</select>'
      + '<p class="dsaKet" style="margin:12px 0 0">Isi PDF: ringkasan (jumlah DO dan total netto per perusahaan), lalu tiap DO dengan rincian dan foto SBL / ISP / PSU. Nama berkas: <b>' + esc(namaPdf()) + '</b></p>'
      + '<div class="dsaPg" id="dsaExProg" aria-live="polite">' + (EX.jalan ? '<span class="putar"></span><span>' + esc(EX.prog) + '</span>' : '') + '</div>'
      + (EX.galat ? W.pesan('salah', 'PDF belum jadi', esc(EX.galat)) : ''), 'Export PDF per hari');
  }
  function namaPdf() { var m = String(EX.tanggal || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return 'DO Subcon MURATARA' + (EX.per ? ' ' + EX.per : '') + ' ' + (m ? m[3] + '-' + m[2] + '-' + m[1] : '') + '.pdf'; }
  function progEx(t) { EX.prog = t; var e = el && el.querySelector('#dsaExProg'); if (e) e.innerHTML = '<span class="putar"></span><span>' + esc(t) + '</span>'; }
  function buatPdf() {
    if (EX.jalan) return; if (!/^\d{4}-\d{2}-\d{2}$/.test(EX.tanggal || '')) return roti('Pilih tanggalnya dulu.');
    var g = GEN, X = EX, hidup = function () { return g === GEN && EX === X && el; }; X.jalan = true; X.galat = ''; X.prog = 'Mengambil daftar DO…'; lapis();
    var L = null, H = null;
    Promise.all([panggil('doSubconHari', { tanggal: X.tanggal, per: X.per }, 120000), pustakaPdf()]).then(function (a) {
      if (!hidup()) throw new Error('Dihentikan'); H = a[0]; if (!H || H.ok === false) throw new Error((H && H.pesan) || 'Daftar DO belum bisa diambil.'); L = H.list || []; if (!L.length) throw new Error('Tidak ada DO subcon di hari itu' + (X.per ? ' untuk ' + X.per : '') + '.');
      var tugas = []; L.forEach(function (o) { o.foto2 = []; fotoAda(o).forEach(function (j) { tugas.push({ o: o, j: j }); }); });
      var n = 0, gagalF = 0, i = 0; progEx('Mengambil foto 0/' + tugas.length + '…');
      function satu() { if (!hidup()) return Promise.reject(new Error('Dihentikan')); var t = tugas[i++]; if (!t) return Promise.resolve();
        var coba = function (k) { return ambilFoto(t.o.id, t.j).catch(function (e) { if (k > 0 && !e.tolak) return coba(k - 1); throw e; }); };
        return coba(1).then(function (u) { return kecilJpg(u, 1000, 0.6); }).then(function (u) { t.o.foto2.push({ jenis: t.j, jpg: u }); }, function () { gagalF++; t.o.foto2.push({ jenis: t.j, jpg: null }); }).then(function () { n++; progEx('Mengambil foto ' + n + '/' + tugas.length + (gagalF ? ' (' + gagalF + ' gagal)' : '') + '…'); return satu(); }); }
      return Promise.all([satu(), satu(), satu()]).then(function () { return gagalF; });
    }).then(function (gagalF) {
      if (!hidup()) throw new Error('Dihentikan'); progEx('Menyusun PDF…');
      return new Promise(function (ok) { setTimeout(ok, 30); }).then(function () {
        var P = window.WHL_DOS_PDF, S0 = sesi(), u = P.pdf({ judul: 'DO SUBCON MURATARA', sub: 'Hari tambang ' + tgl(X.tanggal) + ' 06.00 - ' + tgl(H.sampai ? String(H.sampai).slice(0, 10) : '') + ' 06.00' + (X.per ? ' · ' + X.per : ''),
          dibuat: 'Dibuat dari App WHL oleh ' + ((S0 && S0.user && S0.user.nama) || '-') + (gagalF ? '. ' + gagalF + ' foto tidak bisa dimuat.' : '') + (H.lebih ? '. PERHATIAN: lebih dari ' + L.length + ' DO, yang dimuat hanya ' + L.length + ' pertama (total ' + (H.jumlah || '?') + ').' : ''), ringkas: H.ringkas || [],
          list: L.map(function (o) { var c = {}; Object.keys(o).forEach(function (k) { if (k !== 'foto' && k !== 'foto2') c[k] = o[k]; }); c.foto = o.foto2.map(function (f) { return { jenis: f.jenis, jpg: f.jpg ? P.b64ke(f.jpg) : null }; }); return c; }) });
        return { b64: P.keB64(u), gagalF: gagalF, n: L.length };
      });
    }).then(function (r) {
      if (!hidup()) return; X.jalan = false; X.prog = ''; lapis();
      var nama = namaPdf(); if (window.WHL_BERKAS && window.WHL_BERKAS.buka) return Promise.resolve(window.WHL_BERKAS.buka(nama, r.b64, 'application/pdf')).then(function () { roti('PDF ' + r.n + ' DO siap' + (r.gagalF ? ', ' + r.gagalF + ' foto gagal dimuat.' : '.')); });
      var a = document.createElement('a'); a.href = 'data:application/pdf;base64,' + r.b64; a.download = nama; document.body.appendChild(a); a.click(); a.remove();
    }).catch(function (e) { if (!hidup() && (!e || e.message !== 'Dihentikan')) return; if (EX !== X) return; X.jalan = false; X.prog = ''; X.galat = (e && e.message) || 'Gagal membuat PDF.'; if (el) lapis(); });
  }

  /* ---------- tampilan ---------- */
  function gaya() {
    kamGaya(); /* dosubcon-livecam-19des: gaya tombol Kamera/Galeri + gambar kepala tidak keluar layar 320 px */
    if (document.getElementById('dsaGaya')) return; var st = document.createElement('style'); st.id = 'dsaGaya';
    st.textContent = '.dsaJ{display:block;font-size:17px;font-weight:800;margin:0 0 12px}.dsaKet{font-size:13.5px;line-height:1.5;color:var(--w3-rd);font-weight:600}.dsaTb{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.dsaTb>button{flex:1 1 130px}.dsaLapis select.w3-isian{text-overflow:ellipsis}.dsaLapis .w3-kotak>.w3-isian{margin-top:12px}.dsaLapis .dsaBr{margin-top:8px;border-color:var(--w3-tt)}.dsaKap{text-transform:uppercase}.dsaKap::placeholder{text-transform:none}'
      + '.dsaFt{position:relative;display:flex;align-items:center;gap:12px;border-radius:20px;padding:12px;margin-top:10px;border:2px dashed var(--w3-tp);background:var(--w3-kr);font-weight:800;font-size:15px;min-height:56px}label.dsaFt{cursor:pointer}.dsaFt.ada{border:2px solid #1c9c58}.dsaFt>i{width:52px;height:52px;flex:none;border-radius:17px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 4px 0 var(--w3-u3)}.dsaFt>span{flex:1;min-width:0}.dsaFt small{display:block;font-size:13px;color:var(--w3-rd);font-weight:600}.dsaFt input{position:absolute;opacity:0;width:1px;height:1px}'
      + '.dsaFt .lh{width:56px;height:56px;flex:none;border-radius:15px;overflow:hidden;padding:0;box-shadow:var(--w3-timbul)}.dsaFt .lh img{display:block;width:100%;height:100%;object-fit:cover}.dsaFt .ub{position:relative;width:44px;height:44px;flex:none;border-radius:14px;display:grid;place-items:center;background:var(--w3-kr);color:var(--w3-tk);box-shadow:var(--w3-timbul);cursor:pointer}'
      + '.dsaKol{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:0 10px}.dsaKol .w3-label{min-height:19px;font-size:13.5px}.dsaKol .w3-isian{padding:12px}.dsaKol .r .w3-isian{border-color:#d58a00;box-shadow:0 0 0 2px rgba(232,162,36,.25)}.dsaKol .ky{display:inline-block;background:#ffe3a3;color:#5c3600;border-radius:8px;padding:1px 7px;font-size:12px}.dsaLapis input[type=date].w3-isian,.dsaLapis input[type=time].w3-isian{-webkit-appearance:none;appearance:none;line-height:1.5;text-align:left}'
      + '.dsaKn{flex:none;font-weight:800;font-size:16px;white-space:nowrap}.dsaLht{display:block;width:100%;max-height:62vh;object-fit:contain;border-radius:16px;background:#000}.dsaPg{display:flex;align-items:center;gap:12px;font-weight:700;font-size:14.5px;line-height:1.45;margin-top:14px}.dsaPg .putar{flex:none}.dsaPg:empty{display:none}';
    st.textContent += '.dsaRc{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px}.dsaRc .r{min-width:0;padding:8px 10px;border-radius:12px;background:var(--w3-kr)}.dsaRc small{display:block;font-size:12px;font-weight:700;color:var(--w3-rd)}.dsaRc b{display:block;font-size:14.5px;overflow-wrap:anywhere}'
      + '.dsaRcF{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:8px}.dsaRcT{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:140px;padding:5px;border-radius:14px;background:var(--w3-kr);overflow:hidden;font-weight:800;font-size:13px}.dsaRcT img{display:block;width:100%;height:120px;object-fit:cover;border-radius:10px;background:#000}.dsaRcT .g{font-size:12px;font-weight:600;text-align:center;color:var(--w3-rd)}'
      + '.dsaZm{height:62vh;border-radius:14px;overflow:hidden;background:#000}.dsaZm img{display:block;width:100%;height:100%;object-fit:contain}.dsaExB{display:flex;gap:10px;margin:0 4px 12px}.dsaExB>button{flex:1}';
    document.head.appendChild(st);
  }
  function pil(aksi, nilai, teks, on) { return { t: teks, on: on, attr: 'data-d="' + aksi + ':' + esc(nilai) + '"' }; }
  function tab() { return W.tab([pil('hal', 'foto', 'Foto DO'), pil('hal', 'riwayat', 'DO terakhir')], HAL === 'riwayat' ? 1 : 0); }
  function kotak(h, j) { return '<div class="w3-kotak" data-w3u>' + (j ? '<h2 class="dsaJ">' + j + '</h2>' : '') + h + '</div>'; }
  function isian(k, lab, at, kls) { return '<label class="w3-label" for="dsa_' + k + '">' + lab + '</label><input class="w3-isian ' + (kls || '') + '" id="dsa_' + k + '" data-n="' + k + '" autocomplete="off" value="' + esc(N[k] || '') + '" ' + at + '>'; }
  /* dropdown (Reza 12 Des: "mana lagi kiranya bisa kamu dropdown dan mengurangi ketik2"): lambung, driver, keterangan. Nomor, jam, dan berat tetap dari foto. */
  var KET = ['DRIVER PENGGANTI', 'KERTAS BURAM / RUSAK', 'KERTAS TIDAK LENGKAP', 'DO SUSULAN'];
  function unik(L) { var a = {}; return L.filter(function (x) { if (!x || a[x]) return false; a[x] = 1; return true; }); }
  function pilihan(k) {
    if (k === 'ket') return KET; var U = D.unit.filter(function (u) { return u.per === S.subcon; }); if (k === 'lambung') return U.map(function (u) { return u.lambung; });
    return unik(U.map(function (u) { return u.driver; }).concat(D.riwayat.filter(function (o) { return o.per === S.subcon; }).map(function (o) { return String(o.driver || '').toUpperCase(); }))).sort();
  }
  function nilai(k) { return k === 'ket' ? S.ket : S.isi[k] || ''; }
  function setel(k, v) { if (k === 'ket') S.ket = v; else S.isi[k] = v; }
  function pilih(k) {
    var L = pilihan(k), b = !!S.baru[k], v = nilai(k), V = v.toUpperCase(); if (v && !b && L.indexOf(V) < 0) L = L.concat([V]);
    return '<select class="w3-isian" id="dsa_p_' + k + '" data-p="' + k + '" aria-label="' + (LABEL[k] || 'Keterangan') + '"><option value="">' + (k === 'ket' ? 'Tanpa keterangan' : k === 'driver' ? 'Pilih driver' : 'Pilih unit') + '</option>' + L.map(function (x) { return '<option value="' + esc(x) + '"' + (!b && x === V ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '<option value="+"' + (b ? ' selected' : '') + '>+ ' + (k === 'lambung' ? 'Unit baru…' : 'Tambah baru…') + '</option></select>'
      + (b ? '<input class="w3-isian dsaKap dsaBr" id="dsa_' + k + '" ' + (k === 'ket' ? 'data-ket' : 'data-i="' + k + '"') + ' maxlength="' + (k === 'ket' ? 120 : 60) + '" autocomplete="off" placeholder="' + (k === 'ket' ? 'Tulis keterangan' : 'Nama driver baru') + '" value="' + esc(v) + '">' : '');
  }
  function ganti(k, v) {
    if (k === 'lambung' && v === '+') { HAL = 'unitBaru'; N = {}; lapis(); return; }
    var sopir = function (l) { return (D.unit.filter(function (u) { return u.lambung === l; })[0] || {}).driver || ''; }, lama = S.isi.lambung;
    S.baru[k] = v === '+'; setel(k, v === '+' ? '' : v);
    /* ganti unit -> driver unit itu ikut, kecuali drivernya memang sudah dipilih lain */
    if (k === 'lambung' && !S.baru.driver && (!S.isi.driver || S.isi.driver === sopir(lama))) S.isi.driver = sopir(v);
    lapis(); var t = document.getElementById((S.baru[k] ? 'dsa_' : 'dsa_p_') + k); if (t) t.focus();
  }
  /* ---------- kamera hidup di dalam App (dosubcon-livecam-19des, Reza: "samaa do subcon itu tambahin live cam nya bro") ----------
   * Pratinjau kamera, Jepret, Foto ulang / Pakai, Balik kamera depan-belakang, Senter kalau ada. Foto hasil jepretan masuk jalur yang sama
   * dengan pilih berkas (kecilkan -> baca otomatis). Izin ditolak / tidak didukung -> pesan + tombol Pilih dari galeri. Tanpa alert/confirm. */
  var KAM = null;
  function kamGaya() {
    if (document.getElementById('dsaKamGaya')) return; var st = document.createElement('style'); st.id = 'dsaKamGaya';
    st.textContent = 'html body > .lapis.dsaKamL{z-index:2147482400;left:0;background:#0b1622;color:#fff;transform:none;opacity:1;display:flex;flex-direction:column}'
      + '.dsaKamV{flex:1;min-height:0;position:relative;background:#000;margin:10px;border-radius:18px;overflow:hidden;display:flex;align-items:center;justify-content:center}.dsaKamV video,.dsaKamV img{width:100%;height:100%;object-fit:contain;display:block}'
      + '.dsaKamI{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:22px;font-size:15px;line-height:1.55;font-weight:700;white-space:pre-line}'
      + '.dsaKamK{flex:none;text-align:center;font-size:12.5px;line-height:1.45;opacity:.85;padding:0 16px 8px}'
      + '.dsaKamB{flex:none;display:flex;flex-wrap:wrap;gap:8px;padding:4px 12px calc(16px + env(safe-area-inset-bottom));max-width:560px;width:100%;margin:0 auto;box-sizing:border-box}'
      + '.dsaKamB button{flex:1 1 30%;min-height:54px;border-radius:16px;font-weight:900;font-size:15px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff}.dsaKamB button.u{background:#1565c0;border:0;flex:2 1 45%}.dsaKamB button:disabled{opacity:.45}'
      + '.dsaFt .dsaKm{flex:none;min-height:44px;border-radius:14px;padding:0 12px;font-weight:900;font-size:14px;border:0;color:#fff;background:#1565c0}.dsaFt .dsaGl{flex:none;min-height:44px;display:grid;place-items:center;border-radius:14px;padding:0 10px;font-weight:800;font-size:13px;border:1px solid var(--w3-tp);cursor:pointer}'
      + '@media (max-width:360px){.dsaLapis .w3-kepala>.w3-benda{right:6px}}';
    document.head.appendChild(st);
  }
  function kamHenti() { if (!KAM) return; KAM.g++; if (KAM.jam) { clearTimeout(KAM.jam); KAM.jam = 0; } if (KAM.s) { try { KAM.s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* */ } KAM.s = null; } KAM.senter = false; }
  function kamTutup() { if (!KAM) return; kamHenti(); document.removeEventListener('visibilitychange', kamTampak); if (KAM.el) KAM.el.remove(); KAM = null; }
  function kamBingkai(tengah, bawah, ket) {
    KAM.el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-k="batal" aria-label="Kembali">‹</button><div class="nm">Foto ' + esc(NAMA[KAM.j][0]) + '<b>Kamera hidup</b></div></div><div class="dsaKamV">' + tengah + '</div><div class="dsaKamK">' + ket + '</div><div class="dsaKamB">' + bawah + '</div>';
  }
  function kamPesan(e) {
    var n = String((e && e.name) || ''), ios = /iPhone|iPad|iPod/.test(navigator.userAgent || '');
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return 'Izin kamera ditolak.\n\n' + (ios ? 'iPhone: Pengaturan > Safari (atau App WHL) > Kamera > Izinkan.' : 'Android: Setelan HP > Aplikasi > App WHL (atau Chrome) > Izin > Kamera > Izinkan.') + '\n\nAtau pakai Pilih dari galeri.';
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') return 'Kamera tidak ditemukan di perangkat ini.\nPakai Pilih dari galeri.';
    if (n === 'NotReadableError' || n === 'AbortError' || n === 'TrackStartError') return 'Kamera sedang dipakai aplikasi lain.\nTutup aplikasi kamera / video call, lalu Coba lagi.';
    if (n === 'TidakAda') return 'Kamera hidup tidak didukung di sini.\nPakai Pilih dari galeri (bisa juga memotret dari sana).';
    return 'Kamera belum bisa dibuka. Coba lagi, atau pakai Pilih dari galeri.';
  }
  function kamGagal(e) { kamHenti(); if (KAM) kamBingkai('<div class="dsaKamI" role="alert">' + esc(kamPesan(e)) + '</div>', '<button type="button" data-k="galeri">Pilih dari galeri</button><button type="button" class="u" data-k="ulang">Coba lagi</button>', 'Foto dari galeri tetap dibaca otomatis seperti biasa.'); }
  function kamNyala() {
    if (!KAM) return; kamHenti(); KAM.hasil = null; var g = KAM.g, K = KAM;
    kamBingkai('<video playsinline muted autoplay></video><div class="dsaKamI">Menyalakan kamera…\nIzinkan kamera kalau diminta.</div>', '<button type="button" data-k="senter" style="display:none">Senter</button><button type="button" data-k="balik">Balik kamera</button><button type="button" class="u" data-k="jepret" disabled>Jepret</button>', 'Arahkan ke kertas ' + esc(NAMA[K.j][0]) + ', semua tulisan masuk bingkai dan tidak silau.');
    var M = navigator.mediaDevices; if (!M || !M.getUserMedia) { kamGagal({ name: 'TidakAda' }); return; }
    M.getUserMedia({ video: { facingMode: { ideal: K.depan ? 'user' : 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }).then(function (s) {
      if (KAM !== K || g !== K.g) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      K.s = s; var v = K.el.querySelector('video'), n = 0; v.muted = true; v.srcObject = s; var p = v.play(); if (p && p.catch) p.catch(function () { /* */ });
      (function cek() {
        if (KAM !== K || g !== K.g) return;
        if (v.videoWidth > 0 && v.readyState >= 2) {
          var i = K.el.querySelector('.dsaKamI'), b = K.el.querySelector('[data-k="jepret"]'); if (i) i.remove(); if (b) b.disabled = false;
          try { var t = s.getVideoTracks()[0], c = t.getCapabilities ? t.getCapabilities() : {}; if (c.torch) K.el.querySelector('[data-k="senter"]').style.display = ''; t.onended = function () { if (KAM === K && g === K.g && !K.hasil) kamGagal({ name: 'NotReadableError' }); }; } catch (e) { /* */ }
          return;
        }
        if (++n > 60) { kamGagal({ name: 'NotReadableError' }); return; }
        K.jam = setTimeout(cek, 200);
      })();
    }, function (e) { if (KAM === K && g === K.g) kamGagal(e); });
  }
  function kamJepret() {
    var K = KAM, v = K && K.el.querySelector('video'); if (!v || !v.videoWidth) return;
    var s = Math.min(1, 2000 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
    try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } catch (e) { kamGagal(e); return; }
    var k = document.createElement('canvas'); k.width = k.height = 32; k.getContext('2d').drawImage(c, 0, 0, 32, 32); var d = k.getContext('2d').getImageData(0, 0, 32, 32).data, m = 0; for (var i = 0; i < d.length; i += 4) m = Math.max(m, d[i], d[i + 1], d[i + 2]);
    if (m < 12) { kamGagal({ name: 'Gelap' }); K.el.querySelector('.dsaKamI').textContent = 'Foto hitam total. Cek lensa tidak tertutup dan ada cahaya, lalu Coba lagi.'; return; }
    K.hasil = c.toDataURL('image/jpeg', 0.9); kamHenti();
    kamBingkai('<img alt="Foto yang baru diambil" src="' + K.hasil + '">', '<button type="button" data-k="ulang">Foto ulang</button><button type="button" class="u" data-k="pakai">Pakai foto ini</button>', 'Tulisan terbaca jelas? Kalau buram atau silau, Foto ulang.');
  }
  function kamPakai() {
    if (KAM && KAM.cb && KAM.hasil) { var cbK = KAM.cb, uK = KAM.hasil; kamTutup(); cbK(uK); return; } /* isido-cps-mtb-19des */
    var K = KAM; if (!K || !K.hasil) return; var j = K.j, u = K.hasil, b = atob(u.split(',')[1]), a = new Uint8Array(b.length), f, g = GEN, X = S; for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    try { f = new File([a], 'kamera_' + j + '.jpg', { type: 'image/jpeg' }); } catch (e) { f = new Blob([a], { type: 'image/jpeg' }); f.name = 'kamera_' + j + '.jpg'; }
    kamTutup(); roti('Menyiapkan foto…');
    mesin().then(function (m) { return m.kecilkan(f); }).then(function (d) { if (g !== GEN || X !== S) return; S.file[j] = f; S.foto[j] = d; praMulai(j, d); if (S.hasil) S.basi = true; lapis(); }, function (e) { roti((e && e.message) || 'Foto tidak bisa dibuka.'); });
  }
  function kamKlik(ev) {
    var t = ev.target.closest('[data-k]'); if (!t || !KAM) return; ev.stopPropagation(); var a = t.getAttribute('data-k'), j = KAM.j;
    if (a === 'batal') kamTutup(); else if (a === 'ulang') kamNyala(); else if (a === 'jepret') kamJepret(); else if (a === 'pakai') kamPakai();
    else if (a === 'balik') { KAM.depan = !KAM.depan; kamNyala(); }
    else if (a === 'senter' && KAM.s) { KAM.senter = !KAM.senter; try { KAM.s.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: KAM.senter }] }).catch(function () { /* */ }); } catch (e) { /* */ } }
    else if (a === 'galeri') { var glK = KAM.galeri; kamTutup(); if (glK) { glK(); return; } /* isido-cps-mtb-19des */ var inp = el && el.querySelector('input[data-foto="' + j + '"]'); if (inp) inp.click(); else roti('Ketuk Galeri di kotak foto.'); }
  }
  function kamTampak() { if (!KAM || KAM.hasil) return; if (document.hidden) { if (KAM.s) kamHenti(); } else if (!KAM.s && !KAM.jam) kamNyala(); }
  function kamera(j) {
    var cb = typeof arguments[1] === 'function' ? arguments[1] : null, galeri = typeof arguments[2] === 'function' ? arguments[2] : null; /* isido-cps-mtb-19des: cb/galeri dipakai Isi DO CPS (adm-app.js) */
    if (KAM || (!cb && sibuk) || URUT.indexOf(j) < 0) return false; kamGaya();
    var d = document.createElement('div'); d.className = 'lapis ksnLapis dsaKamL tampil'; d.addEventListener('click', kamKlik); document.body.appendChild(d);
    KAM = { el: d, j: j, g: 0, s: null, jam: 0, depan: false, senter: false, hasil: null, cb: cb || null, galeri: galeri || null }; document.addEventListener('visibilitychange', kamTampak); kamNyala();
  }
  function slot(j) {
    var inp = '<input type="file" accept="image/*" data-foto="' + j + '" aria-label="Foto ' + NAMA[j][0] + '"' + (sibuk ? ' disabled' : '') + '>';
    return S.foto[j] ? '<div class="dsaFt ada"><button type="button" class="lh" data-d="lihat:' + j + '" aria-label="Lihat foto ' + NAMA[j][0] + '"><img alt="" src="' + S.foto[j] + '"></button><span>' + NAMA[j][0] + '<small id="dsaSt_' + j + '">' + esc(praTeks(praOk(j))) + '</small></span><button type="button" class="ub" data-d="kam:' + j + '" aria-label="Foto ulang ' + NAMA[j][0] + ' dari kamera">' + W.ikon('foto') + '</button><label class="ub" title="Ganti dari galeri">' + W.ikon('segar') + inp + '</label><button type="button" class="ub" data-d="hapusFoto:' + j + '" aria-label="Hapus foto ' + NAMA[j][0] + '">' + W.ikon('silang') + '</button></div>'
      : '<div class="dsaFt"><i>' + W.ikon('foto') + '</i><span>' + NAMA[j][0] + '<small>' + NAMA[j][1] + '</small></span><button type="button" class="dsaKm" data-d="kam:' + j + '"' + (sibuk ? ' disabled' : '') + ' aria-label="Kamera ' + NAMA[j][0] + '">Kamera</button><label class="dsaGl">Galeri' + inp + '</label></div>'; /* dosubcon-livecam-19des */
  }
  function isiFoto() {
    var u = D.unit.filter(function (x) { return x.per === S.subcon; }), ada = URUT.filter(function (j) { return S.foto[j]; }).length, baca = sibuk === 'baca';
    var h = tab() + '<div class="w3-kubus"><div>' + kotak(W.pilihan(D.subcon.map(function (s) { return pil('subcon', s.kode, s.kode, s.kode === S.subcon); }), D.subcon.length > 4 ? 3 : 2)
      + (S.subcon ? '<select class="w3-isian" id="dsaUnit" aria-label="Unit"><option value="">' + (u.length ? 'Unit dibaca dari foto' : 'Belum ada unit ' + esc(S.subcon)) + '</option>' + u.map(function (x) { return '<option value="' + esc(x.lambung) + '"' + (x.lambung === S.unit ? ' selected' : '') + '>' + esc(x.lambung + ' · ' + (x.driver || x.nopol || '-')) + '</option>'; }).join('') + '</select>' : '<div class="dsaKet" style="margin-top:10px">Pilih subcon dulu. DO unit CPS tidak difoto di sini, masuk sendiri dari GASPOL.</div>')
      + '<div class="dsaTb"><button type="button" class="w3-kecilT" data-d="hal:subconBaru">+ Subcon baru</button>' + (S.subcon ? '<button type="button" class="w3-kecilT" data-d="hal:unitBaru">+ Unit baru ' + esc(S.subcon) + '</button>' : '') + '</div>', '1. Subcon dan unit');
    h += kotak(URUT.map(slot).join('') + (baca ? '<div class="dsaPg"><span class="putar"></span><span id="dsaProg" role="status">' + esc(prog) + '</span></div>' : '<div class="dsaPg" id="dsaProg" role="status">' + (S.basi ? 'Foto diganti. Tekan Baca ulang atau cek isiannya.' : '') + '</div>')
      + (S.hasil ? '<div class="dsaTb"><button type="button" class="w3-kecilT" data-d="baca"' + (sibuk || !ada || !S.subcon ? ' disabled' : '') + '>' + (baca ? 'Membaca foto' : 'Baca ulang') + '</button></div>' : '')
      + (baca ? '<div class="dsaTb"><button type="button" class="w3-kecilT" data-d="manual">Berhenti membaca, isi sendiri</button></div>' : ada && S.subcon && !S.hasil ? '<div class="dsaTb"><button type="button" class="w3-kecilT" data-d="manual">Isi sendiri tanpa baca otomatis</button></div>' : ''), '2. Foto 3 kertas DO');
    if (S.hasil) {
      var H = S.hasil, r = H.ragu || [], dobel = H.kolom.dobel, cat = (H.catatan || []).map(esc).join('<br>');
      h += '<div id="dsaHasil" style="scroll-margin-top:70px">' + (H.sendiri ? W.pesan('awas', 'Ketik dari kertas', cat) : r.length ? W.pesan('awas', r.length + ' kolom perlu dicek', 'Bertanda kuning. Ketik dari kertas.' + (cat ? '<br>' + cat : '')) : W.pesan('baik', 'Semua kolom terbaca', 'Cek sekilas lalu simpan.' + (cat ? '<br>' + cat : '')))
        + (dobel ? W.pesan('awas', 'Nomor ini sudah ada di database', esc(dobel.nilai) + '. Foto dan kolom kosong dilengkapi, data lama tidak ditimpa.') : '') + kotak('<div class="dsaKol">'
        + KOLOM.map(function (k) { var rg = r.indexOf(k) > -1, tipe = k === 'tanggal' || k === 'tglIsp' ? 'date' : /^jam/.test(k) ? 'time' : 'text'; return '<div class="' + (rg && !H.sendiri ? 'r' : '') + '"><label class="w3-label" for="dsa_' + (k === 'lambung' || k === 'driver' ? 'p_' : '') + k + '">' + LABEL[k] + (rg && !H.sendiri ? ' <span class="ky">cek</span>' : '') + '</label>' + (k === 'lambung' || k === 'driver' ? pilih(k) : '<input class="w3-isian dsaKap" id="dsa_' + k + '" data-i="' + k + '" type="' + tipe + '"' + (/bruto|tara|netto/.test(k) ? ' inputmode="numeric"' : '') + ' maxlength="60" autocomplete="off" value="' + esc(S.isi[k] || '') + '">') + '</div>'; }).join('')
        + '</div><label class="w3-label" for="dsa_p_ket">Keterangan (opsional)</label>' + pilih('ket'), '3. Cek isian')
        + (S.kosongOk ? W.pesan('awas', 'Masih ada yang kosong', esc(S.kosongOk) + '. Kalau memang tidak ada di kertas, tekan <b>Simpan DO</b> sekali lagi.') : '') + '</div>';
    }
    return h + '</div></div>';
  }
  function isiRiwayat() {
    return tab() + '<div class="w3-kubus"><div><div class="dsaExB"><button type="button" class="w3-kedua" data-d="ekspor">Export PDF per hari</button></div><h2 class="dsaJ" style="margin:4px 4px 12px">30 DO subcon terakhir</h2>' + (D.riwayat.length ? '<div class="w3-kisi">' + D.riwayat.map(function (o) { return W.baris({ attr: 'data-d="rinci:' + esc(o.idDo || o.sbl || '') + '" aria-label="Rincian DO ' + esc(o.sbl || o.idDo || '') + '"', nama: o.sbl || o.idDo, ket: tgl(o.tanggal) + (o.jam ? ' ' + o.jam : '') + ' · ' + o.lambung + ' · ' + o.per + (o.driver ? ' · ' + o.driver : ''), ikon: 'dokumen', kananHtml: '<span class="dsaKn">' + (o.ton ? esc(o.ton) + ' t' : '-') + '</span>' }).replace('</small>', [o.cek, o.dok, o.manual ? 'diketik: ' + o.manual : ''].filter(String).map(function (x) { return '<br>' + esc(x); }).join('') + '</small>'); }).join('') + '</div>' : W.kosong({ gambar: 'doSaya', ikon: 'dokumen', judul: 'Belum ada DO subcon' })) + '</div></div>';
  }
  function isiBaru() {
    var sub = HAL === 'subconBaru';
    return kotak(sub ? isian('kode', 'Kode subcon', 'maxlength="12" placeholder="mis. SLT"', 'dsaKap') + isian('nama', 'Nama perusahaan', 'maxlength="60"', 'dsaKap') + isian('ket', 'Keterangan (opsional)', 'maxlength="80"')
      : '<div class="dsaKet">Unit baru untuk subcon <b>' + esc(S.subcon) + '</b></div>' + isian('lambung', 'No. lambung (4 angka)', 'inputmode="numeric" maxlength="4" placeholder="mis. 2207"') + isian('nopol', 'No. polisi', 'maxlength="15"', 'dsaKap') + isian('driver', 'Nama driver', 'maxlength="60"', 'dsaKap'));
  }
  /** gambar ulang layar. nama sama = tempat gulir tetap; tingkat naik = gerak maju, turun = mundur; arahTab +1/-1 = putar isi tab */
  function pasang(d, nama, tingkat, h, dari, arahTab) {
    var g = d.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, L = d._lay, fn = function () { d.innerHTML = h; };
    if (!L) fn(); else if (arahTab) W.pindahTab(d, fn, arahTab); else W.ganti(d, fn, { arah: L.n === nama || L.t === tingkat ? 'diam' : tingkat > L.t ? 'maju' : 'mundur', dari: dari });
    g = d.querySelector('.w3-gulir'); if (g && L && L.n === nama) g.scrollTop = y; else if (g && L && L.t === 9) g.scrollTop = 0;
    d._lay = { n: nama, t: tingkat }; W.paralaks(d);
  }
  function lihatFoto(j) { LB = W.lembar('<h2 class="dsaJ">' + NAMA[j][0] + '</h2><img class="dsaLht" alt="Foto ' + NAMA[j][0] + '" src="' + S.foto[j] + '"><button type="button" class="w3-kedua" style="width:100%;margin-top:14px" data-tutup>Tutup</button>', { tutup: function () { LB = null; } }); LB.el.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]') && LB) LB.tutup(); }); }
  function lapis(at) {
    if (!el) return; var utama = !D || HAL === 'foto' || HAL === 'riwayat', o = { kembali: 'data-d="mundur" data-w3-kembali', kecil: (D && D.pengguna) || 'MURATARA' }, isi, bawah = '';
    if (HAL === 'sukses') { if (el._lay && el._lay.n === 'sukses') return; pasang(el, 'sukses', 9, W.sukses(SUK)); W.rayakan(el); return; }
    if (utama) { o.judul = 'DO Subcon'; o.gambar = 'doSaya'; o.ikon = 'dokumen'; o.label = 'Kertas sudah difoto'; o.angkaHtml = '<b>' + URUT.filter(function (j) { return S.foto[j]; }).length + '<small> dari 3</small></b>'; if (HAL === 'riwayat' && D) { o.label = 'DO terakhir'; o.angkaHtml = '<b>' + D.riwayat.length + '</b>'; } } else { o.judul = HAL === 'subconBaru' ? 'Subcon baru' : 'Unit baru'; o.pendek = 1; }
    if (HAL === 'rinci' && RC) { o.judul = 'Rincian DO'; o.label = (RC.d && RC.d.per) || (RC.o && RC.o.per) || 'DO subcon'; o.angkaHtml = '<b>' + esc((RC.d && RC.d.sbl) || (RC.o && RC.o.sbl) || RC.id) + '</b>'; o.ikon = 'dokumen'; }
    if (HAL === 'ekspor' && EX) { o.judul = 'Export PDF'; o.label = 'DO subcon per hari'; o.angkaHtml = '<b>' + esc(tgl(EX.tanggal)) + '</b>'; o.ikon = 'dokumen'; }
    if (D) isi = HAL === 'foto' ? isiFoto() : HAL === 'riwayat' ? isiRiwayat() : HAL === 'rinci' && RC ? isiRinci() : HAL === 'ekspor' && EX ? isiEkspor() : isiBaru(); else isi = memuat ? W.memuat(3) : W.gagal({ judul: 'DO Subcon belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-d="ulang"' } });
    if (!D) { if (!memuat) bawah = W.bawah([{ t: 'Buka versi web', jenis: 'kedua', attr: 'data-d="web"' }]); }
    else if (HAL === 'foto') bawah = S.hasil ? W.bawah([{ t: sibuk === 'simpan' ? 'Menyimpan' : 'Simpan DO', attr: 'data-d="simpan"', mati: !!sibuk }]) : W.bawah([{ t: sibuk === 'baca' ? 'Membaca foto' : 'Baca otomatis', attr: 'data-d="baca"', mati: !!sibuk || !S.subcon || !URUT.some(function (j) { return S.foto[j]; }) }]);
    else if (HAL === 'ekspor') bawah = W.bawah([{ t: EX && EX.jalan ? 'Membuat PDF…' : 'Buat PDF', attr: 'data-d="buatPdf"', mati: !!(EX && EX.jalan) }]);
    else if (HAL !== 'riwayat' && HAL !== 'rinci') bawah = W.bawah([{ t: sibuk ? 'Menyimpan' : 'Simpan', attr: 'data-d="tambah"', mati: !!sibuk }]);
    pasang(el, HAL, utama ? 0 : 1, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi' + (utama ? ' w3-naik' : '') + '">' + isi + '</main></div>' + bawah, null, at);
  }

  /* ---------- aksi ---------- */
  function keHasil(h) {
    S.hasil = h; S.basi = false; S.kosongOk = ''; var lb = h.kolom.lambung; h.ragu = h.ragu || [];
    if (S.unit && (!lb || !lb.nilai || lb.yakin < 0.6)) { h.kolom.lambung = { nilai: S.unit, yakin: 1 }; h.ragu = h.ragu.filter(function (k) { return k !== 'lambung'; }); }
    S.baru = {}; S.isi = {}; KOLOM.forEach(function (k) { S.isi[k] = String((h.kolom[k] || {}).nilai || '').replace(/\?/g, ''); });
    sibuk = ''; prog = ''; lapis(); var t = document.getElementById('dsaHasil'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start' });
  }
  function baca() {
    if (sibuk) return; var g = GEN, no = ++NOBACA, hidup = function () { return g === GEN && no === NOBACA; }, kenal = {}, SC = null, unitPilih = S.unit, sub = S.subcon, file = {}; URUT.forEach(function (j) { file[j] = S.file[j]; });
    sibuk = 'baca'; prog = 'Menyiapkan pembaca foto…'; lapis();
    var kon = function () { return { unit: D.unit.filter(function (u) { return u.per === sub || !unitPilih; }), hariIni: D.hariIni, cariDo: function (j, v) { return kenal[j + '|' + String(v).replace(/\D/g, '').replace(j === 'PSU' ? /^0+/ : /^$/, '')] || null; } }; };
    mesin().then(function (m) { SC = m; var oj = {}; URUT.forEach(function (j) { var o = praOk(j); if (o && file[j]) oj[j] = o.janji.then(function (r) { return r.teks; }, function () { return ''; }); }); /* cepat-muaratara-20des */
      return SC.bacaTiga(file, { kon: kon(), ocrJanji: oj, ocrServer: function (d) { return hidup() ? panggil('doSubconOcr', { foto: d }, 60000).then(function (r) { return r.teks || ''; }) : Promise.resolve(''); }, prog: function (t) { if (!hidup()) throw new Error('Dihentikan'); prog = t; var e = document.getElementById('dsaProg'); if (e) e.textContent = t; } }); }).then(function (h) {
      if (!hidup()) return null;
      var q = [['SBL', h.kolom.sbl], ['PSU', h.kolom.psu], ['ISP', h.kolom.isp]].filter(function (x) { return x[1] && x[1].nilai && !/\?/.test(x[1].nilai); }).map(function (x) { return { jenis: x[0], nilai: x[1].nilai }; });
      /* nomor yang terbaca dicari di DATABASE DO (dobel / rekap) lalu dicocokkan ulang */
      return (q.length ? panggil('doSubconCari', { daftar: q }).then(function (r) { kenal = r.hasil || {}; }, function () { /* tanpa cek dobel; server tetap menolak dobel */ }) : Promise.resolve()).then(function () { var p = h.perKertas || {}, a = {}; URUT.forEach(function (j) { a[j] = p[j] && p[j].kolom; }); var c = SC.cocokkan(a, kon()); if (!URUT.some(function (j) { return p[j] && p[j].teks && p[j].teks.length; })) c.catatan.push('Tidak ada tulisan yang terbaca. Cek internet atau foto lebih dekat.'); return c; });
    }).then(function (h) { if (h && hidup()) keHasil(h); }, function (e) { if (!hidup()) return; roti((e && e.message) || 'Foto belum bisa dibaca.'); keHasil({ kolom: {}, ragu: KOLOM.slice(), catatan: ['Foto belum bisa dibaca otomatis.'], sendiri: true }); });
  }
  function simpan() {
    if (sibuk) return; var g = GEN, isi = {}, manual = [], kosong = [];
    KOLOM.forEach(function (k) { var v = String(S.isi[k] || '').trim().toUpperCase(); isi[k] = v; if (v && v !== String((S.hasil.kolom[k] || {}).nilai || '').toUpperCase()) manual.push(k); if (!v) kosong.push(LABEL[k]); });
    if (!isi.sbl && !isi.psu && !isi.isp) return roti('Isi minimal satu nomor: SBL, PSU, atau ISP.');
    var kt = kosong.join(', '); if (kt && S.kosongOk !== kt) { S.kosongOk = kt; lapis(); return; }
    var p = { subcon: S.subcon, lambung: isi.lambung || S.unit, foto: {}, isi: isi, manual: manual, ket: S.ket.toUpperCase(), rekapNanti: true }, X = S;
    /* kunci kirim ulang dihitung dari ISI + foto (bukan cara kirimnya), jadi kirim ulang sesudah sinyal putus tetap kunci sama = tidak dobel */
    var cap = JSON.stringify([p.subcon, p.lambung, isi, manual, p.ket, URUT.map(function (j) { return S.foto[j] ? S.foto[j].length + S.foto[j].slice(-40) : ''; })]); if (S._cap !== cap) { S._cap = cap; S._kirim = acak(16); } p.kirim = S._kirim;
    sibuk = 'simpan'; lapis();
    var tunggu = URUT.filter(function (j) { var o = praOk(j); return S.foto[j] && o && o.st === 'unggah'; }).map(function (j) { return praOk(j).janji.catch(function () { return null; }); });
    if (tunggu.length) { var pg = el && el.querySelector('#dsaProg'); if (pg) pg.textContent = 'Menunggu ' + tunggu.length + ' foto selesai terkirim…'; }
    Promise.race([Promise.all(tunggu), new Promise(function (ok) { setTimeout(ok, 20000); })]).then(function () {
      if (g !== GEN || X !== S) throw new Error('Dihentikan');
      URUT.forEach(function (j) { if (!S.foto[j]) return; var o = praOk(j); p.foto[j] = o && o.hasil && o.hasil.pra ? 'pra:' + o.hasil.pra : S.foto[j]; });
      return panggil('doSubconSimpan', p, 120000);
    }).then(function (r) { if (g !== GEN) return; sibuk = ''; D.riwayat = r.riwayat || D.riwayat; ulang(S.subcon); HAL = 'sukses';
      if (r.rekapNanti) panggil('doSubconRekap', {}, 90000).catch(function () { /* cadangan: pemicu 15 menit */ });
      SUK = { judul: 'DO tersimpan', nama: p.lambung || p.subcon, ket: p.subcon + (isi.driver ? ' · ' + isi.driver : ''), rinci: [['No. DO', esc(r.idDo)]].concat(isi.sbl ? [['Tiket timbang', esc(isi.sbl)]] : [], isi.netto ? [['Netto', esc(isi.netto) + ' kg']] : [], r.baru ? [] : [['Catatan', 'Melengkapi data lama']]),
        tombolHtml: r.beda && r.beda.length ? W.pesan('awas', 'Beda dengan data lama, tidak ditimpa', esc(r.beda.join('; '))) : '', bawah: [{ t: 'DO terakhir', jenis: 'kedua', attr: 'data-d="hal:riwayat"' }, { t: 'Foto DO lagi', attr: 'data-d="mundur" data-w3-kembali' }] };
      lapis(); },
      function (e) { if (g !== GEN) return; sibuk = ''; if (e && e.message === 'Dihentikan') return lapis(); roti(e.tolak ? e.message : 'Sinyal putus, belum pasti tersimpan. Tekan Simpan DO lagi; tidak akan tercatat dobel.'); lapis(); });
  }
  function tambah() {
    if (sibuk) return; var g = GEN, sub = HAL === 'subconBaru', kode = String(N.kode || '').toUpperCase().replace(/[^A-Z0-9-]/g, ''); if (sub && kode.length < 2) return roti('Kode subcon minimal 2 huruf.'); if (!sub && !/^\d{4}$/.test(String(N.lambung || '').trim())) return roti('No. lambung harus 4 angka.');
    sibuk = 'tambah'; lapis();
    panggil(sub ? 'doSubconTambah' : 'doSubconUnitTambah', sub ? { kode: kode, nama: N.nama, ket: N.ket } : { subcon: S.subcon, lambung: N.lambung, nopol: N.nopol, driver: N.driver }).then(function (r) {
      if (g !== GEN) return; sibuk = ''; if (sub) { D.subcon = r.subcon; S.subcon = kode; S.unit = ''; } else { D.unit = r.unit; S.unit = 'WHL ' + N.lambung.trim(); if (S.hasil) { S.isi.lambung = S.unit; if (!S.isi.driver) S.isi.driver = String(N.driver || '').toUpperCase().trim(); } } N = {}; HAL = 'foto'; lapis(); roti('Tersimpan.');
    }, function (e) { if (g !== GEN) return; sibuk = ''; roti(e.message || 'Gagal menyimpan.'); lapis(); });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-d]'); if (!b) return; var s = b.getAttribute('data-d'), i = s.indexOf(':'), a = i < 0 ? s : s.slice(0, i), n = i < 0 ? '' : s.slice(i + 1);
    if (a === 'mundur') { if (LB) return LB.tutup(); if (sibuk && sibuk !== 'baca') return roti('Tunggu, masih menyimpan.'); if (HAL === 'rinci' || HAL === 'ekspor') { if (HAL === 'ekspor' && EX && EX.jalan) { EX = null; roti('Pembuatan PDF dihentikan.'); } RC = null; HAL = 'riwayat'; lapis(); return; } if (HAL !== 'foto') { HAL = 'foto'; lapis(); } else tutup(); return; }
    if (a === 'ulang') return muat(); if (a === 'web') { if (CTX.lengkap) CTX.lengkap((window.WHL_KONFIG || {}).INPUTDO + '?mode=dosubcon'); return; }
    if (a === 'manual') { NOBACA++; sibuk = ''; return keHasil({ kolom: {}, ragu: KOLOM.slice(), catatan: [], sendiri: true }); }
    if (a === 'baca') return baca(); if (a === 'simpan') return simpan(); if (a === 'tambah') return tambah();
    if (sibuk) return roti('Tunggu sebentar, masih ' + (sibuk === 'baca' ? 'membaca foto.' : 'menyimpan.'));
    if (a === 'kam') return kamera(n); /* dosubcon-livecam-19des */
    if (a === 'rinci') return bukaRinci(n); if (a === 'rcLihat') return lihatFotoRc(n); if (a === 'rcUlang' && RC) { muatFotoRinci(RC.id, n); return gambarFoto(); } if (a === 'rcMuat' && RC) return bukaRinci(RC.id);
    if (a === 'ekspor') return bukaEkspor(); if (a === 'buatPdf') return buatPdf(); /* dosubcon-rinci-19des */
    if (a === 'lihat') return lihatFoto(n); if (a === 'hapusFoto') { delete S.foto[n]; delete S.file[n]; delete S.pra[n]; if (S.hasil) S.basi = true; return lapis(); }
    if (a === 'hal') { var dr = HAL; if (dr === n) return; HAL = n; N = {}; if (/^(foto|riwayat)$/.test(dr) && /^(foto|riwayat)$/.test(n)) return lapis(n === 'riwayat' ? 1 : -1); } else if (a === 'subcon' && n !== S.subcon) { S.subcon = n; S.unit = ''; } lapis();
  }
  function ketik(ev) { var t = ev.target, k; if (!t.getAttribute) return; if ((k = t.getAttribute('data-x')) && EX) { EX[k] = t.value; if (ev.type === 'change') lapis(); return; } if ((k = t.getAttribute('data-i'))) { S.isi[k] = t.value; } else if ((k = t.getAttribute('data-n'))) N[k] = t.value; else if (t.hasAttribute('data-ket')) S.ket = t.value; }
  function ubah(ev) {
    var t = ev.target; ketik(ev); if (t.hasAttribute('data-p')) return ganti(t.getAttribute('data-p'), t.value);
    if (t.id === 'dsaUnit') { S.unit = t.value; if (S.hasil && t.value && !S.isi.lambung) ganti('lambung', t.value); return; }
    var j = t.getAttribute('data-foto'), f = j && t.files && t.files[0], g = GEN, X = S; if (!f) return; roti('Menyiapkan foto…');
    mesin().then(function (m) { return m.kecilkan(f); }).then(function (d) { if (g !== GEN || X !== S) return; S.file[j] = f; S.foto[j] = d; praMulai(j, d); if (S.hasil) S.basi = true; lapis(); }, function (e) { roti((e && e.message) || 'Foto tidak bisa dibuka.'); });
  }
  function tutup() { if (!el) return false; kamTutup(); if (LB) LB.tutup(); if (sibuk === 'baca') { NOBACA++; sibuk = ''; } var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bersih() { GEN++; TOKEN = ''; SIAPA = ''; D = null; RC = EX = null; FOTO_C = {}; N = {}; galat = ''; HAL = 'foto'; sibuk = ''; memuat = false; ulang(''); }
  function buka(ctx) {
    CTX = ctx || CTX; var k = akun(sesi()); if (k !== SIAPA || !S) { bersih(); SIAPA = k; TOKEN = tokenLama(); } /* cepat-muaratara-20des */
    if (!sibuk) HAL = 'foto';
    if (!el) {
      gaya(); var d = el = document.createElement('div'); el.className = 'lapis ksnLapis dsaLapis w3-layar'; document.body.appendChild(el); requestAnimationFrame(function () { d.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ubah);
    }
    if (sibuk) lapis(); else muat();
  }
  window.WHL_DOSUBCON = { kamera: function (j, cb, galeri) { return typeof cb === 'function' && kamera(j, cb, galeri) !== false; }, mesin: mesin, /* isido-cps-mtb-19des */ buka: buka, tutup: tutup, lupakan: function () { tutup(); bersih(); lupaSemua(); } };
})();
