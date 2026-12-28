/* WHL App — FOTO BUKTI LEMBUR + EXPORT PDF/EXCEL PENGAJUAN LEMBUR (v3.83, lembur-export-1des, Hesti 1 Des 2026; permintaan Reza).
 * 1) Semua karyawan yang punya lembur DI-ACC: tombol "📷 Foto bukti lembur" di kartu Lembur (Kehadiran) -> daftar lembur ACC 40 hari terakhir,
 *    tanda "Belum ada foto - tidak dihitung", tombol Ambil / pilih foto (diperkecil di HP: besar 1280 px, kecil 360 px, JPG). Termasuk ajuan otomatis
 *    (lewat jam pulang / Pos Kontrol) milik mekanik: semua baris ACC atas NRP-nya muncul di sini.
 *    Server: pusatLemburFoto [token, 'saya' | 'unggah' | 'lihat', arg] (LemburEkspor.gs).
 * 2) Yang berhak riwayat lembur tim (HRD + penyetuju + konfirmator): tombol "PDF" dan "Excel" di layar Riwayat lembur tim untuk bulan yang dipilih.
 *    Server: pusatLemburTimEkspor [token, 'yyyy-MM'] -> PDF/Excel DIBUAT DI HP (lib/lembur-ekspor.js + lib/kop-whl-jpg.js), dibuka lewat WHL_BERKAS.
 *    Data tidak dikirim ke layanan luar mana pun.
 * Fitur aktif kalau pusatPing memuat nama fungsinya (web dipasang duluan = aman, tombol tidak muncul).
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {};
  var FN_FOTO = 'pusatLemburFoto', FN_EKS = 'pusatLemburTimEkspor';
  var CTX = null, lapisEl = null, SAYA = null, galat = '', sibuk = '', yakin = '', CEK = { token: '', jalan: false }, GEN = 0; /* bersih-bug-23des: GEN naik waktu keluar akun / terkunci */
  var NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function punya(fn) { return !!(API && API.Pusat && API.Pusat.punya && API.Pusat.punya(fn)); }
  function token() { var S = sesi(); return (S && S.tokenPusat) || ''; }
  function panggil(fn, args, ms) { return API.Pusat.panggil(fn, [token()].concat(args), ms || 45000); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? +m[3] + ' ' + NB[+m[2] - 1].slice(0, 3) + ' ' + m[1] : String(t || ''); }
  function jamT(j) { return String(j == null ? '' : j).replace(':', '.'); }
  function getar() { if (R.getar) try { R.getar(); } catch (e) { /* */ } }
  function perbarui() { if (CTX && CTX.perbarui) try { CTX.perbarui(); } catch (e) { /* */ } }

  /* ---------- tombol di kartu Lembur ---------- */
  function cekLatar() {
    var t = token(); if (!t || CEK.jalan || CEK.token === t) return;
    var c = CEK; c.jalan = true; c.token = t; /* bersih-bug-23des */
    panggil(FN_FOTO, ['saya'], 30000).then(function (h) { if (c !== CEK) return; CEK.jalan = false; if (h && h.ok) { SAYA = h; perbarui(); } }, function () { c.jalan = false; c.token = ''; });
  }
  function tombol(ctx) {
    CTX = ctx || CTX; pasangKlik();
    var S = sesi(); if (!S || !S.user || S.user.peran === 'driver' || !punya(FN_FOTO)) return '';
    if (CEK.token && CEK.token !== token()) { CEK.token = ''; SAYA = null; }
    cekLatar();
    var n = SAYA ? SAYA.belum : 0, ada = SAYA && SAYA.list && SAYA.list.length;
    if (SAYA && !ada) return '';
    var mB = lmfBelum(); /* lembur-minta-foto-28des */
    return '<div class="hdTombol" style="margin-top:8px"><button type="button" class="tKecil" data-lfb="buka">📷 Foto bukti lembur' + (n ? ' <b style="color:var(--merah)">(' + n + ' belum)</b>' : '') + '</button></div>'
      + (mB.length ? '<div class="lbKecil" style="margin:6px 4px 0;color:var(--tMerah,var(--merah));font-size:13px;font-weight:800;line-height:1.45">📷 ' + esc(mB[0].mintaFoto.oleh) + ' minta foto bukti lembur ' + esc(mB.length > 1 ? mB.length + ' tiket' : mB[0].lambung || '') + '. Ketuk tombol di atas untuk kirim.</div>' : '') /* lembur-minta-foto-28des */
      + (n ? '<div class="lbKecil" style="margin:6px 4px 0;color:var(--tMerah,var(--merah));font-size:12.5px;line-height:1.45">⚠ ' + n + ' lembur belum ada foto bukti. Tanpa foto, lembur <b>tidak dihitung</b>' + (SAYA && SAYA.list && SAYA.list.some(function (x) { return x.storing && x.wajib && !x.foto; }) ? ' dan lembur storing <b>belum bisa di-ACC</b>' : '') + '.</div>' : ''); /* lembur-foto-wajib-4des */
  }

  /* ---------- tombol export di Riwayat lembur tim ---------- */
  function tombolEkspor(DATA) {
    if (!DATA || !DATA.bulan || !punya(FN_EKS) || !(window.WHL_LEX || window.WHL_MUAT_NANTI)) return ''; /* app-lemot-2des: pustaka export dimuat saat tombol diketuk */
    return '<div class="lfxEks"><button type="button" class="tKecil" data-lfx="pdf:' + esc(DATA.bulan) + '"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'pdf' ? 'Membuat PDF…' : '📄 PDF') + '</button>'
      + '<button type="button" class="tKecil" data-lfx="xlsx:' + esc(DATA.bulan) + '"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'xlsx' ? 'Membuat Excel…' : '📊 Excel') + '</button></div>'
      + '<div class="lfxPesan" role="status" aria-live="polite"' + (pesanEks ? '' : ' hidden') + '>' + esc(pesanEks) + '</div>' /* fix-lembur-ekspor-17des */
      + '<div class="lbtKet" style="margin-top:-4px">Pengajuan lembur ' + esc(DATA.namaBulan || DATA.bulan) + ': kalender per orang, maks 5 jam/hari, Rp 15.000/jam, TTD Fanza & Steven. Hanya lembur ACC dan lembur web Absensi yang ada foto bukti.</div>';
  }
  function gayaEks() {
    if (document.getElementById('lfxGaya')) return;
    var st = document.createElement('style'); st.id = 'lfxGaya';
    st.textContent = '.lfxEks{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px}.lfxEks button{min-height:44px;font-weight:800}'
      + '.lfxPesan{margin:-2px 2px 12px;padding:10px 12px;border-radius:12px;font-size:13px;line-height:1.45;background:var(--kartu2,rgba(21,101,192,.08));color:var(--teks)}.lfxPesan.gagal{background:rgba(198,40,40,.1);color:var(--tMerah,#b71c1c);font-weight:700}' /* fix-lembur-ekspor-17des */
      + '.lfbLapis .ksnIsi{padding-bottom:40px}.lfbKartu{padding:12px 2px}.lfbKartu + .lfbKartu{border-top:1px solid var(--garis)}'
      + '.lfbAtas{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}.lfbAtas b{font-size:14px;line-height:1.35}'
      + '.lfbKecil{font-size:12.5px;color:var(--redup);line-height:1.55;margin-top:3px}.lfbKecil b{color:var(--teks)}'
      + '.lfbTombol{display:flex;gap:8px;margin-top:9px}.lfbTombol button{flex:1;min-height:44px;font-weight:800}'
      + '.lfbKet{font-size:12.5px;color:var(--redup);line-height:1.5;margin:2px 3px 12px}.lfbFoto{display:block;max-width:100%;border-radius:12px;margin-top:8px}';
    document.head.appendChild(st);
  }
  var pesanEks = '', gagalEks = false; /* fix-lembur-ekspor-17des */
  function pesanE(t, gagal) { pesanEks = t || ''; gagalEks = !!gagal; perbaruiLbt(); }
  function ekspor(jenis, bulan) {
    if (sibuk) return; var gen = GEN; /* bersih-bug-23des */
    pesanEks = (jenis === 'pdf' ? 'Membuat PDF' : 'Membuat Excel') + '. Mengambil data' + (jenis === 'pdf' ? ' dan foto bukti' : '') + ' dari server, bisa sampai 1-2 menit. Layar ini jangan ditutup.'; gagalEks = false; /* fix-lembur-ekspor-17des */
    if (!window.WHL_LEX && window.WHL_MUAT_NANTI) { sibuk = jenis; perbaruiLbt(); window.WHL_MUAT_NANTI.muat('WHL_LEX').then(function () { if (gen !== GEN) return; sibuk = ''; ekspor(jenis, bulan); }, function (e) { if (gen !== GEN) return; sibuk = ''; pesanE(((e && e.message) || 'Pustaka export gagal dimuat.') + ' Ketuk tombolnya lagi untuk mencoba ulang.', true); roti((e && e.message) || 'Pustaka export gagal dimuat. Cek internet lalu coba lagi.'); }); return; } /* app-lemot-2des */
    if (!window.WHL_LEX || !window.WHL_BERKAS) { pesanE('Pustaka export belum termuat. Tutup lalu buka lagi app.', true); roti('Pustaka export belum termuat. Tutup lalu buka lagi app.'); return; }
    sibuk = jenis; perbaruiLbt(); getar();
    panggil(FN_EKS, [bulan, jenis], 180000).then(function (D) { /* fix-lembur-ekspor-17des: + jenis (Excel tanpa gambar foto), batas 120 -> 180 dtk */
      if (gen !== GEN) return; /* bersih-bug-23des: berkas akun lama tidak dibuka di akun berikut */
      if (!D || !D.ok) { sibuk = ''; pesanE(((D && D.pesan) || 'Data export belum bisa diambil.') + ' Ketuk tombolnya lagi untuk mencoba ulang.', true); roti((D && D.pesan) || 'Data export belum bisa diambil.'); return; }
      try {
        var kop = null /* lembur-export-tanpa-kop-1des: Reza minta kop dibuang */, u = jenis === 'pdf' ? window.WHL_LEX.pdf(D, kop) : window.WHL_LEX.xlsx(D, kop);
        var nama = 'Pengajuan-Lembur-' + D.bulan + (jenis === 'pdf' ? '.pdf' : '.xlsx');
        var mime = jenis === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        sibuk = ''; pesanE('Berkas ' + nama + ' sudah dibuat.' + (D.fotoTerpotong ? ' ' + D.fotoTerpotong + ' foto tidak ikut di PDF karena server lama; link fotonya ada di Excel.' : '') + ' Kalau tidak terbuka otomatis, ketuk tombolnya lagi.');
        Promise.resolve(window.WHL_BERKAS.buka(nama, window.WHL_LEX.keB64(u), mime)).catch(function (e2) { pesanE('Berkas sudah dibuat tapi tidak bisa dibuka: ' + ((e2 && e2.message) || e2) + '. Coba tombol lain (PDF/Excel) atau buka App di laptop.', true); });
        roti((D.orang && D.orang.length ? D.orang.length + ' orang, ' + String(D.totalJam).replace('.', ',') + ' jam' : 'Belum ada lembur terhitung') + (D.tanpaFoto ? ' · ' + D.tanpaFoto + ' ajuan ACC tanpa foto tidak dihitung' : ''));
      } catch (e) { sibuk = ''; pesanE('Gagal membuat berkas: ' + ((e && e.message) || e) + '. Ketuk tombolnya lagi untuk mencoba ulang.', true); roti('Gagal membuat berkas: ' + ((e && e.message) || e)); }
    }, function (e) { if (gen !== GEN) return; sibuk = ''; pesanE(((e && e.message) || 'Gagal. Cek internet lalu coba lagi.') + ' Belum ada berkas yang dibuat. Ketuk tombolnya lagi untuk mencoba ulang; kalau tetap gagal, coba Excel dulu (lebih ringan).', true); roti((e && e.message) || 'Gagal. Cek internet lalu coba lagi.'); });
  }
  function perbaruiLbt() { /* gambar ulang layar riwayat lembur tim (tombol sibuk) */
    var b = document.querySelectorAll('[data-lfx]'); for (var i = 0; i < b.length; i++) { var j = b[i].getAttribute('data-lfx').split(':')[0]; b[i].disabled = !!sibuk; b[i].textContent = sibuk === j ? (j === 'pdf' ? 'Membuat PDF…' : 'Membuat Excel…') : (j === 'pdf' ? '📄 PDF' : '📊 Excel'); }
    var p = document.querySelectorAll('.lfxPesan'); for (var k = 0; k < p.length; k++) { p[k].textContent = pesanEks; p[k].hidden = !pesanEks; p[k].classList.toggle('gagal', gagalEks); } /* fix-lembur-ekspor-17des */
  }

  /* ---------- lapis foto bukti ---------- */
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gayaEks(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis lfbLapis'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik);
    }
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-f="kembali" aria-label="Kembali">‹</button><div class="nm">Kehadiran<b>Foto bukti lembur</b></div></div><div class="ksnIsi">' + isi() + '</div>';
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); }
  function isi() {
    if (galat && !SAYA) return '<div class="kartu lbtKosong" style="text-align:center;padding:22px">' + esc(galat) + '<br><button type="button" class="tKecil" data-f="ulang" style="margin-top:10px">Coba lagi</button></div>';
    if (!SAYA) return '<div class="lbKecil" style="padding:22px 6px">Memuat lembur kamu…</div>';
    var L = SAYA.list || [];
    var gl = L.some(function (x) { return x.galeri; }); /* lembur-galeri-28des */
    var h = '<div class="lfbKet">Lembur wajib ada <b>foto bukti</b> (foto pekerjaan / unit / lokasi)' + (gl ? '. Lembur storing boleh pilih dari <b>galeri HP</b>, lembur biasa <b>langsung dari kamera</b>.' : ', <b>langsung dari kamera</b>. Foto galeri tidak bisa dipakai.') + ' Lembur ACC tanpa foto <b>tidak dihitung</b>. Foto bisa diunggah sampai ' + (SAYA.hariUnggah || 3) + ' hari sesudah tanggal kerja.' + (L.some(function (x) { return x.storing; }) ? '<br>🔧 <b>Lembur storing</b>: unggah 1–3 foto perbaikan (sebelum &amp; sesudah) <b>sebelum di-ACC</b>. Tanpa foto, pimpinan tidak bisa ACC.' : '') + '</div>'; /* lembur-foto-wajib-4des */
    if (!L.length) return h + '<div class="kartu" style="padding:20px;text-align:center;color:var(--redup)">Belum ada lembur ACC dalam 40 hari terakhir.</div>';
    return h + '<div class="kartu">' + L.map(function (a) {
      if (a.storing) return kartuStoring(a); /* lembur-foto-wajib-4des */
      var st = a.foto ? ['hijau', '✓ Ada foto'] : !a.wajib ? ['abu', 'Aturan lama (tanpa foto)'] : a.boleh ? ['merah', 'Belum ada foto'] : ['merah', 'Lewat batas - tidak dihitung'];
      var b = a.boleh && (a.wajib || a.foto) ? '<div class="lfbTombol">' + (a.foto ? '<button type="button" class="tKecil" data-f="lihat:' + esc(a.id) + '">Lihat foto</button>' : '')
        + '<button type="button" data-f="foto:' + esc(a.id) + '" class="' + (a.foto ? 'tKecil' : 'tUtama') + '" style="flex:1;display:flex;align-items:center;justify-content:center;min-height:44px;border-radius:12px;font-weight:800;cursor:pointer' + (sibuk ? ';opacity:.5;pointer-events:none' : '') + '">'
        + (sibuk === a.id ? 'Mengunggah…' : a.foto ? '📷 Foto ulang' : '📷 Buka kamera') + '</button></div>'
        : (a.foto ? '<div class="lfbTombol"><button type="button" class="tKecil" data-f="lihat:' + esc(a.id) + '">Lihat foto</button></div>' : '');
      return '<div class="lfbKartu"><div class="lfbAtas"><b>' + esc(tgl(a.tanggal)) + ' · ' + esc(jamT(a.mulai) || '-') + '–' + esc(jamT(a.sampai) || '-') + (a.jam ? ' (' + String(a.jam).replace('.', ',') + ' jam)' : '') + '</b><em class="notaSt ' + st[0] + '">' + esc(st[1]) + '</em></div>'
        + '<div class="lfbKecil">Pekerjaan: <b>' + esc(a.alasan || '-') + '</b>' + (a.foto && a.fotoWaktu ? '<br>Foto diunggah ' + esc(a.fotoWaktu.slice(8, 10) + '/' + a.fotoWaktu.slice(5, 7) + ' ' + a.fotoWaktu.slice(11)) : a.boleh && a.wajib ? '<br>Batas unggah: ' + esc(tgl(a.batas)) : '') + '</div>' + b
        + '<div data-foto="' + esc(a.id) + '"></div></div>';
    }).join('') + '</div>';
  }
  function muat() {
    galat = ''; if (lapisEl) lapis(); var gen = GEN; /* bersih-bug-23des */
    panggil(FN_FOTO, ['saya'], 45000).then(function (h) {
      if (gen !== GEN) return;
      if (h && h.login === false) galat = 'Sesi habis. Keluar lalu masuk lagi.';
      else if (!h || !h.ok) galat = (h && h.pesan) || 'Belum bisa dimuat.';
      else { SAYA = h; CEK.token = token(); }
      if (lapisEl) lapis(); perbarui();
    }, function (e) { if (gen !== GEN) return; galat = (e && e.message) || 'Gagal memuat. Cek internet lalu coba lagi.'; if (lapisEl) lapis(); });
  }
  function buka(ctx) { CTX = ctx || CTX; if (!punya(FN_FOTO)) { roti('Foto bukti lembur belum tersedia di server.'); return; } SAYA = SAYA || null; lapis(); muat(); }

  /* lembur-galeri-28des: foto bukti lembur storing dipilih dari galeri HP. Dikecilkan seperti foto kamera, tanpa cap waktu. */
  function dariGaleri() {
    return new Promise(function (ok, gagal) {
      var lama = document.getElementById('lfbGaleri'); if (lama) lama.remove();
      var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.id = 'lfbGaleri'; i.style.display = 'none'; document.body.appendChild(i);
      i.addEventListener('cancel', function () { i.remove(); ok(null); });
      i.addEventListener('change', function () {
        var f = i.files && i.files[0]; i.remove(); if (!f) { ok(null); return; }
        if (/^video\//.test(f.type)) { gagal(new Error('Yang dipilih video. Pilih foto.')); return; }
        roti('Menyiapkan foto…'); var url = URL.createObjectURL(f), g = new Image();
        g.onload = function () {
          try {
            var buat = function (maks, q) { var s = Math.min(1, maks / Math.max(g.naturalWidth, g.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(g.naturalWidth * s)); c.height = Math.max(1, Math.round(g.naturalHeight * s)); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q).split(',')[1]; };
            var h = { besar: buat(1280, 0.72), kecil: buat(360, 0.6), galeri: 1 }; URL.revokeObjectURL(url); if (!/^\/9j\//.test(h.besar)) throw new Error('Foto tidak bisa disiapkan. Pilih foto lain.'); ok(h);
          } catch (e) { URL.revokeObjectURL(url); gagal(e); }
        };
        g.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto itu tidak bisa dibaca HP ini. Pilih foto lain, atau screenshot dulu fotonya.')); };
        g.src = url;
      });
      i.click();
    });
  }
  function ambilFoto(id, sl, gal) { /* lembur-aturan-12des: kamera di dalam App, tanpa galeri */
    if (sibuk) return; if (!gal && !window.WHL_LEMBURKAM) { roti('Kamera belum termuat. Tutup App lalu buka lagi.'); return; }
    var gen = GEN; /* bersih-bug-23des: hasil tetap dikabarkan, tapi layarnya tidak dibuka lagi di layar masuk / akun lain */
    (gal ? dariGaleri() : window.WHL_LEMBURKAM.ambil({ maks: 1280, mutu: 0.72 })).then(function (b) {
      if (!b || sibuk || !lapisEl || gen !== GEN) return null; sibuk = id; lapis();
      var oU = { id: id, besar: b.besar, kecil: b.kecil }; if (b.galeri) oU.galeri = 1; else oU.kam = 1; /* lembur-galeri-28des */ if (sl) oU.slot = sl; /* lembur-foto-wajib-4des */
      return panggil(FN_FOTO, ['unggah', oU], 90000).then(function (h) { return h || {}; });
    }).then(function (h) {
      if (!h) return; if (gen !== GEN) { roti(h.ok ? 'Foto bukti lembur tadi sudah tersimpan ✓' : 'Foto bukti lembur tadi BELUM tersimpan: ' + (h.pesan || 'server menolak.')); return; }
      sibuk = '';
      if (h && h.ok) { roti('Foto bukti tersimpan ✓'); getar(); muat(); return; }
      roti((h && h.pesan) || 'Foto belum tersimpan.'); if (lapisEl) lapis();
    }, function (e) { if (gen !== GEN) { roti('Foto bukti lembur tadi belum pasti tersimpan: ' + ((e && e.message) || 'sinyal putus.') + ' Buka lagi dan cek.'); return; } sibuk = ''; roti((e && e.message) || 'Gagal mengunggah. Cek internet lalu coba lagi.'); if (lapisEl) lapis(); });
  }
  function lihat(id) {
    var box = lapisEl && lapisEl.querySelector('[data-foto="' + id + '"]'); if (!box) return;
    if (box.innerHTML) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="lfbKecil">Memuat foto…</div>';
    panggil(FN_FOTO, ['lihat', id], 45000).then(function (h) { box.innerHTML = h && h.ok ? '<img class="lfbFoto" alt="Foto bukti lembur" src="data:image/jpeg;base64,' + h.b64 + '">' : '<div class="lfbKecil">' + esc((h && h.pesan) || 'Foto tidak bisa dimuat.') + '</div>'; },
      function () { box.innerHTML = '<div class="lfbKecil">Foto tidak bisa dimuat.</div>'; });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-f]'); if (!b || !lapisEl || !lapisEl.contains(b)) return; var n = b.getAttribute('data-f');
    if (n === 'kembali') { tutup(); return; }
    if (n === 'ulang') { muat(); return; }
    if (n.indexOf('galeri:') === 0) { var pG = n.split(':'); ambilFoto(pG[1], Number(pG[2]) || 0, true); return; } /* lembur-galeri-28des */
    if (n.indexOf('foto:') === 0) { var pF = n.split(':'); ambilFoto(pF[1], Number(pF[2]) || 0); return; } /* lembur-aturan-12des */
    if (n.indexOf('lihat:') === 0) { lihat(n.slice(6)); return; }
    if (n.indexOf('lfwLihat:') === 0) { var q = n.slice(9); lihatSemua(q, lapisEl.querySelector('[data-foto="' + q.split(':')[0] + '"]')); return; } /* lembur-foto-wajib-4des */
  }
  var klikTerpasang = false;
  function pasangKlik() {
    if (klikTerpasang) return; klikTerpasang = true; gayaEks();
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var a = t.closest('[data-lfb]'); if (a) { getar(); buka(CTX); return; }
      var x = t.closest('[data-lfx]'); if (x) { var p = x.getAttribute('data-lfx').split(':'); ekspor(p[0], p[1]); }
      var wA = t.closest('[data-lfwacc]'); if (wA) { var qA = wA.getAttribute('data-lfwacc'); lihatSemua(qA, document.querySelector('[data-lfwbox="' + qA.split(':')[0] + '"]')); return; } /* lembur-foto-wajib-4des */
      var mf = t.closest('[data-lmf]'); if (mf) { lmfKlik(mf.getAttribute('data-lmf')); return; } /* lembur-minta-foto-28des */
      var bk = t.closest('[data-lfwbuka]'); if (bk) { bukaUrl(bk.getAttribute('data-lfwbuka')); }
    });
  }
  function lupakan() { GEN++; pesanEks = ''; gagalEks = false; /* bersih-bug-23des */ SAYA = null; galat = ''; sibuk = ''; CEK = { token: '', jalan: false }; LMF_A = {}; lmfYakin = ''; lmfSibuk = {}; tutup(); }

  /* ===== lembur-foto-wajib-4des (Hesti, 4 Des 2026; Reza "yaa buat pakee bukti fotonya bro") =====
   * Lembur STORING (dari tiket Pos Kontrol) wajib 1-3 foto perbaikan SEBELUM di-ACC. Mekanik: kartu di daftar "Foto bukti lembur" (Foto 1 sebelum, 2 sesudah, 3 bebas).
   * Foto/video selesai tiket Pos Kontrol dipakai otomatis (server). Pimpinan: accInfo() di layar Persetujuan lembur (lembur.js) = keterangan + Lihat foto + ACC terkunci.
   * Server: pusatLemburFoto 'lihat' arg 'ID#1..3' (foto sendiri), 'ID#T' (selesai tiket), 'ID#A' (awal tiket). */
  function gayaLfw() {
    if (document.getElementById('lfwGaya')) return;
    var st = document.createElement('style'); st.id = 'lfwGaya';
    st.textContent = '.lfwSlotBaris{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:9px}.lfwSlot{display:flex;align-items:center;justify-content:center;text-align:center;min-height:46px;border-radius:12px;font-weight:800;font-size:12.5px;line-height:1.25;cursor:pointer;padding:4px 6px}'
      + '.lfwJdl{font-size:12px;font-weight:800;color:var(--redup);margin:10px 2px 0}.lfwBuka{width:100%;margin-top:6px;min-height:44px}';
    document.head.appendChild(st);
  }
  function kartuStoring(a) {
    gayaLfw();
    var n = Number(a.fotoN) || 0, mx = Number(a.maksFoto) || 3, slot = '';
    var st = a.status === 'MENUNGGU' ? (a.foto ? ['kuning', 'Menunggu ACC · foto ✓'] : !a.wajib ? ['abu', 'Menunggu ACC · aturan lama'] : a.boleh ? ['merah', 'Menunggu ACC · foto belum ada'] : ['merah', 'Lewat batas foto'])
      : (a.foto ? ['hijau', '✓ ACC · ada foto'] : !a.wajib ? ['abu', 'ACC · aturan lama'] : ['merah', 'ACC · foto belum ada']);
    if (a.boleh) for (var i = 1; i <= mx && i <= n + 1; i++) {
      var terisi = i <= n;
      slot += '<button type="button" data-f="' + (a.galeri ? 'galeri:' : 'foto:') + esc(a.id) + ':' + i + '" class="' + (terisi ? 'tKecil' : 'tUtama') + ' lfwSlot"' + (sibuk ? ' style="opacity:.5;pointer-events:none"' : '') + '>' + (sibuk === a.id ? 'Mengunggah…' : terisi ? '✓ Foto ' + i + '<br>(ganti)' : (a.galeri ? '🖼️' : '📷') + ' Foto ' + i + (i === 1 ? '<br>(sebelum)' : i === 2 ? '<br>(sesudah)' : '<br>(tambahan)'))
        + '</button>';
    }
    var bisaLihat = n || a.tiketSelesai || a.tiketAwal;
    var mf = a.mintaFoto, mnt = mf && !mf.sudah && a.boleh; if (mnt) st = ['merah', 'Foto diminta']; /* lembur-minta-foto-28des */
    return '<div class="lfbKartu"><div class="lfbAtas"><b>🔧 Storing ' + esc(a.lambung || '') + ' · ' + esc(tgl(a.tanggal)) + ' · ' + esc(jamT(a.mulai) || '-') + '–' + esc(jamT(a.sampai) || '-') + (a.jam ? ' (' + String(a.jam).replace('.', ',') + ' jam)' : '') + '</b><em class="notaSt ' + st[0] + '">' + esc(st[1]) + '</em></div>'
      + '<div class="lfbKecil">Tiket <b>' + esc(a.tiket || '-') + '</b> · foto kamu <b>' + n + '/' + mx + '</b>' + (mnt ? '<br><b style="color:var(--tMerah,var(--merah))">📷 ' + esc(mf.oleh) + ' minta foto bukti dari kamu</b> (' + esc(lmfWaktu(mf.waktu)) + '). Kirim paling lambat <b>' + esc(tgl(a.batas)) + '</b>.' : mf && mf.sudah ? '<br>✓ Foto yang diminta ' + esc(mf.oleh) + ' sudah terkirim.' : '') /* lembur-minta-foto-28des */
      + (a.tiketSelesai ? '<br>✓ <b>Foto selesai dari tiket Pos Kontrol</b> sudah dipakai' + (mnt ? '.' : ' (cukup). Boleh tambah foto.') : '')
      + (a.boleh && a.wajib && !a.foto ? '<br>Wajib 1–' + mx + ' foto perbaikan sebelum di-ACC. Batas unggah: <b>' + esc(tgl(a.batas)) + '</b>' : a.boleh ? mnt ? '' : '<br>Foto bisa ditambah s/d ' + esc(tgl(a.batas)) : !a.foto && a.wajib ? '<br>Batas unggah ' + esc(tgl(a.batas)) + ' sudah lewat.' : '') + '</div>'
      + (slot ? (a.galeri ? '<div class="lfbKecil" style="margin-top:8px">Ketuk Foto untuk pilih dari <b>galeri HP</b>.</div>' : '') + '<div class="lfwSlotBaris">' + slot + '</div>' : '') /* lembur-galeri-28des */
      + (slot && a.galeri && n < mx ? '<div class="lfbTombol"><button type="button" class="tKecil" data-f="foto:' + esc(a.id) + ':' + (n + 1) + '"' + (sibuk ? ' disabled' : '') + '>📷 Atau foto langsung pakai kamera</button></div>' : '')
      + (bisaLihat ? '<div class="lfbTombol"><button type="button" class="tKecil" data-f="lfwLihat:' + esc(a.id) + ':' + n + ':' + (a.tiketSelesai ? 1 : 0) + ':' + (a.tiketAwal ? 1 : 0) + '">Lihat foto</button></div>' : '')
      + '<div data-foto="' + esc(a.id) + '"></div></div>';
  }
  /** q = 'ID:jumlahFoto:tiketSelesai(0/1):tiketAwal(0/1)'; box = wadah. Ketuk lagi = tutup. */
  function lihatSemua(q, box) {
    if (!box) return; if (box.innerHTML) { box.innerHTML = ''; return; }
    var p = String(q || '').split(':'), id = p[0], n = Number(p[1]) || 0, K = [];
    for (var i = 1; i <= n; i++) K.push([String(i), 'Foto ' + i + (i === 1 ? ' (sebelum)' : i === 2 ? ' (sesudah)' : '')]);
    if (p[2] === '1') K.push(['T', 'Foto / video selesai dari tiket Pos Kontrol']);
    if (p[3] === '1') K.push(['A', 'Foto awal tiket (kerusakan sebelum dikerjakan)']);
    if (!K.length) { box.innerHTML = '<div class="lfbKecil">Belum ada foto.</div>'; return; }
    gayaLfw();
    box.innerHTML = K.map(function (k) { return '<div class="lfwJdl">' + esc(k[1]) + '</div><div data-lfwisi="' + esc(id) + '#' + k[0] + '"><div class="lfbKecil">Memuat…</div></div>'; }).join('');
    K.forEach(function (k) {
      var kunci = id + '#' + k[0];
      panggil(FN_FOTO, ['lihat', kunci], 60000).then(function (h) {
        var el = box.querySelector('[data-lfwisi="' + kunci + '"]'); if (!el) return;
        if (h && h.ok && h.b64) el.innerHTML = '<img class="lfbFoto" alt="' + esc(k[1]) + '" src="data:' + esc(h.mime || 'image/jpeg') + ';base64,' + h.b64 + '">';
        else if (h && h.ok && h.url) el.innerHTML = '<button type="button" class="tKecil lfwBuka" data-lfwbuka="' + esc(h.url) + '">' + (h.video ? '▶ Buka video tiket' : '🖼 Buka foto tiket') + '</button>';
        else el.innerHTML = '<div class="lfbKecil">' + esc((h && h.pesan) || 'Foto tidak bisa dimuat.') + '</div>';
      }, function () { var el = box.querySelector('[data-lfwisi="' + kunci + '"]'); if (el) el.innerHTML = '<div class="lfbKecil">Foto tidak bisa dimuat. Cek internet.</div>'; });
    });
  }
  function bukaUrl(u) {
    u = String(u || ''); if (!/^https:\/\/(drive|docs)\.google\.com\//.test(u)) return;
    if (CTX && CTX.bukaWeb) { CTX.bukaWeb(u); return; }
    try { window.open(u, '_blank', 'noopener'); } catch (e) { /* */ }
  }
  /** Layar Persetujuan lembur (lembur.js): a = 1 ajuan antrean. {html, kunci} atau null (bukan lembur storing / server lama). */
  function accInfo(a, ctx) {
    if (!a || !a.storing) return null; CTX = ctx || CTX; pasangKlik(); gayaLfw();
    var n = Number(a.fotoN) || 0, kunci = !!a.fotoKunci, bisa = n || a.tiketSelesai || a.tiketAwal;
    var h = (kunci ? '<div class="lbKecil" style="margin-top:6px;color:var(--tMerah,var(--merah));font-weight:800">' + (a.fotoLewat ? 'Batas unggah foto sudah lewat. Lembur ini hanya bisa ditolak.' : 'Belum bisa ACC: minta ' + esc(a.nama || 'mekanik') + ' unggah 1–3 foto perbaikan di App (Kehadiran > Lembur > Foto bukti lembur). Sesudah foto masuk, buka ulang daftar ini.') + '</div>' : '')
      + (bisa ? '<div class="lbTombol"><button type="button" class="tKecil" data-lfwacc="' + esc(a.id) + ':' + n + ':' + (a.tiketSelesai ? 1 : 0) + ':' + (a.tiketAwal ? 1 : 0) + '">📷 Lihat foto bukti (' + (n + (a.tiketSelesai ? 1 : 0) + (a.tiketAwal ? 1 : 0)) + ')</button></div>' : '')
      + lmfTombol(a) /* lembur-minta-foto-28des */
      + '<div data-lfwbox="' + esc(a.id) + '"></div>';
    return { html: h, kunci: kunci };
  }
  /* ===== lembur-minta-foto-28des: pimpinan meminta mekanik mengirim foto bukti lembur storing; permintaan muncul di akun mekanik.
   * Server: pusatLemburFoto 'minta' (id). Tombol hanya muncul kalau server menandai bisaMinta. */
  var LMF_A = {}, lmfYakin = '', lmfSibuk = {};
  function lmfWaktu(w) { var m = String(w || '').match(/^\d{4}-(\d{2})-(\d{2}) (\d{2}):(\d{2})/); return m ? m[2] + '/' + m[1] + ' ' + m[3] + '.' + m[4] : ''; }
  function lmfTombol(a) { if (!a.bisaMinta) return ''; LMF_A[a.id] = a; return '<div data-lmfbox="' + esc(a.id) + '">' + lmfIsi(a) + '</div>'; }
  function lmfIsi(a) {
    var m = a.mintaFoto, nm = esc(a.nama || 'mekanik'), y = lmfYakin === a.id;
    return (m ? '<div class="lbKecil" style="margin-top:6px;font-weight:800;color:' + (m.sudah ? 'var(--tHijau,var(--hijau))">✓ Foto dari ' + nm + ' sudah masuk' : 'var(--teks)">⏳ Bukti sudah diminta ' + esc(lmfWaktu(m.waktu)) + ', menunggu ' + nm) + '</div>' : '')
      + '<div class="lbTombol"><button type="button" class="tKecil" style="flex:1;min-height:44px" data-lmf="' + esc(a.id) + '"' + (lmfSibuk[a.id] ? ' disabled' : '') + '>' + (lmfSibuk[a.id] ? 'Mengirim…' : y ? 'Ketuk lagi untuk minta bukti' : '📷 ' + (m ? 'Minta bukti lagi' : 'Minta bukti ke ' + nm)) + '</button></div>';
  }
  function lmfGambar(id) { var e = document.querySelector('[data-lmfbox="' + id + '"]'); if (e && LMF_A[id]) e.innerHTML = lmfIsi(LMF_A[id]); }
  function lmfKlik(id) {
    if (lmfSibuk[id] || !LMF_A[id]) return; getar();
    if (lmfYakin !== id) { var l = lmfYakin; lmfYakin = id; if (l) lmfGambar(l); lmfGambar(id); setTimeout(function () { if (lmfYakin === id) { lmfYakin = ''; lmfGambar(id); } }, 4000); return; }
    var gen = GEN; lmfYakin = ''; lmfSibuk[id] = 1; lmfGambar(id);
    panggil(FN_FOTO, ['minta', id], 45000).then(function (h) {
      delete lmfSibuk[id]; if (gen !== GEN) return;
      if (h && h.ok && LMF_A[id]) LMF_A[id].mintaFoto = h.minta;
      roti((h && h.pesan) || (h && h.ok ? 'Permintaan foto terkirim ✓' : 'Permintaan belum terkirim.')); lmfGambar(id);
    }, function (e) { delete lmfSibuk[id]; if (gen !== GEN) return; roti('Belum pasti terkirim: ' + ((e && e.message) || 'sinyal putus') + '. Coba minta lagi.'); lmfGambar(id); });
  }
  function lmfBelum() { return ((SAYA && SAYA.list) || []).filter(function (x) { return x.mintaFoto && !x.mintaFoto.sudah && x.boleh; }); }
  window.WHL_LEMBURFOTO = { tombol: tombol, tombolEkspor: function (D, ctx) { CTX = ctx || CTX; /* fix-lembur-token-17des */ pasangKlik(); return tombolEkspor(D); }, buka: buka, ekspor: ekspor, lupakan: lupakan, accInfo: accInfo, _isi: function (s) { SAYA = s; return isi(); } }; /* lembur-foto-wajib-4des */
})();
