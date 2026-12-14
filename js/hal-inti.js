/* ==========================================================================
   AKSARA — Halaman Tahap 1 (Fondasi): Dasbor, Profil Sekolah, Rombel,
   Pengguna, Backup & Audit, Akun Saya.
   Pola tiap halaman: muat(st) → daftar aksi baca; render(ctx) memakai Q() yang
   kuncinya SAMA dengan muat() agar prefetch & _sesudah langsung terpakai.
   ========================================================================== */

/* Bantu: simpan lalu segarkan halaman aktif memakai data dari _sesudah (1 panggilan) */
function simpanLalu(aksi, payload, halId, ekstra) {
  var def = Halaman[halId], sesudah = (def && def.muat ? def.muat(HST[halId] || {}) : []).concat(ekstra || []);
  return T(aksi, payload, { sesudah: sesudah });
}
function opsiRombel() { return (Sesi.boot.rombel || []).map(function (r) { return [r.id, r.nama]; }); }
function namaRombel(id) { var r = (Sesi.boot.rombel || []).filter(function (x) { return x.id === id; })[0]; return r ? r.nama : '-'; }
function tabel(kolom, baris, kosong) {
  if (!baris.length) return UI.kosong(kosong || 'Belum ada data');
  return '<div class="tabel-wrap"><table class="tabel"><thead><tr>' + kolom.map(function (k) { return '<th' + (k.kelas ? ' class="' + k.kelas + '"' : '') + '>' + (k.html != null ? k.html : esc(k.judul)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    baris.join('') + '</tbody></table></div>';
}
/* Muat ulang boot (menu, TA, logo) setelah perubahan yang memengaruhi kerangka aplikasi */
function segarkanBoot(b) {
  var jalan = b ? Promise.resolve(b) : Q('auth.boot', {});
  return jalan.then(function (b) { Sesi.terapkanBoot(b); Shell.pasang(); });
}

/* ========================================================================
   IMPOR EXCEL BERSAMA (Buku Induk Siswa & Rombel): template + Dapodik + pratinjau
   Logika baca Dapodik ada di logika-siswa.js (dimuat saat dibutuhkan, sama dengan server).
   ======================================================================== */
var Impor = {
  _logika: null,
  logika: function () {                      // pastikan CC.bacaDapodik tersedia di peramban (mode produksi)
    if (window.CC && CC.bacaDapodik && CC.str) return Promise.resolve();
    if (this._logika) return this._logika;
    var muat = function (src) { return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Berkas ' + src + ' gagal dimuat.')); }; document.head.appendChild(s); }); };
    this._logika = muat('js/logika-inti.js?v=' + VERSI_FE).then(function () { return muat('js/logika-siswa.js?v=' + VERSI_FE); })
      .catch(function (e) { Impor._logika = null; throw e; });
    return this._logika;
  },
  /* Baca lembar pertama sebagai array baris mentah (tanggal → yyyy-mm-dd, angka → teks) */
  bacaMentah: function (file) {
    return Lib.xlsx().then(function (X) {
      return new Promise(function (ok, gagal) {
        var r = new FileReader();
        r.onload = function (e) {
          try {
            var wb = X.read(new Uint8Array(e.target.result), { type: 'array', cellDates: true });
            var aoa = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true, blankrows: false });
            ok(aoa.map(function (baris) { return baris.map(function (v) {
              if (v instanceof Date) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
              return v === null || v === undefined ? '' : String(v).trim();
            }); }));
          } catch (er) { gagal(new Error('Berkas Excel tidak bisa dibaca. Simpan ulang sebagai .xlsx lalu coba lagi.')); }
        };
        r.onerror = function () { gagal(new Error('Berkas tidak bisa dibaca.')); };
        r.readAsArrayBuffer(file);
      });
    });
  },
  /* Array baris → objek berdasarkan baris judul (baris pertama yang berisi "nama") */
  keObjek: function (aoa) {
    var h = 0;
    for (var i = 0; i < Math.min(aoa.length, 10); i++) { if (aoa[i].some(function (x) { return String(x).trim().toLowerCase() === 'nama'; })) { h = i; break; } }
    var head = (aoa[h] || []).map(function (x) { return String(x).trim(); });
    return { barisAwal: h + 2, baris: aoa.slice(h + 1).map(function (r) { var o = {}; head.forEach(function (k, j) { if (k) o[k] = r[j] === undefined ? '' : r[j]; }); return o; })
      .filter(function (o) { return Object.keys(o).some(function (k) { return String(o[k]).trim() !== ''; }); }) };
  },
  /* o: { judul, ket, unduhTemplat(): Promise, olah(aoa, namaBerkas): Promise<{html, jumlah, kirim(el): Promise<string>}> } */
  buka: function (o) {
    var siap = null;
    return UI.modal({
      judul: o.judul, lebar: 'lebar',
      isi: '<ol class="langkah-impor">' +
        '<li><b>Unduh template</b><span>' + o.ket + '</span><button class="btn sekunder kecil" type="button" data-templat>' + ikon('download') + 'Unduh template Excel</button></li>' +
        '<li><b>Isi data</b><span>' + (o.isiKet || 'Isi mulai baris ke-2 lembar pertama. Lihat lembar <i>Petunjuk</i> dan <i>Contoh</i> di dalam template. Berkas <b>Daftar Peserta Didik</b> hasil unduhan Dapodik juga bisa langsung dipakai tanpa diubah.') + '</span></li>' +
        '<li><b>Pilih berkas</b><span id="nama-berkas" class="redup">Belum ada berkas dipilih.</span><button class="btn sekunder kecil" type="button" data-pilih-berkas>' + ikon('upload') + 'Pilih berkas Excel</button></li>' +
        '</ol><div class="pratinjau-impor" id="pratinjau-impor" hidden></div>',
      saatBuka: function (el) {
        $('[data-templat]', el).addEventListener('click', function (e) {
          var b = e.currentTarget; b.disabled = true;
          Promise.resolve(o.unduhTemplat()).then(function () { b.disabled = false; UI.toast('Template diunduh.'); }, function (er) { b.disabled = false; UI.galat(er); });
        });
        $('[data-pilih-berkas]', el).addEventListener('click', function (e) {
          var b = e.currentTarget;
          Lib.pilihBerkas('.xlsx,.xls,.csv').then(function (f) {
            if (!f) return;
            b.disabled = true; b.classList.add('memuat'); siap = null;
            $('#nama-berkas', el).textContent = f.name;
            var pv = $('#pratinjau-impor', el); pv.hidden = false; pv.innerHTML = '<p class="redup">Membaca berkas…</p>';
            return Promise.all([Impor.bacaMentah(f), Impor.logika()]).then(function (h) { return o.olah(h[0], f.name); }).then(function (hasil) {
              siap = hasil; pv.innerHTML = hasil.html;
              var tb = $('.modal-kaki .utama', el); if (tb) tb.innerHTML = ikon('upload') + 'Impor ' + Fmt.angka(hasil.jumlah) + ' baris';
            }).catch(function (er) { pv.innerHTML = '<div class="pita-peringatan dalam">' + ikon('info') + '<span>' + esc(er.message) + '</span></div>'; })
              .then(function () { b.disabled = false; b.classList.remove('memuat'); });
          });
        });
      },
      tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: ikon('upload') + 'Impor', kelas: 'utama', aksi: function (el) {
        if (!siap) return Promise.reject(new Error('Pilih berkas Excel yang sudah diisi dulu.'));
        if (!siap.jumlah) return Promise.reject(new Error('Tidak ada baris yang bisa diimpor.'));
        return siap.kirim(el).then(function (pesan) { UI.toast(pesan); return true; });
      } }]
    });
  },
  /* Lembar template: data (lembar pertama) + Petunjuk + Contoh */
  templat: function (namaBerkas, namaLembar, kolom, petunjuk, contoh, isi) {
    var kosong = {}; kolom.forEach(function (k) { kosong[k] = ''; });
    return Lib.unduhExcel(namaBerkas, [
      { nama: namaLembar, lebar: kolom.map(function (k) { return k === 'nama' || k === 'alamat' || k === 'wali_nama' ? 30 : 14; }), baris: isi && isi.length ? isi : [kosong] },
      { nama: 'Petunjuk', lebar: [16, 8, 70, 26], baris: kolom.map(function (k) { var p = petunjuk[k] || ['', '']; return { Kolom: k, Wajib: p[0] ? 'Ya' : '', Keterangan: p[1], Contoh: contoh[0][k] || '' }; }) },
      { nama: 'Contoh', baris: contoh }
    ]);
  }
};

