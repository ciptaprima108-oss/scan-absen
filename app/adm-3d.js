/* WHL App — ADMINISTRASI gaya A (app-administrasi24-gabungan-14des, Dodi 15 Des 2026): layar penuh w3-layar untuk Kasbon & Uang jalan.
 * Dipanggil adm-app.js gambar(): WHL_ADM3D.coba(el, modul, keAtas, tanyaHtml). Modul punya w3() (isi + kepala) dan arah().
 * Kepala Administrasi lama disembunyikan hanya di layar ini; tombol kembali & Back HP tetap alur kembali Administrasi.
 * Pustaka WHL_3D (whl3d.js) tidak ada = false, App memakai tampilan lama. Hanya tampilan: tidak memanggil server, tidak menyimpan apa pun. */
(function () {
  'use strict';
  var D = document, TEKAN = null, LETAK = {}; /* LETAK = posisi gulir per layar, supaya kembali dari mana pun jatuh di tempat semula */
  D.addEventListener('pointerdown', function (e) { var b = e.target && e.target.closest && e.target.closest('.w3-layar .w3-kartu,.w3-layar .w3-baris,.w3-layar button'); TEKAN = b ? { e: b, t: Date.now() } : null; }, true);
  function W() { return window.WHL_3D; }
  function site() { var K = window.WHL_KONFIG || {}; return window.WHL_SITE && K.SITE && K.SITE.nama ? K.SITE.nama : 'Input DO & Uang Jalan'; }
  function gaya() {
    if (D.getElementById('adm3dGaya')) return; var s = D.createElement('style'); s.id = 'adm3dGaya';
    /* isi lama (formulir) di dalam layar gaya A: kartu, tombol, isian, pilihan ikut bahan pustaka */
    s.textContent = '.w3-layar.admLapis{display:flex;flex-direction:column}.w3-layar .kartu{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:16px;margin:0 0 14px;color:var(--w3-tk)}.w3-layar .kartu .admJd{font-size:15.5px;font-weight:800;margin:0 0 10px}'
      + '.w3-layar .tKecil{min-height:48px;padding:0 16px;text-align:center;border:0;border-radius:15px;background:var(--w3-kr);color:var(--w3-tk);font-weight:800;box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal);transition:transform .08s}.w3-layar .tKecil:active{transform:translateY(3px)}.w3-layar .tUtama{border:0;border-radius:19px;color:#fff;font-weight:800;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2) 70%);box-shadow:0 1.5px 0 rgba(255,255,255,.5) inset,0 5px 0 var(--w3-u3)}'
      + '.w3-layar .isian{border-radius:16px;border:1.5px solid var(--w3-tp);background:var(--w3-kr);color:var(--w3-tk)}.w3-layar .akPil button,.w3-layar .ujPil button{padding:8px 12px;text-align:center;border:0;border-radius:15px;background:var(--w3-kr);color:var(--w3-tk);box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.w3-layar .akPil button.on,.w3-layar .ujPil button.on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 3px 0 var(--w3-u3)}.w3-layar .akPil button.on small,.w3-layar .ujPil button.on small{color:var(--w3-sub)}'
      + '.w3-layar .admInfo{border-radius:18px}.w3-layar .akTot,.w3-layar .ujTot{border-color:var(--w3-gr)}.w3-layar .akTot b .w3-lenc{margin-left:4px}.w3-layar .w3-dasar .w3-utama,.w3-layar .w3-dasar .w3-kedua{min-width:0}.w3-layar .admTanya{z-index:30}.w3-layar .w3-ketik .admInfo{margin:0 0 8px}'
      + '.w3-layar .w3-kartu .akWaktu{display:block;margin-top:8px;font-size:12.5px;color:var(--w3-rd)}.w3-layar .akKanan{display:flex;flex-direction:column;align-items:flex-end;gap:4px}.w3-layar .w3-baris.batal{opacity:.62}.w3-layar .w3-chips{margin:14px -14px 4px}.w3-layar .w3-kubus{margin-left:-14px;margin-right:-14px}.w3-layar .w3-kubus>div{padding:0 14px}.w3-layar .admDaftar{grid-template-columns:minmax(0,1fr)}@media(min-width:900px){.w3-layar .admDaftar{grid-template-columns:repeat(auto-fill,minmax(340px,1fr))}}.w3-layar .kbBulan{color:#fff}.w3-layar .kbBulan option{color:#0a1b38;background:#fff}.w3-layar .w3-atas{z-index:3}.w3-layar .w3-benda{pointer-events:none}.w3-layar img.w3-benda{max-height:calc(100% - 124px - env(safe-area-inset-top));object-fit:contain;object-position:right bottom}.w3-layar .w3-benda[src*="/hp."]{width:84px;right:max(14px,calc(50% - 306px));bottom:38px}@media(max-width:350px){.w3-layar .kbBulan{padding:0 4px 0 10px!important;font-size:12.5px}.w3-layar .w3-benda[src*="/hp."]{width:66px}}.w3-layar .w3-kubus>div>.admAtas{margin-top:12px}'
      + '.w3-layar .akUbahR{display:grid;gap:10px}.w3-layar .w3-ketik .kartu{margin-bottom:10px;padding:14px}.w3-layar .w3-sukses .w3-pesan{margin-top:12px;width:100%;max-width:360px}';
    D.head.appendChild(s);
  }
  /** isi modul -> satu layar: kepala pustaka + isi bergulir + tombol bawah. Tombol bawah lama (admBawah) dipindah ke w3-dasar */
  function halaman(m) {
    var w = W(), o = m.w3(), isi = o.isi, i = isi.lastIndexOf('<div class="admBawah">'), bw = '', kp = Object.assign({ judul: m.judul(), kecil: site(), kembali: 'data-g="kembali"' }, o.kepala || {});
    if (i > -1) { bw = '<div class="w3-dasar">' + isi.slice(i + 22).replace(/class="tUtama"/g, 'class="w3-utama"').replace(/class="tKecil[^"]*"/g, 'class="w3-kedua"'); isi = isi.slice(0, i); }
    var bk = '<div class="ksnKp" style="display:none"><button type="button" class="kb" data-g="kembali" tabindex="-1" aria-hidden="true"></button></div>'; /* Back HP (WHL_KEMBALI di app.js menekan .ksnKp .kb) */
    if (o.penuh) return bk + isi + bw;
    if (o.ketik) return bk + w.kepala(Object.assign(kp, { pendek: 1 })) + '<div class="w3-ketik">' + isi + '</div>' + bw;
    return bk + '<div class="w3-gulir">' + w.kepala(kp) + '<main class="w3-isi' + (o.naik ? ' w3-naik' : '') + '">' + isi + '</main></div>' + bw;
  }
  /** true = sudah digambar di sini. m kosong / tanpa w3 = layar lama (kalau sebelumnya gaya A, mundur dengan gerak) */
  function coba(el, m, keAtas, tanya) {
    var w = W(); if (!w || !el) return false; gaya();
    if (!m || !m.w3) { if (el.classList.contains('w3-layar')) w.ganti(el, function () { el.classList.remove('w3-layar'); }, { arah: 'mundur' }); return false; }
    var baru = !el.classList.contains('w3-layar'), a = keAtas ? (m.arah && m.arah()) || 'maju' : 'diam', g0 = el.querySelector('.w3-gulir,.w3-ketik'), y = g0 ? g0.scrollTop : 0, f = D.activeElement && el.contains(D.activeElement) ? D.activeElement.id || D.activeElement.getAttribute('data-u') : '';
    if (!el.classList.contains('tampil')) a = 'diam'; /* layar baru dibuka: gerak buka diurus pustaka */
    if (el._w3k && g0) LETAK[el._w3k] = y; if (baru) LETAK = {};
    var dari = a === 'maju' && TEKAN && Date.now() - TEKAN.t < 900 ? TEKAN.e.closest('.w3-kartu,.w3-baris') : null;
    function isi() { el.classList.add('w3-layar'); el.innerHTML = halaman(m) + (tanya || ''); }
    if (/^tab/.test(a) && !baru) w.pindahTab(el, isi, a === 'tab-' ? -1 : 1); else w.ganti(el, isi, { arah: /^tab/.test(a) ? 'diam' : a, dari: dari });
    var kc = m.kunci ? m.kunci() : ''; if (a === 'mundur') { var g2 = el.querySelector('.w3-gulir,.w3-ketik'); if (g2) g2.scrollTop = LETAK[kc] || 0; } el._w3k = kc;
    if (a === 'diam') { var g1 = el.querySelector('.w3-gulir,.w3-ketik'); if (g1) g1.scrollTop = y; if (f) { var x = D.getElementById(f) || el.querySelector('[data-u="' + f + '"]'); if (x && x.tagName === 'INPUT') try { x.focus(); if (x.type === 'search' || x.type === 'text') x.setSelectionRange(x.value.length, x.value.length); } catch (e) { /* */ } } }
    if (keAtas && a === 'diam' && !tanya) { var ps = el.querySelector('.admInfo[role=alert]'); if (ps) ps.scrollIntoView({ block: 'center' }); } /* pesan gagal / bentrok selalu kelihatan */
    if (tanya) { var t = el.querySelector('.admTanya [data-g="ya"]'); if (t) t.focus(); }
    w.paralaks(el); if (a === 'maju' && el.querySelector('.w3-sukses')) w.rayakan(el);
    return true;
  }
  window.WHL_ADM3D = { gaya: gaya, coba: coba, halaman: halaman, site: site };
})();
