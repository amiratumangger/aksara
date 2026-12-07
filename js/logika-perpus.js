/* ==========================================================================
   AKSARA — Logika Perpustakaan (Tahap 4): katalog buku, anggota (siswa diambil
   langsung dari Buku Induk, guru/staf di tab ANGGOTA), peminjaman, pengembalian,
   perpanjangan, denda, dan pengaturan kartu anggota.
   Stok "tersedia" selalu dihitung ulang dari peminjaman aktif (tidak bisa selisih).
   ========================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
CC.A = CC.A || {};

CC.PERPUS_BAWAAN = { lama_pinjam: 7, maks_pinjam: 3, denda_per_hari: 0, kartu_bg: '', kartu_judul: 'KARTU ANGGOTA PERPUSTAKAAN', kartu_warna: '#1e3a8a' };
CC.KATEGORI_BUKU = ['Pelajaran', 'Fiksi', 'Nonfiksi', 'Referensi', 'Agama', 'Sains', 'Sejarah', 'Bahasa', 'Majalah', 'Lainnya'];
CC.perpusCfg = function () { var c = CC.cfg('perpus', {}), o = {}; Object.keys(CC.PERPUS_BAWAAN).forEach(function (k) { o[k] = c[k] !== undefined && c[k] !== '' ? c[k] : CC.PERPUS_BAWAAN[k]; }); return o; };
CC.tambahHari = function (tgl, n) { var d = new Date(String(tgl).slice(0, 10) + 'T00:00:00'); d.setDate(d.getDate() + Number(n || 0)); return CC.tanggal(d); };
CC.selisihHari = function (a, b) { return Math.round((new Date(String(b).slice(0, 10) + 'T00:00:00') - new Date(String(a).slice(0, 10) + 'T00:00:00')) / 864e5); };
CC.pinjamAktif = function (p) { return p.status !== 'Dikembalikan'; };

/* Hitung stok tersedia per buku dari peminjaman aktif */
CC.petaDipinjam = function () { var o = {}; CC.env.db.all('PINJAM').forEach(function (p) { if (CC.pinjamAktif(p) && p.buku_id) o[p.buku_id] = (o[p.buku_id] || 0) + 1; }); return o; };
CC.bukuPublik = function (b, dip) {
  var total = Number(b.total || 0), keluar = (dip || {})[b.id] || 0;
  return { id: b.id, kode: b.kode, judul: b.judul, pengarang: b.pengarang, penerbit: b.penerbit, tahun: b.tahun, kategori: b.kategori, rak: b.rak, total: total, dipinjam: keluar, tersedia: Math.max(0, total - keluar) };
};
CC.sinkronStok_ = function (ids) {
  var db = CC.env.db, dip = CC.petaDipinjam();
  ids.forEach(function (id) { var b = db.get('BUKU', id); if (b) { var t = Math.max(0, Number(b.total || 0) - (dip[id] || 0)); if (Number(b.tersedia) !== t) db.update('BUKU', id, { tersedia: t }); } });
};

