/* ==========================================================================
   AKSARA — Logika Kesiswaan (Tahap 2): buku induk, nilai & absensi, mutasi,
   rekap awal, naik kelas, data cetak. Murni; semua akses luar lewat CC.env.
   Aman dimuat sebelum/sesudah logika-inti (aksi didaftarkan langsung ke CC.A).
   ========================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
CC.A = CC.A || {};

CC.STATUS_SISWA = { aktif: 'Aktif', pindah: 'Pindah', keluar: 'Keluar', lulus: 'Lulus' };
/* Kolom biodata yang boleh diisi dari form/impor (selain id & stempel waktu) */
CC.KOLOM_SISWA = ['nis', 'nisn', 'nik', 'nama', 'jk', 'rombel_id', 'status', 'tgl_masuk', 'tempat_lahir', 'tgl_lahir', 'agama',
  'kewarganegaraan', 'anak_ke', 'sdr_kandung', 'sdr_tiri', 'sdr_angkat', 'bahasa', 'gol_darah', 'tinggal_dengan', 'jarak',
  'alamat', 'nama_ayah', 'kerja_ayah', 'nama_ibu', 'kerja_ibu', 'nama_wali', 'kerja_wali', 'hp_ortu', 'foto',
  'tinggi_ganjil', 'tinggi_genap', 'berat_ganjil', 'berat_genap', 'kes_tahun', 'pendengaran', 'penglihatan', 'gigi',
  'asal_sekolah', 'catatan', 'status_keluarga', 'telp_rumah', 'alamat_ortu', 'telp_ortu', 'alamat_wali', 'telp_wali', 'kelas_diterima', 'no_kk'];
/* Kolom ringan untuk daftar & cetak DUP/8355 (tanpa foto agar respons kecil) */
CC.KOLOM_RINGAN = ['id', 'nis', 'nisn', 'nama', 'jk', 'rombel_id', 'status', 'tempat_lahir', 'tgl_lahir', 'agama', 'nama_ayah', 'nama_ibu', 'nama_wali', 'alamat', 'hp_ortu', 'tgl_masuk'];

CC.siswaAktif = function (s) { return !s.status || s.status === 'aktif'; };
CC.urutNama = function (a, b) { return String(a.nama).localeCompare(String(b.nama), 'id'); };
CC.ringan = function (s) { var o = {}; CC.KOLOM_RINGAN.forEach(function (k) { o[k] = s[k] === undefined ? '' : s[k]; }); return o; };
CC.tglISO = function (v) {                                  // terima 2025-07-15, 15/07/2025, 15-07-2025, angka seri Excel
  v = CC.str(v); if (!v) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  var m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(v);
  if (m) return m[3] + '-' + CC.pad(+m[2]) + '-' + CC.pad(+m[1]);
  if (/^\d{5}$/.test(v)) { var d = new Date(Date.UTC(1899, 11, 30) + Number(v) * 864e5); return d.getUTCFullYear() + '-' + CC.pad(d.getUTCMonth() + 1) + '-' + CC.pad(d.getUTCDate()); }
  return v;
};
/* Wali kelas hanya boleh menyentuh rombelnya sendiri */
CC.rombelSaya = function (ctx) {
  if (ctx.user.peran !== 'walikelas') return null;
  var me = CC.env.db.get('USER', ctx.user.id) || {};
  if (!me.rombel_id) throw CC.galat('FORBIDDEN', 'Akun wali kelas Anda belum dihubungkan ke rombel. Hubungi admin.');
  return me.rombel_id;
};
CC.cekRombelSaya = function (ctx, rombelId) {
  var r = CC.rombelSaya(ctx);
  if (r && r !== rombelId) throw CC.galat('FORBIDDEN', 'Wali kelas hanya boleh mengakses rombelnya sendiri.');
};
CC.idNilai = function (siswaId, ta, sem) { return siswaId + '_' + String(ta).replace('/', '-') + '_' + sem; };

/* ========================================================================
   SISWA (BUKU INDUK)
   ======================================================================== */
