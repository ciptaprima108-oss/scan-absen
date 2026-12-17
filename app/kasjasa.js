/* WHL App — KAS JASA site MURATARA (app-kasjasa-12des, 12 Des 2026). Reza: "semuaa nya jadi APP".
 * Buku KAS JASA WHL (saldo deposit, nota KAS / JASA, batal) + ringkasan KAS JASA CPS (baca saja).
 * Server: INPUTDO MTB KasJasaApp.gs (pintu) + KasJasaWhl.gs (aturan). Masuk pakai tiket sesi App, tanpa password.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, SUK = null, KLIK = null, AT = 0, CTX = null, el = null, fotoEl = null, TOKEN = '', SIAPA = '', D = null, galat = '', memuat = false, HAL = 'utama', BUKU = 'WHL', BUKA = '', ALASAN = '', sibuk = false, GEN = 0, F = {}, X = null, AL = { alasan: '', _n: {} }, ALS = ['SALAH NOMINAL', 'SALAH TANGGAL', 'SALAH LAMBUNG', 'NOTA DOBEL', 'TIDAK JADI BELI'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function titik(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + 'Rp ' + titik(Math.abs(n)); }
  function angka(v) { return Number(String(v == null ? '' : v).replace(/\D/g, '')) || 0; }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/); if (!m) return t || '-'; return (m[3] ? (+m[3]) + ' ' : '') + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+m[2] - 1] + ' ' + m[1]; }
  function acak(n) { var a = new Uint8Array(n); window.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(S) { return S && S.user ? String(S.user.nrp || S.user.id || '').toUpperCase() : ''; }
  function formBaru(k) { F[k] = { tanggal: (D && D.hariIni) || '', jenis: 'KAS', pembayaran: k === 'deposit' ? 'TRANSFER' : 'CASH', nominal: 0, uraian: '', lambung: '', toko: '', pj: '', foto: '', fotoKerja: '', _n: {} }; return F[k]; }
  /* dropdown + "Tambah baru": f._n[k] = nama baru sedang diketik */
  function kunci(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function wadah(k) { return k === 'alasan' ? AL : F[HAL]; }
  function daftar(k) {
    var P = (D && D.pilihan) || {}; if (k === 'alasan') return ALS; if (k === 'uraian') return P[HAL === 'deposit' ? 'DEPOSIT' : F[HAL].jenis] || [];
    return k === 'lambung' ? (P.unit || []).map(function (u) { return u.lambung; }) : P[k] || [];
  }
  function pilih(k, lab, kosong, at) {
    var f = wadah(k), b = !!f._n[k], v = f[k], L = daftar(k), U = {}; if (k === 'lambung') ((D.pilihan || {}).unit || []).forEach(function (u) { U[u.lambung] = u.ket; });
    if (v && !b && L.indexOf(v) < 0) L = L.concat([v]);
    return '<div>' + (lab ? '<label class="w3-label" for="kja_p_' + k + '">' + lab + '</label>' : '') + '<select class="w3-isian" id="kja_p_' + k + '" data-p="' + k + '" aria-label="' + (lab || kosong) + '"><option value="">' + kosong + '</option>' + L.map(function (x) { return '<option value="' + esc(x) + '"' + (!b && x === v ? ' selected' : '') + '>' + esc(x + (U[x] ? ' · ' + U[x] : '')) + '</option>'; }).join('') + '<option value="+"' + (b ? ' selected' : '') + '>+ Tambah baru…</option></select>'
      + (b ? '<input class="w3-isian kjaKap kjaBr" id="kja_' + k + '" data-f="' + k + '" autocomplete="off" aria-label="' + (lab || kosong) + ' baru" value="' + esc(v) + '" ' + at + '>' : '') + '</div>';
  }
  /* nama baru yang ternyata sudah ada (beda spasi / titik / huruf besar) -> pakai yang di daftar, supaya tidak dobel */
  function samakan(f) { Object.keys(f._n).forEach(function (k) { if (!f._n[k]) return; var q = kunci(f[k]), a = daftar(k).filter(function (x) { return kunci(x) === q; })[0]; if (a) { f[k] = a; f._n[k] = false; } }); }

  /* ---------- server ---------- */
  function masuk() {
    var t = acak(24), S = sesi(); if (!S || !S.tokenPusat) return Promise.reject(new Error('Sesi habis. Silakan masuk lagi.'));
    return API.Pusat.menuTiket(S, 'kasjasa', t).then(function (h) {
      if (h && h.login === false) { tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); throw new Error('Sesi habis. Silakan masuk lagi.'); }
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'Kas Jasa belum bisa dibuka.');
      return API.Pusat.kasJasa('kasJasaMasuk', { tiket: t });
    }).then(function (h) { if (!h || !h.ok) throw new Error((h && h.error) || 'Server sedang sibuk. Coba lagi sebentar.'); TOKEN = h.token; });
  }
  /* LOGIN = ditolak sebelum ada yang ditulis, jadi aman masuk ulang lalu mengirim lagi */
  function panggil(fn, p, ms, ulang) {
    var g = GEN, kirim = function () { if (g !== GEN) throw new Error('Akun berganti.'); var x = { token: TOKEN }; Object.keys(p || {}).forEach(function (k) { x[k] = p[k]; }); return API.Pusat.kasJasa(fn, x, ms); };
    return (TOKEN ? Promise.resolve() : masuk()).then(kirim).then(function (h) {
      if (h && h.error === 'LOGIN' && !ulang) { TOKEN = ''; return panggil(fn, p, ms, true); }
      if (!h || h.error) { var e = new Error((h && (h.pesan || h.error)) || 'Server belum menjawab.'); e.tolak = !!h; throw e; }
      return h;
    });
  }
  function muat() {
    var g = GEN; memuat = true; galat = ''; lapis();
    return panggil('kasJasaAwal').then(function (h) { if (g !== GEN) return; memuat = false; D = h; lapis(); }, function (e) { if (g !== GEN) return; memuat = false; galat = e.message || 'Gagal memuat.'; if (D) roti(galat); lapis(); });
  }

  /* ---------- tampilan ---------- */
  function gaya() {
    if (document.getElementById('kjaGaya')) return; var st = document.createElement('style'); st.id = 'kjaGaya';
    st.textContent = '.kjaDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px}.kjaLapis select.w3-isian{text-overflow:ellipsis}.kjaLapis .kjaBr{margin-top:8px;border-color:var(--w3-tt)}.kjaKap{text-transform:uppercase}.kjaKap::placeholder{text-transform:none}.kjaLapis input[type=date].w3-isian{-webkit-appearance:none;appearance:none;line-height:1.5;text-align:left;padding:12px 10px}'
      + '.kjaM,.kjaK{font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:16px}.kjaM{color:#0b7038}.kjaK{color:#b01c1c}html[data-tema="gelap"] .kjaM{color:#7fe3a8}html[data-tema="gelap"] .kjaK{color:#ff9d92}.kjaBt .kjaM,.kjaBt .kjaK{text-decoration:line-through;opacity:.65}.w3-baris.kjaBt .tx{opacity:.7}.w3-nominal .kjaM,.w3-nominal .kjaK{display:block;font-size:36px;letter-spacing:-1.2px;line-height:1.25}'
      + '.kjaJ{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 4px 10px;font-size:16px;font-weight:800}.kjaJ2{display:block;font-size:17px;margin-bottom:4px}.kjaKet{font-size:13px;line-height:1.45;color:var(--w3-rd);font-weight:600}.kjaLapis .kjaNom{font-size:24px;font-weight:800}.kjaHps{display:flex;gap:10px;margin-top:10px}.kjaHps>*{flex:1}.kjaSuk{position:relative;max-width:330px;text-align:center;font-size:14px;line-height:1.45;margin-top:14px!important}'
      + '.kjaFt{position:relative;display:flex;align-items:center;gap:14px;border:2px dashed var(--w3-tp);border-radius:20px;padding:14px;margin-top:14px;font-weight:800;font-size:15px;cursor:pointer;background:var(--w3-kr)}.kjaFt input{position:absolute;opacity:0;width:1px;height:1px}.kjaFt i{width:52px;height:52px;flex:none;border-radius:17px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 4px 0 var(--w3-u3)}.kjaFt small{display:block;font-weight:600;font-size:13px;color:var(--w3-rd)}'
      + '.kjaAda{border:2px solid #1c9c58;border-radius:20px;padding:10px;margin-top:14px}.kjaAda img{display:block;width:100%;max-height:240px;object-fit:contain;border-radius:14px;background:var(--w3-bg)}.kjaAda b{display:block;margin:0 4px 8px;font-size:14px}.kjaGanti{position:relative;display:grid;place-items:center;cursor:pointer;box-sizing:border-box}.kjaGanti input{position:absolute;opacity:0;width:1px;height:1px}'
      + '.kjaFoto{display:flex;flex-direction:column}.kjaFoto .gb{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:8px;background:#000}.kjaFoto .gb>img{max-width:100%;max-height:100%;object-fit:contain}';
    document.head.appendChild(st);
  }
  function pil(aksi, nilai, teks, on, ket) { return { t: teks, k: ket, on: on, attr: 'data-k="' + aksi + ':' + nilai + '"' }; }
  function kotak(h) { return '<div class="w3-kotak" data-w3u>' + h + '</div>'; }
  function bisaBatal(o) { return o.status !== 'BATAL' && (D.bolehDeposit || (o.jenis !== 'DEPOSIT' && o.oleh === D.pengguna)); }
  function uang(o) { var plus = o.masuk > 0; return '<span class="' + (plus ? 'kjaM' : 'kjaK') + '">' + (plus ? '+ ' : '- ') + rp(plus ? o.masuk : o.keluar) + '</span>'; }
  function baris(o) {
    var h = W.baris({ attr: 'data-k="rinci:' + esc(o.id) + '"', nama: o.uraian || '-', ket: tgl(o.tanggal) + ' · ' + (o.kode || o.jenis) + (o.lambung ? ' · ' + o.lambung : '') + (o.status === 'BATAL' ? ' · BATAL' : ''), ikon: o.jenis === 'DEPOSIT' ? 'centang' : o.jenis === 'JASA' ? 'truk' : 'kotak', kananHtml: uang(o) });
    return o.status === 'BATAL' ? h.replace('class="w3-baris"', 'class="w3-baris kjaBt"') : h;
  }
  function cari(id) { return ((D && D.riwayat) || []).filter(function (o) { return o.id === id; })[0]; }
  function isiUtama() {
    var h = W.tab([pil('buku', 'WHL', 'Kas Jasa WHL'), pil('buku', 'CPS', 'Kas Jasa CPS')], BUKU === 'CPS' ? 1 : 0) + '<div class="w3-kubus"><div>';
    if (BUKU === 'CPS') h += kotak('<b class="kjaJ2">Ringkasan per bulan</b><div class="kjaKet">Baca saja. Nota CPS dicatat di Administrasi WHL, menu Nota Kas / Nota Jasa. Lampiran dan export CPS juga di sana, sama seperti SERVO.</div>')
      + (D.cps.length ? D.cps.map(function (o) { return W.baris({ nama: tgl(o.bulan), ket: 'Kas ' + rp(o.kas) + ' · Jasa ' + rp(o.jasa), ikon: 'grafik', kananHtml: '<b>' + rp(o.kas + o.jasa) + '</b>' }); }).join('') : W.kosong({ gambar: 'dompet', ikon: 'dokumen', judul: 'Belum ada nota CPS' }));
    else h += '<div class="kjaJ"><span>Riwayat</span><button type="button" class="w3-kecilT" data-k="hal:ekspor">Export</button></div>' + (D.riwayat.length ? D.riwayat.map(baris).join('') : W.kosong({ gambar: 'dompet', ikon: 'dokumen', judul: 'Belum ada catatan', ket: 'Nota dan deposit yang dicatat tampil di sini.' }));
    return h + '</div></div>';
  }
  function isiRinci(o) {
    var bt = o.status === 'BATAL';
    return '<div class="w3-kotak w3-nominal' + (bt ? ' kjaBt' : '') + '" data-w3u><small>' + (o.masuk > 0 ? 'Masuk' : 'Keluar') + ' · ' + esc(o.jenis) + '</small>' + uang(o) + '<p>' + esc(o.uraian || '-') + '</p></div>'
      + (bt ? W.pesan('salah', 'Sudah dibatalkan', esc(o.batal || '') + (o.alasan ? '<br>Alasan: ' + esc(o.alasan) : '')) : '')
      + kotak(W.struk([['Tanggal', tgl(o.tanggal)], ['Kode', o.kode], ['No. Lambung', o.lambung], ['Pembayaran', o.bayar], ['Toko / bengkel', o.toko], ['PJ / penerima', o.pj], ['Dicatat', o.oleh + ' · ' + o.waktu]].filter(function (x) { return x[1]; }).map(function (x) { return [x[0], esc(x[1])]; }), bt ? null : ['Saldo sesudah', rp(o.saldo)]).split('class="rinc"').join('class="rinc tetap"'))
      + (o.foto ? W.baris({ attr: 'data-k="foto:' + esc(o.id) + '"', nama: o.jenis === 'DEPOSIT' ? 'Bukti transfer' : 'Foto nota', ket: 'Ketuk untuk melihat', ikon: 'dokumen', kananHtml: W.ikon('kanan') }) : '')
      + (o.fotoKerja ? W.baris({ attr: 'data-k="kerja:' + esc(o.id) + '"', nama: 'Foto pekerjaan', ket: 'Ketuk untuk melihat', ikon: 'truk', kananHtml: W.ikon('kanan') }) : '')
      + (ALASAN === o.id ? kotak('<b class="kjaJ2">Batalkan catatan ini?</b><div class="kjaKet">Saldo dihitung ulang. Catatannya tetap terlihat dengan tanda BATAL.</div>' + pilih('alasan', 'Alasan batal', 'Pilih alasan batal', 'maxlength="150" placeholder="Tulis alasannya"')) : '');
  }
  /* ---------- export buku WHL: PDF bentuk sama dengan export nota SERVO + Excel ---------- */
  function geserBulan(t, n) { var a = t.split('-'), d = new Date(Date.UTC(+a[0], +a[1] - 1 + n, 1)); return d.toISOString().slice(0, 10); }
  function akhirBulan(t) { var a = t.split('-'); return new Date(Date.UTC(+a[0], +a[1], 0)).toISOString().slice(0, 10); }
  function isiEkspor() {
    if (!X) X = { dari: geserBulan(D.hariIni, 0), sampai: D.hariIni, jenis: '', hasil: [], ket: '' };
    return kotak(W.chip([pil('rentang', 'hari', 'Hari ini'), pil('rentang', 'bulan', 'Bulan ini'), pil('rentang', 'lalu', 'Bulan lalu')])
      + '<div class="kjaDua"><div><label class="w3-label" for="kja_dari">Dari</label><input class="w3-isian" type="date" id="kja_dari" data-x="dari" value="' + esc(X.dari) + '"></div><div><label class="w3-label" for="kja_sampai">Sampai</label><input class="w3-isian" type="date" id="kja_sampai" data-x="sampai" value="' + esc(X.sampai) + '"></div></div>'
      + '<div class="w3-label">Isi</div>' + W.pilihan([['', 'Semua'], ['KAS', 'Kas'], ['JASA', 'Jasa'], ['DEPOSIT', 'Deposit']].map(function (a) { return pil('isiX', a[0], a[1], X.jenis === a[0]); }), 2)
      + '<div class="kjaKet">Pengeluaran: foto nota dan foto pekerjaan. Deposit: bukti transfer.</div>')
      + (X.hasil.length ? '<div class="kjaJ"><span>Hasil PDF</span></div>' + (X.catatan ? W.pesan('awas', X.catatan) : '') + X.hasil.map(function (h, i) { return W.baris({ attr: 'data-k="berkas:' + i + '"', nama: h.nama, ket: 'Ketuk untuk membuka', ikon: 'dokumen', kananHtml: W.ikon('unduh') }); }).join('') : '');
  }
  function ambilData() {
    if (!X.dari || !X.sampai || X.dari > X.sampai) { roti('Tanggal export belum benar.'); return null; }
    sibuk = true; X.hasil = []; X.catatan = ''; X.ket = 'Menyiapkan…'; lapis();
    return panggil('kasJasaEksporData', { dari: X.dari, sampai: X.sampai, jenis: X.jenis }, 60000).then(function (h) { if (!h.baris.length) throw new Error('Tidak ada catatan di rentang ini.'); return h; });
  }
  function selesaiX(g, pesan) { if (g !== GEN) return; sibuk = false; if (pesan) roti(pesan); lapis(); }
  function bukaHasil(i) { var h = X && X.hasil[i]; if (h) window.WHL_EKSPOR.buka(h.nama, h.b64, 'application/pdf', roti); }
  function eksporPdf() {
    var g = GEN, j = ambilData(), gagalFoto = 0, per = 10, data; if (!j) return;
    function lanjut(mulai) {
      if (g !== GEN || mulai >= data.baris.length) return null;
      X.ket = 'PDF ' + (mulai + 1) + ' dari ' + data.baris.length + '…'; lapis();
      return panggil('kasJasaEksporPdf', { dari: X.dari, sampai: X.sampai, jenis: X.jenis, ids: data.baris.slice(mulai, mulai + per).map(function (o) { return o.id; }), mulai: mulai, total: data.baris.length, bagian: X.hasil.length + 1 }, 150000)
        .then(function (h) { if (!(h.jumlah > 0)) throw new Error('PDF belum bisa dibuat.'); if (g !== GEN) return null; X.hasil.push(h); gagalFoto += h.fotoGagal || 0; return lanjut(mulai + h.jumlah); }, function (e) { if (per > 2) { per = Math.floor(per / 2); return lanjut(mulai); } e.sisa = mulai; throw e; });
    }
    j.then(function (h) { data = h; return lanjut(0); }).then(function () {
      if (g !== GEN) return; X.catatan = gagalFoto ? gagalFoto + ' foto tidak bisa dimuat, tautannya ada di PDF.' : ''; selesaiX(g, 'PDF siap.'); if (X.hasil.length === 1) bukaHasil(0);
    }).catch(function (e) { if (g !== GEN) return; if (X.hasil.length) X.catatan = 'Belum lengkap, berhenti di catatan ke-' + ((e.sisa || 0) + 1) + '. Ulangi export.'; selesaiX(g, e.message || 'PDF gagal dibuat.'); });
  }
  function eksporExcel() {
    var g = GEN, j = ambilData(); if (!j) return;
    j.then(function (h) {
      if (g !== GEN) return; var R = h.rekap, t = function (s) { var a = String(s).split('-'); return a.length === 3 ? a[2] + '/' + a[1] + '/' + a[0] : s; }, l = function (u, n) { return /^https:/.test(u || '') ? { url: u, teks: n } : ''; }, masuk = 0, keluar = 0;
      var rows = h.baris.map(function (o, i) { var b = o.status === 'BATAL'; if (!b) { masuk += o.masuk; keluar += o.keluar; } return [i + 1, t(o.tanggal), o.jenis, o.kode, o.lambung, o.uraian, b ? '' : o.masuk || '', b ? '' : o.keluar || '', o.bayar, o.toko, o.pj, b ? 'BATAL: ' + o.alasan : 'AKTIF', o.oleh, l(o.foto, o.jenis === 'DEPOSIT' ? 'Bukti transfer' : 'Foto nota'), l(o.fotoKerja, 'Foto pekerjaan')]; });
      rows.unshift(['NO', 'TANGGAL', 'JENIS', 'KODE NOTA', 'LAMBUNG', 'URAIAN', 'MASUK', 'KELUAR', 'PEMBAYARAN', 'TOKO / BENGKEL', 'PJ / PENERIMA', 'STATUS', 'DIINPUT', 'FOTO NOTA / BUKTI DEPOSIT', 'FOTO PEKERJAAN']); rows.push(['', '', '', '', '', 'TOTAL (tanpa BATAL)', masuk, keluar]);
      sibuk = false; lapis(); window.WHL_EKSPOR.excel('Kas Jasa WHL ' + X.dari + ' sd ' + X.sampai, [['KAS JASA WHL', rows], ['REKAP', [['REKAP ' + t(X.dari) + ' s/d ' + t(X.sampai), 'RUPIAH'], ['Saldo awal', R.awal], ['Deposit', R.deposit], ['Kas', R.kas], ['Jasa', R.jasa], ['Saldo akhir', R.akhir]]]], roti);
    }).catch(function (e) { selesaiX(g, e.message || 'Excel gagal dibuat.'); });
  }
  function isian(k, lab, at, kls) { return '<div><label class="w3-label" for="kja_' + k + '">' + lab + '</label><input class="w3-isian ' + (kls || '') + '" id="kja_' + k + '" data-f="' + k + '" ' + at + '></div>'; }
  function slot(f, k, n) {
    var N = n.charAt(0).toUpperCase() + n.slice(1), inp = '<input type="file" accept="image/*" data-foto="' + k + '" aria-label="' + N + '">';
    return f[k] ? '<div class="kjaAda"><b>' + N + '</b><img alt="' + n + '" src="' + f[k] + '"><div class="kjaHps"><label class="w3-kecilT kjaGanti">Ganti' + inp + '</label><button type="button" class="w3-kecilT" data-k="hapusFoto:' + k + '" style="text-align:center">Hapus</button></div></div>'
      : '<label class="kjaFt"><i>' + W.ikon('foto') + '</i><span>' + N + '<small>Opsional, bisa diganti atau dihapus</small></span>' + inp + '</label>';
  }
  function isiForm(k) {
    var f = F[k] || formBaru(k), dep = k === 'deposit', v = function (n) { return ' value="' + esc(f[n]) + '"'; }, kap = function (n, lab, m, ph, kosong) { return pilih(n, lab, kosong, 'maxlength="' + m + '" placeholder="' + ph + '"'); };
    return (dep ? '' : W.pilihan([pil('jenis', 'KAS', 'Kas (umum)', f.jenis === 'KAS', 'Operasional, berobat, ATK'), pil('jenis', 'JASA', 'Jasa (unit)', f.jenis === 'JASA', 'Wajib No. Lambung')], 2)) /* Reza 12 Des: Kas tanpa lambung, Jasa pakai lambung */
      + kotak(isian('nominal', dep ? 'Nominal' : 'Total', 'inputmode="numeric" autocomplete="off" placeholder="Rp 0" value="' + (f.nominal ? titik(f.nominal) : '') + '"', 'kjaNom') + isian('tanggal', 'Tanggal', 'type="date"' + v('tanggal'))
      + kap('uraian', dep ? 'Keterangan (opsional)' : f.jenis === 'KAS' ? 'Keperluan' : 'Nama barang / jasa', 150, dep ? 'Keterangan baru' : f.jenis === 'KAS' ? 'Keperluan baru' : 'mis. Baut roda', dep ? 'Tanpa keterangan' : f.jenis === 'KAS' ? 'Pilih keperluan' : 'Pilih barang / jasa')
      + (dep ? '' : (f.jenis === 'KAS' ? kap('toko', 'Toko / tempat', 80, 'Nama toko baru', 'Pilih toko') : '<div class="kjaDua">' + pilih('lambung', 'No. Lambung', 'Pilih unit', 'inputmode="numeric" maxlength="4" placeholder="mis. 0747"') + kap('toko', 'Toko / bengkel', 80, 'Nama toko baru', 'Pilih toko') + '</div>') + kap('pj', 'PJ / penerima', 60, 'Nama orang baru', 'Pilih orang'))
      + '<div class="w3-label">Pembayaran</div>' + W.pilihan([pil('bayar', 'CASH', 'Cash', f.pembayaran === 'CASH'), pil('bayar', 'TRANSFER', 'Transfer', f.pembayaran === 'TRANSFER')], 2))
      + kotak('<b class="kjaJ2">Bukti</b>' + slot(f, 'foto', dep ? 'bukti transfer' : 'foto nota') + (dep ? '' : slot(f, 'fotoKerja', 'foto pekerjaan')));
  }
  /** gambar ulang layar. nama sama = tempat gulir tetap; tingkat naik = gerak maju, turun = mundur; arahTab +1/-1 = putar isi tab */
  function pasang(d, nama, tingkat, h, dari, arahTab) {
    var g = d.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, L = d._lay, fn = function () { d.innerHTML = h; };
    if (!L) fn(); else if (arahTab) W.pindahTab(d, fn, arahTab); else W.ganti(d, fn, { arah: L.n === nama || L.t === tingkat ? 'diam' : tingkat > L.t ? 'maju' : 'mundur', dari: dari });
    g = d.querySelector('.w3-gulir'); if (g && L && L.n === nama) g.scrollTop = y; else if (g && L && L.t === 9) g.scrollTop = 0;
    d._lay = { n: nama, t: tingkat }; W.paralaks(d);
  }
  function lapis() {
    if (!el) return; var o = { kembali: 'data-k="mundur" data-w3-kembali', kecil: (D && D.pengguna) || 'SITE MURATARA' }, isi, bawah = '', nama = HAL, tingkat = HAL === 'utama' ? 0 : HAL === 'sukses' ? 9 : 1, dari = KLIK, at = AT; KLIK = null; AT = 0;
    if (HAL === 'sukses') { if (el._lay && el._lay.n === 'sukses') return; pasang(el, nama, 9, W.sukses(SUK)); W.rayakan(el); return; }
    var rc = HAL === 'rinci' && D ? cari(BUKA) : null; if (HAL === 'rinci' && !rc) { HAL = nama = 'utama'; tingkat = 0; }
    if (!D) { o.judul = 'Kas Jasa'; o.gambar = 'dompet'; o.ikon = 'laba'; o.label = 'Saldo deposit WHL'; o.angkaHtml = '<b>-</b>'; isi = memuat ? W.memuat(4) : W.gagal({ judul: 'Kas Jasa belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-k="ulang"' } }); if (!memuat) bawah = W.bawah([{ t: 'Buka versi web', jenis: 'kedua', attr: 'data-k="web"' }]); }
    else if (HAL === 'utama') {
      o.judul = 'Kas Jasa'; o.gambar = 'dompet'; o.ikon = 'laba'; isi = isiUtama();
      if (BUKU === 'CPS') {
        var C = D.cps.slice().sort(function (a, b) { return a.bulan < b.bulan ? -1 : 1; }).slice(-8), t = C[C.length - 1];
        o.label = t ? 'Kas Jasa CPS, ' + tgl(t.bulan) : 'Kas Jasa CPS'; o.angkaHtml = t ? W.rupiah(t.kas + t.jasa) : '<b>-</b>';
        if (C.length > 1) { o.batang = C.map(function (x, i) { return { n: x.kas + x.jasa, l: tgl(x.bulan).slice(0, 3), kini: i === C.length - 1 }; }); o.batangJudul = 'Kas dan jasa CPS per bulan'; }
      } else { o.label = 'Saldo deposit WHL'; o.angkaHtml = W.rupiah(D.saldo); o.ketHtml = D.saldo < 0 ? 'Saldo minus, deposit perlu ditambah' : 'Sesudah semua nota yang aktif'; bawah = W.bawah([].concat(D.bolehDeposit ? [{ t: 'Tambah deposit', jenis: 'kedua', attr: 'data-k="hal:deposit"' }] : [], [{ t: 'Catat nota', attr: 'data-k="hal:nota"' }])); }
    } else if (HAL === 'rinci') {
      o.judul = 'Rincian catatan'; o.kecil = rc.kode || rc.jenis; o.pendek = 1; isi = isiRinci(rc);
      bawah = ALASAN === rc.id ? W.bawah([{ t: 'Tidak jadi', jenis: 'kedua', attr: 'data-k="urung"' }, { t: 'Ya, batalkan', jenis: 'bahaya', attr: 'data-k="batal:' + esc(rc.id) + '"' }]) : bisaBatal(rc) ? W.bawah([{ t: 'Batalkan catatan', jenis: 'kedua', attr: 'data-k="alasan:' + esc(rc.id) + '"' }]) : '';
    } else if (HAL === 'ekspor') {
      o.judul = 'Export Kas Jasa WHL'; o.pendek = 1; isi = isiEkspor(); bawah = W.bawah([{ t: 'Excel', jenis: 'kedua', attr: 'data-k="excel"', mati: sibuk }, { t: sibuk ? X.ket || 'Menyiapkan' : 'PDF + lampiran', attr: 'data-k="pdf"', mati: sibuk }]);
    } else {
      var dep = HAL === 'deposit'; o.judul = dep ? 'Tambah deposit' : 'Catat nota'; o.label = 'Saldo sekarang'; o.angkaHtml = W.rupiah(D.saldo); o.gambar = 'dompet'; o.ikon = 'laba'; isi = isiForm(HAL);
      bawah = W.bawah([{ t: sibuk ? 'Menyimpan' : dep ? 'Simpan deposit' : 'Simpan nota', attr: 'data-k="simpan"', mati: sibuk }]);
    }
    pasang(el, nama + (nama === 'utama' ? BUKU : ''), tingkat, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi' + (o.pendek ? '' : ' w3-naik') + '">' + isi + '</main></div>' + bawah, dari, at);
  }

  /* ---------- aksi ---------- */
  function kompres(file) {
    return new Promise(function (ok, gagal) {
      var u = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), q = 0.8, d = '';
          for (var i = 0; i < 6; i++) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s)); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', q); if (d.length <= 1300000) break; if (q > 0.55) q -= 0.1; else s *= 0.85; }
          URL.revokeObjectURL(u); ok(d);
        } catch (e) { URL.revokeObjectURL(u); gagal(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(u); gagal(new Error('Foto tidak bisa dibaca.')); }; img.src = u;
    });
  }
  function simpan() {
    var k = HAL, f = F[k], dep = k === 'deposit', g = GEN; if (sibuk || !f) return; samakan(f); var lb = String(f.lambung || '').replace(/^WHL\s*/i, '').trim();
    if (!f.tanggal) return roti('Tanggal belum diisi.'); if (f.nominal <= 0) return roti((dep ? 'Nominal' : 'Total') + ' belum diisi.');
    if (!dep && !f.uraian.trim()) return roti((f.jenis === 'KAS' ? 'Keperluan' : 'Nama barang / jasa') + ' belum diisi.');
    if (!dep && f.jenis === 'JASA' && !/^\d{3,4}$/.test(lb)) return roti('No. Lambung wajib diisi untuk Jasa.');
    var p = { tanggal: f.tanggal, nominal: f.nominal, uraian: f.uraian, pembayaran: f.pembayaran }; if (dep) p.bukti = f.foto; else { p.jenis = f.jenis; p.lambung = f.jenis === 'JASA' ? lb : ''; p.toko = f.toko; p.pj = f.pj; p.foto = f.foto; p.fotoKerja = f.fotoKerja; }
    /* isi yang sama dikirim ulang = nomor kirim sama -> server tidak mencatat 2x */
    var cap = JSON.stringify(p); if (f._cap !== cap) { f._cap = cap; f._kirim = acak(16); } p.kirim = f._kirim;
    sibuk = true; lapis();
    panggil(dep ? 'kasJasaDeposit' : 'kasJasaKeluar', p, 90000).then(function (h) { if (g !== GEN) return; sibuk = false; delete F[k]; HAL = 'sukses';
      SUK = { judul: dep ? 'Deposit tersimpan' : 'Nota tersimpan', nama: p.uraian || (dep ? 'Deposit WHL' : '-'), ket: dep ? 'DEPOSIT' : p.jenis + (p.lambung ? ' · ' + p.lambung : ''), angkaHtml: W.rupiah(p.nominal), rinci: [['Tanggal', tgl(p.tanggal)], ['Pembayaran', esc(p.pembayaran)]].concat(p.toko ? [['Toko', esc(p.toko)]] : []), tombolHtml: h.pesan ? '<p class="kjaSuk">' + esc(h.pesan) + '</p>' : '', bawah: [{ t: 'Catat lagi', jenis: 'kedua', attr: 'data-k="hal:' + k + '"' }, { t: 'Selesai', attr: 'data-k="mundur" data-w3-kembali' }] };
      muat(); },
      function (e) { if (g !== GEN) return; sibuk = false; roti(e.tolak ? e.message : 'Sinyal putus, belum pasti tersimpan. Tekan Simpan lagi tanpa mengubah isian; tidak akan tercatat dobel.'); lapis(); });
  }
  function batal(id) {
    var a = AL.alasan.trim(), g = GEN; if (sibuk) return; if (a.length < 4) return roti('Pilih alasan batal dulu.');
    sibuk = true; roti('Membatalkan…');
    panggil('kasJasaBatal', { id: id, alasan: a }, 60000).then(function (h) { if (g !== GEN) return; sibuk = false; ALASAN = ''; roti(h.pesan || 'Dibatalkan.'); muat(); }, function (e) { if (g !== GEN) return; sibuk = false; roti(e.message || 'Gagal membatalkan.'); if (!e.tolak) { ALASAN = ''; muat(); } });
  }
  function tutupFoto() { if (!fotoEl) return false; fotoEl.remove(); fotoEl = null; return true; }
  function foto(id, jenis) {
    var g = GEN; roti('Membuka foto…');
    panggil('kasJasaFoto', { id: id, jenis: jenis || '' }, 60000).then(function (h) {
      if (g !== GEN || !el) return; tutupFoto(); fotoEl = document.createElement('div'); fotoEl.className = 'lapis tampil ksnLapis kjaFoto w3-layar';
      fotoEl.innerHTML = W.kepala({ judul: 'Foto bukti', kecil: 'Kas Jasa', kembali: 'data-w3-kembali', pendek: 1 }) + '<div class="gb"><img alt="Foto bukti"></div>';
      document.body.appendChild(fotoEl); fotoEl.querySelector('.gb img').src = h.src; if (window.WHL_ZOOM) window.WHL_ZOOM.pasang(fotoEl.querySelector('.gb'), h.src); fotoEl.querySelector('.kb').addEventListener('click', tutupFoto);
    }, function (e) { if (g === GEN) roti(e.message || 'Foto belum bisa dibuka.'); });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-k]'); if (!b) return; var s = b.getAttribute('data-k'), i = s.indexOf(':'), a = i < 0 ? s : s.slice(0, i), n = i < 0 ? '' : s.slice(i + 1);
    if (a === 'mundur') { if (sibuk) return roti(HAL === 'ekspor' ? 'Tunggu, export masih disiapkan.' : 'Tunggu, masih menyimpan.'); if (HAL !== 'utama') { HAL = 'utama'; ALASAN = ''; lapis(); } else tutup(); return; }
    if (a === 'ulang') return muat(); if (a === 'web') { if (CTX.lengkap) CTX.lengkap((window.WHL_KONFIG || {}).INPUTDO + '?mode=kasjasa'); return; }
    if (a === 'simpan') return simpan(); if (a === 'batal') return batal(n); if (a === 'foto') return foto(n); if (a === 'kerja') return foto(n, 'kerja'); if (a === 'hapusFoto' && !sibuk) { F[HAL][n] = ''; return lapis(); }
    if (sibuk) return;
    if (a === 'pdf') return eksporPdf(); if (a === 'excel') return eksporExcel(); if (a === 'berkas') return bukaHasil(+n);
    if (a === 'rentang') { var hi = D.hariIni, aw = geserBulan(hi, n === 'lalu' ? -1 : 0); X.dari = n === 'hari' ? hi : aw; X.sampai = n === 'lalu' ? akhirBulan(aw) : hi; X.hasil = []; } else if (a === 'isiX') { X.jenis = n; X.hasil = []; }
    else if (a === 'buku') { if (BUKU === n) return; AT = n === 'CPS' ? 1 : -1; BUKU = n; } else if (a === 'hal') HAL = n; else if (a === 'rinci') { BUKA = n; HAL = 'rinci'; KLIK = b; ALASAN = ''; } else if (a === 'alasan') { ALASAN = n; AL = { alasan: '', _n: {} }; } else if (a === 'urung') ALASAN = '';
    else if (a === 'jenis') { if (F[HAL].jenis !== n && !F[HAL]._n.uraian) F[HAL].uraian = ''; F[HAL].jenis = n; } else if (a === 'bayar') F[HAL].pembayaran = n;
    lapis();
  }
  function ketik(ev) { var k = ev.target.getAttribute && ev.target.getAttribute('data-f'); if (k && wadah(k)) wadah(k)[k] = k === 'nominal' ? angka(ev.target.value) : ev.target.value; var x = ev.target.getAttribute && ev.target.getAttribute('data-x'); if (x && X) X[x] = ev.target.value; }
  function ubah(ev) {
    ketik(ev); var q = ev.target.getAttribute('data-p'), w = q && wadah(q);
    if (w) { w._n[q] = ev.target.value === '+'; w[q] = w._n[q] ? '' : ev.target.value; lapis(); var t = document.getElementById((w._n[q] ? 'kja_' : 'kja_p_') + q); if (t) t.focus(); return; }
    if (!ev.target.hasAttribute('data-foto')) return; var f = ev.target.files && ev.target.files[0], k = HAL, g = GEN, s = ev.target.getAttribute('data-foto'); if (!f) return;
    kompres(f).then(function (d) { if (g !== GEN || !F[k]) return; F[k][s] = d; lapis(); }, function (e) { roti(e.message || 'Foto tidak bisa dibaca.'); });
  }
  function lepas(ev) { if (ev.target.getAttribute && ev.target.getAttribute('data-f') === 'nominal') { var n = angka(ev.target.value); ev.target.value = n ? titik(n) : ''; } }
  function tutup() { tutupFoto(); if (!el) return false; var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bersih() { GEN++; TOKEN = ''; SIAPA = ''; D = null; F = {}; X = null; galat = ''; HAL = 'utama'; BUKU = 'WHL'; BUKA = ALASAN = ''; sibuk = memuat = false; }
  function buka(ctx) {
    CTX = ctx || CTX; var k = akun(sesi()); if (k !== SIAPA) { bersih(); SIAPA = k; }
    if (!sibuk) HAL = 'utama';
    if (!el) {
      gaya(); var d = el = document.createElement('div'); el.className = 'lapis ksnLapis kjaLapis w3-layar'; document.body.appendChild(el); requestAnimationFrame(function () { d.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ubah); el.addEventListener('focusout', lepas);
    }
    if (sibuk) lapis(); else muat();
  }
  window.WHL_KASJASA = { buka: buka, tutup: tutup, lupakan: function () { tutup(); bersih(); } };
})();
