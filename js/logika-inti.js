/* ==========================================================================
   AKSARA — Logika Inti (murni, tanpa akses langsung ke Sheets/peramban)
   Berkas ini dipakai DUA tempat dengan isi yang sama persis:
     - Server GAS  : backend/Logika_Inti.gs (disalin oleh build.sh)
     - Mode demo   : frontend/js/logika-inti.js (dimuat hanya saat demo)
   Semua akses luar lewat CC.env (db, now, uuid, hmac, hashPass, lock, prop, cache).
   ========================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
CC.A = CC.A || {};
CC.VERSI = '2.5.0';

/* ---------- Peran & menu ---------- */
CC.PERAN = {
  admin: 'Administrator',
  operator: 'Operator TU',
  bendahara: 'Bendahara',
  pustakawan: 'Pustakawan',
  walikelas: 'Wali Kelas',
  guru: 'Guru Mapel'
};

/* tahap: nomor tahap pengerjaan. Menu dengan tahap > CC.TAHAP_AKTIF tampil sebagai "segera". */
CC.TAHAP_AKTIF = 6;
CC.MENU = [
  { id: 'dasbor', judul: 'Dasbor', ikon: 'home', grup: 'Utama', roles: ['*'], tahap: 1 },
  { id: 'siswa', judul: 'Buku Induk Siswa', ikon: 'users', grup: 'Kesiswaan', roles: ['operator', 'walikelas'], tahap: 2 },
  { id: 'nilai', judul: 'Nilai & Absensi', ikon: 'book', grup: 'Kesiswaan', roles: ['operator', 'walikelas'], tahap: 2 },
  { id: 'mutasi', judul: 'Mutasi Siswa', ikon: 'swap', grup: 'Kesiswaan', roles: ['operator'], tahap: 2 },
  { id: 'laporan', judul: 'Cetak Laporan', ikon: 'print', grup: 'Kesiswaan', roles: ['operator', 'walikelas'], tahap: 2 },
  { id: 'rapor-dasbor', judul: 'Dasbor Rapor', ikon: 'chart', grup: 'Rapor', roles: ['operator', 'walikelas', 'guru'], tahap: 6 },
  { id: 'rapor-nilai', judul: 'Input Nilai', ikon: 'edit', grup: 'Rapor', roles: ['operator', 'walikelas', 'guru'], tahap: 6 },
  { id: 'rapor-leger', judul: 'Leger Nilai', ikon: 'grid', grup: 'Rapor', roles: ['operator', 'walikelas'], tahap: 6 },
  { id: 'rapor-cetak', judul: 'Rapor & Kehadiran', ikon: 'print', grup: 'Rapor', roles: ['operator', 'walikelas'], tahap: 6 },
  { id: 'rapor-katrol', judul: 'Katrol Nilai', ikon: 'chart', grup: 'Rapor', roles: ['walikelas', 'guru'], tahap: 6 },
  { id: 'rapor-atur', judul: 'Pengaturan Rapor', ikon: 'gear', grup: 'Rapor', roles: ['operator'], tahap: 6 },
  { id: 'loket', judul: 'Loket SPP', ikon: 'cash', grup: 'Keuangan', roles: ['bendahara'], tahap: 3 },
  { id: 'jurnal', judul: 'Jurnal Kas', ikon: 'ledger', grup: 'Keuangan', roles: ['bendahara'], tahap: 3 },
  { id: 'pengeluaran', judul: 'Pengeluaran', ikon: 'file', grup: 'Keuangan', roles: ['bendahara'], tahap: 3 },
  { id: 'tunggakan', judul: 'Tunggakan & WA', ikon: 'bell', grup: 'Keuangan', roles: ['bendahara'], tahap: 3 },
  { id: 'dispensasi', judul: 'Dispensasi & Beasiswa', ikon: 'award', grup: 'Keuangan', roles: ['bendahara'], tahap: 3 },
  { id: 'tarif', judul: 'Tarif Biaya', ikon: 'tag', grup: 'Keuangan', roles: ['bendahara'], tahap: 3 },
  { id: 'buku', judul: 'Katalog Buku', ikon: 'library', grup: 'Perpustakaan', roles: ['pustakawan'], tahap: 4 },
  { id: 'anggota', judul: 'Anggota & Kartu', ikon: 'card', grup: 'Perpustakaan', roles: ['pustakawan'], tahap: 4 },
  { id: 'sirkulasi', judul: 'Peminjaman', ikon: 'swap', grup: 'Perpustakaan', roles: ['pustakawan'], tahap: 4 },
  { id: 'sekolah', judul: 'Profil Sekolah', ikon: 'school', grup: 'Pengaturan', roles: ['admin'], tahap: 1 },
  { id: 'rombel', judul: 'Rombel & Wali Kelas', ikon: 'grid', grup: 'Pengaturan', roles: ['operator'], tahap: 1 },
  { id: 'pengguna', judul: 'Pengguna & Peran', ikon: 'shield', grup: 'Pengaturan', roles: ['admin'], tahap: 1 },
  { id: 'sistem', judul: 'Backup & Audit', ikon: 'database', grup: 'Pengaturan', roles: ['admin'], tahap: 1 },
  { id: 'migrasi', judul: 'Migrasi Data Lama', ikon: 'upload', grup: 'Pengaturan', roles: ['admin'], tahap: 5 },
  { id: 'akun', judul: 'Akun Saya', ikon: 'user', grup: 'Pengaturan', roles: ['*'], tahap: 1 }
];

