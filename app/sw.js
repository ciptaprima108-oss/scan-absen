/* Service worker WHL (app web). Dibuat alat/buat-pwa.mjs — jangan diedit tangan.
 * Menyimpan CANGKANG app saja (HTML/CSS/JS/ikon di folder ini). TIDAK PERNAH menyentuh panggilan ke server lain:
 * jawaban API (script.google.com), pengenal wajah (CDN), dan semua POST lewat langsung tanpa disimpan.
 * v3.20 (audit bug #8) cara ambil:
 *  - index.html / navigasi / versi.json: jaringan dulu (maks 3,5 dtk; halaman yang sudah tersimpan maks 1,2 dtk sejak v3.33) supaya versi baru langsung terpakai; gagal -> salinan di HP.
 *  - berkas ber-?v=<versi app ini> dan berkas cangkang lain (ikon, gambar, suara, pustaka): salinan HP dulu (instan), tanpa menunggu jaringan.
 *  - berkas ber-?v= versi LAIN (index baru, service worker lama): jaringan dulu supaya tidak tercampur versi.
 * v3.43 (audit 20 Nov #3): SATU sumber versi = VERSI konfig.js. Semua ?v= di index/absen/galat salinan PWA diseragamkan ke versi app
 *  saat dirakit (dulu ?v= lama per berkas -> 42/44 skrip lewat jaringan tiap buka, ±1,4 MB). Sekarang tiap buka = salinan HP (instan);
 *  unduh ulang hanya sekali saat versi app berubah (service worker baru dipasang).
 */
/* app-lemot-2des (Bugi #3, #10, 2 Des 2026): VERSI PER BERKAS. ?v= tiap berkas = 8 huruf sidik isinya (SHA-256), cache tetap 1 nama.
 *  - rilis baru: HANYA berkas yang isinya berubah yang diunduh (dulu semua 94 berkas + 68 skrip diambil lagi tanpa cache, +-2 MB per HP);
 *  - berkas ber-?v= sidik yang sudah diambil halaman disimpan, service worker baru tidak mengunduhnya lagi;
 *  - isi dicek sama dengan sidiknya sebelum disimpan (Pages kadang masih memberi isi lama sesaat sesudah rilis);
 *  - pasang berkas satu per satu: 1 berkas gagal tidak menggagalkan pemasangan (diambil saat dipakai);
 *  - berkas rilis sebelumnya disimpan 1 generasi lagi (halaman lama yang masih terbuka tetap utuh). */
