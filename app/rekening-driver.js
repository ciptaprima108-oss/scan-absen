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
  var API = window.WHL_API, R = window.WHL_RASA || {};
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
    s.textContent = '.rkdBrs{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:var(--panel);border:1px solid var(--garis);border-radius:14px;padding:11px 12px;margin-bottom:8px;color:var(--teks);min-height:58px;box-sizing:border-box}'
      + '.rkdBrs .i{flex:1;min-width:0}.rkdBrs .n{font-weight:900;font-size:14.5px;line-height:1.25;display:block}.rkdBrs .k{display:block;font-size:12px;color:var(--redup);font-weight:700;margin-top:2px;line-height:1.4}.rkdBrs .a{flex:none;font-size:13px;font-weight:900;color:var(--utama)}'
      + '.rkdBrs .a.rd{color:var(--redup)}.rkdBrs input{width:24px;height:24px;flex:none}.rkdAng{font-size:30px;font-weight:900;letter-spacing:2px;text-align:center;margin:10px 0 4px;font-family:Consolas,"Roboto Mono",monospace}'
      + '.rkdKtk{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:14px;margin-bottom:10px;font-size:14px;line-height:1.5}.rkdKtk ol{margin:6px 0 0 20px;padding:0}.rkdKtk ol li{margin:3px 0}.rkdDua{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.rkdDua button{min-height:50px;margin:0;font-size:15px}'
      + '.rkdTmp{width:100%;box-sizing:border-box;min-height:150px;font-size:14px!important;font-family:Consolas,"Roboto Mono",monospace;white-space:pre;overflow:auto}.rkdSem{opacity:.6}';
    document.head.appendChild(s);
  }
  function lapis() {
    if (el && !document.body.contains(el)) el = null;
    if (!el) {
      gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis kryLapis rkdLapis'; document.body.appendChild(el);
      requestAnimationFrame(function () { if (el) el.classList.add('tampil'); });
      el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ubah); el.addEventListener('focusout', keluar, true);
    }
    var g = el.querySelector('.ksnIsi'), y = g && el._l === layar ? g.scrollTop : 0; el._l = layar;
    var J = { rek: ['Data karyawan', 'Rekening driver PT WHL'], isi: ['Rekening driver', ISI ? ISI.p.nama : ''], tempel: ['Rekening driver', 'Tempel dari Excel'], vendor: ['Khusus Reza · Fanza · Rike', 'Daftar vendor'] }[layar];
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-r="kembali" aria-label="Kembali">‹</button><div class="nm">' + esc(J[0]) + '<b>' + esc(J[1]) + '</b></div></div><div class="ksnIsi">' + (layar === 'rek' ? hRek() : layar === 'isi' ? hIsi() : layar === 'tempel' ? hTempel() : hVendor()) + '</div>';
    var g2 = el.querySelector('.ksnIsi'); if (g2) g2.scrollTop = y;
  }
  function tutup() { if (!el) return; var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); D = null; ISI = null; T = null; V = null; VF = { nama: '', cek: null, kirim: false, galat: '', yakin: '' }; if (selesai) { var f = selesai; selesai = null; f(); } }
  function kembali() {
    if (!el) return false;
    if (layar === 'isi') { if (ISI && ISI.langkah === 2 && !ISI.kirim) ISI.langkah = 1; else { ISI = null; layar = 'rek'; } lapis(); return true; }
    if (layar === 'tempel') { if (T && T.hasil && !T.beres && !T.kirim) { T.hasil = null; } else { T = null; layar = 'rek'; muat(); } lapis(); return true; }
    if (layar === 'vendor' && VF.cek && !VF.kirim) { VF.cek = null; lapis(); return true; }
    tutup(); return true;
  }
  function habis(h) { if (h && h.login === false && CTX && CTX.sesiHabis) CTX.sesiHabis(); }
  function muatKosong(teks, aksi) { return memuat ? '<div class="kbKosong"><span class="putar"></span> Memuat…</div>' : '<div class="kbKosong">' + esc(galat || teks) + '<br><br><button type="button" class="tUtama" data-r="' + aksi + '">Coba lagi</button></div>'; }

  /* ---------- 1. REKENING ---------- */
  function buka(ctx, sesudah) { CTX = ctx || CTX; selesai = sesudah || null; layar = 'rek'; F = { tab: 'belum', cari: '' }; lapis(); muat(); }
  function muat() {
    var s = ++urut; memuat = true; galat = ''; if (el) lapis();
    panggil('pusatRekening', 'daftar').then(function (h) { if (s !== urut) return; memuat = false; if (h && h.ok) D = h; else { galat = (h && h.pesan) || 'Belum bisa dimuat.'; habis(h); } if (el) lapis(); })
      .catch(function (e) { if (s !== urut) return; memuat = false; galat = (e && e.message) || 'Sinyal putus.'; if (el) lapis(); });
  }
  function hDaftar() {
    var q = F.cari.trim().toUpperCase(), L = D.orang.filter(function (p) { return (F.tab === 'belum' ? !p.rek : !!p.rek) && (!q || [p.nama, p.id, p.lambung].join(' ').toUpperCase().indexOf(q) >= 0); });
    if (!L.length) return '<div class="kbKosong">' + (q ? 'Tidak ada yang cocok.' : F.tab === 'belum' ? 'Semua driver PT WHL sudah punya rekening.' : 'Belum ada rekening yang terisi.') + '</div>';
    return L.map(function (p) { return '<button type="button" class="rkdBrs' + (p.non ? ' rkdSem' : '') + '" data-r="isi:' + esc(p.id) + '"><span class="i"><span class="n">' + esc(p.nama) + '</span><span class="k">' + esc(p.id + (p.lambung ? ' · ' + p.lambung : '') + (p.non ? ' · NONAKTIF' : '')) + (p.rek ? '<br>BCA ' + esc(p.rek) + (p.atas ? ' · a.n. ' + esc(p.atas) : '') : '') + '</span></span><span class="a">' + (p.rek ? 'Ganti' : 'Isi') + ' ›</span></button>'; }).join('');
  }
  function hRek() {
    if (!D) return muatKosong('Belum termuat.', 'muat');
    var b = D.orang.filter(function (p) { return !p.rek; }).length, persen = D.aktif ? Math.round(100 * D.ada / D.aktif) : 0;
    return '<div class="kbProg"><small>Driver aktif yang sudah punya rekening</small><div><b class="ag">' + D.ada + '/' + D.aktif + '</b> <small>(' + persen + '%)</small></div><div class="bar"><i style="width:' + persen + '%"></i></div><div class="ket">Dipakai Input DO untuk bayar gaji. Driver vendor tidak ada di sini.</div></div>'
      + '<button type="button" class="tUtama kbBaru" data-r="tempel">📋 Tempel dari Excel</button>'
      + '<div class="kbSeg"><button type="button" data-r="tab:belum" class="' + (F.tab === 'belum' ? 'on' : '') + '">Belum ada rekening · ' + b + '</button><button type="button" data-r="tab:ada" class="' + (F.tab === 'ada' ? 'on' : '') + '">Sudah ada · ' + (D.orang.length - b) + '</button></div>'
      + '<div class="kbCari"><input id="rkdCari" class="isian" type="search" placeholder="Cari nama, ID, lambung…" value="' + esc(F.cari) + '" autocomplete="off"></div><div id="rkdDaftar">' + hDaftar() + '</div>';
  }
  function hIsi() {
    var p = ISI.p, n = ISI.rek.replace(/\D/g, ''), h = '<div class="kbF">';
    if (ISI.langkah === 1) {
      h += '<div class="kbIdBaru"><b>' + esc(p.nama) + '</b><br>' + esc(p.id + (p.lambung ? ' · ' + p.lambung : '')) + (p.rek ? '<br>Rekening sekarang: BCA ' + esc(p.rek) + (p.atas ? ' a.n. ' + esc(p.atas) : '') : '') + '</div>'
        + '<label>Bank</label><input class="isian" type="text" value="BCA" disabled>'
        + '<label for="rkdRek">No rekening BCA (10 angka) <span class="wajib">*</span></label><input id="rkdRek" class="isian" type="text" inputmode="numeric" maxlength="16" autocomplete="off" value="' + esc(ISI.rek) + '">'
        + '<label for="rkdAtas">Nama pemilik rekening</label><input id="rkdAtas" class="isian kapital" type="text" maxlength="60" autocomplete="off" value="' + esc(ISI.atas) + '">'
        + (ISI.galat ? '<div class="kbGalat">' + esc(ISI.galat) + '</div>' : '') + '<div class="kbSimpan"><button type="button" class="tUtama" data-r="lanjut" style="margin:0">Lanjut, cek ulang</button></div>';
    } else {
      h += '<div class="rkdKtk">Cocokkan dengan buku rekening / ATM:<div class="rkdAng">' + esc(pisah(n)) + '</div><div style="text-align:center">BCA a.n. <b>' + esc(ISI.atas) + '</b></div><div class="kbRow" style="margin-top:10px"><span>Driver</span><b>' + esc(p.nama) + ' · ' + esc(p.id) + '</b></div>' + (p.rek ? '<div class="kbRow"><span>Rekening lama</span><b>' + esc(p.rek) + '</b></div>' : '') + '</div>'
        + (ISI.perlu ? '<div class="kbKurang">' + esc(ISI.perlu) + '</div><label class="kbCent"><input type="checkbox" id="rkdSetuju"' + (ISI.setuju ? ' checked' : '') + '> Ya, pakai rekening ini</label>' : '')
        + (ISI.galat ? '<div class="kbGalat">' + esc(ISI.galat) + '</div>' : '')
        + '<div class="rkdDua"><button type="button" class="kbBtn2" data-r="kembali"' + (ISI.kirim ? ' disabled' : '') + '>Ubah</button><button type="button" class="tUtama" data-r="simpan"' + (ISI.kirim || (ISI.perlu && !ISI.setuju) ? ' disabled' : '') + '>' + (ISI.kirim ? 'Menyimpan…' : 'Benar, simpan') + '</button></div>';
    }
    return h + '</div>';
  }
  function cekNomor(t) { var n = String(t || '').replace(/[\s.\-]/g, ''); if (!n) return 'No rekening belum diisi.'; if (!/^\d+$/.test(n)) return 'No rekening cuma boleh angka.'; return n.length === 10 ? '' : 'No rekening BCA harus 10 angka (sekarang ' + n.length + '). Nol di depan ikut ditulis.'; }
  function simpan() {
    var I = ISI; if (!I || I.kirim) return; I.kirim = true; I.galat = ''; lapis();
    panggil('pusatRekening', 'simpan', { id: I.p.id, noRek: I.rek.replace(/\D/g, ''), namaRek: I.atas, setuju: !!I.setuju, lama: I.lama || '' }).then(function (h) {
      I.kirim = false;
      if (h && h.ok) { if (R.bunyi) R.bunyi('sukses'); roti(h.pesan); ISI = null; layar = 'rek'; D.orang.forEach(function (p) { if (p.id === h.id) { if (!p.rek && !p.non) D.ada++; p.rek = h.rek; p.atas = h.atas; } }); if (el) lapis(); return; }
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
  function hTempel() {
    if (!T.hasil) return '<div class="rkdKtk"><b>Cara menempel</b><ol><li>Buka file Excel rekening, tab <b>SIAP TEMPEL</b>.</li><li>Blok semua barisnya termasuk judul kolom, lalu salin.</li><li>Tempel di kotak ini, tekan <b>Periksa</b>.</li></ol></div>'
      + '<textarea id="rkdTeks" class="isian rkdTmp" placeholder="NIK   Nama   Bank   No Rekening   Nama Rekening" spellcheck="false" autocomplete="off">' + esc(T.teks) + '</textarea>'
      + (T.galat ? '<div class="kbGalat">' + esc(T.galat) + '</div>' : '') + '<div class="kbSimpan"><button type="button" class="tUtama" data-r="periksa" style="margin:0"' + (T.kirim ? ' disabled' : '') + '>' + (T.kirim ? 'Memeriksa…' : 'Periksa (belum menyimpan)') + '</button></div>';
    var n = { SIAP: 0, CENTANG: 0 }, h = '';
    KEL.forEach(function (k) {
      var L = T.hasil.filter(function (b) { return k[2].indexOf(b.status) >= 0; }); n[k[0]] = L.length; if (!L.length) return;
      h += '<div class="kbH2">' + k[1] + ' · ' + L.length + '</div>' + L.map(function (b) {
        var isi = '<span class="i"><span class="n">' + esc(b.nama || '(tanpa nama)') + '</span><span class="k">' + esc(b.nik || 'tanpa NIK') + (b.baru ? ' · BCA ' + esc(b.baru) + (b.atas ? ' a.n. ' + esc(b.atas) : '') : '') + (b.status === 'BARU' || b.status === 'TERSIMPAN' ? '' : '<br>' + esc(b.pesan)) + '</span></span><span class="a rd">' + esc(CAP[b.status] || b.status) + '</span>';
        return b.centang && !T.beres ? '<label class="rkdBrs"><input type="checkbox" data-c="' + esc(b.nik) + '"' + (b.nik in T.setuju ? ' checked' : '') + '>' + isi + '</label>' : '<div class="rkdBrs">' + isi + '</div>';
      }).join('');
    });
    var jml = n.SIAP + Object.keys(T.setuju).length;
    return '<div class="rkdKtk">' + (T.beres ? '<b>' + esc(T.beres) + '</b>' : '<b>Belum ada yang disimpan.</b> Cek daftar di bawah. Yang sudah punya rekening berbeda tidak diganti kecuali kamu centang.') + '</div>' + h + (T.galat ? '<div class="kbGalat">' + esc(T.galat) + '</div>' : '')
      + '<div class="kbSimpan"><button type="button" class="tUtama" data-r="' + (T.beres ? 'kembali' : 'kirimTempel') + '" style="margin:0"' + (T.kirim || (!T.beres && !jml) ? ' disabled' : '') + '>' + (T.beres ? 'Selesai' : T.kirim ? 'Menyimpan…' : 'Simpan ' + jml + ' rekening') + '</button></div>';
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
    var h = V.basi ? '<div class="kbKurang">Sheet vendor sedang tidak terbaca. Ini daftar terakhir yang tersimpan.</div>' : '';
    if (VF.cek) h += '<div class="rkdKtk">Tambah vendor ini?<div class="rkdAng" style="letter-spacing:0;font-family:inherit;font-size:24px">' + esc(VF.cek.nama) + '</div>' + (VF.cek.mirip.length ? '<div class="kbKurang" style="margin:8px 0 0">Mirip dengan yang sudah ada: <b>' + esc(VF.cek.mirip.join(', ')) + '</b>. Pastikan bukan salah ketik.</div>' : '') + '<div class="rkdDua"><button type="button" class="kbBtn2" data-r="vBatal"' + (VF.kirim ? ' disabled' : '') + '>Batal</button><button type="button" class="tUtama" data-r="vYa"' + (VF.kirim ? ' disabled' : '') + '>' + (VF.kirim ? 'Menyimpan…' : 'Ya, tambah') + '</button></div></div>';
    else h += '<div class="rkdKtk kbF"><label for="rkdVendor" style="margin-top:0">Vendor baru (tanpa PT)</label><input id="rkdVendor" class="isian kapital" type="text" maxlength="40" autocomplete="off" value="' + esc(VF.nama) + '"><button type="button" class="tUtama" data-r="vTambah" style="min-height:50px;margin-top:10px"' + (VF.kirim ? ' disabled' : '') + '>' + (VF.kirim ? 'Memeriksa…' : 'Tambah') + '</button></div>';
    if (VF.galat) h += '<div class="kbGalat" style="margin:0 0 10px">' + esc(VF.galat) + '</div>';
    return h + '<div class="kbH2">Muncul di form & App · ' + V.aktif.length + '</div>' + V.vendor.slice().sort(function (a, b) { return a.sembunyi === b.sembunyi ? 0 : a.sembunyi ? 1 : -1; }).map(function (v) {
      var y = VF.yakin === v.nama;
      return '<div class="rkdBrs' + (v.sembunyi ? ' rkdSem' : '') + '"><span class="i"><span class="n">' + esc(v.nama) + '</span><span class="k">' + esc(v.sembunyi ? 'Disembunyikan' + (v.ubahOleh ? ' ' + v.ubahOleh + ' · ' + v.ubah : '') : v.oleh ? v.oleh + ' · ' + v.kapan : 'Bawaan form') + '</span></span><button type="button" class="kbBtn2" style="flex:none" data-r="' + (v.sembunyi ? 'vTampil:' : 'vSembunyi:') + esc(v.nama) + '"' + (VF.kirim ? ' disabled' : '') + '>' + (v.sembunyi ? 'Tampilkan' : y ? 'Yakin? Ketuk lagi' : 'Sembunyikan') + '</button></div>';
    }).join('');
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
    else if (n === 'tab') { F.tab = v; lapis(); }
    else if (n === 'isi') { var p = D && D.orang.filter(function (x) { return x.id === v; })[0]; if (p) { ISI = { p: p, rek: '', atas: p.atas || p.nama, langkah: 1, galat: '' }; layar = 'isi'; lapis(); } }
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
