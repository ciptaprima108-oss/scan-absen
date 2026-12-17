/* whl3d.js (pustaka gaya A "Brankas biru", app-3d-kasbon-14des, Vanesa 15 Des 2026): bagian siap pakai + gerak 3D untuk semua layar App WHL.
 * Global: WHL_3D. Gaya: whl3d.css. Cara pakai: PETUNJUK-PAKAI.txt. Hanya tampilan: tidak memanggil server, tidak menyimpan data, tidak mengirim apa pun.
 * Semua teks yang masuk lewat pilihan (nama, ket, judul, ...) dibersihkan di sini. Yang berakhiran Html / attr dipakai apa adanya: bersihkan dulu dengan WHL_3D.esc.
 * GERAK: layar sudah siap dipakai sejak ketukan; gerak hanya menyusul (transform/opacity). HP lemah / gerak dikurangi = pudar singkat. */
(function () {
  'use strict';
  var D = document, H = D.documentElement, W = {}, V = /*SIDIK*/{"b3/cek-putar":"e40ee880","b3/dompet":"6bae5238","b3/hp":"6c73b4e7","b3/koin":"1c2080ad","b3m/dompet":"8099ff3d","b3m/hp":"6c73b4e7"}/*SIDIK*/;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ribu(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, '.'); }
  /** Rupiah yang tidak pernah patah baris. Angka bukan angka -> '-' */
  function rupiah(n) { if (n === '' || n == null || !isFinite(Number(n))) return '<span class="w3-rp">-</span>'; n = Math.round(Number(n)); return '<span class="w3-rp">' + (n < 0 ? '-' : '') + 'Rp&nbsp;' + ribu(Math.abs(n)) + '</span>'; }
  function hemat() { var R = window.WHL_RASA; if (H.classList.contains('hemat') || H.classList.contains('diam') || (R && R.hemat && R.hemat())) return true; try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function bunyi(n, x) { var R = window.WHL_RASA; if (R && R.bunyi) try { R.bunyi(n, x); } catch (e) { /* */ } }
  function getar(n) { var R = window.WHL_RASA; if (R && R.getar) try { R.getar(n); } catch (e) { /* */ } }
  function larik(x) { return Array.prototype.slice.call(x || []); }

  /* ---------- gambar 3D: img/b3 (SERVO) / img/b3m (MURATARA), dimuat saat layarnya dibuka. Tidak ada / gagal -> ikon 3D menu -> hilang rapi ---------- */
  function merah() { return H.getAttribute('data-site') === 'MTB'; }
  function alamat(n) { var k = merah() && V['b3m/' + n] ? 'b3m/' + n : 'b3/' + n; return V[k] ? ((window.WHL_KONFIG || {}).ASET_JAUH || '') + 'img/' + k + '.webp?v=' + V[k] : ''; }
  function gambar(n, kelas, cadangan) { var a = alamat(n); if (!a) return cadangan && window.WHL_ILUS ? '<span class="w3-gb ' + (kelas || '') + '">' + window.WHL_ILUS(cadangan) + '</span>' : ''; return '<img class="w3-gb ' + (kelas || '') + '" src="' + a + '" alt="" decoding="async" data-w3gb="' + esc(cadangan || '') + '">'; }
  window.addEventListener('error', function (e) { var t = e.target, c; if (!t || t.tagName !== 'IMG' || !t.hasAttribute('data-w3gb')) return; c = t.getAttribute('data-w3gb'); if (c && window.WHL_ILUS) { var s = D.createElement('span'); s.className = t.className; s.innerHTML = window.WHL_ILUS(c); if (t.parentNode) t.parentNode.replaceChild(s, t); } else t.style.display = 'none'; }, true);

  var IKON = { kiri: '<path d="M15 5l-7 7 7 7"/>', kanan: '<path d="M9 5l7 7-7 7"/>', cari: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>', cek: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', silang: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>', bagi: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>', unduh: '<path d="M12 4v11M8 11l4 4 4-4M5 19h14"/>', hapus: '<path d="M9 6h11v12H9l-6-6z"/><path d="M12.500 9.500l4 5M16.500 9.500l-4 5"/>', foto: '<path d="M4 8h4l1.500-2.500h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.300"/>', bawah: '<path d="M6 9l6 6 6-6"/>', tambah: '<path d="M12 5v14M5 12h14"/>', ubah: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>', segar: '<path d="M19 12a7 7 0 1 1-2.200-5.100M19 4v4h-4"/>', jam: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>', awas: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.500M12 17v.500"/>', sampah: '<path d="M5 7h14M9 7V4.500h6V7M7 7l1 12.500h8L17 7"/>', saring: '<path d="M4 6h16M7 12h10M10 18h4"/>' };
  function ikon(n) { return '<svg class="w3-ik" viewBox="0 0 24 24" aria-hidden="true">' + (IKON[n] || '') + '</svg>'; }

  /* ---------- bagian ---------- */
  function acak(s) { var h = 0, i; s = String(s || ''); for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997; return h % 6; }
  /** foto(nama, {src, besar}) : foto orang, atau inisial berwarna tetap per nama */
  function foto(nama, o) { o = o || {}; var t = String(nama || '?').trim(); return '<span class="w3-foto w3-w' + acak(t) + (o.besar ? ' besar' : '') + '" aria-hidden="true"><b>' + esc((t.charAt(0) || '?').toUpperCase()) + '</b>' + (o.src ? '<img src="' + esc(o.src) + '" alt="" onerror="this.remove()">' : '') + '</span>'; }
  /** baris atas: {judul, kecil, kembali:'data-g="kembali"', kananHtml} */
  function atas(o) { return '<div class="w3-atas"><button type="button" class="w3-bulat kb" ' + (o.kembali || '') + ' aria-label="Kembali">' + ikon('kiri') + '</button><div><small>' + esc(o.kecil || '') + '</small><h1>' + esc(o.judul) + '</h1></div>' + (o.kananHtml || '') + '</div>'; }
  /** kepala bergambar: atas + {label, angkaHtml, ketHtml, gambar, ikon (cadangan), batang:[{n,l,kini}], isiHtml, pendek} */
  function kepala(o) {
    var g = o.gambar ? gambar(o.gambar, 'w3-benda', o.ikon) : o.ikon && window.WHL_ILUS ? '<span class="w3-gb w3-benda w3-kecil">' + window.WHL_ILUS(o.ikon) + '</span>' : '';
    return '<header class="w3-kepala' + (o.pendek ? ' pendek' : '') + (g ? ' adaB' : '') + (o.batang && o.batang.length ? ' adaG' : '') + '"><i class="w3-kilau"></i>' + atas(o) + (o.angkaHtml ? '<div class="w3-total"><small>' + esc(o.label || '') + '</small>' + o.angkaHtml + (o.ketHtml ? '<p>' + o.ketHtml + '</p>' : '') + '</div>' : '') + g + (o.batang && o.batang.length ? batang(o.batang, o.batangJudul) : '') + (o.isiHtml || '') + '</header>';
  }
  /** batang([{n, l:'14', kini:true}]) : hanya dari angka yang benar ada. Semua nol -> tidak digambar */
  function batang(L, judul) { var m = Math.max.apply(0, L.map(function (x) { return Number(x.n) || 0; })); if (!(m > 0)) return ''; return '<div class="w3-batang" role="img" aria-label="' + esc(judul || 'Grafik') + '">' + L.map(function (x) { return '<span class="' + (x.kini ? 'kini' : '') + '"><i style="height:' + Math.max(5, Math.round((Number(x.n) || 0) / m * 100)) + '%"></i>' + (x.l ? '<em>' + esc(x.l) + '</em>' : '') + '</span>'; }).join('') + '</div>'; }
  /** tab([{t, n, attr}], urutan aktif) */
  function tab(L, a) { return '<div class="w3-tab" role="tablist" style="--w3t:' + a + ';--w3n:' + L.length + '"><i class="w3-pil"></i>' + L.map(function (x, i) { return '<button type="button" role="tab" aria-selected="' + (i === a) + '" class="' + (i === a ? 'on' : '') + '" ' + (x.attr || '') + '><span>' + esc(x.t) + '</span>' + (x.n ? '<em>' + esc(x.n) + '</em>' : '') + '</button>'; }).join('') + '</div>'; }
  /** chip saringan [{t, n, attr, on}] */
  function chip(L) { return '<div class="w3-chips">' + L.map(function (x) { return '<button type="button" class="w3-chip' + (x.on ? ' on' : '') + '" aria-pressed="' + !!x.on + '" ' + (x.attr || '') + '>' + esc(x.t) + (x.n || x.n === 0 ? ' <em>' + esc(x.n) + '</em>' : '') + '</button>'; }).join('') + '</div>'; }
  /** tahap(['Diajukan','Transfer'], langkah kini mulai 0, {gagal:true}) ; kini >= jumlah = semua selesai */
  function tahap(L, k, o) { var n = L.length, p = n < 2 ? 1 : Math.max(0, Math.min(1, (k >= n ? n - 1 : k > 0 ? k - 0.5 : 0) / (n - 1))); return '<span class="w3-tahap" style="--w3n:' + n + ';--w3p:' + p + '"><i class="rel"><u></u></i>' + L.map(function (x, i) { var g = i === k && o && o.gagal; return '<span class="' + (g ? 'gagal' : i < k ? 'sudah' : i === k ? 'kini' : '') + '"><b>' + (g ? ikon('silang') : i < k ? ikon('cek') : '') + '</b>' + esc(x) + '</span>'; }).join('') + '</span>'; }
  function lencana(t, w) { return t ? '<span class="w3-lenc ' + (w || '') + '">' + esc(t) + '</span>' : ''; }
  /** kartu({attr, nama, fotoNama, src, ket, angkaHtml, isiHtml, lencana:[teks, warna], tombol:{t, attr, warna}}) */
  function kartu(o) {
    return '<div class="w3-kartu" data-w3u><button type="button" class="isiK" ' + (o.attr || '') + '><span class="k1">' + (o.tanpaFoto ? '' : foto(o.fotoNama || o.nama, { src: o.src })) + '<span class="tx"><b>' + esc(o.nama) + '</b><small>' + esc(o.ket || '') + '</small></span>' + (o.lencana ? lencana(o.lencana[0], o.lencana[1]) : '') + '</span>' + (o.angkaHtml ? '<span class="nom">' + o.angkaHtml + '</span>' : '') + (o.isiHtml || '') + '</button>'
      + (o.tombol ? '<button type="button" class="w3-cepat ' + (o.tombol.warna || '') + '" ' + (o.tombol.attr || '') + '>' + esc(o.tombol.t) + '</button>' : '') + '</div>';
  }
  /** baris({attr, nama, ket, kananHtml, ikon, src}) ; tanpa attr = tidak bisa diketuk */
  function baris(o) { var t = o.attr ? 'button' : 'div'; return '<' + t + (o.attr ? ' type="button" ' + o.attr : '') + ' class="w3-baris" data-w3u>' + (o.ikon && window.WHL_ILUS ? '<span class="w3-ubin">' + window.WHL_ILUS(o.ikon) + '</span>' : o.tanpaFoto ? '' : foto(o.nama, { src: o.src })) + '<span class="tx"><b>' + esc(o.nama) + '</b><small>' + esc(o.ket || '') + '</small></span>' + (o.kananHtml || '') + '</' + t + '>'; }
  /** cincin({isi, dari, besarHtml, ket}) */
  function cincin(o) { var p = o.dari > 0 ? Math.max(0, Math.min(1, o.isi / o.dari)) : 0, k = 2 * Math.PI * 50; return '<div class="w3-cincin" role="img" aria-label="' + esc((o.isi || 0) + ' dari ' + (o.dari || 0) + ' ' + (o.ket || '')) + '"><svg viewBox="0 0 120 120"><circle class="alur" cx="60" cy="60" r="50"/>' + (p ? '<circle class="isi" cx="60" cy="60" r="50" stroke-dasharray="' + (k * p).toFixed(1) + ' ' + k.toFixed(1) + '"/>' : '') + '</svg><b>' + (o.besarHtml || esc(o.isi) + '<small>/' + esc(o.dari) + '</small>') + '</b><span>' + esc(o.ket || '') + '</span></div>'; }
  /** waktu([{t:'Okt', k:'750.000', s:'sudah'|'kini'|''}]) : garis waktu potongan */
  function waktu(L) { return '<ol class="w3-waktu">' + L.map(function (x) { return '<li class="' + (x.s || '') + '"><i>' + (x.s === 'sudah' ? ikon('cek') : '') + '</i><b>' + esc(x.t) + '</b><small>' + esc(x.k || '') + '</small></li>'; }).join('') + '</ol>'; }
  /** struk([[label, nilaiHtml]], [label, nilaiHtml]) */
  function struk(L, j) { return '<div class="w3-struk">' + L.map(function (x) { return '<div class="rinc"><span>' + esc(x[0]) + '</span><b>' + x[1] + '</b></div>'; }).join('') + (j ? '<div class="jml"><span>' + esc(j[0]) + '</span><b>' + j[1] + '</b></div>' : '') + '</div>'; }
  /** langkah formulir: langkah(1, ['Siapa','Berapa','Cek']) */
  function langkah(k, L) { return '<div class="w3-langkah" role="img" aria-label="Langkah ' + (k + 1) + ' dari ' + L.length + '"><div>' + L.map(function (x, i) { return '<i class="' + (i < k ? 'sudah' : i === k ? 'kini' : '') + '"></i>'; }).join('') + '</div><p><b>' + esc(L[k] || '') + '</b><span>' + (k + 1) + ' dari ' + L.length + '</span></p></div>'; }
  /** pilihan besar pengganti dropdown: [{t, k, attr, on, ikon}] */
  function pilihan(L, kolom) { return '<div class="w3-pilihan" style="--w3k:' + (kolom || 2) + '">' + L.map(function (x) { return '<button type="button" class="' + (x.on ? 'on' : '') + '" aria-pressed="' + !!x.on + '" ' + (x.attr || '') + '>' + (x.ikon && window.WHL_ILUS ? window.WHL_ILUS(x.ikon) : '') + '<span><b>' + esc(x.t) + '</b>' + (x.k ? '<small>' + esc(x.k) + '</small>' : '') + '</span></button>'; }).join('') + '</div>'; }
  /** deret foto orang: [{nama, k, attr, on, src}], attrCari = tombol Cari */
  function orang(L, attrCari) { return '<div class="w3-orang">' + L.map(function (x) { return '<button type="button" class="' + (x.on ? 'on' : '') + '" aria-pressed="' + !!x.on + '" ' + (x.attr || '') + '>' + foto(x.nama, { src: x.src }) + '<b>' + esc(String(x.nama || '').trim().split(/\s+/)[0]) + '</b><small>' + esc(x.k || '') + '</small></button>'; }).join('') + (attrCari ? '<button type="button" class="' + (L.length ? '' : 'on') + '" ' + attrCari + '><span class="w3-foto cariF">' + ikon('cari') + '</span><b>Cari</b><small>semua</small></button>' : '') + '</div>'; }
  /** jumlah besar yang bergerak. Ubah dengan ubahAngka(el, lama, baru) */
  function angkaBesar(n, satuan) { return '<div class="w3-angka" aria-live="polite" data-st="' + esc(satuan == null ? 'Rp' : satuan) + '">' + isiAngka(n, satuan == null ? 'Rp' : satuan) + '</div>'; }
  function isiAngka(n, st) { return (st === 'Rp' ? '<small>Rp</small>' : '') + ribu(n).split('').map(function (c) { return '<span class="dg">' + c + '</span>'; }).join('') + (st && st !== 'Rp' ? '<small class="bl">' + esc(st) + '</small>' : ''); }
  function ubahAngka(el, lama, baru) { if (!el) return; el.innerHTML = isiAngka(baru, el.getAttribute('data-st')); if (hemat()) return; var L = ribu(lama), N = ribu(baru), t = baru < lama; larik(el.querySelectorAll('.dg')).forEach(function (d, i) { if (L.charAt(i) !== N.charAt(i) || (L.length !== N.length && i >= L.length - 1)) an(d, [{ transform: 'perspective(300px) translateY(' + (t ? -60 : 60) + '%) rotateX(' + (t ? 70 : -70) + 'deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220, { delay: Math.min(5, i) * 14 }); }); }
  /** nominal cepat: [100000, 200000], aktif, fungsi attr(n) */
  function cepat(L, a, attr) { return '<div class="w3-cepatN">' + L.map(function (n) { return '<button type="button" class="' + (n === a ? 'on' : '') + '" ' + attr(n) + '>' + ribu(n) + '</button>'; }).join('') + '</div>'; }
  /** papan angka: attr(k) dipanggil untuk '0'..'9', '000', 'h' (hapus). tekan(nilai, k, maks) -> nilai baru + bunyi */
  function papan(attr, o) { var t = o && o.koma ? ',' : '000'; return '<div class="w3-papan">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', t, '0', 'h'].map(function (k) { return '<button type="button" ' + attr(k) + (k === 'h' ? ' aria-label="Hapus satu angka"' : '') + '>' + (k === 'h' ? ikon('hapus') : k) + '</button>'; }).join('') + '</div>'; }
  function tekan(n, k, maks) { n = Math.floor(Number(n) || 0); if (k === 'h') { bunyi('angka', -3); return Math.floor(n / 10); } var x = Number(String(n || '') + k); if (x > (maks || 99999999)) { bunyi('gagal'); getar('gagal'); return n; } bunyi('angka', k === '000' ? 10 : Number(k)); return x; }
  /** bukti foto: belum ada -> kotak ajakan; ada (src) -> gambar + Ganti + Hapus (salah foto selalu bisa dibetulkan) */
  function bukti(o) { if (!o.src) return '<button type="button" class="w3-bukti" ' + (o.attr || '') + ' data-w3u><span class="bIk">' + ikon('foto') + '</span><span><b>' + esc(o.judul) + '</b><small>' + esc(o.ket || 'Foto bisa diganti atau dihapus sebelum disimpan') + '</small></span></button>'; return '<div class="w3-bukti ada" data-w3u><button type="button" class="gb" ' + (o.attrLihat || '') + ' aria-label="Lihat foto"><img src="' + esc(o.src) + '" alt="' + esc(o.judul) + '"></button><span><b>' + esc(o.judul) + '</b><span class="dua"><button type="button" class="w3-kecilT" ' + (o.attr || '') + '>Ganti</button><button type="button" class="w3-kecilT" ' + (o.attrHapus || '') + '>Hapus</button></span></span></div>'; }
  /** tombol bawah: [{t atau html, attr, jenis:'utama'|'kedua'|'bahaya', mati, gambar}] */
  function bawah(L) { return '<div class="w3-dasar">' + L.map(function (x) { return '<button type="button" class="w3-' + (x.jenis || 'utama') + '" ' + (x.attr || '') + (x.mati ? ' disabled' : '') + '>' + (x.gambar ? gambar(x.gambar, '') : '') + '<span>' + (x.html || esc(x.t)) + '</span></button>'; }).join('') + '</div>'; }
  /** pemberitahuan: pesan('awas'|'baik'|'salah', judul, ketHtml, tombolHtml) */
  function pesan(w, j, k, t) { return '<div class="w3-pesan ' + w + '" role="' + (w === 'salah' ? 'alert' : 'status') + '">' + ikon(w === 'baik' ? 'cek' : 'awas') + '<div><b>' + esc(j) + '</b>' + (k ? '<p>' + k + '</p>' : '') + (t || '') + '</div></div>'; }
  /** layar kosong / gagal / memuat */
  function kosong(o) { return '<div class="w3-kosong" data-w3u>' + (o.gambar ? gambar(o.gambar, '', o.ikon) : o.ikon && window.WHL_ILUS ? '<span class="w3-gb">' + window.WHL_ILUS(o.ikon) + '</span>' : '') + '<b>' + esc(o.judul) + '</b><p>' + esc(o.ket || '') + '</p>' + (o.tombol ? '<button type="button" class="w3-kedua" ' + (o.tombol.attr || '') + '>' + esc(o.tombol.t) + '</button>' : '') + '</div>'; }
  function gagal(o) { return kosong({ gambar: 'sinyal', ikon: 'alarm', judul: o.judul || 'Belum bisa dimuat', ket: o.ket, tombol: o.tombol }); }
  function memuat(n) { var h = '', i; for (i = 0; i < (n || 3); i++) h += '<div class="w3-kartu w3-tunggu"><i></i><u></u><u></u></div>'; return '<div aria-busy="true" aria-label="Memuat">' + h + '</div>'; }
  /** layar sukses penuh. o: {judul, nama, ket, angkaHtml, rinci:[[label, html]], tombolHtml, bawah:[...]} ; sesudah tampil panggil rayakan(el) */
  function sukses(o) {
    return '<div class="w3-sukses"><div class="w3-sinar"></div><div class="w3-tmpCek"><div class="w3-cek" role="img" aria-label="Berhasil"><i style="background-image:url(' + alamat('cek-putar') + ')"></i></div></div><h2>' + esc(o.judul) + '</h2><div class="w3-celah"><i></i><div class="w3-kertas">' + (o.nama ? '<p class="siapa"><b>' + esc(o.nama) + '</b><small>' + esc(o.ket || '') + '</small></p>' : '') + (o.angkaHtml ? '<p class="nom">' + o.angkaHtml + '</p>' : '')
      + (o.rinci || []).map(function (x) { return '<div class="w3-kr"><span>' + esc(x[0]) + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div></div>' + (o.tombolHtml || '') + bawah(o.bawah || []) + '</div>';
  }
  function rayakan(akar) {
    setTimeout(function () { bunyi('sukses'); getar('sukses'); }, 190); var c = akar && akar.querySelector('.w3-cek'); if (!c || hemat()) return; var k = [], i, g = c.firstElementChild, lb = c.clientWidth || 168;
    for (i = 0; i <= 32; i++) k.push({ transform: 'translate3d(' + -((32 - i) % 16) * lb + 'px,0,0)', easing: 'steps(1)' });
    an(g, k, 900, { easing: 'cubic-bezier(.15,.6,.3,1)', delay: 120 }); an(c, [{ transform: 'translate3d(0,-90px,0) scale(.3)', opacity: 0 }, { transform: 'translate3d(0,8px,0) scale(1.08)', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }], 620, { delay: 100 });
    an(akar.querySelector('.w3-kertas'), [{ transform: 'translate3d(0,-102%,0)' }, { transform: 'none' }], 620, { delay: 420, easing: 'cubic-bezier(.3,.7,.3,1)' }); an(akar.querySelector('.w3-sinar'), [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], 700, { delay: 150 }); an(akar.querySelector('.w3-sukses h2'), [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, { delay: 320 });
  }
  /* ---------- struk jadi gambar PNG. Bagikan = membuka lembar bagikan HP saja, orangnya yang memilih tujuan ---------- */
  function polos(h) { var d = D.createElement('div'); d.innerHTML = h == null ? '' : h; return (d.textContent || '').replace(/ /g, ' ').trim(); }
  function strukGambar(o) {
    var R = o.rinci || [], w = 720, t = 430 + R.length * 58, c = D.createElement('canvas'), q; c.width = w; c.height = t; q = c.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, w, t); q.fillStyle = merah() ? '#a61b1b' : '#0c3f94'; q.fillRect(0, 0, w, 104);
    var f = function (u, b) { q.font = (b || 600) + ' ' + u + 'px "Plus Jakarta Sans",Arial,sans-serif'; }, muatT = function (s, u, b, l) { f(u, b); while (u > 18 && q.measureText(s).width > l) f(--u, b); };
    q.fillStyle = '#fff'; q.textAlign = 'center'; f(34, 800); q.fillText(o.judul || 'Struk', w / 2, 64); q.fillStyle = '#0a1b38'; muatT(o.nama || '', 36, 800, 640); q.fillText(o.nama || '', w / 2, 172); q.fillStyle = '#516079'; f(26); q.fillText(o.ket || '', w / 2, 212); q.fillStyle = '#0a1b38'; f(70, 800); q.fillText(polos(o.angkaHtml), w / 2, 304);
    q.strokeStyle = '#c3cfdf'; q.lineWidth = 3; q.setLineDash([10, 9]); q.beginPath(); q.moveTo(48, 344); q.lineTo(w - 48, 344); q.stroke();
    R.forEach(function (x, i) { var y = 400 + i * 58; q.textAlign = 'left'; q.fillStyle = '#516079'; f(27); q.fillText(x[0], 48, y); var l = q.measureText(x[0]).width; q.textAlign = 'right'; q.fillStyle = '#0a1b38'; muatT(polos(x[1]), 27, 800, w - 120 - l); q.fillText(polos(x[1]), w - 48, y); });
    return new Promise(function (ok, tolak) { try { c.toBlob(function (b) { if (b) ok(b); else tolak(new Error('Gambar struk gagal dibuat.')); }, 'image/png'); } catch (e) { tolak(e); } });
  }
  /** simpanStruk(o, 'kasbon-andi.png') : lewat WHL_BERKAS (Android: tersimpan di HP; iPhone: pratinjau + simpan) */
  function simpanStruk(o, nama) { return strukGambar(o).then(function (b) { return new Promise(function (ok, tolak) { var r = new FileReader(); r.onerror = function () { tolak(new Error('Gambar struk gagal dibaca.')); }; r.onload = function () { var s = String(r.result); ok(window.WHL_BERKAS.buka(nama, s.slice(s.indexOf(',') + 1), 'image/png')); }; r.readAsDataURL(b); }); }); }
  function bisaBagi() { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })); } catch (e) { return false; } }
  /** bagikanStruk : HP yang tidak mendukung lembar bagikan -> simpan gambar. Siapkan struknya dulu (siap = strukGambar(o)) supaya iPhone tidak menolak karena menunggu */
  function bagikanStruk(o, nama, siap) { if (!bisaBagi()) return simpanStruk(o, nama); return Promise.resolve(siap || strukGambar(o)).then(function (b) { return navigator.share({ files: [new File([b], nama, { type: 'image/png' })], title: o.judul || 'Struk' }); }).then(null, function (e) { if (e && e.name === 'AbortError') return ''; return simpanStruk(o, nama); }); }

  /* ---------- gerak ---------- */
  var MUDAH = 'cubic-bezier(.2,.78,.2,1)', P = 'perspective(1100px) ', HANTU = [], SENTUH = null, GULIR = [];
  function an(el, k, ms, o) { if (!el || !el.animate) return null; try { return el.animate(k, { duration: ms, easing: (o && o.easing) || MUDAH, delay: (o && o.delay) || 0, fill: 'backwards' }); } catch (e) { return null; } }
  function berurut(akar) { if (!akar || hemat()) return; larik(akar.querySelectorAll('[data-w3u]')).slice(0, 8).forEach(function (e, i) { an(e, [{ transform: 'perspective(700px) translate3d(0,34px,-60px) rotateX(-22deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 360, { delay: 50 + i * 40 }); }); }
  function sapuHantu() { HANTU.forEach(function (g) { clearTimeout(g._t); if (g.parentNode) g.parentNode.removeChild(g); }); HANTU = []; }
  function hantu(el, ms) { /* salinan mati layar lama: tidak bisa diketuk, tidak punya id, dibuang sendiri */
    var g = el.cloneNode(true), a = el.querySelectorAll('.w3-gulir,.ksnIsi'), b = g.querySelectorAll('.w3-gulir,.ksnIsi'); larik(g.querySelectorAll('[id]')).concat(g).forEach(function (x) { x.removeAttribute('id'); }); larik(g.querySelectorAll('video,iframe,canvas,input,textarea,select')).forEach(function (x) { x.style.visibility = 'hidden'; });
    g.classList.add('w3-hantu'); g.setAttribute('aria-hidden', 'true'); g.inert = true; el.parentNode.insertBefore(g, el.nextSibling); /* sesudah el: pencarian kelas tetap menemukan layar asli dulu */ larik(a).forEach(function (x, i) { if (b[i]) b[i].scrollTop = x.scrollTop; }); HANTU.push(g); g._t = setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); HANTU = HANTU.filter(function (x) { return x !== g; }); }, ms + 30); return g;
  }
  function asal(dari) { var r = dari && dari.isConnected !== false && dari.getBoundingClientRect && dari.getBoundingClientRect(); return r && r.width > 40 && r.height > 20 ? r : null; }
  function dariKartu(r, el) { var b = el.getBoundingClientRect(), w = b.width || innerWidth, h = b.height || innerHeight; return P + 'translate3d(' + (r.left + r.width / 2 - b.left - w / 2).toFixed(1) + 'px,' + (r.top + r.height / 2 - b.top - h / 2).toFixed(1) + 'px,0) rotateX(16deg) scale(' + (r.width / w).toFixed(3) + ',' + (r.height / h).toFixed(3) + ')'; }
  /** ganti(el, gambarUlang, {arah:'maju'|'mundur'|'diam', dari}) : el = .lapis yang isinya digambar ulang oleh fungsi gambarUlang (dijalankan LANGSUNG, tidak menunggu gerak).
   *  maju: posisi gulir layar lama diingat; mundur: dipulihkan. dari = kartu yang diketuk (layar rincian membesar dari sana). */
  function ganti(el, fn, o) {
    o = o || {}; var arah = o.arah || 'diam', g0 = el.querySelector('.w3-gulir,.ksnIsi'), y = g0 ? g0.scrollTop : 0, r = arah === 'maju' ? asal(o.dari) : null, ringan = hemat(), g = null; sapuHantu(); larik(el.getAnimations ? el.getAnimations() : []).forEach(function (a) { a.cancel(); });
    if (arah !== 'diam' && !ringan && el.parentNode && el.getElementsByTagName('*').length < 1600) g = hantu(el, 340); fn(); if (arah === 'diam') return;
    var rd = r ? dariKartu(r, el) : '', g1 = el.querySelector('.w3-gulir,.ksnIsi');
    if (arah === 'maju') { GULIR.push({ y: y, r: r }); if (GULIR.length > 12) GULIR.shift(); bunyi(r ? 'lembar' : 'masuk'); } else { var s = GULIR.pop(); if (g1 && s) g1.scrollTop = s.y; r = s && s.r; rd = r ? dariKartu(r, el) : ''; bunyi('kembali'); }
    if (ringan || !g) { an(el, [{ opacity: 0.2 }, { opacity: 1 }], 120); return; }
    var LUAR = P + 'translate3d(72%,0,-420px) rotateY(-38deg)', DALAM = P + (r ? 'translate3d(0,0,-190px)' : 'translate3d(-22%,0,-260px) rotateY(16deg)'); g.style.opacity = 0;
    if (arah === 'maju') { g.style.zIndex = 6; an(g, [{ transform: P + 'none', opacity: 1 }, { transform: DALAM, opacity: 0.35 }], 330); an(el, r ? [{ transform: rd, opacity: 0.25 }, { opacity: 1, offset: 0.35 }, { transform: P + 'none', opacity: 1 }] : [{ transform: LUAR, opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: P + 'none', opacity: 1 }], 340); berurut(el); }
    else { g.style.zIndex = 8; an(g, r ? [{ transform: P + 'none', opacity: 1 }, { opacity: 0.9, offset: 0.55 }, { transform: rd, opacity: 0 }] : [{ transform: P + 'none', opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: LUAR, opacity: 0 }], 300); an(el, [{ transform: DALAM, opacity: 0.45 }, { transform: P + 'none', opacity: 1 }], 300); }
  }
  /** pindahTab(el, gambarUlang, arah +1/-1) : isi di dalam .w3-kubus berputar tipis seperti kubus */
  function pindahTab(el, fn, arah) {
    var k0 = el.querySelector('.w3-kubus'), g = null, n = hemat(); if (k0 && !n && k0.getElementsByTagName('*').length < 1200) { g = D.createElement('div'); g.innerHTML = k0.innerHTML; larik(g.querySelectorAll('[id]')).forEach(function (x) { x.removeAttribute('id'); }); g.className = 'w3-pergi'; g.setAttribute('aria-hidden', 'true'); g.inert = true; } var t0 = el.querySelector('.w3-tab'), a0 = t0 ? t0.style.getPropertyValue('--w3t') : ''; fn(); bunyi('tab');
    var pl = el.querySelector('.w3-pil'), t1 = pl && pl.parentNode; if (pl && a0 !== '' && !n) an(pl, [{ transform: 'translateX(' + a0 * 100 + '%)' }, { transform: 'translateX(' + t1.style.getPropertyValue('--w3t') * 100 + '%)' }], 280); var k1 = el.querySelector('.w3-kubus'); if (!k1) return; if (!g) { an(k1, [{ opacity: 0.2 }, { opacity: 1 }], 120); return; }
    var w = k1.clientWidth / 2, K = function (s) { return 'perspective(1000px) translateZ(-' + w + 'px) rotateY(' + s + 'deg) translateZ(' + w + 'px)'; }, isi = k1.firstElementChild; k1.appendChild(g); an(g, [{ transform: K(0), opacity: 1 }, { opacity: 0.7, offset: 0.6 }, { transform: K(-80 * arah), opacity: 0 }], 340); g.style.opacity = 0; setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 360);
    if (isi && isi !== g) an(isi, [{ transform: K(80 * arah), opacity: 0 }, { opacity: 0.8, offset: 0.4 }, { transform: K(0), opacity: 1 }], 340);
  }
  /** lembar(isiHtml, {tutup:fn}) -> {el, tutup}. Ketuk di luar = tutup. Tombol Back HP: panggil tutup() dari fungsi kembali() menumu */
  function lembar(html, o) {
    var t = D.createElement('div'), tutupS = false; t.className = 'w3-tirai'; t.innerHTML = '<div class="w3-lembar" role="dialog" aria-modal="true">' + html + '</div>'; D.body.appendChild(t); bunyi('pop'); an(t, [{ opacity: 0 }, { opacity: 1 }], 180); if (!hemat()) an(t.firstChild, [{ transform: P + 'translate3d(0,100%,0) rotateX(-24deg)' }, { transform: P + 'translate3d(0,-10px,0)', offset: 0.75 }, { transform: 'none' }], 340);
    function tutup() { if (tutupS) return; tutupS = true; t.inert = true; t.style.pointerEvents = 'none'; bunyi('tutup'); var h = hemat(), a = an(t, [{ opacity: 1 }, { opacity: 0 }], h ? 90 : 190); t.style.opacity = 0; if (!h) an(t.firstChild, [{ transform: 'none' }, { transform: 'translate3d(0,100%,0)' }], 190); setTimeout(function () { t.remove(); }, a ? 200 : 0); if (o && o.tutup) o.tutup(); }
    t.addEventListener('click', function (e) { if (e.target === t) tutup(); }); return { el: t, tutup: tutup };
  }
  /** paralaks(el) : kepala ikut mundur saat isi digulir. Panggil sesudah menggambar; aman dipanggil berulang */
  function paralaks(el) { var g = el && el.querySelector('.w3-gulir'); if (!g || g._w3p || hemat()) return; g._w3p = 1; var tunda = 0; g.addEventListener('scroll', function () { if (tunda) return; tunda = requestAnimationFrame(function () { tunda = 0; var y = Math.min(260, g.scrollTop), a = g.querySelector('.w3-total'), b = g.querySelector('.w3-benda'); if (a) a.style.transform = y ? 'translate3d(0,' + y * 0.34 + 'px,0)' : ''; if (b) b.style.transform = y ? 'translate3d(0,' + y * 0.5 + 'px,0) scale(' + (1 - y * 0.0012) + ')' : ''; }); }, { passive: true }); }

  /* ---------- buka / tutup .lapis: otomatis untuk semua menu, tanpa mengubah kode menunya ---------- */
  var LEWATI = /\b(abLapis|lkmLapis|ascLapis|pinLapis|suksesLapis|onLapis|kgSpesial|pnLihat|pnGbLapis|kjaFoto|gpa|w3-hantu)\b/, CEPAT = /\b(pkaLapis)\b/; /* kamera, scan, PIN, peta: dibiarkan. Pos Kontrol (SOS / storing): versi paling cepat */
  D.addEventListener('pointerdown', function (e) { var b = e.target && e.target.closest && e.target.closest('button,[data-w3-dari]'); SENTUH = b ? { e: b.closest('.w3-kartu,[data-w3-dari]') || b, t: Date.now() } : null; }, true);
  function pasangLapis(el) {
    if (el._w3 || LEWATI.test(el.className)) return; el._w3 = 1; GULIR = []; var cepatS = CEPAT.test(el.className), ringan = hemat() || cepatS, r = !ringan && SENTUH && Date.now() - SENTUH.t < 900 ? asal(SENTUH.e) : null, gelap = null, buka = false;
    if (el.classList.contains('tampil')) return; el.classList.add('w3-g', ringan ? 'w3-ringan' : 'w3-penuh'); if (r && r.width < innerWidth * 0.98) { el.style.setProperty('--w3d', dariKartu({ left: r.left, top: r.top, width: r.width, height: r.height }, { getBoundingClientRect: function () { var s = parseFloat(getComputedStyle(el).left) || 0; return { left: s, top: 0, width: innerWidth - s, height: innerHeight }; } })); el.classList.add('w3-dari'); }
    if (!ringan) { gelap = D.createElement('i'); gelap.className = 'w3-gelap'; el.parentNode.insertBefore(gelap, el); }
    var lama = larik(D.querySelectorAll('body > .lapis.tampil')).filter(function (x) { return x !== el && !LEWATI.test(x.className); }).pop() || D.querySelector('#layarApp .isiWrap');
    function mundur(a, b) { if (ringan || !lama) return; if (!lama.classList.contains('lapis')) lama.style.transformOrigin = '50% ' + Math.round(innerHeight / 2 - lama.getBoundingClientRect().top) + 'px'; var S = lama.classList.contains('lapis') ? P + 'translate3d(-18%,0,-240px) rotateY(14deg)' : P + 'translate3d(-9%,0,-170px) rotateY(9deg)'; an(lama, a ? [{ transform: P + 'none' }, { transform: S }] : [{ transform: S }, { transform: P + 'none' }], b); }
    var tinggal = function () { /* daun terakhir: kelas tampil dilepas menunya, elemen dibuang 200 ms kemudian */ if (gelap) { gelap.classList.remove('on'); var g = gelap; gelap = null; setTimeout(function () { g.remove(); }, 230); } };
    var M = new MutationObserver(function () { var t = el.classList.contains('tampil'); if (t === buka) return; buka = t; if (t) { if (gelap) gelap.classList.add('on'); mundur(true, 340); bunyi('masuk'); setTimeout(function () { if (buka) berurut(el); }, 0); setTimeout(function () { el.classList.add('w3-sudah'); }, 360); } else { el.classList.add('w3-sudah'); el.style.pointerEvents = 'none'; mundur(false, 260); bunyi('kembali'); tinggal(); M.disconnect(); } });
    M.observe(el, { attributes: true, attributeFilter: ['class'] }); el._w3buang = function () { M.disconnect(); tinggal(); };
  }
  function mulai() { try { new MutationObserver(function (L) { L.forEach(function (m) { larik(m.addedNodes).forEach(function (n) { if (n.nodeType === 1 && n.classList.contains('lapis')) pasangLapis(n); }); larik(m.removedNodes).forEach(function (n) { if (n._w3buang) { n._w3buang(); n._w3buang = null; } }); }); }).observe(D.body, { childList: true }); } catch (e) { /* tanpa gerak: App tetap jalan seperti biasa */ } }
  if (D.body) mulai(); else D.addEventListener('DOMContentLoaded', mulai);

  W = { esc: esc, ribu: ribu, rupiah: rupiah, ikon: ikon, gambar: gambar, alamat: alamat, foto: foto, atas: atas, kepala: kepala, batang: batang, tab: tab, chip: chip, tahap: tahap, lencana: lencana, kartu: kartu, baris: baris, cincin: cincin, waktu: waktu, struk: struk, langkah: langkah, pilihan: pilihan, orang: orang, angkaBesar: angkaBesar, ubahAngka: ubahAngka, cepat: cepat, papan: papan, tekan: tekan, bukti: bukti, bawah: bawah, pesan: pesan, kosong: kosong, gagal: gagal, memuat: memuat,
    sukses: sukses, rayakan: rayakan, strukGambar: strukGambar, simpanStruk: simpanStruk, bagikanStruk: bagikanStruk, bisaBagi: bisaBagi, ganti: ganti, pindahTab: pindahTab, lembar: lembar, paralaks: paralaks, berurut: berurut, hemat: hemat };
  window.WHL_3D = W;
})();