const VERSI = '9838704754', CACHE = 'whl-berkas-1', APPV = '4.29.1';
const SIDIK = {"./":"","index.html":"","absen.html":"","galat.html":"","gaya.css":"0ed79a7e","tema-whl.css":"6c05e2cf","gaya-absen.css":"cc27a6d6","ikon.js":"7e3b09ba","ilus3d.js":"87065b6f","konfig.js":"b98f2fd5","layar.js":"b2451a65","tiruan.js":"df2538da","api.js":"8d4275b4","rasa.js":"1d5ffa47","kirim-aman.js":"a50f4060","kuesioner.js":"4085f07c","ksn-wajib.js":"3db6936e","skema-rute.js":"bb9a3478","forum-konfig.js":"c3be5342","forum.js":"b541e128","lib/firebase/firebase-app-compat.js":"561b8f30","lib/firebase/firebase-auth-compat.js":"1e37575a","lib/firebase/firebase-firestore-compat.js":"b7429dfd","lib/firebase/firebase-storage-compat.js":"d6628c81","lib/firebase/firebase-messaging-compat.js":"0bc50d63","pasang.js":"00c224c0","banner.js":"09f377e9","biometrik.js":"5307ab76","online.js":"71ce6b47","kegiatan.css":"45bdc125","kegiatan.js":"11b6e809","laptop.css":"7655004e","laptop.js":"62a0d2f0","ultah.js":"987a2c7f","kuota-app.js":"c58e5838","ins-app.js":"e9ad2c43","kuis.js":"82dc57d6","kuis-staf.js":"992f559b","nota.js":"b65037fc","nota-edit.js":"1aacde63","absen-app.js":"f05fbe9e","laba.js":"085a068d","zoom-foto.js":"b3bbf3ca","kom-app.js":"ff3eb30d","katalog.js":"1306a776","idcard.js":"72a20a52","idcard-cetak.js":"a81d7d89","karyawan-form.js":"c4f18e16","adm-app.js":"20ec4078","adm-scan.js":"30d2a590","dosubcon.js":"ca943841","lib/scan-do-mtb.js":"42ca188e","kasjasa.js":"54c2aa89","lembur-putus.js":"86d88b9e","lupa-absen.js":"5e0253e0","karyawan.js":"c0cd7a94","rekening-driver.js":"07f3f204","bpjs.js":"4906b9d4","lib/karyawan-ekspor.js":"acb5c193","lib/karyawan-master.js":"c3f831ff","sidik-karyawan.js":"1f4b8c84","kelola-user.js":"4299c968","database.js":"000a8f26","database-visual.js":"fe95fd20","poskontrol.js":"dfa4f06a","poskontrol-ban.js":"8a4bdd25","poskontrol-setara.js":"2188d48a","poskontrol-kws.js":"3a2cab4b","poskontrol-banrevisi.js":"77bd6a76","poskontrol-p2h.js":"f687fbf3","menu-input.js":"c9cd9cdd","p2h.js":"910ac92b","pilih-cepat.js":"796daf73","hrd.js":"c3317922","generator.js":"c3c6d0b5","pantau.js":"72fbdce4","lemburtim.js":"d006b1e2","lemburkamera.js":"d01ce4e3","lemburfoto.js":"b6705eee","lib/lembur-ekspor.js":"40336052","lib/kop-whl-jpg.js":"8243bfd1","lembursendiri.js":"0cd16e07","kimper-sementara.js":"900d089a","muat-nanti.js":"6c640c75","img/idcard-depan.jpg":"34bbb1b7","img/idcard-belakang.jpg":"c49c573f","img/idcard-cetak-depan.png":"70c38dc5","img/idcard-cetak-belakang.png":"47548934","driver.js":"0dd627dc","hazard.js":"85990f36","jalan.js":"52381b17","lib/qr-whl.js":"de6c4a99","gaji.js":"f98a2b04","kasbon.js":"b5aaa82c","dokumen.js":"fe360fcb","lembur.js":"40c78718","izin.js":"3f8d6c5d","suara/whl_pesan.mp3":"cfad48ab","poin.js":"45b09132","peringkat.js":"4d4ff612","poin-staf.js":"ad339950","kuesioner-driver.js":"712ea286","suara/whl_tiket.mp3":"1b4aced4","suara/whl_pengumuman.mp3":"1d6b1289","suara/whl_kuis.mp3":"28709782","ekspor.js":"e2b51811","roster.js":"c6258916","perdin.js":"3e07d1e4","lib/perdin-pdf.js":"da4bf489","ga.js":"bdbf4012","solar.js":"a63a9155","inv.js":"e034c672","simpan-site.js":"da0247e9","sites-bawaan.js":"22904f66","site.js":"12594922","site-beku.js":"69fa6fb8","dash-app.js":"4dd0aabb","gps-app.js":"70342e71","site-tema.js":"b57a3998","akses-site.js":"c7473b84","hub.js":"f07980db","laporan-direksi.js":"ffd4591d","asisten.js":"95bc6be7","app.js":"9ebf3f7f","img/logo-whl.png":"21090ae8","img/logo-whl-hitam.png":"21f2133a","img/logo-whl-biru.png":"db71b18a","img/logo-hadiah.jpg":"99748f98","gaya-3d.css":"99e22f14","suasana.js":"081b6f9f","kepala-tambang.js":"7bd71f9a","ikon-3d.js":"6f0f1d66","img/whl-beranda-siang.webp":"235b7ebc","img/whl-beranda-malam.webp":"e1f01bc2","img/whl-dash-siang.webp":"998c2a2f","img/whl-dash-malam.webp":"ea77dbe4","img/b-ban.webp":"81e6b66c","img/b-bd.webp":"f9626392","img/b-jalan.webp":"05a450ab","img/b-oli.webp":"7aa3fdcb","img/b-p2h.webp":"b464caf9","img/b-parkir.webp":"6073bf45","img/b-rusak.webp":"92de9c47","img/b-rute.webp":"656731d4","img/b-siap.webp":"206cc706","img/b-subcon.webp":"269212eb","img/b-tanggal.webp":"90796b66","img/b-unit.webp":"b3d30af4","img/i3/absen.webp":"0b9f54e7","img/i3/akun.webp":"540f85c9","img/i3/alarm.webp":"d35294d9","img/i3/centang.webp":"e9a9c4eb","img/i3/cuaca.webp":"8f9b7f8e","img/i3/dashProduksi.webp":"ad42be51","img/i3/database.webp":"053f1f67","img/i3/doSaya.webp":"d9a49479","img/i3/dokKasbon.webp":"7f935277","img/i3/dokSaya.webp":"5aa5a0e3","img/i3/dokumen.webp":"dbf55300","img/i3/forum.webp":"c92cad83","img/i3/gaji.webp":"9aae2d7b","img/i3/grafik.webp":"ec4249a7","img/i3/gudang.webp":"c24ebfcf","img/i3/hadiah.webp":"260e7d07","img/i3/hazard.webp":"706209e3","img/i3/hazardCek.webp":"2672ded8","img/i3/idcard.webp":"dded9595","img/i3/input.webp":"73316421","img/i3/insiden.webp":"9648057d","img/i3/jadwal.webp":"c8f5de7c","img/i3/jalan.webp":"758cfc74","img/i3/jam.webp":"460b0ee4","img/i3/kaos.webp":"7548621c","img/i3/kartuId.webp":"780fc6ef","img/i3/kasbon.webp":"cbcf8467","img/i3/katalog.webp":"14517d1a","img/i3/kotak.webp":"b1e3dd11","img/i3/kreatif.webp":"3294792a","img/i3/kuesioner.webp":"9408a9ef","img/i3/kuis.webp":"01725497","img/i3/kuota107.webp":"42963810","img/i3/laba.webp":"8bb70004","img/i3/lainnya.webp":"2a191c85","img/i3/lanyard.webp":"7f578855","img/i3/lokasi.webp":"135ebd34","img/i3/lonceng.webp":"c6a7d1a9","img/i3/menuInput.webp":"d9bf8db3","img/i3/monitor.webp":"3dd0cae9","img/i3/notaBengkel.webp":"72e8fa3f","img/i3/p2h.webp":"d914ca65","img/i3/paketData.webp":"821b1b93","img/i3/payung.webp":"2ae7d031","img/i3/pengumuman.webp":"b0f3c9ab","img/i3/peringkat.webp":"f6efea3a","img/i3/peta.webp":"a544d581","img/i3/poin.webp":"056898b8","img/i3/posKontrol.webp":"a361addc","img/i3/powerbank.webp":"4681fc2c","img/i3/profil.webp":"ac5af3a7","img/i3/proyeksi.webp":"a0ee62ad","img/i3/pulsa.webp":"7c9c027a","img/i3/rekapTukar.webp":"3b5aad44","img/i3/rumahWeb.webp":"b1c04a09","img/i3/solar.webp":"c6209f96","img/i3/truk.webp":"b3d30af4","img/i3/tukarAcc.webp":"2a0605db","img/i3/tumbler.webp":"514b6ddb","img/i3/ultah.webp":"b0784db4","img/i3/web.webp":"75e94d7e","img/i3/bnr-notif.webp":"bfcb16b6","img/i3/bnr-ksn.webp":"544c773e","img/i3/bnr-truk.webp":"670c941b","ikon/ikon-192.png":"4cc8a33d","ikon/ikon-512.png":"c8d48938","ikon/ikon-maskable-512.png":"67a83713","ikon/apple-touch-icon.png":"90d649f4","manifest.webmanifest":"7057c099"};
const BERKAS = ["./","index.html","absen.html","galat.html","gaya.css","tema-whl.css","gaya-absen.css","ikon.js","ilus3d.js","konfig.js","layar.js","tiruan.js","api.js","rasa.js","kirim-aman.js","kuesioner.js","ksn-wajib.js","skema-rute.js","forum-konfig.js","forum.js","lib/firebase/firebase-app-compat.js","lib/firebase/firebase-auth-compat.js","lib/firebase/firebase-firestore-compat.js","lib/firebase/firebase-storage-compat.js","lib/firebase/firebase-messaging-compat.js","pasang.js","banner.js","biometrik.js","online.js","kegiatan.css","kegiatan.js","laptop.css","laptop.js","ultah.js","kuota-app.js","ins-app.js","kuis.js","kuis-staf.js","nota.js","nota-edit.js","absen-app.js","laba.js","zoom-foto.js","kom-app.js","katalog.js","idcard.js","idcard-cetak.js","karyawan-form.js","adm-app.js","adm-scan.js","dosubcon.js","lib/scan-do-mtb.js","kasjasa.js","lembur-putus.js","lupa-absen.js","karyawan.js","rekening-driver.js","bpjs.js","lib/karyawan-ekspor.js","lib/karyawan-master.js","sidik-karyawan.js","kelola-user.js","database.js","database-visual.js","poskontrol.js","poskontrol-ban.js","poskontrol-setara.js","poskontrol-kws.js","poskontrol-banrevisi.js","poskontrol-p2h.js","menu-input.js","p2h.js","pilih-cepat.js","hrd.js","generator.js","pantau.js","lemburtim.js","lemburkamera.js","lemburfoto.js","lib/lembur-ekspor.js","lib/kop-whl-jpg.js","lembursendiri.js","kimper-sementara.js","muat-nanti.js","img/idcard-depan.jpg","img/idcard-belakang.jpg","img/idcard-cetak-depan.png","img/idcard-cetak-belakang.png","driver.js","hazard.js","jalan.js","lib/qr-whl.js","gaji.js","kasbon.js","dokumen.js","lembur.js","izin.js","suara/whl_pesan.mp3","poin.js","peringkat.js","poin-staf.js","kuesioner-driver.js","suara/whl_tiket.mp3","suara/whl_pengumuman.mp3","suara/whl_kuis.mp3","ekspor.js","roster.js","perdin.js","lib/perdin-pdf.js","ga.js","solar.js","inv.js","simpan-site.js","sites-bawaan.js","site.js","site-beku.js","dash-app.js","gps-app.js","site-tema.js","akses-site.js","hub.js","laporan-direksi.js","asisten.js","app.js","img/logo-whl.png","img/logo-whl-hitam.png","img/logo-whl-biru.png","img/logo-hadiah.jpg","gaya-3d.css","suasana.js","kepala-tambang.js","ikon-3d.js","img/whl-beranda-siang.webp","img/whl-beranda-malam.webp","img/whl-dash-siang.webp","img/whl-dash-malam.webp","img/b-ban.webp","img/b-bd.webp","img/b-jalan.webp","img/b-oli.webp","img/b-p2h.webp","img/b-parkir.webp","img/b-rusak.webp","img/b-rute.webp","img/b-siap.webp","img/b-subcon.webp","img/b-tanggal.webp","img/b-unit.webp","img/i3/absen.webp","img/i3/akun.webp","img/i3/alarm.webp","img/i3/centang.webp","img/i3/cuaca.webp","img/i3/dashProduksi.webp","img/i3/database.webp","img/i3/doSaya.webp","img/i3/dokKasbon.webp","img/i3/dokSaya.webp","img/i3/dokumen.webp","img/i3/forum.webp","img/i3/gaji.webp","img/i3/grafik.webp","img/i3/gudang.webp","img/i3/hadiah.webp","img/i3/hazard.webp","img/i3/hazardCek.webp","img/i3/idcard.webp","img/i3/input.webp","img/i3/insiden.webp","img/i3/jadwal.webp","img/i3/jalan.webp","img/i3/jam.webp","img/i3/kaos.webp","img/i3/kartuId.webp","img/i3/kasbon.webp","img/i3/katalog.webp","img/i3/kotak.webp","img/i3/kreatif.webp","img/i3/kuesioner.webp","img/i3/kuis.webp","img/i3/kuota107.webp","img/i3/laba.webp","img/i3/lainnya.webp","img/i3/lanyard.webp","img/i3/lokasi.webp","img/i3/lonceng.webp","img/i3/menuInput.webp","img/i3/monitor.webp","img/i3/notaBengkel.webp","img/i3/p2h.webp","img/i3/paketData.webp","img/i3/payung.webp","img/i3/pengumuman.webp","img/i3/peringkat.webp","img/i3/peta.webp","img/i3/poin.webp","img/i3/posKontrol.webp","img/i3/powerbank.webp","img/i3/profil.webp","img/i3/proyeksi.webp","img/i3/pulsa.webp","img/i3/rekapTukar.webp","img/i3/rumahWeb.webp","img/i3/solar.webp","img/i3/truk.webp","img/i3/tukarAcc.webp","img/i3/tumbler.webp","img/i3/ultah.webp","img/i3/web.webp","img/i3/bnr-notif.webp","img/i3/bnr-ksn.webp","img/i3/bnr-truk.webp","ikon/ikon-192.png","ikon/ikon-512.png","ikon/ikon-maskable-512.png","ikon/apple-touch-icon.png","manifest.webmanifest"]; /* JANGAN DIHAPUS: daftar unduhan APK Android (WebLiveInti.java). Diisi alat/jaga-apk.mjs dari kunci SIDIK. */
/* WEB PUSH (iPhone iOS 16.4+ dari Layar Utama, Chrome Android): Firebase Cloud Messaging. Pesan ber-"notification" ditampilkan otomatis
 * oleh pustaka Firebase; ketuk -> fcm_options.link (app web, ?buka=forum:ruang / tiket:lambung). */
