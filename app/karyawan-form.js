/* WHL App — FORM DATA KARYAWAN LENGKAP (form-karyawan-lengkap-13des, Hesti 13 Des 2026). WHL_KFORM. Pengganti Google Form pendataan karyawan.
 * Isian & tombol lama tetap dibuat karyawan.js; berkas ini menyusunnya jadi 6 bagian yang bisa dilipat, menambah isian Google Form yang belum ada,
 * menandai yang masih kosong, dan menyimpan draf di SERVER (tab privat, milik pengisinya). Data pribadi tidak ditulis ke HP.
 * Simpan orang yang sudah ada: hanya isian yang berubah yang dikirim, bersama nilai waktu form dibuka. Kolom yang sama diubah orang lain = ditanyakan, tidak ditimpa.
 * Dipanggil karyawan.js: susun (sesudah layar digambar), rapi (cek sebelum kirim), sebelum (tepat sebelum & sesudah kirim), lupakan (Keluar), keluar (kembali dari form), detail (layar detail).
 * Tidak tergantung site. Server lama (OPSI.formLengkap tidak ada) = form lama tampil apa adanya.
 */
(function () {
  'use strict';
  var SEM = 1500, SEKSI = [
    ['ktp', 'KTP & alamat', ['#KTP', 'nama', 'panggilan', 'nikKtp', 'jk', 'tempatLahir', 'tglLahir', 'agama', 'golDarah', 'alamat', 'alamatDom']],
    ['kontak', 'Kontak & darurat', ['hp', 'email', 'darNama', 'darHub', 'darHp', '_ingat']],
    ['keluarga', 'Keluarga, pajak & BPJS', ['#KK', 'noKk', 'ibu', 'kawin', 'pasangan', 'npwp', 'ptkp', '#NPWP', 'jkn', 'kpj']],
    ['sim', 'SIM & Simper', ['#SIM', 'noSim', 'golSim', 'simBerlaku', 'kop', 'kopBerlaku', 'noSimper', '#SIMPER']],
    ['kerja', 'Penempatan & rekening', ['jabatan', 'tglMasuk', 'lokasi', 'hrId', 'lambung', 'vendor', '_bank', 'noRek', 'namaRek', 'catatan']],
    ['foto', 'Foto & ijazah', ['#WAJAH', '#IJAZAH', '#TRANSKRIP']]
  ];
  var LEBAR = { nama: 1, nikKtp: 1, noKk: 1, lokasi: 1, alamat: 1, alamatDom: 1, email: 1, catatan: 1, _ingat: 1, pasangan: 1, hrId: 1, vendor: 1, noRek: 1, namaRek: 1 };
  var LBL = { nama: 'Nama lengkap (sesuai KTP)', panggilan: 'Nama panggilan', hp: 'No HP', tglMasuk: 'Tanggal masuk', hrId: 'Employee ID HR', kop: 'No KOP / Kimper', noRek: 'No rekening BCA (10 angka)', vendor: 'Driver vendor?' };
  var DOK = { NPWP: ['Foto NPWP', 'kalau punya'], SIMPER: ['Foto Simper', 'depan, tulisan terbaca'], IJAZAH: ['Foto ijazah terakhir', ''], TRANSKRIP: ['Foto transkrip nilai', 'kalau ada'] };
  var FOTO_K = { KTP: 'ktp', SIM: 'sim', KK: 'kk', WAJAH: 'id', NPWP: 'npwp', IJAZAH: 'ijazah', TRANSKRIP: 'transkrip', SIMPER: 'simper' };
  var LOKASI = [['HO', 'HO'], ['Site Lahat', 'Servo (Site Lahat)'], ['Site Bayung', 'Muratara (Site Bayung)']], PTKP = ['TK0', 'TK1', 'TK2', 'TK3', 'K0', 'K1', 'K2', 'K3'];
  var KAWIN = [['BELUM KAWIN', 'Single'], ['KAWIN', 'Menikah'], ['DUDA / JANDA', 'Duda / Janda']];
  var TAMBAH = ['alamatDom', 'pasangan', 'npwp', 'ptkp', 'lokasi', 'noSimper'], BPJS = ['jkn', 'kpj'], DRV = ['ibu', 'noKk'];
  var X = null, jam = 0;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function teks(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function angka(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
  function sama(a, b) { return teks(a).toUpperCase() === teks(b).toUpperCase(); }
  function acak() { var s = '', i, a; try { a = new Uint8Array(12); window.crypto.getRandomValues(a); for (i = 0; i < 12; i++) s += ('0' + a[i].toString(16)).slice(-2); } catch (e) { s = (Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).slice(0, 24); } return s; }
  function driver(f) { return f.mode === 'driver'; }
  /* Perusahaan menurut daftar (DATA KIMPER), dipakai kalau kolom Vendor orang itu masih kosong. */
  function ptDaftar(f) { var D = X && X.c.daftar && X.c.daftar(), p = D && D.orang && f.id ? D.orang.filter(function (q) { return q.id === f.id; })[0] : null, v = p && !teks(f.isi.vendor) ? teks(p.perusahaan) : ''; return /^(PT)?(WHL)?$/.test(v.toUpperCase().replace(/[^A-Z0-9]/g, '')) ? '' : v; }
  function drv(f) { return driver(f) || f.jenis === 'DRIVER'; }
  /* Jawabannya sudah pasti, jadi tidak ditanyakan. Datanya tidak diubah. Bank selalu BCA; staf selalu karyawan WHL. */
  /* fix-foto-kk-14des (Reza): bagian Keluarga, pajak & BPJS, alamat domisili, ijazah, dan transkrip tidak diminta dari driver. Tidak tampil, tidak dihitung, tidak dikirim, jadi yang sudah tersimpan tetap utuh. */
  var LEPAS = /^(#KK|noKk|ibu|kawin|pasangan|npwp|ptkp|#NPWP|jkn|kpj|alamatDom|#IJAZAH|#TRANSKRIP)$/;
  function lepas(f, k) { return drv(f) && LEPAS.test(k); }
  function tampilS(S, f) { return !!S && S[2].some(function (k) { return !sembunyi(f, k); }); }
  function sembunyi(f, k) { return k === '_bank' || lepas(f, k) || (k === 'vendor' && !drv(f)) || (REK.test(k) && !whl(f)); } /* vendor-tanpa-rekening-14des */
  function whl(f) { return !ptDaftar(f) && /^(PT)?(WHL)?$/.test(String(f.isi.vendor || '').toUpperCase().replace(/[^A-Z0-9]/g, '')); }
  var REK = /^(noRek|namaRek)$/; /* vendor-tanpa-rekening-14des: perusahaan bukan PT WHL = tanpa rekening; yang tersimpan tidak disentuh */
  function judul(S, f) { return S[0] === 'kerja' && !whl(f) ? 'Penempatan' : S[0] === 'foto' && drv(f) ? 'Foto wajah' : S[1]; }
  function orang(f) { return f.id || (driver(f) ? 'BARU-DRIVER' : 'BARU'); }
  function cari(L, v) { var k = teks(v).toUpperCase(); return (L.filter(function (x) { return x[0].toUpperCase() === k || (k === 'MENIKAH' && x[0] === 'KAWIN') || (k === 'SINGLE' && x[0] === 'BELUM KAWIN') || (/^CERAI|^DUDA|^JANDA/.test(k) && x[0] === 'DUDA / JANDA'); })[0] || [])[0]; }

  function gaya() {
    if (document.getElementById('kfGaya')) return; var s = document.createElement('style'); s.id = 'kfGaya';
    s.textContent = '.kfMaju{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:12px 14px;margin:0 0 10px;box-shadow:var(--bayang)}.kfMaju b{font-size:15px}.kfMaju small{display:block;font-size:12.5px;color:var(--redup);margin-top:5px;line-height:1.45}'
      + '.kfBar{height:8px;border-radius:8px;background:var(--panel2);overflow:hidden;margin-top:8px}.kfBar i{display:block;height:100%;border-radius:8px;background:var(--hijau)}'
      + '.kfSek{background:var(--panel);border:1px solid var(--garis);border-radius:18px;margin:0 0 10px;box-shadow:var(--bayang);overflow:hidden}'
      + '.kbF .kfKp{display:flex;align-items:center;gap:10px;width:100%;min-height:58px;padding:10px 14px;margin:0;text-align:left;background:none;border:0;box-shadow:none;border-radius:0;color:var(--teks);font-size:16px;font-weight:900}'
      + '.kfKp span{flex:1;min-width:0}.kfKp em{flex:none;font-style:normal;font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px;background:rgba(245,158,11,.16);color:var(--tKuning)}.kfKp em.ok{background:rgba(31,174,105,.09);color:var(--tHijau)}.kfSek label .wajib,.kfSek h3 .wajib{background:none;color:var(--tMerah)}'
      + '.kfKp i{flex:none;width:10px;height:10px;border-right:2.5px solid var(--redup);border-bottom:2.5px solid var(--redup);transform:rotate(45deg);margin:-5px 3px 0 2px}.kfSek.buka .kfKp i{transform:rotate(-135deg);margin-top:5px}'
      + '.kfIsi{display:none;padding:0 14px 14px}.kfSek.buka .kfIsi{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px;align-items:end}.kfIsi>*{min-width:0}.kfL{grid-column:1/-1}.kfSek .kbUp{box-shadow:none;margin:2px 0 4px;background:var(--panel2);border-color:transparent}.kfSek .kbUp h3{font-size:14.5px}.kfSek .kbUp .kbBtn2{background:var(--panel)}'
      + '.kbF .kfU label{margin-top:11px}.kbF .kfU input,.kbF .kfU select,.kbF .kfU textarea{min-width:0;max-width:100%}.kfU.kf0 .isian{border-color:rgba(217,119,6,.75);border-style:dashed}.kfU .kfK{display:none;font-style:normal;font-size:11px;font-weight:800;color:var(--tKuning);margin-left:6px;white-space:nowrap}.kfU.kf0 .kfK{display:inline}'
      + '.kfD{grid-column:1/-1;display:flex;align-items:center;gap:10px;background:var(--panel2);border-radius:14px;padding:9px 10px;margin-top:10px}.kfD .pv{flex:none;width:52px;height:52px;border-radius:10px;overflow:hidden;background:var(--panel);display:grid;place-items:center;color:var(--samar);font-size:22px;font-weight:700}.kfD .pv img{width:100%;height:100%;object-fit:cover}'
      + '.kfD .tk{flex:1;min-width:0;font-size:14px;font-weight:800;line-height:1.3}.kfD .tk small{display:block;font-size:12px;font-weight:600;color:var(--redup);margin-top:2px}.kfD .tk small.ok{color:var(--tHijau)}.kfD .tk small.mrh{color:var(--tMerah)}.kfD .tk small.ks{color:var(--tKuning)}'
      + '.kbF .kfD label.kfT,.kfT{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:0 11px;margin:0;border-radius:12px;background:var(--panel);border:1px solid var(--garis);color:var(--teks);font-size:13px;font-weight:800}'
      + '.kfSama{grid-column:1/-1;justify-self:start;margin-top:8px}.kfLjt{grid-column:1/-1;margin-top:14px;min-height:46px}.kfDraf{background:var(--tint);border-radius:16px;padding:12px 14px;margin:0 0 10px;font-size:14px;line-height:1.45}.kfDraf div{display:flex;gap:8px;margin-top:9px}.kfDraf button{flex:1}.kfDraf p{margin:7px 0 0}.kfDraf b{overflow-wrap:anywhere}.kfTahan .kfSek,.kfTahan .kfMaju,.kfTahan .kfSt,.kfTahan .kbSimpan{display:none}.kfBtk{border:2px solid var(--tKuning);margin-top:10px}.kfBtk div{flex-wrap:wrap}.kfBtk div button{flex:1 1 140px;min-height:48px;margin:0}'
      + '.kfSt{font-size:12px;color:var(--redup);text-align:center;margin:0 0 6px;min-height:16px}@media(max-width:350px){.kfSek.buka .kfIsi{grid-template-columns:minmax(0,1fr)}.kfD{flex-wrap:wrap}}'
      + '.kryLapis.w3-layar .kfMaju{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);padding:16px 18px;margin:0 0 14px}.kryLapis.w3-layar .kfMaju b{font-size:17px;font-weight:800}.kryLapis.w3-layar .kfMaju small{font-size:13px}.kryLapis.w3-layar .kfBar{height:14px;border-radius:14px;margin-top:10px;background:var(--w3-gr);box-shadow:0 2px 3px rgba(10,30,70,.22) inset}.kryLapis.w3-layar .kfBar i{border-radius:14px;background:linear-gradient(180deg,#39c97c,#12864a);box-shadow:0 1px 0 rgba(255,255,255,.55) inset,0 -3px 0 rgba(0,0,0,.14) inset}.kryLapis.w3-layar .kfSek{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));border:0;border-radius:24px;box-shadow:var(--w3-timbul);margin:0 0 12px;overflow:visible}.kryLapis.w3-layar .kbF .kfKp{min-height:70px;padding:12px 16px;gap:12px;font-size:16px;font-weight:800;border-radius:24px}.kfKp .kbIk{flex:none;width:42px;height:42px;border-radius:15px;display:grid;place-items:center;text-decoration:none;color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 3px 0 var(--w3-u3),0 8px 12px -6px rgba(8,30,70,.5)}.kfKp .kbIk .w3-ik{width:23px;height:23px}.kfSek.lkp .kbIk{background:linear-gradient(180deg,#25b866,#0c8a43);box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 3px 0 #075a2b}.kryLapis.w3-layar .kfKp em{background:#ffe9b8;color:#7a4700;padding:5px 10px}.kryLapis.w3-layar .kfKp em.ok{background:#c9f2d9;color:#065c2b}.kryLapis.w3-layar .kfIsi{padding:0 16px 18px}.kryLapis.w3-layar .kfSek .kbUp{box-shadow:none;background:var(--w3-bg);border-radius:20px;padding:14px}.kryLapis.w3-layar .kfSek .kbUp .kbBtn2{background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2))}.kryLapis.w3-layar .kfU.kf0 .isian{border:1.5px dashed #c47a10}.kryLapis.w3-layar .kfD{background:var(--w3-bg);border-radius:20px;padding:12px}.kryLapis.w3-layar .kfD .pv{width:60px;height:60px;border-radius:15px;box-shadow:var(--w3-timbul)}.kryLapis.w3-layar .kfT,.kryLapis.w3-layar .kbF .kfD label.kfT{border:0;min-height:46px;border-radius:15px;font-size:13.5px;margin:0;color:var(--w3-tk);background:linear-gradient(180deg,var(--w3-kr),var(--w3-kr2));box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kryLapis.w3-layar .kfT:active{transform:translateY(2px)}.kryLapis.w3-layar .kfLjt{min-height:52px;border-radius:18px}.kryLapis.w3-layar .kfDraf{border:0;border-radius:22px;padding:16px 18px;margin:0 0 14px;background:#dfeaff;color:#12305f}html[data-site="MTB"] .kryLapis.w3-layar .kfDraf{background:#ffe6e2;color:#5f1512}.kryLapis.w3-layar .kfBtk{background:#fff0cc;color:#5c3600;box-shadow:0 0 0 2px #e8a224 inset}html[data-site="MTB"] .kryLapis.w3-layar .kfBtk{background:#fff0cc;color:#5c3600}.kryLapis.w3-layar .kfSt{font-size:12.5px}'; /* gaya-a-d2-karyawan-15des */
    document.head.appendChild(s);
  }

  /* ---------- isian yang dihitung "kosong" ---------- */
  function perlu(f, k) {
    if (/^(panggilan|golDarah|npwp|kop|kopBerlaku|hrId|lambung|catatan|vendor|namaRek|#NPWP|#TRANSKRIP|_ingat|_bank)$/.test(k) || lepas(f, k)) return false;
    if (REK.test(k) && !whl(f)) return false; /* vendor-tanpa-rekening-14des */
    var d = driver(f) || f.jenis === 'DRIVER', v = driver(f) && !whl(f);
    if (k === 'pasangan') return cari(KAWIN, f.isi.kawin) === 'KAWIN';
    if (/^(#SIM|noSim|golSim|simBerlaku)$/.test(k)) return d || !!teks(f.isi.noSim);
    if (/^(noSimper|#SIMPER)$/.test(k)) return d;
    if (k === 'lokasi') return !d;
    if (v && /^(noRek|namaRek|jkn|kpj|#KK|noKk|ibu|ptkp|#IJAZAH|#WAJAH|email|lokasi)$/.test(k)) return false;
    return true;
  }
  function adaFoto(f, j) { var k = FOTO_K[j]; return !!(f.foto[k] || f.prev[j === 'WAJAH' ? 'ID' : j] || (f._kf.foto || {})[k]); }
  function terisi(f, k) { return k.charAt(0) === '#' ? adaFoto(f, k.slice(1)) : !!teks(f.isi[k]); }

  /* ---------- isian tambahan ---------- */
  function pil(k, lbl, L) {
    var f = X.f, v = teks(f.isi[k]), c = cari(L, v);
    return '<label for="kbF_' + k + '">' + esc(lbl) + '</label><select class="isian" id="kbF_' + k + '" data-k="' + k + '"><option value="">— pilih —</option>' + L.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === c ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + (v && !c ? '<option value="' + esc(v) + '" selected>' + esc(v) + '</option>' : '') + '</select>';
  }
  function tambahan(k) {
    var i = X.c.inp, mati = /^(jkn|kpj)$/.test(k) && !X.f._kf.siap;
    if (k === 'alamatDom') return i(k, 'Alamat domisili (kos / kontrakan)', { panjang: true, max: 300 });
    if (k === 'kawin') return pil(k, 'Status pernikahan', KAWIN);
    if (k === 'ptkp') return pil(k, 'Status PTKP', PTKP.map(function (x) { return [x, x]; }));
    if (k === 'lokasi') return pil(k, 'Penempatan', LOKASI);
    if (k === 'agama') return i(k, 'Agama', { pilih: ['ISLAM', 'KRISTEN', 'KATOLIK', 'HINDU', 'BUDDHA', 'KONGHUCU'] });
    if (k === 'golDarah') return i(k, 'Golongan darah', { pilih: ['A', 'B', 'AB', 'O'] });
    if (k === 'pasangan') return i(k, 'Nama suami / istri (kalau menikah)', { max: 60 });
    if (k === 'npwp') return i(k, 'No NPWP (kalau punya)', { tipe: 'text', num: true, max: 24 });
    if (k === 'noSimper') return i(k, 'No Simper', { max: 40 });
    if (k === 'ibu') return i(k, 'Nama ibu kandung', { max: 60 });
    if (k === 'noKk') return i(k, 'No KK (16 angka)', { tipe: 'text', num: true, max: 16 });
    if (k === 'jkn') return i(k, 'No BPJS Kesehatan', { tipe: 'text', num: true, max: 18, dis: mati });
    if (k === 'kpj') return i(k, 'No BPJS Ketenagakerjaan', { tipe: 'text', num: true, max: 18, dis: mati });
    return '';
  }
  function dok(j) {
    var D = DOK[j] || ['Foto Kartu Keluarga', 'No KK terbaca otomatis'];
    return '<div class="kbUp"><h3>' + esc(D[0]) + '</h3>' + (D[1] ? '<div class="kc">' + esc(D[1]) + '</div>' : '') + X.c.foto(j) + '</div>'; /* fix-foto-kk-14des */
  }

  /* ---------- susun ulang form buatan karyawan.js ---------- */
  function pungut(akar) {
    var U = {}, atas = [], bawah = [], datar = [];
    (function rata(el) { Array.prototype.slice.call(el.childNodes).forEach(function (n) { if (n.nodeType === 1 && n.classList.contains('dua')) Array.prototype.forEach.call(n.children, rata); else if (n.nodeType === 1) datar.push(n); }); })(akar);
    for (var i = 0; i < datar.length; i++) {
      var n = datar[i], fk = n.tagName === 'LABEL' && /^kbF_/.test(n.htmlFor || '') ? n.htmlFor.slice(4) : '', up = n.classList.contains('kbUp') && n.querySelector('[data-f]');
      if (fk) { U[fk] = [n, datar[++i]]; if (datar[i + 1] && datar[i + 1].tagName === 'DATALIST') U[fk].push(datar[++i]); }
      else if (up) { U['#' + (up.getAttribute('data-f') === 'ID' ? 'WAJAH' : up.getAttribute('data-f'))] = [n]; }
      else if (n.id === 'kbDarIngat') U._ingat = [n];
      else if (n.tagName === 'LABEL' && !n.className && datar[i + 1] && datar[i + 1].getAttribute('aria-readonly')) U._bank = [n, datar[++i]];
      else if (n.classList.contains('kbH2')) continue;
      else if (n.classList.contains('kbSimpan') || n.classList.contains('kbGalat') || n.classList.contains('kbCent')) bawah.push(n);
      else atas.push(n);
    }
    return { U: U, atas: atas, bawah: bawah };
  }
  function bungkus(k, isi, f) {
    var d = document.createElement('div'), ft = k.charAt(0) === '#'; d.className = ft ? 'kfL' : 'kfU' + (LEBAR[k] ? ' kfL' : ''); d.setAttribute('data-kfk', k);
    if (typeof isi === 'string') d.innerHTML = isi; else isi.forEach(function (n) { d.appendChild(n); });
    if (!ft && k.charAt(0) !== '_') { var l = d.querySelector('label'); if (l) { var lb = f.mode === 'baru' && { hrId: 'Employee ID HR (otomatis kalau kosong)', namaRek: 'Nama pemilik rekening (kosong = nama karyawan)' }[k] || LBL[k]; if (lb && l.firstChild && l.firstChild.nodeType === 3) l.firstChild.nodeValue = lb + (l.firstChild.nextSibling ? ' ' : ''); var e = document.createElement('em'); e.className = 'kfK'; e.textContent = 'kosong'; l.appendChild(e); } }
    if (ft && typeof isi !== 'string') { var h = d.querySelector('h3'); if (h && h.firstChild.nodeType === 3) h.firstChild.nodeValue = h.firstChild.nodeValue.replace(/^\d+\.\s*/, ''); }
    return d;
  }
  /* Driver: bawaannya WHL. Pilihan lain hanya vendor / subcon. Nilai yang tersimpan tidak berubah kecuali dipilih ulang. */
  function pilihVendor(s, f) {
    if (!s || s.tagName !== 'SELECT') return; var v = teks(f.isi.vendor), w = whl(f), lain = ptDaftar(f), o0 = s.options[0];
    Array.prototype.slice.call(s.options).forEach(function (o) { if (o.value && /^(PT)?WHL$/.test(o.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))) s.removeChild(o); });
    if (o0 && !o0.value) s.removeChild(o0);
    var a = document.createElement('option'); a.value = w && v ? v : 'PT.WHL'; a.textContent = 'Bukan, driver WHL'; s.insertBefore(a, s.firstChild);
    if (lain) { var b = document.createElement('option'); b.value = ''; b.textContent = lain + ' (dari DATA KIMPER)'; s.insertBefore(b, a); }
    s.value = w ? a.value : v;
  }
  function susun(el, f, c) {
    if (!el || !f) return; var O = c.opsi();
    if (!O) { if (!f._kfT) f._kfT = setInterval(function () { if (c.form() === f && !c.opsi()) return; clearInterval(f._kfT); f._kfT = 0; if (c.form() === f && !f._kf && !f.kirim) c.lapis(); }, SEM); return; } /* server lambat: ditunggu terus selama form terbuka */
    var akar = el.querySelector('.kbF'); if (!O.formLengkap || !akar) return;
    gaya(); X = { el: el, f: f, c: c };
    if (!f._kf) mulai(f, c);
    var P = pungut(akar), sudah = {}; while (akar.firstChild) akar.removeChild(akar.firstChild);
    P.atas.forEach(function (n) { akar.appendChild(n); });
    var m = document.createElement('div'); m.className = 'kfMaju'; akar.appendChild(m);
    akar.classList.toggle('kfTahan', !!f._kf.draf); /* draf harus dijawab dulu, supaya tidak tertukar dengan ketikan orang lain */
    if (f._kf.draf) { var q = document.createElement('div'), dr = f._kf.draf, jd = jumlahDraf(dr); q.className = 'kfDraf'; q.innerHTML = '<b>Ada isian yang belum disimpan' + (!f.id && dr.isi.nama ? ': ' + esc(dr.isi.nama) : '') + '</b><br>Terakhir diketik ' + esc(dr.waktu) + ', ' + jd + ' isian.' + (dr.lewat.length ? '<p><b>Tidak dipakai, karena datanya sudah diubah' + (dr.oleh ? ' ' + esc(dr.oleh) : ' orang lain') + ' sesudah itu:</b> ' + esc(dr.lewat.join(', ')) + '</p>' : '') + (dr.wajah ? '<p>Foto wajah perlu diambil ulang.</p>' : '') + '<div><button type="button" class="tUtama" data-kf="pakaiDraf" style="margin:0;min-height:46px">Lanjutkan</button><button type="button" class="kbBtn2" data-kf="buangDraf">Buang</button></div>'; akar.appendChild(q); }
    SEKSI.forEach(function (S, i) {
      S[2].forEach(function (k) { sudah[k] = 1; }); if (!tampilS(S, f)) return; var lanjut = SEKSI.slice(i + 1).filter(function (z) { return tampilS(z, f); })[0];
      var s = document.createElement('div'), isi; s.className = 'kfSek' + (f._kf.buka === S[0] ? ' buka' : ''); s.setAttribute('data-kfs', S[0]);
      s.innerHTML = '<button type="button" class="kfKp" data-kf="sek:' + S[0] + '" aria-expanded="' + (f._kf.buka === S[0]) + '">' + (window.WHL_3D ? '<u class="kbIk">' + window.WHL_3D.ikon({ ktp: 'kartuN', kontak: 'hp', keluarga: 'orang', sim: 'truk', kerja: 'helm', foto: 'foto' }[S[0]]) + '</u>' : '') + '<span>' + esc(judul(S, f)) + '</span><em></em><i></i></button><div class="kfIsi"></div>'; isi = s.lastChild;
      S[2].forEach(function (k) {
        sudah[k] = 1; var j = k.slice(1); if (sembunyi(f, k)) return;
        if (k === 'vendor' && P.U.vendor) pilihVendor(P.U.vendor[1], f);
        if (P.U[k]) isi.appendChild(bungkus(k, P.U[k], f));
        else if (k.charAt(0) === '#' && k !== '#WAJAH' && k !== '#KTP' && k !== '#SIM') { var d = document.createElement('div'); d.className = 'kfL'; d.setAttribute('data-kfk', k); d.innerHTML = dok(j); isi.appendChild(d); }
        else { var t = tambahan(k); if (t) isi.appendChild(bungkus(k, t, f)); }
        if (k === 'alamatDom') { var b = document.createElement('button'); b.type = 'button'; b.className = 'kfT kfSama'; b.setAttribute('data-kf', 'sama'); b.textContent = 'Samakan dengan alamat KTP'; isi.appendChild(b); }
      });
      if (S[0] === 'kerja') Object.keys(P.U).forEach(function (k) { if (!sudah[k] && !SEKSI.some(function (z) { return z[2].indexOf(k) >= 0; })) isi.appendChild(bungkus(k, P.U[k], f)); }); /* isian dari paket lain tidak hilang */
      if (lanjut) { var lj = document.createElement('button'); lj.type = 'button'; lj.className = 'kbBtn2 kfLjt'; lj.setAttribute('data-kf', 'sek:' + lanjut[0]); lj.textContent = 'Lanjut: ' + judul(lanjut, f); isi.appendChild(lj); }
      akar.appendChild(s);
    });
    var st = document.createElement('div'); st.className = 'kfSt'; st.id = 'kfSt'; st.textContent = f._kf.ket || ''; akar.appendChild(st);
    if (f._kf.bentrok) { var kb = akar.appendChild(kotakBentrok(f)); if (!f._kf.bentrok.lihat) { f._kf.bentrok.lihat = true; setTimeout(function () { if (kb.isConnected) kb.scrollIntoView({ block: 'center' }); }, 60); } }
    P.bawah.forEach(function (n) { if (f._kf.bentrok && (n.classList.contains('kbGalat') || n.classList.contains('kbSimpan'))) return; akar.appendChild(n); });
    segar();
    if (!el._kf) { el._kf = true; el.addEventListener('click', klik); el.addEventListener('input', ketik); el.addEventListener('change', ketik); }
    var nf = Object.keys(f.foto).map(function (k) { return k + f.foto[k]; }).join(); if (f._kf.nf !== undefined && f._kf.nf !== nf) tunda(800); f._kf.nf = nf;
  }
  function segar() {
    if (!X) return; var f = X.f, n = 0, isi = 0;
    SEKSI.forEach(function (S) {
      var s = X.el.querySelector('[data-kfs="' + S[0] + '"]'), kos = 0; if (!s) return;
      S[2].forEach(function (k) { var u = s.querySelector('[data-kfk="' + k + '"]'); if (!u) return; var p = perlu(f, k), t = terisi(f, k); if (p) { n++; if (t) isi++; else kos++; } if (u.classList.contains('kfU')) u.classList.toggle('kf0', p && !t); if (k === 'pasangan') u.style.display = p || t ? '' : 'none'; });
      var e = s.querySelector('.kfKp em'); e.textContent = kos ? kos + ' kosong' : 'Lengkap'; e.className = kos ? '' : 'ok'; s.classList.toggle('lkp', !kos);
    });
    var m = X.el.querySelector('.kfMaju'); if (m) m.innerHTML = '<b>' + isi + ' dari ' + n + ' isian terisi</b><div class="kfBar"><i style="width:' + Math.round(100 * isi / (n || 1)) + '%"></i></div><small>' + janji(f) + ' Isian bergaris putus-putus masih kosong.</small>';
  }

  function janji(f) {
    if (driver(f)) return f.id ? 'Boleh disimpan walau belum lengkap.' : 'Wajib: nama, NIK KTP, tanggal lahir, tanggal masuk, No SIM, SIM berlaku, dan foto wajah. Sisanya boleh menyusul.';
    if (!whl(f)) return f.id ? 'Boleh disimpan walau belum lengkap.' : 'Wajib: nama, jabatan, No HP, dan tanggal masuk. Sisanya boleh menyusul.'; /* vendor-tanpa-rekening-14des */
    return f.id ? 'Yang wajib hanya No rekening BCA, sisanya boleh menyusul.' : 'Wajib: nama, jabatan, No HP, tanggal masuk, dan No rekening BCA. Sisanya boleh menyusul.';
  }
  function kotakBentrok(f) {
    var B = f._kf.bentrok, d = document.createElement('div'); d.className = 'kfDraf kfBtk'; d.id = 'kfBentrok'; d.setAttribute('role', 'alert');
    d.innerHTML = '<b>Belum disimpan. Data ini sudah diubah' + (B.oleh ? ' ' + esc(B.oleh) : ' orang lain') + (B.waktu ? ' (' + esc(B.waktu) + ')' : '') + '</b>' + B.bentrok.map(function (x) {
      var ft = x.k.indexOf('foto:') === 0, s = X.el.querySelector('#kbF_' + x.k), v = ft ? 'foto yang baru kamu ambil' : teks(f.isi[x.k]); if (!ft && s && s.tagName === 'SELECT' && s.selectedIndex >= 0) v = teks(s.options[s.selectedIndex].text);
      return '<p>' + esc(x.label) + '<br>Sekarang: <b>' + esc(ft ? 'sudah ada foto baru' : x.kini || '(kosong)') + '</b><br>Isianmu: <b>' + esc(v || '(kosong)') + '</b></p>'; }).join('')
      + '<div><button type="button" class="tUtama" data-kf="pakaiBaru">Pakai yang sekarang</button><button type="button" class="kbBtn2" data-kf="pakaiSaya">Pakai isian saya</button></div>';
    return d;
  }

  /* ---------- buka: BPJS + draf dari server ---------- */
  function kirim(f, d) { return X.c.panggil(driver(f) ? 'pusatKbDriverSimpan' : 'pusatKbSimpan', [d], 40000); }
  function mulai(f, c) {
    var U = f.id ? c.orang() : null, K = f._kf = { asal: {}, foto: {}, buka: 'ktp', siap: !f.id, draf: null, ket: '', kode: acak(), lama: {}, tanda: null, bentrok: null, selesai: false };
    TAMBAH.concat(driver(f) ? DRV : []).forEach(function (k) { f.isi[k] = (U && U.o && U.o[k]) || ''; });
    if (U && U.foto) Object.keys(FOTO_K).forEach(function (j) { if (U.foto[FOTO_K[j]] === 'ada') K.foto[FOTO_K[j]] = true; });
    BPJS.forEach(function (k) { f.isi[k] = ''; });
    Object.keys(f.isi).forEach(function (k) { K.asal[k] = teks(f.isi[k]); K.lama[k] = U && U.o && U.o[k] !== undefined ? teks(U.o[k]) : K.asal[k]; }); /* asal = isi form waktu dibuka; lama = nilai di server waktu itu */
    if (!f.id && f.dari && f.dari.lokasi) f.isi.lokasi = f.dari.lokasi; /* dokumen-ol-22des: penempatan dari Offering Letter, dihitung sebagai isian baru */
    if (!f.id && !driver(f)) K.buka = 'ktp';
    else { X.f = f; var b = SEKSI.filter(function (S) { return S[2].some(function (k) { return !BPJS.concat(['_ingat']).some(function (z) { return z === k; }) && perlu(f, k) && !terisi(f, k); }); })[0]; K.buka = b ? b[0] : 'ktp'; }
    kirim(f, { kfl: 'buka', orang: orang(f) }).then(function (h) {
      if (c.form() !== f || !h || !h.ok) return;
      if (!h.bpjsGalat) { BPJS.forEach(function (k) { K.asal[k] = K.lama[k] = f.isi[k] = h[k] || ''; }); K.siap = true; }
      K.tanda = h.tanda || null; K.draf = h.draf ? saringDraf(f, h) : null; if (K.draf || f.id || !driver(f)) c.lapis(); /* driver-baru-mtb-22des: driver baru tanpa draf = tidak ada yang berubah, jangan memutus ketikan */
    }, function () { /* BPJS tetap terkunci, sisanya bisa disimpan */ });
  }
  /* Isian draf yang datanya sudah berubah di server sesudah draf itu diketik TIDAK dipakai; yang sudah sama dibuang. */
  function saringDraf(f, h) {
    var d = h.draf, K = f._kf, q = { waktu: d.waktu, form: d.form || '', oleh: h.oleh || '', isi: {}, foto: {}, lewat: [], wajah: false, kini: {} }, A = d.awal || {}, T = d.tanda || {};
    Object.keys(d.isi || {}).forEach(function (k) {
      if (lepas(f, k) || (BPJS.indexOf(k) >= 0 && !K.siap)) return;
      var kini = BPJS.indexOf(k) >= 0 ? h[k] || '' : (h.kini || {})[k] || K.lama[k] || ''; if ((h.kini || {})[k] === '' && k !== 'nama' && k !== 'jabatan') kini = '';
      if (sama(d.isi[k], kini)) return;
      if (f.id && !sama(kini, A[k])) q.lewat.push(label(k)); else { q.isi[k] = d.isi[k]; q.kini[k] = kini; }
    });
    Object.keys(d.foto || {}).forEach(function (k) {
      if (lepas(f, '#' + k.toUpperCase())) return;
      if (f.id && K.tanda && (K.tanda[k] || '') !== (T[k] || '')) q.lewat.push('foto ' + k.toUpperCase()); else if (k === 'id') q.wajah = true; else q.foto[k] = d.foto[k];
    });
    return jumlahDraf(q) || q.lewat.length || q.wajah ? q : null;
  }
  function label(k) { var l = X && X.el.querySelector('label[for="kbF_' + k + '"]'); return LBL[k] || (l && l.firstChild ? teks(l.firstChild.nodeValue) : '') || k; }
  function jumlahDraf(d) { return Object.keys(d.isi || {}).length + Object.keys(d.foto || {}).length; }
  function beda(f) { var o = {}; Object.keys(f.isi).forEach(function (k) { if (lepas(f, k) || (BPJS.indexOf(k) >= 0 && !f._kf.siap)) return; if (REK.test(k) && !whl(f)) return; /* vendor-tanpa-rekening-14des */ if (!sama(f.isi[k], f._kf.asal[k])) o[k] = f.isi[k]; }); return o; }
  function ambil(S, L) { var o = {}; Object.keys(L).forEach(function (k) { o[k] = (S || {})[k] || ''; }); return o; }
  function tunda(ms) { clearTimeout(jam); jam = setTimeout(simpanDraf, ms || 5000); }
  function simpanDraf() {
    clearTimeout(jam); if (!X || !X.f._kf || X.f.kirim || X.f._kf.selesai) return; var f = X.f, isi = beda(f), d = { kfl: 'draf', orang: orang(f), form: f._kf.kode, isi: isi, awal: ambil(f._kf.lama, isi), foto: f.foto, tanda: f._kf.tanda ? ambil(f._kf.tanda, f.foto) : {} }, t = JSON.stringify(d);
    if (f._kf.draf || t === f._kf.drafAkhir || !(Object.keys(isi).length + Object.keys(f.foto).length)) return; f._kf.drafAkhir = t;
    kirim(f, d).then(function (h) { ket(f, f._kf.selesai ? '' : h && h.ok ? 'Draf tersimpan ' + h.waktu + '. Tekan Simpan kalau sudah selesai.' : ''); }, function () { f._kf.drafAkhir = ''; ket(f, 'Draf belum tersimpan, sinyal putus.'); });
  }
  function ket(f, t) { f._kf.ket = t; var e = X && X.f === f && X.el.querySelector('#kfSt'); if (e) e.textContent = t; }

  /* ---------- sentuhan ---------- */
  function buka(k) {
    var f = X.f; f._kf.buka = f._kf.buka === k ? '' : k;
    Array.prototype.forEach.call(X.el.querySelectorAll('.kfSek'), function (s) { var on = s.getAttribute('data-kfs') === f._kf.buka; s.classList.toggle('buka', on); s.firstChild.setAttribute('aria-expanded', on); if (on) { var g = X.el.querySelector('.w3-gulir,.ksnIsi'); if (g) g.scrollTop += s.getBoundingClientRect().top - g.getBoundingClientRect().top - 8; } });
    simpanDraf();
  }
  function klik(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-kf]') : null; if (!b || !X || X.c.form() !== X.f) return; var a = b.getAttribute('data-kf').split(':'), f = X.f, K = f._kf;
    if (a[0] === 'sek') { if (K.buka === a[1] || b.classList.contains('kfKp') || K.buka) buka(a[1]); return; }
    if (a[0] === 'sama') { var e = X.el.querySelector('#kbF_alamatDom'); f.isi.alamatDom = f.isi.alamat || ''; if (e) e.value = f.isi.alamatDom; segar(); tunda(); return; }
    if (a[0] === 'pakaiDraf') { var d = K.draf; K.draf = null; if (f.dari) { f.isi.lokasi = K.asal.lokasi; f.dari = null; } /* dokumen-ol-22des: draf orang lain tidak tercampur isian Offering Letter */ if (d.form && !f.id) K.kode = d.form; Object.keys(d.isi).forEach(function (k) { if (!sama(f.isi[k], K.asal[k])) return; f.isi[k] = d.isi[k]; K.lama[k] = d.kini[k] || ''; }); Object.keys(d.foto).forEach(function (k) { if (!f.foto[k]) f.foto[k] = d.foto[k]; }); K.nf = undefined; X.c.lapis(); return; }
    if (a[0] === 'pakaiBaru' || a[0] === 'pakaiSaya') { var B = K.bentrok; if (!B) return; K.bentrok = null; f.galat = ''; B.bentrok.forEach(function (x) {
      if (x.k.indexOf('foto:') === 0) { var j = x.k.slice(5); if (K.tanda) K.tanda[j] = x.tanda || ''; if (a[0] === 'pakaiBaru') { delete f.foto[j]; buangPratinjau(f, j); } return; }
      K.lama[x.k] = x.kini || ''; K.asal[x.k] = teks(x.kini); if (a[0] === 'pakaiBaru') f.isi[x.k] = x.kini || ''; });
      K.nf = undefined; X.c.lapis(); X.c.roti(a[0] === 'pakaiBaru' ? 'Isi terbaru dipakai. Tekan Simpan untuk isian lainnya.' : 'Isianmu dipakai. Tekan Simpan sekali lagi.'); return; }
    if (a[0] === 'buangDraf') { K.draf = null; X.c.lapis(); kirim(f, { kfl: 'buangDraf', orang: orang(f) }).then(function () {}, function () {}); return; }
    /* fix-foto-kk-14des: foto dibuka lewat karyawan.js (data-l) */
  }
  function ketik(ev) { if (!X || X.c.form() !== X.f || !ev.target.getAttribute || !ev.target.getAttribute('data-k')) return; segar(); tunda(); }
  document.addEventListener('visibilitychange', function () { if (document.hidden && X && X.f._kf && X.c.form() === X.f) simpanDraf(); });

  /* ---------- dipanggil simpan / simpanDriver: isian tambahan masuk ke isi, hanya yang berubah. Balas daftar yang salah. ---------- */
  function rapi(f, isi) {
    var K = f._kf, salah = []; if (!K) return salah; clearTimeout(jam);
    var catat = function (k, t) { salah.push(t); if (salah.length === 1) SEKSI.forEach(function (S) { if (S[2].indexOf(k) >= 0) K.buka = S[0]; }); };
    if (!driver(f) && !isi.noRek && whl(f)) K.buka = 'kerja'; /* satu-satunya isian staf yang selalu wajib */
    if (f.id && teks(f.isi.vendor) === (K.asal.vendor || '')) delete isi.vendor; /* tidak disentuh = tidak dikirim */
    TAMBAH.concat(driver(f) ? DRV : [], K.siap ? BPJS : []).forEach(function (k) {
      var v = teks(f.isi[k]); delete isi[k]; if (lepas(f, k) || v === (K.asal[k] || '')) return;
      var n = angka(v); isi[k] = /^(npwp|jkn|kpj|noKk)$/.test(k) ? n : k === 'lokasi' ? v : v.toUpperCase();
      if (/^(npwp|jkn|kpj|noKk)$/.test(k) && v && !n) catat(k, { npwp: 'No NPWP', jkn: 'No BPJS Kesehatan', kpj: 'No BPJS Ketenagakerjaan', noKk: 'No KK' }[k] + ' harus angka');
      else if (k === 'npwp' && n && n.length !== 15 && n.length !== 16) catat(k, 'No NPWP harus 15 atau 16 angka (sekarang ' + n.length + ')');
      else if (k === 'jkn' && n && n.length !== 13) catat(k, 'No BPJS Kesehatan harus 13 angka (sekarang ' + n.length + ')');
      else if (k === 'kpj' && n && n.length !== 11) catat(k, 'No BPJS Ketenagakerjaan harus 11 angka (sekarang ' + n.length + ')');
      else if (k === 'noKk' && driver(f) && n && n.length !== 16) catat(k, 'No KK harus 16 angka');
    });
    Object.keys(isi).forEach(function (k) { if (lepas(f, k)) delete isi[k]; }); /* juga yang terisi sendiri dari bacaan KTP */
    return salah;
  }
  function buangPratinjau(f, j) { Object.keys(FOTO_K).forEach(function (J) { if (FOTO_K[J] === j) { var P = J === 'WAJAH' ? 'ID' : J; delete f.prev[P]; delete f.st[P]; if (j === 'id') f.mini = ''; } }); }
  /* Dipanggil panggil() karyawan.js. Hanya untuk kiriman Simpan: buang isian yang tidak disentuh, sertakan nilai waktu form dibuka. Balas fungsi yang menerima jawaban server. */
  function sebelum(f, fn, args) {
    var d = args && args[0], K = f && f._kf; if (!K || !d || d.kfl || !d.isi || (fn !== 'pusatKbSimpan' && fn !== 'pusatKbDriverSimpan')) return null;
    clearTimeout(jam); var isi = d.isi, P = { form: K.kode, orang: orang(f) };
    if (f.id && (d.mode === 'lengkapi' || d.mode === 'ubah')) {
      var noRek = isi.noRek, namaRek = isi.namaRek, A = {};
      Object.keys(isi).forEach(function (k) { if (sama(f.isi[k], K.asal[k])) delete isi[k]; });
      if ((isi.noRek || isi.namaRek) && noRek) { isi.noRek = noRek; if (namaRek) isi.namaRek = namaRek; } /* nomor & atas nama selalu berpasangan */
      Object.keys(isi).forEach(function (k) { A[k] = K.lama[k] || ''; });
      if (d.lambung !== undefined) { if (sama(f.isi.lambung, K.asal.lambung)) d.lambung = ''; else A.lambung = K.lama.lambung || ''; }
      P.awal = A; if (K.tanda) P.tanda = ambil(K.tanda, d.foto || {});
    }
    isi._kfl = P;
    return function (h) {
      if (!h) return;
      if (h.ok) { K.selesai = true; clearTimeout(jam); if (X && X.f === f) X = null; return; }
      if (h.bentrok && h.bentrok.length) K.bentrok = h;
      if (h.fotoHilang) h.fotoHilang.forEach(function (j) { delete f.foto[j]; buangPratinjau(f, j); });
    };
  }
  function lupakan() { clearTimeout(jam); X = null; }
  function keluar(f) { if (!f || !f._kf || !X || X.f !== f) return; if (!f._kf.draf && (Object.keys(beda(f)).length || Object.keys(f.foto).length)) X.c.roti('Belum disimpan. Isianmu jadi draf dan ditawarkan lagi saat form ini dibuka.'); simpanDraf(); }
  /* foto tersimpan berubah dari layar foto (hapus, pindah, urungkan, ganti) selagi form terbuka */
  function fotoUbah(f, tanda) { var K = f && f._kf; if (!K) return; K.tanda = tanda; K.foto = {}; Object.keys(tanda).forEach(function (k) { if (tanda[k]) K.foto[k] = true; }); } /* fix-foto-kk-14des */
  function namaLokasi(v) { var c = cari(LOKASI, v); return c ? LOKASI.filter(function (x) { return x[0] === c; })[0][1] : v; }
  function detail(U, baris) {
    if (!U || !U.o || U.o.alamatDom === undefined) return ''; var o = U.o, c = cari(KAWIN, o.kawin);
    if (U.jenis === 'DRIVER') return '<div class="kartu"><div class="kbH2">' + (window.WHL_3D ? '<span class="kbIk">' + window.WHL_3D.ikon('kertas') + '</span>' : '') + 'Data lengkap</div>' + (o.lokasi ? baris('Penempatan', namaLokasi(o.lokasi)) : '') + baris('No Simper', o.noSimper) + '</div>';
    return '<div class="kartu"><div class="kbH2">' + (window.WHL_3D ? '<span class="kbIk">' + window.WHL_3D.ikon('kertas') + '</span>' : '') + 'Data lengkap</div>' + baris('Penempatan', namaLokasi(o.lokasi)) + baris('Alamat domisili', o.alamatDom) + baris('Status pernikahan', c ? KAWIN.filter(function (x) { return x[0] === c; })[0][1] : o.kawin) + (c === 'KAWIN' || o.pasangan ? baris('Nama suami / istri', o.pasangan) : '')
      + baris('No NPWP', o.npwp) + baris('Status PTKP', o.ptkp) + (U.jenis === 'DRIVER' || o.noSimper ? baris('No Simper', o.noSimper) : '') + '</div>'; /* fix-foto-kk-14des */
  }
  window.WHL_KFORM = { susun: susun, rapi: rapi, sebelum: sebelum, lupakan: lupakan, keluar: keluar, fotoUbah: fotoUbah, detail: detail };
})();