/* ---------- Pengaturan ---------- */
CC.A['perpus.config'] = { roles: ['pustakawan'], fn: function () { var o = CC.perpusCfg(); o.kategori = CC.KATEGORI_BUKU; return o; } };
CC.A['perpus.simpan'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  var l = CC.perpusCfg(), b = {
    lama_pinjam: Math.min(60, Math.max(1, Math.round(Number(p.lama_pinjam) || l.lama_pinjam))),
    maks_pinjam: Math.min(20, Math.max(1, Math.round(Number(p.maks_pinjam) || l.maks_pinjam))),
    denda_per_hari: Math.max(0, Math.round(Number(String(p.denda_per_hari).replace(/[^\d]/g, '')) || 0)),
    kartu_bg: p.kartu_bg === undefined ? l.kartu_bg : CC.str(p.kartu_bg),
    kartu_judul: CC.str(p.kartu_judul) || l.kartu_judul, kartu_warna: /^#[0-9a-f]{6}$/i.test(p.kartu_warna || '') ? p.kartu_warna : l.kartu_warna
  };
  if (b.kartu_bg && !(/^https:\/\//.test(b.kartu_bg) && b.kartu_bg.length < 500) && !(/^data:image\//.test(b.kartu_bg) && b.kartu_bg.length < 45000)) throw CC.galat('VALIDATION', 'Latar kartu harus gambar yang diunggah (maks. ±30 KB bila tanpa Drive).');
  CC.setCfg('perpus', b); CC.audit(ctx, 'perpus.simpan', 'Pengaturan perpustakaan diperbarui');
  return CC.perpusCfg();
} };

/* ---------- Buku ---------- */
CC.A['buku.list'] = { roles: ['pustakawan'], fn: function () {
  var dip = CC.petaDipinjam();
  return CC.env.db.all('BUKU').map(function (b) { return CC.bukuPublik(b, dip); }).sort(function (a, b) { return String(a.kode).localeCompare(String(b.kode), undefined, { numeric: true }); });
} };
CC.kodeBukuBaru = function () {
  var maks = 0; CC.env.db.all('BUKU').forEach(function (b) { var m = /^B(\d+)$/.exec(b.kode || ''); if (m) maks = Math.max(maks, Number(m[1])); });
  return 'B' + ('0000' + (maks + 1)).slice(-4);
};
CC.isiBuku = function (p, lama) {
  var total = Math.round(Number(p.total));
  if (!(total >= 1)) throw CC.galat('VALIDATION', 'Jumlah eksemplar minimal 1.', { total: 'Minimal 1' });
  return { kode: CC.str(p.kode) || (lama && lama.kode) || CC.kodeBukuBaru(), judul: CC.str(p.judul), pengarang: CC.str(p.pengarang), penerbit: CC.str(p.penerbit),
    tahun: CC.str(p.tahun).replace(/[^\d]/g, '').slice(0, 4), kategori: CC.str(p.kategori) || 'Lainnya', rak: CC.str(p.rak), total: total };
};
CC.A['buku.simpan'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['judul']);
  var db = CC.env.db, id = CC.str(p.id), lama = id ? db.get('BUKU', id) : null, isi = CC.isiBuku(p, lama), dip = CC.petaDipinjam();
  if (db.all('BUKU').some(function (b) { return b.kode.toLowerCase() === isi.kode.toLowerCase() && b.id !== id; })) throw CC.galat('VALIDATION', 'Kode buku ' + isi.kode + ' sudah dipakai.', { kode: 'Sudah dipakai' });
  if (lama && isi.total < (dip[id] || 0)) throw CC.galat('VALIDATION', 'Eksemplar tidak boleh kurang dari yang sedang dipinjam (' + dip[id] + ').', { total: 'Terlalu kecil' });
  isi.tersedia = isi.total - (dip[id] || 0);
  if (lama) db.update('BUKU', id, isi); else { id = CC.id('K'); isi.id = id; db.insert('BUKU', [isi]); }
  CC.audit(ctx, 'buku.simpan', isi.kode + ' ' + isi.judul);
  return CC.bukuPublik(db.get('BUKU', id), dip);
} };
CC.A['buku.hapus'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, b = db.get('BUKU', p.id); if (!b) throw CC.galat('NOT_FOUND', 'Buku tidak ditemukan.');
  if (CC.petaDipinjam()[b.id]) throw CC.galat('VALIDATION', 'Buku masih dipinjam. Kembalikan dulu sebelum menghapus.');
  db.remove('BUKU', b.id); CC.audit(ctx, 'buku.hapus', b.kode + ' ' + b.judul);
  return { id: b.id };
} };
/* Impor Excel: kunci = kode buku (ada → diperbarui, belum ada → ditambah) */
CC.A['buku.impor'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, perKode = {}, baru = 0, ubah = 0, galat = [];
  db.all('BUKU').forEach(function (b) { perKode[String(b.kode).toLowerCase()] = b; });
  var dip = CC.petaDipinjam(), tambah = [];
  (p.baris || []).slice(0, 3000).forEach(function (r, i) {
    try {
      if (!CC.str(r.judul)) throw new Error('judul kosong');
      var lama = r.kode ? perKode[String(r.kode).toLowerCase()] : null, isi = CC.isiBuku(r, lama);
      if (!r.kode) { isi.kode = 'B' + ('0000' + (Number(CC.kodeBukuBaru().slice(1)) + tambah.length)).slice(-4); }
      if (lama) { isi.total = Math.max(isi.total, dip[lama.id] || 0); isi.tersedia = isi.total - (dip[lama.id] || 0); db.update('BUKU', lama.id, isi); ubah++; }
      else { isi.id = CC.id('K'); isi.tersedia = isi.total; tambah.push(isi); perKode[isi.kode.toLowerCase()] = isi; baru++; }
    } catch (e) { galat.push('Baris ' + (i + 2) + ': ' + (e.message || e)); }
  });
  if (tambah.length) db.insert('BUKU', tambah);
  CC.audit(ctx, 'buku.impor', baru + ' baru, ' + ubah + ' diperbarui');
  return { baru: baru, ubah: ubah, galat: galat.slice(0, 30) };
} };

