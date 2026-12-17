/* WHL App — KUOTA 107 ke PORT di dalam app (app-kuota107-12des, Dodi 12 Des 2026). Site SERVO saja.
 * Server: DASHBOARD KuotaApp.gs, pusatKuota(token, 'muat' | 'simpanVendor' | 'catat', data). Sheet sama dengan halaman web kalkulator.
 * Hitungan = salinan halaman web (kuota-bulat-4des); hasil yang dicatat dihitung lagi di server dengan rumus yang sama.
 * gaya-a-kuota-15des (Gepi): susunan layar gaya A (WHL_3D): kuota besar di kepala, tab Jatah / Vendor / Riwayat, donat pembagian. Rumus bagi(), kiriman, dan gambar JPG tidak berubah. */
(function () {
  'use strict';
  var W = window.WHL_3D, TAB = 0, API = window.WHL_API, FN = 'pusatKuota', WARNA = ['#1b6fc9', '#e8a224', '#17a06a', '#d8434a', '#8064dc', '#14a3a8'];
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
      if (!h || !h.ok) { info = { k: aksi, m: 1, t: (h && h.pesan) || 'Gagal menyimpan.', bentrok: !!(h && h.bentrok) }; gambar(); el.querySelector('.w3-gulir').scrollTop = 0; return; }
      if (aksi === 'catat') { D.riwayat = h.riwayat || D.riwayat; info = { k: aksi, t: 'Hasil dicatat ke riwayat.' }; } else { pasang(h.vendor || V, h.sidik); info = { k: aksi, t: 'Daftar vendor tersimpan.' }; }
      KIRIM[aksi] = null; gambar(); el.querySelector('.w3-gulir').scrollTop = 0; if (window.WHL_RASA && window.WHL_RASA.bunyi) window.WHL_RASA.bunyi('sukses');
    }, function (e) { sibuk = ''; if (!el) return; info = { k: aksi, m: 1, t: ((e && e.message) || 'Tidak tersambung.') + ' Ketuk lagi, tidak akan tercatat dua kali.' }; gambar(); el.querySelector('.w3-gulir').scrollTop = 0; });
  }

  /* ---------- gaya & gambar ---------- */
  function gaya() {
    if (document.getElementById('kuoGaya')) return; var s = document.createElement('style'); s.id = 'kuoGaya'; s.textContent = '.kuoLapis{font-size:15px;line-height:1.45}'
    + '.kuoLapis h2{font-size:17px;font-weight:800;margin:0 0 4px;line-height:1.3}'
    + '.kuoLapis .kuoKet{font-size:13.5px;color:var(--w3-rd);margin:0 0 14px;line-height:1.5}'
    + '.kuoLapis .w3-isi{padding-bottom:calc(132px + env(safe-area-inset-bottom))}'
    + '.kuoLapis .w3-tab{margin-bottom:14px}'
    + '.kuoLapis .kuoTot{position:relative;display:block;margin:14px 0 4px;max-width:calc(100% - 116px)}'
    + '.kuoLapis .kuoTot span{display:block;font-size:14px;font-weight:600;color:var(--w3-sub)}'
    + '.kuoLapis .kuoTot div{display:flex;align-items:center;gap:10px;margin-top:6px}'
    + '.kuoLapis .kuoTot input{width:128px;min-width:0;height:66px;box-sizing:border-box;padding:0 10px;border:0;border-radius:20px;text-align:center;font:800 38px/1 "Plus Jakarta Sans",Nunito,sans-serif;letter-spacing:-1.5px;color:#0c2a5c;background:linear-gradient(180deg,#fff,#dfe8f8);box-shadow:0 2px 0 #fff inset,0 -4px 0 rgba(12,42,92,.16) inset,0 9px 14px -5px rgba(0,8,30,.65)}'
    + 'html[data-site="MTB"] .kuoLapis .kuoTot input{color:#5c0c14}'
    + '.kuoLapis .kuoTot input:focus{outline:3px solid #ffd35c;outline-offset:2px}'
    + '.kuoLapis .kuoTot b{font-size:20px;font-weight:800}'
    + '.kuoLapis .kuoB{display:block;padding:14px;margin-bottom:12px}'
    + '.kuoLapis .kuoB .a{display:flex;align-items:center;gap:11px}'
    + '.kuoLapis .kuoB .a>i{flex:none;width:12px;height:44px;border-radius:7px;background:linear-gradient(90deg,rgba(255,255,255,.4),rgba(0,0,0,.14)),var(--c,var(--w3-u1));box-shadow:0 3px 4px -1px rgba(10,30,70,.4)}'
    + '.kuoLapis .kuoB .a div{flex:1;min-width:0}'
    + '.kuoLapis .kuoB .a b{display:block;font-size:15.5px;font-weight:800;line-height:1.3;overflow-wrap:anywhere}'
    + '.kuoLapis .kuoB small{display:block;font-size:13px;color:var(--w3-rd);margin-top:1px}'
    + '.kuoLapis .kuoB .j{flex:none;font-size:23px;font-weight:800;letter-spacing:-.6px;white-space:nowrap;font-variant-numeric:tabular-nums}'
    + '.kuoLapis .kuoB .w3-meter{margin:10px 0 0}'
    + '.kuoLapis .kuoJml{display:flex;justify-content:space-between;gap:10px;padding:4px 6px 12px;font-size:15px}'
    + '.kuoLapis .kuoJml .kurang{color:#8a5200}'
    + 'html[data-tema="gelap"] .kuoLapis .kuoJml .kurang{color:#ffd35c}'
    + '.kuoLapis .kuoV{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;padding:12px;margin-bottom:12px}'
    + '.kuoLapis .kuoV label{font-size:12.5px;font-weight:700;color:var(--w3-rd)}'
    + '.kuoLapis .kuoV .nm{flex:1 1 100%}'
    + '.kuoLapis .kuoV .rt{flex:1}'
    + '.kuoLapis .kuoV input{display:block;width:100%;min-width:0;height:52px;box-sizing:border-box;margin-top:4px;padding:0 14px;border-radius:16px;border:1.5px solid var(--w3-tp);background:var(--w3-kr);color:var(--w3-tk);font:700 16px/1.3 "Plus Jakarta Sans",Nunito,sans-serif;box-shadow:0 2px 3px rgba(10,30,70,.08) inset}'
    + '.kuoLapis .kuoV .rt input{font-size:21px;font-weight:800;text-align:right}'
    + '.kuoLapis .kuoV input:focus{outline:3px solid var(--w3-tt);outline-offset:1px}'
    + '.kuoLapis .kuoV button{flex:none;display:flex;align-items:center;justify-content:center;gap:6px;min-width:52px;height:52px;padding:0 13px;border-radius:16px;font-weight:700;font-size:14px;color:#b3202a;background:#ffe3e1}'
    + 'html[data-tema="gelap"] .kuoLapis .kuoV button:not(.y){background:#43191d;color:#ffb3ac}'
    + '.kuoLapis .kuoV button.y{color:#fff;background:linear-gradient(180deg,#dd3f43,#b3202a)}'
    + '.kuoLapis .kuoTam{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:56px;border-radius:20px;border:2px dashed var(--w3-tp)!important;font-weight:700;font-size:15px;text-align:center}'
    + '.kuoLapis .w3-ik{width:20px;height:20px}'
    + '.kuoLapis .kuoR{display:block;padding:16px;margin-bottom:12px}'
    + '.kuoLapis .kuoR .h{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:12px}'
    + '.kuoLapis .kuoR .h b{font-size:21px;font-weight:800;white-space:nowrap}'
    + '.kuoLapis .kuoR .h span{font-size:13.5px;font-weight:600;color:var(--w3-rd)}'
    + '.kuoLapis .kuoR .i{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-top:1px dashed var(--w3-gr);font-size:14px}'
    + '.kuoLapis .kuoR .i span:first-child{min-width:0;overflow-wrap:anywhere}'
    + '.kuoLapis .kuoR .i span:last-child{white-space:nowrap;font-weight:700}'
    + '.kuoLapis .kuoWeb{display:block;margin:10px auto 0;color:var(--w3-tt)}'
    + '.kuoLapis #kuoTombol .w3-dasar{flex-wrap:wrap}'
    + '.kuoLapis .kuoInfo{margin:0 0 12px}'
    + '@media (min-width:700px){.kuoLapis .w3-isi{max-width:860px}.kuoLapis .kuoKs{display:grid;grid-template-columns:1fr 1fr;gap:0 14px;align-items:start}}'
    + '@media (max-width:350px){.kuoLapis .w3-tab button{font-size:13px;padding:0 4px}}'
    + '.kuoLapis .w3-tab em{background:var(--w3-gr);color:var(--w3-tk)}'
    + '.kuoLapis .w3-tab .on em{background:#fff;color:#0c2a5c}'
    + '@media (max-width:420px){.kuoLapis .w3-donat{flex-direction:column;align-items:stretch}.kuoLapis .w3-donat .w3-dn{align-self:center}.kuoLapis .w3-dl{width:100%}}';
    document.head.appendChild(s);
  }
  function infoHtml(k) { return info && info.k === k ? '<div class="kuoInfo">' + W.pesan(info.m ? 'salah' : 'baik', info.t, '', info.bentrok ? '<button type="button" class="w3-kecilT" data-g="ulang">Muat ulang</button>' : '') + '</div>' : ''; }
  function hasilHtml() {
    var T = bulat(TOTAL), R = bagi(V, T), n = R.reduce(function (a, r) { return a + r.jatah; }, 0);
    if (!R.length) return W.kosong({ gambar: 'kuota107', ikon: 'ritase', judul: 'Belum ada vendor', ket: 'Isi minimal satu vendor (nama dan ritase di atas 0) untuk melihat pembagian.', tombol: { t: 'Isi vendor', attr: 'data-g="tab:1"' } });
    var d = R.length > 1 && R.length < 7 && n > 0, wr = function (i) { return d ? WARNA[i] : ''; };
    return (d ? '<div class="w3-kotak">' + W.donat(R.map(function (r, i) { return { n: r.jatah, l: r.name, t: persen(r.pct), warna: wr(i) }; }), { tengah: String(n), ket: 'rit', judul: 'Pembagian kuota' }) + '</div>' : '')
      + '<div class="kuoKs">' + R.map(function (r, i) { return '<div class="w3-kartu kuoB"' + (d ? ' style="--c:' + wr(i) + '"' : '') + '><div class="a"><i></i><div><b>' + esc(r.name) + '</b><small>Histori BSR-107: ' + r.rit + ' rit</small></div><span class="j">' + r.jatah + ' rit</span></div>' + W.meter({ persen: Math.min(100, r.pct * 100), kiri: 'bagian', kanan: persen(r.pct), warna: wr(i) }) + '</div>'; }).join('') + '</div>'
      + '<div class="kuoJml"><b>Total dibagikan</b><b' + (n !== T ? ' class="kurang"' : '') + '>' + n + ' / ' + T + ' rit</b></div>';
  }
  function tombol() {
    if (!D || TAB === 2) return ''; var ada = bagi(V, bulat(TOTAL)).length > 0;
    return TAB ? W.bawah([{ html: sibuk === 'simpanVendor' ? 'Menyimpan...' : 'Simpan vendor', attr: 'data-g="simpanVendor"', mati: sibuk || !berubah() }])
      : W.bawah([{ t: 'Ekspor JPG', jenis: 'kedua', attr: 'data-g="jpg"', mati: !ada }, { html: sibuk === 'catat' ? 'Mencatat...' : 'Catat ke riwayat', attr: 'data-g="catat"', mati: !ada || sibuk }]);
  }
  function riwayatHtml() {
    var R = (D && D.riwayat) || []; if (!R.length) return W.kosong({ gambar: 'jam', ikon: 'jam', judul: 'Belum ada riwayat', ket: 'Belum ada pembagian yang dicatat.' });
    return '<div class="kuoKs">' + R.map(function (g) { return '<div class="w3-kartu kuoR" data-w3u><div class="h"><span>' + esc(waktu(g.waktu)) + '</span><b>Total ' + g.total + ' rit</b></div>' + g.isi.map(function (i) { return '<div class="i"><span>' + esc(i.name) + '</span><span>' + i.jatah + ' rit · ' + persen(i.pct) + '</span></div>'; }).join('') + '</div>'; }).join('') + '</div>';
  }
  function barisVendor(v, i) {
    return '<div class="w3-kartu kuoV"><label class="nm">Vendor ' + (i + 1) + '<input data-f="n' + i + '" placeholder="Nama vendor" maxlength="60" autocomplete="off" value="' + esc(v.name) + '"></label><label class="rt">Ritase histori<input data-f="r' + i + '" aria-label="Ritase ' + esc(v.name || 'vendor ' + (i + 1)) + '" inputmode="numeric" autocomplete="off" value="' + esc(v.rit) + '"></label><button type="button" data-g="hapus:' + i + '" aria-label="Hapus ' + esc(v.name || 'vendor') + '"' + (YAKIN === 'h' + i ? ' class="y">Hapus?' : '>' + W.ikon('hapus')) + '</button></div>';
  }
  function isi() {
    var kp = { judul: 'Kuota 107 ke PORT', kecil: 'Hauling', kembali: 'data-g="kembali"', gambar: 'kuota107', ikon: 'ritase' };
    if (!D) { kp.label = 'Kuota 107 ke PORT'; kp.angkaHtml = '<b>' + (memuat ? '...' : '-') + '</b>'; return W.kepala(kp) + '<main class="w3-isi w3-naik">' + (memuat ? '<p class="kuoKet" style="text-align:center;color:#fff" aria-live="polite">Memuat data kuota...</p>' + W.memuat(3) : W.gagal({ ket: galat, tombol: { t: 'Coba lagi', attr: 'data-g="ulang"' } }) + '<button type="button" class="w3-taut kuoWeb" data-g="web">Buka versi web</button>') + '</main>'; }
    kp.isiHtml = '<label class="kuoTot"><span>Kuota yang dibagi</span><div><input id="kuoTotal" data-f="total" inputmode="numeric" autocomplete="off" value="' + esc(TOTAL) + '"><b>rit</b></div></label>';
    return W.kepala(kp) + '<main class="w3-isi w3-naik">' + W.tab([{ t: 'Jatah', attr: 'data-g="tab:0"' }, { t: 'Vendor', n: V.length || '', attr: 'data-g="tab:1"' }, { t: 'Riwayat', attr: 'data-g="tab:2"' }], TAB) + '<div class="w3-kubus"><div>' + (galat ? W.pesan('salah', galat) : '')
      + '<section' + (TAB === 0 ? '' : ' hidden') + '>' + infoHtml('catat') + '<div id="kuoHasil" aria-live="polite">' + hasilHtml() + '</div></section>'
      + '<section' + (TAB === 1 ? '' : ' hidden') + '>' + infoHtml('simpanVendor') + '<p class="kuoKet">Ritase histori BSR-107 tiap vendor. Jatah dibagi sesuai angka ini.</p><div class="kuoKs">' + V.map(barisVendor).join('') + '</div><button type="button" class="kuoTam" data-g="tambah">' + W.ikon('tambah') + 'Tambah vendor</button></section>'
      + '<section' + (TAB === 2 ? '' : ' hidden') + '>' + riwayatHtml() + '</section></div></div><button type="button" class="w3-taut kuoWeb" data-g="web">Buka versi web</button></main>';
  }
  function gambar() {
    if (el && !document.body.contains(el)) el = null;
    if (!el) { gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis kuoLapis w3-layar'; el.innerHTML = '<div class="w3-gulir"></div><div id="kuoTombol"></div>'; document.body.appendChild(el); var e = el; requestAnimationFrame(function () { e.classList.add('tampil'); }); el.addEventListener('click', klik); el.addEventListener('input', ketik); }
    var g = el.querySelector('.w3-gulir'), y = g.scrollTop, a = document.activeElement, f = a && el.contains(a) ? a.getAttribute('data-f') : '';
    g.innerHTML = isi(); el.querySelector('#kuoTombol').innerHTML = tombol(); W.paralaks(el);
    g.scrollTop = y; if (f) { var q = el.querySelector('[data-f="' + f + '"]'); if (q) { q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e2) { /* */ } } }
  }
  function keTab(n) { if (n === TAB) return; W.pindahTab(el, function () { TAB = n; gambar(); el.querySelector('.w3-gulir').scrollTop = 0; }, n > TAB ? 1 : -1); }
  function segar() { var h = document.getElementById('kuoHasil'), t = document.getElementById('kuoTombol'); Array.prototype.forEach.call(el.querySelectorAll('.kuoInfo'), function (x) { x.remove(); }); if (h) h.innerHTML = hasilHtml(); if (t) t.innerHTML = tombol(); }
  function ketik(ev) {
    var e = ev.target, f = e.getAttribute('data-f'); if (!f) return;
    if (f === 'total') TOTAL = e.value; else { var v = V[Number(f.slice(1))]; if (!v) return; if (f[0] === 'n') v.name = e.value; else v.rit = Math.max(0, Number(String(e.value).replace(',', '.')) || 0); }
    info = null; segar();
  }
  function klik(ev) {
    var b = ev.target.closest('[data-g]'); if (!b || b.disabled) return; var g = b.getAttribute('data-g');
    if (g.indexOf('tab:') === 0) return keTab(Number(g.slice(4)));
    if (g === 'kembali') return kembali(); if (g === 'web') return web(); if (g === 'ulang') { info = null; return muat(); }
    if (g === 'tambah') { V.push({ name: '', rit: 0 }); TAB = 1; gambar(); var q = el.querySelector('[data-f="n' + (V.length - 1) + '"]'); if (q) q.focus(); return; }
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
  function buka(c, url) { CTX = c || CTX; URL_WEB = url || URL_WEB; var S = sesi(), id = S && S.user ? String(S.user.nrp || S.user.nama) : ''; if (id !== SIAPA) lupakan(); SIAPA = id; info = null; if (!boleh(S)) { web(); return; } D = null; TAB = 0; muat(); }
  function lupakan() { D = null; V = []; AWAL = JSON.stringify(V); SIDIK = ''; TOTAL = '100'; KIRIM = {}; info = null; SIAPA = ''; tutup(); }
  function cocok(u, S) { return String(u || '').indexOf('AKfycbwCMZzfqXSnNpl0wHb9UIaWcmHOuX-4pKmZmP532go0s3jrqh4pxoKM1oeq1IQtAHI') >= 0 && boleh(S); } /* alamat kalkulator Kuota 107 -> layar app */
  window.WHL_KUOTA = { boleh: boleh, cocok: cocok, buka: buka, kembali: kembali, lupakan: lupakan, _uji: { bulat: bulat, bagi: bagi } };
})();