/* ---------- Skema tabel (nama tab Google Sheets → kolom) ---------- */
CC.SKEMA = {
  CONFIG: ['id', 'value', 'diubah'],
  USER: ['id', 'username', 'nama', 'nip', 'peran', 'rombel_id', 'hp', 'hash', 'salt', 'foto', 'aktif', 'wajib_ganti', 'dibuat', 'login_terakhir'],
  ROMBEL: ['id', 'nama', 'tingkat', 'jurusan', 'wali_nama', 'wali_nip', 'wali_jk', 'mapel_json', 'urut'],
  SISWA: ['id', 'nis', 'nisn', 'nik', 'nama', 'jk', 'rombel_id', 'status', 'tgl_masuk', 'tempat_lahir', 'tgl_lahir', 'agama',
    'kewarganegaraan', 'anak_ke', 'sdr_kandung', 'sdr_tiri', 'sdr_angkat', 'bahasa', 'gol_darah', 'tinggal_dengan', 'jarak',
    'alamat', 'nama_ayah', 'kerja_ayah', 'nama_ibu', 'kerja_ibu', 'nama_wali', 'kerja_wali', 'hp_ortu', 'foto',
    'tinggi_ganjil', 'tinggi_genap', 'berat_ganjil', 'berat_genap', 'kes_tahun', 'pendengaran', 'penglihatan', 'gigi',
    'asal_sekolah', 'catatan', 'dibuat', 'diubah',
    'status_keluarga', 'telp_rumah', 'alamat_ortu', 'telp_ortu', 'alamat_wali', 'telp_wali', 'kelas_diterima', 'no_kk'],
  NILAI: ['id', 'siswa_id', 'ta', 'semester', 'nilai_json', 'sakit', 'izin', 'alpha', 'ekstra_json', 'keputusan', 'diubah', 'catatan_wali', 'kokurikuler'],
  RAPOR_MAPEL: ['id', 'ta', 'semester', 'rombel_id', 'mapel', 'guru_id', 'jumlah_slm', 'status', 'diubah', 'final_oleh', 'urut', 'capaian', 'katrol_json'],
  NILAI_MAPEL: ['id', 'pengampu_id', 'siswa_id', 'slm_json', 'ns', 'asts', 'asas', 'na', 'predikat', 'diubah', 'oleh', 'capaian'],
  MUTASI: ['id', 'ta', 'tipe', 'no_urut', 'tanggal', 'siswa_id', 'nama', 'jk', 'nis', 'rombel', 'asal_sekolah', 'asal_nis',
    'asal_kelas', 'tgl_setuju', 'no_setuju', 'no_surat_pindah', 'ket_pindah', 'dibuat'],
  REKAP_AWAL: ['id', 'ta', 'rombel_id', 'l', 'p'],
  TARIF: ['id', 'ta', 'nama', 'kategori', 'nominal', 'jatuh_tempo', 'bulanan', 'aktif', 'tingkat'],
  TRANSAKSI: ['id', 'no_kuitansi', 'tanggal', 'siswa_id', 'nama', 'rombel', 'items_json', 'total', 'diterima', 'kembalian',
    'kurang', 'metode', 'catatan', 'kasir_id', 'kasir_nama', 'batal', 'batal_alasan'],
  SPP_BAYAR: ['id', 'siswa_id', 'ta', 'bulan', 'nominal', 'trx_id', 'tanggal', 'tarif_id'],
  PENGELUARAN: ['id', 'no_bukti', 'tanggal', 'kategori_id', 'kategori', 'uraian', 'penerima', 'jumlah', 'metode', 'catatan',
    'kasir_id', 'kasir_nama', 'batal', 'batal_alasan', 'dibuat', 'rincian_json'],
  KATEGORI_KELUAR: ['id', 'nama', 'aktif', 'urut', 'guru'],
  KRITERIA_DISP: ['id', 'nama', 'jenis', 'tipe', 'nilai', 'satu_keluarga', 'keterangan', 'aktif', 'urut'],
  DISPENSASI: ['id', 'siswa_id', 'siswa_nama', 'kriteria_id', 'kriteria_nama', 'jenis', 'tipe', 'nilai', 'satu_keluarga', 'tarif_json',
    'mulai', 'sampai', 'no_sk', 'lampiran', 'catatan', 'status', 'keluarga', 'dibuat', 'oleh', 'diubah', 'akhir_alasan', 'pindah_dari'],
  BUKU: ['id', 'kode', 'judul', 'pengarang', 'penerbit', 'tahun', 'kategori', 'rak', 'total', 'tersedia'],
  ANGGOTA: ['id', 'nip', 'nama', 'kategori', 'jabatan', 'jk', 'hp', 'aktif'],
  PINJAM: ['id', 'anggota_tipe', 'anggota_id', 'anggota_nama', 'buku_id', 'buku_judul', 'tgl_pinjam', 'jatuh_tempo',
    'tgl_kembali', 'status', 'denda'],
  ANTRIAN_NOTIF: ['id', 'kanal', 'tujuan', 'pesan', 'status', 'dibuat', 'dikirim', 'galat', 'nama', 'event', 'ref_id', 'percobaan', 'respon'],
  AUDIT: ['id', 'waktu', 'user_id', 'user_nama', 'aksi', 'ringkas'],
  MIGRASI_LOG: ['id', 'waktu', 'sumber', 'jumlah', 'catatan'],
  ST_TEMPLATE: ['id', 'jenis', 'versi', 'isi', 'diubah', 'oleh']
};
/* Kolom yang diformat teks (@) agar nol di depan & NIP panjang tidak rusak */
CC.KOLOM_TEKS = {
  USER: ['username', 'nip', 'hp'],
  ROMBEL: ['wali_nip'],
  SISWA: ['nis', 'nisn', 'nik', 'hp_ortu', 'tgl_masuk', 'tgl_lahir', 'telp_rumah', 'telp_ortu', 'telp_wali', 'no_kk'],
  DISPENSASI: ['mulai', 'sampai', 'no_sk'],
  MUTASI: ['nis', 'asal_nis', 'tanggal', 'tgl_setuju'],
  BUKU: ['kode'],
  ANGGOTA: ['nip', 'hp'],
  ANTRIAN_NOTIF: ['tujuan'],
  TARIF: ['jatuh_tempo'],
  TRANSAKSI: ['tanggal'],
  SPP_BAYAR: ['tanggal'],
  PENGELUARAN: ['tanggal', 'no_bukti'],
  PINJAM: ['tgl_pinjam', 'jatuh_tempo', 'tgl_kembali']
};

