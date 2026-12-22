/* WHL App — RIWAYAT LEMBUR TIM PER BULAN (v3.71, lembur-tim-30nov, Hesti 30 Nov 2026; permintaan Pak Fanza).
 * Yang melihat: HRD (Adel) + semua yang berhak ACC lembur / konfirmasi lembur (Fanza, Reza, Puput, Rike) -> SELURUH karyawan.
 * Karyawan biasa tidak melihat tombolnya (lembur sendiri tetap di "Riwayat lembur per bulan", izin.js). Hak sebenarnya dicek server (LemburTim.gs lbtBoleh_).
 * Server: pusatLemburTim [token, 'cek' | 'yyyy-MM'] (baca saja). Fitur aktif kalau pusatPing memuat pusatLemburTim.
 * Data hanya di memori selama layar terbuka / sesi berjalan; tidak disimpan di HP.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {};
  var FN = 'pusatLemburTim';
  var CTX = null, lapisEl = null, DATA = null, galat = '', bulan = '', urutan = 0, layar = 'daftar', pilih = '', cari = '', urut = 'jam', yDaftar = 0;
  var CEK = { token: '', boleh: null, jalan: false };
  var NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var STL = { MENUNGGU: ['kuning', 'Menunggu ACC'], DISETUJUI: ['hijau', 'Disetujui'], DITOLAK: ['merah', 'Ditolak'], DICABUT: ['merah', 'Dicabut'], KEDALUWARSA: ['abu', 'Kedaluwarsa'] };
  var SUMBER = { otomatis: 'otomatis (lewat jam pulang)', poskontrol: 'dari Pos Kontrol', pimpinan: 'dicatat pimpinan', 'manual-pimpinan': 'dicatat pimpinan', perpanjang: 'perpanjangan', app: 'dari app' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function aktif() { return !!(API && API.Pusat && API.Pusat.punya && API.Pusat.punya(FN)); }
  function tokenKini() { var S = sesi(); return (S && S.tokenPusat) || ''; }
  function panggil(arg, ms) { return API.Pusat.panggil(FN, [tokenKini(), arg], ms || 45000); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? +m[3] + ' ' + NB[+m[2] - 1].slice(0, 3) : String(t || ''); }
  function namaBulan(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? NB[+m[2] - 1] + ' ' + m[1] : String(p || ''); }
  function jamT(j) { return String(j == null ? '' : j).replace(':', '.'); }
  function angkaJam(n) { var v = Number(n) || 0; return (Math.round(v * 10) / 10).toLocaleString('id-ID'); }
  function inisial(n) { return String(n || '?').trim().split(/\s+/).filter(function (w) { return !/^(M|MUH|MUHAMMAD|MUHAMAD|MOH)$/i.test(w); }).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase() || '?'; }
  function getar() { if (R.getar) try { R.getar(); } catch (e) { /* */ } }

  /* ---------- hak (tampil tombol) ---------- */
  function hrd(S) { S = S || sesi(); return !!(S && S.user && S.user.peran === 'hrd'); }
  function cekLatar() { /* sekali per sesi: tanya server (tanpa baca sheet) apakah orang ini boleh; dipakai untuk konfirmator yang bukan penyetuju ACC */
    var t = tokenKini(); if (!t || CEK.jalan || (CEK.token === t && CEK.boleh !== null)) return;
    var c = CEK; c.jalan = true; c.token = t; /* bersih-bug-23des: jawaban hak akun lama tidak dipakai akun berikut */
    panggil('cek', 20000).then(function (h) { if (c !== CEK) return; CEK.jalan = false; CEK.boleh = !!(h && h.ok && h.boleh); if (CEK.boleh && CTX && CTX.perbarui) CTX.perbarui(); }, function () { c.jalan = false; c.boleh = null; c.token = ''; });
  }
  function boleh(L) {
    var S = sesi(); if (!S || !S.user || !aktif()) return false;
    if (CEK.token && CEK.token !== tokenKini()) { CEK.token = ''; CEK.boleh = null; DATA = null; }
    if (hrd(S) || (L && L.bolehAcc)) return true;
    if (S.user.peran === 'driver') return false;
    if (CEK.boleh === null) cekLatar();
    return CEK.boleh === true;
  }
  /** tombol di kartu Lembur (tab Kehadiran). L = WHL_LEMBUR.ringkas(). */
  function tombolKehadiran(ctx, L) {
    CTX = ctx || CTX; pasangKlik();
    var fb = window.WHL_LEMBURFOTO ? window.WHL_LEMBURFOTO.tombol(ctx) : ''; /* v3.83 lembur-export-1des: foto bukti lembur untuk SEMUA yang punya lembur ACC */
    fb = (window.WHL_LSD ? window.WHL_LSD.tombol(ctx) : '') + fb; /* v3.85 lembur-aju-sendiri-1des: ajukan lembur sendiri sesudah absen pulang */
    if (!boleh(L)) return fb;
    return '<div class="hdTombol" style="margin-top:8px"><button type="button" class="tKecil" data-lbt="buka">👥 Riwayat lembur tim</button></div>' + fb;
  }
  /** tombol di Ruang HRD (hrd.js). */
  function tombolHrd(ctx) {
    CTX = ctx || CTX; pasangKlik();
    if (!aktif()) return '';
    return '<div class="hrdBag"><h3>Lembur karyawan</h3><button type="button" class="hrdBr" data-lbt="buka"><span class="av">🕒</span><span class="tx"><b>Riwayat lembur tim</b><small>Semua karyawan per bulan · jam ACC & jam tercatat · ketuk nama untuk rincian</small></span><span class="hrdCp b">Lihat</span></button></div>';
  }

  /* ---------- gaya ---------- */
  function gaya() {
    if (document.getElementById('lbtGaya')) return;
    var st = document.createElement('style'); st.id = 'lbtGaya';
    st.textContent = [
      '.lbtLapis .ksnIsi{padding-bottom:40px}',
      '.lbtBulan{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}.lbtBulan b{font-size:16px;text-align:center}',
      '.lbtBulan button{min-width:46px;min-height:44px;border-radius:12px;background:var(--panel2);border:1px solid var(--garis);font-size:20px;font-weight:900;color:var(--utama)}.lbtBulan button:disabled{opacity:.35}',
      '.lbtRk{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 8px}',
      '.lbtRk div{background:var(--panel);border:1px solid var(--garis);border-radius:14px;padding:9px 6px;text-align:center;min-width:0}',
      '.lbtRk small{display:block;font-size:11px;color:var(--redup);font-weight:700}.lbtRk b{display:block;font-size:19px;font-weight:900;font-variant-numeric:tabular-nums;margin-top:2px}',
      '.lbtRk .h b{color:var(--hijau)}.lbtRk .m b{color:var(--merah)}.lbtRk .k b{color:var(--tKuning,var(--kuning))}',
      '.lbtKet{font-size:12px;color:var(--redup);line-height:1.5;margin:4px 3px 12px}',
      '.lbtCari input{width:100%;box-sizing:border-box;font-size:16px;min-height:46px;padding:11px 14px;border-radius:14px;margin:0 0 8px}',
      '.lbtSeg{display:flex;gap:4px;background:var(--panel2);border-radius:999px;padding:3px;margin-bottom:8px}.lbtSeg button{flex:1;font-size:12.5px;font-weight:800;padding:8px 4px;border-radius:999px;color:var(--redup);min-height:38px}',
      '.lbtSeg button.on{background:var(--panel);color:var(--teks);box-shadow:var(--bayang)}',
      '.lbtJml{font-size:12px;color:var(--redup);margin:0 2px 8px}',
      '.lbtBr{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:var(--panel);border:1px solid var(--garis);border-radius:14px;padding:10px 12px;margin-bottom:7px;color:var(--teks);min-width:0}',
      '.lbtBr .av{flex:none;width:38px;height:38px;border-radius:50%;background:var(--panel2);display:flex;align-items:center;justify-content:center;font-weight:900;font-size:13px;color:var(--redup)}',
      '.lbtBr .tx{flex:1;min-width:0}.lbtBr .tx b{display:block;font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lbtBr .tx small{display:block;font-size:11.5px;color:var(--redup);line-height:1.45;overflow-wrap:anywhere}',
      '.lbtBr .kn{flex:none;text-align:right;font-size:17px;font-weight:900;font-variant-numeric:tabular-nums;line-height:1.1}.lbtBr .kn small{display:block;font-size:10.5px;font-weight:700;color:var(--redup)}',
      '.lbtCp{display:inline-block;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:999px;background:var(--panel2);color:var(--redup);margin:3px 3px 0 0;white-space:nowrap}',
      '.lbtCp.m{background:rgba(220,76,76,.14);color:var(--merah)}.lbtCp.k{background:rgba(224,161,0,.16);color:var(--tKuning,var(--kuning))}.lbtCp.h{background:rgba(31,174,105,.14);color:var(--hijau)}',
      '.lbtKepala{display:flex;gap:12px;align-items:center;background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:12px 14px;margin-bottom:10px}',
      '.lbtKepala .av{width:52px;height:52px;border-radius:50%;background:var(--panel2);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:900;color:var(--redup);flex:none}',
      '.lbtKepala b{display:block;font-size:16px;font-weight:900;line-height:1.25}.lbtKepala small{display:block;color:var(--redup);font-size:12.5px;margin-top:2px}',
      '.lbtKartu{padding:11px 2px}.lbtKartu + .lbtKartu{border-top:1px solid var(--garis)}',
      '.lbtAtas{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}.lbtAtas b{font-size:14px;line-height:1.35}',
      '.lbtKecil{font-size:12.5px;color:var(--redup);line-height:1.55;margin-top:2px}.lbtKecil b{color:var(--teks)}.lbtTolak{color:var(--tMerah,var(--merah));font-weight:700}',
      '.lbtKosong{text-align:center;padding:22px 12px;color:var(--redup);font-size:13.5px;line-height:1.5}',
      '.lbtRk4{grid-template-columns:repeat(4,1fr)}.lbtRk4 b{font-size:17px}',
      '.lbtPot{display:inline-block;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:999px;background:rgba(224,161,0,.16);color:var(--tKuning,var(--kuning));margin-top:3px}',
      '.lbcRing{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}.lbcRing span{font-size:12px;font-weight:800;padding:5px 10px;border-radius:999px;background:var(--panel2)}',
      '.lbcHari{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:12px 13px;margin-bottom:10px}.lbcHari.cocok{border-left:5px solid var(--hijau)}.lbcHari.sebagian{border-left:5px solid var(--kuning)}.lbcHari.tidak{border-left:5px solid var(--merah)}',
      '.lbcAtas{display:flex;justify-content:space-between;gap:8px;align-items:center}.lbcAtas b{font-size:15px}.lbcTd{font-size:12px;font-weight:900;padding:3px 9px;border-radius:999px;white-space:nowrap}',
      '.lbcTd.cocok{background:rgba(31,174,105,.15);color:var(--hijau)}.lbcTd.sebagian{background:rgba(224,161,0,.18);color:var(--tKuning,var(--kuning))}.lbcTd.tidak{background:rgba(220,76,76,.15);color:var(--merah)}.lbcTd.tanpaJam{background:var(--panel2);color:var(--redup)}',
      '.lbcBag{font-size:11px;font-weight:900;color:var(--redup);letter-spacing:.04em;margin:10px 0 3px;text-transform:uppercase}.lbcBr{font-size:12.8px;line-height:1.5;padding:3px 0}.lbcBr b{color:var(--teks)}.lbcBr small{color:var(--redup)}',
      '.lbcKerja{font-size:12.5px;line-height:1.45;padding:5px 8px;border-radius:10px;background:var(--panel2);margin-top:4px}.lbcCat{font-size:12px;color:var(--tMerah,var(--merah));font-weight:700;margin-top:6px;line-height:1.45}',
      '.lbtMuat{display:flex;align-items:center;gap:10px;color:var(--redup);font-size:13px;padding:22px 6px}.lbtMuat i{width:18px;height:18px;border-radius:50%;border:3px solid var(--garis);border-top-color:var(--utama);animation:lbtPutar 1s linear infinite;flex:none}@keyframes lbtPutar{to{transform:rotate(360deg)}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  function judul() { return layar === 'orang' ? 'Rincian lembur' : 'Riwayat lembur tim'; }
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis lbtLapis'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('input', ketik);
    }
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-i="kembali" aria-label="Kembali">‹</button><div class="nm">Kehadiran<b>' + judul() + '</b></div></div><div class="ksnIsi">' + (layar === 'orang' ? isiOrang() : isiDaftar()) + '</div>';
    var g = lapisEl.querySelector('.ksnIsi'); if (g) g.scrollTop = layar === 'daftar' ? yDaftar : 0;
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); }

  function navBulan() {
    var ada = (DATA.bulanAda && DATA.bulanAda.length ? DATA.bulanAda.slice() : [DATA.bulan]).sort().reverse(), i = ada.indexOf(DATA.bulan);
    var lama = i >= 0 && i < ada.length - 1 ? ada[i + 1] : '', baru = i > 0 ? ada[i - 1] : '';
    return '<div class="lbtBulan"><button type="button" data-i="' + (lama ? 'bln:' + esc(lama) : 'x') + '"' + (lama ? '' : ' disabled') + ' aria-label="Bulan sebelumnya">‹</button><b>' + esc(DATA.namaBulan || namaBulan(DATA.bulan)) + '</b><button type="button" data-i="' + (baru ? 'bln:' + esc(baru) : 'x') + '"' + (baru ? '' : ' disabled') + ' aria-label="Bulan berikutnya">›</button></div>';
  }
  function saring() {
    var q = cari.trim().toUpperCase(), L = (DATA.orang || []).filter(function (o) { return !q || (String(o.nama) + ' ' + o.jabatan + ' ' + o.nrp).toUpperCase().indexOf(q) >= 0; });
    L = L.slice();
    if (urut === 'nama') L.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    else if (urut === 'tunggu') L.sort(function (a, b) { return (b.menunggu - a.menunggu) || ((b.jamAcc + b.jamTercatat) - (a.jamAcc + a.jamTercatat)); });
    else L.sort(function (a, b) { return ((b.jamAcc + b.jamTercatat) - (a.jamAcc + a.jamTercatat)) || (b.ajuan - a.ajuan) || String(a.nama).localeCompare(String(b.nama)); });
    return L;
  }
  function barisOrang(o) {
    var cp = '<span class="lbtCp">' + o.ajuan + ' ajuan</span>' + (o.disetujui ? '<span class="lbtCp h">✓ ' + o.disetujui + '</span>' : '') + (o.ditolak ? '<span class="lbtCp m">✗ ' + o.ditolak + '</span>' : '') + (o.menunggu ? '<span class="lbtCp k">⏳ ' + o.menunggu + '</span>' : '');
    return '<button type="button" class="lbtBr" data-i="orang:' + esc(o.k) + '"><span class="av">' + esc(inisial(o.nama)) + '</span><span class="tx"><b>' + esc(o.nama) + '</b><small>' + esc(o.jabatan || '-') + '</small><small>' + cp + '</small></span>'
      + '<span class="kn">' + angkaJam(o.jamAcc) + ' j<small>ACC</small><small>' + angkaJam(o.jamTercatat) + ' j tercatat</small>' + (o.jamMinta ? '<small>' + angkaJam(o.jamMinta) + ' j diajukan</small>' : '') + (o.dipotong ? '<small class="lbtPot">' + (o.perJam ? 'per jam penuh' : '✂ maks ' + (o.maksJamHari || 5) + ' j/hari') + '</small>' : '') /* lembur-per-jam-17des */ + '</span></button>'; /* lembur-rinci-cek-3des */
  }
  function daftarHtml() {
    var L = saring();
    return '<div class="lbtJml">' + L.length + ' orang' + (cari ? ' cocok "' + esc(cari) + '"' : '') + '</div>' + (L.length ? L.map(barisOrang).join('') : '<div class="kartu lbtKosong">' + (cari ? 'Tidak ada nama yang cocok.' : 'Belum ada lembur di bulan ini.') + '</div>');
  }
  function isiDaftar() {
    if (galat && !DATA) return '<div class="kartu lbtKosong">' + esc(galat) + '<br><button type="button" class="tKecil" data-i="ulang" style="margin-top:10px">Coba lagi</button></div>';
    if (!DATA) return '<div class="lbtMuat"><i></i><span>Memuat lembur semua karyawan…</span></div>';
    var T = DATA.total || {};
    var h = navBulan() + (window.WHL_LEMBURFOTO ? window.WHL_LEMBURFOTO.tombolEkspor(DATA, CTX) /* fix-lembur-token-17des: dari Ruang HRD export tidak punya sesi -> token kosong -> 'Sesi habis' */ : '') /* v3.83 lembur-export-1des: tombol PDF + Excel bulan ini */
      + '<div class="lbtRk lbtRk4"><div><small>Orang lembur</small><b>' + (T.orang || 0) + '</b></div><div><small>Diajukan</small><b>' + angkaJam(T.jamMinta) + '</b></div><div><small>Jam ACC</small><b>' + angkaJam(T.jamAcc) + '</b></div><div><small>Tercatat</small><b>' + angkaJam(T.jamTercatat) + '</b></div></div>' /* lembur-rinci-cek-3des */
      + '<div class="lbtRk"><div class="h"><small>Disetujui</small><b>' + (T.disetujui || 0) + '</b></div><div class="m"><small>Ditolak</small><b>' + (T.ditolak || 0) + '</b></div><div class="k"><small>Menunggu</small><b>' + (T.menunggu || 0) + '</b></div></div>'
      + (T.ketMulai ? '<div class="lbtKet"><b>' + esc(T.ketMulai) + '.</b> Lembur sebelum tanggal itu tidak dihitung (data tetap tersimpan).</div>' : '') /* lembur-5jam-semua-3des */ + '<div class="lbtKet">Total ' + (T.ajuan || 0) + ' ajuan. Jam ACC = lembur yang di-ACC pimpinan. Jam tercatat = lembur nyata dari scan pulang yang sudah dikonfirmasi (mulai 1 Des dihitung lewat jam pulang + 1 jam).' + (DATA.dihitung ? ' Data jam ' + esc(DATA.dihitung) + '.' : '') + ' <b>Maks ' + maksHari() + ' jam per orang per hari</b>: lebih dari itu dihitung ' + maksHari() + ' jam (✂). Ketuk nama untuk rincian & cek pekerjaan.</div>' /* lembur-rinci-cek-3des */
      + '<div class="lbtCari"><input type="search" id="lbtCari" placeholder="Cari nama / jabatan…" autocomplete="off" value="' + esc(cari) + '"></div>'
      + '<div class="lbtSeg">' + [['jam', 'Jam terbanyak'], ['tunggu', 'Menunggu'], ['nama', 'Nama A–Z']].map(function (s) { return '<button type="button" data-i="urut:' + s[0] + '" class="' + (urut === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>'
      + '<div id="lbtDaftar">' + daftarHtml() + '</div>';
    return h;
  }
  /* ---------- lembur-rinci-cek-3des: rincian per tanggal + crosscheck pekerjaan (server pusatLemburTim 'rinci|yyyy-MM|NRP', baca saja) ---------- */
  var RINCI = {};
  var TANDA = { cocok: ['cocok', '✅ Cocok'], sebagian: ['sebagian', '⚠️ Sebagian'], tidak: ['tidak', '❌ Tidak ada bukti'], tanpaJam: ['tanpaJam', 'Tanpa jam'] };
  function maksHari() { var o = (DATA && DATA.orang || []).filter(function (x) { return x.maksJamHari; })[0]; return (o && o.maksJamHari) || 5; }
  function kunciRinci(o) { return (DATA && DATA.bulan) + '|' + (o && o.nrp); }
  function rinciUntuk(o) {
    if (!o || !o.nrp || !(o.ajuan || (o.tercatat || []).length)) return null;
    var k = kunciRinci(o); if (RINCI[k]) return RINCI[k];
    var P = RINCI; /* bersih-bug-23des */ RINCI[k] = { muat: true };
    panggil('rinci|' + DATA.bulan + '|' + o.nrp, 90000).then(function (h) { if (P !== RINCI) return; RINCI[k] = h && h.ok ? h : { galat: (h && h.pesan) || 'Rincian belum bisa dimuat.' }; if (lapisEl && layar === 'orang') lapis(); }, function (e) { if (P !== RINCI) return; RINCI[k] = { galat: (e && e.message) || 'Gagal memuat rincian.' }; if (lapisEl && layar === 'orang') lapis(); });
    return RINCI[k];
  }
  function hitT(asli, hit) { return hit > 0 ? angkaJam(hit) + ' j' : (asli > 0 ? '0 j, tidak dihitung (kurang dari 1 jam)' : '0 j'); } /* lembur-per-jam-17des */
  function potongHtml(o) {
    if (!o.dipotong) return '';
    var mk = o.maksJamHari || maksHari(), ada = function (x) { return x != null; };
    return '<div class="lbtKet"><span class="lbtPot">' + (o.perJam ? 'Per jam penuh · maks ' + mk + ' j/hari' : '✂ Maks ' + mk + ' j/hari') + '</span> ' + (o.perJam ? 'Lembur dihitung per jam penuh per hari (dibulatkan ke bawah, kurang dari 1 jam = 0). ' : '') + 'Jam asli: ACC ' + angkaJam(o.jamAccAsli) + ' j, tercatat ' + angkaJam(o.jamTercatatAsli) + ' j. Yang dihitung: ACC ' + angkaJam(o.jamAcc) + ' j, tercatat ' + angkaJam(o.jamTercatat) + ' j.'
      + (o.hariDipotong || []).map(function (d) { return '<br>' + esc(tgl(d.tanggal)) + ': ' + (ada(d.accDihitung) ? 'ACC ' + angkaJam(d.acc) + ' j → dihitung ' + hitT(d.acc, d.accDihitung) + ' ' : '') + (ada(d.tercatatDihitung) ? 'tercatat ' + angkaJam(d.tercatat) + ' j → dihitung ' + hitT(d.tercatat, d.tercatatDihitung) : ''); }).join('') + '</div>';
  }
  function rinciStatus(RC) {
    if (!RC) return '';
    if (RC.muat) return '<div class="lbtMuat"><i></i><span>Mencocokkan lembur dengan pekerjaan tercatat (Pos Kontrol, absen)…</span></div>';
    if (RC.galat) return '<div class="kartu lbtKosong">' + esc(RC.galat) + '</div>';
    return '';
  }
  function rinciHtml(RC) {
    var R0 = RC.ringkas || {}, h = '<h2 class="bagW">Rincian per tanggal & cek pekerjaan <span>' + (RC.hari || []).length + '</span></h2>'
      + '<div class="lbcRing"><span>✅ ' + (R0.cocok || 0) + ' cocok</span><span>⚠️ ' + (R0.sebagian || 0) + ' sebagian</span><span>❌ ' + (R0.tidak || 0) + ' tidak ada bukti</span></div>'
      + '<div class="lbtKet">' + (RC.perJam ? 'Lembur dihitung <b>per jam penuh</b> per hari (dibulatkan ke bawah, kurang dari 1 jam = 0). ' : '') + 'Lembur maks <b>' + (RC.maksJamHari || 5) + ' jam per hari</b> (lebih dari itu dihitung ' + (RC.maksJamHari || 5) + ' jam).' + ' Pekerjaan dicari di ' + esc(RC.sumber || 'tiket Pos Kontrol') + ' Nama dicari: ' + esc((RC.kata || []).join(' / ')) + '.</div>';
    (RC.hari || []).forEach(function (d) {
      var t = TANDA[d.tanda] || TANDA.tanpaJam;
      h += '<div class="lbcHari ' + t[0] + '"><div class="lbcAtas"><b>' + esc(tgl(d.tanggal)) + '</b><span class="lbcTd ' + t[0] + '">' + t[1] + (d.menitLembur ? ' ' + d.persen + '%' : '') + '</span></div>'
        + '<div class="lbcBr">Jam lembur <b>' + esc((d.jendela || []).join(', ') || '-') + '</b> · absen ' + esc(jamT(d.masuk) || '-') + '–' + esc(jamT(d.pulang) || '-') + (d.menitLembur ? ' · <small>' + d.menitKerja + ' dari ' + d.menitLembur + ' mnt ada pekerjaan</small>' : '') + '</div>'
        + '<div class="lbcBr">ACC <b>' + angkaJam(d.jamAcc) + ' j</b>' + (d.jamAccDihitung < d.jamAcc ? ' → dihitung <b>' + hitT(d.jamAcc, d.jamAccDihitung) + '</b>' : '') /* lembur-per-jam-17des */ + ' · tercatat <b>' + angkaJam(d.jamTercatat) + ' j</b>' + (d.jamTercatatDihitung < d.jamTercatat ? ' → dihitung <b>' + hitT(d.jamTercatat, d.jamTercatatDihitung) + '</b>' : '') + '</div>';
      if ((d.ajuan || []).length) { h += '<div class="lbcBag">Ajuan lembur</div>'; d.ajuan.forEach(function (a) { var w = STL[a.status] || ['abu', a.status || '-']; h += '<div class="lbcBr">' + esc(jamT(a.mulai) || '-') + '–' + esc(jamT(a.sampai) || '-') + ' · <b>' + angkaJam(a.jam) + ' j</b>' + (a.jamMinta ? ' <small>(minta ' + esc(a.jamMinta) + ')</small>' : '') + ' <em class="notaSt ' + w[0] + '">' + esc(w[1]) + '</em><br>Pekerjaan: <b>' + esc(a.alasan || '-') + '</b>' + (a.oleh ? ' · ' + esc(a.oleh) : '') + (a.alasanTolak ? '<br><span class="lbtTolak">Alasan tolak: ' + esc(a.alasanTolak) + '</span>' : '') + (a.foto ? '<br>📷 ' + (/^https:/.test(a.foto) ? '<a href="' + esc(a.foto) + '" target="_blank" rel="noopener">foto bukti</a>' : 'foto bukti ada') : '<br><small>📷 tanpa foto bukti</small>') + '</div>'; }); }
      if ((d.tercatat || []).length) { h += '<div class="lbcBag">Lembur tercatat (scan pulang)</div>'; d.tercatat.forEach(function (x) { h += '<div class="lbcBr">Jam pulang roster ' + esc(jamT(x.jamPulangRoster) || '-') + ', lembur mulai ' + esc(jamT(x.mulaiLembur) || '-') + ', scan pulang <b>' + esc(jamT(x.jamSelesai) || '-') + '</b> · <b>' + angkaJam(x.jamAsli) + ' j</b>' + (x.dihitung < x.jamAsli ? ' → dihitung <b>' + hitT(x.jamAsli, x.dihitung) + '</b>' : '') + ' <small>' + esc(x.status || '') + (x.oleh ? ' · ' + esc(x.oleh) : '') + '</small></div>'; }); }
      h += '<div class="lbcBag">Pekerjaan tercatat di jam lembur (' + (d.pekerjaan || []).length + ')</div>';
      h += (d.pekerjaan || []).length ? d.pekerjaan.map(function (k) { return '<div class="lbcKerja"><b>' + esc(jamT(k.jam)) + '</b> · ' + esc(k.lambung || '-') + ' · ' + esc(k.jenis || '') + ' <small>(' + esc(k.peran) + ', ' + esc(k.armada.toLowerCase()) + ')</small>' + (k.ket ? '<br>' + esc(k.ket) : '') + '</div>'; }).join('') : '<div class="lbcBr"><small>Tidak ada tiket Pos Kontrol atas nama ini di jam itu.</small></div>';
      if ((d.catatan || []).length) h += '<div class="lbcCat">' + d.catatan.map(esc).join('<br>') + '</div>';
      h += '</div>';
    });
    return h;
  }
  function isiOrang() {
    var o = (DATA && DATA.orang || []).filter(function (x) { return x.k === pilih; })[0];
    if (!o) { layar = 'daftar'; return isiDaftar(); }
    var h = '<div class="lbtKepala"><span class="av">' + esc(inisial(o.nama)) + '</span><span><b>' + esc(o.nama) + '</b><small>' + esc(o.jabatan || '-') + (o.nrp ? ' · ' + esc(o.nrp) : '') + '</small><small>' + esc(DATA.namaBulan || namaBulan(DATA.bulan)) + '</small></span></div>'
      + '<div class="lbtRk"><div><small>Jam ACC</small><b>' + angkaJam(o.jamAcc) + '</b></div><div><small>Jam tercatat</small><b>' + angkaJam(o.jamTercatat) + '</b></div><div><small>Ajuan</small><b>' + (o.ajuan || 0) + '</b></div></div>'
      + '<div class="lbtRk"><div class="h"><small>Disetujui</small><b>' + (o.disetujui || 0) + '</b></div><div class="m"><small>Ditolak</small><b>' + (o.ditolak || 0) + '</b></div><div class="k"><small>Menunggu</small><b>' + (o.menunggu || 0) + '</b></div></div>'
      + (o.jamMinta ? '<div class="lbtKet">Jam diminta: ' + angkaJam(o.jamMinta) + '.</div>' : '');
    h += potongHtml(o); var RC = rinciUntuk(o); if (RC && RC.ok) return h + rinciHtml(RC); h += rinciStatus(RC); /* lembur-rinci-cek-3des: rincian + crosscheck; daftar lama di bawah = cadangan */
    var L = o.list || [], T = o.tercatat || [];
    h += '<h2 class="bagW">Ajuan & ACC lembur <span>' + L.length + '</span></h2>';
    h += L.length ? '<div class="kartu">' + L.map(function (a) {
      var w = STL[a.status] || ['abu', a.status || '-'];
      return '<div class="lbtKartu"><div class="lbtAtas"><b>' + esc(tgl(a.tanggal)) + ' · ' + esc(jamT(a.mulai) || '-') + '–' + esc(jamT(a.sampai) || '-') + (a.jam ? ' <small class="lbtKecil">(' + esc(a.jam) + ' jam' + (a.jamMinta && String(a.jamMinta) !== String(a.jam) ? ', diminta ' + esc(a.jamMinta) : '') + ')</small>' : '') + '</b><em class="notaSt ' + w[0] + '">' + esc(w[1]) + '</em></div>'
        + '<div class="lbtKecil">Pekerjaan: <b>' + esc(a.alasan || '-') + '</b>' + (SUMBER[a.sumber] ? ' · ' + esc(SUMBER[a.sumber]) : '') + (a.oleh ? '<br>' + (a.status === 'DITOLAK' ? 'Ditolak' : 'ACC') + ' oleh <b>' + esc(a.oleh) + '</b> ' + esc(String(a.waktuPutus || '').slice(5).replace(/^(\d{2})-(\d{2})/, '$2/$1')) : '') + (a.alasanTolak ? '<br><span class="lbtTolak">Alasan: ' + esc(a.alasanTolak) + '</span>' : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="kartu lbtKosong">Tidak ada ajuan lembur bulan ini.</div>';
    h += '<h2 class="bagW">Lembur tercatat (scan pulang) <span>' + T.length + '</span></h2>';
    h += T.length ? '<div class="kartu">' + T.map(function (t) {
      var w = /SETUJU/i.test(t.status || '') ? ['hijau', t.status] : /TOLAK/i.test(t.status || '') ? ['merah', t.status] : ['kuning', t.status || '-'];
      return '<div class="lbtKartu"><div class="lbtAtas"><b>' + esc(tgl(t.tanggal)) + (t.shift ? ' · ' + esc(t.shift) : '') + '</b><em class="notaSt ' + w[0] + '">' + esc(w[1]) + '</em></div><div class="lbtKecil">Jam pulang roster ' + esc(jamT(t.jamPulangRoster) || '-') + ' · selesai <b>' + esc(jamT(t.jamSelesai) || '-') + '</b> · <b>' + esc(t.jam != null && t.jam !== '' ? angkaJam(t.jam) + ' jam' : (t.menit || 0) + ' mnt') + '</b>' + (t.oleh ? '<br>Dikonfirmasi ' + esc(t.oleh) : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="kartu lbtKosong">Tidak ada lembur tercatat dari scan pulang.</div>';
    return h;
  }

  function muat(bln) {
    bulan = bln || ''; DATA = null; galat = ''; layar = 'daftar'; yDaftar = 0; RINCI = {}; /* lembur-rinci-cek-3des */ lapis();
    var saya = ++urutan;
    panggil(bulan, 60000).then(function (h) {
      if (saya !== urutan) return;
      if (h && h.login === false) galat = 'Sesi habis. Keluar lalu masuk lagi.';
      else if (h && h.tolak) galat = h.pesan || 'Kamu tidak punya akses riwayat lembur tim.';
      else if (!h || !h.ok) galat = (h && h.pesan) || 'Riwayat lembur tim belum bisa dimuat.';
      else DATA = h;
      if (lapisEl) lapis();
    }, function (e) { if (saya !== urutan) return; galat = (e && e.message) || 'Gagal memuat. Cek internet lalu coba lagi.'; if (lapisEl) lapis(); });
  }
  function buka(ctx) {
    CTX = ctx || CTX;
    if (!aktif()) { roti('Riwayat lembur tim belum tersedia di server.'); return; }
    cari = ''; urut = 'jam'; muat('');
  }

  function klik(ev) {
    var b = ev.target.closest('[data-i]'); if (!b || !lapisEl || !lapisEl.contains(b)) return; var n = b.getAttribute('data-i');
    if (n === 'kembali') { if (layar === 'orang') { layar = 'daftar'; lapis(); return; } tutup(); return; }
    if (n === 'ulang') { muat(bulan); return; }
    if (n.indexOf('bln:') === 0) { getar(); muat(n.slice(4)); return; }
    if (n.indexOf('urut:') === 0) { urut = n.slice(5); getar(); var g = lapisEl.querySelector('.ksnIsi'); yDaftar = g ? g.scrollTop : 0; lapis(); return; }
    if (n.indexOf('orang:') === 0) { var g2 = lapisEl.querySelector('.ksnIsi'); yDaftar = g2 ? g2.scrollTop : 0; pilih = n.slice(6); layar = 'orang'; getar(); lapis(); return; }
  }
  function ketik(ev) {
    if (!ev.target || ev.target.id !== 'lbtCari') return;
    cari = ev.target.value || ''; var d = document.getElementById('lbtDaftar'); if (d) d.innerHTML = daftarHtml(); /* tanpa gambar ulang kotak cari: fokus & papan ketik tetap */
  }
  var klikTerpasang = false;
  function pasangKlik() {
    if (klikTerpasang) return; klikTerpasang = true;
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-lbt]') : null; if (!b) return;
      if (b.getAttribute('data-lbt') === 'buka') { getar(); buka(CTX); }
    });
  }
  function lupakan() { urutan++; RINCI = {}; cari = ''; pilih = ''; layar = 'daftar'; /* bersih-bug-23des */ if (window.WHL_LEMBURFOTO) window.WHL_LEMBURFOTO.lupakan(); /* lembur-export-1des */ DATA = null; galat = ''; CEK = { token: '', boleh: null, jalan: false }; tutup(); }

  window.WHL_LEMBURTIM = { aktif: aktif, boleh: boleh, tombolKehadiran: tombolKehadiran, tombolHrd: tombolHrd, buka: buka, lupakan: lupakan };
})();