/* ---------- Anggota: siswa (dari Buku Induk) + guru/staf ---------- */
CC.A['anggota.list'] = { roles: ['pustakawan'], fn: function () {
  var db = CC.env.db, rb = {}, aktif = {};
  db.all('ROMBEL').forEach(function (r) { rb[r.id] = r.nama; });
  db.all('PINJAM').forEach(function (p) { if (CC.pinjamAktif(p)) aktif[p.anggota_id] = (aktif[p.anggota_id] || 0) + 1; });
  var siswa = db.all('SISWA').filter(CC.siswaAktif).map(function (s) {
    return { id: s.id, tipe: 'siswa', no: s.nis || s.nisn || '', nama: s.nama, jk: s.jk, ket: rb[s.rombel_id] || '-', rombel_id: s.rombel_id, hp: s.hp_ortu || '', foto: s.foto || '', pinjam: aktif[s.id] || 0, aktif: true };
  }).sort(CC.urutNama);
  var lain = db.all('ANGGOTA').map(function (a) {
    return { id: a.id, tipe: (a.kategori || 'Guru').toLowerCase() === 'staf' ? 'staf' : 'guru', kategori: a.kategori || 'Guru', no: a.nip || '', nama: a.nama, jk: a.jk, ket: a.jabatan || a.kategori || '', hp: a.hp || '', pinjam: aktif[a.id] || 0, aktif: String(a.aktif) !== '0' };
  }).sort(CC.urutNama);
  return { siswa: siswa, lain: lain };
} };
CC.A['anggota.simpan'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  CC.wajib(p, ['nama']);
  var db = CC.env.db, id = CC.str(p.id), isi = { nip: CC.str(p.nip), nama: CC.str(p.nama), kategori: p.kategori === 'Staf' ? 'Staf' : 'Guru', jabatan: CC.str(p.jabatan),
    jk: p.jk === 'P' ? 'P' : 'L', hp: CC.hp08 ? CC.hp08(p.hp) : CC.str(p.hp), aktif: p.aktif === false ? '0' : '1' };
  if (id && db.get('ANGGOTA', id)) db.update('ANGGOTA', id, isi); else { id = CC.id('G'); isi.id = id; db.insert('ANGGOTA', [isi]); }
  CC.audit(ctx, 'anggota.simpan', isi.kategori + ' ' + isi.nama);
  return { id: id };
} };
CC.A['anggota.hapus'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, a = db.get('ANGGOTA', p.id); if (!a) throw CC.galat('NOT_FOUND', 'Anggota tidak ditemukan.');
  if (db.all('PINJAM').some(function (x) { return x.anggota_id === a.id && CC.pinjamAktif(x); })) throw CC.galat('VALIDATION', a.nama + ' masih meminjam buku.');
  db.remove('ANGGOTA', a.id); CC.audit(ctx, 'anggota.hapus', a.nama);
  return { id: a.id };
} };

