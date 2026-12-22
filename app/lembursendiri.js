/* WHL App — LEMBUR AJUKAN SENDIRI + LAYAR "ABSEN PULANG DULU" (v3.85, lembur-aju-sendiri-1des, Hesti 1 Des 2026; permintaan Reza).
 * Server: pusatLemburSendiri [token, 'status' | 'ajukan' | 'jelaskan', arg] (LemburSendiri.gs). Saklar server LEMBUR_AJU_SENDIRI MATI = file ini diam.
 * 1) Gerbang: shift terakhir ada absen Masuk tanpa Pulang & lewat jam pulang + 60 mnt -> layar penghalang di atas semua layar (#layarApp inert):
 *    "Absen pulang sekarang" (layar absen biasa: jam server + cek lokasi / Fake GPS tetap) atau "Saya lupa absen pulang – jelaskan ke atasan"
 *    (ke Pak Fanza WHL-01001 + Pak Reza WHL-01003, semua divisi; BUKAN HRD/Adel). Sesudah absen pulang / penjelasan terkirim -> lepas.
 * 2) Kartu Lembur: sesudah jam selesai shift (belum absen pulang) tombol "Ajukan lembur" -> form: minta berapa jam (jam mulai = jam ajuan dikirim, jam server),
 *    KETERANGAN kenapa harus lembur (wajib) + FOTO BUKTI (wajib) -> tombol Kirim baru aktif kalau semua ✓ (tidak lengkap = tertahan di HP, tidak sampai ke pimpinan).
 * Tanpa alert/confirm/prompt. Data hanya di memori.
 */
