/* WHL App — DO SUBCON site MURATARA (app-dosubcon-12des, 12 Des 2026). Reza: "semuaa nya jadi APP".
 * Pilih subcon -> unit -> foto 3 kertas (Form PSU, Tiket Keluar ISP, Tiket Timbang SBL) -> baca otomatis -> cek kolom -> simpan.
 * Pembaca foto = lib/scan-do-mtb.js (sama dengan GASPOL Bayung). Server: INPUTDO MTB DoSubconApp.gs (pintu) + DoSubcon.gs (aturan).
 */
(function () {
  'use strict';
  var API = window.WHL_API, CTX = null, el = null, TOKEN = '', SIAPA = '', D = null, galat = '', memuat = false, HAL = 'foto', sibuk = '', prog = '', GEN = 0, NOBACA = 0;
  var S = null, N = {}, URUT = ['PSU', 'ISP', 'SBL'], NAMA = { PSU: ['Form PSU', 'kode 6 angka'], ISP: ['Tiket ISP', 'ISP-xxxxxx'], SBL: ['Tiket SBL', 'nomor + berat'] };
  var KOLOM = ['sbl', 'tanggal', 'jam', 'lambung', 'driver', 'bruto', 'tara', 'netto', 'isp', 'tglIsp', 'jamIsp', 'psu'];
  var LABEL = { sbl: 'No. Tiket Timbang (SBL)', tanggal: 'Tanggal (SBL)', jam: 'Jam (SBL)', lambung: 'No. Lambung', driver: 'Driver', bruto: 'Bruto (kg)', tara: 'Tara (kg)', netto: 'Netto (kg)', isp: 'No. Tiket Keluar (ISP)', tglIsp: 'Tgl Keluar ISP', jamIsp: 'Jam Keluar ISP', psu: 'Kode PSU (No. DO)' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function acak(n) { var a = new Uint8Array(n); window.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+m[2] - 1] + ' ' + m[1] : t || '-'; }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(x) { return x && x.user ? String(x.user.nrp || x.user.id || '').toUpperCase() : ''; }
  function ulang(sub) { NOBACA++; S = { subcon: sub || '', unit: '', file: {}, foto: {}, hasil: null, isi: {}, ket: '', baru: {}, basi: false, kosongOk: '' }; prog = ''; if (sibuk === 'baca') sibuk = ''; }

  /* ---------- server ---------- */
  function masuk() {
    var t = acak(24), U = sesi(); if (!U || !U.tokenPusat) return Promise.reject(new Error('Sesi habis. Silakan masuk lagi.'));
    return API.Pusat.menuTiket(U, 'dosubcon', t).then(function (h) {
      if (h && h.login === false) { tutup(); if (CTX.sesiHabis) CTX.sesiHabis(); throw new Error('Sesi habis. Silakan masuk lagi.'); }
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'DO Subcon belum bisa dibuka.');
      return API.Pusat.doSubcon('doSubconMasuk', { tiket: t });
    }).then(function (h) { if (!h || !h.ok) throw new Error((h && h.error) || 'Server sedang sibuk. Coba lagi sebentar.'); TOKEN = h.token; });
  }
  /* LOGIN = ditolak sebelum ada yang ditulis, jadi aman masuk ulang lalu mengirim lagi */
  function panggil(fn, p, ms, ulangi) {
    var g = GEN, kirim = function () { if (g !== GEN) throw new Error('Akun berganti.'); var x = { token: TOKEN }; Object.keys(p || {}).forEach(function (k) { x[k] = p[k]; }); return API.Pusat.doSubcon(fn, x, ms); };
    return (TOKEN ? Promise.resolve() : masuk()).then(kirim).then(function (h) {
      if (h && h.error === 'LOGIN' && !ulangi) { TOKEN = ''; return panggil(fn, p, ms, true); }
      if (!h || h.error) { var e = new Error((h && (h.pesan || h.error)) || 'Server belum menjawab.'); e.tolak = !!h; throw e; }
      return h;
    });
  }
  function muat() {
    var g = GEN; memuat = true; galat = ''; lapis();
    return panggil('doSubconAwal').then(function (h) { if (g !== GEN) return; memuat = false; D = h; lapis(); }, function (e) { if (g !== GEN) return; memuat = false; galat = e.message || 'Gagal memuat.'; if (D) roti(galat); lapis(); });
  }
  var MESIN = null;
  function mesin() {
    if (window.ScanDoMtb) return Promise.resolve(window.ScanDoMtb); if (MESIN) return MESIN;
    MESIN = new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = 'lib/scan-do-mtb.js?v=1'; s.onload = function () { ok(window.ScanDoMtb); }; s.onerror = function () { MESIN = null; s.remove(); gagal(new Error('Pembaca foto gagal dimuat. Cek internet.')); }; document.head.appendChild(s); });
    return MESIN;
  }

  /* ---------- tampilan ---------- */
  function gaya() {
    if (document.getElementById('dsaGaya')) return; var st = document.createElement('style'); st.id = 'dsaGaya';
    st.textContent = '.dsaLapis .ksnIsi{padding-bottom:44px;overflow-x:hidden}.dsaLapis .ksnIsi>*{max-width:760px;margin-left:auto;margin-right:auto}.dsaLapis .kartu{min-width:0;box-sizing:border-box}.dsaLapis .isian{box-sizing:border-box;min-width:0}'
      + '.dsaPil{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.dsaPil button{flex:1 1 22%;min-width:0;min-height:46px;padding:0 8px;border-radius:12px;background:var(--panel2);border:1px solid var(--garis);font-weight:800;color:var(--redup);overflow-wrap:anywhere}.dsaPil button.on{background:var(--tint);color:var(--utama);border-color:var(--utama)}.dsaPil.dua button{flex:1 1 40%}'
      + '.dsaLink{background:none;color:var(--utama);font-weight:800;min-height:44px;padding:0 2px;font-size:14px;text-align:left}.dsaSlot{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}.dsaSlot label{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:132px;border:2px dashed var(--garis);border-radius:14px;padding:6px;cursor:pointer;overflow:hidden;font-weight:800;font-size:13.5px}.dsaSlot label.ada{border-style:solid;border-color:var(--tHijau)}.dsaSlot small{color:var(--redup);font-weight:600;font-size:11.5px}.dsaSlot img{width:100%;height:84px;object-fit:cover;border-radius:9px;margin-bottom:5px}.dsaSlot input{position:absolute;opacity:0;width:1px;height:1px}'
      + '.dsaInfo{border-radius:12px;padding:10px 12px;margin:10px 0;font-size:13.5px;line-height:1.5;background:var(--panel2);border-left:4px solid var(--tHijau)}.dsaInfo.ragu{border-left-color:var(--tKuning)}.dsaKol{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0 10px}.dsaKol .r .isian{border-color:var(--tKuning)}.dsaKol .ky{color:var(--tKuning);font-weight:800}.dsaKol label.lb{min-height:17px}.dsaLapis select.isian{font-family:inherit;text-overflow:ellipsis}.dsaLapis .dsaBr{margin-top:8px;border-color:var(--utama)}.dsaKap{text-transform:uppercase}.dsaKap::placeholder{text-transform:none}'
      + '.dsaKosong{text-align:center;padding:26px 12px;color:var(--redup)}.dsaTb{display:flex;gap:8px;margin-top:12px}.dsaTb button{flex:1;margin:0;min-width:0}.dsaIt{padding:12px 2px;line-height:1.5;overflow-wrap:anywhere}.dsaIt+.dsaIt{border-top:1px solid var(--garis)}.dsaIt .at{display:flex;justify-content:space-between;gap:10px;font-weight:900;font-size:15px}.dsaIt small{display:block;color:var(--redup);font-size:12.5px}';
    document.head.appendChild(st);
  }
  function pil(aksi, nilai, teks, on) { return '<button type="button" data-d="' + aksi + ':' + esc(nilai) + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + !!on + '">' + esc(teks) + '</button>'; }
  function tab() { return '<div class="dsaPil dua">' + pil('hal', 'foto', 'Foto DO', HAL === 'foto') + pil('hal', 'riwayat', 'DO terakhir', HAL === 'riwayat') + '</div>'; }
  function isian(k, lab, at, kls) { return '<label class="lb" for="dsa_' + k + '">' + lab + '</label><input class="isian ' + (kls || '') + '" id="dsa_' + k + '" data-n="' + k + '" autocomplete="off" value="' + esc(N[k] || '') + '" ' + at + '>'; }
  /* dropdown (Reza 12 Des: "mana lagi kiranya bisa kamu dropdown dan mengurangi ketik2"): lambung, driver, keterangan. Nomor, jam, dan berat tetap dari foto. */
  var KET = ['DRIVER PENGGANTI', 'KERTAS BURAM / RUSAK', 'KERTAS TIDAK LENGKAP', 'DO SUSULAN'];
  function unik(L) { var a = {}; return L.filter(function (x) { if (!x || a[x]) return false; a[x] = 1; return true; }); }
  function pilihan(k) {
    if (k === 'ket') return KET; var U = D.unit.filter(function (u) { return u.per === S.subcon; }); if (k === 'lambung') return U.map(function (u) { return u.lambung; });
    return unik(U.map(function (u) { return u.driver; }).concat(D.riwayat.filter(function (o) { return o.per === S.subcon; }).map(function (o) { return String(o.driver || '').toUpperCase(); }))).sort();
  }
  function nilai(k) { return k === 'ket' ? S.ket : S.isi[k] || ''; }
  function setel(k, v) { if (k === 'ket') S.ket = v; else S.isi[k] = v; }
  function pilih(k) {
    var L = pilihan(k), b = !!S.baru[k], v = nilai(k), V = v.toUpperCase(); if (v && !b && L.indexOf(V) < 0) L = L.concat([V]);
    return '<select class="isian" id="dsa_p_' + k + '" data-p="' + k + '" aria-label="' + (LABEL[k] || 'Keterangan') + '"><option value="">' + (k === 'ket' ? 'Tanpa keterangan' : k === 'driver' ? 'Pilih driver' : 'Pilih unit') + '</option>' + L.map(function (x) { return '<option value="' + esc(x) + '"' + (!b && x === V ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '<option value="+"' + (b ? ' selected' : '') + '>+ ' + (k === 'lambung' ? 'Unit baru…' : 'Tambah baru…') + '</option></select>'
      + (b ? '<input class="isian dsaKap dsaBr" id="dsa_' + k + '" ' + (k === 'ket' ? 'data-ket' : 'data-i="' + k + '"') + ' maxlength="' + (k === 'ket' ? 120 : 60) + '" autocomplete="off" placeholder="' + (k === 'ket' ? 'Tulis keterangan' : 'Nama driver baru') + '" value="' + esc(v) + '">' : '');
  }
  function ganti(k, v) {
    if (k === 'lambung' && v === '+') { HAL = 'unitBaru'; N = {}; lapis(); return; }
    var sopir = function (l) { return (D.unit.filter(function (u) { return u.lambung === l; })[0] || {}).driver || ''; }, lama = S.isi.lambung;
    S.baru[k] = v === '+'; setel(k, v === '+' ? '' : v);
    /* ganti unit -> driver unit itu ikut, kecuali drivernya memang sudah dipilih lain */
    if (k === 'lambung' && !S.baru.driver && (!S.isi.driver || S.isi.driver === sopir(lama))) S.isi.driver = sopir(v);
    lapis(); var t = document.getElementById((S.baru[k] ? 'dsa_' : 'dsa_p_') + k); if (t) t.focus();
  }
  function isiFoto() {
    var u = D.unit.filter(function (x) { return x.per === S.subcon; }), ada = URUT.filter(function (j) { return S.foto[j]; }).length, baca = sibuk === 'baca';
    var h = tab() + '<div class="kartu"><b>1. Subcon dan unit</b><div class="dsaPil">' + D.subcon.map(function (s) { return pil('subcon', s.kode, s.kode, s.kode === S.subcon); }).join('') + '</div>'
      + (S.subcon ? '<select class="isian" id="dsaUnit" aria-label="Unit"><option value="">' + (u.length ? 'Unit dibaca dari foto' : 'Belum ada unit ' + esc(S.subcon)) + '</option>' + u.map(function (x) { return '<option value="' + esc(x.lambung) + '"' + (x.lambung === S.unit ? ' selected' : '') + '>' + esc(x.lambung + ' · ' + (x.driver || x.nopol || '-')) + '</option>'; }).join('') + '</select>' : '<div class="kecil">Pilih subcon dulu. DO unit CPS tidak difoto di sini, masuk sendiri dari GASPOL.</div>')
      + '<div class="dsaTb"><button type="button" class="dsaLink" data-d="hal:subconBaru">+ Subcon baru</button>' + (S.subcon ? '<button type="button" class="dsaLink" data-d="hal:unitBaru">+ Unit baru ' + esc(S.subcon) + '</button>' : '') + '</div></div>';
    h += '<div class="kartu"><b>2. Foto 3 kertas DO</b><div class="dsaSlot">' + URUT.map(function (j) { return '<label class="' + (S.foto[j] ? 'ada' : '') + '">' + (S.foto[j] ? '<img alt="Foto ' + NAMA[j][0] + '" src="' + S.foto[j] + '">' : '') + NAMA[j][0] + '<small>' + (S.foto[j] ? 'ketuk untuk ganti' : NAMA[j][1]) + '</small><input type="file" accept="image/*" data-foto="' + j + '"' + (sibuk ? ' disabled' : '') + '></label>'; }).join('') + '</div>'
      + '<button type="button" class="' + (S.hasil && !S.basi ? 'tKecil' : 'tUtama') + '" data-d="baca" style="width:100%;margin-top:14px"' + (sibuk || !ada || !S.subcon ? ' disabled' : '') + '>' + (baca ? 'Membaca foto…' : S.hasil ? 'Baca ulang' : 'Baca otomatis') + '</button>'
      + '<div class="kecil" id="dsaProg" role="status" style="margin-top:8px">' + esc(baca ? prog : S.basi ? 'Foto diganti. Tekan Baca ulang atau cek isiannya.' : '') + '</div>'
      + (baca ? '<button type="button" class="dsaLink" data-d="manual">Berhenti membaca, isi sendiri</button>' : ada && S.subcon && !S.hasil ? '<button type="button" class="dsaLink" data-d="manual">Isi sendiri tanpa baca otomatis</button>' : '') + '</div>';
    if (S.hasil) {
      var H = S.hasil, r = H.ragu || [], dobel = H.kolom.dobel;
      h += '<div class="kartu" id="dsaHasil"><b>3. Cek isian</b><div class="dsaInfo' + (r.length ? ' ragu' : '') + '">' + (H.sendiri ? 'Ketik dari kertas.' : r.length ? '<b>' + r.length + ' kolom perlu dicek</b> (bertanda kuning). Ketik dari kertas.' : '<b>Semua kolom terbaca.</b> Cek sekilas lalu simpan.') + (H.catatan || []).map(function (c) { return '<br>' + esc(c); }).join('') + (dobel ? '<br>Nomor ini sudah ada di database (' + esc(dobel.nilai) + '). Foto dan kolom kosong dilengkapi, data lama tidak ditimpa.' : '') + '</div><div class="dsaKol">'
        + KOLOM.map(function (k) { var rg = r.indexOf(k) > -1, tipe = k === 'tanggal' || k === 'tglIsp' ? 'date' : /^jam/.test(k) ? 'time' : 'text'; return '<div class="' + (rg && !H.sendiri ? 'r' : '') + '"><label class="lb" for="dsa_' + (k === 'lambung' || k === 'driver' ? 'p_' : '') + k + '">' + LABEL[k] + (rg && !H.sendiri ? ' <span class="ky">cek</span>' : '') + '</label>' + (k === 'lambung' || k === 'driver' ? pilih(k) : '<input class="isian dsaKap" id="dsa_' + k + '" data-i="' + k + '" type="' + tipe + '"' + (/bruto|tara|netto/.test(k) ? ' inputmode="numeric"' : '') + ' maxlength="60" autocomplete="off" value="' + esc(S.isi[k] || '') + '">') + '</div>'; }).join('')
        + '</div><label class="lb" for="dsa_p_ket">Keterangan (opsional)</label>' + pilih('ket')
        + (S.kosongOk ? '<div class="dsaInfo ragu">Masih kosong: ' + esc(S.kosongOk) + '. Kalau memang tidak ada di kertas, tekan <b>Simpan DO</b> sekali lagi.</div>' : '')
        + '<button type="button" class="tUtama" data-d="simpan"' + (sibuk ? ' disabled' : '') + '>' + (sibuk === 'simpan' ? 'Menyimpan…' : 'Simpan DO') + '</button></div>';
    }
    return h;
  }
  function isiRiwayat() {
    return tab() + '<div class="kartu"><b>30 DO subcon terakhir</b>' + (D.riwayat.length ? D.riwayat.map(function (o) { return '<div class="dsaIt"><div class="at"><span>' + esc(o.sbl || o.idDo) + '</span><span>' + (o.ton ? esc(o.ton) + ' t' : '-') + '</span></div><small>' + esc(tgl(o.tanggal) + (o.jam ? ' ' + o.jam : '') + ' · ' + o.lambung + ' · ' + o.per + (o.driver ? ' · ' + o.driver : '')) + '</small><small>' + esc([o.cek, o.dok, o.manual ? 'diketik: ' + o.manual : ''].filter(String).join(' · ')) + '</small></div>'; }).join('') : '<div class="dsaKosong">Belum ada DO subcon.</div>') + '</div>';
  }
  function isiBaru() {
    var sub = HAL === 'subconBaru';
    return '<div class="kartu">' + (sub ? isian('kode', 'Kode subcon', 'maxlength="12" placeholder="mis. SLT"', 'dsaKap') + isian('nama', 'Nama perusahaan', 'maxlength="60"', 'dsaKap') + isian('ket', 'Keterangan (opsional)', 'maxlength="80"')
      : '<div class="kecil">Unit baru untuk subcon <b>' + esc(S.subcon) + '</b></div>' + isian('lambung', 'No. lambung (4 angka)', 'inputmode="numeric" maxlength="4" placeholder="mis. 2207"') + isian('nopol', 'No. polisi', 'maxlength="15"', 'dsaKap') + isian('driver', 'Nama driver', 'maxlength="60"', 'dsaKap'))
      + '<button type="button" class="tUtama" data-d="tambah"' + (sibuk ? ' disabled' : '') + '>' + (sibuk ? 'Menyimpan…' : 'Simpan') + '</button></div>';
  }
  function lapis() {
    if (!el) return; var g = el.querySelector('.ksnIsi'), y = g && el._hal === HAL ? g.scrollTop : 0;
    var isi = D ? (HAL === 'foto' ? isiFoto() : HAL === 'riwayat' ? isiRiwayat() : isiBaru()) : memuat ? '<div class="kartu dsaKosong"><span class="putar"></span> Memuat…</div>' : '<div class="kartu dsaKosong">' + esc(galat) + '<div class="dsaTb"><button type="button" class="tKecil" data-d="ulang">Coba lagi</button><button type="button" class="tKecil" data-d="web">Buka versi web</button></div></div>';
    el._hal = HAL; el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-d="mundur" aria-label="Kembali">‹</button><div class="nm">' + esc((D && D.pengguna) || 'MURATARA') + '<b>' + (HAL === 'subconBaru' ? 'Subcon baru' : HAL === 'unitBaru' ? 'Unit baru' : 'DO Subcon') + '</b></div></div><div class="ksnIsi">' + isi + '</div>';
    el.querySelector('.ksnIsi').scrollTop = y;
  }

  /* ---------- aksi ---------- */
  function keHasil(h) {
    S.hasil = h; S.basi = false; S.kosongOk = ''; var lb = h.kolom.lambung; h.ragu = h.ragu || [];
    if (S.unit && (!lb || !lb.nilai || lb.yakin < 0.6)) { h.kolom.lambung = { nilai: S.unit, yakin: 1 }; h.ragu = h.ragu.filter(function (k) { return k !== 'lambung'; }); }
    S.baru = {}; S.isi = {}; KOLOM.forEach(function (k) { S.isi[k] = String((h.kolom[k] || {}).nilai || '').replace(/\?/g, ''); });
    sibuk = ''; prog = ''; lapis(); var t = document.getElementById('dsaHasil'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start' });
  }
  function baca() {
    if (sibuk) return; var g = GEN, no = ++NOBACA, hidup = function () { return g === GEN && no === NOBACA; }, kenal = {}, SC = null, unitPilih = S.unit, sub = S.subcon, file = {}; URUT.forEach(function (j) { file[j] = S.file[j]; });
    sibuk = 'baca'; prog = 'Menyiapkan pembaca foto…'; lapis();
    var kon = function () { return { unit: D.unit.filter(function (u) { return u.per === sub || !unitPilih; }), hariIni: D.hariIni, cariDo: function (j, v) { return kenal[j + '|' + String(v).replace(/\D/g, '').replace(j === 'PSU' ? /^0+/ : /^$/, '')] || null; } }; };
    mesin().then(function (m) { SC = m; return SC.bacaTiga(file, { kon: kon(), ocrServer: function (d) { return hidup() ? panggil('doSubconOcr', { foto: d }, 60000).then(function (r) { return r.teks || ''; }) : Promise.resolve(''); }, prog: function (t) { if (!hidup()) throw new Error('Dihentikan'); prog = t; var e = document.getElementById('dsaProg'); if (e) e.textContent = t; } }); }).then(function (h) {
      if (!hidup()) return null;
      var q = [['SBL', h.kolom.sbl], ['PSU', h.kolom.psu], ['ISP', h.kolom.isp]].filter(function (x) { return x[1] && x[1].nilai && !/\?/.test(x[1].nilai); }).map(function (x) { return { jenis: x[0], nilai: x[1].nilai }; });
      /* nomor yang terbaca dicari di DATABASE DO (dobel / rekap) lalu dicocokkan ulang */
      return (q.length ? panggil('doSubconCari', { daftar: q }).then(function (r) { kenal = r.hasil || {}; }, function () { /* tanpa cek dobel; server tetap menolak dobel */ }) : Promise.resolve()).then(function () { var p = h.perKertas || {}, a = {}; URUT.forEach(function (j) { a[j] = p[j] && p[j].kolom; }); var c = SC.cocokkan(a, kon()); if (!URUT.some(function (j) { return p[j] && p[j].teks && p[j].teks.length; })) c.catatan.push('Tidak ada tulisan yang terbaca. Cek internet atau foto lebih dekat.'); return c; });
    }).then(function (h) { if (h && hidup()) keHasil(h); }, function (e) { if (!hidup()) return; roti((e && e.message) || 'Foto belum bisa dibaca.'); keHasil({ kolom: {}, ragu: KOLOM.slice(), catatan: ['Foto belum bisa dibaca otomatis.'], sendiri: true }); });
  }
  function simpan() {
    if (sibuk) return; var g = GEN, isi = {}, manual = [], kosong = [];
    KOLOM.forEach(function (k) { var v = String(S.isi[k] || '').trim().toUpperCase(); isi[k] = v; if (v && v !== String((S.hasil.kolom[k] || {}).nilai || '').toUpperCase()) manual.push(k); if (!v) kosong.push(LABEL[k]); });
    if (!isi.sbl && !isi.psu && !isi.isp) return roti('Isi minimal satu nomor: SBL, PSU, atau ISP.');
    var kt = kosong.join(', '); if (kt && S.kosongOk !== kt) { S.kosongOk = kt; lapis(); return; }
    var p = { subcon: S.subcon, lambung: isi.lambung || S.unit, foto: S.foto, isi: isi, manual: manual, ket: S.ket.toUpperCase() };
    var cap = JSON.stringify(p); if (S._cap !== cap) { S._cap = cap; S._kirim = acak(16); } p.kirim = S._kirim;
    sibuk = 'simpan'; lapis();
    panggil('doSubconSimpan', p, 120000).then(function (r) { if (g !== GEN) return; sibuk = ''; D.riwayat = r.riwayat || D.riwayat; ulang(S.subcon); HAL = 'riwayat'; lapis(); roti('Tersimpan ' + r.idDo + (r.baru ? '' : ' (melengkapi data lama)') + (r.beda && r.beda.length ? '. Beda dengan data lama, tidak ditimpa: ' + r.beda.join('; ') : '')); },
      function (e) { if (g !== GEN) return; sibuk = ''; roti(e.tolak ? e.message : 'Sinyal putus, belum pasti tersimpan. Tekan Simpan DO lagi; tidak akan tercatat dobel.'); lapis(); });
  }
  function tambah() {
    if (sibuk) return; var g = GEN, sub = HAL === 'subconBaru', kode = String(N.kode || '').toUpperCase().replace(/[^A-Z0-9-]/g, ''); if (sub && kode.length < 2) return roti('Kode subcon minimal 2 huruf.'); if (!sub && !/^\d{4}$/.test(String(N.lambung || '').trim())) return roti('No. lambung harus 4 angka.');
    sibuk = 'tambah'; lapis();
    panggil(sub ? 'doSubconTambah' : 'doSubconUnitTambah', sub ? { kode: kode, nama: N.nama, ket: N.ket } : { subcon: S.subcon, lambung: N.lambung, nopol: N.nopol, driver: N.driver }).then(function (r) {
      if (g !== GEN) return; sibuk = ''; if (sub) { D.subcon = r.subcon; S.subcon = kode; S.unit = ''; } else { D.unit = r.unit; S.unit = 'WHL ' + N.lambung.trim(); if (S.hasil) { S.isi.lambung = S.unit; if (!S.isi.driver) S.isi.driver = String(N.driver || '').toUpperCase().trim(); } } N = {}; HAL = 'foto'; lapis(); roti('Tersimpan.');
    }, function (e) { if (g !== GEN) return; sibuk = ''; roti(e.message || 'Gagal menyimpan.'); lapis(); });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-d]'); if (!b) return; var s = b.getAttribute('data-d'), i = s.indexOf(':'), a = i < 0 ? s : s.slice(0, i), n = i < 0 ? '' : s.slice(i + 1);
    if (a === 'mundur') { if (sibuk && sibuk !== 'baca') return roti('Tunggu, masih menyimpan.'); if (HAL !== 'foto') { HAL = 'foto'; lapis(); } else tutup(); return; }
    if (a === 'ulang') return muat(); if (a === 'web') { if (CTX.lengkap) CTX.lengkap((window.WHL_KONFIG || {}).INPUTDO + '?mode=dosubcon'); return; }
    if (a === 'manual') { NOBACA++; sibuk = ''; return keHasil({ kolom: {}, ragu: KOLOM.slice(), catatan: [], sendiri: true }); }
    if (a === 'baca') return baca(); if (a === 'simpan') return simpan(); if (a === 'tambah') return tambah();
    if (sibuk) return roti('Tunggu sebentar, masih ' + (sibuk === 'baca' ? 'membaca foto.' : 'menyimpan.'));
    if (a === 'hal') { HAL = n; N = {}; } else if (a === 'subcon' && n !== S.subcon) { S.subcon = n; S.unit = ''; } lapis();
  }
  function ketik(ev) { var t = ev.target, k; if (!t.getAttribute) return; if ((k = t.getAttribute('data-i'))) { S.isi[k] = t.value; } else if ((k = t.getAttribute('data-n'))) N[k] = t.value; else if (t.hasAttribute('data-ket')) S.ket = t.value; }
  function ubah(ev) {
    var t = ev.target; ketik(ev); if (t.hasAttribute('data-p')) return ganti(t.getAttribute('data-p'), t.value);
    if (t.id === 'dsaUnit') { S.unit = t.value; if (S.hasil && t.value && !S.isi.lambung) ganti('lambung', t.value); return; }
    var j = t.getAttribute('data-foto'), f = j && t.files && t.files[0], g = GEN, X = S; if (!f) return; roti('Menyiapkan foto…');
    mesin().then(function (m) { return m.kecilkan(f); }).then(function (d) { if (g !== GEN || X !== S) return; S.file[j] = f; S.foto[j] = d; if (S.hasil) S.basi = true; lapis(); }, function (e) { roti((e && e.message) || 'Foto tidak bisa dibuka.'); });
  }
  function tutup() { if (!el) return false; if (sibuk === 'baca') { NOBACA++; sibuk = ''; } var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function bersih() { GEN++; TOKEN = ''; SIAPA = ''; D = null; N = {}; galat = ''; HAL = 'foto'; sibuk = ''; memuat = false; ulang(''); }
  function buka(ctx) {
    CTX = ctx || CTX; var k = akun(sesi()); if (k !== SIAPA || !S) { bersih(); SIAPA = k; }
    if (!sibuk) HAL = 'foto';
    if (!el) {
      gaya(); var d = el = document.createElement('div'); el.className = 'lapis ksnLapis dsaLapis'; document.body.appendChild(el); requestAnimationFrame(function () { d.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ubah);
    }
    if (sibuk) lapis(); else muat();
  }
  window.WHL_DOSUBCON = { buka: buka, tutup: tutup, lupakan: function () { tutup(); bersih(); } };
})();
