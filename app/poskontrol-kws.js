/* WHL App — 🧾 KWITANSI STORING di menu Pos Kontrol (storing-aktif-cetak-4des, Posko 4 Des 2026).
 * Reza 4 Des: "kenapa tiket storing itu malah yg sudah selesai yg dicetak, munculkan yg lg aktif saja,
 *              sama di pos kontrol app whl kenapa belum ada"
 * Tab bawaan = 🔧 SEDANG AKTIF (mekanik sudah ditunjuk / berangkat / pending). ✅ Selesai = tiket selesai yang belum punya
 * kwitansi (kwitansi susulan). 📊 Rekap 30 hari = lihat / cetak ulang (SALINAN) / batalkan.
 * Centang 1 atau beberapa tiket -> BUAT KWITANSI (tekan 2x) -> pratinjau -> 🖨️ Cetak (dialog cetak HP/tablet/laptop),
 * ⬇️ Unduh / 📤 Bagikan berkas, atau 🖥️ halaman lama (printer dot matrix di komputer).
 * Server = DASHBOARD PkAppKwitansi.gs (aksi pkk* lewat pusatPosKontrol). Tidak tergantung saklar tahap B (PK_APP_SETARA).
 * Hak dicek server (pimpinan / pengawas / admin). Tanpa alert/confirm/prompt.
 */