/* ---------- Peminjaman ---------- */
CC.pinjamPublik = function (p, hari, denda) {
  var aktif = CC.pinjamAktif(p), telat = aktif ? Math.max(0, CC.selisihHari(p.jatuh_tempo, hari)) : Math.max(0, CC.selisihHari(p.jatuh_tempo, p.tgl_kembali || p.jatuh_tempo));
  return { id: p.id, anggota_tipe: p.anggota_tipe, anggota_id: p.anggota_id, anggota_nama: p.anggota_nama, buku_id: p.buku_id, buku_judul: p.buku_judul, tgl_pinjam: p.tgl_pinjam, jatuh_tempo: p.jatuh_tempo,
    tgl_kembali: p.tgl_kembali || '', status: aktif ? (telat > 0 ? 'Terlambat' : 'Dipinjam') : 'Dikembalikan', hari_telat: telat, denda: aktif ? telat * (denda || 0) : Number(p.denda || 0) };
};
CC.A['pinjam.list'] = { roles: ['pustakawan'], fn: function (ctx, p) {
  var hari = CC.tanggal(), c = CC.perpusCfg(), status = CC.str(p.status) || 'aktif', dari = CC.str(p.dari), sampai = CC.str(p.sampai);
  var rows = CC.env.db.all('PINJAM').filter(function (x) {
    if (status === 'aktif') return CC.pinjamAktif(x);
    return (!dari || x.tgl_pinjam >= dari) && (!sampai || x.tgl_pinjam <= sampai);
  }).map(function (x) { return CC.pinjamPublik(x, hari, c.denda_per_hari); });
  return rows.sort(function (a, b) { return b.tgl_pinjam.localeCompare(a.tgl_pinjam) || a.anggota_nama.localeCompare(b.anggota_nama); });
} };
CC.A['pinjam.buat'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, c = CC.perpusCfg(), tipe = p.anggota_tipe === 'siswa' ? 'siswa' : 'guru', ang;
  if (tipe === 'siswa') { var s = db.get('SISWA', p.anggota_id); if (!s || !CC.siswaAktif(s)) throw CC.galat('VALIDATION', 'Siswa tidak aktif atau tidak ditemukan.'); ang = { id: s.id, nama: s.nama }; }
  else { var a = db.get('ANGGOTA', p.anggota_id); if (!a || String(a.aktif) === '0') throw CC.galat('VALIDATION', 'Anggota tidak aktif atau tidak ditemukan.'); ang = { id: a.id, nama: a.nama }; tipe = (a.kategori || 'Guru').toLowerCase(); }
  var ids = (p.buku_ids || []).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
  if (!ids.length) throw CC.galat('VALIDATION', 'Pilih minimal satu buku.');
  var aktifSaya = db.all('PINJAM').filter(function (x) { return x.anggota_id === ang.id && CC.pinjamAktif(x); });
  if (aktifSaya.length + ids.length > c.maks_pinjam) throw CC.galat('VALIDATION', ang.nama + ' sedang meminjam ' + aktifSaya.length + ' buku. Batas ' + c.maks_pinjam + ' buku per anggota.');
  var telat = aktifSaya.filter(function (x) { return x.jatuh_tempo < CC.tanggal(); });
  if (telat.length && !p.abaikanTelat) throw CC.galat('VALIDATION', ang.nama + ' masih punya ' + telat.length + ' buku terlambat. Kembalikan dulu.');
  var dip = CC.petaDipinjam(), tgl = CC.tglISO ? (CC.tglISO(p.tgl_pinjam) || CC.tanggal()) : CC.tanggal(), lama = Math.min(60, Math.max(1, Number(p.lama) || c.lama_pinjam));
  var rows = ids.map(function (id) {
    var b = db.get('BUKU', id); if (!b) throw CC.galat('NOT_FOUND', 'Buku tidak ditemukan.');
    if (Number(b.total || 0) - (dip[id] || 0) < 1) throw CC.galat('VALIDATION', 'Stok "' + b.judul + '" sedang habis.');
    if (aktifSaya.some(function (x) { return x.buku_id === id; })) throw CC.galat('VALIDATION', ang.nama + ' sudah meminjam "' + b.judul + '".');
    return { id: CC.id('P'), anggota_tipe: tipe, anggota_id: ang.id, anggota_nama: ang.nama, buku_id: b.id, buku_judul: b.judul, tgl_pinjam: tgl, jatuh_tempo: CC.tambahHari(tgl, lama), tgl_kembali: '', status: 'Dipinjam', denda: 0 };
  });
  db.insert('PINJAM', rows); CC.sinkronStok_(ids);
  CC.audit(ctx, 'pinjam.buat', ang.nama + ' meminjam ' + rows.length + ' buku');
  return { jumlah: rows.length, jatuh_tempo: rows[0].jatuh_tempo, baris: rows.map(function (r) { return CC.pinjamPublik(r, CC.tanggal(), c.denda_per_hari); }) };
} };
CC.A['pinjam.kembali'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, c = CC.perpusCfg(), tgl = CC.tanggal(), n = 0, denda = 0, buku = [];
  (p.ids || []).forEach(function (id) {
    var x = db.get('PINJAM', id); if (!x || !CC.pinjamAktif(x)) return;
    var d = Math.max(0, CC.selisihHari(x.jatuh_tempo, tgl)) * c.denda_per_hari;
    db.update('PINJAM', id, { status: 'Dikembalikan', tgl_kembali: tgl, denda: d }); n++; denda += d; buku.push(x.buku_id);
  });
  if (!n) throw CC.galat('VALIDATION', 'Tidak ada peminjaman aktif yang dipilih.');
  CC.sinkronStok_(buku);
  CC.audit(ctx, 'pinjam.kembali', n + ' buku dikembalikan' + (denda ? ', denda ' + CC.rupiah(denda) : ''));
  return { jumlah: n, denda: denda };
} };
CC.A['pinjam.perpanjang'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, c = CC.perpusCfg(), x = db.get('PINJAM', p.id);
  if (!x || !CC.pinjamAktif(x)) throw CC.galat('VALIDATION', 'Peminjaman tidak aktif.');
  var dasar = x.jatuh_tempo > CC.tanggal() ? x.jatuh_tempo : CC.tanggal(), baru = CC.tambahHari(dasar, Number(p.lama) || c.lama_pinjam);
  db.update('PINJAM', x.id, { jatuh_tempo: baru });
  CC.audit(ctx, 'pinjam.perpanjang', x.anggota_nama + ' · ' + x.buku_judul + ' s.d. ' + baru);
  return { id: x.id, jatuh_tempo: baru };
} };
CC.A['pinjam.hapus'] = { roles: ['pustakawan'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, x = db.get('PINJAM', p.id); if (!x) throw CC.galat('NOT_FOUND', 'Data tidak ditemukan.');
  db.remove('PINJAM', x.id); if (x.buku_id) CC.sinkronStok_([x.buku_id]);
  CC.audit(ctx, 'pinjam.hapus', 'Catatan pinjam dihapus: ' + x.anggota_nama + ' · ' + x.buku_judul);
  return { id: x.id };
} };