CC.A['siswa.list'] = { roles: ['operator', 'walikelas', 'bendahara', 'pustakawan'], fn: function (ctx, p) {
  var rows = CC.env.db.all('SISWA'), saya = CC.rombelSaya(ctx), status = CC.str(p.status || 'aktif');
  if (saya) rows = rows.filter(function (s) { return s.rombel_id === saya; });
  else if (p.rombel_id) rows = rows.filter(function (s) { return s.rombel_id === p.rombel_id; });
  if (status !== 'semua') rows = rows.filter(function (s) { return (s.status || 'aktif') === status; });
  return rows.map(CC.ringan).sort(CC.urutNama);
} };

CC.A['siswa.get'] = { roles: ['operator', 'walikelas'], fn: function (ctx, p) {
  var db = CC.env.db, s = db.get('SISWA', p.id);
  if (!s) throw CC.galat('NOT_FOUND', 'Data siswa tidak ditemukan.');
  CC.cekRombelSaya(ctx, s.rombel_id);
  var o = {}; CC.SKEMA.SISWA.forEach(function (k) { o[k] = s[k]; });
  o.nilai = db.all('NILAI').filter(function (n) { return n.siswa_id === s.id; }).map(CC.nilaiPublik);
  o.mutasi = db.all('MUTASI').filter(function (m) { return m.siswa_id === s.id; });
  return o;
} };

CC.A['siswa.simpan'] = { roles: ['operator', 'walikelas'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, id = CC.str(p.id), lama = id ? db.get('SISWA', id) : null, saya = CC.rombelSaya(ctx);
  if (saya) {
    if (!lama) throw CC.galat('FORBIDDEN', 'Siswa baru ditambahkan oleh operator lewat buku induk atau mutasi masuk.');
    CC.cekRombelSaya(ctx, lama.rombel_id);
    p.rombel_id = lama.rombel_id; p.status = lama.status;             // wali kelas tidak memindah rombel/status
  }
  CC.wajib(p, ['nama', 'jk', 'rombel_id']);
  if (p.jk !== 'L' && p.jk !== 'P') throw CC.galat('VALIDATION', 'Jenis kelamin harus L atau P.', { jk: 'Pilih L/P' });
  if (!db.get('ROMBEL', p.rombel_id)) throw CC.galat('VALIDATION', 'Rombel tidak ditemukan.', { rombel_id: 'Pilih rombel' });
  var nis = CC.str(p.nis), nisn = CC.str(p.nisn);
  if (nisn && !/^\d{10}$/.test(nisn)) throw CC.galat('VALIDATION', 'NISN harus 10 digit angka.', { nisn: '10 digit angka' });
  db.all('SISWA').forEach(function (s) {
    if (s.id === id) return;
    if (nis && String(s.nis) === nis) throw CC.galat('VALIDATION', 'NIS ' + nis + ' sudah dipakai ' + s.nama + '.', { nis: 'Sudah dipakai' });
    if (nisn && String(s.nisn) === nisn) throw CC.galat('VALIDATION', 'NISN ' + nisn + ' sudah dipakai ' + s.nama + '.', { nisn: 'Sudah dipakai' });
  });
  var isi = {};
  CC.KOLOM_SISWA.forEach(function (k) { if (p[k] !== undefined) isi[k] = CC.str(p[k]); });
  isi.nama = isi.nama.toUpperCase();
  ['tgl_lahir', 'tgl_masuk'].forEach(function (k) { if (isi[k]) isi[k] = CC.tglISO(isi[k]); });
  if (isi.status && !CC.STATUS_SISWA[isi.status]) isi.status = 'aktif';
  isi.diubah = CC.waktu();
  if (lama) db.update('SISWA', id, isi);
  else { id = CC.id('S'); isi.id = id; isi.status = isi.status || 'aktif'; isi.dibuat = CC.waktu(); db.insert('SISWA', [isi]); }
  CC.audit(ctx, 'siswa.simpan', (lama ? 'Mengubah' : 'Menambah') + ' siswa ' + isi.nama);
  return { id: id };
} };

