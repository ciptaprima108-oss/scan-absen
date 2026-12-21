/* WHL App — EXPORT BAYUNG (export-bayung-20des, Dodi 20 Des 2026). HANYA site MURATARA, dibuka dari Administrasi > Riwayat.
 * Reza: "nota2 bayung sama DO bayung tu gw bisa export seperti di servo dimana ?? Bisakah langsung dari apk bro?? Tolong buatkan cepat bisa export PDF dan Excel"
 * Data = sheet Rekap DO Harian - Project Bayung (BACA SAJA): DO per blok CPS / F-CPS / BTJ / SLT / DIAS, Nota blok JASA CPS + KAS WHL.
 * Server INPUTDO MTB (EksporBayung.gs) lewat pintu api 'admin' yang sama dengan Administrasi: eksBayOpsi, eksBayData (Excel dibuat di HP), eksBayPdf.
 * Berkas dibuka lewat WHL_EKSPOR.buka -> WHL_BERKAS (APK Android: simpan/buka, iPhone: pratinjau + Bagikan). Rekening / transfer tidak pernah dikirim server.
 * Salah manusia: tanggal dicek sebelum kirim (dari <= sampai, maks 93 hari), tombol terkunci saat menyiapkan, blok minimal 1, galat tampil di layar (tanpa alert). */
