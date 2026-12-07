/* ==========================================================================
   AKSARA — Logika Migrasi (Tahap 5) · pola gas-migrasi-database
   Sumber: berkas cadangan JSON dari 4 aplikasi lama (SPP, Buku Mutasi, Buku
   Induk, Perpustakaan). Berkas lama hanya DIBACA (di peramban), tidak diubah.
   - migrasi.pindai   : dry-run, menghitung baru / diperbarui / dilewati
   - migrasi.jalankan : upsert idempoten (aman dijalankan ulang = delta sync)
   Kebijakan pembaruan: data lama hanya MENGISI kolom yang masih kosong di
   AKSARA; data yang sudah diubah di AKSARA tidak pernah ditimpa.
   ========================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
CC.A = CC.A || {};

CC.BULAN_NAMA_KE_ANGKA = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12 };
CC.normNama = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
CC.normRombel = function (s) { return String(s || '').toUpperCase().replace(/\s+/g, '').replace(/[–—]/g, '-'); };
CC.tingkatDari = function (nama) {
  var n = CC.normRombel(nama);
  if (/^XII/.test(n) || /^12/.test(n)) return 'XII';
  if (/^XI/.test(n) || /^11/.test(n)) return 'XI';
  if (/^X/.test(n) || /^10/.test(n)) return 'X';
  return '';
};
CC.jkDari = function (v) { v = String(v || '').toUpperCase(); return v.charAt(0) === 'P' ? 'P' : v ? 'L' : ''; };

/* Peta kolom Buku Induk lama (camelCase) → kolom SISWA AKSARA */
CC.PETA_INDUK = { nis: 'nis', nisn: 'nisn', nik: 'nik', nama: 'nama', tempatLahir: 'tempat_lahir', tanggalLahir: 'tgl_lahir', agama: 'agama', kewarganegaraan: 'kewarganegaraan',
  anakKe: 'anak_ke', saudaraKandung: 'sdr_kandung', saudaraTiri: 'sdr_tiri', saudaraAngkat: 'sdr_angkat', bahasa: 'bahasa', golonganDarah: 'gol_darah', tinggalDengan: 'tinggal_dengan',
  jarakSekolah: 'jarak', alamat: 'alamat', namaAyah: 'nama_ayah', pekerjaanAyah: 'kerja_ayah', namaIbu: 'nama_ibu', pekerjaanIbu: 'kerja_ibu', namaWali: 'nama_wali', pekerjaanWali: 'kerja_wali',
  teleponOrtu: 'hp_ortu', tinggiGanjil: 'tinggi_ganjil', tinggiGenap: 'tinggi_genap', beratGanjil: 'berat_ganjil', beratGenap: 'berat_genap', pendengaran: 'pendengaran', penglihatan: 'penglihatan',
  gigi: 'gigi', asalSekolah: 'asal_sekolah', tanggalMasuk: 'tgl_masuk', catatan: 'catatan' };

