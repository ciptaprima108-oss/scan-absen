/* WHL App: COMMISSIONING & KIMPER VERSI APP (app-commissioning-12des, Hesti 12 Des 2026). Untuk ORANG DALAM yang melihat kartunya (pimpinan, penuh, admin HSE).
 * Isian, pemeriksaan, folder Drive, dan baris sheet SAMA dengan form web vendor. Form web vendor tetap hidup tanpa login, tidak berubah.
 * Server: DASHBOARD pusatTiketApp(sesi) -> tiket -> form Commissioning KomApp.gs (api "komapp"). Tanpa tiket sah server menolak.
 * Simpan: nomor kirim (idKirim) = sidik isian. Sinyal putus / ditekan dua kali = nomor sama = tidak tersimpan dua kali.
 * Draf (termasuk foto) di IndexedDB HP ini saja, per akun, dibuang sesudah 24 jam / tersimpan / keluar akun.
 * gaya-a-komkimper-15des (Gepi): susunan layar gaya A (WHL_3D): pilih vendor + jenis bergambar, form dua bagian (data, foto), layar sukses. Panggilan server dan isi yang dikirim tidak berubah.
 */
(function () {
  'use strict';
  var W = window.WHL_3D, BAG = 0, API = window.WHL_API, APP = 'COMMISSIONING', PINTU = 'komapp', el = null, CTX = null;
  var AW = null, galat = null, seri = 0, D = null, DRAF = null, jalan = false, beres = null, salah = {}, pesan = '', tm = 0, thTm = 0, NOMOR = {};
  var FOTO = {
    comm: [['stnk', 'Foto STNK'], ['depan', 'Tampak depan'], ['belakang', 'Tampak belakang'], ['kiri', 'Tampak kiri'], ['kanan', 'Tampak kanan']],
    kimper: [['sim', 'Foto SIM'], ['ktp', 'Foto KTP'], ['bnn', 'Hasil tes BNN'], ['sehat', 'MCU (file PDF)', 1], ['induksiInternal', 'Induksi internal'], ['induksiPraktek', 'Induksi praktek'], ['pas', 'Pas foto latar merah'], ['pakta', 'Pakta Integritas (sudah TTD)'], ['paklaring', 'Paklaring']]
  };
  var ISI = {
    comm: [['lambung', 'Nomor lambung', 'mis. DT-01'], ['rangka', 'Nomor rangka', ''], ['mesin', 'Nomor mesin', ''], ['tahun', 'Tahun unit (tahun pembuatan)', 'mis. 2021']],
    kimper: [['driver', 'Nama driver', 'Nama lengkap sesuai KTP'], ['nik', 'NIK sesuai KTP', '16 digit angka'], ['sim', 'Nomor SIM', ''], ['simBerlaku', 'SIM berlaku sampai', '']]
  };
  var JUDUL = { comm: 'Commissioning unit', kimper: 'Kimper driver' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function alamat() { var s = window.WHL_SITE; return (s && s.app && s.app('COMMISSIONING')) || ''; }
  function boleh(S) { var u = S && S.user; return !!(u && S.tokenPusat && ['driver', 'hrd', 'pantau'].indexOf(u.peran) < 0 && /^https?:/.test(alamat())); }
  function punyaUrl(url, S) { return !!url && url === alamat() && boleh(S); }
  function kosong(v) { return { jenis: '', vendor: v || '', isi: {}, foto: {}, t: 0 }; }
  /* ---------- jaringan: tiket dari DASHBOARD, lalu server tujuan ---------- */
  var TIKET = null;
  /* dibuka dari lembar "Input cepat": lembarnya ditutup dulu, karena posisinya di atas layar ini */
  function tutupLembar() { var b = document.querySelector('#tirai.buka [data-aksi="tutup"]'); if (b) b.click(); }
  function acakHex(n) { var a = new Uint8Array(n); window.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function tiket(baru) {
    var S = sesi(); if (!S || !S.tokenPusat) return Promise.reject({ login: true });
    if (!baru && TIKET && TIKET.sesi === S.tokenPusat && TIKET.sampai - Date.now() > 300000) return Promise.resolve(TIKET.t);
    if (API.Pusat.punya && !API.Pusat.punya('pusatTiketApp')) return Promise.reject({ belum: true });
    return API.Pusat.panggil('pusatTiketApp', [S.tokenPusat, APP, baru ? 'baru' : ''], 30000).then(function (h) {
      if (h && h.login === false) throw { login: true };
      if (!h || !h.ok) throw { message: (h && h.pesan) || 'Server menolak.', jaringan: !!(h && h.sibuk) };
      TIKET = { t: h.tiket, sampai: h.sampai, sesi: S.tokenPusat }; return h.tiket;
    }, function (e) { throw { jaringan: true, message: navigator.onLine && !/failed to fetch|load failed|networkerror/i.test((e && e.message) || '') ? ((e && e.message) || 'Server lama menjawab.') : 'Tidak ada sinyal. Cek internet, coba lagi.' }; });
  }
  function kirimSekali(fn, args, t, ms, cid) {
    return new Promise(function (ok, no) {
      var tm = setTimeout(function () { no({ jaringan: true, message: 'Server lama menjawab. Cek sinyal, coba lagi.' }); }, ms), isi = { api: PINTU, fn: fn, tiket: t, args: args }; if (cid) isi.cid = cid;
      fetch(alamat(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(isi), redirect: 'follow', cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw { jaringan: true, message: 'Server sedang sibuk (HTTP ' + r.status + ').' }; return r.text(); })
        .then(function (x) {
          var b; try { b = JSON.parse(x); } catch (e) { throw { belum: true }; } clearTimeout(tm);
          if (b && b.ok && b.hasil) ok(b.hasil); else if (b && b.sibuk) no({ jaringan: true, message: 'Server sedang sibuk, coba lagi sebentar.' }); else if (b && b.pesan) no({ message: b.pesan }); else no({ belum: true });
        }).catch(function (e) { clearTimeout(tm); no(e && (e.jaringan || e.belum) ? e : { jaringan: true, message: 'Tidak ada sinyal. Cek internet, coba lagi.' }); });
    });
  }
  /* maks = berapa kali dicoba kalau jaringan putus. Untuk simpan, nomor kirimnya tetap sama di tiap percobaan. */
  function rpc(fn, args, o) {
    o = o || {}; var maks = o.maks || 2, ms = o.ms || 45000, ganti = 0;
    function coba(ke, baru) {
      return tiket(baru).then(function (t) { return kirimSekali(fn, args || [], t, ms, o.cid); }).then(function (h) {
        if (h && h.tiket === false) { if (ganti++) throw { message: 'Sesi menu ini tidak diterima server. Tutup lalu buka lagi.' }; return coba(ke, true); }
        return h;
      }, function (e) { if (e && e.jaringan && ke < maks && (!o.hidup || o.hidup())) return new Promise(function (r) { setTimeout(r, ke * 2000); }).then(function () { return coba(ke + 1); }); throw e; });
    }
    return coba(1, false);
  }
  function sesiGugur() { tutup(true); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); }
  /* ---------- draf di HP ---------- */
  function akun() { var S = sesi(); return 'u_' + String((S && S.user && (S.user.id || S.user.nrp)) || ''); }
  function db(kerja) {
    return new Promise(function (ok, no) {
      if (!window.indexedDB) { no(); return; }
      var r = indexedDB.open('whlKom', 1); r.onupgradeneeded = function () { r.result.createObjectStore('draf'); }; r.onerror = no;
      r.onsuccess = function () { var d = r.result, t = d.transaction('draf', 'readwrite'), q = kerja(t.objectStore('draf')); t.oncomplete = function () { d.close(); ok(q && q.result); }; t.onerror = t.onabort = function () { d.close(); no(); }; };
    });
  }
  function diam() { /* draf gagal ditulis: isian di layar tetap ada */ }
  function terisi(d) { return !!d && !!d.jenis && (Object.keys(d.isi).some(function (k) { return String(d.isi[k] || '').trim(); }) || Object.keys(d.foto).length > 0); }
  function tulisDraf(d) { d.t = Date.now(); var k = akun(), v = JSON.parse(JSON.stringify(d)); db(function (s) { return s.put(v, k); }).then(diam, diam); }
  function simpanDraf() { clearTimeout(tm); if (DRAF) return; var d = D; tm = setTimeout(function () { if (D === d && !beres && terisi(d)) tulisDraf(d); }, 500); }
  function buangDraf() { clearTimeout(tm); var k = akun(); db(function (s) { return s.delete(k); }).then(diam, diam); }
  function lupakan() { clearTimeout(tm); if (el) tutup(true); TIKET = null; AW = null; D = null; DRAF = null; beres = null; NOMOR = {}; db(function (s) { return s.clear(); }).then(diam, diam); }

  /* ---------- buka / tutup ---------- */
  function buka(ctx) {
    if (el) return; CTX = ctx; tutupLembar(); gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis komLapis w3-layar'; document.body.appendChild(el);
    el.innerHTML = '<div class="w3-gulir"></div><div class="komBar"></div>';
    requestAnimationFrame(function () { if (el) el.classList.add('tampil'); });
    el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ubah); el.addEventListener('focusout', keluar);
    D = kosong(); DRAF = null; beres = null; salah = {}; pesan = ''; muat();
    db(function (s) { return s.get(akun()); }).then(function (d) { if (!el || !d) return; if (!terisi(d) || Date.now() - d.t > 864e5) { buangDraf(); return; } if (!terisi(D)) { DRAF = d; gambar(); } }, diam);
  }
  function tutup(paksa) { if (!el) return; var x = el; el = null; seri++; clearTimeout(thTm); x.classList.remove('tampil'); setTimeout(function () { x.remove(); }, paksa === true ? 0 : 220); }
  function kembali() {
    if (!el) return false; if (jalan) { roti('Sedang mengirim. Tunggu sebentar.'); return true; }
    if (D && D.jenis && !beres) { if (terisi(D)) { DRAF = D; tulisDraf(D); } var v0 = D.vendor; W.ganti(el, function () { D = kosong(v0); salah = {}; pesan = ''; gambar(); atas(); }, { arah: 'mundur' }); return true; }
    tutup(); return true;
  }
  function atas() { var i = el && el.querySelector('.w3-gulir'); if (i) i.scrollTop = 0; }
  /* pindah bagian form (0 = data, 1 = foto), berputar seperti sisi kubus */
  function bagian(n) { if (n === BAG) return; W.pindahTab(el, function () { var n0 = BAG; BAG = n; gambar(); atas(); void n0; }, n > BAG ? 1 : -1); }
  function bunyi(n) { var R = window.WHL_RASA; if (R && R.bunyi) R.bunyi(n); }
  function muat() {
    var n = ++seri; galat = null; gambar();
    rpc('buka', [], { hidup: function () { return el && n === seri; } }).then(function (h) { if (!el || n !== seri) return; if (!h.ok) galat = h; else AW = h; gambar(); },
      function (e) { if (!el || n !== seri) return; if (e && e.login) { sesiGugur(); return; } galat = e || {}; gambar(); });
  }

  /* ---------- gambar ---------- */
  function hitungB() { var d = D; return [[ISI[d.jenis].filter(function (f) { return String(d.isi[f[0]] || '').trim(); }).length, ISI[d.jenis].length], [FOTO[d.jenis].filter(function (f) { return d.foto[f[0]]; }).length, FOTO[d.jenis].length]]; }
  function hitung() { var b = hitungB(); return [b[0][0] + b[1][0], b[0][1] + b[1][1]]; }
  function kp(o) { var b = { judul: 'Commissioning & Kimper', kecil: 'HSE', kembali: 'data-a="kembali"' }; Object.keys(o).forEach(function (k) { b[k] = o[k]; }); return W.kepala(b); }
  function gambar() {
    if (!el) return; var I = el.querySelector('.w3-gulir'), B = el.querySelector('.komBar'), y = I.scrollTop, h = ''; B.innerHTML = '';
    if (beres) h = W.sukses({ judul: beres.sudah ? 'Sudah tersimpan' : 'Tersimpan', nama: beres.nama, ket: beres.teks, rinci: [['Vendor', esc(D.vendor)], ['Isian', esc(JUDUL[D.jenis])]], bawah: [{ t: 'Selesai', jenis: 'kedua', attr: 'data-a="selesai"' }, { t: 'Input lagi', attr: 'data-a="lagi"' }] }) + '<div class="w3-atas" hidden><button type="button" class="kb" data-a="kembali"></button></div>'; /* tombol Back HP */
    else if (galat && galat.belum) h = kp({ pendek: 1 }) + '<main class="w3-isi">' + W.gagal({ judul: 'Versi App belum tersedia', ket: 'Server belum diperbarui untuk layar ini. Sementara pakai halaman web.', tombol: { t: 'Buka versi web', attr: 'data-a="web"' } }) + '</main>';
    else if (galat && !AW) h = kp({ pendek: 1 }) + '<main class="w3-isi">' + W.gagal({ ket: galat.message || galat.pesan || 'Server menolak.', tombol: { t: 'Coba lagi', attr: 'data-a="ulang"' } }) + '<div class="komKaki"><button type="button" class="komTaut" data-a="web">Versi web</button></div></main>';
    else if (!AW) h = kp({ label: 'Vendor aktif', angkaHtml: '<b>...</b>', gambar: 'trukWhl' }) + '<main class="w3-isi w3-naik komRangka" aria-label="Memuat">' + W.memuat(3) + '</main>';
    else if (!D.jenis) h = hAwal();
    else {
      h = hForm();
      B.innerHTML = W.bawah(jalan ? [{ html: 'Mengirim...', mati: 1, attr: 'data-a="simpan"' }] : BAG ? [{ t: 'Simpan', attr: 'data-a="simpan"' }] : [{ t: 'Simpan', jenis: 'kedua', attr: 'data-a="simpan"' }, { html: (D.jenis === 'comm' ? 'Lanjut foto' : 'Lanjut dokumen') + W.ikon('kanan'), attr: 'data-a="lanjut"' }]);
    }
    I.innerHTML = h; I.scrollTop = y; W.paralaks(el);
  }
  function hAwal() {
    var v = AW.vendor || [], h = kp({ label: 'Vendor aktif', angkaHtml: '<b>' + v.length + '</b>', ketHtml: 'pilih vendor, lalu jenis isian', gambar: 'trukWhl', ikon: 'truk' }) + '<main class="w3-isi w3-naik">';
    if (DRAF) h += W.pesan('awas', 'Ada isian yang belum dikirim', esc(JUDUL[DRAF.jenis]) + ' <b>' + esc(String(DRAF.isi.lambung || DRAF.isi.driver || '').toUpperCase()) + '</b>' + (DRAF.vendor ? ', vendor ' + esc(DRAF.vendor) : '') + ', ' + Object.keys(DRAF.foto).length + ' foto.', '<div class="w3-duaT"><button type="button" class="w3-kecilT" data-a="drafBuang">Buang</button><button type="button" class="w3-kecilT" data-a="drafLanjut">Lanjutkan</button></div>');
    h += '<section class="w3-kotak" data-w3u><h2><i>1</i>Vendor</h2>' + (v.length ? '<div class="komV" role="radiogroup" aria-label="Vendor">' + v.map(function (x) { var on = D.vendor === x; return '<button type="button" role="radio" aria-checked="' + on + '" class="' + (on ? 'on' : '') + '" data-v="' + esc(x) + '"><i>' + (on ? W.ikon('cek') : esc(x.replace(/^(PT|CV)\.?\s+/i, '').charAt(0))) + '</i><span>' + esc(x) + '</span></button>'; }).join('') + '</div>' : '<p class="komKet">Belum ada vendor aktif di daftar.</p>') + (kelola() ? '<button type="button" class="komTaut" data-a="vendor">Kelola daftar vendor</button>' : '') + '</section>';
    h += '<section class="w3-kotak" data-w3u><h2><i>2</i>Jenis isian</h2><div class="komJ' + (D.vendor ? '' : ' komTunggu') + '">' + [['comm', '4 isian, 5 foto unit', 'trukWhl'], ['kimper', '4 isian, 9 dokumen driver', 'idcard']].map(function (j) { return '<button type="button" data-j="' + j[0] + '">' + W.gambar(j[2], '') + '<span><b>' + JUDUL[j[0]] + '</b><small>' + j[1] + '</small></span>' + W.ikon('kanan') + '</button>'; }).join('') + '</div></section>';
    return h + '<div class="komKaki"><button type="button" class="komTaut" data-a="web">Versi web (form untuk vendor)</button></div></main>';
  }
  function kelola() { try { return !!(window.WHL_REKDRV && window.WHL_REKDRV.bukaVendor && /rekVendor/.test(window.WHL_REKDRV.tombol(CTX))); } catch (e) { return false; } }
  function hForm() {
    var d = D, n = hitung(), b = hitungB(), mati = jalan ? ' disabled' : '', h = kp({ judul: JUDUL[d.jenis], kecil: 'Vendor ' + d.vendor, pendek: 1, isiHtml: '<div class="komMaju"><span>' + (jalan ? 'Mengirim, jangan ditutup' : n[0] + ' dari ' + n[1] + ' terisi') + '</span><i><u style="width:' + Math.round(n[0] / n[1] * 100) + '%"></u></i></div>' })
      + '<main class="w3-isi">' + W.tab([{ t: d.jenis === 'comm' ? 'Data unit' : 'Data driver', n: b[0].join('/'), attr: 'data-b="0"' }, { t: d.jenis === 'comm' ? 'Foto unit' : 'Dokumen', n: b[1].join('/'), attr: 'data-b="1"' }], BAG) + '<div class="w3-kubus"><div>';
    if (pesan) h += '<div class="komSalah" role="alert">' + W.pesan('salah', 'Belum tersimpan', esc(pesan)) + '</div>';
    h += '<section class="w3-kotak komF"' + (BAG ? ' hidden' : '') + '><div class="komG">' + ISI[d.jenis].map(function (f) {
      var k = f[0], atr = k === 'simBerlaku' ? 'type="date"' : 'type="text" autocomplete="off" placeholder="' + esc(f[2]) + '" ' + (k === 'nik' ? 'inputmode="numeric" maxlength="16"' : k === 'tahun' ? 'inputmode="numeric" maxlength="4"' : k === 'sim' ? 'inputmode="numeric" maxlength="40"' : 'autocapitalize="characters" maxlength="80"');
      return '<label' + (salah[k] ? ' class="er"' : '') + '><span>' + f[1] + '</span><input data-i="' + k + '" ' + atr + ' value="' + esc(d.isi[k] || '') + '"' + mati + '><small data-k="' + k + '">' + esc(ket(k)) + '</small></label>';
    }).join('') + '</div></section>';
    return h + '<section' + (BAG ? '' : ' hidden') + '>' + (d.jenis === 'kimper' ? '<p class="komKet">Belum punya Pakta Integritas? Unduh drafnya, tanda tangani, lalu foto.</p><button type="button" class="w3-kecilT komLebar" data-a="pakta">' + W.ikon('unduh') + 'Unduh draf Pakta Integritas</button>' : '') + '<div class="komP">' + FOTO[d.jenis].map(hFoto).join('') + '</div></section></div></div></main>';
  }
  function hFoto(f) {
    var k = f[0], v = D.foto[k], pdf = f[2], mati = jalan ? ' disabled' : '';
    return '<div class="komT' + (v ? ' ada' : '') + (salah['f_' + k] ? ' er' : '') + '" data-tp="' + k + '" data-w3u><div class="g">' + (v ? '<em>' + W.ikon('cek') + '</em>' : '') + (v ? (pdf ? '<b>PDF</b><small>' + Math.max(1, Math.round(v.length * 0.75 / 1024)) + ' KB</small>' : '<img alt="' + esc(f[1]) + '" src="data:image/jpeg;base64,' + v + '">') : W.ikon(pdf ? 'kertas' : 'foto') + '<small>Belum ada</small>') + '</div><div class="n">' + esc(f[1]) + '</div><div class="t">'
      + (pdf ? '<label>' + (v ? 'Ganti PDF' : 'Pilih PDF') + '<input type="file" accept="application/pdf,.pdf" data-f="' + k + '" data-pdf="1"' + mati + '></label>' : '<label>Kamera<input type="file" accept="image/*" capture="environment" data-f="' + k + '"' + mati + '></label><label>Galeri<input type="file" accept="image/*" data-f="' + k + '"' + mati + '></label>') + (v ? '<button type="button" data-hf="' + k + '"' + mati + '>Hapus</button>' : '') + '</div></div>';
  }
  function ket(k) {
    if (salah[k]) return salah[k]; var v = String(D.isi[k] || '');
    if (k === 'nik') return v.replace(/\D/g, '').length + ' dari 16 angka';
    if (k === 'tahun') return D.thAuto ? 'Diisi dari data lama unit ini, boleh diganti.' : '4 angka, ' + AW.tahunMin + ' sampai ' + AW.tahun;
    if (k === 'simBerlaku' && v && v < new Date(Date.now() + 252e5).toISOString().slice(0, 10)) return 'Tanggal ini sudah lewat. Cek lagi SIM-nya.';
    return '';
  }
  function segarKet(k) { var s = el.querySelector('small[data-k="' + k + '"]'); if (s) { s.textContent = ket(k); s.closest('label').classList.toggle('er', !!salah[k]); } }
  function segarBar() { var n = hitung(), b = hitungB(), m = el.querySelector('.komMaju span'), u = el.querySelector('.komMaju u'); if (m) m.textContent = n[0] + ' dari ' + n[1] + ' terisi'; if (u) u.style.width = Math.round(n[0] / n[1] * 100) + '%'; Array.prototype.forEach.call(el.querySelectorAll('[data-b] em'), function (x, i) { x.textContent = b[i].join('/'); }); }

  /* ---------- aksi ---------- */
  function dua(b, teks, aksi) { if (b.dataset.yk) { aksi(); return; } b.dataset.yk = '1'; var a = b.textContent; b.textContent = teks; setTimeout(function () { if (b.isConnected) { b.dataset.yk = ''; b.textContent = a; } }, 3500); }
  function klik(e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return; var a = b.dataset.a;
    if (b.dataset.v) { D.vendor = b.dataset.v; bunyi('ketuk'); gambar(); return; }
    if (b.dataset.b) { bagian(+b.dataset.b); return; } if (a === 'lanjut') { bagian(1); return; }
    if (b.dataset.j) { if (!D.vendor) { roti('Pilih vendor dulu.'); return; } if (DRAF) { roti('Lanjutkan atau buang dulu isian yang belum dikirim.'); atas(); return; } var vb = D.vendor; W.ganti(el, function () { D = kosong(vb); D.jenis = b.dataset.j; BAG = 0; salah = {}; pesan = ''; gambar(); atas(); }, { arah: 'maju', dari: b }); return; }
    if (b.dataset.hf) { var k = b.dataset.hf; dua(b, 'Yakin?', function () { delete D.foto[k]; simpanDraf(); gambar(); }); return; }
    if (a === 'kembali') kembali(); else if (a === 'ulang') muat(); else if (a === 'web') CTX.lengkap(alamat()); else if (a === 'selesai') tutup();
    else if (a === 'lagi') { var v = D.vendor, j = D.jenis; D = kosong(v); D.jenis = j; BAG = 0; beres = null; gambar(); atas(); }
    else if (a === 'drafBuang') dua(b, 'Yakin buang?', function () { DRAF = null; buangDraf(); gambar(); });
    else if (a === 'drafLanjut') W.ganti(el, function () { D = DRAF; DRAF = null; BAG = 0; salah = {}; pesan = ''; gambar(); atas(); }, { arah: 'maju' });
    else if (a === 'vendor') window.WHL_REKDRV.bukaVendor(CTX, function () { if (el) muat(); });
    else if (a === 'pakta') { if (!AW.draft) roti('Draf Pakta Integritas belum tersedia.'); else CTX.lengkap(AW.draft); }
    else if (a === 'simpan') simpan();
  }
  function ketik(e) {
    var k = e.target.dataset && e.target.dataset.i; if (!k) return; var v = e.target.value;
    if (k === 'nik' || k === 'tahun') { var r = v.replace(/\D/g, ''); if (r !== v) e.target.value = v = r; }
    D.isi[k] = v; if (k === 'tahun') D.thAuto = false; delete salah[k]; segarKet(k); segarBar(); simpanDraf();
    if (k === 'lambung') { clearTimeout(thTm); thTm = setTimeout(cariTahun, 900); }
  }
  function keluar(e) { var k = e.target.dataset && e.target.dataset.i; if (!k || !D || k === 'simBerlaku') return; var v = e.target.value.trim().toUpperCase(); if (v !== e.target.value) e.target.value = v; D.isi[k] = v; }
  function cariTahun() { /* tahun dari commissioning lama unit yang sama (aturan form web) */
    var L = function () { return String(D.isi.lambung || '').trim().toUpperCase(); }, lb = el ? L() : '', d = D; if (!el || D.jenis !== 'comm' || lb.length < 2 || (D.isi.tahun && !D.thAuto)) return;
    rpc('tahun', [D.vendor, lb], { maks: 1, ms: 20000 }).then(function (h) {
      if (!el || D !== d || L() !== lb || (D.isi.tahun && !D.thAuto)) return; var t = h && h.ok && h.tahun ? String(h.tahun) : ''; if (!t && !D.thAuto) return;
      D.isi.tahun = t; D.thAuto = !!t; delete salah.tahun; var i = el.querySelector('[data-i="tahun"]'); if (i) i.value = t; segarKet('tahun'); segarBar();
    }, diam);
  }
  function ubah(e) {
    var i = e.target, k = i.dataset && i.dataset.f; if (!k) { if (i.dataset && i.dataset.i) ketik(e); return; }
    var f = i.files && i.files[0], d = D, pdf = i.dataset.pdf; if (!f) return;
    (pdf ? bacaPdf(f) : kecilkan(f)).then(function (b) { if (!el || D !== d) return; D.foto[k] = b; delete salah['f_' + k]; simpanDraf(); gambar(); }, function (x) { i.value = ''; roti((x && x.message) || 'Berkas tidak bisa dibaca.'); });
  }
  function bacaPdf(f) {
    return new Promise(function (ok, no) {
      if (f.size > 10485760) { no(new Error('PDF maksimal 10 MB.')); return; } var r = new FileReader(); r.onerror = function () { no(new Error('PDF tidak bisa dibaca.')); };
      r.onload = function () { var b = String(r.result).split(',')[1] || ''; if (b.indexOf('JVBER') !== 0) no(new Error('Berkas MCU harus PDF.')); else ok(b); }; r.readAsDataURL(f);
    });
  }
  function kecilkan(f) { /* sama dengan form web: sisi terpanjang 1080 px, JPG 0.7 */
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(f), g = new Image(); g.onerror = function () { URL.revokeObjectURL(u); no(new Error('Foto tidak bisa dibaca. Coba ambil ulang.')); };
      g.onload = function () {
        var s = Math.min(1, 1080 / Math.max(g.naturalWidth, g.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(g.naturalWidth * s)); c.height = Math.max(1, Math.round(g.naturalHeight * s));
        var x = c.getContext('2d'); x.fillStyle = 'white'; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.7).split(',')[1]);
      }; g.src = u;
    });
  }
  function periksa() {
    salah = {}; var i = D.isi; ISI[D.jenis].forEach(function (f) { var k = f[0]; i[k] = k === 'simBerlaku' ? i[k] || '' : String(i[k] || '').trim().toUpperCase(); if (!i[k]) salah[k] = 'Wajib diisi.'; });
    if (D.jenis === 'comm' && !salah.tahun) { var t = +i.tahun; if (!/^\d{4}$/.test(i.tahun) || t < AW.tahunMin || t > AW.tahun) salah.tahun = 'Harus 4 angka, ' + AW.tahunMin + ' sampai ' + AW.tahun + '.'; }
    if (D.jenis === 'kimper' && !salah.nik && !/^\d{16}$/.test(i.nik)) salah.nik = 'NIK harus 16 angka, sekarang ' + i.nik.length + '.';
    FOTO[D.jenis].forEach(function (f) { if (!D.foto[f[0]]) salah['f_' + f[0]] = f[1]; }); return Object.keys(salah);
  }
  function sidik(t) { var h = 5381, g = 52711; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); h = ((h << 5) + h + c) | 0; g = ((g << 5) + g) ^ c; } return t.length + '_' + (h >>> 0) + '_' + (g >>> 0); }
  function simpan() {
    if (jalan) return; pesan = ''; var s = periksa();
    if (AW.vendor.indexOf(D.vendor) < 0) { pesan = 'Vendor ' + D.vendor + ' sudah tidak ada di daftar. Hubungi Reza, Pak Fanza, atau Rike untuk menampilkannya lagi.'; gambar(); atas(); return; }
    if (s.length) {
      var N = {}; ISI[D.jenis].forEach(function (f) { N[f[0]] = f[1]; }); FOTO[D.jenis].forEach(function (f) { N['f_' + f[0]] = f[1]; }); pesan = 'Masih ada ' + s.length + ' yang belum lengkap: ' + s.map(function (k) { return N[k]; }).join(', ') + '.'; BAG = ISI[D.jenis].some(function (f) { return salah[f[0]]; }) ? 0 : 1; gambar();
      var t = el.querySelector('.er'); if (t) t.scrollIntoView({ block: 'center' }); return;
    }
    var d = D, kirim = { vendor: d.vendor }; ISI[d.jenis].forEach(function (f) { kirim[f[0]] = d.isi[f[0]]; }); kirim.fotos = {}; FOTO[d.jenis].forEach(function (f) { kirim.fotos[f[0]] = d.foto[f[0]]; });
    var sd = sidik(d.jenis + JSON.stringify(kirim)); kirim.idKirim = NOMOR[sd] = NOMOR[sd] || (d.noSd === sd && d.no) || 'app-' + acakHex(12);
    d.no = kirim.idKirim; d.noSd = sd; tulisDraf(d); /* nomor ikut draf: App mati di tengah kirim pun tidak dobel */
    jalan = true; gambar();
    rpc('kirim', [d.jenis, kirim], { maks: 4, ms: 150000, hidup: function () { return !!el; } }).then(function (h) {
      jalan = false; if (!h.ok) { pesan = h.pesan || 'Gagal menyimpan.'; gambar(); atas(); return; }
      beres = { sudah: h.sudah, nama: d.isi.lambung || d.isi.driver, teks: JUDUL[d.jenis] + ', vendor ' + d.vendor }; d.foto = {}; buangDraf(); gambar(); atas(); if (el) W.rayakan(el);
    }, function (e) { jalan = false; if (!el) return; if (e && e.login) { sesiGugur(); return; } pesan = e && e.belum ? 'Server belum siap. Isian masih tersimpan di HP ini.' : ((e && e.message) || 'Gagal mengirim.') + ' Isian masih ada, tekan Simpan lagi.'; gambar(); atas(); });
  }
  function gaya() { if (document.getElementById('komGaya')) return; var s = document.createElement('style'); s.id = 'komGaya'; s.textContent = '.komLapis{font-size:15px;line-height:1.45}'
    + '.komLapis h2{font-size:17px;font-weight:800;margin:0 0 12px;line-height:1.3}'
    + '.komLapis h2 i{display:inline-grid;place-items:center;width:28px;height:28px;margin-right:10px;border-radius:50%;font-style:normal;font-size:14px;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 3px 4px -1px rgba(10,30,70,.5)}'
    + '.komLapis .komKet{margin:0 0 12px;color:var(--w3-rd);font-size:13.5px}'
    + '.komLapis .w3-isi{padding-bottom:calc(128px + env(safe-area-inset-bottom))}'
    + '@media (min-width:700px){.komLapis .w3-isi{max-width:860px}}'
    + '.komLapis .komV{display:grid;grid-template-columns:repeat(auto-fill,minmax(134px,1fr));gap:10px}'
    + '.komLapis .komV button{display:flex;align-items:center;gap:9px;min-width:0;min-height:56px;padding:8px 11px;border-radius:18px;text-align:left;font-weight:700;font-size:13.5px;line-height:1.25;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:0 0 0 1px var(--w3-gr),var(--w3-timbul);transition:transform .08s}'
    + '.komLapis .komV button:active,.komLapis .komJ button:active{transform:translateY(2px)}'
    + '.komLapis .komV i{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:11px;font-style:normal;font-weight:800;font-size:14px;background:var(--w3-gr)}'
    + '.komLapis .komV span{min-width:0;overflow-wrap:anywhere}'
    + '.komLapis .komV .on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))}'
    + '.komLapis .komV .on i{background:#ffd35c;color:#3d2400}'
    + '.komLapis .komV .on .w3-ik{width:20px;height:20px;stroke-width:3.2}'
    + '.komLapis .komJ{display:grid;gap:12px}'
    + '.komLapis .komJ button{position:relative;display:flex;align-items:center;gap:14px;min-height:108px;padding:12px 44px 12px 14px;border-radius:24px;text-align:left;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:0 0 0 1px var(--w3-gr),var(--w3-timbul);transition:transform .08s}'
    + '.komLapis .komJ .w3-gb{width:84px;height:84px;object-fit:contain;flex:none}'
    + '.komLapis .komJ b{display:block;font-size:17px;font-weight:800;line-height:1.25}'
    + '.komLapis .komJ small{display:block;color:var(--w3-rd);font-size:13.5px;line-height:1.4;margin-top:3px}'
    + '.komLapis .komJ>button>.w3-ik{position:absolute;right:16px;top:50%;width:22px;height:22px;margin-top:-11px;color:var(--w3-rd)}'
    + '.komLapis .komTunggu{opacity:.62}'
    + '.komLapis .komKaki{text-align:center}'
    + '.komLapis .komTaut{display:inline-block;min-height:46px;padding:0 10px;font-weight:700;font-size:14px;color:var(--w3-tt)}'
    + '.komLapis .komMaju{position:relative;max-width:640px;margin:4px auto 0;font-weight:700;font-size:14.5px}'
    + '.komLapis .komMaju>span{display:block}'
    + '.komLapis .komMaju>i{display:block;height:9px;border-radius:9px;margin-top:7px;background:rgba(255,255,255,.25);overflow:hidden}'
    + '.komLapis .komMaju u{display:block;height:100%;border-radius:9px;background:linear-gradient(180deg,#8df0b8,#34c279);box-shadow:0 1px 0 rgba(255,255,255,.5) inset}'
    + '.komLapis .w3-tab{margin-bottom:14px}'
    + '.komLapis .komSalah{margin-bottom:14px}'
    + '.komLapis .komG{display:grid;gap:16px}'
    + '.komLapis .komF label span{display:block;font-weight:700;font-size:14px;margin:0 2px 6px}'
    + '.komLapis .komF input{display:block;width:100%;min-width:0;min-height:54px;box-sizing:border-box;padding:0 16px;border-radius:17px;border:1.5px solid var(--w3-tp);background:var(--w3-kr);color:var(--w3-tk);font:700 16px/1.3 "Plus Jakarta Sans",Nunito,sans-serif;text-transform:uppercase;box-shadow:0 2px 3px rgba(10,30,70,.08) inset}'
    + '.komLapis .komF input::placeholder{text-transform:none;font-weight:500;color:var(--w3-rd);opacity:.85}'
    + '.komLapis .komF input:focus{outline:3px solid var(--w3-tt);outline-offset:1px}'
    + '.komLapis .komF small{display:block;margin:6px 2px 0;color:var(--w3-rd);font-size:13px;font-weight:600}'
    + '.komLapis .komF small:empty{display:none}'
    + '.komLapis .komF .er input{border:2px solid #d13b3b}'
    + '.komLapis .komF .er small{color:#b3202a}'
    + 'html[data-tema="gelap"] .komLapis .komF .er small{color:#ff9d92}'
    + '.komLapis .komP{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}'
    + '.komLapis .komT{display:flex;flex-direction:column;min-width:0;padding:8px;border-radius:22px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}'
    + '.komLapis .komT .g{position:relative;overflow:hidden;aspect-ratio:4/3;border-radius:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:var(--w3-bg);color:var(--w3-rd);box-shadow:0 2px 4px rgba(10,30,70,.16) inset}'
    + '.komLapis .komT:not(.ada) .g{border:2px dashed var(--w3-tp);box-sizing:border-box}'
    + '.komLapis .komT .g .w3-ik{width:30px;height:30px}'
    + '.komLapis .komT .g img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}'
    + '.komLapis .komT .g b{font-size:24px;font-weight:800;color:var(--w3-tk)}'
    + '.komLapis .komT .g small{font-size:12.5px;font-weight:600}'
    + '.komLapis .komT .g em{position:absolute;right:7px;top:7px;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;color:#fff;background:linear-gradient(180deg,#25b866,#0c8a43);box-shadow:0 3px 5px rgba(0,0,0,.35)}'
    + '.komLapis .komT .g em .w3-ik{width:17px;height:17px;stroke-width:3.4}'
    + '.komLapis .komT.er{box-shadow:0 0 0 2px #d13b3b,var(--w3-timbul)}'
    + '.komLapis .komT .n{flex:1;padding:9px 4px 8px;font-weight:700;font-size:13.5px;line-height:1.3}'
    + '.komLapis .komT .t{display:flex;flex-wrap:wrap;gap:6px}'
    + '.komLapis .komT .t label,.komLapis .komT .t button{flex:1 1 42%;min-width:0;min-height:44px;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:0 4px;border-radius:13px;font-weight:700;font-size:13px;color:var(--w3-tk);background:var(--w3-gr);cursor:pointer}'
    + '.komLapis .komT:not(.ada) .t label:first-child{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 3px 5px -1px rgba(10,30,70,.45)}'
    + '.komLapis .komT .t button{color:#b3202a}'
    + 'html[data-tema="gelap"] .komLapis .komT .t button{color:#ff9d92}'
    + '.komLapis .komT .t input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}'
    + '.komLapis .komT .t label:focus-within{outline:3px solid var(--w3-tt);outline-offset:1px}'
    + '.komLapis .komLebar{width:100%;margin-bottom:14px;display:flex;align-items:center;justify-content:center;gap:8px;text-align:center}'
    + '.komLapis .komLebar .w3-ik{width:19px;height:19px}'
    + '.komLapis .komBar button:disabled{opacity:.65}'
    + '.komLapis .komBar .w3-ik{width:20px;height:20px;vertical-align:-4px;margin-left:4px}'
    + '@media (min-width:700px){.komLapis .komG,.komLapis .komJ{grid-template-columns:1fr 1fr}.komLapis .komP{grid-template-columns:repeat(3,minmax(0,1fr))}}'
    + '@media (max-width:350px){.komLapis .komV{grid-template-columns:minmax(0,1fr)}.komLapis .komJ .w3-gb{width:64px;height:64px}}'
    + '.komLapis .w3-tab em{background:var(--w3-gr);color:var(--w3-tk)}'
    + '.komLapis .w3-tab .on em{background:#fff;color:#0c2a5c}'; document.head.appendChild(s); }
  window.WHL_KOMAPP = { boleh: boleh, punyaUrl: punyaUrl, buka: buka, kembali: kembali, lupakan: lupakan };
})();