/* ========================================================================
   DASBOR
   ======================================================================== */
Router.daftar('dasbor', {
  judul: 'Dasbor', kerangka: 'dasbor',
  muat: function () { return [['dash.data', {}]]; },
  render: function (ctx) {
    return Q('dash.data', {}).then(function (d) {
      if (ctx.basi()) return;
      var b = Sesi.boot, jam = new Date().getHours(), salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
      var h = '<div class="sapa"><div><h1>' + salam + ', ' + esc(b.me.nama.split(' ')[0]) + '</h1><p>' + esc(b.sekolah.nama) + ' · Tahun ajaran ' + esc(d.ta) + '</p></div>' +
        '<button class="btn sekunder" data-segarkan>' + ikon('refresh') + 'Segarkan</button></div>';
      h += '<div class="grid-kpi">' + d.kartu.map(function (k, i) {
        var ringkas = k.uang && Math.abs(k.nilai) >= 1e5;          // angka rupiah panjang diringkas agar tidak keluar kartu
        return '<div class="kartu kpi ' + k.warna + (i === 0 ? ' pahlawan' : '') + '"><div class="kpi-ikon">' + ikon(k.ikon) + '</div><div class="kpi-isi"><small>' + esc(k.judul) + '</small><b' + (k.uang ? ' class="kpi-uang" title="' + esc(Fmt.rp(k.nilai)) + '"' : '') + '>' + (k.uang ? (ringkas ? Fmt.rpRingkas(k.nilai) : Fmt.rp(k.nilai)) : Fmt.angka(k.nilai) + (k.persen ? '%' : '')) + '</b>' + (ringkas ? '<span class="kpi-penuh">' + esc(Fmt.rp(k.nilai)) + '</span>' : '') + '<span>' + esc(k.sub) + '</span></div></div>';
      }).join('') + '</div>';
      var g = d.grafik || {}, baris = [];
      if (g.perRombel) baris.push('<div class="kartu lebar2"><div class="kartu-kepala"><h3>Siswa per rombel</h3></div>' + Grafik.batang(g.perRombel, [{ k: 'l', nama: 'Laki-laki', kelas: 's-biru' }, { k: 'p', nama: 'Perempuan', kelas: 's-merah' }], { tumpuk: true }) + '</div>');
      if (g.gender) baris.push('<div class="kartu"><div class="kartu-kepala"><h3>Komposisi jenis kelamin</h3></div>' + Grafik.donat([{ nama: 'Laki-laki', nilai: g.gender.l, kelas: 's-biru' }, { nama: 'Perempuan', nilai: g.gender.p, kelas: 's-merah' }]) + '</div>');
      if (g.kas) baris.push('<div class="kartu lebar2"><div class="kartu-kepala"><h3>Kas masuk 6 bulan terakhir</h3></div>' + Grafik.batang(g.kas, [{ k: 'nilai', nama: 'Kas masuk', kelas: 's-hijau' }], { uang: true, labelFn: function (l) { return BULAN[+l.slice(5) - 1].slice(0, 3); } }) + '</div>');
      if (d.aktivitas) baris.push('<div class="kartu"><div class="kartu-kepala"><h3>Aktivitas terbaru</h3><a href="#/sistem" class="tautan">Semua</a></div>' +
        (d.aktivitas.length ? '<ul class="aktivitas">' + d.aktivitas.map(function (a) { return '<li><b>' + esc(a.user) + '</b> ' + esc(a.ringkas) + '<small>' + esc(Fmt.tglPendek(a.waktu)) + '</small></li>'; }).join('') + '</ul>' : UI.kosong('Belum ada aktivitas')) + '</div>');
      h += '<div class="grid-dasbor">' + baris.join('') + '</div>';
      var segera = b.menu.filter(function (m) { return m.segera; });
      if (segera.length) h += '<div class="kartu catatan">' + ikon('info') + '<div><b>Tahap berikutnya.</b> Menu ' + segera.map(function (m) { return esc(m.judul); }).join(', ') + ' sedang dibangun dan akan aktif bertahap.</div></div>';
      ctx.el.innerHTML = h;
      ctx.on('click', '[data-segarkan]', function () { Q('dash.data', {}, { paksa: true }).then(function () { Router.muatUlang(); }, UI.galat); });
    });
  }
});

/* ========================================================================
   PROFIL SEKOLAH & TAHUN AJARAN
   ======================================================================== */