try {
  importScripts('lib/firebase/firebase-app-compat.js', 'lib/firebase/firebase-messaging-compat.js');
  firebase.initializeApp({"apiKey":"AIzaSyB3Q5O6vnQcQfbpNNIbpWgJveXZO_NaSxw","authDomain":"whl-app-27862.firebaseapp.com","projectId":"whl-app-27862","storageBucket":"whl-app-27862.firebasestorage.app","messagingSenderId":"767196688829","appId":"1:767196688829:web:81f7db8ae4304250e1a2d4"});
  firebase.messaging();
} catch (e) { /* tanpa web push, cangkang app tetap jalan */ }
const DASAR = new URL('./', self.location).pathname, DAFTAR = new URL('./__daftar-sw__', self.location).href;
function kunci(p) { const h = SIDIK[p]; return new URL(p + (h ? '?v=' + h : ''), self.location).href; }
async function cocok(r, h) { /* isi = sidik? */
  if (!h) return true;
  try { const d = await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer()); return Array.from(new Uint8Array(d).slice(0, 4)).map((x) => x.toString(16).padStart(2, '0')).join('') === h; } catch (e) { return false; }
}
async function ambilSimpan(c, p) {
  const k = kunci(p), h = SIDIK[p];
  if (h && await c.match(k)) return 'ada'; /* sudah diambil halaman / rilis lalu, isi sama -> tidak diunduh lagi */
  for (let i = 0; i < 2; i++) {
    try { const r = await fetch(h ? new URL(p + '?s=1&v=' + h, self.location).href : k, { cache: h ? 'default' : 'no-store' }); /* alamat sama dengan index.html: skrip yang baru dimuat halaman tidak diunduh 2x */ if (r.ok && await cocok(r, h)) { await c.put(k, r); return 'unduh'; } } catch (e) { /* coba sekali lagi */ }
  }
  return 'gagal';
}
self.addEventListener('install', (e) => { e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(Object.keys(SIDIK).map((p) => ambilSimpan(c, p))); /* Bugi #10: tidak addAll -> 1 berkas gagal tidak menggagalkan semuanya */
  await self.skipWaiting();
})()); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => {
  const nama = await caches.keys();
  await Promise.all(nama.filter((n) => (n.startsWith('whl-cangkang-') || n.startsWith('whl-berkas-')) && n !== CACHE).map((n) => caches.delete(n)));
  const c = await caches.open(CACHE), kini = Object.keys(SIDIK).map(kunci); let lalu = [];
  try { const r = await c.match(DAFTAR); if (r) lalu = await r.json(); } catch (x) { lalu = []; }
  const simpan = new Set(kini.concat(Array.isArray(lalu) ? lalu : []).concat([DAFTAR]));
  for (const q of await c.keys()) if (!simpan.has(q.url)) await c.delete(q); /* rilis ke-2 sebelumnya dibuang */
  await c.put(DAFTAR, new Response(JSON.stringify(kini), { headers: { 'Content-Type': 'application/json' } }));
  await self.clients.claim();
})()); });
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(DASAR)) return; // bukan cangkang app: jangan ikut campur
  let p = u.pathname.slice(DASAR.length); try { p = decodeURIComponent(p); } catch (x) { /* biarkan */ } p = p || './';
  const v = u.searchParams.get('v'), halaman = q.mode === 'navigate' || p === './' || p.endsWith('.html') || p === 'versi.json';
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (!halaman) {
      const h = SIDIK[p];
      if (h !== undefined && (!v || v === h)) { /* berkas cangkang rilis ini: salinan HP dulu (instan) */
        const k = kunci(p), ada = await c.match(k); if (ada) return ada;
        try { const r = await fetch(k); if (r.ok && await cocok(r, h)) await c.put(k, r.clone()); return r; }
        catch (x) { const lama = await c.match(q, { ignoreSearch: true }); if (lama) return lama; throw x; }
      }
      /* ?v= lain (halaman rilis baru sebelum service worker baru aktif, atau halaman lama): sidik 8 huruf = isi pasti -> simpan; service worker baru memakainya */
      const sidik = !!(v && /^[0-9a-f]{8}$/.test(v)), kS = sidik ? new URL(p + '?v=' + v, self.location).href : q /* fix-apk-macet-14des: ?s=1&v= dan ?v= = satu simpanan */, ada2 = sidik ? await c.match(kS) : null; if (ada2) return ada2;
      try { const r = await fetch(q); if (r.ok && sidik && await cocok(r, v)) await c.put(kS, r.clone()); return r; }
      catch (x) { const lama = await c.match(q, { ignoreSearch: true }); if (lama) return lama; throw x; }
    }
    /* halaman & versi.json: jaringan dulu (maks 1,2 dtk kalau salinan ada, 3,5 dtk kalau belum) supaya rilis baru langsung terpakai */
    const kH = new URL(p, self.location).href, punya = await c.match(kH);
    try {
      const batas = new Promise((_, tolak) => setTimeout(() => tolak(new Error('lama')), punya ? 1200 : 3500));
      const r = await Promise.race([fetch(q, { cache: 'no-store' }), batas]);
      if (r && r.ok) await c.put(kH, r.clone());
      return r;
    } catch (x) {
      const ada = punya || (q.mode === 'navigate' ? (await c.match(kunci('index.html')) || await c.match(kunci('./'))) : null);
      if (ada) return ada;
      throw x;
    }
  })());
});
