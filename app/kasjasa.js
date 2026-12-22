/* WHL App — KAS JASA site MURATARA. Dulu app-kasjasa-12des (buku KAS JASA WHL sendiri). Sekarang kasjasa-mtb-21des (Dodi, 21 Des 2026):
 * Reza: "Bro kok ga singkron kas jasa di nota bengkel dan di Kas jasa.. Sekarang kamu buat gini aja bro di Kas Jasa itu tarik data dari Nota bengkel,
 *        Kasbon gitu bro.. Yang Kas untuk WHL yang Jasa untuk CPS. Saya bisa export punya WHL dan CPS semua bro perhari perminggu per bulan, rentang waktu"
 *        + "Loadingnya brooo gila lama betul".
 * - Satu sumber = sumber Nota bengkel: Rekap Bayung tab SALDO KAS (saldo/deposit/nota kas/kasbon) + tab NOTA blok KAS WHL & JASA CPS.
 *   Server: INPUTDO MTB KasJasaBayung.gs (kasJasaBayung, kasJasaBayungEkspor), pintu KasJasaApp.gs. Baca saja.
 * - Catat nota = buka Nota bengkel (Ajukan nota). Tambah deposit = layar Deposit Kas WHL Nota bengkel. Tidak ada jalur simpan kedua.
 * - Cepat: data terakhir + token diingat di HP -> layar langsung tampil, disegarkan di belakang. Gagal = pesan + Coba lagi.
 * lampiran-nota-mtb-21des (Dodi): Kas CPS (nota "kas CPS") masuk tab CPS dengan label Kas CPS; tombol Lihat bukti per nota (kolom Foto / Bukti TF tab NOTA,
 *   gambar dibuka server lewat kasJasaBayungEkspor {lampiran}); Export PDF / Excel langsung jadi berkas (WHL_EKSPOR.simpan, pola SERVO), PDF berisi bukti nota.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, CTX = null, el = null, TOKEN = '', SIAPA = '', D = null, galat = '', memuat = false, segarJalan = false, HAL = 'utama', BUKU = 'WHL', BUKA = '', sibuk = false, GEN = 0, X = null, BATAS = 60, PERLU_SEGAR = false, KLIK = null, AT = 0;
  var KC = 'whl_kjb1_', KC_HARI = 7 * 864e5, KT_MS = 100 * 60000;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function titik(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + 'Rp ' + titik(Math.abs(n)); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/); if (!m) return t || '-'; return (m[3] ? (+m[3]) + ' ' : '') + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+m[2] - 1] + ' ' + m[1]; }
  function acak(n) { var a = new Uint8Array(n); window.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(S) { return S && S.user ? String(S.user.nrp || S.user.id || '').toUpperCase() : ''; }
  function simpanan(k) { try { return window.localStorage ? JSON.parse(localStorage.getItem(k) || 'null') : null; } catch (e) { return null; } }
  function taruh(k, v) { try { if (window.localStorage) { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } } catch (e) { /* penuh / mode privat */ } }
  function tokenLama() { var x = simpanan(KC + 'tok_' + SIAPA); return x && x.token && Date.now() - x.t < KT_MS ? x.token : ''; }
  function tokenTaruh(t) { taruh(KC + 'tok_' + SIAPA, t ? { token: t, t: Date.now() } : null); }

  /* ---------- server ---------- */
  function masuk() {
    var t = acak(24), S = sesi(); if (!S || !S.tokenPusat) return Promise.reject(new Error('Sesi habis. Silakan masuk lagi.'));
    return API.Pusat.menuTiket(S, 'kasjasa', t).then(function (h) {
      if (h && h.login === false) { tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); throw new Error('Sesi habis. Silakan masuk lagi.'); }
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'Kas Jasa belum bisa dibuka.');
      return API.Pusat.kasJasa('kasJasaMasuk', { tiket: t });
    }).then(function (h) { if (!h || !h.ok) throw new Error((h && h.error) || 'Server sedang sibuk. Coba lagi sebentar.'); TOKEN = h.token; tokenTaruh(TOKEN); });
  }
  /* LOGIN = token kedaluwarsa (baca saja, aman diulang) -> masuk lagi 1x */
  function panggil(fn, p, ms, ulang) {
    var g = GEN, kirim = function () { if (g !== GEN) throw new Error('Akun berganti.'); var x = { token: TOKEN }; Object.keys(p || {}).forEach(function (k) { x[k] = p[k]; }); return API.Pusat.kasJasa(fn, x, ms); };
    return (TOKEN ? Promise.resolve() : masuk()).then(kirim).then(function (h) {
      if (h && h.error === 'LOGIN' && !ulang) { TOKEN = ''; tokenTaruh(''); return panggil(fn, p, ms, true); }
      if (!h || h.error) { var e = new Error((h && (h.pesan || h.error)) || 'Server belum menjawab.'); e.tolak = !!h; throw e; }
      return h;
    });
  }
  /** segar=true: server membaca ulang sheet (bukan cache 2 menit) */
  function muat(segar) {
    var g = GEN, kc = KC + 'data_' + SIAPA; galat = ''; PERLU_SEGAR = false;
    if (!D) { var c = simpanan(kc); if (c && c.d && c.d.versi && Date.now() - c.t < KC_HARI) { D = c.d; D._lama = true; } }
    memuat = !D; segarJalan = true; lapis();
    return panggil('kasJasaBayung', segar ? { segar: true } : {}, 45000).then(function (h) {
      if (g !== GEN) return; memuat = segarJalan = false; D = h; taruh(kc, { t: Date.now(), d: h }); if (!sibuk) lapis();
    }, function (e) {
      if (g !== GEN) return; memuat = segarJalan = false; galat = /tidak dikenal/i.test(e.message || '') ? 'Server Kas Jasa belum versi baru. Minta admin memasang paket kasjasa-mtb-21des.' : (e.message || 'Gagal memuat.');
      if (D) roti('Belum tersegarkan: ' + galat); lapis();
    });
  }

  /* ---------- tampilan ---------- */
  function gaya() {
    if (document.getElementById('kjbGaya')) return; var st = document.createElement('style'); st.id = 'kjbGaya';
    st.textContent = '.kjaDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px}.kjaLapis input[type=date].w3-isian{-webkit-appearance:none;appearance:none;line-height:1.5;text-align:left;padding:12px 10px}'
      + '.kjaM,.kjaK{font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:16px}.kjaM{color:#0b7038}.kjaK{color:#b01c1c}html[data-tema="gelap"] .kjaM{color:#7fe3a8}html[data-tema="gelap"] .kjaK{color:#ff9d92}.kjaBt .kjaM,.kjaBt .kjaK{text-decoration:line-through;opacity:.65}.w3-baris.kjaBt .tx{opacity:.7}.w3-nominal .kjaM,.w3-nominal .kjaK{display:block;font-size:36px;letter-spacing:-1.2px;line-height:1.25}'
      + '.kjaJ{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 4px 10px;font-size:16px;font-weight:800}.kjaJ2{display:block;font-size:17px;margin-bottom:4px}.kjaKet{font-size:13px;line-height:1.45;color:var(--w3-rd);font-weight:600}'
      + '.kjaBukti{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.kjaKetuk .w3-baris{outline:3px solid var(--w3-biru,#1565C0);border-radius:16px}'
      + '.kjaFoto{position:fixed;inset:0;z-index:10001;background:#0d1420;display:flex;flex-direction:column}.kjaFotoBar{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;color:#fff;font-weight:800}.kjaFotoBar button{min-height:44px;min-width:76px;border:0;border-radius:12px;background:#fff;color:#0b1a3a;font-weight:800}.kjaFotoIsi{flex:1;overflow:auto;display:flex;align-items:flex-start;justify-content:center;padding:8px}.kjaFotoIsi img{max-width:100%;height:auto;background:#fff}'
      + '.kjaR{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px}.kjaR span{display:block;font-size:12px;font-weight:600;color:var(--w3-rd)}.kjaR b{display:block;font-size:14px;font-variant-numeric:tabular-nums;color:var(--w3-tx,inherit)}.kjaSegar{font-size:12px;font-weight:600;color:var(--w3-rd);margin:0 4px 8px}';
    document.head.appendChild(st);
  }
  function pil(aksi, nilai, teks, on, ket) { return { t: teks, k: ket, on: on, attr: 'data-k="' + aksi + ':' + nilai + '"' }; }
  function kotak(h) { return '<div class="w3-kotak" data-w3u>' + h + '</div>'; }
  function uang(o) { var plus = o.masuk > 0; return '<span class="' + (plus ? 'kjaM' : 'kjaK') + '">' + (plus ? '+ ' : '- ') + rp(plus ? o.masuk : o.keluar) + '</span>'; }
  var NAMA_T = { DEPOSIT: 'Deposit masuk', KAS: 'Nota kas', KASBON: 'Kasbon', JASA: 'Nota jasa CPS', KASCPS: 'Kas CPS' };
  function baris(o, id, pfx) {
    var h = W.baris({ attr: (pfx || 'data-k') + '="rinci:' + id + '"', nama: o.ket || NAMA_T[o.t] || '-', ket: tgl(o.tgl) + ' · ' + (o.t === 'KASCPS' ? 'Kas CPS' + (o.kode ? ' · ' + o.kode : '') : (o.kode || NAMA_T[o.t] || o.t)) + (o.lambung ? ' · ' + o.lambung : '') + ((o.foto || []).length + (o.tf || []).length ? ' · ada bukti' : '') + (o.batal ? ' · BATAL' : ''), ikon: o.t === 'DEPOSIT' ? 'centang' : o.t === 'JASA' ? 'truk' : o.t === 'KASBON' || o.t === 'KASCPS' ? 'dompet' : 'kotak', kananHtml: uang(o) });
    return o.batal ? h.replace('class="w3-baris"', 'class="w3-baris kjaBt"') : h;
  }
  function cari(id) { var L = id.charAt(0) === 'C' ? D.cps : D.riwayat; return L ? L[+id.slice(1)] : null; }
  function kartuWhl() {
    var b = D.bulan || {}, h = D.hari || {};
    return kotak('<b class="kjaJ2">Kas WHL bulan ini</b><div class="kjaR"><span>Deposit<b>' + rp(b.deposit) + '</b></span><span>Nota kas<b>' + rp(b.kas) + '</b></span><span>Kasbon<b>' + rp(b.kasbon) + '</b></span></div>'
      + '<div class="kjaR"><span>Deposit hari ini<b>' + rp(h.deposit) + '</b></span><span>Nota kas hari ini<b>' + rp(h.kas) + '</b></span><span>Kasbon hari ini<b>' + rp(h.kasbon) + '</b></span></div>'
      + '<div class="kjaKet" style="margin-top:8px">Angka sama dengan Sisa Kas WHL di Nota bengkel.</div>')
      + (D.cocok && D.cocok.selisih ? W.pesan('awas', 'Nota kas di tab NOTA beda ' + rp(D.cocok.selisih) + ' dengan SALDO KAS', (D.cocok.hari || []).map(function (x) { return esc(tgl(x.tgl)) + ': nota ' + esc(rp(x.nota)) + ', SALDO KAS ' + esc(rp(x.saldo)); }).join('<br>') + '<br>Saldo tetap mengikuti SALDO KAS. Minta admin sheet mengecek tanggal itu.') : '');
  }
  function segarKet() { return '<div class="kjaSegar">' + (segarJalan ? 'Menyegarkan dari server…' : D && D.dibaca ? 'Data ' + esc(D.dibaca) + (D._lama ? ' (simpanan HP)' : '') : '') + '</div>'; }
  function isiUtama() {
    var h = W.tab([pil('buku', 'WHL', 'Kas Jasa WHL'), pil('buku', 'CPS', 'Kas Jasa CPS')], BUKU === 'CPS' ? 1 : 0) + '<div class="w3-kubus"><div>' + segarKet();
    var tombol = '<span style="display:flex;gap:8px"><button type="button" class="w3-kecilT" data-k="segar">Segarkan</button><button type="button" class="w3-kecilT" data-k="hal:ekspor">Export</button></span>';
    if (BUKU === 'CPS') {
      h += kotak('<b class="kjaJ2">CPS per bulan</b><div class="kjaKet">Nota Jasa CPS dan Kas CPS dari Nota bengkel.</div>')
        + ((D.cpsBulan || []).length ? D.cpsBulan.map(function (o) { return W.baris({ nama: tgl(o.bulan), ket: o.n + ' nota' + (o.kas ? ' · Jasa ' + rp(o.jasa) + ' · Kas CPS ' + rp(o.kas) : ''), ikon: 'grafik', kananHtml: '<b>' + rp(o.total) + '</b>' }); }).join('') : W.kosong({ gambar: 'dompet', ikon: 'dokumen', judul: 'Belum ada nota CPS' }))
        + '<div class="kjaJ" style="margin-top:14px"><span>Riwayat nota CPS</span>' + tombol + '</div>'
        + (D.cps.length ? D.cps.slice(0, BATAS).map(function (o, i) { return baris(o, 'C' + i); }).join('') + (D.cps.length > BATAS ? W.baris({ attr: 'data-k="lagi"', nama: 'Tampilkan lebih banyak', ket: (D.cps.length - BATAS) + ' catatan lagi', ikon: 'kanan' }) : '') : W.kosong({ gambar: 'dompet', ikon: 'dokumen', judul: 'Belum ada catatan' }));
    } else {
      h += kartuWhl() + '<div class="kjaJ"><span>Riwayat Kas WHL</span>' + tombol + '</div>'
        + (D.riwayat.length ? D.riwayat.slice(0, BATAS).map(function (o, i) { return baris(o, 'W' + i); }).join('') + (D.riwayat.length > BATAS ? W.baris({ attr: 'data-k="lagi"', nama: 'Tampilkan lebih banyak', ket: (D.riwayat.length - BATAS) + ' catatan lagi', ikon: 'kanan' }) : '') : W.kosong({ gambar: 'dompet', ikon: 'dokumen', judul: 'Belum ada catatan', ket: 'Deposit, nota kas, dan kasbon tampil di sini.' }));
    }
    return h + '</div></div>';
  }
  function isiRinci(o, pfx) {
    return '<div class="w3-kotak w3-nominal' + (o.batal ? ' kjaBt' : '') + '" data-w3u><small>' + (o.masuk > 0 ? 'Masuk' : 'Keluar') + ' · ' + esc(NAMA_T[o.t] || o.t) + '</small>' + uang(o) + '<p>' + esc(o.ket || '-') + '</p></div>'
      + (o.batal ? W.pesan('salah', 'Nota BATAL', 'Tidak dihitung.') : '')
      + kotak(W.struk([['Tanggal', tgl(o.tgl)], ['Tanggal nota', o.tglNota && o.tglNota !== o.tgl ? tgl(o.tglNota) : ''], ['Kode', o.kode], ['No. Lambung', o.lambung], ['Toko', o.toko], ['PJ', o.pj], ['Diminta oleh', o.minta], ['Oleh', o.oleh], ['Status', o.status]]
        .filter(function (x) { return x[1]; }).map(function (x) { return [x[0], esc(x[1])]; })).split('class="rinc"').join('class="rinc tetap"'))
      + kotak(buktiHtml(o, pfx));
  }
  /* ---------- bukti nota (lampiran-nota-mtb-21des) ---------- */
  function buktiHtml(o, pfx) {
    var L = (o.foto || []).map(function (id, i, a) { return ['Bukti nota' + (a.length > 1 ? ' ' + (i + 1) : ''), id]; }).concat((o.tf || []).map(function (id, i, a) { return ['Bukti transfer' + (a.length > 1 ? ' ' + (i + 1) : ''), id]; }));
    if (!L.length) return '<b class="kjaJ2">Bukti nota</b><div class="kjaKet">' + (o.t === 'KAS' || o.t === 'JASA' || o.t === 'KASCPS' ? 'Belum ada bukti untuk nota ini.' : 'Catatan ini tidak punya bukti nota.') + '</div>';
    return '<b class="kjaJ2">Bukti nota</b><div class="kjaBukti">' + L.map(function (x) { return '<button type="button" class="w3-kecilT" ' + (pfx || 'data-k') + '="bukti:' + esc(x[1]) + '">Lihat ' + esc(x[0].toLowerCase()) + '</button>'; }).join('') + '</div>';
  }
  var FOTO = null;
  function tutupFoto() { if (!FOTO) return false; var f = FOTO; FOTO = null; f.remove(); return true; }
  function lihatBukti(id) {
    tutupFoto(); var f = FOTO = document.createElement('div'); f.className = 'kjaFoto';
    f.innerHTML = '<div class="kjaFotoBar"><button type="button" data-f="tutup">Tutup</button><span>Bukti nota</span></div><div class="kjaFotoIsi"><div class="kjaKet" style="color:#fff">Memuat bukti…</div></div>';
    f.addEventListener('click', function (ev) { var b = ev.target.closest('[data-f]'); if (b && b.getAttribute('data-f') === 'tutup') tutupFoto(); });
    document.body.appendChild(f); var g = GEN;
    panggil('kasJasaBayungEkspor', { lampiran: id }, 60000).then(function (h) {
      if (g !== GEN || FOTO !== f) return; var isi = f.querySelector('.kjaFotoIsi');
      if (h.uri) { var im = new Image(); im.alt = 'Bukti nota'; im.src = h.uri; isi.innerHTML = ''; isi.appendChild(im); }
      else isi.innerHTML = '<div class="kjaKet" style="color:#fff">' + esc(h.catatan || 'Bukti tidak bisa ditampilkan.') + '</div>';
    }, function (e) { if (FOTO === f) f.querySelector('.kjaFotoIsi').innerHTML = '<div class="kjaKet" style="color:#fff">' + esc(/tidak dikenal|belum/i.test(e.message || '') ? 'Server Kas Jasa belum versi baru (lampiran-nota-mtb-21des).' : e.message || 'Bukti gagal dimuat.') + '</div>'; });
  }
  /* ---------- export WHL / CPS: per hari, minggu, bulan, rentang bebas; PDF (server) + Excel (HP) ---------- */
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dariIso(t) { var a = t.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function rentang(n) {
    var hi = dariIso(D.hariIni), y = hi.getFullYear(), m = hi.getMonth();
    if (n === 'hari') return [D.hariIni, D.hariIni];
    if (n === 'kemarin') { var k = new Date(y, m, hi.getDate() - 1); return [iso(k), iso(k)]; }
    if (n === 'minggu') { var s = new Date(y, m, hi.getDate() - ((hi.getDay() + 6) % 7)); return [iso(s), D.hariIni]; } /* Senin s/d hari ini */
    if (n === 'mingguLalu') { var s2 = new Date(y, m, hi.getDate() - ((hi.getDay() + 6) % 7) - 7); return [iso(s2), iso(new Date(s2.getFullYear(), s2.getMonth(), s2.getDate() + 6))]; }
    if (n === 'bulan') return [iso(new Date(y, m, 1)), D.hariIni];
    if (n === 'lalu') return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))];
    return [X.dari, X.sampai];
  }
  function isiEkspor() {
    if (!X) { var r0 = rentang('bulan'); X = { dari: r0[0], sampai: r0[1], buku: BUKU, cepat: 'bulan', hasil: null, ket: '' }; }
    return kotak('<b class="kjaJ2">Buku</b>' + W.pilihan([pil('bukuX', 'WHL', 'Kas WHL', X.buku === 'WHL', 'Deposit, nota kas, kasbon'), pil('bukuX', 'CPS', 'Jasa CPS', X.buku === 'CPS', 'Nota jasa unit CPS'), pil('bukuX', 'SEMUA', 'WHL + CPS', X.buku === 'SEMUA', 'Keduanya')], 3))
      + kotak('<b class="kjaJ2">Periode</b>' + W.chip([pil('cepat', 'hari', 'Hari ini', X.cepat === 'hari'), pil('cepat', 'kemarin', 'Kemarin', X.cepat === 'kemarin'), pil('cepat', 'minggu', 'Minggu ini', X.cepat === 'minggu'), pil('cepat', 'mingguLalu', 'Minggu lalu', X.cepat === 'mingguLalu'), pil('cepat', 'bulan', 'Bulan ini', X.cepat === 'bulan'), pil('cepat', 'lalu', 'Bulan lalu', X.cepat === 'lalu')])
        + '<div class="kjaDua"><div><label class="w3-label" for="kjb_dari">Dari</label><input class="w3-isian" type="date" id="kjb_dari" data-x="dari" value="' + esc(X.dari) + '"></div><div><label class="w3-label" for="kjb_sampai">Sampai</label><input class="w3-isian" type="date" id="kjb_sampai" data-x="sampai" value="' + esc(X.sampai) + '"></div></div>'
        + '<div class="kjaKet">Rentang bebas: ubah tanggal Dari / Sampai (maksimal 400 hari). Rekening tidak ikut dicetak.</div>')
      + (X.hasil ? '<div class="' + (X.ketuk ? 'kjaKetuk' : '') + '">' + W.baris({ attr: 'data-k="berkas"', nama: X.hasil.nama, ket: X.ketuk ? 'Ketuk di sini untuk menyimpan / mengirim berkas' : 'Ketuk untuk menyimpan lagi', ikon: 'dokumen', kananHtml: W.ikon('unduh') }) + '</div>' : '')
      + (X.lanjut ? W.baris({ attr: 'data-k="lanjut"', nama: 'PDF bagian berikut', ket: 'Bukti nota ke-' + (X.lanjut + 1) + ' dan seterusnya (bukti terlalu banyak untuk 1 berkas)', ikon: 'kanan' }) : '');
  }
  function eksporData(pdf) {
    if (!X.dari || !X.sampai || X.dari > X.sampai) { roti('Tanggal export belum benar.'); return null; }
    sibuk = true; X.ket = pdf ? 'Membuat PDF…' : 'Menyiapkan…'; lapis();
    return panggil('kasJasaBayungEkspor', { buku: X.buku, dari: X.dari, sampai: X.sampai, pdf: !!pdf, mulai: pdf ? X.mulai || 0 : 0 }, pdf ? 240000 : 60000);
  }
  function selesaiX(g, pesan) { if (g !== GEN) return; sibuk = false; if (pesan) roti(pesan); lapis(); }
  /** simpan langsung (pola SERVO). iPhone menolak (ketukan lewat) -> kartu berkas jadi tombol "Ketuk di sini" */
  function bukaHasil() {
    var h = X && X.hasil; if (!h) return; var g = GEN;
    window.WHL_EKSPOR.simpan(h.nama, h.b64, h.mime).then(function (c) { if (g !== GEN || !X) return; var k = c === 'ketuk'; if (k !== !!X.ketuk) { X.ketuk = k; lapis(); } if (!k && c !== 'batal') roti(c === 'android' ? 'Berkas tersimpan: ' + h.nama : 'Berkas siap: ' + h.nama); }, function (e) { roti(e.message); });
  }
  function eksporPdf(lanjut) {
    var g = GEN; X.mulai = lanjut ? X.lanjut : 0; var j = eksporData(true); if (!j) return;
    j.then(function (h) { if (g !== GEN) return; X.hasil = { nama: h.nama, b64: h.b64, mime: 'application/pdf' }; X.lanjut = h.lanjut || 0; X.ketuk = false; selesaiX(g, h.lanjut ? 'PDF bagian ini siap. Bukti masih ada, ketuk "PDF bagian berikut".' : 'PDF siap.'); bukaHasil(); }, function (e) { selesaiX(g, e.message || 'PDF gagal dibuat.'); });
  }
  function eksporExcel() {
    var g = GEN, j = eksporData(false); if (!j) return;
    j.then(function (h) {
      if (g !== GEN) return; var E = window.WHL_EKSPOR, lembar = lembarNota(h); X.hasil = { nama: h.judul + '.xlsx', b64: E._xlsxB64(lembar), mime: E.MIME_X }; X.lanjut = 0; X.ketuk = false; sibuk = false; lapis(); bukaHasil();
    }).catch(function (e) { selesaiX(g, e.message || 'Excel gagal dibuat.'); });
  }
  /** dokumen-semua-mtb-22des: lembar Excel Kas Jasa dari hasil kasJasaBayungEkspor (dipakai layar Kas Jasa dan Dokumen Semua) */
  function lembarNota(h) {
    { var t = function (s) { var a = String(s || '').split('-'); return a.length === 3 ? a[2] + '/' + a[1] + '/' + a[0] : s; }, lembar = [], nb = function (o) { var n = (o.foto || []).length + (o.tf || []).length; return n ? n + ' foto' : ''; };
      if (h.whl) {
        var R = h.whl.rekap, w = h.whl.baris.map(function (o, i) { return [i + 1, t(o.tgl), NAMA_T[o.t] || o.t, o.kode, o.lambung, o.ket, o.toko, o.pj, o.batal ? '' : o.masuk || '', o.batal ? '' : o.keluar || '', o.batal ? 'BATAL' : o.status, o.tglNota && o.tglNota !== o.tgl ? t(o.tglNota) : '', nb(o)]; });
        w.unshift(['NO', 'TANGGAL', 'JENIS', 'KODE', 'LAMBUNG', 'KETERANGAN', 'TOKO', 'PJ / OLEH', 'MASUK', 'KELUAR', 'STATUS', 'TGL NOTA', 'BUKTI']);
        lembar.push(['KAS WHL', w]);
        lembar.push(['REKAP KAS WHL', [['REKAP ' + t(h.dari) + ' s/d ' + t(h.sampai), 'RUPIAH'], ['Saldo awal', R.awal], ['Deposit', R.deposit], ['Nota kas', R.kas], ['Kasbon', R.kasbon], ['Saldo akhir', R.akhir]]]);
      }
      if (h.cps) {
        var c = h.cps.baris.map(function (o, i) { return [i + 1, t(o.tgl), o.t === 'KASCPS' ? 'Kas CPS' : 'Jasa CPS', o.kode, o.lambung, o.ket, o.toko, o.pj, o.batal ? '' : o.keluar, o.batal ? 'BATAL' : o.status, nb(o)]; });
        c.unshift(['NO', 'TANGGAL', 'JENIS', 'KODE', 'LAMBUNG', 'KETERANGAN', 'TOKO', 'PJ', 'TOTAL', 'STATUS', 'BUKTI']); c.push(['', '', '', '', '', 'TOTAL (tanpa BATAL)', '', '', h.cps.total, '', '']);
        lembar.push(['CPS', c]);
      }
      if (!lembar.length || (!(h.whl && h.whl.baris.length) && !(h.cps && h.cps.baris.length))) throw new Error('Tidak ada catatan di rentang ini.');
      return lembar; }
  }
  /** gambar ulang layar. nama sama = tempat gulir tetap; tingkat naik = gerak maju, turun = mundur; arahTab +1/-1 = putar isi tab */
  function pasang(d, nama, tingkat, h, dari, arahTab) {
    var g = d.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, L = d._lay, fn = function () { d.innerHTML = h; };
    if (!L) fn(); else if (arahTab) W.pindahTab(d, fn, arahTab); else W.ganti(d, fn, { arah: L.n === nama || L.t === tingkat ? 'diam' : tingkat > L.t ? 'maju' : 'mundur', dari: dari });
    g = d.querySelector('.w3-gulir'); if (g && L && L.n === nama) g.scrollTop = y;
    d._lay = { n: nama, t: tingkat }; W.paralaks(d);
  }
  function lapis() {
    if (!el) return; var o = { kembali: 'data-k="mundur" data-w3-kembali', kecil: (D && D.pengguna) || 'SITE MURATARA' }, isi, bawah = '', nama = HAL, tingkat = HAL === 'utama' ? 0 : 1, dari = KLIK, at = AT; KLIK = null; AT = 0;
    var rc = HAL === 'rinci' && D ? cari(BUKA) : null; if (HAL === 'rinci' && !rc) { HAL = nama = 'utama'; tingkat = 0; }
    if (!D) { o.judul = 'Kas Jasa'; o.gambar = 'dompet'; o.ikon = 'laba'; o.label = 'Sisa Kas WHL'; o.angkaHtml = '<b>-</b>'; isi = memuat ? W.memuat(4) : W.gagal({ judul: 'Kas Jasa belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-k="ulang"' } }); }
    else if (HAL === 'utama') {
      o.judul = 'Kas Jasa'; o.gambar = 'dompet'; o.ikon = 'laba'; isi = isiUtama();
      if (BUKU === 'CPS') {
        var C = (D.cpsBulan || []).slice().sort(function (a, b) { return a.bulan < b.bulan ? -1 : 1; }).slice(-8), t = C[C.length - 1];
        o.label = t ? 'CPS, ' + tgl(t.bulan) : 'CPS'; o.angkaHtml = t ? W.rupiah(t.total) : '<b>-</b>'; o.ketHtml = t ? t.n + ' nota' : '';
        if (C.length > 1) { o.batang = C.map(function (x, i) { return { n: x.total, l: tgl(x.bulan).slice(0, 3), kini: i === C.length - 1 }; }); o.batangJudul = 'CPS per bulan'; }
        bawah = W.bawah([{ t: 'Catat nota', attr: 'data-k="nota"' }]);
      } else {
        o.label = 'Sisa Kas WHL'; o.angkaHtml = W.rupiah(D.saldo); o.ketHtml = (D.saldo < 0 ? 'Kas minus, deposit perlu ditambah · ' : '') + 'per ' + esc(tgl(D.perTanggal || D.hariIni));
        bawah = W.bawah([].concat(D.bolehDeposit ? [{ t: 'Tambah deposit', jenis: 'kedua', attr: 'data-k="deposit"' }] : [], [{ t: 'Catat nota', attr: 'data-k="nota"' }]));
      }
    } else if (HAL === 'rinci') { o.judul = 'Rincian catatan'; o.kecil = rc.kode || NAMA_T[rc.t] || rc.t; o.pendek = 1; isi = isiRinci(rc); }
    else if (HAL === 'ekspor') { o.judul = 'Export Kas Jasa'; o.pendek = 1; isi = isiEkspor(); bawah = W.bawah([{ t: 'Excel', jenis: 'kedua', attr: 'data-k="excel"', mati: sibuk }, { t: sibuk ? X.ket || 'Menyiapkan' : 'PDF', attr: 'data-k="pdf"', mati: sibuk }]); }
    pasang(el, nama + (nama === 'utama' ? BUKU : ''), tingkat, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi' + (o.pendek ? '' : ' w3-naik') + '">' + isi + '</main></div>' + bawah, dari, at);
  }

  /* ---------- aksi ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-k]');
    if (PERLU_SEGAR && !segarJalan && !sibuk) muat(true); /* kembali dari Nota bengkel / deposit: ambil angka terbaru */
    if (!b) return; var s = b.getAttribute('data-k'), i = s.indexOf(':'), a = i < 0 ? s : s.slice(0, i), n = i < 0 ? '' : s.slice(i + 1);
    if (a === 'mundur') { if (sibuk) return roti('Tunggu, export masih disiapkan.'); if (HAL !== 'utama') { HAL = 'utama'; lapis(); } else tutup(); return; }
    if (a === 'ulang') return muat(true); if (a === 'segar') { if (!segarJalan) muat(true); return; }
    var KT = window.WHL_KASJASA.kait || {}; /* dipasang app.js */
    if (a === 'nota') { if (CTX.bukaNota || KT.nota) { PERLU_SEGAR = true; (CTX.bukaNota || KT.nota)('baru'); } else roti('Buka Nota bengkel dari menu App.'); return; }
    if (a === 'deposit') { if (CTX.bukaDeposit || KT.deposit) { PERLU_SEGAR = true; (CTX.bukaDeposit || KT.deposit)(); } else roti('Buka Nota bengkel > Deposit kas.'); return; }
    if (sibuk) return;
    if (a === 'pdf') return eksporPdf(false); if (a === 'lanjut') return eksporPdf(true); if (a === 'excel') return eksporExcel(); if (a === 'berkas') return bukaHasil(); if (a === 'bukti') return lihatBukti(n);
    if (a === 'cepat') { var r = rentang(n); X.dari = r[0]; X.sampai = r[1]; X.cepat = n; X.hasil = null; X.lanjut = 0; } else if (a === 'bukuX') { X.buku = n; X.hasil = null; X.lanjut = 0; }
    else if (a === 'buku') { if (BUKU === n) return; AT = n === 'CPS' ? 1 : -1; BUKU = n; BATAS = 60; } else if (a === 'hal') { HAL = n; if (n === 'ekspor' && X) X.buku = BUKU; } else if (a === 'rinci') { BUKA = n; HAL = 'rinci'; KLIK = b; } else if (a === 'lagi') BATAS += 100;
    lapis();
  }
  function ketik(ev) { var x = ev.target.getAttribute && ev.target.getAttribute('data-x'); if (x && X) { X[x] = ev.target.value; X.cepat = ''; X.hasil = null; X.lanjut = 0; } }
  function tutup() { if (tutupFoto()) return true; if (!el) return false; var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bersih() { GEN++; TOKEN = ''; SIAPA = ''; D = null; X = null; galat = ''; HAL = 'utama'; BUKU = 'WHL'; BUKA = ''; sibuk = memuat = segarJalan = PERLU_SEGAR = false; BATAS = 60; }
  function buka(ctx) {
    CTX = ctx || CTX; var k = akun(sesi()); if (k !== SIAPA) { bersih(); SIAPA = k; TOKEN = tokenLama(); }
    if (!sibuk) HAL = 'utama';
    if (!el) {
      gaya(); var d = el = document.createElement('div'); el.className = 'lapis ksnLapis kjaLapis w3-layar'; document.body.appendChild(el); requestAnimationFrame(function () { d.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ketik);
    }
    if (sibuk) lapis(); else muat(false);
  }
  /* dokumen-semua-mtb-22des: mesin Kas Jasa untuk layar Dokumen Semua (Riwayat MURATARA tab Nota). Token, simpanan HP, server dan hitungan = layar Kas Jasa ini, tidak disalin. */
  function siapkan(ctx) { if (ctx) CTX = ctx; var k = akun(sesi()); if (k !== SIAPA) { bersih(); SIAPA = k; TOKEN = tokenLama(); } gaya(); }
  var MESIN = {
    muat: function (ctx, segar) { siapkan(ctx); return muat(!!segar).then(function () { if (!D) throw new Error(galat || 'Kas Jasa belum bisa dibuka.'); return D; }); },
    data: function () { return D; }, galat: function () { return galat; }, segarJalan: function () { return segarJalan; },
    ekspor: function (ctx, o) { siapkan(ctx); return panggil('kasJasaBayungEkspor', { buku: o.buku, dari: o.dari, sampai: o.sampai, pdf: !!o.pdf, mulai: o.pdf ? o.mulai || 0 : 0 }, o.pdf ? 240000 : 60000); },
    lembar: lembarNota, cari: function (id) { return D ? cari(id) : null; }, baris: function (o, id) { return baris(o, id, 'data-d').replace('data-d="rinci:', 'data-d="ntRinci:'); }, rinci: function (o) { return isiRinci(o, 'data-d'); },
    bukti: function (id) { lihatBukti(id); }, tutupBukti: tutupFoto, nama: NAMA_T
  };
  window.WHL_KASJASA = { mesin: MESIN, buka: buka, tutup: tutup, lupakan: function () { tutup(); bersih(); try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(KC) === 0) localStorage.removeItem(k); }); } catch (e) { /* */ } } };
})();
