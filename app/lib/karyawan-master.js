/* WHL App — EXPORT "MASTER KARYAWAN" (v3.96, master-karyawan-3des, Hesti 3 Des 2026).
 * Reza: "nanti eksportnya seperti apa gitu.. sama Kasi lampirannya ya bro ketika di eksport sim ktp dll".
 *   Kolom & urutan MENIRU MASTER_KARYAWAN.xlsx (2 baris judul, 35 kolom) + 3 kolom sistem di ujung kanan: ID WHL, PERUSAHAAN, JENIS.
 *   Isi = daftar Data karyawan yang SEDANG TAMPIL (saringan perusahaan / staf / driver / aktif / cari). Isian dari server pusatKbMaster 'data' (HANYA Fanza/Reza/Rike/Adel).
 *   Lampiran (opsi): ZIP = Excel master + folder ID_NAMA/ berisi foto KTP, SIM, KK, foto ID yang tersimpan. Foto diambil BERTAHAP dari server (±6 MB per panggilan,
 *   batas waktu Apps Script aman), ZIP dirakit di HP per BAGIAN ±20 MB (Bagian 1, 2, ...), tiap bagian berisi Excel master lengkap. Tidak disimpan di HP / Drive.
 */
(function (G) {
  'use strict';
  var API = G.WHL_API, FN = 'pusatKbMaster', BAGIAN_MAKS = 20000000, ID_PER_PANGGIL = 40;
  var J1 = ['NO', 'EMPLOYEE ID', 'FULL NAME', 'JABATAN', 'GRADE', 'JENIS KELAMIN', 'LOCATION', 'NAMA IBU KANDUNG', 'STATUS KARYAWAN', '', '', 'DOH', 'TEMPAT LAHIR', 'TANGGAL LAHIR', 'NO KTP', 'NO KK', 'NPWP',
    'STATUS PERKAWINAN', 'STATUS PTKP', 'AGAMA', 'BPJS KESEHATAN', 'BPJS TK', 'ALAMAT', 'LOKAL/NON LOKAL', '', 'NAMA BANK', 'NAMA REKENING', 'NO REKENING', 'NO HP PRIBADI', 'KONTAK EMERGENCY 1', '', '', 'EMAIL', 'STATUS KARYAWAN', '',
    'ID WHL (SISTEM)', 'PERUSAHAAN (SISTEM)', 'JENIS (SISTEM)'];
  var J2 = ['', '', '', '', '', '', '', '', 'PKWTT/PKWT', 'MULAI ', 'MASA BERLAKU', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Nama', 'HUBUNGAN KELUARGA', 'No HP', '', '', '', '', '', ''];
  var M = null, kerja = false, el = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tgl(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(t || ''); }
  function hariIni() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function ctx() { return G.WHL_KARYAWAN && G.WHL_KARYAWAN.ekspor ? G.WHL_KARYAWAN.ekspor() : null; }
  function roti(t) { var c = ctx(); if (c && c.ctx && c.ctx.roti) c.ctx.roti(t); }
  function panggil(aksi, teks, ms) { var c = ctx(), S = c && c.S; return API.Pusat.panggil(FN, [S && S.tokenPusat, aksi, teks || ''], ms || 120000); }
  function boleh() { return !!(API && API.Pusat && API.Pusat.punya && API.Pusat.punya(FN)); }
  function tombol() { return boleh() ? '<button type="button" class="kbChip" data-kbm="buka">📗 Master Karyawan</button>' : ''; }
  function jk(v) { v = String(v || '').toUpperCase(); return v === 'LAKI-LAKI' ? 'L' : v === 'PEREMPUAN' ? 'P' : v; }

  function baris(L, O) {
    return L.map(function (p, i) {
      var o = O[p.id] || {};
      return [i + 1, o.hrId || '', o.nama || p.nama || '', o.jabatan || p.jabatan || '', o.grade || '', jk(o.jk), o.lokasi || '', o.ibu || '', o.kontrak || '', tgl(o.kontrakMulai), tgl(o.kontrakSampai),
        tgl(o.tglMasuk), o.tempatLahir || '', tgl(o.tglLahir), o.nikKtp || '', o.noKk || '', o.npwp || '', o.kawin || '', o.ptkp || '', o.agama || '', o.jkn || '', o.kpj || '', o.alamat || '',
        o.lokal || '', o.lokalKet || '', o.bank || '', o.namaRek || '', o.noRek || '', o.hp || '', o.darNama || '', o.darHub || '', o.darHp || '', o.email || '',
        o.statusKary || (p.nonaktif ? 'NON AKTIF' : 'AKTIF'), o.ketKeluar || '', p.id, String(p.perusahaan || 'PT.WHL'), p.jenis || ''].map(function (v, j) { return j === 0 ? v : String(v == null ? '' : v); });
    });
  }
  function lembar(L, O) { return [['MASTER KARYAWAN', [J1, J2].concat(baris(L, O))]]; }

  /* ---- ZIP "stored" (foto sudah terkompres) ---- */
  var CRC = null;
  function crc(u8) { if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } var x = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) x = CRC[(x ^ u8[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), bag = [], pusat = [], off = 0;
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    files.forEach(function (f) {
      var nm = enc.encode(f[0]), d = f[1], c = crc(d);
      var h = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(d.length), u32(d.length), u16(nm.length), u16(0));
      bag.push(new Uint8Array(h), nm, d);
      pusat.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(d.length), u32(d.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += h.length + nm.length + d.length;
    });
    var pj = pusat.reduce(function (s, a) { return s + a.length; }, 0);
    var all = bag.concat(pusat, [new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(pj), u32(off), u16(0)))]);
    var n = all.reduce(function (s, a) { return s + a.length; }, 0), o = new Uint8Array(n), p = 0; all.forEach(function (a) { o.set(a, p); p += a.length; }); return o;
  }
  function b64keU8(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function u8keB64(u) { var s = ''; for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }

  /* ---- layar ---- */
  function gaya() {
    if (document.getElementById('kbmGaya')) return; var s = document.createElement('style'); s.id = 'kbmGaya';
    s.textContent = '.kbmLapis{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}.kbmKotak{background:var(--panel);color:var(--teks);width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));max-height:90vh;overflow:auto}'
      + '.kbmKotak h3{margin:0 0 6px;font-size:18px;font-weight:900}.kbmKet{font-size:13px;color:var(--redup);line-height:1.5;margin:6px 0 10px}.kbmCek{display:flex;gap:10px;align-items:flex-start;font-weight:800;font-size:14px;margin:10px 0;line-height:1.4}.kbmCek input{width:22px;height:22px;flex:none;margin-top:1px}'
      + '.kbmBtn{width:100%;min-height:52px;border-radius:15px;font-weight:900;font-size:16px;border:0;background:var(--utama);color:#fff;margin-top:8px}.kbmBtn.dua{background:var(--panel2);color:var(--teks)}.kbmProg{font-size:13px;font-weight:800;color:var(--utama);margin-top:10px;min-height:18px}';
    document.head.appendChild(s);
  }
  function tutup() { if (el) { el.remove(); el = null; } }
  function buka() {
    var c = ctx(); if (!c || !c.L) { roti('Data karyawan belum termuat.'); return; }
    gaya(); tutup(); el = document.createElement('div'); el.className = 'kbmLapis';
    var nL = c.L.length;
    el.innerHTML = '<div class="kbmKotak"><h3>📗 Export Master Karyawan</h3><div class="kbmKet">' + nL + ' orang (ikut saringan yang sedang tampil). Kolom sama dengan file MASTER_KARYAWAN (+ ID WHL, perusahaan, jenis di ujung kanan). Berisi NIK, KK, rekening: data pribadi, jangan disebar.</div>'
      + '<label class="kbmCek"><input type="checkbox" id="kbmLamp"> <span>Sertakan lampiran (foto KTP, SIM, KK, foto ID)<br><small style="font-weight:600;color:var(--redup)">ZIP dibuat bertahap per bagian ±20 MB; tiap bagian berisi Excel master + folder ID_NAMA/. Bisa beberapa menit.</small></span></label>'
      + '<button type="button" class="kbmBtn" data-kbm="jalan">Unduh</button><button type="button" class="kbmBtn dua" data-kbm="tutup">Tutup</button><div class="kbmProg" id="kbmProg"></div></div>';
    document.body.appendChild(el);
  }
  function prog(t) { var p = el && el.querySelector('#kbmProg'); if (p) p.textContent = t; }
  function jalan() {
    if (kerja) return; var c = ctx(); if (!c || !c.L || !c.L.length) { prog('Tidak ada orang di daftar ini.'); return; }
    var L = c.L.slice(), lamp = !!(el && el.querySelector('#kbmLamp') && el.querySelector('#kbmLamp').checked), nama = 'Master-Karyawan-WHL-' + hariIni();
    kerja = true; prog('Mengambil data dari server…');
    panggil('data', '', 90000).then(function (h) {
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'Server menolak.');
      M = h.orang || {}; var sh = lembar(L, M);
      if (!lamp) { G.WHL_EKSPOR.buka(nama + '.xlsx', G.WHL_EKSPOR._xlsxB64(sh), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', roti); prog('Excel dibuat: ' + L.length + ' orang.'); kerja = false; return; }
      var xls = b64keU8(G.WHL_EKSPOR._xlsxB64(sh)), antre = L.map(function (p) { return p.id; }), bagian = 1, isi = [], byte = 0, nOrang = 0, nBerkas = 0, gagal = [];
      var simpanBagian = function (akhir) {
        if (!isi.length && !akhir) return; if (!isi.length && bagian > 1) return;
        var z = zip([[nama + '.xlsx', xls]].concat(isi)), nm = nama + '-lampiran-bagian-' + bagian + (akhir && bagian === 1 ? '' : '') + '.zip';
        G.WHL_EKSPOR.buka(nm, u8keB64(z), 'application/zip', roti); bagian++; isi = []; byte = 0;
      };
      var langkah = function () {
        if (!antre.length) { simpanBagian(true); prog('Selesai: ' + nOrang + ' orang, ' + nBerkas + ' berkas, ' + (bagian - 1) + ' bagian ZIP.' + (gagal.length ? ' Gagal dibaca: ' + gagal.length : '')); kerja = false; return; }
        var ambil = [], pj = 0; while (antre.length && ambil.length < ID_PER_PANGGIL && pj + antre[0].length + 1 <= 590) { pj += antre[0].length + 1; ambil.push(antre.shift()); }
        prog('Lampiran: ' + nOrang + '/' + L.length + ' orang… (bagian ' + bagian + ')');
        return panggil('lampiran', ambil.join(','), 300000).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.pesan) || 'Lampiran gagal.');
          (r.berkas || []).forEach(function (b) { var u = b64keU8(b.b64); isi.push([b.nama, u]); byte += u.length; nBerkas++; });
          nOrang += (r.selesai || []).length; gagal = gagal.concat(r.gagal || []); antre = (r.sisa || []).concat(antre);
          if (byte >= BAGIAN_MAKS) simpanBagian(false);
          return langkah();
        });
      };
      return langkah();
    }).catch(function (e) { kerja = false; prog('Gagal: ' + ((e && e.message) || e)); });
  }
  /* ---- ekspor-formulir-13des: export data driver & karyawan format formulir data diri (Excel dirakit WHL_KBEKS.formulir) ---- */
  var FM = null;
  function tombolFormulir() { return boleh() && G.WHL_KBEKS && G.WHL_KBEKS.formulir ? '<button type="button" class="kbBtn2" data-kbm="fmbuka" style="width:100%;margin:0 0 10px">📥 Export data driver & karyawan (Excel)</button>' : ''; }
  function situs() { var s = G.WHL_SITE && G.WHL_SITE.aktif ? G.WHL_SITE.aktif() : null; return { kode: String((s && s.kode) || 'SERVO'), label: String((s && (s.label || s.nama)) || 'SERVO') }; }
  function fmOrang(jenis, non) { var c = ctx(); return ((c && c.semua) || []).filter(function (p) { return (jenis === 'SEMUA' || p.jenis === jenis) && (non || !p.nonaktif) && (!FM.pt || (p.perusahaan || 'PT.WHL') === FM.pt); }).length; }
  function gambarFm() {
    if (!el || !FM) return; var n = fmOrang(FM.jenis, FM.non), pil = function (id, nyala, nama, jml) { return '<button type="button" data-kbm="' + id + '" aria-pressed="' + nyala + '" class="' + (nyala ? 'on' : '') + '"' + (kerja ? ' disabled' : '') + '>' + nama + ' ' + jml + '</button>'; };
    el.innerHTML = '<div class="kbmKotak" role="dialog" aria-modal="true"><h3>Export data driver & karyawan</h3><div class="kbmKet">Excel dengan kolom yang sama seperti formulir data diri. Site ' + esc(situs().label) + '.' + (FM.pt ? ' Hanya ' + esc(FM.pt) + ', ikut saringan daftar.' : '') + '</div>'
      + '<div class="kbSeg">' + pil('fmSEMUA', FM.jenis === 'SEMUA', 'Semua', fmOrang('SEMUA', FM.non)) + pil('fmDRIVER', FM.jenis === 'DRIVER', 'Driver', fmOrang('DRIVER', FM.non)) + pil('fmSTAF', FM.jenis === 'STAF', 'Karyawan', fmOrang('STAF', FM.non)) + '</div>'
      + '<label class="kbmCek"><input type="checkbox" data-kbm="fmnon"' + (FM.non ? ' checked' : '') + (kerja ? ' disabled' : '') + '> <span>Termasuk yang nonaktif / resign</span></label>'
      + '<div class="kbmKet">Berisi KTP, KK, dan data pribadi lain. Simpan baik-baik, jangan disebar. Export ini dicatat atas nama Anda.</div>'
      + '<button type="button" class="kbmBtn" data-kbm="fmjalan"' + (kerja || !n ? ' disabled style="opacity:.6"' : '') + '>' + (kerja ? 'Menyiapkan…' : 'Export ' + n + ' orang') + '</button><button type="button" class="kbmBtn dua" data-kbm="tutup"' + (kerja ? ' disabled' : '') + '>Tutup</button><div class="kbmProg" id="kbmProg" role="status" style="white-space:pre-line">' + esc(FM.pesan || '') + '</div></div>';
  }
  function klikFm(n) {
    if (kerja) return;
    if (n === 'fmbuka') { var c = ctx(); if (!c || !(c.semua || []).length) { roti('Data karyawan belum termuat.'); return; } gaya(); tutup(); FM = { jenis: 'SEMUA', non: false, pt: (c.F && c.F.pt) || '', pesan: '' }; el = document.createElement('div'); el.className = 'kbmLapis'; document.body.appendChild(el); gambarFm(); return; }
    if (!FM) return;
    if (n === 'fmjalan') { jalanFm(); return; }
    FM.pesan = ''; if (n === 'fmnon') FM.non = !FM.non; else FM.jenis = n.slice(2); gambarFm();
  }
  function jalanFm() {
    var P = FM, st = situs(), selesai = function (t) { kerja = false; P.pesan = t; if (FM === P) gambarFm(); };
    kerja = true; P.pesan = 'Mengambil data dari server…'; gambarFm();
    panggil('formulir', P.jenis + '|' + (P.non ? 'SEMUA' : 'AKTIF') + '|' + P.pt, 120000).then(function (h) {
      if (!h || !h.ok) throw new Error(h && /Aksi tidak dikenal/.test(h.pesan) ? 'Server site ini belum punya export format formulir.' : (h && h.pesan) || 'Server menolak.');
      if (!h.baris || !h.baris.length) throw new Error('Tidak ada orang di pilihan ini.');
      var nama = 'Data-' + (P.jenis === 'DRIVER' ? 'Driver' : P.jenis === 'STAF' ? 'Karyawan' : 'Driver-dan-Karyawan') + '-WHL-' + st.kode.replace(/[^A-Za-z0-9]+/g, '-') + (P.pt ? '-' + P.pt.replace(/[^A-Za-z0-9]+/g, '-') : '') + (P.non ? '-termasuk-nonaktif' : '') + '-' + hariIni() + '.xlsx';
      var b64 = G.WHL_KBEKS.keB64(G.WHL_KBEKS.formulir(h.baris)), n = h.baris.length, ingat = (h.ingat || []).join('\n');
      return Promise.resolve(G.WHL_BERKAS.buka(nama, b64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).then(function () { selesai(n + ' orang diekspor.' + (ingat ? '\n' + ingat : '')); });
    }).catch(function (e) { selesai('Gagal: ' + ((e && e.message) || e)); });
  }
  if (typeof document !== 'undefined') document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-kbm]') : null; if (!b) return; var n = b.getAttribute('data-kbm');
    if (/^fm/.test(n)) klikFm(n); /* ekspor-formulir-13des */ else if (n === 'buka') buka(); else if (n === 'tutup') { if (!kerja) tutup(); } else if (n === 'jalan') jalan();
  });
  G.WHL_KBMASTER = { tombolFormulir: tombolFormulir, /* ekspor-formulir-13des */ tombol: tombol, buka: buka, _uji: { lembar: lembar, zip: zip, J1: J1, J2: J2 } };
})(typeof window !== 'undefined' ? window : this);
