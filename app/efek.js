/* efek-app-1jan (1 Jan 2027, permintaan pimpinan): 12 efek tampilan untuk SEMUA layar App WHL, satu berkas + efek.css.
 * Dashboard: 1 angka menghitung naik, 2 angka grafik saat disentuh, 3 peta warna, 4 saringan tanpa kedip, 5 titik online berdenyut, 6 menu samping bisa dilipat (tablet/laptop).
 * Umpan balik: 7 kerangka berkilau, 8 tombol memuat, 9 notifikasi berikon, 10 tanda tersalin, 11 pesan forum tampil dulu, 12 garis muat di atas.
 * Hanya tampilan: tidak mengubah data, isi kiriman, atau jawaban server. Berkas ini gagal = app jalan seperti biasa.
 * HP hemat / "kurangi gerakan": gerakan dimatikan, keterangan (angka grafik, tombol memuat, tersalin) tetap ada.
 * UANG, ACC, UJ: tidak pernah ditandai berhasil sebelum server menjawab. */
(function () {
  'use strict';
  var D = document, H = D.documentElement;
  function hemat() { try { return !!(window.WHL_RASA && window.WHL_RASA.hemat()); } catch (e) { return false; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function aman(f) { return function () { try { return f.apply(this, arguments); } catch (e) { /* tampilan saja */ } }; }
  function larik(x) { return Array.prototype.slice.call(x); }

  /* ---------- 1. angka menghitung naik: angka besar di kepala tiap layar. Tulisan akhir = tulisan asli, persis ---------- */
  var LALU = {}, ANGKA = /^(\s*(?:Rp\s*)?)(\d{1,3}(?:\.\d{3})*)(?:,(\d{1,2}))?(\s*)$/;
  function simpul(b) { var w = D.createTreeWalker(b, 4), n; while ((n = w.nextNode())) if (n.nodeValue.trim()) { if (/^\s*Rp\s*$/.test(n.nodeValue)) continue; return n; } return null; }
  function hitung(b) {
    if (b._ef || b.closest('.w3-angka,input,.w3-struk,[data-naik]') || b.querySelector('[data-naik]')) return; b._ef = 1;
    var n = simpul(b), m = n && ANGKA.exec(n.nodeValue); if (!m) return;
    var asli = n.nodeValue, v = Number(m[2].replace(/\./g, '') + (m[3] ? '.' + m[3] : '')), des = m[3] ? m[3].length : 0, lb = b.parentNode && b.parentNode.querySelector('small,em'), k = (b.closest('.lapis') || {}).className + '|' + (lb && lb !== b ? lb.textContent : ''), dari = LALU[k] || 0;
    LALU[k] = v; if (hemat() || !v || dari === v || D.hidden) return;
    var t0 = 0, kini = asli, selesai = false; function akhir() { if (selesai) return; selesai = true; if (n.nodeValue === kini) n.nodeValue = asli; }
    (function langkah(t) { if (selesai) return; if (n.nodeValue !== kini) { selesai = true; return; } /* modul sudah menulis angka baru: jangan ditimpa */
      if (t && !t0) t0 = t; var p = t ? Math.min(1, (t - t0) / 700) : 0; if (p >= 1 || !b.isConnected) { akhir(); return; }
      n.nodeValue = kini = m[1] + (dari + (v - dari) * (1 - Math.pow(1 - p, 3))).toLocaleString('id-ID', { minimumFractionDigits: des, maximumFractionDigits: des }) + m[4]; requestAnimationFrame(langkah); })(0);
    setTimeout(akhir, 1200);
  }

  /* ---------- 2. angka grafik saat disentuh / digeser ---------- */
  var GELEMBUNG = null, tutupT = 0, GR = '.w3-kolom,.w3-batang,.w3-garis,.slrGr';
  function titik(g, x) {
    var k = g.getBoundingClientRect(), L, i, r;
    if (g.matches('.w3-garis')) { L = JSON.parse(g.getAttribute('data-ef') || '[]'); if (!L.length) return null; var a = k.left + k.width * 10 / 340, w = k.width * 320 / 340; i = L.length < 2 ? 0 : Math.max(0, Math.min(L.length - 1, Math.round((x - a) / w * (L.length - 1)))); return { x: L.length < 2 ? k.left + k.width / 2 : a + w * i / (L.length - 1), y: k.top, l: L[i][0], v: L[i][1] }; }
    L = larik(g.matches('.slrGr') ? g.querySelectorAll('rect.k') : g.children); if (!L.length) return null; i = -1; var jr = 1e9; L.forEach(function (e, j) { var q = e.getBoundingClientRect(), d = Math.abs(q.left + q.width / 2 - x); if (d < jr) { jr = d; i = j; r = q; } });
    var e = L[i]; if (g.matches('.slrGr')) { var t = ((e.querySelector('title') || {}).textContent || '').split(': '); return { x: r.left + r.width / 2, y: k.top, l: t[0], v: t[1] || '', e: e }; }
    var b = e.querySelector('b'), em = e.querySelector('em'), ba = e.querySelector('i'), v = g.matches('.w3-batang') ? e.getAttribute('data-v') : b && b.textContent; if (v == null) return null;
    return { x: r.left + r.width / 2, y: ba ? ba.getBoundingClientRect().top : k.top, l: (g.matches('.w3-batang') ? (g.getAttribute('aria-label') || '') + (em ? ', tgl ' + em.textContent : '') : em ? em.textContent : ''), v: v, e: e };
  }
  function tutupG() { if (GELEMBUNG) GELEMBUNG.classList.remove('on'); larik(D.querySelectorAll('.ef-pilih')).forEach(function (e) { e.classList.remove('ef-pilih'); }); }
  var sentuh = aman(function (ev) {
    var t = ev.target; if (!t || !t.closest) return; var g = t.closest(GR), o = !g && t.closest('.dsaKolom'); if (o) g = o.querySelector(GR);
    if (!g) { if (ev.type === 'pointerdown') tutupG(); return; }
    var p = titik(g, ev.clientX); if (!p) return; clearTimeout(tutupT); tutupG(); if (p.e) p.e.classList.add('ef-pilih');
    if (!GELEMBUNG) { GELEMBUNG = D.createElement('div'); GELEMBUNG.className = 'ef-gelembung'; GELEMBUNG.setAttribute('aria-hidden', 'true'); D.body.appendChild(GELEMBUNG); }
    GELEMBUNG.innerHTML = '<b>' + esc(p.v) + '</b>' + (p.l ? '<span>' + esc(p.l) + '</span>' : ''); var w = GELEMBUNG.offsetWidth / 2 + 8;
    GELEMBUNG.style.left = Math.max(w, Math.min(window.innerWidth - w, p.x)) + 'px'; GELEMBUNG.style.top = Math.max(GELEMBUNG.offsetHeight + 12, p.y - 8) + 'px'; GELEMBUNG.classList.add('on'); tutupT = setTimeout(tutupG, 2200);
  });
  D.addEventListener('pointerdown', sentuh, { passive: true, capture: true }); D.addEventListener('pointermove', sentuh, { passive: true, capture: true });
  D.addEventListener('scroll', function (e) { if (GELEMBUNG && GELEMBUNG.classList.contains('on') && !(e.target.closest && e.target.closest('.w3-chips'))) tutupG(); }, { passive: true, capture: true });

  /* ---------- 3. peta warna. baris: [{l:'Trintin', d:[{t:'Sen 14', n:12}]}] ; n null = belum diisi (kotak garis putus) ---------- */
  function tingkat(n, m) { return n == null ? 'x' : !(n > 0) ? 0 : Math.max(1, Math.min(4, Math.ceil(n / m * 4))); }
  function kotak(x, m, sat) { var q = tingkat(x.n, m), v = x.n == null ? 'belum diisi' : Number(x.n).toLocaleString('id-ID') + ' ' + sat; return '<button type="button" class="ef-k t' + q + '" data-efk="' + esc(v) + '" data-efl="' + esc(x.t) + '" aria-label="' + esc(x.t + ', ' + v) + '">' + (x.k != null ? esc(x.k) : '') + '</button>'; }
  var KET = '<div class="ef-ket"><span>Sepi</span><i class="t0"></i><i class="t1"></i><i class="t2"></i><i class="t3"></i><i class="t4"></i><span>Ramai</span></div>';
  function maks(L) { return Math.max.apply(null, L.map(function (x) { return Number(x.n) || 0; }).concat([0])); }
  function petaBaris(B, sat) {
    B = (B || []).filter(function (b) { return b.d && b.d.length; }); if (!B.length) return ''; var K = B[0].d;
    return '<div class="ef-peta"><div class="ef-br" style="--n:' + K.length + '"><span></span>' + K.map(function (x) { return '<em>' + esc(String(x.h || '').replace(' ', '\n')) + '</em>'; }).join('') + '</div>'
      + B.map(function (b) { var m = maks(b.d); return '<div class="ef-br" style="--n:' + b.d.length + '"><span>' + esc(b.l) + '</span>' + b.d.map(function (x) { return kotak({ n: x.n, t: b.l + ', ' + x.t, k: x.n == null ? '' : x.n }, m, sat); }).join('') + '</div>'; }).join('') + KET + '<p>Warna dibanding hari tersibuk di baris yang sama.</p></div>';
  }
  /** kalender([{iso:'2026-12-14', n}], 'L') : mulai Senin */
  function petaKalender(L, sat) {
    L = (L || []).filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x.iso); }); if (L.length < 2) return '';
    var m = maks(L), a = new Date(L[0].iso + 'T00:00:00Z'), g = (a.getUTCDay() + 6) % 7, B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], h = '', i, A = {}; L.forEach(function (x) { A[x.iso] = x.n; });
    for (i = 0; i < g; i++) h += '<span></span>'; var z = new Date(L[L.length - 1].iso + 'T00:00:00Z'); if ((z - a) / 864e5 > 92) return '';
    for (; a <= z; a = new Date(+a + 864e5)) { var s = a.toISOString().slice(0, 10), t = a.getUTCDate(); h += kotak({ n: A[s] == null ? null : A[s], t: t + ' ' + B[a.getUTCMonth()], k: t }, m, sat); }
    return '<div class="ef-peta"><div class="ef-kal">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (x) { return '<em>' + x + '</em>'; }).join('') + h + '</div>' + KET + '</div>';
  }
  D.addEventListener('click', aman(function (ev) { var b = ev.target.closest && ev.target.closest('.ef-k'); if (!b) return; var p = b.closest('.ef-peta'), q = p.querySelector('.ef-isi'); larik(p.querySelectorAll('.ef-k.on')).forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on');
    if (!q) { q = D.createElement('div'); q.className = 'ef-isi'; q.setAttribute('role', 'status'); p.appendChild(q); } q.innerHTML = '<span>' + esc(b.getAttribute('data-efl')) + '</span><b>' + esc(b.getAttribute('data-efk')) + '</b>'; }));

  /* ---------- 4. saringan: pil bergeser dari pilihan lama ke baru, baris saringan tidak meloncat, isi memudar masuk ---------- */
  D.addEventListener('click', aman(function (ev) {
    var c = ev.target.closest && ev.target.closest('.saring button,.w3-chip'); if (!c) return;
    var bar = c.closest('.saring,.w3-chips'), akar = c.closest('.lapis,#isi,#lembar'); if (!bar || !akar) return;
    var kls = bar.classList.contains('saring') ? '.saring' : '.w3-chips', ke = larik(akar.querySelectorAll(kls)).indexOf(bar), lama = bar.querySelector('.on'), r0 = lama && lama.getBoundingClientRect(), gs = bar.scrollLeft, isiLama = bar.nextElementSibling;
    requestAnimationFrame(function () { requestAnimationFrame(aman(function () {
      var b = akar.querySelectorAll(kls)[ke]; if (!b) return; if (b !== bar) b.scrollLeft = gs; var on = b.querySelector('.on'); if (!on || on === lama) return;
      var r1 = on.getBoundingClientRect(), rb = b.getBoundingClientRect();
      if (r1.left < rb.left || r1.right > rb.right) { try { b.scrollTo({ left: on.offsetLeft - b.offsetLeft - 24, behavior: hemat() ? 'auto' : 'smooth' }); } catch (e) { b.scrollLeft = on.offsetLeft - b.offsetLeft - 24; } }
      if (hemat() || !on.animate) return;
      if (r0) on.animate([{ transform: 'translateX(' + Math.max(-120, Math.min(120, r0.left - r1.left)) + 'px)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
      var s = b.nextElementSibling, i = 0; if (s && s === isiLama) return; for (; s && i < 12; s = s.nextElementSibling, i++) if (getComputedStyle(s).position !== 'fixed') s.animate([{ opacity: .3, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    })); });
  }), true);

  /* ---------- 6. menu samping dilipat jadi ikon (tablet & laptop). Pilihan diingat di perangkat ini ---------- */
  var KR = 'whlMenuLipat';
  function lipat(v, awal) { H.classList.toggle('ef-rail', v); var t = D.getElementById('efLipat'); if (t) { t.setAttribute('aria-expanded', String(!v)); t.setAttribute('aria-label', v ? 'Buka menu samping' : 'Lipat menu samping'); t.title = v ? 'Buka menu' : 'Lipat menu'; } if (!awal) { try { localStorage.setItem(KR, v ? '1' : '0'); } catch (e) { /* */ } setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 260); } }
  function pasangRail() {
    var a = D.getElementById('layarApp'); if (!a || D.getElementById('efLipat')) return; var t = D.createElement('button'); t.type = 'button'; t.id = 'efLipat'; t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>'; a.appendChild(t);
    larik(a.querySelectorAll('.nav button')).forEach(function (b) { var n = larik(b.childNodes).filter(function (x) { return x.nodeType === 3; }).map(function (x) { return x.nodeValue.trim(); }).join(''); if (n && !b.getAttribute('aria-label')) { b.setAttribute('aria-label', n); b.title = n; } });
    t.addEventListener('click', function (e) { e.stopPropagation(); lipat(!H.classList.contains('ef-rail')); }); var v = '0'; try { v = localStorage.getItem(KR); } catch (e) { /* */ } lipat(v === '1', true);
  }

  /* ---------- 7. kerangka berkilau di layar yang isinya baru "Memuat..." ---------- */
  function cekRangka(el) { var p = el.querySelector('.putar'), ada = !!p && !p.closest('button,.chip') && el.textContent.trim().length < 90 && !el.querySelector('.kr,.w3-tunggu,input,img,.ef-peta'); el.classList.toggle('ef-rangka', ada); }

  /* ---------- 8 + 12. tombol memuat & garis muat: menumpang panggilan server yang dipicu ketukan. Permintaan dan jawabannya diteruskan apa adanya ---------- */
  var TBL = null, tTbl = 0, tKetuk = 0, jalan = 0, garis = null, gT = 0, gP = 0, gI = 0;
  D.addEventListener('click', aman(function (ev) { tKetuk = Date.now(); var b = ev.target.closest && ev.target.closest('button.tUtama,button.w3-utama'); TBL = b && !b.disabled ? b : null; tTbl = tKetuk; }), true);
  function atur(p) { gP = p; garis.firstChild.style.transform = 'scaleX(' + p + ')'; }
  function mulaiGaris() {
    if (jalan++ > 0) return; clearTimeout(gT); gT = setTimeout(function () { if (!jalan) return; if (!garis) { garis = D.createElement('div'); garis.className = 'ef-garis'; garis.setAttribute('aria-hidden', 'true'); garis.innerHTML = '<i></i>'; D.body.appendChild(garis); }
      atur(0); void garis.offsetWidth; garis.classList.add('on'); atur(.18); clearInterval(gI); gI = setInterval(function () { atur(gP + (.92 - gP) * .12); }, 350); }, 160);
  }
  function akhirGaris() { if (jalan > 0) jalan--; if (jalan) return; clearTimeout(gT); clearInterval(gI); if (garis && garis.classList.contains('on')) { atur(1); gT = setTimeout(function () { if (!jalan) garis.classList.remove('on'); }, 260); } }
  function sibuk(b) { b._efN = (b._efN || 0) + 1; if (getComputedStyle(b).position === 'static') b.classList.add('ef-rel'); b.classList.add('ef-sibuk'); b.setAttribute('aria-busy', 'true'); }
  function lepas(b) { b._efN = Math.max(0, (b._efN || 1) - 1); if (b._efN) return; b.classList.remove('ef-sibuk', 'ef-rel'); b.removeAttribute('aria-busy'); }
  var asliFetch = window.fetch;
  if (asliFetch) window.fetch = function (u, o) {
    var j = asliFetch.apply(this, arguments);
    try {
      var a = String(u && u.url || u), kini = Date.now();
      if (/script\.google(usercontent)?\.com|\/api\//.test(a) && kini - tKetuk < 1500) {
        mulaiGaris(); var b = TBL && TBL.isConnected && kini - tTbl < 1200 && !TBL.disabled && !TBL.querySelector('.putar') ? TBL : null, tamat = false; if (b) sibuk(b);
        var usai = aman(function () { if (tamat) return; tamat = true; akhirGaris(); if (b) lepas(b); }); j.then(usai, usai); setTimeout(usai, 30000); /* jaga-jaga: tombol tidak pernah terkunci */
      }
    } catch (e) { /* */ }
    return j;
  };

  /* ---------- 9. notifikasi: ikon menurut isi pesannya ---------- */
  function jenisRoti(t) { return /gagal|tidak bisa|tidak dapat|salah|ditolak|galat|terputus|error/i.test(t) ? 'salah' : /belum|wajib|isi dulu|pilih dulu|cek |tunggu|mengirim|memuat|sedang/i.test(t) ? 'info' : /berhasil|tersimpan|disimpan|terkirim|tersalin|disalin|selesai|dihapus|dibatalkan|✅/i.test(t) ? 'beres' : 'info'; }
  function pasangRoti() { var r = D.getElementById('roti'); if (!r || !window.MutationObserver) return; new MutationObserver(aman(function () { var j = jenisRoti(r.textContent); if (r.getAttribute('data-efj') !== j) r.setAttribute('data-efj', j); })).observe(r, { childList: true, characterData: true, subtree: true }); }

  /* ---------- 10. tanda tersalin di tombol yang ditekan (hanya kalau salinnya benar berhasil) ---------- */
  var KLIK = null, tKlik = 0; D.addEventListener('click', function (ev) { KLIK = ev.target.closest && ev.target.closest('button'); tKlik = Date.now(); }, true);
  function tersalin() { var b = KLIK; if (!b || !b.isConnected || Date.now() - tKlik > 3000 || b.classList.contains('ef-salin')) return; if (getComputedStyle(b).position === 'static') b.classList.add('ef-rel'); b.classList.add('ef-salin'); setTimeout(function () { b.classList.remove('ef-salin', 'ef-rel'); }, 1500); }
  try { var cb = navigator.clipboard, wt = cb && cb.writeText; if (wt) cb.writeText = function (t) { var j = wt.call(cb, t); j.then(aman(tersalin), function () { }); return j; }; } catch (e) { /* */ }
  try { var ec = D.execCommand; if (ec) D.execCommand = function (k) { var h = ec.apply(D, arguments); if (h && /^copy$/i.test(k)) aman(tersalin)(); return h; }; } catch (e) { /* */ }

  /* ---------- pengamat tunggal: dikumpulkan per bingkai supaya ringan ---------- */
  var ANT = [], jadwal = false, BESAR = '.w3-total>b:not(.teks),.w3-total>.w3-rp,.g3Tekan>b', WADAH = '.ksnIsi,.w3-isi';
  var kerja = aman(function () {
    jadwal = false; var L = ANT; ANT = []; var W = [];
    L.forEach(function (n) { if (!n.isConnected) return; if (n.matches(BESAR)) hitung(n); larik(n.querySelectorAll(BESAR)).forEach(hitung); var w = n.closest(WADAH); if (w && W.indexOf(w) < 0) W.push(w); larik(n.querySelectorAll(WADAH)).forEach(function (x) { if (W.indexOf(x) < 0) W.push(x); }); });
    larik(D.querySelectorAll('.ef-rangka')).forEach(function (x) { if (W.indexOf(x) < 0) W.push(x); }); W.forEach(cekRangka);
  });
  function mulai() {
    aman(pasangRail)(); aman(pasangRoti)(); if (!window.MutationObserver) return;
    new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) for (var j = 0; j < M[i].addedNodes.length; j++) { var n = M[i].addedNodes[j]; if (n.nodeType === 1 && ANT.length < 400) ANT.push(n); } if (ANT.length && !jadwal) { jadwal = true; requestAnimationFrame(kerja); } }).observe(D.body, { childList: true, subtree: true });
  }
  if (D.body && D.getElementById('layarApp')) mulai(); else D.addEventListener('DOMContentLoaded', mulai);
  window.WHL_EFEK = { petaBaris: petaBaris, petaKalender: petaKalender, jenisRoti: jenisRoti, lipat: lipat };
})();