CC.A['siswa.hapus'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, s = db.get('SISWA', p.id);
  if (!s) throw CC.galat('NOT_FOUND', 'Data siswa tidak ditemukan.');
  if (db.all('TRANSAKSI').some(function (t) { return t.siswa_id === s.id; })) throw CC.galat('VALIDATION', s.nama + ' sudah punya transaksi SPP. Ubah statusnya (pindah/keluar/lulus) alih-alih menghapus.');
  db.all('NILAI').filter(function (n) { return n.siswa_id === s.id; }).forEach(function (n) { db.remove('NILAI', n.id); });
  db.remove('SISWA', s.id);
  CC.audit(ctx, 'siswa.hapus', 'Menghapus siswa ' + s.nama + ' (NIS ' + s.nis + ')');
  return { id: s.id };
} };

/* ---------- Impor: normalisasi & pembaca berkas Dapodik (dipakai peramban & server) ---------- */
/* Nama rombel baku AKSARA: TINGKAT-KODE. "E1-X" (gaya Dapodik) → "X-E1", "10 IPA 1" → "X-IPA1", "xi f3" → "XI-F3" */
CC.rombelBaku = function (v) {
  var s = String(v === null || v === undefined ? '' : v).trim().toUpperCase().replace(/[–—_]/g, '-');
  if (!s) return '';
  s = s.replace(/^1([012])(?=[\s\-]|[A-Z])/, function (m, d) { return ['X', 'XI', 'XII'][+d]; });
  var m = /^([A-Z0-9]+)\s*-\s*(XII|XI|X)$/.exec(s);
  if (m && !/^(XII|XI|X)$/.test(m[1])) return m[2] + '-' + m[1];
  m = /^(XII|XI|X)[\s\-]*([A-Z0-9][A-Z0-9\s\-]*)$/.exec(s);
  if (m) return m[1] + '-' + m[2].replace(/[\s\-]+/g, '');
  return s.replace(/\s+/g, '');
};
CC.tingkatRombel = function (nama) { var m = /^(XII|XI|X)(-|$)/.exec(CC.rombelBaku(nama)); return m ? m[1] : ''; };
CC.agamaBaku = function (v) {
  var s = String(v || '').trim(), k = s.toLowerCase().replace(/[^a-z]/g, '');
  if (!k) return '';
  if (/^(katholik|katolik|katholic|katolic|kristenkatolik)/.test(k)) return 'Katolik';
  if (/^(kristen|protestan|kristenprotestan)/.test(k)) return 'Kristen';
  if (/^islam/.test(k)) return 'Islam';
  if (/^hindu/.test(k)) return 'Hindu';
  if (/^(buddha|budha|budda)/.test(k)) return 'Buddha';
  if (/^(khonghucu|konghucu|konghuchu|kong)/.test(k)) return 'Khonghucu';
  return s;
};
/* Baca lembar "Daftar Peserta Didik" hasil unduhan Dapodik (array baris mentah, tanpa diubah).
   Mengembalikan null bila bukan format Dapodik. Kolom bertingkat (Data Ayah/Ibu/Wali) dikenali dari baris sub-judul. */
