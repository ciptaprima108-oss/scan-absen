/* WHL App v3.36 — POIN KARYAWAN (staf non-driver) + NILAI REKAN KERJA. Andro, 17 Nov 2026 malam.
 * Rancangan: Upgrade\poin-karyawan-17nov\USULAN.md + mockup layar 1 & 3. Server: Vanesa (DASHBOARD PusatPoinStaf.gs, PusatKsnDriver.gs).
 * 1) Poin saya (staf): poin.js memanggil WHL_POIN_STAF.slot(ctx) -> kotak di layar Poin WHL berisi
 *    kriteria peran hari ini, tantangan minggu ini, "akan dikurangi" (HANYA kalau server bilang pengurang aktif; Reza: poin PLUS dulu),
 *    dan ringkas nilai rekan kerja. Data: pusatPoinStaf(token).
 * 2) Layar "Nilai rekan kerja" (ke = 'nilaiRekan'): Nilai dari staf x (n penilai) & Nilai dari driver y (n penilai), TERPISAH.
 *    Hanya untuk orangnya sendiri (+ pimpinan, server yang menentukan isi `daftar`). Data: pusatKsnDriverHasil(token).
 * Penyetuju ACC (Reza, Fanza, Puput, Rike) tetap dapat poin tapi tidak tampil di papan staf (server: ikutPapan:false).
 * gaya-a-poin-15des (Vanesa 15 Des; gaya A "Brankas biru"): kotak di Poin WHL dan layar Nilai rekan memakai pustaka whl3d.js. Panggilan server, aturan, dan angka TIDAK berubah.
 * Semua fitur tersembunyi kalau pusatPing belum memuat fungsinya. Tanpa alert/confirm. Bentuk data dibaca lewat norm*() supaya
 * perubahan nama field server cukup diubah di satu tempat.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, R = window.WHL_RASA;
  var CTX = null, DATA = null, JALAN = null, NIL = null, NIL_JALAN = null, lapisEl = null;
  var FN = { poin: 'pusatPoinStaf', hasil: 'pusatKsnDriverHasil', kurang: 'pusatPoinKurangSaya' }; /* kurang = API-APP.md §1b (staf & driver) */
  var KUR = null, KUR_JALAN = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ang(n, d) { var v = Number(n); if (!isFinite(v)) return '–'; return v.toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d == null ? 1 : d }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function punya(fn) { return API.Pusat.asli() && API.Pusat.punya(fn); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function panggil(fn, args, ms) { var S = sesi(); if (!S || !S.tokenPusat) return Promise.reject(new Error('Belum masuk.')); return API.Pusat.panggil(fn, [S.tokenPusat].concat(args || []), ms || 30000); }
  function habis(h) { if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return true; } return false; }
  function staf() { var S = sesi(); return !!(S && S.user && S.user.peran !== 'driver'); }
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/); if (!m) return esc(t || ''); var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return HARI[d.getUTCDay()] + ' ' + (+m[3]) + ' ' + BLN[+m[2] - 1] + (m[4] ? ' ' + m[4] + '.' + m[5] : ''); }

  function gaya() {
    if (document.getElementById('pstGaya')) return; var st = document.createElement('style'); st.id = 'pstGaya';
    st.textContent = '#pstSlot:empty{display:none}.pstLapis h2,#pstSlot h2{font-size:19px;font-weight:800;letter-spacing:-.3px;margin:24px 4px 12px;display:flex;align-items:baseline;gap:8px}.pstLapis h2 small{font-size:13px;font-weight:700;letter-spacing:0;color:var(--w3-rd)}.pstLapis .w3-ket{text-align:left;line-height:1.5;margin:4px 6px 12px!important}.pstLapis h3,#pstSlot h3{font-size:16px;font-weight:800;margin:0 0 4px}#pstSlot .w3-kotak>.w3-ket{margin:4px 0 8px!important}'
      + '.pstLapis .w3-total>b{font-size:50px}.pstLapis .w3-total>b.teks{font-size:30px;letter-spacing:-.8px}.pstLapis .w3-total>b i{font-style:normal;font-size:18px;font-weight:700;letter-spacing:0;margin-left:7px;color:var(--w3-sub)}.pstLapis .w3-total p{margin-top:3px;line-height:1.4}.pstLapis .w3-pesan,#pstSlot .w3-pesan{margin-bottom:14px}'
      /* kriteria: nama + angka, batang di bawahnya */
      + '.pstKr{padding:14px 0;border-top:1px solid var(--w3-gr)}h3+.pstKr{border-top:0}.pstKr .at{display:flex;align-items:baseline;gap:12px}.pstKr .at .tx>b{font-size:15px}.pstKr .at .tx>small{margin-top:2px}.pstPn{flex:none;font-weight:800;font-size:18px;letter-spacing:-.4px;white-space:nowrap;color:var(--w3-tt)}.pstPn i{font-style:normal;font-size:13.5px;font-weight:700;color:var(--w3-rd)}.pstPn.batal{color:var(--w3-rd);text-decoration:line-through}.pstKr .w3-meter{margin:11px 0 0}.pstKr .w3-lenc{display:inline-block;margin-top:8px}'
      /* tantangan minggu ini */
      + '.pstTtg{position:relative;overflow:hidden;margin-bottom:14px;padding:18px;border-radius:26px;color:#fff;background:linear-gradient(150deg,var(--w3-u1),var(--w3-u3));box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 -3px 0 rgba(0,0,0,.2) inset,0 14px 22px -12px rgba(8,28,70,.7)}.pstTtg .dlm{position:relative;padding-right:104px;min-height:104px}.pstTtg .w3-gb{position:absolute;right:-6px;top:-4px;width:108px;filter:drop-shadow(0 10px 9px rgba(0,10,35,.45))}html.hemat .pstTtg .w3-gb{filter:none}.pstTtg small{display:block;font-size:13px;font-weight:700;color:var(--w3-sub)}.pstTtg b.nm{display:block;font-size:20px;line-height:1.2;margin:2px 0 6px}.pstTtg p{font-size:14px;line-height:1.45}'
      + '.pstHari{display:flex;gap:5px;margin-top:14px}.pstHari span{flex:1;min-width:0;text-align:center;font-size:12px;font-weight:800;padding:8px 0 7px;border-radius:12px;background:rgba(255,255,255,.14);box-shadow:0 1px 0 rgba(255,255,255,.25) inset}.pstHari .w3-ik{display:block;width:16px;height:16px;margin:3px auto 0;stroke-width:3.2}.pstHari em{display:block;height:16px;margin-top:3px}.pstHari span.ok{background:linear-gradient(180deg,#2bb56c,#0d7a3f)}.pstHari span.no{background:linear-gradient(180deg,#d94a45,#981a18)}'
      /* dua nilai berdampingan */
      + '.pstNil2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}.pstNil2>div{border-radius:20px;padding:15px 10px;text-align:center;min-width:0;background:var(--w3-gr)}.pstNil2 .lb{font-size:13.5px;font-weight:700;color:var(--w3-rd)}.pstNil2 .an{font-size:38px;font-weight:800;letter-spacing:-1px;line-height:1.15;margin-top:2px}.pstNil2 .an small{font-size:15px;letter-spacing:0;font-weight:700;color:var(--w3-rd)}.pstNil2 .w3-meter{margin:9px 4px 8px}.pstNil2 .np{font-size:13px;font-weight:700;color:var(--w3-rd);line-height:1.4}'
      + '.pstLapis .w3-kedua.pstTb,#pstSlot .w3-kedua.pstTb{width:100%;min-height:52px;font-size:15px;margin-top:15px}'
      /* butir & daftar orang */
      + '.pstJml{margin-left:8px;font-size:13px;font-weight:700;color:var(--w3-rd)}.pstButir{padding:13px 0;border-top:1px solid var(--w3-gr)}h3+.pstButir{border-top:0}.pstButir>div:first-child{display:flex;justify-content:space-between;align-items:baseline;gap:14px;font-size:14.5px;line-height:1.4}.pstButir b{flex:none;font-size:19px;font-weight:800;letter-spacing:-.4px}.pstButir .w3-meter{margin:9px 0 0}'
      + '.pstOrg{display:flex;gap:12px;align-items:center;padding:13px 0;border-top:1px solid var(--w3-gr)}.pstOrg .tx>b{font-size:15px}.pstOrg .nl{display:flex;gap:8px;flex:none;text-align:center}.pstOrg .nl span{min-width:50px;padding:6px 5px;border-radius:13px;background:var(--w3-gr);font-size:12px;font-weight:700;color:var(--w3-rd);line-height:1.25}.pstOrg .nl b{display:block;font-size:18px;letter-spacing:-.4px;color:var(--w3-tk)}.pstCari{margin-bottom:6px}'
      + '@media(min-width:900px){.pstLapis .w3-isi{max-width:900px}}@media(max-width:350px){.pstLapis .w3-total>b{font-size:40px}.pstLapis .w3-total>b.teks{font-size:26px}.pstNil2 .an{font-size:32px}.pstHari span{font-size:11.5px}.pstOrg .w3-foto{display:none}}';
    document.head.appendChild(st);
  }
  function kotak(j, isi, kls) { return '<div class="w3-kotak ' + (kls || '') + '" data-w3u>' + (j ? '<h3>' + j + '</h3>' : '') + isi + '</div>'; }
  function ket(t) { return '<p class="w3-ket">' + t + '</p>'; }

  /* ---------- normalisasi data server (satu tempat kalau nama field berubah) ---------- */
  function normPoin(h) {
    /* kontrak API-APP.md §1 (Vanesa 17 Nov) */
    var d = h || {}, hi = d.hariIni, sk = d.skorMinggu && typeof d.skorMinggu === 'object' ? d.skorMinggu : null, tg = d.tantangan || {}, mg = tg.minggu || null, pg = d.pengurang || {};
    var kr = (Array.isArray(d.kriteria) ? d.kriteria : []).map(function (x) {
      return { kode: x.kode, label: x.label, ikon: x.ikon, ket: x.teks || x.ket || '', dapat: Number(x.dapat != null ? x.dapat : x.poin) || 0, maks: Number(x.maks) || 0, persen: x.persen, status: x.status || '' };
    });
    return {
      ok: d.ok !== false, aktif: d.aktif !== false, tolak: d.tolak === true, pesan: d.pesan || '',
      mode: String(d.mode || '').toUpperCase(), uji: d.uji === true || String(d.mode || '').toUpperCase() === 'UJI', /* UJI = masa uji (belum masuk saldo) */
      peran: d.peranLabel || d.peran || '', ikutPapan: d.ikutPapan !== false && !(sk && sk.ikut === false),
      batas: Number(d.batasHarian) || 20, hariIni: Math.max(0, Number(hi && typeof hi === 'object' ? hi.poin : hi) || 0), ketHari: hi && typeof hi === 'object' ? hi.keterangan || '' : '',
      tanggal: d.hari || d.tanggal || '', shift: d.shift || '',
      skor: sk && sk.persen != null ? Number(sk.persen) : null, urut: sk && sk.urut != null ? Number(sk.urut) : null,
      kriteria: kr,
      tantangan: mg, berikut: mg && mg.berikut ? mg.berikut : null, bulan: Array.isArray(tg.bulan) ? tg.bulan : [],
      /* Reza 17 Nov 21.xx: pengurang NYALA (staf & driver) -> kotak "Akan dikurangi" selalu tampil kalau server mengirim isi akan[] */
      pengurangAktif: pg.aktif === true, kurang: Array.isArray(pg.akan) ? pg.akan : [], caraSanggah: pg.caraSanggah || '',
      riwayatUji: Array.isArray(d.riwayatUji) ? d.riwayatUji : []
    };
  }
  function normSkor(x) { /* {nilai, n} | {rata, penilai} ; nilai null = belum cukup penilai */
    x = x || {}; var n = Number(x.n != null ? x.n : x.penilai) || 0, v = x.nilai != null ? x.nilai : x.rata;
    return { nilai: v == null || v === '' || !isFinite(Number(v)) ? null : Number(v), n: n, min: Number(x.min || x.minPenilai) || 0, butir: Array.isArray(x.butir) ? x.butir : [] };
  }
  function normHasil(h) {
    var d = h || {};
    var pr = String(d.periode || d.label || ''), m = pr.match(/^(\d{4})-(\d{2})$/), BL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    if (m) pr = BL[+m[2] - 1] + ' ' + m[1];
    return { ok: d.ok !== false, aktif: d.aktif !== false, pesan: d.pesan || d.catatan || '', catatan: d.catatan || '', periode: pr, tutup: d.tutup || '',
      staf: normSkor(d.dariStaf), driver: normSkor(d.dariDriver), poin: Array.isArray(d.poin) ? d.poin : [],
      daftar: Array.isArray(d.daftar) ? d.daftar : null /* pimpinan: [{nama, jabatan, dariStaf, dariDriver}] */ };
  }

  /* ---------- data ---------- */
  function muat(paksa) {
    if (!staf() || !punya(FN.poin)) return Promise.resolve(null);
    if (JALAN) return JALAN;
    if (DATA && !paksa && Date.now() - DATA.t < 5 * 60000) return Promise.resolve(DATA.d);
    JALAN = panggil(FN.poin, []).then(function (h) { JALAN = null; if (habis(h)) return null; DATA = { d: normPoin(h), t: Date.now() }; isiSlot(); return DATA.d; },
      function (e) { JALAN = null; if (!DATA) DATA = { d: { ok: false, pesan: e.message, kriteria: [], kurang: [] }, t: Date.now() - 4 * 60000 }; isiSlot(); throw e; });
    return JALAN;
  }
  function muatNilai(paksa) {
    if (!staf() || !punya(FN.hasil)) return Promise.resolve(null);
    if (NIL_JALAN) return NIL_JALAN;
    if (NIL && !paksa && Date.now() - NIL.t < 10 * 60000) return Promise.resolve(NIL.d);
    NIL_JALAN = panggil(FN.hasil, []).then(function (h) { NIL_JALAN = null; if (habis(h)) return null; NIL = { d: normHasil(h), t: Date.now() }; isiSlot(); return NIL.d; },
      function (e) { NIL_JALAN = null; throw e; });
    return NIL_JALAN;
  }

  /** pengurang untuk DRIVER (staf memakai pusatPoinStaf.pengurang): pusatPoinKurangSaya */
  function muatKurang(paksa) {
    if (!punya(FN.kurang)) return Promise.resolve(null);
    if (KUR_JALAN) return KUR_JALAN;
    if (KUR && !paksa && Date.now() - KUR.t < 5 * 60000) return Promise.resolve(KUR.d);
    KUR_JALAN = panggil(FN.kurang, []).then(function (h) { KUR_JALAN = null; if (habis(h)) return null; var d = h || {}; KUR = { d: { aktif: d.ok !== false && d.aktif !== false, kurang: Array.isArray(d.akan) ? d.akan : [], caraSanggah: d.caraSanggah || '' }, t: Date.now() }; isiSlot(); return KUR.d; },
      function (e) { KUR_JALAN = null; throw e; });
    return KUR_JALAN;
  }
  /* ---------- 1. kotak di layar Poin WHL (staf; driver = kartu Akan dikurangi saja) ---------- */
  /** dipanggil poin.js gambarPoin(): html kotak (dari data tersimpan) + muat ulang di belakang */
  function slot(ctx) {
    CTX = ctx || CTX;
    if (!staf()) { if (!punya(FN.kurang)) return ''; gaya(); if (!KUR || Date.now() - KUR.t > 5 * 60000) muatKurang().catch(function () { }); return '<div id="pstSlot">' + isiHtml() + '</div>'; }
    if (!(punya(FN.poin) || punya(FN.hasil))) return '';
    gaya();
    if (!DATA || Date.now() - DATA.t > 5 * 60000) muat().catch(function () { });
    if (!NIL || Date.now() - NIL.t > 10 * 60000) muatNilai().catch(function () { });
    return '<div id="pstSlot">' + isiHtml() + '</div>';
  }
  function isiSlot() { var el = document.getElementById('pstSlot'); if (el) el.innerHTML = isiHtml(); }
  function isiHtml() {
    var h = '', d = DATA && DATA.d;
    if (!staf()) return KUR && KUR.d && KUR.d.aktif ? kurangHtml(KUR.d) : '';
    if (punya(FN.poin)) {
      if (!d) h += W.memuat(1);
      else if (d.tolak) h += '';
      else if (d.aktif === false) h += W.pesan('awas', 'Poin karyawan belum dibuka', esc(d.pesan || 'Sedang disiapkan.'));
      else if (d.ok === false) h += W.pesan('salah', 'Kriteria peran belum bisa dimuat', esc(d.pesan || ''), '<button type="button" class="w3-kedua pstTb" data-pst="ulang">Coba lagi</button>');
      else h += kurangHtml(d) + kriteriaHtml(d) + tantanganHtml(d) + ujiHtml(d);
    }
    if (punya(FN.hasil)) h += nilaiRingkas();
    return h;
  }
  function kriteriaHtml(d) {
    var K = d.kriteria, uji = d.uji;
    var h = ket(esc([d.peran, d.tanggal ? tgl(d.tanggal) : '', d.shift].filter(String).join(' · ')) + (uji ? ' ' + W.lencana('Masa uji', '') : '')
      + '<br>Hari ini <b>' + ang(d.hariIni, 0) + ' / ' + ang(d.batas, 0) + '</b> poin (batas harian staf)' + (d.skor != null && d.ikutPapan ? ' · skor minggu <b>' + ang(d.skor, 0) + '%</b>' + (d.urut ? ' · nomor ' + ang(d.urut, 0) + ' di papan staf' : '') : '') + (d.ketHari ? '<br>' + esc(d.ketHari) : ''));
    if (!K.length) h += ket('Belum ada kriteria khusus untuk peranmu. Poin tetap dari absen tepat, hazard, dan bonus mingguan.');
    h += K.map(function (x) {
      var p = x.dapat, mk = x.maks, pr = x.persen != null ? Number(x.persen) : (mk ? p / mk * 100 : 0), st = x.status;
      var wr = st === 'tunggu' ? '#e39b1d' : st === 'dapat' || pr >= 100 ? '#1f9d57' : '';
      return '<div class="pstKr"><div class="at"><span class="tx"><b>' + esc(x.label || x.kode) + '</b>' + (x.ket ? '<small>' + esc(x.ket) + '</small>' : '') + '</span><span class="pstPn">+' + ang(p, 0) + (mk ? '<i> / ' + ang(mk, 0) + '</i>' : '') + '</span></div>'
        + W.meter({ persen: Math.max(0, Math.min(100, pr || 0)), warna: wr }) + (st === 'tunggu' ? W.lencana('Menunggu dipastikan', '') : '') + '</div>';
    }).join('');
    if (uji) h += ket('Masa uji: poin peran dihitung dan tampil dulu, <b>belum masuk saldo</b> sampai angka dikalibrasi.');
    if (!d.ikutPapan) h += ket('Kamu tidak tampil di papan peringkat staf minggu ini (penyetuju ACC / pimpinan, atau hadir kurang dari 4 hari). Poinmu tetap masuk.');
    return kotak('Kriteria peranmu hari ini', h);
  }
  var ST_T = { ok: ['ok', 'cek'], tercapai: ['ok', 'cek'], gagal: ['no', 'silang'] };
  function tantanganHtml(d) {
    var t = d.tantangan, b = d.berikut, h = '';
    if (t && t.nama && t.untukSaya !== false) {
      var H = Array.isArray(t.hari) ? t.hari : [];
      h += '<div class="pstTtg" data-w3u><div class="dlm">' + W.gambar('hadiah', '', 'hadiah') + '<small>Tantangan minggu ini' + (t.sampai ? ', sampai ' + tgl(t.sampai) + ' 06.00' : '') + '</small><b class="nm">' + esc(t.nama) + '</b>' + (t.status === 'tercapai' ? W.lencana('Tercapai', 'hijau') : t.status === 'gagal' ? W.lencana('Tidak tercapai', 'merah') : '')
        + '<p>' + esc(t.syarat || t.ket || '') + (t.poin ? ' Hadiah <b>+' + ang(t.poin, 0) + '</b> (hadir minimal 4 hari).' : '') + '</p></div>'
        + (H.length ? '<div class="pstHari">' + H.map(function (x) { var k = ST_T[x.status] || ['', '']; return '<span class="' + k[0] + '">' + esc(x.label || x.lb || '') + (k[1] ? W.ikon(k[1]) : '<em></em>') + '</span>'; }).join('') + '</div>' : '') + '</div>';
    } else if (b && b.nama) h += kotak('Tantangan minggu depan', ket('Tantangan peranmu: <b>' + esc(b.nama) + '</b>.'));
    var B = (d.bulan || []).filter(function (x) { return x.untukSaya !== false && x.status !== 'bukan'; });
    if (B.length) h += kotak('Tantangan bulan ini', B.map(function (x) {
      return '<div class="pstKr"><div class="at"><span class="tx"><b>' + esc(x.nama) + '</b><small>' + esc([x.syarat, x.ket].filter(Boolean).join(' · ')) + '</small>' + W.lencana(x.status === 'tercapai' ? 'Tercapai' : x.status === 'gagal' ? 'Tidak tercapai' : 'Berjalan', x.status === 'tercapai' ? 'hijau' : x.status === 'gagal' ? 'merah' : '') + '</span><span class="pstPn' + (x.status === 'gagal' ? ' batal' : '') + '">+' + ang(x.poin, 0) + '</span></div></div>';
    }).join(''));
    return h;
  }
  /** Reza 17 Nov malam: pengurang NYALA untuk staf & driver -> selalu tampil kalau server mengirim akan[] (tidak digantung flag aktif) */
  function kurangHtml(d) {
    if (!d.kurang.length) return '';
    return kotak('Akan dikurangi', ket('Belum dipotong. Masa sanggah 48 jam.') + d.kurang.map(function (x) {
      if (x && x.jelas && x.jelas.judul && window.WHL_POIN_JELAS) return window.WHL_POIN_JELAS.akan(x); /* poin-pengurang-jelas-27nov */
      return '<div class="pwB"><span class="pwN min">−' + ang(Math.abs(Number(x.poin) || 0), 0) + '</span><span class="tx"><b>' + esc(x.label || x.kode || '') + '</b><small>' + tgl(x.hari || x.tgl) + (x.alasan ? ' · ' + esc(x.alasan) : '') + '</small>' + (x.sanggahSampai ? '<small>Bisa disanggah sampai ' + tgl(x.sanggahSampai) + '</small>' : '') + '</span></div>';
    }).join('') + ket(esc(d.caraSanggah || 'Ada izin/alasan? Ajukan izin di Kehadiran atau hubungi admin sebelum batas sanggah. Izin yang disetujui membatalkan pengurang otomatis.')) + '<button type="button" class="w3-kedua pstTb" data-ke="poinSanggah">Sanggah ke admin</button>');
  }
  function ujiHtml(d) {
    if (!d.uji || !d.riwayatUji.length) return '';
    return kotak('Riwayat masa uji', ket('Belum masuk saldo.') + d.riwayatUji.slice(0, 30).map(function (x) {
      var p = Number(x.poin) || 0;
      return '<div class="pwB"><span class="pwN ' + (p < 0 ? 'min' : '') + '">' + (p > 0 ? '+' : p < 0 ? '−' : '') + ang(Math.abs(p), 0) + '</span><span class="tx"><b>' + esc(x.label || x.sumber) + '</b><small>' + esc([tgl(x.hari), x.catatan].filter(Boolean).join(' · ')) + '</small></span></div>';
    }).join(''));
  }
  function nilaiRingkas() {
    var n = NIL && NIL.d, h = ket(esc(n && n.periode ? n.periode : 'Hanya kamu dan pimpinan yang bisa melihat'));
    if (!n) h += ket('Memuat…');
    else if (n.aktif === false || n.ok === false) h += ket(esc(n.pesan || 'Belum ada hasil kuesioner.'));
    else h += duaNilai(n, true) + (n.catatan ? '<p class="w3-ket" style="margin-top:12px!important">' + esc(n.catatan) + '</p>' : '');
    return kotak('Nilai rekan kerja', h + '<button type="button" class="w3-kedua pstTb" data-ke="nilaiRekan">Lihat rincian nilai</button>');
  }
  function satuNilai(lb, s, minDef) {
    var min = s.min || minDef;
    if (s.nilai == null) return '<div><div class="lb">' + lb + '</div><div class="an">–</div><div class="np">Belum cukup penilai (' + ang(s.n, 0) + ' dari minimal ' + ang(min, 0) + ')</div></div>';
    return '<div><div class="lb">' + lb + '</div><div class="an">' + ang(s.nilai, 1) + '<small> / 5</small></div>' + W.meter({ persen: s.nilai / 5 * 100, warna: '#e39b1d' }) + '<div class="np">' + ang(s.n, 0) + ' penilai</div></div>';
  }
  function duaNilai(n) { return '<div class="pstNil2">' + satuNilai('Nilai dari staf', n.staf, 5) + satuNilai('Nilai dari driver', n.driver, 10) + '</div>'; }

  /* ---------- 2. layar Nilai rekan kerja ---------- */
  function lapis(judul, sub, isi) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    var baru = !lapisEl;
    if (baru) {
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis pstLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', saring);
    }
    var n = NIL && NIL.d, ada = n && n.aktif !== false && n.ok !== false;
    lapisEl.innerHTML = '<div class="ksnKp" style="display:none"><button type="button" class="kb" data-pst="tutup" aria-label="Kembali"></button></div><div class="w3-gulir">'
      + W.kepala({ judul: judul, kecil: 'Kuesioner', kembali: 'data-pst="tutup"', gambar: 'kuesioner', ikon: 'kuesioner', label: ada && n.periode ? 'Periode' : 'Hasil penilaian', angkaHtml: '<b class="teks">' + esc(ada && n.periode ? n.periode : 'Nilai kamu') + '</b>', ketHtml: esc(ada && n.tutup ? 'Ditutup ' + tgl(n.tutup) : sub) })
      + '<main class="w3-isi' + (baru ? ' w3-naik' : '') + '">' + isi + '</main></div>'; W.paralaks(lapisEl);
  }
  function tutup() { if (!lapisEl) return false; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bukaNilai(ctx) {
    CTX = ctx || CTX; gaya();
    if (!punya(FN.hasil)) { roti('Nilai rekan kerja belum tersedia di server.'); return; }
    gambarNilai();
    muatNilai(true).then(function () { if (lapisEl) gambarNilai(); }, function (e) { if (lapisEl && !NIL) lapis('Nilai rekan kerja', 'Hanya kamu dan pimpinan yang bisa melihat', W.gagal({ ket: e.message, tombol: { t: 'Coba lagi', attr: 'data-pst="ulangNilai"' } })); });
  }
  function gambarNilai() {
    var n = NIL && NIL.d, sub = 'Hanya kamu dan pimpinan yang bisa melihat';
    if (!n) { lapis('Nilai rekan kerja', sub, W.memuat(3)); return; }
    if (n.aktif === false || n.ok === false) { lapis('Nilai rekan kerja', sub, W.kosong({ gambar: 'jadwal', ikon: 'jadwal', judul: 'Belum ada hasil', ket: n.pesan || 'Hasil tampil sesudah periode kuesioner ditutup.' })); return; }
    var h = kotak('Nilai kamu', duaNilai(n)) + ket('Siapa yang menilai tidak pernah ditampilkan. Halaman ini hanya bisa dilihat kamu dan pimpinan.');
    if (n.driver.butir.length) h += kotak('Dari driver<small class="pstJml">' + n.driver.butir.length + ' butir</small>', n.driver.butir.map(butir).join(''));
    if (n.staf.butir.length) h += kotak('Dari staf<small class="pstJml">' + n.staf.butir.length + ' butir</small>', n.staf.butir.map(butir).join(''));
    if (n.poin.length) h += kotak('Poin dari kuesioner', n.poin.map(function (x) { return '<div class="pstKr"><div class="at"><span class="tx"><b>' + esc(x.label || '') + '</b></span><span class="pstPn">+' + ang(x.poin, 0) + '</span></div></div>'; }).join(''));
    if (n.daftar) {
      h += '<h2>Semua staf<small>' + n.daftar.length + ' orang</small></h2>' + kotak('', '<input class="w3-isian pstCari" type="search" placeholder="Cari nama atau jabatan" aria-label="Cari staf" data-pst="cari">'
        + '<div id="pstDaftar">' + n.daftar.map(function (x) {
          var s = normSkor(x.dariStaf), d = normSkor(x.dariDriver), nl = function (t, v) { return '<span><b>' + (v.nilai == null ? '–' : ang(v.nilai, 1)) + '</b>' + t + ' (' + ang(v.n, 0) + ')</span>'; };
          return '<div class="pstOrg" data-cari="' + esc(String((x.nama || '') + ' ' + (x.jabatan || '')).toLowerCase()) + '">' + W.foto(x.nama) + '<div class="tx"><b>' + esc(x.nama || '') + '</b><small>' + esc(x.jabatan || '') + '</small></div><div class="nl">' + nl('staf', s) + nl('driver', d) + '</div></div>';
        }).join('') + '</div>');
    }
    h += ket('Nilai di bawah 4,0 tidak mengurangi poin. Nilai staf tampil kalau minimal 5 penilai, nilai driver minimal 10 penilai.');
    lapis('Nilai rekan kerja', sub, h);
  }
  function butir(x) { var v = x.nilai != null ? x.nilai : x.rata; return '<div class="pstButir"><div><span>' + esc(x.nm || x.label || x.id || '') + '</span><b>' + (v == null ? '–' : ang(v, 1)) + '</b></div>' + (v == null ? '' : W.meter({ persen: Number(v) / 5 * 100 })) + '</div>'; }
  function saring(ev) {
    var t = ev.target; if (!t || t.getAttribute('data-pst') !== 'cari') return; var q = String(t.value || '').toLowerCase().trim(); /* hanya membaca value, tidak mengubahnya */
    [].forEach.call(lapisEl.querySelectorAll('#pstDaftar .pstOrg'), function (el) { el.style.display = !q || el.getAttribute('data-cari').indexOf(q) >= 0 ? '' : 'none'; });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-pst]'); if (!b || !lapisEl || !lapisEl.contains(b)) return; var n = b.getAttribute('data-pst');
    if (n === 'tutup') { if (R && R.bunyi) R.bunyi('tutup'); tutup(); return; }
    if (n === 'ulangNilai') { NIL = null; bukaNilai(); }
  }
  /* tombol "Coba lagi" di kotak (di dalam layar Poin WHL milik poin.js) */
  document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('#pstSlot [data-pst="ulang"]'); if (!b) return; DATA = null; isiSlot(); muat(true).catch(function (e) { roti(e.message); }); });

  /** pintu dari WHL_POIN.buka: true = aksi milik modul ini */
  function buka(ke, ctx) { if (ke !== 'nilaiRekan') return false; bukaNilai(ctx); return true; }
  function boleh(S) { return !!(S && S.user && S.user.peran !== 'driver' && punya(FN.hasil)); }
  function lupakan() { DATA = null; NIL = null; KUR = null; JALAN = null; NIL_JALAN = null; KUR_JALAN = null; tutup(); }
  window.WHL_POIN_STAF = { slot: slot, buka: buka, boleh: boleh, muat: muat, lupakan: lupakan, tutup: tutup, FN: FN, _uji: { normPoin: normPoin, normHasil: normHasil, isiHtml: isiHtml } };
})();