/* Mesin migrasi: jalan=false → hanya menghitung (dry-run) */
CC.migrasi = function (ctx, paket, jalan) {
  var db = CC.env.db, lap = {}, kini = CC.waktu(), taAktif = CC.ta().aktif;
  var L = function (sumber) { return lap[sumber] = lap[sumber] || { baru: {}, ubah: {}, lewati: {}, catatan: [] }; };
  var tambah = function (r, jenis, tabel, n) { r[jenis][tabel] = (r[jenis][tabel] || 0) + (n === undefined ? 1 : n); };
  var ins = function (t, rows) { if (jalan && rows.length) db.insert(t, rows); };
  var upd = function (t, id, patch) { if (jalan && Object.keys(patch).length) db.update(t, id, patch); };

  /* ---- indeks data AKSARA yang sudah ada ---- */
  var rombel = {}; db.all('ROMBEL').forEach(function (r) { rombel[CC.normRombel(r.nama)] = r; });
  var siswaNisn = {}, siswaNis = {}, siswaNama = {}, semuaSiswa = db.all('SISWA');
  var indeksSiswa = function (s) { if (s.nisn) siswaNisn[String(s.nisn).trim()] = s; if (s.nis) siswaNis[String(s.nis).trim()] = s; siswaNama[CC.normNama(s.nama)] = s; };
  semuaSiswa.forEach(indeksSiswa);
  var cariSiswa = function (o) {
    return (o.nisn && siswaNisn[String(o.nisn).trim()]) || (o.nis && siswaNis[String(o.nis).trim()]) || siswaNama[CC.normNama(o.nama)] || null;
  };
  var pastikanRombel = function (nama, r) {
    var k = CC.normRombel(nama); if (!k) return '';
    if (rombel[k]) return rombel[k].id;
    var baru = { id: CC.id('R'), nama: String(nama).trim(), tingkat: CC.tingkatDari(nama), jurusan: '', wali_nama: '', wali_nip: '', wali_jk: '', mapel_json: '', urut: 99 };
    if (!baru.tingkat) r.catatan.push('Rombel "' + nama + '" tidak diawali X/XI/XII (data SD/SMP?). Tetap dibuat tanpa tingkat; periksa di menu Rombel.');
    rombel[k] = baru; ins('ROMBEL', [baru]); tambah(r, 'baru', 'ROMBEL');
    return baru.id;
  };
  /* isi kolom kosong saja (kebijakan pembaruan terarah) */
  var isiKosong = function (lama, baru) {
    var p = {}; Object.keys(baru).forEach(function (k) { var v = baru[k]; if (v === undefined || v === null || v === '') return; if (lama[k] === undefined || lama[k] === null || String(lama[k]) === '') p[k] = v; });
    return p;
  };
  var upsertSiswa = function (o, r) {
    var s = cariSiswa(o);
    if (s) { var p = isiKosong(s, o); delete p.id; if (Object.keys(p).length) { upd('SISWA', s.id, p); tambah(r, 'ubah', 'SISWA'); } else tambah(r, 'lewati', 'SISWA'); return s; }
    var b = {}; CC.SKEMA.SISWA.forEach(function (k) { b[k] = o[k] === undefined ? '' : o[k]; });
    b.id = CC.id('S'); b.status = b.status || 'aktif'; b.dibuat = kini;
    ins('SISWA', [b]); indeksSiswa(b); tambah(r, 'baru', 'SISWA');
    return b;
  };
  var sekolahIsi = function (data, r) {
    var lama = CC.sekolah(), p = isiKosong(lama, data);
    if (Object.keys(p).length) { if (jalan) CC.setCfg('sekolah', Object.assign({}, lama, p)); tambah(r, 'ubah', 'PROFIL SEKOLAH', Object.keys(p).length); }
  };

  /* ================= BUKU INDUK ================= */
  if (paket.induk) {
    var r = L('induk'), d = paket.induk, sek = d.sekolah || {};
    sekolahIsi({ nama: sek.namaSekolah || sek.nama, npsn: sek.npsn, alamat: sek.alamat, kepsek_nama: sek.kepalaSekolah || sek.kepsekNama, kepsek_nip: sek.nipKepsek || sek.kepsekNip }, r);
    var taInduk = /^\d{4}\/\d{4}$/.test(sek.tahunAjaran || '') ? sek.tahunAjaran : taAktif;
    Object.keys(sek.dataWaliKelas || {}).forEach(function (k) {
      var w = sek.dataWaliKelas[k] || {}, id = pastikanRombel(k, r), rb = Object.keys(rombel).map(function (x) { return rombel[x]; }).filter(function (x) { return x.id === id; })[0];
      if (!rb) return;
      var p = isiKosong(rb, { wali_nama: w.nama, wali_nip: w.nip, wali_jk: CC.jkDari(w.jenisKelamin) });
      if (sek.dataMapelKelas && sek.dataMapelKelas[k] && !rb.mapel_json) p.mapel_json = JSON.stringify(sek.dataMapelKelas[k]);
      if (Object.keys(p).length) { upd('ROMBEL', rb.id, p); tambah(r, 'ubah', 'ROMBEL'); }
    });
    var nilaiAda = {}; db.all('NILAI').forEach(function (n) { nilaiAda[n.id] = n; });
    var nilaiBaru = [];
    (d.dataSiswa || []).forEach(function (x) {
      if (!x || !CC.str(x.nama)) { tambah(r, 'lewati', 'SISWA'); return; }
      var o = {}; Object.keys(CC.PETA_INDUK).forEach(function (k) { if (x[k] !== undefined && x[k] !== null && x[k] !== '' && typeof x[k] !== 'object') o[CC.PETA_INDUK[k]] = String(x[k]).trim(); });
      o.nama = o.nama.toUpperCase(); o.jk = CC.jkDari(x.jenisKelamin); o.rombel_id = pastikanRombel(x.kelas, r);
      if (o.tgl_lahir && CC.tglISO) o.tgl_lahir = CC.tglISO(o.tgl_lahir) || o.tgl_lahir;
      if (o.hp_ortu && CC.hp08) o.hp_ortu = CC.hp08(o.hp_ortu);
      if (o.gol_darah === '-') delete o.gol_darah;
      var s = upsertSiswa(o, r);
      ['1', '2'].forEach(function (sem) {
        var nl = x['nilaiS' + sem], ab = x['absensiS' + sem] || {}, ek = x['ekstraS' + sem];
        if (!nl || !Object.keys(nl).length) return;
        var id = CC.idNilai(s.id, taInduk, sem);
        if (nilaiAda[id]) { tambah(r, 'lewati', 'NILAI'); return; }
        nilaiAda[id] = 1;
        nilaiBaru.push({ id: id, siswa_id: s.id, ta: taInduk, semester: sem, nilai_json: JSON.stringify(nl), sakit: Number(ab.sakit || 0), izin: Number(ab.izin || 0), alpha: Number(ab.alpha || 0), ekstra_json: JSON.stringify(ek || []), keputusan: '', diubah: kini });
      });
    });
    ins('NILAI', nilaiBaru); tambah(r, 'baru', 'NILAI', nilaiBaru.length);
    if (paket.induk.fotoDilewati) r.catatan.push(paket.induk.fotoDilewati + ' foto siswa tidak dipindahkan (berukuran besar). Unggah ulang lewat Buku Induk agar tersimpan di Google Drive.');
  }

  /* ================= BUKU MUTASI ================= */
  if (paket.mutasi) {
    var rm = L('mutasi'), adaM = {}, adaRk = {};
    db.all('MUTASI').forEach(function (m) { adaM[m.ta + '|' + m.tipe + '|' + CC.normNama(m.nama) + '|' + m.tanggal] = 1; });
    db.all('REKAP_AWAL').forEach(function (k) { adaRk[k.ta + '|' + k.rombel_id] = k; });
    var mBaru = [], kBaru = [];
    Object.keys(paket.mutasi.dataPerTahun || {}).forEach(function (ta) {
      var dt = paket.mutasi.dataPerTahun[ta] || {}, taN = /^\d{4}\/\d{4}$/.test(ta) ? ta : (/^\d{4}$/.test(ta) ? ta + '/' + (Number(ta) + 1) : ta);
      Object.keys(dt.rekapAwal || {}).forEach(function (kls) {
        var v = dt.rekapAwal[kls] || {}, rid = pastikanRombel(kls, rm), lama = adaRk[taN + '|' + rid];
        if (!Number(v.L) && !Number(v.P)) return;
        if (lama) { tambah(rm, 'lewati', 'REKAP_AWAL'); return; }
        var b = { id: CC.id('K'), ta: taN, rombel_id: rid, l: Number(v.L || 0), p: Number(v.P || 0) }; adaRk[taN + '|' + rid] = b; kBaru.push(b);
      });
      (dt.siswaMutasi || []).forEach(function (x) {
        var tipe = x.tipe === 'keluar' ? 'keluar' : 'masuk', tgl = CC.tglISO ? (CC.tglISO(x.tanggal) || x.tanggal) : x.tanggal, nama = String(x.nama || '').trim().toUpperCase();
        if (!nama) return;
        var k = taN + '|' + tipe + '|' + CC.normNama(nama) + '|' + tgl;
        if (adaM[k]) { tambah(rm, 'lewati', 'MUTASI'); return; }
        adaM[k] = 1;
        var s = cariSiswa({ nis: x.nis, nama: nama });
        if (x.kelas) pastikanRombel(x.kelas, rm);
        mBaru.push({ id: CC.id('M'), ta: taN, tipe: tipe, no_urut: x.noUrut || '', tanggal: tgl, siswa_id: s ? s.id : '', nama: nama, jk: CC.jkDari(x.gender), nis: x.nis || '', rombel: x.kelas || '',
          asal_sekolah: x.asalSekolah || '', asal_nis: x.asalNis || '', asal_kelas: x.asalKelas || '', tgl_setuju: CC.tglISO ? (CC.tglISO(x.tglPersetujuan) || '') : (x.tglPersetujuan || ''), no_setuju: x.noPersetujuan || '',
          no_surat_pindah: x.noSuratPindah || '', ket_pindah: x.ketPindah || '', dibuat: kini });
        if (tipe === 'keluar' && s && CC.siswaAktif(s) && tgl <= CC.tanggal()) { upd('SISWA', s.id, { status: 'pindah' }); tambah(rm, 'ubah', 'SISWA (status pindah)'); }
      });
    });
    ins('MUTASI', mBaru); tambah(rm, 'baru', 'MUTASI', mBaru.length);
    ins('REKAP_AWAL', kBaru); tambah(rm, 'baru', 'REKAP_AWAL', kBaru.length);
  }

  /* ================= SPP ================= */
  if (paket.spp) {
    var rs = L('spp'), sp = paket.spp, info = sp.schoolInfo || {}, taS = /^\d{4}\/\d{4}$/.test(paket.ta_spp || '') ? paket.ta_spp : taAktif;
    sekolahIsi({ nama: info.namaSekolah, alamat: info.alamat, kepsek_nama: info.kepsekNama, kepsek_nip: info.kepsekNip, bendahara_nama: info.bendaharaNama, bendahara_nip: info.bendaharaNip, catatan_kuitansi: info.catatanKuitansi }, rs);
    var tarifAda = {}; db.all('TARIF').forEach(function (t) { tarifAda[t.ta + '|' + CC.normNama(t.nama)] = t; });
    var tarifBaru = [], tarifOld = {};
    (sp.feeCategories || []).forEach(function (f) {
      var bulanan = String(f.kategori || '').toUpperCase() === 'SPP', k = taS + '|' + CC.normNama(f.nama);
      if (bulanan && !tarifAda[k]) {                     // SPP lama → pakai tarif bulanan yang sudah ada di TA ini (hindari 2 SPP)
        var ada = Object.keys(tarifAda).map(function (x) { return tarifAda[x]; }).filter(function (t) { return t.ta === taS && String(t.bulanan) === '1'; })[0];
        if (ada) { tarifAda[k] = ada; rs.catatan.push('Biaya "' + f.nama + '" dipetakan ke tarif bulanan "' + ada.nama + '" yang sudah ada di TA ' + taS + '.'); }
      }
      if (tarifAda[k]) { tarifOld[f.id] = tarifAda[k]; tambah(rs, 'lewati', 'TARIF'); return; }
      var t = { id: CC.id('F'), ta: taS, nama: String(f.nama || 'Biaya').trim(), kategori: bulanan ? 'SPP' : (f.kategori || 'Lainnya'), nominal: Number(f.nominal || 0), jatuh_tempo: CC.tglISO ? (CC.tglISO(f.jatuhTempo) || '') : '', bulanan: bulanan ? '1' : '0', aktif: '1', tingkat: '' };
      tarifAda[k] = t; tarifOld[f.id] = t; tarifBaru.push(t);
    });
    var tSpp = Object.keys(tarifAda).map(function (k) { return tarifAda[k]; }).filter(function (t) { return t.ta === taS && String(t.bulanan) === '1'; })[0];
    if (!tSpp && (sp.students || []).some(function (s) { return s.sppStatus; })) {
      tSpp = { id: CC.id('F'), ta: taS, nama: 'SPP', kategori: 'SPP', nominal: 0, jatuh_tempo: '', bulanan: '1', aktif: '1', tingkat: '' };
      (sp.students || []).some(function (s) { return Object.keys(s.sppStatus || {}).some(function (m) { var v = s.sppStatus[m]; if (v && v.target) { tSpp.nominal = Number(v.target); return true; } }); });
      tarifBaru.push(tSpp); tarifAda[taS + '|spp'] = tSpp;
    }
    ins('TARIF', tarifBaru); tambah(rs, 'baru', 'TARIF', tarifBaru.length);
    var bayarAda = {}; db.all('SPP_BAYAR').forEach(function (b) { bayarAda[b.id] = 1; });
    var petaSiswa = {}, bayarBaru = [];
    (sp.students || []).forEach(function (x) {
      if (!CC.str(x.nama)) return;
      var o = { nama: String(x.nama).trim().toUpperCase(), nis: x.nis ? String(x.nis) : '', nisn: x.nisn ? String(x.nisn) : '', hp_ortu: CC.hp08 ? CC.hp08(x.hp) : String(x.hp || ''), rombel_id: pastikanRombel(x.kelas, rs), jk: '' };
      var s = upsertSiswa(o, rs); petaSiswa[x.id] = s;
      Object.keys(x.sppStatus || {}).forEach(function (m) {
        var v = x.sppStatus[m] || {}, bln = CC.BULAN_NAMA_KE_ANGKA[String(m).toLowerCase()], paid = Number(v.paid || 0);
        if (!bln || !(paid > 0) || !tSpp) return;
        var id = 'MG-' + s.id + '-' + tSpp.id + '-' + bln;                        // kunci deterministik → idempoten
        if (bayarAda[id]) { tambah(rs, 'lewati', 'SPP_BAYAR'); return; }
        bayarAda[id] = 1;
        bayarBaru.push({ id: id, siswa_id: s.id, ta: taS, bulan: bln, nominal: paid, trx_id: '', tanggal: CC.tglISO ? (CC.tglISO(v.date) || '') : (v.date || ''), tarif_id: tSpp.id });
      });
    });
    ins('SPP_BAYAR', bayarBaru); tambah(rs, 'baru', 'SPP_BAYAR', bayarBaru.length);
    var trxAda = {}; db.all('TRANSAKSI').forEach(function (t) { trxAda[t.no_kuitansi] = 1; });
    var trxBaru = [];
    (sp.transactions || []).forEach(function (t) {
      var no = String(t.invoiceNo || '').trim(); if (!no) return;
      if (trxAda[no]) { tambah(rs, 'lewati', 'TRANSAKSI'); return; }
      trxAda[no] = 1;
      var s = petaSiswa[t.studentId], total = Number(t.total || 0), items = (t.items || []).map(function (i) { return { tarif_id: '', nama: String(i).split(' - ')[0], bulan: '', label: String(i), nominal: 0 }; });
      if (items.length) items[0].nominal = total;
      trxBaru.push({ id: CC.id('T'), no_kuitansi: no, tanggal: CC.tglISO ? (CC.tglISO(t.date) || String(t.date || '').slice(0, 10)) : String(t.date || '').slice(0, 10), siswa_id: s ? s.id : '', nama: String(t.studentName || '').toUpperCase(), rombel: t.class || '',
        items_json: JSON.stringify(items), total: total, diterima: Number(t.paid || total), kembalian: Number(t.change || 0), kurang: Number(t.deficit || 0), metode: t.method || 'Tunai', catatan: (t.note || '') + ' [migrasi]', kasir_id: '-', kasir_nama: t.admin || 'Migrasi', batal: '0', batal_alasan: '' });
    });
    ins('TRANSAKSI', trxBaru); tambah(rs, 'baru', 'TRANSAKSI', trxBaru.length);
    if (sp.waTemplate) rs.catatan.push('Template WA lama tidak dipindahkan; AKSARA memakai template baru di menu Tunggakan & WA › Pengaturan WA.');
    rs.catatan.push('Status bulan SPP lama dicatat ke tahun ajaran ' + taS + '. Rincian transaksi lama disimpan sebagai teks (nominal pada baris pertama).');
  }

  /* ================= PERPUSTAKAAN ================= */
  if (paket.perpus) {
    var rp = L('perpus'), pp = paket.perpus, bukuKode = {}, bukuOld = {}, bukuBaru = [];
    db.all('BUKU').forEach(function (b) { bukuKode[String(b.kode).toLowerCase()] = b; });
    (pp.books || []).forEach(function (x) {
      var kode = String(x.code || '').trim() || ('MG' + x.id), ada = bukuKode[kode.toLowerCase()];
      if (ada) { bukuOld[x.id] = ada; tambah(rp, 'lewati', 'BUKU'); return; }
      var b = { id: CC.id('K'), kode: kode, judul: String(x.title || '').trim(), pengarang: x.author || '', penerbit: x.publisher || '', tahun: String(x.year || ''), kategori: x.category || 'Lainnya', rak: x.rack || '', total: Math.max(1, Number(x.totalCopies || 1)), tersedia: Number(x.totalCopies || 1) };
      if (!b.judul) return;
      bukuKode[kode.toLowerCase()] = b; bukuOld[x.id] = b; bukuBaru.push(b);
    });
    ins('BUKU', bukuBaru); tambah(rp, 'baru', 'BUKU', bukuBaru.length);
    var angAda = {}; db.all('ANGGOTA').forEach(function (a) { angAda[(a.nip || '') + '|' + CC.normNama(a.nama)] = a; angAda['n|' + CC.normNama(a.nama)] = a; });
    var angOld = {}, angBaru = [], tanpa = 0;
    (pp.members || []).forEach(function (m) {
      if (String(m.category || 'Siswa').toLowerCase() === 'siswa') {
        var s = cariSiswa({ nis: m.nis, nama: m.name });
        if (s) { angOld[m.id] = { id: s.id, nama: s.nama, tipe: 'siswa' }; tambah(rp, 'lewati', 'ANGGOTA (siswa dari Buku Induk)'); }
        else { tanpa++; angOld[m.id] = { id: '', nama: String(m.name || '').toUpperCase(), tipe: 'siswa' }; }
        return;
      }
      var ada = angAda[(m.nis || '') + '|' + CC.normNama(m.name)] || angAda['n|' + CC.normNama(m.name)];
      if (ada) { angOld[m.id] = { id: ada.id, nama: ada.nama, tipe: (ada.kategori || 'guru').toLowerCase() }; tambah(rp, 'lewati', 'ANGGOTA'); return; }
      var a = { id: CC.id('G'), nip: m.nis || '', nama: String(m.name || '').trim(), kategori: /staf|tu|tata/i.test(m.category + ' ' + m.classOrRole) ? 'Staf' : 'Guru', jabatan: m.classOrRole || '', jk: CC.jkDari(m.gender), hp: CC.hp08 ? CC.hp08(m.phone) : (m.phone || ''), aktif: '1' };
      angAda['n|' + CC.normNama(a.nama)] = a; angOld[m.id] = { id: a.id, nama: a.nama, tipe: a.kategori.toLowerCase() }; angBaru.push(a);
    });
    ins('ANGGOTA', angBaru); tambah(rp, 'baru', 'ANGGOTA', angBaru.length);
    if (tanpa) rp.catatan.push(tanpa + ' anggota siswa tidak ditemukan di Buku Induk. Riwayat pinjamnya tetap dipindahkan dengan nama saja. Migrasikan Buku Induk lebih dulu agar tersambung.');
    var pinAda = {}; db.all('PINJAM').forEach(function (p) { pinAda[p.id] = 1; });
    var pinBaru = [];
    (pp.loans || []).forEach(function (l) {
      var id = 'MG-P' + l.id; if (pinAda[id]) { tambah(rp, 'lewati', 'PINJAM'); return; }
      pinAda[id] = 1;
      var a = angOld[l.memberId] || { id: '', nama: l.memberName || '', tipe: 'siswa' }, b = bukuOld[l.bookId];
      var kembali = l.status === 'Dikembalikan' || !!l.returnDate;
      pinBaru.push({ id: id, anggota_tipe: a.tipe, anggota_id: a.id, anggota_nama: a.nama || l.memberName, buku_id: b ? b.id : '', buku_judul: b ? b.judul : (l.bookTitle || ''),
        tgl_pinjam: CC.tglISO ? (CC.tglISO(l.loanDate) || '') : l.loanDate, jatuh_tempo: CC.tglISO ? (CC.tglISO(l.dueDate) || '') : l.dueDate, tgl_kembali: kembali ? (CC.tglISO ? (CC.tglISO(l.returnDate) || '') : l.returnDate) : '', status: kembali ? 'Dikembalikan' : 'Dipinjam', denda: 0 });
    });
    ins('PINJAM', pinBaru); tambah(rp, 'baru', 'PINJAM', pinBaru.length);
    if (jalan && CC.sinkronStok_) CC.sinkronStok_(db.all('BUKU').map(function (b) { return b.id; }));
    if (pp.admins) rp.catatan.push('Akun admin aplikasi lama tidak dipindahkan (sandi lama tidak aman). Buat akun pustakawan di menu Pengguna & Peran.');
  }

  if (jalan) {
    var log = Object.keys(lap).map(function (s) {
      var r = lap[s], n = Object.keys(r.baru).reduce(function (a, k) { return a + r.baru[k]; }, 0);
      return { id: CC.id('L'), waktu: kini, sumber: s, jumlah: n, catatan: JSON.stringify({ baru: r.baru, ubah: r.ubah, lewati: r.lewati }).slice(0, 1000) };
    });
    ins('MIGRASI_LOG', log);
    CC.audit(ctx, 'migrasi.jalankan', 'Migrasi: ' + Object.keys(lap).join(', '));
  }
  return { jalan: !!jalan, laporan: lap };
};
CC.A['migrasi.pindai'] = { roles: ['admin'], fn: function (ctx, p) { return CC.migrasi(ctx, p || {}, false); } };
CC.A['migrasi.jalankan'] = { roles: ['admin'], tulis: true, fn: function (ctx, p) { return CC.migrasi(ctx, p || {}, true); } };
CC.A['migrasi.log'] = { roles: ['admin'], fn: function () { return CC.env.db.all('MIGRASI_LOG').slice(-30).reverse(); } };
