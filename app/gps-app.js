/* WHL App - MENU GPS VERSI APP (app-gps-12des, Gepi 12 Des 2026). Reza: "123 gass semua bro masuk ke apk".
 * Kartu Tracking GPS (alamat ?mode=gps) membuka layar ini di dalam app. Tab: Unit, Peta, Ritase, KM + halaman detail unit.
 * Server: pusatGpsApp [token, aksi, arg] (GpsApp.gs), angkanya dari fungsi yang sama dengan halaman web GPS.
 * Tetap di halaman web (tombol di bawah): peta 3D, skema 3D, Mode TV, atur/tambah area, PDF. Rit per rute = Dashboard WHL (ditautkan, tidak dobel).
 * Server belum punya pusatGpsApp / dimatikan -> cocok() false atau pindah ke halaman web seperti dulu. Tanpa alert/confirm/prompt. Baca saja.
 * gaya-a-gps-15des (Gepi): susunan layar gaya A (WHL_3D): kepala biru angka besar per tab, tab pil, ubin angka timbul, kartu unit bergambar.
 * Peta tetap peta lama (lukis/zum/geser tidak berubah) dan layar ini tetap dilewati gerak 3D (kelas gpa). Panggilan server dan angka tidak berubah. */
(function () {
  'use strict';
  var W = window.WHL_3D, API = window.WHL_API, CTX = null, URLW = '', el = null, tPoll = null, aku = 0;
  var TAB = 'unit', DET = '', SAR = 'semua', CARI = '', PER = 'hari', RSUB = 'unit', RUTE = '', KMP = 'h7', LOGN = 24, RITN = 40, B = {}, PM = null;
  var POLL_MS = 60000, CACHE = 'whlGpsApp', CACHE_MS = 12 * 3600000;
  var HR = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var KAT = { muat: ['Bermuatan', '--gMuat'], kosong: ['Kosong', '--gKosong'], cek: ['Cek arah', '--gCek'], area: ['Di area', '--gArea'], pk: ['Pos Kontrol', '--gPk'], tanpa: ['Belum ada posisi', '--gTanpa'] };
  var PERN = { hari: 'Hari ini', kemarin: 'Kemarin', '7': '7 hari', bulan: 'Bulan ini' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ang(n, d) { return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: d || 0 }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function getar() { try { window.WHL_RASA.getar(); } catch (e) { /* */ } }
  function lama(m) { m = Math.round(Number(m) || 0); var j = Math.floor(m / 60); return j ? j + ' j' + (m % 60 ? ' ' + m % 60 + ' m' : '') : m + ' m'; }
  function tglP(t) { var a = String(t).split('-'); return a.length < 3 ? esc(t) : HR[new Date(Date.UTC(+a[0], +a[1] - 1, +a[2])).getUTCDay()] + ' ' + (+a[2]) + ' ' + BL[+a[1] - 1]; }
  function rutePendek(r) { return String(r || '').replace(/\s*-\s*/g, '–'); }
  function jamSaja(s) { var m = /(\d\d:\d\d)\s*$/.exec(String(s || '')); return m ? m[1].replace(':', '.') : String(s || ''); }
  function kunci(l) { return String(l || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  /* ---------- hak (tampilan saja; server memeriksa lagi) ---------- */
  function boleh(S) {
    var u = S && S.user, X = API && API.Pusat;
    if (!u || u.peran === 'driver' || !X || !X.punya || !X.punya('pusatGpsApp')) return false;
    if (u.peran === 'pantau') return !!(window.WHL_PANTAU && window.WHL_PANTAU.punya('gps')); /* pantau-cepat-gps-26des */
    var A = u.apps || []; return A.indexOf('*') >= 0 || A.indexOf('gps') >= 0;
  }
  function cocok(url, S) { return /\/exec\?mode=gps$/.test(String(url || '')) && boleh(S); }

  /* ---------- data ---------- */
  function orang() { var S = sesi(), u = S && S.user; return u ? String(u.id || u.nrp || u.nama || '') : ''; }
  function simpanHp() { try { var d = {}; ['posisi:', 'rit:hari', 'km:h7'].forEach(function (k) { if (B[k] && B[k].d) d[k] = B[k].d; }); if (orang()) localStorage.setItem(CACHE, JSON.stringify({ u: orang(), t: Date.now(), d: d })); } catch (e) { /* penuh */ } }
  function ambilHp() { try { var c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (c && c.u === orang() && Date.now() - c.t < CACHE_MS) Object.keys(c.d).forEach(function (k) { if (!B[k]) B[k] = { d: c.d[k], hp: c.t }; }); } catch (e) { /* */ } }
  function lupakan() { B = {}; PM = null; tutup(); try { localStorage.removeItem(CACHE); } catch (e) { /* */ } }
  function putus(e) { var t = String((e && e.message) || e || ''); return !t || /load failed|failed to fetch|networkerror|network|timed out|lama menjawab|sibuk|HTTP 5\d\d|HTTP 429|abort/i.test(t); }
  var PRA = {};
  function argCepat(aksi, arg) { return own() ? aksi === 'posisi' && !arg ? 'cepat' : aksi === 'km' || aksi === 'rit' ? arg + '~' : arg : arg; }
  /** peta-gps-26des: dipanggil Beranda owner begitu app dibuka. Data GPS diambil diam-diam satu per satu dan disimpan di HP, jadi menu GPS langsung tampil. */
  function siapkan(ctx) {
    if (!CTX) CTX = ctx; if (!boleh(sesi()) || !own() || el || siapkan.j) return; siapkan.j = 1; ambilHp(); var o = orang();
    var L = [['posisi', ''], ['rit', 'hari'], ['km', 'h7']].filter(function (x) { var b = B[x[0] + ':' + x[1]]; return !b || !b.d || b.hp || Date.now() - b.t > 300000; });
    (function lanjut() { var x = L.shift(), S = sesi(); if (!x || !S || orang() !== o) { siapkan.j = 0; return; } var k = x[0] + ':' + x[1]; if (B[k] && B[k].jalan) { lanjut(); return; }
      PRA[k] = API.Pusat.panggil('pusatGpsApp', [S.tokenPusat, x[0], argCepat(x[0], x[1])], 90000);
      PRA[k].then(function (h) { delete PRA[k]; if (h && h.ok && orang() === o && !(B[k] && B[k].jalan)) { B[k] = { d: h, t: Date.now(), hp: h.basi ? Date.now() : 0 }; simpanHp(); } lanjut(); }, function () { delete PRA[k]; lanjut(); });
    })();
  }
  function ambil(aksi, arg, paksa, diam, baru) {
    var k = aksi + ':' + (paksa && aksi === 'posisi' ? '' : arg), b = B[k] = B[k] || {}, no = aku;
    if (b.jalan) return; b.jalan = true; if (!diam) b.galat = '';
    if (!diam) gambar();
    (function coba(ke) {
      var S = sesi();
      (ke === 1 && !paksa && !baru && PRA[k] || API.Pusat.panggil('pusatGpsApp', [S && S.tokenPusat, aksi, paksa && aksi === 'posisi' ? 'paksa' : b.d || baru || paksa ? arg : argCepat(aksi, arg)], aksi === 'km' || aksi === 'hari7' || aksi === 'rit' ? 90000 : 45000)).then(function (h) {
        if (no !== aku || !el) { b.jalan = false; return; }
        if (h && h.sibuk && ke < 3) { setTimeout(function () { coba(ke + 1); }, 2500 * ke); return; }
        b.jalan = false;
        if (h && h.login === false) { tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); return; }
        if (h && (h.mati || h.tolak)) { tutup(); CTX.roti(h.pesan); if (h.mati && CTX.lengkap) CTX.lengkap(URLW); return; }
        if (h && h.ok) { b.d = h; b.hp = 0; b.galat = ''; b.t = Date.now(); if (k === 'posisi:' || k === 'rit:hari' || k === 'km:h7') simpanHp(); if (h.basi) setTimeout(function () { if (no === aku && el) ambil(aksi, arg, false, true, true); }, 50); } else b.galat = (h && h.pesan) || 'Data GPS belum terbaca.';
        gambar(true);
      }, function (e) {
        if (no !== aku || !el) { b.jalan = false; return; }
        if (putus(e) && ke < (diam ? 2 : 3)) { setTimeout(function () { if (no === aku && el) coba(ke + 1); else b.jalan = false; }, 2500 * ke); return; }
        b.jalan = false; b.galat = putus(e) ? 'Sinyal atau server lambat, data terbaru belum terambil.' : String((e && e.message) || 'Data GPS belum terbaca.'); gambar(true);
      });
    })(1);
  }
  /** Data yang dibutuhkan layar sekarang. umur = boleh dipakai ulang (ms). */
  function butuh(paksa, diam) {
    var L = DET ? [['posisi', ''], ['rit', 'hari'], ['hari7', DET], ['log', DET]] : TAB === 'ritase' ? [['rit', PER], ['posisi', '']] : TAB === 'km' ? [['km', KMP]] : [['posisi', ''], ['rit', 'hari']];
    if (diam) L = L.filter(function (x) { return x[0] === 'posisi' || x[0] === 'rit'; });
    L.forEach(function (x) { var b = B[x[0] + ':' + x[1]]; if (paksa || !b || (!b.d && !b.galat) || b.hp || (b.d && Date.now() - b.t > POLL_MS - 5000 && (x[0] === 'posisi' || x[0] === 'rit')) || (b.d && x[0] === 'km' && Date.now() - b.t > 600000)) ambil(x[0], x[1], paksa, diam); });
  }
  function data(k) { return (B[k] || {}).d || null; }
  function kat(u) { var s = u.pk && String(u.pk.s || '').toUpperCase(); if (s && s !== 'READY' && s !== 'SELESAI') return 'pk'; if (u.p === 'JALAN') return u.mu === 'MUAT' ? 'muat' : u.mu === 'KOSONG' ? 'kosong' : 'cek'; return /^DI /.test(u.p) ? 'area' : 'tanpa'; }
  function ritHari() { var R = data('rit:hari'), o = {}; if (R) R.u.forEach(function (x) { o[x.l] = x; }); return o; }
  function tempat(u) { if (/^DI /.test(u.p)) return 'Di ' + u.p.slice(3) + (u.mu ? ', ' + String(u.mu).toLowerCase() : ''); if (u.p === 'JALAN') return 'Di jalan dari ' + (u.t || '?') + (u.j ? ', keluar ' + u.j : ''); return 'Posisi belum ada'; }

  /* ---------- gaya: hanya variabel warna App ---------- */
  function gaya() {
    if (document.getElementById('gpaGaya')) return; var s = document.createElement('style'); s.id = 'gpaGaya'; s.textContent = '.gpa.w3-layar{--gMuat:#17a35c;--gKosong:#1f6fd1;--gCek:#e29a12;--gArea:#6b7d97;--gPk:#d0353a;--gTanpa:#93a3ba;font-size:15px;line-height:1.45}'
    + 'html[data-tema="gelap"] .gpa.w3-layar{--gMuat:#3fd487;--gKosong:#5aa4ff;--gCek:#ffc04d;--gArea:#a3b2cb;--gPk:#ff7b74;--gTanpa:#6d7f9c}'
    + '.gpa button{font-family:inherit;touch-action:manipulation;-webkit-tap-highlight-color:transparent}'
    + '.gpa .segar.putar .w3-ik{animation:gpaP 1s linear infinite}'
    + '@keyframes gpaP{to{transform:rotate(360deg)}}'
    + '.gpa .w3-isi{padding-bottom:calc(36px + env(safe-area-inset-bottom))}'
    + '.gpa.lb .w3-isi{max-width:1120px}'
    + '.gpa .w3-tab{margin-bottom:14px}'
    + '.gpa .gpaRing{position:relative;display:flex;flex-wrap:wrap;gap:6px 14px;max-width:640px;margin:10px auto 0;font-size:13px;font-weight:700;color:var(--w3-sub)}'
    + '.gpa .gpaRing i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;background:var(--c);box-shadow:0 0 0 2px rgba(255,255,255,.5)}'
    + '.gpa .gpaBrs{display:flex;gap:8px;overflow-x:auto;margin:0 -14px 12px;padding:2px 14px 6px;scrollbar-width:none}'
    + '.gpa .gpaBrs::-webkit-scrollbar{display:none}'
    + '.gpa .gpaBrs button{flex:none;min-height:44px;padding:0 16px;border-radius:99px;font-weight:700;font-size:14px;white-space:nowrap;color:var(--w3-tk);background:var(--w3-kr);box-shadow:var(--w3-timbul)}'
    + '.gpa .gpaBrs .on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))}'
    + '.gpa .gpaPita{font-size:13.5px;line-height:1.45;border-radius:18px;padding:12px 15px;margin-bottom:12px;color:#5c3600;background:#fff0cc}'
    + '.gpa .gpaK{position:relative;padding:16px;margin-bottom:14px;border-radius:24px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}'
    + '.gpa .gpaK h3{margin:0 0 10px;font-size:17px;font-weight:800;line-height:1.3}'
    + '.gpa .gpaAng{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:10px;margin-bottom:14px}'
    + '.gpa .gpaAng>*{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:78px;padding:11px 12px 10px 15px;border-radius:20px;text-align:left;overflow:hidden;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul);transition:transform .08s}'
    + '.gpa .gpaAng>*::before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:5px;border-radius:0 5px 5px 0;background:var(--c,var(--w3-gr))}'
    + '.gpa .gpaAng button:active{transform:translateY(2px)}'
    + '.gpa .gpaAng b{display:block;font-size:28px;font-weight:800;letter-spacing:-.8px;line-height:1.1;color:var(--c,var(--w3-tk));font-variant-numeric:tabular-nums}'
    + '.gpa .gpaAng span{font-size:13px;font-weight:700;color:var(--w3-rd);line-height:1.25}'
    + '.gpa .gpaAng .on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 4px 0 var(--w3-u3),0 10px 16px -8px rgba(8,30,70,.6)}'
    + '.gpa .gpaAng .on b,.gpa .gpaAng .on span{color:#fff}'
    + '.gpa .gpaAng .on::before{background:#ffd35c}'
    + '.gpa .gpaCari{display:block;width:100%;box-sizing:border-box;height:54px;margin-bottom:12px;padding:0 16px;border-radius:18px;border:1.5px solid var(--w3-tp);background:var(--w3-kr);color:var(--w3-tk);font:700 16px/1.3 "Plus Jakarta Sans",Nunito,sans-serif;text-transform:uppercase;box-shadow:0 2px 3px rgba(10,30,70,.07) inset}'
    + '.gpa .gpaCari::placeholder{text-transform:none;font-weight:600;color:var(--w3-rd)}'
    + '.gpa .gpaCari:focus{outline:3px solid var(--w3-tt);outline-offset:1px}'
    + '.gpa .gpaD{display:grid;grid-template-columns:minmax(0,1fr)}'
    + '.gpa.lb .gpaD{grid-template-columns:repeat(auto-fill,minmax(330px,1fr));column-gap:18px}'
    + '.gpa .gpaU{display:flex;gap:12px;align-items:center;width:100%;min-height:66px;padding:11px 0;border-bottom:1px solid var(--w3-gr);text-align:left;color:var(--w3-tk)}'
    + '.gpa .gpaU i{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:14px;background:radial-gradient(circle at 35% 25%,rgba(255,255,255,.55),rgba(255,255,255,0) 45%),var(--c);box-shadow:0 -3px 4px rgba(0,0,0,.22) inset,0 4px 7px -3px rgba(8,28,70,.5)}'
    + '.gpa .gpaU i::after{content:"";width:16px;height:10px;border-radius:3px 6px 2px 2px;background:#fff;box-shadow:-4px 6px 0 -2px #fff,5px 6px 0 -2px #fff;opacity:.95}'
    + '.gpa .gpaU>span{flex:1;min-width:0}'
    + '.gpa .gpaU b{font-size:16.5px;font-weight:800}'
    + '.gpa .gpaU b small{font-size:12.5px;font-weight:800;margin-left:8px;padding:2px 8px;border-radius:99px;color:var(--c);background:var(--w3-bg)}'
    + '.gpa .gpaU em{display:block;font-style:normal;font-size:13px;line-height:1.4;color:var(--w3-rd);overflow-wrap:anywhere}'
    + '.gpa .gpaU u{flex:none;text-decoration:none;text-align:right;font-size:12.5px;color:var(--w3-rd)}'
    + '.gpa .gpaU u b{display:block;font-size:20px;color:var(--w3-tk)}'
    + '.gpa .gpaK .gpaD>.gpaU:last-child{border-bottom:0}'
    + '.gpa .gpaB{display:flex;justify-content:space-between;gap:14px;padding:10px 0;font-size:14.5px;border-bottom:1px solid var(--w3-gr)}'
    + '.gpa .gpaB:last-child{border:0}'
    + '.gpa .gpaB span{color:var(--w3-rd)}'
    + '.gpa .gpaB b{text-align:right;font-weight:800;overflow-wrap:anywhere}'
    + '.gpa .gpaT{display:flex;flex-direction:column;justify-content:center;width:100%;min-height:54px;margin-top:10px;padding:9px 16px;border-radius:18px;font-size:15px;font-weight:800;text-align:left;color:var(--w3-tk);background:var(--w3-kr);box-shadow:0 0 0 1px var(--w3-gr),0 3px 0 var(--w3-tebal)}'
    + '.gpa .gpaT small{display:block;font-weight:600;color:var(--w3-rd);font-size:13px;margin-top:2px}'
    + '.gpa .gpaT:active{transform:translateY(2px)}'
    + '.gpa .gpaKs{text-align:center;color:var(--w3-rd);padding:28px 12px;font-size:14.5px;line-height:1.5}'
    + '.gpa .gpaKs .gpaT{align-items:center;text-align:center}'
    + '.gpa .gpaKc{font-size:13px;color:var(--w3-rd);line-height:1.5;margin:8px 4px 14px}'
    + '.gpa .gpaG{display:flex;align-items:flex-end;gap:4px;height:140px;padding-top:6px}'
    + '.gpa .gpaG div{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;font-size:11.5px;color:var(--w3-rd);font-weight:700}'
    + '.gpa .gpaG i{display:block;width:100%;max-width:36px;border-radius:7px 7px 2px 2px;background:linear-gradient(90deg,var(--w3-u1) 0 58%,var(--w3-u2) 58%);box-shadow:0 -3px 0 #8fc4ff inset,0 4px 6px -3px rgba(10,30,70,.4)}'
    + '.gpa .gpaG b{color:var(--w3-tk);font-size:12px}'
    + '.gpa .gpaH{overflow-x:auto;-webkit-overflow-scrolling:touch}'
    + '.gpa .gpaH table{border-collapse:separate;border-spacing:3px;font-size:13px}'
    + '.gpa .gpaH th{font-weight:700;color:var(--w3-rd);white-space:nowrap;padding:4px 6px}'
    + '.gpa .gpaH td{min-width:42px;height:36px;text-align:center;border-radius:9px;font-weight:700;padding:0 5px}'
    + '.gpa .gpaH tr>:first-child{position:sticky;left:0;z-index:1;text-align:left;white-space:nowrap;font-weight:800;color:var(--w3-tk);background:var(--w3-kr)}'
    + '.gpa .gpaH .k3{background:#9fe3bd;color:#063d1f}'
    + '.gpa .gpaH .k2{background:#d3f3e0;color:#063d1f}'
    + '.gpa .gpaH .k1{background:#ffe9b8;color:#5c3600}'
    + '.gpa .gpaH .k0{background:var(--w3-bg);color:var(--w3-rd)}'
    + 'html[data-tema="gelap"] .gpa .gpaH .k3{background:#1d6b42;color:#e6fff0}'
    + 'html[data-tema="gelap"] .gpa .gpaH .k2{background:#1a4430;color:#d4f7e2}'
    + 'html[data-tema="gelap"] .gpa .gpaH .k1{background:#4a3a12;color:#ffe7b3}'
    + '.gpa .gpaH button{min-height:40px;font-weight:800;color:var(--w3-tt)}'
    + '.gpa .gpaPeta{position:relative;height:min(64vh,560px);min-height:360px;border-radius:24px;overflow:hidden;background:var(--w3-kr2);touch-action:none;user-select:none;-webkit-user-select:none;box-shadow:var(--w3-timbul)}'
    + '.gpa .gpaPeta .ub,.gpa .gpaPeta .ti{position:absolute;inset:0;pointer-events:none}'
    + '.gpa .gpaPeta .ub img{position:absolute;width:256px;height:256px;max-width:none}'
    + '.gpa .gpaPeta svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}'
    + '.gpa .gpaPeta .ti button{position:absolute;transform:translate(-50%,-50%);pointer-events:auto;min-width:40px;height:28px;border-radius:9px;border:2px solid #fff;background:var(--c);color:#fff;font-size:12.5px;font-weight:800;padding:0 5px;box-shadow:0 2px 6px rgba(0,0,0,.45)}'
    + '.gpa .gpaPeta .ti button::after{content:"";position:absolute;inset:-9px}'
    + '.gpa .gpaPeta .ti .gr{min-width:38px;height:38px;border-radius:50%;background:var(--w3-u2)}'
    + '.gpa .gpaPeta .ti .off{opacity:.72;border-style:dashed}'
    + '.gpa .gpaPeta .ti span{position:absolute;transform:translate(-50%,-50%);font-size:12px;font-weight:800;color:var(--w3-tk);background:var(--w3-kr);border-radius:7px;padding:2px 7px;margin-top:-30px;opacity:.94}'
    + '.gpa .gpaPeta .alat{position:absolute;right:10px;top:10px;display:grid;gap:8px}'
    + '.gpa .gpaPeta .alat button{display:grid;place-items:center;width:46px;height:46px;border-radius:15px;font-size:20px;font-weight:800;color:var(--w3-tk);background:var(--w3-kr);box-shadow:0 0 0 1px var(--w3-gr),0 3px 0 var(--w3-tebal)}'
    + '.gpa .gpaPeta .hak{position:absolute;left:8px;bottom:6px;font-size:11px;background:var(--w3-kr);color:var(--w3-rd);border-radius:6px;padding:1px 7px;opacity:.88}'
    + '.gpa .gpaLg{display:flex;flex-wrap:wrap;gap:8px 14px;font-size:13px;font-weight:700;margin:12px 4px}'
    + '.gpa .gpaLg i{display:inline-block;width:11px;height:11px;border-radius:50%;background:var(--c);margin-right:6px}'
    + '@media (prefers-reduced-motion:reduce){.gpa *{animation:none!important}}'
    + '@media (max-width:350px){.gpa .gpaAng{grid-template-columns:repeat(2,minmax(0,1fr))}.gpa .w3-tab button{font-size:13px}}'
    + '.gpa .peta-k{margin:0 0 14px;border-radius:24px;box-shadow:var(--w3-timbul)}';
    document.head.appendChild(s);
  }

  /* ---------- layar ---------- */
  function kosong(t) { return '<div class="gpaKs">' + t + '</div>'; }
  function tunggu(k, f) { var b = B[k] || {}; if (b.d) return (own() && TAB !== 'peta' && b.jalan && (b.hp || b.d.basi) ? '<div class="gpaPita">Data ' + esc(b.d.updated || 'terakhir') + ', sedang diperbarui…</div>' : '') + (b.galat ? '<div class="gpaPita">' + esc(b.galat) + ' Yang tampil data ' + esc(b.d.updated || 'sebelumnya') + '.</div>' : '') + f(b.d); if (b.galat) return W.gagal({ ket: b.galat, tombol: { t: 'Coba lagi', attr: 'data-g="segar"' } }); return '<p class="gpaKc" style="text-align:center" aria-live="polite">Memuat data GPS…</p>' + W.memuat(3); }
  function kotak(L) { return '<div class="gpaAng">' + L.map(function (x) { return (x[3] ? '<button type="button" data-g="' + x[3] + '"' + (x[4] ? ' class="on"' : '') : '<div') + ' style="' + (x[2] ? '--c:var(' + x[2] + ')' : '') + '"><b>' + x[0] + '</b><span>' + esc(x[1]) + '</span>' + (x[3] ? '</button>' : '</div>'); }).join('') + '</div>'; }
  function pilih(L, kini, aw) { return '<div class="gpaBrs">' + L.map(function (x) { return '<button type="button" data-g="' + aw + ':' + esc(x[0]) + '" class="' + (String(x[0]) === String(kini) ? 'on' : '') + '" aria-pressed="' + (String(x[0]) === String(kini)) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; }
  function cari() { return '<input type="search" class="gpaCari" data-g="cari" placeholder="Cari nomor lambung, mis. 1019" value="' + esc(CARI) + '" autocomplete="off" enterkeyhint="search">'; }
  function lolos(l) { var q = kunci(CARI); return !q || kunci(l).indexOf(q) >= 0; }
  function btnUnit(l, c, kt, kanan, sub) { return '<button type="button" class="gpaU" data-g="unit:' + esc(l) + '" style="--c:var(' + c + ')"><i></i><span><b>' + esc(l) + (kt ? '<small>' + esc(kt) + '</small>' : '') + '</b><em>' + sub + '</em></span><u>' + kanan + '</u></button>'; }
  function web(q, t, k) { if (!CTX || !CTX.lengkap) return ''; /* owner: tanpa halaman web */ return '<button type="button" class="gpaT" data-g="web:' + q + '">' + t + '<small>' + k + '</small></button>'; }
  function pintu() { return '<div class="gpaK" style="margin-top:14px"><h3>Masih di halaman web</h3>' + web('', 'Peta 3D satelit, Mode TV', 'Berat untuk HP, lebih cocok di laptop atau TV.') + web('', 'Atur atau tambah area, cetak PDF', 'Dibuka di halaman GPS lengkap.') + '</div>'; }

  function saringU(P, R) {
    return P.u.filter(function (u) { if (!lolos(u.l)) return false; var k = kat(u); return SAR === 'semua' || (SAR === 'mati' ? u.on === 0 : SAR === 'belum' ? data('rit:hari') && !(R[u.l] && R[u.l].n) : k === SAR); });
  }
  function daftarU() {
    var P = data('posisi:'), R = ritHari(); if (!P) return ''; var L = saringU(P, R);
    return L.length ? '<div class="gpaD">' + L.map(function (u) { var k = kat(u), r = R[u.l], n = r ? r.n : 0; return btnUnit(u.l, KAT[k][1], KAT[k][0] + (u.on === 0 ? ', GPS mati' : ''), data('rit:hari') ? '<b>' + n + '</b>rit' : '', esc(k === 'pk' ? [u.pk.je, u.pk.ke].filter(Boolean).join(': ') || tempat(u) : tempat(u)) + (u.kh != null ? ' · ' + ang(u.kh) + ' km hari ini' : '')); }).join('') + '</div>' : kosong('Tidak ada unit yang cocok.');
  }
  function hUnit() {
    return tunggu('posisi:', function (P) {
      var h = { muat: 0, kosong: 0, cek: 0, area: 0, pk: 0, tanpa: 0 }, on = 0, off = 0; P.u.forEach(function (u) { h[kat(u)]++; if (u.on === 1) on++; if (u.on === 0) off++; });
      var R = ritHari(), bl = data('rit:hari') ? P.u.filter(function (u) { return !(R[u.l] && R[u.l].n); }).length : '–';
      var K = [[P.u.length, 'Unit', '', 'sar:semua', SAR === 'semua'], [h.muat, 'Bermuatan', '--gMuat', 'sar:muat', SAR === 'muat'], [h.kosong, 'Kosong', '--gKosong', 'sar:kosong', SAR === 'kosong'], [h.area, 'Di area', '', 'sar:area', SAR === 'area'], [h.pk, 'Pos Kontrol', '--gPk', 'sar:pk', SAR === 'pk'], [off, 'GPS mati', '', 'sar:mati', SAR === 'mati'], [bl, 'Belum muat', '', 'sar:belum', SAR === 'belum']];
      if (h.cek) K.push([h.cek, 'Cek arah', '--gCek', 'sar:cek', SAR === 'cek']); if (h.tanpa) K.push([h.tanpa, 'Belum ada posisi', '', 'sar:tanpa', SAR === 'tanpa']);
      return (P.siap === false ? '<div class="gpaPita">Status muat dan kosong belum aktif di server.</div>' : '') + kotak(K) + cari() + '<div class="gpaK" style="padding:3px 14px" data-w="unit">' + daftarU() + '</div><p class="gpaKc">Posisi dicek tiap 5 menit, GPS hidup atau mati tiap 1 jam. Hari tambang 06.00 sampai 06.00. ' + on + ' GPS hidup.</p>' + pintu();
    });
  }

  /* ---------- peta 2D (ubin Esri, tanpa pustaka) ---------- */
  function px(la, lo, z) { var s = 256 * Math.pow(2, z), r = Math.sin(Math.max(-85, Math.min(85, la)) * Math.PI / 180); return [(lo + 180) / 360 * s, (0.5 - Math.log((1 + r) / (1 - r)) / (4 * Math.PI)) * s]; }
  function balik(x, y, z) { var s = 256 * Math.pow(2, z), n = Math.PI - 2 * Math.PI * y / s; return [180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), x / s * 360 - 180]; }
  function pas(T, W, H) { var z, a = 90, b = -90, c = 180, d = -180; T.forEach(function (t) { a = Math.min(a, t[0]); b = Math.max(b, t[0]); c = Math.min(c, t[1]); d = Math.max(d, t[1]); }); for (z = 16; z > 5; z--) { var p = px(b, c, z), q = px(a, d, z); if (q[0] - p[0] <= W - 70 && q[1] - p[1] <= H - 90) break; } PM.z = z; PM.la = (a + b) / 2; PM.lo = (c + d) / 2; }
  function hPeta() {
    return tunggu('posisi:', function (P) {
      if (!PM) PM = { z: 0, sat: true, mode: 'skema3d' }; /* skema3d-bos-26des (Pak Fanza): Skema 3D dulu, lalu 2D, lalu Peta */
      var h = pilih([['skema3d', 'Skema 3D'], ['skema', 'Skema 2D'], ['peta', 'Peta']], PM.mode, 'pm');
      if (PM.mode === 'skema3d') return h + '<div data-sk3 class="sk3T"><p>Menyiapkan dunia 3D…</p></div><p class="gpaKc">Geser untuk memutar, cubit untuk memperbesar. Pencet truk atau nama tempat untuk melihat isinya.</p>' + pintu();
      if (PM.mode === 'skema') return h + skema() + pintu();
      return h + '<div class="gpaPeta" aria-label="Peta posisi unit"><div class="ub"></div><svg></svg><div class="ti"></div><div class="alat"><button type="button" data-g="zoom:1" aria-label="Perbesar">+</button><button type="button" data-g="zoom:-1" aria-label="Perkecil">−</button><button type="button" data-g="pas" aria-label="Lihat semua unit">⤢</button><button type="button" data-g="sat" aria-label="Ganti satelit atau peta jalan">◐</button></div><div class="hak">' + (P && P.langsung ? 'TrackSolid ' + esc(P.langsung) + ' · ' : '') + 'Peta: Esri</div></div>'
        + '<div class="gpaLg">' + ['muat', 'kosong', 'cek', 'area', 'pk'].map(function (k) { return '<span style="--c:var(' + KAT[k][1] + ')"><i></i>' + KAT[k][0] + '</span>'; }).join('') + '</div><p class="gpaKc">' + (own() ? 'Bulatan = unit yang berdekatan. Pencet untuk melihat nomornya.' : 'Garis putus-putus = GPS mati, posisi terakhir. Ketuk nomor untuk rincian unit.') + '</p>' + pintu();
    });
  }
  function urutArea(k) { var i = ['107', 'PORT', 'BSR', 'POOL', 'MIP'].indexOf(String(k)); return i < 0 ? 9 : i; } /* nama yang bertumpuk: yang lebih penting tampil, sisanya muncul saat diperbesar */
  /* ---------- pantau-cepat-gps-26des: peta owner segaya TrackSolid. Tiap unit 1 truk searah jalannya + nomor lambung, tidak digabung. ---------- */
  var PIL = '', LTK = {}, LTKK = '', tTitik = null, VT = 0;
  function own() { var S = sesi(); return !!(S && S.user && S.user.peran === 'pantau'); }
  function noL(l) { return String(l).replace(/^WHL\s*/i, ''); }
  function jalanU(u) { return u.on !== 0 && u.kc > 0; }
  var TRUK = '<svg viewBox="0 0 24 44" aria-hidden="true"><rect x="1.5" y="9" width="3" height="7" rx="1.2" fill="#10151f"/><rect x="19.5" y="9" width="3" height="7" rx="1.2" fill="#10151f"/><rect x="1.5" y="25" width="3" height="14" rx="1.2" fill="#10151f"/><rect x="19.5" y="25" width="3" height="14" rx="1.2" fill="#10151f"/><rect x="3" y="2" width="18" height="12" rx="3.5" fill="#f7f9fc"/><path d="M5 4.6q7-2.6 14 0l-1.2 4H6.2z" fill="#243a5c"/><rect x="4.4" y="1.4" width="3.4" height="1.8" rx=".9" fill="#ffe28a"/><rect x="16.2" y="1.4" width="3.4" height="1.8" rx=".9" fill="#ffe28a"/><rect x="3" y="15.4" width="18" height="26.6" rx="2" fill="var(--c)"/><path d="M3 17.4q0-2 2-2h3.4V42H5q-2 0-2-2z" fill="#fff" fill-opacity=".34"/><path d="M15.8 15.4H19q2 0 2 2V40q0 2-2 2h-3.2z" fill="#000" fill-opacity=".24"/><path d="M8.4 21.4h7.4M8.4 28.4h7.4M8.4 35.4h7.4" stroke="#000" stroke-opacity=".22" stroke-width="1.3"/></svg>';
  /** Tempat nomor lambung: sedekat mungkin dengan truknya, tidak saling menimpa. Dihitung ulang hanya saat zoom / data berubah. */
  function tataNomor(U, di, w, t, z, HL) {
    var k = [z, VT, w, t, PIL].join(); if (k === LTKK) return; LTKK = k; LTK = {};
    var kt = [[w - 64, 0, w, 228], [0, t - 26, 190, t]].concat(HL || []), bebas = function (a) { return !kt.some(function (b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }); };
    var T = U.map(function (u) { var p = di(u.la, u.lo); return { l: u.l, x: p[0], y: p[1], n: noL(u.l).length * 7 + 12 }; });
    T.forEach(function (a) { a.r = T.filter(function (b) { return Math.abs(a.x - b.x) < 60 && Math.abs(a.y - b.y) < 60; }).length; }); T.sort(function (a, b) { return a.r - b.r || a.y - b.y; });
    T.forEach(function (a) {
      var lihat = a.x > 0 && a.y > 0 && a.x < w && a.y < t, r, i, x, y, kk;
      for (r = 22; r < 330; r += 9) for (i = 0; i < 20; i++) {
        var s = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 10 - Math.PI / 2; x = a.x + Math.cos(s) * r * 1.15; y = a.y + Math.sin(s) * r; kk = [x - a.n / 2 - 1, y - 10, x + a.n / 2 + 1, y + 10];
        if (lihat && (kk[0] < 3 || kk[1] < 3 || kk[2] > w - 3 || kk[3] > t - 3)) continue;
        if (bebas(kk)) { kt.push(kk); LTK[a.l] = [x - a.x, y - a.y, r]; return; }
      }
      LTK[a.l] = [0, -22, 22];
    });
  }
  /* ---------- peta-gps-26des (Pak Fanza: "peta jelek betul"): unit yang berdekatan jadi 1 bulatan (jumlah + nama tempat). Dipencet = daftar nomornya. ---------- */
  var KLP = [], KLPK = '', GPIL = '', RK = 1;
  function dekat(ax, ay, bx, by) { return Math.hypot((ax - bx) / 64, (ay - by) / 88); } /* tegak lebih lebar: ada nama di bawah bulatan */
  function kelompok(U, z) {
    var k = [z, VT, PIL, U.length].join(); if (k === KLPK) return KLP; KLPK = k; var G = [];
    U.forEach(function (u) {
      var p = px(u.la, u.lo, z), g = null, d = 1e9; if (u.l === PIL) { G.push({ x: p[0], y: p[1], u: [u], sen: 1 }); return; }
      G.forEach(function (q) { if (q.sen) return; var j = dekat(q.x, q.y, p[0], p[1]); if (j < RK && j < d) { d = j; g = q; } });
      if (!g) { G.push({ x: p[0], y: p[1], u: [u] }); return; } g.x = (g.x * g.u.length + p[0]) / (g.u.length + 1); g.y = (g.y * g.u.length + p[1]) / (g.u.length + 1); g.u.push(u);
    });
    for (var i = 0, lagi = true; lagi && i < 40; i++) { lagi = false; for (var a = 0; a < G.length && !lagi; a++) for (var b = a + 1; b < G.length; b++) { var A = G[a], B2 = G[b]; if (A.sen || B2.sen || dekat(A.x, A.y, B2.x, B2.y) >= RK) continue; var n = A.u.length, m = B2.u.length; A.x = (A.x * n + B2.x * m) / (n + m); A.y = (A.y * n + B2.y * m) / (n + m); A.u = A.u.concat(B2.u); G.splice(b, 1); lagi = true; break; } }
    G.forEach(function (g) { var t = {}, n = 0; g.u.forEach(function (u) { var s = /^DI /.test(u.p) ? u.p.slice(3) : ''; if (s) { t[s] = (t[s] || 0) + 1; n++; } }); g.tmp = Object.keys(t).sort(function (a, b) { return t[b] - t[a]; }).slice(0, 2); g.nama = n * 2 >= g.u.length && n ? g.tmp.join(', ') : g.u.every(function (u) { return u.p !== 'JALAN'; }) ? '' : 'Di jalan'; if (g.nama === 'Di jalan') { g.tmp = []; g.nama = dekatMana(g, z); } g.id = g.u.map(function (u) { return u.l; }).sort().join('|'); });
    return (KLP = G);
  }
  function dekatMana(g, z) { var P = data('posisi:'), d = 1e9, n = ''; (P ? P.f : []).forEach(function (f) { if (!f.la || !f.lo || f.b) return; var p = px(f.la, f.lo, z), j = Math.hypot(p[0] - g.x, p[1] - g.y) * 156.5 / Math.pow(2, z); if (j < d) { d = j; n = String(f.n || f.k); } }); return n ? (d < 12 ? 'Dekat ' + n : 'Di jalan, ' + Math.round(d) + ' km dari ' + n) : 'Di jalan'; }
  function cincin(u) { var n = u.length, a = 0; return 'conic-gradient(' + ['muat', 'kosong', 'cek', 'area', 'pk', 'tanpa'].map(function (k) { var j = u.filter(function (x) { return kat(x) === k; }).length; if (!j) return ''; var s = 'var(' + KAT[k][1] + ') ' + (a / n * 360).toFixed(1) + 'deg ' + ((a + j) / n * 360).toFixed(1) + 'deg'; a += j; return s; }).filter(Boolean).join(',') + ')'; }
  function kartuGrup(W) {
    var K = W.querySelector('.ktg'), g = GPIL && KLP.filter(function (x) { return x.u.length > 1 && x.id === GPIL; })[0]; if (!g) { GPIL = ''; if (K) K.remove(); return; }
    if (!K) { K = document.createElement('div'); K.className = 'ktg'; W.appendChild(K); }
    var L = g.u.slice().sort(function (a, b) { return a.l.localeCompare(b.l, undefined, { numeric: true }); });
    var s = '<b>' + (g.nama ? esc(g.nama) + ', ' : '') + L.length + ' unit</b><div class="ktn">' + L.map(function (u) { return '<button type="button" data-g="titik:' + esc(u.l) + '" class="' + (u.on === 0 ? 'off' : '') + '" style="--c:var(' + KAT[kat(u)][1] + ')">' + esc(noL(u.l)) + '</button>'; }).join('') + '</div>' + (PM.z < 16 ? '<button type="button" class="bsr" data-g="kbesar">Perbesar peta</button>' : '') + '<button type="button" class="x" data-g="kgrup:" aria-label="Tutup">×</button>';
    if (K.getAttribute('data-s') !== s) { K.innerHTML = s; K.setAttribute('data-s', s); }
  }
  function gayaPeta() {
    if (document.getElementById('gpaPetaGaya')) return; var s = document.createElement('style'); s.id = 'gpaPetaGaya';
    s.textContent = '.gpa .gpaPeta .ti button.kl{z-index:3;width:46px;min-width:0;height:46px;padding:0;border:0;border-radius:50%;background:var(--k);box-shadow:0 0 0 2px #fff,0 4px 10px rgba(0,0,0,.55);font-size:16px;font-weight:800;color:#fff}.gpa .gpaPeta .ti button.kl.bs{width:58px;height:58px;font-size:20px}.gpa .gpaPeta .ti button.kl u{position:absolute;inset:6px;display:grid;place-items:center;border-radius:50%;text-decoration:none;background:#14203a}.gpa .gpaPeta .ti button.kl.pil{box-shadow:0 0 0 3px #ffd86b,0 4px 12px rgba(0,0,0,.6)}.gpa .gpaPeta .ti button.kl em{position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:5px;padding:2px 8px;border-radius:7px;font-style:normal;font-size:12px;line-height:16px;font-weight:800;white-space:nowrap;color:#fff;background:rgba(10,16,30,.88)}'
      + '.gpa .gpaPeta .ti span.tp{margin:0;color:#fff;background:rgba(10,16,30,.7)}html.pntMode .gpa .gpaPeta .ub{filter:brightness(1.22) saturate(1.05)}.gpa .gpaPeta .ti button.no{height:22px;line-height:19px;font-size:12.5px;padding:0 7px}'
      + '.gpaPeta .ktg{position:absolute;z-index:6;left:10px;right:10px;bottom:10px;padding:14px;border-radius:18px;color:#fff;background:rgba(14,22,40,.97);box-shadow:0 0 0 1.5px #d9a94e,0 14px 26px -8px rgba(0,0,0,.8)}.ktg>b{display:block;font-size:17px;font-weight:800;margin-bottom:10px;padding-right:34px}.ktg .ktn{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:7px;max-height:190px;overflow:auto;touch-action:pan-y}.gpa .ktg .ktn button{display:grid;place-items:center;text-align:center;height:44px;border-radius:11px;font-size:15px;font-weight:800;color:#fff;background:#33415c;background:color-mix(in srgb,var(--c) 66%,#000)}.gpa .ktg .ktn .off{outline:1.5px dashed rgba(255,255,255,.6);outline-offset:-3px}.gpa .ktg .bsr{display:grid;place-items:center;text-align:center;width:100%;min-height:46px;margin-top:10px;border-radius:13px;font-size:15px;font-weight:800;color:#3a1a00;background:linear-gradient(180deg,#ffe9ae,#d9a94e)}.gpa .ktg .x{position:absolute;right:4px;top:4px;width:44px;height:44px;font-size:24px;color:#fff;background:none}';
    document.head.appendChild(s);
  }
  function lukisTs(W, U, w, t, z, di, sv, halus) {
    gayaPeta(); var c0 = px(PM.la, PM.lo, z), gx = c0[0] - w / 2, gy = c0[1] - t / 2, KG = kelompok(U, z), RM = KG.filter(function (g) { return g.u.length > 1; }), SM = U; U = KG.filter(function (g) { return g.u.length === 1; }).map(function (g) { return g.u[0]; });
    tataNomor(U, di, w, t, z, RM.map(function (g) { return [g.x - gx - 30, g.y - gy - 30, g.x - gx + 30, g.y - gy + (g.nama ? 54 : 30)]; })); var L = W.querySelector('.ti'), ada = {}, uk = Math.max(9, Math.min(22, 9 + (z - 9) * 2.1)), gr = '';
    L.classList.toggle('halus', !!halus);
    U.forEach(function (u) {
      var p = di(u.la, u.lo), o = LTK[u.l] || [0, -22, 22], c = 'var(' + KAT[kat(u)][1] + ')'; if (p[0] < -400 || p[1] < -400 || p[0] > w + 400 || p[1] > t + 400) return; ada[u.l] = 1;
      var e = L.querySelector('[data-tk="' + u.l + '"]'), n = L.querySelector('[data-no="' + u.l + '"]');
      if (!e) { e = document.createElement('i'); e.setAttribute('data-tk', u.l); e.innerHTML = '<s></s><em>' + TRUK + '</em>'; L.appendChild(e); n = document.createElement('button'); n.type = 'button'; n.setAttribute('data-no', u.l); n.setAttribute('data-g', 'titik:' + u.l); n.textContent = noL(u.l); L.appendChild(n); }
      e.className = 'tk' + (jalanU(u) ? ' jln' : '') + (u.on === 0 ? ' off' : '') + (PIL === u.l ? ' pil' : ''); e.style.cssText = 'left:' + p[0].toFixed(1) + 'px;top:' + p[1].toFixed(1) + 'px;--u:' + uk.toFixed(1) + 'px;--r:' + (Number(u.ar) || 0) + 'deg;--c:' + c;
      n.className = 'no' + (u.on === 0 ? ' off' : '') + (PIL === u.l ? ' pil' : ''); n.style.cssText = 'left:' + (p[0] + o[0]).toFixed(1) + 'px;top:' + (p[1] + o[1]).toFixed(1) + 'px;--c:' + c; n.setAttribute('aria-label', u.l + ', ' + KAT[kat(u)][0]);
      if (o[2] > 24) gr += '<line x1="' + p[0].toFixed(0) + '" y1="' + p[1].toFixed(0) + '" x2="' + (p[0] + o[0]).toFixed(0) + '" y2="' + (p[1] + o[1]).toFixed(0) + '" stroke="#fff" stroke-opacity=".55" stroke-width="1"/>';
    });
    Array.prototype.slice.call(L.children).forEach(function (e) { var l = e.getAttribute('data-tk') || e.getAttribute('data-no'); if (l && !ada[l]) e.remove(); });
    var kh = '', sb = {}, tl = []; RM.forEach(function (g) { var x = g.x - gx, y = g.y - gy; if (x < -40 || y < -60 || x > w + 40 || y > t + 40) return; g.tmp.forEach(function (s) { sb[s] = 1; }); kh += '<button type="button" class="kl' + (g.u.length > 9 ? ' bs' : '') + (g.id === GPIL ? ' pil' : '') + '" data-g="kgrup:' + esc(g.id) + '" style="left:' + x.toFixed(1) + 'px;top:' + y.toFixed(1) + 'px;--k:' + cincin(g.u) + '" aria-label="' + g.u.length + ' unit' + (g.nama ? ', ' + esc(g.nama) : ' berdekatan') + '"><u>' + g.u.length + '</u>' + (g.nama ? '<em>' + esc(g.nama) + '</em>' : '') + '</button>'; });
    var Pf = data('posisi:'); (Pf ? Pf.f : []).forEach(function (f) { if (f.b && z < 12 || sb[f.n] || sb[f.k]) return; var p = di(f.la, f.lo), y = p[1] + 16; if (p[0] < 30 || y < 14 || p[0] > w - 80 || y > t - 30) return; if (RM.some(function (g) { return Math.abs(g.x - gx - p[0]) < 58 && Math.abs(g.y - gy - y) < 44; }) || U.some(function (u) { var q = di(u.la, u.lo), o = LTK[u.l] || [0, 0]; return Math.abs(q[0] + o[0] - p[0]) < 48 && Math.abs(q[1] + o[1] - y) < 22; }) || tl.some(function (q) { return Math.abs(q[0] - p[0]) < 70 && Math.abs(q[1] - y) < 24; })) return; tl.push([p[0], y]); kh += '<span class="tp" style="left:' + p[0].toFixed(0) + 'px;top:' + y.toFixed(0) + 'px">' + esc(f.n) + '</span>'; });
    var KL = L.querySelector('.klp'); if (!KL) { KL = document.createElement('div'); KL.className = 'klp'; L.appendChild(KL); } if (KL._h !== kh) { KL.innerHTML = kh; KL._h = kh; }
    W.querySelector('svg').innerHTML = sv + gr; kartuTs(W, SM); kartuGrup(W);
    var P = data('posisi:'), h = W.querySelector('.hak'); if (h && P) h.textContent = (P.langsung ? 'TrackSolid ' + P.langsung + ' · ' : '') + 'Peta: Esri';
  }
  /** Kartu kecil di peta saat 1 unit diketuk. */
  function kartuTs(W, U) {
    var K = W.querySelector('.ktu'), u = PIL && U.filter(function (x) { return x.l === PIL; })[0]; if (!u) { if (K) K.remove(); return; }
    if (!K) { K = document.createElement('div'); K.className = 'ktu'; W.appendChild(K); }
    var R = ritHari()[u.l], s = '<img src="img/cn/truk.webp?v=5cab093a" alt=""><div><b>' + esc(u.l) + '</b><span style="--c:var(' + KAT[kat(u)][1] + ')">' + KAT[kat(u)][0] + (u.on === 0 ? ', GPS mati' : jalanU(u) ? ', ' + ang(u.kc) + ' km/jam' : ', berhenti') + '</span><small>' + esc(tempat(u)) + '</small><small>' + (R ? ang(R.n) + ' rit' : '0 rit') + (u.kh == null ? '' : ' · ' + ang(u.kh) + ' km hari ini') + (u.gt ? ' · ' + esc(u.gt) : '') + '</small></div><button type="button" data-g="unit:' + esc(u.l) + '">Rincian</button><button type="button" class="x" data-g="titik:" aria-label="Tutup">×</button>';
    if (K.getAttribute('data-s') !== s) { K.innerHTML = s; K.setAttribute('data-s', s); }
  }
  /** Titik saja, ringan, tiap 20 detik selama peta terbuka. */
  function segarTitik() {
    if (!el || document.hidden || DET || TAB !== 'peta' || !own() || !data('posisi:') || segarTitik.j) return; var S = sesi(), no = aku; segarTitik.j = 1;
    API.Pusat.panggil('pusatGpsApp', [S && S.tokenPusat, 'titik', ''], 30000).then(function (h) {
      segarTitik.j = 0; var P = data('posisi:'); if (no !== aku || !el || !P || !h || !h.ok || !h.t) return;
      P.u.forEach(function (u) { var x = h.t[u.l]; if (!x) return; u.la = x[0]; u.lo = x[1]; u.kc = x[2]; u.on = x[3]; u.ar = x[4]; u.gt = x[5]; }); P.langsung = h.langsung || P.langsung; VT++; if (!Object.keys(JR).length) lukis(true);
    }, function () { segarTitik.j = 0; });
  }
  function lukis(halus) {
    var W = el && el.querySelector('.gpaPeta'), P = data('posisi:'); if (!W || !P || !PM) return; var w = W.clientWidth, t = W.clientHeight, U = P.u.filter(function (u) { return u.la && u.lo; });
    if (!w) return; if (!PM.z) { var T = U.map(function (u) { return [u.la, u.lo]; }); var FJ = P.f.filter(function (f) { return f.la && f.lo; }); if (own() && FJ.length > 1) { var la = FJ.map(function (f) { return f.la; }), lo = FJ.map(function (f) { return f.lo; }), T1 = T.filter(function (t) { return t[0] > Math.min.apply(null, la) - 0.12 && t[0] < Math.max.apply(null, la) + 0.12 && t[1] > Math.min.apply(null, lo) - 0.12 && t[1] < Math.max.apply(null, lo) + 0.12; }); if (T1.length) T = T1; } if (!T.length) T = P.f.map(function (f) { return [f.la, f.lo]; }); if (!T.length) T = [[-3.6, 103.7]]; pas(T, w, t); }
    var z = PM.z, c = px(PM.la, PM.lo, z), x0 = c[0] - w / 2, y0 = c[1] - t / 2, mx = Math.pow(2, z), ub = W.querySelector('.ub'), ada = {}, x, y;
    var dasar = 'https://server.arcgisonline.com/ArcGIS/rest/services/' + (PM.sat ? 'World_Imagery' : 'World_Street_Map') + '/MapServer/tile/';
    for (x = Math.floor(x0 / 256); x * 256 < x0 + w; x++) for (y = Math.floor(y0 / 256); y * 256 < y0 + t; y++) {
      if (y < 0 || y >= mx) continue; var id = (PM.sat ? 's' : 'j') + z + '_' + x + '_' + y; ada[id] = 1; var im = ub.querySelector('[data-u="' + id + '"]');
      if (!im) { im = document.createElement('img'); im.alt = ''; im.setAttribute('data-u', id); im.onerror = function () { this.style.visibility = 'hidden'; }; im.src = dasar + z + '/' + y + '/' + ((x % mx) + mx) % mx; ub.appendChild(im); }
      im.style.left = Math.round(x * 256 - x0) + 'px'; im.style.top = Math.round(y * 256 - y0) + 'px';
    }
    if (own() && PM.sat) Array.prototype.slice.call(ub.children).forEach(function (i) { var d = i.getAttribute('data-u'); if (d.charAt(0) !== 's' || !ada[d]) return; var n = 'n' + d.slice(1), m = ub.querySelector('[data-u="' + n + '"]'), q = d.slice(1).split('_'); ada[n] = 1; if (!m) { m = document.createElement('img'); m.alt = ''; m.setAttribute('data-u', n); m.style.zIndex = 1; m.onerror = function () { this.style.visibility = 'hidden'; }; m.src = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/' + q[0] + '/' + q[2] + '/' + ((q[1] % mx) + mx) % mx; ub.appendChild(m); } m.style.left = i.style.left; m.style.top = i.style.top; });
    Array.prototype.slice.call(ub.children).forEach(function (i) { if (!ada[i.getAttribute('data-u')]) i.remove(); });
    var sv = '', ti = '', di = function (la, lo) { var p = px(la, lo, z); return [p[0] - x0, p[1] - y0]; };
    var lb = []; P.f.slice().sort(function (a, b) { return urutArea(a.k) - urutArea(b.k); }).forEach(function (f) { var p = di(f.la, f.lo), g = 'fill="var(--aksen)" fill-opacity=".18" stroke="var(--aksen)" stroke-width="2"'; sv += f.po ? '<polygon points="' + f.po.map(function (q) { return di(q[0], q[1]).map(Math.round).join(','); }).join(' ') + '" ' + g + '/>' : '<circle cx="' + p[0].toFixed(0) + '" cy="' + p[1].toFixed(0) + '" r="' + Math.max(3, f.r / (156543.03 * Math.cos(f.la * Math.PI / 180) / Math.pow(2, z))).toFixed(0) + '" ' + g + '/>'; if ((!f.b || z >= 12) && !lb.some(function (q) { return Math.abs(q[0] - p[0]) < 58 && Math.abs(q[1] - p[1]) < 24; }) && lb.push(p) && p[0] > 0 && p[0] < w && p[1] > 30 && p[1] < t) ti += '<span style="left:' + p[0].toFixed(0) + 'px;top:' + p[1].toFixed(0) + 'px">' + esc(f.n) + '</span>'; });
    if (own()) { lukisTs(W, U, w, t, z, di, sv, halus); return; }
    W.querySelector('svg').innerHTML = sv;
    var G = []; U.forEach(function (u) { var p = di(u.la, u.lo); if (p[0] < -30 || p[1] < -30 || p[0] > w + 30 || p[1] > t + 30) return; var g = G.filter(function (q) { return Math.abs(q.x - p[0]) < 42 && Math.abs(q.y - p[1]) < 30; })[0]; if (g) g.u.push(u); else G.push({ x: p[0], y: p[1], u: [u] }); });
    G.forEach(function (g) { var u = g.u[0], s = 'left:' + g.x.toFixed(0) + 'px;top:' + g.y.toFixed(0) + 'px;'; ti += g.u.length > 1 ? '<button type="button" class="gr" data-g="grup:' + esc(g.u.map(function (q) { return q.l; }).join('|')) + '" style="' + s + '" aria-label="' + g.u.length + ' unit berdekatan">' + g.u.length + '</button>' : '<button type="button" data-g="unit:' + esc(u.l) + '" class="' + (u.on === 0 ? 'off' : '') + '" style="' + s + '--c:var(' + KAT[kat(u)][1] + ')">' + esc(String(u.l).replace(/^WHL\s*/i, '')) + '</button>'; });
    W.querySelector('.ti').innerHTML = ti;
  }
  function zum(n, ax, ay) { var W = el.querySelector('.gpaPeta'); if (!W || !PM.z) return; var z = Math.max(6, Math.min(18, PM.z + n)); if (z === PM.z) return; var w = W.clientWidth, t = W.clientHeight; ax = ax == null ? w / 2 : ax; ay = ay == null ? t / 2 : ay; var c = px(PM.la, PM.lo, PM.z), g = balik(c[0] + ax - w / 2, c[1] + ay - t / 2, PM.z), q = px(g[0], g[1], z), p = balik(q[0] - ax + w / 2, q[1] - ay + t / 2, z); PM.z = z; PM.la = p[0]; PM.lo = p[1]; lukis(); }
  var JR = {}, GS = null, GESER = false;
  function turun(e) { var W = e.target.closest && e.target.closest('.gpaPeta'); if (!W || e.target.closest('.alat,.ktg,.ktu')) return; if (e.isPrimary) JR = {}; JR[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(JR); GESER = false; GS = k.length === 1 ? { x: e.clientX, y: e.clientY, c: px(PM.la, PM.lo, PM.z) } : { d: jarak(k) }; }
  function jarak(k) { var a = JR[k[0]], b = JR[k[1]]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; }
  function gerak(e) {
    if (!JR[e.pointerId] || !GS || !el) return; JR[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(JR), W = el.querySelector('.gpaPeta'); if (!W) { JR = {}; return; }
    if (k.length >= 2) { GESER = true; if (!GS.d) { GS = { d: jarak(k) }; return; } var r = jarak(k) / GS.d, b = W.getBoundingClientRect(), a = JR[k[0]], c = JR[k[1]]; if (r > 1.45 || r < 0.69) { zum(r > 1 ? 1 : -1, (a[0] + c[0]) / 2 - b.left, (a[1] + c[1]) / 2 - b.top); GS.d = jarak(k); } return; }
    if (!GS.c) { GS = { x: e.clientX, y: e.clientY, c: px(PM.la, PM.lo, PM.z) }; return; }
    var dx = e.clientX - GS.x, dy = e.clientY - GS.y; if (!GESER && Math.hypot(dx, dy) < 7) return; GESER = true; var p = balik(GS.c[0] - dx, GS.c[1] - dy, PM.z); PM.la = p[0]; PM.lo = p[1]; lukis();
  }
  function naik(e) { if (!JR[e.pointerId]) return; delete JR[e.pointerId]; GS = null; if (GESER) setTimeout(function () { GESER = false; }, 60); }
  function roda(e) { var W = e.target.closest && e.target.closest('.gpaPeta'); if (!W) return; e.preventDefault(); if (Date.now() - (PM.rt || 0) < 160) return; PM.rt = Date.now(); var b = W.getBoundingClientRect(); zum(e.deltaY < 0 ? 1 : -1, e.clientX - b.left, e.clientY - b.top); }
  function skema() {
    var P = data('posisi:'); if (!window.WHL_SKEMA) return kosong('Skema rute belum tersedia.');
    var md = lebar() ? 'lebar' : 'tegak', k = window.WHL_SKEMA.gambar({ skema: { u: P.u, f: P.f } }, md);
    return '<section class="peta-k"><div class="lgds"><span class="lgd">' + k.jalan + ' di jalan</span><span class="lgd"><i style="background:' + window.WHL_SKEMA.JALAN.MUAT.warna + '"></i>' + k.muat + ' bermuatan</span><span class="lgd"><i style="background:' + window.WHL_SKEMA.JALAN.KOSONG.warna + '"></i>' + k.kosong + ' kosong</span></div><div class="peta-isi">' + k.svg + '</div><div class="peta-ket" data-w="skm">Ketuk unit untuk keterangan. Posisi di jalan = ruas terdekat.' + (k.tdk.length ? ' ' + k.tdk.length + ' unit belum terpetakan.' : '') + '</div></section>';
  }

  /* ---------- ritase ---------- */
  function batang(L) { var m = Math.max.apply(null, L.map(function (x) { return x[1]; }).concat([1])), rapat = L.length > 16; return '<div class="gpaG">' + L.map(function (x, i) { return '<div>' + (x[1] ? '<b>' + ang(x[1]) + '</b>' : '') + '<i style="height:' + Math.round(x[1] / m * 78) + '%"></i>' + (rapat && i % 3 ? '&nbsp;' : esc(x[0])) + '</div>'; }).join('') + '</div>'; }
  function ritRute(R) { return R.rit.filter(function (x) { return (!RUTE || x[2] === RUTE) && lolos(x[1]); }); }
  function isiRit(R) {
    if (RSUB === 'unit' || RSUB === 'belum') {
      var L = R.u.filter(function (u) { return lolos(u.l) && (RSUB === 'belum' ? !u.n : u.n) && (!RUTE || RSUB === 'belum' || u.pr[RUTE]); });
      if (!L.length) return kosong(RSUB === 'belum' ? 'Semua unit sudah muat.' : 'Belum ada rit yang cocok.');
      return '<div class="gpaK" style="padding:3px 14px"><div class="gpaD">' + L.map(function (u) { return btnUnit(u.l, u.n ? '--gMuat' : '--gTanpa', '', '<b>' + (RUTE && u.n ? u.pr[RUTE] : u.n) + '</b>rit', u.n ? esc(Object.keys(u.pr).map(function (r) { return rutePendek(r) + ' ' + u.pr[r]; }).join(', ')) + '<br>muat terakhir ' + esc(u.tr) + (u.md ? ' · jalan ' + lama(u.md) : '') : esc(String(u.p || 'Posisi belum ada').toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); }) + (u.mu ? ', ' + String(u.mu).toLowerCase() : '')) + (u.ml ? '<br>muat terakhir ' + esc(u.ml.j) + ', ' + esc(rutePendek(u.ml.r)) : '')); }).join('') + '</div></div>';
    }
    var C = ritRute(R); if (!C.length) return kosong('Belum ada catatan rit yang cocok.');
    return '<div class="gpaK" style="padding:3px 14px"><div class="gpaD">' + C.slice(0, RITN).map(function (x) {
      return btnUnit(x[1], x[5] ? '--gCek' : '--gMuat', rutePendek(x[2]), '<b>' + (x[5] ? 'Jalan' : lama(x[10])) + '</b>' + ang(x[14]) + ' km', 'Berangkat ' + esc(x[7] || '–') + (x[8] != null ? ' (di lokasi muat ' + lama(x[8]) + ')' : '') + '<br>' + (x[5] ? 'Masih bermuatan di jalan' : 'Tiba ' + esc(x[9] || '–') + (x[11] != null ? ', bongkar ' + lama(x[11]) + (x[12] ? ' (belum keluar)' : '') : '')));
    }).join('') + '</div></div>' + (C.length > RITN ? '<button type="button" class="gpaT" data-g="ritlagi" style="text-align:center">Tampilkan lagi (' + (C.length - RITN) + ')</button>' : '') + (R.total > R.rit.length ? '<p class="gpaKc">Catatan dibatasi ' + ang(R.rit.length) + ' rit terbaru dari ' + ang(R.total) + '.</p>' : '');
  }
  function hRit() {
    return pilih(Object.keys(PERN).sort(function (a, b) { return ['hari', 'kemarin', '7', 'bulan'].indexOf(a) - ['hari', 'kemarin', '7', 'bulan'].indexOf(b); }).map(function (k) { return [k, PERN[k]]; }), PER, 'per') + tunggu('rit:' + PER, function (R) {
      var sd = R.u.filter(function (u) { return u.n; }).length, jl = R.rit.filter(function (x) { return x[5]; }).length, med = {};
      R.rit.forEach(function (x) { if (x[10] > 0) (med[x[2]] = med[x[2]] || []).push(x[10]); });
      var satu = R.tanggal.length < 2, jam = []; for (var i = 0; i < 24; i++) { var j = (i + 6) % 24; jam.push([('0' + j).slice(-2), R.perJam[j] || 0]); }
      var hari = R.tanggal.map(function (t, i) { return [String(+t.slice(8)), R.u.reduce(function (s, u) { return s + (u.ph[i] || 0); }, 0)]; });
      return kotak([[ang(R.total), 'Rit'], [sd, 'Sudah muat', '--gMuat', 'rs:unit', RSUB === 'unit'], [R.u.length - sd, 'Belum muat', '', 'rs:belum', RSUB === 'belum'], [jl, 'Masih di jalan', '--gCek', 'rs:catat', RSUB === 'catat']])
        + '<div class="gpaK"><h3>' + (satu ? 'Rit per jam muat' : 'Rit per hari tambang') + '</h3>' + batang(satu ? jam : hari) + '</div>'
        + (Object.keys(med).length ? '<div class="gpaK"><h3>Lama jalan umumnya</h3>' + R.rute.filter(function (r) { return med[r]; }).map(function (r) { var a = med[r].sort(function (x, y) { return x - y; }), m = Math.floor(a.length / 2); return '<div class="gpaB"><span>' + esc(rutePendek(r)) + '</span><b>' + lama(a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) + '</b></div>'; }).join('') + '<p class="gpaKc">Nilai tengah, dari berangkat muat sampai tiba.</p></div>' : '')
        + (window.WHL_DASHAPP && window.WHL_DASHAPP.boleh(sesi()) ? '<button type="button" class="gpaT" data-g="dash">Rit per rute dan tonase<small>Ada di Dashboard WHL</small></button>' : '')
        + '<h3 style="margin:18px 4px 8px;font-size:17px;font-weight:900">Rincian</h3>' + pilih([['unit', 'Sudah muat'], ['belum', 'Belum muat'], ['catat', 'Catatan rit']], RSUB, 'rs')
        + (RSUB !== 'belum' && R.rute.length > 1 ? pilih([['', 'Semua rute']].concat(R.rute.map(function (r) { return [r, rutePendek(r)]; })), RUTE, 'rute') : '') + cari() + '<div data-w="rit">' + isiRit(R) + '</div><p class="gpaKc">Hitungan GPS, hari tambang 06.00 sampai 06.00, dihitung saat unit berangkat muat. Bukan pengganti DO.' + (R.updated ? ' Data ' + esc(R.updated) + '.' : '') + '</p>';
    });
  }

  /* ---------- KM ---------- */
  function kel(v) { return v == null ? '' : v > 200 ? 'k3' : v >= 60 ? 'k2' : v >= 1 ? 'k1' : 'k0'; }
  function bulanPilih() { var b = new Date(Date.now() + 3600000), L = [['h7', '7 hari'], ['h30', '30 hari']]; /* WIB - 6 jam = UTC + 1 jam */ for (var i = 0; i < 6; i++) { var d = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() - i, 1)); L.push([d.toISOString().slice(0, 7), BL[d.getUTCMonth()] + ' ' + d.getUTCFullYear()]); } return L; }
  function tabelKm(D) {
    var U = D.u.filter(function (u) { return lolos(u.l); }); if (!U.length) return kosong('Tidak ada unit yang cocok.');
    return '<div class="gpaH"><table><thead><tr><th>Unit</th><th>Total</th>' + D.tanggal.map(function (t) { return '<th>' + (+t.slice(8)) + '/' + (+t.slice(5, 7)) + '</th>'; }).reverse().join('') + '</tr></thead><tbody>' + U.map(function (u) { return '<tr><td><button type="button" data-g="unit:' + esc(u.l) + '">' + esc(u.l) + '</button></td><td>' + ang(u.t) + '</td>' + u.km.slice().reverse().map(function (v) { return '<td class="' + kel(v) + '">' + (v == null ? '–' : ang(v)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function hKm() {
    return pilih(bulanPilih(), KMP, 'km') + tunggu('km:' + KMP, function (D) {
      var tot = D.u.reduce(function (s, u) { return s + u.t; }, 0), hr = D.tanggal.map(function (t, i) { return [String(+t.slice(8)), Math.round(D.u.reduce(function (s, u) { return s + (u.km[i] || 0); }, 0))]; }), z = D.tanggal.length - 1, k = { k3: 0, k2: 0, k1: 0, k0: 0 }, ada = D.u.filter(function (u) { return u.t >= 1; }).length;
      D.u.forEach(function (u) { var c = kel(u.km[z]); if (c) k[c]++; });
      return (D.peringatan ? '<div class="gpaPita">' + esc(D.peringatan) + '</div>' : '') + kotak([[ang(tot), 'Total km'], [ada, 'Unit jalan'], [ang(ada ? tot / ada : 0), 'Km per unit']])
        + '<div class="gpaK"><h3>Hari terakhir, ' + tglP(D.tanggal[z] || '') + '</h3><div class="gpaB"><span>Jauh, di atas 200 km</span><b>' + k.k3 + ' unit</b></div><div class="gpaB"><span>Sedang, 60 sampai 200 km</span><b>' + k.k2 + ' unit</b></div><div class="gpaB"><span>Dekat, di bawah 60 km</span><b>' + k.k1 + ' unit</b></div><div class="gpaB"><span>Tidak jalan</span><b>' + k.k0 + ' unit</b></div></div>'
        + '<div class="gpaK"><h3>Km semua unit per hari</h3>' + batang(hr.map(function (x) { return [x[0], hr.length > 10 ? Math.round(x[1] / 1000) : x[1]]; })) + (hr.length > 10 ? '<p class="gpaKc">Dalam ribu km.</p>' : '') + '</div>' + cari() + '<div class="gpaK" data-w="km">' + tabelKm(D) + '</div><p class="gpaKc">Hari tambang 06.00 sampai 06.00. Strip = belum ada data, bukan 0. Bulan yang lebih lama ada di halaman web.</p>' + pintu();
    });
  }

  /* ---------- detail unit ---------- */
  function hDet() {
    var P = data('posisi:'), u = P && P.u.filter(function (x) { return x.l === DET; })[0], R = ritHari()[DET], h = '', br = function (a, b) { return b === '' || b == null ? '' : '<div class="gpaB"><span>' + a + '</span><b>' + esc(b) + '</b></div>'; };
    if (u) {
      var k = kat(u);
      h += kotak([[data('rit:hari') ? (R ? R.n : 0) : '–', 'Rit hari ini', '--gMuat'], [u.kh == null ? '–' : ang(u.kh), 'Km hari ini'], [u.on == null ? '–' : ang(u.sp), 'Km/jam'], [u.on == null ? '–' : ang(u.ef) + '%', 'Efektivitas']]);
      h += '<div class="gpaK"><h3>Sekarang</h3>' + br('Status', KAT[k][0]) + br('Posisi', tempat(u)) + (u.p === 'JALAN' ? br('Sudah jalan', ang(u.km, 1) + ' km') : '') + br('GPS', u.on == null ? 'Belum ada catatan' : u.on ? 'Hidup' : 'Mati') + br('Jarak 1 jam terakhir', u.on == null ? '' : ang(u.jr, 1) + ' km') + (u.gt ? br('Kecepatan sekarang', ang(u.kc) + ' km/jam') + br('Titik TrackSolid', u.gt) : br('Diperbarui', u.up)) + (u.la ? '<button type="button" class="gpaT" data-g="dipeta">Lihat di peta</button>' : '') + '</div>';
      if (u.pk) h += '<div class="gpaK"><h3>Pos Kontrol</h3>' + br('Tiket', [u.pk.s, u.pk.je].filter(Boolean).join(', ')) + br('Kerusakan', u.pk.ke) + br('Mekanik', u.pk.me) + br('Masuk', u.pk.m + (u.pk.tg ? ' (' + u.pk.tg + ')' : '')) + br('Selesai', u.pk.x) + (CTX.pk ? '<button type="button" class="gpaT" data-g="pk">Buka di Pos Kontrol</button>' : '') + '</div>';
    } else h += P ? kosong('Unit ini belum ada di data posisi.') : tunggu('posisi:', function () { return ''; });
    var D = data('rit:hari'), C = D ? D.rit.filter(function (x) { return x[1] === DET; }) : [];
    if (C.length) h += '<div class="gpaK"><h3>Rit hari ini</h3>' + C.map(function (x) { return '<div class="gpaB"><span>' + esc(rutePendek(x[2])) + '</span><b>' + esc(jamSaja(x[7])) + ' ke ' + (x[5] ? 'masih jalan' : esc(jamSaja(x[9])) + ' (' + lama(x[10]) + ')') + '</b></div>'; }).join('') + '</div>';
    h += '<div class="gpaK"><h3>7 hari terakhir</h3>' + tunggu('hari7:' + DET, function (d) { var L = d.hari.slice().sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }); return (d.peringatan ? '<div class="gpaPita">' + esc(d.peringatan) + '</div>' : '') + batang(L.map(function (x) { return [String(+x[0].slice(8)), Math.round(x[1])]; })) + L.slice().reverse().map(function (x) { return '<div class="gpaB"><span>' + tglP(x[0]) + '</span><b>' + ang(x[1], 1) + ' km · ' + ang(x[2]) + ' km/jam · ' + lama(x[3]) + '</b></div>'; }).join(''); }) + '</div>';
    h += '<div class="gpaK"><h3>Catatan tiap jam</h3>' + tunggu('log:' + DET, function (d) { return d.jam.length ? d.jam.slice(0, LOGN).map(function (x) { return '<div class="gpaB"><span>' + esc(x[0]) + '</span><b>' + (x[1] ? 'Hidup' : 'Mati') + (x[3] ? ', mesin ' + (/ON/i.test(x[3]) ? 'nyala' : 'mati') : '') + ' · ' + ang(x[4], 1) + ' km · ' + ang(x[2]) + ' km/jam · jalan ' + ang(x[5]) + ' m (' + ang(x[6]) + '%)</b></div>'; }).join('') + (d.jam.length > LOGN ? '<button type="button" class="gpaT" data-g="loglagi" style="text-align:center">Tampilkan lagi (' + (d.jam.length - LOGN) + ')</button>' : '') : kosong('Belum ada catatan 7 hari ini.'); }) + '</div>';
    return h;
  }

  /* ---------- lapis & aksi ---------- */
  function lebar() { return (window.innerWidth || 400) >= 700; }
  function sibuk() { return Object.keys(B).some(function (k) { return B[k].jalan; }); }
  function ketikan() { var a = document.activeElement; return !!(a && el && el.contains(a) && a.tagName === 'INPUT'); }
  function kepalaGps() {
    var P = data('posisi:'), seg = '<button type="button" class="w3-bulat segar' + (sibuk() ? ' putar' : '') + '" data-g="segar" aria-label="Muat ulang">' + W.ikon('segar') + '</button>';
    var o = { judul: DET || 'Tracking GPS', kecil: DET ? 'Tracking GPS' : 'Posisi, ritase dan KM unit', kembali: 'data-d="kembali" data-g="kembali"', kananHtml: seg, gambar: DET ? 'trukWhl' : 'peta', ikon: 'truk' }, n = function (x) { return '<b>' + x + '</b>'; };
    if (DET) {
      var u = P && P.u.filter(function (x) { return x.l === DET; })[0], R = ritHari()[DET];
      o.label = 'Rit hari ini'; o.angkaHtml = n(data('rit:hari') ? (R ? R.n : 0) : '–'); o.ketHtml = u ? esc(KAT[kat(u)][0] + ' · ' + tempat(u)) : '';
    } else if (TAB === 'ritase') {
      var D = data('rit:' + PER); o.label = 'Rit, ' + String(PERN[PER] || '').toLowerCase(); o.angkaHtml = n(D ? ang(D.total) : '…'); o.ketHtml = D ? esc(D.u.filter(function (x) { return x.n; }).length + ' unit sudah muat · hari tambang 06.00-06.00') : '';
    } else if (TAB === 'km') {
      var K = data('km:' + KMP); o.label = 'Total km'; o.angkaHtml = n(K ? ang(K.u.reduce(function (s, x) { return s + x.t; }, 0)) : '…'); o.ketHtml = K ? esc(K.u.filter(function (x) { return x.t >= 1; }).length + ' unit jalan') : '';
    } else {
      var hd = 0, mu = 0, ks = 0; if (P) P.u.forEach(function (x) { if (x.on === 1) hd++; var k = kat(x); if (k === 'muat') mu++; if (k === 'kosong') ks++; });
      o.label = 'Unit dipantau'; o.angkaHtml = n(P ? P.u.length : '…'); o.ketHtml = P ? esc(hd + ' GPS hidup · ' + mu + ' bermuatan · ' + ks + ' kosong') : '';
      if (TAB === 'peta') { o.pendek = 1; o.label = ''; o.angkaHtml = ''; o.ketHtml = ''; o.kecil = (P ? P.u.length + ' unit, ' + hd + ' GPS hidup' : 'Peta posisi unit'); }
    }
    return W.kepala(o);
  }
  function gambar(sopan) {
    if (!el) return; var G = el.querySelector('.w3-gulir'), y = G ? G.scrollTop : 0; el.classList.toggle('lb', lebar());
    if (!G) { el.innerHTML = '<div class="w3-gulir"><div class="gpaKp"></div><main class="w3-isi w3-naik"></main></div>'; G = el.querySelector('.w3-gulir'); }
    var I = G.querySelector('.w3-isi'), a = I.querySelector('.gpaBrs .on'); G.querySelector('.gpaKp').innerHTML = kepalaGps();
    if (sopan && own() && TAB === 'peta' && !DET && data('posisi:') && I.querySelector('.gpaPeta .hak')) { VT++; lukis(true); return; } /* peta tidak dibangun ulang, truk bergeser halus */
    if (sopan && TAB === 'peta' && !DET && PM && PM.mode === 'skema3d' && data('posisi:') && I.querySelector('[data-sk3]')) { pasang3d(); return; } /* dunia 3D tidak dibangun ulang, truk meluncur ke posisi baru */
    if (sopan && (ketikan() || Object.keys(JR).length)) { isiUlang(); lukis(); return; } /* jangan mengganti kotak yang sedang diketik / peta yang sedang digeser */
    var gs = Array.prototype.map.call(I.querySelectorAll('.gpaBrs,.gpaH'), function (x) { return x.scrollLeft; }), TB = ['unit', 'peta', 'ritase', 'km'];
    I.innerHTML = DET ? hDet() : W.tab([{ t: 'Unit', attr: 'data-g="tab:unit"' }, { t: 'Peta', attr: 'data-g="tab:peta"' }, { t: 'Ritase', attr: 'data-g="tab:ritase"' }, { t: 'KM', attr: 'data-g="tab:km"' }], TB.indexOf(TAB)) + { unit: hUnit, peta: hPeta, ritase: hRit, km: hKm }[TAB]();
    pasang3d(); G.scrollTop = y; if (a) Array.prototype.forEach.call(I.querySelectorAll('.gpaBrs,.gpaH'), function (x, i) { if (gs[i]) x.scrollLeft = gs[i]; });
    lukis();
  }
  var J3 = null; /* skema3d-bos-26des: lib/skema3d.js dimuat saat tabnya dibuka */
  function muat3d() { return J3 || (J3 = new Promise(function (ok, gagal) { if (window.WHL_SKEMA3D) return ok(); var s = document.createElement('script'); s.src = 'lib/skema3d.js?v=' + encodeURIComponent((window.WHL_KONFIG || {}).VERSI || '1'); s.onload = function () { ok(); }; s.onerror = function () { J3 = null; s.remove(); gagal(); }; document.head.appendChild(s); })); }
  function pindah2d(p) { if (!el || !PM || PM.mode !== 'skema3d') return; PM.mode = 'skema'; gambar(); CTX.roti((p || 'Gambar 3D belum bisa dimuat') + '. Dibuka Skema 2D.'); }
  function pasang3d() {
    var T = el && el.querySelector('[data-sk3]'), P = data('posisi:'); if (!T || !P) return;
    muat3d().then(function () { var t = el && el.querySelector('[data-sk3]'); if (t && data('posisi:')) window.WHL_SKEMA3D.pasang(t, data('posisi:'), data('rit:hari'), { gagal: pindah2d, onUnit: function (l) { DET = l; LOGN = 24; gambar(); atas(); butuh(); } }); }, function () { pindah2d(); });
  }
  function isiUlang() { var w = el && el.querySelector('[data-w="unit"],[data-w="rit"],[data-w="km"]'); if (!w) return; var j = w.getAttribute('data-w'); if (j === 'unit') w.innerHTML = daftarU(); else if (j === 'rit') { if (data('rit:' + PER)) w.innerHTML = isiRit(data('rit:' + PER)); } else if (data('km:' + KMP)) w.innerHTML = tabelKm(data('km:' + KMP)); }
  function atas() { var G = el && el.querySelector('.w3-gulir'); if (G) G.scrollTop = 0; }
  function mundur() { if (DET) { DET = ''; gambar(); atas(); return true; } if (TAB !== 'unit' && !(LGS && TAB === 'peta')) { TAB = 'unit'; CARI = ''; gambar(); atas(); butuh(); return true; } return false; }
  function klik(ev) {
    var s = ev.target.closest('[data-info]'); if (s && el.contains(s)) { var kt = el.querySelector('[data-w="skm"]'); if (kt) kt.textContent = s.getAttribute('data-info'); return; }
    var b = ev.target.closest('[data-g]'); if (!b || b.tagName === 'INPUT' || GESER) return; var g = b.getAttribute('data-g'), i = g.indexOf(':'), a = i < 0 ? g : g.slice(0, i), v = i < 0 ? '' : g.slice(i + 1); getar();
    if (a === 'kembali') { if (!mundur()) tutup(); return; }
    if (a === 'segar') { butuh(true); return; }
    if (a === 'web') { if (navigator.onLine) CTX.lengkap(URLW); else CTX.roti('Tidak ada internet.'); return; }
    if (a === 'zoom') { zum(+v); return; } if (a === 'pas') { PM.z = 0; lukis(); return; } if (a === 'sat') { PM.sat = !PM.sat; lukis(); return; }
    if (a === 'grup') { var P = data('posisi:'), n = v.split('|'), U = P.u.filter(function (u) { return n.indexOf(u.l) >= 0; }), W = el.querySelector('.gpaPeta'), z0 = PM.z; if (PM.z < 15) { pas(U.map(function (u) { return [u.la, u.lo]; }), W.clientWidth, W.clientHeight); PM.z = Math.min(16, Math.max(PM.z, z0 + 1)); lukis(); } else { CTX.roti(n.slice(0, 12).join(', ') + (n.length > 12 ? ' dan ' + (n.length - 12) + ' lagi' : '')); } return; }
    if (a === 'kgrup') { GPIL = GPIL === v ? '' : v; PIL = ''; lukis(); return; }
    if (a === 'kbesar') { var gk = KLP.filter(function (x) { return x.id === GPIL; })[0], Wk = el.querySelector('.gpaPeta'), zk = PM.z; if (!gk) return; pas(gk.u.map(function (u) { return [u.la, u.lo]; }), Wk.clientWidth, Wk.clientHeight); PM.z = Math.min(17, Math.max(PM.z, zk + 1)); GPIL = ''; lukis(); return; }
    if (a === 'titik') { GPIL = ''; PIL = PIL === v ? '' : v; var ut = PIL && data('posisi:').u.filter(function (x) { return x.l === PIL; })[0]; if (ut && ut.la) { PM.z = Math.max(PM.z, 13); PM.la = ut.la; PM.lo = ut.lo; } lukis(); return; }
    if (a === 'dash') { window.WHL_DASHAPP.buka(CTX); return; }
    if (a === 'pk') { if (!CTX.pk(DET)) CTX.roti('Menu Pos Kontrol tidak ada di akun ini.'); return; }
    if (a === 'dipeta') { var u = data('posisi:').u.filter(function (x) { return x.l === DET; })[0]; PM = { z: 14, la: u.la, lo: u.lo, sat: PM ? PM.sat : true, mode: 'peta' }; DET = ''; TAB = 'peta'; gambar(); atas(); return; }
    if (a === 'unit') { DET = v; LOGN = 24; }
    else if (a === 'tab') { TAB = v; CARI = ''; } else if (a === 'sar') SAR = SAR === v ? 'semua' : v; else if (a === 'pm') PM.mode = v; else if (a === 'per') { PER = v; RUTE = ''; RITN = 40; } else if (a === 'rs') { RSUB = v; RITN = 40; } else if (a === 'rute') RUTE = v; else if (a === 'km') KMP = v; else if (a === 'ritlagi') RITN += 80; else if (a === 'loglagi') LOGN += 48; else return;
    if (a === 'unit' || a === 'tab') { PIL = ''; el.classList.add('baru'); setTimeout(function () { if (el) el.classList.remove('baru'); }, 1100); }
    gambar(); if (a === 'unit' || a === 'tab') atas(); butuh(); if (a === 'tab' && v === 'peta') segarTitik();
  }
  function ketik(ev) { if (ev.target.getAttribute('data-g') !== 'cari') return; CARI = String(ev.target.value || ''); RITN = 40; isiUlang(); } /* nilai isian tidak diubah, huruf besar lewat CSS */
  function tutup() { if (!el) return; if (window.WHL_SKEMA3D) window.WHL_SKEMA3D.henti(); var d = el; el = null; aku++; JR = {}; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (tPoll) clearInterval(tPoll); tPoll = null; if (tTitik) clearInterval(tTitik); tTitik = null; segarTitik.j = 0; Object.keys(B).forEach(function (k) { B[k].jalan = false; }); try { document.dispatchEvent(new Event('whl-gps-tutup')); } catch (e) { /* */ } }
  function kembali() { if (!el) return false; if (window.WHL_SKEMA3D && window.WHL_SKEMA3D.mundur()) return true; if (!mundur()) tutup(); return true; }
  var LGS = false; /* gps-skema3d-1jan: dibuka dari kantor 3D, langsung Skema 3D; Back kembali ke Dashboard */
  function buka(ctx, url, langsung) {
    CTX = ctx || CTX; URLW = url || URLW; if (!boleh(sesi())) { if (CTX.lengkap) CTX.lengkap(URLW); else CTX.roti('Menu GPS belum dibuka.'); return; }
    if (el) tutup(); gaya(); aku++; TAB = 'unit'; DET = ''; SAR = 'semua'; CARI = ''; PER = 'hari'; RSUB = 'unit'; RUTE = ''; KMP = 'h7'; PM = null; LGS = langsung === 'skema3d'; if (LGS) { TAB = 'peta'; PM = { z: 0, sat: true, mode: 'skema3d' }; } ambilHp();
    el = document.createElement('div'); el.className = 'lapis ksnLapis gpa w3-layar'; document.body.appendChild(el); requestAnimationFrame(function () { if (el) el.classList.add('tampil'); });
    el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('pointerdown', turun); el.addEventListener('pointermove', gerak); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { el.addEventListener(n, naik); }); el.addEventListener('wheel', roda, { passive: false });
    PIL = ''; GPIL = ''; LTKK = ''; KLPK = ''; if (own()) { el.classList.add('baru'); setTimeout(function () { if (el) el.classList.remove('baru'); }, 1300); tTitik = setInterval(segarTitik, 20000); }
    gambar(); butuh(); tPoll = setInterval(function () { if (el && !document.hidden) butuh(false, true); }, POLL_MS);
  }
  window.addEventListener('resize', function () { if (el && !ketikan()) gambar(true); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && el) setTimeout(function () { if (el && !document.hidden) butuh(false, true); }, 1200); });
  window.WHL_GPSAPP = { boleh: boleh, cocok: cocok, buka: buka, kembali: kembali, lupakan: lupakan, siapkan: siapkan };
})();
