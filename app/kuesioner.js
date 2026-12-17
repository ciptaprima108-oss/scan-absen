/* WHL App v2.10 — layar ASLI Kuesioner saling menilai (anonim) + pintu K3 (HSE Officer).
 * Mesin: Absensi Tambang, api "ksn" (Kuesioner.gs, live V29). Balasan JSON polos (tanpa bungkus hasil).
 *   ksnLogin [id, pin] · ksnStatus [token] · ksnKirim [token, rahasia, {nik, t[4], s[2], alasan}] · k3Daftar [token] · k3Simpan [token, {...}]
 * ANONIM: "rahasia" = teks acak 48 huruf yang dibuat SEKALI di perangkat ini (crypto.getRandomValues), disimpan hanya di penyimpanan app
 *   (Capacitor Preferences), tidak diturunkan dari NRP dan tidak pernah dikirim ke tempat lain selain bersama jawaban ke ksnKirim.
 * Jawaban yang sudah diisi disimpan di perangkat (server tidak bisa mengembalikannya). Aturan (sama dengan server & kuesioner.html):
 *   tidak menilai diri sendiri · nilai 1–2 atau 5 wajib alasan >= 10 huruf · "Tidak tahu" seluruhnya TIDAK dikirim · periode harus buka.
 * gaya-a-kuesioner-15des (Vanesa 15 Des; gaya A "Brankas biru"): layar memakai pustaka whl3d.js; skala 1-5 jadi wajah. Anonim, aturan wajib, antrean jawaban, dan panggilan server TIDAK berubah.
 *   WHL_KSN.gaya / WHL_KSN.wajah dipakai juga oleh kuesioner-driver.js dan ksn-wajib.js.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, R = window.WHL_RASA, Simpan = API.Simpan, K = window.WHL_KONFIG;
  var K_RHS = 'whlKsnRahasia';
  var ST = null, ISI = {}, CTX = null, lapisEl = null, bukaNik = '', cari = '', K3 = null, k3Buka = '';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* ---------- gaya & potongan bersama ---------- */
  function gaya() {
    if (document.getElementById('qsGaya')) return; var st = document.createElement('style'); st.id = 'qsGaya';
    st.textContent = '.qsL h2{font-size:19px;font-weight:800;letter-spacing:-.3px;margin:24px 4px 12px;display:flex;align-items:baseline;gap:8px}.qsL h2 small{font-size:13px;font-weight:700;letter-spacing:0;color:var(--w3-rd)}.qsL h3{font-size:16.5px;font-weight:800;line-height:1.3;margin:0}.qsL .w3-ket{text-align:left;line-height:1.5;margin:4px 6px 14px!important}.qsL .w3-ket b{color:var(--w3-tk)}.qsL .w3-pesan{margin-bottom:14px}'
      + '.qsL .w3-total>b{font-size:50px}.qsL .w3-total>b.teks{font-size:29px;letter-spacing:-.8px;line-height:1.12}.qsL .w3-total>b i{font-style:normal;font-size:20px;font-weight:700;letter-spacing:0;margin-left:7px;color:var(--w3-sub)}.qsL .w3-total p{margin-top:4px;line-height:1.4}'
      /* garis kemajuan di kepala */
      + '.qsMj{position:relative;max-width:640px;height:12px;margin:16px auto 0;border-radius:99px;background:rgba(0,10,35,.4);box-shadow:0 1px 3px rgba(0,0,0,.35) inset;overflow:hidden}.qsMj i{display:block;height:100%;border-radius:99px;background:linear-gradient(180deg,#b9f7d2,#35c67a);transition:width .4s cubic-bezier(.2,.8,.2,1)}'
      + '.qsL .qsCari{margin-bottom:14px}'
      /* daftar orang */
      + '.qsL .qsOr{display:flex;align-items:center;gap:13px;width:100%;min-height:68px;padding:12px 14px;margin-bottom:11px;border-radius:22px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul);color:var(--w3-tk);transition:transform .12s}.qsL .qsOr:active{transform:scale(.98)}.qsL .qsOr[aria-disabled]{opacity:.75}.qsOr .tx>b{font-size:15.5px}.qsOr .qsIk{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,#20a868,#067038);box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 -2px 0 rgba(0,0,0,.25) inset}.qsOr .qsIk .w3-ik{width:18px;height:18px;stroke-width:3.2}'
      + '.qsIsi{flex:none;min-width:64px;box-sizing:border-box;padding:10px 14px;border-radius:14px;text-align:center;font-size:14px;font-weight:800;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 -3px 0 rgba(0,0,0,.22) inset}'
      /* satu pertanyaan */
      + '.qsBt .w3-ketB{display:block;font-size:14.5px;line-height:1.45;color:var(--w3-rd);margin-top:4px}.qsBt.kurang{outline:2.5px solid #d9822b;outline-offset:-2.5px}.qsSk{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px;margin-top:15px}.qsL .qsSk button{min-height:78px;padding:8px 0 7px;border-radius:18px;text-align:center;font-size:15px;font-weight:800;color:var(--w3-tk);background:var(--w3-gr);transition:transform .16s cubic-bezier(.2,1.4,.4,1)}'
      + '.qsW{display:block;width:40px;height:40px;margin:0 auto 5px;border-radius:50%;color:#3d2200;box-shadow:0 1.5px 0 rgba(255,255,255,.6) inset,0 -3px 0 rgba(0,0,0,.18) inset,0 5px 8px -3px rgba(8,28,70,.5)}.qsW svg{display:block;width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}.qsW .t{fill:currentColor;stroke:none}.qsW.n1{background:radial-gradient(circle at 35% 25%,#ff9d8f,#d93a30)}.qsW.n2{background:radial-gradient(circle at 35% 25%,#ffc08a,#ee7a2b)}.qsW.n3{background:radial-gradient(circle at 35% 25%,#ffe79a,#f0b726)}.qsW.n4{background:radial-gradient(circle at 35% 25%,#d3f29a,#83c23c)}.qsW.n5{background:radial-gradient(circle at 35% 25%,#a4f0c3,#27ab63)}'
      + '.qsSk.ada button:not(.on){opacity:.62}.qsL .qsSk button.on{color:#fff;background:linear-gradient(170deg,var(--w3-u1),var(--w3-u3));box-shadow:0 1.5px 0 rgba(255,255,255,.45) inset,0 -3px 0 rgba(0,0,0,.25) inset,0 10px 14px -8px rgba(8,28,70,.8);transform:translateY(-4px) scale(1.05)}.qsLb{display:block;min-height:20px;margin-top:13px;font-size:14.5px;font-weight:800;text-align:center}.qsLb.blm{color:var(--w3-rd);font-weight:600}.qsLb.wjb{color:#a24a05}html[data-tema="gelap"] .qsLb.wjb{color:#ffc07d}'
      + '.qsL .qsTt{display:block;min-height:44px;margin:8px auto 0;padding:0 20px;border-radius:99px;font-size:14px;font-weight:700;text-align:center;background:var(--w3-gr)}.qsL .qsTt.on{color:#fff;background:linear-gradient(170deg,var(--w3-u1),var(--w3-u3))}.qsAls{display:flex;flex-wrap:wrap;gap:9px;margin-top:13px}.qsL .qsAls button{min-height:46px;padding:0 17px;border-radius:99px;font-size:14.5px;font-weight:700;background:var(--w3-gr)}.qsL .qsAls button.on{color:#fff;background:linear-gradient(170deg,var(--w3-u1),var(--w3-u3))}'
      /* tombol bawah + pesan salah isi di atasnya supaya selalu kelihatan */
      + '.qsL .qsDs{display:block}.qsDs .dua{display:flex;gap:10px}.qsDs .ps{margin-bottom:12px;padding:12px 15px;border-radius:16px;font-size:14px;font-weight:700;line-height:1.4;color:#fff;background:linear-gradient(170deg,#c9302c,#8c1212);box-shadow:0 10px 16px -8px rgba(80,0,0,.7)}.qsDs .ps:empty{display:none}.qsL .qsDs .w3-utama:disabled{opacity:.5}.qsL .qsDs .w3-kedua{flex:.8;font-size:15px}.qsL .w3-isi.qsDua{padding-bottom:calc(150px + env(safe-area-inset-bottom))}'
      /* K3 */
      + '.k3T{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0 4px}.k3T label{font-size:13px;font-weight:700;line-height:1.3;text-align:center}.k3T small{display:block;font-size:12.5px;color:var(--w3-rd)}.k3T .w3-isian{margin-top:7px;padding:10px 4px;text-align:center;font-size:24px;font-weight:800}.qsL .k3Kp{display:flex;align-items:center;gap:13px;width:100%;min-height:48px}.k3Nl{flex:none;min-width:56px;text-align:center;font-size:22px;font-weight:800;letter-spacing:-.5px}.k3Nl small{display:block;font-size:12px;letter-spacing:0;font-weight:700;color:var(--w3-rd)}.qsL .k3Sim{width:100%;margin-top:14px}.k3Ps{margin-top:10px;font-size:14px;font-weight:700;color:#a51616}html[data-tema="gelap"] .k3Ps{color:#ff9d9a}'
      + '@media(min-width:900px){.qsL .w3-isi{max-width:820px}}@media(max-width:350px){.qsL .w3-total>b{font-size:40px}.qsL .w3-total>b.teks{font-size:25px}.qsSk{gap:5px}.qsW{width:34px;height:34px}.qsL .qsSk button{min-height:70px}}html.hemat .qsL .qsSk button,html.hemat .qsMj i{transition:none}@media (prefers-reduced-motion: reduce){.qsL .qsSk button,.qsMj i{transition:none}}';
    document.head.appendChild(st);
  }
  /** wajah skala 1 (buruk) .. 5 (bagus) */
  function wajah(n) {
    var m = ['M12.5 29.5q7.5-8 15 0', 'M13 28.5q7-4.5 14 0', 'M13.5 27.5h13', 'M12.5 25.5q7.5 6.5 15 0', 'M11.5 24q8.5 12.5 17 0z'][n - 1];
    return '<span class="qsW n' + n + '" aria-hidden="true"><svg viewBox="0 0 40 40"><circle class="t" cx="14" cy="17" r="2.4"/><circle class="t" cx="26" cy="17" r="2.4"/>' + (n === 1 ? '<path d="M10 11l6.5 2.6M30 11l-6.5 2.6"/>' : '') + '<path' + (n === 5 ? ' class="t"' : '') + ' d="' + m + '"/></svg></span>';
  }
  /** skala({id, nm, v, label, attr(n)}) */
  function skala(o) { return '<div class="qsSk' + (o.v ? ' ada' : '') + '" role="radiogroup" aria-label="' + esc(o.nm) + '">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" role="radio" aria-checked="' + (o.v === n) + '" aria-label="' + n + ' ' + esc(o.label[n - 1]) + '" class="' + (o.v === n ? 'on' : '') + '" ' + o.attr(n) + '>' + wajah(n) + n + '</button>'; }).join('') + '</div>'; }
  function ket(t) { return '<p class="w3-ket">' + t + '</p>'; }
  function maju(b, n) { return '<div class="qsMj" role="progressbar" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + b + '"><i style="width:' + (n ? Math.min(100, Math.round(b / n * 100)) : 0) + '%"></i></div>'; }
  function dasar(idPesan, tombol, isiPesan) { return '<div class="w3-dasar qsDs"><div class="ps" id="' + idPesan + '" role="alert">' + (isiPesan || '') + '</div><div class="dua">' + tombol + '</div></div>'; }
  function rpc(fn, args) {
    return new Promise(function (ok, gagal) {
      var t = setTimeout(function () { gagal(new Error('Server lama menjawab. Cek sinyal, coba lagi.')); }, 60000);
      fetch(K.ABSEN, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ api: 'ksn', fn: fn, args: args || [] }), redirect: 'follow', cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (b) { clearTimeout(t); ok(b && b.hasil && b.ok === true && b.hasil.ok !== undefined ? b.hasil : (b || {})); }, function (e) { clearTimeout(t); gagal(e); });
    });
  }
  function token() { return (CTX && CTX.sesi && (CTX.sesi.tokenKsn || CTX.sesi.tokenAbm)) || ''; }
  /* kuis-kirim-aman-30nov: jawaban disimpan di HP dulu + kirim ulang otomatis; server: 1 penilai = 1 nilai per rekan ("sudah") */
  function akunKsn() { return String((CTX && CTX.sesi && (CTX.sesi.idProfil || CTX.sesi.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  if (window.WHL_KIRIM) WHL_KIRIM.daftar('ksn', { akun: akunKsn,
    kirim: function (it) { if (!token()) return Promise.resolve({ ok: false, login: false }); return rahasia().then(function (rhs) { return rpc('ksnKirim', [token(), rhs, it.data]); }).then(function (h) { return h && !h.ok && h.sudah ? { ok: true, sudah: true, pesan: h.pesan } : h; }); },
    selesai: function (it, h) {
      var x = ISI[it.data.nik]; if (x && h && h.ok !== false) { x.kirim = true; x.antre = false; x.tt = false; simpanIsi(); }
      kabar(); if (lapisEl && !bukaNik && ST) gambarDaftar();
      if (CTX && CTX.roti && h) CTX.roti(h.ok !== false ? 'Penilaian yang tertunda sudah terkirim ✓' : 'Penilaian tertunda ditolak server: ' + (h.pesan || ''));
    } });
  function bannerAntreKsn() { var n = window.WHL_KIRIM ? WHL_KIRIM.jumlah('ksn') : 0; return n ? W.pesan('awas', n + ' penilaian belum terkirim', 'Dikirim ulang otomatis. Jawaban aman di HP ini. Dihitung selesai setelah server menerima.', '<button type="button" class="w3-kedua" data-k="kirimUlang" style="width:100%;min-height:50px;font-size:15px;margin-top:12px">Kirim ulang sekarang</button>') : ''; }
  function kunciIsi() { return 'whlKsnIsi_' + ST.periode + '_' + String(ST.nik || '').replace(/[^A-Za-z0-9]/g, ''); }
  function simpanIsi() { kabar(); return Simpan.taruh(kunciIsi(), JSON.stringify(ISI)); }
  /* kuesioner-wajib-25nov: kabari gerbang wajib (ksn-wajib.js) tiap ada perubahan; tanpa RPC */
  function kabar() { setTimeout(function () { try { document.dispatchEvent(new CustomEvent('whl-ksn-berubah', { detail: { jenis: 'staf' } })); } catch (e) { /* */ } }, 0); }
  /* kuesioner-wajib-25nov: "Tidak tahu" dicatat juga di server (tanpa nilai) -> dihitung tuntas walau ganti HP. Server lama (tanpa ST.wajib) = lokal saja. */
  function ttServer(nik) {
    if (!ST || !ST.wajib || !ST.buka || !nik) return Promise.resolve(false);
    return rahasia().then(function (rhs) { return rpc('ksnKirim', [token(), rhs, { nik: nik, tt: true }]); }).then(function (h) {
      if (h && h.ok && h.tt) { ST.tt = ST.tt || []; if (ST.tt.indexOf(nik) < 0) ST.tt.push(nik); kabar(); return true; }
      return false;
    }, function () { return false; });
  }
  /* kuesioner-semua-butir-25nov: tanya server rekan mana yang dulu terkirim belum lengkap (pakai rahasia HP, tanpa nilai) */
  function periksaKurang() {
    if (!ST || !ST.wajib || !ST.wajib.aktif || !ST.buka) return Promise.resolve();
    return rahasia().then(function (rhs) { return rpc('ksnKirim', [token(), rhs, { periksa: true }]); }).then(function (h) { if (h && h.ok && h.periksa) ST.kurang = h.kurang || []; }, function () { /* server lama / sinyal: pakai data HP saja */ });
  }
  function sinkronTt() { if (!ST || !ST.wajib || !ST.buka) return; Object.keys(ISI).forEach(function (nik) { var x = ISI[nik]; if (x && x.tt && !x.kirim && (ST.tt || []).indexOf(nik) < 0 && (ST.sudah || []).indexOf(nik) < 0) ttServer(nik); }); }
  /* v3.6 (audit S6): rahasia penilai PER AKUN, bukan per HP — 2 staf di 1 HP tidak saling menimpa penilaian.
     Rahasia lama (per HP) dipakai akun pertama yang membuka kuesioner sesudah update, supaya jawabannya tetap tersambung. */
  function kunciRhs() { return K_RHS + '_' + String((CTX && CTX.sesi && (CTX.sesi.idProfil || CTX.sesi.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function rahasia() {
    var kk = kunciRhs();
    return Simpan.ambil(kk).then(function (r) {
      if (/^[A-Za-z0-9_-]{32,80}$/.test(r)) return r;
      return Simpan.ambil(K_RHS).then(function (lama) {
        if (!/^[A-Za-z0-9_-]{32,80}$/.test(lama)) return null;
        return Simpan.taruh(kk, lama).then(function () { return Simpan.taruh(K_RHS, null); }).then(function () { return lama; }); // pindah ke akun ini, kunci HP dibuang
      });
    }).then(function (r) {
      if (r) return r;
      var a = new Uint8Array(48), h = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', o = '';
      (window.crypto || window.msCrypto).getRandomValues(a); for (var i = 0; i < a.length; i++) o += h.charAt(a[i] % 64);
      return Simpan.taruh(kk, o).then(function () { return o; });
    });
  }
  function rekan() { return ST ? (ST.staf || []).filter(function (o) { return o.nik !== ST.nik; }) : []; }
  function wajibAktif() { return !!(ST && ST.wajib && ST.wajib.aktif); } /* kuesioner-wajib-25nov: selama wajib, "Tidak tahu" tidak dihitung & tombolnya disembunyikan (Fanza: pokoknya harus isi) */
  /* kuesioner-semua-butir-25nov: selama wajib, rekan yang terkirim belum lengkap = "kurang" (belum tuntas) */
  function lengkapLokal(x) { return !!(x && ST && (ST.butir || []).every(function (b) { var n = Number(x.v && x.v[b.id]); return n >= 1 && n <= 5; })); }
  function statusOrang(nik) { var s0 = statusOrang0(nik); if (!wajibAktif()) return s0; if (s0 === 'tt') return 'belum'; if (s0 === 'ok' && ((ST.kurang || []).indexOf(nik) >= 0 || (ISI[nik] && ISI[nik].kirim && !lengkapLokal(ISI[nik])))) return 'kurang'; return s0; }
  function statusOrang0(nik) { var x = ISI[nik]; if ((!x || !x.kirim) && ST && (ST.sudah || []).indexOf(nik) >= 0) return 'ok'; if (x && x.antre && !x.kirim) return 'antre'; /* kuis-kirim-aman-30nov: antre = belum selesai sampai server menerima */ /* v3.6: server mencatat sudah dinilai */ if ((!x || (!x.kirim && !x.tt)) && ST && (ST.tt || []).indexOf(nik) >= 0) return 'tt'; /* kuesioner-wajib-25nov: tidak tahu tercatat di server */ return !x ? 'belum' : x.kirim ? 'ok' : x.tt ? 'tt' : (Object.keys(x.v || {}).length || x.alasan ? 'draf' : 'belum'); }
  function sisa() { return rekan().filter(function (o) { var s = statusOrang(o.nik); return s !== 'ok' && s !== 'tt'; }).length; }

  /** Muat status kuesioner untuk kartu Beranda. -> {ada, buka, alasan, sisa, jumlah, k3, perluPin, galat} */
  function muat(ctx) {
    CTX = ctx;
    if (!token()) return Promise.resolve({ ada: false, perluPin: true });
    return rpc('ksnStatus', [token()]).then(function (h) {
      if (h.login === false) return { ada: false, perluPin: true };
      if (!h.ok) return { ada: false, galat: h.pesan || 'Kuesioner belum bisa dimuat.' };
      ST = h;
      return Simpan.ambil(kunciIsi()).then(function (v) { try { ISI = JSON.parse(v || '{}') || {}; } catch (e) { ISI = {}; } return periksaKurang(); }).then(function () { sinkronTt(); kabar(); return ringkas(); }); /* kuesioner-semua-butir-25nov: + periksa belum lengkap */ /* kuesioner-wajib-25nov: tidak tahu lama dikirim ulang */
    }, function (e) { return { ada: false, galat: e.message }; });
  }
  function ringkas() { return ST ? { ada: true, buka: !!ST.buka, alasan: ST.alasan || '', sisa: sisa(), jumlah: rekan().length, k3: !!ST.k3, periode: ST.periode, wajib: ST.wajib || null, ikut: ST.ikut !== false } : { ada: false }; } /* kuesioner-wajib-25nov: + wajib (dari server) */

  /* ---------- lapis penuh ---------- */
  function lapis(html) {
    if (lapisEl) { lapisEl.innerHTML = html; return lapisEl; } // sudah terbuka: ganti isi saja (tanpa kedip)
    var d = document.createElement('div'); gaya(); d.className = 'lapis ksnLapis ksnStafLapis qsL w3-layar'; d.innerHTML = html; /* kuesioner-wajib-25nov: kelas khusus supaya tampil di atas gerbang */ document.body.appendChild(d); lapisEl = d;
    requestAnimationFrame(function () { d.classList.add('tampil'); });
    d.addEventListener('click', klik); d.addEventListener('input', ketik);
    return d;
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, R.hemat() ? 0 : 220); if (CTX && CTX.selesai) CTX.selesai(ringkas()); }
  /** kepala(judul, sub, aksi kembali, isi tambahan W.kepala) + tombol Back HP tersembunyi; dibuka <div class="w3-gulir">, ditutup oleh tutupIsi() */
  function kepala(judul, sub, kembali, o) {
    var k = { judul: judul, kecil: sub, kembali: 'data-k="' + kembali + '"' }; Object.keys(o || {}).forEach(function (x) { k[x] = o[x]; });
    return '<div class="ksnKp" style="display:none"><button type="button" class="kb" data-k="' + kembali + '" aria-label="Kembali"></button></div><div class="w3-gulir">' + W.kepala(k) + '<main class="w3-isi w3-naik' + (o && o.dua ? ' qsDua' : '') + '">';
  }
  /** kembali dari form ke daftar dengan gerak mundur (posisi gulir daftar dipulihkan) */
  function keDaftar() { if (lapisEl && lapisEl.getAttribute('data-nik')) W.ganti(lapisEl, gambarDaftar, { arah: 'mundur' }); else gambarDaftar(); }

  function mintaMasuk(lalu) {
    R.mintaPin({ judul: 'Masuk kuesioner', ket: 'Isi PIN Pusat WHL kamu sekali lagi.' }, function (pin) {
      return rpc('ksnLogin', [CTX.sesi.idKetik, pin]).then(function (h) {
        if (!h.ok) return h.pesan || 'Gagal masuk.';
        CTX.sesi.tokenKsn = h.token; CTX.simpanSesi(); return null;
      });
    }).then(function (jadi) { if (jadi) muat(CTX).then(lalu); });
  }

  /* ---------- KUESIONER: daftar rekan ---------- */
  function buka(ctx) {
    CTX = ctx; bukaNik = ''; cari = '';
    if (!ST) { if (!token()) { mintaMasuk(function (r) { if (r.ada) gambarDaftar(); else R.bunyi('gagal'), CTX.roti(r.galat || 'Kuesioner belum bisa dibuka.'); }); return; } lapis(kepala('Kuesioner', 'Rekan kerja', 'tutup', { gambar: 'kuesioner', ikon: 'kuesioner', label: 'Penilaian anonim', angkaHtml: '<b class="teks">Memuat…</b>' }) + W.memuat(3) + '</main></div>'); muat(ctx).then(function (r) { if (r.ada) gambarDaftar(); else if (r.perluPin) { tutup(); mintaMasuk(function (r2) { if (r2.ada) gambarDaftar(); }); } else { tutup(); R.bunyi('gagal'); CTX.roti(r.galat || 'Kuesioner belum bisa dibuka.'); } }); return; }
    gambarDaftar();
  }
  function gambarDaftar() {
    var L = rekan(), n = L.length, beres = n - sisa(), q = cari.toLowerCase(), y = lapisEl && !lapisEl.getAttribute('data-nik') && lapisEl.querySelector('.w3-gulir') ? lapisEl.querySelector('.w3-gulir').scrollTop : 0;
    var h = kepala('Kuesioner rekan kerja', 'Periode ' + (ST.periode || ''), 'tutup', ST.buka ? { gambar: 'kuesioner', ikon: 'kuesioner', label: 'Sudah kamu nilai', angkaHtml: '<b>' + beres + '<i>dari ' + n + '</i></b>', ketHtml: sisa() ? 'Sisa ' + sisa() + ' rekan. Boleh dicicil.' : 'Semua beres. Terima kasih.', isiHtml: maju(beres, n) }
      : { gambar: 'jadwal', ikon: 'jadwal', label: 'Kuesioner', angkaHtml: '<b class="teks">Belum dibuka</b>' });
    if (!ST.buka) h += W.kosong({ gambar: 'kuesioner', ikon: 'kuesioner', judul: ST.alasan || 'Kuesioner belum dibuka.', ket: 'Kalau sudah dibuka, kamu bisa mengisinya di sini. Boleh dicicil.' });
    else {
      h += bannerAntreKsn(); /* kuis-kirim-aman-30nov */
      h += '<input id="ksnCari" class="w3-isian qsCari" type="search" placeholder="Cari nama rekan" aria-label="Cari nama rekan" value="' + esc(cari) + '" autocomplete="off">';
      var T = L.filter(function (o) { return !q || (o.nama + ' ' + o.jabatan).toLowerCase().indexOf(q) >= 0; });
      h += T.length ? T.map(function (o) {
        var s = statusOrang(o.nik);
        return '<button type="button" class="qsOr ksnOrg" data-nik="' + esc(o.nik) + '">' + W.foto(o.nama) + '<span class="tx"><b>' + esc(o.nama) + '</b><small>' + esc(o.jabatan || '') + '</small></span>'
          + (s === 'ok' ? '<span class="qsIk" role="img" aria-label="Terkirim">' + W.ikon('cek') + '</span>' : s === 'antre' ? W.lencana('Antre kirim', '') /* kuis-kirim-aman-30nov */ : s === 'tt' ? W.lencana('Tidak tahu', 'abu') : s === 'kurang' ? W.lencana('Lengkapi', '') : s === 'draf' ? W.lencana('Draf', '') : '<span class="qsIsi">Isi</span>') + '</button>';
      }).join('') : W.kosong({ ikon: 'kuesioner', judul: 'Tidak ketemu', ket: 'Coba kata lain.' });
    }
    h += W.pesan('baik', 'Anonim', 'Nama kamu tidak disimpan bersama nilainya. Tidak ada yang bisa melihat siapa menilai siapa, termasuk atasan. Hasil tiap orang baru dipakai sesudah periode tutup dan penilainya minimal ' + esc(ST.minPenilai || 5) + ' orang.')
      + (ST.buka ? ket('Yang sudah diisi tersimpan di HP ini; jawaban bisa diubah dari HP yang sama selama periode masih buka.') : '');
    if (ST.catatan) h += ket(esc(ST.catatan));
    var fokus = document.activeElement && document.activeElement.id === 'ksnCari', pos = fokus && document.activeElement.selectionStart;
    lapis(h + '</main></div>').removeAttribute('data-nik');
    if (y) lapisEl.querySelector('.w3-gulir').scrollTop = y;
    if (fokus) { var c = document.getElementById('ksnCari'); c.focus({ preventScroll: true }); try { c.setSelectionRange(pos, pos); } catch (e) { /* */ } }
  }
  /* ---------- KUESIONER: form satu rekan ---------- */
  var LABEL = ['', 'Kurang sekali', 'Kurang', 'Cukup', 'Baik', 'Sangat baik'];
  function gambarForm() {
    var o = rekan().filter(function (x) { return x.nik === bukaNik; })[0]; if (!o) { gambarDaftar(); return; }
    var x = ISI[o.nik] || (ISI[o.nik] = { v: {}, alasan: '', tt: false, kirim: false }), B = ST.butir || [], wj = wajibAktif(), terisi = B.filter(function (b) { return Number(x.v[b.id]) >= 1; }).length;
    var h = kepala(o.nama, o.jabatan || 'Rekan kerja', 'daftar', { dua: true, isiHtml: '<div class="w3-siapa" style="margin-top:14px">' + W.foto(o.nama, { besar: true }) + '<b>' + terisi + ' dari ' + B.length + ' pertanyaan dinilai</b><small>1 kurang sekali, 5 sangat baik</small></div>' + maju(terisi, B.length) });
    if (statusOrang(o.nik) === 'kurang') h += W.pesan('awas', 'Penilaianmu untuk rekan ini belum lengkap', 'Lengkapi semua pertanyaan lalu Simpan.');
    h += ket(wj ? '<b>Semua pertanyaan wajib dinilai.</b>' : 'Ketuk wajah yang sama sekali lagi untuk mengosongkan pertanyaan yang kamu tidak tahu.');
    var aspekLalu = '';
    B.forEach(function (b) {
      if (b.aspek !== aspekLalu) { aspekLalu = b.aspek; h += '<h2>' + (b.aspek === 'sop' ? 'Kepatuhan SOP dan administrasi' : 'Sikap dan kerja sama') + '</h2>'; }
      var v = Number(x.v[b.id]) || 0;
      h += '<div class="w3-kotak qsBt' + (!v && wj ? ' kurang" data-kosong="1' : '') + '" data-w3u><h3>' + esc(b.nm) + (b.usulan ? ' ' + W.lencana('usulan', '') : '') + '</h3>' + (b.tanya ? '<span class="w3-ketB">' + esc(b.tanya) + '</span>' : '')
        + skala({ nm: b.nm, v: v, label: LABEL.slice(1), attr: function (n) { return 'data-butir="' + esc(b.id) + '" data-n="' + n + '"'; } }) + '<span class="qsLb' + (v ? '' : wj ? ' wjb' : ' blm') + '">' + (v ? LABEL[v] : wj ? 'Belum dinilai (wajib)' : 'Belum dinilai / tidak tahu') + '</span></div>';
    });
    var nilai = B.map(function (b) { return Number(x.v[b.id]) || 0; }).filter(function (n) { return n > 0; }), wajib = nilai.some(function (n) { return n <= 2 || n === 5; }), kosongB = wj ? B.filter(function (b) { return !(Number(x.v[b.id]) >= 1); }).map(function (b) { return b.nm; }) : []; /* kuesioner-semua-butir-25nov */
    h += '<h2>Alasan atau contoh kejadian</h2><div class="w3-kotak"><label class="w3-label" for="ksnAlasan" style="margin-top:0">' + (wajib ? 'Wajib, karena ada nilai 1, 2, atau 5' : 'Boleh kosong') + '</label><textarea id="ksnAlasan" class="w3-isian" rows="3" maxlength="300" placeholder="Tulis kejadiannya saja, singkat.">' + esc(x.alasan || '') + '</textarea></div>'
      + ket('Tulis kejadiannya saja. Gaya tulisan atau cerita yang terlalu khas bisa membuat orang menebak penulisnya.');
    if (kosongB.length) h += '<div id="ksnKosongInfo">' + W.pesan('awas', 'Belum dinilai (' + kosongB.length + ')', esc(kosongB.join(', '))) + '</div>';
    h += '</main></div>' + dasar('ksnPesan', (wj ? '' : '<button type="button" class="w3-kedua" data-k="tt">Tidak tahu</button>') + '<button type="button" class="w3-utama" data-k="kirim"' + (ST.buka && !kosongB.length && !KIRIM_KSN ? '' : ' disabled') + '>' + (x.kirim ? 'Simpan perubahan' : 'Simpan') + '</button>');
    var y = lapisEl ? lapisEl.querySelector('.w3-gulir') : null, gulung = y && lapisEl.getAttribute('data-nik') === o.nik ? y.scrollTop : 0;
    lapis(h).setAttribute('data-nik', o.nik);
    if (gulung) lapisEl.querySelector('.w3-gulir').scrollTop = gulung;
  }
  var KIRIM_KSN = false; /* kuis-kirim-aman-30nov (Bugi #8): selama menyimpan, tombol & butir dikunci; balasan mencari tombol/pesan yang SEDANG tampil */
  function kirim(o, x, nilai) {
    if (KIRIM_KSN) return; KIRIM_KSN = true;
    var tb = lapisEl.querySelector('[data-k="kirim"]'), ps = document.getElementById('ksnPesan');
    tb.disabled = true; tb.textContent = 'Menyimpan…';
    var dataK = { nik: o.nik, t: nilai.slice(0, 4), s: nilai.slice(4, 6), alasan: String(x.alasan || '').trim() }; /* kuis-kirim-aman-30nov */
    (window.WHL_KIRIM ? WHL_KIRIM.kirim('ksn', (ST.periode || '') + '|' + o.nik, dataK, { ms: 60000, cepat: [2000, 5000] }).then(function (r) { if (r.status === 'login') return { login: false }; if (r.status === 'antre') return { antre: true, pesan: r.alasan }; return r.h || {}; })
      : rahasia().then(function (rhs) { return rpc('ksnKirim', [token(), rhs, dataK]); })).then(function (h) {
      KIRIM_KSN = false; /* Bugi #8 */
      if (h.antre) { x.antre = true; simpanIsi(); if (bukaNik === o.nik) bukaNik = ''; R.bunyi('gagal'); if (lapisEl && !bukaNik) keDaftar(); CTX.roti('Belum terkirim (' + (h.pesan || 'sinyal') + '). Dikirim ulang otomatis — jawaban aman di HP ini.'); return; }
      if (h.ok && h.sudah) { h = { ok: true, terisi: h.terisi }; } /* kiriman ulang yang ternyata sudah masuk = berhasil */
      var diLayar = !!lapisEl && bukaNik === o.nik; /* kuis-kirim-aman-30nov #8 */
      if (diLayar) { tb = lapisEl.querySelector('[data-k="kirim"]') || tb; ps = document.getElementById('ksnPesan') || ps; }
      var gagalK = function (p) { if (diLayar) { tb.disabled = false; tb.textContent = 'Simpan'; ps.textContent = p; } else if (CTX && CTX.roti) CTX.roti(p); R.bunyi('gagal'); };
      if (h.login === false) { tutup(); CTX.sesi.tokenKsn = ''; ST = null; mintaMasuk(function () { buka(CTX); }); return; }
      if (!h.ok && h.sudah) { x.kirim = true; simpanIsi(); gagalK(h.pesan || 'Rekan ini sudah kamu nilai di periode ini.'); return; } /* v3.6 (T4): 1 penilai = 1 nilai per rekan */
      if (!h.ok) { gagalK(h.pesan || 'Gagal menyimpan.'); R.getar('gagal'); return; }
      x.kirim = true; x.tt = false; if (ST.kurang) ST.kurang = ST.kurang.filter(function (n) { return n !== o.nik; }); simpanIsi(); if (h.terisi != null) ST.terisi = h.terisi; /* kuesioner-semua-butir-25nov */
      R.getar('sukses');
      if (!diLayar) { if (lapisEl && !bukaNik) gambarDaftar(); CTX.roti('Tersimpan (anonim). Sisa ' + sisa() + ' rekan.'); return; } /* kuis-kirim-aman-30nov #8: lapis sudah ditutup / pindah orang -> jangan buka layar lagi */
      bukaNik = '';
      if (!sisa()) { keDaftar(); R.sukses({ judul: 'Kuesioner selesai', sub: 'Terima kasih. Semua rekan sudah kamu nilai atau tandai tidak tahu.', rinci: [['Periode', ST.periode], ['Jawaban', 'anonim, tersimpan'], ['Bisa diubah', 'dari HP ini, selama periode buka']] }); }
      else { R.bunyi('sukses'); keDaftar(); CTX.roti('Tersimpan (anonim). Sisa ' + sisa() + ' rekan.'); }
    }, function (e) { KIRIM_KSN = false; var p = 'Koneksi gagal: ' + e.message + '. Jawaban masih tersimpan sebagai draf di HP.'; /* kuis-kirim-aman-30nov #8 */
      if (lapisEl && bukaNik === o.nik) { tb = lapisEl.querySelector('[data-k="kirim"]') || tb; ps = document.getElementById('ksnPesan') || ps; tb.disabled = false; tb.textContent = 'Simpan'; ps.textContent = p; } else if (CTX && CTX.roti) CTX.roti(p); R.bunyi('gagal'); });
  }

  /* ---------- PINTU K3 (hanya akun dengan k3 = true) ---------- */
  function bukaK3(ctx) {
    CTX = ctx; k3Buka = '';
    lapis(kepala('Penilaian K3', 'HSE Officer', 'tutup', { gambar: 'p2h', ikon: 'insiden', label: 'Penilaian bulanan', angkaHtml: '<b class="teks">Memuat…</b>' }) + W.memuat(3) + '</main></div>');
    rpc('k3Daftar', [token()]).then(function (h) {
      if (!h.ok) { tutup(); R.bunyi('gagal'); CTX.roti(h.pesan || 'Form K3 belum bisa dibuka.'); return; }
      K3 = h; gambarK3();
    }, function (e) { tutup(); CTX.roti('Koneksi gagal: ' + e.message); });
  }
  function nilaiK3(k) { return Math.max(0, 100 - 25 * Number(k.insiden) - 10 * Number(k.pelanggaran) - 5 * Number(k.apd)); }
  function gambarK3() {
    var L = K3.staf || [], sudah = L.filter(function (o) { return o.k3; }).length, g0 = lapisEl && lapisEl.querySelector('.w3-gulir'), y = g0 ? g0.scrollTop : 0;
    var h = kepala('Penilaian K3', 'Bulan ' + (K3.bulan || ''), 'tutup', { gambar: 'p2h', ikon: 'insiden', label: 'Sudah diisi bulan ini', angkaHtml: '<b>' + sudah + '<i>dari ' + L.length + '</i></b>', ketHtml: 'Mulai dari nilai 100', isiHtml: maju(sudah, L.length) });
    h += ket('Nilai K3 = 100, dikurangi 25 per insiden, 10 per pelanggaran, 5 per temuan APD. Isi 0 kalau tidak ada. Mengisi ulang menggantikan isian sebelumnya (isian lama tetap tercatat).');
    h += L.map(function (o) {
      var k = o.k3, bk = k3Buka === o.nik, kol = function (t, m, id, v) { return '<label>' + t + '<small>−' + m + '</small><input id="' + id + '" class="w3-isian" type="number" inputmode="numeric" min="0" max="99" value="' + (k ? esc(v) : '') + '"></label>'; };
      return '<div class="w3-kotak" style="padding:14px 16px"' + (bk ? '' : ' data-w3u') + '><button type="button" class="k3Kp" aria-expanded="' + bk + '" data-k3="' + esc(o.nik) + '">' + W.foto(o.nama) + '<span class="tx"><b>' + esc(o.nama) + '</b><small>' + esc(o.jabatan || '') + '</small></span>' + (k ? '<span class="k3Nl">' + nilaiK3(k) + '<small>nilai K3</small></span>' : '<span class="qsIsi">Isi</span>') + '</button>'
        + (bk ? '<div class="k3T">' + kol('Insiden', 25, 'kI', k && k.insiden) + kol('Pelanggaran', 10, 'kP', k && k.pelanggaran) + kol('Temuan APD', 5, 'kA', k && k.apd) + '</div>'
          + '<label class="w3-label" for="kB">Bukti atau catatan kejadian (wajib kalau ada angka selain 0)</label><textarea id="kB" class="w3-isian" rows="2" maxlength="500"></textarea><p class="k3Ps" id="kPesan" role="alert"></p><button type="button" class="w3-utama k3Sim" data-k="k3simpan">Simpan</button>' : '') + '</div>';
    }).join('');
    lapis(h + '</main></div>'); if (y) lapisEl.querySelector('.w3-gulir').scrollTop = y;
  }
  function simpanK3() {
    var o = (K3.staf || []).filter(function (x) { return x.nik === k3Buka; })[0], g = function (i) { return document.getElementById(i).value.trim(); }, i = g('kI'), p = g('kP'), a = g('kA'), bukti = g('kB'), ps = document.getElementById('kPesan');
    if (i === '' || p === '' || a === '') { ps.textContent = 'Isi ketiga angka (0 kalau tidak ada).'; R.bunyi('gagal'); return; }
    if ([i, p, a].some(function (v) { return !/^\d{1,2}$/.test(v); })) { ps.textContent = 'Jumlah harus angka bulat 0–99.'; R.bunyi('gagal'); return; }
    if (Number(i) + Number(p) + Number(a) > 0 && bukti.length < 5) { ps.textContent = 'Tulis bukti / catatan kejadiannya dulu.'; R.bunyi('gagal'); return; }
    var tb = lapisEl.querySelector('[data-k="k3simpan"]'); tb.disabled = true; tb.textContent = 'Menyimpan…';
    rpc('k3Simpan', [token(), { nik: o.nik, nama: o.nama, k3Insiden: i, k3Pelanggaran: p, k3Apd: a, bukti: bukti }]).then(function (h) {
      if (!h.ok) { tb.disabled = false; tb.textContent = 'Simpan'; ps.textContent = h.pesan || 'Gagal menyimpan.'; R.bunyi('gagal'); R.getar('gagal'); return; }
      o.k3 = { insiden: Number(i), pelanggaran: Number(p), apd: Number(a) }; k3Buka = ''; gambarK3(); R.bunyi('sukses'); R.getar('sukses'); CTX.roti(h.pesan || 'Nilai K3 ' + o.nama + ' tersimpan.');
    }, function (e) { tb.disabled = false; tb.textContent = 'Simpan'; ps.textContent = 'Koneksi gagal: ' + e.message; });
  }

  /* ---------- pendengar ---------- */
  function klik(ev) {
    var t = ev.target, b;
    if (t.closest('button')) R.bunyi('ketuk');
    b = t.closest('[data-butir]');
    if (b) { if (KIRIM_KSN) return; /* kuis-kirim-aman-30nov #8 */ var x = ISI[bukaNik], id = b.getAttribute('data-butir'), n = Number(b.getAttribute('data-n')); if (Number(x.v[id]) === n) delete x.v[id]; else x.v[id] = n; x.tt = false; simpanIsi(); R.getar(); gambarForm(); return; }
    b = t.closest('[data-nik]'); if (b && b.classList.contains('ksnOrg')) { if (!ST.buka) return; bukaNik = b.getAttribute('data-nik'); W.ganti(lapisEl, gambarForm, { arah: 'maju', dari: b }); return; }
    b = t.closest('[data-k3]'); if (b) { var nk = b.getAttribute('data-k3'); k3Buka = k3Buka === nk ? '' : nk; gambarK3(); return; }
    b = t.closest('[data-k]'); if (!b) return;
    var a = b.getAttribute('data-k');
    if (a === 'tutup') tutup();
    else if (a === 'daftar') { bukaNik = ''; keDaftar(); }
    else if (a === 'k3simpan') simpanK3();
    else if (a === 'tt') { ISI[bukaNik] = { v: {}, alasan: '', tt: true, kirim: false }; simpanIsi(); ttServer(bukaNik); bukaNik = ''; /* kuesioner-wajib-25nov */ keDaftar(); CTX.roti('Ditandai tidak tahu (tidak dikirim, tidak dihitung).'); if (!sisa()) R.sukses({ judul: 'Kuesioner selesai', sub: 'Terima kasih. Semua rekan sudah kamu nilai atau tandai tidak tahu.', rinci: [['Periode', ST.periode]] }); }
    else if (a === 'kirimUlang') { b.disabled = true; b.textContent = 'Mengirim…'; if (window.WHL_KIRIM) WHL_KIRIM.dorong().then(function () { if (lapisEl && !bukaNik) gambarDaftar(); }); } /* kuis-kirim-aman-30nov */
    else if (a === 'kirim') {
      var o = rekan().filter(function (z) { return z.nik === bukaNik; })[0], y = ISI[bukaNik], ps = document.getElementById('ksnPesan');
      var nilai = (ST.butir || []).map(function (bt) { return y.v[bt.id] || ''; }), isi = nilai.filter(function (n2) { return n2 !== ''; });
      if (wajibAktif() && isi.length < (ST.butir || []).length) { ps.textContent = 'Semua pertanyaan wajib dinilai.'; R.bunyi('gagal'); R.getar('awas'); return; } /* kuesioner-semua-butir-25nov */
      if (!isi.length) { ps.textContent = 'Belum ada butir yang dinilai. Kalau tidak pernah kerja bareng, ketuk "Tidak tahu".'; R.bunyi('gagal'); R.getar('awas'); return; }
      if (isi.some(function (n2) { return n2 <= 2 || n2 === 5; }) && String(y.alasan || '').trim().length < 10) { ps.textContent = 'Nilai 1–2 atau 5 wajib diberi alasan singkat (minimal 10 huruf).'; R.bunyi('gagal'); R.getar('awas'); var al = document.getElementById('ksnAlasan'); if (al) al.focus(); return; }
      var sama = isi.length >= 4 && isi.every(function (n2) { return n2 === isi[0]; });
      if (sama) R.tanya({ judul: 'Semua butir nilainya ' + isi[0], ket: 'Sudah dipikir satu per satu untuk ' + o.nama + '?', ya: 'Ya, kirim', tidak: 'Periksa lagi' }).then(function (ya) { if (ya) kirim(o, y, nilai); });
      else kirim(o, y, nilai);
    }
  }
  function ketik(ev) {
    if (ev.target.id === 'ksnAlasan' && ISI[bukaNik]) { ISI[bukaNik].alasan = ev.target.value; clearTimeout(ketik.t); ketik.t = setTimeout(simpanIsi, 600); }
    if (ev.target.id === 'ksnCari') { cari = ev.target.value; gambarDaftar(); }
  }
  function lupa() { ST = null; ISI = {}; K3 = null; if (lapisEl) { lapisEl.remove(); lapisEl = null; } } // dipanggil saat keluar akun (rahasia perangkat TIDAK dihapus supaya jawaban lama tetap bisa diubah)
  window.WHL_KSN = { muat: muat, ringkas: ringkas, buka: buka, bukaK3: bukaK3, lupa: lupa, gaya: gaya, wajah: wajah, skala: skala, maju: maju, dasar: dasar, ctx: function () { return CTX; }, terbuka: function () { return !!lapisEl; }, /* kuesioner-wajib-25nov */ _form: function (nik) { bukaNik = nik || (rekan()[0] || {}).nik; if (!ISI[bukaNik]) ISI[bukaNik] = { v: {}, alasan: '', tt: false, kirim: false }; gambarForm(); } };
})();