CC.bacaDapodik = function (aoa) {
  var teks = function (x) { return x === null || x === undefined ? '' : String(x).replace(/\s+/g, ' ').trim(); };
  var h = -1;
  for (var i = 0; i < Math.min(aoa.length, 20); i++) {
    var r = (aoa[i] || []).map(function (x) { return teks(x).toLowerCase(); });
    if (r.indexOf('nama') >= 0 && r.indexOf('nisn') >= 0 && r.some(function (x) { return x.indexOf('rombel') === 0; })) { h = i; break; }
  }
  if (h < 0) return null;
  var head = (aoa[h] || []).map(teks), sub = (aoa[h + 1] || []).map(teks), adaSub = sub.some(Boolean) && !sub[1];
  var kol = {}, grup = '';
  head.forEach(function (x, j) {
    if (x) grup = x;
    var kunci = (adaSub && sub[j] ? grup + '|' + sub[j] : x).toLowerCase();
    if (kunci && kol[kunci] === undefined) kol[kunci] = j;
  });
  var ambil = function (r, k) { var j = kol[k]; return j === undefined ? '' : teks(r[j]); };
  var nol = function (v) { return v === '0' || v === '0.0' ? '' : v; };
  var sekolah = teks((aoa[1] || [])[0]), wilayah = teks((aoa[2] || [])[0]), baris = [];
  for (var n = h + (adaSub ? 2 : 1); n < aoa.length; n++) {
    var r = aoa[n] || [], nama = ambil(r, 'nama');
    if (!nama) continue;
    var rt = nol(ambil(r, 'rt')), rw = nol(ambil(r, 'rw'));
    var alamat = [ambil(r, 'alamat'), rt || rw ? 'RT ' + (rt || '-') + '/RW ' + (rw || '-') : '', ambil(r, 'dusun') && 'Dusun ' + ambil(r, 'dusun'),
      ambil(r, 'kelurahan') && 'Kel. ' + ambil(r, 'kelurahan'), ambil(r, 'kecamatan'), nol(ambil(r, 'kode pos'))].filter(Boolean).join(', ');
    var jarak = nol(ambil(r, 'jarak rumah ke sekolah (km)'));
    baris.push({
      nis: ambil(r, 'nipd'), nisn: ambil(r, 'nisn'), nik: ambil(r, 'nik'), no_kk: ambil(r, 'no kk'), nama: nama, jk: ambil(r, 'jk'),
      rombel: CC.rombelBaku(ambil(r, 'rombel saat ini')), tempat_lahir: ambil(r, 'tempat lahir'), tgl_lahir: ambil(r, 'tanggal lahir'),
      agama: CC.agamaBaku(ambil(r, 'agama')), kewarganegaraan: 'WNI', anak_ke: nol(ambil(r, 'anak ke-berapa')),
      sdr_kandung: ambil(r, 'jml. saudara kandung'), tinggal_dengan: ambil(r, 'jenis tinggal'), jarak: jarak ? jarak + ' km' : '',
      alamat: alamat, nama_ayah: ambil(r, 'data ayah|nama'), kerja_ayah: ambil(r, 'data ayah|pekerjaan'),
      nama_ibu: ambil(r, 'data ibu|nama'), kerja_ibu: ambil(r, 'data ibu|pekerjaan'),
      nama_wali: ambil(r, 'data wali|nama'), kerja_wali: ambil(r, 'data wali|pekerjaan'),
      hp_ortu: ambil(r, 'hp') || ambil(r, 'telepon'), asal_sekolah: ambil(r, 'sekolah asal'),
      tinggi_ganjil: nol(ambil(r, 'tinggi badan')), berat_ganjil: nol(ambil(r, 'berat badan')), _baris: n + 1
    });
  }
  return { sumber: 'dapodik', sekolah: sekolah, wilayah: wilayah, baris: baris };
};
/* Ringkasan rombel dari baris siswa: [{nama, tingkat, jumlah, l, p}] urut X → XII */
CC.rombelDariSiswa = function (baris) {
  var peta = {};
  baris.forEach(function (b) {
    var n = CC.rombelBaku(b.rombel || b.kelas); if (!n) return;
    var x = peta[n] = peta[n] || { nama: n, tingkat: CC.tingkatRombel(n), jumlah: 0, l: 0, p: 0 };
    x.jumlah++; if (String(b.jk).toUpperCase().charAt(0) === 'P') x.p++; else x.l++;
  });
  var urut = { X: 1, XI: 2, XII: 3 };
  return Object.keys(peta).map(function (k) { return peta[k]; }).sort(function (a, b) { return (urut[a.tingkat] || 9) - (urut[b.tingkat] || 9) || a.nama.localeCompare(b.nama); });
};

/* Impor massal dari Excel (template AKSARA atau Dapodik yang sudah dibaca peramban):
   upsert berdasarkan NISN, lalu NIS. Kolom rombel berisi NAMA rombel; p.buatRombel = buat rombel yang belum ada. */
