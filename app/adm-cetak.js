/* WHL App — lembar KWITANSI UANG JALAN & VOUCHER SOLAR (app-administrasi2-13des, Dodi 13 Des 2026).
 * DIRAKIT oleh alat/rakit-cetak.mjs dari fungsi gambar ASLI halaman web Input DO, jangan disunting tangan. Isinya sama dengan tombol Foto di web.
 * PDF dibuat di HP dari gambar yang sama (1 lembar = 1 halaman 104 x 137 mm), tanpa pustaka dari internet. */
(function () {
  'use strict';
  function cetak(DATA) {
    var HASIL = null, PESAN = '';
    function $() { return { value: '' }; }
    function toast(t) { PESAN = t; }
    function platLambung(l) { return (DATA.voucherSolar.length && DATA.platVcr) || ''; }
    function platTrip(r) { return r.nopol || ''; }
    function panggil() { return Promise.resolve({ peta: DATA.ttd || {} }); }
    async function selesaiSatuan_(doc, nama) { doc.deletePage(1); var L = []; for (var i = 1; i <= doc.hal.length; i++) { var c = await doc.render(i, 10); L.push({ url: c.toDataURL('image/jpeg', 0.92), w: c.width, h: c.height, mm: [doc.hal[i - 1].w, doc.hal[i - 1].h] }); } HASIL = { nama: nama, lembar: L }; }
var CSS_VCR_DM = "#cetak.dm{display:block} #cetak.dm .a6{width:3.7in;height:5in;margin:0.28in 0 0 0.1in;page-break-after:always;break-inside:avoid}#cetak.dm .a6:last-child{page-break-after:auto;break-after:auto}#cetak .a6:last-child{page-break-after:auto;break-after:auto} /* 1 Nov 2026: lembar terakhir tanpa pemisah -> tidak ada lembar kosong di antara job */#cetak.dm .a6:last-child{page-break-after:auto} .a6{width:95mm;height:136mm;page-break-after:always;font:11pt/1.3 Arial,sans-serif;color:#000;position:relative} .a6 h2{font-size:14pt;margin:0 0 2mm;border-bottom:1px solid #000;padding-bottom:1mm}.a6 .kop{font-size:9pt} .a6 table{width:100%;border-collapse:collapse;font-size:10.5pt;margin-top:2mm}.a6 td{padding:1.2mm 0;vertical-align:top}.a6 td:first-child{width:38%;color:#333} .a6 .ttd{position:absolute;bottom:0;left:0;right:0;display:flex;justify-content:space-between;font-size:9pt;text-align:center}.a6 .ttd div{width:45%}.a6 .ttd img{height:16mm;display:block;margin:0 auto} .a6 .no{position:absolute;top:0;right:0;font:bold 10pt monospace} #cetak.dm .a6{-webkit-text-stroke:0.50px #000;font-family:\"Courier New\",Courier,monospace;font-size:15.95px;color:#000;font-weight:bold;border:1.92px solid #000;outline:0.96px solid #000;outline-offset:-3.36px;padding:12.72px 12.72px 0;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden} #cetak.dm .a6 .dmKop{text-align:center;border-bottom:1.92px solid #000;padding-bottom:2.18px;margin-bottom:2.91px} #cetak.dm .a6 .dmKop b{display:block;font-size:18.12px;letter-spacing:.06em}#cetak.dm .a6 .dmKop small{display:block;font-size:11.62px;letter-spacing:.14em;font-weight:bold} #cetak.dm .a6 .dmJudul{display:flex;justify-content:space-between;align-items:center;gap:7.28px;margin-bottom:2.91px} #cetak.dm .a6 .dmJudul h2{border:0;margin:0;padding:0;font-size:19.54px;letter-spacing:.02em;white-space:nowrap}#cetak.dm .a6 .dmJudul .nomor{border:1.92px solid #000;padding:2.91px 7.28px;font-size:15.20px;white-space:nowrap} #cetak.dm .a6 table{margin:1.09px 0 0;font-size:14.49px}#cetak.dm .a6 td{padding:2.00px 0;color:#000;border-bottom:0;vertical-align:top}#cetak.dm .a6 td:first-child{width:31%;color:#000;font-weight:normal} #cetak.dm .a6 .dmBesar{border:2.88px double #000;text-align:center;padding:3.62px 7.28px;margin:2.91px 0}.dmBesar b{font-size:34.77px;line-height:1;display:block}.dmBesar span{display:block;font-size:11.62px;letter-spacing:.2em;margin-top:2.18px} #cetak.dm .a6 .dmGaris{border-top:0.96px dashed #000;margin:5.43px 0} #cetak.dm .a6 .dmKet{font-size:11.30px;font-weight:normal;line-height:1.35} #cetak.dm .a6 .ttd{position:static;margin-top:auto;padding-top:2.18px;padding-bottom:1.82px;font-size:13.04px;align-items:flex-end}#cetak.dm .a6 .ttd div{width:48%}#cetak.dm .a6 .ttd img{height:39.78px;filter:grayscale(1) contrast(4)} #cetak.dm .a6 .stempel{color:#000;border:1.92px solid #000;transform:none;border-radius:0;font:bold 9.73px \"Courier New\",Courier,monospace;padding:4.37px 7.28px;margin:3.62px auto 2.91px}#cetak.dm .a6 .stempel small{font-size:10.16px;font-weight:normal} #cetak.dm .a6 .dmCek{width:100%;border-collapse:collapse;font-size:13.32px;margin-top:.21.31px;line-height:1.13}#cetak.dm .a6 .dmCek td{padding:0.36px 5.43px;border:0.96px solid #000}#cetak.dm .a6 .dmCek td:first-child{width:auto;font-weight:bold}#cetak.dm .a6 .dmCek td.k{width:50.79px;text-align:center;white-space:nowrap} #cetak.dm .a6 .dmCek tr.rusak td{background:none;color:#000} #cetak.dm .a6 .dmTambang{height:39.78px;width:100%;display:block;margin-top:1.09px;flex:none} #cetak.dm .a6 .no{display:none} .a6 .stempel{display:inline-block;margin:1.5mm auto 0;padding:1.2mm 2.4mm;border:1.5px solid #1a7f37;border-radius:2mm;color:#1a7f37;font:bold 8pt Arial,sans-serif;line-height:1.25;transform:rotate(-4deg)} .a6 .stempel small{display:block;font-weight:normal;font-size:7pt} .a6.p2h h2{margin-bottom:1mm}.a6.p2h table{margin-top:.8mm;font-size:8.8pt}.a6.p2h td{padding:.4mm 0}.a6.p2h .ttd{position:static;margin-top:1.5mm}.a6.p2h .ttd img{height:11mm}.a6.p2h .stempel{font-size:7pt;padding:.8mm 2mm;margin-top:.8mm}}";
/** cap persetujuan. Nama pendek = sama persis dengan halaman web. Nama panjang (di web keluar dari kotak) = nama dan jam dipisah baris, di tengah kotak, dikecilkan kalau perlu. */
function capAdmin_(doc, X, yb, W, nama, waktu) {
  var lb = W * 0.46, tx = X + W * 0.26, y = [5.4, 8.6, 11.6], L; doc.setLineWidth(0.45); doc.rect(X + 4.5, yb + 2, lb, 11.5); doc.setFontSize(6.4); doc.setFont('courier', 'normal');
  L = [nama + ' · ' + (waktu || ''), 'ttd elektronik via GASPOL']; if (doc.getTextWidth(L[0]) > 2 * (W * 0.26 - 4.5)) { tx = X + 4.5 + lb / 2; y = [4.8, 7.4, 9.9, 12.4]; L = [nama, waktu || '', L[1]]; }
  doc.setFont('courier', 'bold'); doc.text('DISETUJUI & MENGETAHUI', tx, yb + y[0], { align: 'center' }); doc.setFont('courier', 'normal');
  L.forEach(function (t, n) { pasLebar_(doc, t, y.length > 3 ? lb - 2.4 : 999, 6.4); doc.text(t, tx, yb + y[n + 1], { align: 'center' }); }); doc.setFont('courier', 'bold');
}
function pasLebar_(doc, t, lebar, fs) { doc.setFontSize(fs); var l = doc.getTextWidth(String(t || '')); if (l > lebar) doc.setFontSize(Math.max(3.4, fs * lebar / l)); }
var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
var TAMBANG_GARIS_DM = "<svg class=\"dmTambang\" viewBox=\"0 0 540 55\" preserveAspectRatio=\"xMidYMax meet\" xmlns=\"http://www.w3.org/2000/svg\" fill=\"none\" stroke=\"#000\" stroke-width=\"2.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><circle cx=\"498\" cy=\"14\" r=\"7\"/><path d=\"M498 2 L498 4.5 M498 23.5 L498 26 M486 14 L488.5 14 M507.5 14 L510 14 M489.5 5.5 L491.3 7.3 M504.7 20.7 L506.5 22.5 M506.5 5.5 L504.7 7.3 M491.3 20.7 L489.5 22.5\"/><path d=\"M2 50 L40 22 L70 40 L100 18 L130 42\"/><path d=\"M466 50 L492 32 L516 44 L538 34\"/><path d=\"M28 52 C40 36 56 30 70 30 C84 30 100 36 112 52 Z\"/><path d=\"M48 44 L56 36 M60 48 L74 34 M76 48 L88 38 M92 48 L100 42\"/><rect x=\"122\" y=\"44\" width=\"76\" height=\"8\" rx=\"4\"/><circle cx=\"132\" cy=\"48\" r=\"2\"/><circle cx=\"160\" cy=\"48\" r=\"2\"/><circle cx=\"188\" cy=\"48\" r=\"2\"/><path d=\"M128 44 L128 32 L178 30 L192 36 L192 44\"/><path d=\"M134 32 L134 18 L156 16 L160 20 L160 32\"/><path d=\"M138 30 L138 21 L154 19.5 L157 22 L157 30\"/><path d=\"M184 33 L236 9 L244 14 L194 38\"/><path d=\"M240 11 L300 19 L297 26 L238 18\"/><path d=\"M294 20 L316 17 L324 30 L306 36 L294 30 Z\"/><path d=\"M310 34 L311 39 M316 33 L318 38 M304 36 L304 40\"/><path d=\"M348 50 L352 28 L430 26 L434 50 Z\"/><path d=\"M352 28 C364 18 410 16 430 26\"/><path d=\"M434 50 L434 32 L452 30 L462 40 L462 50\"/><path d=\"M439 35 L439 46 L456 46 L456 41 L451 35 Z\"/><path d=\"M344 50 L472 50\"/><circle cx=\"366\" cy=\"52\" r=\"5\"/><circle cx=\"386\" cy=\"52\" r=\"5\"/><circle cx=\"452\" cy=\"52\" r=\"5\"/><circle cx=\"366\" cy=\"52\" r=\"1.4\"/><circle cx=\"386\" cy=\"52\" r=\"1.4\"/><circle cx=\"452\" cy=\"52\" r=\"1.4\"/><path d=\"M0 54 L540 54\"/></svg>";
var PDF_VCR_JALAN = false;
function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
function polos(s) { return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function tglPendek(s) { if (!s) return ''; var p = s.split('-'); return Number(p[2]) + ' ' + BLN[Number(p[1]) - 1] + ' ' + p[0]; }
function liter(n) { return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' L'; }
function rp(n) { return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 }); }
function namaBulan(periode) { if (!periode) return 'semua bulan'; var p = periode.split('-'); return ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][Number(p[1]) - 1] + ' ' + p[0]; }
function grupAmbil(r) {
  if (!r.kwitansi) return [r];
  return DATA.rows.filter(function (x) { return x.lambung === r.lambung && x.tglAmbil === r.tglAmbil && norm(x.driver) === norm(r.driver) && norm(x.kwitansi) === norm(r.kwitansi); });
}
function exRute(r) { return String(r.rute || '').trim() + (r.jalur ? ' · ' + r.jalur : ''); }
function exAngka(v) { var n = Number(v); return isNaN(n) ? 0 : Math.round(n * 100) / 100; }
function exStatus(r) {
  var st = String(r.status || r.statusDb || '').toUpperCase();
  if (/RETUR/.test(st)) return 'Retur';
  if (/KEJADIAN/.test(st)) return 'Kejadian' + (/KANTOR/.test(st) ? ' (kantor)' : /DRIVER/.test(st) ? ' (driver)' : /PENDING/.test(st) ? ' (pending)' : '');
  if (r.sjb || (r.tonBongkar !== '' && r.tonBongkar != null)) return 'Sudah lapor DO';
  return 'Belum lapor DO';
}
function strukTrip(r) {
  var g = grupAmbil(r), out = [];
  if (!g.length) g = [r];
  var uj = g.reduce(function (a, x) { return a + (Number(x.uangJalan) || 0); }, 0);
  var dasar = { tgl: r.tglAmbil, shift: r.shiftAmbil, lambung: r.lambung, nopol: r.nopol, driver: r.driver, rute: r.rute + (r.jalur ? ' · ' + r.jalur : ''), idTrip: g.map(function (x) { return x.id; }).join(', ') };
  if (uj > 0) out.push(Object.assign({ jenis: 'KW', no: r.kwitansi, rupiah: uj, rinci: g.length > 1 ? g.length + ' rit × Rp ' + rp(r.uangJalan) : '' }, dasar));
  var nomor = String(r.voucher || '').split('+').map(function (x) { return x.trim(); }).filter(Boolean);
  var lDriver = g.reduce(function (a, x) { return a + Math.max(0, (Number(x.solar) || 0) - (Number(x.solarKantor) || 0)); }, 0);
  var lKantor = g.reduce(function (a, x) { return a + (Number(x.solarKantor) || 0); }, 0);
  var nD = nomor.filter(function (x) { return !/\(KANTOR\)/i.test(x); }).length, nK = nomor.length - nD;
  nomor.forEach(function (no) {
    var kantor = /\(KANTOR\)/i.test(no), l = kantor ? (nK === 1 ? lKantor : null) : (nD === 1 ? lDriver : null);
    out.push(Object.assign({ jenis: 'VS', no: no.replace(/\s*\(KANTOR\)\s*/i, ''), liter: l, tanggung: kantor ? 'KANTOR' : 'DRIVER',
      rinci: l === null ? 'Total solar pengambilan ini ' + liter(kantor ? lKantor : lDriver) + ' (gabungan ' + (kantor ? nK : nD) + ' voucher)' : (g.length > 1 ? 'untuk ' + g.length + ' rit' : '') }, dasar));
  });
  return out;
}
function infoBatalTrip_(r) {
  var log = (DATA.logBatal || []).filter(function (x) { return x.id === r.id && x.aksi === 'BATAL'; })[0];
  var ket = String(r.keterangan || '').replace(/^DIBATALKAN:\s*/i, '');
  return { waktu: log ? log.waktu : '', oleh: log ? log.admin : '', alasan: (log && log.alasan) || ket.split('|')[0].trim() };
}
function infoBatalVcr_(v) {
  var m = /^DIBATALKAN\s+(\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2})(?:\s*·\s*([^:|]*?))?\s*(?::\s*([^|]*?))?\s*(?:\|\s*([\s\S]*))?$/.exec(String(v.ket || ''));
  return m ? { waktu: m[1], oleh: (m[2] || '').trim(), alasan: (m[3] || '').trim(), ketAsli: (m[4] || '').trim() } : { waktu: '', oleh: '', alasan: String(v.ket || ''), ketAsli: '' };
}
function itemKwTrip_(r) {
  return { tgl: r.tglAmbil, shift: r.shiftAmbil, no: r.kwitansi || '', idTrip: r.id, lambung: r.lambung, plat: platTrip(r), driver: r.driver, rute: exRute(r), ruteAsli: r.rute,
    uj: Number(r.uangJalan) || 0, voucher: String(r.voucher || ''), solar: exAngka(r.solar), status: exStatus(r) };
}
function itemVcrTrip_(r) {
  var lv = String(r.literVoucher == null ? '' : r.literVoucher).split('+').map(function (x) { return x.trim(); }), nomor = String(r.voucher || '').split('+').map(function (x) { return x.trim(); }).filter(Boolean);
  var adaLv = String(r.literVoucher || '').trim() !== '' && lv.length === nomor.length, s = strukTrip(r).filter(function (x) { return x.jenis === 'VS'; });
  return nomor.filter(function (x) { return !/^RETUR$/i.test(x); }).map(function (x, j) {
    var kantor = /\(KANTOR\)/i.test(x), no = x.replace(/\s*\(KANTOR\)\s*/i, ''), st = s.filter(function (y) { return polos(y.no) === polos(no); })[0];
    return { tgl: r.tglAmbil, shift: r.shiftAmbil, no: no, sumber: 'Uang jalan', lambung: r.lambung, plat: platTrip(r), driver: r.driver, rute: exRute(r), ruteAsli: r.rute,
      liter: adaLv ? exAngka(lv[nomor.indexOf(x)]) : st && st.liter != null ? exAngka(st.liter) : null, dari: 'Input DO', tanggung: kantor ? 'KANTOR' : 'DRIVER', ket: '', idTrip: r.id };
  });
}
function itemVcrSaja_(v) {
  var b = v.batal ? infoBatalVcr_(v) : null;
  return { tgl: v.tgl, shift: v.shift, no: v.voucher || '', sumber: 'Voucher solar saja', lambung: v.lambung, plat: platLambung(v.lambung) || '', driver: v.driver, rute: '', ruteAsli: '',
    liter: exAngka(v.solar), dari: 'Input DO', tanggung: v.tanggung || 'DRIVER', ket: b ? b.ketAsli : v.ket || '', idTrip: '', batal: b };
}
function capBatalPdf_(doc, X, Y, W, H, b) {
  b = b || {};
  var gs = function (o) { try { if (doc.GState && doc.setGState) doc.setGState(new doc.GState({ opacity: o })); } catch (e) {} };
  gs(0.24); doc.setTextColor(214, 32, 32); doc.setFont('helvetica', 'bold'); doc.setFontSize(64);
  var a = 38, rad = a * Math.PI / 180, tw = doc.getTextWidth('BATAL'), cx = X + W / 2, cy = Y + H / 2 + 4, tinggi = 64 * 0.3528 * 0.7;
  doc.text('BATAL', cx - (tw / 2) * Math.cos(rad) + (tinggi / 2) * Math.sin(rad), cy + (tw / 2) * Math.sin(rad) + (tinggi / 2) * Math.cos(rad), { angle: a });
  gs(0.85); doc.setDrawColor(214, 32, 32); doc.setLineWidth(0.9); doc.rect(X + 1.2, Y + 1.2, W - 2.4, H - 2.4);
  gs(1); doc.setFont('courier', 'bold'); doc.setFontSize(6);
  var teks = 'DIBATALKAN' + (b.waktu ? ' ' + b.waktu : '') + (b.oleh ? ' · ' + b.oleh : '') + (b.alasan ? ' · ' + b.alasan : ''), baris = doc.splitTextToSize(teks, W - 8);
  doc.text(baris.length > 1 ? String(baris[0]).replace(/.$/, '…') : baris[0] || 'DIBATALKAN', X + W / 2, Y + 44.1, { align: 'center' }); // di sela kotak besar (s/d Y+42) dan baris Tanggal
  doc.setTextColor(0, 0, 0); doc.setDrawColor(0); doc.setFont('courier', 'bold');
}
function KanvasDoc_(F) {
  this.kanvas_ = true; this.hal = []; this.s = { fs: 16, font: 'helvetica', gaya: 'normal', teks: '#000', garis: '#000', lw: 0.2, op: 1 };
  var self = this; this.GState = function (o) { this.opacity = o && o.opacity != null ? o.opacity : 1; }; this.setGState = function (g) { self.s.op = g && g.opacity != null ? g.opacity : 1; };
  this.addPage(F, 'landscape');
}
function ttdTebal_(src,cb){
  var beres=false, tm=0; function jadi(o){ if(beres) return; beres=true; clearTimeout(tm); cb(o); }
  if(!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(String(src||''))){ jadi({ada:false,ket:'BELUM TTD'}); return; }
  var im=new Image(); tm=setTimeout(function(){ jadi({ada:true,url:src,asli:true}); },3000);
  im.onerror=function(){ jadi({ada:false,ket:'TTD TIDAK TERBACA'}); };
  im.onload=function(){ var hasil;
    try{
      var w=im.naturalWidth||im.width, h=im.naturalHeight||im.height, c=document.createElement('canvas'); c.width=w; c.height=h;
      var x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,w,h); x.drawImage(im,0,0);
      var d=x.getImageData(0,0,w,h).data, x0=w, y0=h, x1=-1, y1=-1, n=0, i, px, py;
      for(py=0;py<h;py++) for(px=0;px<w;px++){ i=(py*w+px)*4; if(d[i]*0.3+d[i+1]*0.59+d[i+2]*0.11<140){ n++; if(px<x0) x0=px; if(px>x1) x1=px; if(py<y0) y0=py; if(py>y1) y1=py; } }
      if(n<25) hasil={ada:false,ket:'TTD KOSONG'};
      else{
        var W=720, H=240, M=14, bw=x1-x0+1, bh=y1-y0+1, s=Math.min((W-2*M)/bw,(H-2*M)/bh,4), dw=bw*s, dh=bh*s;
        var t=document.createElement('canvas'); t.width=W; t.height=H; var tg=t.getContext('2d'); tg.fillStyle='#fff'; tg.fillRect(0,0,W,H); tg.drawImage(c,x0,y0,bw,bh,(W-dw)/2,(H-dh)/2,dw,dh);
        var o=document.createElement('canvas'); o.width=W; o.height=H; var g=o.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,W,H);
        var r=Math.max(0,Math.min(5,Math.round((10-3*s)/2))), a, b;
        g.globalCompositeOperation='multiply'; for(a=-r;a<=r;a++) for(b=-r;b<=r;b++) if(a*a+b*b<=r*r+1) g.drawImage(t,a,b);
        g.globalCompositeOperation='source-over';
        var id=g.getImageData(0,0,W,H), e=id.data, v; for(i=0;i<e.length;i+=4){ v=(e[i]*0.3+e[i+1]*0.59+e[i+2]*0.11)<170?0:255; e[i]=e[i+1]=e[i+2]=v; e[i+3]=255; } g.putImageData(id,0,0);
        hasil={ada:true,url:o.toDataURL('image/png'),skala:s,tebal:r,tinta:n};
      }
    }catch(err){ hasil={ada:true,url:src,asli:true}; }
    jadi(hasil);
  };
  im.src=src;
}
function ttdTebalPeta_(peta){ var L=[]; Object.keys(peta||{}).forEach(function(k){ var o=peta[k]; if(o&&L.indexOf(o)<0) L.push(o); });
  return Promise.all(L.map(function(o){ return new Promise(function(ok){ ttdTebal_(o.ttd,function(h){ o.ttdKet=h.ada?'':h.ket; o.ttd=h.ada?h.url:''; ok(); }); }); })); }
