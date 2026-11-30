/* WHL App 3.74 — KIRIM AMAN (kuis-kirim-aman-30nov, Armand 30 Nov 2026).
 * Pak Fanza: "kuis itu banyak bug … kadang jawaban ga kekirim … Betulilah broo". Target: jawaban kuis / kuesioner TIDAK PERNAH hilang.
 * Cara kerja (dipakai kuis.js, kuis-staf.js, kuesioner.js, kuesioner-driver.js):
 *   1. jawaban DISIMPAN dulu di HP (localStorage "whlAntreKirim", per akun) SEBELUM dikirim;
 *   2. dikirim dengan batas waktu; gagal sinyal / server sibuk -> coba ulang otomatis (jeda 2, 4, 8 dtk) di layar yang sama;
 *   3. masih gagal -> tetap di antrean, dikirim ulang otomatis (jeda bertahap s/d 60 dtk) + saat app dibuka / kembali online / layar aktif lagi;
 *   4. server menjawab (ok ATAU ditolak dengan alasan jelas) -> dihapus dari antrean. Sesi habis -> tetap di antrean, App minta masuk lagi.
 * Server idempoten (jawaban sama tidak tercatat dobel): kuis = 1 jawaban per sesi/soal ("sudah menjawab"), kuesioner driver = baris dikunci
 * rahasia HP + staf (dikirim ulang = diperbarui), kuesioner staf = "sudah dinilai". idKirim ikut dikirim (jejak), tidak wajib dibaca server.
 * Kuis wajib / kuesioner wajib tetap dihitung dari STATUS SERVER (ksn-wajib.js), bukan dari antrean di HP.
 * API: WHL_KIRIM.daftar(jenis, {kirim(item)->Promise, akun()->string, selesai(item, h)}) · WHL_KIRIM.kirim(jenis, kunci, data, {cepat:[ms..], ms})
 *      -> Promise {status:'ok'|'tolak'|'antre'|'login', h, alasan} · WHL_KIRIM.jumlah(jenis) · WHL_KIRIM.ada(jenis, kunci) · WHL_KIRIM.dorong()
 *   Event dokumen 'whl-kirim' {jenis, kunci, status, h} tiap antrean selesai di latar belakang.
 */
