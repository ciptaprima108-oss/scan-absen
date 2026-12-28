/* WHL App — TIKET GANTI BAN MUDAH (tiket-ban-mudah-27des, Posko 27 Des 2026). Rancangan: Upgrade\tiket-ban-mudah-27des\RANCANGAN.md
 * Pengawas: tiket 1 layar (unit -> ketuk ban + alasan -> yang mengerjakan). Tidak mengisi nomor seri.
 * Tyreman: satu ban sampai selesai. Layar DILEPAS (foto + ketik nomor) -> layar DIPASANG (Baru / Lelesan, foto + ketik nomor) -> ban berikutnya -> ringkasan + tanda tangan.
 * Admin / pengawas: "Cek ban", foto berdampingan dengan catatan.
 * Nomor TIDAK PERNAH diisi otomatis (Pak Fanza: "nomor gabisa masuk sendiri ttp harus diketik"). Isian + foto disimpan di HP sampai terkirim (localStorage + IndexedDB).
 * Aktif hanya kalau server memberi D().gb.mudah (GantiBanMudah.gs). Tanpa itu form lama di poskontrol-ban.js yang dipakai.
 */
(function () {
  'use strict';
  var A = null, B = null, PJG = 'whlBanDraf:', HARI = 86400000, INP = {}, tSeri = null;
  function M() { return A.modal(); }
  function D() { return A.data() || {}; }
  function S() { return A.saya() || {}; }
  function e(s) { return A.esc(s); }
  function q(s) { var w = A.el(); return w ? w.querySelector('.pkaModal ' + s) : null; }
  function aktif() { return !!(A && D().gb && D().gb.mudah && !D().gb.mati); }
  function kunci(s) { return B.baku(s).replace(/^0+/, ''); }
  function sama(a, b) { var x = kunci(a); return !!x && x === kunci(b); }
  function kode(s) { return /^(LELESAN|BELUMPASTI)/i.test(String(s || '')); }
  function nomor(m) { var b = B.baku(m); return b.length >= 7 && (b.match(/\d/g) || []).length >= 6; }
  function P0() { var m = M() || {}; return B.pilihan() || m.P0 || {}; }
  function merkDaftar() { return (P0().merk || []).filter(function (x) { return !nomor(x); }); }
  function luar(t) { return /\bBengkel /i.test((t && t.mek) || ''); }

  /* ---------- simpanan di HP ---------- */
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (x) { return null; } }
  var DB = null;
  function db(lalu) {
    if (DB) { lalu(DB); return; }
    try { var r = indexedDB.open('whl-ban-draf', 1); r.onupgradeneeded = function () { r.result.createObjectStore('foto'); }; r.onsuccess = function () { DB = r.result; lalu(DB); }; r.onerror = function () { lalu(null); }; } catch (x) { lalu(null); }
  }
  function idb(cara, k, v, lalu) {
    db(function (d) { if (!d) { if (lalu) lalu(null); return; } try { var s = d.transaction('foto', cara === 'get' ? 'readonly' : 'readwrite').objectStore('foto'), r = cara === 'put' ? s.put(v, k) : s[cara](k); r.onsuccess = function () { if (lalu) lalu(r.result); }; r.onerror = function () { if (lalu) lalu(null); }; } catch (x) { if (lalu) lalu(null); } });
  }
  function kd(t) { return PJG + (S().nama || '') + '|' + t.ar + '|' + t.id; }
  function kf(t, p, sisi) { return kd(t) + '|' + p + '|' + sisi; }
  function simpan() {
    var m = M(); if (!m || m.kirimOk) return;
    if (m.jenis === 'gbmBuat') { ls(PJG + 'buat|' + (S().nama || ''), { w: Date.now(), lb: m.lb, pos: m.pos, belum: m.belum, jml: m.jml, alasan: m.alasan, lain: m.lain, lokasi: m.lokasi, lokKm: m.lokKm, driver: m.driver, cat: m.cat, peng: m.peng, bk: m.bk, bkTulis: m.bkTulis, cid: m.cid }); return; }
    if (m.jenis !== 'gbmSelesai' || !m.ch) return;
    var it = {}; m.urut.forEach(function (p) { var x = Object.assign({}, m.item[p]); ['fl', 'fb'].forEach(function (k) { x[k] = x[k] ? { st: x[k].st, url: x[k].url || '', kecil: x[k].kecil || '', buram: x[k].buram } : null; }); it[p] = x; });
    ls(kd(m.t), { w: Date.now(), lay: m.lay, i: m.i, urut: m.urut, item: it, km: m.km, ch: { ok: 1, lambung: m.ch.lambung, armada: m.ch.armada, slots: m.ch.slots }, P0: { merk: P0().merk, alasan: P0().alasan } });
  }
  function hapusDraf(t) { ls(kd(t), null); buangFoto(kd(t)); }
  function buangFoto(awal) { idb('getAllKeys', undefined, null, function (l) { (l || []).forEach(function (k) { if (String(k).indexOf(awal) === 0) idb('delete', k); }); }); }
  function bersihLama() { try { for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (k && k.indexOf(PJG) === 0) { var x = ls(k); if (!x || Date.now() - (x.w || 0) > 5 * HARI) { ls(k, null); buangFoto(k); } } } } catch (x2) { /* */ } }

  /* ---------- gaya ---------- */
  function gaya() {
    if (document.getElementById('gbmGaya')) return;
    var st = document.createElement('style'); st.id = 'gbmGaya';
    st.textContent = [
      '.gbmK{background:var(--panel);border-radius:18px;padding:14px;margin:0 0 12px;color:var(--teks)}',
      '.gbmJ{display:flex;align-items:center;gap:9px;font-size:16px;font-weight:800;margin:0 0 10px}.gbmJ i{font-style:normal;flex:none;width:26px;height:26px;border-radius:50%;background:#0f766e;color:#fff;font-size:14px;display:flex;align-items:center;justify-content:center}',
      '.gbmDi{font-size:13.5px;font-weight:700;color:var(--redup);margin:0 4px 10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.gbmDi u{display:block;height:6px;border-radius:4px;background:var(--garis);flex:1;min-width:16px;text-decoration:none}.gbmDi u.on{background:#0f766e}',
      '.gbmFt{display:flex;width:100%;min-height:150px;border:0;border-radius:16px;background:#28323e;color:#fff;font-size:16px;font-weight:700;align-items:center;justify-content:center;overflow:hidden;padding:0;position:relative}.gbmFt img{width:100%;max-height:230px;object-fit:contain;display:block;background:#10161d}.gbmFt span{position:absolute;left:8px;bottom:8px;background:rgba(0,0,0,.66);border-radius:9px;padding:4px 9px;font-size:12.5px}',
      '.gbmSr{width:100%;box-sizing:border-box;border:2px dashed #9aa7b4;border-radius:14px;background:var(--isian,var(--panel));color:var(--teks);min-height:60px;text-align:center;font:700 24px ui-monospace,Consolas,monospace;letter-spacing:1.5px;text-transform:uppercase}.gbmSr::placeholder{font:600 15px system-ui,sans-serif;letter-spacing:0;text-transform:none;color:#66727e}.gbmSr:focus{outline:0;border:2px solid #0f766e}',
      '.gbmNo{font:800 27px ui-monospace,Consolas,monospace;letter-spacing:1px;overflow-wrap:anywhere;margin:2px 0 6px}.gbmH{font-size:14px;line-height:1.45;font-weight:700;margin:8px 2px 0;color:var(--redup)}.gbmH.ok{color:var(--tHijau,#0f7a45)}.gbmH.er{color:var(--tMerah,#c62828)}',
      '.gbmW{background:#fff3d6;color:#4a3200;border-radius:14px;padding:12px;margin-top:10px;font-size:14.5px;line-height:1.45;font-weight:600}.gbmW button{display:block;width:100%;min-height:48px;border-radius:12px;border:1.5px solid #b7791f;background:#fff;color:#4a3200;font-size:15px;font-weight:800;margin-top:8px;font-family:inherit}.gbmW button.on{background:#b7791f;color:#fff}',
      '.gbmP{display:block;width:100%;min-height:54px;text-align:left;border:1.5px solid var(--garis);border-radius:14px;background:var(--panel);color:var(--teks);font-size:15px;font-weight:800;padding:9px 13px;font-family:inherit}.gbmP small{display:block;font-size:13px;font-weight:600;color:var(--redup)}.gbmP.on{border-color:#0f766e;background:#e0f2f0;color:#0b4f4a}.gbmP.on small{color:#0b4f4a}',
      '.gbmJn{display:grid;grid-template-columns:1fr 1fr;gap:10px}.gbmJn button{min-height:66px;border-radius:16px;border:2px solid var(--garis);background:var(--panel);color:var(--teks);font-size:18px;font-weight:900;font-family:inherit}.gbmJn button.on{border-color:#0f766e;background:#e0f2f0;color:#0b4f4a}',
      '.gbmL{display:flex;flex-wrap:wrap;gap:2px 16px;margin:0 4px 12px}.gbmL button,.gbmT{border:0;background:none;color:#0f766e;font-size:14px;font-weight:700;text-decoration:underline;text-underline-offset:3px;min-height:44px;padding:4px 0;font-family:inherit;text-align:left}',
      '.gbmC{display:flex;flex-wrap:wrap;gap:8px}.gbmC button{border:1.5px solid var(--garis);background:var(--panel);color:var(--teks);border-radius:99px;min-height:44px;padding:8px 15px;font-size:14.5px;font-weight:700;font-family:inherit}.gbmC button.on{border-color:#0f766e;background:#0f766e;color:#fff}',
      '.gbmPt{display:grid;gap:8px}.gbmPt div{display:grid;grid-template-columns:1fr 1fr;gap:8px}.gbmPt div.e{grid-template-columns:repeat(4,minmax(0,1fr))}.gbmPt div.s{grid-template-columns:1fr}.gbmPt em{font-style:normal;font-size:12.5px;font-weight:700;color:var(--redup);grid-column:1/-1;margin-bottom:-3px}',
      '.gbmPt button{min-height:52px;border-radius:12px;border:1.5px solid var(--garis);background:var(--panel);color:var(--teks);font-size:13.5px;font-weight:700;line-height:1.2;padding:4px;font-family:inherit}.gbmPt button small{display:block;font-size:11.5px;color:#c62828;font-weight:800}.gbmPt button.on{background:#d9480f;border-color:#d9480f;color:#fff}.gbmPt button.on small{color:#fff}.gbmPt button small.gbmSs,.gbmPt button small.gbmKs{color:var(--redup);font-size:12.5px;font-weight:600;margin-top:2px;overflow-wrap:anywhere}.gbmPt button small.gbmKs{color:var(--teks);font-weight:700}.gbmPt button.on small.gbmSs,.gbmPt button.on small.gbmKs{color:#fff}@media(max-width:620px){.pkaLapis .gbmPt div.e{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '.gbmA{background:var(--panel2);border:0;border-radius:14px;width:100%;text-align:left;padding:11px 13px;font-size:14.5px;line-height:1.45;color:var(--teks);font-family:inherit}.gbmA b{font-weight:800}.gbmA u{color:#0f766e;font-weight:700}',
      '.gbmR{display:block;width:100%;text-align:left;border:1.5px solid var(--garis);border-radius:14px;background:var(--panel);color:var(--teks);padding:11px 13px;margin-top:9px;font-family:inherit;font-size:14.5px;line-height:1.55}.gbmR b{display:block;font-size:15.5px}.gbmR code{font:700 15.5px ui-monospace,Consolas,monospace}.gbmR i{font-style:normal;color:#8a5200;font-weight:800}',
      '.gbmS{display:grid;grid-template-columns:118px minmax(0,1fr);gap:12px;margin-top:10px;padding-top:12px;border-top:1px solid var(--garis)}.gbmS a{display:flex;height:118px;border-radius:12px;overflow:hidden;background:#28323e;color:#fff;font-size:12.5px;font-weight:700;align-items:center;justify-content:center;text-align:center;text-decoration:none}.gbmS a img{width:100%;height:100%;object-fit:cover}.gbmS code{display:block;font:800 17px ui-monospace,Consolas,monospace;margin:2px 0;word-break:break-all}.gbmS small{font-size:13px;color:var(--redup);font-weight:600;line-height:1.4;display:block}.gbmS .gbmSr{font-size:17px;min-height:48px;margin-top:6px}.gbmS .bt{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.gbmS .bt button{flex:1;min-height:46px;border-radius:12px;border:1.5px solid #0f766e;background:var(--panel);color:#0f766e;font-size:14.5px;font-weight:800;font-family:inherit;padding:4px 10px}.gbmS .bt button.u{background:#0f766e;color:#fff}',
      '.gbmTT{border:2px dashed #9aa7b4;border-radius:14px;background:#fff;position:relative;margin-top:6px}.gbmTT canvas{display:block;width:100%;height:120px;touch-action:none;border-radius:12px}.gbmTT .hp{position:absolute;top:6px;right:6px;border:0;background:#e6ebf0;color:#334155;border-radius:10px;font-size:13px;font-weight:800;padding:8px 14px;min-height:44px}.gbmTT .ph{position:absolute;left:12px;bottom:9px;font-size:13px;color:#66727e;pointer-events:none}',
      '.gbmBt{background:#0f766e!important}.pkaPita.gbmCk{display:flex;width:100%;justify-content:space-between;align-items:center;text-align:left;font-weight:800;font-size:14px;color:var(--teks);min-height:48px}.gbmCk b{background:#0f766e;color:#fff;border-radius:99px;padding:3px 11px}',
      '.gbmW button,.gbmJn button,.gbmPt button,.gbmC button,.gbmS .bt button{text-align:center}.gbmPt button{padding:4px}.gbmAw{color:#8a5200!important;font-weight:800}[data-tema="gelap"] .gbmAw,[data-tema="gelap"] .gbmR i{color:#ffc56b!important}[data-tema="gelap"] .gbmP.on small{color:#d5f5f1}[data-tema="gelap"] .gbmS .bt button:not(.u){color:#5fd0c4;border-color:#5fd0c4}[data-tema="gelap"] .gbmPt button:not(.on) small{color:#ff9b91}',
      '[data-tema="gelap"] .gbmP.on,[data-tema="gelap"] .gbmJn button.on,.gelap .gbmP.on{background:#123f3b;color:#d5f5f1}[data-tema="gelap"] .gbmL button,[data-tema="gelap"] .gbmT,[data-tema="gelap"] .gbmA u{color:#5fd0c4}'
    ].join('').replace(/(^|[},]|"\] |gelap )\.gbm/g, '$1.pkaLapis .gbm'); /* menang dari .w3-layar button */
    document.head.appendChild(st);
  }
  function kot(isi, x) { return '<section class="w3-kotak gbmK"' + (x || '') + '>' + isi + '</section>'; }
  function kep(judul, kecil) { return '<h3>' + e(judul) + (A.w3 && A.w3() ? '' : '<button type="button" class="tutupX" data-p="tutupModal" aria-label="Kembali">✕</button>') + '</h3>' + (A.w3 && A.w3() ? A.kepala3({ kecil: kecil }) : '<div class="sb">' + e(kecil) + '</div>'); }
  function no(n, t) { return '<div class="gbmJ"><i>' + n + '</i>' + e(t) + '</div>'; }
  function gambar(atas) { A.gambarModal(); var w = A.el() && A.el().querySelector('.pkaModal'); if (w) { sesudah(w); if (atas) { var g = w.querySelector('.w3-gulir') || w.querySelector('.kt'); if (g) g.scrollTop = 0; } } }
  function panjang(p) { return String(p).replace(/^(\S+)( \d)?(.*)$/, function (a, x, y, z) { return x + (y || '') + z.toLowerCase(); }); }

  /* ---------- peta posisi ban ---------- */
  function kmT(s) { return s && s.ada && !s.serap ? Math.round(s.km || 0).toLocaleString('id-ID') + ' km' : ''; }
  function seriT(s) { return !s || !s.ada ? 'belum ada data' : /^LELESAN/i.test(s.seri) ? 'lelesan, nomor belum dicatat' : /^BELUMPASTI/i.test(s.seri) ? 'nomor belum pasti' : String(s.seri || 'nomor kosong'); }
  /* ban-cari-seri-28des: tiap posisi menulis seri + KM ban yang terpasang */
  function peta(ch, pilih, aksi) {
    var tr = ch && ch.armada === 'TRONTON', sl = {}; ((ch && ch.slots) || []).forEach(function (s) { sl[s.posisi] = s; });
    var b = function (p, l) { var s = sl[p] || {}, w = s.ada && /WAJIB/.test(s.status); return '<button type="button" data-p="' + aksi + ':' + e(p) + '" class="' + (pilih.indexOf(p) >= 0 ? 'on' : '') + '" aria-pressed="' + (pilih.indexOf(p) >= 0) + '">' + l + (ch && ch.slots ? '<small class="gbmSs">' + e(seriT(s)) + '</small>' + (kmT(s) ? '<small class="gbmKs">' + kmT(s) + '</small>' : '') : '') + (w ? '<small>wajib ganti</small>' : '') + '</button>'; };
    var h = '<div class="gbmPt"><div>' + b('Depan Kiri', 'Depan kiri') + b('Depan Kanan', 'Depan kanan') + '</div>';
    if (!tr) h += '<div>' + b('Trintin Kiri', 'Trintin kiri') + b('Trintin Kanan', 'Trintin kanan') + '</div>';
    [1, 2].forEach(function (n) { var x = 'Belakang ' + n + ' '; h += '<div class="e"><em>Belakang ' + n + '</em>' + b(x + 'Kiri Luar', 'Kiri luar') + b(x + 'Kiri Dalam', 'Kiri dalam') + b(x + 'Kanan Dalam', 'Kanan dalam') + b(x + 'Kanan Luar', 'Kanan luar') + '</div>'; });
    return h + '<div class="s">' + b('Ban Serap', 'Ban serap') + '</div></div>';
  }

  /* ================= PENGAWAS: buat tiket ================= */
  var AL = [['Pecah', 'Pecah / Sobek'], ['Aus', 'Aus / KM habis']];
  function alasanLain() { return (P0().alasan || []).filter(function (a) { return a !== AL[0][1] && a !== AL[1][1]; }); }
  function chipAlasan(kini, lain, aksi) {
    var diLain = kini && kini !== AL[0][1] && kini !== AL[1][1];
    return '<div class="gbmC">' + AL.map(function (a) { return '<button type="button" data-p="' + aksi + ':' + e(a[1]) + '" class="' + (kini === a[1] ? 'on' : '') + '">' + a[0] + '</button>'; }).join('') + '<button type="button" data-p="' + aksi + ':__lain" class="' + (diLain || lain ? 'on' : '') + '">Lainnya</button></div>'
      + (diLain || lain ? '<div class="gbmC" style="margin-top:8px">' + alasanLain().map(function (a) { return '<button type="button" data-p="' + aksi + ':' + e(a) + '" class="' + (kini === a ? 'on' : '') + '">' + (a === 'Lainnya' ? 'Alasan lain' : e(a)) + '</button>'; }).join('') + '</div>' : '');
  }
  function drvUnit(lb) { var n = parseInt((String(lb).match(/\d+/) || [''])[0], 10), l = (P0().driver || []).filter(function (x) { return parseInt((String(x.k).match(/\d+/) || [''])[0], 10) === n; }); return l.length ? l[0].n : ''; }
  function bukaBuat() {
    var d = ls(PJG + 'buat|' + (S().nama || '')); if (d && Date.now() - d.w > HARI / 2) d = null;
    A.bukaModal('gbmBuat', null, Object.assign({ lb: '', ch: null, pos: [], belum: false, jml: 1, alasan: '', lain: 0, lokasi: 'POOL', lokKm: '', driver: '', cat: '', peng: [], cid: 'gb-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) }, d || {}, { dipulih: !!(d && d.lb) }));
    var m = M(); if (m.peng.indexOf('__luar') >= 0) A.muatBengkel();
    B.muatPilihan(function () { if (M() === m) { gambar(); if (m.lb) muatBan(m); } });
  }
  function muatBan(m) { var lb = m.lb; B.muatChassis(lb, function (ch) { if (M() !== m || m.lb !== lb) return; m.ch = ch; gambarBuat(); }); }
  function gambarBuat() { bacaBuat(); gambar(); }
  function bacaBuat() { var m = M(); if (!m || m.jenis !== 'gbmBuat') return; [['gbmLokKm', 'lokKm'], ['gbmDrv', 'driver'], ['gbmCat', 'cat'], ['gbmJml', 'jml']].forEach(function (x) { var i = q('#' + x[0]); if (i) m[x[1]] = i.value; }); simpan(); }
  function htmlBuat() {
    var m = M(), h = kep('Tiket ganti ban', 'Pos Kontrol');
    if (!B.pilihan()) return h + '<div class="pkaKosong"><span class="putar"></span> Memuat daftar unit…</div><div class="pkaMsg"></div>';
    var P = B.pilihan();
    if (m.dipulih) h += '<div class="gbmDi">Isian tadi dilanjutkan. <button type="button" class="gbmT" data-p="gbmBuatUlang">Kosongkan</button></div>';
    h += kot(no(1, 'Unit') + '<select class="pkaIn" id="gbmUnit" aria-label="Unit"><option value="">Pilih unit</option>' + ['TRINTIN', 'TRONTON'].map(function (ar) { return '<optgroup label="' + ar + '">' + (P.unit[ar] || []).map(function (u) { return '<option' + (m.lb === u ? ' selected' : '') + '>' + e(u) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select>');
    if (!m.lb) return h + '<button type="button" class="pkaTombol gbmBt" data-p="gbmBuatYa">Buat tiket</button><div class="pkaMsg"></div>';
    h += kot(no(2, m.belum ? 'Berapa ban' : 'Ketuk ban yang diganti')
      + (m.belum ? '<input class="pkaIn" id="gbmJml" inputmode="numeric" aria-label="Jumlah ban" value="' + e(m.jml || 1) + '">' : !m.ch ? '<div class="gbmH"><span class="putar"></span> Membaca data ban ' + e(m.lb) + '…</div>' + peta({ armada: P.unit.TRONTON.indexOf(m.lb) >= 0 ? 'TRONTON' : '' }, m.pos, 'gbmPos') : peta(m.ch.ok ? m.ch : { armada: P.unit.TRONTON.indexOf(m.lb) >= 0 ? 'TRONTON' : '' }, m.pos, 'gbmPos'))
      + '<button type="button" class="gbmT" data-p="gbmBelum">' + (m.belum ? 'Pilih posisinya sekarang' : 'Posisi belum pasti, tyreman yang tentukan') + '</button>'
      + '<div style="font-size:14px;font-weight:700;margin:6px 0 8px">Alasan</div>' + chipAlasan(m.alasan, m.lain, 'gbmAl'));
    var ber = m.peng.indexOf('__luar') >= 0;
    h += kot(no(3, 'Yang mengerjakan') + B.chipsOrang(m.peng) + '<button type="button" class="gbmT" data-p="gbOrang:__luar">' + (ber ? 'Batal, bukan bengkel luar' : 'Dikerjakan bengkel luar') + '</button><div id="pkaBkW">' + A.htmlBengkel() + '</div>');
    var sto = m.lokasi === 'STORING', buka = m.ubah || !m.driver;
    h += kot(!buka ? '<button type="button" class="gbmA" data-p="gbmUbah">Terisi sendiri: driver <b>' + e(m.driver) + '</b>, lokasi <b>' + (sto ? 'storing ' + e(m.lokKm || '(isi lokasinya)') : 'di pool') + '</b>' + (m.cat ? ', catatan: ' + e(m.cat) : '') + '. <u>Ketuk kalau mau diganti</u></button>'
      : '<div style="font-size:14px;font-weight:700;margin-bottom:6px">Driver</div><select class="pkaIn" id="gbmDrv" aria-label="Driver">' + B.opsiDriver(m) + '</select>'
        + '<div style="font-size:14px;font-weight:700;margin:12px 0 6px">Lokasi</div><div class="gbmC"><button type="button" data-p="gbmLok:POOL" class="' + (sto ? '' : 'on') + '">Di pool</button><button type="button" data-p="gbmLok:STORING" class="' + (sto ? 'on' : '') + '">Storing</button></div>'
        + (sto ? '<input class="pkaIn" id="gbmLokKm" style="margin-top:8px" aria-label="Lokasi storing" placeholder="Lokasinya, misal Servo KM 64" value="' + e(m.lokKm) + '">' : '')
        + '<div style="font-size:14px;font-weight:700;margin:12px 0 6px">Catatan (boleh kosong)</div><input class="pkaIn" id="gbmCat" aria-label="Catatan" value="' + e(m.cat) + '">');
    var n = m.belum ? parseInt(m.jml, 10) || 0 : m.pos.length;
    return h + '<button type="button" class="pkaTombol gbmBt" data-p="gbmBuatYa">Buat tiket' + (n ? ' · ' + n + ' ban' : '') + '</button><div class="pkaMsg"></div>';
  }
  function kirimBuat() {
    var m = M(); bacaBuat();
    var luarnya = m.peng.length && !A.namaTerpilih();
    var salah = !m.lb ? 'Pilih unit dulu.' : !m.belum && !m.pos.length ? 'Ketuk ban yang diganti.' : m.belum && !(parseInt(m.jml, 10) > 0) ? 'Isi jumlah bannya.' : !m.alasan ? 'Pilih alasannya.' : !m.peng.length ? 'Ketuk nama yang mengerjakan.' : luarnya ? 'Isi nama bengkel luarnya.' : !m.driver ? 'Pilih drivernya.' : m.lokasi === 'STORING' && m.lokKm.trim().length < 3 ? 'Isi lokasi storingnya, misal Servo KM 64.' : '';
    if (salah) { if (/driver|lokasi/.test(salah) && !m.ubah) { m.ubah = 1; gambar(); } A.msg(salah, 'err'); return; }
    B.kirim('gbBuat', { lambung: m.lb, posisi: m.belum ? [] : m.pos.slice(), belumPasti: !!m.belum, jumlah: m.jml, alasan: m.alasan, lokasi: m.lokasi, lokasiKm: m.lokasi === 'STORING' ? m.lokKm : '', driver: m.driver, pengerja: A.namaTerpilih().split(', '), catatan: m.cat, cid: m.cid }, 90000, function (h) {
      m.kirimOk = 1; ls(PJG + 'buat|' + (S().nama || ''), null); B.lupaBan(m.lb);
      A.roti(h.pesan); A.tutupModal(); A.setTab(h.tunjuk ? 'dikerjakan' : 'menunggu'); A.muat(true);
    });
  }

  /* ================= PENGAWAS: tunjuk / ubah posisi ================= */
  function bukaTunjuk(t) {
    A.bukaModal('gbmTunjuk', t, { peng: [], ch: null, rpos: ((t.gb || {}).posPanjang || []).slice(), peta: t.g !== 'menunggu', sentuh: false }); var m = M();
    B.muatPilihan(function () { if (M() === m) gambar(); }); B.muatChassis(t.lb, function (ch) { if (M() === m) { m.ch = ch; gambar(); } });
  }
  function htmlTunjuk(t) {
    var m = M(), tj = t.g === 'menunggu', h = kep(tj ? 'Yang mengerjakan' : 'Ubah posisi ban', t.lb + ' · ' + ((t.gb || {}).n || 1) + ' ban');
    if (!B.pilihan()) return h + '<div class="pkaKosong"><span class="putar"></span> Memuat…</div><div class="pkaMsg"></div>';
    if (tj) h += kot(B.chipsOrang(m.peng) + '<button type="button" class="gbmT" data-p="gbOrang:__luar">Dikerjakan bengkel luar</button><div id="pkaBkW">' + A.htmlBengkel() + '</div>');
    if (m.peta) h += kot('<div class="gbmJ">Ketuk ban yang diganti</div>' + peta(m.ch && m.ch.ok ? m.ch : { armada: t.ar }, m.rpos, 'gbmRpos'));
    else if (D().urutPetugas) h += '<div class="gbmL"><button type="button" data-p="gbmPetaBuka">Ban: ' + e(((t.gb || {}).pos || []).join(', ') || 'posisi belum pasti') + '. Ubah posisi</button></div>';
    return h + '<button type="button" class="pkaTombol gbmBt" data-p="gbmTunjukYa">' + (tj ? 'Tunjuk' : 'Simpan posisi') + '</button><div class="pkaMsg"></div>';
  }
  function kirimTunjuk() {
    var m = M(), t = m.t, tj = t.g === 'menunggu', pos = m.sentuh ? { posisi: m.rpos.map(function (p) { return { posisi: p }; }) } : {};
    if (tj && !m.peng.length) { A.msg('Ketuk nama yang mengerjakan.', 'err'); return; }
    if (tj && !A.namaTerpilih()) { A.msg('Isi nama bengkel luarnya.', 'err'); return; }
    if (!tj && !m.rpos.length) { A.msg('Ketuk minimal 1 ban.', 'err'); return; }
    B.kirim(!tj ? 'pkjBanRencana' : m.sentuh ? 'pkjBanTunjuk' : 'gbTunjuk', Object.assign({ armada: t.ar, id: t.id }, tj ? { pengerja: A.namaTerpilih().split(', ') } : { posisi: m.rpos.map(function (p) { return { posisi: p }; }) }, pos), 60000, function (h) { A.roti(h.pesan || 'Tersimpan.'); A.tutupModal(); if (tj) A.setTab('dikerjakan'); A.muat(true); });
  }

  /* ================= TYREMAN: satu ban sampai selesai ================= */
  function slot(p) { return (((M().ch || {}).slots) || []).filter(function (s) { return s.posisi === p; })[0] || {}; }
  function data(p) { var s = slot(p); return s.ada && !kode(s.seri) ? B.baku(s.seri) : ''; }
  function itemBaru(p) { return { p: p, aksi: 'GANTI', tukar: '', sl: '', cl: '', lst: '', beda: '', al: (M().t.gb || {}).alasan || '', fl: null, sb: '', bst: '', fb: null, jenis: '', merk: '', merkLain: '', cb: null, pindah: '', ok: 0 }; }
  function bukaSelesai(t) {
    bersihLama(); siapInput();
    A.bukaModal('gbmSelesai', t, { ch: null, urut: [], item: {}, i: 0, lay: 'lepas', km: '' });
    var m = M(), d = ls(kd(t)), pos = (t.gb || {}).posPanjang || [];
    if (d && d.ch && d.item) {
      Object.assign(m, { ch: d.ch, urut: d.urut, item: d.item, i: d.i || 0, lay: d.lay || 'lepas', km: d.km || '', P0: d.P0, dipulih: d.urut.some(function (p) { var x = d.item[p]; return x && (x.sl || x.sb || x.fl || x.fb || x.lst || x.ok); }) });
      pos.forEach(function (p) { if (m.urut.indexOf(p) < 0 && !m.urut.some(function (z) { return m.item[z].tukar === p; }) && !m.urut.some(function (z) { return m.item[z].tangan; })) { m.urut.push(p); m.item[p] = itemBaru(p); if (m.lay === 'ringkas') { m.lay = 'lepas'; m.i = m.urut.length - 1; } } });
      m.urut.forEach(function (p) { [['fl', 'LAMA'], ['fb', 'BARU']].forEach(function (k) { var x = m.item[p][k[0]]; if (!x) return; idb('get', kf(t, p, k[1]), null, function (g) { if (M() !== m || m.item[p][k[0]] !== x) return; if (g) x.data = g; else if (!x.url) { m.item[p][k[0]] = null; m.item[p].ok = 0; } if (g && !x.url) unggah(p, k[1], x); gambarFoto(p, k[1]); }); }); });
      B.muatPilihan(function () { /* daftar merk terbaru */ }); gambar(true); return;
    }
    gambar(); muatSelesai(m);
  }
  function muatSelesai(m) {
    var t = m.t; m.gagal = '';
    B.muatPilihan(function () { B.muatChassis(t.lb, function (ch) {
      if (M() !== m) return;
      if (!ch.ok) { m.gagal = ch.pesan || 'Data ban belum termuat.'; gambar(); return; }
      m.ch = ch; ((t.gb || {}).posPanjang || []).forEach(function (p) { m.urut.push(p); m.item[p] = itemBaru(p); });
      if (!m.urut.length) m.lay = 'posisi'; simpan(); gambar(true);
    }); });
  }
  function fotoKotak(p, sisi, label) {
    var x = M().item[p][sisi === 'LAMA' ? 'fl' : 'fb'], src = x && (x.data || x.kecil);
    return '<div id="gbmF' + sisi + '"><div class="gbmJ">' + label + '</div><button type="button" class="gbmFt" data-p="gbmFoto:' + sisi + '" aria-label="' + label + '">' + (src ? '<img alt="" src="' + src + '"><span>' + (x.st === 'ok' ? 'Tersimpan ✓ · ketuk untuk ulang' : x.st === 'gagal' ? 'Belum terkirim, dicoba lagi nanti' : 'Mengirim…') + '</span>' : 'Ketuk untuk foto') + '</button>'
      + (x && x.pesan ? '<div class="gbmH er">' + e(x.pesan) + '</div>' : '') + (x && x.buram ? '<div class="gbmH">Foto agak buram. Kalau nomornya tidak kelihatan, ketuk fotonya untuk ulang.</div>' : '') + '<button type="button" class="gbmT" data-p="gbmGaleri:' + sisi + '">Ambil dari galeri</button></div>';
  }
  function gambarFoto(p, sisi) { var m = M(); if (!m || m.jenis !== 'gbmSelesai' || m.urut[m.i] !== p) return; var w = q('#gbmF' + sisi); if (w) w.outerHTML = fotoKotak(p, sisi, 'Foto no serinya'); }
  function hintLama() {
    var m = M(), it = m.item[m.urut[m.i]], b = B.baku(it.sl), d = data(it.p), f = B.cekSeri(it.sl);
    if (!b) return '<div class="gbmH">Lihat bannya, ketik yang tertulis di ban.</div>';
    if (d && sama(b, d)) return '<div class="gbmH ok">✓ Ternyata sama dengan data</div>';
    if (!f.ok) return '<div class="gbmH' + (m.cek ? ' er' : '') + '">' + e(f.pesan) + '</div>';
    var aw = f.awas ? '<div class="gbmH">' + e(f.awas) + '</div>' : '';
    if (!d) return aw + '<div class="gbmH ok">✓ Dicatat. Data ' + e(m.t.lb) + ' belum punya nomor ban posisi ini.</div>';
    return aw + '<div class="gbmH ok">✓ Dicatat beda dengan data, admin akan mengecek</div>';
  }
  /* ban-lama-sama-beda-28des: seri ban yang mau dilepas DITAMPILKAN, tyreman tinggal menjawab Sama / Beda. Kotak ketik hanya kalau Beda atau datanya belum ada. */
  function setelCl(it, d) { if (!d || it.lst) return; if (!it.cl && B.baku(it.sl)) it.cl = sama(it.sl, d) ? 'sama' : 'beda'; if (it.cl === 'sama') it.sl = d; it.beda = it.cl === 'beda' && B.baku(it.sl) && !sama(it.sl, d) ? 'fisik' : ''; }
  function kotakLama(it, p) {
    var d = data(p), s = slot(p), km = kmT(s) ? '<div class="gbmH" style="margin-top:0">Sudah jalan <b>' + kmT(s) + '</b></div>' : '', on = function (v) { return !it.lst && it.cl === v; };
    setelCl(it, d);
    var ketik = function (jd) { return '<div class="gbmJ"' + (d ? ' style="margin-top:14px"' : '') + '>' + jd + '</div><input class="gbmSr" id="gbmSeri" aria-label="Nomor seri ban yang dilepas" value="' + e(it.sl) + '" placeholder="ketik di sini" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done"><div id="gbmHint">' + hintLama() + '</div>'; };
    if (!d) return kot((s.ada ? '<div class="gbmH" style="margin-top:0">No seri ban ini belum ada di data.</div>' : '<div class="gbmH" style="margin-top:0">Posisi ini belum ada di data.</div>') + km + (it.lst === 'susah' ? '' : ketik('Ketik nomor yang di ban').replace('class="gbmJ"', 'class="gbmJ" style="margin-top:12px"')));
    return kot('<div class="gbmJ" style="margin-bottom:4px">No seri ban yang dilepas</div><div class="gbmNo">' + e(d) + '</div>' + km + '<div class="gbmJ" style="margin:14px 0 10px">Sama dengan yang di ban?</div><div class="gbmJn"><button type="button" data-p="gbmCl:sama" class="' + (on('sama') ? 'on' : '') + '" aria-pressed="' + on('sama') + '">Sama</button><button type="button" data-p="gbmCl:beda" class="' + (on('beda') ? 'on' : '') + '" aria-pressed="' + on('beda') + '">Beda</button></div>' + (on('beda') ? ketik('Ketik nomor yang di ban') : ''));
  }
  function hintBaru() {
    var m = M(), it = m.item[m.urut[m.i]], b = B.baku(it.sb), f = B.cekSeri(it.sb), c = it.cb;
    if (!b) return '<div class="gbmH">Lihat bannya, ketik yang tertulis di ban.</div>';
    if (!f.ok) return '<div class="gbmH' + (m.cek ? ' er' : '') + '">' + e(f.pesan) + '</div>';
    var aw = f.awas ? '<div class="gbmH">' + e(f.awas) + '</div>' : '', k = kembar(it);
    if (k) return '<div class="gbmH er">' + e(k) + '</div>';
    if (!c || !sama(c.seri, b)) return aw + '<div class="gbmH">Mengecek nomor…</div>';
    if (c.galat) return aw + '<div class="gbmH">Belum bisa dicek karena sinyal. Dicek lagi waktu disimpan.</div>';
    if (c.di) return aw + '<div class="gbmW" role="alert">Nomor ini masih tercatat terpasang di <b>' + e(c.di) + '</b>.<button type="button" data-p="gbmPindah:ya" class="' + (it.pindah ? 'on' : '') + '">Ya, ban itu dipindah ke sini</button><button type="button" data-p="gbmPindah:ketik">Saya salah ketik</button></div>';
    return aw + '<div class="gbmH ok">✓ Belum terpasang di unit lain</div>';
  }
  function kembar(it) {
    var m = M(), b = it.sb; if (!B.baku(b)) return '';
    if (it.sl && sama(b, it.sl)) return 'Nomornya sama dengan ban yang dilepas.';
    var x = m.urut.filter(function (p) { return p !== it.p && m.item[p].aksi === 'GANTI' && sama(m.item[p].sb, b); })[0]; return x ? 'Nomor ini sudah dipakai di ' + panjang(x) + '.' : '';
  }
  function isiHint() { var w = q('#gbmHint'), m = M(); if (w) w.innerHTML = m.lay === 'pasang' ? hintBaru() : hintLama(); }
  function cekServer() {
    var m = M(), it = m.item[m.urut[m.i]], f = B.cekSeri(it.sb); clearTimeout(tSeri); if (!f.ok || (it.cb && it.cb.seri === f.seri && !it.cb.galat)) return;
    tSeri = setTimeout(function () { A.panggil('gbCekSeri', { seri: f.seri, lambung: m.t.lb, posisi: it.p }, 30000).then(function (h) { terima(h && h.ok ? { seri: f.seri, di: h.dipakai || '' } : { seri: f.seri, galat: 1 }); }, function () { terima({ seri: f.seri, galat: 1 }); }); }, 500);
    function terima(c) { if (B.baku(it.sb) !== f.seri) return; it.cb = c; if (M() === m) { simpan(); if (m.lay === 'pasang' && m.urut[m.i] === it.p) isiHint(); } }
  }
  function langkah() { var m = M(), n = m.urut.length, u = ''; for (var i = 0; i < n; i++) u += '<u class="' + (m.item[m.urut[i]].ok || i < m.i ? 'on' : '') + '"></u>'; return '<div class="gbmDi">Ban ' + (m.i + 1) + ' dari ' + n + u + '</div>'; }
  function htmlSelesai(t) {
    var m = M();
    if (!m.ch) return kep('Ganti ban', t.lb) + (m.gagal ? '<div class="pkaPita mrh">' + e(m.gagal) + '</div><button type="button" class="pkaTombol gbmBt" data-p="gbmUlang">Coba lagi</button>' : '<div class="pkaKosong"><span class="putar"></span> Membaca data ban…</div>') + '<div class="pkaMsg"></div>';
    if (m.lay === 'posisi') return kep('Ban mana yang diganti', t.lb) + kot('<div class="gbmJ">Ketuk ban yang diganti</div>' + peta(m.ch, m.urut, 'gbmPosS')) + '<button type="button" class="pkaTombol gbmBt" data-p="gbmLanjut">Lanjut' + (m.urut.length ? ' · ' + m.urut.length + ' ban' : '') + '</button><div class="pkaMsg"></div>';
    if (m.lay === 'ringkas') return htmlRingkas(t);
    var p = m.urut[m.i], it = m.item[p], kecil = t.lb + ' · ' + panjang(p), h = '', pul = m.dipulih ? '<div class="gbmDi">Isian tadi dilanjutkan. <button type="button" class="gbmT" data-p="gbmBuang">Mulai dari awal</button></div>' : '';
    if (m.lay === 'lepas') {
      h = kep('Ban yang dilepas', kecil) + pul + langkah();
      if (it.aksi === 'TUKAR') {
        h += kot('<div class="gbmJ">Ditukar dengan ban posisi mana?</div><select class="pkaIn" id="gbmTukar" aria-label="Tukar dengan"><option value="">Pilih posisi</option>' + m.ch.slots.filter(function (s) { return s.ada && s.posisi !== p; }).map(function (s) { return '<option value="' + e(s.posisi) + '"' + (it.tukar === s.posisi ? ' selected' : '') + '>' + e(panjang(s.posisi)) + '</option>'; }).join('') + '</select><div class="gbmH">Dua ban ini bertukar tempat. Tidak ada ban baru.</div>') + '<div class="gbmL"><button type="button" data-p="gbmAksi:GANTI">Batal tukar, bannya diganti</button></div>';
      } else if (it.lst === 'kosong') h += kot('<button type="button" class="gbmP on" data-p="gbmLst:kosong">Tidak ada ban terpasang di posisi ini<small>Ketuk lagi kalau ternyata ada</small></button>');
      else {
        h += kotakLama(it, p) + kot(fotoKotak(p, 'LAMA', 'Foto no serinya'));
        h += kot('<button type="button" class="gbmP' + (it.lst === 'susah' ? ' on' : '') + '" data-p="gbmLst:susah" aria-pressed="' + (it.lst === 'susah') + '">Nomor susah dibaca<small>' + (it.lst === 'susah' ? 'Cukup foto. Ketuk lagi kalau ternyata terbaca' : 'cukup foto, admin yang isi') + '</small></button>');
      }
      if (it.aksi !== 'TUKAR') h += kot('<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:14.5px"><span>Alasan: <b>' + e(it.al || 'belum dipilih') + '</b></span><button type="button" class="gbmT" data-p="gbmAlBuka">Ganti</button></div>' + (it.alBuka || !it.al ? '<div style="margin-top:8px">' + chipAlasan(it.al, it.alLain, 'gbmAlS') + '</div>' : ''));
      h += '<div class="gbmL">' + (it.aksi === 'TUKAR' || it.lst === 'kosong' ? '' : '<button type="button" data-p="gbmLst:kosong">Tidak ada ban terpasang</button>') + (it.aksi === 'TUKAR' ? '' : '<button type="button" data-p="gbmAksi:TUKAR">Tukar posisi saja</button>') + '<button type="button" data-p="gbmPosBuka">Posisi ban salah</button></div>';
      return h + '<button type="button" class="pkaTombol gbmBt" data-p="gbmLanjut">Lanjut</button><div class="pkaMsg"></div>';
    }
    h = kep('Ban yang dipasang', kecil) + pul + langkah();
    h += kot('<div class="gbmJn"><button type="button" data-p="gbmJenis:BARU" class="' + (it.jenis === 'BARU' ? 'on' : '') + '" aria-pressed="' + (it.jenis === 'BARU') + '">BARU</button><button type="button" data-p="gbmJenis:LELESAN" class="' + (it.jenis === 'LELESAN' ? 'on' : '') + '" aria-pressed="' + (it.jenis === 'LELESAN') + '">LELESAN</button></div>');
    h += kot(fotoKotak(p, 'BARU', 'Foto no serinya'));
    if (it.bst !== 'susah') h += kot('<div class="gbmJ">Ketik nomornya</div><input class="gbmSr" id="gbmSeri" aria-label="Nomor seri ban yang dipasang" value="' + e(it.sb) + '" placeholder="ketik di sini" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done"><div id="gbmHint">' + hintBaru() + '</div>');
    h += kot('<button type="button" class="gbmP' + (it.bst === 'susah' ? ' on' : '') + '" data-p="gbmBst:susah" aria-pressed="' + (it.bst === 'susah') + '">Nomor susah dibaca<small>' + (it.bst === 'susah' ? 'Cukup foto. Ketuk lagi kalau ternyata terbaca' : 'cukup foto, admin yang isi') + '</small></button>');
    var mk = it.merk === '__lain' ? it.merkLain : it.merk, L = merkDaftar().slice(0, 8); if (it.merk && it.merk !== '__lain' && L.indexOf(it.merk) < 0) L.unshift(it.merk);
    h += kot(it.merk && it.merk !== '__lain' && !it.mkBuka ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:14.5px"><span>Merk: <b>' + e(mk) + '</b></span><button type="button" class="gbmT" data-p="gbmMkBuka">Ganti</button></div>'
      : '<div class="gbmJ">Merk</div><div class="gbmC">' + L.map(function (x) { return '<button type="button" data-p="gbmMerk:' + e(x) + '" class="' + (it.merk === x ? 'on' : '') + '">' + e(x) + '</button>'; }).join('') + '<button type="button" data-p="gbmMerk:__lain" class="' + (it.merk === '__lain' ? 'on' : '') + '">Lainnya</button></div>' + (it.merk === '__lain' ? '<input class="pkaIn" id="gbmMerkL" style="margin-top:10px;text-transform:uppercase" aria-label="Nama merk" placeholder="Tulis nama merknya" value="' + e(it.merkLain) + '" autocomplete="off"><div id="gbmMkH">' + (nomor(it.merkLain) ? '<div class="gbmH er">Ini nomor seri. Nomor diketik di kotak nomor, di sini nama merk saja.</div>' : '') + '</div>' : ''));
    return h + '<button type="button" class="pkaTombol gbmBt" data-p="gbmLanjut">Selesai ban ini</button><div class="pkaMsg"></div>';
  }
  function htmlRingkas(t) {
    var m = M(), adaGanti = m.urut.some(function (p) { return m.item[p].aksi === 'GANTI'; }), bl = '<i>belum pasti, admin yang isi</i>';
    var h = kep('Sudah benar?', t.lb + ' · ' + m.urut.length + ' ban') + (m.dipulih ? '<div class="gbmDi">Isian tadi dilanjutkan. <button type="button" class="gbmT" data-p="gbmBuang">Mulai dari awal</button></div>' : '');
    h += kot(m.urut.map(function (p, i) { var it = m.item[p]; return '<button type="button" class="gbmR" data-p="gbmUbahBan:' + i + '"><b>' + e(panjang(p)) + '</b>' + (it.aksi === 'TUKAR' ? 'Tukar tempat dengan ' + e(panjang(it.tukar)) : 'Lepas ' + (it.lst === 'kosong' ? 'tidak ada ban' : it.lst === 'susah' ? bl : '<code>' + e(B.baku(it.sl)) + '</code>') + '<br>Pasang ' + (it.bst === 'susah' ? bl : '<code>' + e(B.baku(it.sb)) + '</code>') + ' · ' + (it.jenis === 'LELESAN' ? 'lelesan' : 'baru') + ' ' + e(it.merk === '__lain' ? it.merkLain : it.merk)) + '</button>'; }).join('') + '<div class="gbmH">Salah? Ketuk kotaknya.</div><button type="button" class="gbmT" data-p="gbmPosBuka">Tambah atau kurangi ban</button>');
    if (!adaGanti) h += kot('<div class="gbmJ">Foto ban sesudah ditukar</div><button type="button" class="gbmFt" data-p="gbmFoto:T">' + (m.ft ? '<img alt="" src="' + m.ft + '"><span>Ketuk untuk ulang</span>' : 'Ketuk untuk foto') + '</button>');
    var ttd = function (k, n) { return '<div style="font-size:14.5px;font-weight:700;margin-top:' + (k === 'T' ? 14 : 0) + 'px">Tanda tangan ' + n + '</div><div class="gbmTT"><canvas id="gbTtd' + k + '"></canvas><button type="button" class="hp" data-p="gbTtdHapus:' + k + '">Hapus</button><span class="ph">di sini</span></div>'; };
    h += kot(ttd('D', 'driver' + (t.drv ? ' (' + e(t.drv) + ')' : '')) + ttd('T', luar(t) ? 'petugas bengkel luar' : 'tyreman'));
    h += kot('<div style="font-size:14.5px;font-weight:700;margin-bottom:6px">KM unit (boleh kosong)</div><input class="pkaIn" id="gbmKm" aria-label="KM unit" inputmode="numeric" value="' + e(m.km) + '">') + '<div id="gbmKonf"></div>';
    return h + '<button type="button" class="pkaTombol gbmBt" data-p="gbmSimpan">Simpan, selesai</button><div class="pkaMsg"></div>';
  }
  function adaFoto(x) { return !!(x && (x.url || x.data)); }
  function kurang(it, lay) {
    if (lay === 'lepas') {
      if (it.aksi === 'TUKAR') return it.tukar ? '' : 'Pilih posisi pasangannya.';
      if (!it.al) return 'Pilih alasan bannya dilepas.';
      if (it.lst === 'kosong') return '';
      var d = data(it.p), b; setelCl(it, d); b = B.baku(it.sl);
      if (d && !it.lst && !it.cl) return 'Pilih dulu: nomornya Sama atau Beda.';
      if (!adaFoto(it.fl)) return 'Foto dulu no seri bannya.';
      if (it.lst === 'susah') return '';
      if (!b) return 'Ketik nomornya, atau pilih "Nomor susah dibaca".';
      if (d && sama(b, d)) return ''; var f = B.cekSeri(b); return f.ok ? '' : f.pesan;
    }
    if (it.aksi === 'TUKAR') return '';
    if (!it.jenis) return 'Pilih BARU atau LELESAN.';
    if (!adaFoto(it.fb)) return 'Foto dulu no seri bannya.';
    if (it.bst !== 'susah') { if (!B.baku(it.sb)) return 'Ketik nomornya, atau pilih "Nomor susah dibaca".'; var g = B.cekSeri(it.sb); if (!g.ok) return g.pesan; var k = kembar(it); if (k) return k; if (it.cb && it.cb.di && !it.pindah) return 'Nomor ini masih di unit lain. Pilih salah satu.'; }
    if (!it.merk || (it.merk === '__lain' && it.merkLain.trim().length < 2)) return 'Pilih merknya.';
    return it.merk === '__lain' && nomor(it.merkLain) ? 'Merk berisi nomor seri. Tulis nama merknya saja.' : '';
  }
  function lanjut() {
    var m = M();
    if (m.lay === 'posisi') { if (!m.urut.length) { A.msg('Ketuk minimal 1 ban.', 'err'); return; } keBan(); return; }
    var it = m.item[m.urut[m.i]]; m.cek = 1; var k = kurang(it, m.lay); if (k) { isiHint(); A.msg(k, 'err'); return; }
    m.cek = 0;
    if (m.lay === 'lepas' && it.aksi !== 'TUKAR') { m.lay = 'pasang'; if (!it.merk) it.merk = ls('whlBanMerk') || ''; simpan(); gambar(true); if (it.sb) cekServer(); return; }
    it.ok = 1; if (it.merk && it.merk !== '__lain') ls('whlBanMerk', it.merk);
    if (it.aksi === 'TUKAR') { var j = m.urut.indexOf(it.tukar); if (j >= 0) { m.urut.splice(j, 1); delete m.item[it.tukar]; } }
    keBan();
  }
  /** ke ban pertama yang belum lengkap, atau ringkasan */
  function keBan() { var m = M(); for (var i = 0; i < m.urut.length; i++) { var it = m.item[m.urut[i]]; if (it.ok && !kurang(it, 'lepas') && !kurang(it, 'pasang')) continue; m.i = i; m.lay = it.ok && !kurang(it, 'lepas') ? 'pasang' : 'lepas'; simpan(); gambar(true); return; } m.lay = 'ringkas'; simpan(); gambar(true); }

  /* ---------- foto ---------- */
  function siapInput() {
    if (INP.kam && document.body.contains(INP.kam)) return;
    ['kam', 'gal'].forEach(function (k) { var x = document.createElement('input'); x.type = 'file'; x.accept = 'image/*'; if (k === 'kam') x.setAttribute('capture', 'environment'); x.id = 'gbmFile_' + k; x.style.cssText = 'position:fixed;left:-99px;width:1px;height:1px;opacity:0'; x.setAttribute('aria-hidden', 'true'); x.tabIndex = -1; x.addEventListener('change', function () { var f = x.files && x.files[0]; x.value = ''; if (f) fotoMasuk(f); }); document.body.appendChild(x); INP[k] = x; });
  }
  /** Terang & ketajaman foto dari kanvas kecil. {gelap, buram} */
  function nilai(img) {
    var w = 160, h = Math.max(8, Math.round(w * img.height / img.width)), c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h), jml = 0, terang = 0, i; for (i = 0; i < g.length; i++) { g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; jml += g[i]; if (g[i] > 50) terang++; }
    var s = 0, s2 = 0, n = 0; for (var yy = 1; yy < h - 1; yy++) for (var xx = 1; xx < w - 1; xx++) { i = yy * w + xx; var l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += l; s2 += l * l; n++; }
    return { gelap: jml / g.length < 22 && terang / g.length < 0.03, buram: s2 / n - (s / n) * (s / n) < 14 };
  }
  function fotoMasuk(f) {
    var m = M(), tg = m && m.tg; if (!tg || m.jenis !== 'gbmSelesai') return;
    var url = URL.createObjectURL(f), img = new Image(), k = tg.sisi === 'LAMA' ? 'fl' : 'fb';
    var tolak = function (t) { URL.revokeObjectURL(url); if (tg.sisi === 'T') { A.msg(t, 'err'); return; } var it = m.item[tg.p]; if (!it) return; if (!adaFoto(it[k])) it[k] = { st: '', pesan: t }; else it[k].pesan = t; gambarFoto(tg.p, tg.sisi); A.msg(t, 'err'); };
    img.onerror = function () { tolak('Fotonya tidak terbaca. Ambil lagi.'); };
    img.onload = function () {
      var v = nilai(img); if (v.gelap) { tolak('Fotonya gelap. Nyalakan lampu, lalu foto lagi.'); return; }
      var kc = function (maks, mutu) { var sk = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * sk); c.height = Math.round(img.height * sk); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', mutu); };
      var dt = kc(1280, 0.7), kecil = kc(360, 0.6); URL.revokeObjectURL(url); A.msg('', '');
      if (tg.sisi === 'T') { m.ft = dt; var fw = q('[data-p="gbmFoto:T"]'); if (fw) fw.innerHTML = '<img alt="" src="' + dt + '"><span>Ketuk untuk ulang</span>'; return; }
      var it = m.item[tg.p]; if (!it) return; var x = it[k] = { st: 'unggah', data: dt, kecil: kecil, buram: v.buram ? 1 : 0 };
      idb('put', kf(m.t, tg.p, tg.sisi), dt); simpan(); gambarFoto(tg.p, tg.sisi); unggah(tg.p, tg.sisi, x);
    };
    img.src = url;
  }
  function unggah(p, sisi, x) {
    var m = M(), t = m.t; if (x.jalan) return x.jalan; x.st = 'unggah';
    x.jalan = A.panggil('gbFoto', { armada: t.ar, id: t.id, posisi: p, sisi: sisi, foto: x.data }, 90000).then(function (h) { x.jalan = null; if (h && h.ok && h.url) { x.st = 'ok'; x.url = h.url; } else { x.st = 'gagal'; x.galat = (h && h.pesan) || ''; } selesai(); return x.st === 'ok'; }, function () { x.jalan = null; x.st = 'gagal'; selesai(); return false; });
    function selesai() { if (M() === m) { simpan(); gambarFoto(p, sisi); } }
    return x.jalan;
  }
  window.addEventListener('online', function () { var m = A && M(); if (!m || m.jenis !== 'gbmSelesai') return; m.urut.forEach(function (p) { [['fl', 'LAMA'], ['fb', 'BARU']].forEach(function (k) { var x = m.item[p][k[0]]; if (x && x.data && !x.url) unggah(p, k[1], x); }); }); });

  /* ---------- simpan ---------- */
  function kirimSelesai(pindah) {
    var m = M(), t = m.t, dD = B.ttdData('D'), dT = B.ttdData('T'); m.km = String((q('#gbmKm') || {}).value || ''); simpan();
    for (var i = 0; i < m.urut.length; i++) { var it = m.item[m.urut[i]], k = kurang(it, 'lepas') || kurang(it, 'pasang'); if (k) { A.msg(panjang(it.p) + ': ' + k, 'err'); return; } }
    if (!dD) { A.msg('Tanda tangan driver belum ada.', 'err'); return; }
    if (!dT) { A.msg('Tanda tangan ' + (luar(t) ? 'petugas bengkel luar' : 'tyreman') + ' belum ada.', 'err'); return; }
    var G = m.urut.map(function (p) { return m.item[p]; }).filter(function (x) { return x.aksi === 'GANTI'; }), fs = m.ft || ''; G.forEach(function (x) { fs = fs || x.fb.data; }); G.forEach(function (x) { fs = fs || (x.fl || {}).data || x.fb.kecil; });
    if (!fs) { A.msg('Foto bannya belum ada.', 'err'); return; }
    var antre = []; G.forEach(function (x) { if (x.fl && !x.fl.url && x.lst !== 'kosong') antre.push([x.p, 'LAMA', x.fl]); if (!x.fb.url) antre.push([x.p, 'BARU', x.fb]); });
    A.kunci(true); if (antre.length) A.msg('Mengirim foto…');
    antre.reduce(function (j, a) { return j.then(function (ok) { return ok && (a[2].url ? true : unggah(a[0], a[1], a[2])); }); }, Promise.resolve(true)).then(function (ok) {
      if (M() !== m) return; if (!ok) { A.kunci(false); A.msg('Sinyal putus. Isian aman di HP, tekan Simpan lagi nanti.', 'err'); return; }
      var pos = m.urut.map(function (p) { var x = m.item[p]; if (x.aksi === 'TUKAR') return { posisi: p, aksi: 'TUKAR', tukarDengan: x.tukar };
        return { posisi: p, aksi: 'GANTI', seriLama: x.lst ? '' : B.baku(x.sl), lamaStatus: x.lst, lamaBeda: x.beda ? 'fisik' : '', fotoLama: x.lst === 'kosong' ? '' : x.fl.url, alasan: x.al, seriBaru: x.bst ? '' : B.baku(x.sb), baruStatus: x.bst, fotoBaru: x.fb.url, jenisBan: x.jenis, merk: x.merk === '__lain' ? x.merkLain.toUpperCase().replace(/\s+/g, ' ').trim() : x.merk }; });
      B.kirim('gbSelesai', { armada: t.ar, id: t.id, mudah: 1, posisi: pos, kmUnit: m.km, jamSelesai: '', ttdDriver: dD, ttdTyreman: dT, fotoSelesai: fs, pindahkan: !!pindah }, 180000, function (h) {
        if (h.konflik) {
          A.kunci(false); if (!pindah && h.konflik.every(function (k) { return G.some(function (x) { return x.pindah && sama(x.sb, k.seri); }); })) { kirimSelesai(true); return; }
          var w = q('#gbmKonf'); if (w) { w.innerHTML = '<div class="gbmW" role="alert">' + h.konflik.map(function (k) { return 'Nomor <b>' + e(k.seri) + '</b> masih tercatat terpasang di <b>' + e(k.di) + '</b>.'; }).join('<br>') + '<button type="button" data-p="gbmPindahSemua">Ya, dipindah ke sini. Simpan</button></div>'; w.scrollIntoView({ block: 'center' }); } A.msg('Cek dulu nomor yang masih di unit lain.', 'err'); return;
        }
        m.kirimOk = 1; hapusDraf(t); B.lupaBan(t.lb); B.lupaPilihan(); A.roti(h.pesan); var ch = m.ch; A.muat(true); A.bukaModal('gbRingkas', null, { r: h.ringkas || {}, ch: ch });
      });
    });
  }

  /* ================= CEK BAN ================= */
  function bukaCek() { A.bukaModal('gbmCek', null, { l: null }); muatCek(M()); }
  function muatCek(m) { m.gagal = ''; A.panggil('gbMudahCekDaftar', {}, 60000).then(function (h) { if (M() !== m) return; if (h && h.ok) { m.l = h.perlu; m.c = h.cek; m.merk = h.merk; } else m.gagal = (h && h.pesan) || 'Belum termuat.'; gambar(); }, function () { if (M() === m) { m.gagal = 'Tidak ada sinyal.'; gambar(); } }); }
  function sisiCek(x, i, s, g) {
    var o = x[s], lama = s === 'lama', b = x['b_' + s], blm = o.st === 'BELUM PASTI' && (!o.seri || (o.merkNomor && !lama)), k = g + '|' + i + '|' + s, h = '';
    h += '<div class="gbmS">' + (o.url ? '<a href="' + e(o.url) + '" target="_blank" rel="noopener">' + (o.foto ? '<img alt="Foto ban ' + (lama ? 'dilepas' : 'dipasang') + '" src="https:' + '/' + '/lh3.googleusercontent.com/d/' + e(o.foto) + '=w600" onerror="this.parentNode.textContent=\'Buka foto\'">' : 'Buka foto') + '</a>' : '<a>Tidak ada foto</a>') + '<div><small>' + (lama ? 'Dilepas' : 'Dipasang · ' + (o.jenis === 'LELESAN' ? 'lelesan' : 'baru') + ' ' + e(o.merkNomor ? '' : o.merk)) + '</small>';
    h += o.seri ? '<code>' + e(o.seri) + '</code>' : '<small class="gbmAw">' + (lama && !o.url ? 'Dilaporkan tidak ada ban' : 'Nomor belum diisi') + '</small>';
    if (lama && o.beda) h += '<small class="gbmAw">Beda dengan data: ' + e(o.data || 'kosong') + '</small>';
    if (o.merkNomor) h += '<small class="gbmAw">Merk terisi nomor: ' + e(o.merk) + '</small>';
    var perlu = blm || (lama && o.beda && !o.seri);
    if (b || perlu) {
      h += '<input class="gbmSr" data-gbmc="' + k + '" aria-label="Nomor yang benar" placeholder="ketik dari foto" value="' + e(x['s_' + s] || '') + '" autocomplete="off" autocapitalize="characters" spellcheck="false">';
      if (o.merkNomor) h += '<select class="pkaIn" data-gbmm="' + k + '" aria-label="Merk" style="margin-top:6px"><option value="">Pilih merk</option>' + (M().merk || []).map(function (z) { return '<option' + (x.mk === z ? ' selected' : '') + '>' + e(z) + '</option>'; }).join('') + '</select>';
      h += '<div class="bt"><button type="button" class="u" data-p="gbmCkSimpan:' + k + '">Simpan</button>' + (lama && perlu ? '<button type="button" data-p="gbmCkTutup:' + k + '">' + (o.url ? 'Tidak terbaca' : 'Memang kosong') + '</button>' : '') + '</div>';
      if (x['k_' + s]) h += '<div class="gbmW" role="alert">' + e(x['k_' + s]) + '<button type="button" data-p="gbmCkPindah:' + k + '">Ya, pindahkan ke ' + e(x.lb) + '</button></div>';
    } else if (o.seri) h += '<div class="bt"><button type="button" class="u" data-p="gbmCkBenar:' + k + '">Benar</button><button type="button" data-p="gbmCkBetul:' + k + '">Betulkan</button></div>';
    return h + '</div></div>';
  }
  function kartuCek(x, i, g) {
    var h = '<div style="font-size:16px;font-weight:800">' + e(x.lb) + ' · ' + e(panjang(x.posisi)) + '</div><div style="font-size:13px;color:var(--redup);font-weight:600">' + e(x.jam) + ' · ' + e(x.pengerja) + '</div>';
    if (x.dBaru !== 1) h += sisiCek(x, i, 'baru', g); if (x.dLama !== 1 && (x.lama.seri || x.lama.url || x.lama.beda)) h += sisiCek(x, i, 'lama', g);
    return kot(h);
  }
  function htmlCek() {
    var m = M(), h = kep('Cek ban', 'Cocokkan foto dengan nomornya');
    if (m.gagal) return h + '<div class="pkaPita mrh">' + e(m.gagal) + '</div><button type="button" class="pkaTombol gbmBt" data-p="gbmCkMuat">Coba lagi</button><div class="pkaMsg"></div>';
    if (!m.l) return h + '<div class="pkaKosong"><span class="putar"></span> Memuat…</div><div class="pkaMsg"></div>';
    h += '<div class="pkaMsg"></div>';
    h += m.l.length ? '<div class="gbmDi">Belum pasti: ' + m.l.length + ' ban</div>' + m.l.map(function (x, i) { return kartuCek(x, i, 'l'); }).join('') : '<div class="gbmDi">Tidak ada nomor yang belum pasti.</div>';
    if (m.c && m.c.length) h += '<div class="gbmDi" style="margin-top:16px">Ganti ban 7 hari terakhir, belum dicek: ' + m.c.length + '</div>' + (m.semua ? m.c.map(function (x, i) { return kartuCek(x, i, 'c'); }).join('') : '<button type="button" class="pkaTombol abu" data-p="gbmCkSemua">Lihat ' + m.c.length + ' ban</button>');
    return h;
  }
  function cekKirim(v, cara) {
    var m = M(), a = String(v).split('|'), L = m[a[0]], x = L[+a[1]], s = a[2], o = x[s], d = { baris: x.baris, id: x.id, armada: x.ar, posisi: x.posisi };
    if (cara === 'tutup') d.lama = { tidakTerbaca: 1 };
    else { var n = cara === 'benar' ? o.seri : B.baku(x['s_' + s]), f = B.cekSeri(n); if (!f.ok && cara !== 'benar') { A.msg(f.pesan, 'err'); A.roti(f.pesan); return; } d[s] = { seri: n }; if (s === 'baru' && x.mk) d.merk = x.mk; if (cara === 'pindah') d.pindahkan = 1; if (s === 'baru' && o.merkNomor && !x.mk) { A.msg('Pilih merknya.', 'err'); A.roti('Pilih merknya.'); return; } }
    A.kunci(true); A.msg('Menyimpan…');
    A.panggil('gbMudahCekSimpan', d, 90000).then(function (h) {
      if (M() !== m) return; A.kunci(false);
      if (!h || !h.ok) { if (h && h.konflik) x['k_' + s] = h.pesan; gambar(); var p = (h && h.pesan) || 'Gagal menyimpan.'; A.msg(p, 'err'); A.roti(p); return; }
      x[s === 'baru' ? 'dBaru' : 'dLama'] = 1; if (x.dBaru === 1 && (x.dLama === 1 || !(x.lama.seri || x.lama.url || x.lama.beda))) L.splice(L.indexOf(x), 1);
      if (a[0] === 'l' && !h.sisa && L.indexOf(x) >= 0 && x.dBaru !== 1) { L.splice(L.indexOf(x), 1); m.c = m.c || []; m.c.unshift(x); }
      A.roti(h.pesan); gambar(); A.muat(true);
    }, function () { if (M() !== m) return; A.kunci(false); A.msg('Tidak ada sinyal. Belum tersimpan.', 'err'); A.roti('Tidak ada sinyal. Belum tersimpan.'); });
  }

  /* ================= jembatan ================= */
  function html(j, t) { gaya(); return j === 'gbmBuat' ? htmlBuat() : j === 'gbmTunjuk' ? htmlTunjuk(t) : j === 'gbmSelesai' ? htmlSelesai(t) : j === 'gbmCek' ? htmlCek() : ''; }
  function sesudah(w) { var m = M(); if (m && m.jenis === 'gbmSelesai' && m.lay === 'ringkas') B.pasangTtd(w); }
  function atas() { var g = D().gb || {}, s = S(); if (!aktif() || !/^(pengawas|admin|pimpinan)$/.test(s.g || '')) return ''; gaya(); return '<button type="button" class="pkaPita br gbmCk" data-p="gbmCekBuka"><span>Cek ban</span>' + (g.cekBan ? '<b>' + g.cekBan + '</b>' : '<span>›</span>') + '</button>'; }
  /** Tombol kembali: mundur satu layar di dalam pengisian. */
  function mundur() {
    var m = A && M(); if (!m || m.jenis !== 'gbmSelesai' || !m.ch || !B) return false;
    if (m.lay === 'pasang') m.lay = 'lepas';
    else if (m.lay === 'ringkas') { m.i = m.urut.length - 1; m.lay = m.item[m.urut[m.i]].aksi === 'TUKAR' ? 'lepas' : 'pasang'; }
    else if (m.lay === 'lepas' && m.i > 0) { m.i--; m.lay = m.item[m.urut[m.i]].aksi === 'TUKAR' ? 'lepas' : 'pasang'; }
    else return false;
    m.cek = 0; simpan(); gambar(true); return true;
  }
  function klik(n, v, b) {
    if (!A) return false; var m = M(), t;
    if (aktif()) {
      if (n === 'gbBaru') { bukaBuat(); return true; }
      if (/^(gbTunjukBuka|gbSelesaiBuka|tunjuk|selesai|ganti)$/.test(n) && v && (t = A.cariT(v)) && t.gb) { if (n === 'gbSelesaiBuka' || n === 'selesai') bukaSelesai(t); else bukaTunjuk(t); return true; }
    }
    if (n === 'gbmCekBuka') { bukaCek(); return true; }
    if (n === 'gbOrang' && v === '__luar' && m && (m.jenis === 'gbmBuat' || m.jenis === 'gbmTunjuk')) { bacaBuat(); var k = m.peng.indexOf(v); if (k >= 0) m.peng.splice(k, 1); else { m.peng.push(v); A.muatBengkel(); } simpan(); gambar(); return true; }
    if (n === 'gbOrang' && m && m.jenis === 'gbmBuat') { setTimeout(simpan, 0); return false; }
    if (!/^gbm[A-Z]/.test(n) || !m) return false;
    var it = m.item && m.item[m.urut[m.i]];
    switch (n) {
      case 'gbmBuatUlang': A.duaKali(b, function () { ls(PJG + 'buat|' + (S().nama || ''), null); bukaBuat(); }); break;
      case 'gbmPos': togel(m.pos, v); gambarBuat(); break;
      case 'gbmBelum': bacaBuat(); m.belum = !m.belum; simpan(); gambar(); break;
      case 'gbmAl': bacaBuat(); if (v === '__lain') { m.lain = 1; m.alasan = ''; } else { m.alasan = v; m.lain = 0; } simpan(); gambar(); break;
      case 'gbmLok': bacaBuat(); m.lokasi = v; m.ubah = 1; simpan(); gambar(); break;
      case 'gbmUbah': m.ubah = 1; gambarBuat(); break;
      case 'gbmBuatYa': kirimBuat(); break;
      case 'gbmPetaBuka': m.peta = 1; gambar(); break;
      case 'gbmRpos': togel(m.rpos, v); m.sentuh = true; gambar(); break;
      case 'gbmTunjukYa': kirimTunjuk(); break;
      case 'gbmUlang': muatSelesai(m); gambar(); break;
      case 'gbmBuang': A.duaKali(b, function () { hapusDraf(m.t); bukaSelesai(m.t); }); break;
      case 'gbmPosBuka': m.lay = 'posisi'; simpan(); gambar(true); break;
      case 'gbmPosS': if (m.urut.indexOf(v) >= 0) { m.urut.splice(m.urut.indexOf(v), 1); delete m.item[v]; } else { m.urut.push(v); m.item[v] = itemBaru(v); m.item[v].tangan = 1; } if (m.urut.length) m.item[m.urut[0]].tangan = 1; m.i = 0; simpan(); gambar(); break;
      case 'gbmAksi': it.aksi = v; it.ok = 0; simpan(); gambar(); break;
      case 'gbmLst': it.lst = it.lst === v ? '' : v; it.ok = 0; m.cek = 0; simpan(); gambar(); break;
      case 'gbmBst': it.bst = it.bst === v ? '' : v; m.cek = 0; simpan(); gambar(); break;
      case 'gbmCl': if (it.lst || it.cl !== v) { it.lst = ''; it.cl = v; it.sl = ''; it.ok = 0; m.cek = 0; setelCl(it, data(it.p)); simpan(); gambar(); A.msg('', ''); if (v === 'beda' && q('#gbmSeri')) q('#gbmSeri').focus(); } break;
      case 'gbmPindah': if (v === 'ya') it.pindah = 'ya'; else { it.sb = ''; it.cb = null; it.pindah = ''; } simpan(); ulangKetik(v, it.sb); break;
      case 'gbmAlBuka': it.alBuka = !it.alBuka; gambar(); break;
      case 'gbmAlS': if (v === '__lain') { it.alLain = 1; it.alBuka = 1; } else { it.al = v; it.alBuka = 0; it.alLain = 0; } simpan(); gambar(); break;
      case 'gbmJenis': it.jenis = v; simpan(); gambar(); break;
      case 'gbmMkBuka': it.mkBuka = 1; gambar(); break;
      case 'gbmMerk': it.merk = v; it.mkBuka = 0; simpan(); gambar(); if (v === '__lain' && q('#gbmMerkL')) q('#gbmMerkL').focus(); break;
      case 'gbmFoto': case 'gbmGaleri': m.tg = { p: m.urut[m.i], sisi: v }; siapInput(); INP[n === 'gbmFoto' ? 'kam' : 'gal'].click(); break;
      case 'gbmLanjut': lanjut(); break;
      case 'gbmUbahBan': m.i = +v; m.lay = 'lepas'; m.cek = 0; simpan(); gambar(true); break;
      case 'gbmSimpan': kirimSelesai(false); break;
      case 'gbmPindahSemua': kirimSelesai(true); break;
      case 'gbmCkMuat': muatCek(m); gambar(); break;
      case 'gbmCkSemua': m.semua = 1; gambar(); break;
      case 'gbmCkBenar': cekKirim(v, 'benar'); break;
      case 'gbmCkSimpan': cekKirim(v, 'simpan'); break;
      case 'gbmCkPindah': cekKirim(v, 'pindah'); break;
      case 'gbmCkTutup': A.duaKali(b, function () { cekKirim(v, 'tutup'); }); break;
      case 'gbmCkBetul': var a = v.split('|'), x = m[a[0]][+a[1]]; x['b_' + a[2]] = 1; gambar(); var i = q('[data-gbmc="' + v + '"]'); if (i) i.focus(); break;
      default: return false;
    }
    return true;
  }
  function togel(l, v) { var i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v); }
  function ulangKetik(v, isi) { var i = q('#gbmSeri'); if (i) i.value = isi; isiHint(); A.msg('', ''); if (v === 'ketik' && i) i.focus(); }
  function ubah(ev) {
    var x = ev.target, m = A && M(), ch = ev.type === 'change'; if (!m || !/^gbm/.test(m.jenis || '')) return false;
    if (/^pkaBk/.test(x.id || '')) { setTimeout(simpan, 0); return false; }
    if (m.jenis === 'gbmBuat') {
      if (x.id === 'gbmUnit' && ch) { if (m.lb === x.value) return true; bacaBuat(); m.lb = x.value; m.pos = []; m.ch = null; m.driver = drvUnit(m.lb); m.ubah = 0; simpan(); gambar(); if (m.lb) muatBan(m); return true; }
      if (x.id === 'gbmDrv' && ch) { m.driver = x.value; }
      bacaBuat(); return true;
    }
    if (m.jenis === 'gbmCek') { var k = x.getAttribute('data-gbmc') || x.getAttribute('data-gbmm'); if (k) { var a = k.split('|'), z = m[a[0]][+a[1]]; if (x.hasAttribute('data-gbmm')) z.mk = x.value; else { if (z['s_' + a[2]] !== x.value) z['k_' + a[2]] = ''; z['s_' + a[2]] = x.value; } } return true; }
    if (m.jenis !== 'gbmSelesai') return false;
    var it = m.item[m.urut[m.i]];
    if (x.id === 'gbmSeri' && it) {
      var lp = m.lay === 'lepas', kl = lp ? 'sl' : 'sb', beda = B.baku(it[kl]) !== B.baku(x.value); it[kl] = x.value;
      if (beda) { m.cek = 0; it.ok = 0; if (lp) setelCl(it, data(it.p)); else { it.pindah = ''; it.cb = it.cb && it.cb.seri === B.baku(x.value) ? it.cb : null; } A.msg('', ''); }
      if (ch) { it[kl] = B.baku(x.value); x.value = it[kl]; if (B.cekSeri(it[kl]).ok) m.cek = 1; }
      isiHint(); if (!lp) cekServer(); simpan(); return true;
    }
    if (x.id === 'gbmTukar' && it) { it.tukar = x.value; simpan(); return true; }
    if (x.id === 'gbmMerkL' && it) { it.merkLain = ch ? x.value.toUpperCase().replace(/\s+/g, ' ').trim() : x.value; if (ch) x.value = it.merkLain; var w = q('#gbmMkH'); if (w) w.innerHTML = nomor(it.merkLain) ? '<div class="gbmH er">Ini nomor seri. Nomor diketik di kotak nomor, di sini nama merk saja.</div>' : ''; simpan(); return true; }
    if (x.id === 'gbmKm') { m.km = x.value; simpan(); return true; }
    return true;
  }
  /** Tiket cetak: seri lama "menurut data". lamaIsi (isian lama / form web) tetap dipakai kalau ada. */
  function barisLama(t) {
    var g = t.gb || {}, L = g.seriLama || {}, isi = g.lamaIsi || {}, pos = g.posPanjang || [];
    if (!pos.length) return [{ t: 'kb', k: 'Seri lama', v: 'posisi ______ seri ______________' }];
    return pos.map(function (p) { var x = isi[p] && isi[p].s && !/^TANPA/.test(isi[p].s) ? isi[p].s : ''; return { t: 'kb', k: 'Seri lama', v: B.singkat(p) + ': ' + (x || (L[p] && !kode(L[p]) ? L[p] + ' (menurut data)' : '______________')) }; });
  }
  window.WHL_PK_BANMUDAH = { pasang: function (a, b) { A = a; B = b; }, aktif: aktif, html: html, sesudah: sesudah, klik: klik, ubah: ubah, atas: atas, mundur: mundur, barisLama: barisLama, _uji: { nilai: nilai, sama: sama, nomor: nomor } };
})();
