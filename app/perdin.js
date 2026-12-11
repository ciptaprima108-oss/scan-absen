/* WHL App — PERJALANAN DINAS di Kehadiran (perjalanan-dinas-9des, Hesti 9 Des 2026; Reza: "Tambahkan Perjalanan dinas ... langsung jadi pdf mentahnya ..
 * trus nanti bisa upload lagi lampiran yang sudah ada ttd nya (mintakan ttd ke adel dan bos steven manual)").
 * Server: DASHBOARD PerjalananDinas.gs  pusatPerdin(token, aksi, data)  aksi awal|simpan|lampiran|lihat|batal|hrd.
 * Alur: isi form -> Buat PDF (dibuat di HP lewat lib/perdin-pdf.js, TTD kosong) -> TTD basah Adel + Pak Steven -> Unggah lampiran TTD.
 * Status: DRAF -> MENUNGGU TTD -> TTD DIUNGGAH. Tanpa ACC digital. HRD: tab "Daftar HRD" (lihat saja).
 * Kartu tampil hanya kalau pusatPing memuat pusatPerdin (server sudah dipasang) dan bukan driver.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, FN = 'pusatPerdin';
  var CTX = null, lapisEl = null, lihatEl = null, TAB = 'form', AWAL = null, HRD = null, F = null, CID = '', sibuk = false, PESAN = '', galat = '', batalYakin = '', SIAPA = '', UNGGAH_ID = '';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function punya() { return !!(API && API.Pusat && API.Pusat.asli && API.Pusat.asli() && API.Pusat.punya(FN)); }
  function boleh(S) { S = S || sesi(); return !!(S && S.user && S.user.peran !== 'driver') && punya(); }
  function panggil(aksi, data, ms) { var S = sesi(); return API.Pusat.panggil(FN, [S && S.tokenPusat, aksi, data || null], ms || 45000); }
  function rp(n) { return (window.WHL_PDN_PDF ? window.WHL_PDN_PDF.angka(n) : String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')); }
  function angka(v) { return Math.max(0, Math.round(Number(String(v == null ? '' : v).replace(/[^\d]/g, '')) || 0)); }
  function hariAntara(a, b) { var x = Date.parse(a + 'T00:00:00Z'), y = Date.parse((b || a) + 'T00:00:00Z'); return isFinite(x) && isFinite(y) ? Math.round((y - x) / 864e5) + 1 : 0; }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : '-'; }
  function cidBaru() { return 'PD' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function cekSiapa() { var S = sesi(), k = S && S.user ? String(S.user.nrp || S.user.id || '') : ''; if (k !== SIAPA) { SIAPA = k; AWAL = null; HRD = null; F = null; CID = ''; } }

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
  function bukaPdf(d) {
    return muatLib().then(function (L) {
      var nama = 'Perjalanan-Dinas-' + String(d.nama || '').replace(/[^A-Za-z0-9]+/g, '-').slice(0, 30) + '-' + (d.id || 'draf') + '.pdf';
      var b64 = L.keB64(L.pdf(d));
      if (window.WHL_BERKAS) return window.WHL_BERKAS.buka(nama, b64, 'application/pdf');
      var a = document.createElement('a'); a.href = 'data:application/pdf;base64,' + b64; a.download = nama; document.body.appendChild(a); a.click(); a.remove();
    }).catch(function (e) { roti((e && e.message) || 'PDF gagal dibuat.'); });
  }

  /* ---------- gaya (pakai kelas bersama izin: kartu, notaForm, isian, lb, tUtama, tKecil, segmen) ---------- */
  function gaya() {
    if (document.getElementById('pdGaya')) return; var st = document.createElement('style'); st.id = 'pdGaya';
    st.textContent = '.pdLapis .ksnIsi{padding-bottom:44px}.pdSeg{grid-template-columns:repeat(var(--n,2),1fr);margin:10px 0 12px}.pdSeg button{font-size:13px;padding:0 4px;white-space:normal;line-height:1.15}'
      + '.pdDiri{background:var(--panel2);border-radius:14px;padding:10px 12px;font-size:13px;line-height:1.55;margin-bottom:6px}.pdDiri b{color:var(--teks)}.pdDiri span{color:var(--redup)}'
      + '.pdDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}.pdDua input{width:100%;min-width:0;box-sizing:border-box}'
      + '.pdRin{border:1px solid var(--garis);border-radius:14px;padding:8px 10px;margin-top:8px}.pdRin .jd{display:flex;justify-content:space-between;font-weight:800;font-size:13.5px}.pdRin .jd i{font-style:normal;color:var(--utama)}'
      + '.pdRin .br{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,.7fr);gap:8px;margin-top:6px}.pdRin input{width:100%;box-sizing:border-box;min-width:0}.pdRin small{font-size:11px;color:var(--redup);font-weight:700}'
      + '.pdTot{background:var(--panel2);border-radius:14px;padding:10px 12px;margin-top:10px;font-size:13.5px}.pdTot .br{display:flex;justify-content:space-between;padding:2px 0}.pdTot b{font-variant-numeric:tabular-nums}'
      + '.pdPil{display:flex;gap:8px;margin:4px 0}.pdPil button{flex:1;min-height:44px;border-radius:12px;background:var(--panel2);border:1px solid var(--garis);font-weight:800;color:var(--redup)}.pdPil button.on{background:var(--tint);color:var(--utama);border-color:var(--utama)}'
      + '.pdKet{font-size:12.5px;color:var(--redup);line-height:1.5;margin:6px 2px 0}.pdItem{padding:12px 2px}.pdItem+.pdItem{border-top:1px solid var(--garis)}.pdItem b{font-size:14.5px}'
      + '.pdTombol{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.pdTombol button,.pdTombol label{flex:1 1 30%;margin:0;min-height:40px;display:flex;align-items:center;justify-content:center;border-radius:12px;font-size:12.5px;font-weight:800;background:var(--panel2);color:var(--teks);cursor:pointer;text-align:center;padding:0 6px}'
      + '.pdTombol .utama{background:var(--utama);color:#fff}.pdTombol .merah{color:var(--tMerah,#c62828)}.pdKosong{text-align:center;padding:22px 12px;color:var(--redup);font-size:13.5px}'
      + '.pdLihat{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.88);display:flex;flex-direction:column}.pdLihat .bar{display:flex;justify-content:flex-end;padding:calc(10px + env(safe-area-inset-top)) 12px 8px}.pdLihat .bar button{min-height:44px;min-width:88px;border-radius:12px;background:#fff;color:#0b1a3a;font-weight:800;border:0}.pdLihat .gb{flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;padding:8px}.pdLihat img{max-width:100%;max-height:100%;object-fit:contain;background:#fff}';
    document.head.appendChild(st);
  }
  function chip(s) { return s === 'TTD DIUNGGAH' ? '<span class="chip hijau">TTD diunggah</span>' : s === 'MENUNGGU TTD' ? '<span class="chip kuning">Menunggu TTD</span>' : s === 'DRAF' ? '<span class="chip">Draf</span>' : '<span class="chip merah">' + esc(s || '-') + '</span>'; }

  /* ---------- kartu di Kehadiran (dipanggil app.js gambarAbsen; kartuHadir = fungsi kartu yang sama dengan Izin/Lembur) ---------- */
  function kartuHtml(kartuHadir) {
    cekSiapa(); if (!AWAL && !MUAT_AWAL) muatAwal(false);
    var L = (AWAL && AWAL.list) || [], tunggu = L.filter(function (x) { return x.status === 'MENUNGGU TTD'; }).length;
    var tombol = '<div class="hdTombol"><button type="button" class="tUtama" data-pd-buka="form">Buat formulir</button><button type="button" class="tKecil" data-pd-buka="saya">Riwayat saya' + (tunggu ? ' (' + tunggu + ')' : '') + '</button></div>'
      + (AWAL && AWAL.bolehHrd ? '<div class="hdTombol" style="margin-top:8px"><button type="button" class="tKecil" data-pd-buka="hrd">Daftar perjalanan dinas (HRD)</button></div>' : '');
    var fitur = ['Isi formulir, tekan <b>Buat PDF</b>: PDF siap cetak dengan kolom TTD kosong.', 'Minta TTD <b>Adel (HRD)</b> dan <b>Pak Steven</b>, lalu unggah foto / PDF yang sudah ber-TTD.'];
    if (typeof kartuHadir === 'function') return kartuHadir('peta', 'Perjalanan Dinas', 'Formulir perjalanan dinas jadi PDF, TTD manual.', fitur, tombol);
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
    var hi = (AWAL && AWAL.hariIni) || new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), s = (AWAL && AWAL.saya) || {};
    return { id: '', tujuan: '', mulai: hi, selesai: hi, rinci: { tr: { n: '', h: 1 }, ak: { n: '', h: 1 }, us: { n: '', h: 1 }, ln: { n: '', h: 1, ket: '' } }, advance: '', bayar: '', namaRek: s.namaRek || '', noRek: s.noRek || '', kota: (AWAL && AWAL.kota) || 'Tangerang', tglSurat: hi, hariAuto: true };
  }
  function dariData(d) { return { id: d.id, tujuan: d.tujuan, mulai: d.mulai, selesai: d.selesai, rinci: JSON.parse(JSON.stringify(d.rinci || {})), advance: d.advance || '', bayar: d.bayar || '', namaRek: d.namaRek || '', noRek: d.noRek || '', kota: d.kota || 'Tangerang', tglSurat: d.tglSurat || '', hariAuto: false }; }
  function totalF() { var r = F.rinci, t = 0; ['tr', 'ak', 'us', 'ln'].forEach(function (k) { t += angka(r[k].n) * (Number(r[k].h) || 0); }); return t; }
  function inRp(id, nilai, ph) { return '<input class="isian" inputmode="numeric" data-rp="' + id + '" value="' + esc(nilai === '' || nilai == null ? '' : rp(angka(nilai))) + '" placeholder="' + esc(ph || '0') + '">'; }
  function isiForm() {
    if (!F) F = formKosong();
    var s = AWAL.saya || {}, n = hariAntara(F.mulai, F.selesai), tot = totalF(), adv = angka(F.advance), sel = adv - tot;
    var h = '<div class="kartu notaForm"><div class="pdDiri"><b>' + esc(s.nama || '-') + '</b><br><span>Employee ID</span> ' + esc(s.empId || '-') + ' · <span>Jabatan</span> ' + esc(s.jabatan || '-') + ' · <span>Divisi</span> ' + esc(s.divisi || '-') + '</div>'
      + '<div class="pdKet" style="margin:0 2px 8px">Terisi otomatis dari data karyawan. Salah? Hubungi HRD.</div>';
    h += '<label class="lb">Tujuan perjalanan dinas <i class="wajib">wajib</i></label><input class="isian" data-f="tujuan" maxlength="150" value="' + esc(F.tujuan) + '" placeholder="mis. Kantor HO Tangerang - rapat bulanan">';
    h += '<div class="pdDua"><div><label class="lb">Mulai tgl</label><input class="isian" type="date" data-f="mulai" value="' + esc(F.mulai) + '"></div><div><label class="lb">s/d</label><input class="isian" type="date" data-f="selesai" value="' + esc(F.selesai) + '"></div></div>'
      + '<div class="pdKet">' + (n > 0 ? '<b>' + n + ' hari</b>' : 'Tanggal s/d tidak boleh sebelum tanggal mulai.') + '</div>';
    h += '<label class="lb" style="margin-top:12px">Rincian biaya</label>';
    [['tr', 'Biaya Transportasi'], ['ak', 'Biaya Akomodasi'], ['us', 'Uang Saku'], ['ln', 'Biaya Lain-lain']].forEach(function (b) {
      var r = F.rinci[b[0]];
      h += '<div class="pdRin"><div class="jd">' + b[1] + '<i>Rp ' + rp(angka(r.n) * (Number(r.h) || 0)) + '</i></div><div class="br"><div><small>Rp per hari</small>' + inRp(b[0] + '.n', r.n) + '</div><div><small>Hari</small><input class="isian" type="number" min="0" max="60" inputmode="numeric" data-h="' + b[0] + '" value="' + esc(r.h) + '"></div></div>'
        + (b[0] === 'ln' ? '<input class="isian" data-k="ln" maxlength="60" style="margin-top:6px" value="' + esc(r.ket || '') + '" placeholder="Keterangan biaya lain (opsional)">' : '') + '</div>';
    });
    h += '<label class="lb" style="margin-top:12px">Dana advance diterima</label>' + inRp('advance', F.advance, '0 kalau tidak ada');
    h += '<div class="pdTot"><div class="br"><span>Total closing</span><b>Rp ' + rp(tot) + '</b></div><div class="br"><span>Dana advance</span><b>Rp ' + rp(adv) + '</b></div><div class="br"><span>' + (sel < 0 ? 'Kekurangan dana perdin' : 'Kelebihan dana perdin') + '</span><b>Rp ' + rp(sel) + '</b></div></div>';
    h += '<label class="lb" style="margin-top:12px">Cara pembayaran <i class="wajib">wajib</i></label><div class="pdPil"><button type="button" data-p="bayar:TUNAI" class="' + (F.bayar === 'TUNAI' ? 'on' : '') + '">Tunai</button><button type="button" data-p="bayar:TRANSFER" class="' + (F.bayar === 'TRANSFER' ? 'on' : '') + '">Transfer</button></div>';
    if (F.bayar === 'TRANSFER') h += '<label class="lb">Nama rekening</label><input class="isian" data-f="namaRek" maxlength="80" value="' + esc(F.namaRek) + '"><label class="lb">No rekening (bank + nomor)</label><input class="isian" data-f="noRek" maxlength="60" value="' + esc(F.noRek) + '">';
    h += '<div class="pdDua"><div><label class="lb">Kota</label><input class="isian" data-f="kota" maxlength="40" value="' + esc(F.kota) + '"></div><div><label class="lb">Tanggal surat</label><input class="isian" type="date" data-f="tglSurat" value="' + esc(F.tglSurat) + '"></div></div>';
    h += '<div class="pesan" id="pdPesan">' + esc(PESAN) + '</div>'
      + '<button type="button" class="tUtama" data-p="pdf"' + (sibuk ? ' disabled' : '') + '>' + (sibuk ? '<span class="putar"></span> Menyimpan…' : 'Buat PDF') + '</button>'
      + '<button type="button" class="tKecil" data-p="draf" style="width:100%;margin-top:8px"' + (sibuk ? ' disabled' : '') + '>Simpan draf dulu</button>'
      + '<div class="pdKet" style="text-align:center;margin-top:8px">PDF dicetak, lalu minta TTD <b>' + esc((AWAL.pemeriksa || {}).nama || 'Adella RP') + '</b> (diperiksa) dan <b>' + esc((AWAL.penyetuju || {}).nama || 'Steven Salim') + '</b> (disetujui). Sesudah itu unggah hasil TTD di Riwayat saya.</div></div>';
    return h;
  }
  function pesan(t) { PESAN = t || ''; var p = document.getElementById('pdPesan'); if (p) p.textContent = PESAN; }
  function ketik(ev) {
    var e = ev.target; if (!F || !e.getAttribute) return;
    var f = e.getAttribute('data-f'), r = e.getAttribute('data-rp'), hk = e.getAttribute('data-h'), k = e.getAttribute('data-k');
    if (f && f !== 'mulai' && f !== 'selesai' && f !== 'tglSurat') F[f] = e.value;
    if (k) F.rinci[k].ket = e.value;
    if (r) { var v = angka(e.value); if (r === 'advance') F.advance = v; else F.rinci[r.split('.')[0]].n = v; }
    if (hk) { F.rinci[hk].h = Math.min(60, Math.max(0, Math.round(Number(e.value) || 0))); F.hariAuto = false; }
  }
  function ubah(ev) {
    var e = ev.target; if (!e.getAttribute) return;
    var u = e.getAttribute('data-unggah'); if (u) { unggah(u, e); return; }
    if (!F) return;
    var f = e.getAttribute('data-f');
    if (f === 'mulai' || f === 'selesai' || f === 'tglSurat') {
      F[f] = e.value; if (f === 'mulai' && F.selesai < F.mulai) F.selesai = F.mulai;
      if (F.hariAuto && f !== 'tglSurat') { var n = hariAntara(F.mulai, F.selesai); if (n > 0) { F.rinci.ak.h = Math.max(0, n - 1); F.rinci.us.h = n; } } /* akomodasi = malam (hari-1), uang saku = hari; bisa diubah */
      lapis(); return;
    }
    if (e.getAttribute('data-rp') || e.getAttribute('data-h')) lapis(); /* angka diformat + total dihitung ulang saat pindah kolom */
  }
  function periksa(final) {
    if (String(F.tujuan || '').trim().length < 3) return 'Isi tujuan perjalanan dinas.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(F.mulai)) return 'Isi tanggal mulai.';
    if (hariAntara(F.mulai, F.selesai) < 1) return 'Tanggal s/d tidak boleh sebelum tanggal mulai.';
    if (!final) return '';
    if (totalF() <= 0) return 'Isi minimal satu rincian biaya.';
    if (!F.bayar) return 'Pilih cara pembayaran (Tunai / Transfer).';
    if (F.bayar === 'TRANSFER' && (!String(F.namaRek || '').trim() || !String(F.noRek || '').trim())) return 'Isi nama & nomor rekening.';
    return '';
  }
  function simpan(final) {
    var s = periksa(final); if (s) { pesan(s); if (R.bunyi) R.bunyi('gagal'); return; }
    if (!CID) CID = cidBaru();
    var d = { cid: CID, id: F.id || '', final: !!final, tujuan: F.tujuan, mulai: F.mulai, selesai: F.selesai, rinci: F.rinci, advance: angka(F.advance), bayar: F.bayar, namaRek: F.namaRek, noRek: F.noRek, kota: F.kota, tglSurat: F.tglSurat };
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
  function itemHtml(x, hrd) {
    var h = '<div class="pdItem"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><b>' + esc(hrd ? x.nama : x.tujuan) + '</b>' + chip(x.status) + '</div>'
      + '<div class="pdKet" style="margin:2px 0 0">' + (hrd ? esc(x.jabatan) + ' · ' + esc(x.tujuan) + '<br>' : '') + tgl(x.mulai) + ' s/d ' + tgl(x.selesai) + ' · Total Rp ' + rp(x.total) + ' · ' + (x.selisih < 0 ? 'kurang' : 'lebih') + ' Rp ' + rp(Math.abs(x.selisih)) + '<br><span style="font-size:11.5px">' + esc(x.id) + (x.lampiranDiunggah ? ' · TTD diunggah ' + esc(x.lampiranDiunggah.slice(0, 16)) : '') + '</span></div><div class="pdTombol">';
    if (x.status !== 'DRAF') h += '<button type="button" data-p="pdf1:' + esc(x.id) + '">PDF mentah</button>';
    if (x.adaLampiran) h += '<button type="button" data-p="lihat:' + esc(x.id) + '">Lihat TTD</button>';
    if (!hrd) {
      if (x.status === 'DRAF' || x.status === 'MENUNGGU TTD') h += '<button type="button" data-p="ubah:' + esc(x.id) + '">' + (x.status === 'DRAF' ? 'Lanjut isi' : 'Ubah') + '</button>';
      if (x.status !== 'DRAF') h += UNGGAH_ID === x.id ? '<button type="button" disabled><span class="putar"></span> Mengunggah…</button>' : '<label class="utama">' + (x.adaLampiran ? 'Ganti foto TTD' : 'Unggah foto TTD') + '<input type="file" accept="image/*" data-unggah="' + esc(x.id) + '" hidden></label><label class="utama">PDF ber-TTD<input type="file" accept="application/pdf" data-unggah="' + esc(x.id) + '" hidden></label>';
      if (x.status !== 'TTD DIUNGGAH') h += '<button type="button" class="merah" data-p="batal:' + esc(x.id) + '">' + (batalYakin === x.id ? 'Ketuk lagi untuk batal' : 'Batalkan') + '</button>';
    }
    return h + '</div></div>';
  }
  function isiSaya() {
    var L = AWAL.list || [];
    return L.length ? '<div class="kartu">' + L.map(function (x) { return itemHtml(x, false); }).join('') + '</div><div class="pdKet" style="margin:8px 4px">Ubah sesudah PDF dibuat = cetak PDF baru lagi. Sesudah TTD diunggah, data terkunci.</div>'
      : '<div class="kartu pdKosong">Belum ada formulir perjalanan dinas.<br><button type="button" class="tKecil" data-p="tab:form" style="margin-top:10px">Isi formulir</button></div>';
  }
  /* ---------- DAFTAR HRD ---------- */
  function isiHrd() {
    if (!HRD) { panggil('hrd', null, 45000).then(function (h) { HRD = h && h.ok ? h : { ok: false, list: [], pesan: (h && h.pesan) || 'Gagal memuat.' }; if (lapisEl && TAB === 'hrd') lapis(); }, function (e) { HRD = { ok: false, list: [], pesan: (e && e.message) || 'Gagal memuat.' }; if (lapisEl) lapis(); }); HRD = { muat: true, list: [] }; }
    if (HRD.muat) return '<div class="kartu pdKosong"><span class="putar"></span> Memuat daftar…</div>';
    if (HRD.ok === false) return '<div class="kartu pdKosong">' + esc(HRD.pesan) + '<br><button type="button" class="tKecil" data-p="ulangHrd" style="margin-top:10px">Coba lagi</button></div>';
    var k = HRD.ringkas || {}, h = '<div class="izRingkas" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;text-align:center"><div class="kartu" style="margin:0;padding:8px"><small>Draf</small><br><b>' + (k.draf || 0) + '</b></div><div class="kartu" style="margin:0;padding:8px"><small>Menunggu TTD</small><br><b>' + (k.tunggu || 0) + '</b></div><div class="kartu" style="margin:0;padding:8px"><small>TTD diunggah</small><br><b>' + (k.ttd || 0) + '</b></div></div>';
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

  function klik(ev) {
    var b = ev.target.closest && ev.target.closest('[data-p]'); if (!b) return; var n = b.getAttribute('data-p'); if (R.getar) R.getar();
    if (n === 'tutup') { tutup(); return; }
    if (n === 'ulang') { galat = ''; AWAL = null; lapis(); muatAwal(); return; }
    if (n === 'ulangHrd') { HRD = null; lapis(); return; }
    if (n.indexOf('tab:') === 0) { TAB = n.slice(4); if (TAB === 'hrd') HRD = null; lapis(); return; }
    if (n.indexOf('bayar:') === 0) { F.bayar = n.slice(6); lapis(); return; }
    if (n === 'pdf' || n === 'draf') { if (!sibuk) simpan(n === 'pdf'); return; }
    if (n.indexOf('pdf1:') === 0) { var x = cari(n.slice(5)); if (x) bukaPdf(x); return; }
    if (n.indexOf('lihat:') === 0) { lihat(n.slice(6)); return; }
    if (n.indexOf('ubah:') === 0) { var y = cari(n.slice(5)); if (y) { F = dariData(y); CID = ''; PESAN = ''; TAB = 'form'; lapis(); } return; }
    if (n.indexOf('batal:') === 0) {
      var id = n.slice(6); if (batalYakin !== id) { batalYakin = id; lapis(); setTimeout(function () { if (batalYakin === id) { batalYakin = ''; if (lapisEl) lapis(); } }, 4000); return; }
      batalYakin = ''; panggil('batal', { id: id }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (F && F.id === id) F = null; muatAwal(); }, function (e) { roti((e && e.message) || 'Gagal.'); });
    }
  }
  function buka(ctx, tab) {
    CTX = ctx || CTX; cekSiapa(); if (!boleh()) { roti('Perjalanan dinas belum tersedia di server.'); return; }
    TAB = tab === 'hrd' || tab === 'saya' ? tab : 'form'; if (TAB === 'hrd') HRD = null; lapis(); muatAwal();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-pd-buka]'); if (!b) return; if (R.getar) R.getar(); buka(CTX, b.getAttribute('data-pd-buka')); });
  window.WHL_PERDIN = { boleh: boleh, buka: buka, tutup: tutup, kartuHtml: kartuHtml, pasang: function (c) { CTX = c || CTX; }, kembali: function () { return tutupLihat() || tutup(); }, lupakan: function () { AWAL = null; HRD = null; F = null; CID = ''; SIAPA = ''; tutup(); } };
})();
