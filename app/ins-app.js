/* WHL App: ANALISA INSIDEN VERSI APP (app-insiden-12des, Hesti 12 Des 2026).
 * Isi & aturan = halaman web Analisa Insiden WHL (Dashboard, Laporan Awal, Input Insiden / DO / Pelanggaran, Data, Analisa, Monitoring, PICA, Pengaturan).
 * Berkas ini DIRAKIT alat/rakit.mjs dari index.html live + alat/isi.js + tiket.js + alat/gaya.css. Ubah di sana, bukan di sini.
 * Server: DASHBOARD pusatTiketApp(sesi) -> tiket -> project Insiden InsApp.gs (api "insapp"). Tanpa tiket sah server menolak.
 * Simpan / hapus: satu nomor (cid) per isian. Sinyal putus / ditekan dua kali = nomor sama = tidak dobel.
 * Isian yang belum disimpan dicatat di HP ini saja (IndexedDB, per akun, 24 jam), dikembalikan saat form dibuka lagi.
 * Masih di halaman web: Isi Berkas LPI.
 * gaya-a-insiden-15des (Gepi): susunan layar gaya A (WHL_3D): kepala bergambar, form per langkah, kartu, grafik timbul, layar sukses. Panggilan server dan isi yang dikirim tidak berubah.
 */
