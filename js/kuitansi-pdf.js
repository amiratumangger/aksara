/* ==========================================================================
   AKSARA — Kuitansi PDF ber-QR (pola skill gas-tagihan-pembayaran)
   - PDF dibuat di browser dengan jsPDF (0 kuota Drive), ukuran A5 tegak.
   - QR digambar sebagai vektor dan berisi tautan cek keaslian
     <alamat aplikasi>#kwitansi=<nomor>.<tanda tangan HMAC>.
   - Halaman publik #kwitansi=… memeriksa keaslian tanpa login dan
     menyamarkan nama siswa (A*** B***).
   ========================================================================== */
aksiBaca('kwitansi.verify');
var KuitansiPDF = (function () {
  var JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';
  var janji = null;
  function siapPDF() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    if (janji) return janji;
    janji = new Promise(function (ok, gagal) {
      var s = document.createElement('script'); s.src = JSPDF; s.async = true;
      s.onload = function () { window.jspdf && window.jspdf.jsPDF ? ok() : gagal(new Error('Pustaka PDF tidak termuat.')); };
      s.onerror = function () { janji = null; gagal(new Error('Pustaka PDF tidak dapat diunduh (periksa internet).')); };
      document.head.appendChild(s);
    });
    return janji;
  }
  function urlCek(x) { return x.qr ? location.origin + location.pathname + '#kwitansi=' + encodeURIComponent(x.qr) : ''; }
  function matriksQR(teks) {
    if (!window.qrcode || !teks) return null;
    var q = window.qrcode(0, 'M'); q.addData(teks); q.make();
    var n = q.getModuleCount(), m = [];
    for (var r = 0; r < n; r++) { m.push([]); for (var c = 0; c < n; c++) m[r].push(q.isDark(r, c)); }
    return m;
  }
  /* QR sebagai SVG untuk pratinjau HTML (tanpa gambar) */
  function svgQR(teks, ukuran) {
    var m = matriksQR(teks); if (!m) return '';
    var n = m.length, d = '';
    m.forEach(function (baris, r) { baris.forEach(function (v, c) { if (v) d += 'M' + c + ' ' + r + 'h1v1h-1z'; }); });
    return '<svg class="kw-qr-svg" viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" width="' + (ukuran || 96) + '" height="' + (ukuran || 96) + '" shape-rendering="crispEdges" role="img" aria-label="QR cek keaslian"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  function siapQR() { return window.Struk && Struk.siapQR ? Struk.siapQR() : Promise.resolve(!!window.qrcode); }

  function gambarData(url) {
    if (!url) return Promise.resolve('');
    if (/^data:image\/(png|jpe?g)/i.test(url)) return Promise.resolve(url);
    if (!/^https?:/i.test(url)) return Promise.resolve('');
    return new Promise(function (ok) {
      var img = new Image(), t = setTimeout(function () { ok(''); }, 4000);
      img.crossOrigin = 'anonymous';
      img.onload = function () { clearTimeout(t); try { var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); ok(c.toDataURL('image/png')); } catch (e) { ok(''); } };
      img.onerror = function () { clearTimeout(t); ok(''); };
      img.src = url;
    });
  }
  function buat(x, s) {
    return Promise.all([siapPDF(), siapQR(), gambarData(s.gambar_kop), gambarData(s.logo)]).then(function (gb) {
      var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a5', orientation: 'portrait' });
      var W = 148, L = 12, R = W - 12, y = 12, hijau = [30, 107, 67];
      var teks = function (t, xx, yy, o) { doc.text(String(t == null ? '' : t), xx, yy, o || {}); };
      var rp = function (n) { return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID'); };
      /* kop */
      var kopGambar = gb[2], logo = gb[3], kopJadi = false;
      if (kopGambar) { try { var pr = doc.getImageProperties(kopGambar), tg = Math.min(30, (R - L) * pr.height / pr.width); doc.addImage(kopGambar, 'PNG', L, y - 4, R - L, tg); y += tg - 4; kopJadi = true; } catch (e) { kopJadi = false; } }
      if (!kopJadi) {
        var logoAda = false;
        if (logo) { try { doc.addImage(logo, 'PNG', L, y - 2, 17, 17); logoAda = true; } catch (e) { logoAda = false; } }
        var kx = logoAda ? (W + 17) / 2 : W / 2, al = { align: 'center' }, yy = y;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
        [s.kop1, s.kop2].filter(Boolean).forEach(function (k) { teks(String(k).toUpperCase(), kx, yy + 1, al); yy += 3.6; });
        doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); teks(String(s.nama || 'SEKOLAH').toUpperCase(), kx, yy + 3, al); yy += 3;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
        var alamat = [s.alamat, s.desa && ('Kel. ' + s.desa), s.kecamatan && ('Kec. ' + s.kecamatan), s.kota, s.kode_pos].filter(Boolean).join(', ');
        if (alamat) { yy += 3.8; teks(doc.splitTextToSize(alamat, R - L - 20)[0], kx, yy, al); }
        var kontak = [s.npsn ? 'NPSN ' + s.npsn : '', s.telepon ? 'Telp. ' + s.telepon : '', s.email].filter(Boolean).join(' · ');
        if (kontak) { yy += 3.6; teks(kontak, kx, yy, al); }
        y = Math.max(yy + 2.5, y + 16);
      }
      doc.setDrawColor(30, 30, 30); doc.setLineWidth(0.6); doc.line(L, y, R, y); doc.setLineWidth(0.2); doc.line(L, y + 1, R, y + 1);
      /* judul */
      y += 9; doc.setFont('helvetica', 'bold'); doc.setFontSize(13); teks('KUITANSI PEMBAYARAN', W / 2, y, { align: 'center' });
      y += 5.5; doc.setFont('helvetica', 'normal'); doc.setFontSize(9); teks('No. ' + x.no_kuitansi, W / 2, y, { align: 'center' });
      /* identitas */
      y += 8; doc.setFontSize(9);
      [['Telah terima dari', x.nama + (x.rombel ? ' (' + x.rombel + ')' : '')], ['Tanggal', Fmt.tgl(x.tanggal)], ['Metode', x.metode || 'Tunai']].forEach(function (b) {
        teks(b[0], L, y); teks(':', L + 30, y); doc.setFont('helvetica', 'bold'); teks(b[1], L + 33, y); doc.setFont('helvetica', 'normal'); y += 5;
      });
      /* tabel rincian */
      y += 2; doc.setFillColor(236, 244, 239); doc.rect(L, y, R - L, 6.5, 'F');
      doc.setFont('helvetica', 'bold'); teks('No', L + 2, y + 4.5); teks('Untuk pembayaran', L + 10, y + 4.5); teks('Jumlah', R - 2, y + 4.5, { align: 'right' });
      doc.setFont('helvetica', 'normal'); y += 6.5;
      x.items.forEach(function (it, i) {
        var baris = doc.splitTextToSize(String(it.label || it.nama), R - L - 45);
        if (y + baris.length * 4.2 > 160) { doc.addPage(); y = 15; }
        teks(String(i + 1), L + 2, y + 4.3); teks(baris, L + 10, y + 4.3); teks(rp(it.nominal), R - 2, y + 4.3, { align: 'right' });
        y += Math.max(6, baris.length * 4.2 + 1.8); doc.setDrawColor(220, 220, 220); doc.line(L, y, R, y);
      });
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); y += 5.5; teks('TOTAL', R - 45, y); teks(rp(x.total), R - 2, y, { align: 'right' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
      if (x.metode === 'Tunai' && x.diterima) { y += 4.6; teks('Diterima ' + rp(x.diterima) + ' · Kembali ' + rp(x.kembalian), R - 2, y, { align: 'right' }); }
      y += 6; doc.setFont('helvetica', 'italic'); var tb = doc.splitTextToSize('Terbilang: ' + terbilang(x.total), R - L); teks(tb, L, y); y += tb.length * 4; doc.setFont('helvetica', 'normal');
      if (x.catatan) { var ct = doc.splitTextToSize('Catatan: ' + x.catatan, R - L); teks(ct, L, y + 1); y += ct.length * 4 + 1; }
      /* cap status */
      y += 3; var batal = !!x.batal, label = batal ? 'DIBATALKAN' : 'LUNAS';
      doc.setDrawColor.apply(doc, batal ? [185, 28, 28] : hijau); doc.setTextColor.apply(doc, batal ? [185, 28, 28] : hijau); doc.setLineWidth(0.7);
      doc.roundedRect(L, y, batal ? 34 : 22, 8, 1.5, 1.5); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); teks(label, L + (batal ? 17 : 11), y + 5.6, { align: 'center' });
      doc.setTextColor(0, 0, 0); doc.setLineWidth(0.2); doc.setFont('helvetica', 'normal');
      /* QR + tanda tangan */
      var yb = Math.max(y + 12, 150); if (yb > 178) { doc.addPage(); yb = 20; }
      var m = matriksQR(urlCek(x)), qs = 26;
      if (m) {
        var n = m.length, sel = qs / n; doc.setFillColor(0, 0, 0);
        m.forEach(function (baris, r) { baris.forEach(function (v, c) { if (v) doc.rect(L + c * sel, yb + r * sel, sel + 0.02, sel + 0.02, 'F'); }); });
        doc.setFontSize(6.5); teks('Pindai untuk cek keaslian', L, yb + qs + 3.5); teks(x.qr ? x.qr.split('.')[0] : '', L, yb + qs + 6.5);
      }
      doc.setFontSize(9); var tx = R - 25;
      teks((s.kota || s.tempat_cetak || '') + ', ' + Fmt.tgl(x.tanggal), tx, yb + 2, { align: 'center' }); teks('Bendahara,', tx, yb + 7, { align: 'center' });
      doc.setFont('helvetica', 'bold'); teks(s.bendahara_nama || x.kasir_nama || '', tx, yb + 26, { align: 'center' }); doc.setFont('helvetica', 'normal');
      if (s.bendahara_nip) teks('NIP. ' + s.bendahara_nip, tx, yb + 30.5, { align: 'center' });
      if (s.catatan_kuitansi) { doc.setFontSize(7); doc.setTextColor(90, 90, 90); teks(doc.splitTextToSize(s.catatan_kuitansi, R - L), L, 200); doc.setTextColor(0, 0, 0); }
      doc.setProperties({ title: 'Kuitansi ' + x.no_kuitansi, subject: 'Kuitansi pembayaran ' + (s.nama || ''), creator: 'AKSARA' });
      return doc;
    });
  }
  function namaBerkas(x) { return 'Kuitansi ' + String(x.no_kuitansi).replace(/[\/\\]/g, '-') + ' ' + String(x.nama || '').replace(/[^\w\s-]/g, '') + '.pdf'; }
  function unduh(x, s) {
    return buat(x, s).then(function (doc) {
      /* di dalam penampil artifact (mode demo) unduhan lewat izin downloads; di GitHub Pages langsung doc.save */
      if (window.claude && typeof window.claude.use === 'function') {
        return window.claude.use('downloads').then(function (dl) {
          if (!dl) return doc.save(namaBerkas(x));
          return dl.save({ filename: namaBerkas(x), data: doc.output('blob') });
        });
      }
      doc.save(namaBerkas(x));
    });
  }
  /* Cetak: PDF dimuat di iframe tersembunyi lalu dialog cetak dibuka (tanpa pop-up) */
  function cetak(x, s) {
    return buat(x, s).then(function (doc) {
      doc.autoPrint();
      var url = doc.output('bloburl'), lama = document.getElementById('kw-cetak'); if (lama) lama.parentNode.removeChild(lama);
      var f = document.createElement('iframe'); f.id = 'kw-cetak'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; f.src = url;
      f.onload = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { window.open(url, '_blank'); } };
      document.body.appendChild(f);
    });
  }
  return { siap: siapPDF, buat: buat, unduh: unduh, cetak: cetak, svgQR: svgQR, siapQR: siapQR, urlCek: urlCek, namaBerkas: namaBerkas };
})();

