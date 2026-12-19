/* WHL App — KARTU BPJS (v3.86, bpjs-karyawan-1des, Armand 1 Des 2026; permintaan Reza: "data bpjs ... masukin di profil itu bawah profil").
 * Tampil di Akun saya, tepat di bawah kartu profil (app.js gambarAkun) + di detail Data karyawan (karyawan.js, khusus Fanza/Reza/Rike).
 * Server: pusatBpjsSaya [token, id]. id kosong = diri sendiri; orang lain hanya untuk pengelola Data karyawan (server yang menyaring).
 * NIK tidak pernah dikirim server. Nomor disamarkan dulu, ketuk "Lihat" untuk menampilkan. Data hanya di memori selama sesi, tidak disimpan di HP.
 * Server belum punya pusatBpjsSaya / saklar BPJS_MATI = kartu tidak tampil sama sekali.
 */
(function () {
  'use strict';
  var API = window.WHL_API, FN = 'pusatBpjsSaya', MEMO = {}, TAMPIL = {}, SEGAR_MS = 10 * 60 * 1000;
  var NB = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ik(n) { var W = window.WHL_3D; return W ? W.ikon(n) : ''; } /* gaya-a-d2-karyawan-15des */
  function aktif() { return !!(API && API.Pusat && API.Pusat.punya && API.Pusat.punya(FN)); }
  function tgl(t) { return /^\d{4}-\d{2}-\d{2}$/.test(String(t || '')) ? (+t.slice(8, 10)) + ' ' + NB[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4) : '-'; }
  function samar(n) { n = String(n || ''); return n.length > 6 ? n.slice(0, 3) + '•'.repeat(Math.max(3, n.length - 6)) + n.slice(-3) : (n ? '•••' : '-'); }
  function kelompok(n) { n = String(n || ''); return n.replace(/(\d{4})(?=\d)/g, '$1 '); }
  function nomor(k, n) { return n ? (TAMPIL[k] ? kelompok(n) : samar(n)) : '-'; }
  function kunci(S, id) { return (id || 'saya') + '|' + String((S && S.tokenPusat) || '').slice(-12); }

  function gaya() {
    if (document.getElementById('gayaBpjs')) return;
    var st = document.createElement('style'); st.id = 'gayaBpjs';
    st.textContent = '.bpjsK .bpjsAtas{display:flex;align-items:center;gap:10px;margin-bottom:10px}.bpjsK .bpjsIk{width:40px;height:40px;flex:0 0 40px;border-radius:12px;display:grid;place-items:center;font-size:20px;background:var(--panel2)}'
      + '.bpjsK .bpjsAtas b{font-size:16px;display:block}.bpjsK .bpjsAtas small{font-size:12px;color:var(--redup)}.bpjsK .bpjsLihat{margin-left:auto;min-height:36px;padding:6px 12px;font-size:13px}'
      + '.bpjsK .bpjsGrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.bpjsK .bpjsSel{background:var(--panel2);border-radius:14px;padding:10px 12px;min-width:0}'
      + '.bpjsK .bpjsSel small{display:block;font-size:11.5px;color:var(--redup);font-weight:700}.bpjsK .bpjsSel b{display:block;font-size:15px;letter-spacing:.3px;margin-top:2px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}'
      + '.bpjsK .bpjsSel.lebar{grid-column:1/-1}.bpjsK .bpjsSel.tk b{color:var(--tHijau)}.bpjsK .bpjsSel.kes b{color:var(--tBiru)}'
      + '.bpjsK .bpjsKel{margin-top:12px;padding-top:10px;border-top:1px solid var(--garis)}.bpjsK .bpjsKel>small{font-size:12px;color:var(--redup);font-weight:800;text-transform:uppercase;letter-spacing:.6px}'
      + '.bpjsK .bpjsOrg{display:flex;align-items:center;gap:10px;padding:8px 0}.bpjsK .bpjsOrg+.bpjsOrg{border-top:1px dashed var(--garis)}.bpjsK .bpjsOrg div{min-width:0;flex:1}'
      + '.bpjsK .bpjsOrg b{font-size:14px;display:block;white-space:normal}.bpjsK .bpjsOrg span{font-size:12.5px;color:var(--redup)}.bpjsK .bpjsOrg em{font-style:normal;font-size:13.5px;font-weight:800;color:var(--tBiru);font-variant-numeric:tabular-nums;white-space:nowrap}'
      + '.bpjsK.kosong,.w3-layar .kartu.bpjsK.kosong{display:flex;align-items:center;gap:12px}.bpjsK.kosong .kecil{margin:0}'
      /* gaya-a-d2-karyawan-15des */ + '.w3-layar .bpjsK{padding:16px 18px}.w3-layar .bpjsK .bpjsIk,.bpjsK .bpjsIk.w3g{width:46px;height:46px;flex:0 0 46px;border-radius:16px;color:#fff;background:linear-gradient(180deg,#2cb673,#0b7a45);box-shadow:0 1.5px 0 rgba(255,255,255,.5) inset,0 -3px 0 rgba(0,0,0,.22) inset,0 9px 13px -6px rgba(8,30,70,.5)}.bpjsK .bpjsIk .w3-ik{width:25px;height:25px}.bpjsK .bpjsLihat{gap:6px;min-height:44px}.bpjsK .bpjsLihat .w3-ik{width:18px;height:18px}.w3-layar .bpjsK .bpjsAtas b{font-size:17px;font-weight:800}.w3-layar .bpjsK .bpjsAtas small{font-size:12.5px}.w3-layar .bpjsK .bpjsSel{border-radius:18px;padding:12px 14px;background:var(--w3-bg);box-shadow:0 2px 4px rgba(10,30,70,.12) inset}.w3-layar .bpjsK .bpjsSel small{font-size:12.5px}.w3-layar .bpjsK .bpjsSel b{font-size:16px;color:var(--w3-tk)}.w3-layar .bpjsK .bpjsKel{border-top-color:var(--w3-gr)}.w3-layar .bpjsK .bpjsKel>small{font-size:13.5px;text-transform:none;letter-spacing:0;color:var(--w3-tk)}.w3-layar .bpjsK .bpjsOrg b{font-size:14.5px}.w3-layar .bpjsK .bpjsOrg em{color:var(--w3-tk)}@media (max-width:340px){.bpjsK .bpjsAtas{flex-wrap:wrap}.bpjsK .bpjsLihat{margin-left:0;width:100%}}';
    document.head.appendChild(st);
  }

  function isi(k, id) {
    var M = MEMO[k], h = M && M.h;
    if (!M || (!h && M.jalan)) return '<div class="kecil" role="status">Memuat data BPJS…</div>';
    if (M.galat) return '<div class="kecil">' + esc(M.galat) + '</div><button type="button" class="tKecil" data-bpjs-aksi="ulang" data-bpjs-k="' + esc(k) + '" style="margin-top:8px">Coba lagi</button>';
    if (!h.ada) return null;
    var g = '<div class="bpjsAtas"><span class="bpjsIk w3g">' + ik('perisai') + '</span><div><b>BPJS</b><small>' + (h.diri ? 'Data BPJS kamu' : 'Data BPJS ' + esc(h.id || id || '')) + ' · rahasia</small></div>'
      + '<button type="button" class="tKecil bpjsLihat" data-bpjs-aksi="lihat" data-bpjs-k="' + esc(k) + '">' + ik(TAMPIL[k] ? 'gembok' : 'mata') + (TAMPIL[k] ? 'Sembunyikan' : 'Lihat') + '</button></div>'
      + '<div class="bpjsGrid"><div class="bpjsSel tk"><small>BPJS TK (KPJ)</small><b>' + esc(nomor(k, h.kpj)) + '</b></div>'
      + '<div class="bpjsSel"><small>Kepesertaan TK</small><b>' + esc(h.tglTk ? tgl(h.tglTk) : '-') + '</b></div>'
      + '<div class="bpjsSel kes lebar"><small>BPJS Kesehatan (JKN)</small><b>' + esc(nomor(k, h.jkn)) + '</b></div></div>';
    var K = h.keluarga || [];
    if (K.length) g += '<div class="bpjsKel"><small>Anggota keluarga · ' + K.length + '</small>' + K.map(function (x) {
      return '<div class="bpjsOrg"><div><b>' + esc(x.nama) + '</b><span>' + esc(x.hubungan || 'Anggota keluarga') + ' · JKN</span></div><em>' + esc(nomor(k, x.jkn)) + '</em></div>';
    }).join('') + '</div>';
    return g;
  }
  function bungkus(k, id) {
    var M = MEMO[k];
    if (M && M.h && M.h.nyala === false) return '';
    var dalam = isi(k, id);
    if (dalam === null) return '<div class="kartu bpjsK kosong" data-bpjs="' + esc(k) + '"><span class="bpjsIk w3g" style="display:grid;place-items:center">' + ik('perisai') + '</span><div><b>BPJS</b><div class="kecil">' + (!id && window.WHL_PROFIL_ASAL ? 'Data BPJS kamu tersimpan di ' + esc(window.WHL_PROFIL_ASAL) + '. Buka site itu lewat Ganti site untuk melihatnya.' : 'Data BPJS belum ada, hubungi admin.') /* profil-site-driver-19des */ + '</div></div></div>';
    return '<div class="kartu bpjsK" data-bpjs="' + esc(k) + '">' + dalam + '</div>';
  }
  function lukisUlang(k) {
    var el = document.querySelector('[data-bpjs="' + k.replace(/"/g, '') + '"]'); if (!el) return;
    var M = MEMO[k], html = bungkus(k, M && M.id);
    if (!html) { el.remove(); return; }
    var t = document.createElement('div'); t.innerHTML = html; el.replaceWith(t.firstChild);
  }
  function muat(S, id, k) {
    var M = MEMO[k] || (MEMO[k] = { id: id || '' });
    if (M.jalan) return; M.jalan = true; M.galat = '';
    API.Pusat.panggil(FN, [S.tokenPusat, id || ''], 30000).then(function (h) {
      M.jalan = false; M.waktu = Date.now();
      if (h && h.ok) { M.h = h; } else if (h && h.tolak) { M.h = { nyala: false }; } else { M.galat = (h && h.pesan) || 'Data BPJS belum bisa dimuat.'; }
      lukisUlang(k);
    }, function () { M.jalan = false; M.galat = 'Data BPJS belum bisa dimuat (sinyal?).'; lukisUlang(k); });
  }
  /** HTML kartu BPJS. S = sesi (punya tokenPusat), id = kosong (diri sendiri) atau ID WHL orang lain (Data karyawan). */
  function kartu(S, id) {
    try {
      if (!aktif() || !S || !S.tokenPusat) return '';
      gaya(); pasangKlik();
      var k = kunci(S, id), M = MEMO[k];
      if (!M || (!M.jalan && !M.galat && (!M.h || Date.now() - (M.waktu || 0) > SEGAR_MS))) muat(S, id, k); /* data lama tetap tampil sambil dimuat ulang; galat = tunggu tombol Coba lagi */
      MEMO[k].S = S;
      return bungkus(k, id);
    } catch (e) { return ''; }
  }
  var dipasang = false;
  function pasangKlik() {
    if (dipasang) return; dipasang = true;
    document.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-bpjs-aksi]') : null; if (!b) return;
      var k = b.getAttribute('data-bpjs-k'), a = b.getAttribute('data-bpjs-aksi'); ev.preventDefault();
      if (a === 'lihat') { TAMPIL[k] = !TAMPIL[k]; lukisUlang(k); }
      else if (a === 'ulang' && MEMO[k] && MEMO[k].S) { muat(MEMO[k].S, MEMO[k].id, k); lukisUlang(k); }
    });
  }
  function lupakan() { MEMO = {}; TAMPIL = {}; }
  window.WHL_BPJS = { kartu: kartu, lupakan: lupakan, _uji: { samar: samar, kelompok: kelompok, memo: function () { return MEMO; } } };
})();
