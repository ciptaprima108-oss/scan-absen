/* WHL App — CEKLIS INVENTARIS aset kantor (inventaris-ke-app-11des, Sekar 11 Des 2026).
 * Reza: "form ceklis inventaris itu bisa dimasukan ke apk jg saja, migrasikan sayang dengan datanya yang sudah ada" (web lama tetap jalan).
 * Server: DASHBOARD CeklisInvApp.gs  pusatCeklisInv(token, aksi, data) -> data SAMA dengan web lama (Database Ceklis Inventaris), riwayat lama ikut.
 * Yang boleh: Pak Hardi (pelaksana GA) + pimpinan (hak sama dengan Ceklis GA). Dibuka dari ubin "Ceklis Inventaris" atau tombol Buka di Ceklis GA.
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
  function chipKondisi(k) { if (!k) return '<span class="chip">Belum dicek</span>'; return '<span class="chip ' + (KOND_OK.indexOf(k) > -1 ? 'hijau' : k === 'Kurang Baik' ? 'kuning' : 'merah') + '">' + esc(k) + '</span>'; }
  function chipStatus(s) { return '<span class="chip ' + (s === 'Lengkap' ? 'hijau' : s === 'Perlu Perbaikan' ? 'kuning' : 'merah') + '">' + esc(s) + '</span>'; }
  function chipJenis(j) { return j ? '<span class="invJn ' + (j === 'Peralatan' ? 'alat' : 'leng') + '">' + (j === 'Peralatan' ? '🔧 ' : '🧢 ') + esc(j) + '</span>' : ''; }
  function item(id) { return ((D && D.items) || []).filter(function (x) { return String(x.id) === String(id); })[0]; }
  function grup(list, kunci, kosong) {
    var m = {}; list.forEach(function (it) { var k = it[kunci] || ''; (m[k] = m[k] || []).push(it); });
    return Object.keys(m).sort(function (a, b) { if (!a) return 1; if (!b) return -1; return a.localeCompare(b); }).map(function (k) { return { nama: k || kosong, items: m[k] }; });
  }
  function tglKini() { return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); }

  function gaya() {
    if (document.getElementById('invGaya')) return; var st = document.createElement('style'); st.id = 'invGaya';
    st.textContent = '.invLapis .ksnIsi{padding-bottom:90px;overflow-x:hidden}.invLapis .kartu{min-width:0;max-width:100%;box-sizing:border-box}.invSeg{grid-template-columns:repeat(4,1fr);margin:10px 0}.invSeg button{min-width:0;font-size:12.5px;padding:4px 1px;min-height:44px}'
      + '.invStat{display:grid;grid-template-columns:1fr 1fr;gap:8px}.invStat div{background:var(--panel2);border-radius:12px;padding:10px}.invStat b{display:block;font-size:22px;font-variant-numeric:tabular-nums}.invStat span{font-size:12px;color:var(--redup)}'
      + '.invBar{display:flex;align-items:center;gap:8px;font-size:12.5px;padding:4px 0}.invBar .nm{flex:0 0 42%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.invBar .bt{flex:1;height:8px;border-radius:99px;background:var(--panel2);overflow:hidden}.invBar .bt i{display:block;height:100%;background:var(--utama)}.invBar .jl{flex:none;font-variant-numeric:tabular-nums}'
      + '.invGrp{font-size:12px;font-weight:800;color:var(--utama);margin:14px 2px 6px;text-transform:uppercase;letter-spacing:.3px}.invIt{display:flex;gap:10px;padding:10px 2px;align-items:flex-start}.invIt+.invIt{border-top:1px solid var(--garis)}'
      + '.invTh{width:48px;height:48px;border-radius:10px;object-fit:cover;background:var(--panel2);flex:none}.invTh.kosong{display:flex;align-items:center;justify-content:center;font-size:20px}.invIt .tx{flex:1;min-width:0}.invIt .tx b{font-size:14px}.invMeta{font-size:12px;color:var(--redup);line-height:1.45;margin-top:2px}'
      + '.invKode{display:inline-block;font-size:11px;font-weight:800;background:var(--panel2);border-radius:6px;padding:1px 6px;margin-right:4px}.invJn{display:inline-block;font-size:11px;font-weight:700;border-radius:6px;padding:1px 6px;margin-right:4px}.invJn.alat{background:rgba(34,197,94,.15);color:#15803d}.invJn.leng{background:rgba(245,158,11,.18);color:#b45309}'
      + '.invTb{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.invTb button,.invTb label{flex:1 1 30%;margin:0;min-height:42px;display:flex;align-items:center;justify-content:center;border-radius:12px;font-size:12.5px;font-weight:800;background:var(--panel2);color:var(--teks);cursor:pointer;text-align:center;padding:0 8px;border:0}'
      + '.invTb .utama{background:linear-gradient(180deg,#56b0ff,#2f8ef0);color:#04203a}.invTb .merah{color:var(--tMerah,#c62828)}.invTb .hijau{color:var(--tHijau,#2e7d32)}.invTb button:disabled{opacity:.5}'
      + '.invCk{border:1px solid var(--garis);border-radius:14px;padding:10px;margin:8px 0;background:var(--panel)}.invCk.ok{border-color:var(--tHijau,#2e7d32);background:rgba(34,197,94,.06)}.invCk.bad{border-color:#f59e0b;background:rgba(245,158,11,.08)}'
      + '.invCk .at{display:flex;gap:10px}.invCk .at .tx{flex:1;min-width:0}.invCk .at img{width:60px;height:60px;border-radius:10px;object-fit:cover;flex:none}.invQ{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}.invQ button{min-height:44px;border-radius:12px;font-weight:800;font-size:13px;background:var(--panel2);color:var(--teks);border:1px solid var(--garis)}'
      + '.invQ button.okA{background:#16a34a;color:#fff;border-color:#16a34a}.invQ button.badA{background:#f59e0b;color:#231400;border-color:#f59e0b}.invDt{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin-top:8px}'
      + '.invStep{display:flex;align-items:center;gap:4px}.invStep button{width:40px;min-height:40px;border-radius:10px;background:var(--panel2);font-weight:900;font-size:18px;color:var(--teks);border:0}.invStep input{width:100%;min-width:0;text-align:center}'
      + '.invKomp{margin-top:8px;border-top:1px dashed var(--garis);padding-top:6px}.invKr{display:grid;grid-template-columns:minmax(0,1fr) 118px 96px;gap:6px;align-items:center;padding:4px 0;font-size:12.5px}.invKr.bad{color:#b45309;font-weight:700}.invKr select{min-width:0}'
      + '.invProg{position:sticky;top:0;z-index:3;background:var(--bg,#0b1220);padding:8px 2px 6px}.invProg .bt{height:8px;border-radius:99px;background:var(--panel2);overflow:hidden;margin-top:4px}.invProg .bt i{display:block;height:100%;background:#16a34a}'
      + '.invChipP{display:inline-flex;align-items:center;gap:6px;background:var(--panel2);border-radius:99px;padding:5px 6px 5px 10px;margin:3px 4px 3px 0;font-size:12.5px}.invChipP button{border:0;background:none;color:var(--tMerah,#c62828);font-weight:900;min-width:26px;min-height:26px}'
      + '.invPil{display:flex;gap:8px}.invPil button{flex:1;min-height:44px;border-radius:12px;background:var(--panel2);border:1px solid var(--garis);font-weight:800;color:var(--redup)}.invPil button.on{background:var(--tint);color:var(--utama);border-color:var(--utama)}'
      + '.invBtnSel{width:100%;text-align:left;min-height:44px;display:flex;align-items:center;justify-content:space-between}.invSaran{border:1px solid var(--garis);border-radius:12px;margin-top:4px;max-height:220px;overflow:auto}.invSaran button{display:block;width:100%;text-align:left;padding:8px 10px;border:0;border-bottom:1px solid var(--garis);background:none;color:var(--teks);font-size:13px}.invSaran small{display:block;color:var(--redup);font-size:11.5px}'
      + '.invKf{display:grid;grid-template-columns:minmax(0,1fr) 70px 40px;gap:6px;margin-top:6px}.invKf button{border:0;border-radius:10px;background:var(--panel2);color:var(--tMerah,#c62828);font-weight:900}.invFoto img{width:100%;max-height:240px;object-fit:contain;border-radius:12px;background:var(--panel2);margin-top:6px}'
      + '.invSs{display:flex;gap:10px;align-items:center;padding:10px 2px}.invSs+.invSs{border-top:1px solid var(--garis)}.invSs .tx{flex:1;min-width:0}.invSs input{width:22px;height:22px;flex:none}.invSs .tx b{font-size:14px}'
      + '.invZoom{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center}.invZoom img{max-width:100%;max-height:100%;object-fit:contain}'
      + '.invPick{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.45);display:flex;align-items:flex-end}.invPick .bx{background:var(--panel,#fff);width:100%;max-height:80vh;border-radius:18px 18px 0 0;display:flex;flex-direction:column;padding:12px}.invPick .ls{overflow:auto;flex:1;margin-top:8px}.invPick .ls button{display:block;width:100%;text-align:left;padding:11px 10px;border:0;border-bottom:1px solid var(--garis);background:none;color:var(--teks);font-size:14px}'
      + '.invYakin{border:1px solid #f59e0b;border-radius:14px;padding:10px;margin-top:10px;background:rgba(245,158,11,.08)}.invKosong{text-align:center;padding:22px 12px;color:var(--redup);font-size:13.5px}';
    document.head.appendChild(st);
  }

  /* ---------- lapis ---------- */
  function gambar() {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    if (!lapisEl) {
      gaya(); lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis invLapis'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubah); lapisEl.addEventListener('input', ketik);
    }
    var g = lapisEl.querySelector('.ksnIsi'), y = g ? g.scrollTop : 0, isi;
    if (galat && !D) isi = '<div class="kartu invKosong">' + esc(galat) + '<br><button type="button" class="tKecil" data-g="ulang" style="margin-top:10px">Coba lagi</button></div>';
    else if (!D) isi = '<div class="kartu invKosong"><span class="putar"></span> Memuat data inventaris…</div>';
    else if (D.nyala === false) isi = '<div class="kartu invKosong">' + esc(D.pesan || 'Belum dibuka.') + (D.web ? '<br><button type="button" class="tKecil" data-g="web" style="margin-top:10px">Buka versi web</button>' : '') + '</div>';
    else isi = SUB === 'form' ? formHtml() : SUB === 'detail' ? detailHtml() : '<div class="segmen invSeg">' + TABS.map(function (t) { return '<button type="button" data-g="tab:' + t[0] + '" class="' + (VIEW === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>'
      + (VIEW === 'ceklis' ? ceklisHtml() : VIEW === 'barang' ? barangHtml() : VIEW === 'riwayat' ? riwayatHtml() : ringkasHtml());
    var judul = SUB === 'form' ? (FM && FM.id ? 'Ubah barang' : 'Tambah barang') : SUB === 'detail' ? 'Detail ceklis' : 'Ceklis Inventaris';
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-g="kembali" aria-label="Kembali">‹</button><div class="nm">Aset kantor<b>' + judul + '</b></div></div><div class="ksnIsi">' + isi + '</div>'
      + (PIL ? pilihHtml() : '') + (ZOOM ? '<div class="invZoom" data-g="zoomTutup"><img alt="Foto barang" src="' + esc(ZOOM) + '"></div>' : '');
    var g2 = lapisEl.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
    if (PIL) { var c = lapisEl.querySelector('.invPick input'); if (c && PIL.daftar.length > 8) setTimeout(function () { try { c.focus(); } catch (e) { /* */ } }, 60); }
  }
  function keAtas() { var g = lapisEl && lapisEl.querySelector('.ksnIsi'); if (g) g.scrollTop = 0; }
  function tutup() { if (!lapisEl) return false; var d = lapisEl; lapisEl = null; PIL = null; ZOOM = ''; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); if (CTX && CTX.perbarui) CTX.perbarui(); return true; }
  /** Back (tombol ‹ / Back HP): pemilih -> foto -> form/detail -> tab Ringkasan -> tutup. */
  function kembali() {
    if (!lapisEl) return false;
    if (PIL) { PIL = null; gambar(); return true; }
    if (ZOOM) { ZOOM = ''; gambar(); return true; }
    if (SUB) { SUB = ''; FM = null; gambar(); return true; }
    if (VIEW !== 'ringkas') { VIEW = 'ringkas'; gambar(); keAtas(); return true; }
    return tutup();
  }

  /* ---------- pemilih (dropdown dengan cari) ---------- */
  function pilih(o) {
    if (window.WHL_PEMILIH && window.WHL_PEMILIH.buka) { window.WHL_PEMILIH.buka({ judul: o.judul, daftar: o.daftar, nilai: o.nilai || '', baru: o.baru || '', ket: o.ket || '', pilih: o.pilih, tambah: o.tambah }); return; }
    PIL = o; PIL.q = ''; gambar();
  }
  function pilihHtml() {
    var q = String(PIL.q || '').toLowerCase().split(/\s+/).filter(Boolean), L = PIL.daftar.filter(function (x) { var t = String(x).toLowerCase(); return q.every(function (w) { return t.indexOf(w) >= 0; }); });
    return '<div class="invPick" data-g="pilTutup"><div class="bx"><div style="display:flex;align-items:center;gap:8px"><b style="flex:1">' + esc(PIL.judul) + '</b><button type="button" class="tKecil" data-g="pilTutup">Tutup</button></div>'
      + '<input class="isian" type="search" data-pq="1" placeholder="Cari…" value="' + esc(PIL.q || '') + '" style="margin-top:8px"><div class="ls">'
      + L.map(function (x, i) { return '<button type="button" data-g="pilV:' + PIL.daftar.indexOf(x) + '">' + esc(x) + (x === PIL.nilai ? ' ✓' : '') + '</button>'; }).join('')
      + (!L.length ? '<div class="invKosong">Tidak ada yang cocok.</div>' : '') + (PIL.baru ? '<button type="button" data-g="pilBaru" style="color:var(--utama);font-weight:800">' + esc(PIL.baru) + '</button>' : '')
      + (PIL.ket ? '<div class="kecil" style="padding:8px 4px">' + esc(PIL.ket) + '</div>' : '') + '</div></div></div>';
  }

  /* ---------- RINGKASAN ---------- */
  function ringkasHtml() {
    var d = D.dash || {}, h = '<div class="kartu"><div class="invStat"><div><b>' + (d.totalItem || 0) + '</b><span>Jenis barang</span></div><div><b>' + (d.totalQty || 0) + '</b><span>Total unit/pcs</span></div>'
      + '<div><b>' + (d.totalDivisi || 0) + '</b><span>Divisi</span></div><div><b style="color:' + (d.belumDicek ? 'var(--tMerah,#c62828)' : 'inherit') + '">' + (d.belumDicek || 0) + '</b><span>Belum pernah dicek</span></div></div>'
      + '<div class="invTb"><button type="button" class="utama" data-g="tab:ceklis">✅ Mulai ceklis</button><button type="button" data-g="tambah">+ Tambah barang</button></div></div>';
    var t = d.ceklisTerakhir;
    h += '<div class="kartu"><b>Ceklis terakhir</b>' + (t ? '<div class="invSs" data-g="sesi:' + esc(t.sesiId) + '" style="cursor:pointer"><div class="tx"><b>' + esc(t.tanggal) + ' · ' + esc(t.yangMengecek) + '</b><div class="invMeta">' + esc(t.cakupan) + ' · ' + t.totalItem + ' barang</div></div>'
      + (t.jumlahBermasalah ? '<span class="chip merah">' + t.jumlahBermasalah + ' bermasalah</span>' : '<span class="chip hijau">Semua aman</span>') + '</div>' : '<div class="invMeta">Belum ada ceklis.</div>') + '</div>';
    var M = d.itemBermasalah || [];
    h += '<div class="kartu"><b>Perlu perhatian (' + M.length + ')</b>' + (M.length ? M.slice(0, 40).map(function (x) {
      return '<div class="invIt" data-g="edit:' + esc(x.id) + '" style="cursor:pointer"><div class="tx"><b>' + (x.kode ? '<span class="invKode">' + esc(x.kode) + '</span>' : '') + esc(x.nama) + '</b><div class="invMeta">' + esc([x.departemen, x.ruangan].filter(Boolean).join(' · ')) + (x.catatan ? '<br>“' + esc(x.catatan) + '”' : '') + '</div></div>' + chipKondisi(x.kondisi) + '</div>';
    }).join('') : '<div class="invMeta">Tidak ada barang rusak / hilang / kurang baik.</div>') + '</div>';
    [['Per divisi', d.perDepartemen], ['Per ruangan', d.perRuangan]].forEach(function (p) {
      var A = p[1] || [], mx = A.reduce(function (m, x) { return Math.max(m, x.item); }, 1);
      h += '<div class="kartu"><b>' + p[0] + '</b>' + A.map(function (x) { return '<div class="invBar"><span class="nm">' + esc(x.nama) + '</span><span class="bt"><i style="width:' + Math.round(x.item * 100 / mx) + '%"></i></span><span class="jl">' + x.item + (x.bermasalah ? ' <b style="color:var(--tMerah,#c62828)">· ' + x.bermasalah + '!</b>' : '') + '</span></div>'; }).join('') + '</div>';
    });
    h += '<div class="kartu"><div class="invTb"><button type="button" data-g="sheet">📄 Buka sheet database</button><button type="button" data-g="web">🌐 Versi web (impor Excel)</button></div><div class="kecil" style="margin-top:6px">Data sama dengan web Ceklis Inventaris lama. Isi dari sini langsung tampil di web, dan sebaliknya.</div></div>';
    return h;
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
  function progHtml() { var p = progres(); return '<div class="invProg" id="invProg"><div style="display:flex;justify-content:space-between;font-size:13px"><span>' + esc(labelCakupan()) + '</span><b>' + p.sudah + ' / ' + p.total + ' dicek' + (p.masalah ? ' · <span style="color:#b45309">' + p.masalah + ' masalah</span>' : '') + '</b></div><div class="bt"><i style="width:' + (p.total ? Math.round(p.sudah * 100 / p.total) : 0) + '%;' + (p.masalah ? 'background:#f59e0b' : '') + '"></i></div></div>'; }
  function ceklisHtml() {
    if (SELESAI) return '<div class="kartu" style="text-align:center"><div style="font-size:40px">✅</div><b style="font-size:16px">Ceklis tersimpan</b><div class="invMeta" style="margin:6px 0 10px">' + esc(SELESAI.pesan) + '</div>'
      + '<div class="invTb"><button type="button" data-g="sesi:' + esc(SELESAI.sesiId) + '">Lihat hasil</button><button type="button" class="utama" data-g="ceklisLagi">Ceklis lagi</button></div></div>';
    if (!CK) siapCK('');
    var dept = {}, ruang = {}; (D.items || []).forEach(function (it) { if (it.departemen) dept[it.departemen] = (dept[it.departemen] || 0) + 1; if (it.ruangan) ruang[it.ruangan] = (ruang[it.ruangan] || 0) + 1; });
    var opsi = '<option value="">Semua (' + (D.items || []).length + ' barang)</option><optgroup label="Per divisi">' + Object.keys(dept).sort().map(function (d) { return '<option value="D:' + esc(d) + '"' + (CK.cakupan === 'D:' + d ? ' selected' : '') + '>' + esc(d) + ' (' + dept[d] + ')</option>'; }).join('')
      + '</optgroup><optgroup label="Per ruangan">' + Object.keys(ruang).sort().map(function (d) { return '<option value="R:' + esc(d) + '"' + (CK.cakupan === 'R:' + d ? ' selected' : '') + '>' + esc(d) + ' (' + ruang[d] + ')</option>'; }).join('') + '</optgroup>';
    var h = '<div class="kartu"><label class="lb">Cakupan ceklis</label><select class="isian" data-ck="cakupan">' + opsi + '</select>'
      + '<label class="lb">Yang mengecek <i class="wajib">wajib</i></label><button type="button" class="isian invBtnSel" data-g="pilihPengecek"><span>' + esc(CK.nama || 'Pilih nama…') + '</span><span>▾</span></button>'
      + (CK.draft ? '<div class="kecil" style="margin-top:6px;color:#b45309">Draft sebelumnya dipulihkan dari HP ini.</div>' : '')
      + '<input class="isian" type="search" data-ck="cari" placeholder="Cari barang / kode / ruangan / PIC…" value="' + esc(CK.cari) + '" style="margin-top:8px"></div>';
    var L = itemsCakupan();
    h += progHtml();
    if (!L.length) return h + '<div class="kartu invKosong">Belum ada barang di cakupan ini. Tambah di tab Barang.</div>';
    h += '<div id="invCkDaftar">' + grup(L, 'departemen', 'Tanpa divisi').map(function (g) { return '<div class="invGrp" data-gr="1">' + esc(g.nama) + ' · ' + g.items.length + '</div>' + g.items.map(kartuCk).join(''); }).join('') + '</div>';
    var p = progres();
    h += '<div class="kartu"><div class="pesan" id="invCkPesan">' + esc(CK.pesan || '') + '</div>'
      + (CK.konfirm ? '<div class="invYakin"><b>Masih ada ' + (p.total - p.sudah) + ' barang belum dicek</b><div class="invMeta">Sudah dicek: ' + p.sudah + '. "Simpan yang sudah dicek" = hanya ' + p.sudah + ' barang itu masuk riwayat, sisanya tetap belum dicek.</div>'
        + '<div class="invTb"><button type="button" data-g="ckBatalKirim">Kembali cek</button><button type="button" data-g="ckKirimSemua">Tandai semua lengkap</button><button type="button" class="utama" data-g="ckKirimSebagian"' + (p.sudah ? '' : ' disabled') + '>Simpan yang sudah dicek (' + p.sudah + ')</button></div></div>'
        : '<div class="invTb"><button type="button" class="utama" data-g="ckKirim"' + (CK.sibuk ? ' disabled' : '') + '>' + (CK.sibuk ? '<span class="putar"></span> Menyimpan…' : 'Simpan ceklis') + '</button><button type="button" data-g="ckReset">Kosongkan</button></div>') + '</div>';
    return h;
  }
  function kartuCk(it) {
    var s = CK.state[it.id] || {}, st = s.st || '', kondisi = s.kondisi || (it.kondisiTerakhir === 'Baru' ? 'Baru' : 'Baik'), aktual = s.aktual != null ? s.aktual : it.jumlahTarget;
    var komp = (it.komponen || []).length ? (s.komp && s.komp.length === it.komponen.length ? s.komp : kompAwal(it)) : [], km = kompMasalah(komp).length;
    var h = '<div class="invCk ' + (st === 'ok' ? 'ok' : st === 'bad' ? 'bad' : '') + '" id="invCk_' + esc(it.id) + '"' + (cocokCari(it, CK.cari.toLowerCase().trim()) ? '' : ' hidden') + '><div class="at"><div class="tx"><b>' + (it.kode ? '<span class="invKode">' + esc(it.kode) + '</span>' : '') + esc(it.nama)
      + ' <span style="color:var(--redup);font-weight:400">×' + it.jumlahTarget + ' ' + esc(it.satuan) + '</span></b><div class="invMeta">' + chipJenis(it.jenis) + esc([it.brand, it.ruangan, (it.penanggungJawab || []).join(', ')].filter(Boolean).join(' · '))
      + (it.kondisiTerakhir ? ' · terakhir: ' + esc(it.kondisiTerakhir) : '') + '</div></div>' + (it.foto ? '<img loading="lazy" src="' + esc(it.foto) + '" alt="" data-g="zoom:' + esc(it.id) + '" onerror="this.style.display=\'none\'">' : '') + '</div>'
      + '<div class="invQ"><button type="button" class="' + (st === 'ok' ? 'okA' : '') + '" data-g="ck:' + esc(it.id) + ':ok">✅ Lengkap & baik</button><button type="button" class="' + (st === 'bad' ? 'badA' : '') + '" data-g="ck:' + esc(it.id) + ':bad">⚠️ Ada masalah</button></div>';
    if (komp.length) h += '<button type="button" class="tKecil" data-g="komp:' + esc(it.id) + '" style="margin-top:8px;width:100%">🧰 Cek isi / komponen (' + komp.length + ')' + (km ? ' · <b style="color:#b45309">' + km + ' bermasalah</b>' : '') + (s.kompBuka ? ' ▴' : ' ▾') + '</button>';
    if (komp.length && s.kompBuka) h += '<div class="invKomp">' + komp.map(function (k, i) {
      var bad = k.a < k.q || KOND_OK.indexOf(k.k) < 0;
      return '<div class="invKr' + (bad ? ' bad' : '') + '"><span>' + esc(k.n) + ' <span style="color:var(--redup)">×' + k.q + '</span></span><span class="invStep"><button type="button" data-g="kstep:' + esc(it.id) + ':' + i + ':-1">−</button><input class="isian" inputmode="numeric" data-ka="' + esc(it.id) + ':' + i + '" value="' + k.a + '"><button type="button" data-g="kstep:' + esc(it.id) + ':' + i + ':1">+</button></span>'
        + '<select class="isian" data-kk="' + esc(it.id) + ':' + i + '">' + kondisiList().map(function (x) { return '<option' + (x === k.k ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>';
    }).join('') + '</div>';
    if (st === 'bad') h += '<div class="invDt"><div><label class="lb">Jumlah ada (dari ' + it.jumlahTarget + ')</label><span class="invStep"><button type="button" data-g="step:' + esc(it.id) + ':-1">−</button><input class="isian" inputmode="numeric" data-ca="' + esc(it.id) + '" value="' + aktual + '"><button type="button" data-g="step:' + esc(it.id) + ':1">+</button></span></div>'
      + '<div><label class="lb">Kondisi</label><select class="isian" data-cc="' + esc(it.id) + '">' + kondisiList().map(function (x) { return '<option' + (x === kondisi ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div></div>'
      + '<textarea class="isian" data-cn="' + esc(it.id) + '" maxlength="500" placeholder="Catatan masalah (opsional)" style="margin-top:8px;min-height:44px">' + esc(s.catatan || '') + '</textarea>' + (s.catatanAuto ? '<div class="kecil" style="color:#b45309">' + esc(s.catatanAuto) + '</div>' : '');
    return h + '</div>';
  }
  function gambarKartu(id) {
    var it = item(id), el = document.getElementById('invCk_' + id); if (!it || !el) { gambar(); return; }
    var t = document.createElement('div'); t.innerHTML = kartuCk(it); el.parentNode.replaceChild(t.firstChild, el);
    var p = document.getElementById('invProg'); if (p) { var t2 = document.createElement('div'); t2.innerHTML = progHtml(); p.parentNode.replaceChild(t2.firstChild, p); }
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
      if (R.bunyi) R.bunyi('sukses'); if (R.getar) R.getar('sukses');
      hapusDraft(); SELESAI = { pesan: h.pesan || 'Tersimpan.', sesiId: h.sesiId }; var c = CK.cakupan, nm = CK.nama; CK = null; siapCK(c); CK.nama = nm; CK.draft = false;
      roti(h.pesan || 'Ceklis tersimpan.'); gambar(); keAtas(); muat(true);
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
    var L = saringBarang(); if (!L.length) return '<div class="kartu invKosong">Tidak ada barang yang cocok.</div>';
    return '<div class="kecil" style="margin:4px 2px">' + L.length + ' barang</div>' + grup(L, 'departemen', 'Tanpa divisi').map(function (g) {
      return '<div class="invGrp">' + esc(g.nama) + ' · ' + g.items.length + '</div><div class="kartu">' + g.items.map(function (it) {
        return '<div class="invIt" data-g="edit:' + esc(it.id) + '" style="cursor:pointer">' + (it.foto ? '<img class="invTh" loading="lazy" src="' + esc(it.foto) + '" alt="" data-g="zoom:' + esc(it.id) + '" onerror="this.style.visibility=\'hidden\'">' : '<span class="invTh kosong">📦</span>')
          + '<div class="tx"><b>' + (it.kode ? '<span class="invKode">' + esc(it.kode) + '</span>' : '') + esc(it.nama) + '</b><div class="invMeta">' + chipJenis(it.jenis) + esc([it.brand, it.jumlahTarget + ' ' + (it.satuan || ''), it.kategori].filter(Boolean).join(' · '))
          + '<br>' + esc([it.ruangan, (it.penanggungJawab || []).join(', ')].filter(Boolean).join(' · ')) + ((it.komponen || []).length ? ' · 🧰 ' + it.komponen.length + ' komponen' : '') + '</div></div>' + chipKondisi(it.kondisiTerakhir) + '</div>';
      }).join('') + '</div>';
    }).join('');
  }
  function masterHtml(j, label) {
    var L = j === 'ruangan' ? D.ruanganList || [] : D.departemenList || [];
    return '<label class="lb">' + label + ' (' + L.length + ')</label><div>' + L.map(function (m) { var k = 'mh:' + j + ':' + m.id; return '<span class="invChipP">' + esc(m.nama) + '<button type="button" data-g="' + k + '" aria-label="Hapus">' + (YAKIN === k ? 'Yakin?' : '×') + '</button></span>'; }).join('')
      + '</div><div class="invKf" style="grid-template-columns:minmax(0,1fr) auto"><input class="isian" data-mn="' + j + '" maxlength="80" placeholder="' + label + ' baru" value="' + esc(BR.mNama[j]) + '"><button type="button" class="tKecil" data-g="mt:' + j + '" style="color:var(--utama)">+ Tambah</button></div>';
  }
  function barangHtml() {
    var sel = function (k, L, semua) { return '<select class="isian" data-bf="' + k + '">' + '<option value="">' + semua + '</option>' + L.map(function (x) { var v = typeof x === 'string' ? x : x[0], t = typeof x === 'string' ? x : x[1]; return '<option value="' + esc(v) + '"' + (BR[k] === v ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>'; };
    var dl = {}, rl = {}; (D.items || []).forEach(function (it) { if (it.departemen) dl[it.departemen] = 1; if (it.ruangan) rl[it.ruangan] = 1; });
    var h = '<div class="kartu"><div class="invTb" style="margin-top:0"><button type="button" class="utama" data-g="tambah">+ Tambah barang</button><button type="button" data-g="masterBuka">' + (BR.master ? 'Tutup' : 'Kelola') + ' divisi & ruangan</button></div>'
      + (BR.master ? '<div style="margin-top:8px">' + masterHtml('departemen', 'Divisi') + masterHtml('ruangan', 'Ruangan') + '<div class="kecil" style="margin-top:6px">Hapus dari daftar = tidak muncul lagi di pilihan; barang lama tetap memakai nama itu. Hapus = ketuk 2x.</div></div>' : '')
      + '<input class="isian" type="search" data-bf="cari" placeholder="Cari nama / kode / brand / PIC…" value="' + esc(BR.cari) + '" style="margin-top:8px">'
      + '<div class="invDt">' + sel('dept', Object.keys(dl).sort(), 'Semua divisi') + sel('ruang', Object.keys(rl).sort(), 'Semua ruangan') + '</div>'
      + '<div style="margin-top:8px">' + sel('jenis', (D.jenisList || []).concat([['-', 'Jenis belum diisi']]), 'Semua jenis') + '</div></div>';
    return h + '<div id="invDaftar">' + daftarBarangHtml() + '</div>';
  }

  /* ---------- FORM BARANG ---------- */
  function bukaForm(id) {
    var it = id ? item(id) : null;
    FM = it ? { id: it.id, nama: it.nama, jenis: it.jenis, kategori: it.kategori, kode: it.kode, brand: it.brand, jumlahTarget: String(it.jumlahTarget), satuan: it.satuan, lokasi: it.lokasi, departemen: it.departemen,
      ruangan: it.ruangan, pj: (it.penanggungJawab || []).slice(), kondisi: it.kondisiTerakhir || 'Baik', catatan: it.catatan, komponen: (it.komponen || []).map(function (k) { return { n: k.n, q: k.q }; }), fotoLama: it.foto, foto: '', hapusFoto: false }
      : { nama: '', jenis: '', kategori: '', kode: '', brand: '', jumlahTarget: '1', satuan: 'Unit', lokasi: 'Pool PT. WHL', departemen: BR.dept || '', ruangan: BR.ruang || '', pj: [], kondisi: 'Baik', catatan: '', komponen: [], fotoLama: '', foto: '', hapusFoto: false };
    FM.pesan = ''; FM.sibuk = false; SUB = 'form'; gambar(); keAtas();
  }
  function fIn(k, label, ph, wajib, mode) { return '<label class="lb">' + label + (wajib ? ' <i class="wajib">wajib</i>' : '') + '</label><input class="isian" data-f="' + k + '"' + (mode ? ' inputmode="' + mode + '"' : '') + ' maxlength="150" value="' + esc(FM[k]) + '" placeholder="' + esc(ph || '') + '">'; }
  function fSel(k, label) { return '<label class="lb">' + label + '</label><button type="button" class="isian invBtnSel" data-g="fpil:' + k + '"><span>' + esc(FM[k] || 'Pilih…') + '</span><span>▾</span></button>'; }
  function saranHtml() {
    var q = String(FM.nama || '').trim().toUpperCase(); if (!q || FM.id || FM.saranTutup) return '';
    var kata = q.split(/\s+/), seen = {}, L = [];
    (D.items || []).forEach(function (it) { var k = it.nama.toUpperCase(); if (seen[k] || !kata.every(function (w) { return k.indexOf(w) >= 0; })) return; seen[k] = 1; L.push(it); });
    if (!L.length) return '';
    return '<div class="invSaran">' + L.slice(0, 8).map(function (it) { return '<button type="button" data-g="saran:' + esc(it.id) + '">' + esc(it.nama) + '<small>' + esc([it.kategori, it.departemen, it.ruangan, it.jumlahTarget + ' ' + it.satuan].filter(Boolean).join(' · ')) + ((it.komponen || []).length ? ' · 🧰 ' + it.komponen.length : '') + '</small></button>'; }).join('') + '<button type="button" data-g="saranTutup" style="color:var(--redup);text-align:center">Tutup saran (lanjut ketik = barang baru)</button></div>';
  }
  function formHtml() {
    var f = FM, foto = f.foto || (!f.hapusFoto && f.fotoLama), kSalin = {};
    var salin = (D.items || []).filter(function (it) { if (!(it.komponen || []).length || String(it.id) === String(f.id)) return false; var k = it.nama.toUpperCase() + '|' + it.komponen.length; if (kSalin[k]) return false; kSalin[k] = 1; return true; });
    var h = '<div class="kartu">' + fIn('nama', 'Nama barang', 'mis. Kursi Kantor', true) + '<div id="invSaran">' + saranHtml() + '</div>'
      + '<label class="lb">Jenis <i class="wajib">wajib</i></label><div class="invPil">' + (D.jenisList || ['Perlengkapan', 'Peralatan']).map(function (j) { return '<button type="button" data-g="fjenis:' + esc(j) + '" class="' + (f.jenis === j ? 'on' : '') + '">' + (j === 'Peralatan' ? '🔧 ' : '🧢 ') + esc(j) + '</button>'; }).join('') + '</div>'
      + '<div class="kecil">Perlengkapan = barang pendukung / habis pakai (APD, ATK). Peralatan = alat kerja (tool, mesin).</div>'
      + '<div class="invDt"><div>' + fIn('jumlahTarget', 'Jumlah', '1', true, 'numeric') + '</div><div>' + fSel('satuan', 'Satuan') + '</div></div>'
      + '<div class="invDt"><div>' + fSel('kategori', 'Kategori') + '</div><div>' + fIn('kode', 'Kode', 'mis. B1') + '</div></div>'
      + fIn('brand', 'Brand / merek', 'mis. Panasonic')
      + '<div class="invDt"><div>' + fSel('departemen', 'Divisi') + '</div><div>' + fSel('ruangan', 'Ruangan') + '</div></div>'
      + fIn('lokasi', 'Lokasi', 'mis. Pool PT. WHL')
      + '<label class="lb">Penanggung jawab (PIC)</label><div>' + f.pj.map(function (n, i) { return '<span class="invChipP">' + esc(n) + '<button type="button" data-g="pjHapus:' + i + '">×</button></span>'; }).join('') + '<button type="button" class="tKecil" data-g="pjTambah">+ Pilih staf</button></div>'
      + '<label class="lb">Kondisi sekarang</label><select class="isian" data-f="kondisi">' + kondisiList().map(function (x) { return '<option' + (x === f.kondisi ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>'
      + '<label class="lb">Catatan</label><textarea class="isian" data-f="catatan" maxlength="1000" style="min-height:52px">' + esc(f.catatan) + '</textarea></div>';
    h += '<div class="kartu invFoto"><b>Foto barang</b>' + (foto ? '<img src="' + esc(foto) + '" alt="Foto barang">' : '<div class="invMeta">Belum ada foto.</div>')
      + '<div class="invTb"><label class="utama">📷 Kamera<input type="file" accept="image/*" capture="environment" data-ff="1" hidden></label><label>🖼️ Galeri<input type="file" accept="image/*" data-ff="1" hidden></label>' + (foto ? '<button type="button" class="merah" data-g="fotoHapus">Hapus foto</button>' : '') + '</div></div>';
    h += '<div class="kartu"><b>🧰 Komponen / isi barang</b><div class="kecil">Untuk barang berisi banyak alat (mis. Tool Box). Saat ceklis, tiap komponen dicek jumlah & kondisinya.</div>'
      + f.komponen.map(function (k, i) { return '<div class="invKf"><input class="isian" data-kn="' + i + '" maxlength="120" value="' + esc(k.n) + '" placeholder="Nama komponen"><input class="isian" data-kq="' + i + '" inputmode="numeric" value="' + esc(k.q) + '"><button type="button" data-g="kfHapus:' + i + '">✖</button></div>'; }).join('')
      + '<div class="invTb"><button type="button" data-g="kfTambah">+ Tambah komponen</button>' + (salin.length ? '<button type="button" data-g="kfSalin">📋 Salin dari barang lain</button>' : '') + '</div>'
      + (f.salinTanya ? '<div class="invYakin">Form sudah punya ' + f.komponen.length + ' komponen. Komponen dari <b>' + esc((item(f.salinTanya) || {}).nama) + '</b>:<div class="invTb"><button type="button" data-g="kfSalinGanti">Ganti semua</button><button type="button" data-g="kfSalinTambah">Tambahkan</button><button type="button" data-g="kfSalinBatal">Batal</button></div></div>' : '') + '</div>';
    h += '<div class="kartu"><div class="pesan" id="invFmPesan">' + esc(f.pesan || '') + '</div><div class="invTb"><button type="button" class="utama" data-g="fmSimpan"' + (f.sibuk ? ' disabled' : '') + '>' + (f.sibuk ? '<span class="putar"></span> Menyimpan…' : f.id ? 'Simpan perubahan' : 'Tambah barang') + '</button><button type="button" data-g="kembali">Batal</button></div>'
      + (f.id ? '<div class="invTb"><button type="button" class="merah" data-g="fmHapus">' + (YAKIN === 'fmHapus' ? 'Ketuk lagi = hapus barang' : '🗑️ Hapus barang') + '</button></div><div class="kecil">Riwayat ceklis barang ini tetap ada walau barangnya dihapus.</div>' : '') + '</div>';
    return h;
  }
  function isiDariSaran(it) {
    var f = FM; f.nama = it.nama; f.saranTutup = true;
    ['kategori', 'brand', 'lokasi', 'satuan', 'jenis'].forEach(function (k) { if (!f[k] || (k === 'satuan' && f[k] === 'Unit') || (k === 'lokasi' && f[k] === 'Pool PT. WHL')) f[k] = it[k] || f[k]; });
    if ((it.komponen || []).length && !f.komponen.length) f.komponen = it.komponen.map(function (k) { return { n: k.n, q: k.q }; });
    gambar();
  }
  function opsiPil(k) {
    var dari = function (L) { var s = {}; L.forEach(function (x) { if (x) s[x] = 1; }); return Object.keys(s).sort(); };
    if (k === 'satuan') return { judul: 'Satuan', daftar: dari((D.satuanList || []).concat((D.items || []).map(function (i) { return i.satuan; }))), baru: '➕ Pakai yang diketik' };
    if (k === 'kategori') return { judul: 'Kategori', daftar: dari((D.kategoriList || []).concat((D.items || []).map(function (i) { return i.kategori; }))), baru: '➕ Pakai yang diketik' };
    if (k === 'departemen') return { judul: 'Divisi', daftar: dari((D.departemenList || []).map(function (m) { return m.nama; })), baru: '➕ Divisi baru (yang diketik)', ket: 'Divisi baru otomatis masuk daftar.' };
    return { judul: 'Ruangan', daftar: dari((D.ruanganList || []).map(function (m) { return m.nama; })), baru: '➕ Ruangan baru (yang diketik)', ket: 'Ruangan baru otomatis masuk daftar.' };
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
      if (R.bunyi) R.bunyi('sukses'); roti(h.pesan || 'Tersimpan.'); SUB = ''; FM = null; VIEW = 'barang'; gambar(); muat(true);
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
    var L = sesiTersaring(), n = Object.keys(RW.terpilih).length;
    var h = '<div class="kartu"><div class="invDt"><div><label class="lb">Dari</label><input class="isian" type="date" data-rw="dari" value="' + esc(RW.dari) + '"></div><div><label class="lb">Sampai</label><input class="isian" type="date" data-rw="sampai" value="' + esc(RW.sampai) + '"></div></div>'
      + '<div class="invTb"><button type="button" data-g="rwBulan">Bulan ini</button><button type="button" data-g="rwSemua">Semua</button><button type="button" data-g="rwPilih">' + (RW.pilih ? 'Selesai pilih' : '☑️ Pilih') + '</button></div>'
      + '<div class="invTb"><button type="button" data-g="pdfRentang">📄 PDF sesuai tanggal</button><button type="button" data-g="xlsRentang">📊 Excel</button></div>'
      + '<div class="kecil" style="margin-top:6px">' + L.length + ' dari ' + (D.sesi || []).length + ' sesi</div>'
      + (RW.pilih ? '<div class="invTb"><button type="button" data-g="rwSemuaPilih">Pilih semua</button><button type="button" data-g="rwKosong">Kosongkan</button><button type="button" class="merah" data-g="rwHapus"' + (n ? '' : ' disabled') + '>' + (YAKIN === 'rwHapus' ? 'Ketuk lagi = hapus ' + n + ' sesi' : '🗑️ Hapus terpilih (' + n + ')') + '</button></div>' : '') + '</div>';
    if (!L.length) return h + '<div class="kartu invKosong">Belum ada ceklis di rentang ini.</div>';
    return h + '<div class="kartu">' + L.map(function (s) {
      return '<div class="invSs" data-g="' + (RW.pilih ? 'rwT:' : 'sesi:') + esc(s.sesiId) + '" style="cursor:pointer">' + (RW.pilih ? '<input type="checkbox" tabindex="-1"' + (RW.terpilih[s.sesiId] ? ' checked' : '') + '>' : '')
        + '<div class="tx"><b>' + esc(s.tanggal) + ' · ' + esc(s.yangMengecek) + '</b><div class="invMeta">' + esc(s.cakupan) + ' · ' + s.totalItem + ' barang' + (s.kurang ? ' · ' + s.kurang + ' kurang' : '') + (s.perbaikan ? ' · ' + s.perbaikan + ' perbaikan' : '') + (s.hilang ? ' · ' + s.hilang + ' hilang' : '') + '</div></div>'
        + (s.jumlahBermasalah ? '<span class="chip merah">' + s.jumlahBermasalah + ' masalah</span>' : '<span class="chip hijau">Aman</span>') + '</div>';
    }).join('') + '</div>';
  }
  function bukaDetail(id) {
    DT = { sesiId: id, data: null, hanyaMasalah: false, galat: '' }; SUB = 'detail'; gambar(); keAtas();
    panggil('detail', { sesiId: id }, 60000).then(function (h) { if (!DT || DT.sesiId !== id) return; if (h && h.ok) DT.data = h; else DT.galat = (h && h.pesan) || 'Gagal memuat.'; gambar(); }, function (e) { if (DT) { DT.galat = (e && e.message) || 'Tidak tersambung.'; gambar(); } });
  }
  function detailHtml() {
    if (DT.galat) return '<div class="kartu invKosong">' + esc(DT.galat) + '</div>';
    if (!DT.data) return '<div class="kartu invKosong"><span class="putar"></span> Memuat…</div>';
    var hd = DT.data.head, L = DT.data.items, mas = L.filter(function (x) { return x.bermasalah; }).length, T = DT.hanyaMasalah ? L.filter(function (x) { return x.bermasalah; }) : L;
    var h = '<div class="kartu"><b style="font-size:15px">' + esc(hd.tanggal) + ' · ' + esc(hd.yangMengecek) + '</b><div class="invMeta">' + esc(hd.cakupan) + ' · simpan ' + esc(hd.waktuSubmit) + '</div>'
      + '<div style="margin-top:6px">' + (mas ? '<span class="chip merah">' + mas + ' bermasalah</span> ' : '<span class="chip hijau">Semua lengkap & baik</span> ') + '<span class="chip">' + L.length + ' barang</span></div>'
      + '<div class="invTb"><button type="button" data-g="dtMasalah">' + (DT.hanyaMasalah ? 'Tampilkan semua' : 'Hanya bermasalah') + '</button><button type="button" data-g="pdfSesi">📄 PDF</button></div>'
      + '<div class="invTb"><button type="button" class="merah" data-g="dtHapus">' + (YAKIN === 'dtHapus' ? 'Ketuk lagi = hapus sesi ini' : '🗑️ Hapus sesi') + '</button></div></div>';
    h += grup(T, 'departemen', 'Tanpa divisi').map(function (g) {
      return '<div class="invGrp">' + esc(g.nama) + ' · ' + g.items.length + '</div><div class="kartu">' + g.items.map(function (x) {
        var it = item(x.itemId);
        return '<div class="invIt">' + (it && it.foto ? '<img class="invTh" loading="lazy" src="' + esc(it.foto) + '" alt="" data-g="zoom:' + esc(it.id) + '" onerror="this.style.visibility=\'hidden\'">' : '<span class="invTh kosong">📦</span>')
          + '<div class="tx"><b>' + (x.kode ? '<span class="invKode">' + esc(x.kode) + '</span>' : '') + esc(x.nama) + '</b><div class="invMeta">Ada ' + x.jumlahAktual + ' dari ' + x.jumlahTarget + ' ' + esc(x.satuan) + ' · ' + esc(x.kondisi) + (x.ruangan ? ' · ' + esc(x.ruangan) : '')
          + (x.catatan ? '<br>“' + esc(x.catatan) + '”' : '') + ((x.komponenHasil || []).length ? '<br>' + x.komponenHasil.map(function (k) { var bad = k.a < k.q || KOND_OK.indexOf(k.k) < 0; return (bad ? '✗ ' : '✓ ') + esc(k.n) + ' ' + k.a + '/' + k.q + (KOND_OK.indexOf(k.k) < 0 ? ' ' + esc(k.k) : ''); }).join(' · ') : '') + '</div></div>' + chipStatus(x.status) + '</div>';
      }).join('') + '</div>';
    }).join('');
    return h;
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
    if (e.getAttribute('data-f') === 'kondisi' && FM) { FM.kondisi = e.value; return; }
    if ((a = e.getAttribute('data-bf')) && a !== 'cari') { BR[a] = e.value; gambar(); return; }
    if ((a = e.getAttribute('data-rw'))) { RW[a] = e.value; gambar(); return; }
    if (e.getAttribute('data-ck') === 'cakupan') { var nm = CK.nama; siapCK(e.value); if (!CK.nama) CK.nama = nm; gambar(); return; }
    if ((a = e.getAttribute('data-cc')) && CK) { var it = item(a); if (it) { var s = stateOf(it); s.kondisi = e.value; s.st = 'bad'; simpanDraft(); gambarKartu(a); } return; }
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
    if (n.indexOf('tab:') === 0) { VIEW = n.slice(4); SUB = ''; if (VIEW !== 'ceklis') SELESAI = null; gambar(); keAtas(); return; }
    if (n === 'tambah') { bukaForm(null); return; }
    if (n.indexOf('edit:') === 0) { if (item(n.slice(5))) bukaForm(n.slice(5)); else roti('Barang sudah tidak ada di daftar.'); return; }
    if (n.indexOf('sesi:') === 0) { bukaDetail(n.slice(5)); return; }
    /* ceklis */
    if (n === 'ceklisLagi') { SELESAI = null; gambar(); keAtas(); return; }
    if (n === 'pilihPengecek') { pilih({ judul: 'Yang mengecek', daftar: labelStaf(), nilai: '', baru: '✏️ Pakai nama yang diketik', ket: (D.staf || []).length ? '' : 'Daftar staf belum terbaca, ketik nama di kotak cari.', pilih: function (v) { CK.nama = namaStaf(v); simpanDraft(); gambar(); }, tambah: function (q) { CK.nama = q; simpanDraft(); gambar(); } }); return; }
    if (n.indexOf('ck:') === 0) { var p = n.split(':'); setCek(p[1], p[2]); return; }
    if (n.indexOf('komp:') === 0) { var ik = item(n.slice(5)), sk = stateOf(ik); sk.kompBuka = !sk.kompBuka; if (!sk.komp || sk.komp.length !== ik.komponen.length) sk.komp = kompAwal(ik); gambarKartu(ik.id); return; }
    if (n.indexOf('kstep:') === 0) { var p2 = n.split(':'), it2 = item(p2[1]), s2 = stateOf(it2); if (!s2.komp || s2.komp.length !== it2.komponen.length) s2.komp = kompAwal(it2); i = +p2[2]; s2.komp[i].a = Math.max(0, (Number(s2.komp[i].a) || 0) + Number(p2[3])); ubahKomp(p2[1]); gambarKartu(p2[1]); return; }
    if (n.indexOf('step:') === 0) { var p3 = n.split(':'), it3 = item(p3[1]), s3 = stateOf(it3); s3.aktual = Math.max(0, (Number(s3.aktual) || 0) + Number(p3[2])); simpanDraft(); gambarKartu(p3[1]); return; }
    if (n === 'ckKirim') {
      if (CK.sibuk) return; if (!CK.nama) { CK.pesan = 'Pilih nama yang mengecek dulu.'; gambar(); return; }
      var L = itemsCakupan(); if (!L.length) return; var belum = L.filter(function (it) { return !(CK.state[it.id] && CK.state[it.id].st); });
      if (belum.length) { CK.konfirm = true; gambar(); var y = lapisEl.querySelector('.invYakin'); if (y && y.scrollIntoView) y.scrollIntoView({ block: 'center' }); return; }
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
    if (n === 'pjTambah') { pilih({ judul: 'Penanggung jawab', daftar: labelStaf(), baru: '✏️ Pakai nama yang diketik', pilih: function (v) { v = namaStaf(v); if (FM.pj.indexOf(v) < 0) FM.pj.push(v); gambar(); }, tambah: function (q3) { if (FM.pj.indexOf(q3) < 0) FM.pj.push(q3); gambar(); } }); return; }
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
      panggil('itemHapus', { id: hid }, 30000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (h && h.ok) { SUB = ''; FM = null; VIEW = 'barang'; gambar(); muat(true); } }, function (e) { roti((e && e.message) || 'Gagal.'); }); return;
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
    if (n === 'dtHapus') { if (!yakin('dtHapus')) return; panggil('hapusSesi', { sesiIds: [DT.sesiId] }, 60000).then(function (h) { roti((h && h.pesan) || 'Selesai.'); if (h && h.ok) { SUB = ''; DT = null; VIEW = 'riwayat'; gambar(); muat(true); } }, function (e) { roti((e && e.message) || 'Gagal.'); }); return; }
  }
  function buka(ctx, tab) {
    CTX = ctx || CTX; var S = sesi(); cekSiapa(S);
    var jalan = function () { if (tab) VIEW = tab; SUB = ''; gambar(); muat(!!D); };
    if (boleh(S)) { jalan(); return; }
    if (!S || !S.user || S.user.peran === 'driver' || !punya()) { roti('Ceklis Inventaris khusus petugas GA & pimpinan.'); return; }
    cekHak(S).then(function (x) { if (x) jalan(); else roti('Ceklis Inventaris khusus petugas GA & pimpinan.'); });
  }
  window.WHL_INV = { boleh: boleh, buka: buka, tutup: tutup, kembali: kembali, siap: punya, pasang: function (c) { CTX = c || CTX; },
    lupakan: function () { D = null; CK = null; FM = null; DT = null; SELESAI = null; PIL = null; ZOOM = ''; HAK = {}; HAK_MUAT = {}; SIAPA = ''; VIEW = 'ringkas'; SUB = ''; tutup(); } };
})();
