/* WHL App — ARUS DANA CPS (Deposit Fanza), site MURATARA. arus-dana-cps-21des (Dodi, 21 Des 2026).
 * Reza: "Sama di Bayung Buatin 1 fitur ARUS DANA (gunanya untuk CPS nanti bisa di deposit + bisa masukin bukti tfnya.. trus pengeluarannya
 *        tercatat disitu semua langsung motong2 gitu bro.. Kasbon, Jasa,, Borongan UJ, Dan pengeluaran yang dikeluarkan dari CPS)"
 *        + "Udh ada kasbon bro.. dan Kas CPS hapus aja bro cuma ada jasa" (Kas CPS tidak dihitung)
 *        + "Nanti kita tutup per bulan ya bro per shift 3 ..." (tutup buku per bulan) + "06.00 sampe 06.00" (hari tambang; jam 00.00-05.59 ditulis "30 Nov - 1 Des")
 *        + "Trus tolong kasih export ya bro bisa rentang waktu jg" + "Beserta lampiran bukti2 nya" (export per bulan / rentang, PDF berlampiran, PDF bagian berikut)
 *        + "Khsus Fanza yang bisa lihat Bro / Yang lain gaada fiturnya" + mulai nota BAYUNG-J034 (20 Des), saldo awal 0, boleh minus.
 * - Menu hanya muncul kalau server bilang user.arusDana === true (Pusat.gs P1, khusus Fanza). Server juga menolak akun lain.
 * - Server DASHBOARD MTB ArusDanaCps.gs: pusatArusDana / Simpan / Ganti / Batal / Bukti / Ekspor (argumen [token, {..}]).
 * - Deposit & pengeluaran lain wajib bukti (foto/PDF). Salah input: Ganti (catatan lama DIGANTI) atau Batal (alasan wajib), tidak ada hapus.
 * - Export PDF (server) / Excel (dibuat di HP) langsung jadi berkas (WHL_EKSPOR.simpan, pola SERVO). Rekening tidak pernah dikirim server.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, CTX = null, el = null, SIAPA = '', D = null, galat = '', memuat = false, sibuk = false, GEN = 0, URUT = 0 /* bersih-bug-23des */, HAL = 'utama', BUKA = -1, KLIK = null, BATAS = 60;
  var R = { dari: '', sampai: '', cepat: 'bulan' }, F = null, X = null, YAKIN = '', yakinT = null, FOTO = null;
  var NAMA = { DEPOSIT: 'Deposit', UJ: 'Borongan UJ', KASBON: 'Kasbon driver', JASA: 'Nota Jasa CPS', KAS: 'Nota Kas CPS (kantor)', LAIN: 'Pengeluaran lain', ADMIN: 'Dari rekapan admin', BIAYA: 'Biaya transfer', SESUAI: 'Penyesuaian saldo' };
  var KELUAR = ['UJ', 'KASBON', 'JASA', 'KAS', 'LAIN', 'ADMIN', 'BIAYA', 'SESUAI']; /* arus-dana-cocok-admin-26des */
  var IKON = { DEPOSIT: 'centang', UJ: 'truk', KASBON: 'dompet', JASA: 'kotak', KAS: 'kotak', LAIN: 'dokumen', ADMIN: 'dokumen', BIAYA: 'dompet', SESUAI: 'dokumen' };
  var MAKS_FOTO = 1400000, MAKS_PDF = 6 * 1024 * 1024;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function titik(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + 'Rp ' + titik(Math.abs(n)); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+m[2] - 1] + ' ' + m[1] : (t || '-'); }
  function acak() { var a = new Uint8Array(8); window.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(S) { return S && S.user ? String(S.user.nrp || S.user.id || '').toUpperCase() : ''; }
  function hariIni() { var d = new Date(Date.now() + (7 * 60 + new Date().getTimezoneOffset()) * 60000); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dariIso(t) { var a = t.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function serverPunya() { var P = API.Pusat; return !(P.dikenal && P.dikenal()) || P.punya('pusatArusDana'); }
  /** menu: HANYA kalau server mengirim user.arusDana === true (Fanza). Tidak ada daftar akses di HP. */
  function boleh(S) { S = S || sesi(); return !!(S && S.user && S.user.arusDana === true) && serverPunya(); }

  /* ---------- server ---------- */
  function panggil(fn, p, ms) {
    var S = sesi(), g = GEN; if (!S || !S.tokenPusat) return Promise.reject(new Error('Sesi habis. Silakan masuk lagi.'));
    return API.Pusat.panggil(fn, [S.tokenPusat, p || {}], ms || 45000).then(function (h) {
      if (g !== GEN) throw new Error('Akun berganti.');
      if (h && h.login === false) { tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); throw new Error('Sesi habis. Silakan masuk lagi.'); }
      if (!h || h.ok === false) { var eS = new Error((h && h.pesan) || 'Server belum menjawab.'); eS.pasti = !!h && !/^Gagal (menyimpan|mengganti)/.test(eS.message); throw eS; } /* bersih-bug-23des: pasti = server menjawab tidak tercatat */
      return h;
    }, function (e) { throw new Error(/tidak dikenal|unknown/i.test(e.message || '') ? 'Server belum dipasang Arus Dana (arus-dana-cps-21des).' : e.message || 'Server belum menjawab.'); });
  }
  function muat(segar) {
    var g = GEN, no = ++URUT; galat = ''; memuat = true; lapis(); /* bersih-bug-23des: hanya permintaan TERAKHIR yang dipakai */
    return panggil('pusatArusDana', { dari: R.dari, sampai: R.sampai, segar: !!segar }).then(function (h) {
      if (g !== GEN || no !== URUT) return; memuat = false; D = h; if (!R.dari) { R.dari = h.dari; R.sampai = h.sampai; } lapis();
    }, function (e) { if (g !== GEN || no !== URUT) return; memuat = false; galat = e.message; if (D) roti('Belum tersegarkan: ' + galat); lapis(); });
  }
  function rentang(n) {
    var hi = (D && D.hariIni) || hariIni(), m0 = (D && D.mulai) || '2026-12-20', d = dariIso(hi), y = d.getFullYear(), m = d.getMonth(), r;
    if (n === 'hari') r = [hi, hi];
    else if (n === 'kemarin') { var k = iso(new Date(y, m, d.getDate() - 1)); r = [k, k]; }
    else if (n === 'minggu') r = [iso(new Date(y, m, d.getDate() - ((d.getDay() + 6) % 7))), hi];
    else if (n === 'bulan') r = [iso(new Date(y, m, 1)), hi];
    else if (n === 'lalu') r = [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))];
    else if (/^b:\d{4}-\d{2}$/.test(n)) { var bb = ((D && D.bulan) || []).filter(function (x) { return 'b:' + x.bulan === n; })[0]; r = bb ? [bb.dari, bb.sampai] : [m0, hi]; }
    else r = [m0, hi];
    if (r[0] < m0) r[0] = m0; if (r[1] < m0) r[1] = m0; return r;
  }

  /* ---------- tampilan ---------- */
  function gaya() {
    if (document.getElementById('adcGaya')) return; var st = document.createElement('style'); st.id = 'adcGaya';
    st.textContent = '.adcLapis .w3-isi,.adcLapis .w3-kotak{min-width:0;max-width:100%}.adcLapis .w3-chips{max-width:100%;overflow-x:auto;flex-wrap:wrap}.adcDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px}.adcLapis input[type=date].w3-isian{-webkit-appearance:none;appearance:none;line-height:1.5;text-align:left;padding:12px 10px}'
      + '.adcM,.adcK,.adcX{font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:16px}.adcM{color:#0b7038}.adcK{color:#b01c1c}.adcX{color:#d32f2f}html[data-tema="gelap"] .adcM{color:#7fe3a8}html[data-tema="gelap"] .adcK,html[data-tema="gelap"] .adcX{color:#ff9d92}'
      + '.adcMin .w3-rp{color:#d32f2f}html[data-tema="gelap"] .adcMin .w3-rp{color:#ff9d92}.adcS{display:block;font-size:12px;font-weight:700;text-align:right;color:var(--w3-rd)}.adcS.min{color:#d32f2f}'
      + '.adcJ{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 4px 10px;font-size:16px;font-weight:800}.adcJ2{display:block;font-size:17px;margin-bottom:4px}.adcKet{font-size:13px;line-height:1.45;color:var(--w3-rd);font-weight:600}'
      + '.adcR{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}.adcR span{display:block;font-size:12px;font-weight:600;color:var(--w3-rd)}.adcR b{display:block;font-size:15px;font-variant-numeric:tabular-nums;color:var(--w3-tx,inherit)}'
      + '.adcBukti{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.adcKetuk .w3-baris{outline:3px solid var(--w3-biru,#1565C0);border-radius:16px}.adcBt{opacity:.6}.adcBt .adcM,.adcBt .adcK{text-decoration:line-through}'
      + '.adcUp{text-transform:uppercase}.adcPrev{margin-top:8px;font-size:13px;font-weight:700}.adcPrev img{display:block;max-width:100%;max-height:220px;margin-top:6px;border-radius:10px}.adcCek{display:flex;gap:10px;align-items:center;margin-top:10px;font-weight:700;font-size:14px}.adcCek input{width:22px;height:22px}'
      + '.adcFoto{position:fixed;inset:0;z-index:10001;background:#0d1420;display:flex;flex-direction:column}.adcFotoBar{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;color:#fff;font-weight:800}.adcFotoBar button{min-height:44px;min-width:76px;border:0;border-radius:12px;background:#fff;color:#0b1a3a;font-weight:800}.adcFotoIsi{flex:1;overflow:auto;display:flex;align-items:flex-start;justify-content:center;padding:8px}.adcFotoIsi img{max-width:100%;height:auto;background:#fff}';
    document.head.appendChild(st);
  }
  function pil(aksi, nilai, teks, on, ket) { return { t: teks, k: ket, on: on, attr: 'data-k="' + aksi + ':' + nilai + '"' }; }
  function kotak(h) { return '<div class="w3-kotak" data-w3u>' + h + '</div>'; }
  function uang(o) { var m = o.arah === 'M'; return '<span style="display:flex;flex-direction:column;align-items:flex-end;gap:2px"><span class="' + (m ? 'adcM' : 'adcK') + '">' + (m ? '+ ' : '- ') + rp(o.nominal) + '</span><span class="adcS' + (o.saldo < 0 ? ' min' : '') + '">saldo ' + rp(o.saldo) + '</span></span>'; }
  function saldoHtml(n) { return '<span class="' + (n < 0 ? 'adcMin' : '') + '">' + W.rupiah(n) + '</span>'; }
  function tglO(o) { return o.s3 ? o.tglTeks + ' (00.00-06.00)' : tgl(o.tgl); }
  function periodeKet() { var P = D && D.dari ? D : R; return P.dari === P.sampai ? tgl(P.dari) : tgl(P.dari) + ' s/d ' + tgl(P.sampai); } /* bersih-bug-23des: periode angka yang TERMUAT, bukan pilihan yang belum dimuat */
  function kotakRentang(pref) {
    return kotak('<b class="adcJ2">Periode</b>' + W.chip([pil(pref, 'semua', 'Sejak mulai', R.cepat === 'semua'), pil(pref, 'hari', 'Hari ini', R.cepat === 'hari'), pil(pref, 'kemarin', 'Kemarin', R.cepat === 'kemarin'), pil(pref, 'minggu', 'Minggu ini', R.cepat === 'minggu'), pil(pref, 'bulan', 'Bulan ini', R.cepat === 'bulan'), pil(pref, 'lalu', 'Bulan lalu', R.cepat === 'lalu')].concat(((D && D.bulan) || []).map(function (b) { return pil(pref, 'b:' + b.bulan, b.nama, R.cepat === 'b:' + b.bulan); })))
      + '<div class="adcDua"><div><label class="w3-label" for="adc_dari">Dari</label><input class="w3-isian" type="date" id="adc_dari" data-r="dari" min="' + esc(D.mulai) + '" max="' + esc(D.hariIni) + '" value="' + esc(R.dari) + '"></div><div><label class="w3-label" for="adc_sampai">Sampai</label><input class="w3-isian" type="date" id="adc_sampai" data-r="sampai" min="' + esc(D.mulai) + '" max="' + esc(D.hariIni) + '" value="' + esc(R.sampai) + '"></div></div>'
      + (pref === 'cepat' ? '<button type="button" class="w3-kecilT" data-k="terap" style="margin-top:10px">Tampilkan</button>' : ''));
  }
  /* arus-dana-cocok-admin-26des: saldo App dibanding rekapan admin (FLOW BAYUNG) */
  function kotakAdmin() {
    var A = D.admin; if (!A) return ''; if (!A.ok) return kotak('<b class="adcJ2">Rekapan admin</b><div class="adcKet">Belum terbaca. Saldo di atas belum dibandingkan dengan admin.</div>');
    var h = '<b class="adcJ2">' + (A.cocok ? 'Cocok dengan rekapan admin' : 'Beda dengan rekapan admin') + '</b><div class="adcR"><span>Saldo App<b>' + rp(D.saldo) + '</b></span><span>Sisa di rekapan admin<b>' + rp(A.sisa) + '</b></span>' + (A.nBelum ? '<span>Belum ditulis admin (' + A.nBelum + ')<b>' + rp(A.belumRp) + '</b></span>' : '') + (A.depBelumRp ? '<span>Deposit belum ditulis admin<b>' + rp(A.depBelumRp) + '</b></span>' : '') + (A.cocok ? '' : '<span>Selisih<b class="adcX">' + rp(A.beda) + '</b></span>') + '</div><div class="adcKet" style="margin-top:6px">Rekapan admin ' + esc(A.per) + '.' + (A.otomatis ? ' ' + A.otomatis + ' transaksi admin yang tidak ada di App sudah masuk otomatis.' : '') + (A.putus.length ? ' <b class="adcMin">Saldo awal admin tidak nyambung di ' + esc(A.putus.join(', ')) + '.</b>' : '') + '</div>';
    if (A.nBelum) h += '<div class="adcKet" style="margin-top:6px">' + A.belum.map(function (o) { return esc(o.tglTeks + ' · ' + o.ket) + ' · ' + rp(o.nominal); }).join('<br>') + '</div>';
    return kotak(h);
  }
  function isiUtama() {
    var Rk = D.ringkas || {}, J = D.jumlah || {}, h = kotakAdmin(), infoBuku = '<div class="adcKet" style="margin:0 4px 10px">Data ' + esc(D.dibaca || '') + ' · buku mulai ' + esc(tgl(D.mulai)) + ', saldo awal Rp 0</div>'; /* tidak lagi menimpa kepala merah */
    h += kotak('<b class="adcJ2">Ringkasan ' + esc(periodeKet()) + '</b><div class="adcR"><span>Saldo awal<b>' + rp(D.saldoAwal) + '</b></span><span>Deposit masuk<b class="adcM">' + rp(Rk.DEPOSIT) + '</b></span>'
      + KELUAR.map(function (k) { return '<span>' + NAMA[k] + ' (' + (J[k] || 0) + ')<b>' + rp(Rk[k]) + '</b></span>'; }).join('')
      + '<span>Saldo akhir<b class="' + (D.saldoAkhir < 0 ? 'adcX' : '') + '">' + rp(D.saldoAkhir) + '</b></span></div>') + infoBuku;
    if ((D.bulan || []).length) h += '<div class="adcJ"><span>Tutup buku per bulan</span></div>' + D.bulan.slice().reverse().map(function (b) { return W.baris({ attr: 'data-k="cepat:b:' + b.bulan + '"', nama: b.nama + (b.tutup === 'TUTUP' ? ' · TUTUP BUKU' : ' · berjalan'), ket: 'Awal ' + rp(b.awal) + ' · masuk ' + rp(b.masuk) + ' · keluar ' + rp(b.keluar), ikon: 'jadwal', kananHtml: '<span class="' + (b.akhir < 0 ? 'adcX' : 'adcM') + '">' + rp(b.akhir) + '</span>' }); }).join('') + '<div class="adcKet" style="margin:0 4px 12px">Hari dihitung 06.00-06.00. Jam 00.00-05.59 masih hari sebelumnya, ditulis dua hari, mis. 30 Nov - 1 Des. Bulan baru mulai tgl 1 jam 06.00.</div>';
    h += kotakRentang('cepat');
    (D.catatan || []).forEach(function (c) { h += W.pesan('awas', 'Catatan server', esc(c)); });
    var L = (D.mutasi || []).slice().reverse();
    h += '<div class="adcJ"><span>Mutasi</span><span style="display:flex;gap:8px"><button type="button" class="w3-kecilT" data-k="segar">Segarkan</button><button type="button" class="w3-kecilT" data-k="hal:ekspor">Export</button></span></div>';
    h += L.length ? L.slice(0, BATAS).map(function (o) { return W.baris({ attr: 'data-k="rinci:' + D.mutasi.indexOf(o) + '"', nama: o.ket || NAMA[o.jenis], ket: tglO(o) + ' · ' + (o.shift ? 'ketuk untuk tambah bukti / ganti nominal' : NAMA[o.jenis]) + (o.kode ? ' · ' + o.kode : '') + ((o.bukti || []).length ? ' · ada bukti' : ''), ikon: IKON[o.jenis] || 'kotak', kananHtml: uang(o) }); }).join('')
      + (L.length > BATAS ? W.baris({ attr: 'data-k="lagi"', nama: 'Tampilkan lebih banyak', ket: (L.length - BATAS) + ' mutasi lagi', ikon: 'kanan' }) : '')
      : W.kosong({ gambar: 'dompet', ikon: 'dokumen', judul: 'Belum ada mutasi', ket: 'Deposit, UJ, kasbon, dan nota jasa CPS tampil di sini.' });
    var I = D.input || [];
    if (I.length) h += '<div class="adcJ" style="margin-top:16px"><span>Catatan yang diinput di App</span></div>' + I.slice(0, 30).map(function (x) {
      var bt = x.status !== 'AKTIF', b = W.baris({ attr: 'data-k="input:' + esc(x.id) + '"', nama: (x.jenis === 'DEPOSIT' ? 'Deposit' : 'Pengeluaran lain') + ' · ' + (x.ket || ''), ket: tgl(x.tanggal) + ' · ' + x.status + (x.alasan ? ' · ' + x.alasan : '') + (x.oleh ? ' · ' + x.oleh : ''), ikon: IKON[x.jenis], kananHtml: '<span class="' + (x.jenis === 'DEPOSIT' ? 'adcM' : 'adcK') + '">' + rp(x.nominal) + '</span>' });
      return bt ? b.replace('class="w3-baris"', 'class="w3-baris adcBt"') : b;
    }).join('');
    return h;
  }
  /* bukti-saldo-admin-26des: tambahan saldo admin di tanggal yang sama, belum dicatat di App */
  function sehari(o) { return (D.mutasi || []).filter(function (x) { return x.shift && x.arah === 'M' && x.tgl === o.tgl; }); }
  function jumlahSehari(o) { return sehari(o).reduce(function (s, x) { return s + x.nominal; }, 0); }
  function cariInput(id) { return (D.input || []).filter(function (x) { return x.id === id; })[0] || null; }
  function isiRinci(o) {
    var x = o.logId ? cariInput(o.logId) : null;
    var h = '<div class="w3-kotak w3-nominal" data-w3u><small>' + (o.arah === 'M' ? 'Masuk' : 'Keluar') + ' · ' + esc(NAMA[o.jenis]) + '</small><span class="' + (o.arah === 'M' ? 'adcM' : 'adcK') + '" style="display:block;font-size:34px">' + rp(o.nominal) + '</span><p>' + esc(o.ket || '-') + '</p></div>'
      + kotak(W.struk([['Tanggal', tglO(o)], ['Kode', o.kode], ['No. Lambung', o.lambung], ['Sumber', o.sumber === 'App' ? 'Input App' : o.sumber], ['Status', o.status], ['Dicatat oleh', o.oleh], ['Saldo sesudah', rp(o.saldo)]]
        .filter(function (y) { return y[1]; }).map(function (y) { return [y[0], esc(y[1])]; })).split('class="rinc"').join('class="rinc tetap"'));
    var B = o.bukti || [];
    h += kotak('<b class="adcJ2">Bukti</b>' + (B.length ? '<div class="adcBukti">' + B.map(function (id, i) { return '<button type="button" class="w3-kecilT" data-k="bukti:' + esc(id) + '">Lihat bukti' + (B.length > 1 ? ' ' + (i + 1) : '') + '</button>'; }).join('') + '</div>' : '<div class="adcKet">' + (o.jenis === 'UJ' ? 'Bukti TF uang jalan belum diunggah admin.' : 'Belum ada bukti.') + '</div>' + (o.shift && o.arah === 'M' ? '<div class="adcBukti"><button type="button" class="w3-kecilT" data-k="buktiAdmin">Tambah bukti transfer' + (sehari(o).length > 1 ? ' ' + rp(o.nominal) : '') + '</button>' + (sehari(o).length > 1 ? '<button type="button" class="w3-kecilT" data-k="buktiAdmin:gabung">Gabung jadi 1 deposit ' + rp(jumlahSehari(o)) + ' + bukti</button>' : '') + '</div>' + (sehari(o).length > 1 ? '<div class="adcKet" style="margin-top:8px">Hari itu ada ' + sehari(o).length + ' tambahan saldo: ' + sehari(o).map(function (x) { return 'shift ' + esc(x.shift) + ' ' + rp(x.nominal); }).join(', ') + '. Kalau transfernya sekali, pakai Gabung.</div>' : '') : ''))); /* bukti-saldo-admin-26des */
    if (x && x.status === 'AKTIF') h += kotak('<b class="adcJ2">Salah input?</b><div class="adcKet">Ganti = catatan lama ditandai DIGANTI dan diganti catatan baru. Batal = tidak dihitung lagi. Alasan wajib, tidak ada yang dihapus.</div><div class="adcBukti"><button type="button" class="w3-kecilT" data-k="ganti:' + esc(x.id) + '">Ganti</button><button type="button" class="w3-kecilT" data-k="batalForm:' + esc(x.id) + '">Batalkan</button></div>');
    else if (o.shift && o.jenis === 'ADMIN' && o.arah === 'M') h += kotak('<b class="adcJ2">Nominalnya salah?</b><div class="adcKet">Angka ini dari rekapan admin (FLOW BAYUNG) shift ' + esc(o.shift) + '. Ganti di sini, rekapan admin langsung ikut berubah.</div><div class="adcBukti"><button type="button" class="w3-kecilT" data-k="gantiAdmin">Ganti nominal</button></div>'); /* ganti-saldo-admin-26des */
    else if (!o.logId) h += '<div class="adcKet" style="margin:0 4px">Catatan ini dibaca otomatis dari ' + esc(o.sumber === 'NOTA' ? 'Nota bengkel' : o.sumber === 'KASBON' ? 'kasbon App' : o.sumber === 'REKAPAN ADMIN' ? 'rekapan admin (FLOW BAYUNG)' : 'antrean uang jalan') + '. Perbaikan dilakukan di sana.</div>';
    return h;
  }
  function isiForm() {
    if (F.mode === 'admin') { var jd = D.saldo - F.lama + (F.nominal || 0); return kotak('<b class="adcJ2">Ganti nominal rekapan admin</b><div class="adcKet">Tambahan saldo ' + esc(tgl(F.tanggal)) + ' shift ' + esc(F.shift) + '</div><div class="adcR"><span>Sekarang<b>' + rp(F.lama) + '</b></span><span>Saldo jadi<b id="adc_jadi"' + (jd < 0 ? ' class="adcX"' : '') + '>' + rp(jd) + '</b></span></div><label class="w3-label" for="adc_nm">Nominal yang benar (Rp)</label><input class="w3-isian" id="adc_nm" data-f="nominal" inputmode="numeric" autocomplete="off" value="' + esc(F.nominal ? titik(F.nominal) : '') + '" placeholder="50.000.000"><div class="adcKet" style="margin-top:8px">Isi totalnya, bukan tambahannya. Kalau nanti dicatat lewat Tambah deposit, isi nominal yang sama supaya tidak dobel.</div>' + sehari({ tgl: F.tanggal }).filter(function (x) { return x.shift !== F.shift; }).map(function (x) { return '<div class="adcKet" style="margin-top:8px"><b class="adcX" style="white-space:normal;font-size:14px">Shift ' + esc(x.shift) + ' sudah ada ' + rp(x.nominal) + ' di tanggal ini. Isi bagian shift ' + esc(F.shift) + ' saja, jangan totalnya.</b></div>'; }).join('')) + (F.pesan ? W.pesan('salah', 'Belum diganti', esc(F.pesan)) : ''); } /* ganti-saldo-admin-26des */
    var g = F.mode === 'ganti', b = F.mode === 'batal', judul = F.jenis === 'DEPOSIT' ? 'Deposit' : 'Pengeluaran lain';
    if (b) return kotak('<b class="adcJ2">Batalkan ' + esc(judul.toLowerCase()) + '</b><div class="adcKet">' + esc(tgl(F.tanggal)) + ' · ' + esc(rp(F.nominal)) + ' · ' + esc(F.ket) + '</div>'
      + '<label class="w3-label" for="adc_al">Alasan batal</label><input class="w3-isian" id="adc_al" data-f="alasan" maxlength="200" value="' + esc(F.alasan) + '" placeholder="mis. salah input, dobel">')
      + (F.pesan ? W.pesan('salah', 'Belum bisa disimpan', esc(F.pesan)) : '');
    return kotak((F.dariAdmin ? '<b class="adcJ2">Bukti transfer ' + rp(F.nominal) + '</b><div class="adcKet">Dicatat sebagai deposit, saldo tidak berubah. Nominal ikut rekapan admin; kalau salah, kembali lalu pakai Ganti nominal.</div>' : g ? '<b class="adcJ2">Ganti ' + esc(judul.toLowerCase()) + '</b>' : W.pilihan([pil('jenis', 'DEPOSIT', 'Deposit masuk', F.jenis === 'DEPOSIT', 'Dana masuk dari Fanza (bukti TF)'), pil('jenis', 'LAIN', 'Pengeluaran lain', F.jenis === 'LAIN', 'Dibayar dari dana CPS')], 2))
      + '<label class="w3-label" for="adc_tg">Tanggal</label><input class="w3-isian" type="date" id="adc_tg" data-f="tanggal" min="' + esc(D.mulai) + '" max="' + esc(D.hariIni) + '" value="' + esc(F.tanggal) + '">'
      + '<label class="w3-label" for="adc_nm">Nominal (Rp)</label><input class="w3-isian" id="adc_nm" data-f="nominal" inputmode="numeric" autocomplete="off"' + (F.dariAdmin ? ' disabled' : '') + ' value="' + esc(F.nominal ? titik(F.nominal) : '') + '" placeholder="20.000.000">'
      + '<label class="w3-label" for="adc_kt">Keterangan</label><input class="w3-isian adcUp" id="adc_kt" data-f="ket" maxlength="200" value="' + esc(F.ket) + '" placeholder="' + (F.jenis === 'DEPOSIT' ? 'mis. DEPOSIT DARI FANZA' : 'mis. BELI GALON KANTOR') + '">'
      + (g ? '<label class="w3-label" for="adc_al">Alasan ganti</label><input class="w3-isian" id="adc_al" data-f="alasan" maxlength="200" value="' + esc(F.alasan) + '" placeholder="mis. salah ketik nominal">' : ''))
      + kotak('<b class="adcJ2">' + (F.jenis === 'DEPOSIT' ? 'Bukti TF' : 'Bukti pengeluaran') + (g ? ' (kosong = pakai bukti lama)' : ' (wajib)') + '</b><div class="adcBukti"><label class="w3-kecilT" for="adc_kam">Kamera</label><label class="w3-kecilT" for="adc_gal">Galeri / PDF</label></div>'
        + '<input type="file" id="adc_kam" accept="image/*" capture="environment" hidden><input type="file" id="adc_gal" accept="image/*,application/pdf" hidden>'
        + '<div class="adcPrev">' + (F.bukti ? (F.buktiNama ? esc(F.buktiNama) : 'Foto siap') + ' <button type="button" class="w3-kecilT" data-k="buangBukti">Ganti / buang</button>' + (/^data:image/.test(F.bukti) ? '<img alt="Bukti" src="' + F.bukti + '">' : '') : F.proses ? 'Menyiapkan foto…' : 'Belum ada bukti.') + '</div>')
      + (F.pesan ? W.pesan('salah', 'Belum bisa disimpan', esc(F.pesan)) : '');
  }
  function isiEkspor() {
    return kotak('<b class="adcJ2">Export per bulan atau rentang bebas</b><div class="adcKet">Pilih bulan (tutup buku) atau isi tanggal Dari / Sampai. Saldo awal = saldo pada tanggal Dari, lalu semua mutasi, lalu saldo akhir.</div>')
      + kotakRentang('cepatX') + kotak('<label class="adcCek"><input type="checkbox" data-x="lampir"' + (X.lampir ? ' checked' : '') + '> Lampirkan bukti di PDF (TF deposit, nota jasa, bukti kasbon + foto driver, bukti TF UJ, pengeluaran lain)</label><div class="adcKet" style="margin-top:6px">Rekening tidak ikut dicetak. Saldo minus tercetak merah. Excel berisi link bukti.</div>')
      + (X.hasil ? '<div class="' + (X.ketuk ? 'adcKetuk' : '') + '">' + W.baris({ attr: 'data-k="berkas"', nama: X.hasil.nama, ket: X.ketuk ? 'Ketuk di sini untuk menyimpan / mengirim berkas' : 'Ketuk untuk menyimpan lagi', ikon: 'dokumen', kananHtml: W.ikon('unduh') }) + '</div>' : '')
      + (X.lanjut ? W.baris({ attr: 'data-k="lanjut"', nama: 'PDF bagian berikut', ket: 'Lampiran ke-' + (X.lanjut + 1) + ' dan seterusnya (bukti terlalu banyak untuk 1 berkas)', ikon: 'kanan' }) : '');
  }
  function pasang(d, nama, tingkat, h, dari) {
    var g = d.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, L = d._lay, fn = function () { d.innerHTML = h; };
    if (!L) fn(); else W.ganti(d, fn, { arah: L.n === nama || L.t === tingkat ? 'diam' : tingkat > L.t ? 'maju' : 'mundur', dari: dari });
    g = d.querySelector('.w3-gulir'); if (g && L && L.n === nama) g.scrollTop = y;
    d._lay = { n: nama, t: tingkat }; W.paralaks(d);
  }
  function lapis() {
    if (!el) return; var o = { kembali: 'data-k="mundur" data-w3-kembali', kecil: 'Deposit Fanza · MURATARA', judul: 'Arus Dana CPS', gambar: 'dompet', ikon: 'laba' }, isi, bawah = '', tingkat = HAL === 'utama' ? 0 : HAL === 'form' ? 2 : 1, dari = KLIK; KLIK = null;
    var rc = HAL === 'rinci' && D ? (D.mutasi || [])[BUKA] : null; if (HAL === 'rinci' && !rc) HAL = 'utama';
    if (!D) { o.label = 'Saldo'; o.angkaHtml = '<b>-</b>'; isi = memuat ? W.memuat(4) : W.gagal({ judul: 'Arus Dana belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-k="ulang"' } }); }
    else if (HAL === 'utama') {
      o.label = 'Saldo deposit CPS'; o.angkaHtml = saldoHtml(D.saldo); o.ketHtml = (D.saldo < 0 ? '<b style="color:inherit">Minus, pengeluaran lebih dulu dari deposit</b> · ' : '') + 'per ' + esc(tgl(D.hariIni)) + (memuat ? ' · menyegarkan…' : '');
      isi = isiUtama(); bawah = W.bawah([{ t: 'Pengeluaran lain', jenis: 'kedua', attr: 'data-k="form:LAIN"' }, { t: 'Tambah deposit', attr: 'data-k="form:DEPOSIT"' }]);
    } else if (HAL === 'rinci') { o.judul = 'Rincian mutasi'; o.kecil = rc.kode || NAMA[rc.jenis]; o.pendek = 1; isi = isiRinci(rc); }
    else if (HAL === 'form') { o.judul = F.dariAdmin ? 'Tambah bukti transfer' : F.mode === 'admin' ? 'Ganti nominal' : F.mode === 'batal' ? 'Batalkan catatan' : F.mode === 'ganti' ? 'Ganti catatan' : 'Catat ' + (F.jenis === 'DEPOSIT' ? 'deposit' : 'pengeluaran'); o.pendek = 1; isi = isiForm(); bawah = W.bawah([{ t: sibuk ? 'Menyimpan…' : F.mode === 'batal' ? (YAKIN === 'batal' ? 'Ketuk lagi untuk membatalkan' : 'Batalkan catatan') : F.mode === 'admin' && YAKIN === 'admin' ? 'Ketuk lagi: ganti jadi ' + rp(F.nominal) : F.mode === 'admin' ? 'Ganti nominal' : 'Simpan', attr: 'data-k="simpan"', mati: sibuk || F.proses }]); }
    else if (HAL === 'ekspor') { o.judul = 'Export Arus Dana'; o.pendek = 1; isi = isiEkspor(); bawah = W.bawah([{ t: 'Excel', jenis: 'kedua', attr: 'data-k="excel"', mati: sibuk }, { t: sibuk ? X.ket || 'Menyiapkan' : 'PDF', attr: 'data-k="pdf"', mati: sibuk }]); }
    pasang(el, HAL, tingkat, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi' + (o.pendek ? '' : ' w3-naik') + '">' + isi + '</main></div>' + bawah, dari);
  }

  /* ---------- bukti ---------- */
  function tutupFoto() { if (!FOTO) return false; var f = FOTO; FOTO = null; f.remove(); return true; }
  function lihatBukti(id) {
    tutupFoto(); var f = FOTO = document.createElement('div'); f.className = 'adcFoto';
    f.innerHTML = '<div class="adcFotoBar"><button type="button" data-f="tutup">Tutup</button><span>Bukti</span></div><div class="adcFotoIsi"><div class="adcKet" style="color:#fff">Memuat bukti…</div></div>';
    f.addEventListener('click', function (ev) { var b = ev.target.closest('[data-f]'); if (b && b.getAttribute('data-f') === 'tutup') tutupFoto(); });
    document.body.appendChild(f);
    panggil('pusatArusDanaBukti', { id: id }, 60000).then(function (h) {
      if (FOTO !== f) return; var isi = f.querySelector('.adcFotoIsi');
      if (h.uri) { var im = new Image(); im.alt = 'Bukti'; im.src = h.uri; isi.innerHTML = ''; isi.appendChild(im); }
      else if (h.b64) { tutupFoto(); window.WHL_EKSPOR.simpan(h.nama || 'Bukti.pdf', h.b64, h.mime || 'application/pdf').then(function () { }, function (e) { roti(e.message); }); }
    }, function (e) { if (FOTO === f) f.querySelector('.adcFotoIsi').innerHTML = '<div class="adcKet" style="color:#fff">' + esc(e.message) + '</div>'; });
  }
  function kompres(file) {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, sk = Math.min(1, 1400 / Math.max(w, h)), q = 0.72, d = '';
        for (var i = 0; i < 10; i++) {
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(h * sk));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          d = c.toDataURL('image/jpeg', q); if (d.length <= MAKS_FOTO) break; if (q > 0.5) q -= 0.08; else sk *= 0.85;
        }
        URL.revokeObjectURL(url); if (d.length > MAKS_FOTO) gagal(new Error('foto terlalu besar')); else ok(d);
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('gambar tidak bisa dibaca')); };
      img.src = url;
    });
  }
  function pilihBerkas(inp) {
    var f = inp.files && inp.files[0]; inp.value = ''; if (!f || !F) return; var g = GEN;
    if (f.type === 'application/pdf') {
      if (f.size > MAKS_PDF) { F.pesan = 'PDF maksimal 6 MB.'; lapis(); return; }
      var r = new FileReader(); F.proses = true; lapis();
      r.onload = function () { if (g !== GEN || !F) return; F.proses = false; F.bukti = String(r.result).replace(/^data:[^;]*;/, 'data:application/pdf;'); F.buktiNama = f.name; F.pesan = ''; lapis(); };
      r.onerror = function () { if (!F) return; F.proses = false; F.pesan = 'PDF tidak bisa dibaca.'; lapis(); }; r.readAsDataURL(f); return;
    }
    F.proses = true; lapis();
    kompres(f).then(function (d) { if (g !== GEN || !F) return; F.proses = false; F.bukti = d; F.buktiNama = ''; F.pesan = ''; lapis(); }, function (e) { if (!F) return; F.proses = false; F.pesan = 'Foto gagal: ' + e.message; lapis(); });
  }

  /* ---------- simpan / ganti / batal ---------- */
  function angka(s) { return Math.round(Number(String(s || '').replace(/[^\d]/g, '')) || 0); }
  function bukaForm(jenis, x, mode) {
    F = x ? { mode: mode, id: x.id, jenis: x.jenis, tanggal: x.tanggal, nominal: x.nominal, ket: x.ket, alasan: '', bukti: '', cid: acak() }
      : { mode: 'baru', jenis: jenis, tanggal: D.hariIni, nominal: 0, ket: jenis === 'DEPOSIT' ? 'DEPOSIT DARI FANZA' : '', alasan: '', bukti: '', cid: acak() };
    YAKIN = ''; HAL = 'form'; lapis();
  }
  /* bersih-bug-23des: kiriman pertama ternyata SUDAH tercatat (kode sama), padahal isian sudah diubah sesudah waktu habis -> jangan bilang tersimpan */
  function sidik(f) { var b = f.bukti || ''; return [JSON.stringify([f.jenis, f.tanggal, f.nominal, f.ket]), b.length + b.slice(-120)]; }
  function telanjur(h, bedaBukti) {
    var f = F, g = GEN; sibuk = true;
    muat(true).then(function () {
      if (g !== GEN || F !== f) return; sibuk = false; var x = D && cariInput(h.id);
      if (!x || x.status !== 'AKTIF') { f.coba = true; f.pesan = 'Kiriman pertama sudah tercatat, tapi perubahan terakhir belum tentu masuk. Kembali, cek catatannya di daftar, lalu pakai Ganti kalau masih salah.'; return lapis(); }
      if (!bedaBukti && x.tanggal === f.tanggal && Number(x.nominal) === Number(f.nominal) && x.ket === f.ket) { roti('Sudah tercatat.'); F = null; HAL = 'utama'; return lapis(); }
      F = { mode: 'ganti', id: x.id, jenis: x.jenis, tanggal: f.tanggal, nominal: f.nominal, ket: f.ket, alasan: 'KOREKSI ISIAN', bukti: bedaBukti ? f.bukti : '', buktiNama: bedaBukti ? f.buktiNama : '', cid: acak(), coba: true,
        pesan: 'Kiriman pertama ternyata sudah tercatat: ' + rp(x.nominal) + ', ' + tgl(x.tanggal) + '. Perubahanmu BELUM masuk. Cek isian di atas lalu ketuk Simpan untuk mengganti catatan itu.' };
      BUKA = -1; YAKIN = ''; lapis();
    });
  }
  /* ganti-saldo-admin-26des: angka TAMBAHAN SALDO TF di rekapan admin, server menolak kalau admin sudah mengubahnya */
  function simpanAdmin() {
    if (sibuk) return; F.pesan = !(F.nominal > 0) ? 'Isi nominal.' : F.nominal === F.lama ? 'Nominalnya masih sama.' : F.nominal > 2000000000 ? 'Nominal terlalu besar, cek nolnya.' : '';
    if (F.pesan) { YAKIN = ''; return lapis(); }
    if (YAKIN !== 'admin') { YAKIN = 'admin'; clearTimeout(yakinT); yakinT = setTimeout(function () { if (YAKIN === 'admin') { YAKIN = ''; lapis(); } }, 5000); return lapis(); }
    YAKIN = ''; clearTimeout(yakinT); sibuk = true; lapis(); var g = GEN;
    panggil('pusatArusDanaNominal', { tgl: F.tanggal, shift: F.shift, lama: F.lama, baru: F.nominal }, 90000).then(function (h) {
      if (g !== GEN) return; sibuk = false; roti(h.pesan || 'Nominal diganti.'); F = null; BUKA = -1; HAL = 'utama'; muat(true);
    }, function (e) { if (g !== GEN) return; sibuk = false; if (F) { F.pesan = e.message; F.coba = true; } lapis(); });
  }
  function simpan() {
    if (F && F.mode === 'admin') return simpanAdmin();
    if (sibuk || !F || F.proses) return; F.ket = String(F.ket || '').toUpperCase().trim(); F.pesan = '';
    if (F.mode === 'batal') {
      if (String(F.alasan || '').trim().length < 5) { F.pesan = 'Isi alasan batal (minimal 5 huruf).'; return lapis(); }
      if (YAKIN !== 'batal') { YAKIN = 'batal'; clearTimeout(yakinT); yakinT = setTimeout(function () { YAKIN = ''; lapis(); }, 5000); return lapis(); } /* pola klik dua kali, tanpa confirm() */
    } else {
      if (!F.tanggal) F.pesan = 'Isi tanggal.'; else if (!(F.nominal > 0)) F.pesan = 'Isi nominal.'; else if (F.ket.length < 3) F.pesan = 'Isi keterangan.';
      else if (F.mode === 'baru' && !F.bukti) F.pesan = F.jenis === 'DEPOSIT' ? 'Bukti TF wajib diunggah.' : 'Bukti pengeluaran wajib diunggah.';
      else if (F.mode === 'ganti' && String(F.alasan || '').trim().length < 5) F.pesan = 'Isi alasan ganti (minimal 5 huruf).';
      if (F.pesan) return lapis();
    }
    YAKIN = ''; sibuk = true; lapis(); var g = GEN, fn, p;
    if (F.mode === 'batal') { fn = 'pusatArusDanaBatal'; p = { id: F.id, alasan: F.alasan }; }
    else { fn = F.mode === 'ganti' ? 'pusatArusDanaGanti' : 'pusatArusDanaSimpan'; p = { jenis: F.jenis, id: F.id || '', tanggal: F.tanggal, nominal: F.nominal, ket: F.ket, alasan: F.alasan || '', bukti: F.bukti || '', cid: F.cid }; }
    var sd = sidik(F), kr = F.kirim = F.kirim || []; kr.push(sd); /* bersih-bug-23des */
    panggil(fn, p, 120000).then(function (h) {
      if (g !== GEN) return; if (h.dobel && F && F.mode !== 'batal' && kr.some(function (x) { return x[0] !== sd[0] || x[1] !== sd[1]; })) return telanjur(h, kr.some(function (x) { return x[1] !== sd[1]; })); /* bersih-bug-23des */
      sibuk = false; roti(h.pesan || 'Tersimpan.'); F = null; HAL = 'utama'; muat(true);
    }, function (e) { if (g !== GEN) return; sibuk = false; if (F) { F.pesan = e.message; if (e.pasti) kr.pop(); else F.coba = true; } lapis(); }); /* bersih-bug-23des */
  }

  /* ---------- export ---------- */
  function eksporData(pdf) {
    if (!R.dari || !R.sampai || R.dari > R.sampai) { roti('Tanggal export belum benar.'); return null; }
    sibuk = true; X.ket = pdf ? 'Membuat PDF…' : 'Menyiapkan…'; lapis();
    return panggil('pusatArusDanaEkspor', { dari: R.dari, sampai: R.sampai, pdf: !!pdf, lampir: !!(pdf && X.lampir), mulai: pdf ? X.mulai || 0 : 0 }, pdf ? 280000 : 60000);
  }
  function bukaHasil() {
    var h = X && X.hasil; if (!h) return; var g = GEN;
    window.WHL_EKSPOR.simpan(h.nama, h.b64, h.mime).then(function (c) { if (g !== GEN || !X) return; var k = c === 'ketuk'; if (k !== !!X.ketuk) { X.ketuk = k; lapis(); } if (!k && c !== 'batal') roti(c === 'android' ? 'Berkas tersimpan: ' + h.nama : 'Berkas siap: ' + h.nama); }, function (e) { roti(e.message); });
  }
  function selesaiX(g, pesan) { if (g !== GEN) return; sibuk = false; if (pesan) roti(pesan); lapis(); }
  function eksporPdf(lanjut) { var g = GEN; X.mulai = lanjut ? X.lanjut : 0; var j = eksporData(true); if (!j) return; j.then(function (h) { if (g !== GEN) return; X.hasil = { nama: h.nama, b64: h.b64, mime: 'application/pdf' }; X.lanjut = h.lanjut || 0; X.ketuk = false; selesaiX(g, h.lanjut ? 'PDF bagian ini siap. Lampiran masih ada, ketuk "PDF bagian berikut".' : 'PDF siap.'); bukaHasil(); }, function (e) { selesaiX(g, e.message || 'PDF gagal dibuat.'); }); }
  /** lembar Excel (dipakai juga uji lokal) */
  function lembarExcel(h) {
    var t = function (s) { var a = String(s || '').split('-'); return a.length === 3 ? a[2] + '/' + a[1] + '/' + a[0] : s; }, Rk = h.ringkas || {}, J = h.jumlah || {};
    var m = h.baris.map(function (o) { return [o.no, o.tglCetak || t(o.tgl), o.s3 ? '00.00-06.00' : '', o.jenis, o.ket, o.kode, o.lambung, o.sumber === 'App' ? 'Input App' : o.sumber, o.arah === 'M' ? o.nominal : '', o.arah === 'K' ? o.nominal : '', o.saldo, o.status, o.link || '']; });
    m.unshift(['', t(h.dari), '', 'Saldo awal', '', '', '', '', '', '', h.saldoAwal, '', '']);
    m.unshift(['NO', 'TANGGAL', 'JAM', 'JENIS', 'KETERANGAN', 'KODE', 'LAMBUNG', 'SUMBER', 'MASUK', 'KELUAR', 'SALDO', 'STATUS', 'LINK BUKTI']);
    m.push(['', t(h.sampai), '', 'TOTAL / saldo akhir', '', '', '', '', Rk.masuk || 0, Rk.keluar || 0, h.saldoAkhir, '', '']);
    var r = [['ARUS DANA CPS ' + (h.bulanIni ? h.bulanIni.nama + (h.bulanIni.tutup === 'TUTUP' ? ' (TUTUP BUKU)' : ' (BERJALAN)') : t(h.dari) + ' s/d ' + t(h.sampai)), 'JUMLAH', 'RUPIAH'], ['Saldo awal ' + t(h.dari), '', h.saldoAwal], ['Deposit masuk', J.DEPOSIT || 0, Rk.DEPOSIT || 0]]
      .concat(KELUAR.map(function (k) { return [NAMA[k], J[k] || 0, -(Rk[k] || 0)]; })).concat([['Saldo akhir ' + t(h.sampai), '', h.saldoAkhir], ['Data ' + (h.dibaca || '') + ' · hari 06.00-06.00, jam 00.00-05.59 = hari sebelumnya', '', '']]);
    var hari = (h.hari || []).map(function (x) { return [t(x.tgl), x.awal, x.sisa]; }); hari.unshift(['TANGGAL', 'SALDO AWAL HARI', 'SALDO AKHIR HARI']);
    var bl = (h.bulan || []).map(function (b) { return [b.nama, b.tutup === 'TUTUP' ? 'TUTUP BUKU' : 'BERJALAN', b.awal, b.masuk, b.keluar, b.akhir, b.n]; }); bl.unshift(['BULAN', 'STATUS', 'SALDO AWAL', 'MASUK', 'KELUAR', 'SALDO AKHIR', 'MUTASI']);
    return [['MUTASI', m], ['RINGKASAN', r], ['PER BULAN', bl], ['SALDO HARIAN', hari]];
  }
  function eksporExcel() {
    var g = GEN, j = eksporData(false); if (!j) return;
    j.then(function (h) {
      if (g !== GEN) return; if (!h.baris.length) throw new Error('Tidak ada mutasi di rentang ini.');
      var E = window.WHL_EKSPOR; X.hasil = { nama: h.judul + '.xlsx', b64: E._xlsxB64(lembarExcel(h)), mime: E.MIME_X }; X.ketuk = false; sibuk = false; lapis(); bukaHasil();
    }).catch(function (e) { selesaiX(g, e.message || 'Excel gagal dibuat.'); });
  }

  /* ---------- aksi ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-k]'); if (!b) return; var s = b.getAttribute('data-k'), i = s.indexOf(':'), a = i < 0 ? s : s.slice(0, i), n = i < 0 ? '' : s.slice(i + 1);
    if (a === 'mundur') { if (sibuk) return roti('Tunggu, masih diproses.'); var cb = !!(F && F.coba), dx = HAL === 'ekspor'; if (cb) BUKA = -1; /* bersih-bug-23des */ if (HAL === 'form' && F && (F.mode !== 'baru' || F.dariAdmin) && BUKA >= 0) { F = null; HAL = 'rinci'; } else if (HAL !== 'utama') { F = null; HAL = 'utama'; } else tutup(); if (HAL === 'utama' && D && (cb || (dx && (R.dari !== D.dari || R.sampai !== D.sampai)))) return void muat(cb); /* bersih-bug-23des: periode diganti di Export -> angka ikut dimuat; kiriman yang belum pasti -> daftar disegarkan */ return lapis(); }
    if (a === 'ulang') return muat(true); if (a === 'segar') return muat(true);
    if (a === 'bukti') return lihatBukti(n);
    if (sibuk) return;
    if (a === 'cepat' || a === 'cepatX') { var r = rentang(n); R.dari = r[0]; R.sampai = r[1]; R.cepat = n; BATAS = 60; if (X) { X.hasil = null; X.lanjut = 0; } if (HAL === 'utama' && a === 'cepat') { var gg = el && el.querySelector('.w3-gulir'); if (gg) gg.scrollTop = 0; } if (a === 'cepat') return muat(false); return lapis(); }
    if (a === 'terap') { BATAS = 60; return muat(false); }
    if (a === 'hal') { HAL = n; if (n === 'ekspor' && !X) X = { lampir: true, hasil: null, lanjut: 0 }; return lapis(); }
    if (a === 'rinci') { BUKA = +n; HAL = 'rinci'; KLIK = b; return lapis(); }
    if (a === 'input') { var ix = (D.mutasi || []).filter(function (o) { return o.logId === n; })[0]; if (ix) { BUKA = D.mutasi.indexOf(ix); HAL = 'rinci'; KLIK = b; return lapis(); } var x0 = cariInput(n); return roti(x0 && x0.status !== 'AKTIF' ? 'Catatan ini ' + x0.status + (x0.alasan ? ': ' + x0.alasan : '') + '.' : 'Catatan di luar periode yang tampil.'); }
    if (a === 'lagi') { BATAS += 100; return lapis(); }
    if (a === 'form') { BUKA = -1; return bukaForm(n); }
    if (a === 'buktiAdmin') { var ob = (D.mutasi || [])[BUKA]; if (!ob || !ob.shift) return; F = { mode: 'baru', dariAdmin: true, jenis: 'DEPOSIT', tanggal: ob.tgl, nominal: n === 'gabung' ? jumlahSehari(ob) : ob.nominal, ket: 'DEPOSIT DARI FANZA', alasan: '', bukti: '', cid: acak() }; YAKIN = ''; HAL = 'form'; return lapis(); } /* bukti-saldo-admin-26des: jadi deposit App dengan nominal sama, baris rekapan admin hilang sendiri */
    if (a === 'gantiAdmin') { var oa = (D.mutasi || [])[BUKA]; if (!oa || !oa.shift) return; F = { mode: 'admin', tanggal: oa.tgl, shift: oa.shift, lama: oa.nominal, nominal: 0 }; YAKIN = ''; HAL = 'form'; return lapis(); } /* ganti-saldo-admin-26des */
    if (a === 'ganti' || a === 'batalForm') { var x = cariInput(n); if (x) bukaForm(x.jenis, x, a === 'ganti' ? 'ganti' : 'batal'); return; }
    if (a === 'jenis' && F) { if (F.coba && n !== F.jenis) return roti('Jenis tidak bisa diganti sesudah dikirim. Kembali, cek daftar, lalu catat lagi.'); /* bersih-bug-23des */ var lama = F.jenis; F.jenis = n; if (lama !== n && (F.ket === 'DEPOSIT DARI FANZA' || !F.ket)) F.ket = n === 'DEPOSIT' ? 'DEPOSIT DARI FANZA' : ''; return lapis(); }
    if (a === 'buangBukti' && F) { F.bukti = ''; F.buktiNama = ''; return lapis(); }
    if (a === 'simpan') return simpan();
    if (a === 'pdf') return eksporPdf(false); if (a === 'lanjut') return eksporPdf(true); if (a === 'excel') return eksporExcel(); if (a === 'berkas') return bukaHasil();
  }
  function ketik(ev) {
    var t = ev.target; if (!t.getAttribute) return;
    if (t.type === 'file') { if (ev.type === 'change') pilihBerkas(t); return; }
    var f = t.getAttribute('data-f'), r = t.getAttribute('data-r'), x = t.getAttribute('data-x');
    if (f && F) { if (f === 'nominal') { F.nominal = angka(t.value); if (F.mode === 'admin') { var jd = document.getElementById('adc_jadi'), nj = D.saldo - F.lama + F.nominal; if (jd) { jd.textContent = rp(nj); jd.className = nj < 0 ? 'adcX' : ''; } if (YAKIN === 'admin') { YAKIN = ''; var tb = el.querySelector('[data-k="simpan"]'); if (tb) tb.textContent = 'Ganti nominal'; } } if (ev.type === 'change') t.value = F.nominal ? titik(F.nominal) : ''; } else F[f] = t.value; if (f === 'ket' && ev.type === 'change') { F.ket = t.value.toUpperCase(); t.value = F.ket; } }
    if (r) { R[r] = t.value; R.cepat = ''; if (X) { X.hasil = null; X.lanjut = 0; } }
    if (x === 'lampir' && X) { X.lampir = !!t.checked; X.hasil = null; }
  }
  function tutup() { if (tutupFoto()) return true; if (!el) return false; var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bersih() { GEN++; SIAPA = ''; D = null; F = null; X = null; galat = ''; HAL = 'utama'; BUKA = -1; sibuk = memuat = false; BATAS = 60; R = { dari: '', sampai: '', cepat: 'bulan' }; }
  function buka(ctx) {
    CTX = ctx || CTX; var S = sesi(), k = akun(S); if (!boleh(S)) { roti('Fitur tidak tersedia.'); return; }
    if (k !== SIAPA) { bersih(); SIAPA = k; }
    if (!sibuk && HAL !== 'form') HAL = 'utama';
    if (!el) {
      gaya(); var d = el = document.createElement('div'); el.className = 'lapis ksnLapis adcLapis w3-layar'; document.body.appendChild(el); requestAnimationFrame(function () { d.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ketik);
    }
    if (sibuk || HAL === 'form') lapis(); else muat(false);
  }
  window.WHL_ARUSDANA = { boleh: boleh, buka: buka, tutup: tutup, lupakan: function () { tutupFoto(); /* bersih-bug-23des: foto bukti terbuka dulu membuat layarnya tidak ikut tertutup */ tutup(); bersih(); }, _lembarExcel: lembarExcel };
})();
