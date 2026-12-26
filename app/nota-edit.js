/* ===== nota-edit.js — EDIT / REVISI AJUAN NOTA (nota-edit-ajuan-17nov, Dodi 17 Nov 2026). FILE BARU App WHL (www).
 * Reza: "sama di nota aku minta fitur edit ajuan jg, karena kadang mau revisi jg".
 * Server DASHBOARD PusatNotaEdit.gs: pusatNotaDetail / pusatNotaUbah / pusatNotaFotoLihat. Tombol cuma muncul kalau pusatPing memuat pusatNotaUbah.
 *  - status Menunggu ACC / Menunggu transfer -> "✏️ Edit ajuan" = langsung tersimpan.
 *  - status Di-ACC / Lunas -> "✏️ Ajukan revisi" = alasan wajib, admin Input DO cek lama vs baru lalu ACC / tolak.
 * Dipanggil dari nota.js (3 cari-ganti): tombol(G, x) di kartu "Ajuan saya", buka(id, o) dari klik data-n="edit:<id>", tutup() dari tombol Back HP.
 * Input huruf besar: CSS text-transform, nilai diubah saat focusout / kirim (bukan tiap ketikan). Tanpa alert/confirm. ===== */
(function () {
  'use strict';
  var R = window.WHL_RASA, API = window.WHL_API, W = window.WHL_3D, LB = null; /* gaya-a-nota-15des */
  var el = null, E = null, O = null, FOTO = {}, HARI = ['SELASA', 'JUMAT'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function IK(n) { return window.WHL_IKON ? window.WHL_IKON(n) : ''; }
  function rp(n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); }
  function angka(t) { return Number(String(t || '').replace(/[^0-9]/g, '')) || 0; }
  function besar(t) { return String(t || '').toUpperCase().replace(/\s+/g, ' ').trim(); }
  function bisaBatal() { return !!(API && API.Pusat && API.Pusat.punya && API.Pusat.punya('pusatNotaBatal')); } /* nota-batal-sendiri-26des */
  function aktif() { return !!(API && API.Pusat && API.Pusat.punya && API.Pusat.punya('pusatNotaUbah')); }
  function token() { var S = O && O.ctx && O.ctx.sesi && O.ctx.sesi(); return S && S.tokenPusat; }
  function bunyi(x) { try { if (R) R.bunyi(x); } catch (e) { /* */ } }
  function roti(t) { try { O.ctx.roti(t); } catch (e) { /* */ } }
  var BISA_UBAH = ['DIAJUKAN', 'MENUNGGU TRANSFER'], BISA_REV = ['DI-ACC', 'DIBAYAR'];

  /** untuk layar rincian nota (nota.js): {status: lencana revisi, tombol: tulisan tombol atau ''}. G = 1 grup ajuan, x = baris pertama */
  function bagian(G, x) {
    if (!aktif() || !x) return { status: '', tombol: '' };
    var st = String(x.status || '').toUpperCase(), h = '', rv = G.map(function (y) { return y.revisi; }).filter(Boolean).pop();
    if (rv) {
      if (rv.status === 'DIAJUKAN') h = W.lencana('Revisi menunggu ACC admin', '');
      else if (rv.status === 'DITOLAK') h = W.lencana('Revisi ditolak: ' + (rv.alasanTolak || '-'), 'merah');
      else if (rv.status === 'DITERIMA') h = W.lencana('Revisi diterima' + (rv.waktu ? ' · ' + rv.waktu : ''), 'hijau');
      else if (rv.status === 'LANGSUNG') h = W.lencana('Diubah ' + (rv.waktu || '') + (rv.sumber === 'ADMIN' ? ' (admin)' : ''), 'abu');
    }
    return { status: h, tombol: BISA_UBAH.indexOf(st) >= 0 ? 'Edit ajuan' : BISA_REV.indexOf(st) >= 0 && x.kode ? 'Ajukan revisi' : '' };
  }
  function tombol(G, x) { var b = bagian(G, x); return b.status + (b.tombol ? '<button type="button" class="w3-kecilT" data-n="edit:' + esc(x.id) + '">' + b.tombol + '</button>' : ''); }
  function gaya() {
    if (window.WHL_PEMILIH && window.WHL_PEMILIH.gaya) window.WHL_PEMILIH.gaya(); /* gaya isian dan foto dari nota.js */
    if (document.getElementById('notaEditGaya')) return; var st = document.createElement('style'); st.id = 'notaEditGaya';
    st.textContent = '.w3-utama.nbYa{background:#c93434!important;box-shadow:0 5px 0 #8c1f1f!important;color:#fff}.neKap{text-transform:uppercase}.neKap::placeholder{text-transform:none}.neUnit{padding-bottom:16px;margin-bottom:14px;border-bottom:1px solid var(--w3-gr)}.neUnit:last-child{padding:0;margin:0;border:0}'
      + '.ntFoto .baru{outline:3px solid #1c9c58}.ntFoto .tunggu{display:grid;place-items:center;width:100%;height:100%;font-size:12.5px;font-weight:700;color:var(--w3-rd)}.neRiw{display:flex;gap:10px;padding:12px 0;border-top:1px solid var(--w3-gr);font-size:13.5px;line-height:1.45}.ntJ + .neRiw{border-top:0}.neRiw .w3-ik{width:20px;color:var(--w3-rd)}';
    document.head.appendChild(st);
  }
  function tutup() { if (!el) return false; if (LB) { LB.tutup(); return true; } var d = el; el = null; E = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  /** bersih-bug-23des: keluar akun / kunci 4 jam. tutup() cuma menutup foto dulu, jadi layarnya + isian akun lama tertinggal kalau foto sedang dibuka */
  function lupakan() { if (LB) LB.tutup(); LB = null; if (el) { el.remove(); el = null; } E = null; FOTO = {}; }
  /** o = { ctx, list, opsi, kompres(file)->Promise<dataUrl>, sesudah() } */
  function buka(id, o) {
    O = o || O; if (!O) return; gaya(); if (LB) LB.tutup(); tutup();
    E = { id: id, muat: true, pesan: '', kirim: false, cid: 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) };
    el = document.createElement('div'); el.className = 'lapis ksnLapis neLapis notaLapis w3-layar'; document.body.appendChild(el);
    requestAnimationFrame(function () { if (el) el.classList.add('tampil'); });
    el.addEventListener('click', klik); el.addEventListener('change', ubah); el.addEventListener('focusout', lepas);
    gambar(); bunyi('sheet');
    var aku = E;
    API.Pusat.panggil('pusatNotaDetail', [token(), id], 30000).then(function (h) {
      if (E !== aku) return; E.muat = false;
      if (!h || !h.ok) { E.pesan = h && h.login === false ? 'Sesi habis, masuk lagi.' : ((h && h.pesan) || 'Ajuan tidak terbaca.'); gambar(); return; }
      var a = h.a; E.a = a; E.bisa = h.bisa; E.tunggu = h.tunggu; E.riwayat = h.riwayat || []; E.maks = h.maksFoto || 3;
      E.f = { tglNota: a.tglNota, toko: a.toko, rekening: a.rekening, hariBayar: a.hariBayar, keperluan: a.keperluan, alasan: '',
        unit: a.unit.map(function (u) { return { id: u.id, lambung: u.lambung, unit: u.unit, uraian: u.uraian, total: u.total }; }),
        tetap: { foto: a.foto.slice(), kerja: a.kerja.slice(), ba: a.ba.slice() }, baru: { foto: [], kerja: [], ba: [] } };
      gambar(); muatFoto();
    }, function () { if (E !== aku) return; E.muat = false; E.pesan = 'Koneksi putus. Tutup lalu buka lagi.'; gambar(); });
  }
  function muatFoto() {
    if (!E || !E.a) return; var aku = E;
    [].concat(E.a.foto, E.a.kerja, E.a.ba).forEach(function (fid) {
      if (FOTO[fid]) return;
      API.Pusat.panggil('pusatNotaFotoLihat', [token(), E.a.id, fid], 30000).then(function (h) { if (h && h.ok && h.dataUrl) { FOTO[fid] = h.dataUrl; if (E === aku) { var im = el && el.querySelector('img[data-fid="' + fid + '"]'); if (im) { im.src = h.dataUrl; im.hidden = false; var tg = im.parentNode.querySelector('.tunggu'); if (tg) tg.remove(); } } } }, function () { /* biarkan kotak kosong */ });
    });
  }
  function bagFoto(k, judul, wajib) {
    var f = E.f, n = f.tetap[k].length + f.baru[k].length, maks = E.maks, hps = function (a) { return '<button type="button" class="hps" data-e="' + a + '" aria-label="Buang foto">' + W.ikon('silang') + '</button>'; };
    return '<div class="w3-label">' + judul + (wajib ? ' <i class="wajib">wajib</i>' : '') + ' <span class="ntKecil">(' + n + '/' + maks + ')</span></div><div class="ntFoto' + (n ? '' : ' kosongF') + '">'
      + f.tetap[k].map(function (fid, i) { return '<span><button type="button" class="lht" data-e="lihatT:' + k + ':' + i + '" aria-label="Lihat foto"><img data-fid="' + esc(fid) + '"' + (FOTO[fid] ? ' src="' + FOTO[fid] + '"' : ' hidden') + ' alt="">' + (FOTO[fid] ? '' : '<span class="tunggu">memuat</span>') + '</button>' + hps('buangT:' + k + ':' + i) + '</span>'; }).join('')
      + f.baru[k].map(function (d, i) { return '<span class="baru"><button type="button" class="lht" data-e="lihatB:' + k + ':' + i + '" aria-label="Lihat foto baru"><img src="' + d + '" alt=""></button>' + hps('buangB:' + k + ':' + i) + '</span>'; }).join('')
      + (n < maks ? '<label class="ntAmbil notaKamera">' + W.ikon('foto') + 'Kamera<input type="file" accept="image/*" capture="environment" data-efoto="' + k + '" hidden></label><label class="ntAmbil notaGaleri">' + W.ikon('gambar') + 'Galeri<input type="file" accept="image/*" multiple data-efoto="' + k + '" hidden></label>' : '')
      + '</div>';
  }
  function layar(isi, bawah) {
    var a = E.a, f = E.f, g = el.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, o = { judul: E.bisa === 'revisi' ? 'Ajukan revisi' : 'Edit ajuan', kecil: (a && (a.kode || a.id)) || 'Nota bengkel', kembali: 'data-e="tutup" data-w3-kembali' };
    if (f && E.bisa) { o.label = 'Total nota'; o.angkaHtml = '<b id="neTotal">' + rp(f.unit.reduce(function (s, u) { return s + Number(u.total || 0); }, 0)) + '</b>'; o.ketHtml = esc(a.toko || ''); o.gambar = 'notaBengkel'; o.ikon = 'dokumen'; } else o.pendek = 1;
    el.innerHTML = '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi' + (o.pendek ? '' : ' w3-naik') + '">' + isi + '</main></div>' + (bawah || '');
    g = el.querySelector('.w3-gulir'); g.scrollTop = y; W.paralaks(el);
  }
  function gambar() {
    if (!el || !E) return;
    if (E.muat) { layar(W.memuat(3)); return; }
    if (!E.a) { layar(W.gagal({ judul: 'Ajuan belum bisa dibuka', ket: E.pesan || 'Ajuan tidak terbaca.' })); return; }
    var a = E.a, f = E.f, mk = a.masukKe;
    if (!E.bisa) { layar(W.kosong({ gambar: 'notaBengkel', ikon: 'dokumen', judul: 'Tidak bisa diubah', ket: 'Ajuan berstatus ' + a.status + ', tidak bisa diubah.' })); return; }
    var h = E.bisa === 'revisi' ? W.pesan('awas', 'Dikirim sebagai revisi', 'Ajuan sudah ' + (a.status === 'DIBAYAR' ? 'dibayar' : 'di-ACC') + '. Admin cek dulu, nota &amp; sheet admin baru berubah sesudah di-ACC. Lambung &amp; jumlah unit tidak bisa diubah.') : W.pesan('baik', 'Perubahan langsung tersimpan', 'Ajuan belum diproses admin. Lambung &amp; jumlah unit tidak bisa diubah.');
    if (E.tunggu) h += W.pesan('awas', 'Revisi sebelumnya masih menunggu ACC', esc(E.tunggu.perubahan || '') + '. Kirim lagi = menggantikan revisi itu.');
    h += '<div class="w3-kotak" data-w3u><b class="ntJ">Data nota</b><label class="w3-label" for="neTgl">Tanggal nota</label><input class="w3-isian" type="date" id="neTgl" data-ef="tglNota" value="' + esc(f.tglNota) + '">';
    var af = ((O.opsi && O.opsi.bengkelAf) || []).map(besar);
    if (mk === 'BENGKEL TETAP' && af.length) h += '<label class="w3-label" for="neToko">Bengkel terafiliasi</label><select class="w3-isian" id="neToko" data-ef="toko">' + af.map(function (b) { return '<option' + (b === besar(f.toko) ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') + (af.indexOf(besar(f.toko)) < 0 ? '<option selected>' + esc(f.toko) + '</option>' : '') + '</select>';
    else h += '<label class="w3-label" for="neToko">Bengkel / vendor</label><input class="w3-isian neKap" id="neToko" data-ef="toko" autocomplete="off" value="' + esc(f.toko) + '">';
    h += '<label class="w3-label" for="neRek">Rekening <span class="ntKecil">(bank nomor A.N nama)</span></label><input class="w3-isian neKap" id="neRek" data-ef="rekening" autocomplete="off" value="' + esc(f.rekening) + '">';
    if (mk === 'BENGKEL TETAP') h += '<label class="w3-label" for="neHari">Hari bayar</label><select class="w3-isian" id="neHari" data-ef="hariBayar"><option value="">-</option>' + HARI.map(function (x) { return '<option' + (besar(f.hariBayar) === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>';
    h += '<label class="w3-label" for="neKep">Keperluan / keterangan' + (mk === 'PENGAJUAN > 3 JT' ? ' <i class="wajib">wajib</i>' : '') + '</label><textarea class="w3-isian neKap" id="neKep" data-ef="keperluan" rows="2" maxlength="300">' + esc(f.keperluan) + '</textarea></div>';
    h += '<div class="w3-kotak" data-w3u>' + f.unit.map(function (u, i) {
      return '<div class="neUnit"><b class="ntJ">' + esc(u.lambung || '-') + (u.unit ? ' · ' + esc(u.unit) : '') + '</b><label class="w3-label" for="neUr' + i + '">Uraian pekerjaan / barang</label><textarea class="w3-isian neKap" id="neUr' + i + '" data-eu="' + i + ':uraian" rows="2" maxlength="500">' + esc(u.uraian) + '</textarea>'
        + '<label class="w3-label" for="neTot' + i + '">Total (Rp)</label><input class="w3-isian notaRp" id="neTot' + i + '" inputmode="numeric" data-eu="' + i + ':total" value="' + (u.total ? rp(u.total) : '') + '"></div>';
    }).join('') + '</div>';
    h += '<div class="w3-kotak" data-w3u><b class="ntJ">Bukti</b>' + bagFoto('foto', 'Foto nota', mk !== 'BENGKEL TETAP') + (mk === 'BAYAR LANGSUNG' || f.tetap.kerja.length ? bagFoto('kerja', 'Foto bukti pengerjaan', mk === 'BAYAR LANGSUNG') : '') + (mk === 'PENGAJUAN > 3 JT' || f.tetap.ba.length ? bagFoto('ba', 'Berita Acara', mk === 'PENGAJUAN > 3 JT') : '') + '</div>';
    if (E.bisa === 'revisi') h += '<div class="w3-kotak" data-w3u><label class="w3-label" for="neAlasan">Alasan revisi <i class="wajib">wajib</i></label><textarea class="w3-isian neKap" id="neAlasan" data-ef="alasan" rows="3" maxlength="300" placeholder="Mis. salah ketik total, nota asli Rp 450.000">' + esc(f.alasan) + '</textarea></div>';
    if (E.riwayat && E.riwayat.length) h += '<div class="w3-kotak" data-w3u><b class="ntJ">Riwayat edit</b>' + E.riwayat.map(function (r) { return '<div class="neRiw">' + W.ikon('jam') + '<span><b>' + esc(r.status) + '</b> · ' + esc(r.waktu) + ' · ' + esc(r.nama || r.sumber) + '<br>' + esc(r.perubahan || '-') + (r.alasanTolak ? '<br>Ditolak: ' + esc(r.alasanTolak) : '') + '</span></div>'; }).join('') + '</div>';
    layar(h, '<div class="w3-dasar ntDasar"><div class="ntPesan" id="nePesan" role="alert">' + esc(E.pesan) + '</div><button type="button" class="w3-utama" data-e="kirim"' + (E.kirim ? ' disabled' : '') + '>' + (E.kirim ? '<span class="putar"></span><span>Mengirim...</span>' : '<span>' + (E.bisa === 'revisi' ? 'Kirim revisi ke admin' : 'Simpan perubahan') + '</span>') + '</button></div>');
  }
  function lihatGambar(src) {
    if (!src) return; if (LB) LB.tutup();
    LB = W.lembar('<h3>Foto</h3><div class="ntLihat"><img src="' + esc(src) + '" alt="Foto"></div><div class="w3-duaB"><button type="button" class="w3-kedua" data-lb="tutup">Tutup</button></div>', { tutup: function () { LB = null; } });
    LB.el.addEventListener('click', function (e) { if (e.target.closest('[data-lb]') && LB) LB.tutup(); });
  }
  function baca() {
    if (!el || !E || !E.f) return; var f = E.f;
    Array.prototype.forEach.call(el.querySelectorAll('[data-ef]'), function (x) { var k = x.getAttribute('data-ef'); f[k] = k === 'tglNota' || x.tagName === 'SELECT' ? x.value : besar(x.value); });
    Array.prototype.forEach.call(el.querySelectorAll('[data-eu]'), function (x) { var p = x.getAttribute('data-eu').split(':'), u = f.unit[+p[0]]; if (u) u[p[1]] = p[1] === 'total' ? angka(x.value) : besar(x.value); });
  }
  function lepas(ev) { /* huruf besar & format rupiah saat keluar isian (bukan tiap ketikan) */
    var x = ev.target; if (!x.getAttribute || !E || !E.f) return;
    if (x.getAttribute('data-eu') && /:total$/.test(x.getAttribute('data-eu'))) { var n = angka(x.value); x.value = n ? rp(n) : ''; baca(); var t = el.querySelector('#neTotal'); if (t) t.textContent = rp(E.f.unit.reduce(function (s, u) { return s + Number(u.total || 0); }, 0)); return; }
    if (x.classList && x.classList.contains('neKap')) x.value = besar(x.value);
  }
  function pesan(t) { if (!E) return; E.pesan = t; var p = document.getElementById('nePesan'); if (p) p.textContent = t; }
  function ubah(ev) {
    var x = ev.target; if (!E || !x.getAttribute || !x.getAttribute('data-efoto') || !x.files || !x.files.length) return;
    var k = x.getAttribute('data-efoto'), L = Array.prototype.slice.call(x.files); x.value = ''; baca(); pesan('Menyiapkan foto...'); var aku = E; /* bersih-bug-23des: foto tidak nyasar ke ajuan lain / layar yang sudah ditutup */
    L.reduce(function (rantai, berkas) { return rantai.then(function () { if (E !== aku) return; var f = E.f; if (f.tetap[k].length + f.baru[k].length >= E.maks) return; return O.kompres(berkas).then(function (d) { if (E !== aku) return; if (d.length < 8000) throw new Error('foto kosong / putih, ulangi'); f.baru[k].push(d); }); }); }, Promise.resolve())
      .then(function () { if (E !== aku) return; E.pesan = ''; gambar(); try { R.getar(); } catch (e) { /* */ } }, function (e) { if (E !== aku) return; gambar(); pesan('Foto gagal: ' + e.message); bunyi('gagal'); });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-e]'); if (!b || !E) return; var n = b.getAttribute('data-e');
    if (n === 'tutup') { tutup(); return; }
    if (n.indexOf('lihatT:') === 0 || n.indexOf('lihatB:') === 0) { var pl = n.split(':'), v = E.f[pl[0] === 'lihatT' ? 'tetap' : 'baru'][pl[1]][+pl[2]]; lihatGambar(pl[0] === 'lihatT' ? FOTO[v] : v); return; }
    if (n.indexOf('buangT:') === 0 || n.indexOf('buangB:') === 0) { baca(); var p = n.split(':'); E.f[n.indexOf('buangT') === 0 ? 'tetap' : 'baru'][p[1]].splice(+p[2], 1); gambar(); return; }
    if (n === 'kirim' && !E.kirim) kirim();
  }
  function kirim() {
    baca(); var f = E.f, a = E.a;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.tglNota || '')) { pesan('Isi tanggal nota.'); bunyi('gagal'); return; }
    if (!f.toko) { pesan('Isi bengkel / vendor.'); bunyi('gagal'); return; }
    for (var i = 0; i < f.unit.length; i++) { if (!f.unit[i].uraian) { pesan('Isi uraian ' + (f.unit[i].lambung || '') + '.'); bunyi('gagal'); return; } if (!(f.unit[i].total > 0)) { pesan('Isi total ' + (f.unit[i].lambung || '') + '.'); bunyi('gagal'); return; } }
    if (a.masukKe === 'BAYAR LANGSUNG' && !(f.tetap.foto.length + f.baru.foto.length)) { pesan('Foto nota wajib.'); bunyi('gagal'); return; }
    if (a.masukKe === 'BAYAR LANGSUNG' && !(f.tetap.kerja.length + f.baru.kerja.length)) { pesan('Foto bukti pengerjaan wajib.'); bunyi('gagal'); return; }
    if (E.bisa === 'revisi' && !f.alasan) { pesan('Tulis alasan revisi.'); bunyi('gagal'); return; }
    var d = { id: a.id, cid: E.cid, alasan: f.alasan, tglNota: f.tglNota, toko: f.toko, rekening: f.rekening, hariBayar: f.hariBayar, keperluan: f.keperluan,
      unit: f.unit.map(function (u) { return { id: u.id, uraian: u.uraian, total: u.total }; }),
      fotoTetap: f.tetap.foto, foto: f.baru.foto, kerjaTetap: f.tetap.kerja, kerja: f.baru.kerja, baTetap: f.tetap.ba, ba: f.baru.ba };
    if (E.bisa !== 'revisi' && !beda(f, a)) { pesan('Belum ada yang diubah. Kalau ajuannya mau dibatalkan, pakai tombol Batalkan ajuan di rincian nota.'); bunyi('gagal'); return; } /* nota-batal-sendiri-26des */
    E.kirim = true; E.pesan = ''; gambar(); var aku = E, tk = token(); /* bersih-bug-23des */
    API.Pusat.panggil('pusatNotaUbah', [token(), d], 90000).then(function (h) {
      if (E !== aku && h && !h.ok && /^Tidak ada yang berubah/.test(h.pesan || '')) { roti('Tidak ada yang diubah. Ajuan nota tetap seperti semula.'); return; } /* nota-batal-sendiri-26des */
      if (E !== aku) { roti(h && h.ok ? 'Perubahan nota tadi sudah terkirim.' : 'Perubahan nota tadi BELUM terkirim: ' + ((h && h.pesan) || 'ditolak server') + '. Buka lagi ajuannya.'); if (h && h.ok && token() === tk && O.sesudah) O.sesudah(); return; } /* bersih-bug-23des: layar sudah tertutup, hasilnya tetap diberitahukan */
      E.kirim = false;
      if (h && h.ok) { if (API.Pusat.lupakanSimpanan) API.Pusat.lupakanSimpanan(); tutup(); bunyi('sukses'); try { R.getar('sukses'); } catch (e) { /* */ } roti(h.dobel ? 'Sudah terkirim sebelumnya' : h.mode === 'revisi' ? 'Revisi terkirim, menunggu ACC admin' : 'Ajuan diperbarui'); if (O.sesudah) O.sesudah(); return; }
      gambar(); pesan(h && h.login === false ? 'Sesi habis, masuk lagi.' : ((h && h.pesan) || 'Ditolak server.')); bunyi('gagal');
    }, function () { if (E !== aku) { roti('Perubahan nota tadi belum pasti terkirim (koneksi putus). Buka lagi ajuannya lalu cek.'); return; } /* bersih-bug-23des */ E.kirim = false; gambar(); pesan('Koneksi putus. Ketuk kirim lagi (tidak akan tercatat dobel).'); bunyi('gagal'); });
  }
  /** ada isian / foto yang berbeda dari ajuan di server? */
  function beda(f, a) {
    if (['tglNota', 'toko', 'rekening', 'hariBayar', 'keperluan'].some(function (k) { return besar(f[k]) !== besar(a[k]); })) return true;
    if (f.unit.some(function (u, i) { var o = a.unit[i] || {}; return besar(u.uraian) !== besar(o.uraian) || Number(u.total || 0) !== Number(o.total || 0); })) return true;
    return ['foto', 'kerja', 'ba'].some(function (k) { return f.baru[k].length > 0 || f.tetap[k].join() !== a[k].join(); });
  }
  /* nota-batal-sendiri-26des (Pak Fanza: "pengajuan blum acc bisa cancelkan sendiri dong"): G = 1 grup ajuan. Server pusatNotaBatal(token, id, alasan). */
  function yangTunggu(G) { return (G || []).filter(function (y) { return BISA_UBAH.indexOf(String(y.status || '').toUpperCase()) >= 0; }); }
  function bolehBatal(G) { return bisaBatal() && yangTunggu(G).length > 0; }
  function batal(G, o) {
    O = o || O; var B = yangTunggu(G), x = B[0]; if (!x || !O || !bisaBatal()) return; if (LB) LB.tutup();
    var jalan = false, tot = B.reduce(function (s, y) { return s + Number(y.total || 0); }, 0);
    var L = LB = W.lembar('<h3>Batalkan ajuan nota?</h3><p style="text-align:center;font-size:28px;font-weight:800;margin:2px 0 4px">' + rp(tot) + '</p><p class="w3-ket" style="text-align:center">' + esc(x.kode || x.id) + (B.length > 1 ? '<br>' + B.length + ' unit ikut dibatalkan' : '') + '</p>'
      + (x.status === 'MENUNGGU TRANSFER' ? '<p class="w3-ket">Kalau admin sudah mentransfer uangnya, jangan dibatalkan. Hubungi admin dulu.</p>' : '')
      + '<label class="w3-label" for="nbAlasan">Alasan <span class="ntKecil">(boleh kosong)</span></label><input class="w3-isian neKap" id="nbAlasan" maxlength="200" autocomplete="off" placeholder="Mis. salah nominal"><div class="ntPesan" id="nbPesan" role="alert"></div>'
      + '<div class="w3-duaB"><button type="button" class="w3-kedua" data-nb="tidak">Tidak jadi</button><button type="button" class="w3-utama nbYa" data-nb="ya">Ya, batalkan</button></div>', { tutup: function () { if (LB === L) LB = null; } });
    gaya();
    L.el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-nb]'); if (!b || jalan) return; if (b.getAttribute('data-nb') === 'tidak') { L.tutup(); return; }
      var ps = L.el.querySelector('#nbPesan'), al = besar(L.el.querySelector('#nbAlasan').value), tk = token(), pes = function (t) { jalan = false; b.disabled = false; b.textContent = 'Ya, batalkan'; if (LB === L) ps.textContent = t; else if (token() === tk) roti(t); bunyi('gagal'); };
      jalan = true; b.disabled = true; b.textContent = 'Membatalkan...'; ps.textContent = '';
      API.Pusat.panggil('pusatNotaBatal', [tk, x.id, al], 60000).then(function (h) {
        if (!h || !h.ok) { pes(h && h.login === false ? 'Sesi habis, masuk lagi.' : ((h && h.pesan) || 'Ditolak server.')); return; }
        if (API.Pusat.lupakanSimpanan) API.Pusat.lupakanSimpanan(); if (LB === L) L.tutup(); if (token() !== tk) return;
        bunyi('sukses'); roti(h.pesan || 'Ajuan dibatalkan.'); if (O.sesudah) O.sesudah();
      }, function () { pes('Koneksi putus. Ketuk lagi, tidak akan dobel.'); });
    });
  }
  window.WHL_NOTA_EDIT = { bolehBatal: bolehBatal, batal: batal, bagian: bagian, tombol: tombol, buka: buka, tutup: tutup, lupakan: lupakan, aktif: aktif };
})();
