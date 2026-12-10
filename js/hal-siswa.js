/* ==========================================================================
   AKSARA — Halaman Tahap 2 (Kesiswaan): Buku Induk Siswa, Nilai & Absensi,
   Mutasi Siswa, Cetak Laporan (Lembar Induk, DUP, 8355, Pelengkap, Buku Mutasi).
   ========================================================================== */
aksiBaca('siswa.list siswa.get nilai.rombel mutasi.list laporan.induk');

var STATUS_SISWA = [['aktif', 'Aktif'], ['pindah', 'Pindah'], ['keluar', 'Keluar'], ['lulus', 'Lulus']];
var AGAMA = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Khonghucu'];
function petaRombel() { var m = {}; (Sesi.boot.rombel || []).forEach(function (r) { m[r.id] = r; }); return m; }
function rombelAwal() { var b = Sesi.boot; return b.me.peran === 'walikelas' ? b.me.rombel_id : ((b.rombel || [])[0] || {}).id || ''; }
function waliKelas() { return Sesi.boot.me.peran === 'walikelas'; }
function bolehOperator() { var p = Sesi.boot.me.peran; return p === 'admin' || p === 'operator'; }
function ttl(s) { return (s.tempat_lahir || '-') + ', ' + (s.tgl_lahir ? Fmt.tgl(s.tgl_lahir) : '-'); }
function predikat(n) { if (n === '' || n === null || n === undefined || isNaN(n)) return '-'; n = Number(n); return n >= 90 ? 'A' : n >= 80 ? 'B' : n >= 70 ? 'C' : n >= 60 ? 'D' : 'E'; }
function rata(nilai, mapel) { var a = mapel.map(function (m) { return nilai && nilai[m]; }).filter(function (v) { return v !== undefined && v !== '' && !isNaN(v); }); return a.length ? Math.round(a.reduce(function (x, y) { return x + Number(y); }, 0) / a.length * 100) / 100 : ''; }

/* Normalisasi baris Excel: header bebas → kunci AKSARA, tanggal Excel → yyyy-mm-dd */
var ALIAS_KOLOM = { nama_lengkap: 'nama', nama_siswa: 'nama', 'l/p': 'jk', jenis_kelamin: 'jk', kelas: 'rombel', rombongan_belajar: 'rombel', tanggal_lahir: 'tgl_lahir',
  tgl_lahir: 'tgl_lahir', tanggal_masuk: 'tgl_masuk', no_hp_ortu: 'hp_ortu', hp_orang_tua: 'hp_ortu', telepon_ortu: 'hp_ortu', pekerjaan_ayah: 'kerja_ayah', pekerjaan_ibu: 'kerja_ibu',
  pekerjaan_wali: 'kerja_wali', golongan_darah: 'gol_darah', anak_ke: 'anak_ke', saudara_kandung: 'sdr_kandung', saudara_tiri: 'sdr_tiri', saudara_angkat: 'sdr_angkat',
  bertempat_tinggal: 'tinggal_dengan', jarak_sekolah: 'jarak', asal_sekolah: 'asal_sekolah', sakit: 'sakit', izin: 'izin', alpa: 'alpha', tanpa_keterangan: 'alpha' };
function normBaris(baris) {
  return baris.map(function (x) {
    var o = {};
    Object.keys(x).forEach(function (k) {
      var kk = k.trim().toLowerCase().replace(/[.\s]+/g, '_').replace(/_+$/, ''), v = x[k];
      if (v instanceof Date) v = v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
      o[ALIAS_KOLOM[kk] || kk] = v === null || v === undefined ? '' : String(v).trim();
      o['__' + k.trim()] = o[ALIAS_KOLOM[kk] || kk];       // simpan juga header asli (untuk kolom mapel)
    });
    return o;
  });
}

/* ========================================================================
   BUKU INDUK SISWA
   ======================================================================== */
var FIELD_SISWA = function () {
  var rb = (Sesi.boot.rombel || []).map(function (r) { return [r.id, r.nama]; });
  return [
    { judul: 'Identitas peserta didik' },
    { k: 'nama', label: 'Nama lengkap (sesuai akta)', wajib: true, lebar: 'setengah' }, { k: 'jk', label: 'Jenis kelamin', tipe: 'select', opsi: [['L', 'Laki-laki'], ['P', 'Perempuan']], wajib: true, lebar: 'sepertiga' },
    { k: 'nis', label: 'NIS', lebar: 'sepertiga' }, { k: 'nisn', label: 'NISN', lebar: 'sepertiga', placeholder: '10 digit' }, { k: 'nik', label: 'NIK', lebar: 'sepertiga' },
    { k: 'rombel_id', label: 'Rombel', tipe: 'select', opsi: rb, wajib: true, lebar: 'sepertiga' }, { k: 'status', label: 'Status', tipe: 'select', opsi: STATUS_SISWA, lebar: 'sepertiga' },
    { k: 'tgl_masuk', label: 'Tanggal diterima', tipe: 'date', lebar: 'sepertiga' },
    { k: 'tempat_lahir', label: 'Tempat lahir', lebar: 'setengah' }, { k: 'tgl_lahir', label: 'Tanggal lahir', tipe: 'date', lebar: 'setengah' },
    { k: 'agama', label: 'Agama', tipe: 'select', opsi: AGAMA, kosong: '—', lebar: 'sepertiga' }, { k: 'kewarganegaraan', label: 'Kewarganegaraan', lebar: 'sepertiga', placeholder: 'WNI' },
    { k: 'bahasa', label: 'Bahasa sehari-hari', lebar: 'sepertiga' },
    { k: 'anak_ke', label: 'Anak ke-', tipe: 'number', lebar: 'sepertiga' }, { k: 'sdr_kandung', label: 'Saudara kandung', tipe: 'number', lebar: 'sepertiga' },
    { k: 'sdr_tiri', label: 'Saudara tiri', tipe: 'number', lebar: 'sepertiga' }, { k: 'sdr_angkat', label: 'Saudara angkat', tipe: 'number', lebar: 'sepertiga' },
    { k: 'gol_darah', label: 'Golongan darah', tipe: 'select', opsi: ['A', 'B', 'AB', 'O'], kosong: '—', lebar: 'sepertiga' },
    { k: 'tinggal_dengan', label: 'Bertempat tinggal pada', lebar: 'sepertiga', placeholder: 'Orang tua' },
    { k: 'status_keluarga', label: 'Status dalam keluarga', lebar: 'sepertiga', placeholder: 'Anak kandung' }, { k: 'telp_rumah', label: 'Telepon rumah', lebar: 'sepertiga' },
    { k: 'kelas_diterima', label: 'Diterima di kelas', lebar: 'sepertiga', placeholder: 'X' },
    { k: 'jarak', label: 'Jarak ke sekolah', lebar: 'setengah', placeholder: 'mis. 2 km' }, { k: 'asal_sekolah', label: 'Asal sekolah (SMP/MTs)', lebar: 'setengah' },
    { k: 'alamat', label: 'Alamat tempat tinggal', tipe: 'textarea', baris: 2 },
    { judul: 'Orang tua / wali' },
    { k: 'nama_ayah', label: 'Nama ayah', lebar: 'setengah' }, { k: 'kerja_ayah', label: 'Pekerjaan ayah', lebar: 'setengah' },
    { k: 'nama_ibu', label: 'Nama ibu', lebar: 'setengah' }, { k: 'kerja_ibu', label: 'Pekerjaan ibu', lebar: 'setengah' },
    { k: 'alamat_ortu', label: 'Alamat orang tua', lebar: 'setengah' }, { k: 'telp_ortu', label: 'Telepon rumah orang tua', lebar: 'setengah' },
    { k: 'nama_wali', label: 'Nama wali', lebar: 'setengah' }, { k: 'kerja_wali', label: 'Pekerjaan wali', lebar: 'setengah' },
    { k: 'alamat_wali', label: 'Alamat wali', lebar: 'setengah' }, { k: 'telp_wali', label: 'Telepon rumah wali', lebar: 'setengah' },
    { k: 'hp_ortu', label: 'No. HP/WA orang tua', lebar: 'setengah', bantuan: 'Dipakai untuk pengingat SPP lewat WhatsApp.' },
    { judul: 'Tinggi, berat & kesehatan' },
    { k: 'tinggi_ganjil', label: 'Tinggi smt ganjil (cm)', tipe: 'number', lebar: 'sepertiga' }, { k: 'tinggi_genap', label: 'Tinggi smt genap (cm)', tipe: 'number', lebar: 'sepertiga' },
    { k: 'kes_tahun', label: 'Tahun pelajaran', lebar: 'sepertiga', placeholder: Sesi.boot.ta.aktif },
    { k: 'berat_ganjil', label: 'Berat smt ganjil (kg)', tipe: 'number', lebar: 'sepertiga' }, { k: 'berat_genap', label: 'Berat smt genap (kg)', tipe: 'number', lebar: 'sepertiga' },
    { k: 'pendengaran', label: 'Pendengaran', lebar: 'sepertiga', placeholder: 'Baik' }, { k: 'penglihatan', label: 'Penglihatan', lebar: 'sepertiga', placeholder: 'Baik' },
    { k: 'gigi', label: 'Gigi', lebar: 'sepertiga', placeholder: 'Baik' },
    { k: 'catatan', label: 'Catatan', tipe: 'textarea', baris: 2 }
  ];
};
var KOLOM_TEMPLATE_SISWA = ['nis', 'nisn', 'nik', 'nama', 'jk', 'rombel', 'tgl_masuk', 'tempat_lahir', 'tgl_lahir', 'agama', 'kewarganegaraan', 'anak_ke', 'sdr_kandung', 'sdr_tiri', 'sdr_angkat',
  'bahasa', 'gol_darah', 'tinggal_dengan', 'jarak', 'alamat', 'nama_ayah', 'kerja_ayah', 'nama_ibu', 'kerja_ibu', 'nama_wali', 'kerja_wali', 'hp_ortu', 'asal_sekolah',
  'tinggi_ganjil', 'tinggi_genap', 'berat_ganjil', 'berat_genap', 'pendengaran', 'penglihatan', 'gigi',
  'status_keluarga', 'telp_rumah', 'kelas_diterima', 'alamat_ortu', 'telp_ortu', 'alamat_wali', 'telp_wali'];