/* ---------- Data bawaan SMA/sederajat ---------- */
CC.MAPEL_SMA = [
  'Pendidikan Agama dan Budi Pekerti', 'Pendidikan Pancasila', 'Bahasa Indonesia', 'Matematika', 'Bahasa Inggris',
  'Sejarah', 'Pendidikan Jasmani, Olahraga, dan Kesehatan', 'Seni Budaya', 'Informatika', 'Fisika', 'Kimia', 'Biologi',
  'Ekonomi', 'Geografi', 'Sosiologi', 'Muatan Lokal'
];
CC.AGAMA = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Khonghucu'];
CC.SEKOLAH_BAWAAN = {
  nama: 'SMA NEGERI 1 ADONARA TENGAH',
  kop1: 'PEMERINTAH PROVINSI NUSA TENGGARA TIMUR',
  kop2: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
  npsn: '69900148', nss: '', status: 'NEGERI', akreditasi: '',
  alamat: 'Jl. Trans Paroki Desa Kenotan', desa: 'Kenotan', kecamatan: 'Adonara Tengah', kota: 'Flores Timur',
  provinsi: 'Nusa Tenggara Timur', kode_pos: '86262', telepon: '', email: 'smanegeri1adonaratengah@gmail.com', website: 'https://sman1adoteng.sch.id',
  logo: '', gambar_kop: '', logo_pemda: '',
  jenjang: 'SEKOLAH MENENGAH ATAS', jenjang_singkat: 'SMA', kementerian: 'KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH',
  tempat_cetak: 'Flores Timur', tanggal_cetak: '',
  kepsek_nama: 'Yosep Tua, S.Pd.', kepsek_nip: '197511212010011011', kepsek_jabatan: 'Kepala Sekolah', kepsek_pangkat: 'Penata Tk I/IIId',
  bendahara_nama: 'Herlina Elbethin Bte Toni', bendahara_nip: '198403052022212047',
  pustakawan_nama: '', pustakawan_nip: '',
  pengawas_nama: '', pengawas_nip: '', pengawas_jabatan: '', pengawas_pangkat: '',
  catatan_kuitansi: 'Simpan kuitansi ini sebagai bukti pembayaran resmi.'
};
CC.ROMBEL_BAWAAN = [
  ['X-E1', 'X', ''], ['X-E2', 'X', ''], ['X-E3', 'X', ''],
  ['XI-F1', 'XI', ''], ['XI-F2', 'XI', ''], ['XI-F3', 'XI', ''],
  ['XII-F4', 'XII', ''], ['XII-F5', 'XII', ''], ['XII-F6', 'XII', '']
];
CC.TINGKAT = ['X', 'XI', 'XII'];

/* ---------- Utilitas ---------- */
CC.galat = function (code, message, fields) { var e = new Error(message); e.code = code; e.fields = fields || null; return e; };
CC.wajib = function (o, daftar) {
  var kosong = {};
  daftar.forEach(function (k) { if (o[k] === undefined || o[k] === null || String(o[k]).trim() === '') kosong[k] = 'Wajib diisi'; });
  if (Object.keys(kosong).length) throw CC.galat('VALIDATION', 'Lengkapi isian yang wajib.', kosong);
};
CC.str = function (v) { return v === null || v === undefined ? '' : String(v).trim(); };
CC.pad = function (n) { return (n < 10 ? '0' : '') + n; };
CC.waktu = function (d) { d = d || CC.env.now(); return d.getFullYear() + '-' + CC.pad(d.getMonth() + 1) + '-' + CC.pad(d.getDate()) + ' ' + CC.pad(d.getHours()) + ':' + CC.pad(d.getMinutes()); };
CC.tanggal = function (d) { d = d || CC.env.now(); return d.getFullYear() + '-' + CC.pad(d.getMonth() + 1) + '-' + CC.pad(d.getDate()); };
CC.json = function (s, def) { if (s && typeof s === 'object') return s; try { return s ? JSON.parse(s) : def; } catch (e) { return def; } };
CC.id = function (awalan) { return (awalan || '') + CC.env.uuid().replace(/-/g, '').slice(0, 12); };
CC.boleh = function (u, roles) { return u && (u.peran === 'admin' || roles.indexOf('*') >= 0 || roles.indexOf(u.peran) >= 0); };
CC.samaAman = function (a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
};
CC.urutRombel = function (a, b) {
  var t = { X: 1, XI: 2, XII: 3 };
  return ((t[a.tingkat] || 9) - (t[b.tingkat] || 9)) || (Number(a.urut || 0) - Number(b.urut || 0)) ||
    String(a.nama).localeCompare(String(b.nama), undefined, { numeric: true });
};

/* ---------- Registry aksi ---------- */
CC.aksi = function (nama, def) { CC.A[nama] = def; };

/* ---------- Token sesi HMAC stateless ---------- */
CC.SESI_JAM = 12;
CC.buatToken = function (u) {
  var now = CC.env.now().getTime();
  var body = CC.env.b64(JSON.stringify({ u: u.id, r: u.peran, n: u.nama, i: now, x: now + CC.SESI_JAM * 3600e3 }));
  return body + '.' + CC.env.hmac(body);
};
CC.verifikasiToken = function (t, sesi) {
  try {
    var p = String(t || '').split('.');
    if (p.length !== 2 || !CC.samaAman(CC.env.hmac(p[0]), p[1])) return null;
    var d = JSON.parse(CC.env.unb64(p[0])), now = CC.env.now().getTime();
    if (!d.x || d.x < now) return null;
    if (d.i < CC.env.revAt(d.u)) return null;                           // sesi dicabut (ganti sandi / nonaktif)
    var u = { id: d.u, peran: d.r, nama: d.n };
    if (sesi && now - d.i > (d.x - d.i) / 2) sesi.tokenBaru = CC.buatToken(u);   // sliding session
    return u;
  } catch (e) { return null; }
};

/* ---------- Pintu eksekusi: RBAC + lock + galat ---------- */
CC.handle = function (req) {
  var a = CC.A[req.action], p = req.payload || {}, ctx = { sesi: {} };
  if (!a) return { ok: false, error: { code: 'VALIDATION', message: 'Aksi tidak dikenal: ' + req.action } };
  if (!a.publik) {
    var u = CC.verifikasiToken(req.token, ctx.sesi);
    if (!u) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi berakhir. Silakan masuk lagi.' } };
    if (!CC.boleh(u, a.roles || ['admin'])) return { ok: false, error: { code: 'FORBIDDEN', message: 'Anda tidak punya akses ke fitur ini.' } };
    ctx.user = u;
  }
  try {
    var data = (a.tulis && a.kunci !== false) ? CC.env.lock(function () { return a.fn(ctx, p); }) : a.fn(ctx, p);
    var res = { ok: true, data: data };
    if (ctx.sesi.tokenBaru) res.tokenBaru = ctx.sesi.tokenBaru;
    return res;
  } catch (e) {
    return { ok: false, error: { code: e.code || 'SERVER', message: e.message || String(e), fields: e.fields || null } };
  }
};

/* ---------- Audit ---------- */
CC.audit = function (ctx, aksi, ringkas) {
  var u = ctx.user || {};
  CC.env.db.insert('AUDIT', [{ id: CC.id('A'), waktu: CC.waktu(), user_id: u.id || '-', user_nama: u.nama || '-', aksi: aksi, ringkas: String(ringkas || '').slice(0, 300) }]);
};

