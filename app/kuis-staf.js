/* WHL App — KUIS SAFETY KARYAWAN + PENGINGAT 15 MENIT (kuis-karyawan-24nov, Vanesa 24 Nov 2026; permintaan Pak Fanza).
 * Server (PusatKuisStaf.gs, lewat RPC yang sama dengan driver): pusatKuisStatus(token) · pusatKuisBuka(token, sesiId) · pusatKuisJawab(token, sesiId + '#' + nomor, pilihan 0..3 urutan TAMPIL).
 * Karyawan: 5 soal per sesi, 30 detik PER SOAL (dihitung server), sekali jawab per soal, tidak bisa mundur. +1 poin tiap benar,
 *   10 nilai sempurna tercepat bonus +5. Kunci & penjelasan muncul sesudah sesi ditutup. Driver tetap di kuis.js (1 soal).
 * Pengingat: 15 menit sebelum sesi (09.00 / 16.00) app yang sedang terbuka membunyikan suara perempuan "Saatnya kuis, We Ha El!"
 *   (suara/whl_kuis.mp3; cadangan speechSynthesis id-ID) sekali per sesi per HP. Notif push dengan data.pra juga lewat sini (app.js).
 * gaya-a-kuis-15des (Vanesa 15 Des; gaya A "Brankas biru"): potongan layar dari WHL_KUIS.bagian (kuis.js, dimuat lebih dulu). Tanpa alert/confirm/prompt.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, R = window.WHL_RASA, B = window.WHL_KUIS.bagian;
  var CTX = null, lapisEl = null, SOAL = null, JAWAB = null, tik = null, sibuk = false, catatan = '';
  var PRA_MENIT = 15, PRA_KUNCI = 'whlKuisPra';
  function KG() { return window.WHL_KEGIATAN; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { var c = CTX || (KG() && KG().ctx()); return c && c.sesi ? c.sesi() : null; }
  function boleh(S) { S = S || sesi(); return !!(S && S.user && S.user.peran && S.user.peran !== 'driver'); }
  function panggil(fn, args, ms) { var S = sesi(); if (!S || !S.tokenPusat) return Promise.reject(new Error('Belum masuk.')); return API.Pusat.panggil(fn, [S.tokenPusat].concat(args || []), ms || 25000); }
  /* kuis-kirim-aman-30nov: jawaban per soal disimpan di HP dulu + kirim ulang otomatis; server idempoten per soal */
  if (window.WHL_KIRIM) WHL_KIRIM.daftar('kuisStaf', { akun: function () { var S = sesi(); return S && S.user ? String(S.user.id || '') : ''; },
    kirim: function (it) { var tk = it.coba > 1 ? '~t' + Math.max(0, Date.now() - it.t) : '';
      return panggil('pusatKuisJawab', [it.data.id + tk, it.data.pilihan], 30000).then(function (h) { return tk && h && h.ok === false && /tidak dikenal/i.test(String(h.pesan || '')) ? panggil('pusatKuisJawab', [it.data.id, it.data.pilihan], 30000) : h; }); },
    selesai: function (it, h) { if (KG()) KG().muat(null, true); if (lapisEl && SOAL && (SOAL.sesiId + '#' + SOAL.nomor) === it.kunci && JAWAB && JAWAB.galat) { buka(); return; } if (!lapisEl && CTX && CTX.roti && h && h.ok !== false) CTX.roti('Jawaban kuis yang tertunda sudah terkirim ✓'); } });
  function kini() { return KG() ? KG().kini() : Date.now(); }
  function msWib(iso) { return KG() ? KG().msWib(iso) : 0; }
  function jamT(s) { return String(s || '').replace(':', '.'); }
  var BLN = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
  function tglPendek(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + BLN[+m[2] - 1] : ''; }
  function lagi(ms) { var m = Math.max(0, Math.round(ms / 60000)); if (m < 1) return 'sebentar lagi'; if (m < 60) return m + ' menit lagi'; var j = Math.floor(m / 60), s = m % 60; return j + ' jam' + (s ? ' ' + s + ' mnt' : '') + ' lagi'; }
  function roti(t) { var c = CTX || (KG() && KG().ctx()); if (c && c.roti) c.roti(t); }
  function koma(x) { return String(x).replace('.', ','); }

  /* ---------- lapis ---------- */
  function lapis(isi, sub, kp, bawah) {
    B.gaya(); if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    var baru = !lapisEl;
    if (baru) {
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis kgLapis kgKuisLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik);
    }
    lapisEl.innerHTML = '<div class="ksnKp" style="display:none"><button type="button" class="kb" data-ks="tutup" aria-label="Kembali"></button></div><div class="w3-gulir">'
      + (kp || W.kepala({ judul: 'Kuis safety', kecil: sub || 'Karyawan WHL', kembali: 'data-ks="tutup"', gambar: 'kuis', ikon: 'kuesioner', label: 'Uji pengetahuan', angkaHtml: '<b class="teks">Kuis safety</b>' }))
      + '<main class="w3-isi w3-naik">' + isi + '</main></div>' + (bawah || '');
    if (!SOAL) W.paralaks(lapisEl);
  }
  function berhenti() { clearInterval(tik); tik = null; }
  function tutup() { berhenti(); if (!lapisEl) return false; var d = lapisEl; lapisEl = null; SOAL = null; JAWAB = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); try { if (CTX && CTX.perbarui) CTX.perbarui(); } catch (e) { /* */ } return true; }
  function gagalHtml(p) { return W.gagal({ ket: p, tombol: { t: 'Coba lagi', attr: 'data-ks="ulang"' } }); }
  /** garis kecil kemajuan soal di kepala */
  function titik(n, isi, kini2) { var h = ''; for (var i = 1; i <= n; i++) h += '<i class="' + (i <= isi ? 'on' : i === kini2 ? 'kini' : '') + '"></i>'; return '<div class="kqNo">' + h + '</div>'; }

  /* ---------- status ---------- */
  function buka(ctx) {
    if (ctx) CTX = ctx; if (!sesi()) return;
    SOAL = null; JAWAB = null; berhenti();
    lapis(W.memuat(2));
    panggil('pusatKuisStatus', []).then(function (h) {
      if (!lapisEl) return;
      if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (!h || h.ok === false) { lapis(gagalHtml((h && h.pesan) || 'Cek sinyal, lalu coba lagi.')); return; }
      if (h.aktif === false || h.tampil === false || !h.staf) { lapis(gagalHtml(h.pesan || 'Kuis karyawan belum dibuka admin.')); return; }
      gambarStatus(h);
    }, function (e) { if (lapisEl) lapis(gagalHtml((e && e.message) || 'Cek sinyal, lalu coba lagi.')); });
  }
  function aturanHtml(h) {
    var T = h.bulan || [{ min: 40, poin: 50 }, { min: 20, poin: 30 }], a = T[T.length - 1], b = T[0], br = function (n, t) { return '<div class="kqAt"><b>+' + esc(n) + '</b><span>' + t + '</span></div>'; };
    return B.kotak('Cara dapat poin', 'jam server', br(h.poinPerBenar || 1, 'tiap soal benar (' + esc(h.jumlahSoal || 5) + ' soal, ' + esc(h.batasDetik || 30) + ' detik per soal)')
      + br(h.poin || 5, 'bonus untuk 10 nilai sempurna tercepat') + br(a.poin, 'lulus (benar minimal ' + esc(h.lulusStaf || 4) + ') ' + esc(a.min) + ' sesi sebulan') + br(b.poin, 'lulus ' + esc(b.min) + ' sesi sebulan'));
  }
  function hasilHtml(s, tutupJam) {
    if (!s || !s.sudahJawab) return '';
    return B.hasil(s.skor ? 'benar' : 'salah', s.sempurna ? 'peringkat' : s.skor >= (s.total || 5) - 1 ? 'centang' : 'kuis', 'Skor ' + esc(s.skor) + '/' + esc(s.total) + (s.poin ? ', +' + esc(s.poin) + ' poin' : ''),
      (s.sempurna && s.urutan ? 'Nilai sempurna urutan ke-' + esc(s.urutan) + '. ' : '') + (s.detik != null ? 'Total ' + esc(koma(s.detik)) + ' detik. ' : '') + (tutupJam ? 'Kunci dan penjelasan muncul jam ' + esc(tutupJam) + '.' : ''));
  }
  function gambarStatus(h) {
    var s = h.sekarang, l = h.lalu, out = '', bawah = '', k = { judul: 'Kuis safety', kecil: 'Karyawan WHL', kembali: 'data-ks="tutup"', gambar: 'kuis', ikon: 'kuesioner' };
    if (s && s.terbuka) {
      var tj = jamT(String(s.tutup || '').slice(11, 16)), n = s.jumlahSoal || h.jumlahSoal || 5, terisi = 10 - (Number(s.slotTersisa) >= 0 ? Number(s.slotTersisa) : 10), saya = s.saya || {};
      k.label = 'Sesi ' + jamT(s.jam) + ' · ' + tglPendek(s.mulai) + ' · tutup ' + tj;
      if (saya.sudahJawab) { k.angkaHtml = '<b class="teks">Sudah kamu selesaikan</b>'; k.ketHtml = esc(s.penjawab || 0) + ' karyawan sudah selesai.'; out += hasilHtml(saya, tj); }
      else {
        k.angkaHtml = '<b class="teks">' + esc(n) + ' soal, ' + esc(h.batasDetik || 30) + ' detik per soal</b>'; k.ketHtml = '+' + esc(h.poinPerBenar || 1) + ' poin tiap benar, nilai sempurna tercepat bonus +' + esc(h.poin || 5) + '.';
        if (saya.sudahBuka) k.isiHtml = titik(n, saya.dijawab || 0, (saya.dijawab || 0) + 1);
        out += W.pesan('awas', 'Siap dulu, baru mulai', 'Waktu tiap soal langsung berjalan begitu soal tampil. Sekali pilih langsung terkirim, tidak bisa mundur.');
        bawah = W.bawah([{ t: saya.sudahBuka ? 'Lanjutkan soal ke-' + (saya.nomor || 1) : 'Mulai ' + n + ' soal', attr: 'data-ks="mulai:' + esc(s.id) + '"' }]);
      }
      out += B.kotak('10 nilai sempurna tercepat', Number(s.slotTersisa) > 0 ? s.slotTersisa + ' jatah lagi' : 'jatah habis', B.slot(10, terisi, saya.sempurna ? saya.urutan : 0));
    } else if (h.berikut) {
      k.label = 'Sesi berikut · ' + tglPendek(h.berikut.mulai); k.angkaHtml = '<b>' + esc(jamT(h.berikut.jam)) + '</b>'; k.ketHtml = 'Dibuka ' + esc(lagi((h.berikut.mulaiMs || msWib(h.berikut.mulai)) - kini()));
      out += B.kotak('Jadwal tiap hari', '', '<p style="font-size:14.5px;line-height:1.5">Jam ' + esc((h.jadwal || []).map(jamT).join(' dan ')) + ' WIB. Pengingat "Saatnya Kuis WHL" 15 menit sebelumnya.</p>');
    }
    out += aturanHtml(h);
    if (l && l.id && (!s || l.id !== s.id)) {
      var sy = l.saya || {}, rinci = (sy.rinci || []).map(function (r, i) {
        if (!r) return '';
        return '<div class="kqRinci"><p class="kqTy">' + (i + 1) + '. ' + esc(r.soal) + '</p>' + B.opsi(' benar', W.ikon('cek'), esc(r.kunciTeks)) + (r.benar ? '' : B.opsi(' salah', W.ikon(r.habis ? 'jam' : 'silang'), r.habis ? 'Waktu habis' : 'Jawabanmu: ' + esc(r.jawabTeks))) + B.jelas(r.penjelasan) + '</div>';
      }).join('');
      out += '<h2>Sesi ' + esc(jamT(l.jam)) + '<small>' + esc(tglPendek(l.mulai)) + '</small></h2>' + (sy.sudahJawab ? hasilHtml(sy) : B.ket(sy.sudahBuka ? 'Sesi ini belum kamu selesaikan.' : 'Kamu tidak ikut sesi ini.'))
        + (rinci ? B.kotak('', '', rinci) : '') + ((l.pemenang || []).length ? B.kotak('10 nilai sempurna tercepat', (l.penjawab || 0) + ' selesai', B.juara(l.pemenang)) : '');
    }
    out += B.ket('Waktu dihitung server, bukan jam HP. Soal karyawan = K3 dan SOP WHL, sebagian khusus peranmu.');
    if (!k.angkaHtml) { k.label = 'Uji pengetahuan'; k.angkaHtml = '<b class="teks">Kuis safety</b>'; }
    lapis(out, '', W.kepala(k), bawah);
  }

  /* ---------- soal ---------- */
  var T0 = 0; /* kuis-kirim-aman-30nov #3: jam HP saat permintaan dikirim; separuh waktu perjalanan dipotong dari hitung mundur */
  function terimaSoal(h) { var rt = T0 ? Math.min(5000, Math.round((Date.now() - T0) / 2)) : 0; T0 = 0; SOAL = h; SOAL.batas = Date.now() + Math.max(0, (Number(h.sisaMs) || 0) - rt); JAWAB = null; gambarSoal(true); mulaiTik(); }
  function selesaiLayar(h) {
    berhenti(); SOAL = null; JAWAB = null;
    if (h.poin) { R.bunyi('achievement'); R.getar('sukses'); if (R.konfeti) R.konfeti(); } else if (h.skor) { R.bunyi('sukses'); R.getar('sukses'); } else { R.bunyi('gagal'); R.getar('gagal'); }
    if (KG()) KG().muat(null, true);
    var tj = h.kunciMuncul ? jamT(String(h.kunciMuncul).slice(11, 16)) : '';
    lapis(hasilHtml({ sudahJawab: true, skor: h.skor, total: h.total, poin: h.poin, sempurna: h.sempurna, urutan: h.urutan, detik: h.detik }, tj) + (h.pesan ? B.ket(esc(h.pesan)) : ''), '',
      W.kepala({ judul: 'Kuis selesai', kecil: 'Karyawan WHL', kembali: 'data-ks="tutup"', gambar: h.sempurna ? 'peringkat' : 'centang', ikon: 'centang', label: 'Skor kamu', angkaHtml: '<b>' + esc(h.skor) + '<i>dari ' + esc(h.total) + '</i></b>', ketHtml: esc(h.total || 5) + ' soal' }),
      W.bawah([{ t: 'Selesai', attr: 'data-ks="selesai"' }]));
  }
  function mulai(id) {
    if (sibuk) return; sibuk = true; R.getar('sedang');
    var b = lapisEl && lapisEl.querySelector('[data-ks^="mulai:"]'); if (b) { b.disabled = true; b.innerHTML = '<span>Membuka soal…</span>'; }
    T0 = Date.now(); panggil('pusatKuisBuka', [id], 25000).then(function (h) {
      sibuk = false; if (!lapisEl) return;
      if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (!h || h.ok === false) { R.bunyi('gagal'); lapis(gagalHtml((h && h.pesan) || 'Soal belum bisa dibuka.')); return; }
      if (h.selesai) { selesaiLayar(h); return; }
      if (h.sudahJawab) { buka(); return; }
      catatan = h.habisTadi ? 'Soal sebelumnya lewat 30 detik (tidak dihitung).' : '';
      terimaSoal(h);
    }, function (e) { sibuk = false; if (lapisEl) { R.bunyi('gagal'); lapis(gagalHtml((e && e.message) || 'Cek sinyal, lalu coba lagi.')); } });
  }
  function gambarSoal(pertama) {
    var h = SOAL, sisa = Math.max(0, h.batas - Date.now()), habis = sisa <= 0 && !JAWAB, j = JAWAB || {}, n = h.total || 5, atasnya = '';
    var kls = function (i) { return j.dipilih === i ? ' dipilih' : (j.dipilih != null || habis ? ' redup' : ''); };
    if (j.kirim) atasnya = B.hasil('tunggu', '', 'Mengirim jawaban…', 'Jangan tutup layar ini.');
    else if (j.galat) atasnya = B.hasil('salah', 'insiden', 'Jawaban belum terkirim', esc(j.galat), '<button type="button" data-ks="kirimUlang">Kirim ulang jawaban</button>');
    else if (habis) atasnya = B.hasil('tunggu', 'jam', 'Waktu habis', 'Lanjut ke soal berikutnya…');
    var out = atasnya + (h.pilihan || []).map(function (p, i) { return B.opsi(kls(i) + (pertama ? ' baru' : ''), 'ABCD'.charAt(i), esc(p), 'data-ks="jawab:' + i + '"', j.dipilih != null || habis); }).join('')
      + (atasnya ? '' : B.ket((catatan ? esc(catatan) + ' ' : '') + 'Pilih satu jawaban. Sekali pilih langsung terkirim.'));
    lapis(out, '', B.kepalaSoal({ sub: 'Sesi ' + jamT(String(h.sesiId || '').slice(12, 14)) + '.00 · soal ' + h.nomor + ' dari ' + n, topik: String(h.topik || 'Safety'), soal: h.soal, sisa: sisa, batas: h.batasDetik, idDetik: 'ksDetik', idBar: 'ksWaktuBar', genting: sisa <= 10000 && !JAWAB, tutup: 'data-ks="tutup"', isiHtml: titik(n, h.nomor - 1, h.nomor) }));
  }
  function mulaiTik() {
    berhenti();
    tik = setInterval(function () {
      if (!lapisEl || !SOAL) { berhenti(); return; }
      var sisa = Math.max(0, SOAL.batas - Date.now()), el = document.getElementById('ksDetik'), bar = document.getElementById('ksWaktuBar');
      if (el) el.textContent = Math.ceil(sisa / 1000); if (bar) bar.style.width = (sisa / ((SOAL.batasDetik || 30) * 10)).toFixed(1) + '%';
      var kp = lapisEl.querySelector('.kqKp'); if (kp && !JAWAB) kp.classList.toggle('genting', sisa <= 10000);
      if (sisa <= 0 && !JAWAB) { berhenti(); R.bunyi('gagal'); R.getar('gagal'); gambarSoal(); var id = SOAL.sesiId; setTimeout(function () { if (lapisEl && SOAL && SOAL.sesiId === id && !JAWAB) mulai(id); }, 3600); } /* > 3 dtk toleransi server -> server mencatat "T" & memberi soal berikut */
    }, 200);
  }
  function jawab(i) { if (!SOAL || JAWAB || SOAL.batas - Date.now() <= 0) return; JAWAB = { dipilih: i, kirim: true }; R.getar('sedang'); berhenti(); gambarSoal(); kirim(); }
  function kirim() {
    JAWAB.kirim = true; JAWAB.galat = null; var s0 = SOAL;
    var idSoal = s0.sesiId + '#' + s0.nomor; T0 = Date.now(); /* kuis-kirim-aman-30nov (T0: Bugi #3) */
    (window.WHL_KIRIM ? WHL_KIRIM.kirim('kuisStaf', idSoal, { id: idSoal, pilihan: JAWAB.dipilih }, { ms: 30000, cepat: [1500, 3000] }).then(function (r) {
      if (r.status === 'login') return { login: false };
      if (r.status === 'antre') throw new Error('Belum terkirim (' + (r.alasan || 'sinyal') + '). Jawaban aman di HP ini dan dikirim ulang otomatis.');
      return r.h; }) : panggil('pusatKuisJawab', [idSoal, JAWAB.dipilih], 30000)).then(function (h) {
      if (!JAWAB || SOAL !== s0) return; JAWAB.kirim = false;
      if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (!h || h.ok === false) { JAWAB.galat = (h && h.pesan) || 'Server menolak.'; R.bunyi('gagal'); gambarSoal(); return; }
      if (h.selesai) { selesaiLayar(h); return; }
      if (h.sudah) { buka(); return; }
      if (h.lanjut || h.ulang) { R.bunyi('ketuk'); catatan = h.terlambatTadi ? 'Jawaban tadi lewat 30 detik (tidak dihitung).' : 'Jawaban soal ' + s0.nomor + ' tercatat.'; terimaSoal(h); return; }
      buka();
    }, function (e) { if (!JAWAB) return; JAWAB.kirim = false; JAWAB.galat = (e && e.message) || 'Sinyal putus.'; R.bunyi('gagal'); gambarSoal(); });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-ks]'); if (!b || b.disabled) return; var n = b.getAttribute('data-ks');
    if (n === 'tutup') { R.bunyi('tutup'); tutup(); }
    else if (n === 'selesai' || n === 'ulang') buka();
    else if (n.indexOf('mulai:') === 0) mulai(n.slice(6));
    else if (n.indexOf('jawab:') === 0) jawab(+n.slice(6));
    else if (n === 'kirimUlang' && JAWAB) { kirim(); gambarSoal(); }
  }

  /* ---------- pengingat 15 menit (driver & karyawan) ---------- */
  function slotDari(id) { var m = String(id || '').match(/(\d{8})-(\d{2})/); return m ? m[1] + '-' + m[2] : ''; }
  function sudahPra(slot) { try { return localStorage.getItem(PRA_KUNCI) === slot; } catch (e) { return false; } }
  function tandaPra(slot) { try { localStorage.setItem(PRA_KUNCI, slot); } catch (e) { /* mode privat: bisa bunyi 2x, tidak apa */ } }
  /** dari app.js (notif push data.pra) atau pemeriksa berkala. Balas true kalau suara dibunyikan. */
  function pra(d) {
    if (document.documentElement.classList.contains('ksnw-aktif')) return false; /* kuis-kirim-aman-30nov #6: yang terkunci gerbang kuesioner tidak dibunyikan */
    var slot = slotDari(d && (d.sesi || d.id)); if (!slot || sudahPra(slot)) return false;
    tandaPra(slot); R.bunyi('kuisWhl'); R.getar('awas'); return true;
  }
  function periksaPra() {
    if (document.hidden) return;
    var S = sesi(); if (!S || !S.user) return;
    if (window.WHL_SITE && window.WHL_SITE.mati && window.WHL_SITE.mati('kuis')) return; /* pilih-site-appwhl-10des */
    var d = KG() && KG().data(), r = d && d.kuis; if (!r || r.terbuka || !r.berikut || !r.berikut.mulai) return;
    var sisa = msWib(r.berikut.mulai) - kini(); if (sisa <= 0 || sisa > PRA_MENIT * 60000) return;
    if (pra({ sesi: r.berikut.id })) roti('⏰ Saatnya Kuis WHL! Sesi ' + jamT(r.berikut.jam) + ' dibuka ' + lagi(sisa) + '.');
  }
  setInterval(periksaPra, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(periksaPra, 1500); });

  /* menu & kartu ditangani kuis.js (WHL_KUIS.buka -> WHL_KUIS_STAF.buka untuk akun non-driver) */
  function lupakan() { berhenti(); tutup(); }
  window.WHL_KUIS_STAF = { boleh: boleh, buka: buka, tutup: tutup, pra: pra, periksaPra: periksaPra, lupakan: lupakan };
})();
