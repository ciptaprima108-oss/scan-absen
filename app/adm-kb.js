/* WHL App — ADMINISTRASI: KASBON ADMIN = ajuan dari App, kasbon, cicilan HP (app-administrasi4-kasbon-14des, Dodi 14 Des 2026).
 * Dipakai adm-app.js lewat jembatan J (pasang). Server: Input DO AdmApp4.gs, fn kb... di pintu api:'admin' yang sama. Khusus admin ber-akun Input DO;
 * ACC pimpinan tetap di menu Kasbon (kasbon.js). Angka potongan & sisa dihitung server. Tidak ada data kasbon yang disimpan di HP.
 * SALAH MANUSIA: foto bisa dilihat / diganti / dihapus sebelum dikirim, bukti bisa diganti sesudahnya, tolak / batal / lunas / ubah bisa diurungkan. */
(function () {
  'use strict';
  var J = null, esc, rp, tgl, B = null, PER = '', L = '', V = 'ajuan', SR = 'kerja', SC = 'jalan', CARI = '', R = null, F = null, HS = null, PL = null, BK = null, AL = null;
  var muat = '', galat = '', sibuk = false, pesan = '', kls = 'm', salah = '', bentrok = false, cid = '', kirimT = '', awal = '', buang = 0, urut = 0, ulangi = null, tunggu = '';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var ALASAN = { TOLAK: ['Sisa gaji kurang', 'Data salah, ajukan ulang', 'Dobel dengan ajuan lain', 'Driver tidak jadi'], BATAL: ['Salah orang', 'Salah nominal', 'Dobel', 'Transfer gagal', 'Tidak jadi'], CBATAL: ['Salah input', 'Dobel', 'Tidak jadi beli'] };
  /* Reza 14 Des: tidak ada setoran driver, semua kasbon dipotong gaji. Catatan BAYAR yang muncul di data dibuat GASPOL (kasbon dipotong dari uang jalan) atau halaman web: hanya dilihat di sini. */
  function pasang(j) { J = j; esc = j.esc; rp = j.rp; tgl = j.tglPendek; return api; }

  /* ---------- alat (tanpa layar) ---------- */
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function angka(s) { var x = String(s == null ? '' : s).replace(/[^\d]/g, ''); return x === '' ? 0 : Number(x); }
  function bulan(p) { var a = String(p || '').split('-'); return a.length === 2 ? BULAN[Number(a[1]) - 1] + ' ' + a[0] : '-'; }
  function geser(p, n) { var a = String(p).split('-'), t = Number(a[0]) * 12 + Number(a[1]) - 1 + n; return Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2); }
  /** pratinjau saja, sama dengan rencanaCicilan halaman web (diadu di uji-server); yang dicatat tetap hitungan server */
  function rencana(pokok, tenor, per) {
    pokok = Math.max(0, Math.round(Number(pokok) || 0)); tenor = Math.max(1, Math.floor(Number(tenor) || 1)); per = Math.round(Number(per) || 0); if (!(per > 0)) per = Math.ceil(pokok / tenor / 1000) * 1000;
    var out = [], sisa = pokok, a; for (var i = 0; i < tenor && sisa > 0; i++) { a = i === tenor - 1 ? sisa : Math.min(per, sisa); out.push(a); sisa -= a; } return { per: per, jadwal: out };
  }
  /** foto -> JPEG kecil. maks = sisi terpanjang, batas = panjang teks dataURL (pintu server 800.000) */
  function kecilkan(file, maks, mutu) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image(); im.onerror = function () { URL.revokeObjectURL(u); no(new Error('Gambar tidak terbaca. Pilih foto JPG atau PNG.')); };
      im.onload = function () {
        var s = Math.min(1, maks / Math.max(im.naturalWidth, im.naturalHeight)), d = '', c, x, i; URL.revokeObjectURL(u);
        for (i = 0; i < 8; i++) { c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * s)); c.height = Math.max(1, Math.round(im.naturalHeight * s)); x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', mutu); if (d.length <= 600000) return ok(d); if (mutu > 0.45) mutu -= 0.12; else s *= 0.8; }
        no(new Error('Foto terlalu besar. Potong atau pilih foto lain.'));
      }; im.src = u;
    });
  }

  /* ---------- angka untuk gambar (semua dari server, di sini cuma dikelompokkan) ---------- */
  /** kasbon yang dicatat per tanggal di bulan yang dibuka. Retur, pengurang, dan potongan pindahan bulan lain tidak ikut, jadi ini bukan pecahan dari total. */
  function perHari(b) {
    var a = b.periode.split('-'), n = b.hariIni.slice(0, 7) === b.periode ? Number(b.hariIni.slice(8, 10)) : new Date(Number(a[0]), Number(a[1]), 0).getDate(), H = [], i; for (i = 0; i < n; i++) H.push(0);
    b.kasbon.forEach(function (k) { var d = Number(k.tgl.slice(8, 10)); if (k.jenis === 'KASBON' && k.tgl.slice(0, 7) === b.periode && k.per === b.periode && d <= n) H[d - 1] += k.jumlah; }); return H;
  }
  /** kasbon orang itu yang sudah tercatat, tanpa catatan yang sedang diubah. null = tanggalnya di bulan yang belum dimuat, barisnya jangan ditampilkan */
  function sebelumnya(b, d, lama) {
    if (String(d.tgl).slice(0, 7) !== b.periode) return null; var x = b.driver.filter(function (y) { return y.v === d.driver; })[0]; if (!x || x.s === undefined) return null;
    return x.s - (lama && lama.driver === d.driver && lama.jenis === 'KASBON' && lama.per === b.periode ? lama.jumlah : 0);
  }
  /** langkah ajuan. t = langkah yang sedang berjalan (sama dengan L.length kalau semua selesai) */
  function tahap(a) {
    var pm = a.perluPimpinan || a.accPimpinan || a.ef === 'MENUNGGU PIMPINAN', L = a.hp ? ['Diajukan', 'ACC admin', 'ACC pimpinan', 'Tercatat'] : pm ? ['Diajukan', 'ACC pimpinan', 'Transfer', 'Tercatat'] : ['Diajukan', 'Transfer', 'Tercatat'];
    if (a.ef === 'DITOLAK' || a.ef === 'BATAL') return { L: ['Diajukan', a.ef === 'BATAL' ? 'Dibatalkan' : 'Ditolak'], t: 1, henti: true };
    if (a.ef === 'DISETUJUI') { if (!a.hp && !a.ada.bukti) { L = L.filter(function (x) { return x !== 'Transfer'; }).concat('Bukti'); return { L: L, t: L.length - 1 }; } return { L: L, t: L.length }; }
    return { L: L, t: L.indexOf(a.ef === 'MENUNGGU PIMPINAN' ? 'ACC pimpinan' : a.hp ? 'ACC admin' : 'Transfer') };
  }
  /** cicilan: ke berapa & keadaan tiap bulan, menurut bulan potong sebenarnya */
  function cincin(c, per) {
    var G = (c.jadwal || []).map(function (j) { var p = j[2] || j[0]; return { per: p, jumlah: j[1], st: p < per ? 'sudah' : p === per ? 'kini' : '' }; }); if (c.status !== 'BERJALAN' && c.status !== 'LUNAS') G.forEach(function (x) { x.st = ''; });
    return { n: G.length, ke: G.filter(function (x) { return x.st; }).length, bulan: G };
  }

  /* ---------- gaya A (pustaka WHL_3D lewat adm-3d.js): kepala, arah gerak ---------- */
  var ARAH = '', DALAM = { utama: 0, ajuan: 1, catatan: 1, cicilan: 1, acc: 2, bukti: 2, alasan: 2, fk: 2, fc: 2, lunas: 2, pilih: 3, berkas: 3, hasil: 4 }, KETIK = false;
  function W3() { return window.WHL_3D; }
  function rpH(n) { return W3().rupiah(n); }
  function siapaH(nama, ket) { return '<div class="w3-siapa">' + W3().foto(nama, { besar: 1 }) + '<b>' + esc(nama) + '</b><small>' + esc(ket || '') + '</small></div>'; }
  function blnP(p) { var a = String(p).split('-'); return BULAN[Number(a[1]) - 1].slice(0, 3); }
  function arah() { var a = ARAH || 'diam'; ARAH = ''; return a; }
  function chipT(a) { return a.ef === 'DISETUJUI' ? (a.hp ? ['Disetujui', 'hijau'] : a.ada.bukti ? ['Sudah ditransfer', 'hijau'] : ['Belum ada bukti', '']) : a.ef === 'DITOLAK' ? ['Ditolak', 'merah'] : a.ef === 'BATAL' ? ['Batal', 'merah'] : a.ef === 'MENUNGGU PIMPINAN' ? ['Menunggu pimpinan', 'biru'] : a.hp ? ['Perlu ACC admin', ''] : ['Siap ditransfer', '']; }
  function warnaK(k) { return k.jenis === 'BAYAR' ? 'hijau' : k.jenis === 'BATAL' ? 'merah' : k.uj ? 'biru' : ''; }
  /** kepala layar: angka besar & gambar hanya dari data yang benar ada */
  function kepala() {
    var W = W3(), o = {}, a = R, p, H, n;
    if (L === 'utama' && B) {
      var c = V === 'cicilan', pc = B.cicilan.reduce(function (t, x) { return t + x.potong; }, 0); H = perHari(B); n = H.length;
      o.kananHtml = '<select class="w3-pilK kbBulan" data-u="kb:periode" aria-label="Bulan">' + (B.periodes || [B.periode]).map(function (q) { return '<option value="' + esc(q) + '"' + (q === B.periode ? ' selected' : '') + '>' + blnP(q) + ' ' + q.slice(0, 4) + '</option>'; }).join('') + '</select><button type="button" class="w3-bulat kbSegar" data-g="kbMuat" aria-label="Muat ulang"' + (muat ? ' disabled' : '') + '>' + W.ikon('segar') + '</button>';
      o.label = (c ? 'Cicilan HP dipotong gaji ' : 'Kasbon dipotong gaji ') + bulan(B.periode); o.angkaHtml = W.rupiah(c ? pc : B.rekap.total.potong); o.gambar = c ? 'hp' : 'dompet'; o.ikon = c ? 'pulsa' : 'kasbon';
      if (!c) { o.batang = H.map(function (x, i) { return { n: x, l: i === 0 || i === n - 1 || ((i + 1) % 7 === 0 && n - 1 - i >= 3) ? String(i + 1) : '', kini: i === n - 1 && B.hariIni.slice(0, 7) === B.periode }; }); o.batangJudul = 'Kasbon dicatat per hari, ' + bulan(B.periode); }
      return { kepala: o, naik: 1 };
    }
    if (!B && L !== 'hasil') return {};
    if ((L === 'ajuan' || L === 'acc' || L === 'bukti' || (L === 'alasan' && AL && AL.j !== 'CBATAL')) && a) return { kepala: { kecil: L === 'ajuan' ? window.WHL_ADM3D.site() : a.id, isiHtml: siapaH(a.nama, [a.untuk === 'KARYAWAN' ? 'Karyawan' + (a.jabatan ? ' ' + a.jabatan : '') : a.lambung, a.nik].filter(Boolean).join(' · ')) }, naik: 1 };
    if (L === 'catatan' && a) return { kepala: { isiHtml: siapaH(a.driver, a.lambung) }, naik: 1 };
    if ((L === 'cicilan' || L === 'lunas' || L === 'alasan') && a) return { kepala: { isiHtml: siapaH(a.driver, a.gol === 'KARYAWAN' ? 'Karyawan' + (a.jabatan ? ' ' + a.jabatan : '') : a.lambung) }, naik: 1 };
    if (L === 'fk' && F && !F.ajuan && !F.rinci) { p = F.d; return { ketik: 1, kepala: { isiHtml: deret() + '<div class="w3-untuk">' + (p.driver ? 'untuk <b>' + esc(p.driver) + '</b>' + (p.lambung ? ', ' + esc(p.lambung) : '') : 'Pilih driver dulu') + '</div>' + W.angkaBesar(p.jumlah) } }; }
    if (L === 'hasil' && HS && HS.baik) return { penuh: 1 };
    return {};
  }
  function w3() { var k = kepala(); return { isi: hal(), kepala: k.kepala, naik: k.naik, ketik: k.ketik, penuh: k.penuh }; }
  /** deret lingkaran driver: yang terakhir dicatat bulan ini. Tombol Cari = daftar semua (cari nama / lambung) */
  function deret() {
    var d = F.d, ada = {}, L2 = []; if (d.driver) { ada[d.driver] = 1; L2.push({ v: d.driver, s: d.lambung }); }
    B.kasbon.forEach(function (k) { if (L2.length < 8 && k.jenis === 'KASBON' && k.driver && !ada[k.driver]) { var x = B.driver.filter(function (y) { return y.v === k.driver; })[0]; if (x) { ada[k.driver] = 1; L2.push({ v: x.v, s: B.lambung.indexOf(x.l) > -1 ? x.l : '' }); } } });
    F.deret = L2; return W3().orang(L2.map(function (x, i) { return { nama: x.v, k: String(x.s || '').replace(/^WHL /, ''), on: x.v === d.driver, attr: 'data-g="kbOrangK:' + i + '"' }; }), 'data-g="kbOrang"');
  }
  function strukH() {
    var d = F.d, s = sebelumnya(B, d, F.lama), b = bulan(String(d.tgl).slice(0, 7));
    return s === null ? W3().struk([['Kasbon ini', rpH(d.jumlah)]], ['Dipotong gaji', esc(b)]) : W3().struk([['Kasbon sebelumnya', rpH(s)], ['Kasbon ini', rpH(d.jumlah)]], ['Total kasbon ' + b, rpH(s + d.jumlah)]);
  }
  /** angka diketuk: hanya bagian yang berubah digambar ulang (angka bergulir, struk, tombol) */
  function ubahJumlah(baru) {
    var d = F.d, lama = d.jumlah, x; d.jumlah = baru; if (salah === 'jumlah') salah = '';
    x = document.querySelector('.w3-layar .w3-angka'); if (x) W3().ubahAngka(x, lama, baru); x = document.getElementById('akStruk'); if (x) x.innerHTML = strukH(); x = document.getElementById('akSimpan'); if (x) x.textContent = teksSimpan();
    x = document.querySelector('#akK_jumlah .admNota'); if (x) x.textContent = ''; Array.prototype.forEach.call(document.querySelectorAll('.w3-layar .w3-cepatN button'), function (b) { b.classList.toggle('on', b.getAttribute('data-g') === 'kbJml:' + baru); });
  }
  function papanKetik(ev) {
    var t = ev.target; if (L !== 'fk' || !F || F.ajuan || F.rinci || sibuk || !J || !J.hidup() || (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var k = /^[0-9]$/.test(ev.key) ? ev.key : ev.key === 'Backspace' ? 'h' : ''; if (!k) return; ev.preventDefault(); ubahJumlah(W3().tekan(F.d.jumlah, k));
  }

  /* ---------- alat layar ---------- */
  function gaya() {
    if (document.getElementById('admKbGaya')) return; var s = document.createElement('style'); s.id = 'admKbGaya';
    s.textContent = '.akPil{display:flex;flex-wrap:wrap;gap:8px}.akPil button{flex:1 1 auto;min-height:48px;margin:0;border-radius:14px;border:2px solid var(--garis);background:var(--panel);color:var(--teks);font:inherit;font-weight:750;font-size:15px;line-height:1.25;padding:8px 12px;cursor:pointer;max-width:100%;overflow-wrap:anywhere}.akPil button.on{border-color:var(--utama);background:var(--panel2)}.akPil b.n{display:inline-block;min-width:20px;border-radius:99px;background:var(--panel2);font-size:13px;padding:1px 6px;margin-left:5px}.akPil b.n.ada{background:var(--merah);color:#fff}'
      + '.akTot{display:flex;justify-content:space-between;gap:12px;padding:8px 0;font-size:15px;border-top:1px solid var(--garis)}.akTot:first-child{border-top:0}.akTot b{flex:none;max-width:70%;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.akTot.besar{flex-direction:column;gap:2px}.akTot.besar b{font-size:24px;text-align:left;white-space:nowrap}.akPil.dua{display:grid;grid-template-columns:1fr 1fr}.akNom{font-size:30px;font-weight:850;line-height:1.2;font-variant-numeric:tabular-nums;margin:4px 0 2px}.akNama{font-size:20px;font-weight:800;line-height:1.3;overflow-wrap:anywhere;margin:0}.akRed{color:var(--redup);font-size:13.5px;line-height:1.5;margin:4px 0 0;overflow-wrap:anywhere}'
      + '.akAksi{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}.akAksi button{min-height:50px;margin:0}.akAksi .penuh{grid-column:1/-1}.akAksi button:only-child{grid-column:1/-1}.akMerah{color:var(--tMerah)!important}.akFoto{display:block;width:100%;max-height:340px;object-fit:contain;border-radius:14px;border:1px solid var(--garis);background:#fff;margin:0 0 10px}.akTempat{display:grid;place-items:center;width:100%;min-height:120px;border-radius:16px;border:2px dashed var(--garis);background:var(--panel2);color:var(--utama);font:inherit;font-weight:800;font-size:16px;cursor:pointer;margin:0}.akUang{display:flex;align-items:center;gap:8px}.akUang span{font-size:20px;font-weight:800}.akUang .isian{flex:1;min-width:0;font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}'
      + '.akDaftar{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}.akDaftar button{min-height:54px;margin:0;text-align:left;border-radius:14px;border:1px solid var(--garis);background:var(--panel);color:var(--teks);font:inherit;font-weight:750;font-size:15.5px;padding:8px 12px;cursor:pointer;overflow-wrap:anywhere}.akDaftar small{display:block;font-size:12.5px;font-weight:600;color:var(--redup)}.akTrip.batal{opacity:.62}.akSempit{max-width:720px;margin-left:auto;margin-right:auto}.admLapis .tUtama.akBesar{width:100%;min-height:56px;font-size:17px;margin:0 0 12px}@media(min-width:900px){.akDaftar{grid-template-columns:repeat(2,minmax(0,1fr))}}';
    document.head.appendChild(s); if (!KETIK) { KETIK = true; document.addEventListener('keydown', papanKetik); }
  }
  function tb(g, t, k, x) { return '<button type="button" class="' + (k || 'tKecil') + '" data-g="' + esc(g) + '"' + (x || '') + '>' + t + '</button>'; }
  function br(a, b, besar) { return '<div class="akTot' + (besar ? ' besar' : '') + '"><span>' + a + '</span><b>' + b + '</b></div>'; }
  function unit(l) { return esc(l).replace(/ /g, '\u00a0'); }
  function pil(D, kini, g, dua) { return '<div class="akPil' + (dua ? ' dua' : '') + '">' + D.map(function (x) { var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : x, n = Array.isArray(x) ? x[2] : undefined; return '<button type="button" aria-pressed="' + (String(v) === String(kini)) + '" class="' + (String(v) === String(kini) ? 'on' : '') + '" data-g="' + g + ':' + esc(v) + '">' + esc(t) + (n === undefined ? '' : '<b class="n' + (n && x[3] ? ' ada' : '') + '">' + n + '</b>') + '</button>'; }).join('') + '</div>'; }
  function kotak(k, label, isi) { return '<div class="kartu" id="akK_' + k + '"><h3 class="admJd">' + label + '</h3>' + isi + '<p class="admNota">' + (salah === k ? esc(pesanKolom(k)) : '') + '</p></div>'; }
  function pesanKolom(k) { return { driver: 'Pilih orangnya dari daftar.', jumlah: 'Isi jumlah rupiahnya.', bukti: 'Pasang foto bukti transfer dulu.', alasan: 'Pilih atau tulis alasannya.', barang: 'Isi merk HP-nya.', harga: 'Isi harganya.', tenor: 'Pilih berapa kali potong.', mulai: 'Pilih bulannya.', tgl: 'Isi tanggalnya.' }[k] || ''; }
  function masukan(id, u, v, o) { o = o || {}; return '<input id="' + id + '" class="isian' + (o.kap ? ' admKap' : '') + (salah === u ? ' admSalah' : '') + '" data-u="kb:' + u + '" autocomplete="off"' + (o.tgl ? ' type="date"' : o.angka ? ' inputmode="numeric"' : ' spellcheck="false"') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + ' aria-label="' + esc(o.l || '') + '" value="' + esc(v) + '" style="width:100%">'; }
  function uang(id, u, v, l) { return '<div class="akUang"><span>Rp</span>' + masukan(id, u, v ? rp(v) : '', { angka: 1, ph: '0', l: l }) + '</div>'; }
  function barisUbah(k, a, b, info) { return '<div class="admBr"><span class="t"><small>' + a + '</small><span class="n">' + (b || '-') + '</span>' + (info ? '<small style="font-weight:600;margin-top:2px">' + info + '</small>' : '') + '</span>' + tb('kbBuka:' + k, 'Ubah', 'tKecil', ' aria-label="Ubah ' + esc(a) + '"') + '</div>'; }
  function kotakPesan() { return pesan ? '<div class="admInfo ' + kls + '" role="alert">' + esc(pesan) + (bentrok ? '<br>' + tb('kbSegarkan', 'Muat ulang data', 'tKecil', ' style="margin-top:8px;min-height:44px"') : '') + '</div>' : ''; }
  function bagGalat() { return '<div class="kartu" role="alert"><b>Belum bisa dimuat</b><p style="margin:6px 0 12px;line-height:1.5">' + esc(galat) + '</p><div class="admDua">' + tb('kbUlang', 'Coba lagi') + tb('web', 'Buka versi web') + '</div></div>'; }
  function bagMuat(t) { return '<div class="kartu" aria-live="polite"><div class="kosong"><span class="putar"></span> ' + (t || 'Memuat kasbon…') + '<br><small>Bisa 5 sampai 15 detik kalau datanya baru berubah.</small></div></div>'; }
  function kosong(t) { return '<div class="kartu"><div class="kosong">' + esc(t) + '</div></div>'; }
  function gambar(atas) { J.gambar(atas); }
  function buka(l) { ARAH = ARAH || (l === L ? 'diam' : (DALAM[l] || 0) >= (DALAM[L] || 0) ? 'maju' : 'mundur'); L = l; pesan = galat = salah = ''; bentrok = false; kls = 'm'; J.masuk(); gambar(true); }
  function cari(D, id) { return (D || []).filter(function (x) { return x.id === id; })[0] || null; }

  /* ---------- memuat ---------- */
  function minta(fn, d, jadi, teks) {
    var no = ++urut; muat = teks || 'Memuat kasbon…'; galat = ''; ulangi = function () { minta(fn, d, jadi, teks); }; gambar();
    J.panggil(fn, d, 90000).then(function (h) { if (no !== urut || !J.hidup()) return; muat = ''; if (J.habisSesi(h)) return; if (!h.ok) { galat = h.pesan || 'Gagal memuat.'; return gambar(); } jadi(h); }, function (e) { if (no !== urut || !J.hidup()) return; muat = ''; galat = e.belum && /tidak dikenal/i.test(e.message) ? 'Kasbon admin di App belum dipasang di server. Pakai halaman web dulu.' : e.message; gambar(); });
  }
  function muatB(segar, jadi) { minta('kbBahan', { periode: PER, segar: !!segar }, function (h) { B = h; PER = h.periode; if (jadi) jadi(); else gambar(); }); }
  function masuk() { PER = PER || J.periode() || ''; CARI = ''; buka('utama'); if (!B || B.periode !== PER) { B = null; muatB(false); } }
  function pulang() { ARAH = ARAH || 'mundur'; R = F = AL = HS = null; buka('utama'); if (!B) muatB(false); }

  /* ---------- daftar ---------- */
  function chipA(a) { var t = a.ef === 'DISETUJUI' ? (a.hp ? 'Disetujui' : a.ada.bukti ? 'Sudah ditransfer' : 'Belum ada bukti') : a.ef === 'DITOLAK' ? 'Ditolak' : a.ef === 'BATAL' ? 'Batal' : a.ef === 'MENUNGGU PIMPINAN' ? 'Menunggu pimpinan' : a.hp ? 'Perlu ACC admin' : 'Siap ditransfer', k = a.ef === 'DISETUJUI' ? (a.hp || a.ada.bukti ? ' hijau' : ' kuning') : a.ef === 'DITOLAK' || a.ef === 'BATAL' ? ' merah' : ' kuning'; return '<span class="chip' + k + '">' + t + '</span>'; }
  var LOLOS = { kerja: function (a) { return a.ef === 'MENUNGGU ADMIN'; }, pimpinan: function (a) { return a.ef === 'MENUNGGU PIMPINAN'; }, bukti: function (a) { return !a.hp && a.ef === 'DISETUJUI' && !a.ada.bukti; }, semua: function () { return true; } };
  function siapaA(a) { return esc(a.nama) + (a.untuk === 'KARYAWAN' ? '' : a.lambung ? ' · ' + unit(a.lambung) : ''); }
  function kartuA(a) { var W = W3(), t = tahap(a), c = chipT(a), g = 'data-g="kbAjuan:' + esc(a.id) + '"'; return W.kartu({ attr: g, nama: a.nama, ket: [a.untuk === 'KARYAWAN' ? 'Karyawan' : a.lambung, a.hp ? a.barang + ', ' + a.tenor + ' kali potong' : a.alasan || 'Kasbon'].filter(Boolean).join(' · '), angkaHtml: W.rupiah(a.nominal), isiHtml: W.tahap(t.L, t.t, { gagal: t.henti }) + '<small class="akWaktu">' + esc(a.waktu) + ' · diajukan ' + esc(a.pengaju) + '</small>', lencana: c, tombol: a.ef === 'MENUNGGU ADMIN' ? { t: a.hp ? 'ACC' : 'Transfer', attr: g } : null }); }
  function namaJenis(k) { return k.jenis === 'BAYAR' ? (/^Dipotong dari uang jalan/i.test(k.ket) ? 'Sudah dipotong UJ' : 'Pengurang') : k.jenis === 'BATAL' ? 'Batal' : k.jenis === 'MENUNGGU' ? 'Menunggu pimpinan' : k.uj ? 'Potongan UJ' : 'Kasbon'; }
  function kartuK(k) { var W = W3(); return W.baris({ attr: 'data-g="kbCatatan:' + esc(k.id) + '"', nama: k.driver, ket: [k.lambung, tgl(k.tgl), k.per !== k.tgl.slice(0, 7) ? 'dipotong gaji ' + bulan(k.per) : '', String(k.ket || '').slice(0, 110)].filter(Boolean).join(' · '), kananHtml: '<span class="akKanan">' + W.rupiah(k.jumlah) + W.lencana(namaJenis(k), warnaK(k)) + '</span>' }).replace('class="w3-baris"', 'class="w3-baris' + (k.jenis === 'BATAL' ? ' batal' : '') + '"'); }
  function chipC(c) { var t = chipCT(c); return '<span class="chip' + (t[1] ? ' ' + t[1] : ' kuning') + '">' + t[0] + '</span>'; }
  function chipCT(c) { var habis = c.status === 'BERJALAN' && c.akhir && c.akhir < B.periode; return c.status === 'BATAL' ? ['Batal', 'merah'] : c.status === 'LUNAS' || habis ? ['Lunas', 'hijau'] : c.status === 'BERJALAN' ? ['Berjalan', ''] : ['Menunggu pimpinan', 'biru']; }
  function waktuC(c) { var G = cincin(c, B.periode), i = Math.max(0, G.bulan.map(function (x) { return x.st; }).lastIndexOf('kini')), a = Math.max(0, Math.min(i - 2, G.bulan.length - 5)); return W3().waktu(G.bulan.slice(a, a + 5).map(function (x) { return { t: blnP(x.per), k: W3().ribu(x.jumlah), s: x.st }; })); }
  function kartuC(c) { var W = W3(); return W.kartu({ attr: 'data-g="kbCicilan:' + esc(c.id) + '"', nama: c.driver, ket: [c.gol === 'KARYAWAN' ? 'Karyawan' : c.lambung, c.barang].filter(Boolean).join(' · '), angkaHtml: c.potong ? W.rupiah(c.potong) : '', isiHtml: '<small class="akWaktu" style="margin:0 0 8px">' + (c.potong ? 'Dipotong bulan ini, ke ' + c.ke + ' dari ' + c.n : 'Tidak dipotong bulan ini') + ' · sisa Rp ' + rp(c.sisa) + '</small>' + (c.jadwal && c.jadwal.length ? waktuC(c) : ''), lencana: chipCT(c) }); }
  function cocok(t) { var q = norm(CARI); return !q || norm(t).indexOf(q) > -1; }
  function isiDaftar() {
    var D; if (V === 'ajuan') { D = B.ajuan.filter(LOLOS[SR]).filter(function (a) { return cocok([a.nama, a.id, a.lambung, a.pengaju, a.alasan, a.barang].join(' ')); }); return D.length ? D.slice(0, 80).map(kartuA).join('') : kosong(CARI ? 'Tidak ada yang cocok.' : SR === 'kerja' ? 'Tidak ada ajuan yang perlu diproses.' : 'Tidak ada ajuan di sini.'); }
    if (V === 'kasbon') { D = B.kasbon.filter(function (k) { return cocok([k.driver, k.lambung, k.ket, k.jumlah].join(' ')); }); return D.length ? D.slice(0, 150).map(kartuK).join('') : kosong(CARI ? 'Tidak ada yang cocok.' : 'Belum ada kasbon bulan ini.'); }
    if (V === 'rekap') { D = B.rekap.driver.filter(function (x) { return cocok(x.driver); }); return D.length ? D.map(function (x) { return W3().baris({ nama: x.driver, ket: [['Kasbon', x.kasbon], ['Retur', x.retur], ['Potongan UJ', x.uj], ['Sudah dikurangi', -x.bayar]].filter(function (y) { return y[1]; }).map(function (y) { return y[0] + ' ' + (y[1] < 0 ? '−' : '') + rp(Math.abs(y[1])); }).join(' · '), kananHtml: rpH(x.potong) }); }).join('') : kosong('Belum ada kasbon bulan ini.'); }
    D = B.cicilan.filter(function (c) { return SC === 'semua' || c.status === 'BERJALAN' || c.status === 'MENUNGGU ACC PIMPINAN'; }).filter(function (c) { return cocok([c.driver, c.barang, c.lambung, c.catatan, c.jabatan].join(' ')); }); return D.length ? D.slice(0, 150).map(kartuC).join('') : kosong(CARI ? 'Tidak ada yang cocok.' : 'Belum ada cicilan HP.');
  }
  function kotakCari(t) { return '<input class="isian" type="search" data-u="kb:cari" placeholder="' + t + '" aria-label="' + t + '" autocomplete="off" value="' + esc(CARI) + '" style="width:100%;margin:12px 0">'; }
  function halUtama() {
    if (!B) return galat ? bagGalat() : bagMuat(); var W = W3(), nK = B.ajuan.filter(LOLOS.kerja).length, nB = B.ajuan.filter(LOLOS.bukti).length, T = B.rekap.total, potC = { d: 0, k: 0 }, h, isi;
    B.cicilan.forEach(function (c) { potC[c.gol === 'KARYAWAN' ? 'k' : 'd'] += c.potong; });
    h = W.tab([{ t: 'Ajuan', n: nK || '', attr: 'data-g="kbTab:ajuan"' }, { t: 'Kasbon', attr: 'data-g="kbTab:kasbon"' }, { t: 'Cicilan HP', attr: 'data-g="kbTab:cicilan"' }], V === 'ajuan' ? 0 : V === 'cicilan' ? 2 : 1) + (galat ? bagGalat() : '');
    var tutup = B.tutup && V !== 'ajuan' ? W.pesan('awas', 'Gaji ' + bulan(B.periode) + ' sudah tutup buku', 'Catatan yang sudah dipotong tidak bisa diubah.') : '';
    if (V === 'ajuan') isi = W.chip([{ t: 'Perlu diproses', n: nK, on: SR === 'kerja', attr: 'data-g="kbSaring:kerja"' }, { t: 'Belum ada bukti', n: nB, on: SR === 'bukti', attr: 'data-g="kbSaring:bukti"' }, { t: 'Menunggu pimpinan', n: B.ajuan.filter(LOLOS.pimpinan).length, on: SR === 'pimpinan', attr: 'data-g="kbSaring:pimpinan"' }, { t: 'Semua', on: SR === 'semua', attr: 'data-g="kbSaring:semua"' }]) + kotakCari('Cari nama, lambung, nomor ajuan') + '<div class="admDaftar" id="akDaftar">' + isiDaftar() + '</div>';
    else if (V === 'cicilan') isi = tutup + '<div class="w3-kotak" data-w3u>' + br('Dipotong dari gaji driver', rpH(potC.d)) + (potC.k ? br('Dipotong dari gaji karyawan', rpH(potC.k)) : '') + br('Sisa semua cicilan sesudahnya', rpH(B.cicilan.reduce(function (a, c) { return a + c.sisa; }, 0))) + '</div>' + W.chip([{ t: 'Berjalan', on: SC === 'jalan', attr: 'data-g="kbSaringC:jalan"' }, { t: 'Termasuk lunas dan batal', on: SC === 'semua', attr: 'data-g="kbSaringC:semua"' }]) + kotakCari('Cari nama atau HP') + '<div class="admDaftar" id="akDaftar">' + isiDaftar() + '</div>';
    else isi = tutup + '<div class="w3-kotak" data-w3u>' + br('Kasbon', rpH(T.kasbon)) + (T.retur ? br('Kasbon dari retur', rpH(T.retur)) : '') + (T.uj ? br('Potongan uang jalan', rpH(T.uj)) : '') + (T.bayar ? br('Sudah dikurangi (dipotong dari uang jalan)', '− ' + rpH(T.bayar)) : '') + (B.terbawa && B.terbawa.total ? br('Sisa terbawa dari ' + bulan(B.terbawa.dari), rpH(B.terbawa.total)) : '') + '</div>' + W.chip([{ t: 'Per catatan', on: V === 'kasbon', attr: 'data-g="kbTab:kasbon"' }, { t: 'Per driver', on: V === 'rekap', attr: 'data-g="kbTab:rekap"' }]) + kotakCari('Cari driver, lambung, keterangan') + '<div class="admDaftar" id="akDaftar">' + isiDaftar() + '</div>';
    return h + '<div class="w3-kubus"><div>' + isi + '</div></div><div class="admBawah">' + (V === 'cicilan' ? tb('kbCicilanBaru', 'Cicilan HP baru', 'tUtama') : tb('kbBaru', W.gambar('koin', '') + '<span>Catat kasbon</span>', 'tUtama')) + '</div>';
  }
  /* ---------- rincian ---------- */
  function lampiran(a) { return [['bukti', 'Bukti transfer'], ['pdf', 'Surat PDF'], ['fotodriver', 'Foto driver'], ['foto', 'Foto nota'], ['ttd', 'Tanda tangan']].filter(function (x) { return a.ada[x[0]]; }).map(function (x) { return tb('kbLampiran:' + x[0], x[1]); }).join(''); }
  function kepalaA(a) { return '<div class="w3-kotak w3-nominal" data-w3u><small>' + (a.hp ? 'Cicilan HP yang diajukan' : 'Jumlah yang diajukan') + '</small>' + rpH(a.nominal) + '<p>' + (a.hp ? esc(a.barang) + '. ' + a.tenor + ' kali potong Rp ' + rp(a.perBulan) : esc(a.alasan)) + '</p>' + (!a.hp && a.rekNo ? '<p class="akRek" style="margin-top:6px">Transfer ke <b>' + esc(a.rekBank) + '</b> <b style="letter-spacing:.5px;user-select:all">' + esc(a.rekNo) + '</b></p>' : '') + '</div>'; } /* kasbon-rekening-mtb-20des */
  function halAjuan() {
    var a = R, t = tahap(a), h = kepalaA(a) + '<div class="w3-kotak" data-w3u>' + W3().tahap(t.L, t.t, { gagal: t.henti }) + '<p class="w3-ket">Diajukan ' + esc(a.pengaju) + ', ' + esc(a.waktu) + '</p></div>', ad = a.ef === 'MENUNGGU ADMIN', pm = a.ef === 'MENUNGGU PIMPINAN', sj = a.ef === 'DISETUJUI';
    h += kotakPesan() + (pm ? '<div class="admInfo k">' + (a.hp ? 'Sudah di-ACC admin, menunggu ACC pimpinan di menu Kasbon. Belum dipotong.' : 'Menunggu ACC pimpinan di menu Kasbon. Jangan transfer dulu.' + (a.alasanPimpinan ? ' Sebabnya: ' + esc(window.WHL_SISA ? window.WHL_SISA.rapi(a.alasanPimpinan) : a.alasanPimpinan) + '.' : '')) + '</div>' : '') + (sj && !a.hp && !a.ada.bukti ? '<div class="admInfo k">Sudah dicatat, tapi bukti transfernya belum ada.</div>' : '');
    h += '<div class="kartu">' + br('Nomor', esc(a.id)) + br('Status', chipA(a)) + br('Diajukan', esc(a.pengaju) + '<br>' + esc(a.waktu)) + (a.sisaGaji == null ? '' : br('Sisa gaji saat diajukan', '<span' + (a.sisaGaji < B.batas ? ' class="akMerah"' : '') + '>' + (a.sisaGaji === 0 ? 'Sudah habis' : window.WHL_SISA ? window.WHL_SISA.rp(a.sisaGaji) : 'Rp ' + rp(a.sisaGaji)) + '</span>')) + (a.hp ? br('Mulai potong', bulan(a.mulai)) : '') + (a.accPimpinan ? br('ACC pimpinan', esc(a.accPimpinan) + '<br>' + esc(a.accPimpinanWaktu)) : '') + (a.accAdmin ? br('ACC admin', esc(a.accAdmin) + '<br>' + esc(a.accAdminWaktu)) : '') + (a.ditolakOleh ? br('Ditolak', esc(a.ditolakOleh) + '<br>' + esc(a.alasanTolak)) : '') + (a.batalOleh ? br('Dibatalkan', esc(a.batalOleh) + '<br>' + esc(a.alasanBatal)) : '') + '</div>';
    var lm = lampiran(a); if (lm) h += '<div class="akAksi">' + lm + '</div>';
    h += '<div class="akAksi">' + (sj && !a.hp ? tb('kbGantiBukti', a.ada.bukti ? 'Salah foto? Ganti bukti' : 'Pasang bukti transfer', 'tKecil penuh') : '') + (a.bisaPulih ? tb('kbPulihAjuan', sibuk ? 'Memulihkan…' : a.ef === 'DITOLAK' ? 'Urungkan tolak' : 'Urungkan batal', 'tKecil penuh') : '') + (ad || pm ? tb('kbAlasan:TOLAK', 'Tolak', 'tKecil akMerah') : '') + (!a.hp && sj ? tb('kbAlasan:BATAL', 'Batalkan kasbon ini', 'tKecil penuh akMerah') : '') + '</div>';
    return '<div class="akSempit">' + h + '</div>' + (ad ? '<div class="admBawah">' + tb('kbAcc', a.hp ? 'ACC, teruskan ke pimpinan' : 'ACC dan pasang bukti transfer', 'tUtama') + '</div>' : '');
  }
  function terkunci(per) { return (B.tutupBulan || []).indexOf(per) > -1; }
  function halCatatan() {
    var k = R, kc = terkunci(k.per), h = '<div class="w3-kotak w3-nominal" data-w3u><small>' + namaJenis(k) + ' · ' + tgl(k.tgl) + '</small>' + rpH(k.jumlah) + '</div>' + kotakPesan();
    h += '<div class="kartu">' + br('Lambung', esc(k.lambung || '-')) + br(k.jenis === 'BAYAR' ? 'Mengurangi potongan' : 'Dipotong dari gaji', k.jenis === 'BATAL' ? 'Tidak dihitung' : bulan(k.per)) + br('Keterangan', esc(k.ket || '-')) + '</div>';
    if (kc) return '<div class="akSempit">' + h + '<div class="admInfo k">Gaji ' + bulan(k.per) + ' sudah tutup buku, jadi catatan ini tidak bisa diubah. Kalau salah, bicarakan dulu dengan pimpinan.</div></div>';
    if (k.jenis === 'BAYAR') return '<div class="akSempit">' + h + '<div class="admInfo">Catatan pengurang dari GASPOL atau halaman web. Di sini cuma dilihat.</div></div>';
    if (k.ajuan) h += '<div class="akAksi">' + tb('kbKeAjuan:' + k.ajuan, 'Buka ajuannya', 'tKecil penuh') + (k.jenis === 'KASBON' ? tb('kbUbah', 'Ganti tanggal', 'tKecil penuh') : '') + '</div><p class="admUji">Dari ajuan ' + esc(k.ajuan) + '. Ganti bukti atau batalkan lewat ajuannya, supaya pengaju ikut diberi tahu.</p>';
    else h += '<div class="akAksi">' + (k.jenis === 'BATAL' ? tb('kbPulih', 'Pulihkan', 'tKecil penuh') : k.jenis !== 'KASBON' ? '' : tb('kbUbah', 'Ubah') + tb('kbBatal', sibuk ? 'Membatalkan…' : 'Batalkan', 'tKecil akMerah', sibuk ? ' disabled' : '')) + '</div>';
    return '<div class="akSempit">' + h + '</div>';
  }
  function halCicilan() {
    var c = R, G = cincin(c, B.periode), h = '<div class="w3-kotak w3-cicil" data-w3u><div class="atasC">' + W3().cincin({ isi: G.ke, dari: G.n, ket: 'kali potong' }) + W3().gambar('hp', '', 'pulsa') + '</div><div class="tx"><b>' + esc(c.barang) + '</b><small>' + (c.potong ? 'Potongan ke ' + c.ke + ' dari ' + c.n + ' di ' + bulan(B.periode) : 'Tidak dipotong di ' + bulan(B.periode)) + '</small></div><p style="margin-top:6px">Sisa ' + rpH(c.sisa) + ' <small class="akRed">sesudah potongan ' + bulan(B.periode) + '</small></p>' + (G.n ? waktuC(c) : '') + '</div>' + kotakPesan();
    h += '<div class="kartu">' + br('Status', chipC(c)) + br('Harga', 'Rp ' + rp(c.harga)) + (c.dp ? br('DP', 'Rp ' + rp(c.dp)) : '') + (c.lunasPer ? br('Lunas di', bulan(c.lunasPer) + (c.caraLunas === 'TUNAI' ? ', tunai' : ', potong gaji')) : '') + (c.alasan ? br('Catatan', esc(c.alasan)) : '') + (c.catatan ? br('Keterangan', esc(c.catatan)) : '') + '</div>';
    if (c.jadwal && c.jadwal.length) h += '<div class="kartu"><h3 class="admJd">Jadwal potong gaji</h3>' + c.jadwal.map(function (j, i) { return br((i + 1) + '. ' + bulan(j[0]) + (terkunci(j[0]) ? ' (sudah tutup buku)' : ''), 'Rp ' + rp(j[1])); }).join('') + '</div>';
    h += '<div class="akAksi">' + (c.foto ? tb('kbLampiranC', 'Foto nota') : '') + (c.ajuan ? tb('kbKeAjuan:' + c.ajuan, 'Buka ajuannya') : '') + (c.status === 'BERJALAN' ? tb('kbUbahC', 'Ubah') + tb('kbLunas', 'Tandai lunas') + tb('kbAlasan:CBATAL', 'Batalkan, salah input', 'tKecil akMerah penuh') : '') + (c.bisaPulih ? tb('kbPulihC', sibuk ? 'Memulihkan…' : c.status === 'LUNAS' ? 'Urungkan lunas' : 'Urungkan batal', 'tKecil penuh') : '') + '</div>';
    return '<div class="akSempit">' + h + '</div>';
  }

  /* ---------- pilih orang (cari, bukan ketik) ---------- */
  function pilihOrang(judul, D, jadi, batal) { PL = { judul: judul, D: D, jadi: jadi, cari: '', dari: L, batal: batal }; buka('pilih'); }
  function isiPilih() { var q = norm(PL.cari), M = PL.D.filter(function (x) { return !q || norm(x.v + ' ' + (x.s || '')).indexOf(q) > -1; }); return M.length ? M.slice(0, 80).map(function (x) { return W3().baris({ attr: 'data-g="kbAmbil:' + PL.D.indexOf(x) + '"', nama: x.v, ket: x.s || '' }); }).join('') + (M.length > 80 ? '<p class="admUji">' + (M.length - 80) + ' lagi, ketik untuk mencari.</p>' : '') : '<p class="admUji">Tidak ada yang cocok. Nama di luar daftar tidak bisa dipakai.</p>'; }
  function halPilih() { return '<input class="isian" type="search" id="akCari" data-u="kb:pilih" placeholder="Cari nama atau lambung" aria-label="Cari nama atau lambung" autocomplete="off" value="' + esc(PL.cari) + '" style="width:100%;margin-bottom:12px"><div class="akDaftar" id="akPilih">' + isiPilih() + '</div>'; }
  function daftarDriver() { return B.driver.map(function (x) { return { v: x.v, s: B.lambung.indexOf(x.l) > -1 ? x.l : '' }; }); } /* unit yang sudah keluar dari daftar ditolak server, jadi tidak diisikan */
  function daftarStaf() { return B.staf.map(function (x) { return { v: x.nama, s: [x.bagian, x.id].filter(Boolean).join(' · ') }; }); }
  function pilihDriver(batal) { pilihOrang('Pilih driver', daftarDriver(), function (x) { F.d.driver = x.v; F.d.lambung = x.s || ''; buka(F.l); }, batal); }

  /* ---------- foto ---------- */
  function ambilFoto() {
    var f = F, i = document.createElement('input'); if (sibuk || f.baca) return; i.type = 'file'; i.accept = 'image/*'; i.id = 'akBerkas'; i.style.display = 'none'; document.body.appendChild(i);
    i.addEventListener('change', function () { var b = i.files && i.files[0]; i.remove(); if (!b || F !== f || !J.hidup()) return; f.baca = true; pesan = ''; gambar(); kecilkan(b, f.l === 'fc' ? 1600 : 1000, f.l === 'fc' ? 0.8 : 0.6).then(function (d) { f.baca = false; if (F !== f || !J.hidup()) return; f.foto = d; salah = ''; gambar(); }, function (e) { f.baca = false; if (F !== f || !J.hidup()) return; pesan = e.message; gambar(true); }); }); i.click();
  }
  function kotakFoto(judul, k, kosongT) { return '<div id="akK_' + k + '" style="margin-bottom:14px">' + (F.baca ? '<div class="kartu"><div class="kosong"><span class="putar"></span> Menyiapkan foto…</div></div>' : W3().bukti({ judul: F.foto ? judul : kosongT, src: F.foto, attr: 'data-g="kbFoto"', attrHapus: 'data-g="kbFotoHapus"' })) + '<p class="admNota">' + (salah === k ? esc(pesanKolom(k)) : '') + '</p></div>'; }
  /* ---------- form kasbon ---------- */
  function mulai(l, o) { F = Object.assign({ l: l, d: {}, buka: {}, foto: '', baca: false }, o); cid = kirimT = ''; sibuk = false; buang = 0; awal = JSON.stringify([F.d, F.foto]); }
  function berubah() { return !!F && JSON.stringify([F.d, F.foto]) !== awal; }
  /* driver-baru-mtb-22des: MURATARA - daftar driver disegarkan di belakang tiap form kasbon baru dibuka */
  window.addEventListener('whl-driver-ubah', function () { if (!L) B = null; });
  function segarDriver() { var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); if (!s || s.kode !== 'MTB') return; J.panggil('kbBahan', { periode: PER }, 90000).then(function (h) { if (h && h.ok && B && B.periode === h.periode && Array.isArray(h.driver)) B.driver = h.driver; }, function () { /* daftar lama */ }); }
  function formBaru() { segarDriver(); mulai('fk', { d: { tgl: B.hariIni, driver: '', lambung: '', jumlah: 0, ket: '' } }); if (B.kasbon.some(function (k) { return k.jenis === 'KASBON' && k.driver; })) return buka('fk'); L = 'utama'; pilihDriver(true); } /* ada driver terakhir: lingkaran + Cari; belum ada: langsung daftar cari */
  function formUbah(k, pulih) { mulai('fk', { id: k.id, sidik: k.sidik, pulih: pulih, ajuan: k.ajuan, lama: k, d: { tgl: k.tgl, driver: k.driver, lambung: k.lambung, jumlah: k.jumlah, ket: k.ket } }); buka('fk'); }
  function teksSimpan() { var d = F.d; return sibuk ? 'Menyimpan…' : F.pulih ? 'Pulihkan' : F.id ? 'Simpan perubahan' : 'Simpan kasbon' + (d.jumlah ? ' Rp ' + rp(d.jumlah) : ''); }
  function halFk() {
    var d = F.d, aj = F.ajuan, h = kotakPesan(), bt = F.buka.tgl || aj, W = W3(), kd = '<p class="admNota" id="akK_driver">' + (salah === 'driver' ? pesanKolom('driver') : '') + '</p>';
    if (!aj && !F.rinci) return h + kd + '<div id="akK_jumlah">' + W.cepat([100000, 200000, 300000, 500000], d.jumlah, function (n) { return 'data-g="kbJml:' + n + '"'; }) + '<p class="admNota">' + (salah === 'jumlah' ? pesanKolom('jumlah') : '') + '</p></div><div class="tmpStruk" id="akStruk">' + strukH() + '</div><button type="button" class="w3-ringkas" data-g="kbRinci"><span>' + esc([tgl(d.tgl), d.lambung, d.ket || 'tanpa keterangan'].filter(Boolean).join(' · ')) + '</span><b>Ubah</b></button>' + W.papan(function (k) { return 'data-g="kbAng:' + k + '"'; }) + '<div class="admBawah">' + tb('kbSimpan', teksSimpan(), 'tUtama', (sibuk ? ' disabled' : '') + ' id="akSimpan"') + '</div>';
    h += '<div class="kartu" id="akK_driver"><div class="admBr"><span class="t"><small>Driver</small><span class="n">' + esc(d.driver || 'Belum dipilih') + '</span>' + (d.lambung ? '<small style="margin-top:2px">' + esc(d.lambung) + '</small>' : '') + '</span>' + (aj ? '' : tb('kbOrang', 'Ganti')) + '</div><p class="admNota">' + (salah === 'driver' ? pesanKolom('driver') : '') + '</p></div>';
    if (!aj) h += kotak('jumlah', 'Jumlah', uang('akJml', 'jumlah', d.jumlah, 'Jumlah rupiah'));
    else h += '<div class="w3-kotak w3-nominal">' + '<small>Jumlah</small>' + rpH(d.jumlah) + '</div><div class="admInfo">Dari ajuan ' + esc(aj) + ', jadi yang bisa diganti cuma tanggalnya.</div>';
    h += kotak('tgl', 'Tanggal', masukan('akTgl', 'tgl', d.tgl, { tgl: 1, l: 'Tanggal' })) + (aj ? '' : kotak('lambung', 'Lambung', '<select class="isian" data-u="kb:lambung" aria-label="Lambung" style="width:100%"><option value=""></option>' + (d.lambung && B.lambung.indexOf(d.lambung) < 0 ? [d.lambung] : []).concat(B.lambung).map(function (x) { return '<option' + (x === d.lambung ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>') + kotak('ket', 'Keterangan', masukan('akKet', 'ket', d.ket, { ph: 'Untuk apa', l: 'Keterangan' })));
    if (!bt && !aj) h += '';
    return '<div class="akSempit">' + h + (aj ? '' : tb('kbRinciTutup', 'Selesai, kembali ke angka', 'tKecil', ' style="width:100%;margin-bottom:12px"')) + '</div><div class="admBawah">' + tb('kbSimpan', teksSimpan(), 'tUtama', (sibuk ? ' disabled' : '') + ' id="akSimpan"') + '</div>';
  }
  function simpanFk() {
    var d = F.d, f = F, l = F.lama, pr = B.periodes || []; salah = !d.driver ? 'driver' : !(d.jumlah > 0) ? 'jumlah' : !d.tgl ? 'tgl' : ''; if (salah) { if (salah === 'tgl') F.rinci = 1; if (window.WHL_RASA && WHL_RASA.bunyi) try { WHL_RASA.bunyi('gagal'); } catch (e) { /* */ } gambar(); return keAtas(salah); }
    var p = { data: { tgl: d.tgl, driver: d.driver, lambung: d.lambung, jumlah: d.jumlah, ket: d.ket } }; if (f.id) { p.id = f.id; p.sidik = f.sidik; } if (f.pulih) p.pulih = true;
    kirim('kbKasbon', p, function (h) {
      if (pr.indexOf(d.tgl.slice(0, 7)) > -1) PER = d.tgl.slice(0, 7); /* Lihat & Urungkan mencari di bulan catatannya */
      keSheet('kasbon', h.id); hasil({ judul: f.pulih ? 'Catatan dipulihkan' : f.id ? 'Perubahan tersimpan' : 'Kasbon tersimpan', siapa: d.driver, nom: d.jumlah, teks: d.lambung || '', rinci: [['Tanggal', esc(tgl(d.tgl))], ['Dipotong gaji', esc(bulan(d.tgl.slice(0, 7)))]].concat(d.ket ? [['Keterangan', esc(d.ket)]] : []), total: { driver: d.driver, per: d.tgl.slice(0, 7) }, struk: 1, peringatan: h.peringatan, lihat: 'kasbon:' + h.id, lagi: !f.id,
        urung: f.id && !f.pulih ? { t: 'Kembalikan seperti semula', dari: 'kasbon', id: h.id, fn: 'kbKasbon', d: { data: { tgl: l.tgl, driver: l.driver, lambung: l.lambung, jumlah: l.jumlah, ket: l.ket } }, judul: 'Dikembalikan seperti semula' } : null });
    });
  }
  function batalFk() {
    var k = R; J.tanya({ judul: 'Batalkan ' + namaJenis(k).toLowerCase() + ' ini?', isi: [k.driver + ', Rp ' + rp(k.jumlah) + ', ' + tgl(k.tgl), 'Tidak dihitung lagi di gaji. Barisnya tetap ada dan bisa dipulihkan.'], teksYa: 'Ya, batalkan', ya: function () {
      kirim('kbKasbon', { id: k.id, sidik: k.sidik, batal: true }, function (h) { hasil({ judul: 'Catatan dibatalkan', siapa: k.driver, nom: k.jumlah, teks: namaJenis(k) + ' ' + tgl(k.tgl) + ' tidak dihitung lagi.', peringatan: h.peringatan, urung: { t: 'Urungkan, pulihkan lagi', dari: 'kasbon', id: k.id, fn: 'kbKasbon', d: { pulih: true, data: { tgl: k.tgl, driver: k.driver, lambung: k.lambung, jumlah: k.jumlah, ket: k.ket } }, judul: 'Catatan dipulihkan' } }); });
    } });
  }

  /* ---------- ACC, bukti, alasan ---------- */
  function bulanPilih(mulaiP, n) { var D = [], p = mulaiP, i; for (i = 0; i < 24 && D.length < n; i++, p = geser(p, 1)) if (!terkunci(p)) D.push([p, bulan(p)]); return D; }
  function formAcc() { var a = R; mulai('acc', { d: a.hp ? { mulai: terkunci(a.mulai) || !a.mulai ? bulanPilih(B.hariIni.slice(0, 7), 1)[0][0] : a.mulai } : { tgl: B.hariIni } }); buka('acc'); }
  function halAcc() {
    var a = R, d = F.d, gb = F.l === 'bukti', D, h = kepalaA(a) + kotakPesan();
    if (a.hp) { D = bulanPilih(B.hariIni.slice(0, 7), 4); if (!D.some(function (x) { return x[0] === d.mulai; })) D.unshift([d.mulai, bulan(d.mulai)]); h += kotak('mulai', 'Mulai potong gaji', pil(D, d.mulai, 'kbMulai')) + '<div class="admInfo">Sesudah ini ajuan menunggu ACC pimpinan di menu Kasbon. Baru dipotong sesudah di-ACC.</div>'; }
    else {
      if (gb && a.ada.bukti) h += '<div class="admInfo">Foto baru menggantikan bukti yang lama. File lamanya tetap tersimpan di Drive.</div>'; h += kotakFoto('Bukti transfer', 'bukti', 'Pasang foto atau tangkapan layar');
      if (!gb) h += F.buka.tgl ? kotak('tgl', 'Tanggal transfer', masukan('akTgl', 'tgl', d.tgl, { tgl: 1, l: 'Tanggal transfer' })) : '<div class="kartu">' + barisUbah('tgl', 'Tanggal transfer', tgl(d.tgl), 'Dipotong gaji ' + bulan(d.tgl.slice(0, 7))) + '</div>';
      if (!gb) h += '<div class="admInfo k">Cocokkan nama dan nominal di foto dengan yang di atas sebelum ACC.</div>';
    }
    return '<div class="akSempit">' + h + '</div><div class="admBawah">' + tb('kbAccYa', sibuk ? 'Menyimpan…' : gb ? 'Simpan bukti' : a.hp ? 'ACC, teruskan ke pimpinan' : 'ACC, Rp ' + rp(a.nominal) + ' sudah ditransfer', 'tUtama', sibuk ? ' disabled' : '') + '</div>';
  }
  function kirimAcc() {
    var a = R, f = F, gb = f.l === 'bukti', p = { id: a.id, sidik: a.sidik, aksi: gb ? 'BUKTI' : 'ACC' }; salah = a.hp ? (f.d.mulai ? '' : 'mulai') : !f.foto ? 'bukti' : !gb && !f.d.tgl ? 'tgl' : ''; if (salah) { if (salah === 'tgl') f.buka.tgl = 1; gambar(); return keAtas(salah); }
    if (a.hp) p.mulai = f.d.mulai; else { p.bukti = f.foto; if (!gb) p.tgl = f.d.tgl; }
    kirim('kbAjuan', p, function (h) { if (!gb && !a.hp) keSheet('ajuan', a.id); hasil({ judul: gb ? 'Bukti transfer tersimpan' : a.hp ? 'Sudah di-ACC admin' : 'Kasbon tercatat', siapa: a.nama, nom: a.nominal, teks: a.id + (gb ? '' : a.hp ? '. Sekarang menunggu ACC pimpinan.' : '. Dipotong gaji ' + bulan(f.d.tgl.slice(0, 7)) + '.'), peringatan: h.peringatan, lihat: 'ajuan:' + a.id, tLihat: 'Lihat ajuan (ganti bukti atau batalkan)' }); });
  }
  function bukaAlasan(j) { AL = { j: j, v: '', lain: '', buka: false }; kirimT = ''; buka('alasan'); }
  function halAlasan() {
    var c = AL.j === 'CBATAL', x = R, tf = AL.j === 'BATAL' && x.ef === 'DISETUJUI', h = c ? '<div class="kartu"><p class="akNama">' + esc(x.driver) + '</p><div class="akNom">Rp ' + rp(x.pokok) + '</div><p class="akRed">' + esc(x.barang) + '</p></div>' : kepalaA(x);
    h += kotakPesan() + (tf ? '<div class="admInfo m"><b>Kasbon ini sudah ditransfer.</b> Dibatalkan berarti tidak dipotong dari gaji.</div>' : '');
    h += kotak('alasan', 'Alasan', pil(ALASAN[AL.j], AL.buka ? '' : AL.v, 'kbPilihAlasan') + '<div class="akPil" style="margin-top:8px"><button type="button" class="' + (AL.buka ? 'on' : '') + '" data-g="kbAlasanLain">Tulis sendiri</button></div>' + (AL.buka ? '<div style="margin-top:10px">' + masukan('akAls', 'alasan', AL.lain, { l: 'Alasan' }) + '</div>' : ''));
    h += '<p class="admUji">' + (c ? 'Barisnya tetap ada. Kalau keliru, bisa diurungkan sebelum bulannya tutup buku.' : 'Pengaju diberi tahu. Kalau keliru, bisa diurungkan dari ajuan ini.') + '</p>';
    return '<div class="akSempit">' + h + '</div><div class="admBawah">' + tb('kbAlasanYa', sibuk ? 'Menyimpan…' : AL.j === 'TOLAK' ? 'Tolak ajuan' : c ? 'Batalkan cicilan' : 'Batalkan kasbon', 'tUtama', sibuk ? ' disabled' : '') + '</div>';
  }
  function kirimAlasan() {
    var x = R, c = AL.j === 'CBATAL', t = String(AL.buka ? AL.lain : AL.v).trim(), j = AL.j; if (!t) { salah = 'alasan'; gambar(); return keAtas('alasan'); } salah = '';
    kirim(c ? 'kbCicilan' : 'kbAjuan', { id: x.id, sidik: x.sidik, aksi: c ? 'BATAL' : j, alasan: t }, function (h) { hasil({ judul: j === 'TOLAK' ? 'Ajuan ditolak' : c ? 'Cicilan dibatalkan' : 'Kasbon dibatalkan', siapa: c ? x.driver : x.nama, nom: c ? x.pokok : x.nominal, teks: 'Alasan: ' + t, peringatan: h.peringatan, urung: c && x.ajuan ? null : { t: j === 'TOLAK' ? 'Urungkan tolak' : 'Urungkan batal', dari: c ? 'cicilan' : 'ajuan', id: x.id, fn: c ? 'kbCicilan' : 'kbAjuan', d: { aksi: 'PULIH' }, judul: 'Sudah diurungkan' } }); });
  }

  /* ---------- cicilan HP ---------- */
  function formCicilan(c) { mulai('fc', c ? { id: c.id, sidik: c.sidik, lama: c, d: dataC(c) } : { d: { tgl: B.hariIni, gol: 'DRIVER', driver: '', lambung: '', nrp: '', jabatan: '', barang: '', harga: 0, dp: 0, tenor: 0, perBulan: 0, mulai: bulanPilih(B.hariIni.slice(0, 7), 1)[0][0], catatan: '' } }); buka('fc'); }
  function dataC(c) { return { tgl: c.tgl, gol: c.gol, driver: c.driver, lambung: c.lambung, nrp: c.nrp, jabatan: c.jabatan, barang: c.barang, harga: c.harga, dp: c.dp, tenor: c.tenor, perBulan: c.perBulan, mulai: c.mulai, catatan: c.catatan }; }
  function isiRencana() { var d = F.d, r; if (!(d.harga > 0) || !(d.tenor >= 1) || d.dp >= d.harga) return '<p class="admUji" style="margin:0">Isi harga dan berapa kali potong, jadwalnya muncul di sini.</p>'; r = rencana(d.harga - d.dp, d.tenor, d.perBulan); return r.jadwal.map(function (a, i) { return br((i + 1) + '. ' + bulan(geser(d.mulai, i)), 'Rp ' + rp(a)); }).join('') + (r.per * d.tenor < d.harga - d.dp ? '<p class="admNota">Potongan per bulan belum menutup harganya.</p>' : ''); }
  function halFc() {
    var d = F.d, st = d.gol === 'KARYAWAN', D = bulanPilih(B.hariIni.slice(0, 7), 4), h = kotakPesan(); if (!D.some(function (x) { return x[0] === d.mulai; })) D.unshift([d.mulai, bulan(d.mulai)]);
    h += '<div class="kartu" id="akK_driver">' + pil([['DRIVER', 'Driver'], ['KARYAWAN', 'Karyawan']], d.gol, 'kbGol') + (st && !B.staf.length ? '<div style="margin-top:10px">' + masukan('akStaf', 'driver', d.driver, { kap: 1, ph: 'Nama lengkap karyawan', l: 'Nama karyawan' }) + '</div><div style="margin-top:8px">' + masukan('akJab', 'jabatan', d.jabatan, { kap: 1, ph: 'Jabatan', l: 'Jabatan' }) + '</div>' /* MURATARA belum punya daftar karyawan */ : '<div class="admBr" style="margin-top:8px"><span class="t"><small>' + (st ? 'Karyawan' : 'Driver') + '</small><span class="n">' + esc(d.driver || 'Belum dipilih') + '</span>' + (d.driver ? '<small style="margin-top:2px">' + esc(st ? d.jabatan : d.lambung) + '</small>' : '') + '</span>' + tb('kbOrangC', d.driver ? 'Ganti' : 'Pilih') + '</div>') + '<p class="admNota">' + (salah === 'driver' ? pesanKolom('driver') : '') + '</p></div>';
    h += kotak('barang', 'Merk dan tipe HP', masukan('akBrg', 'barang', d.barang, { kap: 1, ph: 'mis. SAMSUNG A07 128GB', l: 'Merk dan tipe HP' })) + kotak('harga', 'Harga', uang('akHarga', 'harga', d.harga, 'Harga') + (F.buka.dp || d.dp ? '<label class="admLb" for="akDp" style="margin-top:12px">DP yang sudah dibayar</label>' + uang('akDp', 'dp', d.dp, 'DP') : tb('kbBuka:dp', 'Ada DP', 'tKecil', ' style="margin-top:10px;min-height:44px"')));
    h += kotak('tenor', 'Berapa kali potong gaji', pil((st ? [1, 2, 3, 4, 5, 6] : [1, 2, 3]).concat(d.tenor > (st ? 6 : 3) ? [d.tenor] : []).map(function (x) { return [x, x + ' kali']; }), d.tenor, 'kbTenor')) + kotak('mulai', 'Mulai potong', pil(D, d.mulai, 'kbMulai'));
    h += '<div class="kartu"><h3 class="admJd">Jadwal potong</h3><div id="akRencana">' + isiRencana() + '</div></div>' + kotakFoto(F.id && F.lama.foto ? 'Foto nota, sudah ada' : 'Foto nota (boleh kosong)', 'foto', F.id && F.lama.foto ? 'Ganti foto nota' : 'Pasang foto nota') + kotak('catatan', 'Catatan (boleh kosong)', masukan('akCat', 'catatan', d.catatan, { l: 'Catatan' }));
    return '<div class="akSempit">' + h + '</div><div class="admBawah">' + tb('kbSimpanC', sibuk ? 'Menyimpan…' : F.id ? 'Simpan perubahan' : 'Simpan cicilan', 'tUtama', sibuk ? ' disabled' : '') + '</div>';
  }
  function simpanFc() {
    var d = F.d, f = F; salah = !d.driver ? 'driver' : !String(d.barang).trim() ? 'barang' : !(d.harga > 0) || d.dp >= d.harga ? 'harga' : !(d.tenor >= 1) ? 'tenor' : ''; if (salah) { gambar(); return keAtas(salah); }
    var p = { data: Object.assign({}, d) }; if (f.foto) p.data.foto = f.foto; if (f.id) { p.id = f.id; p.sidik = f.sidik; }
    kirim('kbCicilan', p, function (h) { keSheet('cicilan', h.id); hasil({ judul: f.id ? 'Perubahan tersimpan' : 'Cicilan tersimpan', siapa: d.driver.toUpperCase(), nom: d.harga - d.dp, teks: d.barang.toUpperCase() + ', ' + d.tenor + ' kali potong mulai ' + bulan(d.mulai), peringatan: h.peringatan, lihat: 'cicilan:' + h.id, urung: f.id ? { t: 'Kembalikan seperti semula', dari: 'cicilan', id: f.id, fn: 'kbCicilan', d: { data: dataC(f.lama) }, judul: 'Dikembalikan seperti semula' } : null }); });
  }
  function formLunas() { var c = R, p = (c.jadwal || []).map(function (j) { return j[0]; }).filter(function (x) { return !terkunci(x); })[0] || bulanPilih(B.hariIni.slice(0, 7), 1)[0][0]; mulai('lunas', { d: { per: p } }); buka('lunas'); }
  function sisaSebelum(c, per) { return Math.max(0, c.pokok - (c.jadwal || []).reduce(function (a, j) { return a + (j[0] < per ? j[1] : 0); }, 0)); }
  function halLunas() {
    var c = R, d = F.d, s = sisaSebelum(c, d.per), D = bulanPilih(d.per < B.hariIni.slice(0, 7) ? d.per : B.hariIni.slice(0, 7), 4);
    return '<div class="akSempit"><div class="kartu"><p class="akNama">' + esc(c.driver) + '</p><div class="akNom">Sisa Rp ' + rp(s) + '</div><p class="akRed">' + esc(c.barang) + ', sebelum potongan ' + bulan(d.per) + '</p></div>' + kotakPesan() + kotak('mulai', 'Sisanya dipotong sekaligus dari gaji bulan', pil(D, d.per, 'kbPerLunas') + '<p class="akRed">Rp ' + rp(s) + ' dipotong dari gaji ' + bulan(d.per) + ', sesudah itu lunas.</p>') + '<p class="admUji">Kalau keliru, bisa diurungkan sebelum bulannya tutup buku.</p></div><div class="admBawah">' + tb('kbLunasYa', sibuk ? 'Menyimpan…' : 'Tandai lunas', 'tUtama', sibuk ? ' disabled' : '') + '</div>';
  }
  function kirimLunas() { var c = R, d = F.d; salah = ''; kirim('kbCicilan', { id: c.id, sidik: c.sidik, aksi: 'LUNAS', per: d.per, cara: 'POTONG GAJI' }, function (h) { hasil({ judul: 'Cicilan lunas', siapa: c.driver, nom: sisaSebelum(c, d.per), teks: 'Sisanya dipotong sekaligus dari gaji ' + bulan(d.per), peringatan: h.peringatan, urung: { t: 'Urungkan lunas', dari: 'cicilan', id: c.id, fn: 'kbCicilan', d: { aksi: 'PULIH' }, judul: 'Cicilan berjalan lagi' } }); }); }

  /* ---------- menyimpan (satu jalur untuk semua) ---------- */
  function keAtas(k) { var e = document.getElementById('akK_' + k); if (e) { e.scrollIntoView({ block: 'center' }); var f = e.querySelector('input:not([type=date]),button'); if (f) f.focus({ preventScroll: true }); } }
  /** isi sama = cid sama: tekan dua kali atau kirim ulang sesudah sinyal putus tidak mencatat dua kali */
  function kirim(fn, d, jadi, yakin) {
    if (sibuk) return; var isi = JSON.stringify([fn, d]), l0 = L, no = ++urut, a = document.activeElement; if (kirimT !== isi) { kirimT = isi; cid = J.cidBaru(); } d = JSON.parse(isi)[1]; d.cid = cid; d.periode = B ? B.periode : PER; if (yakin) d.yakin = yakin; sibuk = true; pesan = ''; bentrok = false; if (a && a.blur) a.blur(); gambar();
    J.panggil(fn, d, 120000).then(function (h) {
      if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== l0) return; if (J.habisSesi(h)) return;
      if (h.tanya) { gambar(); return J.tanya({ judul: 'Cek dulu sebelum disimpan', isi: h.tanya, ya: function () { kirim(fn, JSON.parse(isi)[1], jadi, h.kunci); } }); }
      if (!h.ok) { pesan = h.pesan || 'Gagal menyimpan.'; kls = h.maintenance ? 'k' : 'm'; bentrok = !!h.bentrok; salah = h.kolom || ''; if (F && salah) F.buka[salah] = 1; return gambar(true); }
      kirimT = ''; tunggu = ''; B = null; jadi(h);
    }, function (e) { if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== l0) return; pesan = e.message + ' Tekan lagi tombolnya, tidak akan tercatat dua kali.'; gambar(true); });
  }
  /** sesudah tersimpan: minta server menulis ke sheet admin. Tidak ditunggu; kalau gagal, pemicu 10 menit yang menulis. */
  function keSheet(apa, id) { J.panggil('kbAdmin', { apa: apa, id: id }, 120000).then(function () {}, function () {}); }
  function hasil(h) { HS = h; h.baik = !/ditolak|dibatalkan/i.test(h.judul); F = AL = null; buka('hasil'); if (h.total) totalSesudah(h); }
  /** baris "Total kasbon bulan ini" di struk: dari data yang dimuat ulang sesudah simpan, bukan tebakan */
  function totalSesudah(h) {
    var t = h.total; t.isi = '…'; J.panggil('kbBahan', { periode: t.per, segar: true }, 90000).then(function (b) { if (!b || !b.ok) throw 0; if (!B || B.periode === b.periode) B = b; var x = b.driver.filter(function (y) { return y.v === t.driver; })[0]; t.isi = x && x.s !== undefined ? rpH(x.s) : '-'; }).then(null, function () { t.isi = '-'; }).then(function () { var e = document.getElementById('kbTotSk'); if (e && HS === h) e.innerHTML = t.isi; if (HS === h && W3().bisaBagi()) W3().strukGambar(strukO()).then(function (b) { h.siap = b; }, function () { /* dibuat waktu diketuk */ }); }); /* iPhone: gambar struk harus sudah siap sebelum ketukan */
  }
  function strukO() { var h = HS; return { judul: h.judul, nama: h.siapa, ket: h.teks || '', angkaHtml: h.nom ? rpH(h.nom) : '', rinci: (h.rinci || []).concat(h.total ? [['Total kasbon ' + bulan(h.total.per), h.total.isi || '-']] : []) }; }
  function halHasil() {
    var h = HS, W = W3(), t = (h.urung ? '<div class="w3-duaT">' + tb('kbUrung', W.ikon('segar') + (sibuk || muat ? 'Mengurungkan…' : esc(h.urung.t)), 'polos', sibuk || muat ? ' disabled' : '') + '</div>' : '') + (h.struk ? '<div class="w3-duaT">' + tb('kbBagi', W.ikon('bagi') + 'Bagikan struk', 'polos') + tb('kbSimpanGb', W.ikon('unduh') + 'Simpan gambar', 'polos') + '</div>' : '') + (h.lihat ? tb('kbLihat:' + h.lihat, esc(h.tLihat || 'Lihat catatannya (ubah atau batalkan)'), 'w3-taut') : '');
    if (h.baik) return W.sukses({ judul: h.judul, nama: h.siapa, ket: h.teks || '', angkaHtml: h.nom ? rpH(h.nom) : '', rinci: (h.rinci || []).concat(h.total ? [['Total kasbon ' + bulan(h.total.per), '<span id="kbTotSk">' + (h.total.isi || '…') + '</span>']] : []), tombolHtml: (h.peringatan ? W.pesan('awas', 'Perhatikan', esc(h.peringatan)) : '') + (pesan ? W.pesan(kls === 'k' ? 'awas' : 'salah', pesan) : '') + t, bawah: (h.lagi ? [{ t: 'Catat berikutnya', jenis: 'kedua', attr: 'data-g="kbBaru"' }] : []).concat([{ t: 'Selesai', attr: 'data-g="kbSelesai"' }]) });
    return '<div class="akSempit"><div class="w3-kotak w3-nominal" aria-live="polite"><small>' + esc(h.judul) + '</small>' + (h.nom ? rpH(h.nom) : '') + '<p>' + esc(h.siapa) + '</p><p class="akRed">' + esc(h.teks || '') + '</p></div>' + kotakPesan() + (h.peringatan ? '<div class="admInfo k" role="alert">' + esc(h.peringatan) + '</div>' : '')
      + '<div class="akAksi">' + (h.urung ? tb('kbUrung', sibuk || muat ? 'Mengurungkan…' : h.urung.t, 'tKecil penuh', sibuk || muat ? ' disabled' : '') : '') + (h.lihat ? tb('kbLihat:' + h.lihat, h.tLihat || 'Lihat catatannya (ubah atau batalkan)', 'tKecil penuh') : '') + (h.lagi ? tb('kbBaru', 'Catat berikutnya', 'tKecil penuh') : '') + '</div></div><div class="admBawah">' + tb('kbSelesai', 'Selesai', 'tUtama') + '</div>';
  }
  function daftar(apa) { return apa === 'ajuan' ? B.ajuan : apa === 'kasbon' ? B.kasbon : B.cicilan; }
  function halRinci(apa) { return apa === 'ajuan' ? 'ajuan' : apa === 'kasbon' ? 'catatan' : 'cicilan'; }
  function bukaRinci(apa, id) { R = cari(daftar(apa), id); if (!R) { J.roti('Tidak ada di ' + bulan(B.periode) + '.'); return pulang(); } V = apa; buka(halRinci(apa)); }
  function lihat(apa, id) { if (B) return bukaRinci(apa, id); L = 'utama'; V = apa; gambar(true); muatB(false, function () { bukaRinci(apa, id); }); }
  /** urungkan: ambil dulu keadaan terbaru (sidik), baru kirim */
  function urungkan(u, siapa) {
    if (sibuk || muat) return; var no = ++urut, l0 = L; muat = 'urung'; pesan = ''; gambar();
    J.panggil('kbBahan', { periode: PER, segar: true }, 90000).then(function (h) {
      if (no !== urut || !J.hidup() || L !== l0) return; muat = ''; if (J.habisSesi(h)) return; if (!h.ok) { pesan = h.pesan; return gambar(true); } B = h; var x = cari(daftar(u.dari), u.id); if (!x) { pesan = 'Catatannya tidak ketemu di ' + bulan(B.periode) + '.'; return gambar(true); }
      kirim(u.fn, Object.assign({ id: u.id, sidik: x.sidik }, u.d), function (j) { hasil({ judul: u.judul, siapa: siapa, peringatan: j.peringatan, lihat: u.dari + ':' + u.id, tLihat: 'Lihat' }); });
    }, function (e) { if (no !== urut || !J.hidup()) return; muat = ''; pesan = e.message; gambar(true); });
  }
  function segarkan() {
    var apa = L === 'fk' || L === 'catatan' ? 'kasbon' : L === 'cicilan' || L === 'fc' || L === 'lunas' || (AL && AL.j === 'CBATAL') ? 'cicilan' : 'ajuan', id = (F && F.id) || (R && R.id), baru = F && !F.id && (L === 'fk' || L === 'fc'), f = F; pesan = ''; bentrok = false;
    B = null; if (baru) return muatB(true, function () { F = f; buka(f.l); }); F = AL = null; L = 'utama'; V = apa; gambar(true); muatB(true, function () { if (id) bukaRinci(apa, id); else gambar(); });
  }

  /* ---------- lampiran (dibuka dari server, tidak disimpan) ---------- */
  function bukaLampiran(d, judul) {
    var ke = L; BK = { ke: ke, judul: judul, url: '' }; buka('berkas'); var b = BK;
    minta('kbFile', d, function (h) { if (BK !== b) return; if (/^data:application\/pdf/.test(h.dataUrl)) { BK = null; buka(ke); return Promise.resolve(window.WHL_BERKAS.buka(/\.pdf$/i.test(h.nama) ? h.nama : h.nama + '.pdf', h.dataUrl.split(',')[1], 'application/pdf')).catch(function () { J.roti('PDF tidak bisa dibuka di HP ini.'); }); } if (!/^data:image\//.test(h.dataUrl)) { galat = 'Jenis berkas ini tidak bisa ditampilkan.'; return gambar(); } b.url = h.dataUrl; gambar(true); }, 'Membuka ' + judul.toLowerCase() + '…');
  }
  function halBerkas() { return BK.url ? '<img class="akFoto" style="max-height:none" alt="' + esc(BK.judul) + '" src="' + BK.url + '">' + (BK.judul === 'Bukti transfer' && R && R.ef === 'DISETUJUI' ? tb('kbGantiBukti', 'Salah foto? Ganti bukti', 'tKecil', ' style="width:100%;min-height:50px"') : '') : galat ? bagGalat() : bagMuat(muat); }

  /* ---------- sambungan ke adm-app.js ---------- */
  function hal() { gaya(); return L === 'pilih' ? halPilih() : L === 'hasil' ? halHasil() : L === 'berkas' ? halBerkas() : !B ? (galat ? bagGalat() : bagMuat()) : L === 'ajuan' ? halAjuan() : L === 'catatan' ? halCatatan() : L === 'cicilan' ? halCicilan() : L === 'fk' ? halFk() : L === 'fc' ? halFc() : L === 'acc' || L === 'bukti' ? halAcc() : L === 'alasan' ? halAlasan() : L === 'lunas' ? halLunas() : halUtama(); }
  function judul() { return L === 'pilih' ? PL.judul : L === 'berkas' ? BK.judul : L === 'ajuan' ? 'Ajuan ' + R.id : L === 'catatan' ? 'Catatan kasbon' : L === 'cicilan' ? 'Cicilan HP' : L === 'fk' ? (F.pulih ? 'Pulihkan catatan' : F.id ? 'Ubah catatan' : 'Catat kasbon') : L === 'fc' ? (F.id ? 'Ubah cicilan' : 'Cicilan HP baru') : L === 'acc' ? (R.hp ? 'ACC cicilan HP' : 'ACC kasbon') : L === 'bukti' ? 'Bukti transfer' : L === 'alasan' ? (AL.j === 'TOLAK' ? 'Tolak ajuan' : 'Batalkan') : L === 'lunas' ? 'Tandai lunas' : 'Kasbon'; }
  function klik(n, v) {
    if (sibuk) return; var i, p, d = F && F.d, set = function (k, x) { d[k] = x; if (salah === k) salah = ''; gambar(); };
    if (n === 'kbBagi' && HS) return W3().bagikanStruk(strukO(), 'kasbon-' + B_tgl() + '.png', HS.siap); if (n === 'kbSimpanGb' && HS) return Promise.resolve(W3().simpanStruk(strukO(), 'kasbon-' + B_tgl() + '.png')).then(null, function () { J.roti('Gambar tidak bisa disimpan di HP ini.'); });
    if (n === 'kbUlang') return ulangi ? ulangi() : muatB(true); if (n === 'kbMuat') return muatB(true); if (n === 'kbSegarkan') return segarkan(); if (n === 'kbSelesai') return pulang();
    if (n === 'kbAmbil' && PL) { p = PL; PL = null; L = p.dari; return p.jadi(p.D[Number(v)]); } if (n === 'kbUrung' && HS && HS.urung) return urungkan(HS.urung, HS.siapa); if (n === 'kbLihat') { i = v.indexOf(':'); return lihat(v.slice(0, i), v.slice(i + 1)); }
    if (n === 'kbBaru') return B ? formBaru() : (L = 'utama', V = 'kasbon', gambar(true), muatB(false, formBaru)); if (!B) return;
    if (n === 'kbTab') { var u = { ajuan: 0, kasbon: 1, rekap: 1, cicilan: 2 }; ARAH = u[v] === u[V] ? 'diam' : u[v] > u[V] ? 'tab+' : 'tab-'; V = v; CARI = ''; return gambar(true); } if (n === 'kbSaring') { SR = v; return gambar(); } if (n === 'kbSaringC') { SC = v; return gambar(); }
    if (n === 'kbAjuan') return bukaRinci('ajuan', v); if (n === 'kbCatatan') return bukaRinci('kasbon', v); if (n === 'kbCicilan') return bukaRinci('cicilan', v); if (n === 'kbKeAjuan') return bukaRinci('ajuan', v); if (n === 'kbCicilanBaru') return formCicilan(null);
    if (L === 'berkas' && n === 'kbGantiBukti') { BK = null; mulai('bukti', {}); return buka('bukti'); }
    if (L === 'ajuan') { if (n === 'kbAcc') return formAcc(); if (n === 'kbGantiBukti') { mulai('bukti', {}); return buka('bukti'); } if (n === 'kbAlasan') return bukaAlasan(v); if (n === 'kbPulihAjuan') { p = R; return urungkan({ dari: 'ajuan', id: p.id, fn: 'kbAjuan', d: { aksi: 'PULIH' }, judul: 'Sudah diurungkan' }, p.nama); } if (n === 'kbLampiran') return bukaLampiran({ id: R.id, jenis: v }, { bukti: 'Bukti transfer', pdf: 'Surat PDF', fotodriver: 'Foto driver', foto: 'Foto nota', ttd: 'Tanda tangan' }[v]); }
    if (L === 'catatan') { if (n === 'kbUbah') return formUbah(R, false); if (n === 'kbPulih') return formUbah(R, true); if (n === 'kbBatal') return batalFk(); }
    if (L === 'cicilan') { if (n === 'kbUbahC') return formCicilan(R); if (n === 'kbLunas') return formLunas(); if (n === 'kbAlasan') return bukaAlasan(v); if (n === 'kbLampiranC') return bukaLampiran({ cl: R.id }, 'Foto nota'); if (n === 'kbPulihC') { p = R; return urungkan({ dari: 'cicilan', id: p.id, fn: 'kbCicilan', d: { aksi: 'PULIH' }, judul: 'Cicilan berjalan lagi' }, p.driver); } }
    if (AL && L === 'alasan') { if (n === 'kbPilihAlasan') { AL.v = v; AL.buka = false; salah = ''; return gambar(); } if (n === 'kbAlasanLain') { AL.buka = true; gambar(); p = document.getElementById('akAls'); if (p) p.focus(); return; } if (n === 'kbAlasanYa') return kirimAlasan(); }
    if (!F) return;
    if (n === 'kbBuka') { F.buka[v] = 1; gambar(); return v === 'dp' ? undefined : keAtas(v); } if (n === 'kbFoto') return ambilFoto(); if (n === 'kbFotoHapus') { F.foto = ''; return gambar(); }
    if (n === 'kbOrang') return pilihDriver(false); if (n === 'kbJml') { if (window.WHL_RASA && WHL_RASA.bunyi) try { WHL_RASA.bunyi('angka', 8); } catch (e) { /* */ } return ubahJumlah(Number(v)); } if (n === 'kbAng') return ubahJumlah(W3().tekan(d.jumlah, v));
    if (n === 'kbOrangK') { p = F.deret && F.deret[Number(v)]; if (p) { d.driver = p.v; d.lambung = p.s || ''; if (salah === 'driver') salah = ''; } return gambar(); } if (n === 'kbRinci') { F.rinci = 1; ARAH = 'maju'; return gambar(true); } if (n === 'kbRinciTutup') { F.rinci = 0; ARAH = 'mundur'; return gambar(true); } if (n === 'kbSimpan') return simpanFk(); if (n === 'kbAccYa') return kirimAcc(); if (n === 'kbMulai') return set('mulai', v); if (n === 'kbPerLunas') return set('per', v); if (n === 'kbLunasYa') return kirimLunas(); if (n === 'kbSimpanC') return simpanFc();
    if (n === 'kbTenor') { d.perBulan = 0; return set('tenor', Number(v)); } if (n === 'kbGol') { if (d.gol !== v) { d.gol = v; d.driver = d.lambung = d.nrp = d.jabatan = ''; } return gambar(); }
    if (n === 'kbOrangC') { p = d.gol === 'KARYAWAN'; return pilihOrang(p ? 'Pilih karyawan' : 'Pilih driver', p ? daftarStaf() : daftarDriver(), function (x) { var s = p && B.staf.filter(function (y) { return y.nama === x.v; })[0]; d.driver = x.v; d.lambung = p ? '' : x.s || ''; d.nrp = s ? s.id : ''; d.jabatan = s ? s.bagian : ''; buka('fc'); }); }
  }
  function ketik(u, e, akhir) {
    var n = u.slice(3), x, d = F && F.d; if (n === 'cari') { CARI = e.value; x = document.getElementById('akDaftar'); if (x && B) x.innerHTML = isiDaftar(); return; } if (n === 'pilih' && PL) { PL.cari = e.value; x = document.getElementById('akPilih'); if (x) x.innerHTML = isiPilih(); return; }
    if (n === 'periode') { if (!akhir || e.value === PER) return; PER = e.value; B = null; return muatB(false); } if (n === 'alasan' && AL) { AL.lain = e.value; return; } if (!d) return;
    if (n === 'jumlah' || n === 'harga' || n === 'dp') { d[n] = angka(e.value); if (n !== 'jumlah') d.perBulan = 0; if (akhir) e.value = d[n] ? rp(d[n]) : ''; } else d[n] = e.value;
    if (salah === n) { salah = ''; e.classList.remove('admSalah'); } x = document.getElementById('akSimpan'); if (x) x.textContent = teksSimpan(); x = document.getElementById('akRencana'); if (x) x.innerHTML = isiRencana();
  }
  /** true = sudah ditangani di sini */
  function kembali() {
    if (!L) return false; if (sibuk) { J.roti('Masih menyimpan, tunggu sebentar.'); return true; } var p; ARAH = 'mundur'; if (L === 'fk' && F && F.rinci) { F.rinci = 0; gambar(true); return true; }
    if (L === 'pilih') { p = PL; PL = null; if (p.batal) { F = null; buka('utama'); } else buka(p.dari); return true; } if (L === 'berkas') { p = BK; BK = null; urut++; muat = ''; buka(p.ke); return true; }
    if (F && berubah() && Date.now() - buang > 4000) { buang = Date.now(); ARAH = ''; J.roti('Belum disimpan. Tekan Kembali sekali lagi untuk membuangnya.'); return true; }
    if (L === 'fk' || L === 'fc' || L === 'acc' || L === 'bukti' || L === 'lunas' || L === 'alasan') { p = AL ? (AL.j === 'CBATAL' ? 'cicilan' : 'ajuan') : L === 'fk' ? (F.id ? 'catatan' : 'utama') : L === 'fc' ? (F.id ? 'cicilan' : 'utama') : L === 'lunas' ? 'cicilan' : 'ajuan'; F = AL = null; buka(p); return true; }
    if (L !== 'utama') { pulang(); return true; } L = ''; urut++; muat = galat = ''; J.keluar(); return true;
  }
  function B_tgl() { return new Date().toISOString().slice(0, 10); }
  function lupakan() { B = R = F = HS = PL = BK = AL = ulangi = null; L = PER = CARI = kirimT = cid = muat = galat = pesan = salah = ''; V = 'ajuan'; SR = 'kerja'; SC = 'jalan'; sibuk = false; urut++; }
  var api = { pasang: pasang, masuk: masuk, hal: hal, w3: w3, arah: arah, kunci: function () { return 'kb-' + L + (L === 'utama' ? V : ''); }, judul: judul, klik: klik, ketik: ketik, kembali: kembali, lupakan: lupakan, _m: { perHari: perHari, sebelumnya: sebelumnya, tahap: tahap, cincin: cincin, rencana: rencana, geser: geser, sisaSebelum: sisaSebelum, isi: function () { return { L: L, B: B, F: F, R: R }; } } };
  window.WHL_ADMKB = api;
})();
