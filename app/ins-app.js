/* WHL App: ANALISA INSIDEN VERSI APP (app-insiden-12des, Hesti 12 Des 2026).
 * Isi & aturan = halaman web Analisa Insiden WHL (Dashboard, Laporan Awal, Input Insiden / DO / Pelanggaran, Data, Analisa, Monitoring, PICA, Pengaturan).
 * Berkas ini DIRAKIT alat/rakit.mjs dari index.html live + alat/isi.js + tiket.js + alat/gaya.css. Ubah di sana, bukan di sini.
 * Server: DASHBOARD pusatTiketApp(sesi) -> tiket -> project Insiden InsApp.gs (api "insapp"). Tanpa tiket sah server menolak.
 * Simpan / hapus: satu nomor (cid) per isian. Sinyal putus / ditekan dua kali = nomor sama = tidak dobel.
 * Isian yang belum disimpan dicatat di HP ini saja (IndexedDB, per akun, 24 jam), dikembalikan saat form dibuka lagi.
 * Masih di halaman web: Isi Berkas LPI.
 */
(function () {
  'use strict';
  var API = window.WHL_API, APP = 'INSIDEN', PINTU = 'insapp', el = null, CTX = null, LAYAR = null, TUJUAN = '';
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
    if (el) return; CTX = ctx; tutupLembar(); gaya(); var ke = TUJUAN; TUJUAN = ''; el = document.createElement('div'); el.className = 'lapis ksnLapis inLapis'; document.body.appendChild(el);
    el.innerHTML = '<div class="ksnKp"><button type="button" class="kb" data-a="kembali" aria-label="Kembali">‹</button><div class="nm">HSE<b>Analisa Insiden</b></div><span class="sp"></span><button type="button" class="kb segar" data-a="ulang" aria-label="Muat ulang">⟳</button></div>'
      + '<div class="ksnIsi"><div class="inTabs" id="in-nav" role="tablist"></div>' + ['vDash', 'vInsiden', 'vAwal', 'vDo', 'vPelanggaran', 'vData', 'vAnalisa', 'vMonitor', 'vPica', 'vLpi', 'vSetting'].map(function (v) { return '<div id="in-' + v + '" class="view"></div>'; }).join('') + '<div class="inKaki"><button type="button" data-a="web">Versi web</button></div></div>'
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
      { id:'vDash',        nm:'Dashboard',      fn:muatDashboard },
      { id:'vAwal',        nm:'Laporan Awal',   fn:function(){ gambarAwal(); } },
      { id:'vInsiden',     nm:'Input Insiden',  fn:function(){ gambarForm('INSIDEN'); } },
      { id:'vDo',          nm:'Input DO',       fn:function(){ gambarForm('DO'); } },
      { id:'vPelanggaran', nm:'Input Pelanggaran', fn:function(){ gambarForm('PELANGGARAN'); } },
      { id:'vData',        nm:'Data',          fn:muatData },
      { id:'vAnalisa',     nm:'Halaman Analisa', fn:muatAnalisa },
      { id:'vMonitor',     nm:'Monitoring',     fn:muatMonitoring },
      { id:'vPica',        nm:'PICA',           fn:function(){ muatPica('vPica'); } },
      { id:'vLpi',         nm:'Berkas LPI (web)', fn:function(){} }, /* insiden-isi-berkas-29nov */
      { id:'vSetting',     nm:'Pengaturan',     fn:gambarSetting }
    ];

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
      $('mdl').innerHTML = '<h4>'+esc(judul)+'</h4><p>'+esc(isi)+'</p>'
        + '<div class="act"><button class="btn" id="in-mOk">Oke</button></div>';
      $('ov').classList.add('on');
      $('mOk').onclick = tutupModal;
    }
    function konfirm(judul, isi, onYa, labelYa){
      $('mdl').innerHTML = '<h4>'+esc(judul)+'</h4><p>'+esc(isi)+'</p>'
        + '<div class="act"><button class="btn ghost" id="in-mNo">Batal</button>'
        + '<button class="btn red" id="in-mYa">'+esc(labelYa||'Ya, lanjut')+'</button></div>';
      $('ov').classList.add('on');
      $('mNo').onclick = tutupModal;
      $('mYa').onclick = function(){ tutupModal(); onYa(); };
    }
    function tutupModal(){ $('ov').classList.remove('on'); }
    $('ov').addEventListener('click', function(e){ if(e.target === $('ov')) tutupModal(); });

    function memuat(el, teks){
      $(el).innerHTML = '<div class="load"><span class="spin"></span>' + esc(teks||'Memuat...') + '</div>';
    }

    // ===========================================================================
    // NAV
    // ===========================================================================
    function gambarNav(){
      $('nav').innerHTML = MENU.map(function(m,i){
        return '<button type="button" role="tab" data-i="'+i+'">'+m.nm+'</button>';
      }).join('');
      Array.prototype.forEach.call($('nav').children, function(b){
        b.onclick = function(){ buka(Number(b.dataset.i)); };
      });
    }
    function buka(i){
      catatSekarang();
      if(MENU[i].id === 'vLpi'){ CTX.lengkap(alamat()); return; }
      KINI = i;
      MENU.forEach(function(m,j){
        $(m.id).classList.toggle('on', i===j);
        $('nav').children[j].classList.toggle('on', i===j);
      });
      var bAktif = $('nav').children[i];
      if(bAktif) $('nav').scrollLeft = bAktif.offsetLeft - ($('nav').clientWidth - bAktif.offsetWidth) / 2;
      akar.querySelector('.ksnIsi').scrollTop = 0;
      MENU[i].fn();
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

      h += '<div class="panel"><h3><span class="dot"></span>'
         + (edit ? 'Edit ' : 'Input ') + JUDUL[jenis]
         + (edit ? ' <span class="sub">' + esc(isi['ID']) + '</span>' : '')
         + '</h3>';

      FORM[jenis].forEach(function(sec, si){
        var lipat = jenis === 'INSIDEN' && !edit && si >= 3;
        h += '<div class="sect' + (lipat ? ' tutup' : '') + '"><div class="st" role="button" tabindex="0" title="ketuk untuk buka / tutup">' + sec.st
           + '<span class="sc"></span><span class="chev">▾</span></div><div class="grid">';
        sec.f.forEach(function(f){ h += fieldHtml(jenis, f, isi[f.k]); });
        h += '</div></div>';
      });

      h += '<div class="row fbar">'
         + '<button class="btn" id="in-btnSimpan_'+jenis+'">' + (edit ? 'Simpan Perubahan' : 'Simpan') + '</button>'
         + '<button class="btn ghost" id="in-btnReset_'+jenis+'">' + (edit ? 'Batal Edit' : 'Kosongkan') + '</button>'
         + '</div></div>';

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
      var tg = $(idFld(jenis,'Tanggal'));
      if(tg && !tg.value) tg.value = hariIni();

      FOTO[jenis] = isi['Foto'] || '';
      var pv = $(idFld(jenis,'Foto') + '_pv');
      if(pv && FOTO[jenis]) pv.innerHTML = '<a href="'+esc(FOTO[jenis])+'" target="_blank" style="color:var(--accent);font-size:12px">foto tersimpan — buka</a>';

      var fi = $(idFld(jenis,'Foto'));
      if(fi) fi.onchange = function(){ pilihFoto(jenis, fi); };

      $('btnSimpan_'+jenis).onclick = function(){ simpan(jenis); };
      Array.prototype.forEach.call($(VIEW[jenis]).querySelectorAll('.sect > .st'), function(st){
        st.onclick = function(){ st.parentNode.classList.toggle('tutup'); };
        st.onkeydown = function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); st.onclick(); } };
      });
      $(VIEW[jenis]).oninput = function(){ hitungSect(jenis); };
      $(VIEW[jenis]).onchange = function(){ hitungSect(jenis); };
      hitungSect(jenis);
      drafPulih(VIEW[jenis]);
      $('btnReset_'+jenis).onclick = function(){ drafBuang(VIEW[jenis]); EDIT[jenis]=null; FOTO[jenis]=''; gambarForm(jenis, {}); };
    }

    function fieldHtml(jenis, f, val){
      var id = idFld(jenis, f.k);
      var lbl = '<label for="in-'+id+'">' + esc(f.k.replace(' (bulan)','')) + (f.req ? ' <span class="req">* wajib</span>' : '')
              + (f.hint ? ' <span class="muted" style="text-transform:none;letter-spacing:0">· '+esc(f.hint)+'</span>' : '')
              + '</label>';
      var cls = 'fld' + (f.wide ? ' wide' : '');
      var inp;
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
      else if(f.t === 'foto') inp = '<input type="file" id="in-'+id+'" accept="image/*">'
          + '<div id="in-'+id+'_pv" style="margin-top:6px"></div>';
      else inp = '<input type="text" id="in-'+id+'" placeholder="'+esc(f.ph||'')+'">';
      return '<div class="'+cls+'">' + lbl + inp + (f.req ? '<div class="awerr" id="in-'+id+'_e"></div>' : '') + '</div>';
    }

    function pilihFoto(jenis, input){
      var file = input.files[0];
      var pv = $(idFld(jenis,'Foto') + '_pv');
      if(!file){ FOTO[jenis]=''; pv.innerHTML=''; return; }
      if(file.size > 30*1024*1024){
        input.value=''; pv.innerHTML='';
        info('Foto kebesaran', 'Ukuran maksimal 30 MB. Foto ini ' + (file.size/1048576).toFixed(1) + ' MB.');
        return;
      }
      pv.innerHTML = '<span class="muted" style="font-size:12px"><span class="spin"></span>mengunggah foto...</span>';
      NAIK[jenis] = 1;
      kecilkan(file, function(data){
        gs()
          .withSuccessHandler(function(url){
            delete NAIK[jenis]; FOTO[jenis] = url; catat(VIEW[jenis]); hitungSect(jenis); pv = $(idFld(jenis,'Foto') + '_pv'); if(!pv) return;
            pv.innerHTML = '<a href="'+esc(url)+'" target="_blank" style="color:var(--green);font-size:12px">foto terunggah — buka</a>';
          })
          .withFailureHandler(function(e){
            delete NAIK[jenis]; FOTO[jenis]=''; input.value='';
            pv.innerHTML = '<span style="color:var(--red);font-size:12px">gagal unggah</span>';
            info('Gagal unggah foto', e.message || e);
          })
          .uploadFoto(data, String(file.name || 'foto').replace(/\.\w+$/, '') + '.jpg');
      }, function(){ delete NAIK[jenis]; input.value=''; pv.innerHTML=''; info('Foto tidak bisa dibaca', 'Coba ambil ulang atau pilih foto lain.'); });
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
      var sects = v.querySelectorAll('.sect');
      FORM[jenis].forEach(function(sec, si){
        var isi = 0;
        sec.f.forEach(function(f){
          if(f.t === 'foto'){ if(FOTO[jenis]) isi++; return; }
          var el = $(idFld(jenis, f.k)), ada = !!(el && String(el.value || '').trim());
          if(ada) isi++;
          if(f.req && ada){ var e = $(idFld(jenis, f.k) + '_e'); if(e) e.style.display = 'none'; if(el.closest && el.closest('.fld')) el.closest('.fld').classList.remove('salah'); }
        });
        var sc = sects[si] && sects[si].querySelector('.sc');
        if(sc) sc.textContent = isi + '/' + sec.f.length + ' terisi';
      });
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
          if(kosong && el.closest('.sect')) el.closest('.sect').classList.remove('tutup');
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
          drafBuang(VIEW[jenis]); EDIT[jenis] = null; FOTO[jenis] = '';
          gambarForm(jenis, {});
          toast((res.mode === 'update' ? 'Perubahan tersimpan · ' : 'Tersimpan · ') + res.id + (res.pica ? ' · masuk PICA #' + res.pica : ''));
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
      memuat('vDash', 'Menghitung dashboard...');
      gs()
        .withSuccessHandler(gambarDashboard)
        .withFailureHandler(function(e){ $('vDash').innerHTML = '<div class="panel"><h3>Gagal</h3><p class="muted">'+esc(e.message||e)+'</p><button class="btn sm" style="margin-top:10px" data-a="ulang">Coba lagi</button></div>'; })
        .getDashboard(DASH.tahun || null, DASH.bulan || 0);
    }

    function gambarDashboard(d){
      var k = d.kpi;
      var pc = d.pica || { total:0, belum:0, proses:0, selesai:0, calon:0 };
      var bk = d.belumKlasifikasi || [];
      var pcSisa = pc.belum + pc.proses + pc.calon;
      var NB = ['Semua bulan','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
      var totalSemua = k.insiden + k.dobermasalah + k.pelanggaran;
      var h = '';

      h += '<div class="row noprint flt" style="margin-bottom:14px">'
         + '<div style="width:150px"><label>Tahun</label><select id="in-dTahun">'
         + d.daftarTahun.map(function(t){ return '<option value="'+t+'"'+(t===d.tahun?' selected':'')+'>'+t+'</option>'; }).join('')
         + '</select></div>'
         + '<div style="width:170px"><label>Bulan</label><select id="in-dBulan">'
         + NB.map(function(n,i){ return '<option value="'+i+'"'+(i===(d.bulanDipilih||0)?' selected':'')+'>'+n+'</option>'; }).join('')
         + '</select></div></div>';

      h += '<div class="cards">'
        + kartu('Total Kejadian', num(totalSemua), 'tahun ' + d.tahun, '', 'b')
        + kartu('Insiden', num(k.insiden), k.berat + ' berat/fatal', '', 'r')
        + kartu('DO Bermasalah', num(k.dobermasalah), '', '', 'a')
        + kartu('Pelanggaran', num(k.pelanggaran), '', '', 'p')
        + kartu('Estimasi Loss Cost', rpSingkat(k.lossCost), 'dari data insiden', '', 'c')
        + kartu('Tindak Lanjut Open', num(k.open + k.progress), k.close + ' sudah close', '', 'a')
        + kartu('Overdue', num(k.overdue), 'lewat due date', '', k.overdue ? 'r' : 'g')
        + kartu('PICA Belum Selesai', num(pcSisa), pc.selesai + ' selesai · Major/Fatal', '', pcSisa ? 'r' : 'g')
        + kartu('Belum Diklasifikasi', num(bk.length), 'penyebab / tindakan kosong', '', bk.length ? 'a' : 'g')
        + '</div>';

      if(bk.length){
        h += '<div class="panel" style="border-color:var(--amber);background:var(--lmAm)">'
           + '<h3><span class="dot" style="background:var(--amber)"></span>' + bk.length + ' dari ' + num(k.insiden) + ' insiden belum lengkap klasifikasinya'
           + ' <span class="sub">isi Penyebab Langsung / Penyebab Dasar / Kategori Tindakan biar kehitung di analisa — klik buat lengkapi</span></h3>'
           + '<div class="row">' + bk.slice(0,30).map(function(b){
               return '<button class="btn sm ghost" data-lengkapi="'+esc(b.id)+'" title="kurang: '+esc(b.kurang.join(', '))+'">'
                    + esc(b.id) + (b.unit ? ' · ' + esc(b.unit) : '') + ' <span class="muted">(' + b.kurang.length + ' kosong)</span></button>';
             }).join('') + '</div></div>';
      }

      // tren bulanan
      var maks = 1;
      for(var i=0;i<12;i++) maks = Math.max(maks, d.tren.insiden[i], d.tren.dobermasalah[i], d.tren.pelanggaran[i]);
      h += '<div class="panel"><h3><span class="dot"></span>Tren Bulanan <span class="sub">tahun '+d.tahun+' · tinggi batang = jumlah kejadian</span></h3>';
      h += '<div class="tren">';
      for(var i=0;i<12;i++){
        var a=d.tren.insiden[i], b=d.tren.dobermasalah[i], c=d.tren.pelanggaran[i];
        h += '<div class="bln" title="'+esc(d.bulan[i])+' — insiden '+a+', DO '+b+', pelanggaran '+c+'">'
           + '<div class="inStack">'
           + '<i style="height:'+(a/maks*100)+'%;background:var(--red)"></i>'
           + '<i style="height:'+(b/maks*100)+'%;background:var(--amber)"></i>'
           + '<i style="height:'+(c/maks*100)+'%;background:var(--purple)"></i>'
           + '</div><div class="nm">'+esc(d.bulan[i].substring(0,3))+'</div></div>';
      }
      h += '</div><div class="lgd"><span><b style="background:var(--red)"></b>Insiden</span>'
         + '<span><b style="background:var(--amber)"></b>DO Bermasalah</span>'
         + '<span><b style="background:var(--purple)"></b>Pelanggaran</span></div></div>';

      h += '<div class="rekap">'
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
        h += '<div class="panel"><h3><span class="dot" style="background:var(--red)"></span>Tindak Lanjut Overdue <span class="sub">'+d.overdue.length+' item lewat due date</span></h3>'
           + '<div class="scroll"><table><thead><tr><th>ID</th><th>Jenis</th><th>Tanggal</th><th>Unit</th><th>PIC</th><th>Due Date</th><th>Telat</th></tr></thead><tbody>'
           + d.overdue.map(function(o){
               return '<tr><td>'+esc(o.id)+'</td><td>'+esc(o.jenis)+'</td><td>'+esc(o.tanggal)+'</td>'
                    + '<td>'+esc(o.unit||'-')+'</td><td class="l">'+esc(o.pic)+'</td><td>'+esc(o.due)+'</td>'
                    + '<td><span class="inPill late">'+o.telat+' hari</span></td></tr>';
             }).join('')
           + '</tbody></table></div></div>';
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
      return '<div class="card '+(cls||'')+'"><div class="ic">'+ic+'</div><div class="lbl">'+esc(lbl)+'</div>'
           + '<div class="val">'+esc(val)+'</div>'
           + (unit ? '<div class="inUnit">'+esc(unit)+'</div>' : '') + '</div>';
    }

    function panelBar(judul, list){
      if(!list || !list.length){
        return '<div class="panel"><h3><span class="dot"></span>'+esc(judul)+'</h3><p class="muted" style="font-size:12.5px">Belum ada data.</p></div>';
      }
      var maks = list[0].jumlah || 1;
      return '<div class="panel"><h3><span class="dot"></span>'+esc(judul)+'</h3>'
        + list.map(function(o){
            return '<div class="hbar"><div class="nm" title="'+esc(o.label)+'">'+esc(o.label)+'</div>'
                 + '<div class="tr"><i style="width:'+(o.jumlah/maks*100)+'%"></i></div>'
                 + '<div class="vl">'+o.jumlah+'</div></div>';
          }).join('')
        + '</div>';
    }

    // ===========================================================================
    // DATA (daftar + edit + hapus)
    // ===========================================================================
    var DATA_JENIS = 'INSIDEN';
    var DATA_CACHE = null;

    function muatData(){
      var h = '<div class="panel noprint"><h3><span class="dot"></span>Data Tersimpan</h3><div class="row flt">'
            + '<div class="fw" style="width:190px"><label>Jenis</label><select id="in-dJenis">'
            + ['INSIDEN','DO','PELANGGARAN'].map(function(j){
                return '<option value="'+j+'"'+(j===DATA_JENIS?' selected':'')+'>'+JUDUL[j]+'</option>'; }).join('')
            + '</select></div>'
            + '<div style="width:165px"><label>Dari</label><input type="date" id="in-dDari"></div>'
            + '<div style="width:165px"><label>Sampai</label><input type="date" id="in-dSampai"></div>'
            + '<button class="btn" id="in-dCari">Tampilkan</button>'
            + '<button class="btn ghost" id="in-dReset">Semua</button>'
            + '</div></div><div id="in-dHasil"></div>';
      $('vData').innerHTML = h;
      $('dJenis').onchange = function(){ DATA_JENIS = this.value; ambilData(); };
      $('dCari').onclick = ambilData;
      $('dReset').onclick = function(){ $('dDari').value=''; $('dSampai').value=''; ambilData(); };
      ambilData();
    }

    function ambilData(){
      memuat('dHasil', 'Mengambil data...');
      gs()
        .withSuccessHandler(function(r){ DATA_CACHE = r; gambarTabelData(r); })
        .withFailureHandler(function(e){ $('dHasil').innerHTML = '<div class="panel"><p class="muted">'+esc(e.message||e)+'</p><button class="btn sm" style="margin-top:10px" data-a="ulang">Coba lagi</button></div>'; })
        .getData(DATA_JENIS, { dari: $('dDari').value, sampai: $('dSampai').value });
    }

    function gambarTabelData(r){
      if(!r.rows.length){
        $('dHasil').innerHTML = '<div class="panel"><p class="muted">Belum ada data '+esc(JUDUL[DATA_JENIS])+' untuk periode ini.</p></div>';
        return;
      }
      // kolom ringkas di tabel; detail lengkap muncul pas klik
      var ringkas = ['ID','Tanggal','Hari','Jam','Perusahaan','No Unit','Nama Karyawan','Status'];
      var utama = DATA_JENIS==='INSIDEN' ? 'Jenis Insiden' : (DATA_JENIS==='DO' ? 'Jenis DO Bermasalah' : 'Jenis Pelanggaran');
      ringkas.splice(5, 0, utama);

      var h = '<div class="panel"><h3><span class="dot"></span>'+esc(JUDUL[DATA_JENIS])
            + ' <span class="sub">'+r.rows.length+' kejadian · tekan Detail buat lihat / edit</span></h3>'
            + '<div class="scroll dtab"><table><thead><tr>'
            + ringkas.map(function(k){ return '<th'+(k==='ID'||k==='Nama Karyawan'?' class="l"':'')+'>'+esc(k)+'</th>'; }).join('')
            + '<th class="noprint">Aksi</th></tr></thead><tbody>';

      r.rows.forEach(function(row, i){
        var st = String(row['Status']||'Open');
        var pill = st==='Close' ? 'close' : (st==='On Progress' ? 'prog' : 'open');
        h += '<tr>' + ringkas.map(function(k){
            if(k === 'Status') return '<td><span class="inPill '+pill+'">'+esc(st)+'</span></td>';
            return '<td'+(k==='ID'||k==='Nama Karyawan'?' class="l"':'')+'>'+esc(row[k]||'-')+'</td>';
          }).join('')
          + '<td class="noprint"><button class="btn sm ghost" data-lihat="'+i+'">Detail</button>'
          + (DATA_JENIS==='INSIDEN' ? ' <button class="btn sm ghost awdbtn" data-awal="'+i+'" title="Buat / kirim ulang laporan awal WA dari insiden ini">Laporan Awal</button>' : '') + '</td></tr>';
      });
      h += '</tbody></table></div>';
      h += '<div class="dkartu">' + r.rows.map(function(row, i){
        var st = String(row['Status']||'Open');
        var pill = st==='Close' ? 'close' : (st==='On Progress' ? 'prog' : 'open');
        var tgl = String(row['Tanggal']||'').substring(0,10);
        return '<div class="dk '+pill+'"><div class="dk1"><span>'+(row['Hari'] ? esc(row['Hari'])+', ' : '')+esc(tgl||'-')
          + (row['Jam'] ? ' · '+esc(jamInput(row['Jam']) || row['Jam']) : '')+'</span><span class="inPill '+pill+'">'+esc(st)+'</span></div>'
          + '<div class="dk2">'+esc(row[utama] || '(jenis belum diisi)')+'</div>'
          + '<div class="dk3">'+esc(row['No Unit']||'-')+' <span class="muted">·</span> '+esc(row['Nama Karyawan']||'-')+'</div>'
          + '<div class="dkid">'+esc(row['ID'])+(row['Perusahaan'] ? ' · '+esc(row['Perusahaan']) : '')+'</div>'
          + '<div class="dkb"><button class="btn ghost" data-lihat="'+i+'">Detail</button>'
          + (DATA_JENIS==='INSIDEN' ? '<button class="btn ghost" data-awal="'+i+'">Laporan Awal</button>' : '')
          + '</div></div>';
      }).join('') + '</div></div>';
      $('dHasil').innerHTML = h;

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
          return '<tr><td class="l muted" style="width:42%">'+esc(k)+'</td><td class="l">'+esc(v)+'</td></tr>';
        }).join('');

      $('mdl').innerHTML = '<h4>'+esc(row['ID'])+'</h4>'
        + '<div style="max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:9px;margin-top:8px">'
        + '<table>' + isi + '</table></div>'
        + (row['Foto'] ? '<div style="margin-top:9px"><a href="'+esc(row['Foto'])+'" target="_blank" style="color:var(--accent);font-size:12.5px">Buka foto</a></div>' : '')
        + '<div class="act"><button class="btn ghost" id="in-mTutup">Tutup</button>'
        + '<button class="btn red" id="in-mHapus">Hapus</button>'
        + '<button class="btn" id="in-mEdit">Edit</button></div>';
      $('ov').classList.add('on');

      $('mTutup').onclick = tutupModal;
      $('mEdit').onclick = function(){
        tutupModal();
        EDIT[DATA_JENIS] = row;
        var idx = MENU.map(function(m){ return m.id; }).indexOf(VIEW[DATA_JENIS]);
        buka(idx);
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

      var h = '<div class="panel noprint"><h3><span class="dot"></span>Halaman Analisa '
            + '<span class="sub">semua angka dihitung otomatis dari data — tidak ada input manual</span></h3><div class="row flt">'
            + '<div class="fw" style="width:190px"><label>Jenis</label><select id="in-aJenis">'
            + ['INSIDEN','DO','PELANGGARAN'].map(function(j){
                return '<option value="'+j+'"'+(j===AN_JENIS?' selected':'')+'>'+JUDUL[j]+'</option>'; }).join('')
            + '</select></div>'
            + '<div style="width:165px"><label>Dari</label><input type="date" id="in-aDari" value="'+awalBulan+'"></div>'
            + '<div style="width:165px"><label>Sampai</label><input type="date" id="in-aSampai" value="'+akhir+'"></div>'
            + '<button class="btn" id="in-aTampil">Tampilkan</button>'
            + '<button class="btn ghost" id="in-aBulanIni">Bulan Ini</button>'
            + '<button class="btn ghost" id="in-aYtd">YTD</button>'
            + '<button class="btn ghost" id="in-aSemua">Semua</button>'
            + '<button class="btn green" id="in-aPrint">Cetak PDF</button>'
            + '</div></div><div id="in-aHasil"></div>';
      $('vAnalisa').innerHTML = h;

      $('aJenis').onchange = function(){ AN_JENIS = this.value; ambilAnalisa(); };
      $('aTampil').onclick = ambilAnalisa;
      $('aBulanIni').onclick = function(){ $('aDari').value = awalBulan; $('aSampai').value = akhir; ambilAnalisa(); };
      $('aYtd').onclick = function(){ $('aDari').value = now.getFullYear()+'-01-01'; $('aSampai').value = akhir; ambilAnalisa(); };
      $('aSemua').onclick = function(){ $('aDari').value=''; $('aSampai').value=''; ambilAnalisa(); };
      $('aPrint').onclick = function(){ cetakAnalisa(); };
      ambilAnalisa();
    }

    function ambilAnalisa(){
      AN = null; memuat('aHasil', 'Menghitung rekap...');
      gs()
        .withSuccessHandler(gambarAnalisa)
        .withFailureHandler(function(e){ $('aHasil').innerHTML = '<div class="panel"><p class="muted">'+esc(e.message||e)+'</p><button class="btn sm" style="margin-top:10px" data-a="ulang">Coba lagi</button></div>'; })
        .getAnalisa(AN_JENIS, $('aDari').value, $('aSampai').value);
    }

    function gambarAnalisa(a){
      AN = a;
      var h = '<div class="panel"><h3><span class="dot"></span>DATA ANALISA LAPORAN INVESTIGASI ' + esc(JUDUL[a.jenis].toUpperCase())
            + '</h3><div style="font-size:12.5px;line-height:1.7">'
            + '<div>PERUSAHAAN : <b>WHALE HOLDER LOGISTIC</b></div>'
            + '<div>PERIODE : <b>' + esc(a.periode) + '</b></div>'
            + '<div>TOTAL KEJADIAN : <b>' + a.totalKejadian + '</b></div></div></div>';

      if(!a.totalKejadian){
        h += '<div class="panel"><p class="muted">Belum ada data pada periode ini. Rekap tetap ditampilkan supaya kelihatan kategori apa saja yang dipantau.</p></div>';
      }

      a.halaman.forEach(function(hal){
        h += '<div class="hal"><div class="ht">' + esc(hal.judul) + '</div><div class="rekap">';
        hal.blok.forEach(function(b){ h += blokHtml(b); });
        h += '</div></div>';
      });

      $('aHasil').innerHTML = h;
    }

    function blokHtml(b){
      var maks = 0;
      b.baris.forEach(function(r){ maks = Math.max(maks, r.jumlah); });
      if(!maks) maks = 1;

      var h = '<div class="blok"><div class="bt">' + esc(b.judul) + '</div>'
            + '<table><thead><tr><th class="l">'+esc(b.kolom)+'</th><th>Jml</th><th>%</th><th class="noprint"></th></tr></thead><tbody>';
      b.baris.forEach(function(r){
        var cls = r.lain ? 'lain' : (r.jumlah ? '' : 'zero');
        h += '<tr class="'+cls+'"><td class="l">'+esc(r.label)+'</td>'
           + '<td>'+r.jumlah+'</td>'
           + '<td>'+(b.total ? r.persen.toFixed(2) : '-')+'</td>'
           + '<td class="bar noprint"><div class="bw"><i style="width:'+(r.jumlah/maks*100)+'%"></i></div></td></tr>';
      });
      h += '<tr class="tot"><td class="l">TOTAL</td><td>'+b.total+'</td><td>'+(b.total?'100.00':'-')+'</td><td class="noprint"></td></tr>';
      h += '</tbody></table></div>';
      return h;
    }

    // ===========================================================================
    // MONITORING TINDAK LANJUT
    // ===========================================================================
    function muatMonitoring(){
      memuat('vMonitor', 'Mengambil tindak lanjut...');
      gs()
        .withSuccessHandler(gambarMonitoring)
        .withFailureHandler(function(e){ $('vMonitor').innerHTML = '<div class="panel"><p class="muted">'+esc(e.message||e)+'</p><button class="btn sm" style="margin-top:10px" data-a="ulang">Coba lagi</button></div>'; })
        .getMonitoring();
    }

    function gambarMonitoring(list){
      var telat = list.filter(function(o){ return o.telat !== null && o.telat > 0; }).length;
      var tanpaDue = list.filter(function(o){ return !o.due; }).length;

      var h = '<div class="cards">'
            + kartu('Belum Close', num(list.length), 'semua modul', '', 'a')
            + kartu('Overdue', num(telat), 'lewat due date', '', telat ? 'r' : 'g')
            + kartu('Tanpa Due Date', num(tanpaDue), 'belum dijadwalkan', '', tanpaDue ? 'a' : 'g')
            + '</div>';

      if(!list.length){
        h += '<div class="panel"><p class="muted">Semua tindak lanjut sudah Close. </p></div>';
        $('vMonitor').innerHTML = h;
        return;
      }

      h += '<div class="panel"><h3><span class="dot"></span>Tindak Lanjut Berjalan '
         + '<span class="sub">diurut dari paling telat</span></h3>'
         + '<div class="scroll dtab"><table><thead><tr>'
         + '<th class="l">ID</th><th>Modul</th><th>Tanggal</th><th>Perusahaan</th><th>Unit</th>'
         + '<th class="l">Kejadian</th><th class="l">Tindakan</th><th>PIC</th><th>Due Date</th><th>Status</th><th>Telat</th>'
         + '</tr></thead><tbody>';

      list.forEach(function(o){
        var st = o.status;
        var pill = st==='On Progress' ? 'prog' : 'open';
        var tl = o.telat === null ? '<span class="muted">—</span>'
               : (o.telat > 0 ? '<span class="inPill late">'+o.telat+' hr</span>'
                              : '<span class="muted">'+Math.abs(o.telat)+' hr lagi</span>');
        h += '<tr><td class="l">'+esc(o.id)+'</td><td>'+esc(o.jenis)+'</td><td>'+esc(o.tanggal)+'</td>'
           + '<td>'+esc(o.perusahaan||'-')+'</td><td>'+esc(o.unit||'-')+'</td>'
           + '<td class="l">'+esc(o.kejadian)+'</td><td class="l">'+esc(o.tindakan)+'</td>'
           + '<td>'+esc(o.pic)+'</td><td>'+esc(o.due||'-')+'</td>'
           + '<td><span class="inPill '+pill+'">'+esc(st)+'</span></td><td>'+tl+'</td></tr>';
      });
      h += '</tbody></table></div><div class="dkartu">' + list.map(function(o){
        var pill = o.status==='On Progress' ? 'prog' : 'open';
        var tl = o.telat === null ? '<span class="muted">tanpa due date</span>'
               : (o.telat > 0 ? '<span class="inPill late">telat '+o.telat+' hr</span>'
               : (o.telat === 0 ? '<span class="inPill prog">due hari ini</span>' : '<span class="muted">'+Math.abs(o.telat)+' hr lagi</span>'));
        return '<div class="dk '+(o.telat > 0 ? 'open' : pill)+'"><div class="dk1"><span>'+esc(o.jenis)+' · '+esc(o.tanggal)+'</span>'+tl+'</div>'
          + '<div class="dk2">'+esc(o.kejadian)+'</div>'
          + '<div class="dk3">'+esc(o.unit||'-')+' <span class="muted">· '+esc(o.perusahaan||'-')+'</span></div>'
          + '<div class="dk3" style="margin-top:6px"><span class="muted">Tindakan:</span> '+esc(o.tindakan)+'</div>'
          + '<div class="dk3"><span class="muted">PIC:</span> '+esc(o.pic)+' <span class="muted">· Due:</span> '+esc(o.due||'-')
          + ' <span class="inPill '+pill+'">'+esc(o.status)+'</span></div>'
          + '<div class="dkid">'+esc(o.id)+'</div></div>';
      }).join('') + '</div></div>';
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
          EDIT.INSIDEN = row;
          var idx = MENU.map(function(m){ return m.id; }).indexOf('vInsiden');
          buka(idx);
          toast('Lengkapi bagian Analisa Penyebab & Tindak Lanjut, lalu Simpan Perubahan');
        })
        .withFailureHandler(function(e){ if(btn){ btn.disabled = false; } info('Gagal', e.message || e); })
        .getData('INSIDEN', {});
    }

    function muatPica(el){
      el = el || 'vPica';
      if(!$(el)) return;
      memuat(el, 'Mengambil PICA...');
      gs()
        .withSuccessHandler(function(r){
          PICA_CACHE = r.items || [];
          if(r.status && r.status.length) PICA_STATUS = r.status;
          gambarPica(el, PICA_CACHE);
        })
        .withFailureHandler(function(e){ if($(el)) $(el).innerHTML = '<div class="panel"><p class="muted">Gagal memuat PICA: '+esc(e.message||e)+'</p><button class="btn sm" style="margin-top:10px" data-a="ulang">Coba lagi</button></div>'; })
        .getPica();
    }

    function pillPica(st){ return /selesai/i.test(st) ? 'close' : (/proses/i.test(st) ? 'prog' : 'open'); }

    function gambarPica(el, list){
      if(!$(el)) return;
      var h = '';
      if(el === 'vPica'){
        var c = { belum:0, proses:0, selesai:0 };
        list.forEach(function(p){ var s = pillPica(p['Status']||''); if(s==='close') c.selesai++; else if(s==='prog') c.proses++; else c.belum++; });
        h += '<div class="cards">'
           + kartu('Item PICA', num(list.length), 'insiden Major / Fatal', '', 'b')
           + kartu('Belum Ditindak', num(c.belum), '', '', c.belum ? 'r' : 'g')
           + kartu('Proses', num(c.proses), '', '', 'a')
           + kartu('Selesai', num(c.selesai), '', '', 'g')
           + '</div>';
      }
      h += '<div class="panel"><h3><span class="dot" style="background:var(--red)"></span>PICA · Problem Identification &amp; Corrective Action'
         + ' <span class="sub">insiden Major/Fatal otomatis masuk · klik baris buat isi / update tindak lanjut</span></h3>';
      if(!list.length){
        h += '<p class="muted" style="font-size:12.5px">Belum ada item PICA. Item otomatis muncul di sini kalau ada insiden kategori Major Injury / Fatality.</p></div>';
        $(el).innerHTML = h;
        return;
      }
      h += '<div class="scroll dtab"><table><thead><tr><th>No</th><th class="l">Insiden</th><th>Tanggal</th><th class="l">Problem</th>'
         + '<th class="l">Penyebab Dasar</th><th class="l">Langkah Perbaikan</th><th>PIC</th><th>Deadline</th><th>Status</th></tr></thead><tbody>';
      list.forEach(function(p, i){
        var st = p['Status'] || 'Belum ditindak';
        h += '<tr data-pica="'+i+'" style="cursor:pointer">'
           + '<td>' + (p.calon ? '<span class="muted">baru</span>' : esc(p['No'])) + '</td>'
           + '<td class="l">' + esc(p['Sumber']) + '</td><td>' + esc(p.tanggal || '-') + '</td>'
           + '<td class="l">' + esc(p['Problem']) + '</td>'
           + '<td class="l">' + esc(p['Penyebab Dasar'] || 'Belum diklasifikasi') + '</td>'
           + '<td class="l">' + esc(p['Langkah Perbaikan'] || 'Belum diisi') + '</td>'
           + '<td>' + esc(p['PIC'] || '—') + '</td><td>' + esc(p['Deadline'] || '—') + '</td>'
           + '<td><span class="inPill ' + pillPica(st) + '">' + esc(st) + '</span></td></tr>';
      });
      h += '</tbody></table></div><div class="dkartu">' + list.map(function(p, i){
        var st = p['Status'] || 'Belum ditindak', pl = pillPica(st);
        return '<div class="dk klik '+pl+'" data-pica="'+i+'"><div class="dk1"><span>'+(p.calon ? 'Item baru' : 'PICA #'+esc(p['No']))+' · '+esc(p.tanggal || '-')+'</span>'
          + '<span class="inPill '+pl+'">'+esc(st)+'</span></div>'
          + '<div class="dk2">'+esc(p['Problem'])+'</div>'
          + '<div class="dk3"><span class="muted">Penyebab dasar:</span> '+esc(p['Penyebab Dasar'] || 'Belum diklasifikasi')+'</div>'
          + '<div class="dk3"><span class="muted">Perbaikan:</span> '+esc(p['Langkah Perbaikan'] || 'Belum diisi')+'</div>'
          + '<div class="dk3"><span class="muted">PIC:</span> '+esc(p['PIC'] || '—')+' <span class="muted">· Deadline:</span> '+esc(p['Deadline'] || '—')+'</div>'
          + '<div class="dkid">'+esc(p['Sumber'])+'</div>'
          + '<div class="dkb"><span class="btn ghost" style="text-align:center">Isi / update tindak lanjut</span></div></div>';
      }).join('') + '</div></div>';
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
      $('mdl').innerHTML = '<h4>PICA ' + (p.calon ? '(item baru)' : '#' + esc(p['No'])) + '</h4>'
        + '<p>' + esc(p['Problem']) + (p.calon ? '\nItem ini otomatis dibuat di tab PICA waktu disimpan.' : '') + '</p>'
        + '<div style="display:grid;gap:10px;margin-top:12px">'
        + '<div><label>Penyebab Dasar</label><select id="in-pPD">' + opt(opsiPD, true) + '</select></div>'
        + '<div><label>Langkah Perbaikan</label><textarea id="in-pLangkah"></textarea></div>'
        + '<div><label>PIC</label><input type="text" id="in-pPic" placeholder="Nama penanggung jawab"></div>'
        + '<div><label>Deadline</label><input type="date" id="in-pDl"></div>'
        + '<div><label>Status</label><select id="in-pSt">' + opt(PICA_STATUS, false) + '</select></div>'
        + '<div><label>Check Point</label><textarea id="in-pCp"></textarea></div>'
        + '</div>'
        + '<div id="in-pErr" style="display:none;margin-top:10px;padding:8px 10px;border-radius:8px;background:var(--lmMr);color:var(--red);font-size:13px"></div>'
        + '<div class="act"><button class="btn ghost" id="in-pBatal">Batal</button><button class="btn" id="in-pSimpan">Simpan</button></div>';
      $('pPD').value = p['Penyebab Dasar'] || '';
      $('pLangkah').value = p['Langkah Perbaikan'] || '';
      $('pPic').value = p['PIC'] || '';
      PM.pasang($('pPic'), 'staf'); /* dropdown-insiden-lama-29nov */
      $('pDl').value = /^\d{4}-\d{2}-\d{2}$/.test(String(p['Deadline']||'')) ? p['Deadline'] : '';
      $('pSt').value = p['Status'] || 'Belum ditindak';
      $('pCp').value = p['Check Point'] || '';
      $('ov').classList.add('on');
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

      var h = '<div class="panel awal"><h3><span class="dot" style="background:var(--amber)"></span>Laporan Awal Kejadian'
        + ' <span class="sub">isi dari atas ke bawah · teks WA jadi sendiri di bawah</span></h3>'
        + '<div class="awinfo awket">Tekan <b>Simpan</b>, <b>Salin</b> atau <b>Kirim WA</b>: laporan otomatis masuk ke Data Insiden (sekali saja, tidak dobel).</div>'
        + baris('Tanggal', '<div style="display:flex;gap:8px;align-items:center"><input type="date" id="in-aw_tgl" style="flex:1"><span class="awhari" id="in-aw_hari"></span></div>', 'hari terisi sendiri', 'tgl')
        + baris('Jam kejadian', teks('jam', '', 'time'))
        + baris('No Unit', teks('unit', 'DT WHL 026'), '', 'unit')
        + baris('Nama Driver', teks('nama', 'nama driver'), '', 'nama')
        + baris('Umur Driver', teks('umur', '25', 'number'), 'tahun')
        + baris('Lama Kerja', teks('lama', '6', 'number'), 'bulan')
        + baris('Lokasi Kejadian', teks('lokasi', 'km 14 ALR'))
        + baris('Kondisi Unit', '<div class="awpil" id="in-aw_kondisi"><button type="button" data-k="Muatan">Muatan</button><button type="button" data-k="Kosong">Kosong</button></div>')
        + baris('Kronologi', '<textarea id="in-aw_kron" rows="6" placeholder="Ceritakan kejadiannya. Poin tambahan tulis di baris baru, diawali tanda -"></textarea>'
            + '<button type="button" class="btn sm ghost" id="in-aw_bantuBuka" style="margin-top:7px">Bantu susun kronologi</button>'
            + '<div class="awlipat" id="in-aw_bantu" style="display:none">'
            + baris('Jam mulai operasi', teks('hMulai', '', 'time'))
            + baris('Jam loading', teks('hLoadJam', '', 'time'))
            + baris('Lokasi loading', teks('hLoadLok', 'IUP BSR'))
            + baris('Jalur', teks('hJalur', 'hauling ALR'))
            + baris('Beriringan?', '<select id="in-aw_hIring"><option value="">—</option><option value="Beriringan">Beriringan</option><option value="Tidak beriringan">Tidak beriringan</option></select>')
            + baris('Kondisi jalan', '<div class="awcek">' + ['Turunan','Tanjakan','Tikungan','Licin','Menyempit','Berlubang'].map(function(j){
                return '<label><input type="checkbox" class="aw_jalan" value="'+j+'"> '+j+'</label>'; }).join('') + '</div>')
            + baris('Kejadian singkat', teks('hKejadian', 'unit kehilangan kendali dan rebah ke kiri jalan'))
            + '<button type="button" class="btn sm" id="in-aw_susun">Susun Kronologi</button>'
            + '</div>')
        + baris('Properti · Manusia', teks('pManusia', 'Aman'))
        + baris('Properti · Lingkungan', teks('pLingkungan', 'BB tumpah / aman'))
        + baris('Properti · Kerusakan Unit', teks('pUnit', 'masih dalam pengecekan'))
        + '<button type="button" class="btn sm ghost" id="in-aw_dataBuka">Kategori & jenis insiden (boleh nanti)</button>'
        + '<div class="awlipat" id="in-aw_data" style="display:none">'
        + baris('Kategori Insiden', '<select id="in-aw_kategori">'+opsi(M['KATEGORI INSIDEN'], true)+'</select>')
        + baris('Jenis Insiden', '<select id="in-aw_jenis">'+opsi(M['JENIS INSIDEN'], true)+'</select>')
        + baris('Perusahaan', '<select id="in-aw_perusahaan">'+opsi(M['PERUSAHAAN'], false)+'</select>')
        + '</div>'
        + '<div class="awpvj">Pratinjau teks WA</div><div class="wapv" id="in-aw_pv"></div>'
        + '<div id="in-aw_status" class="awinfo" style="display:none"></div>'
        + '<div class="awbtn"><button class="btn green" id="in-aw_simpan">Simpan</button>'
        + '<button class="btn" id="in-aw_salin">Salin</button>'
        + '<button class="btn wa" id="in-aw_wa">Kirim WA</button></div>'
        + '<div style="margin-top:12px"><button class="btn sm ghost" id="in-aw_reset">Kosongkan form</button></div>'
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
          + '<div style="margin-top:8px"><button class="btn sm ghost" id="in-aw_lengkapi">Lengkapi penyebab & tindak lanjut</button></div>';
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
      buka(idx);
    }

    function gambarSetting(){
      var jml = Object.keys(APP.master).length;
      var h = '<div class="panel"><h3><span class="dot"></span>Spreadsheet</h3>'
        + '<p class="muted" style="font-size:13px;line-height:1.7">Semua data disimpan di spreadsheet <b>'+esc(APP.namaSheet)+'</b>. '
        + 'Tab <b>INSIDEN</b>, <b>DO</b>, <b>PELANGGARAN</b> isinya data mentah, tab <b>MASTER</b> isinya daftar pilihan dropdown.</p>'
        + '<div style="margin-top:11px"><a class="btn" href="'+esc(APP.urlSheet)+'" target="_blank" style="text-decoration:none;display:inline-block">Buka Spreadsheet</a></div>'
        + '<p class="muted" style="font-size:12px;margin-top:11px">Login sebagai: '+esc(APP.user)+'</p></div>';

      h += '<div class="panel"><h3><span class="dot"></span>Daftar Pilihan (MASTER) <span class="sub">'+jml+' kategori</span></h3>'
        + '<p class="muted" style="font-size:13px;line-height:1.7">Mau nambah perusahaan, lokasi, atau jenis pelanggaran baru? '
        + 'Tulis aja di kolomnya masing-masing di tab MASTER, terus tekan tombol di bawah. Tidak perlu ubah script. '
        + 'Urutan baris di MASTER = urutan baris di tabel rekap.</p>'
        + '<div class="row" style="margin-top:11px"><button class="btn" id="in-sMuat">Muat Ulang Pilihan</button></div>'
        + '<div class="rekap" style="margin-top:14px">'
        + Object.keys(APP.master).map(function(k){
            return '<div class="blok"><div class="bt">'+esc(k)+' · '+APP.master[k].length+'</div>'
                 + '<div style="padding:9px 12px;font-size:12.5px;color:var(--muted);line-height:1.8">'
                 + APP.master[k].map(function(v){ return esc(v); }).join('<br>') + '</div></div>';
          }).join('')
        + '</div></div>';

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
      Object.keys(d.n).forEach(function (id) { var e = akar.querySelector('#' + id); if (!e) return; if (e._pm) PM.atur(e._pm, d.n[id]); else e.value = d.n[id]; });
      if (v === 'vAwal') { LAPAWAL.kondisi = d.kondisi; renderAwal(); } else { var j = FORMV[v], pv = $(idFld(j, 'Foto') + '_pv'); FOTO[j] = d.foto || ''; if (pv && d.foto) pv.innerHTML = '<a href="' + esc(d.foto) + '" target="_blank">Foto terunggah, buka</a>'; hitungSect(j); }
      var i = document.createElement('div'); i.className = 'ksnInfo kuning inDraf'; i.textContent = 'Isian yang belum disimpan dikembalikan. Tekan ' + (v === 'vAwal' ? 'Kosongkan form' : EDIT[FORMV[v]] ? 'Batal Edit' : 'Kosongkan') + ' untuk membuang.'; $(v).insertBefore(i, $(v).firstChild);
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
      pastikanTersimpan(function () { $('mdl').innerHTML = '<h4>Laporan tersimpan</h4><p>Teks laporan siap dikirim ke grup WA.</p><div class="act"><button class="btn ghost" id="in-mNo">Nanti</button><button class="btn wa" id="in-mYa">Buka WhatsApp</button></div>'; $('ov').classList.add('on'); $('mNo').onclick = tutupModal; $('mYa').onclick = function () { tutupModal(); bukaWa(); }; });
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
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
      if (a === 'kembali') kembali(); else if (a === 'web') { catatSekarang(); CTX.lengkap(alamat()); } else if (a === 'ulang') segar();
    });
    function segar() {
      if (!DATA_SIAP) { mulai(); return; } catatSekarang(); var v = MENU[KINI].id;
      if (v === 'vData') ambilData(); else if (v === 'vAnalisa') ambilAnalisa(); else if (v in FORMV || v === 'vSetting') gs().withSuccessHandler(function (m) { APP.master = m; if (MENU[KINI].id === 'vSetting') gambarSetting(); toast('Daftar pilihan diperbarui'); }).withFailureHandler(function (e) { toast(e.message, true); }).bacaMaster(); else MENU[KINI].fn();
    }
    var DATA_SIAP = false;
    function mulai() {
      $('vDash').classList.add('on'); $('vDash').innerHTML = window.WHL_RASA && window.WHL_RASA.kerangka ? window.WHL_RASA.kerangka('daftar') : '<div class="load"><span class="spin"></span>Memuat...</div>';
      gs().withSuccessHandler(function (r) {
        APP.master = r.master; APP.bucket = r.bucket; APP.urlSheet = r.urlSheet; APP.namaSheet = r.namaSheet; APP.user = r.user; APP.saranFaktor = r.saranFaktor || {}; APP.siap = DATA_SIAP = true; gambarNav(); PM.muat();
        var i = MENU.map(function (m) { return m.id; }).indexOf(KE); buka(i < 0 ? 0 : i);
      }).withFailureHandler(function (e) {
        $('vDash').innerHTML = '<div class="panel inTengah"><b>' + (e.belum ? 'Versi App belum tersedia' : 'Belum bisa dimuat') + '</b><span>' + esc(e.message || e) + (e.belum ? ' Sementara pakai halaman web.' : '') + '</span><button class="btn" data-a="' + (e.belum ? 'web' : 'ulang') + '">' + (e.belum ? 'Buka versi web' : 'Coba lagi') + '</button></div>';
      }).initApp();
    }
    db(function (s) { return s.get(akun()); }).then(function (d) { if (d) { Object.keys(d).forEach(function (k) { if (Date.now() - d[k].t < 864e5) DRAF[k] = d[k]; }); } }, diam).then(function () { if (hidup()) mulai(); });
    return {
      catat: catatSekarang,
      mundur: function () { /* true = sudah ditangani di dalam layar */
        if ($('ov').classList.contains('on')) { var s = $('pSimpan'); if (s && s.disabled) toast('Sedang menyimpan. Tunggu sebentar.'); else tutupModal(); return true; }
        if (LAPAWAL.sibuk || akar.querySelector('.fbar .btn:disabled') || Object.keys(NAIK).length) { toast('Sedang mengirim. Tunggu sebentar.'); return true; }
        if (DATA_SIAP && KINI > 0) { buka(0); return true; } return false;
      }
    };
  }
  function gaya() { if (document.getElementById('insGaya')) return; var s = document.createElement('style'); s.id = 'insGaya'; s.textContent = '.inLapis{--txt:var(--teks);--muted:var(--redup);--line:var(--garis);--accent:var(--tBiru);--green:var(--tHijau);--amber:var(--tKuning);--red:var(--tMerah);--cyan:var(--tBiru);--purple:var(--aksen);--gray:var(--samar);--lmMr:color-mix(in srgb,var(--merah) 14%,transparent);--lmAm:color-mix(in srgb,var(--kuning) 16%,transparent);--lmHj:color-mix(in srgb,var(--hijau) 16%,transparent);font-size:15px;line-height:1.45;font-variant-numeric:tabular-nums}'
    + '.inLapis .ksnKp .sp{flex:1}'
    + '.inLapis .ksnIsi{box-sizing:border-box;padding-bottom:calc(40px + env(safe-area-inset-bottom))}'
    + '@media (min-width:700px){.inLapis .ksnIsi{max-width:1120px}}'
    + '.inLapis button,.inLapis input,.inLapis select,.inLapis textarea{font-family:inherit;touch-action:manipulation;box-sizing:border-box}'
    + '.inLapis h3,.inLapis h4,.inLapis p{margin:0}'
    + '.inLapis .inTabs{position:sticky;top:-14px;z-index:30;display:flex;gap:6px;overflow-x:auto;margin:-14px -14px 8px;padding:12px 14px 8px;background:var(--bg);scrollbar-width:none}'
    + '.inLapis .inTabs:empty{display:none}.inLapis .inTabs::-webkit-scrollbar{display:none}'
    + '.inLapis .inTabs button{flex:none;min-height:44px;padding:0 15px;border-radius:999px;border:1px solid var(--garis);background:var(--panel);color:var(--teks);font-weight:800;font-size:14px;white-space:nowrap}'
    + '.inLapis .inTabs button.on{background:var(--kpl);border-color:var(--kpl);color:#fff}'
    + '.inLapis .view{display:none}.inLapis .view.on{display:block}'
    + '.inLapis .panel{background:var(--panel);border-radius:20px;box-shadow:var(--bayang);padding:16px;margin-bottom:12px}'
    + '.inLapis .panel>h3{font-size:17px;font-weight:900;margin-bottom:12px;display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px}'
    + '.inLapis .panel>h3 .sub{font-size:13px;font-weight:600;color:var(--redup);flex-basis:100%}.inLapis .dot{display:none}'
    + '.inLapis .inTengah{text-align:center;padding:30px 18px}.inLapis .inTengah b{display:block;font-size:20px;font-weight:900;margin-bottom:6px}.inLapis .inTengah span{display:block;color:var(--redup);font-weight:600;margin-bottom:14px}.inLapis .inTengah .btn{width:100%}'
    + '.inLapis .cards{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}'
    + '@media (min-width:700px){.inLapis .cards{grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}}'
    + '.inLapis .card{background:var(--panel);border-radius:18px;box-shadow:var(--bayang);padding:13px 14px;min-width:0}'
    + '.inLapis .card .lbl{font-size:13px;font-weight:700;color:var(--redup)}.inLapis .card .val{font-size:26px;font-weight:900;line-height:1.15;margin-top:2px}.inLapis .inUnit{font-size:12.5px;font-weight:600;color:var(--redup)}.inLapis .card .ic{display:none}'
    + '.inLapis .card.r .val{color:var(--red)}.inLapis .card.a .val{color:var(--amber)}.inLapis .card.g .val{color:var(--green)}.inLapis .card.b .val,.inLapis .card.c .val,.inLapis .card.p .val{color:var(--teks)}'
    + '.inLapis label{display:block;font-weight:800;font-size:14px;margin-bottom:6px;color:var(--teks)}.inLapis label .muted{font-weight:600;font-size:13px}.inLapis .req{color:var(--red);font-size:12.5px}'
    + '.inLapis input:not([type=checkbox]),.inLapis select,.inLapis textarea{width:100%;min-width:0;min-height:48px;padding:0 13px;border:1px solid var(--garis);border-radius:14px;background:var(--isian);color:var(--teks);font-size:16px;font-weight:600}'
    + '.inLapis textarea{min-height:92px;padding:11px 13px;line-height:1.5;resize:vertical}.inLapis input[type=file]{padding:12px 10px;font-size:14px}'
    + '.inLapis input::placeholder,.inLapis textarea::placeholder{font-weight:500;color:var(--redup);opacity:.8;text-transform:none}'
    + '.inLapis input:focus-visible,.inLapis select:focus-visible,.inLapis textarea:focus-visible,.inLapis button:focus-visible{outline:2px solid var(--aksen);outline-offset:1px}'
    + '.inLapis .grid{display:grid;gap:14px}@media (min-width:700px){.inLapis .grid{grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}.inLapis .fld.wide{grid-column:1/-1}}'
    + '.inLapis .fld{min-width:0}.inLapis .fld.salah input,.inLapis .fld.salah select,.inLapis .awb.salah input{border-color:var(--merah)}'
    + '.inLapis .sect{border-top:1px solid var(--garis);padding:6px 0 14px}.inLapis .sect.tutup{padding-bottom:6px}'
    + '.inLapis .sect>.st{display:flex;align-items:center;gap:8px;min-height:48px;font-size:15.5px;font-weight:900;cursor:pointer;user-select:none}'
    + '.inLapis .st .sc{margin-left:auto;font-size:12.5px;font-weight:700;color:var(--redup)}.inLapis .st .chev{color:var(--redup);transition:transform .2s}.inLapis .sect.tutup .chev{transform:rotate(-90deg)}.inLapis .sect.tutup>.grid{display:none}'
    + '.inLapis .btn{min-height:48px;padding:0 18px;border-radius:14px;border:1px solid var(--kpl);background:var(--kpl);color:#fff;font-weight:800;font-size:15px;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;cursor:pointer;box-sizing:border-box;text-align:center}'
    + '.inLapis .btn:disabled{opacity:.55}.inLapis .btn.ghost{background:var(--panel2);border-color:var(--garis);color:var(--teks)}.inLapis .btn.red{background:var(--merah);border-color:var(--merah)}.inLapis .btn.green{background:var(--kpl);border-color:var(--kpl)}.inLapis .btn.wa{background:var(--hijau);border-color:var(--hijau)}'
    + '.inLapis .btn.sm{min-height:44px;padding:0 13px;font-size:14px}.inLapis .btn .muted{font-weight:600}'
    + '.inLapis .row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}'
    + '.inLapis .flt{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:end}.inLapis .flt>div{width:auto!important;min-width:0}.inLapis .flt>.fw{grid-column:1/-1}.inLapis .flt .btn{width:100%;padding:0 8px}'
    + '@media (min-width:700px){.inLapis .flt{grid-template-columns:repeat(auto-fit,minmax(130px,1fr))}.inLapis .flt>.fw{grid-column:auto}}'
    + '.inLapis .fbar,.inLapis .awbtn{position:sticky;bottom:0;z-index:20;display:flex;flex-wrap:nowrap;gap:8px;margin:6px -16px -16px;padding:10px 16px 16px;background:var(--panel);border-top:1px solid var(--garis);border-radius:0 0 20px 20px}'
    + '.inLapis .fbar .btn,.inLapis .awbtn .btn{flex:1;min-height:50px;padding:0 8px}.inLapis .fbar .btn:first-child{flex:2}'
    + '.inLapis .awal .awb{margin-bottom:15px;scroll-margin-top:90px}.inLapis .awal .awbtn{margin:14px -16px 0;border-radius:0}.inLapis .awerr{display:none;color:var(--red);font-size:13px;font-weight:700;margin-top:5px}'
    + '@media (min-width:700px){.inLapis .awal{max-width:680px;margin-left:auto;margin-right:auto}}'
    + '.inLapis .awinfo{background:var(--panel2);border-radius:14px;padding:11px 13px;margin:8px 0 14px;font-size:14px;line-height:1.5}.inLapis .awubah{margin-top:6px;color:var(--amber)}'
    + '.inLapis .awhari{flex:none;min-width:72px;text-align:center;font-weight:800;color:var(--amber)}'
    + '.inLapis .awpil{display:flex;gap:8px}.inLapis .awpil button{flex:1;min-height:48px;border-radius:14px;border:1px solid var(--garis);background:var(--panel2);color:var(--teks);font-weight:800;font-size:15px}.inLapis .awpil button.on{background:var(--kpl);border-color:var(--kpl);color:#fff}'
    + '.inLapis .awlipat{background:var(--panel2);border-radius:16px;padding:14px;margin:10px 0 14px}.inLapis .awlipat .awb:last-child{margin-bottom:0}'
    + '.inLapis .awcek{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px}.inLapis .awcek label{display:flex;align-items:center;gap:8px;min-height:44px;margin:0;font-weight:700}.inLapis .awcek input{width:22px;height:22px;accent-color:var(--utama);flex:none}'
    + '.inLapis .awpvj{margin:18px 0 6px;font-weight:800;font-size:14px}.inLapis .wapv{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--panel2);border-radius:14px;padding:13px;font-size:14px;line-height:1.5;max-height:420px;overflow:auto}'
    + '.inLapis #in-aw_unit{text-transform:uppercase}'
    + '.inLapis .tren{display:flex;gap:4px;align-items:flex-end;height:170px}.inLapis .bln{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:5px;height:100%}.inLapis .inStack{flex:1;width:100%;display:flex;gap:2px;align-items:flex-end;justify-content:center}.inLapis .inStack i{flex:1;max-width:9px;border-radius:3px 3px 0 0;min-height:2px}.inLapis .bln .nm{font-size:11.5px;font-weight:700;color:var(--redup)}'
    + '.inLapis .lgd{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:10px;font-size:13px;font-weight:600;color:var(--redup)}.inLapis .lgd b{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}'
    + '.inLapis .rekap{display:grid;gap:12px}@media (min-width:700px){.inLapis .rekap{grid-template-columns:repeat(auto-fit,minmax(330px,1fr))}}.inLapis .rekap>.panel{margin:0}.inLapis .rekap{margin-bottom:12px}'
    + '.inLapis .hbar{display:flex;align-items:center;gap:10px;min-height:30px;font-size:14px}.inLapis .hbar .nm{width:42%;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.inLapis .hbar .tr{flex:1;height:10px;border-radius:6px;background:var(--track);overflow:hidden}.inLapis .hbar .tr i{display:block;height:100%;border-radius:6px;background:var(--utama)}.inLapis .hbar .vl{width:34px;text-align:right;font-weight:800}'
    + '.inLapis .hal>.ht{font-size:15px;font-weight:900;margin:16px 4px 8px}'
    + '.inLapis .blok{background:var(--panel);border-radius:18px;box-shadow:var(--bayang);overflow:hidden;min-width:0}.inLapis .blok .bt{padding:13px 14px 8px;font-size:14.5px;font-weight:900}'
    + '.inLapis table{width:100%;border-collapse:collapse;font-size:14px}.inLapis th{padding:8px;font-size:12.5px;font-weight:700;color:var(--redup);text-align:center;white-space:nowrap}.inLapis td{padding:9px 8px;border-top:1px solid var(--garis);text-align:center;overflow-wrap:anywhere}.inLapis th.l,.inLapis td.l{text-align:left}'
    + '.inLapis .blok th:first-child,.inLapis .blok td:first-child{padding-left:14px}.inLapis .blok td.bar{width:24%;padding-right:14px}.inLapis .bw{height:8px;border-radius:5px;background:var(--track);overflow:hidden}.inLapis .bw i{display:block;height:100%;background:var(--utama)}'
    + '.inLapis tr.tot td{font-weight:900;background:var(--panel2)}.inLapis tr.zero td{color:var(--redup)}.inLapis tr.lain td{color:var(--amber)}'
    + '.inLapis .scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}.inLapis .dtab td{white-space:nowrap}.inLapis .dtab td.l{white-space:normal;min-width:120px}'
    + '.inLapis .dkartu{display:none}@media (max-width:899px){.inLapis .dtab{display:none}.inLapis .dkartu{display:grid;gap:10px}}'
    + '.inLapis .dk{background:var(--panel2);border-radius:16px;padding:13px;min-width:0}.inLapis .dk.klik{cursor:pointer}'
    + '.inLapis .dk1{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--redup)}.inLapis .dk2{font-size:16px;font-weight:800;line-height:1.3;margin:6px 0 4px;overflow-wrap:anywhere}.inLapis .dk3{font-size:14px;line-height:1.55;overflow-wrap:anywhere}.inLapis .dkid{font-size:12.5px;color:var(--redup);margin-top:5px}.inLapis .dkb{display:flex;gap:8px;margin-top:10px}.inLapis .dkb .btn{flex:1;min-height:44px;padding:0 8px;font-size:14px;background:var(--panel)}'
    + '.inLapis .inPill{display:inline-block;padding:3px 10px;border-radius:99px;font-size:12.5px;font-weight:800;white-space:nowrap}.inLapis .inPill.open{background:var(--lmMr);color:var(--red)}.inLapis .inPill.prog{background:var(--lmAm);color:var(--amber)}.inLapis .inPill.close{background:var(--lmHj);color:var(--green)}.inLapis .inPill.late{background:var(--merah);color:#fff}'
    + '.inLapis .muted{color:var(--redup)}.inLapis a{color:var(--tBiru);font-weight:800}.inLapis a.btn{color:#fff;display:inline-flex!important}'
    + '.inLapis .load{text-align:center;color:var(--redup);padding:34px 10px}.inLapis .spin{display:inline-block;width:15px;height:15px;border:2px solid var(--garis);border-top-color:var(--aksen);border-radius:50%;animation:inP .7s linear infinite;vertical-align:-2px;margin-right:7px}@keyframes inP{to{transform:rotate(360deg)}}'
    + '.inLapis .inKaki{text-align:center}.inLapis .inKaki button{background:none;border:0;color:var(--tBiru);font-weight:800;font-size:14px;min-height:44px;padding:0 12px}'
    + '.inLapis .ov{position:absolute;inset:0;z-index:60;display:none;align-items:flex-end;justify-content:center;background:rgba(4,12,24,.55)}.inLapis .ov.on{display:flex}'
    + '.inLapis .mdl{width:100%;max-width:560px;max-height:90%;overflow:auto;box-sizing:border-box;background:var(--panel);border-radius:24px 24px 0 0;padding:20px 18px 0}.inLapis .mdl h4{font-size:18px;font-weight:900;margin-bottom:6px;overflow-wrap:anywhere}.inLapis .mdl p{white-space:pre-wrap;color:var(--redup);line-height:1.5}'
    + '.inLapis .mdl .act{position:sticky;bottom:0;display:flex;gap:8px;margin:16px -18px 0;padding:12px 18px calc(16px + env(safe-area-inset-bottom));background:var(--panel);border-top:1px solid var(--garis)}.inLapis .mdl .act .btn{flex:1;padding:0 8px}.inLapis .mdl td{font-size:14px}'
    + '@media (min-width:700px){.inLapis .ov{align-items:center}.inLapis .mdl{border-radius:24px}}'
    + '.inLapis .inToast{position:absolute;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,20px);z-index:70;max-width:88%;box-sizing:border-box;padding:12px 18px;border-radius:14px;background:var(--teks);color:var(--bg);font-weight:700;font-size:14px;text-align:center;opacity:0;pointer-events:none;transition:.2s}.inLapis .ov.on~.inToast{bottom:auto;top:calc(84px + env(safe-area-inset-top))}.inLapis .inToast.on{opacity:1;transform:translate(-50%,0)}.inLapis .inToast.err{background:var(--merah);color:#fff}'
    + '@media (prefers-reduced-motion:reduce){.inLapis .spin{animation:none}.inLapis .inToast,.inLapis .chev{transition:none}}'; document.head.appendChild(s); }
  window.WHL_INSAPP = { boleh: boleh, punyaUrl: punyaUrl, buka: bukaLapis, kembali: kembali, lupakan: lupakan };
})();
