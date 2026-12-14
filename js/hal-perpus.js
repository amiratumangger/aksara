/* ==========================================================================
   AKSARA — Halaman Tahap 4 (Perpustakaan): Katalog Buku, Anggota & Kartu,
   Peminjaman. Siswa otomatis menjadi anggota dari Buku Induk (tanpa input ulang).
   ========================================================================== */
aksiBaca('buku.list anggota.list pinjam.list perpus.config');

var WARNA_DONAT = ['s-biru', 's-hijau', 's-ungu', 's-oranye', 's-teal', 's-merah', 's-abu'];
function cocok(teks, q) { return !q || String(teks).toLowerCase().indexOf(q) >= 0; }
function lencanaPinjam(p) { return p.status === 'Terlambat' ? UI.lencana('Terlambat ' + p.hari_telat + ' hari', 'merah') : p.status === 'Dipinjam' ? UI.lencana('Dipinjam', 'biru') : UI.lencana('Kembali', 'hijau'); }
function tujuhBulanTerakhir() { var o = [], d = new Date(); for (var i = 5; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); o.push(x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2)); } return o; }

/* ========================================================================
   KATALOG BUKU
   ======================================================================== */
Router.daftar('buku', {
  judul: 'Katalog Buku', kerangka: 'dasbor',
  muat: function () { var b = tujuhBulanTerakhir(); return [['buku.list', {}], ['pinjam.list', { status: 'semua', dari: b[0] + '-01', sampai: '' }], ['perpus.config', {}]]; },
  render: function (ctx) {
    var st = ctx.st, m = this.muat(st);
    return Promise.all(m.map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return;
      var buku = h[0], pin = h[1], cfg = h[2], q = (st.q || '').toLowerCase(), kat = st.kat || '';
      var eks = buku.reduce(function (a, b) { return a + b.total; }, 0), keluar = buku.reduce(function (a, b) { return a + b.dipinjam; }, 0);
      var telat = pin.filter(function (p) { return p.status === 'Terlambat'; }).length;
      var perKat = {}; buku.forEach(function (b) { perKat[b.kategori] = (perKat[b.kategori] || 0) + b.total; });
      var kats = Object.keys(perKat).sort(function (a, b) { return perKat[b] - perKat[a]; }), donat = kats.slice(0, 6).map(function (k, i) { return { nama: k, nilai: perKat[k], kelas: WARNA_DONAT[i] }; });
      if (kats.length > 6) donat.push({ nama: 'Lainnya', nilai: kats.slice(6).reduce(function (a, k) { return a + perKat[k]; }, 0), kelas: 's-abu' });
      var bln = tujuhBulanTerakhir(), seri = bln.map(function (b) { return { label: b, pinjam: pin.filter(function (p) { return p.tgl_pinjam.slice(0, 7) === b; }).length, kembali: pin.filter(function (p) { return (p.tgl_kembali || '').slice(0, 7) === b; }).length }; });
      var populer = {}; pin.forEach(function (p) { populer[p.buku_judul] = (populer[p.buku_judul] || 0) + 1; });
      var top = Object.keys(populer).sort(function (a, b) { return populer[b] - populer[a]; }).slice(0, 5);
      var tampil = buku.filter(function (b) { return (!kat || b.kategori === kat) && cocok(b.kode + ' ' + b.judul + ' ' + b.pengarang + ' ' + b.penerbit, q); });
      ctx.el.innerHTML = '<div class="grid-kpi">' +
        '<div class="kartu kpi"><div class="kpi-ikon">' + ikon('library') + '</div><div><small>Judul buku</small><b>' + Fmt.angka(buku.length) + '</b><span>' + kats.length + ' kategori</span></div></div>' +
        '<div class="kartu kpi teal"><div class="kpi-ikon">' + ikon('book') + '</div><div><small>Eksemplar</small><b>' + Fmt.angka(eks) + '</b><span>' + Fmt.angka(eks - keluar) + ' tersedia di rak</span></div></div>' +
        '<div class="kartu kpi oranye"><div class="kpi-ikon">' + ikon('swap') + '</div><div><small>Sedang dipinjam</small><b>' + Fmt.angka(keluar) + '</b><span>eksemplar</span></div></div>' +
        '<div class="kartu kpi ' + (telat ? 'merah' : 'hijau') + '"><div class="kpi-ikon">' + ikon('clock') + '</div><div><small>Terlambat</small><b>' + telat + '</b><span>' + (cfg.denda_per_hari ? 'denda ' + Fmt.rp(cfg.denda_per_hari) + '/hari' : 'tanpa denda') + '</span></div></div></div>' +
        '<div class="grid-dua"><div class="kartu"><div class="kartu-kepala"><h3>Peminjaman 6 bulan terakhir</h3></div>' + Grafik.batang(seri, [{ k: 'pinjam', nama: 'Dipinjam', kelas: 's-biru' }, { k: 'kembali', nama: 'Dikembalikan', kelas: 's-hijau' }], { labelFn: function (l) { return BULAN[+l.slice(5) - 1].slice(0, 3); } }) + '</div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Koleksi per kategori</h3></div>' + Grafik.donat(donat) +
        (top.length ? '<h4 class="sub-judul">Paling sering dipinjam</h4><ol class="daftar-populer">' + top.map(function (t) { return '<li>' + esc(t) + ' <span class="redup">' + populer[t] + '×</span></li>'; }).join('') + '</ol>' : '') + '</div></div>' +
        '<div class="bilah-alat"><div class="kiri"><label class="cari">' + ikon('search') + '<input id="q" placeholder="Cari kode, judul, pengarang…" value="' + esc(st.q || '') + '"></label><select id="f-kat" class="pilih-kecil"><option value="">Semua kategori</option>' + kats.map(function (k) { return '<option' + (k === kat ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select><span class="redup">' + tampil.length + ' judul</span></div>' +
        '<div class="kanan"><button class="btn sekunder" data-atur>' + ikon('key') + 'Aturan pinjam</button><button class="btn sekunder" data-impor>' + ikon('upload') + 'Impor Excel</button><button class="btn sekunder" data-excel>' + ikon('download') + 'Excel</button><button class="btn utama" data-tambah>' + ikon('plus') + 'Buku baru</button></div></div>' +
        '<div class="kartu" id="tabel-buku"></div>';
      var gambarTabel = function () {
        var list = buku.filter(function (b) { return (!kat || b.kategori === kat) && cocok(b.kode + ' ' + b.judul + ' ' + b.pengarang + ' ' + b.penerbit, q); });
        $('#tabel-buku', ctx.el).innerHTML = tabel([{ judul: 'Kode' }, { judul: 'Judul' }, { judul: 'Kategori' }, { judul: 'Rak' }, { judul: 'Tersedia', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
          list.slice(0, 300).map(function (b) {
            return '<tr><td class="nowrap">' + esc(b.kode) + '</td><td><b>' + esc(b.judul) + '</b><small class="blok">' + esc([b.pengarang, b.penerbit, b.tahun].filter(Boolean).join(' · ')) + '</small></td><td>' + esc(b.kategori) + '</td><td>' + esc(b.rak || '-') + '</td>' +
              '<td class="angka">' + (b.tersedia ? b.tersedia : UI.lencana('Habis', 'merah')) + ' <span class="redup">/ ' + b.total + '</span></td><td class="aksi"><button class="btn-ikon" data-ubah="' + b.id + '">' + ikon('edit') + '</button><button class="btn-ikon bahaya" data-hapus="' + b.id + '">' + ikon('trash') + '</button></td></tr>';
          }), q || kat ? 'Tidak ada buku yang cocok' : 'Belum ada buku. Tambahkan atau impor dari Excel.') + (list.length > 300 ? '<p class="redup kecil">Menampilkan 300 dari ' + list.length + '. Persempit pencarian.</p>' : '');
      };
      gambarTabel();
      var cari = function (id) { return buku.filter(function (b) { return b.id === id; })[0]; };
      ctx.on('input', '#q', function (e, i) { st.q = i.value; q = i.value.toLowerCase(); gambarTabel(); });
      ctx.on('change', '#f-kat', function (e, s) { st.kat = s.value; kat = s.value; gambarTabel(); });
      ctx.on('click', '[data-tambah]', function () { formBuku(null, cfg); });
      ctx.on('click', '[data-ubah]', function (e, b) { formBuku(cari(b.dataset.ubah), cfg); });
      ctx.on('click', '[data-hapus]', function (e, b) {
        var x = cari(b.dataset.hapus);
        UI.konfirmasi('Hapus buku', 'Hapus <b>' + esc(x.judul) + '</b> dari katalog?', 'Hapus', true).then(function (ya) { if (ya) simpanLalu('buku.hapus', { id: x.id }, 'buku').then(function () { UI.toast('Buku dihapus.'); Router.muatUlang(); }, UI.galat); });
      });
      ctx.on('click', '[data-excel]', function () {
        Lib.unduhExcel('Katalog Buku.xlsx', [{ nama: 'Buku', lebar: [10, 40, 24, 22, 8, 14, 8, 8, 10], baris: buku.map(function (b) { return { kode: b.kode, judul: b.judul, pengarang: b.pengarang, penerbit: b.penerbit, tahun: b.tahun, kategori: b.kategori, rak: b.rak, total: b.total, tersedia: b.tersedia }; }) }]).catch(UI.galat);
      });
      ctx.on('click', '[data-impor]', function () { imporBuku(); });
      ctx.on('click', '[data-atur]', function () { formAturPerpus(cfg); });
    });
  }
});
function formBuku(b, cfg) {
  return UI.modal({ judul: b ? 'Ubah buku' : 'Buku baru', lebar: 'lebar', isi: Form.html([
    { k: 'judul', label: 'Judul', wajib: true },
    { k: 'pengarang', label: 'Pengarang', lebar: 'setengah' }, { k: 'penerbit', label: 'Penerbit', lebar: 'setengah' },
    { k: 'kode', label: 'Kode buku', lebar: 'sepertiga', placeholder: 'Otomatis bila kosong' }, { k: 'tahun', label: 'Tahun terbit', lebar: 'sepertiga', tipe: 'number' }, { k: 'kategori', label: 'Kategori', tipe: 'select', opsi: cfg.kategori, lebar: 'sepertiga' },
    { k: 'rak', label: 'Lokasi rak', lebar: 'setengah', placeholder: 'Mis. A-1' }, { k: 'total', label: 'Jumlah eksemplar', tipe: 'number', wajib: true, lebar: 'setengah' }
  ], b || { total: 1, kategori: 'Pelajaran' }), tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan', kelas: 'utama', aksi: function (el) {
    var f = Form.baca(el); f.id = b ? b.id : '';
    return simpanLalu('buku.simpan', f, 'buku').then(function () { UI.toast('Buku tersimpan.'); Router.muatUlang(); return true; });
  } }] });
}
function imporBuku() {
  UI.modal({ judul: 'Impor buku dari Excel', isi: '<p class="teks">Kolom: <code>kode, judul, pengarang, penerbit, tahun, kategori, rak, total</code>. Kode yang sudah ada diperbarui, kode baru ditambahkan, kode kosong dibuat otomatis.</p>',
    tombol: [{ teks: 'Unduh template', kelas: 'sekunder', aksi: function () { return Lib.unduhExcel('Template Buku AKSARA.xlsx', [{ nama: 'Buku', baris: [{ kode: 'B0001', judul: 'Contoh Judul', pengarang: 'Nama Pengarang', penerbit: 'Penerbit', tahun: 2024, kategori: 'Pelajaran', rak: 'A-1', total: 5 }] }]).then(function () { return false; }); } },
      { teks: ikon('upload') + 'Pilih berkas…', kelas: 'utama', aksi: function () {
        return Lib.pilihBerkas('.xlsx,.xls,.csv').then(function (f) {
          if (!f) return false;
          return Lib.bacaExcel(f).then(function (baris) {
            baris = baris.map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { o[k.toLowerCase().trim().replace(/\s+/g, '_')] = r[k]; }); o.judul = o.judul || o.title; o.pengarang = o.pengarang || o.penulis || o.author; o.total = o.total || o.jumlah || o.eksemplar || 1; return o; });
            return simpanLalu('buku.impor', { baris: baris }, 'buku').then(function (r) { UI.toast(r.baru + ' buku baru, ' + r.ubah + ' diperbarui' + (r.galat.length ? ', ' + r.galat.length + ' baris dilewati' : '') + '.'); Router.muatUlang(); return true; });
          });
        });
      } }] });
}
function formAturPerpus(cfg) {
  return UI.modal({ judul: 'Aturan peminjaman', isi: Form.html([
    { k: 'lama_pinjam', label: 'Lama pinjam (hari)', tipe: 'number', lebar: 'sepertiga' }, { k: 'maks_pinjam', label: 'Maks. buku per anggota', tipe: 'number', lebar: 'sepertiga' },
    { k: 'denda_per_hari', label: 'Denda per hari (Rp)', tipe: 'number', lebar: 'sepertiga', bantuan: '0 = tanpa denda' }
  ], cfg), tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan', kelas: 'utama', aksi: function (el) {
    return simpanLalu('perpus.simpan', Form.baca(el), Router.aktif).then(function () { UI.toast('Aturan tersimpan.'); Router.muatUlang(); return true; });
  } }] });
}

