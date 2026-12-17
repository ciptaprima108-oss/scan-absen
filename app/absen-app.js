/* WHL App — ABSENSI WHL VERSI APP (app-absensi-12des, Hesti 12 Des 2026).
 * Reza: "123 gass semua bro masuk ke apk". Kartu "Absensi WHL" (rekap absen, roster) sekarang layar di dalam App, bukan halaman web.
 * Isi & perilaku = dasbor.html project Absensi (tab Hari Ini, Tanggal, Bulanan, Roster, Lembur, Izin, Performa), termasuk semua simpan, cetak, ekspor.
 * Berkas ini DIRAKIT oleh Upgrade/app-absensi-12des/alat/rakit.mjs dari dasbor.html live + cangkang.js. Ubah di sana, bukan di sini.
 * Server: Absensi AbsenApp.gs (api "absapp"). Masuk memakai sesi App, tanpa PIN lagi; hak operator diputuskan server (daftar yang sama).
 *   Bukan operator = hanya roster baca-saja. Server belum punya pintu itu = tombol ke versi web.
 * Masih di halaman web: "Atur roster 3 bulan" (?mode=roster) dan layar scan tablet (?mode=briefing).
 * Lembur ikut saklar site (WHL_SITE.lemburMati): di MURATARA tab dan kolom lembur tidak tampil. Site tanpa server Absensi = menu tidak ada.
 * Tanpa alert/confirm/prompt. Huruf besar lewat CSS. Data karyawan hanya di memori layar ini, tidak disimpan di HP.
 */
