/* WHL App — SISA GAJI yang jelas (sisa-gaji-jelas-15des, Dodi 15 Des 2026). Reza: "Harusnya - dong kenapa 0?"
 * Satu tempat untuk menulis sisa gaji di kartu ACC kasbon, form kasbon, Gaji driver, Ruang HRD, Gaji saya.
 * Hanya tampilan: angka dari server (gajiPusatHitung_), rumus gaji tidak ada di sini. Yang dibayar tetap paling kecil Rp 0.
 * Tidak menyimpan apa pun di HP. */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(x) { return Math.round(Number(x) || 0); }
  /** -602000 -> "-Rp 602.000" (tidak patah baris) */
  function rp(x) { x = n(x); return (x < 0 ? '-' : '') + 'Rp ' + Math.abs(x).toLocaleString('id-ID'); }
  function ribu(x) { return n(x).toLocaleString('id-ID'); }
  /** sisa gaji asli satu driver, boleh minus. tutup = bulan sudah tutup buku: angka lama dipakai apa adanya */
  function asli(o, tutup) {
    if (!o) return 0; var b = n(o.bersih); if (tutup || b > 0) return b;
    if (o.sisaAsli != null) return n(o.sisaAsli);
    return o.gajiKotor != null && o.potongan != null ? n(o.gajiKotor) - n(o.potongan) : b;
  }
  /** jumlah yang minus saja (dan berapa orang), ditulis terpisah dari total yang dibayar */
  function minus(L, tutup) { var t = 0, k = 0; (L || []).forEach(function (o) { var a = asli(o, tutup); if (a < 0) { t += a; k++; } }); return { rp: t, n: k }; }
  function uang(x) { return '<b class="wsRp' + (n(x) < 0 ? ' wsMin' : '') + '">' + rp(x) + '</b>'; }
  /** teks lama dari server "Rp -852.000" -> "-Rp 852.000" */
  function rapi(s) { return String(s == null ? '' : s).replace(/Rp\s*[-−]\s*(?=\d)/g, '-\u2060Rp ').replace(/Rp (?=\d)/g, 'Rp\u00a0'); }
  /** alasan ACC yang tersimpan memuat angka saat diajukan; kalau rincian sekarang ada, angkanya tidak diulang supaya tidak ada dua angka berbeda */
  function alasan(s, adaRinci) { return rapi(adaRinci ? String(s == null ? '' : s).replace(/perkiraan sisa gaji sesudah ajuan [^()]*\(di bawah (Rp [\d.]+)\)/, 'sisa gaji sesudah ajuan di bawah $1') : s); }
  function jam(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/); return m ? +m[3] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+m[2] - 1] + ' ' + m[4] + '.' + m[5] : String(s || ''); }
  function gantung(k) { return k > 0 ? ribu(k) + ' rit belum lapor DO, belum dihitung' : ''; }
  function gaya() {
    if (document.getElementById('wsGaya')) return; var s = document.createElement('style'); s.id = 'wsGaya';
    s.textContent = '.wsRp{font-variant-numeric:tabular-nums;white-space:nowrap}.wsMin{color:#c01616!important}html[data-tema="gelap"] .wsMin{color:#ff9a9a!important}'
      + '.wsBlok,.w3-layar .wsBlok{display:block;width:100%;text-align:left;margin:12px 0 0;padding:13px 14px;border:0;border-radius:18px;font:inherit;color:var(--w3-tk,var(--teks));background:var(--w3-bg,var(--panel2));box-shadow:0 1.5px 4px rgba(10,30,70,.16) inset}'
      + '.wsDua{display:flex;flex-wrap:wrap;gap:6px 18px;justify-content:space-between}.wsDua>span{display:block;min-width:0}.wsDua small{display:block;font-size:12.5px;font-weight:600;color:var(--w3-rd,var(--redup));line-height:1.35}.wsDua .wsRp{display:block;font-size:21px;font-weight:800;line-height:1.25}.wsDua .ki{text-align:right;margin-left:auto}'
      + '.wsSebab{display:block;margin-top:7px;font-size:14px;font-weight:700;line-height:1.4}.wsKet{display:block;margin-top:4px;font-size:12.5px;font-weight:600;color:var(--w3-rd,var(--redup));line-height:1.45}'
      + '.wsBuka{display:flex;align-items:center;justify-content:space-between;min-height:30px;margin-top:8px;padding-top:8px;border-top:1.5px dashed var(--w3-gr,var(--garis));font-size:13.5px;font-weight:800;color:var(--w3-tt,var(--utama))}.wsBuka i{font-style:normal;transition:transform .18s}.wsBlok[aria-expanded="true"] .wsBuka i{transform:rotate(180deg)}'
      + '.wsRinci{padding:4px 14px 2px;font-size:13.5px}.wsRinci>div{display:flex;justify-content:space-between;gap:12px;padding:5px 0;color:var(--w3-rd,var(--redup))}.wsRinci>div .wsRp{color:var(--w3-tk,var(--teks))}.wsRinci .jml{border-top:1.5px solid var(--w3-gr,var(--garis));font-weight:800;margin-top:3px;padding-top:8px}.wsRinci .jml>span{color:var(--w3-tk,var(--teks))}.wsRinci p{margin:8px 0 2px;font-size:12.5px;line-height:1.5;color:var(--w3-rd,var(--redup))}'
      + '.wsTunggu{display:flex;gap:9px;align-items:center;margin-top:12px;font-size:13px;color:var(--w3-rd,var(--redup))}'
      + '@media(max-width:350px){.wsDua .wsRp{font-size:17px}}.kbA3 .w3-kotak{padding:16px;display:flex;flex-direction:column}.kbA3 .kbTombol{order:1}.kbA3 .w3-kotak>.kbDokumen{order:2;margin:10px 0 0!important}.kbA3 .ntPilih{padding:0 16px;display:flex;align-items:center;justify-content:space-between;text-align:left}.kbA3 .tUtama{display:flex;align-items:center;justify-content:center;gap:8px;text-align:center;min-height:54px}.kbA3 .tUtama svg{flex:none}.kbA3 .w3-tab{margin-bottom:16px}.kbA3 .kbKanan{text-align:right}.kbOrg{display:flex;gap:11px;align-items:center}.kbOrg>div{flex:1;min-width:0}.kbOrg b{display:block;font-size:15.5px;line-height:1.3;overflow-wrap:anywhere}.kbOrg small{font-size:12.5px;color:var(--w3-rd)}.kbA3 .w3-lenc{white-space:normal;text-align:center;max-width:124px;align-self:center}'
      + '.kbA3 .kbNomA{font-size:29px;font-weight:800;letter-spacing:-.02em;margin:12px 0 0;line-height:1.15}.kbA3 .kbKetA{margin:3px 0 0;font-size:14px;line-height:1.45;color:var(--w3-rd);overflow-wrap:anywhere}.kbA3 .kbJejak{margin-top:12px;font-size:12.5px;color:var(--w3-rd)}.kbA3 .kbJejak b{color:var(--w3-tk)}.kbA3 .kbTombol{gap:10px;margin-top:14px}.kbA3 .kbTombol button{min-height:52px}.kbA3 .kbTombol .tKecil{flex:.62}.kbA3 .kbDokumen{width:100%;min-height:46px}.kbA3 .kbAcc,.kbA3 .kbInfo,.kbA3 .pitaData{border-radius:16px}.kbA3 .kbInfo{background:var(--w3-bg)}'
      + '.kbA3 .kbTtdKosong,.kbA3 .kbFotoDrv label{border-radius:16px;background:var(--w3-bg);color:var(--w3-tt);border-color:var(--w3-tp)}.kbA3 .bagW{margin:4px 4px 10px;color:var(--w3-tk)}.kbA3 .segmen{border-radius:17px;background:var(--w3-bg)}.kbA3 .segmen button{border-radius:13px;min-height:46px}.kbA3 .segmen button.on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2))}.kbA3 .kbPil button{border:0;border-radius:15px;background:var(--w3-kr);color:var(--w3-tk);box-shadow:var(--w3-timbul),0 3px 0 var(--w3-tebal)}.kbA3 .kbPil button.on{color:#fff;background:linear-gradient(180deg,var(--w3-u1),var(--w3-u2));box-shadow:0 3px 0 var(--w3-u3)}.kbA3 .w3-tab button span{white-space:nowrap}.kbA3 .w3-isi{padding-bottom:calc(28px + env(safe-area-inset-bottom))}';
    document.head.appendChild(s);
  }
  function baris(L) { return L.filter(function (x) { return x[2] || x[1]; }).map(function (x) { return '<div' + (x[2] ? ' class="jml"' : '') + '><span>' + esc(x[0]) + '</span>' + (x[2] ? uang(x[1]) : '<b class="wsRp">' + rp(x[1]) + '</b>') + '</div>'; }).join(''); }
  /** r = rincian server (pkajRinciGaji_). o: {attr, buka, ini (potongan ajuan ini), sesudah, nama:'kasbon'|'cicilan', awal (sisa saat diajukan), ketIni} */
  function blok(r, o) {
    gaya(); o = o || {}; var ini = n(o.ini), ss = o.sesudah == null ? r.sisa - n(r.ajuanLain) - ini : n(o.sesudah), nm = o.nama || 'kasbon', g = gantung(r.tunggu);
    var h = '<button type="button" class="wsBlok" ' + (o.attr || '') + ' aria-expanded="' + !!o.buka + '"><span class="wsDua"><span><small>Sisa gaji sekarang</small>' + uang(r.sisa) + '</span>' + (ini || r.ajuanLain ? '<span class="ki"><small>Sesudah ' + esc(nm) + ' ini</small>' + uang(ss) + '</span>' : '') + '</span>'
      + '<span class="wsSebab">' + esc(String(r.sebab || '').charAt(0).toUpperCase() + String(r.sebab || '').slice(1)) + '</span>' + (g ? '<span class="wsKet">' + esc(g) + '</span>' : '') + (n(r.ajuanLain) > 0 ? '<span class="wsKet">Termasuk ' + rp(r.ajuanLain) + ' dari ajuan lain yang masih menunggu</span>' : '') + (o.ketIni ? '<span class="wsKet">' + esc(o.ketIni) + '</span>' : '')
      + '<span class="wsBuka"><span>' + (o.buka ? 'Tutup rincian' : 'Lihat rincian') + '</span><i aria-hidden="true">▾</i></span></button>';
    if (!o.buka) return h;
    h += '<div class="wsRinci">' + baris([['Borongan, ' + ribu(r.rit) + ' rit', r.borongan, 0], ['Uang jalan', -r.uj], ['Solar standar', -r.solarStd], ['Solar lebih' + (r.lebihL ? ' ' + ribu(r.lebihL) + ' L' : ''), -r.lebihRp], ['Solar hemat', r.hematRp], ['Retur solar', r.retur], ['Bonus', r.bonus], ['Lain-lain', r.lain], ['Gaji kotor', r.kotor, 1],
      ['Cicilan HP', -r.cicilan], ['Kasbon bulan ini', -r.kasbon], ['Potongan uang jalan', -r.potUj], ['Sisa potongan bulan lalu', -r.lalu], ['Sisa gaji sekarang', r.sisa, 1], ['Ajuan lain yang menunggu', -n(r.ajuanLain)], [(nm === 'cicilan' ? 'Cicilan' : 'Kasbon') + ' ini', -ini]].concat(ini || r.ajuanLain ? [['Sesudah ' + nm + ' ini', ss, 1]] : []));
    var kr = Math.min(0, ss);
    h += (kr < 0 ? '<p>Yang dibayar ' + rp(0) + '. Kekurangan ' + rp(-kr) + ' dibawa ke gaji bulan depan.</p>' : '') + (o.awal != null && o.awal !== '' && !(Number(o.awal) === 0 && Number(r.sisa) < 0) /* ajuan lama menyimpan 0 untuk gaji minus */ ? '<p>Saat diajukan: ' + rp(o.awal) + '</p>' : '') + '<p>Perkiraan, dihitung ' + esc(jam(r.jam)) + '. Bisa berubah sampai tutup buku.</p></div>';
    return h;
  }
  window.WHL_SISA = { rp: rp, asli: asli, minus: minus, uang: uang, rapi: rapi, alasan: alasan, blok: blok, gaya: gaya };
})();