/* ---------- CONFIG (key → JSON) ---------- */
CC.cfg = function (k, def) { var r = CC.env.db.get('CONFIG', k); return r ? CC.json(r.value, def) : def; };
CC.setCfg = function (k, v) {
  var db = CC.env.db, isi = JSON.stringify(v);
  if (db.get('CONFIG', k)) db.update('CONFIG', k, { value: isi, diubah: CC.waktu() });
  else db.insert('CONFIG', [{ id: k, value: isi, diubah: CC.waktu() }]);
};
CC.sekolah = function () { var s = CC.cfg('sekolah', {}); var o = {}; Object.keys(CC.SEKOLAH_BAWAAN).forEach(function (k) { o[k] = s[k] !== undefined ? s[k] : CC.SEKOLAH_BAWAAN[k]; }); return o; };
CC.ta = function () { return CC.cfg('ta', { aktif: '2025/2026', daftar: ['2024/2025', '2025/2026', '2026/2027'] }); };

/* ---------- Bentuk data aman untuk peramban ---------- */
CC.userPublik = function (r) {
  return { id: r.id, username: r.username, nama: r.nama, nip: r.nip, peran: r.peran, rombel_id: r.rombel_id, hp: r.hp, foto: r.foto,
    aktif: String(r.aktif) !== '0', wajib_ganti: String(r.wajib_ganti) === '1', dibuat: r.dibuat, login_terakhir: r.login_terakhir };
};
CC.rombelPublik = function (r) {
  return { id: r.id, nama: r.nama, tingkat: r.tingkat, jurusan: r.jurusan, wali_nama: r.wali_nama, wali_nip: r.wali_nip, wali_jk: r.wali_jk || 'L',
    mapel: CC.json(r.mapel_json, null) || CC.MAPEL_SMA.slice(), urut: Number(r.urut || 0) };
};
CC.menuUntuk = function (u) {
  return CC.MENU.filter(function (m) { return CC.boleh(u, m.roles); })
    .map(function (m) { return { id: m.id, judul: m.judul, ikon: m.ikon, grup: m.grup, segera: m.tahap > CC.TAHAP_AKTIF }; });
};

/* ========================================================================
   AKSI: AUTH
   ======================================================================== */
CC.aksi('auth.login', { publik: true, tulis: true, fn: function (ctx, p) {
  var uname = CC.str(p.username).toLowerCase(), pass = String(p.password || '');
  if (!uname || !pass) throw CC.galat('VALIDATION', 'Isi username dan sandi.');
  var kunciGagal = 'gagal_' + uname, gagal = Number(CC.env.cacheGet(kunciGagal) || 0);
  if (gagal >= 5) throw CC.galat('LOCKED', 'Terlalu banyak percobaan gagal. Coba lagi 15 menit lagi.');
  var u = null;
  var dar = CC.env.darurat();                                           // akses darurat dari Script Properties
  if (dar.user && uname === dar.user) {
    if (CC.samaAman(CC.env.hashPass(pass, dar.salt), dar.hash)) u = { id: 'darurat', username: 'darurat', nama: 'Akses Darurat', peran: 'admin', aktif: '1', wajib_ganti: '0' };
  } else {
    var r = CC.env.db.all('USER').filter(function (x) { return String(x.username).toLowerCase() === uname; })[0];
    if (r && String(r.aktif) !== '0' && CC.samaAman(CC.env.hashPass(pass, r.salt), r.hash)) {
      u = r;
      CC.env.db.update('USER', r.id, { login_terakhir: CC.waktu() });
    }
  }
  if (!u) {
    CC.env.cachePut(kunciGagal, String(gagal + 1), 900);
    throw CC.galat('AUTH_FAILED', 'Username atau sandi salah.');
  }
  CC.env.cachePut(kunciGagal, '0', 1);
  ctx.user = { id: u.id, nama: u.nama };
  CC.audit(ctx, 'auth.login', 'Masuk sebagai ' + (CC.PERAN[u.peran] || u.peran));
  return { token: CC.buatToken(u), me: CC.userPublik(u) };
} });

CC.aksi('auth.boot', { roles: ['*'], fn: function (ctx) {
  var u = ctx.user, me;
  if (u.id === 'darurat') me = { id: 'darurat', username: 'darurat', nama: 'Akses Darurat', peran: 'admin', aktif: true, wajib_ganti: false };
  else { var r = CC.env.db.get('USER', u.id); if (!r || String(r.aktif) === '0') throw CC.galat('AUTH_REQUIRED', 'Akun tidak aktif.'); me = CC.userPublik(r); }
  var s = CC.sekolah();
  return {
    me: me, peranNama: CC.PERAN[me.peran] || me.peran,
    menu: CC.menuUntuk(me),
    sekolah: { nama: s.nama, npsn: s.npsn, logo: s.logo, kota: s.kota },
    ta: CC.ta(),
    rombel: CC.env.db.all('ROMBEL').map(CC.rombelPublik).sort(CC.urutRombel).map(function (r) { return { id: r.id, nama: r.nama, tingkat: r.tingkat }; }),
    versi: CC.VERSI
  };
} });

CC.aksi('auth.gantiSandi', { roles: ['*'], tulis: true, fn: function (ctx, p) {
  if (ctx.user.id === 'darurat') throw CC.galat('VALIDATION', 'Sandi akses darurat hanya bisa diganti dari editor Apps Script (resetAksesDarurat).');
  var r = CC.env.db.get('USER', ctx.user.id);
  if (!r) throw CC.galat('AUTH_REQUIRED', 'Akun tidak ditemukan.');
  if (!CC.samaAman(CC.env.hashPass(String(p.lama || ''), r.salt), r.hash)) throw CC.galat('VALIDATION', 'Sandi lama salah.', { lama: 'Sandi lama salah' });
  CC.cekSandi(p.baru, p.ulang);
  var salt = CC.env.uuid();
  CC.env.db.update('USER', r.id, { salt: salt, hash: CC.env.hashPass(String(p.baru), salt), wajib_ganti: '0' });
  CC.env.revoke(r.id);                                                  // sesi lama di perangkat lain berakhir
  CC.audit(ctx, 'auth.gantiSandi', 'Mengganti sandi sendiri');
  var u = { id: r.id, peran: r.peran, nama: r.nama };
  return { token: CC.buatToken(u) };
} });
CC.cekSandi = function (baru, ulang) {
  baru = String(baru || '');
  if (baru.length < 8) throw CC.galat('VALIDATION', 'Sandi baru minimal 8 karakter.', { baru: 'Minimal 8 karakter' });
  if (!/\d/.test(baru) || !/[A-Za-z]/.test(baru)) throw CC.galat('VALIDATION', 'Sandi baru harus memuat huruf dan angka.', { baru: 'Harus ada huruf dan angka' });
  if (ulang !== undefined && baru !== String(ulang)) throw CC.galat('VALIDATION', 'Ulangi sandi tidak cocok.', { ulang: 'Tidak cocok' });
};

