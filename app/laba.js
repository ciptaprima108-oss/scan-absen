/* WHL App — LABA UNIT / HASIL HAULING khusus PIMPINAN (laba-pimpinan-15nov, Vanesa 15 Nov 2026).
 * Reza: pimpinan (mis. Pak Fanza) lihat Laba Unit langsung di App. Web app Laba Unit tetap "Hanya saya"; angka dihitung server DASHBOARD
 * (LabaPusat.gs = logika web app Laba Unit yang sama) dan dikirim jadi lewat api pusat:
 *   pusatLabaUnit [token, dari 'yyyy-mm-dd', sampai, armada 'SEMUA'|'TRINTIN WHL'|..., paksa] -> {ok, total, armadaSub, rute, units, memo, konfig, ...}
 * Hak: menu cuma tampil untuk peran pimpinan / penuh; server juga menolak peran lain (bukan cuma disembunyikan).
 * Layar asli app (bukan iframe), ikut tema terang/gelap (variabel CSS app). Angka tidak disimpan di HP (cuma di memori selama app terbuka).
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, W = window.WHL_3D;
  var PERAN = ['pimpinan', 'penuh'];
  var NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var CTX = null, lapisEl = null, H = null, galat = '', memuat = false, urutan = 0, saring = 'semua', UNIT = '', KLIK = null, aturBuka = false;
  var P = { dari: '', sampai: '', armada: 'SEMUA', cepat: 'bulanIni' };
  var SIMPAN = {}; // hasil per periode selama app terbuka (bukan di penyimpanan HP)

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi(); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function hariIni() { var d = new Date(Date.now() + (7 * 60 + new Date().getTimezoneOffset()) * 60000), p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function akhirBulan(m) { return m + '-' + ('0' + new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate()).slice(-2); }
  function bulanLalu(m) { var y = +m.slice(0, 4), b = +m.slice(5, 7) - 1; if (b < 1) { b = 12; y--; } return y + '-' + ('0' + b).slice(-2); }
  function tglID(t) { if (!t) return ''; return (+t.slice(8, 10)) + ' ' + NB[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4); }
  function periodeTeks(a, b) { if (a === b) return tglID(a); if (a.slice(0, 7) === b.slice(0, 7)) return (+a.slice(8)) + '–' + tglID(b); return tglID(a) + ' – ' + tglID(b); }
  function num(n, d) { return (Number(n) || 0).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '−' : '') + 'Rp ' + Math.abs(n).toLocaleString('id-ID'); }
  function pendek(n) { n = Number(n) || 0; var a = Math.abs(n), s = n < 0 ? '−' : ''; if (a >= 1e9) return s + (a / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M'; if (a >= 1e6) return s + (a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'; return s + Math.round(a).toLocaleString('id-ID'); }
  function persen(x) { return x == null || !isFinite(x) ? '–' : (x * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%'; }
  function mtb() { var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); return !!(s && s.kode === 'MTB'); } /* laba-mtb-20des */
  function namaArmada(a) { if (/^[A-Z][A-Z\-]{1,5}$/.test(String(a)) && String(a) !== 'SEMUA') return String(a); /* laba-mtb-20des: CPS, F-CPS, BTJ, SLT, DIAS apa adanya */ return a === 'SEMUA' ? 'Semua' : String(a).split(' ').map(function (w, i) { return i === 0 ? w.charAt(0) + w.slice(1).toLowerCase() : w; }).join(' '); }

  function serverPunya() { var X = API.Pusat; return !(X.dikenal && X.dikenal()) || X.punya('pusatLabaUnit'); }
  function boleh(S) { S = S || sesi(); if (S && S.user && typeof S.user.laba === 'boolean') return S.user.laba && serverPunya(); /* laba-mtb-20des: daftar akses dari server (MURATARA) */ return !!(S && S.user && PERAN.indexOf(S.user.peran) >= 0) && serverPunya(); }

  /* ---------- gaya (khusus layar ini, ikut variabel tema app) ---------- */
  function pasangGaya() {
    if (document.getElementById('lbuGaya')) return;
    var st = document.createElement('style'); st.id = 'lbuGaya';
    st.textContent = '.lbuLapis .lbuPutar .w3-ik{animation:lbuPutar 1s linear infinite}@keyframes lbuPutar{to{transform:rotate(360deg)}}html.hemat .lbuPutar .w3-ik,html.diam .lbuPutar .w3-ik{animation:none}.lbuLapis .w3-isi.redup{opacity:.55}'
      + '.lbuPer{font-size:14px;line-height:1.45;color:var(--w3-rd);font-weight:600;margin:0 4px 14px}.lbuPer b{color:var(--w3-tk)}.lbuJ{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:22px 4px 10px;font-size:17px;font-weight:800}.lbuJ small{font-size:13px;font-weight:700;color:var(--w3-rd)}.lbuDl{font-size:17px;font-weight:800;margin:0 0 12px}'
      + '.lbuStat{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:14px;text-align:center}.lbuStat div{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border-radius:18px;padding:12px 4px;min-width:0;box-shadow:var(--w3-timbul)}.lbuStat b{display:block;font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-.4px}.lbuStat small{font-size:12px;font-weight:700;color:var(--w3-rd)}'
      + '.lbuMin,.lbuStat .lbuMin b{color:#b01c1c}.lbuPlus{color:#0b7038}html[data-tema="gelap"] .lbuMin,html[data-tema="gelap"] .lbuStat .lbuMin b{color:#ff9d92}html[data-tema="gelap"] .lbuPlus{color:#7fe3a8}'
      + '.lbuR{padding:12px 0;border-top:1px solid var(--w3-gr)}.lbuR:first-of-type{border-top:0;padding-top:0}.lbuR .a{display:flex;justify-content:space-between;gap:10px;font-weight:800;font-size:15px;margin-bottom:7px}.lbuR .a b{font-variant-numeric:tabular-nums;white-space:nowrap}.lbuR small{display:block;font-size:13px;line-height:1.4;color:var(--w3-rd);font-weight:600;margin-top:7px}'
      + '.lbuKn{text-align:right;flex:none;font-variant-numeric:tabular-nums}.lbuKn b{display:block;font-size:16px;font-weight:800;white-space:nowrap}.lbuKn small{display:block;font-size:12.5px;color:var(--w3-rd);font-weight:700}.lbuNo{width:38px;height:38px;flex:none;border-radius:13px;display:grid;place-items:center;font-weight:800;font-size:15px;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 3px 0 var(--w3-u3)}.lbuNo.lbuR2{background:linear-gradient(180deg,#e2604f,#b01c1c);box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 3px 0 #7d1010}'
      + '.lbuKaki{font-size:13px;line-height:1.55;color:var(--w3-rd);font-weight:500}.lbuKaki b{color:var(--w3-tk)}.lbuDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px}.lbuLapis input[type=date].w3-isian{-webkit-appearance:none;appearance:none;line-height:1.5;text-align:left;padding:12px 10px}.lbuAtur .w3-utama{width:100%;margin-top:14px}@media(min-width:900px){.lbuGrid{display:grid;grid-template-columns:1fr 1fr;gap:0 16px;align-items:start}}';
    document.head.appendChild(st);
  }

  /* ---------- lapis (layar penuh; tombol Back HP menekan tombol Kembali lewat data-w3-kembali) ---------- */
  /** gambar ulang layar. nama sama = tempat gulir tetap; tingkat naik = gerak maju, turun = mundur; arahTab +1/-1 = putar isi tab */
  function pasang(d, nama, tingkat, h, dari, arahTab) {
    var g = d.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, L = d._lay, fn = function () { d.innerHTML = h; };
    if (!L) fn(); else if (arahTab) W.pindahTab(d, fn, arahTab); else W.ganti(d, fn, { arah: L.n === nama || L.t === tingkat ? 'diam' : tingkat > L.t ? 'maju' : 'mundur', dari: dari });
    g = d.querySelector('.w3-gulir'); if (g && L && L.n === nama) g.scrollTop = y; else if (g && L && L.t === 9) g.scrollTop = 0;
    d._lay = { n: nama, t: tingkat }; W.paralaks(d);
  }
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      pasangGaya();
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis lbuLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik);
    }
    var dari = KLIK, u = UNIT && H ? (H.units || []).filter(function (x) { return x.l === UNIT; })[0] : null, T = H && H.total, o = { kembali: 'data-l="kembali" data-w3-kembali' }; KLIK = null; if (!u) UNIT = '';
    if (u) {
      o.judul = u.l; o.kecil = namaArmada(u.grp); o.label = (u.rugi ? 'Rugi' : 'Laba bersih') + ' unit'; o.angkaHtml = W.rupiah(u.bersih); o.ketHtml = u.omzet ? 'Margin ' + esc(persen(u.margin)) : 'Tanpa pendapatan'; o.gambar = 'trukWhl'; o.ikon = 'truk';
      pasang(lapisEl, 'unit', 1, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi w3-naik">' + isiUnit(u) + '</main></div>', dari); return;
    }
    o.judul = 'Hasil hauling'; o.kecil = 'Khusus pimpinan'; o.gambar = 'laba'; o.ikon = 'laba'; o.label = T && T.bersih < 0 ? 'Rugi' : 'Laba bersih'; o.angkaHtml = T ? W.rupiah(T.bersih) : '<b>-</b>'; if (T) o.ketHtml = 'Margin ' + esc(persen(T.margin)) + ' dari pendapatan ' + esc(pendek(T.omzet));
    o.kananHtml = '<button type="button" class="w3-bulat' + (memuat ? ' lbuPutar' : '') + '" data-l="segar" aria-label="Muat ulang data">' + W.ikon('segar') + '</button>';
    pasang(lapisEl, 'utama', 0, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi w3-naik' + (memuat && H ? ' redup' : '') + '">' + isi() + '</main></div>', dari);
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); }

  function setCepat(c) {
    var t = hariIni(), m = (P.dari || t).slice(0, 7);
    if (c === 'bulanIni') { P.dari = t.slice(0, 8) + '01'; P.sampai = t; }
    else if (c === 'bulanLalu') { var b = bulanLalu(t.slice(0, 7)); P.dari = b + '-01'; P.sampai = akhirBulan(b); }
    else if (c === 'a') { P.dari = m + '-01'; P.sampai = m + '-15'; }
    else if (c === 'b') { P.dari = m + '-16'; P.sampai = akhirBulan(m); }
    P.cepat = c;
  }

  function buka(ctx) {
    CTX = ctx || CTX;
    if (!boleh()) { roti('Laba unit khusus pimpinan.'); return; }
    if (!P.dari) setCepat('bulanIni');
    UNIT = ''; aturBuka = false; lapis(); muat(false);
  }
  function kunci() { return P.dari + '|' + P.sampai + '|' + P.armada; }
  function muat(paksa) {
    var k = kunci(), saya = ++urutan;
    if (!paksa && SIMPAN[k] && Date.now() - SIMPAN[k].t < 10 * 60000) { H = SIMPAN[k].h; galat = ''; memuat = false; lapis(); return; }
    memuat = true; galat = ''; lapis();
    API.Pusat.labaUnit(sesi(), P.dari, P.sampai, P.armada, !!paksa).then(function (h) {
      if (saya !== urutan) return;
      memuat = false;
      if (h && h.login === false) { galat = 'Sesi habis. Keluar lalu masuk lagi.'; H = null; }
      else if (!h || !h.ok) { galat = (h && h.pesan) || 'Data laba belum bisa diambil.'; if (h && h.tolak) H = null; }
      else { H = h; P.dari = h.dari; P.sampai = h.sampai; P.armada = h.armada; SIMPAN[kunci()] = { t: Date.now(), h: h }; if (paksa) roti('Data terbaru dimuat'); }
      if (lapisEl) lapis();
    }, function (e) {
      if (saya !== urutan) return;
      memuat = false; galat = /tidak dikenal/i.test(String(e && e.message)) ? 'Server Pusat belum dipasang fitur Laba unit.' : String((e && e.message) || 'Gagal memuat.');
      if (lapisEl) lapis();
    });
  }

  /* ---------- isi layar ---------- */
  function kotak(h, j) { return '<div class="w3-kotak" data-w3u>' + (j ? '<h2 class="lbuDl">' + j + '</h2>' : '') + h + '</div>'; }
  function warna(n) { return n < 0 ? 'lbuMin' : 'lbuPlus'; }
  function kurang(n) { return '−' + rp(n).replace('−', ''); }
  /** ke mana pendapatan pergi. Untung: 4 bagian. Rugi: biaya lebih besar dari pendapatan, jadi yang digambar biayanya */
  function bagian(x, om) {
    var rugi = x.bersih < 0, L = [{ n: x.borongan, l: 'Borongan', warna: '#e8a224' }, { n: x.subsidi, l: 'Subsidi solar', warna: '#8b6cf0' }, { n: x.potJasa + x.potPool, l: 'Potongan', warna: '#7b8ba5' }];
    if (!rugi) L.push({ n: x.bersih, l: 'Laba', warna: '#17a06a' });
    L.forEach(function (b) { b.t = persen(b.n / om); });
    return W.donat(L, { tengah: pendek(rugi ? x.borongan + x.subsidi + x.potJasa + x.potPool : x.omzet), ket: rugi ? 'biaya' : 'pendapatan', judul: rugi ? 'Susunan biaya, persen dari pendapatan' : 'Pembagian pendapatan' })
      + (rugi ? '<div style="margin:14px 0 0">' + W.pesan('salah', 'Biaya melebihi pendapatan', 'Kurang ' + esc(rp(Math.abs(x.bersih))) + '. Persen di atas dibanding pendapatan.') + '</div>' : '');
  }
  function isi() {
    var h = '';
    var cepat = [['bulanIni', 'Bulan ini'], ['bulanLalu', 'Bulan lalu'], ['a', '1–15'], ['b', '16–akhir'], ['atur', 'Atur tanggal']];
    h += W.chip(cepat.map(function (c) { return { t: c[1], on: c[0] === 'atur' ? aturBuka : (!aturBuka && P.cepat === c[0]), attr: 'data-l="cepat:' + c[0] + '"' }; }));
    if (aturBuka) h += '<div class="w3-kotak lbuAtur"><div class="lbuDua"><div><label class="w3-label" for="lbuDari">Dari</label><input id="lbuDari" class="w3-isian" type="date" value="' + esc(P.dari) + '"></div>'
      + '<div><label class="w3-label" for="lbuSampai">Sampai</label><input id="lbuSampai" class="w3-isian" type="date" value="' + esc(P.sampai) + '"></div></div><button type="button" class="w3-utama" data-l="terapkan">Tampilkan</button></div>';
    var arm = (H && H.armadaList) || (mtb() ? ['CPS', 'F-CPS', 'BTJ', 'SLT', 'DIAS'] /* laba-mtb-20des */ : ['TRINTIN WHL', 'TRINTIN CPS', 'TRINTIN CPS 2', 'TRONTON']);
    h += W.chip(['SEMUA'].concat(arm).map(function (a) { return { t: namaArmada(a), on: P.armada === a, attr: 'data-l="armada:' + esc(a) + '"' }; }));
    h += '<div class="lbuPer"><b>' + esc(periodeTeks(P.dari, P.sampai)) + '</b>, tanggal bongkar' + (P.armada !== 'SEMUA' ? ', <b>' + esc(namaArmada(P.armada)) + '</b>' : '') + '</div>';

    if (galat && !H) return h + W.gagal({ judul: 'Hasil hauling belum bisa dibuka', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-l="ulang"' } });
    if (!H) return h + W.pesan('baik', 'Menghitung laba unit', 'Pertama kali bisa 20 sampai 40 detik, server membaca data DO dan nota.') + W.memuat(3);
    if (galat) h += W.pesan('awas', galat, 'Angka di bawah dari muatan sebelumnya.');

    var T = H.total, om = Math.max(T.omzet, 1), K = H.konfig || {};
    h += '<div class="lbuStat" data-w3u><div><b>' + num(T.unit) + '</b><small>unit</small></div><div><b>' + num(T.rit) + '</b><small>rit</small></div><div><b>' + esc(pendek(T.ton)) + '</b><small>ton</small></div><div class="' + (T.rugi ? 'lbuMin' : '') + '"><b>' + num(T.rugi) + '</b><small>unit rugi</small></div></div><div class="lbuGrid">';
    if (T.omzet > 0) h += kotak(bagian(T, om), T.bersih < 0 ? 'Susunan biaya' : 'Pembagian pendapatan');
    h += kotak('<div class="w3-struk">' + baris('Pendapatan (omzet)', rp(T.omzet), num(T.ton, 2) + ' ton bongkar × tarif per rute')
      + baris('Borongan sopir', kurang(T.borongan), H.mtb ? H.mtb.borTeks : 'aktual DO / TRIP') /* laba-mtb-20des */
      + (H.mtb && !T.subsidi ? '' : baris('Subsidi solar', kurang(T.subsidi), num(T.solarL) + ' L standar × Rp ' + num(K.subsidiPerL || 0))) /* laba-mtb-20des: MURATARA tanpa subsidi solar */
      + baris('Potongan ' + num((K.potJasa || 0) * 100) + '% ban + sparepart + jasa', kurang(T.potJasa), '')
      + baris('Potongan ' + num((K.potPool || 0) * 100) + '% kas pool', kurang(T.potPool), '')
      + baris('Total biaya', rp(T.biaya), persen(T.biaya / om) + ' dari pendapatan') + jumlah(T.bersih) + '</div>', 'Rincian biaya');

    if (P.armada === 'SEMUA' && (H.armadaSub || []).length > 1) {
      h += kotak(W.kolom(H.armadaSub.map(function (g) { return { n: Math.max(0, g.bersih), l: namaArmada(g.nama).replace(/^Trintin /, ''), t: pendek(g.bersih) }; }), 'Laba bersih per armada') + H.armadaSub.map(function (g) {
        return '<div class="lbuR"><div class="a"><span>' + esc(namaArmada(g.nama)) + '</span><b class="' + (g.bersih < 0 ? 'lbuMin' : '') + '">' + esc(pendek(g.bersih)) + '</b></div><small>' + num(g.unit) + ' unit · ' + num(g.rit) + ' rit · margin ' + esc(persen(g.margin)) + (g.rugi ? ' · ' + g.rugi + ' rugi' : '') + '</small></div>';
      }).join(''), 'Laba per armada');
    }
    if ((H.rute || []).length) {
      var mr = Math.max.apply(null, H.rute.map(function (z) { return Math.abs(Number(z.bersih) || 0); }).concat([1]));
      h += kotak(H.rute.map(function (z) {
        return '<div class="lbuR"><div class="a"><span>' + esc(z.rute) + '</span><b class="' + (z.bersih < 0 ? 'lbuMin' : '') + '">' + esc(pendek(z.bersih)) + '</b></div>' + W.meter({ persen: Math.abs(z.bersih) / mr * 100, warna: z.bersih < 0 ? '#c93a2c' : '' }) + '<small>Pendapatan ' + esc(pendek(z.omzet)) + ' · ' + num(z.rit) + ' rit · ' + num(z.ton, 1) + ' t · ' + (z.tarif ? 'Rp ' + num(z.tarif) + '/t' : 'tarif belum ada') + '</small></div>';
      }).join(''), 'Laba per rute');
    }
    h += '</div>';

    h += bulanan(); /* laba-mtb-20des: rekap laba per bulan */
    var U = H.units || [], rugi = U.filter(function (u) { return u.rugi; });
    h += '<div class="lbuJ"><span>Per unit</span><small>laba tertinggi dulu</small></div>' + W.tab([{ t: 'Semua', n: U.length || '', attr: 'data-l="saring:semua"' }, { t: 'Rugi', n: rugi.length || '', attr: 'data-l="saring:rugi"' }], saring === 'rugi' ? 1 : 0);
    var L = saring === 'rugi' ? rugi : U;
    if (!L.length) h += W.kosong({ gambar: 'trukWhl', ikon: 'truk', judul: U.length ? 'Tidak ada unit rugi' : 'Belum ada ritase', ket: 'di periode ini' });
    h += '<div class="w3-kisi">' + L.map(function (u) { return kartuUnit(u, U.indexOf(u) + 1); }).join('') + '</div>';

    var M = H.memo || {};
    h += '<div class="w3-kotak lbuKaki" style="margin-top:18px">Data ritase sampai <b>' + esc(tglID(H.dataSampai)) + '</b>' + (P.sampai > H.dataSampai ? ' (periode melewati data terakhir)' : '') + ', dihitung server ' + esc(String(H.diambil || '').slice(11) || '-') + ' WIB' + (H.dariCache ? ' (simpanan ≤30 menit, tekan tombol muat ulang di atas untuk data terbaru)' : '') + '.<br><br>'
      + 'Rumus sama dengan web app Laba Unit: pendapatan = ton bongkar × tarif flat per rute ('
      + Object.keys(K.tarif || {}).map(function (k) { return esc(k) + ' Rp ' + num(K.tarif[k]); }).join(', ') + '); laba = pendapatan − borongan sopir − subsidi solar − potongan ' + num((K.potJasa || 0) * 100) + '% − ' + num((K.potPool || 0) * 100) + '%.'
      + '<br><br>Info (bukan pengurang): nota jasa aktual unit jalan ' + esc(pendek(T.jasaAktual)) + ', unit tanpa ritase ' + esc(pendek(M.jasaUnitLain || 0)) + ', kas site ' + esc(pendek(M.kasSite || 0)) + '.' + (H.mtb ? '<br><br>' + esc(H.mtb.catatan) : '') /* laba-mtb-20des */ + '</div>';
    return h;
  }
  /* laba-mtb-20des: rekap laba per bulan (total, ikut filter kelompok) + per unit. Server: H.bulanan {bulan:[...], unit:{L:[[ym,rit,ton,omzet,borongan,subsidi,potJasa,potPool,bersih,jasaAktual]]}} */
  /* Reza: >= 1 M tampil "Rp 1,55 M", di bawahnya "Rp 645 jt" */
  function rpPendek(n) { n = Math.round(Number(n) || 0); var a = Math.abs(n), s = n < 0 ? '−' : ''; if (a >= 1e9) return s + 'Rp ' + (a / 1e9).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' M'; if (a >= 1e6) return s + 'Rp ' + Math.round(a / 1e6).toLocaleString('id-ID') + ' jt'; return s + 'Rp ' + a.toLocaleString('id-ID'); }
  function kurangP(n) { return '−' + rpPendek(n).replace('−', ''); }
  function namaBulan(ym) { return NB[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); }
  function bulanan() {
    var B = (H && H.bulanan && H.bulanan.bulan) || []; if (!B.length) return '';
    var h = kotak(W.kolom(B.map(function (b) { return { n: Math.max(0, b.bersih), l: NB[+b.ym.slice(5, 7) - 1].slice(0, 3), t: rpPendek(b.bersih).replace('Rp ', '') }; }), 'Laba bersih per bulan') + B.slice().reverse().map(function (b) {
      return '<div class="lbuR"><div class="a"><span>' + esc(namaBulan(b.ym)) + (b.lambat ? ' <small style="display:inline;margin:0">s/d ' + esc(tglID(b.lambat)) + '</small>' : '') + '</span><b class="' + warna(b.bersih) + '">' + esc(rpPendek(b.bersih)) + '</b></div>'
        + '<div class="w3-struk">' + baris('Pendapatan', rpPendek(b.omzet), num(b.rit) + ' rit · ' + num(b.ton, 2) + ' ton · ' + num(b.unit) + ' unit') + baris('Borongan sopir', kurangP(b.borongan), '') + (b.subsidi ? baris('Subsidi solar', kurangP(b.subsidi), num(b.solarL) + ' L') : '')
        + baris('Potongan ban + sparepart + jasa', kurangP(b.potJasa), '') + baris('Potongan kas pool', kurangP(b.potPool), '') + baris('Total biaya', rpPendek(b.biaya), 'margin ' + persen(b.margin) + (b.rugi ? ' · ' + b.rugi + ' unit rugi' : '')) + '</div>'
        + '<small>Info nota aktual (bukan pengurang): Jasa CPS ' + esc(rpPendek(b.jasaAktual)) + (P.armada === 'SEMUA' ? ' · Kas WHL ' + esc(rpPendek(b.kasAktual)) : '') + '</small></div>';
    }).join(''), 'Laba per bulan');
    return h;
  }
  function bulananUnit(u) {
    var L = (H && H.bulanan && H.bulanan.unit && H.bulanan.unit[u.l]) || []; if (!L.length) return '';
    return kotak(L.slice().reverse().map(function (r) { return '<div class="lbuR"><div class="a"><span>' + esc(namaBulan(r[0])) + '</span><b class="' + warna(r[8]) + '">' + esc(rpPendek(r[8])) + '</b></div><small>' + num(r[1]) + ' rit · ' + num(r[2], 1) + ' t · pendapatan ' + esc(rpPendek(r[3])) + ' · borongan ' + esc(rpPendek(r[4])) + (r[5] ? ' · solar ' + esc(rpPendek(r[5])) : '') + ' · potongan ' + esc(rpPendek(r[6] + r[7])) + (r[9] ? ' · nota jasa ' + esc(rpPendek(r[9])) : '') + '</small></div>'; }).join(''), 'Laba per bulan unit ini');
  }
  function baris(a, b, k) { return '<div class="rinc tetap"><span>' + esc(a) + (k ? '<small style="display:block;font-size:12.5px;line-height:1.35">' + esc(k) + '</small>' : '') + '</span><b style="white-space:nowrap">' + esc(b) + '</b></div>'; }
  function jumlah(n) { return '<div class="jml"><span>' + (n < 0 ? 'Rugi' : 'Laba bersih') + '</span><b class="' + warna(n) + '">' + esc(rp(n)) + '</b></div>'; }
  function kartuUnit(u, no) {
    return '<button type="button" class="w3-baris" data-w3u data-l="unit:' + esc(u.l) + '"><span class="lbuNo' + (u.rugi ? ' lbuR2' : '') + '">' + no + '</span><span class="tx"><b>' + esc(u.l) + '</b><small>' + esc(namaArmada(u.grp)) + ' · ' + num(u.rit) + ' rit · ' + num(u.ton, 1) + ' t · ' + num(u.hk) + ' hari</small></span>'
      + '<span class="lbuKn"><b class="' + (u.rugi ? 'lbuMin' : 'lbuPlus') + '">' + esc(pendek(u.bersih)) + '</b><small>' + (u.rugi ? 'Rugi · ' : '') + (u.omzet ? esc(persen(u.margin)) : 'tanpa pendapatan') + '</small></span></button>';
  }
  function isiUnit(u) {
    var R2 = (u.rute || []), mt = Math.max.apply(null, R2.map(function (r) { return Number(r[1]) || 0; }).concat([1]));
    return '<div class="lbuPer"><b>' + esc(periodeTeks(P.dari, P.sampai)) + '</b></div><div class="lbuStat" data-w3u style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><b>' + num(u.rit) + '</b><small>rit</small></div><div><b>' + num(u.ton, 1) + '</b><small>ton</small></div><div><b>' + num(u.hk) + '</b><small>hari jalan</small></div></div><div class="lbuGrid">'
      + (u.omzet > 0 ? kotak(bagian(u, u.omzet), u.bersih < 0 ? 'Susunan biaya' : 'Pembagian pendapatan') : '')
      + kotak('<div class="w3-struk">' + baris('Pendapatan', rp(u.omzet), '') + baris('Borongan sopir', rp(-u.borongan), '') + (H.mtb && !u.subsidi ? '' : baris('Subsidi solar', rp(-u.subsidi), num(u.solarL) + ' L standar')) /* laba-mtb-20des */
        + baris('Potongan ban + sparepart + jasa', rp(-u.potJasa), '') + baris('Potongan kas pool', rp(-u.potPool), '') + jumlah(u.bersih) + '</div>', 'Rincian')
      + (R2.length ? kotak(R2.map(function (r) { return '<div class="lbuR"><div class="a"><span>' + esc(r[0]) + '</span><b>' + num(r[1]) + ' rit</b></div>' + W.meter({ persen: (Number(r[1]) || 0) / mt * 100 }) + '<small>' + num(r[2], 1) + ' ton</small></div>'; }).join(''), 'Rute yang dijalani') : '')
      + bulananUnit(u) /* laba-mtb-20des */
      + kotak('<div class="w3-struk">' + baris('Nota jasa aktual', rp(u.jasaAktual), 'info saja, sudah diwakili potongan') + (u.nopol ? baris('Nopol', u.nopol, '') : '') + '</div>') + '</div>';
  }

  function klik(ev) {
    var b = ev.target.closest('[data-l]'); if (!b || !lapisEl || !lapisEl.contains(b)) return;
    var n = b.getAttribute('data-l');
    if (n === 'kembali') { kembali(); return; }
    if (n === 'segar') { if (!memuat) muat(true); return; }
    if (n === 'ulang') { muat(false); return; }
    if (n.indexOf('cepat:') === 0) {
      var c = n.slice(6);
      if (c === 'atur') { aturBuka = !aturBuka; lapis(); return; }
      aturBuka = false; setCepat(c); UNIT = ''; muat(false); if (R.getar) R.getar(); return;
    }
    if (n === 'terapkan') {
      var d = (document.getElementById('lbuDari') || {}).value || '', s = (document.getElementById('lbuSampai') || {}).value || '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{4}-\d{2}-\d{2}$/.test(s)) { roti('Isi tanggal dari & sampai dulu.'); return; }
      if (d > s) { var t = d; d = s; s = t; }
      P.dari = d; P.sampai = s; P.cepat = 'atur'; aturBuka = false; UNIT = ''; muat(false); return;
    }
    if (n.indexOf('armada:') === 0) { P.armada = n.slice(7); UNIT = ''; muat(false); if (R.getar) R.getar(); return; }
    if (n.indexOf('saring:') === 0) { saring = n.slice(7); lapis(); return; }
    if (n.indexOf('unit:') === 0) { UNIT = n.slice(5); KLIK = b; lapis(); return; }
  }
  /** untuk tombol Back HP */
  function kembali() { if (!lapisEl) return false; if (UNIT) { UNIT = ''; lapis(); return true; } tutup(); return true; }
  /* keluar akun: buang angka dari memori */
  function lupakan() { SIMPAN = {}; H = null; galat = ''; P = { dari: '', sampai: '', armada: 'SEMUA', cepat: 'bulanIni' }; if (lapisEl) tutup(); }
  window.WHL_LABA = { boleh: boleh, buka: buka, kembali: kembali, lupakan: lupakan };
})();
