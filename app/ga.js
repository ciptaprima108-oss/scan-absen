/* WHL App — CEKLIS GA (ceklis-ga-hardi-11des, Sekar 11 Des 2026).
 * Reza: Pak Hardi (logistik, juga GA) punya ceklis harian / mingguan / bulanan + keperluan kantor (aqua, kopi, gula, gas, dll),
 *       tiap butir WAJIB foto bukti; pimpinan bisa lihat mana yang sudah / belum + fotonya. Ceklis Inventaris aset kantor ikut tampil.
 * Server: DASHBOARD CeklisGA.gs  pusatCeklisGa(token, aksi, data)  aksi hak|awal|tandai|foto|batal|riwayat|butirTambah|butirNonaktif.
 * Menu tampil: peran pimpinan/penuh langsung; staf lain sesudah cek ringan 'hak' (sekali per sesi) -> hanya pelaksana GA (Hardi).
 * Daftar butir datang dari sheet "Butir GA" (bisa diubah tanpa ubah kode).
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, FN = 'pusatCeklisGa';
  var KEL = [['HARIAN', 'Harian'], ['MINGGUAN', 'Mingguan'], ['BULANAN', 'Bulanan'], ['STOK', 'Keperluan']];
  var CTX = null, lapisEl = null, fotoEl = null, TAB = 'HARIAN', D = null, galat = '', memuat = false, HAK = {}, HAK_MUAT = {}, SIAPA = '';
  var F = null, sibuk = false, tolakYakin = '', nonaktifYakin = '', TAMBAH = null, RIW = {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(S) { return S && S.user ? String(S.user.nrp || S.user.id || S.idProfil || S.idKetik || '').toUpperCase() : ''; }
  function punya() { return !!(API && API.Pusat && API.Pusat.asli && API.Pusat.asli() && API.Pusat.punya(FN)); }
  function panggil(aksi, data, ms) { var S = sesi(); return API.Pusat.panggil(FN, [S && S.tokenPusat, aksi, data || null], ms || 45000); }
  function pimpinan(S) { return !!(S && S.user && (S.user.peran === 'pimpinan' || S.user.peran === 'penuh')); }
  function cekSiapa(S) { var k = akun(S); if (k !== SIAPA) { SIAPA = k; D = null; F = null; TAMBAH = null; RIW = {}; galat = ''; } }
  /* menu tampil? pimpinan langsung; staf lain (bukan driver) cek 'hak' ke server sekali per akun per sesi */
  function boleh(S) {
    S = S || sesi(); if (!S || !S.user || S.user.peran === 'driver' || S.user.peran === 'pantau' || !punya()) return false;
    if (pimpinan(S)) return true;
    var k = akun(S); if (HAK[k] != null) return HAK[k];
    cekHak(S).then(function (x) { if (x && CTX && CTX.perbarui) CTX.perbarui(); });
    return false;
  }
  function cekHak(S) {
    var k = akun(S); if (HAK[k] != null) return Promise.resolve(HAK[k]); if (!S.tokenPusat) return Promise.resolve(false);
    if (!HAK_MUAT[k]) HAK_MUAT[k] = API.Pusat.panggil(FN, [S.tokenPusat, 'hak', null], 25000).then(function (h) {
      if (h && h.ok) HAK[k] = !!(h.hak && (h.hak.pelaksana || h.hak.pimpinan)); else HAK_MUAT[k] = null; return !!HAK[k];
    }, function () { HAK_MUAT[k] = null; return false; });
    return HAK_MUAT[k];
  }
  function tanda() { if (!D || !D.ringkas || !D.hak || !D.hak.pelaksana || D.tgl !== D.hariIni) return 0; var r = D.ringkas, n = Math.max(0, (r.HARIAN.total || 0) - (r.HARIAN.selesai || 0)); ['MINGGUAN', 'BULANAN', 'STOK'].forEach(function (k) { n += (r[k].terlambat || 0) + (r[k].hariIni || 0); }); return n; }

  function tglID(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return t || '-'; var B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']; return (+m[3]) + ' ' + B[+m[2] - 1] + ' ' + m[1]; }
  function geser(t, n) { return new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  function judulPeriode(k) {
    if (!D) return ''; var t = D.tgl;
    if (k === 'HARIAN') return 'Hari ' + tglID(t) + (t === D.hariIni ? ' (hari ini)' : '');
    if (k === 'BULANAN') { var B = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']; return 'Bulan ' + B[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4); }
    var sn = String((D.periode || {})[k] || '').replace(/^M/, ''); return 'Minggu ' + tglID(sn) + ' – ' + tglID(geser(sn, 6));
  }

  function gaya() {
    if (document.getElementById('cgaGaya')) return; var st = document.createElement('style'); st.id = 'cgaGaya';
    st.textContent = '.cgaLapis .ksnIsi{padding-bottom:44px;overflow-x:hidden}.cgaLapis .kartu{min-width:0;max-width:100%;box-sizing:border-box}.cgaSeg{grid-template-columns:repeat(4,1fr);margin:10px 0 10px}.cgaSeg button{min-width:0;overflow:hidden;font-size:12px;padding:4px 1px;line-height:1.15;white-space:nowrap;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:50px}.cgaSeg button i{display:block;font-style:normal;font-size:11px;opacity:.8}'
      + '.cgaNav{display:flex;align-items:center;gap:8px;margin:0 2px 10px}.cgaNav b{flex:1;min-width:0;text-align:center;font-size:13.5px}.cgaNav button{min-width:44px;min-height:40px;border-radius:12px;background:var(--panel2);font-weight:800;color:var(--teks)}.cgaNav button:disabled{opacity:.35}'
      + '.cgaBar{height:8px;border-radius:99px;background:var(--panel2);overflow:hidden;margin:4px 0 2px}.cgaBar i{display:block;height:100%;background:var(--tHijau,#2e7d32)}'
      + '.cgaInv{display:flex;align-items:center;gap:10px}.cgaInv .tx{flex:1;min-width:0;font-size:12.5px;color:var(--redup);line-height:1.45}.cgaInv .tx b{display:block;color:var(--teks);font-size:14.5px}.cgaInv button{margin:0;min-height:42px;flex:none}'
      + '.cgaKpi{display:flex;align-items:center;gap:12px;padding:12px 14px}.cgaKpi .ag{font-size:28px;font-weight:900;font-variant-numeric:tabular-nums;flex:none}.cgaKpi .tx{flex:1;min-width:0;font-size:12.5px;color:var(--redup);line-height:1.45}.cgaKpi .tx b{display:block;color:var(--teks);font-size:14px}.cgaIt{padding:11px 2px}.cgaIt+.cgaIt{border-top:1px solid var(--garis)}.cgaIt .cgaAt{display:flex;gap:8px;align-items:flex-start}.cgaIt .cgaAt b{flex:1;font-size:14.5px}.cgaIt .cgaKt{font-size:12.5px;color:var(--redup);line-height:1.45;margin-top:2px}'
      + '.cgaTb{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.cgaTb button,.cgaTb label{flex:1 1 30%;margin:0;min-height:40px;display:flex;align-items:center;justify-content:center;border-radius:12px;font-size:12.5px;font-weight:800;background:var(--panel2);color:var(--teks);cursor:pointer;text-align:center;padding:0 6px}'
      + '.cgaTb button.cgaKcl{flex:0 0 auto;min-height:30px;background:none;font-size:11.5px;font-weight:700;opacity:.8;margin-left:auto}.cgaTb .utama{background:linear-gradient(180deg,#56b0ff,#2f8ef0);color:#04203a}.cgaTb .merah{color:var(--tMerah,#c62828)}.cgaKosong{text-align:center;padding:22px 12px;color:var(--redup);font-size:13.5px}'
      + '.cgaForm{border:1px solid var(--utama);border-radius:14px;padding:10px;margin-top:8px}.cgaForm img{width:100%;max-height:240px;object-fit:contain;border-radius:12px;background:var(--panel2);margin-top:6px}.cgaForm textarea{min-height:64px;resize:vertical}'
      + '.cgaPil{display:flex;gap:8px;margin:6px 0}.cgaPil button{flex:1;min-height:42px;border-radius:12px;background:var(--panel2);border:1px solid var(--garis);font-weight:800;color:var(--redup)}.cgaPil button.on{background:var(--tint);color:var(--utama);border-color:var(--utama)}'
      + '.cgaDua{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}.cgaDua input{width:100%;box-sizing:border-box;min-width:0}.cgaRw{font-size:12px;color:var(--redup);padding:4px 0;border-top:1px dashed var(--garis)}'
      + '.cgaFoto{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.9);display:flex;flex-direction:column}.cgaFoto .ksnKp{background:transparent;color:#fff}.cgaFoto .ksnKp .nm{color:#fff}.cgaFoto .gb{flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;padding:8px}.cgaFoto img{max-width:100%;max-height:100%;object-fit:contain}';
    document.head.appendChild(st);
  }
  var NM_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  function tglPendek(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; var B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']; return (+m[3]) + ' ' + B[+m[2] - 1]; }
  function jadwalTeks(b) {
    if (b.kel === 'HARIAN') return '';
    if (b.kel === 'BULANAN') return 'Jadwal tgl ' + (b.tglJadwal || 'akhir bulan') + (b.tglJadwal && tglPendek(b.jatuh).indexOf(String(b.tglJadwal) + ' ') !== 0 ? ' (bulan ini ' + tglPendek(b.jatuh) + ')' : '');
    return 'Jadwal tiap ' + (b.hari >= 0 ? NM_HARI[b.hari] : 'minggu (batas Minggu)') + (b.hari >= 0 ? ' · ' + tglPendek(b.jatuh) : '');
  }
  function chipStatus(b) {
    var j = b.jadwal, nanti = b.kel === 'HARIAN' ? 'Belum' : b.kel === 'BULANAN' ? 'Tgl ' + tglPendek(b.jatuh) : NM_HARI[b.hari >= 0 ? b.hari : 6];
    if (b.kel === 'STOK' && b.menipis) return '<span class="chip merah">Menipis</span>';
    if (b.tanda) return b.tanda.status === 'ADA MASALAH' ? '<span class="chip merah">Ada masalah</span>' : j === 'TELAT_SELESAI' ? '<span class="chip kuning">Selesai telat</span>' : '<span class="chip hijau">' + (b.kel === 'STOK' ? 'Dicek' : 'Selesai') + '</span>';
    if (j === 'TERLAMBAT') return '<span class="chip merah">' + (b.kel === 'HARIAN' ? 'Tidak dikerjakan' : 'Terlambat') + '</span>';
    if (j === 'HARI_INI') return '<span class="chip kuning">' + (b.kel === 'HARIAN' ? 'Belum' : 'Hari ini') + '</span>';
    return '<span class="chip">' + esc(nanti) + '</span>';
  }
  var URUT_J = { TERLAMBAT: 0, HARI_INI: 1, NANTI: 2, TELAT_SELESAI: 3, SELESAI: 4 };

  /* ---------- lapis ---------- */
  function lapis() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis cgaLapis'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('input', ketik);
    }
    var g = lapisEl.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0;
    var isi = galat && !D ? '<div class="kartu cgaKosong">' + esc(galat) + '<br><button type="button" class="tKecil" data-g="ulang" style="margin-top:10px">Coba lagi</button></div>'
      : !D ? '<div class="kartu cgaKosong"><span class="putar"></span> Memuat…</div>'
      : D.nyala === false ? '<div class="kartu cgaKosong">' + esc(D.pesan || 'Ceklis GA belum dibuka.') + '</div>' : isiUtama();
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-g="tutup" aria-label="Kembali">‹</button><div class="nm">General Affair<b>Ceklis GA</b></div></div><div class="ksnIsi">' + isi + '</div>';
    var g2 = lapisEl.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
  }
  function tutup() { tutupFoto(); if (!lapisEl) return false; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); return true; }

  function isiUtama() {
    var R0 = D.ringkas || {}, pel = D.hak && D.hak.pelaksana, h = '';
    h += '<div class="kartu"><div class="cgaInv"><span class="tx"><b>Ceklis Inventaris aset kantor</b>Cek jumlah & kondisi aset per ruangan (app Ceklis Inventaris).</span><button type="button" class="tKecil" data-g="inventaris">Buka</button></div></div>';
    h += kpiHtml();
    h += '<div class="segmen cgaSeg">' + KEL.map(function (k) {
      var r = R0[k[0]] || {}, teks = k[0] === 'STOK' ? (r.menipis ? r.menipis + ' menipis' : r.selesai + '/' + r.total) : r.selesai + '/' + r.total;
      return '<button type="button" data-g="tab:' + k[0] + '" class="' + (TAB === k[0] ? 'on' : '') + '">' + k[1] + '<i>' + teks + (r.terlambat ? ' <b style="color:var(--tMerah)">· ' + r.terlambat + '!</b>' : '') + '</i></button>';
    }).join('') + '</div>';
    var kini = D.tgl === D.hariIni;
    h += '<div class="cgaNav"><button type="button" data-g="mundur">‹</button><b>' + esc(judulPeriode(TAB)) + '</b><button type="button" data-g="maju"' + (kini ? ' disabled' : '') + '>›</button></div>';
    var r = R0[TAB] || { total: 0, selesai: 0 }, pr = r.total ? Math.round(r.selesai * 100 / r.total) : 0;
    h += '<div class="kartu" style="padding:10px 12px"><div style="display:flex;justify-content:space-between;font-size:13px"><span>' + (TAB === 'STOK' ? 'Dicek minggu ini' : 'Sudah dikerjakan') + '</span><b>' + r.selesai + ' / ' + r.total + '</b></div><div class="cgaBar"><i style="width:' + pr + '%"></i></div>'
      + (r.masalah ? '<div class="kecil" style="color:var(--tMerah)">' + r.masalah + ' butir ada masalah</div>' : '') + (TAB === 'STOK' && r.menipis ? '<div class="kecil" style="color:var(--tMerah)">' + r.menipis + ' barang menipis, perlu belanja</div>' : '')
      + (!pel ? '<div class="kecil" style="margin-top:4px">Mode lihat (pimpinan). Ketuk "Lihat foto" untuk bukti.</div>' : !kini ? '<div class="kecil" style="margin-top:4px">Periode lalu: lihat saja. Kembali ke hari ini untuk menandai.</div>' : '') + '</div>';
    var L = (D.butir || []).filter(function (b) { return b.kel === TAB; });
    if (TAB !== 'HARIAN') L = L.slice().sort(function (a, b) { return (URUT_J[a.jadwal] - URUT_J[b.jadwal]) || (a.jatuh < b.jatuh ? -1 : a.jatuh > b.jatuh ? 1 : 0) || a.urut - b.urut; }); /* terlambat & hari ini di atas */
    h += L.length ? '<div class="kartu">' + L.map(itemHtml).join('') + '</div>' : '<div class="kartu cgaKosong">Belum ada butir di kelompok ini.</div>';
    h += tambahHtml();
    return h;
  }
  function kpiHtml() {
    var K = D.kpi; if (!K) return '';
    var B = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], bl = B[+K.bulan.slice(5, 7) - 1] + ' ' + K.bulan.slice(0, 4);
    if (K.skor == null) return '<div class="kartu cgaKpi"><span class="tx"><b>Skor Ceklis GA ' + esc(bl) + '</b>Belum ada butir yang jatuh tempo s/d kemarin.</span></div>';
    var w = K.skor >= 90 ? 'var(--tHijau,#2e7d32)' : K.skor >= 80 ? 'var(--tKuning,#b28704)' : 'var(--tMerah,#c62828)';
    return '<div class="kartu cgaKpi"><span class="ag" style="color:' + w + '">' + String(K.skor).replace('.', ',') + '%</span><span class="tx"><b>Skor Ceklis GA ' + esc(bl) + '</b>Tepat waktu ' + K.tepat + ' dari ' + K.wajib + ' wajib (s/d ' + esc(tglPendek(K.sampai)) + ')'
      + (K.telat || K.tidak ? ' · <span style="color:var(--tMerah)">' + (K.telat ? K.telat + ' telat' : '') + (K.telat && K.tidak ? ', ' : '') + (K.tidak ? K.tidak + ' tidak dikerjakan' : '') + '</span>' : '') + '</span></div>';
  }
  function itemHtml(b) {
    var t = b.tanda, akhir = b.terakhir, pel = D.hak && D.hak.pelaksana && D.tgl === D.hariIni, h = '<div class="cgaIt"><div class="cgaAt"><b>' + esc(b.nama) + '</b>' + chipStatus(b) + '</div>';
    if (b.ket) h += '<div class="cgaKt">' + esc(b.ket) + '</div>';
    var jt = jadwalTeks(b); if (jt) h += '<div class="cgaKt" style="font-weight:700">📅 ' + esc(jt) + '</div>';
    if (b.kel === 'STOK') h += '<div class="cgaKt">' + (akhir ? 'Sisa <b>' + esc(akhir.sisa) + ' ' + esc(b.satuan) + '</b>' + (akhir.tambah ? ' (diisi/dibeli ' + esc(akhir.tambah) + ')' : '') + ' · ' + esc(String(akhir.waktu).slice(0, 16)) : 'Belum ada catatan') + (b.min !== '' ? ' · minimal ' + esc(b.min) + ' ' + esc(b.satuan) : '') + '</div>';
    else if (t) h += '<div class="cgaKt">' + esc(String(t.waktu).slice(0, 16)) + ' · ' + esc(t.nama) + (t.catatan ? '<br>“' + esc(t.catatan) + '”' : '') + '</div>';
    var foto = b.kel === 'STOK' ? akhir : t;
    h += '<div class="cgaTb">';
    if (foto && foto.adaFoto) h += '<button type="button" data-g="foto:' + esc(foto.id) + '">Lihat foto</button>';
    if (pel) h += '<button type="button" class="utama" data-g="isi:' + esc(b.id) + '">' + (b.kel === 'STOK' ? 'Cek stok' : t ? 'Tandai ulang' : 'Tandai selesai') + '</button>';
    if (foto && !foto.batal) {
      if (D.hak.pimpinan && !D.hak.pelaksana) h += '<button type="button" class="merah" data-g="tolak:' + esc(foto.id) + '">' + (tolakYakin === foto.id ? 'Isi alasan ↓' : 'Tolak') + '</button>';
      else if (pel && foto.hari === D.hariIni) h += '<button type="button" class="merah" data-g="batal:' + esc(foto.id) + '">' + (tolakYakin === foto.id ? 'Ketuk lagi = batal' : 'Batalkan') + '</button>';
    }
    h += '<button type="button" data-g="riw:' + esc(b.id) + '">' + (RIW[b.id] ? 'Tutup riwayat' : 'Riwayat') + '</button>';
    if (D.hak && D.hak.pimpinan) h += '<button type="button" class="merah cgaKcl" data-g="nonaktif:' + esc(b.id) + '">' + (nonaktifYakin === b.id ? 'Ketuk lagi = sembunyikan' : 'Sembunyikan') + '</button>';
    h += '</div>';
    if (foto && tolakYakin === foto.id && D.hak.pimpinan && !D.hak.pelaksana) h += '<div class="cgaForm"><label class="lb">Alasan ditolak</label><input class="isian" id="cgaAlasan" maxlength="200" placeholder="mis. foto bukan area kantor"><div class="cgaTb"><button type="button" class="merah" data-g="tolakKirim:' + esc(foto.id) + '">Tolak tanda ini</button><button type="button" data-g="tolakBatal">Batal</button></div></div>';
    if (F && F.butir === b.id) h += formHtml(b);
    if (RIW[b.id]) h += riwHtml(b.id);
    return h + '</div>';
  }
  function formHtml(b) {
    var h = '<div class="cgaForm">';
    if (b.kel === 'STOK') h += '<div class="cgaDua"><div><label class="lb">Sisa sekarang (' + esc(b.satuan) + ') <i class="wajib">wajib</i></label><input class="isian" inputmode="decimal" data-fi="sisa" value="' + esc(F.sisa) + '"></div><div><label class="lb">Diisi / dibeli</label><input class="isian" inputmode="decimal" data-fi="tambah" value="' + esc(F.tambah) + '" placeholder="0"></div></div>';
    else h += '<div class="cgaPil"><button type="button" data-g="st:SELESAI" class="' + (F.status === 'SELESAI' ? 'on' : '') + '">Selesai / OK</button><button type="button" data-g="st:ADA MASALAH" class="' + (F.status === 'ADA MASALAH' ? 'on' : '') + '">Ada masalah</button></div>';
    h += '<label class="lb">Catatan' + (F.status === 'ADA MASALAH' ? ' <i class="wajib">wajib</i>' : '') + '</label><textarea class="isian" data-fi="catatan" maxlength="300" placeholder="' + (b.kel === 'STOK' ? 'mis. beli di toko X, Rp ...' : 'opsional') + '">' + esc(F.catatan) + '</textarea>';
    h += '<label class="lb">Foto bukti <i class="wajib">wajib</i></label>' + (F.foto ? '<img src="' + F.foto + '" alt="Foto bukti">' : '')
      + '<div class="cgaTb"><label class="utama">📷 ' + (F.foto ? 'Foto ulang' : 'Kamera') + '<input type="file" accept="image/*" capture="environment" data-ff="1" hidden></label><label>🖼️ Galeri<input type="file" accept="image/*" data-ff="1" hidden></label></div>';
    h += '<div class="pesan" id="cgaPesan">' + esc(F.pesan || '') + '</div><div class="cgaTb"><button type="button" class="utama" data-g="kirim"' + (sibuk ? ' disabled' : '') + '>' + (sibuk ? '<span class="putar"></span> Mengirim…' : 'Simpan dengan foto') + '</button><button type="button" data-g="tutupForm">Batal</button></div></div>';
    return h;
  }
  function riwHtml(id) {
    var r = RIW[id]; if (r === 'muat') return '<div class="cgaRw"><span class="putar"></span> Memuat riwayat…</div>';
    if (!r || !r.length) return '<div class="cgaRw">Belum ada riwayat.</div>';
    return r.map(function (x) {
      return '<div class="cgaRw">' + esc(String(x.waktu).slice(0, 16)) + ' · ' + esc(x.status) + (x.sisa !== '' ? ' · sisa ' + esc(x.sisa) + (x.tambah ? ' (+' + esc(x.tambah) + ')' : '') : '') + ' · ' + esc(x.nama)
        + (x.catatan ? ' · “' + esc(x.catatan) + '”' : '') + (x.batal ? ' · <b style="color:var(--tMerah)">' + esc(x.batal) + '</b>' : '') + (x.adaFoto ? ' · <a href="#" data-g="foto:' + esc(x.id) + '">foto</a>' : '') + '</div>';
    }).join('');
  }
  function tambahHtml() {
    if (!D.hak) return '';
    if (!TAMBAH) return '<div style="text-align:center"><button type="button" class="tKecil" data-g="tambahBuka" style="margin-top:4px">+ Tambah butir ' + esc(KEL.filter(function (k) { return k[0] === TAB; })[0][1].toLowerCase()) + '</button></div>';
    var stok = TAB === 'STOK';
    return '<div class="kartu cgaForm"><b>Tambah butir ' + esc(KEL.filter(function (k) { return k[0] === TAB; })[0][1].toLowerCase()) + '</b>'
      + '<label class="lb">' + (stok ? 'Nama barang' : 'Nama pekerjaan') + ' <i class="wajib">wajib</i></label><input class="isian" data-ti="nama" maxlength="80" value="' + esc(TAMBAH.nama) + '" placeholder="' + (stok ? 'mis. Mi instan' : 'mis. Cek kunci gudang') + '">'
      + (TAB === 'MINGGUAN' || stok ? '<label class="lb">Hari jadwal</label><select class="isian" data-ti="hari">' + ['', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'MINGGU'].map(function (x) { return '<option value="' + x + '"' + (TAMBAH.hari === x ? ' selected' : '') + '>' + (x ? x.charAt(0) + x.slice(1).toLowerCase() : 'Kapan saja (batas Minggu)') + '</option>'; }).join('') + '</select>' : '')
      + (TAB === 'BULANAN' ? '<label class="lb">Tanggal jadwal (1–31)</label><input class="isian" inputmode="numeric" data-ti="tgl" maxlength="2" value="' + esc(TAMBAH.tgl) + '" placeholder="kosong = akhir bulan">' : '')
      + (stok ? '<div class="cgaDua"><div><label class="lb">Satuan <i class="wajib">wajib</i></label><input class="isian" data-ti="satuan" maxlength="20" value="' + esc(TAMBAH.satuan) + '" placeholder="dus / kg / pak"></div><div><label class="lb">Stok minimal</label><input class="isian" inputmode="decimal" data-ti="min" value="' + esc(TAMBAH.min) + '" placeholder="mis. 2"></div></div>'
        : '<label class="lb">Keterangan</label><input class="isian" data-ti="ket" maxlength="150" value="' + esc(TAMBAH.ket) + '" placeholder="opsional">')
      + '<div class="cgaTb"><button type="button" class="utama" data-g="tambahKirim">Tambahkan</button><button type="button" data-g="tambahTutup">Batal</button></div>'
      + '<div class="kecil" style="margin-top:6px">Daftar lengkap juga bisa diubah langsung di sheet "CEKLIS GA WHL (App WHL)" tab Butir GA.</div></div>';
  }

  /* ---------- foto ---------- */
  function kompres(file) {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth, hh = img.naturalHeight, sk = Math.min(1, 1600 / Math.max(w, hh)), q = 0.78, d = '';
          for (var i = 0; i < 6; i++) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(hh * sk)); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', q); if (d.length <= 1400000) break; if (q > 0.55) q -= 0.1; else sk *= 0.85; }
          URL.revokeObjectURL(url); ok(d);
        } catch (e) { URL.revokeObjectURL(url); gagal(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibaca.')); };
      img.src = url;
    });
  }
  function tutupFoto() { if (fotoEl) { fotoEl.remove(); fotoEl = null; return true; } return false; }
  function lihatFoto(id) {
    roti('Membuka foto…');
    panggil('foto', { id: id }, 90000).then(function (h) {
      if (!h || !h.ok || !h.src) { roti((h && h.pesan) || 'Foto gagal dibuka.'); return; }
      tutupFoto(); fotoEl = document.createElement('div'); fotoEl.className = 'cgaFoto lapis tampil';
      fotoEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-tutup aria-label="Tutup">‹</button><div class="nm">' + esc(h.nama || '') + ' · ' + esc(String(h.waktu || '').slice(0, 16)) + '<b>' + esc(h.butir || 'Foto bukti') + '</b></div></div><div class="gb"><img alt="Foto bukti"></div>';
      document.body.appendChild(fotoEl); fotoEl.querySelector('img').src = h.src;
      fotoEl.addEventListener('click', function (ev) { if (ev.target.closest('[data-tutup]') || ev.target.classList.contains('gb')) tutupFoto(); });
    }, function (e) { roti((e && e.message) || 'Foto gagal dibuka.'); });
  }

  /* ---------- data ---------- */
  function muat(tgl) {
    if (memuat) return; memuat = true;
    panggil('awal', { tgl: tgl || (D && D.tgl) || '' }, 45000).then(function (h) {
      memuat = false;
      if (h && h.login === false) { galat = 'Sesi habis. Keluar lalu masuk lagi.'; if (CTX && CTX.sesiHabis) CTX.sesiHabis(); }
      else if (!h || h.ok === false) galat = (h && h.pesan) || 'Ceklis GA belum bisa dimuat.';
      else { D = h; galat = ''; if (CTX && CTX.perbarui) CTX.perbarui(); }
      if (lapisEl) lapis();
    }, function (e) { memuat = false; galat = (e && e.message) || 'Tidak tersambung.'; if (lapisEl) lapis(); });
  }
  function cari(id) { return ((D && D.butir) || []).filter(function (b) { return b.id === id; })[0]; }
  function pesanF(t) { if (F) F.pesan = t || ''; var p = document.getElementById('cgaPesan'); if (p) p.textContent = t || ''; }
  function kirim() {
    var b = cari(F.butir); if (!b) return;
    if (!F.foto) { pesanF('Ambil foto bukti dulu.'); if (R.bunyi) R.bunyi('gagal'); return; }
    if (b.kel === 'STOK' && String(F.sisa).trim() === '') { pesanF('Isi jumlah sisa stok sekarang.'); return; }
    if (F.status === 'ADA MASALAH' && String(F.catatan).trim().length < 3) { pesanF('Tulis masalahnya di catatan.'); return; }
    sibuk = true; lapis();
    panggil('tandai', { cid: F.cid, butir: b.id, status: F.status, catatan: F.catatan, sisa: F.sisa, tambah: F.tambah, foto: F.foto }, 120000).then(function (h) {
      sibuk = false;
      if (!h || !h.ok) { lapis(); pesanF((h && h.pesan) || 'Belum tersimpan.'); return; }
      if (R.bunyi) R.bunyi('sukses'); if (R.getar) R.getar('sukses'); roti(h.pesan || 'Tersimpan.'); F = null; delete RIW[b.id]; muat();
    }, function (e) { sibuk = false; lapis(); pesanF('Belum tersimpan: ' + ((e && e.message) || 'cek sinyal') + '. Ketuk lagi (tidak akan dobel).'); });
  }
  function ketik(ev) {
    var e = ev.target; if (!e.getAttribute) return;
    var fi = e.getAttribute('data-fi'), ti = e.getAttribute('data-ti');
    if (fi && F) F[fi] = e.value; if (ti && TAMBAH) TAMBAH[ti] = e.value;
  }
  function ubah(ev) {
    var e = ev.target; if (!e.getAttribute || !e.getAttribute('data-ff') || !F) return;
    var bk = e.files && e.files[0]; e.value = ''; if (!bk) return;
    pesanF('Memproses foto…');
    kompres(bk).then(function (d) { if (!F) return; F.foto = d; F.pesan = ''; lapis(); }, function (er) { pesanF((er && er.message) || 'Foto gagal.'); });
  }
  function klik(ev) {
    var b = ev.target.closest && ev.target.closest('[data-g]'); if (!b) return; if (b.tagName === 'A') ev.preventDefault();
    var n = b.getAttribute('data-g'); if (R.getar) R.getar();
    if (n === 'tutup') { tutup(); return; }
    if (n === 'ulang') { galat = ''; D = null; lapis(); muat(); return; }
    if (n === 'inventaris') { if (window.WHL_INV && window.WHL_INV.siap && window.WHL_INV.siap()) { window.WHL_INV.buka(CTX); return; } /* inventaris-ke-app-11des */ var u = (D && D.inventaris) || ''; if (u && CTX && CTX.bukaWeb) CTX.bukaWeb(u); else roti('Alamat Ceklis Inventaris belum ada.'); return; }
    if (n.indexOf('tab:') === 0) { TAB = n.slice(4); F = null; TAMBAH = null; lapis(); return; }
    if (n === 'mundur' || n === 'maju') {
      var lompat = TAB === 'HARIAN' ? 1 : TAB === 'BULANAN' ? 0 : 7, t = D.tgl;
      if (TAB === 'BULANAN') { var y = +t.slice(0, 4), m = +t.slice(5, 7) + (n === 'maju' ? 1 : -1); if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } t = y + '-' + ('0' + m).slice(-2) + '-' + (n === 'maju' ? '01' : new Date(Date.UTC(y, m, 0)).getUTCDate()); }
      else t = geser(t, n === 'maju' ? lompat : -lompat);
      if (t > D.hariIni) t = D.hariIni; F = null; D.tgl = t; lapis(); muat(t); return;
    }
    if (n.indexOf('isi:') === 0) { var id = n.slice(4); F = F && F.butir === id ? null : { butir: id, cid: 'CG' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), status: 'SELESAI', catatan: '', sisa: '', tambah: '', foto: '', pesan: '' }; lapis(); return; }
    if (n.indexOf('st:') === 0) { F.status = n.slice(3); lapis(); return; }
    if (n === 'tutupForm') { F = null; lapis(); return; }
    if (n === 'kirim') { if (!sibuk && F) kirim(); return; }
    if (n.indexOf('foto:') === 0) { lihatFoto(n.slice(5)); return; }
    if (n.indexOf('riw:') === 0) {
      var rid = n.slice(4); if (RIW[rid]) { delete RIW[rid]; lapis(); return; }
      RIW[rid] = 'muat'; lapis();
      panggil('riwayat', { butir: rid }, 45000).then(function (h) { RIW[rid] = h && h.ok ? h.list : []; if (lapisEl) lapis(); }, function () { RIW[rid] = []; if (lapisEl) lapis(); });
      return;
    }
    if (n.indexOf('batal:') === 0) {
      var bid = n.slice(6); if (tolakYakin !== bid) { tolakYakin = bid; lapis(); setTimeout(function () { if (tolakYakin === bid) { tolakYakin = ''; if (lapisEl) lapis(); } }, 4000); return; }
      tolakYakin = ''; panggil('batal', { id: bid }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); muat(); }, function (e) { roti((e && e.message) || 'Gagal.'); });
      return;
    }
    if (n.indexOf('tolak:') === 0) { tolakYakin = tolakYakin === n.slice(6) ? '' : n.slice(6); lapis(); return; }
    if (n === 'tolakBatal') { tolakYakin = ''; lapis(); return; }
    if (n.indexOf('tolakKirim:') === 0) {
      var al = (document.getElementById('cgaAlasan') || {}).value || ''; if (al.trim().length < 3) { roti('Tulis alasan ditolak.'); return; }
      var tid = n.slice(11); tolakYakin = '';
      panggil('batal', { id: tid, alasan: al }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); muat(); }, function (e) { roti((e && e.message) || 'Gagal.'); });
      return;
    }
    if (n.indexOf('nonaktif:') === 0) {
      var nid = n.slice(9); if (nonaktifYakin !== nid) { nonaktifYakin = nid; lapis(); setTimeout(function () { if (nonaktifYakin === nid) { nonaktifYakin = ''; if (lapisEl) lapis(); } }, 4000); return; }
      nonaktifYakin = ''; panggil('butirNonaktif', { id: nid }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); muat(); }, function (e) { roti((e && e.message) || 'Gagal.'); });
      return;
    }
    if (n === 'tambahBuka') { TAMBAH = { nama: '', ket: '', satuan: '', min: '', hari: '', tgl: '' }; lapis(); return; }
    if (n === 'tambahTutup') { TAMBAH = null; lapis(); return; }
    if (n === 'tambahKirim') {
      if (String(TAMBAH.nama).trim().length < 3) { roti('Isi nama butir.'); return; }
      if (TAB === 'STOK' && !String(TAMBAH.satuan).trim()) { roti('Isi satuan.'); return; }
      panggil('butirTambah', { kel: TAB, nama: TAMBAH.nama, ket: TAMBAH.ket, satuan: TAMBAH.satuan, min: TAMBAH.min, hari: TAMBAH.hari, tgl: TAMBAH.tgl }, 30000).then(function (h) {
        roti((h && h.pesan) || 'Selesai.'); if (h && h.ok) { TAMBAH = null; muat(); }
      }, function (e) { roti((e && e.message) || 'Gagal.'); });
    }
  }
  function buka(ctx, tab) {
    CTX = ctx || CTX; var S = sesi(); cekSiapa(S);
    var jalan = function () { if (tab) TAB = tab; lapis(); muat(); };
    if (boleh(S)) { jalan(); return; }
    if (!S || !S.user || S.user.peran === 'driver' || !punya()) { roti('Ceklis GA khusus petugas GA & pimpinan.'); return; }
    cekHak(S).then(function (x) { if (x) jalan(); else roti('Ceklis GA khusus petugas GA & pimpinan.'); });
  }
  window.WHL_GA = { boleh: boleh, buka: buka, tutup: tutup, tanda: tanda, pasang: function (c) { CTX = c || CTX; },
    kembali: function () { return tutupFoto() || tutup(); }, lupakan: function () { D = null; F = null; TAMBAH = null; RIW = {}; HAK = {}; HAK_MUAT = {}; SIAPA = ''; tutup(); } };
})();