(function () {
  'use strict';
  var G3 = window.WHL_3D, API = window.WHL_API, APP = 'INSIDEN', PINTU = 'insapp', el = null, CTX = null, LAYAR = null, TUJUAN = '';
  function sesi() { return CTX && CTX.sesi ? CTX.sesi() : null; }
  function roti(t) { if (CTX && CTX.roti) CTX.roti(t); }
  function alamat() { var s = window.WHL_SITE; return (s && s.app && s.app('INSIDEN')) || ''; }
  function boleh(S) { var u = S && S.user; return !!(u && S.tokenPusat && ['driver', 'hrd', 'pantau'].indexOf(u.peran) < 0 && /^https?:/.test(alamat())); }
  function punyaUrl(url, S) { return !!url && url === alamat() && boleh(S); }
  /* kartu "Input Insiden" (dan "Laporan Awal Kejadian" kalau dipasang lagi) alamatnya sama dengan kartu utama: tab tujuan dibaca dari tulisan kartunya */
  document.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('[data-web]'); if (!b) return; var t = b.textContent || ''; TUJUAN = /Laporan Awal Kejadian/i.test(t) ? 'vAwal' : /Input Insiden/i.test(t) ? 'vInsiden' : ''; }, true);
  /* ---------- jaringan: tiket dari DASHBOARD, lalu server tujuan ---------- */
  var TIKET = null;
  /* dibuka dari lembar "Input cepat": lembarnya ditutup dulu, karena posisinya di atas layar ini */
  function tutupLembar() { var b = document.querySelector('#tirai.buka [data-aksi="tutup"]'); if (b) b.click(); }
  function acakHex(n) { var a = new Uint8Array(n); window.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function tiket(baru) {
    var S = sesi(); if (!S || !S.tokenPusat) return Promise.reject({ login: true });
    if (!baru && TIKET && TIKET.sesi === S.tokenPusat && TIKET.sampai - Date.now() > 300000) return Promise.resolve(TIKET.t);
    if (API.Pusat.punya && !API.Pusat.punya('pusatTiketApp')) return Promise.reject({ belum: true });
    return API.Pusat.panggil('pusatTiketApp', [S.tokenPusat, APP, baru ? 'baru' : ''], 30000).then(function (h) {
      if (h && h.login === false) throw { login: true };
      if (!h || !h.ok) throw { message: (h && h.pesan) || 'Server menolak.', jaringan: !!(h && h.sibuk) };
      TIKET = { t: h.tiket, sampai: h.sampai, sesi: S.tokenPusat }; return h.tiket;
    }, function (e) { throw { jaringan: true, message: navigator.onLine && !/failed to fetch|load failed|networkerror/i.test((e && e.message) || '') ? ((e && e.message) || 'Server lama menjawab.') : 'Tidak ada sinyal. Cek internet, coba lagi.' }; });
  }
  function kirimSekali(fn, args, t, ms, cid) {
    return new Promise(function (ok, no) {
      var tm = setTimeout(function () { no({ jaringan: true, message: 'Server lama menjawab. Cek sinyal, coba lagi.' }); }, ms), isi = { api: PINTU, fn: fn, tiket: t, args: args }; if (cid) isi.cid = cid;
      fetch(alamat(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(isi), redirect: 'follow', cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw { jaringan: true, message: 'Server sedang sibuk (HTTP ' + r.status + ').' }; return r.text(); })
        .then(function (x) {
          var b; try { b = JSON.parse(x); } catch (e) { throw { belum: true }; } clearTimeout(tm);
          if (b && b.ok && b.hasil) ok(b.hasil); else if (b && b.sibuk) no({ jaringan: true, message: 'Server sedang sibuk, coba lagi sebentar.' }); else if (b && b.pesan) no({ message: b.pesan }); else no({ belum: true });
        }).catch(function (e) { clearTimeout(tm); no(e && (e.jaringan || e.belum) ? e : { jaringan: true, message: 'Tidak ada sinyal. Cek internet, coba lagi.' }); });
    });
  }
  /* maks = berapa kali dicoba kalau jaringan putus. Untuk simpan, nomor kirimnya tetap sama di tiap percobaan. */
  function rpc(fn, args, o) {
    o = o || {}; var maks = o.maks || 2, ms = o.ms || 45000, ganti = 0;
    function coba(ke, baru) {
      return tiket(baru).then(function (t) { return kirimSekali(fn, args || [], t, ms, o.cid); }).then(function (h) {
        if (h && h.tiket === false) { if (ganti++) throw { message: 'Sesi menu ini tidak diterima server. Tutup lalu buka lagi.' }; return coba(ke, true); }
        return h;
      }, function (e) { if (e && e.jaringan && ke < maks && (!o.hidup || o.hidup())) return new Promise(function (r) { setTimeout(r, ke * 2000); }).then(function () { return coba(ke + 1); }); throw e; });
    }
    return coba(1, false);
  }
  function sesiGugur() { tutup(true); if (CTX && CTX.sesiHabis) CTX.sesiHabis(); }
  /* ---------- isian belum tersimpan, di HP ini saja ---------- */
  function akun() { var S = sesi(); return 'u_' + String((S && S.user && (S.user.id || S.user.nrp)) || ''); }
  function db(kerja) {
    return new Promise(function (ok, no) {
      if (!window.indexedDB) { no(); return; }
      var r = indexedDB.open('whlIns', 1); r.onupgradeneeded = function () { r.result.createObjectStore('draf'); }; r.onerror = no;
      r.onsuccess = function () { var d = r.result, t = d.transaction('draf', 'readwrite'), q = kerja(t.objectStore('draf')); t.oncomplete = function () { d.close(); ok(q && q.result); }; t.onerror = t.onabort = function () { d.close(); no(); }; };
    });
  }
  function diam() { /* catatan di HP gagal: isian di layar tetap ada */ }
  function lupakan() { if (el) tutup(true); TIKET = null; db(function (s) { return s.clear(); }).then(diam, diam); }

  /* ---------- buka / tutup ---------- */
  function bukaLapis(ctx) {
    if (el) return; CTX = ctx; tutupLembar(); gaya(); var ke = TUJUAN; TUJUAN = ''; el = document.createElement('div'); el.className = 'lapis ksnLapis inLapis w3-layar'; document.body.appendChild(el);
    el.innerHTML = '<div class="w3-gulir"><div id="in-kp"></div><main class="w3-isi w3-naik"><div class="inTabs" id="in-nav" role="tablist"></div><div class="w3-kubus"><div>' + ['vDash', 'vInsiden', 'vAwal', 'vDo', 'vPelanggaran', 'vData', 'vAnalisa', 'vMonitor', 'vPica', 'vLpi', 'vSetting'].map(function (v) { return '<div id="in-' + v + '" class="view"></div>'; }).join('') + '</div></div><div class="inKaki"><button type="button" class="w3-taut" data-a="web">Versi web</button></div></main></div><div class="inSukses" id="in-sukses"></div>'
      + '<div class="ov" id="in-ov" role="dialog" aria-modal="true"><div class="mdl" id="in-mdl"></div></div><div class="inToast" id="in-toast" role="status"></div>';
    var akar = el; requestAnimationFrame(function () { akar.classList.add('tampil'); }); LAYAR = layar(akar, ke);
  }
  function tutup(paksa) { if (!el) return; var x = el; LAYAR.catat(); el = null; LAYAR = null; x.classList.remove('tampil'); setTimeout(function () { x.remove(); }, paksa === true ? 0 : 220); }
  function kembali() { if (!el) return false; if (!LAYAR.mundur()) tutup(); return true; }

  function layar(akar, KE) {
    function hidup() { return el === akar; }
    var TULIS = { simpanData: 1, hapusData: 1, simpanPica: 1, uploadFoto: 1 }, NOMOR = {}, KINI = 0, NAIK = {}, DRAF = {}, tD = 0, AN = null;
    function sidik(t) { var h = 5381, g = 52711; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); h = ((h << 5) + h + c) | 0; g = ((g << 5) + g) ^ c; } return t.length + '_' + (h >>> 0) + '_' + (g >>> 0); }
    /* pengganti google.script.run: rantai & urutan penangan sama, jalurnya lewat tiket App */
    function gs() {
      var ok = null, no = null, o = { withSuccessHandler: function (f) { ok = f; return o; }, withFailureHandler: function (f) { no = f; return o; } };
      ['initApp', 'bacaMaster', 'getData', 'getAnalisa', 'getDashboard', 'getMonitoring', 'getPica', 'getDaftarMaster', 'simpanData', 'hapusData', 'simpanPica', 'uploadFoto'].forEach(function (fn) {
        o[fn] = function () {
          var a = Array.prototype.slice.call(arguments), tulis = TULIS[fn], k = tulis ? fn + sidik(JSON.stringify(a)) : '', cid = tulis ? (NOMOR[k] = NOMOR[k] || 'in-' + acakHex(12)) : '';
          rpc(fn, a, { maks: tulis ? 4 : 2, ms: fn === 'uploadFoto' ? 120000 : 60000, cid: cid, hidup: hidup }).then(function (h) {
            if (h.ok) { if (tulis) delete NOMOR[k]; if (hidup() && ok) ok(h.data); } else if (hidup() && no) no({ message: h.pesan || 'Server menolak.' });
          }, function (e) { if (!hidup()) return; if (e && e.login) { sesiGugur(); return; } if (no) no(e && e.belum ? { belum: true, message: 'Server belum diperbarui untuk layar ini.' } : e || { message: 'Gagal.' }); });
        };
      });
      return o;
    }

    /* ===== dari index.html (f2798051) ===== */
    var APP = { master:{}, bucket:{}, urlSheet:'', namaSheet:'', user:'', siap:false };
    var EDIT = { INSIDEN:null, DO:null, PELANGGARAN:null };
    var FOTO = { INSIDEN:'', DO:'', PELANGGARAN:'' };

    var MENU = [
      { id:'vDash',        nm:'Dashboard',      gb:'insiden', fn:muatDashboard },
      { id:'vAwal',        nm:'Laporan Awal',   gb:'alarm', fn:function(){ gambarAwal(); } },
      { id:'vInsiden',     nm:'Input Insiden',  gb:'input', fn:function(){ gambarForm('INSIDEN'); } },
      { id:'vDo',          nm:'Input DO',       gb:'doSaya', fn:function(){ gambarForm('DO'); } },
      { id:'vPelanggaran', nm:'Input Pelanggaran', gb:'hazard', fn:function(){ gambarForm('PELANGGARAN'); } },
      { id:'vData',        nm:'Data',          gb:'database', fn:muatData },
      { id:'vAnalisa',     nm:'Halaman Analisa', gb:'grafik', fn:muatAnalisa },
      { id:'vMonitor',     nm:'Monitoring',     gb:'jam', fn:muatMonitoring },
      { id:'vPica',        nm:'PICA',           gb:'centang', fn:function(){ muatPica('vPica'); } },
      { id:'vLpi',         nm:'Berkas LPI (web)', gb:'dokumen', fn:function(){} }, /* insiden-isi-berkas-29nov */
      { id:'vSetting',     nm:'Pengaturan',     gb:'menuInput', fn:gambarSetting }
    ];
    var LGK = { INSIDEN:0, DO:0, PELANGGARAN:0 }, THUMB = {};

    /* ---------- kepala, pilihan, sukses (gaya A) ---------- */
    /** kepala layar. Jawaban server yang telat dari tab lain tidak menimpa kepala tab yang sedang dibuka. */
    function kp(v, o){
      if(MENU[KINI].id !== v) return;
      var m = MENU[KINI], b = { judul:m.nm, kecil:'Analisa Insiden', kembali:'data-a="kembali"', kananHtml:'<button type="button" class="w3-bulat" data-a="ulang" aria-label="Muat ulang">'+G3.ikon('segar')+'</button>', gambar:o.pendek ? '' : m.gb };
      Object.keys(o).forEach(function(k){ b[k] = o[k]; });
      $('kp').innerHTML = G3.kepala(b);
      akar.querySelector('main').classList.toggle('w3-naik', !o.pendek);
      G3.paralaks(akar);
    }
    function besar(x){ return '<b>' + esc(x) + '</b>'; }
    function bunyi(n){ var R = window.WHL_RASA; if(R && R.bunyi) R.bunyi(n); }
    function galatV(v, e, pesan){ kp(v, { label:'Belum bisa dimuat', angkaHtml:besar('-') }); return G3.gagal({ ket:(pesan||'') + ((e && e.message) || e), tombol:{ t:'Coba lagi', attr:'data-a="ulang"' } }); }
    function bukaModal(){ $('ov').classList.add('on'); $('mdl').scrollTop = 0; bunyi('pop'); }
    /** pilihan pendek jadi tombol besar. Nilainya tetap disimpan di <select> aslinya (id sama), jadi yang dikirim tidak berubah. */
    function pil(sel){
      if(!sel || sel.tagName !== 'SELECT' || sel._pil) return;
      var L = Array.prototype.filter.call(sel.options, function(o){ return o.value; }), bolehKosong = sel.options.length > L.length;
      if(L.length < 2 || L.length > 6 || L.some(function(o){ return o.value.length > 26; })) return;
      var d = document.createElement('div'); d.className = 'inPil'; d.setAttribute('role', 'group');
      sel.parentNode.insertBefore(d, sel); sel.style.display = 'none';
      sel._pil = function(){ d.innerHTML = L.map(function(o){ var on = sel.value === o.value; return '<button type="button" aria-pressed="'+on+'" class="'+(on?'on':'')+'" data-pv="'+esc(o.value)+'">'+esc(o.value)+'</button>'; }).join(''); };
      sel._pil(); sel.addEventListener('change', sel._pil);
      d.onclick = function(e){ var b = e.target.closest('[data-pv]'); if(!b) return; var v = b.getAttribute('data-pv'); sel.value = sel.value === v && bolehKosong ? '' : v; bunyi('ketuk'); sel.dispatchEvent(new Event('change', { bubbles:true })); };
    }
    function layarSukses(o){ var s = $('sukses'); s.innerHTML = G3.sukses(o); s.classList.add('on'); G3.rayakan(s); }
    function tutupSukses(){ $('sukses').classList.remove('on'); $('sukses').innerHTML = ''; }
    /** tab pilihan jenis (Insiden / DO / Pelanggaran): pilnya bergeser, isinya dimuat ulang oleh pemanggil */
    function tabJenis(id, kini, ubah){
      var J = ['INSIDEN','DO','PELANGGARAN'], w = $(id), NM = { INSIDEN:'Insiden', DO:'DO', PELANGGARAN:'Pelanggaran' };
      w.innerHTML = G3.tab(J.map(function(j){ return { t:NM[j], attr:'data-j="'+j+'"' }; }), J.indexOf(kini));
      w.onclick = function(e){ var b = e.target.closest('[data-j]'); if(!b || b.classList.contains('on')) return; var t = w.firstChild;
        Array.prototype.forEach.call(t.querySelectorAll('button'), function(x){ x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
        t.style.setProperty('--w3t', J.indexOf(b.dataset.j)); bunyi('tab'); ubah(b.dataset.j); };
    }
    function chipKini(wadah, b){ Array.prototype.forEach.call($(wadah).querySelectorAll('.w3-chip'), function(x){ x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }

    // ===========================================================================
    // UTIL
    // ===========================================================================
    function $(id){ id = String(id); return akar.querySelector('#' + (id.indexOf('in-') === 0 ? id : 'in-' + id)); }
    function esc(s){ return String(s===null||s===undefined?'':s).replace(/[&<>"']/g,function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
    function num(n){ return Number(n||0).toLocaleString('id-ID'); }
    function rp(n){ if(!n) return 'Rp 0'; return 'Rp ' + Number(n).toLocaleString('id-ID'); }
    function rpSingkat(n){
      n = Number(n||0);
      if(n >= 1e9) return 'Rp ' + (n/1e9).toFixed(1).replace('.',',') + ' M';
      if(n >= 1e6) return 'Rp ' + (n/1e6).toFixed(1).replace('.',',') + ' jt';
      if(n >= 1e3) return 'Rp ' + Math.round(n/1e3) + ' rb';
      return 'Rp ' + n;
    }
    function hariIni(){ var d=new Date(); return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
    function p2(n){ return (n<10?'0':'')+n; }

    function toast(msg, err){
      var t = $('toast');
      t.textContent = msg;
      t.className = 'inToast on' + (err ? ' err' : '');
      clearTimeout(t._t);
      t._t = setTimeout(function(){ t.className = 'inToast' + (err?' err':''); }, 3600);
    }

    // Modal sendiri — alert/confirm/prompt bawaan browser diblokir di iframe sandbox Apps Script
    function info(judul, isi){
      $('mdl').innerHTML = '<h3>'+esc(judul)+'</h3><p>'+esc(isi)+'</p>'
        + '<div class="act"><button class="btn w3-utama" id="in-mOk">Oke</button></div>';
      bukaModal();
      $('mOk').onclick = tutupModal;
    }
    function konfirm(judul, isi, onYa, labelYa){
      $('mdl').innerHTML = '<h3>'+esc(judul)+'</h3><p>'+esc(isi)+'</p>'
        + '<div class="act"><button class="btn w3-kedua" id="in-mNo">Batal</button>'
        + '<button class="btn w3-bahaya" id="in-mYa">'+esc(labelYa||'Ya, lanjut')+'</button></div>';
      bukaModal();
      $('mNo').onclick = tutupModal;
      $('mYa').onclick = function(){ tutupModal(); onYa(); };
    }
    function tutupModal(){ $('ov').classList.remove('on'); }
    $('ov').addEventListener('click', function(e){ if(e.target === $('ov')) tutupModal(); });

    function memuat(el, teks){
      $(el).innerHTML = '<p class="inMuat" role="status">' + esc(teks||'Memuat...') + '</p>' + G3.memuat(3);
    }

    // ===========================================================================
    // NAV
    // ===========================================================================
    function gambarNav(){
      $('nav').innerHTML = MENU.map(function(m,i){
        return '<button type="button" role="tab" data-i="'+i+'">'+G3.gambar(m.gb, '')+'<span>'+m.nm+'</span></button>';
      }).join('');
      Array.prototype.forEach.call($('nav').children, function(b){
        b.onclick = function(){ buka(Number(b.dataset.i), true); };
      });
    }
    function buka(i, gerak){
      catatSekarang();
      if(MENU[i].id === 'vLpi'){ CTX.lengkap(alamat()); return; }
      var lama = KINI;
      function tukar(){
        KINI = i;
        MENU.forEach(function(m,j){
          $(m.id).classList.toggle('on', i===j);
          $('nav').children[j].classList.toggle('on', i===j);
          $('nav').children[j].setAttribute('aria-selected', i===j);
        });
        akar.querySelector('.w3-gulir').scrollTop = 0;
        MENU[i].fn();
        var bAktif = $('nav').children[i];
        if(bAktif) $('nav').scrollLeft = bAktif.offsetLeft - ($('nav').clientWidth - bAktif.offsetWidth) / 2;
      }
      if(gerak && lama !== i) G3.pindahTab(akar, tukar, i > lama ? 1 : -1); else tukar();
    }

    // ===========================================================================
    // KONFIGURASI FORM — sumber tunggal buat 3 form input
    // ===========================================================================
    var FORM = {
      INSIDEN: [
        { st:'Waktu & Lokasi', f:[
          { k:'Tanggal', t:'date', req:1 },
          { k:'Jam', t:'time', hint:'slot 24 jam dihitung otomatis' },
          { k:'Perusahaan', t:'sel', m:'PERUSAHAAN', req:1 },
          { k:'Departemen', t:'sel', m:'DEPARTEMEN' },
          { k:'Lokasi Spesifik', t:'sel', m:'LOKASI' },
          { k:'Rute', t:'sel', m:'RUTE' }
        ]},
        { st:'Unit & Karyawan', f:[
          { k:'No Unit', t:'txt', ph:'DT WHL 1009' },
          { k:'Jenis Alat', t:'sel', m:'JENIS ALAT' },
          { k:'Nama Karyawan', t:'txt' },
          { k:'Jabatan', t:'sel', m:'JABATAN' },
          { k:'Umur', t:'num', ph:'43', hint:'tahun' },
          { k:'Masa Kerja (bulan)', t:'masa' }
        ]},
        { st:'Detail Insiden', f:[
          { k:'Kategori Insiden', t:'sel', m:'KATEGORI INSIDEN' },
          { k:'Jenis Insiden', t:'sel', m:'JENIS INSIDEN' },
          { k:'Jenis Kontak', t:'sel', m:'JENIS KONTAK' },
          { k:'Sumber Insiden', t:'sel', m:'SUMBER INSIDEN' },
          { k:'Bagian Luka', t:'sel', m:'BAGIAN LUKA' },
          { k:'Loss Cost (Rp)', t:'num', ph:'3000000', hint:'angka polos, tanpa titik' },
          { k:'Tonase Unit', t:'num', ph:'27.3' },
          { k:'Kronologi', t:'area', wide:1 }
        ]},
        { st:'Analisa Penyebab', f:[
          { k:'Penyebab Langsung', t:'sel', m:'PENYEBAB LANGSUNG' },
          { k:'Penyebab Dasar', t:'sel', m:'PENYEBAB DASAR' },
          { k:'Keterangan Penyebab Langsung', t:'area', wide:1 },
          { k:'Keterangan Penyebab Dasar', t:'area', wide:1 }
        ]},
        { st:'TTA / KTA & Faktor', f:[
          { k:'TTA', t:'saran', m:'TTA', hint:'Tindakan Tidak Aman' },
          { k:'KTA', t:'saran', m:'KTA', hint:'Kondisi Tidak Aman' },
          { k:'Faktor Manusia', t:'saran', m:'FAKTOR MANUSIA' },
          { k:'Faktor Pekerjaan', t:'saran', m:'FAKTOR PEKERJAAN' },
          { k:'Catatan', t:'area', wide:1 }
        ]},
        { st:'Tindak Lanjut', f:[
          { k:'Kategori Tindakan Perbaikan', t:'sel', m:'TINDAKAN PERBAIKAN' },
          { k:'PIC', t:'txt' },
          { k:'Due Date', t:'date' },
          { k:'Tanggal Pemenuhan', t:'date' },
          { k:'Status', t:'sel', m:'STATUS' },
          { k:'Uraian Tindakan Perbaikan', t:'area', wide:1 },
          { k:'Tindakan Pencegahan', t:'area', wide:1 },
          { k:'Foto', t:'foto', wide:1 }
        ]}
      ],
      DO: [
        { st:'Waktu & Rute', f:[
          { k:'Tanggal', t:'date', req:1 },
          { k:'Jam', t:'time' },
          { k:'Perusahaan', t:'sel', m:'PERUSAHAAN', req:1 },
          { k:'Rute', t:'sel', m:'RUTE' },
          { k:'Lokasi Spesifik', t:'sel', m:'LOKASI' }
        ]},
        { st:'Detail DO', f:[
          { k:'Jenis DO Bermasalah', t:'sel', m:'JENIS DO BERMASALAH' },
          { k:'Penyebab', t:'sel', m:'PENYEBAB DO' },
          { k:'Kronologi', t:'area', wide:1 }
        ]},
        { st:'Unit & Karyawan', f:[
          { k:'No Unit', t:'txt', ph:'DT WHL 026' },
          { k:'Jenis Alat', t:'sel', m:'JENIS ALAT' },
          { k:'Nama Karyawan', t:'txt' },
          { k:'Jabatan', t:'sel', m:'JABATAN' },
          { k:'Umur', t:'num', hint:'tahun' },
          { k:'Masa Kerja (bulan)', t:'masa' }
        ]},
        { st:'Tindak Lanjut', f:[
          { k:'Kategori Tindakan Perbaikan', t:'sel', m:'TINDAKAN PERBAIKAN' },
          { k:'PIC', t:'txt' },
          { k:'Due Date', t:'date' },
          { k:'Tanggal Pemenuhan', t:'date' },
          { k:'Status', t:'sel', m:'STATUS' },
          { k:'Uraian Tindakan Perbaikan', t:'area', wide:1 },
          { k:'Foto', t:'foto', wide:1 }
        ]}
      ],
      PELANGGARAN: [
        { st:'Waktu & Lokasi', f:[
          { k:'Tanggal', t:'date', req:1 },
          { k:'Jam', t:'time' },
          { k:'Perusahaan', t:'sel', m:'PERUSAHAAN', req:1 },
          { k:'Rute', t:'sel', m:'RUTE' },
          { k:'Lokasi Spesifik', t:'sel', m:'LOKASI' }
        ]},
        { st:'Detail Pelanggaran', f:[
          { k:'Jenis Pelanggaran', t:'sel', m:'JENIS PELANGGARAN' },
          { k:'Kronologi', t:'area', wide:1 }
        ]},
        { st:'Unit & Karyawan', f:[
          { k:'No Unit', t:'txt', ph:'WHL 040' },
          { k:'Jenis Alat', t:'sel', m:'JENIS ALAT' },
          { k:'Nama Karyawan', t:'txt' },
          { k:'Jabatan', t:'sel', m:'JABATAN' },
          { k:'Umur', t:'num', hint:'tahun' },
          { k:'Masa Kerja (bulan)', t:'masa' }
        ]},
        { st:'Tindak Lanjut', f:[
          { k:'Kategori Tindakan Perbaikan', t:'sel', m:'TINDAKAN PERBAIKAN' },
          { k:'PIC', t:'txt' },
          { k:'Due Date', t:'date' },
          { k:'Tanggal Pemenuhan', t:'date' },
          { k:'Status', t:'sel', m:'STATUS' },
          { k:'Uraian Tindakan Perbaikan', t:'area', wide:1 },
          { k:'Foto', t:'foto', wide:1 }
        ]}
      ]
    };

    var JUDUL = { INSIDEN:'Insiden', DO:'DO Bermasalah', PELANGGARAN:'Pelanggaran' };
    var VIEW = { INSIDEN:'vInsiden', DO:'vDo', PELANGGARAN:'vPelanggaran' };

    // ===========================================================================
    // FORM INPUT
    // ===========================================================================
    function idFld(jenis, k){ return 'f_' + jenis + '_' + k.replace(/[^a-zA-Z0-9]/g,'_'); }

    function gambarForm(jenis, isi){
      isi = isi || EDIT[jenis] || {};
      var edit = !!isi['ID'];
      var h = '';

      FORM[jenis].forEach(function(sec, si){
        h += '<section class="sect w3-kotak" data-s="'+si+'" aria-label="'+esc(sec.st)+'"><div class="grid">';
        sec.f.forEach(function(f){ h += fieldHtml(jenis, f, isi[f.k]); });
        h += '</div></section>';
      });

      h += '<button type="button" class="w3-taut inBuang" id="in-btnReset_'+jenis+'">' + (edit ? 'Batal Edit' : 'Kosongkan') + '</button>'
         + '<div class="fbar">'
         + '<button type="button" class="btn w3-kedua" id="in-btnSimpan_'+jenis+'">' + (edit ? 'Simpan Perubahan' : 'Simpan') + '</button>'
         + '<button type="button" class="w3-utama" id="in-btnLanjut_'+jenis+'">Lanjut' + G3.ikon('kanan') + '</button>'
         + '</div>';

      $(VIEW[jenis]).innerHTML = h;

      // isi dropdown + nilai
      FORM[jenis].forEach(function(sec){
        sec.f.forEach(function(f){
          var el = $(idFld(jenis, f.k));
          if(!el) return;
          if(f.t === 'sel'){
            var list = APP.master[f.m] || [];
            el.innerHTML = '<option value="">— pilih —</option>' + list.map(function(o){
              return '<option value="'+esc(o)+'">'+esc(o)+'</option>'; }).join('');
            // 2 Nov: isian lama yang tidak ada di daftar (mis. lokasi ketik bebas dari Laporan Awal) tetap dipertahankan, tidak hilang saat disimpan
            if(isi[f.k] && list.indexOf(String(isi[f.k])) < 0) el.innerHTML += '<option value="'+esc(isi[f.k])+'">'+esc(isi[f.k])+' (isian lama)</option>';
            el.value = isi[f.k] || (f.k==='Status' && !edit ? 'Open' : '');
          } else if(f.t === 'masa'){
            var v = isi[f.k];
            if(v !== '' && v !== undefined && v !== null){
              if(Number(v) >= 12 && Number(v) % 12 === 0){
                el.value = Number(v)/12; $(idFld(jenis,f.k)+'_u').value = 'tahun';
              } else { el.value = v; $(idFld(jenis,f.k)+'_u').value = 'bulan'; }
            }
          } else if(f.t !== 'foto'){
            el.value = (isi[f.k] === undefined || isi[f.k] === null) ? '' : isi[f.k];
          }
        });
      });
      PM.pasangForm(jenis); /* dropdown-insiden-lama-29nov */
      FORM[jenis].forEach(function(sec){ sec.f.forEach(function(f){ if(f.t === 'sel') pil($(idFld(jenis, f.k))); }); });
      var tg = $(idFld(jenis,'Tanggal'));
      if(tg && !tg.value) tg.value = hariIni();

      FOTO[jenis] = isi['Foto'] || '';
      if(!FOTO[jenis]) delete THUMB[jenis];
      pvFoto(jenis, 'Foto tersimpan');

      var fi = $(idFld(jenis,'Foto'));
      if(fi) fi.onchange = function(){ pilihFoto(jenis, fi); };

      $('btnSimpan_'+jenis).onclick = function(){ simpan(jenis); };
      $('btnLanjut_'+jenis).onclick = function(){ langkahKe(jenis, LGK[jenis] + 1, true); };
      $(VIEW[jenis]).oninput = function(){ hitungSect(jenis); };
      $(VIEW[jenis]).onchange = function(){ hitungSect(jenis); };
      langkahKe(jenis, LGK[jenis]);
      drafPulih(VIEW[jenis]);
      $('btnReset_'+jenis).onclick = function(){ drafBuang(VIEW[jenis]); EDIT[jenis]=null; FOTO[jenis]=''; LGK[jenis]=0; gambarForm(jenis, {}); akar.querySelector('.w3-gulir').scrollTop = 0; };
    }

    /** form per langkah: satu bagian tampil, nomor di kepala bisa diketuk langsung, Simpan selalu ada. */
    function langkahKe(jenis, s, gerak){
      var v = $(VIEW[jenis]), n = FORM[jenis].length, lama = LGK[jenis]; s = Math.max(0, Math.min(n - 1, s));
      function tukar(){
        LGK[jenis] = s;
        Array.prototype.forEach.call(v.querySelectorAll('.sect'), function(x, i){ x.classList.toggle('kini', i === s); });
        var akhir = s === n - 1, bS = $('btnSimpan_'+jenis), edit = !!(EDIT[jenis] && EDIT[jenis]['ID']);
        $('btnLanjut_'+jenis).style.display = akhir ? 'none' : '';
        bS.classList.toggle('w3-utama', akhir); bS.classList.toggle('w3-kedua', !akhir);
        kp(VIEW[jenis], { pendek:1, judul:(edit ? 'Edit ' : 'Input ') + JUDUL[jenis], kecil:edit ? String(EDIT[jenis]['ID']) : 'Analisa Insiden', isiHtml:'<div class="inTangga" id="in-tangga"></div>' });
        hitungSect(jenis);
      }
      if(!gerak || s === lama){ tukar(); return; }
      G3.pindahTab(akar, function(){ tukar(); akar.querySelector('.w3-gulir').scrollTop = 0; }, s > lama ? 1 : -1);
    }

    function fieldHtml(jenis, f, val){
      var id = idFld(jenis, f.k);
      var lbl = '<label for="in-'+id+'">' + esc(f.k.replace(' (bulan)','')) + (f.req ? ' <span class="req">* wajib</span>' : '')
              + (f.hint ? ' <span class="muted" style="text-transform:none;letter-spacing:0">· '+esc(f.hint)+'</span>' : '')
              + '</label>';
      var cls = 'fld' + (f.wide ? ' wide' : '');
      var inp;
      if(f.t === 'foto') lbl = '<span class="inLb">Foto</span>';
      if(f.t === 'sel')       inp = '<select id="in-'+id+'"></select>';
      else if(f.t === 'area') inp = '<textarea id="in-'+id+'" placeholder="'+esc(f.ph||'')+'"></textarea>';
      else if(f.t === 'saran') inp = '<input type="text" id="in-'+id+'" list="in-'+id+'_dl" autocomplete="off" placeholder="ketik / pilih saran">'
          + '<datalist id="in-'+id+'_dl">' + (((APP.saranFaktor||{})[f.m]) || []).map(function(o){ return '<option value="'+esc(o)+'">'; }).join('') + '</datalist>';
      else if(f.t === 'date') inp = '<input type="date" id="in-'+id+'">';
      else if(f.t === 'time') inp = '<input type="time" id="in-'+id+'">';
      else if(f.t === 'num')  inp = '<input type="number" step="any" id="in-'+id+'" placeholder="'+esc(f.ph||'')+'">';
      else if(f.t === 'masa') inp = '<div style="display:flex;gap:6px">'
          + '<input type="number" step="any" id="in-'+id+'" placeholder="4" style="flex:1">'
          + '<select id="in-'+id+'_u" style="width:116px;flex:none"><option value="bulan">bulan</option><option value="tahun">tahun</option></select></div>';
      else if(f.t === 'foto') inp = '<div class="inFoto"><label class="w3-bukti" for="in-'+id+'"><span class="bIk">'+G3.ikon('foto')+'</span><span><b>Pasang foto kejadian</b><small>Dari kamera atau galeri. Bisa diganti atau dihapus sebelum disimpan</small></span></label>'
          + '<input type="file" class="inFile" id="in-'+id+'" accept="image/*"><div id="in-'+id+'_pv"></div></div>';
      else inp = '<input type="text" id="in-'+id+'" placeholder="'+esc(f.ph||'')+'">';
      return '<div class="'+cls+'">' + lbl + inp + (f.req ? '<div class="awerr" id="in-'+id+'_e"></div>' : '') + '</div>';
    }

    /** tampilan foto menurut FOTO[jenis]: ada = gambar + Buka, Ganti, Hapus */
    function pvFoto(jenis, teks){
      var pv = $(idFld(jenis,'Foto') + '_pv'); if(!pv) return;
      pv.parentNode.classList.toggle('ada', !!FOTO[jenis]);
      pv.innerHTML = !FOTO[jenis] ? '' : '<div class="w3-bukti ada">' + (THUMB[jenis] ? '<span class="gb"><img src="'+esc(THUMB[jenis])+'" alt="Foto kejadian"></span>' : '<span class="bIk">'+G3.ikon('gambar')+'</span>')
        + '<span><b>'+esc(teks)+'</b><span class="dua"><a class="w3-kecilT" href="'+esc(FOTO[jenis])+'" target="_blank">Buka</a><label class="w3-kecilT" for="in-'+idFld(jenis,'Foto')+'">Ganti</label><button type="button" class="w3-kecilT" data-bf="'+jenis+'">Hapus</button></span></span></div>';
    }
    function pilihFoto(jenis, input){
      var file = input.files[0];
      var pv = $(idFld(jenis,'Foto') + '_pv');
      if(!file){ FOTO[jenis]=''; pvFoto(jenis); return; }
      if(file.size > 30*1024*1024){
        input.value=''; pvFoto(jenis, 'Foto terunggah');
        info('Foto kebesaran', 'Ukuran maksimal 30 MB. Foto ini ' + (file.size/1048576).toFixed(1) + ' MB.');
        return;
      }
      pv.parentNode.classList.add('ada');
      pv.innerHTML = '<div class="w3-bukti"><span class="bIk"><span class="spin"></span></span><span><b>Mengunggah foto...</b><small>Jangan tutup layar ini dulu</small></span></div>';
      NAIK[jenis] = 1;
      kecilkan(file, function(data){
        gs()
          .withSuccessHandler(function(url){
            delete NAIK[jenis]; FOTO[jenis] = url; THUMB[jenis] = data; catat(VIEW[jenis]); hitungSect(jenis);
            pvFoto(jenis, 'Foto terunggah');
          })
          .withFailureHandler(function(e){
            delete NAIK[jenis]; FOTO[jenis]=''; input.value='';
            pvFoto(jenis); hitungSect(jenis);
            info('Gagal unggah foto', e.message || e);
          })
          .uploadFoto(data, String(file.name || 'foto').replace(/\.\w+$/, '') + '.jpg');
      }, function(){ delete NAIK[jenis]; input.value=''; pvFoto(jenis, 'Foto terunggah'); info('Foto tidak bisa dibaca', 'Coba ambil ulang atau pilih foto lain.'); });
    }

    function bacaForm(jenis){
      var d = { ID: (EDIT[jenis] && EDIT[jenis]['ID']) || '' };
      FORM[jenis].forEach(function(sec){
        sec.f.forEach(function(f){
          if(f.t === 'foto'){ d[f.k] = FOTO[jenis] || ''; return; }
          var el = $(idFld(jenis, f.k));
          if(!el) return;
          if(f.t === 'masa'){
            var v = el.value;
            if(v === ''){ d[f.k] = ''; return; }
            d[f.k] = $(idFld(jenis,f.k)+'_u').value === 'tahun' ? Number(v)*12 : Number(v);
            return;
          }
          d[f.k] = el.value;
        });
      });
      return d;
    }

    /** rapi 2 Nov: jumlah isian terisi per seksi ("3/6") + hapus tanda merah isian wajib yang sudah diisi. */
    function hitungSect(jenis){
      var v = $(VIEW[jenis]); if(!v) return;
      var T = FORM[jenis].map(function(sec){
        var isi = 0;
        sec.f.forEach(function(f){
          if(f.t === 'foto'){ if(FOTO[jenis]) isi++; return; }
          var el = $(idFld(jenis, f.k)), ada = !!(el && String(el.value || '').trim());
          if(ada) isi++;
          if(f.req && ada){ var e = $(idFld(jenis, f.k) + '_e'); if(e) e.style.display = 'none'; if(el.closest && el.closest('.fld')) el.closest('.fld').classList.remove('salah'); }
        });
        return [isi, sec.f.length, sec.st];
      });
      var t = $('tangga'); if(!t || MENU[KINI].id !== VIEW[jenis]) return;
      var s = LGK[jenis];
      t.innerHTML = '<div>' + T.map(function(x, i){
          return '<button type="button" data-sk="'+i+'" class="'+(i === s ? 'kini' : x[0] === x[1] ? 'sudah' : x[0] ? 'sebagian' : '')+'" aria-label="'+esc(x[2])+', '+x[0]+' dari '+x[1]+' terisi"'+(i === s ? ' aria-current="step"' : '')+'><i>'+(x[0] === x[1] && i !== s ? G3.ikon('cek') : i + 1)+'</i></button>';
        }).join('') + '</div><p><b>'+esc(T[s][2])+'</b><span>'+T[s][0]+' dari '+T[s][1]+' terisi</span></p>';
    }

    /** rapi 2 Nov: isian wajib kosong -> tanda merah + pesan di bawah isian, seksinya dibuka, layar digulir ke situ. */
    function cekWajibForm(jenis, d){
      var kurang = [];
      FORM[jenis].forEach(function(sec){ sec.f.forEach(function(f){
        if(!f.req) return;
        var id = idFld(jenis, f.k), el = $(id), e = $(id + '_e');
        var kosong = !String(d[f.k] || '').trim();
        if(e){ e.textContent = kosong ? f.k + (f.t === 'sel' ? ' belum dipilih' : ' belum diisi') : ''; e.style.display = kosong ? 'block' : 'none'; }
        if(el && el.closest){
          if(el.closest('.fld')) el.closest('.fld').classList.toggle('salah', kosong);
          if(kosong && !kurang.length && el.closest('.sect')) langkahKe(jenis, Number(el.closest('.sect').dataset.s));
        }
        if(kosong) kurang.push(el);
      }); });
      if(!kurang.length) return true;
      if(kurang[0]){ try { kurang[0].scrollIntoView({ block:'center' }); } catch(x) {} try { kurang[0].focus(); } catch(x) {} }
      toast('Lengkapi isian bertanda merah dulu', true);
      return false;
    }

    function simpan(jenis){
      var d = bacaForm(jenis);
      if(NAIK[jenis]){ toast('Foto masih diunggah, tunggu sebentar', true); return; }
      if(!cekWajibForm(jenis, d)) return;

      var btn = $('btnSimpan_'+jenis);
      btn.disabled = true;
      var teksLama = btn.innerHTML;
      btn.innerHTML = '<span class="spin"></span>menyimpan...';

      gs()
        .withSuccessHandler(function(res){
          btn.disabled = false; btn.innerHTML = teksLama;
          drafBuang(VIEW[jenis]); EDIT[jenis] = null; FOTO[jenis] = ''; LGK[jenis] = 0;
          gambarForm(jenis, {});
          akar.querySelector('.w3-gulir').scrollTop = 0;
          var rc = [['Nomor', esc(res.id)], ['Tanggal', esc(tglPanjang(d['Tanggal']))]];
          if(res.pica) rc.push(['Masuk PICA', '#' + esc(res.pica)]);
          layarSukses({ judul:res.mode === 'update' ? 'Perubahan Tersimpan' : JUDUL[jenis] + ' Tersimpan', nama:d['Nama Karyawan'] || d['No Unit'] || d['Perusahaan'], ket:d['Nama Karyawan'] ? d['No Unit'] : '', rinci:rc,
            bawah:[{ t:'Lihat data', jenis:'kedua', attr:'data-a="sData:'+jenis+'"' }, { t:'Selesai', attr:'data-a="sTutup"' }] });
          if(res.picaError) info('PICA belum masuk', res.picaError);
        })
        .withFailureHandler(function(e){
          btn.disabled = false; btn.innerHTML = teksLama;
          info('Gagal menyimpan', e.message || e);
        })
        .simpanData(jenis, d);
    }

    // ===========================================================================
    // DASHBOARD
    // ===========================================================================
    var DASH = { tahun:null, bulan:0 };
    function muatDashboard(tahun){
      if(tahun) DASH.tahun = tahun;
      kp('vDash', { label:'Total Kejadian', angkaHtml:besar('...') }); memuat('vDash', 'Menghitung dashboard...');
      gs()
        .withSuccessHandler(gambarDashboard)
        .withFailureHandler(function(e){ $('vDash').innerHTML = galatV('vDash', e); })
        .getDashboard(DASH.tahun || null, DASH.bulan || 0);
    }

    function gambarDashboard(d){
      var k = d.kpi;
      var pc = d.pica || { total:0, belum:0, proses:0, selesai:0, calon:0 };
      var bk = d.belumKlasifikasi || [];
      var pcSisa = pc.belum + pc.proses + pc.calon;
      var NB = ['Semua bulan','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
      var totalSemua = k.insiden + k.dobermasalah + k.pelanggaran, bp = d.bulanDipilih || 0, kini = new Date();
      var jmlBln = d.bulan.map(function(x, i){ return d.tren.insiden[i] + d.tren.dobermasalah[i] + d.tren.pelanggaran[i]; });
      var MR = '#d8434a', KN = '#e8a224', UG = '#8064dc', h = '';

      kp('vDash', { label:'Total Kejadian ' + (bp ? NB[bp] + ' ' : '') + d.tahun, angkaHtml:besar(num(totalSemua)), batangJudul:'Kejadian per bulan ' + d.tahun,
        batang:jmlBln.map(function(n, i){ return { n:n, l:i === 0 || i === 5 || i === 11 ? d.bulan[i].substring(0,3) : '', kini:bp ? i === bp - 1 : Number(d.tahun) === kini.getFullYear() && i === kini.getMonth() }; }) });

      h += '<div class="inSaring"><label>Tahun<select id="in-dTahun">'
         + d.daftarTahun.map(function(t){ return '<option value="'+t+'"'+(t===d.tahun?' selected':'')+'>'+t+'</option>'; }).join('')
         + '</select></label><label>Bulan<select id="in-dBulan">'
         + NB.map(function(n,i){ return '<option value="'+i+'"'+(i===bp?' selected':'')+'>'+n+'</option>'; }).join('')
         + '</select></label></div>';

      h += '<div class="w3-kisi">';
      if(totalSemua) h += '<div class="w3-kotak" data-w3u><h2>Jenis kejadian</h2>' + G3.donat([{ n:k.insiden, l:'Insiden', warna:MR }, { n:k.dobermasalah, l:'DO Bermasalah', warna:KN }, { n:k.pelanggaran, l:'Pelanggaran', warna:UG }], { ket:'kejadian', judul:'Jenis kejadian' }) + (k.insiden ? '<p class="inKet">' + num(k.berat) + ' insiden berat / fatal</p>' : '') + '</div>';
      if(k.open + k.progress + k.close) h += '<div class="w3-kotak" data-w3u><h2>Tindak lanjut</h2>' + G3.donat([{ n:k.close, l:'Close', warna:'#17a06a' }, { n:k.progress, l:'On Progress', warna:KN }, { n:k.open, l:'Open', warna:MR }], { tengah:num(k.open + k.progress), ket:'belum close', judul:'Tindak lanjut' }) + '</div>';
      h += '</div>';

      h += '<div class="cards">'
        + kartu('Estimasi Loss Cost', rpSingkat(k.lossCost), 'dari data insiden', '', 'c')
        + kartu('Overdue', num(k.overdue), 'lewat due date', '', k.overdue ? 'r' : 'g')
        + kartu('PICA Belum Selesai', num(pcSisa), pc.selesai + ' selesai · Major/Fatal', '', pcSisa ? 'r' : 'g')
        + kartu('Belum Diklasifikasi', num(bk.length), 'penyebab / tindakan kosong', '', bk.length ? 'a' : 'g')
        + '</div>';

      if(bk.length){
        h += G3.pesan('awas', bk.length + ' dari ' + num(k.insiden) + ' insiden belum lengkap klasifikasinya', 'Isi Penyebab Langsung, Penyebab Dasar, dan Kategori Tindakan supaya ikut terhitung di analisa. Ketuk untuk melengkapi.')
           + '<div class="inGeser">' + bk.slice(0,30).map(function(b){
               return '<button type="button" class="w3-kartu" data-lengkapi="'+esc(b.id)+'"><b>'+esc(b.unit || b.id)+'</b><small>'+esc(b.unit ? b.id : '')+'</small><small>Kosong: '+esc(b.kurang.join(', '))+'</small></button>';
             }).join('') + '</div>';
      }

      // tren bulanan: satu tiang per bulan, tersusun tiga jenis. Angka di atas = jumlah semuanya.
      var maks = Math.max.apply(null, jmlBln.concat([1]));
      h += '<div class="w3-kotak" data-w3u><h2>Tren Bulanan <small>'+d.tahun+'</small></h2><div class="tren">';
      for(var i=0;i<12;i++){
        var a=d.tren.insiden[i], b=d.tren.dobermasalah[i], c=d.tren.pelanggaran[i];
        h += '<div class="bln'+(bp === i + 1 ? ' kini' : '')+'" role="img" aria-label="'+esc(d.bulan[i])+': insiden '+a+', DO '+b+', pelanggaran '+c+'"><b>'+(jmlBln[i] || '')+'</b><div class="inStack" style="height:'+(jmlBln[i]/maks*74)+'%">'
           + (c ? '<i style="flex:'+c+';background-color:'+UG+'"></i>' : '') + (b ? '<i style="flex:'+b+';background-color:'+KN+'"></i>' : '') + (a ? '<i style="flex:'+a+';background-color:'+MR+'"></i>' : '')
           + '</div><em>'+esc(d.bulan[i].substring(0,3))+'</em></div>';
      }
      h += '</div><div class="lgd"><span><i style="background:'+MR+'"></i>Insiden</span><span><i style="background:'+KN+'"></i>DO Bermasalah</span><span><i style="background:'+UG+'"></i>Pelanggaran</span></div></div>';

      h += '<div class="w3-kisi">'
         + panelBar('Pareto Jenis Kontak (Insiden)', d.paretoKontak)
         + panelBar('Unit Paling Sering Terlibat', d.topUnit)
         + panelBar('Lokasi Rawan Insiden', d.topLokasi)
         + panelBar('Kejadian per Perusahaan', d.topPerusahaan)
         + panelBar('Jenis Pelanggaran Terbanyak', d.topPelanggaran)
         + panelBar('Insiden per Kategori', d.topKategori)
         + panelBar('Sumber Kecelakaan', d.topSumber)
         + panelBar('Insiden per Hari', d.perHari)
         + panelBar('Jam Rawan Insiden', d.jamRawan)
         + panelBar('Penyebab Langsung (TTA/KTA)', d.topPenyebabLangsung)
         + panelBar('Penyebab Dasar', d.topPenyebabDasar)
         + panelBar('Jenis DO Bermasalah', d.topJenisDO)
         + panelBar('TTA (Tindakan Tidak Aman)', d.topTTA)
         + panelBar('KTA (Kondisi Tidak Aman)', d.topKTA)
         + panelBar('Faktor Manusia', d.topFaktorManusia)
         + panelBar('Faktor Pekerjaan', d.topFaktorPekerjaan)
         + '</div>';

      h += '<div id="in-dPica"></div>';

      if(d.overdue.length){
        h += '<h2 class="inBag">Tindak Lanjut Overdue <small>'+d.overdue.length+' lewat due date</small></h2><div class="w3-kisi">'
           + d.overdue.map(function(o){
               return G3.baris({ nama:o.unit || o.id, tanpaFoto:1, ket:(o.unit ? o.id + ' · ' : '') + o.jenis + ' · ' + o.tanggal + ' · PIC ' + o.pic + ' · due ' + o.due, kananHtml:G3.lencana('telat ' + o.telat + ' hari', 'merah') });
             }).join('') + '</div>';
      }

      $('vDash').innerHTML = h;
      $('dTahun').onchange = function(){ muatDashboard(this.value); };
      $('dBulan').onchange = function(){ DASH.bulan = Number(this.value); muatDashboard(); };
      Array.prototype.forEach.call($('vDash').querySelectorAll('[data-lengkapi]'), function(b){
        b.onclick = function(){ lengkapiInsiden(b.dataset.lengkapi, b); };
      });
      muatPica('dPica');
    }

    function kartu(lbl, val, unit, ic, cls){
      return '<div class="card '+(cls||'')+'" data-w3u><div class="lbl">'+esc(lbl)+'</div>'
           + '<div class="val">'+esc(val)+'</div>'
           + (unit ? '<div class="inUnit">'+esc(unit)+'</div>' : '') + '</div>';
    }

    function panelBar(judul, list){
      if(!list || !list.length){
        return '<div class="w3-kotak inPar"><h2>'+esc(judul)+'</h2><p class="inKet">Belum ada data.</p></div>';
      }
      var maks = list[0].jumlah || 1;
      return '<div class="w3-kotak inPar"><h2>'+esc(judul)+'</h2>'
        + list.map(function(o){ return G3.meter({ persen:o.jumlah/maks*100, kiri:o.label, kanan:String(o.jumlah) }); }).join('')
        + '</div>';
    }

    // ===========================================================================
    // DATA (daftar + edit + hapus)
    // ===========================================================================
    var DATA_JENIS = 'INSIDEN';
    var DATA_CACHE = null;

    function muatData(){
      var h = '<div id="in-dJenis"></div><div id="in-dChip">' + G3.chip([{ t:'Semua tanggal', on:1, attr:'id="in-dReset"' }, { t:'Pilih tanggal', attr:'id="in-dPilih"' }]) + '</div>'
            + '<div class="w3-kotak inTgl" id="in-dTgl"><div class="inDua"><div><label for="in-dDari">Dari</label><input type="date" id="in-dDari"></div>'
            + '<div><label for="in-dSampai">Sampai</label><input type="date" id="in-dSampai"></div></div>'
            + '<button type="button" class="btn w3-utama" id="in-dCari">Tampilkan</button></div><div id="in-dHasil"></div>';
      $('vData').innerHTML = h;
      tabJenis('dJenis', DATA_JENIS, function(j){ DATA_JENIS = j; ambilData(); });
      $('dCari').onclick = function(){ chipKini('dChip', $('dDari').value || $('dSampai').value ? $('dPilih') : $('dReset')); ambilData(); };
      $('dPilih').onclick = function(){ $('dTgl').classList.toggle('buka'); };
      $('dReset').onclick = function(){ $('dDari').value=''; $('dSampai').value=''; chipKini('dChip', $('dReset')); $('dTgl').classList.remove('buka'); ambilData(); };
      ambilData();
    }

    function ambilData(){
      kp('vData', { label:'Data ' + JUDUL[DATA_JENIS], angkaHtml:besar('...') }); memuat('dHasil', 'Mengambil data...');
      gs()
        .withSuccessHandler(function(r){ DATA_CACHE = r; gambarTabelData(r); })
        .withFailureHandler(function(e){ $('dHasil').innerHTML = galatV('vData', e); })
        .getData(DATA_JENIS, { dari: $('dDari').value, sampai: $('dSampai').value });
    }

    function warnaSt(st){ return st === 'Close' ? 'hijau' : st === 'On Progress' ? '' : 'merah'; }
    function gambarTabelData(r){
      var st3 = { Open:0, 'On Progress':0, Close:0 };
      r.rows.forEach(function(row){ var s = String(row['Status']||'Open'); if(st3[s] === undefined) s = 'Open'; st3[s]++; });
      kp('vData', { label:'Data ' + JUDUL[DATA_JENIS], angkaHtml:besar(num(r.rows.length)), ketHtml:$('dDari').value || $('dSampai').value ? esc((tglPanjang($('dDari').value) || 'awal') + ' sampai ' + (tglPanjang($('dSampai').value) || 'sekarang')) : 'kejadian, semua tanggal',
        isiHtml:G3.palang([[st3.Open, '#f2767b', 'Open'], [st3['On Progress'], '#ffd35c', 'On Progress'], [st3.Close, '#4fdc92', 'Close']]) });
      if(!r.rows.length){
        $('dHasil').innerHTML = G3.kosong({ gambar:'kotak', ikon:'kotak', judul:'Belum ada data', ket:'Belum ada data ' + JUDUL[DATA_JENIS] + ' untuk periode ini.' });
        return;
      }
      var utama = DATA_JENIS==='INSIDEN' ? 'Jenis Insiden' : (DATA_JENIS==='DO' ? 'Jenis DO Bermasalah' : 'Jenis Pelanggaran');
      $('dHasil').innerHTML = '<div class="dkartu w3-kisi">' + r.rows.map(function(row, i){
        var st = String(row['Status']||'Open');
        var tgl = String(row['Tanggal']||'').substring(0,10);
        return '<div class="w3-kartu dk" data-w3u><button type="button" class="isiK" data-lihat="'+i+'"><span class="k1">'+G3.foto(row['Nama Karyawan'] || row['No Unit'])
          + '<span class="tx"><b>'+esc(row['Nama Karyawan']||'-')+'</b><small>'+esc(row['No Unit']||'-')+'</small></span>'+G3.lencana(st, warnaSt(st))+'</span>'
          + '<span class="dk2">'+esc(row[utama] || '(jenis belum diisi)')+'</span>'
          + '<span class="dk3">'+(row['Hari'] ? esc(row['Hari'])+', ' : '')+esc(tgl||'-')+(row['Jam'] ? ' · '+esc(jamInput(row['Jam']) || row['Jam']) : '')+'</span>'
          + '<span class="dk3">'+esc(row['ID'])+(row['Perusahaan'] ? ' · '+esc(row['Perusahaan']) : '')+'</span></button>'
          + (DATA_JENIS==='INSIDEN' ? '<button type="button" class="w3-kecilT" data-awal="'+i+'">'+G3.ikon('bicara')+'Laporan Awal</button>' : '')
          + '</div>';
      }).join('') + '</div>';

      Array.prototype.forEach.call($('dHasil').querySelectorAll('[data-lihat]'), function(b){
        b.onclick = function(){ lihatDetail(Number(b.dataset.lihat)); };
      });
      Array.prototype.forEach.call($('dHasil').querySelectorAll('[data-awal]'), function(b){
        b.onclick = function(){ bukaLaporanAwal(DATA_CACHE.rows[Number(b.dataset.awal)]); };
      });
    }

    function lihatDetail(i){
      var row = DATA_CACHE.rows[i];
      var isi = DATA_CACHE.kolom.filter(function(k){
          return k!=='ID' && String(row[k]||'').trim() !== '';
        }).map(function(k){
          var v = row[k];
          if(k === 'Foto') v = '(ada foto)';
          return '<div class="'+(String(v).length > 34 ? 'pj' : '')+'"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>';
        }).join('');

      $('mdl').innerHTML = '<div class="inSiapa">'+G3.foto(row['Nama Karyawan'] || row['No Unit'], { besar:1 })+'<h3>'+esc(row['Nama Karyawan'] || row['No Unit'] || '-')+'</h3><small>'+esc(row['ID'])+'</small></div>'
        + '<div class="inRin">' + isi + '</div>'
        + (row['Foto'] ? '<a class="w3-kecilT inBuka" href="'+esc(row['Foto'])+'" target="_blank">'+G3.ikon('gambar')+'Buka foto</a>' : '')
        + '<div class="act"><button class="btn w3-kedua" id="in-mTutup">Tutup</button>'
        + '<button class="btn w3-bahaya" id="in-mHapus">Hapus</button>'
        + '<button class="btn w3-utama" id="in-mEdit">Edit</button></div>';
      bukaModal();

      $('mTutup').onclick = tutupModal;
      $('mEdit').onclick = function(){
        tutupModal();
        EDIT[DATA_JENIS] = row; LGK[DATA_JENIS] = 0; delete THUMB[DATA_JENIS];
        var idx = MENU.map(function(m){ return m.id; }).indexOf(VIEW[DATA_JENIS]);
        buka(idx, true);
      };
      $('mHapus').onclick = function(){
        tutupModal();
        konfirm('Hapus data?', 'Data ' + row['ID'] + ' akan dihapus permanen dari spreadsheet. Tidak bisa dibatalkan.',
          function(){
            gs()
              .withSuccessHandler(function(){ toast('Data ' + row['ID'] + ' dihapus'); ambilData(); })
              .withFailureHandler(function(e){ info('Gagal hapus', e.message || e); })
              .hapusData(DATA_JENIS, row['ID']);
          }, 'Ya, hapus');
      };
    }

    // ===========================================================================
    // HALAMAN ANALISA
    // ===========================================================================
    var AN_JENIS = 'INSIDEN';

    function muatAnalisa(){
      var now = new Date();
      var awalBulan = now.getFullYear()+'-'+p2(now.getMonth()+1)+'-01';
      var akhirBulan = new Date(now.getFullYear(), now.getMonth()+1, 0);
      var akhir = akhirBulan.getFullYear()+'-'+p2(akhirBulan.getMonth()+1)+'-'+p2(akhirBulan.getDate());

      var h = '<div id="in-aJenis"></div><div id="in-aChip">' + G3.chip([{ t:'Bulan Ini', on:1, attr:'id="in-aBulanIni"' }, { t:'YTD', attr:'id="in-aYtd"' }, { t:'Semua', attr:'id="in-aSemua"' }, { t:'Pilih tanggal', attr:'id="in-aPilih"' }]) + '</div>'
            + '<div class="w3-kotak inTgl" id="in-aTgl"><div class="inDua"><div><label for="in-aDari">Dari</label><input type="date" id="in-aDari" value="'+awalBulan+'"></div>'
            + '<div><label for="in-aSampai">Sampai</label><input type="date" id="in-aSampai" value="'+akhir+'"></div></div>'
            + '<button type="button" class="btn w3-utama" id="in-aTampil">Tampilkan</button></div>'
            + '<div id="in-aHasil"></div><div class="fbar"><button type="button" class="w3-utama" id="in-aPrint">'+G3.ikon('cetak')+'Cetak PDF</button></div>';
      $('vAnalisa').innerHTML = h;

      tabJenis('aJenis', AN_JENIS, function(j){ AN_JENIS = j; ambilAnalisa(); });
      var cepat = function(b){ chipKini('aChip', b); if(b !== $('aPilih')) $('aTgl').classList.remove('buka'); ambilAnalisa(); };
      $('aPilih').onclick = function(){ $('aTgl').classList.toggle('buka'); };
      $('aTampil').onclick = function(){ cepat($('aPilih')); };
      $('aBulanIni').onclick = function(){ $('aDari').value = awalBulan; $('aSampai').value = akhir; cepat(this); };
      $('aYtd').onclick = function(){ $('aDari').value = now.getFullYear()+'-01-01'; $('aSampai').value = akhir; cepat(this); };
      $('aSemua').onclick = function(){ $('aDari').value=''; $('aSampai').value=''; cepat(this); };
      $('aPrint').onclick = function(){ cetakAnalisa(); };
      ambilAnalisa();
    }

    function ambilAnalisa(){
      AN = null; kp('vAnalisa', { label:'Kejadian ' + JUDUL[AN_JENIS], angkaHtml:besar('...') }); memuat('aHasil', 'Menghitung rekap...');
      gs()
        .withSuccessHandler(gambarAnalisa)
        .withFailureHandler(function(e){ $('aHasil').innerHTML = galatV('vAnalisa', e); })
        .getAnalisa(AN_JENIS, $('aDari').value, $('aSampai').value);
    }

    function gambarAnalisa(a){
      AN = a;
      kp('vAnalisa', { label:'Kejadian ' + JUDUL[a.jenis], angkaHtml:besar(num(a.totalKejadian)), ketHtml:esc(a.periode) });
      var h = '';
      if(!a.totalKejadian){
        h += G3.pesan('awas', 'Belum ada data pada periode ini', 'Rekap tetap ditampilkan supaya kelihatan kategori apa saja yang dipantau.');
      }
      a.halaman.forEach(function(hal){
        h += '<h2 class="inBag">' + esc(hal.judul) + '</h2><div class="w3-kisi">';
        hal.blok.forEach(function(b){ h += blokHtml(b); });
        h += '</div>';
      });
      $('aHasil').innerHTML = h;
    }

    function blokHtml(b){
      var maks = 0, jml = 0;
      b.baris.forEach(function(r){ maks = Math.max(maks, r.jumlah); jml += r.jumlah; });
      if(!maks) maks = 1;
      var persen = function(r){ return b.total ? r.persen.toFixed(2).replace('.', ',') + '%' : '-'; };
      var h = '<div class="w3-kotak blok" data-w3u><h2>' + esc(b.judul) + '</h2>';
      if(b.total && jml === b.total && b.baris.length > 1 && b.baris.length < 7)
        return h + G3.donat(b.baris.map(function(r){ return { n:r.jumlah, l:r.label, t:r.jumlah + ' · ' + persen(r) }; }), { tengah:num(b.total), ket:'total', judul:b.judul }) + '</div>';
      b.baris.forEach(function(r){
        h += r.jumlah ? G3.meter({ persen:r.jumlah/maks*100, kiri:r.label, kanan:r.jumlah + ' · ' + persen(r), warna:r.lain ? '#e8a224' : '' })
          : '<div class="nol"><span>'+esc(r.label)+'</span><b>0</b></div>';
      });
      return h + '<div class="tot"><span>TOTAL</span><b>'+num(b.total)+'</b></div></div>';
    }

    // ===========================================================================
    // MONITORING TINDAK LANJUT
    // ===========================================================================
    function muatMonitoring(){
      kp('vMonitor', { label:'Belum Close', angkaHtml:besar('...') }); memuat('vMonitor', 'Mengambil tindak lanjut...');
      gs()
        .withSuccessHandler(gambarMonitoring)
        .withFailureHandler(function(e){ $('vMonitor').innerHTML = galatV('vMonitor', e); })
        .getMonitoring();
    }

    function gambarMonitoring(list){
      var telat = list.filter(function(o){ return o.telat !== null && o.telat > 0; }).length;
      var tanpaDue = list.filter(function(o){ return !o.due; }).length;
      kp('vMonitor', { label:'Belum Close', angkaHtml:besar(num(list.length)), ketHtml:'semua modul, urut dari paling telat' });

      if(!list.length){
        $('vMonitor').innerHTML = G3.kosong({ gambar:'centang', ikon:'centang', judul:'Semua beres', ket:'Semua tindak lanjut sudah Close.' });
        return;
      }
      var h = '<div class="cards">'
            + kartu('Overdue', num(telat), 'lewat due date', '', telat ? 'r' : 'g')
            + kartu('Tanpa Due Date', num(tanpaDue), 'belum dijadwalkan', '', tanpaDue ? 'a' : 'g')
            + '</div><div class="dkartu w3-kisi">' + list.map(function(o){
        var tl = o.telat === null ? G3.lencana('tanpa due date', 'abu')
               : o.telat > 0 ? G3.lencana('telat '+o.telat+' hari', 'merah')
               : o.telat === 0 ? G3.lencana('due hari ini', '') : G3.lencana(Math.abs(o.telat)+' hari lagi', 'biru');
        return '<div class="w3-kartu dk" data-w3u><span class="k1"><span class="tx"><b>'+esc(o.unit||'-')+'</b><small>'+esc(o.jenis)+' · '+esc(o.tanggal)+'</small></span>'+tl+'</span>'
          + '<span class="dk2">'+esc(o.kejadian)+'</span>'
          + '<div class="inRin"><div class="'+(String(o.tindakan).length > 30 ? 'pj' : '')+'"><span>Tindakan</span><b>'+esc(o.tindakan)+'</b></div><div><span>PIC</span><b>'+esc(o.pic)+'</b></div><div><span>Due date</span><b>'+esc(o.due||'-')+'</b></div><div><span>Status</span><b>'+esc(o.status)+'</b></div></div>'
          + '<span class="dk3">'+esc(o.id)+' · '+esc(o.perusahaan||'-')+'</span></div>';
      }).join('') + '</div>';
      $('vMonitor').innerHTML = h;
    }

    // ===========================================================================
    // PENGATURAN
    // ===========================================================================
    // ===========================================================================
    // PICA + LENGKAPI KLASIFIKASI (2 Nov 2026 — fitur dari app Analisa Insiden baru)
    // ===========================================================================
    var PICA_CACHE = [];
    var PICA_STATUS = ['Belum ditindak','Proses','Selesai'];

    function lengkapiInsiden(id, btn){
      if(btn){ btn.disabled = true; }
      gs()
        .withSuccessHandler(function(r){
          var row = null;
          r.rows.forEach(function(x){ if(String(x['ID']) === String(id)) row = x; });
          if(btn){ btn.disabled = false; }
          if(!row){ info('Tidak ketemu', 'Insiden ' + id + ' tidak ditemukan.'); return; }
          EDIT.INSIDEN = row; LGK.INSIDEN = 3; delete THUMB.INSIDEN; /* langsung ke langkah Analisa Penyebab */
          var idx = MENU.map(function(m){ return m.id; }).indexOf('vInsiden');
          buka(idx, true);
          toast('Lengkapi bagian Analisa Penyebab & Tindak Lanjut, lalu Simpan Perubahan');
        })
        .withFailureHandler(function(e){ if(btn){ btn.disabled = false; } info('Gagal', e.message || e); })
        .getData('INSIDEN', {});
    }

    function muatPica(el){
      el = el || 'vPica';
      if(!$(el)) return;
      if(el === 'vPica') kp('vPica', { label:'Item PICA', angkaHtml:besar('...') });
      memuat(el, 'Mengambil PICA...');
      gs()
        .withSuccessHandler(function(r){
          PICA_CACHE = r.items || [];
          if(r.status && r.status.length) PICA_STATUS = r.status;
          gambarPica(el, PICA_CACHE);
        })
        .withFailureHandler(function(e){ if(!$(el)) return; $(el).innerHTML = el === 'vPica' ? galatV('vPica', e, 'Gagal memuat PICA: ') : G3.gagal({ ket:'Gagal memuat PICA: ' + ((e && e.message) || e), tombol:{ t:'Coba lagi', attr:'data-a="ulang"' } }); })
        .getPica();
    }

    function pillPica(st){ return /selesai/i.test(st) ? 'close' : (/proses/i.test(st) ? 'prog' : 'open'); }

    function gambarPica(el, list){
      if(!$(el)) return;
      var h = '';
      if(el === 'vPica'){
        var c = { belum:0, proses:0, selesai:0 };
        list.forEach(function(p){ var s = pillPica(p['Status']||''); if(s==='close') c.selesai++; else if(s==='prog') c.proses++; else c.belum++; });
        kp('vPica', { label:'Item PICA', angkaHtml:besar(num(list.length)), ketHtml:'insiden Major / Fatal masuk otomatis', isiHtml:G3.palang([[c.belum, '#f2767b', 'Belum ditindak'], [c.proses, '#ffd35c', 'Proses'], [c.selesai, '#4fdc92', 'Selesai']]) });
      } else h += '<h2 class="inBag">PICA <small>Problem Identification &amp; Corrective Action</small></h2>';
      if(!list.length){
        $(el).innerHTML = h + G3.kosong({ gambar:'centang', ikon:'centang', judul:'Belum ada item PICA', ket:'Item otomatis muncul di sini kalau ada insiden kategori Major Injury / Fatality.' });
        return;
      }
      h += '<div class="dkartu w3-kisi">' + list.map(function(p, i){
        var st = p['Status'] || 'Belum ditindak', lk = p['Langkah Perbaikan'] || 'Belum diisi', pd = p['Penyebab Dasar'] || 'Belum diklasifikasi', pl = pillPica(st);
        return '<button type="button" class="w3-kartu dk" data-pica="'+i+'" data-w3u><span class="k1"><span class="tx"><b>'+(p.calon ? 'Item baru' : 'PICA #'+esc(p['No']))+'</b><small>'+esc(p['Sumber'])+' · '+esc(p.tanggal || '-')+'</small></span>'+G3.lencana(st, { close:'hijau', prog:'', open:'merah' }[pl])+'</span>'
          + '<span class="dk2">'+esc(p['Problem'])+'</span>'+G3.tahap(['Belum','Proses','Selesai'], { open:0, prog:1, close:3 }[pl])
          + '<span class="inRin"><span class="'+(pd.length > 30 ? 'pj' : '')+'"><span>Penyebab dasar</span><b>'+esc(pd)+'</b></span><span class="'+(lk.length > 30 ? 'pj' : '')+'"><span>Perbaikan</span><b>'+esc(lk)+'</b></span><span><span>PIC</span><b>'+esc(p['PIC'] || '-')+'</b></span><span><span>Deadline</span><b>'+esc(p['Deadline'] || '-')+'</b></span></span>'
          + '<span class="inAjak">Isi / update tindak lanjut'+G3.ikon('kanan')+'</span></button>';
      }).join('') + '</div>';
      $(el).innerHTML = h;
      Array.prototype.forEach.call($(el).querySelectorAll('[data-pica]'), function(tr){
        tr.onclick = function(){ bukaModalPica(Number(tr.dataset.pica), el); };
      });
    }

    function bukaModalPica(i, el){
      var p = PICA_CACHE[i];
      if(!p) return;
      var opsiPD = APP.master['PENYEBAB DASAR'] || [];
      var opt = function(list, kosong){
        return (kosong ? '<option value="">— pilih —</option>' : '') + list.map(function(o){ return '<option value="'+esc(o)+'">'+esc(o)+'</option>'; }).join('');
      };
      $('mdl').innerHTML = '<h3>PICA ' + (p.calon ? '(item baru)' : '#' + esc(p['No'])) + '</h3>'
        + '<p>' + esc(p['Problem']) + (p.calon ? '\nItem ini otomatis dibuat di tab PICA waktu disimpan.' : '') + '</p>'
        + '<div class="grid">'
        + '<div><label>Penyebab Dasar</label><select id="in-pPD">' + opt(opsiPD, true) + '</select></div>'
        + '<div><label>Langkah Perbaikan</label><textarea id="in-pLangkah"></textarea></div>'
        + '<div><label>PIC</label><input type="text" id="in-pPic" placeholder="Nama penanggung jawab"></div>'
        + '<div><label>Deadline</label><input type="date" id="in-pDl"></div>'
        + '<div><label>Status</label><select id="in-pSt">' + opt(PICA_STATUS, false) + '</select></div>'
        + '<div><label>Check Point</label><textarea id="in-pCp"></textarea></div>'
        + '</div>'
        + '<div id="in-pErr" class="inErr" role="alert" style="display:none"></div>'
        + '<div class="act"><button class="btn w3-kedua" id="in-pBatal">Batal</button><button class="btn w3-utama" id="in-pSimpan">Simpan</button></div>';
      $('pPD').value = p['Penyebab Dasar'] || '';
      $('pLangkah').value = p['Langkah Perbaikan'] || '';
      $('pPic').value = p['PIC'] || '';
      PM.pasang($('pPic'), 'staf'); /* dropdown-insiden-lama-29nov */
      $('pDl').value = /^\d{4}-\d{2}-\d{2}$/.test(String(p['Deadline']||'')) ? p['Deadline'] : '';
      $('pSt').value = p['Status'] || 'Belum ditindak';
      $('pCp').value = p['Check Point'] || '';
      pil($('pSt'));
      bukaModal();
      $('pBatal').onclick = tutupModal;
      $('pSimpan').onclick = function(){
        var b = $('pSimpan'); b.disabled = true; b.innerHTML = '<span class="spin"></span>menyimpan...';
        $('pErr').style.display = 'none';
        gs()
          .withSuccessHandler(function(res){
            tutupModal();
            toast('PICA tersimpan · #' + res.no);
            muatPica(el);
          })
          .withFailureHandler(function(e){
            b.disabled = false; b.innerHTML = 'Simpan';
            $('pErr').textContent = 'Gagal simpan: ' + (e && e.message ? e.message : e);
            $('pErr').style.display = 'block';
          })
          .simpanPica({ no: p.calon ? '' : String(p['No']), sumber: p['Sumber'],
            penyebabDasar: $('pPD').value, langkahPerbaikan: $('pLangkah').value, pic: $('pPic').value,
            deadline: $('pDl').value, status: $('pSt').value, checkPoint: $('pCp').value });
      };
    }

    // ===========================================================================
    // LAPORAN AWAL KEJADIAN (2 Nov 2026) — form singkat urut format WA -> teks WA otomatis
    // + simpan jadi baris baru tab INSIDEN lewat simpanData (kunci + anti dobel tanggal/jam/unit).
    // ===========================================================================
    var LAPAWAL = { isi:null, id:'', kondisi:'Muatan' };
    var HARI_ID = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
    var BULAN_ID = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

    function tglObj(s){ var m = String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(Number(m[1]), Number(m[2])-1, Number(m[3])) : null; }
    function hariTgl(s){ var d = tglObj(s); return d ? HARI_ID[d.getDay()] : ''; }
    function tglPanjang(s){ var d = tglObj(s); return d ? d.getDate()+' '+BULAN_ID[d.getMonth()]+' '+d.getFullYear() : ''; }
    function jamTitik(j){ var m = String(j===null||j===undefined?'':j).match(/(\d{1,2})[:.](\d{2})/); return m ? p2(Number(m[1]))+'.'+m[2] : ''; }
    function jamInput(j){ var m = String(j===null||j===undefined?'':j).match(/(\d{1,2})[:.](\d{2})/); return m ? p2(Number(m[1]))+':'+m[2] : ''; }
    function jamSekarang(){ var d = new Date(); return p2(d.getHours())+':'+p2(d.getMinutes()); }
    function aw(k){ return $('aw_'+k); }
    function awVal(k){ var el = aw(k); return el ? String(el.value||'').trim() : ''; }
    function gabungKata(list){ return list.length < 2 ? list.join('') : list.slice(0,-1).join(', ') + ' dan ' + list[list.length-1]; }

    function gambarAwal(){
      var isi = LAPAWAL.isi || {};
      LAPAWAL.isi = null;
      LAPAWAL.id = isi.id || '';
      LAPAWAL.kondisi = isi.kondisi === 'Kosong' ? 'Kosong' : 'Muatan';
      var M = APP.master || {};
      var opsi = function(list, kosong){ return (kosong ? '<option value="">— pilih (boleh nanti) —</option>' : '') + (list||[]).map(function(o){ return '<option value="'+esc(o)+'">'+esc(o)+'</option>'; }).join(''); };
      // wajib = nama isian (k) -> tanda * merah + tempat pesan error tepat di bawah isian
      var baris = function(lbl, inp, ket, wajib){ return '<div class="awb"'+(wajib ? ' id="in-aw_b_'+wajib+'"' : '')+'><label>'+esc(lbl)+(wajib ? ' <span class="req">* wajib</span>' : '')
        +(ket ? ' <span class="muted" style="text-transform:none;letter-spacing:0">· '+esc(ket)+'</span>' : '')+'</label>'+inp
        +(wajib ? '<div class="awerr" id="in-aw_e_'+wajib+'"></div>' : '')+'</div>'; };
      var teks = function(k, ph, tipe){ return '<input type="'+(tipe||'text')+'" id="in-aw_'+k+'" placeholder="'+esc(ph||'')+'"'+(tipe==='number' ? ' inputmode="numeric"' : '')+'>'; };

      kp('vAwal', { pendek:1, judul:'Laporan Awal Kejadian', kecil:LAPAWAL.id || 'Analisa Insiden', isiHtml:'<div class="inMaju" id="in-aw_maju"></div>' });
      var h = '<div class="awal"><p class="inKet awket">Isi dari atas ke bawah, teks WA jadi sendiri. Tekan <b>Simpan</b>, <b>Salin</b>, atau <b>Kirim WA</b>: laporan masuk ke Data Insiden sekali saja, tidak dobel.</p>'
        + '<section class="w3-kotak" data-w3u><h2>Kapan</h2>'
        + baris('Tanggal', '<div class="inSeb"><input type="date" id="in-aw_tgl"><span class="awhari" id="in-aw_hari"></span></div>', 'hari terisi sendiri', 'tgl')
        + baris('Jam kejadian', teks('jam', '', 'time')) + '</section><section class="w3-kotak" data-w3u><h2>Unit dan driver</h2>'
        + baris('No Unit', teks('unit', 'DT WHL 026'), '', 'unit')
        + baris('Nama Driver', teks('nama', 'nama driver'), '', 'nama')
        + '<div class="inDua">' + baris('Umur Driver', teks('umur', '25', 'number'), 'tahun')
        + baris('Lama Kerja', teks('lama', '6', 'number'), 'bulan') + '</div></section><section class="w3-kotak" data-w3u><h2>Kejadian</h2>'
        + baris('Lokasi Kejadian', teks('lokasi', 'km 14 ALR'))
        + baris('Kondisi Unit', '<div class="inPil" id="in-aw_kondisi"><button type="button" data-k="Muatan">Muatan</button><button type="button" data-k="Kosong">Kosong</button></div>')
        + baris('Kronologi', '<textarea id="in-aw_kron" rows="6" placeholder="Ceritakan kejadiannya. Poin tambahan tulis di baris baru, diawali tanda -"></textarea>'
            + '<button type="button" class="w3-kecilT" id="in-aw_bantuBuka">' + G3.ikon('ubah') + 'Bantu susun kronologi</button>'
            + '<div class="awlipat" id="in-aw_bantu" style="display:none">'
            + baris('Jam mulai operasi', teks('hMulai', '', 'time'))
            + baris('Jam loading', teks('hLoadJam', '', 'time'))
            + baris('Lokasi loading', teks('hLoadLok', 'IUP BSR'))
            + baris('Jalur', teks('hJalur', 'hauling ALR'))
            + baris('Beriringan?', '<select id="in-aw_hIring"><option value="">—</option><option value="Beriringan">Beriringan</option><option value="Tidak beriringan">Tidak beriringan</option></select>')
            + baris('Kondisi jalan', '<div class="awcek">' + ['Turunan','Tanjakan','Tikungan','Licin','Menyempit','Berlubang'].map(function(j){
                return '<label><input type="checkbox" class="aw_jalan" value="'+j+'"> '+j+'</label>'; }).join('') + '</div>')
            + baris('Kejadian singkat', teks('hKejadian', 'unit kehilangan kendali dan rebah ke kiri jalan'))
            + '<button type="button" class="btn w3-utama" id="in-aw_susun">Susun Kronologi</button>'
            + '</div>') + '</section><section class="w3-kotak" data-w3u><h2>Properti</h2>'
        + baris('Properti · Manusia', teks('pManusia', 'Aman'))
        + baris('Properti · Lingkungan', teks('pLingkungan', 'BB tumpah / aman'))
        + baris('Properti · Kerusakan Unit', teks('pUnit', 'masih dalam pengecekan'))
        + '<button type="button" class="w3-kecilT" id="in-aw_dataBuka">Kategori & jenis insiden (boleh nanti)' + G3.ikon('bawah') + '</button>'
        + '<div class="awlipat" id="in-aw_data" style="display:none">'
        + baris('Kategori Insiden', '<select id="in-aw_kategori">'+opsi(M['KATEGORI INSIDEN'], true)+'</select>')
        + baris('Jenis Insiden', '<select id="in-aw_jenis">'+opsi(M['JENIS INSIDEN'], true)+'</select>')
        + baris('Perusahaan', '<select id="in-aw_perusahaan">'+opsi(M['PERUSAHAAN'], false)+'</select>')
        + '</div>'
        + '</section><h2 class="inBag">Pratinjau teks WA</h2><div class="inWa"><div class="wapv" id="in-aw_pv"></div></div>'
        + '<div id="in-aw_status" class="awinfo w3-kotak" style="display:none"></div>'
        + '<button type="button" class="w3-taut inBuang" id="in-aw_reset">Kosongkan form</button>'
        + '<div class="fbar awbtn"><button type="button" class="btn w3-utama" id="in-aw_simpan">Simpan</button>'
        + '<button type="button" class="w3-kedua" id="in-aw_salin">Salin</button>'
        + '<button type="button" class="w3-utama wa" id="in-aw_wa">Kirim WA</button></div>'
        + '<textarea id="in-aw_tmp" readonly tabindex="-1" style="position:fixed;left:-9999px;top:0;opacity:0"></textarea>'
        + '</div>';
      $('vAwal').innerHTML = h;

      aw('tgl').value = isi.tgl || hariIni();
      aw('jam').value = jamInput(isi.jam) || (LAPAWAL.id ? '' : jamSekarang());
      ['unit','nama','umur','lama','lokasi','kron'].forEach(function(k){ if(isi[k] !== undefined && isi[k] !== null) aw(k).value = isi[k]; });
      aw('pManusia').value = isi.pManusia || 'Aman';
      aw('pLingkungan').value = isi.pLingkungan || '';
      aw('pUnit').value = isi.pUnit || 'masih dalam pengecekan';
      aw('kategori').value = isi.kategori || '';
      aw('jenis').value = isi.jenis || '';
      var lp = M['PERUSAHAAN'] || [];
      PM.pasangAwal(); /* dropdown-insiden-lama-29nov */
      aw('perusahaan').value = (isi.perusahaan && lp.indexOf(isi.perusahaan) >= 0) ? isi.perusahaan : (lp.indexOf('PT. WHL') >= 0 ? 'PT. WHL' : (lp[0] || ''));

      Array.prototype.forEach.call(aw('kondisi').children, function(b){ b.onclick = function(){ LAPAWAL.kondisi = b.dataset.k; renderAwal(); catat('vAwal'); }; });
      aw('bantuBuka').onclick = function(){ var x = aw('bantu'); x.style.display = x.style.display === 'none' ? 'block' : 'none'; };
      aw('dataBuka').onclick = function(){ var x = aw('data'); x.style.display = x.style.display === 'none' ? 'block' : 'none'; };
      aw('unit').onblur = function(){ this.value = this.value.toUpperCase(); renderAwal(); };
      aw('susun').onclick = function(){
        var t = susunKronologi();
        if(!t){ toast('Isi dulu minimal satu isian bantuan', true); return; }
        if(awVal('kron')) konfirm('Ganti kronologi?', 'Kotak Kronologi sudah ada isinya. Ganti dengan hasil susunan otomatis?', function(){ aw('kron').value = t; renderAwal(); }, 'Ya, ganti');
        else { aw('kron').value = t; renderAwal(); }
      };
      // Salin & Kirim WA otomatis simpan dulu ke Data Insiden (sekali; sesudahnya baris yang sama diperbarui)
      aw('salin').onclick = function(){ var t = teksWA(); pastikanTersimpan(function(){ salinTeks(t); }); };
      aw('wa').onclick = kirimWA;
      aw('simpan').onclick = function(){ pastikanTersimpan(null); };
      aw('reset').onclick = function(){ konfirm('Kosongkan form?', 'Semua isian Laporan Awal di layar ini dihapus (data yang sudah disimpan tidak ikut terhapus).', function(){ drafBuang('vAwal'); LAPAWAL.isi = null; gambarAwal(); }, 'Ya, kosongkan'); };
      $('vAwal').oninput = renderAwal;
      $('vAwal').onchange = renderAwal;
      LAPAWAL.sidik = LAPAWAL.id ? sidikAwal() : '';
      renderAwal();
      drafPulih('vAwal');
    }

    function renderAwal(){
      if(!aw('pv')) return;
      aw('hari').textContent = hariTgl(awVal('tgl')) || '—';
      Array.prototype.forEach.call(aw('kondisi').children, function(b){ b.classList.toggle('on', b.dataset.k === LAPAWAL.kondisi); });
      aw('pv').textContent = teksWA();
      var wj = ['tgl','jam','unit','nama','umur','lama','lokasi','kron','pManusia','pLingkungan','pUnit'], ts = wj.filter(function(k){ return awVal(k); }).length, mj = aw('maju');
      if(mj) mj.innerHTML = '<div><i style="transform:scaleX('+(ts/wj.length)+')"></i></div><p><b>'+(awVal('unit') ? esc(awVal('unit').toUpperCase()) : 'Unit belum diisi')+'</b><span>'+ts+' dari '+wj.length+' terisi</span></p>';
      ['tgl','unit','nama'].forEach(function(k){ if(awVal(k)) tandaSalah(k, ''); });
      if(LAPAWAL.sibuk) return;
      var b = aw('simpan'), st = aw('status');
      var ubah = LAPAWAL.id && sidikAwal() !== LAPAWAL.sidik;
      b.disabled = !!(LAPAWAL.id && !ubah);
      b.innerHTML = !LAPAWAL.id ? 'Simpan' : (ubah ? 'Simpan Perubahan' : 'Tersimpan');
      if(!LAPAWAL.id){ st.style.display = 'none'; return; }
      st.style.display = 'block';
      if(st.dataset.id !== LAPAWAL.id || st.dataset.ubah !== String(!!ubah)){
        st.dataset.id = LAPAWAL.id; st.dataset.ubah = String(!!ubah);
        st.innerHTML = 'Tersimpan di Data Insiden (ID <b>' + esc(LAPAWAL.id) + '</b>)'
          + (ubah ? '<div class="awubah">Ada isian yang diubah — baris yang sama diperbarui saat Simpan / Salin / Kirim WA.</div>' : '')
          + '<div><button type="button" class="w3-kecilT" id="in-aw_lengkapi">Lengkapi penyebab & tindak lanjut</button></div>';
        aw('lengkapi').onclick = function(){ lengkapiInsiden(LAPAWAL.id, aw('lengkapi')); };
      }
    }

    function tandaSalah(k, pesan){
      var e = aw('e_'+k), bx = aw('b_'+k);
      if(e){ e.textContent = pesan; e.style.display = pesan ? 'block' : 'none'; }
      if(bx) bx.classList.toggle('salah', !!pesan);
    }

    /** Isian Laporan Awal -> objek kolom tab INSIDEN (tanpa ID). */
    function dataAwal(){
      var M = APP.master || {};
      var unit = awVal('unit').toUpperCase();
      var jab = (M['JABATAN'] || []).filter(function(j){ return /driver/i.test(j); })[0] || 'Driver';
      var alat = (/^DT\b/.test(unit) && (M['JENIS ALAT'] || []).indexOf('DUMP TRUK') >= 0) ? 'DUMP TRUK' : '';
      var catatan = ['[Laporan Awal]',
        'Kondisi Unit: ' + LAPAWAL.kondisi,
        'Lokasi Kejadian: ' + (awVal('lokasi') || '-'),
        'Properti Manusia: ' + (awVal('pManusia') || '-'),
        'Properti Lingkungan: ' + (awVal('pLingkungan') || '-'),
        'Properti Kerusakan Unit: ' + (awVal('pUnit') || '-')].join('\n');
      return { 'Tanggal': awVal('tgl'), 'Jam': awVal('jam'), 'Perusahaan': awVal('perusahaan'),
        'Lokasi Spesifik': awVal('lokasi'), 'Kategori Insiden': awVal('kategori'), 'Jenis Insiden': awVal('jenis'),
        'No Unit': unit, 'Jenis Alat': alat, 'Nama Karyawan': awVal('nama'), 'Jabatan': jab,
        'Umur': awVal('umur'), 'Masa Kerja (bulan)': awVal('lama'),
        'Kronologi': String((aw('kron') && aw('kron').value) || '').trim(), 'Status': 'Open', 'Catatan': catatan };
    }
    function sidikAwal(){ return JSON.stringify(dataAwal()); }

    function teksWA(){
      var s = function(v){ return v ? v : '-'; };
      var tgl = awVal('tgl'), hari = hariTgl(tgl);
      var hariTglTeks = hari ? hari + ', ' + tglPanjang(tgl) : '-';
      var jam = jamTitik(awVal('jam'));
      var nama = awVal('nama'), unit = awVal('unit').toUpperCase();
      var umur = awVal('umur'), lama = awVal('lama');
      var kron = String((aw('kron') && aw('kron').value) || '').split('\n').map(function(l){
        return /^\s*[-•]\s*/.test(l) ? l.replace(/^\s*[-•]\s*/, '- ') : l.replace(/\s+$/, '');
      }).join('\n').replace(/^\s+|\s+$/g, '');
      return [
        'LAPORAN AWAL KEJADIAN',
        '====================',
        'TELAH TERJADINYA INSIDEN UNIT PT.WHALE HOLDER LOGISTIC ( WHL )',
        '',
        'Hari / Tgl  : ' + hariTglTeks,
        'Jam kejadian : ' + (jam ? jam + ' Wib' : '-'),
        'Nama Driver : ' + s(nama),
        'Umur Driver    : ' + (umur ? umur + ' Tahun' : '-'),
        'Lokasi Kejadian : ' + s(awVal('lokasi')),
        'Lama Kerja : ' + (lama ? lama + ' bulan' : '-'),
        'kondisi Unit : ' + s(LAPAWAL.kondisi),
        '',
        'Pada hari ' + hariTglTeks + ' ' + s(unit) + ' Yang Dioperasikan Oleh Sdr. " ' + s(nama) + ' "',
        '',
        'Dengan Kronologi Sebagai Berikut:',
        kron || '-',
        '',
        'Demikian laporan awal yg kami buat dan selanjutnya akan dilakukan Investigasi:',
        '',
        'Properti :',
        '- Manusia : ' + s(awVal('pManusia')),
        '- Lingkungan : ' + s(awVal('pLingkungan')),
        '- Kerusakan Unit : ' + s(awVal('pUnit')),
        '',
        'Terima kasih',
        'SALAM SHE PT.WHL⛑️⛑️🙏'
      ].join('\n');
    }

    /** Template (bukan AI): susun paragraf kronologi dari isian bantuan. Hasil tetap bisa diedit. */
    function susunKronologi(){
      var nama = awVal('nama'), unit = awVal('unit').toUpperCase() || 'unit', kond = LAPAWAL.kondisi;
      var mulai = jamTitik(awVal('hMulai')), lj = jamTitik(awVal('hLoadJam')), ll = awVal('hLoadLok'), jalur = awVal('hJalur'), iring = awVal('hIring');
      var jalan = [];
      Array.prototype.forEach.call(akar.querySelectorAll('.aw_jalan'), function(c){ if(c.checked) jalan.push(c.value.toLowerCase()); });
      var kj = awVal('hKejadian').replace(/[.\s]+$/, '');
      if(!mulai && !lj && !ll && !jalur && !iring && !jalan.length && !kj) return '';
      var k = [];
      if(mulai) k.push((nama ? 'Sdr. ' + nama : 'Driver') + ' mulai mengoperasikan unit ' + unit + ' pada pukul ' + mulai + ' Wib.');
      if(lj || ll) k.push('Unit melakukan loading' + (ll ? ' di ' + ll : '') + (lj ? ' pada pukul ' + lj + ' Wib' : '') + '.');
      if(lj || ll || jalur || iring) k.push('Setelah itu unit berjalan dalam kondisi ' + kond.toLowerCase() + (jalur ? ' melalui jalur ' + jalur : '')
        + (iring === 'Beriringan' ? ' secara beriringan dengan unit lain' : (iring === 'Tidak beriringan' ? ' dan tidak beriringan dengan unit lain' : '')) + '.');
      var jam = jamTitik(awVal('jam')), lok = awVal('lokasi');
      var kal = (jam ? 'Pada pukul ' + jam + ' Wib, ' : '') + 'saat melintas' + (lok ? ' di ' + lok : '')
        + (jalan.length ? ' dengan kondisi jalan ' + gabungKata(jalan) : '') + ', '
        + (kj ? kj.charAt(0).toLowerCase() + kj.slice(1) : 'terjadi insiden pada unit') + '.';
      k.push(kal.charAt(0).toUpperCase() + kal.slice(1));
      return k.join(' ');
    }

    function salinTeks(t){
      var cadangan = function(){
        var ta = aw('tmp'), ok = false;
        if(ta){ ta.value = t; ta.select(); try { ok = document.execCommand('copy'); } catch(e) { ok = false; } }
        toast(ok ? 'Teks disalin, tinggal tempel di WA' : 'Gagal salin otomatis. Tekan lama teks pratinjau lalu pilih Salin.', !ok);
      };
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(t).then(function(){ toast('Teks disalin, tinggal tempel di WA'); }, cadangan);
      } else cadangan();
    }

    function cekWajib(){
      var kurang = [];
      if(!awVal('tgl')){ tandaSalah('tgl', 'Tanggal belum diisi'); kurang.push('tgl'); }
      if(!awVal('unit')){ tandaSalah('unit', 'No Unit belum diisi, contoh: DT WHL 026'); kurang.push('unit'); }
      if(!awVal('nama')){ tandaSalah('nama', 'Nama Driver belum diisi'); kurang.push('nama'); }
      if(kurang.length){
        var el = aw(kurang[0]);
        if(el){ try { el.scrollIntoView({ block:'center' }); } catch(e) {} el.focus(); }
        toast('Lengkapi isian bertanda merah dulu', true);
        return false;
      }
      if(!awVal('perusahaan')){ aw('data').style.display = 'block'; toast('Perusahaan belum dipilih', true); return false; }
      return true;
    }

    /**
     * Simpan sekali ke tab INSIDEN (simpanData). Sudah tersimpan & tidak ada perubahan -> langsung lanjut.
     * Sudah tersimpan & ada perubahan -> perbarui BARIS YANG SAMA (tidak bikin baris kedua).
     */
    function pastikanTersimpan(lanjut, gagal){
      if(LAPAWAL.sibuk){ toast('Sabar, masih menyimpan...'); if(gagal) gagal(); return; }
      if(!cekWajib()){ if(gagal) gagal(); return; }
      var data = dataAwal(), sidik = JSON.stringify(data);
      if(LAPAWAL.id && sidik === LAPAWAL.sidik){ if(lanjut) lanjut(); else toast('Sudah tersimpan · ' + LAPAWAL.id); return; }
      var b = aw('simpan');
      LAPAWAL.sibuk = true; b.disabled = true; b.innerHTML = '<span class="spin"></span>menyimpan...';
      var selesai = function(res){ drafBuang('vAwal'); LAPAWAL.sibuk = false; LAPAWAL.id = res.id; LAPAWAL.sidik = sidik; renderAwal(); };
      var galat = function(e){ LAPAWAL.sibuk = false; renderAwal(); info('Gagal menyimpan', (e && e.message) || e); if(gagal) gagal(); };

      if(!LAPAWAL.id){
        var d = { ID:'', _laporanAwal:1 };
        Object.keys(data).forEach(function(k){ d[k] = data[k]; });
        gs()
          .withSuccessHandler(function(res){
            selesai(res);
            if(res.mode === 'dobel') toast('Sudah ada di Data sebagai ' + res.id + ', tidak dibuat dobel');
            else toast('Tersimpan ke Data Insiden · ' + res.id + (res.pica ? ' · masuk PICA #' + res.pica : ''));
            if(res.picaError) info('PICA belum masuk', res.picaError);
            if(lanjut) lanjut();
          })
          .withFailureHandler(galat)
          .simpanData('INSIDEN', d);
        return;
      }

      // Perbarui baris yang sama. Baris terbaru diambil dulu supaya isian lain (penyebab, tindak lanjut, foto,
      // TTA/KTA yang diisi lewat form Insiden) TIDAK ikut terhapus.
      var id = LAPAWAL.id;
      gs()
        .withSuccessHandler(function(r){
          var row = null;
          (r.rows || []).forEach(function(x){ if(String(x['ID']) === String(id)) row = x; });
          if(!row){ galat({ message: 'Insiden ' + id + ' tidak ditemukan di Data (mungkin sudah dihapus). Tekan Kosongkan form lalu simpan ulang.' }); return; }
          var lokMaster = (APP.master['LOKASI'] || []);
          var d = {};
          Object.keys(row).forEach(function(k){ d[k] = row[k]; });
          Object.keys(data).forEach(function(k){
            if(k === 'Status' || k === 'Catatan') return;
            if(!data[k] && (k === 'Jabatan' || k === 'Jenis Alat' || k === 'Kategori Insiden' || k === 'Jenis Insiden')) return;
            if((k === 'Jabatan' || k === 'Jenis Alat') && String(row[k] || '').trim()) return;
            if(k === 'Lokasi Spesifik' && lokMaster.indexOf(String(row[k] || '')) >= 0 && lokMaster.indexOf(String(data[k] || '')) < 0) return; /* dropdown-insiden-lama-29nov */
            d[k] = data[k];
          });
          var catLama = String(row['Catatan'] || ''), pos = catLama.indexOf('[Laporan Awal]');
          if(pos >= 0) catLama = catLama.substring(0, pos);
          catLama = catLama.replace(/\s+$/, '');
          d['Catatan'] = (catLama ? catLama + '\n' : '') + data['Catatan'];
          d['ID'] = id;
          gs()
            .withSuccessHandler(function(res){
              selesai(res);
              toast('Perubahan tersimpan · ' + res.id);
              if(res.picaError) info('PICA belum masuk', res.picaError);
              if(lanjut) lanjut();
            })
            .withFailureHandler(galat)
            .simpanData('INSIDEN', d);
        })
        .withFailureHandler(galat)
        .getData('INSIDEN', {});
    }

    /** Dari tabel Data: isi form Laporan Awal dari 1 baris insiden. */
    function bukaLaporanAwal(row){
      if(!row) return;
      var cat = String(row['Catatan'] || '');
      var ambil = function(lbl){ var m = cat.match(new RegExp('^' + lbl + ':[ \\t]*(.*)$', 'm')); var v = m ? m[1].trim() : ''; return v === '-' ? '' : v; };
      var tx = function(v){ return (v === null || v === undefined) ? '' : String(v); };
      LAPAWAL.isi = {
        id: tx(row['ID']), tgl: tx(row['Tanggal']).substring(0, 10), jam: tx(row['Jam']),
        unit: tx(row['No Unit']), nama: tx(row['Nama Karyawan']), umur: tx(row['Umur']), lama: tx(row['Masa Kerja (bulan)']),
        lokasi: ambil('Lokasi Kejadian') || tx(row['Lokasi Spesifik']), kondisi: ambil('Kondisi Unit'),
        kron: tx(row['Kronologi']), kategori: tx(row['Kategori Insiden']), jenis: tx(row['Jenis Insiden']), perusahaan: tx(row['Perusahaan']),
        pManusia: ambil('Properti Manusia'), pLingkungan: ambil('Properti Lingkungan'), pUnit: ambil('Properti Kerusakan Unit')
      };
      var idx = MENU.map(function(m){ return m.id; }).indexOf('vAwal');
      buka(idx, true);
    }

    function gambarSetting(){
      var jml = Object.keys(APP.master).length;
      kp('vSetting', { label:'Daftar Pilihan (MASTER)', angkaHtml:besar(num(jml)), ketHtml:'kategori' });
      var h = '<div class="w3-kotak" data-w3u><h2>Spreadsheet</h2>'
        + '<p class="inKet">Semua data disimpan di spreadsheet <b>'+esc(APP.namaSheet)+'</b>. '
        + 'Tab <b>INSIDEN</b>, <b>DO</b>, <b>PELANGGARAN</b> isinya data mentah, tab <b>MASTER</b> isinya daftar pilihan dropdown.</p>'
        + '<a class="w3-utama" href="'+esc(APP.urlSheet)+'" target="_blank">Buka Spreadsheet</a>'
        + '<p class="inKet">Login sebagai: '+esc(APP.user)+'</p></div>';

      h += '<div class="w3-kotak" data-w3u><h2>Menambah pilihan</h2>'
        + '<p class="inKet">Mau nambah perusahaan, lokasi, atau jenis pelanggaran baru? '
        + 'Tulis aja di kolomnya masing-masing di tab MASTER, terus tekan tombol di bawah. Tidak perlu ubah script. '
        + 'Urutan baris di MASTER = urutan baris di tabel rekap.</p>'
        + '<button type="button" class="btn w3-kedua" id="in-sMuat" style="width:100%">Muat Ulang Pilihan</button></div><div class="w3-kisi">'
        + Object.keys(APP.master).map(function(k){
            return '<details class="w3-kotak inMas"><summary><b>'+esc(k)+'</b><em>'+APP.master[k].length+'</em>'+G3.ikon('bawah')+'</summary><ul>'
                 + APP.master[k].map(function(v){ return '<li>'+esc(v)+'</li>'; }).join('') + '</ul></details>';
          }).join('')
        + '</div>';

      $('vSetting').innerHTML = h;
      $('sMuat').onclick = function(){
        var b = $('sMuat'); b.disabled = true; b.innerHTML = '<span class="spin"></span>memuat...';
        gs()
          .withSuccessHandler(function(m){ APP.master = m; gambarSetting(); toast('Daftar pilihan diperbarui'); })
          .withFailureHandler(function(e){ b.disabled=false; b.innerHTML='Muat Ulang Pilihan'; info('Gagal', e.message||e); })
          .bacaMaster();
      };
    }

    // ===========================================================================
    // START
    // ===========================================================================
    // ===========================================================================
    // PILIHAN MASTER (dropdown-insiden-lama-29nov, Hesti 29 Nov 2026; Pak Fanza: app insiden yang dibuka dari App WHL)
    // No Unit / Nama Karyawan / Lokasi Spesifik / PIC jadi PILIHAN + "Lainnya (ketik)" untuk vendor / orang luar.
    // Kotak teks asli (id sama) tetap yang dibaca saat Simpan, cuma disembunyikan; muncul lagi kalau pilih Lainnya.
    // Daftar unit/driver/staf dari server getDaftarMaster (PilihanMaster.gs, baca saja). Lokasi = tab MASTER kolom LOKASI.
    // Daftar gagal dimuat -> No Unit / Nama / PIC tetap kotak ketik seperti dulu (form tetap jalan).
    // ===========================================================================
    var PM = (function(){
      var D = null, status = '', antre = [], LAIN = '__lain';
      function opt(v, t){ return '<option value="'+esc(v)+'">'+esc(t)+'</option>'; }
      function lokasiList(){ return ((APP.master && APP.master['LOKASI']) || []).filter(function(x){ return !/^lainnya$/i.test(String(x).trim()); }); }
      function isi(jenis){
        var h = '<option value="">— pilih —</option>';
        if(jenis === 'unit'){
          var drv = {}; D.driver.forEach(function(x){ if(x.unit && !drv[x.unit]) drv[x.unit] = x.nama; });
          h += D.unit.map(function(u){ return opt(u, drv[u] ? u + ' — ' + drv[u] : u); }).join('');
          h += opt(LAIN, 'Lainnya / unit vendor lain (ketik)');
        } else if(jenis === 'orang' || jenis === 'staf'){
          if(jenis === 'orang' && D.driver.length) h += '<optgroup label="Driver WHL">' + D.driver.map(function(x){ return opt(x.nama, x.nama + (x.unit ? ' · ' + x.unit : '')); }).join('') + '</optgroup>';
          if(D.staf.length) h += '<optgroup label="Staf WHL">' + D.staf.map(function(x){ return opt(x.nama, x.nama + (x.jabatan ? ' · ' + x.jabatan : '')); }).join('') + '</optgroup>';
          h += opt(LAIN, jenis === 'orang' ? 'Lainnya / orang vendor lain (ketik)' : 'Lainnya (ketik)');
        } else if(jenis === 'lokasi'){
          h += lokasiList().map(function(x){ return opt(x, x); }).join('');
          h += opt(LAIN, 'Lainnya (ketik)');
        }
        return h;
      }
      function ada(sel, v){ for(var i = 0; i < sel.options.length; i++) if(sel.options[i].value === v) return true; return false; }
      function atur(w, v){
        v = String(v === null || v === undefined ? '' : v).trim();
        w.inp.value = v;
        if(!v){ w.sel.value = ''; w.inp.style.display = 'none'; }
        else if(v !== LAIN && ada(w.sel, v)){ w.sel.value = v; w.inp.style.display = 'none'; }
        else { w.sel.value = LAIN; w.inp.style.display = ''; } // isian lama / vendor: tetap tampil di kotak ketik, tidak hilang
      }
      function pasang(el, jenis, ubah){
        if(!el || !el.parentNode) return null;
        if(el._pm) return el._pm;
        if(jenis !== 'lokasi'){
          if(status === 'gagal') return null;
          if(!D){ antre.push([el, jenis, ubah]); muat(); return null; }
        }
        var inp = el;
        if(el.tagName === 'SELECT'){ // Lokasi di form = select MASTER -> diganti kotak teks ber-id sama (nilai lama ikut)
          inp = document.createElement('input'); inp.type = 'text'; inp.id = el.id; inp.value = el.value;
          el.parentNode.replaceChild(inp, el);
        }
        var sel = document.createElement('select'); sel.id = inp.id + '_pm'; sel.innerHTML = isi(jenis);
        inp.parentNode.insertBefore(sel, inp);
        inp.autocomplete = 'off'; inp.placeholder = 'ketik di sini'; inp.style.marginTop = '6px';
        if(jenis !== 'lokasi') inp.style.textTransform = 'uppercase';
        var lbl = inp.parentNode.querySelector('label'); if(lbl && lbl.getAttribute('for') === inp.id) lbl.setAttribute('for', sel.id);
        var w = { inp: inp, sel: sel, jenis: jenis };
        sel.addEventListener('change', function(){
          if(sel.value === LAIN){ inp.style.display = ''; inp.value = ''; try { HTMLElement.prototype.focus.call(inp); } catch(e) {} }
          else { inp.style.display = 'none'; inp.value = sel.value; if(ubah && sel.value) ubah(sel.value); }
        });
        if(jenis !== 'lokasi') inp.addEventListener('focusout', function(){ inp.value = inp.value.toUpperCase().replace(/\s+/g, ' ').trim(); });
        // isian wajib kosong -> form memanggil focus(): kalau kotak ketik tersembunyi, yang disorot pilihannya
        inp.focus = function(){ if(inp.style.display === 'none'){ try { sel.scrollIntoView({ block:'center' }); } catch(e) {} try { sel.focus(); } catch(e) {} } else HTMLElement.prototype.focus.call(inp); };
        inp._pm = w; atur(w, inp.value);
        return w;
      }
      function jalankanAntre(){ var a = antre; antre = []; if(!D) return; a.forEach(function(x){ if(document.body.contains(x[0])) pasang(x[0], x[1], x[2]); }); }
      function muat(){
        if(status) return; status = 'muat';
        gs()
          .withSuccessHandler(function(d){ D = (d && d.ok) ? d : null; status = D ? 'ok' : 'gagal'; if(D && D.gagal && D.gagal.length) console.warn('Daftar pilihan sebagian gagal: ' + D.gagal.join(', ')); jalankanAntre(); })
          .withFailureHandler(function(e){ status = 'gagal'; antre = []; console.warn('Daftar pilihan gagal: ' + ((e && e.message) || e)); })
          .getDaftarMaster();
      }
      function driverDari(k, v){ if(!D) return null; for(var i = 0; i < D.driver.length; i++) if(D.driver[i][k] === v) return D.driver[i]; return null; }
      function setNilai(el, v){ if(!el) return; if(el._pm) atur(el._pm, v); else el.value = v; try { el.dispatchEvent(new Event('input', { bubbles:true })); } catch(e) {} }
      function jabatanDriver(j){ if(!j || j.tagName !== 'SELECT' || j.value) return; for(var i = 0; i < j.options.length; i++) if(/driver/i.test(j.options[i].value)){ j.value = j.options[i].value; break; } }
      // pilih unit -> nama driver tetapnya terisi (kalau Nama masih kosong); pilih driver -> unit + Jabatan driver terisi (kalau kosong)
      // ketik-bebas-1des (Pak Fanza 1 Des 2026): No Unit / No Lambung & Nama Driver TIDAK dropdown lagi = kotak ketik biasa.
      // Huruf besar lewat CSS (value tidak diubah tiap ketikan), dirapikan jadi KAPITAL saat keluar kotak. Lokasi & PIC tetap pilihan.
      function ketikKapital(el){
        if(!el || el._kap) return; el._kap = 1;
        el.style.textTransform = 'uppercase'; el.autocomplete = 'off';
        el.addEventListener('focusout', function(){
          var v = String(el.value || '').toUpperCase().replace(/\s+/g, ' ').trim();
          if(v !== el.value){ el.value = v; try { el.dispatchEvent(new Event('input', { bubbles:true })); } catch(e) {} }
        });
      }
      function pasangPasangan(u, n, j){ ketikKapital(u); ketikKapital(n); }
      function pasangForm(jenis){
        var f = function(k){ return $(idFld(jenis, k)); };
        pasangPasangan(f('No Unit'), f('Nama Karyawan'), f('Jabatan'));
        pasang(f('Lokasi Spesifik'), 'lokasi');
        pasang(f('PIC'), 'staf');
      }
      function pasangAwal(){ pasangPasangan(aw('unit'), aw('nama'), null); pasang(aw('lokasi'), 'lokasi'); }
      return { muat: muat, atur: atur, pasang: pasang, pasangForm: pasangForm, pasangAwal: pasangAwal };
    })();

    /* ---------- tambahan App ---------- */
    var FORMV = { vInsiden: 'INSIDEN', vDo: 'DO', vPelanggaran: 'PELANGGARAN', vAwal: '' };
    function kunciDraf(v) { return v + '|' + (v === 'vAwal' ? LAPAWAL.id : (EDIT[FORMV[v]] && EDIT[FORMV[v]]['ID']) || ''); }
    function tulisDraf() { var k = akun(), v = JSON.parse(JSON.stringify(DRAF)); db(function (s) { return s.put(v, k); }).then(diam, diam); }
    function catat(v) {
      var d = { t: Date.now(), n: {} }; Array.prototype.forEach.call($(v).querySelectorAll('input[id],select[id],textarea[id]'), function (e) { if (e.type !== 'file' && !/_pm$|aw_tmp$/.test(e.id)) d.n[e.id] = e.value; });
      if (v === 'vAwal') d.kondisi = LAPAWAL.kondisi; else d.foto = FOTO[FORMV[v]] || ''; DRAF[kunciDraf(v)] = d; tulisDraf();
    }
    function drafBuang(v) { clearTimeout(tD); tD = 0; delete DRAF[kunciDraf(v)]; delete DRAF[v + '|']; tulisDraf(); }
    function drafPulih(v) {
      var d = DRAF[kunciDraf(v)]; if (!d || Date.now() - d.t > 864e5) return;
      Object.keys(d.n).forEach(function (id) { var e = akar.querySelector('#' + id); if (!e) return; if (e._pm) PM.atur(e._pm, d.n[id]); else e.value = d.n[id]; if (e._pil) e._pil(); });
      if (v === 'vAwal') { LAPAWAL.kondisi = d.kondisi; renderAwal(); } else { var j = FORMV[v]; FOTO[j] = d.foto || ''; pvFoto(j, 'Foto terunggah'); hitungSect(j); }
      var i = document.createElement('div'); i.className = 'inDraf'; i.innerHTML = G3.pesan('awas', 'Isian yang belum disimpan dikembalikan', 'Tekan ' + (v === 'vAwal' ? 'Kosongkan form' : EDIT[FORMV[v]] ? 'Batal Edit' : 'Kosongkan') + ' untuk membuang.'); $(v).insertBefore(i, $(v).firstChild);
    }
    function jadwalCatat(e) { var v = e.target.closest && e.target.closest('.view'); v = v && v.id.slice(3); if (!v || !(v in FORMV)) return; clearTimeout(tD); tD = setTimeout(function () { tD = 0; if (hidup()) catat(v); }, 400); }
    function catatSekarang() { if (!tD) return; clearTimeout(tD); tD = 0; var v = MENU[KINI].id; if (v in FORMV && $(v).firstChild) catat(v); }
    akar.addEventListener('input', jadwalCatat); akar.addEventListener('change', jadwalCatat);

    /* foto dikecilkan dulu (sisi terpanjang 1600 px) supaya terkirim di sinyal lemah */
    function kecilkan(f, ok, no) {
      var u = URL.createObjectURL(f), g = new Image(); g.onerror = function () { URL.revokeObjectURL(u); no(); };
      g.onload = function () { var s = Math.min(1, 1600 / Math.max(g.naturalWidth, g.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(g.naturalWidth * s)); c.height = Math.max(1, Math.round(g.naturalHeight * s)); var x = c.getContext('2d'); x.fillStyle = 'white'; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.8)); }; g.src = u;
    }

    /* WA: simpan dulu, lalu dibuka dengan ketukan sendiri (jendela sesudah menunggu server diblokir iPhone) */
    function bukaWa() { var url = 'https:' + '/' + '/wa.me/?text=' + encodeURIComponent(teksWA()), w = null; try { w = window.open(url, '_blank'); } catch (e) { w = null; } if (!w) window.location.href = url; }
    function kirimWA() {
      if (!cekWajib()) return; if (LAPAWAL.id && sidikAwal() === LAPAWAL.sidik) { bukaWa(); return; }
      pastikanTersimpan(function () { $('mdl').innerHTML = '<div class="inSiapa"><span class="inCek">' + G3.ikon('cek') + '</span><h3>Laporan tersimpan</h3><p>Teks laporan siap dikirim ke grup WA.</p></div><div class="act"><button class="btn w3-kedua" id="in-mNo">Nanti</button><button class="btn w3-utama wa" id="in-mYa">Buka WhatsApp</button></div>'; bukaModal(); $('mNo').onclick = tutupModal; $('mYa').onclick = function () { tutupModal(); bukaWa(); }; });
    }

    /* cetak Analisa: PDF A4 polos dirakit di HP (window.print tidak jalan di APK / iPhone) */
    function cetakAnalisa() {
      if (!AN) { toast('Tunggu rekap selesai dimuat', true); return; }
      var W = 595.28, H = 841.89, M = 36, hal = [], s = '', ukur = document.createElement('canvas').getContext('2d'), G = 14, LB = (W - 2 * M - G) / 2, y = [0, 0];
      function lat(t) { return String(t == null ? '' : t).replace(/[–—]/g, '-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\xff]/g, '?'); }
      function lebar(t, z, b) { ukur.font = (b ? 'bold ' : '') + '100px Helvetica, Arial, sans-serif'; return ukur.measureText(t).width * z / 100; }
      function f(n) { return String(Math.round(n * 100) / 100); }
      function tx(t, x, yy, z, b, maks, kanan) { t = lat(t); if (maks && lebar(t, z, b) > maks) { while (t.length > 1 && lebar(t + '..', z, b) > maks) t = t.slice(0, -1); t += '..'; } if (kanan) x -= lebar(t, z, b); s += 'BT /F' + (b ? 2 : 1) + ' ' + z + ' Tf ' + f(x) + ' ' + f(H - yy) + ' Td (' + t.replace(/([\\()])/g, '\\$1') + ') Tj ET\n'; }
      function gr(a, b, c, d) { s += f(a) + ' ' + f(H - b) + ' m ' + f(c) + ' ' + f(H - d) + ' l S\n'; }
      function lembar(judul) { if (s) hal.push(s); s = '0.5 w\n'; tx('DATA ANALISA LAPORAN INVESTIGASI ' + JUDUL[AN.jenis].toUpperCase(), M, 48, 12, 1); tx('Perusahaan : WHALE HOLDER LOGISTIC', M, 63, 9); tx('Periode : ' + AN.periode + '     Total kejadian : ' + AN.totalKejadian, M, 75, 9); gr(M, 81, W - M, 81); tx(judul, M, 95, 10, 1); y = [104, 104]; }
      AN.halaman.forEach(function (h) {
        lembar(h.judul); h.blok.forEach(function (b) {
          var R = 12.5, i = 0, n = b.baris.length; while (i <= n) { /* blok panjang dilanjutkan di kolom / lembar berikut */
            var k = y[0] <= y[1] ? 0 : 1, butuh = (n + 3) * R, sisa = H - 40 - y[k]; if (butuh > sisa && (i === 0 ? sisa < Math.min(butuh, H - 150) : sisa < 5 * R)) { var l = 1 - k; if (H - 40 - y[l] >= Math.min(butuh, H - 150)) k = l; else { lembar(h.judul + ' (lanjutan)'); k = 0; } }
            var x = M + k * (LB + G), a = y[k], c3 = x + LB, c2 = c3 - 42, c1 = c2 - 32, at = a, muat = Math.floor((H - 40 - a) / R) - 3, ambil = b.baris.slice(i, i + Math.max(1, muat));
            var br = function (t, b1) { tx(t[0], x + 4, a + 9, 8, b1, c1 - x - 8); tx(t[1], c2 - 5, a + 9, 8, b1, 0, 1); tx(t[2], c3 - 5, a + 9, 8, b1, 0, 1); a += R; gr(x, a, c3, a); };
            gr(x, a, c3, a); tx(b.judul + (i ? ' (lanjutan)' : ''), x + 4, a + 9, 8.5, 1, LB - 8); a += R; gr(x, a, c3, a); var ak = a; br([b.kolom, 'Jml', '%'], 1); ambil.forEach(function (r) { br([r.label, r.jumlah, b.total ? Number(r.persen).toFixed(2) : '-'], 0); }); i += ambil.length;
            if (i >= n) { br(['TOTAL', b.total, b.total ? '100.00' : '-'], 1); i = n + 1; } gr(x, at, x, a); gr(c3, at, c3, a); gr(c1, ak, c1, a); gr(c2, ak, c2, a); y[k] = a + 12;
          }
        });
      });
      hal.push(s); var N = hal.length, ob = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count ' + N + ' /Kids [' + hal.map(function (_, i) { return (5 + i * 2) + ' 0 R'; }).join(' ') + '] >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
      hal.forEach(function (t, i) { s = t; tx('Halaman ' + (i + 1) + ' dari ' + N, W - M, H - 22, 8, 0, 0, 1); ob.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (6 + i * 2) + ' 0 R >>', '<< /Length ' + s.length + ' >>\nstream\n' + s + 'endstream'); });
      var p = '%PDF-1.4\n', pos = []; ob.forEach(function (o, i) { pos.push(p.length); p += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; }); var xr = p.length; p += 'xref\n0 ' + (ob.length + 1) + '\n0000000000 65535 f \n' + pos.map(function (n) { return ('0000000000' + n).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (ob.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF';
      window.WHL_BERKAS.buka('Analisa ' + JUDUL[AN.jenis] + ' ' + lat(AN.periode).replace(/[^\w .-]+/g, '-') + '.pdf', btoa(p), 'application/pdf').then(diam, function (e) { toast((e && e.message) || 'PDF tidak bisa dibuka.', true); });
    }

    akar.addEventListener('click', function (e) {
      var t = e.target.closest('a[href]'); if (t && akar.contains(t)) { e.preventDefault(); if (/^https:/.test(t.href)) CTX.lengkap(t.href); return; }
      var sk = e.target.closest('[data-sk]'); if (sk) { langkahKe(FORMV[MENU[KINI].id], Number(sk.getAttribute('data-sk')), true); return; }
      var bf = e.target.closest('[data-bf]'); if (bf) { var jf = bf.getAttribute('data-bf'), fi = $(idFld(jf, 'Foto')); FOTO[jf] = ''; delete THUMB[jf]; if (fi) fi.value = ''; pvFoto(jf); hitungSect(jf); catat(VIEW[jf]); return; }
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
      if (a === 'sTutup') { tutupSukses(); return; } if (a.indexOf('sData:') === 0) { tutupSukses(); DATA_JENIS = a.slice(6); buka(5, true); return; }
      if (a === 'kembali') kembali(); else if (a === 'web') { catatSekarang(); CTX.lengkap(alamat()); } else if (a === 'ulang') segar();
    });
    function segar() {
      if (!DATA_SIAP) { mulai(); return; } catatSekarang(); var v = MENU[KINI].id;
      if (v === 'vData') ambilData(); else if (v === 'vAnalisa') ambilAnalisa(); else if (v in FORMV || v === 'vSetting') gs().withSuccessHandler(function (m) { APP.master = m; if (MENU[KINI].id === 'vSetting') gambarSetting(); toast('Daftar pilihan diperbarui'); }).withFailureHandler(function (e) { toast(e.message, true); }).bacaMaster(); else MENU[KINI].fn();
    }
    var DATA_SIAP = false;
    function mulai() {
      $('vDash').classList.add('on'); kp('vDash', { label:'Total Kejadian', angkaHtml:besar('...') }); memuat('vDash', 'Memuat...');
      gs().withSuccessHandler(function (r) {
        APP.master = r.master; APP.bucket = r.bucket; APP.urlSheet = r.urlSheet; APP.namaSheet = r.namaSheet; APP.user = r.user; APP.saranFaktor = r.saranFaktor || {}; APP.siap = DATA_SIAP = true; gambarNav(); PM.muat();
        var i = MENU.map(function (m) { return m.id; }).indexOf(KE); buka(i < 0 ? 0 : i);
      }).withFailureHandler(function (e) {
        kp('vDash', { label:'Belum bisa dimuat', angkaHtml:besar('-') });
        $('vDash').innerHTML = '<div class="inTengah">' + G3.gagal({ judul:e.belum ? 'Versi App belum tersedia' : '', ket:(e.message || e) + (e.belum ? ' Sementara pakai halaman web.' : ''), tombol:{ t:e.belum ? 'Buka versi web' : 'Coba lagi', attr:'data-a="' + (e.belum ? 'web' : 'ulang') + '"' } }) + '</div>';
      }).initApp();
    }
    db(function (s) { return s.get(akun()); }).then(function (d) { if (d) { Object.keys(d).forEach(function (k) { if (Date.now() - d[k].t < 864e5) DRAF[k] = d[k]; }); } }, diam).then(function () { if (hidup()) mulai(); });
    return {
      catat: catatSekarang,
      mundur: function () { /* true = sudah ditangani di dalam layar */
        if ($('ov').classList.contains('on')) { var s = $('pSimpan'); if (s && s.disabled) toast('Sedang menyimpan. Tunggu sebentar.'); else tutupModal(); return true; }
        if ($('sukses').classList.contains('on')) { tutupSukses(); return true; }
        if (LAPAWAL.sibuk || ['INSIDEN', 'DO', 'PELANGGARAN'].some(function (j) { var b = $('btnSimpan_' + j); return b && b.disabled; }) || Object.keys(NAIK).length) { toast('Sedang mengirim. Tunggu sebentar.'); return true; }
        if (DATA_SIAP && KINI > 0) { buka(0, true); return true; } return false;
      }
    };
  }
  function gaya() { if (document.getElementById('insGaya')) return; var s = document.createElement('style'); s.id = 'insGaya'; s.textContent = '.inLapis{font-size:15px;line-height:1.45;font-variant-numeric:tabular-nums}'
    + '.inLapis h2{font-size:16.5px;font-weight:800;line-height:1.3;margin:0 0 12px;display:flex;flex-wrap:wrap;align-items:baseline;gap:0 8px}'
    + '.inLapis h2 small{font-size:13px;font-weight:600;color:var(--w3-rd)}'
    + '.inLapis .inBag{margin:24px 4px 12px;font-size:18px}'
    + '.inLapis .inKet{font-size:13.5px;line-height:1.5;color:var(--w3-rd);margin:0 0 12px}'
    + '.inLapis .w3-kotak>.inKet:last-child{margin:10px 0 0}'
    + '.inLapis .inMuat{text-align:center;font-size:13.5px;font-weight:600;color:var(--w3-rd);margin:6px 0 12px}'
    + '.inLapis .inTabs{display:flex;gap:9px;overflow-x:auto;margin:0 -14px;padding:2px 14px 12px;scrollbar-width:none}'
    + '.inLapis .inTabs::-webkit-scrollbar,.inLapis .inGeser::-webkit-scrollbar{display:none}'
    + '.inLapis .inTabs:empty{display:none}'
    + '.inLapis .inTabs button{flex:none;width:84px;min-height:88px;padding:8px 6px;border-radius:20px;text-align:center;font-size:12.5px;font-weight:700;line-height:1.2;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul);transition:transform .08s}'
    + '.inLapis .inTabs button:active,.inLapis .inPil button:active{transform:translateY(2px)}'
    + '.inLapis .inTabs .w3-gb{display:block;width:40px;height:40px;object-fit:contain;margin:0 auto 4px}'
    + '.inLapis .inTabs button.on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 -3px 0 rgba(0,0,0,.25) inset,0 8px 14px -5px rgba(10,30,70,.6)}'
    + '.inLapis main:not(.w3-naik) .inTabs button{width:auto;min-height:46px;padding:0 14px 0 8px;display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:13.5px;border-radius:16px}'
    + '.inLapis main:not(.w3-naik) .inTabs .w3-gb{width:28px;height:28px;margin:0}'
    + '.inLapis .w3-kubus{margin-top:4px}'
    + '.inLapis .view{display:none}'
    + '.inLapis .view.on{display:block}'
    + '.inLapis .w3-pil{transition:transform .28s cubic-bezier(.2,.78,.2,1)}'
    + '.inLapis #in-dJenis,.inLapis #in-aJenis{margin-bottom:12px}'
    + '.inLapis label,.inLapis .inLb{display:block;font-weight:700;font-size:14px;margin:0 2px 6px}'
    + '.inLapis label .muted{font-weight:600;font-size:13px;color:var(--w3-rd)}'
    + '.inLapis .req{color:#b3202a;font-size:12.5px}'
    + '.inLapis input:not([type=checkbox]):not([type=file]),.inLapis select,.inLapis textarea{display:block;width:100%;min-width:0;min-height:52px;box-sizing:border-box;padding:12px 15px;border-radius:16px;border:1.5px solid var(--w3-tp);background:var(--w3-kr);color:var(--w3-tk);font:600 16px/1.35 "Plus Jakarta Sans",Nunito,sans-serif;box-shadow:0 2px 3px rgba(10,30,70,.08) inset}'
    + '.inLapis textarea{min-height:104px;line-height:1.5;resize:vertical}'
    + '.inLapis select{appearance:none;-webkit-appearance:none;padding-right:38px;background-image:linear-gradient(45deg,transparent 50%,var(--w3-rd) 50%),linear-gradient(-45deg,transparent 50%,var(--w3-rd) 50%);background-size:7px 7px;background-position:calc(100% - 23px) 55%,calc(100% - 16px) 55%;background-repeat:no-repeat;text-overflow:ellipsis}'
    + '.inLapis input::placeholder,.inLapis textarea::placeholder{font-weight:500;color:var(--w3-rd);opacity:.85;text-transform:none}'
    + '.inLapis input:focus,.inLapis select:focus,.inLapis textarea:focus{outline:3px solid var(--w3-tt);outline-offset:1px}'
    + '.inLapis .inFile{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden}'
    + '.inLapis .grid{display:grid;gap:18px}'
    + '.inLapis .fld{min-width:0}'
    + '.inLapis .inDua{display:grid;grid-template-columns:1fr 1fr;gap:12px}'
    + '.inLapis .inDua>*{min-width:0}'
    + '.inLapis .inDua input[type=date]{padding-left:10px;padding-right:6px;font-size:15px}'
    + '@media (min-width:700px){.inLapis .grid{grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.inLapis .fld.wide{grid-column:1/-1}}'
    + '.inLapis .salah input,.inLapis .salah select{border:2px solid #d13b3b!important}'
    + '.inLapis .awerr{display:none;color:#b3202a;font-size:13.5px;font-weight:700;margin:6px 2px 0}'
    + 'html[data-tema="gelap"] .inLapis .awerr,html[data-tema="gelap"] .inLapis .req{color:#ff9d92}'
    + '.inLapis .inPil{display:flex;flex-wrap:wrap;gap:8px}'
    + '.inLapis .inPil button{flex:1 1 auto;min-height:48px;padding:6px 15px;border-radius:15px;text-align:center;font-weight:700;font-size:14px;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:0 0 0 1px var(--w3-gr),var(--w3-timbul);transition:transform .08s}'
    + '.inLapis .inPil .on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))}'
    + '.inLapis .inFoto .w3-bukti{margin:0;box-sizing:border-box;cursor:pointer;font-weight:400}'
    + '.inLapis .inFoto.ada>label{display:none}'
    + '.inLapis .inFoto .w3-bukti.ada{cursor:default}'
    + '.inLapis .inFoto .dua{flex-wrap:wrap}'
    + '.inLapis .w3-kecilT{display:inline-flex;align-items:center;justify-content:center;gap:7px;margin:0;box-sizing:border-box;color:var(--w3-tk);text-decoration:none;cursor:pointer}'
    + '.inLapis .w3-kecilT .w3-ik{width:18px;height:18px}'
    + '.inLapis .inTangga{position:relative;max-width:640px;margin:6px auto 0}'
    + '.inLapis .inTangga>div{display:flex;justify-content:space-between;position:relative}'
    + '.inLapis .inTangga>div::before{content:"";position:absolute;left:22px;right:22px;top:21px;height:4px;border-radius:4px;background:rgba(255,255,255,.25)}'
    + '.inLapis .inTangga button{position:relative;width:46px;height:46px;display:grid;place-items:center}'
    + '.inLapis .inTangga i{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:14px;color:#fff;background:#3b5f9b;box-shadow:0 1px 0 rgba(255,255,255,.35) inset,0 3px 5px rgba(0,8,30,.4);transition:transform .2s}'
    + 'html[data-site="MTB"] .inLapis .inTangga i{background:#96423e}'
    + '.inLapis .inTangga .sebagian i{background:#fff!important;color:#12305f}'
    + '.inLapis .inTangga .sudah i{background:linear-gradient(180deg,#178a4b,#0b6b35)!important}'
    + '.inLapis .inTangga .kini i{transform:scale(1.28);background:linear-gradient(180deg,#ffdf85,#f0a21d)!important;color:#3d2400}'
    + '.inLapis .inTangga .w3-ik{width:17px;height:17px;stroke-width:3.2}'
    + '.inLapis .inTangga p,.inLapis .inMaju p{display:flex;justify-content:space-between;gap:10px;font-size:15px;margin:6px 2px 4px}'
    + '.inLapis .inTangga p span,.inLapis .inMaju p span{font-size:13.5px;font-weight:600;color:var(--w3-sub);white-space:nowrap}'
    + '.inLapis .inMaju{position:relative;max-width:640px;margin:10px auto 0}'
    + '.inLapis .inMaju>div{height:8px;border-radius:8px;overflow:hidden;background:rgba(255,255,255,.25)}'
    + '.inLapis .inMaju i{display:block;height:100%;transform-origin:0 0;background:linear-gradient(90deg,#4fdc92,#ffd35c);transition:transform .25s}'
    + '.inLapis .sect{display:none}'
    + '.inLapis .sect.kini{display:block}'
    + '.inLapis .fbar{position:sticky;bottom:0;z-index:6;display:flex;gap:10px;margin:0 -14px;padding:18px 14px calc(14px + env(safe-area-inset-bottom));background:linear-gradient(180deg,transparent,var(--w3-bg) 34%)}'
    + '.inLapis .fbar .w3-ik{width:20px;height:20px}'
    + '.inLapis .fbar .w3-utama{flex:1.35}'
    + '.inLapis .fbar.awbtn>*{flex:1;font-size:15px;padding:6px 4px!important}'
    + '.inLapis button:disabled{opacity:.6}'
    + '.inLapis .w3-utama.wa{background:linear-gradient(180deg,#128446,#0b7038)!important;box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 5px 0 #064a24}'
    + '.inLapis .inBuang{display:block;margin:0 auto;color:var(--w3-rd);text-align:center}'
    + '.inLapis a.w3-utama{text-decoration:none;margin:0 0 14px}'
    + '.inLapis main{padding-bottom:calc(18px + env(safe-area-inset-bottom))}'
    + '.inLapis .inKaki{text-align:center}'
    + '.inLapis .inKaki .w3-taut{color:var(--w3-tt);font-weight:700;padding:0 14px}'
    + '.inLapis .inSaring{display:grid;grid-template-columns:1fr 1.4fr;gap:10px;margin:0 0 14px}'
    + '.inLapis .inSaring label{margin:0;font-size:12.5px;color:var(--w3-rd)}'
    + '.inLapis .inSaring select{margin-top:4px;font-weight:700;font-size:15px;border:0;box-shadow:var(--w3-timbul)}'
    + '.inLapis .inTgl{display:none}'
    + '.inLapis .inTgl.buka{display:block}'
    + '.inLapis .inTgl .btn{width:100%;margin-top:14px}'
    + '.inLapis .w3-kisi{margin-bottom:14px}'
    + '.inLapis .cards{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}'
    + '@media (min-width:700px){.inLapis .cards{grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}}'
    + '.inLapis .card{--c:var(--w3-u1);position:relative;overflow:hidden;border-radius:22px;padding:14px 12px 14px 22px;min-width:0;background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul)}'
    + '.inLapis .card::before{content:"";position:absolute;left:8px;top:14px;bottom:14px;width:6px;border-radius:6px;background:linear-gradient(90deg,rgba(255,255,255,.45),rgba(255,255,255,0)),var(--c)}'
    + '.inLapis .card.r{--c:#d8434a}'
    + '.inLapis .card.a{--c:#e8a224}'
    + '.inLapis .card.g{--c:#17a06a}'
    + '.inLapis .card .lbl{font-size:13px;font-weight:700;color:var(--w3-rd);line-height:1.3}'
    + '.inLapis .card .val{font-size:27px;font-weight:800;letter-spacing:-.8px;line-height:1.2;margin-top:3px}'
    + '.inLapis .inUnit{font-size:12.5px;color:var(--w3-rd);line-height:1.35}'
    + '.inLapis .tren{display:flex;gap:4px;height:186px}'
    + '.inLapis .bln{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}'
    + '.inLapis .bln b{font-size:12px;margin-bottom:5px}'
    + '.inLapis .bln em{font-style:normal;font-size:12px;font-weight:700;color:var(--w3-rd);margin-top:6px;letter-spacing:-.3px}'
    + '.inLapis .bln.kini em{color:var(--w3-tk)}'
    + '.inLapis .inStack{width:100%;max-width:30px;display:flex;flex-direction:column;gap:1.5px;border-radius:5px 5px 2px 2px;overflow:hidden;box-shadow:0 5px 6px -2px rgba(8,28,70,.4)}'
    + '.inLapis .inStack i{min-height:4px;background-image:linear-gradient(90deg,rgba(255,255,255,.32) 0 55%,rgba(0,0,0,.2) 55%)}'
    + '.inLapis .inStack i:first-child{box-shadow:0 3px 0 rgba(255,255,255,.5) inset}'
    + '.inLapis .lgd{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:12px;font-size:13px;font-weight:700}'
    + '.inLapis .lgd i{display:inline-block;width:11px;height:11px;border-radius:4px;margin-right:6px}'
    + '.inLapis .inPar .w3-meter,.inLapis .blok .w3-meter{margin:5px 0 13px}'
    + '.inLapis .w3-meterK span{color:var(--w3-tk);font-weight:600;overflow-wrap:anywhere}'
    + '.inLapis .w3-meterK b{white-space:nowrap}'
    + '.inLapis .blok .nol,.inLapis .blok .tot{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--w3-rd);padding:5px 0}'
    + '.inLapis .blok .tot{margin-top:6px;padding-top:10px;border-top:1.5px dashed var(--w3-gr);color:var(--w3-tk);font-weight:800;font-size:14.5px}'
    + '.inLapis .inGeser{display:flex;gap:10px;overflow-x:auto;margin:0 -14px 14px;padding:2px 14px 12px;scrollbar-width:none}'
    + '.inLapis .inGeser .w3-kartu{flex:none;width:172px;margin:0;padding:14px;border-radius:20px}'
    + '.inLapis .inGeser b{display:block;font-size:15px}'
    + '.inLapis .inGeser small{display:block;font-size:12.5px;color:var(--w3-rd);line-height:1.4}'
    + '.inLapis .dk{width:100%;min-width:0;padding:14px;display:block;text-align:left}'
    + '.inLapis .dk .k1{display:flex;gap:11px;align-items:center}'
    + '.inLapis .dk2{display:block;font-size:16px;font-weight:800;line-height:1.35;margin:12px 0 4px;overflow-wrap:anywhere}'
    + '.inLapis .dk3{display:block;font-size:13px;line-height:1.5;color:var(--w3-rd);overflow-wrap:anywhere}'
    + '.inLapis .dk .w3-tahap{margin:12px 0 4px}'
    + '.inLapis .dk>.w3-kecilT{width:100%;margin-top:12px;box-shadow:0 0 0 1px var(--w3-gr),var(--w3-timbul)}'
    + '.inLapis .inAjak{display:flex;align-items:center;justify-content:space-between;margin-top:12px;font-weight:800;font-size:14px;color:var(--w3-tt)}'
    + '.inLapis .inAjak .w3-ik{width:18px;height:18px}'
    + '.inLapis .inRin{display:block;margin-top:10px}'
    + '.inLapis .inRin>*{display:flex;justify-content:space-between;gap:14px;padding:9px 0;border-top:1px dashed var(--w3-gr);font-size:14px;line-height:1.4}'
    + '.inLapis .inRin>*>span{flex:none;max-width:48%;color:var(--w3-rd);font-size:13.5px}'
    + '.inLapis .inRin b{font-weight:700;text-align:right;overflow-wrap:anywhere;white-space:pre-line}'
    + '.inLapis .inRin>.pj{display:block}'
    + '.inLapis .inRin>.pj>span{display:block;max-width:none;margin-bottom:2px}'
    + '.inLapis .inRin>.pj b{display:block;text-align:left;font-weight:600;line-height:1.5}'
    + '.inLapis .awal .awb{margin-bottom:16px;scroll-margin-top:90px}'
    + '.inLapis .awal section>.awb:last-child,.inLapis .awal .inDua .awb,.inLapis .awlipat .awb:last-child{margin-bottom:0}'
    + '.inLapis .awal .awket{margin:0 4px 14px}'
    + '@media (min-width:700px){.inLapis .awal{max-width:680px;margin:0 auto}}'
    + '.inLapis .inSeb{display:flex;gap:10px;align-items:center}'
    + '.inLapis .awhari{flex:none;min-width:78px;text-align:center;font-weight:800;color:var(--w3-tt)}'
    + '.inLapis #in-aw_unit{text-transform:uppercase}'
    + '.inLapis .awal .w3-pilihan{margin:0}'
    + '.inLapis .awal .w3-pilihan button:not(.on){box-shadow:0 0 0 1px var(--w3-gr),var(--w3-timbul)}'
    + '.inLapis .awal .w3-kotak .w3-kecilT{margin-top:10px;box-shadow:0 0 0 1px var(--w3-gr),var(--w3-timbul);text-align:center}'
    + '.inLapis .awlipat{margin-top:14px;padding-top:16px;border-top:1.5px dashed var(--w3-gr)}'
    + '.inLapis .awlipat .btn{width:100%;margin-top:4px}'
    + '.inLapis .awcek{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px}'
    + '.inLapis .awcek label{display:flex;align-items:center;gap:9px;min-height:46px;margin:0}'
    + '.inLapis .awcek input{width:22px;height:22px;accent-color:var(--w3-u1);flex:none}'
    + '.inLapis .inWa{padding:16px 14px;border-radius:24px;margin-bottom:14px;background:#d9cfc3;box-shadow:0 2px 6px rgba(40,30,20,.25) inset}'
    + 'html[data-tema="gelap"] .inLapis .inWa{background:#0c1519}'
    + '.inLapis .wapv{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.5;padding:12px 14px;border-radius:16px 4px 16px 16px;background:#dcf8c6;color:#10240f;box-shadow:0 2px 3px rgba(0,0,0,.2)}'
    + 'html[data-tema="gelap"] .inLapis .wapv{background:#0a5544;color:#eafff5}'
    + '.inLapis .awubah{margin-top:6px;font-weight:600;color:#8a5200}'
    + 'html[data-tema="gelap"] .inLapis .awubah{color:#ffd35c}'
    + '.inLapis .inMas{padding:0}'
    + '.inLapis .inMas summary{display:flex;align-items:center;gap:10px;min-height:56px;padding:0 16px;cursor:pointer;list-style:none;font-size:14px}'
    + '.inLapis .inMas summary::-webkit-details-marker{display:none}'
    + '.inLapis .inMas summary b{flex:1;min-width:0}'
    + '.inLapis .inMas em{font-style:normal;font-weight:800;font-size:13px;padding:3px 10px;border-radius:99px;background:var(--w3-gr)}'
    + '.inLapis .inMas[open] .w3-ik{transform:rotate(180deg)}'
    + '.inLapis .inMas ul{margin:0;padding:0 18px 16px 34px;font-size:13.5px;line-height:1.8;color:var(--w3-rd)}'
    + '.inLapis .ov{position:absolute;inset:0;z-index:60;display:none;align-items:flex-end;justify-content:center;background:rgba(2,9,22,.62)}'
    + '.inLapis .ov.on{display:flex;animation:inTerang .18s}'
    + '.inLapis .mdl{width:100%;max-width:640px;max-height:90%;overflow:auto;box-sizing:border-box;background:var(--w3-kr);border-radius:28px 28px 0 0;padding:24px 18px 0}'
    + '.inLapis .ov.on .mdl{animation:inNaik .34s cubic-bezier(.2,.78,.2,1)}'
    + '@keyframes inTerang{from{opacity:0}}'
    + '@keyframes inNaik{from{transform:perspective(1100px) translate3d(0,100%,0) rotateX(-24deg)}75%{transform:translate3d(0,-10px,0)}}'
    + '.inLapis .mdl h3{font-size:20px;font-weight:800;margin:0 0 6px;overflow-wrap:anywhere}'
    + '.inLapis .mdl p{white-space:pre-wrap;color:var(--w3-rd);line-height:1.5}'
    + '.inLapis .mdl .grid{margin-top:16px;gap:14px;grid-template-columns:minmax(0,1fr)}'
    + '.inLapis .mdl .act{position:sticky;bottom:0;display:flex;gap:10px;margin:18px -18px 0;padding:12px 18px calc(20px + env(safe-area-inset-bottom));background:var(--w3-kr)}'
    + '.inLapis .mdl .act button{padding:6px 8px!important}'
    + '.inLapis .inSiapa{text-align:center}'
    + '.inLapis .inSiapa .w3-foto{margin:0 auto 8px}'
    + '.inLapis .inSiapa small{font-size:13.5px;color:var(--w3-rd)}'
    + '.inLapis .inCek{display:grid;place-items:center;width:70px;height:70px;margin:0 auto 10px;border-radius:50%;color:#fff;background:linear-gradient(180deg,#25b866,#0c8a43);box-shadow:0 1.5px 0 rgba(255,255,255,.5) inset,0 5px 0 #086132}'
    + '.inLapis .inCek .w3-ik{width:38px;height:38px;stroke-width:3}'
    + '.inLapis .inBuka{margin-top:12px}'
    + '.inLapis .inErr{margin-top:12px;padding:12px 14px;border-radius:16px;background:#ffdede;color:#8c1212;font-size:13.5px;font-weight:600}'
    + '.inLapis .inSukses{position:absolute;inset:0;z-index:50;display:none}'
    + '.inLapis .inSukses.on{display:block}'
    + '.inLapis .inSukses .w3-dasar{position:absolute}'
    + '.inLapis .inSukses h2{display:block;font-size:24px}'
    + '.inLapis .inToast{position:absolute;left:50%;bottom:calc(104px + env(safe-area-inset-bottom));transform:translate(-50%,20px);z-index:70;max-width:88%;box-sizing:border-box;padding:13px 18px;border-radius:16px;background:var(--w3-tk);color:var(--w3-bg);font-weight:700;font-size:14px;text-align:center;opacity:0;pointer-events:none;transition:.2s;box-shadow:0 12px 20px -8px rgba(0,0,0,.6)}'
    + '.inLapis .ov.on~.inToast{bottom:auto;top:calc(84px + env(safe-area-inset-top))}'
    + '.inLapis .inToast.on{opacity:1;transform:translate(-50%,0)}'
    + '.inLapis .inToast.err{background:#b3202a;color:#fff}'
    + '.inLapis .spin{display:inline-block;width:16px;height:16px;border:2.5px solid currentColor;border-right-color:transparent;border-radius:50%;animation:inP .7s linear infinite;margin-right:7px}'
    + '.inLapis .bIk .spin{margin:0;width:22px;height:22px}'
    + '@keyframes inP{to{transform:rotate(360deg)}}'
    + '@media (max-width:350px){.inLapis .card{padding-left:20px}.inLapis .card .val{font-size:23px}.inLapis .inTangga button{width:42px}.inLapis .mdl .act button,.inLapis .fbar button{font-size:14.5px}.inLapis .tren{gap:3px}.inLapis .bln em{letter-spacing:-.8px}}'
    + 'html.hemat .inLapis .ov.on,html.hemat .inLapis .ov.on .mdl,html.diam .inLapis .ov.on .mdl{animation:none}'
    + '@media (prefers-reduced-motion:reduce){.inLapis .ov.on .mdl{animation:none}.inLapis .inToast{transition:none}}'
    + '.inLapis #in-kp .w3-palang{max-width:calc(100% - 104px)}'
    + '.inLapis .inTabs:empty+.w3-kubus .inMuat{color:#fff}'; document.head.appendChild(s); }
  window.WHL_INSAPP = { boleh: boleh, punyaUrl: punyaUrl, buka: bukaLapis, kembali: kembali, lupakan: lupakan };
})();