CC.A['siswa.impor'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, baris = (p.baris || []).slice(0, 3000), tambah = 0, ubah = 0, lewati = [], rombelBaru = [];
  var rombel = {}; db.all('ROMBEL').forEach(function (r) { rombel[CC.rombelBaku(r.nama)] = r.id; rombel[r.id] = r.id; });
  var perNis = {}, perNisn = {};
  db.all('SISWA').forEach(function (s) { if (s.nis) perNis[s.nis] = s; if (s.nisn) perNisn[s.nisn] = s; });
  var mapel = CC.MAPEL_SMA ? JSON.stringify(CC.MAPEL_SMA) : '';
  baris.forEach(function (b, i) {
    var nama = CC.str(b.nama).toUpperCase(); if (!nama) return;
    var no = b._baris || (p.barisAwal ? (i + p.barisAwal) : (i + 2));
    var jk = CC.str(b.jk).toUpperCase().charAt(0);
    var namaR = CC.rombelBaku(b.rombel || b.kelas), rid = rombel[namaR] || rombel[CC.str(b.rombel_id)];
    if (jk !== 'L' && jk !== 'P') { lewati.push('Baris ' + no + ' (' + nama + '): L/P kosong'); return; }
    var nis = CC.str(b.nis), nisn = CC.str(b.nisn), ada = (nisn && perNisn[nisn]) || (nis && perNis[nis]);
    if (!rid && namaR && p.buatRombel) {
      var tk = CC.tingkatRombel(namaR);
      if (tk) {
        var r = { id: CC.id('R'), nama: namaR, tingkat: tk, jurusan: '', wali_nama: '', wali_nip: '', wali_jk: 'L', mapel_json: mapel, urut: 0 };
        db.insert('ROMBEL', [r]); rombel[namaR] = r.id; rid = r.id; rombelBaru.push(namaR);
      }
    }
    if (!rid && !ada) { lewati.push('Baris ' + no + ' (' + nama + '): rombel "' + CC.str(b.rombel || b.kelas) + '" tidak ada'); return; }
    var isi = { nama: nama, jk: jk, diubah: CC.waktu() };
    CC.KOLOM_SISWA.forEach(function (k) { if (k !== 'nama' && k !== 'jk' && k !== 'rombel_id' && k !== 'status' && b[k] !== undefined && CC.str(b[k]) !== '') isi[k] = CC.str(b[k]); });
    ['tgl_lahir', 'tgl_masuk'].forEach(function (k) { if (isi[k]) isi[k] = CC.tglISO(isi[k]); });
    if (isi.agama) isi.agama = CC.agamaBaku(isi.agama);
    if (isi.hp_ortu && CC.hp08) isi.hp_ortu = CC.hp08(isi.hp_ortu);
    if (rid) isi.rombel_id = rid;
    if (ada) { db.update('SISWA', ada.id, isi); ubah++; }
    else { isi.id = CC.id('S'); isi.status = 'aktif'; isi.dibuat = CC.waktu(); db.insert('SISWA', [isi]); if (nis) perNis[nis] = isi; if (nisn) perNisn[nisn] = isi; tambah++; }
  });
  CC.audit(ctx, 'siswa.impor', (p.sumber === 'dapodik' ? 'Dapodik: ' : '') + tambah + ' baru, ' + ubah + ' diperbarui, ' + lewati.length + ' dilewati' + (rombelBaru.length ? ', rombel baru ' + rombelBaru.join(' ') : ''));
  return { tambah: tambah, ubah: ubah, lewati: lewati.slice(0, 100), rombelBaru: rombelBaru };
} };

/* Naik kelas / pindah rombel / kelulusan massal */
CC.A['siswa.pindahRombel'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, ids = (p.ids || []).slice(0, 2000), status = CC.str(p.status || 'aktif'), rid = CC.str(p.rombel_id);
  if (!ids.length) throw CC.galat('VALIDATION', 'Pilih minimal satu siswa.');
  if (status === 'aktif' && !db.get('ROMBEL', rid)) throw CC.galat('VALIDATION', 'Pilih rombel tujuan.');
  if (!CC.STATUS_SISWA[status]) throw CC.galat('VALIDATION', 'Status tidak dikenal.');
  var n = 0;
  ids.forEach(function (id) {
    if (!db.get('SISWA', id)) return;
    var patch = { status: status, diubah: CC.waktu() }; if (status === 'aktif') patch.rombel_id = rid;
    db.update('SISWA', id, patch); n++;
  });
  var tujuan = status === 'aktif' ? 'ke ' + db.get('ROMBEL', rid).nama : 'menjadi ' + CC.STATUS_SISWA[status];
  CC.audit(ctx, 'siswa.pindahRombel', n + ' siswa ' + tujuan);
  return { jumlah: n };
} };

/* ========================================================================
   NILAI & ABSENSI (per rombel × TA × semester)
   ======================================================================== */
