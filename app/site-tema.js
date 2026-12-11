/* site-tema.js — WHL App: TEMA & LOGO PER SITE (tombol-site-beranda-11des, 11 Des 2026).
 * Dimuat SESUDAH site.js (butuh window.WHL_SITE / WHL_KONFIG.SITE), SEBELUM app.js.
 *  - Warna utama app ikut site aktif: SERVO = biru WHL (tidak berubah), MURATARA - BAYUNG = merah. Site baru: sites.json boleh isi
 *    "tema": { "utama": "#hex", "utama2": "#hex" }; kalau kosong dibuat dari "warna" site. Pindah site selalu memuat ulang halaman,
 *    jadi tema cukup dipasang sekali saat halaman dimuat.
 *  - Logo site: sites.json boleh isi "logo": "https://...png" (gambar sungguhan). Kalau kosong -> lambang bawaan (SVG): ubin 3D gradasi
 *    warna site + gunung tambang + inisial site (SERVO = S, MURATARA - BAYUNG = MB). Tanpa berkas gambar tambahan.
 *  - window.WHL_SITE_TEMA.logo(site, ukuranPx) -> HTML lambang; .warna(site) -> { utama, utama2, tua } ; .inisial(site)
 */
(function () {
  'use strict';
  var SITE = window.WHL_SITE, K = window.WHL_KONFIG || {};
  /* palet bawaan per kode site (sites.json "tema" menimpa) */
  var BAWAAN = {
    SERVO: { utama: '#1565C0', utama2: '#1E88E5', tua: '#0D3C7A' },
    MTB: { utama: '#C62828', utama2: '#E53935', tua: '#7F1414' }
  };
  function hex(h) { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); return /^[0-9a-f]{6}$/i.test(h) ? [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }) : null; }
  function keHex(r) { return '#' + r.map(function (x) { x = Math.max(0, Math.min(255, Math.round(x))); return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }
  function campur(a, b, t) { var A = hex(a), B = hex(b); if (!A || !B) return a; return keHex(A.map(function (x, i) { return x + (B[i] - x) * t; })); }
  function rgba(a, al) { var A = hex(a) || [21, 101, 192]; return 'rgba(' + A.join(',') + ',' + al + ')'; }
  function warna(s) {
    s = s || {}; var t = s.tema || {}, b = BAWAAN[s.kode] || {}, w = hex(t.utama) ? t.utama : (b.utama || (hex(s.warna) ? s.warna : '#1565C0'));
    return { utama: w, utama2: hex(t.utama2) ? t.utama2 : (b.utama2 || campur(w, '#ffffff', 0.18)), tua: hex(t.tua) ? t.tua : (b.tua || campur(w, '#000000', 0.42)) };
  }
  function inisial(s) {
    s = s || {}; if (s.inisial) return String(s.inisial).slice(0, 3).toUpperCase();
    var n = String(s.label || s.nama || s.kode || '').replace(/^SITE\s+/i, '').split(/[\s\-–·\/]+/).filter(Boolean);
    return (n.length > 1 ? n.slice(0, 2).map(function (x) { return x.charAt(0); }).join('') : (n[0] || '?').charAt(0)).toUpperCase();
  }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var nomor = 0;
  /* lambang 3D: ubin gradasi + kilap atas + bayang + gunung tambang + inisial */
  function logo(s, px) {
    s = s || {}; px = px || 44; var W = warna(s), id = 'stl' + (++nomor), ini = inisial(s), fs = ini.length > 2 ? 15 : ini.length > 1 ? 19 : 24;
    if (s.logo && /^https:\/\/[^\s"<>]+$/.test(s.logo)) return '<span class="siteLogo" style="width:' + px + 'px;height:' + px + 'px"><img src="' + esc(s.logo) + '" alt="Logo ' + esc(s.nama) + '"></span>';
    return '<span class="siteLogo" style="width:' + px + 'px;height:' + px + 'px" aria-hidden="true"><svg viewBox="0 0 64 64" width="' + px + '" height="' + px + '">'
      + '<defs><linearGradient id="' + id + 'a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + W.utama2 + '"/><stop offset=".55" stop-color="' + W.utama + '"/><stop offset="1" stop-color="' + W.tua + '"/></linearGradient>'
      + '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
      + '<linearGradient id="' + id + 'c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".55"/></linearGradient></defs>'
      + '<rect x="2" y="3" width="60" height="60" rx="17" fill="' + W.tua + '"/>'
      + '<rect x="2" y="1" width="60" height="59" rx="17" fill="url(#' + id + 'a)"/>'
      + '<path d="M2 18 Q2 1 19 1 H45 Q62 1 62 18 V24 Q32 34 2 24 Z" fill="url(#' + id + 'b)"/>'
      + '<path d="M8 47 L22 30 L29 38 L38 25 L56 47 Z" fill="url(#' + id + 'c)" opacity=".35"/>'
      + '<path d="M8 50 H56" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round" stroke-dasharray="5 4"/>'
      + '<text x="32" y="' + (fs > 20 ? 41 : 39) + '" text-anchor="middle" font-family="Plus Jakarta Sans,Nunito,system-ui,sans-serif" font-weight="800" font-size="' + fs + '" fill="#fff" style="paint-order:stroke" stroke="' + rgba(W.tua, .35) + '" stroke-width="1.2" letter-spacing=".5">' + esc(ini) + '</text>'
      + '</svg></span>';
  }
  /* pasang warna site ke variabel tema (terang & gelap). SERVO = tidak disentuh (biru lama persis). */
  function pasang() {
    var s = (SITE && SITE.aktif && SITE.aktif()) || K.SITE || null, kode = s && s.kode ? String(s.kode) : 'SERVO';
    document.documentElement.setAttribute('data-site', kode);
    if (kode === 'SERVO' || !/^[A-Z0-9]{2,12}$/.test(kode)) return;
    var W = warna(s), g1 = campur(W.tua, '#000000', 0.38), g2 = campur(W.utama, '#000000', 0.35), tg = campur(W.utama, '#ffffff', 0.22), tg2 = campur(W.utama, '#ffffff', 0.38);
    var sel = 'html[data-site="' + kode + '"]';
    var css = sel + '[data-tema="terang"]{--kpl:' + W.utama + ';--utama:' + W.utama + ';--utama2:' + W.utama2 + ';--tua:' + W.tua + ';--aksen:' + W.utama2 + ';--tint:' + campur(W.utama, '#ffffff', 0.9) + ';--tint2:' + campur(W.utama, '#ffffff', 0.82) + ';--tBiru:' + campur(W.utama, '#000000', 0.15) + ';}'
      + sel + '[data-tema="gelap"]{--kpl:' + g1 + ';--utama:' + tg + ';--utama2:' + tg2 + ';--tua:' + g1 + ';--aksen:' + tg2 + ';--tint:' + campur(g1, '#08121f', 0.35) + ';--tint2:' + campur(g2, '#08121f', 0.4) + ';--tBiru:' + campur(W.utama, '#ffffff', 0.6) + ';}'
      + sel + '[data-tema="gelap"] .kpl{background:linear-gradient(160deg,' + g1 + ' 0%,' + g2 + ' 100%);}'
      + sel + ' .lgPita{background:linear-gradient(160deg,' + W.utama + ' 0%,' + W.utama2 + ' 100%);}'
      + sel + ' .sorot.tua{background:linear-gradient(140deg,' + W.tua + ' 0%,' + W.utama + ' 100%);}'
      + sel + ' .bnr:not(.foto),' + sel + ' .bnr.tua{background:linear-gradient(135deg,' + W.tua + ' 0%,' + W.utama + ' 100%);}';
    var st = document.getElementById('siteTemaGaya'); if (!st) { st = document.createElement('style'); st.id = 'siteTemaGaya'; document.head.appendChild(st); }
    st.textContent = css;
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', W.utama);
  }
  /* palet ikon 3D (ilus3d.js): warna "b" (biru WHL) & "bt" (biru tua) & "w" (putih kebiruan) ikut site. SERVO = null (ikon lama persis). */
  var IKON = { MTB: { b: ['#FF8A80', '#E53935', '#A61B1B'], bt: ['#E35656', '#9E1616', '#560808'], w: ['#FFFFFF', '#FFF2F2', '#F6D2D2'] } };
  function ilus() {
    var s = (SITE && SITE.aktif && SITE.aktif()) || K.SITE || null; if (!s || !s.kode || s.kode === 'SERVO') return null;
    if (IKON[s.kode] && !(s.tema && s.tema.utama)) return IKON[s.kode];
    var W = warna(s); return { b: [campur(W.utama2, '#ffffff', 0.45), W.utama2, campur(W.utama, '#000000', 0.15)], bt: [W.utama2, W.tua, campur(W.tua, '#000000', 0.5)], w: ['#FFFFFF', campur(W.utama, '#ffffff', 0.94), campur(W.utama, '#ffffff', 0.8)] };
  }
  pasang();
  window.WHL_SITE_TEMA = { ilus: ilus, logo: logo, warna: warna, inisial: inisial, pasang: pasang, rgba: rgba, namaPendek: function (s) { return String((s && (s.nama || s.label || s.kode)) || '').replace(/^SITE\s+/i, ''); } };
})();