CC.aksi('akun.simpan', { roles: ['*'], tulis: true, fn: function (ctx, p) {
  if (ctx.user.id === 'darurat') throw CC.galat('VALIDATION', 'Akun darurat tidak punya profil.');
  CC.wajib(p, ['nama']);
  CC.env.db.update('USER', ctx.user.id, { nama: CC.str(p.nama), nip: CC.str(p.nip), hp: CC.str(p.hp), foto: CC.str(p.foto) });
  CC.audit(ctx, 'akun.simpan', 'Memperbarui profil sendiri');
  return CC.userPublik(CC.env.db.get('USER', ctx.user.id));
} });

/* ========================================================================
   AKSI: PENGATURAN SEKOLAH & TAHUN AJARAN
   ======================================================================== */
CC.aksi('config.get', { roles: ['admin', 'operator', 'bendahara', 'pustakawan', 'walikelas'], fn: function () {
  return { sekolah: CC.sekolah(), ta: CC.ta() };
} });

CC.aksi('config.simpan', { roles: ['admin'], tulis: true, fn: function (ctx, p) {
  if (p.sekolah) {
    var lama = CC.sekolah(), baru = {};
    Object.keys(CC.SEKOLAH_BAWAAN).forEach(function (k) { baru[k] = p.sekolah[k] !== undefined ? CC.str(p.sekolah[k]) : lama[k]; });
    CC.wajib(baru, ['nama']);
    CC.setCfg('sekolah', baru);
    CC.audit(ctx, 'config.simpan', 'Profil sekolah diperbarui');
  }
  if (p.ta) {
    var daftar = (p.ta.daftar || []).map(CC.str).filter(function (x) { return /^\d{4}\/\d{4}$/.test(x); });
    daftar = daftar.filter(function (x, i) { return daftar.indexOf(x) === i; }).sort();
    if (!daftar.length) throw CC.galat('VALIDATION', 'Minimal satu tahun ajaran (format 2025/2026).');
    var aktif = daftar.indexOf(p.ta.aktif) >= 0 ? p.ta.aktif : daftar[daftar.length - 1];
    CC.setCfg('ta', { aktif: aktif, daftar: daftar });
    CC.audit(ctx, 'config.simpan', 'Tahun ajaran aktif: ' + aktif);
  }
  return { sekolah: CC.sekolah(), ta: CC.ta() };
} });

/* Unggah logo/kop/foto: menulis berkas (Drive / memori demo), tidak memegang lock tabel */
CC.aksi('berkas.unggah', { roles: ['admin', 'operator', 'bendahara', 'pustakawan', 'walikelas'], tulis: true, kunci: false, fn: function (ctx, p) {
  var m = /^data:(image\/(png|jpeg|jpg|webp|gif));base64,/.exec(String(p.dataUrl || ''));
  if (!m) throw CC.galat('VALIDATION', 'Berkas harus gambar PNG, JPG, WEBP, atau GIF.');
  if (String(p.dataUrl).length > 2.8e6) throw CC.galat('VALIDATION', 'Ukuran gambar maksimal 2 MB.');
  return CC.env.simpanBerkas(p.dataUrl, CC.str(p.nama) || 'berkas');
} });

/* ========================================================================
   AKSI: ROMBEL & WALI KELAS
   ======================================================================== */
CC.aksi('rombel.list', { roles: ['*'], fn: function () {
  var db = CC.env.db, jml = {};
  db.all('SISWA').forEach(function (s) { if (s.status === 'aktif' || !s.status) jml[s.rombel_id] = (jml[s.rombel_id] || 0) + 1; });
  return db.all('ROMBEL').map(CC.rombelPublik).sort(CC.urutRombel).map(function (r) { r.jumlah = jml[r.id] || 0; return r; });
} });

CC.aksi('rombel.simpan', { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['nama', 'tingkat']);
  var db = CC.env.db, nama = CC.str(p.nama).toUpperCase(), id = CC.str(p.id);
  if (CC.TINGKAT.indexOf(p.tingkat) < 0) throw CC.galat('VALIDATION', 'Tingkat harus X, XI, atau XII.', { tingkat: 'Pilih X, XI, atau XII' });
  var bentrok = db.all('ROMBEL').filter(function (r) { return r.nama.toUpperCase() === nama && r.id !== id; })[0];
  if (bentrok) throw CC.galat('VALIDATION', 'Rombel ' + nama + ' sudah ada.', { nama: 'Nama sudah dipakai' });
  var mapel = Array.isArray(p.mapel) ? p.mapel.map(CC.str).filter(Boolean) : null;
  var isi = { nama: nama, tingkat: p.tingkat, jurusan: CC.str(p.jurusan), wali_nama: CC.str(p.wali_nama), wali_nip: CC.str(p.wali_nip),
    wali_jk: p.wali_jk === 'P' ? 'P' : 'L', urut: Number(p.urut || 0) };
  if (mapel) isi.mapel_json = JSON.stringify(mapel);
  if (id && db.get('ROMBEL', id)) db.update('ROMBEL', id, isi);
  else { id = CC.id('R'); isi.id = id; if (!mapel) isi.mapel_json = JSON.stringify(CC.MAPEL_SMA); db.insert('ROMBEL', [isi]); }
  CC.audit(ctx, 'rombel.simpan', 'Rombel ' + nama);
  return CC.rombelPublik(db.get('ROMBEL', id));
} });

CC.aksi('rombel.hapus', { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, r = db.get('ROMBEL', p.id);
  if (!r) throw CC.galat('NOT_FOUND', 'Rombel tidak ditemukan.');
  var ada = db.all('SISWA').filter(function (s) { return s.rombel_id === r.id && (s.status === 'aktif' || !s.status); }).length;
  if (ada) throw CC.galat('VALIDATION', 'Rombel ' + r.nama + ' masih berisi ' + ada + ' siswa aktif. Pindahkan siswanya dulu.');
  db.remove('ROMBEL', r.id);
  CC.audit(ctx, 'rombel.hapus', 'Rombel ' + r.nama);
  return { id: r.id };
} });

