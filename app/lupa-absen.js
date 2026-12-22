/* putus-lupa-absen-13des (Hesti, 13 Des 2026): bagian "Lupa absen pulang" di layar Persetujuan lembur (Terima / Tolak, pimpinan) + layar hasil untuk karyawan.
 * Server: pusatLemburSendiri 'lupaAntre' / 'lupaPutus' / 'lupaSaya' (LupaAbsenPutus.gs). Server lama = bagian ini tidak tampil. Isi digambar di kotaknya sendiri supaya ketikan alasan tidak hilang. */
(function () {
  'use strict';
  var R = window.WHL_RASA || {}, CTX = null, D = null, FOKUS = '', MUAT = false, GALAT = '', N = 0, yakin = '', tolak = '', TEKS = {}, JALAN = {}, SAYA = null, layar = null, NS = 0; /* bersih-bug-23des: NS = nomor muat layar karyawan */
  var ST = { MENUNGGU: ['kuning', 'Menunggu'], DITERIMA: ['hijau', 'Diterima'], DITOLAK: ['merah', 'Ditolak'] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function titik(j) { return String(j || '').replace(':', '.'); }
  function tgl(t) { var m = String(t || '').match(/^\d{4}-(\d{2})-(\d{2})/); return m ? m[2] + '/' + m[1] : ''; }
  function kapan(w) { return w ? tgl(w) + ' pukul ' + titik(String(w).slice(11, 16)) : ''; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function panggil(aksi, arg, ms) { var S = CTX && CTX.sesi(); return window.WHL_API.Pusat.panggil('pusatLemburSendiri', [S && S.tokenPusat, aksi, arg], ms || 30000); }
  function punya() { var X = window.WHL_API && window.WHL_API.Pusat; return !!(X && X.punya('pusatLemburSendiri')); }
  function khusus(id) { return /^(LP\d|lsdj_)/.test(String(id || '')); }

  /* ---------- pimpinan: bagian di layar Persetujuan ---------- */
  function mulai(id) { FOKUS = khusus(id) ? String(id) : ''; D = null; GALAT = ''; yakin = ''; tolak = ''; TEKS = {}; }
  function muat(ctx) {
    CTX = ctx || CTX; if (!punya()) return; var n = ++N; MUAT = true; GALAT = ''; gambar();
    panggil('lupaAntre', FOKUS).then(function (h) { if (n !== N) return; MUAT = false; if (h && h.ok && h.lupa) D = h; else { D = null; GALAT = h && h.ok === false && !h.tolak && !/tidak dikenal/i.test(h.pesan || '') ? h.pesan || 'Belum bisa dimuat.' : ''; } gambar(); },
      function (e) { if (n !== N) return; MUAT = false; GALAT = (e && e.message) || 'Belum bisa dimuat.'; gambar(); });
  }
  function fokusId() { return FOKUS && D && D.satu ? D.satu.id : ''; }
  function rinci(a) {
    return '<div class="lbKecil">' + esc(tgl(a.tanggal)) + ' · masuk <b>' + esc(titik(a.masuk)) + '</b> · jadwal pulang ' + esc(titik(a.roster)) + '<br>Pulang sebenarnya <b>' + esc(titik(a.pulang)) + '</b>' + (a.pulangTgl && a.pulangTgl !== a.tanggal ? ' (' + esc(tgl(a.pulangTgl)) + ')' : '')
      + '<br>Alasan: ' + esc(a.alasan) + '<br>Dikirim ' + esc(kapan(a.dikirim)) + (a.lembur ? '<br>' + esc(a.lembur) : '') + '</div>' + (a.catatan || []).map(function (c) { return '<div class="lbKecil" style="color:var(--tMerah,var(--merah));font-weight:800">' + esc(c) + '</div>'; }).join('');
  }
  function hasil(a) { return a.status === 'MENUNGGU' ? '' : '<div class="lbKecil">' + (a.status === 'DITERIMA' ? 'Diterima' : 'Ditolak') + ' oleh <b>' + esc(a.oleh || '-') + '</b>' + (a.waktuPutus ? ', ' + esc(kapan(a.waktuPutus)) : '') + (a.alasanPutus ? '<br>Alasan ditolak: ' + esc(a.alasanPutus) : '') + '</div>'; }
  function kartu(a, aksi) {
    var w = ST[a.status] || ['abu', a.status], id = esc(a.id), t = tolak === a.id, j = !!JALAN[a.id];
    return '<div class="lbKartu" data-lpid="' + id + '"><div class="lbAtas"><b>' + esc(a.nama) + '</b>' + (aksi ? '<small class="lbKecil">' + esc(a.jabatan) + '</small>' : '<em class="notaSt ' + w[0] + '">' + esc(w[1]) + '</em>') + '</div>' + rinci(a) + hasil(a)
      + (!aksi ? '' : a.milik ? '<div class="lbKecil" style="margin-top:8px;font-weight:800">Penjelasan sendiri, diputus pimpinan lain.</div>'
        : t ? '<textarea class="isian" data-lpteks="' + id + '" rows="2" maxlength="200" aria-label="Alasan ditolak" placeholder="Alasan ditolak (wajib)" style="margin-top:8px">' + esc(TEKS[a.id] || '') + '</textarea><div class="lbTombol"><button type="button" class="tKecil" data-lp="batal">Batal</button><button type="button" class="tolak" data-lp="kirimTolak:' + id + '"' + (j ? ' disabled' : '') + '>' + (j ? 'Menyimpan…' : 'Kirim penolakan') + '</button></div>'
          : '<div class="lbTombol"><button type="button" class="tolak" data-lp="tolak:' + id + '"' + (j ? ' disabled' : '') + '>Tolak</button><button type="button" class="tUtama' + (yakin === a.id ? ' yakin' : '') + '" data-lp="terima:' + id + '"' + (j ? ' disabled' : '') + '>' + (j ? 'Menyimpan…' : yakin === a.id ? 'Ketuk lagi' : 'Terima') + '</button></div>') + '</div>';
  }
  function isi() {
    if (!punya() || (!D && !MUAT && !GALAT)) return '';
    var kp = function (t, n) { return '<h2 class="bagW">' + t + (n == null ? '' : ' <span>' + n + '</span>') + '</h2>'; };
    if (!D) return kp('Lupa absen pulang') + '<div class="kartu lbKosong">' + (MUAT ? '<span class="putar"></span> Memuat…' : esc(GALAT) + '<br><button type="button" class="tKecil" data-lp="ulang" style="margin-top:10px;min-height:44px">Coba lagi</button>') + '</div>';
    var f = fokusId(), L = D.list || [], A = f ? L.filter(function (a) { return a.id === f; }).concat(L.filter(function (a) { return a.id !== f; })) : L, h = '';
    if (f && D.satu.status !== 'MENUNGGU') h += kp('Dari notifikasi') + '<div class="kartu">' + kartu(D.satu, false) + '</div>';
    h += kp('Lupa absen pulang', L.length);
    h += L.length ? '<div class="lbKecil" style="margin:0 4px 10px">Terima = jam pulangnya sah. Lembur tetap diajukan dan di-ACC sendiri. Tolak = lembur susulan shift itu tidak bisa diajukan lagi; absen, telat, dan lembur yang sudah di-ACC tidak berubah.</div><div class="kartu">' + A.map(function (a) { return kartu(a, true); }).join('') + '</div>'
      : '<div class="kartu lbKosong">Tidak ada penjelasan yang menunggu.</div>';
    var S = (D.selesai || []).filter(function (a) { return !(f && a.id === f); });
    return h + (S.length ? kp('Lupa absen, baru diputus') + '<div class="kartu">' + S.map(function (a) { return kartu(a, false); }).join('') + '</div>' : '');
  }
  function html() { return '<div data-lpkotak="1">' + isi() + '</div>'; }
  function gambar() { var k = document.querySelector('.lbLapis [data-lpkotak]'); if (k) k.innerHTML = isi(); }
  function diAtas() { return !!FOKUS; }
  function putus(id, kep, al) {
    if (JALAN[id]) return; JALAN[id] = 1; yakin = ''; gambar();
    panggil('lupaPutus', { id: id, keputusan: kep, alasan: al || '' }, 45000).then(function (h) {
      delete JALAN[id]; if (!h || (!h.ok && !h.sudah)) { if (R.bunyi) R.bunyi('gagal'); roti((h && h.pesan) || 'Belum bisa disimpan.'); gambar(); return; }
      if (R.bunyi) R.bunyi(h.ok ? 'sukses' : 'gagal'); roti(h.pesan); tolak = ''; delete TEKS[id];
      if (D) { var a = (D.list || []).filter(function (x) { return x.id === id; })[0]; D.list = (D.list || []).filter(function (x) { return x.id !== id; }); if (h.item) { if (a) h.item.lembur = a.lembur; if (D.satu && D.satu.id === id) D.satu = h.item; D.selesai = [h.item].concat((D.selesai || []).filter(function (x) { return x.id !== id; })).slice(0, 5); } }
      gambar();
    }, function (e) { delete JALAN[id]; if (R.bunyi) R.bunyi('gagal'); roti('Koneksi putus (' + ((e && e.message) || '') + '). Daftar dimuat ulang, cek apakah sudah tersimpan.'); muat(); });
  }

  /* ---------- karyawan: hasil penjelasannya ---------- */
  function saya(ctx) {
    CTX = ctx || CTX; if (!punya()) return false; SAYA = null; GALAT = ''; var ns = ++NS; if (layar && !document.body.contains(layar)) layar = null; /* bersih-bug-23des: layar disapu dari luar */
    if (!layar) { layar = document.createElement('div'); layar.className = 'lapis ksnLapis lpLapis'; document.body.appendChild(layar); requestAnimationFrame(function () { if (layar) layar.classList.add('tampil'); }); }
    gambarSaya(); panggil('lupaSaya', null).then(function (h) { if (ns !== NS) return; if (h && h.ok && h.lupa) SAYA = h.list || []; else GALAT = (h && h.pesan) || 'Belum bisa dimuat.'; gambarSaya(); }, function (e) { if (ns !== NS) return; GALAT = (e && e.message) || 'Belum bisa dimuat.'; gambarSaya(); });
    return true;
  }
  function gambarSaya() {
    if (!layar) return;
    var h = !SAYA ? '<div class="kartu lbKosong" style="text-align:center">' + (GALAT ? esc(GALAT) + '<br><button type="button" class="tKecil" data-lp="sayaUlang" style="margin-top:10px;min-height:44px">Coba lagi</button>' : '<span class="putar"></span> Memuat…') + '</div>'
      : !SAYA.length ? '<div class="kartu lbKosong" style="text-align:center">Belum ada penjelasan lupa absen pulang.</div>' : '<div class="kartu">' + SAYA.map(function (a) { return kartu(a, false); }).join('') + '</div><div class="lbKecil" style="margin:10px 4px">Jam pulang yang diterima belum berarti lembur. Lembur tetap diajukan dan di-ACC sendiri.</div>';
    if (window.WHL_LEMBUR && window.WHL_LEMBUR.gaya) window.WHL_LEMBUR.gaya();
    layar.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-lp="sayaTutup" aria-label="Kembali">‹</button><div class="nm">Kehadiran<b>Lupa absen pulang</b></div></div><div class="ksnIsi">' + h + '</div>';
  }
  function tutup() { if (!layar) return false; var d = layar; layar = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  /** bersih-bug-23des: keluar akun / kunci 4 jam -> data akun lama dibuang, jawaban telat diabaikan */
  function lupakan() { NS++; N++; mulai(''); MUAT = false; JALAN = {}; SAYA = null; tutup(); }
  /** Tombol di kartu Lembur karyawan (lembursendiri.js). ringkas = ST.lupa dari server: {status, tanggal}. */
  function tombolSaya(x) { return x && x.tanggal ? '<button type="button" class="lsdTb" data-lp="saya">Lupa absen pulang ' + esc(tgl(x.tanggal)) + ': ' + esc((ST[x.status] || ['', x.status])[1]) + '</button>' : ''; }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-lp]'); if (!b) return; var n = b.getAttribute('data-lp'), i = n.indexOf(':'), id = i > 0 ? n.slice(i + 1) : ''; n = i > 0 ? n.slice(0, i) : n;
    if (n === 'ulang') muat(); else if (n === 'saya' || n === 'sayaUlang') saya(); else if (n === 'sayaTutup') tutup();
    else if (n === 'batal') { tolak = ''; gambar(); }
    else if (n === 'tolak') { tolak = id; yakin = ''; gambar(); var e = document.querySelector('[data-lpteks]'); if (e) e.focus(); }
    else if (n === 'kirimTolak') { var al = String(TEKS[id] || '').trim(); if (al.length < 3) { roti('Tulis alasan penolakan.'); return; } putus(id, 'TOLAK', al); }
    else if (n === 'terima') { if (yakin !== id) { yakin = id; tolak = ''; if (R.getar) R.getar(); gambar(); setTimeout(function () { if (yakin === id) { yakin = ''; gambar(); } }, 4000); return; } putus(id, 'TERIMA', ''); }
  });
  document.addEventListener('input', function (ev) { var k = ev.target.getAttribute && ev.target.getAttribute('data-lpteks'); if (k) TEKS[k] = ev.target.value; });
  window.WHL_LUPA = { khusus: khusus, mulai: mulai, muat: muat, html: html, diAtas: diAtas, saya: saya, tutup: tutup, lupakan: lupakan, tombolSaya: tombolSaya };
})();