CC.nilaiPublik = function (n) {
  return { id: n.id, siswa_id: n.siswa_id, ta: n.ta, semester: String(n.semester), nilai: CC.json(n.nilai_json, {}) || {},
    sakit: Number(n.sakit || 0), izin: Number(n.izin || 0), alpha: Number(n.alpha || 0), ekstra: CC.json(n.ekstra_json, []) || [], keputusan: n.keputusan || '' };
};
CC.A['nilai.rombel'] = { roles: ['operator', 'walikelas'], fn: function (ctx, p) {
  var db = CC.env.db, ta = CC.str(p.ta) || CC.ta().aktif, sem = String(p.semester || '1'), rid = CC.rombelSaya(ctx) || CC.str(p.rombel_id);
  CC.cekRombelSaya(ctx, rid);
  var r = db.get('ROMBEL', rid); if (!r) throw CC.galat('NOT_FOUND', 'Rombel tidak ditemukan.');
  var siswa = db.all('SISWA').filter(function (s) { return s.rombel_id === rid && CC.siswaAktif(s); }).sort(CC.urutNama);
  var ada = {}; siswa.forEach(function (s) { ada[s.id] = 1; });
  var nilai = {};
  db.all('NILAI').forEach(function (n) { if (ada[n.siswa_id] && n.ta === ta && String(n.semester) === sem) nilai[n.siswa_id] = CC.nilaiPublik(n); });
  return { rombel: CC.rombelPublik(r), ta: ta, semester: sem,
    siswa: siswa.map(function (s) { return { id: s.id, nis: s.nis, nisn: s.nisn, nama: s.nama, jk: s.jk }; }), nilai: nilai };
} };

CC.A['nilai.simpan'] = { roles: ['operator', 'walikelas'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, ta = CC.str(p.ta) || CC.ta().aktif, sem = String(p.semester || '1'), rid = CC.rombelSaya(ctx) || CC.str(p.rombel_id);
  CC.cekRombelSaya(ctx, rid);
  if (sem !== '1' && sem !== '2') throw CC.galat('VALIDATION', 'Semester harus 1 atau 2.');
  if (CC.ta().daftar.indexOf(ta) < 0) throw CC.galat('VALIDATION', 'Tahun ajaran ' + ta + ' tidak terdaftar.');
  var salah = [], n = 0;
  (p.baris || []).slice(0, 200).forEach(function (b) {
    var s = db.get('SISWA', b.siswa_id); if (!s || s.rombel_id !== rid) return;
    var nilai = {};
    Object.keys(b.nilai || {}).forEach(function (m) {
      var v = CC.str(b.nilai[m]).replace(',', '.'); if (v === '') return;
      var x = Number(v); if (isNaN(x) || x < 0 || x > 100) { salah.push(s.nama + ' · ' + m + ': "' + v + '"'); return; }
      nilai[m] = Math.round(x * 100) / 100;
    });
    var abs = function (v) { v = Number(v || 0); return isNaN(v) || v < 0 ? 0 : Math.round(v); };
    var isi = { siswa_id: s.id, ta: ta, semester: sem, nilai_json: JSON.stringify(nilai), sakit: abs(b.sakit), izin: abs(b.izin), alpha: abs(b.alpha),
      ekstra_json: JSON.stringify((b.ekstra || []).filter(function (e) { return e && CC.str(e.nama); }).slice(0, 6)), keputusan: CC.str(b.keputusan), diubah: CC.waktu() };
    var id = CC.idNilai(s.id, ta, sem);
    if (db.get('NILAI', id)) db.update('NILAI', id, isi); else { isi.id = id; db.insert('NILAI', [isi]); }
    n++;
  });
  if (salah.length) throw CC.galat('VALIDATION', 'Nilai harus angka 0–100. Periksa: ' + salah.slice(0, 5).join('; ') + (salah.length > 5 ? ' …' : ''));
  CC.audit(ctx, 'nilai.simpan', 'Nilai ' + (db.get('ROMBEL', rid) || {}).nama + ' semester ' + sem + ' TA ' + ta + ' (' + n + ' siswa)');
  return { jumlah: n };
} };

