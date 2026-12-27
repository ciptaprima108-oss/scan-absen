/* poskontrol-banrevisi.js — revisi-ban-tiket-5des (Armand, 5 Des 2026). BERKAS BARU App WHL (www).
 * "✏️ Revisi ban" untuk tiket GANTI BAN yang sudah SELESAI (salah pilih Ban Baru <-> Lelesan, no seri, merk).
 * Dipanggil dari poskontrol-ban.js (jembatan window.WHL_PK_BANREV): pita di atas papan, tombol di detail tiket selesai,
 * modal jenis 'gbRevisi'. Server: GantiBanRevisi.gs (aksi gbRevisiDaftar / gbRevisiInfo / gbRevisiSimpan).
 * Hak: pengawas / admin / pimpinan (server mengecek lagi). Tanpa berkas ini = App seperti sebelumnya.
 * Konfirmasi = kotak periksa di halaman + tombol tekan 2x (tanpa confirm() bawaan).
 * Penanda: window.WHL_PK_BANREV = {
 */
(function () {
  'use strict';
  var PERAN = ['pimpinan', 'pengawas', 'admin'];
  var AL_CEPAT = ['Tyreman salah pilih jenis ban (harusnya ban baru)', 'Tyreman salah pilih jenis ban (harusnya lelesan)', 'Salah ketik no seri', 'Salah pilih merk'];
  var A = null;
  function e(s) { return A.esc(s); }
  function baku(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function cekSeri(s) {
    var b = baku(s), n = (b.match(/\d/g) || []).length;
    if (!b) return { ok: false, seri: b, pesan: 'No seri kosong.' };
    if (b.length < 8 || b.length > 14) return { ok: false, seri: b, pesan: 'No seri harus 8-14 huruf/angka (sekarang ' + b.length + ').' };
    if (n < 6) return { ok: false, seri: b, pesan: 'No seri minimal berisi 6 angka.' };
    return { ok: true, seri: b, awas: /\d[OI]+\d/.test(b) || /\d{3}[OI]$/.test(b) ? 'Ada huruf O / I di antara angka — maksudnya 0 / 1?' : '' };
  }
  function teksBan(j, m, s) { return [j === 'LELESAN' ? '♻️ LELESAN' : j === 'BARU' ? '🆕 BARU' : (j || '-'), m || '', s || ''].filter(String).join(' '); }
  function gaya() {
    if (document.getElementById('gbrGaya')) return;
    var st = document.createElement('style'); st.id = 'gbrGaya';
    st.textContent = [
      '.gbrPita{display:block;width:100%;text-align:left;font-weight:800;border-radius:14px;padding:9px 12px;margin-bottom:10px;background:var(--panel);border:1px dashed rgba(15,118,110,.55);color:var(--teks);font-size:13px;min-height:44px}',
      '.gbrPita small{display:block;font-weight:700;color:var(--redup);font-size:11.5px}',
      '.gbrKp{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:12px;margin-bottom:10px}',
      '.gbrKp .jd{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:900;margin-bottom:6px}',
      '.gbrKp .skr{font-size:12.5px;line-height:1.45;color:var(--redup);margin-bottom:6px;word-break:break-word}.gbrKp .skr b{color:var(--teks)}',
      '.gbrKp.ubah{border:2px solid #0ea5e9}.gbrKp.mati{opacity:.75}',
      '.gbrBeda{font-size:12.5px;font-weight:800;margin-top:8px;padding:7px 9px;border-radius:10px;background:rgba(14,165,233,.12);color:var(--teks);line-height:1.45;word-break:break-word}',
      '.gbrSeri{font-family:ui-monospace,Consolas,monospace!important;font-weight:800;letter-spacing:1px;text-transform:uppercase}',
      '.gbrMerkLain{text-transform:uppercase}',
      '.gbrWarn{font-size:12.5px;line-height:1.45;border-radius:12px;padding:8px 10px;margin-bottom:10px;background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.45);color:var(--teks)}',
      '.gbrOk{font-size:13px;line-height:1.5;border-radius:12px;padding:9px 11px;margin:8px 0;background:rgba(22,163,74,.1);border:1px solid rgba(22,163,74,.4);color:var(--teks)}',
      '.gbrPer{background:var(--panel);border:2px solid #f59e0b;border-radius:16px;padding:12px;margin:8px 0}.gbrPer h4{margin:0 0 6px;font-size:15px;font-weight:900}',
      '.gbrPer .bar{font-size:13px;line-height:1.5;padding:6px 0;border-top:1px solid var(--garis);word-break:break-word}.gbrPer .bar:first-of-type{border-top:0}',
      '.gbrPer ul{margin:6px 0 0;padding-left:18px;font-size:12.5px;line-height:1.5;color:var(--redup)}',
      '.gbrRw{font-size:12px;line-height:1.45;color:var(--redup);border-top:1px solid var(--garis);padding:6px 0}'
    ].join('');
    document.head.appendChild(st);
  }
  function boleh(s) { return !!s && PERAN.indexOf(s.g) >= 0; }
  function tombolAtas() { gaya(); return '<button type="button" class="gbrPita" data-p="gbRevDaftar">✏️ Revisi ganti ban (salah pilih baru / lelesan, no seri, merk)<small>tiket ganti ban yang selesai 3 hari terakhir</small></button>'; }

  /* ---------- muat ---------- */
  function muatDaftar(m) {
    m.daftar = null;
    A.panggil('gbRevisiDaftar', {}, 60000).then(function (h) { if (A.modal() !== m) return; m.daftar = h && h.ok ? h.daftar : []; m.batasJam = (h && h.batasJam) || 72; if (!(h && h.ok)) m.galat = (h && h.pesan) || 'Gagal memuat.'; A.gambarModal(); },
      function (x) { if (A.modal() !== m) return; m.daftar = []; m.galat = ((x && x.message) || 'Tidak ada sinyal.') + ' Coba lagi.'; A.gambarModal(); });
  }
  function muatInfo(m, ar, id) {
    m.tahap = 'isi'; m.info = null; m.galat = ''; m.isi = {}; m.alasan = m.alasan || '';
    A.panggil('gbRevisiInfo', { armada: ar, id: id }, 60000).then(function (h) {
      if (A.modal() !== m) return;
      if (!(h && h.ok)) { m.galat = (h && h.pesan) || 'Gagal memuat.'; A.gambarModal(); return; }
      m.info = h;
      (h.baris || []).forEach(function (b, i) { var lain = b.merk && (h.merk || []).indexOf(b.merk) < 0; m.isi[i] = { jenis: b.jenis, seri: b.jenis === 'BARU' || mudah() ? b.seriBaru : '', merk: lain ? '__lain' : b.merk, merkLain: lain ? b.merk : '' }; });
      A.gambarModal();
    }, function (x) { if (A.modal() !== m) return; m.galat = ((x && x.message) || 'Tidak ada sinyal.') + ' Coba lagi.'; A.gambarModal(); });
  }

  /* ---------- hitung perubahan ---------- */
  function mudah() { return !!(window.WHL_PK_BANMUDAH && window.WHL_PK_BANMUDAH.aktif()); } /* tiket-ban-mudah-27des */
  function wajibSeri(m, jenis) { if (mudah()) return 1; /* baru dan lelesan sama-sama bernomor */ var w = (m.info && m.info.wajib && m.info.wajib[jenis]) || (jenis === 'BARU' ? { seriBaru: 1 } : { seriBaru: -1 }); return w.seriBaru; }
  function merkDari(x) { return x.merk === '__lain' ? String(x.merkLain || '').toUpperCase().replace(/\s+/g, ' ').trim() : (x.merk || ''); }
  function perubahan(m) {
    var out = [];
    ((m.info && m.info.baris) || []).forEach(function (b, i) {
      if (!b.bisa) return;
      var x = m.isi[i] || {}, merk = merkDari(x), ws = wajibSeri(m, x.jenis), seri = ws === -1 ? '' : baku(x.seri);
      var seriTampil = ws === -1 ? (/^LELESAN-/.test(b.seriBaru) ? b.seriBaru : 'kode LELESAN-… baru') : seri;
      var sama = x.jenis === b.jenis && merk === b.merk && (ws === -1 ? true : seri === baku(b.seriBaru));
      if (sama) return;
      out.push({ i: i, b: b, posisi: b.posisi, jenis: x.jenis, merk: merk, seri: seri, ws: ws, sebelum: teksBan(b.jenis, b.merk, b.seriBaru), sesudah: teksBan(x.jenis, merk, seriTampil) });
    });
    return out;
  }
  function salahIsi(m) {
    var u = perubahan(m);
    if (!u.length) return 'Belum ada yang diubah. Ganti jenis / no seri / merk di posisi yang salah.';
    for (var k = 0; k < u.length; k++) {
      var x = u[k], nm = x.b.singkat + ': ';
      if (!x.jenis) return nm + 'pilih Ban Baru atau Ban Lelesan.';
      if (!x.merk) return nm + 'pilih merk ban.';
      if (x.ws === 1 && !(mudah() && x.seri === baku(x.b.seriBaru))) { var f = cekSeri(x.seri); if (!f.ok) return nm + f.pesan + (x.jenis === 'BARU' ? ' (wajib untuk Ban Baru — lihat foto ban baru)' : ''); }
      if (x.seri && x.seri === baku(x.b.seriLama)) return nm + 'no seri sama dengan ban yang DILEPAS.';
      for (var z = 0; z < k; z++) if (x.seri && u[z].seri === x.seri) return 'No seri ' + x.seri + ' dipakai di 2 posisi.';
    }
    if (String(m.alasan || '').trim().length < 5) return 'Tulis alasan revisi (minimal 5 huruf).';
    return '';
  }
  function spSesudah(m) {
    var nB = 0, nL = 0;
    ((m.info && m.info.baris) || []).forEach(function (b, i) { var x = b.bisa ? (m.isi[i] || {}) : b, j = b.bisa ? x.jenis : b.jenis; if (j === 'BARU') nB++; else nL++; });
    return [nB ? 'Ban baru x' + nB : '', nL ? 'Ban lelesan x' + nL : ''].filter(String).join(', ') || 'Tidak ada';
  }

  /* ---------- tampilan ---------- */
  function kepala(m) { return '<h3>✏️ Revisi ganti ban' + (m.info ? ' <span style="font-weight:900">' + e(m.info.lambung) + '</span>' : '') + '<button type="button" class="tutupX" data-p="tutupModal" aria-label="Tutup">✕</button></h3>'; }
  function htmlDaftar(m) {
    var h = kepala(m) + '<div class="sb">Pilih tiket ganti ban yang salah dicatat. Hanya tiket yang selesai ' + ((m.batasJam || 72) / 24) + ' hari terakhir. Lebih lama dari itu: Form Input Ban (admin ban).</div>';
    if (m.galat) h += '<div class="gbrWarn">⚠️ ' + e(m.galat) + '</div>';
    if (!m.daftar) return h + '<div class="pkaKosong"><span class="putar"></span> Memuat…</div><div class="pkaMsg"></div>';
    if (!m.daftar.length) return h + '<div class="pkaKosong">Tidak ada tiket ganti ban selesai dalam ' + ((m.batasJam || 72) / 24) + ' hari terakhir.</div><div class="pkaMsg"></div>';
    return h + m.daftar.map(function (x) {
      return '<div class="gbTd"><b>' + e(x.lb) + '</b> · selesai ' + e(x.jam) + ' · sisa ' + e(x.sisaJam) + ' jam' + (x.direvisi ? ' · <b style="color:#0ea5e9">sudah pernah direvisi</b>' : '') + '<br>🛞 ' + e(x.pengerja || '-') + '<br>'
        + x.pos.map(function (p) { return e(p.p) + ': ' + (p.j === 'LELESAN' ? '♻️ LELESAN' : '🆕 BARU') + ' ' + e(p.m); }).join(' · ')
        + '<button type="button" class="pkaTombol abu" style="margin-top:6px" data-p="gbRevPilih:' + e(x.ar + '|' + x.id) + '">✏️ Revisi tiket ini</button></div>';
    }).join('') + '<div class="pkaMsg"></div>';
  }
  function kartuPosisi(m, b, i) {
    var x = m.isi[i] || {}, h = '<div class="gbrKp' + (b.bisa ? '' : ' mati') + '" id="gbrKp' + i + '"><div class="jd">🛞 ' + e(b.posisi) + '</div>';
    h += '<div class="skr">Tercatat sekarang: <b>' + e(teksBan(b.jenis, b.merk, b.seriBaru)) + '</b><br>Ban dilepas: ' + e(b.seriLama || '(kosong)') + ' · ' + e(b.alasan || '-') + (b.tglPasang ? ' · pasang ' + e(b.tglPasang) : '')
      + (b.fotoBaru ? '<br>📷 <a href="' + e(b.fotoBaru) + '" target="_blank" rel="noopener">foto ban baru (baca no seri di sini)</a>' : '') + (b.fotoLama ? ' · <a href="' + e(b.fotoLama) + '" target="_blank" rel="noopener">foto ban lama</a>' : '') + '</div>';
    if (!b.bisa) return h + '<div class="gbrWarn">🔒 ' + e(b.sebab) + '</div></div>';
    h += '<div class="pkaLbl">Jenis ban yang SEBENARNYA dipasang</div><div class="gbDua2"><button type="button" data-p="gbRevJenis:' + i + '|BARU" class="' + (x.jenis === 'BARU' ? 'on b' : '') + '">🆕 Ban Baru<small>no seri wajib</small></button><button type="button" data-p="gbRevJenis:' + i + '|LELESAN" class="' + (x.jenis === 'LELESAN' ? 'on l' : '') + '">♻️ Ban Lelesan<small>' + (mudah() ? 'no seri wajib' : 'tanpa no seri') + '</small></button></div>';
    var ws = wajibSeri(m, x.jenis);
    if (x.jenis && ws !== -1) {
      h += '<div class="pkaLbl" style="margin-top:8px">No seri ban ' + (x.jenis === 'BARU' ? 'baru' : 'lelesan') + (ws === 1 ? ' <span class="w">wajib</span>' : '') + '<small>lihat di dinding ban / foto</small></div>'
        + '<input class="pkaIn gbrSeri" data-gbrv="seri:' + i + '" value="' + e(x.seri || '') + '" placeholder="contoh 22603300540" autocomplete="off" autocapitalize="characters" spellcheck="false"><div class="gbCek" id="gbrCek' + i + '">' + cekSeriHtml(x.seri) + '</div>';
    } else if (x.jenis === 'LELESAN') h += '<div class="gbCat">♻️ Lelesan tanpa no seri: Data Ban memakai kode ' + (/^LELESAN-/.test(b.seriBaru) ? '<b>' + e(b.seriBaru) + '</b> (tetap)' : '<b>LELESAN-…</b> baru') + '.</div>';
    var mk = ((m.info && m.info.merk) || []).slice(0, 12);
    if (x.merk && x.merk !== '__lain' && mk.indexOf(x.merk) < 0) mk.unshift(x.merk);
    h += '<div class="pkaLbl" style="margin-top:8px">Merk <span class="w">wajib</span></div><div class="pkaChips">' + mk.map(function (z) { return '<button type="button" data-p="gbRevMerk:' + i + '|' + e(z) + '" class="' + (x.merk === z ? 'on' : '') + '">' + e(z) + '</button>'; }).join('')
      + '<button type="button" data-p="gbRevMerk:' + i + '|__lain" class="' + (x.merk === '__lain' ? 'on' : '') + '">Lainnya…</button></div>'
      + (x.merk === '__lain' ? '<input class="pkaIn gbrMerkLain" style="margin-top:6px" data-gbrv="merk:' + i + '" value="' + e(x.merkLain || '') + '" placeholder="tulis merk" autocomplete="off">' : '');
    var u = perubahan(m).filter(function (z) { return z.i === i; })[0];
    if (u) h += '<div class="gbrBeda">✏️ ' + e(u.sebelum) + '<br>➜ ' + e(u.sesudah) + '</div>';
    return h + '</div>';
  }
  function cekSeriHtml(s) { if (!baku(s)) return ''; var f = cekSeri(s); return f.ok ? (f.awas ? '<span class="wr">⚠ ' + e(f.awas) + '</span>' : '<span class="ok">✓ format benar: ' + e(f.seri) + '</span>') : '<span class="er">' + e(f.pesan) + '</span>'; }
  function htmlIsi(m) {
    var h = kepala(m);
    if (m.galat) h += '<div class="gbrWarn">⚠️ ' + e(m.galat) + '</div>';
    if (!m.info) return h + (m.galat ? '<button type="button" class="pkaTombol abu" data-p="gbRevKembali">‹ Daftar tiket</button>' : '<div class="pkaKosong"><span class="putar"></span> Memuat data ban tiket…</div>') + '<div class="pkaMsg"></div>';
    var f = m.info, lel = (f.baris || []).some(function (b) { return b.jenis === 'LELESAN'; });
    h += '<div class="pkaBox">' + A.baris('Tiket', f.ker) + A.baris('Selesai', f.jamSelesai + ' · ' + (f.pengerja || '-')) + A.baris('Pekerjaan', f.ks) + A.baris('Batas revisi', f.lewat ? 'LEWAT (' + (f.batasJam / 24) + ' hari)' : 'sisa ' + f.sisaJam + ' jam') + '</div>';
    if (f.sebutBaru && lel) h += '<div class="gbrWarn">⚠️ Tiket menyebut <b>BAN BARU</b>, tapi tercatat <b>LELESAN</b>. Kalau yang dipasang memang ban baru, pilih 🆕 Ban Baru dan ketik no serinya.</div>';
    if (f.lewat) return h + '<div class="gbrWarn">🔒 Sudah lewat batas revisi ' + (f.batasJam / 24) + ' hari. Betulkan lewat Form Input Ban (admin ban).</div><div class="pkaMsg"></div>';
    h += (f.baris || []).map(function (b, i) { return kartuPosisi(m, b, i); }).join('');
    h += '<div class="pkaLbl">Alasan revisi <span class="w">wajib</span></div><div class="pkaChips">' + AL_CEPAT.map(function (a, i) { return '<button type="button" data-p="gbRevAl:' + i + '" class="' + (m.alasan === a ? 'on' : '') + '">' + e(a) + '</button>'; }).join('') + '</div>'
      + '<textarea class="pkaIn" id="gbrAlasan" style="margin-top:6px" placeholder="mis. tyreman salah pilih, yang dipasang 2 ban baru dari gudang">' + e(m.alasan || '') + '</textarea>';
    if ((f.riwayat || []).length) h += '<div class="pkaLbl" style="margin-top:10px">Revisi sebelumnya</div>' + f.riwayat.map(function (r) { return '<div class="gbrRw">' + e(r.waktu) + ' · ' + e(r.posisi) + ': ' + e(r.sebelum) + ' ➜ ' + e(r.sesudah) + ' · ' + e(r.oleh) + ' · ' + e(r.alasan) + '</div>'; }).join('');
    return h + '<div class="pkaAksiD"><button type="button" class="pkaTombol" data-p="gbRevCek">Periksa perubahan ›</button>' + (m.dariDaftar ? '<button type="button" class="pkaTombol abu" data-p="gbRevKembali">‹ Daftar tiket</button>' : '') + '</div><div class="pkaMsg"></div>';
  }
  function htmlPeriksa(m) {
    var u = perubahan(m), f = m.info;
    var h = kepala(m) + '<div class="gbrPer"><h4>Periksa dulu sebelum disimpan</h4>' + u.map(function (x) { return '<div class="bar"><b>' + e(x.b.singkat) + '</b><br>sebelum: ' + e(x.sebelum) + '<br>sesudah: <b>' + e(x.sesudah) + '</b></div>'; }).join('')
      + '<div class="bar">Alasan: ' + e(m.alasan) + '<br>Oleh: ' + e((A.saya() || {}).nama || '') + '</div>'
      + '<div class="bar">Yang ikut dibetulkan:<ul><li>DATA BAN ' + e(f.lambung) + ': no seri + merk posisi itu (tanggal pasang & KM ban tetap)</li><li>RIWAYAT BAN + LOG INPUT BAN: tambah baris "revisi" (data lama tidak dihapus)</li>'
      + '<li>Tiket Pos Kontrol: Sparepart jadi <b>' + e(spSesudah(m)) + '</b></li><li>Tab GANTI BAN + log REVISI GANTI BAN (siapa, kapan, sebelum, sesudah)</li></ul></div></div>';
    return h + '<div class="pkaAksiD"><button type="button" class="pkaTombol hj" data-p="gbRevYa">✅ Ya, simpan revisi</button><button type="button" class="pkaTombol abu" data-p="gbRevUlang">‹ Ubah lagi</button></div><div class="pkaMsg"></div>';
  }
  function htmlHasil(m) {
    var r = m.hasil || {};
    return kepala(m) + '<div class="gbrOk">✅ ' + e(r.pesan || 'Revisi tersimpan.') + '</div>' + (r.ubah || []).map(function (x) { return '<div class="gbrRw"><b>' + e(x.singkat) + '</b>: ' + e(x.sebelum) + ' ➜ <b>' + e(x.sesudah) + '</b></div>'; }).join('')
      + (r.ks ? '<div class="pkaBox">' + A.baris('Pekerjaan (baru)', r.ks) + '</div>' : '') + (r.catatan && /gagal|tidak ketemu/.test(r.catatan) ? '<div class="gbrWarn">⚠️ ' + e(r.catatan) + '</div>' : '')
      + '<div class="pkaAksiD"><button type="button" class="pkaTombol" data-p="tutupModal">Kembali ke papan</button></div><div class="pkaMsg"></div>';
  }
  function html(m, t, api) {
    A = api || A; gaya();
    if (!m) return '';
    if (m.tahap === 'daftar') return htmlDaftar(m);
    if (m.tahap === 'periksa') return htmlPeriksa(m);
    if (m.tahap === 'hasil') return htmlHasil(m);
    return htmlIsi(m);
  }

  /* ---------- ketukan ---------- */
  function buka(api, extra) { A = api; A.bukaModal('gbRevisi', null, Object.assign({ tahap: 'daftar', daftar: null, info: null, isi: {}, alasan: '', galat: '' }, extra || {})); return A.modal(); }
  function klik(n, v, b, ev, api) {
    A = api || A; var m = A.modal();
    if (n === 'gbRevDaftar') { var md = buka(A, { tahap: 'daftar' }); muatDaftar(md); return true; }
    if (n === 'gbRevBuka') { var p = String(v || '').split('|'), mb = buka(A, { tahap: 'isi', dariDaftar: false }); muatInfo(mb, p[0], p.slice(1).join('|')); A.gambarModal(); return true; }
    if (!m || m.jenis !== 'gbRevisi') return false;
    if (n === 'gbRevPilih') { var p2 = String(v || '').split('|'); m.dariDaftar = true; muatInfo(m, p2[0], p2.slice(1).join('|')); A.gambarModal(); return true; }
    if (n === 'gbRevKembali') { m.tahap = 'daftar'; m.info = null; m.galat = ''; muatDaftar(m); A.gambarModal(); return true; }
    var pr = String(v || '').split('|'), i = parseInt(pr[0], 10), x = m.isi && m.isi[i];
    if (n === 'gbRevJenis' && x) { x.jenis = pr[1]; A.gambarModal(); A.msg(''); return true; }
    if (n === 'gbRevMerk' && x) { x.merk = pr.slice(1).join('|'); A.gambarModal(); A.msg(''); return true; }
    if (n === 'gbRevAl') { m.alasan = AL_CEPAT[parseInt(v, 10)] || m.alasan; A.gambarModal(); return true; }
    if (n === 'gbRevCek') { var s = salahIsi(m); if (s) { A.msg(s, 'err'); return true; } m.tahap = 'periksa'; A.gambarModal(); return true; }
    if (n === 'gbRevUlang') { m.tahap = 'isi'; A.gambarModal(); return true; }
    if (n === 'gbRevYa') { A.duaKali(b, function () { kirim(m); }); return true; }
    return true;
  }
  function kirim(m) {
    var s = salahIsi(m); if (s) { m.tahap = 'isi'; A.gambarModal(); A.msg(s, 'err'); return; }
    var pos = perubahan(m).map(function (x) { return { posisi: x.posisi, jenis: x.jenis, seriBaru: x.seri, merk: x.merk }; });
    A.kunci(true); A.msg('Menyimpan revisi…');
    A.panggil('gbRevisiSimpan', { armada: m.info.armada, id: m.info.id, alasan: String(m.alasan || '').trim(), posisi: pos }, 120000).then(function (h) {
      A.kunci(false);
      if (A.modal() !== m) return;
      if (!h || !h.ok) { A.msg((h && h.pesan) || 'Gagal menyimpan.', 'err'); return; }
      try { if (window.WHL_RASA) { window.WHL_RASA.bunyi && window.WHL_RASA.bunyi('sukses'); window.WHL_RASA.getar && window.WHL_RASA.getar('sukses'); } } catch (x) { /* */ }
      m.tahap = 'hasil'; m.hasil = h; A.gambarModal(); A.roti('✅ ' + (h.pesan || 'Revisi tersimpan.')); A.muat(true);
    }, function (x) { A.kunci(false); A.msg(((x && x.message) || 'Tidak ada sinyal.') + ' — belum tentu tersimpan. Buka ulang tiketnya untuk cek, lalu coba lagi.', 'err'); });
  }
  /* isian: simpan tiap ketikan, huruf besar & baku saat keluar kotak (bukan tiap ketikan — aturan input kapital di HP) */
  function ubah(ev, api) {
    A = api || A; var m = A.modal(), x = ev.target;
    if (!m || m.jenis !== 'gbRevisi' || !x) return false;
    if (x.id === 'gbrAlasan') { m.alasan = x.value; return true; }
    var a = x.getAttribute && x.getAttribute('data-gbrv'); if (!a) return true;
    var pr = a.split(':'), i = parseInt(pr[1], 10), it = m.isi && m.isi[i]; if (!it) return true;
    if (pr[0] === 'seri') { it.seri = x.value; if (ev.type === 'change') { var f = cekSeri(x.value); if (f.ok) { it.seri = f.seri; x.value = f.seri; } } var w = document.getElementById('gbrCek' + i); if (w) w.innerHTML = cekSeriHtml(it.seri); }
    if (pr[0] === 'merk') { it.merkLain = x.value; if (ev.type === 'change') { it.merkLain = String(x.value || '').toUpperCase().replace(/\s+/g, ' ').trim(); x.value = it.merkLain; } }
    return true;
  }

  window.WHL_PK_BANREV = { versi: 'revisi-ban-tiket-5des', boleh: boleh, tombolAtas: tombolAtas, html: html, klik: klik, ubah: ubah,
    _uji: { cekSeri: cekSeri, perubahan: perubahan, salahIsi: salahIsi, spSesudah: spSesudah, pasang: function (api) { A = api; } } };
})();