function svgKePng_(svg, w, h) { return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { try { var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); ok(c.toDataURL('image/png')); } catch (e) { no(e); } }; im.onerror = no; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg width="' + w + '" height="' + h + '" ')); }); }
async function pdfLembarVoucher(opsi) {
  if (PDF_VCR_JALAN) return;
  opsi = opsi && opsi.daftar ? opsi : null; // 13 Nov 2026: satuan (1 voucher PDF / foto) — tanpa opsi = massal dari Riwayat
  var L = opsi ? opsi.daftar : exVoucher({}).filter(function (x) { return x.no; }).concat(vcrBatalLembar_()).sort(exUrut); // + yang BATAL (dicap BATAL)
  if (!L.length) { toast('Tidak ada voucher solar yang cocok dengan saringan Riwayat.', true); return; }
  var btn = opsi ? document.createElement('button') : $('btnPdfVcr'), label = btn.textContent; PDF_VCR_JALAN = true; btn.disabled = true;
  function status(t) { btn.textContent = t; }
  try {
    status('⏳ Mengambil tanda tangan…');
    var ttd = {}; try { var r = await panggil('ttdVoucherSolar', { nomor: L.map(function (x) { return x.no; }) }); if (r && r.peta) ttd = r.peta; } catch (e) {}
    try { await ttdTebalPeta_(ttd); } catch (e) {} /* gaspol-ttd-cetak-27nov */
    var dari = $('rwDari').value, sampai = $('rwSampai').value, shf = $('rwShift').value;
    function tglPanjang(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Number(m[3]) + ' ' + ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][+m[2] - 1] + ' ' + m[1] : ''; }
    var rentang = dari && sampai && dari === sampai ? tglPanjang(dari) : dari || sampai ? (tglPanjang(dari) || 'awal') + ' - ' + (tglPanjang(sampai) || 'akhir') : namaBulan(DATA.periode);
    var nama = 'Voucer Solar ( ' + rentang + ' )' + (shf ? ' - ' + shf.replace(/^shift/i, 'Shift') : '');
    if (opsi) nama = (L.some(function (x) { return x.batal; }) ? 'BATAL ' : '') + 'Voucher Solar ' + L.map(function (x) { return x.no; }).join(' ');
  var kop = '<div class="dmKop"><b>PT. WHALE HOLDER LOGISTIC</b><small>COAL HAULING · MINING LOGISTICS</small></div>';
  function tbl(rows) { return '<table>' + rows.map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td>: ' + esc(x[1]) + '</td></tr>'; }).join('') + '</table>'; }
  var lembar = L.map(function (x) {
    var k = String(x.no).replace(/\D/g, ''), t = ttd[k] || {}, lit = x.liter == null ? '—' : String(x.liter).replace('.', ',');
    var ttdImg = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(String(t.ttd || '')) ? '<img src="' + t.ttd + '" alt="">' : '<div style="height:39.78px"></div>';
    var adm = t.admin || '', tandaAdmin = '<div>Admin<br>' + (adm ? '<span class="stempel">DISETUJUI &amp; MENGETAHUI<small>' + esc(adm) + ' · ' + esc(t.waktu || '') + '</small><small>ttd elektronik via GASPOL</small></span>' : '<div style="height:39.78px"></div>') + '<br>' + esc(adm) + '</div>';
    var rows = [['Tanggal', tglPendek(x.tgl) + (x.shift ? ' · ' + x.shift : '')], ['Driver', x.driver || ''], ['Unit', (x.lambung || '') + (x.plat ? ' · ' + x.plat : '')], ['Rute', x.rute || x.ket || x.sumber || '']];
    if (x.tanggung === 'KANTOR') rows.push(['Ditanggung', 'KANTOR' + (x.ket && x.rute ? ' · ' + x.ket : '')]);
    if (t.req) rows.push(['Request', t.req]);
    return '<div class="hal pt"><div class="a6">' + kop + '<div class="dmJudul"><h2>VOUCHER SOLAR</h2><span class="nomor">' + esc(x.no) + '</span></div>' +
      '<div class="dmBesar"><b>' + esc(lit) + ' LITER</b><span>JUMLAH SOLAR</span></div>' + tbl(rows) +
      '<div class="ttd">' + tandaAdmin + '<div>' + (t.jenis === 'SOLAR' ? 'Pengambil' : 'Driver') + ttdImg + esc(x.driver || '') + '</div></div>' + TAMBANG_GARIS_DM + '</div></div>';
  }).join('');
    // area kerja tersembunyi; CSS cetak dot matrix diberi awalan #pdfVcrKerja supaya tidak mengganggu halaman ini
    var css = CSS_VCR_DM.split('#cetak.dm').join('#pdfVcrKerja.dm') + ' #pdfVcrKerja .hal{background:#fff;position:relative;overflow:hidden;margin:0 0 10px}#pdfVcrKerja .pt{width:4.1in;height:5.4in}#pdfVcrKerja .ls{width:5.4in;height:4.1in;display:flex;align-items:center;justify-content:center}' +
      '#pdfVcrKerja .cover{font:italic 900 64px "Arial Black",Arial,sans-serif;letter-spacing:-.01em;color:#000;white-space:nowrap}#pdfVcrKerja.dm .a6{margin:0.2in auto 0!important;border:2.6px solid #000!important;outline:none!important}';
    // 1 Nov 2026 (Reza: halaman voucher kosong di iPhone): TANPA html2canvas — voucher DIGAMBAR LANGSUNG dengan jsPDF (teks, garis, kotak,
    // gambar ttd) meniru lembar cetak dot matrix. Sama hasilnya di Safari / Chrome / HP / laptop.
    status('⏳ Membuat PDF…');
    var F = [104.14, 137.16], doc = opsi && opsi.foto ? new KanvasDoc_(F) : new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: F });
    doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(44); doc.text('VOUCER SOLAR', F[1] / 2, F[0] / 2 + 5, { align: 'center' });
    var tambang = null; try { tambang = await svgKePng_(TAMBANG_GARIS_DM, 1080, 110); } catch (e) {}
    var H = { length: L.length + 1 };
    L.forEach(function (x, n) {
      status('⏳ Membuat PDF ' + (n + 2) + '/' + (L.length + 1) + '…');
      doc.addPage(F, 'portrait');
      var t = ttd[String(x.no).replace(/\D/g, '')] || {}, X = 5.08, Y = 5.08, W = 93.98, Hh = 127, cx = X + W / 2, lit = x.liter == null ? '—' : String(x.liter).replace('.', ',');
      doc.setDrawColor(0); doc.setLineWidth(0.7); doc.rect(X, Y, W, Hh);
      doc.setFont('courier', 'bold'); doc.setFontSize(12.5); doc.text('PT. WHALE HOLDER LOGISTIC', cx, Y + 7.5, { align: 'center' });
      doc.setFontSize(7.6); doc.text('COAL HAULING · MINING LOGISTICS', cx, Y + 11.3, { align: 'center' });
      doc.setLineWidth(0.5); doc.line(X + 3, Y + 13.2, X + W - 3, Y + 13.2);
      doc.setFontSize(13); doc.text('VOUCHER SOLAR', X + 3.5, Y + 20.3);
      doc.setFontSize(10.5); var nw = doc.getTextWidth(String(x.no)) + 5; doc.setLineWidth(0.5); doc.rect(X + W - 3.5 - nw, Y + 15.6, nw, 6.6); doc.text(String(x.no), X + W - 3.5 - nw / 2, Y + 20.2, { align: 'center' });
      doc.setLineWidth(0.4); doc.rect(X + 3.5, Y + 24.5, W - 7, 17.5); doc.rect(X + 4.3, Y + 25.3, W - 8.6, 15.9);
      doc.setFontSize(24); doc.text(lit + ' LITER', cx, Y + 35.2, { align: 'center' });
      doc.setFontSize(7.4); doc.text('JUMLAH SOLAR', cx, Y + 39.4, { align: 'center' });
      var rows = [['Tanggal', tglPendek(x.tgl) + (x.shift ? ' · ' + x.shift : '')], ['Driver', x.driver || ''], ['Unit', (x.lambung || '') + (x.plat ? ' · ' + x.plat : '')], ['Rute', x.rute || x.ket || x.sumber || '']];
      if (x.tanggung === 'KANTOR') rows.push(['Ditanggung', 'KANTOR' + (x.ket && x.rute ? ' · ' + x.ket : '')]);
      if (t.req) rows.push(['Request', t.req]);
      var yy = Y + 48; doc.setFontSize(9.4);
      rows.forEach(function (r) { var v = doc.splitTextToSize(': ' + r[1], W - 33); doc.setFont('courier', 'bold'); doc.text(r[0], X + 3.5, yy); doc.text(v, X + 29, yy); yy += 5.2 * v.length; });
      // tanda tangan
      var yb = Y + Hh - 33;
      doc.setFontSize(8.6); doc.text('Admin', X + W * 0.26, yb, { align: 'center' }); doc.text(t.jenis === 'SOLAR' ? 'Pengambil' : 'Driver', X + W * 0.74, yb, { align: 'center' });
      if (t.admin) { capAdmin_(doc, X, yb, W, t.admin, t.waktu); }
      if (/^data:image\/(png|jpeg);base64,/.test(String(t.ttd || ''))) { try { doc.addImage(t.ttd, /png/.test(t.ttd.slice(0, 20)) ? 'PNG' : 'JPEG', X + W * 0.74 - 18, yb + 2, 36, 12); } catch (e) {} }
      else if (t.req) { doc.setFontSize(7.4); doc.text('( ' + (t.ttdKet || 'BELUM TTD') + ' )', X + W * 0.74, yb + 6, { align: 'center' }); } /* gaspol-ttd-cetak-27nov */
      pasLebar_(doc, t.admin, 43, 8.6); doc.text(t.admin || '', X + W * 0.26, yb + 18.4, { align: 'center' }); doc.setFontSize(8.6); doc.text(doc.splitTextToSize(x.driver || '', W * 0.45)[0] || '', X + W * 0.74, yb + 18.4, { align: 'center' });
      if (tambang) doc.addImage(tambang, 'PNG', X + 0.6, Y + Hh - 11.5, W - 1.2, 11); else { doc.setLineWidth(0.4); doc.line(X + 2, Y + Hh - 2, X + W - 2, Y + Hh - 2); }
      if (x.batal) capBatalPdf_(doc, X, Y, W, Hh, x.batal); // 13 Nov 2026: voucher batal tetap ikut, dicap BATAL
    });
    if (opsi) { await selesaiSatuan_(doc, nama, opsi); return; }
    doc.save(nama + '.pdf');
    // cadangan (HP / browser yang memblokir unduhan otomatis): tombol buka / simpan PDF
    var url = doc.output('bloburl'), kotak = $('pdfVcrSiap') || document.createElement('div'); kotak.id = 'pdfVcrSiap';
    kotak.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;background:#0b1a33;color:#fff;border:2px solid #f5b400;border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.4);font:600 14px Arial;max-width:calc(100% - 24px)';
    kotak.innerHTML = '<span>✅ ' + esc(nama) + '.pdf · ' + H.length + ' hal</span><a href="' + url + '" download="' + esc(nama) + '.pdf" target="_blank" rel="noopener" style="background:#f5b400;color:#1a1200;padding:8px 12px;border-radius:10px;text-decoration:none;font-weight:900;white-space:nowrap">📄 Buka / Simpan PDF</a><button type="button" style="background:none;border:0;color:#fff;font-size:18px;cursor:pointer" onclick="this.parentNode.remove()">✕</button>';
    document.body.appendChild(kotak);
    toast('✅ PDF jadi: ' + nama + '.pdf (' + H.length + ' halaman)');
  } catch (e) { toast('Gagal membuat PDF: ' + (e && e.message ? e.message : e) + ' — cek internet lalu coba lagi.', true); }
  finally { PDF_VCR_JALAN = false; btn.disabled = false; btn.textContent = label; }
}
/* kwitansi-kunci-29des: kwitansi terkunci di angka saat driver TTD + kotak DIKOREKSI. Datanya dari server (KwitansiKunci.gs), ikut di tanda tangan. */
function kkPasang_(L, peta) { L.forEach(function (x) { var k = ((peta || {})[x.idTrip] || {}).kc; if (!k) return; x.kc = k; x.no = k.no; if (k.hidup) delete x.batal; }); return L; }
function kkBaris_(k, rpT) {
  var s = function (n) { return n < 0 ? '- ' : '+ '; }, a = [], uj = Math.round(k.dUj || 0), sol = Math.round((k.dSolar || 0) * 100) / 100;
  if (uj) a.push('Selisih UJ ' + s(uj) + rpT(Math.abs(uj)) + (uj > 0 && k.dari.length ? ' dari ' + k.dari.join(', ') : uj < 0 && k.ke.length ? ' pindah ke ' + k.ke.join(', ') : ''));
  if (sol) a.push('solar ' + s(sol) + String(Math.abs(sol)).replace('.', ',') + ' L');
  if (k.batal.length) a.push(k.batal.join(', ') + ' batal'); if (k.lambungB) a.push('unit jadi ' + k.lambungB); if (k.driverB) a.push('driver jadi ' + k.driverB);
  return ['DIKOREKSI SESUDAH TTD ' + k.tanda, 'Sekarang: ' + (k.ruteB || 'tanpa rit') + ' · ' + rpT(k.ujB) + ' · ' + String(k.solarB).replace('.', ',') + ' L', (uj || sol ? [] : ['Jumlah uang dan solar tetap']).concat(a).join(' · ')];
}
function kkKotak_(doc, k, X, W, bawah, rpT) {
  doc.setFontSize(6.4); var L = []; kkBaris_(k, rpT).forEach(function (t) { L = L.concat(doc.splitTextToSize(t, W - 11)); }); var h = 1.8 + L.length * 2.8;
  doc.setLineWidth(0.35); doc.rect(X + 3.5, bawah - h, W - 7, h); L.forEach(function (t, i) { doc.text(t, X + 5.3, bawah - h + 3 + i * 2.8); }); return bawah - h;
}
async function pdfLembarKwitansi(opsi) {
  if (PDF_VCR_JALAN) return;
  opsi = opsi && opsi.daftar ? opsi : null; // 13 Nov 2026: satuan (1 kwitansi PDF / foto) — tanpa opsi = massal dari Riwayat
  var daftar = (opsi ? opsi.daftar : exUangJalan().concat(kwBatalLembar_()).sort(exUrut)).filter(function (x) { return String(x.no || '').trim(); }), grup = {}, urut = []; // + yang BATAL (dicap BATAL)
  daftar.forEach(function (x) { var k = polos(x.no); if (!grup[k]) { grup[k] = []; urut.push(k); } grup[k].push(x); });
  if (!urut.length) { toast('Tidak ada kwitansi uang jalan yang cocok dengan saringan Riwayat.', true); return; }
  var byId = {}; DATA.rows.concat(DATA.dibatalkan || []).forEach(function (r) { byId[r.id] = r; });
  var btn = opsi ? document.createElement('button') : $('btnPdfKw'), label = btn.textContent; PDF_VCR_JALAN = true; btn.disabled = true;
  function status(t) { btn.textContent = t; }
  function rpT(n) { return 'Rp ' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  try {
    status('⏳ Mengambil tanda tangan…');
    var ttd = {}; try { var rs = await panggil('ttdKwitansi', { trip: daftar.map(function (x) { return x.idTrip; }) }); if (rs && rs.peta) ttd = rs.peta; } catch (e) {}
    try { await ttdTebalPeta_(ttd); } catch (e) {} /* gaspol-ttd-cetak-27nov */
    kkPasang_(daftar, ttd); grup = {}; urut = []; daftar.forEach(function (x) { var k = polos(x.no); if (!grup[k]) { grup[k] = []; urut.push(k); } grup[k].push(x); }); /* kwitansi-kunci-29des */
    var dari = $('rwDari').value, sampai = $('rwSampai').value, shf = $('rwShift').value;
    function tglPanjang(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Number(m[3]) + ' ' + ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][+m[2] - 1] + ' ' + m[1] : ''; }
    var rentang = dari && sampai && dari === sampai ? tglPanjang(dari) : dari || sampai ? (tglPanjang(dari) || 'awal') + ' - ' + (tglPanjang(sampai) || 'akhir') : namaBulan(DATA.periode);
    var nama = 'Kwitansi Uang Jalan ( ' + rentang + ' )' + (shf ? ' - ' + shf.replace(/^shift/i, 'Shift') : '');
    if (opsi) nama = (daftar.some(function (x) { return x.batal; }) ? 'BATAL ' : '') + 'Kwitansi ' + daftar[0].no;
    status('⏳ Membuat PDF…');
    var F = [104.14, 137.16], doc = opsi && opsi.foto ? new KanvasDoc_(F) : new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: F });
    doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(30); doc.text('KWITANSI UANG JALAN', F[1] / 2, F[0] / 2 + 4, { align: 'center' });
    var tambang = null; try { tambang = await svgKePng_(TAMBANG_GARIS_DM, 1080, 110); } catch (e) {}
    urut.forEach(function (key, n) {
      status('⏳ Membuat PDF ' + (n + 2) + '/' + (urut.length + 1) + '…');
      doc.addPage(F, 'portrait');
      var L = grup[key], T = L.map(function (x) { return byId[x.idTrip] || {}; }), x0 = L[0], t0 = T[0] || {}, q = ttd[x0.idTrip] || {};
      // hitungan sama dengan lembar cetak (bayarInfo di antrean): total UJ, saldo retur yang ditarik, potong kasbon, liter voucher
      var tot = L.reduce(function (a, x) { return a + (Number(x.uj) || 0); }, 0), ket = T.map(function (r) { return r.keterangan || ''; }).join(' ; ');
      var tUj = 0, tSol = 0; (ket.match(/UJ Rp [\d.]+ dari retur/g) || []).forEach(function (m) { tUj += Number(m.replace(/\D/g, '')) || 0; }); (ket.match(/solar [\d.,]+ L dari retur/g) || []).forEach(function (m) { tSol += Number(m.match(/solar ([\d.,]+)/)[1].replace(',', '.')) || 0; });
      var dt = (String(q.tf || '').match(/diterima Rp ([\d.]+)/) || [])[1], diterima = dt ? Number(dt.replace(/\./g, '')) : tot - tUj, potong = Math.max(0, tot - tUj - diterima);
      var sol = T.reduce(function (a, r) { return a + (Number(r.solar) || 0); }, 0), vL = 0, adaLv = false;
      T.forEach(function (r) { String(r.literVoucher == null ? '' : r.literVoucher).split(/\s*\+\s*/).forEach(function (v) { var nn = Number(String(v).replace(',', '.')); if (v !== '' && !isNaN(nn)) { vL += nn; adaLv = true; } }); });
      if (!adaLv) vL = sol - tSol; vL = Math.round(vL * 100) / 100; tSol = Math.round(tSol * 100) / 100;
      var vcrs = T.map(function (r) { return r.voucher; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
      var g = []; T.forEach(function (r) { var k = String(r.rute || '').trim() + (r.jalur ? ' · ' + r.jalur : ''), a = g[g.length - 1]; if (a && a.k === k) a.n++; else g.push({ k: k, n: 1 }); });
      var perRit = L.length > 1 && L.every(function (x) { return Number(x.uj) === Number(x0.uj); }) ? rpT(x0.uj) + ' × ' + L.length + ' rit' : '';
      var kc = x0.kc, ruteT = g.map(function (z) { return z.k + ' × ' + z.n + ' rit'; }).join(' + '), nRit = L.length, idT = L.map(function (x) { return x.idTrip; }); /* kwitansi-kunci-29des */
      if (kc) { tot = kc.uj; diterima = kc.terima == null ? tot - tUj : kc.terima; potong = Math.max(0, tot - tUj - diterima); vL = Math.round((kc.solar - tSol) * 100) / 100; vcrs = [kc.vcr]; perRit = ''; ruteT = kc.rute; nRit = kc.rit; idT = kc.ids; if (kc.lambungB) x0 = Object.assign({}, x0, { lambung: kc.lambung, plat: '' }); if (kc.driverB) x0 = Object.assign({}, x0, { driver: kc.driver }); }
      var adm = q.admin, wkt = q.waktu;
      if (!adm) { var m2 = String(t0.diinput || '').match(/^(\d{2}\/\d{2}\/\d{4} \d{2}:\d{2})\s*·\s*(.+)$/); if (m2) { adm = m2[2].trim(); wkt = m2[1]; } }
      var X = 5.08, Y = 5.08, W = 93.98, Hh = 127, cx = X + W / 2;
      doc.setDrawColor(0); doc.setLineWidth(0.7); doc.rect(X, Y, W, Hh);
      doc.setFont('courier', 'bold'); doc.setFontSize(12.5); doc.text('PT. WHALE HOLDER LOGISTIC', cx, Y + 7.5, { align: 'center' });
      doc.setFontSize(7.6); doc.text('COAL HAULING · MINING LOGISTICS', cx, Y + 11.3, { align: 'center' });
      doc.setLineWidth(0.5); doc.line(X + 3, Y + 13.2, X + W - 3, Y + 13.2);
      doc.setFontSize(11.2); doc.text('KWITANSI UANG JALAN', X + 3.5, Y + 20.3);
      doc.setFontSize(9.6); var no = String(x0.no), nw = doc.getTextWidth(no) + 4; doc.setLineWidth(0.5); doc.rect(X + W - 3.5 - nw, Y + 15.8, nw, 6.2); doc.text(no, X + W - 3.5 - nw / 2, Y + 20.1, { align: 'center' });
      doc.setLineWidth(0.4); doc.rect(X + 3.5, Y + 24.5, W - 7, 17.5); doc.rect(X + 4.3, Y + 25.3, W - 8.6, 15.9);
      doc.setFontSize(22); doc.text(rpT(diterima), cx, Y + 35.2, { align: 'center' });
      doc.setFontSize(6.8); doc.text(diterima !== tot ? 'DITERIMA DRIVER · TOTAL UJ ' + rpT(tot) : 'UANG JALAN' + (nRit > 1 ? ' · ' + nRit + ' RIT' : ''), cx, Y + 39.4, { align: 'center' });
      var rows = [['Tanggal', tglPendek(x0.tgl) + (x0.shift ? ' · ' + x0.shift : '')], ['Trip', idT.join(', ')], ['Driver', x0.driver || ''], ['Unit', (x0.lambung || '') + (x0.plat ? ' · ' + x0.plat : '')],
        ['Rute', ruteT]];
      if (perRit) rows.push(['Per rit', perRit]);
      if (tUj) rows.push(['Saldo retur', '- ' + rpT(tUj) + ' (sudah di driver)']);
      if (potong) rows.push(['Potong kasbon', '- ' + rpT(potong)]);
      rows.push(['Solar', String(vL).replace('.', ',') + ' L voucher' + (tSol ? ' + ' + String(tSol).replace('.', ',') + ' L di tangki' : '') + ' · ' + (vcrs.join(', ') || '-')]);
      if (q.tf && !/diterima/.test(q.tf)) rows.push(['Ket', q.tf]);
      if (q.req) rows.push(['Request', q.req]);
      if (q.catAdmin) rows.push(['Catatan', q.catAdmin]);
      var yy = Y + 47.5, fs = rows.length > 8 ? 7.6 : rows.length > 6 ? 8.2 : 8.8, lh = fs * 0.53, batas = Y + Hh - 36;
      if (kc && !x0.batal) { batas = kkKotak_(doc, kc, X, W, Y + Hh - 36.2, rpT) - 1.4; yy = Y + 46.2; fs = 7.2; lh = 3.05; } /* kwitansi-kunci-29des */
      doc.setFontSize(fs);
      rows.forEach(function (rw) { if (yy > batas) return; var v = doc.splitTextToSize(': ' + rw[1], W - 31); v = v.slice(0, Math.max(1, Math.floor((batas - yy) / lh) + 1)); doc.text(rw[0], X + 3.5, yy); doc.text(v, X + 27, yy); yy += lh * v.length + 0.6; });
      var yb = Y + Hh - 33;
      doc.setFontSize(8.6); doc.text('Admin', X + W * 0.26, yb, { align: 'center' }); doc.text('Driver', X + W * 0.74, yb, { align: 'center' });
      if (adm) { capAdmin_(doc, X, yb, W, adm, wkt); }
      if (/^data:image\/(png|jpeg);base64,/.test(String(q.ttd || ''))) { try { doc.addImage(q.ttd, /png/.test(q.ttd.slice(0, 20)) ? 'PNG' : 'JPEG', X + W * 0.74 - 18, yb + 2, 36, 12); } catch (e) {} }
      else if (q.req) { doc.setFontSize(7.4); doc.text('( ' + (q.ttdKet || 'BELUM TTD') + ' )', X + W * 0.74, yb + 6, { align: 'center' }); } /* gaspol-ttd-cetak-27nov */
      pasLebar_(doc, adm, 43, 8.6); doc.text(adm || '', X + W * 0.26, yb + 18.4, { align: 'center' }); doc.setFontSize(8.6); doc.text(doc.splitTextToSize(x0.driver || '', W * 0.45)[0] || '', X + W * 0.74, yb + 18.4, { align: 'center' });
      if (tambang) doc.addImage(tambang, 'PNG', X + 0.6, Y + Hh - 11.5, W - 1.2, 11); else { doc.setLineWidth(0.4); doc.line(X + 2, Y + Hh - 2, X + W - 2, Y + Hh - 2); }
      if (x0.batal) capBatalPdf_(doc, X, Y, W, Hh, x0.batal); // 13 Nov 2026: kwitansi batal tetap ikut, dicap BATAL
    });
    if (opsi) { await selesaiSatuan_(doc, nama, opsi); return; }
    var hal = urut.length + 1;
    doc.save(nama + '.pdf');
    var url = doc.output('bloburl'), kotak = $('pdfVcrSiap') || document.createElement('div'); kotak.id = 'pdfVcrSiap';
    kotak.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;background:#0b1a33;color:#fff;border:2px solid #f5b400;border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.4);font:600 14px Arial;max-width:calc(100% - 24px)';
    kotak.innerHTML = '<span>✅ ' + esc(nama) + '.pdf · ' + hal + ' hal</span><a href="' + url + '" download="' + esc(nama) + '.pdf" target="_blank" rel="noopener" style="background:#f5b400;color:#1a1200;padding:8px 12px;border-radius:10px;text-decoration:none;font-weight:900;white-space:nowrap">📄 Buka / Simpan PDF</a><button type="button" style="background:none;border:0;color:#fff;font-size:18px;cursor:pointer" onclick="this.parentNode.remove()">✕</button>';
    document.body.appendChild(kotak);
    toast('✅ PDF jadi: ' + nama + '.pdf (' + hal + ' halaman)');
  } catch (e) { toast('Gagal membuat PDF: ' + (e && e.message ? e.message : e) + ' — cek internet lalu coba lagi.', true); }
  finally { PDF_VCR_JALAN = false; btn.disabled = false; btn.textContent = label; }
}
KanvasDoc_.prototype = {
  addPage: function (F, arah) { var a = Math.min(F[0], F[1]), b = Math.max(F[0], F[1]); this.hal.push(arah === 'landscape' ? { w: b, h: a, op: [] } : { w: a, h: b, op: [] }); return this; },
  deletePage: function (n) { this.hal.splice(n - 1, 1); return this; },
  _p: function (o) { o.s = Object.assign({}, this.s); this.hal[this.hal.length - 1].op.push(o); return this; },
  setFont: function (f, g) { this.s.font = f || this.s.font; if (g) this.s.gaya = g; return this; },
  setFontSize: function (n) { this.s.fs = n; return this; },
  setTextColor: function (r, g, b) { this.s.teks = g == null ? (typeof r === 'number' ? 'rgb(' + r + ',' + r + ',' + r + ')' : r) : 'rgb(' + r + ',' + g + ',' + b + ')'; return this; },
  setDrawColor: function (r, g, b) { this.s.garis = g == null ? (typeof r === 'number' ? 'rgb(' + r + ',' + r + ',' + r + ')' : r) : 'rgb(' + r + ',' + g + ',' + b + ')'; return this; },
  setLineWidth: function (n) { this.s.lw = n; return this; },
  _font: function (s, k) { var fam = s.font === 'courier' ? '"Courier New",Courier,monospace' : s.font === 'times' ? '"Times New Roman",serif' : 'Arial,Helvetica,sans-serif', g = String(s.gaya || '');
    return (/italic/.test(g) ? 'italic ' : '') + (/bold/.test(g) ? 'bold ' : '') + (s.fs * 0.3528 * k).toFixed(2) + 'px ' + fam; },
  _ukur: function () { if (!this._c) this._c = document.createElement('canvas').getContext('2d'); return this._c; },
  getTextWidth: function (t) { var c = this._ukur(); c.font = this._font(this.s, 10); return c.measureText(String(t)).width / 10; },
  splitTextToSize: function (t, maks) {
    var self = this, out = []; String(t == null ? '' : t).split('\n').forEach(function (par) {
      var kata = par.split(' '), baris = '';
      kata.forEach(function (k) { var coba = baris ? baris + ' ' + k : k; if (self.getTextWidth(coba) <= maks || !baris) { baris = coba; while (self.getTextWidth(baris) > maks && baris.length > 1) { var potong = baris.length - 1; while (potong > 1 && self.getTextWidth(baris.slice(0, potong)) > maks) potong--; out.push(baris.slice(0, potong)); baris = baris.slice(potong); } } else { out.push(baris); baris = k; } });
      out.push(baris);
    }); return out;
  },
  text: function (t, x, y, o) { return this._p({ k: 't', t: t, x: x, y: y, o: o || {} }); },
  rect: function (x, y, w, h) { return this._p({ k: 'r', x: x, y: y, w: w, h: h }); },
  line: function (a, b, c, d) { return this._p({ k: 'l', x: a, y: b, x2: c, y2: d }); },
  addImage: function (src, fmt, x, y, w, h) { return this._p({ k: 'i', src: src, x: x, y: y, w: w, h: h }); },
  /** gambar halaman ke-n (1 = pertama) jadi kanvas */
  render: async function (n, k) {
    k = k || 10; var hal = this.hal[n - 1], c = document.createElement('canvas'), x = c.getContext('2d'), self = this, gbr = {};
    c.width = Math.round(hal.w * k); c.height = Math.round(hal.h * k); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await Promise.all(hal.op.filter(function (o) { return o.k === 'i'; }).map(function (o) { return new Promise(function (ok) { if (gbr[o.src]) return ok(); var im = new Image(); im.onload = function () { gbr[o.src] = im; ok(); }; im.onerror = function () { ok(); }; im.src = o.src; }); }));
    hal.op.forEach(function (o) {
      var s = o.s; x.save(); x.globalAlpha = s.op;
      if (o.k === 't') {
        x.font = self._font(s, k); x.fillStyle = s.teks; x.textBaseline = 'alphabetic'; x.textAlign = o.o.align === 'center' ? 'center' : o.o.align === 'right' ? 'right' : 'left';
        var L = Array.isArray(o.t) ? o.t : [o.t], lh = s.fs * 0.3528 * 1.15 * k;
        x.translate(o.x * k, o.y * k); if (o.o.angle) x.rotate(-o.o.angle * Math.PI / 180);
        L.forEach(function (t, i) { x.fillText(String(t), 0, i * lh); });
      } else if (o.k === 'r') { x.strokeStyle = s.garis; x.lineWidth = s.lw * k; x.strokeRect(o.x * k, o.y * k, o.w * k, o.h * k); }
      else if (o.k === 'l') { x.strokeStyle = s.garis; x.lineWidth = s.lw * k; x.beginPath(); x.moveTo(o.x * k, o.y * k); x.lineTo(o.x2 * k, o.y2 * k); x.stroke(); }
      else if (o.k === 'i' && gbr[o.src]) x.drawImage(gbr[o.src], o.x * k, o.y * k, o.w * k, o.h * k);
      x.restore();
    });
    return c;
  }
};
    var opsi = { foto: true, daftar: [] }, batal = (DATA.dibatalkan || []).length > 0, R = batal ? DATA.dibatalkan : DATA.rows, r = R.filter(function (x) { return x.id === DATA.id; })[0];
    if (DATA.jenis === 'kw') opsi.daftar = R.map(function (x) { var it = itemKwTrip_(x); if (batal) it.batal = infoBatalTrip_(x); return it; }); // = lembarSatuan_
    else if (DATA.voucherSolar.length) opsi.daftar = [itemVcrSaja_(DATA.voucherSolar[0])].filter(function (x) { return x.no; });
    else opsi.daftar = itemVcrTrip_(r).map(function (x) { if (batal) x.batal = infoBatalTrip_(r); return x; });
    if (!opsi.daftar.length) return Promise.reject(new Error('Tidak ada nomor untuk dibuat lembarnya.'));
    return (DATA.jenis === 'kw' ? pdfLembarKwitansi : pdfLembarVoucher)(opsi).then(function () { if (!HASIL) throw new Error(PESAN || 'Lembar gagal dibuat.'); return HASIL; });
  }
  /** PDF dari gambar JPG: 1 lembar = 1 halaman */
  function pdf(h) {
    var obj = [], tambah = function (a) { obj.push(a); return obj.length; }, hal = [], pt = function (mm) { return (mm * 72 / 25.4).toFixed(2); }, nK = tambah(null), nP = tambah(null);
    h.lembar.forEach(function (l) {
      var g = atob(l.url.split(',')[1]), W = pt(l.mm[0]), H = pt(l.mm[1]), nI = tambah('<< /Type /XObject /Subtype /Image /Width ' + l.w + ' /Height ' + l.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + g.length + ' >>\nstream\n' + g + '\nendstream'), s = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /G Do Q', nS = tambah('<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream');
      hal.push(tambah('<< /Type /Page /Parent ' + nP + ' 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Contents ' + nS + ' 0 R /Resources << /XObject << /G ' + nI + ' 0 R >> >> >>'));
    });
    obj[nK - 1] = '<< /Type /Catalog /Pages ' + nP + ' 0 R >>'; obj[nP - 1] = '<< /Type /Pages /Kids [' + hal.map(function (n) { return n + ' 0 R'; }).join(' ') + '] /Count ' + hal.length + ' >>';
    var t = '%PDF-1.4\n', pos = []; obj.forEach(function (o, i) { pos.push(t.length); t += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; }); var x = t.length;
    t += 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + pos.map(function (p) { return ('0000000000' + p).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (obj.length + 1) + ' /Root ' + nK + ' 0 R >>\nstartxref\n' + x + '\n%%EOF\n'; return btoa(t);
  }
  window.WHL_ADMCETAK = { buat: cetak, pdf: pdf };
})();
