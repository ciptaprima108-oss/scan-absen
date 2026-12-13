/* driver-tinggal-pilih-13des (Posko): kotak ketik driver jadi tombol pilihan. Satu berkas untuk App WHL, GASPOL tablet, dan kios.html.
   Kotak ketik ASLI tetap ada (disembunyikan) dan tetap memegang teks yang dikirim: "Pilihan 1, Pilihan 2, ketikan Lainnya".
   Jadi cara simpan, batas huruf, dan pemeriksaan layar lama tidak berubah. Tidak ada isian wajib baru. */
(function () {
  'use strict';
  if (window.WHL_PILIH_CEPAT) return;
  var POS = ['Depan kiri', 'Depan kanan', 'Tengah kiri', 'Tengah kanan', 'Belakang kiri', 'Belakang kanan'];
  var BAN = [['Ban yang mana', POS], ['Kenapa', ['Kempes', 'Bocor', 'Sobek', 'Benjol', 'Botak', 'Pecah']]];
  var LAMPU = [['Sebelah mana', ['Kiri', 'Kanan', 'Dua-duanya']], ['Kenapa', ['Mati', 'Redup', 'Pecah', 'Kadang mati']]];
  var P2H = {
    'OLI': ['Oli mesin kurang', 'Oli mesin bocor', 'Oli hidrolik kurang', 'Oli hidrolik bocor', 'Oli sudah hitam'],
    'BAN & TEKANAN ANGIN': BAN,
    'BAUT RODA': [['Roda yang mana', POS], ['Kenapa', ['Baut kendor', 'Baut hilang', 'Baut patah']]],
    'REM KAKI': ['Kurang pakem', 'Tidak berfungsi', 'Bunyi', 'Angin rem kurang', 'Angin rem bocor', 'Narik sebelah'],
    'REM PARKIR': ['Tidak menahan', 'Kurang pakem', 'Tuas rusak', 'Angin bocor'],
    'KEMUDI': ['Berat', 'Oblak', 'Bunyi', 'Narik sebelah', 'Oli power steering bocor'],
    'SABUK PENGAMAN': ['Tidak mengunci', 'Putus', 'Tidak ada', 'Macet'],
    'KLAKSON': ['Tidak bunyi', 'Suara kecil', 'Kadang bunyi'],
    'PANEL INDIKATOR': ['Lampu peringatan menyala', 'Speedometer mati', 'Meter solar mati', 'Meter suhu mati', 'Meter angin mati', 'Panel mati semua'],
    'KACA & SPION': ['Kaca depan retak', 'Kaca samping retak', 'Spion kiri rusak', 'Spion kanan rusak', 'Spion tidak ada', 'Wiper rusak'],
    'RADIO KOMUNIKASI': ['Tidak bisa kirim', 'Tidak bisa terima', 'Mati', 'Suara putus-putus', 'Tidak ada radio'],
    'LAMPU DEPAN': LAMPU, 'LAMPU REM & BELAKANG': LAMPU, 'LAMPU SEIN & HAZARD': LAMPU
  };
  var P2H_UMUM = ['Rusak', 'Tidak berfungsi', 'Tidak ada', 'Bocor', 'Kendor'];
  var P2H_CATATAN = ['Ban tipis', 'Ban kempes', 'Lampu mati', 'Rem kurang pakem', 'Oli kurang', 'Air radiator kurang', 'Wiper rusak', 'AC mati', 'Spion rusak', 'Radio mati', 'APAR tidak ada', 'Ganjal tidak ada', 'Dongkrak tidak ada'];
  var HZ_TEMPAT = ['Tanjakan', 'Turunan', 'Tikungan', 'Jalan lurus', 'Jembatan', 'Simpang', 'Area muat', 'Area bongkar'];
  var HZ = {
    'Jalan licin': ['Habis hujan', 'Habis disiram', 'Unit susah naik', 'Ada unit tergelincir'],
    'Jalan berlubang': ['Lubang dalam', 'Lubang banyak', 'Jalan bergelombang', 'Jalan amblas'],
    'Longsor / tebing': ['Tanah menutup jalan', 'Tebing retak', 'Pinggir jalan amblas', 'Batu jatuh'],
    'Genangan / banjir': ['Air dangkal', 'Air dalam', 'Parit tersumbat', 'Tidak bisa lewat'],
    'Debu tebal': ['Tidak kelihatan depan', 'Perlu disiram'],
    'Rambu rusak / hilang': ['Rambu roboh', 'Rambu hilang', 'Rambu tidak terbaca', 'Perlu rambu baru'],
    'Unit mogok di jalan': ['Menutup jalan', 'Di pinggir jalan', 'Tanpa segitiga pengaman', 'Tanpa lampu hazard'],
    'Material tumpah': ['Batubara tumpah', 'Batu di jalan', 'Oli tumpah', 'Menutup jalan'],
    'Penerangan kurang': ['Lampu jalan mati', 'Tidak ada lampu', 'Gelap saat malam']
  };
  var HZ_UMUM = ['Orang di jalan', 'Hewan di jalan', 'Pohon tumbang', 'Kabel turun', 'Unit ngebut', 'Salip sembarangan'];
  var PRB = {
    PERBAIKAN: [['Sejak kapan', ['Baru hari ini', 'Sejak kemarin', 'Sudah beberapa hari']], ['Sebelah mana', ['Depan', 'Belakang', 'Kiri', 'Kanan']], ['Tandanya', ['Bunyi kasar', 'Bergetar', 'Berasap', 'Menetes', 'Lampu indikator menyala']]],
    BAN: BAN, 'GANTI BAN': BAN,
    SERVICE: ['Sudah waktunya service', 'Oli berkurang', 'Oli sudah hitam', 'Mesin kasar'],
    GREASING: ['Sudah lama tidak digreasing', 'Bunyi kering', 'Habis cuci unit']
  };
  var TOLAK = ['Harusnya 1 rit', 'Harusnya 2 rit', 'Harusnya 3 rit', 'Uang jalan kurang', 'Liter kurang', 'Liter lebih', 'Bukan rute saya', 'Bukan unit saya', 'Bukan nama saya', 'Potongan salah'];
  var SERAP = ['Disuruh pengawas', 'Unit saya rusak', 'Unit saya service', 'Ganti driver lain'];
  var SOLAR = ['Solar kurang', 'Pindah unit', 'Uji jalan', 'Ganti filter', 'Unit perbaikan'];

  function satu(s, d) { return (d || document).querySelector(s); }
  function katPrb() { try { if (window.GSP_APP && window.GSP_APP.st) return window.GSP_APP.st.prbKat || ''; } catch (e) { /* */ } return window.PRB_KAT || ''; }
  function itemP2h(inp) { var w = inp.closest('.p2aIt'), b = w && w.querySelector('.nm b'); return b ? b.textContent.trim() : ''; }
  function jenisHz() { var c = satu('.hzChip.on[data-h="jenis"]'); return c ? c.getAttribute('data-j') : ''; }
  function tetap(o) { return function () { return o; }; }
  /* [kotak ketik, pilihan, penanda ganti pilihan, pengaturan] */
  var DAFTAR = [
    ['.p2aIt [data-ket]', function (k) { return P2H[k] || P2H_UMUM; }, itemP2h],
    ['#p2aCatatan', tetap(P2H_CATATAN)], ['#p2hCat', tetap(P2H_CATATAN)], ['#rqCatatan', tetap(P2H_CATATAN)],
    ['#hzKet', function (k) { return [['Di mana', HZ_TEMPAT], ['Keadaannya', HZ[k] || HZ_UMUM]]; }, jenisHz, { wadah: '.hzKet' }],
    ['#prbCat', function (k) { return PRB[k] || []; }, katPrb], ['#prbCatatan', function (k) { return PRB[k] || []; }, katPrb],
    ['#gtTeks', tetap(TOLAK)], ['#mAlasan', tetap(TOLAK)], ['#sr_cat', tetap(SERAP)], ['#mSrCat', tetap(SERAP)], ['#sk_ket', tetap(SOLAR)], ['#slKet', tetap(SOLAR)]
  ];

  function gaya() {
    if (document.getElementById('gayaPc')) return; var s = document.createElement('style'); s.id = 'gayaPc';
    s.textContent = '.pc{display:block;margin:6px 0;text-align:left;width:100%}.pcJd{font-size:13px;font-weight:800;opacity:.75;margin:8px 2px 5px}.pcBr{display:flex;flex-wrap:wrap;gap:8px}'
      + '.pcBr button,.pcNama button{min-height:48px;padding:8px 14px;border-radius:12px;border:2px solid var(--garis,#cbd5e1);background:var(--panel2,#f8fafc);color:var(--teks,#0f172a);font-family:inherit;font-weight:700;font-size:16px;line-height:1.2;cursor:pointer;touch-action:manipulation}'
      + '.pcBr button[aria-pressed="true"]{background:#1d4ed8;border-color:#1d4ed8;color:#fff}.pcBr button.pcLn{border-style:dashed}'
      + '.pcAsli{display:none!important}.pcTl{margin-top:8px}.pcTl[hidden],.pcNama[hidden]{display:none!important}'
      + '.pcJam{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;font-weight:900;font-size:26px}.pcJam select{width:100%;min-height:64px;font-family:inherit;font-weight:800;font-size:28px;text-align:center;text-align-last:center;border-radius:14px;border:3px solid var(--garis,#cbd5e1);background:var(--panel2,#f8fafc);color:var(--teks,#0f172a);padding:6px}'
      + '.pcJam.ok select{border-color:#22c55e}.pcWas{margin-top:6px;font-size:15px;font-weight:800;color:#b45309;background:#fef3c7;border-radius:10px;padding:8px 10px}.pcWas[hidden]{display:none}'
      + '.pcNama{display:flex;flex-wrap:wrap;gap:8px;width:100%;margin-top:8px;max-height:176px;overflow:auto;flex:0 0 auto}';
    document.head.appendChild(s);
  }
  var ASLI = { INPUT: window.HTMLInputElement, TEXTAREA: window.HTMLTextAreaElement };
  function nilai(el, v) { var d = Object.getOwnPropertyDescriptor(ASLI[el.tagName].prototype, 'value'); if (arguments.length > 1) { d.set.call(el, v); return v; } return d.get.call(el); }
  /* layar lama mengosongkan / mengisi kotaknya lewat kode (.value = ...): tombol pilihan ikut menyesuaikan */
  function dengar(el, f) { try { Object.defineProperty(el, 'value', { configurable: true, get: function () { return nilai(el); }, set: function (v) { nilai(el, v); f(); } }); } catch (e) { /* */ } }
  function kabari(el) { el.dispatchEvent(new Event('input', { bubbles: true })); }
  function kelompok(o) { return o.length && Array.isArray(o[0]) ? o : [['', o]]; }

  var HIDUP = [];
  function pasang(el, d) {
    var atur = d[3] || {}, x = { el: el, kunci: null, pilih: [], lain: false, opsi: [], kel: [] };
    var kotak = document.createElement('div'), tulis = document.createElement('input'), tempat = atur.wadah ? el.closest(atur.wadah) || el : el;
    kotak.className = 'pc'; tulis.type = 'text'; tulis.className = el.className + ' pcTl'; tulis.hidden = true; tulis.maxLength = 80; tulis.autocomplete = 'off'; tulis.placeholder = 'Tulis singkat'; tulis.setAttribute('aria-label', 'Lainnya, tulis singkat');
    if (el.id === 'gtTeks') tulis.style.cssText = el.style.cssText;
    el.classList.add('pcAsli'); el._pc = x; tempat.parentNode.insertBefore(kotak, tempat); el.parentNode.insertBefore(tulis, el.nextSibling);
    function urai() {
      var sisa = []; x.pilih = [];
      String(nilai(el) || '').split(/\s*,\s*/).forEach(function (t) { if (!t) return; var i = x.opsi.map(function (o) { return o.toUpperCase(); }).indexOf(t.toUpperCase()); if (i >= 0 && x.pilih.indexOf(x.opsi[i]) < 0) x.pilih.push(x.opsi[i]); else if (i < 0) sisa.push(t); });
      nilai(tulis, sisa.join(', ')); x.lain = sisa.length > 0; gambar();
    }
    function gambar() {
      kotak.innerHTML = ''; var br;
      x.kel.concat([['', null]]).forEach(function (k) {
        if (k[1]) { if (k[0]) { var j = document.createElement('div'); j.className = 'pcJd'; j.textContent = k[0]; kotak.appendChild(j); } br = document.createElement('div'); br.className = 'pcBr'; kotak.appendChild(br); }
        if (!br) { br = document.createElement('div'); br.className = 'pcBr'; kotak.appendChild(br); }
        (k[1] || ['Lainnya']).forEach(function (o) { var b = document.createElement('button'), ln = !k[1]; b.type = 'button'; b.textContent = ln ? '✏️ Lainnya' : o; if (ln) b.className = 'pcLn'; b.setAttribute('data-pc', ln ? '' : o); b.setAttribute('aria-pressed', String(ln ? x.lain : x.pilih.indexOf(o) >= 0)); br.appendChild(b); });
      });
      tulis.hidden = !x.lain;
    }
    function susun() {
      var t = x.opsi.filter(function (o) { return x.pilih.indexOf(o) >= 0; }), k = x.lain ? String(nilai(tulis)).replace(/\s+/g, ' ').trim() : ''; if (k) t.push(k);
      var h = t.join(', '), m = el.maxLength > 0 ? el.maxLength : 300; if (h.length > m) return false; nilai(el, h); kabari(el); return true;
    }
    kotak.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pc]'); if (!b) return; e.stopPropagation(); var o = b.getAttribute('data-pc');
      if (!o) { x.lain = !x.lain; if (!x.lain) nilai(tulis, ''); }
      else { var i = x.pilih.indexOf(o); if (i >= 0) x.pilih.splice(i, 1); else x.pilih.push(o); }
      if (!susun() && o) x.pilih.splice(x.pilih.indexOf(o), 1);
      try { if (window.Suara && window.Suara.tap) window.Suara.tap(); } catch (er) { /* */ }
      gambar(); if (!o && x.lain) try { tulis.focus(); } catch (er) { /* */ }
    });
    tulis.addEventListener('input', function (e) { e.stopPropagation(); susun(); });
    x.segar = function () {
      var k = d[2] ? d[2](el) : ''; if (k === x.kunci) return; var awal = x.kunci === null; x.kunci = k;
      x.kel = kelompok(d[1](k)); x.opsi = []; x.kel.forEach(function (g) { x.opsi = x.opsi.concat(g[1]); });
      if (awal) urai(); else { x.pilih = x.pilih.filter(function (o) { return x.opsi.indexOf(o) >= 0; }); susun(); gambar(); }
    };
    dengar(el, urai); x.segar(); HIDUP.push(x);
  }

  /* Jam: pilih jam dan menit, yang tersimpan tetap JJ:MM */
  function pasangJam(el) {
    el._pc = 1; var w = document.createElement('div'), a = document.createElement('select'), t = document.createElement('span'), b = document.createElement('select'), m = String(nilai(el)).match(/^(\d{2}):(\d{2})$/);
    function isi(s, n, j, v) { var h = '<option value="">' + j + '</option>', i; for (i = 0; i < n; i++) { var q = ('0' + i).slice(-2); h += '<option' + (q === v ? ' selected' : '') + '>' + q + '</option>'; } s.innerHTML = h; s.setAttribute('aria-label', j); }
    isi(a, 24, 'Jam', m ? m[1] : ''); isi(b, 60, 'Menit', m ? m[2] : ''); t.textContent = ':'; w.className = 'pcJam'; w.appendChild(a); w.appendChild(t); w.appendChild(b);
    el.type = 'hidden'; el.parentNode.insertBefore(w, el.nextSibling);
    function ubah() { el.value = a.value && b.value ? a.value + ':' + b.value : ''; kabari(el); w.classList.toggle('ok', !!(a.value && b.value)); }
    a.onchange = b.onchange = ubah; w.classList.toggle('ok', !!m);
  }
  /* Berat: tetap diisi angka, diberi tanda kalau tidak wajar (aturan lolos / tidaknya tetap punya layar lama) */
  function pasangTon(el) {
    el._pc = 1; var p = document.createElement('div'); p.className = 'pcWas'; p.hidden = true; el.parentNode.insertBefore(p, el.nextSibling);
    function angka(e) { return e ? parseFloat(String(e.value).replace(',', '.')) : NaN; }
    function cek() {
      var n = angka(el), d = el.id.replace(/_.*/, '_'), mu = angka(document.getElementById(d + 'tonMuat')), bo = angka(document.getElementById(d + 'tonBongkar')), s = '';
      if (String(el.value).length >= 2 && !(n >= 5 && n <= 80)) s = 'Tidak wajar. Berat biasanya 5 sampai 80 ton, cocokkan dengan kertas.';
      else if (/tonBongkar$/.test(el.id) && mu > 0 && bo > mu + 1) s = 'Bongkar lebih berat dari muat. Cocokkan dengan kertas.';
      p.textContent = s; p.hidden = !s;
    }
    el.addEventListener('input', cek); cek();
  }
  /* Ketik 2 huruf nama, lalu ketuk namanya */
  function pasangNama(el) {
    var tb = document.getElementById('btnManual') || document.getElementById('tMasuk'); if (!tb) return; el._pc = 1;
    var w = document.createElement('div'); w.className = 'pcNama'; w.hidden = true; el.parentNode.parentNode.insertBefore(w, el.parentNode.nextSibling);
    function gambar() {
      var q = String(nilai(el)).toUpperCase().replace(/\s+/g, ' ').trim(), L = []; el.removeAttribute('list'); w.innerHTML = '';
      if (q.length >= 2 && !/\d/.test(q)) L = [].map.call(document.querySelectorAll('#dlIdManual option'), function (o) { return o.value; }).filter(function (n) { return n.toUpperCase().indexOf(q) >= 0; }).slice(0, 8);
      L.forEach(function (n) { var b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = function () { el.value = n; tb.click(); }; w.appendChild(b); }); w.hidden = !L.length;
    }
    el.addEventListener('input', gambar); dengar(el, gambar);
  }

  function periksa() {
    HIDUP = HIDUP.filter(function (x) { return x.el.isConnected; });
    DAFTAR.forEach(function (d) { [].forEach.call(document.querySelectorAll(d[0]), function (el) { if (!el._pc) pasang(el, d); }); });
    [].forEach.call(document.querySelectorAll('input[data-j="jam"]'), function (el) { if (!el._pc) pasangJam(el); });
    [].forEach.call(document.querySelectorAll('input[data-j="ton"]'), function (el) { if (!el._pc) pasangTon(el); });
    var n = document.getElementById('idManual'); if (n && !n._pc) pasangNama(n);
    HIDUP.forEach(function (x) { x.segar(); });
  }
  function mulai() { gaya(); periksa(); new MutationObserver(periksa).observe(document.body, { childList: true, subtree: true }); document.addEventListener('click', function () { setTimeout(periksa, 0); }); }
  window.WHL_PILIH_CEPAT = { periksa: periksa, P2H: P2H };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
