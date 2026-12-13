/* layar-lembur-diputus-13des (Hesti, 13 Des 2026): isi layar Persetujuan lembur waktu ajuan dari notifikasi sudah diputus / daftar kosong.
 * Dipakai lembur.js. Server: pusatLemburSendiri 'notif' (baca saja). Server lama / gagal = layar lama apa adanya. */
(function () {
  'use strict';
  var FOKUS = '', INFO = null, SIBUK = false, N = 0;
  var ST = { MENUNGGU: ['kuning', 'Menunggu ACC'], DISETUJUI: ['hijau', 'Disetujui'], DITOLAK: ['merah', 'Ditolak'], DICABUT: ['merah', 'Dicabut'], KEDALUWARSA: ['abu', 'Kedaluwarsa'] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function titik(j) { return String(j || '').replace(':', '.'); }
  function koma(n) { return String(n == null ? '' : n).replace('.', ','); }
  function tgl(t) { var m = String(t || '').match(/^\d{4}-(\d{2})-(\d{2})/); return m ? m[2] + '/' + m[1] : ''; }
  function kapan(w) { return w ? tgl(w) + ' pukul ' + titik(String(w).slice(11, 16)) : ''; }
  function ada(L) { return !!FOKUS && (L || []).some(function (a) { return a.id === FOKUS; }); }
  function mulai(id) { FOKUS = String(id || ''); INFO = null; SIBUK = false; N++; }
  /** Ajuan dari notifikasi ditaruh paling atas. */
  function urut(L) { return ada(L) ? L.filter(function (a) { return a.id === FOKUS; }).concat(L.filter(function (a) { return a.id !== FOKUS; })) : L; }
  /** Dipanggil sesudah daftar dimuat / ada keputusan: perlu keterangan? ambil dari server lalu gambar(). */
  function cek(L, token, gambar) {
    if (!L || (L.length && (!FOKUS || ada(L)))) { INFO = null; return; }
    var X = window.WHL_API && window.WHL_API.Pusat; if (!X || !X.punya('pusatLemburSendiri')) return;
    var n = ++N; SIBUK = true; gambar();
    X.panggil('pusatLemburSendiri', [token, 'notif', FOKUS], 25000).then(function (h) { if (n !== N) return; SIBUK = false; INFO = h && h.ok && h.notif ? h : null; gambar(); }, function () { if (n !== N) return; SIBUK = false; INFO = null; gambar(); });
  }
  function baris(a) {
    var w = ST[a.status] || ['abu', a.status], siapa = a.status === 'KEDALUWARSA' ? 'Tidak diputus siapa pun' + (a.catatan ? ': ' + esc(a.catatan) : '')
      : a.status === 'MENUNGGU' ? 'Masih menunggu, diajukan ' + esc(kapan(a.waktu)) : esc(w[1]) + ' oleh <b>' + esc(a.oleh || '-') + '</b>' + (a.waktu ? ', ' + esc(kapan(a.waktu)) : '') + (a.lewatWeb ? ' (lewat web Absensi)' : '') + (a.catatan ? '<br>Alasan: ' + esc(a.catatan) : '');
    return '<div class="lbKartu"><div class="lbAtas"><b>' + esc(a.nama) + '</b><em class="notaSt ' + w[0] + '">' + esc(w[1]) + '</em></div><div class="lbKecil">' + esc(tgl(a.tanggal)) + (a.mulai ? ' · <b>' + esc(titik(a.mulai)) + '–' + esc(titik(a.sampai)) + '</b>' : '') + (a.jam ? ' (' + esc(koma(a.jam)) + ' jam)' : '') + '<br>' + siapa + (a.alasan ? '<br>Pekerjaan: ' + esc(a.alasan) : '') + '</div></div>';
  }
  function kepala(t) { return '<h2 class="bagW">' + t + '</h2>'; }
  /** HTML di atas daftar: ajuan dari notifikasi yang tidak lagi menunggu. */
  function atas(L) {
    if (!FOKUS || ada(L)) return '';
    if (SIBUK) return kepala('Dari notifikasi') + '<div class="kartu lbKosong"><span class="putar"></span> Mencari ajuannya…</div>';
    var s = INFO && INFO.satu; if (!s) return '';
    if (s.jenis === 'hilang') return kepala('Dari notifikasi') + '<div class="kartu lbKosong">Ajuan ini tidak ditemukan lagi di daftar lembur.</div>';
    if (s.jenis === 'lupa') return kepala('Lupa absen pulang') + '<div class="kartu"><div class="lbKartu"><div class="lbAtas"><b>' + esc(s.nama) + '</b><em class="notaSt abu">Pemberitahuan</em></div><div class="lbKecil">' + esc(tgl(s.tanggal)) + ' · masuk <b>' + esc(titik(s.masuk)) + '</b> · jadwal pulang ' + esc(titik(s.roster)) + '<br>Pulang sebenarnya <b>' + esc(titik(s.pulang)) + '</b><br>Alasan: ' + esc(s.alasan) + '<br>Dikirim ' + esc(kapan(s.waktu)) + '</div><div class="lbKecil" style="margin-top:8px">Ini bukan ajuan lembur, jadi tidak ada yang perlu di-ACC di sini.</div></div></div>';
    return kepala('Dari notifikasi') + '<div class="kartu">' + baris(s) + '</div>';
  }
  /** HTML di bawah tulisan kosong: keputusan 3 hari terakhir. */
  function bawah(L) {
    if (L && L.length) return '';
    if (SIBUK && !FOKUS) return '<div class="kartu lbKosong"><span class="putar"></span> Memuat keputusan terakhir…</div>';
    var D = ((INFO && INFO.diputus) || []).filter(function (a) { return !(INFO.satu && INFO.satu.id === a.id); });
    return D.length ? kepala('Baru diputus') + '<div class="kartu">' + D.map(baris).join('') + '</div>' : '';
  }
  window.WHL_LBPUTUS = { mulai: mulai, urut: urut, cek: cek, atas: atas, bawah: bawah };
})();
