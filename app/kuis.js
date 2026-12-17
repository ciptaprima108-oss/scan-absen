/* WHL App — KUIS SAFETY DRIVER (tahap 5 rancangan Upgrade\app-beranda-poin-16nov §5; tim A Andro, 17 Nov 2026).
 * Server Armand (PusatKuis.gs): pusatKuisStatus(token) · pusatKuisBuka(token, sesiId) · pusatKuisJawab(token, sesiId, pilihan 0..3 urutan TAMPIL).
 * Aturan Reza: KHUSUS DRIVER, sesi 09.00 & 16.00 WIB (buka 60 mnt), 1 soal, 30 detik sejak soal dibuka (dihitung SERVER), 1x jawab,
 * 10 benar tercepat per sesi +5 poin (v3.36 kalibrasi Reza 17 Nov; angka dari server r.poin / h.poin kalau ada). Kunci & penjelasan TIDAK dikirim server sebelum sesi ditutup (anti contek) -> ditampilkan di "Sesi tadi".
 * Kartu kuis di Beranda driver (dibuka / sudah dijawab / "sesi berikut 16.00 · x lagi"); staf tidak melihat apa pun.
 * gaya-a-kuis-15des (Vanesa 15 Des; gaya A "Brankas biru"): layar kuis memakai pustaka whl3d.js; potongan bersama di WHL_KUIS.bagian (dipakai kuis-staf.js). Waktu, sekali jawab, antrean, dan panggilan server TIDAK berubah.
 * Fitur tampil hanya kalau pusatPing memuat pusatKuisStatus (dan pusatKegiatanBeranda tidak bilang fitur.kuis = false).
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, R = window.WHL_RASA;
  var CTX = null, ST = null, ST_JALAN = false, lapisEl = null, SOAL = null, JAWAB = null, tik = null, tunda = null, sedangKirim = false;
  function KG() { return window.WHL_KEGIATAN; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function punya(fn) { return API.Pusat.asli() && API.Pusat.punya(fn); }
  function driver(S) { S = S || sesi(); return !!(S && S.user && S.user.peran === 'driver'); }
  function aktif(S) {
    if (!punya('pusatKuisStatus')) return false;
    if (!driver(S) && !(window.WHL_KUIS_STAF && window.WHL_KUIS_STAF.boleh(S || sesi()))) return false; /* kuis-karyawan-24nov: karyawan ikut (kuis-staf.js) */
    var d = KG() && KG().data(); if (d && d.fitur && d.fitur.kuis === false) return false;
    return true;
  }
  function panggil(fn, args, ms) { var S = sesi(); if (!S || !S.tokenPusat) return Promise.reject(new Error('Belum masuk.')); return API.Pusat.panggil(fn, [S.tokenPusat].concat(args || []), ms || 25000); }
  /* kuis-kirim-aman-30nov: jawaban disimpan di HP dulu + kirim ulang otomatis (kirim-aman.js); server idempoten ("sudah menjawab") */
  if (window.WHL_KIRIM) WHL_KIRIM.daftar('kuis', { akun: function () { var S = sesi(); return S && S.user ? String(S.user.id || '') : ''; },
    kirim: function (it) { var tk = it.coba > 1 ? '~t' + Math.max(0, Date.now() - it.t) : ''; /* kirim ulang membawa jeda ketuk->kirim (server membatasi); server lama tidak kenal -> ulang tanpa */
      return panggil('pusatKuisJawab', [it.data.sesiId + tk, it.data.pilihan], 30000).then(function (h) { return tk && h && h.ok === false && /tidak dikenal/i.test(String(h.pesan || '')) ? panggil('pusatKuisJawab', [it.data.sesiId, it.data.pilihan], 30000) : h; }); },
    selesai: function (it, h) { ST = null; if (KG()) KG().muat(null, true); if (lapisEl && SOAL && String(SOAL.id) === it.kunci && JAWAB && JAWAB.galat) { buka(); return; } if (!lapisEl && CTX && CTX.roti && h && h.ok !== false) CTX.roti('Jawaban kuis yang tertunda sudah terkirim ✓'); } });
  function kini() { return KG() ? KG().kini() : Date.now(); }
  function msWib(iso) { return KG() ? KG().msWib(iso) : 0; }
  function jamT(s) { return String(s || '').replace(':', '.'); }
  var BLN = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
  function tglPendek(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + BLN[+m[2] - 1] : ''; }
  function lagi(ms) { var m = Math.max(0, Math.round(ms / 60000)); if (m < 1) return 'sebentar lagi'; if (m < 60) return m + ' menit lagi'; var j = Math.floor(m / 60), s = m % 60; return j + ' jam' + (s ? ' ' + s + ' mnt' : '') + ' lagi'; }

  /* ---------- status ringkas (kartu Beranda) ---------- */
  /** bentuk ringkas: {terbuka, sesi:{id,jam,tutup}, sudahJawab, sudahBuka, berikut:{id,jam,mulai}} — dari pusatKegiatanBeranda.kuis, cadangan pusatKuisStatus */
  function ringkas() {
    var d = KG() && KG().data();
    if (ST && ST.d && Date.now() - ST.t < 120000) return ST.r;
    if (d && d.kuis) return d.kuis;
    if (!ST || Date.now() - ST.t > 120000) muatStatus();
    return ST && ST.r;
  }
  function dariStatus(h) {
    var s = h.sekarang;
    return { staf: !!h.staf, jumlahSoal: h.jumlahSoal, poinPerBenar: h.poinPerBenar, poin: h.poin /* kuis-karyawan-24nov */, terbuka: !!(s && s.terbuka), sesi: s ? { id: s.id, jam: s.jam, tutup: s.tutup } : null, sudahJawab: !!(s && s.saya && s.saya.sudahJawab), sudahBuka: !!(s && s.saya && s.saya.sudahBuka), berikut: h.berikut || null, jadwal: h.jadwal };
  }
  function muatStatus() {
    if (ST_JALAN) return ST_JALAN; /* panggilan yang sedang jalan dipakai bersama (dulu: langsung null -> layar "Belum bisa dimuat") */
    if (!aktif()) return Promise.resolve(ST && ST.d);
    return (ST_JALAN = panggil('pusatKuisStatus', []).then(function (h) {
      ST_JALAN = false;
      if (h && h.login === false) { if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return null; }
      if (h && h.ok !== false && h.tampil !== false && h.aktif !== false) ST = { d: h, r: dariStatus(h), t: Date.now() }; else ST = { d: null, r: null, t: Date.now(), mati: h && h.aktif === false };
      jadwalUlang(); perbarui(); return ST.d;
    }, function () { ST_JALAN = false; if (!ST) ST = { d: null, r: null, t: Date.now() }; return null; }));
  }
  function perbarui() { try { if (CTX && CTX.perbarui) CTX.perbarui(); } catch (e) { /* */ } }
  /** gambar ulang Beranda tepat saat sesi dibuka / ditutup (paling lama 1 jam ditunda) */
  function jadwalUlang() {
    clearTimeout(tunda); var r = ringkas(); if (!r) return;
    var tuju = r.terbuka && r.sesi ? msWib(r.sesi.tutup) : r.berikut ? msWib(r.berikut.mulai) : 0; if (!tuju) return;
    var j = tuju - kini() + 1500; if (j <= 0 || j > 3600e3) return;
    tunda = setTimeout(function () { ST = null; if (KG()) KG().muat(null, true); muatStatus(); }, j);
  }
  function kartuHtml(ctx) {
    if (ctx) CTX = ctx; if (!aktif()) return '';
    var r = ringkas(); if (!r) return '';
    if (!tunda) jadwalUlang();
    var ik = '<span class="kgKuisIk">' + (KG() ? KG().ikon('kuis') : '') + '</span>';
    if (r.terbuka && r.sesi && !r.sudahJawab) {
      var sisa = msWib(r.sesi.tutup) - kini();
      return '<button type="button" class="kartu kgKuisK buka" data-kg="kuis">' + ik + '<span class="tx"><b>Kuis safety ' + esc(jamT(r.sesi.jam)) + ' DIBUKA</b><small>' + (r.staf ? esc(r.jumlahSoal || 5) + ' soal · +' + esc(r.poinPerBenar || 1) + ' tiap benar · sempurna tercepat +' : '1 soal · 30 detik · 10 benar tercepat +') /* kuis-karyawan-24nov */ + esc(r.poin || (r.sesi && r.sesi.poin) || 5) + ' poin' + (sisa > 0 ? ' · tutup ' + esc(lagi(sisa)) : '') + '</small></span><span class="kgChip">Jawab</span></button>';
    }
    if (r.terbuka && r.sesi && r.sudahJawab) return '<button type="button" class="kartu kgKuisK" data-kg="kuis">' + ik + '<span class="tx"><b>Kuis ' + esc(jamT(r.sesi.jam)) + ' sudah kamu jawab</b><small>Kunci & penjelasan muncul jam ' + esc(jamT(String(r.sesi.tutup || '').slice(11, 16))) + '. ' + (r.berikut ? 'Sesi berikut ' + esc(jamT(r.berikut.jam)) + '.' : '') + '</small></span><span class="kgChip abu">Hasil</span></button>';
    if (r.berikut) return '<button type="button" class="kartu kgKuisK" data-kg="kuis">' + ik + '<span class="tx"><b>Kuis sesi ' + esc(jamT(r.berikut.jam)) + ' dibuka ' + esc(lagi(msWib(r.berikut.mulai) - kini())) + '</b><small>' + (r.staf ? esc(r.jumlahSoal || 5) + ' soal · bonus sempurna +' : '10 benar tercepat dapat +') /* kuis-karyawan-24nov */ + esc(r.poin || (r.berikut && r.berikut.poin) || 5) + ' poin · jadwal ' + esc((r.jadwal || ['09:00', '16:00']).map(jamT).join(' & ')) + '</small></span><span class="kgChip abu">Lihat</span></button>';
    return '';
  }

  /* ---------- potongan layar (dipakai juga oleh kuis-staf.js) ---------- */
  function gaya() {
    if (document.getElementById('kqGaya')) return; var st = document.createElement('style'); st.id = 'kqGaya';
    st.textContent = '.kgKuisLapis h2{font-size:19px;font-weight:800;letter-spacing:-.3px;margin:24px 4px 12px;display:flex;align-items:baseline;gap:8px}.kgKuisLapis h2 small{font-size:13px;font-weight:700;letter-spacing:0;color:var(--w3-rd)}.kgKuisLapis h3{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:16px;font-weight:800;margin:0 0 10px}.kgKuisLapis h3 small{font-size:13px;font-weight:700;color:var(--w3-rd)}.kgKuisLapis .w3-ket{text-align:left;line-height:1.5;margin:4px 6px 12px!important}.kgKuisLapis .w3-ket b{color:var(--w3-tk)}'
      + '.kgKuisLapis .w3-total>b{font-size:50px}.kgKuisLapis .w3-total>b.teks{font-size:30px;letter-spacing:-.8px;line-height:1.1}.kgKuisLapis .w3-total>b i{font-style:normal;font-size:20px;font-weight:700;letter-spacing:0;margin-left:6px;color:var(--w3-sub)}.kgKuisLapis .w3-total p{margin-top:6px;line-height:1.45}'
      /* soal: pertanyaan di kepala biru, angka detik besar di kanan atas */
      + '.kqKp .w3-kepala{padding-bottom:46px}.kqJam{flex:none;width:74px;height:74px;margin:0 -2px -18px 0;border-radius:50%;display:grid;place-content:center;text-align:center;background:linear-gradient(170deg,#fff,#cfe0f7);color:#0b2a5c;box-shadow:0 0 0 5px rgba(255,255,255,.18),0 -4px 0 rgba(11,42,92,.2) inset,0 12px 20px -6px rgba(0,8,30,.7)}.kqJam b{display:block;font-size:34px;line-height:.95;letter-spacing:-1.2px;font-variant-numeric:tabular-nums}.kqJam small{font-size:12px;line-height:1.1;color:#33507c;font-weight:700}'
      + '.kqKp.genting .kqJam{background:linear-gradient(170deg,#ffe08a,#f0930f);color:#4a1d00;animation:kqDenyut 1s ease-in-out infinite}.kqKp.genting .kqJam small{color:#5a2600}@keyframes kqDenyut{50%{transform:scale(1.07)}}html.hemat .kqJam,html.diam .kqJam{animation:none!important}'
      + '.kgKuisLapis .kqSoal{position:relative;max-width:640px;margin:26px auto 0;font-size:21px;font-weight:800;line-height:1.35;letter-spacing:-.2px;overflow-wrap:anywhere}.kqWaktu{position:relative;max-width:640px;height:12px;margin:18px auto 0;border-radius:99px;overflow:hidden;background:rgba(0,10,35,.4);box-shadow:0 1px 3px rgba(0,0,0,.35) inset}.kqWaktu i{display:block;height:100%;border-radius:99px;background:linear-gradient(180deg,#fff,#b8d6ff);transition:width .2s linear}.kqKp.genting .kqWaktu i{background:linear-gradient(180deg,#ffe9a6,#f0930f)}'
      + '.kqNo{position:relative;display:flex;gap:7px;max-width:640px;margin:14px auto 0}.kqNo i{flex:1;height:7px;border-radius:99px;background:rgba(255,255,255,.22)}.kqNo i.on{background:#8df0b7}.kqNo i.kini{background:#fff}'
      /* pilihan jawaban */
      + '.kgKuisLapis .kqOp{position:relative;display:flex;align-items:center;gap:14px;width:100%;min-height:68px;padding:12px 16px 14px 12px;margin-bottom:13px;border-radius:22px;font-size:16px;font-weight:700;line-height:1.35;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 5px 0 -1px var(--w3-tp);transition:transform .12s}.kgKuisLapis button.kqOp:active{transform:translateY(4px)}.kqOp .h{flex:none;width:44px;height:44px;border-radius:15px;display:grid;place-items:center;font-size:19px;font-weight:800;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 -3px 0 rgba(0,0,0,.22) inset}.kqOp .w3-ik{stroke-width:3}'
      + '.kgKuisLapis .kqOp.baru{animation:kqMasuk .22s cubic-bezier(.2,.8,.2,1) both}@keyframes kqMasuk{from{transform:translateY(14px) scale(.97)}to{transform:none}}html.hemat .kqOp.baru,html.diam .kqOp.baru{animation:none!important}'
      + '.kgKuisLapis .kqOp.redup{opacity:.55}.kgKuisLapis .kqOp.dipilih{color:#fff;background:linear-gradient(160deg,var(--w3-u1),var(--w3-u3))}.kgKuisLapis .kqOp.benar{color:#fff;background:linear-gradient(160deg,#18935a,#05562e)}.kgKuisLapis .kqOp.salah{color:#fff;background:linear-gradient(160deg,#cf3a35,#8c1212)}.kqOp.dipilih .h,.kqOp.benar .h,.kqOp.salah .h{background:rgba(255,255,255,.24)}.kgKuisLapis .kqOp.statis{margin:10px 0 0;min-height:56px;font-size:15px;box-shadow:0 1.5px 0 rgba(255,255,255,.35) inset,0 -3px 0 rgba(0,0,0,.2) inset}.kqOp.statis .h{width:36px;height:36px;border-radius:12px}'
      /* hasil */
      + '.kqHs{position:relative;display:flex;align-items:center;gap:14px;margin-bottom:14px;padding:16px 16px 18px;border-radius:24px;color:#fff;background:linear-gradient(160deg,#18935a,#05562e);box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 -3px 0 rgba(0,0,0,.2) inset,0 14px 22px -12px rgba(8,28,70,.7)}.kqHs.salah{background:linear-gradient(160deg,#b9332f,#7d1010)}.kqHs.tunggu{background:linear-gradient(160deg,var(--w3-u1),var(--w3-u3))}.kqHs>.w3-gb{width:78px;flex:none;margin:-8px 0 -8px -4px;filter:drop-shadow(0 8px 7px rgba(0,10,35,.45))}html.hemat .kqHs>.w3-gb{filter:none}.kqHs b{display:block;font-size:19px;line-height:1.2}.kqHs small{display:block;font-size:14px;line-height:1.45;margin-top:4px}.kgKuisLapis .kqHs button{min-height:46px;margin-top:12px;padding:0 18px;border-radius:15px;font-size:14.5px;font-weight:800;color:#0b2a5c;background:linear-gradient(180deg,#fff,#dbe7f7);box-shadow:0 -3px 0 rgba(11,42,92,.2) inset}'
      /* jatah 10 tercepat */
      + '.kqSl{display:grid;grid-template-columns:repeat(5,1fr);gap:9px}.kqSl i{font-style:normal;height:46px;border-radius:15px;display:grid;place-items:center;font-size:17px;font-weight:800;color:var(--w3-rd);background:var(--w3-gr)}.kqSl i.on{color:#4c2e00;background:linear-gradient(180deg,#ffd873,#dd9a21);box-shadow:0 1.5px 0 rgba(255,255,255,.7) inset,0 -3px 0 rgba(90,48,0,.25) inset,0 6px 9px -5px rgba(90,48,0,.7)}.kqSl i.saya{color:#fff;background:linear-gradient(180deg,#20a868,#067038);box-shadow:0 1.5px 0 rgba(255,255,255,.5) inset,0 -3px 0 rgba(0,0,0,.25) inset}'
      /* sesi tadi */
      + '.kqTy{font-size:16.5px;font-weight:800;line-height:1.4}.kqJl{margin-top:12px;padding:14px 16px;border-radius:16px;font-size:14.5px;line-height:1.5;background:var(--w3-gr)}.kqJl b{display:block;font-size:13px;color:var(--w3-rd);margin-bottom:2px}.kqTy+.kqOp{margin-top:12px!important}.kqRinci{padding:18px 0;border-top:1px solid var(--w3-gr)}.kqRinci:first-child{padding-top:0;border-top:0}.kqRinci:last-child{padding-bottom:0}.kqJr>div{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--w3-gr)}.kqJr>div:first-child{border-top:0}.kqJr .no{flex:none;width:34px;height:34px;border-radius:12px;display:grid;place-items:center;font-weight:800;font-size:15px;background:var(--w3-gr)}.kqJr>div:first-child .no{background:linear-gradient(180deg,#ffd873,#dd9a21);color:#4c2e00}.kqJr b{flex:1;min-width:0;font-size:15px;overflow-wrap:anywhere}.kqJr em{flex:none;font-style:normal;font-size:14px;font-weight:700;color:var(--w3-rd);text-align:right}.kqAt{display:flex;gap:14px;align-items:center;padding:11px 0;border-top:1px solid var(--w3-gr);font-size:14.5px;line-height:1.4}h3+.kqAt{border-top:0}.kqAt b{flex:none;min-width:62px;text-align:center;padding:9px 8px;border-radius:14px;font-size:18px;font-weight:800;color:#04562a;background:linear-gradient(180deg,#d6f7e3,#b3e9c9)}'
      + '@media(max-width:350px){.kgKuisLapis .kqSoal{font-size:18.5px;margin-top:22px}.kgKuisLapis .w3-total>b.teks{font-size:25px}.kgKuisLapis .kqOp{font-size:15px;min-height:60px;margin-bottom:11px}.kqJam{width:66px;height:66px}.kqJam b{font-size:30px}.kqHs>.w3-gb{width:62px}}@media (prefers-reduced-motion: reduce){.kqJam,.kqOp.baru{animation:none!important}}';
    document.head.appendChild(st);
  }
  function kotak(j, kanan, isi) { return '<div class="w3-kotak" data-w3u>' + (j ? '<h3>' + esc(j) + (kanan ? '<small>' + esc(kanan) + '</small>' : '') + '</h3>' : '') + isi + '</div>'; }
  function ket(t) { return '<p class="w3-ket">' + t + '</p>'; }
  /** hasil(warna 'benar'|'salah'|'tunggu', gambar, judul, keterangan html, tombol html) */
  function hasil(w, g, j, k, t) { return '<div class="kqHs ' + w + '" role="status">' + (g ? W.gambar(g, '', 'centang') : '<span class="putar"></span>') + '<div><b>' + j + '</b>' + (k ? '<small>' + k + '</small>' : '') + (t || '') + '</div></div>'; }
  function opsi(kls, huruf, teks, attr, mati) { return attr ? '<button type="button" class="kqOp' + kls + '" ' + attr + (mati ? ' disabled' : '') + '><span class="h">' + huruf + '</span><span>' + teks + '</span></button>' : '<div class="kqOp statis' + kls + '"><span class="h">' + huruf + '</span><span>' + teks + '</span></div>'; }
  function jelas(t) { return t ? '<div class="kqJl"><b>Penjelasan</b>' + esc(t) + '</div>' : ''; }
  function juara(L) { return '<div class="kqJr">' + L.map(function (p) { return '<div><span class="no">' + esc(p.urut) + '</span><b>' + esc(KG() ? KG().namaTampil(p.nama) : p.nama) + '</b><em>' + esc(String(p.detik).replace('.', ',')) + ' dtk' + (p.poin ? ' · +' + esc(p.poin) : '') + '</em></div>'; }).join('') + '</div>'; }
  /** kepala soal. o: {sub, topik, soal, sisa, batas, idDetik, idBar, genting, tutup, terjawab, isiHtml} */
  function kepalaSoal(o) {
    return '<div class="kqKp' + (o.genting ? ' genting' : '') + '">' + W.kepala({ judul: o.topik, kecil: o.sub, kembali: o.tutup, kananHtml: o.terjawab ? W.lencana('Terjawab', 'hijau') : '<span class="kqJam"><b id="' + o.idDetik + '">' + Math.ceil(o.sisa / 1000) + '</b><small>detik</small></span>',
      isiHtml: (o.isiHtml || '') + '<p class="kqSoal">' + esc(o.soal) + '</p><div class="kqWaktu"><i id="' + o.idBar + '" style="width:' + (o.sisa / ((o.batas || 30) * 10)).toFixed(1) + '%"></i></div>' }) + '</div>';
  }
  /* ---------- layar kuis ---------- */
  function lapis(isi, sub, kp, bawah) {
    gaya(); if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    var baru = !lapisEl;
    if (baru) {
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis kgLapis kgKuisLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik);
    }
    lapisEl.innerHTML = '<div class="ksnKp" style="display:none"><button type="button" class="kb" data-kq="tutup" aria-label="Kembali"></button></div><div class="w3-gulir">'
      + (kp || W.kepala({ judul: 'Kuis safety', kecil: sub || 'Driver WHL', kembali: 'data-kq="tutup"', gambar: 'kuis', ikon: 'kuesioner', label: 'Uji pengetahuan', angkaHtml: '<b class="teks">Kuis safety</b>' }))
      + '<main class="w3-isi w3-naik">' + isi + '</main></div>' + (bawah || '');
    if (!SOAL) W.paralaks(lapisEl);
  }
  function tutup() { berhentiTik(); if (!lapisEl) return false; var d = lapisEl; lapisEl = null; SOAL = null; JAWAB = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); perbarui(); return true; }
  function gagalHtml(p) { return W.gagal({ ket: p, tombol: { t: 'Coba lagi', attr: 'data-kq="ulang"' } }); }
  function buka(ctx) {
    if (ctx) CTX = ctx; if (!sesi()) return;
    if (document.documentElement.classList.contains('ksnw-aktif')) { if (CTX && CTX.roti) CTX.roti('Selesaikan kuesioner wajib dulu, baru bisa ikut kuis.'); return; } /* kuis-kirim-aman-30nov #6: layar kuis jangan terbuka di balik gerbang kuesioner */
    if (!driver()) { if (window.WHL_KUIS_STAF && window.WHL_KUIS_STAF.boleh(sesi())) { window.WHL_KUIS_STAF.buka(CTX); return; } if (CTX && CTX.roti) CTX.roti('Kuis safety khusus driver.'); return; } /* kuis-karyawan-24nov */
    if (!punya('pusatKuisStatus')) { if (CTX && CTX.roti) CTX.roti('Kuis safety belum dibuka di server.'); return; }
    SOAL = null; JAWAB = null; berhentiTik();
    lapis(W.memuat(2));
    (ST_JALAN || Promise.resolve()).then(function () { ST = null; return muatStatus(); }).then(function (h) { /* selalu status segar (panggilan lama ditunggu dulu) */
      if (!lapisEl) return;
      if (!h) { lapis(gagalHtml(ST && ST.mati ? 'Kuis belum dibuka admin.' : 'Cek sinyal, lalu coba lagi.')); return; }
      gambarStatus(h);
    });
  }
  function slotHtml(n, terisi, saya) {
    var h = ''; for (var i = 1; i <= n; i++) h += '<i class="' + (i <= terisi ? 'on' : '') + (saya === i ? ' saya' : '') + '">' + i + '</i>';
    return '<div class="kqSl">' + h + '</div>';
  }
  function hasilSayaHtml(s, info) {
    if (!s || !s.sudahJawab) return '';
    if (s.terlambat) return hasil('salah', 'jam', 'Waktu habis', 'Jawaban lewat 30 detik, tidak dihitung.');
    if (s.benar) return hasil('benar', s.poin ? 'peringkat' : 'centang', 'Benar!' + (s.urutan ? ' Urutan ke-' + esc(s.urutan) : '') + (s.poin ? ', +' + esc(s.poin) + ' poin' : ''), (s.detik != null ? 'Dijawab dalam ' + esc(String(s.detik).replace('.', ',')) + ' detik. ' : '') + (s.poin ? '' : s.urutan && s.urutan > 10 ? '10 tercepat sudah terisi, tetap mantap!' : ''));
    return hasil('salah', 'insiden', 'Belum tepat', info && info.tutupJam ? 'Kunci dan penjelasan muncul jam ' + esc(info.tutupJam) + '.' : 'Lihat kunci dan penjelasan sesudah sesi ditutup.');
  }
  function gambarStatus(h) {
    var s = h.sekarang, l = h.lalu, out = '', bawah = '', k = { judul: 'Kuis safety', kecil: 'Driver WHL', kembali: 'data-kq="tutup"', gambar: 'kuis', ikon: 'kuesioner' };
    if (s && s.terbuka) {
      var tj = jamT(String(s.tutup || '').slice(11, 16)), terisi = 10 - (Number(s.slotTersisa) >= 0 ? Number(s.slotTersisa) : 10);
      k.label = 'Sesi ' + jamT(s.jam) + ' · ' + tglPendek(s.mulai) + ' · tutup ' + tj;
      if (s.saya && s.saya.sudahJawab) {
        k.angkaHtml = '<b class="teks">Sudah kamu jawab</b>'; k.ketHtml = esc(s.penjawab || 0) + ' driver sudah menjawab.';
        out += hasilSayaHtml(s.saya, { tutupJam: tj });
      } else {
        k.angkaHtml = '<b class="teks">1 soal, 30 detik</b>'; k.ketHtml = '10 jawaban benar tercepat dapat +' + esc(h.poin || 5) + ' poin.';
        out += W.pesan('awas', 'Siap dulu, baru buka soal', 'Waktu langsung berjalan begitu soal dibuka dan tidak bisa diulang. Sekali jawab.');
        bawah = W.bawah([{ t: s.saya && s.saya.sudahBuka ? 'Lanjutkan soal' : 'Buka soal sekarang', attr: 'data-kq="mulai:' + esc(s.id) + '"' }]);
      }
      out += kotak('10 benar tercepat', Number(s.slotTersisa) > 0 ? s.slotTersisa + ' jatah lagi' : 'jatah habis', slotHtml(10, terisi, s.saya && s.saya.poin ? s.saya.urutan : 0));
    } else if (h.berikut) {
      k.label = 'Sesi berikut · ' + tglPendek(h.berikut.mulai); k.angkaHtml = '<b>' + esc(jamT(h.berikut.jam)) + '</b>'; k.ketHtml = 'Dibuka ' + esc(lagi((h.berikut.mulaiMs || msWib(h.berikut.mulai)) - kini()));
      out += kotak('Jadwal tiap hari', '', '<p style="font-size:14.5px;line-height:1.5">Jam ' + esc((h.jadwal || []).map(jamT).join(' dan ')) + ' WIB. Ada notifikasi saat sesi dibuka.</p>');
    }
    if (l && l.id && (!s || l.id !== s.id)) {
      out += '<h2>Sesi ' + esc(jamT(l.jam)) + '<small>' + esc(tglPendek(l.mulai)) + '</small></h2>'
        + (l.saya && l.saya.sudahJawab ? hasilSayaHtml(l.saya) : ket('Kamu tidak ikut sesi ini.'))
        + (l.soal || l.kunciTeks || l.penjelasan ? kotak('', '', (l.soal ? '<p class="kqTy">' + esc(l.soal) + '</p>' : '') + (l.kunciTeks ? opsi(' benar', W.ikon('cek'), esc(l.kunciTeks)) : '') + jelas(l.penjelasan)) : '')
        + ((l.pemenang || []).length ? kotak('10 benar tercepat', (l.penjawab || 0) + ' penjawab', juara(l.pemenang)) : '');
    }
    out += ket('Waktu dihitung server, bukan jam HP. Bank soal disusun tim HSE WHL.');
    if (!k.angkaHtml) { k.label = 'Uji pengetahuan'; k.angkaHtml = '<b class="teks">Kuis safety</b>'; }
    lapis(out, '', W.kepala(k), bawah);
  }
  /* --- soal --- */
  function mulai(id) {
    if (sedangKirim) return; sedangKirim = true; R.getar('sedang');
    var b = lapisEl && lapisEl.querySelector('[data-kq^="mulai:"]'); if (b) { b.disabled = true; b.innerHTML = '<span>Membuka soal…</span>'; }
    var t0 = Date.now(); panggil('pusatKuisBuka', [id], 25000).then(function (h) {
      var rt = Math.min(5000, Math.round((Date.now() - t0) / 2)); sedangKirim = false; /* kuis-kirim-aman-30nov #3: separuh waktu perjalanan dipotong dari hitung mundur */ if (!lapisEl) return;
      if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (!h || h.ok === false) { R.bunyi('gagal'); lapis(gagalHtml((h && h.pesan) || 'Soal belum bisa dibuka.')); return; }
      if (h.sudahJawab) { buka(); return; }
      SOAL = h; SOAL.batas = Date.now() + Math.max(0, (Number(h.sisaMs) || 0) - rt); SOAL.id = h.sesiId || id; JAWAB = null;
      gambarSoal(true); mulaiTik();
    }, function (e) { sedangKirim = false; if (lapisEl) { R.bunyi('gagal'); lapis(gagalHtml(e.message || 'Cek sinyal, lalu coba lagi.')); } });
  }
  function gambarSoal(pertama) {
    var h = SOAL, sisa = Math.max(0, h.batas - Date.now()), habis = sisa <= 0 && !JAWAB, j = JAWAB || {}, atasnya = '', bawah = '';
    var kls = function (i) { if (j.dipilih !== i) return j.dipilih != null || habis ? ' redup' : ''; if (j.kirim) return ' dipilih'; return j.hasil ? (j.hasil.benar ? ' benar' : ' salah') : ' dipilih'; };
    if (j.kirim) atasnya = hasil('tunggu', '', 'Mengirim jawaban…', 'Jangan tutup layar ini.');
    else if (j.galat) atasnya = hasil('salah', 'insiden', 'Jawaban belum terkirim', esc(j.galat), '<button type="button" data-kq="kirimUlang">Kirim ulang jawaban</button>');
    else if (j.hasil) {
      var x = j.hasil;
      atasnya = x.terlambat ? hasil('salah', 'jam', 'Waktu habis', esc(x.pesan || 'Lewat 30 detik.'))
        : x.benar ? hasil('benar', x.poin ? 'peringkat' : 'centang', 'Benar!' + (x.urutan ? ' Urutan ke-' + esc(x.urutan) : '') + (x.poin ? ', +' + esc(x.poin) + ' poin' : ''), (x.detik != null ? 'Dijawab dalam ' + esc(String(x.detik).replace('.', ',')) + ' detik. ' : '') + (x.poin ? 'Poin masuk ke Poin WHL.' : esc(x.pesan || '')) + (x.kunciMuncul ? ' Penjelasan muncul jam ' + esc(jamT(String(x.kunciMuncul).slice(11, 16))) + '.' : ''))
        : hasil('salah', 'insiden', 'Belum tepat', esc(String(x.pesan || '').replace(/^Belum tepat\.\s*/i, '').replace(/(\d{2}):(\d{2})/g, '$1.$2')) + ' Tetap semangat, ikut sesi berikutnya ya.');
      bawah = W.bawah([{ t: 'Selesai', attr: 'data-kq="selesai"' }]);
    } else if (habis) { atasnya = hasil('salah', 'jam', 'Waktu habis', '30 detik sudah lewat, sesi ini tidak dapat poin. Ikut sesi berikutnya ya.'); bawah = W.bawah([{ t: 'Selesai', attr: 'data-kq="selesai"' }]); }
    var out = atasnya + (h.pilihan || []).map(function (p, i) { return opsi(kls(i) + (pertama ? ' baru' : ''), 'ABCD'.charAt(i), esc(p), 'data-kq="jawab:' + i + '"', j.dipilih != null || habis); }).join('')
      + (atasnya ? '' : ket('Pilih satu jawaban. Sekali pilih langsung terkirim.'));
    lapis(out, '', kepalaSoal({ sub: 'Sesi ' + jamT(String(h.sesiId || '').slice(-2)) + '.00', topik: String(h.topik || 'Safety'), soal: h.soal, sisa: sisa, batas: h.batasDetik, idDetik: 'kgDetik', idBar: 'kgWaktuBar', genting: sisa <= 10000 && !JAWAB, tutup: 'data-kq="tutup"', terjawab: !!j.hasil }), bawah);
  }
  function mulaiTik() {
    berhentiTik();
    tik = setInterval(function () {
      if (!lapisEl || !SOAL) { berhentiTik(); return; }
      var sisa = Math.max(0, SOAL.batas - Date.now()), el = document.getElementById('kgDetik'), bar = document.getElementById('kgWaktuBar');
      if (el) el.textContent = Math.ceil(sisa / 1000); if (bar) bar.style.width = (sisa / ((SOAL.batasDetik || 30) * 10)).toFixed(1) + '%';
      var kp = lapisEl.querySelector('.kqKp'); if (kp && !JAWAB) kp.classList.toggle('genting', sisa <= 10000);
      if (sisa <= 0) { berhentiTik(); if (!JAWAB) { R.bunyi('gagal'); R.getar('gagal'); gambarSoal(); } }
    }, 200);
  }
  function berhentiTik() { clearInterval(tik); tik = null; }
  function jawab(i) {
    if (!SOAL || JAWAB || SOAL.batas - Date.now() <= 0) return;
    JAWAB = { dipilih: i, kirim: true }; R.getar('sedang'); berhentiTik(); gambarSoal(); kirim();
  }
  function kirim() {
    JAWAB.kirim = true; JAWAB.galat = null;
    var kirimJ = window.WHL_KIRIM ? WHL_KIRIM.kirim('kuis', SOAL.id, { sesiId: SOAL.id, pilihan: JAWAB.dipilih }, { ms: 30000, cepat: [1500, 3000] }).then(function (r) { /* kuis-kirim-aman-30nov */
      if (r.status === 'login') return { login: false };
      if (r.status === 'antre') throw new Error('Belum terkirim (' + (r.alasan || 'sinyal') + '). Jawaban aman di HP ini dan dikirim ulang otomatis; waktu dihitung saat jawaban tiba di server.');
      return r.h; }) : panggil('pusatKuisJawab', [SOAL.id, JAWAB.dipilih], 30000);
    kirimJ.then(function (h) {
      if (!JAWAB) return; JAWAB.kirim = false;
      if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (!h || h.ok === false) { JAWAB.galat = (h && h.pesan) || 'Server menolak.'; R.bunyi('gagal'); gambarSoal(); return; }
      if (h.aktif === false) { JAWAB.galat = h.pesan || 'Kuis sedang ditutup admin. Jawaban tidak dihitung salah.'; R.bunyi('gagal'); gambarSoal(); return; } /* kuis-kirim-aman-30nov #7: kuis dimatikan != jawaban salah */
      var x = h.sudah && h.hasil ? { benar: h.hasil.benar, terlambat: h.hasil.terlambat, urutan: h.hasil.urutan, poin: h.hasil.poin, detik: h.hasil.detik, pesan: h.pesan } : h;
      JAWAB.hasil = x;
      if (x.benar) { R.bunyi(x.poin ? 'achievement' : 'sukses'); R.getar('sukses'); if (x.poin && R.konfeti) R.konfeti(); } else { R.bunyi('gagal'); R.getar('gagal'); }
      ST = null; if (KG()) KG().muat(null, true);
      gambarSoal();
    }, function (e) { if (!JAWAB) return; JAWAB.kirim = false; JAWAB.galat = (e && e.message) || 'Sinyal putus.'; R.bunyi('gagal'); gambarSoal(); });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-kq]'); if (!b || b.disabled) return; var n = b.getAttribute('data-kq');
    if (n === 'tutup' || n === 'selesai') { R.bunyi('tutup'); if (n === 'selesai') { buka(); return; } tutup(); }
    else if (n === 'ulang') buka();
    else if (n.indexOf('mulai:') === 0) mulai(n.slice(6));
    else if (n.indexOf('jawab:') === 0) jawab(+n.slice(6));
    else if (n === 'kirimUlang' && JAWAB) { kirim(); gambarSoal(); }
  }
  /* kartu Beranda & menu grid (data-kg="kuis" / data-ke="kg:kuis") — pendengar sendiri, tidak menyentuh pengendali klik app.js */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-kg="kuis"], [data-ke="kg:kuis"]'); if (!b || b.closest('.lapis')) return;
    var c = CTX || (KG() && KG().ctx()); R.bunyi('sheet'); buka(c);
  });
  function lupakan() { ST = null; clearTimeout(tunda); tunda = null; tutup(); }

  window.WHL_KUIS = { aktif: aktif, kartuHtml: kartuHtml, buka: buka, tutup: tutup, muatStatus: muatStatus, lupakan: lupakan,
    bagian: { gaya: gaya, kotak: kotak, ket: ket, hasil: hasil, opsi: opsi, jelas: jelas, juara: juara, kepalaSoal: kepalaSoal, slot: slotHtml } /* gaya-a-kuis-15des: dipakai kuis-staf.js */ };
})();
