/* WHL App — PERJALANAN DINAS di Kehadiran (perjalanan-dinas-9des, Hesti 9 Des 2026; Reza: "Tambahkan Perjalanan dinas ... langsung jadi pdf mentahnya ..
 * trus nanti bisa upload lagi lampiran yang sudah ada ttd nya (mintakan ttd ke adel dan bos steven manual)").
 * perdin-sambung-absen-13des (Reza 13 Des): bagian pengeluaran dibuang; HRD Terima / Tolak di "Daftar HRD"; diterima = tanggalnya otomatis tercatat di absensi.
 * Server: DASHBOARD PerjalananDinas.gs  pusatPerdin(token, aksi, data)  aksi awal|simpan|lampiran|lihat|batal|hrd|putus|ubahtgl|cabut|ulang.
 * Alur: isi form -> Buat PDF (dibuat di HP lewat lib/perdin-pdf.js, TTD kosong) -> TTD basah Adel + Pak Steven -> Unggah lampiran TTD.
 * Status: DRAF -> MENUNGGU TTD -> TTD DIUNGGAH -> DITERIMA / DITOLAK. Tombol keputusan hanya untuk peran hrd (server yang memeriksa), lainnya lihat saja.
 * Kartu tampil hanya kalau pusatPing memuat pusatPerdin (server sudah dipasang) dan bukan driver.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, FN = 'pusatPerdin';
  var CTX = null, lapisEl = null, lihatEl = null, TAB = 'form', AWAL = null, HRD = null, F = null, CID = '', sibuk = false, PESAN = '', galat = '', batalYakin = '', SIAPA = '', UNGGAH_ID = '', PIL = null, KERJA_ID = '', PAD = null, padEl = null, EKSPOR_ID = '', GAGAL = {}; /* perdin-ttd-app-17des */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function punya() { return !!(API && API.Pusat && API.Pusat.asli && API.Pusat.asli() && API.Pusat.punya(FN)); }
  function boleh(S) { S = S || sesi(); return !!(S && S.user && S.user.peran !== 'driver') && punya(); }
  function panggil(aksi, data, ms) { var S = sesi(); return API.Pusat.panggil(FN, [S && S.tokenPusat, aksi, data || null], ms || 45000); }
  function hariAntara(a, b) { var x = Date.parse(a + 'T00:00:00Z'), y = Date.parse((b || a) + 'T00:00:00Z'); return isFinite(x) && isFinite(y) ? Math.round((y - x) / 864e5) + 1 : 0; }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : '-'; }
  function cidBaru() { return 'PD' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function cekSiapa() { var S = sesi(), k = S && S.user ? String(S.user.nrp || S.user.id || '') : ''; if (k !== SIAPA) { SIAPA = k; AWAL = null; HRD = null; F = null; CID = ''; GAGAL = {}; tutupPad(); } }

  /* ---------- pustaka PDF dimuat saat perlu (dari <template id="muatNanti">, ?v= sidik ikut buat-pwa) ---------- */
  var JANJI_LIB = null;
  function muatLib() {
    if (window.WHL_PDN_PDF) return Promise.resolve(window.WHL_PDN_PDF);
    if (JANJI_LIB) return JANJI_LIB;
    var src = 'lib/perdin-pdf.js?v=' + encodeURIComponent((window.WHL_KONFIG || {}).VERSI || '1');
    try { var t = document.getElementById('muatNanti'), isi = t && (t.content || t), s0 = isi && isi.querySelector('script[src^="lib/perdin-pdf.js"]'); if (s0) src = s0.getAttribute('src'); } catch (e) { /* pakai bawaan */ }
    JANJI_LIB = new Promise(function (ok, gagal) {
      var s = document.createElement('script'); s.src = src; s.async = false;
      s.onload = function () { window.WHL_PDN_PDF ? ok(window.WHL_PDN_PDF) : gagal(new Error('Pustaka PDF belum siap.')); };
      s.onerror = function () { JANJI_LIB = null; try { s.remove(); } catch (e) { /* */ } gagal(new Error('Pustaka PDF gagal dimuat. Cek internet lalu coba lagi.')); };
      document.body.appendChild(s);
    });
    return JANJI_LIB;
  }
  function bukaPdf(d) { return bukaPdfJanji(d).catch(function (e) { roti((e && e.message) || 'PDF gagal dibuat.'); }); }
  function bukaPdfJanji(d) { /* perdin-ttd-app-17des: gagal diteruskan ke pemanggil supaya pesannya menetap */
    return muatLib().then(function (L) {
      var nama = 'Perjalanan-Dinas-' + String(d.nama || '').replace(/[^A-Za-z0-9]+/g, '-').slice(0, 30) + '-' + (d.id || 'draf') + (d.belum ? '-PRATINJAU' : '') + '.pdf';
      var b64 = L.keB64(L.pdf(d));
      if (window.WHL_BERKAS) return window.WHL_BERKAS.buka(nama, b64, 'application/pdf');
      var a = document.createElement('a'); a.href = 'data:application/pdf;base64,' + b64; a.download = nama; document.body.appendChild(a); a.click(); a.remove();
    });
  }

  /* ---------- gaya (pakai kelas bersama izin: kartu, notaForm, isian, lb, tUtama, tKecil, segmen) ---------- */
  function gaya() {
    if (document.getElementById('pdGaya')) return; var st = document.createElement('style'); st.id = 'pdGaya';
    st.textContent = '.pdLapis .ksnIsi{padding-bottom:44px}#pdPesan:empty{min-height:0;margin:14px 0 0}.pdSeg{grid-template-columns:repeat(var(--n,2),1fr);margin:10px 0 12px}.pdSeg button{font-size:13px;padding:0 4px;white-space:normal;line-height:1.15}'
      + '.pdDiri{background:var(--panel2);border-radius:14px;padding:10px 12px;font-size:13px;line-height:1.55;margin-bottom:6px}.pdDiri b{color:var(--teks)}.pdDiri span{color:var(--redup)}'
      + '.pdDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}.pdDua input{width:100%;min-width:0;box-sizing:border-box}'
      + '.pdPil{background:var(--panel2);border-radius:14px;padding:10px 12px;margin-top:8px;font-size:13px;line-height:1.5}.pdPil>b{font-size:13.5px}.pdPil .pdDua{margin-top:6px}.pdPil .isian{padding-left:8px;padding-right:4px}.pdPil .pdTombol button{background:var(--panel)}.pdPil .pdTombol .utama{background:var(--utama)}'
      + '.pdKet{font-size:12.5px;color:var(--redup);line-height:1.5;margin:6px 2px 0}.pdItem{padding:12px 2px}.pdItem+.pdItem{border-top:1px solid var(--garis)}.pdItem b{font-size:14.5px}'
      + '.pdTombol{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.pdTombol button,.pdTombol label{flex:1 1 30%;margin:0;min-height:40px;display:flex;align-items:center;justify-content:center;border-radius:12px;font-size:12.5px;font-weight:800;background:var(--panel2);color:var(--teks);cursor:pointer;text-align:center;padding:0 6px}'
      + '.pdTombol .utama{background:var(--utama);color:#fff}.pdTombol .merah{color:var(--tMerah,#c62828)}.pdKosong{text-align:center;padding:22px 12px;color:var(--redup);font-size:13.5px}'
      + '.pdLihat{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.88);display:flex;flex-direction:column}.pdLihat .bar{display:flex;justify-content:flex-end;padding:calc(10px + env(safe-area-inset-top)) 12px 8px}.pdLihat .bar button{min-height:44px;min-width:88px;border-radius:12px;background:#fff;color:#0b1a3a;font-weight:800;border:0}.pdLihat .gb{flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;padding:8px}.pdLihat img{max-width:100%;max-height:100%;object-fit:contain;background:#fff}'
      + '.pdKanvas{position:relative;background:#fff;border:1.5px dashed #9aa3b5;border-radius:14px;height:230px;margin:10px 0 4px;touch-action:none;overflow:hidden}.pdKanvas canvas{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none;cursor:crosshair}'
      + '.pdKanvas .gr{position:absolute;left:18px;right:18px;bottom:54px;border-bottom:1px solid #b9c0cc;pointer-events:none}.pdKanvas .hint{position:absolute;left:0;right:0;top:42%;text-align:center;color:#8a93a6;font-size:14px;pointer-events:none}.pdKanvas.ada .hint{display:none}'
      + '.pdPad .pdTombol button:disabled{opacity:.45}#pdPadPesan:empty{min-height:0;margin:0}'; /* perdin-ttd-app-17des */
    document.head.appendChild(st);
  }
  function chip(s) { return s === 'DITERIMA' ? '<span class="chip hijau">Diterima</span>' : s === 'DITOLAK' ? '<span class="chip merah">Ditolak</span>' : s === 'DIBATALKAN' ? '<span class="chip merah">Dibatalkan</span>' : s === 'TTD DIUNGGAH' ? '<span class="chip kuning">Menunggu HRD</span>' : s === 'MENUNGGU TTD' ? '<span class="chip kuning">Menunggu TTD</span>' : s === 'DRAF' ? '<span class="chip">Draf</span>' : '<span class="chip merah">' + esc(s || '-') + '</span>'; }

  /* ---------- kartu di Kehadiran (dipanggil app.js gambarAbsen; kartuHadir = fungsi kartu yang sama dengan Izin/Lembur) ---------- */
  function kartuHtml(kartuHadir) {
    cekSiapa(); if (!AWAL && !MUAT_AWAL) muatAwal(false);
    var L = (AWAL && AWAL.list) || [], tunggu = L.filter(function (x) { return x.status === 'MENUNGGU TTD' || x.status === 'DITOLAK'; }).length, putus = (AWAL && AWAL.perluPutus) || 0;
    var tombol = '<div class="hdTombol"><button type="button" class="tUtama" data-pd-buka="form">Buat formulir</button><button type="button" class="tKecil" data-pd-buka="saya">Riwayat saya' + (tunggu ? ' (' + tunggu + ')' : '') + '</button></div>'
      + (AWAL && AWAL.bolehHrd ? '<div class="hdTombol" style="margin-top:8px"><button type="button" class="tKecil" data-pd-buka="hrd">Daftar perjalanan dinas (HRD)' + (putus ? ' · ' + putus + ' menunggu' : '') + '</button></div>' : '');
    var fitur = ttdApp() ? ['Isi formulir lalu <b>tanda tangan langsung di layar HP</b>, tanpa cetak.', 'Diverifikasi <b>Adel (HRD)</b> di App.', 'Sesudah diverifikasi: <b>Export PDF</b> ber-TTD untuk diteruskan ke Pak Steven, bisa di-export ulang dari Riwayat. Tanggalnya tercatat di absensi, <b>tidak perlu absen</b>.'] : ['Isi formulir, tekan <b>Buat PDF</b>: PDF siap cetak dengan kolom TTD kosong.', 'Minta TTD <b>Adel (HRD)</b> dan <b>Pak Steven</b>, lalu unggah foto / PDF yang sudah ber-TTD.', 'Sesudah diterima HRD, tanggalnya otomatis tercatat di absensi: <b>tidak perlu absen</b>.'];
    if (typeof kartuHadir === 'function') return kartuHadir('peta', 'Perjalanan Dinas', (ttdApp() ? 'Formulir perjalanan dinas, TTD di App, PDF terverifikasi HRD.' : 'Formulir perjalanan dinas jadi PDF, TTD manual.'), fitur, tombol);
    return '<div class="kartu"><b>Perjalanan Dinas</b>' + tombol + '</div>';
  }
  var MUAT_AWAL = false;
  function muatAwal(gambar) {
    MUAT_AWAL = true;
    return panggil('awal', null, 30000).then(function (h) {
      MUAT_AWAL = false;
      if (h && h.login === false) { galat = 'Sesi habis. Keluar lalu masuk lagi.'; if (lapisEl) lapis(); return; }
      if (!h || h.ok === false) { galat = (h && h.pesan) || 'Perjalanan dinas belum bisa dimuat.'; if (lapisEl) lapis(); return; }
      var lama = AWAL; AWAL = h; galat = '';
      if (lapisEl) lapis(); else if (gambar !== false || (!lama && h.bolehHrd)) { if (CTX && CTX.perbarui) CTX.perbarui(); }
    }, function (e) { MUAT_AWAL = false; galat = (e && e.message) || 'Tidak tersambung.'; if (lapisEl) lapis(); });
  }

  /* ---------- lapis ---------- */
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis pdLapis'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('input', ketik);
    }
    var g = lapisEl.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0;
    var T = [['form', F && F.id ? 'Ubah ' + esc(F.id.slice(-4)) : 'Isi formulir'], ['saya', 'Riwayat saya']]; if (AWAL && AWAL.bolehHrd) T.push(['hrd', 'Daftar HRD']);
    var seg = '<div class="segmen pdSeg" style="--n:' + T.length + '">' + T.map(function (t) { return '<button type="button" data-p="tab:' + t[0] + '" class="' + (TAB === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    var isi = galat && !AWAL ? '<div class="kartu pdKosong">' + esc(galat) + '<br><button type="button" class="tKecil" data-p="ulang" style="margin-top:10px">Coba lagi</button></div>'
      : !AWAL ? '<div class="kartu pdKosong"><span class="putar"></span> Memuat…</div>'
      : AWAL.nyala === false ? '<div class="kartu pdKosong">' + esc(AWAL.pesan || 'Perjalanan dinas belum dibuka.') + '</div>'
      : TAB === 'hrd' ? isiHrd() : TAB === 'saya' ? isiSaya() : isiForm();
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-p="tutup" aria-label="Kembali">‹</button><div class="nm">Kehadiran<b>Perjalanan Dinas</b></div></div><div class="ksnIsi">' + seg + isi + '</div>';
    var g2 = lapisEl.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
  }
  function tutup() { tutupLihat(); if (!lapisEl) return false; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); return true; }

  /* ---------- FORM ---------- */
  function formKosong() {
    var hi = (AWAL && AWAL.hariIni) || new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    return { id: '', tujuan: '', mulai: hi, selesai: hi, kota: (AWAL && AWAL.kota) || 'Tangerang', tglSurat: hi };
  }
  function dariData(d) { return { id: d.id, tujuan: d.tujuan, mulai: d.mulai, selesai: d.selesai, kota: d.kota || 'Tangerang', tglSurat: d.tglSurat || '' }; }
  function isiForm() {
    if (!F) F = formKosong();
    var s = AWAL.saya || {}, n = hariAntara(F.mulai, F.selesai);
    var h = '<div class="kartu notaForm"><div class="pdDiri"><b>' + esc(s.nama || '-') + '</b><br><span>Employee ID</span> ' + esc(s.empId || '-') + ' · <span>Jabatan</span> ' + esc(s.jabatan || '-') + ' · <span>Divisi</span> ' + esc(s.divisi || '-') + '</div>'
      + '<div class="pdKet" style="margin:0 2px 8px">Terisi otomatis dari data karyawan. Salah? Hubungi HRD.</div>';
    h += '<label class="lb">Tujuan perjalanan dinas <i class="wajib">wajib</i></label><input class="isian" data-f="tujuan" maxlength="150" value="' + esc(F.tujuan) + '" placeholder="mis. Rapat di HO Tangerang">';
    h += '<div class="pdDua"><div><label class="lb">Mulai tgl</label><input class="isian" type="date" data-f="mulai" value="' + esc(F.mulai) + '"></div><div><label class="lb">s/d</label><input class="isian" type="date" data-f="selesai" value="' + esc(F.selesai) + '"></div></div>'
      + '<div class="pdKet">' + (n > 0 ? '<b>' + n + ' hari</b>' : 'Tanggal s/d tidak boleh sebelum tanggal mulai.') + '</div>';
    h += '<div class="pdDua"><div><label class="lb">Kota</label><input class="isian" data-f="kota" maxlength="40" value="' + esc(F.kota) + '"></div><div><label class="lb">Tanggal surat</label><input class="isian" type="date" data-f="tglSurat" value="' + esc(F.tglSurat) + '"></div></div>';
    if (ttdApp()) return h + formTtdHtml(); /* perdin-ttd-app-17des */
    h += '<div class="pesan" id="pdPesan">' + esc(PESAN) + '</div>'
      + '<button type="button" class="tUtama" data-p="pdf"' + (sibuk ? ' disabled' : '') + '>' + (sibuk ? '<span class="putar"></span> Menyimpan…' : 'Buat PDF') + '</button>'
      + '<button type="button" class="tKecil" data-p="draf" style="width:100%;margin-top:8px"' + (sibuk ? ' disabled' : '') + '>Simpan draf dulu</button>'
      + '<div class="pdKet" style="text-align:center;margin-top:8px">PDF dicetak, lalu minta TTD <b>' + esc((AWAL.pemeriksa || {}).nama || 'Adella RP') + '</b> (diperiksa) dan <b>' + esc((AWAL.penyetuju || {}).nama || 'Steven Salim') + '</b> (disetujui). Sesudah itu unggah hasil TTD di Riwayat saya dan tunggu diterima HRD.</div></div>';
    return h;
  }
  function pesan(t) { PESAN = t || ''; var p = document.getElementById('pdPesan'); if (p) p.textContent = PESAN; }
  function ketik(ev) {
    var e = ev.target; if (!F || !e.getAttribute) return;
    var f = e.getAttribute('data-f'); if (f && f !== 'mulai' && f !== 'selesai' && f !== 'tglSurat') F[f] = e.value;
  }
  function ubah(ev) {
    var e = ev.target; if (!e.getAttribute) return;
    var u = e.getAttribute('data-unggah'); if (u) { unggah(u, e); return; }
    var pt = e.getAttribute('data-t'); if (pt && PIL) { PIL[pt] = e.value; if (pt === 'mulai' && PIL.selesai < PIL.mulai) { PIL.selesai = PIL.mulai; lapis(); } return; }
    if (!F) return;
    var f = e.getAttribute('data-f');
    if (f === 'mulai' || f === 'selesai' || f === 'tglSurat') {
      F[f] = e.value; if (f === 'mulai' && F.selesai < F.mulai) F.selesai = F.mulai;
      lapis(); return;
    }
  }
  function periksa() {
    if (String(F.tujuan || '').trim().length < 3) return 'Isi tujuan perjalanan dinas.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(F.mulai)) return 'Isi tanggal mulai.';
    if (hariAntara(F.mulai, F.selesai) < 1) return 'Tanggal s/d tidak boleh sebelum tanggal mulai.';
    return '';
  }
  function simpan(final) {
    var s = periksa(); if (s) { pesan(s); if (R.bunyi) R.bunyi('gagal'); return; }
    if (!CID) CID = cidBaru();
    var d = { cid: CID, id: F.id || '', final: !!final, tujuan: F.tujuan, mulai: F.mulai, selesai: F.selesai, kota: F.kota, tglSurat: F.tglSurat };
    sibuk = true; lapis();
    panggil('simpan', d, 60000).then(function (h) {
      sibuk = false;
      if (h && h.login === false) { pesan('Sesi habis. Keluar lalu masuk lagi.'); lapis(); return; }
      if (!h || !h.ok) { lapis(); pesan((h && h.pesan) || 'Belum tersimpan.'); return; }
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Tersimpan.');
      if (final) { F = null; CID = ''; PESAN = ''; TAB = 'saya'; bukaPdf(h.data); } else { F.id = h.id; }
      muatAwal(); lapis();
    }, function (e) { sibuk = false; lapis(); pesan('Belum tersimpan: ' + ((e && e.message) || 'cek sinyal') + '. Ketuk lagi (tidak akan dobel).'); });
  }

  /* ---------- RIWAYAT SAYA ---------- */
  /* perdin-sambung-absen-13des */
  /** Keterangan keputusan HRD + keadaan absensi di bawah tiap pengajuan. */
  function ketPutus(x, hrd) {
    var a = x.absen, k = '', w = esc(x.oleh) + ' ' + tgl(x.waktuPutus) + ' ' + esc(String(x.waktuPutus || '').slice(11, 16));
    if (x.status === 'DITERIMA') k = 'Diterima ' + w + '.' + (hrd ? '' : ' Tanggal ini tercatat perjalanan dinas di absensi, tidak perlu absen.');
    else if (x.status === 'DITOLAK') k = 'Ditolak ' + w + ': <b>' + esc(x.alasan) + '</b>.' + (hrd ? '' : ' Perbaiki, lalu unggah lagi.');
    else if (x.status === 'DIBATALKAN') k = 'Dibatalkan ' + w + ': <b>' + esc(x.alasan) + '</b>.';
    else if (x.status === 'TTD DIUNGGAH' && !hrd) k = 'Menunggu diterima ' + (x.pemutus === 'FANZA' ? 'Fanza' : 'HRD') + '.';
    if (k && a && (a.status !== 'BERES' || a.catatan)) k += '<br>' + (a.status === 'BERES' ? 'Catatan absensi: ' : 'Absensi belum lengkap: ') + esc(a.catatan || 'belum tercatat') + '.';
    return k ? '<div class="pdKet" style="margin:4px 0 0">' + k + '</div>' : '';
  }
  function tb(p, teks, kls) { return '<button type="button" data-p="' + esc(p) + '"' + (kls ? ' class="' + kls + '"' : '') + '>' + teks + '</button>'; }
  /** Tombol keputusan (hak per pengajuan dari server: HRD, atau Fanza untuk perdin milik HRD). */
  function putusHtml(x) {
    if (!HRD) return '';
    var belum = !!x.absen && x.absen.status !== 'BERES', perlu = x.status === 'TTD DIUNGGAH' || x.status === 'DITERIMA' || belum; if (!perlu) return '';
    if (!x.bisaPutus) return x.sendiri || x.pemutus === 'FANZA' ? '<div class="pdKet" style="margin:6px 0 0">' + (x.sendiri ? 'Ini perjalanan dinasmu sendiri, ' : 'Perjalanan dinas HRD, ') + (x.pemutus === 'FANZA' ? 'diputuskan Fanza.' : 'diputuskan HRD.') + '</div>' : '';
    if (KERJA_ID === x.id) return '<div class="pdTombol"><button type="button" disabled><span class="putar"></span> Menyimpan…</button></div>';
    var P = PIL && PIL.id === x.id ? PIL : null, tutupP = tb('tutupPil', 'Tutup');
    if (P && P.aksi === 'bentrok') return '<div class="pdPil"><b>' + esc(P.pesan) + '</b><div class="pdTombol">' + tutupP + tb('lanjut:' + x.id, 'Tetap terima', 'utama') + '</div></div>';
    if (P && P.aksi === 'tgl') return '<div class="pdPil"><b>Tanggal yang benar</b><div class="pdDua"><input class="isian" type="date" data-t="mulai" aria-label="Mulai" value="' + esc(P.mulai) + '"><input class="isian" type="date" data-t="selesai" aria-label="Sampai" value="' + esc(P.selesai) + '"></div><div class="pdKet">Absensi tanggal lama dikembalikan, tanggal baru dicatat.</div><div class="pdTombol">' + tutupP + tb('simpanTgl:' + x.id, 'Simpan tanggal', 'utama') + '</div></div>';
    if (P) return '<div class="pdPil"><b>' + (P.aksi === 'tolak' ? 'Kenapa ditolak?' : 'Kenapa dibatalkan?') + '</b><div class="pdTombol">' + ((P.aksi === 'tolak' ? HRD.alasanTolak : HRD.alasanBatal) || []).map(function (a, i) { return tb('alasan:' + i, esc(a), 'merah'); }).join('') + tutupP + '</div></div>';
    var h = '';
    if (x.status === 'TTD DIUNGGAH') h = tb('terima:' + x.id, batalYakin === 'T' + x.id ? 'Ketuk lagi untuk terima' : 'Terima', 'utama') + tb('pil:tolak:' + x.id, 'Tolak', 'merah');
    if (belum || (x.absen && /tutup buku/.test(x.absen.catatan))) h += tb('ulangAbsen:' + x.id, 'Ulangi catat absensi', 'utama');
    if (x.status === 'DITERIMA') h += tb('pil:tgl:' + x.id, 'Ubah tanggal') + tb('pil:cabut:' + x.id, 'Batalkan', 'merah');
    return '<div class="pdTombol">' + h + '</div>';
  }
  function putus(aksi, data) {
    if (KERJA_ID) return; KERJA_ID = data.id; var P0 = PIL; PIL = null; lapis();
    panggil(aksi, data, 90000).then(function (h) {
      KERJA_ID = '';
      if (h && h.bentrok) { PIL = { id: data.id, aksi: 'bentrok', pesan: h.pesan, fn: aksi, data: data }; lapis(); return; }
      if (!h || !h.ok) { PIL = P0; roti((h && h.pesan) || 'Belum tersimpan.'); lapis(); return; }
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Tersimpan.');
      if (h.data && HRD && HRD.list) HRD.list = HRD.list.map(function (y) { return y.id === h.id ? h.data : y; });
      if (AWAL && aksi === 'putus' && !h.dobel && AWAL.perluPutus) AWAL.perluPutus--;
      lapis();
    }, function (e) { KERJA_ID = ''; PIL = P0; roti('Belum pasti tersimpan: ' + ((e && e.message) || 'cek sinyal') + '. Ketuk lagi, tidak akan dobel.'); lapis(); });
  }
  function itemHtml(x, hrd) {
    var h = '<div class="pdItem"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><b>' + esc(hrd ? x.nama : x.tujuan) + '</b>' + chip(x.status) + '</div>'
      + '<div class="pdKet" style="margin:2px 0 0">' + (hrd ? esc(x.jabatan) + ' · ' + esc(x.tujuan) + '<br>' : '') + tgl(x.mulai) + ' s/d ' + tgl(x.selesai) + ' · ' + hariAntara(x.mulai, x.selesai) + ' hari<br><span style="font-size:11.5px">' + esc(x.id) + (x.lampiranDiunggah ? ' · TTD diunggah ' + esc(x.lampiranDiunggah.slice(0, 16)) : '') + '</span></div>' + ketPutus(x, hrd) + '<div class="pdTombol">';
    if (ttdApp()) h += tombolPdf(x); else if (x.status !== 'DRAF') h += '<button type="button" data-p="pdf1:' + esc(x.id) + '">PDF mentah</button>';
    if (x.adaLampiran) h += '<button type="button" data-p="lihat:' + esc(x.id) + '">Lihat TTD</button>';
    if (!hrd) {
      var buka = x.status === 'DRAF' || x.status === 'MENUNGGU TTD' || x.status === 'DITOLAK';
      if (buka) h += '<button type="button" data-p="ubah:' + esc(x.id) + '">' + (x.status === 'DRAF' ? 'Lanjut isi' : 'Ubah') + '</button>';
      if (ttdApp()) h += tombolTtd(x); else if (x.status === 'MENUNGGU TTD' || x.status === 'TTD DIUNGGAH' || x.status === 'DITOLAK') h += UNGGAH_ID === x.id ? '<button type="button" disabled><span class="putar"></span> Mengunggah…</button>' : '<label class="utama">' + (x.adaLampiran ? 'Ganti foto TTD' : 'Unggah foto TTD') + '<input type="file" accept="image/*" data-unggah="' + esc(x.id) + '" hidden></label><label class="utama">PDF ber-TTD<input type="file" accept="application/pdf" data-unggah="' + esc(x.id) + '" hidden></label>';
      if (buka) h += '<button type="button" class="merah" data-p="batal:' + esc(x.id) + '">' + (batalYakin === x.id ? 'Ketuk lagi untuk batal' : 'Batalkan') + '</button>';
    }
    return h + '</div>' + (GAGAL[x.id] ? '<div class="pesan" style="margin:6px 0 0">' + esc(GAGAL[x.id]) + '</div>' : '')
      + (ttdApp() && x.status === 'DITERIMA' && !hrd ? '<div class="pdKet" style="margin:4px 0 0">PDF sudah ber-TTD dan terverifikasi: teruskan ke ' + esc(((AWAL && AWAL.penyetuju) || {}).nama || 'Steven Salim') + '. Bisa di-export ulang kapan saja.</div>' : '') + (hrd ? putusHtml(x) : '') + '</div>';
  }
  function isiSaya() {
    var L = AWAL.list || [];
    return L.length ? '<div class="kartu">' + L.map(function (x) { return itemHtml(x, false); }).join('') + '</div><div class="pdKet" style="margin:8px 4px">Ubah sesudah PDF dibuat = cetak PDF baru lagi. Sesudah TTD diunggah, data terkunci. Tanggal berubah sesudah diterima? Hubungi HRD.</div>'
      : '<div class="kartu pdKosong">Belum ada formulir perjalanan dinas.<br><button type="button" class="tKecil" data-p="tab:form" style="margin-top:10px">Isi formulir</button></div>';
  }
  /* ---------- DAFTAR HRD ---------- */
  function isiHrd() {
    if (!HRD) { panggil('hrd', null, 45000).then(function (h) { HRD = h && h.ok ? h : { ok: false, list: [], pesan: (h && h.pesan) || 'Gagal memuat.' }; if (lapisEl && TAB === 'hrd') lapis(); }, function (e) { HRD = { ok: false, list: [], pesan: (e && e.message) || 'Gagal memuat.' }; if (lapisEl) lapis(); }); HRD = { muat: true, list: [] }; }
    if (HRD.muat) return '<div class="kartu pdKosong"><span class="putar"></span> Memuat daftar…</div>';
    if (HRD.ok === false) return '<div class="kartu pdKosong">' + esc(HRD.pesan) + '<br><button type="button" class="tKecil" data-p="ulangHrd" style="margin-top:10px">Coba lagi</button></div>';
    var k = {}; HRD.list.forEach(function (x) { var g = x.status === 'MENUNGGU TTD' ? 'tunggu' : x.status === 'TTD DIUNGGAH' ? 'ttd' : x.status === 'DITERIMA' ? 'terima' : 'lain'; k[g] = (k[g] || 0) + 1; }); /* dihitung dari daftar: ikut berubah sesudah Terima / Tolak */
    var h = '<div class="izRingkas" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;text-align:center"><div class="kartu" style="margin:0;padding:8px"><small>Menunggu TTD</small><br><b>' + (k.tunggu || 0) + '</b></div><div class="kartu" style="margin:0;padding:8px"><small>Menunggu HRD</small><br><b>' + (k.ttd || 0) + '</b></div><div class="kartu" style="margin:0;padding:8px"><small>Diterima</small><br><b>' + (k.terima || 0) + '</b></div></div>';
    return h + (HRD.list.length ? '<div class="kartu">' + HRD.list.map(function (x) { return itemHtml(x, true); }).join('') + '</div>' : '<div class="kartu pdKosong">Belum ada pengajuan.</div>') + '<div style="text-align:center"><button type="button" class="tKecil" data-p="ulangHrd" style="margin-top:8px">Muat ulang</button></div>';
  }
  function cari(id) { return ((AWAL && AWAL.list) || []).concat((HRD && HRD.list) || []).filter(function (x) { return x.id === id; })[0]; }

  /* ---------- lampiran ---------- */
  function kompres(file) {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { var w = img.naturalWidth, hh = img.naturalHeight, sk = Math.min(1, 1800 / Math.max(w, hh)), q = 0.8, d = '';
        for (var i = 0; i < 6; i++) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(hh * sk)); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', q); if (d.length <= 1400000) break; if (q > 0.55) q -= 0.1; else sk *= 0.85; }
        URL.revokeObjectURL(url); ok(d); };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibaca.')); };
      img.src = url;
    });
  }
  function bacaPdf(file) { return new Promise(function (ok, gagal) { if (file.size > 5 * 1048576) { gagal(new Error('PDF lebih dari 5 MB.')); return; } var r = new FileReader(); r.onload = function () { ok(String(r.result || '').replace(/^data:[^;,]*;base64,/, 'data:application/pdf;base64,')); }; r.onerror = function () { gagal(new Error('PDF tidak bisa dibaca.')); }; r.readAsDataURL(file); }); }
  function unggah(id, el) {
    var bk = el.files && el.files[0]; el.value = ''; if (!bk || UNGGAH_ID) return;
    var pdf = /pdf/i.test(bk.type) || /\.pdf$/i.test(bk.name || ''); UNGGAH_ID = id; lapis();
    (pdf ? bacaPdf(bk) : kompres(bk)).then(function (d) { return panggil('lampiran', { id: id, file: d }, 120000); }).then(function (h) {
      UNGGAH_ID = ''; if (!h || !h.ok) { roti((h && h.pesan) || 'Lampiran belum tersimpan.'); lapis(); return; }
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Lampiran TTD tersimpan.'); HRD = null; muatAwal();
    }, function (e) { UNGGAH_ID = ''; roti('Lampiran gagal: ' + ((e && e.message) || 'cek sinyal')); lapis(); });
  }
  function tutupLihat() { if (lihatEl) { lihatEl.remove(); lihatEl = null; return true; } return false; }
  function lihat(id) {
    roti('Membuka lampiran…');
    panggil('lihat', { id: id, berkas: true }, 90000).then(function (h) {
      if (!h || !h.ok || !h.src) { roti((h && h.pesan) || 'Lampiran gagal dibuka.'); return; }
      if (h.pdf) { var b64 = h.src.replace(/^data:[^,]*,/, ''); if (window.WHL_BERKAS) window.WHL_BERKAS.buka('TTD-' + id + '.pdf', b64, 'application/pdf'); return; }
      tutupLihat(); lihatEl = document.createElement('div'); lihatEl.className = 'pdLihat lapis tampil';
      lihatEl.innerHTML = '<div class="bar ksnKp"><button type="button" class="kb" data-tutup>Tutup</button></div><div class="gb"><img alt="Lampiran TTD"></div>'; document.body.appendChild(lihatEl);
      lihatEl.querySelector('img').src = h.src; lihatEl.addEventListener('click', function (ev) { if (ev.target.closest('[data-tutup]') || ev.target === lihatEl) tutupLihat(); });
    }, function (e) { roti((e && e.message) || 'Lampiran gagal dibuka.'); });
  }

  /* ---------- perdin-ttd-app-17des (Hesti 17 Des 2026): TTD di App + Export PDF terverifikasi + export ulang dari riwayat ----------
   * Reza: "perdin itu langsung ttd di app saja, terus adel verifikasi ... kasih lah export pdf nya yg sdh di ttd dan diverifikasi adel,
   *        agar dia bisa teruskan ke direktur steven, sama riwayat simpan dan bisa export kembali".
   * Server lama (tanpa AWAL.ttd) = alur lama (Buat PDF + unggah foto TTD) tetap dipakai, jadi urutan pasang web/server aman. */
  function ttdApp() { return !!(AWAL && AWAL.ttd); }
  function tombolTtd(x) {
    if (x.status === 'MENUNGGU TTD' || x.status === 'DITOLAK') return '<button type="button" class="utama" data-p="ttd:' + esc(x.id) + '">Tanda tangan di App</button>';
    if (x.status === 'TTD DIUNGGAH') return '<button type="button" data-p="ttd:' + esc(x.id) + '">Ulangi tanda tangan</button>';
    return '';
  }
  function tombolPdf(x) {
    if (x.status === 'DRAF') return '';
    var on = x.status === 'DITERIMA', k = on ? ' class="utama"' : '';
    if (EKSPOR_ID === x.id) return '<button type="button"' + k + ' disabled><span class="putar"></span> Menyiapkan PDF…</button>';
    return '<button type="button"' + k + ' data-p="ekspor:' + esc(x.id) + '">' + (on ? 'Export PDF' : 'Pratinjau PDF') + '</button>';
  }
  function formTtdHtml() {
    return '<div class="pesan" id="pdPesan">' + esc(PESAN) + '</div>'
      + '<button type="button" class="tUtama" data-p="kirimTtd"' + (sibuk ? ' disabled' : '') + '>Tanda tangan &amp; kirim</button>'
      + '<button type="button" class="tKecil" data-p="draf" style="width:100%;margin-top:8px"' + (sibuk ? ' disabled' : '') + '>' + (sibuk ? '<span class="putar"></span> Menyimpan…' : 'Simpan draf dulu') + '</button>'
      + '<div class="pdKet" style="text-align:center;margin-top:8px">Tanda tangan langsung di layar HP, tanpa cetak. Sesudah itu diverifikasi <b>' + esc((AWAL.pemeriksa || {}).nama || 'Adella RP') + '</b> (HRD) di App. Yang sudah diverifikasi bisa di-<b>Export PDF</b> dari Riwayat saya untuk diteruskan ke <b>' + esc((AWAL.penyetuju || {}).nama || 'Steven Salim') + '</b>.</div></div>';
  }
  /* kotak TTD: garis disimpan dalam angka 0..1 terhadap kotak, jadi tetap utuh saat layar diputar */
  function tutupPad() { if (!padEl) return false; var d = padEl; padEl = null; PAD = null; d.remove(); return true; }
  function bukaPad(id) {
    tutupPad(); var x = id ? cari(id) : null; if (id && !x) return; if (!id && !F) return;
    PAD = { id: id || '', garis: [], sibuk: false, pesan: '' };
    var nm = (AWAL && AWAL.saya && AWAL.saya.nama) || '', tj = x ? x.tujuan : F.tujuan, a = x ? x.mulai : F.mulai, b = x ? x.selesai : F.selesai;
    padEl = document.createElement('div'); padEl.className = 'lapis ksnLapis pdLapis pdPad';
    padEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-q="tutup" aria-label="Kembali">‹</button><div class="nm">Perjalanan Dinas<b>Tanda tangan</b></div></div><div class="ksnIsi"><div class="kartu notaForm">'
      + '<div class="pdDiri"><b>' + esc(nm) + '</b><br>' + esc(tj) + '<br><span>' + tgl(a) + ' s/d ' + tgl(b) + ' · ' + hariAntara(a, b) + ' hari</span></div>'
      + '<div class="pdKet" style="margin:0 2px">Tanda tangan dengan jari di kotak putih. Salah? Ketuk <b>Urungkan</b> (coretan terakhir) atau <b>Hapus</b> (semua), lalu ulangi.</div>'
      + '<div class="pdKanvas"><canvas aria-label="Kotak tanda tangan"></canvas><div class="gr"></div><div class="hint">Tanda tangan di sini</div></div>'
      + '<div class="pdTombol"><button type="button" data-q="urung">Urungkan</button><button type="button" class="merah" data-q="hapus">Hapus</button></div>'
      + '<div class="pesan" id="pdPadPesan"></div>'
      + '<button type="button" class="tUtama" data-q="kirim">Kirim tanda tangan</button><button type="button" class="tKecil" data-q="batal" style="width:100%;margin-top:8px">Batal</button>'
      + '<div class="pdKet" style="text-align:center;margin-top:8px">Sesudah dikirim, formulir menunggu verifikasi HRD. Sebelum diputuskan, tanda tangan masih bisa diulang dari Riwayat saya.</div></div></div>';
    document.body.appendChild(padEl); requestAnimationFrame(function () { if (padEl) padEl.classList.add('tampil'); });
    padEl.addEventListener('click', klikPad); pasangKanvas(padEl.querySelector('canvas')); statusPad();
  }
  function pasangKanvas(cv) {
    var aktif = null, P = PAD;
    function titik(ev) { var r = cv.getBoundingClientRect(); return [Math.min(1, Math.max(0, (ev.clientX - r.left) / (r.width || 1))), Math.min(1, Math.max(0, (ev.clientY - r.top) / (r.height || 1)))]; }
    cv.addEventListener('pointerdown', function (ev) { if (PAD !== P || P.sibuk) return; ev.preventDefault(); try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* */ } aktif = [titik(ev)]; P.garis.push(aktif); P.pesan = ''; lukis(); statusPad(); });
    cv.addEventListener('pointermove', function (ev) { if (!aktif) return; ev.preventDefault(); aktif.push(titik(ev)); lukis(); });
    var henti = function () { aktif = null; };
    cv.addEventListener('pointerup', henti); cv.addEventListener('pointercancel', henti);
    P.cv = cv; ukurPad();
  }
  function ukurPad() { if (!PAD || !PAD.cv) return; var cv = PAD.cv, r = cv.getBoundingClientRect(), dp = window.devicePixelRatio || 1; cv.width = Math.max(1, Math.round(r.width * dp)); cv.height = Math.max(1, Math.round(r.height * dp)); lukis(); }
  window.addEventListener('resize', ukurPad);
  function gambarGaris(c, garis, sx, sy, ox, oy, lebar) {
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#111'; c.fillStyle = '#111'; c.lineWidth = lebar;
    garis.forEach(function (g) {
      if (g.length === 1) { c.beginPath(); c.arc(g[0][0] * sx - ox, g[0][1] * sy - oy, lebar / 2, 0, 7); c.fill(); return; }
      c.beginPath(); c.moveTo(g[0][0] * sx - ox, g[0][1] * sy - oy); for (var i = 1; i < g.length; i++) c.lineTo(g[i][0] * sx - ox, g[i][1] * sy - oy); c.stroke();
    });
  }
  function lukis() { if (!PAD || !PAD.cv) return; var cv = PAD.cv, c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); gambarGaris(c, PAD.garis, cv.width, cv.height, 0, 0, 2.6 * (window.devicePixelRatio || 1)); }
  function jumlahTitik() { var n = 0; (PAD ? PAD.garis : []).forEach(function (g) { n += g.length; }); return n; }
  /** JPEG putih, dipotong rapat ke coretan (+ sedikit tepi) supaya TTD di PDF tidak kecil. */
  function keJpeg() {
    var r = PAD.cv.getBoundingClientRect(), W = r.width || 360, H = r.height || 230, x1 = 1, y1 = 1, x2 = 0, y2 = 0;
    PAD.garis.forEach(function (g) { g.forEach(function (p) { x1 = Math.min(x1, p[0]); y1 = Math.min(y1, p[1]); x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]); }); });
    var tp = 14, bw = (x2 - x1) * W + tp * 2, bh = (y2 - y1) * H + tp * 2, s = Math.min(3, 720 / bw, 360 / bh), k = document.createElement('canvas');
    k.width = Math.max(40, Math.round(bw * s)); k.height = Math.max(24, Math.round(bh * s));
    var c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height);
    gambarGaris(c, PAD.garis, W * s, H * s, (x1 * W - tp) * s, (y1 * H - tp) * s, 2.6 * s);
    return k.toDataURL('image/jpeg', 0.88);
  }
  function statusPad() {
    if (!padEl || !PAD) return; var ada = PAD.garis.length > 0, q = function (s) { return padEl.querySelector('[data-q="' + s + '"]'); };
    padEl.querySelector('.pdKanvas').classList.toggle('ada', ada); q('urung').disabled = !ada || PAD.sibuk; q('hapus').disabled = !ada || PAD.sibuk; q('batal').disabled = PAD.sibuk;
    var k = q('kirim'); k.disabled = PAD.sibuk; k.innerHTML = PAD.sibuk ? '<span class="putar"></span> Mengirim…' : 'Kirim tanda tangan';
    var p = document.getElementById('pdPadPesan'); if (p) p.textContent = PAD.pesan || '';
  }
  function klikPad(ev) {
    var b = ev.target.closest && ev.target.closest('[data-q]'); if (!b || !PAD) return; var q = b.getAttribute('data-q'); if (R.getar) R.getar();
    if (q === 'tutup' || q === 'batal') { if (!PAD.sibuk) tutupPad(); return; }
    if (PAD.sibuk) return;
    if (q === 'urung') { PAD.garis.pop(); PAD.pesan = ''; lukis(); statusPad(); return; }
    if (q === 'hapus') { PAD.garis = []; PAD.pesan = ''; lukis(); statusPad(); return; }
    if (q === 'kirim') kirimPad();
  }
  function simpanFinal() {
    var s = periksa(); if (s) return Promise.resolve({ ok: false, pesan: s }); if (!CID) CID = cidBaru();
    return panggil('simpan', { cid: CID, id: F.id || '', final: true, tujuan: F.tujuan, mulai: F.mulai, selesai: F.selesai, kota: F.kota, tglSurat: F.tglSurat }, 60000);
  }
  /** Formulir baru: simpan dulu (cid = tidak dobel), lalu kirim TTD. Gagal = TTD tetap di kotak, ketuk Kirim lagi hanya mengulang langkah yang belum. */
  function kirimPad() {
    if (jumlahTitik() < 6) { PAD.pesan = 'Tanda tangan dulu di kotak putih.'; statusPad(); if (R.bunyi) R.bunyi('gagal'); return; }
    var P = PAD, jpg = keJpeg(); P.sibuk = true; P.pesan = ''; statusPad();
    (P.id ? Promise.resolve({ ok: true, id: P.id }) : simpanFinal()).then(function (h) {
      if (h && h.login === false) throw new Error('Sesi habis. Keluar lalu masuk lagi');
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'Formulir belum tersimpan');
      P.id = h.id; if (F && !F.id) F.id = h.id;
      return panggil('ttd', { id: h.id, ttd: jpg }, 90000);
    }).then(function (h) {
      if (h && h.login === false) throw new Error('Sesi habis. Keluar lalu masuk lagi');
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'Tanda tangan belum tersimpan');
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Tanda tangan tersimpan.');
      delete GAGAL[P.id]; if (PAD === P) tutupPad(); if (F && F.id === P.id) { F = null; CID = ''; PESAN = ''; } TAB = 'saya'; muatAwal(); if (lapisEl) lapis();
    }).catch(function (e) {
      P.sibuk = false; P.pesan = 'Belum terkirim: ' + String((e && e.message) || 'cek sinyal').replace(/\.\s*$/, '') + '. Tanda tanganmu masih ada, ketuk Kirim lagi (tidak akan dobel).';
      if (PAD === P) statusPad(); else if (P.id) { GAGAL[P.id] = 'Tanda tangan belum terkirim. Ketuk Tanda tangan di App lagi.'; if (lapisEl) lapis(); }
      if (R.bunyi) R.bunyi('gagal');
    });
  }
  /** Export PDF (DITERIMA = terverifikasi) / Pratinjau (belum). Data dari server, waktu verifikasi = waktu keputusan: export ulang hasilnya sama. */
  function ekspor(id) {
    var x = cari(id); if (!x || EKSPOR_ID) return; EKSPOR_ID = id; delete GAGAL[id]; lapis();
    var D = {}; Object.keys(x).forEach(function (k) { D[k] = x[k]; }); D.belum = x.status !== 'DITERIMA'; if (D.belum) D.verif = null;
    (x.ttdApp ? panggil('lihat', { id: id, berkas: true }, 90000) : Promise.resolve(null)).then(function (h) {
      if (h) {
        if (h.login === false) throw new Error('Sesi habis. Keluar lalu masuk lagi');
        if (!h.ok || !h.src) throw new Error((h && h.pesan) || 'Tanda tangan gagal diambil');
        D.ttd = String(h.src).replace(/^data:[^,]*,/, '');
      } else if (x.adaLampiran) D.ttdLampiran = true;
      return bukaPdfJanji(D);
    }).then(function () { EKSPOR_ID = ''; if (lapisEl) lapis(); }, function (e) {
      EKSPOR_ID = ''; GAGAL[id] = 'PDF belum jadi: ' + String((e && e.message) || 'cek sinyal').replace(/\.\s*$/, '') + '. Ketuk lagi.'; if (lapisEl) lapis();
    });
  }

  function yakin(k) { batalYakin = k; lapis(); setTimeout(function () { if (batalYakin === k) { batalYakin = ''; if (lapisEl) lapis(); } }, 4000); }
  function cariHrd(id) { return ((HRD && HRD.list) || []).filter(function (x) { return x.id === id; })[0]; }
  function klik(ev) {
    var b = ev.target.closest && ev.target.closest('[data-p]'); if (!b) return; var n = b.getAttribute('data-p'); if (R.getar) R.getar();
    if (n === 'tutup') { tutup(); return; }
    if (n === 'ulang') { galat = ''; AWAL = null; lapis(); muatAwal(); return; }
    if (n === 'ulangHrd') { HRD = null; PIL = null; lapis(); return; }
    if (n.indexOf('tab:') === 0) { TAB = n.slice(4); if (TAB === 'hrd') HRD = null; lapis(); return; }
    if (n === 'tutupPil') { PIL = null; lapis(); return; }
    if (n.indexOf('pil:') === 0) { var pp = n.split(':'), pz = cariHrd(pp[2]); if (pz) { PIL = { aksi: pp[1], id: pz.id, mulai: pz.mulai, selesai: pz.selesai }; lapis(); } return; }
    if (n.indexOf('terima:') === 0) { var ti = n.slice(7); if (batalYakin !== 'T' + ti) { yakin('T' + ti); return; } batalYakin = ''; putus('putus', { id: ti, keputusan: 'TERIMA' }); return; }
    if (n.indexOf('alasan:') === 0) { if (!PIL) return; var tl = PIL.aksi === 'tolak', al = ((tl ? HRD.alasanTolak : HRD.alasanBatal) || [])[+n.slice(7)]; putus(tl ? 'putus' : 'cabut', tl ? { id: PIL.id, keputusan: 'TOLAK', alasan: al } : { id: PIL.id, alasan: al }); return; }
    if (n.indexOf('simpanTgl:') === 0) { if (!PIL) return; if (hariAntara(PIL.mulai, PIL.selesai) < 1) { roti('Tanggal s/d tidak boleh sebelum tanggal mulai.'); return; } putus('ubahtgl', { id: PIL.id, mulai: PIL.mulai, selesai: PIL.selesai }); return; }
    if (n.indexOf('lanjut:') === 0) { if (!PIL || !PIL.data) return; var dl = {}; Object.keys(PIL.data).forEach(function (k) { dl[k] = PIL.data[k]; }); dl.lewati = true; putus(PIL.fn, dl); return; }
    if (n.indexOf('ulangAbsen:') === 0) { putus('ulang', { id: n.slice(11) }); return; }
    if (n === 'kirimTtd') { var s1 = periksa(); if (s1) { pesan(s1); if (R.bunyi) R.bunyi('gagal'); return; } pesan(''); bukaPad(''); return; } /* perdin-ttd-app-17des */
    if (n.indexOf('ttd:') === 0) { bukaPad(n.slice(4)); return; }
    if (n.indexOf('ekspor:') === 0) { ekspor(n.slice(7)); return; }
    if (n === 'pdf' || n === 'draf') { if (!sibuk) simpan(n === 'pdf'); return; }
    if (n.indexOf('pdf1:') === 0) { var x = cari(n.slice(5)); if (x) bukaPdf(x); return; }
    if (n.indexOf('lihat:') === 0) { lihat(n.slice(6)); return; }
    if (n.indexOf('ubah:') === 0) { var y = cari(n.slice(5)); if (y) { F = dariData(y); CID = ''; PESAN = ''; TAB = 'form'; lapis(); } return; }
    if (n.indexOf('batal:') === 0) {
      var id = n.slice(6); if (batalYakin !== id) { yakin(id); return; }
      batalYakin = ''; panggil('batal', { id: id }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (F && F.id === id) F = null; muatAwal(); }, function (e) { roti((e && e.message) || 'Gagal.'); });
    }
  }
  function buka(ctx, tab) {
    CTX = ctx || CTX; cekSiapa(); if (!boleh()) { roti('Perjalanan dinas belum tersedia di server.'); return; }
    TAB = tab === 'hrd' || tab === 'saya' ? tab : 'form'; if (TAB === 'hrd') HRD = null; lapis(); muatAwal();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-pd-buka]'); if (!b) return; if (R.getar) R.getar(); buka(CTX, b.getAttribute('data-pd-buka')); });
  window.WHL_PERDIN = { boleh: boleh, buka: buka, tutup: tutup, kartuHtml: kartuHtml, pasang: function (c) { CTX = c || CTX; }, kembali: function () { return tutupPad() || tutupLihat() || tutup(); }, lupakan: function () { AWAL = null; HRD = null; F = null; CID = ''; SIAPA = ''; GAGAL = {}; tutupPad(); tutup(); } };
})();