/* Impor rombel dari Excel: baris {nama, tingkat, jurusan, wali_nama, wali_nip, wali_jk}. Upsert berdasarkan nama. */
CC.aksi('rombel.impor', { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, baris = (p.baris || []).slice(0, 500), tambah = 0, ubah = 0, lewati = [];
  var baku = CC.rombelBaku || function (s) { return CC.str(s).toUpperCase(); };
  var peta = {}; db.all('ROMBEL').forEach(function (r) { peta[baku(r.nama)] = r; });
  baris.forEach(function (b, i) {
    var nama = baku(b.nama), tk = CC.str(b.tingkat).toUpperCase();
    if (!nama) return;
    if (CC.TINGKAT.indexOf(tk) < 0) { var m = /^(XII|XI|X)\b/.exec(nama); tk = m ? m[1] : ''; }
    if (!tk) { lewati.push('Baris ' + (i + 2) + ': tingkat tidak dikenali'); return; }
    var isi = { tingkat: tk };
    ['jurusan', 'wali_nama', 'wali_nip'].forEach(function (k) { if (CC.str(b[k])) isi[k] = CC.str(b[k]); });   // kolom kosong tidak menghapus isian lama
    if (CC.str(b.wali_jk)) isi.wali_jk = CC.str(b.wali_jk).toUpperCase().charAt(0) === 'P' ? 'P' : 'L';
    if (peta[nama]) { db.update('ROMBEL', peta[nama].id, isi); ubah++; }
    else { isi.id = CC.id('R'); isi.nama = nama; ['jurusan', 'wali_nama', 'wali_nip'].forEach(function (k) { if (isi[k] === undefined) isi[k] = ''; }); if (!isi.wali_jk) isi.wali_jk = 'L'; isi.mapel_json = JSON.stringify(CC.MAPEL_SMA); isi.urut = 0; db.insert('ROMBEL', [isi]); peta[nama] = isi; tambah++; }
  });
  CC.audit(ctx, 'rombel.impor', tambah + ' baru, ' + ubah + ' diperbarui');
  return { tambah: tambah, ubah: ubah, lewati: lewati };
} });

/* ========================================================================
   AKSI: PENGGUNA
   ======================================================================== */
CC.aksi('user.list', { roles: ['admin'], fn: function () {
  return CC.env.db.all('USER').map(CC.userPublik).sort(function (a, b) { return a.nama.localeCompare(b.nama); });
} });

CC.sandiAcak = function () {
  var h = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', s = '', u = CC.env.uuid().replace(/-/g, '') + CC.env.uuid().replace(/-/g, '');
  for (var i = 0; i < 10; i++) s += h[parseInt(u.substr(i * 2, 2), 16) % h.length];
  return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : s.slice(0, 9) + '7';
};

CC.aksi('user.simpan', { roles: ['admin'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['username', 'nama', 'peran']);
  var db = CC.env.db, id = CC.str(p.id), uname = CC.str(p.username).toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(uname)) throw CC.galat('VALIDATION', 'Username 3–30 huruf kecil, angka, titik, atau garis.', { username: 'Format tidak valid' });
  if (uname === 'darurat') throw CC.galat('VALIDATION', 'Username "darurat" dicadangkan sistem.', { username: 'Dicadangkan' });
  if (!CC.PERAN[p.peran]) throw CC.galat('VALIDATION', 'Peran tidak dikenal.', { peran: 'Pilih peran' });
  if (p.peran === 'walikelas' && !CC.str(p.rombel_id)) throw CC.galat('VALIDATION', 'Wali kelas harus memilih rombel.', { rombel_id: 'Pilih rombel' });
  var dup = db.all('USER').filter(function (r) { return String(r.username).toLowerCase() === uname && r.id !== id; })[0];
  if (dup) throw CC.galat('VALIDATION', 'Username sudah dipakai.', { username: 'Sudah dipakai' });
  var isi = { username: uname, nama: CC.str(p.nama), nip: CC.str(p.nip), peran: p.peran, rombel_id: p.peran === 'walikelas' ? CC.str(p.rombel_id) : '',
    hp: CC.str(p.hp), aktif: p.aktif === false ? '0' : '1' };
  var sandi = null;
  if (id && db.get('USER', id)) {
    if (id === ctx.user.id && (isi.peran !== 'admin' || isi.aktif === '0')) throw CC.galat('VALIDATION', 'Anda tidak bisa menurunkan peran atau menonaktifkan akun sendiri.');
    var lama = db.get('USER', id);
    db.update('USER', id, isi);
    if (lama.peran !== isi.peran || isi.aktif === '0') CC.env.revoke(id);   // peran berubah → sesi lama berakhir
  } else {
    sandi = CC.str(p.sandi) || CC.sandiAcak();
    CC.cekSandi(sandi);
    var salt = CC.env.uuid();
    id = CC.id('U');
    isi.id = id; isi.salt = salt; isi.hash = CC.env.hashPass(sandi, salt); isi.wajib_ganti = '1'; isi.dibuat = CC.waktu(); isi.foto = '';
    db.insert('USER', [isi]);
  }
  CC.audit(ctx, 'user.simpan', (sandi ? 'Menambah' : 'Mengubah') + ' pengguna ' + uname + ' (' + CC.PERAN[p.peran] + ')');
  return { user: CC.userPublik(db.get('USER', id)), sandiAwal: sandi };
} });

/* Impor pengguna dari Excel. cek=true: hanya periksa (tidak menulis). Username yang sudah ada diperbarui tanpa mengubah sandi. */
CC.PERAN_ALIAS = { admin: 'admin', administrator: 'admin', operator: 'operator', 'operator tu': 'operator', tu: 'operator', bendahara: 'bendahara', pustakawan: 'pustakawan',
  'wali kelas': 'walikelas', walikelas: 'walikelas', wali: 'walikelas', guru: 'guru', 'guru mapel': 'guru', 'guru mata pelajaran': 'guru' };
