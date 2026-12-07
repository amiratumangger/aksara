/* ==========================================================================
   AKSARA — Struk thermal 58/80 mm (pola skill gas-struk-resi-printer)
   Satu render → pratinjau HTML, byte ESC/POS (Bluetooth / RawBT), cetak
   browser (@page 58/80 mm), gambar PNG, dan teks WhatsApp.
   Model = teks direktif yang bisa diubah admin tanpa mengubah kode.
   Setelan bertingkat: bawaan modul → server (admin) → perangkat (localStorage) → dialog.
   ========================================================================== */
var Struk = (function () {
  var KOLOM = { '58': 32, '80': 48 };
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  /* ---------- format nilai ---------- */
  function angka(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function tgl(v) {
    var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/);
    return m ? Number(m[3]) + ' ' + BULAN[Number(m[2]) - 1] + ' ' + m[1] + (m[4] ? ' ' + m[4] : '') : String(v || '');
  }
  function terbilangRp(n) {
    if (typeof terbilang === 'function') return terbilang(n);
    return angka(n) + ' rupiah';
  }
  var MOD = {
    rp: function (v) { return 'Rp ' + angka(v); },
    angka: angka,
    kapital: function (v) { return String(v).toUpperCase(); },
    kecil: function (v) { return String(v).toLowerCase(); },
    tgl: tgl,
    'terbilang:rupiah': terbilangRp,
    terbilang: terbilangRp,
    kosong0: function (v) { return Number(v) === 0 ? '' : v; }
  };
  function nilai(data, kunci) {
    var bagian = kunci.split('|'), k = bagian.shift().trim(), v = data[k];
    if (v === undefined || v === null) v = '';
    for (var i = 0; i < bagian.length; i++) {
      var f = MOD[bagian[i].trim()];
      if (v === '' && bagian[i].trim() !== 'kosong0') break;
      if (f) v = f(v);
    }
    return String(v);
  }
  function benar(v) { return !(v === undefined || v === null || v === '' || v === 0 || v === '0' || v === false || (Array.isArray(v) && !v.length)); }

  /* ---------- 1. isi variabel, perulangan, kondisi ---------- */
  function isi(teks, data) {
    teks = teks.replace(/\{\{#(\w+)\}\}\n?([\s\S]*?)\{\{\/\1\}\}\n?/g, function (_, k, dalam) {
      var arr = Array.isArray(data[k]) ? data[k] : [];
      return arr.map(function (it) { var d = Object.assign({}, data, it); return isi(dalam, d); }).join('');
    });
    teks = teks.replace(/\{\{\?(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, function (_, k, dalam) { return benar(data[k]) ? isi(dalam, data) : ''; });
    return teks.replace(/\{\{([^#?\/][^}]*)\}\}/g, function (_, k) { return nilai(data, k).replace(/\n/g, ' '); });
  }

  /* ---------- 2. teks → baris cetak ---------- */
  function bungkus(t, w) {
    var out = [], kata = String(t).split(/\s+/).filter(Boolean), b = '';
    kata.forEach(function (k) {
      while (k.length > w) { if (b) { out.push(b); b = ''; } out.push(k.slice(0, w)); k = k.slice(w); }
      if (!b) b = k; else if ((b + ' ' + k).length <= w) b += ' ' + k; else { out.push(b); b = k; }
    });
    if (b) out.push(b);
    return out.length ? out : [''];
  }
  function ratakan(s, w, rata) {
    var sisa = Math.max(0, w - s.length);
    if (rata === 'C') { var a = Math.floor(sisa / 2); return ' '.repeat(a) + s + ' '.repeat(sisa - a); }
    if (rata === 'R') return ' '.repeat(sisa) + s;
    return s + ' '.repeat(sisa);
  }
  function render(model, data, opsi) {
    opsi = opsi || {};
    var W = KOLOM[opsi.kertas] || 32, hasil = [];
    isi(String(model || ''), data || {}).split('\n').forEach(function (baris) {
      if (/^\s*\/\//.test(baris)) return;
      var gaya = { rata: 'L', b: false, d: false, h: false }, jenis = 'teks', m;
      while ((m = baris.match(/^\s*\[(C|L|R|B|2|H|LR|-|=|BOX|QR|BAR|LOGO|FEED|CUT)\]/))) {
        baris = baris.slice(m[0].length);
        var k = m[1];
        if (k === 'C' || k === 'L' || k === 'R') gaya.rata = k;
        else if (k === 'B') gaya.b = true; else if (k === '2') gaya.d = true; else if (k === 'H') gaya.h = true;
        else jenis = k;
      }
      var w = gaya.d ? Math.floor(W / 2) : W, t = baris.replace(/\s+$/, '');
      if (jenis === '-' || jenis === '=') return hasil.push({ jenis: 'garis', s: (jenis === '-' ? '-' : '=').repeat(W), b: gaya.b });
      if (jenis === 'FEED') { var n = Math.min(5, Number(t) || 1); for (var i = 0; i < n; i++) hasil.push({ jenis: 'teks', s: '' }); return; }
      if (jenis === 'CUT') return hasil.push({ jenis: 'potong' });
      if (jenis === 'LOGO') { if (opsi.logo && opsi.logoUrl) hasil.push({ jenis: 'logo' }); return; }
      if (jenis === 'QR') { var q = t.trim() || data.URL_VERIFIKASI || ''; if (q) hasil.push({ jenis: 'qr', isi: q }); return; }
      if (jenis === 'BAR') { var c = t.trim(); if (c) hasil.push({ jenis: 'bar', isi: c.replace(/[^\x20-\x7e]/g, '').slice(0, 40) }); return; }
      if (!t.trim()) return;                                   // baris kosong hasil kondisi → dibuang (pakai [FEED] untuk jarak)
      if (jenis === 'BOX') return hasil.push({ jenis: 'teks', s: ratakan(' ' + t.trim() + ' ', w, 'C'), b: true, d: gaya.d, h: gaya.h, box: true, w: w });
      if (jenis === 'LR') {
        var p = t.split('||'), ki = (p[0] || '').trim(), ka = (p[1] || '').trim();
        if (ki.length + ka.length + 1 <= w) return hasil.push({ jenis: 'teks', s: ki + ' '.repeat(w - ki.length - ka.length) + ka, b: gaya.b, d: gaya.d, h: gaya.h });
        var lk = bungkus(ki, w), akhir = lk[lk.length - 1];
        lk.slice(0, -1).forEach(function (x) { hasil.push({ jenis: 'teks', s: ratakan(x, w, 'L'), b: gaya.b, d: gaya.d, h: gaya.h }); });
        if (akhir.length + ka.length + 1 <= w) hasil.push({ jenis: 'teks', s: akhir + ' '.repeat(w - akhir.length - ka.length) + ka, b: gaya.b, d: gaya.d, h: gaya.h });
        else { hasil.push({ jenis: 'teks', s: ratakan(akhir, w, 'L'), b: gaya.b, d: gaya.d, h: gaya.h }); bungkus(ka, w).forEach(function (x) { hasil.push({ jenis: 'teks', s: ratakan(x, w, 'R'), b: gaya.b, d: gaya.d, h: gaya.h }); }); }
        return;
      }
      bungkus(t.trim(), w).forEach(function (x) { hasil.push({ jenis: 'teks', s: ratakan(x, w, gaya.rata), b: gaya.b, d: gaya.d, h: gaya.h }); });
    });
    return hasil;
  }

  /* ---------- 3. Code128-B (pratinjau, PNG, cetak browser) ---------- */
  var C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
    '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
    '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
    '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
    '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
    '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
  function modul128(teks) {
    var kode = [104], cek = 104;
    for (var i = 0; i < teks.length; i++) { var v = teks.charCodeAt(i) - 32; kode.push(v); cek += v * (i + 1); }
    kode.push(cek % 103); kode.push(106);
    var bar = []; kode.forEach(function (c) { C128[c].split('').forEach(function (w, j) { bar.push({ hitam: j % 2 === 0, w: Number(w) }); }); });
    return bar;
  }
  function svgBar(teks) {
    var bar = modul128(teks), x = 10, r = '';
    bar.forEach(function (b) { if (b.hitam) r += '<rect x="' + x + '" y="0" width="' + b.w + '" height="40"/>'; x += b.w; });
    return '<svg class="st-bar" viewBox="0 0 ' + (x + 10) + ' 40" preserveAspectRatio="none" role="img" aria-label="Barcode ' + esc(teks) + '">' + r + '</svg>';
  }

  /* ---------- 4. QR (pustaka dimuat hanya bila model memakai [QR]) ---------- */
  var qrJanji = null;
  function siapQR() {
    if (window.qrcode) return Promise.resolve(true);
    if (!qrJanji) qrJanji = new Promise(function (ok) {
      var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
      s.onload = function () { ok(!!window.qrcode); }; s.onerror = function () { ok(false); }; document.head.appendChild(s);
    });
    return qrJanji;
  }
  function svgQR(teks) {
    if (!window.qrcode) return '<div class="st-qr-ganti">QR: ' + esc(teks) + '</div>';
    var q = window.qrcode(0, 'M'); q.addData(teks); q.make();
    var n = q.getModuleCount(), r = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) r += 'M' + x + ' ' + y + 'h1v1h-1z';
    return '<svg class="st-qr" viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '"><path d="' + r + '"/></svg>';
  }

  /* ---------- 5. Pratinjau HTML (dipakai juga untuk cetak browser) ---------- */
  function html(baris, opsi) {
    var W = KOLOM[opsi.kertas] || 32;
    return '<div class="struk-kertas k' + (opsi.kertas || '58') + '" style="--kol:' + W + '">' + baris.map(function (b) {
      if (b.jenis === 'garis') return '<div class="st-b' + (b.b ? ' st-tebal' : '') + '">' + b.s + '</div>';
      if (b.jenis === 'potong') return '<div class="st-potong" aria-hidden="true"></div>';
      if (b.jenis === 'logo') return '<div class="st-logo"><img src="' + esc(opsi.logoUrl) + '" alt=""></div>';
      if (b.jenis === 'bar') return '<div class="st-tengah">' + svgBar(b.isi) + '<div class="st-b">' + esc(b.isi) + '</div></div>';
      if (b.jenis === 'qr') return '<div class="st-tengah">' + svgQR(b.isi) + '</div>';
      var k = 'st-b' + (b.b ? ' st-tebal' : '') + (b.d ? ' st-2' : '') + (b.h && !b.d ? ' st-h' : '') + (b.box ? ' st-box' : '');
      return '<div class="' + k + '">' + (b.s ? esc(b.s) : '&nbsp;') + '</div>';
    }).join('') + '</div>';
  }
  var CSS_KERTAS = '.struk-kertas{font-family:"Fira Code","Courier New",ui-monospace,monospace;color:#000;background:#fff;line-height:1.25;white-space:pre;width:calc(var(--kol) * 1ch);font-size:inherit}' +
    '.struk-kertas .st-b{min-height:1.25em;overflow:hidden}.st-tebal{font-weight:700}.st-2{font-size:2em;font-weight:700;line-height:1.15}.st-h{transform:scaleY(2);transform-origin:top;margin-bottom:1.25em}' +
    '.st-box{background:#000;color:#fff;font-weight:700}.st-tengah{text-align:center;margin:.3em 0}.st-bar{width:80%;height:3em;fill:#000}.st-qr{width:45%;fill:#000}' +
    '.st-logo{text-align:center;margin-bottom:.3em}.st-logo img{max-width:40%;max-height:5em;filter:grayscale(1)}.st-potong{border-top:1px dashed #999;margin:.6em 0}.st-qr-ganti{border:1px dashed #000;padding:.4em;white-space:normal}';

  /* ---------- 6. ESC/POS ---------- */
  function ascii(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '?'); }
  function byteTeks(s) { var a = []; for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i)); return a; }
  function gambarRaster(url, lebarTitik) {
    return new Promise(function (ok) {
      if (!url) return ok(null);
      var img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var w = Math.min(lebarTitik, img.width * 2) & ~7, h = Math.max(1, Math.round(img.height * w / img.width));
          if (h > 240) { h = 240; w = Math.round(img.width * h / img.height) & ~7; }
          var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
          var px = g.getImageData(0, 0, w, h).data, bw = w / 8, out = [0x1d, 0x76, 0x30, 0x00, bw & 255, bw >> 8, h & 255, h >> 8];
          for (var y = 0; y < h; y++) for (var xb = 0; xb < bw; xb++) {
            var by = 0;
            for (var bit = 0; bit < 8; bit++) { var i = (y * w + xb * 8 + bit) * 4, l = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11; if (px[i + 3] > 128 && l < 140) by |= 0x80 >> bit; }
            out.push(by);
          }
          ok(out);
        } catch (e) { ok(null); }                              // gambar lintas-domain → lewati logo
      };
      img.onerror = function () { ok(null); };
      img.src = url;
    });
  }
  function escpos(baris, opsi) {
    var titik = opsi.kertas === '80' ? 576 : 384;
    var perluLogo = baris.some(function (b) { return b.jenis === 'logo'; });
    return (perluLogo ? gambarRaster(opsi.logoUrl, Math.round(titik * 0.45)) : Promise.resolve(null)).then(function (logo) {
      var o = [0x1b, 0x40, 0x1b, 0x74, 0x00];
      var satu = function () {
        baris.forEach(function (b) {
          if (b.jenis === 'potong') { if (opsi.potong !== false) o.push(0x0a, 0x0a, 0x0a, 0x1d, 0x56, 0x42, 0x00); return; }
          if (b.jenis === 'logo') { if (logo) { o.push(0x1b, 0x61, 0x01); o.push.apply(o, logo); o.push(0x0a, 0x1b, 0x61, 0x00); } return; }
          if (b.jenis === 'bar') {
            var d = byteTeks(ascii(b.isi)), lebarModul = ((d.length + 3) * 11 + 2) * 2 <= titik ? 2 : 1; o.push(0x1b, 0x61, 0x01, 0x1d, 0x68, 0x50, 0x1d, 0x77, lebarModul, 0x1d, 0x48, 0x02, 0x1d, 0x6b, 0x49, d.length + 2, 0x7b, 0x42);
            o.push.apply(o, d); o.push(0x0a, 0x1b, 0x61, 0x00); return;
          }
          if (b.jenis === 'qr') {
            var q = byteTeks(ascii(b.isi)), n = q.length + 3;
            o.push(0x1b, 0x61, 0x01, 0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00, 0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x06, 0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31,
              0x1d, 0x28, 0x6b, n & 255, n >> 8, 0x31, 0x50, 0x30);
            o.push.apply(o, q); o.push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30, 0x0a, 0x1b, 0x61, 0x00); return;
          }
          o.push(0x1b, 0x45, b.b ? 1 : 0, 0x1d, 0x21, b.d ? 0x11 : b.h ? 0x01 : 0x00, 0x1d, 0x42, b.box ? 1 : 0);
          o.push.apply(o, byteTeks(ascii(b.s || ''))); o.push(0x0a);
        });
        o.push(0x1b, 0x45, 0, 0x1d, 0x21, 0, 0x1d, 0x42, 0);
      };
      for (var r = 0; r < (opsi.rangkap || 1); r++) satu();
      if (!baris.some(function (b) { return b.jenis === 'potong'; })) o.push(0x0a, 0x0a, 0x0a);
      return new Uint8Array(o);
    });
  }

  /* ---------- 7. Kirim ke printer ---------- */
  var UUID_LAYANAN = ['000018f0-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455',
    '0000ff00-0000-1000-8000-00805f9b34fb', '0000ffe0-0000-1000-8000-00805f9b34fb', '0000fee7-0000-1000-8000-00805f9b34fb'];
  var bt = { karakter: null, perangkat: null };
  function cariKarakter(server) {
    return server.getPrimaryServices().then(function (ls) {
      var i = 0;
      var coba = function () {
        if (i >= ls.length) throw new Error('Printer tidak menyediakan saluran tulis.');
        return ls[i++].getCharacteristics().then(function (cs) {
          var c = cs.filter(function (x) { return x.properties.writeWithoutResponse || x.properties.write; })[0];
          return c || coba();
        });
      };
      return coba();
    });
  }
  function kirimBluetooth(byte) {
    if (!navigator.bluetooth) return Promise.reject(new Error('Peramban ini tidak mendukung Web Bluetooth. Pakai Chrome di Android/laptop, atau pilih RawBT.'));
    var siap = bt.karakter && bt.perangkat && bt.perangkat.gatt.connected ? Promise.resolve(bt.karakter) :
      (bt.perangkat ? bt.perangkat.gatt.connect() : navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: UUID_LAYANAN })
        .then(function (d) { bt.perangkat = d; return d.gatt.connect(); }))
        .then(cariKarakter).then(function (c) { bt.karakter = c; return c; });
    return siap.then(function (c) {
      var i = 0, POT = 180;
      var lanjut = function () {
        if (i >= byte.length) return true;
        var bag = byte.slice(i, i + POT); i += POT;
        var t = c.properties.writeWithoutResponse && c.writeValueWithoutResponse ? c.writeValueWithoutResponse(bag) : c.writeValue(bag);
        return t.then(function () { return new Promise(function (ok) { setTimeout(ok, 20); }); }).then(lanjut);
      };
      return lanjut();
    });
  }
  function kirimRawBT(byte) {
    var s = ''; for (var i = 0; i < byte.length; i++) s += String.fromCharCode(byte[i]);
    window.location.href = 'intent:base64,' + btoa(s) + '#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;';
    return Promise.resolve(true);
  }
  function cetakBrowser(baris, opsi) {
    var lebar = opsi.kertas === '80' ? 80 : 58, isiHtml = '';
    for (var r = 0; r < (opsi.rangkap || 1); r++) isiHtml += html(baris, opsi);
    var dok = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Struk</title><style>@page{size:' + lebar + 'mm auto;margin:0}html,body{margin:0;padding:0}' +
      'body{width:' + lebar + 'mm;font-size:' + (lebar === 80 ? '2.45mm' : '2.45mm') + ';padding:2mm ' + (lebar === 80 ? '3mm' : '2mm') + ';box-sizing:border-box}' + CSS_KERTAS +
      '.struk-kertas{width:auto}.st-potong{border:0;page-break-after:always;margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>' + isiHtml + '</body></html>';
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    var d = f.contentDocument; d.open(); d.write(dok); d.close();
    return new Promise(function (ok) {
      setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { } setTimeout(function () { f.remove(); ok(true); }, 1500); }, 350);
    });
  }
  function teksWA(baris) {
    return baris.filter(function (b) { return b.jenis === 'teks' || b.jenis === 'garis' || b.jenis === 'bar'; }).map(function (b) {
      if (b.jenis === 'garis') return '------------------------';
      if (b.jenis === 'bar') return 'No. ' + b.isi;
      var t = (b.s || '').replace(/\s{2,}/g, b.s && b.s.trim().indexOf(' ') > 0 ? ': ' : ' ').trim();
      return b.b || b.box || b.d ? (t ? '*' + t + '*' : '') : t;
    }).join('\n').replace(/\n{3,}/g, '\n\n');
  }
  function png(baris, opsi) {
    var W = KOLOM[opsi.kertas] || 32, cw = 12, lh = 22, pad = 16, cv = document.createElement('canvas');
    var tinggi = baris.reduce(function (a, b) { return a + (b.jenis === 'bar' ? 70 : b.jenis === 'logo' || b.jenis === 'qr' ? 0 : b.jenis === 'potong' ? 10 : b.d || b.h ? lh * 2 : lh); }, 0);
    cv.width = W * cw + pad * 2; cv.height = tinggi + pad * 2;
    var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.textBaseline = 'top';
    var y = pad;
    baris.forEach(function (b) {
      if (b.jenis === 'logo' || b.jenis === 'qr') return;
      if (b.jenis === 'potong') { y += 10; return; }
      if (b.jenis === 'bar') {
        var m = modul128(b.isi), tot = m.reduce(function (a, x) { return a + x.w; }, 0), sk = Math.min(2, (cv.width - pad * 2) / tot), x = (cv.width - tot * sk) / 2;
        g.fillStyle = '#000'; m.forEach(function (s) { if (s.hitam) g.fillRect(x, y, s.w * sk, 44); x += s.w * sk; });
        g.font = '16px monospace'; g.textAlign = 'center'; g.fillText(b.isi, cv.width / 2, y + 48); g.textAlign = 'left'; y += 70; return;
      }
      var besar = b.d ? 2 : 1, tg = b.d || b.h ? lh * 2 : lh;
      g.font = (b.b || b.box || b.d ? 'bold ' : '') + (20 * besar) + 'px "Courier New", monospace';
      if (b.box) { g.fillStyle = '#000'; g.fillRect(pad, y, W * cw, tg); g.fillStyle = '#fff'; } else g.fillStyle = '#000';
      var s = b.s || '';
      for (var i = 0; i < s.length; i++) g.fillText(s[i], pad + i * cw * besar, y + 1);
      y += tg;
    });
    return cv.toDataURL('image/png');
  }

  /* ---------- 8. Setelan bertingkat ---------- */
  var KUNCI_PERANGKAT = 'aksara_struk_perangkat';
  function prefPerangkat() { try { return JSON.parse(localStorage.getItem(KUNCI_PERANGKAT) || '{}') || {}; } catch (e) { return {}; } }
  function simpanPref(o) { try { localStorage.setItem(KUNCI_PERANGKAT, JSON.stringify(o)); } catch (e) { } }
  function setelan(server) { var o = Object.assign({ kertas: '58', metode: 'pdf', rangkap: 1, logo: true, potong: true }, server || {}, prefPerangkat()); if (o.metode === 'a5') o.metode = 'pdf'; return o; }

  return { KOLOM: KOLOM, render: render, html: html, css: CSS_KERTAS, escpos: escpos, kirimBluetooth: kirimBluetooth, kirimRawBT: kirimRawBT, cetakBrowser: cetakBrowser,
    teksWA: teksWA, png: png, setelan: setelan, prefPerangkat: prefPerangkat, simpanPref: simpanPref, siapQR: siapQR, modul128: modul128, isi: isi, C128: C128 };
})();

