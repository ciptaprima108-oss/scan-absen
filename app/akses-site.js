/* akses-site.js — WHL App: layar "Akses site karyawan" (akses-site-11des, 11 Des 2026).
 * Reza: karyawan bisa akses site mana saja; pindah site sesuai penugasan lewat HRD, Rike HR & pimpinan.
 * Dibuka dari lembar "Ganti site" (tombol "Atur akses site karyawan", hanya kalau server bilang user.aksesKelola).
 * Server: pusatAksesSite(token, aksi, id, akses) di DASHBOARD site yang sedang dibuka (AksesSite.gs). Data akses dipakai bersama semua site.
 */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var GAYA = '.aksLembar{max-height:88vh;overflow:auto;-webkit-overflow-scrolling:touch}'
    + '.aksCari{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:14px;border:1px solid var(--garis);background:var(--panel);color:inherit;font:inherit;font-size:15px;margin:4px 0 12px}'
    + '.aksOrang{border:1px solid var(--garis);border-radius:18px;padding:12px 14px;margin:0 0 10px;background:var(--panel);box-shadow:0 4px 14px rgba(0,0,0,.05)}'
    + '.aksOrang b{display:block;font-size:15px}.aksOrang .kecil{margin:2px 0 8px}'
    + '.aksChips{display:flex;flex-wrap:wrap;gap:8px}'
    + '.aksChip{display:inline-flex;align-items:center;gap:6px;padding:7px 12px 7px 8px;border-radius:999px;border:1.5px solid var(--garis);background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:700;cursor:pointer}'
    + '.aksChip i{width:18px;height:18px;border-radius:6px;border:1.5px solid currentColor;display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:12px;line-height:1;opacity:.55}'
    + '.aksChip.on{background:var(--cw);border-color:var(--cw);color:#fff;box-shadow:0 4px 12px var(--cwt)}.aksChip.on i{opacity:1;background:rgba(255,255,255,.22)}'
    + '.aksBadge{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:800;vertical-align:middle;background:rgba(245,124,0,.15);color:#E65100}'
    + '.aksSimpan{margin-top:10px;width:100%}.aksKosong{text-align:center;padding:24px 8px}';

  function buka(c) {
    var sesi = c.sesi, Api = c.api, roti = c.roti || function () { }, T = window.WHL_SITE_TEMA, SITE = window.WHL_SITE;
    if (!document.getElementById('aksGaya')) { var st = document.createElement('style'); st.id = 'aksGaya'; st.textContent = GAYA; document.head.appendChild(st); }
    var d = document.createElement('div'); d.className = 'tirai buka siteTirai'; d.style.zIndex = '2147483000';
    d.innerHTML = '<div class="lembar aksLembar"><div class="pegangan"></div>' + (window.WHL_3D && WHL_3D.puncak ? WHL_3D.puncak({ label: 'Khusus admin', angkaHtml: 'Akses site karyawan', teks: 1, gambar: 'kartuId' }) : '<h3>Akses site karyawan</h3>') /* w3d-akses */
      + '<div class="kecil" style="margin:4px 0 10px;font-size:14px">Centang site yang boleh dibuka tiap staf. Hapus centang site asal = staf dipindah tugas ke site lain. Berlaku saat staf itu masuk berikutnya.</div>'
      + '<input class="aksCari" type="search" placeholder="Cari nama / ID / jabatan" aria-label="Cari staf"><div class="aksIsi"><div class="kecil aksKosong">Memuat data akses…</div></div>'
      + '<button type="button" class="tKecil" data-aks="sinkron" style="width:100%;margin-top:6px">⟳ Catat semua staf site ini</button>'
      + '<button type="button" class="tKecil" data-aks="tutup" style="width:100%;margin-top:6px">Tutup</button></div>';
    document.body.appendChild(d);
    var isi = d.querySelector('.aksIsi'), cari = d.querySelector('.aksCari'), DATA = null, UBAH = {};
    function warna(k) { var s = (SITE && SITE.cari(k)) || { kode: k }; var W = T ? T.warna(s) : { utama: '#1565C0' }; return { u: W.utama, t: T ? T.rgba(W.utama, 0.35) : 'rgba(0,0,0,.2)' }; }
    function namaSite(k) { var s = DATA && DATA.sites.filter(function (x) { return x.kode === k; })[0]; return s ? s.nama : k; }
    function kartu(o) {
      var pilih = UBAH[o.id] || o.akses, beda = !!UBAH[o.id] && UBAH[o.id].slice().sort().join() !== o.akses.slice().sort().join();
      var pindah = o.asal && pilih.indexOf(o.asal) < 0;
      return '<div class="aksOrang" data-id="' + esc(o.id) + '"><b>' + esc(o.nama) + (o.tamu ? '<span class="aksBadge">TAMU</span>' : '') + '</b>'
        + '<div class="kecil">' + esc(o.id) + ' · ' + esc(o.jabatan || '-') + ' · Asal: ' + esc(namaSite(o.asal) || '-') + '</div><div class="aksChips">'
        + DATA.sites.map(function (s) { var on = pilih.indexOf(s.kode) >= 0, w = warna(s.kode); return '<button type="button" class="aksChip' + (on ? ' on' : '') + '" data-k="' + esc(s.kode) + '" style="--cw:' + esc(w.u) + ';--cwt:' + esc(w.t) + '" aria-pressed="' + on + '"><i>' + (on ? '✓' : '') + '</i>' + esc(T ? T.namaPendek(s) : s.nama) + '</button>'; }).join('')
        + '</div>' + (pindah ? '<div class="kecil" style="margin-top:8px;color:#E65100">Dipindah dari ' + esc(namaSite(o.asal)) + ': tidak bisa masuk site asal lagi.</div>' : '')
        + (beda ? '<button type="button" class="tUtama aksSimpan" data-aks="simpan">Simpan akses ' + esc(o.nama.split(' ')[0]) + '</button>' : '')
        + (o.diubah ? '<div class="kecil" style="margin-top:6px;opacity:.7">Diubah ' + esc(o.diubah) + (o.oleh ? ' · ' + esc(o.oleh) : '') + '</div>' : '') + '</div>';
    }
    function gambar() {
      if (!DATA) return; var q = String(cari.value || '').trim().toUpperCase();
      var L = DATA.orang.filter(function (o) { return !q || (o.nama + ' ' + o.id + ' ' + o.jabatan).toUpperCase().indexOf(q) >= 0; });
      isi.innerHTML = L.length ? L.map(kartu).join('') : '<div class="kecil aksKosong">Tidak ada staf yang cocok.</div>';
    }
    function muat() {
      return Api.aksesSite(sesi, 'daftar').then(function (h) {
        if (!h || !h.ok) { isi.innerHTML = '<div class="kecil aksKosong">' + esc((h && h.pesan) || 'Gagal memuat. Periksa sinyal lalu buka lagi.') + '</div>'; return; }
        DATA = h; gambar();
      }, function () { isi.innerHTML = '<div class="kecil aksKosong">Sinyal lemah. Tutup lalu buka lagi.</div>'; });
    }
    cari.addEventListener('input', gambar);
    d.addEventListener('click', function (ev) {
      if (ev.target === d) { d.remove(); return; }
      var b = ev.target.closest('[data-aks],.aksChip'); if (!b) return;
      var a = b.getAttribute('data-aks');
      if (a === 'tutup') { d.remove(); return; }
      if (a === 'sinkron') { b.disabled = true; Api.aksesSite(sesi, 'sinkron').then(function (h) { b.disabled = false; roti(h && h.ok ? (h.tambah ? h.tambah + ' staf dicatat.' : 'Semua staf sudah tercatat.') : ((h && h.pesan) || 'Gagal.')); return muat(); }, function () { b.disabled = false; roti('Sinyal lemah, coba lagi.'); }); return; }
      var kt = b.closest('.aksOrang'); if (!kt || !DATA) return; var id = kt.getAttribute('data-id'), o = DATA.orang.filter(function (x) { return x.id === id; })[0]; if (!o) return;
      if (b.classList.contains('aksChip')) {
        var k = b.getAttribute('data-k'), L = (UBAH[id] || o.akses).slice(), i = L.indexOf(k);
        if (i >= 0) { if (L.length === 1) { roti('Minimal 1 site.'); return; } L.splice(i, 1); } else L.push(k);
        UBAH[id] = L; kt.outerHTML = kartu(o); return;
      }
      if (a === 'simpan') {
        b.disabled = true; b.textContent = 'Menyimpan…';
        Api.aksesSite(sesi, 'simpan', id, UBAH[id].join(',')).then(function (h) {
          if (!h || !h.ok) { b.disabled = false; b.textContent = 'Simpan lagi'; roti((h && h.pesan) || 'Gagal menyimpan.'); return; }
          var baru = h.orang || o; DATA.orang = DATA.orang.map(function (x) { return x.id === id ? baru : x; }); delete UBAH[id];
          roti('Akses ' + o.nama.split(' ')[0] + ': ' + baru.akses.map(namaSite).join(', ')); gambar();
        }, function () { b.disabled = false; b.textContent = 'Simpan lagi'; roti('Sinyal lemah, coba lagi.'); });
      }
    });
    muat();
    return d;
  }
  window.WHL_AKSES_SITE = { buka: buka };
})();