var FIELD_SEKOLAH = [
  { judul: 'Identitas sekolah' },
  { k: 'nama', label: 'Nama sekolah', wajib: true, lebar: 'setengah' },
  { k: 'npsn', label: 'NPSN', lebar: 'sepertiga' }, { k: 'nss', label: 'NSS', lebar: 'sepertiga' },
  { k: 'status', label: 'Status', tipe: 'select', opsi: ['NEGERI', 'SWASTA'], lebar: 'sepertiga' },
  { k: 'akreditasi', label: 'Akreditasi', lebar: 'sepertiga' },
  { k: 'alamat', label: 'Alamat (jalan)', lebar: 'penuh' },
  { k: 'desa', label: 'Desa/Kelurahan', lebar: 'sepertiga' }, { k: 'kecamatan', label: 'Kecamatan', lebar: 'sepertiga' },
  { k: 'kota', label: 'Kabupaten/Kota', lebar: 'sepertiga' }, { k: 'provinsi', label: 'Provinsi', lebar: 'sepertiga' },
  { k: 'kode_pos', label: 'Kode pos', lebar: 'sepertiga' }, { k: 'telepon', label: 'Telepon', lebar: 'sepertiga' },
  { k: 'email', label: 'Email', lebar: 'setengah' }, { k: 'website', label: 'Website', lebar: 'setengah' },
  { judul: 'Sampul & Pelengkap Rapor' },
  { k: 'jenjang', label: 'Jenjang di sampul', lebar: 'setengah', placeholder: 'SEKOLAH MENENGAH ATAS' }, { k: 'jenjang_singkat', label: 'Singkatan jenjang', lebar: 'sepertiga', placeholder: 'SMA' },
  { k: 'kementerian', label: 'Kementerian di sampul', lebar: 'penuh', placeholder: 'KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH' },
  { judul: 'Kop surat (dipakai semua cetakan)' },
  { k: 'kop1', label: 'Baris kop 1', lebar: 'setengah', placeholder: 'PEMERINTAH PROVINSI …' },
  { k: 'kop2', label: 'Baris kop 2', lebar: 'setengah', placeholder: 'DINAS PENDIDIKAN …' },
  { k: 'tempat_cetak', label: 'Tempat di tanda tangan', lebar: 'setengah' },
  { k: 'tanggal_cetak', label: 'Tanggal tetap di cetakan', lebar: 'setengah', bantuan: 'Kosongkan agar memakai tanggal hari ini' },
  { judul: 'Pejabat penanda tangan' },
  { k: 'kepsek_nama', label: 'Nama kepala sekolah', lebar: 'setengah' }, { k: 'kepsek_nip', label: 'NIP kepala sekolah', lebar: 'setengah' },
  { k: 'kepsek_jabatan', label: 'Sebutan jabatan', lebar: 'setengah' }, { k: 'kepsek_pangkat', label: 'Pangkat/golongan', lebar: 'setengah' },
  { k: 'bendahara_nama', label: 'Nama bendahara', lebar: 'setengah' }, { k: 'bendahara_nip', label: 'NIP bendahara', lebar: 'setengah' },
  { k: 'pustakawan_nama', label: 'Nama pustakawan', lebar: 'setengah' }, { k: 'pustakawan_nip', label: 'NIP pustakawan', lebar: 'setengah' },
  { k: 'pengawas_nama', label: 'Nama pengawas', lebar: 'setengah' }, { k: 'pengawas_nip', label: 'NIP pengawas', lebar: 'setengah' },
  { k: 'pengawas_jabatan', label: 'Jabatan pengawas', lebar: 'setengah' }, { k: 'pengawas_pangkat', label: 'Pangkat pengawas', lebar: 'setengah' },
  { judul: 'Lain-lain' },
  { k: 'catatan_kuitansi', label: 'Catatan di kaki kuitansi SPP', tipe: 'textarea', baris: 2 }
];
Router.daftar('sekolah', {
  judul: 'Profil Sekolah', kerangka: 'form',
  muat: function () { return [['config.get', {}]]; },
  render: function (ctx) {
    return Q('config.get', {}).then(function (c) {
      if (ctx.basi()) return;
      var s = c.sekolah, ta = c.ta, gambar = { logo: s.logo, gambar_kop: s.gambar_kop, logo_pemda: s.logo_pemda };
      ctx.el.innerHTML =
        '<div class="grid-dua"><form class="kartu" id="f-sekolah"><div class="kartu-kepala"><h3>Data sekolah</h3></div>' + Form.html(FIELD_SEKOLAH, s) +
        '<div class="aksi-form"><button class="btn utama" type="submit">' + ikon('check') + 'Simpan profil</button></div></form>' +
        '<div class="kolom-samping">' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Logo &amp; gambar kop</h3></div>' +
        '<div class="unggah-gambar"><div class="pratinjau-gambar" id="prev-logo">' + (s.logo ? '<img src="' + esc(s.logo) + '" alt="Logo">' : ikon('school', 'besar')) + '</div><div><b>Logo sekolah</b><small>PNG/JPG, maks 2 MB</small>' +
        '<div class="baris-tombol"><button class="btn sekunder kecil" data-unggah="logo">' + ikon('upload') + 'Unggah</button>' + (s.logo ? '<button class="btn sekunder kecil" data-hapus-gbr="logo">Hapus</button>' : '') + '</div></div></div>' +
        '<div class="unggah-gambar"><div class="pratinjau-gambar" id="prev-logo_pemda">' + (s.logo_pemda ? '<img src="' + esc(s.logo_pemda) + '" alt="Logo Pemda">' : ikon('shield', 'besar')) + '</div><div><b>Logo Pemda (sampul rapor)</b><small>Dipakai di sampul Pelengkap Rapor & kop Buku Induk kanan</small>' +
        '<div class="baris-tombol"><button class="btn sekunder kecil" data-unggah="logo_pemda">' + ikon('upload') + 'Unggah</button>' + (s.logo_pemda ? '<button class="btn sekunder kecil" data-hapus-gbr="logo_pemda">Hapus</button>' : '') + '</div></div></div>' +
        '<div class="unggah-gambar"><div class="pratinjau-gambar lebar" id="prev-gambar_kop">' + (s.gambar_kop ? '<img src="' + esc(s.gambar_kop) + '" alt="Kop">' : ikon('file', 'besar')) + '</div><div><b>Gambar kop utuh (opsional)</b><small>Bila diisi, menggantikan kop teks</small>' +
        '<div class="baris-tombol"><button class="btn sekunder kecil" data-unggah="gambar_kop">' + ikon('upload') + 'Unggah</button>' + (s.gambar_kop ? '<button class="btn sekunder kecil" data-hapus-gbr="gambar_kop">Hapus</button>' : '') + '</div></div></div></div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Pratinjau kop</h3><button class="btn sekunder kecil" data-cetak-uji>' + ikon('print') + 'Cetak uji</button></div><div class="pratinjau-kop" id="prev-kop">' + Cetak.kop(s) + '</div></div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Tahun ajaran</h3></div>' +
        '<label class="fld"><span>Tahun ajaran aktif</span><select id="ta-aktif">' + ta.daftar.map(function (t) { return '<option' + (t === ta.aktif ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select><small>Dipakai oleh mutasi, nilai, SPP, dan rekap.</small></label>' +
        '<div class="chip-daftar" id="ta-daftar">' + ta.daftar.map(function (t) { return '<span class="chip">' + esc(t) + '<button data-hapus-ta="' + esc(t) + '" aria-label="Hapus">' + ikon('x') + '</button></span>'; }).join('') + '</div>' +
        '<div class="baris-input"><input id="ta-baru" placeholder="2027/2028" maxlength="9"><button class="btn sekunder" data-tambah-ta>' + ikon('plus') + 'Tambah</button></div>' +
        '<div class="aksi-form"><button class="btn utama" data-simpan-ta>' + ikon('check') + 'Simpan tahun ajaran</button></div></div>' +
        '</div></div>';
      var daftarTA = ta.daftar.slice();
      var gambarTA = function () {
        $('#ta-daftar', ctx.el).innerHTML = daftarTA.map(function (t) { return '<span class="chip">' + esc(t) + '<button data-hapus-ta="' + esc(t) + '" aria-label="Hapus">' + ikon('x') + '</button></span>'; }).join('');
        var sel = $('#ta-aktif', ctx.el), v = sel.value;
        sel.innerHTML = daftarTA.map(function (t) { return '<option' + (t === v ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
      };
      var simpan = function (payload, tombol) {
        tombol.disabled = true; tombol.classList.add('memuat');
        return simpanLalu('config.simpan', payload, 'sekolah', [['auth.boot', {}]]).then(function () {
          UI.toast('Tersimpan.');
          return segarkanBoot();
        }, function (er) { tombol.disabled = false; tombol.classList.remove('memuat'); UI.galat(er); Form.tandaiGalat(ctx.el, er); });
      };
      ctx.on('submit', '#f-sekolah', function (e, f) {
        e.preventDefault();
        var v = Form.baca(f); v.logo = gambar.logo; v.gambar_kop = gambar.gambar_kop; v.logo_pemda = gambar.logo_pemda;
        simpan({ sekolah: v }, $('button[type=submit]', f));
      });
      ctx.on('input', '#f-sekolah', debounce(function () {
        var v = Form.baca($('#f-sekolah', ctx.el)); v.logo = gambar.logo; v.gambar_kop = gambar.gambar_kop; v.logo_pemda = gambar.logo_pemda;
        $('#prev-kop', ctx.el).innerHTML = Cetak.kop(v);
      }, 200));
      ctx.on('click', '[data-unggah]', function (e, b) {
        e.preventDefault();
        var k = b.dataset.unggah;
        Lib.pilihBerkas('image/*').then(function (f) {
          if (!f) return;
          return UI.bacaBerkasGambar(f).then(function (url) {
            b.disabled = true; b.classList.add('memuat');
            return T('berkas.unggah', { dataUrl: url, nama: k + '-sekolah' }).then(function (r) {
              var v = Form.baca($('#f-sekolah', ctx.el)); v.logo = gambar.logo; v.gambar_kop = gambar.gambar_kop; v.logo_pemda = gambar.logo_pemda; v[k] = r.url;
              return simpan({ sekolah: v }, b);
            });
          });
        }).catch(function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
      });
      ctx.on('click', '[data-hapus-gbr]', function (e, b) {
        e.preventDefault();
        var k = b.dataset.hapusGbr, v = Form.baca($('#f-sekolah', ctx.el)); v.logo = gambar.logo; v.gambar_kop = gambar.gambar_kop; v.logo_pemda = gambar.logo_pemda; v[k] = '';
        simpan({ sekolah: v }, b);
      });
      ctx.on('click', '[data-cetak-uji]', function () {
        var v = Form.baca($('#f-sekolah', ctx.el)); v.logo = gambar.logo; v.gambar_kop = gambar.gambar_kop; v.logo_pemda = gambar.logo_pemda;
        Cetak.buka('Uji kop surat', Cetak.kop(v) + '<h1>CONTOH DOKUMEN</h1><h2>Uji tampilan kop surat dan tanda tangan</h2><p>Halaman ini hanya untuk memeriksa kop surat sebelum dipakai di buku induk, buku mutasi, kuitansi SPP, dan laporan perpustakaan.</p>' + Cetak.ttd(v));
      });
      ctx.on('click', '[data-tambah-ta]', function () {
        var i = $('#ta-baru', ctx.el), t = i.value.trim();
        if (!/^\d{4}\/\d{4}$/.test(t) || +t.slice(5) !== +t.slice(0, 4) + 1) return UI.toast('Format tahun ajaran: 2027/2028', 'galat');
        if (daftarTA.indexOf(t) < 0) { daftarTA.push(t); daftarTA.sort(); gambarTA(); }
        i.value = '';
      });
      ctx.on('click', '[data-hapus-ta]', function (e, b) {
        var t = b.dataset.hapusTa;
        if (t === $('#ta-aktif', ctx.el).value) return UI.toast('Tahun ajaran aktif tidak bisa dihapus.', 'galat');
        daftarTA = daftarTA.filter(function (x) { return x !== t; }); gambarTA();
      });
      ctx.on('click', '[data-simpan-ta]', function (e, b) { simpan({ ta: { aktif: $('#ta-aktif', ctx.el).value, daftar: daftarTA } }, b); });
    });
  }
});

/* ========================================================================
   ROMBEL & WALI KELAS
   ======================================================================== */
Router.daftar('rombel', {
  judul: 'Rombel & Wali Kelas', kerangka: 'tabel',
  muat: function () { return [['rombel.list', {}]]; },
  render: function (ctx) {
    return Q('rombel.list', {}).then(function (list) {
      if (ctx.basi()) return;
      var st = ctx.st, tk = st.tingkat || '';
      var tampil = list.filter(function (r) { return !tk || r.tingkat === tk; });
      var total = list.reduce(function (a, r) { return a + r.jumlah; }, 0);
      ctx.el.innerHTML =
        '<div class="bilah-alat"><div class="tab-pil">' + ['', 'X', 'XI', 'XII'].map(function (t) { return '<button class="' + (t === tk ? 'aktif' : '') + '" data-tk="' + t + '">' + (t ? 'Kelas ' + t : 'Semua') + '</button>'; }).join('') + '</div>' +
        '<div class="kanan"><button class="btn sekunder" data-ekspor>' + ikon('download') + 'Ekspor / template</button><button class="btn sekunder" data-impor>' + ikon('upload') + 'Impor Excel</button>' +
        '<button class="btn utama" data-tambah>' + ikon('plus') + 'Tambah rombel</button></div></div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>' + list.length + ' rombel · ' + Fmt.angka(total) + ' siswa aktif</h3></div>' +
        tabel([{ judul: 'Rombel' }, { judul: 'Tingkat' }, { judul: 'Jurusan/peminatan' }, { judul: 'Wali kelas' }, { judul: 'Siswa', kelas: 'angka' }, { judul: 'Mapel', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
          tampil.map(function (r) {
            return '<tr><td><b>' + esc(r.nama) + '</b></td><td>' + esc(r.tingkat) + '</td><td>' + esc(r.jurusan || '-') + '</td><td>' + (r.wali_nama ? esc(r.wali_nama) + '<small class="blok">' + esc(r.wali_nip || '') + '</small>' : '<span class="redup">Belum diisi</span>') + '</td>' +
              '<td class="angka">' + r.jumlah + '</td><td class="angka">' + r.mapel.length + '</td><td class="aksi"><button class="btn-ikon" data-ubah="' + r.id + '" title="Ubah">' + ikon('edit') + '</button><button class="btn-ikon bahaya" data-hapus="' + r.id + '" title="Hapus">' + ikon('trash') + '</button></td></tr>';
          }), 'Belum ada rombel') + '</div>';
      var cari = function (id) { return list.filter(function (r) { return r.id === id; })[0]; };
      var simpanBoot = function () { return segarkanBoot(); };
      ctx.on('click', '[data-tk]', function (e, b) { st.tingkat = b.dataset.tk; Router.muatUlang(); });
      ctx.on('click', '[data-tambah]', function () { formRombel(null).then(function (ok) { if (ok) simpanBoot(); }); });
      ctx.on('click', '[data-ubah]', function (e, b) { formRombel(cari(b.dataset.ubah)).then(function (ok) { if (ok) simpanBoot(); }); });
      ctx.on('click', '[data-hapus]', function (e, b) {
        var r = cari(b.dataset.hapus);
        UI.konfirmasi('Hapus rombel', 'Hapus rombel <b>' + esc(r.nama) + '</b>? Rombel yang masih berisi siswa aktif tidak bisa dihapus.', 'Hapus', true).then(function (ya) {
          if (!ya) return;
          simpanLalu('rombel.hapus', { id: r.id }, 'rombel', [['auth.boot', {}]]).then(function () { UI.toast('Rombel dihapus.'); simpanBoot(); }, UI.galat);
        });
      });
      ctx.on('click', '[data-ekspor]', function () {
        Lib.unduhExcel('Rombel AKSARA.xlsx', [{ nama: 'Rombel', lebar: [12, 8, 22, 28, 22, 8], baris: list.map(function (r) { return { nama: r.nama, tingkat: r.tingkat, jurusan: r.jurusan, wali_nama: r.wali_nama, wali_nip: r.wali_nip, wali_jk: r.wali_jk }; }) }]).catch(UI.galat);
      });
      ctx.on('click', '[data-impor]', function () { imporRombel(list).then(function (ok) { if (ok) simpanBoot(); }); });
    });
  }
});
/* Impor rombel: template (berisi rombel yang sudah ada agar wali kelas tinggal diisi) atau berkas Dapodik */
var PETUNJUK_ROMBEL = {
  nama: [1, 'Nama rombel: TINGKAT-KODE, misalnya X-E1, XI-F3, XII-F5. Gaya Dapodik "E1-X" otomatis diubah menjadi X-E1.'],
  tingkat: [0, 'X, XI, atau XII. Boleh kosong bila nama rombel sudah diawali tingkat.'],
  jurusan: [0, 'Jurusan/peminatan/fase, boleh kosong.'],
  wali_nama: [0, 'Nama lengkap wali kelas beserta gelar.'],
  wali_nip: [0, 'NIP wali kelas (tulis sebagai teks). Kosongkan bila belum ada.'],
  wali_jk: [0, 'L atau P (untuk sapaan Bapak/Ibu di laporan).']
};
var KOLOM_ROMBEL = ['nama', 'tingkat', 'jurusan', 'wali_nama', 'wali_nip', 'wali_jk'];
function imporRombel(list) {
  return Impor.buka({
    judul: 'Impor Rombel & Wali Kelas',
    ket: list.length ? 'Template berisi ' + list.length + ' rombel yang sudah ada. Cukup lengkapi kolom wali kelas, atau tambah baris rombel baru.' : 'Template kosong dengan lembar petunjuk dan contoh.',
    unduhTemplat: function () {
      return Impor.templat('Template Rombel AKSARA.xlsx', 'Rombel', KOLOM_ROMBEL, PETUNJUK_ROMBEL,
        [{ nama: 'X-E1', tingkat: 'X', jurusan: 'Fase E', wali_nama: 'Maria Goreti Kewa, S.Pd.', wali_nip: '198705122010012003', wali_jk: 'P' },
         { nama: 'XI-F1', tingkat: 'XI', jurusan: 'Fase F', wali_nama: 'Yohanes Boli Ama, S.Pd.', wali_nip: '', wali_jk: 'L' }],
        list.map(function (r) { return { nama: r.nama, tingkat: r.tingkat, jurusan: r.jurusan || '', wali_nama: r.wali_nama || '', wali_nip: r.wali_nip || '', wali_jk: r.wali_jk || '' }; }));
    },
    olah: function (aoa) {
      var d = CC.bacaDapodik(aoa), baris, sumber;
      if (d) { sumber = 'Daftar Peserta Didik Dapodik' + (d.sekolah ? ' · ' + d.sekolah : ''); baris = CC.rombelDariSiswa(d.baris).map(function (r) { return { nama: r.nama, tingkat: r.tingkat, jumlah: r.jumlah }; }); }
      else {
        sumber = 'Template AKSARA';
        baris = Impor.keObjek(aoa).baris.map(function (x) { var o = {}; Object.keys(x).forEach(function (k) { o[k.trim().toLowerCase().replace(/\s+/g, '_')] = String(x[k]).trim(); }); return o; });
        if (!baris.length || baris[0].nama === undefined) throw new Error('Kolom "nama" tidak ditemukan. Gunakan template dari tombol Unduh template Excel, atau berkas Daftar Peserta Didik dari Dapodik.');
        baris = baris.filter(function (b) { return b.nama; });
      }
      var ada = {}; list.forEach(function (r) { ada[CC.rombelBaku(r.nama)] = r; });
      var html = '<div class="ringkas-impor"><span class="lencana biru">' + esc(sumber) + '</span><b>' + baris.length + ' rombel</b></div>' +
        tabel([{ judul: 'Rombel' }, { judul: 'Tingkat' }, { judul: 'Wali kelas' }, d ? { judul: 'Siswa', kelas: 'angka' } : null, { judul: 'Status' }].filter(Boolean), baris.map(function (b) {
          var n = CC.rombelBaku(b.nama), tk = CC.str(b.tingkat).toUpperCase() || CC.tingkatRombel(n);
          return '<tr><td><b>' + esc(n) + '</b>' + (n !== CC.str(b.nama).toUpperCase() ? '<small class="blok redup">dari "' + esc(b.nama) + '"</small>' : '') + '</td><td>' + esc(tk || '?') + '</td><td>' + esc(b.wali_nama || (ada[n] && ada[n].wali_nama) || '-') + '</td>' +
            (d ? '<td class="angka">' + b.jumlah + '</td>' : '') + '<td>' + (!tk ? UI.lencana('Tingkat tidak dikenali', 'merah') : ada[n] ? UI.lencana('Diperbarui', 'abu') : UI.lencana('Baru', 'hijau')) + '</td></tr>';
        })) + (d ? '<p class="teks kecil">Dapodik tidak memuat data wali kelas. Setelah impor, unduh template lagi untuk mengisi wali kelas sekaligus.</p>' : '');
      return { html: html, jumlah: baris.length, kirim: function () {
        return simpanLalu('rombel.impor', { baris: baris.map(function (b) { var o = {}; KOLOM_ROMBEL.forEach(function (k) { if (b[k] !== undefined) o[k] = b[k]; }); return o; }) }, 'rombel', [['auth.boot', {}]]).then(function (r) {
          if (r.lewati.length) UI.modal({ judul: r.lewati.length + ' baris dilewati', isi: '<ul>' + r.lewati.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>', tombol: [{ teks: 'Tutup', kelas: 'utama' }] });
          return 'Impor rombel selesai: ' + r.tambah + ' baru, ' + r.ubah + ' diperbarui.';
        });
      } };
    }
  });
}
function formRombel(r) {
  var v = r ? Object.assign({}, r, { mapel_teks: r.mapel.join('\n') }) : { tingkat: 'X', wali_jk: 'L', mapel_teks: CC_MAPEL().join('\n') };
  return UI.modal({
    judul: r ? 'Ubah rombel ' + r.nama : 'Tambah rombel', lebar: 'lebar',
    isi: Form.html([
      { k: 'nama', label: 'Nama rombel', wajib: true, lebar: 'sepertiga', placeholder: 'X-E1' },
      { k: 'tingkat', label: 'Tingkat', tipe: 'select', opsi: [['X', 'X'], ['XI', 'XI'], ['XII', 'XII']], wajib: true, lebar: 'sepertiga' },
      { k: 'urut', label: 'Urutan', tipe: 'number', lebar: 'sepertiga' },
      { k: 'jurusan', label: 'Jurusan / peminatan', lebar: 'penuh', placeholder: 'Mis. MIPA, IPS, atau kosong untuk Kurikulum Merdeka fase E' },
      { k: 'wali_nama', label: 'Nama wali kelas', lebar: 'setengah' }, { k: 'wali_nip', label: 'NIP wali kelas', lebar: 'sepertiga' },
      { k: 'wali_jk', label: 'L/P', tipe: 'select', opsi: [['L', 'L'], ['P', 'P']], lebar: 'sepertiga' },
      { k: 'mapel_teks', label: 'Mata pelajaran (satu per baris)', tipe: 'textarea', baris: 8, bantuan: 'Dipakai di buku induk dan format 8355 untuk rombel ini.' }
    ], v),
    tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, {
      teks: 'Simpan', kelas: 'utama', aksi: function (el) {
        var d = Form.baca(el);
        d.id = r ? r.id : ''; d.mapel = d.mapel_teks.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); delete d.mapel_teks;
        return simpanLalu('rombel.simpan', d, 'rombel', [['auth.boot', {}]]).then(function () { UI.toast('Rombel tersimpan.'); return true; });
      }
    }]
  });
}
function CC_MAPEL() { return ['Pendidikan Agama dan Budi Pekerti', 'Pendidikan Pancasila', 'Bahasa Indonesia', 'Matematika', 'Bahasa Inggris', 'Sejarah', 'Pendidikan Jasmani, Olahraga, dan Kesehatan', 'Seni Budaya', 'Informatika', 'Fisika', 'Kimia', 'Biologi', 'Ekonomi', 'Geografi', 'Sosiologi', 'Muatan Lokal']; }

/* ========================================================================
   PENGGUNA & PERAN
   ======================================================================== */
var PERAN_OPSI = [['admin', 'Administrator'], ['operator', 'Operator TU'], ['bendahara', 'Bendahara'], ['pustakawan', 'Pustakawan'], ['walikelas', 'Wali Kelas'], ['guru', 'Guru Mapel']];
var PERAN_WARNA = { admin: 'ungu', operator: 'biru', bendahara: 'hijau', pustakawan: 'oranye', walikelas: 'teal', guru: 'hijau' };
Router.daftar('pengguna', {
  judul: 'Pengguna & Peran', kerangka: 'tabel',
  muat: function () { return [['user.list', {}]]; },
  render: function (ctx) {
    return Q('user.list', {}).then(function (list) {
      if (ctx.basi()) return;
      var st = ctx.st;
      ctx.el.innerHTML =
        '<div class="bilah-alat"><div class="cari">' + ikon('search') + '<input id="cari-user" placeholder="Cari nama atau username" value="' + esc(st.q || '') + '"></div>' +
        '<div class="kanan"><button class="btn sekunder" data-impor>' + ikon('upload') + 'Impor Excel</button><button class="btn utama" data-tambah>' + ikon('plus') + 'Tambah pengguna</button></div></div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>' + list.length + ' akun</h3><small class="redup">Sandi tidak pernah ditampilkan. Sandi awal hanya muncul sekali saat dibuat atau direset.</small></div>' +
        tabel([{ judul: 'Nama' }, { judul: 'Username' }, { judul: 'Peran' }, { judul: 'Status' }, { judul: 'Masuk terakhir' }, { judul: '', kelas: 'aksi' }],
          list.map(function (u) {
            return '<tr data-cari="' + esc((u.nama + ' ' + u.username).toLowerCase()) + '"><td><div class="sel-orang"><div class="avatar kecil">' + (u.foto ? '<img src="' + esc(u.foto) + '" alt="">' : esc(u.nama.charAt(0))) + '</div><div><b>' + esc(u.nama) + '</b>' + (u.nip ? '<small class="blok">NIP ' + esc(u.nip) + '</small>' : '') + '</div></div></td>' +
              '<td><code>' + esc(u.username) + '</code></td><td>' + UI.lencana(CC_PERAN(u.peran), PERAN_WARNA[u.peran]) + (u.peran === 'walikelas' ? '<small class="blok">' + esc(namaRombel(u.rombel_id)) + '</small>' : '') + '</td>' +
              '<td>' + (u.aktif ? UI.lencana('Aktif', 'hijau') : UI.lencana('Nonaktif', 'abu')) + (u.wajib_ganti ? ' ' + UI.lencana('Sandi awal', 'kuning') : '') + '</td>' +
              '<td>' + esc(Fmt.tglPendek(u.login_terakhir)) + '</td>' +
              '<td class="aksi"><button class="btn-ikon" data-ubah="' + u.id + '" title="Ubah">' + ikon('edit') + '</button><button class="btn-ikon" data-reset="' + u.id + '" title="Reset sandi">' + ikon('key') + '</button>' +
              (u.id !== Sesi.boot.me.id ? '<button class="btn-ikon bahaya" data-hapus="' + u.id + '" title="Hapus">' + ikon('trash') + '</button>' : '') + '</td></tr>';
          }), 'Belum ada pengguna') + '</div>';
      var cari = function (id) { return list.filter(function (u) { return u.id === id; })[0]; };
      var saring = function () {
        var q = (st.q || '').toLowerCase();
        $$('tr[data-cari]', ctx.el).forEach(function (tr) { tr.hidden = q && tr.dataset.cari.indexOf(q) < 0; });
      };
      saring();
      ctx.on('input', '#cari-user', function (e, i) { st.q = i.value; saring(); });
      ctx.on('click', '[data-tambah]', function () { formPengguna(null); });
      ctx.on('click', '[data-impor]', function () { imporPengguna(list); });
      ctx.on('click', '[data-ubah]', function (e, b) { formPengguna(cari(b.dataset.ubah)); });
      ctx.on('click', '[data-reset]', function (e, b) {
        var u = cari(b.dataset.reset);
        UI.konfirmasi('Reset sandi', 'Buat sandi awal baru untuk <b>' + esc(u.nama) + '</b>? Sesi aktifnya akan berakhir dan ia wajib mengganti sandi saat masuk.', 'Reset sandi').then(function (ya) {
          if (!ya) return;
          simpanLalu('user.resetSandi', { id: u.id }, 'pengguna').then(function (r) { tampilSandiAwal(u.username, r.sandiAwal); Router.muatUlang(); }, UI.galat);
        });
      });
      ctx.on('click', '[data-hapus]', function (e, b) {
        var u = cari(b.dataset.hapus);
        UI.konfirmasi('Hapus pengguna', 'Hapus akun <b>' + esc(u.nama) + '</b> (' + esc(u.username) + ')? Riwayat audit tetap tersimpan.', 'Hapus', true).then(function (ya) {
          if (!ya) return;
          simpanLalu('user.hapus', { id: u.id }, 'pengguna').then(function () { UI.toast('Pengguna dihapus.'); Router.muatUlang(); }, UI.galat);
        });
      });
    });
  }
});
/* Impor pengguna: template (berisi akun yang ada) → pratinjau diperiksa server → simpan → daftar sandi awal */
var KOLOM_PENGGUNA = ['username', 'nama', 'nip', 'peran', 'rombel', 'hp', 'sandi'];
var PETUNJUK_PENGGUNA = {
  username: [1, 'Huruf kecil, angka, titik, garis (3–30 karakter). Username yang sudah ada akan DIPERBARUI, sandinya tidak diubah.'],
  nama: [1, 'Nama lengkap beserta gelar.'],
  nip: [0, 'NIP (tulis sebagai teks). Boleh kosong.'],
  peran: [1, 'Salah satu: Administrator, Operator TU, Bendahara, Pustakawan, Wali Kelas, Guru Mapel.'],
  rombel: [0, 'Wajib untuk Wali Kelas, isi nama rombel persis seperti di AKSARA, mis. X-E1.'],
  hp: [0, 'Nomor HP/WA, boleh kosong.'],
  sandi: [0, 'Khusus akun baru. Kosongkan agar dibuat acak (min. 8 karakter, huruf + angka). Semua akun baru wajib ganti sandi saat login pertama.']
};
function imporPengguna(list) {
  var lencana = function (s) { return s === 'baru' ? UI.lencana('Baru', 'hijau') : s === 'ubah' ? UI.lencana('Diperbarui', 'abu') : UI.lencana('Gagal', 'merah'); };
  return Impor.buka({
    judul: 'Impor Pengguna',
    ket: 'Template berisi ' + list.length + ' akun yang sudah ada (tanpa sandi). Tambahkan baris untuk akun baru, atau ubah nama/peran/rombel akun lama.',
    unduhTemplat: function () {
      return Impor.templat('Template Pengguna AKSARA.xlsx', 'Pengguna', KOLOM_PENGGUNA, PETUNJUK_PENGGUNA,
        [{ username: 'guru.maria', nama: 'Maria Goreti Kewa, S.Pd.', nip: '198705122010012003', peran: 'Guru Mapel', rombel: '', hp: '081234567890', sandi: '' },
         { username: 'wali.xe1', nama: 'Yohanes Boli Ama, S.Pd.', nip: '', peran: 'Wali Kelas', rombel: 'X-E1', hp: '', sandi: 'Rahasia2026' }],
        list.map(function (u) { return { username: u.username, nama: u.nama, nip: u.nip || '', peran: CC_PERAN(u.peran), rombel: u.peran === 'walikelas' ? namaRombel(u.rombel_id) : '', hp: u.hp || '', sandi: '' }; }));
    },
    olah: function (aoa) {
      var baris = Impor.keObjek(aoa).baris.map(function (x) { var o = {}; Object.keys(x).forEach(function (k) { o[k.trim().toLowerCase().replace(/\s+/g, '_')] = String(x[k]).trim(); }); return o; });
      if (!baris.length || baris[0].username === undefined) throw new Error('Kolom "username" tidak ditemukan. Gunakan template dari tombol Unduh template Excel.');
      baris = baris.filter(function (b) { return b.username || b.nama; }).map(function (b) { var o = {}; KOLOM_PENGGUNA.forEach(function (k) { o[k] = b[k] || ''; }); return o; });
      return T('user.impor', { baris: baris, cek: true }).then(function (c) {
        var html = '<div class="ringkas-impor"><b>' + c.baris.length + ' baris</b><span>' + UI.lencana(c.tambah + ' baru', 'hijau') + ' ' + UI.lencana(c.ubah + ' diperbarui', 'abu') + (c.gagal ? ' ' + UI.lencana(c.gagal + ' gagal (dilewati)', 'merah') : '') + '</span></div>' +
          tabel([{ judul: 'Baris' }, { judul: 'Username' }, { judul: 'Nama' }, { judul: 'Peran' }, { judul: 'Status' }], c.baris.map(function (r) {
            return '<tr><td class="redup">' + r.baris + '</td><td><code>' + esc(r.username || '-') + '</code></td><td>' + esc(r.nama || '-') + '</td><td>' + esc(r.peran ? CC_PERAN(r.peran) : '-') + (r.rombel ? '<small class="blok">' + esc(r.rombel) + '</small>' : '') + '</td><td>' + lencana(r.status) + (r.alasan ? '<small class="blok teks-merah">' + esc(r.alasan) + '</small>' : '') + '</td></tr>';
          })) + '<p class="redup kecil">Akun baru tanpa sandi akan dibuat sandi acak. Daftar sandi awal muncul setelah impor dan bisa diunduh.</p>';
        return { html: html, jumlah: c.tambah + c.ubah, kirim: function () {
          return simpanLalu('user.impor', { baris: baris }, 'pengguna').then(function (r) {
            if (r.sandi.length) setTimeout(function () { tampilSandiImpor(r.sandi); }, 150);
            Router.muatUlang();
            return 'Impor pengguna selesai: ' + r.tambah + ' baru, ' + r.ubah + ' diperbarui' + (r.gagal ? ', ' + r.gagal + ' dilewati.' : '.');
          });
        } };
      });
    }
  });
}
function tampilSandiImpor(daftar) {
  var unduh = function () { return Lib.unduhExcel('Sandi awal pengguna AKSARA.xlsx', [{ nama: 'Sandi awal', lebar: [18, 32, 14, 16], baris: daftar.map(function (x) { return { Username: x.username, Nama: x.nama, Peran: x.peran, 'Sandi awal': x.sandi }; }) }]).catch(UI.galat); };
  return UI.modal({ judul: 'Sandi awal ' + daftar.length + ' akun baru', lebar: 'lebar',
    isi: '<div class="pita-peringatan dalam">' + ikon('info') + '<span>Daftar ini <b>hanya tampil sekali</b>. Unduh atau catat sekarang, lalu bagikan ke masing-masing pengguna. Semua wajib mengganti sandi saat login pertama.</span></div>' +
      tabel([{ judul: 'Username' }, { judul: 'Nama' }, { judul: 'Peran' }, { judul: 'Sandi awal' }], daftar.map(function (x) { return '<tr><td><code>' + esc(x.username) + '</code></td><td>' + esc(x.nama) + '</td><td>' + esc(x.peran) + '</td><td><code class="sandi-awal">' + esc(x.sandi) + '</code></td></tr>'; })),
    tombol: [{ teks: ikon('download') + 'Unduh Excel', kelas: 'sekunder', aksi: function () { unduh(); return false; } }, { teks: 'Selesai', kelas: 'utama', nilai: true }] });
}
function CC_PERAN(p) { var o = PERAN_OPSI.filter(function (x) { return x[0] === p; })[0]; return o ? o[1] : p; }
function formPengguna(u) {
  var v = u ? Object.assign({}, u) : { peran: 'operator', aktif: true };
  return UI.modal({
    judul: u ? 'Ubah pengguna' : 'Tambah pengguna', lebar: 'lebar',
    isi: Form.html([
      { k: 'nama', label: 'Nama lengkap', wajib: true, lebar: 'setengah' },
      { k: 'nip', label: 'NIP', lebar: 'setengah' },
      { k: 'username', label: 'Username', wajib: true, lebar: 'setengah', bantuan: 'Huruf kecil, angka, titik. Contoh: tu.maria' },
      { k: 'hp', label: 'Nomor HP/WA', lebar: 'setengah' },
      { k: 'peran', label: 'Peran', tipe: 'select', opsi: PERAN_OPSI, wajib: true, lebar: 'setengah' },
      { k: 'rombel_id', label: 'Rombel (khusus wali kelas)', tipe: 'select', opsi: opsiRombel(), kosong: '— pilih rombel —', lebar: 'setengah' },
      u ? { k: 'aktif', label: 'Akun aktif', tipe: 'check' } : { k: 'sandi', label: 'Sandi awal (opsional)', tipe: 'text', lebar: 'penuh', bantuan: 'Kosongkan agar dibuat acak. Pengguna wajib menggantinya saat pertama masuk.' }
    ], v) + '<div class="catatan-peran" id="ket-peran"></div>',
    saatBuka: function (el) {
      var ket = { admin: 'Semua menu termasuk pengguna, backup, dan profil sekolah.', operator: 'Buku induk, nilai, mutasi, cetak laporan, rombel.', bendahara: 'Loket SPP, jurnal kas, tunggakan & WA, tarif.', pustakawan: 'Katalog buku, anggota & kartu, peminjaman.', walikelas: 'Data siswa, nilai & absensi rombelnya sendiri, leger & cetak rapor kelasnya.', guru: 'Input nilai rapor untuk mapel yang diampu (diatur di Pengaturan Rapor).' };
      var sel = $('[name=peran]', el), rb = $('[name=rombel_id]', el).closest('.fld');
      var ubah = function () { rb.hidden = sel.value !== 'walikelas'; $('#ket-peran', el).innerHTML = ikon('info') + '<span>' + esc(ket[sel.value]) + '</span>'; };
      sel.addEventListener('change', ubah); ubah();
    },
    tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, {
      teks: 'Simpan', kelas: 'utama', aksi: function (el) {
        var d = Form.baca(el); d.id = u ? u.id : '';
        return simpanLalu('user.simpan', d, 'pengguna').then(function (r) {
          if (r.sandiAwal) tampilSandiAwal(r.user.username, r.sandiAwal); else UI.toast('Pengguna tersimpan.');
          if (u && u.id === Sesi.boot.me.id) segarkanBoot(); else Router.muatUlang();
          return true;
        });
      }
    }]
  });
}
function tampilSandiAwal(username, sandi) {
  UI.modal({
    judul: 'Sandi awal',
    isi: '<p class="teks">Berikan data masuk ini kepada pengguna. Sandi <b>hanya ditampilkan sekali</b> dan tidak bisa dilihat lagi.</p>' +
      '<div class="kotak-sandi"><div><small>Username</small><code>' + esc(username) + '</code></div><div><small>Sandi awal</small><code id="sandi-awal">' + esc(sandi) + '</code></div></div>',
    tombol: [{ teks: 'Salin sandi', kelas: 'sekunder', aksi: function () { try { navigator.clipboard.writeText(sandi); UI.toast('Sandi disalin.'); } catch (e) { } return false; } }, { teks: 'Selesai', kelas: 'utama', nilai: true }]
  });
}

/* ========================================================================
   BACKUP & AUDIT
   ======================================================================== */
Router.daftar('sistem', {
  judul: 'Backup & Audit', kerangka: 'tabel',
  muat: function () { return [['audit.list', {}]]; },
  render: function (ctx) {
    return Q('audit.list', {}).then(function (a) {
      if (ctx.basi()) return;
      var st = ctx.st;
      ctx.el.innerHTML =
        '<div class="grid-tiga">' +
        '<div class="kartu aksi-kartu">' + ikon('database', 'besar') + '<div><h3>Salin database ke Drive</h3><p>Membuat salinan spreadsheet utuh di folder Backup AKSARA.</p><button class="btn utama" data-drive>' + ikon('upload') + 'Buat salinan</button></div></div>' +
        '<div class="kartu aksi-kartu">' + ikon('download', 'besar') + '<div><h3>Unduh cadangan JSON</h3><p>Semua tabel dalam satu berkas (tanpa hash sandi).</p><button class="btn sekunder" data-json>' + ikon('download') + 'Unduh JSON</button></div></div>' +
        '<div class="kartu aksi-kartu">' + ikon('info', 'besar') + '<div><h3>Versi</h3><p>Aplikasi v' + esc(VERSI_FE) + (API.versiServer ? ' · server v' + esc(API.versiServer) : '') + (DEMO ? ' · mode demo' : '') + '<br>Respons terakhir server: ' + (API.lastMs || 0) + ' ms</p></div></div>' +
        '</div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Log audit (' + Fmt.angka(a.total) + ')</h3><div class="cari">' + ikon('search') + '<input id="cari-audit" placeholder="Cari pengguna, aksi, keterangan" value="' + esc(st.q || '') + '"></div></div>' +
        tabel([{ judul: 'Waktu' }, { judul: 'Pengguna' }, { judul: 'Aksi' }, { judul: 'Keterangan' }],
          a.baris.map(function (r) { return '<tr data-cari="' + esc((r.user_nama + ' ' + r.aksi + ' ' + r.ringkas).toLowerCase()) + '"><td class="nowrap">' + esc(Fmt.tglPendek(r.waktu)) + '</td><td>' + esc(r.user_nama) + '</td><td><code>' + esc(r.aksi) + '</code></td><td>' + esc(r.ringkas) + '</td></tr>'; }),
          'Belum ada catatan audit') + '</div>';
      var saring = function () { var q = (st.q || '').toLowerCase(); $$('tr[data-cari]', ctx.el).forEach(function (tr) { tr.hidden = q && tr.dataset.cari.indexOf(q) < 0; }); };
      saring();
      ctx.on('input', '#cari-audit', function (e, i) { st.q = i.value; saring(); });
      ctx.on('click', '[data-drive]', function (e, b) {
        if (DEMO) return UI.toast('Mode demo tidak terhubung ke Google Drive. Pakai Unduh JSON.', 'galat');
        b.disabled = true; b.classList.add('memuat');
        simpanLalu('backup.drive', {}, 'sistem').then(function (r) {
          b.disabled = false; b.classList.remove('memuat');
          UI.modal({ judul: 'Salinan dibuat', isi: '<p class="teks">' + esc(r.nama) + '</p><p><a class="tautan" target="_blank" rel="noopener" href="' + esc(r.url) + '">Buka salinan di Google Drive</a></p>', tombol: [{ teks: 'Tutup', kelas: 'utama' }] });
          Router.muatUlang();
        }, function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
      });
      ctx.on('click', '[data-json]', function (e, b) {
        b.disabled = true; b.classList.add('memuat');
        Q('backup.json', {}, { paksa: true }).then(function (d) {
          b.disabled = false; b.classList.remove('memuat');
          Lib.unduhJSON('backup-aksara-' + new Date().toISOString().slice(0, 10) + '.json', d);
        }, function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
      });
    });
  }
});

/* ========================================================================
   AKUN SAYA
   ======================================================================== */
Router.daftar('akun', {
  judul: 'Akun Saya', kerangka: 'form',
  muat: function () { return []; },
  render: function (ctx) {
    var me = Sesi.boot.me, darurat = me.id === 'darurat', foto = me.foto || '';
    ctx.el.innerHTML = '<div class="grid-dua">' +
      '<form class="kartu" id="f-profil"><div class="kartu-kepala"><h3>Profil</h3>' + UI.lencana(Sesi.boot.peranNama, PERAN_WARNA[me.peran]) + '</div>' +
      (darurat ? UI.kosong('Akun darurat', 'Akun ini hanya untuk pemulihan. Buat akun Administrator biasa di menu Pengguna.', 'shield') :
        '<div class="unggah-gambar"><div class="pratinjau-gambar bulat" id="prev-foto">' + (foto ? '<img src="' + esc(foto) + '" alt="">' : esc(me.nama.charAt(0))) + '</div><div><b>Foto profil</b><small>PNG/JPG, maks 2 MB</small><div class="baris-tombol"><button class="btn sekunder kecil" type="button" data-foto>' + ikon('upload') + 'Ganti foto</button></div></div></div>' +
        Form.html([{ k: 'username', label: 'Username', baca: true, lebar: 'setengah' }, { k: 'nama', label: 'Nama lengkap', wajib: true, lebar: 'setengah' }, { k: 'nip', label: 'NIP', lebar: 'setengah' }, { k: 'hp', label: 'Nomor HP/WA', lebar: 'setengah' }], me) +
        '<div class="aksi-form"><button class="btn utama" type="submit">' + ikon('check') + 'Simpan profil</button></div>') + '</form>' +
      '<form class="kartu" id="f-sandi"><div class="kartu-kepala"><h3>Ganti sandi</h3></div>' +
      (me.wajib_ganti ? '<div class="pita-peringatan dalam">' + ikon('key') + '<span>Anda masih memakai sandi awal dari admin. Ganti sekarang.</span></div>' : '') +
      Form.html([{ k: 'lama', label: 'Sandi lama', tipe: 'password', wajib: true }, { k: 'baru', label: 'Sandi baru', tipe: 'password', wajib: true, bantuan: 'Minimal 8 karakter, berisi huruf dan angka.' }, { k: 'ulang', label: 'Ulangi sandi baru', tipe: 'password', wajib: true }]) +
      '<div class="aksi-form"><button class="btn utama" type="submit"' + (darurat ? ' disabled' : '') + '>' + ikon('key') + 'Ganti sandi</button></div>' +
      '<p class="redup kecil">Setelah sandi diganti, sesi Anda di perangkat lain otomatis berakhir.</p></form></div>';
    var sibuk = function (b, ya) { b.disabled = ya; b.classList.toggle('memuat', ya); };
    ctx.on('click', '[data-foto]', function (e, b) {
      Lib.pilihBerkas('image/*').then(function (f) {
        if (!f) return;
        return UI.bacaBerkasGambar(f).then(function (url) {
          sibuk(b, true);
          return T('berkas.unggah', { dataUrl: url, nama: 'foto-' + me.username }).then(function (r) {
            foto = r.url; $('#prev-foto', ctx.el).innerHTML = '<img src="' + esc(foto) + '" alt="">'; sibuk(b, false);
            UI.toast('Foto siap. Klik Simpan profil.');
          });
        });
      }).catch(function (er) { sibuk(b, false); UI.galat(er); });
    });
    ctx.on('submit', '#f-profil', function (e, f) {
      e.preventDefault();
      var b = $('button[type=submit]', f), v = Form.baca(f); v.foto = foto; sibuk(b, true);
      T('akun.simpan', v, { sesudah: [['auth.boot', {}]] }).then(function () { UI.toast('Profil tersimpan.'); return segarkanBoot(); },
        function (er) { sibuk(b, false); UI.galat(er); Form.tandaiGalat(f, er); });
    });
    ctx.on('submit', '#f-sandi', function (e, f) {
      e.preventDefault();
      var b = $('button[type=submit]', f), v = Form.baca(f); sibuk(b, true);
      T('auth.gantiSandi', v).then(function (r) {
        Sesi.simpanToken(r.token);
        UI.toast('Sandi berhasil diganti.');
        return Sesi.muatBoot().then(function () { Shell.pasang(); });
      }, function (er) { sibuk(b, false); UI.galat(er); Form.tandaiGalat(f, er); });
    });
  }
});