/* ==========================================================================
   StrukUI — dialog pratinjau & cetak kuitansi Loket SPP + editor model (admin)
   ========================================================================== */
var StrukUI = {
  dataKuitansi: function (x, s) {
    return {
      SEKOLAH: s.nama || '', ALAMAT: [s.alamat, s.kecamatan, s.kota].filter(Boolean).join(', '), KOTA: s.kota || '', TELEPON: s.telepon || '', NPSN: s.npsn || '',
      NOTA: x.no_kuitansi, TANGGAL: x.tanggal, NAMA: x.nama, KELAS: x.rombel || '-', KASIR: x.kasir_nama || '',
      ITEM: (x.items || []).map(function (i) { return { NAMA: i.label || i.nama, NOMINAL: i.nominal }; }), JUMLAH_ITEM: (x.items || []).length,
      TOTAL: x.total, METODE: x.metode, DITERIMA: x.diterima, KEMBALI: x.kembalian, TUNAI: x.metode === 'Tunai' ? 'YA' : '',
      STATUS: x.batal ? 'DIBATALKAN' : 'LUNAS', BATAL: x.batal ? 'YA' : '', CATATAN: x.catatan || '', CATATAN_SEKOLAH: s.catatan_kuitansi || '',
      BENDAHARA: s.bendahara_nama || '', URL_VERIFIKASI: ''
    };
  },
  contoh: function () {
    return { id: 'contoh', no_kuitansi: 'KW/2026/12/0007', tanggal: '2026-12-07', nama: 'MARIA THERESIA KELEN', rombel: 'X-E1', kasir_nama: 'Bendahara',
      items: [{ label: 'SPP Desember 2026', nominal: 75000 }, { label: 'Komite Sekolah Januari 2027', nominal: 50000 }], total: 125000, metode: 'Tunai', diterima: 150000, kembalian: 25000, catatan: '' };
  },
  muat: function () { return Promise.all([Q('struk.get', {}), Q('config.get', {})]); },
  tampil: function (x) {
    return StrukUI.muat().then(function (h) {
      var cfg = h[0], s = h[1].sekolah, model = cfg.templates.KUITANSI.isi, o = Struk.setelan(cfg.printer), data = StrukUI.dataKuitansi(x, s);
      var bangun = function () { return Struk.render(model, data, { kertas: o.kertas, logo: o.logo, logoUrl: s.logo }); };
      var opsiPilih = function (nama, daftar, nilai) { return '<div class="seg-pil" data-opsi="' + nama + '">' + daftar.map(function (d) { return '<button type="button" data-v="' + d[0] + '" class="' + (String(nilai) === String(d[0]) ? 'aktif' : '') + '">' + d[1] + '</button>'; }).join('') + '</div>'; };
      var gambarUlang = function (el) {
        var a5 = o.metode === 'pdf', p = $('#pratinjau-struk', el);
        p.className = a5 ? 'pratinjau-kuitansi' : 'pratinjau-struk';
        $('[data-pdf]', el).hidden = !a5; $('[data-png]', el).hidden = a5;
        p.innerHTML = a5 ? Kuitansi.html(x, s) : Struk.html(bangun(), { kertas: o.kertas, logoUrl: s.logo });
        $('#ket-metode', el).innerHTML = {
          dialog: 'Membuka dialog cetak peramban. Pilih printer kasir dan ukuran kertas ' + o.kertas + ' mm (margin: none).',
          bluetooth: 'Cetak langsung ke printer thermal Bluetooth (Chrome/Edge di Android atau laptop). Pertama kali, pilih printer dari daftar.',
          rawbt: 'Kirim ke aplikasi RawBT di Android (untuk printer Bluetooth klasik). Pasang RawBT dari Play Store.',
          pdf: 'Kuitansi resmi A5 (PDF) dengan kop, tanda tangan bendahara, dan QR cek keaslian. Bisa dicetak atau diunduh.'
        }[o.metode];
        $('[data-opsi=kertas]', el).hidden = a5; $('#baris-rangkap', el).hidden = a5;
      };
      return UI.modal({
        judul: 'Kuitansi ' + x.no_kuitansi, lebar: 'lebar',
        isi: '<div class="struk-dialog"><div class="struk-kiri"><div id="pratinjau-struk"></div></div><div class="struk-kanan">' +
          '<label class="label-kecil">Cara cetak</label>' + opsiPilih('metode', [['pdf', 'Kuitansi PDF'], ['dialog', 'Printer kasir'], ['bluetooth', 'Bluetooth'], ['rawbt', 'RawBT']], o.metode) +
          '<p class="redup kecil" id="ket-metode"></p>' +
          '<label class="label-kecil">Lebar kertas</label>' + opsiPilih('kertas', [['58', '58 mm'], ['80', '80 mm']], o.kertas) +
          '<div id="baris-rangkap"><label class="label-kecil">Rangkap</label>' + opsiPilih('rangkap', [[1, '1'], [2, '2'], [3, '3']], o.rangkap) +
          '<label class="cek-baris"><input type="checkbox" id="st-logo"' + (o.logo ? ' checked' : '') + '> Cetak logo sekolah</label></div>' +
          '<div class="struk-aksi-lain"><button class="btn sekunder kecil" data-pdf>' + ikon('download') + 'Unduh PDF</button><button class="btn sekunder kecil" data-png>' + ikon('download') + 'Unduh PNG</button><button class="btn sekunder kecil" data-wa>' + ikon('bell') + 'Kirim WA</button></div>' +
          (x.wa ? '<div class="catatan-peran">' + ikon('bell') + '<span>Notifikasi WhatsApp ke orang tua masuk antrean dan dikirim otomatis.</span></div>' : '') +
          '<p class="redup kecil">Pilihan ini diingat di perangkat ini.</p></div></div>',
        saatBuka: function (el) {
          Struk.siapQR().then(function () { gambarUlang(el); });      // QR cek keaslian di kuitansi
          gambarUlang(el);
          el.addEventListener('click', function (e) {
            var b = e.target.closest('[data-opsi] [data-v]');
            if (b) {
              var nama = b.parentNode.dataset.opsi; o[nama] = nama === 'rangkap' ? Number(b.dataset.v) : b.dataset.v;
              $$('button', b.parentNode).forEach(function (t) { t.classList.toggle('aktif', t === b); });
              Struk.simpanPref({ kertas: o.kertas, metode: o.metode, rangkap: o.rangkap, logo: o.logo }); gambarUlang(el); return;
            }
            var bp = e.target.closest('[data-pdf]');
            if (bp) { bp.classList.add('memuat'); KuitansiPDF.unduh(x, s).then(function () { bp.classList.remove('memuat'); }, function (er) { bp.classList.remove('memuat'); UI.galat(er); }); return; }
            if (e.target.closest('[data-png]')) {
              var a = document.createElement('a'); a.href = Struk.png(bangun(), o); a.download = 'Kuitansi ' + x.no_kuitansi.replace(/\//g, '-') + '.png'; document.body.appendChild(a); a.click(); a.remove(); return;
            }
            if (e.target.closest('[data-wa]')) window.open('https://wa.me/?text=' + encodeURIComponent(Struk.teksWA(bangun())), '_blank', 'noopener');
          });
          $('#st-logo', el).addEventListener('change', function (e) { o.logo = e.target.checked; Struk.simpanPref({ kertas: o.kertas, metode: o.metode, rangkap: o.rangkap, logo: o.logo }); gambarUlang(el); });
        },
        tombol: [{ teks: 'Tutup', kelas: 'sekunder', nilai: false }, { teks: ikon('print') + 'Cetak', kelas: 'utama', aksi: function () {
          return StrukUI.cetak(x, s, model, o).then(function () { return false; });
        } }]
      });
    }, UI.galat);
  },
  cetak: function (x, s, model, o) {
    if (o.metode === 'pdf' || o.metode === 'a5') {
      return KuitansiPDF.cetak(x, s).catch(function (er) {                 // tanpa internet: cetak versi HTML
        UI.toast((er && er.message ? er.message : 'PDF gagal dibuat.') + ' Beralih ke cetak biasa.', 'galat');
        Cetak.buka('Kuitansi ' + x.no_kuitansi, Kuitansi.html(x, s));
      });
    }
    var baris = Struk.render(model, StrukUI.dataKuitansi(x, s), { kertas: o.kertas, logo: o.logo, logoUrl: s.logo }), opsi = { kertas: o.kertas, logoUrl: s.logo, rangkap: o.rangkap, potong: o.potong };
    if (o.metode === 'dialog') return Struk.cetakBrowser(baris, opsi);
    return Struk.escpos(baris, opsi).then(function (byte) { return o.metode === 'rawbt' ? Struk.kirimRawBT(byte) : Struk.kirimBluetooth(byte); })
      .then(function () { UI.toast('Struk terkirim ke printer.'); }, function (er) {
        UI.toast((er && er.message ? er.message : 'Printer tidak terjangkau') + ' Beralih ke dialog cetak.', 'galat');      // fallback otomatis
        return Struk.cetakBrowser(baris, opsi);
      });
  },
  /* Editor model (admin): teks direktif + pratinjau langsung + riwayat 10 versi + setelan printer bawaan */
  editor: function () {
    return Promise.all([Q('struk.get', { _fresh: true }), Q('config.get', {}), Q('struk.riwayat', { jenis: 'KUITANSI' })]).then(function (h) {
      var cfg = h[0], s = h[1].sekolah, riwayat = h[2], kertas = cfg.printer.kertas, pr = cfg.printer;
      var contoh = StrukUI.dataKuitansi(StrukUI.contoh(), s);
      var bantuan = '<details class="bantuan-struk"><summary>Daftar direktif & kunci data</summary><p><code>[C]</code> tengah · <code>[R]</code> kanan · <code>[B]</code> tebal · <code>[2]</code> besar · <code>[H]</code> tinggi ganda · <code>[LR]kiri||kanan</code> · <code>[-]</code> <code>[=]</code> garis · <code>[BOX]</code> sorot · <code>[BAR]isi</code> barcode · <code>[QR]isi</code> · <code>[LOGO]</code> · <code>[FEED]</code> · <code>[CUT]</code> · <code>// komentar</code></p>' +
        '<p>Kunci: ' + Object.keys(contoh).filter(function (k) { return k !== 'ITEM'; }).map(function (k) { return '<code>{{' + k + '}}</code>'; }).join(' ') + ' · perulangan <code>{{#ITEM}}…{{/ITEM}}</code> berisi <code>{{NAMA}}</code> <code>{{NOMINAL}}</code> · kondisi <code>{{?KUNCI}}…{{/KUNCI}}</code></p>' +
        '<p>Pengubah: <code>|rp</code> <code>|angka</code> <code>|tgl</code> <code>|kapital</code> <code>|kecil</code> <code>|terbilang:rupiah</code> <code>|kosong0</code></p></details>';
      return UI.modal({
        judul: 'Atur model struk kuitansi', lebar: 'lebar',
        isi: '<div class="struk-dialog editor"><div class="struk-kanan"><label class="label-kecil">Model (versi ' + (cfg.templates.KUITANSI.versi || 'bawaan') + ')</label>' +
          '<textarea id="st-model" class="model-struk" spellcheck="false">' + esc(cfg.templates.KUITANSI.isi) + '</textarea>' + bantuan +
          '<div class="form-grid"><label class="fld setengah"><span>Kertas bawaan</span><select id="pr-kertas"><option value="58"' + (pr.kertas === '58' ? ' selected' : '') + '>58 mm (32 kolom)</option><option value="80"' + (pr.kertas === '80' ? ' selected' : '') + '>80 mm (48 kolom)</option></select></label>' +
          '<label class="fld setengah"><span>Cara cetak bawaan</span><select id="pr-metode">' + [['pdf', 'Kuitansi PDF A5 (QR)'], ['dialog', 'Struk printer kasir (dialog)'], ['bluetooth', 'Struk Bluetooth'], ['rawbt', 'Struk RawBT']].map(function (m) { return '<option value="' + m[0] + '"' + (pr.metode === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></label>' +
          '<label class="fld setengah"><span>Rangkap</span><select id="pr-rangkap">' + [1, 2, 3].map(function (n) { return '<option' + (Number(pr.rangkap) === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
          '<label class="fld setengah cek-baris"><input type="checkbox" id="pr-potong"' + (pr.potong ? ' checked' : '') + '> Potong kertas otomatis</label></div>' +
          (riwayat.length ? '<label class="label-kecil">Riwayat versi</label><div class="riwayat-struk">' + riwayat.map(function (r) { return '<div><span>Versi ' + r.versi + ' · ' + esc(r.diubah) + ' · ' + esc(r.oleh) + '</span><button class="tautan" data-pulih="' + r.id + '">Pulihkan</button></div>'; }).join('') + '</div>' : '') +
          '</div><div class="struk-kiri"><div class="seg-pil" id="ed-kertas"><button type="button" data-v="58" class="' + (kertas === '58' ? 'aktif' : '') + '">58 mm</button><button type="button" data-v="80" class="' + (kertas === '80' ? 'aktif' : '') + '">80 mm</button></div><div id="pratinjau-struk" class="pratinjau-struk"></div></div></div>',
        saatBuka: function (el) {
          var ta = $('#st-model', el);
          var gambar = function () { try { $('#pratinjau-struk', el).innerHTML = Struk.html(Struk.render(ta.value, contoh, { kertas: kertas, logo: true, logoUrl: s.logo }), { kertas: kertas, logoUrl: s.logo }); } catch (e) { $('#pratinjau-struk', el).textContent = 'Model belum valid: ' + e.message; } };
          var tunda; ta.addEventListener('input', function () { clearTimeout(tunda); tunda = setTimeout(gambar, 120); });
          el.addEventListener('click', function (e) {
            var b = e.target.closest('#ed-kertas [data-v]');
            if (b) { kertas = b.dataset.v; $$('#ed-kertas button', el).forEach(function (t) { t.classList.toggle('aktif', t === b); }); gambar(); return; }
            var p = e.target.closest('[data-pulih]');
            if (p) T('struk.pulihkan', { id: p.dataset.pulih }).then(function (t) { ta.value = t.KUITANSI.isi; gambar(); Data.bersihkan && Data.bersihkan(); UI.toast('Versi dipulihkan sebagai versi ' + t.KUITANSI.versi + '.'); }, UI.galat);
          });
          gambar();
        },
        tombol: [{ teks: 'Kembali ke bawaan', kelas: 'sekunder', aksi: function (el) {
          return T('struk.reset', { jenis: 'KUITANSI' }).then(function (t) { $('#st-model', el).value = t.KUITANSI.isi; $('#st-model', el).dispatchEvent(new Event('input')); UI.toast('Model kembali ke bawaan.'); return false; });
        } }, { teks: 'Tutup', kelas: 'sekunder', nilai: false }, { teks: ikon('check') + 'Simpan', kelas: 'utama', aksi: function (el) {
          return Promise.all([T('struk.simpan', { jenis: 'KUITANSI', isi: $('#st-model', el).value }),
            T('printer.simpan', { kertas: $('#pr-kertas', el).value, metode: $('#pr-metode', el).value, rangkap: $('#pr-rangkap', el).value, potong: $('#pr-potong', el).checked })])
            .then(function () { UI.toast('Model struk & setelan printer tersimpan.'); return true; });
        } }]
      });
    }, UI.galat);
  }
};