CC.aksi('user.impor', { roles: ['admin'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, baris = (p.baris || []).slice(0, 300), cek = !!p.cek, hasil = [], tambah = 0, ubah = 0, sandiBaru = [];
  var peta = {}; db.all('USER').forEach(function (u) { peta[String(u.username).toLowerCase()] = u; });
  var baku = CC.rombelBaku || function (s) { return CC.str(s).toUpperCase(); };
  var rombel = {}; db.all('ROMBEL').forEach(function (r) { rombel[baku(r.nama)] = r; });
  var dipakai = {};
  baris.forEach(function (b, i) {
    var no = i + 2, uname = CC.str(b.username).toLowerCase(), nama = CC.str(b.nama), peran = CC.PERAN_ALIAS[CC.str(b.peran).toLowerCase().replace(/\s+/g, ' ')] || '';
    var r = { baris: no, username: uname, nama: nama, peran: peran, status: '', alasan: '' };
    var gagal = function (m) { r.status = 'gagal'; r.alasan = m; hasil.push(r); };
    if (!uname && !nama) return;
    if (!/^[a-z0-9._-]{3,30}$/.test(uname)) return gagal('Username 3–30 huruf kecil/angka/titik');
    if (uname === 'darurat') return gagal('Username "darurat" dicadangkan');
    if (dipakai[uname]) return gagal('Username dobel dengan baris ' + dipakai[uname]);
    dipakai[uname] = no;
    if (!nama) return gagal('Nama kosong');
    if (!peran) return gagal('Peran "' + CC.str(b.peran) + '" tidak dikenal');
    var rb = null;
    if (peran === 'walikelas') { rb = rombel[baku(b.rombel)]; if (!rb) return gagal(CC.str(b.rombel) ? 'Rombel ' + CC.str(b.rombel) + ' tidak ada' : 'Wali kelas wajib mengisi rombel'); }
    r.rombel = rb ? rb.nama : '';
    var lama = peta[uname], isi = { nama: nama, peran: peran, rombel_id: rb ? rb.id : '' };
    if (CC.str(b.nip)) isi.nip = CC.str(b.nip);
    if (CC.str(b.hp)) isi.hp = CC.str(b.hp);
    if (lama) {
      if (lama.id === ctx.user.id && peran !== 'admin') return gagal('Tidak bisa menurunkan peran akun sendiri');
      r.status = 'ubah';
      if (!cek) { db.update('USER', lama.id, isi); if (lama.peran !== peran) CC.env.revoke(lama.id); }
      ubah++;
    } else {
      var sandi = CC.str(b.sandi);
      if (sandi) { try { CC.cekSandi(sandi); } catch (e) { return gagal('Sandi: ' + e.message); } }
      r.status = 'baru';
      if (!cek) {
        sandi = sandi || CC.sandiAcak();
        var salt = CC.env.uuid();
        isi.id = CC.id('U'); isi.username = uname; isi.salt = salt; isi.hash = CC.env.hashPass(sandi, salt); isi.wajib_ganti = '1'; isi.aktif = '1'; isi.dibuat = CC.waktu(); isi.foto = '';
        if (isi.nip === undefined) isi.nip = ''; if (isi.hp === undefined) isi.hp = ''; isi.login_terakhir = '';
        db.insert('USER', [isi]); peta[uname] = isi;
        sandiBaru.push({ username: uname, nama: nama, peran: CC.PERAN[peran], sandi: sandi });
      }
      tambah++;
    }
    hasil.push(r);
  });
  if (!cek && (tambah || ubah)) CC.audit(ctx, 'user.impor', tambah + ' pengguna baru, ' + ubah + ' diperbarui');
  return { cek: cek, tambah: tambah, ubah: ubah, gagal: hasil.filter(function (x) { return x.status === 'gagal'; }).length, baris: hasil, sandi: sandiBaru };
} });

CC.aksi('user.resetSandi', { roles: ['admin'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, r = db.get('USER', p.id);
  if (!r) throw CC.galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
  var sandi = CC.sandiAcak(), salt = CC.env.uuid();
  db.update('USER', r.id, { salt: salt, hash: CC.env.hashPass(sandi, salt), wajib_ganti: '1' });
  CC.env.revoke(r.id);
  CC.audit(ctx, 'user.resetSandi', 'Reset sandi ' + r.username);
  return { sandiAwal: sandi };
} });

CC.aksi('user.hapus', { roles: ['admin'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, r = db.get('USER', p.id);
  if (!r) throw CC.galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
  if (r.id === ctx.user.id) throw CC.galat('VALIDATION', 'Anda tidak bisa menghapus akun sendiri.');
  var admin = db.all('USER').filter(function (x) { return x.peran === 'admin' && String(x.aktif) !== '0' && x.id !== r.id; });
  if (r.peran === 'admin' && !admin.length) throw CC.galat('VALIDATION', 'Minimal harus ada satu Administrator aktif.');
  db.remove('USER', r.id);
  CC.env.revoke(r.id);
  CC.audit(ctx, 'user.hapus', 'Menghapus pengguna ' + r.username);
  return { id: r.id };
} });

/* ========================================================================
   AKSI: DASBOR TERPADU (angka nyata dari semua tabel)
   ======================================================================== */