/* Impor Buku Induk: template AKSARA atau Daftar Peserta Didik Dapodik apa adanya */
var PETUNJUK_SISWA = {
  nis: [0, 'Nomor induk sekolah (NIPD). Tulis sebagai teks agar angka 0 di depan tidak hilang.'], nisn: [1, 'NISN 10 digit. Dipakai sebagai kunci: impor ulang memperbarui siswa yang sama, tidak menggandakan.'],
  nik: [0, 'NIK 16 digit (teks).'], nama: [1, 'Nama lengkap siswa.'], jk: [1, 'L atau P.'],
  rombel: [1, 'Nama rombel, misalnya X-E1 atau XI-F3. Rombel yang belum ada dibuat otomatis bila diawali X/XI/XII.'],
  tgl_masuk: [0, 'Tanggal diterima di sekolah ini, format 2025-07-14 atau 14/07/2025.'], tempat_lahir: [0, 'Kota/desa kelahiran.'],
  tgl_lahir: [0, 'Format 2009-05-21 atau 21/05/2009.'], agama: [0, 'Islam, Kristen, Katolik, Hindu, Buddha, atau Khonghucu ("Katholik" otomatis menjadi Katolik).'],
  kewarganegaraan: [0, 'WNI atau WNA.'], anak_ke: [0, 'Angka.'], sdr_kandung: [0, 'Jumlah saudara kandung.'], sdr_tiri: [0, 'Jumlah saudara tiri.'], sdr_angkat: [0, 'Jumlah saudara angkat.'],
  bahasa: [0, 'Bahasa sehari-hari di rumah.'], gol_darah: [0, 'A, B, AB, atau O.'], tinggal_dengan: [0, 'Orang tua, wali, asrama, kos, dll.'], jarak: [0, 'Jarak rumah ke sekolah, misalnya 2 km.'],
  alamat: [0, 'Alamat lengkap.'], nama_ayah: [0, ''], kerja_ayah: [0, 'Pekerjaan ayah.'], nama_ibu: [0, ''], kerja_ibu: [0, 'Pekerjaan ibu.'], nama_wali: [0, 'Isi bila tinggal bersama wali.'], kerja_wali: [0, ''],
  hp_ortu: [0, 'Nomor WA orang tua (08…), dipakai untuk pengingat tunggakan.'], asal_sekolah: [0, 'Nama SMP/MTs asal.'],
  tinggi_ganjil: [0, 'Tinggi badan (cm) semester ganjil.'], tinggi_genap: [0, ''], berat_ganjil: [0, 'Berat badan (kg) semester ganjil.'], berat_genap: [0, ''],
  pendengaran: [0, 'Catatan kesehatan.'], penglihatan: [0, ''], gigi: [0, ''],
  status_keluarga: [0, 'Anak kandung, anak tiri, anak angkat, dll. (dicetak di Pelengkap Rapor).'], telp_rumah: [0, 'Telepon rumah siswa (teks).'], kelas_diterima: [0, 'Kelas saat diterima di sekolah ini, misalnya X.'],
  alamat_ortu: [0, 'Alamat orang tua bila berbeda dengan alamat siswa.'], telp_ortu: [0, 'Telepon rumah orang tua.'], alamat_wali: [0, 'Alamat wali.'], telp_wali: [0, 'Telepon rumah wali.']
};
var CONTOH_SISWA = [
  { nis: '2526001', nisn: '0091234567', nik: '5306180101090001', nama: 'Yosef Boli Kewa', jk: 'L', rombel: 'X-E1', tgl_masuk: '2025-07-14', tempat_lahir: 'Waiwerang', tgl_lahir: '2009-01-01', agama: 'Katolik', kewarganegaraan: 'WNI', anak_ke: '2', sdr_kandung: '3', tinggal_dengan: 'Orang tua', jarak: '2 km', alamat: 'Desa Kenotan, Kec. Adonara Tengah', nama_ayah: 'Petrus Kewa', kerja_ayah: 'Petani', nama_ibu: 'Maria Ina', kerja_ibu: 'Petani', hp_ortu: '081234567890', asal_sekolah: 'SMP Negeri 1 Adonara Tengah' },
  { nis: '2526002', nisn: '0097654321', nama: 'Siti Aminah', jk: 'P', rombel: 'X-E2', tgl_lahir: '21/05/2009', agama: 'Islam', hp_ortu: '085212345678' }
];
function imporSiswa(rm) {
  return Impor.buka({
    judul: 'Impor Buku Induk Siswa',
    ket: 'Template berisi ' + KOLOM_TEMPLATE_SISWA.length + ' kolom biodata. Kolom wajib: nisn, nama, jk, rombel.',
    unduhTemplat: function () { return Impor.templat('Template Siswa AKSARA.xlsx', 'Siswa', KOLOM_TEMPLATE_SISWA, PETUNJUK_SISWA, CONTOH_SISWA); },
    olah: function (aoa) {
      var d = CC.bacaDapodik(aoa), baris, sumber, awal;
      if (d) { sumber = 'Daftar Peserta Didik Dapodik' + (d.sekolah ? ' · ' + d.sekolah : ''); baris = d.baris; awal = 0; }
      else {
        var o = Impor.keObjek(aoa); sumber = 'Template AKSARA'; awal = o.barisAwal;
        baris = normBaris(o.baris).map(function (x) { var y = {}; Object.keys(x).forEach(function (k) { if (k.indexOf('__') !== 0) y[k] = x[k]; }); return y; });
        if (!baris.length || baris[0].nama === undefined) throw new Error('Kolom "nama" tidak ditemukan. Gunakan template dari tombol Unduh template Excel, atau berkas Daftar Peserta Didik dari Dapodik.');
        baris = baris.filter(function (b) { return b.nama; });
      }
      var ada = {}; Object.keys(rm).forEach(function (id) { ada[CC.rombelBaku(rm[id].nama)] = 1; });
      var rombel = CC.rombelDariSiswa(baris), baru = rombel.filter(function (r) { return !ada[r.nama]; });
      var tanpaJk = baris.filter(function (b) { var j = String(b.jk || '').toUpperCase().charAt(0); return j !== 'L' && j !== 'P'; }).length;
      var tanpaRombel = baris.filter(function (b) { return !CC.rombelBaku(b.rombel || b.kelas); }).length;
      var tanpaNisn = baris.filter(function (b) { return !b.nisn; }).length;
      var L = baris.filter(function (b) { return String(b.jk).toUpperCase().charAt(0) === 'L'; }).length;
      var html = '<div class="ringkas-impor"><span class="lencana biru">' + esc(sumber) + '</span><b>' + Fmt.angka(baris.length) + ' siswa</b><span class="redup">' + L + ' L · ' + (baris.length - L) + ' P · ' + rombel.length + ' rombel</span></div>' +
        tabel([{ judul: 'Rombel' }, { judul: 'Tingkat' }, { judul: 'L', kelas: 'angka' }, { judul: 'P', kelas: 'angka' }, { judul: 'Jumlah', kelas: 'angka' }, { judul: 'Status' }], rombel.map(function (r) {
          return '<tr><td><b>' + esc(r.nama) + '</b></td><td>' + esc(r.tingkat || '?') + '</td><td class="angka">' + r.l + '</td><td class="angka">' + r.p + '</td><td class="angka">' + r.jumlah + '</td><td>' +
            (ada[r.nama] ? UI.lencana('Sudah ada', 'abu') : r.tingkat ? UI.lencana('Dibuat otomatis', 'hijau') : UI.lencana('Tingkat tidak dikenali', 'merah')) + '</td></tr>';
        })) +
        (baru.length ? '<label class="cek-baris"><input type="checkbox" id="buat-rombel" checked> Buat ' + baru.length + ' rombel yang belum ada (' + esc(baru.map(function (r) { return r.nama; }).join(', ')) + ')</label>' : '') +
        (tanpaJk || tanpaRombel || tanpaNisn ? '<div class="pita-peringatan dalam">' + ikon('info') + '<span>' + [tanpaJk && tanpaJk + ' baris tanpa L/P (akan dilewati)', tanpaRombel && tanpaRombel + ' baris tanpa rombel', tanpaNisn && tanpaNisn + ' baris tanpa NISN (dicocokkan lewat NIS)'].filter(Boolean).join(' · ') + '</span></div>' : '') +
        '<p class="teks kecil">Siswa yang NISN/NIS-nya sudah ada di AKSARA akan <b>diperbarui</b>, tidak digandakan. Kolom yang kosong di berkas tidak menghapus isian lama. Aman diimpor ulang.</p>';
      return { html: html, jumlah: baris.length, kirim: function (el) {
        var cb = $('#buat-rombel', el);
        return simpanLalu('siswa.impor', { baris: baris, buatRombel: cb ? cb.checked : true, sumber: d ? 'dapodik' : 'templat', barisAwal: awal }, 'siswa', [['rombel.list', {}], ['auth.boot', {}]]).then(function (r) {
          return segarkanBoot().then(function () {
            if (r.lewati.length) UI.modal({ judul: r.lewati.length + ' baris dilewati', isi: '<ul>' + r.lewati.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>', tombol: [{ teks: 'Tutup', kelas: 'utama' }] });
            return 'Impor selesai: ' + r.tambah + ' siswa baru, ' + r.ubah + ' diperbarui' + (r.rombelBaru && r.rombelBaru.length ? ', ' + r.rombelBaru.length + ' rombel dibuat.' : '.');
          });
        });
      } };
    }
  });
}

Router.daftar('siswa', {
  judul: 'Buku Induk Siswa', kerangka: 'tabel',
  muat: function (st) { return [['siswa.list', { rombel_id: waliKelas() ? '' : (st.rombel || ''), status: st.status || 'aktif' }]]; },
  render: function (ctx) {
    var st = ctx.st, q = this.muat(st)[0];
    return Q(q[0], q[1]).then(function (list) {
      if (ctx.basi()) return;
      var rm = petaRombel(), op = bolehOperator(), wk = waliKelas();
      var L = list.filter(function (s) { return s.jk === 'L'; }).length;
      ctx.el.innerHTML =
        '<div class="bilah-alat"><div class="kiri">' +
        (wk ? '<span class="lencana teal">Rombel ' + esc((rm[Sesi.boot.me.rombel_id] || {}).nama || '-') + '</span>' :
          '<select id="f-rombel" class="pilih-kecil"><option value="">Semua rombel</option>' + (Sesi.boot.rombel || []).map(function (r) { return '<option value="' + r.id + '"' + (r.id === st.rombel ? ' selected' : '') + '>' + esc(r.nama) + '</option>'; }).join('') + '</select>') +
        '<div class="tab-pil">' + STATUS_SISWA.concat([['semua', 'Semua']]).map(function (s) { return '<button data-status="' + s[0] + '" class="' + ((st.status || 'aktif') === s[0] ? 'aktif' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>' +
        '<div class="cari">' + ikon('search') + '<input id="cari-siswa" placeholder="Cari nama, NIS, NISN" value="' + esc(st.q || '') + '"></div></div>' +
        '<div class="kanan">' + (op ? '<button class="btn sekunder" data-naik>' + ikon('swap') + 'Naik kelas / lulus</button><button class="btn sekunder" data-impor>' + ikon('upload') + 'Impor</button>' : '') +
        '<button class="btn sekunder" data-ekspor>' + ikon('download') + 'Ekspor</button>' + (op ? '<button class="btn utama" data-tambah>' + ikon('plus') + 'Tambah siswa</button>' : '') + '</div></div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3><span id="jml-tampil">' + list.length + '</span> siswa · ' + L + ' L · ' + (list.length - L) + ' P</h3>' +
        (op ? '<span class="redup kecil" id="jml-pilih"></span>' : '') + '</div>' +
        tabel([op ? { html: '<input type="checkbox" id="pilih-semua" title="Pilih semua siswa yang tampil" aria-label="Pilih semua">', kelas: 'cek-sel' } : null, { judul: 'No' }, { judul: 'NIS / NISN' }, { judul: 'Nama' }, { judul: 'L/P' }, { judul: 'Rombel' }, { judul: 'Tempat, tgl lahir' }, { judul: 'Agama' }, { judul: 'Orang tua' }, { judul: '', kelas: 'aksi' }].filter(Boolean),
          list.map(function (s, i) {
            return '<tr data-id="' + s.id + '" data-cari="' + esc((s.nama + ' ' + s.nis + ' ' + s.nisn).toLowerCase()) + '">' + (op ? '<td class="cek-sel"><input type="checkbox" data-pilih="' + s.id + '"></td>' : '') +
              '<td class="redup no">' + (i + 1) + '</td><td class="nowrap">' + esc(s.nis || '-') + '<small class="blok">' + esc(s.nisn || '') + '</small></td><td><a class="tautan-nama" data-buka="' + s.id + '">' + esc(s.nama) + '</a>' +
              (s.status && s.status !== 'aktif' ? ' ' + UI.lencana(s.status, s.status === 'lulus' ? 'hijau' : 'abu') : '') + '</td><td>' + esc(s.jk) + '</td><td class="nowrap">' + esc((rm[s.rombel_id] || {}).nama || '-') + '</td>' +
              '<td>' + esc(ttl(s)) + '</td><td>' + esc(s.agama || '-') + '</td><td>' + esc(s.nama_ayah || s.nama_ibu || s.nama_wali || '-') + '</td>' +
              '<td class="aksi"><button class="btn-ikon" data-buka="' + s.id + '" title="Ubah biodata">' + ikon('edit') + '</button><button class="btn-ikon" data-induk="' + s.id + '" title="Cetak lembar induk">' + ikon('print') + '</button>' +
              (op ? '<button class="btn-ikon bahaya" data-hapus="' + s.id + '" title="Hapus">' + ikon('trash') + '</button>' : '') + '</td></tr>';
          }), list.length ? '' : 'Belum ada siswa dengan filter ini') + '</div>';
      var cari = function (id) { return list.filter(function (s) { return s.id === id; })[0]; };
      var saring = function () {
        var qq = (st.q || '').toLowerCase(), n = 0;
        $$('tr[data-cari]', ctx.el).forEach(function (tr) { var tampil = !qq || tr.dataset.cari.indexOf(qq) >= 0; tr.hidden = !tampil; if (tampil) { n++; $('.no', tr).textContent = n; } });
        var j = $('#jml-tampil', ctx.el); if (j) j.textContent = n;
        if (typeof hitungPilih === 'function') hitungPilih();
      };
      var pilihan = function () { return $$('[data-pilih]:checked', ctx.el).map(function (c) { return c.dataset.pilih; }); };
      saring();
      ctx.on('change', '#f-rombel', function (e, s) { st.rombel = s.value; Router.muatUlang(); });
      ctx.on('click', '[data-status]', function (e, b) { st.status = b.dataset.status; Router.muatUlang(); });
      ctx.on('input', '#cari-siswa', function (e, i) { st.q = i.value; saring(); });
      /* Pilih semua: hanya baris yang sedang tampil (ikut filter pencarian) */
      var hitungPilih = function () {
        var n = pilihan().length, j = $('#jml-pilih', ctx.el), ps = $('#pilih-semua', ctx.el);
        if (j) j.innerHTML = n ? n + ' dipilih <button class="tautan kecil" data-batal-pilih>Batalkan</button>' : '';
        if (ps) {
          var tampil = $$('tr[data-cari]:not([hidden]) [data-pilih]', ctx.el), cek = tampil.filter(function (c) { return c.checked; }).length;
          ps.checked = tampil.length > 0 && cek === tampil.length; ps.indeterminate = cek > 0 && cek < tampil.length;
        }
      };
      ctx.on('change', '[data-pilih]', hitungPilih);
      ctx.on('change', '#pilih-semua', function (e, ps) {
        $$('tr[data-cari]', ctx.el).forEach(function (tr) { var c = $('[data-pilih]', tr); if (c) c.checked = tr.hidden ? false : ps.checked; });
        hitungPilih();
      });
      ctx.on('click', '[data-batal-pilih]', function () { $$('[data-pilih]', ctx.el).forEach(function (c) { c.checked = false; }); hitungPilih(); });
      /* prefetch biodata lengkap saat kursor mendekati baris → modal terbuka tanpa menunggu */
      ctx.on('mouseover', 'tr[data-id]', function (e, tr) { if (!tr.__pf) { tr.__pf = 1; Data.prefetch([['siswa.get', { id: tr.dataset.id }]], true); } });
      ctx.on('click', '[data-buka]', function (e, b) { e.preventDefault(); formSiswa(b.dataset.buka); });
      ctx.on('click', '[data-tambah]', function () { formSiswa(null, st.rombel); });
      ctx.on('click', '[data-induk]', function (e, b) { var s = cari(b.dataset.induk); cetakLembarInduk(s.rombel_id, [s.id], b); });
      ctx.on('click', '[data-hapus]', function (e, b) {
        var s = cari(b.dataset.hapus);
        UI.konfirmasi('Hapus siswa', 'Hapus <b>' + esc(s.nama) + '</b> beserta nilainya? Untuk siswa yang pindah atau lulus, sebaiknya ubah statusnya saja agar riwayat tetap ada.', 'Hapus permanen', true).then(function (ya) {
          if (ya) simpanLalu('siswa.hapus', { id: s.id }, 'siswa').then(function () { UI.toast('Siswa dihapus.'); Router.muatUlang(); }, UI.galat);
        });
      });
      ctx.on('click', '[data-naik]', function () {
        var ids = pilihan();
        if (!ids.length) return UI.toast('Centang dulu siswa yang akan dinaikkan, dipindah, atau diluluskan.', 'galat');
        UI.modal({
          judul: 'Naik kelas / pindah / lulus (' + ids.length + ' siswa)',
          isi: Form.html([{ k: 'aksi', label: 'Tindakan', tipe: 'select', opsi: [['aktif', 'Pindahkan / naikkan ke rombel'], ['lulus', 'Tandai lulus'], ['keluar', 'Tandai keluar']] },
            { k: 'rombel_id', label: 'Rombel tujuan', tipe: 'select', opsi: (Sesi.boot.rombel || []).map(function (r) { return [r.id, r.nama]; }) }]),
          saatBuka: function (el) { var a = $('[name=aksi]', el), r = $('[name=rombel_id]', el).closest('.fld'); a.onchange = function () { r.hidden = a.value !== 'aktif'; }; },
          tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Terapkan', kelas: 'utama', aksi: function (el) {
            var v = Form.baca(el);
            return simpanLalu('siswa.pindahRombel', { ids: ids, status: v.aksi, rombel_id: v.rombel_id }, 'siswa', [['rombel.list', {}]]).then(function (r) { UI.toast(r.jumlah + ' siswa diperbarui.'); Router.muatUlang(); });
          } }]
        });
      });
      ctx.on('click', '[data-ekspor]', function () {
        var semua = list.map(function (s) { var o = {}; KOLOM_TEMPLATE_SISWA.forEach(function (k) { o[k] = k === 'rombel' ? (rm[s.rombel_id] || {}).nama || '' : (s[k] || ''); }); return o; });
        UI.modal({ judul: 'Ekspor & template', isi: '<p class="teks">Ekspor daftar yang sedang tampil (' + list.length + ' siswa, kolom ringkas), atau unduh template kosong untuk impor massal. Kolom <b>rombel</b> diisi nama rombel, misalnya X-E1.</p>',
          tombol: [{ teks: 'Template kosong', kelas: 'sekunder', aksi: function () { var o = {}; KOLOM_TEMPLATE_SISWA.forEach(function (k) { o[k] = ''; }); return Lib.unduhExcel('Template Siswa AKSARA.xlsx', [{ nama: 'Siswa', baris: [o] }]).then(function () { return true; }); } },
            { teks: 'Ekspor daftar', kelas: 'utama', aksi: function () { return Lib.unduhExcel('Data Siswa AKSARA.xlsx', [{ nama: 'Siswa', baris: semua }]).then(function () { return true; }); } }] });
      });
      ctx.on('click', '[data-impor]', function () { imporSiswa(rm).then(function (ok) { if (ok) Router.muatUlang(); }); });
    });
  }
});

function formSiswa(id, rombelDefault) {
  var muat = id ? Q('siswa.get', { id: id }) : Promise.resolve({ jk: 'L', status: 'aktif', rombel_id: rombelDefault || rombelAwal(), kewarganegaraan: 'WNI', tgl_masuk: new Date().toISOString().slice(0, 10) });
  return muat.then(function (s) {
    var foto = s.foto || '';
    return UI.modal({
      judul: id ? 'Biodata ' + s.nama : 'Tambah siswa', lebar: 'lebar',
      isi: '<div class="unggah-gambar"><div class="pratinjau-gambar foto-siswa" id="prev-foto-siswa">' + (foto ? '<img src="' + esc(foto) + '" alt="">' : 'Foto<br>3×4') + '</div><div><b>Pas foto</b><small>PNG/JPG, maks 2 MB</small><div class="baris-tombol"><button class="btn sekunder kecil" type="button" data-foto>' + ikon('upload') + 'Unggah foto</button></div></div></div>' +
        Form.html(FIELD_SISWA(), s) +
        (s.nilai && s.nilai.length ? '<div class="form-judul">Riwayat nilai</div><div class="chip-daftar">' + s.nilai.map(function (n) { return '<span class="chip">TA ' + esc(n.ta) + ' smt ' + n.semester + ' · rata-rata ' + (rata(n.nilai, Object.keys(n.nilai)) || '-') + '</span>'; }).join('') + '</div>' : ''),
      saatBuka: function (el) {
        if (waliKelas()) { $$('[name=rombel_id],[name=status]', el).forEach(function (x) { x.disabled = true; }); }
        $('[data-foto]', el).onclick = function (e) {
          var b = e.currentTarget;
          Lib.pilihBerkas('image/*').then(function (f) {
            if (!f) return;
            return UI.bacaBerkasGambar(f).then(function (url) {
              b.disabled = true; b.classList.add('memuat');
              return T('berkas.unggah', { dataUrl: url, nama: 'foto-' + (s.nis || s.nama || 'siswa') }).then(function (r) { foto = r.url; $('#prev-foto-siswa', el).innerHTML = '<img src="' + esc(foto) + '" alt="">'; b.disabled = false; b.classList.remove('memuat'); });
            });
          }).catch(function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
        };
      },
      tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan biodata', kelas: 'utama', aksi: function (el) {
        var v = Form.baca(el); v.id = id || ''; v.foto = foto;
        var ekstra = [['rombel.list', {}]]; if (id) ekstra.push(['siswa.get', { id: id }]);
        return simpanLalu('siswa.simpan', v, 'siswa', ekstra).then(function () { UI.toast('Biodata tersimpan.'); if (Router.aktif === 'siswa') Router.muatUlang(); return true; });
      } }]
    });
  }, UI.galat);
}