(function () {
  'use strict';
  var K = window.WHL_KONFIG || {}, el = null, TUTUP = null;
  function boleh(S) { var u = S && S.user; return !!(u && S.tokenPusat && u.peran !== 'driver' && u.peran !== 'hrd' && u.peran !== 'pantau' && /^https?:/.test(String(K.ABSEN || ''))); }
  /** true = alamat ini dibuka sebagai layar App. Alamat ber-?mode= (scan, roster pro, izin) tetap web. */
  function punyaUrl(url, S) { return !!url && url === K.ABSEN && boleh(S); }
  function lupakan() { if (TUTUP) TUTUP(true); }

  function buka(CTX, REKAP) { /* REKAP (hrd-export-absen-14des) = cuma jendela Export rekap, datanya sudah diambil lewat Ruang HRD */
    if (el) return;
    pasangGaya();
    el = document.createElement('div'); el.className = 'lapis ksnLapis abLapis'; document.body.appendChild(el);
    var akar = el, HIDUP = true;
    akar.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-ab="kembali" aria-label="Kembali">‹</button><div class="nm"><span id="ab-subJudul">Absensi</span><b>Absensi WHL</b></div><span class="sp"></span>'
      + '<button type="button" class="kb segar" data-ab="segar" aria-label="Muat ulang">⟳</button></div>'
      + '<div class="ksnIsi"><div class="tabs" role="tablist" style="display:none">'
      + [['hari', 'Hari ini'], ['tgl', 'Tanggal'], ['bulan', 'Bulanan'], ['roster', 'Roster'], ['lembur', 'Lembur', 'jmlLembur'], ['izin', 'Izin', 'jmlIzin'], ['perf', 'Performa']].map(function (t) { return '<button class="tab" role="tab" data-t="' + t[0] + '" type="button">' + t[1] + (t[2] ? '<span class="jml" id="ab-' + t[2] + '" style="display:none"></span>' : '') + '</button>'; }).join('') + '</div>'
      + '<div id="ab-c-tgl" class="controls" style="display:none"><input type="date" id="ab-inpTgl" aria-label="Tanggal"><button class="btn utama" id="ab-btnTgl" type="button">Lihat</button></div>'
      + '<div id="ab-c-bulan" class="controls" style="display:none"><input type="month" id="ab-inpBulan" aria-label="Bulan"><button class="btn utama" id="ab-btnBulan" type="button">Lihat</button></div>'
      + '<div id="ab-content"></div><div class="abKaki"><button type="button" id="ab-keScan" data-web2="?mode=briefing" style="display:none">Layar scan tablet</button><button type="button" data-web2="">Versi web</button></div></div>'
      + '<div class="bar" id="ab-bar"><div class="dlm"><span id="ab-barTeks"></span><button class="btn" id="ab-barBatal" type="button">Batal</button><button class="btn utama" id="ab-barSimpan" type="button">Simpan</button></div></div>'
      + '<div class="modal" id="ab-modal" role="dialog" aria-modal="true"><div class="mbox" id="ab-mbox"></div></div><div class="toast" id="ab-toast" role="status"></div>';
    requestAnimationFrame(function () { akar.classList.add('tampil'); });

    var $ = function (id) { return akar.querySelector('#ab-' + id); };
    var abQ = function (q) { return akar.querySelectorAll(q); };
    var LBR = !(window.WHL_SITE && window.WHL_SITE.lemburMati && window.WHL_SITE.lemburMati()); /* lembur-muratara-12des */
    var S = { tab: 'hari', token: '', operator: '', R: null, ubah: {}, kode: 'PAGI', lihatNonaktif: false, sibuk: false, arsipLihat: '' };
    var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], HR2 = ['Mg', 'Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb'];
    var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    var SIAP = false, LIHAT = null, HARI_AWAL = null, MASUK_JALAN = false, MASUK_T = 0;
    if (!LBR) akar.querySelector('.tab[data-t="lembur"]').style.display = 'none';

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function toast(m) { var t = $('toast'); if (!t || !m) return; t.textContent = m; t.classList.add('tampil'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('tampil'); }, 3400); }
    function duaKali(btn, teksYakin, aksi) {
      if (btn.dataset.yakin === '1') { btn.dataset.yakin = ''; btn.classList.remove('yakin'); if (btn._asli) btn.innerHTML = btn._asli; aksi(); return; }
      btn._asli = btn.innerHTML; btn.dataset.yakin = '1'; btn.textContent = teksYakin; btn.classList.add('yakin');
      setTimeout(function () { if (btn.dataset.yakin === '1') { btn.dataset.yakin = ''; btn.innerHTML = btn._asli; btn.classList.remove('yakin'); } }, 3500);
    }
    function galat(m) { $('content').innerHTML = '<div class="kartu abKosong"><b>Belum bisa dimuat</b><span>' + esc(m) + '</span><button class="btn" type="button" data-ab="ulang" style="margin-top:12px">Coba lagi</button></div>'; }

    /* ---------- jaringan ----------
       Baca: gagal jaringan diulang 1x. Tulis: tiap perintah punya nomor (cid). Sinyal putus / tombol ditekan lagi = nomor yang SAMA,
       server menjawab "sudah" tanpa menyimpan dua kali. Nomor baru hanya sesudah berhasil atau isiannya berubah. */
    var TULIS = { rstSimpanSel: 1, rstSimpanOrang: 1, rstSetAktif: 1, rstIsiKosong: 1, rstArsip: 1, rstLemburKonfirmasi: 1, rvsUbah: 1, abmBukaDaftarUlang: 1, iznPutuskan: 1, iznAjukanOperator: 1, pnlSimpan: 1, ksnAtur: 1 }, CID = {}, SEDANG = {};
    function acak() { var a = new Uint8Array(12); window.crypto.getRandomValues(a); return 'ab-' + Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
    function sidik(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return t.length + '_' + h; }
    function kirim(nama, args, cid, ms) {
      return new Promise(function (ok, gagal) {
        var t = setTimeout(function () { gagal({ jaringan: true, message: 'Server lama menjawab. Cek sinyal, coba lagi.' }); }, ms), isi = { api: 'absapp', fn: nama, args: args }; if (cid) isi.cid = cid;
        fetch(K.ABSEN, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(isi), redirect: 'follow', cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw { jaringan: true, message: 'Server sedang sibuk (HTTP ' + r.status + ').' }; return r.json(); })
          .then(function (b) { clearTimeout(t); if (b && b.ok) ok(b.hasil || {}); else if (b && (b.ditutup || (b.error && !b.pesan))) gagal({ belum: true, message: 'Server Absensi belum diperbarui untuk layar ini.' }); else gagal({ jaringan: !!(b && b.sibuk), message: (b && b.pesan) || 'Server menolak.' }); })
          .catch(function (e) { clearTimeout(t); gagal(e && (e.jaringan || e.belum) ? e : { jaringan: true, message: 'Tidak ada sinyal. Cek internet, coba lagi.' }); });
      });
    }
    function panggil(nama, args) {
      var tulis = !!TULIS[nama], kc = tulis ? nama + sidik(JSON.stringify(args.slice(1))) : '', cid = tulis ? (CID[kc] = CID[kc] || acak()) : '', ms = nama === 'iznAjukanOperator' ? 120000 : tulis ? 60000 : 45000, maks = tulis ? 4 : 2;
      function coba(ke) {
        var tunda = function () { return new Promise(function (r) { setTimeout(r, Math.min(ke, 3) * 2000); }).then(function () { if (!HIDUP) throw { tutup: true }; return coba(ke + 1); }); };
        return kirim(nama, args, cid, ms).then(function (h) { if (h && h.proses && ke < 10) return tunda(); if (tulis && h && h.ok) delete CID[kc]; return h; }, function (e) { if (e && e.jaringan && ke < maks) return tunda(); throw e; });
      }
      return coba(1);
    }
    function rpc(nama, args, ok, gagal) {
      args = (args || []).slice(); var tulis = !!TULIS[nama], kunci = tulis ? nama + sidik(JSON.stringify(args.slice(1))) : '';
      if (tulis && SEDANG[kunci]) return; if (tulis) SEDANG[kunci] = 1;
      panggil(nama, args).then(function (h) {
        delete SEDANG[kunci]; if (!HIDUP) return;
        if (h && h.sudah) { /* tersimpan di kiriman sebelumnya yang jawabannya hilang di jalan: ambil data terbaru */
          S.sibuk = false; tutupModal(); toast(h.pesan || 'Sudah tersimpan.'); if (nama === 'rstSimpanSel') S.ubah = {}; if (!jumlahUbah()) S.R = null; var bs = $('barSimpan'); bs.disabled = false; bs.textContent = 'Simpan'; tampilBar(); muatTab(); return; }
        if (ok) ok(h || {});
      }, function (e) { delete SEDANG[kunci]; if (!HIDUP || (e && e.tutup)) return; (gagal || galat)((e && e.message) || 'Gagal.'); });
    }

    /* ---------- masuk pakai sesi App (tanpa PIN) ---------- */
    function masuk() {
      if (MASUK_JALAN) return; var s = CTX.sesi && CTX.sesi(); if (!s || !s.tokenPusat) { tutup(true); if (CTX.sesiHabis) CTX.sesiHabis(); return; }
      MASUK_JALAN = true; MASUK_T = Date.now(); loading();
      panggil('aaMasuk', [s.tokenPusat]).then(function (h) {
        MASUK_JALAN = false; if (!HIDUP) return;
        if (h.login === false) { tutup(true); if (CTX.sesiHabis) CTX.sesiHabis(); return; }
        if (!h.ok) { galat(h.pesan || 'Gagal masuk.'); return; }
        var pertama = !SIAP; SIAP = true; MASUK_T = Date.now();
        if (!h.operator) { LIHAT = h.roster; S.token = ''; $('subJudul').textContent = 'Roster, lihat saja'; gambarRosterPublik(LIHAT); return; }
        S.token = h.token; S.operator = h.nama || ''; akar.querySelector('.tabs').style.display = ''; $('keScan').style.display = '';
        if (pertama) { HARI_AWAL = h.hari && h.hari.ok ? h.hari : null; tampilAkun(); pindahTab('hari'); return; }
        if (jumlahUbah() && S.R) { muatTab(); tampilBar(); toast('Tersambung lagi. Perubahan roster masih ada, ketuk Simpan sekali lagi.'); } else { S.R = null; muatTab(); }
      }, function (e) {
        MASUK_JALAN = false; if (!HIDUP || (e && e.tutup)) return;
        if (e && e.belum) { $('content').innerHTML = '<div class="kartu abKosong"><b>Versi App belum tersedia</b><span>' + esc(e.message) + ' Sementara pakai halaman web.</span><button class="btn utama" type="button" data-web2="" style="margin-top:12px">Buka versi web</button></div>'; return; }
        galat((e && e.message) || 'Gagal masuk.');
      });
    }
    function bukaLogin() { masuk(); }
    /* sesi operator gugur (PIN diganti, dikeluarkan dari daftar): sambung ulang sendiri; perubahan roster yang belum disimpan TIDAK dibuang */
    function sesiHabis() { S.token = ''; S.sibuk = false; if (Date.now() - MASUK_T < 4000) { galat('Sesi operator tidak diterima server.'); return; } tutupModal(); setTimeout(masuk, 0); }
    function cekBalas(h) { if (h && h.login === false) { sesiHabis(); return false; } return true; }
    function tampilAkun() {
      $('subJudul').textContent = S.operator ? 'Operator ' + S.operator : 'Absensi';
      if (LBR) rpc('rstLembur', [S.token], function (d) { if (d.ok) { S.L = d; tampilJmlLembur(d.menunggu.length); } }, function () {});
      rpc('iznDaftar', [S.token], function (d) { if (d.ok) { S.I = d; tampilJmlIzin(d.menunggu.length); } }, function () {});
    }

    /* ---------- jendela, kembali, berkas ---------- */
    function bukaModal(html) { $('toast').classList.remove('tampil'); $('mbox').innerHTML = html; $('mbox').scrollTop = 0; $('modal').classList.add('buka'); }
    function tutupModal() { $('modal').classList.remove('buka'); $('mbox').innerHTML = ''; }
    function tutup(paksa) {
      if (!HIDUP) return; HIDUP = false; TUTUP = null; el = null; lepasUrlExport(); rkbLepas();
      akar.classList.remove('tampil'); setTimeout(function () { akar.remove(); }, paksa === true ? 0 : 220);
    }
    TUTUP = tutup;
    akar.querySelector('.tabs').addEventListener('click', function (e) { var t = e.target.closest('.tab'); if (t) this.scrollLeft = t.offsetLeft - (this.clientWidth - t.offsetWidth) / 2; });
    function simpanBerkas(a) { /* APK / iPhone: lewat WHL_BERKAS (pratinjau, simpan, bagikan); tautan unduh biasa tidak jalan di WebView */
      var nama = a.getAttribute('download') || 'berkas';
      fetch(a.href).then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok([String(r.result).split(',')[1], b.type]); }; r.onerror = no; r.readAsDataURL(b); }); })
        .then(function (x) { return window.WHL_BERKAS.buka(nama, x[0], x[1] || 'application/octet-stream'); }).then(function () {}, function (e) { toast((e && e.message) || 'Berkas tidak bisa dibuka.'); });
    }
    function tahan(b, pesan) { if (!jumlahUbah() || b.dataset.yk) return false; b.dataset.yk = '1'; toast(pesan); setTimeout(function () { b.dataset.yk = ''; }, 3500); return true; }
    akar.addEventListener('click', function (e) {
      if (e.target === $('modal') && !S.sibuk) { tutupModal(); return; }
      var b = e.target.closest('[data-ab],[data-web2],a[download]'); if (!b) return;
      if (b.hasAttribute('download')) { if (window.WHL_BERKAS && window.WHL_BERKAS.buka) { e.preventDefault(); simpanBerkas(b); } return; }
      if (b.hasAttribute('data-web2')) { if (tahan(b, 'Ada perubahan roster belum disimpan. Ketuk lagi untuk meninggalkan.')) return; CTX.lengkap(K.ABSEN + b.getAttribute('data-web2')); return; }
      var a = b.getAttribute('data-ab');
      if (a === 'kembali') {
        if ($('modal').classList.contains('buka')) { if (!S.sibuk) tutupModal(); return; }
        if (tahan(b, jumlahUbah() + ' perubahan roster belum disimpan. Ketuk kembali sekali lagi untuk membuang.')) return;
        tutup();
      } else if (a === 'segar' || a === 'ulang') {
        if (!S.token) { masuk(); return; }
        if (S.tab === 'roster') { if (jumlahUbah()) { toast('Simpan / batalkan perubahan dulu'); return; } S.arsipLihat = ''; muatRoster(true); } else muatTab();
      }
    });

    /* ===== dari dasbor.html (e67e6671) ===== */
    function tglTeks(t) { var m = String(t || "").match(/(\d{4})-(\d{2})-(\d{2})/); if (!m) return t; var d = new Date(+m[1], +m[2] - 1, +m[3]); return HARI[d.getDay()] + ", " + (+m[3]) + " " + BLN[+m[2] - 1] + " " + m[1]; }
    function jumlahUbah() { return Object.keys(S.ubah).length; }

    /* ---------- Performa karyawan (kpi-profil-absen-12nov): KPI per peran dari Input DO, sama dengan profil QR ID card ---------- */
    S.pfPeran = "";
    function muatPerf(segar) {
      if (!S.token) { $("content").innerHTML = '<div class="info warn">Performa karyawan cuma untuk operator. <button class="btn utama" id="ab-ajakMasuk" type="button" style="margin-top:8px;width:100%">Masuk operator</button></div>'; $("ajakMasuk").onclick = function () { bukaLogin(""); }; return; }
      var tab = S.tab; loading();
      rpc("perfDaftar", [S.token, !!segar], function (d) { if (S.tab !== tab) return; if (!cekBalas(d)) { muatPerf(false); return; } if (!d.ok) { galat(d.pesan || "KPI belum bisa dimuat"); return; } S.PF = d; gambarPerf(); }, function (m) { if (S.tab !== tab) return; galat(m); });
    }
    function gambarPerf() {
      var d = S.PF, NB = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"], bl = String(d.bulan || "");
      var semua = (d.staf || []).slice().sort(function (a, b) { var x = a.nilai == null ? -1 : a.nilai, y = b.nilai == null ? -1 : b.nilai; return y - x || String(a.nama).localeCompare(String(b.nama)); });
      var adaPeran = {}; semua.forEach(function (s) { if (s.peran) adaPeran[s.peran] = s.peranNm; });
      var daftar = semua.filter(function (s) { return !S.pfPeran || s.peran === S.pfPeran; }), jml = {};
      daftar.forEach(function (s) { jml[s.kategori] = (jml[s.kategori] || 0) + 1; });
      var h = '<div class="kartu"><h2>Performa karyawan <small>' + esc((NB[+bl.slice(5, 7) - 1] || "") + " " + bl.slice(0, 4)) + " · bulan berjalan " + (d.persenBulan || 0) + '%</small></h2>' +
        '<div class="chips">' + ["Baik Sekali", "Baik", "Cukup", "Perlu Pembinaan", "Data belum cukup", "Belum ada data", "Belum ada KPI"].filter(function (k) { return jml[k]; }).map(function (k) { return '<span class="chip">' + esc(k) + ' <b>' + jml[k] + '</b></span>'; }).join("") + '</div>' +
        '<div class="info" style="margin:10px 0 0">Nilai 0–100 dibanding <b>standar dari data WHL sendiri</b> (median 3 bulan terakhir). Sumber: Pos Kontrol, Input DO, Roster. Angka sama dengan profil QR ID card. Dihitung ' + esc(d.dibuat || "-") + '. Masa uji coba, belum untuk keputusan.</div></div>';
      h += '<div class="pfFil"><button type="button" data-p=""' + (S.pfPeran ? "" : ' class="on"') + '>Semua</button>' + Object.keys(adaPeran).map(function (p) { return '<button type="button" data-p="' + esc(p) + '"' + (S.pfPeran === p ? ' class="on"' : "") + '>' + esc(adaPeran[p]) + '</button>'; }).join("") + '<button type="button" id="ab-pfSegar">&#8635; Hitung ulang</button></div>';
      h += '<div class="kartu">' + (daftar.length ? daftar.map(function (s, i) {
        var adaAsp = s.aspek && s.aspek.length, w = adaAsp ? (s.warnaAkhir || "abu") : (s.warna || "abu"), n = adaAsp ? s.nilaiAkhir : (s.nilai != null ? s.nilai : (s.nilaiSementara != null ? s.nilaiSementara : null));
        var rinci = (s.kpi || []).map(function (r) { var ok = r.status === "ok"; return '<div class="pfR' + (ok ? "" : " abu") + '"><div class="t"><b>' + esc(r.nm) + (r.jenis === "tim" ? " (tim)" : "") + '</b><span>' + (ok ? r.nilai : "–") + '</span></div><div class="v">' + (ok ? "Aktual " + esc(r.aktual) + " · standar " + esc(r.standar || "-") + (r.sementara ? "*" : "") + " · bobot " + String(r.bobotPakai).replace(".", ",") + "%" : esc(r.ket || "Belum ada data")) + '</div></div>'; }).join("");
        return '<div class="pf" data-i="' + i + '"><button type="button" aria-expanded="false"><span class="pfN k-' + esc(w) + '">' + (n != null ? n : "–") + '</span><span class="nm"><b>' + esc(s.nama) + '</b><span>' + esc(s.jabatan || "") + (s.peranNm ? " · " + esc(s.peranNm) : "") + '</span></span><span class="badge kb-' + esc(w) + '">' + esc(adaAsp ? (s.kategoriAkhir || "") + (s.aspekAda < 5 ? " (" + s.aspekAda + "/5)" : "") : (s.kategori || "")) + '</span></button>' +
          '<div class="pfD">' + aspekPerf(s) + tombolNilai(s) + (adaAsp ? '<div class="pfA" style="margin-bottom:0"><h4>Rincian aspek Kinerja (KPI)</h4>' : '') + (rinci ? rinci + (adaAsp ? '</div>' : '') : (adaAsp ? '</div>' : '')) + (rinci ? '' : '<div class="pfR abu"><div class="v">' + esc(s.ket || "Belum ada KPI.") + '</div></div>') + '</div></div>';
      }).join("") : '<div class="loading">Tidak ada karyawan di peran ini.</div>') + '</div>';
      $("content").innerHTML = h;
      abQ(".pfFil button[data-p]").forEach(function (b) { b.onclick = function () { S.pfPeran = b.getAttribute("data-p"); gambarPerf(); }; });
      $("pfSegar").onclick = function () { muatPerf(true); };
      muatKsn();
      abQ(".pfNilai").forEach(function (b) { b.onclick = function () { var s = (S.PF.staf || []).filter(function (x) { return x.nik === b.getAttribute("data-nik"); })[0]; if (s) bukaNilai(s); }; });
      if (!S.PN && S.token) rpc("pnlInfo", [S.token], function (h) { if (h && h.ok) { S.PN = h; if (S.tab === "perf") gambarPerf(); } }, function () {});
      abQ(".pf > button").forEach(function (b) { b.onclick = function () { var p = b.parentNode, on = !p.classList.contains("buka"); p.classList.toggle("buka", on); b.setAttribute("aria-expanded", on ? "true" : "false"); }; });
    }

    /* ---------- aspek5-12nov: 5 aspek + form penilaian atasan (tulis lewat server pnlSimpan, tab "Penilaian Atasan") ---------- */
    function aspekPerf(s) {
      var A = s.aspek || []; if (!A.length) return "";
      return '<div class="pfA"><h4>' + esc(s.nilaiAkhirLabel || "5 aspek") + '</h4>' + A.map(function (a) { var ada = a.nilai != null;
        return '<div class="pfR' + (ada ? "" : " abu") + '"><div class="t"><b>' + esc(a.nm) + ' <small>' + a.bobot + '%</small></b><span>' + (ada ? a.nilai : "–") + '</span></div><div class="v">' + esc(ada ? (a.rinci || a.sumber || "") : (a.ket || "Belum ada data")) + '</div></div>'; }).join("") + '</div>';
    }
    function hakNilai(s) { var P = S.PN, o = { k3: false, sop: false }; if (!P || !s.nik || s.nik === P.nrp) return o; o.k3 = !!P.k3; o.sop = !!P.sop && s.nik !== P.manager; return o; }
    function tombolNilai(s) { var k = hakNilai(s), perlu = k.sop && s.nilai == null && (s.kpi || []).some(function (r) { return r.status !== "ok" && r.status !== "info"; }); return (k.k3 || perlu) ? '<button class="btn utama pfNilai" type="button" data-nik="' + esc(s.nik) + '">&#9998; Isi penilaian ' + (k.k3 ? "K3" : "KPI tanpa data") + '</button>' : ""; }
    function pilihSkala(id) { return '<select id="ab-' + id + '"><option value="">–</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select>'; }
    function bukaNilai(s) {
      var P = S.PN, k = hakNilai(s), kpiKosong = (s.kpi || []).filter(function (r) { return r.status !== "ok" && r.status !== "info"; }), perluKpi = k.sop && s.nilai == null && kpiKosong.length > 0;
      var h = '<h3>Penilaian ' + (k.k3 && !k.sop ? "K3 (HSE Officer)" : "atasan") + '</h3><div class="info"><b>' + esc(s.nama) + '</b> · ' + esc(s.jabatan || "") + '<br>Bulan ' + esc((P && P.bulan) || "") + '. Bagian yang dikosongkan tidak dinilai. Sikap &amp; Kerja Sama dan Kepatuhan SOP tidak diisi di sini (kuesioner karyawan, anonim).</div>' +
        (k.k3 ? '<div class="pnH" style="border-top:0;padding-top:0;margin-top:0">K3 / Keselamatan (15%)</div>' +
          '<div class="pnG"><label for="ab-pnKi">Insiden yang ia sebabkan<small>tiap insiden −25</small></label><input id="ab-pnKi" type="number" inputmode="numeric" min="0" max="99"></div>' +
          '<div class="pnG"><label for="ab-pnKp">Pelanggaran K3 tercatat<small>tiap pelanggaran −10</small></label><input id="ab-pnKp" type="number" inputmode="numeric" min="0" max="99"></div>' +
          '<div class="pnG"><label for="ab-pnKa">Temuan APD tidak lengkap<small>tiap temuan −5; isi 0 kalau tidak ada</small></label><input id="ab-pnKa" type="number" inputmode="numeric" min="0" max="99"></div>' : "") +
        /* kuesioner-12nov (Reza): Kepatuhan SOP ikut kuesioner karyawan, isian SOP atasan dibuang */
        (perluKpi ? '<div class="pnH">Kinerja: KPI yang belum ada datanya (skala 1–5)</div><div class="info">Data sistem orang ini baru ' + (s.adaData || 0) + '% bobot, jadi KPI di bawah dinilai atasan (Pedoman Bab 8.2). 1 = sangat kurang, 3 = cukup, 5 = sangat baik. Wajib bukti.</div>' + kpiKosong.map(function (r) { return '<div class="pnG"><label for="ab-pnK_' + esc(r.id) + '">' + esc(r.nm) + '<small>bobot ' + r.bobot + '%</small></label>' + pilihSkala("pnK_" + esc(r.id)) + '</div>'; }).join("") : "") +
        '<div class="pnH">Bukti / catatan kejadian</div><textarea id="ab-pnBukti" maxlength="500" placeholder="Wajib kalau ada temuan, insiden, pelanggaran, atau penilaian KPI"></textarea>' +
        '<div class="mpesan" id="ab-pnPesan"></div><div class="maksi"><button class="btn" id="ab-pnBatal" type="button">Batal</button><button class="btn utama" id="ab-pnSimpan" type="button">Simpan</button></div>';
      bukaModal(h);
      $("pnBatal").onclick = tutupModal;
      $("pnSimpan").onclick = function () {
        var b = this, kpi = {}, v = function (id) { var e = $(id); return e ? e.value : ""; }; if (perluKpi) kpiKosong.forEach(function (r) { var x = v("pnK_" + r.id); if (x) kpi[r.id] = x; });
        var d = { nik: s.nik, nama: s.nama, sopTemuan: v("pnSop"), k3Insiden: v("pnKi"), k3Pelanggaran: v("pnKp"), k3Apd: v("pnKa"), kpi: kpi, bukti: v("pnBukti") };
        b.disabled = true; b.textContent = "Menyimpan…"; S.sibuk = true;
        rpc("pnlSimpan", [S.token, d], function (r) {
          S.sibuk = false; b.disabled = false; b.textContent = "Simpan";
          if (!cekBalas(r)) { tutupModal(); return; }
          if (!r.ok) { $("pnPesan").textContent = r.pesan || "Gagal menyimpan."; return; }
          tutupModal(); toast(r.pesan || "Tersimpan");
        }, function (m) { S.sibuk = false; b.disabled = false; b.textContent = "Simpan"; $("pnPesan").textContent = "Gagal: " + m; });
      };
    }

    /* ---------- kuesioner-12nov: kartu kuesioner karyawan (hanya PARTISIPASI + buka/tutup; nilai tidak pernah tampil di sini) ---------- */
    function muatKsn() {
      if (!S.token) return;
      rpc("ksnPartisipasi", [S.token], function (h) { if (S.tab !== "perf" || !h || !h.ok) return; gambarKsn(h); }, function () {});
    }
    function gambarKsn(h) {
      var lama = $("ksnKartu"); if (lama) lama.parentNode.removeChild(lama);
      var sudah = h.peserta.filter(function (p) { return p.terisi > 0; }), belum = h.peserta.filter(function (p) { return !p.terisi; });
      var k = '<div class="kartu" id="ab-ksnKartu"><h2>Kuesioner karyawan <small>' + esc(h.periode) + ' · ' + (h.buka ? "BUKA" : "tutup") + '</small></h2>' +
        '<div class="info" style="margin-bottom:8px">Anonim: di sini hanya terlihat <b>siapa sudah mengisi</b>, bukan nilainya. ' + esc(h.alasan || "") + '</div>' +
        '<div class="chips"><span class="chip">Sudah mengisi <b>' + sudah.length + '</b></span><span class="chip">Belum <b>' + belum.length + '</b></span></div>' +
        (belum.length ? '<div class="pfR abu" style="margin-top:8px"><div class="v">Belum mengisi: ' + esc(belum.map(function (p) { return p.nama.split(" ")[0]; }).join(", ")) + '</div></div>' : "") +
        '<div class="maksi" style="margin-top:10px"><button class="btn' + (h.buka ? "" : " utama") + '" type="button" data-ksn="buka">Buka sekarang</button><button class="btn" type="button" data-ksn="tutup">Tutup</button><button class="btn" type="button" data-ksn="jadwal">Ikut jadwal (tgl 25)</button></div></div>';
      $("content").insertAdjacentHTML("afterbegin", k);
      abQ("[data-ksn]").forEach(function (b) { b.onclick = function () { var m = b.getAttribute("data-ksn"); duaKali(b, "Ketuk lagi untuk yakin", function () { rpc("ksnAtur", [S.token, m], function (r) { if (!cekBalas(r)) return; toast(r.ok ? "Kuesioner " + (r.buka ? "dibuka" : "ditutup") + " (" + r.periode + ")" : (r.pesan || "Gagal")); muatKsn(); }, function (x) { toast("Gagal: " + x); }); }); }; });
    }

    /* ---------- tab ---------- */
    abQ(".tab").forEach(function (b) { b.onclick = function () { pindahTab(b.dataset.t); }; });
    function pindahTab(t) {
      S.tab = t;
      abQ(".tab").forEach(function (b) { b.classList.toggle("active", b.dataset.t === t); });
      $("c-tgl").style.display = t === "tgl" ? "flex" : "none";
      $("c-bulan").style.display = t === "bulan" ? "flex" : "none";
      tampilBar(); muatTab();
    }
    function muatTab() {
      if (S.tab === "hari") muatHari("");
      else if (S.tab === "roster") muatRoster(false);
      else if (S.tab === "lembur") muatLembur();
      else if (S.tab === "izin") muatIzin();
      else if (S.tab === "perf") muatPerf(false);
      else if (S.tab === "tgl") { if ($("inpTgl").value) muatHari($("inpTgl").value); else $("content").innerHTML = '<div class="loading">Pilih tanggal lalu ketuk Lihat.</div>'; }
      else { if ($("inpBulan").value) muatBulan(); else $("content").innerHTML = '<div class="loading">Pilih bulan lalu ketuk Lihat.</div>'; }
    }
    $("btnTgl").onclick = function () { if (!$("inpTgl").value) { toast("Pilih tanggal dulu"); return; } muatHari($("inpTgl").value); };
    $("btnBulan").onclick = function () { if (!$("inpBulan").value) { toast("Pilih bulan dulu"); return; } muatBulan(); };
    function loading() { $("content").innerHTML = window.WHL_RASA && window.WHL_RASA.kerangka ? window.WHL_RASA.kerangka("daftar") : '<div class="loading">Memuat&hellip;</div>'; }

    /* ---------- Hari ini / per tanggal ---------- */
    function muatHari(tgl) {
      loading();
      var tab = S.tab; /* absen-satu-6nov: Hari Ini & Tanggal cuma dari Absen Scan (scan ID card), APK selfie tidak dibaca lagi */
      if (!S.token) { masuk(); return; }
      if (!tgl && HARI_AWAL) { var aw = HARI_AWAL; HARI_AWAL = null; gambarHari(aw); return; }
      rpc("rstScanTanggal", [S.token, tgl || ""], function (d) { if (S.tab !== tab) return; gambarHari(cekBalas(d) ? d : null); }, function (m) { if (S.tab !== tab) return; gambarHari({ ok: false, pesan: m }); });
    }
    function kotak(n, l, c) { return '<div><b class="' + c + '">' + n + '</b><span>' + l + '</span></div>'; }
    function gambarHari(sc) {
      var h = "";
      if (!S.token) {
        h += '<div class="info warn">Semua absen sekarang lewat <b>scan ID card di tablet briefing</b> (APK selfie & kios kartu sudah dihentikan). Data absen cuma tampil untuk operator. <button class="btn utama" id="ab-ajakMasuk" type="button" style="margin-top:8px;width:100%">Masuk operator</button></div>';
      } else if (sc && !sc.ok) {
        h += '<div class="info warn">Data scan gagal dibaca: ' + esc(sc.pesan || "") + '</div><button class="btn" type="button" data-ab="ulang">Coba lagi</button>';
      } else if (sc) {
        var a = sc.angka || {};
        h += '<div class="kartu"><h2>Scan ID card <small>' + esc(tglTeks(sc.tgl)) + '</small></h2>';
        h += '<div class="angka">' + kotak(a.hadir || 0, "Hadir", "g") + kotak(a.telat || 0, "Telat", "a") + kotak(a.pulang || 0, "Pulang", "b") + kotak(a.belum || 0, "Belum", "r") + '</div>';
        if (!sc.roster) h += '<div class="info warn"><b>Roster tanggal ini tidak terbaca</b>: semua dianggap tanpa jadwal' + (sc.rosterError ? '. ' + esc(sc.rosterError) : '') + '.</div>';
        if (!sc.hadir.length) h += '<div class="loading">Belum ada yang scan.</div>';
        var adaAuto = false; h += '<div class="abDua">';
        sc.hadir.forEach(function (o, i) {
          var st = o.status === "Tepat" || o.status === "Telat" ? o.status : "Lain";
          if (!o.pulang && o.pulangAuto) adaAuto = true; /* fixbugi-6nov #9: tampil sama dgn Pusat "17:30*" */
          h += '<div class="abOrang" data-rv="' + esc(o.id) + '" data-i="' + i + '" style="cursor:pointer"><div class="nm"><b>' + esc(o.nama) + '</b><span>' + esc(o.jabatan) + (o.besok ? " · shift tgl " + esc(String(o.tgl).slice(8)) + " (sudah mulai)" : "") + (LBR && o.lembur ? " · lembur " + esc(o.lembur.toLowerCase()) : "") + '</span></div>' +
            '<div class="abJam">' + esc(o.masuk || "-") + ' → ' + esc(o.pulang || o.pulangAuto || "…") + '<br><span class="badge ' + st + '">' + esc(o.status || "-") + '</span></div></div>';
        });
        h += '</div>'; if (adaAuto) h += '<p class="muted" style="font-size:12.5px;margin-top:6px">* tidak scan pulang: dianggap pulang jam selesai shift (otomatis)' + (LBR ? ', tanpa lembur' : '') + '.</p>';
        h += '<div class="maksi" style="margin-top:8px"><button class="btn" id="ab-rvTambah" type="button">+ Absen manual (pakai jam)</button></div><p class="muted" style="font-size:12.5px;margin-top:6px">Ketuk nama untuk revisi jam. Ketuk nama di Belum scan untuk absen manual.</p>';
        h += '</div>';
        if (sc.belum && sc.belum.length) {
          h += '<div class="kartu"><h2>Belum scan <small>' + sc.belum.length + ' orang terjadwal' + (a.libur ? " · " + a.libur + " OFF" : "") + '</small></h2><div class="chips">';
          sc.belum.forEach(function (o) { h += '<button type="button" class="chip' + (o.ajuan ? ' abAjuan' : '') + '" data-rvb="' + esc(o.id) + '">' + esc(o.nama) + (o.ajuan ? ' \u00b7 ' + esc(o.ajuan) : '') + '</button>'; });
          h += '</div></div>';
        } else if (a.libur) h += '<div class="info">' + a.libur + ' orang OFF / tanpa jadwal di roster.</div>';
        if (sc.tidakMasuk && sc.tidakMasuk.length) h += '<div class="kartu"><h2>Tidak masuk (roster) <small>cuti / sakit / izin / dinas, bukan alpa</small></h2><div class="chips">' + sc.tidakMasuk.map(function (o) { return '<span class="chip">' + esc(o.nama) + ' \u00b7 ' + esc(o.kode) + '</span>'; }).join('') + '</div></div>';
        if (a.libur > 5) h += '<div class="info warn">Banyak yang tercatat <b>OFF</b>? Sel roster <b>kosong = OFF</b>. Isi PAGI di tab Roster untuk hari masuk.</div>';
      }
      $("content").innerHTML = h;
      if ($("ajakMasuk")) $("ajakMasuk").onclick = function () { bukaLogin(""); };
      if (sc && sc.ok) {
        var cari = function (id, daftar) { return (daftar || []).filter(function (x) { return x.id === id; })[0]; };
        $("content").onclick = function (e) {
          if (S.tab !== "hari" && S.tab !== "tgl") return;
          var a = e.target.closest("[data-rv]"), b = e.target.closest("[data-rvb]");
          if (a) { var o = sc.hadir[+a.dataset.i] || cari(a.dataset.rv, sc.hadir); if (o) bukaRevisi(o, o.tgl || sc.tgl); }
          else if (b) { var o2 = cari(b.dataset.rvb, sc.belum); if (o2) bukaRevisi({ id: o2.id, nama: o2.nama }, sc.tgl); }
        };
        if ($("rvTambah")) $("rvTambah").onclick = function () { bukaRevisi({}, sc.tgl); };
      }
    }

    /* ---------- Bulanan: scan ID card (fixbugi-6nov #2). absen-satu-6nov: lipatan APK selfie dibuang ---------- */
    function muatBulan() {
      loading();
      var bln = $("inpBulan").value, tab = S.tab;
      if (!S.token) { masuk(); return; }
      rpc("rstRekapBulan", [S.token, bln], function (d) { if (S.tab !== tab) return; gambarBulan(cekBalas(d) ? d : null); }, function (m) { if (S.tab !== tab) return; gambarBulan({ ok: false, pesan: m }); });
    }
    function gambarBulan(sc) {
      var h = "";
      if (!S.token) h += '<div class="info warn">Rekap bulanan <b>scan ID card</b> cuma tampil untuk operator. <button class="btn utama" id="ab-ajakMasuk" type="button" style="margin-top:8px;width:100%">Masuk operator</button></div>';
      else if (sc && !sc.ok) h += '<div class="info warn">Rekap scan gagal dibaca: ' + esc(sc.pesan || "") + '</div><button class="btn" type="button" data-ab="ulang">Coba lagi</button>';
      else if (sc) {
        h += '<div class="kartu"><h2>Scan ID card <small>' + esc(namaBulan(sc.bulan)) + (sc.sampai ? ' · s/d tgl ' + sc.sampai : '') + '</small></h2>';
        if (!sc.roster) h += '<div class="info warn">Roster bulan ini tidak terbaca' + (sc.rosterError ? ': ' + esc(sc.rosterError) : '') + '. Kolom Jadwal kosong.</div>';
        if (!sc.rows.length) h += '<div class="loading">Belum ada data bulan ini.</div>';
        else {
          h += '<div class="abWrap"><table><tr><th>Nama</th><th>Hadir</th><th>Jadwal</th><th>Telat</th><th>Tanpa pulang</th>' + (LBR ? '<th>Lembur</th>' : '') + '</tr>';
          sc.rows.forEach(function (r) {
            h += '<tr><td>' + esc(r.nama) + '<div class="sub">' + esc(r.jabatan) + (r.tidakMasuk ? ' · cuti/sakit/izin/dinas ' + r.tidakMasuk + ' hr' : '') + '</div></td><td><b>' + r.hadir + '</b></td><td>' + (r.jadwal === null ? '-' : r.jadwal) + '</td><td class="a">' + r.telat + '</td><td>' + r.tanpaPulang + '</td>' + (!LBR ? '</tr>' : '<td>' + (r.lemburJam ? r.lemburJam + ' jam' : '-') + (r.lemburJamAsli > r.lemburJam ? '<div class="sub">✂ asli ' + r.lemburJamAsli + ' jam, maks ' + (r.lemburMaksJam || 5) + ' j/hari</div>' : '') /* lembur-5jam-semua-3des */ + (r.lemburMenunggu ? '<div class="sub">' + r.lemburMenunggu + ' menunggu</div>' : '') + '</td></tr>');
          });
          h += '</table></div>';
        }
        if (sc.rows.length) h += '<div class="alat" style="margin-top:10px"><button class="btn utama" id="ab-rkbEkspor" type="button">&#128196; Export rekap (Excel / PDF / JPG)</button></div>'; /* absen-rekap-ekspor-2des */
        h += '<p class="muted" style="font-size:12.5px;margin-top:6px">Hadir = hari kerja dengan scan masuk. Jadwal = hari terjadwal di roster (s/d hari ini). Tanpa pulang = masuk tanpa scan pulang.' + (LBR ? ' Lembur = yang sudah disetujui, dihitung mulai 1 Des 2026, maks 5 jam/hari.' : '') + '</p></div>'; /* lembur-sisa-4des */
      }
      $("content").innerHTML = h;
      if ($("ajakMasuk")) $("ajakMasuk").onclick = function () { bukaLogin(""); };
      if ($("rkbEkspor")) $("rkbEkspor").onclick = function () { rkbBuka(sc); }; /* absen-rekap-ekspor-2des */
    }
    /* ---------- Export Rekap Bulanan (absen-rekap-ekspor-2des, Hesti 2 Des 2026; Reza: "1 semua" = export absen roster DAN rekap hadir/telat bulanan).
       PDF + Excel + JPG dibuat DI BROWSER dari jawaban rstRekapBulan (tanpa layanan luar, tanpa tulis sheet). Format POLOS: hitam-putih, tabel garis hitam.
       Divisi sama dengan export roster (expDivisi, paket kimper-jpg-absen-divisi-2des): Semua / dipisah per divisi / satu divisi.
       Kolom yang tidak dikirim server lama tampil "-" (tidak dikarang). ---------- */
    var RKB = { sc: null, hasil: [] };
    var RKB_KOLOM = [
      ["no", "No", 40, "c"], ["nama", "Nama", 240, "l"], ["id", "ID", 110, "l"], ["jabatan", "Jabatan", 220, "l"], ["divisi", "Divisi", 180, "l"],
      ["jadwal", "Hari\nkerja", 70, "c"], ["hadir", "Hadir", 70, "c"], ["telat", "Telat\n(kali)", 64, "c"], ["telatMnt", "Telat\n(menit)", 74, "c"],
      ["pulangCepat", "Pulang\ncepat", 74, "c"], ["tanpaPulang", "Lupa absen\npulang", 80, "c"], ["izin", "Izin", 56, "c"], ["sakit", "Sakit", 56, "c"],
      ["cuti", "Cuti", 56, "c"], ["dinas", "Dinas", 60, "c"], ["alpa", "Alpa", 56, "c"], ["lemburJam", "Lembur\n(jam)", 78, "c"], ["pct", "%\nhadir", 70, "c"]];
    var RKB_JUMLAH = ["jadwal", "hadir", "telat", "telatMnt", "pulangCepat", "tanpaPulang", "izin", "sakit", "cuti", "dinas", "alpa", "lemburJam"];
    function rkbDiv(r) { return typeof expDivisi === "function" ? expDivisi(r) : "SEMUA"; }
    function rkbUrutDiv() { return typeof EXP_DIV_URUT !== "undefined" ? EXP_DIV_URUT : ["SEMUA"]; }
    function rkbAngka(v) { return v === null || v === undefined || v === "" || isNaN(+v) ? null : +v; }
    function rkbPct(hadir, jadwal) { return jadwal > 0 ? Math.round(hadir / jadwal * 1000) / 10 : null; }
    function rkbOrang(sc) { /* baris orang + divisi, urut divisi lalu nama */
      var U = rkbUrutDiv();
      return (sc.rows || []).map(function (r) {
        var o = { nama: r.nama, id: r.id || "", jabatan: r.jabatan || "", divisi: rkbDiv(r) };
        RKB_JUMLAH.forEach(function (k) { o[k] = rkbAngka(r[k]); });
        if (o.jadwal === null && r.jadwal === null) o.jadwal = null;
        o.pct = rkbPct(o.hadir || 0, o.jadwal || 0); return o;
      }).sort(function (a, b) { return (U.indexOf(a.divisi) - U.indexOf(b.divisi)) || (a.nama < b.nama ? -1 : 1); });
    }
    function rkbJumlah(L, label, jenis) {
      var t = { jenis: jenis, nama: label }, jd = 0, hd = 0;
      RKB_JUMLAH.forEach(function (k) { var ada = L.some(function (o) { return o[k] !== null; }); t[k] = ada ? Math.round(L.reduce(function (s, o) { return s + (o[k] || 0); }, 0) * 10) / 10 : null; });
      L.forEach(function (o) { if (o.jadwal !== null) { jd += o.jadwal; hd += o.hadir || 0; } });
      t.pct = rkbPct(hd, jd); t.orang = L.length; return t;
    }
    /* baris tabel: orang bernomor + Subtotal per divisi + TOTAL */
    function rkbBaris(L, pakaiSub) {
      var B = [], no = 0, grup = {};
      L.forEach(function (o) { (grup[o.divisi] = grup[o.divisi] || []).push(o); });
      Object.keys(grup).sort(function (a, b) { return rkbUrutDiv().indexOf(a) - rkbUrutDiv().indexOf(b); }).forEach(function (d) {
        grup[d].forEach(function (o) { no++; var x = {}; for (var k in o) x[k] = o[k]; x.no = no; x.jenis = "orang"; B.push(x); });
        if (pakaiSub) B.push(rkbJumlah(grup[d], "Subtotal " + d + " (" + grup[d].length + " orang)", "sub"));
      });
      B.push(rkbJumlah(L, "TOTAL (" + L.length + " orang)", "total"));
      return B;
    }
    function rkbTeks(b, k) {
      var v = b[k];
      if (k === "pct") return v === null || v === undefined ? "-" : String(v).replace(".", ",") + "%";
      if (k === "lemburJam") return v === null || v === undefined ? "-" : String(v).replace(".", ",");
      if (v === null || v === undefined || v === "") return k === "id" || k === "jabatan" || k === "divisi" ? "" : "-";
      return String(v);
    }
    function rkbTglCetak() { var d = new Date(); return d.getDate() + " " + BLN[d.getMonth()] + " " + d.getFullYear() + " " + ("0" + d.getHours()).slice(-2) + "." + ("0" + d.getMinutes()).slice(-2); }
    function rkbTgl(t, p) { return (+t.slice(8)) + " " + (p ? BLN[+t.slice(5, 7) - 1].slice(0, 3) : BLN[+t.slice(5, 7) - 1]) + " " + t.slice(0, 4); } /* hrd-export-rentang-14des */
    function rkbJudul(sc) { return sc.dari ? "REKAP ABSENSI" : "REKAP ABSENSI BULANAN"; }
    function rkbPeriode(sc) { if (sc.dari) return rkbTgl(sc.dari) + (sc.dari === sc.sampaiTgl ? "" : " s/d " + rkbTgl(sc.sampaiTgl)); return namaBulan(sc.bulan) + (sc.sampai ? " (data s/d tanggal " + sc.sampai + ")" : ""); }
    /* daftar bagian sesuai pilihan divisi: [[judulDivisi, baris]] */
    function rkbBagian(sc, dv) {
      var L = rkbOrang(sc);
      if (dv === "*PISAH") {
        var D = []; rkbUrutDiv().forEach(function (d) { var x = L.filter(function (o) { return o.divisi === d; }); if (x.length) D.push([d, rkbBaris(x, false)]); });
        return D;
      }
      if (dv) return [[dv, rkbBaris(L.filter(function (o) { return o.divisi === dv; }), false)]];
      return [["", rkbBaris(L, true)]];
    }
    function rkbOpsiDivisi(sc) {
      var n = {}; rkbOrang(sc).forEach(function (o) { n[o.divisi] = (n[o.divisi] || 0) + 1; });
      var L = rkbUrutDiv().filter(function (d) { return n[d]; });
      return '<option value="">Semua divisi (subtotal per divisi + total)</option>' + (L.length > 1 ? '<option value="*PISAH">Semua divisi, dipisah per divisi</option>' : "")
        + L.map(function (d) { return '<option value="' + esc(d) + '">' + esc(d) + ' (' + n[d] + ' orang)</option>'; }).join("");
    }
    /* ---- gambar 1 halaman A4 mendatar (1754 x 1240), POLOS ---- */
    var RKB_W = 1754, RKB_H = 1240, RKB_P = 50, RKB_RH = 31, RKB_HH = 54, RKB_Y0 = 200, RKB_KAKI = 120;
    function rkbPerHal() { return Math.floor((RKB_H - RKB_Y0 - RKB_HH - RKB_KAKI) / RKB_RH); }
    function rkbHalaman(sc, divisi, B, hal, nHal, logo, cetak) {
      var k = siapkanKanvas(RKB_W, RKB_H), c = k.c, W = RKB_W, P = RKB_P;
      c.fillStyle = "#000000"; c.textAlign = "left";
      var x = P; /* polos: tanpa logo (logo dasbor putih, tidak terbaca di kertas putih) */
      fnt(c, "800", 34); c.fillText(rkbJudul(sc), x, 64);
      fnt(c, "700", 22); c.fillText("PT. Whale Holder Logistic", x, 102);
      fnt(c, "500", 17); c.fillText(divisi ? "Divisi: " + divisi : "Semua divisi", x, 134);
      c.textAlign = "right"; fnt(c, "700", 19); c.fillText("Periode: " + rkbPeriode(sc), W - P, 64);
      fnt(c, "500", 16); c.fillText("Tanggal cetak: " + cetak, W - P, 98); c.fillText("Halaman " + hal + " dari " + nHal, W - P, 128); c.textAlign = "left";
      c.fillRect(P, 158, W - P * 2, 2.5);
      /* kepala tabel */
      var y = RKB_Y0, cx = P;
      c.lineWidth = 1.2; c.strokeStyle = "#000000";
      RKB_KOLOM.forEach(function (kl) {
        c.strokeRect(cx, y, kl[2], RKB_HH); fnt(c, "800", 14); c.textAlign = "center";
        var bs = kl[1].split("\n"); bs.forEach(function (t, i) { c.fillText(t, cx + kl[2] / 2, y + RKB_HH / 2 + (i - (bs.length - 1) / 2) * 17); });
        cx += kl[2];
      });
      y += RKB_HH;
      B.forEach(function (b) {
        var tebal = b.jenis !== "orang"; cx = P;
        if (b.jenis === "total") { c.lineWidth = 2.4; c.beginPath(); c.moveTo(P, y + 1); c.lineTo(W - P, y + 1); c.stroke(); }
        RKB_KOLOM.forEach(function (kl, i) {
          c.lineWidth = 1; c.strokeRect(cx, y, kl[2], RKB_RH);
          if (tebal && i > 0 && i < 5) { cx += kl[2]; return; }
          var t = tebal && i === 0 ? "" : rkbTeks(b, kl[0]);
          fnt(c, tebal ? "800" : (kl[0] === "nama" ? "700" : "500"), 14.5);
          c.textAlign = kl[3] === "c" ? "center" : "left";
          c.fillText(potong(c, t, kl[2] - 12), kl[3] === "c" ? cx + kl[2] / 2 : cx + 7, y + RKB_RH / 2 + 1);
          cx += kl[2];
        });
        if (tebal) { /* label subtotal/total menutupi kolom Nama s/d Divisi */
          var w = RKB_KOLOM[1][2] + RKB_KOLOM[2][2] + RKB_KOLOM[3][2] + RKB_KOLOM[4][2], x1 = P + RKB_KOLOM[0][2];
          c.fillStyle = "#ffffff"; c.fillRect(x1 + 1, y + 1, w - 2, RKB_RH - 2); c.fillStyle = "#000000"; c.strokeRect(x1, y, w, RKB_RH);
          fnt(c, "800", 14.5); c.textAlign = "left"; c.fillText(potong(c, b.nama, w - 14), x1 + 7, y + RKB_RH / 2 + 1);
        }
        y += RKB_RH;
      });
      c.textAlign = "left"; fnt(c, "500", 13.5); c.fillStyle = "#000000";
      var ky = RKB_H - RKB_KAKI + 24;
      c.fillText("Hari kerja = hari terjadwal di roster s/d tanggal data (bukan OFF / CUTI / IZIN / SAKIT / DINAS; full time = -). Hadir = hari dengan scan Masuk. Telat = scan Masuk berstatus Telat; menit = jam scan - jam masuk roster.", P, ky);
      c.fillText("Pulang cepat = scan Pulang terakhir sebelum jam pulang roster. Lupa absen pulang = Masuk tanpa scan Pulang (hari lampau). Izin / Sakit / Cuti / Dinas = kode di roster. Alpa = hari kerja terjadwal yang sudah lewat tanpa scan Masuk.", P, ky + 22);
      c.fillText((LBR ? "Lembur = jam DISETUJUI mulai 1 Des 2026, maks 5 jam/hari. " : "") + "% hadir = Hadir / Hari kerja. Sumber: tab Absen Scan + Roster" + (LBR ? " + Lembur" : "") + " (Absensi Tambang). Dibuat otomatis dari dashboard Absensi WHL.", P, ky + 44);
      return k.cv;
    }
    function rkbHalamanSemua(sc, dv, logo) { /* -> [{cv, divisi}] */
      var out = [], cetak = rkbTglCetak(), per = rkbPerHal();
      rkbBagian(sc, dv).forEach(function (bg) {
        var B = bg[1], n = Math.max(1, Math.ceil(B.length / per));
        for (var i = 0; i < n; i++) out.push({ divisi: bg[0], B: B.slice(i * per, (i + 1) * per), i: i, n: n });
      });
      return out.map(function (h, j) { return { divisi: h.divisi, cv: rkbHalaman(sc, h.divisi, h.B, j + 1, out.length, logo, cetak) }; });
    }
    /* ---- Excel (.xlsx) dibuat sendiri: zip "stored" + CRC32, teks inlineStr ---- */
    var RKB_CRC = null;
    function rkbCrc(u8) { if (!RKB_CRC) { RKB_CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; RKB_CRC[n] = c >>> 0; } } var x = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) x = RKB_CRC[(x ^ u8[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
    function rkbZip(files) {
      var enc = new TextEncoder(), bag = [], pusat = [], off = 0;
      var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
      files.forEach(function (f) {
        var nm = enc.encode(f[0]), d = typeof f[1] === "string" ? enc.encode(f[1]) : f[1], crc = rkbCrc(d);
        var h = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(d.length), u32(d.length), u16(nm.length), u16(0));
        bag.push(new Uint8Array(h), nm, d);
        pusat.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(d.length), u32(d.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
        off += h.length + nm.length + d.length;
      });
      var pj = pusat.reduce(function (s, a) { return s + a.length; }, 0);
      var akhir = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(pj), u32(off), u16(0)));
      return new Blob(bag.concat(pusat, [akhir]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    }
    function rkbXml(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""); }
    function rkbKol(i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
    function rkbSheetXml(sc, divisi, B, cetak) {
      var baris = [], r = 0, NK = RKB_KOLOM.length;
      var sel = function (ci, v, st, angka) { var ref = rkbKol(ci) + r; if (v === null || v === undefined || v === "") return '<c r="' + ref + '" s="' + st + '"/>'; return angka ? '<c r="' + ref + '" s="' + st + '"><v>' + v + '</v></c>' : '<c r="' + ref + '" s="' + st + '" t="inlineStr"><is><t xml:space="preserve">' + rkbXml(v) + '</t></is></c>'; };
      var tambah = function (isi, tinggi) { r++; baris.push('<row r="' + r + '"' + (tinggi ? ' ht="' + tinggi + '" customHeight="1"' : "") + '>' + isi(r) + '</row>'); };
      tambah(function () { return sel(0, rkbJudul(sc), 4); }, 24);
      tambah(function () { return sel(0, "PT. Whale Holder Logistic", 5); });
      tambah(function () { return sel(0, "Periode: " + rkbPeriode(sc) + (divisi ? "   ·   Divisi: " + divisi : "   ·   Semua divisi"), 0); });
      tambah(function () { return sel(0, "Tanggal cetak: " + cetak, 0); });
      tambah(function () { return ""; });
      tambah(function () { return RKB_KOLOM.map(function (k, i) { return sel(i, k[1].replace("\n", " "), 1); }).join(""); }, 32);
      var awalData = r + 1;
      B.forEach(function (b) {
        var tebal = b.jenis !== "orang";
        tambah(function () {
          return RKB_KOLOM.map(function (k, i) {
            if (tebal && i === 0) return sel(0, "", 3);
            if (tebal && i === 1) return sel(1, b.nama, 3);
            if (tebal && i > 1 && i < 5) return sel(i, "", 3);
            var v = k[0] === "no" ? b.no : b[k[0]], angka = i === 0 || i >= 5;
            return sel(i, v, tebal ? (angka ? 6 : 3) : (angka ? 7 : 2), angka);
          }).join("");
        });
      });
      var cols = RKB_KOLOM.map(function (k, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + Math.max(6, Math.round(k[2] / 7.2)) + '" customWidth="1"/>'; }).join("");
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="' + RKB_NS + 'spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="' + (awalData - 1) + '" topLeftCell="A' + awalData + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
        + '<cols>' + cols + '</cols><sheetData>' + baris.join("") + '</sheetData><mergeCells count="1"><mergeCell ref="A1:' + rkbKol(NK - 1) + '1"/></mergeCells>'
        + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>';
    }
    var RKB_NS = "http:" + "/" + "/schemas.openxmlformats.org/";
    function rkbNamaSheet(t, sudah) { var s = String(t).replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31) || "Sheet"; var b = s, i = 2; while (sudah[s.toUpperCase()]) s = b.slice(0, 28) + " " + (i++); sudah[s.toUpperCase()] = 1; return s; }
    function rkbExcel(sc, dv) {
      var cetak = rkbTglCetak(), L = rkbOrang(sc), S = [], sudah = {};
      if (dv && dv !== "*PISAH") S.push([rkbNamaSheet("REKAP " + dv, sudah), rkbSheetXml(sc, dv, rkbBaris(L.filter(function (o) { return o.divisi === dv; }), false), cetak)]);
      else {
        S.push([rkbNamaSheet("REKAP", sudah), rkbSheetXml(sc, "", rkbBaris(L, true), cetak)]);
        if (dv === "*PISAH") rkbBagian(sc, dv).forEach(function (bg) { S.push([rkbNamaSheet(bg[0], sudah), rkbSheetXml(sc, bg[0], bg[1], cetak)]); });
      }
      var tipe = "application/vnd.openxmlformats-officedocument.", R2 = RKB_NS + "officeDocument/2006/relationships", PK = "http:" + "/" + "/schemas.openxmlformats.org/package/2006/";
      var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="' + PK + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        + '<Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + tipe + 'spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + tipe + 'spreadsheetml.styles+xml"/>'
        + S.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + tipe + 'spreadsheetml.worksheet+xml"/>'; }).join("") + '</Types>';
      var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + PK + 'relationships"><Relationship Id="rId1" Type="' + R2 + '/officeDocument" Target="xl/workbook.xml"/></Relationships>';
      var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="' + RKB_NS + 'spreadsheetml/2006/main" xmlns:r="' + R2 + '"><sheets>'
        + S.map(function (s, i) { return '<sheet name="' + rkbXml(s[0]) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + '</sheets>'
        + '<definedNames>' + S.map(function (s, i) { return '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">\'' + rkbXml(s[0]).replace(/'/g, "''") + '\'!$6:$6</definedName>'; }).join("") + '</definedNames></workbook>';
      var wbr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + PK + 'relationships">'
        + S.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R2 + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("")
        + '<Relationship Id="rId' + (S.length + 1) + '" Type="' + R2 + '/styles" Target="styles.xml"/></Relationships>';
      var tepi = '<border><left style="thin"><color rgb="FF000000"/></left><right style="thin"><color rgb="FF000000"/></right><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border>';
      /* gaya: 0 biasa, 1 kepala tabel tebal+garis+tengah, 2 teks bergaris, 3 tebal bergaris (subtotal), 4 judul 16, 5 tebal 12, 6 angka tebal bergaris tengah, 7 angka bergaris tengah */
      var gaya = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="' + RKB_NS + 'spreadsheetml/2006/main">'
        + '<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font></fonts>'
        + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
        + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + tepi + '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8">'
        + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
        + '<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
        + '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>'
        + '<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>'
        + '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
        + '<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
        + '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
        + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
      var F = [["[Content_Types].xml", ct], ["_rels/.rels", rels], ["xl/workbook.xml", wb], ["xl/_rels/workbook.xml.rels", wbr], ["xl/styles.xml", gaya]];
      S.forEach(function (s, i) { F.push(["xl/worksheets/sheet" + (i + 1) + ".xml", s[1]]); });
      return rkbZip(F);
    }
    /* ---- PDF dari halaman JPG (A4 mendatar), dirakit sendiri ---- */
    function rkbPdf(halaman) {
      var enc = new TextEncoder(), bag = [], posisi = [], pj = 0;
      var tulis = function (x) { var u = typeof x === "string" ? enc.encode(x) : x; bag.push(u); pj += u.length; };
      var obj = function (n) { posisi[n] = pj; tulis(n + " 0 obj\n"); };
      var N = halaman.length, kids = [];
      tulis("%PDF-1.4\n");
      obj(1); tulis("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
      for (var i = 0; i < N; i++) kids.push((3 + i * 3) + " 0 R");
      obj(2); tulis("<< /Type /Pages /Count " + N + " /Kids [" + kids.join(" ") + "] >>\nendobj\n");
      halaman.forEach(function (h, i) {
        var b64 = h.cv.toDataURL("image/jpeg", 0.9).split(",")[1], s = atob(b64), img = new Uint8Array(s.length); for (var j = 0; j < s.length; j++) img[j] = s.charCodeAt(j);
        var np = 3 + i * 3, ni = np + 1, nc = np + 2, isi = "q 842 0 0 595 0 0 cm /Im" + i + " Do Q";
        obj(np); tulis("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im" + i + " " + ni + " 0 R >> >> /Contents " + nc + " 0 R >>\nendobj\n");
        obj(ni); tulis("<< /Type /XObject /Subtype /Image /Width " + h.cv.width + " /Height " + h.cv.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + img.length + " >>\nstream\n"); tulis(img); tulis("\nendstream\nendobj\n");
        obj(nc); tulis("<< /Length " + isi.length + " >>\nstream\n" + isi + "\nendstream\nendobj\n");
      });
      var nObj = 3 + N * 3, xref = pj, t = "xref\n0 " + nObj + "\n0000000000 65535 f \n";
      for (var n = 1; n < nObj; n++) t += ("000000000" + posisi[n]).slice(-10) + " 00000 n \n";
      tulis(t + "trailer\n<< /Size " + nObj + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
      return new Blob(bag, { type: "application/pdf" });
    }
    /* ---- jendela export ---- */
    function rkbBuka(sc) {
      if (!sc || !sc.rows || !sc.rows.length) { toast("Rekap belum ada datanya"); return; }
      RKB.sc = sc; rkbLepas();
      bukaModal('<h3>Export rekap absensi</h3>' +
        '<div class="info">Rekap ' + esc(rkbPeriode(sc)) + ' · ' + sc.rows.length + ' orang. Format polos (hitam-putih) untuk HRD / gaji.' + (sc.rows[0] && sc.rows[0].cuti === undefined ? ' <b>Server lama: kolom ID, telat menit, pulang cepat, izin/sakit/cuti, alpa tampil "-".</b>' : '') + '</div>' +
        '<div class="expPilih"><label><input type="radio" name="rkbFmt" value="xlsx" checked> <b>Excel</b><span>Sheet REKAP' + ' (subtotal per divisi + total), dipisah = + 1 sheet per divisi</span></label>' +
        '<label><input type="radio" name="rkbFmt" value="pdf"> <b>PDF</b><span>A4 mendatar, siap cetak</span></label>' +
        '<label><input type="radio" name="rkbFmt" value="jpg"> <b>JPG</b><span>Gambar per halaman, untuk WA</span></label></div>' +
        '<div class="fld"><label for="ab-rkbDiv">Divisi</label><select id="ab-rkbDiv">' + rkbOpsiDivisi(sc) + '</select></div>' +
        '<div class="mpesan" id="ab-rkbPesan"></div>' +
        '<div class="maksi"><button class="btn" id="ab-rkbTutup" type="button">Tutup</button><button class="btn utama" id="ab-rkbBuat" type="button">Buat file</button></div>' +
        '<div id="ab-rkbHasil"></div>');
      $("rkbTutup").onclick = function () { rkbLepas(); tutupModal(); };
      $("rkbBuat").onclick = function () {
        var b = this, fmt = akar.querySelector('input[name="rkbFmt"]:checked').value, dv = $("rkbDiv").value;
        b.disabled = true; b.textContent = "Membuat…"; $("rkbPesan").textContent = "";
        expLogo(function (logo) {
          setTimeout(function () {
            try { rkbJalankan(sc, fmt, dv, logo); } catch (e) { $("rkbPesan").textContent = "Gagal membuat file: " + ((e && e.message) || e); }
            b.disabled = false; b.textContent = "Buat ulang";
          }, 30);
        });
      };
    }
    function rkbLepas() { RKB.hasil.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); RKB.hasil = []; }
    function rkbNamaFile(sc, dv, ext) { return "Rekap-Absensi-WHL-" + (sc.dari ? rkbTgl(sc.dari, 1) + (sc.dari === sc.sampaiTgl ? "" : " sd " + rkbTgl(sc.sampaiTgl, 1)) : namaBulan(sc.bulan)).replace(/ /g, "-") + (dv === "*PISAH" ? "-per-divisi" : dv ? "-" + dv.replace(/\s+/g, "-") : "") + "." + ext; }
    function rkbTautan(blob, nama, label) {
      var u = URL.createObjectURL(blob); RKB.hasil.push(u);
      return '<a class="btn utama" href="' + u + '" download="' + esc(nama) + '" style="text-decoration:none;display:inline-block;margin:4px 0">&#11015; ' + esc(label) + '</a>';
    }
    function rkbJalankan(sc, fmt, dv, logo) {
      rkbLepas();
      var h = "", berkas = [];
      if (fmt === "xlsx") {
        var x = rkbExcel(sc, dv), nm = rkbNamaFile(sc, dv, "xlsx"); berkas.push(new File([x], nm, { type: x.type }));
        h = '<p class="muted" style="font-size:12.5px">' + esc(nm) + ' · ±' + Math.max(1, Math.round(x.size / 1024)) + ' KB</p>' + rkbTautan(x, nm, "Unduh Excel");
      } else {
        var H = rkbHalamanSemua(sc, dv, logo);
        if (fmt === "pdf") {
          var p = rkbPdf(H), np = rkbNamaFile(sc, dv, "pdf"); berkas.push(new File([p], np, { type: "application/pdf" }));
          h = '<p class="muted" style="font-size:12.5px">' + esc(np) + ' · ' + H.length + ' halaman · ±' + Math.round(p.size / 1024) + ' KB</p>' + rkbTautan(p, np, "Unduh PDF")
            + '<div class="expPrev"><img alt="Halaman 1" src="' + H[0].cv.toDataURL("image/jpeg", 0.85) + '"></div>';
        } else {
          h = '<p class="muted" style="font-size:12.5px">' + H.length + ' gambar. Kalau tombol unduh tidak jalan: <b>tekan lama gambar</b> → Simpan / Bagikan.</p>';
          H.forEach(function (g, i) {
            var d = g.cv.toDataURL("image/jpeg", 0.9), s = atob(d.split(",")[1]), a = new Uint8Array(s.length); for (var j = 0; j < s.length; j++) a[j] = s.charCodeAt(j);
            var sama = H.filter(function (z) { return z.divisi === g.divisi; }), ke = sama.indexOf(g) + 1, nm2 = rkbNamaFile(sc, g.divisi || dv, "jpg").replace(/\.jpg$/, sama.length > 1 ? "-hal" + ke + ".jpg" : ".jpg"), bl = new Blob([a], { type: "image/jpeg" });
            berkas.push(new File([bl], nm2, { type: "image/jpeg" }));
            h += '<div style="margin-top:10px"><b>' + esc((g.divisi || "Semua divisi") + " · halaman " + (i + 1)) + '</b><div class="expPrev"><img alt="Rekap halaman ' + (i + 1) + '" src="' + d + '"></div>' + rkbTautan(bl, nm2, "Unduh JPG " + (i + 1)) + '</div>';
          });
        }
      }
      h += '<div class="maksi" style="margin-top:8px"><button class="btn" id="ab-rkbBagi" type="button" style="display:none">&#128228; Bagikan</button></div>';
      $("rkbHasil").innerHTML = h;
      try { if (navigator.canShare && navigator.canShare({ files: berkas })) { $("rkbBagi").style.display = ""; $("rkbBagi").onclick = function () { navigator.share({ files: berkas, title: "Rekap absensi WHL" }).catch(function () {}); }; } } catch (e) {}
    }

    /* ---------- Roster ---------- */
    function kelasKode(v) {
      var u = String(v || "").toUpperCase();
      if (!u) return "kKOSONG";
      if (u === "PAGI" || u === "1") return "kPAGI";
      if (u === "PIKET" || u === "PM") return "kMALAM"; /* kode lama = MALAM */
      if (u === "MALAM") return "kMALAM";
      if (u === "S3" || u === "SHIFT3") return "kS3";
      if (u === "SIANG") return "kSIANG";
      if (u === "A" || u === "B" || u === "C") return "k" + u;
      if (u === "S1") return "kPAGI";
      if (u === "S2") return "kMALAM";
      if (u === "L" || u === "LIBUR" || u === "OFF") return "kL";
      if (u === "IZIN" || u === "CUTI" || u === "SAKIT" || u === "DINAS") return "k" + u;
      return "kLAIN";
    }
    function singkat(v) { var u = String(v || "").toUpperCase(); return (u === "PIKET" || u === "PM" || u === "S2") ? "MALAM" : (u === "1" || u === "S1") ? "PAGI" : u.slice(0, 6); } /* kata penuh (Reza 4 Nov) */
    function muatRoster(paksa) {
      if (!S.token) { masuk(); return; }
      if (S.R && !paksa) { gambarRoster(); return; }
      loading();
      rpc("rstBaca", [S.token], function (d) {
        if (!cekBalas(d)) { muatRoster(false); return; }
        if (!d.ok) { galat(d.pesan); return; }
        S.R = d; S.ubah = {}; tampilBar(); if (S.tab === "roster") gambarRoster();
      });
    }
    function gambarRosterPublik(d) {
      var h = '<div class="info warn">Roster di sini hanya untuk <b>dilihat</b>. Rekap absen dan ubah jadwal khusus operator absen.</div>';
      if (!d.rows || !d.rows.length) { $("content").innerHTML = h + '<div class="kartu abKosong"><b>Roster masih kosong</b></div>'; return; }
      h += '<div class="rwrap"><table class="rt"><thead><tr><th class="nmc">Nama</th>';
      d.days.forEach(function (x) { h += '<th>' + x + '</th>'; });
      h += '</tr></thead><tbody>';
      d.rows.forEach(function (r) {
        h += '<tr><td class="nmc"><div><b>' + esc(r.nama) + '</b><span>' + esc(r.jabatan) + '</span></div></td>';
        r.sel.forEach(function (v) { h += '<td class="sel ' + kelasKode(v) + '">' + esc(singkat(v)) + '</td>'; });
        h += '</tr>';
      });
      $("content").innerHTML = h + '</tbody></table></div>';
    }
    function nilaiSel(r, d) { var k = r.baris + "|" + d; return S.ubah[k] ? S.ubah[k].kode : r.sel[d - 1]; }
    function jamShift(R) {
      var T = R.shift || {}, f = function (g) { return Object.keys(T[g] || {}).map(function (k) { return (k === "SG" ? "Siang" : k.replace("S", "Shift ")) + " " + T[g][k][0].replace(":", ".") + "–" + T[g][k][1].replace(":", "."); }).join(" · "); };
      return '<b>Karyawan:</b> ' + f("BIASA") + '<br><b>Admin UJ</b> <span class="tagUJ">UJ</span>: ' + f("UJ") + '<br><b>Admin logistik</b> <span class="tagUJ">LOG</span>: ' + f("LOGISTIK") + ' saja';
    }
    function gridRoster(R, bisaUbah) {
      var ym = R.bulan.split("-"), th = +ym[0], bl = +ym[1], hariIni = S.R && S.R.hariIni.slice(0, 7) === R.bulan ? +S.R.hariIni.slice(8, 10) : 0;
      var h = '<div class="rwrap" id="ab-rwrap"><table class="rt"><thead><tr><th class="nmc">Nama</th>';
      for (var d = 1; d <= 31; d++) {
        var ada = d <= R.jmlHari, w = ada ? new Date(th, bl - 1, d).getDay() : -1;
        h += '<th class="' + (w === 0 ? "mg " : "") + (d === hariIni ? "kini" : "") + '">' + d + '<small>' + (ada ? HR2[w] : "-") + '</small></th>';
      }
      h += '</tr></thead><tbody>';
      var tampil = R.rows.filter(function (r) { return S.lihatNonaktif || (r.aktif && !r.keluar); }), sembunyi = R.rows.length - tampil.length;
      tampil.forEach(function (r) {
        var mati = !r.aktif || r.keluar, label = '<b>' + esc(r.nama) + (r.uj ? '<span class="tagUJ">UJ</span>' : r.grup === "LOGISTIK" ? '<span class="tagUJ">LOG</span>' : "") + '</b><span>' + esc(r.jabatan || "-") + (r.fullTime ? " · FULL TIME" : r.nrp ? "" : " · tanpa NRP") + (!r.aktif ? " · nonaktif" : r.keluar ? " · keluar" : "") + '</span>';
        h += '<tr' + (mati ? ' class="nonaktif"' : "") + '><td class="nmc">' + (bisaUbah ? '<button type="button" data-baris="' + r.baris + '">' + label + '</button>' : '<div>' + label + '</div>') + '</td>';
        for (var d2 = 1; d2 <= 31; d2++) {
          var ada2 = d2 <= R.jmlHari, v = bisaUbah ? nilaiSel(r, d2) : r.sel[d2 - 1], ub = bisaUbah && !!S.ubah[r.baris + "|" + d2];
          h += '<td class="sel ' + (ada2 ? (bisaUbah ? "bisa " : "") + kelasKode(v) : "mati") + (ub ? " ubah" : "") + (d2 === hariIni ? " kolKini" : "") + '"' + (ada2 && bisaUbah ? ' data-b="' + r.baris + '" data-d="' + d2 + '"' : "") + '>' + (ada2 ? esc(singkat(v)) : "") + '</td>';
        }
        h += '</tr>';
      });
      h += '</tbody></table></div>';
      if (sembunyi) h += '<p class="muted" style="font-size:12.5px;margin-top:8px">' + sembunyi + ' orang nonaktif / keluar disembunyikan.</p>';
      return { html: h, hariIni: hariIni };
    }
    function namaBulan(ym) { var p = String(ym).split("-"); return BLN[+p[1] - 1] + " " + p[0]; }
    function gambarRoster() {
      var R = S.R; if (!R) return;
      var h = "", tglKini = +R.hariIni.slice(8, 10);
      if (R.arsip && R.arsip.length) {
        h += '<div class="pilihArsip"><select id="ab-rArsipPilih" aria-label="Lihat bulan"><option value="">' + esc(namaBulan(R.bulan)) + ' (bisa diubah)</option>' +
          R.arsip.map(function (b) { return '<option value="' + esc(b) + '"' + (S.arsipLihat === b ? " selected" : "") + '>Arsip ' + esc(namaBulan(b)) + '</option>'; }).join("") + '</select></div>';
      }
      if (S.arsipLihat) { gambarArsip(h); return; }
      h += '<button type="button" class="rPro" data-web2="?mode=roster"><div><b>Atur roster 3 bulan</b><span>Buat 3 versi, pilih, seret-pilih. Dibuka di halaman web.</span></div><i>Buka ›</i></button>';
      h += '<div class="info">Roster bulan <b>' + esc(namaBulan(R.bulan)) + '</b>. Pilih kode, lalu ketuk sel tanggal. Ketuk nama untuk ubah data / nonaktifkan.</div>';
      if (R.bulan < R.bulanKini) h += '<div class="info warn"><b>Sudah ganti bulan!</b> Tab Roster masih berisi ' + esc(namaBulan(R.bulan)) + '. Arsipkan dulu, lalu isi jadwal ' + esc(namaBulan(R.bulanBaru)) + '.</div>';
      else if (R.bulan === R.bulanKini && R.bisaArsip) h += '<div class="info warn"><b>Akhir bulan:</b> arsipkan roster sekarang (sebelum ganti bulan), lalu isi jadwal ' + esc(namaBulan(R.bulanBaru)) + ' lewat tombol Arsip bulanan di bawah.</div>';
      if (R.kosong > 0) h += '<div class="info warn"><b>' + R.kosong + ' sel belum diisi</b> (' + R.orangKosong + ' orang aktif, ' + esc(namaBulan(R.bulan)) + ').' + (R.kosongLibur ? ' Sel kosong dihitung <b>OFF</b> oleh tablet absen.' : "") + '</div>';
      h += '<div class="palet" id="ab-palet">';
      R.kode.concat([""]).forEach(function (k) { h += '<button type="button" data-k="' + esc(k) + '" class="' + kelasKode(k) + (S.kode === k ? " on" : "") + '">' + (k ? esc(k) : "Kosong") + '</button>'; });
      h += '</div><div class="alat">' +
        '<button class="btn utama" id="ab-rJpg" type="button">&#128444;&#65039; Export JPG</button>' + /* roster-jpg-11nov */
        '<button class="btn" id="ab-rTambah" type="button">+ Karyawan</button>' +
        '<button class="btn" id="ab-rIsi" type="button">Isi kosong &rarr; PAGI</button>' +
        '<button class="btn" id="ab-rNonaktif" type="button">' + (S.lihatNonaktif ? "Sembunyikan nonaktif" : "Tampilkan nonaktif") + '</button>' +
        '<button class="btn ikon" id="ab-rMuat" type="button" title="Muat ulang">&#8635;</button></div>';
      var G = gridRoster(R, true);
      h += G.html;
      h += '<div class="info" style="margin-top:12px">' + (R.jamBaru ? ('PAGI = 06.00–18.00 · SIANG = 12.00–18.00 · MALAM = 18.00–06.00 · A / B / C = shift admin UJ 08.00–16.00 / 16.00–00.00 / 00.00–08.00 (tetap) · telat = lewat 1 jam dari jam masuk' + (LBR ? ' · lembur dihitung mulai 1 jam sesudah jam selesai, maks 5 jam/hari' : '')) : 'PAGI = 08.30–17.30 · SIANG = 10.00–17.30 · MALAM = 17.30–04.00 · A / B / C = shift admin UJ 08.00–16.00 / 16.00–00.00 / 00.00–08.00') + ' · CUTI / SAKIT / IZIN = tidak masuk (bukan alpa) · OFF / L = off. Kotak oranye = belum disimpan.<br>' + jamShift(R) + '</div>';
      h += '<div class="kartu" style="margin-top:12px"><h2>Arsip bulanan</h2><p class="muted" style="font-size:13px;margin-bottom:8px">Salin roster ' + esc(namaBulan(R.bulan)) + ' ke tab arsip "Roster ' + esc(R.bulan) + '", lalu kosongkan jadwal untuk ' + esc(namaBulan(R.bulanBaru)) + '. Nama, jabatan, NRP tetap. Arsip lama tidak pernah ditimpa.</p>' +
        (R.bisaArsip ? '<button class="btn" id="ab-rArsip" type="button" style="width:100%">Arsipkan &amp; mulai ' + esc(namaBulan(R.bulanBaru)) + '</button>' : '<div class="info" style="margin:0">' + esc(R.alasanArsip || "") + '</div>') + '</div>';
      var x = $("rwrap") ? $("rwrap").scrollLeft : 0;
      $("content").innerHTML = h;
      $("rwrap").scrollLeft = x || (G.hariIni > 4 ? (G.hariIni - 3) * 44 : 0);
      pasangRoster();
    }
    function pasangPilihArsip() {
      if (!$("rArsipPilih")) return;
      $("rArsipPilih").onchange = function () {
        if (jumlahUbah()) { this.value = ""; toast("Simpan / batalkan perubahan dulu"); return; }
        S.arsipLihat = this.value; S.arsipData = null; gambarRoster();
      };
    }
    function gambarArsip(kepala) {
      var A = S.arsipData;
      if (!A || A.bulan !== S.arsipLihat) {
        $("content").innerHTML = kepala + '<div class="loading">Memuat arsip&hellip;</div>'; pasangPilihArsip();
        rpc("rstBacaArsip", [S.token, S.arsipLihat], function (d) {
          if (!cekBalas(d)) return;
          if (!d.ok) { toast(d.pesan || "Gagal"); S.arsipLihat = ""; gambarRoster(); return; }
          S.arsipData = d; if (S.tab === "roster") gambarRoster();
        });
        return;
      }
      $("content").innerHTML = kepala + '<div class="info">Arsip <b>' + esc(namaBulan(A.bulan)) + '</b> (baca saja).</div>' +
        '<div class="alat"><button class="btn utama" id="ab-rJpgArsip" type="button">&#128444;&#65039; Export JPG</button></div>' + gridRoster(A, false).html; /* roster-jpg-11nov */
      $("rJpgArsip").onclick = function () { bukaExport(A); };
      pasangPilihArsip();
    }
    function bukaArsip() {
      var R = S.R;
      bukaModal('<h3>Arsip bulanan</h3><div class="info warn">Roster <b>' + esc(namaBulan(R.bulan)) + '</b> akan disalin ke tab baru <b>"Roster ' + esc(R.bulan) + '"</b>, lalu <b>semua jadwal di tab Roster dikosongkan</b> untuk ' + esc(namaBulan(R.bulanBaru)) + '.</div>' +
        '<p class="muted" style="font-size:13px;margin-bottom:8px">Daftar karyawan (nama, jabatan, NRP, nonaktif) tetap. Tablet absen tetap memakai arsip untuk tanggal di ' + esc(namaBulan(R.bulan)) + '.</p>' +
        '<div class="mpesan" id="ab-arPesan"></div><div class="maksi"><button class="btn" id="ab-arBatal" type="button">Batal</button><button class="btn bahaya" id="ab-arYa" type="button">Arsipkan</button></div>');
      $("arBatal").onclick = tutupModal;
      $("arYa").onclick = function () {
        var b = this;
        duaKali(b, "Ketuk lagi: arsip & kosongkan", function () {
          b.disabled = true; S.sibuk = true; b.textContent = "Mengarsipkan…";
          rpc("rstArsip", [S.token, R.bulan], function (h) {
            S.sibuk = false; b.disabled = false; b.textContent = "Arsipkan";
            if (h.ok === false && h.login !== false) { $("arPesan").textContent = h.pesan || "Gagal"; return; }
            if (terimaRoster(h)) tutupModal();
          }, function (m) { S.sibuk = false; b.disabled = false; b.textContent = "Arsipkan"; $("arPesan").textContent = "Gagal: " + m; });
        });
      };
    }
    /* ---------- Export roster JPG (roster-jpg-11nov) ----------
       Gambar dibuat di canvas (tanpa pustaka luar), latar putih, siap kirim WA.
       Dua pilihan: Sebulan (tabel nama x tanggal) atau Harian (dikelompokkan per shift).
       Unduh: tautan download + pratinjau tekan-lama + buka di tab baru (cadangan iframe Apps Script). */
    var EXP = { logo: null, url: "", nama: "" };
    function expLogo(cb) {
      if (EXP.logo) { cb(EXP.logo); return; }
      var i = new Image(); i.onload = function () { EXP.logo = i; cb(i); }; i.onerror = function () { cb(null); };
      i.src = "img/logo-whl.png";
    }
    var EXP_WARNA = {
      PAGI: ["#dbeafe", "#1e3a8a"], SIANG: ["#cffafe", "#155e75"], MALAM: ["#1e1b4b", "#e0e7ff"],
      A: ["#d1fae5", "#065f46"], B: ["#ffedd5", "#9a3412"], C: ["#312e81", "#e0e7ff"],
      CUTI: ["#fce7f3", "#9d174d"], SAKIT: ["#fee2e2", "#991b1b"], IZIN: ["#fef9c3", "#854d0e"], DINAS: ["#ccfbf1", "#115e59"],
      LIBUR: ["#eef2f6", "#64748b"], KOSONG: ["#ffffff", "#b6c2cc"], LAIN: ["#f1f5f9", "#0f172a"], FULL: ["#e0f2fe", "#075985"]
    };
    function expKunci(v) {
      var u = String(v || "").trim().toUpperCase();
      if (!u) return "KOSONG";
      if (u === "PAGI" || u === "1" || u === "S1") return "PAGI";
      if (u === "SIANG" || u === "SG") return "SIANG";
      if (u === "MALAM" || u === "PIKET" || u === "PM" || u === "S2") return "MALAM";
      if (u === "A" || u === "B" || u === "C") return u;
      if (u === "S3" || u === "SHIFT3") return "C";
      if (u === "CUTI" || u === "SAKIT" || u === "IZIN" || u === "DINAS") return u;
      if (u === "L" || u === "LIBUR" || u === "OFF") return "LIBUR";
      return "LAIN";
    }
    function expTeksSel(v) { var k = expKunci(v); return k === "KOSONG" ? "–" : k === "LIBUR" ? "OFF" : k === "LAIN" ? String(v).toUpperCase().slice(0, 5) : (String(v).toUpperCase() === "S3" ? "C" : k); }
    function expMasuk(k) { return k === "PAGI" || k === "SIANG" || k === "MALAM" || k === "A" || k === "B" || k === "C"; }
    function expJam(R) {
      var T = (R && R.shift) || (S.R && S.R.shift) || {}, b = T.BIASA || {}, u = T.UJ || {};
      var f = function (x, d) { return x ? x[0].replace(":", ".") + "–" + x[1].replace(":", ".") : d; };
      return { PAGI: f(b.S1, "08.30–17.30"), SIANG: f(b.SG, "10.00–17.30"), MALAM: f(b.S2, "17.30–04.00"), A: f(u.S1, "08.00–16.00"), B: f(u.S2, "16.00–00.00"), C: f(u.S3, "00.00–08.00") };
    }
    function expOrang(R) { return R.rows.filter(function (r) { return r.aktif && !r.keluar; }); }
    /* kimper-jpg-absen-divisi-2des (Hesti 2 Des 2026; Reza: "export absen juga tambahkan bisa export per divisi"): pilihan Divisi di Export roster JPG.
       Divisi ditebak dari JABATAN (+ tanda UJ / LOGISTIK), aturan sama dengan staf baru di generator roster (rsbDivisi_, aturan 1 Des):
       ADMIN UJ, LOGISTIK, TYREMAN, FUELMAN, MAINTENANCE SERVICE, MEKANIK, PENGAWAS, sisanya KANTOR. Tanpa baca sheet baru, tanpa tulis apa pun. */
    var EXP_DIV_URUT = ["MEKANIK", "MAINTENANCE SERVICE", "TYREMAN", "FUELMAN", "PENGAWAS", "ADMIN UJ", "LOGISTIK", "KANTOR"];
    function expDivisi(r) {
      var j = String(r.jabatan || "").toUpperCase();
      if (r.uj || r.grup === "UJ" || /HEAD OF ADMIN/.test(j) || (/BACKUP|CADANGAN/.test(j) && /ADMIN|\bUJ\b|UANG JALAN/.test(j))) return "ADMIN UJ";
      if (r.grup === "LOGISTIK" || /LOGISTI|GUDANG|WAREHOUSE|STORE/.test(j)) return "LOGISTIK";
      if (/TYRE|\bBAN\b/.test(j)) return "TYREMAN";
      if (/FUEL/.test(j)) return "FUELMAN";
      if (/MAINTENANCE/.test(j)) return "MAINTENANCE SERVICE";
      if (/MECHANIC|MEKANIK/.test(j)) return "MEKANIK";
      if (/SUPERVISOR|PENGAWAS/.test(j)) return "PENGAWAS";
      return "KANTOR";
    }
    function expDaftarDivisi(R) { /* [[divisi, jumlah orang aktif]] urut tetap */
      var n = {}; expOrang(R).forEach(function (r) { var d = expDivisi(r); n[d] = (n[d] || 0) + 1; });
      return EXP_DIV_URUT.filter(function (d) { return n[d]; }).map(function (d) { return [d, n[d]]; });
    }
    function expSalinDivisi(R, d) { var o = {}; for (var k in R) o[k] = R[k]; o.rows = R.rows.filter(function (r) { return expDivisi(r) === d; }); return o; }
    function expOpsiDivisi(R) {
      var L = expDaftarDivisi(R);
      return '<option value="">Semua divisi (1 gambar)</option>' + (L.length > 1 ? '<option value="*PISAH">Semua divisi, dipisah per divisi (' + L.length + ' gambar)</option>' : "")
        + L.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[0]) + ' (' + x[1] + ' orang)</option>'; }).join("");
    }
    function tampilBanyakExport(L) {
      lepasUrlExport(); EXP.nama = ""; EXP.data = ""; EXP.url = "";
      var h = '<p class="muted" style="font-size:12.5px;margin:6px 0 2px">' + L.length + ' gambar, 1 per divisi. Kalau tombol unduh tidak jalan: <b>tekan lama gambar</b> → Simpan / Bagikan.</p>';
      L.forEach(function (x, i) {
        var data = x[0].toDataURL("image/jpeg", 0.92); x.push(data);
        h += '<div style="margin-top:12px"><b>' + esc(x[2]) + '</b><div class="expPrev"><img alt="Roster JPG ' + esc(x[2]) + '" src="' + data + '"></div>'
          + '<div class="maksi"><a class="btn utama" href="' + data + '" download="' + esc(x[1]) + '" style="text-decoration:none">&#11015; Unduh ' + esc(x[2]) + '</a></div></div>';
      });
      h += '<div class="maksi" style="margin-top:12px"><button class="btn" id="ab-expBagiSemua" type="button" style="display:none">&#128228; Bagikan semua (' + L.length + ' gambar)</button></div>';
      $("expHasil").innerHTML = h;
      try {
        var F = L.map(function (x) { var s = atob(x[3].split(",")[1]), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new File([a], x[1], { type: "image/jpeg" }); });
        if (navigator.canShare && navigator.canShare({ files: F })) { $("expBagiSemua").style.display = ""; $("expBagiSemua").onclick = function () { navigator.share({ files: F, title: "Roster WHL per divisi" }).catch(function () {}); }; }
      } catch (e) {}
    }
    function expWaktuBuat() {
      var d = new Date(), j = ("0" + d.getHours()).slice(-2) + "." + ("0" + d.getMinutes()).slice(-2);
      return d.getDate() + " " + BLN[d.getMonth()].slice(0, 3) + " " + d.getFullYear() + " " + j;
    }
    var EXP_FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    function fnt(c, w, px) { c.font = w + " " + px + "px " + EXP_FONT; }
    function potong(c, t, maks) {
      t = String(t || ""); if (c.measureText(t).width <= maks) return t;
      while (t.length > 1 && c.measureText(t + "…").width > maks) t = t.slice(0, -1);
      return t + "…";
    }
    function kotakBulat(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function siapkanKanvas(W, H) {
      var sc = 2; while (sc > 1 && W * H * sc * sc > 14000000) sc -= 0.25;
      var cv = document.createElement("canvas"); cv.width = Math.round(W * sc); cv.height = Math.round(H * sc);
      var c = cv.getContext("2d"); c.scale(sc, sc); c.fillStyle = "#ffffff"; c.fillRect(0, 0, W, H); c.textBaseline = "middle";
      return { cv: cv, c: c };
    }
    /* kop: pita biru tua + logo + judul + periode (kanan) */
    function gambarKop(c, W, judul, sub, kanan, logo) {
      var H = 112, g = c.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, "#0b2233"); g.addColorStop(1, "#0f4c63");
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = "#22b8cf"; c.fillRect(0, H - 6, W, 6);
      var x = 28;
      if (logo) { c.drawImage(logo, x, 18, 72, 72); x += 90; }
      if (EXP.div) { judul = judul.replace(" MEKANIK & STAFF", "") + " · " + EXP.div; sub = sub.replace(" · Mekanik & Staff", "") + " · DIVISI " + EXP.div; } /* kimper-jpg-absen-divisi-2des */
      c.textAlign = "left"; c.fillStyle = "#ffffff"; fnt(c, "800", 30); c.fillText(judul, x, 42);
      c.fillStyle = "#a9dbe6"; fnt(c, "600", 16); c.fillText(sub, x, 76);
      fnt(c, "800", 22); var lw = c.measureText(kanan).width + 36;
      kotakBulat(c, W - 28 - lw, 32, lw, 44, 22); c.fillStyle = "#22b8cf"; c.fill();
      c.fillStyle = "#04252b"; c.textAlign = "center"; c.fillText(kanan, W - 28 - lw / 2, 55);
      c.textAlign = "left";
      return H;
    }
    function gambarKaki(c, W, y, teksKiri) {
      c.fillStyle = "#e2e8f0"; c.fillRect(28, y, W - 56, 1);
      fnt(c, "500", 13); c.fillStyle = "#64748b"; c.textAlign = "left"; c.fillText(teksKiri, 28, y + 22);
      c.textAlign = "right"; c.fillText("Absensi WHL · PT. Whale Holder Logistic", W - 28, y + 22); c.textAlign = "left";
    }
    function chip(c, x, y, kunci, label, ket) {
      var w0 = EXP_WARNA[kunci] || EXP_WARNA.LAIN; fnt(c, "800", 12.5);
      var lw = Math.max(40, c.measureText(label).width + 18);
      kotakBulat(c, x, y, lw, 26, 6); c.fillStyle = w0[0]; c.fill(); if (kunci === "KOSONG" || kunci === "LIBUR") { c.strokeStyle = "#cbd5e1"; c.lineWidth = 1; c.stroke(); }
      c.fillStyle = w0[1]; c.textAlign = "center"; c.fillText(label, x + lw / 2, y + 13.5); c.textAlign = "left";
      fnt(c, "600", 13); c.fillStyle = "#334155"; c.fillText(ket, x + lw + 7, y + 13.5);
      return lw + 7 + c.measureText(ket).width + 22;
    }
    function gambarLegenda(c, W, y, J) {
      var isi = [["PAGI", "PAGI", J.PAGI], ["SIANG", "SIANG", J.SIANG], ["MALAM", "MALAM", J.MALAM], ["A", "A", "UJ " + J.A], ["B", "B", "UJ " + J.B], ["C", "C", "UJ " + J.C],
        ["CUTI", "CUTI", "cuti"], ["SAKIT", "SAKIT", "sakit"], ["IZIN", "IZIN", "izin"], ["DINAS", "DINAS", "dinas"], ["LIBUR", "OFF", "off"], ["KOSONG", "–", "belum diisi"]];
      var x = 28, y0 = y;
      isi.forEach(function (it) {
        fnt(c, "800", 12.5); var w1 = Math.max(40, c.measureText(it[1]).width + 18); fnt(c, "600", 13); var tot = w1 + 7 + c.measureText(it[2]).width + 22;
        if (x + tot > W - 28) { x = 28; y += 34; }
        x += chip(c, x, y, it[0], it[1], it[2]);
      });
      return y + 34 - y0;
    }
    /* ---- Sebulan: tabel Nama x tanggal ---- */
    function buatJpgBulan(R, logo) {
      var orang = expOrang(R), n = R.jmlHari, ym = R.bulan.split("-"), th = +ym[0], bl = +ym[1];
      var hariIni = (S.R && S.R.hariIni && S.R.hariIni.slice(0, 7) === R.bulan) ? +S.R.hariIni.slice(8, 10) : 0;
      var CN = 36, CNM = 200, CNRP = 100, CJAB = 190, CD = 42, CM = 58, P = 28, HH = 46, RH = 34;
      var W = P * 2 + CN + CNM + CNRP + CJAB + CD * n + CM;
      var J = expJam(R), tmp = siapkanKanvas(W, 10).c;
      var legendaH = gambarLegenda(tmp, W, 0, J); /* ukur dulu tinggi legenda (1 / 2 baris) */
      var H = 112 + 22 + HH + RH * Math.max(orang.length, 1) + 22 + legendaH + 6 + 40;
      var k = siapkanKanvas(W, H), c = k.c;
      gambarKop(c, W, "ROSTER KERJA MEKANIK & STAFF", "PT. WHALE HOLDER LOGISTIC · Periode 1–" + n + " " + namaBulan(R.bulan) + " · " + orang.length + " karyawan aktif", namaBulan(R.bulan).toUpperCase(), logo);
      var y = 112 + 22, x0 = P;
      /* kepala tabel */
      c.fillStyle = "#0f2a3a"; c.fillRect(x0, y, W - P * 2, HH);
      c.fillStyle = "#ffffff"; fnt(c, "800", 13);
      var cx = x0; c.textAlign = "center"; c.fillText("NO", cx + CN / 2, y + HH / 2); cx += CN;
      c.textAlign = "left"; c.fillText("NAMA", cx + 10, y + HH / 2); cx += CNM; c.fillText("NRP", cx + 8, y + HH / 2); cx += CNRP; c.fillText("JABATAN", cx + 8, y + HH / 2); cx += CJAB;
      var xHari = cx;
      for (var d = 1; d <= n; d++) {
        var w = new Date(th, bl - 1, d).getDay(), xx = xHari + (d - 1) * CD;
        if (d === hariIni) { c.fillStyle = "#22b8cf"; c.fillRect(xx, y, CD, HH); }
        else if (w === 0) { c.fillStyle = "#7f1d1d"; c.fillRect(xx, y, CD, HH); }
        c.textAlign = "center"; c.fillStyle = d === hariIni ? "#04252b" : "#ffffff"; fnt(c, "800", 15); c.fillText(String(d), xx + CD / 2, y + 17);
        fnt(c, "600", 10.5); c.fillStyle = d === hariIni ? "#04252b" : (w === 0 ? "#fecaca" : "#9fc3d1"); c.fillText(HR2[w], xx + CD / 2, y + 34);
      }
      c.fillStyle = "#ffffff"; fnt(c, "800", 12); c.fillText("MASUK", xHari + n * CD + CM / 2, y + HH / 2);
      y += HH;
      /* baris orang */
      orang.forEach(function (r, i) {
        var yy = y + i * RH;
        c.fillStyle = i % 2 ? "#f6f9fb" : "#ffffff"; c.fillRect(x0, yy, W - P * 2, RH);
        var cx2 = x0; c.textAlign = "center"; fnt(c, "600", 13); c.fillStyle = "#64748b"; c.fillText(String(i + 1), cx2 + CN / 2, yy + RH / 2); cx2 += CN;
        c.textAlign = "left"; fnt(c, "800", 13.5); c.fillStyle = "#0f172a";
        var tag = r.uj ? "UJ" : r.grup === "LOGISTIK" ? "LOG" : r.fullTime ? "FULL TIME" : "";
        fnt(c, "800", 10); var tw = tag ? c.measureText(tag).width + 12 : 0;
        fnt(c, "800", 13.5); var nm = potong(c, r.nama, CNM - 18 - (tag ? tw + 6 : 0)); c.fillText(nm, cx2 + 10, yy + RH / 2);
        if (tag) { var nx = cx2 + 10 + c.measureText(nm).width + 6; kotakBulat(c, nx, yy + 9, tw, 16, 5); c.fillStyle = r.fullTime && !r.uj ? "#e0f2fe" : "#fef3c7"; c.fill(); fnt(c, "800", 10); c.fillStyle = r.fullTime && !r.uj ? "#075985" : "#92400e"; c.fillText(tag, nx + 6, yy + 17.5); }
        cx2 += CNM;
        fnt(c, "600", 12.5); c.fillStyle = r.nrp ? "#334155" : "#b91c1c"; c.fillText(potong(c, r.nrp || "tanpa NRP", CNRP - 12), cx2 + 8, yy + RH / 2); cx2 += CNRP;
        fnt(c, "600", 11.5); c.fillStyle = "#475569"; c.fillText(potong(c, r.jabatan || "-", CJAB - 12), cx2 + 8, yy + RH / 2);
        var masuk = 0;
        for (var d2 = 1; d2 <= n; d2++) {
          var v = r.sel[d2 - 1], kk = expKunci(v), wr = EXP_WARNA[kk] || EXP_WARNA.LAIN, xs = xHari + (d2 - 1) * CD;
          if (expMasuk(kk)) masuk++;
          c.fillStyle = wr[0]; c.fillRect(xs + 1.5, yy + 2.5, CD - 3, RH - 5);
          var ts = expTeksSel(v), px = 10.5; c.textAlign = "center"; fnt(c, "800", px);
          while (px > 8 && c.measureText(ts).width > CD - 7) { px -= 0.5; fnt(c, "800", px); } /* MALAM muat di kotak */
          c.fillStyle = wr[1]; c.fillText(ts, xs + CD / 2, yy + RH / 2 + 0.5);
        }
        c.textAlign = "center"; fnt(c, "800", 15); c.fillStyle = "#0f4c63"; c.fillText(r.fullTime && !masuk ? "FT" : String(masuk), xHari + n * CD + CM / 2, yy + RH / 2);
        c.textAlign = "left";
      });
      if (!orang.length) { fnt(c, "600", 14); c.fillStyle = "#64748b"; c.fillText("Belum ada karyawan aktif di roster.", x0 + 12, y + RH / 2); }
      var yb = y + RH * Math.max(orang.length, 1);
      /* garis kolom + bingkai */
      c.strokeStyle = "#d5dee5"; c.lineWidth = 1;
      for (var i2 = 0; i2 <= Math.max(orang.length, 1); i2++) { c.beginPath(); c.moveTo(x0, y + i2 * RH + 0.5); c.lineTo(W - P, y + i2 * RH + 0.5); c.stroke(); }
      [CN, CN + CNM, CN + CNM + CNRP, CN + CNM + CNRP + CJAB, CN + CNM + CNRP + CJAB + n * CD].forEach(function (dx) { c.beginPath(); c.moveTo(x0 + dx + 0.5, y); c.lineTo(x0 + dx + 0.5, yb); c.stroke(); });
      if (hariIni) { c.strokeStyle = "#22b8cf"; c.lineWidth = 2.5; c.strokeRect(xHari + (hariIni - 1) * CD + 1, 112 + 22, CD - 2, yb - 112 - 22); }
      c.strokeStyle = "#0f2a3a"; c.lineWidth = 1.5; c.strokeRect(x0, 112 + 22, W - P * 2, yb - 112 - 22);
      var lh = gambarLegenda(c, W, yb + 22, J);
      gambarKaki(c, W, yb + 22 + lh + 6, "Dibuat " + expWaktuBuat() + (S.operator ? " oleh " + S.operator : "") + (hariIni ? " · kolom biru = hari ini" : "") + " · MASUK = jumlah hari kerja");
      return k.cv;
    }
    /* ---- Harian: dikelompokkan per shift ---- */
    function buatJpgHari(R, tgl, logo) {
      var orang = expOrang(R), J = expJam(R), ym = R.bulan.split("-"), th = +ym[0], bl = +ym[1];
      var urut = ["PAGI", "SIANG", "MALAM", "A", "B", "C", "FULL", "LAIN", "CUTI", "SAKIT", "IZIN", "DINAS", "LIBUR", "KOSONG"]; /* roster-export-off-1des: OFF & BELUM DIISI dipisah */
      var judulGrup = { PAGI: "PAGI · " + J.PAGI, SIANG: "SIANG · " + J.SIANG, MALAM: "MALAM · " + J.MALAM, A: "ADMIN UJ SHIFT A · " + J.A, B: "ADMIN UJ SHIFT B · " + J.B, C: "ADMIN UJ SHIFT C · " + J.C,
        FULL: "FULL TIME", LAIN: "KODE LAIN", CUTI: "CUTI", SAKIT: "SAKIT", IZIN: "IZIN", DINAS: "PERJALANAN DINAS", LIBUR: "OFF", KOSONG: "BELUM DIISI" };
      var grup = {};
      orang.forEach(function (r) {
        var v = r.sel[tgl - 1], kk = expKunci(v);
        if (kk === "KOSONG" && r.fullTime) kk = "FULL";
        (grup[kk] = grup[kk] || []).push({ r: r, v: v });
      });
      var masuk = 0, tdk = 0, libur = 0, kosong = 0;
      urut.forEach(function (g) { var m = (grup[g] || []).length; if (expMasuk(g) || g === "FULL" || g === "LAIN") masuk += m; else if (g === "LIBUR") libur += m; else if (g === "KOSONG") kosong += m; else tdk += m; });
      var W = 1080, P = 28, RH = 40, GH = 44, CN = 44, CNRP = 132, CJAB = 300, CNM = W - P * 2 - CN - CNRP - CJAB;
      var H = 112 + 24 + 92 + 18;
      urut.forEach(function (g) { if (grup[g]) H += GH + 30 + RH * grup[g].length + 18; });
      H += 60;
      var k = siapkanKanvas(W, H), c = k.c, w = new Date(th, bl - 1, tgl).getDay();
      gambarKop(c, W, "ROSTER HARIAN", "PT. WHALE HOLDER LOGISTIC · Mekanik & Staff", HARI[w] + ", " + tgl + " " + BLN[bl - 1].slice(0, 3) + " " + th, logo);
      var y = 112 + 24, KTK = [["MASUK", masuk, "#0f766e", "#ccfbf1"], ["CUTI / SAKIT / IZIN / DINAS", tdk, "#9a3412", "#ffedd5"], ["OFF", libur, "#475569", "#eef2f6"]].concat(kosong ? [["BELUM DIISI", kosong, "#64748b", "#f8fafc"]] : []), tw = (W - P * 2 - 12 * (KTK.length - 1)) / KTK.length;
      KTK.forEach(function (t, i) {
        var x = P + i * (tw + 12); kotakBulat(c, x, y, tw, 92, 14); c.fillStyle = t[3]; c.fill();
        c.textAlign = "center"; c.fillStyle = t[2]; fnt(c, "800", 40); c.fillText(String(t[1]), x + tw / 2, y + 38); fnt(c, "700", 14); c.fillText(t[0], x + tw / 2, y + 72);
      });
      c.textAlign = "left"; y += 92 + 18;
      urut.forEach(function (g) {
        var L = grup[g]; if (!L) return;
        var wr = EXP_WARNA[g] || EXP_WARNA.LAIN;
        kotakBulat(c, P, y, W - P * 2, GH, 10); c.fillStyle = wr[0]; c.fill();
        if (g === "LIBUR" || g === "KOSONG" || g === "FULL" || g === "LAIN") { c.strokeStyle = "#cbd5e1"; c.lineWidth = 1; c.stroke(); }
        c.fillStyle = wr[1]; fnt(c, "800", 18); c.fillText(judulGrup[g], P + 16, y + GH / 2);
        c.textAlign = "right"; fnt(c, "800", 16); c.fillText(L.length + " orang", W - P - 16, y + GH / 2); c.textAlign = "left";
        y += GH + 4;
        fnt(c, "700", 12); c.fillStyle = "#64748b";
        c.fillText("NO", P + 12, y + 13); c.fillText("NAMA", P + CN + 8, y + 13); c.fillText("NRP", P + CN + CNM + 8, y + 13); c.fillText("JABATAN", P + CN + CNM + CNRP + 8, y + 13);
        y += 26;
        L.forEach(function (o, i) {
          var r = o.r, yy = y + i * RH;
          c.fillStyle = i % 2 ? "#f6f9fb" : "#ffffff"; c.fillRect(P, yy, W - P * 2, RH);
          c.fillStyle = "#e2e8f0"; c.fillRect(P, yy + RH - 1, W - P * 2, 1);
          fnt(c, "600", 15); c.fillStyle = "#64748b"; c.fillText(String(i + 1), P + 12, yy + RH / 2);
          fnt(c, "800", 16.5); c.fillStyle = "#0f172a";
          var ext = (g === "LAIN" ? " (" + String(o.v).toUpperCase() + ")" : "") + (r.uj ? "  · UJ" : r.grup === "LOGISTIK" ? "  · LOG" : "");
          c.fillText(potong(c, r.nama + ext, CNM - 14), P + CN + 8, yy + RH / 2);
          fnt(c, "600", 14.5); c.fillStyle = r.nrp ? "#334155" : "#b91c1c"; c.fillText(potong(c, r.nrp || "tanpa NRP", CNRP - 12), P + CN + CNM + 8, yy + RH / 2);
          fnt(c, "600", 14); c.fillStyle = "#475569"; c.fillText(potong(c, r.jabatan || "-", CJAB - 14), P + CN + CNM + CNRP + 8, yy + RH / 2);
        });
        y += RH * L.length + 18;
      });
      if (!orang.length) { fnt(c, "600", 16); c.fillStyle = "#64748b"; c.fillText("Belum ada karyawan aktif di roster.", P, y + 20); }
      gambarKaki(c, W, H - 46, "Dibuat " + expWaktuBuat() + (S.operator ? " oleh " + S.operator : "") + " · roster " + namaBulan(R.bulan));
      return k.cv;
    }
    function bukaExport(R) {
      if (!R || !R.rows) { toast("Roster belum termuat"); return; }
      if (R === S.R && jumlahUbah()) { toast("Simpan / batalkan perubahan dulu, baru export"); return; }
      var hariIni = (S.R && S.R.hariIni && S.R.hariIni.slice(0, 7) === R.bulan) ? +S.R.hariIni.slice(8, 10) : 1;
      var opsi = ""; for (var d = 1; d <= R.jmlHari; d++) { var w = new Date(+R.bulan.slice(0, 4), +R.bulan.slice(5, 7) - 1, d).getDay(); opsi += '<option value="' + d + '"' + (d === hariIni ? " selected" : "") + '>' + HARI[w] + ", " + d + " " + esc(namaBulan(R.bulan)) + (d === hariIni && S.R && S.R.hariIni.slice(0, 7) === R.bulan ? " (hari ini)" : "") + '</option>'; }
      bukaModal('<h3>Export roster ke JPG</h3>' +
        '<div class="info">Gambar rapi untuk dikirim ke grup WA. Karyawan nonaktif / keluar tidak ikut.</div>' +
        '<div class="expPilih"><label><input type="radio" name="expJenis" value="bulan" checked> <b>Sebulan</b><span>Tabel ' + esc(namaBulan(R.bulan)) + ' (nama × tanggal)</span></label>' +
        '<label><input type="radio" name="expJenis" value="hari"> <b>Per tanggal</b><span>Siapa masuk PAGI / SIANG / MALAM / UJ, cuti, OFF</span></label></div>' +
        '<div class="fld" id="ab-expTglBox" style="display:none"><label for="ab-expTgl">Tanggal</label><select id="ab-expTgl">' + opsi + '</select></div>' +
        '<div class="fld"><label for="ab-expDiv">Divisi</label><select id="ab-expDiv">' + expOpsiDivisi(R) + '</select></div>' + /* kimper-jpg-absen-divisi-2des */
        '<div class="mpesan" id="ab-expPesan"></div>' +
        '<div class="maksi"><button class="btn" id="ab-expBatal" type="button">Tutup</button><button class="btn utama" id="ab-expBuat" type="button">Buat gambar</button></div>' +
        '<div id="ab-expHasil"></div>');
      var pilih = function () { var v = akar.querySelector('input[name="expJenis"]:checked').value; $("expTglBox").style.display = v === "hari" ? "" : "none"; };
      abQ('input[name="expJenis"]').forEach(function (x) { x.onchange = pilih; });
      $("expBatal").onclick = function () { lepasUrlExport(); tutupModal(); };
      $("expBuat").onclick = function () {
        var b = this, jenis = akar.querySelector('input[name="expJenis"]:checked').value, tgl = +$("expTgl").value, dv = $("expDiv") ? $("expDiv").value : ""; /* kimper-jpg-absen-divisi-2des */
        b.disabled = true; b.textContent = "Membuat…"; $("expPesan").textContent = "";
        expLogo(function (logo) {
          setTimeout(function () {
            try {
              var daftarDv = dv === "*PISAH" ? expDaftarDivisi(R).map(function (x) { return x[0]; }) : [dv], hasilDv = [];
              daftarDv.forEach(function (d) {
                EXP.div = d; var R2 = d ? expSalinDivisi(R, d) : R;
                var cv = jenis === "hari" ? buatJpgHari(R2, tgl, logo) : buatJpgBulan(R2, logo);
                hasilDv.push([cv, "Roster-WHL-" + (jenis === "hari" ? R.bulan + "-" + ("0" + tgl).slice(-2) : namaBulan(R.bulan).replace(" ", "-")) + (d ? "-" + d.replace(/\s+/g, "-") : "") + ".jpg", d]);
              });
              EXP.div = "";
              if (hasilDv.length === 1) tampilHasilExport(hasilDv[0][0], hasilDv[0][1]); else tampilBanyakExport(hasilDv);
            } catch (e) { EXP.div = ""; $("expPesan").textContent = "Gagal membuat gambar: " + ((e && e.message) || e); } /* kimper-jpg-absen-divisi-2des */
            b.disabled = false; b.textContent = "Buat ulang";
          }, 30);
        });
      };
    }
    function lepasUrlExport() { if (EXP.url && EXP.url.indexOf("blob:") === 0) { try { URL.revokeObjectURL(EXP.url); } catch (e) {} } EXP.url = ""; }
    function tampilHasilExport(cv, nama) {
      var data = cv.toDataURL("image/jpeg", 0.92);
      lepasUrlExport(); EXP.nama = nama; EXP.data = data; EXP.url = data;
      var kb = Math.round(data.length * 0.75 / 1024);
      $("expHasil").innerHTML = '<div class="expPrev"><img id="ab-expImg" alt="Roster JPG" src="' + data + '"></div>' +
        '<p class="muted" style="font-size:12.5px;margin:6px 0 2px">' + esc(nama) + ' · ' + cv.width + '×' + cv.height + ' px · ±' + kb + ' KB. Kalau tombol unduh tidak jalan: <b>tekan lama gambar</b> → Simpan / Bagikan.</p>' +
        '<div class="maksi"><a class="btn utama" id="ab-expUnduh" href="' + data + '" download="' + esc(nama) + '" style="text-decoration:none">&#11015; Unduh JPG</a>' +
        '<button class="btn" id="ab-expBagi" type="button" style="display:none">&#128228; Bagikan</button>' + '</div>';
      try {
        cv.toBlob(function (blob) {
          if (!blob || !$("expUnduh")) return;
          var u = URL.createObjectURL(blob); EXP.url = u; $("expUnduh").href = u; EXP.blob = blob;
          try { var f = new File([blob], nama, { type: "image/jpeg" }); if (navigator.canShare && navigator.canShare({ files: [f] })) { $("expBagi").style.display = ""; $("expBagi").onclick = function () { navigator.share({ files: [f], title: nama }).catch(function () {}); }; } } catch (e) {}
        }, "image/jpeg", 0.92);
      } catch (e) {}
    }
    /* ---------- Lembur ---------- */
    function l5Pot(x) { if (x && x.sebelumMulai) return '<div class="sub">tidak dihitung (lembur dihitung mulai 1 Des 2026)</div>'; return x && x.dihitung != null && x.dihitung < x.durasi ? '<div class="sub">' + (x.dihitung > 0 ? '✂ dihitung ' + esc(menitTeks(x.dihitung)) : '0 jam, tidak dihitung (kurang dari 1 jam)') + ' (per jam penuh, maks ' + (x.maksJam || 5) + ' jam/hari)</div>' : ''; } /* lembur-5jam-semua-3des */ /* lembur-per-jam-17des */
    function menitTeks(n) { n = +n || 0; var j = Math.floor(n / 60), m = n % 60; return (j ? j + " jam" : "") + (m ? (j ? " " : "") + m + " mnt" : (j ? "" : "0 mnt")); }
    function tampilJmlLembur(n) { var e = $("jmlLembur"); e.textContent = n > 99 ? "99+" : String(n); e.style.display = n ? "inline-block" : "none"; }
    function muatLembur() {
      if (!S.token) { $("content").innerHTML = '<div class="info warn">Daftar lembur cuma untuk operator. <button class="btn utama" id="ab-ajakMasuk" type="button" style="margin-top:8px;width:100%">Masuk operator</button></div>'; $("ajakMasuk").onclick = function () { bukaLogin(""); }; return; }
      loading();
      rpc("rstLembur", [S.token], function (d) { if (!cekBalas(d)) { muatLembur(); return; } if (!d.ok) { galat(d.pesan); return; } S.L = d; tampilJmlLembur(d.menunggu.length); if (S.tab === "lembur") gambarLembur(); });
    }
    function gambarLembur() {
      var d = S.L, h = '<div class="info">Pulang <b>minimal ' + menitTeks(d.ambang) + '</b> lewat jam selesai shift = calon lembur (menit dihitung penuh dari jam selesai shift). Lembur sendiri dikonfirmasi operator lain.' + (d.infoBaru ? ' <b>' + esc(d.infoBaru) + '</b>' : '') + '</div>';
      h += '<div class="kartu"><h2>Menunggu konfirmasi <small>' + d.menunggu.length + ' pengajuan</small></h2>';
      if (!d.menunggu.length) h += '<div class="loading">Tidak ada lembur yang menunggu.</div>';
      d.menunggu.forEach(function (x) {
        h += '<div class="lb"><div class="baris1"><b>' + esc(x.nama) + '</b><span class="dur">+' + esc(menitTeks(x.durasi)) + '</span></div>' + l5Pot(x) + /* lembur-5jam-semua-3des */
          '<div class="ket">' + esc(x.tgl) + ' · ' + esc(x.shift || "-") + ' · selesai shift ' + esc(x.jamPulangRoster || "-") + ' → pulang ' + esc(x.jamSelesai || "(masih kerja)") + '</div>' +
          (x.alasan ? '<div class="ket">' + esc(x.alasan) + '</div>' : "") +
          (x.diriSendiri ? '<div class="ket">Lembur kamu sendiri: dikonfirmasi operator lain.</div>' :
            '<div class="maksi"><button class="btn bahaya" type="button" data-tolak="' + esc(x.ref) + '">Tolak</button><button class="btn utama" type="button" data-setuju="' + esc(x.ref) + '">Setujui</button></div>') + '</div>';
      });
      h += '</div><div class="kartu"><h2>Riwayat <small>45 hari</small></h2>';
      if (!d.riwayat.length) h += '<div class="loading">Belum ada.</div>';
      else {
        h += '<div class="abWrap"><table><tr><th>Nama</th><th>Lembur</th><th>Status</th></tr>';
        d.riwayat.forEach(function (x) { h += '<tr><td>' + esc(x.nama) + '<div class="sub">' + esc(x.tgl) + ' · ' + esc(x.shift || "-") + ' · pulang ' + esc(x.jamSelesai || "-") + '</div></td><td>' + esc(menitTeks(x.durasi)) + l5Pot(x) + '</td><td><span class="badge ' /* lembur-5jam-semua-3des */ + (x.status === "DISETUJUI" ? "Tepat" : "Belum") + '">' + esc(x.status) + '</span><div class="sub">' + esc(x.oleh) + '</div></td></tr>'; });
        h += '</table></div>';
      }
      $("content").innerHTML = h + '</div>';
      $("content").onclick = function (e) {
        if (S.tab !== "lembur") return;
        var b = e.target.closest("button[data-setuju],button[data-tolak]"); if (!b) return;
        var setuju = !!b.dataset.setuju, ref = b.dataset.setuju || b.dataset.tolak;
        var kirim = function () {
          b.disabled = true;
          rpc("rstLemburKonfirmasi", [S.token, ref, setuju], function (h) { if (!cekBalas(h)) return; toast(h.pesan || "Selesai"); if (h.ok) { S.L = h; tampilJmlLembur(h.menunggu.length); gambarLembur(); } else b.disabled = false; }, function (m) { b.disabled = false; toast("Gagal: " + m); });
        };
        if (setuju) kirim(); else duaKali(b, "Ketuk lagi: tolak", kirim);
      };
    }
    function pasangRoster() {
      $("palet").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; S.kode = b.dataset.k; abQ("#ab-palet button").forEach(function (x) { x.classList.toggle("on", x === b); }); };
      $("rwrap").onclick = function (e) {
        var nb = e.target.closest("button[data-baris]"); if (nb) { bukaOrang(+nb.dataset.baris); return; }
        var td = e.target.closest("td[data-b]"); if (!td) return;
        var r = cariBaris(+td.dataset.b), d = +td.dataset.d; if (!r) return;
        var key = r.baris + "|" + d, asli = r.sel[d - 1], baru = S.kode;
        if (S.ubah[key] && S.ubah[key].kode === baru) baru = asli; /* ketuk lagi = kembalikan */
        if (String(baru).toUpperCase() === String(asli).toUpperCase()) delete S.ubah[key]; else S.ubah[key] = { baris: r.baris, nama: r.nama, hari: d, kode: baru };
        var v = nilaiSel(r, d);
        td.className = "sel bisa " + kelasKode(v) + (S.ubah[key] ? " ubah" : "") + (td.classList.contains("kolKini") ? " kolKini" : "");
        td.textContent = singkat(v);
        tampilBar();
      };
      pasangPilihArsip();
      if ($("rArsip")) $("rArsip").onclick = function () { if (jumlahUbah()) { toast("Simpan / batalkan perubahan dulu"); return; } bukaArsip(); };
      $("rJpg").onclick = function () { bukaExport(S.R); }; /* roster-jpg-11nov */
      $("rTambah").onclick = function () { bukaOrang(0); };
      $("rMuat").onclick = function () { if (jumlahUbah()) { toast("Simpan / batalkan perubahan dulu"); return; } muatRoster(true); };
      $("rNonaktif").onclick = function () { S.lihatNonaktif = !S.lihatNonaktif; gambarRoster(); };
      $("rIsi").onclick = function () {
        if (jumlahUbah()) { toast("Simpan / batalkan perubahan dulu"); return; }
        var b = this;
        duaKali(b, "Ketuk lagi: isi semua sel kosong bulan ini", function () {
          b.disabled = true;
          rpc("rstIsiKosong", [S.token, "PAGI", []], function (h) { b.disabled = false; terimaRoster(h); }, function (m) { b.disabled = false; toast("Gagal: " + m); });
        });
      };
    }
    function cariBaris(b) { var R = S.R; for (var i = 0; i < R.rows.length; i++) if (R.rows[i].baris === b) return R.rows[i]; return null; }
    function terimaRoster(h) {
      if (!cekBalas(h)) return false;
      if (!h.ok) { toast(h.pesan || "Gagal"); return false; }
      S.R = h; S.ubah = {}; tampilBar(); if (h.pesan) toast(h.pesan); if (S.tab === "roster") gambarRoster(); return true;
    }
    function tampilBar() {
      var n = jumlahUbah();
      $("bar").classList.toggle("tampil", S.tab === "roster" && n > 0);
      $("barTeks").textContent = n + " perubahan belum disimpan";
    }
    $("barBatal").onclick = function () { duaKali(this, "Ketuk lagi: buang", function () { S.ubah = {}; tampilBar(); gambarRoster(); }); };
    $("barSimpan").onclick = function () {
      var b = this, list = Object.keys(S.ubah).map(function (k) { return S.ubah[k]; });
      if (!list.length) return;
      b.disabled = true; b.textContent = "Menyimpan…";
      rpc("rstSimpanSel", [S.token, list], function (h) { b.disabled = false; b.textContent = "Simpan"; terimaRoster(h); },
        function (m) { b.disabled = false; b.textContent = "Simpan"; toast("Gagal simpan: " + m); });
    };

    /* ---------- modal karyawan ---------- */
    function bukaOrang(baris) {
      if (baris && jumlahUbah()) { toast("Simpan / batalkan perubahan jadwal dulu"); return; }
      var r = baris ? cariBaris(baris) : { baris: 0, nama: "", jabatan: "", nrp: "", aktif: true };
      if (!r) return;
      var jab = {}; S.R.rows.forEach(function (x) { if (x.jabatan) jab[x.jabatan.toUpperCase()] = 1; });
      var h = '<h3>' + (baris ? "Ubah karyawan" : "Tambah karyawan") + '</h3>' +
        (r.keluar ? '<div class="info warn">Orang ini ada di daftar <b>sudah keluar</b> (diabaikan sistem absen).</div>' : "") +
        '<div class="fld"><label for="ab-oNama">Nama</label><input id="ab-oNama" class="kapital" value="' + esc(r.nama) + '" maxlength="60" autocomplete="off"></div>' +
        '<div class="fld"><label for="ab-oJab">Jabatan</label><input id="ab-oJab" class="kapital" list="ab-dlJab" value="' + esc(r.jabatan) + '" maxlength="40" autocomplete="off">' +
        '<datalist id="ab-dlJab">' + Object.keys(jab).sort().map(function (j) { return '<option value="' + esc(j) + '">'; }).join("") + '</datalist></div>' +
        '<div class="fld"><label for="ab-oNrp">NRP</label><input id="ab-oNrp" class="kapital" value="' + esc(r.nrp) + '" maxlength="20" placeholder="WHL-01xxx" autocomplete="off">' +
        '<div class="bantu">NRP dipakai tablet absen untuk mencocokkan scan ID card dengan roster.</div></div>' +
        '<div class="mpesan" id="ab-oPesan"></div>' +
        '<div class="maksi"><button class="btn" id="ab-oBatal" type="button">Batal</button><button class="btn utama" id="ab-oSimpan" type="button">Simpan</button></div>' +
        (baris ? '<div class="maksi" style="margin-top:12px">' + (r.aktif ? '<button class="btn bahaya" id="ab-oAktif" type="button">Nonaktifkan</button>' : '<button class="btn" id="ab-oAktif" type="button">Aktifkan lagi</button>') + '</div>' +
          '<p class="muted" style="font-size:12.5px;margin-top:8px">Nonaktif = tidak dihitung absen. Baris & jadwal lama tetap ada di sheet (tidak dihapus).</p>' : "");
      bukaModal(h);
      ["oNama", "oJab", "oNrp"].forEach(function (id) { $(id).addEventListener("focusout", function () { this.value = this.value.toUpperCase().replace(/\s+/g, " ").trim(); }); });
      $("oBatal").onclick = tutupModal;
      $("oSimpan").onclick = function () {
        var b = this, d = { baris: r.baris, namaLama: r.nama, nama: $("oNama").value.toUpperCase().trim(), jabatan: $("oJab").value.toUpperCase().trim(), nrp: $("oNrp").value.toUpperCase().trim() };
        if (d.nama.length < 2) { $("oPesan").textContent = "Nama wajib diisi."; return; }
        b.disabled = true; b.textContent = "Menyimpan…"; S.sibuk = true;
        rpc("rstSimpanOrang", [S.token, d], function (h) {
          S.sibuk = false; b.disabled = false; b.textContent = "Simpan";
          if (h.ok === false && h.login !== false) { $("oPesan").textContent = h.pesan || "Gagal"; return; }
          if (terimaRoster(h)) tutupModal();
        }, function (m) { S.sibuk = false; b.disabled = false; b.textContent = "Simpan"; $("oPesan").textContent = "Gagal: " + m; });
      };
      if ($("oAktif")) $("oAktif").onclick = function () {
        var b = this, kerja = function () {
          b.disabled = true; S.sibuk = true;
          rpc("rstSetAktif", [S.token, r.baris, r.nama, !r.aktif], function (h) {
            S.sibuk = false; b.disabled = false;
            if (h.ok === false && h.login !== false) { $("oPesan").textContent = h.pesan || "Gagal"; return; }
            if (terimaRoster(h)) tutupModal();
          }, function (m) { S.sibuk = false; b.disabled = false; $("oPesan").textContent = "Gagal: " + m; });
        };
        if (r.aktif) duaKali(b, "Ketuk lagi: nonaktifkan " + r.nama.split(" ")[0], kerja); else kerja();
      };
    }

    /* ---------- Revisi jam absen / absen manual pakai jam (Hesti 4 Nov) ---------- */
    function bukaRevisi(o, tgl) {
      var baru = !o.masuk;
      bukaModal('<h3>' + (baru ? 'Absen manual' : 'Revisi jam') + (o.nama ? ' · ' + esc(o.nama) : '') + '</h3>' +
        '<div class="info">Tanggal kerja <b>' + esc(tglTeks(tgl)) + '</b>' + (o.masuk ? '<br>Sekarang: masuk ' + esc(o.masuk) + ' → pulang ' + esc(o.pulang || "-") + ' (' + esc(o.status || "-") + ')' : '') + '<br><span id="ab-rvJadwal">Membaca jadwal&hellip;</span></div>' +
        (o.id ? '' : '<div class="fld"><label for="ab-rvId">ID card / NRP</label><input id="ab-rvId" class="kapital" autocomplete="off" placeholder="WHL-01xxx"></div>') +
        '<div class="maksi"><div class="fld" style="flex:1"><label for="ab-rvMasuk">Jam masuk</label><input id="ab-rvMasuk" type="time" value="' + esc(o.masuk && o.masuk.length >= 5 ? o.masuk.slice(0, 5) : "") + '"></div>' +
        '<div class="fld" style="flex:1"><label for="ab-rvPulang">Jam pulang</label><input id="ab-rvPulang" type="time" value="' + esc(o.pulang && o.pulang.length >= 5 ? o.pulang.slice(0, 5) : "") + '"></div></div>' +
        '<div class="fld"><label for="ab-rvAlasan">Alasan (wajib)</label><input id="ab-rvAlasan" maxlength="200" autocomplete="off" placeholder="mis. lupa scan, diinput sore"></div>' +
        '<div class="muted" style="font-size:12.5px;margin-bottom:8px">Jam asli tetap tersimpan. Status telat' + (LBR ? ' & calon lembur' : '') + ' dihitung ulang. Kosongkan jam pulang kalau belum pulang.</div>' +
        '<div class="muted" style="font-size:12.5px;margin-bottom:8px">Absen mandiri HP ditolak karena wajah? Buka daftar ulang saat orangnya ada di depan kamu.<button class="btn" id="ab-rvWajah" type="button" style="margin-top:6px;width:100%">Buka daftar ulang wajah (15 menit)</button></div>' +
        '<div class="mpesan" id="ab-rvPesan"></div><div class="maksi"><button class="btn" id="ab-rvBatal" type="button">Batal</button><button class="btn utama" id="ab-rvSimpan" type="button">Simpan</button></div>');
      $("rvBatal").onclick = tutupModal;
      $("rvWajah").onclick = function () { /* absen-wajah-rabain-16nov */
        var b = this, ketik = o.id || ($("rvId") ? $("rvId").value.toUpperCase().trim() : "");
        if (!ketik) { $("rvPesan").textContent = "Isi ID card / NRP."; return; }
        duaKali(b, "Ketuk lagi: orangnya ada di depan saya", function () {
          b.disabled = true;
          rpc("abmBukaDaftarUlang", [S.token, ketik], function (h) { b.disabled = false; if (!cekBalas(h)) return; $("rvPesan").textContent = h.pesan || (h.ok ? "Dibuka" : "Gagal"); if (h.ok) toast("Daftar ulang wajah dibuka 15 menit"); }, function (m) { b.disabled = false; $("rvPesan").textContent = "Gagal: " + m; });
        });
      };
      var muatJadwal = function (ketik) {
        if (!ketik) { $("rvJadwal").textContent = "Isi ID card / NRP."; return; }
        rpc("rvsJadwal", [S.token, ketik, tgl], function (j) {
          if (!cekBalas(j)) return;
          if (!j.ok) { $("rvJadwal").textContent = j.pesan; return; }
          $("rvJadwal").textContent = (o.nama ? "" : j.nama + " · ") + "Jadwal: " + j.shift + (j.jam && j.jam !== "-" ? " " + j.jam : "");
          if (!$("rvMasuk").value && j.masuk) $("rvMasuk").value = j.masuk; /* bawaan = jam masuk shift, bukan jam sekarang */
          if (j.diriSendiri) { $("rvPesan").textContent = "Absen sendiri direvisi operator lain."; $("rvSimpan").disabled = true; }
        }, function () { $("rvJadwal").textContent = ""; });
      };
      if (o.id) muatJadwal(o.id); else { $("rvJadwal").textContent = "Isi ID card / NRP."; $("rvId").addEventListener("focusout", function () { this.value = this.value.toUpperCase().trim(); muatJadwal(this.value); }); }
      $("rvSimpan").onclick = function () {
        var b = this, d = { ketik: o.id || ($("rvId") ? $("rvId").value.toUpperCase().trim() : ""), tgl: tgl, masuk: $("rvMasuk").value, pulang: $("rvPulang").value, alasan: $("rvAlasan").value.trim() };
        if (!d.ketik) { $("rvPesan").textContent = "Isi ID card / NRP."; return; }
        if (!d.masuk && !d.pulang) { $("rvPesan").textContent = "Isi jam masuk / pulang."; return; }
        if (d.alasan.length < 3) { $("rvPesan").textContent = "Alasan wajib diisi."; return; }
        duaKali(b, "Ketuk lagi: simpan " + (d.masuk || "") + (d.pulang ? " → " + d.pulang : ""), function () {
          b.disabled = true; S.sibuk = true; $("rvPesan").textContent = "";
          rpc("rvsUbah", [S.token, d], function (h) {
            S.sibuk = false; b.disabled = false;
            if (!cekBalas(h)) return;
            if (!h.ok) { $("rvPesan").textContent = h.pesan || "Gagal"; return; }
            tutupModal(); toast(h.pesan || "Tersimpan"); muatHari(S.tab === "tgl" ? tgl : "");
          }, function (m) { S.sibuk = false; b.disabled = false; $("rvPesan").textContent = "Gagal: " + m; });
        });
      };
    }

    /* ---------- Izin (pengajuan cuti / izin / sakit, Hesti 4 Nov) ---------- */
    function tampilJmlIzin(n) { var e = $("jmlIzin"); e.textContent = n > 99 ? "99+" : String(n); e.style.display = n ? "inline-block" : "none"; }
    function muatIzin() {
      if (!S.token) { $("content").innerHTML = '<div class="info warn">Persetujuan izin cuma untuk operator. <button class="btn utama" id="ab-ajakMasuk" type="button" style="margin-top:8px;width:100%">Masuk operator</button></div>'; $("ajakMasuk").onclick = function () { bukaLogin(""); }; return; }
      loading();
      rpc("iznDaftar", [S.token], function (d) { if (!cekBalas(d)) { muatIzin(); return; } if (!d.ok) { galat(d.pesan); return; } S.I = d; tampilJmlIzin(d.menunggu.length); if (S.tab === "izin") gambarIzin(); });
    }
    function rentangTeks(x) { return esc(x.mulai) + (x.selesai !== x.mulai ? " s/d " + esc(x.selesai) : "") + " (" + x.hari + " hari)"; }
    function gambarIzin() {
      var d = S.I, h = '<div class="info">Karyawan mengisi form kertas, tanda tangan, lalu upload fotonya. Cek form-nya di sini sebelum menyetujui. Disetujui = roster tanggal itu otomatis diisi CUTI / IZIN / SAKIT.</div>';
      if (d.urlForm) h += '<div class="info">Link form karyawan (bagikan sendiri): <b style="word-break:break-all">' + esc(d.urlForm) + '</b></div>';
      else if (d.infoForm) h += '<div class="info">' + esc(d.infoForm) + '</div>'; /* izin-web-lama-tutup-1des */
      h += '<div class="alat"><button class="btn" id="ab-izTambah" type="button">+ Ajukan atas nama</button><button class="btn ikon" id="ab-izMuat" type="button" title="Muat ulang">&#8635;</button></div>';
      h += '<div class="kartu"><h2>Menunggu persetujuan <small>' + d.menunggu.length + ' pengajuan</small></h2>';
      if (!d.menunggu.length) h += '<div class="loading">Tidak ada pengajuan yang menunggu.</div>';
      d.menunggu.forEach(function (x) {
        h += '<div class="lb"><div class="baris1"><b>' + esc(x.nama) + '</b><span class="badge Telat">' + esc(x.jenis) + '</span></div>' +
          '<div class="ket">' + rentangTeks(x) + ' · ' + esc(x.id) + (x.jenis === "CUTI" ? ' · cuti terpakai ' + x.cutiTerpakai + '/' + d.jatahCuti + ' hari tahun ini' : '') + '</div>' +
          (x.ket ? '<div class="ket">' + esc(x.ket) + '</div>' : '') + (x.catatan ? '<div class="ket">⚠ ' + esc(x.catatan) + '</div>' : '') +
          '<div class="ket">Diajukan ' + esc(x.dibuat) + ' lewat ' + esc(x.lewat) + (x.lewat === "dashboard" ? ' oleh ' + esc(x.oleh) : '') + '</div>' +
          '<div class="maksi"><button class="btn utama" type="button" data-cek="' + esc(x.id) + '">' + (x.diriSendiri ? 'Lihat (pengajuan sendiri)' : 'Cek form &amp; putuskan') + '</button></div></div>';
      });
      h += '</div><div class="kartu"><h2>Riwayat <small>60 hari</small></h2>';
      if (!d.riwayat.length) h += '<div class="loading">Belum ada.</div>';
      else {
        h += '<div class="abWrap"><table><tr><th>Nama</th><th>Jenis</th><th>Status</th></tr>';
        d.riwayat.forEach(function (x) { h += '<tr><td>' + esc(x.nama) + '<div class="sub">' + rentangTeks(x) + '</div>' + (x.catRoster ? '<div class="sub">' + esc(x.catRoster) + '</div>' : '') + '</td><td>' + esc(x.jenis) + '</td><td><span class="badge ' + (x.status === "DISETUJUI" ? "Tepat" : "Belum") + '">' + esc(x.status) + '</span><div class="sub">' + esc(String(x.pemutus || "").split(" ")[0]) + (x.alasan ? ' · ' + esc(x.alasan) : '') + '</div></td></tr>'; });
        h += '</table></div>';
      }
      $("content").innerHTML = h + '</div>';
      $("izTambah").onclick = bukaAjukanOp;
      $("izMuat").onclick = muatIzin;
      $("content").onclick = function (e) {
        if (S.tab !== "izin") return;
        var b = e.target.closest("button[data-cek]"); if (!b) return;
        var x = S.I.menunggu.filter(function (y) { return y.id === b.dataset.cek; })[0]; if (x) bukaPutus(x);
      };
    }
    function tampilLampiran(id, wadah) {
      wadah.innerHTML = '<div class="loading">Membuka form&hellip;</div>';
      rpc("iznLampiran", [S.token, id], function (h) {
        if (!cekBalas(h)) return;
        if (!h.ok) { wadah.innerHTML = '<div class="info warn">' + esc(h.pesan) + '</div>'; return; }
        if (!h.pdf) { wadah.innerHTML = '<img src="' + h.src + '" alt="Form pengajuan" style="width:100%;border-radius:12px;border:1px solid var(--line);background:#000">'; return; }
        try {
          var bin = atob(h.src.split(",")[1]), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          var url = URL.createObjectURL(new Blob([arr], { type: "application/pdf" }));
          wadah.innerHTML = '<iframe src="' + url + '" title="Form pengajuan (PDF)" style="width:100%;height:60vh;border:1px solid var(--line);border-radius:12px;background:#fff"></iframe>' +
            '<a class="btn" href="' + url + '" download="' + esc(id) + '.pdf" target="_blank" rel="noopener" style="margin-top:8px;width:100%;text-decoration:none">Unduh PDF (kalau tidak tampil)</a>';
        } catch (eP) { wadah.innerHTML = '<div class="info warn">PDF gagal dibuka di HP ini.</div>'; }
      }, function (m) { wadah.innerHTML = '<div class="info warn">Gagal: ' + esc(m) + '</div>'; });
    }
    function bukaPutus(x) {
      bukaModal('<h3>' + esc(x.jenis) + ' · ' + esc(x.nama) + '</h3>' +
        '<div class="info"><b>' + rentangTeks(x) + '</b><br>' + esc(x.ket || "-") + (x.catatan ? '<br>⚠ ' + esc(x.catatan) : '') + '<br>Kode ' + esc(x.id) + (x.jenis === "CUTI" ? ' · cuti terpakai ' + x.cutiTerpakai + '/' + S.I.jatahCuti + ' hari' : '') + '</div>' +
        '<div id="ab-izForm"></div>' +
        (x.diriSendiri ? '<div class="info warn">Ini pengajuan kamu sendiri: diputuskan operator lain.</div><div class="maksi"><button class="btn" id="ab-izTutup" type="button">Tutup</button></div>' :
          '<div class="fld" style="margin-top:12px"><label for="ab-izAlasan">Alasan / catatan (wajib kalau ditolak)</label><input id="ab-izAlasan" maxlength="200" autocomplete="off"></div>' +
          '<div class="mpesan" id="ab-izPesan"></div>' +
          '<div class="maksi"><button class="btn" id="ab-izTutup" type="button">Batal</button><button class="btn bahaya" id="ab-izTolak" type="button">Tolak</button><button class="btn utama" id="ab-izSetuju" type="button">Setujui</button></div>'));
      tampilLampiran(x.id, $("izForm"));
      $("izTutup").onclick = tutupModal;
      if (x.diriSendiri) return;
      var kirim = function (setuju, b) {
        var al = $("izAlasan").value.trim();
        if (!setuju && al.length < 3) { $("izPesan").textContent = "Tulis alasan penolakan."; return; }
        b.disabled = true; S.sibuk = true; $("izPesan").textContent = "";
        rpc("iznPutuskan", [S.token, x.id, setuju, al], function (h) {
          S.sibuk = false; b.disabled = false;
          if (!cekBalas(h)) return;
          if (!h.ok) { $("izPesan").textContent = h.pesan || "Gagal"; return; }
          S.I = h; tampilJmlIzin(h.menunggu.length); tutupModal(); toast(h.pesan || "Selesai"); if (S.tab === "izin") gambarIzin(); S.R = null;
        }, function (m) { S.sibuk = false; b.disabled = false; $("izPesan").textContent = "Gagal: " + m; });
      };
      $("izSetuju").onclick = function () { var b = this; duaKali(b, "Ketuk lagi: setujui & isi roster", function () { kirim(true, b); }); };
      $("izTolak").onclick = function () { var b = this; if ($("izAlasan").value.trim().length < 3) { $("izPesan").textContent = "Tulis alasan penolakan dulu."; return; } duaKali(b, "Ketuk lagi: tolak", function () { kirim(false, b); }); };
    }
    function kompresFoto(f, cb) {
      if (f.type === "application/pdf") { if (f.size > 5242880) { cb("", "PDF maks 5 MB"); return; } var r = new FileReader(); r.onload = function () { cb(r.result, "PDF " + f.name); }; r.readAsDataURL(f); return; }
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () { var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); cb(c.toDataURL("image/jpeg", 0.75), "Foto siap"); };
      img.onerror = function () { cb("", "Foto tidak bisa dibaca"); };
      img.src = url;
    }
    function bukaAjukanOp() {
      var F = { jenis: "", file: "" };
      bukaModal('<h3>Ajukan atas nama karyawan</h3><div class="info">Untuk karyawan yang menyerahkan form kertas ke kantor. Foto form wajib.</div>' +
        '<div class="fld"><label for="ab-ajId">Karyawan</label><select id="ab-ajId" style="width:100%;min-height:48px;padding:0 10px;border:1px solid var(--line);border-radius:12px;background:var(--panel2);font-size:16px"><option value="">Memuat daftar staf…</option></select><div class="muted" id="ab-ajIdKet" style="font-size:12px;margin-top:4px"></div></div>' +
        '<div class="palet" id="ab-ajJenis"><button type="button" data-j="CUTI" class="kCUTI">CUTI</button><button type="button" data-j="IZIN" class="kIZIN">IZIN</button><button type="button" data-j="SAKIT" class="kSAKIT">SAKIT</button><button type="button" data-j="LAINNYA" class="kLAIN">LAINNYA</button></div>' +
        '<div class="fld"><label for="ab-ajMulai">Tanggal mulai</label><input id="ab-ajMulai" type="date"></div><div class="fld"><label for="ab-ajSelesai">Tanggal selesai</label><input id="ab-ajSelesai" type="date"></div>' +
        '<div class="fld"><label for="ab-ajKet">Keterangan singkat</label><input id="ab-ajKet" maxlength="300" autocomplete="off"></div>' +
        '<div class="maksi"><button class="btn" id="ab-ajKamera" type="button">Foto form</button><button class="btn" id="ab-ajGaleri" type="button">Galeri / PDF</button></div>' +
        '<input type="file" id="ab-ajF1" accept="image/*" capture="environment" style="display:none"><input type="file" id="ab-ajF2" accept="image/*,application/pdf" style="display:none">' +
        '<div class="muted" id="ab-ajFileKet" style="font-size:13px;margin:6px 0">Belum ada file.</div>' +
        '<div class="mpesan" id="ab-ajPesan"></div><div class="maksi"><button class="btn" id="ab-ajBatal" type="button">Batal</button><button class="btn utama" id="ab-ajKirim" type="button">Simpan pengajuan</button></div>');
      /* dropdown-hse-23nov #13: pilih "NAMA (NRP)" dari daftar staf aktif, bukan ketik NRP; gagal muat -> kotak ketik NRP seperti dulu */
      rpc("pstDaftarStafOp", [S.token], function (h) {
        var sel = $("ajId"); if (!sel) return;
        if (!cekBalas(h)) return;
        if (!h.ok || !h.staf || !h.staf.length) {
          sel.outerHTML = '<input id="ab-ajId" class="kapital" autocomplete="off" placeholder="WHL-01xxx" style="width:100%;min-height:48px;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel2);font-size:16px">';
          $("ajIdKet").textContent = "Daftar staf gagal dimuat" + (h.pesan ? " (" + h.pesan + ")" : "") + ". Ketik ID card / NRP."; return;
        }
        sel.innerHTML = '<option value="">— pilih karyawan —</option>' + h.staf.map(function (x) { return '<option value="' + esc(x.nrp) + '">' + esc(x.nama + " (" + x.nrp + ")" + (x.jabatan ? " · " + x.jabatan : "")) + '</option>'; }).join("");
        $("ajIdKet").textContent = h.staf.length + " staf aktif.";
      }, function (m) {
        var sel = $("ajId"); if (!sel) return;
        sel.outerHTML = '<input id="ab-ajId" class="kapital" autocomplete="off" placeholder="WHL-01xxx" style="width:100%;min-height:48px;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel2);font-size:16px">';
        $("ajIdKet").textContent = "Daftar staf gagal dimuat. Ketik ID card / NRP.";
      });
      $("ajJenis").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; F.jenis = b.dataset.j; [].forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); };
      $("ajMulai").onchange = function () { if (!$("ajSelesai").value || $("ajSelesai").value < this.value) $("ajSelesai").value = this.value; };
      $("ajKamera").onclick = function () { $("ajF1").value = ""; $("ajF1").click(); };
      $("ajGaleri").onclick = function () { $("ajF2").value = ""; $("ajF2").click(); };
      $("ajF1").onchange = $("ajF2").onchange = function () { var f = this.files && this.files[0]; if (!f) return; $("ajFileKet").textContent = "Memproses…"; kompresFoto(f, function (src, ket) { F.file = src; $("ajFileKet").textContent = ket; }); };
      $("ajBatal").onclick = tutupModal;
      $("ajKirim").onclick = function () {
        var b = this, id = $("ajId").value.toUpperCase().trim(), d = { jenis: F.jenis, mulai: $("ajMulai").value, selesai: $("ajSelesai").value, ket: $("ajKet").value.trim(), foto: F.file };
        if (id.length < 4) { $("ajPesan").textContent = "Pilih karyawan dulu."; return; }
        if (!d.jenis || !d.mulai) { $("ajPesan").textContent = "Pilih jenis dan tanggal."; return; }
        if (!d.foto) { $("ajPesan").textContent = "Foto form pengajuan wajib."; return; }
        b.disabled = true; S.sibuk = true;
        rpc("iznAjukanOperator", [S.token, id, d], function (h) {
          S.sibuk = false; b.disabled = false;
          if (!cekBalas(h)) return;
          if (!h.ok) { $("ajPesan").textContent = h.pesan || "Gagal"; return; }
          S.I = h; tampilJmlIzin(h.menunggu.length); tutupModal(); toast(h.pesan); if (S.tab === "izin") gambarIzin();
        }, function (m) { S.sibuk = false; b.disabled = false; $("ajPesan").textContent = "Gagal: " + m; });
      };
    }

    if (!LBR) RKB_KOLOM = RKB_KOLOM.filter(function (k) { return k[0] !== 'lemburJam'; });
    (function () { var d = new Date(Date.now() + 7 * 36e5).toISOString(); $('inpTgl').value = d.slice(0, 10); $('inpTgl').max = d.slice(0, 10); $('inpBulan').value = d.slice(0, 7); $('inpBulan').max = d.slice(0, 7); })();
    if (!REKAP) { masuk(); return; }
    /* hrd-export-absen-14des: tanpa masuk operator, tanpa tab, tanpa tautan web */
    $('subJudul').textContent = 'Ruang HRD'; akar.querySelector('.ksnKp b').textContent = 'Export rekap absensi';
    akar.querySelector('[data-ab="segar"]').remove(); akar.querySelector('.abKaki').remove(); rkbBuka(REKAP);
    var jpg = akar.querySelector('input[name="rkbFmt"][value="jpg"]'); if (jpg) jpg.parentNode.remove();
    if ($('modal').classList.contains('buka')) tutupModal = function () { tutup(); }; else $('content').innerHTML = '<div class="kartu abKosong"><b>Belum ada data di tanggal itu.</b></div>';
  }

  /* ---------- gaya: variabel tema App ---------- */
  function pasangGaya() {
    if (document.getElementById('abGaya')) return;
    var st = document.createElement('style'); st.id = 'abGaya';
    st.textContent = [
      ".abLapis{--ok:var(--tHijau);--aw:var(--tKuning);--er:var(--tMerah);--bi:var(--tBiru);font-size:15px;line-height:1.45;font-variant-numeric:tabular-nums}",
      ".abLapis .ksnKp .sp{flex:1}",
      ".abLapis .ksnIsi{padding-bottom:calc(110px + env(safe-area-inset-bottom));box-sizing:border-box}",
      "@media (min-width:700px){.abLapis .ksnIsi{max-width:1120px}}",
      ".abLapis button,.abLapis input,.abLapis select,.abLapis textarea{font-family:inherit;color:inherit;touch-action:manipulation}",
      ".abLapis .tabs{position:sticky;top:-14px;z-index:6;display:flex;gap:6px;overflow-x:auto;margin:-14px -14px 8px;padding:12px 14px 8px;background:var(--bg);scrollbar-width:none}",
      ".abLapis .tabs::-webkit-scrollbar{display:none}",
      ".abLapis .tab{flex:none;position:relative;min-height:44px;padding:0 15px;border-radius:999px;border:1px solid var(--garis);background:var(--panel);font-weight:800;font-size:14px}",
      ".abLapis .tab.active{background:var(--kpl);border-color:var(--kpl);color:#fff}",
      ".abLapis .jml{display:inline-block;margin-left:6px;min-width:20px;height:20px;line-height:20px;padding:0 5px;border-radius:10px;background:var(--merah);color:#fff;font-size:12px;text-align:center;box-sizing:border-box}",
      ".abLapis .controls{display:flex;gap:8px;margin-bottom:12px}",
      ".abLapis .controls input,.abLapis .pilihArsip select,.abLapis .fld input,.abLapis .fld select,.abLapis .pnG input,.abLapis .pnG select,.abLapis textarea{width:100%;min-width:0;min-height:48px;padding:0 12px;border:1px solid var(--garis);border-radius:14px;background:var(--isian);color:var(--teks);font-size:16px;box-sizing:border-box}",
      ".abLapis .controls input{flex:1}",
      ".abLapis textarea{min-height:88px;padding:10px 12px}",
      ".abLapis .btn{min-height:46px;padding:0 16px;border-radius:14px;border:1px solid var(--garis);background:var(--panel2);font-weight:800;font-size:14px;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;color:var(--teks);box-sizing:border-box}",
      ".abLapis a.btn{display:inline-flex!important}",
      ".abLapis .btn.utama{background:var(--kpl);border-color:var(--kpl);color:#fff}",
      ".abLapis .btn.bahaya{background:none;border-color:var(--merah);color:var(--er)}",
      ".abLapis .btn.yakin{background:var(--merah);border-color:var(--merah);color:#fff}",
      ".abLapis .btn.ikon{width:48px;padding:0;font-size:18px}",
      ".abLapis button:disabled{opacity:.5}",
      ".abLapis .kartu h2{margin:0 0 10px;font-size:17px;font-weight:900;display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px}",
      ".abLapis .kartu h2 small{font-size:13px;font-weight:600;color:var(--redup)}",
      ".abLapis .abKosong{text-align:center;padding:26px 18px}.abLapis .abKosong b{display:block;font-size:17px;margin-bottom:4px}.abLapis .abKosong span{display:block;color:var(--redup);font-size:14px}",
      ".abLapis .loading{text-align:center;padding:22px 10px;color:var(--redup);font-size:14px}",
      ".abLapis .muted{color:var(--redup)}",
      ".abLapis .info{font-size:13.5px;line-height:1.5;color:var(--redup);margin:0 2px 12px}.abLapis .info b{color:var(--teks)}",
      ".abLapis .info.warn{background:rgba(240,160,32,.14);color:var(--teks);border-radius:14px;padding:11px 13px;margin:0 0 12px}",
      ".abLapis .angka{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:8px}",
      ".abLapis .angka div{background:var(--panel2);border-radius:16px;padding:10px 4px;text-align:center}",
      ".abLapis .angka b{display:block;font-size:27px;font-weight:900;line-height:1.1}.abLapis .angka span{font-size:12.5px;font-weight:700;color:var(--redup)}",
      ".abLapis .g{color:var(--ok)}.abLapis .a{color:var(--aw)}.abLapis .r{color:var(--er)}.abLapis .b{color:var(--bi)}",
      ".abLapis .abOrang{display:flex;align-items:center;gap:10px;min-height:58px;padding:8px 2px;border-top:1px solid var(--garis);box-sizing:border-box}",
      ".abLapis .abOrang .nm{flex:1;min-width:0}.abLapis .abOrang .nm b{display:block;font-size:15px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.abLapis .abOrang .nm span{font-size:12.5px;color:var(--redup)}",
      ".abLapis .abJam{text-align:right;font-size:14px;font-weight:700;white-space:nowrap}",
      "@media (min-width:900px){.abLapis .abDua{display:grid;grid-template-columns:1fr 1fr;column-gap:26px}}",
      ".abLapis .badge{display:inline-block;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:800;white-space:nowrap;background:var(--panel2);color:var(--redup)}",
      ".abLapis .Tepat,.abLapis .kb-hijau{background:rgba(34,179,94,.16);color:var(--ok)}.abLapis .Telat,.abLapis .kb-kuning{background:rgba(240,160,32,.18);color:var(--aw)}.abLapis .Belum,.abLapis .kb-merah{background:rgba(229,72,77,.15);color:var(--er)}.abLapis .kb-biru{background:rgba(30,136,229,.16);color:var(--bi)}",
      ".abLapis .chips{display:flex;flex-wrap:wrap;gap:6px}.abLapis .chip{white-space:normal;font-size:13px;padding:7px 12px;color:var(--teks);text-align:left}.abLapis button.chip{min-height:40px}",
      ".abLapis .chip.abAjuan{background:rgba(240,160,32,.18);color:var(--aw)}",
      ".abLapis .abWrap{overflow-x:auto;-webkit-overflow-scrolling:touch}",
      ".abLapis table{width:100%;border-collapse:collapse;font-size:14px}",
      ".abLapis th{color:var(--redup);padding:8px;text-align:left;font-size:12.5px;font-weight:700;white-space:nowrap}",
      ".abLapis td{padding:10px 8px;border-top:1px solid var(--garis)}",
      ".abLapis .sub{font-size:12.5px;color:var(--redup);font-weight:400}",
      ".abLapis .alat{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}",
      ".abLapis .palet{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;margin-bottom:6px;-webkit-overflow-scrolling:touch;scrollbar-width:none}.abLapis .palet::-webkit-scrollbar{display:none}",
      "@media (min-width:900px){.abLapis .palet{flex-wrap:wrap}}",
      ".abLapis .palet button{flex:none;min-height:46px;min-width:58px;padding:0 12px;border-radius:14px;border:2.5px solid transparent;font-weight:900;font-size:13.5px}",
      ".abLapis .palet button.on{border-color:var(--teks)}",
      ".abLapis .rwrap{overflow:auto;max-height:68vh;border-radius:16px;background:var(--panel);border:1px solid var(--garis);-webkit-overflow-scrolling:touch}",
      ".abLapis .rt{border-collapse:separate;border-spacing:0;width:max-content}",
      ".abLapis .rt th,.abLapis .rt td{padding:0;border:0;border-bottom:1px solid var(--garis);border-right:1px solid var(--garis);text-align:center}",
      ".abLapis .rt thead th{position:sticky;top:0;z-index:3;background:var(--panel2);height:46px;min-width:46px;font-size:14px;color:var(--teks);line-height:1.15}.abLapis .rt thead th small{display:block;font-size:11.5px;color:var(--redup);font-weight:600}",
      ".abLapis .rt thead th.mg,.abLapis .rt thead th.mg small{color:var(--er)}",
      ".abLapis .rt thead th.kini,.abLapis .rt thead th.kini small{background:var(--kpl);color:#fff}",
      ".abLapis .rt .nmc{position:sticky;left:0;z-index:2;background:var(--panel);text-align:left;min-width:122px;max-width:136px}",
      "@media (min-width:700px){.abLapis .rt .nmc{min-width:190px;max-width:210px}}",
      ".abLapis .rt thead .nmc{z-index:4;background:var(--panel2);padding:0 10px}",
      ".abLapis .rt td.nmc button,.abLapis .rt td.nmc div{width:100%;min-height:48px;background:none;text-align:left;padding:4px 10px;display:block;box-sizing:border-box;border-radius:0}",
      ".abLapis .rt td.nmc b{display:block;font-size:13px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.abLapis .rt td.nmc button b{color:var(--bi)}",
      ".abLapis .rt td.nmc span{display:block;font-size:11.5px;color:var(--redup);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".abLapis .rt td.sel{width:52px;min-width:52px;height:48px;font-size:11px;font-weight:900;letter-spacing:-.2px;user-select:none;-webkit-user-select:none}",
      ".abLapis .rt td.sel.bisa{cursor:pointer}.abLapis .rt td.sel.mati{background:var(--panel2)}",
      ".abLapis .rt td.sel.ubah{box-shadow:inset 0 0 0 3px var(--kuning)}",
      ".abLapis .rt td.kolKini:not(.ubah){box-shadow:inset 2px 0 0 var(--utama),inset -2px 0 0 var(--utama)}",
      ".abLapis .rt tr.nonaktif td{opacity:.45}",
      ".abLapis .kPAGI,.abLapis .kB{background:rgba(30,136,229,.16);color:var(--bi)}.abLapis .kSIANG{background:rgba(30,136,229,.07);color:var(--bi)}",
      ".abLapis .kMALAM,.abLapis .kPIKET,.abLapis .kS3{background:var(--tua);color:#fff}html[data-tema=\"gelap\"] .abLapis .kMALAM,html[data-tema=\"gelap\"] .abLapis .kS3{background:var(--tint2);color:var(--teks)}",
      ".abLapis .kA{background:rgba(34,179,94,.16);color:var(--ok)}",
      ".abLapis .kC,.abLapis .kIZIN,.abLapis .kCUTI,.abLapis .kSAKIT,.abLapis .kDINAS{background:rgba(240,160,32,.2);color:var(--aw)}",
      ".abLapis .kL,.abLapis .kLAIN{background:var(--panel2);color:var(--redup)}",
      ".abLapis .kKOSONG{background:none;color:var(--redup)}.abLapis .palet .kKOSONG{background:var(--panel);border-color:var(--garis)}.abLapis .palet .kKOSONG.on{border-color:var(--teks)}",
      ".abLapis .rt td.nmc span.tagUJ{display:inline-block;margin-left:4px}.abLapis .tagUJ{padding:0 6px;border-radius:6px;background:rgba(240,160,32,.2);color:var(--aw)!important;font-size:11px;font-weight:800}",
      ".abLapis .pilihArsip{margin-bottom:10px}",
      ".abLapis .lb{border-top:1px solid var(--garis);padding:13px 0}.abLapis .lb .baris1{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:15px}.abLapis .lb .dur{font-weight:900;color:var(--aw);white-space:nowrap}.abLapis .lb .ket{font-size:13px;color:var(--redup);margin-top:3px}",
      ".abLapis .maksi{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.abLapis .maksi .btn{flex:1 1 120px}",
      ".abLapis .bar{position:absolute;left:0;right:0;bottom:0;z-index:8;background:var(--panel);box-shadow:var(--bayang2);padding:10px 14px calc(10px + env(safe-area-inset-bottom));display:none}.abLapis .bar.tampil{display:block}",
      ".abLapis .bar .dlm{max-width:1092px;margin:0 auto;display:flex;gap:8px;align-items:center}.abLapis .bar .dlm span{flex:1;font-weight:800;font-size:14px}",
      ".abLapis .modal{position:absolute;inset:0;z-index:20;background:rgba(4,12,24,.55);display:none;align-items:flex-end;justify-content:center}.abLapis .modal.buka{display:flex}",
      ".abLapis .mbox{width:100%;max-width:560px;max-height:92%;overflow-y:auto;background:var(--panel);border-radius:24px 24px 0 0;padding:20px 18px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box}",
      "@media (min-width:700px){.abLapis .modal{align-items:center}.abLapis .mbox{border-radius:24px}}",
      ".abLapis .mbox h3{font-size:19px;font-weight:900;margin:0 0 10px}",
      ".abLapis .fld{margin-bottom:12px}.abLapis .fld label,.abLapis .pnG label{display:block;font-size:13.5px;font-weight:700;margin-bottom:5px}.abLapis .fld .bantu,.abLapis .pnG small{display:block;font-size:12.5px;font-weight:400;color:var(--redup);margin-top:4px}",
      ".abLapis .mpesan{min-height:20px;font-size:14px;font-weight:700;margin:4px 0;color:var(--er)}",
      ".abLapis .toast{position:absolute;left:50%;bottom:calc(92px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;width:max-content;max-width:calc(100% - 32px);box-sizing:border-box;background:var(--teks);color:var(--bg);padding:12px 16px;border-radius:14px;font-size:14px;font-weight:700;display:none;text-align:center}.abLapis .toast.tampil{display:block}",
      ".abLapis .expPilih{display:grid;gap:8px;margin-bottom:12px}.abLapis .expPilih label{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;min-height:56px;padding:9px 13px;border:1px solid var(--garis);border-radius:14px}.abLapis .expPilih label span{flex-basis:100%;padding-left:30px;font-size:13px;color:var(--redup)}.abLapis .expPilih input{width:20px;height:20px;margin:0;accent-color:var(--kpl)}",
      ".abLapis .expPrev{margin-top:12px;border:1px solid var(--garis);border-radius:14px;overflow:auto;max-height:52vh}.abLapis .expPrev img{display:block;width:100%;height:auto}",
      ".abLapis .pfFil{display:flex;gap:6px;overflow-x:auto;padding-bottom:10px;scrollbar-width:none}.abLapis .pfFil::-webkit-scrollbar{display:none}.abLapis .pfFil button{flex:none;min-height:44px;padding:0 14px;border-radius:99px;border:1px solid var(--garis);background:var(--panel);font-weight:800;font-size:13.5px}.abLapis .pfFil button.on{background:var(--kpl);border-color:var(--kpl);color:#fff}",
      ".abLapis .pf{border-top:1px solid var(--garis)}.abLapis .pf:first-of-type{border-top:0}.abLapis .pf>button{width:100%;display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:11px;align-items:center;padding:10px 0;text-align:left;min-height:68px;border-radius:0}",
      ".abLapis .pfN{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:18px;border:3px solid var(--garis);box-sizing:border-box}",
      ".abLapis .pf .nm b,.abLapis .pf .nm span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.abLapis .pf .nm b{font-size:15px;font-weight:800}.abLapis .pf .nm span{font-size:12.5px;color:var(--redup)}",
      ".abLapis .k-hijau{border-color:var(--hijau);color:var(--ok)}.abLapis .k-biru{border-color:var(--utama);color:var(--bi)}.abLapis .k-kuning{border-color:var(--kuning);color:var(--aw)}.abLapis .k-merah{border-color:var(--merah);color:var(--er)}.abLapis .k-abu{color:var(--redup)}",
      ".abLapis .pf .badge{max-width:108px;white-space:normal;text-align:center;line-height:1.25;border-radius:12px}",
      ".abLapis .pfD{display:none;padding:0 0 14px}.abLapis .pf.buka .pfD{display:block}",
      ".abLapis .pfR{padding:8px 0;border-top:1px solid var(--garis);font-size:14px}.abLapis .pfR:first-child{border-top:0}.abLapis .pfR .t{display:flex;justify-content:space-between;gap:8px}.abLapis .pfR .t span{font-weight:900;white-space:nowrap}.abLapis .pfR .t small{color:var(--redup);font-weight:600}.abLapis .pfR .v{font-size:12.5px;color:var(--redup);margin-top:2px}.abLapis .pfR.abu .t b{color:var(--redup);font-weight:600}",
      ".abLapis .pfA{padding:10px 13px;margin:0 0 10px;border-radius:16px;background:var(--panel2)}.abLapis .pfA h4{font-size:13.5px;font-weight:800;margin:0 0 4px}.abLapis .pfNilai{width:100%;margin:0 0 10px}",
      ".abLapis .pnG{display:grid;grid-template-columns:1fr 84px;gap:10px;align-items:center;margin-bottom:10px}.abLapis .pnH{font-size:14.5px;font-weight:900;margin:14px 0 8px}",
      ".abLapis .rPro{display:flex;width:100%;align-items:center;gap:12px;padding:14px 16px;margin-bottom:12px;border-radius:20px;background:var(--tint);color:var(--teks);text-align:left;min-height:64px}.abLapis .rPro b{display:block;font-size:15px;font-weight:800}.abLapis .rPro span{font-size:13px;color:var(--redup)}.abLapis .rPro i{margin-left:auto;font-style:normal;font-weight:800;color:var(--bi);white-space:nowrap}",
      ".abLapis .abKaki{display:flex;flex-wrap:wrap;gap:4px 18px;justify-content:center;margin-top:14px}.abLapis .abKaki button{min-height:44px;padding:0 8px;font-size:13.5px;font-weight:700;color:var(--bi)}",
      "@media (max-width:350px){.abLapis .angka b{font-size:22px}}",
      "@media (prefers-reduced-motion:reduce){.abLapis *{animation:none!important;transition:none!important}}"
    ].join('\n');
    document.head.appendChild(st);
  }
  window.WHL_ABSENAPP = { eksporRekap: function (CTX, sc) { buka(CTX, sc); }, /* hrd-export-absen-14des */ boleh: boleh, punyaUrl: punyaUrl, buka: buka, lupakan: lupakan, kembali: function () { if (!el) return false; el.querySelector('[data-ab="kembali"]').click(); return true; } };
})();