(function () {
  'use strict';
  var SIMPAN = 'whlAntreKirim', JENIS = {}, jalan = false, timer = null, MAKS_UMUR = 7 * 86400000;
  var JEDA_LATAR = [2000, 5000, 10000, 20000, 40000, 60000];
  function baca() { try { var a = JSON.parse(localStorage.getItem(SIMPAN) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function tulis(a) { try { localStorage.setItem(SIMPAN, JSON.stringify(a)); return true; } catch (e) { return false; } }
  function idBaru() { var a = new Uint8Array(12), s = ''; try { (window.crypto || window.msCrypto).getRandomValues(a); } catch (e) { for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); } for (var j = 0; j < a.length; j++) s += ('0' + a[j].toString(16)).slice(-2); return Date.now().toString(36) + '-' + s; }
  function akunDari(jenis) { var J = JENIS[jenis]; try { return J && J.akun ? String(J.akun() || '') : ''; } catch (e) { return ''; } }
  function tidur(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function batas(janji, ms) { return new Promise(function (ok, gagal) { var t = setTimeout(function () { gagal(new Error('Sinyal lambat, belum ada jawaban server.')); }, ms); janji.then(function (h) { clearTimeout(t); ok(h); }, function (e) { clearTimeout(t); gagal(e); }); }); }
  /** jawaban server yang SEMENTARA (boleh dicoba lagi) */
  function sementara(h) { return !!(h && (h.sibuk || (h.ok === false && /sibuk|coba lagi sebentar|lock|Gagal menyimpan, coba lagi/i.test(String(h.pesan || ''))))); }
  function galatLogin(e) { return /Belum masuk|sesi habis/i.test(String((e && e.message) || e)); }
  function ganti(it) { var a = baca().filter(function (x) { return x.id !== it.id; }); if (it.hapus !== true) a.push(it); tulis(a); }
  function hapus(id) { tulis(baca().filter(function (x) { return x.id !== id; })); }
  /** 1 percobaan. Balas {status, h, alasan}. */
  function satu(it, ms) {
    var J = JENIS[it.jenis]; if (!J) return Promise.resolve({ status: 'antre', alasan: 'Modul belum siap.' });
    if (it.akun && akunDari(it.jenis) !== it.akun) return Promise.resolve({ status: 'antre', alasan: 'Akun lain sedang masuk.' });
    it.coba = (it.coba || 0) + 1; it.tCoba = Date.now(); ganti(it);
    var p; try { p = J.kirim(it); } catch (e) { p = Promise.reject(e); }
    return batas(Promise.resolve(p), ms || 30000).then(function (h) {
      if (h && h.login === false) return { status: 'login', h: h };
      if (!h || sementara(h)) return { status: 'antre', h: h, alasan: (h && h.pesan) || 'Server sibuk.' };
      hapus(it.id); return { status: h.ok === false ? 'tolak' : 'ok', h: h };
    }, function (e) { return { status: galatLogin(e) ? 'login' : 'antre', alasan: (e && e.message) || 'Sinyal putus.' }; });
  }
  function kabar(it, r) { try { document.dispatchEvent(new CustomEvent('whl-kirim', { detail: { jenis: it.jenis, kunci: it.kunci, status: r.status, h: r.h || null } })); } catch (e) { /* */ } var J = JENIS[it.jenis]; if (J && J.selesai && (r.status === 'ok' || r.status === 'tolak')) { try { J.selesai(it, r.h); } catch (e2) { /* */ } } }
  /** Simpan dulu, lalu kirim (coba cepat di layar yang sama). */
  function kirim(jenis, kunci, data, opsi) {
    opsi = opsi || {};
    var ak = akunDari(jenis), it = { id: idBaru(), jenis: jenis, akun: ak, kunci: String(kunci), data: data || {}, t: Date.now(), coba: 0 };
    it.data.idKirim = it.id;
    var a = baca().filter(function (x) { return !(x.jenis === jenis && x.kunci === it.kunci && x.akun === ak); }); /* jawaban terbaru menggantikan yang lama (kunci sama) */
    a.push(it); var tersimpan = tulis(a);
    var cepat = opsi.cepat || [2000, 4000, 8000], k = 0;
    function ulang() {
      return satu(it, opsi.ms).then(function (r) {
        if (r.status !== 'antre' || k >= cepat.length) { if (r.status === 'antre') jadwal(JEDA_LATAR[0]); r.tersimpan = tersimpan; return r; }
        return tidur(cepat[k++]).then(ulang);
      });
    }
    return ulang();
  }
  function jadwal(ms, paksa) { clearTimeout(timer); timer = setTimeout(function () { dorong(paksa); }, Math.max(500, ms || 0)); }
  /** kirim semua antrean milik akun yang sedang masuk (dipanggil otomatis). */
  function dorong(paksa) {
    if (jalan) return Promise.resolve(); clearTimeout(timer);
    var kini = Date.now(), semua = baca(), tua = semua.filter(function (x) { return kini - (x.t || 0) > MAKS_UMUR; });
    if (tua.length) tulis(semua.filter(function (x) { return tua.indexOf(x) < 0; }));
    var L = baca().filter(function (x) { return JENIS[x.jenis] && (!x.akun || akunDari(x.jenis) === x.akun); });
    if (!L.length) { if (baca().length) jadwal(60000); return Promise.resolve(); }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { jadwal(15000); return Promise.resolve(); }
    jalan = true; var sisa = 0, jedaMin = 60000;
    return L.reduce(function (p, it) {
      return p.then(function () {
        var tunggu = JEDA_LATAR[Math.min(Math.max(0, (it.coba || 0) - 1), JEDA_LATAR.length - 1)];
        if (!paksa && it.tCoba && Date.now() - it.tCoba < tunggu) { sisa++; jedaMin = Math.min(jedaMin, tunggu - (Date.now() - it.tCoba)); return; }
        return satu(it).then(function (r) { if (r.status === 'antre' || r.status === 'login') { sisa++; jedaMin = Math.min(jedaMin, JEDA_LATAR[Math.min(it.coba, JEDA_LATAR.length - 1)]); } else kabar(it, r); });
      });
    }, Promise.resolve()).then(function () { jalan = false; if (sisa) jadwal(jedaMin); }, function () { jalan = false; jadwal(30000); });
  }
  function daftar(jenis, J) { JENIS[jenis] = J; jadwal(1500); }
  function jumlah(jenis) { return baca().filter(function (x) { return (!jenis || x.jenis === jenis) && (!x.akun || akunDari(x.jenis) === x.akun); }).length; }
  function ada(jenis, kunci) { var ak = akunDari(jenis); return baca().some(function (x) { return x.jenis === jenis && x.kunci === String(kunci) && x.akun === ak; }); }
  window.addEventListener('online', function () { jadwal(800, true); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) jadwal(1200, true); });
  setInterval(function () { if (baca().length && !jalan) dorong(); }, 30000);
  window.WHL_KIRIM = { daftar: daftar, kirim: kirim, dorong: function () { return dorong(true); } /* tombol Kirim ulang: abaikan jeda */, jumlah: jumlah, ada: ada, _uji: { baca: baca, sementara: sementara, KUNCI: SIMPAN } };
})();
