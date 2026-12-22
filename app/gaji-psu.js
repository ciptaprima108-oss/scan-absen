/* gaji-psu.js — gaji-psu-mtb-21des (Dodi, 21 Des 2026). HANYA MURATARA, dibuka dari layar Gaji driver MURATARA (gaji-mtb.js).
   Reza: "Gaji nanti buat sesuai rekonsil PSU bro ... mana data PSU itulah gaji kita bro.. sisanya masuk bulan depan" · "Sebulan 4 file bro".
   Unggah file Berita Acara PSU per periode (PDF scan / Excel) -> server membaca No. tiket SBL -> PRATINJAU (cocok / tidak cocok / mirip salah ketik /
   trip App yang belum ada) -> Simpan. File tersimpan bisa Lihat, Ganti, Batal (ketuk dua kali). Tanpa alert/confirm/prompt.
   Server: gjPsuDaftar / gjPsuBaca / gjPsuSimpan / gjPsuBuang / gjPsuBatal / gjPsuLihat (GajiPsuMtb.gs, INPUTDO MTB). SERVO tidak terpengaruh. */
(function () {
  'use strict';
  var O = null, el = null, per = '', D = null, P = null, galat = '', info = '', sibuk = '', urut = 0, batalSiap = '', gantiId = '', input = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var MULAI = '2026-12'; /* sama dengan GJPSU_MULAI di GajiPsuMtb.gs */
  function bulan(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? NB[+m[2] - 1] + ' ' + m[1] : String(p || '-'); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? +m[3] + ' ' + NB[+m[2] - 1].slice(0, 3) : String(t || '-'); }
  function roti(t) { if (O && O.roti) O.roti(t); }
  function panggil(fn, d, ms) { return O.panggil(fn, d, ms); }
  function muat() {
    var no = ++urut; sibuk = 'muat'; galat = ''; gambar();
    panggil('gjPsuDaftar', { bulan: per }, 60000).then(function (h) { if (no !== urut) return; sibuk = ''; if (!h || !h.ok) { galat = (h && h.pesan) || 'Gagal memuat.'; } else D = h; gambar(); },
      function (e) { if (no !== urut) return; sibuk = ''; galat = e.message || 'Gagal memuat.'; gambar(); });
  }
  function pilihFile(ganti) { gantiId = ganti || ''; if (!input) { input = document.createElement('input'); input.type = 'file'; input.accept = '.pdf,.xlsx,.xls,.csv,application/pdf'; input.style.display = 'none'; input.onchange = function () { var f = input.files && input.files[0]; input.value = ''; if (f) baca(f); }; document.body.appendChild(input); } input.click(); }
  function baca(f) {
    if (f.size > 10 * 1024 * 1024) { galat = 'File lebih dari 10 MB. Minta file yang lebih kecil / Excel dari PSU.'; return gambar(); }
    var no = ++urut; sibuk = 'baca'; galat = ''; info = ''; P = null; gambar();
    var fr = new FileReader();
    fr.onerror = function () { if (no !== urut) return; sibuk = ''; galat = 'File tidak bisa dibuka di HP ini.'; gambar(); };
    fr.onload = function () {
      var s = String(fr.result || ''), i = s.indexOf(',');
      panggil('gjPsuBaca', { nama: f.name, mime: f.type || '', b64: i > -1 ? s.slice(i + 1) : '', bulan: per }, 240000).then(function (h) {
        if (no !== urut) return; sibuk = '';
        if (!h || !h.ok) { galat = (h && h.pesan) || 'File tidak terbaca.'; return gambar(); }
        P = h; P.bulanPilih = h.bulan || per; P.awalPilih = h.awal || ''; P.akhirPilih = h.akhir || ''; gambar();
      }, function (e) { if (no !== urut) return; sibuk = ''; galat = e.message || 'Gagal membaca file.'; gambar(); });
    };
    fr.readAsDataURL(f);
  }
  function simpan() {
    if (!P || sibuk) return; var no = ++urut; sibuk = 'simpan'; galat = ''; gambar();
    panggil('gjPsuSimpan', { token: P.token, bulan: P.bulanPilih, awal: P.awalPilih, akhir: P.akhirPilih, ganti: gantiId }, 120000).then(function (h) {
      if (no !== urut) return; sibuk = '';
      if (!h || !h.ok) { galat = (h && h.pesan) || 'Gagal simpan.'; return gambar(); }
      info = h.pesan + (h.lengkap ? ' Bulan ' + bulan(h.bulan) + ' sudah LENGKAP: trip yang tidak ada di rekonsil dibawa ke bulan depan.' : ' Bulan ' + bulan(h.bulan) + ' belum lengkap (periode lain belum diunggah), trip belum dipindah.');
      P = null; gantiId = ''; per = h.bulan || per; if (O.berubah) O.berubah(); muat();
    }, function (e) { if (no !== urut) return; sibuk = ''; galat = e.message || 'Gagal simpan.'; gambar(); });
  }
  function buang() { if (!P) return; var t = P.token; P = null; gantiId = ''; info = 'Pratinjau dibatalkan, file tidak disimpan.'; gambar(); panggil('gjPsuBuang', { fileId: t }, 30000).then(function () {}, function () {}); }
  function batal(id) {
    if (batalSiap !== id) { batalSiap = id; gambar(); setTimeout(function () { if (batalSiap === id) { batalSiap = ''; gambar(); } }, 5000); return; }
    batalSiap = ''; var no = ++urut; sibuk = 'batal:' + id; galat = ''; gambar();
    panggil('gjPsuBatal', { id: id }, 120000).then(function (h) { if (no !== urut) return; sibuk = ''; if (!h || !h.ok) { galat = (h && h.pesan) || 'Gagal batal.'; return gambar(); } info = h.pesan; if (O.berubah) O.berubah(); muat(); },
      function (e) { if (no !== urut) return; sibuk = ''; galat = e.message || 'Gagal batal.'; gambar(); });
  }
  function lihat(id) {
    var no = ++urut; sibuk = 'lihat:' + id; galat = ''; gambar();
    panggil('gjPsuLihat', { id: id }, 120000).then(function (h) {
      if (no !== urut) return; sibuk = '';
      if (!h || !h.ok) { galat = (h && h.pesan) || 'File tidak bisa dibuka.'; return gambar(); }
      gambar(); if (window.WHL_EKSPOR && window.WHL_EKSPOR.simpan) window.WHL_EKSPOR.simpan(h.nama, h.b64, h.mime); else galat = 'Penyimpan berkas belum termuat.';
    }, function (e) { if (no !== urut) return; sibuk = ''; galat = e.message || 'Gagal.'; gambar(); });
  }
  function baris(a, b, k) { return '<div class="gjmR"><span>' + esc(a) + (k ? '<small>' + esc(k) + '</small>' : '') + '</span><b>' + esc(b) + '</b></div>'; }
  function hPratinjau() {
    var h = '<div class="kartu" aria-live="polite"><span class="gjmSub" style="display:block;margin-top:0">Pratinjau · ' + esc(P.nama) + '</span>';
    if (P.pesan) h += '<div class="gjmGalat" role="alert" style="margin:6px 0"><p>' + esc(P.pesan) + '</p></div>';
    h += baris('Periode', (P.periode ? 'Periode ' + P.periode + ' · ' : '') + tgl(P.awalPilih) + ' – ' + tgl(P.akhirPilih), bulan(P.bulanPilih))
      + baris('Ritase di BA', P.rit ? P.rit + ' rit' : 'tidak terbaca', P.ton ? 'tonase ' + P.ton : '')
      + baris('Tiket SBL terbaca', P.terbaca + ' tiket', P.jenis)
      + baris('Cocok dengan trip', P.cocok + ' trip', P.cocokApp + ' trip sistem App (dihitung gaji)')
      + baris('Tidak ada trip-nya', P.tanpaTrip.length + ' tiket', 'unit SLT / vendor lain, atau No. SJB salah ketik');
    if (!P.bulan || !P.awal || !P.akhir) h += '<label class="gjmKet">Bulan rekonsil <input class="isian" type="month" min="' + esc(MULAI) + '" data-p="bulan" value="' + esc(P.bulanPilih) + '"></label><label class="gjmKet">Tanggal awal <input class="isian" type="date" data-p="awal" value="' + esc(P.awalPilih) + '"></label><label class="gjmKet">Tanggal akhir <input class="isian" type="date" data-p="akhir" value="' + esc(P.akhirPilih) + '"></label>';
    if (P.dobel && P.dobel.length) h += '<p class="gjmKet">Periode ' + esc(P.periode) + ' sudah pernah disimpan (' + P.dobel.map(function (f) { return esc(f.id); }).join(', ') + '). ' + (gantiId ? 'File ini akan MENGGANTI ' + esc(gantiId) + '.' : 'Kalau mau mengganti, batalkan pratinjau ini lalu pakai tombol Ganti di file lama.') + '</p>';
    if (P.mirip.length) h += '<div class="gjmSub">Kemungkinan salah ketik No. SJB (beda 1 angka)</div>' + P.mirip.map(function (m) { return baris('BA ' + m.sbl, m.lambung + ' · ' + m.driver, 'trip ' + m.id + ' tercatat ' + m.sjbTrip + ' — betulkan No. SJB di Input DO kalau memang trip ini'); }).join('');
    if (P.tripBelum.length) h += '<div class="gjmSub">Trip sistem App di periode ini yang TIDAK ada di BA (' + P.tripBelum.length + ') → dibawa ke bulan depan kalau bulan sudah lengkap</div>' + P.tripBelum.slice(0, 60).map(function (t) { return baris(t.driver, t.lambung, t.id + ' · ' + (t.sjb || 'tanpa SJB') + ' · bongkar ' + tgl(t.tglBongkar)); }).join('');
    if (P.tanpaTrip.length) h += '<details class="gjmKet"><summary>Tiket BA tanpa trip (' + P.tanpaTrip.length + ')</summary>' + P.tanpaTrip.slice(0, 200).map(function (x) { return esc(x.sbl + (x.lambung ? ' ' + x.lambung : '') + (x.tgl ? ' ' + tgl(x.tgl) : '')); }).join(' · ') + '</details>';
    var contoh = !!P.bulanPilih && P.bulanPilih < MULAI; /* PSU mulai gaji Des 2026: bulan sebelumnya = contoh format, tidak bisa disimpan */
    if (contoh) h += '<p class="gjmKet"><b>Contoh format saja.</b> Rekonsil PSU berlaku mulai gaji ' + esc(bulan(MULAI)) + '. File ' + esc(bulan(P.bulanPilih)) + ' tidak disimpan dan tidak mengubah gaji.</p>';
    h += '<div class="gjmAksi"><button type="button" class="tKecil" data-p="buang"' + (sibuk ? ' disabled' : '') + '>' + (contoh ? 'Tutup pratinjau' : 'Batalkan') + '</button>' + (contoh ? '' : '<button type="button" class="tUtama" data-p="simpan"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'simpan' ? 'Menyimpan…' : gantiId ? 'Simpan & ganti file lama' : 'Simpan rekonsil') + '</button>') + '</div></div>';
    return h;
  }
  function hal() {
    var h = '<div class="kartu"><p class="gjmKet" style="margin-top:0">Rekonsil PSU = Berita Acara PSU per periode (4 file sebulan). Trip yang tiketnya ada di rekonsil bulan X dibayar gaji bulan X. Sesudah semua periode sebulan masuk (tgl 1 s/d akhir bulan), trip yang tidak ada di rekonsil otomatis dibawa ke gaji bulan depan. Berlaku mulai gaji ' + esc(bulan(MULAI)) + '.</p>'
      + '<button type="button" class="tUtama" data-p="unggah" style="width:100%;min-height:48px"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'baca' ? 'Membaca file… (PDF scan bisa 20–60 detik)' : 'Unggah file rekonsil PSU (PDF / Excel)') + '</button></div>';
    if (galat) h += '<div class="kartu gjmGalat" role="alert"><p>' + esc(galat) + '</p></div>';
    if (info) h += '<div class="kartu gjmInfo" aria-live="polite"><p>' + esc(info) + '</p></div>';
    if (P) h += hPratinjau();
    h += '<div class="kartu"><span class="gjmSub" style="display:block;margin-top:0">File rekonsil ' + esc(bulan(per)) + (D ? (D.lengkap ? ' · LENGKAP' : ' · belum lengkap') : '') + (D && D.nyala === false ? ' · rekonsil DIMATIKAN' : '') + '</span>';
    if (!D) h += '<p class="gjmKet">' + (sibuk === 'muat' ? 'Memuat…' : '-') + '</p>';
    else if (!D.file.length) h += '<p class="gjmKet">Belum ada file rekonsil bulan ini. Gaji masih dihitung dari periode UJ.</p>';
    else h += D.file.map(function (f) {
      var aktif = f.status === 'AKTIF', s = sibuk === 'batal:' + f.id || sibuk === 'lihat:' + f.id;
      return '<div class="gjmRinci" style="' + (aktif ? '' : 'opacity:.6') + '">' + baris((f.periode ? 'Periode ' + f.periode : f.id) + ' · ' + tgl(f.awal) + '–' + tgl(f.akhir), f.status, f.nama)
        + baris('Isi', f.terbaca + ' tiket · ' + f.cocok + ' cocok trip', (f.rit ? 'BA ' + f.rit + ' rit · ' : '') + 'diunggah ' + f.diunggah + ' ' + f.oleh)
        + (aktif ? '' : baris('Dibatalkan', f.batalWaktu, [f.batalOleh, f.catatan].filter(String).join(' · ')))
        + '<div class="gjmKecil"><button type="button" class="tKecil" data-p="lihat:' + esc(f.id) + '"' + (s ? ' disabled' : '') + '>' + (sibuk === 'lihat:' + f.id ? 'Membuka…' : 'Lihat file') + '</button>'
        + (aktif ? '<button type="button" class="tKecil" data-p="ganti:' + esc(f.id) + '"' + (sibuk ? ' disabled' : '') + '>Ganti</button><button type="button" class="tKecil' + (batalSiap === f.id ? ' gjmMinus' : '') + '" data-p="batal:' + esc(f.id) + '"' + (sibuk ? ' disabled' : '') + '>' + (batalSiap === f.id ? 'Ketuk lagi untuk batal' : sibuk === 'batal:' + f.id ? 'Membatalkan…' : 'Batal') + '</button>' : '') + '</div></div>';
    }).join('');
    return h + '<p class="gjmKet">Unggah & batal: admin MURATARA / pimpinan. File asli tersimpan di Drive (folder WHL MTB - REKON PSU).</p></div>';
  }
  function gambar() {
    if (!el) return; var g = el.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0;
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-p="tutup" aria-label="Kembali">‹</button><div class="nm">MURATARA<b>Rekonsil PSU</b></div></div><div class="ksnIsi">' + hal() + '</div>';
    var g2 = el.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
  }
  function klik(ev) {
    var b = ev.target.closest('[data-p]'); if (!b || !el || !el.contains(b) || b.disabled || b.tagName === 'INPUT') return;
    var g = b.getAttribute('data-p'), i = g.indexOf(':'), n = i < 0 ? g : g.slice(0, i), v = i < 0 ? '' : g.slice(i + 1);
    if (n === 'tutup') return tutup();
    if (n === 'unggah') return pilihFile('');
    if (n === 'ganti') return pilihFile(v);
    if (n === 'simpan') return simpan();
    if (n === 'buang') return buang();
    if (n === 'batal') return batal(v);
    if (n === 'lihat') return lihat(v);
  }
  function ubah(ev) { var t = ev.target; if (!P || !t || !t.getAttribute) return; var k = t.getAttribute('data-p'); if (k === 'bulan') P.bulanPilih = t.value; if (k === 'awal') P.awalPilih = t.value; if (k === 'akhir') P.akhirPilih = t.value; }
  function buka(o) {
    O = o || {}; per = O.periode || per; D = null; P = null; galat = ''; info = ''; sibuk = ''; batalSiap = ''; gantiId = '';
    if (!el) { el = document.createElement('div'); el.className = 'lapis ksnLapis gjmLapis'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Rekonsil PSU'); document.body.appendChild(el); el.addEventListener('click', klik); el.addEventListener('change', ubah); }
    gambar(); muat();
  }
  function tutup() { if (sibuk === 'baca' || sibuk === 'simpan') { roti('Tunggu, file masih diproses.'); return true; } if (!el) return false; if (P) buang(); var e = el; el = null; urut++; e.remove(); return true; }
  window.WHL_GAJIPSU = { buka: buka, tutup: tutup, terbuka: function () { return !!el; }, _uji: { hal: hal, set: function (d, p, x) { D = d; P = p; per = x || per; } } };
})();