/* ========================================================================
   MUTASI & REKAP
   ======================================================================== */
CC.A['mutasi.list'] = { roles: ['operator'], fn: function (ctx, p) {
  var db = CC.env.db, ta = CC.str(p.ta) || CC.ta().aktif;
  var rows = db.all('MUTASI').filter(function (m) { return m.ta === ta; }).sort(function (a, b) { return (Number(a.no_urut) - Number(b.no_urut)) || String(a.tanggal).localeCompare(b.tanggal); });
  var awal = {}; db.all('REKAP_AWAL').forEach(function (r) { if (r.ta === ta) awal[r.rombel_id] = { l: Number(r.l || 0), p: Number(r.p || 0) }; });
  return { ta: ta, masuk: rows.filter(function (m) { return m.tipe === 'masuk'; }), keluar: rows.filter(function (m) { return m.tipe === 'keluar'; }), rekapAwal: awal };
} };

CC.A['mutasi.simpan'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, ta = CC.str(p.ta) || CC.ta().aktif, tipe = p.tipe, id = CC.str(p.id), lama = id ? db.get('MUTASI', id) : null;
  if (tipe !== 'masuk' && tipe !== 'keluar') throw CC.galat('VALIDATION', 'Tipe mutasi harus masuk atau keluar.');
  CC.wajib(p, ['tanggal']);
  var tgl = CC.tglISO(p.tanggal);
  var isi = { ta: ta, tipe: tipe, tanggal: tgl, no_setuju: CC.str(p.no_setuju), tgl_setuju: CC.tglISO(p.tgl_setuju), no_surat_pindah: CC.str(p.no_surat_pindah), ket_pindah: CC.str(p.ket_pindah),
    asal_sekolah: CC.str(p.asal_sekolah), asal_nis: CC.str(p.asal_nis), asal_kelas: CC.str(p.asal_kelas) };
  var s;
  if (tipe === 'keluar') {
    s = db.get('SISWA', lama ? lama.siswa_id : p.siswa_id);
    if (!s) throw CC.galat('VALIDATION', 'Pilih siswa yang keluar.', { siswa_id: 'Pilih siswa' });
    if (!lama && !CC.siswaAktif(s)) throw CC.galat('VALIDATION', s.nama + ' sudah tidak aktif.');
    db.update('SISWA', s.id, { status: p.status_keluar === 'keluar' ? 'keluar' : 'pindah', diubah: CC.waktu() });
  } else {
    CC.wajib(p, ['nama', 'jk', 'rombel_id']);
    if (!db.get('ROMBEL', p.rombel_id)) throw CC.galat('VALIDATION', 'Rombel tujuan tidak ditemukan.', { rombel_id: 'Pilih rombel' });
    var data = { nama: CC.str(p.nama).toUpperCase(), jk: p.jk === 'P' ? 'P' : 'L', nis: CC.str(p.nis), nisn: CC.str(p.nisn), rombel_id: p.rombel_id,
      asal_sekolah: isi.asal_sekolah, tgl_masuk: tgl, tempat_lahir: CC.str(p.tempat_lahir), tgl_lahir: CC.tglISO(p.tgl_lahir), agama: CC.str(p.agama), diubah: CC.waktu() };
    if (data.nis && db.all('SISWA').some(function (x) { return String(x.nis) === data.nis && (!lama || x.id !== lama.siswa_id); }))
      throw CC.galat('VALIDATION', 'NIS ' + data.nis + ' sudah dipakai siswa lain.', { nis: 'Sudah dipakai' });
    if (lama && db.get('SISWA', lama.siswa_id)) { s = db.get('SISWA', lama.siswa_id); db.update('SISWA', s.id, data); }
    else { data.id = CC.id('S'); data.status = 'aktif'; data.dibuat = CC.waktu(); db.insert('SISWA', [data]); s = data; }
  }
  var r = db.get('ROMBEL', s.rombel_id) || {};
  isi.siswa_id = s.id; isi.nama = s.nama; isi.jk = s.jk; isi.nis = s.nis; isi.rombel = r.nama || '';
  if (lama) db.update('MUTASI', id, isi);
  else {
    isi.no_urut = 1 + db.all('MUTASI').filter(function (m) { return m.ta === ta && m.tipe === tipe; }).reduce(function (a, m) { return Math.max(a, Number(m.no_urut || 0)); }, 0);
    isi.id = CC.id('M'); isi.dibuat = CC.waktu(); db.insert('MUTASI', [isi]); id = isi.id;
  }
  CC.audit(ctx, 'mutasi.simpan', 'Mutasi ' + tipe + ': ' + s.nama + ' (' + (r.nama || '-') + ')');
  return { id: id, siswa_id: s.id };
} };