/* ---------- Halaman publik cek keaslian kuitansi (#kwitansi=…) ---------- */
var CekKuitansi = {
  kode: function () { var m = location.hash.match(/^#kwitansi=([^&]+)/); return m ? decodeURIComponent(m[1]) : ''; },
  tampil: function (kode) {
    document.body.className = 'hal-cek-kw';
    $('#app').innerHTML = '<div class="cek-kw"><div class="cek-kw-kartu"><div class="cek-kw-merek"><div class="logo-aksara">A</div><div><b>AKSARA</b><small>Cek keaslian kuitansi</small></div></div>' +
      '<div id="cek-kw-isi"><div class="cek-kw-muat"><span class="pemutar"></span> Memeriksa kuitansi…</div></div>' +
      '<div class="cek-kw-kaki"><a class="btn sekunder" href="#" data-keluar-cek>Buka AKSARA</a></div></div></div>';
    $('[data-keluar-cek]').addEventListener('click', function (e) { e.preventDefault(); history.replaceState(null, '', location.pathname + location.search); location.reload(); });
    API.panggil('kwitansi.verify', { kode: kode }, { diam: true }).then(function (d) {
      var isi = $('#cek-kw-isi'); if (!isi) return;
      if (!d.valid) {
        isi.innerHTML = '<div class="cek-kw-hasil palsu">' + ikon('x') + '<div><h2>Kuitansi tidak sah</h2><p>' + esc(d.alasan) + '</p>' + (d.no ? '<p class="redup kecil">Nomor: ' + esc(d.no) + '</p>' : '') + '</div></div>' +
          '<p class="redup kecil">Hubungi bendahara ' + esc(d.sekolah || 'sekolah') + ' bila Anda menerima kuitansi ini.</p>';
        return;
      }
      var status = d.batal ? '<div class="cek-kw-hasil batal">' + ikon('info') + '<div><h2>Kuitansi asli, tetapi DIBATALKAN</h2><p>Transaksi ini sudah dibatalkan oleh bendahara dan tidak berlaku sebagai bukti bayar.</p></div></div>'
        : '<div class="cek-kw-hasil sah">' + ikon('check') + '<div><h2>Kuitansi SAH</h2><p>Diterbitkan oleh ' + esc(d.sekolah) + ' dan tercatat di AKSARA.</p></div></div>';
      isi.innerHTML = status + '<dl class="cek-kw-rinci"><dt>Nomor</dt><dd>' + esc(d.no) + '</dd><dt>Tanggal</dt><dd>' + esc(Fmt.tgl(d.tanggal)) + '</dd><dt>Nama siswa</dt><dd>' + esc(d.nama) + (d.rombel ? ' · ' + esc(d.rombel) : '') + '</dd>' +
        '<dt>Total</dt><dd><b>' + Fmt.rp(d.total) + '</b></dd><dt>Metode</dt><dd>' + esc(d.metode || '-') + '</dd><dt>Rincian</dt><dd>' + d.rincian.map(esc).join('<br>') + '</dd></dl>' +
        '<p class="redup kecil">Nama disamarkan untuk menjaga privasi siswa.</p>';
    }, function (er) {
      var isi = $('#cek-kw-isi'); if (isi) isi.innerHTML = '<div class="cek-kw-hasil palsu">' + ikon('info') + '<div><h2>Tidak dapat memeriksa</h2><p>' + esc(er.message || 'Server tidak terjangkau.') + ' Coba lagi beberapa saat.</p></div></div>';
    });
  }
};
