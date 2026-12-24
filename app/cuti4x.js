/* WHL App — CUTI 4x SEBULAN (cuti-4x-hardi-alna-24des, Hesti 24 Des 2026). Pak Fanza: "1 Bulan 4x cuti ... mereka bisa pilih snediri", ACC: "Langsung sah bro".
 *   Kartu di Kehadiran HANYA kalau server mengirim pusatIzinOpsi.cuti4x (Hardi WHL-01014 & Alnawia WHL-01013). Yang lain tidak melihat apa pun.
 *   pusatCuti4x(token, 'lihat', 'yyyy-MM') -> {ok, bulan, namaBulan, bulanBoleh:[{bulan,nama}], bisaUbah, hariIni, jatah, acc, pilihan:[{d,status,kunci,diubah}], hari:[kode], rekan:[{nama,tgl[]}], riwayat:[{tgl,status,waktu,ket}]}
 *   pusatCuti4x(token, 'simpan', 'yyyy-MM|pilihan|pilihan lama') -> {ok, pesan, bareng[]} . Kirim ulang aman (server membandingkan, bukan menambah).
 */
(function () {
  'use strict';
  var API = window.WHL_API, R = window.WHL_RASA || {}, FN = 'pusatCuti4x', TETAP = /^(CUTI|IZIN|SAKIT|DINAS)$/;
  var CTX = null, el = null, D = null, PIL = [], DRAF = {}, HASIL = '', GALAT = '', SIBUK = '', GEN = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function info() { var I = window.WHL_IZIN && window.WHL_IZIN.ringkas ? window.WHL_IZIN.ringkas() : null; return I && I.cuti4x || null; }
  function boleh(S) { S = S || sesi(); return !!(S && S.user && info() && API.Pusat.asli() && API.Pusat.punya(FN)); }
  function panggil(aksi, teks) { var S = sesi(); return API.Pusat.panggil(FN, [S && S.tokenPusat, aksi, teks || ''], aksi === 'simpan' ? 60000 : 45000); }
  function urut(a) { return a.slice().sort(function (x, y) { return x - y; }); }
  function dasar() { return urut(D.pilihan.map(function (p) { return p.d; })); }
  function beda() { return !!D && urut(PIL).join() !== dasar().join(); }
  function p2(n) { return ('0' + n).slice(-2); }
  function tglId(t) { var B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']; return String(t || '').replace(/(\d{4})-(\d{2})-(\d{2})/g, function (_, y, m, d) { return +d + ' ' + B[+m - 1]; }); }
  function hari(d) { return ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][new Date(D.bulan + '-' + p2(d) + 'T00:00:00Z').getUTCDay()]; }
  function gaya() {
    if (document.getElementById('c4Gaya')) return; var st = document.createElement('style'); st.id = 'c4Gaya';
    st.textContent = '.c4Lapis .segmen{margin:2px 0 14px}.c4Sisa{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 4px 12px}.c4Sisa b{font-size:19px;line-height:1.25}.c4Sisa small{display:block;color:var(--redup);font-size:13px;font-weight:600;margin-top:2px}'
      + '.c4Titik{display:flex;gap:6px;flex:none}.c4Titik i{width:16px;height:16px;border-radius:50%;box-shadow:0 0 0 2px var(--garis) inset}.c4Titik i.on{background:var(--utama);box-shadow:none}'
      + '.c4Kal{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}.c4Kal .hd{font-size:11.5px;font-weight:800;color:var(--redup);text-align:center;padding:2px 0}'
      + '.c4Kal button{min-height:52px;padding:4px 0;border-radius:12px;background:var(--panel);color:var(--teks);box-shadow:0 0 0 1px var(--garis) inset;font:inherit;font-size:16px;font-weight:800;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;position:relative;min-width:0}'
      + '.c4Kal button small{font-size:10px;font-weight:800;line-height:1.1}.c4Kal button.on{background:var(--utama);color:#fff;box-shadow:none}.c4Kal button:disabled{background:none;color:var(--redup);opacity:.75}.c4Kal button.on:disabled{background:var(--utama);color:#fff;opacity:.6}'
      + 'html[data-tema="gelap"] .c4Kal button.on{background:#1d62c9}' + '.c4Kal button u{position:absolute;top:5px;right:5px;width:8px;height:8px;border-radius:50%;background:#f59e0b}.c4Ket{display:flex;flex-wrap:wrap;gap:4px 14px;margin:12px 4px 0;font-size:12.5px;color:var(--redup);font-weight:600}.c4Ket i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;background:#f59e0b}.c4Ket i.p{background:var(--utama)}'
      + '.c4Psn{border-radius:14px;padding:12px 14px;margin:14px 0 0;font-size:14px;font-weight:700;line-height:1.4;background:var(--panel2);color:var(--teks)}.c4Psn.ok{background:rgba(22,163,74,.15);color:var(--tHijau)}.c4Psn.awas{background:rgba(255,197,48,.22);color:var(--tKuning)}.c4Psn.salah{background:rgba(220,38,38,.12);color:var(--tMerah)}'
      + '.c4Riw{margin-top:22px}.c4Riw h3{font-size:15px;margin:0 4px 8px}.c4Riw div{display:flex;justify-content:space-between;gap:10px;padding:9px 4px;border-bottom:1px solid var(--garis);font-size:13.5px}.c4Riw small{color:var(--redup);font-size:12px;text-align:right}.c4Riw s{color:var(--redup)}'
      + '.c4Bwh{flex:none;padding:10px 14px calc(12px + env(safe-area-inset-bottom));background:var(--bg);box-shadow:0 -1px 0 var(--garis)}.c4Bwh>div{max-width:532px;margin:0 auto}.c4Bwh .tUtama{margin:0}';
    document.head.appendChild(st);
  }
  function lapis(isi, bawah) {
    if (el && !document.body.contains(el)) el = null;
    if (!el) { gaya(); el = document.createElement('div'); el.className = 'lapis ksnLapis c4Lapis'; document.body.appendChild(el); el.addEventListener('click', klik); requestAnimationFrame(function () { if (el) el.classList.add('tampil'); }); }
    var lama = el.querySelector('.ksnIsi'), y = lama ? lama.scrollTop : 0;
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-c4="tutup" aria-label="Kembali">‹</button><div class="nm">Kehadiran<b>Cuti 4x sebulan</b></div></div><div class="ksnIsi">' + isi + '</div>' + (bawah ? '<div class="c4Bwh"><div>' + bawah + '</div></div>' : '');
    el.querySelector('.ksnIsi').scrollTop = y;
  }
  function tutup() { if (!el) return false; GEN++; simpanDraf(); SIBUK = ''; var d = el; el = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); return true; }
  function simpanDraf() { if (D) { if (beda()) DRAF[D.bulan] = { pil: PIL.slice(), dasar: dasar().join() }; else delete DRAF[D.bulan]; } }
  function bulanHtml() { return D && D.bulanBoleh.length > 1 ? '<div class="segmen">' + D.bulanBoleh.map(function (b) { return '<button type="button" data-c4="bulan:' + esc(b.bulan) + '" class="' + (b.bulan === D.bulan ? 'on' : '') + '"' + (SIBUK ? ' disabled' : '') + '>' + esc(D.bulanBoleh.length > 2 ? b.nama.slice(0, 3) + b.nama.slice(-5) : b.nama) + '</button>'; }).join('') + '</div>' : ''; }
  function muat(ym, tenang) {
    var g = ++GEN; if (!tenang) { HASIL = ''; D = null; lapis(R.kerangka ? R.kerangka('daftar') : '<div class="kartu"><span class="putar"></span> Memuat…</div>'); }
    return panggil('lihat', ym).then(function (h) {
      if (g !== GEN || !el) return; if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; } if (!h || h.ok === false) throw new Error((h && h.pesan) || 'Belum bisa dimuat.');
      D = h; PIL = dasar(); var dr = DRAF[D.bulan]; if (dr && dr.dasar === dasar().join()) PIL = dr.pil.slice(); else delete DRAF[D.bulan]; gambar();
    }).catch(function (e) { if (g !== GEN || !el) return; if (tenang) { roti('Pilihan tersimpan, tampilan belum diperbarui.'); return; } lapis('<div class="kartu kosongKm"><b>Belum bisa dimuat</b><small>' + esc(e.message) + '</small><button type="button" class="tKecil" data-c4="ulang:' + esc(ym || '') + '" style="margin-top:10px">Coba lagi</button></div>'); });
  }
  function gambar() {
    if (!D) return; var sisa = D.jatah - PIL.length, P = {}, rk = {}, sama = []; D.pilihan.forEach(function (p) { P[p.d] = p; });
    D.rekan.forEach(function (r) { r.tgl.forEach(function (d) { rk[d] = r.nama; }); var s = PIL.filter(function (d) { return r.tgl.indexOf(d) >= 0; }); if (s.length) sama.push('Tanggal ' + urut(s).join(', ') + ' sama dengan ' + r.nama + '. Tetap boleh disimpan.'); });
    var t = '', n; for (n = 0; n < D.jatah; n++) t += '<i class="' + (n < PIL.length ? 'on' : '') + '"></i>';
    var h = bulanHtml() + '<div class="c4Sisa"><div><b>' + (sisa > 0 ? 'Sisa ' + sisa + ' dari ' + D.jatah + ' hari' : 'Jatah ' + D.jatah + ' hari penuh') + '</b><small>' + (D.bisaUbah ? 'Ketuk tanggal yang kamu mau cuti.' : 'Bulan ini tidak bisa diubah.') + '</small></div><div class="c4Titik" aria-hidden="true">' + t + '</div></div>';
    var kos = (new Date(D.bulan + '-01T00:00:00Z').getUTCDay() + 6) % 7;
    h += '<div class="c4Kal">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (x) { return '<span class="hd">' + x + '</span>'; }).join('') + new Array(kos + 1).join('<span></span>')
      + D.hari.map(function (k, i) {
        var d = i + 1, on = PIL.indexOf(d) >= 0, p = P[d], lewat = D.bulan + '-' + p2(d) <= D.hariIni, tetap = !p && TETAP.test(k), kunci = !D.bisaUbah || lewat || tetap || !!SIBUK;
        var ket = on ? (p ? (p.status === 'MENUNGGU' ? 'tunggu' : p.diubah ? esc(p.diubah.toLowerCase()) : 'cuti') : 'baru') : tetap ? esc(k.toLowerCase()) : '';
        return '<button type="button" data-c4="tgl:' + d + '" class="' + (on ? 'on' : '') + '"' + (kunci ? ' disabled' : '') + ' aria-pressed="' + on + '" aria-label="' + hari(d) + ' ' + d + ' ' + esc(D.namaBulan) + (ket ? ', ' + ket : '') + '">' + d + (ket ? '<small>' + ket + '</small>' : '') + (rk[d] ? '<u></u>' : '') + '</button>';
      }).join('') + '</div>';
    if (D.rekan.length) h += '<div class="c4Ket">' + D.rekan.map(function (r) { return '<span><i></i>' + esc(r.nama) + ' cuti: ' + r.tgl.join(', ') + '</span>'; }).join('') + '</div>';
    if (GALAT) h += '<div class="c4Psn salah" role="alert">' + esc(GALAT) + '</div>';
    if (HASIL && !beda()) h += '<div class="c4Psn ok" role="status">' + esc(HASIL) + '</div>';
    if (sama.length) h += '<div class="c4Psn awas">' + sama.map(esc).join('<br>') + '</div>';
    var ub = D.pilihan.filter(function (p) { return p.diubah; }); if (ub.length) h += '<div class="c4Psn awas">Tanggal ' + ub.map(function (p) { return p.d + ' jadi ' + esc(p.diubah); }).join(', ') + ' di roster, diubah operator. Tanya Pak Fanza kalau tidak sesuai.</div>';
    if (D.riwayat.length) h += '<div class="c4Riw"><h3>Riwayat</h3>' + D.riwayat.map(function (r) { var s = { DISETUJUI: 'sah', MENUNGGU: 'menunggu ACC', DITOLAK: 'ditolak', DIBATALKAN: 'dibatalkan' }[r.status] || r.status, mati = r.status === 'DIBATALKAN' || r.status === 'DITOLAK'; return '<div><span>' + (mati ? '<s>' : '<b>') + esc(tglId(r.tgl)) + (mati ? '</s>' : '</b>') + ' ' + esc(r.ket ? tglId(r.ket) : s) + '</span><small>' + esc(tglId(r.waktu)) + '</small></div>'; }).join('') + '</div>';
    var b = beda(), tb = SIBUK ? 'Menyimpan…' : !PIL.length ? 'Lepas semua tanggal' : (D.acc ? 'Ajukan ' : 'Simpan ') + PIL.length + ' tanggal';
    lapis(h, D.bisaUbah && (b || SIBUK) ? '<button type="button" class="tUtama" data-c4="simpan"' + (SIBUK ? ' disabled' : '') + '>' + tb + '</button>' : '');
  }
  function simpan() {
    if (SIBUK || !beda()) return; var g = GEN, ym = D.bulan; SIBUK = 'simpan'; GALAT = ''; gambar();
    panggil('simpan', ym + '|' + urut(PIL).join() + '|' + dasar().join()).then(function (h) {
      if (h && h.ok) { delete DRAF[ym]; if (API.Pusat.lupakanSimpanan) API.Pusat.lupakanSimpanan(); /* simpanan 20 dtk pusatIzinOpsi: kartu langsung benar */ if (window.WHL_IZIN && window.WHL_IZIN.muat) window.WHL_IZIN.muat(); }
      if (g !== GEN || !el) return; SIBUK = '';
      if (h && h.login === false) { tutup(); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); return; }
      if (!h || !h.ok) { GALAT = (h && h.pesan) || 'Belum tersimpan.'; if (h && h.basi) { roti(GALAT); GALAT = ''; delete DRAF[ym]; D = null; muat(ym); return; } gambar(); return; }
      if (R.getar) R.getar(); HASIL = h.pesan + (D.acc || h.tertunda || !PIL.length ? '' : ' Sudah masuk roster.'); D.pilihan = urut(PIL).map(function (d) { var a = D.pilihan.filter(function (p) { return p.d === d; })[0]; return a || { d: d, status: h.acc ? 'MENUNGGU' : 'DISETUJUI', kunci: false, diubah: '' }; }); gambar(); muat(ym, true);
    }, function (e) { if (g !== GEN || !el) return; SIBUK = ''; GALAT = 'Belum tentu tersimpan: ' + e.message + ' Tekan Simpan lagi, tidak akan dobel.'; gambar(); });
  }
  function klik(ev) {
    var b = ev.target.closest('[data-c4]'); if (!b || !el || !el.contains(b) || b.disabled) return; var n = b.getAttribute('data-c4');
    if (n === 'tutup') { if (R.bunyi) R.bunyi('tutup'); tutup(); return; }
    if (n === 'simpan') { simpan(); return; }
    if (SIBUK) return;
    if (n.indexOf('ulang:') === 0) { muat(n.slice(6)); return; }
    if (n.indexOf('bulan:') === 0) { if (n.slice(6) !== D.bulan) { simpanDraf(); GALAT = ''; muat(n.slice(6)); } return; }
    if (n.indexOf('tgl:') === 0) {
      var d = +n.slice(4), i = PIL.indexOf(d); GALAT = '';
      if (i >= 0) PIL.splice(i, 1); else if (PIL.length >= D.jatah) { roti('Jatah ' + D.jatah + ' hari sudah penuh. Lepas satu tanggal dulu.'); return; } else PIL.push(d);
      if (R.getar) R.getar(); gambar(); var f = el.querySelector('[data-c4="tgl:' + d + '"]'); if (f) f.focus({ preventScroll: true });
    }
  }
  function buka(ctx) { CTX = ctx || CTX; if (!boleh()) { roti('Menu ini belum tersedia.'); return; } GALAT = ''; muat(info().bulan); }
  function kartuHtml(kartuHadir) {
    var I = info(); if (!I) return '';
    return kartuHadir('jadwal', 'Cuti 4x sebulan', 'Pilih sendiri tanggal cutimu.', [I.jatah + ' hari per bulan, tidak menumpuk ke bulan berikutnya.', I.acc ? 'Berlaku sesudah di-ACC. Bisa diganti selama tanggalnya belum lewat.' : 'Langsung sah dan masuk roster. Bisa diganti selama tanggalnya belum lewat.'],
      '<div class="status" style="margin-top:10px"><span class="chip' + (I.sisa ? ' kuning' : ' hijau') + '">' + esc(I.namaBulan) + ': ' + (I.sisa ? 'sisa ' + I.sisa + ' hari' : 'sudah dipilih semua') + '</span></div><div class="hdTombol"><button type="button" class="tUtama" data-c4-buka="1">Pilih tanggal</button></div>');
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-c4-buka]'); if (!b) return; if (R.getar) R.getar(); buka(CTX); });
  window.WHL_CUTI4X = { boleh: boleh, buka: buka, tutup: tutup, kartuHtml: kartuHtml, pasang: function (c) { CTX = c || CTX; }, kembali: tutup, lupakan: function () { D = null; PIL = []; DRAF = {}; HASIL = GALAT = SIBUK = ''; tutup(); } };
})();
