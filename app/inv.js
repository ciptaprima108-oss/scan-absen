/* WHL App — CEKLIS INVENTARIS aset kantor (inventaris-ke-app-11des, Sekar 11 Des 2026).
 * Reza: "form ceklis inventaris itu bisa dimasukan ke apk jg saja, migrasikan sayang dengan datanya yang sudah ada" (web lama tetap jalan).
 * Server: DASHBOARD CeklisInvApp.gs  pusatCeklisInv(token, aksi, data) -> data SAMA dengan web lama (Database Ceklis Inventaris), riwayat lama ikut.
 * Yang boleh: Pak Hardi (pelaksana GA) + pimpinan (hak sama dengan Ceklis GA). Dibuka dari ubin "Ceklis Inventaris" atau tombol Buka di Ceklis GA.
 * gaya-a-inv-15des (Gudi): tampilan gaya A dari WHL_3D. Fungsi server, isi kiriman, cid, draf HP, validasi, dan hak TIDAK berubah.
 * Layar: Ringkasan | Ceklis | Barang | Riwayat (+ form barang, detail sesi). Semua fungsi web lama: dropdown (divisi, ruangan, kategori, satuan,
 *   PIC & yang mengecek dari Daftar Staf), foto barang (kamera/galeri, tampil di kartu ceklis & PDF), komponen/isi barang, draft di HP,
 *   simpan sebagian, riwayat + filter tanggal + hapus (ketuk 2x) + PDF per sesi / per tanggal (+ Excel). Impor Excel tetap lewat web lama.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, FN = 'pusatCeklisInv';
  var TABS = [['ringkas', 'Ringkasan'], ['ceklis', 'Ceklis'], ['barang', 'Barang'], ['riwayat', 'Riwayat']];
  var CTX = null, lapisEl = null, D = null, galat = '', memuat = false, HAK = {}, HAK_MUAT = {}, SIAPA = '';
  var VIEW = 'ringkas', SUB = '', PIL = null, ZOOM = '', YAKIN = '', yakinT = null;
  var CK = null, BR = { cari: '', dept: '', ruang: '', jenis: '', master: false, mNama: { departemen: '', ruangan: '' } }, FM = null, RW = { dari: '', sampai: '', pilih: false, terpilih: {} }, DT = null, SELESAI = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function akun(S) { return S && S.user ? String(S.user.nrp || S.user.id || S.idProfil || S.idKetik || '').toUpperCase() : ''; }
  function punya() { return !!(API && API.Pusat && API.Pusat.asli && API.Pusat.asli() && API.Pusat.punya(FN)); }
  function panggil(aksi, data, ms) { var S = sesi(); return API.Pusat.panggil(FN, [S && S.tokenPusat, aksi, data || null], ms || 60000); }
  function pimpinan(S) { return !!(S && S.user && (S.user.peran === 'pimpinan' || S.user.peran === 'penuh')); }
  function cekSiapa(S) { var k = akun(S); if (k !== SIAPA) { SIAPA = k; D = null; CK = null; FM = null; DT = null; SELESAI = null; galat = ''; VIEW = 'ringkas'; SUB = ''; } }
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
  function yakin(kunci) { if (YAKIN === kunci) { YAKIN = ''; clearTimeout(yakinT); return true; } YAKIN = kunci; clearTimeout(yakinT); yakinT = setTimeout(function () { YAKIN = ''; if (lapisEl) gambar(); }, 4000); gambar(); return false; }
  var KOND_OK = ['Baik', 'Baru'];
  function kondisiList() { return (D && D.kondisiList) || ['Baik', 'Baru', 'Kurang Baik', 'Rusak', 'Hilang']; }
  function chipKondisi(k) { return !k ? W.lencana('Belum dicek', 'abu') : W.lencana(k, KOND_OK.indexOf(k) > -1 ? 'hijau' : k === 'Kurang Baik' ? '' : 'merah'); }
  function chipStatus(s) { return W.lencana(s, s === 'Lengkap' ? 'hijau' : s === 'Perlu Perbaikan' ? '' : 'merah'); }
  function item(id) { return ((D && D.items) || []).filter(function (x) { return String(x.id) === String(id); })[0]; }
  function grup(list, kunci, kosong) {
    var m = {}; list.forEach(function (it) { var k = it[kunci] || ''; (m[k] = m[k] || []).push(it); });
    return Object.keys(m).sort(function (a, b) { if (!a) return 1; if (!b) return -1; return a.localeCompare(b); }).map(function (k) { return { nama: k || kosong, items: m[k] }; });
  }
  function tglKini() { return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); }

  /* ---------- gaya A (gaya-a-inv-15des): bahan dari whl3d.css, di sini hanya yang khas inventaris ---------- */
  var W = window.WHL_3D, TAHAN = 0, ATAS = false, LEBIH = {}, YAKINKINI = false;
  function gaya() {
    if (document.getElementById('invGaya')) return; var st = document.createElement('style'); st.id = 'invGaya';
    st.textContent = '.invLapis .w3-kotak{padding:16px;min-width:0;box-sizing:border-box}.invLapis h3{margin:0 0 10px;font-size:17px;font-weight:800;letter-spacing:-.2px;display:flex;align-items:center;gap:8px}.invLapis h3 .w3-lenc{margin-left:auto;align-self:center}.invLapis .w3-total>b i{font-style:normal;font-size:20px;letter-spacing:0}.invLapis .w3-total>b.teks{font-size:26px;letter-spacing:-.6px;line-height:1.2}.invLapis .w3-kubus{margin-top:14px}.invLapis .w3-pesan{margin:0 0 14px}.invDsr .w3-isi{padding-bottom:calc(136px + env(safe-area-inset-bottom))}.invLapis .w3-chips{margin:10px -16px 0;padding:2px 16px 8px}.invLapis .w3-chips.rapat{flex-wrap:wrap;overflow:visible;margin:0;padding:0}.invLapis .w3-chip{box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}'
      + '.invLb{display:block;font-size:13.5px;font-weight:700;color:var(--w3-rd);margin:16px 2px 7px}.invLb i{font-style:normal;font-size:12px;font-weight:800;color:var(--tMerah);margin-left:5px}.invLb.awal{margin-top:0}.invKt{font-size:13.5px;line-height:1.5;color:var(--w3-rd)}.invKt b{color:var(--w3-tk)}.invLapis .w3-isian{font-family:inherit;min-width:0}.invLapis textarea.w3-isian{min-height:64px;resize:vertical}.invDua{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.invMrh{color:var(--tMerah)!important}.invPl{display:flex!important;align-items:center;justify-content:space-between;gap:8px;text-align:left!important;cursor:pointer}.invPl span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.invPl svg{width:18px;flex:none;color:var(--w3-tt)}'
      + '.invTb{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:10px;margin-top:14px}.invTb>*{min-height:48px;box-sizing:border-box;display:flex!important;align-items:center;justify-content:center;gap:7px;text-align:center!important;border-radius:15px;padding:6px 10px!important;font-weight:800;font-size:14px;line-height:1.2;cursor:pointer;color:var(--w3-tk);background:var(--w3-kr)!important;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr),0 3px 0 var(--w3-tebal)}.invTb>.utama{color:#fff!important;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))!important;box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 4px 0 var(--w3-u3)}.invTb>.merah{color:var(--tMerah)!important}.invTb>*:active{transform:translateY(3px)}.invTb svg{width:20px;flex:none}.invTb>:disabled{opacity:.5}'
      /* rak per divisi */
      + '.invRk{display:flex;align-items:center;gap:9px;margin:20px 4px 10px;font-size:15.5px;font-weight:800;color:var(--w3-tk)}.invRk:before{content:"";width:7px;height:20px;border-radius:5px;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u3))}.invRk em{font-style:normal;font-size:12.5px;font-weight:800;color:var(--w3-rd);background:var(--w3-gr);border-radius:99px;padding:2px 9px}.invIt{display:flex!important;width:100%;gap:12px;align-items:center;text-align:left!important;color:var(--w3-tk);padding:12px 14px!important;margin-bottom:10px;border-radius:20px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2))!important;box-shadow:var(--w3-timbul);box-sizing:border-box}button.invIt,.invIt[data-g]{cursor:pointer}.invIt .tx>b{font-size:15px}.invIt .w3-lenc{align-self:center;white-space:normal;text-align:center;max-width:96px}.invTh{width:54px;height:54px;border-radius:15px;object-fit:cover;flex:none;background:var(--w3-bg);box-shadow:0 0 0 3px #fff,0 4px 9px rgba(8,28,70,.35)}.invKd{display:inline-block;font-size:12px;font-weight:800;background:var(--w3-gr);border-radius:7px;padding:1px 7px;margin-right:6px}'
      + '.invBr{display:block!important;width:100%;text-align:left!important;padding:8px 0!important;color:var(--w3-tk)}.invBr .w3-meterK span{overflow-wrap:anywhere}.invBr+.invBr{border-top:1.5px dashed var(--w3-gr)}'
      /* papan kemajuan menempel di atas */
      + '.invProg{position:sticky;top:calc(8px + env(safe-area-inset-top));z-index:4;border-radius:20px;padding:12px 16px 14px;margin:0 0 14px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 12px 18px -10px rgba(8,28,70,.5)}.invProg p{margin:7px 0 0;font-size:13px;font-weight:700;color:var(--tMerah)}'
      /* kartu ceklis: dua tombol tekan */
      + '.invCk{position:relative;border-radius:22px;padding:14px;margin-bottom:13px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}.invCk.ok{box-shadow:var(--w3-timbul),0 0 0 2.5px #1c9c58}.invCk.bad{box-shadow:var(--w3-timbul),0 0 0 2.5px #e8a224}.invCk .at{display:flex;gap:12px;align-items:center}.invCk .at .tx>b{font-size:15.5px}.invQ{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:13px}.invQ button{min-height:52px;border-radius:16px;display:flex;align-items:center;justify-content:center;gap:7px;text-align:center!important;font-weight:800;font-size:14.5px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2))!important;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr),0 4px 0 var(--w3-tebal);color:var(--w3-tk)}.invQ svg{width:20px;flex:none}.invQ button:active{transform:translateY(3px)}.invQ .okA{color:#fff!important;background:linear-gradient(180deg,#23a866,#0d7a40)!important;box-shadow:0 2px 4px rgba(0,0,0,.35) inset,0 1px 0 #07552a;transform:translateY(3px)}.invQ .badA{color:#3d2400!important;background:linear-gradient(180deg,#ffc95a,#ea9f1c)!important;box-shadow:0 2px 4px rgba(90,50,0,.35) inset,0 1px 0 #8f5a00;transform:translateY(3px)}'
      + '.invSt{display:grid;grid-template-columns:48px minmax(0,1fr) 48px;gap:7px;align-items:center}.invSt input{text-align:center;font-weight:800!important;font-size:19px!important;padding:6px 2px!important;min-height:50px}.invSt button{height:48px;border-radius:15px;display:grid!important;place-items:center;text-align:center!important;font-size:24px;font-weight:800;line-height:1;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2))!important;color:var(--w3-tk);box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr),0 3px 0 var(--w3-tebal)}.invSt button:active{transform:translateY(3px)}'
      + '.invKm{margin-top:12px;border-radius:18px;padding:4px 12px;background:var(--w3-bg);box-shadow:0 2px 4px rgba(8,28,70,.16) inset}.invKr{padding:12px 0}.invKr+.invKr{border-top:1.5px dashed var(--w3-tp)}.invKr>b{display:block;font-size:14px;margin-bottom:8px}.invKr.bad>b{color:var(--tMerah)}.invKr .dua{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:10px}.invKr select{min-height:50px;padding:8px 10px!important;font-size:14.5px!important}'
      + '.invBh{margin-top:10px;width:100%;min-height:46px;border-radius:14px;font-weight:800;font-size:13.5px;text-align:center!important;background:var(--w3-kr)!important;color:var(--w3-tk);box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}.invBh em{font-style:normal;color:var(--tMerah)}'
      + '.invDs{flex-wrap:wrap}.invDs p{flex:1 0 100%;margin:0;text-align:center;font-size:14px;font-weight:700;color:var(--tMerah)}.invDs .w3-kedua{flex:.62}'
      /* formulir barang */
      + '.invCp{display:flex;flex-wrap:wrap;gap:8px}.invCp>span{display:inline-flex;align-items:center;gap:2px;border-radius:99px;padding:2px 2px 2px 14px;font-size:14px;font-weight:700;background:var(--w3-kr);box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}.invCp>span button{min-width:40px;height:40px;border-radius:99px;display:grid!important;place-items:center;color:var(--tMerah);font-weight:800;font-size:13px;text-align:center!important;padding:0 8px!important}.invCp>span svg{width:17px}.invFt{position:relative;border-radius:20px;padding:8px;background:#fff;box-shadow:var(--w3-timbul),0 10px 20px -8px rgba(8,28,70,.5)}.invFt img{display:block;width:100%;max-height:260px;object-fit:contain;border-radius:14px;background:#e9eef6}.invKf{display:grid;grid-template-columns:minmax(0,1fr) 72px 46px;gap:8px;margin-top:10px}.invKf button{border-radius:15px;display:grid!important;place-items:center;color:var(--tMerah);background:var(--w3-kr)!important;box-shadow:var(--w3-timbul),0 0 0 1px var(--w3-gr)}.invKf button svg{width:20px}.invKf input:nth-child(2){text-align:center;padding:8px 4px!important}.invMt{display:grid;grid-template-columns:minmax(0,1fr) 108px;gap:8px;margin-top:10px}.invMt button{border-radius:15px;font-weight:800;font-size:14px;text-align:center!important;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))!important;box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 3px 0 var(--w3-u3)}'
      + '.invSr{border-radius:18px;margin-top:8px;max-height:270px;overflow:auto;background:var(--w3-bg);padding:6px;box-shadow:0 2px 4px rgba(8,28,70,.16) inset}.invSr button{display:block;width:100%;text-align:left!important;padding:11px 12px!important;border-radius:13px;font-size:14px;font-weight:700;color:var(--w3-tk);background:var(--w3-kr)!important;margin-bottom:6px}.invSr small{display:block;color:var(--w3-rd);font-size:12.5px;font-weight:600}'
      + '.invCt{flex:none;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;color:#fff;background:var(--w3-bg);box-shadow:0 2px 4px rgba(8,28,70,.3) inset,0 0 0 1.5px var(--w3-tp)}.invCt svg{width:19px}.invCt.on{background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 3px 0 var(--w3-u3)}'
      + '.invZoom{position:fixed;inset:0;z-index:9999;background:rgba(3,9,20,.94);display:flex;align-items:center;justify-content:center;padding:16px}.invZoom img{max-width:100%;max-height:100%;object-fit:contain;border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.7)}.invZoom button{position:absolute;top:calc(14px + env(safe-area-inset-top));left:14px;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;color:#fff;background:rgba(255,255,255,.22)!important}.invZoom svg{width:24px}'
      + '.invPick .ls{overflow:auto;max-height:52vh;margin-top:12px}.invPick .ls button{display:block;width:100%;text-align:left!important;padding:14px 12px!important;border-bottom:1.5px dashed var(--w3-gr);color:var(--w3-tk);font-size:15px;font-weight:700}.invYakin .w3-utama,.invYakin .w3-kedua{width:100%;margin-top:12px}.invYakin.msk{animation:invPu .2s ease-out}.invYakin.msk .w3-lembar{animation:invNa .34s cubic-bezier(.2,.9,.3,1.06)}@keyframes invPu{from{background:rgba(2,9,22,0)}}@keyframes invNa{from{transform:translateY(60%)}}@media(prefers-reduced-motion:reduce){.invYakin.msk,.invYakin.msk .w3-lembar{animation:none}}'
      + '@media(min-width:900px){.invGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px;align-items:start}.invYakin{align-items:center!important}.invYakin .w3-lembar{border-radius:28px}}@media(max-width:350px){.invQ button{font-size:13px;padding:0 4px!important}.invIt .w3-lenc{max-width:82px}.invKr .dua{grid-template-columns:1fr}}';
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  function gambar() {
    if (TAHAN) return;
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis invLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('input', ketik);
    }
    var siap = D && D.nyala !== false, hal = !siap ? '-' : SUB || VIEW, x = { dasar: '' }, isi;
    if (SELESAI && hal === 'ceklis') {
      if (!lapisEl.hasAttribute('data-suk')) { lapisEl.setAttribute('data-suk', '1'); lapisEl.classList.remove('invDsr'); lapisEl.innerHTML = W.sukses({ judul: 'Ceklis tersimpan', nama: SELESAI.cakupan, ket: SELESAI.nama, angkaHtml: '<span class="w3-rp">' + SELESAI.n + ' barang</span>', rinci: [['Lengkap dan baik', String(SELESAI.n - SELESAI.masalah)], ['Ada masalah', String(SELESAI.masalah)], ['Keterangan', esc(SELESAI.pesan)]], bawah: [{ t: 'Lihat hasil', attr: 'data-g="sesi:' + esc(SELESAI.sesiId) + '"', jenis: 'kedua' }, { t: 'Ceklis lagi', attr: 'data-g="ceklisLagi"' }] }); }
      return;
    }
    lapisEl.removeAttribute('data-suk');
    var g = lapisEl.querySelector('.w3-gulir'), y = g && !ATAS && lapisEl.getAttribute('data-hal') === hal ? g.scrollTop : 0; lapisEl.setAttribute('data-hal', hal);
    if (galat && !D) isi = W.gagal({ judul: 'Inventaris belum bisa dimuat', ket: galat, tombol: { t: 'Coba lagi', attr: 'data-g="ulang"' } });
    else if (!D) isi = W.memuat(4);
    else if (D.nyala === false) isi = W.kosong({ gambar: 'gudang', ikon: 'gudang', judul: 'Belum dibuka', ket: D.pesan || 'Belum dibuka.', tombol: D.web ? { t: 'Buka versi web', attr: 'data-g="web"' } : null });
    else if (SUB === 'form') isi = formHtml(x); else if (SUB === 'detail') isi = detailHtml();
    else isi = W.tab(TABS.map(function (t) { return { t: t[1], attr: 'data-g="tab:' + t[0] + '"' }; }), TABS.map(function (t) { return t[0]; }).indexOf(VIEW)) + '<div class="w3-kubus"><div>' + (VIEW === 'ceklis' ? ceklisHtml(x) : VIEW === 'barang' ? barangHtml() : VIEW === 'riwayat' ? riwayatHtml() : ringkasHtml()) + '</div></div>';
    lapisEl.classList.toggle('invDsr', !!x.dasar); var yk = !!(siap && VIEW === 'ceklis' && !SUB && CK && CK.konfirm);
    lapisEl.innerHTML = '<div class="w3-gulir">' + (function (k) { return k + '<main class="w3-isi' + (/w3-total/.test(k) ? ' w3-naik' : '') + '">'; })(kepalaHtml(hal)) + isi + '</main></div>' + x.dasar + (yk ? yakinHtml() : '')
      + (PIL ? pilihHtml() : '') + (ZOOM ? '<div class="invZoom" data-g="zoomTutup"><img alt="Foto barang" src="' + esc(ZOOM) + '"><button type="button" aria-label="Tutup">' + W.ikon('silang') + '</button></div>' : '');
    YAKINKINI = yk; var g2 = lapisEl.querySelector('.w3-gulir'); if (g2) g2.scrollTop = y; W.paralaks(lapisEl);
    if (PIL) { var c = lapisEl.querySelector('.invPick input'); if (c && PIL.daftar.length > 8) setTimeout(function () { try { c.focus(); } catch (e) { /* */ } }, 60); }
  }
  /** pindah layar: fn mengubah keadaan dulu (gambar di dalamnya ditahan), lalu layar baru digambar sekali bersama geraknya */
  function pindah(arah, dari, fn) { TAHAN++; try { if (fn) fn(); } finally { TAHAN--; } if (!lapisEl) return; var e0 = lapisEl; W.ganti(lapisEl, function () { if (lapisEl !== e0) return; ATAS = arah === 'maju'; gambar(); ATAS = false; }, { arah: arah, dari: dari }); }
  function keAtas() { if (TAHAN) return; var g = lapisEl && lapisEl.querySelector('.w3-gulir'); if (g) g.scrollTop = 0; }
  function angkaCk() { var p = progres(); return '<b>' + p.sudah + ' <i>dari ' + p.total + ' dicek</i></b>'; }
  function kepalaHtml(hal) {
    var o = { judul: 'Ceklis Inventaris', kecil: 'Aset kantor', kembali: 'data-g="kembali"' }, d = (D && D.dash) || {}, hd = DT && DT.data && DT.data.head, n;
    if (hal === 'form') { o.judul = FM && FM.id ? 'Ubah barang' : 'Tambah barang'; o.pendek = true; return W.kepala(o); }
    if (hal === 'detail') { o.judul = hd ? hd.yangMengecek : 'Hasil ceklis'; o.kecil = hd ? 'Ceklis ' + hd.tanggal : 'Memuat'; o.pendek = true; return W.kepala(o); }
    o.gambar = 'gudang'; o.ikon = 'gudang';
    if (hal === '-') { o.label = galat && !D ? 'Belum tersambung' : D ? 'Aset kantor' : 'Memuat'; o.angkaHtml = '<b class="teks">' + (galat && !D ? 'Coba lagi' : D ? 'Belum dibuka' : 'Sebentar ya') + '</b>'; }
    else if (hal === 'ceklis') { if (!CK) siapCK(''); o.label = labelCakupan(); o.angkaHtml = angkaCk(); if (CK.nama) o.ketHtml = 'Dicek oleh ' + esc(CK.nama); }
    else if (hal === 'riwayat') { n = sesiTersaring().length; o.label = RW.dari || RW.sampai ? 'Ceklis di rentang ini' : 'Semua ceklis'; o.angkaHtml = '<b>' + W.ribu(n) + ' <i>sesi</i></b>'; if (n !== (D.sesi || []).length) o.ketHtml = 'dari ' + (D.sesi || []).length + ' sesi tersimpan'; }
    else { o.label = 'Barang terdaftar'; o.angkaHtml = '<b>' + W.ribu(d.totalItem || 0) + ' <i>jenis</i></b>'; o.ketHtml = W.ribu(d.totalQty || 0) + ' unit/pcs di ' + (d.totalDivisi || 0) + ' divisi'; }
    return W.kepala(o);
  }
  function tutup() { if (!lapisEl) return false; var d = lapisEl; lapisEl = null; PIL = null; ZOOM = ''; SELESAI = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); return true; }
  /** Back (tombol kembali / Back HP): pemilih, foto, tanya simpan, form/detail, tab Ringkasan, lalu tutup. */
  function kembali() {
    if (!lapisEl) return false;
    if (PIL) { PIL = null; gambar(); return true; }
    if (ZOOM) { ZOOM = ''; gambar(); return true; }
    if (CK && CK.konfirm && VIEW === 'ceklis' && !SUB) { CK.konfirm = false; gambar(); return true; }
    if ((FM && FM.sibuk) || (CK && CK.sibuk)) { roti('Tunggu, sedang menyimpan.'); return true; }
    if (SUB) { pindah('mundur', null, function () { SUB = ''; FM = null; }); return true; }
    if (VIEW !== 'ringkas') { pindah('mundur', null, function () { VIEW = 'ringkas'; SELESAI = null; }); return true; }
    return tutup();
  }

  /* ---------- pemilih (dropdown dengan cari) ---------- */
  function pilih(o) {
    if (window.WHL_PEMILIH && window.WHL_PEMILIH.buka) { window.WHL_PEMILIH.buka({ judul: o.judul, daftar: o.daftar, nilai: o.nilai || '', baru: o.baru || '', ket: o.ket || '', pilih: o.pilih, tambah: o.tambah }); return; }
    PIL = o; PIL.q = ''; gambar();
  }
  function pilihHtml() {
    var q = String(PIL.q || '').toLowerCase().split(/\s+/).filter(Boolean), L = PIL.daftar.filter(function (x) { var t = String(x).toLowerCase(); return q.every(function (w) { return t.indexOf(w) >= 0; }); });
    return '<div class="w3-tirai invPick" data-g="pilTutup"><div class="w3-lembar bx"><h3>' + esc(PIL.judul) + '</h3><input class="w3-isian" type="search" data-pq="1" placeholder="Cari…" aria-label="Cari" value="' + esc(PIL.q || '') + '"><div class="ls">'
      + L.map(function (x) { return '<button type="button" data-g="pilV:' + PIL.daftar.indexOf(x) + '">' + esc(x) + (x === PIL.nilai ? ' (dipakai)' : '') + '</button>'; }).join('')
      + (!L.length ? '<p class="invKt" style="padding:14px 4px">Tidak ada yang cocok.</p>' : '') + (PIL.baru ? '<button type="button" data-g="pilBaru">' + esc(PIL.baru) + '</button>' : '') + (PIL.ket ? '<p class="invKt" style="padding:10px 4px">' + esc(PIL.ket) + '</p>' : '') + '</div></div></div>';
  }
  function thumb(it) { return it && it.foto ? '<img class="invTh" loading="lazy" src="' + esc(it.foto) + '" alt="" data-g="zoom:' + esc(it.id) + '" onerror="this.style.visibility=\'hidden\'">' : W.foto((it && it.nama) || '?'); }
  function kode(k) { return k ? '<span class="invKd">' + esc(k) + '</span>' : ''; }
  function rak(g) { return '<div class="invRk" data-gr="1">' + esc(g.nama) + '<em>' + g.items.length + '</em></div>'; }
  function gabung(L) { return esc(L.filter(Boolean).join(', ')); }

  /* ---------- RINGKASAN ---------- */
  function ringkasHtml() {
    var d = D.dash || {}, t = d.ceklisTerakhir, M = d.itemBermasalah || [], K = { baik: 0, kurang: 0, parah: 0, belum: 0 }, h = '';
    (D.items || []).forEach(function (it) { var k = it.kondisiTerakhir; K[!k ? 'belum' : KOND_OK.indexOf(k) > -1 ? 'baik' : k === 'Kurang Baik' ? 'kurang' : 'parah']++; });
    h += W.pilihan([{ t: 'Mulai ceklis', k: 'Cek jumlah dan kondisi', ikon: 'centang', attr: 'data-g="tab:ceklis"' }, { t: 'Tambah barang', k: 'Aset baru', ikon: 'kotak', attr: 'data-g="tambah"' }], 2);
    if (d.belumDicek) h += W.pesan('awas', d.belumDicek + ' barang belum pernah dicek', 'Mulai ceklis per divisi atau per ruangan supaya cepat habis.');
    var dn = W.donat([{ n: K.baik, l: 'Baik / baru', warna: '#17a06a' }, { n: K.kurang, l: 'Kurang baik', warna: '#e8a224' }, { n: K.parah, l: 'Rusak / hilang', warna: '#d6423c' }, { n: K.belum, l: 'Belum dicek', warna: '#7b8ba5' }], { tengah: W.ribu((D.items || []).length), ket: 'barang', judul: 'Kondisi terakhir barang' });
    h += '<div class="invGrid"><div>' + (dn ? '<div class="w3-kotak" data-w3u><h3>Kondisi terakhir</h3>' + dn + '</div>' : '');
    h += '<div class="w3-kotak" data-w3u><h3>Ceklis terakhir' + (t ? (t.jumlahBermasalah ? W.lencana(t.jumlahBermasalah + ' bermasalah', 'merah') : W.lencana('Semua aman', 'hijau')) : '') + '</h3>' + (t ? W.struk([['Tanggal', esc(t.tanggal)], ['Dicek oleh', esc(t.yangMengecek)], ['Cakupan', esc(t.cakupan)]], ['Barang', String(t.totalItem)]) + '<div class="invTb"><button type="button" data-g="sesi:' + esc(t.sesiId) + '">Lihat hasilnya</button></div>' : '<p class="invKt">Belum ada ceklis.</p>') + '</div></div><div>';
    [['Per divisi', d.perDepartemen, 'dept'], ['Per ruangan', d.perRuangan, 'ruang']].forEach(function (p) {
      var A = p[1] || [], mx = A.reduce(function (m, x) { return Math.max(m, x.item); }, 1), T = LEBIH[p[2]] ? A : A.slice(0, 6); if (!A.length) return;
      h += '<div class="w3-kotak" data-w3u><h3>' + p[0] + '</h3>' + T.map(function (x) { return '<button type="button" class="invBr" data-g="lihat:' + p[2] + ':' + esc(x.nama) + '">' + W.meter({ kiri: x.nama, kanan: x.item + (x.bermasalah ? ', ' + x.bermasalah + ' masalah' : ''), persen: x.item * 100 / mx, warna: x.bermasalah ? '#e8a224' : '' }) + '</button>'; }).join('') + (A.length > 6 ? '<div class="invTb"><button type="button" data-g="lebih:' + p[2] + '">' + (LEBIH[p[2]] ? 'Ringkas' : 'Lihat semua ' + A.length) + '</button></div>' : '') + '</div>';
    });
    h += '</div></div><div class="invRk">Perlu perhatian<em>' + M.length + '</em></div>';
    h += M.length ? '<div class="invGrid">' + M.slice(0, LEBIH.masalah ? 40 : 8).map(function (x) { return '<button type="button" class="invIt" data-g="edit:' + esc(x.id) + '"><span class="tx"><b>' + kode(x.kode) + esc(x.nama) + '</b><small>' + gabung([x.departemen, x.ruangan]) + '</small>' + (x.catatan ? '<small>“' + esc(x.catatan) + '”</small>' : '') + '</span>' + chipKondisi(x.kondisi) + '</button>'; }).join('') + '</div>' + (M.length > 8 ? '<div class="invTb" style="margin:0 0 16px"><button type="button" data-g="lebih:masalah">' + (LEBIH.masalah ? 'Ringkas' : 'Lihat ' + Math.min(40, M.length) + ' barang') + '</button></div>' : '') : W.pesan('baik', 'Aman semua', 'Tidak ada barang rusak, hilang, atau kurang baik.');
    return h + '<div class="w3-kotak" data-w3u><h3>Data yang sama dengan web</h3><p class="invKt">Isi dari sini langsung tampil di web Ceklis Inventaris, dan sebaliknya.</p><div class="invTb"><button type="button" data-g="sheet">Buka sheet database</button><button type="button" data-g="web">Versi web (impor Excel)</button></div></div>';
  }

  /* ---------- CEKLIS ---------- */
  function kunciDraft(c) { return 'whlInvDraft_' + SIAPA.replace(/[^A-Z0-9]/g, '') + '_' + (c || 'ALL'); }
  function simpanDraft() { try { localStorage.setItem(kunciDraft(CK.cakupan), JSON.stringify({ nama: CK.nama, state: CK.state })); } catch (e) { /* */ } }
  function muatDraft(c) { try { var d = JSON.parse(localStorage.getItem(kunciDraft(c)) || 'null'); if (d && d.state) return d; } catch (e) { /* */ } return null; }
  function hapusDraft() { try { localStorage.removeItem(kunciDraft(CK.cakupan)); } catch (e) { /* */ } }
  function siapCK(c) {
    var dr = muatDraft(c || '');
    CK = { cakupan: c || '', nama: (dr && dr.nama) || (CK && CK.nama) || (D && D.saya) || '', state: (dr && dr.state) || {}, cari: '', konfirm: false, cid: '', sibuk: false, pesan: '', draft: !!(dr && Object.keys(dr.state).length) };
  }
  function itemsCakupan() {
    var v = CK.cakupan, L = D.items || []; if (!v) return L;
    var j = v.slice(0, 2), n = v.slice(2); return L.filter(function (it) { return j === 'R:' ? it.ruangan === n : it.departemen === n; });
  }
  function labelCakupan() { var v = CK.cakupan; return !v ? 'Semua Divisi' : (v.slice(0, 2) === 'R:' ? 'Ruangan ' : 'Divisi ') + v.slice(2); }
  function kompAwal(it) { return (it.komponen || []).map(function (k) { return { n: k.n, q: Number(k.q) || 1, a: Number(k.q) || 1, k: 'Baik' }; }); }
  function kompMasalah(L) { return (L || []).filter(function (k) { return k.a < k.q || KOND_OK.indexOf(k.k) < 0; }); }
  function stateOf(it) { var s = CK.state[it.id]; if (!s) s = CK.state[it.id] = {}; if (s.aktual == null) s.aktual = it.jumlahTarget; if (!s.kondisi) s.kondisi = it.kondisiTerakhir === 'Baru' ? 'Baru' : 'Baik'; return s; }
  function cocokCari(it, q) { if (!q) return true; var t = (it.nama + ' ' + it.kode + ' ' + it.brand + ' ' + it.ruangan + ' ' + it.departemen + ' ' + (it.penanggungJawab || []).join(' ')).toLowerCase(); return q.split(/\s+/).every(function (w) { return t.indexOf(w) >= 0; }); }
  function progres() {
    var L = itemsCakupan(), sudah = 0, mas = 0; L.forEach(function (it) { var s = CK.state[it.id]; if (s && s.st) { sudah++; if (s.st === 'bad') mas++; } });
    return { total: L.length, sudah: sudah, masalah: mas };
  }
  function progHtml() { var p = progres(); return '<div class="invProg" id="invProg">' + W.meter({ kiri: labelCakupan(), kanan: p.sudah + ' / ' + p.total + ' dicek', persen: p.total ? p.sudah * 100 / p.total : 0, warna: p.masalah ? '#e8a224' : '#17a06a' }) + (p.masalah ? '<p>' + p.masalah + ' masalah</p>' : '') + '</div>'; }
  function pilBtn(g, teks, label) { return '<button type="button" class="w3-isian invPl" data-g="' + g + '" aria-label="' + esc(label) + '"><span>' + esc(teks) + '</span>' + W.ikon('bawah') + '</button>'; }
  function daftarCakupan() {
    var dept = {}, ruang = {}, L = [['', 'Semua (' + (D.items || []).length + ' barang)']]; (D.items || []).forEach(function (it) { if (it.departemen) dept[it.departemen] = (dept[it.departemen] || 0) + 1; if (it.ruangan) ruang[it.ruangan] = (ruang[it.ruangan] || 0) + 1; });
    Object.keys(dept).sort().forEach(function (d) { L.push(['D:' + d, 'Divisi ' + d + ' (' + dept[d] + ')']); }); Object.keys(ruang).sort().forEach(function (d) { L.push(['R:' + d, 'Ruangan ' + d + ' (' + ruang[d] + ')']); }); return L;
  }
  function ceklisHtml(x) {
    if (!CK) siapCK('');
    var L = itemsCakupan(), kini = daftarCakupan().filter(function (c) { return c[0] === CK.cakupan; })[0];
    var h = '<div class="w3-kotak" data-w3u><label class="invLb awal">Yang dicek</label>' + pilBtn('pilihCakupan', kini ? kini[1] : labelCakupan(), 'Cakupan ceklis')
      + '<label class="invLb">Yang mengecek<i>wajib</i></label>' + pilBtn('pilihPengecek', CK.nama || 'Pilih nama…', 'Yang mengecek')
      + (CK.draft ? '<p class="invKt" style="margin-top:12px"><b>Draf sebelumnya dipulihkan dari HP ini.</b></p>' : '') + '</div>';
    if (!L.length) return h + W.kosong({ gambar: 'gudang', ikon: 'gudang', judul: 'Belum ada barang', ket: 'Belum ada barang di cakupan ini. Tambah di tab Barang.' });
    h += progHtml() + '<input class="w3-isian" type="search" data-ck="cari" placeholder="Cari barang, kode, ruangan, PIC" aria-label="Cari barang" value="' + esc(CK.cari) + '">';
    h += '<div id="invCkDaftar">' + grup(L, 'departemen', 'Tanpa divisi').map(function (g) { return rak(g) + '<div class="invGrid">' + g.items.map(kartuCk).join('') + '</div>'; }).join('') + '</div>';
    x.dasar = W.bawah([{ t: YAKIN === 'ckReset' ? 'Ketuk lagi' : 'Kosongkan', attr: 'data-g="ckReset"', jenis: 'kedua', mati: CK.sibuk }, { html: CK.sibuk ? '<span class="putar"></span> Menyimpan…' : 'Simpan ceklis', attr: 'data-g="ckKirim"', mati: CK.sibuk }]).replace('class="w3-dasar">', 'class="w3-dasar invDs">' + (CK.pesan ? '<p id="invCkPesan" role="alert">' + esc(CK.pesan) + '</p>' : ''));
    return h;
  }
  function yakinHtml() {
    var p = progres();
    return '<div class="w3-tirai invYakin' + (YAKINKINI ? '' : ' msk') + '"><div class="w3-lembar" role="dialog" aria-modal="true"><h3>Masih ada ' + (p.total - p.sudah) + ' barang belum dicek</h3>' + W.meter({ kiri: 'Sudah dicek', kanan: p.sudah + ' / ' + p.total, persen: p.total ? p.sudah * 100 / p.total : 0, warna: '#17a06a' })
      + '<p class="invKt" style="margin-top:12px">Simpan yang sudah dicek = hanya ' + p.sudah + ' barang itu masuk riwayat, sisanya tetap belum dicek.</p><button type="button" class="w3-utama" data-g="ckKirimSebagian"' + (p.sudah ? '' : ' disabled') + '><span>Simpan yang sudah dicek (' + p.sudah + ')</span></button><button type="button" class="w3-kedua" data-g="ckKirimSemua"><span>Tandai semua lengkap</span></button><button type="button" class="w3-kedua" data-g="ckBatalKirim"><span>Kembali cek</span></button></div></div>';
  }
  function kondSel(attr, kini) { return '<select class="w3-isian" ' + attr + ' aria-label="Kondisi">' + kondisiList().map(function (x) { return '<option' + (x === kini ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>'; }
  function kartuCk(it) {
    var s = CK.state[it.id] || {}, st = s.st || '', kondisi = s.kondisi || (it.kondisiTerakhir === 'Baru' ? 'Baru' : 'Baik'), aktual = s.aktual != null ? s.aktual : it.jumlahTarget, id = esc(it.id);
    var komp = (it.komponen || []).length ? (s.komp && s.komp.length === it.komponen.length ? s.komp : kompAwal(it)) : [], km = kompMasalah(komp).length;
    var h = '<div class="invCk ' + (st === 'ok' ? 'ok' : st === 'bad' ? 'bad' : '') + '" id="invCk_' + id + '"' + (cocokCari(it, CK.cari.toLowerCase().trim()) ? '' : ' hidden') + '><div class="at">' + thumb(it) + '<span class="tx"><b>' + kode(it.kode) + esc(it.nama) + '</b><small>' + it.jumlahTarget + ' ' + gabung([it.satuan, it.brand, it.ruangan]) + '</small><small>' + gabung([(it.penanggungJawab || []).join(', '), it.kondisiTerakhir ? 'terakhir ' + it.kondisiTerakhir : 'belum pernah dicek']) + '</small></span></div>'
      + '<div class="invQ"><button type="button" class="' + (st === 'ok' ? 'okA' : '') + '" aria-pressed="' + (st === 'ok') + '" data-g="ck:' + id + ':ok">' + W.ikon('cek') + 'Lengkap</button><button type="button" class="' + (st === 'bad' ? 'badA' : '') + '" aria-pressed="' + (st === 'bad') + '" data-g="ck:' + id + ':bad">' + W.ikon('awas') + 'Ada masalah</button></div>';
    if (komp.length) h += '<button type="button" class="invBh" aria-expanded="' + !!s.kompBuka + '" data-g="komp:' + id + '">' + (s.kompBuka ? 'Tutup isi' : 'Cek isi') + ' (' + komp.length + ' komponen)' + (km ? ' <em>' + km + ' bermasalah</em>' : '') + '</button>';
    if (komp.length && s.kompBuka) h += '<div class="invKm">' + komp.map(function (k, i) {
      var bad = k.a < k.q || KOND_OK.indexOf(k.k) < 0;
      return '<div class="invKr' + (bad ? ' bad' : '') + '"><b>' + esc(k.n) + ', harusnya ' + k.q + '</b><div class="dua"><span class="invSt"><button type="button" data-g="kstep:' + id + ':' + i + ':-1" aria-label="Kurangi">−</button><input class="w3-isian" inputmode="numeric" data-ka="' + id + ':' + i + '" value="' + k.a + '" aria-label="Jumlah ada"><button type="button" data-g="kstep:' + id + ':' + i + ':1" aria-label="Tambah">+</button></span>' + kondSel('data-kk="' + id + ':' + i + '"', k.k) + '</div></div>';
    }).join('') + '</div>';
    if (st === 'bad') h += '<label class="invLb">Jumlah yang ada, dari ' + it.jumlahTarget + '</label><span class="invSt" style="max-width:260px"><button type="button" data-g="step:' + id + ':-1" aria-label="Kurangi">−</button><input class="w3-isian" inputmode="numeric" data-ca="' + id + '" value="' + aktual + '" aria-label="Jumlah ada"><button type="button" data-g="step:' + id + ':1" aria-label="Tambah">+</button></span>'
      + '<label class="invLb">Kondisi</label><div class="w3-chips rapat">' + kondisiList().map(function (x, i) { return '<button type="button" class="w3-chip' + (x === kondisi ? ' on' : '') + '" aria-pressed="' + (x === kondisi) + '" data-g="cc:' + id + ':' + i + '">' + esc(x) + '</button>'; }).join('') + '</div>'
      + '<textarea class="w3-isian" data-cn="' + id + '" maxlength="500" placeholder="Catatan masalah (boleh kosong)" aria-label="Catatan masalah" style="margin-top:12px">' + esc(s.catatan || '') + '</textarea>' + (s.catatanAuto ? '<p class="invKt invMrh" style="margin-top:8px">' + esc(s.catatanAuto) + '</p>' : '');
    return h + '</div>';
  }
  function gambarKartu(id) {
    var it = item(id), el = document.getElementById('invCk_' + id); if (!it || !el) { gambar(); return; }
    var t = document.createElement('div'); t.innerHTML = kartuCk(it); el.parentNode.replaceChild(t.firstChild, el);
    var p = document.getElementById('invProg'); if (p) { var t2 = document.createElement('div'); t2.innerHTML = progHtml(); p.parentNode.replaceChild(t2.firstChild, p); }
    var at = lapisEl && lapisEl.querySelector('.w3-total>b'); if (at) at.outerHTML = angkaCk();
    if (CK.konfirm) { CK.konfirm = false; gambar(); }
  }
  function setCek(id, st) {
    var it = item(id); if (!it) return; var s = stateOf(it); s.st = st;
    if (st === 'ok') { s.komp = kompAwal(it); s.catatanAuto = ''; s.aktual = it.jumlahTarget; s.kondisi = it.kondisiTerakhir === 'Baru' ? 'Baru' : 'Baik'; s.catatan = ''; }
    simpanDraft(); gambarKartu(id);
  }
  function ubahKomp(id) {
    var it = item(id), s = stateOf(it), M = kompMasalah(s.komp);
    if (M.length) {
      s.st = 'bad'; if (KOND_OK.indexOf(s.kondisi) > -1) s.kondisi = 'Kurang Baik';
      s.catatanAuto = 'Komponen: ' + M.map(function (k) { return k.n + (k.a < k.q ? ' (' + k.a + '/' + k.q + ')' : '') + (KOND_OK.indexOf(k.k) < 0 ? ' ' + k.k : ''); }).join(', ');
    } else s.catatanAuto = '';
    simpanDraft();
  }
  function kirimCeklis(L, sebagian) {
    if (!CK.nama) { CK.pesan = 'Pilih nama yang mengecek dulu.'; gambar(); return; }
    var items = L.map(function (it) {
      var s = stateOf(it);
      return { itemId: it.id, nama: it.nama, kategori: it.kategori, lokasi: it.lokasi, jumlahTarget: it.jumlahTarget, departemen: it.departemen, ruangan: it.ruangan, kode: it.kode, brand: it.brand, satuan: it.satuan,
        jenis: it.jenis || '', jumlahAktual: s.aktual, kondisi: s.kondisi, catatan: [s.catatan || '', s.catatanAuto || ''].filter(Boolean).join(' | '),
        komponenHasil: (it.komponen || []).length ? (s.komp && s.komp.length ? s.komp : kompAwal(it)) : [] };
    });
    var cakupan = labelCakupan() + (sebagian ? ' (sebagian: ' + items.length + ' item)' : '');
    if (!CK.cid) CK.cid = 'IV' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    CK.sibuk = true; CK.konfirm = false; CK.pesan = ''; gambar();
    panggil('submit', { cid: CK.cid, yangMengecek: CK.nama, cakupan: cakupan, items: items }, 120000).then(function (h) {
      CK.sibuk = false;
      if (!h || !h.ok) { CK.pesan = (h && h.pesan) || 'Belum tersimpan.'; gambar(); return; }
      var ms = items.filter(function (x) { return x.jumlahAktual < x.jumlahTarget || KOND_OK.indexOf(x.kondisi) < 0; }).length;
      hapusDraft(); var c = CK.cakupan, nm = CK.nama; CK = null; siapCK(c); CK.nama = nm; CK.draft = false;
      if (!lapisEl) { muat(true); return; }
      pindah('maju', null, function () { SELESAI = { pesan: h.pesan || 'Tersimpan.', sesiId: h.sesiId, cakupan: cakupan, nama: nm, n: items.length, masalah: ms }; VIEW = 'ceklis'; SUB = ''; });
      W.rayakan(lapisEl); muat(true);
    }, function (e) { CK.sibuk = false; CK.pesan = 'Belum tersimpan: ' + ((e && e.message) || 'cek sinyal') + '. Ketuk Simpan lagi (tidak akan dobel).'; gambar(); });
  }

  /* ---------- BARANG ---------- */
  function saringBarang() {
    var q = BR.cari.toLowerCase().trim();
    return (D.items || []).filter(function (it) {
      if (BR.dept && it.departemen !== BR.dept) return false; if (BR.ruang && it.ruangan !== BR.ruang) return false;
      if (BR.jenis === '-' ? it.jenis : BR.jenis && it.jenis !== BR.jenis) return false; return cocokCari(it, q);
    });
  }
  function daftarBarangHtml() {
    var L = saringBarang(); if (!L.length) return W.kosong({ gambar: 'gudang', ikon: 'gudang', judul: 'Tidak ada yang cocok', ket: 'Coba kata lain atau ganti saringannya.' });
    return '<p class="invKt" style="margin:12px 4px 0"><b>' + L.length + '</b> barang</p>' + grup(L, 'departemen', 'Tanpa divisi').map(function (g) {
      return rak(g) + '<div class="invGrid">' + g.items.map(function (it) {
        return '<div class="invIt" role="button" tabindex="0" data-g="edit:' + esc(it.id) + '">' + thumb(it) + '<span class="tx"><b>' + kode(it.kode) + esc(it.nama) + '</b><small>' + esc(it.jumlahTarget + ' ' + (it.satuan || '')) + (it.jenis ? ', ' + esc(it.jenis) : '') + (it.brand ? ', ' + esc(it.brand) : '') + (it.kategori ? ', ' + esc(it.kategori) : '') + '</small><small>' + gabung([it.ruangan, (it.penanggungJawab || []).join(', '), (it.komponen || []).length ? it.komponen.length + ' komponen' : '']) + '</small></span>' + chipKondisi(it.kondisiTerakhir) + '</div>';
      }).join('') + '</div>';
    }).join('');
  }
  function masterHtml(j, label) {
    var L = j === 'ruangan' ? D.ruanganList || [] : D.departemenList || [];
    return '<label class="invLb">' + label + ' (' + L.length + ')</label><div class="invCp">' + L.map(function (m) { var k = 'mh:' + j + ':' + m.id; return '<span>' + esc(m.nama) + '<button type="button" data-g="' + esc(k) + '" aria-label="Hapus ' + esc(m.nama) + '">' + (YAKIN === k ? 'Yakin?' : W.ikon('silang')) + '</button></span>'; }).join('')
      + '</div><div class="invMt"><input class="w3-isian" data-mn="' + j + '" maxlength="80" placeholder="' + label + ' baru" aria-label="' + label + ' baru" value="' + esc(BR.mNama[j]) + '"><button type="button" data-g="mt:' + j + '">Tambah</button></div>';
  }
  function barangHtml() {
    var sel = function (k, L, semua) { return '<select class="w3-isian" data-bf="' + k + '" aria-label="' + semua + '"><option value="">' + semua + '</option>' + L.map(function (v) { return '<option value="' + esc(v) + '"' + (BR[k] === v ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select>'; };
    var dl = {}, rl = {}; (D.items || []).forEach(function (it) { if (it.departemen) dl[it.departemen] = 1; if (it.ruangan) rl[it.ruangan] = 1; });
    return '<div class="w3-kotak" data-w3u><input class="w3-isian" type="search" data-bf="cari" placeholder="Cari nama, kode, brand, PIC" aria-label="Cari barang" value="' + esc(BR.cari) + '"><div class="invDua" style="margin-top:12px">' + sel('dept', Object.keys(dl).sort(), 'Semua divisi') + sel('ruang', Object.keys(rl).sort(), 'Semua ruangan') + '</div>'
      + W.chip([['', 'Semua jenis']].concat((D.jenisList || []).map(function (j) { return [j, j]; }), [['-', 'Belum diisi']]).map(function (j) { return { t: j[1], attr: 'data-g="bj:' + esc(j[0]) + '"', on: BR.jenis === j[0] }; }))
      + '<div class="invTb" style="margin-top:8px"><button type="button" class="utama" data-g="tambah">' + W.ikon('tambah') + 'Tambah barang</button><button type="button" data-g="masterBuka">' + (BR.master ? 'Tutup daftar' : 'Divisi dan ruangan') + '</button></div></div>'
      + (BR.master ? '<div class="w3-kotak"><h3>Divisi dan ruangan</h3>' + masterHtml('departemen', 'Divisi') + masterHtml('ruangan', 'Ruangan') + '<p class="invKt" style="margin-top:12px">Dihapus dari daftar = tidak muncul lagi di pilihan. Barang lama tetap memakai nama itu. Hapus = ketuk 2x.</p></div>' : '')
      + '<div id="invDaftar">' + daftarBarangHtml() + '</div>';
  }

  /* ---------- FORM BARANG ---------- */
  function bukaForm(id, dari) {
    var it = id ? item(id) : null;
    FM = it ? { id: it.id, nama: it.nama, jenis: it.jenis, kategori: it.kategori, kode: it.kode, brand: it.brand, jumlahTarget: String(it.jumlahTarget), satuan: it.satuan, lokasi: it.lokasi, departemen: it.departemen,
      ruangan: it.ruangan, pj: (it.penanggungJawab || []).slice(), kondisi: it.kondisiTerakhir || 'Baik', catatan: it.catatan, komponen: (it.komponen || []).map(function (k) { return { n: k.n, q: k.q }; }), fotoLama: it.foto, foto: '', hapusFoto: false }
      : { nama: '', jenis: '', kategori: '', kode: '', brand: '', jumlahTarget: '1', satuan: 'Unit', lokasi: 'Pool PT. WHL', departemen: BR.dept || '', ruangan: BR.ruang || '', pj: [], kondisi: 'Baik', catatan: '', komponen: [], fotoLama: '', foto: '', hapusFoto: false };
    FM.pesan = ''; FM.sibuk = false; pindah('maju', dari, function () { SUB = 'form'; });
  }
  function fIn(k, label, ph, wajib, mode) { return '<label class="invLb">' + label + (wajib ? '<i>wajib</i>' : '') + '</label><input class="w3-isian" data-f="' + k + '"' + (mode ? ' inputmode="' + mode + '"' : '') + ' maxlength="150" aria-label="' + label + '" value="' + esc(FM[k]) + '" placeholder="' + esc(ph || '') + '">'; }
  function fSel(k, label) { return '<label class="invLb">' + label + '</label>' + pilBtn('fpil:' + k, FM[k] || 'Pilih…', label); }
  function saranHtml() {
    var q = String(FM.nama || '').trim().toUpperCase(); if (!q || FM.id || FM.saranTutup) return '';
    var kata = q.split(/\s+/), seen = {}, L = [];
    (D.items || []).forEach(function (it) { var k = it.nama.toUpperCase(); if (seen[k] || !kata.every(function (w) { return k.indexOf(w) >= 0; })) return; seen[k] = 1; L.push(it); });
    if (!L.length) return '';
    return '<div class="invSr">' + L.slice(0, 8).map(function (it) { return '<button type="button" data-g="saran:' + esc(it.id) + '">' + esc(it.nama) + '<small>' + gabung([it.kategori, it.departemen, it.ruangan, it.jumlahTarget + ' ' + it.satuan, (it.komponen || []).length ? it.komponen.length + ' komponen' : '']) + '</small></button>'; }).join('') + '<button type="button" data-g="saranTutup">Tutup saran<small>Lanjut ketik = barang baru</small></button></div>';
  }
  function formHtml(x) {
    var f = FM, foto = f.foto || (!f.hapusFoto && f.fotoLama), kSalin = {};
    var salin = (D.items || []).filter(function (it) { if (!(it.komponen || []).length || String(it.id) === String(f.id)) return false; var k = it.nama.toUpperCase() + '|' + it.komponen.length; if (kSalin[k]) return false; kSalin[k] = 1; return true; });
    var h = '<div class="invGrid"><div><div class="w3-kotak" data-w3u><h3>Barang apa</h3>' + fIn('nama', 'Nama barang', 'mis. Kursi Kantor', true).replace('invLb"', 'invLb awal"') + '<div id="invSaran">' + saranHtml() + '</div>'
      + '<label class="invLb">Jenis<i>wajib</i></label>' + W.pilihan((D.jenisList || ['Perlengkapan', 'Peralatan']).map(function (j) { return { t: j, k: j === 'Peralatan' ? 'Alat kerja: tool, mesin' : j === 'Perlengkapan' ? 'Pendukung: APD, ATK' : '', attr: 'data-g="fjenis:' + esc(j) + '"', on: f.jenis === j }; }), 2)
      + '<label class="invLb awal">Jumlah<i>wajib</i></label><span class="invSt"><button type="button" data-g="fstp:-1" aria-label="Kurangi">−</button><input class="w3-isian" data-f="jumlahTarget" inputmode="numeric" maxlength="150" aria-label="Jumlah" value="' + esc(f.jumlahTarget) + '" placeholder="1"><button type="button" data-g="fstp:1" aria-label="Tambah">+</button></span>'
      + '<div class="invDua"><div>' + fSel('satuan', 'Satuan') + '</div><div>' + fSel('kategori', 'Kategori') + '</div></div><div class="invDua"><div>' + fIn('kode', 'Kode', 'mis. B1') + '</div><div>' + fIn('brand', 'Brand / merek', 'mis. Panasonic') + '</div></div></div>';
    h += '<div class="w3-kotak" data-w3u><h3>Foto barang</h3>' + (foto ? '<div class="invFt"><img src="' + esc(foto) + '" alt="Foto barang"></div>' : '<p class="invKt">Belum ada foto.</p>')
      + '<div class="invTb" style="grid-template-columns:repeat(auto-fit,minmax(92px,1fr))"><label class="utama">' + W.ikon('foto') + (foto ? 'Ganti' : 'Kamera') + '<input type="file" accept="image/*" capture="environment" data-ff="1" hidden></label><label>Galeri<input type="file" accept="image/*" data-ff="1" hidden></label>' + (foto ? '<button type="button" class="merah" data-g="fotoHapus">Hapus</button>' : '') + '</div></div></div><div>';
    h += '<div class="w3-kotak" data-w3u><h3>Di mana dan siapa</h3><div class="invDua"><div>' + fSel('departemen', 'Divisi').replace('invLb"', 'invLb awal"') + '</div><div>' + fSel('ruangan', 'Ruangan').replace('invLb"', 'invLb awal"') + '</div></div>' + fIn('lokasi', 'Lokasi', 'mis. Pool PT. WHL')
      + '<label class="invLb">Penanggung jawab (PIC)</label><div class="invCp">' + f.pj.map(function (n, i) { return '<span>' + esc(n) + '<button type="button" data-g="pjHapus:' + i + '" aria-label="Hapus ' + esc(n) + '">' + W.ikon('silang') + '</button></span>'; }).join('') + '<button type="button" class="w3-chip" data-g="pjTambah">Pilih staf</button></div></div>';
    h += '<div class="w3-kotak" data-w3u><h3>Kondisi sekarang</h3><div class="w3-chips rapat">' + kondisiList().map(function (q, i) { return '<button type="button" class="w3-chip' + (q === f.kondisi ? ' on' : '') + '" aria-pressed="' + (q === f.kondisi) + '" data-g="fkond:' + i + '">' + esc(q) + '</button>'; }).join('') + '</div><label class="invLb">Catatan</label><textarea class="w3-isian" data-f="catatan" maxlength="1000" aria-label="Catatan">' + esc(f.catatan) + '</textarea></div>';
    h += '<div class="w3-kotak" data-w3u><h3>Isi / komponen' + (f.komponen.length ? W.lencana(f.komponen.length + ' isi', 'abu') : '') + '</h3><p class="invKt">Untuk barang berisi banyak alat, mis. Tool Box. Saat ceklis, tiap komponen dicek jumlah dan kondisinya.</p>'
      + f.komponen.map(function (k, i) { return '<div class="invKf"><input class="w3-isian" data-kn="' + i + '" maxlength="120" value="' + esc(k.n) + '" placeholder="Nama komponen" aria-label="Nama komponen"><input class="w3-isian" data-kq="' + i + '" inputmode="numeric" value="' + esc(k.q) + '" aria-label="Jumlah"><button type="button" data-g="kfHapus:' + i + '" aria-label="Hapus komponen">' + W.ikon('silang') + '</button></div>'; }).join('')
      + '<div class="invTb"><button type="button" data-g="kfTambah">' + W.ikon('tambah') + 'Komponen</button>' + (salin.length ? '<button type="button" data-g="kfSalin">Salin dari barang lain</button>' : '') + '</div>'
      + (f.salinTanya ? '<div style="height:14px"></div>' + W.pesan('awas', 'Form sudah punya ' + f.komponen.length + ' komponen', 'Komponen dari <b>' + esc((item(f.salinTanya) || {}).nama) + '</b> mau diapakan?') + '<div class="invTb" style="margin-top:0"><button type="button" class="utama" data-g="kfSalinTambah">Tambahkan</button><button type="button" data-g="kfSalinGanti">Ganti semua</button><button type="button" data-g="kfSalinBatal">Batal</button></div>' : '') + '</div>';
    if (f.id) h += '<div class="w3-kotak"><button type="button" class="w3-kedua invMrh" style="width:100%;min-height:50px;font-size:14.5px;box-sizing:border-box" data-g="fmHapus"><span>' + (YAKIN === 'fmHapus' ? 'Ketuk lagi = hapus barang' : 'Hapus barang') + '</span></button><p class="invKt" style="margin-top:12px">Riwayat ceklis barang ini tetap ada walau barangnya dihapus.</p></div>';
    x.dasar = W.bawah([{ t: 'Batal', attr: 'data-g="kembali"', jenis: 'kedua', mati: f.sibuk }, { html: f.sibuk ? '<span class="putar"></span> Menyimpan…' : f.id ? 'Simpan perubahan' : 'Tambah barang', attr: 'data-g="fmSimpan"', mati: f.sibuk }]).replace('class="w3-dasar">', 'class="w3-dasar invDs"><p id="invFmPesan" role="alert"' + (f.pesan ? '' : ' hidden') + '>' + esc(f.pesan || '') + '</p>');
    return h + '</div></div>';
  }
  function isiDariSaran(it) {
    var f = FM; f.nama = it.nama; f.saranTutup = true;
    ['kategori', 'brand', 'lokasi', 'satuan', 'jenis'].forEach(function (k) { if (!f[k] || (k === 'satuan' && f[k] === 'Unit') || (k === 'lokasi' && f[k] === 'Pool PT. WHL')) f[k] = it[k] || f[k]; });
    if ((it.komponen || []).length && !f.komponen.length) f.komponen = it.komponen.map(function (k) { return { n: k.n, q: k.q }; });
    gambar();
  }
  function opsiPil(k) {
    var dari = function (L) { var s = {}; L.forEach(function (x) { if (x) s[x] = 1; }); return Object.keys(s).sort(); };
    if (k === 'satuan') return { judul: 'Satuan', daftar: dari((D.satuanList || []).concat((D.items || []).map(function (i) { return i.satuan; }))), baru: 'Pakai yang diketik' };
    if (k === 'kategori') return { judul: 'Kategori', daftar: dari((D.kategoriList || []).concat((D.items || []).map(function (i) { return i.kategori; }))), baru: 'Pakai yang diketik' };
    if (k === 'departemen') return { judul: 'Divisi', daftar: dari((D.departemenList || []).map(function (m) { return m.nama; })), baru: 'Divisi baru (yang diketik)', ket: 'Divisi baru otomatis masuk daftar.' };
    return { judul: 'Ruangan', daftar: dari((D.ruanganList || []).map(function (m) { return m.nama; })), baru: 'Ruangan baru (yang diketik)', ket: 'Ruangan baru otomatis masuk daftar.' };
  }
  function labelStaf() { return (D.staf || []).map(function (s) { return s.nama + (s.jabatan ? ' - ' + s.jabatan : ''); }); }
  function namaStaf(label) { var L = D.staf || []; for (var i = 0; i < L.length; i++) if (label === L[i].nama + (L[i].jabatan ? ' - ' + L[i].jabatan : '')) return L[i].nama; return label; }
  function simpanForm() {
    var f = FM;
    if (!String(f.nama).trim()) { f.pesan = 'Nama barang wajib diisi.'; gambar(); return; }
    if (!(Number(f.jumlahTarget) >= 1)) { f.pesan = 'Jumlah wajib diisi (minimal 1).'; gambar(); return; }
    if (!f.jenis) { f.pesan = 'Pilih jenis dulu (Perlengkapan / Peralatan).'; gambar(); return; }
    var data = { id: f.id || '', nama: f.nama, jenis: f.jenis, kategori: f.kategori, kode: f.kode, brand: f.brand, jumlahTarget: Number(f.jumlahTarget), satuan: f.satuan, lokasi: f.lokasi, departemen: f.departemen,
      ruangan: f.ruangan, penanggungJawab: f.pj, kondisi: f.kondisi, catatan: f.catatan, komponen: f.komponen.filter(function (k) { return String(k.n).trim(); }).map(function (k) { return { n: String(k.n).trim(), q: Number(k.q) || 1 }; }),
      foto: f.foto || '', hapusFoto: !!(f.hapusFoto && !f.foto) };
    f.sibuk = true; f.pesan = ''; gambar();
    panggil('itemSimpan', data, 120000).then(function (h) {
      if (!FM) return; FM.sibuk = false;
      if (!h || !h.ok) { FM.pesan = (h && h.pesan) || 'Belum tersimpan.'; gambar(); return; }
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Tersimpan.'); pindah('mundur', null, function () { SUB = ''; FM = null; VIEW = 'barang'; }); muat(true);
    }, function (e) { if (!FM) return; FM.sibuk = false; FM.pesan = 'Belum tersimpan: ' + ((e && e.message) || 'cek sinyal'); gambar(); });
  }
  function kompres(file, maks, q) {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try { var w = img.naturalWidth, hh = img.naturalHeight, sk = Math.min(1, maks / Math.max(w, hh)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(hh * sk));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', q)); }
        catch (e) { URL.revokeObjectURL(url); gagal(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibaca.')); };
      img.src = url;
    });
  }

  /* ---------- RIWAYAT ---------- */
  function sesiTersaring() { return (D.sesi || []).filter(function (s) { return (!RW.dari || s.tglKey >= RW.dari) && (!RW.sampai || s.tglKey <= RW.sampai); }); }
  function riwayatHtml() {
    var L = sesiTersaring(), n = Object.keys(RW.terpilih).length, G = L.slice(0, 7).reverse(), gr = G.length > 1 && G.some(function (s) { return s.jumlahBermasalah; }) ? W.kolom(G.map(function (s, i) { return { n: s.jumlahBermasalah || 0, l: String(s.tanggal || '').slice(0, 5), kini: i === G.length - 1 }; }), 'Barang bermasalah per ceklis') : '';
    var h = '<div class="w3-kotak" data-w3u><h3>Rentang tanggal</h3>' + W.chip([{ t: 'Bulan ini', attr: 'data-g="rwBulan"', on: !!RW.dari && RW.dari === tglKini().slice(0, 8) + '01' }, { t: 'Semua', attr: 'data-g="rwSemua"', on: !RW.dari && !RW.sampai }]).replace('w3-chips"', 'w3-chips rapat"') + '<div class="invDua"><div><label class="invLb">Dari</label><input class="w3-isian" type="date" data-rw="dari" aria-label="Dari" value="' + esc(RW.dari) + '"></div><div><label class="invLb">Sampai</label><input class="w3-isian" type="date" data-rw="sampai" aria-label="Sampai" value="' + esc(RW.sampai) + '"></div></div>'
      + '<div class="invTb"><button type="button" data-g="pdfRentang">' + W.ikon('unduh') + 'PDF</button><button type="button" data-g="xlsRentang">' + W.ikon('unduh') + 'Excel</button></div></div>';
    if (gr) h += '<div class="w3-kotak" data-w3u><h3>Barang bermasalah, ' + G.length + ' ceklis terakhir</h3>' + gr + '</div>';
    if (!L.length) return h + W.kosong({ gambar: 'centang', ikon: 'centang', judul: 'Belum ada ceklis', ket: 'Belum ada ceklis di rentang ini.' });
    h += '<div class="invRk">Hasil ceklis<em>' + L.length + '</em><button type="button" class="w3-kecilT" style="margin-left:auto" data-g="rwPilih">' + (RW.pilih ? 'Selesai pilih' : 'Pilih') + '</button></div>';
    if (RW.pilih) h += '<div class="invTb" style="margin:0 0 14px"><button type="button" data-g="rwSemuaPilih">Pilih semua</button><button type="button" data-g="rwKosong">Kosongkan</button><button type="button" class="merah" data-g="rwHapus"' + (n ? '' : ' disabled') + '>' + (YAKIN === 'rwHapus' ? 'Ketuk lagi = hapus ' + n + ' sesi' : 'Hapus terpilih (' + n + ')') + '</button></div>';
    return h + '<div class="invGrid">' + L.map(function (s) {
      return '<button type="button" class="invIt" data-g="' + (RW.pilih ? 'rwT:' : 'sesi:') + esc(s.sesiId) + '"' + (RW.pilih ? ' aria-pressed="' + !!RW.terpilih[s.sesiId] + '"' : '') + '>' + (RW.pilih ? '<span class="invCt' + (RW.terpilih[s.sesiId] ? ' on' : '') + '">' + (RW.terpilih[s.sesiId] ? W.ikon('cek') : '') + '</span>' : W.foto(s.yangMengecek))
        + '<span class="tx"><b>' + esc(s.tanggal) + '</b><small>' + esc(s.yangMengecek) + '</small><small>' + esc(s.cakupan) + ', ' + s.totalItem + ' barang' + (s.kurang ? ', ' + s.kurang + ' kurang' : '') + (s.perbaikan ? ', ' + s.perbaikan + ' perbaikan' : '') + (s.hilang ? ', ' + s.hilang + ' hilang' : '') + '</small></span>' + (s.jumlahBermasalah ? W.lencana(s.jumlahBermasalah + ' masalah', 'merah') : W.lencana('Aman', 'hijau')) + '</button>';
    }).join('') + '</div>';
  }
  function bukaDetail(id, dari) {
    DT = { sesiId: id, data: null, hanyaMasalah: false, galat: '' }; pindah('maju', dari, function () { SUB = 'detail'; });
    panggil('detail', { sesiId: id }, 60000).then(function (h) { if (!DT || DT.sesiId !== id) return; if (h && h.ok) DT.data = h; else DT.galat = (h && h.pesan) || 'Gagal memuat.'; gambar(); }, function (e) { if (DT) { DT.galat = (e && e.message) || 'Tidak tersambung.'; gambar(); } });
  }
  function detailHtml() {
    if (DT.galat) return W.gagal({ judul: 'Hasil ceklis belum bisa dimuat', ket: DT.galat, tombol: { t: 'Coba lagi', attr: 'data-g="dtUlang"' } });
    if (!DT.data) return W.memuat(3);
    var hd = DT.data.head, L = DT.data.items, mas = L.filter(function (x) { return x.bermasalah; }).length, T = DT.hanyaMasalah ? L.filter(function (x) { return x.bermasalah; }) : L, S = {}, WR = { 'Lengkap': '#17a06a', 'Perlu Perbaikan': '#e8a224', 'Kurang Jumlah': '#e2603a', 'Hilang': '#d6423c' };
    L.forEach(function (x) { S[x.status] = (S[x.status] || 0) + 1; });
    var h = '<div class="w3-kotak" data-w3u><h3>Hasil' + (mas ? W.lencana(mas + ' bermasalah', 'merah') : W.lencana('Lengkap dan baik', 'hijau')) + '</h3>' + W.donat(Object.keys(S).sort(function (a, b) { return S[b] - S[a]; }).map(function (k) { return { n: S[k], l: k, warna: WR[k] || '#8b6cf0' }; }), { tengah: String(L.length), ket: 'barang', judul: 'Hasil ceklis' }) + '<div style="height:14px"></div>' + W.struk([['Cakupan', esc(hd.cakupan)], ['Dicek oleh', esc(hd.yangMengecek)], ['Disimpan', esc(hd.waktuSubmit)]])
      + '<div class="invTb"><button type="button" data-g="pdfSesi">' + W.ikon('unduh') + 'PDF</button><button type="button" class="merah" data-g="dtHapus">' + (YAKIN === 'dtHapus' ? 'Ketuk lagi = hapus sesi ini' : 'Hapus sesi') + '</button></div></div>'
      + (mas ? W.chip([{ t: 'Semua', n: L.length, attr: 'data-g="dtMasalah"', on: !DT.hanyaMasalah }, { t: 'Bermasalah', n: mas, attr: 'data-g="dtMasalah"', on: DT.hanyaMasalah }]).replace('w3-chips"', 'w3-chips rapat"') : '');
    return h + grup(T, 'departemen', 'Tanpa divisi').map(function (g) {
      return rak(g) + '<div class="invGrid">' + g.items.map(function (x) {
        var it = item(x.itemId);
        return '<div class="invIt">' + thumb(it || { nama: x.nama }) + '<span class="tx"><b>' + kode(x.kode) + esc(x.nama) + '</b><small>Ada ' + x.jumlahAktual + ' dari ' + x.jumlahTarget + ' ' + esc(x.satuan) + ', ' + esc(x.kondisi) + (x.ruangan ? ', ' + esc(x.ruangan) : '') + '</small>' + (x.catatan ? '<small>“' + esc(x.catatan) + '”</small>' : '')
          + (x.komponenHasil || []).map(function (k) { var bad = k.a < k.q || KOND_OK.indexOf(k.k) < 0; return '<small' + (bad ? ' class="invMrh"' : '') + '>' + esc(k.n) + ' ' + k.a + '/' + k.q + (KOND_OK.indexOf(k.k) < 0 ? ' ' + esc(k.k) : '') + '</small>'; }).join('') + '</span>' + chipStatus(x.status) + '</div>';
      }).join('') + '</div>';
    }).join('');
  }

  /* ---------- PDF / Excel ---------- */
  function kop() {
    if (window.WHL_KOP_JPG && window.WHL_KOP_JPG.b64) return Promise.resolve(window.WHL_KOP_JPG.b64);
    return new Promise(function (ok) {
      var s = document.createElement('script'), t = setTimeout(function () { ok(''); }, 8000);
      s.src = 'lib/kop-whl-jpg.js'; s.onload = function () { clearTimeout(t); ok((window.WHL_KOP_JPG && window.WHL_KOP_JPG.b64) || ''); }; s.onerror = function () { clearTimeout(t); ok(''); };
      document.head.appendChild(s);
    });
  }
  function bukaPdf(data, nama) {
    roti('Menyiapkan PDF (foto ikut, bisa 10-60 detik)…');
    var janji = kop().then(function (k) { data.kop = k; return panggil('pdf', data, 300000); });
    if (window.WHL_EKSPOR && window.WHL_EKSPOR.pdf) { window.WHL_EKSPOR.pdf(janji, nama, roti); return; }
    janji.then(function (h) {
      if (!h || !h.ok) { roti((h && h.pesan) || 'PDF gagal.'); return; }
      var bin = atob(h.b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u8], { type: 'application/pdf' })); a.download = h.nama || nama + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
    }, function (e) { roti((e && e.message) || 'PDF gagal.'); });
  }
  function excelRentang() {
    if (!window.WHL_EKSPOR || !window.WHL_EKSPOR.excel) { roti('Excel belum tersedia di versi app ini.'); return; }
    roti('Menyiapkan Excel…');
    panggil('rentang', { dari: RW.dari, sampai: RW.sampai }, 90000).then(function (h) {
      if (!h || !h.ok) { roti((h && h.pesan) || 'Gagal.'); return; }
      var rows = [['Tanggal', 'Pengecek', 'Cakupan', 'Kode', 'Nama barang', 'Brand', 'Divisi', 'Ruangan', 'Jenis', 'Target', 'Ada', 'Satuan', 'Kondisi', 'Status', 'Catatan']].concat(h.items.map(function (x) {
        return [x.tanggal, x.yangMengecek, x.cakupan, x.kode, x.nama, x.brand, x.departemen, x.ruangan, x.jenis, x.jumlahTarget, x.jumlahAktual, x.satuan, x.kondisi, x.status, x.catatan];
      }));
      window.WHL_EKSPOR.excel('Ceklis Inventaris ' + (RW.dari || 'awal') + ' sd ' + (RW.sampai || tglKini()), [['Ceklis', rows]], roti);
    }, function (e) { roti((e && e.message) || 'Gagal.'); });
  }

  /* ---------- data ---------- */
  function muat(diam) {
    if (memuat) return; memuat = true;
    panggil('awal', null, 90000).then(function (h) {
      memuat = false;
      if (h && h.login === false) { galat = 'Sesi habis. Keluar lalu masuk lagi.'; if (CTX && CTX.sesiHabis) CTX.sesiHabis(); }
      else if (!h || h.ok === false) { if (!diam || !D) galat = (h && h.pesan) || 'Ceklis Inventaris belum bisa dimuat.'; else roti((h && h.pesan) || 'Gagal memuat ulang.'); }
      else { D = h; galat = ''; if (!CK) siapCK(''); }
      if (lapisEl && !(FM && FM.sibuk)) gambar();
    }, function (e) { memuat = false; if (!D) galat = (e && e.message) || 'Tidak tersambung.'; else roti('Gagal memuat ulang: ' + ((e && e.message) || 'cek sinyal')); if (lapisEl) gambar(); });
  }
  function ketik(ev) {
    var e = ev.target; if (!e.getAttribute) return; var v = e.value, a;
    if ((a = e.getAttribute('data-pq')) && PIL) { PIL.q = v; var ls = lapisEl.querySelector('.invPick .ls'); var t = document.createElement('div'); t.innerHTML = pilihHtml(); var b = t.querySelector('.ls'); if (ls && b) ls.innerHTML = b.innerHTML; return; }
    if ((a = e.getAttribute('data-f')) && FM) { FM[a] = v; if (a === 'nama') { FM.saranTutup = false; var s = document.getElementById('invSaran'); if (s) s.innerHTML = saranHtml(); } return; }
    if ((a = e.getAttribute('data-kn')) != null && FM) { FM.komponen[+a].n = v; return; }
    if ((a = e.getAttribute('data-kq')) != null && FM) { FM.komponen[+a].q = v; return; }
    if ((a = e.getAttribute('data-mn'))) { BR.mNama[a] = v; return; }
    if (e.getAttribute('data-bf') === 'cari') { BR.cari = v; var d = document.getElementById('invDaftar'); if (d) d.innerHTML = daftarBarangHtml(); return; }
    if (e.getAttribute('data-ck') === 'cari' && CK) {
      CK.cari = v; var q = v.toLowerCase().trim();
      itemsCakupan().forEach(function (it) { var el = document.getElementById('invCk_' + it.id); if (el) el.hidden = !cocokCari(it, q); });
      return;
    }
    if ((a = e.getAttribute('data-cn')) && CK) { var it = item(a); if (it) { stateOf(it).catatan = v; simpanDraft(); } return; }
    if ((a = e.getAttribute('data-ca')) && CK) { var it2 = item(a); if (it2) { var n = Math.max(0, Math.round(Number(v) || 0)); stateOf(it2).aktual = n; simpanDraft(); } return; }
    if ((a = e.getAttribute('data-ka')) && CK) { var p = a.split(':'), it3 = item(p[0]); if (it3) { var s3 = stateOf(it3); if (!s3.komp || s3.komp.length !== it3.komponen.length) s3.komp = kompAwal(it3); s3.komp[+p[1]].a = Math.max(0, Math.round(Number(v) || 0)); ubahKomp(p[0]); } return; }
  }
  function ubah(ev) {
    var e = ev.target; if (!e.getAttribute) return; var a;
    if (e.getAttribute('data-ff') && FM) {
      var bk = e.files && e.files[0]; e.value = ''; if (!bk) return; FM.pesan = 'Memproses foto…'; gambar();
      kompres(bk, 900, 0.75).then(function (d) { if (!FM) return; FM.foto = d; FM.hapusFoto = false; FM.pesan = ''; gambar(); }, function (er) { if (FM) { FM.pesan = (er && er.message) || 'Foto gagal.'; gambar(); } });
      return;
    }
    if ((a = e.getAttribute('data-bf')) && a !== 'cari') { BR[a] = e.value; gambar(); return; }
    if ((a = e.getAttribute('data-rw'))) { RW[a] = e.value; gambar(); return; }
    if ((a = e.getAttribute('data-kk')) && CK) { var p = a.split(':'), it2 = item(p[0]); if (it2) { var s2 = stateOf(it2); if (!s2.komp || s2.komp.length !== it2.komponen.length) s2.komp = kompAwal(it2); s2.komp[+p[1]].k = e.value; ubahKomp(p[0]); gambarKartu(p[0]); } return; }
    if (e.getAttribute('data-ka') && CK) { gambarKartu(e.getAttribute('data-ka').split(':')[0]); return; }
  }
  function klik(ev) {
    var b = ev.target.closest && ev.target.closest('[data-g]'); if (!b) return;
    var n = b.getAttribute('data-g'), i;
    if (n === 'pilTutup' && ev.target.closest('.bx') && b.classList.contains('invPick')) return; /* ketuk di dalam kotak pemilih */
    if (R.getar) R.getar();
    if (n === 'kembali') { kembali(); return; }
    if (n === 'ulang') { galat = ''; D = null; gambar(); muat(); return; }
    if (n === 'zoomTutup') { ZOOM = ''; gambar(); return; }
    if (n.indexOf('zoom:') === 0) { ev.stopPropagation(); var z = item(n.slice(5)); if (z && z.foto) { ZOOM = z.foto; gambar(); } return; }
    if (n === 'pilTutup') { PIL = null; gambar(); return; }
    if (n.indexOf('pilV:') === 0) { var o = PIL, v = o.daftar[+n.slice(5)]; PIL = null; gambar(); o.pilih(v); return; }
    if (n === 'pilBaru') { var o2 = PIL, q = String(PIL.q || '').trim(); PIL = null; gambar(); if (q && o2.tambah) o2.tambah(q); else roti('Ketik dulu di kotak cari.'); return; }
    if (n === 'web') { if (CTX && CTX.bukaWeb && D && D.web) CTX.bukaWeb(D.web); return; }
    if (n === 'sheet') { if (CTX && CTX.bukaWeb && D && D.sheetUrl) CTX.bukaWeb(D.sheetUrl); return; }
    if (n.indexOf('tab:') === 0) {
      var tk = n.slice(4), U = TABS.map(function (x) { return x[0]; }), ar = U.indexOf(tk) > U.indexOf(VIEW) ? 1 : -1; if (tk === VIEW && !SUB) return;
      W.pindahTab(lapisEl, function () { VIEW = tk; SUB = ''; if (VIEW !== 'ceklis') SELESAI = null; ATAS = true; gambar(); ATAS = false; }, ar); return;
    }
    if (n.indexOf('lihat:') === 0) { var ps = n.split(':'), jn = ps[1], nl = ps.slice(2).join(':'), ada = (D.items || []).some(function (it) { return (jn === 'ruang' ? it.ruangan : it.departemen) === nl; }); pindah('maju', b, function () { BR.cari = ''; BR.jenis = ''; BR.dept = jn === 'dept' && ada ? nl : ''; BR.ruang = jn === 'ruang' && ada ? nl : ''; VIEW = 'barang'; }); return; }
    if (n.indexOf('lebih:') === 0) { LEBIH[n.slice(6)] = !LEBIH[n.slice(6)]; gambar(); return; }
    if (n.indexOf('bj:') === 0) { BR.jenis = n.slice(3); gambar(); return; }
    if (n.indexOf('cc:') === 0) { var pc = n.split(':'), ic = item(pc[1]); if (ic) { var sc = stateOf(ic); sc.kondisi = kondisiList()[+pc[2]]; sc.st = 'bad'; simpanDraft(); gambarKartu(pc[1]); } return; }
    if (n.indexOf('fkond:') === 0) { FM.kondisi = kondisiList()[+n.slice(6)]; gambar(); return; }
    if (n.indexOf('fstp:') === 0) { FM.jumlahTarget = String(Math.max(1, (Number(FM.jumlahTarget) || 0) + Number(n.slice(5)))); var ij = lapisEl.querySelector('[data-f="jumlahTarget"]'); if (ij) ij.value = FM.jumlahTarget; return; }
    if (n === 'dtUlang') { bukaDetail(DT.sesiId); return; }
    if (n === 'pilihCakupan') { var LC = daftarCakupan(), lb = LC.map(function (x) { return x[1]; }), kc = LC.filter(function (x) { return x[0] === CK.cakupan; })[0]; pilih({ judul: 'Yang dicek', daftar: lb, nilai: kc ? kc[1] : '', pilih: function (v) { var i1 = lb.indexOf(v); if (i1 < 0) return; var nm1 = CK.nama; siapCK(LC[i1][0]); if (!CK.nama) CK.nama = nm1; gambar(); } }); return; }
    if (n === 'tambah') { bukaForm(null, b); return; }
    if (n.indexOf('edit:') === 0) { if (item(n.slice(5))) bukaForm(n.slice(5), b); else roti('Barang sudah tidak ada di daftar.'); return; }
    if (n.indexOf('sesi:') === 0) { var ds = b; if (SELESAI) { SELESAI = null; VIEW = 'riwayat'; ds = null; } bukaDetail(n.slice(5), ds); return; }
    /* ceklis */
    if (n === 'ceklisLagi') { pindah('mundur', null, function () { SELESAI = null; }); keAtas(); return; }
    if (n === 'pilihPengecek') { pilih({ judul: 'Yang mengecek', daftar: labelStaf(), nilai: '', baru: 'Pakai nama yang diketik', ket: (D.staf || []).length ? '' : 'Daftar staf belum terbaca, ketik nama di kotak cari.', pilih: function (v) { CK.nama = namaStaf(v); simpanDraft(); gambar(); }, tambah: function (q) { CK.nama = q; simpanDraft(); gambar(); } }); return; }
    if (n.indexOf('ck:') === 0) { var p = n.split(':'); setCek(p[1], p[2]); return; }
    if (n.indexOf('komp:') === 0) { var ik = item(n.slice(5)), sk = stateOf(ik); sk.kompBuka = !sk.kompBuka; if (!sk.komp || sk.komp.length !== ik.komponen.length) sk.komp = kompAwal(ik); gambarKartu(ik.id); return; }
    if (n.indexOf('kstep:') === 0) { var p2 = n.split(':'), it2 = item(p2[1]), s2 = stateOf(it2); if (!s2.komp || s2.komp.length !== it2.komponen.length) s2.komp = kompAwal(it2); i = +p2[2]; s2.komp[i].a = Math.max(0, (Number(s2.komp[i].a) || 0) + Number(p2[3])); ubahKomp(p2[1]); gambarKartu(p2[1]); return; }
    if (n.indexOf('step:') === 0) { var p3 = n.split(':'), it3 = item(p3[1]), s3 = stateOf(it3); s3.aktual = Math.max(0, (Number(s3.aktual) || 0) + Number(p3[2])); simpanDraft(); gambarKartu(p3[1]); return; }
    if (n === 'ckKirim') {
      if (CK.sibuk) return; if (!CK.nama) { CK.pesan = 'Pilih nama yang mengecek dulu.'; gambar(); return; }
      var L = itemsCakupan(); if (!L.length) return; var belum = L.filter(function (it) { return !(CK.state[it.id] && CK.state[it.id].st); });
      if (belum.length) { CK.konfirm = true; CK.pesan = ''; gambar(); if (R.bunyi) R.bunyi('lembar'); return; }
      kirimCeklis(L, false); return;
    }
    if (n === 'ckBatalKirim') { CK.konfirm = false; gambar(); return; }
    if (n === 'ckKirimSemua') { var L2 = itemsCakupan(); L2.forEach(function (it) { if (!(CK.state[it.id] && CK.state[it.id].st)) { var s = stateOf(it); s.st = 'ok'; s.komp = kompAwal(it); s.aktual = it.jumlahTarget; s.kondisi = it.kondisiTerakhir === 'Baru' ? 'Baru' : 'Baik'; } }); simpanDraft(); kirimCeklis(L2, false); return; }
    if (n === 'ckKirimSebagian') { var L3 = itemsCakupan().filter(function (it) { return CK.state[it.id] && CK.state[it.id].st; }); if (L3.length) kirimCeklis(L3, true); return; }
    if (n === 'ckReset') { if (yakin('ckReset')) { CK.state = {}; CK.cid = ''; CK.draft = false; hapusDraft(); gambar(); } return; }
    /* barang & master */
    if (n === 'masterBuka') { BR.master = !BR.master; gambar(); return; }
    if (n.indexOf('mt:') === 0) {
      var j = n.slice(3), nm = String(BR.mNama[j] || '').trim(); if (!nm) { roti('Ketik namanya dulu.'); return; }
      panggil('masterTambah', { jenis: j, nama: nm }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (h && h.ok) { BR.mNama[j] = ''; muat(true); } }, function (e) { roti((e && e.message) || 'Gagal.'); }); return;
    }
    if (n.indexOf('mh:') === 0) { if (!yakin(n)) return; var p4 = n.split(':'); panggil('masterHapus', { jenis: p4[1], id: p4[2] }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (h && h.ok) muat(true); }, function (e) { roti((e && e.message) || 'Gagal.'); }); return; }
    /* form */
    if (n.indexOf('fjenis:') === 0) { FM.jenis = n.slice(7); gambar(); return; }
    if (n.indexOf('fpil:') === 0) { var k = n.slice(5), op = opsiPil(k); op.nilai = FM[k]; op.pilih = function (v) { FM[k] = v; gambar(); }; op.tambah = function (q2) { FM[k] = q2; gambar(); }; pilih(op); return; }
    if (n.indexOf('saran:') === 0) { var sr = item(n.slice(6)); if (sr) isiDariSaran(sr); return; }
    if (n === 'saranTutup') { FM.saranTutup = true; var sb = document.getElementById('invSaran'); if (sb) sb.innerHTML = ''; return; }
    if (n === 'pjTambah') { pilih({ judul: 'Penanggung jawab', daftar: labelStaf(), baru: 'Pakai nama yang diketik', pilih: function (v) { v = namaStaf(v); if (FM.pj.indexOf(v) < 0) FM.pj.push(v); gambar(); }, tambah: function (q3) { if (FM.pj.indexOf(q3) < 0) FM.pj.push(q3); gambar(); } }); return; }
    if (n.indexOf('pjHapus:') === 0) { FM.pj.splice(+n.slice(8), 1); gambar(); return; }
    if (n === 'fotoHapus') { FM.foto = ''; FM.hapusFoto = true; gambar(); return; }
    if (n === 'kfTambah') { FM.komponen.push({ n: '', q: 1 }); gambar(); var ins = lapisEl.querySelectorAll('[data-kn]'); if (ins.length) ins[ins.length - 1].focus(); return; }
    if (n.indexOf('kfHapus:') === 0) { FM.komponen.splice(+n.slice(8), 1); gambar(); return; }
    if (n === 'kfSalin') {
      var kS = {}, L4 = (D.items || []).filter(function (it) { if (!(it.komponen || []).length || String(it.id) === String(FM.id)) return false; var kk = it.nama.toUpperCase() + '|' + it.komponen.length; if (kS[kk]) return false; kS[kk] = 1; return true; });
      var lab = L4.map(function (it) { return it.nama + ' (' + it.komponen.length + ' komponen' + (it.departemen ? ' · ' + it.departemen : '') + ')'; });
      pilih({ judul: 'Salin komponen dari', daftar: lab, pilih: function (v) { var src = L4[lab.indexOf(v)]; if (!src) return; if (FM.komponen.filter(function (k) { return String(k.n).trim(); }).length) { FM.salinTanya = src.id; gambar(); } else { FM.komponen = src.komponen.map(function (k) { return { n: k.n, q: k.q }; }); gambar(); } } });
      return;
    }
    if (n === 'kfSalinGanti' || n === 'kfSalinTambah') { var src2 = item(FM.salinTanya), baru = src2 ? src2.komponen.map(function (k) { return { n: k.n, q: k.q }; }) : []; FM.komponen = n === 'kfSalinGanti' ? baru : FM.komponen.filter(function (k) { return String(k.n).trim(); }).concat(baru); FM.salinTanya = ''; gambar(); return; }
    if (n === 'kfSalinBatal') { FM.salinTanya = ''; gambar(); return; }
    if (n === 'fmSimpan') { if (!FM.sibuk) simpanForm(); return; }
    if (n === 'fmHapus') {
      if (!yakin('fmHapus')) return; var hid = FM.id;
      panggil('itemHapus', { id: hid }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (h && h.ok) { pindah('mundur', null, function () { SUB = ''; FM = null; VIEW = 'barang'; }); muat(true); } }, function (e) { roti((e && e.message) || 'Gagal.'); }); return;
    }
    /* riwayat */
    if (n === 'rwBulan') { var t = tglKini(), y2 = +t.slice(0, 4), m = +t.slice(5, 7); RW.dari = t.slice(0, 8) + '01'; RW.sampai = t.slice(0, 8) + ('0' + new Date(Date.UTC(y2, m, 0)).getUTCDate()).slice(-2); gambar(); return; }
    if (n === 'rwSemua') { RW.dari = ''; RW.sampai = ''; gambar(); return; }
    if (n === 'rwPilih') { RW.pilih = !RW.pilih; RW.terpilih = {}; gambar(); return; }
    if (n.indexOf('rwT:') === 0) { var sid = n.slice(4); if (RW.terpilih[sid]) delete RW.terpilih[sid]; else RW.terpilih[sid] = 1; gambar(); return; }
    if (n === 'rwSemuaPilih') { sesiTersaring().forEach(function (s) { RW.terpilih[s.sesiId] = 1; }); gambar(); return; }
    if (n === 'rwKosong') { RW.terpilih = {}; gambar(); return; }
    if (n === 'rwHapus') { var ids = Object.keys(RW.terpilih); if (!ids.length || !yakin('rwHapus')) return; panggil('hapusSesi', { sesiIds: ids }, 60000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (h && h.ok) { RW.terpilih = {}; RW.pilih = false; muat(true); } }, function (e) { roti((e && e.message) || 'Gagal.'); }); return; }
    if (n === 'pdfRentang') { bukaPdf({ dari: RW.dari, sampai: RW.sampai }, 'Ceklis Inventaris'); return; }
    if (n === 'xlsRentang') { excelRentang(); return; }
    if (n === 'dtMasalah') { DT.hanyaMasalah = !DT.hanyaMasalah; gambar(); return; }
    if (n === 'pdfSesi') { bukaPdf({ sesiId: DT.sesiId, bermasalah: DT.hanyaMasalah }, 'Ceklis Inventaris ' + DT.data.head.tanggal.replace(/\//g, '-')); return; }
    if (n === 'dtHapus') { if (!yakin('dtHapus')) return; panggil('hapusSesi', { sesiIds: [DT.sesiId] }, 60000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (h && h.ok) { pindah('mundur', null, function () { SUB = ''; VIEW = 'riwayat'; }); DT = null; muat(true); } }, function (e) { roti((e && e.message) || 'Gagal.'); }); return; }
  }
  function buka(ctx, tab) {
    CTX = ctx || CTX; if (!W) { roti('Tutup lalu buka lagi App WHL, layarnya belum lengkap termuat.'); return; } var S = sesi(); cekSiapa(S);
    var jalan = function () { if (tab) VIEW = tab; SUB = ''; gambar(); muat(!!D); };
    if (boleh(S)) { jalan(); return; }
    if (!S || !S.user || S.user.peran === 'driver' || !punya()) { roti('Ceklis Inventaris khusus petugas GA & pimpinan.'); return; }
    cekHak(S).then(function (x) { if (x) jalan(); else roti('Ceklis Inventaris khusus petugas GA & pimpinan.'); });
  }
  window.WHL_INV = { boleh: boleh, buka: buka, tutup: tutup, kembali: kembali, siap: punya, pasang: function (c) { CTX = c || CTX; },
    lupakan: function () { D = null; CK = null; FM = null; DT = null; SELESAI = null; PIL = null; ZOOM = ''; HAK = {}; HAK_MUAT = {}; SIAPA = ''; VIEW = 'ringkas'; SUB = ''; tutup(); } };
})();