CC.aksi('dash.data', { roles: ['*'], fn: function (ctx) {
  var db = CC.env.db, u = ctx.user, ta = CC.ta().aktif, now = CC.env.now(), bulanIni = CC.tanggal(now).slice(0, 7);
  var lihat = function (roles) { return CC.boleh(u, roles); };
  var out = { ta: ta, peran: u.peran, kartu: [], grafik: {} };
  var rombel = db.all('ROMBEL').map(CC.rombelPublik).sort(CC.urutRombel);
  var siswa = db.all('SISWA').filter(function (s) { return s.status === 'aktif' || !s.status; });
  if (u.peran === 'walikelas') {
    var me = db.get('USER', u.id) || {};
    siswa = siswa.filter(function (s) { return s.rombel_id === me.rombel_id; });
    rombel = rombel.filter(function (r) { return r.id === me.rombel_id; });
  }
  if (lihat(['operator', 'walikelas', 'bendahara', 'pustakawan'])) {
    var L = siswa.filter(function (s) { return s.jk === 'L'; }).length;
    out.kartu.push({ id: 'siswa', judul: 'Siswa aktif', nilai: siswa.length, sub: L + ' L · ' + (siswa.length - L) + ' P', ikon: 'users', warna: 'biru' });
    out.kartu.push({ id: 'rombel', judul: 'Rombel', nilai: rombel.length, sub: 'TA ' + ta, ikon: 'grid', warna: 'ungu' });
    out.grafik.perRombel = rombel.map(function (r) {
      var isi = siswa.filter(function (s) { return s.rombel_id === r.id; });
      var l = isi.filter(function (s) { return s.jk === 'L'; }).length;
      return { label: r.nama, l: l, p: isi.length - l };
    });
    out.grafik.gender = { l: L, p: siswa.length - L };
  }
  if (lihat(['operator'])) {
    var mut = db.all('MUTASI').filter(function (m) { return m.ta === ta; });
    out.kartu.push({ id: 'mutasi', judul: 'Mutasi TA ini', nilai: mut.length, sub: mut.filter(function (m) { return m.tipe === 'masuk'; }).length + ' masuk · ' + mut.filter(function (m) { return m.tipe === 'keluar'; }).length + ' keluar', ikon: 'swap', warna: 'teal' });
  }
  if (lihat(['bendahara'])) {
    var trx = db.all('TRANSAKSI').filter(function (t) { return String(t.batal) !== '1'; });
    var kasBulan = trx.filter(function (t) { return String(t.tanggal).slice(0, 7) === bulanIni; }).reduce(function (a, t) { return a + Number(t.diterima || 0) - Number(t.kembalian || 0); }, 0);
    out.kartu.push({ id: 'kas', judul: 'Kas bulan ini', nilai: kasBulan, uang: true, sub: trx.filter(function (t) { return String(t.tanggal).slice(0, 7) === bulanIni; }).length + ' transaksi', ikon: 'cash', warna: 'hijau' });
    var perBulan = {}; trx.forEach(function (t) { var b = String(t.tanggal).slice(0, 7); perBulan[b] = (perBulan[b] || 0) + Number(t.diterima || 0) - Number(t.kembalian || 0); });
    var seri = []; for (var i = 5; i >= 0; i--) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1), k = d.getFullYear() + '-' + CC.pad(d.getMonth() + 1); seri.push({ label: k, nilai: perBulan[k] || 0 }); }
    out.grafik.kas = seri;
  }
  if (lihat(['pustakawan'])) {
    var pin = db.all('PINJAM').filter(function (x) { return x.status !== 'Dikembalikan'; }), hari = CC.tanggal(now);
    var telat = pin.filter(function (x) { return x.jatuh_tempo && x.jatuh_tempo < hari; }).length;
    out.kartu.push({ id: 'pinjam', judul: 'Buku dipinjam', nilai: pin.length, sub: telat + ' terlambat', ikon: 'library', warna: telat ? 'merah' : 'oranye' });
  }
  if (CC.kartuRapor && lihat(['operator', 'walikelas', 'guru'])) CC.kartuRapor(ctx, out);
  if (lihat(['admin'])) {
    out.kartu.push({ id: 'pengguna', judul: 'Pengguna aktif', nilai: db.all('USER').filter(function (x) { return String(x.aktif) !== '0'; }).length, sub: 'akun AKSARA', ikon: 'shield', warna: 'abu' });
    out.aktivitas = db.all('AUDIT').slice(-8).reverse().map(function (a) { return { waktu: a.waktu, user: a.user_nama, aksi: a.aksi, ringkas: a.ringkas }; });
  }
  return out;
} });

/* ========================================================================
   AKSI: SISTEM (audit, backup)
   ======================================================================== */
CC.aksi('audit.list', { roles: ['admin'], fn: function (ctx, p) {
  var q = CC.str(p.q).toLowerCase(), rows = CC.env.db.all('AUDIT');
  if (q) rows = rows.filter(function (a) { return (a.user_nama + ' ' + a.aksi + ' ' + a.ringkas).toLowerCase().indexOf(q) >= 0; });
  return { total: rows.length, baris: rows.slice(-300).reverse() };
} });

CC.aksi('backup.json', { roles: ['admin'], fn: function () {
  var out = { aplikasi: 'AKSARA', versi: CC.VERSI, dibuat: CC.waktu(), tabel: {} };
  Object.keys(CC.SKEMA).forEach(function (t) {
    out.tabel[t] = CC.env.db.all(t).map(function (r) { var o = {}; CC.SKEMA[t].forEach(function (k) { if (t === 'USER' && (k === 'hash' || k === 'salt')) return; o[k] = r[k]; }); return o; });
  });
  return out;
} });

CC.aksi('backup.drive', { roles: ['admin'], tulis: true, kunci: false, fn: function (ctx) {
  var r = CC.env.salinDatabase();
  CC.env.lock(function () { CC.audit(ctx, 'backup.drive', 'Salinan database dibuat: ' + r.nama); });
  return r;
} });

/* ========================================================================
   SEED: isi awal (dipanggil setup server & mode demo). Idempoten.
   ======================================================================== */
CC.seed = function (opsi) {
  opsi = opsi || {};
  var db = CC.env.db, hasil = {};
  if (!db.get('CONFIG', 'sekolah')) CC.setCfg('sekolah', CC.SEKOLAH_BAWAAN);
  if (!db.get('CONFIG', 'ta')) {                     // TA aktif mengikuti tanggal setup (Juli = awal TA)
    var kini = CC.env.now(), y0 = kini.getMonth() >= 6 ? kini.getFullYear() : kini.getFullYear() - 1, daftar = [];
    for (var y = y0 - 2; y <= y0 + 2; y++) daftar.push(y + '/' + (y + 1));
    CC.setCfg('ta', { aktif: y0 + '/' + (y0 + 1), daftar: daftar });
  }
  if (!db.all('ROMBEL').length) {
    db.insert('ROMBEL', CC.ROMBEL_BAWAAN.map(function (r, i) {
      return { id: CC.id('R'), nama: r[0], tingkat: r[1], jurusan: r[2], wali_nama: '', wali_nip: '', wali_jk: 'L', mapel_json: JSON.stringify(CC.MAPEL_SMA), urut: i };
    }));
  }
  if (!db.all('USER').length) {
    var sandi = opsi.sandiAdmin || CC.sandiAcak(), salt = CC.env.uuid();
    db.insert('USER', [{ id: CC.id('U'), username: 'admin', nama: 'Administrator', nip: '', peran: 'admin', rombel_id: '', hp: '',
      hash: CC.env.hashPass(sandi, salt), salt: salt, foto: '', aktif: '1', wajib_ganti: opsi.wajibGanti === false ? '0' : '1', dibuat: CC.waktu(), login_terakhir: '' }]);
    hasil.sandiAdmin = sandi;
  }
  if (CC.KRITERIA_DISP_BAWAAN && CC.SKEMA.KRITERIA_DISP && !db.all('KRITERIA_DISP').length) db.insert('KRITERIA_DISP', CC.kriteriaBawaan());
  return hasil;
};

/* Keluar: cabut semua sesi pengguna ini (token lama tidak berlaku lagi) */
CC.aksi('auth.logout', { roles: ['*'], tulis: true, kunci: false, fn: function (ctx) {
  if (ctx.user.id !== 'darurat') CC.env.revoke(ctx.user.id);
  return { keluar: true };
} });
