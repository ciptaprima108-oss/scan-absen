/* WHL App — KUOTA 107 ke PORT di dalam app (app-kuota107-12des, Dodi 12 Des 2026). Site SERVO saja.
 * Server: DASHBOARD KuotaApp.gs, pusatKuota(token, 'muat' | 'simpanVendor' | 'catat', data). Sheet sama dengan halaman web kalkulator.
 * Hitungan = salinan halaman web (kuota-bulat-4des); hasil yang dicatat dihitung lagi di server dengan rumus yang sama. */
(function () {
  'use strict';
  var API = window.WHL_API, FN = 'pusatKuota';
  var CTX = null, URL_WEB = '', el = null, D = null, V = [], SIDIK = '', TOTAL = '100', memuat = false, sibuk = '', galat = '', info = null, AWAL = '', YAKIN = '', yakinT = null, KIRIM = {}, urut = 0, SIAPA = '';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  /* ---------- hitungan (salinan halaman web) ---------- */
  function bulat(v) { return Math.max(0, Math.floor(Number(String(v).replace(',', '.')) || 0)); }
  function bagi(vendors, total) {
    var list = vendors.filter(function (v) { return v.name && v.rit > 0; }), sumRit = list.reduce(function (a, v) { return a + v.rit; }, 0), hasil;
    if (sumRit <= 0 || total <= 0) hasil = list.map(function (v) { return { name: v.name, rit: v.rit, pct: 0, jatah: 0 }; });
    else {
      var raw = list.map(function (v) { var exact = (v.rit / sumRit) * total; return { name: v.name, rit: v.rit, pct: v.rit / sumRit, exact: exact, floor: Math.floor(exact) }; });
      var sisa = total - raw.reduce(function (a, r) { return a + r.floor; }, 0), o = raw.slice().sort(function (a, b) { return (b.exact - b.floor) - (a.exact - a.floor); });
      for (var i = 0; i < sisa; i++) o[i % o.length].floor += 1;
      hasil = raw.map(function (r) { return { name: r.name, rit: r.rit, pct: r.pct, jatah: r.floor }; });
    }
    return hasil.sort(function (a, b) { return b.jatah - a.jatah; });
  }
  function persen(p) { return (p * 100).toFixed(1).replace('.', ',') + '%'; }
  function waktu(iso) { var d = new Date(iso); return isNaN(d) ? iso : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }

  /* ---------- jaringan ---------- */
  function boleh(S) { S = S || sesi(); var u = S && S.user, A = (u && u.apps) || []; return !!(u && u.peran !== 'driver' && API && API.Pusat && API.Pusat.punya && API.Pusat.punya(FN) && (A.indexOf('*') >= 0 || A.indexOf('ritase') >= 0)); }
  function panggil(aksi, data) { var S = sesi(); return API.Pusat.panggil(FN, [S && S.tokenPusat, aksi, data || null], 45000); }
  function habis(h) { if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return true; } return false; }
  function berubah() { return JSON.stringify(V) !== AWAL; }
  function cid(k) { /* isi sama = cid sama: kirim ulang sesudah sinyal putus tidak mencatat dua kali */
    var isi = JSON.stringify([V, k === 'catat' ? TOTAL : SIDIK]), s = KIRIM[k];
    if (!s || s.isi !== isi) { var c = ''; try { c = crypto.randomUUID(); } catch (e) { c = 'kuota-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12); } s = KIRIM[k] = { isi: isi, cid: c }; }
    return s.cid;
  }
  function muat() {
    var no = ++urut; memuat = true; galat = ''; gambar();
    panggil('muat').then(function (h) { if (no !== urut || !el) return; memuat = false; if (habis(h)) return; if (!h || !h.ok) galat = (h && h.pesan) || 'Gagal memuat.'; else { D = h; pasang(h.vendor, h.sidik); } gambar(); },
      function (e) { if (no !== urut || !el) return; memuat = false; galat = (e && e.message) || 'Tidak tersambung. Cek sinyal lalu coba lagi.'; gambar(); });
  }
  function pasang(L, s) { V = (L && L.length ? L : [{ name: '', rit: 0 }]).map(function (v) { return { name: v.name, rit: v.rit }; }); SIDIK = s; AWAL = JSON.stringify(V); }
  function kirim(aksi) {
    if (sibuk) return; info = null; sibuk = aksi; gambar();
    panggil(aksi, aksi === 'catat' ? { vendor: V, total: TOTAL, cid: cid(aksi) } : { vendor: V, sidik: SIDIK, cid: cid(aksi) }).then(function (h) {
      sibuk = ''; if (habis(h) || !el) return;
      if (!h || !h.ok) { info = { k: aksi, m: 1, t: (h && h.pesan) || 'Gagal menyimpan.', bentrok: !!(h && h.bentrok) }; return gambar(); }
      if (aksi === 'catat') { D.riwayat = h.riwayat || D.riwayat; info = { k: aksi, t: 'Hasil dicatat ke riwayat.' }; } else { pasang(h.vendor || V, h.sidik); info = { k: aksi, t: 'Daftar vendor tersimpan.' }; }
      KIRIM[aksi] = null; gambar();
    }, function (e) { sibuk = ''; if (!el) return; info = { k: aksi, m: 1, t: ((e && e.message) || 'Tidak tersambung.') + ' Ketuk lagi, tidak akan tercatat dua kali.' }; gambar(); });
  }

  /* ---------- gaya & gambar ---------- */
  function gaya() {
    if (document.getElementById('kuoGaya')) return; var s = document.createElement('style'); s.id = 'kuoGaya';
    s.textContent = '.kuoLapis .ksnIsi{overflow-x:hidden;padding-bottom:calc(28px + env(safe-area-inset-bottom))}.kuoLapis .isian{font-size:16px;min-height:48px;padding:10px 12px;box-sizing:border-box;width:100%;min-width:0}.kuoTot{display:flex;align-items:center;gap:12px}.kuoTot label{flex:1;font-weight:700;line-height:1.35}.kuoTot .isian{width:120px;flex:none;font-size:24px;font-weight:800;text-align:right}'
      + '.kuoB{padding:12px 0;border-top:1px solid var(--garis)}.kuoB:first-child{border-top:0;padding-top:0}.kuoB .a{display:flex;align-items:baseline;gap:10px}.kuoB .a b{flex:1;min-width:0;overflow-wrap:anywhere}.kuoB .p{color:var(--redup);font-size:13px;font-variant-numeric:tabular-nums}.kuoB .j{font-size:20px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}.kuoB small{color:var(--redup);font-size:12.5px}.kuoBar{height:8px;border-radius:99px;background:var(--panel2);margin-top:7px;overflow:hidden}.kuoBar i{display:block;height:100%;border-radius:99px;background:var(--utama)}.kuoJml{display:flex;justify-content:space-between;gap:10px}'
      + '.kuoV{display:grid;grid-template-columns:minmax(0,1fr) 92px 52px;gap:8px;margin-bottom:8px;align-items:center}.kuoV .isian.r{text-align:right}.kuoV button{min-height:48px;border-radius:14px;border:1px solid var(--garis);background:none;color:var(--tMerah);font-size:20px;cursor:pointer;padding:0}.kuoV button.y{border-color:var(--merah);font-size:12.5px;font-weight:800}.kuoK{font-size:12.5px;color:var(--redup);font-weight:700}'
      + '.kuoAksi{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}.kuoAksi button{min-height:50px;margin:0;font-size:15.5px}.kuoAksi button:disabled{opacity:.5}.kuoInfo{margin:10px 0 0;font-size:13.5px;line-height:1.45;color:var(--tHijau)}.kuoInfo.m{color:var(--tMerah)}.kuoR{padding:12px 0;border-top:1px solid var(--garis)}.kuoR:first-child{border-top:0;padding-top:0}.kuoR .h{display:flex;justify-content:space-between;gap:10px;font-weight:800;font-size:14px;margin-bottom:4px}.kuoR .i{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;line-height:1.7;font-variant-numeric:tabular-nums}.kuoR .i span:first-child{min-width:0;overflow-wrap:anywhere}.kuoR .i span:last-child{white-space:nowrap;color:var(--redup)}'
      + '.kuoLapis button:focus-visible,.kuoLapis .isian:focus-visible{outline:3px solid var(--aksen);outline-offset:2px}@media(min-width:900px){.kuoDua{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:0 18px;align-items:start}}';
    document.head.appendChild(s);
  }
  function infoHtml(k) { return info && info.k === k ? '<p class="kuoInfo' + (info.m ? ' m' : '') + '" role="status">' + esc(info.t) + (info.bentrok ? ' <button type="button" class="tKecil" data-g="ulang" style="min-height:44px">Muat ulang</button>' : '') + '</p>' : ''; }
  function hasilHtml() {
    var T = bulat(TOTAL), R = bagi(V, T), n = R.reduce(function (a, r) { return a + r.jatah; }, 0);
    if (!R.length) return '<div class="kosong">Isi minimal satu vendor (nama dan ritase di atas 0) untuk melihat pembagian.</div>';
    return R.map(function (r) { return '<div class="kuoB"><div class="a"><b>' + esc(r.name) + '</b><span class="p">' + persen(r.pct) + '</span><span class="j">' + r.jatah + ' rit</span></div><small>Histori BSR-107: ' + r.rit + ' rit</small><div class="kuoBar"><i style="width:' + Math.min(100, r.pct * 100) + '%"></i></div></div>'; }).join('')
      + '<div class="kuoB kuoJml"><b>Total dibagikan</b><b' + (n !== T ? ' style="color:var(--tKuning)"' : '') + '>' + n + ' / ' + T + ' rit</b></div>';
  }
  function tombol() { var ada = bagi(V, bulat(TOTAL)).length > 0; return '<div class="kuoAksi"><button type="button" class="tKecil" data-g="jpg"' + (ada ? '' : ' disabled') + '>Ekspor JPG</button><button type="button" class="tUtama" data-g="catat"' + (ada && !sibuk ? '' : ' disabled') + '>' + (sibuk === 'catat' ? 'Mencatat…' : 'Catat ke riwayat') + '</button></div>' + infoHtml('catat'); }
  function riwayatHtml() {
    var R = (D && D.riwayat) || []; if (!R.length) return '<div class="kosong">Belum ada pembagian yang dicatat.</div>';
    return R.map(function (g) { return '<div class="kuoR"><div class="h"><span>' + esc(waktu(g.waktu)) + '</span><span>Total ' + g.total + ' rit</span></div>' + g.isi.map(function (i) { return '<div class="i"><span>' + esc(i.name) + '</span><span>' + i.jatah + ' rit · ' + persen(i.pct) + '</span></div>'; }).join('') + '</div>'; }).join('');
  }
  function barisVendor(v, i) {
    return '<div class="kuoV"><input class="isian" data-f="n' + i + '" aria-label="Nama vendor ' + (i + 1) + '" placeholder="Nama vendor" maxlength="60" autocomplete="off" value="' + esc(v.name) + '"><input class="isian r" data-f="r' + i + '" aria-label="Ritase ' + esc(v.name || 'vendor ' + (i + 1)) + '" inputmode="numeric" autocomplete="off" value="' + esc(v.rit) + '"><button type="button" data-g="hapus:' + i + '" aria-label="Hapus ' + esc(v.name || 'vendor') + '"' + (YAKIN === 'h' + i ? ' class="y">Hapus?' : '>×') + '</button></div>';
  }
  function isi() {
    if (!D) return memuat ? '<div class="kartu" aria-live="polite"><div class="kosong"><span class="putar"></span> Memuat data kuota…</div></div>' : '<div class="kartu" role="alert"><b>Belum bisa dimuat</b><p style="line-height:1.5;margin:6px 0 12px">' + esc(galat) + '</p><div class="kuoAksi"><button type="button" class="tKecil" data-g="ulang">Coba lagi</button><button type="button" class="tKecil" data-g="web">Buka versi web</button></div></div>';
    return (galat ? '<div class="kartu" role="alert">' + esc(galat) + '</div>' : '') + '<div class="kuoDua"><div><div class="kartu kuoTot"><label for="kuoTotal">Kuota 107 ke PORT (rit)</label><input id="kuoTotal" class="isian" data-f="total" inputmode="numeric" autocomplete="off" value="' + esc(TOTAL) + '"></div><h2 class="bag">Jatah per vendor</h2><div class="kartu"><div id="kuoHasil" aria-live="polite">' + hasilHtml() + '</div><div id="kuoTombol">' + tombol() + '</div></div></div>'
      + '<div><h2 class="bag">Ritase histori BSR-107</h2><div class="kartu"><div class="kuoV kuoK"><span>Vendor</span><span style="text-align:right">Ritase</span><span></span></div>' + V.map(barisVendor).join('')
      + '<div class="kuoAksi"><button type="button" class="tKecil" data-g="tambah">Tambah vendor</button><button type="button" class="tUtama" data-g="simpanVendor"' + (sibuk || !berubah() ? ' disabled' : '') + '>' + (sibuk === 'simpanVendor' ? 'Menyimpan…' : 'Simpan vendor') + '</button></div>' + infoHtml('simpanVendor') + '</div><h2 class="bag">Riwayat pembagian</h2><div class="kartu">' + riwayatHtml() + '</div></div></div><button type="button" class="tKecil" data-g="web" style="width:100%;min-height:50px">Buka versi web</button>';
  }
  function gambar() {
    if (el && !document.body.contains(el)) el = null;
    if (!el) { gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis kuoLapis'; document.body.appendChild(el); var e = el; requestAnimationFrame(function () { e.classList.add('tampil'); }); el.addEventListener('click', klik); el.addEventListener('input', ketik); }
    var g = el.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0, a = document.activeElement, f = a && el.contains(a) ? a.getAttribute('data-f') : '';
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-g="kembali" aria-label="Kembali">‹</button><div class="nm">Hauling<b>Kuota 107 ke PORT</b></div></div><div class="ksnIsi">' + isi() + '</div>';
    el.querySelector('.ksnIsi').scrollTop = y; if (f) { var q = el.querySelector('[data-f="' + f + '"]'); if (q) { q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e2) { /* */ } } }
  }
  function segar() { var h = document.getElementById('kuoHasil'), t = document.getElementById('kuoTombol'), s = el.querySelector('[data-g="simpanVendor"]'); if (h) h.innerHTML = hasilHtml(); if (t) t.innerHTML = tombol(); if (s) s.disabled = !!sibuk || !berubah(); }
  function ketik(ev) {
    var e = ev.target, f = e.getAttribute('data-f'); if (!f) return;
    if (f === 'total') TOTAL = e.value; else { var v = V[Number(f.slice(1))]; if (!v) return; if (f[0] === 'n') v.name = e.value; else v.rit = Math.max(0, Number(String(e.value).replace(',', '.')) || 0); }
    info = null; segar();
  }
  function klik(ev) {
    var b = ev.target.closest('[data-g]'); if (!b || b.disabled) return; var g = b.getAttribute('data-g');
    if (g === 'kembali') return kembali(); if (g === 'web') return web(); if (g === 'ulang') { info = null; return muat(); }
    if (g === 'tambah') { V.push({ name: '', rit: 0 }); gambar(); var q = el.querySelector('[data-f="n' + (V.length - 1) + '"]'); if (q) q.focus(); return; }
    if (g.indexOf('hapus:') === 0) {
      var i = Number(g.slice(6)), v = V[i]; if (!v || sibuk) return;
      if ((v.name || v.rit) && YAKIN !== 'h' + i) { YAKIN = 'h' + i; clearTimeout(yakinT); yakinT = setTimeout(function () { YAKIN = ''; if (el) gambar(); }, 3500); return gambar(); }
      YAKIN = ''; clearTimeout(yakinT); V.splice(i, 1); return gambar();
    }
    if (g === 'catat' || g === 'simpanVendor') return kirim(g); if (g === 'jpg') return jpg();
  }
  function web() { if (CTX && CTX.lengkap && URL_WEB) CTX.lengkap(URL_WEB); }

  /* ---------- JPG (tata letak sama dengan halaman web) ---------- */
  function jpgKanvas(R, T, kini) {
    var sk = 2, W = 720, X = 36, RH = 72, H = 168 + R.length * RH + 130, c = document.createElement('canvas'), x, y = 50, F = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif'; c.width = W * sk; c.height = H * sk; x = c.getContext('2d'); x.scale(sk, sk);
    function kt(a, b, w, h, r, isi) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); x.fillStyle = isi; x.fill(); }
    function tx(t, a, b, f, w, kanan) { x.font = f + ' ' + F; x.fillStyle = w; var l = x.measureText(t).width; x.fillText(t, kanan ? a - l : a, b); return l; }
    function gr(b) { x.strokeStyle = '#d3dad7'; x.lineWidth = 1; x.beginPath(); x.moveTo(X, b); x.lineTo(W - X, b); x.stroke(); }
    x.fillStyle = '#eef1f0'; x.fillRect(0, 0, W, H); kt(16, 16, W - 32, H - 32, 16, '#ffffff'); x.strokeStyle = '#d3dad7'; x.lineWidth = 1; x.stroke(); x.textBaseline = 'alphabetic';
    tx('Pembagian Kuota Ritase', X, y, '700 28px', '#1b2422'); y += 22; tx(kini.toLocaleString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }), X, y, '500 12.5px', '#5b6a67'); y += 20; gr(y); y += 30;
    R.forEach(function (r) {
      var jw = tx(r.jatah + ' rit', W - X, y, '600 15px', '#1f6f6b', 1), pw = tx(persen(r.pct), W - X - jw - 14, y, '500 12.5px', '#5b6a67', 1), nm = r.name; x.font = '600 15px ' + F;
      while (nm.length > 4 && x.measureText(nm).width > W - 2 * X - jw - pw - 40) nm = nm.slice(0, -2);
      tx(nm === r.name ? nm : nm + '…', X, y, '600 15px', '#1b2422'); tx('Histori BSR-107: ' + r.rit + ' rit', X, y + 17, '500 12px', '#5b6a67'); kt(X, y + 27, W - X * 2, 6, 3, '#e4e9e7'); kt(X, y + 27, Math.max(6, (W - X * 2) * Math.min(1, r.pct)), 6, 3, '#c1560f'); y += RH;
    });
    gr(y - RH + 42); var sy = y - RH + 72; tx('Total dibagikan', X, sy, '500 12.5px', '#5b6a67'); tx(R.reduce(function (a, r) { return a + r.jatah; }, 0) + ' / ' + T + ' rit', W - X, sy, '700 17px', '#1f6f6b', 1);
    kt(X, sy + 18, W - X * 2, 46, 10, '#f4e1d3'); tx('Kuota dibagi sesuai ritase BSR-107 angkutan masing-masing vendor.', X + 12, sy + 45, '500 12.5px', '#7c3908'); return c;
  }
  function jpg() {
    var T = bulat(TOTAL), R = bagi(V, T); if (!R.length || !window.WHL_BERKAS) return;
    var kini = new Date(), d = new Date(kini.getTime() - kini.getTimezoneOffset() * 60000).toISOString().slice(0, 10), b64 = jpgKanvas(R, T, kini).toDataURL('image/jpeg', 0.95).split(',')[1];
    window.WHL_BERKAS.buka('Kuota-107-Port-' + d + '.jpg', b64, 'image/jpeg').then(function () { roti('Gambar pembagian kuota siap.'); }, function () { roti('Gambar gagal dibuat.'); });
  }
  function tutup() { if (!el) return false; var d = el; el = null; urut++; memuat = false; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function kembali() {
    if (!el) return false;
    if (D && berubah() && YAKIN !== 'buang') { YAKIN = 'buang'; clearTimeout(yakinT); yakinT = setTimeout(function () { YAKIN = ''; }, 4000); roti('Daftar vendor belum disimpan. Tekan Kembali sekali lagi untuk keluar.'); return true; }
    YAKIN = ''; return tutup();
  }
  function buka(c, url) { CTX = c || CTX; URL_WEB = url || URL_WEB; var S = sesi(), id = S && S.user ? String(S.user.nrp || S.user.nama) : ''; if (id !== SIAPA) lupakan(); SIAPA = id; info = null; if (!boleh(S)) { web(); return; } D = null; muat(); }
  function lupakan() { D = null; V = []; AWAL = JSON.stringify(V); SIDIK = ''; TOTAL = '100'; KIRIM = {}; info = null; SIAPA = ''; tutup(); }
  function cocok(u, S) { return String(u || '').indexOf('AKfycbwCMZzfqXSnNpl0wHb9UIaWcmHOuX-4pKmZmP532go0s3jrqh4pxoKM1oeq1IQtAHI') >= 0 && boleh(S); } /* alamat kalkulator Kuota 107 -> layar app */
  window.WHL_KUOTA = { boleh: boleh, cocok: cocok, buka: buka, kembali: kembali, lupakan: lupakan, _uji: { bulat: bulat, bagi: bagi } };
})();
