/* WHL App — KAS JASA site MURATARA (app-kasjasa-12des, 12 Des 2026). Reza: "semuaa nya jadi APP".
 * Buku KAS JASA WHL (saldo deposit, nota KAS / JASA, batal) + ringkasan KAS JASA CPS (baca saja).
 * Server: INPUTDO MTB KasJasaApp.gs (pintu) + KasJasaWhl.gs (aturan). Masuk pakai tiket sesi App, tanpa password.
 */
(function () {
  'use strict';
  var API = window.WHL_API, CTX = null, el = null, fotoEl = null, TOKEN = '', SIAPA = '', D = null, galat = '', memuat = false, HAL = 'utama', BUKU = 'WHL', BUKA = '', ALASAN = '', sibuk = false, GEN = 0, F = {}, X = null, AL = { alasan: '', _n: {} }, ALS = ['SALAH NOMINAL', 'SALAH TANGGAL', 'SALAH LAMBUNG', 'NOTA DOBEL', 'TIDAK JADI BELI'];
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
    return '<div>' + (lab ? '<label class="lb" for="kja_p_' + k + '">' + lab + '</label>' : '') + '<select class="isian" id="kja_p_' + k + '" data-p="' + k + '" aria-label="' + (lab || kosong) + '"><option value="">' + kosong + '</option>' + L.map(function (x) { return '<option value="' + esc(x) + '"' + (!b && x === v ? ' selected' : '') + '>' + esc(x + (U[x] ? ' · ' + U[x] : '')) + '</option>'; }).join('') + '<option value="+"' + (b ? ' selected' : '') + '>+ Tambah baru…</option></select>'
      + (b ? '<input class="isian kjaKap kjaBr" id="kja_' + k + '" data-f="' + k + '" autocomplete="off" aria-label="' + (lab || kosong) + ' baru" value="' + esc(v) + '" ' + at + '>' : '') + '</div>';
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
    st.textContent = '.kjaLapis .ksnIsi{padding-bottom:44px;overflow-x:hidden}.kjaLapis .ksnIsi>*{max-width:760px;margin-left:auto;margin-right:auto}.kjaLapis .kartu{min-width:0;box-sizing:border-box}'
      + '.kjaPil{display:flex;gap:8px;margin:10px 0}.kjaPil button{flex:1;min-width:0;min-height:46px;border-radius:12px;background:var(--panel2);border:1px solid var(--garis);font-weight:800;color:var(--redup)}.kjaPil button.on{background:var(--tint);color:var(--utama);border-color:var(--utama)}'
      + '.kjaSaldo>b{display:block;font-size:32px;font-weight:900;font-variant-numeric:tabular-nums;line-height:1.2}.kjaTb{display:flex;gap:8px;margin-top:12px}.kjaTb button{flex:1;margin:0;min-width:0;font-size:15px;padding:10px 8px}.kjaLapis .isian{box-sizing:border-box;min-width:0}.kjaDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px}.kjaLapis select.isian{font-family:inherit;text-overflow:ellipsis}.kjaLapis .kjaBr{margin-top:8px;border-color:var(--utama)}.kjaKap{text-transform:uppercase}.kjaKap::placeholder{text-transform:none}'
      + '.kjaIt{padding:12px 2px}.kjaIt+.kjaIt{border-top:1px solid var(--garis)}.kjaAt{display:flex;gap:10px;width:100%;background:none;text-align:left;color:var(--teks);padding:0;align-items:flex-start;min-height:44px}.kjaAt .tx{flex:1;min-width:0}.kjaAt .tx b{display:block;font-size:15px;overflow-wrap:anywhere}.kjaAt small{color:var(--redup);font-size:12.5px;line-height:1.45}.kjaAt .ag{font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:15px}'
      + '.kjaLapis .kjaM{color:var(--tHijau)}.kjaLapis .kjaK{color:var(--tMerah)}.kjaIt.batal .kjaAt{opacity:.55}.kjaIt.batal .ag{text-decoration:line-through}.kjaRc{font-size:13.5px;line-height:1.6;background:var(--panel2);border-radius:12px;padding:10px 12px;margin-top:8px;overflow-wrap:anywhere}.kjaRc .isian{margin-top:8px}'
      + '.kjaFt{position:relative;display:flex;align-items:center;justify-content:center;min-height:52px;border:2px dashed var(--garis);border-radius:14px;font-weight:800;cursor:pointer;margin-top:14px}.kjaFt input{position:absolute;opacity:0;width:1px;height:1px}.kjaLapis img.pv{display:block;width:100%;max-height:240px;object-fit:contain;border-radius:12px;background:var(--panel2);margin-top:10px}'
      + '.kjaKosong{text-align:center;padding:26px 12px;color:var(--redup)}.kjaBl{display:flex;justify-content:space-between;gap:10px;padding:10px 2px}.kjaBl+.kjaBl{border-top:1px solid var(--garis)}.kjaFoto{display:flex;flex-direction:column}.kjaFoto .gb{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:8px}.kjaFoto img{max-width:100%;max-height:100%;object-fit:contain}';
    document.head.appendChild(st);
  }
  function pil(aksi, nilai, teks, on) { return '<button type="button" data-k="' + aksi + ':' + nilai + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + !!on + '">' + teks + '</button>'; }
  function bisaBatal(o) { return o.status !== 'BATAL' && (D.bolehDeposit || (o.jenis !== 'DEPOSIT' && o.oleh === D.pengguna)); }
  function baris(o) {
    var bt = o.status === 'BATAL', plus = o.masuk > 0, h = '<div class="kjaIt' + (bt ? ' batal' : '') + '"><button type="button" class="kjaAt" data-k="rinci:' + esc(o.id) + '" aria-expanded="' + (BUKA === o.id) + '"><span class="tx"><b>' + esc(o.uraian || '-') + '</b><small>' + esc(tgl(o.tanggal)) + ' · ' + esc(o.kode || o.jenis) + (o.lambung ? ' · ' + esc(o.lambung) : '') + (bt ? ' · BATAL' : '') + '</small></span><span class="ag ' + (plus ? 'kjaM' : 'kjaK') + '">' + (plus ? '+ ' : '- ') + rp(plus ? o.masuk : o.keluar) + '</span></button>';
    if (BUKA === o.id) {
      h += '<div class="kjaRc">' + [['Jenis', o.jenis], ['Pembayaran', o.bayar], ['Toko / bengkel', o.toko], ['PJ / penerima', o.pj], ['Dicatat', o.oleh + ' · ' + o.waktu], ['Saldo sesudah', bt ? '' : rp(o.saldo)], ['Dibatalkan', bt ? o.batal : ''], ['Alasan', bt ? o.alasan : '']].filter(function (x) { return x[1]; }).map(function (x) { return esc(x[0]) + ': <b>' + esc(x[1]) + '</b>'; }).join('<br>');
      if (ALASAN === o.id) h += '<div style="margin-top:8px">' + pilih('alasan', '', 'Pilih alasan batal', 'maxlength="150" placeholder="Tulis alasannya"') + '</div><div class="kjaTb"><button type="button" class="tKecil" data-k="urung">Tidak jadi</button><button type="button" class="tKecil kjaK" data-k="batal:' + esc(o.id) + '">Ya, batalkan</button></div>';
      else if (o.foto || o.fotoKerja || bisaBatal(o)) h += '<div class="kjaTb">' + (o.foto ? '<button type="button" class="tKecil" data-k="foto:' + esc(o.id) + '">' + (o.jenis === 'DEPOSIT' ? 'Bukti transfer' : 'Foto nota') + '</button>' : '') + (o.fotoKerja ? '<button type="button" class="tKecil" data-k="kerja:' + esc(o.id) + '">Foto pekerjaan</button>' : '') + (bisaBatal(o) ? '<button type="button" class="tKecil kjaK" data-k="alasan:' + esc(o.id) + '">Batalkan</button>' : '') + '</div>';
      h += '</div>';
    }
    return h + '</div>';
  }
  function isiUtama() {
    var h = '<div class="kjaPil">' + pil('buku', 'WHL', 'Kas Jasa WHL', BUKU === 'WHL') + pil('buku', 'CPS', 'Kas Jasa CPS', BUKU === 'CPS') + '</div>';
    if (BUKU === 'CPS') return h + '<div class="kartu"><b>Ringkasan per bulan</b><div class="kecil">Baca saja. Nota CPS dicatat di Administrasi WHL, menu Nota Kas / Nota Jasa. Lampiran dan export CPS juga di sana, sama seperti SERVO.</div>' + (D.cps.length ? D.cps.map(function (o) { return '<div class="kjaBl"><span><b>' + esc(tgl(o.bulan)) + '</b><br><small class="kecil">Kas ' + rp(o.kas) + ' · Jasa ' + rp(o.jasa) + '</small></span><b>' + rp(o.kas + o.jasa) + '</b></div>'; }).join('') : '<div class="kjaKosong">Belum ada nota CPS.</div>') + '</div>';
    return h + '<div class="kartu kjaSaldo"><span class="kecil">Saldo deposit WHL</span><b class="' + (D.saldo < 0 ? 'kjaK' : '') + '">' + rp(D.saldo) + '</b><div class="kjaTb"><button type="button" class="tUtama" data-k="hal:nota">Catat nota</button>' + (D.bolehDeposit ? '<button type="button" class="tKecil" data-k="hal:deposit">Tambah deposit</button>' : '') + '</div></div>'
      + '<div class="kartu"><div class="kjaBl"><b>Riwayat</b><button type="button" class="tKecil" data-k="hal:ekspor">Export</button></div>' + (D.riwayat.length ? D.riwayat.map(baris).join('') : '<div class="kjaKosong">Belum ada catatan.</div>') + '</div>';
  }
  /* ---------- export buku WHL: PDF bentuk sama dengan export nota SERVO + Excel ---------- */
  function geserBulan(t, n) { var a = t.split('-'), d = new Date(Date.UTC(+a[0], +a[1] - 1 + n, 1)); return d.toISOString().slice(0, 10); }
  function akhirBulan(t) { var a = t.split('-'); return new Date(Date.UTC(+a[0], +a[1], 0)).toISOString().slice(0, 10); }
  function isiEkspor() {
    if (!X) X = { dari: geserBulan(D.hariIni, 0), sampai: D.hariIni, jenis: '', hasil: [], ket: '' };
    return '<div class="kartu"><div class="kjaPil">' + pil('rentang', 'hari', 'Hari ini') + pil('rentang', 'bulan', 'Bulan ini') + pil('rentang', 'lalu', 'Bulan lalu') + '</div>'
      + '<div class="kjaDua"><div><label class="lb" for="kja_dari">Dari</label><input class="isian" type="date" id="kja_dari" data-x="dari" value="' + esc(X.dari) + '"></div><div><label class="lb" for="kja_sampai">Sampai</label><input class="isian" type="date" id="kja_sampai" data-x="sampai" value="' + esc(X.sampai) + '"></div></div>'
      + '<label class="lb">Isi</label><div class="kjaPil">' + [['', 'Semua'], ['KAS', 'Kas'], ['JASA', 'Jasa'], ['DEPOSIT', 'Deposit']].map(function (a) { return pil('isiX', a[0], a[1], X.jenis === a[0]); }).join('') + '</div>'
      + '<button type="button" class="tUtama" data-k="pdf"' + (sibuk ? ' disabled' : '') + '>' + (sibuk ? esc(X.ket || 'Menyiapkan…') : 'PDF + lampiran') + '</button><button type="button" class="tKecil" style="width:100%;margin-top:10px;min-height:46px" data-k="excel"' + (sibuk ? ' disabled' : '') + '>Excel</button>'
      + '<div class="kecil" style="margin-top:12px">Pengeluaran: foto nota dan foto pekerjaan. Deposit: bukti transfer.</div></div>'
      + (X.hasil.length ? '<div class="kartu"><b>Hasil PDF</b>' + (X.catatan ? '<div class="kecil">' + esc(X.catatan) + '</div>' : '') + X.hasil.map(function (h, i) { return '<button type="button" class="tKecil" style="width:100%;margin-top:10px;min-height:46px;overflow-wrap:anywhere" data-k="berkas:' + i + '">' + esc(h.nama) + '</button>'; }).join('') + '</div>' : '');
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
  function isian(k, lab, at, kls) { return '<div><label class="lb" for="kja_' + k + '">' + lab + '</label><input class="isian ' + (kls || '') + '" id="kja_' + k + '" data-f="' + k + '" ' + at + '></div>'; }
  function slot(f, k, n) { return (f[k] ? '<img class="pv" alt="' + n + '" src="' + f[k] + '">' : '') + '<label class="kjaFt">' + (f[k] ? 'Ganti ' + n : n.charAt(0).toUpperCase() + n.slice(1) + ' (opsional)') + '<input type="file" accept="image/*" data-foto="' + k + '"></label>'; }
  function isiForm(k) {
    var f = F[k] || formBaru(k), dep = k === 'deposit', v = function (n) { return ' value="' + esc(f[n]) + '"'; }, kap = function (n, lab, m, ph, kosong) { return pilih(n, lab, kosong, 'maxlength="' + m + '" placeholder="' + ph + '"'); };
    return '<div class="kartu"><div class="kecil">Saldo sekarang <b>' + rp(D.saldo) + '</b></div>' + (dep ? '' : '<div class="kjaPil">' + pil('jenis', 'KAS', 'Kas (umum)', f.jenis === 'KAS') + pil('jenis', 'JASA', 'Jasa (unit)', f.jenis === 'JASA') + '</div><div class="kecil">' + (f.jenis === 'KAS' ? 'Tidak berhubungan dengan unit: operasional, berobat, ATK, dll.' : 'Untuk unit, wajib isi No. Lambung.') + '</div>') /* Reza 12 Des: Kas tanpa lambung, Jasa pakai lambung */
      + '<div class="kjaDua">' + isian('tanggal', 'Tanggal', 'type="date"' + v('tanggal')) + isian('nominal', dep ? 'Nominal' : 'Total', 'inputmode="numeric" autocomplete="off" placeholder="Rp 0" value="' + (f.nominal ? titik(f.nominal) : '') + '"') + '</div>'
      + kap('uraian', dep ? 'Keterangan (opsional)' : f.jenis === 'KAS' ? 'Keperluan' : 'Nama barang / jasa', 150, dep ? 'Keterangan baru' : f.jenis === 'KAS' ? 'Keperluan baru' : 'mis. Baut roda', dep ? 'Tanpa keterangan' : f.jenis === 'KAS' ? 'Pilih keperluan' : 'Pilih barang / jasa')
      + (dep ? '' : (f.jenis === 'KAS' ? kap('toko', 'Toko / tempat', 80, 'Nama toko baru', 'Pilih toko') : '<div class="kjaDua">' + pilih('lambung', 'No. Lambung', 'Pilih unit', 'inputmode="numeric" maxlength="4" placeholder="mis. 0747"') + kap('toko', 'Toko / bengkel', 80, 'Nama toko baru', 'Pilih toko') + '</div>') + kap('pj', 'PJ / penerima', 60, 'Nama orang baru', 'Pilih orang'))
      + '<label class="lb">Pembayaran</label><div class="kjaPil">' + pil('bayar', 'CASH', 'Cash', f.pembayaran === 'CASH') + pil('bayar', 'TRANSFER', 'Transfer', f.pembayaran === 'TRANSFER') + '</div>'
      + slot(f, 'foto', dep ? 'bukti transfer' : 'foto nota') + (dep ? '' : slot(f, 'fotoKerja', 'foto pekerjaan'))
      + '<button type="button" class="tUtama" data-k="simpan"' + (sibuk ? ' disabled' : '') + '>' + (sibuk ? 'Menyimpan…' : dep ? 'Simpan deposit' : 'Simpan nota') + '</button></div>';
  }
  function lapis() {
    if (!el) return; var g = el.querySelector('.ksnIsi'), y = g && el._hal === HAL ? g.scrollTop : 0;
    var isi = D ? (HAL === 'utama' ? isiUtama() : HAL === 'ekspor' ? isiEkspor() : isiForm(HAL)) : memuat ? '<div class="kartu kjaKosong"><span class="putar"></span> Memuat…</div>' : '<div class="kartu kjaKosong">' + esc(galat) + '<div class="kjaTb"><button type="button" class="tKecil" data-k="ulang">Coba lagi</button><button type="button" class="tKecil" data-k="web">Buka versi web</button></div></div>';
    el._hal = HAL; el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-k="mundur" aria-label="Kembali">‹</button><div class="nm">' + esc((D && D.pengguna) || 'MURATARA') + '<b>' + (HAL === 'nota' ? 'Catat nota' : HAL === 'deposit' ? 'Tambah deposit' : HAL === 'ekspor' ? 'Export Kas Jasa WHL' : 'Kas Jasa') + '</b></div></div><div class="ksnIsi">' + isi + '</div>';
    el.querySelector('.ksnIsi').scrollTop = y;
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
    panggil(dep ? 'kasJasaDeposit' : 'kasJasaKeluar', p, 90000).then(function (h) { if (g !== GEN) return; sibuk = false; delete F[k]; HAL = 'utama'; roti(h.pesan || 'Tersimpan.'); muat(); },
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
      if (g !== GEN || !el) return; tutupFoto(); fotoEl = document.createElement('div'); fotoEl.className = 'lapis tampil ksnLapis kjaFoto';
      fotoEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" aria-label="Tutup">‹</button><div class="nm">Kas Jasa<b>Foto bukti</b></div></div><div class="gb"><img alt="Foto bukti"></div>';
      document.body.appendChild(fotoEl); fotoEl.querySelector('img').src = h.src; fotoEl.querySelector('.kb').addEventListener('click', tutupFoto);
    }, function (e) { if (g === GEN) roti(e.message || 'Foto belum bisa dibuka.'); });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-k]'); if (!b) return; var s = b.getAttribute('data-k'), i = s.indexOf(':'), a = i < 0 ? s : s.slice(0, i), n = i < 0 ? '' : s.slice(i + 1);
    if (a === 'mundur') { if (sibuk) return roti(HAL === 'ekspor' ? 'Tunggu, export masih disiapkan.' : 'Tunggu, masih menyimpan.'); if (HAL !== 'utama') { HAL = 'utama'; lapis(); } else tutup(); return; }
    if (a === 'ulang') return muat(); if (a === 'web') { if (CTX.lengkap) CTX.lengkap((window.WHL_KONFIG || {}).INPUTDO + '?mode=kasjasa'); return; }
    if (a === 'simpan') return simpan(); if (a === 'batal') return batal(n); if (a === 'foto') return foto(n); if (a === 'kerja') return foto(n, 'kerja');
    if (sibuk) return;
    if (a === 'pdf') return eksporPdf(); if (a === 'excel') return eksporExcel(); if (a === 'berkas') return bukaHasil(+n);
    if (a === 'rentang') { var hi = D.hariIni, aw = geserBulan(hi, n === 'lalu' ? -1 : 0); X.dari = n === 'hari' ? hi : aw; X.sampai = n === 'lalu' ? akhirBulan(aw) : hi; X.hasil = []; } else if (a === 'isiX') { X.jenis = n; X.hasil = []; }
    else if (a === 'buku') BUKU = n; else if (a === 'hal') HAL = n; else if (a === 'rinci') { BUKA = BUKA === n ? '' : n; ALASAN = ''; } else if (a === 'alasan') { ALASAN = n; AL = { alasan: '', _n: {} }; } else if (a === 'urung') ALASAN = '';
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
      gaya(); var d = el = document.createElement('div'); el.className = 'lapis ksnLapis kjaLapis'; document.body.appendChild(el); requestAnimationFrame(function () { d.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ubah); el.addEventListener('focusout', lepas);
    }
    if (sibuk) lapis(); else muat();
  }
  window.WHL_KASJASA = { buka: buka, tutup: tutup, lupakan: function () { tutup(); bersih(); } };
})();
