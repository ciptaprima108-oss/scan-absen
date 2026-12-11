/* WHL App — 📊 DASHBOARD WHL VERSI APP (dashboard-app-native-11des, Vanesa 11 Des 2026).
 * Reza: "kenapa aku cek dashboard nya jg masih lari ke google script" -> "Buat versi app".
 * Kartu Dashboard WHL / Dashboard Produksi (alamat K.DASH tanpa ?mode) sekarang membuka layar ini DI DALAM app, bukan halaman Apps Script.
 * Tahap 1 (paling sering dilihat): ringkasan unit jalan / BD / standby / siap, ritase & tonase hari tambang (06.00-06.00) + s/d hari ini,
 *   rit GPS live (SERVO), daftar unit + status. Bagian berat lain (ban, perawatan, P2H, breakdown, Sub Con, tahunan, agenda, peta GPS)
 *   = tombol "Buka versi lengkap" (halaman web lama, seperti sebelumnya).
 * Server = DASHBOARD site aktif (WHL_KONFIG.DASH; SERVO dari konfig.js, MURATARA dari sites.json) lewat api pusat:
 *   pusatDashApp [token, 'ringkas', ''|'paksa'] (DashApp.gs). Server belum punya fungsi itu -> boleh() false -> halaman web seperti dulu.
 * Site hanya Tronton (MURATARA - BAYUNG, Reza 11 Des: "di muaratara tidak ada trintin bro, hanya tronton"): tidak ada label/saringan Trintin.
 * Tanpa alert/confirm/prompt. Isian cari tidak mengubah value (huruf besar lewat CSS).
 */