(function () {
  'use strict';
  var API = window.WHL_API, FN = 'pusatLemburSendiri';
  var O = null, CTX = null, ST = null, cekJalan = false, cekTerakhir = 0, gerbang = null, lapisEl = null, F = null, sibuk = false, GEN = 0; /* bersih-bug-23des: naik tiap lupakan() */
  function layarLepas() { if (lapisEl && !document.body.contains(lapisEl)) lapisEl = null; if (infoEl && !document.body.contains(infoEl)) infoEl = null; } /* bersih-bug-23des: layar disapu dari luar -> tombol tidak mati */
  var NB = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sesi() { try { return (O && O.sesi && O.sesi()) || (CTX && CTX.sesi && CTX.sesi()) || null; } catch (e) { return null; } }
  function token() { var S = sesi(); return (S && S.tokenPusat) || ''; }
  function punya() { return !!(API && API.Pusat && API.Pusat.punya && API.Pusat.punya(FN)); }
  function panggil(a, arg, ms) { return API.Pusat.panggil(FN, [token(), a, arg || null], ms || 45000); }
  function roti(t) { var f = (O && O.roti) || (CTX && CTX.roti); if (f) f(t); }
  function jamT(j) { return String(j || '').replace(':', '.'); }
  function perbarui() { if (CTX && CTX.perbarui) try { CTX.perbarui(); } catch (e) { /* */ } }
  function tglPendek(t) { var m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? +m[3] + ' ' + NB[+m[2] - 1] : String(t || ''); }

  function gaya() {
    if (document.getElementById('lsdGaya')) return; var st = document.createElement('style'); st.id = 'lsdGaya';
    st.textContent = '.lsdGerbang{position:fixed;inset:0;z-index:2147481900;background:var(--bg,#f4f7fb);color:var(--teks,#0f172a);display:flex;flex-direction:column;overflow:auto}'
      + '.lsdKp{background:linear-gradient(135deg,#b3261e,#d84a3a);color:#fff;padding:calc(30px + env(safe-area-inset-top)) 20px 24px;border-radius:0 0 28px 28px}.lsdKp small{display:block;font-weight:700;font-size:13px;opacity:.92}.lsdKp b{display:block;font-size:23px;line-height:1.2;margin-top:6px}'
      + '.lsdIsi{padding:16px;flex:1}.lsdKt{background:var(--panel);border:1px solid var(--garis);border-radius:18px;padding:14px 16px;margin-bottom:12px}.lsdKt h3{margin:0 0 6px;font-size:15px}'
      + '.lsdBr{display:flex;justify-content:space-between;gap:10px;font-size:14px;padding:7px 0;border-bottom:1px dashed var(--garis)}.lsdBr:last-child{border:0}.lsdBr span{color:var(--redup)}.lsdBr b{text-align:right}'
      + '.lsdP{font-size:13.5px;line-height:1.5;color:var(--redup);margin:0}.lsdP b{color:var(--teks)}.lsdNo{color:var(--merah)}.lsdOk{color:var(--hijau)}'
      + '.lsdTb{display:block;width:100%;min-height:52px;border-radius:14px;font-weight:900;font-size:16px;margin-top:10px;border:1px solid var(--garis);background:var(--panel2);color:var(--teks)}.lsdTb.u{background:#1565c0;color:#fff;border:0}.lsdTb:disabled{opacity:.45}'
      + '.lsdCat{font-size:12px;color:var(--redup);line-height:1.5;margin-top:12px;text-align:center}'
      + '.lsdLbl{display:block;font-size:12.5px;font-weight:800;color:var(--redup);margin:12px 4px 5px}.lsdIn{width:100%;box-sizing:border-box;min-height:46px;border-radius:12px;border:1px solid var(--garis);background:var(--panel);color:var(--teks);padding:10px 12px;font-size:16px;font-family:inherit}'
      + '.lsdDua{display:grid;grid-template-columns:1fr 1fr;gap:10px}.lsdFoto{display:flex;align-items:center;justify-content:center;gap:8px;border:2px dashed var(--garis);border-radius:14px;min-height:64px;padding:12px;font-weight:800;color:var(--redup);cursor:pointer}'
      + 'button.lsdFoto{width:100%;background:var(--panel);font-size:15px;font-family:inherit}.lsdFoto img{max-width:100%;max-height:220px;border-radius:10px}.lsdCek div{font-size:13.5px;font-weight:800;padding:3px 0}'
      + '.lsdShift{padding:11px 2px}.lsdShift + .lsdShift{border-top:1px solid var(--garis)}.lsdShift b{font-size:14px}.lsdKecil{font-size:12.5px;color:var(--redup);line-height:1.5;margin-top:2px}'
      + '.lsdLapis .ksnIsi{padding-bottom:40px}html.lsd-kunci .lsdLapis,html.lsd-kunci #roti{z-index:2147482000}';
    document.head.appendChild(st);
  }

  /* ---------- lembur-foto-ajukan-6des (Reza 6 Des: "foto lembur masukin waktu ajukan lembur, kenapa lama masuknya") ----------
   * 1) Tombol utama "Ajukan lembur" (lembur.js bukaAju) memanggil utama(): bisa ajukan = langsung form foto + keterangan; belum bisa = layar info (alasan + jam).
   * 2) Tombol aktif TEPAT jam selesai shift: server kirim akhirMs/kiniMs, App menjadwalkan cek segar (dulu bisa telat s/d 3 + 10 menit). */
  var infoEl = null, jadwal = 0;
  function jadwalSelesai(h) {
    if (jadwal) { clearTimeout(jadwal); jadwal = 0; }
    var s = h && h.sesi; if (!s || s.sudahSelesai || !s.akhirMs || !s.kiniMs) return;
    var t = s.akhirMs - s.kiniMs + 15000; if (t > 0 && t < 6 * 3600000) jadwal = setTimeout(function () { jadwal = 0; cek(true); }, t);
  }
  function gambarInfo() {
    if (!infoEl) return;
    var isiInfo = !ST ? '<div class="lsdKt"><p class="lsdP">Memuat status lembur…</p></div>' : tombol(CTX) + '<div class="lsdCat">Foto bukti + keterangan diisi di form ajukan. Tombol aktif otomatis saat shift selesai.</div>';
    infoEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-l="infoTutup" aria-label="Kembali">‹</button><div class="nm">Kehadiran<b>Ajukan lembur</b></div></div><div class="ksnIsi">' + isiInfo + '</div>';
  }
  function tutupInfo() { if (!infoEl) return; var d = infoEl; infoEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); }
  /** true = ditangani di sini (saklar NYALA / status sedang dimuat); false = alur lama lembur.js. */
  function utama(ctx) {
    CTX = ctx || CTX; pasangKlik();
    if (!punya() || !token()) return false;
    var S = sesi(); if (!S || !S.user || S.user.peran === 'driver') return false;
    if (ST && !ST.nyala) return false;
    gaya(); layarLepas();
    if (ST && ST.sesi && ST.sesi.bolehAju) { buka(); cek(true); return true; }
    var iSus = ST && ST.susulan ? ST.susulan.map(function (s) { return !!s.boleh; }).indexOf(true) : -1; if (iSus >= 0 && !(ST.sesi && !ST.sesi.sudahSelesai)) { bukaSus(iSus); cek(true); return true; } /* lembur-susulan-6des */
    if (!infoEl) { infoEl = document.createElement('div'); infoEl.className = 'lapis ksnLapis lsdLapis'; document.body.appendChild(infoEl); requestAnimationFrame(function () { if (infoEl) infoEl.classList.add('tampil'); });
      infoEl.addEventListener('click', function (ev) { var b = ev.target.closest('[data-l],[data-lsd]'); if (!b) return; if (b.getAttribute('data-l') === 'infoTutup') tutupInfo(); else if (/^(aju|sus)/.test(b.getAttribute('data-lsd') || '')) tutupInfo(); }); /* lembur-susulan-6des */ }
    gambarInfo(); cek(true); return true;
  }

  /* ---------- status ---------- */
  function cek(segar) {
    if (cekJalan || !punya() || !token()) return;
    var S = sesi(); if (!S || !S.user || S.user.peran === 'driver' || (S.mode && S.mode !== 'asli')) { lepas(); return; }
    cekJalan = true; cekTerakhir = Date.now(); var g = GEN; /* bersih-bug-23des */ layarLepas();
    panggil('status', segar ? { segar: true } : null, 30000).then(function (h) {
      if (g !== GEN) return; cekJalan = false; if (!h || !h.ok) return;
      ST = h; if (h.nyala && h.blokir) kunci(h.blokir); else lepas();
      jadwalSelesai(h); if (infoEl) { if (!h.nyala) tutupInfo(); else if (h.sesi && h.sesi.bolehAju && !lapisEl) { tutupInfo(); buka(); } else gambarInfo(); } /* lembur-foto-ajukan-6des */
      perbarui(); if (lapisEl) gambarLapis();
    }, function () { if (g === GEN) cekJalan = false; });
  }

  /* ---------- gerbang ---------- */
  function kunci(b) {
    gaya(); if (!gerbang) { gerbang = document.createElement('div'); gerbang.className = 'lsdGerbang'; gerbang.addEventListener('click', klikGerbang); document.body.appendChild(gerbang); }
    document.documentElement.classList.add('lsd-kunci');
    var la = document.getElementById('layarApp'); if (la) la.inert = true;
    gerbang._b = b; gambarGerbang();
  }
  function lepas() { if (gerbang) { gerbang.remove(); gerbang = null; } document.documentElement.classList.remove('lsd-kunci'); var la = document.getElementById('layarApp'); if (la && !document.querySelector('.ksnwGerbang')) la.inert = false; }
  function gambarGerbang() {
    var b = gerbang._b, j = gerbang._jelas;
    var h = '<div class="lsdKp"><small>⚠ Absen pulang belum ada</small><b>Absen pulang dulu sebelum pakai App</b></div><div class="lsdIsi">'
      + '<div class="lsdKt"><h3>Shift terakhir kamu</h3><div class="lsdBr"><span>Tanggal kerja</span><b>' + esc(b.tglTeks) + (b.shift ? ' (' + esc(b.shift) + ')' : '') + '</b></div>'
      + '<div class="lsdBr"><span>Absen masuk</span><b>' + esc(jamT(b.jamMasuk)) + '</b></div><div class="lsdBr"><span>Jam pulang roster</span><b>' + esc(jamT(b.akhir)) + (b.akhirTgl && b.akhirTgl !== b.tgl ? ' (' + esc(tglPendek(b.akhirTgl)) + ')' : '') + '</b></div>'
      + '<div class="lsdBr"><span>Absen pulang</span><b class="lsdNo">BELUM ADA</b></div></div>';
    if (!j) {
      h += '<div class="lsdKt"><p class="lsdP">Tanpa absen pulang atau penjelasan, <b>lembur kamu tidak bisa diajukan</b> dan tidak dihitung. Sesudah absen pulang / penjelasan terkirim, lembur shift ini masih bisa diajukan <b>susulan</b> (foto + ACC pimpinan). Jam absen tetap jam server dan lokasi tetap dicek (Fake GPS ditolak).</p></div>'
        + (b.bolehPulang ? '<button type="button" class="lsdTb u" data-g="pulang">📍 Absen pulang sekarang</button>' : '<div class="lsdKt"><p class="lsdP lsdNo"><b>Sudah lewat batas absen pulang (20 jam sejak masuk).</b> Jangan absen sekarang (nanti tercatat masuk baru) — jelaskan ke Pak Fanza & Pak Reza.</p></div>')
        + '<button type="button" class="lsdTb" data-g="jelas">Saya lupa absen pulang — jelaskan</button>'
        + '<div class="lsdCat">"Jelaskan" = isi jam pulang sebenarnya + alasan. Dikirim ke <b>Pak Fanza dan Pak Reza</b> (bukan HRD). Sesudah itu App bisa dipakai lagi.</div>';
    } else {
      h += '<div class="lsdKt"><h3>Jelaskan ke Pak Fanza & Pak Reza</h3><label class="lsdLbl" for="lsdJp">Jam pulang sebenarnya</label><input id="lsdJp" class="lsdIn" type="time" value="' + esc(j.jp || '') + '">'
        + '<label class="lsdLbl" for="lsdAl">Alasan lupa absen pulang</label><textarea id="lsdAl" class="lsdIn" rows="3" maxlength="300" placeholder="Contoh: HP mati waktu pulang, pulang jam 18.10">' + esc(j.al || '') + '</textarea></div>'
        + '<button type="button" class="lsdTb u" data-g="kirimJelas"' + (sibuk ? ' disabled' : '') + '>' + (sibuk ? 'Mengirim…' : 'Kirim penjelasan') + '</button><button type="button" class="lsdTb" data-g="batal">Kembali</button>';
    }
    gerbang.innerHTML = h + '</div>';
  }
  function klikGerbang(ev) {
    var t = ev.target.closest('[data-g]'); if (!t || sibuk) return; var a = t.getAttribute('data-g');
    if (a === 'pulang') { if (!navigator.onLine) { roti('Tidak ada internet. Nyalakan data / WiFi dulu.'); return; } try { sessionStorage.setItem('whlV2Tab', 'absen'); } catch (e) { /* */ } window.location.href = 'absen.html'; return; }
    if (a === 'jelas') { gerbang._jelas = { jp: '', al: '' }; gambarGerbang(); return; }
    if (a === 'batal') { gerbang._jelas = null; gambarGerbang(); return; }
    if (a === 'kirimJelas') {
      var jp = (document.getElementById('lsdJp') || {}).value || '', al = ((document.getElementById('lsdAl') || {}).value || '').trim();
      gerbang._jelas = { jp: jp, al: al };
      if (!/^\d{2}:\d{2}$/.test(jp)) { roti('Isi jam pulang sebenarnya.'); return; }
      if (al.length < ((ST && ST.ketMin) || 10)) { roti('Tulis alasan minimal ' + ((ST && ST.ketMin) || 10) + ' huruf.'); return; }
      sibuk = true; gambarGerbang(); var g = GEN; /* bersih-bug-23des */
      panggil('jelaskan', { jamPulang: jp, alasan: al }, 45000).then(function (h) {
        if (g !== GEN) return telat('Penjelasan lupa absen', h); sibuk = false; if (h && h.ok) { roti(h.pesan || 'Terkirim.'); lepas(); cek(true); return; }
        roti((h && h.pesan) || 'Belum terkirim.'); if (gerbang) gambarGerbang();
      }, function (e) { if (g !== GEN) return telat('Penjelasan lupa absen', null, e); sibuk = false; roti((e && e.message) || 'Gagal. Cek internet.'); if (gerbang) gambarGerbang(); });
    }
  }

  /* ---------- kartu Lembur + form ajuan ---------- */
  function tombol(ctx) {
    CTX = ctx || CTX; pasangKlik();
    if (!punya()) return '';
    if (!ST && !cekJalan) cek(false);
    if (!ST || !ST.nyala) return '';
    var S = ST.sesi, h = '<div class="lsdKt" style="margin-top:10px"><h3>📝 Lembur (ajukan sendiri)</h3><p class="lsdP">Ajukan <b>sesudah jam selesai shift</b>, sebelum absen pulang. Jam lembur dihitung <b>dari jam ajuan dikirim</b> + jam yang diminta (jam server). Wajib <b>keterangan + foto bukti</b>. Dibayar sampai jam <b>absen pulang</b>, maks 5 jam/hari.</p>';
    if (S) {
      (S.ajuan || []).forEach(function (a) { h += '<div class="lsdKecil">' + esc(jamT(a.mulai)) + '–' + esc(jamT(a.sampai)) + ' (' + String(a.jam).replace('.', ',') + ' jam) · ' + (a.status === 'DISETUJUI' ? '<b class="lsdOk">✓ Di-ACC</b>' : a.status === 'MENUNGGU' ? '<b>⏳ Menunggu ACC (tetap bisa bertugas)</b>' : '<b class="lsdNo">' + esc(a.status) + '</b>') + '</div>'; });
      h += S.bolehAju ? '<button type="button" class="lsdTb u" data-lsd="aju">📝 Ajukan lembur (foto + keterangan)</button>'
        : !S.sudahSelesai ? '<button type="button" class="lsdTb" disabled>Bisa diajukan mulai jam ' + esc(jamT(S.akhir)) + '</button><div class="lsdKecil" style="text-align:center">Shift ' + esc(S.tglTeks) + (S.shift ? ' ' + esc(S.shift) : '') + ' selesai ' + esc(jamT(S.akhir)) + '</div>' : '';
    } else h += '<div class="lsdKecil">Ajuan lembur bisa dikirim kalau sudah absen masuk, shift sudah selesai, dan belum absen pulang.</div>';
    (ST.susulan || []).forEach(function (s, i) { /* lembur-susulan-6des */
      h += s.boleh ? '<button type="button" class="lsdTb u" data-lsd="sus:' + i + '">📝 Ajukan lembur susulan · ' + esc(s.tglTeks) + '</button><div class="lsdKecil" style="text-align:center">' + (s.lupa ? 'Lupa absen pulang, jam pulang ' + esc(jamT(s.pulang)) + ' dari penjelasan kamu' : 'Sudah absen pulang ' + esc(jamT(s.pulang))) + ' · shift selesai ' + esc(jamT(s.akhir)) + ' · maks ' + String(s.maksJam).replace('.', ',') + ' jam · batas ' + esc(tglPendek(String(s.batas).slice(0, 10))) + ' ' + esc(jamT(String(s.batas).slice(11, 16))) + '</div>'
        : '<div class="lsdKecil">Lembur susulan ' + esc(s.tglTeks) + ': ' + esc(s.alasan) + '</div>';
    });
    (ST.riwayat || []).slice(0, 5).forEach(function (r) { h += '<div class="lsdKecil">' + esc(tglPendek(r.tgl)) + ' · ' + esc(jamT(r.mulai)) + '–' + esc(jamT(r.sampai)) + ' · pulang ' + esc(jamT(r.pulang)) + ' · ' + (r.status === 'DISETUJUI' ? '<b>dibayar ' + String(r.jamBayar).replace('.', ',') + ' jam</b>' : esc(r.status)) + '</div>'; });
    if (ST.lupa && window.WHL_LUPA) h += window.WHL_LUPA.tombolSaya(ST.lupa); /* putus-lupa-absen-13des */
    return h + '</div>';
  }
  function lengkap() { return !!F && String(F.ket || '').trim().length >= ((ST && ST.ketMin) || 10) && Number(F.jam) > 0 && !!F.besar; }
  function susItem() { if (!F || F.sus == null || !ST || !ST.susulan) return null; for (var i = 0; i < ST.susulan.length; i++) { var s = ST.susulan[i]; if (s && s.tgl === F.tgl && String(s.masuk || '').slice(0, 16) === String(F.masuk || '').slice(0, 16)) return s; } return null; } /* lembur-susulan-6des; fix-lembur-bugi-7des #17: cari dari tanggal kerja + jam masuk, bukan urutan daftar */
  function susJamTeks() { var s = susItem(); if (!s) return ''; return 'Dihitung ' + esc(jamT(s.mulai)) + ' s/d ±' + esc(jamTambah(s.mulai, F.jam)) + ' (' + (s.lupa ? 'jam pulang di penjelasan ' : 'absen pulang tercatat ') + esc(jamT(s.pulang)) + '). Tidak bisa melewati jam ' + (s.lupa ? 'itu' : 'absen pulang') + '.'; } /* lembur-aturan-12des */
  function cekSusHtml() {
    var ketOk = String(F.ket || '').trim().length >= ((ST && ST.ketMin) || 10), jamOk = Number(F.jam) > 0, fotoOk = !!F.besar;
    return '<h3>Sebelum dikirim ke pimpinan</h3><div class="lsdOk">✓ ' + ((susItem() || {}).lupa ? 'Lupa absen pulang, sudah dijelaskan (lembur susulan)' : 'Sudah absen pulang (lembur susulan)') + '</div>'
      + '<div class="' + (jamOk ? 'lsdOk">✓' : 'lsdNo">✗') + ' Lama lembur dipilih</div><div class="' + (ketOk ? 'lsdOk">✓' : 'lsdNo">✗') + ' Keterangan kenapa harus lembur' + (ketOk ? '' : ' (min ' + ((ST && ST.ketMin) || 10) + ' huruf)') + '</div>'
      + '<div class="' + (fotoOk ? 'lsdOk">✓ Foto bukti ada' : 'lsdNo">✗ Foto bukti belum ada') + '</div>' + (ketOk && jamOk && fotoOk ? '' : '<div class="lsdNo" style="margin-top:4px">Belum lengkap = belum dikirim ke pimpinan.</div>');
  }
  function gambarSus() {
    var s = susItem(); if (!s || !s.boleh) { tutup(); return; }
    var op = ''; for (var j = 0.5; j <= s.maksJam; j += 0.5) op += '<option value="' + j + '"' + (Number(F.jam) === j ? ' selected' : '') + '>' + String(j).replace('.', ',') + ' jam</option>';
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-l="tutup" aria-label="Kembali">‹</button><div class="nm">Kehadiran<b>Lembur susulan</b></div></div><div class="ksnIsi">'
      + '<div class="lsdKt"><div class="lsdBr"><span>Tanggal kerja</span><b>' + esc(s.tglTeks) + (s.shift ? ' · ' + esc(s.shift) : '') + '</b></div><div class="lsdBr"><span>Shift selesai</span><b>' + esc(jamT(s.akhir)) + '</b></div>'
      + '<div class="lsdBr"><span>' + (s.lupa ? 'Jam pulang (dari penjelasan)' : 'Absen pulang') + '</span><b class="' + (s.lupa ? '">' : 'lsdOk">✓ ') + esc(jamT(s.pulang)) + '</b></div><div class="lsdBr"><span>Lembur bisa diajukan</span><b>' + esc(jamT(s.mulai)) + '–' + esc(jamT(s.pulang)) + ' (maks ' + String(s.maksJam).replace('.', ',') + ' jam)</b></div></div>'
      + '<label class="lsdLbl" for="lsdJmS">Lembur berapa jam?</label><select id="lsdJmS" class="lsdIn">' + op + '</select>'
      + '<div class="lsdKecil" style="margin:6px 4px 0" id="lsdJamInfo">' + susJamTeks() + '</div>'
      + '<label class="lsdLbl" for="lsdKet">Keterangan: kenapa harus lembur? (wajib)</label><textarea id="lsdKet" class="lsdIn" rows="3" maxlength="200" placeholder="Contoh: selesaikan perbaikan rem WHL 1020, unit dipakai shift malam">' + esc(F.ket || '') + '</textarea>'
      + '<label class="lsdLbl">Foto bukti (wajib, langsung dari kamera)</label><button type="button" class="lsdFoto" data-l="foto">' + (F.besar ? '<img alt="Foto bukti, ketuk untuk foto ulang" src="data:image/jpeg;base64,' + F.kecil + '">' : '📷 Buka kamera') + '</button>'
      + '<div class="lsdKt lsdCek" style="margin-top:12px" id="lsdCekIsi">' + cekSusHtml() + '</div>'
      + '<button type="button" class="lsdTb u" data-l="kirim"' + (lengkap() && !sibuk ? '' : ' disabled') + '>' + (sibuk ? 'Mengirim foto + data (±' + Math.max(1, Math.round(String(F.besar || '').length * 0.75 / 1024)) + ' KB)…' : 'Kirim ke pimpinan') + '</button><div class="lsdCat">Batas lembur susulan shift ini: ' + esc(tglPendek(String(s.batas).slice(0, 10))) + ' jam ' + esc(jamT(String(s.batas).slice(11, 16))) + '. Tetap perlu ACC pimpinan.</div></div>';
  }
  function bukaSus(i) { layarLepas(); /* bersih-bug-23des */
    var s = ST && ST.susulan && ST.susulan[i]; if (!s || !s.boleh) return; gaya();
    F = { sus: i, tgl: s.tgl, masuk: s.masuk, jam: s.maksJam, ket: '', besar: '', kecil: '', cid: 'C' + Date.now() + Math.floor(Math.random() * 1000) }; /* fix-lembur-bugi-7des #17 */
    if (!lapisEl) { lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis lsdLapis'; document.body.appendChild(lapisEl); requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klikLapis); lapisEl.addEventListener('input', ketikLapis); }
    gambarLapis();
  }
  function cekHtml() {
    if (F && F.sus != null) return cekSusHtml(); /* lembur-susulan-6des */
    var ketOk = String(F.ket || '').trim().length >= ((ST && ST.ketMin) || 10), jamOk = Number(F.jam) > 0, fotoOk = !!F.besar;
    return '<h3>Sebelum dikirim ke pimpinan</h3><div class="lsdOk">✓ Shift sudah selesai, belum absen pulang</div>'
      + '<div class="' + (jamOk ? 'lsdOk">✓' : 'lsdNo">✗') + ' Lama lembur dipilih</div><div class="' + (ketOk ? 'lsdOk">✓' : 'lsdNo">✗') + ' Keterangan kenapa harus lembur' + (ketOk ? '' : ' (min ' + ((ST && ST.ketMin) || 10) + ' huruf)') + '</div>'
      + '<div class="' + (fotoOk ? 'lsdOk">✓ Foto bukti ada' : 'lsdNo">✗ Foto bukti belum ada') + '</div>' + (ketOk && jamOk && fotoOk ? '' : '<div class="lsdNo" style="margin-top:4px">Belum lengkap = ajuan TERTAHAN di kamu, belum dikirim ke pimpinan.</div>');
  }
  function jamTambah(hhmm, j) { var m = String(hhmm || '').match(/^(\d{2}):(\d{2})$/); if (!m) return ''; var t = (+m[1] * 60 + +m[2] + Math.round(j * 60)) % 1440; return ('0' + Math.floor(t / 60)).slice(-2) + '.' + ('0' + (t % 60)).slice(-2); }
  function jamSekarang() { var d = new Date(Date.now() + 7 * 3600000); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function gambarLapis() {
    if (!lapisEl) return;
    if (F && F.sus != null) { gambarSus(); return; } /* lembur-susulan-6des */
    var s = ST && ST.sesi; if (!s || !F) { tutup(); return; }
    var semua = lengkap(), mk = (ST && ST.maksJam) || 5, op = '', kini = jamSekarang();
    for (var j = 0.5; j <= mk; j += 0.5) op += '<option value="' + j + '"' + (Number(F.jam) === j ? ' selected' : '') + '>' + String(j).replace('.', ',') + ' jam</option>';
    lapisEl.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-l="tutup" aria-label="Kembali">‹</button><div class="nm">Kehadiran<b>Ajukan lembur</b></div></div><div class="ksnIsi">'
      + '<div class="lsdKt"><div class="lsdBr"><span>Tanggal kerja</span><b>' + esc(s.tglTeks) + (s.shift ? ' · ' + esc(s.shift) : '') + '</b></div><div class="lsdBr"><span>Absen masuk</span><b>' + esc(jamT(s.masuk)) + '</b></div>'
      + '<div class="lsdBr"><span>Shift selesai</span><b class="lsdOk">✓ ' + esc(jamT(s.akhir)) + '</b></div><div class="lsdBr"><span>Absen pulang</span><b>belum (nanti sesudah lembur)</b></div></div>'
      + '<label class="lsdLbl" for="lsdJm">Minta lembur berapa jam?</label><select id="lsdJm" class="lsdIn">' + op + '</select>'
      + '<div class="lsdKecil" style="margin:6px 4px 0" id="lsdJamInfo">Dihitung dari jam ajuan dikirim (jam server, sekarang ±' + esc(jamT(kini)) + ') s/d ±' + esc(jamTambah(kini, F.jam)) + '. ACC pimpinan tidak menggeser jam mulai. Dibayar sampai jam absen pulang.</div>'
      + '<label class="lsdLbl" for="lsdKet">Keterangan: kenapa harus lembur? (wajib)</label><textarea id="lsdKet" class="lsdIn" rows="3" maxlength="200" placeholder="Contoh: perbaikan unit storing WHL 1020 di KM 40, unit harus jalan malam ini">' + esc(F.ket || '') + '</textarea>'
      + '<label class="lsdLbl">Foto bukti (wajib, langsung dari kamera)</label><button type="button" class="lsdFoto" data-l="foto">' + (F.besar ? '<img alt="Foto bukti, ketuk untuk foto ulang" src="data:image/jpeg;base64,' + F.kecil + '">' : '📷 Buka kamera') + '</button>'
      + '<div class="lsdKt lsdCek" style="margin-top:12px" id="lsdCekIsi">' + cekHtml() + '</div>'
      + '<button type="button" class="lsdTb u" data-l="kirim"' + (semua && !sibuk ? '' : ' disabled') + '>' + (sibuk ? 'Mengirim foto + data (±' + Math.max(1, Math.round(String((F && F.besar) || '').length * 0.75 / 1024)) + ' KB)…' : 'Kirim ke pimpinan') + '</button><div class="lsdCat">Selama menunggu ACC kamu tetap tercatat bertugas di Pos Kontrol (tidak terkunci).</div></div>';
  }
  /** bersih-bug-23des: kiriman masih jalan waktu akun keluar -> hasilnya tetap diberitahukan, tapi tidak menyentuh layar akun berikut */
  function telat(apa, h, e) { roti(h && h.ok ? apa + ' tadi sudah terkirim.' : apa + ' tadi BELUM pasti terkirim (' + ((h && h.pesan) || (e && e.message) || 'tanpa jawaban') + '). Masuk lagi lalu cek.'); }
  function buka() { layarLepas(); /* bersih-bug-23des */
    gaya(); if (!ST || !ST.sesi || !ST.sesi.bolehAju) return;
    F = { jam: 2, ket: '', besar: '', kecil: '', cid: 'C' + Date.now() + Math.floor(Math.random() * 1000) }; /* fix-lembur-bugi-7des #17 */
    if (!lapisEl) { lapisEl = document.createElement('div'); lapisEl.className = 'lapis ksnLapis lsdLapis'; document.body.appendChild(lapisEl); requestAnimationFrame(function () { if (lapisEl) lapisEl.classList.add('tampil'); });
      lapisEl.addEventListener('click', klikLapis); lapisEl.addEventListener('input', ketikLapis); }
    gambarLapis();
  }
  function tutup() { if (!lapisEl) return; var d = lapisEl; lapisEl = null; d.classList.remove('tampil'); setTimeout(function () { d.remove(); }, 200); }
  function ketikLapis(ev) {
    var t = ev.target; if (!F || !t) return;
    if (t.id === 'lsdJm') { F.jam = Number(t.value) || 0; var ji = document.getElementById('lsdJamInfo'), k = jamSekarang(); if (ji) ji.innerHTML = 'Dihitung dari jam ajuan dikirim (jam server, sekarang ±' + esc(jamT(k)) + ') s/d ±' + esc(jamTambah(k, F.jam)) + '. ACC pimpinan tidak menggeser jam mulai. Dibayar sampai jam absen pulang.'; } else if (t.id === 'lsdKet') F.ket = t.value; else if (t.id === 'lsdJmS') { F.jam = Number(t.value) || 0; var jS = document.getElementById('lsdJamInfo'); if (jS) jS.innerHTML = susJamTeks(); } else return; /* lembur-susulan-6des */
    var b = lapisEl.querySelector('[data-l="kirim"]'), c = document.getElementById('lsdCekIsi');
    if (b) b.disabled = !lengkap() || sibuk; if (c) c.innerHTML = cekHtml(); /* tanpa gambar ulang isian: fokus & papan ketik tetap */
  }
  function fotoLapis() { /* lembur-aturan-12des: kamera di dalam App, tanpa galeri */
    if (!F || sibuk) return; var ini = F;
    if (!window.WHL_LEMBURKAM) { roti('Kamera belum termuat. Tutup App lalu buka lagi.'); return; }
    var ket = document.getElementById('lsdKet'); if (ket) F.ket = ket.value;
    window.WHL_LEMBURKAM.ambil({ maks: 1024, mutu: 0.68 }).then(function (b) { if (!b || F !== ini) return; F.besar = b.besar; F.kecil = b.kecil; gambarLapis(); });
  }
  function klikLapis(ev) {
    var t = ev.target.closest('[data-l]'); if (!t || !lapisEl || !lapisEl.contains(t)) return; var a = t.getAttribute('data-l');
    if (a === 'tutup') { tutup(); return; }
    if (a === 'foto') { fotoLapis(); return; } /* lembur-aturan-12des */
    if (a === 'kirim' && F && !sibuk) {
      sibuk = true; gambarLapis(); var g = GEN; /* bersih-bug-23des */
      panggil(F.sus != null ? 'susulan' : 'ajukan', F.sus != null ? { kam: 1, jam: F.jam, alasan: F.ket, besar: F.besar, kecil: F.kecil, cid: F.cid || ('C' + Date.now()), tgl: F.tgl, masuk: F.masuk } : { kam: 1, jam: F.jam, alasan: F.ket, besar: F.besar, kecil: F.kecil, cid: F.cid || ('C' + Date.now()) }, 90000) /* fix-lembur-bugi-7des #17 */ /* lembur-susulan-6des */.then(function (h) {
        if (g !== GEN) return telat('Ajuan lembur', h); sibuk = false; if (h && h.ok) { roti(h.pesan || 'Terkirim.'); tutup(); cek(true); return; }
        roti((h && h.pesan) || 'Belum terkirim.'); gambarLapis();
      }, function (e) { if (g !== GEN) return telat('Ajuan lembur', null, e); sibuk = false; roti((e && e.message) || 'Gagal. Cek internet.'); gambarLapis(); });
    }
  }
  var klikPasang = false;
  function pasangKlik() { if (klikPasang) return; klikPasang = true; document.addEventListener('click', function (e) { var b = e.target && e.target.closest ? e.target.closest('[data-lsd]') : null; if (!b) return; var p = b.getAttribute('data-lsd').split(':'); if (p[0] === 'aju') buka(); else if (p[0] === 'sus') bukaSus(Number(p[1]) || 0); /* lembur-susulan-6des */ }); }

  function mulai(o) {
    O = o || O; pasangKlik();
    setTimeout(function () { cek(true); }, 800);
    if (!mulai._pasang) { mulai._pasang = true;
      document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - cekTerakhir > 3 * 60000) cek(false); });
      setInterval(function () { if (!document.hidden && Date.now() - cekTerakhir > 10 * 60000) cek(false); }, 60000); }
  }
  function lupakan() { GEN++; cekJalan = sibuk = false; cekTerakhir = 0; /* bersih-bug-23des */ ST = null; F = null; if (window.WHL_LEMBURKAM) window.WHL_LEMBURKAM.tutup(); lepas(); tutup(); if (infoEl) tutupInfo(); if (jadwal) { clearTimeout(jadwal); jadwal = 0; } } /* lembur-foto-ajukan-6des */
  window.WHL_LSD = { mulai: mulai, cek: cek, tombol: tombol, buka: buka, lupakan: lupakan, utama: utama /* lembur-foto-ajukan-6des */, _st: function (s) { ST = s; }, _kunci: kunci };
})();
