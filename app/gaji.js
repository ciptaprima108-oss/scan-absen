/* WHL App — GAJI DRIVER (gaji-driver-app-15nov, Andro 15 Nov 2026).
 * Reza: admin / pimpinan / penuh / pengawas cek kira-kira gaji driver masih berapa setelah dipotong kasbon & cicilan HP.
 * Angka dihitung server DASHBOARD (GajiPusat.gs = rumus Gaji Input DO yang sama), lewat api pusat (kontrak KONTRAK-APP.md Dodi):
 *   pusatGajiDriver [token, periode 'yyyy-MM' | '', paksa]  -> {ok, periode, periodes, total, driver[], unit[], staf[] (bolehStaf), terbawaSiap, terbawaMulai, tutupBuku, diambil, dariCache}
 *   pusatKasbonPdf [token, id]        -> {ok, nama, b64}   (surat pernyataan cicilan karyawan, dari tab Cicilan karyawan)
 *   pusatCicilanStafPdf [token, per]  -> {ok, nama, b64}   (rekap potongan cicilan HP karyawan untuk HRD)
 * Hak: menu tampil kalau peran admin/pimpinan/penuh/pengawas DAN pusatPing memuat pusatGajiDriver; server juga menolak peran lain.
 * Angka TIDAK disimpan di HP (cuma di memori selama app terbuka, dibuang saat keluar akun).
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {};
  var PERAN = ['admin', 'pimpinan', 'penuh', 'pengawas'];
  var NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var CTX = null, lapisEl = null, H = null, galat = '', memuat = false, urutan = 0, tab = 'driver', cari = '', periode = '', terbuka = {};
  var tumpukG = []; /* gaya-a-gaji-17des: layar dalam (rincian driver / unit / arsip), kosong = layar utama */
  var SIMPAN = {}; // hasil per periode selama app terbuka (bukan di penyimpanan HP)

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function IK(n, c) { return window.WHL_IKON ? window.WHL_IKON(n, c) : ''; }
  function sesi() { return CTX && CTX.sesi(); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function num(n, d) { return (Number(n) || 0).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '−' : '') + 'Rp ' + Math.abs(n).toLocaleString('id-ID'); }
  function bulan(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? NB[+m[2] - 1] + ' ' + m[1] : String(p || ''); }
  function bulanPendek(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? NB[+m[2] - 1].slice(0, 3) + ' ' + m[1].slice(2) : String(p || ''); }
  function norm(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function serverPunya() { var X = API.Pusat; return !!(X.punya && X.punya('pusatGajiDriver')); }
  /* v3.14 akses-gaji-15nov: hak dari server lewat pusatGajiAkses (ringan) -> {bolehGaji, bolehStaf, bolehAcc, bolehAjuDriver, bolehAjuDiri}.
     Server lama (belum punya pusatGajiAkses) = perilaku 3.13 (peran admin/pimpinan/penuh/pengawas). */
  var AKSES = null; // { akun, h }
  function aksesBaru() { var X = API.Pusat; return !!(X.punya && X.punya('pusatGajiAkses')); }
  function akunDari(S) { return String((S && (S.idProfil || S.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  /** flag hak akun ini (null = belum terbaca / server lama) */
  function akses(S) { S = S || sesi(); return AKSES && S && AKSES.akun === akunDari(S) ? AKSES.h : null; }
  function muatAkses(ctx) {
    CTX = ctx || CTX; var S = sesi(); if (!S || !S.user || !aksesBaru()) return Promise.resolve(null);
    var akun = akunDari(S), kunci = 'whlGajiAkses_' + akun, Simpan = API.Simpan;
    var dariHp = AKSES && AKSES.akun === akun ? Promise.resolve() : Simpan.ambil(kunci).then(function (v) { try { var c = JSON.parse(v || 'null'); if (c && typeof c === 'object' && !AKSES) AKSES = { akun: akun, h: c }; } catch (e) { /* */ } });
    return dariHp.then(function () {
      return API.Pusat.gajiAkses(S).then(function (h) {
        if (h && h.ok) { var a = { bolehGaji: !!h.bolehGaji, bolehStaf: !!h.bolehStaf, bolehAcc: !!h.bolehAcc, bolehAjuDriver: !!h.bolehAjuDriver, bolehAjuDiri: h.bolehAjuDiri !== false }; AKSES = { akun: akun, h: a }; Simpan.taruh(kunci, JSON.stringify(a)); }
        return akses(S);
      }, function () { return akses(S); });
    });
  }
  function boleh(S) {
    S = S || sesi(); if (!S || !S.user || S.user.peran === 'driver' || !serverPunya()) return false;
    if (aksesBaru()) { var A = akses(S); return !!(A && (A.bolehGaji || A.bolehStaf)); }
    return PERAN.indexOf(S.user.peran) >= 0;
  }
  /** judul menu: "Cicilan karyawan" kalau cuma boleh rekap karyawan */
  function judul(S) { var A = aksesBaru() ? akses(S) : null; return A && !A.bolehGaji && A.bolehStaf ? 'Cicilan karyawan' : 'Gaji driver'; }
  function gajiOk() { var A = aksesBaru() ? akses() : null; if (H && H.bolehGaji === false) return false; if (A && !A.bolehGaji) return false; return true; }
  function stafOk() { var A = aksesBaru() ? akses() : null; if (H) return !!H.bolehStaf; return !!(A && A.bolehStaf); }

  /* sisa gaji tampil tidak minus; merah kalau habis karena potongan (atau gaji rit sendiri minus) */
  function chipBayar(o) { if (o.ritDibayar == null || !o.rit) return ''; return o.ritDibayar >= o.rit ? '<span class="gjiChip" style="background:#dcfce7;color:#166534">✅ Dibayar</span>' : '<span class="gjiChip kuning">⏳ Belum</span>'; } /* gaji-app-ikut-gpe-2des */
  function sisaTampil(o) { return Math.max(0, Number(o.bersih) || 0); } /* = yang dibayar, untuk jumlah */
  /* sisa-gaji-jelas-15des (Reza: "Harusnya - dong kenapa 0?"): sisa gaji per driver ditulis apa adanya, boleh minus. Bulan yang sudah tutup buku tidak berubah. */
  function sisaAsli(o) { return window.WHL_SISA ? window.WHL_SISA.asli(o, !!(H && H.tutupBuku)) : sisaTampil(o); }
  function rpS(n) { return window.WHL_SISA ? window.WHL_SISA.rp(n) : rp(n); }
  function minusL(L) { return window.WHL_SISA ? window.WHL_SISA.minus(L, !!(H && H.tutupBuku)) : { rp: 0, n: 0 }; }
  var MERAH = 'color:var(--tMerah)';
  function habis(o) { var b = Number(o.bersih) || 0; return b < 0 || (b <= 0 && ((Number(o.dipotong) || 0) > 0 || (Number(o.gajiKotor) || 0) < 0 || (Number(o.terbawa) || 0) > 0)); } /* estimasi-13des: semua yang sisa gajinya Rp 0 */
  function minusK(o) { return (Number(o.gajiKotor) || 0) < 0; }

  /* ---------- gaya (ikut variabel tema app) ---------- */
  function pasangGaya() {
    if (document.getElementById('gjiGaya')) return;
    var st = document.createElement('style'); st.id = 'gjiGaya';
    st.textContent = [
      '.gjiLapis .ksnKp .sp{flex:1}',
      '.gjiLapis .ksnKp .kb.segar{font-size:20px;opacity:.9}',
      '.gjiLapis .ksnKp .kb.segar.putar{animation:gjiPutar 1s linear infinite}',
      '@keyframes gjiPutar{to{transform:rotate(360deg)}}',
      '.gjiLapis .ksnIsi.redup{opacity:.55;transition:opacity .2s}',
      '.gjiTab{grid-template-columns:repeat(var(--n,2),1fr)}',
      '.gjiCari{position:relative;margin:0 0 10px}.gjiCari input{padding-left:38px}.gjiCari .ikn{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:18px;height:18px;opacity:.6}',
      '.gjiHero .jd{font-size:13px;font-weight:700;color:var(--redup)}',
      '.gjiHero .ag{font-size:30px;font-weight:900;letter-spacing:-.5px;line-height:1.15;margin:2px 0 4px;font-variant-numeric:tabular-nums}',
      '.gjiHero .pn{font-size:12.5px;color:var(--redup)}',
      '.gjiEmpat{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}',
      '.gjiEmpat>div{background:var(--panel2);border-radius:14px;padding:9px 11px;min-width:0}',
      '.gjiEmpat small{display:block;font-size:11.5px;color:var(--redup);font-weight:700}',
      '.gjiEmpat b{display:block;font-size:16px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.gjiEmpat .merah b{color:var(--tMerah)}',
      '.gjiKartu{display:block;width:100%;text-align:left;background:var(--panel);border:1px solid var(--garis);border-left:4px solid var(--utama,#1565C0);border-radius:14px;padding:11px 12px;margin-bottom:8px;color:var(--teks)}',
      '.gjiKartu.habis{border-left-color:var(--merah);background:linear-gradient(90deg,rgba(220,76,76,.09),rgba(220,76,76,0) 60%),var(--panel)}',
      '.gjiKartu .at{display:flex;align-items:flex-start;gap:10px}',
      '.gjiKartu .nm{flex:1;min-width:0}.gjiKartu .nm b{display:block;font-size:14.5px;line-height:1.3;word-break:break-word}',
      '.gjiKartu .nm small{display:block;font-size:12px;color:var(--redup);margin-top:2px}',
      '.gjiKartu .ss{flex:none;text-align:right;font-variant-numeric:tabular-nums}.gjiKartu .ss small{display:block;font-size:11px;color:var(--redup);font-weight:700}',
      '.gjiKartu .ss b{display:block;font-size:16px;color:var(--tHijau)}.gjiKartu.habis .ss b{color:var(--teks)}',
      '.gjiMini{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:9px}',
      '.gjiMini div{background:var(--panel2);border-radius:10px;padding:6px 7px;min-width:0}',
      '.gjiMini small{display:block;font-size:10.5px;color:var(--redup);font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.gjiMini b{display:block;font-size:12.5px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.gjiTerbawa{margin-top:8px;font-size:12px;font-weight:700;color:var(--tKuning);display:flex;gap:6px;align-items:center}',
      '.gjiRinci{margin-top:10px;padding-top:4px;border-top:1px dashed var(--garis)}',
      '.gjiBaris{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid var(--garis);font-size:13px}',
      '.gjiBaris:first-child{border-top:0}.gjiBaris span{color:var(--redup);min-width:0}.gjiBaris span small{display:block;font-size:11px}',
      '.gjiBaris b{font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right}',
      '.gjiBaris.tot{font-weight:800}.gjiBaris.tot span{color:var(--teks)}',
      '.gjiSub{font-size:11.5px;font-weight:800;color:var(--redup);text-transform:uppercase;letter-spacing:1px;margin:10px 0 2px}',
      '.gjiChip{display:inline-block;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:99px;margin-left:5px;vertical-align:1px}',
      '.gjiChip.merah{background:#fde2e2;color:#c62828}.gjiChip.kuning{background:#fdf3e1;color:#9a5b00}.gjiChip.abu{background:var(--panel2);color:var(--redup)}',
      'html[data-tema="gelap"] .gjiChip.merah{background:#3a1620;color:#fca5a5}html[data-tema="gelap"] .gjiChip.kuning{background:#3a2a10;color:#fcd34d}',
      '.gjiKaki{font-size:12px;color:var(--redup);line-height:1.55;margin:14px 4px 0}',
      '.gjiMuat{text-align:center;padding:30px 10px;color:var(--redup);font-size:13px}',
      '.gjiKosong{text-align:center;padding:22px 12px;color:var(--redup);font-size:13.5px}',
      '.gjiJumlah{font-size:12px;color:var(--redup);margin:0 4px 8px}',
      /* gaya-a-gaji-17des */
      '.gjiA4{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:8px;padding:10px}',
      '.gjiA4>div{min-width:0;padding:9px 11px;border-radius:12px;background:rgba(127,127,127,.09)}',
      '.gjiA4 small{display:block;font-size:11.5px;opacity:.78;font-weight:700;line-height:1.3}',
      '.gjiA4 b{display:block;font-size:clamp(14px,4.3vw,17px);font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;margin-top:2px}',
      '.gjiA4 .merah{grid-column:1/-1}.gjiA4 .merah b,.gjiA4 .merah small{color:var(--tMerah)}.gjiA4 .kuning b{color:var(--tKuning)}',
      '@media(max-width:360px){.gjiA4{grid-template-columns:1fr 1fr;gap:6px;padding:8px}.gjiA4>div{padding:8px 9px}.gjiA4 b{font-size:14px}}',
      '.gjiNom{font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}.gjiNom.plus{color:var(--tHijau)}.gjiNom.minus{color:var(--tMerah)}',
      '.gjiKetA{display:block;font-size:12px;font-weight:700;margin-top:4px;text-align:left}.gjiKetA.kuning{color:var(--tKuning)}.gjiKetA.merah{color:var(--tMerah)}',
      '.gjiCariA{position:relative;margin:2px 0 10px}.gjiCariA .w3-ik{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:18px;height:18px;opacity:.6}.gjiCariA input{padding-left:38px;width:100%;box-sizing:border-box}',
      '.gjiRinciA{padding:4px 14px 10px;margin-top:10px}.gjiRinciA .gjiBaris span{color:inherit;opacity:.8}',
      '.gjiLebar{width:100%;margin:2px 0 10px}.gjiJml{margin:2px 4px 8px}.gjiRedup{opacity:.55;transition:opacity .2s}',
      '.gjiSegar.putar .w3-ik{animation:gjiPutar 1s linear infinite}.gjiKakiA{margin:14px 4px 0;line-height:1.55}',
      '.gjiBagA{margin-top:12px;padding:10px 12px}.gjiBagA .w3-baris{margin-top:6px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      pasangGaya();
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis gjiLapis' + (W3() ? ' w3-layar' : ''); document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik);
      lapisEl.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'gjiCari') { cari = ev.target.value; var d = document.getElementById('gjiDaftar'); if (d) d.innerHTML = W3() ? daftarA() : daftarHtml(); } });
    }
    if (W3()) { gambarA(false); return; } /* gaya-a-gaji-17des */
    lapisEl.classList.remove('w3-layar');
    var gulir = lapisEl.querySelector('.ksnIsi'), y = gulir ? gulir.scrollTop : 0;
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-g="kembali" aria-label="Kembali">‹</button><div class="nm">' + (gajiOk() ? 'Perkiraan<b>Gaji driver' : 'Rekap HRD<b>Cicilan karyawan') + '</b></div><span class="sp"></span>'
      + '<button type="button" class="kb segar' + (memuat ? ' putar' : '') + '" data-g="segar" aria-label="Hitung ulang">⟳</button></div>'
      + '<div class="ksnIsi' + (memuat && H ? ' redup' : '') + '">' + isi() + '</div>';
    var g2 = lapisEl.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
  }
  function tutup() { tumpukG = []; if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); }

  function buka(ctx) {
    CTX = ctx || CTX;
    if (window.WHL_GAJIMTB && window.WHL_GAJIMTB.mtb && window.WHL_GAJIMTB.mtb()) { window.WHL_GAJIMTB.buka({ sesi: sesi, roti: roti, sesiHabis: CTX && CTX.sesiHabis }); return; } /* gaji-mtb-21des susulan-menu: MURATARA -> layar Gaji MTB (angka = Input DO MTB); SERVO tetap */
    if (!boleh()) { roti('Gaji driver khusus admin, pengawas, dan orang yang ditunjuk.'); return; }
    if (!gajiOk()) tab = 'staf'; else if (tab === 'staf' && !stafOk()) tab = 'driver';
    terbuka = {}; tumpukG = []; lapis(); muat(false);
  }
  function muat(paksa) {
    var k = periode || 'KINI', saya = ++urutan;
    if (!paksa && SIMPAN[k] && Date.now() - SIMPAN[k].t < 10 * 60000) { H = SIMPAN[k].h; galat = ''; memuat = false; lapis(); return; }
    memuat = true; galat = ''; lapis();
    API.Pusat.gajiDriver(sesi(), periode, !!paksa).then(function (h) {
      if (saya !== urutan) return;
      memuat = false;
      if (h && h.login === false) { galat = 'Sesi habis. Keluar lalu masuk lagi.'; H = null; }
      else if (!h || !h.ok) { galat = (h && h.pesan) || 'Data gaji belum bisa diambil.'; if (h && h.tolak) H = null; }
      else { H = h; periode = h.periode; SIMPAN[periode] = SIMPAN[k] = { t: Date.now(), h: h }; if (tab === 'staf' && !h.bolehStaf) tab = 'driver'; if (h.bolehGaji === false) tab = 'staf'; if (paksa) roti(h.dariCache ? 'Baru saja dihitung, ini data terakhir' : 'Data terbaru dimuat'); }
      if (lapisEl) lapis();
    }, function (e) {
      if (saya !== urutan) return;
      memuat = false; galat = /tidak dikenal/i.test(String(e && e.message)) ? 'Server Pusat belum dipasang fitur Gaji driver.' : String((e && e.message) || 'Gagal memuat.');
      if (lapisEl) lapis();
    });
  }

  /** percepat-app-16nov A5: hitung gaji periode berjalan di BELAKANG (server dingin 20-40 dtk). Hasil cuma di memori (aturan gaji.js: angka tidak disimpan di HP). */
  function pramuat(ctx) {
    CTX = ctx || CTX; if (!boleh()) return; if (window.WHL_GAJIMTB && window.WHL_GAJIMTB.mtb && window.WHL_GAJIMTB.mtb()) return; /* gaji-mtb-21des susulan-menu: MURATARA tidak pramuat gaji DASHBOARD */
    if (SIMPAN.KINI && Date.now() - SIMPAN.KINI.t < 10 * 60000) return;
    API.Pusat.gajiDriver(sesi(), '', false).then(function (h) {
      if (!h || !h.ok || SIMPAN.KINI && Date.now() - SIMPAN.KINI.t < 10 * 60000) return;
      SIMPAN[h.periode] = SIMPAN.KINI = { t: Date.now(), h: h };
      if (lapisEl && !H && memuat === false) { H = h; periode = h.periode; lapis(); }
    }, function () { /* diam: dibuka biasa nanti */ });
  }

  /* ---------- isi ---------- */
  function isi() {
    var h = '';
    var per = (H && H.periodes) || [];
    if (per.length) h += '<div class="saring" role="group" aria-label="Periode">' + per.slice(0, 6).map(function (p) { var on = p === (H && H.periode); return '<button type="button" class="' + (on ? 'on' : '') + '" data-g="per:' + esc(p) + '" aria-pressed="' + on + '">' + esc(bulanPendek(p)) + '</button>'; }).join('') + '</div>';
    if (galat && !H) return h + '<div class="kartu kosongKm">' + IK('alarm', 'besar') + '<b>Gaji driver belum bisa dibuka</b><small>' + esc(galat) + '</small><button type="button" class="tKecil" data-g="ulang" style="margin-top:10px">Coba lagi</button></div>';
    if (!H) return h + '<div class="kartu gjiMuat"><span class="putar"></span><br>' + (gajiOk() ? 'Menghitung gaji driver…' : 'Memuat cicilan karyawan…') + '<br><small>Pertama kali bisa 20–40 detik (server membaca DO, kasbon, cicilan).</small></div>';
    if (galat) h += '<div class="pitaData gagal">' + IK('alarm') + '<span>' + esc(galat) + ' Angka di bawah dari muatan sebelumnya.</span></div>';
    if (H.tutupBuku) h += '<div class="pitaData">' + IK('centang') + '<span>Gaji ' + esc(bulan(H.periode)) + ' sudah tutup buku — angka FINAL.</span></div>';
    else h += '<div class="pitaData">' + IK('alarm') + '<span>Angka <b>PERKIRAAN</b>: dihitung dari DO yang sudah masuk, berubah tiap hari sampai tutup buku.</span></div>'; /* gaji-app-ikut-rombak-3des */
    if (H.statusBayar) { var SBp = H.statusBayar, nB = (H.driver || []).reduce(function (s, o) { return s + (Number(o.ritDibayar) || 0); }, 0), nR = (H.driver || []).reduce(function (s, o) { return s + (Number(o.rit) || 0); }, 0); /* gaji-app-ikut-gpe-2des */
      h += '<div class="pitaData' + (nR && nB >= nR ? '' : ' gagal') + '">' + IK(nR && nB >= nR ? 'centang' : 'alarm') + '<span>' + (nR && nB >= nR ? '✅ Gaji ' + esc(bulan(H.periode)) + ' sudah dibayar' : '⏳ ' + num(nB) + ' dari ' + num(nR) + ' rit sudah dibayar') + ' · ' + (SBp.gpe ? 'rekap GPE diunggah (' + num(SBp.gpe.n) + ' rit)' : 'dicocokkan dengan GPE di akhir bulan') + '.</span></div>'; }
    if (!H.terbawaSiap && H.terbawaMulai && H.periode > H.terbawaMulai) h += '<div class="pitaData gagal">' + IK('alarm') + '<span>Bulan lalu belum tutup buku: sisa kasbon terbawa belum ikut dihitung.</span></div>';

    if (!gajiOk()) { /* v3.14: cuma hak rekap cicilan karyawan (tanpa angka gaji driver) */
      h += '<button type="button" class="tKecil" data-g="rekapStaf" style="width:100%;margin:0 0 10px">' + IK('dokumen') + ' Rekap PDF untuk HRD · ' + esc(bulan(H.periode)) + '</button>';
      return h + '<div id="gjiDaftar">' + stafHtml() + '</div><div class="gjiKaki">Rekap potongan cicilan HP karyawan untuk HRD. Gaji karyawan tidak dihitung sistem.</div>';
    }
    var T = H.total || {}, DL = H.driver || [];
    /* jumlah sisa = jumlah sisa tampil per driver (tidak minus), "habis" = sisa Rp 0 karena potongan atau gaji rit minus */
    var sisaTot = DL.length ? DL.reduce(function (s, o) { return s + sisaTampil(o); }, 0) : Math.max(0, T.bersih), nHabis = DL.length ? DL.filter(habis).length : T.minus, MN = minusL(DL);
    h += '<div class="kartu gjiHero"><div class="jd">' + (H.tutupBuku ? 'Sisa gaji' : 'Perkiraan sisa gaji') + ' · ' + esc(bulan(H.periode)) + '</div><div class="ag">' + esc(rp(sisaTot)) + '</div>'
      + '<div class="pn">' + num(T.driver) + ' driver · ' + num(T.rit) + ' rit' + '</div>' + (T.tunggu ? '<div class="pn">' + num(T.tunggu) + ' trip gantung, belum dihitung' + (T.tungguUj != null ? ' · UJ ' + esc(rp(T.tungguUj)) + ' · ' + num(T.tungguSolar) + ' L' : '') + '</div>' : '') + '<div class="pn">' + (H.tutupBuku ? 'Final, sudah tutup buku' : H.statusBayar && H.statusBayar.gpe ? 'File GPE sudah masuk, sedang dicocokkan' : '') + '</div>'
      + '<div class="gjiEmpat"><div><small>Gaji kotor</small><b>' + esc(rp(T.gajiKotor)) + '</b></div><div><small>Dipotong</small><b>' + esc(rp(T.dipotong)) + '</b></div>'
      + '<div><small>Cicilan HP</small><b>' + esc(rp(T.potCicilan)) + '</b></div><div><small>Kasbon</small><b>' + esc(rp((Number(T.potKasbon) || 0) - (Number(T.potUj) || 0))) + '</b></div>'
      + (T.terbawa ? '<div><small>Kasbon terbawa</small><b style="color:var(--tKuning)">' + esc(rp(T.terbawa)) + '</b></div>' : '')
      + (MN.n ? '<div class="merah"><small>Gaji minus, ' + num(MN.n) + ' driver</small><b>' + esc(rpS(MN.rp)) + '</b><small>dibawa ke bulan depan, tidak mengurangi sisa gaji di atas</small></div>' : nHabis ? '<div class="merah"><small>Sisa gaji Rp 0</small><b>' + num(nHabis) + ' driver</b></div>' : '') + '</div></div>';

    var tabs = [['driver', 'Per driver'], ['unit', 'Per unit']]; if (stafOk()) tabs.push(['staf', 'Cicilan karyawan']);
    h += '<div class="segmen gjiTab" style="--n:' + tabs.length + '">' + tabs.map(function (t) { return '<button type="button" data-g="tab:' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    if (tab !== 'staf') h += '<div class="gjiCari">' + IK('cari') + '<input id="gjiCari" class="isian" type="search" autocomplete="off" placeholder="Cari nama driver / lambung" value="' + esc(cari) + '"></div>';
    else h += '<button type="button" class="tKecil" data-g="rekapStaf" style="width:100%;margin:0 0 10px">' + IK('dokumen') + ' Rekap PDF untuk HRD</button>';
    h += '<div id="gjiDaftar">' + daftarHtml() + '</div>';
    if (tab !== 'staf') h += catatanStafHtml();
    if (tab !== 'staf') h += arsipHtml(); /* gaji-app-ikut-rombak-3des */
    h += '<div class="gjiKaki">Angka perkiraan dari server (rumus sama dengan Gaji di Input DO). Sisa gaji minus = yang dibayar Rp 0 dan kekurangannya dibawa ke bulan depan. Jumlah di atas hanya yang dibayar. '
      + 'Dihitung ' + esc(String(H.diambil || '-')) + ' WIB' + (H.dariCache ? ' (simpanan ≤10 menit, tekan ⟳ untuk hitung ulang)' : '') + '.</div>';
    return h;
  }
  /* v3.24 (DASHBOARD V511): catatanStaf [{nama, rit, gajiKotor, potongan, voucher[], trip[]}] = catatan atas nama staf (mis. pengawas) yang
     dikeluarkan dari daftar driver -> kotak peringatan merah kecil, khusus admin / pimpinan. Server lama (tanpa field) = tidak tampil. */
  function bolehLihatCatatan() { var S = sesi(); return !!(S && S.user && (S.user.admin || ['admin', 'pimpinan', 'penuh'].indexOf(S.user.peran) >= 0)); }
  function teksVoucher(v) {
    if (v == null) return ''; if (typeof v !== 'object') return String(v);
    var no = v.no || v.nomor || v.kode || v.voucher || v.id || '', nil = v.nilai != null ? v.nilai : v.total != null ? v.total : v.jumlah != null ? v.jumlah : v.rp;
    return [no, nil != null && nil !== '' ? rp(nil) : '', v.tgl || v.tanggal || ''].filter(Boolean).join(' · ');
  }
  function catatanStafHtml() {
    var C = H && Array.isArray(H.catatanStaf) ? H.catatanStaf : []; if (!C.length || !bolehLihatCatatan()) return '';
    return '<div class="gjiCatStaf" style="margin:12px 0 4px;border:1px solid #f3b4b4;background:#fdecec;color:#9b1c1c;border-radius:12px;padding:10px 12px;font-size:12.5px;line-height:1.5">'
      + '<b style="display:block;font-size:13px;margin-bottom:4px">⚠ Catatan atas nama staf (' + C.length + ')</b><div style="opacity:.85;margin-bottom:4px">Tidak dihitung sebagai gaji driver. Cek apakah DO / voucher ini salah nama.</div>'
      + C.map(function (c) {
        var V = (Array.isArray(c.voucher) ? c.voucher : []).map(teksVoucher).filter(Boolean), Tr = Array.isArray(c.trip) ? c.trip.length : 0;
        return '<div style="border-top:1px dashed #f3b4b4;padding-top:5px;margin-top:5px"><b>' + esc(c.nama || '-') + '</b>'
          + ' · ' + num(c.rit || Tr || 0) + ' rit' + (c.gajiKotor ? ' · kotor ' + esc(rp(c.gajiKotor)) : '') + (c.potongan ? ' · potongan ' + esc(rp(c.potongan)) : '')
          + (V.length ? '<br>Voucher: ' + V.map(esc).join(', ') : '') + '</div>';
      }).join('') + '</div>';
  }
  function cocok(o) { var q = norm(cari); if (!q) return true; return norm(o.driver).indexOf(q) >= 0 || norm(o.lambung).indexOf(q) >= 0 || (o.lambungList || []).some(function (l) { return norm(l).indexOf(q) >= 0; }) || (o.driverList || []).some(function (n) { return norm(n).indexOf(q) >= 0; }); }
  function daftarHtml() {
    if (!H) return '';
    if (tab === 'staf') return stafHtml();
    if (tab === 'unit') {
      var U = (H.unit || []).map(function (u) { return Object.assign({ driverList: u.driver }, u); }).filter(cocok);
      if (!U.length) return '<div class="kartu gjiKosong">' + (cari ? 'Tidak ada unit yang cocok.' : 'Belum ada data unit di periode ini.') + '</div>';
      return '<div class="gjiJumlah">' + U.length + ' unit</div>' + U.map(kartuUnit).join('');
    }
    var D = (H.driver || []).slice().sort(function (a, b) { return String(a.driver).localeCompare(String(b.driver)); }).filter(cocok);
    if (!D.length) return '<div class="kartu gjiKosong">' + (cari ? 'Tidak ada driver yang cocok.' : 'Belum ada ritase di periode ini.') + '</div>';
    return '<div class="gjiJumlah">' + D.length + ' driver' + (cari ? ' cocok' : '') + '</div>' + D.map(kartuDriver).join('');
  }
  function baris(a, b, k, gaya) { return '<div class="gjiBaris"><span>' + esc(a) + (k ? '<small>' + esc(k) + '</small>' : '') + '</span><b' + (gaya ? ' style="' + gaya + '"' : '') + '>' + esc(b) + '</b></div>'; }
  /* tutup-buku-otomatis-2des: status potong per kasbon / cicilan (urutan & teks sama dengan halaman Gaji Input DO tobPotongRinci):
     cicilan HP -> sisa kasbon bulan lalu -> kasbon bulan ini urut tanggal (setoran menambah) -> kasbon dari retur; jumlah terpotong = o.dipotong.
     'dibayar' = gaji bulan ini tutup buku, atau semua rit driver sudah dicap DIBAYAR. */
  function bulanDepan(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); if (!m) return ''; var y = +m[1], b = +m[2] + 1; if (b > 12) { b = 1; y++; } return y + '-' + ('0' + b).slice(-2); }
  function potongRinci(o) {
    var per = (H && H.periode) || periode, bln = bulan(per), dep = bulan(bulanDepan(per)), sisa = Number(o.dipotong) || 0;
    var dibayar = !!(H && H.tutupBuku) || (Number(o.rit) > 0 && o.ritDibayar != null && Number(o.ritDibayar) >= Number(o.rit));
    function teks(jml) { var p = Math.max(0, Math.min(sisa, jml)); sisa -= p; var s = jml - p;
      if (!dibayar) return '⏳ belum dipotong' + (s > 0 ? ' · gaji kurang, ' + rp(s) + ' akan terbawa ke ' + dep : ' (dipotong saat gaji ' + bln + ' dibayar)');
      return s <= 0 ? '✔ sudah dipotong (gaji ' + bln + ')' : p > 0 ? '✔ dipotong ' + rp(p) + ' (gaji ' + bln + ') · ↪ ' + rp(s) + ' terbawa ke gaji ' + dep : '↪ belum terpotong, terbawa ke gaji ' + dep; }
    var out = { cic: [], masuk: '', kas: {}, retur: '' };
    (o.cicilanRinci || []).forEach(function (c) { out.cic.push(teks(Number(c.potong) || 0)); });
    if (o.kasbonMasuk) out.masuk = teks(Number(o.kasbonMasuk) || 0);
    (o.kasbonRinci || []).map(function (k, i) { return { k: k, i: i }; }).sort(function (a, b) { return String(a.k.tgl).localeCompare(String(b.k.tgl)) || a.i - b.i; }).forEach(function (x) {
      if (x.k.jenis === 'BAYAR') { sisa += Number(x.k.jumlah) || 0; out.kas[x.i] = '↩ setoran (mengurangi kasbon)'; return; }
      if (x.k.jenis === 'KASBON') out.kas[x.i] = teks(Number(x.k.jumlah) || 0); });
    if (o.kasbonRetur) out.retur = teks(Number(o.kasbonRetur) || 0);
    return out;
  }
  function kartuDriver(o) {
    var kunci = 'd:' + o.driver, buka = !!terbuka[kunci], hb = habis(o), potKas = (Number(o.potKasbon) || 0) + (Number(o.kasbonMasuk) || 0) - (Number(o.potUj) || 0);
    var h = '<button type="button" class="gjiKartu' + (hb ? ' habis' : '') + '" data-g="buka:' + esc(kunci) + '" aria-expanded="' + buka + '"><div class="at">'
      + '<span class="nm"><b>' + esc(o.driver) + (hb ? '<span class="gjiChip merah">' + (sisaAsli(o) < 0 ? 'Gaji minus' : (Number(o.gajiKotor) || 0) > 0 ? 'Habis dipotong' : 'Belum ada gaji') + '</span>' : '') + chipBayar(o) + '</b><small>' + esc(o.lambung || 'tanpa lambung') + ' · ' + num(o.rit) + ' rit · ' + num(o.ton, 2) + ' t' + (o.tunggu ? ' · ' + num(o.tunggu) + ' gantung' : '') + '</small></span>'
      + '<span class="ss"><small>Sisa gaji</small><b' + (sisaAsli(o) < 0 ? ' style="' + MERAH + '"' : '') + '>' + esc(rpS(sisaAsli(o))) + '</b></span></div>'
      + '<div class="gjiMini"><div><small>Gaji kotor</small><b>' + esc(rp(o.gajiKotor)) + '</b></div><div><small>Cicilan HP</small><b>' + esc(rp(o.potCicilan)) + '</b></div><div><small>Kasbon</small><b>' + esc(rp(potKas)) + '</b></div></div>'
      + (o.terbawa > 0 ? '<div class="gjiTerbawa">↪ ' + ((o.gajiKotor || 0) < 0 ? 'Gaji minus, terbawa' : 'Sisa kasbon terbawa') + ' ke bulan depan ' + esc(rp(o.terbawa)) + '</div>' : '');
    if (buka) h += '<div class="gjiRinci">' + rinciIsi(o) + '</div>';
    return h + '</button>';
  }
  /* gaya-a-gaji-17des: isi rincian satu driver, dipakai kartu lama dan layar rincian gaya A (tulisan sama persis) */
  function rinciIsi(o) {
    var hb = habis(o), h = ''
        + baris('Gaji rit', rp(o.gajiRit), num(o.rit) + ' rit · borongan ' + rp(o.borongan))
        + (o.returRp ? baris('Retur solar', rp(o.returRp)) : '') + (o.potVcr ? baris('Voucher solar', rp(-o.potVcr)) : '') + (o.bonus ? baris('Bonus', rp(o.bonus)) : '') + (o.bonusKm ? baris('Bonus KM unit', rp(o.bonusKm), (o.bonusKmRinci || []).map(function (x) { return x.lambung + ' ' + num(x.km) + ' km'; }).join(', ') + ' · ke driver batangan') : '') + (o.km ? baris('KM dibawa', num(o.km) + ' km') : '') + (H.statusBayar && H.statusBayar.gpe && o.ritKlop != null ? baris('Klop GPE', num(o.ritKlop) + '/' + num(o.rit) + ' rit', o.ritKlop < o.rit ? 'ada rit yang SJB-nya belum ada di rekap GPE' : '') : '') + (o.ritDibayar != null && o.rit ? baris('Status bayar', o.ritDibayar >= o.rit ? '✅ Dibayar' : o.ritDibayar ? '⏳ ' + num(o.ritDibayar) + '/' + num(o.rit) + ' rit dibayar' : '⏳ Belum dibayar') : '') /* gaji-app-ikut-gpe-2des */
        + baris('Gaji kotor', rp(o.gajiKotor), 'sebelum cicilan & kasbon', 'color:var(--teks)')
        + baris('Cicilan HP', rp(-o.potCicilan))
        + (o.tunggu ? baris('Trip gantung, belum dihitung', num(o.tunggu) + ' trip', 'UJ ' + rp(o.tungguUj) + (o.tungguSolar != null ? ' · ' + num(o.tungguSolar) + ' L' : '') + ' · masuk begitu DO dilapor') : '') /* estimasi-13des */
        + baris('Kasbon bulan ini', rp(-((Number(o.potKasbon) || 0) - (Number(o.potUj) || 0))), (o.bayar ? 'sudah dikurangi bayar ' + rp(o.bayar) : '')) + (o.potUj ? baris('Potongan uang jalan', rp(-o.potUj), 'lebihan uang jalan, bukan kasbon') : '')
        + (o.kasbonMasuk ? baris('Sisa kasbon bulan lalu', rp(-o.kasbonMasuk), potongRinci(o).masuk) : '')
        + baris('Total potongan', rp(-o.potongan)) + (o.potongan !== o.dipotong ? baris('Yang bisa dipotong', rp(-o.dipotong), 'dibatasi sampai gaji Rp 0') : '')
        + '<div class="gjiBaris tot"><span>Sisa gaji (perkiraan)</span><b style="color:' + (hb ? 'var(--tMerah)' : 'var(--tHijau)') + '">' + esc(rpS(sisaAsli(o))) + '</b></div>' + (sisaAsli(o) < 0 ? baris('Yang dibayar', rp(sisaTampil(o)), 'kekurangan dibawa ke bulan depan') : '')
        + (o.bersih < 0 ? baris('Catatan', 'gaji rit minus ' + rp(o.bersih), '', 'color:var(--tMerah)') : '')
        + (o.terbawa > 0 ? baris('Terbawa ke bulan depan', rp(o.terbawa), '', 'color:var(--tKuning)') : '');
    {
      var PR = potongRinci(o); /* tutup-buku-otomatis-2des */
      if ((o.cicilanRinci || []).length) h += '<div class="gjiSub">Cicilan HP</div>' + o.cicilanRinci.map(function (c, iC) { return baris(c.barang + (c.lunasCepat ? ' (lunas cepat)' : ''), rp(c.potong), 'ke-' + c.ke + ' dari ' + c.n + ' · sisa ' + rp(c.sisa) + (PR.cic[iC] ? ' · ' + PR.cic[iC] : '')); }).join('');
      if ((o.kasbonRinci || []).length) h += '<div class="gjiSub">Kasbon & bayar</div>' + o.kasbonRinci.map(function (k, iK) { return baris((k.jenis === 'BAYAR' ? 'Bayar · ' : '') + (k.tgl || ''), rp(k.jenis === 'BAYAR' ? -k.jumlah : k.jumlah), [k.ket || '', PR.kas[iK] || ''].filter(String).join(' · ')); }).join('') + (o.kasbonRetur ? baris('Kasbon dari retur', rp(o.kasbonRetur), PR.retur) : '');
      if ((o.lambungList || []).length > 1) h += baris('Lambung', o.lambungList.join(', '));
      if (o.nik) h += baris('NIK / kartu', o.nik);
    }
    return h;
  }
  function kartuUnit(u) {
    var kunci = 'u:' + u.lambung, buka = !!terbuka[kunci], hb = (u.minus || 0) > 0 || (u.bersih <= 0 && u.dipotong > 0), UD = ((H && H.driver) || []).filter(function (o) { return (u.driver || []).indexOf(o.driver) >= 0; }), UM = minusL(UD);
    var h = '<button type="button" class="gjiKartu' + (hb ? ' habis' : '') + '" data-g="buka:' + esc(kunci) + '" aria-expanded="' + buka + '"><div class="at">'
      + '<span class="nm"><b>' + esc(u.lambung) + (u.minus ? '<span class="gjiChip merah">' + u.minus + ' minus</span>' : '') + '</b><small>' + (u.driver || []).length + ' driver · ' + num(u.rit) + ' rit · ' + num(u.ton, 2) + ' t</small></span>'
      + '<span class="ss"><small>Sisa gaji</small><b' + (u.bersih > 0 ? ' style="color:var(--tHijau)"' : UM.n ? ' style="' + MERAH + '"' : '') + '>' + esc(UM.n && !(u.bersih > 0) ? rpS(UM.rp) : rp(Math.max(0, u.bersih))) + '</b>' + (UM.n && u.bersih > 0 ? '<small style="' + MERAH + '">' + UM.n + ' driver ' + esc(rpS(UM.rp)) + '</small>' : '') + '</span></div>'
      + '<div class="gjiMini"><div><small>Gaji kotor</small><b>' + esc(rp(u.gajiKotor)) + '</b></div><div><small>Cicilan HP</small><b>' + esc(rp(u.potCicilan)) + '</b></div><div><small>Kasbon</small><b>' + esc(rp(u.potKasbon)) + '</b></div></div>'
      + (u.terbawa > 0 ? '<div class="gjiTerbawa">↪ Sisa kasbon terbawa ' + esc(rp(u.terbawa)) + '</div>' : '');
    if (buka) {
      var D = (H.driver || []).filter(function (o) { return (u.driver || []).indexOf(o.driver) >= 0; });
      h += '<div class="gjiRinci"><div class="gjiSub">Driver di unit ini</div>' + D.map(function (o) { return baris(o.driver, rpS(sisaAsli(o)), num(o.rit) + ' rit · kotor ' + rp(o.gajiKotor) + (o.terbawa > 0 ? ' · terbawa ' + rp(o.terbawa) : ''), habis(o) ? 'color:var(--tMerah)' : ''); }).join('') + '</div>';
    }
    return h + '</button>';
  }
  function stafHtml() {
    var L = H.staf || [];
    if (!L.length) return '<div class="kartu gjiKosong">Belum ada cicilan HP karyawan di ' + esc(bulan(H.periode)) + '.</div>';
    var tot = L.reduce(function (s, c) { return s + (Number(c.potong) || 0); }, 0);
    return '<div class="gjiJumlah">' + L.length + ' karyawan · potong bulan ini ' + esc(rp(tot)) + '</div>' + L.map(function (c) {
      var tunggu = /MENUNGGU/.test(c.status);
      return '<div class="gjiKartu"><div class="at"><span class="nm"><b>' + esc(c.nama) + '<span class="gjiChip ' + (tunggu ? 'kuning' : 'abu') + '">' + esc(c.status) + '</span></b><small>' + esc(c.nrp || '') + (c.jabatan ? ' · ' + esc(c.jabatan) : '') + '</small></span>'
        + '<span class="ss"><small>Potong</small><b style="color:var(--teks)">' + esc(rp(c.potong)) + '</b></span></div>'
        + '<div class="gjiMini"><div><small>HP</small><b>' + esc(c.barang) + '</b></div><div><small>Cicilan ke</small><b>' + (c.ke ? c.ke + ' / ' + c.n : '–') + '</b></div><div><small>Sisa utang</small><b>' + esc(rp(c.sisa)) + '</b></div></div>'
        + (c.ajuan ? '<button type="button" class="tKecil" data-g="surat:' + esc(c.ajuan) + '" style="margin-top:8px;min-height:38px">' + IK('dokumen') + ' Surat pernyataan</button>' : '') + '</div>';
    }).join('');
  }

  /* ---------- PDF (base64 dari server) ---------- */
  function bukaPdf(nama, b64) {
    if (window.WHL_BERKAS) { window.WHL_BERKAS.buka(nama, b64, 'application/pdf').catch(function (e) { roti(e.message); }); return; } /* v3.20: di dalam app (iOS tidak lagi ke aplikasi luar) */
    var a = window.AndroidDownloader;
    if (a && typeof a.simpanFile === 'function') { a.simpanFile(nama, b64, 'application/pdf'); return; }
    try {
      var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([u8], { type: 'application/pdf' })), w = window.open(url, '_blank');
      if (!w) { var l = document.createElement('a'); l.href = url; l.download = nama; document.body.appendChild(l); l.click(); l.remove(); }
      setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
    } catch (e) { roti('PDF tidak bisa dibuka: ' + e.message); }
  }
  function ambilPdf(janji) {
    roti('Menyiapkan PDF…');
    janji.then(function (h) { if (!h || !h.ok) { roti((h && h.pesan) || 'PDF belum bisa dibuat.'); return; } bukaPdf(h.nama || 'dokumen.pdf', h.b64); }, function (e) { roti(String((e && e.message) || 'Gagal mengambil PDF.')); });
  }

  /* gaji-app-ikut-rombak-3des: ARSIP gaji beku (tab ARSIP GAJI Input DO, ditulis saat tutup buku) — admin / pengawas, baca saja */
  var ARS = { daftar: null, buka: '', isi: {}, memuat: false, galat: '' };
  function arsipPunya() { var X = API.Pusat; return !!(X.punya && X.punya('pusatGajiArsip')); }
  function arsipPanggil(per) { ARS.memuat = true; ARS.galat = ''; lapis(); return API.Pusat.panggil('pusatGajiArsip', [sesi().tokenPusat, per || ''], 60000).then(function (h) { ARS.memuat = false; if (h && h.ok) { ARS.daftar = h.daftar || []; if (h.arsip) ARS.isi[h.arsip.periode] = h.arsip; } else ARS.galat = (h && h.pesan) || 'Arsip belum bisa dibuka.'; lapis(); }, function (e) { ARS.memuat = false; ARS.galat = (e && e.message) || String(e); lapis(); }); }
  function arsipHtml() {
    if (!arsipPunya()) return '';
    var h = '<div class="kartu" style="padding:12px 14px;margin-top:12px"><div class="gjiSub" style="margin-top:0">Arsip gaji (beku, sudah tutup buku)</div>';
    if (ARS.galat) h += '<div class="kecil" style="color:var(--tMerah)">' + esc(ARS.galat) + '</div>';
    if (!ARS.daftar) return h + '<button type="button" class="tKecil" data-g="arsip" style="width:100%">' + (ARS.memuat ? 'Memuat…' : IK('dokumen') + ' Lihat arsip bulan yang sudah dibayar') + '</button></div>';
    if (!ARS.daftar.length) return h + '<div class="kecil">Belum ada bulan yang tutup buku. Arsip dibuat otomatis saat gaji ditandai dibayar di Input DO.</div></div>';
    h += ARS.daftar.map(function (a) {
      var on = ARS.buka === a.periode, x = ARS.isi[a.periode], q = String(cari || '').trim().toUpperCase();
      var r = '<button type="button" class="gjiKartu" data-g="arsipBuka:' + esc(a.periode) + '" aria-expanded="' + on + '"><div class="at"><span class="nm"><b>' + esc(bulan(a.periode)) + ' <span class="gjiChip" style="background:#dcfce7;color:#166534">✅ beku</span></b><small>' + num(a.driver) + ' driver · ' + num(a.rit) + ' rit · ditutup ' + esc(String(a.waktu || '').slice(0, 16)) + '</small></span><span class="ss"><small>Ditransfer</small><b>' + esc(rp(a.bersih)) + '</b></span></div></button>';
      if (on) r += !x ? '<div class="kecil" style="padding:8px">' + (ARS.memuat ? 'Memuat…' : '') + '</div>' : '<div class="gjiRinci">' + (x.driver || []).filter(function (o) { return !q || String(o.driver).toUpperCase().indexOf(q) > -1 || String(o.lambung || '').toUpperCase().indexOf(q) > -1; }).map(function (o) { return baris(o.driver, rp(o.bersih), num(o.rit) + ' rit · kotor ' + rp(o.gajiKotor) + ' · dipotong ' + rp(o.dipotong) + (o.terbawa ? ' · terbawa ' + rp(o.terbawa) : '') + (o.rekAda ? '' : ' · belum ada rekening')); }).join('') + '</div>';
      return r;
    }).join('');
    return h + '</div>';
  }
  /* ---------- gaya-a-gaji-17des: layar gaya A (pustaka WHL_3D). Angka, hak, dan panggilan server sama dengan layar lama. ---------- */
  function W3() { return window.WHL_3D && window.WHL_3D.kepala ? window.WHL_3D : null; }
  function majuG(x, dari) { var W = W3(); if (!W || !lapisEl) return; W.ganti(lapisEl, function () { tumpukG.push(x); gambarA(true); }, { arah: 'maju', dari: dari }); if (x.k === 'a') { ARS.buka = x.id; if (!ARS.isi[x.id] && !ARS.memuat) arsipPanggil(x.id); } }
  function mundurG() { var W = W3(); if (!W || !lapisEl) return; W.ganti(lapisEl, function () { tumpukG.pop(); gambarA(true); }, { arah: 'mundur' }); }
  function gambarA(baru) {
    var W = W3(), g0 = lapisEl.querySelector('.w3-gulir'), y = g0 ? g0.scrollTop : 0, top = tumpukG[tumpukG.length - 1];
    lapisEl.classList.add('w3-layar'); lapisEl.innerHTML = top ? rinciA(top) : utamaA();
    var g1 = lapisEl.querySelector('.w3-gulir'); if (g1 && !baru) g1.scrollTop = y; W.paralaks(lapisEl);
  }
  function nomA(n, hb) { return '<span class="gjiNom' + (n < 0 ? ' minus' : n > 0 && !hb ? ' plus' : '') + '">' + esc(rpS(n)) + '</span>'; }
  function selA(l, isi, kelas) { return '<div class="' + (kelas || '') + '"><small>' + esc(l) + '</small><b>' + isi + '</b></div>'; }
  function kepalaA(o) { var W = W3(); return W.kepala(Object.assign({ kembali: 'data-g="kembali"', kananHtml: '<button type="button" class="w3-pilK gjiSegar' + (memuat ? ' putar' : '') + '" data-g="segar" aria-label="Hitung ulang">' + W.ikon('segar') + '</button>' }, o)); }
  function rangkaA(kp, isi) { return '<div class="w3-gulir">' + kepalaA(kp) + '<main class="w3-isi' + (kp.angkaHtml ? ' w3-naik' : '') + (memuat && H ? ' gjiRedup' : '') + '">' + isi + '</main></div>'; }
  function utamaA() {
    var W = W3(), per = (H && H.periodes) || [], h = '', kp = { judul: gajiOk() ? 'Gaji driver' : 'Cicilan karyawan', kecil: gajiOk() ? 'Perkiraan' : 'Rekap HRD', gambar: gajiOk() ? 'gaji' : 'hp', ikon: 'dompet' };
    if (per.length) h += W.chip(per.slice(0, 6).map(function (p) { return { t: bulanPendek(p), attr: 'data-g="per:' + esc(p) + '"', on: p === (H && H.periode) }; }));
    if (galat && !H) return rangkaA(kp, h + W.gagal({ judul: 'Gaji driver belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-g="ulang"' } }));
    if (!H) return rangkaA(kp, h + '<p class="w3-ket">' + (gajiOk() ? 'Menghitung gaji driver…' : 'Memuat cicilan karyawan…') + ' Pertama kali bisa 20–40 detik (server membaca DO, kasbon, cicilan).</p>' + W.memuat(4));
    if (galat) h += W.pesan('salah', 'Angka dari muatan sebelumnya', esc(galat));
    h += H.tutupBuku ? W.pesan('baik', 'Gaji ' + bulan(H.periode) + ' sudah tutup buku', 'Angka FINAL.') : W.pesan('awas', 'Angka PERKIRAAN', 'Dihitung dari DO yang sudah masuk, berubah tiap hari sampai tutup buku.');
    if (H.statusBayar) { var SBp = H.statusBayar, nB = (H.driver || []).reduce(function (s, o) { return s + (Number(o.ritDibayar) || 0); }, 0), nR = (H.driver || []).reduce(function (s, o) { return s + (Number(o.rit) || 0); }, 0), lunas = nR && nB >= nR;
      h += W.pesan(lunas ? 'baik' : 'awas', lunas ? 'Gaji ' + bulan(H.periode) + ' sudah dibayar' : num(nB) + ' dari ' + num(nR) + ' rit sudah dibayar', esc(SBp.gpe ? 'Rekap GPE diunggah (' + num(SBp.gpe.n) + ' rit).' : 'Dicocokkan dengan GPE di akhir bulan.')); }
    if (!H.terbawaSiap && H.terbawaMulai && H.periode > H.terbawaMulai) h += W.pesan('awas', 'Bulan lalu belum tutup buku', 'Sisa kasbon terbawa belum ikut dihitung.');
    if (!gajiOk()) {
      var LS = H.staf || []; kp.label = 'Potong cicilan HP · ' + bulan(H.periode); kp.angkaHtml = '<b>' + W.rupiah(LS.reduce(function (s, c) { return s + (Number(c.potong) || 0); }, 0)) + '</b>'; kp.ketHtml = esc(LS.length + ' karyawan');
      return rangkaA(kp, h + '<button type="button" class="w3-kedua gjiLebar" data-g="rekapStaf">' + W.ikon('unduh') + ' Rekap PDF untuk HRD · ' + esc(bulan(H.periode)) + '</button><div id="gjiDaftar">' + stafA() + '</div><p class="w3-ket gjiKakiA">Rekap potongan cicilan HP karyawan untuk HRD. Gaji karyawan tidak dihitung sistem.</p>');
    }
    var T = H.total || {}, DL = H.driver || [];
    var sisaTot = DL.length ? DL.reduce(function (s, o) { return s + sisaTampil(o); }, 0) : Math.max(0, T.bersih), nHabis = DL.length ? DL.filter(habis).length : T.minus, MN = minusL(DL);
    kp.label = (H.tutupBuku ? 'Sisa gaji' : 'Perkiraan sisa gaji') + ' · ' + bulan(H.periode); kp.angkaHtml = '<b>' + W.rupiah(sisaTot) + '</b>';
    kp.ketHtml = esc(num(T.driver) + ' driver · ' + num(T.rit) + ' rit' + (T.tunggu ? ' · ' + num(T.tunggu) + ' trip gantung, belum dihitung' + (T.tungguUj != null ? ' · UJ ' + rp(T.tungguUj) + ' · ' + num(T.tungguSolar) + ' L' : '') : '') + (H.tutupBuku ? ' · Final, sudah tutup buku' : H.statusBayar && H.statusBayar.gpe ? ' · File GPE sudah masuk, sedang dicocokkan' : ''));
    h += '<div class="w3-kotak gjiA4">' + selA('Gaji kotor', W.rupiah(T.gajiKotor)) + selA('Dipotong', W.rupiah(T.dipotong)) + selA('Cicilan HP', W.rupiah(T.potCicilan)) + selA('Kasbon', W.rupiah((Number(T.potKasbon) || 0) - (Number(T.potUj) || 0)))
      + (T.terbawa ? selA('Kasbon terbawa', W.rupiah(T.terbawa), 'kuning') : '')
      + (MN.n ? '<div class="merah"><small>Gaji minus, ' + num(MN.n) + ' driver</small><b>' + esc(rpS(MN.rp)) + '</b><small>dibawa ke bulan depan, tidak mengurangi sisa gaji di atas</small></div>' : nHabis ? selA('Sisa gaji Rp 0', esc(num(nHabis) + ' driver'), 'merah') : '') + '</div>';
    var tabs = [['driver', 'Per driver'], ['unit', 'Per unit']]; if (stafOk()) tabs.push(['staf', 'Cicilan karyawan']);
    var ai = Math.max(0, tabs.map(function (t) { return t[0]; }).indexOf(tab));
    h += W.tab(tabs.map(function (t) { return { t: t[1], attr: 'data-g="tab:' + t[0] + '"' }; }), ai) + '<div class="w3-kubus"><div>'
      + (tab !== 'staf' ? '<div class="gjiCariA">' + W.ikon('cari') + '<input id="gjiCari" class="w3-isian" type="search" autocomplete="off" placeholder="Cari nama driver / lambung" value="' + esc(cari) + '"></div>' : '<button type="button" class="w3-kedua gjiLebar" data-g="rekapStaf">' + W.ikon('unduh') + ' Rekap PDF untuk HRD</button>')
      + '<div id="gjiDaftar">' + daftarA() + '</div></div></div>';
    if (tab !== 'staf') h += catatanStafA() + arsipA();
    h += '<p class="w3-ket gjiKakiA">Angka perkiraan dari server (rumus sama dengan Gaji di Input DO). Sisa gaji minus = yang dibayar Rp 0 dan kekurangannya dibawa ke bulan depan. Jumlah di atas hanya yang dibayar. Dihitung ' + esc(String(H.diambil || '-')) + ' WIB' + (H.dariCache ? ' (simpanan ≤10 menit, tekan tombol putar untuk hitung ulang)' : '') + '.</p>';
    return rangkaA(kp, h);
  }
  function kartuDriverA(o) {
    var W = W3(), s = sisaAsli(o), hb = habis(o), lc = hb ? [s < 0 ? 'Gaji minus' : (Number(o.gajiKotor) || 0) > 0 ? 'Habis dipotong' : 'Belum ada gaji', 'merah'] : o.ritDibayar != null && o.rit ? (o.ritDibayar >= o.rit ? ['Dibayar', 'hijau'] : ['Belum dibayar', 'abu']) : null;
    return W.kartu({ attr: 'data-g="gd:' + esc(o.driver) + '"', nama: o.driver, ket: (o.lambung || 'tanpa lambung') + ' · ' + num(o.rit) + ' rit · ' + num(o.ton, 2) + ' t' + (o.tunggu ? ' · ' + num(o.tunggu) + ' gantung' : ''), lencana: lc, angkaHtml: nomA(s, hb),
      isiHtml: o.terbawa > 0 ? '<span class="gjiKetA kuning">↪ ' + esc(((o.gajiKotor || 0) < 0 ? 'Gaji minus, terbawa' : 'Sisa kasbon terbawa') + ' ke bulan depan ' + rp(o.terbawa)) + '</span>' : '' });
  }
  function unitA(u) { var UD = ((H && H.driver) || []).filter(function (o) { return (u.driver || []).indexOf(o.driver) >= 0; }); return { D: UD, M: minusL(UD) }; }
  function nomUnitA(u, UM) { return UM.n && !(u.bersih > 0) ? nomA(UM.rp) : nomA(Math.max(0, u.bersih)); }
  function kartuUnitA(u) {
    var W = W3(), UM = unitA(u).M;
    return W.kartu({ attr: 'data-g="gu:' + esc(u.lambung) + '"', nama: u.lambung, ket: (u.driver || []).length + ' driver · ' + num(u.rit) + ' rit · ' + num(u.ton, 2) + ' t', tanpaFoto: true, lencana: u.minus ? [u.minus + ' minus', 'merah'] : null, angkaHtml: nomUnitA(u, UM),
      isiHtml: (UM.n && u.bersih > 0 ? '<span class="gjiKetA merah">' + esc(UM.n + ' driver ' + rpS(UM.rp)) + '</span>' : '') + (u.terbawa > 0 ? '<span class="gjiKetA kuning">↪ ' + esc('Sisa kasbon terbawa ' + rp(u.terbawa)) + '</span>' : '') });
  }
  function daftarA() {
    if (!H) return ''; var W = W3();
    if (tab === 'staf') return stafA();
    if (tab === 'unit') {
      var U = (H.unit || []).map(function (u) { return Object.assign({ driverList: u.driver }, u); }).filter(cocok);
      if (!U.length) return W.kosong({ gambar: 'truk', judul: cari ? 'Tidak ada unit yang cocok' : 'Belum ada data unit', ket: cari ? 'Coba kata lain.' : 'Belum ada data unit di periode ini.' });
      return '<p class="w3-ket gjiJml">' + U.length + ' unit</p>' + U.map(kartuUnitA).join('');
    }
    var D = (H.driver || []).slice().sort(function (a, b) { return String(a.driver).localeCompare(String(b.driver)); }).filter(cocok);
    if (!D.length) return W.kosong({ gambar: 'gaji', judul: cari ? 'Tidak ada driver yang cocok' : 'Belum ada ritase', ket: cari ? 'Coba kata lain.' : 'Belum ada ritase di periode ini.' });
    return '<p class="w3-ket gjiJml">' + D.length + ' driver' + (cari ? ' cocok' : '') + '</p>' + D.map(kartuDriverA).join('');
  }
  function stafA() {
    var W = W3(), L = H.staf || [];
    if (!L.length) return W.kosong({ gambar: 'hp', judul: 'Belum ada cicilan HP karyawan', ket: 'Belum ada cicilan HP karyawan di ' + bulan(H.periode) + '.' });
    var tot = L.reduce(function (s, c) { return s + (Number(c.potong) || 0); }, 0);
    return '<p class="w3-ket gjiJml">' + L.length + ' karyawan · potong bulan ini ' + esc(rp(tot)) + '</p>' + L.map(function (c) {
      var tunggu = /MENUNGGU/.test(c.status), ket = [c.ajuan ? c.status : '', c.nrp || '', c.jabatan || '', c.barang, c.ke ? 'cicilan ' + c.ke + ' / ' + c.n : '', 'sisa utang ' + rp(c.sisa)].filter(Boolean).join(' · ');
      return W.kartu({ nama: c.nama, ket: ket, lencana: c.ajuan ? null : [c.status, tunggu ? '' : 'abu'], angkaHtml: W.rupiah(c.potong), tombol: c.ajuan ? { t: 'Surat', attr: 'data-g="surat:' + esc(c.ajuan) + '"' } : null });
    }).join('');
  }
  function catatanStafA() {
    var C = H && Array.isArray(H.catatanStaf) ? H.catatanStaf : []; if (!C.length || !bolehLihatCatatan()) return '';
    return W3().pesan('salah', 'Catatan atas nama staf (' + C.length + ')', 'Tidak dihitung sebagai gaji driver. Cek apakah DO / voucher ini salah nama.' + C.map(function (c) {
      var V = (Array.isArray(c.voucher) ? c.voucher : []).map(teksVoucher).filter(Boolean), Tr = Array.isArray(c.trip) ? c.trip.length : 0;
      return '<br><b>' + esc(c.nama || '-') + '</b> · ' + num(c.rit || Tr || 0) + ' rit' + (c.gajiKotor ? ' · kotor ' + esc(rp(c.gajiKotor)) : '') + (c.potongan ? ' · potongan ' + esc(rp(c.potongan)) : '') + (V.length ? ' · Voucher: ' + V.map(esc).join(', ') : '');
    }).join(''));
  }
  function arsipA() {
    if (!arsipPunya()) return ''; var W = W3(), h = '<section class="w3-kotak gjiBagA"><h3 class="w3-label">Arsip gaji (beku, sudah tutup buku)</h3>';
    if (ARS.galat) h += W.pesan('salah', 'Arsip belum bisa dibuka', esc(ARS.galat));
    if (!ARS.daftar) return h + '<button type="button" class="w3-kedua gjiLebar" data-g="arsip">' + (ARS.memuat ? 'Memuat…' : W.ikon('jam') + ' Lihat arsip bulan yang sudah dibayar') + '</button></section>';
    if (!ARS.daftar.length) return h + '<p class="w3-ket">Belum ada bulan yang tutup buku. Arsip dibuat otomatis saat gaji ditandai dibayar di Input DO.</p></section>';
    return h + ARS.daftar.map(function (a) { return W.baris({ attr: 'data-g="ga:' + esc(a.periode) + '"', nama: bulan(a.periode), ket: num(a.driver) + ' driver · ' + num(a.rit) + ' rit · ditutup ' + String(a.waktu || '').slice(0, 16), tanpaFoto: true, kananHtml: '<b class="gjiNom">' + W.rupiah(a.bersih) + '</b>' }); }).join('') + '</section>';
  }
  function rinciA(x) {
    var W = W3(), kp = { judul: '', kecil: '' }, h = '';
    if (!H) return rangkaA({ judul: 'Rincian' }, W.memuat(3));
    if (x.k === 'd') {
      var o = (H.driver || []).filter(function (d) { return d.driver === x.id; })[0];
      if (!o) return rangkaA({ judul: x.id, kecil: 'Rincian gaji' }, W.kosong({ gambar: 'gaji', judul: 'Driver tidak ada di periode ini', ket: 'Pilih periode lain atau kembali ke daftar.' }));
      var s = sisaAsli(o), potKas = (Number(o.potKasbon) || 0) + (Number(o.kasbonMasuk) || 0) - (Number(o.potUj) || 0);
      kp = { judul: o.driver, kecil: (o.lambung || 'tanpa lambung') + ' · ' + bulan(H.periode), gambar: 'gaji', ikon: 'dompet', label: H.tutupBuku ? 'Sisa gaji' : 'Sisa gaji (perkiraan)', angkaHtml: '<b>' + esc(rpS(s)) + '</b>', ketHtml: esc(num(o.rit) + ' rit · ' + num(o.ton, 2) + ' t' + (o.tunggu ? ' · ' + num(o.tunggu) + ' trip gantung' : '')) };
      h += '<div class="w3-kotak gjiA4">' + selA('Gaji kotor', W.rupiah(o.gajiKotor)) + selA('Cicilan HP', W.rupiah(o.potCicilan)) + selA('Kasbon', W.rupiah(potKas)) + '</div>';
      if (s < 0) h += W.pesan('awas', 'Yang dibayar ' + rp(sisaTampil(o)), 'Kekurangannya dibawa ke bulan depan.');
      return rangkaA(kp, h + '<section class="w3-kotak gjiRinciA">' + rinciIsi(o) + '</section>');
    }
    if (x.k === 'u') {
      var u = (H.unit || []).filter(function (v) { return v.lambung === x.id; })[0];
      if (!u) return rangkaA({ judul: x.id, kecil: 'Rincian unit' }, W.kosong({ gambar: 'truk', judul: 'Unit tidak ada di periode ini', ket: 'Pilih periode lain atau kembali ke daftar.' }));
      var UA = unitA(u);
      kp = { judul: u.lambung, kecil: 'Per unit · ' + bulan(H.periode), gambar: 'truk', ikon: 'truk', label: 'Sisa gaji unit', angkaHtml: '<b>' + esc(UA.M.n && !(u.bersih > 0) ? rpS(UA.M.rp) : rp(Math.max(0, u.bersih))) + '</b>', ketHtml: esc((u.driver || []).length + ' driver · ' + num(u.rit) + ' rit · ' + num(u.ton, 2) + ' t') };
      h += '<div class="w3-kotak gjiA4">' + selA('Gaji kotor', W.rupiah(u.gajiKotor)) + selA('Cicilan HP', W.rupiah(u.potCicilan)) + selA('Kasbon', W.rupiah(u.potKasbon)) + (UA.M.n && u.bersih > 0 ? '<div class="merah"><small>Gaji minus</small><b>' + esc(UA.M.n + ' driver ' + rpS(UA.M.rp)) + '</b></div>' : '') + '</div>';
      if (u.terbawa > 0) h += W.pesan('awas', 'Sisa kasbon terbawa ' + rp(u.terbawa), '');
      h += '<section class="w3-kotak gjiBagA"><h3 class="w3-label">Driver di unit ini</h3>' + UA.D.map(function (o) { return W.baris({ attr: 'data-g="gd:' + esc(o.driver) + '"', nama: o.driver, ket: num(o.rit) + ' rit · kotor ' + rp(o.gajiKotor) + (o.terbawa > 0 ? ' · terbawa ' + rp(o.terbawa) : ''), kananHtml: nomA(sisaAsli(o), habis(o)) }); }).join('') + '</section>';
      return rangkaA(kp, h);
    }
    var a = (ARS.daftar || []).filter(function (v) { return v.periode === x.id; })[0] || { periode: x.id }, z = ARS.isi[x.id], q = String(cari || '').trim().toUpperCase();
    kp = { judul: bulan(x.id), kecil: 'Arsip gaji beku', gambar: 'dokumen', ikon: 'dokumen', label: 'Ditransfer', angkaHtml: a.bersih != null ? '<b>' + W.rupiah(a.bersih) + '</b>' : '', ketHtml: a.driver != null ? esc(num(a.driver) + ' driver · ' + num(a.rit) + ' rit · ditutup ' + String(a.waktu || '').slice(0, 16)) : '' };
    if (ARS.galat) h += W.pesan('salah', 'Arsip belum bisa dibuka', esc(ARS.galat));
    if (!z) return rangkaA(kp, h + (ARS.memuat ? W.memuat(3) : W.kosong({ gambar: 'dokumen', judul: 'Arsip belum termuat', ket: '', tombol: { t: 'Coba lagi', attr: 'data-g="arsipUlang"' } })));
    var DZ = (z.driver || []).filter(function (o) { return !q || String(o.driver).toUpperCase().indexOf(q) > -1 || String(o.lambung || '').toUpperCase().indexOf(q) > -1; });
    if (q) h += '<p class="w3-ket gjiJml">Saringan "' + esc(cari) + '": ' + DZ.length + ' driver</p>';
    return rangkaA(kp, h + '<section class="w3-kotak gjiBagA">' + DZ.map(function (o) { return W.baris({ nama: o.driver, ket: num(o.rit) + ' rit · kotor ' + rp(o.gajiKotor) + ' · dipotong ' + rp(o.dipotong) + (o.terbawa ? ' · terbawa ' + rp(o.terbawa) : '') + (o.rekAda ? '' : ' · belum ada rekening'), kananHtml: '<b class="gjiNom">' + W.rupiah(o.bersih) + '</b>' }); }).join('') + '</section>');
  }
  function klik(ev) {
    var b = ev.target.closest('[data-g]'); if (!b || !lapisEl || !lapisEl.contains(b)) return;
    var n = b.getAttribute('data-g');
    if (n === 'kembali') { if (W3() && tumpukG.length) { mundurG(); return; } tutup(); return; }
    if (/^g[dua]:/.test(n)) { majuG({ k: n.charAt(1), id: n.slice(3) }, b.closest('.w3-kartu,.w3-baris') || b); return; } /* gaya-a-gaji-17des */
    if (n === 'segar') { if (!memuat) muat(true); return; }
    if (n === 'ulang') { muat(false); return; }
    if (n.indexOf('per:') === 0) { periode = n.slice(4); terbuka = {}; muat(false); if (R.getar) R.getar(); return; }
    if (n.indexOf('tab:') === 0) { var tL = tab; tab = n.slice(4); terbuka = {}; if (W3() && tL !== tab) { var urut = ['driver', 'unit', 'staf']; W3().pindahTab(lapisEl, function () { gambarA(false); }, urut.indexOf(tab) > urut.indexOf(tL) ? 1 : -1); } else lapis(); if (R.getar) R.getar(); return; }
    if (n.indexOf('buka:') === 0) { var k = n.slice(5); terbuka[k] = !terbuka[k]; lapis(); return; }
    if (n === 'rekapStaf') { ambilPdf(API.Pusat.cicilanStafPdf(sesi(), H ? H.periode : '')); return; }
    if (n.indexOf('surat:') === 0) { ambilPdf(API.Pusat.kasbonPdf(sesi(), n.slice(6))); return; }
    if (n === 'arsip') { if (!ARS.memuat) arsipPanggil(''); return; }
    if (n === 'arsipUlang') { var tA = tumpukG[tumpukG.length - 1]; if (tA && !ARS.memuat) arsipPanggil(tA.id); return; } /* gaya-a-gaji-17des */ /* gaji-app-ikut-rombak-3des */
    if (n.indexOf('arsipBuka:') === 0) { var pA = n.slice(10); ARS.buka = ARS.buka === pA ? '' : pA; if (ARS.buka && !ARS.isi[pA]) arsipPanggil(pA); else lapis(); return; }
  }
  function kembali() { if (!lapisEl) return false; if (W3() && tumpukG.length) { mundurG(); return true; } tutup(); return true; }
  function lupakan() { SIMPAN = {}; H = null; galat = ''; periode = ''; cari = ''; tab = 'driver'; AKSES = null; tumpukG = []; if (lapisEl) tutup(); }
  window.WHL_GAJI = { boleh: boleh, buka: buka, kembali: kembali, lupakan: lupakan, bukaPdf: bukaPdf, judul: judul, pramuat: pramuat, /* percepat-app-16nov A5 */ akses: function (S) { return aksesBaru() ? akses(S) : null; }, muatAkses: muatAkses };
})();