/* ========================================================================
   ANGGOTA & KARTU
   ======================================================================== */
Router.daftar('anggota', {
  judul: 'Anggota & Kartu', kerangka: 'tabel',
  muat: function () { return [['anggota.list', {}], ['perpus.config', {}], ['config.get', {}]]; },
  render: function (ctx) {
    var st = ctx.st, m = this.muat(st);
    return Promise.all(m.map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return;
      var d = h[0], cfg = h[1], tab = st.tab || 'siswa', q = (st.q || '').toLowerCase();
      st.pilih = st.pilih || {};
      ctx.el.innerHTML = '<div class="bilah-alat"><div class="kiri"><div class="tab-pil"><button data-tab="siswa" class="' + (tab === 'siswa' ? 'aktif' : '') + '">Siswa (' + d.siswa.length + ')</button><button data-tab="lain" class="' + (tab === 'lain' ? 'aktif' : '') + '">Guru & Staf (' + d.lain.length + ')</button></div>' +
        '<label class="cari">' + ikon('search') + '<input id="q" placeholder="Cari nama / nomor" value="' + esc(st.q || '') + '"></label>' +
        (tab === 'siswa' ? '<select id="f-rombel" class="pilih-kecil"><option value="">Semua rombel</option>' + opsiRombel().map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === st.rombel_id ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' : '') + '</div>' +
        '<div class="kanan"><button class="btn sekunder" data-desain>' + ikon('card') + 'Desain kartu</button><button class="btn sekunder" data-cetak>' + ikon('print') + 'Cetak kartu (<span id="jml-kartu">0</span>)</button>' + (tab === 'lain' ? '<button class="btn utama" data-tambah>' + ikon('plus') + 'Guru / staf</button>' : '') + '</div></div>' +
        (tab === 'siswa' ? '<div class="catatan-peran">' + ikon('info') + '<span>Siswa aktif di Buku Induk otomatis menjadi anggota. Tidak perlu input ulang.</span></div>' : '') + '<div class="kartu" id="tabel-anggota"></div>';
      var daftar = function () {
        var src = tab === 'siswa' ? d.siswa : d.lain;
        return src.filter(function (a) { return (tab !== 'siswa' || !st.rombel_id || a.rombel_id === st.rombel_id) && cocok(a.nama + ' ' + a.no, q); });
      };
      var gambar = function () {
        var list = daftar();
        $('#tabel-anggota', ctx.el).innerHTML = tabel([{ judul: '' }, { judul: 'Nama' }, { judul: tab === 'siswa' ? 'NIS' : 'NIP' }, { judul: tab === 'siswa' ? 'Kelas' : 'Jabatan' }, { judul: 'L/P' }, { judul: 'Pinjam', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
          list.slice(0, 400).map(function (a) {
            return '<tr><td class="cek-sel"><input type="checkbox" data-cek="' + a.id + '"' + (st.pilih[a.id] ? ' checked' : '') + '></td><td><b>' + esc(a.nama) + '</b>' + (a.aktif ? '' : ' ' + UI.lencana('Nonaktif', 'abu')) + (a.kategori ? '<small class="blok">' + esc(a.kategori) + '</small>' : '') + '</td><td>' + esc(a.no || '-') + '</td><td>' + esc(a.ket) + '</td><td>' + esc(a.jk || '-') + '</td><td class="angka">' + (a.pinjam ? UI.lencana(a.pinjam + ' buku', 'oranye') : '0') + '</td>' +
              '<td class="aksi"><button class="btn-ikon" data-riwayat="' + a.id + '" title="Riwayat pinjam">' + ikon('clock') + '</button>' + (tab === 'lain' ? '<button class="btn-ikon" data-ubah="' + a.id + '">' + ikon('edit') + '</button><button class="btn-ikon bahaya" data-hapus="' + a.id + '">' + ikon('trash') + '</button>' : '') + '</td></tr>';
          }), tab === 'siswa' ? 'Tidak ada siswa yang cocok' : 'Belum ada guru/staf. Tambahkan agar bisa meminjam.');
        var th = $('thead th', ctx.el); if (th) th.innerHTML = '<input type="checkbox" data-semua title="Pilih semua yang tampil">';
        hitung();
      };
      var hitung = function () { $('#jml-kartu', ctx.el).textContent = Object.keys(st.pilih).filter(function (k) { return st.pilih[k]; }).length || 'semua'; };
      gambar();
      var semua = d.siswa.concat(d.lain), cari = function (id) { return semua.filter(function (a) { return a.id === id; })[0]; };
      ctx.on('click', '[data-tab]', function (e, b) { st.tab = b.dataset.tab; st.pilih = {}; Router.muatUlang(); });
      ctx.on('input', '#q', function (e, i) { st.q = i.value; q = i.value.toLowerCase(); gambar(); });
      ctx.on('change', '#f-rombel', function (e, s) { st.rombel_id = s.value; st.pilih = {}; gambar(); });
      ctx.on('change', '[data-cek]', function (e, c) { st.pilih[c.dataset.cek] = c.checked; hitung(); });
      ctx.on('change', '[data-semua]', function (e, c) { $$('[data-cek]', ctx.el).forEach(function (x) { x.checked = c.checked; st.pilih[x.dataset.cek] = c.checked; }); hitung(); });
      ctx.on('click', '[data-tambah]', function () { formAnggota(null); });
      ctx.on('click', '[data-ubah]', function (e, b) { formAnggota(cari(b.dataset.ubah)); });
      ctx.on('click', '[data-hapus]', function (e, b) {
        var a = cari(b.dataset.hapus);
        UI.konfirmasi('Hapus anggota', 'Hapus <b>' + esc(a.nama) + '</b>?', 'Hapus', true).then(function (ya) { if (ya) simpanLalu('anggota.hapus', { id: a.id }, 'anggota').then(function () { UI.toast('Anggota dihapus.'); Router.muatUlang(); }, UI.galat); });
      });
      ctx.on('click', '[data-riwayat]', function (e, b) { riwayatAnggota(cari(b.dataset.riwayat)); });
      ctx.on('click', '[data-desain]', function () { desainKartu(cfg); });
      ctx.on('click', '[data-cetak]', function () {
        var dipilih = semua.filter(function (a) { return st.pilih[a.id]; }), list = dipilih.length ? dipilih : daftar();
        if (!list.length) return UI.toast('Tidak ada anggota untuk dicetak.', 'galat');
        if (list.length > 200) return UI.toast('Maksimal 200 kartu sekali cetak. Saring per rombel.', 'galat');
        Q('config.get', {}).then(function (c) { Cetak.buka('Kartu Anggota Perpustakaan', KartuAnggota.halaman(list, c.sekolah, cfg)); }, UI.galat);
      });
    });
  }
});
function formAnggota(a) {
  var v = a ? { nama: a.nama, nip: a.no, kategori: a.kategori, jabatan: a.ket, jk: a.jk, hp: a.hp, aktif: a.aktif } : { kategori: 'Guru', jk: 'L', aktif: true };
  return UI.modal({ judul: a ? 'Ubah anggota' : 'Guru / staf baru', isi: Form.html([
    { k: 'nama', label: 'Nama lengkap', wajib: true }, { k: 'nip', label: 'NIP / nomor', lebar: 'setengah' }, { k: 'kategori', label: 'Kategori', tipe: 'select', opsi: ['Guru', 'Staf'], lebar: 'setengah' },
    { k: 'jabatan', label: 'Jabatan / mapel', lebar: 'setengah' }, { k: 'jk', label: 'L/P', tipe: 'select', opsi: [['L', 'Laki-laki'], ['P', 'Perempuan']], lebar: 'setengah' },
    { k: 'hp', label: 'No. HP', lebar: 'setengah' }, { k: 'aktif', label: 'Aktif', tipe: 'check', lebar: 'setengah' }
  ], v), tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan', kelas: 'utama', aksi: function (el) {
    var f = Form.baca(el); f.id = a ? a.id : '';
    return simpanLalu('anggota.simpan', f, 'anggota').then(function () { UI.toast('Anggota tersimpan.'); Router.muatUlang(); return true; });
  } }] });
}
function riwayatAnggota(a) {
  return Q('pinjam.list', { status: 'semua', dari: '', sampai: '' }).then(function (rows) {
    var milik = rows.filter(function (p) { return p.anggota_id === a.id; });
    var isi = tabel([{ judul: 'Buku' }, { judul: 'Pinjam' }, { judul: 'Jatuh tempo' }, { judul: 'Kembali' }, { judul: 'Status' }],
      milik.map(function (p) { return '<tr><td>' + esc(p.buku_judul) + '</td><td class="nowrap">' + esc(Fmt.tglPendek(p.tgl_pinjam)) + '</td><td class="nowrap">' + esc(Fmt.tglPendek(p.jatuh_tempo)) + '</td><td class="nowrap">' + esc(p.tgl_kembali ? Fmt.tglPendek(p.tgl_kembali) : '-') + '</td><td>' + lencanaPinjam(p) + '</td></tr>'; }), 'Belum pernah meminjam');
    return UI.modal({ judul: 'Riwayat pinjam · ' + a.nama, lebar: 'lebar', isi: isi, tombol: [{ teks: 'Tutup', kelas: 'sekunder', nilai: false }, { teks: ikon('print') + 'Cetak', kelas: 'utama', aksi: function () {
      return Q('config.get', {}).then(function (c) { Cetak.buka('Riwayat ' + a.nama, LaporanPinjam.html(c.sekolah, 'RIWAYAT PEMINJAMAN BUKU', a.nama + ' · ' + a.ket + (a.no ? ' · ' + a.no : ''), milik)); return false; });
    } }] });
  }, UI.galat);
}
function desainKartu(cfg) {
  var v = Object.assign({}, cfg);
  var pratinjau = function (el) { Q('config.get', {}).then(function (c) { $('#pratinjau-kartu', el).innerHTML = KartuAnggota.satu({ nama: 'NAMA ANGGOTA CONTOH', no: '2401', ket: 'X-E1', tipe: 'siswa', jk: 'P' }, c.sekolah, v); }); };
  return UI.modal({ judul: 'Desain kartu anggota', lebar: 'lebar', isi: '<style>' + KartuAnggota.css() + '</style><div class="grid-dua"><div>' + Form.html([
      { k: 'kartu_judul', label: 'Judul kartu' }, { k: 'kartu_warna', label: 'Warna utama', tipe: 'color', lebar: 'setengah' }
    ], v) + '<div class="aksi-form"><button class="btn sekunder" data-bg>' + ikon('upload') + 'Unggah latar kartu</button><button class="btn sekunder" data-bg-hapus>Hapus latar</button></div><small class="redup">Ukuran ideal 1012 × 638 px (rasio kartu ATM). Teks tetap terbaca karena diberi lapisan.</small></div>' +
    '<div><div id="pratinjau-kartu" class="pratinjau-kartu"></div></div></div>',
    saatBuka: function (el) {
      pratinjau(el);
      el.addEventListener('input', function (e) { if (e.target.name) { v[e.target.name] = e.target.value; pratinjau(el); } });
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-bg-hapus]')) { v.kartu_bg = ''; pratinjau(el); }
        if (!e.target.closest('[data-bg]')) return;
        Lib.pilihBerkas('image/*').then(function (f) { return f && UI.bacaBerkasGambar(f, 1500); }).then(function (url) { return url && DEMO ? perkecilGambar(url, 520, 0.7) : url; }).then(function (url) {
          if (!url) return; UI.toast('Mengunggah latar…');
          return T('berkas.unggah', { dataUrl: url, nama: 'latar-kartu-perpus' }).then(function (r) { v.kartu_bg = r.url; pratinjau(el); });
        }).catch(UI.galat);
      });
    },
    tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan desain', kelas: 'utama', aksi: function () {
      return simpanLalu('perpus.simpan', v, 'anggota').then(function () { UI.toast('Desain kartu tersimpan.'); Router.muatUlang(); return true; });
    } }] });
}
/* Mode demo tanpa Drive: perkecil gambar agar muat di penyimpanan peramban */
function perkecilGambar(url, maks, mutu) {
  return new Promise(function (ok) { var i = new Image(); i.onload = function () { var s = Math.min(1, maks / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', mutu)); }; i.onerror = function () { ok(url); }; i.src = url; });
}
var KartuAnggota = {
  css: function () {
    return '.kartu-ang{width:85.6mm;height:54mm;border-radius:3.5mm;overflow:hidden;position:relative;color:#fff;font-family:Arial,sans-serif;box-sizing:border-box;background-size:cover;background-position:center;-webkit-print-color-adjust:exact;print-color-adjust:exact;border:.2mm solid #ccc}' +
      '.kartu-ang .lapis{position:absolute;inset:0;background:linear-gradient(135deg,rgba(0,0,0,.55),rgba(0,0,0,.15))}.kartu-ang .isi{position:relative;padding:3mm 3.5mm;height:100%;box-sizing:border-box;display:flex;flex-direction:column}' +
      '.kartu-ang .atas{display:flex;gap:2mm;align-items:center;border-bottom:.3mm solid rgba(255,255,255,.6);padding-bottom:1.5mm}.kartu-ang .atas img{width:9mm;height:9mm;object-fit:contain;background:#fff;border-radius:1.5mm}' +
      '.kartu-ang .j1{font-size:6.5pt;font-weight:bold;letter-spacing:.2mm}.kartu-ang .j2{font-size:8pt;font-weight:bold}.kartu-ang .tengah-k{display:flex;gap:3mm;margin-top:2.5mm;flex:1}' +
      '.kartu-ang .foto{width:17mm;height:21mm;background:rgba(255,255,255,.9);color:#1e3a8a;border-radius:1.5mm;display:flex;align-items:center;justify-content:center;font-size:18pt;font-weight:bold;overflow:hidden}.kartu-ang .foto img{width:100%;height:100%;object-fit:cover}' +
      '.kartu-ang .nm{font-size:9pt;font-weight:bold;line-height:1.15}.kartu-ang .dt{font-size:7pt;margin-top:1mm;line-height:1.4}.kartu-ang .bawah{font-size:6pt;opacity:.9;text-align:right}' +
      '.lembar-kartu{display:grid;grid-template-columns:85.6mm 85.6mm;gap:5mm 6mm;justify-content:center}';
  },
  satu: function (a, s, cfg) {
    var bg = cfg.kartu_bg ? 'background-image:url(\'' + esc(cfg.kartu_bg) + '\');' : 'background:linear-gradient(135deg,' + esc(cfg.kartu_warna) + ',#0f172a);';
    var foto = a.foto && /^(https:|data:image)/.test(a.foto) ? '<img src="' + esc(a.foto) + '">' : esc(a.nama.charAt(0));
    return '<div class="kartu-ang" style="' + bg + '"><div class="lapis"></div><div class="isi"><div class="atas">' + (s.logo ? '<img src="' + esc(s.logo) + '">' : '') + '<div><div class="j1">' + esc(cfg.kartu_judul) + '</div><div class="j2">' + esc(s.nama) + '</div></div></div>' +
      '<div class="tengah-k"><div class="foto">' + foto + '</div><div><div class="nm">' + esc(a.nama) + '</div><div class="dt">' + (a.tipe === 'siswa' ? 'NIS: ' + esc(a.no || '-') + '<br>Kelas: ' + esc(a.ket) : (a.no ? 'NIP: ' + esc(a.no) + '<br>' : '') + esc(a.ket || a.kategori || 'Guru')) + '<br>No. anggota: ' + esc((a.tipe === 'siswa' ? 'S-' : 'G-') + (a.no || a.id || '').toString().slice(-10)) + '</div></div></div>' +
      '<div class="bawah">' + esc(s.kota || '') + ' · Berlaku selama menjadi warga sekolah</div></div></div>';
  },
  halaman: function (list, s, cfg) {
    return '<style>' + KartuAnggota.css() + '@page{size:A4 portrait;margin:10mm}</style><div class="lembar-kartu">' + list.map(function (a) { return KartuAnggota.satu(a, s, cfg); }).join('') + '</div>';
  }
};
var LaporanPinjam = {
  html: function (s, judul, sub, rows) {
    return Cetak.kop(s) + '<h1>' + esc(judul) + '</h1><h2>' + esc(sub) + '</h2><table><thead><tr><th>No</th><th>Anggota</th><th>Judul buku</th><th>Tgl pinjam</th><th>Jatuh tempo</th><th>Tgl kembali</th><th>Status</th><th>Denda</th></tr></thead><tbody>' +
      rows.map(function (p, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(p.anggota_nama) + '</td><td>' + esc(p.buku_judul) + '</td><td>' + esc(Fmt.tglPendek(p.tgl_pinjam)) + '</td><td>' + esc(Fmt.tglPendek(p.jatuh_tempo)) + '</td><td>' + esc(p.tgl_kembali ? Fmt.tglPendek(p.tgl_kembali) : '-') + '</td><td>' + esc(p.status + (p.hari_telat ? ' (' + p.hari_telat + ' hr)' : '')) + '</td><td class="kanan">' + (p.denda ? Fmt.rp(p.denda) : '-') + '</td></tr>'; }).join('') +
      '</tbody></table>' + Cetak.ttd(s, '<div class="ttd-blok"><div>&nbsp;</div><div>Pustakawan,</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc(s.pustakawan_nama || '..............................') + '</div><div>NIP. ' + esc(s.pustakawan_nip || '-') + '</div></div>');
  }
};

/* ========================================================================
   PEMINJAMAN (SIRKULASI)
   ======================================================================== */
Router.daftar('sirkulasi', {
  judul: 'Peminjaman', kerangka: 'tabel',
  muat: function (st) {
    var tab = st.tab || 'pinjam';
    if (tab === 'pinjam') return [['anggota.list', {}], ['buku.list', {}], ['perpus.config', {}]];
    if (tab === 'aktif') return [['pinjam.list', { status: 'aktif' }]];
    var b = tujuhBulanTerakhir();
    return [['pinjam.list', { status: 'semua', dari: st.dari || b[5] + '-01', sampai: st.sampai || '' }]];
  },
  render: function (ctx) {
    var st = ctx.st, tab = st.tab || 'pinjam', m = this.muat(st);
    return Promise.all(m.map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return;
      var kepala = '<div class="tab-pil tab-besar"><button data-tab="pinjam" class="' + (tab === 'pinjam' ? 'aktif' : '') + '">' + ikon('plus') + 'Pinjamkan</button><button data-tab="aktif" class="' + (tab === 'aktif' ? 'aktif' : '') + '">' + ikon('book') + 'Sedang dipinjam</button><button data-tab="riwayat" class="' + (tab === 'riwayat' ? 'aktif' : '') + '">' + ikon('clock') + 'Riwayat & laporan</button></div>';
      ctx.on('click', '[data-tab]', function (e, b) { st.tab = b.dataset.tab; Router.muatUlang(); });
      if (tab === 'pinjam') return halPinjamkan(ctx, h[0], h[1], h[2], kepala);
      if (tab === 'aktif') return halPinjamAktif(ctx, h[0], kepala);
      return halRiwayatPinjam(ctx, h[0], m[0][1], kepala);
    });
  }
});
function halPinjamkan(ctx, ang, buku, cfg, kepala) {
  var st = ctx.st, semua = ang.siswa.concat(ang.lain.filter(function (a) { return a.aktif; })), maks = Number(cfg.maks_pinjam) || 3;
  st.buku = st.buku || [];
  var orang = st.anggota ? semua.filter(function (a) { return a.id === st.anggota; })[0] : null;
  var langkah = function (no, judul, sub, isi) { return '<section class="kartu langkah-pinjam"><div class="lp-kepala"><span class="lp-no">' + no + '</span><div><h3>' + judul + '</h3><small>' + sub + '</small></div></div>' + isi + '</section>'; };
  ctx.el.innerHTML = kepala + '<div class="pinjam-grid"><div class="pinjam-kiri">' +
    langkah(1, 'Anggota', 'Cari siswa, guru, atau staf yang meminjam', '<div id="cari-ang-blok"><label class="cari lebar">' + ikon('search') + '<input id="cari-ang" placeholder="Ketik nama, NIS, atau NIP…" autocomplete="off"></label><div id="hasil-ang" class="hasil-cari"></div></div><div id="ang-terpilih"></div>') +
    langkah(2, 'Buku', 'Cari kode atau judul, lalu klik untuk menambahkan', '<label class="cari lebar">' + ikon('search') + '<input id="cari-buku" placeholder="Ketik kode atau judul buku…" autocomplete="off"></label><div id="hasil-buku" class="hasil-cari"></div><div id="buku-terpilih"></div>') +
    '</div><aside class="kartu ringkas-pinjam lekat-atas" id="ringkas-pinjam"></aside></div>';
  var tglKembali = function () { var n = Math.max(1, Math.min(60, Number(st.lama || cfg.lama_pinjam) || 7)), d = new Date(); d.setDate(d.getDate() + n); return d; };
  var iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var gambarRingkas = function () {
    var bk = st.buku.map(function (id) { return buku.filter(function (b) { return b.id === id; })[0]; }).filter(Boolean), sedang = orang ? Number(orang.pinjam || 0) : 0, lewat = orang && sedang + bk.length > maks;
    $('#cari-ang-blok', ctx.el).hidden = !!orang;
    $('#ang-terpilih', ctx.el).innerHTML = orang ? '<div class="anggota-terpilih"><div class="avatar">' + esc(orang.nama.charAt(0)) + '</div><div class="at-isi"><b>' + esc(orang.nama) + '</b><small>' + esc(orang.ket) + ' · ' + esc(orang.no || '-') + '</small>' +
      (sedang ? UI.lencana('Sedang meminjam ' + sedang + ' buku', 'oranye') : UI.lencana('Tidak ada pinjaman aktif', 'hijau')) + '</div><button class="btn sekunder kecil" data-lepas-ang>' + ikon('swap') + 'Ganti</button></div>' : '';
    $('#buku-terpilih', ctx.el).innerHTML = bk.length ? '<div class="daftar-buku-pinjam">' + bk.map(function (b, i) {
      return '<div class="buku-pinjam"><span class="bp-no">' + (i + 1) + '</span><div class="bp-isi"><b>' + esc(b.judul) + '</b><small>' + esc(b.kode) + (b.pengarang ? ' · ' + esc(b.pengarang) : '') + ' · sisa ' + b.tersedia + '</small></div><button class="btn-ikon" data-lepas-buku="' + b.id + '" aria-label="Buang">' + ikon('x') + '</button></div>';
    }).join('') + '</div>' : '<div class="kosong-mini">' + ikon('book') + '<span>Belum ada buku dipilih.</span></div>';
    var baris = function (l, v) { return '<div class="rp-baris"><span>' + l + '</span><b>' + v + '</b></div>'; };
    $('#ringkas-pinjam', ctx.el).innerHTML = '<div class="kartu-kepala"><h3>Ringkasan</h3></div>' +
      baris('Anggota', orang ? esc(orang.nama) : '<i class="redup">belum dipilih</i>') +
      baris('Jumlah buku', bk.length + ' <small class="redup">/ maks. ' + maks + '</small>') +
      baris('Tanggal pinjam', esc(Fmt.tglPendek(iso(new Date())))) +
      '<label class="rp-baris rp-lama"><span>Lama pinjam</span><span class="rp-input"><input type="number" id="lama" min="1" max="60" value="' + esc(String(st.lama || cfg.lama_pinjam)) + '"> hari</span></label>' +
      baris('Jatuh tempo', '<span id="rp-tempo">' + esc(Fmt.tglPendek(iso(tglKembali()))) + '</span>') +
      (lewat ? '<div class="pita-peringatan dalam">' + ikon('info') + '<span>Melebihi batas ' + maks + ' buku per anggota (sedang meminjam ' + sedang + ').</span></div>' : '') +
      '<button class="btn utama penuh besar" data-pinjamkan' + (orang && bk.length ? '' : ' disabled') + '>' + ikon('check') + (bk.length ? 'Pinjamkan ' + bk.length + ' buku' : 'Pinjamkan') + '</button>';
  };
  gambarRingkas();
  var pasangCari = function (inp, kotak, sumber, teks, baris) {
    $(inp, ctx.el).addEventListener('input', function (e) {
      var q = e.target.value.trim().toLowerCase();
      $(kotak, ctx.el).innerHTML = q.length < 2 ? '' : (function () { var r = sumber().filter(function (x) { return cocok(teks(x), q); }).slice(0, 8); return r.length ? r.map(baris).join('') : '<p class="redup kecil">Tidak ditemukan.</p>'; })();
    });
    $(inp, ctx.el).addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = $(kotak + ' button:not([disabled])', ctx.el); if (b) b.click(); } });
  };
  pasangCari('#cari-ang', '#hasil-ang', function () { return semua; }, function (a) { return a.nama + ' ' + a.no; },
    function (a) { return '<button class="item-cari" data-ang="' + a.id + '"><b>' + esc(a.nama) + '</b><small>' + esc(a.ket) + ' · ' + esc(a.no || '-') + (a.pinjam ? ' · pinjam ' + a.pinjam : '') + '</small></button>'; });
  pasangCari('#cari-buku', '#hasil-buku', function () { return buku.filter(function (b) { return st.buku.indexOf(b.id) < 0; }); }, function (b) { return b.kode + ' ' + b.judul + ' ' + b.pengarang; },
    function (b) { return '<button class="item-cari" data-buku="' + b.id + '"' + (b.tersedia ? '' : ' disabled') + '><b>' + esc(b.judul) + '</b><small>' + esc(b.kode) + ' · ' + (b.tersedia ? 'tersedia ' + b.tersedia : 'habis') + '</small></button>'; });
  setTimeout(function () { var i = $(orang ? '#cari-buku' : '#cari-ang', ctx.el); if (i) i.focus(); }, 0);
  ctx.on('click', '[data-ang]', function (e, b) { st.anggota = b.dataset.ang; orang = semua.filter(function (a) { return a.id === st.anggota; })[0]; $('#hasil-ang', ctx.el).innerHTML = ''; $('#cari-ang', ctx.el).value = ''; gambarRingkas(); $('#cari-buku', ctx.el).focus(); });
  ctx.on('click', '[data-lepas-ang]', function () { st.anggota = ''; orang = null; gambarRingkas(); $('#cari-ang', ctx.el).focus(); });
  ctx.on('click', '[data-buku]', function (e, b) { if (st.buku.indexOf(b.dataset.buku) < 0) st.buku.push(b.dataset.buku); $('#hasil-buku', ctx.el).innerHTML = ''; $('#cari-buku', ctx.el).value = ''; gambarRingkas(); $('#cari-buku', ctx.el).focus(); });
  ctx.on('click', '[data-lepas-buku]', function (e, b) { st.buku = st.buku.filter(function (x) { return x !== b.dataset.lepasBuku; }); gambarRingkas(); });
  ctx.on('input', '#lama', function (e, i) { st.lama = i.value; var t = $('#rp-tempo', ctx.el); if (t) t.textContent = Fmt.tglPendek(iso(tglKembali())); });
  ctx.on('click', '[data-pinjamkan]', function (e, b) {
    b.disabled = true; b.classList.add('memuat');
    simpanLalu('pinjam.buat', { anggota_tipe: orang.tipe, anggota_id: orang.id, buku_ids: st.buku, lama: st.lama || cfg.lama_pinjam }, 'sirkulasi', [['pinjam.list', { status: 'aktif' }]])
      .then(function (r) { UI.toast(orang.nama + ' meminjam ' + r.jumlah + ' buku, kembali ' + Fmt.tgl(r.jatuh_tempo) + '.'); st.anggota = ''; st.buku = []; Router.muatUlang(); },
        function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
  });
}
function halPinjamAktif(ctx, rows, kepala) {
  var st = ctx.st; st.pilihK = st.pilihK || {};
  var q = (st.qa || '').toLowerCase(), telat = rows.filter(function (p) { return p.status === 'Terlambat'; });
  ctx.el.innerHTML = kepala + '<div class="bilah-alat"><div class="kiri"><label class="cari">' + ikon('search') + '<input id="qa" placeholder="Cari anggota / judul" value="' + esc(st.qa || '') + '"></label><span class="redup">' + rows.length + ' dipinjam · ' + telat.length + ' terlambat</span></div>' +
    '<div class="kanan"><button class="btn sekunder" data-cetak-telat>' + ikon('print') + 'Cetak daftar terlambat</button><button class="btn utama" data-kembali>' + ikon('check') + 'Kembalikan (<span id="jml-k">0</span>)</button></div></div><div class="kartu" id="tabel-aktif"></div>';
  var gambar = function () {
    var list = rows.filter(function (p) { return cocok(p.anggota_nama + ' ' + p.buku_judul, q); });
    $('#tabel-aktif', ctx.el).innerHTML = tabel([{ judul: '' }, { judul: 'Anggota' }, { judul: 'Buku' }, { judul: 'Dipinjam' }, { judul: 'Jatuh tempo' }, { judul: 'Status' }, { judul: 'Denda', kelas: 'angka' }, { judul: '', kelas: 'aksi' }],
      list.map(function (p) {
        return '<tr><td class="cek-sel"><input type="checkbox" data-cek="' + p.id + '"' + (st.pilihK[p.id] ? ' checked' : '') + '></td><td><b>' + esc(p.anggota_nama) + '</b><small class="blok">' + esc(p.anggota_tipe) + '</small></td><td>' + esc(p.buku_judul) + '</td><td class="nowrap">' + esc(Fmt.tglPendek(p.tgl_pinjam)) + '</td><td class="nowrap">' + esc(Fmt.tglPendek(p.jatuh_tempo)) + '</td><td>' + lencanaPinjam(p) + '</td><td class="angka">' + (p.denda ? Fmt.rp(p.denda) : '-') + '</td>' +
          '<td class="aksi"><button class="btn-ikon" data-perpanjang="' + p.id + '" title="Perpanjang">' + ikon('refresh') + '</button><button class="btn-ikon" data-kembali-id="' + p.id + '" title="Kembalikan">' + ikon('check') + '</button></td></tr>';
      }), 'Tidak ada buku yang sedang dipinjam');
    var th = $('thead th', ctx.el); if (th) th.innerHTML = '<input type="checkbox" data-semua>';
    hitung();
  };
  var hitung = function () { $('#jml-k', ctx.el).textContent = Object.keys(st.pilihK).filter(function (k) { return st.pilihK[k]; }).length; };
  gambar();
  var kembalikan = function (ids) {
    return simpanLalu('pinjam.kembali', { ids: ids }, 'sirkulasi').then(function (r) { st.pilihK = {}; UI.toast(r.jumlah + ' buku dikembalikan' + (r.denda ? '. Denda ' + Fmt.rp(r.denda) + '.' : '.')); Router.muatUlang(); }, UI.galat);
  };
  ctx.on('input', '#qa', function (e, i) { st.qa = i.value; q = i.value.toLowerCase(); gambar(); });
  ctx.on('change', '[data-cek]', function (e, c) { st.pilihK[c.dataset.cek] = c.checked; hitung(); });
  ctx.on('change', '[data-semua]', function (e, c) { $$('[data-cek]', ctx.el).forEach(function (x) { x.checked = c.checked; st.pilihK[x.dataset.cek] = c.checked; }); hitung(); });
  ctx.on('click', '[data-kembali]', function () { var ids = Object.keys(st.pilihK).filter(function (k) { return st.pilihK[k]; }); if (!ids.length) return UI.toast('Centang buku yang dikembalikan.', 'galat'); kembalikan(ids); });
  ctx.on('click', '[data-kembali-id]', function (e, b) { b.disabled = true; kembalikan([b.dataset.kembaliId]); });
  ctx.on('click', '[data-perpanjang]', function (e, b) { b.disabled = true; simpanLalu('pinjam.perpanjang', { id: b.dataset.perpanjang }, 'sirkulasi').then(function (r) { UI.toast('Diperpanjang sampai ' + Fmt.tgl(r.jatuh_tempo) + '.'); Router.muatUlang(); }, function (er) { b.disabled = false; UI.galat(er); }); });
  ctx.on('click', '[data-cetak-telat]', function () {
    if (!telat.length) return UI.toast('Tidak ada yang terlambat.');
    Q('config.get', {}).then(function (c) { Cetak.buka('Daftar Terlambat', LaporanPinjam.html(c.sekolah, 'DAFTAR KETERLAMBATAN PENGEMBALIAN BUKU', 'per ' + Fmt.hariIni(), telat), { mendatar: true }); }, UI.galat);
  });
}
function halRiwayatPinjam(ctx, rows, p, kepala) {
  var st = ctx.st, q = (st.qr || '').toLowerCase();
  var list = rows.filter(function (x) { return cocok(x.anggota_nama + ' ' + x.buku_judul, q); });
  ctx.el.innerHTML = kepala + '<div class="bilah-alat"><div class="kiri"><label class="fld-inline">Dari <input type="date" id="f-dari" value="' + esc(p.dari) + '"></label><label class="fld-inline">s.d. <input type="date" id="f-sampai" value="' + esc(p.sampai) + '"></label>' +
    '<label class="cari">' + ikon('search') + '<input id="qr" placeholder="Nama anggota / judul (laporan per orang)" value="' + esc(st.qr || '') + '"></label></div>' +
    '<div class="kanan"><button class="btn sekunder" data-excel>' + ikon('download') + 'Excel</button><button class="btn sekunder" data-cetak>' + ikon('print') + 'Cetak laporan</button></div></div>' +
    '<div class="grid-kpi"><div class="kartu kpi"><div class="kpi-ikon">' + ikon('swap') + '</div><div><small>Transaksi pinjam</small><b>' + list.length + '</b></div></div><div class="kartu kpi hijau"><div class="kpi-ikon">' + ikon('check') + '</div><div><small>Sudah kembali</small><b>' + list.filter(function (x) { return x.status === 'Dikembalikan'; }).length + '</b></div></div>' +
    '<div class="kartu kpi merah"><div class="kpi-ikon">' + ikon('clock') + '</div><div><small>Terlambat (aktif)</small><b>' + list.filter(function (x) { return x.status === 'Terlambat'; }).length + '</b></div></div><div class="kartu kpi oranye"><div class="kpi-ikon">' + ikon('cash') + '</div><div><small>Denda</small><b>' + Fmt.rp(list.reduce(function (a, x) { return a + x.denda; }, 0)) + '</b></div></div></div>' +
    '<div class="kartu">' + tabel([{ judul: 'Anggota' }, { judul: 'Buku' }, { judul: 'Pinjam' }, { judul: 'Jatuh tempo' }, { judul: 'Kembali' }, { judul: 'Status' }, { judul: '', kelas: 'aksi' }],
      list.slice(0, 500).map(function (x) { return '<tr><td><b>' + esc(x.anggota_nama) + '</b></td><td>' + esc(x.buku_judul) + '</td><td class="nowrap">' + esc(Fmt.tglPendek(x.tgl_pinjam)) + '</td><td class="nowrap">' + esc(Fmt.tglPendek(x.jatuh_tempo)) + '</td><td class="nowrap">' + esc(x.tgl_kembali ? Fmt.tglPendek(x.tgl_kembali) : '-') + '</td><td>' + lencanaPinjam(x) + '</td><td class="aksi"><button class="btn-ikon bahaya" data-hapus="' + x.id + '" title="Hapus catatan (salah input)">' + ikon('trash') + '</button></td></tr>'; }),
      'Tidak ada peminjaman pada rentang ini') + '</div>';
  var ganti = function () { st.dari = $('#f-dari', ctx.el).value; st.sampai = $('#f-sampai', ctx.el).value; Router.muatUlang(); };
  ctx.on('change', '#f-dari', ganti); ctx.on('change', '#f-sampai', ganti);
  ctx.on('input', '#qr', debounce(function () { st.qr = $('#qr', ctx.el).value; Router.muatUlang(); }, 250));
  ctx.on('click', '[data-hapus]', function (e, b) {
    UI.konfirmasi('Hapus catatan', 'Hapus catatan peminjaman ini? Gunakan hanya untuk data salah input.', 'Hapus', true).then(function (ya) { if (ya) simpanLalu('pinjam.hapus', { id: b.dataset.hapus }, 'sirkulasi').then(function () { UI.toast('Catatan dihapus.'); Router.muatUlang(); }, UI.galat); });
  });
  ctx.on('click', '[data-excel]', function () {
    Lib.unduhExcel('Peminjaman Buku.xlsx', [{ nama: 'Peminjaman', baris: list.map(function (x) { return { Anggota: x.anggota_nama, Jenis: x.anggota_tipe, Buku: x.buku_judul, Pinjam: x.tgl_pinjam, 'Jatuh tempo': x.jatuh_tempo, Kembali: x.tgl_kembali, Status: x.status, Denda: x.denda }; }) }]).catch(UI.galat);
  });
  ctx.on('click', '[data-cetak]', function () {
    Q('config.get', {}).then(function (c) { Cetak.buka('Laporan Peminjaman', LaporanPinjam.html(c.sekolah, 'LAPORAN PEMINJAMAN BUKU', (st.qr ? 'Anggota/judul: "' + st.qr + '" · ' : '') + Fmt.tgl(p.dari) + ' s.d. ' + (p.sampai ? Fmt.tgl(p.sampai) : 'sekarang'), list), { mendatar: true }); }, UI.galat);
  });
}