/* ========================================================================
   NILAI & ABSENSI
   ======================================================================== */
Router.daftar('nilai', {
  judul: 'Nilai & Absensi', kerangka: 'tabel',
  muat: function (st) { return [['nilai.rombel', { rombel_id: waliKelas() ? '' : (st.rombel || rombelAwal()), ta: st.ta || Sesi.boot.ta.aktif, semester: st.sem || '1' }]]; },
  render: function (ctx) {
    var st = ctx.st, q = this.muat(st)[0];
    if (!q[1].rombel_id && !waliKelas()) { ctx.el.innerHTML = UI.kosong('Belum ada rombel', 'Tambahkan rombel di menu Rombel & Wali Kelas.', 'grid'); return; }
    return Q(q[0], q[1]).then(function (d) {
      if (ctx.basi()) return;
      var mapel = d.rombel.mapel, kotor = false;
      var singkat = function (m) { return m.length > 14 ? m.split(/[\s,]+/).filter(function (w) { return !/^(dan|budi|pekerti)$/i.test(w); }).map(function (w) { return w.charAt(0).toUpperCase(); }).join('').slice(0, 5) : m; };
      var sel = function (n, k) { var v = n && n[k]; return v === undefined || v === null ? '' : v; };
      ctx.el.innerHTML =
        '<div class="bilah-alat"><div class="kiri">' +
        (waliKelas() ? '<span class="lencana teal">Rombel ' + esc(d.rombel.nama) + '</span>' : '<select id="f-rombel" class="pilih-kecil">' + (Sesi.boot.rombel || []).map(function (r) { return '<option value="' + r.id + '"' + (r.id === d.rombel.id ? ' selected' : '') + '>' + esc(r.nama) + '</option>'; }).join('') + '</select>') +
        '<select id="f-ta" class="pilih-kecil">' + Sesi.boot.ta.daftar.map(function (t) { return '<option' + (t === d.ta ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
        '<div class="tab-pil">' + ['1', '2'].map(function (s) { return '<button data-sem="' + s + '" class="' + (d.semester === s ? 'aktif' : '') + '">Semester ' + s + (s === '1' ? ' (ganjil)' : ' (genap)') + '</button>'; }).join('') + '</div></div>' +
        '<div class="kanan"><button class="btn sekunder" data-templat>' + ikon('download') + 'Template / ekspor</button><button class="btn sekunder" data-impor>' + ikon('upload') + 'Impor Excel</button>' +
        '<button class="btn utama" data-simpan disabled>' + ikon('check') + 'Simpan nilai</button></div></div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>' + esc(d.rombel.nama) + ' · TA ' + esc(d.ta) + ' · semester ' + d.semester + '</h3><span class="redup kecil" id="status-simpan">Wali kelas: ' + esc(d.rombel.wali_nama || '-') + ' · ' + mapel.length + ' mapel. Tekan Enter untuk turun baris.</span></div>' +
        (d.siswa.length ? '<div class="tabel-wrap grid-nilai-wrap"><table class="tabel grid-nilai"><thead><tr><th class="lekat">Nama siswa</th>' + mapel.map(function (m) { return '<th title="' + esc(m) + '">' + esc(singkat(m)) + '</th>'; }).join('') +
          '<th class="pisah">Rata²</th><th title="Sakit">S</th><th title="Izin">I</th><th title="Tanpa keterangan">A</th><th>Ekstra</th>' + (d.semester === '2' ? '<th>Keputusan</th>' : '') + '</tr></thead><tbody>' +
          d.siswa.map(function (s) {
            var n = d.nilai[s.id] || {}, nv = n.nilai || {};
            return '<tr data-s="' + s.id + '"><td class="lekat"><b>' + esc(s.nama) + '</b><small class="blok">' + esc(s.nis || '') + ' · ' + s.jk + '</small></td>' +
              mapel.map(function (m, j) { return '<td><input class="in-nilai" inputmode="decimal" data-m="' + j + '" value="' + esc(sel(nv, m)) + '"></td>'; }).join('') +
              '<td class="pisah rata">' + (rata(nv, mapel) || '-') + '</td>' +
              ['sakit', 'izin', 'alpha'].map(function (k) { return '<td><input class="in-abs" inputmode="numeric" data-k="' + k + '" value="' + esc(n[k] || '') + '"></td>'; }).join('') +
              '<td><button class="btn sekunder kecil" data-ekstra="' + s.id + '">' + ((n.ekstra || []).length || '+') + '</button></td>' +
              (d.semester === '2' ? '<td><select class="in-kep" data-k="keputusan"><option value="">—</option>' + ['Naik kelas', 'Tinggal kelas', 'Lulus', 'Tidak lulus'].map(function (k) { return '<option' + (n.keputusan === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></td>' : '') + '</tr>';
          }).join('') + '</tbody></table></div>' : UI.kosong('Belum ada siswa aktif di rombel ini', 'Tambahkan siswa di Buku Induk Siswa.', 'users')) + '</div>';
      var ekstra = {}; d.siswa.forEach(function (s) { ekstra[s.id] = ((d.nilai[s.id] || {}).ekstra || []).slice(); });
      var tandai = function () { kotor = true; var b = $('[data-simpan]', ctx.el); b.disabled = false; $('#status-simpan', ctx.el).textContent = 'Ada perubahan yang belum disimpan.'; };
      var hitungRata = function (tr) { var o = {}; $$('.in-nilai', tr).forEach(function (i) { o[mapel[+i.dataset.m]] = i.value.replace(',', '.'); }); $('.rata', tr).textContent = rata(o, mapel) || '-'; };
      var kumpulkan = function () {
        return $$('tr[data-s]', ctx.el).map(function (tr) {
          var b = { siswa_id: tr.dataset.s, nilai: {}, ekstra: ekstra[tr.dataset.s] };
          $$('.in-nilai', tr).forEach(function (i) { b.nilai[mapel[+i.dataset.m]] = i.value; });
          $$('.in-abs,.in-kep', tr).forEach(function (i) { b[i.dataset.k] = i.value; });
          return b;
        });
      };
      var jikaBersih = function (lanjut, batal) {
        if (!kotor) return lanjut();
        UI.konfirmasi('Perubahan belum disimpan', 'Nilai yang baru diketik belum disimpan dan akan hilang. Tetap pindah?', 'Tetap pindah', true).then(function (ya) { if (ya) lanjut(); else if (batal) batal(); });
      };
      ctx.on('change', '#f-rombel', function (e, s) { var v = s.value; jikaBersih(function () { kotor = false; st.rombel = v; Router.muatUlang(); }, function () { s.value = d.rombel.id; }); });
      ctx.on('change', '#f-ta', function (e, s) { var v = s.value; jikaBersih(function () { kotor = false; st.ta = v; Router.muatUlang(); }, function () { s.value = d.ta; }); });
      ctx.on('click', '[data-sem]', function (e, b) { jikaBersih(function () { kotor = false; st.sem = b.dataset.sem; Router.muatUlang(); }); });
      ctx.on('input', '.in-nilai,.in-abs', function (e, i) {
        var v = i.value.replace(',', '.'), salah = i.classList.contains('in-nilai') ? (v !== '' && (isNaN(v) || v < 0 || v > 100)) : (v !== '' && (isNaN(v) || v < 0));
        i.classList.toggle('salah', salah); if (i.classList.contains('in-nilai')) hitungRata(i.closest('tr')); tandai();
      });
      ctx.on('change', '.in-kep', function () { tandai(); });
      ctx.on('keydown', '.in-nilai,.in-abs', function (e, i) {
        if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        var tr = e.key === 'ArrowUp' ? i.closest('tr').previousElementSibling : i.closest('tr').nextElementSibling;
        var sel = i.dataset.m !== undefined ? '[data-m="' + i.dataset.m + '"]' : '[data-k="' + i.dataset.k + '"]';
        var t = tr && $(sel, tr); if (t) { t.focus(); t.select(); }
      });
      ctx.on('focusin', '.in-nilai,.in-abs', function (e, i) { i.select(); });
      ctx.on('click', '[data-ekstra]', function (e, b) {
        var sid = b.dataset.ekstra, s = d.siswa.filter(function (x) { return x.id === sid; })[0], daftar = ekstra[sid].slice();
        while (daftar.length < 3) daftar.push({ nama: '', nilai: '', keterangan: '' });
        UI.modal({ judul: 'Ekstrakurikuler · ' + s.nama, lebar: 'lebar',
          isi: '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Nama kegiatan</th><th>Nilai</th><th>Keterangan</th></tr></thead><tbody>' + daftar.map(function (x, i) {
            return '<tr><td><input data-e="nama" data-i="' + i + '" value="' + esc(x.nama) + '" placeholder="mis. Pramuka"></td><td><select data-e="nilai" data-i="' + i + '"><option value=""></option>' + ['A', 'B', 'C', 'D'].map(function (p) { return '<option' + (x.nilai === p ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></td><td><input data-e="keterangan" data-i="' + i + '" value="' + esc(x.keterangan) + '"></td></tr>';
          }).join('') + '</tbody></table></div>',
          tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Pakai', kelas: 'utama', aksi: function (el) {
            var o = daftar.map(function () { return {}; }); $$('[data-e]', el).forEach(function (i) { o[+i.dataset.i][i.dataset.e] = i.value.trim(); });
            ekstra[sid] = o.filter(function (x) { return x.nama; }); b.textContent = ekstra[sid].length || '+'; tandai(); return true;
          } }] });
      });
      ctx.on('click', '[data-simpan]', function (e, b) {
        if ($('.salah', ctx.el)) return UI.toast('Ada nilai di luar 0–100 (kotak merah). Perbaiki dulu.', 'galat');
        b.disabled = true; b.classList.add('memuat');
        simpanLalu('nilai.simpan', { rombel_id: d.rombel.id, ta: d.ta, semester: d.semester, baris: kumpulkan() }, 'nilai').then(function (r) {
          kotor = false; UI.toast('Nilai ' + r.jumlah + ' siswa tersimpan.'); Router.muatUlang();
        }, function (er) { b.disabled = false; b.classList.remove('memuat'); UI.galat(er); });
      });
      ctx.on('click', '[data-templat]', function () {
        var baris = kumpulkan().map(function (b, i) {
          var s = d.siswa[i], o = { NIS: s.nis, NAMA: s.nama }; mapel.forEach(function (m) { o[m] = b.nilai[m]; }); o.SAKIT = b.sakit; o.IZIN = b.izin; o.ALPHA = b.alpha; return o;
        });
        Lib.unduhExcel('Nilai ' + d.rombel.nama + ' smt ' + d.semester + ' ' + d.ta.replace('/', '-') + '.xlsx', [{ nama: 'Nilai', baris: baris }]).catch(UI.galat);
      });
      ctx.on('click', '[data-impor]', function (e, b) {
        Lib.pilihBerkas('.xlsx,.xls,.csv').then(function (f) {
          if (!f) return;
          return Lib.bacaExcel(f).then(function (baris) {
            baris = normBaris(baris);
            var cocok = 0;
            baris.forEach(function (x) {
              var s = d.siswa.filter(function (s) { return (x.nis && String(s.nis) === x.nis) || (x.nama && s.nama === String(x.nama).toUpperCase()); })[0];
              if (!s) return;
              var tr = $('tr[data-s="' + s.id + '"]', ctx.el); cocok++;
              mapel.forEach(function (m, j) { var v = x['__' + m]; if (v !== undefined) $('[data-m="' + j + '"]', tr).value = v; });
              ['sakit', 'izin', 'alpha'].forEach(function (k) { if (x[k] !== undefined) $('[data-k="' + k + '"]', tr).value = x[k]; });
              hitungRata(tr);
            });
            if (!cocok) throw new Error('Tidak ada baris yang cocok dengan siswa rombel ini (dicocokkan lewat NIS atau NAMA).');
            tandai(); UI.toast(cocok + ' siswa terisi dari Excel. Periksa lalu klik Simpan nilai.');
          });
        }).catch(UI.galat);
      });
    });
  }
});

/* ========================================================================
   MUTASI SISWA
   ======================================================================== */
function hitungRekap(d, rombel, bulan) {          // bulan '' = seluruh TA, atau 'YYYY-MM'
  var per = {}, urut = [];
  rombel.forEach(function (r) { per[r.nama] = { kelas: r.nama, awal: { l: (d.rekapAwal[r.id] || {}).l || 0, p: (d.rekapAwal[r.id] || {}).p || 0 }, masuk: { l: 0, p: 0 }, keluar: { l: 0, p: 0 } }; urut.push(r.nama); });
  var g = function (m) { var k = m.rombel || '-'; if (!per[k]) { per[k] = { kelas: k, awal: { l: 0, p: 0 }, masuk: { l: 0, p: 0 }, keluar: { l: 0, p: 0 } }; urut.push(k); } return per[k]; };
  var jk = function (m) { return m.jk === 'P' ? 'p' : 'l'; };
  d.masuk.forEach(function (m) { var b = String(m.tanggal).slice(0, 7), x = g(m); if (bulan && b < bulan) x.awal[jk(m)]++; else if (!bulan || b === bulan) x.masuk[jk(m)]++; });
  d.keluar.forEach(function (m) { var b = String(m.tanggal).slice(0, 7), x = g(m); if (bulan && b < bulan) x.awal[jk(m)]--; else if (!bulan || b === bulan) x.keluar[jk(m)]++; });
  return urut.map(function (k) { var x = per[k]; x.akhir = { l: x.awal.l + x.masuk.l - x.keluar.l, p: x.awal.p + x.masuk.p - x.keluar.p }; return x; });
}
function sel3(o) { return '<td class="angka">' + o.l + '</td><td class="angka">' + o.p + '</td><td class="angka jml">' + (o.l + o.p) + '</td>'; }
function tabelRekap(rk, cetak) {
  var tot = { awal: { l: 0, p: 0 }, masuk: { l: 0, p: 0 }, keluar: { l: 0, p: 0 }, akhir: { l: 0, p: 0 } };
  rk.forEach(function (x) { ['awal', 'masuk', 'keluar', 'akhir'].forEach(function (k) { tot[k].l += x[k].l; tot[k].p += x[k].p; }); });
  var lp = '<th>L</th><th>P</th><th>JML</th>';
  return '<table class="' + (cetak ? '' : 'tabel rekap') + '"><thead><tr><th rowspan="2">Kelas</th><th colspan="3">Awal</th><th colspan="3">Masuk</th><th colspan="3">Keluar</th><th colspan="3">Akhir</th></tr><tr>' + lp + lp + lp + lp + '</tr></thead><tbody>' +
    rk.map(function (x) { return '<tr><td><b>' + esc(x.kelas) + '</b></td>' + sel3(x.awal) + sel3(x.masuk) + sel3(x.keluar) + sel3(x.akhir) + '</tr>'; }).join('') +
    '<tr class="total"><td><b>JUMLAH</b></td>' + sel3(tot.awal) + sel3(tot.masuk) + sel3(tot.keluar) + sel3(tot.akhir) + '</tr></tbody></table>';
}
Router.daftar('mutasi', {
  judul: 'Mutasi Siswa', kerangka: 'tabel',
  muat: function (st) { return [['mutasi.list', { ta: st.ta || Sesi.boot.ta.aktif }], ['rombel.list', {}]]; },
  render: function (ctx) {
    var st = ctx.st, m = this.muat(st);
    return Promise.all([Q(m[0][0], m[0][1]), Q(m[1][0], m[1][1])]).then(function (h) {
      if (ctx.basi()) return;
      var d = h[0], rombel = h[1], tab = st.tab || 'masuk', bulan = st.bulan || '';
      var dalam = function (x) { return !bulan || String(x.tanggal).slice(0, 7) === bulan; };
      var masuk = d.masuk.filter(dalam), keluar = d.keluar.filter(dalam), rk = hitungRekap(d, rombel, bulan);
      ctx.el.innerHTML =
        '<div class="bilah-alat"><div class="kiri"><select id="f-ta" class="pilih-kecil">' + Sesi.boot.ta.daftar.map(function (t) { return '<option' + (t === d.ta ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
        '<input type="month" id="f-bulan" class="pilih-kecil" value="' + esc(bulan) + '" title="Kosongkan untuk seluruh tahun ajaran">' +
        '<div class="tab-pil"><button data-tab="masuk" class="' + (tab === 'masuk' ? 'aktif' : '') + '">A. Masuk (' + masuk.length + ')</button><button data-tab="keluar" class="' + (tab === 'keluar' ? 'aktif' : '') + '">B. Keluar (' + keluar.length + ')</button><button data-tab="rekap" class="' + (tab === 'rekap' ? 'aktif' : '') + '">C. Rekap</button></div></div>' +
        '<div class="kanan"><button class="btn sekunder" data-cetak>' + ikon('print') + 'Cetak buku mutasi</button>' +
        (tab === 'rekap' ? '<button class="btn utama" data-rekap>' + ikon('edit') + 'Atur jumlah awal</button>' : '<button class="btn utama" data-tambah="' + tab + '">' + ikon('plus') + (tab === 'masuk' ? 'Siswa masuk' : 'Siswa keluar') + '</button>') + '</div></div>' +
        '<div class="kartu">' + (tab === 'masuk' ?
          tabel([{ judul: 'No' }, { judul: 'Tanggal' }, { judul: 'Nama' }, { judul: 'L/P' }, { judul: 'No. induk' }, { judul: 'Kelas' }, { judul: 'Berasal dari' }, { judul: 'Persetujuan' }, { judul: '', kelas: 'aksi' }],
            masuk.map(function (x) { return '<tr><td>' + esc(x.no_urut) + '</td><td class="nowrap">' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td><b>' + esc(x.nama) + '</b></td><td>' + esc(x.jk) + '</td><td>' + esc(x.nis || '-') + '</td><td>' + esc(x.rombel) + '</td><td>' + esc(x.asal_sekolah || '-') + (x.asal_kelas ? '<small class="blok">Kelas ' + esc(x.asal_kelas) + ' · NIS ' + esc(x.asal_nis || '-') + '</small>' : '') + '</td><td>' + esc(x.no_setuju || '-') + '<small class="blok">' + esc(x.tgl_setuju ? Fmt.tglPendek(x.tgl_setuju) : '') + '</small></td><td class="aksi"><button class="btn-ikon" data-ubah="' + x.id + '">' + ikon('edit') + '</button><button class="btn-ikon bahaya" data-hapus="' + x.id + '">' + ikon('trash') + '</button></td></tr>'; }),
            'Belum ada siswa masuk' + (bulan ? ' pada bulan ini' : ' di TA ' + d.ta)) :
          tab === 'keluar' ?
          tabel([{ judul: 'No' }, { judul: 'Tanggal' }, { judul: 'Nama' }, { judul: 'No. induk' }, { judul: 'L/P' }, { judul: 'Kelas' }, { judul: 'No. surat pindah' }, { judul: 'Keterangan / pindah ke' }, { judul: '', kelas: 'aksi' }],
            keluar.map(function (x) { return '<tr><td>' + esc(x.no_urut) + '</td><td class="nowrap">' + esc(Fmt.tglPendek(x.tanggal)) + '</td><td><b>' + esc(x.nama) + '</b></td><td>' + esc(x.nis || '-') + '</td><td>' + esc(x.jk) + '</td><td>' + esc(x.rombel) + '</td><td>' + esc(x.no_surat_pindah || '-') + '</td><td>' + esc(x.ket_pindah || '-') + '</td><td class="aksi"><button class="btn-ikon" data-ubah="' + x.id + '">' + ikon('edit') + '</button><button class="btn-ikon bahaya" data-hapus="' + x.id + '">' + ikon('trash') + '</button></td></tr>'; }),
            'Belum ada siswa keluar' + (bulan ? ' pada bulan ini' : ' di TA ' + d.ta)) :
          '<div class="kartu-kepala"><h3>Rekapitulasi ' + (bulan ? BULAN[+bulan.slice(5) - 1] + ' ' + bulan.slice(0, 4) : 'TA ' + esc(d.ta)) + '</h3><small class="redup">Awal = jumlah awal TA' + (bulan ? ' ditambah mutasi sebelum bulan ini' : '') + '.</small></div><div class="tabel-wrap">' + tabelRekap(rk) + '</div>') + '</div>';
      var semua = d.masuk.concat(d.keluar), cari = function (id) { return semua.filter(function (x) { return x.id === id; })[0]; };
      ctx.on('change', '#f-ta', function (e, s) { st.ta = s.value; Router.muatUlang(); });
      ctx.on('change', '#f-bulan', function (e, s) { st.bulan = s.value; Router.muatUlang(); });
      ctx.on('click', '[data-tab]', function (e, b) { st.tab = b.dataset.tab; Router.muatUlang(); });
      ctx.on('click', '[data-tambah]', function (e, b) { formMutasi(b.dataset.tambah, null, d.ta); });
      ctx.on('click', '[data-ubah]', function (e, b) { var x = cari(b.dataset.ubah); formMutasi(x.tipe, x, d.ta); });
      ctx.on('click', '[data-hapus]', function (e, b) {
        var x = cari(b.dataset.hapus);
        UI.modal({ judul: 'Hapus mutasi', isi: '<p class="teks">Hapus catatan mutasi <b>' + esc(x.nama) + '</b>?</p>' + (x.tipe === 'keluar' ? '<p class="teks">Siswa ini akan diaktifkan kembali di rombel ' + esc(x.rombel) + '.</p>' : '<label class="cek"><input type="checkbox" id="hapus-siswa"> <span>Hapus juga data siswanya dari buku induk (bila salah input)</span></label>'),
          tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Hapus', kelas: 'bahaya', aksi: function (el) {
            var hs = $('#hapus-siswa', el);
            return simpanLalu('mutasi.hapus', { id: x.id, hapusSiswa: !!(hs && hs.checked) }, 'mutasi').then(function () { UI.toast('Mutasi dihapus.'); Router.muatUlang(); return true; });
          } }] });
      });
      ctx.on('click', '[data-rekap]', function () {
        UI.modal({ judul: 'Jumlah siswa awal TA ' + d.ta, lebar: 'lebar',
          isi: '<p class="teks">Isi jumlah siswa per rombel pada awal tahun ajaran (sebelum mutasi). Angka ini dasar bagian C buku mutasi.</p><div class="tabel-wrap"><table class="tabel"><thead><tr><th>Rombel</th><th>L</th><th>P</th></tr></thead><tbody>' +
            rombel.map(function (r) { var a = d.rekapAwal[r.id] || {}; return '<tr><td><b>' + esc(r.nama) + '</b></td><td><input type="number" min="0" data-r="' + r.id + '" data-k="l" value="' + (a.l || 0) + '"></td><td><input type="number" min="0" data-r="' + r.id + '" data-k="p" value="' + (a.p || 0) + '"></td></tr>'; }).join('') + '</tbody></table></div>',
          tombol: [{ teks: 'Isi dari data siswa', kelas: 'sekunder', aksi: function (el) {
            return Q('siswa.list', { rombel_id: '', status: 'semua' }).then(function (sis) {
              var hit = {}; sis.forEach(function (s) { if (s.status === 'aktif' || !s.status) { var h = hit[s.rombel_id] = hit[s.rombel_id] || { l: 0, p: 0 }; h[s.jk === 'P' ? 'p' : 'l']++; } });
              var nm = {}; rombel.forEach(function (r) { nm[r.nama] = r.id; });
              d.masuk.forEach(function (m) { var h = hit[nm[m.rombel]]; if (h) h[m.jk === 'P' ? 'p' : 'l']--; });
              d.keluar.forEach(function (m) { var id = nm[m.rombel]; var h = hit[id] = hit[id] || { l: 0, p: 0 }; h[m.jk === 'P' ? 'p' : 'l']++; });
              $$('[data-r]', el).forEach(function (i) { i.value = Math.max(0, (hit[i.dataset.r] || {})[i.dataset.k] || 0); });
              UI.toast('Dihitung dari siswa aktif dikurangi mutasi TA ini. Periksa lalu simpan.'); return false;
            });
          } }, { teks: 'Simpan', kelas: 'utama', aksi: function (el) {
            var b = {}; $$('[data-r]', el).forEach(function (i) { (b[i.dataset.r] = b[i.dataset.r] || { rombel_id: i.dataset.r })[i.dataset.k] = i.value; });
            return simpanLalu('rekap.simpan', { ta: d.ta, baris: Object.keys(b).map(function (k) { return b[k]; }) }, 'mutasi').then(function () { UI.toast('Jumlah awal tersimpan.'); Router.muatUlang(); return true; });
          } }] });
      });
      ctx.on('click', '[data-cetak]', function () {
        Q('config.get', {}).then(function (c) { CetakSiswa.mutasi(c.sekolah, d, masuk, keluar, rk, bulan); }, UI.galat);
      });
    });
  }
});
function formMutasi(tipe, x, ta) {
  var rb = (Sesi.boot.rombel || []).map(function (r) { return [r.id, r.nama]; }), hariIni = new Date().toISOString().slice(0, 10);
  var bersama = [{ k: 'tanggal', label: tipe === 'masuk' ? 'Tanggal masuk' : 'Tanggal keluar', tipe: 'date', wajib: true, lebar: 'sepertiga' }];
  var siapkan = tipe === 'keluar' && !x ? Q('siswa.list', { rombel_id: '', status: 'aktif' }) : Promise.resolve(null);
  return siapkan.then(function (sis) {
    var v = x ? Object.assign({}, x) : { tanggal: hariIni, jk: 'L', rombel_id: rombelAwal() };
    if (x && tipe === 'masuk') { var r = (Sesi.boot.rombel || []).filter(function (r) { return r.nama === x.rombel; })[0]; v.rombel_id = r ? r.id : ''; }
    var fields = tipe === 'masuk' ? bersama.concat([
      { k: 'nama', label: 'Nama siswa', wajib: true, lebar: 'setengah' }, { k: 'jk', label: 'L/P', tipe: 'select', opsi: [['L', 'L'], ['P', 'P']], lebar: 'sepertiga' },
      { k: 'nis', label: 'No. induk (NIS) di sini', lebar: 'sepertiga' }, { k: 'nisn', label: 'NISN', lebar: 'sepertiga' },
      { k: 'rombel_id', label: 'Masuk ke rombel', tipe: 'select', opsi: rb, wajib: true, lebar: 'sepertiga' },
      { judul: 'Berasal dari' }, { k: 'asal_sekolah', label: 'Sekolah asal', lebar: 'setengah' }, { k: 'asal_nis', label: 'No. induk asal', lebar: 'sepertiga' }, { k: 'asal_kelas', label: 'Kelas asal', lebar: 'sepertiga' },
      { judul: 'Persetujuan masuk / kembali' }, { k: 'tgl_setuju', label: 'Tanggal', tipe: 'date', lebar: 'setengah' }, { k: 'no_setuju', label: 'Nomor', lebar: 'setengah' }
    ]) : bersama.concat([
      x ? { k: 'nama', label: 'Siswa', baca: true, lebar: 'setengah' } : { k: 'siswa_id', label: 'Siswa yang keluar', tipe: 'select', wajib: true, kosong: '— pilih siswa —', lebar: 'penuh',
        opsi: sis.map(function (s) { return [s.id, s.nama + ' · ' + ((petaRombel()[s.rombel_id] || {}).nama || '-') + ' · NIS ' + (s.nis || '-')]; }) },
      { k: 'status_keluar', label: 'Alasan', tipe: 'select', opsi: [['pindah', 'Pindah sekolah'], ['keluar', 'Keluar / putus sekolah']], lebar: 'setengah' },
      { k: 'no_surat_pindah', label: 'Nomor surat pindah', lebar: 'setengah' }, { k: 'ket_pindah', label: 'Keterangan / pindah ke', tipe: 'textarea', baris: 2 }
    ]);
    return UI.modal({ judul: (x ? 'Ubah' : 'Catat') + ' siswa ' + tipe, lebar: 'lebar', isi: Form.html(fields, v) +
      (tipe === 'masuk' && !x ? '<div class="catatan-peran">' + ikon('info') + '<span>Siswa otomatis ditambahkan ke Buku Induk sebagai siswa aktif. Biodata lengkap bisa dilengkapi di sana.</span></div>' : '') +
      (tipe === 'keluar' && !x ? '<div class="catatan-peran">' + ikon('info') + '<span>Status siswa di Buku Induk otomatis berubah menjadi pindah/keluar dan tidak dihitung lagi di rombel.</span></div>' : ''),
      tombol: [{ teks: 'Batal', kelas: 'sekunder', nilai: false }, { teks: 'Simpan', kelas: 'utama', aksi: function (el) {
        var f = Form.baca(el); f.tipe = tipe; f.ta = ta; f.id = x ? x.id : '';
        return simpanLalu('mutasi.simpan', f, 'mutasi', [['rombel.list', {}]]).then(function () { UI.toast('Mutasi tersimpan.'); Router.muatUlang(); return true; });
      } }] });
  }, UI.galat);
}

/* ========================================================================
   CETAK LAPORAN
   ======================================================================== */
Router.daftar('laporan', {
  judul: 'Cetak Laporan', kerangka: 'form',
  muat: function () { return [['siswa.list', { rombel_id: '', status: 'aktif' }], ['rombel.list', {}], ['config.get', {}]]; },
  render: function (ctx) {
    var st = ctx.st;
    return Promise.all([Q('siswa.list', { rombel_id: '', status: 'aktif' }), Q('rombel.list', {}), Q('config.get', {})]).then(function (h) {
      if (ctx.basi()) return;
      var siswa = h[0], rombel = h[1], s = h[2].sekolah, wk = waliKelas();
      if (wk) rombel = rombel.filter(function (r) { return r.id === Sesi.boot.me.rombel_id; });
      var opsi = function (semua) { return (semua && !wk ? '<option value="">Semua rombel</option>' : '') + rombel.map(function (r) { return '<option value="' + r.id + '"' + (r.id === st.rombel ? ' selected' : '') + '>' + esc(r.nama) + ' (' + r.jumlah + ')</option>'; }).join(''); };
      var kartu = function (ik, judul, ket, isi) { return '<div class="kartu kartu-cetak"><div class="kc-ikon">' + ikon(ik) + '</div><div class="kc-isi"><h3>' + judul + '</h3><p>' + ket + '</p>' + isi + '</div></div>'; };
      ctx.el.innerHTML = '<div class="grid-cetak">' +
        kartu('user', 'Lembar Buku Induk', 'Dua halaman per siswa: biodata, orang tua, kesehatan, nilai semester 1 & 2, ekstrakurikuler, ketidakhadiran.',
          '<div class="baris-input"><select data-p="induk">' + opsi(false) + '</select><button class="btn utama" data-cetak="induk">' + ikon('print') + 'Cetak</button></div>') +
        kartu('file', 'Daftar Urut Peserta Didik (DUP)', 'Nomina siswa per rombel atau seluruh sekolah dengan tanda tangan wali kelas dan kepala sekolah.',
          '<div class="baris-input"><select data-p="dup">' + opsi(true) + '</select><button class="btn utama" data-cetak="dup">' + ikon('print') + 'Cetak</button></div>') +
        kartu('grid', 'Model Format 8355', 'Daftar nama per kelas dengan rekap L/P dan agama. Semua rombel dicetak satu rombel per halaman.',
          '<div class="baris-input"><select data-p="f8355">' + opsi(true) + '</select><button class="btn utama" data-cetak="f8355">' + ikon('print') + 'Cetak</button></div>') +
        (wk ? '' : kartu('school', 'Pelengkap 8355', 'Identitas sekolah, kepala sekolah, pengawas, rekap siswa per rombel dan per agama.',
          '<button class="btn utama" data-cetak="pelengkap">' + ikon('print') + 'Cetak</button>')) +
        (wk ? '' : kartu('swap', 'Buku Mutasi Siswa', 'Mutasi masuk (A), keluar (B), dan rekapitulasi (C) per tahun ajaran atau per bulan.',
          '<a class="btn sekunder" href="#/mutasi">' + ikon('chevron') + 'Buka menu Mutasi</a>')) +
        '</div><div class="kartu catatan">' + ikon('info') + '<div>Semua cetakan memakai kop surat dan penanda tangan dari <b>Profil Sekolah</b>. Cetak memakai kertas A4; pilih "Simpan sebagai PDF" di jendela cetak untuk membuat PDF.</div></div>';
      var pilih = function (k) { var x = $('[data-p="' + k + '"]', ctx.el); st.rombel = x ? x.value : st.rombel; return x ? x.value : ''; };
      ctx.on('click', '[data-cetak]', function (e, b) {
        var k = b.dataset.cetak, rm = {}; rombel.forEach(function (r) { rm[r.id] = r; });
        if (k === 'induk') return cetakLembarInduk(pilih('induk'), null, b);
        if (k === 'dup') return CetakSiswa.dup(s, siswa, rm, pilih('dup'));
        if (k === 'f8355') return CetakSiswa.f8355(s, siswa, rombel, pilih('f8355'));
        if (k === 'pelengkap') return CetakSiswa.pelengkap(s, siswa, rombel);
      });
    });
  }
});

function cetakLembarInduk(rombelId, ids, tombol) {
  if (!rombelId) return UI.toast('Pilih rombel dulu.', 'galat');
  if (tombol) { tombol.disabled = true; tombol.classList.add('memuat'); }
  var selesai = function () { if (tombol) { tombol.disabled = false; tombol.classList.remove('memuat'); } };
  Promise.all([Q('laporan.induk', { rombel_id: waliKelas() ? '' : rombelId, ta: Sesi.boot.ta.aktif, ids: ids || [] }), Q('config.get', {})]).then(function (h) {
    selesai();
    if (!h[0].siswa.length) return UI.toast('Tidak ada siswa untuk dicetak.', 'galat');
    CetakSiswa.induk(h[1].sekolah, h[0]);
  }, function (er) { selesai(); UI.galat(er); });
}

/* ---------- Templat cetak kesiswaan (memakai kop & ttd bersama) ---------- */
var CetakSiswa = {
  css: '.lbl td{border:0;padding:1.5px 4px;font-size:10pt}.lbl td:first-child{width:38%}.bag{font-weight:bold;margin:10px 0 4px;font-size:10.5pt}.foto{width:30mm;height:40mm;border:1px solid #000;display:flex;align-items:center;justify-content:center;font-size:8pt;text-align:center}.foto img{width:100%;height:100%;object-fit:cover}' +
    '.dua{display:flex;gap:12px}.dua>div:first-child{flex:1}.kecil td,.kecil th{font-size:8.5pt;padding:2px 3px}.info8355{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:8px}.info8355 table{width:auto}.banner{background:#f59e0b;color:#000;padding:6px 14px;text-align:center;border:1px solid #000}.banner p{margin:0;font-size:9pt}.banner h2{margin:2px 0 0;font-size:13pt;font-weight:bold}' +
    '.grid2{display:flex;gap:14px}.grid2>div{flex:1}.kotak{border:1px solid #000;margin-bottom:8px}.kotak h4{margin:0;background:#e5e7eb;padding:3px 6px;font-size:9.5pt;border-bottom:1px solid #000}.kotak table{margin:0}.jml{font-weight:bold;background:#f3f4f6}tr.total td{font-weight:bold;background:#f3f4f6}.ket{font-size:9.5pt;border:1px solid #000;padding:6px;margin-top:8px}',
  kepala: function (judul, sub) { return '<h1 style="text-decoration:underline">' + esc(judul) + '</h1>' + (sub ? '<h2>' + sub + '</h2>' : ''); },
  ttdWali: function (r) { return '<div class="ttd-blok"><div>&nbsp;</div><div>Wali Kelas ' + esc(r ? r.nama : '') + '</div><div class="ttd-ruang"></div><div class="ttd-nama">' + esc((r && r.wali_nama) || '...................................') + '</div><div>NIP. ' + esc((r && r.wali_nip) || '-') + '</div></div>'; },
  baris: function (siswa) {
    return siswa.map(function (x, i) { return '<tr><td class="tengah">' + (i + 1) + '</td><td>' + esc(x.nis) + '</td><td>' + esc(x.nisn) + '</td><td>' + esc(x.nama) + '</td><td class="tengah">' + esc(x.jk) + '</td><td class="tengah">' + esc(x._kelas) + '</td><td>' + esc(x.tempat_lahir || '-') + ',<br>' + esc(x.tgl_lahir ? Fmt.tgl(x.tgl_lahir) : '-') + '</td><td>' + esc(x.agama || '-') + '</td><td>' + esc(x.nama_ayah || x.nama_ibu || x.nama_wali || '-') + '</td><td>' + esc(x.alamat || '-') + '</td></tr>'; }).join('');
  },
  kepalaTabel: '<thead><tr><th style="width:4%">NO</th><th style="width:7%">NIS</th><th style="width:10%">NISN</th><th>NAMA LENGKAP PESERTA DIDIK</th><th style="width:4%">L/P</th><th style="width:7%">KELAS</th><th style="width:14%">TEMPAT &amp; TANGGAL LAHIR</th><th style="width:8%">AGAMA</th><th style="width:14%">NAMA ORANG TUA / WALI</th><th style="width:15%">ALAMAT</th></tr></thead>',
  urut: function (siswa, rm) {
    var urut = {}; Object.keys(rm).forEach(function (k, i) { urut[k] = i; });
    return siswa.map(function (x) { return Object.assign({ _kelas: (rm[x.rombel_id] || {}).nama || '-' }, x); })
      .sort(function (a, b) { return ((urut[a.rombel_id] || 0) - (urut[b.rombel_id] || 0)) || a.nama.localeCompare(b.nama, 'id'); });
  },
  dup: function (s, siswa, rm, rid) {
    var daftar = CetakSiswa.urut(siswa.filter(function (x) { return !rid || x.rombel_id === rid; }), rm), r = rid ? rm[rid] : null;
    if (!daftar.length) return UI.toast('Tidak ada siswa untuk dicetak.', 'galat');
    Cetak.buka('DUP ' + (r ? r.nama : 'Semua'), '<style>' + CetakSiswa.css + '</style>' + Cetak.kop(s) +
      CetakSiswa.kepala('DAFTAR URUT PESERTA DIDIK (DUP) / NOMINA SISWA', 'Tahun Ajaran ' + esc(Sesi.boot.ta.aktif) + ' &nbsp;|&nbsp; ' + (r ? 'Rombongan Belajar ' + esc(r.nama) : 'Seluruh Kelas')) +
      '<table class="kecil">' + CetakSiswa.kepalaTabel + '<tbody>' + CetakSiswa.baris(daftar) + '</tbody></table>' + Cetak.ttd(s, CetakSiswa.ttdWali(r)), { mendatar: true });
  },
  rekapLP: function (daftar) { var L = daftar.filter(function (x) { return x.jk === 'L'; }).length; return { l: L, p: daftar.length - L, n: daftar.length }; },
  rekapAgama: function (daftar) { var o = {}; AGAMA.forEach(function (a) { o[a] = 0; }); daftar.forEach(function (x) { if (o[x.agama] !== undefined) o[x.agama]++; }); return o; },
  f8355: function (s, siswa, rombel, rid) {
    var rm = {}; rombel.forEach(function (r) { rm[r.id] = r; });
    var hal = rombel.filter(function (r) { return !rid || r.id === rid; }).map(function (r) {
      var daftar = CetakSiswa.urut(siswa.filter(function (x) { return x.rombel_id === r.id; }), rm), lp = CetakSiswa.rekapLP(daftar), ag = CetakSiswa.rekapAgama(daftar);
      return '<div class="hal"><div class="info8355"><table class="tanpa-garis"><tr><td>Nama Sekolah</td><td>: ' + esc(s.nama) + '</td></tr><tr><td>NPSN</td><td>: ' + esc(s.npsn) + '</td></tr><tr><td>Alamat</td><td>: ' + esc([s.alamat, s.desa && 'Kel. ' + s.desa, s.kecamatan && 'Kec. ' + s.kecamatan].filter(Boolean).join(', ')) + '</td></tr><tr><td>Kota/Kabupaten</td><td>: ' + esc(s.kota) + '</td></tr></table>' +
        '<div class="banner"><p>DAFTAR NAMA PESERTA DIDIK TAHUN PELAJARAN ' + esc(Sesi.boot.ta.aktif) + '</p><h2>MODEL FORMAT 8355 KELAS ' + esc(r.nama) + '</h2></div></div>' +
        '<table class="kecil">' + CetakSiswa.kepalaTabel + '<tbody>' + (daftar.length ? CetakSiswa.baris(daftar) : '<tr><td colspan="10" class="tengah">Tidak ada data peserta didik pada kelas ini.</td></tr>') + '</tbody></table>' +
        '<div class="grid2"><div><b>REKAPITULASI KEADAAN SISWA (KELAS ' + esc(r.nama) + ')</b><table><tr><th>Laki-laki (L)</th><th>Perempuan (P)</th><th>JUMLAH</th></tr><tr><td class="tengah">' + lp.l + '</td><td class="tengah">' + lp.p + '</td><td class="tengah"><b>' + lp.n + '</b></td></tr></table></div>' +
        '<div><b>REKAPITULASI MENURUT AGAMA</b><table><tr>' + AGAMA.map(function (a) { return '<th>' + a + '</th>'; }).join('') + '</tr><tr>' + AGAMA.map(function (a) { return '<td class="tengah">' + ag[a] + '</td>'; }).join('') + '</tr></table></div></div>' +
        Cetak.ttd(s, CetakSiswa.ttdWali(r)) + '</div>';
    });
    if (!hal.length) return UI.toast('Tidak ada rombel.', 'galat');
    Cetak.buka('Format 8355', '<style>' + CetakSiswa.css + '</style>' + hal.join(''), { mendatar: true });
  },
  pelengkap: function (s, siswa, rombel) {
    var baris = function (pairs) { return '<table class="tanpa-garis">' + pairs.map(function (p) { return '<tr><td style="width:40%">' + p[0] + '</td><td>: ' + esc(p[1] || '-') + '</td></tr>'; }).join('') + '</table>'; };
    var tot = CetakSiswa.rekapLP(siswa), totAg = CetakSiswa.rekapAgama(siswa);
    var isi = '<h1 style="background:#1e3a8a;color:#fff;padding:6px">IDENTITAS DAN REKAPITULASI · TAHUN PELAJARAN ' + esc(Sesi.boot.ta.aktif) + '</h1><div class="grid2"><div style="flex:0 0 42%">' +
      '<div class="kotak"><h4>IDENTITAS SEKOLAH</h4>' + baris([['Nama Sekolah', s.nama], ['NPSN', s.npsn], ['Status', s.status], ['Alamat', s.alamat], ['Akreditasi', s.akreditasi], ['Kelurahan', s.desa], ['Kecamatan', s.kecamatan], ['Kota/Kabupaten', s.kota]]) + '</div>' +
      '<div class="kotak"><h4>IDENTITAS KEPALA SEKOLAH</h4>' + baris([['Nama Kepala Sekolah', s.kepsek_nama], ['NIP', s.kepsek_nip], ['Jabatan', s.kepsek_jabatan], ['Pangkat/Golongan', s.kepsek_pangkat]]) + '</div>' +
      '<div class="kotak"><h4>IDENTITAS PENGAWAS SEKOLAH</h4>' + baris([['Nama Pengawas', s.pengawas_nama], ['NIP', s.pengawas_nip], ['Jabatan', s.pengawas_jabatan], ['Pangkat/Golongan', s.pengawas_pangkat]]) + '</div></div><div>' +
      '<div class="kotak"><h4>REKAPITULASI PESERTA DIDIK PER KELAS</h4><table class="kecil"><tr><th>No</th><th>Kelas</th><th>L</th><th>P</th><th>Jumlah</th></tr>' +
      rombel.map(function (r, i) { var lp = CetakSiswa.rekapLP(siswa.filter(function (x) { return x.rombel_id === r.id; })); return '<tr><td class="tengah">' + (i + 1) + '</td><td>Kelas ' + esc(r.nama) + '</td><td class="tengah">' + lp.l + '</td><td class="tengah">' + lp.p + '</td><td class="tengah">' + lp.n + '</td></tr>'; }).join('') +
      '<tr class="total"><td colspan="2">TOTAL</td><td class="tengah">' + tot.l + '</td><td class="tengah">' + tot.p + '</td><td class="tengah">' + tot.n + '</td></tr></table></div>' +
      '<div class="kotak"><h4>REKAPITULASI AGAMA SELURUH KELAS</h4><table class="kecil"><tr><th>Kelas</th>' + AGAMA.map(function (a) { return '<th>' + a + '</th>'; }).join('') + '<th>Jumlah</th></tr>' +
      rombel.map(function (r) { var d = siswa.filter(function (x) { return x.rombel_id === r.id; }), ag = CetakSiswa.rekapAgama(d); return '<tr><td>Kelas ' + esc(r.nama) + '</td>' + AGAMA.map(function (a) { return '<td class="tengah">' + ag[a] + '</td>'; }).join('') + '<td class="tengah">' + d.length + '</td></tr>'; }).join('') +
      '<tr class="total"><td>TOTAL</td>' + AGAMA.map(function (a) { return '<td class="tengah">' + totAg[a] + '</td>'; }).join('') + '<td class="tengah">' + siswa.length + '</td></tr></table></div>' + Cetak.ttd(s) + '</div></div>';
    Cetak.buka('Pelengkap 8355', '<style>' + CetakSiswa.css + '</style>' + isi, { mendatar: true });
  },
  /* Lembar Buku Induk sesuai Template Buku Induk Siswa Digital: kop berlogo, panel berbingkai, tabel bergaris, pas foto 4x6 */
  cssInduk: '@page{size:A4 portrait;margin:10mm 11mm}body{font-family:Inter,"Segoe UI",Arial,Helvetica,sans-serif;font-size:9.5pt;color:#111}' +
    '.bi{page-break-after:always}.bi:last-child{page-break-after:auto}' +
    '.kop-bi{display:flex;align-items:center;gap:14px;padding:2mm 4mm 3mm;border-bottom:3px solid #1e293b;box-shadow:0 2px 0 #1e293b}.kop-bi .lg{width:27mm;height:27mm;flex:none}.kop-bi .lg img{width:100%;height:100%;object-fit:contain}' +
    '.kop-bi .tx{flex:1;text-align:center;line-height:1.3}.kop-bi .t1{font-size:9.5pt;font-weight:700;letter-spacing:.18em;color:#1e293b}.kop-bi .t2{font-size:15pt;font-weight:800;color:#0f172a}.kop-bi .t3{font-size:9pt;color:#334155}' +
    '.pn{border:1px solid #64748b;margin-top:3mm}.pn-k{background:#eef2f7;border-bottom:1px solid #64748b;padding:1.2mm 2mm;font-weight:700;font-size:9.5pt;display:flex;justify-content:space-between}.pn-k i{font-weight:600;color:#475569}.pn-i{padding:2mm}' +
    '.jdl{margin-top:2.5mm;border:1px solid #64748b;background:#eef2f7;text-align:center;padding:2mm}.jdl h1{font-size:14pt;margin:0;text-decoration:underline;color:#1e293b;letter-spacing:.02em}.jdl .sb{font-weight:700;color:#334155;margin-top:1mm}.jdl .ta{font-size:9pt;color:#475569;font-weight:600}.mono{font-family:"Courier New",monospace;font-weight:700}' +
    '.tb{width:100%;border-collapse:collapse}.tb td,.tb th{border:1px solid #111;padding:1.1mm 1.6mm;font-size:9pt;vertical-align:middle}.tb th{background:#eef2f7;text-align:center;font-weight:700}.tb .lb{font-weight:700;width:36%}.tb .tt{width:2.5%;text-align:center;font-weight:700}.tb .b{font-weight:700}.c{text-align:center}.r{text-align:right}' +
    '.dp{display:flex;gap:3mm}.dp>table{flex:1}.foto4{width:40mm;border:1px solid #111;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-weight:700;font-size:8.5pt;text-align:center;margin:8mm 0}.foto4 img{width:100%;height:100%;object-fit:cover}' +
    '.strip{border:1px solid #64748b;background:#eef2f7;display:flex;justify-content:space-between;padding:1.4mm 2mm;font-weight:700;font-size:9pt;border-radius:3px 3px 0 0}.strip b{color:#1e293b}' +
    '.dua-bi{display:flex;gap:2mm;margin-top:1.5mm}.dua-bi>table{flex:1}.sub-k{border:1px solid #64748b;background:#eef2f7;font-weight:700;padding:1mm 2mm;margin-top:2mm;font-size:9pt}' +
    '.kep{border:1px solid #64748b;background:#eef2f7;padding:2mm;margin-top:2mm;font-weight:600;font-size:9pt}.kep u{font-weight:800;color:#1e293b}' +
    '.ttd-bi{display:flex;justify-content:space-around;margin-top:4mm;font-size:9pt;text-align:center;page-break-inside:avoid}.ttd-bi .rg{height:16mm}.ttd-bi .nm{font-weight:800;text-decoration:underline}.ttd-bi .jb{font-weight:700;color:#334155}',
  kopInduk: function (s) {
    if (s.gambar_kop) return '<div class="kop-bi"><img src="' + esc(s.gambar_kop) + '" style="width:100%;max-height:34mm;object-fit:contain" alt=""></div>';
    var alamat = [s.alamat, s.desa && ('Kel. ' + s.desa), s.kecamatan && ('Kec. ' + String(s.kecamatan).replace(/^Kec(amatan|\.)\s*/i, '')), s.kota].filter(Boolean).join(', ');
    var kontak = [s.telepon && ('Telp: ' + s.telepon), s.email && ('Email: ' + s.email)].filter(Boolean).join(' &nbsp;|&nbsp; ');
    return '<div class="kop-bi"><div class="lg">' + (s.logo ? '<img src="' + esc(s.logo) + '" alt="">' : '') + '</div><div class="tx">' + (s.kop1 ? '<div class="t1">' + esc(s.kop1) + '</div>' : '') +
      '<div class="t2">' + esc(s.nama) + '</div><div class="t3">' + esc(alamat) + '</div>' + (kontak ? '<div class="t3">' + kontak.replace(/Telp: ([^&]+)/, function (m, t) { return 'Telp: ' + esc(t); }).replace(/Email: (.+)$/, function (m, e) { return 'Email: ' + esc(e); }) + '</div>' : '') + '</div>' +
      '<div class="lg">' + (s.logo_pemda ? '<img src="' + esc(s.logo_pemda) + '" alt="">' : '') + '</div></div>';
  },
  induk: function (s, d) {
    var r = d.rombel, mapel = r.mapel;
    var hal = d.siswa.map(function (x) {
      var n = d.nilai[x.id] || {}, s1 = n.s1 || { nilai: {}, ekstra: [] }, s2 = n.s2 || { nilai: {}, ekstra: [] };
      var isi = function (v) { return esc(v === undefined || v === null || v === '' ? '-' : v); };
      var item = function (no, l, v, tebal) { return '<tr><td class="lb">' + no + '. ' + l + '</td><td class="tt">:</td><td' + (tebal ? ' class="b"' : '') + '>' + isi(v) + '</td></tr>'; };
      var ekstra = function (e, judul) { return '<table class="tb"><tr><th colspan="3">' + judul + '</th></tr><tr><th style="text-align:left">Nama Ekstrakurikuler</th><th style="width:16%">Nilai</th><th style="text-align:left">Keterangan</th></tr>' + (e.length ? e.map(function (y) { return '<tr><td class="b">' + esc(y.nama) + '</td><td class="c b">' + isi(y.nilai) + '</td><td>' + isi(y.keterangan) + '</td></tr>'; }).join('') : '<tr><td colspan="3" class="c">-</td></tr>') + '</table>'; };
      var r1 = rata(s1.nilai, mapel), r2 = rata(s2.nilai, mapel), v = function (o, m) { return o.nilai[m] === undefined || o.nilai[m] === '' ? '-' : o.nilai[m]; };
      var cm = function (val, sat) { return val ? esc(val) + ' ' + sat : '-'; };
      var tahun = esc(x.kes_tahun || d.ta);
      var hal1 = '<div class="bi">' + CetakSiswa.kopInduk(s) +
        '<div class="jdl"><h1>LEMBAR BUKU INDUK PESERTA DIDIK</h1><div class="sb">Nomor Induk Siswa (NIS): <span class="mono">' + isi(x.nis) + '</span> &nbsp;|&nbsp; NISN: <span class="mono">' + isi(x.nisn) + '</span></div><div class="ta">Tahun Ajaran ' + esc(d.ta) + '</div></div>' +
        '<div class="pn"><div class="pn-k"><span>I. DATA PRIBADI PESERTA DIDIK</span><i>(sesuai akta kelahiran)</i></div><div class="pn-i dp"><table class="tb">' +
        item(1, 'Nama Lengkap', String(x.nama || '').toUpperCase(), true) + item(2, 'Jenis Kelamin', x.jk === 'L' ? 'Laki-Laki (L)' : x.jk === 'P' ? 'Perempuan (P)' : '') + item(3, 'Tempat, Tgl Lahir', ttl(x)) + item(4, 'Agama &amp; Kepercayaan', x.agama) +
        item(5, 'Kewarganegaraan', /^wna/i.test(x.kewarganegaraan || '') ? x.kewarganegaraan : 'Indonesia (WNI)') + item(6, 'Anak Ke-', x.anak_ke) + item(7, 'Jumlah Saudara', 'Kandung: ' + (x.sdr_kandung || 0) + ', Tiri: ' + (x.sdr_tiri || 0) + ', Angkat: ' + (x.sdr_angkat || 0)) +
        item(8, 'Bahasa Sehari-hari', x.bahasa || 'Bahasa Indonesia') + item(9, 'Golongan Darah', x.gol_darah) + item(10, 'Bertempat Tinggal Pada', x.tinggal_dengan || 'Orang Tua') + item(11, 'Jarak ke Sekolah', x.jarak) +
        item(12, 'Rombongan Belajar', 'Kelas ' + r.nama, true) + item(13, 'Alamat Tempat Tinggal', x.alamat) + '</table>' +
        '<div class="foto4" style="height:53mm">' + (x.foto ? '<img src="' + esc(x.foto) + '" alt="">' : 'PAS FOTO<br>4 X 6 CM') + '</div></div></div>' +
        '<div class="pn"><div class="pn-k"><span>II. DATA ORANG TUA / WALI PESERTA DIDIK</span></div><div class="pn-i"><table class="tb">' +
        item(1, 'Nama Ayah Kandung', String(x.nama_ayah || '').toUpperCase(), true) + item(2, 'Pekerjaan Ayah', x.kerja_ayah) + item(3, 'Nama Ibu Kandung', String(x.nama_ibu || '').toUpperCase(), true) + item(4, 'Pekerjaan Ibu', x.kerja_ibu) +
        item(5, 'Alamat Orang Tua', x.alamat_ortu || x.alamat) + (x.nama_wali ? item(6, 'Nama Wali', x.nama_wali, true) + item(7, 'Pekerjaan Wali', x.kerja_wali) + '<tr><td class="lb">8. No. HP / WhatsApp Ortu</td><td class="tt">:</td><td class="mono">' + isi(x.hp_ortu) + '</td></tr>' :
          '<tr><td class="lb">6. No. HP / WhatsApp Ortu</td><td class="tt">:</td><td class="mono">' + isi(x.hp_ortu) + '</td></tr>') + '</table></div></div>' +
        '<div class="pn"><div class="pn-k"><span>III. TINGGI DAN BERAT BADAN SERTA KONDISI KESEHATAN PESERTA DIDIK</span></div><div class="pn-i"><table class="tb"><tr><th style="text-align:left;width:36%">Fisik Peserta Didik</th><th>Semester Ganjil</th><th>Semester Genap</th><th>Tahun Pelajaran</th></tr>' +
        '<tr><td class="b">Tinggi Badan</td><td class="c b">' + cm(x.tinggi_ganjil, 'cm') + '</td><td class="c b">' + cm(x.tinggi_genap, 'cm') + '</td><td class="c">' + tahun + '</td></tr>' +
        '<tr><td class="b">Berat Badan</td><td class="c b">' + cm(x.berat_ganjil, 'Kg') + '</td><td class="c b">' + cm(x.berat_genap, 'Kg') + '</td><td class="c">' + tahun + '</td></tr></table>' +
        '<table class="tb" style="margin-top:1.5mm"><tr><th style="width:7%">No</th><th style="text-align:left;width:29%">Aspek Kesehatan</th><th style="text-align:left">Hasil / Keterangan Kesehatan</th><th style="width:24%">Tahun Pelajaran</th></tr>' +
        [['Pendengaran', x.pendengaran || 'Baik / Normal'], ['Penglihatan', x.penglihatan || 'Baik / Normal'], ['Gigi', x.gigi || 'Baik / Sehat']].map(function (a, i) { return '<tr><td class="c b">' + (i + 1) + '</td><td class="b">' + a[0] + '</td><td>' + esc(a[1]) + '</td><td class="c">' + tahun + '</td></tr>'; }).join('') + '</table></div></div></div>';
      var hal2 = '<div class="bi"><div class="strip"><span>NAMA SISWA: <b>' + esc(String(x.nama || '').toUpperCase()) + '</b> &nbsp; KELAS: <b>' + esc(r.nama) + '</b></span><span>NIS: <span class="mono">' + isi(x.nis) + '</span> &nbsp;NISN: <span class="mono">' + isi(x.nisn) + '</span></span></div>' +
        '<div class="pn" style="margin-top:2mm"><div class="pn-k"><span>IV. REKAPITULASI HASIL BELAJAR (NILAI AKADEMIK &amp; EKSTRAKURIKULER)</span></div><div class="pn-i"><table class="tb"><tr><th rowspan="2" style="width:6%">No</th><th rowspan="2" style="text-align:left">Mata Pelajaran</th><th colspan="2">Semester 1 (Ganjil)</th><th colspan="2">Semester 2 (Genap)</th></tr><tr><th style="width:10%">Nilai</th><th style="width:10%">Predikat</th><th style="width:10%">Nilai</th><th style="width:10%">Predikat</th></tr>' +
        mapel.map(function (m, i) { return '<tr><td class="c b">' + (i + 1) + '</td><td>' + esc(m) + '</td><td class="c b">' + esc(v(s1, m)) + '</td><td class="c b">' + predikat(s1.nilai[m]) + '</td><td class="c b">' + esc(v(s2, m)) + '</td><td class="c b">' + predikat(s2.nilai[m]) + '</td></tr>'; }).join('') +
        '<tr><td colspan="2" class="r b">RATA-RATA AKADEMIK</td><td class="c b" style="color:#1e3a8a">' + (r1 || '-') + '</td><td class="c b">' + predikat(r1) + '</td><td class="c b" style="color:#14532d">' + (r2 || '-') + '</td><td class="c b">' + predikat(r2) + '</td></tr></table>' +
        '<div class="sub-k">KEGIATAN EKSTRAKURIKULER PESERTA DIDIK</div><div class="dua-bi">' + ekstra(s1.ekstra || [], 'EKSTRAKURIKULER SEMESTER 1') + ekstra(s2.ekstra || [], 'EKSTRAKURIKULER SEMESTER 2') + '</div></div></div>' +
        '<div class="pn"><div class="pn-k"><span>V. KETIDAKHADIRAN &amp; KEPUTUSAN KENAIKAN KELAS / KELULUSAN</span></div><div class="pn-i"><div class="dua-bi" style="margin-top:0">' + [s1, s2].map(function (o, i) {
          return '<table class="tb"><tr><th colspan="2">KETIDAKHADIRAN SEMESTER ' + (i + 1) + '</th></tr><tr><td class="b">Sakit</td><td class="r b" style="width:28%">' + (o.sakit || 0) + ' Hari</td></tr><tr><td class="b">Izin</td><td class="r b">' + (o.izin || 0) + ' Hari</td></tr><tr><td class="b">Tanpa Keterangan</td><td class="r b">' + (o.alpha || 0) + ' Hari</td></tr></table>';
        }).join('') + '</div><div class="kep">KEPUTUSAN AKHIR TAHUN AJARAN: Berdasarkan hasil pencapaian akademik dan kehadiran, peserta didik dinyatakan <u>' + esc(s2.keputusan ? String(s2.keputusan).toUpperCase() : 'LULUS / NAIK KELAS') + '</u>.</div></div></div>' +
        '<div class="ttd-bi"><div><div class="jb">Wali Kelas ' + esc(r.nama) + '</div><div>&nbsp;</div><div class="rg"></div><div class="nm">( ' + esc(String(r.wali_nama || '..............................').toUpperCase()) + ' )</div><div>NIP. ' + esc(r.wali_nip || '-') + '</div></div>' +
        '<div><div>' + esc(s.tempat_cetak || s.kota || '') + ', ' + esc(s.tanggal_cetak || Fmt.hariIni()) + '</div><div class="jb">Kepala ' + esc(s.nama) + '</div><div class="rg"></div><div class="nm">' + esc(String(s.kepsek_nama || '').toUpperCase()) + '</div><div>NIP. ' + esc(s.kepsek_nip || '-') + '</div></div></div></div>';
      return hal1 + hal2;
    });
    Cetak.buka('Lembar Induk ' + r.nama, '<style>' + CetakSiswa.cssInduk + '</style>' + hal.join(''));
  },
  mutasi: function (s, d, masuk, keluar, rk, bulan) {
    var periode = bulan ? BULAN[+bulan.slice(5) - 1].toUpperCase() + ' ' + bulan.slice(0, 4) + ' (TA ' + d.ta + ')' : 'KESELURUHAN DATA (TA ' + d.ta + ')';
    var isi = Cetak.kop(s) + CetakSiswa.kepala('BUKU MUTASI SISWA', 'PERIODE: ' + esc(periode)) +
      '<div class="bag">A. MUTASI MASUK (' + masuk.length + ' siswa)</div><table class="kecil"><tr><th rowspan="2">No. Urut</th><th rowspan="2">Tanggal</th><th rowspan="2">Nama Siswa</th><th rowspan="2">L/P</th><th rowspan="2">No. Induk</th><th rowspan="2">Kelas</th><th colspan="3">Berasal Dari</th><th colspan="2">Persetujuan Masuk/Kembali</th></tr><tr><th>Sekolah</th><th>No. Induk</th><th>Kelas</th><th>Tanggal</th><th>Nomor</th></tr>' +
      (masuk.length ? masuk.map(function (x) { return '<tr><td class="tengah">' + esc(x.no_urut) + '</td><td>' + esc(Fmt.tgl(x.tanggal)) + '</td><td>' + esc(x.nama) + '</td><td class="tengah">' + esc(x.jk) + '</td><td>' + esc(x.nis) + '</td><td class="tengah">' + esc(x.rombel) + '</td><td>' + esc(x.asal_sekolah) + '</td><td>' + esc(x.asal_nis) + '</td><td>' + esc(x.asal_kelas) + '</td><td>' + esc(x.tgl_setuju ? Fmt.tgl(x.tgl_setuju) : '') + '</td><td>' + esc(x.no_setuju) + '</td></tr>'; }).join('') : '<tr><td colspan="11" class="tengah">Tidak ada mutasi masuk</td></tr>') + '</table>' +
      '<div class="bag">B. MUTASI KELUAR (' + keluar.length + ' siswa)</div><table class="kecil"><tr><th>No. Urut</th><th>Tanggal</th><th>Nama Siswa</th><th>No. Induk</th><th>L/P</th><th>Kelas</th><th>Nomor Surat Pindah</th><th>Keterangan / Pindah Ke-</th></tr>' +
      (keluar.length ? keluar.map(function (x) { return '<tr><td class="tengah">' + esc(x.no_urut) + '</td><td>' + esc(Fmt.tgl(x.tanggal)) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.nis) + '</td><td class="tengah">' + esc(x.jk) + '</td><td class="tengah">' + esc(x.rombel) + '</td><td>' + esc(x.no_surat_pindah) + '</td><td>' + esc(x.ket_pindah) + '</td></tr>'; }).join('') : '<tr><td colspan="8" class="tengah">Tidak ada mutasi keluar</td></tr>') + '</table>' +
      '<div class="bag">C. REKAPITULASI MUTASI SISWA</div>' + tabelRekap(rk, true).replace(/<td class="angka( jml)?">/g, function (m, j) { return '<td class="tengah' + (j ? ' jml' : '') + '">'; }) + Cetak.ttd(s);
    Cetak.buka('Buku Mutasi Siswa', '<style>' + CetakSiswa.css + '</style>' + isi, { mendatar: true });
  }
};
