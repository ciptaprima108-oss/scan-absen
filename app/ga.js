/* WHL App — CEKLIS GA (ceklis-ga-hardi-11des, Sekar 11 Des 2026).
 * Reza: Pak Hardi (logistik, juga GA) punya ceklis harian / mingguan / bulanan + keperluan kantor (aqua, kopi, gula, gas, dll),
 *       tiap butir WAJIB foto bukti; pimpinan bisa lihat mana yang sudah / belum + fotonya. Ceklis Inventaris aset kantor ikut tampil.
 * Server: DASHBOARD CeklisGA.gs  pusatCeklisGa(token, aksi, data)  aksi hak|awal|tandai|foto|batal|riwayat|butirTambah|butirNonaktif.
 * Menu tampil: peran pimpinan/penuh langsung; staf lain sesudah cek ringan 'hak' (sekali per sesi) -> hanya pelaksana GA (Hardi).
 * gaya-a-ga-15des (Gudi): tampilan gaya A dari WHL_3D. Fungsi server, isi kiriman, cid, validasi, dan hak TIDAK berubah.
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
  function cekSiapa(S) { var k = akun(S); if (k !== SIAPA) { SIAPA = k; D = null; F = null; TAMBAH = null; RIW = {}; galat = ''; HAL = ''; SUK = null; } }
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

  /* ---------- gaya A (gaya-a-ga-15des): bahan dari whl3d.css, di sini hanya yang khas Ceklis GA ---------- */
  var W = window.WHL_3D, TAHAN = 0, ATAS = false, HAL = '', SUK = null;
  function gaya() {
    if (document.getElementById('cgaGaya')) return; var st = document.createElement('style'); st.id = 'cgaGaya';
    st.textContent = '.cgaLapis .w3-kotak{padding:16px;min-width:0;box-sizing:border-box}.cgaLapis h3{margin:0 0 10px;font-size:17px;font-weight:800;letter-spacing:-.2px}.cgaLapis .w3-total>b i{font-style:normal;font-size:21px;letter-spacing:0}.cgaLapis .w3-total>b.teks{font-size:26px;letter-spacing:-.6px;line-height:1.2}.cgaLapis .w3-kubus{margin-top:14px}.cgaLapis .w3-pesan{margin:0 0 14px}.cgaDsr .w3-isi{padding-bottom:calc(112px + env(safe-area-inset-bottom))}'
      /* kalender sobek + cincin */
      + '.cgaPer{display:flex;align-items:center;gap:14px}.cgaPer .tx{flex:1;min-width:0}.cgaPer .tx>b{font-size:17px}.cgaNv{display:flex;gap:8px;margin-top:12px}.cgaNv button{width:52px;height:44px;border-radius:14px;display:grid!important;place-items:center;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2))!important;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr),0 3px 0 var(--w3-tebal);color:var(--w3-tk)}.cgaNv button:active{transform:translateY(3px)}.cgaNv svg{width:22px}.cgaNv button:disabled{opacity:.35}.cgaPer .w3-cincin .isi{stroke:#1c9c58}.cgaTdk{font-size:13.5px;font-weight:700;color:var(--tMerah);margin-top:12px}'
      /* kartu butir */
      + '.cgaB{position:relative;margin-bottom:12px;border-radius:22px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}.cgaB>button.isi{display:flex!important;width:100%;gap:12px;align-items:flex-start;padding:14px!important;text-align:left!important;color:var(--w3-tk)}.cgaB .tx b{font-size:15.5px;line-height:1.3}.cgaB .ld{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.cgaB .dua{display:flex;gap:10px;padding:0 14px 16px}.cgaB .dua>button{flex:1;min-height:46px;border-radius:15px;font-weight:800;font-size:14px;text-align:center!important}.cgaB .ut{color:#fff!important;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))!important;box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3)}.cgaB .ut:active{transform:translateY(3px)}.cgaB .kd{flex:0 1 38%!important;background:var(--w3-kr)!important;color:var(--w3-tk)!important;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}'
      /* kancing status */
      + '.cgaKc{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;background:var(--w3-bg);box-shadow:0 2px 4px rgba(8,28,70,.3) inset,0 0 0 3px var(--w3-kr),0 0 0 4px var(--w3-gr)}.cgaKc svg{width:24px}.cgaKc.ok{background:linear-gradient(180deg,#35c67f,#0f7f43);box-shadow:0 1.5px 0 rgba(255,255,255,.6) inset,0 4px 0 #07552a,0 8px 10px -4px rgba(7,85,42,.6)}.cgaKc.salah{background:linear-gradient(180deg,#f0655f,#b3201c);box-shadow:0 1.5px 0 rgba(255,255,255,.5) inset,0 4px 0 #6d0d0d,0 8px 10px -4px rgba(110,10,10,.6)}.cgaKc.kini{background:linear-gradient(180deg,#ffd166,#e29410);color:#3d2400;box-shadow:0 1.5px 0 rgba(255,255,255,.7) inset,0 4px 0 #8f5a00,0 8px 10px -4px rgba(120,70,0,.6)}'
      + '.cgaB .w3-meter{margin-top:8px}.cgaB .w3-meterK{margin-top:10px}.cgaB .tx .w3-meterK b{font-size:13px}'
      /* formulir */
      + '.cgaLb{display:block;font-size:13.5px;font-weight:700;color:var(--w3-rd);margin:16px 2px 7px}.cgaLb i{font-style:normal;font-size:12px;font-weight:800;color:var(--tMerah);margin-left:5px}.cgaKet{font-size:13.5px;line-height:1.5;color:var(--w3-rd)}.cgaKet b{color:var(--w3-tk)}.cgaLapis .w3-isian{font-family:inherit;min-width:0}.cgaLapis textarea.w3-isian{min-height:84px;resize:vertical}.cgaDua{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}'
      + '.cgaStp{display:grid;grid-template-columns:60px minmax(0,1fr) 60px;gap:10px;align-items:center}.cgaStp input{text-align:center;font-size:30px!important;font-weight:800!important;min-height:64px;letter-spacing:-.8px;padding:6px!important}.cgaStp button{height:60px;border-radius:18px;display:grid!important;place-items:center;font-size:30px;font-weight:800;line-height:1;text-align:center!important;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2))!important;color:var(--w3-tk);box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr),0 4px 0 var(--w3-tebal)}.cgaStp button:active{transform:translateY(3px)}'
      + '.cgaFt{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.cgaFt label{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;min-height:104px;border-radius:20px;border:2px dashed var(--w3-tp);background:var(--w3-bg);color:var(--w3-tk);font-weight:800;font-size:14.5px;cursor:pointer;text-align:center}.cgaFt svg{width:34px;color:var(--w3-tt)}.cgaAda{position:relative;border-radius:20px;padding:8px;background:#fff;box-shadow:var(--w3-timbul),0 10px 20px -8px rgba(8,28,70,.5)}.cgaAda img{display:block;width:100%;max-height:280px;object-fit:contain;border-radius:14px;background:#e9eef6}.cgaAda+.dua{display:flex;gap:10px;margin-top:12px}.cgaAda+.dua>*{flex:1;display:flex!important;align-items:center;justify-content:center;cursor:pointer;box-sizing:border-box;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}.cgaPsn{min-height:20px;margin:12px 2px 0;font-size:14px;font-weight:700;color:var(--tMerah)}.cgaMrh{color:var(--tMerah)!important}'
      /* rincian */
      + '.cgaTb{display:grid;grid-template-columns:repeat(auto-fit,minmax(136px,1fr));gap:10px;margin-top:14px}.cgaTb .w3-kecilT{min-height:48px;text-align:center;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}.cgaWk{list-style:none;margin:0;padding:0}.cgaWk li{position:relative;padding:0 0 18px 32px;font-size:14px;line-height:1.5}.cgaWk li:before{content:"";position:absolute;left:4px;top:4px;width:14px;height:14px;border-radius:50%;background:linear-gradient(180deg,#35c67f,#0f7f43);box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 2px 4px rgba(8,28,70,.4)}.cgaWk li.salah:before{background:linear-gradient(180deg,#f0655f,#b3201c)}.cgaWk li:not(:last-child):after{content:"";position:absolute;left:10px;top:22px;bottom:-2px;width:2px;background:var(--w3-gr)}.cgaWk li:last-child{padding-bottom:2px}.cgaWk b{display:block}.cgaWk small{display:block;font-size:13px;color:var(--w3-rd)}.cgaWk .w3-kecilT{margin-top:8px;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}'
      + '.cgaFoto{position:fixed;inset:0;z-index:9999;background:rgba(3,9,20,.94);display:flex;flex-direction:column;color:#fff}.cgaFoto .ats{display:flex;align-items:center;gap:12px;padding:calc(12px + env(safe-area-inset-top)) 14px 12px}.cgaFoto .ats button{width:48px;height:48px;flex:none;border-radius:50%;border:0;display:grid;place-items:center;color:#fff;background:rgba(255,255,255,.2);box-shadow:0 1px 0 rgba(255,255,255,.35) inset}.cgaFoto .ats svg{width:24px}.cgaFoto .ats div{min-width:0}.cgaFoto .ats small{display:block;font-size:13px;opacity:.85}.cgaFoto .ats b{font-size:16px}.cgaFoto .gb{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:8px 14px calc(20px + env(safe-area-inset-bottom))}.cgaFoto img{max-width:100%;max-height:100%;object-fit:contain;border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.7)}'
      + '@media(min-width:900px){.cgaGrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 16px;align-items:start}}@media(max-width:350px){.cgaPer{gap:10px}.cgaPer .w3-cincin{transform:scale(.88);margin:-6px}}';
    document.head.appendChild(st);
  }
  var NM_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  function tglPendek(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; var B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']; return (+m[3]) + ' ' + B[+m[2] - 1]; }
  function jadwalTeks(b) {
    if (b.kel === 'HARIAN') return '';
    if (b.kel === 'BULANAN') return 'Jadwal tgl ' + (b.tglJadwal || 'akhir bulan') + (b.tglJadwal && tglPendek(b.jatuh).indexOf(String(b.tglJadwal) + ' ') !== 0 ? ' (bulan ini ' + tglPendek(b.jatuh) + ')' : '');
    return 'Jadwal tiap ' + (b.hari >= 0 ? NM_HARI[b.hari] : 'minggu (batas Minggu)') + (b.hari >= 0 ? ' · ' + tglPendek(b.jatuh) : '');
  }
  /** [tulisan, warna lencana, kancing] dari status butir (arti sama seperti sebelumnya) */
  function statusB(b) {
    var j = b.jadwal, nanti = b.kel === 'HARIAN' ? 'Belum' : b.kel === 'BULANAN' ? 'Tgl ' + tglPendek(b.jatuh) : NM_HARI[b.hari >= 0 ? b.hari : 6];
    if (b.kel === 'STOK' && b.menipis) return ['Menipis', 'merah', 'salah'];
    if (b.tanda) return b.tanda.status === 'ADA MASALAH' ? ['Ada masalah', 'merah', 'salah'] : j === 'TELAT_SELESAI' ? ['Selesai telat', '', 'ok'] : [b.kel === 'STOK' ? 'Dicek' : 'Selesai', 'hijau', 'ok'];
    if (j === 'TERLAMBAT') return [b.kel === 'HARIAN' ? 'Tidak dikerjakan' : 'Terlambat', 'merah', 'salah'];
    if (j === 'HARI_INI') return [b.kel === 'HARIAN' ? 'Belum' : 'Hari ini', '', 'kini'];
    return [nanti, 'abu', ''];
  }
  function kancing(s) { return '<span class="cgaKc ' + s[2] + '" aria-hidden="true">' + (s[2] === 'ok' ? W.ikon('cek') : s[2] === 'salah' ? W.ikon('awas') : s[2] === 'kini' ? W.ikon('jam') : '') + '</span>'; }
  var URUT_J = { TERLAMBAT: 0, HARI_INI: 1, NANTI: 2, TELAT_SELESAI: 3, SELESAI: 4 };

  /* ---------- lapis ---------- */
  function lapis() {
    if (TAHAN) return;
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis cgaLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('input', ketik);
    }
    if (SUK) { if (!lapisEl.hasAttribute('data-suk')) { lapisEl.setAttribute('data-suk', '1'); lapisEl.innerHTML = W.sukses(SUK); } return; } lapisEl.removeAttribute('data-suk');
    var siap = D && D.nyala !== false, b = siap && HAL ? cari(HAL) : null; if (HAL && siap && !b) HAL = '';
    var hal = !siap ? '-' : TAMBAH ? 'tambah' : F ? 'form' : HAL ? 'butir' : 'daftar', g = lapisEl.querySelector('.w3-gulir'), y = g && !ATAS && lapisEl.getAttribute('data-hal') === hal ? g.scrollTop : 0, x = { dasar: '' };
    lapisEl.setAttribute('data-hal', hal);
    var isi = galat && !D ? W.gagal({ judul: 'Ceklis GA belum bisa dimuat', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-g="ulang"' } })
      : !D ? W.memuat(4)
      : D.nyala === false ? W.kosong({ gambar: 'centang', ikon: 'centang', judul: 'Belum dibuka', ket: D.pesan || 'Ceklis GA belum dibuka.' })
      : hal === 'tambah' ? tambahHtml(x) : hal === 'form' ? formHtml(cari(F.butir), x) : hal === 'butir' ? rinciHtml(b, x) : isiUtama();
    lapisEl.classList.toggle('cgaDsr', !!x.dasar);
    lapisEl.innerHTML = '<div class="w3-gulir">' + (function (k) { return k + '<main class="w3-isi' + (/w3-total/.test(k) ? ' w3-naik' : '') + '">'; })(kepalaHtml(hal, b)) + isi + '</main></div>' + x.dasar;
    var g2 = lapisEl.querySelector('.w3-gulir'); if (g2) g2.scrollTop = y; W.paralaks(lapisEl);
  }
  /** pindah layar: fn mengubah keadaan dulu (gambar di dalamnya ditahan), lalu layar baru digambar sekali bersama geraknya */
  function pindah(arah, dari, fn) { TAHAN++; try { if (fn) fn(); } finally { TAHAN--; } if (!lapisEl) return; var e0 = lapisEl; W.ganti(lapisEl, function () { if (lapisEl !== e0) return; ATAS = arah === 'maju'; lapis(); ATAS = false; }, { arah: arah, dari: dari }); }
  function nmKel(k) { return KEL.filter(function (x) { return x[0] === k; })[0][1]; }
  function blnKpi(K) { var B = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']; return B[+K.bulan.slice(5, 7) - 1] + ' ' + K.bulan.slice(0, 4); }
  function kepalaHtml(hal, b) {
    var o = { judul: 'Ceklis GA', kecil: 'General Affair', kembali: 'data-g="kembali"' }, K = D && D.kpi;
    if (hal === 'tambah') { o.judul = 'Tambah butir'; o.kecil = 'Ceklis ' + nmKel(TAB).toLowerCase(); o.pendek = true; return W.kepala(o); }
    if (hal === 'form') { b = cari(F.butir) || {}; o.judul = b.nama || 'Tandai'; o.kecil = b.kel === 'STOK' ? 'Cek stok' : 'Tandai pekerjaan'; o.pendek = true; return W.kepala(o); }
    if (hal === 'butir') { o.judul = b.nama; o.kecil = nmKel(b.kel); o.pendek = true; return W.kepala(o); }
    o.gambar = 'centang'; o.ikon = 'centang';
    if (hal !== 'daftar') { o.label = galat && !D ? 'Belum tersambung' : D ? 'Ceklis kantor' : 'Memuat'; o.angkaHtml = '<b class="teks">' + (galat && !D ? 'Coba lagi' : D ? 'Belum dibuka' : 'Sebentar ya') + '</b>'; return W.kepala(o); }
    if (K && K.skor != null) { o.label = 'Skor ' + blnKpi(K); o.angkaHtml = '<b>' + String(K.skor).replace('.', ',') + '<i>%</i></b>'; o.ketHtml = 'Tepat waktu ' + esc(K.tepat) + ' dari ' + esc(K.wajib) + ' wajib, sampai ' + esc(tglPendek(K.sampai)); }
    else if (K) { o.label = 'Skor ' + blnKpi(K); o.angkaHtml = '<b class="teks">Belum ada</b>'; o.ketHtml = 'Belum ada butir yang jatuh tempo s/d kemarin'; }
    else { var r = (D.ringkas || {})[TAB] || {}; o.label = nmKel(TAB) + ' selesai'; o.angkaHtml = '<b>' + (r.selesai || 0) + '<i> dari ' + (r.total || 0) + '</i></b>'; }
    return W.kepala(o);
  }
  function tutup() { tutupFoto(); HAL = ''; SUK = null; F = null; TAMBAH = null; if (!lapisEl) return false; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); return true; }
  function kembali() {
    if (tutupFoto()) return true; if (!lapisEl) return false; if (sibuk) { roti('Tunggu, sedang mengirim.'); return true; }
    if (SUK) { pindah('mundur', null, function () { SUK = null; }); return true; }
    if (TAMBAH) { pindah('mundur', null, function () { TAMBAH = null; }); return true; }
    if (F) { pindah('mundur', null, function () { F = null; }); return true; }
    if (HAL) { pindah('mundur', null, function () { HAL = ''; tolakYakin = ''; nonaktifYakin = ''; }); return true; }
    return tutup();
  }

  /* ---------- daftar ---------- */
  function isiUtama() {
    var R0 = D.ringkas || {}, ix = KEL.map(function (k) { return k[0]; }).indexOf(TAB);
    return W.tab(KEL.map(function (k) { var r = R0[k[0]] || {}; return { t: k[1], n: k[0] === 'STOK' ? r.menipis || 0 : r.terlambat || 0, attr: 'data-g="tab:' + k[0] + '"' }; }), ix) + '<div class="w3-kubus"><div>' + isiTab(R0[TAB] || { total: 0, selesai: 0 }) + '</div></div>';
  }
  function isiTab(r) {
    var pel = D.hak && D.hak.pelaksana, kini = D.tgl === D.hariIni, stok = TAB === 'STOK', h = '';
    h += '<div class="w3-kotak" data-w3u><div class="cgaPer"><span class="tx"><b>' + esc(judulPeriode(TAB)) + '</b><small>' + (stok ? 'Stok dicek minggu ini' : 'Yang sudah dikerjakan') + '</small><span class="cgaNv"><button type="button" data-g="mundur" aria-label="Periode sebelumnya">' + W.ikon('kiri') + '</button><button type="button" data-g="maju" aria-label="Periode berikutnya"' + (kini ? ' disabled' : '') + '>' + W.ikon('kanan') + '</button></span></span>'
      + W.cincin({ isi: r.selesai, dari: r.total, ket: stok ? 'dicek' : 'selesai' }) + '</div>'
      + (r.terlambat ? '<p class="cgaTdk">' + r.terlambat + (TAB === 'HARIAN' ? ' tidak dikerjakan' : ' terlambat') + '</p>' : '') + (r.masalah ? '<p class="cgaTdk">' + r.masalah + ' butir ada masalah</p>' : '') + (stok && r.menipis ? '<p class="cgaTdk">' + r.menipis + ' barang menipis, perlu belanja</p>' : '') + '</div>';
    if (!pel) h += W.pesan('baik', 'Mode lihat (pimpinan)', 'Ketuk butir untuk melihat foto bukti dan riwayatnya.');
    else if (!kini) h += W.pesan('awas', 'Periode lalu', 'Hanya bisa dilihat. Kembali ke hari ini untuk menandai.');
    var L = (D.butir || []).filter(function (b) { return b.kel === TAB; });
    if (TAB !== 'HARIAN') L = L.slice().sort(function (a, b) { return (URUT_J[a.jadwal] - URUT_J[b.jadwal]) || (a.jatuh < b.jatuh ? -1 : a.jatuh > b.jatuh ? 1 : 0) || a.urut - b.urut; }); /* terlambat & hari ini di atas */
    h += L.length ? '<div class="cgaGrid">' + L.map(itemHtml).join('') + '</div>' : W.kosong({ gambar: 'centang', ikon: 'centang', judul: 'Belum ada butir', ket: 'Belum ada butir di kelompok ini.' });
    if (D.hak) h += '<button type="button" class="w3-kedua" style="width:100%;margin:4px 0 18px" data-g="tambahBuka">' + W.ikon('tambah').replace('<svg', '<svg width="20"') + '<span>Tambah butir ' + esc(nmKel(TAB).toLowerCase()) + '</span></button>';
    return h + kpiHtml() + W.baris({ attr: 'data-g="inventaris"', ikon: 'gudang', nama: 'Ceklis Inventaris', ket: 'Cek jumlah dan kondisi aset per ruangan', kananHtml: '<span style="width:20px;flex:none">' + W.ikon('kanan') + '</span>' });
  }
  function kpiHtml() {
    var K = D.kpi; if (!K || K.skor == null) return '';
    var dn = W.donat([{ n: K.tepat, l: 'Tepat waktu', warna: '#17a06a' }, { n: K.telat, l: 'Telat', warna: '#e8a224' }, { n: K.tidak, l: 'Tidak dikerjakan', warna: '#d6423c' }], { tengah: String(K.skor).replace('.', ',') + '%', ket: 'skor', judul: 'Skor Ceklis GA ' + blnKpi(K) });
    return dn ? '<div class="w3-kotak" data-w3u><h3>Skor ' + esc(blnKpi(K)) + '</h3>' + dn + '</div>' : '';
  }
  function angka(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  /** sisa stok dibanding batas minimal: penanda = minimal, penuh = dua kali minimal */
  function meterStok(b) {
    var a = b.terakhir, s = a ? angka(a.sisa) : null, m = b.min === '' ? null : angka(b.min); if (!a) return '<small>Belum ada catatan' + (b.min !== '' ? ', minimal ' + esc(b.min) + ' ' + esc(b.satuan) : '') + '</small>';
    if (s == null || !(m > 0)) return '<small>Sisa ' + esc(a.sisa) + ' ' + esc(b.satuan) + (b.min !== '' ? ', minimal ' + esc(b.min) : '') + '</small>';
    var puncak = Math.max(m * 2, s); return W.meter({ kiri: 'Sisa ' + a.sisa + ' ' + b.satuan, kanan: 'minimal ' + b.min, persen: s / puncak * 100, tanda: m / puncak * 100, warna: b.menipis ? '#d6423c' : '#17a06a' });
  }
  function itemHtml(b) {
    var t = b.tanda, pel = D.hak && D.hak.pelaksana && D.tgl === D.hariIni, s = statusB(b), foto = b.kel === 'STOK' ? b.terakhir : t, jt = jadwalTeks(b);
    return '<div class="cgaB" data-w3u><button type="button" class="isi" data-g="butir:' + esc(b.id) + '">' + kancing(s) + '<span class="tx"><b>' + esc(b.nama) + '</b>' + (b.ket ? '<small>' + esc(b.ket) + '</small>' : '') + (jt ? '<small>' + esc(jt) + '</small>' : '') + (b.kel === 'STOK' ? meterStok(b) : t ? '<small>' + esc(String(t.waktu).slice(0, 16)) + ', ' + esc(t.nama) + '</small>' + (t.catatan ? '<small>“' + esc(t.catatan) + '”</small>' : '') : '') + '<span class="ld">' + W.lencana(s[0], s[1]) + '</span></span></button>'
      + (pel || (foto && foto.adaFoto) ? '<div class="dua">' + (foto && foto.adaFoto ? '<button type="button" class="kd" data-g="foto:' + esc(foto.id) + '">Lihat foto</button>' : '') + (pel ? '<button type="button" class="ut" data-g="isi:' + esc(b.id) + '">' + (b.kel === 'STOK' ? 'Cek stok' : t ? 'Tandai ulang' : 'Tandai selesai') + '</button>' : '') + '</div>' : '') + '</div>';
  }
  /* ---------- rincian satu butir ---------- */
  function rinciHtml(b, x) {
    var t = b.tanda, a = b.terakhir, pel = D.hak && D.hak.pelaksana && D.tgl === D.hariIni, pim = D.hak && D.hak.pimpinan, s = statusB(b), foto = b.kel === 'STOK' ? a : t, L = [], jt = jadwalTeks(b);
    if (jt) L.push(['Jadwal', esc(jt.replace(/^Jadwal /, ''))]);
    if (b.kel === 'STOK') { L.push(['Sisa', a ? esc(a.sisa) + ' ' + esc(b.satuan) : 'Belum ada catatan']); if (a && a.tambah) L.push(['Diisi / dibeli', esc(a.tambah) + ' ' + esc(b.satuan)]); if (b.min !== '') L.push(['Minimal', esc(b.min) + ' ' + esc(b.satuan)]); if (a) L.push(['Dicek', esc(String(a.waktu).slice(0, 16))]); }
    else if (t) { L.push(['Dikerjakan', esc(String(t.waktu).slice(0, 16))]); L.push(['Oleh', esc(t.nama)]); if (t.catatan) L.push(['Catatan', esc(t.catatan)]); }
    var h = '<div class="w3-kotak" data-w3u><div style="display:flex;gap:12px;align-items:center;margin-bottom:' + (L.length ? 12 : 0) + 'px">' + kancing(s) + '<span class="tx"><b>' + esc(b.nama) + '</b>' + (b.ket ? '<small>' + esc(b.ket) + '</small>' : '') + '</span>' + W.lencana(s[0], s[1]) + '</div>' + (L.length ? W.struk(L) : ''), K = '';
    if (foto && foto.adaFoto) K += '<button type="button" class="w3-kecilT" data-g="foto:' + esc(foto.id) + '">Lihat foto bukti</button>';
    if (foto && !foto.batal) {
      if (pim && !D.hak.pelaksana) K += '<button type="button" class="w3-kecilT cgaMrh" data-g="tolak:' + esc(foto.id) + '">' + (tolakYakin === foto.id ? 'Isi alasan di bawah' : 'Tolak') + '</button>';
      else if (pel && foto.hari === D.hariIni) K += '<button type="button" class="w3-kecilT cgaMrh" data-g="batal:' + esc(foto.id) + '">' + (tolakYakin === foto.id ? 'Ketuk lagi = batal' : 'Batalkan tanda') + '</button>';
    }
    h += (K ? '<div class="cgaTb">' + K + '</div>' : '') + '</div>';
    if (foto && tolakYakin === foto.id && pim && !D.hak.pelaksana) h += '<div class="w3-kotak"><h3>Kenapa ditolak?</h3><input class="w3-isian" id="cgaAlasan" maxlength="200" placeholder="mis. foto bukan area kantor" aria-label="Alasan ditolak"><div class="cgaTb"><button type="button" class="w3-kecilT" data-g="tolakBatal">Tidak jadi</button><button type="button" class="w3-kecilT cgaMrh" data-g="tolakKirim:' + esc(foto.id) + '">Tolak tanda ini</button></div></div>';
    h += '<div class="w3-kotak" data-w3u><h3>Riwayat</h3>' + (RIW[b.id] ? riwHtml(b.id) : '<p class="cgaKet">Siapa yang mengerjakan, kapan, dan fotonya.</p>') + '<div class="cgaTb"><button type="button" class="w3-kecilT" data-g="riw:' + esc(b.id) + '">' + (RIW[b.id] ? 'Tutup riwayat' : 'Lihat riwayat') + '</button></div></div>';
    if (pim) h += '<button type="button" class="w3-kedua cgaMrh" style="width:100%;min-height:50px;font-size:14.5px" data-g="nonaktif:' + esc(b.id) + '"><span>' + (nonaktifYakin === b.id ? 'Ketuk lagi = sembunyikan' : 'Sembunyikan butir ini') + '</span></button>';
    if (pel) x.dasar = W.bawah([{ t: b.kel === 'STOK' ? 'Cek stok' : t ? 'Tandai ulang' : 'Tandai selesai', attr: 'data-g="isi:' + esc(b.id) + '"' }]);
    return h;
  }
  function formHtml(b, x) {
    if (!b) return W.kosong({ judul: 'Butir tidak ada lagi', ket: 'Kembali lalu pilih butir lain.' });
    var h = '', stok = b.kel === 'STOK';
    if (stok) h += '<div class="w3-kotak" data-w3u><label class="cgaLb" style="margin-top:0">Sisa sekarang (' + esc(b.satuan) + ')<i>wajib</i></label><div class="cgaStp"><button type="button" data-g="stp:sisa:-1" aria-label="Kurangi sisa">−</button><input class="w3-isian" inputmode="decimal" data-fi="sisa" value="' + esc(F.sisa) + '" aria-label="Sisa sekarang"><button type="button" data-g="stp:sisa:1" aria-label="Tambah sisa">+</button></div>'
      + '<label class="cgaLb">Diisi / dibeli (' + esc(b.satuan) + ')</label><div class="cgaStp"><button type="button" data-g="stp:tambah:-1" aria-label="Kurangi pembelian">−</button><input class="w3-isian" inputmode="decimal" data-fi="tambah" value="' + esc(F.tambah) + '" placeholder="0" aria-label="Diisi atau dibeli"><button type="button" data-g="stp:tambah:1" aria-label="Tambah pembelian">+</button></div>' + (b.min !== '' ? '<p class="cgaKet" style="margin-top:12px">Batas minimal <b>' + esc(b.min) + ' ' + esc(b.satuan) + '</b></p>' : '') + '</div>';
    else h += W.pilihan([{ t: 'Selesai', k: 'Beres, tidak ada kendala', attr: 'data-g="st:SELESAI"', on: F.status === 'SELESAI' }, { t: 'Ada masalah', k: 'Tulis di catatan', attr: 'data-g="st:ADA MASALAH"', on: F.status === 'ADA MASALAH' }], 2);
    h += '<div class="w3-kotak" data-w3u><label class="cgaLb" style="margin-top:0">Foto bukti<i>wajib</i></label>';
    if (F.foto) h += '<div class="cgaAda"><img src="' + F.foto + '" alt="Foto bukti"></div><div class="dua"><label class="w3-kecilT">Foto ulang<input type="file" accept="image/*" capture="environment" data-ff="1" hidden></label><label class="w3-kecilT">Dari galeri<input type="file" accept="image/*" data-ff="1" hidden></label><button type="button" class="w3-kecilT cgaMrh" data-g="fotoHapus">Hapus</button></div>';
    else h += '<div class="cgaFt"><label>' + W.ikon('foto') + 'Kamera<input type="file" accept="image/*" capture="environment" data-ff="1" hidden></label><label>' + W.ikon('unduh') + 'Galeri<input type="file" accept="image/*" data-ff="1" hidden></label></div>';
    h += '<label class="cgaLb">Catatan' + (F.status === 'ADA MASALAH' ? '<i>wajib</i>' : '') + '</label><textarea class="w3-isian" data-fi="catatan" maxlength="300" aria-label="Catatan" placeholder="' + (stok ? 'mis. beli di toko X, Rp ...' : F.status === 'ADA MASALAH' ? 'Tulis masalahnya' : 'Boleh kosong') + '">' + esc(F.catatan) + '</textarea><div class="cgaPsn" id="cgaPesan" role="alert">' + esc(F.pesan || '') + '</div></div>';
    x.dasar = W.bawah([{ t: 'Batal', attr: 'data-g="tutupForm"', jenis: 'kedua', mati: sibuk }, { html: sibuk ? '<span class="putar"></span> Mengirim…' : 'Simpan', attr: 'data-g="kirim"', mati: sibuk }]).replace('class="w3-kedua"', 'class="w3-kedua" style="flex:.6"');
    return h;
  }
  function riwHtml(id) {
    var r = RIW[id]; if (r === 'muat') return '<p class="cgaKet"><span class="putar"></span> Memuat riwayat…</p>'; if (r === 'gagal') return '<p class="cgaKet cgaMrh">Riwayat belum bisa dimuat. Tutup lalu buka lagi.</p>';
    if (!r || !r.length) return '<p class="cgaKet">Belum ada riwayat.</p>';
    return '<ol class="cgaWk">' + r.map(function (x) {
      return '<li class="' + (x.batal || x.status === 'ADA MASALAH' ? 'salah' : '') + '"><b>' + esc(x.status) + (x.sisa !== '' ? ', sisa ' + esc(x.sisa) + (x.tambah ? ' (+' + esc(x.tambah) + ')' : '') : '') + '</b><small>' + esc(String(x.waktu).slice(0, 16)) + ', ' + esc(x.nama) + '</small>' + (x.catatan ? '<small>“' + esc(x.catatan) + '”</small>' : '') + (x.batal ? '<small class="cgaMrh">' + esc(x.batal) + '</small>' : '') + (x.adaFoto ? '<button type="button" class="w3-kecilT" data-g="foto:' + esc(x.id) + '">Lihat foto</button>' : '') + '</li>';
    }).join('') + '</ol>';
  }
  function tambahHtml(x) {
    var stok = TAB === 'STOK', lb = function (t, w) { return '<label class="cgaLb">' + t + (w ? '<i>wajib</i>' : '') + '</label>'; }, HR = [['', 'Kapan saja'], ['SENIN', 'Senin'], ['SELASA', 'Selasa'], ['RABU', 'Rabu'], ['KAMIS', 'Kamis'], ['JUMAT', 'Jumat'], ['SABTU', 'Sabtu'], ['MINGGU', 'Minggu']];
    x.dasar = W.bawah([{ t: 'Batal', attr: 'data-g="tambahTutup"', jenis: 'kedua' }, { t: 'Tambahkan', attr: 'data-g="tambahKirim"' }]).replace('class="w3-kedua"', 'class="w3-kedua" style="flex:.6"');
    return '<div class="w3-kotak" data-w3u>' + lb(stok ? 'Nama barang' : 'Nama pekerjaan', 1).replace('cgaLb"', 'cgaLb" style="margin-top:0"') + '<input class="w3-isian" data-ti="nama" maxlength="80" value="' + esc(TAMBAH.nama) + '" placeholder="' + (stok ? 'mis. Mi instan' : 'mis. Cek kunci gudang') + '">'
      + (TAB === 'MINGGUAN' || stok ? lb('Hari jadwal') + '<div class="cgaHr">' + W.chip(HR.map(function (q) { return { t: q[1], attr: 'data-g="thari:' + q[0] + '"', on: TAMBAH.hari === q[0] }; })).replace('class="w3-chips"', 'class="w3-chips" style="flex-wrap:wrap;overflow:visible;margin:0;padding:0"') + '</div><p class="cgaKet" style="margin-top:8px">Kapan saja = paling lambat hari Minggu.</p>' : '')
      + (TAB === 'BULANAN' ? lb('Tanggal jadwal (1–31)') + '<input class="w3-isian" inputmode="numeric" data-ti="tgl" maxlength="2" value="' + esc(TAMBAH.tgl) + '" placeholder="kosong = akhir bulan">' : '')
      + (stok ? '<div class="cgaDua"><div>' + lb('Satuan', 1) + '<input class="w3-isian" data-ti="satuan" maxlength="20" value="' + esc(TAMBAH.satuan) + '" placeholder="dus / kg / pak"></div><div>' + lb('Stok minimal') + '<input class="w3-isian" inputmode="decimal" data-ti="min" value="' + esc(TAMBAH.min) + '" placeholder="mis. 2"></div></div>'
        : lb('Keterangan') + '<input class="w3-isian" data-ti="ket" maxlength="150" value="' + esc(TAMBAH.ket) + '" placeholder="boleh kosong">')
      + '</div><p class="cgaKet" style="margin:0 6px 14px">Daftar lengkap juga bisa diubah langsung di sheet "CEKLIS GA WHL (App WHL)" tab Butir GA.</p>';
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
      fotoEl.innerHTML = '<div class="ats"><button type="button" data-tutup aria-label="Tutup">' + W.ikon('silang') + '</button><div><small>' + esc(h.nama || '') + ', ' + esc(String(h.waktu || '').slice(0, 16)) + '</small><b>' + esc(h.butir || 'Foto bukti') + '</b></div></div><div class="gb"><img alt="Foto bukti"></div>';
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
      var f0 = F, stok = b.kel === 'STOK';
      pindah('maju', null, function () {
        SUK = { judul: 'Tersimpan', nama: b.nama, ket: judulPeriode(b.kel), angkaHtml: stok ? '<span class="w3-rp">' + esc(f0.sisa) + ' ' + esc(b.satuan) + '</span>' : esc(f0.status === 'ADA MASALAH' ? 'Ada masalah' : 'Selesai'), rinci: (stok && f0.tambah ? [['Diisi / dibeli', esc(f0.tambah) + ' ' + esc(b.satuan)]] : []).concat(f0.catatan ? [['Catatan', esc(f0.catatan)]] : [], [['Foto bukti', 'Terkirim'], ['Keterangan', esc(h.pesan || 'Tersimpan.')]]), bawah: [{ t: 'Kembali ke ceklis', attr: 'data-g="sukTutup"' }] };
        F = null; HAL = ''; delete RIW[b.id]; muat();
      });
      if (lapisEl) W.rayakan(lapisEl); else SUK = null;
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
    if (n === 'kembali' || n === 'sukTutup') { kembali(); return; }
    if (n.indexOf('butir:') === 0) { pindah('maju', b, function () { HAL = n.slice(6); }); return; }
    if (n === 'fotoHapus') { if (F) { F.foto = ''; lapis(); } return; }
    if (n.indexOf('thari:') === 0) { if (TAMBAH) { TAMBAH.hari = n.slice(6); lapis(); } return; }
    if (n.indexOf('stp:') === 0) { var sp = n.split(':'), v0 = F && angka(F[sp[1]]); if (!F) return; var v1 = Math.max(0, Math.round(((v0 || 0) + Number(sp[2])) * 100) / 100); F[sp[1]] = String(v1).replace('.', ','); var ip = lapisEl.querySelector('[data-fi="' + sp[1] + '"]'); if (ip) ip.value = F[sp[1]]; if (R.bunyi) R.bunyi('ketuk'); return; }
    if (n === 'ulang') { galat = ''; D = null; lapis(); muat(); return; }
    if (n === 'inventaris') { if (window.WHL_INV && window.WHL_INV.siap && window.WHL_INV.siap()) { window.WHL_INV.buka(CTX); return; } /* inventaris-ke-app-11des */ var u = (D && D.inventaris) || ''; if (u && CTX && CTX.bukaWeb) CTX.bukaWeb(u); else roti('Alamat Ceklis Inventaris belum ada.'); return; }
    if (n.indexOf('tab:') === 0) { var tb = n.slice(4); if (tb === TAB) return; var U = KEL.map(function (k) { return k[0]; }), ar = U.indexOf(tb) > U.indexOf(TAB) ? 1 : -1; W.pindahTab(lapisEl, function () { TAB = tb; F = null; TAMBAH = null; lapis(); }, ar); return; }
    if (n === 'mundur' || n === 'maju') {
      var lompat = TAB === 'HARIAN' ? 1 : TAB === 'BULANAN' ? 0 : 7, t = D.tgl;
      if (TAB === 'BULANAN') { var y = +t.slice(0, 4), m = +t.slice(5, 7) + (n === 'maju' ? 1 : -1); if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } t = y + '-' + ('0' + m).slice(-2) + '-' + (n === 'maju' ? '01' : new Date(Date.UTC(y, m, 0)).getUTCDate()); }
      else t = geser(t, n === 'maju' ? lompat : -lompat);
      if (t > D.hariIni) t = D.hariIni; F = null; D.tgl = t; lapis(); muat(t); return;
    }
    if (n.indexOf('isi:') === 0) { var id = n.slice(4); F = F && F.butir === id ? null : { butir: id, cid: 'CG' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), status: 'SELESAI', catatan: '', sisa: '', tambah: '', foto: '', pesan: '' }; pindah(F ? 'maju' : 'mundur', b); return; }
    if (n.indexOf('st:') === 0) { F.status = n.slice(3); lapis(); return; }
    if (n === 'tutupForm') { kembali(); return; }
    if (n === 'kirim') { if (!sibuk && F) kirim(); return; }
    if (n.indexOf('foto:') === 0) { lihatFoto(n.slice(5)); return; }
    if (n.indexOf('riw:') === 0) {
      var rid = n.slice(4); if (RIW[rid]) { delete RIW[rid]; lapis(); return; }
      RIW[rid] = 'muat'; lapis();
      panggil('riwayat', { butir: rid }, 45000).then(function (h) { RIW[rid] = h && h.ok ? h.list : 'gagal'; if (lapisEl) lapis(); }, function () { RIW[rid] = 'gagal'; if (lapisEl) lapis(); });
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
    if (n === 'tambahBuka') { TAMBAH = { nama: '', ket: '', satuan: '', min: '', hari: '', tgl: '' }; pindah('maju', b); return; }
    if (n === 'tambahTutup') { kembali(); return; }
    if (n === 'tambahKirim') {
      if (String(TAMBAH.nama).trim().length < 3) { roti('Isi nama butir.'); return; }
      if (TAB === 'STOK' && !String(TAMBAH.satuan).trim()) { roti('Isi satuan.'); return; }
      panggil('butirTambah', { kel: TAB, nama: TAMBAH.nama, ket: TAMBAH.ket, satuan: TAMBAH.satuan, min: TAMBAH.min, hari: TAMBAH.hari, tgl: TAMBAH.tgl }, 30000).then(function (h) {
        roti((h && h.pesan) || 'Selesai.'); if (h && h.ok) { pindah('mundur', null, function () { TAMBAH = null; }); muat(); }
      }, function (e) { roti((e && e.message) || 'Gagal.'); });
    }
  }
  function buka(ctx, tab) {
    CTX = ctx || CTX; if (!W) { roti('Tutup lalu buka lagi App WHL, layarnya belum lengkap termuat.'); return; } var S = sesi(); cekSiapa(S); HAL = ''; SUK = null;
    var jalan = function () { if (tab) TAB = tab; lapis(); muat(); };
    if (boleh(S)) { jalan(); return; }
    if (!S || !S.user || S.user.peran === 'driver' || !punya()) { roti('Ceklis GA khusus petugas GA & pimpinan.'); return; }
    cekHak(S).then(function (x) { if (x) jalan(); else roti('Ceklis GA khusus petugas GA & pimpinan.'); });
  }
  window.WHL_GA = { boleh: boleh, buka: buka, tutup: tutup, tanda: tanda, pasang: function (c) { CTX = c || CTX; },
    kembali: kembali, lupakan: function () { D = null; F = null; TAMBAH = null; RIW = {}; HAK = {}; HAK_MUAT = {}; SIAPA = ''; tutup(); } };
})();
