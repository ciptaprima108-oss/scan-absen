/* WHL App — POIN WHL (tahap 6 rancangan Upgrade\app-beranda-poin-16nov §6–§7; server Armand app-tahap36-17nov PusatPoin.gs). Andro tim C, 17 Nov 2026.
 * Gaya "tiket mainan mall": 1 poin = Rp 100 NILAI HADIAH (bukan uang). Tidak bisa dicairkan / ditransfer / dijual. Hangus 6 bulan sejak didapat.
 * Layar: Poin saya (saldo + batas harian + "X poin hangus tgl …" + riwayat + tukar saya + foto serah terima),
 *        Katalog 7 hadiah + ajukan tukar (HANYA Selasa & Jumat; hari lain tombol mati + "berikutnya …"),
 *        ACC tukar (Fanza / Reza / Puput / Rike, salah satu cukup) -> Siap ambil -> Selesai WAJIB foto (📷 Kamera / 🖼️ Galeri),
 *        Rekap tukar admin (saring bulan / status / nama) + Excel dibuat di HP + PDF server (foto tertanam) dibuka di app (WHL_BERKAS.buka).
 * Semua fitur disembunyikan kalau pusatPing belum memuat fungsinya. Server menjawab {aktif:false} = fitur belum dibuka -> menu disembunyikan.
 * gaya-a-poin-15des (Vanesa 15 Des; gaya A "Brankas biru"): Poin saya, Katalog, ACC, Rekap, ganti gambar, dan lihat foto memakai pustaka whl3d.js. Panggilan server, aturan, dan angka TIDAK berubah.
 * Poin dihitung SERVER (POIN_LOG); app cuma menampilkan & mengajukan.
 */