(function () {
  'use strict';
  var J = null, el = null, O = null, galat = '', info = '', sibuk = '', urut = 0;
  var S = { jenis: 'DO', dari: '', sampai: '', lambung: '', blok: { DO: {}, NOTA: {} } };
  var BLOK_DO = ['CPS', 'F-CPS', 'BTJ', 'SLT', 'DIAS'], BLOK_NOTA = [['JASA', 'Nota Jasa CPS'], ['KAS', 'Nota Kas WHL']], MAKS = 93;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function roti(t) { if (J && J.roti) J.roti(t); }
  function pad(n) { return ('0' + n).slice(-2); }
  function hariIni() { var d = new Date(Date.now() + (7 * 60 + new Date().getTimezoneOffset()) * 60000); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function tglT(s) { return s ? s.slice(8, 10) + '-' + s.slice(5, 7) + '-' + s.slice(0, 4) : ''; }
  function hari(a, b) { return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5) + 1; }
  function rp(n) { return Math.round(Number(n) || 0).toLocaleString('id-ID'); }
  function des(n) { return (Number(n) || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function gaya() {
    if (document.getElementById('eksBayGaya')) return; var s = document.createElement('style'); s.id = 'eksBayGaya';
    s.textContent = '.eksBayLapis{z-index:8}.ebSeg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}.ebSeg button{min-height:50px;font-size:15.5px}.ebSeg button.on{background:var(--utama,#2f8ef0);color:#fff;border-color:transparent}'
      + '.ebGrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ebGrid label,.ebLbl{display:block;font-size:13px;font-weight:800;color:var(--redup);margin:0 0 6px}.ebGrid .isian{min-width:0;box-sizing:border-box}'
      + '.ebCepat{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 2px}.ebCepat button{flex:1 1 auto;min-height:42px;font-size:13.5px;padding:8px 10px}'
      + '.ebBlok{display:flex;flex-wrap:wrap;gap:8px}.ebBlok button{min-height:44px;padding:8px 14px;font-size:14px}.ebBlok button.on{background:var(--utama,#2f8ef0);color:#fff;border-color:transparent}'
      + '.ebAksi{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:4px}.ebAksi button{margin:0;min-height:56px;font-size:17px}.ebAksi button:disabled{opacity:.55}'
      + '.ebKet{font-size:13px;line-height:1.5;color:var(--redup);margin:8px 2px 0}.ebGalat{border-left:5px solid var(--tMerah,#d33);font-weight:700}.ebInfo{border-left:5px solid var(--tHijau,#1a9b5b)}.ebGalat p,.ebInfo p{margin:0;font-size:14.5px;line-height:1.5}'
      + '@media(max-width:359px){.ebGrid,.ebAksi{grid-template-columns:1fr}}';
    document.head.appendChild(s);
  }
  function awalBulan() { var t = hariIni(); return t.slice(0, 8) + '01'; }
  function blokAktif() { var semua = S.jenis === 'DO' ? BLOK_DO : BLOK_NOTA.map(function (b) { return b[0]; }), pil = S.blok[S.jenis]; return semua.filter(function (b) { return pil[b] !== false; }); }
  function minta() { return { jenis: S.jenis, dari: S.dari, sampai: S.sampai, lambung: S.lambung, blok: blokAktif() }; }
  function cekIsi() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(S.dari) || !/^\d{4}-\d{2}-\d{2}$/.test(S.sampai)) return 'Isi tanggal dari dan sampai.';
    if (S.dari > S.sampai) return 'Tanggal "dari" lebih besar dari "sampai".';
    if (hari(S.dari, S.sampai) > MAKS) return 'Rentang maksimal ' + MAKS + ' hari. Pecah jadi beberapa export.';
    if (!blokAktif().length) return 'Pilih minimal 1 blok.';
    return '';
  }

  /* ---------- layar ---------- */
  function hal() {
    var DO = S.jenis === 'DO', lb = (O && O.lambung) || [], pil = S.blok[S.jenis];
    var blok = DO ? BLOK_DO.map(function (b) { return [b, b]; }) : BLOK_NOTA;
    return '<div class="ebSeg" role="tablist">' + [['DO', 'DO Bayung'], ['NOTA', 'Nota Bayung']].map(function (x) { return '<button type="button" role="tab" aria-selected="' + (S.jenis === x[0]) + '" class="tKecil' + (S.jenis === x[0] ? ' on' : '') + '" data-e="jenis:' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>'
      + '<div class="kartu"><div class="ebGrid"><div><label for="ebDari">Dari tanggal</label><input class="isian" type="date" id="ebDari" data-v="dari" value="' + esc(S.dari) + '"></div><div><label for="ebSampai">Sampai</label><input class="isian" type="date" id="ebSampai" data-v="sampai" value="' + esc(S.sampai) + '"></div></div>'
      + '<div class="ebCepat"><button type="button" class="tKecil" data-e="cepat:ini">Hari ini</button><button type="button" class="tKecil" data-e="cepat:7">7 hari</button><button type="button" class="tKecil" data-e="cepat:bulan">Bulan ini</button><button type="button" class="tKecil" data-e="cepat:lalu">Bulan lalu</button></div>'
      + '<p class="ebKet">' + (DO ? 'Tanggal = tanggal tiket SBL di REKAP DO.' : 'Tanggal = tanggal nota di tab NOTA.') + ' Maksimal ' + MAKS + ' hari.</p></div>'
      + '<div class="kartu"><span class="ebLbl">Blok</span><div class="ebBlok">' + blok.map(function (b) { var on = pil[b[0]] !== false; return '<button type="button" class="tKecil' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-e="blok:' + b[0] + '">' + esc(b[1]) + '</button>'; }).join('') + '</div>'
      + '<label class="ebLbl" for="ebLb" style="margin-top:14px">Lambung (opsional)</label><select class="isian" id="ebLb" data-v="lambung"><option value="">Semua lambung</option>' + lb.map(function (x) { return '<option value="' + esc(x.lambung) + '"' + (S.lambung === x.lambung ? ' selected' : '') + '>WHL ' + esc(x.lambung) + (x.per ? ' · ' + esc(x.per) : '') + '</option>'; }).join('') + (S.lambung && !lb.some(function (x) { return x.lambung === S.lambung; }) ? '<option value="' + esc(S.lambung) + '" selected>WHL ' + esc(S.lambung) + '</option>' : '') + '</select>'
      + (!DO ? '<p class="ebKet">Nota Kas WHL tidak punya lambung: kalau lambung dipilih, blok itu kosong.</p>' : '') + '</div>'
      + (galat ? '<div class="kartu ebGalat" role="alert"><p>' + esc(galat) + '</p></div>' : '') + (info ? '<div class="kartu ebInfo" aria-live="polite"><p>' + info + '</p></div>' : '')
      + '<div class="ebAksi"><button type="button" class="tKecil" data-e="excel"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'excel' ? 'Menyiapkan…' : 'Excel') + '</button><button type="button" class="tUtama" data-e="pdf"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'pdf' ? 'Membuat PDF…' : 'PDF') + '</button></div>'
      + '<p class="ebKet">Sumber: sheet Rekap DO Harian - Project Bayung (hanya dibaca). Rekening dan transfer tidak ikut. Berkas terbuka di HP: simpan atau bagikan dari sana.</p>';
  }
  function gambar() {
    if (!el) return; var g = el.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0;
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-e="tutup" aria-label="Kembali">‹</button><div class="nm">MURATARA<b>Export DO &amp; Nota Bayung</b></div></div><div class="ksnIsi">' + hal() + '</div>';
    var g2 = el.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
  }
  function buka(j) {
    J = j || J || {}; galat = ''; info = '';
    if (!S.dari) { S.dari = awalBulan(); S.sampai = hariIni(); }
    gaya();
    if (!el) { el = document.createElement('div'); el.className = 'lapis ksnLapis eksBayLapis'; document.body.appendChild(el); var e = el; requestAnimationFrame(function () { e.classList.add('tampil'); }); el.addEventListener('click', klik); el.addEventListener('change', ubah); el.addEventListener('input', ubah); }
    gambar(); if (!O) muatOpsi();
  }
  function tutup() { if (sibuk) { roti('Tunggu, export masih disiapkan.'); return true; } if (!el) return false; var e = el; el = null; urut++; e.classList.remove('tampil'); setTimeout(function () { e.remove(); }, 260); return true; }
  function panggil(fn, d, ms) { return J.panggil(fn, d, ms).then(function (h) { if (J.habisSesi && J.habisSesi(h)) { var e = new Error('Sesi habis, silakan masuk lagi.'); e.sesi = true; throw e; } return h; }); }
  function galatTeks(e) { var m = (e && e.message) || 'Gagal.'; return e && e.belum && /tidak dikenal/i.test(m) ? 'Export Bayung belum dipasang di server MURATARA. Coba lagi nanti.' : m; }
  function muatOpsi() { var no = ++urut; panggil('eksBayOpsi', {}, 45000).then(function (h) { if (no !== urut || !el) return; if (h && h.ok) { O = h; if (h.maksHari) MAKS = h.maksHari; } else if (h && h.mati) galat = h.pesan; gambar(); }, function (e) { if (no !== urut || !el || e.sesi) return; galat = galatTeks(e); gambar(); }); }

  /* ---------- Excel (dibuat di HP) ---------- */
  function lembarExcel(h) {
    var DO = h.jenis === 'DO', ring = [DO ? ['Blok', 'Tiket', 'Rit', 'Netto (ton)'] : ['Blok', 'Nota', 'Total (Rp)']], tot = [0, 0, 0];
    h.blok.forEach(function (b) { ring.push(DO ? [b.nama, b.baris.length, b.rit, b.ton] : [b.nama, b.baris.length, b.total]); tot[0] += b.baris.length; tot[1] += DO ? b.rit : b.total; tot[2] += DO ? b.ton : 0; });
    ring.push(DO ? ['TOTAL', tot[0], tot[1], Math.round(tot[2] * 1000) / 1000] : ['TOTAL', tot[0], tot[1]]);
    ring.push([]); ring.push(['Periode', tglT(h.dari) + ' s/d ' + tglT(h.sampai)]); ring.push(['Lambung', h.lambung ? 'WHL ' + h.lambung : 'Semua']); ring.push(['Dibuat', h.dibuat || '']);
    ring.push(['Sumber', 'Rekap DO Harian - Project Bayung, tab ' + (DO ? 'REKAP DO' : 'NOTA') + '. Rekening / transfer tidak ikut.']);
    if (h.tanpaTgl) ring.push(['Catatan', h.tanpaTgl + ' baris tanpa tanggal tidak ikut.']);
    var sheets = [['RINGKASAN', ring]];
    h.blok.forEach(function (b) {
      var rows = [h.kolom.slice()].concat(b.baris), jml = h.kolom.map(function () { return ''; }); jml[0] = 'TOTAL';
      if (DO) { var iT = h.kolom.indexOf('Netto (ton)'), iK = h.kolom.indexOf('Netto (kg)'); if (iT > -1) jml[iT] = b.ton; if (iK > -1) jml[iK] = b.baris.reduce(function (s, r) { return s + (typeof r[iK] === 'number' ? r[iK] : 0); }, 0); jml[1] = b.baris.length + ' tiket / ' + b.rit + ' rit'; }
      else { var iR = h.kolom.indexOf('Total (Rp)'); if (iR > -1) jml[iR] = b.total; jml[1] = b.baris.length + ' nota'; }
      if (b.baris.length) rows.push(jml);
      sheets.push([(DO ? 'DO ' : '') + b.nama, rows]);
    });
    return sheets;
  }
  function selesai(no, pesan, isInfo) { if (no !== urut) return; sibuk = ''; if (isInfo) { info = pesan; galat = ''; } else { galat = pesan; info = ''; } gambar(); }
  function excel() {
    var c = cekIsi(); if (c) { galat = c; info = ''; return gambar(); }
    if (!window.WHL_EKSPOR) { galat = 'Modul Excel belum termuat. Tutup lalu buka lagi app.'; return gambar(); }
    var no = ++urut, q = minta(); sibuk = 'excel'; galat = info = ''; gambar();
    panggil('eksBayData', q, 90000).then(function (h) {
      if (no !== urut) return;
      if (!h || !h.ok) return selesai(no, (h && h.pesan) || 'Excel belum bisa dibuat.');
      if (!h.jumlah) return selesai(no, 'Tidak ada data di rentang ini.');
      window.WHL_EKSPOR.excel(h.judul, lembarExcel(h), roti);
      selesai(no, 'Excel <b>' + esc(h.judul) + '</b>: ' + h.jumlah + ' baris (' + h.blok.map(function (b) { return esc(b.nama) + ' ' + b.baris.length; }).join(', ') + ').', true);
    }, function (e) { if (e.sesi) { sibuk = ''; return; } selesai(no, galatTeks(e)); });
  }
  function pdf() {
    var c = cekIsi(); if (c) { galat = c; info = ''; return gambar(); }
    var no = ++urut, q = minta(); sibuk = 'pdf'; galat = info = ''; gambar();
    panggil('eksBayPdf', q, 150000).then(function (h) {
      if (no !== urut) return;
      if (!h || !h.ok || !h.b64) return selesai(no, (h && h.pesan) || 'PDF belum bisa dibuat.');
      if (window.WHL_EKSPOR) window.WHL_EKSPOR.buka(h.nama, h.b64, 'application/pdf', roti); else if (window.WHL_BERKAS) window.WHL_BERKAS.buka(h.nama, h.b64, 'application/pdf');
      selesai(no, 'PDF <b>' + esc(h.nama) + '</b> siap (' + h.jumlah + ' baris).', true);
    }, function (e) { if (e.sesi) { sibuk = ''; return; } selesai(no, galatTeks(e)); });
  }

  /* ---------- ketukan ---------- */
  function geser(iso, n) { var d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) + n * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function klik(ev) {
    var b = ev.target.closest('[data-e]'); if (!b || !el || !el.contains(b) || b.disabled) return; var g = b.getAttribute('data-e'), i = g.indexOf(':'), n = i < 0 ? g : g.slice(0, i), v = i < 0 ? '' : g.slice(i + 1);
    if (n === 'tutup') return tutup();
    if (sibuk) return roti('Tunggu, export masih disiapkan.');
    if (n === 'jenis') { S.jenis = v === 'NOTA' ? 'NOTA' : 'DO'; galat = info = ''; return gambar(); }
    if (n === 'blok') { var p = S.blok[S.jenis]; p[v] = p[v] === false; galat = ''; return gambar(); }
    if (n === 'cepat') { var t = hariIni(); if (v === 'ini') S.dari = S.sampai = t; else if (v === '7') { S.sampai = t; S.dari = geser(t, -6); } else if (v === 'bulan') { S.dari = t.slice(0, 8) + '01'; S.sampai = t; } else { var a = geser(t.slice(0, 8) + '01', -1); S.dari = a.slice(0, 8) + '01'; S.sampai = a; } galat = ''; return gambar(); }
    if (n === 'excel') return excel(); if (n === 'pdf') return pdf();
  }
  function ubah(ev) { var e = ev.target, k = e.getAttribute('data-v'); if (!k) return; if (k === 'lambung') { if (ev.type === 'change') S.lambung = e.value; return; } S[k] = e.value; if (galat) { galat = ''; var x = el.querySelector('.ebGalat'); if (x) x.remove(); } }

  window.WHL_EKSBAY = { buka: buka, tutup: tutup, terbuka: function () { return !!el; }, _uji: { S: S, lembarExcel: lembarExcel, cekIsi: cekIsi } };
})();
