/* WHL App v3.36 — KUESIONER DRIVER: driver menilai pelayanan staf (anonim). Andro, 17 Nov 2026 malam.
 * Rancangan: Upgrade\poin-karyawan-17nov\USULAN.md §6 + mockup layar 4. Server: Vanesa (DASHBOARD PusatKsnDriver.gs).
 *   pusatKsnDriverStatus [token] -> {ok, periode, buka, staf:[{nik,nama,jabatan,pernah}], butir:[{id,nm,tanya}], terisi, minPenilai}
 *   pusatKsnDriverKirim  [token, rahasia, {nik, d:[0-5,...] (0 = tidak tahu), alasan, teks}] -> {ok, pesan, terisi}
 * ANONIM: "rahasia" = teks acak 48 huruf, dibuat SEKALI per akun di HP ini (pola kuesioner.js), tidak pernah ditampilkan.
 * Server memakai rahasia untuk tanda 1 driver 1x per staf (HMAC) tanpa menyimpan siapa menilai siapa.
 * Skala 1–5 wajah; nilai 1 wajib pilih alasan (Lama / Kasar / Tidak jelas / Pilih kasih / Lainnya + teks). Maks 10 staf per bulan,
 * nilai minimal 3 staf = +5 poin (dihitung server). Menu: Hub Poin WHL (khusus driver). Tanpa alert/confirm.
 * gaya-a-kuesioner-15des (Vanesa 15 Des; gaya A "Brankas biru"): gaya, wajah, dan skala dari WHL_KSN (kuesioner.js, dimuat lebih dulu). Anonim, aturan, antrean, dan panggilan server TIDAK berubah.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, N = window.WHL_KSN, R = window.WHL_RASA, Simpan = API.Simpan;
  var FN = { status: 'pusatKsnDriverStatus', kirim: 'pusatKsnDriverKirim' };
  var CTX = null, ST = null, lapisEl = null, PILIH = null, JWB = {}, ALASAN = [], CARI = false, KIRIM = false;
  var WAJAH = ['Buruk', 'Kurang', 'Cukup', 'Baik', 'Bagus'];
  var ALS = ['Lama', 'Kasar', 'Tidak jelas', 'Pilih kasih', 'Lainnya'];
  var BUTIR_DEF = [{ id: 'D1', nm: 'Ramah & sopan' }, { id: 'D2', nm: 'Cepat membantu / melayani' }, { id: 'D3', nm: 'Jelas & adil memberi info' }];
  var MAKS = 10, MIN_POIN = 3;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function punya(fn) { return API.Pusat.asli() && API.Pusat.punya(fn); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun() { var S = sesi(); return String((S && (S.idProfil || S.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function panggil(fn, args, ms) { var S = sesi(); if (!S || !S.tokenPusat) return Promise.reject(new Error('Belum masuk.')); return API.Pusat.panggil(fn, [S.tokenPusat].concat(args || []), ms || 30000); }
  function habis(h) { if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return true; } return false; }
  /* kuis-kirim-aman-30nov: penilaian disimpan di HP dulu + kirim ulang otomatis; server idempoten (rahasia HP + staf = baris yang sama) */
  if (window.WHL_KIRIM) WHL_KIRIM.daftar('ksd', { akun: function () { return akun(); },
    kirim: function (it) { return rahasia().then(function (rhs) { return panggil(FN.kirim, [rhs, it.data], 45000); }); },
    selesai: function (it, h) {
      if (ST && h && h.ok !== false) ST.staf.forEach(function (s) { if (s.nik === it.data.nik) { s.sudah = true; s.kurang = false; } });
      kabar(); if (lapisEl && !PILIH) gambar();
      if (CTX && CTX.roti && h) CTX.roti(h.ok !== false ? 'Penilaian yang tertunda sudah terkirim ✓' : 'Penilaian tertunda ditolak server: ' + (h.pesan || ''));
    } });
  function bannerAntre() { var n = window.WHL_KIRIM ? WHL_KIRIM.jumlah('ksd') : 0; return n ? W.pesan('awas', n + ' penilaian belum terkirim', 'Dikirim ulang otomatis. Jawaban aman di HP ini. Dihitung selesai setelah server menerima.', '<button type="button" class="w3-kedua" data-ksd="kirimUlang" style="width:100%;min-height:50px;font-size:15px;margin-top:12px">Kirim ulang sekarang</button>') : ''; }
  function driver(S) { S = S || sesi(); return !!(S && S.user && S.user.peran === 'driver'); }
  function pendek(n) { var p = String(n || '').trim().toLowerCase().split(/\s+/).filter(Boolean).map(function (w) { return w[0].toUpperCase() + w.slice(1); }); if (!p.length) return '-'; return p.length === 1 ? p[0] : p[0] + ' ' + p[1][0] + '.'; }

  /** rahasia penilai per akun di HP ini (dibuat sekali, tidak ditampilkan, tidak dihapus saat keluar akun) */
  function rahasia() {
    var kk = 'whlKsdRhs_' + akun();
    return Simpan.ambil(kk).then(function (r) {
      if (r && String(r).length >= 32) return r;
      var a = new Uint8Array(48), h = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', o = '';
      (window.crypto || window.msCrypto).getRandomValues(a); for (var i = 0; i < a.length; i++) o += h.charAt(a[i] % 64);
      return Simpan.taruh(kk, o).then(function () { return o; });
    });
  }

  function gaya() { N.gaya(); }
  function ket(t) { return '<p class="w3-ket">' + t + '</p>'; }

  /* ---------- data ---------- */
  function bulanTeks(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/), B = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']; return m ? B[+m[2] - 1] + ' ' + m[1] : String(p || ''); }
  function norm(h) {
    var d = h || {}, T = d.terisi, daftarTerisi = Array.isArray(T) ? T.map(String) : [];
    var staf = (Array.isArray(d.staf) ? d.staf : []).map(function (x) {
      var p = x.pernah, nik = String(x.nik || x.id || '');
      return { nik: nik, nama: x.nama || '', jabatan: x.jabatan || x.peran || '', pernah: !!p, ketPernah: typeof p === 'string' ? p : (x.ketPernah || ''),
        sudah: x.sudah === true || daftarTerisi.indexOf(nik) >= 0, tt: x.tt === true }; /* kuesioner-wajib-25nov: tidak kenal (server) */
    });
    var jml = Array.isArray(T) ? T.length : Number(T) || staf.filter(function (x) { return x.sudah; }).length;
    return { ok: d.ok !== false, aktif: d.aktif !== false, pesan: d.pesan || '', periode: bulanTeks(d.periode), buka: d.buka !== false, ketBuka: d.alasan || d.ketBuka || d.jadwal || '',
      staf: staf, butir: Array.isArray(d.butir) && d.butir.length ? d.butir : BUTIR_DEF, terisi: jml, maks: Number(d.maksStaf || d.maks) || MAKS, minPoin: Number((d.poin && d.poin.minStaf) || d.minPoin) || MIN_POIN, minPenilai: Number(d.minPenilai) || 10,
      /* API-APP.md §4b (Hesti) */ tampil: d.tampil !== false, boleh: d.boleh !== false, pesanBoleh: d.pesanBoleh || '', catatan: d.catatan || '', poinBesar: Number(d.poin && d.poin.poin) || 5, dapatPoin: !!(d.poin && d.poin.dapat),
      alasanPilihan: Array.isArray(d.alasanPilihan) && d.alasanPilihan.length ? d.alasanPilihan : ALS, wajib: d.wajib && typeof d.wajib === 'object' ? d.wajib : null };
  }
  function muat() {
    return panggil(FN.status, [], 45000).then(function (h) { if (habis(h)) return null; ST = norm(h); return periksaKurang().then(function () { return ST; }); }); /* kuesioner-semua-butir-25nov */
  }

  /* ---------- lapis ---------- */
  /** lapis(isi, isi W.kepala, html tombol bawah). Layar yang sama digambar ulang = posisi gulir tetap. */
  function lapis(isi, o, bawah) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis ksdLapis qsL w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik);
    }
    var k = { judul: 'Nilai pelayanan staf', kecil: 'Kuesioner anonim', kembali: 'data-ksd="tutup"', gambar: 'kuesioner', ikon: 'kuesioner', label: 'Penilaian driver', angkaHtml: '<b class="teks">Nilai staf</b>' }; Object.keys(o || {}).forEach(function (x) { k[x] = o[x]; });
    var kini = PILIH ? 'f' + PILIH.nik : 'd', g = lapisEl.querySelector('.w3-gulir'), y = g && lapisEl.getAttribute('data-kini') === kini ? g.scrollTop : 0;
    lapisEl.setAttribute('data-kini', kini); if (PILIH) lapisEl.setAttribute('data-hub', 'tanpa'); else lapisEl.removeAttribute('data-hub');
    lapisEl.innerHTML = '<div class="ksnKp" style="display:none"><button type="button" class="kb" data-ksd="tutup" aria-label="Kembali"></button></div><div class="w3-gulir">' + W.kepala(k) + '<main class="w3-isi w3-naik' + (bawah ? ' qsDua' : '') + '">' + isi + '</main></div>' + (bawah || '');
    if (y) lapisEl.querySelector('.w3-gulir').scrollTop = y;
  }
  /** dari form kembali ke daftar dengan gerak mundur */
  function keDaftar() { PILIH = null; JWB = {}; ALASAN = []; if (lapisEl && /^f/.test(lapisEl.getAttribute('data-kini') || '')) W.ganti(lapisEl, gambar, { arah: 'mundur' }); else gambar(); }
  function tutup() { if (!lapisEl) return false; var d = lapisEl; lapisEl = null; PILIH = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function kosong(j, k, tb) { var o = { judul: j, ket: k, tombol: tb ? { t: 'Coba lagi', attr: 'data-ksd="ulang"' } : null }; if (tb) return W.gagal(o); o.gambar = 'jadwal'; o.ikon = 'jadwal'; return W.kosong(o); }

  function buka(ctx) {
    CTX = ctx || CTX; gaya(); PILIH = null; CARI = false;
    if (!punya(FN.status)) { roti('Kuesioner driver belum tersedia di server.'); return; }
    lapis(W.memuat(3));
    muat().then(function () { if (lapisEl) gambar(); }, function (e) { if (lapisEl) lapis(kosong('Belum bisa dimuat', e.message, true)); });
  }
  function gambar() {
    if (!ST) return;
    kabar(); /* kuesioner-wajib-25nov */
    if (ST.aktif === false || ST.ok === false) { lapis(kosong(ST.aktif === false ? 'Kuesioner belum dibuka' : 'Belum bisa dimuat', ST.pesan, ST.ok === false)); return; }
    if (ST.tampil === false) { lapis(kosong('Khusus driver', 'Kuesioner ini untuk driver menilai pelayanan staf.')); return; }
    if (PILIH) { gambarForm(); return; }
    var sisa = Math.max(0, ST.maks - ST.staf.filter(function (x) { return x.sudah; }).length), h = ''; /* kuis-kirim-aman-30nov (Bugi #4): jatah dari daftar staf SAAT INI (penghitung server ikut menghitung staf yang sudah nonaktif -> staf terakhir dulu "Maks") */
    var k = ST.buka ? { label: 'Sudah kamu nilai, ' + (ST.periode || 'bulan ini'), angkaHtml: '<b>' + ST.terisi + '<i>dari maks ' + ST.maks + '</i></b>', ketHtml: 'Minimal ' + ST.minPoin + ' staf = +' + ST.poinBesar + ' poin' + (ST.dapatPoin ? ' (sudah dapat)' : ''), isiHtml: N.maju(Math.min(ST.terisi, ST.maks), ST.maks) }
      : { gambar: 'jadwal', label: 'Kuesioner ' + (ST.periode || ''), angkaHtml: '<b class="teks">Belum dibuka</b>' };
    if (!ST.buka) h += W.pesan('awas', 'Kuesioner sedang tutup', esc(ST.pesan || ST.ketBuka || 'Kuesioner dibuka tiap tanggal 25 sampai akhir bulan.'));
    else if (!ST.boleh) h += W.pesan('salah', 'Belum bisa menilai', esc(ST.pesanBoleh || 'Kamu belum bisa menilai bulan ini.'));
    h += bannerAntre(); /* kuis-kirim-aman-30nov */
    var P = ST.staf.filter(function (x) { return x.pernah; }), L = ST.staf.filter(function (x) { return !x.pernah; });
    h += '<h2>Pernah menangani kamu<small>bulan ini, dari tiket dan DO</small></h2>' + (P.length ? P.map(function (x) { return org(x, sisa); }).join('') : ket('Belum ada data staf yang menangani kamu bulan ini.'));
    var wjb = !!(ST.wajib && ST.wajib.aktif); /* kuesioner-wajib-25nov */
    if (L.length && !CARI && !wjb) h += '<button type="button" class="w3-kedua" data-ksd="cari" style="width:100%;margin:4px 0 16px">Cari staf lain (' + L.length + ')</button>';
    if (L.length && (CARI || wjb)) h += '<h2>Staf lain<small>' + L.length + ' orang</small></h2><input class="w3-isian qsCari" type="search" placeholder="Cari nama atau jabatan" aria-label="Cari staf" data-ksd="saring">'
      + '<div id="ksdLain">' + L.map(function (x) { return org(x, sisa); }).join('') + '</div>';
    h += W.pesan('baik', 'Anonim', 'Nilaimu tidak tercatat dengan namamu. Hasil staf baru tampil kalau minimal ' + ST.minPenilai + ' driver menilai. Siapa yang menilai tidak pernah ditampilkan ke siapa pun.');
    lapis(h, k);
  }
  function org(x, sisa) {
    var bisa = ST.buka && ST.boleh, aktif = bisa && (x.sudah || sisa > 0); /* sudah:true masih bisa DIUBAH dari HP yang sama (kunci rahasia) */
    var st = !x.sudah && window.WHL_KIRIM && WHL_KIRIM.ada('ksd', (ST.periode || '') + '|' + x.nik) ? W.lencana('Antre kirim', '') /* kuis-kirim-aman-30nov */ : x.sudah && x.kurang && wajibAktif() ? W.lencana('Lengkapi', '') : x.sudah ? (bisa ? W.lencana('Ubah', 'hijau') : '') + '<span class="qsIk" role="img" aria-label="Sudah dinilai">' + W.ikon('cek') + '</span>' : !bisa || sisa <= 0 ? W.lencana(!ST.buka ? 'Tutup' : !ST.boleh ? 'Terkunci' : 'Maks', 'abu') : '<span class="qsIsi">Nilai</span>';
    return '<button type="button" class="qsOr ksdOrg"' + (aktif ? ' data-ksd="nilai:' + esc(x.nik) + '"' : ' aria-disabled="true"') + ' data-cari="' + esc((x.nama + ' ' + x.jabatan).toLowerCase()) + '">' + W.foto(x.nama) + '<span class="tx"><b>' + esc(pendek(x.nama)) + '</b><small>' + esc([x.jabatan, x.ketPernah].filter(String).join(' · ')) + '</small></span>' + st + '</button>';
  }
  function gambarForm() {
    var x = PILIH, B = ST.butir, ada1 = B.some(function (b) { return JWB[b.id] === 1; }), lengkap = wajibAktif() ? B.every(function (b) { return JWB[b.id] >= 1; }) : B.every(function (b) { return JWB[b.id] >= 0; }) && B.some(function (b) { return JWB[b.id] >= 1; }); /* kuesioner-semua-butir-25nov */
    var wj = wajibAktif(), terisi = B.filter(function (b) { return JWB[b.id] >= 0; }).length, h = '';
    if (wj && x.sudah && x.kurang) h += W.pesan('awas', 'Penilaianmu untuk staf ini belum lengkap', 'Nilai semua pertanyaan lalu kirim lagi.');
    h += ket(wj ? 'Pilih wajah yang paling cocok. <b>Semua pertanyaan wajib dinilai.</b>' : 'Pilih wajah yang paling cocok. Tidak kenal orangnya? Tekan <b>Lewati</b>, tidak ada yang dikirim.');
    B.forEach(function (b) {
      var v = JWB[b.id] || 0, kos = wj && !(JWB[b.id] >= 1);
      h += '<div class="w3-kotak qsBt' + (kos ? ' kurang" data-kosong="1' : '') + '"><h3>' + esc(b.nm || b.id) + '</h3>' + (b.tanya ? '<span class="w3-ketB">' + esc(b.tanya) + '</span>' : '') + N.skala({ nm: b.nm || b.id, v: v, label: WAJAH, attr: function (n) { return 'data-ksd="n:' + esc(b.id) + ':' + n + '"'; } })
        + '<span class="qsLb' + (v ? '' : kos ? ' wjb' : ' blm') + '">' + (v ? WAJAH[v - 1] : kos ? 'Belum dinilai (wajib)' : JWB[b.id] === 0 ? 'Tidak tahu' : 'Belum dinilai') + '</span>' + (wj ? '' : '<button type="button" class="qsTt' + (JWB[b.id] === 0 ? ' on' : '') + '" aria-pressed="' + (JWB[b.id] === 0) + '" data-ksd="n:' + esc(b.id) + ':0">Tidak tahu</button>') + '</div>'; /* kuesioner-semua-butir-25nov: tanpa Tidak tahu saat wajib */
    });
    if (ada1) {
      h += '<div class="w3-kotak"><h3>Nilai 1 wajib pilih alasan</h3><div class="qsAls" role="radiogroup" aria-label="Alasan">' + ST.alasanPilihan.map(function (a) { return '<button type="button" class="' + (ALASAN.indexOf(a) >= 0 ? 'on' : '') + '" role="radio" aria-checked="' + (ALASAN[0] === a) + '" data-ksd="als:' + esc(a) + '">' + esc(a) + '</button>'; }).join('') + '</div>'
        + (ALASAN.indexOf('Lainnya') >= 0 ? '<input class="w3-isian" style="margin-top:14px" id="ksdAlasan" maxlength="120" placeholder="Tulis alasan singkat" aria-label="Alasan" autocomplete="off">' : '') + '</div>';
    }
    if (wj && !lengkap) h += '<div id="ksdKosongInfo">' + W.pesan('awas', 'Belum dinilai', B.filter(function (b) { return !(JWB[b.id] >= 1); }).map(function (b) { return esc(b.nm || b.id); }).join(', ')) + '</div>';
    var simpanTeks = lapisEl && lapisEl.querySelector('#ksdAlasan') ? lapisEl.querySelector('#ksdAlasan').value : '';
    lapis(h, { judul: pendek(x.nama), kecil: x.jabatan || 'Staf', gambar: '', ikon: '', angkaHtml: '', isiHtml: '<div class="w3-siapa" style="margin-top:14px">' + W.foto(x.nama, { besar: true }) + '<b>' + terisi + ' dari ' + B.length + ' pertanyaan terisi</b><small>1 buruk, 5 bagus</small></div>' + N.maju(terisi, B.length) },
      N.dasar('ksdPesan', '<button type="button" class="w3-kedua" data-ksd="lewati">' + (wj ? 'Ke daftar' : 'Lewati') + '</button><button type="button" class="w3-utama" data-ksd="kirim"' + (lengkap && !KIRIM ? '' : ' disabled') + '>' + (KIRIM ? 'Mengirim…' : 'Kirim penilaian') + '</button>'));
    var el = lapisEl.querySelector('#ksdAlasan'); if (el && simpanTeks) el.value = simpanTeks; /* teks dipertahankan saat layar digambar ulang (tidak diubah tiap ketikan) */
  }
  function pesan(t) { var el = lapisEl && lapisEl.querySelector('#ksdPesan'); if (el) el.textContent = t || ''; }
  function kirim() {
    var x = PILIH, B = ST.butir; if (!x || KIRIM) return;
    var d = B.map(function (b) { return JWB[b.id] == null ? -1 : JWB[b.id]; }); /* 0 = tidak tahu (API-APP.md §4) */
    if (wajibAktif() && d.some(function (n) { return !(n >= 1 && n <= 5); })) { pesan('Semua pertanyaan wajib dinilai.'); return; } /* kuesioner-semua-butir-25nov */
    if (d.some(function (n) { return !(n >= 0 && n <= 5); }) || !d.some(function (n) { return n >= 1; })) { pesan('Isi semua pertanyaan dulu (boleh Tidak tahu), atau tekan Lewati.'); return; }
    var teks = lapisEl.querySelector('#ksdAlasan') ? String(lapisEl.querySelector('#ksdAlasan').value || '').trim() : '';
    var alasan = '';
    if (d.indexOf(1) >= 0) {
      if (!ALASAN.length) { pesan('Ada nilai 1: pilih alasannya dulu.'); return; }
      if (ALASAN.indexOf('Lainnya') >= 0 && teks.length < 5) { pesan('Tulis alasan "Lainnya" minimal 5 huruf.'); return; }
      alasan = ALASAN.join(', ');
    }
    KIRIM = true; gambarForm();
    var dataK = { nik: x.nik, d: d, alasan: alasan, teks: alasan ? teks : '' }; /* kuis-kirim-aman-30nov: simpan di HP dulu, kirim + ulang otomatis */
    (window.WHL_KIRIM ? WHL_KIRIM.kirim('ksd', (ST.periode || '') + '|' + x.nik, dataK, { ms: 45000, cepat: [2000, 5000] }).then(function (r) { if (r.status === 'login') return { login: false }; if (r.status === 'antre') return { antre: true, pesan: r.alasan }; return r.h; })
      : rahasia().then(function (rhs) { return panggil(FN.kirim, [rhs, dataK], 45000); })).then(function (h) {
      KIRIM = false; if (habis(h)) return;
      if (h && h.antre) { if (R && R.bunyi) R.bunyi('gagal'); roti('Belum terkirim (' + (h.pesan || 'sinyal') + '). Dikirim ulang otomatis — jawaban aman di HP ini.'); keDaftar(); return; }
      if (!h || h.ok === false) { if (R && R.bunyi) R.bunyi('gagal'); gambarForm(); pesan((h && h.pesan) || 'Belum bisa dikirim. Coba lagi.'); return; }
      if (R && R.bunyi) R.bunyi('sukses'); if (R && R.getar) R.getar('sukses');
      var lama = x.sudah; ST.staf.forEach(function (s) { if (s.nik === x.nik) { s.sudah = true; s.kurang = false; } }); if (h.dapatPoin) ST.dapatPoin = true;
      ST.terisi = h.terisi != null ? (Array.isArray(h.terisi) ? h.terisi.length : Number(h.terisi) || ST.terisi) : ST.terisi + (lama ? 0 : 1);
      roti(h.pesan || ('Terkirim. Terima kasih! Sudah ' + ST.terisi + ' staf dinilai' + (ST.terisi >= ST.minPoin ? '.' : ', ' + (ST.minPoin - ST.terisi) + ' lagi untuk +5 poin.')));
      keDaftar();
    }, function (e) { KIRIM = false; gambarForm(); pesan(e.message); });
  }
  /* kuesioner-semua-butir-25nov: selama wajib semua butir wajib; penilaian lama yang belum lengkap = "Lengkapi" (dicek server pakai rahasia HP) */
  function wajibAktif() { return !!(ST && ST.wajib && ST.wajib.aktif); }
  function periksaKurang() {
    if (!wajibAktif() || !ST.buka || !ST.boleh) return Promise.resolve();
    return rahasia().then(function (rhs) { return panggil(FN.kirim, [rhs, { periksa: true }], 45000); }).then(function (h) {
      if (h && h.ok && h.periksa) { var k = h.kurang || []; ST.staf.forEach(function (s) { s.kurang = k.indexOf(s.nik) >= 0; }); }
    }, function () { /* server lama / sinyal */ });
  }
  /* kuesioner-wajib-25nov: kabar ke gerbang wajib (tanpa RPC) */
  function kabar() { setTimeout(function () { try { document.dispatchEvent(new CustomEvent('whl-ksn-berubah', { detail: { jenis: 'driver' } })); } catch (e) { /* */ } }, 0); }
  /** status wajib dari data terakhir: {aktif, selesai, beres, jumlah, periode} atau null (server lama) */
  function wajib() {
    if (!ST || !ST.wajib) return null; var W = ST.wajib, beres = ST.staf.filter(function (s) { return s.sudah && !s.kurang; }).length, target = Number(W.target || W.jumlah) || ST.staf.length; /* hanya yang DINILAI */
    return { aktif: !!W.aktif && ST.buka && ST.boleh, selesai: beres >= target, beres: Math.min(beres, target), jumlah: target, periode: ST.periode };
  }
  function klik(ev) {
    var b = ev.target.closest('[data-ksd]'); if (!b || !lapisEl || !lapisEl.contains(b)) return; var n = b.getAttribute('data-ksd');
    if (n === 'saring') return;
    if (n === 'tutup') { if (PILIH) { keDaftar(); return; } if (R && R.bunyi) R.bunyi('tutup'); tutup(); return; }
    if (n === 'ulang') { buka(); return; }
    if (n === 'cari') { CARI = true; gambar(); var c = lapisEl.querySelector('[data-ksd="saring"]'); if (c) c.focus(); return; }
    if (n === 'lewati') { keDaftar(); return; }
    if (n === 'kirim') { kirim(); return; }
    if (n === 'kirimUlang') { b.disabled = true; b.textContent = 'Mengirim…'; if (window.WHL_KIRIM) WHL_KIRIM.dorong().then(function () { return muat(); }).then(function () { if (lapisEl) gambar(); }, function () { if (lapisEl) gambar(); }); return; } /* kuis-kirim-aman-30nov */
    if (n.indexOf('nilai:') === 0 && !(ST.buka && ST.boleh)) { roti(ST.pesanBoleh || ST.ketBuka || 'Kamu belum bisa menilai bulan ini.'); return; }
    if (n.indexOf('nilai:') === 0) { var nik = n.slice(6); PILIH = ST.staf.filter(function (s) { return s.nik === nik; })[0] || null; JWB = {}; ALASAN = []; if (R && R.getar) R.getar(); W.ganti(lapisEl, gambar, { arah: 'maju', dari: b }); return; }
    if (n.indexOf('n:') === 0) { var p = n.split(':'); JWB[p[1]] = +p[2]; if (!ST.butir.some(function (x) { return JWB[x.id] === 1; })) ALASAN = []; if (R && R.getar) R.getar(); gambarForm(); return; }
    if (n.indexOf('als:') === 0) { var a = n.slice(4); ALASAN = ALASAN[0] === a ? [] : [a]; gambarForm(); /* server: alasan = SALAH SATU alasanPilihan */ }
  }
  /* saring daftar staf lain: hanya membaca value input */
  document.addEventListener('input', function (ev) {
    var t = ev.target; if (!t || !t.getAttribute || t.getAttribute('data-ksd') !== 'saring' || !lapisEl) return; var q = String(t.value || '').toLowerCase().trim();
    [].forEach.call(lapisEl.querySelectorAll('#ksdLain .ksdOrg'), function (el) { el.style.display = !q || (el.getAttribute('data-cari') || '').indexOf(q) >= 0 ? '' : 'none'; });
  });

  function boleh(S) { return driver(S) && punya(FN.status) && punya(FN.kirim); }
  /** item menu [ikon, label, aksi, lencana, id] (dipakai WHL_POIN.menu -> Hub Poin WHL) */
  function menu(S) { return boleh(S) ? [['kuesioner', 'Nilai staf', 'ksd', 0, 'ksd']] : []; }
  function bukaKe(ke, ctx) { if (ke !== 'ksd') return false; buka(ctx); return true; }
  function lupakan() { ST = null; PILIH = null; JWB = {}; ALASAN = []; CARI = false; tutup(); }
  window.WHL_KSD = { buka: buka, bukaKe: bukaKe, boleh: boleh, menu: menu, tutup: tutup, lupakan: lupakan, FN: FN, /* kuesioner-wajib-25nov: */ muatStatus: function (ctx) { CTX = ctx || CTX; return muat(); }, wajib: wajib, terbuka: function () { return !!lapisEl; }, _uji: { norm: norm, st: function () { return ST; } } };
})();