(function () {
  'use strict';
  var API = window.WHL_API, K = window.WHL_KONFIG || {};
  var CTX = null, el = null, D = null, galat = '', memuat = false, urut = 0, tPoll = null, UL = '';
  var SARING = 'semua', ARMADA = '', CARI = '';
  var POLL_MS = 90000, CACHE = 'whlDashApp', CACHE_MS = 12 * 3600000, JEDA = [2500, 6000];
  var ST = { jalan: ['Jalan', '#16a34a', '🚚'], bd: ['BD', '#dc2626', '🔧'], standby: ['Standby', '#64748b', '💤'], siap: ['Siap', '#1565c0', '✅'] };
  var SUB = { nunggu: 'nunggu mekanik', dikerjakan: 'lagi diperbaiki', pending: 'pending' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function getar() { try { if (window.WHL_RASA && window.WHL_RASA.getar) window.WHL_RASA.getar(); } catch (e) { /* */ } }
  function ang(n, d) { n = Number(n) || 0; return n.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: d == null ? 2 : d }); }

  /* ---------- site ---------- */
  function siteAktif() { var S = window.WHL_SITE; try { return S && S.aktif ? S.aktif() : null; } catch (e) { return null; } }
  function hanyaTronton() { var S = window.WHL_SITE, s = null; try { s = S && S.lain && S.lain() ? S.aktif() : null; } catch (e) { s = null; } return !!(s && (s.kode === 'MTB' || (s.FITUR && s.FITUR.TRINTIN === false))); }
  /** Ringkasan Beranda (ringkasanPusat) untuk site hanya Tronton: label Trintin dibuang. Dipanggil app.js sesudah data diterima. */
  function rapikanSite(R) {
    if (!R || !hanyaTronton()) return R;
    var P = R.pos; if (!P || typeof P !== 'object') return R;
    (P.units || []).forEach(function (u) { if (u && u.a) u.a = 'Tronton'; });
    (P.tindak || []).forEach(function (t) { if (t && t.a) t.a = 'Tronton'; });
    if (P.armada) { var n = Number(P.total) || (P.units || []).length || ((Number(P.armada.trintin) || 0) + (Number(P.armada.tronton) || 0)); P.armada = { total: n, trintin: 0, tronton: n }; } /* jumlah = unit roster site (total kartu), bukan jumlah dua armada lama */
    if (P.perArmada && P.perArmada.Trintin) {
      var a = P.perArmada.Trintin, b = P.perArmada.Tronton || {}, g = {};
      Object.keys(a).concat(Object.keys(b)).forEach(function (k) { g[k] = (Number(a[k]) || 0) + (Number(b[k]) || 0); });
      P.perArmada = { Tronton: g };
    }
    return R;
  }

  /* ---------- hak (tampilan saja; server menolak lagi kalau tidak boleh) ---------- */
  function boleh(S) {
    S = S || sesi(); var u = S && S.user, X = API && API.Pusat;
    if (!u || u.peran === 'driver' || !X || !X.punya || !X.punya('pusatDashApp')) return false;
    var A = u.apps || []; return A.indexOf('*') >= 0 || A.indexOf('dash') >= 0 || A.indexOf('ritase') >= 0;
  }
  function lengkap() { if (CTX && CTX.lengkap) CTX.lengkap(K.DASH); }

  /* ---------- gaya (ikut variabel tema app) ---------- */
  function pasangGaya() {
    if (document.getElementById('dsaGaya')) return;
    var st = document.createElement('style'); st.id = 'dsaGaya';
    st.textContent = [
      '.dsaLapis .ksnKp .sp{flex:1}.dsaLapis .ksnKp .kb.segar.putar{animation:dsaPutar 1s linear infinite}@keyframes dsaPutar{to{transform:rotate(360deg)}}',
      '.dsaLapis button{touch-action:manipulation;-webkit-tap-highlight-color:transparent;font-family:inherit}',
      '.dsaLapis.dsaLebar .ksnIsi{max-width:1120px}',
      '.dsaPita{font-size:12.5px;line-height:1.45;border-radius:14px;padding:10px 12px;margin-bottom:10px;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.4)}.dsaPita.mrh{background:rgba(220,38,38,.09);border-color:rgba(220,38,38,.35)}',
      '.dsaHari{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px;color:var(--redup);margin:0 4px 10px}.dsaHari b{color:var(--teks);font-size:14px}.dsaHari .tt{width:9px;height:9px;border-radius:50%;background:#16a34a;box-shadow:0 0 0 4px rgba(22,163,74,.18)}',
      '.dsaJd{font-size:13px;font-weight:900;letter-spacing:.6px;margin:16px 4px 8px;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.dsaJd small{font-weight:700;color:var(--redup);font-size:11.5px;letter-spacing:0}',
      '.dsaKotak{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}',
      '.dsaKotak button{border:1px solid var(--garis);border-top:4px solid var(--c);background:var(--panel);color:var(--teks);border-radius:16px;padding:10px 4px 9px;min-height:78px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;box-shadow:var(--bayang)}',
      '.dsaKotak button b{font-size:26px;font-weight:900;line-height:1;color:var(--c)}.dsaKotak button span{font-size:11.5px;font-weight:800;color:var(--redup)}',
      '.dsaKotak button.on{box-shadow:0 0 0 2px var(--c) inset}',
      '.dsaTot{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;color:var(--redup);margin:8px 4px 0}.dsaTot b{color:var(--teks)}',
      '.dsaStack{display:flex;height:8px;border-radius:99px;overflow:hidden;background:var(--panel2);margin:8px 2px 0}.dsaStack i{display:block}',
      '.dsaKartu{background:var(--panel);border:1px solid var(--garis);border-radius:18px;padding:12px 14px;box-shadow:var(--bayang);margin-bottom:10px}',
      '.dsaKartu h4{margin:0 0 8px;font-size:14px;font-weight:900;display:flex;align-items:center;gap:8px}.dsaKartu h4 small{margin-left:auto;font-size:11.5px;font-weight:700;color:var(--redup)}',
      '.dsaAngka{display:grid;grid-template-columns:1fr 1fr;gap:8px}.dsaAngka div{background:var(--panel2);border-radius:14px;padding:9px 10px}.dsaAngka b{display:block;font-size:24px;font-weight:900;line-height:1.1}.dsaAngka span{font-size:11.5px;font-weight:700;color:var(--redup)}',
      '.dsaAngka small{display:block;font-size:11.5px;color:var(--redup);margin-top:2px}',
      '.dsaBaris{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:7px 2px 0}.dsaBaris span{color:var(--redup)}.dsaBaris b{text-align:right}',
      '.dsaBar{height:8px;border-radius:99px;background:var(--panel2);overflow:hidden;margin-top:6px}.dsaBar i{display:block;height:100%;background:#16a34a;border-radius:99px}',
      '.dsaSeri{display:flex;align-items:flex-end;gap:5px;height:70px;margin-top:10px;padding:0 2px}.dsaSeri div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:3px}',
      '.dsaSeri i{display:block;width:100%;max-width:30px;background:rgba(21,101,192,.55);border-radius:6px 6px 2px 2px;min-height:2px}.dsaSeri div.ini i{background:#1565c0}.dsaSeri em{font-style:normal;font-size:10px;color:var(--redup);font-weight:700}.dsaSeri u{text-decoration:none;font-size:10px;font-weight:800}',
      '.dsaChip{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.dsaChip span{font-size:12px;font-weight:700;padding:5px 9px;border-radius:999px;background:var(--panel2)}',
      '.dsaSaring{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 8px;-webkit-overflow-scrolling:touch}.dsaSaring button{flex:none;border:1px solid var(--garis);background:var(--panel);color:var(--teks);border-radius:999px;padding:0 13px;min-height:40px;font-size:13px;font-weight:800;white-space:nowrap}',
      '.dsaSaring button.on{background:var(--c,#1565c0);border-color:var(--c,#1565c0);color:#fff}',
      '.dsaCari{width:100%;box-sizing:border-box;font-size:16px;min-height:44px;padding:10px 12px;border-radius:12px;border:1px solid var(--garis);background:var(--isian,var(--panel));color:var(--teks);font-family:inherit;text-transform:uppercase;margin-bottom:8px}',
      '.dsaCari::placeholder{text-transform:none}',
      '.dsaDaftar{display:grid;grid-template-columns:1fr;gap:8px}.dsaLebar .dsaDaftar{grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}',
      '.dsaU{display:flex;gap:10px;align-items:center;background:var(--panel);border:1px solid var(--garis);border-left:5px solid var(--c);border-radius:14px;padding:9px 11px;text-align:left;color:var(--teks);width:100%;min-height:58px}',
      '.dsaU .dsaKr{flex:1;min-width:0}.dsaU .dsaLb{font-size:16px;font-weight:900}.dsaU .dsaLb small{font-size:10.5px;font-weight:800;color:var(--redup);margin-left:5px}',
      '.dsaU .dsaKt{font-size:12.5px;color:var(--redup);line-height:1.35;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}',
      '.dsaU .dsaBd{font-size:10.5px;font-weight:900;padding:3px 8px;border-radius:999px;background:var(--c);color:#fff;white-space:nowrap}',
      '.dsaU .dsaRt{text-align:right;flex:none;font-size:12px;color:var(--redup);line-height:1.3}.dsaU .dsaRt b{display:block;font-size:15px;color:var(--teks)}',
      '.dsaKosong{text-align:center;color:var(--redup);padding:24px 12px;font-size:14px;line-height:1.5;background:var(--panel);border:1px dashed var(--garis);border-radius:16px}',
      '.dsaLengkap{display:block;width:100%;min-height:52px;border-radius:14px;border:0;background:#1565c0;color:#fff;font-size:15px;font-weight:900;margin-top:10px}',
      '.dsaKecil{font-size:12px;color:var(--redup);line-height:1.5;margin:8px 4px 0}',
      '@media (max-width:360px){.dsaKotak button b{font-size:22px}.dsaKotak button span{font-size:10.5px}.dsaAngka b{font-size:20px}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  function lebar() { return (window.innerWidth || 400) >= 700; }
  function namaSite() { var s = siteAktif(); return (D && D.site && D.site.kode !== 'SERVO' ? (s && s.nama) || D.site.nama : (s && s.kode !== 'SERVO' ? s.nama : '')) || ''; }
  function lapis() {
    if (el && !document.body.contains(el)) el = null;
    if (!el) {
      pasangGaya();
      el = document.createElement('div'); el.className = 'lapis ksnLapis dsaLapis'; document.body.appendChild(el);
      requestAnimationFrame(function () { if (el) el.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik);
    }
    el.classList.toggle('dsaLebar', lebar());
    var kepala = '<div class="ksnKp"><button type="button" class="kb" data-d="kembali" aria-label="Kembali">‹</button><div class="nm">' + esc(namaSite() || 'Ritase, tonase & unit') + '<b>Dashboard WHL</b></div><span class="sp"></span>'
      + '<button type="button" class="kb segar' + (memuat ? ' putar' : '') + '" data-d="segar" aria-label="Muat ulang">⟳</button></div>';
    var g = el.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0;
    if (!el.querySelector('.ksnKp')) el.innerHTML = kepala + '<div class="ksnIsi"></div>'; else el.querySelector('.ksnKp').outerHTML = kepala;
    el.querySelector('.ksnIsi').innerHTML = isi();
    var g2 = el.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
  }
  function tutup() {
    if (!el) return; var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200);
    berhentiPoll(); urut++;
  }
  function kembali() { if (!el) return false; tutup(); return true; }

  /* ---------- muat ---------- */
  function kunciCache() { var S = sesi(), u = S && S.user; return u ? String(u.id || u.nrp || u.nama || '') : ''; }
  function simpanCache(h) { try { var k = kunciCache(); if (!k || !h) return; var s = JSON.stringify({ u: k, t: Date.now(), d: h }); if (s.length < 1500000) localStorage.setItem(CACHE, s); } catch (e) { /* penuh / mode privat */ } }
  function ambilCache() { try { var c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (!c || !c.d || !c.d.ok || c.u !== kunciCache() || Date.now() - c.t > CACHE_MS) return null; c.d.dariHp = true; c.d.hpT = c.t; return c.d; } catch (e) { return null; } }
  function buangCache() { try { localStorage.removeItem(CACHE); } catch (e) { /* */ } }
  function galatJaringan(e) { var t = String((e && e.message) || e || ''); return !t || /load failed|failed to fetch|networkerror|network request failed|network connection was lost|internet connection appears|timed out|lama menjawab|sibuk|HTTP 5\d\d|HTTP 429|abort/i.test(t); }
  function jamHp(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + '.' + ('0' + d.getMinutes()).slice(-2); }
  function muat(paksa, diam) {
    var aku = ++urut, maks = diam ? 2 : 3; memuat = true; UL = ''; if (!diam) galat = ''; if (el) lapis();
    if (!D) { var c = ambilCache(); if (c) { D = c; if (el) lapis(); } }
    function ulang(ke) {
      UL = 'Sinyal / server lambat, mencoba lagi… (' + (ke + 1) + '/' + maks + ')'; if (el) lapis();
      return new Promise(function (ok) { setTimeout(ok, JEDA[ke - 1] || 6000); }).then(function () { if (aku !== urut || !el) { memuat = false; return; } return coba(ke + 1); });
    }
    function coba(ke) {
      var S = sesi();
      return API.Pusat.panggil('pusatDashApp', [S && S.tokenPusat, 'ringkas', paksa ? 'paksa' : ''], 60000).then(function (h) {
        if (aku !== urut) return;
        if (h && h.sibuk && ke < maks) return ulang(ke);
        memuat = false; UL = '';
        if (!h || !h.ok) {
          galat = (h && h.pesan) || 'Dashboard belum bisa dimuat.';
          if (h && h.login === false) { buangCache(); tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
          if (h && (h.mati || h.tolak)) { tutup(); roti(galat); lengkap(); return; }
        } else { D = h; galat = ''; simpanCache(h); }
        if (el) lapis();
      }, function (e) {
        if (aku !== urut) return;
        if (galatJaringan(e) && ke < maks) return ulang(ke);
        memuat = false; UL = ''; galat = galatJaringan(e) ? 'Sinyal / server lambat — belum tersambung ke server.' : String((e && e.message) || 'Dashboard belum bisa dimuat.');
        if (el) lapis();
      });
    }
    return coba(1);
  }
  function mulaiPoll() { berhentiPoll(); tPoll = setInterval(function () { if (!el) { berhentiPoll(); return; } if (document.hidden || memuat) return; muat(false, true); }, POLL_MS); }
  function berhentiPoll() { if (tPoll) clearInterval(tPoll); tPoll = null; }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && el && !memuat) setTimeout(function () { if (!document.hidden && el && !memuat) muat(false, true); }, 1200); });

  function buka(ctx) {
    CTX = ctx || CTX;
    if (!boleh()) { lengkap(); return; }
    SARING = 'semua'; ARMADA = ''; CARI = '';
    lapis(); muat(false); mulaiPoll();
  }

  /* ---------- isi ---------- */
  function isi() {
    if (!D) return UL ? '<div class="dsaPita">📶 ' + esc(UL) + '</div>' + bagianLengkap()
      : galat ? '<div class="dsaPita mrh">⚠️ ' + esc(galat) + '</div><button type="button" class="dsaLengkap" data-d="segar" style="background:var(--panel2);color:var(--teks)">Coba lagi</button>' + bagianLengkap()
      : '<div class="dsaKosong"><span class="putar"></span> Memuat Dashboard WHL…</div>';
    var h = '<div class="dsaHari"><span class="tt"></span><b>Hari tambang ' + esc(D.hariLabel || '') + '</b><span>06.00–06.00 · data jam ' + esc(D.jam || '') + '</span></div>';
    if (D.dariHp) h += '<div class="dsaPita">📦 Data simpanan HP jam ' + esc(jamHp(D.hpT)) + ' — ' + esc(UL || (memuat ? 'menyambung ke server…' : 'belum tersambung ke server.')) + '</div>';
    else if (UL) h += '<div class="dsaPita">📶 ' + esc(UL) + '</div>';
    if (galat) h += '<div class="dsaPita mrh">⚠️ ' + esc(galat) + ' · data terakhir ditampilkan.</div>';
    if (D.galat && D.galat.length) h += '<div class="dsaPita">Sebagian data belum terbaca: ' + esc(D.galat.join(' · ')) + '</div>';
    return h + bagianUnit() + bagianProduksi() + bagianDaftar() + bagianLengkap();
  }
  function tronSaja() { return !!(D && D.hanyaTronton) || hanyaTronton(); }
  function labelA(a) { return tronSaja() ? 'Tronton' : (a || ''); }
  function bagianUnit() {
    var R = D.ringkas || {}, tot = R.total || 0;
    var h = '<div class="dsaJd">UNIT HARI INI<small>ketuk kotak untuk saring daftar</small></div><div class="dsaKotak">'
      + ['jalan', 'bd', 'standby', 'siap'].map(function (k) { return '<button type="button" data-d="saring:' + k + '" style="--c:' + ST[k][1] + '" class="' + (SARING === k ? 'on' : '') + '"><b>' + (R[k] || 0) + '</b><span>' + ST[k][2] + ' ' + ST[k][0] + '</span></button>'; }).join('') + '</div>';
    h += '<div class="dsaStack">' + ['jalan', 'siap', 'standby', 'bd'].map(function (k) { return R[k] ? '<i style="flex:' + R[k] + ';background:' + ST[k][1] + '"></i>' : ''; }).join('') + '</div>';
    var PA = R.perArmada || {}, AR = Object.keys(PA).filter(function (a) { return a && a !== 'Lain'; });
    h += '<div class="dsaTot"><span><b>' + tot + '</b> unit' + (tronSaja() ? ' Tronton' : AR.length > 1 ? ' · ' + AR.map(function (a) { return esc(a) + ' ' + PA[a].total; }).join(' · ') : '') + '</span><span>RFU <b>' + (R.rfu != null ? R.rfu : tot - (R.bd || 0)) + '</b></span></div>';
    if (R.bd) h += '<div class="dsaKecil">BD: ' + (R.nunggu || 0) + ' nunggu mekanik · ' + (R.dikerjakan || 0) + ' lagi diperbaiki' + (R.pending ? ' · ' + R.pending + ' pending' : '') + '. Jalan = sudah ada rit hari ini' + (D.gps && D.gps.ok ? ' / sedang jalan di GPS' : '') + '; Siap = siap jalan, belum ada rit.</div>';
    return h;
  }
  function bagianProduksi() {
    var P = D.produksi || {}, G = D.gps || {}, h = '<div class="dsaJd">PRODUKSI<small>' + esc(P.bulan || '') + '</small></div>';
    if (!P.ok) h += '<div class="dsaPita">' + esc(P.pesan || 'Data ritase/tonase sheet belum tersedia.') + '</div>';
    (P.armada || []).forEach(function (x) {
      var mx = Math.max.apply(null, (x.seri || []).map(function (s) { return Number(s.rit) || 0; }).concat([1]));
      var telat = !x.ritHari && !x.tonHari && x.hariData && x.hariData < P.hari;
      h += '<div class="dsaKartu"><h4>' + (labelA(x.a) === 'Tronton' ? '🚛' : '🚚') + ' ' + esc(labelA(x.a)) + '<small>sheet produksi</small></h4>'
        + '<div class="dsaAngka"><div><span>Ritase hari ini</span><b>' + ang(x.ritHari) + '</b><small>kemarin ' + (x.ritKemarin == null ? '–' : ang(x.ritKemarin)) + '</small></div>'
        + '<div><span>Tonase hari ini</span><b>' + ang(x.tonHari, 1) + '</b><small>kemarin ' + (x.tonKemarin == null ? '–' : ang(x.tonKemarin, 1)) + ' t</small></div></div>'
        + (telat ? '<div class="dsaKecil">⏳ Hari ini belum diisi admin · data terakhir tanggal ' + x.hariData + '.</div>' : '')
        + '<div class="dsaBaris"><span>S/d hari ini</span><b>' + ang(x.ritMtd) + ' rit · ' + ang(x.tonMtd, 1) + ' t</b></div>'
        + (x.target ? '<div class="dsaBaris"><span>Target tonase bulan</span><b>' + ang(x.target, 0) + ' t · ' + ang(x.persen, 1) + '%</b></div><div class="dsaBar"><i style="width:' + Math.min(100, Math.max(0, Number(x.persen) || 0)) + '%"></i></div>' : '')
        + '<div class="dsaSeri" aria-label="Ritase 7 hari">' + (x.seri || []).map(function (s, i, A) { var v = Number(s.rit) || 0; return '<div class="' + (i === A.length - 1 ? 'ini' : '') + '"><u>' + (v ? ang(v, 0) : '') + '</u><i style="height:' + Math.round(v / mx * 48) + 'px"></i><em>' + esc(s.t) + '</em></div>'; }).join('') + '</div></div>';
    });
    if (P.ok && (P.armada || []).length > 1 && P.total) h += '<div class="dsaKartu"><h4>Σ Total WHL</h4><div class="dsaBaris" style="padding-top:0"><span>Hari ini</span><b>' + ang(P.total.ritHari) + ' rit · ' + ang(P.total.tonHari, 1) + ' t</b></div><div class="dsaBaris"><span>S/d hari ini</span><b>' + ang(P.total.ritMtd) + ' rit · ' + ang(P.total.tonMtd, 1) + ' t</b></div></div>';
    if (G.ok) h += '<div class="dsaKartu"><h4>📍 Rit GPS live<small>' + esc(G.updated || G.jam || '') + '</small></h4><div class="dsaAngka"><div><span>Rit GPS hari ini</span><b>' + ang(G.totalRit, 0) + '</b><small>' + (G.sudahMuat || 0) + ' dari ' + (G.unitGps || 0) + ' unit sudah muat</small></div><div><span>Jalan bermuatan</span><b>' + ang(G.jalanMuat, 0) + '</b><small>unit sekarang</small></div></div>'
      + ((G.rute || []).length ? '<div class="dsaChip">' + G.rute.map(function (r) { return '<span>' + esc(r[0]) + ' · ' + ang(r[1], 0) + '</span>'; }).join('') + '</div>' : '') + '</div>';
    return h;
  }
  function saringUnit() {
    var q = CARI.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return (D.units || []).filter(function (u) {
      if (SARING !== 'semua' && u.st !== SARING) return false;
      if (ARMADA && !tronSaja() && u.a !== ARMADA) return false;
      if (q && String(u.l || '').toUpperCase().replace(/[^A-Z0-9]/g, '').indexOf(q) < 0 && String(u.l || '').replace(/[^0-9]/g, '').indexOf(q) < 0) return false;
      return true;
    });
  }
  function kartuUnit(u) {
    var S = ST[u.st] || ST.siap, ket = '';
    if (u.st === 'bd') ket = (u.sub === 'pending' && u.pd && u.pd.alasan ? '⏸ ' + u.pd.alasan + ' · ' : '') + (u.k || SUB[u.sub] || '') + (u.u ? ' · ' + u.u : '');
    else if (u.st === 'standby') ket = u.k || 'Diparkir, tidak dijalankan';
    else ket = (u.pos ? u.pos + (u.sejak ? ' sejak ' + u.sejak : '') : '') || (u.st === 'jalan' ? 'Sudah ada rit hari ini' : (u.ps === 'belum' ? 'Belum ada catatan Pos Kontrol' : u.k || 'Siap jalan'));
    var kanan = (u.rit != null || u.ritGps != null) ? '<span class="dsaRt"><b>' + ang(u.rit != null && u.rit ? u.rit : (u.ritGps || u.rit || 0), 0) + ' rit</b>' + (u.ton ? ang(u.ton, 1) + ' t' : (u.ritGps && !u.rit ? 'GPS' : '')) + '</span>' : '';
    return '<button type="button" class="dsaU" data-d="unit:' + esc(u.l) + '" style="--c:' + S[1] + '"><span class="dsaKr"><span class="dsaLb">' + esc(u.l) + (tronSaja() ? '' : u.a ? '<small>' + esc(u.a) + '</small>' : '') + '</span>'
      + (ket ? '<span class="dsaKt">' + esc(ket) + '</span>' : '') + '</span>' + kanan + '<span class="dsaBd">' + esc(u.st === 'bd' && u.sub === 'pending' ? 'Pending' : S[0]) + (u.storing ? ' · storing' : '') + '</span></button>';
  }
  function htmlDaftar() { var L = saringUnit(); return L.length ? L.map(kartuUnit).join('') : '<div class="dsaKosong">Tidak ada unit di saringan ini.</div>'; }
  function bagianDaftar() {
    var R = D.ringkas || {}, AR = Object.keys(R.perArmada || {}).filter(function (a) { return a && a !== 'Lain'; });
    var h = '<div class="dsaJd">DAFTAR UNIT<small>' + (D.rinci ? 'ketuk unit BD untuk buka tiketnya' : 'status hari tambang ini') + '</small></div><div class="dsaSaring">'
      + [['semua', 'Semua', '#1565c0', R.total]].concat(['jalan', 'bd', 'standby', 'siap'].map(function (k) { return [k, ST[k][0], ST[k][1], R[k]]; })).map(function (x) { return '<button type="button" data-d="saring:' + x[0] + '" style="--c:' + x[2] + '" class="' + (SARING === x[0] ? 'on' : '') + '">' + x[1] + ' ' + (x[3] || 0) + '</button>'; }).join('');
    if (!tronSaja() && AR.length > 1) h += ['', ].concat(AR).map(function (a) { return '<button type="button" data-d="armada:' + esc(a) + '" style="--c:#334155" class="' + (ARMADA === a ? 'on' : '') + '">' + (a ? esc(a) : 'Semua armada') + '</button>'; }).join('');
    h += '</div><input type="search" class="dsaCari" data-d="cari" placeholder="Cari nomor lambung, mis. 1019" value="' + esc(CARI) + '" autocomplete="off" inputmode="search">';
    return h + '<div class="dsaDaftar">' + htmlDaftar() + '</div>';
  }
  function bagianLengkap() {
    var daftar = tronSaja() ? 'umur ban, perawatan & oli, P2H, breakdown, ringkasan tahunan, agenda, filter tanggal' /* MURATARA: tanpa Sub Con & GPS (Reza 11 Des: "sama sub con jg nnti aja") */
      : 'umur ban, perawatan & oli, P2H, breakdown & MHT, Sub Con, ringkasan tahunan, agenda, filter tanggal, peta GPS';
    return '<div class="dsaJd">VERSI LENGKAP</div><div class="dsaKartu"><div class="dsaKecil" style="margin:0">Masih di halaman web: ' + daftar + '.</div>'
      + '<button type="button" class="dsaLengkap" data-d="lengkap">🌐 Buka versi lengkap</button></div>';
  }

  /* ---------- aksi ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-d]'); if (!b || b.tagName === 'INPUT') return;
    var d = b.getAttribute('data-d'); getar();
    if (d === 'kembali') { tutup(); return; }
    if (d === 'segar') { if (!memuat) muat(true); return; }
    if (d === 'lengkap') { lengkap(); return; }
    if (d.indexOf('saring:') === 0) { var s = d.slice(7); SARING = SARING === s && s !== 'semua' ? 'semua' : s; lapis(); if (b.closest('.dsaKotak')) { var j = el.querySelector('.dsaSaring'); if (j) j.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
    if (d.indexOf('armada:') === 0) { ARMADA = d.slice(7); lapis(); return; }
    if (d.indexOf('unit:') === 0) {
      var l = d.slice(5), u = (D && D.units || []).filter(function (x) { return x.l === l; })[0];
      if (u && u.st === 'bd' && CTX && CTX.pk && CTX.pk(l)) return;
      if (u) roti(l + ' · ' + (u.st === 'bd' ? (u.sub === 'pending' ? 'pending' : SUB[u.sub] || 'BD') : ST[u.st][0]) + (u.ritMtd != null ? ' · bulan ini ' + ang(u.ritMtd, 0) + ' rit / ' + ang(u.tonMtd, 1) + ' t' : ''));
    }
  }
  function ketik(ev) {
    var t = ev.target; if (!t || t.getAttribute('data-d') !== 'cari') return;
    CARI = String(t.value || ''); /* value tidak diubah (huruf besar lewat CSS) */
    var w = el && el.querySelector('.dsaDaftar'); if (w) w.innerHTML = htmlDaftar();
  }

  window.WHL_DASHAPP = { boleh: boleh, buka: buka, kembali: kembali, hanyaTronton: hanyaTronton, rapikanSite: rapikanSite,
    _uji: { isi: function (d) { D = d; galat = ''; UL = ''; }, html: function () { return D ? isi() : ''; }, saring: function (s, a, q) { SARING = s || 'semua'; ARMADA = a || ''; CARI = q || ''; }, unit: function () { return saringUnit(); } } };
})();