(function () {
  'use strict';
  var API = window.WHL_API, W = window.WHL_3D, R = window.WHL_RASA, Simpan = API.Simpan;

  /* ---------- ikon 3D tambahan (gaya ilus3d.js, kode dari rancangan.html) — WHL_ILUS dibungkus, ikon lama tidak berubah ---------- */
  var WARNA = { b: ['#7CC0FF', '#1E88E5', '#1257B3'], bt: ['#4F8FE8', '#1650A8', '#0B2F6B'], w: ['#FFFFFF', '#EEF5FF', '#CFE0F7'], y: ['#FFE58A', '#FFC530', '#E99A00'], o: ['#FFB27A', '#FF7A33', '#D9480F'],
    r: ['#FF9A9A', '#F2484D', '#B71C2C'], t: ['#8DF0E4', '#20C3B4', '#0B8A80'], g: ['#7D8AA3', '#4A5872', '#2B3448'], u: ['#C9B8FF', '#7A5CF0', '#4B2FB8'] };
  function defs(u) {
    var h = '<defs>';
    Object.keys(WARNA).forEach(function (k) { var c = WARNA[k]; h += '<linearGradient id="' + u + k + '" x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="0.55" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></linearGradient>'; });
    h += '<radialGradient id="' + u + 'kil" cx="0.3" cy="0.22" r="0.6"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>';
    h += '<filter id="' + u + 'bay" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter>';
    h += '<filter id="' + u + 'jatuh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.4" flood-color="#0B2F6B" flood-opacity=".28"/></filter>';
    return h + '</defs>';
  }
  function kilau(x, y) { return '<path d="M' + x + ' ' + (y - 4) + 'l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill="#fff"/>'; }
  var TIKET = 'M6 24a4 4 0 0 1 4-4h42a4 4 0 0 1 4 4v6a5.5 5.5 0 0 0 0 11v6a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4v-6a5.5 5.5 0 0 0 0-11z';
  var BC = {
    poin: function (F, K) { return '<g transform="rotate(10 34 30)"><path d="M10 16a4 4 0 0 1 4-4h38a4 4 0 0 1 4 4v5a5 5 0 0 0 0 10v5a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4v-5a5 5 0 0 0 0-10z" fill="' + F('y') + '"/></g>'
      + '<g transform="rotate(-12 32 34)"><path d="' + TIKET + '" fill="' + F('o') + '"/><path d="' + TIKET + '" fill="' + K + '"/>'
      + '<path d="M42 22v28" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="3 3"/><path d="M24 26l3 6.2 6.8.9-5 4.7 1.3 6.8-6.1-3.3-6.1 3.3 1.3-6.8-5-4.7 6.8-.9z" fill="#fff"/></g>' + kilau(55, 10); },
    peringkat: function (F, K) { return '<rect x="22" y="26" width="20" height="30" rx="4" fill="' + F('y') + '"/><rect x="22" y="26" width="20" height="30" rx="4" fill="' + K + '"/><rect x="4" y="36" width="18" height="20" rx="4" fill="' + F('b') + '"/><rect x="42" y="42" width="18" height="14" rx="4" fill="' + F('o') + '"/>'
      + '<text x="32" y="46" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="14" fill="#9a5b00">1</text><text x="13" y="51" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="11" fill="#fff">2</text><text x="51" y="53" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="10" fill="#fff">3</text>'
      + '<path d="M22 20l3-11 7 6 7-6 3 11z" fill="' + F('y') + '"/><path d="M22 20l3-11 7 6 7-6 3 11z" fill="' + K + '"/><circle cx="25" cy="8" r="2.4" fill="' + F('r') + '"/><circle cx="39" cy="8" r="2.4" fill="' + F('r') + '"/>' + kilau(54, 26); },
    hadiah: function (F, K) { return '<rect x="8" y="26" width="48" height="30" rx="6" fill="' + F('r') + '"/><rect x="8" y="26" width="48" height="30" rx="6" fill="' + K + '"/><rect x="5" y="18" width="54" height="12" rx="5" fill="' + F('r') + '"/>'
      + '<rect x="28" y="18" width="8" height="38" fill="' + F('y') + '"/><path d="M32 18c-6-12-18-10-14-2 2 3 8 3 14 2zM32 18c6-12 18-10 14-2-2 3-8 3-14 2z" fill="' + F('y') + '"/>' + kilau(52, 10); },
    tukarAcc: function (F, K) { return '<rect x="6" y="24" width="40" height="28" rx="6" fill="' + F('o') + '"/><rect x="6" y="24" width="40" height="28" rx="6" fill="' + K + '"/><rect x="3" y="17" width="46" height="11" rx="5" fill="' + F('o') + '"/>'
      + '<rect x="22" y="17" width="8" height="35" fill="' + F('y') + '"/><path d="M26 17c-5-10-15-8-12-2 2 3 7 3 12 2zM26 17c5-10 15-8 12-2-2 3-7 3-12 2z" fill="' + F('y') + '"/>'
      + '<circle cx="47" cy="45" r="13" fill="' + F('t') + '"/><circle cx="47" cy="45" r="13" fill="' + K + '"/><path d="M41 45l4 4 8-8.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>'; },
    rekapTukar: function (F, K) { return '<rect x="8" y="6" width="40" height="52" rx="7" fill="' + F('w') + '"/><rect x="8" y="6" width="40" height="52" rx="7" fill="' + K + '"/><rect x="8" y="6" width="40" height="11" rx="5" fill="' + F('t') + '"/>'
      + '<g stroke="#B9D3F3" stroke-width="2"><path d="M14 25h28M14 33h28M14 41h28M24 20v28M34 20v28"/></g><rect x="15" y="27" width="7" height="4" rx="1" fill="' + F('y') + '"/>'
      + '<g transform="translate(34 32)"><path d="M2 12a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v3a3 3 0 0 0 0 6v3a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-3a3 3 0 0 0 0-6z" fill="' + F('o') + '"/><path d="M15 12l1.6 3.4 3.6.4-2.7 2.5.7 3.6-3.2-1.8-3.2 1.8.7-3.6-2.7-2.5 3.6-.4z" fill="#fff"/></g>'; },
    pulsa: function (F, K) { return '<rect x="16" y="5" width="30" height="54" rx="8" fill="' + F('bt') + '"/><rect x="19.5" y="11" width="23" height="40" rx="4" fill="' + F('b') + '"/><rect x="16" y="5" width="30" height="54" rx="8" fill="' + K + '"/><g fill="#fff"><rect x="23" y="36" width="4" height="8" rx="1.5"/><rect x="29" y="30" width="4" height="14" rx="1.5"/><rect x="35" y="23" width="4" height="21" rx="1.5"/></g>'; },
    lanyard: function (F, K) { return '<path d="M14 4l18 24 18-24" fill="none" stroke="' + F('b') + '" stroke-width="7" stroke-linejoin="round"/><circle cx="32" cy="29" r="4" fill="' + F('g') + '"/>'
      + '<rect x="15" y="32" width="34" height="28" rx="6" fill="' + F('w') + '"/><rect x="15" y="32" width="34" height="28" rx="6" fill="' + K + '"/><rect x="15" y="32" width="34" height="8" rx="4" fill="' + F('o') + '"/><text x="32" y="38.5" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="6" fill="#fff">KIMPER</text>'
      + '<circle cx="24" cy="49" r="5" fill="' + F('y') + '"/><path d="M32 46h11M32 52h8" stroke="#9CC3F2" stroke-width="2.6" stroke-linecap="round"/>'; },
    paketData: function (F, K) { return '<rect x="16" y="5" width="30" height="54" rx="8" fill="' + F('bt') + '"/><rect x="19.5" y="11" width="23" height="40" rx="4" fill="' + F('t') + '"/><rect x="16" y="5" width="30" height="54" rx="8" fill="' + K + '"/>'
      + '<path d="M24 28a10 10 0 0 1 14 0M27 32a5 5 0 0 1 8 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="31" cy="36" r="2.2" fill="#fff"/><text x="31" y="47" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="8" fill="#fff">5GB</text>'; },
    payung: function (F, K) { return '<path d="M6 32a26 24 0 0 1 52 0q-4.3-4-8.7 0-4.3-4-8.6 0-4.4-4-8.7 0-4.3-4-8.7 0-4.3-4-8.6 0-4.4-4-8.7 0z" fill="' + F('r') + '"/><path d="M6 32a26 24 0 0 1 52 0q-4.3-4-8.7 0-4.3-4-8.6 0-4.4-4-8.7 0-4.3-4-8.7 0-4.3-4-8.6 0-4.4-4-8.7 0z" fill="' + K + '"/>'
      + '<path d="M32 8v2M23 12q4 8 9 20M41 12q-4 8-9 20" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/><path d="M32 30v20a5 5 0 0 1-10 0" fill="none" stroke="' + F('g') + '" stroke-width="4" stroke-linecap="round"/>'; },
    tumbler: function (F, K) { return '<rect x="20" y="4" width="24" height="9" rx="3" fill="' + F('bt') + '"/><path d="M18 12h28l-3 44a5 5 0 0 1-5 4H26a5 5 0 0 1-5-4z" fill="' + F('t') + '"/><path d="M18 12h28l-3 44a5 5 0 0 1-5 4H26a5 5 0 0 1-5-4z" fill="' + K + '"/>'
      + '<rect x="20" y="28" width="24" height="12" fill="#fff" opacity=".9"/><text x="32" y="37.5" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="9" fill="#0B8A80">WHL</text>'; },
    kaos: function (F, K) { return '<path d="M22 8l-16 9 6 12 6-3v30h28V26l6 3 6-12-16-9a10 6 0 0 1-20 0z" fill="' + F('r') + '"/><path d="M22 8l-16 9 6 12 6-3v30h28V26l6 3 6-12-16-9a10 6 0 0 1-20 0z" fill="' + K + '"/><text x="32" y="38" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="10" fill="#fff">WHL</text>'; },
    powerbank: function (F, K) { return '<rect x="14" y="6" width="36" height="52" rx="9" fill="' + F('g') + '"/><rect x="14" y="6" width="36" height="52" rx="9" fill="' + K + '"/><rect x="26" y="2" width="12" height="6" rx="2" fill="' + F('g') + '"/>'
      + '<g fill="' + F('t') + '"><rect x="20" y="40" width="24" height="7" rx="2"/><rect x="20" y="31" width="24" height="7" rx="2"/><rect x="20" y="22" width="24" height="7" rx="2" opacity=".4"/></g><path d="M35 10l-8 11h6l-3 9 9-12h-6l3-8z" fill="' + F('y') + '"/>'; }
  };
  var nIk = 0;
  function ilusC(nama) {
    var u = 'ic' + (++nIk) + '_', F = function (x) { return 'url(#' + u + x + ')'; }, K = 'url(#' + u + 'kil)';
    return '<svg class="ilus ilus3d" viewBox="0 0 64 64" aria-hidden="true">' + defs(u) + '<ellipse cx="32" cy="59" rx="19" ry="3.2" fill="#0B2F6B" opacity=".16" filter="url(#' + u + 'bay)"/><g filter="url(#' + u + 'jatuh)">' + BC[nama](F, K) + '</g></svg>';
  }
  (function () { var asli = window.WHL_ILUS; if (typeof asli !== 'function' || asli._poin) return; var bungkus = function (n) { return BC[n] ? ilusC(n) : asli(n); }; bungkus._poin = true; window.WHL_ILUS = bungkus; })();
  function ILUS(n) { return (window.WHL_ILUS || ilusC)(n); }
  /** ikon hadiah dari nama barang katalog (ID barang ditentukan server/sheet KATALOG) */
  function ikonBarang(nama) { var s = String(nama || '').toLowerCase(); return /pulsa/.test(s) ? 'pulsa' : /lanyard|kimper/.test(s) ? 'lanyard' : /data|kuota|gb/.test(s) ? 'paketData' : /payung/.test(s) ? 'payung' : /tumbler|botol/.test(s) ? 'tumbler' : /kaos|baju/.test(s) ? 'kaos' : /power ?bank/.test(s) ? 'powerbank' : 'hadiah'; }

  /* ---------- alat kecil ---------- */
  var CTX = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ang(n) { var v = Number(n); return isFinite(v) ? v.toLocaleString('id-ID') : '–'; }
  function rp(n) { return 'Rp ' + (Number(n) || 0).toLocaleString('id-ID'); }
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  function waktu(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/); if (!m) return esc(t || ''); return (+m[3]) + ' ' + BLN[+m[2] - 1] + (m[4] ? ' ' + m[4] + '.' + m[5] : ''); }
  function tglPanjang(ymd) { var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return esc(ymd || ''); var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return HARI[d.getUTCDay()] + ' ' + (+m[3]) + ' ' + BLN[+m[2] - 1] + ' ' + m[1]; }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function punya(fn) { return API.Pusat.asli() && API.Pusat.punya(fn); }
  function akun() { var S = sesi(); return String((S && (S.idProfil || S.idKetik)) || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function panggil(fn, args, ms) { var S = sesi(); if (!S || !S.tokenPusat) return Promise.reject(new Error('Belum masuk.')); return API.Pusat.panggil(fn, [S.tokenPusat].concat(args || []), ms || 30000); }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function habis(h) { if (h && h.login === false) { tutupSemua(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return true; } return false; }
  function sekarangWib() { return new Date(Date.now() + (7 * 60 + new Date().getTimezoneOffset()) * 60000); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  /* Hari tukar SELALU dari server (bukaTukar.hari/label; admin bisa mengubahnya lewat Properti POIN_HARI_TUKAR — kontrak C2 v2).
     LABEL_HARI = label terakhir dari server (disimpan di HP) untuk teks di layar yang tidak membawa bukaTukar. */
  var LABEL_HARI = ''; try { LABEL_HARI = localStorage.getItem('whlPoinHariTukar') || ''; } catch (e) { /* */ }
  function labelHari() { return LABEL_HARI || 'hari tukar'; }
  /** info hari tukar dari server. Server lama tanpa bukaTukar = dianggap buka (server tetap yang menolak). */
  function infoTukar(B) {
    if (B && typeof B.hariIni === 'boolean') {
      if (B.label && B.label !== LABEL_HARI) { LABEL_HARI = B.label; try { localStorage.setItem('whlPoinHariTukar', B.label); } catch (e) { /* */ } }
      return { hariIni: B.hariIni, label: B.label || labelHari(), berikut: B.berikut || '', pesan: B.pesan || '' };
    }
    return { hariIni: true, label: labelHari(), berikut: '', pesan: '' };
  }
  function pesanTutup(I) { return 'Tukar poin dibuka tiap ' + I.label + (I.berikut ? ', berikutnya ' + I.berikut : '') + '.'; }
  var ST = { DIAJUKAN: ['', 'Nunggu ACC'], SIAP_AMBIL: ['biru', 'Siap ambil di kantor WHL'], SELESAI: ['hijau', 'Selesai'], DITOLAK: ['merah', 'Ditolak · poin kembali'], DIBATALKAN: ['abu', 'Dibatalkan · poin kembali'] };
  /* v3.36 (Reza 17 Nov malam): pengurang poin NYALA untuk staf & driver. Baris minus di riwayat = merah + alasan (catatan) + tanggal + 'Pengurang final'.
     Pengurang baru ditulis server SESUDAH masa sanggah 48 jam habis (QA Bugi #5), jadi masa sanggah + tombol Sanggah hanya di kartu 'Akan dikurangi' (poin-staf.js).
     Sanggah = lewat orang (izin di Kehadiran / admin); tombol kartu membuka Forum. */
  /* poin-pengurang-jelas-27nov: baris pengurang menjelaskan dirinya sendiri (teks dari server, field jelas). Judul pendek, ketuk = rincian. Tanpa field jelas = tampilan lama. */
  function jelasGaya() { if (document.getElementById('pnJlGaya')) return; var st = document.createElement('style'); st.id = 'pnJlGaya';
    st.textContent = '.pnJl{display:block;border-top:1px solid var(--w3-gr)}.w3-kotak>.pnJl:first-child,h3+.pnJl{border-top:0}.pnJl>summary{list-style:none;cursor:pointer;border-top:0!important}.pnJl>summary::-webkit-details-marker{display:none}'
      + '.pnJl>summary small i{font-style:normal;color:var(--w3-tt);font-weight:700}.pnJl[open]>summary small i{display:none}.pnJlIsi{margin:0 0 14px;padding:14px 16px;border-radius:16px;background:var(--w3-gr);font-size:14px;line-height:1.5}'
      + '.pnJlIsi p{margin:0 0 10px}.pnJlIsi p:last-child{margin-bottom:0}.pnJlIsi p b{display:block;font-size:13px;color:var(--w3-rd);margin-bottom:1px}.pnJlIsi p.rd{color:var(--w3-rd);font-size:13px}';
    document.head.appendChild(st); }
  function jelasIsi(j) { var bar = function (jd, t) { return t ? '<p><b>' + jd + '</b>' + esc(t) + '</p>' : ''; };
    return '<div class="pnJlIsi">' + bar('Apa yang terjadi', j.apa) + (j.kurangRujukan ? '<p class="rd">' + esc(j.kurangRujukan) + '</p>' : '') + bar('Kenapa dikurangi', j.kenapa) + bar('Kena batas', j.batas) + bar('Sanggah', j.status) + (j.dicatat ? '<p class="rd">' + esc(j.dicatat) + '</p>' : '') + '</div>'; }
  function barisJelas(x) { jelasGaya(); var j = x.jelas, p = Math.abs(Number(x.poin) || 0);
    return '<details class="pnJl"><summary class="pwB">' + '<span class="pwN min">−' + ang(p) + '</span>' + '<span class="tx"><b>' + esc(j.judul || x.label || x.sumber) + '</b><small>Kejadian ' + waktu(x.hari) + (j.batas ? ' · kena batas' : '') + ' · sudah final <i>· ketuk untuk rincian</i></small></span></summary>' + jelasIsi(j) + '</details>'; }
  function akanJelas(x) { jelasGaya(); var j = x.jelas, p = Math.abs(Number(x.poin) || 0);
    return '<details class="pnJl"><summary class="pwB">' + '<span class="pwN min">−' + ang(p) + '</span>' + '<span class="tx"><b>' + esc(j.judul || x.label || '') + '</b><small>Kejadian ' + waktu(x.hari || x.tgl) + ' · ' + (x.sanggahSampai ? 'bisa disanggah sampai ' + esc(x.sanggahSampai) : 'belum dipotong') + ' <i>· ketuk untuk rincian</i></small></span></summary>' + jelasIsi(j) + '</details>'; }
  window.WHL_POIN_JELAS = { baris: barisJelas, akan: akanJelas };
  function bisaSanggah(x, p) {
    if (!(p < 0) || x.sumber === 'TUKAR' || x.sumber === 'CABUT') return '';
    return '<small class="pwMrh">Pengurang final (masa sanggah sudah lewat)</small>';
  }
  function sanggah() {
    roti('Tulis sanggahanmu ke admin di Forum: tanggal, jenis pengurang, alasan + bukti (izin/foto).');
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-ke', 'forum'); b.style.display = 'none'; document.body.appendChild(b); try { b.click(); } finally { b.remove(); }
  }
  function lencanaSt(s) { var w = ST[s] || ['abu', s || '-']; return W.lencana(w[1], w[0] + ' pwSt'); }
  function alur(s) {
    var L = ['Diajukan', 'Nunggu ACC', 'Siap ambil', 'Selesai + foto'], k = s === 'DIAJUKAN' ? 1 : s === 'SIAP_AMBIL' ? 2 : s === 'SELESAI' ? 4 : -1;
    if (k < 0) return '';
    return '<div class="pwAlur">' + W.tahap(L, k) + '</div>';
  }

  function gaya() {
    if (document.getElementById('pnGaya')) return; var st = document.createElement('style'); st.id = 'pnGaya';
    st.textContent = '.pnLapis h2{font-size:19px;font-weight:800;letter-spacing:-.3px;margin:24px 4px 12px;display:flex;align-items:baseline;gap:8px}.pnLapis h2 small{font-size:13px;font-weight:700;letter-spacing:0;color:var(--w3-rd)}.pnLapis h3{font-size:16px;font-weight:800;margin:0 0 8px}.pnLapis .w3-ket{text-align:left;line-height:1.5;margin:4px 6px 12px!important}.pnLapis .w3-kotak>.w3-ket{margin:10px 0 0!important}.pnLapis .w3-ket b{color:var(--w3-tk)}'
      + '.pnLapis .w3-total>b{font-size:50px}.pnLapis .w3-total>b.teks{font-size:32px;letter-spacing:-.8px}.pnLapis .w3-total>b i{font-style:normal;font-size:18px;font-weight:700;letter-spacing:0;margin-left:7px;color:var(--w3-sub)}.pnLapis .w3-total p{margin-top:3px;line-height:1.4}'
      + '.pnLapis .w3-meter{margin-bottom:0}.pnLapis .w3-meterK{font-size:14px;align-items:baseline}.pnLapis .w3-meterK b{font-size:17px}.pnLapis .w3-pilihan{margin-bottom:14px}.pnLapis .w3-tab{margin-bottom:14px}'
      /* baris: ubin angka + tulisan */
      + '.pwB{display:flex;align-items:center;gap:13px;padding:12px 0;border-top:1px solid var(--w3-gr);min-width:0}.w3-kotak>.pwB:first-child,h3+.pwB{border-top:0}.pwB .tx>b{font-size:15px}.pwB .tx>small{margin-top:2px}.pnLapis .pwMrh{color:var(--w3-mrh,#b3201f)!important;font-weight:700}html[data-tema="gelap"] .pnLapis .pwMrh{color:#ff9d9a!important}'
      + '.pwN{flex:none;min-width:52px;box-sizing:border-box;padding:9px 7px;border-radius:14px;text-align:center;font-weight:800;font-size:17px;letter-spacing:-.4px;background:var(--w3-gr);color:var(--w3-tk);box-shadow:0 1px 0 rgba(255,255,255,.35) inset,0 -2px 0 rgba(0,0,0,.1) inset}.pwN.plus{background:linear-gradient(180deg,#d6f7e3,#b3e9c9);color:#04562a}.pwN.min{background:linear-gradient(180deg,#ffe0de,#ffc6c3);color:#8f1414}'
      + '.pwKn{flex:none;font-weight:800;font-size:17px;color:var(--w3-tt);white-space:nowrap}.pwRapat{padding-top:6px!important;padding-bottom:6px!important}'
      /* barang tukar */
      + '.pwAt{display:flex;gap:13px;align-items:center}.pwAt>.ilus{width:54px;height:54px;flex:none;filter:drop-shadow(0 6px 5px rgba(8,28,70,.3))}html.hemat .pwAt>.ilus{filter:none}.pwAt .tx>b{font-size:16.5px}.pnLapis .w3-lenc.pwSt{display:inline-block;white-space:normal;margin-top:8px;line-height:1.3}.pwAlur{margin-top:16px}.pnLapis .pwKt{font-size:14px;line-height:1.5;color:var(--w3-rd);margin-top:12px}.pwKt b{color:var(--w3-tk)}'
      + '.pwTb{display:flex;gap:10px;margin-top:15px}.pnLapis .pwTb .w3-utama,.pnLapis .pwTb .w3-kedua,.pnLapis .pwTb .w3-bahaya{min-height:52px;font-size:15px}.pnLapis .pwTb .pwYakin{background:linear-gradient(180deg,#12894a,#05592c)!important;box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 5px 0 #033a1d,0 0 0 4px rgba(18,137,74,.3)}.pnLapis .pwTb button:disabled{opacity:.5}'
      /* katalog */
      + '.pwKat{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:14px;margin-bottom:8px}.pwHd{position:relative;display:flex;flex-direction:column;min-width:0;padding:10px 10px 14px;border-radius:26px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}'
      + '.pnLapis .pwHd .gb{height:132px;border-radius:19px;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 50% 30%,#fff,#dfe9f7);box-shadow:0 2px 6px rgba(8,28,70,.16) inset}.pwHd .gb.foto{cursor:zoom-in}.pwHd .gb img{width:100%;height:100%;object-fit:contain;display:block}.pwHd .gb .ilus{width:92px;height:92px}'
      + '.pwHd .nm{font-size:15px;font-weight:800;line-height:1.25;margin:12px 4px 2px;overflow-wrap:anywhere}.pwHd .ktr{font-size:13px;color:var(--w3-rd);margin:0 4px;line-height:1.35}.pwHd .hrg{font-size:25px;font-weight:800;letter-spacing:-.6px;margin:auto 4px 10px;padding-top:8px}.pwHd .hrg i{font-style:normal;font-size:13px;font-weight:700;letter-spacing:0;color:var(--w3-rd);margin-left:4px}.pnLapis .pwHd .stok{position:absolute;z-index:1;top:17px;left:17px;box-shadow:0 2px 5px rgba(8,28,70,.25)}'
      + '.pnLapis .pwHd .w3-utama{flex:none;min-height:48px;font-size:15px}.pnLapis .pwHd .w3-utama:disabled{background:var(--w3-gr)!important;color:var(--w3-rd)!important;box-shadow:none}.pnLapis .pwHd .pwGt{min-height:44px;margin-top:8px;text-align:center;font-size:13.5px;font-weight:700;color:var(--w3-tt)}'
      /* foto: pilih & pratinjau */
      + '.pwFoto{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}.pwFoto.satu{grid-template-columns:1fr}.pwFoto label{display:flex;align-items:center;justify-content:center;gap:9px;min-height:58px;border-radius:18px;border:2px dashed var(--w3-tp);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));font-weight:800;font-size:15px;color:var(--w3-tt);cursor:pointer}.pwFoto label.mati{opacity:.5;pointer-events:none}.pwFoto .w3-ik{width:20px;height:20px}'
      + '.pwPrev{position:relative;margin-top:10px}.pwPrev img{width:100%;max-height:250px;object-fit:cover;border-radius:18px;display:block;box-shadow:0 12px 20px -10px rgba(8,28,70,.5)}.pnLapis .pwPrev button{position:absolute;right:10px;bottom:10px;min-height:44px;padding:0 16px;border-radius:99px;display:flex;align-items:center;gap:7px;background:rgba(6,16,36,.82);color:#fff;font-weight:700;font-size:14px}.pwPrev .w3-ik{width:17px;height:17px}'
      + '.pwGb{height:min(50vh,360px);border-radius:26px;background:radial-gradient(circle at 50% 30%,#fff,#dfe9f7);display:grid;place-items:center;overflow:hidden;box-shadow:var(--w3-timbul)}.pwGb img{max-width:100%;max-height:100%;object-fit:contain;display:block}.pwTgh{text-align:center!important}'
      + '.pnLihat{position:fixed;inset:0;z-index:10001}.pnLapis.pnLihat .isiF{flex:1;min-height:0;display:grid;place-items:center;padding:16px;overflow:auto}.pnLihat img{max-width:100%;max-height:100%;border-radius:18px;background:#fff;box-shadow:0 20px 34px -14px rgba(0,0,0,.6)}.pnLihat .ket{font-size:14px;line-height:1.5;text-align:center;color:var(--w3-rd);padding:0 18px calc(20px + env(safe-area-inset-bottom))}'
      /* rekap */
      + '.pwSar{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pwSar .w3-label{margin-top:0}.pwSar .lb{grid-column:1/-1;display:flex;gap:10px}.pwSar .lb .w3-isian{flex:1;min-width:0}.pnLapis .pwSar .w3-utama{flex:none;min-height:52px;padding:0 20px!important}'
      + '.pwAng{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:12px;margin:14px 0}.pwAng>div{padding:15px 14px;border-radius:22px;min-width:0;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}.pwAng b{display:block;font-size:23px;line-height:1.1;letter-spacing:-.6px;overflow-wrap:anywhere}.pwAng span{display:block;font-size:13px;font-weight:700;color:var(--w3-rd);margin-top:3px}'
      /* kartu Beranda (bukan layar penuh) */
      + '.pnBeranda{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border-radius:22px;padding:12px 15px;margin-bottom:12px;color:#3b1d00;background:linear-gradient(170deg,#ffe9a6,#ffcb45 55%,#f2a93a);box-shadow:0 1.5px 0 rgba(255,255,255,.75) inset,0 -3px 0 rgba(120,66,0,.22) inset,0 12px 20px -10px rgba(120,66,0,.6)}'
      + '.pnBeranda .ilus{width:46px;height:46px;flex:none}.pnBeranda .tx{flex:1;min-width:0}.pnBeranda small{display:block;font-size:13px;font-weight:700}.pnBeranda b{font-size:26px;font-weight:800;line-height:1.1;letter-spacing:-.6px}.pnBeranda .go{font-size:13px;font-weight:800;text-align:right;flex:none;max-width:46%}.pnBeranda .go em{display:block;font-style:normal;font-size:12px;color:#8a1212}'
      + '.pnAccBeranda{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;text-align:left;border-radius:20px;padding:10px 15px;margin-bottom:12px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul);color:var(--w3-tk);font-weight:800;font-size:14.5px}.pnAccBeranda .ilus{width:36px;height:36px;flex:none}'
      + '@media(min-width:900px){.pnLapis .w3-isi{max-width:980px}.pwKat{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}.pwHd .gb{height:170px}}@media(max-width:350px){.pnLapis .w3-total>b{font-size:40px}.pnLapis .w3-total>b.teks{font-size:27px}.pwKat{gap:10px;grid-template-columns:1fr 1fr}.pwHd .hrg{font-size:22px}.pwHd .gb{height:112px}.pwFoto label{font-size:14px}.pwAng{gap:10px}}';
    document.head.appendChild(st);
  }
  /* ---------- potongan layar ---------- */
  function h2(t, k, id) { return '<h2' + (id ? ' id="' + id + '"' : '') + '>' + esc(t) + (k || k === 0 ? '<small>' + esc(k) + '</small>' : '') + '</h2>'; }
  function kotak(j, isi, kls) { return '<div class="w3-kotak ' + (kls || '') + '" data-w3u>' + (j ? '<h3>' + esc(j) + '</h3>' : '') + isi + '</div>'; }
  function ket(t, kls) { return '<p class="w3-ket ' + (kls || '') + '">' + t + '</p>'; }
  function tbl(t, p, jenis, mati, kls) { return '<button type="button" class="w3-' + (jenis || 'kedua') + (kls ? ' ' + kls : '') + '" data-p="' + p + '"' + (mati ? ' disabled' : '') + '>' + esc(t) + '</button>'; }
  function tbs(isi) { return '<div class="pwTb">' + isi + '</div>'; }
  var GB3 = { poin: 'poin', katalog: 'hadiah', acc: 'centang', rekap: 'dokumen' }, GBI = { poin: 'poin', hadiah: 'hadiah', tukarAcc: 'centang', rekapTukar: 'dokumen' };
  function kembaliHp(attr) { return '<div class="ksnKp" style="display:none"><button type="button" class="kb" ' + attr + ' aria-label="Kembali"></button></div>'; } /* tombol Back HP (WHL_KEMBALI) mencari .ksnKp .kb */
  /** kepala tiap layar: angka utamanya diambil dari data yang sedang tampil */
  function kepala(judul, sub) {
    var o = { judul: judul, kecil: sub, kembali: 'data-p="tutup"', gambar: GB3[layar], ikon: 'poin' };
    if (layar === 'poin' && aktif()) {
      var d = P.d, rpp = (d.aturan && d.aturan.rpPerPoin) || 100;
      o.label = 'Poin kamu'; o.angkaHtml = '<b>' + ang(d.saldo) + '</b>'; o.ketHtml = 'Senilai hadiah ' + rp((Number(d.saldo) || 0) * rpp) + '<br>1 poin = ' + rp(rpp);
    } else if (layar === 'katalog' && KAT) { o.label = 'Saldo poinmu'; o.angkaHtml = '<b>' + ang(KAT.saldo) + '</b>'; o.ketHtml = '1 poin = Rp 100 nilai hadiah'; }
    else if (layar === 'acc' && ACC.d) { o.label = 'Menunggu ACC'; o.angkaHtml = '<b>' + ang(ADM.nunggu) + '<i>ajuan</i></b>'; }
    else if (layar === 'rekap' && REK.d) { var T = REK.d.total || {}; o.label = 'Tukar sah, ' + labelBulan(REK.bulan === 'semua' ? '' : REK.bulan); o.angkaHtml = '<b>' + ang(T.jumlah) + '<i>kali</i></b>'; o.ketHtml = ang(T.poin) + ' poin'; }
    return W.kepala(o);
  }

  /* ---------- data ---------- */
  var P = null, P_JALAN = null, ADM = { acc: null, nunggu: 0, t: 0, jalan: false };
  function aktif() { return !!(P && P.d && P.d.aktif !== false && P.d.ok !== false); }
  /** muat Poin saya (cache 5 mnt di memori, salinan terakhir di HP supaya Beranda langsung tampil) */
  function muat(paksa) {
    if (!sesi() || !punya('pusatPoinSaya')) return Promise.resolve(null);
    if (P_JALAN) return P_JALAN;
    if (P && P.d && !paksa && Date.now() - P.t < 5 * 60000) return Promise.resolve(P.d);
    var awal = P ? Promise.resolve() : Simpan.ambil('whlPoin_' + akun()).then(function (v) { try { var c = JSON.parse(v || 'null'); if (c && !P) { P = { d: c, t: 0 }; perbarui(); } } catch (e) { /* */ } });
    P_JALAN = awal.then(function () { return panggil('pusatPoinSaya', []); }).then(function (h) {
      P_JALAN = null;
      if (habis(h)) return null;
      if (h && (h.ok !== false || h.aktif === false)) { P = { d: h, t: Date.now() }; Simpan.taruh('whlPoin_' + akun(), JSON.stringify({ ok: h.ok, aktif: h.aktif, saldo: h.saldo, hariIni: h.hariIni, batasHarian: h.batasHarian, akanHangus: h.akanHangus, bolehAcc: h.bolehAcc, bolehRekap: h.bolehRekap })); }
      else if (!P) P = { d: null, t: Date.now() };
      perbarui(); cekAdmin(); return P.d;
    }, function (e) { P_JALAN = null; if (P) P.t = Date.now(); throw e; });
    return P_JALAN;
  }
  /** admin tukar? Server baru mengirim bolehAcc di pusatPoinSaya; server lama: coba pusatTukarAntre (ditolak = bukan admin). Driver tidak pernah. */
  function cekAdmin(paksa) {
    var S = sesi(); if (!S || S.user.peran === 'driver' || !punya('pusatTukarAntre') || ADM.jalan) return;
    if (P && P.d && P.d.bolehAcc === false) { ADM.acc = false; return; }
    if (!paksa && ADM.acc === false) return;
    if (!paksa && ADM.acc !== null && Date.now() - ADM.t < 5 * 60000) return;
    ADM.jalan = true;
    panggil('pusatTukarAntre', ['']).then(function (h) {
      ADM.jalan = false; ADM.t = Date.now(); if (habis(h)) return;
      var lama = ADM.acc + '|' + ADM.nunggu;
      if (!h || h.ok === false || h.tolak) ADM.acc = false;
      else if (h.aktif === false) ADM.acc = null;
      else { ADM.acc = true; ADM.nunggu = (h.daftar || []).filter(function (x) { return x.status === 'DIAJUKAN'; }).length; }
      if (lama !== ADM.acc + '|' + ADM.nunggu) perbarui();
    }, function () { ADM.jalan = false; ADM.t = Date.now(); });
  }
  function bolehAcc() { return (P && P.d && P.d.bolehAcc === true) || ADM.acc === true; }
  function bolehRekap() { var S = sesi(); if (!S || !punya('pusatTukarRekap')) return false; if (P && P.d && typeof P.d.bolehRekap === 'boolean') return P.d.bolehRekap; return bolehAcc() || ['pimpinan', 'penuh'].indexOf(S.user.peran) >= 0; }
  function perbarui() { try { if (CTX && CTX.perbarui) CTX.perbarui(); } catch (e) { /* */ } }

  /* ---------- menu & Beranda ---------- */
  /** item menu [ikon, label, aksi, lencana, id] untuk grid Beranda / Lainnya / Atur ikon. */
  function menu(S) {
    var L = []; if (!S || !API.Pusat.asli()) return L;
    if (punya('pusatPoinSaya') && !(P && P.d && P.d.aktif === false)) L.push(['poin', 'Poin WHL', 'poin', 0, 'poin']);
    if (punya('pusatPeringkat') && !(window.WHL_PERINGKAT && window.WHL_PERINGKAT.mati())) L.push(['peringkat', 'Peringkat', 'peringkat', 0, 'peringkat']);
    if (window.WHL_POIN_STAF && window.WHL_POIN_STAF.boleh(S)) L.push(['kuesioner', 'Nilai rekan', 'nilaiRekan', 0, 'nilaiRekan']); /* v3.36 staf: nilai dari staf & dari driver (milik sendiri) */
    if (window.WHL_KSD) window.WHL_KSD.menu(S).forEach(function (x) { L.push(x); }); /* v3.36 driver: kuesioner menilai staf (id ksd) */
    if (bolehAcc() && punya('pusatTukarPutus')) L.push(['tukarAcc', 'ACC tukar poin', 'poinAcc', ADM.nunggu || 0, 'poinAcc']);
    if (bolehRekap()) L.push(['rekapTukar', 'Rekap tukar poin', 'poinRekap', 0, 'poinRekap']);
    return L;
  }
  /** kartu tiket poin di Beranda (semua peran). Kosong kalau server belum punya / fitur belum dibuka. */
  function berandaHtml(ctx) {
    CTX = ctx || CTX; var S = sesi(); if (!S || !punya('pusatPoinSaya')) return '';
    if (!P || Date.now() - P.t > 5 * 60000) muat().catch(function () { });
    if (!aktif()) return '';
    gaya();
    var d = P.d, h = '', ah = d.akanHangus, dekat = ah && ah.tgl && (Date.parse(ah.tgl + 'T00:00:00+07:00') - Date.now()) < 30 * 864e5;
    h += '<button type="button" class="pnBeranda" data-ke="poin" data-fitur="poin" aria-label="Poin WHL saya ' + ang(d.saldo) + '">' + ILUS('poin') + '<span class="tx"><small>Poin WHL saya</small><b>' + ang(d.saldo) + '</b></span>'
      + '<span class="go">' + (Number(d.hariIni) > 0 ? '+' + ang(d.hariIni) + ' hari ini' : 'Lihat') + (dekat ? '<em>' + esc(ah.poin) + ' poin hangus ' + waktu(ah.tgl) + '</em>' : '') + '</span></button>';
    if (bolehAcc() && ADM.nunggu > 0) h += '<button type="button" class="pnAccBeranda" data-ke="poinAcc">' + ILUS('tukarAcc') + '<span>' + ang(ADM.nunggu) + ' ajuan tukar poin nunggu ACC</span></button>';
    return h;
  }

  /* ---------- lapis (layar penuh di atas app, tombol ‹ = Back HP) ---------- */
  var lapisEl = null, layar = '';
  function lapis(judul, sub, isi) {
    if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null;
    var baru = !lapisEl;
    if (baru) {
      lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis pnLapis w3-layar'; document.body.appendChild(lapisEl);
      requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klik); lapisEl.addEventListener('change', ubah);
    }
    var dulu = lapisEl.getAttribute('data-layar'), g = lapisEl.querySelector('.w3-gulir'), y = g && dulu === layar ? g.scrollTop : 0;
    function isiUlang() {
      lapisEl.setAttribute('data-layar', layar);
      lapisEl.innerHTML = kembaliHp('data-p="tutup"') + '<div class="w3-gulir">' + kepala(judul, sub) + '<main class="w3-isi' + (baru || dulu !== layar ? ' w3-naik' : '') + '">' + isi + '</main></div>';
      var g2 = lapisEl.querySelector('.w3-gulir'); if (g2 && y) g2.scrollTop = y; W.paralaks(lapisEl);
    }
    if (baru || dulu === layar) isiUlang(); else W.ganti(lapisEl, isiUlang, { arah: 'maju' });
  }
  function tutup() { if (!lapisEl) return false; var d = lapisEl; lapisEl = null; layar = ''; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function tutupSemua() { tutupFoto(); tutupGb(); tutup(); }
  function kosong(ik, judul, kt, tombol) { return W.kosong({ gambar: GBI[ik], ikon: ik, judul: judul, ket: kt, tombol: tombol ? { t: tombol[1], attr: 'data-p="' + tombol[0] + '"' } : null }); }
  function memuat() { return W.memuat(3); }

  /** pintu dari app.js: true = aksi ini milik modul poin */
  function buka(ke, ctx) {
    if (ke !== 'poin' && ke !== 'poinKatalog' && ke !== 'poinAcc' && ke !== 'poinRekap' && ke !== 'peringkat' && ke !== 'nilaiRekan' && ke !== 'ksd' && ke !== 'poinSanggah') return false;
    CTX = ctx || CTX; gaya();
    if (ke === 'nilaiRekan') { if (window.WHL_POIN_STAF) window.WHL_POIN_STAF.buka(ke, CTX); return true; } /* v3.36 */
    if (ke === 'ksd') { if (window.WHL_KSD) window.WHL_KSD.buka(CTX); return true; }
    if (ke === 'poinSanggah') { sanggah(); return true; }
    if (ke === 'peringkat') { if (window.WHL_PERINGKAT) window.WHL_PERINGKAT.buka(CTX); return true; }
    if (ke === 'poin') bukaPoin(); else if (ke === 'poinKatalog') bukaKatalog(); else if (ke === 'poinAcc') bukaAcc(); else bukaRekap();
    return true;
  }
  /** notifikasi {jenis:'poin', id}: admin -> ACC tukar; pemilik -> Poin saya (bagian Tukar saya) */
  var dariNotif = false;
  function bukaNotif(ctx, id) {
    CTX = ctx || CTX; gaya(); id = String(id || '');
    var milik = !!(P && P.d && (P.d.tukar || []).some(function (x) { return x.id === id; })), S = sesi();
    if (!milik && (bolehAcc() || (ADM.acc === null && S && S.user.peran !== 'driver' && punya('pusatTukarAntre')))) { dariNotif = true; bukaAcc(); } /* bukan admin -> muatAcc pindah ke Poin saya */
    else bukaPoin('tukar');
  }

  /* ================= 1. POIN SAYA ================= */
  function bukaPoin(gulirKe) {
    layar = 'poin'; lapis('Poin WHL', 'Tiket hadiah WHL', P && P.d && aktif() ? gambarPoin(P.d, true) : memuat());
    muat(true).then(function (d) {
      if (!lapisEl || layar !== 'poin') return;
      if (!d) { lapis('Poin WHL', 'Tiket hadiah WHL', kosong('poin', 'Belum bisa dimuat', 'Coba lagi sebentar.', ['ulangPoin', 'Coba lagi'])); return; }
      if (d.aktif === false) { lapis('Poin WHL', 'Tiket hadiah WHL', kosong('poin', 'Poin WHL belum dibuka', d.pesan || 'Fitur ini sedang disiapkan. Poinmu tetap dicatat server.')); return; }
      if (d.ok === false) { lapis('Poin WHL', 'Tiket hadiah WHL', kosong('poin', 'Belum bisa dimuat', d.pesan || '', ['ulangPoin', 'Coba lagi'])); return; }
      lapis('Poin WHL', 'Tiket hadiah WHL', gambarPoin(d, false));
      if (gulirKe) { var el = lapisEl.querySelector('#pnTukarSaya'); if (el) el.scrollIntoView({ block: 'start' }); }
    }, function (e) { if (!lapisEl || layar !== 'poin') return; if (P && P.d && aktif()) { lapis('Poin WHL', 'Tiket hadiah WHL', gambarPoin(P.d, true).replace('<br>Memperbarui…', '<br>Angka terakhir di HP ini. Server belum terjangkau.')); roti('Poin belum bisa diperbarui. ' + (e && e.message ? e.message : '')); } else lapis('Poin WHL', 'Tiket hadiah WHL', kosong('poin', 'Belum bisa dimuat', e.message, ['ulangPoin', 'Coba lagi'])); });
  }
  var LABEL_CARA = [['KUIS', 'Kuis 10 tercepat', 'driver'], ['P2H', 'P2H di GASPOL', 'driver'], ['ABSEN', 'Absen tepat', 'staf'], ['KM', 'Target KM harian', 'driver'], ['HAZARD', 'Hazard valid'], ['NOLINS', 'Nol insiden / minggu']]; /* v3.30 Reza: target harian = KM dari DO (server susulan-km: aturan.poin.KM; server lama RIT) */
  function gambarPoin(d, dariSimpan) {
    var S = sesi(), drv = S && S.user.peran === 'driver', A = (d.aturan && d.aturan.poin) || { KUIS: 5, P2H: 2, ABSEN: 2, KM: 3, HAZARD: 8, NOLINS: 10, TOP: [30, 20, 10], ULTAH: 50 }; /* v3.36 kalibrasi: kuis 5, hazard 8 (maks 1/hari); server aturan.poin tetap yang dipakai */
    if (A.KM == null) A.KM = A.RIT != null ? A.RIT : 3;
    if (d.targetKmHari == null && d.aturan && d.aturan.targetKmHari != null) d.targetKmHari = d.aturan.targetKmHari;
    var bts = Number(d.batasHarian) || 25, hi = Math.max(0, Number(d.hariIni) || 0);
    var h = kotak('', W.meter({ persen: hi / bts * 100, kiri: 'Poin hari ini', kanan: ang(hi) + ' / ' + ang(bts) }) + ket('Batas harian ' + ang(bts) + ' poin. Hari ini ' + (hi >= bts ? 'sudah penuh.' : 'masih bisa dapat ' + ang(bts - hi) + ' lagi.')));
    if (d.akanHangus && d.akanHangus.poin > 0) h += W.pesan('awas', d.akanHangus.poin + ' poin hangus ' + tglPanjang(d.akanHangus.tgl), 'Tukar sebelum hangus. Poin hangus 6 bulan sejak didapat.');
    if (Number(d.sudahHangus) > 0) h += ket(ang(d.sudahHangus) + ' poin sudah hangus (lewat 6 bulan).');
    var M = [];
    if (punya('pusatPoinKatalog')) M.push({ t: 'Tukar hadiah', k: 'Lihat katalog', attr: 'data-p="katalog"', ikon: 'hadiah' });
    if (punya('pusatPeringkat')) M.push({ t: 'Peringkat', k: 'Papan mingguan', attr: 'data-p="peringkat"', ikon: 'peringkat' });
    if (bolehAcc()) M.push({ t: 'ACC tukar', k: ADM.nunggu ? ADM.nunggu + ' menunggu' : 'Tidak ada antrean', attr: 'data-p="acc"', ikon: 'tukarAcc' });
    if (bolehRekap()) M.push({ t: 'Rekap tukar', k: 'Excel dan PDF', attr: 'data-p="rekap"', ikon: 'rekapTukar' });
    if (M.length) h += W.pilihan(M, 2);
    if (window.WHL_POIN_STAF) h += window.WHL_POIN_STAF.slot(CTX); /* v3.36 staf: akan dikurangi, kriteria peran, tantangan, nilai rekan · driver: akan dikurangi (pusatPoinKurangSaya) */
    var cara = function (t, n) { return '<div class="pwB"><span class="tx"><b>' + esc(t) + '</b></span><span class="pwKn">+' + esc(n) + '</span></div>'; };
    h += h2('Cara dapat poin', 'maks ' + ang(bts) + ' per hari') + kotak('',
      LABEL_CARA.filter(function (c) { return !c[2] || (c[2] === 'driver') === !!drv; }).map(function (c) { var lb = c[1]; if (c[0] === 'KM') { var km = Math.round(Number(d.targetKmHari) || 0); lb += (km > 0 ? ' ' + ang(km) + ' km' : '') + ' (dari DO)'; } return cara(lb, A[c[0]]); }).join('')
      + cara('Top 3 peringkat', (A.TOP || [30, 20, 10]).join(' / ')) + cara('Ulang tahun', A.ULTAH || 50), 'pwRapat')
      + ket('Poin dihitung otomatis dari data asli (DO, P2H, absen, hazard, kuis). Bonus mingguan dan ulang tahun di luar batas harian.')
      + (drv && window.WHL_SETARA ? window.WHL_SETARA.html({ setara: d.setaraRit, targetKmHari: d.targetKmHari, kmHariIni: d.kmHariIni }) : ''); /* v3.30: setara ritase per rute (field setaraRit server; tidak ada = disembunyikan) */
    var T = Array.isArray(d.tukar) ? d.tukar : [];
    h += h2('Tukar saya', T.length, 'pnTukarSaya') + (T.length ? T.map(kartuTukarSaya).join('') : kotak('', '<p class="pwKt" style="margin:0">Belum pernah menukar poin.' + (LABEL_HARI ? ' Hadiah bisa ditukar tiap ' + esc(LABEL_HARI) + '.' : '') + '</p>'));
    var Rw = Array.isArray(d.riwayat) ? d.riwayat : [];
    h += h2('Riwayat poin', Rw.length ? Rw.length + ' terakhir' : '') + (Rw.length ? kotak('', Rw.map(function (x) {
      if (x && x.jelas && x.jelas.judul && Number(x.poin) < 0) return barisJelas(x); /* poin-pengurang-jelas-27nov */
      var p = Number(x.poin) || 0, kls = p > 0 ? 'plus' : p < 0 ? 'min' : 'nol', kt = [waktu(x.waktu || x.hari)];
      if (x.catatan) kt.push(esc(String(x.catatan).split(' · ').map(function (s) { return s.split('|')[0]; }).filter(String).join(' · '))); /* P2H: "lambung|waktu" -> lambung */
      if (p > 0 && x.hangus) kt.push('hangus ' + waktu(x.hangus));
      if (Number(x.diminta) > p && p >= 0 && x.sumber !== 'TUKAR') kt.push('kena batas (minta ' + ang(x.diminta) + ')');
      return '<div class="pwB"><span class="pwN ' + kls + '">' + (p > 0 ? '+' : p < 0 ? '−' : '') + ang(Math.abs(p)) + '</span><span class="tx"><b>' + esc(x.label || x.sumber) + '</b><small>' + kt.filter(String).join(' · ') + '</small>' + bisaSanggah(x, p) + '</span></div>';
    }).join(''), 'pwRapat') : kotak('', '<p class="pwKt" style="margin:0">Belum ada poin. Poin masuk otomatis dari kegiatan kerja harianmu.</p>'));
    h += ket('Poin = tiket hadiah, <b>bukan uang</b>. Tidak bisa dicairkan, ditransfer, atau dijual. Hangus 6 bulan sejak didapat.' + (dariSimpan ? '<br>Memperbarui…' : ''));
    return h;
  }
  function kartuTukarSaya(x) {
    var bawah = '';
    if (x.status === 'SIAP_AMBIL') bawah = '<p class="pwKt">Di-ACC ' + esc(x.accOleh || '') + (x.waktuAcc ? ' · ' + waktu(x.waktuAcc) : '') + '. Ambil di <b>kantor WHL</b>' + (LABEL_HARI ? ' hari ' + esc(LABEL_HARI) : '') + '.</p>';
    if (x.status === 'SELESAI') bawah = '<p class="pwKt">Diserahkan ' + esc(x.diserahkanOleh || '') + (x.waktuSerah ? ' · ' + waktu(x.waktuSerah) : '') + '</p>' + (x.adaFoto ? tbs(tbl('Lihat foto serah terima', 'foto:' + esc(x.id))) : '');
    if (x.status === 'DITOLAK' && x.alasan) bawah = '<p class="pwKt pwMrh">Alasan: ' + esc(x.alasan) + '</p>';
    if (x.status === 'DIAJUKAN' && punya('pusatPoinBatalTukar')) bawah += tbs(tbl('Batalkan ajuan', 'batal:' + esc(x.id)));
    return kotak('', '<div class="pwAt">' + ILUS(ikonBarang(x.barang)) + '<div class="tx"><b>' + esc(x.barang) + '</b><small>' + ang(x.poin) + ' poin · diajukan ' + waktu(x.waktuAjuan) + '</small>' + lencanaSt(x.status) + '</div></div>' + alur(x.status) + bawah);
  }

  /* ================= 2. KATALOG + AJUKAN TUKAR ================= */
  var KAT = null;
  function bukaKatalog() {
    layar = 'katalog'; lapis('Tukar poin', 'Katalog hadiah WHL', KAT ? gambarKatalog(KAT) : memuat());
    panggil('pusatPoinKatalog', []).then(function (h) {
      if (habis(h) || !lapisEl || layar !== 'katalog') return;
      if (h && h.aktif === false) { lapis('Tukar poin', 'Katalog hadiah WHL', kosong('hadiah', 'Katalog belum dibuka', h.pesan || 'Poin WHL sedang disiapkan.')); return; }
      if (!h || h.ok === false) { lapis('Tukar poin', 'Katalog hadiah WHL', kosong('hadiah', 'Katalog belum bisa dimuat', (h && h.pesan) || '', ['ulangKat', 'Coba lagi'])); return; }
      KAT = h; lapis('Tukar poin', 'Saldo ' + ang(h.saldo) + ' poin · 1 poin = Rp 100', gambarKatalog(h));
    }, function (e) { if (lapisEl && layar === 'katalog' && !KAT) lapis('Tukar poin', 'Katalog hadiah WHL', kosong('hadiah', 'Katalog belum bisa dimuat', e.message, ['ulangKat', 'Coba lagi'])); });
  }
  function gambarKatalog(k) {
    var I = infoTukar(k.bukaTukar), uji = k.modeUji || k.katalogBuka === false, h = '';
    if (uji) h += W.pesan('awas', 'Masa uji Poin WHL', 'Katalog belum dibuka untuk penukaran. Poinmu tetap tersimpan, bisa ditukar setelah katalog dibuka.');
    else if (!I.hariIni) h += W.pesan('awas', pesanTutup(I), 'Hari ini tombol tukar belum aktif. Lihat-lihat dulu boleh.');
    else h += W.pesan('baik', 'Hari ini hari tukar', 'Ajukan sekarang, ambil hadiah di ' + esc(k.tempatAmbil || 'kantor WHL') + ' setelah di-ACC.');
    var B = Array.isArray(k.barang) ? k.barang : [], saldo = Number(k.saldo) || 0;
    if (B.length) h += '<div class="pwKat">' + B.map(function (b) {
      var stok = b.stokSisa == null ? (/digital/i.test(b.jenis || '') ? 'digital' : '') : b.habis ? 'habis' : 'stok ' + b.stokSisa, kurang = Math.max(0, (Number(b.poin) || 0) - saldo), tb;
      var mati = function (t) { return '<button type="button" class="w3-utama" disabled>' + esc(t) + '</button>'; };
      if (b.habis) tb = mati('Habis');
      else if (kurang > 0 || b.cukup === false) tb = mati('Kurang ' + ang(kurang || ''));
      else if (uji) tb = mati('Belum buka');
      else if (!I.hariIni) tb = mati(I.berikut ? 'Buka ' + I.berikut.split(' ')[0] : 'Tutup');
      else tb = tbl('Tukar', 'tukar:' + esc(b.id), 'utama');
      return '<div class="pwHd" data-w3u>' + (stok ? W.lencana(stok, (b.habis ? 'merah' : 'biru') + ' stok') : '') + gbBarang(b) + '<b class="nm">' + esc(b.nama) + '</b>'
        + (b.perkiraanRp ? '<span class="ktr">± ' + rp(b.perkiraanRp) + '</span>' : '') + '<span class="hrg">' + ang(b.poin) + '<i>poin</i></span>' + tb
        + (k.bolehGambar && punya('pusatPoinGambarSimpan') ? '<button type="button" class="pwGt" data-p="gbGanti:' + esc(b.id) + '">Ganti gambar</button>' : '') + '</div>';
    }).join('') + '</div>';
    if (!B.length) h += kosong('hadiah', 'Katalog kosong', 'Admin belum mengisi daftar hadiah.');
    h += ket('Hadiah fisik diambil di <b>' + esc(k.tempatAmbil || 'kantor WHL') + '</b> tiap ' + esc(I.label) + '. Maks ' + esc(k.maksPerMinggu || 1) + 'x tukar per minggu.<br>Di-ACC salah satu: Fanza · Reza · Puput · Rike. Ditolak = poin kembali.');
    setTimeout(function () { muatGambar(k); }, 0); /* poin-gambar-hadiah-20nov */
    return h;
  }
  /* ---------- gambar hadiah (poin-gambar-hadiah-20nov): KATALOG simpan Gambar ID (Drive), kosong = logo WHL; ganti khusus Reza/Fanza/Rike ---------- */
  var GBM = {}, GB_JALAN = {}, GB_LOGO = 'img/logo-hadiah.jpg', GB_LS = 'whlHdg_', GB_MAKS = 560000, GB_LEBAR = 800, GB = { el: null, id: '', baru: '', kirim: false };
  function cssId(s) { return window.CSS && CSS.escape ? CSS.escape(String(s)) : String(s).replace(/["\\]/g, ''); }
  function gbCari(id) { return KAT && (KAT.barang || []).filter(function (x) { return String(x.id) === String(id); })[0]; }
  function gbSrc(gid) { if (!gid) return ''; if (GBM[gid]) return GBM[gid]; try { var s = localStorage.getItem(GB_LS + gid); if (s) { GBM[gid] = s; return s; } } catch (e) { /* abaikan */ } return ''; }
  function gbSimpanLokal(gid, src) { GBM[gid] = src; try { localStorage.setItem(GB_LS + gid, src); } catch (e) { /* penyimpanan penuh: cukup di memori */ } }
  function gbBersih(B) { try { var pakai = {}; B.forEach(function (b) { if (b.gambarId) pakai[GB_LS + b.gambarId] = 1; }); for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (k && k.indexOf(GB_LS) === 0 && !pakai[k]) localStorage.removeItem(k); } } catch (e) { /* abaikan */ } }
  function gbBarang(b) {
    if (!b || !('gambarId' in b)) return '<div class="gb">' + ILUS(ikonBarang(b && b.nama)) + '</div>'; /* server lama: ikon lama */
    var src = b.gambarId ? gbSrc(b.gambarId) : GB_LOGO;
    return '<div class="gb foto' + (src ? '' : ' memuat') + '" data-gb="' + esc(b.id) + '" data-p="gbLihat:' + esc(b.id) + '" role="button" aria-label="Lihat gambar ' + esc(b.nama) + '">' + (src ? '<img alt="' + esc(b.nama) + '" src="' + esc(src) + '">' : ILUS(ikonBarang(b.nama))) + '</div>';
  }
  function gbPasang(id, src, nama) { if (!lapisEl) return; var el = lapisEl.querySelector('[data-gb="' + cssId(id) + '"]'); if (!el) return; el.classList.remove('memuat'); el.innerHTML = '<img alt="' + esc(nama || '') + '" src="' + esc(src) + '">'; }
  function muatGambar(k) {
    var B = k && Array.isArray(k.barang) ? k.barang : []; if (!B.some(function (b) { return 'gambarId' in b; })) return;
    gbBersih(B); if (!punya('pusatPoinGambar')) return;
    B.forEach(function (b) {
      var gid = b.gambarId; if (!gid || gbSrc(gid) || GB_JALAN[gid]) return;
      GB_JALAN[gid] = 1;
      panggil('pusatPoinGambar', [b.id], 45000).then(function (h) {
        delete GB_JALAN[gid]; if (habis(h) || !h || !h.ok) return;
        if (h.b64 && h.gambarId === gid) { var src = 'data:' + (h.mime || 'image/jpeg') + ';base64,' + h.b64; gbSimpanLokal(gid, src); gbPasang(b.id, src, b.nama); }
        else if (h.logo) gbPasang(b.id, GB_LOGO, b.nama);
      }, function () { delete GB_JALAN[gid]; });
    });
  }
  function lihatGambar(id) {
    var b = gbCari(id); if (!b) return; var src = b.gambarId ? gbSrc(b.gambarId) : GB_LOGO; if (!src) return;
    layarFoto(b.nama, 'Hadiah ' + ang(b.poin) + ' poin', '<img alt="' + esc(b.nama) + '" src="' + esc(src) + '">', b.keterangan);
  }
  /** layar foto penuh (gambar hadiah & bukti serah terima) */
  function layarFoto(judul, sub, isi, kt) {
    tutupFoto();
    fotoEl = document.createElement('div'); fotoEl.className = 'lapis ksnLapis pnLapis pnLihat w3-layar tampil'; fotoEl.setAttribute('data-hub', 'tanpa');
    fotoEl.innerHTML = kembaliHp('data-p="tutupFoto"') + W.kepala({ judul: judul, kecil: sub, kembali: 'data-p="tutupFoto"', pendek: true }) + '<div class="isiF">' + isi + '</div><div class="ket">' + esc(kt || '') + '</div>';
    fotoEl.addEventListener('click', function (ev) { if (ev.target.closest('[data-p="tutupFoto"]')) tutupFoto(); });
    document.body.appendChild(fotoEl);
  }
  function bukaGantiGb(id) {
    var b = gbCari(id); if (!b || !KAT || !KAT.bolehGambar) return;
    tutupGb(); GB = { el: document.createElement('div'), id: String(id), baru: '', kirim: false };
    GB.el.className = 'lapis ksnLapis pnLapis pnGbLapis w3-layar tampil'; GB.el.setAttribute('data-hub', 'tanpa');
    GB.el.addEventListener('click', klikGb); GB.el.addEventListener('change', ubahGb);
    document.body.appendChild(GB.el); gambarGb();
  }
  function gambarGb() {
    if (!GB.el) return; var b = gbCari(GB.id); if (!b) { tutupGb(); return; }
    var src = GB.baru || (b.gambarId ? gbSrc(b.gambarId) : GB_LOGO), k = GB.kirim;
    GB.el.innerHTML = kembaliHp('data-g="tutup"') + '<div class="w3-gulir">' + W.kepala({ judul: 'Ganti gambar hadiah', kecil: b.nama, kembali: 'data-g="tutup"', pendek: true }) + '<main class="w3-isi"><div class="pwGb">' + (src ? '<img alt="' + esc(b.nama) + '" src="' + esc(src) + '">' : ILUS(ikonBarang(b.nama))) + '</div>'
      + ket('<b>' + (GB.baru ? 'Foto baru, belum disimpan' : b.gambarId ? 'Gambar sekarang' : 'Sekarang memakai logo WHL') + '</b>', 'pwTgh')
      + '<div class="pwFoto satu"><label class="' + (k ? 'mati' : '') + '">' + W.ikon('foto') + (GB.baru ? 'Pilih foto lain' : 'Pilih foto dari HP') + '<input type="file" accept="image/*" data-gbfile="1" hidden' + (k ? ' disabled' : '') + '></label></div>'
      + ket('Foto dikecilkan otomatis (lebar maks 800 px) sebelum dikirim. Gambar baru terlihat semua orang saat membuka katalog. Khusus Reza · Fanza · Rike.') + '</main></div>'
      + W.bawah([{ t: k === 'logo' ? 'Menyimpan…' : !b.gambarId ? 'Batal' : 'Pakai logo WHL', jenis: 'kedua', attr: 'data-g="logo"', mati: k || (!b.gambarId && !GB.baru) }, { t: k === 'foto' ? 'Menyimpan…' : 'Simpan gambar', attr: 'data-g="simpan"', mati: !GB.baru || k }]);
  }
  function klikGb(ev) {
    var t = ev.target.closest('[data-g]'); if (!t || !GB.el || t.disabled) return; var n = t.getAttribute('data-g');
    if (n === 'tutup') { tutupGb(); return; }
    if (n === 'simpan') { simpanGb(false); return; }
    if (n === 'logo') {
      var b = gbCari(GB.id); if (b && !b.gambarId) { GB.baru = ''; gambarGb(); return; }
      R.tanya({ judul: 'Pakai logo WHL?', ket: 'Gambar ' + (b ? b.nama : 'hadiah') + ' diganti logo WHL. Foto lama tetap tersimpan di Drive.', ya: 'Ya, pakai logo', tidak: 'Batal' }).then(function (y) { if (y) simpanGb(true); });
    }
  }
  function ubahGb(ev) {
    var t = ev.target; if (!t.hasAttribute('data-gbfile') || !t.files || !t.files[0]) return;
    var f = t.files[0]; t.value = ''; roti('Mengecilkan foto…');
    kompresGb(f).then(function (d) { GB.baru = d; gambarGb(); }, function (e) { roti(e.message); });
  }
  function simpanGb(logo) {
    if (!GB.el || GB.kirim) return; var id = GB.id; if (!logo && !GB.baru) return;
    var d = logo ? { idBarang: id, logo: true } : { idBarang: id, foto: GB.baru };
    GB.kirim = logo ? 'logo' : 'foto'; gambarGb();
    panggil('pusatPoinGambarSimpan', [d], 90000).then(function (h) {
      GB.kirim = false; if (habis(h)) return;
      if (!h || !h.ok) { if (R.bunyi) R.bunyi('gagal'); roti((h && h.pesan) || 'Gambar belum tersimpan.'); gambarGb(); return; }
      var b = gbCari(id); if (b) { b.gambarId = h.gambarId || ''; if (h.gambarId && d.foto) gbSimpanLokal(h.gambarId, d.foto); }
      if (R.bunyi) R.bunyi('sukses'); if (R.getar) R.getar('sukses'); roti(h.pesan || 'Gambar tersimpan.');
      tutupGb(); if (KAT && lapisEl && layar === 'katalog') lapis('Tukar poin', 'Saldo ' + ang(KAT.saldo) + ' poin · 1 poin = Rp 100', gambarKatalog(KAT));
    }, function (e) { GB.kirim = false; roti(e.message + ' — foto masih di layar, coba simpan lagi.'); gambarGb(); });
  }
  function tutupGb() { if (!GB.el) return false; GB.el.remove(); GB.el = null; GB.baru = ''; GB.kirim = false; return true; }
  function kompresGb(file) {
    return new Promise(function (ok, gagal) {
      if (!/^image\//.test(file.type || 'image/')) { gagal(new Error('Pilih file gambar (JPG/PNG).')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, hh = img.naturalHeight, sk = Math.min(1, GB_LEBAR / w, 1600 / hh), q = 0.85, d = '';
        for (var i = 0; i < 10; i++) {
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(hh * sk));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          d = c.toDataURL('image/jpeg', q); if (d.length <= GB_MAKS) break;
          if (q > 0.55) q -= 0.1; else sk *= 0.85;
        }
        URL.revokeObjectURL(url); if (d.length > GB_MAKS) gagal(new Error('Foto terlalu besar.')); else ok(d);
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibaca. Coba foto lain.')); };
      img.src = url;
    });
  }
  function ajukanTukar(id) {
    var k = KAT, b = k && (k.barang || []).filter(function (x) { return String(x.id) === String(id); })[0]; if (!b) return;
    var I = infoTukar(k.bukaTukar); if (!I.hariIni) { roti(pesanTutup(I)); return; }
    R.tanya({ judul: 'Tukar ' + ang(b.poin) + ' poin jadi ' + b.nama + '?', ket: 'Sisa poin jadi ' + ang((Number(k.saldo) || 0) - b.poin) + '. Di-ACC salah satu: Fanza · Reza · Puput · Rike. Hadiah diambil di kantor WHL. Ditolak = poin kembali. Poin tidak bisa dicairkan jadi uang.', ya: 'Ya, ajukan tukar', tidak: 'Batal' }).then(function (y) {
      if (!y) return;
      roti('Mengirim ajuan tukar…');
      panggil('pusatPoinTukar', [b.id], 45000).then(function (h) {
        if (habis(h)) return;
        if (!h || !h.ok) { if (R.bunyi) R.bunyi('gagal'); roti((h && h.pesan) || 'Ajuan belum bisa dikirim.'); if (h && h.bukaTukar && KAT) { KAT.bukaTukar = h.bukaTukar; if (layar === 'katalog') lapis('Tukar poin', 'Saldo ' + ang(KAT.saldo) + ' poin', gambarKatalog(KAT)); } return; }
        if (R.konfeti) R.konfeti(); if (R.bunyi) R.bunyi('sukses'); if (R.getar) R.getar('sukses');
        P = P ? { d: P.d, t: 0 } : null; KAT = null;
        R.sukses({ judul: 'Ajuan tukar terkirim', sub: h.pesan || 'Tunggu ACC admin, lalu ambil di kantor WHL.', rinci: [['Hadiah', b.nama], ['Poin', ang(b.poin)], ['Sisa poin', h.saldoSisa != null ? ang(h.saldoSisa) : ''], ['Status', 'Nunggu ACC']], konfeti: false }).then(function () { bukaPoin('tukar'); });
      }, function (e) { roti(e.message); });
    });
  }
  function batalTukar(id) {
    R.tanya({ judul: 'Batalkan ajuan tukar?', ket: 'Poin dikembalikan ke saldo. Bisa diajukan lagi di hari tukar.', ya: 'Batalkan ajuan', tidak: 'Tidak', bahaya: true }).then(function (y) {
      if (!y) return;
      panggil('pusatPoinBatalTukar', [id], 45000).then(function (h) { if (habis(h)) return; roti(h && h.ok ? 'Ajuan dibatalkan, poin kembali.' : (h && h.pesan) || 'Belum bisa dibatalkan.'); bukaPoin('tukar'); }, function (e) { roti(e.message); });
    });
  }

  /* ---------- foto serah terima (lihat) ---------- */
  var fotoEl = null;
  function lihatFoto(id, ket) {
    layarFoto('Foto penyerahan hadiah', 'Bukti serah terima', '<span class="putar"></span>', ket);
    panggil('pusatTukarFoto', [id], 45000).then(function (h) {
      if (!fotoEl || habis(h)) return; var isi = fotoEl.querySelector('.isiF');
      if (!h || !h.ok || !h.b64) { isi.innerHTML = W.gagal({ judul: 'Foto belum bisa dimuat', ket: (h && h.pesan) || 'Coba buka lagi sebentar.' }); return; }
      isi.innerHTML = '<img alt="Foto serah terima hadiah" src="data:' + esc(h.mime || 'image/jpeg') + ';base64,' + h.b64 + '">';
    }, function (e) { if (fotoEl) fotoEl.querySelector('.isiF').innerHTML = W.gagal({ judul: 'Foto belum bisa dimuat', ket: e.message }); });
  }
  function tutupFoto() { if (!fotoEl) return false; fotoEl.remove(); fotoEl = null; return true; }

  /* ================= 3. ACC TUKAR (admin) ================= */
  var ACC = { tab: 'nunggu', d: null, selesai: null, foto: {}, catatan: {}, tolak: {}, yakin: '', kirim: '' }, yakinT = null;
  function bukaAcc() {
    layar = 'acc'; lapis('ACC tukar poin', 'Fanza · Reza · Puput · Rike', ACC.d ? gambarAcc() : memuat()); muatAcc();
  }
  function muatAcc() {
    var st = ACC.tab === 'selesai' ? 'SELESAI' : '';
    panggil('pusatTukarAntre', [st]).then(function (h) {
      if (habis(h) || !lapisEl || layar !== 'acc') return;
      if (h && h.aktif === false) { lapis('ACC tukar poin', 'Admin tukar', kosong('tukarAcc', 'Poin WHL belum dibuka', h.pesan || '')); return; }
      if (!h || h.ok === false) { ADM.acc = h && h.tolak ? false : ADM.acc; if (dariNotif && h && h.tolak) { dariNotif = false; bukaPoin('tukar'); return; } lapis('ACC tukar poin', 'Admin tukar', kosong('tukarAcc', 'Tidak bisa dibuka', (h && h.pesan) || 'Khusus admin tukar poin.')); return; }
      ADM.acc = true; ADM.t = Date.now(); dariNotif = false;
      if (st) ACC.selesai = h; else { ACC.d = h; ADM.nunggu = (h.daftar || []).filter(function (x) { return x.status === 'DIAJUKAN'; }).length; }
      gambarUlangAcc();
    }, function (e) { if (lapisEl && layar === 'acc') roti(e.message); });
  }
  function gambarUlangAcc() { if (lapisEl && layar === 'acc') lapis('ACC tukar poin', (sesi() ? String(sesi().user.nama || '').split(/\s+/)[0] + ' · ' : '') + ADM.nunggu + ' nunggu ACC', gambarAcc()); }
  function gambarAcc() {
    var D = ACC.d || { daftar: [] }, L = D.daftar || [], I = infoTukar(D.bukaTukar);
    var nunggu = L.filter(function (x) { return x.status === 'DIAJUKAN'; }), siap = L.filter(function (x) { return x.status === 'SIAP_AMBIL'; });
    var TB = [['nunggu', 'Nunggu', nunggu.length], ['siap', 'Siap ambil', siap.length], ['selesai', 'Selesai', 0]], ia = 0; TB.forEach(function (t, i) { if (t[0] === ACC.tab) ia = i; });
    var h = W.tab(TB.map(function (t) { return { t: t[1], n: t[2], attr: 'data-p="tab:' + t[0] + '"' }; }), ia);
    h += I.hariIni ? W.pesan('baik', 'Hari ini hari tukar', 'Serah terima hadiah boleh dilakukan.') : W.pesan('awas', 'Serah terima hadiah hanya ' + I.label, 'ACC boleh kapan saja.' + (I.berikut ? ' Hari tukar berikutnya ' + esc(I.berikut) + '.' : ''));
    h += '<div class="w3-kubus"><div>' + isiAcc(nunggu, siap, I) + '</div></div>';
    return h;
  }
  function isiAcc(nunggu, siap, I) {
    var h = '';
    var daftar = ACC.tab === 'nunggu' ? nunggu : ACC.tab === 'siap' ? siap : ((ACC.selesai && ACC.selesai.daftar) || null);
    if (daftar === null) return h + memuat();
    if (!daftar.length) return h + kosong('tukarAcc', ACC.tab === 'nunggu' ? 'Tidak ada ajuan baru' : ACC.tab === 'siap' ? 'Tidak ada hadiah yang menunggu diambil' : 'Belum ada yang selesai', ACC.tab === 'nunggu' ? 'Ajuan tukar poin muncul di sini dan dikirim sebagai notifikasi.' : '');
    return h + daftar.map(function (x) { return kartuAcc(x, I); }).join('');
  }
  function kartuAcc(x, I) {
    var id = esc(x.id), kirim = ACC.kirim === x.id, h = '<div class="pwAt">' + ILUS(ikonBarang(x.barang)) + '<div class="tx"><b>' + esc(x.barang) + '</b><small>' + esc(x.nama) + (x.peran ? ' (' + esc(x.peran) + ')' : '') + (x.lambung ? ' · ' + esc(x.lambung) : '') + '</small><small>' + ang(x.poin) + ' poin · diajukan ' + waktu(x.waktuAjuan) + '</small>' + lencanaSt(x.status) + '</div></div>';
    if (x.status === 'DIAJUKAN') {
      if (ACC.tolak[x.id] != null) h += '<label class="w3-label">Alasan ditolak (wajib)<textarea class="w3-isian" style="margin-top:6px;font-weight:600" rows="3" data-tolak="' + id + '" placeholder="Mis. stok habis, poin dari data salah">' + esc(ACC.tolak[x.id]) + '</textarea></label>' + tbs(tbl('Batal', 'tolakBatal:' + id) + tbl(kirim ? 'Mengirim…' : 'Kirim penolakan', 'tolakKirim:' + id, 'bahaya', kirim));
      else h += tbs(tbl('Tolak', 'tolak:' + id) + tbl(kirim ? 'Mengirim…' : ACC.yakin === x.id ? 'Ketuk lagi untuk ACC' : 'ACC', 'acc:' + id, 'utama', kirim, ACC.yakin === x.id ? 'pwYakin' : ''));
    } else if (x.status === 'SIAP_AMBIL') {
      var f = ACC.foto[x.id];
      h += '<p class="pwKt">Di-ACC ' + esc(x.accOleh || '') + (x.waktuAcc ? ' · ' + waktu(x.waktuAcc) : '') + '</p><p class="pwKt"><b>Foto bukti serah terima (wajib)</b></p>';
      h += f ? '<div class="pwPrev"><img src="' + f + '" alt="Foto serah terima"><button type="button" data-p="hapusFoto:' + id + '">' + W.ikon('sampah') + 'Hapus foto</button></div>'
        : '<div class="pwFoto"><label>' + W.ikon('foto') + 'Kamera<input type="file" accept="image/*" capture="environment" data-foto="' + id + '" hidden></label><label>' + W.ikon('unduh') + 'Galeri<input type="file" accept="image/*" data-foto="' + id + '" hidden></label></div>';
      h += '<label class="w3-label">Catatan (opsional)<input class="w3-isian" style="margin-top:6px" data-cat="' + id + '" maxlength="200" placeholder="Mis. diterima langsung" value="' + esc(ACC.catatan[x.id] || '') + '"></label>';
      h += tbs(tbl(kirim ? 'Mengunggah foto…' : !I.hariIni ? 'Serah terima ' + I.label : 'Selesai, sudah diserahkan', 'serah:' + id, 'utama', !f || !I.hariIni || kirim));
    } else if (x.status === 'SELESAI') {
      h += '<p class="pwKt">ACC ' + esc(x.accOleh || '-') + ' · diserahkan ' + esc(x.diserahkanOleh || '') + (x.waktuSerah ? ' · ' + waktu(x.waktuSerah) : '') + (x.catatan ? '<br>' + esc(x.catatan) : '') + '</p>';
      if (x.adaFoto) h += tbs(tbl('Lihat foto bukti', 'foto:' + id));
    }
    return kotak('', h);
  }
  function putus(id, setuju, alasan) {
    ACC.kirim = id; ACC.yakin = ''; gambarUlangAcc();
    panggil('pusatTukarPutus', [id, !!setuju, alasan || ''], 45000).then(function (h) {
      ACC.kirim = ''; if (habis(h)) return;
      if (!h || !h.ok) { roti((h && h.pesan) || 'Belum tersimpan.'); muatAcc(); return; }
      if (R.bunyi) R.bunyi('sukses'); if (R.getar) R.getar('sukses');
      roti(setuju ? 'Di-ACC. Penerima dapat notifikasi "siap ambil".' : 'Ditolak. Poin dikembalikan ke pemiliknya.');
      delete ACC.tolak[id]; muatAcc(); perbarui();
    }, function (e) { ACC.kirim = ''; roti(e.message); gambarUlangAcc(); });
  }
  function serah(id) {
    var f = ACC.foto[id]; if (!f) { roti('Foto bukti serah terima wajib.'); return; }
    var I = infoTukar(ACC.d && ACC.d.bukaTukar); if (!I.hariIni) { roti('Serah terima hadiah hanya hari ' + I.label + '.'); return; }
    ACC.kirim = id; gambarUlangAcc();
    panggil('pusatTukarSerah', [{ id: id, foto: f, catatan: ACC.catatan[id] || '' }], 90000).then(function (h) {
      ACC.kirim = ''; if (habis(h)) return;
      if (!h || !h.ok) { roti((h && h.pesan) || 'Belum tersimpan.'); gambarUlangAcc(); return; }
      delete ACC.foto[id]; delete ACC.catatan[id]; ACC.selesai = null;
      if (R.bunyi) R.bunyi('sukses'); if (R.getar) R.getar('sukses'); roti('Selesai. Foto bukti tersimpan, penerima bisa melihatnya.');
      muatAcc();
    }, function (e) { ACC.kirim = ''; roti(e.message + ' — foto masih tersimpan di layar, coba kirim lagi.'); gambarUlangAcc(); });
  }
  var MAKS_FOTO = 900000; /* dataURL ±650 KB; server maks 8 MB */
  function kompres(file) {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, hh = img.naturalHeight, sk = Math.min(1, 1600 / Math.max(w, hh)), q = 0.82, d = '';
        for (var i = 0; i < 10; i++) {
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sk)); c.height = Math.max(1, Math.round(hh * sk));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          d = c.toDataURL('image/jpeg', q); if (d.length <= MAKS_FOTO) break;
          if (q > 0.5) q -= 0.12; else sk *= 0.8;
        }
        URL.revokeObjectURL(url); if (d.length > MAKS_FOTO) gagal(new Error('Foto terlalu besar.')); else ok(d);
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibaca. Coba foto lain.')); };
      img.src = url;
    });
  }

  /* ================= 4. REKAP TUKAR (admin / pimpinan) ================= */
  var REK = { bulan: '', status: '', nama: '', d: null, jalan: false };
  function bulanIni() { return ymd(sekarangWib()).slice(0, 7); }
  function labelBulan(b) { var m = String(b || '').match(/^(\d{4})-(\d{2})$/); return m ? BLN[+m[2] - 1] + ' ' + m[1] : 'Semua bulan'; }
  function bukaRekap() { layar = 'rekap'; if (!REK.bulan && REK.bulan !== 'semua') REK.bulan = bulanIni(); muatRekap(); }
  function filter() { return { bulan: REK.bulan === 'semua' ? '' : REK.bulan, status: REK.status, nama: REK.nama }; }
  function muatRekap() {
    REK.jalan = true; lapis('Rekap tukar poin', 'Admin / pimpinan', gambarRekap());
    panggil('pusatTukarRekap', [filter()], 60000).then(function (h) {
      REK.jalan = false; if (habis(h) || !lapisEl || layar !== 'rekap') return;
      if (h && h.aktif === false) { lapis('Rekap tukar poin', 'Admin / pimpinan', kosong('rekapTukar', 'Poin WHL belum dibuka', h.pesan || '')); return; }
      if (!h || h.ok === false) { lapis('Rekap tukar poin', 'Admin / pimpinan', kosong('rekapTukar', 'Tidak bisa dibuka', (h && h.pesan) || '')); return; }
      REK.d = h; lapis('Rekap tukar poin', labelBulan(REK.bulan === 'semua' ? '' : REK.bulan), gambarRekap());
    }, function (e) { REK.jalan = false; if (lapisEl && layar === 'rekap') { roti(e.message); lapis('Rekap tukar poin', 'Admin / pimpinan', gambarRekap()); } });
  }
  function kolomIdx(k, nama) { return (k || []).map(function (s) { return String(s).toLowerCase(); }).indexOf(String(nama).toLowerCase()); }
  function gambarRekap() {
    var opsiB = ['<option value="semua"' + (REK.bulan === 'semua' ? ' selected' : '') + '>Semua bulan</option>'], d0 = sekarangWib();
    for (var i = 0; i < 12; i++) { var t = new Date(d0.getFullYear(), d0.getMonth() - i, 1), v = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0'); opsiB.push('<option value="' + v + '"' + (REK.bulan === v ? ' selected' : '') + '>' + labelBulan(v) + '</option>'); }
    var ST_OPSI = [['', 'Semua status'], ['DIAJUKAN', 'Nunggu ACC'], ['SIAP_AMBIL', 'Siap ambil'], ['SELESAI', 'Selesai'], ['DITOLAK', 'Ditolak'], ['DIBATALKAN', 'Dibatalkan']];
    var h = kotak('', '<div class="pwSar"><label class="w3-label">Bulan<select class="w3-isian" style="margin-top:6px" data-r="bulan">' + opsiB.join('') + '</select></label><label class="w3-label">Status<select class="w3-isian" style="margin-top:6px" data-r="status">' + ST_OPSI.map(function (o) { return '<option value="' + o[0] + '"' + (REK.status === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
      + '<div class="lb"><input class="w3-isian" data-r="nama" placeholder="Cari nama" aria-label="Cari nama" value="' + esc(REK.nama) + '" autocomplete="off">' + tbl('Cari', 'cariRekap', 'utama') + '</div></div>');
    var D = REK.d;
    if (REK.jalan && !D) return h + memuat();
    if (!D) return h;
    var T = D.total || {}, K = D.kolom || [], B = D.baris || [];
    h += '<div class="pwAng"><div><b>' + ang(T.jumlah) + '</b><span>Tukar sah</span></div><div><b>' + ang(T.poin) + '</b><span>Total poin</span></div><div><b>' + rp(T.rupiah) + '</b><span>Perkiraan</span></div></div>';
    h += '<div class="pwTb" style="margin:0 0 14px">' + tbl('Excel', 'excel', 'kedua', !B.length) + tbl('PDF dan foto bukti', 'pdf', 'kedua', !(B.length && punya('pusatTukarRekapPdf'))) + '</div>';
    if ((D.perBulan || []).length) h += h2('Per bulan', 'ditolak dan batal tidak dihitung') + kotak('', (D.perBulan.length > 1 ? W.kolom(D.perBulan.slice(0, 6).reverse().map(function (b, i, L) { return { n: Number(b.poin) || 0, l: labelBulan(b.bulan).split(' ')[0], t: ang(b.poin), kini: i === L.length - 1 }; }), 'Poin ditukar per bulan') : '') + D.perBulan.map(function (b) { return '<div class="pwB"><span class="tx"><b>' + esc(labelBulan(b.bulan)) + '</b><small>' + ang(b.jumlah) + ' kali tukar · ' + rp(b.rupiah) + '</small></span><span class="pwKn">' + ang(b.poin) + ' poin</span></div>'; }).join(''), 'pwRapat');
    var iN = kolomIdx(K, 'Nama'), iP = kolomIdx(K, 'Peran'), iL = kolomIdx(K, 'Lambung'), iH = kolomIdx(K, 'Hadiah'), iPo = kolomIdx(K, 'Poin'), iT = kolomIdx(K, 'Tgl ajuan'), iS = kolomIdx(K, 'Status'), iA = kolomIdx(K, 'ACC oleh'), iTs = kolomIdx(K, 'Tgl serah'), iD = kolomIdx(K, 'Diserahkan oleh'), iId = kolomIdx(K, 'ID');
    var g = function (r, i) { return i >= 0 ? r[i] : ''; };
    h += h2('Daftar tukar', B.length) + (B.length ? B.slice(0, 300).map(function (r) {
      var st = g(r, iS), id = g(r, iId);
      return '<div class="w3-kotak">' + '<div class="pwAt">' + (B.length > 60 ? '' : ILUS(ikonBarang(g(r, iH)))) + '<div class="tx"><b>' + esc(g(r, iH)) + '</b><small>' + esc(g(r, iN)) + (g(r, iP) ? ' (' + esc(g(r, iP)) + ')' : '') + (g(r, iL) ? ' · ' + esc(g(r, iL)) : '') + '</small>'
        + '<small>Ajuan ' + waktu(g(r, iT)) + (g(r, iA) ? ' · ACC ' + esc(g(r, iA)) : '') + (g(r, iTs) ? ' · diserahkan ' + waktu(g(r, iTs)) + ' oleh ' + esc(g(r, iD)) : '') + '</small>' + lencanaSt(st) + '</div><span class="pwKn">' + ang(g(r, iPo)) + '</span></div>'
        + (st === 'SELESAI' && id && punya('pusatTukarFoto') ? tbs(tbl('Foto bukti', 'foto:' + esc(id))) : '') + '</div>';
    }).join('') : W.kosong({ gambar: 'dokumen', judul: 'Tidak ada data', ket: 'Tidak ada tukar poin untuk saringan ini.' }));
    if (B.length > 300) h += ket('Tampil 300 baris pertama. Semua baris ada di Excel atau PDF.');
    return h;
  }
  function namaBerkas(ext) { return 'Rekap Tukar Poin WHL - ' + (REK.bulan === 'semua' ? 'Semua bulan' : labelBulan(REK.bulan)) + (REK.status ? ' - ' + REK.status : '') + '.' + ext; }
  function excel() {
    var D = REK.d; if (!D) return;
    try {
      var K = (D.kolom || []).slice(), B = D.baris || [], iS = kolomIdx(K, 'Status'), iF = -1;
      K.forEach(function (k, i) { if (/foto|link/i.test(k)) iF = i; });
      var rows = B.map(function (r) {
        var x = r.map(function (v, i) { if (typeof v === 'string' && /^https?:\/\//.test(v)) return { url: v, teks: i === iF ? 'Lihat foto' : 'Buka' }; return v; });
        if (iF < 0) x.push(iS >= 0 && r[iS] === 'SELESAI' ? 'ada (lihat PDF / app)' : '-');
        return x;
      });
      var kepala = iF < 0 ? K.concat(['Foto bukti']) : K, T = D.total || {};
      var sh = [['Tukar poin', [kepala].concat(rows)], ['Per bulan', [['Bulan', 'Jumlah tukar', 'Total poin', 'Perkiraan rupiah']].concat((D.perBulan || []).map(function (b) { return [labelBulan(b.bulan), Number(b.jumlah) || 0, Number(b.poin) || 0, Number(b.rupiah) || 0]; }), [['TOTAL', Number(T.jumlah) || 0, Number(T.poin) || 0, Number(T.rupiah) || 0]])]];
      var b64 = keB64(xlsx(sh));
      simpanBerkas(namaBerkas('xlsx'), b64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); roti('Excel disiapkan.');
    } catch (e) { roti('Excel gagal dibuat: ' + e.message); }
  }
  function pdf() {
    roti('Menyiapkan PDF (foto bukti ikut tertanam)…');
    panggil('pusatTukarRekapPdf', [filter()], 120000).then(function (h) {
      if (habis(h)) return; if (!h || !h.ok || !h.b64) { roti((h && h.pesan) || 'PDF belum bisa dibuat.'); return; }
      simpanBerkas(h.nama || namaBerkas('pdf'), h.b64, 'application/pdf');
    }, function (e) { roti(e.message); });
  }
  function simpanBerkas(nama, b64, mime) {
    if (window.WHL_BERKAS) { window.WHL_BERKAS.buka(nama, b64, mime).catch(function (e) { roti(e.message); }); return; }
    try { var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); var url = URL.createObjectURL(new Blob([u8], { type: mime })), l = document.createElement('a'); l.href = url; l.download = nama; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 120000); } catch (e) { roti('Berkas tidak bisa dibuka: ' + e.message); }
  }
  /* XLSX minimal (sama dengan dokumen.js): zip "stored" + CRC32, sel teks inlineStr, angka n, baris pertama tebal, sel {url,teks} = HYPERLINK */
  var CRC = null;
  function crc32(u8) { if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } var x = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) x = CRC[(x ^ u8[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), bag = [], pusat = [], ofs = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; } function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var nm = enc.encode(f[0]), d = enc.encode(f[1]), c = crc32(d);
      var lok = [].concat(u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(c), u32(d.length), u32(d.length), u16(nm.length), u16(0));
      bag.push(new Uint8Array(lok), nm, d);
      pusat.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(c), u32(d.length), u32(d.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(ofs))), nm);
      ofs += lok.length + nm.length + d.length;
    });
    var cdLen = 0; pusat.forEach(function (a) { cdLen += a.length; });
    var akhir = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdLen), u32(ofs), u16(0)));
    var semua = bag.concat(pusat, [akhir]), tot = semua.reduce(function (s, a) { return s + a.length; }, 0), out = new Uint8Array(tot), p = 0;
    semua.forEach(function (a) { out.set(a, p); p += a.length; });
    return out;
  }
  function xmlEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kolomX(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function lembarX(baris) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
      + baris.map(function (r, i) { return '<row r="' + (i + 1) + '">' + r.map(function (v, j) { var ref = kolomX(j) + (i + 1), st = i === 0 ? ' s="1"' : '';
        if (v && typeof v === 'object' && v.url) { var fu = String(v.url).replace(/"/g, '""'), ft = String(v.teks || 'Buka').replace(/"/g, '""'); return '<c r="' + ref + '" t="str"><f>' + xmlEsc('HYPERLINK("' + fu + '","' + ft + '")') + '</f><v>' + xmlEsc(v.teks || 'Buka') + '</v></c>'; }
        if (v && typeof v === 'object') v = '';
        return typeof v === 'number' && isFinite(v) ? '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>' : '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>'; }).join('') + '</row>'; }).join('')
      + '</sheetData></worksheet>';
  }
  function xlsx(sheets) {
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
      + sheets.map(function (s, i) { return '<sheet name="' + xmlEsc(s[0]) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>';
    var wbr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('')
      + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    var sty = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>'
      + '<cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>';
    var f = [['[Content_Types].xml', ct], ['_rels/.rels', rels], ['xl/workbook.xml', wb], ['xl/_rels/workbook.xml.rels', wbr], ['xl/styles.xml', sty]];
    sheets.forEach(function (s, i) { f.push(['xl/worksheets/sheet' + (i + 1) + '.xml', lembarX(s[1])]); });
    return zip(f);
  }
  function keB64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }

  /* ---------- klik & isian di lapis ---------- */
  function klik(ev) {
    var b = ev.target.closest('[data-p]'); if (!b || !lapisEl || !lapisEl.contains(b)) return; var n = b.getAttribute('data-p');
    if (n === 'tutup') { if (R.bunyi) R.bunyi('tutup'); tutup(); return; }
    if (n === 'ulangPoin') { bukaPoin(); return; }
    if (n === 'ulangKat') { bukaKatalog(); return; }
    if (n === 'katalog') { bukaKatalog(); return; }
    if (n === 'sanggah') { sanggah(); return; } /* v3.36 */
    if (n === 'peringkat') { if (window.WHL_PERINGKAT) window.WHL_PERINGKAT.buka(CTX); return; }
    if (n === 'acc') { bukaAcc(); return; }
    if (n === 'rekap') { bukaRekap(); return; }
    if (n.indexOf('gbLihat:') === 0) { lihatGambar(n.slice(8)); return; } /* poin-gambar-hadiah-20nov */
    if (n.indexOf('gbGanti:') === 0) { bukaGantiGb(n.slice(8)); return; }
    if (n.indexOf('tukar:') === 0) { ajukanTukar(n.slice(6)); return; }
    if (n.indexOf('batal:') === 0) { batalTukar(n.slice(6)); return; }
    if (n.indexOf('foto:') === 0) { lihatFoto(n.slice(5), 'Foto diambil admin saat hadiah diserahkan.'); return; }
    if (n.indexOf('tab:') === 0) { var ut = ['nunggu', 'siap', 'selesai'], dr = ut.indexOf(ACC.tab); ACC.tab = n.slice(4); ACC.yakin = ''; W.pindahTab(lapisEl, gambarUlangAcc, ut.indexOf(ACC.tab) < dr ? -1 : 1); if (ACC.tab === 'selesai' && !ACC.selesai) muatAcc(); return; }
    if (n.indexOf('acc:') === 0) {
      var ia = n.slice(4); if (ACC.kirim) return;
      if (ACC.yakin !== ia) { ACC.yakin = ia; if (R.getar) R.getar(); gambarUlangAcc(); clearTimeout(yakinT); yakinT = setTimeout(function () { if (ACC.yakin === ia) { ACC.yakin = ''; gambarUlangAcc(); } }, 4000); return; } /* pola klik dua kali */
      putus(ia, true, ''); return;
    }
    if (n.indexOf('tolak:') === 0) { ACC.tolak[n.slice(6)] = ''; ACC.yakin = ''; gambarUlangAcc(); var ta = lapisEl.querySelector('[data-tolak="' + n.slice(6) + '"]'); if (ta) ta.focus(); return; }
    if (n.indexOf('tolakBatal:') === 0) { delete ACC.tolak[n.slice(11)]; gambarUlangAcc(); return; }
    if (n.indexOf('tolakKirim:') === 0) { var it = n.slice(11), al = String(ACC.tolak[it] || '').trim(); if (al.length < 3) { roti('Isi alasan penolakan dulu.'); return; } putus(it, false, al); return; }
    if (n.indexOf('hapusFoto:') === 0) { delete ACC.foto[n.slice(10)]; gambarUlangAcc(); return; }
    if (n.indexOf('serah:') === 0) { serah(n.slice(6)); return; }
    if (n === 'cariRekap') { var inp = lapisEl.querySelector('[data-r="nama"]'); REK.nama = inp ? inp.value.trim() : ''; muatRekap(); return; }
    if (n === 'excel') { excel(); return; }
    if (n === 'pdf') { pdf(); return; }
  }
  function ubah(ev) {
    var t = ev.target;
    if (t.hasAttribute('data-foto') && t.files && t.files[0]) {
      var id = t.getAttribute('data-foto'), f = t.files[0]; t.value = '';
      roti('Mengecilkan foto…');
      kompres(f).then(function (d) { ACC.foto[id] = d; gambarUlangAcc(); }, function (e) { roti(e.message); });
      return;
    }
    if (t.hasAttribute('data-r')) { var k = t.getAttribute('data-r'); if (k === 'bulan') { REK.bulan = t.value; muatRekap(); } else if (k === 'status') { REK.status = t.value; muatRekap(); } }
  }
  document.addEventListener('input', function (ev) {
    var t = ev.target; if (!lapisEl || !lapisEl.contains(t)) return;
    if (t.hasAttribute('data-tolak')) ACC.tolak[t.getAttribute('data-tolak')] = t.value;
    if (t.hasAttribute('data-cat')) ACC.catatan[t.getAttribute('data-cat')] = t.value;
  });
  document.addEventListener('keydown', function (ev) { var t = ev.target; if (ev.key === 'Enter' && lapisEl && lapisEl.contains(t) && t.getAttribute('data-r') === 'nama') { REK.nama = t.value.trim(); muatRekap(); } });

  /** tombol Back HP: foto dulu, lalu lapis (dipanggil lewat .ksnKp .kb oleh WHL_KEMBALI; ini cadangan) */
  function kembali() { if (tutupFoto()) return true; if (tutupGb()) return true; return tutup(); } /* poin-gambar-hadiah-20nov: + tutupGb */
  function lupakan() { P = null; P_JALAN = null; KAT = null; ADM = { acc: null, nunggu: 0, t: 0, jalan: false }; ACC = { tab: 'nunggu', d: null, selesai: null, foto: {}, catatan: {}, tolak: {}, yakin: '', kirim: '' }; REK = { bulan: '', status: '', nama: '', d: null, jalan: false }; tutupSemua(); if (window.WHL_POIN_STAF) window.WHL_POIN_STAF.lupakan(); if (window.WHL_KSD) window.WHL_KSD.lupakan(); }

  window.WHL_POIN = { punya: punya, menu: menu, buka: buka, berandaHtml: berandaHtml, bukaNotif: bukaNotif, muat: muat, kembali: kembali, lupakan: lupakan, ilus: ILUS,
    _uji: { infoTukar: infoTukar, ikonBarang: ikonBarang, xlsxB64: function (sh) { return keB64(xlsx(sh)); }, data: function () { return { P: P, ADM: ADM, ACC: ACC, REK: REK, KAT: KAT }; } } };
})();