(function () {
  'use strict';
  var A = null, DT = {}, RK = null, NO_MUAT = 0;
  var ZONA_DEF = ['POOL', 'A', 'B', 'C', 'D'], KAT_DEF = ['RINGAN', 'ELEKTRIKAL RINGAN', 'SEDANG', 'ELEKTRIKAL BERAT', 'BERAT'];

  function e(s) { return A ? A.esc(s) : String(s == null ? '' : s); }
  function rp(n) { return 'Rp ' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function M() { var m = A && A.modal(); return m && m.jenis === 'kwDaftar' ? m : null; }
  function q(s) { var r = A && A.el(); return r ? r.querySelector(s) : null; }
  function segar() { if (M()) A.gambarModal(); }
  function kunciT(t) { return t.ar + '|' + t.id; }
  function asli() { try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (x) { return false; } }

  function pasangGaya() {
    if (document.getElementById('kwaGaya')) return;
    var st = document.createElement('style'); st.id = 'kwaGaya';
    st.textContent = [
      '.kwaTab{display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:6px;margin:10px 0}',
      '.kwaTab button{min-height:46px;border-radius:12px;border:1px solid var(--garis);background:var(--panel);color:var(--teks);font-weight:800;font-size:13px;line-height:1.15;padding:4px}',
      '.kwaTab button.on{background:var(--utama);border-color:var(--utama);color:#fff}.kwaTab button small{display:block;font-size:10.5px;font-weight:700;opacity:.8}',
      '.kwaT{display:grid;grid-template-columns:30px 1fr auto;gap:8px;align-items:start;width:100%;text-align:left;background:var(--panel);border:1.5px solid var(--garis);border-radius:16px;padding:11px 12px;margin-bottom:8px;color:var(--teks);font-size:13px;line-height:1.4;box-shadow:var(--bayang)}',
      '.kwaT.on{border-color:var(--utama);background:rgba(21,101,192,.07)}.kwaT.sudah{opacity:.75}',
      '.kwaT .ck{width:26px;height:26px;border-radius:8px;border:2px solid var(--garis);display:flex;align-items:center;justify-content:center;font-weight:900;color:#fff;font-size:16px}',
      '.kwaT.on .ck{background:var(--utama);border-color:var(--utama)}.kwaT .lb{font-weight:900;font-size:15px}',
      '.kwaT .rp{font-weight:900;white-space:nowrap;font-size:14px}.kwaT .rp.x{color:#dc2626;font-size:12px}.kwaT .rp.k{color:#d97706}',
      '.kwaT .mt{color:var(--redup);font-size:12px}.kwaBd{display:inline-block;font-size:11px;font-weight:800;border-radius:999px;padding:1px 8px;margin-left:4px;background:rgba(21,101,192,.13);color:var(--utama)}',
      '.kwaBd.pd{background:rgba(147,51,234,.14);color:#9333ea}.kwaBd.ok{background:rgba(22,163,74,.14);color:#15803d}',
      '.kwaKor{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px}.kwaKor .pkaIn{min-height:42px;font-size:14px}',
      '.kwaKecil{display:inline-block;margin:6px 6px 0 0;padding:7px 11px;border-radius:10px;border:1px solid var(--garis);background:var(--panel2,var(--panel));color:var(--teks);font-weight:800;font-size:12.5px}',
      '.kwaPre{background:#fff;color:#000;font:10.5px/1.25 "Courier New",Courier,monospace;white-space:pre;overflow:auto;padding:10px;border-radius:12px;border:1px solid var(--garis);max-height:46vh}',
      '.kwaDua{display:grid;grid-template-columns:1fr 1fr;gap:8px}.kwaDua .pkaTombol{margin-top:8px;font-size:14.5px;min-height:50px}',
      '.kwaRk{background:var(--panel);border:1px solid var(--garis);border-radius:14px;padding:10px 12px;margin-bottom:8px;font-size:12.5px;line-height:1.45}.kwaRk.batal{opacity:.55}.kwaRk .h{display:flex;justify-content:space-between;font-weight:900;font-size:14px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- muat data ---------- */
  function muat(status) {
    var m = M(), no = ++NO_MUAT; DT[status] = null;
    A.panggil('pkkDaftar', { status: status }, 60000).then(function (h) {
      if (no !== NO_MUAT && DT[status]) return;
      DT[status] = h || { ok: false, pesan: 'Balasan kosong.' }; if (M() === m) segar();
    }, function (x) { DT[status] = { ok: false, pesan: ((x && x.message) || 'Tidak ada sinyal.') }; if (M() === m) segar(); });
  }
  function muatRekap() {
    var m = M(); RK = null;
    A.panggil('pkkRekap', {}, 60000).then(function (h) { RK = h || { ok: false }; if (M() === m) segar(); }, function (x) { RK = { ok: false, pesan: (x && x.message) || 'Tidak ada sinyal.' }; if (M() === m) segar(); });
  }
  function buka() {
    pasangGaya(); DT = {}; RK = null;
    A.bukaModal('kwDaftar', null, { tab: 'aktif', cek: {}, kor: {}, korBuka: {}, alasan: '', penerima: '', lihat: null, kw: null, batalNo: '', batalAl: '', kertas: 'otomatis' });
    muat('aktif');
  }

  /* ---------- tarif di layar (server tetap menghitung ulang) ---------- */
  function tarifOf(t, m) {
    var d = DT[m.tab] || {}, k = m.kor[kunciT(t)] || {}, z = k.zona || t.zona, kat = k.kategori || t.kategori;
    var kl = (d.kelas || {})[kat], v = kl && d.tarif && d.tarif[kl] ? d.tarif[kl][z] : null;
    return { zona: z, kategori: kat, tarif: v == null ? null : Number(v), koreksi: !!((k.zona && t.zona && k.zona !== t.zona) || (k.kategori && t.kategori && k.kategori !== t.kategori)) };
  }
  function terpilih(m) { var d = DT[m.tab]; return ((d && d.tiket) || []).filter(function (t) { return m.cek[kunciT(t)] && !t.no; }); }

  /* ---------- html ---------- */
  function kepala(m) {
    var a = DT.aktif && DT.aktif.ok ? ' (' + DT.aktif.tiket.length + ')' : '';
    var d3 = DT[m.tab] || {}, L3 = d3.tiket || [], a3 = A.kepala3 ? (m.lihat ? A.kepala3({ judul: 'Kwitansi storing', kecil: (m.kw || {}).penerima || 'Pos Kontrol', label: 'Total', angka: m.kw && m.kw.total != null ? rp(m.kw.total) : 'Memuat', ket: (m.kw || {}).no || '' }) : m.tab === 'rekap' ? (RK && RK.ok ? A.kepala3({ label: 'Total 30 hari', angka: rp(RK.total), ket: RK.jumlahKwitansi + ' kwitansi · ' + RK.jumlahTiket + ' tiket' }) : '') : d3.ok ? A.kepala3({ label: m.tab === 'aktif' ? 'Storing sedang aktif' : 'Belum punya kwitansi', angka: String(m.tab === 'aktif' ? L3.length : L3.filter(function (t) { return !t.no; }).length), ket: 'tiket storing' }) : '') : ''; /* gaya-a-15des */
    return a3 + '<h3>🧾 Kwitansi storing<button type="button" class="tutupX" data-p="tutupModal" aria-label="Tutup">✕</button></h3>'
      + '<div class="kwaTab"><button type="button" data-p="kwaTab:aktif" class="' + (m.tab === 'aktif' ? 'on' : '') + '">🔧 Sedang aktif' + a + '<small>mekanik berangkat</small></button>'
      + '<button type="button" data-p="kwaTab:selesai" class="' + (m.tab === 'selesai' ? 'on' : '') + '">✅ Selesai<small>kwitansi susulan</small></button>'
      + '<button type="button" data-p="kwaTab:rekap" class="' + (m.tab === 'rekap' ? 'on' : '') + '">📊 Rekap<small>cetak ulang</small></button></div>';
  }
  function htmlLihat(m) {
    var k = m.kw || {}, c = m.lihat || {}, h = kepala(m);
    var sal = Number(c.salinanKe) > 0 || Number(k.cetak) > 0;
    h += '<div class="pkaPita br">🧾 <b>' + e(k.no) + '</b> · ' + rp(k.total) + (k.penerima ? ' · penerima ' + e(k.penerima) : '') + '<br>'
      + (m.sudahCetak ? '✅ Dikirim ke pencetak (' + (Number(c.salinanKe) > 0 ? 'SALINAN ke-' + (Number(c.salinanKe) + 1) : 'ASLI') + ').' : (Number(k.cetak) > 0 ? 'Sudah dicetak ' + k.cetak + 'x — cetak berikutnya bertanda SALINAN.' : 'Belum pernah dicetak — cetak pertama = ASLI.')) + '</div>';
    h += '<div class="kwaPre">' + e((c.halaman || []).join('\n\n- - - - - halaman berikut - - - - -\n\n')) + '</div>';
    h += '<div class="pkaLbl">Kertas</div><div class="pkaChips">' + [['otomatis', 'Otomatis'], ['setengah', '9,5 x 5,5 in'], ['penuh', '9,5 x 11 in']].map(function (x) { return '<button type="button" data-p="kwaKertas:' + x[0] + '" class="' + (m.kertas === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    h += '<button type="button" class="pkaTombol" data-p="kwaCetak">🖨️ ' + (sal ? 'Cetak (SALINAN)' : 'Cetak kwitansi') + '</button>';
    h += '<div class="kwaDua"><button type="button" class="pkaTombol abu" data-p="kwaUnduh">⬇️ Unduh berkas</button><button type="button" class="pkaTombol abu" data-p="kwaBagi">📤 Bagikan</button></div>';
    h += '<button type="button" class="pkaTombol abu" data-p="lamaKws">🖥️ Cetak di komputer (printer dot matrix, halaman lama)</button>';
    h += '<button type="button" class="pkaTombol abu" data-p="kwaKembali">‹ Kembali ke daftar</button>';
    if (asli()) h += '<div class="sb" style="margin-top:8px">Di aplikasi HP, tombol Cetak menyimpan kwitansi lalu membuka Bagikan (kirim ke printer / WA / laptop).</div>';
    return h + '<div class="pkaMsg"></div>';
  }
  function htmlRekap(m) {
    var h = kepala(m);
    if (!RK) return h + '<div class="pkaKosong"><span class="putar"></span> Memuat rekap…</div><div class="pkaMsg"></div>';
    if (!RK.ok) return h + '<div class="pkaPita mrh">⚠️ ' + e(RK.pesan || 'Gagal memuat.') + '</div><button type="button" class="pkaTombol abu" data-p="kwaTab:rekap">Coba lagi</button><div class="pkaMsg"></div>';
    h += '<div class="pkaBox">' + A.baris('Kwitansi aktif 30 hari', String(RK.jumlahKwitansi)) + A.baris('Tiket', String(RK.jumlahTiket)) + A.baris('Total', rp(RK.total)) + '</div>';
    h += (RK.daftar || []).length ? RK.daftar.map(function (k) {
      var batal = /BATAL/i.test(k.status);
      return '<div class="kwaRk' + (batal ? ' batal' : '') + '"><div class="h"><span>' + e(k.no) + '</span><span>' + rp(k.total) + '</span></div>'
        + e(k.tanggal) + ' · ' + k.baris.length + ' tiket: ' + e(k.baris.map(function (b) { return A.lbPendek(b.lb); }).join(', ')) + '<br>👷 ' + e(k.tim || '-')
        + '<br>' + (batal ? '❌ BATAL: ' + e(k.alasanBatal || '') : 'dibuat ' + e(k.oleh || '-') + ' · dicetak ' + k.cetak + 'x')
        + (batal ? '' : '<br><button type="button" class="kwaKecil" data-p="kwaLihat:' + e(k.no) + '">🖨️ Lihat / cetak</button><button type="button" class="kwaKecil" data-p="kwaBatal:' + e(k.no) + '">✖ Batalkan</button>')
        + (m.batalNo === k.no ? '<textarea class="pkaIn" id="kwaBtl" style="margin-top:8px" placeholder="alasan batal (wajib, min. 5 huruf)">' + e(m.batalAl || '') + '</textarea><button type="button" class="pkaTombol mrh" data-p="kwaBatalYa">❌ BATALKAN ' + e(k.no) + '</button>' : '')
        + '</div>';
    }).join('') : '<div class="pkaKosong">Belum ada kwitansi 30 hari terakhir.</div>';
    return h + '<div class="pkaMsg"></div>';
  }
  function kartu(t, m) {
    var k = kunciT(t), on = !!m.cek[k] && !t.no, tk = tarifOf(t, m), kor = m.kor[k] || {}, buka = on && (tk.tarif == null || m.korBuka[k]);
    var tf = t.no ? '<span class="rp">' + (t.tarif == null ? '' : rp(t.tarif)) + '</span>' : tk.tarif == null ? '<span class="rp x">perlu<br>zona/kategori</span>' : '<span class="rp' + (tk.koreksi ? ' k' : '') + '">' + rp(tk.tarif) + '</span>';
    var st = t.tahap === 'aktif' ? (t.pending ? '<span class="kwaBd pd">⏸ pending</span>' : '<span class="kwaBd">🔧 dikerjakan</span>') : '<span class="kwaBd ok">✅ selesai</span>';
    var h = '<div class="kwaT' + (on ? ' on' : '') + (t.no ? ' sudah' : '') + '"' + (t.no ? '' : ' data-p="kwaC:' + e(k) + '" role="button"') + '>'
      + '<span class="ck">' + (t.no ? '🧾' : on ? '✓' : '') + '</span><span><span class="lb">' + e(A.lbPendek(t.lb)) + '</span>' + (t.ar === 'TRONTON' ? ' <small>TRONTON</small>' : '') + st
      + '<br>🔧 ' + e(t.bd || '-') + '<br><span class="mt">📍 ' + e(t.lokasi || '-') + (tk.zona ? ' · zona ' + e(tk.zona) : '') + ' · ' + e(tk.kategori || 'kategori ?')
      + '<br>👷 ' + e(t.tim || '-') + ' · 🕑 ' + e(t.jamBerangkat || '-') + (t.tahap === 'selesai' && t.jamSelesai ? ' → ' + e(t.jamSelesai) : '') + '</span>'
      + (t.no ? '<br><span class="kwaBd ok">sudah kwitansi ' + e(t.no) + '</span> <button type="button" class="kwaKecil" data-p="kwaLihat:' + e(t.no) + '">🖨️ Lihat / cetak</button>'
        : on && tk.tarif != null ? '<br><button type="button" class="kwaKecil" data-p="kwaKorBuka:' + e(k) + '">✏️ ' + (m.korBuka[k] ? 'Tutup koreksi' : 'Koreksi zona / kategori') + '</button>' : '')
      + '</span>' + tf;
    if (buka) {
      h += '<span class="kwaKor"><select class="pkaIn" data-kwz="' + e(k) + '"><option value="">zona: ' + e(t.zona || 'pilih') + '</option>' + (((DT[m.tab] || {}).zona || []).length ? DT[m.tab].zona : ZONA_DEF).map(function (z) { return '<option' + (kor.zona === z ? ' selected' : '') + '>' + e(z) + '</option>'; }).join('') + '</select>'
        + '<select class="pkaIn" data-kwk="' + e(k) + '"><option value="">kategori: ' + e(t.kategori || 'pilih') + '</option>' + KAT_DEF.map(function (z) { return '<option' + (kor.kategori === z ? ' selected' : '') + '>' + e(z) + '</option>'; }).join('') + '</select></span>';
    }
    return h + '</div>';
  }
  function htmlDaftar(m) {
    var h = kepala(m), d = DT[m.tab];
    if (!d) return h + '<div class="pkaKosong"><span class="putar"></span> Memuat tiket storing…</div><div class="pkaMsg"></div>';
    if (!d.ok) return h + '<div class="pkaPita mrh">⚠️ ' + e(d.pesan || 'Gagal memuat.') + '</div><button type="button" class="pkaTombol abu" data-p="kwaTab:' + m.tab + '">Coba lagi</button><div class="pkaMsg"></div>';
    if (!d.nyala) h += '<div class="pkaPita mrh">⚠️ Fitur kwitansi storing sedang dimatikan dari server (KWITANSI_STORING=MATI).</div>';
    h += m.tab === 'aktif'
      ? '<div class="sb">Tiket STORING yang mekaniknya <b>sedang berangkat / di lokasi</b> (' + (d.hari || 14) + ' hari terakhir). Centang 1 atau beberapa → 1 kwitansi → cetak.'
        + (d.menunggu ? '<br>⏳ ' + d.menunggu + ' tiket storing masih menunggu mekanik — tunjuk mekanik dulu, baru muncul di sini.' : '') + '</div>'
      : '<div class="sb">Tiket STORING yang sudah <b>selesai</b> dan <b>belum punya kwitansi</b> (' + e(d.dari) + ' s/d ' + e(d.sampai) + ').</div>';
    var L = d.tiket || [];
    h += L.length ? L.map(function (t) { return kartu(t, m); }).join('')
      : '<div class="pkaKosong">' + (m.tab === 'aktif' ? 'Tidak ada tiket storing yang sedang aktif.<br>Tiket yang sudah selesai ada di tab ✅ Selesai.' : 'Semua tiket storing selesai sudah punya kwitansi 👍') + '</div>';
    var P = terpilih(m), tot = 0, kurang = false, adaKor = false, tim = [];
    P.forEach(function (t) { var tk = tarifOf(t, m); if (tk.tarif == null) kurang = true; else tot += tk.tarif; if (tk.koreksi) adaKor = true; String(t.tim || '').split(/\s*,\s*/).forEach(function (n) { if (n && tim.indexOf(n) < 0) tim.push(n); }); });
    if (P.length) {
      if (tim.length > 1) h += '<div class="pkaLbl">Penerima (ketua tim)</div><select class="pkaIn" id="kwaPen">' + tim.map(function (n) { return '<option' + (m.penerima === n ? ' selected' : '') + '>' + e(n) + '</option>'; }).join('') + '</select>';
      if (adaKor) h += '<div class="pkaLbl">Alasan koreksi <span class="w">wajib</span></div><input class="pkaIn" id="kwaAl" value="' + e(m.alasan || '') + '" placeholder="mis. lokasi sebenarnya Servo KM 60">';
      h += '<button type="button" class="pkaTombol" data-p="kwaBuat"' + (kurang ? ' disabled' : '') + '>🧾 BUAT KWITANSI · ' + P.length + ' tiket · ' + (kurang ? 'pilih zona/kategori dulu' : rp(tot)) + '</button>';
    }
    return h + '<div class="pkaMsg"></div>';
  }
  function html(j) {
    var m = M(); if (!m) return '';
    if (m.lihat) return htmlLihat(m);
    if (m.tab === 'rekap') return htmlRekap(m);
    return htmlDaftar(m);
  }

  /* ---------- cetak / unduh / bagikan ---------- */
  function halamanHtml(no, c) {
    var uk = c.kertas === 'penuh' ? '9.5in 11in' : '9.5in 5.5in';
    var css = '@page{size:' + uk + ';margin:0.2in 0.35in}html,body{margin:0;padding:0;background:#fff;color:#000}'
      + 'pre{font:12pt/12pt "Courier New",Courier,monospace;margin:0;white-space:pre;color:#000;page-break-after:always;break-after:page}pre:last-of-type{page-break-after:auto;break-after:auto}';
    return '<!doctype html><html><head><meta charset="utf-8"><title>Kwitansi ' + e(no) + '</title><style>' + css + '</style></head><body>'
      + (c.halaman || []).map(function (h) { return '<pre>' + e(h) + '</pre>'; }).join('') + '</body></html>';
  }
  function cetakIframe(no, c) {
    var f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    var d = f.contentWindow.document; d.open(); d.write(halamanHtml(no, c)); d.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (x) { A.msg('Dialog cetak tidak terbuka di perangkat ini — pakai Unduh / Bagikan.', 'err'); } setTimeout(function () { try { f.remove(); } catch (x) { /* */ } }, 60000); }, 350);
  }
  function berkas(no, c) {
    var isi = halamanHtml(no, c);
    return { nama: String(no || 'kwitansi') + '.html', blob: new Blob([isi], { type: 'text/html' }) };
  }
  function unduh(no, c) {
    var b = berkas(no, c), u = URL.createObjectURL(b.blob), a = document.createElement('a');
    a.href = u; a.download = b.nama; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
    A.msg('⬇️ ' + b.nama + ' diunduh. Buka di laptop yang tersambung printer, lalu Cetak (skala 100%).', 'ok');
  }
  function bagikan(no, c) {
    var b = berkas(no, c), f = null;
    try { f = new File([b.blob], b.nama, { type: 'text/html' }); } catch (x) { f = null; }
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
      navigator.share({ files: [f], title: 'Kwitansi ' + no }).then(function () { A.msg('📤 Kwitansi dibagikan.', 'ok'); }, function () { /* batal */ });
      return;
    }
    if (navigator.share) { navigator.share({ title: 'Kwitansi ' + no, text: (c.halaman || []).join('\n\n') }).then(function () { A.msg('📤 Teks kwitansi dibagikan.', 'ok'); }, function () { /* batal */ }); return; }
    unduh(no, c);
  }

  /* ---------- ketukan & isian ---------- */
  function baca(m) {
    var a = q('#kwaAl'); if (a) m.alasan = a.value;
    var p = q('#kwaPen'); if (p) m.penerima = p.value;
    var bt = q('#kwaBtl'); if (bt) m.batalAl = bt.value;
  }
  function ubah(ev) {
    var m = M(), x = ev.target; if (!m || !x || !x.getAttribute) return false;
    if (x.id === 'kwaAl') { m.alasan = x.value; return true; }
    if (x.id === 'kwaPen') { m.penerima = x.value; return true; }
    if (x.id === 'kwaBtl') { m.batalAl = x.value; return true; }
    var kz = x.getAttribute('data-kwz'), kk = x.getAttribute('data-kwk');
    if ((kz || kk) && ev.type === 'change') { baca(m); var k = kz || kk, o = m.kor[k] = m.kor[k] || {}; if (kz) o.zona = x.value; else o.kategori = x.value; segar(); return true; }
    return !!(kz || kk);
  }
  function klik(n, v, b, ev) {
    if (!A) return false;
    if (n === 'kwaC' && ev && ev.target && /^(SELECT|OPTION|INPUT|TEXTAREA)$/.test(ev.target.tagName || '')) return true; /* pilih zona/kategori di dalam kartu tidak mencentang */
    if (n === 'kwitansi') { if (!A.saya().kwitansi) return false; buka(); return true; }
    if (!/^kwa/.test(n)) return false;
    var m = M(); if (!m) return true;
    if (n === 'kwaTab') { baca(m); m.tab = v; m.lihat = null; m.kw = null; m.batalNo = ''; if (v === 'rekap') muatRekap(); else muat(v); segar(); return true; }
    if (n === 'kwaC') { baca(m); m.cek[v] = !m.cek[v]; if (!m.cek[v]) { delete m.kor[v]; delete m.korBuka[v]; } segar(); return true; }
    if (n === 'kwaKorBuka') { baca(m); m.korBuka[v] = !m.korBuka[v]; if (!m.korBuka[v]) delete m.kor[v]; segar(); return true; }
    if (n === 'kwaBuat') {
      baca(m); var P = terpilih(m); if (!P.length) { A.msg('Centang dulu tiketnya.', 'err'); return true; }
      var adaKor = P.some(function (t) { return tarifOf(t, m).koreksi; });
      if (adaKor && String(m.alasan || '').trim().length < 5) { A.msg('Tulis alasan koreksi (min. 5 huruf).', 'err'); return true; }
      A.duaKali(b, function () {
        var data = { alasan: String(m.alasan || '').trim(), penerima: m.penerima || '', tiket: P.map(function (t) { return { armada: t.ar, id: t.id, koreksi: m.kor[kunciT(t)] || {} }; }) };
        A.kirim('pkkBuat', data, function (h) { A.roti('✅ ' + h.pesan); m.cek = {}; m.kor = {}; m.korBuka = {}; m.alasan = ''; m.kw = h.kwitansi; m.lihat = h.lihat || { halaman: [], kertas: 'setengah', salinanKe: 0 }; m.sudahCetak = false; RK = null; muat(m.tab); segar(); });
      });
      return true;
    }
    if (n === 'kwaLihat') { m.kw = { no: v }; m.lihat = { halaman: ['Memuat ' + v + '…'], salinanKe: 0 }; m.sudahCetak = false; segar(); A.panggil('pkkLihat', { no: v }, 45000).then(function (h) { if (M() !== m) return; if (!h || !h.ok) { m.lihat = null; segar(); A.msg((h && h.pesan) || 'Gagal memuat.', 'err'); return; } m.kw = h.kwitansi; m.lihat = h.lihat; segar(); }, function () { if (M() !== m) return; m.lihat = null; segar(); A.msg('Tidak ada sinyal.', 'err'); }); return true; }
    if (n === 'kwaKembali') { m.lihat = null; m.kw = null; if (m.tab === 'rekap') muatRekap(); segar(); return true; }
    if (n === 'kwaKertas') { m.kertas = v; segar(); return true; }
    if (n === 'kwaCetak') {
      var no = m.kw && m.kw.no; if (!no) return true;
      A.kirim('pkkCetak', { no: no, kertas: m.kertas || 'otomatis' }, function (h) {
        A.kunci(false); m.kw = h.kwitansi || m.kw; m.lihat = h.cetak; m.sudahCetak = true; RK = null; segar();
        if (asli()) bagikan(no, h.cetak); else cetakIframe(no, h.cetak);
        A.roti('🖨️ ' + h.pesan);
      });
      return true;
    }
    if (n === 'kwaUnduh') { if (m.lihat && m.kw) unduh(m.kw.no, m.lihat); return true; }
    if (n === 'kwaBagi') { if (m.lihat && m.kw) bagikan(m.kw.no, m.lihat); return true; }
    if (n === 'kwaBatal') { baca(m); m.batalNo = m.batalNo === v ? '' : v; m.batalAl = ''; segar(); return true; }
    if (n === 'kwaBatalYa') {
      baca(m); if (String(m.batalAl || '').trim().length < 5) { A.msg('Alasan batal wajib (min. 5 huruf).', 'err'); return true; }
      A.duaKali(b, function () { A.kirim('pkkBatal', { no: m.batalNo, alasan: String(m.batalAl).trim() }, function (h) { A.roti('✅ ' + h.pesan); m.batalNo = ''; DT = {}; muatRekap(); segar(); }); });
      return true;
    }
    return true;
  }
  function lupakan() { DT = {}; RK = null; NO_MUAT++; }

  window.WHL_PK_KWS = { pasang: function (api) { A = api; }, klik: klik, ubah: ubah, html: html, lupakan: lupakan, _uji: { tarifOf: tarifOf, halamanHtml: halamanHtml, data: function () { return DT; } } };
})();
