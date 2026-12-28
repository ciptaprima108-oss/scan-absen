/* WHL App — ADMINISTRASI TAHAP 2: uang jalan, voucher solar, ubah, batal / pulihkan, gabung 2 BSR, cetak, antrean GASPOL (app-administrasi2-13des, Dodi 13 Des 2026).
 * Dipakai adm-app.js lewat jembatan J (pasang). Server: Input DO AdmApp2.gs, fn uj... di pintu api:'admin' yang sama.
 * MODEL (bagian pertama) = salinan aturan form Uang Jalan halaman web: isi otomatis, voucher, bagi rata per rit, saldo retur. Diadu dengan
 * fungsi asli index.html pada isian acak (uji/uji-banding.mjs). Tanda janggal & pertanyaan sebelum simpan diputuskan SERVER dari data terbaru.
 * Satu file untuk SERVO & MURATARA. */
(function () {
  'use strict';
  /* ================= MODEL (tanpa layar) ================= */
  var KOLOM = ['tglAmbil', 'shiftAmbil', 'lambung', 'nopol', 'driver', 'unit', 'jenisUnit', 'rute', 'jalur', 'room', 'uangJalan', 'kwitansi', 'hargaBorongan', 'solarStandar'], TIPE = { uangJalan: 'rp', hargaBorongan: 'harga', solarStandar: 'des' }, KAPITAL = { lambung: 1, nopol: 1, driver: 1 }, AUTO = '#AUTO#';
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function rp(n) { return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 }); }
  function bacaRp(s) { var x = String(s).replace(/[^\d]/g, ''); return x === '' ? '' : Number(x); }
  function bacaDes(s) { s = String(s).trim().replace(/\s/g, '').replace(',', '.'); if (s === '') return ''; var n = parseFloat(s); return isNaN(n) ? '' : n; }
  function b2(n) { return Math.round(n * 100) / 100; }
  /* antrean-bayung-19des: site MURATARA tanpa voucher & solar, uang jalan = uang borongan per rit (standar Rp 1.800.000, boleh diubah). Reza: "boucher solar tidak pakai lagi broo, jadi uang borongannyaa saja standar nya 1,8 jt / rit tapi ttp bisa di ubah ubah". Server simpan() lama tidak berubah. SERVO: mtb() = false, semua jalur lama. */
  var BOR_MTB = 1800000;
  function mtb() { var s = window.WHL_SITE && window.WHL_SITE.aktif && window.WHL_SITE.aktif(); return !!(s && s.kode === 'MTB'); }
  function cariUnit(B, l) { var n = norm(l); return B.lambung.filter(function (x) { return norm(x.l) === n; })[0] || null; }
  function tarifRute(B, rute) { var n = norm(rute); return B.tarif.filter(function (t) { return norm(t.rute) === n; }); }
  function cariTarif(B, rute, jenis, jalur) {
    var pas = null, skorPas = -1;
    tarifRute(B, rute).forEach(function (t) {
      var sj = !t.jenis ? 1 : (norm(t.jenis) === norm(jenis) ? 2 : -1), sl = !t.jalur ? 1 : (norm(t.jalur) === norm(jalur) ? 2 : -1);
      if (sj < 0 || sl < 0) return; if (sj * 3 + sl > skorPas) { skorPas = sj * 3 + sl; pas = t; }
    });
    return pas;
  }
  function tarif(S) { return cariTarif(S.B, S.v.rute, S.v.jenisUnit, S.v.jalur); }
  function daftarJalur(S) { var d = []; tarifRute(S.B, S.v.rute).forEach(function (t) { if (t.jalur && d.indexOf(t.jalur) < 0) d.push(t.jalur); }); return d; }
  function setNilai(S, k, v, oto) {
    var t = TIPE[k];
    if (t === 'harga') S.v[k] = v ? String(Number(v)) : '';
    else if (v === '' || v == null) S.v[k] = '';
    else S.v[k] = t === 'rp' ? rp(v) : t === 'des' ? String(v).replace('.', ',') : String(v);
    S.oto[k] = !!oto && S.v[k] !== '';
  }
  function isiOto(S, k, v) { if (S.v[k] !== '' && !S.oto[k]) return; setNilai(S, k, v || '', true); }
  function isiJalur(S) { var lama = S.v.jalur, d = daftarJalur(S); if (d.indexOf(lama) < 0) setNilai(S, 'jalur', d.length === 1 ? d[0] : '', true); }
  function tebakJenis(S, lambung, unit) { var u = cariUnit(S.B, lambung); return (u && u.jenis) || (/tronton/i.test(unit) ? 'TRONTON' : /trintin/i.test(unit) ? 'TRINTIN' : ''); }
  function jumlahRit(S) { return S.edit ? 1 : S.rit; }
  function totalSolar(S) { return b2(S.vcr.reduce(function (a, v) { return a + (Number(v.l) || 0); }, 0)); }
  function totalKantor(S) { return b2(S.vcr.reduce(function (a, v) { return a + (v.kantor && !v.retur ? Number(v.l) || 0 : 0); }, 0)); }
  function literRetur(S) { return S.vcr.filter(function (v) { return v.retur; }).reduce(function (a, v) { return a + (Number(v.l) || 0); }, 0); }
  /* app-uj-tanpa-koma-28des: solar per rit bilangan bulat, jumlah per voucher & total tetap (sama dengan SolarRit.gs Input DO) */
  function perRit(total, n) { if (n < 2) return [b2(total)]; var u = Math.floor(total + 1e-6), o = []; for (var i = 0; i < n; i++) o.push(Math.floor(u / n) + (i < u % n ? 1 : 0)); o[0] = b2(o[0] + total - u); return o; }
  function bagiSolar(S) {
    var n = jumlahRit(S), P = perRit(totalSolar(S), n), butuh = P.slice(), lit = P.map(function () { return []; });
    var rata = P.every(function (x) { return x === P[0]; }) && S.vcr.every(function (v) { return (Number(v.l) || 0) % n === 0; });
    S.vcr.forEach(function (v, j) { var sisa = Number(v.l) || 0; P.forEach(function (x, i) { var a = b2(rata ? sisa / (n - i) : Math.min(sisa, butuh[i])); lit[i][j] = a; sisa = b2(sisa - a); butuh[i] = b2(butuh[i] - a); }); });
    return { solar: P, lit: lit, kantor: lit.map(function (L) { return b2(L.reduce(function (a, x, j) { return a + (S.vcr[j].kantor && !S.vcr[j].retur ? x : 0); }, 0)); }) };
  }
  function pakaiNomor(S, v) { return String(v.no).trim() || (!v.retur && !S.edit && v.l !== '' && Number(v.l) > 0); }
  function voucherTeks(S) {
    return S.vcr.map(function (v) { var no = String(v.no).trim(); if (!no && pakaiNomor(S, v)) no = AUTO; return no && v.kantor && !v.retur ? no + ' (KANTOR)' : no; }).filter(Boolean).join(' + ');
  }
  function literVoucherRit(S, i) {
    var ada = false, lit = bagiSolar(S).lit[i] || [], l = S.vcr.filter(function (v) { return pakaiNomor(S, v); }).map(function (v) { if (v.l !== '' && v.l != null) ada = true; return lit[S.vcr.indexOf(v)] || 0; });
    return ada ? l.map(function (x) { return String(b2(x)); }).join(' + ') : '';
  }
  function sinkronRetur(S) {
    if (S.edit) return; var lam = norm(S.v.lambung); S.vcr = S.vcr.filter(function (v) { return !v.retur || norm(v.lambung) === lam; });
    S.B.retur.forEach(function (r) {
      if (!(r.saldoSolar > 0) || norm(r.lambung) !== lam || S.lepas[r.id] || S.vcr.some(function (v) { return v.retur === r.id; })) return;
      S.vcr.unshift({ no: 'RETUR', l: r.saldoSolar, oto: false, retur: r.id, lambung: r.lambung, dari: r.driver, tgl: r.tgl });
    });
    if (!S.vcr.some(function (v) { return !v.retur; })) S.vcr.push({ no: '', l: '', oto: true });
  }
  function isiSolarRit(S, std) {
    var biasa = S.vcr.filter(function (v) { return !v.retur; });
    if (biasa.length === 1 && (biasa[0].l === '' || biasa[0].oto)) { var perlu = std ? Math.max(b2(std * jumlahRit(S) - literRetur(S)), 0) : ''; biasa[0].l = perlu === 0 ? '' : perlu; biasa[0].oto = true; }
  }
  function butuhUj(S) { return (Number(bacaRp(S.v.uangJalan)) || 0) * jumlahRit(S); }
  function totalTarikUj(S) { var t = 0; for (var k in S.tarikUj) t += S.tarikUj[k]; return t; }
  function saldoUj(S) { return S.edit ? [] : S.B.retur.filter(function (r) { return r.saldoUj > 0; }); }
  /** dipanggil sesudah tiap perubahan (bagian hitungUJ yang memengaruhi data) */
  function hitung(S) { var L = saldoUj(S); Object.keys(S.tarikUj).forEach(function (k) { if (!L.some(function (r) { return r.id === k; })) delete S.tarikUj[k]; }); if (totalTarikUj(S) > butuhUj(S)) S.tarikUj = {}; }
  function terapkanTarif(S) {
    var t = tarif(S) || {}, kini = Number(S.v.hargaBorongan) || 0; if (mtb() && !S.edit) { isiOto(S, 'uangJalan', BOR_MTB); setNilai(S, 'solarStandar', 0, true); } else if (mtb()) { /* ubah trip lama MURATARA: uang jalan & solar tidak diisi ulang dari tarif */ } else { isiOto(S, 'uangJalan', t.uangJalan); isiOto(S, 'solarStandar', t.solarStandar); isiSolarRit(S, t.solarStandar); }
    if (!(kini && !S.oto.hargaBorongan && [t.b1, t.b2, t.b3].indexOf(kini) > -1)) setNilai(S, 'hargaBorongan', t.b1 || t.b2 || t.b3 || '', true);
    hitung(S);
  }
  function isiDariLambung(S) {
    var u = cariUnit(S.B, S.v.lambung), j; isiOto(S, 'nopol', u ? u.plat : ''); if (u && u.ada) isiOto(S, 'unit', u.unit);
    j = tebakJenis(S, S.v.lambung, S.v.unit); if (j) isiOto(S, 'jenisUnit', j); sinkronRetur(S); terapkanTarif(S);
  }
  /** isian dipilih / diketik admin; sesudahnya sama dengan kejadian "change" di halaman web */
  function ubah(S, k, v) {
    S.v[k] = String(v == null ? '' : v); S.oto[k] = false;
    if (k === 'lambung') isiDariLambung(S); else if (k === 'rute') { isiJalur(S); terapkanTarif(S); } else if (k === 'jenisUnit' || k === 'jalur') terapkanTarif(S); else hitung(S);
  }
  function setRit(S, n) { S.rit = Math.max(1, Math.min(5, n)); var t = tarif(S); isiSolarRit(S, t ? t.solarStandar : 0); hitung(S); }
  function vcrTambah(S) { S.vcr.forEach(function (v) { v.oto = false; }); S.vcr.push({ no: '', l: '', oto: false }); hitung(S); }
  function vcrHapus(S, i) { var x = S.vcr.splice(i, 1)[0], t; if (x && x.retur) S.lepas[x.retur] = 1; if (!S.vcr.some(function (v) { return !v.retur; })) S.vcr.push({ no: '', l: '', oto: true }); t = tarif(S); isiSolarRit(S, t ? t.solarStandar : 0); hitung(S); }
  function vcrUbah(S, i, k, v) { var x = S.vcr[i]; if (!x || x.retur) return; if (k === 'l') { x.l = bacaDes(v); x.oto = false; } else if (k === 'kantor') x.kantor = !!v; else x.no = String(v); hitung(S); }
  /** '' = berhasil, selain itu pesan penolakan */
  function tarikUj(S, id) {
    if (S.tarikUj[id]) { delete S.tarikUj[id]; hitung(S); return ''; } var r = saldoUj(S).filter(function (x) { return x.id === id; })[0], sisa = butuhUj(S) - totalTarikUj(S);
    if (!r) return 'Saldo itu sudah tidak ada.'; if (sisa <= 0) return butuhUj(S) ? 'Uang jalan pengambilan ini sudah tertutup saldo retur.' : 'Pilih rute dulu.';
    S.tarikUj[id] = Math.min(r.saldoUj, sisa); hitung(S); return '';
  }
  function baru(B, sk) {
    var S = { B: B, edit: null, v: {}, oto: {}, vcr: [], lepas: {}, tarikUj: {}, rit: 1 }; KOLOM.forEach(function (k) { S.v[k] = ''; });
    setNilai(S, 'tglAmbil', sk.tgl, true); setNilai(S, 'shiftAmbil', sk.shift, true); S.vcr = [{ no: '', l: '', oto: true }]; hitung(S); return S;
  }
  function bukaTrip(B, r) {
    var S = { B: B, edit: r, v: {}, oto: {}, vcr: [], lepas: {}, tarikUj: {}, rit: 1 }, t; KOLOM.forEach(function (k) { setNilai(S, k, k === 'nopol' ? r.nopolAsli : r[k]); });
    if (!r.jenisUnit) setNilai(S, 'jenisUnit', tebakJenis(S, r.lambung, r.unit), true);
    if (r.solarStandar === '' || r.solarStandar == null) { t = tarif(S); if (t) setNilai(S, 'solarStandar', t.solarStandar, true); }
    var nomor = String(r.voucher || '').split('+').map(function (x) { return x.trim(); }).filter(Boolean); if (!nomor.length) nomor = [''];
    var sk = Number(r.solarKantor) || 0, sAll = r.solar === '' || r.solar == null ? '' : Number(r.solar), adaK = false, adaD = false, lv;
    S.vcr = nomor.map(function (no) {
      var kantor = /\(KANTOR\)/i.test(no), l = ''; if (kantor && !adaK) { adaK = true; l = sk || ''; } else if (!kantor && !adaD) { adaD = true; l = sAll === '' ? '' : b2(sAll - sk); }
      return { no: no.replace(/\s*\(KANTOR\)\s*/i, ''), l: l, oto: false, kantor: kantor };
    });
    if (sk && !adaK) S.vcr.push({ no: '', l: sk, oto: false, kantor: true }); lv = String(r.literVoucher || '').split('+').map(function (x) { return x.trim(); });
    if (r.literVoucher && lv.length === nomor.length && S.vcr.length === nomor.length) S.vcr.forEach(function (v, j) { v.l = lv[j] === '' ? '' : Number(lv[j]); }); hitung(S); return S;
  }
  /** kiriman ke server: {data, rits?, tarik?} sama dengan payload kirimUJ */
  function kiriman(S) {
    var d = {}, n = jumlahRit(S), tk = totalKantor(S), p = { data: d }, tarik;
    KOLOM.forEach(function (k) { var v = S.v[k], t = TIPE[k]; d[k] = t === 'rp' ? bacaRp(v) : t === 'des' ? bacaDes(v) : t === 'harga' ? (v === '' ? '' : Number(v)) : KAPITAL[k] ? v.trim().toUpperCase() : v.trim(); });
    var bs = bagiSolar(S); /* app-uj-tanpa-koma-28des */ d.solar = S.vcr.some(function (v) { return v.l !== ''; }) ? bs.solar[0] : ''; d.solarKantor = tk ? bs.kantor[0] : ''; d.voucher = voucherTeks(S); d.literVoucher = literVoucherRit(S, 0);
    if (!S.edit && n > 1) p.rits = bs.solar.map(function (l, i) { return { solar: l || '', solarKantor: tk ? bs.kantor[i] : '', voucher: d.voucher, literVoucher: literVoucherRit(S, i) }; });
    if (!S.edit) { tarik = { solar: S.vcr.filter(function (v) { return v.retur; }).map(function (v) { return { id: v.retur, jumlah: Number(v.l) }; }), uj: Object.keys(S.tarikUj).map(function (k) { return { id: k, jumlah: S.tarikUj[k] }; }) }; if (mtb()) tarik.solar = []; if (tarik.solar.length || tarik.uj.length) p.tarik = tarik; }
    if (mtb() && S.edit) { var E0 = S.edit; d.solarStandar = E0.solarStandar == null ? '' : E0.solarStandar; d.solar = E0.solar == null ? '' : E0.solar; d.solarKantor = E0.solarKantor == null ? '' : E0.solarKantor; d.voucher = String(E0.voucher || ''); d.literVoucher = String(E0.literVoucher == null ? '' : E0.literVoucher); } /* antrean-bayung-19des: ubah trip lama MURATARA = solar & voucher tetap seperti tersimpan */
    else if (mtb()) { d.solarStandar = 0; d.solar = ''; d.solarKantor = ''; d.voucher = ''; d.literVoucher = ''; if (p.rits) p.rits = p.rits.map(function () { return { solar: '', solarKantor: '', voucher: '', literVoucher: '' }; }); } /* antrean-bayung-19des: tanpa voucher & solar */
    return p;
  }

  /* ================= LAYAR ================= */
  var J = null, B = null, S = null, L = '', BK = {}, PL = null, X = null, HS = null, AK = null, LB = null, GB = null, muat = '', galat = '', sibuk = false, pesan = '', pesanKls = 'm', salah = '', cid = '', kirimT = '', awal = '', dari = '', buang = 0, urut = 0, sesudahMuat = null, DIAM = null;
  var esc, liter, des, tgl, NAMA = { tglAmbil: 'Tanggal ambil', shiftAmbil: 'Shift', nopol: 'Plat nomor', unit: 'Unit', jenisUnit: 'Jenis unit', room: 'ROOM' };
  var ALASAN = { batal: ['Salah input', 'Input dobel', 'Driver tidak jadi jalan', 'Unit rusak', 'Ganti driver atau unit'], pulih: ['Salah batal', 'Ternyata jadi jalan'] };
  function pasang(j) { J = j; esc = j.esc; liter = j.liter; des = j.des; tgl = j.tglPendek; return api; }
  function gaya() {
    if (document.getElementById('admUjGaya')) return; var s = document.createElement('style'); s.id = 'admUjGaya';
    s.textContent = '.admLapis .admSeg.empat{grid-template-columns:repeat(4,minmax(0,1fr))}.admSeg.empat button{padding-left:2px;padding-right:2px;font-size:14px}.ujPil{display:flex;flex-wrap:wrap;gap:8px}.ujPil button{flex:1 1 auto;min-height:50px;margin:0;border-radius:14px;border:2px solid var(--garis);background:var(--panel);color:var(--teks);font:inherit;font-weight:750;font-size:15px;line-height:1.25;padding:8px 12px;cursor:pointer;max-width:100%;overflow-wrap:anywhere}.ujPil button small{display:block;font-weight:600;font-size:12px;color:var(--redup)}.ujPil button.on{border-color:var(--utama);background:var(--panel2)}.ujPil button.lain{flex:1 1 100%;font-weight:650;color:var(--redup);border-style:dashed}'
      + '.ujRit{display:grid;grid-template-columns:56px 1fr 56px;gap:8px;align-items:center;text-align:center}.ujRit button{min-height:52px;font-size:24px;margin:0}.ujRit b{font-size:22px;font-variant-numeric:tabular-nums}.ujVcr{border:1px solid var(--garis);border-radius:14px;padding:11px;margin:0 0 10px;display:grid;gap:9px}.ujVcr .baris{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:8px}.ujVcr label{display:block;font-size:12.5px;font-weight:700;color:var(--redup);margin:0 0 4px}.ujVcr .isian{width:100%}'
      + '.ujTot{display:flex;justify-content:space-between;gap:12px;padding:7px 0;font-size:15px;border-top:1px solid var(--garis)}.ujTot:first-child{border-top:0}.ujTot b{text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.ujTot.besar b{font-size:20px}.ujDaftar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ujDaftar.satu{grid-template-columns:minmax(0,1fr)}.ujDaftar button{min-height:54px;margin:0;text-align:left;border-radius:14px;border:1px solid var(--garis);background:var(--panel);color:var(--teks);font:inherit;font-weight:750;font-size:15.5px;padding:8px 12px;cursor:pointer;overflow-wrap:anywhere}.ujDaftar small{display:block;font-size:12px;font-weight:600;color:var(--redup);line-height:1.35}.ujDaftar small.k{color:var(--tKuning)}'
      + '.ujAksi{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px}.ujAksi button{min-height:50px;margin:0}.ujAksi .penuh{grid-column:1/-1}.ujLembar{display:block;width:100%;max-width:440px;margin:0 auto 12px;border-radius:10px;border:1px solid var(--garis);background:#fff}.admLapis .tUtama.ujBesar{width:100%;min-height:58px;font-size:17px;margin:0 0 10px}'
      + '@media(min-width:900px){.ujDaftar{grid-template-columns:repeat(4,minmax(0,1fr))}.ujDaftar.satu{grid-template-columns:repeat(2,minmax(0,1fr))}.ujPil button,.ujPil button.lain{flex:0 1 auto}.ujAksi{grid-template-columns:repeat(4,minmax(0,1fr))}.admSeg.empat{max-width:640px}.ujSempit{max-width:720px;margin-left:auto;margin-right:auto}}@media(max-width:359px){.ujDaftar,.ujVcr .baris{grid-template-columns:minmax(0,1fr)}.admSeg.empat button{font-size:12.5px}}';
    document.head.appendChild(s);
  }
  function tb(g, t, kls, tambah) { return '<button type="button" class="' + (kls || 'tKecil') + '" data-g="' + esc(g) + '"' + (tambah || '') + '>' + t + '</button>'; }
  function gambar(atas) { J.gambar(atas); }
  /* ---------- gaya A (pustaka WHL_3D lewat adm-3d.js) ---------- */
  var ARAH = '', DALAM = { '': 0, form: 1, vs: 1, trip: 1, alasan: 2, gabung: 2, lembar: 3, hasil: 3 };
  function dalam(l) { return l === 'pilih' ? (PL && PL.batal ? 1 : 2) : DALAM[l] || 0; }
  function arah() { var a = ARAH || 'diam'; ARAH = ''; return a; }
  function W3() { return window.WHL_3D; }
  function siapaH(nama, ket) { return '<div class="w3-siapa">' + W3().foto(nama, { besar: 1 }) + '<b>' + esc(nama) + '</b><small>' + esc(ket || '') + '</small></div>'; }
  function angkaForm() { return W3().rupiah(butuhUj(S) - totalTarikUj(S)); }
  function kepala() {
    var r;
    if (L === 'form' && S) return { kepala: { label: S.edit ? 'Uang jalan' : 'Uang tunai keluar', angkaHtml: '<span id="ujAngkaK">' + angkaForm() + '</span>', ketHtml: esc([S.v.lambung, S.v.driver].filter(Boolean).join(' · ')), gambar: 'koin', ikon: 'kasbon' } };
    if (L === 'trip' && AK && AK.v) return { kepala: { isiHtml: siapaH(AK.v.lambung, [AK.v.voucher, AK.v.driver].filter(Boolean).join(' · ')) }, naik: 1 };
    if ((L === 'trip' || L === 'alasan' || L === 'gabung') && AK && AK.r) { r = AK.r; return { kepala: { kecil: r.id, isiHtml: siapaH(r.driver, r.lambung + ' · ' + (r.ruteLabel || r.rute)) }, naik: 1 }; }
    if (L === 'hasil' && HS && !/batal/i.test(HS.judul)) return { penuh: 1 };
    return {};
  }
  function w3() { var k = kepala(); return { isi: hal(), kepala: k.kepala, naik: k.naik, penuh: k.penuh }; }
  function buka(layar) { ARAH = ARAH || (layar === L ? 'diam' : dalam(layar) >= dalam(L) ? 'maju' : 'mundur'); L = layar; galat = ''; pesan = ''; salah = ''; pesanKls = 'm'; J.masuk(); gambar(true); }
  function keluar() { ARAH = 'mundur'; var k = dari; L = ''; S = X = HS = AK = LB = GB = PL = null; pesan = galat = muat = ''; sibuk = false; urut++; J.keluar(k); }
  /** panggilan baca: hasil terlambat dari layar yang sudah ditutup dibuang */
  function minta(fn, d, jadi) {
    var no = ++urut; muat = fn; galat = ''; sesudahMuat = function () { minta(fn, d, jadi); }; gambar();
    (DIAM && fn === 'ujBahan' && !d.segar && DIAM.periode === d.periode ? DIAM : J.panggil(fn, d)).then(function (h) { if (no !== urut || !J.hidup()) return; muat = ''; if (J.habisSesi(h)) return; if (!h.ok) { galat = h.pesan || 'Gagal memuat.'; return gambar(); } jadi(h); }, function (e) { if (no !== urut || !J.hidup()) return; muat = ''; galat = e.belum && /tidak dikenal/i.test(e.message) ? 'Uang jalan di App belum dipasang di server. Pakai halaman web dulu.' : e.message; gambar(); });
  }
  function muatBahan(segar, jadi) { minta('ujBahan', { periode: J.periode(), segar: !!segar }, function (h) { B = siapkan(h); J.terimaKepala(h); if (jadi) jadi(); else gambar(); }); }
  function siapkan(h) { h.lambung.forEach(function (x) { x.ada = x.ada !== false; }); return h; }
  function bahanDiam() { var p = DIAM = J.panggil('ujBahan', { periode: J.periode() }), usai = function () { if (DIAM === p) DIAM = null; }; p.periode = J.periode(); p.then(function (h) { var kini = DIAM === p; usai(); if (kini && h && h.ok && J.hidup() && h.periode === J.periode()) { B = siapkan(h); J.terimaKepala(h); } }, usai); }
  function denganBahan(jadi) { if (B && B.periode === J.periode()) return jadi(); L = 'muat'; J.masuk(); muatBahan(false, jadi); }

  /* ---------- tab ---------- */
  function kartuTrip(r) {
    return '<button type="button" class="admTrip ' + (r.st === 'beres' ? 'beres' : r.st === 'tunggu' ? 'lama' : 'pending') + '" data-g="ujTrip:' + esc(r.id) + '"><span class="a"><b>' + esc(r.lambung) + ' · ' + esc(r.driver) + '</b>' + J.chipSt(r) + '</span><span class="m" style="display:block"><strong>' + esc(r.ruteLabel || r.rute) + '</strong> · ' + esc(r.id) + ' · ' + tgl(r.tglAmbil) + (r.shiftAmbil ? ' · ' + esc(r.shiftAmbil) : '') + '<br>UJ Rp ' + rp(r.uangJalan) + ' (' + esc(r.kwitansi || 'tanpa kwitansi') + ')<br>Solar ' + liter(r.solar) + ' (' + esc(r.voucher || 'tanpa voucher') + ')</span></button>';
  }
  function bagGalat() { return '<div class="kartu" role="alert"><b>Belum bisa dimuat</b><p style="margin:6px 0 12px;line-height:1.5">' + esc(galat) + '</p><div class="admDua">' + tb('ujUlang', 'Coba lagi') + tb('web', 'Buka versi web') + '</div></div>'; }
  function bagMuat(t) { return '<div class="kartu" aria-live="polite"><div class="kosong"><span class="putar"></span> ' + (t || 'Memuat data…') + '<br><small>Bisa 5 sampai 15 detik kalau datanya baru berubah.</small></div></div>'; }
  /* gaya-a-depan-17des: tab Uang jalan di daftar depan Administrasi gaya A. Data, tombol, dan urutan sama dengan halTab. */
  function kartuTripA(r) { var W = window.WHL_3D; return W.kartu({ attr: 'data-g="ujTrip:' + esc(r.id) + '"', nama: r.lambung + ' · ' + r.driver, fotoNama: r.driver, ket: (r.ruteLabel || r.rute) + ' · ' + r.id + ' · ' + String(tgl(r.tglAmbil)).replace(/<[^>]+>/g, '') + (r.shiftAmbil ? ' · ' + r.shiftAmbil : ''), lencana: J.lencSt ? J.lencSt(r) : null, isiHtml: '<span class="admMA">UJ Rp ' + rp(r.uangJalan) + ' (' + esc(r.kwitansi || 'tanpa kwitansi') + ')<br>Solar ' + liter(r.solar) + ' (' + esc(r.voucher || 'tanpa voucher') + ')</span>' }); }
  function halTabA() {
    var W = window.WHL_3D; gaya(); if (!B || B.periode !== J.periode()) { if (galat) return W.gagal({ ket: galat, tombol: { t: 'Coba lagi', attr: 'data-g="ujUlang"' } }); return '<p class="w3-ket">Memuat uang jalan… Bisa 5 sampai 15 detik kalau datanya baru berubah.</p>' + W.memuat(3); } var isi = B.saya && B.saya.isi;
    if (mtb()) return (galat ? W.pesan('salah', 'Belum bisa dimuat', esc(galat)) : '') + (isi ? '<button type="button" class="w3-utama admBesarA" data-g="bayBuka">' + W.ikon('tambah') + ' Uang jalan baru</button>' + (J.bayTab ? J.bayTab(true) : '') : '') /* antrean-bayung-19des: Reza "admin bayung input dari sini kan" - Uang jalan baru MURATARA = permintaan ke antrean ACC SERVO; tanpa Voucher solar saja & Antrean GASPOL */
      + '<h3 class="w3-label admJdA">Terakhir diinput</h3><p class="w3-ket">Ketuk untuk cetak, ubah, atau batalkan.</p>' + (terakhirL().length ? terakhirL().map(kartuTripA).join('') : W.kosong({ gambar: 'jalan', judul: 'Belum ada uang jalan dari antrean.', ket: 'Muncul di sini sesudah permintaan di-ACC admin SERVO.' })); /* mulai-baru-mtb-19des */
    return (galat ? W.pesan('salah', 'Belum bisa dimuat', esc(galat)) : '') + (isi ? '<button type="button" class="w3-utama admBesarA" data-g="ujBaru">' + W.ikon('tambah') + ' Uang jalan baru</button><div class="admDuaA"><button type="button" class="w3-kedua" data-g="ujVsBaru">Voucher solar saja</button><button type="button" class="w3-kedua" data-g="ujAntre">Antrean GASPOL</button></div>' : '')
      + '<h3 class="w3-label admJdA">Terakhir diinput</h3><p class="w3-ket">Ketuk untuk cetak, ubah, atau batalkan.</p>' + (B.terakhir.length ? B.terakhir.map(kartuTripA).join('') : W.kosong({ gambar: 'jalan', judul: 'Belum ada uang jalan bulan ini', ket: 'Uang jalan baru muncul di sini sesudah disimpan.' }));
  }
  function halTab() {
    gaya(); if (!B || B.periode !== J.periode()) { if (galat) return bagGalat(); return bagMuat('Memuat uang jalan…'); } var isi = B.saya && B.saya.isi;
    if (mtb()) return (galat ? bagGalat() : '') + (isi ? tb('bayBuka', 'Uang jalan baru', 'tUtama ujBesar') + (J.bayTab ? J.bayTab(false) : '') : '') /* antrean-bayung-19des */
      + '<h2 class="bag">Terakhir diinput</h2><p class="admUji">Ketuk untuk cetak, ubah, atau batalkan.</p><div class="admDaftar">' + (terakhirL().length ? terakhirL().map(kartuTrip).join('') : '<div class="kartu"><div class="kosong">Belum ada uang jalan dari antrean.</div></div>') + '</div>'; /* mulai-baru-mtb-19des */
    return (galat ? bagGalat() : '') + (isi ? tb('ujBaru', 'Uang jalan baru', 'tUtama ujBesar') + '<div class="ujAksi">' + tb('ujVsBaru', 'Voucher solar saja') + tb('ujAntre', 'Antrean GASPOL') + '</div>' : '')
      + '<h2 class="bag">Terakhir diinput</h2><p class="admUji">Ketuk untuk cetak, ubah, atau batalkan.</p><div class="admDaftar">' + (B.terakhir.length ? B.terakhir.map(kartuTrip).join('') : '<div class="kartu"><div class="kosong">Belum ada uang jalan bulan ini.</div></div>') + '</div>';
  }

  /* ---------- pilih dari daftar (cari, bukan ketik) ---------- */
  function pilih(judul, isi, jadi, satu, batal) { PL = { judul: judul, isi: isi, jadi: jadi, cari: '', satu: satu, dari: L, batal: batal }; buka('pilih'); }
  function daftarPilih() {
    if (!PL.isi.length && mtb() && PL.judul === 'Pilih unit') return '<p class="admUji">Belum ada unit CPS</p>';
    var q = norm(PL.cari).replace(/\s+/g, ''), M = PL.isi.filter(function (x) { return !q || norm(x.v + ' ' + (x.cari || '')).replace(/\s+/g, '').indexOf(q) > -1; }), T = M.slice(0, 80);
    return T.length ? T.map(function (x) { return '<button type="button" data-g="ujAmbil:' + PL.isi.indexOf(x) + '">' + esc(x.v) + (x.s ? '<small>' + esc(x.s) + '</small>' : '') + (x.k ? '<small class="k">' + esc(x.k) + '</small>' : '') + '</button>'; }).join('') + (M.length > T.length ? '<p class="admUji">' + (M.length - T.length) + ' lagi, ketik untuk mencari.</p>' : '') : '<p class="admUji">Tidak ada yang cocok. Nama di luar daftar tidak bisa dipakai.</p>';
  }
  function halPilih() { return '<input class="isian" type="search" id="ujCari" data-u="cari" placeholder="Cari" aria-label="Cari" autocomplete="off" value="' + esc(PL.cari) + '" style="width:100%;margin-bottom:12px"><div class="ujDaftar' + (PL.satu ? ' satu' : '') + '" id="ujDaftar">' + daftarPilih() + '</div>'; }
  /* unit-cps-mtb-19des: di MURATARA pemilih unit form uang jalan lama juga hanya unit CPS (perusahaan kosong = tidak tampil). SERVO tetap semua unit. */
  function unitPilih() { return mtb() ? B.lambung.filter(function (x) { return String(x && (x.perusahaan || x.pt) || '').trim().toUpperCase() === 'CPS'; }) : B.lambung; } /* unit-cps-persis-19des */
  function pilihUnit(jadi, batal) { pilih('Pilih unit', unitPilih().map(function (x) { return { v: x.l, s: x.plat || x.unit, k: x.tunda ? x.tunda.n + ' DO belum disetor' : '', cari: x.plat }; }), jadi, false, batal); }
  function pilihDriver(jadi) { pilih('Pilih driver', B.driver.map(function (x) { return { v: x }; }), jadi, true); }
  function chipDriver(lambung, kini, g) {
    var u = cariUnit(B, lambung), D = ((u && u.drv) || []).slice(); if (kini && !D.some(function (x) { return norm(x) === norm(kini); })) D.unshift(kini);
    return '<div class="ujPil">' + D.map(function (x) { return '<button type="button" class="' + (norm(x) === norm(kini) ? 'on' : '') + '" aria-pressed="' + (norm(x) === norm(kini)) + '" data-g="' + g + ':' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '<button type="button" class="lain" data-g="' + g + 'Cari">' + (D.length ? 'Driver lain' : 'Pilih driver') + '</button></div>';
  }
  function chips(L2, kini, g) { return '<div class="ujPil">' + L2.map(function (x) { var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : x; return '<button type="button" class="' + (String(v) === String(kini) ? 'on' : '') + '" aria-pressed="' + (String(v) === String(kini)) + '" data-g="' + g + ':' + esc(v) + '">' + esc(t) + (Array.isArray(x) && x[2] ? '<small>' + esc(x[2]) + '</small>' : '') + '</button>'; }).join('') + '</div>'; }

  /* ---------- form uang jalan ---------- */
  function mulai(m) { S = m; BK = {}; sibuk = false; cid = kirimT = ''; awal = JSON.stringify([S.v, S.vcr, S.tarikUj, S.rit]); buang = 0; }
  function berubah() { return S && JSON.stringify([S.v, S.vcr, S.tarikUj, S.rit]) !== awal; }
  function bukaBaru() { dari = ''; denganBahan(function () { var sk = J.shiftKerja(); mulai(baru(B, { tgl: sk.tgl, shift: J.ejaanShift(B.shiftAmbil, sk.shift) })); L = 'form'; pilihUnit(function (v) { ubah(S, 'lambung', v); buka('form'); }, true); }); }
  function bukaUbah(r) { denganBahan(function () { mulai(bukaTrip(B, r)); buka('form'); }); }
  /** tanda di layar; keputusan tetap di server (admApp2RaguApp_) */
  function tanda() {
    var t = tarif(S), T = {}, uj = bacaRp(S.v.uangJalan), bo = S.v.hargaBorongan, E = S.edit, n = jumlahRit(S), std = b2((Number(bacaDes(S.v.solarStandar)) || 0) * n), drv = b2(totalSolar(S) - totalKantor(S)), h;
    if (S.v.rute && mtb()) { if (uj === '') T.uj = 'Masih kosong.'; else if (uj < 500000 || uj > 5000000) T.uj = 'Tidak wajar, cek nolnya. Standar Rp ' + rp(BOR_MTB) + '.'; else if (uj !== BOR_MTB) T.uj = 'Beda dari standar Rp ' + rp(BOR_MTB) + '.'; } /* antrean-bayung-19des */
    else if (S.v.rute) {
      if (uj === '') T.uj = 'Masih kosong.'; else if (t && t.uangJalan > 0 && uj !== Number(t.uangJalan)) T.uj = 'Beda dari tarif Rp ' + rp(t.uangJalan) + '.';
      if (bo === '') T.bor = 'Belum dipilih.'; else if (t && [t.b1, t.b2, t.b3].map(Number).indexOf(Number(bo)) < 0 && t.b1 > 0) T.bor = 'Tidak ada di tarif rute ini.';
      if (!totalSolar(S)) T.solar = 'Masih kosong.'; else if (std > 0 && drv > std * 1.25) T.solar = 'Lebih ' + liter(b2(drv - std)) + ' dari standar ' + liter(std) + '. Cek komanya.';
    }
    if (S.v.tglAmbil && (!E || E.tglAmbil !== S.v.tglAmbil)) { h = Math.round((new Date(B.hariIni + 'T00:00:00') - new Date(S.v.tglAmbil + 'T00:00:00')) / 864e5); if (h < 0) T.waktu = 'Tanggal belum lewat.'; else if (h > 2) T.waktu = 'Sudah ' + h + ' hari lalu.'; } else if (!S.v.tglAmbil) T.waktu = 'Tanggal kosong.';
    return T;
  }
  function baris(k, label, nilai, nota, info) {
    return '<div class="admBr" id="ujB_' + k + '"><span class="t"><small>' + label + '</small><span class="n">' + (nilai || '-') + '</span>' + (info ? '<small style="font-weight:600;margin-top:2px">' + info + '</small>' : '') + '<span class="admNota" id="ujN_' + k + '" style="display:' + (nota ? 'block' : 'none') + '">' + esc(nota || '') + '</span></span>' + tb('ujUbah:' + k, 'Ubah', 'tKecil', ' aria-label="Ubah ' + esc(label) + '"') + '</div>';
  }
  function kotakIsi(k, label, isi, nota) { return '<div class="kartu" id="ujK_' + k + '"><h3 class="admJd">' + label + '</h3>' + isi + '<p class="admNota" id="ujN_' + k + '">' + esc(nota || '') + '</p></div>'; }
  function masukan(id, u, v, o) { o = o || {}; return '<input id="' + id + '" class="isian' + (o.kap ? ' admKap' : '') + (salah === u ? ' admSalah' : '') + '" data-u="' + u + '" autocomplete="off"' + (o.tgl ? ' type="date"' : o.angka ? ' inputmode="' + o.angka + '"' : ' spellcheck="false"') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + ' aria-label="' + esc(o.l || '') + '" value="' + esc(v) + '" style="width:100%">'; }
  function nomorTampil(v) { return v.retur ? 'Sisa solar retur, sudah di tangki' : String(v.no).trim() || (S.edit ? 'Tanpa nomor voucher' : 'No. voucher otomatis'); }
  function isiSolar() {
    var biasa = S.vcr.filter(function (v) { return !v.retur; }).length;
    return S.vcr.map(function (v, i) {
      if (v.retur) return '<div class="ujVcr"><div><b>' + liter(v.l) + '</b> sisa solar retur ' + esc(v.lambung) + ' dari ' + esc(v.dari) + ' (' + tgl(v.tgl) + '). Sudah di tangki, ikut dihitung solar driver ini.</div>' + tb('ujVHapus:' + i, 'Jangan pakai') + '</div>';
      return '<div class="ujVcr"><div class="baris"><div><label for="ujL_' + i + '">Liter</label>' + masukan('ujL_' + i, 'vl:' + i, v.l === '' ? '' : String(v.l).replace('.', ','), { angka: 'decimal', l: 'Liter voucher ' + (i + 1) }) + '</div><div><label for="ujV_' + i + '">No. voucher</label>' + masukan('ujV_' + i, 'vn:' + i, v.no, { ph: S.edit ? '' : 'Kosong = otomatis', l: 'Nomor voucher ' + (i + 1) }) + '</div></div>'
        + '<div class="segmen" role="group" aria-label="Ditanggung">' + [['', 'Driver'], ['1', 'Kantor']].map(function (x) { return '<button type="button" class="' + (!!v.kantor === !!x[0] ? 'on' : '') + '" aria-pressed="' + (!!v.kantor === !!x[0]) + '" data-g="ujVOleh:' + i + ':' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' + (biasa > 1 ? tb('ujVHapus:' + i, 'Hapus voucher ini') : '') + '</div>';
    }).join('') + tb('ujVTambah', 'Tambah voucher', 'tKecil', ' style="width:100%;min-height:48px"') + '<div style="margin-top:12px"><label class="admLb" for="ujStd">Solar standar per rit (liter)</label>' + masukan('ujStd', 'solarStandar', S.v.solarStandar, { angka: 'decimal', l: 'Solar standar per rit' }) + '</div>';
  }
  function ringkas() {
    var n = jumlahRit(S), but = butuhUj(S), tr = totalTarikUj(S), ts = totalSolar(S), tk = totalKantor(S), std = b2((Number(bacaDes(S.v.solarStandar)) || 0) * n), sel = b2(ts - tk - std), lr = S.vcr.reduce(function (a, v) { return a + (v.retur ? Number(v.l) || 0 : 0); }, 0);
    function br(a, b, k) { return '<div class="ujTot' + (k ? ' besar' : '') + '"><span>' + a + '</span><b>' + b + '</b></div>'; }
    if (mtb()) return br('Total = borongan × rit', 'Rp ' + rp(bacaRp(S.v.uangJalan)) + ' × ' + n + ' rit') + br(S.edit ? 'Uang jalan' : 'Uang tunai keluar', 'Rp ' + rp(but - tr), 1) + (tr ? br('Dari saldo retur', 'Rp ' + rp(tr)) : '') + br('Solar & voucher', S.edit && (Number(S.edit.solar) || S.edit.voucher) ? 'Tetap seperti tersimpan' : 'Tidak dipakai'); /* antrean-bayung-19des */
    return (n > 1 ? br('Jumlah rit', n + ' rit = ' + n + ' baris, 1 kwitansi') : '') + br(S.edit ? 'Uang jalan' : 'Uang tunai keluar', 'Rp ' + rp(but - tr), 1) + (tr ? br('Dari saldo retur', 'Rp ' + rp(tr)) : '') + (n > 1 ? br('Per rit', 'Rp ' + rp(bacaRp(S.v.uangJalan)) + ' · ' + (function (a) { return a.every(function (x) { return x === a[0]; }) ? liter(a[0]) : a.map(liter).join(' + '); })(bagiSolar(S).solar)) : '') + br('Solar', liter(ts) + (lr ? ', ' + liter(lr) + ' sudah di tangki' : '')) + (tk ? br('Ditanggung kantor', liter(tk)) : '') + (std && ts ? br('Selisih standar', sel > 0 ? '+' + liter(sel) + ' (lebih)' : sel < 0 ? liter(sel) + ' (hemat)' : 'Pas') : '');
  }
  function infoTarif() {
    var t = tarif(S); if (!S.v.rute) return ''; if (t) return t.tebakan ? 'Tarif rute ini masih tebakan dari data lama.' : '';
    return tarifRute(B, S.v.rute).length ? 'Tarif rute ini dibedakan per jenis unit / jalur. Pilih jenis unit dan jalurnya.' : 'Rute ini belum punya tarif. Isi uang jalan sendiri.';
  }
  function halForm() {
    var v = S.v, u = cariUnit(B, v.lambung), E = S.edit, T = tanda(), t = tarif(S), bo = [], sem = B.sembunyi || [], jl = daftarJalur(S), tds = u && u.tunda ? u.tunda.isi.filter(function (x) { return !E || x.id !== E.id; }) : [], nT = u && u.tunda ? u.tunda.n - (u.tunda.isi.length - tds.length) : 0, SL = saldoUj(S), h = '', rt, lama;
    if (v.jalur && jl.indexOf(v.jalur) < 0) jl = jl.concat([v.jalur]); if (t) [t.b1, t.b2, t.b3].forEach(function (x, i) { if (x > 0) bo.push([String(Number(x)), 'Rp ' + rp(x), 'Borongan ' + (i + 1)]); }); if (v.hargaBorongan && !bo.some(function (x) { return x[0] === v.hargaBorongan; })) bo.push([v.hargaBorongan, 'Rp ' + rp(v.hargaBorongan), 'Lainnya']);
    /* kolom yang belum terisi langsung terbuka, sisanya cukup dicek */
    var bk = function (k, kosong) { return !!(BK[k] || (kosong && v.rute)); }, otoT = function (k) { return S.oto[k] ? 'Dari tarif' : E ? '' : 'Diketik'; };
    if (pesan) h += '<div class="admInfo ' + pesanKls + '" role="alert">' + esc(pesan) + (X && X.bentrok ? '<br>' + tb('ujSegarkan', 'Muat ulang data', 'tKecil', ' style="margin-top:8px;min-height:44px"') : '') + '</div>';
    if (E && (E.rit > 1)) h += '<div class="admInfo k">Pengambilan ini ' + E.rit + ' rit. Yang diubah cuma ' + esc(E.id) + '.</div>'; if (E && E.bayar) h += '<div class="admInfo k">Gaji trip ini sudah dibayar (' + esc(E.bayar.periode) + ').</div>';
    h += '<div class="kartu"><div class="admBr"><span class="t"><small>Unit</small><span class="n">' + (esc(v.lambung) || 'Belum dipilih') + '</span>' + (v.nopol ? '<small style="margin-top:2px">' + esc(v.nopol) + '</small>' : '') + '</span>' + tb('ujUnit', v.lambung ? 'Ganti' : 'Pilih unit') + '</div>'
      + (nT > 0 ? '<div class="admInfo k" style="margin:8px 0 0"><b>' + nT + ' DO unit ini belum disetor</b>' + tds.map(function (x) { return '<br>' + esc(x.id) + ' · ' + tgl(x.tgl) + ' · ' + esc(x.driver) + (x.umur > 0 ? ' · ' + x.umur + ' hari' : ' · hari ini'); }).join('') + (nT > tds.length ? '<br>dan ' + (nT - tds.length) + ' lagi' : '') + '</div>' : '') + '</div>';
    if (v.lambung) h += kotakIsi('driver', 'Driver', chipDriver(v.lambung, v.driver, 'ujDrv'), salah === 'driver' ? 'Pilih driver dari daftar.' : '');
    rt = B.rute.slice(0, 6); if (v.rute && !rt.some(function (x) { return norm(x) === norm(v.rute); })) rt.unshift(v.rute); lama = B.rute.length > rt.length;
    if (v.lambung) h += '<div class="kartu" id="ujK_rute"><h3 class="admJd">Rute</h3>' + chips(rt, v.rute, 'ujRute') + (lama ? '<div class="ujPil" style="margin-top:8px"><button type="button" class="lain" data-g="ujRuteCari">Rute lain</button></div>' : '') + '<p class="admNota">' + (salah === 'rute' ? 'Pilih rutenya.' : '') + '</p>'
      + (jl.length && sem.indexOf('jalur') < 0 ? '<h3 class="admJd" style="margin-top:14px">Jalur</h3>' + chips(jl, v.jalur, 'ujJalur') : '') + '</div>';
    if (v.rute && !E) h += '<div class="kartu"><h3 class="admJd">Jumlah rit diambil</h3><div class="ujRit">' + tb('ujRit:-1', '−', 'tKecil', ' aria-label="Kurangi rit"' + (S.rit <= 1 ? ' disabled' : '')) + '<b aria-live="polite">' + S.rit + ' rit</b>' + tb('ujRit:1', '+', 'tKecil', ' aria-label="Tambah rit"' + (S.rit >= 5 ? ' disabled' : '')) + '</div></div>';
    if (v.rute) {
      var M = mtb(), info = M ? '' : infoTarif(), j = ''; if (info) h += '<div class="admInfo k">' + esc(info) + '</div>'; /* antrean-bayung-19des: MURATARA tanpa kotak borongan per ton & solar */
      var oUj = bk('uj', v.uangJalan === ''), oBo = !M && bk('bor', v.hargaBorongan === '' && bo.length), oSo = !M && bk('solar', !totalSolar(S)), oWa = bk('waktu', !v.tglAmbil || !v.shiftAmbil), oUn = bk('unit', !v.jenisUnit);
      if (oUj && M) h += kotakIsi('uj', 'Uang borongan per rit', masukan('ujUj', 'uangJalan', v.uangJalan, { angka: 'numeric', ph: 'Rupiah', l: 'Uang borongan per rit' }) + (bacaRp(v.uangJalan) !== BOR_MTB ? tb('ujTarif', 'Pakai standar Rp ' + rp(BOR_MTB), 'tKecil', ' style="margin-top:8px;min-height:46px"') : '<p class="admUji" style="margin:8px 0 0">Standar Rp ' + rp(BOR_MTB) + ' per rit. Boleh diubah. Tanpa voucher dan solar.</p>'), T.uj);
      else if (oUj) h += kotakIsi('uj', 'Uang jalan per rit', masukan('ujUj', 'uangJalan', v.uangJalan, { angka: 'numeric', ph: 'Rupiah', l: 'Uang jalan per rit' }) + (t && t.uangJalan > 0 && bacaRp(v.uangJalan) !== Number(t.uangJalan) ? tb('ujTarif', 'Pakai tarif Rp ' + rp(t.uangJalan), 'tKecil', ' style="margin-top:8px;min-height:46px"') : ''), T.uj);
      if (oBo) h += kotakIsi('bor', 'Borongan per ton', bo.length ? chips(bo, v.hargaBorongan, 'ujBor') : '<p class="admUji">Rute ini belum punya pilihan borongan di Tarif Rute.</p>', T.bor);
      if (oSo) h += kotakIsi('solar', 'Solar dan voucher', isiSolar(), T.solar);
      if (oWa) h += kotakIsi('waktu', 'Tanggal dan shift', masukan('ujTgl', 'tglAmbil', v.tglAmbil, { tgl: 1, l: 'Tanggal ambil' }) + '<div style="margin-top:10px">' + chips(B.shiftAmbil, v.shiftAmbil, 'ujShift') + '</div>', T.waktu);
      if (oUn) h += kotakIsi('unit', 'Jenis unit' + (sem.indexOf('room') < 0 ? ', plat, ROOM' : ' dan plat'), chips(jenisAda(v.jenisUnit), v.jenisUnit, 'ujJenis') + '<div class="admGrid" style="margin-top:12px"><div><label for="ujPlat">Plat nomor</label>' + masukan('ujPlat', 'nopol', v.nopol, { kap: 1, l: 'Plat nomor' }) + '</div>' + (sem.indexOf('room') < 0 ? '<div><label for="ujRoom">ROOM</label>' + pilihan('ujRoom', 'room', B.room, v.room) + '</div>' : '') + '<div><label for="ujUnitJ">Unit</label>' + pilihan('ujUnitJ', 'unit', B.unit, v.unit) + '</div></div>', v.jenisUnit ? '' : 'Pilih jenis unit supaya tarifnya pas.');
      if (BK.kwt) h += kotakIsi('kwt', 'No. kwitansi', masukan('ujKwt', 'kwitansi', v.kwitansi, { ph: E ? '' : 'Kosong = otomatis', l: 'Nomor kwitansi' }));
      if (SL.length && !E) h += '<div class="kartu"><h3 class="admJd">Saldo uang jalan retur di kantor</h3>' + SL.map(function (r) { var ak = S.tarikUj[r.id] > 0; return '<div class="admBr"><span class="t"><small>' + esc(r.driver) + ' · ' + esc(r.lambung) + ' · ' + tgl(r.tgl) + '</small><span class="n">Rp ' + rp(r.saldoUj) + '</span>' + (ak ? '<span class="chip hijau">Dipakai Rp ' + rp(S.tarikUj[r.id]) + '</span>' : '') + '</span>' + tb('ujTarik:' + r.id, ak ? 'Batal pakai' : 'Pakai') + '</div>'; }).join('') + '</div>';
      if (!oUj) j += baris('uj', M ? 'Uang borongan per rit' : 'Uang jalan' + (S.rit > 1 ? ' per rit' : ''), 'Rp ' + rp(bacaRp(v.uangJalan)), T.uj, M ? (S.oto.uangJalan ? 'Standar, boleh diubah' : 'Diketik') : otoT('uangJalan'));
      if (!oBo && !M) j += baris('bor', 'Borongan per ton', v.hargaBorongan ? 'Rp ' + rp(v.hargaBorongan) : '-', T.bor, otoT('hargaBorongan'));
      if (!oSo && !M) j += baris('solar', 'Solar', liter(totalSolar(S)), T.solar, S.vcr.filter(function (x) { return x.l !== '' || x.no; }).map(function (x) { return (S.vcr.length > 1 ? liter(x.l) + ' ' : '') + esc(nomorTampil(x)) + (x.kantor ? ' (kantor)' : ''); }).join('<br>'));
      if (!BK.kwt) j += baris('kwt', 'No. kwitansi', esc(v.kwitansi) || (E ? '-' : 'Otomatis'), '');
      if (!oWa) j += baris('waktu', 'Tanggal dan shift', tgl(v.tglAmbil) + (v.shiftAmbil ? ' · ' + esc(v.shiftAmbil) : ''), T.waktu);
      if (!oUn) j += baris('unit', 'Jenis unit', esc([v.jenisUnit, sem.indexOf('room') < 0 ? v.room : ''].filter(Boolean).join(' · ')), '');
      if (j) h += '<div class="kartu"><h3 class="admJd">Terisi otomatis, cukup dicek</h3>' + j + '</div>'; h += '<div class="kartu" id="ujRingkas">' + ringkas() + '</div>';
    }
    return '<div class="ujSempit">' + h + '</div>' + (v.lambung && v.rute ? '<div class="admBawah">' + tb('ujSimpan', sibuk ? 'Menyimpan…' : E ? 'Simpan perubahan' : 'Simpan uang jalan', 'tUtama', sibuk ? ' disabled' : '') + '</div>' : '');
  }
  function jenisAda(v) { var d = []; B.tarif.forEach(function (t) { if (t.jenis && d.indexOf(t.jenis) < 0) d.push(t.jenis); }); B.lambung.forEach(function (x) { if (x.jenis && d.indexOf(x.jenis) < 0) d.push(x.jenis); }); ['TRINTIN', 'TRONTON'].forEach(function (x) { if (d.indexOf(x) < 0) d.push(x); }); if (v && d.indexOf(v) < 0) d.push(v); return d; }
  function pilihan(id, u, D, v) { return '<select id="' + id + '" class="isian" data-u="' + u + '" style="width:100%"><option value=""></option>' + (v && D.indexOf(v) < 0 ? [v] : []).concat(D).map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>'; }
  /** perbarui tanda & total tanpa menggambar ulang (ketikan & ketukan tidak hilang) */
  function segarkan() {
    if (L !== 'form' || !S) return; var T = tanda(), r = document.getElementById('ujRingkas'); ['uj', 'bor', 'solar', 'waktu'].forEach(function (k) { var e = document.getElementById('ujN_' + k); if (e) { e.textContent = T[k] || ''; if (e.tagName === 'SPAN') e.style.display = T[k] ? 'block' : 'none'; } }); if (r) r.innerHTML = ringkas(); r = document.getElementById('ujAngkaK'); if (r) r.innerHTML = angkaForm();
  }

  /* ---------- menyimpan (satu jalur untuk semua) ---------- */
  function keAtas(k) { var e = document.getElementById(k); if (e) { e.scrollIntoView({ block: 'center' }); var f = e.querySelector('button,input'); if (f) f.focus({ preventScroll: true }); } }
  function tampilPesan() { var a = document.activeElement; if (a && a.blur) a.blur(); gambar(true); }
  /** isi sama = cid sama: kirim ulang sesudah sinyal putus tidak mencatat dua kali */
  function kirim(fn, d, jadi, yakin) {
    if (sibuk) return; var isi = JSON.stringify([fn, d]), l0 = L, no = ++urut; if (kirimT !== isi) { kirimT = isi; cid = J.cidBaru(); } d = JSON.parse(isi)[1]; d.cid = cid; d.periode = d.periode || J.periode(); if (yakin) d.yakin = yakin; sibuk = true; pesan = ''; X = null; gambar();
    J.panggil(fn, d, 120000).then(function (h) {
      if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== l0) return; if (J.habisSesi(h)) return;
      if (h.tanya) { gambar(); return J.tanya({ judul: 'Cek dulu sebelum disimpan', isi: h.tanya, ya: function () { var asli = JSON.parse(isi)[1]; kirim(fn, asli, jadi, h.kunci); } }); }
      if (!h.ok) { pesan = h.pesan || 'Gagal menyimpan.'; pesanKls = h.maintenance ? 'k' : 'm'; X = { bentrok: !!h.bentrok }; salah = h.kolom || ''; return tampilPesan(); }
      kirimT = ''; B = null; J.berubah(h); jadi(h);
    }, function (e) { if (no !== urut) return; sibuk = false; if (!J.hidup() || L !== l0) return; pesan = e.message + ' Isian masih ada di sini. Simpan lagi, tidak akan tercatat dua kali.'; tampilPesan(); });
  }
  function simpan() {
    var v = S.v, p, E = S.edit; salah = ''; if (!v.tglAmbil) { BK.waktu = 1; gambar(); return keAtas('ujK_waktu'); } if (!v.driver) { salah = 'driver'; gambar(); return keAtas('ujK_driver'); } if (!v.rute) { salah = 'rute'; gambar(); return keAtas('ujK_rute'); }
    p = kiriman(S); if (E) { p.id = E.id; p.sidik = E.sidikUj; p.periode = E.periode; }
    var ujM = bacaRp(v.uangJalan); if (mtb() && !S.yakinBor && (ujM === '' || ujM < 500000 || ujM > 5000000)) return J.tanya({ judul: 'Cek uang borongan', isi: ['Rp ' + rp(ujM || 0) + ' per rit ' + (!(ujM > 0) ? 'masih kosong' : ujM < 500000 ? 'di bawah Rp 500.000' : 'di atas Rp 5.000.000') + '. Standar Rp ' + rp(BOR_MTB) + '.', 'Sudah benar?'], teksYa: 'Ya, nominal benar', ya: function () { if (S) { S.yakinBor = 1; simpan(); } } }); /* antrean-bayung-19des */
    kirim('ujSimpan', p, function (h) { HS = { judul: E ? 'Perubahan tersimpan' : 'Uang jalan tersimpan', trip: h.trip, ids: h.ids, nomor: h.nomor, peringatan: h.peringatan, baru: !E, kw: 1 }; S = null; buka('hasil'); bahanDiam(); });
  }

  /* ---------- hasil ---------- */
  function halHasil() {
    var h = HS, r = h.trip && h.trip[0], vs = r && r.voucher && !/^RETUR$/i.test(r.voucher), id = r ? r.id : '', W = W3();
    if (W && !/batal/i.test(h.judul)) { var cet = (h.kw && r && r.kwitansi && r.uangJalan > 0 ? tb('ujCetak:kw:' + id, W.ikon('unduh') + 'Cetak kwitansi', 'polos') : '') + (h.kw && vs ? tb('ujCetak:vs:' + id, W.ikon('unduh') + 'Cetak voucher', 'polos') : '') + (h.vcr ? tb('ujCetak:vcr:' + h.vcr, W.ikon('unduh') + 'Cetak voucher', 'polos') : '');
      return W.sukses({ judul: h.judul, nama: r ? r.lambung + ' · ' + r.driver : h.teks || '', ket: (h.ids || []).join(', '), angkaHtml: r ? W.rupiah(h.trip.reduce(function (a, x) { return a + (Number(x.uangJalan) || 0); }, 0)) : '', rinci: r ? [['Kwitansi', esc(r.kwitansi || '-')], ['Solar', esc(liter(b2(h.trip.reduce(function (a, x) { return a + (Number(x.solar) || 0); }, 0))))], ['Voucher', esc(r.voucher || '-')]].concat(h.trip.length > 1 ? [['Jumlah rit', h.trip.length + ' rit']] : []) : h.nomor && h.nomor.voucher ? [['Voucher', esc(h.nomor.voucher)]] : [],
        tombolHtml: (h.peringatan ? W.pesan('awas', 'Perhatikan', esc(h.peringatan)) : '') + (cet ? '<div class="w3-duaT">' + cet + '</div>' : '') + (h.baru ? tb(h.vcr ? 'ujVsBaru' : 'ujBaru', h.vcr ? 'Voucher berikutnya' : 'Uang jalan berikutnya', 'w3-taut') : ''), bawah: [{ t: 'Selesai', attr: 'data-g="ujSelesai"' }] }); }
    return '<div class="ujSempit"><div class="kartu" style="text-align:center"><div style="color:var(--tHijau);font-size:20px;font-weight:800;margin:6px 0">' + esc(h.judul) + '</div><p style="margin:0 0 4px;line-height:1.5">' + (r ? esc(r.lambung) + ' · ' + esc(r.driver) + '<br>' : '') + esc((h.ids || []).join(', ') || h.teks || '') + '</p></div>' + (h.peringatan ? '<div class="admInfo m" role="alert">' + esc(h.peringatan) + '</div>' : '')
      + (r ? '<div class="kartu"><div class="ujTot besar"><span>Uang jalan' + (h.trip.length > 1 ? ' × ' + h.trip.length : '') + '</span><b>Rp ' + rp(h.trip.reduce(function (a, x) { return a + (Number(x.uangJalan) || 0); }, 0)) + '</b></div><div class="ujTot"><span>Kwitansi</span><b>' + esc(r.kwitansi || '-') + '</b></div><div class="ujTot"><span>Solar</span><b>' + liter(b2(h.trip.reduce(function (a, x) { return a + (Number(x.solar) || 0); }, 0))) + '</b></div><div class="ujTot"><span>Voucher</span><b>' + esc(r.voucher || '-') + '</b></div></div>' : h.nomor && h.nomor.voucher ? '<div class="kartu"><div class="ujTot besar"><span>Voucher</span><b>' + esc(h.nomor.voucher) + '</b></div></div>' : '')
      + '<div class="ujAksi">' + (h.kw && r && r.kwitansi && r.uangJalan > 0 ? tb('ujCetak:kw:' + id, 'Cetak kwitansi', 'tKecil') : '') + (h.kw && vs ? tb('ujCetak:vs:' + id, 'Cetak voucher', 'tKecil') : '') + (h.vcr ? tb('ujCetak:vcr:' + h.vcr, 'Cetak voucher', 'tKecil penuh') : '') + (h.baru ? tb(h.vcr ? 'ujVsBaru' : 'ujBaru', h.vcr ? 'Voucher berikutnya' : 'Uang jalan berikutnya', 'tKecil penuh') : '') + '</div></div><div class="admBawah">' + tb('ujSelesai', 'Selesai', 'tUtama') + '</div>';
  }

  /* ---------- voucher solar saja ---------- */
  function bukaVs(v) { denganBahan(function () { var sk = J.shiftKerja(); sibuk = false; cid = kirimT = ''; AK = { vs: 1, lama: v || null, d: v ? { tgl: v.tgl, shift: v.shift, lambung: v.lambung, driver: v.driver, voucher: v.voucher, solar: String(v.solar).replace('.', ','), tanggung: v.tanggung === 'KANTOR' ? 'KANTOR' : 'DRIVER', ket: v.ket || '' } : { tgl: sk.tgl, shift: J.ejaanShift(B.shiftAmbil, sk.shift), lambung: '', driver: '', voucher: '', solar: '', tanggung: 'DRIVER', ket: '' }, buka: {} }; awal = JSON.stringify(AK.d); buang = 0; if (v) return buka('vs'); L = 'vs'; pilihUnit(function (x) { AK.d.lambung = x; buka('vs'); }, true); }); }
  function halVs() {
    var d = AK.d, bk = AK.buka; return '<div class="ujSempit">' + (pesan ? '<div class="admInfo ' + pesanKls + '" role="alert">' + esc(pesan) + (X && X.bentrok ? '<br>' + tb('ujSegarkan', 'Muat ulang data', 'tKecil', ' style="margin-top:8px;min-height:44px"') : '') + '</div>' : '') + '<div class="kartu"><div class="admBr"><span class="t"><small>Unit</small><span class="n">' + (esc(d.lambung) || 'Belum dipilih') + '</span></span>' + tb('ujVsUnit', d.lambung ? 'Ganti' : 'Pilih unit') + '</div></div>'
      + '<div class="kartu" id="ujK_solar"><h3 class="admJd">Solar (liter)</h3>' + masukan('ujVsL', 'vs:solar', d.solar, { angka: 'decimal', l: 'Solar liter' }) + '<p class="admNota">' + (salah === 'solar' ? 'Isi jumlah liternya.' : '') + '</p><h3 class="admJd" style="margin-top:14px">Ditanggung</h3><div class="segmen">' + [['DRIVER', 'Driver'], ['KANTOR', 'Kantor']].map(function (x) { return '<button type="button" class="' + (d.tanggung === x[0] ? 'on' : '') + '" aria-pressed="' + (d.tanggung === x[0]) + '" data-g="ujVsOleh:' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><p class="admUji" style="margin:8px 0 0">' + (d.tanggung === 'DRIVER' ? 'Dipotong dari gaji driver.' : 'Tidak dipotong dari gaji driver.') + '</p></div>'
      + kotakIsi('driver', 'Driver' + (d.tanggung === 'KANTOR' ? ' (boleh kosong)' : ''), chipDriver(d.lambung, d.driver, 'ujVsDrv'), salah === 'driver' ? 'Pilih driver, atau ganti ke Kantor.' : '')
      + (bk.waktu ? kotakIsi('waktu', 'Tanggal dan shift', masukan('ujVsT', 'vs:tgl', d.tgl, { tgl: 1, l: 'Tanggal' }) + '<div style="margin-top:10px">' + chips(B.shiftAmbil, d.shift, 'ujVsShift') + '</div>') : '') + (bk.no ? kotakIsi('no', 'No. voucher', masukan('ujVsN', 'vs:voucher', d.voucher, { ph: AK.lama ? '' : 'Kosong = otomatis', l: 'Nomor voucher' })) : '') + (bk.ket ? kotakIsi('ket', 'Keterangan', masukan('ujVsK', 'vs:ket', d.ket, { l: 'Keterangan' })) : '')
      + (bk.waktu && bk.no && bk.ket ? '' : '<div class="kartu"><h3 class="admJd">Terisi otomatis, cukup dicek</h3>' + (bk.waktu ? '' : baris('waktu', 'Tanggal dan shift', tgl(d.tgl) + (d.shift ? ' · ' + esc(d.shift) : ''))) + (bk.no ? '' : baris('no', 'No. voucher', esc(d.voucher) || (AK.lama ? '-' : 'Otomatis'))) + (bk.ket ? '' : baris('ket', 'Keterangan', esc(d.ket) || 'Tidak ada')) + '</div>') + '</div><div class="admBawah">' + tb('ujVsSimpan', sibuk ? 'Menyimpan…' : AK.lama ? 'Simpan perubahan' : 'Simpan voucher', 'tUtama', sibuk ? ' disabled' : '') + '</div>';
  }
  function simpanVs() {
    var d = AK.d, p = { data: Object.assign({}, d, { solar: bacaDes(d.solar) }) }, ed = AK.lama; salah = ''; if (!(p.data.solar > 0)) { salah = 'solar'; gambar(); return keAtas('ujK_solar'); } if (d.tanggung === 'DRIVER' && !d.driver) { salah = 'driver'; gambar(); return keAtas('ujK_driver'); }
    if (ed) { p.id = ed.id; p.sidik = ed.sidik; } kirim('ujVoucher', p, function (h) { HS = { judul: ed ? 'Perubahan voucher tersimpan' : 'Voucher tersimpan', teks: d.lambung + (d.driver ? ' · ' + d.driver : '') + ' · ' + liter(p.data.solar), nomor: h.nomor || { voucher: d.voucher }, vcr: h.id, baru: !ed }; AK = null; buka('hasil'); bahanDiam(); });
  }

  /* ---------- menu satu trip / satu voucher ---------- */
  function bukaTripId(id, ke) { dari = ke || ''; L = 'trip'; AK = null; J.masuk(); gambar(true); minta('ujSatu', { id: id, periode: J.periode() }, function (h) { AK = { r: h.trip }; gambar(true); }); }
  function bukaVcr(id, ke) { dari = ke || ''; L = 'trip'; AK = null; J.masuk(); gambar(true); minta('ujSatu', { vcr: id, periode: J.periode() }, function (h) { AK = { v: h.voucher }; gambar(true); }); }
  function tombolTrip(r, isi) {
    var biasa = r.st !== 'retur' && r.st !== 'kejadian', kw = r.kwitansi && Number(r.uangJalan) > 0, vs = r.voucher && !/^RETUR$/i.test(r.voucher), L2 = [];
    if (kw) L2.push(tb('ujCetak:kw:' + r.id, 'Cetak kwitansi')); if (vs) L2.push(tb('ujCetak:vs:' + r.id, 'Cetak voucher'));
    if (isi && !r.batal && r.st !== 'retur') L2.push(tb('ujEdit', 'Ubah uang jalan')); if (isi && r.batal && !/DIGABUNG KE/i.test(r.keterangan || '')) L2.push(tb('ujPulih', 'Pulihkan trip'));
    if (isi && !r.batal && r.bisaGabung) L2.push(tb('ujGabung', 'Gabung 2 tiket BSR')); if (isi && !r.batal && r.gabung) L2.push(tb('ujPisah', 'Pisah lagi jadi 2 tiket')); if (isi && !r.batal && biasa && !r.gabung) L2.push(tb('ujBatal', 'Batalkan trip', 'tKecil', ' style="color:var(--tMerah)"'));
    return '<div class="ujAksi">' + L2.join('') + '</div>';
  }
  function halTrip() {
    if (!AK) return galat ? bagGalat() : bagMuat('Memuat trip…'); var r = AK.r, v = AK.v, isi = J.isiBoleh() || (B && B.saya && B.saya.isi);
    if (v) return '<div class="ujSempit"><div class="kartu"><div class="ujTot besar"><span>' + esc(v.lambung) + '</span><b>' + liter(v.solar) + '</b></div><div class="ujTot"><span>Voucher</span><b>' + esc(v.voucher || '-') + '</b></div><div class="ujTot"><span>Driver</span><b>' + esc(v.driver || '-') + '</b></div><div class="ujTot"><span>Ditanggung</span><b>' + esc(v.tanggung) + '</b></div><div class="ujTot"><span>Tanggal</span><b>' + tgl(v.tgl) + (v.shift ? ' · ' + esc(v.shift) : '') + '</b></div>' + (v.ket ? '<div class="ujTot"><span>Keterangan</span><b>' + esc(v.ket) + '</b></div>' : '') + '</div>' + pesanHtml()
      + '<div class="ujAksi">' + (v.voucher ? tb('ujCetak:vcr:' + v.id, 'Cetak voucher') : '') + (isi && !v.batal ? tb('ujVsUbah', 'Ubah') + tb('ujVsBatal', sibuk ? 'Membatalkan…' : 'Batalkan voucher', 'tKecil', ' style="color:var(--tMerah)"' + (sibuk ? ' disabled' : '')) : '') + '</div>' + (v.batal ? '<div class="admInfo m">Voucher ini sudah dibatalkan.</div>' : '') + '</div>';
    return '<div class="ujSempit"><div class="kartu"><div class="admTrip" style="box-shadow:none;border:0;padding:0;cursor:default"><span class="a"><b>' + esc(r.lambung) + ' · ' + esc(r.driver) + '</b>' + (r.batal ? '<span class="chip merah">Batal</span>' : J.chipSt(r)) + '</span></div>' + J.ringkasTrip(r) + (r.keterangan ? '<div class="admInfo" style="margin:12px 0 0">' + esc(r.keterangan) + '</div>' : '') + '</div>' + pesanHtml() + tombolTrip(r, isi) + '<p class="admUji">Retur dan kejadian masih di halaman web.</p></div>';
  }
  function pesanHtml() { return pesan ? '<div class="admInfo ' + pesanKls + '" role="alert">' + esc(pesan) + (X && X.bentrok ? '<br>' + tb('ujSegarkan', 'Muat ulang data', 'tKecil', ' style="margin-top:8px;min-height:44px"') : '') + '</div>' : ''; }
  function bukaAlasan(pulih) { AK.pulih = pulih; AK.alasan = ''; AK.lain = ''; AK.bukaLain = false; kirimT = ''; buka('alasan'); }
  function halAlasan() {
    var r = AK.r, D = ALASAN[AK.pulih ? 'pulih' : 'batal']; return '<div class="ujSempit">' + pesanHtml() + '<div class="kartu"><b>' + esc(r.id) + ' · ' + esc(r.lambung) + ' · ' + esc(r.driver) + '</b><p class="admUji" style="margin:6px 0 0">' + (AK.pulih ? 'Trip dihitung lagi dan masuk daftar Menunggu DO.' : 'Uang jalan Rp ' + rp(r.uangJalan) + ' dan solar ' + liter(r.solar) + ' tidak dihitung lagi. Bisa dipulihkan.') + '</p></div>'
      + '<div class="kartu" id="ujK_alasan"><h3 class="admJd">Alasannya?</h3><div class="ujPil">' + D.map(function (x) { var a = !AK.bukaLain && AK.alasan === x; return '<button type="button" class="' + (a ? 'on' : '') + '" aria-pressed="' + a + '" data-g="ujAlasan:' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '<button type="button" class="lain' + (AK.bukaLain ? ' on' : '') + '" data-g="ujAlasanLain">Lainnya, ketik sendiri</button></div>' + (AK.bukaLain ? '<div style="margin-top:10px">' + masukan('ujAls', 'alasan', AK.lain, { l: 'Alasan' }) + '</div>' : '') + '<p class="admNota">' + (salah === 'alasan' ? 'Pilih alasannya dulu.' : '') + '</p></div></div>'
      + '<div class="admBawah">' + tb('ujBatalYa', sibuk ? 'Menyimpan…' : AK.pulih ? 'Pulihkan trip ini' : 'Batalkan trip ini', 'tUtama', sibuk ? ' disabled' : '') + '</div>';
  }
  function kirimBatal() {
    var r = AK.r, p = AK.pulih, a = (AK.bukaLain ? AK.lain : AK.alasan).trim(); salah = ''; if (!a) { salah = 'alasan'; return gambar(); }
    kirim('ujBatal', { id: r.id, sidik: r.sidikUj, alasan: a, pulihkan: p, periode: J.periode() }, function () { HS = { judul: p ? 'Trip dipulihkan' : 'Trip dibatalkan', teks: r.id + ' · ' + r.lambung + ' · ' + r.driver }; AK = null; buka('hasil'); bahanDiam(); });
  }
  /* ---------- gabung 2 BSR ---------- */
  function bukaGabung() { GB = { r: AK.r, calon: null, pr: null, b: '' }; buka('gabung'); minta('ujCalon', { id: GB.r.id, periode: J.periode() }, function (h) { GB.calon = h.calon; gambar(true); }); }
  function halGabung() {
    var g = GB, p = g.pr; if (!g.calon) return galat ? bagGalat() : bagMuat('Mencari tiket pasangannya…');
    if (!g.calon.length) return '<div class="kartu"><div class="kosong">Tidak ada tiket BSR lain yang cocok.<br><small>Driver, unit, dan tanggal ambilnya harus sama, dan dua-duanya belum ada DO. Yang sudah ada DO digabung di halaman web.</small></div></div>';
    return '<div class="ujSempit">' + pesanHtml() + '<div class="kartu"><h3 class="admJd">Gabung ' + esc(g.r.id) + ' dengan</h3>' + chips(g.calon.map(function (x) { return [x.id, x.id, tgl(x.tgl) + ' ' + (x.shift || '') + ' · UJ Rp ' + rp(x.uj) + ' · ' + liter(x.solar)]; }), g.b, 'ujPasang') + '</div>' + (galat ? bagGalat() : muat ? bagMuat('Menghitung…') : p ? '<div class="kartu"><h3 class="admJd">Jadi 1 tiket ' + esc(p.c.rute) + '</h3>' + [['Uang jalan', 'Rp ' + rp(p.c.uj)], ['Sudah diterima driver', 'Rp ' + rp(p.c.ujAsli)], ['Solar', liter(p.c.solar)], ['Solar standar', liter(p.c.std)], ['Borongan per ton', 'Rp ' + rp(p.c.hb)]].map(function (x) { return '<div class="ujTot"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' + (p.peringatan || []).map(function (x) { return '<div class="admInfo m" role="alert">' + esc(x) + '</div>'; }).join('') + '<p class="admUji">DO 107 - PORT nanti disetor di tiket gabungan ini. Dua tiket BSR tidak dihapus, bisa dipisah lagi.</p>' : '') + '</div>' + (p ? '<div class="admBawah">' + tb('ujGabungYa', sibuk ? 'Menggabung…' : 'Gabungkan', 'tUtama', sibuk ? ' disabled' : '') + '</div>' : '');
  }
  function selesaiGabung(j, h) { HS = { judul: j, trip: h.trip, ids: h.ids }; GB = AK = null; buka('hasil'); bahanDiam(); }

  /* ---------- cetak ---------- */
  function cetak(j, id) {
    LB = { ke: L, j: j, h: null }; buka('lembar'); if (!window.WHL_ADMCETAK) { galat = 'Pembuat lembar belum termuat. Tutup lalu buka lagi app-nya.'; return gambar(); }
    var b = LB, d = j === 'vcr' ? { jenis: 'vs', vcr: id } : { jenis: j, id: id }; d.periode = J.periode();
    minta('ujCetak', d, function (h) { muat = 'lembar'; gambar(); window.WHL_ADMCETAK.buat(h).then(function (x) { if (LB !== b) return; muat = ''; b.h = x; gambar(true); }, function (e) { if (LB !== b) return; muat = ''; galat = e.message; gambar(); }); });
  }
  function halLembar() {
    var h = LB.h; if (!h) return galat ? bagGalat() : bagMuat('Membuat lembar…');
    return '<p class="admUji">' + h.lembar.length + ' lembar. PDF untuk dicetak, foto untuk dikirim.</p>' + h.lembar.map(function (l, i) { return '<img class="ujLembar" alt="' + esc(h.nama) + ' lembar ' + (i + 1) + '" src="' + l.url + '">'; }).join('') + '<div class="admBawah"><div class="admDua">' + tb('ujFoto', 'Simpan foto') + tb('ujPdf', 'Buka PDF', 'tUtama') + '</div></div>';
  }
  function bukaBerkas(n, b64, m) { Promise.resolve(window.WHL_BERKAS.buka(n, b64, m)).catch(function () { J.roti('Berkas tidak bisa dibuka di HP ini.'); }); }

  /* ---------- antrean GASPOL: tiket 1x pakai, 2 menit (AntreanMasuk.gs) ---------- */
  function antrean() {
    var a = new Uint8Array(24), t = '', K = window.WHL_KONFIG || {}, s = J.sesi(), u = K.INPUTDO; crypto.getRandomValues(a); a.forEach(function (x) { t += ('0' + x.toString(16)).slice(-2); });
    J.ctx().lengkap(u + (u.indexOf('?') < 0 ? '?' : '&') + 'mode=antrean&tiket=' + t); // layar antrean menunggu tiketnya didaftarkan
    fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ api: 'antrean', fn: 'tiket', args: [s && s.tokenPusat, t] }), redirect: 'follow', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (h) { var x = h && h.hasil; if (x && J.habisSesi(x)) return; if (!h || !h.ok || !x || !x.ok) J.roti((x && x.pesan) || 'Masuk otomatis ke antrean belum aktif. Masuk lewat login biasa.'); }, function () { J.roti('Tidak tersambung. Cek sinyal lalu buka Antrean GASPOL lagi.'); });
  }

  /* ---------- sambungan ke adm-app.js ---------- */
  function hal() { gaya(); return L === 'pilih' ? halPilih() : L === 'form' ? (S ? halForm() : galat ? bagGalat() : bagMuat()) : L === 'hasil' ? halHasil() : L === 'vs' ? (AK ? halVs() : galat ? bagGalat() : bagMuat()) : L === 'trip' ? halTrip() : L === 'alasan' ? halAlasan() : L === 'gabung' ? halGabung() : L === 'lembar' ? halLembar() : galat ? bagGalat() : bagMuat(); }
  function judul() { return L === 'pilih' ? PL.judul : L === 'form' ? (S && S.edit ? 'Ubah UJ ' + S.edit.id : 'Uang jalan baru') : L === 'vs' ? (AK && AK.lama ? 'Ubah voucher' : 'Voucher solar saja') : L === 'trip' ? (AK && AK.v ? 'Voucher solar' : AK ? 'Trip ' + AK.r.id : 'Memuat…') : L === 'alasan' ? (AK.pulih ? 'Pulihkan trip' : 'Batalkan trip') : L === 'gabung' ? 'Gabung 2 tiket BSR' : L === 'lembar' ? 'Cetak' : 'Uang jalan'; }
  function klik(n, v) {
    if (sibuk) return; var i, p;
    if (mtb() && (n === 'ujBaru' || n === 'ujVsBaru')) { if (n === 'ujBaru' && J.bayBuka) return J.bayBuka(); return J.roti('Voucher solar tidak dipakai lagi di MURATARA.'); } /* antrean-bayung-19des: buat baru MURATARA hanya lewat antrean ACC SERVO; ubah / cetak / batal trip lama tetap */
    if (n === 'ujUlang') return sesudahMuat ? sesudahMuat() : muatBahan(true); if (n === 'ujBaru') return bukaBaru(); if (n === 'ujVsBaru') { dari = ''; return bukaVs(null); } if (n === 'ujAntre') return antrean(); if (n === 'ujTrip') return bukaTripId(v, ''); if (n === 'ujVcr') return bukaVcr(v, 'lihat'); if (n === 'ujDariBatal') return bukaTripId(v, 'lihat'); if (n === 'ujDariRinci') return bukaTripId(v, 'rinci');
    if (n === 'ujSelesai') return keluar(); if (n === 'ujCetak') { i = v.indexOf(':'); return cetak(v.slice(0, i), v.slice(i + 1)); } if (n === 'ujSegarkan') return segarkanData();
    if (n === 'ujPdf' && LB.h) return bukaBerkas(LB.h.nama + '.pdf', window.WHL_ADMCETAK.pdf(LB.h), 'application/pdf'); if (n === 'ujFoto' && LB.h) return LB.h.lembar.forEach(function (l, k) { bukaBerkas(LB.h.nama + (LB.h.lembar.length > 1 ? ' (' + (k + 1) + ')' : '') + '.jpg', l.url.split(',')[1], 'image/jpeg'); });
    if (n === 'ujAmbil' && PL) { p = PL; PL = null; L = p.dari; return p.jadi(p.isi[Number(v)].v); }
    if (S && L === 'form') {
      var set = function (k) { ubah(S, k, v); salah = ''; gambar(); };
      if (n === 'ujUnit') return pilihUnit(function (x) { ubah(S, 'lambung', x); buka('form'); }); if (n === 'ujDrv') return set('driver'); if (n === 'ujDrvCari') return pilihDriver(function (x) { ubah(S, 'driver', x); buka('form'); }); if (n === 'ujRute') return set('rute'); if (n === 'ujRuteCari') return pilih('Pilih rute', B.rute.map(function (x) { return { v: x }; }), function (x) { ubah(S, 'rute', x); buka('form'); }, true);
      if (n === 'ujJalur') return set('jalur'); if (n === 'ujShift') return set('shiftAmbil'); if (n === 'ujJenis') return set('jenisUnit'); if (n === 'ujBor') { BK.bor = 1; return set('hargaBorongan'); } if (n === 'ujRit') { setRit(S, S.rit + Number(v)); return gambar(); } if (n === 'ujUbah') { BK[v] = 1; gambar(); return keAtas('ujK_' + v); }
      if (n === 'ujTarif' && mtb()) { S.v.uangJalan = ''; isiOto(S, 'uangJalan', BOR_MTB); hitung(S); return gambar(); } /* antrean-bayung-19des */
      if (n === 'ujTarif') { var t = tarif(S); if (t) { S.v.uangJalan = ''; isiOto(S, 'uangJalan', t.uangJalan); hitung(S); } return gambar(); } if (n === 'ujVTambah') { BK.solar = 1; vcrTambah(S); return gambar(); } if (n === 'ujVHapus') { BK.solar = 1; vcrHapus(S, Number(v)); return gambar(); } if (n === 'ujVOleh') { BK.solar = 1; i = v.split(':'); vcrUbah(S, Number(i[0]), 'kantor', !!i[1]); return gambar(); }
      if (n === 'ujTarik') { p = tarikUj(S, v); if (p) J.roti(p); return gambar(); } if (n === 'ujSimpan') return simpan();
    }
    if (AK && AK.vs) { var d = AK.d; if (n === 'ujVsUnit') return pilihUnit(function (x) { d.lambung = x; buka('vs'); }); if (n === 'ujVsDrv') { d.driver = norm(d.driver) === norm(v) && d.tanggung === 'KANTOR' ? '' : v; salah = ''; return gambar(); } if (n === 'ujVsDrvCari') return pilihDriver(function (x) { d.driver = x; buka('vs'); }); if (n === 'ujVsOleh') { d.tanggung = v; return gambar(); } if (n === 'ujVsShift') { d.shift = v; return gambar(); } if (n === 'ujUbah') { AK.buka[v] = 1; gambar(); return keAtas('ujK_' + v); } if (n === 'ujVsSimpan') return simpanVs(); }
    if (AK && AK.v) { if (n === 'ujVsUbah') return bukaVs(AK.v); if (n === 'ujVsBatal') { p = AK.v; return J.tanya({ judul: 'Batalkan voucher ' + (p.voucher || ''), isi: [p.lambung + (p.driver ? ' · ' + p.driver : '') + ' · ' + liter(p.solar), 'Tidak dihitung lagi dan tidak bisa dipulihkan dari App.'], teksYa: 'Ya, batalkan', ya: function () { kirim('ujVoucher', { id: p.id, sidik: p.sidik, batal: true }, function () { HS = { judul: 'Voucher dibatalkan', teks: (p.voucher || '') + ' · ' + p.lambung }; AK = null; buka('hasil'); bahanDiam(); }); } }); } }
    if (AK && AK.r) {
      if (n === 'ujEdit') return bukaUbah(AK.r); if (n === 'ujBatal') return bukaAlasan(false); if (n === 'ujPulih') return bukaAlasan(true); if (n === 'ujAlasan') { AK.bukaLain = false; AK.alasan = v; salah = ''; return gambar(); } if (n === 'ujAlasanLain') { AK.bukaLain = true; gambar(); p = document.getElementById('ujAls'); if (p) p.focus(); return; } if (n === 'ujBatalYa') return kirimBatal(); if (n === 'ujGabung') return bukaGabung();
      if (n === 'ujPisah') { p = AK.r; return J.tanya({ judul: 'Pisah ' + p.id, isi: ['Jadi 2 tiket BSR lagi: ' + p.gabung.join(' dan ') + '.'], teksYa: 'Ya, pisahkan', ya: function () { kirim('ujGabung', { c: p.id, pisah: true, sidik: p.sidikUj }, function (h) { selesaiGabung('Tiket dipisah lagi', h); }); } }); }
    }
    if (GB) { if (n === 'ujPasang') { GB.b = v; GB.pr = null; return minta('ujGabung', { a: GB.r.id, b: v, cek: true }, function (h) { GB.pr = h.pratinjau; gambar(); }); } if (n === 'ujGabungYa') return kirim('ujGabung', { a: GB.r.id, b: GB.b }, function (h) { selesaiGabung('Tiket digabung', h); }); }
  }
  /** sesudah bentrok: ambil data terbaru. Isian ubah dibuka ulang dari data server (yang lama sudah basi), isian baru dipertahankan. */
  function segarkanData() {
    var l0 = L, E = S && S.edit, r = AK && AK.r, v = AK && (AK.v || AK.lama); pesan = ''; X = null;
    if (l0 === 'form' && !E) return muatBahan(true, function () { S.B = B; sinkronRetur(S); hitung(S); gambar(); });
    minta('ujSatu', v ? { vcr: v.id, periode: J.periode(), segar: true } : { id: (E || r || (GB && GB.r)).id, periode: J.periode(), segar: true }, function (h) { B = null; if (h.trip && l0 === 'form') return bukaUbah(h.trip); AK = h.trip ? { r: h.trip } : { v: h.voucher }; S = GB = null; buka('trip'); });
  }
  function ketik(u, e, akhir) {
    var i = u.indexOf(':'), n = i < 0 ? u : u.slice(0, i), a = i < 0 ? '' : u.slice(i + 1), d;
    if (u === 'cari' && PL) { PL.cari = e.value; d = document.getElementById('ujDaftar'); if (d) d.innerHTML = daftarPilih(); return; } if (u === 'alasan' && AK) { AK.lain = e.value; return; } if (n === 'vs' && AK && AK.d) { AK.d[a] = e.value; return; } if (!S) return;
    if (n === 'vl' || n === 'vn') { BK.solar = 1; if (!akhir) vcrUbah(S, Number(a), n === 'vl' ? 'l' : 'no', e.value); return segarkan(); }
    if (akhir && e.tagName === 'INPUT' && e.type !== 'date') { if (n === 'uangJalan' && e.value) S.v.uangJalan = e.value = rp(bacaRp(e.value)); return; } /* nilainya sudah masuk waktu diketik */
    BK[{ uangJalan: 'uj', solarStandar: 'solar', tglAmbil: 'waktu', kwitansi: 'kwt', nopol: 'unit', room: 'unit', unit: 'unit' }[n] || n] = 1; ubah(S, n, e.value); segarkan();
  }
  /** true = sudah ditangani di sini */
  function kembali() {
    if (!L) return false; if (sibuk) { J.roti('Masih menyimpan, tunggu sebentar.'); return true; } var k; ARAH = 'mundur';
    if (L === 'pilih') { k = PL; PL = null; if (k.batal) { S = AK = null; keluar(); return true; } buka(k.dari); return true; } if (L === 'lembar') { k = LB; LB = null; urut++; muat = ''; buka(k.ke); return true; } if (L === 'alasan') { buka('trip'); return true; } if (L === 'gabung') { GB = null; urut++; muat = ''; buka('trip'); return true; }
    if ((L === 'form' && berubah()) || (L === 'vs' && AK && JSON.stringify(AK.d) !== awal)) { if (Date.now() - buang > 4000) { buang = Date.now(); ARAH = ''; J.roti('Belum disimpan. Tekan Kembali sekali lagi untuk membuangnya.'); return true; } }
    if (L === 'form' && S && S.edit && AK && AK.r) { S = null; buka('trip'); return true; } if (L === 'vs' && AK && AK.lama) { AK = { v: AK.lama }; buka('trip'); return true; } keluar(); return true;
  }
  function lupakan() { DIAM = null; B = S = X = HS = AK = LB = GB = PL = null; L = galat = muat = pesan = ''; sibuk = false; urut++; }
  function terakhirL() { return mtb() && J.saringBaru ? J.saringBaru(B.terakhir) : B.terakhir; } /* mulai-baru-mtb-19des: MURATARA hanya trip antrean (BORONGAN BAY-), saklar MTB_MULAI_BARU di adm-app.js */
  window.addEventListener('whl-driver-ubah', function () { if (!L) B = DIAM = null; }); /* driver-baru-mtb-22des */
  function masukTab(segar) { if (segar || !B || B.periode !== J.periode()) { B = null; muatBahan(segar); } if (mtb() && J.bayMuat) J.bayMuat(segar); /* antrean-bayung-19des */ }
  var api = { pasang: pasang, gaya: gaya, halTab: halTab, halTabA: halTabA, jumlahTab: function () { return B && B.periode === J.periode() ? terakhirL().length : null; }, hal: hal, w3: w3, arah: arah, kunci: function () { return 'uj-' + L; }, judul: judul, klik: klik, ketik: ketik, kembali: kembali, lupakan: lupakan, masukTab: masukTab, basi: function () { B = DIAM = null; }, aktif: function () { return !!L; },
    _m: { baru: baru, bukaTrip: bukaTrip, ubah: ubah, setRit: setRit, vcrTambah: vcrTambah, vcrHapus: vcrHapus, vcrUbah: vcrUbah, tarikUj: tarikUj, kiriman: kiriman, isi: function () { return S; } } };
  window.WHL_ADMUJ = api;
})();
