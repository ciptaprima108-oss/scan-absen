/* poskontrol-p2h.js — p2h-poskontrol-11des (Armand, 11 Des 2026). BERKAS BARU App WHL (www).
 * "📋 P2H Kelengkapan / Serah Terima" di layar Pos Kontrol: isi P2H kelengkapan (11 item BAIK / RUSAK / TIDAK ADA, sisa minyak,
 * stock BBM, pemeriksa, driver, foto), serah terima unit (driver lama -> driver baru), dan TRACK RECORD per unit / per driver (dropdown).
 * Data masuk sheet DATA P2H + LOG P2H yang SAMA dengan form web ?mode=p2h (server PkAppP2h.gs -> submitP2HCid / submitP2HTrontonCid).
 * Dipanggil dari poskontrol.js lewat jembatan window.WHL_PK_P2H (pita di atas papan, modal jenis 'p2k', klik p2k*, ubah).
 * Tanpa berkas ini = Pos Kontrol seperti sebelumnya. Tanpa alert/confirm/prompt; kirim = tekan 2x. Site lain: ikut server site aktif.
 * Penanda: window.WHL_PK_P2H = {
 */
(function () {
  'use strict';
  var A = null, INFO = null, INFO_T = 0, MUAT_INFO = null;
  var SM_CEPAT = ['PENUH', '3/4', '1/2', '1/4', 'KOSONG'];
  function e(s) { return A.esc(s); }
  function api() { return window.WHL_API && window.WHL_API.Pusat; }
  function panggil(aksi, data, ms) {
    var S = A.ctx && A.ctx() && A.ctx().sesi ? A.ctx().sesi() : null, P = api();
    if (!P) return Promise.reject(new Error('App belum siap.'));
    return P.panggil('pusatPosKontrol', [S && S.tokenPusat, aksi, data || {}], ms || 45000);
  }
  function rapat(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function nm(s) { return String(s == null ? '' : s).trim().toUpperCase().replace(/\s+/g, ' '); }
  function lbP(s) { return String(s || '').replace(/^WHL\s*/i, ''); }
  function cidBaru() { return 'p2k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function siteMati() { try { return !!(window.WHL_SITE && window.WHL_SITE.mati && window.WHL_SITE.mati('p2k')); } catch (x) { return false; } }

  function gaya() {
    if (document.getElementById('p2kGaya')) return;
    var st = document.createElement('style'); st.id = 'p2kGaya';
    st.textContent = [
      '.p2kPita{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;border-radius:16px;border:0;background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;font-size:15.5px;font-weight:900;padding:8px 14px;margin-bottom:10px;box-shadow:var(--bayang);text-align:left}',
      '.p2kPita .ik{font-size:24px;width:38px;height:38px;border-radius:12px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;flex:none}.p2kPita small{display:block;font-size:11.5px;font-weight:700;opacity:.92;margin-top:2px}',
      '.p2kTab{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0 10px}.p2kTab button{min-height:46px;border-radius:14px;border:1px solid var(--garis);background:var(--panel);color:var(--teks);font-size:14px;font-weight:800}',
      '.p2kTab button.on{background:rgba(79,70,229,.14);border-color:#4f46e5;color:var(--teks);box-shadow:0 0 0 2px #4f46e5 inset}',
      '.p2kSel{width:100%;box-sizing:border-box;font-size:16px;min-height:48px;padding:10px 12px;border-radius:12px;border:1px solid var(--garis);background:var(--isian,var(--panel));color:var(--teks);font-family:inherit;font-weight:700}',
      '.p2kGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px;margin-top:10px}',
      '.p2kU{position:relative;border:1px solid var(--garis);background:var(--panel);color:var(--teks);border-radius:12px;padding:7px 4px 6px;text-align:center;min-height:58px;font-family:inherit}',
      '.p2kU b{display:block;font-size:17px;font-weight:900;letter-spacing:.2px}.p2kU small{display:block;font-size:10.5px;font-weight:700;color:var(--redup);margin-top:1px}',
      '.p2kU.ok{border-left:4px solid #16a34a}.p2kU.tm{border-left:4px solid #f59e0b}.p2kU.bl{border-style:dashed;opacity:.85}',
      '.p2kU i{position:absolute;top:4px;right:5px;font-style:normal;font-size:10px;font-weight:900;border-radius:999px;padding:1px 5px;background:#f59e0b;color:#1a1000}.p2kU i.ul{left:5px;right:auto;background:#dc2626;color:#fff}',
      '.p2kRing{background:var(--panel);border:1px solid var(--garis);border-radius:16px;padding:10px 12px;margin-bottom:10px}',
      '.p2kRing .jd{font-size:13px;font-weight:900;margin-bottom:6px}',
      '.p2kChip{display:block;font-size:13px;line-height:1.45;border-radius:10px;padding:6px 9px;margin-top:5px;font-weight:700;word-break:break-word}',
      '.p2kChip.th{background:rgba(220,38,38,.1);border:1px solid rgba(220,38,38,.35)}.p2kChip.rs{background:rgba(245,158,11,.13);border:1px solid rgba(245,158,11,.45)}.p2kChip.ul{background:rgba(124,58,237,.1);border:1px solid rgba(124,58,237,.4)}.p2kChip.ok{background:rgba(22,163,74,.1);border:1px solid rgba(22,163,74,.4)}',
      '.p2kR{background:var(--panel);border:1px solid var(--garis);border-left:4px solid #16a34a;border-radius:14px;padding:9px 11px;margin-bottom:8px;font-size:12.5px;line-height:1.5;color:var(--redup);word-break:break-word}',
      '.p2kR.tm{border-left-color:#f59e0b}.p2kR.st{border-left-color:#4f46e5}.p2kR .a{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap;color:var(--teks)}.p2kR .a b{font-size:14px}.p2kR .a span{margin-left:auto;font-size:11.5px;font-weight:800;color:var(--redup)}',
      '.p2kR .tg{display:inline-block;font-size:11.5px;font-weight:800;border-radius:999px;padding:2px 7px;margin:3px 4px 0 0}.p2kR .tg.th{background:rgba(220,38,38,.13);color:var(--tMerah,#b91c1c)}.p2kR .tg.rs{background:rgba(245,158,11,.18);color:var(--teks)}',
      '.p2kR .stx{color:var(--teks);font-weight:800;margin-top:2px}.p2kR a{color:var(--utama);font-weight:800}',
      '.p2kIt{display:grid;grid-template-columns:1fr;gap:4px;padding:8px 0;border-top:1px solid var(--garis)}.p2kIt:first-of-type{border-top:0}.p2kIt .n{font-size:13.5px;font-weight:900}',
      '.p2kIt .b3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px}.p2kIt .b3 button{min-height:42px;border-radius:11px;border:1px solid var(--garis);background:var(--panel2);color:var(--teks);font-size:12.5px;font-weight:800;font-family:inherit}',
      '.p2kIt .b3 button.on.BAIK{background:#16a34a;border-color:#16a34a;color:#fff}.p2kIt .b3 button.on.RUSAK{background:#f59e0b;border-color:#f59e0b;color:#1a1000}.p2kIt .b3 button.on.TIDAKADA{background:#dc2626;border-color:#dc2626;color:#fff}',
      '.p2kIt.beda .n::after{content:" · berubah";font-size:11px;font-weight:800;color:#0ea5e9}',
      '.p2kAl{text-transform:none}.p2kUp{text-transform:uppercase}',
      '.p2kFotoPrev{display:block;margin-top:8px;border-radius:12px;max-width:100%;max-height:220px;object-fit:contain;background:#000}',
      '.p2kInfo{font-size:12.5px;line-height:1.45;border-radius:12px;padding:8px 10px;margin:6px 0 2px;background:rgba(79,70,229,.08);border:1px solid rgba(79,70,229,.3);color:var(--teks)}',
      '.p2kPer{background:var(--panel);border:2px solid #4f46e5;border-radius:16px;padding:12px;margin:8px 0}.p2kPer .bar{font-size:13px;line-height:1.5;padding:6px 0;border-top:1px solid var(--garis);word-break:break-word}.p2kPer .bar:first-child{border-top:0}',
      '.p2kOk{font-size:13.5px;line-height:1.5;border-radius:12px;padding:10px 12px;margin:8px 0;background:rgba(22,163,74,.1);border:1px solid rgba(22,163,74,.4);color:var(--teks);font-weight:800}',
      '.p2kWarn{font-size:12.5px;line-height:1.45;border-radius:12px;padding:8px 10px;margin-bottom:10px;background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.45);color:var(--teks)}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- hak & pita ---------- */
  function boleh(s) { return !!s && !!s.g && !siteMati(); }
  function tombolAtas(s) {
    if (!boleh(s)) return '';
    gaya();
    return '<button type="button" class="p2kPita" data-p="p2kBuka"><span class="ik">📋</span><span>P2H Kelengkapan / Serah Terima<small>isi P2H unit · serah terima driver · track record per unit & driver</small></span></button>';
  }

  /* ---------- muat ---------- */
  function muatInfo(paksa) {
    if (INFO && !paksa && Date.now() - INFO_T < 180000) return Promise.resolve(INFO);
    if (MUAT_INFO && !paksa) return MUAT_INFO;
    MUAT_INFO = panggil('p2kInfo', {}, 60000).then(function (h) {
      MUAT_INFO = null;
      if (!h || !h.ok) throw new Error((h && h.pesan) || 'Gagal memuat data P2H.');
      INFO = h; INFO_T = Date.now(); return h;
    }, function (x) { MUAT_INFO = null; throw x; });
    return MUAT_INFO;
  }
  function M() { var m = A.modal(); return m && m.jenis === 'p2k' ? m : null; }
  function gambar() { if (M()) A.gambarModal(); }
  function arAktif(m) { var L = (INFO && INFO.armada) || []; if (!L.some(function (a) { return a.kode === m.ar; })) m.ar = L[0] ? L[0].kode : ''; return L.filter(function (a) { return a.kode === m.ar; })[0] || null; }
  function muatRiwayat(m, q) {
    m.R = null; m.galat = ''; var aku = (m.urut = (m.urut || 0) + 1);
    panggil('p2kRiwayat', q, 60000).then(function (h) {
      if (M() !== m || m.urut !== aku) return;
      if (!h || !h.ok) { m.galat = (h && h.pesan) || 'Gagal memuat riwayat.'; m.R = { ok: false, list: [] }; } else m.R = h;
      gambar();
    }, function (x) { if (M() !== m || m.urut !== aku) return; m.galat = ((x && x.message) || 'Tidak ada sinyal.') + ' Coba lagi.'; m.R = { ok: false, list: [] }; gambar(); });
  }

  /* ---------- tampilan: kepala & beranda ---------- */
  function kepala(t) { return '<h3>' + t + '<button type="button" class="tutupX" data-p="tutupModal" aria-label="Tutup">✕</button></h3>'; }
  function pilihArmada(m, nama) {
    var L = (INFO && INFO.armada) || [];
    if (L.length < 2) return '';
    return '<div class="pkaChips" style="margin-bottom:8px">' + L.map(function (a) { return '<button type="button" data-p="' + nama + ':' + e(a.kode) + '" class="' + (m.ar === a.kode ? 'on' : '') + '">🚛 ' + e(a.label) + ' (' + a.unit.length + ')</button>'; }).join('') + '</div>';
  }
  function opsiUnit(a, pilih) {
    return '<option value="">— pilih no lambung —</option>' + (a ? a.unit : []).map(function (u) { return '<option value="' + e(u) + '"' + (rapat(u) === rapat(pilih) ? ' selected' : '') + '>' + e(u) + '</option>'; }).join('');
  }
  function opsiDriver(pilih, lb, kosong) {
    var D = (INFO && INFO.driver) || [], k = rapat(lb), unit = k ? D.filter(function (d) { return rapat(d.lb) === k; }) : [], lain = D.filter(function (d) { return unit.indexOf(d) < 0; });
    var op = function (d) { return '<option value="' + e(d.nama) + '"' + (nm(d.nama) === nm(pilih) ? ' selected' : '') + '>' + e(d.nama) + (d.lb && rapat(d.lb) !== k ? ' · ' + e(d.lb) : '') + '</option>'; };
    var ada = !pilih || D.some(function (d) { return nm(d.nama) === nm(pilih); });
    return '<option value="">' + e(kosong || '— pilih driver —') + '</option>' + (!ada ? '<option value="' + e(pilih) + '" selected>' + e(pilih) + ' (data lama)</option>' : '')
      + (unit.length ? '<optgroup label="Driver unit ' + e(lb) + '">' + unit.map(op).join('') + '</optgroup>' : '') + '<optgroup label="' + (unit.length ? 'Driver lain' : 'Semua driver') + '">' + lain.map(op).join('') + '</optgroup>';
  }
  function opsiStaf(pilih) {
    var S = (INFO && INFO.staf) || [], G = [['pengawas', 'Pengawas / pimpinan'], ['mekanik', 'Mekanik'], ['tyreman', 'Tyreman'], ['admin', 'Admin'], ['lain', 'Staf lain']];
    var ada = !pilih || S.some(function (s) { return nm(s.nama) === nm(pilih); });
    return '<option value="">— pilih staf yang memeriksa —</option>' + (!ada ? '<option value="' + e(pilih) + '" selected>' + e(pilih) + '</option>' : '') + G.map(function (g) {
      var L = S.filter(function (s) { return (s.grup || 'lain') === g[0]; });
      return L.length ? '<optgroup label="' + e(g[1]) + '">' + L.map(function (s) { return '<option value="' + e(s.nama) + '"' + (nm(s.nama) === nm(pilih) ? ' selected' : '') + '>' + e(s.nama) + '</option>'; }).join('') + '</optgroup>' : '';
    }).join('');
  }
  function htmlBeranda(m) {
    var h = kepala('📋 P2H Kelengkapan / Serah Terima');
    if (m.galat && !INFO) return h + '<div class="p2kWarn">⚠️ ' + e(m.galat) + '</div><button type="button" class="pkaTombol abu" data-p="p2kSegar">⟳ Coba lagi</button><div class="pkaMsg"></div>';
    if (!INFO) return h + '<div class="pkaKosong"><span class="putar"></span> Memuat daftar unit & driver…</div><div class="pkaMsg"></div>';
    var a = arAktif(m);
    h += '<div class="sb">Data masuk sheet DATA P2H + LOG P2H yang sama dengan form P2H web. Pilih unit atau driver untuk melihat track record.</div>';
    if (INFO.galat) h += '<div class="p2kWarn">⚠️ Sebagian riwayat belum terbaca: ' + e(INFO.galat) + '</div>';
    if (INFO.bolehIsi) h += '<div class="pkaDua" style="margin-bottom:10px"><button type="button" class="pkaTombol" style="margin:0" data-p="p2kIsi:">＋ Isi P2H</button><button type="button" class="pkaTombol" style="margin:0;background:#4f46e5" data-p="p2kSerah:">🔁 Serah terima</button></div>';
    h += '<div class="p2kTab"><button type="button" data-p="p2kTab:unit" class="' + (m.tab !== 'driver' ? 'on' : '') + '">🚛 Cari per unit</button><button type="button" data-p="p2kTab:driver" class="' + (m.tab === 'driver' ? 'on' : '') + '">🧑‍✈️ Cari per driver</button></div>';
    if (m.tab === 'driver') {
      h += '<div class="pkaLbl">Pilih driver<small>nama lengkap dari data driver (KARTU DRIVER)</small></div><select class="p2kSel" data-p2kv="cariDrv">' + opsiDriver('', '', '— pilih nama driver —') + '</select>';
      return h + '<div class="pkaKecil">Muncul semua P2H & serah terima yang melibatkan driver itu (Trintin & Tronton).</div><div class="pkaMsg"></div>';
    }
    h += pilihArmada(m, 'p2kAr');
    h += '<div class="pkaLbl">Pilih no lambung<small>atau ketuk kotak unit di bawah</small></div><select class="p2kSel" data-p2kv="cariLb">' + opsiUnit(a, '') + '</select>';
    var R = (INFO.ring && INFO.ring[m.ar]) || {}, L = a ? a.unit : [];
    if (m.saring === 'temuan') L = L.filter(function (u) { var x = R[u]; return x && (x.temuan || x.ulang); });
    if (m.saring === 'belum') L = L.filter(function (u) { return !R[u]; });
    if (A.w3 && A.w3() && a && a.unit.length) { var nS3 = a.unit.filter(function (u) { return R[u]; }).length, nM3 = a.unit.filter(function (u) { return R[u] && R[u].temuan; }).length; h = h.replace('</h3>', '</h3>' + A.kepala3({ judul: 'P2H Kelengkapan', label: a.label + ' sudah P2H', angka: nS3 + ' / ' + a.unit.length, ket: nM3 ? nM3 + ' unit ada temuan' : 'tidak ada temuan' })) ; h += '<section class="w3-kotak pkCin">' + A.w3().cincin({ isi: nS3 - nM3, dari: a.unit.length, ket: 'unit lengkap' }) + '<div><b>' + (nS3 - nM3) + ' unit lengkap</b>' + nM3 + ' unit ada barang rusak atau tidak ada<br>' + (a.unit.length - nS3) + ' unit belum pernah P2H</div></section>'; } /* gaya-a-15des: angka dari kotak unit yang sama */
    var nT = (a ? a.unit : []).filter(function (u) { var x = R[u]; return x && (x.temuan || x.ulang); }).length, nB = (a ? a.unit : []).filter(function (u) { return !R[u]; }).length;
    h += '<div class="pkaChips" style="margin-top:10px">' + [['', 'Semua'], ['temuan', '⚠️ Ada temuan (' + nT + ')'], ['belum', 'Belum pernah P2H (' + nB + ')']].map(function (x) { return '<button type="button" data-p="p2kSaring:' + x[0] + '" class="' + ((m.saring || '') === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    h += L.length ? '<div class="p2kGrid">' + L.map(function (u) {
      var x = R[u], c = !x ? 'bl' : (x.temuan ? 'tm' : 'ok');
      return '<button type="button" class="p2kU ' + c + '" data-p="p2kUnit:' + e(u) + '">' + (x && x.temuan ? '<i>' + x.temuan + '</i>' : '') + (x && x.ulang ? '<i class="ul">🔁' + x.ulang + '</i>' : '') + '<b>' + e(lbP(u)) + '</b><small>' + (x ? (x.st ? '🔁 ' : '') + e(x.wp) : 'belum ada') + '</small></button>';
    }).join('') + '</div>' : '<div class="pkaKosong" style="margin-top:10px">Tidak ada unit di saringan ini.</div>';
    return h + '<div class="pkaKecil">Kotak: tanggal P2H terakhir · angka kuning = item rusak / tidak ada di P2H terakhir · 🔁 merah = item bermasalah berulang (60 hari).</div><div class="pkaMsg"></div>';
  }

  /* ---------- track record ---------- */
  /* ---------- p2h-laporan-riwayat-27des (Pak Fanza): laporan JPG dari kartu riwayat (per unit & per driver). Foto lama dibaca dari Drive lewat lh3 (berkasnya memang terbuka lewat tautan). ---------- */
  function lapDataRiwayat(m, x) {
    var it = (INFO && INFO.item) || [], tm = {}, al = {}, penuh = x.nItem >= it.length, t = m.tahap === 'unit' && m.R && m.R.list && m.R.list[0] === x && m.R.terakhir && m.R.terakhir.items;
    (x.temuan || []).forEach(function (q) { tm[q.it] = q.s; });
    String(x.al || '').split('|').forEach(function (p) { var i = p.indexOf(':'); if (i > 0) al[nm(p.slice(0, i))] = p.slice(i + 1).trim(); });
    var w = String(x.w || ''), p = w.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})/), k = lapWaktu();
    return { lb: x.lb, ar: ((INFO.armada || []).filter(function (a) { return a.kode === x.ar; })[0] || {}).label || x.ar || '', kosong: penuh ? '' : 'TIDAK TERCATAT',
      item: it.filter(function (n) { return LAP_BUANG.indexOf(n) < 0; }).map(function (n) { return { n: n, s: tm[n] || (penuh ? 'BAIK' : (t && t[n] ? nm(t[n]) : '')), al: al[n] || '' }; }),
      pm: x.pm, dr: x.st ? (x.st.baru || x.dr) : x.dr, lama: x.st ? (x.st.lama || '-') : '', kd: x.kd, sm: x.sm, tgl: p ? w.slice(0, 16) : w, cetak: k.tgl + ' ' + k.jam,
      nama: 'Laporan_P2H_' + String(x.lb).replace(/[^A-Za-z0-9]+/g, '_') + '_' + (p ? p[3] + p[2] + p[1] + '_' + ('0' + p[4]).slice(-2) + p[5] : k.nama) + '.jpg' };
  }
  function fotoRiwayat(u, cb) {
    var i = String(u || '').match(/\/d\/([\w-]{20,})/) || String(u || '').match(/[?&]id=([\w-]{20,})/); if (!i) { cb(null, !!u); return; }
    var img = new Image(), usai = false, t = setTimeout(function () { habis(null); }, 20000);
    function habis(g) { if (usai) return; usai = true; clearTimeout(t); cb(g, !g); }
    img.crossOrigin = 'anonymous'; img.onload = function () { habis(img); }; img.onerror = function () { habis(null); }; img.src = 'https://lh3.googleusercontent.com/d/' + i[1] + '=w1200';
  }
  function siapkanRiwayat(m, x) {
    ((m.R && m.R.list) || []).forEach(function (y) { if (y !== x) y.lap = null; }); /* 1 gambar saja di memori HP */
    var tiket = x.lap = { tunggu: 1 }; gambar();
    fotoRiwayat(x.ft, function (img, gagal) {
      if (x.lap !== tiket) return;
      try { var d = lapDataRiwayat(m, x); x.lap = { url: lapGambar(d, img), nama: d.nama, tanpaFoto: gagal }; } catch (er) { x.lap = { galat: 1 }; }
      if (M() === m && (m.tahap === 'unit' || m.tahap === 'driver')) gambar();
    });
  }
  function htmlLapRiwayat(x, i) {
    var l = x.lap, t = function (n, s, c) { return '<button type="button" class="pkaTombol ' + c + '" style="width:100%;margin:10px 0 0" data-p="' + n + ':' + i + '">' + s + '</button>'; };
    if (!x.nItem) return '';
    if (!l) return t('p2kLapR', '🖼️ Laporan JPG', 'abu');
    if (l.tunggu) return '<div class="pkaKosong" style="margin-top:10px"><span class="putar"></span> Membuat gambar laporan…</div>';
    if (l.galat) return '<div class="p2kWarn">Gambar laporan gagal dibuat.</div>' + t('p2kLapR', 'Coba lagi', 'abu');
    return t('p2kBagiR', '📤 Bagikan / simpan laporan', 'hj') + (l.tanpaFoto ? '<div class="p2kWarn">Foto bukti tidak termuat, jadi laporan ini tanpa foto.</div>' + t('p2kLapR', 'Coba muat foto lagi', 'abu') : '')
      + '<img alt="Laporan P2H" src="' + l.url + '" style="display:block;width:100%;margin-top:10px;border-radius:12px;border:1px solid var(--garis,#e2e8f0)">';
  }
  function barisRiwayat(x, tampilLb, i) {
    var c = x.st ? 'st' : (x.temuan && x.temuan.length ? 'tm' : ''), h = '<div class="p2kR ' + c + '"><div class="a"><b>' + (tampilLb ? e(x.lb) + ' · ' : '') + (x.st ? '🔁 Serah terima' : '📋 P2H') + '</b>' + (x.peran && x.peran !== 'driver' ? '<em style="font-style:normal;font-weight:800">' + (x.peran === 'menyerahkan' ? '(menyerahkan)' : '(menerima)') + '</em>' : '') + '<span>' + e(x.w) + '</span></div>';
    if (x.st) h += '<div class="stx">🧑‍✈️ ' + e(x.st.lama || '-') + ' ➜ ' + e(x.st.baru || '-') + '</div>' + (x.st.cat ? '<div>📝 ' + e(x.st.cat) + '</div>' : '');
    if (x.nItem) h += x.temuan && x.temuan.length ? '<div>' + x.temuan.map(function (t) { return '<span class="tg ' + (t.s === 'TIDAK ADA' ? 'th' : 'rs') + '">' + (t.s === 'TIDAK ADA' ? '❌ ' : '⚠️ ') + e(t.it) + ' ' + e(t.s) + (t.ul ? ' 🔁' : '') + '</span>'; }).join('') + '</div>' : '<div style="color:var(--tHijau,#0f7a45);font-weight:800">✅ ' + x.nItem + ' item lengkap & baik</div>';
    if (x.al) h += '<div>Alasan: ' + e(x.al) + '</div>';
    h += '<div>👷 ' + e(x.pm || '-') + (x.dr && !x.st ? ' · 🧑‍✈️ ' + e(x.dr) + (x.kd ? ' (' + (x.kd === 'NAIK' ? '⬆️ naik' : x.kd === 'TURUN' ? '⬇️ turun' : e(x.kd)) + ')' : '') : '') + '</div>';
    if (x.sm || x.sb) h += '<div>⛽ ' + e(x.sm || '-') + (x.sb ? ' · 🛢️ ' + e(x.sb) + ' L' : '') + '</div>';
    if (x.ft) h += '<div>📷 <a href="' + e(x.ft) + '" target="_blank" rel="noopener" data-p2kweb="1">lihat foto</a></div>';
    return h + htmlLapRiwayat(x, i) + '</div>'; /* p2h-laporan-riwayat-27des */
  }
  function htmlUnit(m) {
    var h = kepala('🚛 ' + e(m.lb || '') + (m.arLabel ? ' <span class="pkaBd" style="background:#64748b">' + e(m.arLabel) + '</span>' : ''));
    h += '<button type="button" class="pkaTombol abu" style="margin:0 0 10px" data-p="p2kKembali">‹ Daftar unit</button>';
    if (INFO && INFO.bolehIsi) h += '<div class="pkaDua" style="margin-bottom:10px"><button type="button" class="pkaTombol" style="margin:0" data-p="p2kIsi:' + e(m.lb) + '">＋ Isi P2H unit ini</button><button type="button" class="pkaTombol" style="margin:0;background:#4f46e5" data-p="p2kSerah:' + e(m.lb) + '">🔁 Serah terima</button></div>';
    if (m.galat) h += '<div class="p2kWarn">⚠️ ' + e(m.galat) + '</div>';
    var R = m.R;
    if (!R) return h + '<div class="pkaKosong"><span class="putar"></span> Memuat track record…</div><div class="pkaMsg"></div>';
    if (!R.ok) return h + '<div class="pkaMsg"></div>';
    if (A.kepala3) h += A.kepala3({ judul: 'Track record unit', kecil: m.arLabel || 'P2H', label: 'Unit', angka: m.lb || '', ket: R.total + ' catatan P2H' });
    var ri = R.ringkas || [], skr = ri.filter(function (q) { return q.s; }), ul = ri.filter(function (q) { return q.berulang; });
    h += '<div class="p2kRing"><div class="jd">Ringkasan · ' + R.total + ' catatan P2H / serah terima</div>';
    if (!R.total) h += '<div class="p2kChip">Belum ada P2H tercatat untuk unit ini (riwayat mulai 2 Okt 2026).</div>';
    else if (!skr.length) h += '<div class="p2kChip ok">✅ Semua item lengkap di P2H terakhir.</div>';
    skr.forEach(function (q) { h += '<div class="p2kChip ' + (q.s === 'TIDAK ADA' ? 'th' : 'rs') + '">' + (q.s === 'TIDAK ADA' ? '❌ ' : '⚠️ ') + e(q.it) + ' ' + e(q.s) + ' sejak ' + e(q.sejak) + ' · ' + q.n + 'x P2H berturut' + (q.berulang ? ' · 🔁 berulang' : '') + '</div>'; });
    ul.filter(function (q) { return !q.s; }).forEach(function (q) { h += '<div class="p2kChip ul">🔁 ' + e(q.it) + ' bermasalah ' + q.kej + 'x dalam 60 hari (sekarang baik)</div>'; });
    var t = R.terakhir;
    if (t) h += '<div class="pkaKecil" style="margin:8px 0 0">Kondisi tercatat: update ' + e(t.terakhirUpdate || '-') + ' · 👷 ' + e(t.pemeriksa || '-') + ' · 🧑‍✈️ ' + e(t.namaDriver || '-') + (t.sisaMinyak ? ' · ⛽ ' + e(t.sisaMinyak) : '') + '</div>';
    h += '</div>';
    h += (R.list || []).length ? (R.list || []).map(function (x, i) { return barisRiwayat(x, false, i); }).join('') + (R.total > R.list.length ? '<div class="pkaKecil">Tampil ' + R.list.length + ' terbaru dari ' + R.total + '. Semua ada di tab LOG P2H.</div>' : '') : '';
    return h + '<div class="pkaMsg"></div>';
  }
  function htmlDriver(m) {
    var h = kepala('🧑‍✈️ ' + e(m.drv || ''));
    h += '<button type="button" class="pkaTombol abu" style="margin:0 0 10px" data-p="p2kKembali">‹ Cari driver lain</button>';
    if (m.galat) h += '<div class="p2kWarn">⚠️ ' + e(m.galat) + '</div>';
    var R = m.R;
    if (!R) return h + '<div class="pkaKosong"><span class="putar"></span> Memuat track record driver…</div><div class="pkaMsg"></div>';
    if (!R.ok) return h + '<div class="pkaMsg"></div>';
    if (A.kepala3) h += A.kepala3({ judul: 'Track record driver', kecil: 'P2H', label: m.drv || '', angka: String(R.total), ket: 'catatan P2H' });
    h += '<div class="p2kRing"><div class="jd">Ringkasan · ' + R.total + ' catatan</div>';
    if (!R.total) h += '<div class="p2kChip">Belum ada P2H / serah terima dengan driver ini.</div>';
    else h += '<div class="p2kChip">📋 ' + R.total + ' P2H · 🔁 ' + R.nST + ' serah terima · ⚠️ ' + R.nTemuan + ' P2H ada temuan · terakhir ' + e(R.terakhir) + '</div>'
      + '<div class="pkaChips" style="margin-top:8px">' + (R.unit || []).map(function (u) { return '<button type="button" data-p="p2kUnitDrv:' + e(u.lb) + '">🚛 ' + e(u.lb) + ' ×' + u.n + '</button>'; }).join('') + '</div>';
    h += '</div>';
    h += (R.list || []).map(function (x, i) { return barisRiwayat(x, true, i); }).join('');
    if (R.total > (R.list || []).length) h += '<div class="pkaKecil">Tampil ' + R.list.length + ' terbaru dari ' + R.total + '.</div>';
    return h + '<div class="pkaMsg"></div>';
  }

  /* ---------- form isi ---------- */
  function formBaru(m, lb, serah) {
    var a = arAktif(m);
    if (lb && a && !a.unit.some(function (u) { return rapat(u) === rapat(lb); })) { var b = (INFO.armada || []).filter(function (x) { return x.unit.some(function (u) { return rapat(u) === rapat(lb); }); })[0]; if (b) m.ar = b.kode; }
    m.F = { serah: !!serah, ar: m.ar, lb: lb || '', items: {}, alasan: {}, sm: '', sb: '', pm: (INFO && INFO.pemeriksa) || '', dr: '', kd: '', lama: '', baru: '', foto: '', cat: '', cid: cidBaru(), awal: null, prefill: '' };
    m.tahap = 'isi'; m.galat = '';
    if (lb) isiAwal(m);
  }
  function driverUnit(lb) { var k = rapat(lb), d = ((INFO && INFO.driver) || []).filter(function (x) { return rapat(x.lb) === k; }); return d.length === 1 ? d[0].nama : ''; }
  function isiAwal(m) {
    var F = m.F, lb = F.lb; F.prefill = 'muat'; F.awal = null;
    if (!F.dr) F.dr = driverUnit(lb);
    if (F.serah && !F.lama) F.lama = driverUnit(lb);
    panggil('p2kRiwayat', { armada: F.ar, lambung: lb }, 60000).then(function (h) {
      var mm = M(); if (mm !== m || m.F !== F || F.lb !== lb) return;
      var t = h && h.ok && h.terakhir;
      if (t && t.items) {
        F.awal = t.items;
        (INFO.item || []).forEach(function (it) { if (!F.items[it] && t.items[it]) F.items[it] = t.items[it]; });
        if (t.alasan) String(t.alasan).split(/\s*\|\s*/).forEach(function (p) { var i = p.indexOf(':'); if (i > 0) { var k = p.slice(0, i).trim().toUpperCase(); if (F.items[k] === 'TIDAK ADA' && !F.alasan[k]) F.alasan[k] = p.slice(i + 1).trim(); } });
        if (t.namaDriver) { if (!F.serah && !F.dr) F.dr = t.namaDriver; if (F.serah) F.lama = t.namaDriver; }
        F.prefill = 'Diisi dari P2H terakhir (' + (t.terakhirUpdate || '-') + '). Ubah yang beda saja, lalu cek semua item.';
      } else F.prefill = 'Unit ini belum pernah P2H. Isi semua item.';
      m.Rprefill = h && h.ok ? h : null;
      gambar();
    }, function () { var mm = M(); if (mm !== m || m.F !== F) return; F.prefill = 'Data P2H terakhir belum terbaca (sinyal). Isi semua item.'; gambar(); });
  }
  function htmlIsi(m) {
    var F = m.F, a = (INFO.armada || []).filter(function (x) { return x.kode === F.ar; })[0] || arAktif(m);
    var h = kepala(F.serah ? '🔁 Serah terima unit' : '📋 Isi P2H Kelengkapan');
    h += '<div class="p2kTab"><button type="button" data-p="p2kJenis:biasa" class="' + (!F.serah ? 'on' : '') + '">📋 P2H biasa</button><button type="button" data-p="p2kJenis:serah" class="' + (F.serah ? 'on' : '') + '">🔁 Serah terima</button></div>';
    if (F.serah) h += '<div class="p2kInfo">Serah terima = P2H kelengkapan saat unit pindah tangan. Driver lama menyerahkan, driver baru menerima. Tercatat di LOG P2H + tab SERAH TERIMA UNIT.</div>';
    if ((INFO.armada || []).length > 1) h += '<div class="pkaLbl">Armada</div>' + pilihArmada({ ar: F.ar }, 'p2kFAr');
    h += '<div class="pkaLbl">No lambung <span class="w">wajib</span></div><select class="p2kSel" data-p2kv="fLb">' + opsiUnit(a, F.lb) + '</select>';
    if (!F.lb) return h + '<div class="pkaKecil">Pilih no lambung dulu. Isian lain muncul sesudahnya (diisi dari P2H terakhir unit itu).</div><div class="pkaMsg"></div>';
    if (F.prefill === 'muat') h += '<div class="p2kInfo"><span class="putar"></span> Memuat P2H terakhir ' + e(F.lb) + '…</div>';
    else if (F.prefill) h += '<div class="p2kInfo">' + e(F.prefill) + '</div>';
    var ri = (m.Rprefill && m.Rprefill.lambung && rapat(m.Rprefill.lambung) === rapat(F.lb) && m.Rprefill.ringkas) || [];
    var masalah = ri.filter(function (q) { return q.s || q.berulang; });
    if (masalah.length) h += '<div class="p2kWarn">Perhatikan: ' + masalah.map(function (q) { return e(q.it) + (q.s ? ' ' + e(q.s) + ' sejak ' + e(q.sejak) : '') + (q.berulang ? ' (🔁 berulang)' : ''); }).join(' · ') + '</div>';
    /* driver */
    if (F.serah) {
      h += '<div class="pkaLbl">🧑‍✈️ Driver lama (menyerahkan) <span class="w">wajib</span></div><select class="p2kSel" data-p2kv="fLama">' + opsiDriver(F.lama, F.lb) + '</select>'
        + '<div class="pkaLbl">🧑‍✈️ Driver baru (menerima) <span class="w">wajib</span></div><select class="p2kSel" data-p2kv="fBaru">' + opsiDriver(F.baru, F.lb) + '</select>';
    } else {
      h += '<div class="pkaLbl">🧑‍✈️ Nama driver<small>otomatis dari driver unit, ganti kalau beda</small></div><select class="p2kSel" data-p2kv="fDr">' + opsiDriver(F.dr, F.lb) + '</select>'
        + '<div class="pkaChips" style="margin-top:6px">' + [['NAIK', '⬆️ Naik (mulai shift)'], ['TURUN', '⬇️ Turun (selesai shift)']].map(function (x) { return '<button type="button" data-p="p2kKd:' + x[0] + '" class="' + (F.kd === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    }
    /* item */
    var nIsi = (INFO.item || []).filter(function (it) { return F.items[it]; }).length;
    h += '<div class="pkaLbl">🧰 Kelengkapan unit <span class="w">wajib semua</span><small>' + nIsi + '/' + (INFO.item || []).length + ' terisi</small></div>'
      + (A.w3 && A.w3() ? '<div style="margin-bottom:12px">' + A.w3().meter({ persen: (INFO.item || []).length ? nIsi / INFO.item.length * 100 : 0, kiri: 'Sudah dipilih', kanan: nIsi + ' dari ' + (INFO.item || []).length, warna: '#17a06a' }) + '</div>' : '') /* gaya-a-15des */ + '<button type="button" class="pkaTombol abu" style="margin:0 0 6px;min-height:42px" data-p="p2kSemuaBaik">✓ Tandai semua yang kosong = BAIK</button><div class="pkaBox" style="padding:4px 12px">';
    h += (INFO.item || []).map(function (it, i) {
      var s = F.items[it] || '', beda = F.awal && F.awal[it] && s && F.awal[it] !== s;
      return '<div class="p2kIt' + (beda ? ' beda' : '') + '"><div class="n">' + e(it) + '</div><div class="b3">' + ['BAIK', 'RUSAK', 'TIDAK ADA'].map(function (x) { return '<button type="button" data-p="p2kSt:' + i + '|' + x + '" class="' + x.replace(' ', '') + (s === x ? ' on' : '') + '">' + (x === 'BAIK' ? '✓ ' : x === 'RUSAK' ? '⚠ ' : '✕ ') + x + '</button>'; }).join('') + '</div>'
        + (s === 'TIDAK ADA' ? '<input class="pkaIn p2kAl" data-p2kv="al:' + i + '" value="' + e(F.alasan[it] || '') + '" placeholder="alasan tidak ada (wajib), mis. dipinjam unit 040" autocomplete="off">' : '') + '</div>';
    }).join('') + '</div>';
    /* minyak */
    h += '<div class="pkaLbl">⛽ Sisa minyak</div><div class="pkaChips">' + ((INFO.sisaMinyak || SM_CEPAT)).map(function (x) { return '<button type="button" data-p="p2kSm:' + e(x) + '" class="' + (nm(F.sm) === x ? 'on' : '') + '">' + e(x) + '</button>'; }).join('') + '</div>'
      + '<input class="pkaIn p2kUp" style="margin-top:6px" data-p2kv="sm" value="' + e(F.sm) + '" placeholder="atau tulis sendiri" autocomplete="off">'
      + '<div class="pkaLbl">🛢️ Stock BBM unit (liter)</div><input class="pkaIn" data-p2kv="sb" inputmode="decimal" value="' + e(F.sb) + '" placeholder="mis. 120" autocomplete="off">';
    /* pemeriksa */
    h += '<div class="pkaLbl">👷 Yang melakukan P2H <span class="w">wajib</span><small>otomatis = kamu, ganti kalau yang memeriksa orang lain</small></div><select class="p2kSel" data-p2kv="fPm">' + opsiStaf(F.pm) + '</select>';
    if (F.serah) h += '<div class="pkaLbl">📝 Catatan serah terima</div><textarea class="pkaIn" data-p2kv="cat" placeholder="mis. lampu kabin mati, sudah dilaporkan">' + e(F.cat) + '</textarea>';
    /* foto */
    h += '<div class="pkaLbl">📷 Foto bukti<small>disarankan · dikecilkan otomatis</small></div><div class="pkaFoto"><button type="button" class="utama" data-p="p2kFoto:kamera">📷 Foto kamera</button><button type="button" data-p="p2kFoto:galeri">🖼️ Dari galeri</button></div>'
      + '<input type="file" accept="image/*" capture="environment" data-p2kv="foto" id="p2kFileKam" style="display:none"><input type="file" accept="image/*" data-p2kv="foto" id="p2kFileGal" style="display:none">'
      + (F.foto ? '<img class="p2kFotoPrev" src="' + F.foto + '" alt="foto bukti"><button type="button" class="pkaTombol abu" style="min-height:40px;margin-top:6px" data-p="p2kFotoHapus">Hapus foto</button>' : '') + '<div class="pkaFotoSt" id="p2kFotoSt"></div>';
    return h + '<button type="button" class="pkaTombol" data-p="p2kCek">Periksa sebelum kirim ›</button><div class="pkaMsg"></div>';
  }
  function salahIsi(m) {
    var F = m.F; if (!F.lb) return 'Pilih no lambung dulu.';
    var kosong = (INFO.item || []).filter(function (it) { return !F.items[it]; });
    if (kosong.length) return 'Pilih BAIK / RUSAK / TIDAK ADA untuk: ' + kosong.join(', ') + '.';
    var tanpa = (INFO.item || []).filter(function (it) { return F.items[it] === 'TIDAK ADA' && String(F.alasan[it] || '').trim().length < 3; });
    if (tanpa.length) return 'Tulis alasan untuk item TIDAK ADA: ' + tanpa.join(', ') + '.';
    if (!F.pm) return 'Pilih yang melakukan P2H.';
    if (F.serah) {
      if (!F.lama || !F.baru) return 'Pilih driver lama dan driver baru.';
      if (nm(F.lama) === nm(F.baru)) return 'Driver lama dan driver baru tidak boleh sama.';
    }
    return '';
  }
  function htmlPeriksa(m) {
    var F = m.F, t = (INFO.item || []).filter(function (it) { return F.items[it] !== 'BAIK'; });
    var h = kepala(F.serah ? '🔁 Periksa serah terima' : '📋 Periksa P2H') + '<div class="p2kPer">';
    h += '<div class="bar"><b>' + e(F.lb) + '</b> · ' + e(((INFO.armada || []).filter(function (x) { return x.kode === F.ar; })[0] || {}).label || F.ar) + '</div>';
    if (F.serah) h += '<div class="bar">🧑‍✈️ <b>' + e(F.lama) + '</b> ➜ <b>' + e(F.baru) + '</b>' + (F.cat ? '<br>📝 ' + e(F.cat) : '') + '</div>';
    else h += '<div class="bar">🧑‍✈️ ' + e(F.dr || '(driver tidak diisi)') + (F.kd ? ' · ' + (F.kd === 'NAIK' ? '⬆️ naik' : '⬇️ turun') : '') + '</div>';
    h += '<div class="bar">' + (t.length ? t.map(function (it) { return (F.items[it] === 'TIDAK ADA' ? '❌ ' : '⚠️ ') + '<b>' + e(it) + '</b> ' + e(F.items[it]) + (F.alasan[it] && F.items[it] === 'TIDAK ADA' ? ' — ' + e(F.alasan[it]) : ''); }).join('<br>') : '✅ Semua ' + (INFO.item || []).length + ' item BAIK') + '</div>';
    h += '<div class="bar">⛽ ' + e(F.sm || '-') + ' · 🛢️ ' + e(F.sb || '-') + ' L · 👷 ' + e(F.pm) + ' · 📷 ' + (F.foto ? 'ada foto' : 'tanpa foto') + '</div>';
    h += '<div class="bar" style="font-size:12px;color:var(--redup)">Masuk ke: sheet P2H Kelengkapan ' + e(((INFO.armada || []).filter(function (x) { return x.kode === F.ar; })[0] || {}).label || '') + ' (DATA P2H + LOG P2H' + (F.serah ? ' + SERAH TERIMA UNIT' : '') + '), sama dengan form P2H web.</div></div>';
    return h + '<div class="pkaAksiD"><button type="button" class="pkaTombol hj" data-p="p2kYa">✅ Kirim ' + (F.serah ? 'serah terima' : 'P2H') + '</button><button type="button" class="pkaTombol abu" data-p="p2kUlang">‹ Ubah lagi</button></div><div class="pkaMsg"></div>';
  }
  /* ---------- p2h-laporan-app-27des (Pak Fanza): gambar laporan P2H sesudah kirim, isi sama dengan laporan form web (APD & PIPA tidak ikut). Dibuat di HP dari isian yang baru tersimpan. ---------- */
  var LAP_BUANG = ['PIPA', 'HELM SAFETY', 'SEPATU SAFETY', 'ROMPI'], LAP_IK = { 'DONGKRAK': '🔧', 'SAFETY CONE': '🚧', 'KUNCI RODA': '🔩', 'APAR': '🧯', 'GANJAL': '🪵', 'BAN SEREP': '🛞', 'KOTREK': '🪝' };
  function lapWaktu() { var d = new Date(Date.now() + 7 * 3600000).toISOString(); return { tgl: d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4), jam: d.slice(11, 16), nama: d.slice(0, 10).replace(/-/g, '') + '_' + d.slice(11, 16).replace(':', '') }; }
  function lapData(m) {
    var F = m.F, r = m.hasil || {}, w = lapWaktu(), al = {};
    (INFO.item || []).forEach(function (it) { if (F.items[it] === 'TIDAK ADA') al[it] = String(F.alasan[it] || '').trim(); });
    return { lb: r.lambung || F.lb, ar: ((INFO.armada || []).filter(function (x) { return x.kode === F.ar; })[0] || {}).label || F.ar, item: (INFO.item || []).filter(function (it) { return LAP_BUANG.indexOf(it) < 0; }).map(function (it) { return { n: it, s: F.items[it] || '', al: al[it] || '' }; }),
      pm: r.pemeriksa || F.pm, dr: r.driver || (F.serah ? F.baru : F.dr), lama: F.serah ? (r.lama || F.lama) : '', kd: F.serah ? 'NAIK' : F.kd, sm: F.sm, foto: F.foto || '', tgl: w.tgl, cetak: w.tgl + ' ' + w.jam, nama: 'Laporan_P2H_' + String(r.lambung || F.lb).replace(/[^A-Za-z0-9]+/g, '_') + '_' + w.nama + '.jpg' };
  }
  function lapGambar(d, foto) {
    var W = 820, P = 30, L = W - 2 * P, ft = '"Plus Jakarta Sans","Segoe UI",Roboto,-apple-system,Arial,sans-serif', c = document.createElement('canvas'), g = c.getContext('2d'), y;
    function f(b, z) { g.font = b + ' ' + z + 'px ' + ft; }
    function kotak(x, y0, w, h, r, isi, garis) { g.beginPath(); g.moveTo(x + r, y0); g.arcTo(x + w, y0, x + w, y0 + h, r); g.arcTo(x + w, y0 + h, x, y0 + h, r); g.arcTo(x, y0 + h, x, y0, r); g.arcTo(x, y0, x + w, y0, r); g.closePath(); if (isi) { g.fillStyle = isi; g.fill(); } if (garis) { g.strokeStyle = garis; g.lineWidth = 1; g.stroke(); } }
    function tulis(s, x, y0, warna, rata) { g.fillStyle = warna; g.textAlign = rata || 'left'; g.fillText(s, x, y0); }
    function pas(s, w) { s = String(s); if (g.measureText(s).width <= w) return s; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
    function baris(s, w) { var out = [], b = ''; String(s).split(/\s+/).forEach(function (k) { var u = b ? b + ' ' + k : k; if (g.measureText(u).width > w && b) { out.push(b); b = k; } else b = u; }); if (b) out.push(b); return out.map(function (x) { return pas(x, w); }); }
    var hit = function (s) { return d.item.filter(function (x) { return x.s === s; }); }, ada = hit('TIDAK ADA'), rusak = hit('RUSAK'), baik = hit('BAIK'), kosong = hit('');
    var info = [['📅 TANGGAL P2H', d.tgl], ['👷 YANG MELAKUKAN P2H', d.pm], [d.lama ? '🧑‍✈️ DRIVER BARU' : '🧑‍✈️ NAMA DRIVER', d.dr], ['🔀 KETERANGAN DRIVER', d.kd === 'NAIK' ? '⬆️ Naik (mulai shift)' : d.kd === 'TURUN' ? '⬇️ Turun (selesai shift)' : ''], ['⛽ SISA MINYAK', d.sm], ['🚛 ARMADA', d.ar]];
    if (d.lama) info.push(['🔁 DRIVER LAMA', d.lama]);
    /* keterangan yang kurang: dipecah per baris dulu supaya tinggi kotak pas */
    var ket = []; f(400, 14);
    if (ada.length) { ket.push({ t: '❌ Tidak ada:', b: 1, x: 0 }); ada.forEach(function (x) { baris('• ' + x.n + ' — ' + (x.al || 'alasan tidak diisi'), L - 54).forEach(function (t) { ket.push({ t: t, x: 22 }); }); }); }
    if (rusak.length) baris('⚠️ Rusak: ' + rusak.map(function (x) { return x.n; }).join(', '), L - 32).forEach(function (t) { ket.push({ t: t, x: 0, b: 1 }); });
    var fw = 0, fh = 0; if (foto && foto.width) { var k = Math.min(L / foto.width, 460 / foto.height); fw = foto.width * k; fh = foto.height * k; }
    var hK = ket.length ? 22 + ket.length * 22 : 0, nI = Math.ceil(info.length / 3), nB = Math.ceil(d.item.length / 2);
    var H = 112 + 18 + 42 + (hK ? 10 + hK : 0) + 16 + nI * 68 - 10 + 14 + 78 + 40 + nB * 54 + (fh ? 34 + fh + 8 : 0) + 58;
    c.width = W * 2; c.height = Math.round(H) * 2; g.scale(2, 2); g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    var gr = g.createLinearGradient(0, 0, W, 112); gr.addColorStop(0, '#0f766e'); gr.addColorStop(0.55, '#0e7490'); gr.addColorStop(1, '#1d4ed8'); g.fillStyle = gr; g.fillRect(0, 0, W, 112);
    f(800, 24); tulis(pas('LAPORAN P2H KELENGKAPAN UNIT', 540), P, 47, '#fff'); f(400, 13); tulis('Pemeriksaan Harian Kelengkapan Unit · Armada ' + d.ar + ' 🚚', P, 74, '#e6f4f4');
    kotak(W - P - 174, 24, 174, 64, 14, '#fff'); f(700, 10); tulis('NO LAMBUNG', W - P - 87, 41, '#64748b', 'center'); f(800, 26); tulis(pas(d.lb, 158), W - P - 87, 65, '#0e7490', 'center');
    y = 130; var lengkap = baik.length === d.item.length && d.item.length, awas = ada.length || rusak.length;
    kotak(P, y, L, 42, 10, lengkap ? '#dcfce7' : awas ? '#fee2e2' : '#fff7ed', lengkap ? '#86efac' : awas ? '#fca5a5' : '#fed7aa'); f(800, 14);
    tulis(lengkap ? '✅ KELENGKAPAN LENGKAP & BAIK' : awas ? '⚠️ ADA KELENGKAPAN RUSAK / TIDAK ADA' : 'ℹ️ PEMERIKSAAN BELUM LENGKAP', W / 2, y + 22, lengkap ? '#15803d' : awas ? '#b91c1c' : '#c2410c', 'center'); y += 42;
    if (hK) { y += 10; kotak(P, y, L, hK, 10, '#fff1f2', '#fecdd3'); ket.forEach(function (x, i) { f(x.b ? 700 : 500, 14); tulis(x.t, P + 16 + x.x, y + 22 + i * 22, x.b ? '#881337' : '#9f1239'); }); y += hK; }
    y += 16; var wI = (L - 20) / 3;
    info.forEach(function (x, i) { var a = P + (i % 3) * (wI + 10), b = y + Math.floor(i / 3) * 68; kotak(a, b, wI, 58, 10, '#f8fafc', '#e2e8f0'); f(700, 11); tulis(pas(x[0], wI - 24), a + 12, b + 19, '#64748b'); f(700, 14.5); tulis(pas(x[1] || '-', wI - 24), a + 12, b + 40, '#0f172a'); });
    y += nI * 68 - 10 + 14; var wT = (L - 30) / 4;
    [[d.kosong && kosong.length ? (baik.length || '–') : baik.length, 'BAIK', '#dcfce7', '#15803d'], [rusak.length, 'RUSAK', '#fee2e2', '#b91c1c'], [ada.length, 'TIDAK ADA', '#e5e7eb', '#374151'], [kosong.length, d.kosong || 'BELUM DIISI', '#fff7ed', '#c2410c']].forEach(function (t, i) { var a = P + i * (wT + 10); kotak(a, y, wT, 78, 12, t[2]); f(800, 30); tulis(String(t[0]), a + wT / 2, y + 31, t[3], 'center'); f(700, 11.5); tulis(t[1], a + wT / 2, y + 60, t[3], 'center'); });
    y += 78; function judul(t) { g.fillStyle = '#0e7490'; g.fillRect(P, y + 12, 5, 18); f(800, 15); tulis(t, P + 15, y + 21, '#0f172a'); }
    judul('🧰 Kelengkapan Unit (' + d.item.length + ' item)'); y += 40; var wB = (L - 8) / 2, G = { 'BAIK': ['#dcfce7', '#15803d', '#86efac'], 'RUSAK': ['#fee2e2', '#b91c1c', '#fca5a5'], 'TIDAK ADA': ['#e5e7eb', '#374151', '#d1d5db'], '': ['#fff7ed', '#c2410c', '#fed7aa'] };
    d.item.forEach(function (x, i) { var a = P + (i % 2) * (wB + 8), b = y + Math.floor(i / 2) * 54, s = G[x.s] || G['']; kotak(a, b, wB, 46, 10, '#f8fafc', '#e2e8f0'); f(400, 20); tulis(LAP_IK[x.n] || '🔹', a + 25, b + 24, '#0f172a', 'center'); var t = x.s || d.kosong || 'BELUM DIISI'; f(800, 11); var w = g.measureText(t).width + 22; kotak(a + wB - 12 - w, b + 10, w, 26, 13, s[0], s[2]); tulis(t, a + wB - 12 - w / 2, b + 24, s[1], 'center'); f(700, 13.5); tulis(pas(x.n, wB - w - 75), a + 48, b + 24, '#0f172a'); });
    y += nB * 54;
    if (fh) { judul('📷 Bukti Foto'); y += 38; var fx = (W - fw) / 2; g.save(); kotak(fx, y, fw, fh, 12); g.clip(); g.drawImage(foto, fx, y, fw, fh); g.restore(); y += fh + 4; }
    y = H - 40; g.strokeStyle = '#cbd5e1'; g.lineWidth = 1; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(P, y); g.lineTo(W - P, y); g.stroke(); g.setLineDash([]);
    f(400, 11.5); tulis('Dibuat ' + d.cetak, P, y + 18, '#64748b'); tulis('App WHL · P2H Kelengkapan', W - P, y + 18, '#64748b', 'right');
    return c.toDataURL('image/jpeg', 0.9);
  }
  function siapkanLaporan(m) {
    var d; try { d = lapData(m); } catch (x) { m.lap = { galat: 1 }; return; }
    m.lap = { tunggu: 1 };
    var jadi = function (img) { try { m.lap = { url: lapGambar(d, img), nama: d.nama }; } catch (x) { m.lap = { galat: 1 }; } if (M() === m && m.tahap === 'hasil') gambar(); };
    var mulai = function () { if (!d.foto) { jadi(null); return; } var img = new Image(); img.onload = function () { jadi(img); }; img.onerror = function () { jadi(null); }; img.src = d.foto; };
    setTimeout(mulai, 60);
  }
  function htmlLaporan(m) {
    var l = m.lap; if (!l) return '';
    if (l.tunggu) return '<div class="pkaKosong"><span class="putar"></span> Membuat gambar laporan…</div>';
    if (l.galat) return '<div class="p2kWarn">Gambar laporan gagal dibuat, tapi data P2H sudah tersimpan.</div><button type="button" class="pkaTombol abu" data-p="p2kLapUlang">Buat gambar lagi</button>';
    return '<button type="button" class="pkaTombol hj" style="width:100%;margin-top:12px" data-p="p2kBagi">📤 Bagikan / simpan laporan</button><img alt="Laporan P2H" src="' + l.url + '" style="display:block;width:100%;margin-top:12px;border-radius:12px;border:1px solid var(--garis,#e2e8f0)">';
  }
  function bagikanLaporan(m) {
    var l = m && m.lap; /* p2h-laporan-riwayat-27des */ if (!l || !l.url) return;
    if (!window.WHL_EKSPOR || !window.WHL_EKSPOR.simpan) { A.msg('Tekan lama gambar laporan untuk menyimpan.', 'err'); return; }
    window.WHL_EKSPOR.simpan(l.nama, l.url.split(',')[1], 'image/jpeg').then(function (h) { if (h === 'ketuk') A.msg('Ketuk sekali lagi untuk membagikan.', 'err'); else if (h === 'android' || h === 'unduh') A.roti('✅ Laporan tersimpan di HP.'); }, function (x) { A.msg((x && x.message) || 'Gagal menyimpan gambar.', 'err'); });
  }
  function htmlHasil(m) {
    var r = m.hasil || {};
    return kepala('✅ Tersimpan') + '<div class="p2kOk">' + e(r.pesan || 'Tersimpan.') + '<br><small style="font-weight:700">👷 ' + e(r.pemeriksa || '') + (r.lama ? ' · 🧑‍✈️ ' + e(r.lama) + ' ➜ ' + e(r.driver) : r.driver ? ' · 🧑‍✈️ ' + e(r.driver) : '') + '</small></div>'
      + (r.catatan ? '<div class="p2kWarn">⚠️ ' + e(r.catatan) + '</div>' : '') + htmlLaporan(m) /* p2h-laporan-app-27des */
      + '<div class="pkaAksiD"><button type="button" class="pkaTombol" data-p="p2kUnit:' + e(r.lambung || '') + '">🕘 Lihat track record ' + e(r.lambung || '') + '</button><button type="button" class="pkaTombol abu" data-p="tutupModal">' + (m.dariMenu ? 'Kembali ke Menu Input' : 'Kembali ke papan') + '</button></div><div class="pkaMsg"></div>';
  }
  function html(m, api) {
    A = api || A; gaya();
    if (!m) return '';
    if (m.tahap === 'unit') return htmlUnit(m);
    if (m.tahap === 'driver') return htmlDriver(m);
    if (m.tahap === 'isi') return INFO ? htmlIsi(m) : htmlBeranda(m);
    if (m.tahap === 'periksa') return htmlPeriksa(m);
    if (m.tahap === 'hasil') return htmlHasil(m);
    return htmlBeranda(m);
  }

  /* ---------- ketukan ---------- */
  function buka(api) {
    A = api; A.bukaModal('p2k', null, { tahap: 'beranda', tab: 'unit', ar: '', saring: '', R: null, F: null, galat: '' });
    var m = M(); muatSiap(m, false); return m;
  }
  function muatSiap(m, paksa) {
    muatInfo(paksa).then(function () { if (M() !== m) return; m.galat = ''; arAktif(m); gambar(); }, function (x) { if (M() !== m) return; m.galat = (x && x.message) || 'Tidak ada sinyal.'; gambar(); });
  }
  function bukaUnit(m, lb) {
    var a = arAktif(m);
    if (lb && a && !a.unit.some(function (u) { return rapat(u) === rapat(lb); })) { var b = ((INFO && INFO.armada) || []).filter(function (x) { return x.unit.some(function (u) { return rapat(u) === rapat(lb); }); })[0]; if (b) { m.ar = b.kode; a = b; } }
    m.tahap = 'unit'; m.lb = lb; m.arLabel = a ? a.label : ''; muatRiwayat(m, { armada: m.ar, lambung: lb }); gambar();
  }
  function klik(n, v, b, ev, api) {
    A = api || A;
    if (n === 'p2kBuka') { buka(A); return true; }
    var m = M(); if (!m) return /^p2k[A-Z]/.test(n);
    if (n === 'p2kLapR' || n === 'p2kBagiR') { var xR = m.R && m.R.list && m.R.list[+v]; if (xR) { if (n === 'p2kLapR') siapkanRiwayat(m, xR); else bagikanLaporan(xR); } return true; } /* p2h-laporan-riwayat-27des */
    if (n === 'p2kBagi') { bagikanLaporan(m); return true; } /* p2h-laporan-app-27des */ if (n === 'p2kLapUlang') { siapkanLaporan(m); gambar(); return true; }
    if (n === 'p2kSegar') { m.galat = ''; gambar(); muatSiap(m, true); return true; }
    if (n === 'p2kTab') { m.tab = v; gambar(); return true; }
    if (n === 'p2kAr') { m.ar = v; gambar(); return true; }
    if (n === 'p2kSaring') { m.saring = v; gambar(); return true; }
    if (n === 'p2kUnit' || n === 'p2kUnitDrv') { if (!INFO) return true; m.dariDrv = n === 'p2kUnitDrv' ? m.drv : ''; bukaUnit(m, v); return true; }
    if (n === 'p2kKembali') { if (m.tahap === 'unit' && m.dariDrv) { m.tahap = 'driver'; m.drv = m.dariDrv; m.dariDrv = ''; muatRiwayat(m, { driver: m.drv }); } else { m.tahap = 'beranda'; m.R = null; m.galat = ''; } gambar(); return true; }
    if (n === 'p2kIsi' || n === 'p2kSerah') { if (!INFO || !INFO.bolehIsi) return true; formBaru(m, v, n === 'p2kSerah'); gambar(); return true; }
    var F = m.F;
    if (!F) return true;
    if (n === 'p2kJenis') { F.serah = v === 'serah'; if (F.serah && !F.lama) F.lama = F.dr || driverUnit(F.lb); gambar(); A.msg(''); return true; }
    if (n === 'p2kFAr') { if (F.ar !== v) { F.ar = v; m.ar = v; F.lb = ''; F.items = {}; F.alasan = {}; F.awal = null; F.prefill = ''; } gambar(); return true; }
    if (n === 'p2kSt') { var p = String(v).split('|'), it = (INFO.item || [])[+p[0]]; if (it) { F.items[it] = p[1]; } gambar(); A.msg(''); return true; }
    if (n === 'p2kSemuaBaik') { (INFO.item || []).forEach(function (it) { if (!F.items[it]) F.items[it] = 'BAIK'; }); gambar(); return true; }
    if (n === 'p2kSm') { F.sm = nm(F.sm) === v ? '' : v; gambar(); return true; }
    if (n === 'p2kKd') { F.kd = F.kd === v ? '' : v; gambar(); return true; }
    if (n === 'p2kFoto') { var el = A.el(), fi = el && el.querySelector(v === 'kamera' ? '#p2kFileKam' : '#p2kFileGal'); if (fi) fi.click(); return true; }
    if (n === 'p2kFotoHapus') { F.foto = ''; gambar(); return true; }
    if (n === 'p2kCek') { var s = salahIsi(m); if (s) { A.msg(s, 'err'); return true; } m.tahap = 'periksa'; gambar(); return true; }
    if (n === 'p2kUlang') { m.tahap = 'isi'; gambar(); return true; }
    if (n === 'p2kYa') { A.duaKali(b, function () { kirim(m); }); return true; }
    return true;
  }
  function kirim(m) {
    var F = m.F, s = salahIsi(m); if (s) { m.tahap = 'isi'; gambar(); A.msg(s, 'err'); return; }
    var al = {}; (INFO.item || []).forEach(function (it) { if (F.items[it] === 'TIDAK ADA') al[it] = String(F.alasan[it] || '').trim(); });
    var data = { cid: F.cid, armada: F.ar, lambung: F.lb, items: F.items, alasan: al, sisaMinyak: nm(F.sm), stockBbm: String(F.sb || '').trim(), pemeriksa: F.pm,
      namaDriver: F.serah ? F.baru : F.dr, keteranganDriver: F.serah ? 'NAIK' : F.kd, serah: !!F.serah, driverLama: F.lama, driverBaru: F.baru, catatan: String(F.cat || '').trim(), foto: F.foto || '' };
    A.kunci(true); A.msg('Mengirim…');
    panggil('p2kSimpan', data, 120000).then(function (h) {
      A.kunci(false);
      if (M() !== m) return;
      if (!h || !h.ok) { A.msg((h && h.pesan) || 'Gagal menyimpan.', 'err'); return; }
      try { if (window.WHL_RASA) { window.WHL_RASA.bunyi && window.WHL_RASA.bunyi('sukses'); window.WHL_RASA.getar && window.WHL_RASA.getar('sukses'); } } catch (x) { /* */ }
      INFO_T = 0; muatInfo(true).then(function () { }, function () { });
      m.tahap = 'hasil'; m.hasil = h; siapkanLaporan(m); /* p2h-laporan-app-27des */ gambar(); if (A.kilat) A.kilat(h.pesan); A.roti('✅ ' + (h.pesan || 'Tersimpan.'));
    }, function (x) { A.kunci(false); A.msg(((x && x.message) || 'Tidak ada sinyal.') + ' — belum tentu tersimpan. Tekan Kirim lagi (tidak akan dobel).', 'err'); });
  }
  function kecilkan(file, cb) {
    var r = new FileReader();
    r.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maks = 1280, w = img.width, h = img.height, k = Math.min(1, maks / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = function () { cb(''); };
      img.src = r.result;
    };
    r.onerror = function () { cb(''); };
    r.readAsDataURL(file);
  }
  /* isian: simpan tiap ketikan; huruf besar saat keluar kotak (aturan input kapital di HP) */
  function ubah(ev, api) {
    A = api || A; var m = M(), x = ev.target;
    if (!m || !x || !x.getAttribute) return false;
    var a = x.getAttribute('data-p2kv'); if (!a) return !!m;
    if (a === 'cariLb') { if (ev.type === 'change' && x.value) bukaUnit(m, x.value); return true; }
    if (a === 'cariDrv') { if (ev.type === 'change' && x.value) { m.tahap = 'driver'; m.drv = x.value; muatRiwayat(m, { driver: x.value }); gambar(); } return true; }
    var F = m.F; if (!F) return true;
    if (a === 'fLb') { if (ev.type === 'change') { F.lb = x.value; F.items = {}; F.alasan = {}; F.awal = null; F.dr = ''; F.lama = ''; F.baru = ''; F.prefill = ''; if (F.lb) isiAwal(m); gambar(); } return true; }
    if (a === 'fDr') { F.dr = x.value; return true; }
    if (a === 'fLama') { F.lama = x.value; return true; }
    if (a === 'fBaru') { F.baru = x.value; return true; }
    if (a === 'fPm') { F.pm = x.value; return true; }
    if (a === 'sm') { F.sm = x.value; if (ev.type === 'change') { F.sm = nm(x.value); gambar(); } return true; }
    if (a === 'sb') { F.sb = x.value; return true; }
    if (a === 'cat') { F.cat = x.value; return true; }
    if (a.indexOf('al:') === 0) { var it = (INFO.item || [])[+a.slice(3)]; if (it) F.alasan[it] = x.value; return true; }
    if (a === 'foto' && ev.type === 'change') {
      var f = x.files && x.files[0]; if (!f) return true;
      var st = document.getElementById('p2kFotoSt'); if (st) { st.className = 'pkaFotoSt'; st.textContent = 'Mengecilkan foto…'; }
      kecilkan(f, function (d) { if (M() !== m || m.F !== F) return; if (!d) { if (st) { st.className = 'pkaFotoSt err'; st.textContent = 'Foto gagal dibaca. Coba lagi.'; } return; } F.foto = d; gambar(); });
      return true;
    }
    return true;
  }
  function lupakan() { INFO = null; INFO_T = 0; MUAT_INFO = null; }

  window.WHL_PK_P2H = { versi: 'p2h-poskontrol-11des', boleh: boleh, tombolAtas: tombolAtas, html: html, klik: klik, ubah: ubah, lupakan: lupakan,
    _uji: { salahIsi: salahIsi, info: function () { return INFO; }, pasang: function (api) { A = api; } } };
})();
