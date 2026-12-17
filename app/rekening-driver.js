/* WHL App — REKENING DRIVER PT WHL + DAFTAR VENDOR (rekening-vendor-otomatis-12des, Hesti 12 Des 2026). WHL_REKDRV.
 * Dibuka dari menu Data karyawan. Reza: "khusus Driver PT WHL bisa input no rekening, nantinya dipakai sistem Input DO untuk bayar gaji",
 *   "yang udh ada langsung aja tempel kesana yang belum ada nanti diisi rike", "REZA FANZA RIKE bisa tambahkan list vendor".
 *   1. Rekening driver : tab Belum ada / Sudah ada -> isi satu-satu -> layar cek ulang -> simpan.
 *   2. Tempel dari Excel: tempel baris -> Periksa (belum menyimpan) -> Simpan. Yang sudah punya rekening beda harus dicentang satu-satu.
 *   3. Daftar vendor   : tambah / sembunyikan; daftar yang sama dipakai Form Commissioning & Kimper.
 * Server: pusatRekening [token, 'daftar'|'simpan'|'periksa'|'tempel', data] · pusatVendor [token, 'daftar'|'tambah'|'sembunyi'|'tampil', data].
 * Hak diperiksa SERVER. Nomor utuh tidak pernah dikirim balik server (cuma 4 angka akhir) dan tidak disimpan di HP; hilang saat layar ditutup.
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, W = window.WHL_3D, SUK = null, KLIK = null, AT = 0;
  var CTX = null, el = null, layar = '', urut = 0, selesai = null;
  var D = null, memuat = false, galat = '', F = { tab: 'belum', cari: '' };
  var ISI = null;    /* {p, rek, atas, langkah, kirim, galat, setuju, perlu} */
  var T = null;      /* {teks, baris, hasil, setuju:{}, kirim, galat, beres} */
  var V = null, VF = { nama: '', cek: null, kirim: false, galat: '', yakin: '' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi(); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function panggil(fn, aksi, data, ms) { var S = sesi(); return API.Pusat.panggil(fn, [S && S.tokenPusat, aksi, data || null], ms || 60000); }
  function kunci(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  /* tombol cuma tampil untuk 3 orang ini DAN server punya fungsinya; penentu sebenarnya tetap server */
  function saya3() { var S = sesi(), u = S && S.user; if (!u || u.peran === 'driver') return false; return [S.idProfil, S.idKetik, u.nrp, u.id].some(function (x) { return ['WHL01001', 'WHL01003', 'WHL01010'].indexOf(kunci(x)) >= 0; }); }
  function punya(fn) { var X = API && API.Pusat; return !!(X && X.punya && X.punya(fn)); }
  function tombol(ctx) {
    CTX = ctx || CTX; if (!saya3()) return '';
    return (punya('pusatRekening') ? '<button type="button" class="kbChip on" data-l="rekDriver">💳 Rekening driver</button>' : '') + (punya('pusatVendor') ? '<button type="button" class="kbChip" data-l="rekVendor">🏢 Daftar vendor</button>' : '');
  }
  function pisah(n) { n = String(n || '').replace(/\D/g, ''); return n.replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3'); }

  function gaya() {
    if (document.getElementById('rkdGaya')) return; var s = document.createElement('style'); s.id = 'rkdGaya';
    s.textContent = '.rkdA{flex:none;display:flex;align-items:center;gap:2px;font-weight:800;font-size:14px;color:var(--w3-tt)}.rkdA .w3-ik{width:20px;height:20px}.rkdA.rd{color:var(--w3-rd);font-size:12.5px;max-width:92px;text-align:right}.rkdSem{opacity:.62}label.w3-baris{cursor:pointer}.rkdLapis .w3-baris .tx b,.rkdLapis .w3-baris .tx small{white-space:normal;overflow:visible;-webkit-line-clamp:none;overflow-wrap:anywhere}'
      + '.rkdLapis input[type=checkbox]{width:26px;height:26px;flex:none;margin:0;accent-color:var(--w3-u2)}.rkdYa{display:flex;align-items:center;gap:12px;min-height:52px;font-weight:800;font-size:15px;cursor:pointer;margin-top:4px}.rkdAng{font-size:31px;font-weight:800;letter-spacing:2px;text-align:center;margin:14px 0 4px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.rkdTg{text-align:center;font-size:15px;margin-bottom:14px}'
      + '.rkdJ{display:block;font-size:17px;font-weight:800;margin:0 0 8px}.rkdJ2{display:flex;justify-content:space-between;margin:20px 4px 10px;font-size:16px;font-weight:800}.rkdJ2 small{font-size:13px;color:var(--w3-rd)}.rkdKt{font-size:14px;line-height:1.5}.rkdKt ol{margin:6px 0 0 20px;padding:0}.rkdKt li{margin:4px 0}.rkdRd{color:var(--w3-rd);font-weight:600;font-size:13.5px;line-height:1.45}'
      + '.rkdLapis .w3-isian.rkdTmp{min-height:190px;font-size:14px;font-family:Consolas,"Roboto Mono",monospace;white-space:pre;overflow:auto}.rkdLapis .w3-isian.rkdNo{font-size:24px;font-weight:800;letter-spacing:1.5px;font-variant-numeric:tabular-nums}.rkdLapis .kapital{text-transform:uppercase}.rkdCr{position:relative;margin-bottom:14px}.rkdCr .w3-isian{padding-left:48px;border-radius:20px}.rkdCr .w3-ik{position:absolute;left:15px;top:15px;width:22px;height:22px;color:var(--w3-rd);pointer-events:none}.rkdLapis .w3-kotak .w3-utama{width:100%;margin-top:14px}.rkdDua{display:grid;grid-template-columns:1fr 1.4fr;gap:10px;margin-top:14px}.rkdDua>*{margin:0!important;width:auto!important}.rkdSt{flex:none;max-width:118px;padding:0 10px!important;font-size:13px!important;line-height:1.25}';
    document.head.appendChild(s);
  }
  /** gambar ulang layar. nama sama = tempat gulir tetap; tingkat naik = gerak maju, turun = mundur; arahTab +1/-1 = putar isi tab */
  function pasang(d, nama, tingkat, h, dari, arahTab) {
    var g = d.querySelector('.w3-gulir'), y = g ? g.scrollTop : 0, L = d._lay, fn = function () { d.innerHTML = h; };
    if (!L) fn(); else if (arahTab) W.pindahTab(d, fn, arahTab); else W.ganti(d, fn, { arah: L.n === nama || L.t === tingkat ? 'diam' : tingkat > L.t ? 'maju' : 'mundur', dari: dari });
    g = d.querySelector('.w3-gulir'); if (g && L && L.n === nama) g.scrollTop = y; else if (g && L && L.t === 9) g.scrollTop = 0;
    d._lay = { n: nama, t: tingkat }; W.paralaks(d);
  }
  function lapis() {
    if (el && !document.body.contains(el)) el = null;
    if (!el) {
      gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis rkdLapis w3-layar'; document.body.appendChild(el);
      requestAnimationFrame(function () { if (el) el.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ubah); el.addEventListener('focusout', keluar, true);
    }
    var dari = KLIK, at = AT; KLIK = null; AT = 0;
    if (layar === 'sukses') { if (el._lay && el._lay.n === 'sukses') return; pasang(el, 'sukses', 9, W.sukses(SUK)); W.rayakan(el); return; }
    var o = { kembali: 'data-r="kembali" data-w3-kembali' }, isi, bawah = [], p;
    if (layar === 'rek') {
      p = D && D.aktif ? Math.round(100 * D.ada / D.aktif) : 0; o.kecil = 'Data karyawan'; o.judul = 'Rekening driver PT WHL'; o.label = 'Driver aktif yang sudah punya rekening'; o.angkaHtml = D ? '<b>' + D.ada + '<small> dari ' + D.aktif + '</small></b>' : '<b>-</b>'; if (D) o.ketHtml = p + '%, dipakai Input DO untuk bayar gaji'; o.gambar = 'kartuId'; o.ikon = 'kartuId'; isi = hRek(); if (D) bawah = [{ t: 'Tempel dari Excel', attr: 'data-r="tempel"' }];
    } else if (layar === 'isi') {
      o.kecil = 'Rekening driver'; o.judul = ISI.p.nama; o.pendek = 1; isi = hIsi(); bawah = ISI.langkah === 1 ? [{ t: 'Lanjut, cek ulang', attr: 'data-r="lanjut"' }] : [{ t: 'Ubah', jenis: 'kedua', attr: 'data-r="kembali"', mati: ISI.kirim }, { t: ISI.kirim ? 'Menyimpan' : 'Benar, simpan', attr: 'data-r="simpan"', mati: !!(ISI.kirim || (ISI.perlu && !ISI.setuju)) }];
    } else if (layar === 'tempel') {
      o.kecil = 'Rekening driver'; o.judul = 'Tempel dari Excel'; o.pendek = 1; isi = hTempel(); p = T.hasil ? jmlTempel() : 0;
      bawah = !T.hasil ? [{ t: T.kirim ? 'Memeriksa' : 'Periksa (belum menyimpan)', attr: 'data-r="periksa"', mati: !!T.kirim }] : [{ t: T.beres ? 'Selesai' : T.kirim ? 'Menyimpan' : 'Simpan ' + p + ' rekening', attr: 'data-r="' + (T.beres ? 'kembali' : 'kirimTempel') + '"', mati: !!(T.kirim || (!T.beres && !p)) }];
    } else { o.kecil = 'Khusus Reza · Fanza · Rike'; o.judul = 'Daftar vendor'; o.label = 'Muncul di form dan App'; o.angkaHtml = V ? '<b>' + V.aktif.length + '<small> vendor</small></b>' : '<b>-</b>'; o.gambar = 'katalog'; o.ikon = 'gudang'; isi = hVendor(); }
    pasang(el, layar + (layar === 'isi' ? ISI.langkah : layar === 'tempel' && T.hasil ? 2 : ''), layar === 'rek' || layar === 'vendor' ? 0 : layar === 'isi' ? ISI.langkah : T.hasil ? 2 : 1, '<div class="w3-gulir">' + W.kepala(o) + '<main class="w3-isi' + (o.pendek ? '' : ' w3-naik') + '">' + isi + '</main></div>' + (bawah.length ? W.bawah(bawah) : ''), dari, at);
  }
  function kotak(h) { return '<div class="w3-kotak" data-w3u>' + h + '</div>'; }
  function tutup() { if (!el) return; var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); D = null; ISI = null; T = null; V = null; VF = { nama: '', cek: null, kirim: false, galat: '', yakin: '' }; if (selesai) { var f = selesai; selesai = null; f(); } }
  function kembali() {
    if (!el) return false;
    if (layar === 'sukses') { layar = 'rek'; lapis(); return true; }
    if (layar === 'isi') { if (ISI && ISI.langkah === 2 && !ISI.kirim) ISI.langkah = 1; else { ISI = null; layar = 'rek'; } lapis(); return true; }
    if (layar === 'tempel') { if (T && T.hasil && !T.beres && !T.kirim) { T.hasil = null; } else { T = null; layar = 'rek'; muat(); } lapis(); return true; }
    if (layar === 'vendor' && VF.cek && !VF.kirim) { VF.cek = null; lapis(); return true; }
    tutup(); return true;
  }
  function habis(h) { if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); }
  function muatKosong(teks, aksi) { return memuat ? W.memuat(4) : W.gagal({ ket: galat || teks, tombol: { t: 'Coba lagi', attr: 'data-r="' + aksi + '"' } }); }

  /* ---------- 1. REKENING ---------- */
  function buka(ctx, sesudah) { CTX = ctx || CTX; selesai = sesudah || null; layar = 'rek'; F = { tab: 'belum', cari: '' }; lapis(); muat(); }
  function muat() {
    var s = ++urut; memuat = true; galat = ''; if (el) lapis();
    panggil('pusatRekening', 'daftar').then(function (h) { if (s !== urut) return; memuat = false; if (h && h.ok) D = h; else { galat = (h && h.pesan) || 'Belum bisa dimuat.'; habis(h); } if (el) lapis(); })
      .catch(function (e) { if (s !== urut) return; memuat = false; galat = (e && e.message) || 'Sinyal putus.'; if (el) lapis(); });
  }
  function hDaftar() {
    var q = F.cari.trim().toUpperCase(), L = D.orang.filter(function (p) { return (F.tab === 'belum' ? !p.rek : !!p.rek) && (!q || [p.nama, p.id, p.lambung].join(' ').toUpperCase().indexOf(q) >= 0); });
    if (!L.length) return W.kosong({ gambar: 'kartuId', ikon: 'kartuId', judul: q ? 'Tidak ada yang cocok' : F.tab === 'belum' ? 'Semua sudah punya rekening' : 'Belum ada yang terisi', ket: q ? 'Cek ejaan nama, ID, atau lambung.' : '' });
    return '<div class="w3-kisi">' + L.map(function (p) { var b = W.baris({ attr: 'data-r="isi:' + esc(p.id) + '"', nama: p.nama, ket: p.id + (p.lambung ? ' · ' + p.lambung : '') + (p.non ? ' · NONAKTIF' : '') + (p.rek ? ' · BCA ' + p.rek + (p.atas ? ' a.n. ' + p.atas : '') : ''), kananHtml: '<span class="rkdA">' + (p.rek ? 'Ganti' : 'Isi') + W.ikon('kanan') + '</span>' }); return p.non ? b.replace('class="w3-baris"', 'class="w3-baris rkdSem"') : b; }).join('') + '</div>';
  }
  function hRek() {
    if (!D) return muatKosong('Belum termuat.', 'muat');
    var b = D.orang.filter(function (p) { return !p.rek; }).length;
    return W.tab([{ t: 'Belum ada', n: b || '', attr: 'data-r="tab:belum"' }, { t: 'Sudah ada', n: D.orang.length - b || '', attr: 'data-r="tab:ada"' }], F.tab === 'belum' ? 0 : 1)
      + '<div class="rkdCr">' + W.ikon('cari') + '<input id="rkdCari" class="w3-isian" type="search" aria-label="Cari driver" placeholder="Cari nama, ID, lambung" value="' + esc(F.cari) + '" autocomplete="off"></div><div class="w3-kubus"><div id="rkdDaftar">' + hDaftar() + '</div></div><p class="rkdRd" style="margin:14px 4px">Driver vendor tidak ada di sini.</p>';
  }
  function hIsi() {
    var p = ISI.p, n = ISI.rek.replace(/\D/g, ''), h = W.langkah(ISI.langkah - 1, ['Isi rekening', 'Cek ulang']);
    if (ISI.langkah === 1) {
      h += W.baris({ nama: p.nama, ket: p.id + (p.lambung ? ' · ' + p.lambung : '') + (p.rek ? ' · rekening sekarang BCA ' + p.rek + (p.atas ? ' a.n. ' + p.atas : '') : '') })
        + kotak('<label class="w3-label" for="rkdRek" style="margin-top:0">No rekening BCA (10 angka)</label><input id="rkdRek" class="w3-isian rkdNo' + (ISI.galat ? ' salah' : '') + '" type="text" inputmode="numeric" maxlength="16" autocomplete="off" value="' + esc(ISI.rek) + '">'
        + '<label class="w3-label" for="rkdAtas">Nama pemilik rekening</label><input id="rkdAtas" class="w3-isian kapital" type="text" maxlength="60" autocomplete="off" value="' + esc(ISI.atas) + '"><p class="rkdRd" style="margin:12px 2px 0">Bank selalu BCA.</p>');
    } else {
      h += kotak('<b class="rkdJ" style="text-align:center">Cocokkan dengan buku rekening atau ATM</b><div class="rkdAng">' + esc(pisah(n)) + '</div><div class="rkdTg">BCA a.n. <b>' + esc(ISI.atas) + '</b></div>' + W.struk([['Driver', esc(p.nama)], ['ID', esc(p.id)]].concat(p.rek ? [['Rekening lama', esc(p.rek)]] : [])))
        + (ISI.perlu ? W.pesan('awas', 'Perlu persetujuanmu', esc(ISI.perlu), '<label class="rkdYa"><input type="checkbox" id="rkdSetuju"' + (ISI.setuju ? ' checked' : '') + '> Ya, pakai rekening ini</label>') : '');
    }
    return h + (ISI.galat ? W.pesan('salah', ISI.galat) : '');
  }
  function cekNomor(t) { var n = String(t || '').replace(/[\s.\-]/g, ''); if (!n) return 'No rekening belum diisi.'; if (!/^\d+$/.test(n)) return 'No rekening cuma boleh angka.'; return n.length === 10 ? '' : 'No rekening BCA harus 10 angka (sekarang ' + n.length + '). Nol di depan ikut ditulis.'; }
  function simpan() {
    var I = ISI; if (!I || I.kirim) return; I.kirim = true; I.galat = ''; lapis();
    panggil('pusatRekening', 'simpan', { id: I.p.id, noRek: I.rek.replace(/\D/g, ''), namaRek: I.atas, setuju: !!I.setuju, lama: I.lama || '' }).then(function (h) {
      I.kirim = false;
      if (h && h.ok) { if (R.bunyi) R.bunyi('sukses'); SUK = { judul: 'Rekening tersimpan', nama: I.p.nama, ket: I.p.id + (I.p.lambung ? ' · ' + I.p.lambung : ''), rinci: [['Bank', 'BCA'], ['No rekening', esc(h.rek)], ['Atas nama', esc(h.atas)]], tombolHtml: h.pesan ? '<p class="rkdTg" style="position:relative;margin-top:14px">' + esc(h.pesan) + '</p>' : '', bawah: [{ t: 'Kembali ke daftar', attr: 'data-r="kembali" data-w3-kembali' }] }; ISI = null; layar = 'sukses'; D.orang.forEach(function (p) { if (p.id === h.id) { if (!p.rek && !p.non) D.ada++; p.rek = h.rek; p.atas = h.atas; } }); if (el) lapis(); return; }
      if (h && h.perluSetuju) { I.perlu = h.pesan; I.lama = h.lama; I.setuju = false; } else I.galat = (h && h.pesan) || 'Gagal simpan.'; habis(h); if (el && ISI === I) lapis();
    }).catch(function (e) { I.kirim = false; I.galat = ((e && e.message) || 'Sinyal putus.') + ' Belum pasti tersimpan, cek daftarnya dulu.'; if (el && ISI === I) lapis(); });
  }

  /* ---------- 2. TEMPEL DARI EXCEL ---------- */
  /** Teks salinan Excel -> [{nik, nama, bank, rek, atas}]. Kolom dikenali dari judul; tanpa judul: NIK, lalu nama, bank, nomor, atas nama. Nomor TIDAK diperbaiki di sini. */
  function urai(teks) {
    var out = [], K = null, reNik = /^WHL\s*-?\s*\d{5}$/i, reBank = /^(BANK\s+)?(BCA|BRI|BNI|BSI|MANDIRI|BTN|CIMB|DANAMON|PERMATA|MEGA|JAGO|SEABANK|BANK CENTRAL ASIA)\b/i;
    String(teks || '').replace(/\r/g, '').split('\n').forEach(function (b) {
      if (!b.trim()) return;
      var s = (b.indexOf('\t') >= 0 ? b.split('\t') : b.indexOf(';') >= 0 ? b.split(';') : b.split(/\s{2,}|,/)).map(function (x) { return x.trim().replace(/^"([\s\S]*)"$/, '$1').trim(); });
      var J = s.map(function (x) { return x.toUpperCase(); }), iN = -1; s.forEach(function (x, i) { if (iN < 0 && reNik.test(x)) iN = i; });
      if (iN < 0) {
        var cari = function (re) { for (var i = 0; i < J.length; i++) if (re.test(J[i])) return i; return -1; }, kR = cari(/^NO\.?\s*(MOR)?\s*REK|^NOMOR\s*REK/), kN = cari(/^NIK|^ID\b/);
        if (kR >= 0 && kN >= 0) { K = { nik: kN, nama: cari(/^NAMA(?!\s*(PEMILIK\s*)?REK)/), bank: cari(/^BANK/), rek: kR, atas: cari(/^(NAMA\s*(PEMILIK\s*)?REK|ATAS\s*NAMA|A\.?N\b)/) }; return; }
        if (s.some(function (x) { return x.replace(/\D/g, '').length >= 8; })) out.push({ nik: '', nama: s.filter(function (x) { return /[A-Z]{3}/i.test(x) && !reBank.test(x); })[0] || '', bank: '', rek: '', atas: '' });
        return;
      }
      if (K && K.nik === iN) { var g = function (k) { return K[k] >= 0 ? s[K[k]] || '' : ''; }; out.push({ nik: s[iN], nama: g('nama'), bank: g('bank'), rek: g('rek'), atas: g('atas') }); return; }
      var o = { nik: s[iN], nama: '', bank: '', rek: '', atas: '' }, L = s.slice(iN + 1), iR = -1;
      L.forEach(function (x, i) { if (iR < 0 && x && /^['’]?[\d\s.,\-]+(E\+?\d+)?$/i.test(x) && x.replace(/\D/g, '').length >= 3) iR = i; });
      (iR < 0 ? L : L.slice(0, iR)).forEach(function (x) { if (!x) return; if (reBank.test(x)) o.bank = x; else if (!o.nama) o.nama = x; });
      if (iR >= 0) { o.rek = L[iR]; L.slice(iR + 1, iR + 3).some(function (x) { if (reBank.test(x)) { o.bank = o.bank || x; return false; } if (/[A-Z]{2}/i.test(x)) { o.atas = x; return true; } return false; }); }
      out.push(o);
    });
    return out;
  }
  var KEL = [['SIAP', 'Siap disimpan', ['BARU']], ['CENTANG', 'Perlu kamu centang', ['BEDA', 'CEK']], ['SALAH', 'Tidak bisa disimpan', ['NOMOR_SALAH', 'DOBEL', 'NIK_TIDAK_ADA', 'VENDOR', 'BUKAN_DRIVER']], ['JADI', 'Tersimpan', ['TERSIMPAN']], ['SAMA', 'Sudah ada, tidak diubah', ['SAMA']]];
  var CAP = { BARU: 'Cocok', BEDA: 'Sudah ada rekening berbeda', CEK: 'Perlu dicek', NOMOR_SALAH: 'Nomor tidak sah', DOBEL: 'Dobel di tempelan', NIK_TIDAK_ADA: 'NIK tidak ketemu', VENDOR: 'Driver vendor', BUKAN_DRIVER: 'Bukan driver', TERSIMPAN: 'Tersimpan', SAMA: 'Sama' };
  function jmlTempel() { return T.hasil.filter(function (b) { return b.status === 'BARU'; }).length + Object.keys(T.setuju).length; }
  function hTempel() {
    var g = T.galat ? W.pesan('salah', T.galat) : '';
    if (!T.hasil) return kotak('<div class="rkdKt"><b class="rkdJ">Cara menempel</b><ol><li>Buka file Excel rekening, tab <b>SIAP TEMPEL</b>.</li><li>Blok semua barisnya termasuk judul kolom, lalu salin.</li><li>Tempel di kotak ini, tekan <b>Periksa</b>.</li></ol></div>')
      + g + '<textarea id="rkdTeks" class="w3-isian rkdTmp" aria-label="Tempelan dari Excel" placeholder="NIK   Nama   Bank   No Rekening   Nama Rekening" spellcheck="false" autocomplete="off">' + esc(T.teks) + '</textarea>';
    var h = '';
    KEL.forEach(function (k) {
      var L = T.hasil.filter(function (b) { return k[2].indexOf(b.status) >= 0; }); if (!L.length) return;
      h += '<div class="rkdJ2"><span>' + k[1] + '</span><small>' + L.length + ' orang</small></div><div class="w3-kisi">' + L.map(function (b) {
        var isi = '<span class="tx"><b>' + esc(b.nama || '(tanpa nama)') + '</b><small>' + esc(b.nik || 'tanpa NIK') + (b.baru ? ' · BCA ' + esc(b.baru) + (b.atas ? ' a.n. ' + esc(b.atas) : '') : '') + (b.status === 'BARU' || b.status === 'TERSIMPAN' ? '' : '<br>' + esc(b.pesan)) + '</small></span><span class="rkdA rd">' + esc(CAP[b.status] || b.status) + '</span>';
        return b.centang && !T.beres ? '<label class="w3-baris" data-w3u><input type="checkbox" data-c="' + esc(b.nik) + '"' + (b.nik in T.setuju ? ' checked' : '') + '>' + isi + '</label>' : '<div class="w3-baris" data-w3u>' + W.foto(b.nama || '?') + isi + '</div>';
      }).join('') + '</div>';
    });
    return (T.beres ? W.pesan('baik', T.beres) : W.pesan('awas', 'Belum ada yang disimpan', 'Cek daftar di bawah. Yang sudah punya rekening berbeda tidak diganti kecuali kamu centang.')) + h + g;
  }
  function kirimTempel(aksi) {
    var X = T; if (!X || X.kirim) return;
    if (aksi === 'periksa') { X.baris = urai(X.teks); if (!X.baris.length) { X.galat = 'Tidak ada baris yang terbaca. Pastikan kolom NIK (WHL-04xxx) ikut disalin.'; lapis(); return; } X.setuju = {}; }
    X.kirim = true; X.galat = ''; lapis();
    panggil('pusatRekening', aksi, aksi === 'periksa' ? { baris: X.baris } : { baris: X.baris, setuju: X.setuju }, 90000).then(function (h) {
      X.kirim = false; if (!h || !h.ok) { X.galat = (h && h.pesan) || 'Gagal.'; habis(h); } else { X.hasil = h.baris; if (aksi === 'tempel') { X.beres = h.pesan; X.teks = ''; X.baris = []; X.setuju = {}; if (R.bunyi) R.bunyi('sukses'); } }
      if (el && T === X) lapis();
    }).catch(function (e) { X.kirim = false; X.galat = ((e && e.message) || 'Sinyal putus.') + (aksi === 'tempel' ? ' Belum pasti tersimpan. Kembali lalu Periksa lagi: yang sudah masuk akan tertulis Sama.' : ''); if (el && T === X) lapis(); });
  }

  /* ---------- 3. DAFTAR VENDOR ---------- */
  function bukaVendor(ctx, sesudah) { CTX = ctx || CTX; selesai = sesudah || null; layar = 'vendor'; V = null; lapis(); muatVendor(); }
  function muatVendor() {
    var s = ++urut; memuat = true; galat = ''; lapis();
    panggil('pusatVendor', 'daftar').then(function (h) { if (s !== urut) return; memuat = false; if (h && h.ok) V = h; else { galat = (h && h.pesan) || 'Belum bisa dimuat.'; habis(h); } if (el) lapis(); })
      .catch(function (e) { if (s !== urut) return; memuat = false; galat = (e && e.message) || 'Sinyal putus.'; if (el) lapis(); });
  }
  function hVendor() {
    if (!V) return muatKosong('Belum termuat.', 'muatVendor');
    var h = V.basi ? W.pesan('awas', 'Sheet vendor sedang tidak terbaca', 'Ini daftar terakhir yang tersimpan.') : '';
    if (VF.cek) h += kotak('<b class="rkdJ" style="text-align:center">Tambah vendor ini?</b><div class="rkdAng" style="letter-spacing:0;font-size:25px;margin-bottom:12px">' + esc(VF.cek.nama) + '</div>' + (VF.cek.mirip.length ? W.pesan('awas', 'Mirip dengan yang sudah ada', '<b>' + esc(VF.cek.mirip.join(', ')) + '</b>. Pastikan bukan salah ketik.') : '') + '<div class="rkdDua"><button type="button" class="w3-kedua" data-r="vBatal"' + (VF.kirim ? ' disabled' : '') + '>Batal</button><button type="button" class="w3-utama" data-r="vYa"' + (VF.kirim ? ' disabled' : '') + '>' + (VF.kirim ? 'Menyimpan' : 'Ya, tambah') + '</button></div>');
    else h += kotak('<label class="w3-label" for="rkdVendor" style="margin-top:0">Vendor baru (tanpa PT)</label><input id="rkdVendor" class="w3-isian kapital" type="text" maxlength="40" autocomplete="off" value="' + esc(VF.nama) + '"><button type="button" class="w3-utama" data-r="vTambah"' + (VF.kirim ? ' disabled' : '') + '>' + (VF.kirim ? 'Memeriksa' : 'Tambah') + '</button>');
    if (VF.galat) h += W.pesan('salah', VF.galat);
    return h + '<div class="rkdJ2"><span>Semua vendor</span><small>' + V.vendor.length + ' nama</small></div><div class="w3-kisi">' + V.vendor.slice().sort(function (a, b) { return a.sembunyi === b.sembunyi ? 0 : a.sembunyi ? 1 : -1; }).map(function (v) {
      var y = VF.yakin === v.nama, b = W.baris({ nama: v.nama, ket: v.sembunyi ? 'Disembunyikan' + (v.ubahOleh ? ' ' + v.ubahOleh + ' · ' + v.ubah : '') : v.oleh ? v.oleh + ' · ' + v.kapan : 'Bawaan form', kananHtml: '<button type="button" class="w3-kecilT rkdSt" data-r="' + (v.sembunyi ? 'vTampil:' : 'vSembunyi:') + esc(v.nama) + '"' + (VF.kirim ? ' disabled' : '') + '>' + (v.sembunyi ? 'Tampilkan' : y ? 'Yakin? Ketuk lagi' : 'Sembunyikan') + '</button>' });
      return v.sembunyi ? b.replace('class="w3-baris"', 'class="w3-baris rkdSem"') : b;
    }).join('') + '</div>';
  }
  function kirimVendor(aksi, data) {
    if (VF.kirim) return; VF.kirim = true; VF.galat = ''; VF.yakin = ''; lapis();
    panggil('pusatVendor', aksi, data).then(function (h) {
      VF.kirim = false;
      if (h && h.konfirmasi) VF.cek = { nama: h.nama, mirip: h.mirip || [] };
      else if (h && h.ok) { V = h; VF.cek = null; if (aksi === 'tambah') VF.nama = ''; if (R.bunyi) R.bunyi('sukses'); roti(h.pesan); }
      else { VF.cek = null; VF.galat = (h && h.pesan) || 'Gagal.'; habis(h); }
      if (el) lapis();
    }).catch(function (e) { VF.kirim = false; VF.galat = (e && e.message) || 'Sinyal putus.'; if (el) lapis(); });
  }

  /* ---------- kejadian ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-r]'); if (!b || b.disabled) return; var a = b.getAttribute('data-r'), i = a.indexOf(':'), n = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (n === 'kembali') kembali(); else if (n === 'muat') muat(); else if (n === 'muatVendor') muatVendor();
    else if (n === 'tab') { if (F.tab === v) return; AT = v === 'ada' ? 1 : -1; F.tab = v; lapis(); }
    else if (n === 'isi') { var p = D && D.orang.filter(function (x) { return x.id === v; })[0]; if (p) { ISI = { p: p, rek: '', atas: p.atas || p.nama, langkah: 1, galat: '' }; layar = 'isi'; KLIK = b; lapis(); } }
    else if (n === 'lanjut') { ISI.atas = ISI.atas.trim().toUpperCase() || ISI.p.nama; ISI.galat = cekNomor(ISI.rek); ISI.perlu = ''; ISI.lama = ''; ISI.setuju = false; if (!ISI.galat) ISI.langkah = 2; lapis(); }
    else if (n === 'simpan') simpan();
    else if (n === 'tempel') { T = { teks: '', setuju: {}, galat: '' }; layar = 'tempel'; lapis(); }
    else if (n === 'periksa') kirimTempel('periksa'); else if (n === 'kirimTempel') kirimTempel('tempel');
    else if (n === 'vTambah') { if (VF.nama.trim().length < 2) { VF.galat = 'Ketik nama vendornya dulu.'; lapis(); } else kirimVendor('tambah', { nama: VF.nama }); }
    else if (n === 'vYa') kirimVendor('tambah', { nama: VF.cek.nama, yakin: true }); else if (n === 'vBatal') { VF.cek = null; lapis(); }
    else if (n === 'vSembunyi') { if (VF.yakin === v) kirimVendor('sembunyi', { nama: v }); else { VF.yakin = v; lapis(); } }
    else if (n === 'vTampil') kirimVendor('tampil', { nama: v });
  }
  function ketik(ev) {
    var t = ev.target;
    if (t.id === 'rkdCari') { F.cari = t.value; var g = el.querySelector('#rkdDaftar'); if (g) g.innerHTML = hDaftar(); }
    else if (t.id === 'rkdRek') ISI.rek = t.value; else if (t.id === 'rkdAtas') ISI.atas = t.value; else if (t.id === 'rkdTeks') T.teks = t.value; else if (t.id === 'rkdVendor') VF.nama = t.value;
  }
  function ubah(ev) {
    var t = ev.target;
    if (t.id === 'rkdSetuju') { ISI.setuju = !!t.checked; lapis(); return; }
    var c = t.getAttribute('data-c'); if (c && T && T.hasil) { var b = T.hasil.filter(function (x) { return x.nik === c; })[0]; if (t.checked && b) T.setuju[c] = b.lama; else delete T.setuju[c]; lapis(); }
  }
  function keluar(ev) { var t = ev.target; if (t && t.classList && t.classList.contains('kapital')) { t.value = String(t.value || '').toUpperCase(); ketik({ target: t }); } } /* kapital saat keluar kolom, bukan tiap ketikan */
  function lupakan() { selesai = null; if (el) { try { el.remove(); } catch (e) { /* */ } el = null; } D = null; ISI = null; T = null; V = null; VF = { nama: '', cek: null, kirim: false, galat: '', yakin: '' }; }

  /** Pilihan dropdown vendor untuk form Data karyawan. dari = OPSI / DOPSI (server), D = daftar orang (cadangan kalau server lama). Nilai lama yang sama orangnya tidak jadi pilihan dobel. */
  function pilihan(dari, Dk, nilai) {
    var L = [], k = {}, kv = function (v) { return kunci(v).replace(/^PT(?=..)/, '').replace(/^LPBJ$/, 'LBPJ'); }, tambah = function (v) { var x = kv(v); if (x && !k[x]) { k[x] = 1; L.push(v); } };
    if (nilai) tambah(nilai);
    var S = (dari && dari.vendor && dari.vendor.length) ? dari.vendor : ['PT.WHL'].concat(((Dk && Dk.orang) || []).map(function (p) { return p.perusahaan || ''; }));
    S.forEach(tambah); var iW = L.map(kv).indexOf('WHL'); if (iW > 0) L.unshift(L.splice(iW, 1)[0]);
    return L;
  }

  window.WHL_REKDRV = { tombol: tombol, buka: buka, bukaVendor: bukaVendor, kembali: kembali, lupakan: lupakan, pilihan: pilihan, _uji: { urai: urai } };
})();