CC.A['mutasi.hapus'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, m = db.get('MUTASI', p.id);
  if (!m) throw CC.galat('NOT_FOUND', 'Data mutasi tidak ditemukan.');
  var s = db.get('SISWA', m.siswa_id), ket = '';
  if (m.tipe === 'keluar' && s) { db.update('SISWA', s.id, { status: 'aktif', diubah: CC.waktu() }); ket = ' · siswa diaktifkan kembali'; }
  if (m.tipe === 'masuk' && s && p.hapusSiswa) {
    if (db.all('TRANSAKSI').some(function (t) { return t.siswa_id === s.id; })) throw CC.galat('VALIDATION', 'Siswa sudah punya transaksi SPP, tidak bisa dihapus.');
    db.remove('SISWA', s.id); ket = ' · data siswa ikut dihapus';
  }
  db.remove('MUTASI', m.id);
  CC.audit(ctx, 'mutasi.hapus', 'Mutasi ' + m.tipe + ' ' + m.nama + ket);
  return { id: m.id };
} };

/* Rekap awal TA per rombel (dasar perhitungan bagian C buku mutasi) */
CC.A['rekap.simpan'] = { roles: ['operator'], tulis: true, fn: function (ctx, p) {
  var db = CC.env.db, ta = CC.str(p.ta) || CC.ta().aktif, n = 0;
  var ada = {}; db.all('REKAP_AWAL').forEach(function (r) { if (r.ta === ta) ada[r.rombel_id] = r.id; });
  (p.baris || []).forEach(function (b) {
    if (!db.get('ROMBEL', b.rombel_id)) return;
    var isi = { ta: ta, rombel_id: b.rombel_id, l: Math.max(0, Math.round(Number(b.l) || 0)), p: Math.max(0, Math.round(Number(b.p) || 0)) };
    if (ada[b.rombel_id]) db.update('REKAP_AWAL', ada[b.rombel_id], isi); else { isi.id = CC.id('K'); db.insert('REKAP_AWAL', [isi]); }
    n++;
  });
  CC.audit(ctx, 'rekap.simpan', 'Rekap awal TA ' + ta + ' (' + n + ' rombel)');
  return { jumlah: n };
} };

/* ========================================================================
   DATA CETAK LEMBAR INDUK (biodata lengkap + nilai S1 & S2 TA terpilih)
   ======================================================================== */
CC.A['laporan.induk'] = { roles: ['operator', 'walikelas'], fn: function (ctx, p) {
  var db = CC.env.db, ta = CC.str(p.ta) || CC.ta().aktif, rid = CC.rombelSaya(ctx) || CC.str(p.rombel_id);
  CC.cekRombelSaya(ctx, rid);
  var r = db.get('ROMBEL', rid); if (!r) throw CC.galat('NOT_FOUND', 'Rombel tidak ditemukan.');
  var ids = p.ids && p.ids.length ? p.ids : null;
  var siswa = db.all('SISWA').filter(function (s) { return ids ? ids.indexOf(s.id) >= 0 && s.rombel_id === rid : s.rombel_id === rid && CC.siswaAktif(s); }).sort(CC.urutNama);
  var ada = {}; siswa.forEach(function (s) { ada[s.id] = 1; });
  var nilai = {};
  db.all('NILAI').forEach(function (n) { if (ada[n.siswa_id] && n.ta === ta) { (nilai[n.siswa_id] = nilai[n.siswa_id] || {})['s' + n.semester] = CC.nilaiPublik(n); } });
  return { rombel: CC.rombelPublik(r), ta: ta, siswa: siswa.map(function (s) { var o = {}; CC.SKEMA.SISWA.forEach(function (k) { o[k] = s[k]; }); return o; }), nilai: nilai };
} };
